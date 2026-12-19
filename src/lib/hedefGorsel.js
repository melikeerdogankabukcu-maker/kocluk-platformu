// ── HEDEF GÖRSELLERİ — ORTAK KURALLAR ───────────────────────────
//
// Öğrencinin "beni bu motive ediyor" dediği görseller. Bugün
// sayfasında değişen bir şerit olarak çıkıyorlar.
//
// Burada React ve Supabase yok: yol üretimi ve sıradakini seçme
// saf işlevler, sınanabilir yerde.

// Tabloya da kısıt olarak yazıldı (hedef_gorseli_siniri). İkisi
// birden: arayüz kullanıcıya önceden söylesin, veritabanı da
// REST'e doğrudan istek atanı durdursun.
export const EN_FAZLA = 8;

// Depo yolu. `{uid}/hedef/...` kalıbı üç yerde birden geçerli
// olmak zorunda:
//   · depo yükleme politikası   — ilk parça auth.uid() olmalı
//   · hedef_gorseli_yol kısıtı  — student_id || '/hedef/%'
//   · depo_bakim.py muafiyeti   — yolda "/hedef/" geçiyor mu
// Üçü de bu kalıba bakıyor, o yüzden tek yerden üretiliyor.
export function hedefYolu(userId, damga, uzanti, kucuk = false) {
  const temizUzanti = String(uzanti || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  return `${userId}/hedef/${damga}${kucuk ? "-k" : ""}.${temizUzanti}`;
}

// Dosya adındaki damga. Bileşen içinde üretilmiyor: `Date.now`
// saf olmayan bir çağrı ve çizim sırasında çağrılması kuralı
// bozuyor. Yolun parçası olduğu için zaten buraya ait.
export const yeniDamga = () => Date.now();

export const uzantiAl = (dosyaAdi) =>
  (String(dosyaAdi || "").split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";

// ── SIRADAKİ GÖRSEL ─────────────────────────────────────────────
// Şerit her açılışta BİR SONRAKİNİ gösteriyor; rastgele değil.
// Rastgele seçim aynı görseli üst üste verebiliyor ve öğrenci
// "hep aynısı çıkıyor" diyor. Sıra sayacı localStorage'da; cihaz
// başına ilerliyor ve sunucuya yazmak için bir sebep yok.
const SAYAC_ANAHTARI = "mekapp.hedefSirasi";

export function sayacOku() {
  try {
    const n = Number(localStorage.getItem(SAYAC_ANAHTARI));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function sayacYaz(n) {
  try {
    localStorage.setItem(SAYAC_ANAHTARI, String(n));
  } catch {
    // Depolama yoksa sayaç ilerlemiyor: her açılışta ilk görsel
    // çıkıyor. Panoyu boş göstermekten iyi.
  }
}

// Listeden gösterilecek görsel. Liste boşsa null.
// `sayac` dışarıdan veriliyor ki işlev saf kalsın ve sınanabilsin.
export function siradaki(gorseller = [], sayac = 0) {
  if (gorseller.length === 0) return null;
  const i = ((sayac % gorseller.length) + gorseller.length) % gorseller.length;
  return gorseller[i];
}

// Kaldırılmamış görseller, öğrencinin verdiği sıraya göre.
// `sira` eşitse eklenme zamanı belirliyor — aksi hâlde sıralama
// her okumada değişebilir ve şerit zıplardı.
export function gorunurler(satirlar = []) {
  return satirlar
    .filter((g) => !g.kaldirildi_at)
    .slice()
    .sort((a, b) =>
      (a.sira ?? 0) - (b.sira ?? 0) ||
      String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""))
    );
}
