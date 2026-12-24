// Hangi kitap hangi öğrencide görünür.
//
// ── NEDEN AYRI BİR DOSYA ────────────────────────────────────────
// Aynı kural dört yerde lazım: çalışma bloğu formu, konu takip
// çizelgesi, ödev öneri motoru ve (L.4) çözüm kaydı formu. İlk üçü
// `tanimli` haritasını satır satır aynı şekilde kuruyordu; dördüncüyü
// de aynı şekilde yazmak, kuralı dört ayrı yerde tutmak olurdu.
//
// ── KURAL ───────────────────────────────────────────────────────
// Tanımlaması HİÇ OLMAYAN kitap herkese görünür (platformun ya da
// kurumun ortak kitabı). Tanımlaması olan kitap YALNIZ tanımlandığı
// öğrencilere görünür.
//
// "Tanımlaması olup kümesi boş" hâli de herkese açık sayılıyor: koç
// bütün tanımlamaları kaldırmışsa kitap kimseye görünmez olurdu ve
// bu, silmekle aynı şey değil.

/** `soru_bankasi_atamalari` satırlarından banka_id → Set(student_id). */
export function bankaSahipleri(atamalar) {
  const harita = new Map();
  (atamalar ?? []).forEach(a => {
    if (!a?.banka_id) return;
    if (!harita.has(a.banka_id)) harita.set(a.banka_id, new Set());
    harita.get(a.banka_id).add(a.student_id);
  });
  return harita;
}

/** Bu kitap bu öğrencide görünür mü? `kume` = bankaSahipleri'nin değeri. */
export function bankaOgrencide(kume, studentId) {
  return !kume || kume.size === 0 || kume.has(studentId);
}

/** Öğrencinin kullanabileceği kitaplar. */
export function ogrencininKitaplari(bankalar, atamalar, studentId) {
  const sahipler = bankaSahipleri(atamalar);
  return (bankalar ?? []).filter(b => bankaOgrencide(sahipler.get(b.id), studentId));
}
