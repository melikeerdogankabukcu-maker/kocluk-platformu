// ── MEKAPP İŞARETİ ──────────────────────────────────────────────
//
// Ultramarin zeminde kepli "m", kepten sarkan kırmızı artı. Aynı çizim
// uygulama simgesinde, favicon'da ve mağaza görselinde duruyor
// (MEKApp_ikon_seti). Üç ekran bunu harfle taklit ediyordu: üst barda
// "M", giriş ekranında "M", açılış ekranında YEŞİL zeminde "K" — ki o
// sonuncusu uygulamanın adıyla bile tutmuyordu.
//
// ── NEDEN <img src="/favicon.svg"> DEĞİL ───────────────────────
// İşaretin göründüğü yerlerden biri AÇILIŞ ekranı: uygulama daha
// hiçbir şey çizmeden önce. Oraya bir ağ isteği koymak, işaretin tam
// da en çok lazım olduğu anda geç gelmesi demek. Gömülü SVG ile
// ilk boyamada yerinde oluyor.
//
// ── TEK KILIK: HER YERDE TAM SİMGE ─────────────────────────────
// Üst bar için bir de tek renk (beyaz siluet) kılığı yazılmıştı: bar
// rengi rolle değiştiği için simgenin kendi zemini fazlalık gibi
// duruyordu. 20 pikselde denendi ve OKUNMADI — kepin, "m"in ve
// artının ayrımı kayboluyor, bir leke kalıyor.
//
// Simge kendi koyu zeminini getirince o ayrımlar duruyor ve
// kullanıcı her ekranda telefonundaki simgenin aynısını görüyor.
// Bar rengi rolle değişmeye devam ediyor; değişen yalnız simgenin
// arkasındaki 28 piksel.

import { MARKA } from "../lib/marka";

export default function MekappIsareti({ boyut = 28, style }) {
  const ortak = {
    width: boyut, height: boyut, viewBox: "0 0 100 100",
    xmlns: "http://www.w3.org/2000/svg",
    role: "img", "aria-label": "MEKAPP",
    style: { display: "block", flexShrink: 0, ...style },
  };

  return (
    <svg {...ortak}>
      <rect width="100" height="100" rx="22" fill={MARKA.zemin} />
      <g transform="translate(50 50) scale(0.82) translate(-53.5 -53.5)">
        <path d="M32 37 V46 Q50 51.5 68 46 V37 Z" fill="#FFFFFF" />
        <path d="M12 32 L50 18.5 L88 32 L50 45.5 Z" fill="#FFFFFF"
          stroke={MARKA.zemin} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M83 32.18 V41.25" fill="none" stroke="#FFFFFF" strokeWidth="2.4" />
        {/* Artı iki kez çiziliyor: önce kalın beyaz, üstüne ince
            kırmızı. Beyaz olan kontur işini görüyor — kırmızı,
            ultramarin zeminin üstünde doğrudan dursa kenarları
            titrerdi. */}
        <path d="M83 41.25 V51.75 M77.75 46.5 H88.25" fill="none"
          stroke="#FFFFFF" strokeWidth="6.2" strokeLinecap="round" />
        <path d="M83 41.25 V51.75 M77.75 46.5 H88.25" fill="none"
          stroke={MARKA.arti} strokeWidth="4.0" strokeLinecap="round" />
        <path fillRule="evenodd" fill="#FFFFFF"
          d="M25.5 90 V70 Q25.5 54.5 41 54.5 H59 Q74.5 54.5 74.5 70 V90 Z M36.5 90 V71 Q36.5 66 40.25 66 Q44 66 44 71 V90 Z M56 90 V71 Q56 66 59.75 66 Q63.5 66 63.5 71 V90 Z" />
      </g>
    </svg>
  );
}

// ── "mek+app" YAZISI ────────────────────────────────────────────
// Markanın yazılı biçimi artıyı içeriyor. Düz "MEKAPP" yazmak,
// simgedeki artıyı açıklamasız bırakıyordu.
//
// Artının rengi zemine göre: koyu zeminde #FF4B4B okunuyor, açık
// zeminde çok parlak kalıyor ve #D62828'e düşüyor. Setin BENIOKU'su
// da bu ayrımı yapıyor.
export function MekappYazisi({ acikZemin = false, boyut = 15, renk = "#fff" }) {
  return (
    <span style={{
      color: renk, fontWeight: 700, fontSize: boyut,
      letterSpacing: "-0.3px", lineHeight: 1.15, whiteSpace: "nowrap",
    }}>
      mek<span style={{ color: acikZemin ? MARKA.artiAcik : MARKA.arti }}>+</span>app
    </span>
  );
}
