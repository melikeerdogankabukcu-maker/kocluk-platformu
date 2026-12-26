import { useState, useEffect, useMemo } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import Modal from "./Modal";

// Koç seçme sayfası.
//
// ── NEDEN VAR ───────────────────────────────────────────────────────
// Eskiden bağı koç kuruyordu: koçun panelinde sistemdeki BÜTÜN
// öğrencilerin adı bir açılır listede duruyordu ve koç herhangi birine
// istek atabiliyordu. Öğrencinin rızası yalnız onay aşamasında devreye
// giriyordu — yani adının o listede durmasına kimse rıza göstermemişti.
//
// Yön tersine döndü. Dizinde durmanın bir bedeli var ve bu bedeli
// yalnız karşılığında bir şey kazanan öder: koç kendini tanıtmak için
// listelenir, öğrenci listelenmekten hiçbir şey kazanmaz. Artık
// öğrenci koçunu buradan bulup teklifi kendi gönderiyor.
//
// Buraya gelen veri koc_dizini görünümünden ve içinde e-posta YOK —
// maskelisi bile yok. Koçun kendi yazdığı tanıtım bilgisi ve adı.
export default function KocSecimi({ userId, color: c, mevcutIdler = [], onKapat, onGonderildi }) {
  const [kocler, setKocler]   = useState([]);
  const [yukleniyor, setYuk]  = useState(true);
  const [arama, setArama]     = useState("");
  const [islemde, setIslemde] = useState(null); // gönderilen koçun id'si
  const [hata, setHata]       = useState(null);

  useEffect(() => {
    let iptal = false;
    (async () => {
      const { veri, hata: h } = await calistir(
        supabase.from("koc_dizini").select("*").order("full_name"),
        "Koc dizini", { sessiz: true });
      if (iptal) return;
      if (h) setHata("Koç listesi alınamadı.");
      setKocler(veri ?? []);
      setYuk(false);
    })();
    return () => { iptal = true; };
  }, []);

  // Zaten bağlı (ya da teklif gönderilmiş) olanlar listede çıkmıyor:
  // ikinci kez teklif göndermek yeni bir satır açmıyor, yalnız hata
  // veriyordu.
  const mevcut = useMemo(() => new Set(mevcutIdler), [mevcutIdler]);

  // Arama ad, branş, unvan ve kuruma birden bakıyor: öğrenci koçunu
  // "matematik" diye de "Yavuz" diye de arayabilmeli. Türkçe küçültme
  // şart — düz toLowerCase "İ" harfini bozuyor ve "işletme" aramasını
  // tutmuyor.
  const kucult = (x) => (x ?? "").toLocaleLowerCase("tr").trim();
  const suzulmus = useMemo(() => {
    const a = kucult(arama);
    return kocler
      .filter(k => k.id !== userId && !mevcut.has(k.id))
      .filter(k => !a || [k.full_name, k.brans, k.unvan, k.kurum_adi, k.kurum_kisa_ad]
        .some(x => kucult(x).includes(a)));
  }, [kocler, arama, mevcut, userId]);

  const teklifGonder = async (koc) => {
    setIslemde(koc.id);
    setHata(null);
    // created_by ve student_id ikisi de kendimiz: ilke artık teklifi
    // yalnız öğrencinin açmasına izin veriyor.
    const { hata: h } = await calistir(
      supabase.from("teacher_students").insert({
        teacher_id: koc.id, student_id: userId,
        created_by: userId, durum: "beklemede",
      }),
      "Koc teklifi", { sessiz: true });
    setIslemde(null);
    if (h) { setHata("Teklif gönderilemedi: " + (h.message ?? "")); return; }
    onGonderildi?.(koc);
  };

  const rozet = (metin) => (
    <span style={{
      fontSize: 9.5, fontWeight: 700, padding: "2px 8px", borderRadius: 99,
      background: c.light, color: c.text, whiteSpace: "nowrap", flexShrink: 0,
    }}>{metin}</span>
  );

  return (
    <Modal title="Koç seç" onClose={onKapat} maxWidth={620}>
      <input
        value={arama}
        onChange={e => setArama(e.target.value)}
        placeholder="Ad, branş, unvan veya kurum ara..."
        style={{
          width: "100%", padding: "9px 12px", borderRadius: 10,
          border: "1.5px solid #f0ede8", fontSize: 13,
          boxSizing: "border-box", marginBottom: 12,
        }} />

      {hata && (
        <div style={{
          fontSize: 12, color: "#A32D2D", background: "#FFF0F0",
          padding: "8px 11px", borderRadius: 9, marginBottom: 10,
        }}>{hata}</div>
      )}

      {yukleniyor ? (
        <div style={{ fontSize: 12.5, color: "#aaa", padding: "16px 0", textAlign: "center" }}>
          Koçlar yükleniyor...
        </div>
      ) : suzulmus.length === 0 ? (
        <div style={{ fontSize: 12.5, color: "#aaa", padding: "16px 0", textAlign: "center", lineHeight: 1.6 }}>
          {arama
            ? "Aramanıza uyan koç yok."
            : kocler.length === 0
              ? "Henüz listelenen koç yok."
              : "Listedeki koçların hepsiyle zaten bağlantınız var."}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {suzulmus.map(k => (
            <div key={k.id} style={{
              padding: "11px 13px", borderRadius: 12,
              border: "1px solid #f0ede8", background: "#fff",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: "#222", minWidth: 0 }}>
                  {k.full_name}
                </span>
                {k.brans && rozet(k.brans)}
                <span style={{ flex: 1 }} />
                <button
                  onClick={() => teklifGonder(k)}
                  disabled={islemde === k.id}
                  style={{
                    flexShrink: 0, fontSize: 11.5, fontWeight: 700,
                    padding: "5px 14px", borderRadius: 99, border: "none",
                    background: islemde === k.id ? "#ddd" : c.bg, color: "#fff",
                    cursor: islemde === k.id ? "default" : "pointer",
                  }}>
                  {islemde === k.id ? "..." : "Teklif gönder"}
                </button>
              </div>

              {(k.unvan || k.deneyim_yili != null) && (
                <div style={{ fontSize: 11, color: "#888", marginTop: 3 }}>
                  {[k.unvan, k.deneyim_yili != null ? `${k.deneyim_yili} yıl deneyim` : null]
                    .filter(Boolean).join(" · ")}
                </div>
              )}

              {/* Kurum adı: okul kendi adıyla, bireysel kurum kısa adıyla
                  anılıyor — üst bardaki kuralın aynısı. */}
              {(k.kurum_adi || k.kurum_kisa_ad) && (
                <div style={{ fontSize: 11, color: "#888", marginTop: 2 }}>
                  🏫 {k.kurum_turu === "okul" ? k.kurum_adi : (k.kurum_kisa_ad ?? k.kurum_adi)}
                </div>
              )}

              {k.hakkinda && (
                <div style={{
                  fontSize: 11.5, color: "#555", marginTop: 6, lineHeight: 1.5,
                  display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}>{k.hakkinda}</div>
              )}
            </div>
          ))}
        </div>
      )}

      <div style={{ fontSize: 10.5, color: "#aaa", marginTop: 12, lineHeight: 1.5 }}>
        Teklifiniz koçun onayına düşer. Onaylarsa profilinizi, sınav ve ödev
        verilerinizi görebilir; onaylamazsa hiçbir şey paylaşılmaz.
      </div>
    </Modal>
  );
}
