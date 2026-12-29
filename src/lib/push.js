// ── TELEFON BİLDİRİMİ (WEB PUSH) — İSTEMCİ TARAFI ───────────────
//
// Uygulama içindeki zil (`BildirimZili`) bildirimleri uygulama AÇIKKEN
// gösteriyor. Bu dosya telefonun kilit ekranına düşen bildirimi
// kuruyor: tarayıcıdan izin alıp aboneliği veritabanına yazıyor.
//
// Gönderen taraf: `supabase/functions/push-gonder` (dakikada bir).
//
//
// ── ANAHTAR YOKSA HİÇBİR ŞEY GÖRÜNMÜYOR ────────────────────────
// VAPID açık anahtarı `VITE_VAPID_PUBLIC_KEY` ile geliyor. Tanımlı
// değilse `pushDurumu()` "anahtar-yok" dönüyor ve arayüz düğmeyi hiç
// çizmiyor. Çalışmayan bir düğme göstermek, kullanıcının bir kez
// basıp "bozuk" demesi demek. (`YOUTUBE_API_KEY` için kurulan
// kalıbın aynısı: anahtar yoksa özellik kapalı görünüyor.)
//
//
// ── iOS: ÖNCE ANA EKRANA EKLEME ────────────────────────────────
// iPhone'da web bildirimi YALNIZ "Ana Ekrana Ekle" ile kurulmuş
// uygulamada çalışıyor (iOS 16.4+). Safari sekmesinde `PushManager`
// var gibi görünüyor ama `requestPermission` kullanıcıya hiçbir şey
// sormadan reddediyor. O yüzden kurulu değilken "kurulum-gerekli"
// dönüyor ve arayüz izin kutusu yerine ana ekrana ekleme
// yönlendirmesini açıyor.

import { supabase } from "../supabase";
import { iosMu, anaEkrandanMi } from "./cihaz";

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY || "";

// ── base64url → Uint8Array ──────────────────────────────────────
// `applicationServerKey` ham bayt istiyor; VAPID anahtarı base64url
// olarak geliyor (eksi/alt çizgi, dolgu yok).
function anahtariBaytaCevir(base64url) {
  const dolgu = "=".repeat((4 - (base64url.length % 4)) % 4);
  const b64 = (base64url + dolgu).replace(/-/g, "+").replace(/_/g, "/");
  const ham = atob(b64);
  const bayt = new Uint8Array(ham.length);
  for (let i = 0; i < ham.length; i++) bayt[i] = ham.charCodeAt(i);
  return bayt;
}

