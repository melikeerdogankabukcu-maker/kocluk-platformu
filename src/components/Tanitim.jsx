import { MARKA } from "../lib/marka";
import { COLORS as PALET } from "../lib/theme";
import { GIZLILIK_YOLU } from "../lib/gizlilik";
import MekappIsareti, { MekappYazisi } from "./MekappIsareti";
import TanitimZemin from "./TanitimZemin";

// ── GİRİŞ EKRANININ TANITIMI ────────────────────────────────────
//
// Uygulamayı ilk açan kişi daha önce yalnız bir giriş formu
// görüyordu: adı ve iki kutu. Mağazadan gelen kullanıcı MEKAPP'in ne
// olduğunu, kendisine uyup uymadığını ve nereden başlayacağını
// anlamadan "Kayıt Ol"a basmak zorundaydı.
//
// ── METNİN KAYNAĞI ──────────────────────────────────────────────
// Buradaki her madde MAGAZA_METINLERI.md'deki tam açıklamadan
// geliyor. İki metin AYRIŞMAMALI: mağaza açıklamasıyla uygulamanın
// kendi tanıtımının farklı şeyler söylemesi, Play'in "yanıltıcı
// tanıtım" maddesinin tam da baktığı yer. Özellik eklenince ikisi
// birden güncellenmeli.
//
// Asistandan SÖZ EDİLMİYOR: servis yapılandırılmadı (/asistan/durum →
// hazir: false). Çalışmayan özelliği tanıtmak aynı maddeye giriyor.
//
// ── NEDEN GİRİŞİ ENGELLEMİYOR ───────────────────────────────────
// Tanıtım yalnız İLK açılışta kendiliğinden geliyor (lib/tanitim.js).
// Sonrasında giriş kartındaki "MEKAPP nedir?" bağlantısından
// açılıyor. 14 günlük test boyunca her gün giren testçinin önüne
// her seferinde bir tanıtım sayfası çıkmasın.

const ROLLER = [
  {
    kod: "student",
    rozet: "Öğrenci",
    baslik: "Koçumla çalışıyorum",
    metin: "Haftalık programı ve görevleri koçun veriyor. Yaptığını işaretliyorsun, koçun onaylıyor ya da gerekçesiyle iade ediyor.",
    kayit: "Öğrenci olarak kaydol",
  },
  {
    kod: "student",
    rozet: "Öğrenci",
    baslik: "Kendi başıma çalışıyorum",
    metin: "Koçun yoksa programı kendin kuruyorsun, kendine görev yazıyorsun. Kanıtı olan görev — izlenen video, çözülen test — tamamlanmış sayılıyor.",
    kayit: "Öğrenci olarak kaydol",
  },
  {
    kod: "teacher",
    rozet: "Koç",
    baslik: "Öğrenci koçluğu yapıyorum",
    metin: "Öğrencilerini bağlıyor, program ve görev veriyor, deneme sonuçlarını ders ve konu bazında görüyorsun. Ders takvimi, katılım ve ücret kaydı da burada.",
    kayit: "Öğretmen olarak kaydol",
  },
  {
    kod: "teacher",
    rozet: "Kurum",
    baslik: "Dershane ya da kursum var",
    metin: "Kendi koçlarını ve öğrencilerini tek panelden yönetiyorsun. Her koç yalnızca kendi öğrencisini görüyor. Kurum panelini açmak için öğretmen hesabı yeterli.",
    kayit: "Öğretmen olarak kaydol",
  },
  {
    kod: "parent",
    rozet: "Veli",
    baslik: "Çocuğumu takip etmek istiyorum",
    metin: "Çocuğunun haftalık programını, görevlerini ve deneme sonuçlarını kendi ekranından görüyorsun; koçla uygulama içinden mesajlaşıyorsun.",
    kayit: "Veli olarak kaydol",
  },
];

const ADIMLAR = [
  {
    baslik: "Rolünü seç, kaydol",
    metin: "E-postana gönderdiğimiz doğrulama bağlantısına tıkla.",
  },
  {
    baslik: "Hesabın onaylansın",
    metin: "Her yeni hesap yöneticinin onayından geçiyor. Onaylanana kadar panel açılmıyor; bu ekranda beklediğini görürsün.",
  },
  {
    baslik: "Bağlantını kur",
    metin: "Koçun seni öğrenci olarak ekliyor; veli hesabı çocuğa bağlanıyor. Koçu olmayan öğrenci doğrudan kendi programını kurmaya başlıyor.",
  },
];

const OZELLIKLER = [
  ["🗓️", "Haftalık çalışma programı", "Gün ve saat blokları, hazır şablonlar, yazdırılabilir hâli."],
  ["✅", "Görev takibi", "Ders ve konu seçilerek görev atama, son tarih, fotoğraflı teslim, onay akışı."],
  ["📊", "Deneme ve test", "TYT, AYT, LGS, KPSS, DGS ve okul sınavı. Ders ve konu bazında gelişim grafikleri."],
  ["📄", "Optik okuma", "Bastırılan cevap kâğıdını telefon kamerasıyla okutma."],
  ["💬", "Mesajlaşma", "Koç, öğrenci ve veli arasında uygulama içi mesaj, dosya eki, bildirim."],
  ["📚", "İçerik ve okuma", "Soru bankası sayfası atama, konu videosu, dijital test, barkodla kitap takibi."],
];

