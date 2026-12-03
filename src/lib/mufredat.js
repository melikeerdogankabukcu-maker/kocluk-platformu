// ── MÜFREDAT SÜRÜMÜ ─────────────────────────────────────────────
//
// Türkiye Yüzyılı Maarif Modeli kademeli uygulanıyor: liselerde
// 2026-2027'de 9, 10 ve 11. sınıflar yeni programla okuyor. Yani yeni
// müfredatla okuyan öğrenci YKS'ye İLK KEZ 2028'de giriyor; 2027'ye
// girecek 12. sınıflar eski programı bitiriyor. LGS'de de aynısı —
// 8. sınıfa yeni program 2027-2028'de geliyor.
//
// Geçiş yılında iki müfredat aynı anda geçerli olduğu için konular
// `exam_topics.mufredat` ile sürüme bağlandı (bkz.
// mufredat_surumu_migration.sql, YENI_MUFREDAT.md).
//
// ── NEDEN ÖĞRENCİ BAŞINA DEĞİL ──────────────────────────────────
// Sürüm gömülü bir platform boyutu; öğrenci kaydında tutulmuyor.
// Öğrenci başına tutulsaydı her öğrenci kaydına bir alan, konu seçen
// her ekrana da o alanı okuma yükü gelirdi; koçun kendi listesini
// sadeleştirmesi ile öğrencinin müfredatı da birbirine karışırdı.
//
// ── NEDEN SABİT, AYAR DEĞİL ─────────────────────────────────────
// Bugün tabloda tek sürüm var (2027) ve yeni müfredatın konu listesi
// henüz yayımlanmadı — seçilecek ikinci bir şey yok. Ayar ekranı
// koymak, hiçbir işe yaramayan bir düğme koymak olurdu. 2028 listesi
// girdiğinde burası bir tercihe dönüşecek; o güne kadar tek yerden
// okunması, sürümün nereden geldiğini tek satırda görünür tutuyor.
export const AKTIF_MUFREDAT = "2027";

// Göç çalıştırılmadan önce satırlarda `mufredat` alanı HİÇ YOK.
// O durumda satır eski (tek) müfredata ait sayılıyor: yeni bir sütun,
// çalışan konu listesini boşaltmamalı.
export function mufredattaMi(satir, surum = AKTIF_MUFREDAT) {
  return (satir?.mufredat ?? AKTIF_MUFREDAT) === surum;
}
