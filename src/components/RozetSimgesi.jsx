import { rozetRengi } from "../lib/rozetGorsel";

// ── ROZET ÇİZİMLERİ (bekleyen işler K.4b) ───────────────────────
//
// Her rozetin KENDİ çizimi var, emojisinin karakterini taşıyan.
//
// ── NEDEN EMOJİ DEĞİL ───────────────────────────────────────────
// Emoji her işletim sisteminde başka çiziliyor: öğrencinin
// telefonundaki 🏋️ ile koçun ekranındaki aynı rozet değil. İkisi
// aynı rozeti konuşurken farklı şey görüyor.
//
// ── NEDEN TEK TİP MADALYON DEĞİL ────────────────────────────────
// İlk hâl bunu "bir sistem"le çözmüştü: madalyon biçimi sabit,
// içindeki simge GRUBU anlatıyor. Tutarlıydı ve bakımı ucuzdu ama
// kullanıcının tespiti doğru çıktı — **emojiler daha motive
// ediciydi**. 27 rozetin 8 simgeyle anlatılması, "Yılmaz" ile
// "Düzenli"yi aynı resme indiriyordu; kazanılan şeyin kendine
// özgülüğü kayboluyordu. Rozet tutarlı olmak için değil, istenmek
// için var.
//
// Bu yüzden: her rozete kendi çizimi, kendi rengi. Tutarlılığı
// biçim değil ORTAK DİL taşıyor — hepsi 24×24 kutuda, aynı yumuşak
// disk üzerinde, aynı çizgi ağırlığıyla.
//
// ── KİLİTLİ HÂL ─────────────────────────────────────────────────
// Renkler griye düşüyor ve halka kesikli oluyor; çizim AYNI
// kalıyor. Öğrenci neyi kazanacağını görüyor — opaklık düşürmek
// "soluk bir şey" gösterirdi, "henüz açılmamış bir şey" değil.

