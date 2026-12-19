import { useState } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { AVATAR_TURLERI } from "../lib/gamification";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";

// ── BİR KERELİK AVATAR SEÇİMİ (bekleyen işler K.4d) ─────────────
//
// Canlı avatar, öğrencinin daha önce seçtiği sabit simgenin YERİNE
// geçiyor (kullanıcının kararı). Bugün simge seçmiş öğrenciler var
// ve seçimleri kayboluyor; geçiş kararı da kullanıcının: **herkese
// bir kez yeniden seçtir.**
//
// Alternatif, mevcut simgeyi canlı avatarın türüne çevirmekti; o da
// seçenek sayısı kadar aşama seti gerektirirdi.
//
// ── ÜÇ ŞART ─────────────────────────────────────────────────────
// 1. Seçim yapılana kadar ESKİ simge duruyor — öğrenci panele girip
//    avatarını kaybolmuş bulmamalı. (Çağıran taraf sağlıyor: bu
//    pencere panelin ÜSTÜNDE açılıyor, panel çizilmeye devam
//    ediyor.)
// 2. Bir kez isteniyor, her açılışta değil.
// 3. Yapılıp yapılmadığı KULLANICI KAYDINDA tutuluyor
//    (`student_profiles.avatar_secildi_at`). localStorage yetmez:
//    öğrenci okuldaki bilgisayardan girince ekran yine karşısına
//    çıkardı.
//
// ── KAPATILABİLİR ───────────────────────────────────────────────
// "Sonra seçerim" var ve damgayı ATMIYOR: seçim zorunlu değil, bir
// sonraki girişte yine sorulacak. Panelin önünü kesip tek çıkışı
// seçim yapmak olsaydı, acelesi olan öğrenci rastgele birini seçip
// geçerdi — tam da istemediğimiz şey.

export default function AvatarSecimi({ studentId, mevcut = "agac", color: c, onBitti, onSonra }) {
  const [secili, setSecili] = useState(mevcut);
  const [kaydediliyor, setKaydediliyor] = useState(false);

  const kaydet = async () => {
    setKaydediliyor(true);
    const { hata } = await calistir(
      supabase.from("student_profiles").upsert({
        id: studentId,
        avatar_tur: secili,
        avatar_secildi_at: new Date().toISOString(),
      }),
      "Avatar seçimi"
    );
    setKaydediliyor(false);
    if (!hata) onBitti?.(secili);
  };

  const turler = Object.entries(AVATAR_TURLERI);

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 1100,
      display: "flex", alignItems: "flex-start", justifyContent: "center",
      padding: "24px 16px", overflowY: "auto",
    }}>
      <div style={{
        background: RENK.kart, borderRadius: 20, padding: "24px 22px 20px",
        width: "100%", maxWidth: 520, border: `1px solid ${RENK.cizgi}`,
      }}>
        <h3 style={{
          fontSize: 19, fontWeight: 700, color: RENK.metinBaslik,
          margin: "0 0 6px", lineHeight: 1.3,
        }}>
          Avatarını seç
        </h3>
        <p style={{
          fontSize: YAZI.govde, color: RENK.metinIkincil,
          lineHeight: 1.6, margin: "0 0 18px",
        }}>
          Artık avatarın <b style={{ color: c.text }}>seninle büyüyor</b>.
          Çalıştıkça seviye atlıyor ve bir sonraki hâline dönüşüyor.
          Hangisiyle başlamak istersin?
        </p>

        <div style={{ display: "grid", gap: BOSLUK.s, marginBottom: BOSLUK.l }}>
          {turler.map(([kod, t]) => {
            const seciliMi = secili === kod;
            return (
              <button
                key={kod}
                onClick={() => setSecili(kod)}
                style={{
                  display: "block", width: "100%", textAlign: "left",
                  padding: "12px 14px", borderRadius: KOSE.m, cursor: "pointer",
                  fontFamily: "inherit",
                  background: seciliMi ? c.light : RENK.yuzey,
                  border: `2px solid ${seciliMi ? c.bg : RENK.cizgi}`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: BOSLUK.s, marginBottom: 6 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, color: RENK.metinBaslik }}>
                    {t.ad}
                  </span>
                  <span style={{ fontSize: YAZI.ikincil, color: RENK.metinSoluk }}>
                    {t.aciklama}
                  </span>
                </div>
                {/* Altı aşamanın tamamı görünüyor: öğrenci neyi
                    büyüteceğini seçiyor, ilk hâlini değil. */}
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {t.asamalar.map((a, i) => (
                    <span key={i} style={{
                      fontSize: 19, lineHeight: 1,
                      opacity: i === 0 ? 1 : 0.45,
                    }} title={a.ad}>{a.emoji}</span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: BOSLUK.s }}>
          <button onClick={kaydet} disabled={kaydediliyor} style={{
            flex: 1, padding: "12px 0", borderRadius: KOSE.l, border: "none",
            background: c.bg, color: "#fff", fontFamily: "inherit",
            fontSize: YAZI.vurgu, fontWeight: 700,
            cursor: kaydediliyor ? "default" : "pointer",
            opacity: kaydediliyor ? 0.6 : 1,
          }}>
            {kaydediliyor ? "Kaydediliyor..." : "Bunu seçiyorum"}
          </button>
          <button onClick={onSonra} style={{
            padding: "12px 16px", borderRadius: KOSE.l,
            border: `1.5px solid ${RENK.cizgi}`, background: RENK.kart,
            color: RENK.metinSoluk, fontFamily: "inherit",
            fontSize: YAZI.govde, fontWeight: 600, cursor: "pointer",
          }}>
            Sonra seçerim
          </button>
        </div>
      </div>
    </div>
  );
}
