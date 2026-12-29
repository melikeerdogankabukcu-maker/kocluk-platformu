import { useState } from "react";
import { useTercih } from "../lib/TercihContext";
import { COLORS } from "../lib/theme";
import { kurulumDurumu } from "../lib/cihaz";

// iPhone'da "ana ekrana ekle" yönlendirmesi.
//
// ── NEDEN GEREKLİ: SERVİS ÇALIŞANI iOS'TA SİLİNİYOR ─────────────
// 5 Kasım'da servis çalışanına "ağ düşerse önbellekteki uygulamayı
// ver" davranışı eklendi. Ama iOS Safari'de o önbellek kalıcı değil:
//
//   • siteye 7 gün girilmezse Safari bütün site verisini SİLİYOR
//     (servis çalışanı ve önbellek dâhil),
//   • bağlantı WhatsApp'ın kendi içindeki tarayıcıda açılırsa servis
//     çalışanı HİÇ çalışmıyor.
//
// Yani haftada bir açan bir öğrenci her seferinde "önbellek yok"
// durumunda olabiliyor ve bağlantı bir saniye koptuğunda yine
// tarayıcının ham hata sayfasını görüyor.
//
// Uygulama ana ekrana eklenince iOS bu veriyi silmiyor ve uygulama
// kendi penceresinde açılıyor — WhatsApp'tan geçmiyor. Önbellek
// kalıcı olunca 5 Kasım'daki düzeltme gerçekten işe yarıyor.
//
// ── NEDEN OTOMATİK DEĞİL ────────────────────────────────────────
// iOS'ta "kur" düğmesi YOK; Android'deki beforeinstallprompt iOS'ta
// bulunmuyor. Kullanıcının Paylaş menüsünden kendisi eklemesi
// gerekiyor, o yüzden tek yol anlatmak.
//
// ── UYGULAMA İÇİ TARAYICI AYRI ANLATILIYOR ──────────────────────
// Bağlantı WhatsApp'tan geliyorsa pencere WKWebView oluyor ve orada
// Paylaş menüsünde "Ana Ekrana Ekle" MADDESİ YOK. Eski sürüm bu
// durumu ayırmıyordu, yani kullanıcı olmayan bir maddeyi arıyordu.
// Artık önce Safari'ye yönlendiriliyor.
//
// ── ERTELİYOR, TAMAMEN SUSMUYOR ─────────────────────────────────
// Kapatınca 7 gün görünmüyor. Üç kez kapatılırsa bir daha
// çıkmıyor — ilk dokunuşta sonsuza kadar susmak, yönlendirmeyi
// okumadan kapatan kullanıcıyı kalıcı olarak kaybettiriyordu.
// Depolama kapalıysa kapatma yine çalışıyor, sadece sonraki
// açılışta tekrar görünüyor.

const ANAHTAR = "mekapp.anaekran";
const ESKI_ANAHTAR = "ustad.anaekran.kapatildi";
const ERTELEME_GUN = 7;
const BIKTIRMA_SINIRI = 3;

function durumOku() {
  try {
    // Eski sürümde kapatmış olanlar yeniden rahatsız edilmiyor.
    if (localStorage.getItem(ESKI_ANAHTAR) === "1") return { sayac: BIKTIRMA_SINIRI, sonra: 0 };
    const ham = localStorage.getItem(ANAHTAR);
    if (!ham) return { sayac: 0, sonra: 0 };
    const d = JSON.parse(ham);
    return { sayac: Number(d?.sayac) || 0, sonra: Number(d?.sonra) || 0 };
  } catch {
    return { sayac: 0, sonra: 0 };
  }
}

const gizliMi = (d) => d.sayac >= BIKTIRMA_SINIRI || Date.now() < d.sonra;

