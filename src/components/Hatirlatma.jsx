import { useState, useEffect, useMemo } from "react";
import {
  gecikmisIsler, hatirlatmaMetni, gecikmeSuresi,
  bugunGosterildiMi, bugunGosterildi,
} from "../lib/hatirlatma";
import { bolumeGit } from "../lib/bildirimHedef";
import { supabase } from "../supabase";
import { rozetBilgi } from "../lib/badges";
import { enYakinRozet, kalanMetni } from "../lib/rozetIlerleme";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";

// ── ÖĞRENCİYE SAKİN HATIRLATMA (bekleyen işler K.3) ─────────────
//
// Karar verilen ton: hedefe yönelik, motive edici, suçlamasız.
// "Üç görevini yapmadın" değil, "hedefine giden yolda şunlar seni
// bekliyor". Metin kararları lib/hatirlatma.js içinde ve orada
// sınanıyor.
//
// ── GÖRÜNÜRLÜK KARARI NEDEN BÖYLE KURULDU ───────────────────────
// `izinli` MOUNT'ta bir kez okunuyor (useState'in tembel başlangıcı).
// Her çizimde localStorage'a bakılsaydı, pencere açılır açılmaz
// damga yazılacağı için bir sonraki çizimde kendi kendini kapatırdı.
//
// Damga pencere GERÇEKTEN göründüğünde yazılıyor, mount'ta değil:
// bugün hiç gecikmiş işi olmayan öğrencinin günü "gösterildi" diye
// harcanmasın — işi akşam gecikirse hatırlatma yine çıkabilsin.
//
// ── NEDEN HER AÇILIŞTA DEĞİL ────────────────────────────────────
// Üç kural: yalnız son tarihi geçmiş iş varsa, günde en fazla bir
// kez, "Sonra" denince o gün bir daha yok. Her açılışta çıkan uyarı
// kapatılmayı öğretir ve üçüncü günden sonra okunmaz.

const EN_FAZLA_SATIR = 3;

