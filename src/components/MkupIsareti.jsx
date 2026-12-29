// ── MKÜP İŞARETİ ────────────────────────────────────────────────
//
// Ultramarin zeminde beyaz "m", sağ üstte kırmızı küp: "m üssü küp".
// Aynı çizim uygulama simgesinde, favicon'da ve mağaza görselinde
// duruyor (MKup_ikon_seti). Marka 29 Aralık 2026'da MEKAPP'ten MKüp'e
// geçti; eski kepli "m" + artı çizimi bu dosyadan kalktı.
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
// duruyordu. 20 pikselde denendi ve OKUNMADI — "m" ile küpün ayrımı
// kayboluyor, bir leke kalıyor.
//
// Simge kendi koyu zeminini getirince o ayrımlar duruyor ve
// kullanıcı her ekranda telefonundaki simgenin aynısını görüyor.

import { MARKA } from "../lib/marka";

export default function MkupIsareti({ boyut = 28, style }) {
  // Setin BENIOKU'su: 44 px ve altında küpün konturu kalınlaşıyor,
  // yoksa küçük boyutta küp kırmızı bir noktaya düşüyor.
  const kucuk = boyut <= 44;

  return (
    <svg
      width={boyut} height={boyut} viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      role="img" aria-label="MKüp"
      style={{ display: "block", flexShrink: 0, ...style }}
    >
      <rect width="100" height="100" rx="22" fill={MARKA.zemin} />
      <g transform="translate(50 50) scale(0.86) translate(-50 -50)">
        <path fillRule="evenodd" fill="#FFFFFF" transform="translate(-15 -25) scale(1.1)"
          d="M25.5 90 V70 Q25.5 54.5 41 54.5 H59 Q74.5 54.5 74.5 70 V90 Z M36.5 90 V71 Q36.5 66 40.25 66 Q44 66 44 71 V90 Z M56 90 V71 Q56 66 59.75 66 Q63.5 66 63.5 71 V90 Z" />
        {/* Küp: kırmızı gövde, çevresinde beyaz kontur. Kontur
            olmadan ultramarinin üstünde kenarları titriyor. */}
        <path d="M80 15 L91 21.5 V34.5 L80 41 L69 34.5 V21.5 Z"
          fill={MARKA.kup} stroke="#FFFFFF" strokeWidth={kucuk ? "3.8" : "3.0"}
          strokeLinejoin="round" paintOrder="stroke" />
        <path d="M69 21.5 L80 28 L91 21.5 M80 28 V41" fill="none"
          stroke="#FFFFFF" strokeWidth={kucuk ? "2.6" : "1.8"} strokeLinejoin="round" />
      </g>
    </svg>
  );
}

