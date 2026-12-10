// Toplu kullanıcı yükleme şablonu — SAF, sınanabilir.
//
// ── NEDEN DOSYA YÜKLEME DEĞİL, YAPIŞTIRMA ───────────────────────
// Gerekçe envanterSablonu.js'tekiyle aynı ve burada daha da ağır
// basıyor: .xlsx bir zip içinde XML, okumak için yeni bir bağımlılık
// gerekiyor ve bir sütun kayarsa içe aktarma SESSİZCE yanlış kişiye
// yanlış rol verir. Burada yanlış rol "velinin öğrenci sanılması"
// demek — veri açılması demek.
//
// Excel, Google Sheets, Word ve Numbers tablo kopyalarken SEKMEYLE
// ayrılmış metin veriyor. Yapıştırma dördünü de kapsıyor, bağımlılık
// yok, ayrıştırması güvenilir. Şablon yine .csv olarak iniyor —
// indirme yalnız sütunları hazır vermek için.
//
// ── DAVET, HESAP DEĞİL ──────────────────────────────────────────
// Buradan okunan satırlar hesap AÇMIYOR; davet kaydı oluyor. Kişi
// kendi e-postasıyla kaydolunca rolü, kurumu, koç bağı ve veli bağı
// kendiliğinden kuruluyor. Gerekçesi toplu_kayit_migration.sql'in
// başında: tarayıcı auth hesabı açamaz, service_role anahtarı
// istemciye konulamaz.

export const ROLLER = {
  student: "Öğrenci",
  parent:  "Veli",
  teacher: "Koç",
};

// Şablonun sütun sırası. Yalnız ilk ikisi zorunlu.
export const SABLON_SUTUNLARI = [
  "ad", "e-posta", "rol", "sınıf", "okul", "telefon",
  "veli adı", "veli e-postası", "veli telefonu", "koç e-postası",
];

// Sunucu tarafı da 500'de duruyor (toplu_davet). İkisi aynı olmalı:
// istemci daha gevşek olsaydı kullanıcı 600 satır hazırlayıp
// kaydet'e bastığında ham veritabanı hatası görürdü.
export const EN_COK_SATIR = 500;

// Noktalı virgül: Türkçe Excel'de varsayılan liste ayırıcısı bu.
// Virgül kullanılsa sütunlar tek hücreye düşüyor.
export function sablonMetni() {
  return [
    SABLON_SUTUNLARI.join(";"),
    "Ayşe Yılmaz;ayse.yilmaz@ornek.com;öğrenci;12;Atatürk Lisesi;05551112233;Fatma Yılmaz;fatma.yilmaz@ornek.com;05554445566;koc@ornek.com",
    "Fatma Yılmaz;fatma.yilmaz@ornek.com;veli;;;;;;;",
    "Mehmet Demir;mehmet.demir@ornek.com;öğrenci;11;Atatürk Lisesi;;;;;koc@ornek.com",
    "Zeynep Kaya;zeynep.kaya@ornek.com;koç;;;;;;;",
  ].join("\r\n");
}

// Satırın ayırıcısını bulur. Sekme önce bakılıyor: Excel ve Sheets
// tablo kopyasında sekme veriyor ve ad alanında virgül bulunabilir
// ("Yılmaz, Ayşe" gibi yapıştırmalar).
function ayiriciBul(metin) {
  const satirlar = String(metin ?? "").split(/\r?\n/).filter(s => s.trim());
  if (satirlar.length === 0) return null;
  for (const a of ["\t", ";", ","]) {
    // Ayırıcı sayılması için satırların ÇOĞUNDA bulunmalı; tek satırda
    // geçen virgül ayırıcı değil, metnin parçası.
    const varOlan = satirlar.filter(s => s.includes(a)).length;
    if (varOlan >= Math.ceil(satirlar.length / 2)) return a;
  }
  return null;
}

// Rol sözcüğünü koda çevirir. Tanınmazsa null.
function rolCoz(ham) {
  const t = (ham ?? "").trim().toLocaleLowerCase("tr");
  if (!t) return "student";                                  // boş = öğrenci
  if (t.startsWith("öğr") || t.startsWith("ogr")) {
    // "öğrenci" ve "öğretmen" aynı üç harfle başlıyor; dördüncü harf ayırıyor.
    return (t.startsWith("öğret") || t.startsWith("ogret")) ? "teacher" : "student";
  }
  if (t.startsWith("stud")) return "student";
  if (t.startsWith("veli") || t.startsWith("par") || t.startsWith("anne")
      || t.startsWith("baba") || t.startsWith("vasi")) return "parent";
  if (t.startsWith("koç") || t.startsWith("koc") || t.startsWith("tea")
      || t.startsWith("rehber")) return "teacher";
  return null;
}

// Sunucudaki doğrulamanın aynısı: burada da elenmesi, kullanıcının
// hatayı kaydetmeden ÖNCE görmesi için.
const EPOSTA = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const epostaCoz = (ham) => {
  const t = (ham ?? "").trim().toLocaleLowerCase("tr");
  // Excel bazen adresi köşeli parantez ya da <> içine alıyor
  return t.replace(/^[<[(]|[>\])]$/g, "");
};

// Telefonu olduğu gibi bırakıyoruz ama Excel'in sayıya çevirip
// baştaki sıfırı yuttuğu hâli ("5551112233") tanınır kalsın diye
// yalnız boşluk temizleniyor. Biçim dayatmak, geçerli yurt dışı
// numaralarını eleyebilirdi.
const temiz = (ham, enCok = 120) => (ham ?? "").trim().slice(0, enCok);

