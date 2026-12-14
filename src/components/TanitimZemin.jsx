import { MARKA } from "../lib/marka";

// ── TANITIM EKRANININ ZEMİNİ ────────────────────────────────────
//
// Giriş sayfası düz krem bir zemindi; "çok sade" geri bildirimi
// bunun içindi. Buradaki desen koçluğun kendi nesnelerinden
// kuruluyor: haftalık program (takvim), görev onayı (kutuda tik),
// hedef, gelişim grafiği, kitap ve süre (saat). Soyut bir doku
// yerine bunlar, çünkü uygulamanın ne yaptığını ilk bakışta
// söylemesi gereken ekran burası.
//
// ── NEDEN SVG DESENİ, GÖRSEL DEĞİL ──────────────────────────────
// Bir arka plan fotoğrafı ya da PNG, giriş ekranının ilk çiziminde
// ikinci bir ağ isteği demekti — hem de tam ilk açılışta, yani
// kullanıcının en sabırsız olduğu anda. Gömülü SVG tek parça
// iniyor, her ekran çözünürlüğünde keskin duruyor ve renk
// markadan okunuyor.
//
// ── NEDEN <pattern> ─────────────────────────────────────────────
// Şekilleri tek tek yerleştirmek, sayfa uzunluğu içeriğe göre
// değiştiği için ya tekrarsız boşluk ya da gerilmiş bir desen
// bırakırdı. Döşeme (pattern) her boyutta eşit sıklıkta kalıyor ve
// hiç deforme olmuyor.
//
// ── OKUNURLUK ÖNDE ──────────────────────────────────────────────
// Opaklık bilerek çok düşük (0.05) ve desenin üstünde duran her
// kutunun kendi beyaz zemini var. Yazı hiçbir yerde desenin
// üzerine düşmüyor; düşseydi kontrast WCAG eşiğinin altına inerdi.
// `pointer-events: none`: zemin hiçbir dokunuşu yakalamıyor.

const CIZGI = {
  fill: "none",
  stroke: MARKA.zemin,
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

export default function TanitimZemin() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute", inset: 0,
        overflow: "hidden", pointerEvents: "none",
        zIndex: 0,
      }}
    >
      <svg width="100%" height="100%" preserveAspectRatio="none" style={{ display: "block" }}>
        <defs>
          {/* Döşeme: altı koçluk nesnesi, iki sıraya kaydırılmış.
              Eğim (-9°) dikey hizayı kırıyor; dümdüz bir ızgara
              duvar kâğıdı gibi görünüyordu. */}
          <pattern
            id="mekapp-zemin"
            width="300" height="300"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-9)"
          >
            <g opacity="0.05">
              {/* Takvim — haftalık çalışma programı */}
              <g transform="translate(18 20)">
                <rect x="0" y="4" width="30" height="27" rx="4" {...CIZGI} />
                <path d="M0 13h30M9 0v8M21 0v8" {...CIZGI} />
                <path d="M8 21h4M18 21h4" {...CIZGI} />
              </g>

              {/* Kutuda tik — görev onayı */}
              <g transform="translate(120 36)">
                <rect x="0" y="0" width="28" height="28" rx="7" {...CIZGI} />
                <path d="M7 14.5l5 5 9-10" {...CIZGI} />
              </g>

              {/* Hedef — konu hedefi */}
              <g transform="translate(222 18)">
                <circle cx="15" cy="15" r="14" {...CIZGI} />
                <circle cx="15" cy="15" r="7.5" {...CIZGI} />
                <circle cx="15" cy="15" r="1.8" fill={MARKA.zemin} stroke="none" />
              </g>

              {/* Yükselen grafik — gelişim */}
              <g transform="translate(60 160)">
                <path d="M0 32V0" {...CIZGI} />
                <path d="M0 32h34" {...CIZGI} />
                <path d="M5 25l8-9 7 6 11-14" {...CIZGI} />
                <path d="M31 8h5v5" {...CIZGI} />
              </g>

              {/* Açık kitap — okuma takibi */}
              <g transform="translate(166 166)">
                <path d="M0 4c6-3 12-3 17 1v24c-5-4-11-4-17-1z" {...CIZGI} />
                <path d="M34 4c-6-3-12-3-17 1v24c5-4 11-4 17-1z" {...CIZGI} />
              </g>

              {/* Saat — süre ve blok */}
              <g transform="translate(258 172)">
                <circle cx="14" cy="14" r="13" {...CIZGI} />
                <path d="M14 7v8l5.5 3.5" {...CIZGI} />
              </g>
            </g>
          </pattern>

          {/* Yumuşak ışık lekeleri: desen tek başına düz kalıyordu,
              bunlar sayfaya derinlik veriyor. Renk yine markadan. */}
          <radialGradient id="mekapp-leke-ust" cx="50%" cy="50%" r="50%">
            <stop offset="0%"   stopColor={MARKA.zemin} stopOpacity="0.085" />
            <stop offset="100%" stopColor={MARKA.zemin} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="mekapp-leke-alt" cx="50%" cy="50%" r="50%">
            <stop offset="0%"   stopColor={MARKA.arti} stopOpacity="0.07" />
            <stop offset="100%" stopColor={MARKA.arti} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="100%" height="100%" fill="url(#mekapp-zemin)" />
        {/* Lekeler yüzde ile konumlanıyor: sayfa uzadıkça da üstte
            ve altta kalıyorlar. */}
        <ellipse cx="18%" cy="6%"  rx="340" ry="260" fill="url(#mekapp-leke-ust)" />
        <ellipse cx="88%" cy="34%" rx="300" ry="240" fill="url(#mekapp-leke-alt)" />
      </svg>
    </div>
  );
}
