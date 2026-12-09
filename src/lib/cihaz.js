// iOS'ta "ana ekrana ekle" için cihaz/tarayıcı tespiti.
//
// Bileşenden ayrı duruyor: AnaEkranaEkle.jsx bir bileşen dosyası ve
// oradan işlev dışa aktarmak Fast Refresh'i bozuyor
// (react-refresh/only-export-components).

// ── UYGULAMA İÇİ TARAYICILAR ────────────────────────────────────
// WhatsApp, Instagram gibi uygulamaların kendi penceresi WKWebView.
// Orada Paylaş menüsünde "Ana Ekrana Ekle" YOK ve servis çalışanı da
// çalışmıyor. Kullanıcıyı önce Safari'ye göndermek gerekiyor, yoksa
// olmayan bir menü maddesini aramaya başlıyor.
const MARKALAR = [
  [/Instagram/i, "Instagram"],
  [/FBAN|FBAV|FB_IAB/i, "Facebook"],
  [/\bWhatsApp\b/i, "WhatsApp"],
  [/Twitter/i, "X"],
  [/LinkedInApp/i, "LinkedIn"],
  [/BytedanceWebview|musical_ly|TikTok/i, "TikTok"],
  [/Telegram/i, "Telegram"],
];

// iOS'ta Safari kabuğu dışındaki tarayıcılar da WebKit, ama
// "Ana Ekrana Ekle" bunlarda kendi menülerinde duruyor.
const KABUKLAR = [
  [/CriOS/, "chrome"],
  [/FxiOS/, "firefox"],
  [/EdgiOS/, "edge"],
  [/OPiOS|OPT\//, "opera"],
];

export function anaEkrandanMi() {
  if (typeof window === "undefined") return false;
  return window.navigator.standalone === true
    || window.matchMedia?.("(display-mode: standalone)")?.matches === true;
}

export function iosMu() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  // iPadOS 13+ kendini Mac gibi tanıtıyor; dokunma noktası sayısı ayırıyor.
  return /iPhone|iPod|iPad/.test(ua)
    || (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
}

// Yönlendirme gerekiyorsa durum nesnesi, gerekmiyorsa null.
//
//   tur       "safari" | "chrome" | "firefox" | "edge" | "opera" | "uygulama-ici"
//   uygulama  uygulama içi tarayıcıysa adı (bilinmiyorsa null)
//   ipad      Paylaş simgesi iPad'de üstte, iPhone'da genelde altta
export function kurulumDurumu() {
  if (typeof navigator === "undefined" || typeof window === "undefined") return null;
  if (!iosMu()) return null;        // Android'de tarayıcının kendi "kur" akışı var
  if (anaEkrandanMi()) return null; // zaten ana ekranda

  const ua = navigator.userAgent || "";
  const ipad = /iPad/.test(ua)
    || (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);

  for (const [kalip, ad] of MARKALAR) {
    if (kalip.test(ua)) return { tur: "uygulama-ici", uygulama: ad, ipad };
  }
  for (const [kalip, tur] of KABUKLAR) {
    if (kalip.test(ua)) return { tur, uygulama: null, ipad };
  }
  // Gerçek Safari'de UA'da "Safari/" bulunuyor. Gömülü WKWebView'de
  // bulunmuyor — markası tanınmayan uygulama içi pencereler buradan
  // yakalanıyor. (Ana ekrandan açılmış hâli yukarıda elendi.)
  if (!/Safari\//.test(ua)) return { tur: "uygulama-ici", uygulama: null, ipad };

  return { tur: "safari", uygulama: null, ipad };
}
