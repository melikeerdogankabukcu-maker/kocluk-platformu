import { useState } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { useTopics } from "../lib/TopicsContext";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";

// Koçu olmayan öğrencinin kendine görev yazması.
//
// ── NEDEN YALNIZ KOÇSUZ ÖĞRENCİDE ───────────────────────────────
// Koçu olan öğrencide görevi koç atıyor ve kapatıyor; öğrencinin kendi
// görev eklemesi o döngüyü belirsizleştirirdi (koç listede kendi
// atamadığı işi görür, kimin yazdığı belli olmaz). Veritabanı da aynı
// yeri kapatıyor: ekleme politikası `kocsuz_mu(student_id)` istiyor
// (kocsuz_ogrenci_migration.sql, 3. bölüm). Yani düğme kazara koçlu
// öğrenciye gösterilse yazma reddedilir.
//
// ── KONU MÜFREDATTAN SEÇİLİYOR, YAZILMIYOR ──────────────────────
// `topic` alanı konu analizine giriyor: serbest metin olsaydı
// "trigonometri", "Trigonometri" ve "trigonometri konusu" üç ayrı konu
// sayılır, analiz de dağılırdı. Başlık serbest; konu listeden.
// Ders seçilmezse konu da sorulmuyor — kazanım listesi derse bağlı.
export default function KendiGoreviFormu({ userId, color: c, onEklendi, onKapat }) {
  const { tumDersler, tumKonular } = useTopics();
  const dersler = tumDersler?.() ?? [];

  const [baslik, setBaslik] = useState("");
  const [ders,   setDers]   = useState("");
  const [konu,   setKonu]   = useState("");
  const [tarih,  setTarih]  = useState("");
  const [dakika, setDakika] = useState("");
  const [islemde, setIslemde] = useState(false);

  const konular = ders ? (tumKonular?.(ders) ?? []) : [];

  const kaydet = async (e) => {
    e.preventDefault();
    const ad = baslik.trim();
    if (!ad || islemde) return;
    setIslemde(true);
    // teacher_id GÖNDERİLMİYOR: politika boş olmasını şart koşuyor ve
    // kendi yazdığı görevi "koçum verdi" gibi göstermek yanlış olurdu.
    const { hata } = await calistir(
      supabase.from("tasks").insert({
        student_id: userId,
        title: ad,
        subject: ders || null,
        topic: konu || null,
        due_date: tarih || null,
        estimated_minutes: dakika ? Number(dakika) : null,
      }),
      "Kendi gorevini ekleme");
    setIslemde(false);
    if (hata) return;
    setBaslik(""); setKonu(""); setTarih(""); setDakika("");
    onEklendi?.();
    onKapat?.();
  };

  const alan = {
    width: "100%", boxSizing: "border-box", padding: "9px 11px",
    borderRadius: KOSE.s, border: `1px solid ${RENK.cizgi}`,
    fontSize: YAZI.ikincil, fontFamily: "inherit", background: "#fff",
  };

  return (
    <form onSubmit={kaydet}
      style={{ display: "flex", flexDirection: "column", gap: BOSLUK.s }}>
      <input value={baslik} onChange={e => setBaslik(e.target.value)}
        placeholder="Ne çalışacaksın? (ör. Türev test çöz)"
        maxLength={200} autoFocus style={alan} />

      <div style={{ display: "flex", gap: BOSLUK.s, flexWrap: "wrap" }}>
        <select value={ders} onChange={e => { setDers(e.target.value); setKonu(""); }}
          style={{ ...alan, flex: "1 1 140px" }}>
          <option value="">Ders (isteğe bağlı)</option>
          {dersler.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        {konular.length > 0 && (
          <select value={konu} onChange={e => setKonu(e.target.value)}
            style={{ ...alan, flex: "1 1 180px" }}>
            <option value="">Konu (isteğe bağlı)</option>
            {konular.map(k => <option key={k} value={k}>{k}</option>)}
          </select>
        )}
      </div>

      <div style={{ display: "flex", gap: BOSLUK.s, flexWrap: "wrap" }}>
        <input type="date" value={tarih} onChange={e => setTarih(e.target.value)}
          style={{ ...alan, flex: "1 1 140px" }} />
        <input type="number" min="1" max="600" value={dakika}
          onChange={e => setDakika(e.target.value)}
          placeholder="Süre (dk)" style={{ ...alan, flex: "1 1 110px" }} />
      </div>

      <div style={{ display: "flex", gap: BOSLUK.s }}>
        <button type="submit" disabled={!baslik.trim() || islemde} style={{
          flex: 1, padding: "10px 0", borderRadius: KOSE.m, border: "none",
          background: c.bg, color: "#fff", fontSize: YAZI.ikincil, fontWeight: 700,
          cursor: !baslik.trim() || islemde ? "default" : "pointer",
          opacity: !baslik.trim() || islemde ? 0.6 : 1, fontFamily: "inherit",
        }}>{islemde ? "Ekleniyor..." : "Görevi ekle"}</button>
        <button type="button" onClick={onKapat} style={{
          padding: "10px 16px", borderRadius: KOSE.m,
          border: `1px solid ${RENK.cizgi}`, background: "#fff",
          color: RENK.metinSoluk, fontSize: YAZI.ikincil, fontWeight: 600,
          cursor: "pointer", fontFamily: "inherit",
        }}>Vazgeç</button>
      </div>
    </form>
  );
}
