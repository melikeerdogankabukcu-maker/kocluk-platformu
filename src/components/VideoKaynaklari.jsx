import { useState, useEffect, useCallback } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { analizGonder, analizGetir } from "../lib/servisApi";
import { API_URL } from "../lib/config";
import { useTopics } from "../lib/TopicsContext";
import { kazanimTahmini, sureMetni, kapakAdresi, tanitimMi,
         dersGunleri, videolariYay, gorevSatirlari } from "../lib/videoKaynagi";
import { RENK, BOSLUK, KOSE, YAZI, SIMGE } from "../lib/tasarim";
import Card from "./Card";
import SectionTitle from "./SectionTitle";

// Koçun video kaynaklarını yönettiği ekran.
//
// ── NEDEN İÇE AKTARMA SUNUCUDAN GEÇİYOR ─────────────────────────
// Tarayıcı bir oynatma listesinin videolarını okuyamıyor: YouTube
// herkese açık JSON vermiyor ve CORS kapalı. Sayfa metnini kopyalamak
// başlıkları verir ama VİDEO KİMLİĞİNİ vermez; kimlik olmadan gömme
// adresi kurulamaz. Anahtar da tarayıcıya konulamaz. Bu yüzden
// /video/liste ucu var (bkz. kocluk-backend/app/video.py).
//
// ── SUNUCU VERİTABANINA YAZMIYOR ────────────────────────────────
// Uç nokta yalnız videoları döndürüyor; kaydı bu ekran kendi
// oturumuyla yapıyor. Böylece "kaynağı kim ekleyebilir, kim görebilir"
// kararı satır güvenliğinde (RLS) kalıyor.

// `cikarilan`: içe aktarma ÖNİZLEMESİNDE kaydedilmeyecek videoların
// dis_id'leri. Kaydetmeden eleniyor, yani tanıtım videoları tabloya
// hiç girmiyor — sonradan temizlemekten ucuz.
const BOS_FORM = { adres: "", ders: "", yukleniyor: false, sonuc: null, hata: null,
                   cikarilan: [] };

