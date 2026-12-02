import { useState, useEffect } from "react";
import { RENK, BOSLUK, KOSE, YAZI, IKI_BLOK_ESIGI } from "../lib/tasarim";

// Panel sayfaları arasında gezinme.
//
// ── GENİŞTE ÜSTTE, DARDA ALTTA ──────────────────────────────────
// Telefonda başparmak ekranın altına yetişiyor, üstüne yetişmiyor;
// uygulama gibi davranan her şey şeridi alta koyuyor. Geniş ekranda
// alt şerit tuhaf duruyor ve dikey yeri boşa harcıyor — orada üstte.
//
// ── DAR EKRANDA SAYFANIN ALTINA BOŞLUK GEREKİYOR ────────────────
// Şerit sabit (fixed) konumlandığı için akıştan çıkıyor; altına boşluk
// bırakılmazsa son kartın bir kısmını örtüyor. Boşluğu bu bileşen
// değil çağıran bırakıyor (ALT_SERIT_YUKSEKLIGI).
export const ALT_SERIT_YUKSEKLIGI = 58;

export default function SayfaGezinme({ sayfalar, secili, onSec, color: c }) {
  const [genis, setGenis] = useState(
    typeof window !== "undefined" && window.innerWidth >= IKI_BLOK_ESIGI
  );

  useEffect(() => {
    const olc = () => setGenis(window.innerWidth >= IKI_BLOK_ESIGI);
    window.addEventListener("resize", olc);
    return () => window.removeEventListener("resize", olc);
  }, []);

  if (!sayfalar?.length || sayfalar.length < 2) return null;

  if (genis) {
    return (
      <nav style={{
        display: "flex", gap: BOSLUK.xs, flexWrap: "wrap",
        maxWidth: 1440, margin: "0 auto",
        padding: `0 ${BOSLUK.xl}px ${BOSLUK.m}px`,
      }}>
        {sayfalar.map(s => {
          const aktif = s.id === secili;
          return (
            <button key={s.id} onClick={() => onSec(s.id)}
              aria-current={aktif ? "page" : undefined}
              style={{
                display: "flex", alignItems: "center", gap: BOSLUK.xs,
                padding: `${BOSLUK.s}px ${BOSLUK.l}px`,
                borderRadius: KOSE.tam, border: "none", cursor: "pointer",
                background: aktif ? c.light : "transparent",
                color: aktif ? c.text : RENK.metinSoluk,
                fontSize: YAZI.ikincil, fontWeight: aktif ? 700 : 500,
                fontFamily: "inherit",
              }}>
              <span aria-hidden="true">{s.simge}</span>{s.ad}
            </button>
          );
        })}
      </nav>
    );
  }

  return (
    <nav style={{
      position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40,
      height: ALT_SERIT_YUKSEKLIGI,
      display: "flex",
      background: RENK.kart,
      borderTop: `1px solid ${RENK.cizgi}`,
      // Çentikli telefonlarda alt çubuğun üstüne binmesin.
      paddingBottom: "env(safe-area-inset-bottom, 0px)",
      boxSizing: "content-box",
    }}>
      {sayfalar.map(s => {
        const aktif = s.id === secili;
        return (
          <button key={s.id} onClick={() => onSec(s.id)}
            aria-current={aktif ? "page" : undefined}
            style={{
              flex: 1, minWidth: 0,
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center", gap: 2,
              border: "none", background: "transparent", cursor: "pointer",
              padding: 0, fontFamily: "inherit",
              color: aktif ? c.text : RENK.metinSoluk,
            }}>
            <span aria-hidden="true" style={{ fontSize: 18, lineHeight: 1 }}>{s.simge}</span>
            <span style={{
              fontSize: YAZI.mikro, fontWeight: aktif ? 700 : 500,
              whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
              maxWidth: "100%",
            }}>{s.ad}</span>
          </button>
        );
      })}
    </nav>
  );
}
