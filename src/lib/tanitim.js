// Tanıtım ekranını kim görmüş, kim görmemiş.
//
// Bileşenden AYRI dosyada: Tanitim.jsx'ten dışa verilseydi hızlı
// yenileme (react-refresh) bozulurdu — marka.js'in ayrı durmasının
// sebebiyle aynı.

const ANAHTAR = "mekapp.tanitim";

// Sürüm numarası, metin ciddi biçimde değişirse tanıtımı bir kez daha
// göstermek için. Artırılmadığı sürece kimse ikinci kez görmüyor.
const SURUM = "1";

// ── OKUNAMAZSA "GÖRÜLMÜŞ" SAYILIYOR ─────────────────────────────
// Gizli sekmede ve depolamanın kapalı olduğu tarayıcıda localStorage
// okuması istisna atıyor. Orada "görülmedi" demek, tanıtımı HER
// açılışta önüne koymak olurdu; giriş yapmak isteyen kullanıcı her
// seferinde bir engeli daha aşardı. Tanıtıma giriş kartındaki
// bağlantıdan zaten ulaşılıyor, o yüzden kaybolan şey yalnız
// otomatik açılış.
export function tanitimGoruldu() {
  try {
    return localStorage.getItem(ANAHTAR) === SURUM;
  } catch {
    return true;
  }
}

export function tanitimiIsaretle() {
  try {
    localStorage.setItem(ANAHTAR, SURUM);
  } catch {
    // Depolama yoksa işaretlenemiyor; tanıtım kapanıyor ve bu oturumda
    // bir daha açılmıyor (durumu Auth bileşeni tutuyor).
  }
}
