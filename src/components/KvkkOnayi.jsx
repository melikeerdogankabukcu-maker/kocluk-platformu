import { useState } from "react";
import { supabase } from "../supabase";
import { GIZLILIK_YOLU } from "../lib/gizlilik";

// KVKK onay kapısı — metni onaylamamış kullanıcı panele giremiyor.
//
// ── NEDEN KAPI, NEDEN UYARI DEĞİL ───────────────────────────────
// Kapatılabilir bir şerit, onayı "görmezden gelinebilir" yapar ve
// elde yine ispatlanabilir bir rıza kalmaz. Uygulama doğum tarihi,
// okul, veli iletişim bilgisi ve profil fotoğrafı topluyor;
// kullanıcıların çoğu da 18 yaş altı. Bu veriler onaysız işlenemez.
//
// ── ÇIKIŞ HER ZAMAN AÇIK ────────────────────────────────────────
// Rıza, reddedilebildiği sürece rızadır. Onaylamayan kullanıcı çıkış
// yapabiliyor; "kabul et ya da hesabın kilitli kalsın" demiyoruz,
// "kabul etmeden veri işlemeye devam etmiyoruz" diyoruz. Hesabını
// tamamen silmek isteyen için de yol var (profilindeki Hesabı sil).
export default function KvkkOnayi({ userName, onOnaylandi, onCikis }) {
  const [isaretli, setIsaretli] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  const [hata, setHata] = useState("");

  const onayla = async () => {
    setCalisiyor(true);
    setHata("");
    // Sürümü sunucu damgalıyor ve damgaladığını geri döndürüyor;
    // istemci kendi sabitini yazmıyor.
    const { data, error } = await supabase.rpc("kvkk_onayla");
    if (error) {
      setHata(
        /function .* does not exist/i.test(error.message ?? "")
          ? "Onay şu an kaydedilemiyor. Lütfen daha sonra tekrar deneyin."
          : (error.message || "Onay kaydedilemedi. Lütfen tekrar deneyin.")
      );
      setCalisiyor(false);
      return;
    }
    onOnaylandi(data);
  };

  return (
    <div style={{
      minHeight: "100vh", background: "#f7f4ef",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: 16, boxSizing: "border-box",
      fontFamily: "'DM Sans', 'Helvetica Neue', Arial, sans-serif",
    }}>
      <div style={{
        background: "#fff", borderRadius: 20, padding: "32px 28px",
        width: "100%", maxWidth: 440, border: "1px solid #f0ede8",
        boxShadow: "0 4px 24px rgba(0,0,0,0.06)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 22 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10, background: "#0F6E56",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontWeight: 700, fontSize: 18, color: "#fff",
          }}>M</div>
          <span style={{ fontWeight: 700, fontSize: 18, color: "#111" }}>MEKAPP</span>
        </div>

        <h2 style={{ fontSize: 19, fontWeight: 700, color: "#111", margin: "0 0 8px" }}>
          Gizlilik metnini onaylayın
        </h2>
        <p style={{ fontSize: 13, color: "#777", lineHeight: 1.65, margin: "0 0 18px" }}>
          Merhaba {userName}. Devam edebilmeniz için Gizlilik Politikası ve
          KVKK Aydınlatma Metni'ni onaylamanız gerekiyor. Metin, hangi
          bilgilerinizin neden tutulduğunu ve ne kadar süreyle saklandığını
          anlatıyor.
        </p>

        <a
          href={GIZLILIK_YOLU} target="_blank" rel="noopener noreferrer"
          style={{
            display: "block", textAlign: "center", padding: "10px 0",
            borderRadius: 12, border: "1.5px solid #0F6E56", color: "#0F6E56",
            fontSize: 13, fontWeight: 600, textDecoration: "none", marginBottom: 18,
          }}
        >
          Metni oku
        </a>

        <label style={{
          display: "flex", alignItems: "flex-start", gap: 9,
          marginBottom: 18, cursor: "pointer",
        }}>
          <input
            type="checkbox"
            checked={isaretli}
            onChange={(e) => setIsaretli(e.target.checked)}
            style={{ marginTop: 2, width: 16, height: 16, flexShrink: 0, cursor: "pointer" }}
          />
          <span style={{ fontSize: 12.5, color: "#666", lineHeight: 1.55 }}>
            Metni okudum, kişisel verilerimin burada açıklandığı şekilde
            işlenmesini kabul ediyorum.
            <span style={{ display: "block", marginTop: 4, color: "#888" }}>
              18 yaşından küçükseniz bu onayı veliniz ile birlikte verin.
            </span>
          </span>
        </label>

        {hata && (
          <div style={{
            background: "#FFF0F0", color: "#A32D2D", fontSize: 12,
            padding: "9px 13px", borderRadius: 10, marginBottom: 14, lineHeight: 1.5,
          }}>{hata}</div>
        )}

        <button
          onClick={onayla}
          disabled={!isaretli || calisiyor}
          style={{
            width: "100%", padding: "12px 0", borderRadius: 12, border: "none",
            background: isaretli ? "#0F6E56" : "#D8D3CC", color: "#fff",
            fontSize: 14, fontWeight: 700,
            cursor: isaretli && !calisiyor ? "pointer" : "not-allowed",
            opacity: calisiyor ? 0.7 : 1, marginBottom: 10,
          }}
        >
          {calisiyor ? "Kaydediliyor…" : "Onaylıyorum"}
        </button>

        <button
          onClick={onCikis}
          disabled={calisiyor}
          style={{
            width: "100%", padding: "10px 0", borderRadius: 12,
            border: "1.5px solid #f0ede8", background: "#fff", color: "#888",
            fontSize: 13, fontWeight: 600, cursor: "pointer",
          }}
        >
          Şimdi değil, çıkış yap
        </button>
      </div>
    </div>
  );
}
