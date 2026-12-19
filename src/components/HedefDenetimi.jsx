import { useState, useEffect } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import GuvenliGorsel from "./GuvenliGorsel";
import Card from "./Card";
import SectionTitle from "./SectionTitle";
import { RENK, BOSLUK, KOSE, YAZI, SIMGE } from "../lib/tasarim";

// ── KOÇ: ÖĞRENCİ HEDEF GÖRSELLERİ (K.2) ─────────────────────────
//
// Kaldırma yetkisi koç, kurum yöneticisi ve admin'de (kullanıcının
// kararı). Bildirim zaten küçültülmüş görselle düşüyor; bu kart
// bildirimi kaçıranın tek tek öğrenci açmadan bakabileceği yer.
//
// ── KALDIRMA SİLME DEĞİL ────────────────────────────────────────
// `hedef_gorseli_kaldir` satırı silmiyor, damgalıyor: kim, ne
// zaman, neden. Reşit olmayan kullanıcıların içeriği üzerinde
// yapılan bir denetim işleminin izsiz olması olmaz. Öğrenci de
// kendi panosunda "koçun kaldırdı" notunu görüyor.
//
// ── GEREKÇE İSTENİYOR AMA ZORUNLU DEĞİL ─────────────────────────
// Zorunlu olsaydı koç acele ederken boş bir kelime yazardı ve not
// değersizleşirdi. İstenmeseydi öğrenci sebebi hiç öğrenemezdi.
// Boş bırakılırsa öğrenciye genel bir cümle gidiyor.
//
// ── KALDIRILMIŞLAR LİSTEDE YOK ──────────────────────────────────
// Kart bir iş listesi: bakılması gereken yeni görseller. Kaldırılmış
// olanları da göstermek onu bir arşive çevirirdi.

export default function HedefDenetimi({ ogrenciler = [], color: c }) {
  const [satirlar, setSatirlar] = useState([]);
  const [tetik, setTetik] = useState(0);
  const [islemde, setIslemde] = useState(null);

  const idler = ogrenciler.map((o) => o.id);
  const idAnahtari = idler.join(",");

  useEffect(() => {
    if (idler.length === 0) return;
    let iptal = false;

    (async () => {
      const { data, error } = await supabase
        .from("hedef_gorselleri")
        .select("id, student_id, yol, kucuk_yol, baslik, created_at, kaldirildi_at")
        .in("student_id", idler)
        .is("kaldirildi_at", null)
        .order("created_at", { ascending: false })
        .limit(24);
      if (iptal) return;
      // Göç çalışmadıysa tablo yok; kart çıkmıyor.
      if (error) { console.warn("[Hedef denetimi]", error.message); return; }
      setSatirlar(data ?? []);
    })();

    return () => { iptal = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idAnahtari, tetik]);

  // Öğrenci listesi boşaldıysa effect hiç çalışmıyor ve eski
  // satırlar durumda kalıyor; gösterim TÜRETİLİYOR, effect içinde
  // setState ile temizlenmiyor.
  const liste = idler.length === 0 ? [] : satirlar;
  if (liste.length === 0) return null;

  const ad = (id) =>
    ogrenciler.find((o) => o.id === id)?.full_name ?? "Öğrenci";

  const kaldir = async (g) => {
    const gerekce = window.prompt(
      `${ad(g.student_id)} öğrencisinin görseli panodan kaldırılacak.\n` +
      "Sebebini yazarsan öğrenci görecek (boş bırakabilirsin):", "");
    if (gerekce === null) return;

    setIslemde(g.id);
    const { hata } = await calistir(
      supabase.rpc("hedef_gorseli_kaldir", { p_id: g.id, p_not: gerekce.trim() || null }),
      "Hedef görseli kaldırma"
    );
    setIslemde(null);
    if (!hata) setTetik((t) => t + 1);
  };

  return (
    <Card id="bolum-hedef-denetimi">
      <SectionTitle
        simge={SIMGE.hedef}
        title={`Öğrenci Hedef Görselleri (${liste.length})`}
        color={c.mid}
      />

      <div style={{
        fontSize: YAZI.ikincil, color: RENK.metinIkincil,
        lineHeight: 1.6, marginBottom: BOSLUK.m,
      }}>
        Öğrencilerin panolarına koyduğu görseller. Uygun bulmadığını
        kaldırabilirsin; öğrenci kaldırıldığını ve sebebini görüyor.
      </div>

      <div style={{
        display: "grid", gap: BOSLUK.s,
        gridTemplateColumns: "repeat(auto-fill, minmax(118px, 1fr))",
      }}>
        {liste.map((g) => (
          <div key={g.id} style={{
            borderRadius: KOSE.m, overflow: "hidden",
            border: `1px solid ${RENK.cizgi}`, background: RENK.yuzey,
          }}>
            {/* Küçük hâl gösteriliyor: listede 1600 piksellik
                görseller indirmek gereksiz. Küçüğü yoksa (eski
                satır) tam hâle düşüyor. */}
            <GuvenliGorsel
              url={g.kucuk_yol || g.yol}
              alt={g.baslik || "Hedef görseli"}
              style={{ width: "100%", height: 96, objectFit: "cover", display: "block" }}
              yedek={<div style={{ width: "100%", height: 96, background: c.light }} />}
            />
            <div style={{
              fontSize: YAZI.kucuk, fontWeight: 700, color: RENK.metin,
              padding: "6px 8px 0", overflow: "hidden",
              textOverflow: "ellipsis", whiteSpace: "nowrap",
            }}>{ad(g.student_id)}</div>
            {g.baslik && (
              <div style={{
                fontSize: YAZI.mikro, color: RENK.metinSoluk,
                padding: "2px 8px 0", lineHeight: 1.35,
                overflowWrap: "anywhere",
              }}>{g.baslik}</div>
            )}
            <div style={{ padding: "6px 8px 8px" }}>
              <button
                onClick={() => kaldir(g)}
                disabled={islemde === g.id}
                style={{
                  width: "100%", padding: "4px 0", borderRadius: KOSE.s,
                  border: `1px solid ${RENK.cizgi}`, background: RENK.kart,
                  color: "#A32D2D", fontSize: YAZI.mikro, fontWeight: 700,
                  fontFamily: "inherit", cursor: "pointer",
                }}
              >
                {islemde === g.id ? "..." : "Kaldır"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
