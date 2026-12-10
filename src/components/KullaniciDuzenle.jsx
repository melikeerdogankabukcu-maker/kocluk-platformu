import { useState, useEffect } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";

// Admin: kullanıcı bilgilerini düzenleme.
//
// Rol, onay ve kurum zaten satırın kendisinden değiştirilebiliyor;
// burada onlar YOK. Buradakiler o satıra sığmayan alanlar: ad,
// e-posta ve öğrenci profili.
//
// ── E-POSTA NEDEN UYARILI ───────────────────────────────────────
// Giriş adresini değiştirmek kişinin bir daha giremeyeceği anlamına
// gelebilir; sunucu üç yeri (auth.users, auth.identities,
// public.users) birlikte yazıyor ama kullanıcıya haber vermek yine
// de gerekiyor — adresin değiştiğini bilmeyen kişi giriş
// yapamadığında sebebini bulamaz. Sunucu ayrıca kişiye bildirim
// gönderiyor (kullanici_duzenleme_migration.sql).

const PROFIL_ALANLARI = [
  ["sinif",         "Sınıf",          "12"],
  ["okul",          "Okul",           "Atatürk Lisesi"],
  ["telefon",       "Telefon",        "05551112233"],
  ["veli_adi",      "Veli adı",       "Fatma Yılmaz"],
  ["veli_telefonu", "Veli telefonu",  "05554445566"],
  ["veli_epostasi", "Veli e-postası", "fatma@ornek.com"],
];

export default function KullaniciDuzenle({ kisi, color: c, onKapat, onKaydedildi }) {
  const ogrenci = kisi.role === "student";

  const [ad, setAd] = useState(kisi.full_name ?? "");
  const [eposta, setEposta] = useState(kisi.email ?? "");
  // null = yüklenmeyi bekliyor. Öğrenci olmayanda hiç yüklenmeyeceği
  // için baştan boş: etkinin gövdesinde setState çağırmak cascading
  // render demekti (react-hooks/set-state-in-effect).
  const [profil, setProfil] = useState(() => (ogrenci ? null : {}));
  const [islemde, setIslemde] = useState(false);
  const [hata, setHata] = useState(null);

  useEffect(() => {
    let iptal = false;
    if (!ogrenci) return;
    (async () => {
      // Mevcut değerler ÖNCE okunuyor: kutuyu boş açıp kaydetmek
      // alanları silerdi.
      const { veri } = await calistir(
        supabase.rpc("yonetim_ogrenci_profili", { p_kisi: kisi.id }),
        "Ogrenci profili", { sessiz: true });
      if (!iptal) setProfil(veri ?? {});
    })();
    return () => { iptal = true; };
  }, [kisi.id, ogrenci]);

  const epostaDegisti = eposta.trim().toLowerCase() !== (kisi.email ?? "").trim().toLowerCase();

  const kaydet = async () => {
    if (!ad.trim()) { setHata("Ad boş olamaz."); return; }
    if (epostaDegisti && !window.confirm(
      `${kisi.full_name} kişisinin giriş adresi değiştirilsin mi?\n\n` +
      `${kisi.email}\n→ ${eposta.trim()}\n\n` +
      `Bundan sonra YENİ adresle giriş yapacak. Şifresi değişmiyor. ` +
      `Kendisine bildirim gönderilecek.`
    )) return;

    setIslemde(true);
    setHata(null);
    const { veri, hata: h } = await calistir(
      supabase.rpc("kullanici_duzenle", {
        p_kisi: kisi.id,
        p_ad: ad.trim(),
        p_eposta: epostaDegisti ? eposta.trim() : null,
        p_profil: ogrenci ? (profil ?? {}) : null,
      }),
      "Kullanici duzenleme", { sessiz: true });
    setIslemde(false);
    if (h) { setHata(h.message ?? "Kaydedilemedi."); return; }
    onKaydedildi?.(veri);
  };

  const girdi = {
    width: "100%", padding: "6px 9px", borderRadius: KOSE.s, boxSizing: "border-box",
    border: `1.5px solid ${RENK.cizgi}`, fontSize: YAZI.kucuk, fontFamily: "inherit",
  };
  const etiket = { fontSize: YAZI.mikro, color: RENK.metinIkincil, display: "block" };

  return (
    <div style={{
      marginTop: 7, paddingTop: 7, borderTop: `1px dashed ${c.mid}`,
      display: "flex", flexDirection: "column", gap: BOSLUK.s,
    }}>
      <div style={{ display: "flex", gap: BOSLUK.s, flexWrap: "wrap" }}>
        <label style={{ ...etiket, flex: "1 1 160px" }}>
          <div style={{ marginBottom: 3 }}>Ad soyad</div>
          <input value={ad} onChange={e => setAd(e.target.value)} style={girdi} />
        </label>
        <label style={{ ...etiket, flex: "1 1 180px" }}>
          <div style={{ marginBottom: 3 }}>
            Giriş e-postası
            {epostaDegisti && (
              <b style={{ color: RENK.uyari.metin }}> · değişecek</b>
            )}
          </div>
          <input value={eposta} onChange={e => setEposta(e.target.value)}
            style={{ ...girdi, borderColor: epostaDegisti ? RENK.uyari.metin : RENK.cizgi }} />
        </label>
      </div>

      {ogrenci && (
        profil === null ? (
          <div style={{ fontSize: YAZI.mikro, color: RENK.metinCokSoluk }}>
            Profil yükleniyor...
          </div>
        ) : (
          <div style={{ display: "flex", gap: BOSLUK.s, flexWrap: "wrap" }}>
            {PROFIL_ALANLARI.map(([anahtar, baslik, ornek]) => (
              <label key={anahtar} style={{ ...etiket, flex: "1 1 120px" }}>
                <div style={{ marginBottom: 3 }}>{baslik}</div>
                <input
                  value={profil[anahtar] ?? ""}
                  placeholder={ornek}
                  onChange={e => setProfil(p => ({ ...p, [anahtar]: e.target.value }))}
                  style={girdi} />
              </label>
            ))}
          </div>
        )
      )}

      {hata && (
        <div style={{
          background: RENK.hata.zemin, color: RENK.hata.metin, fontSize: 11,
          padding: "6px 9px", borderRadius: KOSE.s, lineHeight: 1.5,
        }}>{hata}</div>
      )}

      <div style={{ display: "flex", gap: BOSLUK.s }}>
        <button onClick={kaydet} disabled={islemde} style={{
          padding: "6px 14px", borderRadius: KOSE.tam, border: "none",
          background: c.bg, color: "#fff", fontSize: YAZI.mikro,
          fontWeight: 700, cursor: "pointer",
        }}>{islemde ? "Kaydediliyor..." : "Kaydet"}</button>
        <button onClick={onKapat} style={{
          padding: "6px 14px", borderRadius: KOSE.tam, cursor: "pointer",
          border: `1.5px solid ${RENK.cizgi}`, background: "#fff",
          fontSize: YAZI.mikro, color: RENK.metinIkincil,
        }}>Vazgeç</button>
      </div>
    </div>
  );
}
