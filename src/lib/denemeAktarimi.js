// Tanıma formundaki "Son 3 Deneme" tablosunu deneme kayıtlarına aktarma.
//
// ── NEDEN subject_nets BOŞ BIRAKILIYOR ──────────────────────────
// Bu işin püf noktası bu ve canlı veriyle doğrulandı.
//
// Formun sütunları OTURUM neti: Türkçe · Sosyal · Mat. · Fen. Öğrenci
// denemesini böyle rapor ediyor, çünkü deneme karnesi böyle yazıyor.
//
// `exam_results.subject_nets` ise DERS adlarını anahtar tutuyor ve o
// adlar `exam_topics.subject` ile birebir aynı. TYT'nin dersleri:
// Türkçe, Matematik, Geometri, Fizik, Kimya, Biyoloji, Tarih,
// Coğrafya, Felsefe, Din Kültürü.
//
// Yani TYT'de "Sosyal" diye bir DERS YOK — o bir oturum ve altında
// Tarih + Coğrafya + Felsefe + Din Kültürü var. "Sosyal: 15 net"i
// bu dörde bölmenin yolu yok. "Fen: 18" de Fizik + Kimya + Biyoloji.
//
// Uydurma anahtar yazmak (ör. subject_nets'e "Sosyal" koymak) konu
// analizini, ders dağılımını ve ödev öneri motorunu beslemiyor —
// onları SESSİZCE yanlış besliyor. O yüzden `subject_nets` NULL
// bırakılıyor; `SinavGirisFormu` da ders girilmemiş kayıtlarda aynısını
// yapıyor, yani desteklenen bir durum.
//
// Oturum netleri KAYBOLMUYOR: `notes` alanına yazılıyor. Koç karnedeki
// dağılımı orada görüyor, isterse normal sınav formundan ders ders
// girebiliyor.
//
// ── SIRALAMA DA notes'A ─────────────────────────────────────────
// `exam_results` sıralama tutmuyor (ogrenci_foto_hedef_migration.sql
// bunu açıkça yazıyor: "Sınav sonuçlarıyla otomatik karşılaştırılmaz;
// exam_results'ta sıralama tutulmuyor"). Formdaki sıralama da notes'a
// giriyor.

export const OTURUMLAR = [
  { anahtar: "turkce", ad: "Türkçe" },
  { anahtar: "sosyal", ad: "Sosyal" },
  { anahtar: "mat",    ad: "Matematik" },
  { anahtar: "fen",    ad: "Fen" },
];

const sayi = (d) => {
  if (d === null || d === undefined || String(d).trim() === "") return null;
  const n = Number(String(d).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/**
 * Aktarmaya değer satırlar: en azından adı ya da tarihi olanlar.
 * Boş satır (koç "+ Satır ekle" deyip bırakmış) kayda dönüşmemeli.
 */
export function aktarilacaklar(satirlar) {
  return (Array.isArray(satirlar) ? satirlar : []).filter(
    s => String(s?.ad ?? "").trim() !== "" || String(s?.tarih ?? "").trim() !== ""
  );
}

/** Oturum netleri ve sıralama — notes metni. */
export function notMetni(satir) {
  const parcalar = OTURUMLAR
    .map(o => {
      const n = sayi(satir?.[o.anahtar]);
      return n === null ? null : `${o.ad} ${n}`;
    })
    .filter(Boolean);

  const sira = sayi(satir?.siralama);
  if (sira !== null) parcalar.push(`Sıralama ${sira.toLocaleString("tr-TR")}`);

  if (parcalar.length === 0) return null;
  return `Tanıma formundan aktarıldı · ${parcalar.join(" · ")}`;
}

/** Toplam net: formda yazılmışsa o, yoksa oturumların toplamı. */
export function toplamNet(satir) {
  const yazili = sayi(satir?.toplam);
  if (yazili !== null) return yazili;

  const netler = OTURUMLAR.map(o => sayi(satir?.[o.anahtar])).filter(n => n !== null);
  if (netler.length === 0) return null;
  return Number(netler.reduce((a, b) => a + b, 0).toFixed(2));
}

/**
 * Kaydın sınav türü. Formun dört sütunu TYT karnesinin düzeni, o
 * yüzden YKS/AYT hedefi de 'TYT' olarak yazılıyor. `subject_nets`
 * boş olduğu için tür yalnızca gruplama ve süzme etkiliyor.
 */
export function sinavTuru(profil) {
  const h = String(profil?.hedef_sinav ?? "").trim();
  if (h === "YKS" || h === "AYT" || h === "") {
    // Hedef yoksa sınıftan: ortaokul LGS, gerisi TYT.
    if (h === "") {
      const g = String(profil?.grade ?? "").trim();
      if (g === "8") return "LGS";
      if (g === "7") return "7. Sınıf";
    }
    return "TYT";
  }
  return h;
}

/** Form satırından `exam_results` satırı. */
export function denemeKaydi(satir, { studentId, profil }) {
  const ad = String(satir?.ad ?? "").trim();
  return {
    student_id: studentId,
    exam_name: ad || "Tanıma formundaki deneme",
    exam_type: sinavTuru(profil),
    exam_date: String(satir?.tarih ?? "").trim() || null,
    // BİLEREK boş — yukarıdaki açıklamaya bakın.
    subject_nets: null,
    subject_details: null,
    total_net: toplamNet(satir),
    notes: notMetni(satir),
  };
}

/**
 * Bu deneme zaten aktarılmış mı? Ad + tarih ikilisine bakıyor:
 * düğmeye iki kez basmak ya da formu yeniden kaydetmek, aynı denemeyi
 * ikinci kez açmamalı.
 *
 * Tarihi olmayan satırda yalnız ada bakılıyor; ikisi de yoksa zaten
 * `aktarilacaklar` elemiş oluyor.
 */
export function zatenVar(kayit, mevcutlar) {
  const ad = (kayit.exam_name ?? "").trim().toLocaleLowerCase("tr");
  return (mevcutlar ?? []).some(m => {
    const mAd = (m?.exam_name ?? "").trim().toLocaleLowerCase("tr");
    if (mAd !== ad) return false;
    if (!kayit.exam_date) return true;
    return (m?.exam_date ?? null) === kayit.exam_date;
  });
}

/** Aktarılacak kayıtlar, zaten var olanlar elenmiş hâlde. */
export function yeniKayitlar(satirlar, { studentId, profil, mevcutlar }) {
  return aktarilacaklar(satirlar)
    .map(s => denemeKaydi(s, { studentId, profil }))
    .filter(k => !zatenVar(k, mevcutlar));
}