// ArrayBuffer → base64url. Abonelik anahtarları böyle saklanıyor;
// gönderen servis (web-push) bu biçimi bekliyor.
function baytiAnahtaraCevir(tampon) {
  if (!tampon) return "";
  const bayt = new Uint8Array(tampon);
  let s = "";
  for (let i = 0; i < bayt.length; i++) s += String.fromCharCode(bayt[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Kullanıcı hangi cihazın bildirimini kapattığını bilsin diye.
// Tarayıcı cihaz adı vermiyor; user-agent'tan kabaca çıkarılıyor ve
// yalnız kullanıcıya gösteriliyor, hiçbir karara girmiyor.
function cihazAdi() {
  const ua = navigator.userAgent || "";
  const sistem =
    /iPhone|iPad|iPod/.test(ua) ? "iPhone/iPad"
    : /Android/.test(ua) ? "Android"
    : /Mac OS X/.test(ua) ? "Mac"
    : /Windows/.test(ua) ? "Windows"
    : /Linux/.test(ua) ? "Linux"
    : "Cihaz";
  // Sıra önemli: Edge ve Opera kendilerini Chrome diye de tanıtıyor.
  const tarayici =
    /EdgA?\//.test(ua) ? "Edge"
    : /OPR\/|OPiOS/.test(ua) ? "Opera"
    : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /Chrome|CriOS/.test(ua) ? "Chrome"
    : /Safari/.test(ua) ? "Safari"
    : "tarayıcı";
  return `${sistem} · ${tarayici}`;
}

// ── DURUM ───────────────────────────────────────────────────────
//
//   "anahtar-yok"      VITE_VAPID_PUBLIC_KEY tanımsız — özellik kapalı
//   "desteklenmiyor"   tarayıcıda servis çalışanı/PushManager yok
//   "kurulum-gerekli"  iOS ve ana ekrana eklenmemiş
//   "engelli"          kullanıcı izni reddetmiş (tarayıcı ayarından açılır)
//   "acik"             izin var ve abonelik duruyor
//   "kapali"           izin verilebilir ama abonelik yok
export async function pushDurumu() {
  if (!VAPID) return "anahtar-yok";
  if (typeof window === "undefined") return "desteklenmiyor";
  if (!("serviceWorker" in navigator) || !("PushManager" in window)
      || !("Notification" in window)) return "desteklenmiyor";

  // iOS sırası ÖNEMLİ: kurulu değilken izin istemenin anlamı yok,
  // ama "desteklenmiyor" demek de yanlış — kurulunca çalışıyor.
  if (iosMu() && !anaEkrandanMi()) return "kurulum-gerekli";

  if (Notification.permission === "denied") return "engelli";

  try {
    const kayit = await navigator.serviceWorker.getRegistration();
    const abonelik = await kayit?.pushManager?.getSubscription();
    return abonelik ? "acik" : "kapali";
  } catch {
    return "kapali";
  }
}

// ── AÇ ──────────────────────────────────────────────────────────
// Dönüş: { tamam: true } ya da { tamam: false, sebep: "..." }
//
// Kullanıcı hareketinden (düğmeye basma) çağrılmalı: tarayıcılar
// izin kutusunu başka türlü açmıyor.
export async function pushAc() {
  if (!VAPID) return { tamam: false, sebep: "anahtar-yok" };

  if (Notification.permission !== "granted") {
    const cevap = await Notification.requestPermission();
    if (cevap !== "granted") {
      return { tamam: false, sebep: cevap === "denied" ? "engelli" : "iptal" };
    }
  }

  // `ready` servis çalışanı etkinleşene kadar bekliyor. İlk
  // açılışta kayıt henüz tamamlanmamış olabiliyor ve
  // getRegistration() o anda undefined dönüyor.
  const kayit = await navigator.serviceWorker.ready;

  let abonelik = await kayit.pushManager.getSubscription();

  // ── VARSA DA ANAHTARI DOĞRULANMALI ───────────────────────────
  // VAPID anahtarı değişirse (yeniden üretilirse) eski abonelik
  // teknik olarak duruyor ama gönderim 403 alıyor. Eskisi atılıp
  // yenisi açılıyor.
  if (abonelik) {
    const mevcut = baytiAnahtaraCevir(abonelik.options?.applicationServerKey);
    if (mevcut && mevcut !== VAPID) {
      try { await abonelik.unsubscribe(); } catch { /* yoksay */ }
      abonelik = null;
    }
  }

  if (!abonelik) {
    try {
      abonelik = await kayit.pushManager.subscribe({
        // Zorunlu: tarayıcı, gelen her push'un kullanıcıya
        // GÖSTERİLECEĞİNE dair söz istiyor. Sessiz push yok.
        userVisibleOnly: true,
        applicationServerKey: anahtariBaytaCevir(VAPID),
      });
    } catch (e) {
      return { tamam: false, sebep: e?.name === "NotAllowedError" ? "engelli" : "abonelik-acilamadi" };
    }
  }

  const ham = abonelik.toJSON?.() ?? {};
  const p256dh = ham.keys?.p256dh ?? baytiAnahtaraCevir(abonelik.getKey?.("p256dh"));
  const auth   = ham.keys?.auth   ?? baytiAnahtaraCevir(abonelik.getKey?.("auth"));

  if (!p256dh || !auth) return { tamam: false, sebep: "anahtar-okunamadi" };

  const { error } = await supabase.rpc("push_abonelik_yaz", {
    p_endpoint: abonelik.endpoint,
    p_p256dh: p256dh,
    p_auth: auth,
    p_cihaz: cihazAdi(),
  });

  if (error) {
    // Veritabanına yazılamadıysa tarayıcı aboneliği de bırakılıyor:
    // yoksa "açık" görünür ama hiçbir bildirim gelmezdi.
    try { await abonelik.unsubscribe(); } catch { /* yoksay */ }
    return { tamam: false, sebep: error.message?.includes("push_abonelik_yaz")
      ? "goc-calismamis" : "kaydedilemedi" };
  }

  return { tamam: true };
}

// ── KAPAT ───────────────────────────────────────────────────────
// Önce veritabanı satırı, sonra tarayıcı aboneliği. Ters sırada
// olsaydı endpoint elimizden gidip satır öksüz kalabilirdi.
export async function pushKapat() {
  try {
    const kayit = await navigator.serviceWorker.getRegistration();
    const abonelik = await kayit?.pushManager?.getSubscription();
    if (!abonelik) return { tamam: true };

    await supabase.from("push_abonelikleri").delete().eq("endpoint", abonelik.endpoint);
    await abonelik.unsubscribe();
    return { tamam: true };
  } catch {
    return { tamam: false, sebep: "kapatilamadi" };
  }
}

// ── AÇILIŞTA TAZELEME ───────────────────────────────────────────
// Tarayıcı aboneliği kendiliğinden yenileyebiliyor (anahtar süresi
// dolunca) ve o anda endpoint değişiyor. Servis çalışanı bunu
// veritabanına yazamıyor: oturum jetonu yok. Uygulama her açıldığında
// izin VERİLMİŞ ve abonelik VARSA satır sessizce tazeleniyor —
// `push_abonelik_yaz` aynı endpoint'i ikinci kez yazmıyor, yani
// bedeli yok.
//
// Hiçbir şey göstermiyor, hiçbir şey sormuyor: izin yoksa dokunmuyor.
export async function pushTazele() {
  if (!VAPID) return;
  if (!("serviceWorker" in navigator) || !("PushManager" in window)
      || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    const kayit = await navigator.serviceWorker.getRegistration();
    const abonelik = await kayit?.pushManager?.getSubscription();
    if (!abonelik) return;

    const ham = abonelik.toJSON?.() ?? {};
    if (!ham.keys?.p256dh || !ham.keys?.auth) return;

    await supabase.rpc("push_abonelik_yaz", {
      p_endpoint: abonelik.endpoint,
      p_p256dh: ham.keys.p256dh,
      p_auth: ham.keys.auth,
      p_cihaz: cihazAdi(),
    });
  } catch { /* sessiz: tazeleme bir iyileştirme, uygulama buna bağlı değil */ }
}

export function pushAnahtariVarMi() {
  return Boolean(VAPID);
}