// ── "kendi" KİPİ (L.3) ──────────────────────────────────────────
// Koçsuz öğrenci kendi koçu yerine geçiyor ve kendi video kaynağını
// kurabiliyor. Veritabanı bunu BAŞTAN BERİ veriyordu: yazma ilkesi
// `sahip_id = auth.uid()` diyor, rol sormuyor. Eksik olan yalnız
// arayüzdü — bileşen koç panelinde duruyordu.
//
// Görünürlük de hazırdı: `video_kaynagi_gorunur_mu` (PR #32) sahibine
// ve gömülü platform kaynaklarına izin veriyor, başkasınınkine değil.
// Yani öğrencinin kendi kaynağı yalnız kendisine görünüyor.
//
// ── TEK GERÇEK ENGEL: teacher_id ────────────────────────────────
// Koçsuz öğrencinin görev ekleme ilkesi `teacher_id IS NULL` şart
// koşuyor (kocsuz_ogrenci_migration.sql, 3. bölüm): öğrenci kendi
// koçunun kimliğiyle görev yazıp uydurma bir doğrulama kuramasın.
// Bileşen ise teacher_id'ye userId yazıyordu — kendi kendine atamada
// RLS bunu reddederdi. O yüzden "kendi" kipinde teacher_id boş
// gidiyor, tıpkı KendiGoreviFormu'ndaki gibi.
export default function VideoKaynaklari({
  userId, students = [], color: c, baslik = "Video Kaynakları",
  kendi = false,
}) {
  const { EXAM_TOPICS, examSubjectsOf, topicsOf } = useTopics();

  const [acik, setAcik]           = useState(false);
  const [kaynaklar, setKaynaklar] = useState([]);
  const [sayilar, setSayilar]     = useState({});   // kaynak_id -> video sayısı
  const [secili, setSecili]       = useState(null); // açılan kaynak
  const [videolar, setVideolar]   = useState([]);
  const [form, setForm]           = useState(BOS_FORM);
  // ── ÜÇ DURUM, İKİ DEĞİL ───────────────────────────────────────
  // İlk hâli boolean'dı ve istek DÜŞTÜĞÜNDE false'a geçiyordu; ekran
  // da "sunucuda YOUTUBE_API_KEY tanımlı değil" diyordu. Anahtar
  // yerindeyken bu mesaj çıktı: bilmediği bir şeyi iddia ediyordu.
  //
  // Render ücretsiz planda uykuya geçiyor ve ilk istek 30-60 saniye
  // sürebiliyor ya da düşebiliyor. "Soramadım" ile "sordum, anahtar
  // yok" aynı şey değil; ikincisi koçun yapacağı bir iş, birincisi
  // beklemesi gereken bir durum.
  //   null           = henüz sorulmadı
  //   "hazir"        = anahtar var
  //   "anahtar-yok"  = sorduk, anahtar tanımsız
  //   "ulasilamadi"  = soramadık
  const [servisHazir, setHazir]   = useState(null);
  const [islemde, setIslemde]     = useState(false);
  // Çıkarılan videolar listeden düşüyor ama kaybolmuyor: bu anahtar
  // onları geri getiriyor. Varsayılan kapalı — açık olsaydı çıkarma
  // ekranda hiçbir şeyi değiştirmezdi.
  const [gizliGoster, setGizliGoster] = useState(false);

  // ── ATAMA ─────────────────────────────────────────────────────
  // Seçim video kimliklerinden oluşuyor; boşsa atama paneli çıkmıyor.
  const [secililer, setSecililer] = useState(() => new Set());
  const [atama, setAtama] = useState({
    ogrenciler: [], baslangic: "", gunde: "1", acik: false,
  });

  const secimDegis = (id) => setSecililer(s => {
    const y = new Set(s);
    y.has(id) ? y.delete(id) : y.add(id);
    return y;
  });

  // Dersler TYT+AYT birleşimi: bir kaynak tek derse ait oluyor ve o
  // ders iki sınav türünde de geçebiliyor.
  const dersler = [...new Set([...examSubjectsOf("TYT"), ...examSubjectsOf("AYT")])];

  const yukle = useCallback(async () => {
    const { veri } = await calistir(
      supabase.from("video_kaynaklari").select("*").order("created_at", { ascending: false }),
      "Video kaynaklari", { sessiz: true });
    setKaynaklar(veri ?? []);

    // Sayılar tek sorguda: kaynak başına ayrı istek atmak, on kaynakta
    // on istek demek olurdu.
    const { veri: v } = await calistir(
      supabase.from("kaynak_videolari").select("kaynak_id"),
      "Video sayilari", { sessiz: true });
    const s = {};
    (v ?? []).forEach(r => { s[r.kaynak_id] = (s[r.kaynak_id] ?? 0) + 1; });
    setSayilar(s);
  }, []);

  useEffect(() => { if (acik) yukle(); }, [acik, yukle]);

  // Anahtar tanımlı mı. Kimlik istemeyen hafif bir uç.
  //
  // UYKUDAN KALKMA İÇİN BİR KEZ TEKRAR DENİYOR: Render ücretsiz planda
  // servisi durduruyor ve ilk istek zaman aşımına uğrayabiliyor. Tek
  // denemede vazgeçmek, uyuyan bir servisi "bozuk" ilan etmek olurdu.
  const durumSor = useCallback(async () => {
    setHazir(null);
    for (const bekle of [0, 3000]) {
      if (bekle) await new Promise(r => setTimeout(r, bekle));
      try {
        const res = await analizGetir("/video/durum");
        if (!res.ok) continue;
        const d = await res.json();
        setHazir(d.hazir ? "hazir" : "anahtar-yok");
        return;
      } catch { /* sonraki deneme */ }
    }
    setHazir("ulasilamadi");
  }, []);

  useEffect(() => { if (acik && servisHazir === null) durumSor(); },
            [acik, servisHazir, durumSor]);

  const videolariYukle = async (kaynak) => {
    setSecili(kaynak);
    const { veri } = await calistir(
      supabase.from("kaynak_videolari").select("*")
        .eq("kaynak_id", kaynak.id).order("sira"),
      "Kaynak videolari", { sessiz: true });
    setVideolar(veri ?? []);
  };

  // ── İÇE AKTARMA ───────────────────────────────────────────────
  const iceAktar = async () => {
    if (!form.adres.trim() || !form.ders) return;
    setForm(f => ({ ...f, yukleniyor: true, hata: null, sonuc: null }));
    try {
      const res = await analizGonder("/video/liste", { adres: form.adres.trim() });
      const govde = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(govde.detail || `Liste okunamadı (HTTP ${res.status})`);
      setForm(f => ({ ...f, yukleniyor: false, sonuc: govde, cikarilan: [] }));
    } catch (e) {
      setForm(f => ({ ...f, yukleniyor: false, hata: e.message }));
    }
  };

  // Önizlemede çıkarılan videolar. Kaydet ve sayaç aynı listeyi
  // okusun diye tek yerden türetiliyor.
  const kaydedilecek = (form.sonuc?.videolar ?? [])
    .filter(v => !form.cikarilan.includes(v.dis_id));

  const cikarmaDegis = (disId) => setForm(f => ({
    ...f,
    cikarilan: f.cikarilan.includes(disId)
      ? f.cikarilan.filter(x => x !== disId)
      : [...f.cikarilan, disId],
  }));

  const kaydet = async () => {
    const s = form.sonuc;
    if (!s || !kaydedilecek.length) return;
    setIslemde(true);

    const { veri: kaynak, hata } = await calistir(
      supabase.from("video_kaynaklari").insert({
        tur: "youtube_liste", baslik: s.baslik, kanal: s.kanal,
        dis_id: s.dis_id, adres: s.adres, son_aktarim: new Date().toISOString(),
      }).select().single(),
      "Video kaynagi ekleme");

    if (hata) { setIslemde(false); return; }

    // Konu tahmini İSTEMCİDE: müfredat listesi burada hazır
    // (TopicsContext) ve sunucuya müfredatı ikinci kez taşımak
    // gerekmiyor. Tahmin yanlışsa koç aşağıdaki listeden düzeltiyor.
    const satirlar = kaydedilecek.map(v => {
      const t = kazanimTahmini(v.baslik, EXAM_TOPICS, form.ders);
      return {
        kaynak_id: kaynak.id, dis_id: v.dis_id, baslik: v.baslik,
        sira: v.sira, sure_sn: v.sure_sn, durum: v.durum,
        subject: form.ders,
        exam_type: t?.exam_type ?? null,
        topic: t?.topic ?? null,
      };
    });

    await calistir(supabase.from("kaynak_videolari").insert(satirlar),
                   "Kaynak videolari ekleme");
    setIslemde(false);
    setForm(BOS_FORM);
    await yukle();
  };

  // ── ÖDEVE ÇEVİRME ─────────────────────────────────────────────
  // Videolar dersin ÇALIŞMA GÜNLERİNE yayılıyor (Fizik Pzt/Çar/Cum,
  // Kimya Sal/Per/Cmt). Hazır programlarda kurulan düzenin aynısı:
  // fizik videosunu kimya gününe atmak, o gün üç fen dersi demek
  // olurdu ve "günde 2 fen dersi" dengesi bozulurdu.
  const odevVer = async (kaynakVideolari) => {
    // Yalnız 'var': 'kaldirildi' YouTube'da yok, 'gizli' koçun
    // listeden çıkardığı. İkisi de ödev olmaz.
    const liste = kaynakVideolari.filter(v => v.durum === "var");
    // "kendi" kipinde öğrenci seçimi yok: alıcı kendisi.
    const alicilar = kendi ? [userId] : atama.ogrenciler;
    if (!liste.length || !alicilar.length || !atama.baslangic) return;
    setIslemde(true);

    const ders = liste[0]?.subject;
    const yayilmis = videolariYay(liste, {
      baslangic: atama.baslangic,
      gunde: atama.gunde,
      gunler: dersGunleri(ders),
    });
    const satirlar = gorevSatirlari(yayilmis, {
      // teacher_id BOŞ: koçsuz öğrencinin ekleme ilkesi bunu şart
      // koşuyor. Kendi kimliğini yazmak RLS tarafından reddedilirdi.
      teacherId: kendi ? null : userId,
      ogrenciler: alicilar,
    });

    const { hata } = await calistir(supabase.from("tasks").insert(satirlar),
                                    "Video odevi atama");
    setIslemde(false);
    if (hata) return;
    setSecililer(new Set());
    setAtama(a => ({ ...a, acik: false }));
    const sonTarih = yayilmis.at(-1)?.tarih;
    alert(`${satirlar.length} ${kendi ? "video planınıza eklendi" : "ödev atandı"}.` +
          (sonTarih ? ` Son video ${sonTarih} tarihinde.` : ""));
  };

  // ── YENİDEN AKTARMA ───────────────────────────────────────────
  // Kanal yeni video eklemiş olabiliyor ya da bir video kaldırılmış.
  //
  // UPSERT KULLANILMIYOR: koçun elle düzelttiği konu eşleştirmesini
  // ezerdi. Yeni videolar ekleniyor, var olanların yalnız BAŞLIK,
  // SIRA, SÜRE ve DURUM alanları güncelleniyor; konu alanlarına
  // dokunulmuyor.
  const yenidenAktar = async (kaynak) => {
    setIslemde(true);
    try {
      const res = await analizGonder("/video/liste", { adres: kaynak.adres || kaynak.dis_id });
      const govde = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(govde.detail || "Liste okunamadı");

      const { veri: mevcut } = await calistir(
        supabase.from("kaynak_videolari").select("id, dis_id, durum").eq("kaynak_id", kaynak.id),
        "Mevcut videolar", { sessiz: true });
      const harita = new Map((mevcut ?? []).map(r => [r.dis_id, r]));

      const yeniler = [];
      for (const v of govde.videolar ?? []) {
        const mevcutSatir = harita.get(v.dis_id);
        if (mevcutSatir) {
          // ── ÇIKARILAN VİDEO GERİ GELMİYOR ───────────────────
          // YouTube her videoyu 'var' diye veriyor. Durumu körü
          // körüne yazsaydık koçun listeden çıkardığı tanıtım
          // videoları her yenilemede geri gelirdi — çıkarmanın
          // kalıcı olmasının tek sebebi bu satır.
          await calistir(
            supabase.from("kaynak_videolari").update({
              baslik: v.baslik, sira: v.sira, sure_sn: v.sure_sn,
              ...(mevcutSatir.durum === "gizli" ? {} : { durum: v.durum }),
            }).eq("id", mevcutSatir.id), "Video guncelleme", { sessiz: true });
        } else {
          const t = kazanimTahmini(v.baslik, EXAM_TOPICS, kaynak.ders ?? null);
          yeniler.push({
            kaynak_id: kaynak.id, dis_id: v.dis_id, baslik: v.baslik,
            sira: v.sira, sure_sn: v.sure_sn, durum: v.durum,
            exam_type: t?.exam_type ?? null, topic: t?.topic ?? null,
          });
        }
      }
      if (yeniler.length) {
        await calistir(supabase.from("kaynak_videolari").insert(yeniler),
                       "Yeni videolar");
      }
      await calistir(
        supabase.from("video_kaynaklari")
          .update({ son_aktarim: new Date().toISOString() }).eq("id", kaynak.id),
        "Aktarim zamani", { sessiz: true });

      await yukle();
      if (secili?.id === kaynak.id) await videolariYukle(kaynak);
      alert(`${govde.videolar?.length ?? 0} video okundu, ${yeniler.length} yeni eklendi.`);
    } catch (e) {
      alert("Yeniden aktarma başarısız: " + e.message);
    }
    setIslemde(false);
  };

  const kaynakSil = async (kaynak) => {
    if (!window.confirm(`"${kaynak.baslik}" kaynağı ve videoları silinecek. Bu işlem geri alınamaz.\n\nBu kaynaktan atanmış ödevler SİLİNMİYOR; videoyu oynatmaya devam ediyorlar.`)) return;
    setIslemde(true);
    await calistir(supabase.from("video_kaynaklari").delete().eq("id", kaynak.id),
                   "Kaynak silme");
    setIslemde(false);
    if (secili?.id === kaynak.id) { setSecili(null); setVideolar([]); }
    await yukle();
  };

  // ── LİSTEDEN ÇIKARMA ──────────────────────────────────────────
  // Satır SİLİNMİYOR, 'gizli' işaretleniyor. Silseydik "Yenile"
  // listeyi YouTube'dan baştan okuyup tabloda olmayan her videoyu
  // yeni sayardı: çıkarılan tanıtım videoları ilk yenilemede geri
  // gelir, koç aynı işi her seferinde tekrarlardı.
  //
  // 'kaldirildi' ile karıştırılmıyor: o YouTube'da yok demek, bu
  // "duruyor ama bu listede istemiyorum" demek.
  const durumYaz = async (video, durum) => {
    setVideolar(vs => vs.map(v => v.id === video.id ? { ...v, durum } : v));
    setSecililer(s => { const y = new Set(s); y.delete(video.id); return y; });
    await calistir(
      supabase.from("kaynak_videolari").update({ durum }).eq("id", video.id),
      "Video durumu", { sessiz: true });
  };

  const gizliSayisi = videolar.filter(v => v.durum === "gizli").length;

  // Konu eşleştirmesi anında kaydediliyor. "Kaydet" düğmesi koysaydık
  // koç 122 satırı düzeltip basmayı unuttuğunda hepsi kaybolurdu.
  const konuYaz = async (video, alan, deger) => {
    setVideolar(vs => vs.map(v => v.id === video.id ? { ...v, [alan]: deger } : v));
    await calistir(
      supabase.from("kaynak_videolari").update({ [alan]: deger || null }).eq("id", video.id),
      "Konu esleme", { sessiz: true });
  };

  const kucukDugme = (ek = {}) => ({
    padding: `${BOSLUK.xs}px ${BOSLUK.m}px`, borderRadius: KOSE.tam,
    border: `1px solid ${RENK.cizgi}`, background: RENK.kart,
    color: RENK.metinSoluk, fontSize: YAZI.ikincil, fontWeight: 600,
    cursor: "pointer", fontFamily: "inherit", ...ek,
  });

  // Kartın kimliği sekme kimliğiyle AYNI (`bolum-video`) ve bu doğru:
  // Bolum'un sekme `id`'si DOM'a yazılmıyor, kayıt defterine giriyor
  // (sekmeSahibi); buradaki ise kaydırma hedefi. bolumeGit önce sekmeyi
  // açıyor, sonra bu kimliğe kaydırıyor. SoruBankasi da aynı kalıpta.
  return (
    <Card id="bolum-video">
      <SectionTitle simge={SIMGE.kaynak} title={baslik} color={c.mid}
        acik={acik} onToggle={() => setAcik(v => !v)} />

      {!acik ? null : (
        <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.m }}>

          {/* ── Telif notu. Ekranda duruyor çünkü bu alana izinsiz
                girilmiyor: videolar başkasının içeriği ve YouTube'un
                kendi oynatıcısıyla gömülüyor. ───────────────────── */}
          <div style={{
            fontSize: YAZI.ikincil, color: RENK.metinIkincil, lineHeight: 1.5,
            background: RENK.zemin, padding: BOSLUK.m, borderRadius: KOSE.m,
          }}>
            Videolar <b>YouTube'da kalıyor</b> ve uygulama içinde YouTube'un
            kendi oynatıcısıyla gösteriliyor. İndirilmiyor, kopyalanmıyor.
            Kaynağın kanal adı öğrenciye de görünüyor.
          </div>

          {servisHazir === null && (
            <div style={{ fontSize: YAZI.ikincil, color: RENK.metinSoluk }}>
              Servis yoklanıyor… (uykudaysa bir dakikayı bulabilir)
            </div>
          )}

          {servisHazir === "anahtar-yok" && (
            <div style={{
              fontSize: YAZI.ikincil, color: RENK.uyari.metin,
              background: RENK.uyari.zemin, padding: BOSLUK.m, borderRadius: KOSE.m,
            }}>
              İçe aktarma kapalı: sunucuda <code>YOUTUBE_API_KEY</code> tanımlı değil.
            </div>
          )}

          {servisHazir === "ulasilamadi" && (
            <div style={{
              fontSize: YAZI.ikincil, color: RENK.uyari.metin,
              background: RENK.uyari.zemin, padding: BOSLUK.m, borderRadius: KOSE.m,
              display: "flex", gap: BOSLUK.s, alignItems: "center", flexWrap: "wrap",
            }}>
              {/* ── ADRESLER MESAJDA YAZIYOR ────────────────────
                  "Sunucuya ulaşılamadı" tek başına hangi sunucu
                  olduğunu söylemiyor ve sebebi tahmine bırakıyor.
                  İki adres de görününce ayrım bir bakışta çıkıyor:
                  sunucu adresi localhost ise yayına çıkmamış bir
                  yapılandırma, sayfa adresi beklenenden farklıysa
                  sunucunun CORS listesinde olmayan bir alan adı.
                  İlk denemede bunu bilmediğimiz için iki tur gitti. */}
              <span style={{ flex: 1, minWidth: 180 }}>
                Sunucuya ulaşılamadı. Servis uykuda olabilir; birkaç saniye
                sonra tekrar deneyin. Form yine de açık.
                <br />
                <span style={{ fontSize: YAZI.mikro, color: RENK.metinSoluk }}>
                  sunucu: <code>{API_URL}</code>
                  {" · "}sayfa: <code>{typeof window !== "undefined" ? window.location.origin : "?"}</code>
                </span>
              </span>
              <button onClick={durumSor} style={kucukDugme()}>Tekrar dene</button>
            </div>
          )}

          {/* ── Yeni liste ekleme ──────────────────────────────── */}
          {/* Form "ulasilamadi" hâlinde de çiziliyor: yoklama düşmüş
              olabilir ama asıl istek uyanmış bir servise gidip
              çalışabilir. Formu gizlemek, çalışan bir özelliği
              yoklamanın başarısızlığı yüzünden kapatmak olurdu. */}
          {(servisHazir === "hazir" || servisHazir === "ulasilamadi") && (
            <div style={{
              display: "flex", flexDirection: "column", gap: BOSLUK.s,
              border: `1px dashed ${c.mid}`, borderRadius: KOSE.m, padding: BOSLUK.m,
            }}>
              <input
                value={form.adres}
                onChange={e => setForm(f => ({ ...f, adres: e.target.value, sonuc: null, hata: null }))}
                placeholder="YouTube oynatma listesi adresi"
                style={{
                  padding: `${BOSLUK.s}px ${BOSLUK.m}px`, borderRadius: KOSE.m,
                  border: `1px solid ${RENK.cizgi}`, fontSize: YAZI.govde,
                  fontFamily: "inherit",
                }} />
              <div style={{ display: "flex", gap: BOSLUK.s, alignItems: "center", flexWrap: "wrap" }}>
                <select value={form.ders}
                  onChange={e => setForm(f => ({ ...f, ders: e.target.value }))}
                  style={{
                    padding: `${BOSLUK.s}px ${BOSLUK.m}px`, borderRadius: KOSE.m,
                    border: `1px solid ${RENK.cizgi}`, fontSize: YAZI.ikincil,
                    fontFamily: "inherit", flex: 1, minWidth: 120,
                  }}>
                  <option value="">Ders seçin…</option>
                  {dersler.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <button onClick={iceAktar}
                  disabled={form.yukleniyor || !form.adres.trim() || !form.ders}
                  style={kucukDugme({
                    background: c.bg, color: "#fff", border: "none",
                    opacity: (form.yukleniyor || !form.adres.trim() || !form.ders) ? 0.5 : 1,
                  })}>
                  {form.yukleniyor ? "Okunuyor…" : "İçe aktar"}
                </button>
              </div>

              {form.hata && (
                <div style={{ fontSize: YAZI.ikincil, color: RENK.hata.metin }}>
                  {form.hata}
                  {/* Tarayıcının "Failed to fetch"i sebebi söylemiyor:
                      ağ yok, sunucu uykuda ya da sayfanın alan adı
                      sunucunun izin listesinde değil. Adresler burada
                      olunca hangisi olduğu görünüyor. */}
                  {/failed to fetch|networkerror|load failed/i.test(form.hata) && (
                    <div style={{ fontSize: YAZI.mikro, color: RENK.metinSoluk, marginTop: 2 }}>
                      sunucu: <code>{API_URL}</code>
                      {" · "}sayfa: <code>{typeof window !== "undefined" ? window.location.origin : "?"}</code>
                      <br />
                      Sayfa adresi sunucunun izin listesinde (CORS_ORIGINS) yoksa
                      istek tarayıcıda engellenir.
                    </div>
                  )}
                </div>
              )}

              {form.sonuc && (
                <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.xs }}>
                  <div style={{ fontSize: YAZI.govde, fontWeight: 700, color: RENK.metinBaslik }}>
                    {form.sonuc.baslik}
                  </div>
                  <div style={{ fontSize: YAZI.ikincil, color: RENK.metinSoluk }}>
                    {form.sonuc.kanal} · {form.sonuc.video_sayisi} video
                    {form.sonuc.kayip_sayisi > 0 && ` · ${form.sonuc.kayip_sayisi} kaldırılmış`}
                  </div>

                  {/* ── KAYDETMEDEN ELEME ──────────────────────────
                      Listede konu anlatımının yanında kanalın
                      duyuruları da geliyor ("abone olun", tanıtım).
                      Burada çıkarılan video tabloya HİÇ girmiyor;
                      sonradan temizlemekten ucuz ve koçun ödev
                      seçtiği liste baştan temiz oluyor. */}
                  {(form.sonuc.videolar?.length ?? 0) > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.xs,
                                  marginTop: BOSLUK.xs }}>
                      <div style={{ display: "flex", gap: BOSLUK.s, alignItems: "baseline",
                                    flexWrap: "wrap" }}>
                        <span style={{ flex: 1, minWidth: 150, fontSize: YAZI.mikro,
                                       color: RENK.metinSoluk }}>
                          İşareti kaldırdığınız video kaydedilmez.
                          {" "}<b>{kaydedilecek.length}</b> video kaydedilecek.
                        </span>
                        {/* Öneri, otomatik eleme değil: başlığında
                            "tanıtım" geçen bir KONU videosu sessizce
                            kaybolmasın diye kararı koç veriyor. */}
                        {(() => {
                          const tanitimlar = form.sonuc.videolar.filter(v => tanitimMi(v.baslik));
                          const hepsiCikti = tanitimlar.length > 0 &&
                            tanitimlar.every(v => form.cikarilan.includes(v.dis_id));
                          if (!tanitimlar.length || hepsiCikti) return null;
                          return (
                            <button type="button"
                              onClick={() => setForm(f => ({
                                ...f,
                                cikarilan: [...new Set([...f.cikarilan,
                                                        ...tanitimlar.map(v => v.dis_id)])],
                              }))}
                              style={kucukDugme()}>
                              Tanıtım gibi görünen {tanitimlar.length} videoyu çıkar
                            </button>
                          );
                        })()}
                      </div>

                      <div style={{
                        maxHeight: 240, overflowY: "auto", display: "flex",
                        flexDirection: "column", gap: 2,
                        border: `1px solid ${RENK.cizgi}`, borderRadius: KOSE.s,
                        padding: BOSLUK.xs,
                      }}>
                        {form.sonuc.videolar.map(v => {
                          const cikti = form.cikarilan.includes(v.dis_id);
                          return (
                            <label key={v.dis_id} style={{
                              display: "flex", gap: BOSLUK.xs, alignItems: "center",
                              fontSize: YAZI.mikro, cursor: "pointer",
                              color: cikti ? RENK.metinCokSoluk : RENK.metinBaslik,
                              textDecoration: cikti ? "line-through" : "none",
                            }}>
                              <input type="checkbox" checked={!cikti}
                                onChange={() => cikarmaDegis(v.dis_id)}
                                style={{ flexShrink: 0, width: 15, height: 15 }} />
                              <span style={{ flex: 1, minWidth: 0, overflow: "hidden",
                                             textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {v.baslik}
                              </span>
                              <span style={{ flexShrink: 0, color: RENK.metinCokSoluk }}>
                                {sureMetni(v.sure_sn)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button onClick={kaydet} disabled={islemde || !kaydedilecek.length}
                    style={kucukDugme({
                      background: c.bg, color: "#fff", border: "none",
                      alignSelf: "flex-start", marginTop: BOSLUK.xs,
                      opacity: (islemde || !kaydedilecek.length) ? 0.5 : 1,
                    })}>
                    {islemde ? "Kaydediliyor…" : `Kaynağı kaydet (${kaydedilecek.length} video)`}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── Kaynak listesi ─────────────────────────────────── */}
          {kaynaklar.length === 0 ? (
            <div style={{ fontSize: YAZI.ikincil, color: RENK.metinCokSoluk, textAlign: "center", padding: BOSLUK.m }}>
              Henüz video kaynağı yok.
            </div>
          ) : kaynaklar.map(k => (
            <div key={k.id} style={{
              border: `1px solid ${RENK.cizgi}`, borderRadius: KOSE.m, padding: BOSLUK.m,
            }}>
              <div style={{ display: "flex", gap: BOSLUK.s, alignItems: "flex-start", flexWrap: "wrap" }}>
                <div style={{ flex: 1, minWidth: 140 }}>
                  <div style={{ fontSize: YAZI.vurgu, fontWeight: 700, color: RENK.metinBaslik }}>
                    {k.baslik}
                  </div>
                  <div style={{ fontSize: YAZI.kucuk, color: RENK.metinSoluk, marginTop: 2 }}>
                    {k.kanal ? `${k.kanal} · ` : ""}{sayilar[k.id] ?? 0} video
                    {k.sahip_id === null && " · platform kaynağı"}
                  </div>
                </div>
                <button onClick={() => secili?.id === k.id ? (setSecili(null), setVideolar([])) : videolariYukle(k)}
                  style={kucukDugme()}>
                  {secili?.id === k.id ? "Kapat" : "Videolar"}
                </button>
                {/* ── YENİLE VE SİL YALNIZ KENDİ KAYNAĞINDA ──────
                    Yazma ilkesi `sahip_id = auth.uid()` diyor; platform
                    kaynağında (sahip_id NULL) bu düğmeler RLS'e takılıp
                    hata veriyordu. Koçta da öyleydi ama görünmüyordu,
                    çünkü platform kaynağı listede nadirdi — koçsuz
                    öğrenci listesinin ÇOĞU platform kaynağı olacak.
                    Platform kaynakları göçle yönetiliyor, bu panelden
                    değil. */}
                {servisHazir !== "anahtar-yok" && k.sahip_id === userId && (
                  <button onClick={() => yenidenAktar(k)} disabled={islemde} style={kucukDugme()}>
                    Yenile
                  </button>
                )}
                <button
                  onClick={() => { videolariYukle(k); setAtama(a => ({ ...a, acik: true })); }}
                  style={kucukDugme({ background: c.light, color: c.text, border: "none" })}>
                  {kendi ? "Planıma ekle" : "Öğrenciye ata"}
                </button>
                {k.sahip_id === userId && (
                  <button onClick={() => kaynakSil(k)} disabled={islemde}
                    style={kucukDugme({ color: RENK.hata.metin })}>Sil</button>
                )}
              </div>

              {/* ── Videolar ve konu eşleştirmesi ─────────────── */}
              {secili?.id === k.id && (
                <div style={{ marginTop: BOSLUK.m, display: "flex", flexDirection: "column", gap: BOSLUK.xs }}>
                  <div style={{ fontSize: YAZI.kucuk, color: RENK.metinCokSoluk }}>
                    Konu eşleştirmesi tahmin; yanlışsa buradan düzeltin. Değişiklik
                    anında kaydediliyor.
                  </div>

                  {gizliSayisi > 0 && (
                    <div style={{ display: "flex", gap: BOSLUK.xs, alignItems: "baseline",
                                  flexWrap: "wrap" }}>
                      <span style={{ flex: 1, minWidth: 140, fontSize: YAZI.mikro,
                                     color: RENK.metinSoluk }}>
                        {gizliSayisi} video listeden çıkarılmış. Ödev seçiminde ve
                        plan bloğunda görünmüyorlar.
                      </span>
                      <button type="button" onClick={() => setGizliGoster(g => !g)}
                        style={kucukDugme()}>
                        {gizliGoster ? "Gizle" : "Göster"}
                      </button>
                    </div>
                  )}

                  {/* ── ATAMA PANELİ ──────────────────────────── */}
                  {atama.acik ? (
                    <div style={{
                      display: "flex", flexDirection: "column", gap: BOSLUK.s,
                      border: `1px solid ${c.mid}`, borderRadius: KOSE.m,
                      padding: BOSLUK.m, background: c.light,
                    }}>
                      <div style={{ fontSize: YAZI.ikincil, fontWeight: 700, color: RENK.metinBaslik }}>
                        {secililer.size
                          ? `${secililer.size} video atanacak`
                          : `Kaynağın tamamı atanacak (${videolar.filter(v => v.durum === "var").length} video)`}
                      </div>
                      <div style={{ fontSize: YAZI.mikro, color: RENK.metinSoluk }}>
                        {/* Günler dersten geliyor, koç seçmiyor: hazır
                            programlarla aynı düzen korunsun. */}
                        Dersin çalışma günlerine yayılacak
                        {videolar[0]?.subject ? ` (${videolar[0].subject})` : ""}.
                        Kaldırılmış videolar atlanıyor.
                      </div>

                      {/* Öğrenci seçici yalnız koçta: "kendi" kipinde
                          alıcı zaten kullanıcının kendisi. Tek
                          düğmelik bir seçim göstermek, seçilecek bir
                          şey varmış izlenimi verirdi. */}
                      <div style={{
                        display: kendi ? "none" : "flex",
                        flexWrap: "wrap", gap: BOSLUK.xs,
                      }}>
                        {students.map(s => {
                          const sec = atama.ogrenciler.includes(s.id);
                          return (
                            <button key={s.id}
                              onClick={() => setAtama(a => ({
                                ...a,
                                ogrenciler: sec ? a.ogrenciler.filter(x => x !== s.id)
                                                : [...a.ogrenciler, s.id],
                              }))}
                              style={kucukDugme({
                                background: sec ? c.bg : RENK.kart,
                                color: sec ? "#fff" : RENK.metinSoluk,
                                border: sec ? "none" : `1px solid ${RENK.cizgi}`,
                              })}>
                              {s.full_name ?? s.email ?? "Öğrenci"}
                            </button>
                          );
                        })}
                        {students.length === 0 && (
                          <span style={{ fontSize: YAZI.mikro, color: RENK.metinSoluk }}>
                            Onaylı öğrenciniz yok.
                          </span>
                        )}
                      </div>

                      <div style={{ display: "flex", gap: BOSLUK.s, alignItems: "center", flexWrap: "wrap" }}>
                        <label style={{ fontSize: YAZI.mikro, color: RENK.metinSoluk }}>
                          Başlangıç{" "}
                          <input type="date" value={atama.baslangic}
                            onChange={e => setAtama(a => ({ ...a, baslangic: e.target.value }))}
                            style={{ fontSize: YAZI.mikro, padding: 3, fontFamily: "inherit",
                                     border: `1px solid ${RENK.cizgi}`, borderRadius: KOSE.s }} />
                        </label>
                        <label style={{ fontSize: YAZI.mikro, color: RENK.metinSoluk }}>
                          Günde{" "}
                          <input type="number" min="1" max="10" value={atama.gunde}
                            onChange={e => setAtama(a => ({ ...a, gunde: e.target.value }))}
                            style={{ width: 48, fontSize: YAZI.mikro, padding: 3, fontFamily: "inherit",
                                     border: `1px solid ${RENK.cizgi}`, borderRadius: KOSE.s }} />
                          {" "}video
                        </label>
                        <div style={{ flex: 1 }} />
                        <button onClick={() => setAtama(a => ({ ...a, acik: false }))}
                          style={kucukDugme()}>Vazgeç</button>
                        <button
                          onClick={() => odevVer(secililer.size
                            ? videolar.filter(v => secililer.has(v.id))
                            : videolar)}
                          disabled={islemde || (!kendi && !atama.ogrenciler.length) || !atama.baslangic}
                          style={kucukDugme({
                            background: c.bg, color: "#fff", border: "none",
                            opacity: (islemde || (!kendi && !atama.ogrenciler.length) || !atama.baslangic) ? 0.5 : 1,
                          })}>
                          {islemde ? "Ekleniyor…" : (kendi ? "Planıma ekle" : "Ödev ver")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button onClick={() => setAtama(a => ({ ...a, acik: true }))}
                      style={kucukDugme({ alignSelf: "flex-start" })}>
                      {secililer.size
                        ? `${secililer.size} videoyu ${kendi ? "planıma al" : "ata"}`
                        : (kendi ? "Planıma ekle" : "Öğrenciye ata")}
                    </button>
                  )}
                  {videolar.filter(v => gizliGoster || v.durum !== "gizli").map(v => (
                    <div key={v.id} style={{
                      display: "flex", gap: BOSLUK.s, alignItems: "center",
                      padding: BOSLUK.xs, borderRadius: KOSE.s,
                      background: v.durum === "kaldirildi" ? RENK.uyari.zemin : "transparent",
                      opacity: v.durum === "gizli" ? 0.55 : 1,
                      flexWrap: "wrap",
                    }}>
                      {/* Seçim: boş bırakılırsa kaynağın TAMAMI atanıyor.
                          "Hiçbiri seçili değilse hiçbiri" demek, 122
                          videoyu atamak için 122 kutu işaretletmek
                          olurdu. */}
                      <input type="checkbox" checked={secililer.has(v.id)}
                        onChange={() => secimDegis(v.id)}
                        disabled={v.durum !== "var"}
                        aria-label={`${v.baslik} seç`}
                        style={{ flexShrink: 0, width: 16, height: 16 }} />
                      <img src={kapakAdresi(v.dis_id)} alt="" width={64} height={36}
                        style={{ borderRadius: 4, objectFit: "cover", flexShrink: 0, background: "#000" }} />
                      <div style={{ flex: 1, minWidth: 150 }}>
                        <div style={{ fontSize: YAZI.ikincil, color: RENK.metinBaslik }}>
                          {v.baslik}
                        </div>
                        <div style={{ fontSize: YAZI.mikro, color: RENK.metinSoluk }}>
                          {sureMetni(v.sure_sn)}
                          {v.durum === "kaldirildi" && " · YouTube'dan kaldırılmış"}
                          {v.durum === "gizli" && " · listeden çıkarıldı"}
                        </div>
                      </div>

                      {/* Çıkarma satırın kendisinde: tanıtım videosunu
                          gören koç aynı yerde eleyebilsin. */}
                      <button type="button"
                        onClick={() => durumYaz(v, v.durum === "gizli" ? "var" : "gizli")}
                        disabled={v.durum === "kaldirildi"}
                        title={v.durum === "gizli"
                          ? "Videoyu listeye geri al"
                          : "Videoyu listeden çıkar (silinmez, geri alınabilir)"}
                        style={kucukDugme({
                          padding: "2px 8px", fontSize: YAZI.mikro,
                          color: v.durum === "gizli" ? RENK.metinSoluk : RENK.hata.metin,
                          opacity: v.durum === "kaldirildi" ? 0.4 : 1,
                        })}>
                        {v.durum === "gizli" ? "Geri al" : "Çıkar"}
                      </button>
                      <select value={v.exam_type ?? ""}
                        onChange={e => konuYaz(v, "exam_type", e.target.value)}
                        style={{ fontSize: YAZI.mikro, padding: 3, borderRadius: KOSE.s,
                                 border: `1px solid ${RENK.cizgi}`, fontFamily: "inherit" }}>
                        <option value="">—</option>
                        <option value="TYT">TYT</option>
                        <option value="AYT">AYT</option>
                      </select>
                      <select value={v.topic ?? ""}
                        onChange={e => konuYaz(v, "topic", e.target.value)}
                        style={{ fontSize: YAZI.mikro, padding: 3, borderRadius: KOSE.s,
                                 border: `1px solid ${RENK.cizgi}`, fontFamily: "inherit",
                                 maxWidth: 170 }}>
                        <option value="">Konu seçilmedi</option>
                        {topicsOf(v.exam_type ?? "TYT", v.subject ?? "").map(t => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
