import { useState, useEffect } from "react";
import { supabase } from "../supabase";
import { gorunurler, siradaki, sayacOku, sayacYaz } from "../lib/hedefGorsel";
import GuvenliGorsel from "./GuvenliGorsel";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";

// ── HEDEF ŞERİDİ (bekleyen işler K.2) ───────────────────────────
//
// Öğrencinin kendi yüklediği hedef görseli, Bugün sayfasının
// üstünde. Her açılışta sıradaki görsel çıkıyor.
//
// ── NEDEN TAM EKRAN DEĞİL ───────────────────────────────────────
// Kullanıcının kararı. Her açılışta önüne çıkan tam ekran bir
// karşılama üçüncü günde kapatılmayı öğretir ve hedef görseli
// motive etmek yerine aşılacak bir engele döner. Şerit karşılıyor
// ama yolu kesmiyor.
//
// ── NEDEN RASTGELE DEĞİL ────────────────────────────────────────
// Rastgele seçim aynı görseli üst üste verebiliyor ve öğrenci "hep
// aynısı çıkıyor" diyor. Sayaç sırayla ilerliyor (lib/hedefGorsel.js).
//
// ── SAYAÇ MOUNT'TA BİR KEZ ──────────────────────────────────────
// `useState`in tembel başlangıcıyla okunuyor; her çizimde okunsaydı
// panel yenilendikçe görsel zıplardı. İlerletme de bir kez, veri
// geldikten sonra.

export default function HedefSeridi({ studentId, color: c, baslik = "Hedefin" }) {
  const [gorseller, setGorseller] = useState([]);
  const [sayac] = useState(() => sayacOku());

  useEffect(() => {
    if (!studentId) return;
    let iptal = false;

    (async () => {
      const { data, error } = await supabase
        .from("hedef_gorselleri")
        .select("id, yol, baslik, sira, created_at, kaldirildi_at")
        .eq("student_id", studentId);

      if (iptal) return;
      // Göç çalışmadıysa tablo yok; şerit hiç çıkmıyor, panel
      // etkilenmiyor.
      if (error) { console.warn("[Hedef şeridi]", error.message); return; }
      setGorseller(gorunurler(data ?? []));
    })();

    return () => { iptal = true; };
  }, [studentId]);

  // Sayaç bir sonraki açılış için ilerliyor. Veri geldikten sonra:
  // görseli olmayan öğrencinin sayacını boşuna ilerletmek, ilk
  // görselini yüklediğinde ortadan başlamasına yol açardı.
  useEffect(() => {
    if (gorseller.length > 0) sayacYaz(sayac + 1);
  }, [gorseller.length, sayac]);

  const g = siradaki(gorseller, sayac);
  if (!g) return null;

  return (
    <div style={{
      display: "flex", alignItems: "center", gap: BOSLUK.m,
      padding: BOSLUK.s, borderRadius: KOSE.kart,
      background: RENK.kart, border: `1px solid ${c.mid}22`,
      borderLeft: `4px solid ${c.bg}`,
    }}>
      <GuvenliGorsel
        url={g.yol}
        alt={g.baslik || "Hedef görseli"}
        style={{
          width: 72, height: 72, borderRadius: KOSE.m,
          objectFit: "cover", flexShrink: 0, display: "block",
        }}
        yedek={
          <div style={{
            width: 72, height: 72, borderRadius: KOSE.m, flexShrink: 0,
            background: c.light,
          }} />
        }
      />
      <div style={{ minWidth: 0 }}>
        <div style={{
          fontSize: YAZI.mikro, fontWeight: 700, letterSpacing: 0.4,
          color: c.text, opacity: 0.75, marginBottom: 3,
          textTransform: "uppercase",
        }}>
          {baslik}
          {gorseller.length > 1 ? ` · ${gorseller.length} görsel` : ""}
        </div>
        <div style={{
          fontSize: YAZI.govde, color: RENK.metin, lineHeight: 1.5,
          overflowWrap: "anywhere",
        }}>
          {g.baslik || "Bunun için çalışıyorsun."}
        </div>
      </div>
    </div>
  );
}
