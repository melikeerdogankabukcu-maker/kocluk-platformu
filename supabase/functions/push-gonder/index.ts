// ══════════════════════════════════════════════════════════════
// TELEFON BİLDİRİMİ GÖNDEREN SERVİS — Supabase Edge Function
// ══════════════════════════════════════════════════════════════
//
// `notifications` tablosunda damgasız (push_at IS NULL) kalan
// satırları alıp kullanıcının cihazlarına web push olarak yolluyor.
// Dakikada bir pg_cron tetikliyor (bkz. push_bildirim_migration.sql).
//
//
// ── NEDEN RENDER'DAKİ PYTHON SERVİSİ DEĞİL ─────────────────────
// Analiz servisi Render'ın ücretsiz katmanında ve boşta UYUYOR.
// Uyanması 30 saniyeyi bulabiliyor; dakikada bir uyandırılan bir
// servis de o katmanın sınırlarını zorlar. Bildirim veritabanındaki
// bir satırdan doğuyor, veritabanının yanında durması doğru.
//
//
// ── NEDEN web-push'un KENDİ GÖNDERİCİSİ KULLANILMIYOR ──────────
// `webpush.sendNotification` Node'un `https` modülünü kullanıyor;
// Deno'da bu uyumluluk katmanının en kırılgan yeri. Kütüphaneden
// yalnız ŞİFRELEME ve VAPID başlıkları alınıyor
// (`generateRequestDetails`), isteği Deno'nun kendi `fetch`'i atıyor.
//
//
// ── GRUPLAMA BURADA DEĞİL, BURAYA KADAR ────────────────────────
// Tek bir öğrenciye tek dakikada 79 görev bildirimi yazıldığı
// ölçüldü (göç dosyasındaki nota bakın). O yüzden bu servis satır
// başına bildirim ATMIYOR: kullanıcı başına topluyor ve tek bir
// özet gönderiyor.

import webpush from "npm:web-push@3.6.7";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Çoğul eki yok: Türkçede sayıdan sonra tekil kullanılıyor
// ("3 görev", "3 görevler" değil).
const TUR_AD: Record<string, string> = {
  gorev: "görev", odev: "ödev", ders: "ders bildirimi", sinav: "sınav bildirimi",
  odeme: "ödeme bildirimi", baglanti: "bağlantı isteği", test: "test kaydı",
  rozet: "rozet", plan: "plan bildirimi", kayit: "kayıt bildirimi",
  hesap: "hesap bildirimi", not: "not", hedef: "hedef bildirimi",
  envanter: "envanter", mesaj: "mesaj",
};

type Satir = {
  id: string;
  user_id: string;
  tur: string;
  baslik: string;
  mesaj: string | null;
};

type Abonelik = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

function ozet(satirlar: Satir[]): { baslik: string; mesaj: string; tur: string } {
  if (satirlar.length === 1) {
    const s = satirlar[0];
    return { baslik: s.baslik, mesaj: s.mesaj ?? "", tur: s.tur };
  }

  const sayim = new Map<string, number>();
  for (const s of satirlar) sayim.set(s.tur, (sayim.get(s.tur) ?? 0) + 1);

  // Hepsi aynı türdense tür adıyla söylenebiliyor: "79 yeni görev".
  if (sayim.size === 1) {
    const tur = satirlar[0].tur;
    return {
      baslik: `${satirlar.length} yeni ${TUR_AD[tur] ?? "bildirim"}`,
      mesaj: satirlar[0].baslik,
      tur,
    };
  }

  // Karışıksa dökümü gövdeye: "12 görev · 3 plan bildirimi".
  const dokum = [...sayim.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([tur, adet]) => `${adet} ${TUR_AD[tur] ?? "bildirim"}`)
    .join(" · ");

  return { baslik: `${satirlar.length} yeni bildirim`, mesaj: dokum, tur: "karisik" };
}

// ── KENDİ KENDİNİ SINAMA ────────────────────────────────────────
//
// Bu servisin en kırılgan yeri `npm:web-push` ve onun dayandığı
// `node:crypto` (ECDH, HKDF, AES-GCM). Edge Runtime bunu destekliyor
// ama bir sürüm değişiminde sessizce kırılabilir — ve kırıldığında
// belirti "bildirimler gelmiyor" olur, ki sebebini aramak saatler
// yer.
//
// O yüzden tek seferlik bir sınama: kendi ürettiği geçici bir VAPID
// çiftiyle sahte bir aboneliğe şifreli istek HAZIRLIYOR (hiçbir yere
// göndermiyor). Şifreleme çalışıyorsa başlıklar ve gövde çıkıyor.
//
// Sonucu yalnız 401 yanıtında görünüyor: oraya ancak geçerli bir
// proje jetonu olan biri ulaşıyor ve yanıtta hiçbir sır yok (anahtar
// çifti o çağrıya özel üretiliyor, hiçbir yerde saklanmıyor).
function sifrelemeSinamasi(): string {
  try {
    const cift = webpush.generateVAPIDKeys();
    webpush.setVapidDetails("mailto:sinama@example.com", cift.publicKey, cift.privateKey);

    // Sahte ama BİÇİMİ geçerli abonelik: p256dh 65 baytlık sıkıştırılmamış
    // P-256 açık anahtarı, auth 16 baytlık tuz olmak zorunda.
    const p256dh = webpush.generateVAPIDKeys().publicKey;
    const auth = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

    const detay = webpush.generateRequestDetails(
      { endpoint: "https://example.com/push/sinama", keys: { p256dh, auth } },
      JSON.stringify({ baslik: "sinama" }),
    );

    const uzunluk = (detay.body as Uint8Array | undefined)?.length ?? 0;
    if (!detay.headers?.Authorization || uzunluk === 0) return "kirik: bos yanit";
    return `tamam (${uzunluk} bayt sifreli govde)`;
  } catch (e) {
    return `kirik: ${e instanceof Error ? e.message : String(e)}`;
  }
}

