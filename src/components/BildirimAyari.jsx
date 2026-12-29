import { useState, useEffect } from "react";
import { MARKA } from "../lib/marka";
import { pushDurumu, pushAc, pushKapat } from "../lib/push";
import AnaEkranaEkle from "./AnaEkranaEkle";

// ── TELEFON BİLDİRİMİ ANAHTARI ──────────────────────────────────
//
// Bildirim zilinin açılır panelinin altına giriyor.
//
// ── NEDEN PROFİL SAYFASI DEĞİL ─────────────────────────────────
// Bildirim ayarını arayan kullanıcı zile basıyor; ayar da orada
// duruyor. Profil sayfasına konsaydı üç panelde (öğrenci, koç, veli)
// ayrı ayrı eklenmesi gerekirdi — zil zaten üçünde de aynı
// bileşenden geliyor.
//
// ── ÇALIŞMADIĞI DURUMDA ÇİZİLMİYOR ─────────────────────────────
// VAPID anahtarı tanımsızsa ya da tarayıcı push desteklemiyorsa
// hiçbir şey görünmüyor. Basılınca bir şey olmayan düğme, kullanıcıya
// "uygulama bozuk" dedirtiyor.

const SEBEP_METNI = {
  engelli: "Bildirim izni bu cihazda reddedilmiş. Tarayıcı ayarlarından açabilirsiniz.",
  iptal: "İzin verilmedi.",
  "goc-calismamis": "Bildirim altyapısı bu sunucuda henüz kurulmamış.",
  kaydedilemedi: "Kaydedilemedi, tekrar deneyin.",
  "abonelik-acilamadi": "Tarayıcı aboneliği açamadı, tekrar deneyin.",
  "anahtar-okunamadi": "Tarayıcı abonelik anahtarını vermedi.",
  "anahtar-yok": "Bildirim altyapısı kapalı.",
};

export default function BildirimAyari() {
  const [durum, setDurum] = useState(null);     // null = henüz okunmadı
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  const [kurulumAcik, setKurulumAcik] = useState(false);

  useEffect(() => {
    let gecerli = true;
    pushDurumu().then((d) => { if (gecerli) setDurum(d); });
    return () => { gecerli = false; };
  }, []);

  if (durum === null || durum === "anahtar-yok" || durum === "desteklenmiyor") return null;

  const cerceve = {
    padding: "10px 14px", borderTop: "1px solid #f0ede8", background: "#fcfbf9",
  };
  const baslikStili = { fontSize: 12, fontWeight: 700, color: "#444" };
  const aciklamaStili = { fontSize: 11, color: "#888", marginTop: 3, lineHeight: 1.4 };

  const dugme = (yazi, islev, birincil) => (
    <button onClick={islev} disabled={mesgul} style={{
      fontSize: 11, fontWeight: 700, cursor: mesgul ? "default" : "pointer",
      padding: "5px 10px", borderRadius: 9, flexShrink: 0,
      border: birincil ? "none" : `1.2px solid ${MARKA.zemin}44`,
      background: birincil ? MARKA.zemin : "transparent",
      color: birincil ? "#fff" : MARKA.zemin,
      opacity: mesgul ? 0.6 : 1,
    }}>{mesgul ? "…" : yazi}</button>
  );

  const ac = async () => {
    setMesgul(true); setHata("");
    const sonuc = await pushAc();
    setMesgul(false);
    if (sonuc.tamam) setDurum("acik");
    else { setHata(SEBEP_METNI[sonuc.sebep] ?? "Açılamadı."); if (sonuc.sebep === "engelli") setDurum("engelli"); }
  };

  const kapat = async () => {
    setMesgul(true); setHata("");
    const sonuc = await pushKapat();
    setMesgul(false);
    if (sonuc.tamam) setDurum("kapali");
    else setHata("Kapatılamadı, tekrar deneyin.");
  };

  // ── iPhone: ÖNCE ANA EKRANA EKLEME ───────────────────────────
  // iOS'ta izin kutusu yalnız ana ekrana eklenmiş uygulamada
  // açılıyor. Safari sekmesinde "aç" düğmesi göstermek, basınca
  // hiçbir şey olmaması demekti.
  if (durum === "kurulum-gerekli") {
    return (
      <div style={cerceve}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={baslikStili}>Telefon bildirimleri</div>
            <div style={aciklamaStili}>
              iPhone'da bildirim için uygulamanın ana ekrana eklenmiş olması gerekiyor.
            </div>
          </div>
          {!kurulumAcik && dugme("Nasıl?", () => setKurulumAcik(true), true)}
        </div>
        {kurulumAcik && (
          <div style={{ marginTop: 10 }}>
            <AnaEkranaEkle zorla onKapat={() => setKurulumAcik(false)} />
          </div>
        )}
      </div>
    );
  }

  if (durum === "engelli") {
    return (
      <div style={cerceve}>
        <div style={baslikStili}>Telefon bildirimleri</div>
        <div style={aciklamaStili}>{SEBEP_METNI.engelli}</div>
      </div>
    );
  }

  return (
    <div style={cerceve}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={baslikStili}>Telefon bildirimleri</div>
          <div style={aciklamaStili}>
            {durum === "acik"
              ? "Bu cihazın kilit ekranına düşüyor."
              : "Uygulama kapalıyken de haberin olsun."}
          </div>
        </div>
        {durum === "acik" ? dugme("Kapat", kapat, false) : dugme("Aç", ac, true)}
      </div>
      {hata && (
        <div style={{ fontSize: 11, color: "#C0392B", marginTop: 6, lineHeight: 1.4 }}>{hata}</div>
      )}
    </div>
  );
}
