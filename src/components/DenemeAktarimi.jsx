import { useState } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { yeniKayitlar, aktarilacaklar } from "../lib/denemeAktarimi";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";

// Tanıma formundaki "Son 3 Deneme" tablosunu deneme kayıtlarına
// aktaran düğme (L.14).
//
// Eşleştirme mantığı `src/lib/denemeAktarimi.js` içinde ve orada neden
// `subject_nets` boş bırakıldığı yazılı — özeti: formun sütunları
// OTURUM neti (Türkçe · Sosyal · Mat. · Fen), `subject_nets` ise DERS
// adı tutuyor ve TYT'de "Sosyal" diye bir ders yok. Oturum netleri
// `notes`a yazılıyor, kaybolmuyor.
//
// ── NEDEN ÖNİZLEME VAR ──────────────────────────────────────────
// Aktarım geri alınamayan bir yazma: deneme kayıtları analize,
// grafiklere ve veli raporuna giriyor. Kaç kayıt açılacağı ve
// hangilerinin zaten var olduğu basılmadan düğmeye basılmamalı.

export default function DenemeAktarimi({ studentId, satirlar, color: c }) {
  const [durum, setDurum] = useState(null);   // null | "hazir" | "bitti"
  const [yeniler, setYeniler] = useState([]);
  const [zatenVarSayi, setZatenVarSayi] = useState(0);
  const [islemde, setIslemde] = useState(false);
  const [bilgi, setBilgi] = useState("");

  const adaylar = aktarilacaklar(satirlar);

  const hazirla = async () => {
    setIslemde(true);
    setBilgi("");
    const [{ veri: mevcutlar }, { veri: profil }] = await Promise.all([
      calistir(supabase.from("exam_results").select("exam_name, exam_date")
        .eq("student_id", studentId), "Deneme kayitlari", { sessiz: true }),
      calistir(supabase.from("student_profiles").select("grade, hedef_sinav")
        .eq("id", studentId).maybeSingle(), "Profil", { sessiz: true }),
    ]);
    const liste = yeniKayitlar(satirlar, { studentId, profil, mevcutlar });
    setYeniler(liste);
    setZatenVarSayi(adaylar.length - liste.length);
    setDurum("hazir");
    setIslemde(false);
  };

  const aktar = async () => {
    if (yeniler.length === 0) return;
    setIslemde(true);
    const { hata } = await calistir(
      supabase.from("exam_results").insert(yeniler), "Deneme aktarimi");
    setIslemde(false);
    if (hata) return;
    setDurum("bitti");
    setBilgi(`${yeniler.length} deneme kayıtlara eklendi.`);
  };

  if (adaylar.length === 0) return null;

  return (
    <div style={{
      border: `1px dashed ${RENK.cizgi}`, borderRadius: KOSE.m,
      padding: BOSLUK.s, marginTop: BOSLUK.xs,
    }}>
      {durum === null && (
        <button type="button" onClick={hazirla} disabled={islemde} style={{
          background: "none", border: "none", padding: 0, textAlign: "left",
          fontSize: YAZI.kucuk, color: c.text, fontWeight: 600,
          cursor: islemde ? "default" : "pointer", fontFamily: "inherit",
          textDecoration: "underline",
        }}>
          {islemde ? "Bakılıyor…" : `Bu ${adaylar.length} denemeyi deneme kayıtlarına aktar`}
        </button>
      )}

      {durum === "hazir" && (
        <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.xs }}>
          {yeniler.length > 0 ? (
            <>
              <div style={{ fontSize: YAZI.kucuk, color: RENK.metin, fontWeight: 600 }}>
                {yeniler.length} deneme eklenecek:
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: YAZI.mikro,
                           color: RENK.metinSoluk, lineHeight: 1.6 }}>
                {yeniler.map((k, i) => (
                  <li key={i}>
                    {k.exam_name}
                    {k.exam_date ? ` · ${k.exam_date}` : ""}
                    {k.total_net !== null ? ` · ${k.total_net} net` : ""}
                  </li>
                ))}
              </ul>
              {/* Ders netinin neden aktarılmadığı YAZILI olmalı: koç
                  kayıtta ders dağılımını bulamayınca eksik sanar. */}
              <div style={{
                fontSize: YAZI.mikro, color: RENK.uyari.metin,
                background: RENK.uyari.zemin, padding: BOSLUK.xs,
                borderRadius: KOSE.s, lineHeight: 1.55,
              }}>
                Ders netleri aktarılmıyor: formdaki sütunlar oturum neti
                (Türkçe · Sosyal · Mat. · Fen), deneme kaydı ise ders ders
                tutuyor ve "Sosyal" netini Tarih / Coğrafya / Felsefe / Din'e
                bölmenin yolu yok. Oturum netleri kaydın notuna yazılıyor;
                ders dağılımını sınav formundan girebilirsiniz.
              </div>
            </>
          ) : (
            <div style={{ fontSize: YAZI.kucuk, color: RENK.metinSoluk }}>
              Bu denemelerin hepsi zaten kayıtlı.
            </div>
          )}

          {zatenVarSayi > 0 && yeniler.length > 0 && (
            <div style={{ fontSize: YAZI.mikro, color: RENK.metinCokSoluk }}>
              {zatenVarSayi} tanesi zaten kayıtlı, atlanıyor.
            </div>
          )}

          <div style={{ display: "flex", gap: BOSLUK.xs }}>
            <button type="button" onClick={() => setDurum(null)} disabled={islemde} style={{
              fontSize: YAZI.kucuk, padding: "5px 11px", borderRadius: KOSE.tam,
              border: `1px solid ${RENK.cizgi}`, background: "transparent",
              color: RENK.metinSoluk, cursor: "pointer", fontFamily: "inherit",
            }}>Vazgeç</button>
            {yeniler.length > 0 && (
              <button type="button" onClick={aktar} disabled={islemde} style={{
                fontSize: YAZI.kucuk, fontWeight: 700, padding: "5px 13px",
                borderRadius: KOSE.tam, border: "none", background: c.bg,
                color: "#fff", cursor: islemde ? "default" : "pointer",
                opacity: islemde ? 0.6 : 1, fontFamily: "inherit",
              }}>{islemde ? "Aktarılıyor…" : "Aktar"}</button>
            )}
          </div>
        </div>
      )}

      {durum === "bitti" && (
        <div style={{ fontSize: YAZI.kucuk, color: RENK.basari.metin }}>{bilgi}</div>
      )}
    </div>
  );
}