// Yapıştırılan metni davet satırlarına çevirir.
//
// Çıktı: { satirlar, uyarilar, hata }
//   hata dolu → yüklenemez, sebep yazılı
//   uyarilar  → yüklenebilir ama kullanıcı görmeli (atlanan satır vb.)
export function davetleriCoz(metin) {
  const bos = { satirlar: [], uyarilar: [] };
  const ham = String(metin ?? "").trim();
  if (!ham) return { ...bos, hata: "Yapıştırılan alan boş." };

  const ayirici = ayiriciBul(ham);
  if (!ayirici) {
    return { ...bos, hata:
      "Sütunlar ayırt edilemedi. Tabloyu Excel, Google Sheets ya da " +
      "Word'den olduğu gibi kopyalayıp yapıştırın." };
  }

  const satirlar = ham.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const uyarilar = [];
  const cikti = [];
  const gorulenler = new Map();          // eposta -> ilk görüldüğü satır no

  satirlar.forEach((satir, i) => {
    const h = satir.split(ayirici).map(x => x.trim().replace(/^["']|["']$/g, ""));
    const [adHam, epHam, rolHam, sinif, okul, telefon,
           veliAdi, veliEpHam, veliTel, kocEpHam] = h;

    // Başlık satırı: ilk hücresi "ad" olan ilk satır atlanıyor.
    // Şablonu indirip dolduran kullanıcı başlığı silmek zorunda kalmasın.
    if (i === 0 && (adHam ?? "").toLocaleLowerCase("tr") === "ad") return;

    const ad = temiz(adHam);
    const eposta = epostaCoz(epHam);

    // Tamamen boş satır sessizce geçiliyor; Excel kopyalarının sonunda
    // sıkça bulunuyor ve uyarı vermek gürültü olurdu.
    if (!ad && !eposta) return;

    if (!eposta) {
      uyarilar.push(`${i + 1}. satır atlandı: e-posta yok ("${ad}").`);
      return;
    }
    if (!EPOSTA.test(eposta)) {
      uyarilar.push(`${i + 1}. satır atlandı: e-posta geçersiz ("${eposta}").`);
      return;
    }
    if (!ad) {
      uyarilar.push(`${i + 1}. satır atlandı: ad yok (${eposta}).`);
      return;
    }

    // Aynı dosyada iki kez geçen adres: ikincisi atlanıyor. Sunucu da
    // reddederdi ama orada sebebi "başka bir davet bekliyor" olarak
    // görünürdü; burada hangi satırın çakıştığı söyleniyor.
    if (gorulenler.has(eposta)) {
      uyarilar.push(
        `${i + 1}. satır atlandı: ${eposta} ${gorulenler.get(eposta)}. satırda zaten var.`);
      return;
    }

    const rol = rolCoz(rolHam);
    if (!rol) {
      uyarilar.push(`${i + 1}. satır atlandı: "${rolHam}" tanınmayan rol (öğrenci, veli ya da koç).`);
      return;
    }

    const veliEpostasi = epostaCoz(veliEpHam);
    if (veliEpostasi && !EPOSTA.test(veliEpostasi)) {
      uyarilar.push(`${i + 1}. satır: veli e-postası geçersiz ("${veliEpostasi}"), yok sayıldı.`);
    }
    const kocEpostasi = epostaCoz(kocEpHam);
    if (kocEpostasi && !EPOSTA.test(kocEpostasi)) {
      uyarilar.push(`${i + 1}. satır: koç e-postası geçersiz ("${kocEpostasi}"), yok sayıldı.`);
    }

    // Veli ve koç bağı yalnız öğrencide anlamlı. Sunucu da temizliyor
    // ama önizlemede göstermemek için burada da düşürülüyor: kullanıcı
    // veli satırında "koç" sütunu dolu görürse kurulacağını sanır.
    const ogrenci = rol === "student";
    if (!ogrenci && (veliEpostasi || kocEpostasi)) {
      uyarilar.push(
        `${i + 1}. satır: veli/koç sütunu yalnız öğrencide kullanılıyor, yok sayıldı.`);
    }

    const profil = ogrenci ? {
      sinif:         temiz(sinif, 20),
      okul:          temiz(okul, 120),
      telefon:       temiz(telefon, 30),
      veli_adi:      temiz(veliAdi, 120),
      veli_telefonu: temiz(veliTel, 30),
    } : {};
    // Boş alanları atıyoruz: sunucuda COALESCE ile eski değeri koruma
    // mantığı var, boş dize göndermek "sil" anlamına gelirdi.
    for (const k of Object.keys(profil)) if (!profil[k]) delete profil[k];

    gorulenler.set(eposta, i + 1);
    cikti.push({
      ad,
      eposta,
      rol,
      veli_epostasi: ogrenci && EPOSTA.test(veliEpostasi) ? veliEpostasi : null,
      koc_epostasi:  ogrenci && EPOSTA.test(kocEpostasi)  ? kocEpostasi  : null,
      profil,
    });
  });

  if (cikti.length === 0) {
    return { satirlar: cikti, uyarilar,
      hata: "Okunabilir satır bulunamadı. Sütun sırası: " + SABLON_SUTUNLARI.join(" · ") };
  }
  if (cikti.length > EN_COK_SATIR) {
    return { satirlar: cikti, uyarilar,
      hata: `Tek seferde en çok ${EN_COK_SATIR} satır yüklenebilir, ${cikti.length} okundu.` };
  }

  return { satirlar: cikti, uyarilar, hata: null };
}

// Önizleme ve sonuç özetinde kullanılıyor.
export function rolSayilari(satirlar) {
  const s = { student: 0, parent: 0, teacher: 0 };
  for (const r of satirlar ?? []) s[r.rol] = (s[r.rol] ?? 0) + 1;
  return s;
}