// iOS Paylaş simgesi: kutudan yukarı çıkan ok. Metinde "kutudan çıkan
// ok" diye tarif etmek yerine simgenin kendisi gösteriliyor; menüde
// aranan şey birebir bu.
function PaylasSimgesi({ boyut = 15 }) {
  return (
    <svg width={boyut} height={boyut} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true"
      style={{ verticalAlign: "-2px", flexShrink: 0 }}>
      <path d="M8 11H6v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9h-2" />
      <path d="M12 3v12" />
      <path d="M8.5 6.5 12 3l3.5 3.5" />
    </svg>
  );
}

// "Ana Ekrana Ekle" satırının yanındaki kare-artı simgesi.
function ArtiSimgesi({ boyut = 15 }) {
  return (
    <svg width={boyut} height={boyut} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true"
      style={{ verticalAlign: "-2px", flexShrink: 0 }}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
      <path d="M12 8.5v7M8.5 12h7" />
    </svg>
  );
}

// Her tarayıcı için adımlar. Paylaş simgesinin YERİ söylenmiyor:
// iPhone'da kullanıcı adres çubuğunu üste alabiliyor, iPad'de zaten
// üstte. "Alttaki simge" demek yarı kullanıcıda yanlış oluyordu.
function adimlar(durum) {
  const nerede = durum.ipad ? "üstteki araç çubuğunda" : "adres çubuğunda";
  switch (durum.tur) {
    case "chrome":
    case "edge":
      return [
        <>Adres çubuğunun yanındaki <b>•••</b> menüsünü aç</>,
        <><b>Ana Ekrana Ekle</b>'ye dokun <ArtiSimgesi /></>,
        <>Sağ üstteki <b>Ekle</b>'ye dokun</>,
      ];
    case "firefox":
      return [
        <>Sağ alttaki <b>•••</b> menüsünü aç</>,
        <><b>Ana Ekrana Ekle</b>'ye dokun <ArtiSimgesi /></>,
        <>Sağ üstteki <b>Ekle</b>'ye dokun</>,
      ];
    case "opera":
      return [
        <>Menüyü aç, <b>Ana Ekrana Ekle</b>'yi seç <ArtiSimgesi /></>,
        <>Sağ üstteki <b>Ekle</b>'ye dokun</>,
      ];
    default: // safari
      return [
        <>Safari'de {nerede} <PaylasSimgesi /> <b>Paylaş</b> simgesine dokun</>,
        <>Listeyi yukarı kaydır, <b>Ana Ekrana Ekle</b>'yi seç <ArtiSimgesi /></>,
        <>Sağ üstteki <b>Ekle</b>'ye dokun</>,
      ];
  }
}