Deno.serve(async (istek) => {
  const servisAnahtari = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const vapidAcik = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
  const vapidGizli = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
  const vapidKime = Deno.env.get("VAPID_SUBJECT") ?? "mailto:destek@mekapp.co";

  // ── KAPI ──────────────────────────────────────────────────────
  // `verify_jwt` zaten geçerli bir JWT istiyor ama HERHANGİ bir
  // kullanıcının jetonu da geçerli. Burada ham jeton servis
  // anahtarına birebir eşitleniyor: çağırabilecek tek şey cron.
  const jeton = (istek.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!servisAnahtari || jeton !== servisAnahtari) {
    // Şifreleme sınaması burada: kurulumu yapan kişi anon anahtarla
    // çağırıp altyapının sağlam olduğunu görebiliyor (bkz. yukarıdaki not).
    return new Response(JSON.stringify({ hata: "yetkisiz", sifreleme: sifrelemeSinamasi() }), {
      status: 401, headers: { "Content-Type": "application/json" },
    });
  }

  if (!vapidAcik || !vapidGizli) {
    // Anahtarlar girilmeden gönderim yapılamıyor. 200 dönüyor ki
    // cron kaydı her dakika kırmızıya boyanmasın.
    return new Response(JSON.stringify({ durum: "vapid anahtarlari tanimsiz" }), {
      status: 200, headers: { "Content-Type": "application/json" },
    });
  }

  webpush.setVapidDetails(vapidKime, vapidAcik, vapidGizli);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, servisAnahtari, {
    auth: { persistSession: false },
  });

  // ── 1. KUYRUKTAN AL ───────────────────────────────────────────
  // Okuma ve damgalama tek deyimde (işlev tarafında): aynı satır
  // ikinci bir tura düşmüyor.
  const { data: satirlar, error: kuyrukHatasi } = await db
    .rpc("push_kuyruktan_al", { p_limit: 500 });

  if (kuyrukHatasi) {
    return new Response(JSON.stringify({ hata: kuyrukHatasi.message }), {
      status: 500, headers: { "Content-Type": "application/json" },
    });
  }
  if (!satirlar?.length) {
    return new Response(JSON.stringify({ gonderilen: 0, kullanici: 0 }), {
      status: 200, headers: { "Content-Type": "application/json" },
    });
  }

  // ── 2. KULLANICIYA GÖRE GRUPLA ────────────────────────────────
  const kullanicilar = new Map<string, Satir[]>();
  for (const s of satirlar as Satir[]) {
    const liste = kullanicilar.get(s.user_id);
    if (liste) liste.push(s);
    else kullanicilar.set(s.user_id, [s]);
  }

  // ── 3. ABONELİKLERİ TEK SORGUDA ÇEK ───────────────────────────
  const { data: abonelikler } = await db
    .from("push_abonelikleri")
    .select("user_id, endpoint, p256dh, auth")
    .in("user_id", [...kullanicilar.keys()]);

  const cihazlar = new Map<string, Abonelik[]>();
  for (const a of (abonelikler ?? []) as (Abonelik & { user_id: string })[]) {
    const liste = cihazlar.get(a.user_id);
    if (liste) liste.push(a);
    else cihazlar.set(a.user_id, [a]);
  }

  // ── 4. GÖNDER ─────────────────────────────────────────────────
  let gonderilen = 0;
  let silinen = 0;
  let basarisiz = 0;

  const isler: Promise<void>[] = [];

  for (const [userId, grup] of kullanicilar) {
    const hedefler = cihazlar.get(userId);
    if (!hedefler?.length) continue;   // aboneliği yok: zil zaten gösteriyor

    const { baslik, mesaj, tur } = ozet(grup);
    const yuk = JSON.stringify({ baslik, mesaj, tur, url: "/" });

    for (const cihaz of hedefler) {
      isler.push((async () => {
        try {
          const detay = webpush.generateRequestDetails(
            { endpoint: cihaz.endpoint, keys: { p256dh: cihaz.p256dh, auth: cihaz.auth } },
            yuk,
            { TTL: 3600 },   // 1 saat teslim edilemezse düşsün: zil asıl kayıt
          );

          const yanit = await fetch(detay.endpoint, {
            method: "POST",
            headers: detay.headers as Record<string, string>,
            body: detay.body as BodyInit,
          });

          if (yanit.status === 404 || yanit.status === 410) {
            // Kurulum artık yok (uygulama silinmiş, tarayıcı verisi
            // temizlenmiş). Satırı tutmak her turda boşa istek demek.
            await db.rpc("push_abonelik_sil", { p_endpoint: cihaz.endpoint });
            silinen++;
            return;
          }

          if (yanit.ok) {
            gonderilen++;
            await db.rpc("push_sonuc_yaz", { p_endpoint: cihaz.endpoint, p_basarili: true });
          } else {
            basarisiz++;
            await db.rpc("push_sonuc_yaz", { p_endpoint: cihaz.endpoint, p_basarili: false });
          }
        } catch (_e) {
          basarisiz++;
        }
      })());
    }
  }

  await Promise.all(isler);

  // Bildirim satırları yeniden denenmek üzere geri AÇILMIYOR.
  // Gönderilemeyen bildirim kayıp sayılıyor, çünkü asıl kayıt
  // uygulamadaki zil; başarısız satırı geri açmak, push servisi
  // günlerce hata verirse sonsuz bir tur demek olurdu.
  return new Response(
    JSON.stringify({
      bildirim: satirlar.length,
      kullanici: kullanicilar.size,
      gonderilen, silinen, basarisiz,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
});
