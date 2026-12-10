import { useState, useEffect } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { ROLLER } from "../lib/davetSablonu";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";

// Bekleyen davetler — toplu yüklemenin karşılığı.
//
// ── NEDEN AYRI BİR LİSTE GEREKİYOR ──────────────────────────────
// Davet edilen kişi kaydolana kadar HİÇBİR listede görünmüyor:
// `users` tablosunda satırı yok. Bu liste olmasaydı 80 kişi
// yükleyen bir müdür ne yüklediğini bir daha göremez, yanlış yazılmış
// bir adresi fark edemez ve aynı listeyi ikinci kez yüklemesi
// gerekip gerekmediğini bilemezdi.
//
// Satırları RLS süzüyor (politika "Daveti ilgilisi gorur"): admin
// hepsini, kurum yöneticisi kendi kurumununkileri, koç kendi
// davet ettiklerini görüyor.

const DURUM_RENGI = {
  bekliyor:   RENK.uyari,
  kullanildi: RENK.basari,
  iptal:      RENK.hata,
};
const DURUM_ADI = {
  bekliyor: "bekliyor", kullanildi: "kaydoldu", iptal: "iptal",
};

export default function Davetler({ color: c, yenile = 0 }) {
  // null = henüz yüklenmedi. Ayrı bir `yukleniyor` bayrağı tutup onu
  // etkinin gövdesinde kurmak, etkinin içinde eşzamanlı setState
  // demekti (react-hooks/set-state-in-effect); durum tek değerden
  // türetiliyor.
  const [davetler, setDavetler] = useState(null);
  const [islemde, setIslemde] = useState(null);
  const yukleniyor = davetler === null;
  // Kaydolmuşları da göstermek listeyi hızla şişiriyor; varsayılan
  // yalnız bekleyenler, çünkü eylem gerektiren tek grup o.
  const [hepsi, setHepsi] = useState(false);

  // Kendi tazeleme sayacı: iptalden sonra listeyi yeniden okumak için.
  // Okuma etkinin İÇİNDE duruyor, dışarıda tanımlanıp etkiden
  // çağrılmıyor — öyle olsaydı etkinin gövdesinde setState'e varan bir
  // çağrı olurdu (react-hooks/set-state-in-effect).
  const [tetik, setTetik] = useState(0);

  useEffect(() => {
    let vazgecildi = false;
    (async () => {
      const { veri } = await calistir(
        supabase.from("davetler")
          .select("id, eposta, ad, rol, durum, veli_epostasi, koc_epostasi, created_at")
          .order("created_at", { ascending: false })
          .limit(300),
        "Davetler", { sessiz: true });
      if (!vazgecildi) setDavetler(veri ?? []);
    })();
    return () => { vazgecildi = true; };
  }, [yenile, tetik]);

  const iptal = async (d) => {
    if (!window.confirm(
      `${d.ad} (${d.eposta}) daveti iptal edilsin mi?\n\n` +
      `Bu adresle kaydolan kişi normal akışta ilerler: rolü öğrenci olur ` +
      `ve yöneticinin onayını bekler.`
    )) return;
    setIslemde(d.id);
    const { hata } = await calistir(
      supabase.rpc("daveti_iptal", { p_id: d.id }), "Davet iptali", { sessiz: true });
    setIslemde(null);
    if (hata) { window.alert(hata.message ?? "İptal edilemedi."); return; }
    setTetik(n => n + 1);
  };

  const liste = davetler ?? [];
  const bekleyen = liste.filter(d => d.durum === "bekliyor");
  const gosterilen = hepsi ? liste : bekleyen;

  if (yukleniyor) {
    return (
      <div style={{ fontSize: YAZI.ikincil, color: RENK.metinCokSoluk, padding: "10px 0" }}>
        Davetler yükleniyor...
      </div>
    );
  }
  if (liste.length === 0) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.xs }}>
      <div style={{
        display: "flex", alignItems: "baseline", gap: BOSLUK.s, flexWrap: "wrap",
      }}>
        <div style={{ fontSize: YAZI.mikro, fontWeight: 700, color: RENK.metinCokSoluk }}>
          DAVETLER · {bekleyen.length} bekliyor
        </div>
        {liste.length > bekleyen.length && (
          <button onClick={() => setHepsi(v => !v)} style={{
            background: "none", border: "none", cursor: "pointer", padding: 0,
            fontSize: YAZI.mikro, color: c.mid, fontWeight: 600, fontFamily: "inherit",
          }}>{hepsi ? "yalnız bekleyenler" : `hepsini göster (${liste.length})`}</button>
        )}
      </div>

      <div style={{
        display: "flex", flexDirection: "column",
        maxHeight: 220, overflowY: "auto",
        border: `1px solid ${RENK.cizgi}`, borderRadius: KOSE.s, padding: 6,
      }}>
        {gosterilen.map(d => {
          const r = DURUM_RENGI[d.durum] ?? RENK.uyari;
          return (
            <div key={d.id} style={{
              display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap",
              padding: "4px 2px", fontSize: YAZI.mikro,
              borderBottom: `1px solid ${RENK.cizgiSolgun}`,
            }}>
              <span style={{
                flexShrink: 0, fontWeight: 700, padding: "1px 6px", borderRadius: KOSE.tam,
                background: r.zemin, color: r.metin,
              }}>{DURUM_ADI[d.durum] ?? d.durum}</span>
              <span style={{
                flexShrink: 0, padding: "1px 6px", borderRadius: KOSE.tam,
                background: RENK.yuzey, color: RENK.metinIkincil,
              }}>{ROLLER[d.rol] ?? d.rol}</span>
              <span style={{ color: RENK.metin, flexShrink: 0 }}>{d.ad}</span>
              <span style={{ color: RENK.metinSoluk, flex: "1 1 120px", minWidth: 0 }}>
                {d.eposta}
              </span>
              {d.durum === "bekliyor" && (
                <button onClick={() => iptal(d)} disabled={islemde === d.id} style={{
                  flexShrink: 0, fontSize: YAZI.mikro, padding: "2px 8px",
                  borderRadius: KOSE.tam, border: "none", cursor: "pointer",
                  background: RENK.hata.zemin, color: RENK.hata.metin, fontWeight: 600,
                }}>İptal</button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
