import { useState } from "react";
import { supabase } from "../supabase";

// Hesap silme — Apple (5.1.1(v)) ve Google Play, hesap açılabilen her
// uygulamada silmenin de UYGULAMA İÇİNDEN yapılabilmesini zorunlu tutuyor.
// Yönetici panelinden silme bu şartı karşılamıyor.
//
// Akış bilerek iki kademeli: önce bölüm açılıyor, sonra kullanıcı SİL
// yazıyor. Tek tıkla geri alınamaz bir işlem yaptırmamak için.
//
// Silmeyi public.hesabimi_sil() yapıyor (hesap_silme_migration.sql).
// İstemci auth.users'a yazamaz; fonksiyon SECURITY DEFINER ve yalnızca
// auth.uid() satırını siliyor.
export default function HesabiSil() {
  const [acik, setAcik] = useState(false);
  const [onayMetni, setOnayMetni] = useState("");
  const [calisiyor, setCalisiyor] = useState(false);
  const [hata, setHata] = useState("");

  const onayli = onayMetni.trim().toUpperCase() === "SİL" ||
                 onayMetni.trim().toUpperCase() === "SIL";

  const sil = async () => {
    setCalisiyor(true);
    setHata("");
    const { error } = await supabase.rpc("hesabimi_sil");
    if (error) {
      // Fonksiyon yoksa migration çalıştırılmamış demektir; mesaj bunu
      // kullanıcıya teknik olmayan bir dille söylüyor.
      setHata(
        /function .* does not exist/i.test(error.message ?? "")
          ? "Silme işlemi şu an yapılamıyor. Lütfen destek ile iletişime geçin."
          : (error.message || "Hesap silinemedi. Lütfen tekrar deneyin.")
      );
      setCalisiyor(false);
      return;
    }
    // Satır gitti; elde kalan oturum artık geçersiz. signOut hata verse
    // bile sayfayı yeniliyoruz, yoksa kullanıcı silinmiş bir hesapla
    // açık ekranda kalır.
    try { await supabase.auth.signOut(); } catch { /* yoksay */ }
    window.location.replace("/");
  };

  return (
    // Kendi dış boşluğunu taşımıyor: bu kutu artık üç ayrı yerde
    // duruyor (öğrencinin profil modalı, koçun profil sekmesi, veli
    // panelinin altı) ve her biri kendi genişliğini veriyor. Sabit
    // bir maxWidth burada modalın içinde yanlış hizalanıyordu.
    <div style={{
      marginTop: 20,
      fontFamily: "'DM Sans', 'Helvetica Neue', Arial, sans-serif",
    }}>
      <div style={{
        border: "1px solid #F0DADA", background: "#FFFBFB",
        borderRadius: 14, padding: "18px 20px",
      }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: "#A32D2D", marginBottom: 6 }}>
          Hesabı sil
        </div>
        <p style={{ fontSize: 12.5, color: "#6b5a5a", lineHeight: 1.6, margin: "0 0 14px" }}>
          Hesabınız ve ona bağlı tüm veriler kalıcı olarak silinir: görevler,
          deneme sonuçları, çalışma programları, mesajlar, yüklediğiniz dosyalar
          ve bağlantılarınız. Bu işlem geri alınamaz.
        </p>

        {!acik ? (
          <button
            onClick={() => setAcik(true)}
            style={{
              padding: "8px 16px", borderRadius: 10, fontSize: 13, fontWeight: 600,
              border: "1.5px solid #D98A8A", background: "#fff", color: "#A32D2D",
              cursor: "pointer",
            }}
          >
            Hesabımı silmek istiyorum
          </button>
        ) : (
          <div>
            <label style={{
              fontSize: 12, fontWeight: 600, color: "#6b5a5a",
              display: "block", marginBottom: 6,
            }}>
              Onaylamak için kutuya <b>SİL</b> yazın
            </label>
            <input
              type="text"
              value={onayMetni}
              onChange={(e) => setOnayMetni(e.target.value)}
              placeholder="SİL"
              autoComplete="off"
              style={{
                width: "100%", maxWidth: 220, padding: "9px 13px", borderRadius: 10,
                fontSize: 14, border: "1.5px solid #E8D5D5", outline: "none",
                boxSizing: "border-box", marginBottom: 12,
              }}
            />

            {hata && (
              <div style={{
                background: "#FFF0F0", color: "#A32D2D", fontSize: 12,
                padding: "9px 13px", borderRadius: 10, marginBottom: 12, lineHeight: 1.5,
              }}>{hata}</div>
            )}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                onClick={sil}
                disabled={!onayli || calisiyor}
                style={{
                  padding: "9px 18px", borderRadius: 10, fontSize: 13, fontWeight: 700,
                  border: "none", background: onayli ? "#A32D2D" : "#E0D2D2",
                  color: "#fff", cursor: onayli && !calisiyor ? "pointer" : "not-allowed",
                  opacity: calisiyor ? 0.7 : 1,
                }}
              >
                {calisiyor ? "Siliniyor…" : "Hesabımı kalıcı olarak sil"}
              </button>
              <button
                onClick={() => { setAcik(false); setOnayMetni(""); setHata(""); }}
                disabled={calisiyor}
                style={{
                  padding: "9px 18px", borderRadius: 10, fontSize: 13, fontWeight: 600,
                  border: "1.5px solid #E8D5D5", background: "#fff", color: "#6b5a5a",
                  cursor: "pointer",
                }}
              >
                Vazgeç
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
