import { useState, useEffect } from "react";
import { supabase } from "../supabase";
import { hatalariBildir } from "../lib/db";
import { haftaBasi, tarihMetni } from "../lib/calismaPlani";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";

// ── KOÇUN HAFTALIK NOTU — OKUMA ─────────────────────────────────
//
// Öğrencinin Bugün sayfasında ve velinin panelinde duruyor.
//
// ── NEDEN ŞERİT, KART DEĞİL ─────────────────────────────────────
// `HaftaninSozu` ile aynı gerekçe: not panelin asıl işiyle (plan,
// görev, sayılar) aynı görsel ağırlıkta durursa gürültü olur. Ama
// sözden AYRILMASI da gerekiyor — biri sabit bir listeden geliyor,
// öteki koçun o haftaki sözü. Sol çizgi yerine koç rengi bir kenar
// ve yazarın adı bu farkı taşıyor.
//
// ── YALNIZ BU HAFTA ─────────────────────────────────────────────
// Geçen haftanın notu gösterilmiyor. Koç bu hafta yazmadıysa şerit
// hiç çıkmıyor; eski notu bırakmak, koçun bu hafta bir şey söylediği
// izlenimi verirdi. Geçmiş tabloda duruyor, gösterilmesi ayrı bir iş.
//
// ── İKİ KOÇ ─────────────────────────────────────────────────────
// Öğrencinin iki koçu olabiliyor (ikinci_koc_migration.sql) ve her
// biri kendi notunu yazıyor. İkisi de varsa ikisi de görünüyor;
// "notu" tekil varsaymak birini sessizce yutardı.

export default function HaftalikNot({ studentId, color: c, baslik = "Koçundan bu hafta" }) {
  const [notlar, setNotlar] = useState([]);

  useEffect(() => {
    if (!studentId) return;
    let iptal = false;
    const pzt = tarihMetni(haftaBasi());

    // Yazarın adı için users'a bağlanıyor. Koç adı olmadan not
    // "kim söylüyor" sorusunu cevapsız bırakır; iki koçlu öğrencide
    // ikisini ayırmanın başka yolu da yok.
    supabase
      .from("haftalik_notlar")
      .select("id, metin, updated_at, teacher_id, yazar:teacher_id(full_name)")
      .eq("student_id", studentId)
      .eq("hafta", pzt)
      .order("updated_at", { ascending: false })
      .then((sonuc) => {
        if (iptal) return;
        hatalariBildir([sonuc], ["Haftalık not"]);
        setNotlar(sonuc.data ?? []);
      });

    return () => { iptal = true; };
  }, [studentId]);

  if (notlar.length === 0) return null;

  return (
    <div style={{ display: "grid", gap: BOSLUK.s }}>
      {notlar.map((n) => (
        <div key={n.id} style={{
          display: "flex", alignItems: "flex-start", gap: BOSLUK.m,
          padding: `${BOSLUK.m}px ${BOSLUK.l}px`,
          background: RENK.kart, borderRadius: KOSE.kart,
          border: `1px solid ${c.mid}22`,
          borderLeft: `4px solid ${c.bg}`,
        }}>
          <span style={{ fontSize: 16, lineHeight: 1.3, flexShrink: 0 }} aria-hidden="true">📝</span>
          <div style={{ minWidth: 0 }}>
            <div style={{
              fontSize: YAZI.mikro, fontWeight: 700, letterSpacing: 0.4,
              color: c.text, opacity: 0.75, marginBottom: 3,
              textTransform: "uppercase",
            }}>
              {baslik}
              {n.yazar?.full_name ? ` · ${n.yazar.full_name}` : ""}
            </div>
            {/* whiteSpace: satır sonları korunuyor. Koç maddeler
                hâlinde yazıyorsa tek paragrafa düşmesin. */}
            <div style={{
              fontSize: YAZI.govde, color: RENK.metin, lineHeight: 1.6,
              whiteSpace: "pre-wrap", overflowWrap: "anywhere",
            }}>{n.metin}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
