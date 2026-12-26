export default function StatCard({ label, value, sub, color }) {
  // ── UZUN DEĞER TAŞIYORDU ────────────────────────────────────
  // 26 punto sabitti. "483/1000" gibi sekiz haneli bir değer dar
  // telefonda karta sığmayıp iki satıra bölünüyordu: "483/100" üstte,
  // "0" altta — okunan sayı yanlış oluyordu. Punto uzunluğa göre
  // küçülüyor ve satır kırılması kapalı; sığmazsa üç noktayla kesilir,
  // çünkü yanlış bir sayı göstermektense eksik göstermek yeğdir.
  const metin = String(value ?? "");
  const punto = metin.length <= 5 ? 26
              : metin.length <= 7 ? 21
              : metin.length <= 9 ? 17 : 14;
  return (
    <div style={{
      background: "#fff", border: "1px solid #f0ede8",
      // minWidth 0 + border-box: üç kart yan yana dar ekrana sığsın.
      // Eskiden minWidth 110 dolguya EK sayılıyordu (kart ~152 px); üç kart
      // 375 px'lik telefonda ~480 px tutup sayfayı yana taşırıyordu.
      borderRadius: 14, padding: "14px 12px", flex: 1, minWidth: 0, boxSizing: "border-box",
    }}>
      <div style={{ fontSize: 11, color: "#888", marginBottom: 4, fontWeight: 500 }}>{label}</div>
      <div style={{
        fontSize: punto, fontWeight: 700, color: color, lineHeight: 1.1,
        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
      }} title={metin}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: "#aaa", marginTop: 4 }}>{sub}</div>}
    </div>
  );
}