// ── İKİ YERDEN ÇAĞRILIYOR ───────────────────────────────────────
// (1) App.jsx: kendiliğinden çıkan afiş. Erteleme/bıktırma sayacı
//     burada geçerli.
// (2) BildirimAyari: iPhone'da "bildirimleri aç" diyen kullanıcıya.
//     Orada kullanıcı adımları KENDİSİ istiyor, yani saklanma
//     kuralının geçerli olmaması gerekiyor (`zorla`) ve kapatması da
//     afişin sayacını artırmamalı (`onKapat`) — yoksa bir kez bakan
//     kullanıcı kendiliğinden çıkan afişi de söndürmüş olurdu.
export default function AnaEkranaEkle({ zorla = false, onKapat = null }) {
  // Kancalar erken dönüşten ÖNCE: koşullu kanca çağrısı React'i bozar.
  const { palet: c } = useTercih();
  const [durumKaydi, setDurumKaydi] = useState(durumOku);
  const [acik, setAcik] = useState(false);
  const [kopyalandi, setKopyalandi] = useState(false);

  const durum = kurulumDurumu();
  if (!durum || (!zorla && gizliMi(durumKaydi))) return null;

  const kapat = () => {
    if (onKapat) { onKapat(); return; }
    const yeni = {
      sayac: durumKaydi.sayac + 1,
      sonra: Date.now() + ERTELEME_GUN * 86400000,
    };
    setDurumKaydi(yeni);
    try { localStorage.setItem(ANAHTAR, JSON.stringify(yeni)); } catch { /* yok sayılıyor */ }
  };

  const kopyala = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setKopyalandi(true);
      setTimeout(() => setKopyalandi(false), 2500);
    } catch {
      // Pano izni yoksa adres zaten ekranda yazılı; kullanıcı elle alır.
      setKopyalandi(false);
    }
  };

  const zemin = c?.light ?? COLORS.student.light;
  const yazi = c?.text ?? COLORS.student.text;
  const vurgu = c?.mid ?? COLORS.student.mid;
  const uygulamaIci = durum.tur === "uygulama-ici";

  const dugme = {
    background: "none", border: `1px solid ${vurgu}`, color: yazi,
    borderRadius: 999, padding: "4px 11px", fontSize: 12, cursor: "pointer",
    fontFamily: "inherit", fontWeight: 600, whiteSpace: "nowrap",
  };

  return (
    <div style={{
      margin: "10px 12px 0", padding: "11px 13px", borderRadius: 12,
      background: zemin, color: yazi,
      fontFamily: "'DM Sans', 'Helvetica Neue', Arial, sans-serif",
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <span style={{ fontSize: 18, lineHeight: 1.2, flexShrink: 0 }} aria-hidden="true">📲</span>

        <div style={{ flex: "1 1 180px", minWidth: 160, fontSize: 12.5, lineHeight: 1.55 }}>
          {uygulamaIci ? (
            <>
              <b>Uygulamayı ana ekranına ekle.</b> Bağlantın bir an
              koptuğunda sayfa yine açılır. Ama bunu
              {durum.uygulama ? ` ${durum.uygulama} içindeki` : " bu"} pencerede
              yapamazsın — önce <b>Safari</b>'de açman gerekiyor.
            </>
          ) : (
            <>
              <b>Uygulamayı ana ekranına ekle.</b> Bağlantın bir an
              koptuğunda sayfa yine açılır, uygulama kendi penceresinde
              açılır.
            </>
          )}

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            <button type="button" onClick={() => setAcik(a => !a)}
              aria-expanded={acik} style={dugme}>
              {acik ? "Gizle" : "Nasıl yapılır?"}
            </button>
            {uygulamaIci && (
              <button type="button" onClick={kopyala} style={dugme}>
                {kopyalandi ? "Kopyalandı ✓" : "Adresi kopyala"}
              </button>
            )}
          </div>
        </div>

        <button onClick={kapat} aria-label="Kapat" style={{
          flexShrink: 0, background: "none", border: "none", cursor: "pointer",
          color: "inherit", opacity: 0.6, fontSize: 15, padding: "0 2px", lineHeight: 1,
        }}>✕</button>
      </div>

      {acik && (
        <ol style={{
          margin: "10px 0 0", paddingLeft: 20, fontSize: 12.5,
          lineHeight: 1.8, display: "grid", gap: 2,
        }}>
          {uygulamaIci ? (
            <>
              <li>
                Bu pencerenin köşesindeki <b>•••</b> menüsünden
                {" "}<b>Safari'de Aç</b>'a dokun.
              </li>
              <li>
                Menüde yoksa: <b>Adresi kopyala</b>'ya dokun, Safari'yi aç,
                adres çubuğuna yapıştır.
              </li>
              <li>
                Safari'de {durum.ipad ? "üstteki" : "adres çubuğundaki"}
                {" "}<PaylasSimgesi /> <b>Paylaş</b> simgesi →
                {" "}<b>Ana Ekrana Ekle</b> <ArtiSimgesi />
              </li>
            </>
          ) : (
            adimlar(durum).map((adim, i) => <li key={i}>{adim}</li>)
          )}
        </ol>
      )}
    </div>
  );
}
