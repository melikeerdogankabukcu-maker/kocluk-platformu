import { basamak, basamakNo, grupSimgesi } from "../lib/rozetGorsel";

// ── ÇİZİLMİŞ ROZET MADALYONU (bekleyen işler K.4b) ──────────────
//
// Emoji yerine gömülü SVG. Üç sebep:
//   · Emoji her işletim sisteminde başka çiziliyor; öğrencinin
//     telefonundaki 🏋️ ile koçun ekranındaki aynı rozet değil.
//   · Markayla ilgisi yok.
//   · Kazanılmışla kilitli arasındaki farkı yalnız opaklık
//     anlatıyordu; kilitli rozet "soluk bir şey" gibi duruyordu,
//     "henüz açılmamış bir şey" gibi değil.
//
// Biçim sabit, anlam iki eksende: İÇİNDEKİ SİMGE grubu
// (görev/test/sınav...), RENK aynı gruptaki basamağı söylüyor.
// "Düzenli" ile "Yılmaz" aynı ailenin iki basamağı olduğunu bir
// bakışta söylüyor — 📋 ile 💪 söylemiyordu.
//
// ── KİLİTLİ HÂL ─────────────────────────────────────────────────
// Kesikli halka + içi boş madalyon. Opaklık düşürmek yerine ayrı
// bir çizim: "henüz açılmadı" ile "soluk" farklı şeyler.
//
// Gömülü SVG, dosya değil: rozet kartı panel açılır açılmaz
// çiziliyor ve 27 ayrı istek atmanın anlamı yok.

const CIZGI = {
  fill: "none",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

// Grup simgeleri — hepsi 24x24 kutuda, aynı çizgi ağırlığıyla.
function Glif({ ad, renk }) {
  const o = { ...CIZGI, stroke: renk };
  switch (ad) {
    case "onay":     // Görev
      return <path d="M5 12.5l4.5 4.5L19 7" {...o} />;
    case "hedef":    // Test
      return (<>
        <circle cx="12" cy="12" r="8" {...o} />
        <circle cx="12" cy="12" r="3.2" {...o} />
        <circle cx="12" cy="12" r="1" fill={renk} stroke="none" />
      </>);
    case "belge":    // Ödev
      return (<>
        <path d="M7 4h7l4 4v12H7z" {...o} />
        <path d="M14 4v4h4M10 13h6M10 16.5h4" {...o} />
      </>);
    case "saat":     // Ders
      return (<>
        <circle cx="12" cy="12" r="8" {...o} />
        <path d="M12 7.5V12l3.5 2.5" {...o} />
      </>);
    case "grafik":   // Sınav
      return (<>
        <path d="M5 19V6M5 19h14" {...o} />
        <path d="M9 19v-5M13 19v-9M17 19v-6" {...o} />
      </>);
    case "takvim":   // Plan
      return (<>
        <rect x="4.5" y="6" width="15" height="13" rx="2.5" {...o} />
        <path d="M4.5 10.5h15M9 4v4M15 4v4" {...o} />
      </>);
    case "bayrak":   // Program
      return (<>
        <path d="M7 20V5" {...o} />
        <path d="M7 5h10l-2.5 3.5L17 12H7z" {...o} />
      </>);
    case "yildiz":   // Seviye
    default:
      return (
        <path d="M12 4.5l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 10.2l5.4-.8z" {...o} />
      );
  }
}

export default function RozetSimgesi({ kod, kazanildi = false, boyut = 44 }) {
  const b = basamak(kod);
  const glif = grupSimgesi(kod);

  // Kilitli: renk yok, halka kesikli. Kazanılmış: basamağın rengi
  // ve dolu halka + altta kurdele çentiği.
  const halka = kazanildi ? b.halka : "#CFCAC2";
  const zemin = kazanildi ? b.zemin : "#FAF8F5";
  const ikon  = kazanildi ? b.yazi  : "#B9B3AA";

  return (
    <svg
      width={boyut} height={boyut} viewBox="0 0 48 48"
      aria-hidden="true" style={{ display: "block", flexShrink: 0 }}
    >
      <circle cx="24" cy="21" r="17" fill={zemin} />
      <circle
        cx="24" cy="21" r="17"
        fill="none" stroke={halka} strokeWidth="2.5"
        strokeDasharray={kazanildi ? undefined : "4 4"}
      />
      {/* İç halka yalnız kazanılmışta: madalyona derinlik veriyor */}
      {kazanildi && (
        <circle cx="24" cy="21" r="13.5" fill="none" stroke={b.halka} strokeWidth="1" opacity="0.35" />
      )}

      <g transform="translate(12 9)">
        <Glif ad={glif} renk={ikon} />
      </g>

      {/* ── BASAMAK NOKTALARI ───────────────────────────────────
          Aynı gruptaki rozetler aynı simgeyi taşıyor; hangisinin
          daha ileri basamak olduğunu renk söylüyor ama renk TEK
          ayırt edici olamaz (renk körlüğü). Noktalar aynı şeyi
          biçimle söylüyor. Madalyonun altında, halkanın dışında:
          içine konsaydı simgeyle çakışırdı. */}
      {[0, 1, 2].map((i) => (
        <circle
          key={i} cx={19 + i * 5} cy="43" r="1.9"
          fill={i < basamakNo(kod) ? halka : "none"}
          stroke={halka} strokeWidth="1"
          opacity={kazanildi ? 1 : 0.5}
        />
      ))}
    </svg>
  );
}