export default function Hatirlatma({ studentId, gorevler = [], profil, color: c }) {
  const [izinli] = useState(() => !bugunGosterildiMi());
  const [kapatildi, setKapatildi] = useState(false);
  const [yakin, setYakin] = useState(null);

  const gecikmis = useMemo(() => gecikmisIsler(gorevler), [gorevler]);
  const gorunur = izinli && !kapatildi && gecikmis.length > 0;

  useEffect(() => {
    if (gorunur) bugunGosterildi();
  }, [gorunur]);

  // ── SIRADAKİ ROZET, YALNIZ PENCERE AÇILACAKSA ─────────────────
  // Sorgu `gorunur` olunca atılıyor, panel her açıldığında değil:
  // pencere nadiren çıkıyor ve bu veri yalnız onun içinde
  // kullanılıyor. Hatırlatmayı AÇTIRMIYOR, yalnız açıldıysa
  // zenginleştiriyor — rozet teşviki, günde bir kez önü kesilecek
  // kadar acil bir şey değil.
  useEffect(() => {
    if (!gorunur || !studentId) return;
    let iptal = false;
    (async () => {
      const { data, error } = await supabase.rpc("rozet_ilerlemesi", { p_user: studentId });
      if (iptal) return;
      // Göç çalışmadıysa uç yok; satır hiç çıkmıyor, pencere çalışmaya devam ediyor.
      if (error) { console.warn("[Hatırlatma rozet]", error.message); return; }
      setYakin(enYakinRozet((data ?? []).filter(x => !x.kazanildi)));
    })();
    return () => { iptal = true; };
  }, [gorunur, studentId]);

  if (!gorunur) return null;

  const kapat = () => setKapatildi(true);
  const goster = () => { setKapatildi(true); bolumeGit("bolum-ders"); };

  return (
    <div
      onClick={kapat}
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.42)", zIndex: 1000,
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "24px 16px", overflowY: "auto",
      }}
    >
      <div onClick={(e) => e.stopPropagation()} style={{
        background: RENK.kart, borderRadius: 20, padding: "24px 24px 20px",
        width: "100%", maxWidth: 420, border: `1px solid ${RENK.cizgi}`,
        boxShadow: "0 10px 40px rgba(0,0,0,0.14)",
      }}>
        <div style={{ fontSize: 30, marginBottom: 10 }} aria-hidden="true">🎯</div>

        <h3 style={{
          fontSize: 19, fontWeight: 700, color: RENK.metinBaslik,
          margin: "0 0 6px", lineHeight: 1.3,
        }}>
          Hedefine giden yolda
        </h3>

        <p style={{
          fontSize: YAZI.vurgu, color: RENK.metinIkincil,
          lineHeight: 1.6, margin: "0 0 16px",
        }}>
          {hatirlatmaMetni(gecikmis.length, profil)}
        </p>

        {/* En fazla üç satır: liste uzadıkça hatırlatma bir "borç
            dökümü"ne dönüşüyor ve istenen tonun tersine geçiyor. */}
        <div style={{ display: "grid", gap: BOSLUK.s, marginBottom: BOSLUK.l }}>
          {gecikmis.slice(0, EN_FAZLA_SATIR).map((g) => (
            <div key={g.id} style={{
              display: "flex", alignItems: "baseline", gap: BOSLUK.s,
              padding: "10px 12px", borderRadius: KOSE.m,
              background: c.light,
            }}>
              <span style={{
                fontSize: YAZI.govde, fontWeight: 600, color: c.text,
                minWidth: 0, overflow: "hidden", textOverflow: "ellipsis",
                whiteSpace: "nowrap", flex: 1,
              }}>{g.title || "Görev"}</span>
              <span style={{
                fontSize: YAZI.kucuk, color: c.mid, flexShrink: 0,
              }}>{gecikmeSuresi(g.due_date)}</span>
            </div>
          ))}
          {gecikmis.length > EN_FAZLA_SATIR && (
            <div style={{
              fontSize: YAZI.ikincil, color: RENK.metinSoluk, paddingLeft: 2,
            }}>
              ve {gecikmis.length - EN_FAZLA_SATIR} tane daha
            </div>
          )}
        </div>

        {/* Teşvik satırı: ceza değil hedef gösteriyor. Ton kararı
            "motive edici" diyordu; gecikmeyi söyleyip bırakmak
            yalnız yarısı. */}
        {yakin && (
          <div style={{
            display: "flex", alignItems: "center", gap: BOSLUK.s,
            padding: "9px 12px", borderRadius: KOSE.m,
            background: RENK.yuzey, border: `1px solid ${RENK.cizgi}`,
            marginBottom: BOSLUK.l, marginTop: -BOSLUK.s,
          }}>
            <span style={{ fontSize: 15, flexShrink: 0 }} aria-hidden="true">
              {rozetBilgi(yakin.kod).emoji}
            </span>
            <span style={{ fontSize: YAZI.ikincil, color: RENK.metinIkincil, lineHeight: 1.45 }}>
              <b style={{ color: c.text }}>{rozetBilgi(yakin.kod).ad}</b> rozeti için{" "}
              {kalanMetni(yakin)}
            </span>
          </div>
        )}

        <div style={{ display: "flex", gap: BOSLUK.s }}>
          <button onClick={goster} style={{
            flex: 1, padding: "12px 0", borderRadius: KOSE.l, border: "none",
            background: c.bg, color: "#fff",
            fontSize: YAZI.vurgu, fontWeight: 700, fontFamily: "inherit",
            cursor: "pointer",
          }}>
            Hadi başlayalım
          </button>
          <button onClick={kapat} style={{
            padding: "12px 18px", borderRadius: KOSE.l,
            border: `1.5px solid ${RENK.cizgi}`, background: RENK.kart,
            color: RENK.metinSoluk,
            fontSize: YAZI.govde, fontWeight: 600, fontFamily: "inherit",
            cursor: "pointer",
          }}>
            Sonra
          </button>
        </div>
      </div>
    </div>
  );
}
