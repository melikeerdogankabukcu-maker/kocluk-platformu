import { useState, useEffect } from "react";
import { supabase } from "../supabase";
import { rozetBilgi, tumRozetler } from "../lib/badges";
import { kalanMetni, kalanMiktar, enYakinRozet, ilerlemeHaritasi } from "../lib/rozetIlerleme";
import RozetSimgesi from "./RozetSimgesi";
import Card from "./Card";
import { SIMGE } from "../lib/tasarim";
import SectionTitle from "./SectionTitle";

// Kazanılan rozetler. Kazanılmayanlar da soluk gösterilir ki hedef görünsün.
// Rozetler veritabanında otomatik veriliyor; burası salt gösterim.
export default function Rozetler({ studentId, color: c, baslik = "Rozetlerim" }) {
  const [kazanilan, setKazanilan] = useState([]);
  const [etkin, setEtkin] = useState(true);
  const [hepsiniGoster, setHepsiniGoster] = useState(false);
  // İlerleme AYRI tutuluyor: göç çalıştırılmadıysa RPC yok ve boş
  // kalıyor. Rozet kartı o durumda eskisi gibi çalışmaya devam
  // ediyor, yalnız "ne kadar kaldı" yazmıyor — yeni bir uç, çalışan
  // bir kartı karartmamalı.
  const [ilerleme, setIlerleme] = useState([]);

  useEffect(() => {
    if (!studentId) return;
    let iptal = false;
    supabase.from("badges").select("rozet_kod, kazanildi_at")
      .eq("user_id", studentId)
      .order("kazanildi_at", { ascending: false })
      .then(({ data, error }) => {
        if (iptal) return;
        if (error) { setEtkin(false); return; }
        setKazanilan(data ?? []);
      });
    return () => { iptal = true; };
  }, [studentId]);

  useEffect(() => {
    if (!studentId) return;
    let iptal = false;
    supabase.rpc("rozet_ilerlemesi", { p_user: studentId })
      .then(({ data, error }) => {
        if (iptal) return;
        // Sessiz: göç çalışmadıysa 404 geliyor ve bu bir arıza değil.
        if (error) { console.warn("[Rozet ilerlemesi]", error.message); return; }
        setIlerleme(data ?? []);
      });
    return () => { iptal = true; };
  }, [studentId]);

  if (!etkin) return null;   // tablo yoksa kartı hiç gösterme

  const kazanilanKodlar = new Set(kazanilan.map(r => r.rozet_kod));
  const tumu = tumRozetler();
  const harita = ilerlemeHaritasi(ilerleme);

  // Kilitliler EŞİĞE YAKINLIĞA göre sıralanıyor. Alfabetik ya da
  // tanım sırası, ulaşılması imkânsız bir rozeti başa koyabiliyordu;
  // öğrencinin önce göreceği şey bir adım ötesindeki olmalı.
  // İlerlemesi bilinmeyen (durum rozetleri, göç çalışmamışsa hepsi)
  // sona gidiyor.
  const uzaklik = (kod) => {
    const sat = harita[kod];
    return sat ? kalanMiktar(sat) : Number.POSITIVE_INFINITY;
  };
  const kilitli = tumu
    .filter(r => !kazanilanKodlar.has(r.kod))
    .sort((a, b) => uzaklik(a.kod) - uzaklik(b.kod));

  // Kazanılmamışlar arasında eşiğe en yakın olan; yalnız öğrencinin
  // kendi kartında bir teşvik satırı olarak çıkıyor.
  const yakin = enYakinRozet(ilerleme.filter(x => !kazanilanKodlar.has(x.kod)));

  const kutu = (kod, kazanildiMi, tarih) => {
    const r = rozetBilgi(kod);
    const kalan = kazanildiMi ? null : kalanMetni(harita[kod]);
    return (
      <div key={kod} title={r.aciklama} style={{
        display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
        padding: "10px 6px", borderRadius: 12, minWidth: 78, flex: "1 1 78px",
        background: kazanildiMi ? c.light : "#fafaf8",
        border: `1px solid ${kazanildiMi ? c.mid + "44" : "#f0ede8"}`,
      }}>
        {/* Emoji değil çizilmiş madalyon: emoji her işletim
            sisteminde başka çiziliyor ve kilitli hâli yalnız
            soluklukla anlatılıyordu. Biçim de söylüyor artık —
            kesikli halka "henüz açılmadı", kurdele "verildi". */}
        <RozetSimgesi kod={kod} kazanildi={kazanildiMi} boyut={40} />
        <span style={{
          fontSize: 10.5, fontWeight: 700, textAlign: "center", lineHeight: 1.25,
          color: kazanildiMi ? c.text : "#8A8178",
        }}>{r.ad}</span>
        {/* "3 görev daha" — eşik ve sayım sunucudan geliyor
            (rozet_kurallari + rozet_ilerlemesi), burada yalnız
            cümleye dökülüyor. */}
        {kalan && (
          <span style={{ fontSize: 8.5, fontWeight: 700, color: c.mid }}>{kalan}</span>
        )}
        {kazanildiMi && tarih && (
          <span style={{ fontSize: 8.5, color: "#aaa" }}>
            {new Date(tarih).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}
          </span>
        )}
      </div>
    );
  };

  return (
    <Card id="bolum-rozet">
      <SectionTitle simge={SIMGE.basari} title={`${baslik} (${kazanilan.length}/${tumu.length})`} color={c.mid} />

      {kazanilan.length === 0 ? (
        <div style={{ fontSize: 12.5, color: "#aaa", textAlign: "center", padding: "6px 0 12px" }}>
          Henüz rozet yok — görev tamamladıkça, test çözdükçe kazanmaya başlayacaksın
        </div>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {kazanilan.map(r => kutu(r.rozet_kod, true, r.kazanildi_at))}
        </div>
      )}

      {/* ── SIRADAKİ ROZET ──────────────────────────────────────
          İstenen "bu rozet için şunları tamamla" cümlesi. Kartın
          içinde duruyor, pencere olarak ÖNE ÇIKMIYOR: rozet teşviki
          günde bir kez önü kesilecek kadar acil bir şey değil, ve
          hatırlatma penceresi zaten gecikmiş işler için ayrılmış
          (bkz. lib/hatirlatma.js). */}
      {yakin && (
        <div style={{
          display: "flex", alignItems: "center", gap: 10,
          marginTop: 10, padding: "10px 12px", borderRadius: 12,
          background: c.light, border: `1px solid ${c.mid}22`,
        }}>
          <RozetSimgesi kod={yakin.kod} kazanildi={false} boyut={34} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: 0.4, color: c.text, opacity: 0.75 }}>
              SIRADAKİ ROZET
            </div>
            <div style={{ fontSize: 12.5, color: "#444", lineHeight: 1.45 }}>
              <b style={{ color: c.text }}>{rozetBilgi(yakin.kod).ad}</b>
              {" · "}{kalanMetni(yakin)}
            </div>
          </div>
        </div>
      )}

      {kilitli.length > 0 && (
        <>
          <button onClick={() => setHepsiniGoster(v => !v)} style={{
            marginTop: 10, fontSize: 11, fontWeight: 600, cursor: "pointer",
            background: "none", border: "none", padding: 0, color: "#888",
          }}>
            {hepsiniGoster ? "▾" : "▸"} Kazanılmayı bekleyen {kilitli.length} rozet
          </button>
          {hepsiniGoster && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
              {kilitli.map(r => kutu(r.kod, false))}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