export default function Tanitim({ onKaydol, onGiris }) {
  const c = PALET.student;

  return (
    <div style={{
      position: "relative",            // zemin bunun içinde konumlanıyor
      minHeight: "100vh", background: "#f7f4ef",
      fontFamily: "'DM Sans', 'Helvetica Neue', Arial, sans-serif",
      padding: "18px 16px 48px",
    }}>
      <TanitimZemin />
      {/* ── SOLA YASLAMA AÇIKÇA ─────────────────────────────────
          index.css'te `#root { text-align: center }` var (Vite
          şablonundan kalma) ve uygulamanın tamamına yayılıyor.
          Burada yazılmazsa adımların ve özelliklerin gövde metni
          ortalanıyor; iki satırdan uzun paragrafta okunurluk
          düşüyor. Kuralı #root'tan kaldırmak uygulamanın HER
          ekranını etkilerdi — bu işin kapsamı o değil. */}
      <div style={{
        position: "relative", zIndex: 1,   // zeminin üstünde
        maxWidth: 560, margin: "0 auto", textAlign: "left",
      }}>

        {/* ── ÜST BAR ────────────────────────────────────────────
            "Giriş Yap" sağ üstte: hesabı OLAN kullanıcı tanıtımı
            okumak için gelmiyor, kendi paneline gitmek istiyor.
            Sayfanın dibindeki bağlantıya ulaşmak için bütün
            tanıtımı geçmesi gerekiyordu. Aradığı düğmenin
            tarayıcıda alışık olduğu yerde durması, bir ekran
            dolusu kaydırmadan kısa. */}
        <header style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          gap: 12, marginBottom: 30,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <MekappIsareti boyut={34} />
            <MekappYazisi boyut={17} renk="#111" acikZemin />
          </div>
          <button
            onClick={onGiris}
            style={{
              flexShrink: 0,
              padding: "9px 18px", borderRadius: 10,
              border: `1.5px solid ${MARKA.zemin}`, background: "#fff",
              color: MARKA.zemin, fontSize: 13, fontWeight: 700,
              cursor: "pointer", fontFamily: "inherit",
            }}
          >
            Giriş Yap
          </button>
        </header>

        {/* ── KAHRAMAN ───────────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 34 }}>
          <h1 style={{
            fontSize: 27, fontWeight: 700, color: "#111",
            lineHeight: 1.28, margin: "0 0 12px",
          }}>
            Öğrenci koçluğu, tek yerde
          </h1>
          {/* Bu paragraf desenin ÜZERİNDE duruyor; #777 krem zeminde
              zaten 4.5:1'in altındaydı, desen eklenince büsbütün
              zayıflardı. Beyaz kutuların içindeki #777'ler olduğu
              gibi kaldı — onların zemini düz beyaz. */}
          <p style={{
            fontSize: 14, color: "#5F5B54", lineHeight: 1.65, margin: 0,
          }}>
            Koç haftalık programı hazırlar, görev atar ve ilerleyişi sayılarla
            görür. Öğrenci ne çalışacağını açıp bakar, yaptığını işaretler.
            Veli çocuğunun durumunu kendi ekranından izler.
          </p>
        </div>

        {/* ── ŞİMDİ KAYDOL ───────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <div style={{
            fontSize: 12.5, color: "#6B675F", marginBottom: 2,
          }}>
            Hesabınız yok mu?
          </div>
          <h2 style={{
            fontSize: 22, fontWeight: 700, color: MARKA.zemin,
            margin: "0 0 10px", lineHeight: 1.3,
          }}>
            Şimdi Kaydol
          </h2>
          <div style={{
            fontSize: 14.5, fontWeight: 700, color: "#111", marginBottom: 4,
          }}>
            Size hangisi uyuyor?
          </div>
          <p style={{
            fontSize: 12.5, color: "#6B675F", lineHeight: 1.6, margin: 0,
          }}>
            Size uyan kutuya dokunun — kayıt formu o rolle açılır.
          </p>
        </div>

        <div style={{ display: "grid", gap: 10, marginBottom: 30 }}>
          {ROLLER.map((r, i) => (
            <button
              key={i}
              onClick={() => onKaydol(r.kod)}
              style={{
                display: "block", width: "100%", textAlign: "left",
                background: "#fff", border: "1px solid #f0ede8",
                borderRadius: 16, padding: "15px 17px", cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                <span style={{
                  fontSize: 10.5, fontWeight: 700, letterSpacing: 0.3,
                  color: PALET[r.kod].text, background: PALET[r.kod].light,
                  padding: "3px 8px", borderRadius: 20,
                }}>{r.rozet}</span>
                <span style={{ fontSize: 14.5, fontWeight: 700, color: "#111" }}>
                  {r.baslik}
                </span>
              </div>
              <p style={{ fontSize: 12.5, color: "#777", lineHeight: 1.6, margin: "0 0 8px" }}>
                {r.metin}
              </p>
              <span style={{
                fontSize: 12, fontWeight: 600, color: PALET[r.kod].mid,
              }}>
                {r.kayit} →
              </span>
            </button>
          ))}
        </div>

        {/* ── NASIL BAŞLANIR ─────────────────────────────────── */}
        <Baslik>Nasıl başlanır?</Baslik>
        <div style={{
          background: "#fff", border: "1px solid #f0ede8", borderRadius: 16,
          padding: "6px 17px", marginBottom: 30,
        }}>
          {ADIMLAR.map((a, i) => (
            <div key={i} style={{
              display: "flex", gap: 13, padding: "14px 0",
              borderTop: i === 0 ? "none" : "1px solid #f7f4ef",
            }}>
              <span style={{
                flexShrink: 0, width: 24, height: 24, borderRadius: 12,
                background: c.light, color: c.text,
                fontSize: 12, fontWeight: 700,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>{i + 1}</span>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: "#111", marginBottom: 3 }}>
                  {a.baslik}
                </div>
                <p style={{ fontSize: 12.5, color: "#777", lineHeight: 1.6, margin: 0 }}>
                  {a.metin}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* ── NE VAR İÇİNDE ──────────────────────────────────── */}
        <Baslik>Ne var içinde?</Baslik>
        <div style={{ display: "grid", gap: 9, marginBottom: 30 }}>
          {OZELLIKLER.map(([ikon, baslik, metin]) => (
            <div key={baslik} style={{
              display: "flex", gap: 12, alignItems: "flex-start",
              background: "#fff", border: "1px solid #f0ede8",
              borderRadius: 14, padding: "13px 15px",
            }}>
              <span style={{ fontSize: 17, lineHeight: 1.25, flexShrink: 0 }} aria-hidden="true">
                {ikon}
              </span>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: "#111", marginBottom: 2 }}>
                  {baslik}
                </div>
                <p style={{ fontSize: 12.5, color: "#777", lineHeight: 1.55, margin: 0 }}>
                  {metin}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* ── VERİLER ────────────────────────────────────────── */}
        <Baslik>Verileriniz</Baslik>
        <div style={{
          background: "#fff", border: "1px solid #f0ede8", borderRadius: 16,
          padding: "16px 18px", marginBottom: 30,
        }}>
          <ul style={{
            margin: 0, paddingLeft: 18,
            fontSize: 12.5, color: "#777", lineHeight: 1.75,
          }}>
            <li>Reklam yok, uygulama içi satın alma yok.</li>
            <li>Veriler satılmıyor, pazarlama için kullanılmıyor.</li>
            <li>Herkes yalnızca yetkili olduğu kaydı görüyor: koç kendi onaylı öğrencisini, veli kendi çocuğunu.</li>
            <li>Yüklenen fotoğraflar kapalı depoda tutuluyor ve üç ay sonra siliniyor.</li>
            <li>Hesabınızı uygulamanın içinden silebiliyorsunuz.</li>
          </ul>
          <p style={{
            fontSize: 12, color: "#888", lineHeight: 1.6,
            margin: "12px 0 0", paddingTop: 12, borderTop: "1px solid #f7f4ef",
          }}>
            Kullanıcıların bir bölümü 18 yaşından küçük. Çocuğa ait kişisel
            verilerin işlenmesi velisinin bilgisi ve onayıyla yapılıyor.{" "}
            <a
              href={GIZLILIK_YOLU} target="_blank" rel="noopener noreferrer"
              style={{ color: c.mid, fontWeight: 600 }}
            >
              Gizlilik Politikası ve KVKK Aydınlatma Metni
            </a>
          </p>
        </div>

        {/* ── BAŞLA ──────────────────────────────────────────── */}
        <button
          onClick={() => onKaydol("student")}
          style={{
            width: "100%", padding: "14px 0", borderRadius: 13,
            border: "none", cursor: "pointer",
            background: MARKA.zemin, color: "#fff",
            fontSize: 15, fontWeight: 700, fontFamily: "inherit",
          }}
        >
          Hesap oluştur
        </button>
        <p style={{ textAlign: "center", fontSize: 13, color: "#888", marginTop: 16, marginBottom: 0 }}>
          Zaten hesabınız var mı?
          <button onClick={onGiris} style={{
            background: "none", border: "none", color: c.mid,
            fontWeight: 700, cursor: "pointer", marginLeft: 6, fontSize: 13,
            fontFamily: "inherit",
          }}>
            Giriş yapın
          </button>
        </p>

      </div>
    </div>
  );
}

function Baslik({ children }) {
  return (
    <h2 style={{
      fontSize: 11.5, fontWeight: 700, letterSpacing: 0.8,
      // #aaa desenli krem zeminde okunmuyordu; büyük harf ve küçük
      // punto zaten en zor birleşim.
      textTransform: "uppercase", color: "#857F76",
      margin: "0 0 10px", textAlign: "center",
    }}>{children}</h2>
  );
}
