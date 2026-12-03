import { useBolumIcinde } from "../lib/bolumBaglam";
import { RENK, BOSLUK, YAZI } from "../lib/tasarim";

// Kart başlığı.
//
// Bir Bolum'un sekmesi içindeyse KÜÇÜK ve SOLUK çiziliyor: sekmenin adı
// zaten başlığı söylüyor, aynı boyutta ikinci bir başlık iki katmanlı
// bir hiyerarşi izlenimi verirdi. Tamamen gizlemedik çünkü başlıkların
// çoğu sayaç taşıyor — "Program Kütüphanesi (7)" gibi — ve o sayı
// sekme adında yok.
// ── KATLAMA ─────────────────────────────────────────────────────
// onToggle verilirse başlık aynı zamanda aç/kapa düğmesi oluyor: sağında
// ▾/▸ oku çıkıyor ve başlığın tamamı tıklanabiliyor.
//
// Önceden her kart kendi içinde iki ayrı düğmeyle açılıp kapanıyordu:
// kapalıyken kart genişliğinde kesikli bir "+ Aç", açıkken en altta bir
// "Kapat". İkisi de kartın içeriğiyle ilgisi olmayan, yalnızca yer kaplayan
// öğelerdi; kapatmak için ayrıca kartın sonuna kadar kaydırmak gerekiyordu.
// Kontrol artık zaten var olan başlığın üstünde.
export default function SectionTitle({ title, simge, action, onAction, color, acik, onToggle }) {
  const icerde = useBolumIcinde();
  const katlanir = typeof onToggle === "function";

  // ── SİMGE SEKME İÇİNDE ÇİZİLMİYOR ─────────────────────────────
  // İçerde başlık 11 punto, büyük harf ve soluk: bilinçli olarak geri
  // çekilmiş, çünkü sekmenin adı zaten başlığı söylüyor. Oraya emoji
  // koymak o kararı bozardı — küçük puntoda okunmuyor, soluk metnin
  // yanında tam renkli duruyor ve geri çekilmiş bir satırı sayfanın en
  // dikkat çeken öğesi yapıyor.
  const simgeCizilsin = simge && !icerde;

  const baslik = (
    <h3 style={{
      margin: 0,
      display: "flex", alignItems: "center", gap: BOSLUK.s,
      fontSize: icerde ? YAZI.kucuk : YAZI.vurgu,
      fontWeight: icerde ? 600 : 700,
      color: icerde ? RENK.metinCokSoluk : RENK.metinBaslik,
      letterSpacing: icerde ? 0.3 : 0,
      textTransform: icerde ? "uppercase" : "none",
    }}>
      {/* Dekoratif: başlık metni ne olduğunu zaten söylüyor. */}
      {simgeCizilsin && (
        <span aria-hidden="true" style={{ fontSize: YAZI.baslik, lineHeight: 1, flexShrink: 0 }}>{simge}</span>
      )}
      {title}
    </h3>
  );

  return (
    <div style={{
      display: "flex", justifyContent: "space-between", alignItems: "center",
      gap: BOSLUK.s,
      // Kapalı kartta başlık tek başına kalıyor; alttaki boşluk gereksiz.
      marginBottom: katlanir && !acik ? 0 : (icerde ? BOSLUK.s : 14),
    }}>
      {katlanir ? (
        <button onClick={onToggle} aria-expanded={!!acik} style={{
          display: "flex", alignItems: "center", gap: BOSLUK.s,
          flex: 1, minWidth: 0, padding: 0, textAlign: "left",
          background: "none", border: "none", cursor: "pointer",
        }}>
          <span style={{
            fontSize: YAZI.kucuk, color: color ?? RENK.metinCokSoluk,
            fontWeight: 700, flexShrink: 0, width: 12,
          }}>{acik ? "▾" : "▸"}</span>
          {baslik}
        </button>
      ) : baslik}

      {action && (
        <button onClick={onAction} style={{
          fontSize: YAZI.kucuk, color, background: "none", flexShrink: 0,
          border: "none", cursor: "pointer", fontWeight: 600,
        }}>{action}</button>
      )}
    </div>
  );
}
