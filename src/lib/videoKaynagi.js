// ── VİDEO KAYNAĞI ───────────────────────────────────────────────
//
// Oynatma listesinden gelen videoları konuya bağlamak için yardımcılar.
//
// ── NEDEN KALIBA GÜVENİLMİYOR ───────────────────────────────────
// İlk kaynakta ("45 Günde TYT Fizik Kampım") başlıklar düzenli:
//   "12) Newton Yasaları | Kuvvet ve Hareket | Dinamik"
// Ama model GENEL: her kanal kendi biçimini kullanıyor, bazısı hiç
// biçim kullanmıyor. O yüzden buradaki ayrıştırma bir TAHMİN; sonucu
// koç düzeltiyor ve düzeltilmiş hâli veritabanında duruyor.
//
// Tahmin yapmamak da seçenek değildi: 122 videonun konusunu tek tek
// elle seçmek, özelliği kullanılmaz yapardı.

// Başlıkta "|" ile ayrılmış parçalar. Kalıp şu sırada bekleniyor:
//   <sıra>) <video adı> | <konu> | <alt konu>
// Daha az parça varsa olanlar okunuyor, uydurma yapılmıyor.
export function baslikAyristir(baslik) {
  const ham = (baslik ?? "").trim();
  const parcalar = ham.split("|").map(p => p.trim()).filter(Boolean);

  // Baştaki "12)" ya da "12." sıra işareti video adının parçası değil.
  const ilk = parcalar[0] ?? ham;
  const s = /^(\d{1,3})\s*[).\-–]\s*(.*)$/.exec(ilk);

  return {
    sira: s ? Number(s[1]) : null,
    ad: (s ? s[2] : ilk).trim(),
    konu: parcalar[1] ?? null,
    altKonu: parcalar[2] ?? null,
    // Kampların her konu sonunda bir soru çözümü videosu var. Bunlar
    // konu anlatımı değil; ödev olarak atanırken ayrı davranmaları
    // gerekebiliyor, o yüzden işaretleniyor.
    soruCozumu: /soru[\s-]*c?ö?z[uü]m|test[\s-]*c?ö?z[uü]m|sinav tarz|sınav tarz/i.test(ham),
  };
}

// Karşılaştırma için sadeleştirme.
//
// ── NOKTASIZ ı, i'YE KATLANIYOR ─────────────────────────────────
// İlk hâli Türkçe'nin ı/i ayrımını koruyordu ve eşleşme kaçıyordu:
// video başlığı "Isi ve sicaklik" yazdığında müfredattaki "Isı,
// Sıcaklık ve Genleşme" ile HİÇ ortak kelimesi olmuyordu ("ısi" ≠
// "ısı", "sicaklik" ≠ "sıcaklık").
//
// Ayrım dilde anlamlı ama burada aradığımız şey anlam değil, aynı
// konunun iki ayrı yazımı. Kanal başlıklarını Türkçe karakter
// kullanmadan yazabiliyor; ayrımı korumak o başlıkların hiçbirini
// eşleştirmemek demekti. "ısı"nın "isi" ile çakışması ise konu
// eşleştirmesinde bir zarar vermiyor.
function sadelestir(s) {
  return (s ?? "")
    .replace(/I/g, "ı").replace(/İ/g, "i").toLowerCase()
    .replace(/ı/g, "i")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/).filter(p => p.length > 2);
}

const DURAK = new Set(["ve", "ile", "icin", "gibi", "bir", "ileri", "temel",
                       "genel", "giris", "konu", "konular", "soru", "sorular",
                       "cozum", "cozumu", "tekrar", "karma", "tarz", "ozgun"]);

// Kazanımın simgeleri başlıkta ne kadar geçiyor: ortak² / kazanım.
//
// Karesi alınıyor çünkü düz oran TEK KELİMELİK kazanımları
// ödüllendiriyor ve özgül olanı eziyor: "Basit Harmonik Hareket"
// başlığı "Hareket" kazanımına da 1.00 veriyordu. Aynı hata hazır
// program içe aktarıcısında yaşandı ve 30 küsur yanlış eşleşme
// üretmişti (bkz. araclar/program_ice_aktar.py).
export function puan(metin, kazanim) {
  const k = sadelestir(kazanim).filter(p => !DURAK.has(p));
  if (!k.length) return 0;
  const m = new Set(sadelestir(metin).filter(p => !DURAK.has(p)));
  const ortak = k.filter(p => m.has(p)).length;
  return (ortak * ortak) / k.length;
}

export const ESIK = 0.34;

// Video başlığından müfredat kazanımı tahmini.
//
// `konular`: TopicsContext'ten gelen { TYT: { Fizik: [...] }, ... }
// Arama ders ile SINIRLI değil ama aynı derste kalıyor: kaynak bir
// dersin kampı oluyor ve koç dersi seçiyor. Sınav türü serbest, çünkü
// TYT döneminde çalışılan bir konu müfredatta AYT'de durabiliyor.
export function kazanimTahmini(baslik, konular, ders) {
  const a = baslikAyristir(baslik);
  // Tahmin önce "konu" parçasından, yoksa başlığın tamamından.
  // Konu parçası varsa o daha temiz bir sinyal: video adı
  // ("Newton Yasaları — 3. bölüm") kazanım adını taşımayabiliyor.
  const aranan = [a.konu, a.altKonu, a.ad].filter(Boolean);

  let enIyi = null, enPuan = 0;
  for (const tur of ["TYT", "AYT"]) {
    for (const kazanim of konular?.[tur]?.[ders] ?? []) {
      for (const metin of aranan) {
        const p = puan(metin, kazanim);
        if (p > enPuan) { enPuan = p; enIyi = { exam_type: tur, topic: kazanim }; }
      }
    }
  }
  return enPuan >= ESIK ? { ...enIyi, puan: enPuan } : null;
}

// Gömme adresi. Kimlikten kuruluyor, tam adres saklanmıyor: biçim
// (watch / youtu.be / embed) değişken ve kimlik tek doğru kaynak.
//
// youtube-nocookie + rel=0: öğrenci reklamsız bir alan görmüyor ama
// izleme çerezi düşmüyor ve bitişte YABANCI kanal önerilmiyor.
export const gommeAdresi = (disId) =>
  `https://www.youtube-nocookie.com/embed/${disId}?rel=0`;

export const kapakAdresi = (disId) =>
  `https://i.ytimg.com/vi/${disId}/mqdefault.jpg`;

// "754" -> "12:34". Süresi bilinmeyen video için boş.
export function sureMetni(sn) {
  if (!sn || sn < 0) return "";
  const s = Math.floor(sn / 3600);
  const d = Math.floor((sn % 3600) / 60);
  const k = sn % 60;
  const iki = (x) => String(x).padStart(2, "0");
  return s ? `${s}:${iki(d)}:${iki(k)}` : `${d}:${iki(k)}`;
}