const G = {           // ortak çizgi ayarları
  fill: "none",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

// Her çizim iki renk alıyor: `a` ana renk, `b` ikincil.
// Kilitlide ikisi de griye düşüyor, böylece tek bir çizim
// hem kazanılmış hem kilitli hâli veriyor.
function Cizim({ kod, a, b }) {
  const ca = { ...G, stroke: a };
  const cb = { ...G, stroke: b };
  const da = { fill: a, stroke: "none" };
  const db = { fill: b, stroke: "none" };

  switch (kod) {
    // ── GÖREV ──────────────────────────────────────────────
    case "ilk_gorev":      // 🌱 filizlenen tohum
      return (<>
        <path d="M12 20v-7" {...ca} />
        <path d="M12 14c-3.6 0-5.5-2-5.5-5.2 3.6 0 5.5 2 5.5 5.2z" {...db} />
        <path d="M12 12.5c0-3 1.7-5 4.8-5 0 3-1.7 5-4.8 5z" {...da} />
        <path d="M7 20h10" {...cb} />
      </>);
    case "gorev_10":       // 📋 panoya işlenmiş liste
      return (<>
        <rect x="5.5" y="5" width="13" height="15" rx="2" {...ca} />
        <path d="M9 5V3.8h6V5" {...ca} />
        <path d="M8.6 11l1.6 1.6L13 9.6" {...cb} />
        <path d="M8.6 16l1.6 1.6L13 14.6" {...cb} />
        <path d="M14.8 11h2.2M14.8 16h2.2" {...ca} />
      </>);
    case "gorev_50":       // 🏋️ halter
      return (<>
        <path d="M8 12h8" {...ca} />
        <rect x="4.6" y="8.6" width="3.2" height="6.8" rx="1.3" {...db} />
        <rect x="16.2" y="8.6" width="3.2" height="6.8" rx="1.3" {...db} />
        <path d="M3 10.6v2.8M21 10.6v2.8" {...ca} />
      </>);
    case "gorev_100":      // 💪 → kalkık yumruk
      // Bükülü kol iki kez denendi; 24 pikselde kalın çizgi bir
      // virgüle dönüyor, kolun dirseği okunmuyor. Yumruk hem
      // çizilebiliyor hem "Yılmaz"ı daha iyi anlatıyor.
      return (<>
        <rect x="8.6" y="17" width="7" height="4.4" rx="1.6" {...db} />
        <rect x="5.8" y="7.6" width="12.4" height="10.4" rx="3.6" {...da} />
        {/* Parmak boğumları */}
        <path d="M9.2 8.4v3.4M12 8.4v3.4M14.8 8.4v3.4"
          stroke="#fff" fill="none" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
        {/* Başparmak */}
        <path d="M5.9 12.4h-1.5a2 2 0 000 4h1.6" {...ca} />
      </>);

    // ── TEST ───────────────────────────────────────────────
    case "ilk_test":       // 🧪 deney tüpü
      return (<>
        <path d="M10 3.5v6.8L6.6 17a2.6 2.6 0 002.3 3.9h6.2a2.6 2.6 0 002.3-3.9L14 10.3V3.5" {...ca} />
        <path d="M7.4 15.4h9.2l1 1.9a2.4 2.4 0 01-2.1 3.5H8.5a2.4 2.4 0 01-2.1-3.5z" {...db} />
        <path d="M8.8 3.5h6.4" {...ca} />
      </>);
    case "test_25":        // 🎯 hedef tahtası + ok
      return (<>
        <circle cx="11.5" cy="12.5" r="8" {...ca} />
        <circle cx="11.5" cy="12.5" r="4.8" {...cb} />
        <circle cx="11.5" cy="12.5" r="1.8" {...db} />
        <path d="M14.5 9.5L21 3" {...ca} />
        <path d="M18.4 3h2.8v2.8" {...ca} />
      </>);
    case "test_100":       // 🏹 yay ve ok
      return (<>
        {/* Yay: kirişten UZAĞA ve DERİN bombeleniyor. Sığ kavis
            yaprak gibi okunuyordu. */}
        <path d="M8.4 2.8C1.6 7 1.6 17 8.4 21.2"
          stroke={a} fill="none" strokeWidth="2.6"
          strokeLinecap="round" strokeLinejoin="round" />
        {/* Kiriş: uçları birleştiren ince düz çizgi, okun geldiği
            yerden içeri çekik */}
        <path d="M8.4 2.8L6.2 12l2.2 9.2" stroke={a} fill="none"
          strokeWidth="1.1" opacity="0.7" />
        {/* Ok — çaprazda: yatay çizgi kirişle karışıyordu */}
        <path d="M6.2 12L20 6.6" {...cb} />
        <path d="M15.6 5.6l4.6 1-1.2 4.4" {...cb} />
      </>);

    // ── ÖDEV ───────────────────────────────────────────────
    case "odev_5":         // 📎 ataç
      return (
        <path d="M16.8 8.2l-6.4 6.4a2.3 2.3 0 103.2 3.2l6.4-6.4a4.5 4.5 0 10-6.4-6.4l-6.6 6.6a6.6 6.6 0 109.4 9.4"
          {...ca} />
      );
    case "odev_20":        // 🧾 fiş / belge
      return (<>
        <path d="M6 3.6h12v16.8l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z" {...ca} />
        <path d="M9 8.5h6M9 12h6M9 15.5h3.5" {...cb} />
      </>);

    // ── DERS ───────────────────────────────────────────────
    case "ders_10":        // 🤝 → koç ve öğrenci yan yana
      // El sıkışma denendi ve 24 pikselde dalga gibi okunuyordu.
      // Anlam aynı (birlikte çalışmak), biçim okunur: iki figür.
      return (<>
        <circle cx="8.6" cy="7.8" r="3.1" {...da} />
        <path d="M3.4 19.4c0-2.9 2.3-5 5.2-5s5.2 2.1 5.2 5z" {...da} />
        <circle cx="16.8" cy="9.4" r="2.5" {...db} />
        <path d="M12.6 19.4c0-2.4 1.9-4.2 4.2-4.2s4.2 1.8 4.2 4.2z" {...db} />
      </>);

    // ── SINAV ──────────────────────────────────────────────
    case "ilk_sinav":      // 📊 sütun grafik
      return (<>
        <path d="M4 20h16" {...ca} />
        <rect x="6" y="12.5" width="3.4" height="7.5" rx="1" {...db} />
        <rect x="10.8" y="8" width="3.4" height="12" rx="1" {...da} />
        <rect x="15.6" y="14.5" width="3.4" height="5.5" rx="1" {...db} />
      </>);
    case "sinav_10":       // 🏃 koşan figür
      return (<>
        <circle cx="14.6" cy="5" r="2.1" {...da} />
        <path d="M15.4 8.6l-3.6 2 2 2.6-1.4 5" {...ca} />
        <path d="M12.4 13.2l-3.6 1.6-2.4 3.4" {...ca} />
        <path d="M13.4 10l4 1.2 1.6 3" {...cb} />
        <path d="M11.8 10.6l-3.8-.6" {...cb} />
      </>);
    case "net_artis":      // 📈 yükselen çizgi
      return (<>
        <path d="M4 19.5V4.5M4 19.5h16" {...cb} />
        <path d="M6.5 16l3.8-4.2 3 2.4 4.6-5.8" {...ca} />
        <path d="M15.3 8.4h3.1v3.1" {...ca} />
      </>);
    case "net_artis_10":   // 🚀 roket
      return (<>
        <path d="M12 2.6c3 2.3 4.6 5.6 4.6 9.3 0 1.6-.3 3-.8 4.2H8.2c-.5-1.2-.8-2.6-.8-4.2 0-3.7 1.6-7 4.6-9.3z" {...da} />
        <path d="M12 2.6c3 2.3 4.6 5.6 4.6 9.3 0 1.6-.3 3-.8 4.2H8.2c-.5-1.2-.8-2.6-.8-4.2 0-3.7 1.6-7 4.6-9.3z" {...ca} />
        <circle cx="12" cy="10" r="1.9" {...cb} />
        <path d="M7.6 13.4L5 16.4v2.4l2.9-1.6M16.4 13.4l2.6 3v2.4l-2.9-1.6" {...ca} />
        <path d="M10.4 18.4l1.6 3 1.6-3" {...cb} />
      </>);
    case "net_50":
    case "net_75":
    case "net_100": {      // 🥉🥈🥇 madalya
      return (<>
        <path d="M8.2 3h-3l3.4 6.4M15.8 3h3l-3.4 6.4" {...cb} />
        <circle cx="12" cy="14.8" r="6.2" {...da} />
        <circle cx="12" cy="14.8" r="6.2" {...ca} />
        <circle cx="12" cy="14.8" r="3.4" {...cb} />
      </>);
    }

    // ── PLAN ───────────────────────────────────────────────
    case "ilk_blok":       // 🧭 pusula
      return (<>
        <circle cx="12" cy="12" r="8.6" {...ca} />
        <path d="M15.2 8.8l-1.8 4.6-4.6 1.8 1.8-4.6z" {...da} />
        <circle cx="12" cy="12" r="1" {...db} />
      </>);
    case "blok_25":        // 📅 takvim
      return (<>
        <rect x="4" y="5.6" width="16" height="14.4" rx="2.2" {...ca} />
        <path d="M4 10.2h16" {...ca} />
        <path d="M8.4 3.4v4M15.6 3.4v4" {...ca} />
        <rect x="7" y="12.6" width="3.2" height="3" rx=".8" {...db} />
        <rect x="13.8" y="12.6" width="3.2" height="3" rx=".8" {...da} />
      </>);
    case "blok_100":       // 🧱 tuğla duvar
      return (<>
        <rect x="3.4" y="6" width="17.2" height="12" rx="1.6" {...ca} />
        <path d="M3.4 10h17.2M3.4 14h17.2" {...ca} />
        <path d="M9 6v4M15 6v4M6 10v4M12 10v4M18 10v4M9 14v4M15 14v4" {...cb} />
      </>);
    case "plan_haftasi":   // ✅ onay
      return (<>
        <circle cx="12" cy="12" r="8.6" {...da} />
        <path d="M7.8 12.4l2.9 2.9 5.5-6" stroke="#fff" fill="none"
          strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </>);
    case "plan_hafta_4":
    case "hafta_4":        // 🔥 alev
      return (<>
        <path d="M12 2.6c.4 3 2 4.2 3.5 5.9 1.5 1.7 2.4 3.3 2.4 5.5a5.9 5.9 0 11-11.8 0c0-2.4 1.2-4 1.2-4 .2 1.2.9 2 1.8 2.3-.2-3.3 1.2-6.8 2.9-9.7z" {...da} />
        <path d="M12 21a3.2 3.2 0 01-3.2-3.2c0-1.9 1.6-2.7 2.2-4.4.9 1.2 4.2 2.3 4.2 4.4A3.2 3.2 0 0112 21z" {...db} />
      </>);

    // ── PROGRAM ────────────────────────────────────────────
    case "hafta_tamam":    // 🗓️ takvim + onay
      return (<>
        <rect x="3.6" y="5.6" width="16.8" height="14.4" rx="2.2" {...ca} />
        <path d="M3.6 10.2h16.8M8.2 3.4v4M15.8 3.4v4" {...ca} />
        <path d="M8.6 15.2l2.4 2.4 4.6-5" {...cb} />
      </>);
    case "program_tamam":  // 🏆 kupa
      return (<>
        <path d="M7 4h10v5.2a5 5 0 01-10 0z" {...da} />
        <path d="M7 4h10v5.2a5 5 0 01-10 0z" {...ca} />
        <path d="M7 5.6H4.6v1.8A3.4 3.4 0 008 10.8M17 5.6h2.4v1.8A3.4 3.4 0 0116 10.8" {...ca} />
        <path d="M12 14.2V17" {...ca} />
        <path d="M8.4 20.4h7.2l-.8-3.4H9.2z" {...db} />
      </>);

    // ── SEVİYE ─────────────────────────────────────────────
    case "seviye_5":       // ⭐ yıldız
      return (<>
        <path d="M12 3.4l2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6-4.4-4.3 6.1-.9z" {...da} />
        <path d="M12 3.4l2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6-4.4-4.3 6.1-.9z" {...ca} />
      </>);
    case "seviye_10":      // 🌟 parlayan yıldız
      return (<>
        <path d="M12 5.2l2.2 4.5 5 .7-3.6 3.5.8 4.9-4.4-2.3-4.4 2.3.8-4.9-3.6-3.5 5-.7z" {...da} />
        <path d="M12 5.2l2.2 4.5 5 .7-3.6 3.5.8 4.9-4.4-2.3-4.4 2.3.8-4.9-3.6-3.5 5-.7z" {...ca} />
        <path d="M12 1.4v2M12 20.6v2M2.4 12h2M19.6 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19" {...cb} />
      </>);

    default:               // 🏅 tanımsız rozet
      return (<>
        <circle cx="12" cy="13.4" r="6.4" {...da} />
        <circle cx="12" cy="13.4" r="6.4" {...ca} />
        <path d="M9 3h6l-1.4 4h-3.2z" {...cb} />
      </>);
  }
}

export default function RozetSimgesi({ kod, kazanildi = false, boyut = 44 }) {
  const r = rozetRengi(kod);

  // Kilitlide çizim AYNI, renkler gri. Öğrenci neyi kazanacağını
  // görüyor; silueti tanıdık olduğu için kazandığında "işte o"
  // diyor.
  const a = kazanildi ? r.ana    : "#B9B3AA";
  const b = kazanildi ? r.ikinci : "#CFCAC2";
  const disk = kazanildi ? r.zemin : "#FAF8F5";

  return (
    <svg
      width={boyut} height={boyut} viewBox="0 0 44 44"
      aria-hidden="true" style={{ display: "block", flexShrink: 0 }}
    >
      <circle cx="22" cy="22" r="20" fill={disk} />
      <circle
        cx="22" cy="22" r="20"
        fill="none" stroke={kazanildi ? a : "#DED8D0"} strokeWidth="1.6"
        strokeDasharray={kazanildi ? undefined : "4 4"}
        opacity={kazanildi ? 0.35 : 1}
      />
      <g transform="translate(10 10)">
        <Cizim kod={kod} a={a} b={b} />
      </g>
    </svg>
  );
}