// ── "mküp" YAZISI ───────────────────────────────────────────────
// Yazı Nunito Black'ti ve eğriye çevrildi (MKup_ikon_seti/logo):
// font kurmadan, her cihazda aynı duruyor. Düz metin yazmak
// ü'nün noktaları yerine duran iki küpü kaybediyordu.
//
// boyut ≈ eski fontSize: viewBox'ın yüksekliği bir em'e denk
// geliyor, o yüzden 18 verince eskisiyle aynı büyüklükte çıkıyor.
// Küpün konturu her zaman beyaz — bar rengi rolle değiştiği için
// zemine göre renk seçmek güvenilir değil, beyaz kontur hem krem
// hem koyu zeminde kırmızıyı ayırıyor.
export function MkupYazisi({ acikZemin = false, boyut = 15, renk }) {
  const yuk = boyut * 1.04;
  const yazi = renk ?? (acikZemin ? MARKA.zemin : "#FFFFFF");

  return (
    <svg
      width={yuk * (274.3 / 106)} height={yuk} viewBox="0 0 274.3 106"
      xmlns="http://www.w3.org/2000/svg"
      role="img" aria-label="MKüp"
      style={{ display: "block", flexShrink: 0 }}
    >
      <g transform="translate(0 78)">
        <path fill={yazi} d="M18.2 0.9Q14 0.9 11.7 -1.4Q9.4 -3.7 9.4 -8.1V-41.2Q9.4 -45.5 11.65 -47.8Q13.9 -50.1 18.1 -50.1Q22.3 -50.1 24.5 -47.8Q26.7 -45.5 26.7 -41.2V-35.7L25.6 -40.6Q27.7 -45 31.85 -47.65Q36 -50.3 41.7 -50.3Q47.1 -50.3 50.95 -47.7Q54.8 -45.1 56.5 -39.8H55.1Q57.4 -44.7 62 -47.5Q66.6 -50.3 72.2 -50.3Q78 -50.3 81.7 -48.05Q85.4 -45.8 87.25 -41.05Q89.1 -36.3 89.1 -29.1V-8.1Q89.1 -3.7 86.75 -1.4Q84.4 0.9 80.1 0.9Q75.9 0.9 73.6 -1.4Q71.3 -3.7 71.3 -8.1V-28.6Q71.3 -32.9 70 -34.8Q68.7 -36.7 65.7 -36.7Q62 -36.7 60.05 -34.1Q58.1 -31.5 58.1 -26.7V-8.1Q58.1 -3.7 55.8 -1.4Q53.5 0.9 49.2 0.9Q44.9 0.9 42.6 -1.4Q40.3 -3.7 40.3 -8.1V-28.6Q40.3 -32.9 39 -34.8Q37.7 -36.7 34.7 -36.7Q31.1 -36.7 29.15 -34.1Q27.2 -31.5 27.2 -26.7V-8.1Q27.2 0.9 18.2 0.9Z M107.2 0.9Q103 0.9 100.7 -1.4Q98.4 -3.7 98.4 -8.1V-62.4Q98.4 -66.8 100.7 -69.1Q103 -71.4 107.2 -71.4Q111.5 -71.4 113.85 -69.1Q116.2 -66.8 116.2 -62.4V-29.4H116.4L128.6 -44.2Q131.1 -47.2 133.25 -48.65Q135.4 -50.1 139.1 -50.1Q142.8 -50.1 144.8 -48.3Q146.8 -46.5 146.9 -43.8Q147 -41.1 144.7 -38.4L131.5 -22.8V-29L146.3 -10.4Q148.5 -7.6 148.1 -4.95Q147.7 -2.3 145.55 -0.7Q143.4 0.9 140.1 0.9Q136.1 0.9 133.7 -0.55Q131.3 -2 128.9 -5.1L116.4 -20.5H116.2V-8.1Q116.2 0.9 107.2 0.9Z M173.8 1.1Q167.4 1.1 163.3 -1.25Q159.2 -3.6 157.15 -8.3Q155.1 -13 155.1 -20.2V-41.2Q155.1 -45.6 157.4 -47.85Q159.7 -50.1 164 -50.1Q168.3 -50.1 170.6 -47.85Q172.9 -45.6 172.9 -41.2V-19.7Q172.9 -16.1 174.4 -14.3Q175.9 -12.5 179.1 -12.5Q182.7 -12.5 185 -15.1Q187.3 -17.7 187.3 -22V-41.2Q187.3 -45.6 189.6 -47.85Q191.9 -50.1 196.2 -50.1Q200.5 -50.1 202.8 -47.85Q205.1 -45.6 205.1 -41.2V-8.1Q205.1 0.9 196.5 0.9Q192.3 0.9 190 -1.4Q187.7 -3.7 187.7 -8.1V-13.9L189.3 -9Q187.1 -4.1 183.15 -1.5Q179.2 1.1 173.8 1.1Z M223.3 18.9Q219.1 18.9 216.8 16.6Q214.5 14.3 214.5 9.9V-41.2Q214.5 -45.5 216.75 -47.8Q219 -50.1 223.2 -50.1Q227.5 -50.1 229.75 -47.8Q232 -45.5 232 -41.2V-35.4L230.9 -40.3Q232.3 -44.8 236.75 -47.55Q241.2 -50.3 246.9 -50.3Q253.3 -50.3 258.15 -47.2Q263 -44.1 265.7 -38.4Q268.4 -32.7 268.4 -24.6Q268.4 -16.7 265.7 -10.9Q263 -5.1 258.15 -2Q253.3 1.1 246.9 1.1Q241.4 1.1 237 -1.5Q232.6 -4.1 231.1 -8.3H232.3V9.9Q232.3 14.3 229.95 16.6Q227.6 18.9 223.3 18.9ZM241.3 -12Q244 -12 246.05 -13.35Q248.1 -14.7 249.3 -17.45Q250.5 -20.2 250.5 -24.6Q250.5 -31.3 247.9 -34.25Q245.3 -37.2 241.3 -37.2Q238.6 -37.2 236.5 -35.9Q234.4 -34.6 233.2 -31.85Q232 -29.1 232 -24.6Q232 -18 234.6 -15Q237.2 -12 241.3 -12Z" />
        <path d="M169.9 -70 L178.59 -65.04 V-54.96 L169.9 -50 L161.21 -54.96 V-65.04 Z"
          fill={MARKA.kup} stroke="#FFFFFF" strokeWidth="2.28" strokeLinejoin="round" paintOrder="stroke" />
        <path d="M161.21 -65.04 L169.9 -60 L178.59 -65.04 M169.9 -60 V-50" fill="none"
          stroke="#FFFFFF" strokeWidth="1.35" strokeLinejoin="round" />
        <path d="M190.6 -70 L199.29 -65.04 V-54.96 L190.6 -50 L181.91 -54.96 V-65.04 Z"
          fill={MARKA.kup} stroke="#FFFFFF" strokeWidth="2.28" strokeLinejoin="round" paintOrder="stroke" />
        <path d="M181.91 -65.04 L190.6 -60 L199.29 -65.04 M190.6 -60 V-50" fill="none"
          stroke="#FFFFFF" strokeWidth="1.35" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
