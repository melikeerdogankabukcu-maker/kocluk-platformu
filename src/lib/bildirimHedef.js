import { bolumSekmesiniAc } from "./bolumBaglam";
import { modulSayfasiniAc } from "./moduller";

// Bildirime tıklanınca gidilecek bölüm. Uygulama tek sayfa olduğu için
// yönlendirme yerine ilgili karta kaydırıp kısa süreli vurgu yapıyoruz.
// Hedef hem bildirim türüne hem de bakan kişinin rolüne bağlı:
// "ödev yüklendi" öğretmende Ödev Kontrol'e, öğrencide takvime gider.
//
// Öğrencide artık ayrı "Görevlerim" kartı YOK; görevler Takvimim'in içinde.
// O yüzden gorev/odev bildirimleri bolum-ders'e (takvim kartı) gidiyor.
//
// Koçta hedef ÖĞRENCİ LİSTESİ. Görev atama formu bir sayfa kartı değil,
// açılır pencere — kaydırılacak bir kimliği yok zaten. Kanıt (öğrencinin
// gönderdiği dosyalar ve testler) da öğrencinin satırı açılınca orada
// görünüyor; bildirime tıklayan koç doğru yere düşüyor.
const HEDEFLER = {
  gorev:    { student: "bolum-ders", teacher: "bolum-ogrenciler" },
  odev:     { student: "bolum-ders", teacher: "bolum-ogrenciler" },
  test:     { student: "bolum-test",     teacher: "bolum-test" },
  sinav:    { student: "bolum-sinav",    teacher: "bolum-sinav" },
  ders:     { student: "bolum-ders",     teacher: "bolum-ders",  parent: "bolum-ders" },
  odeme:    { student: "bolum-ders",     teacher: "bolum-ders",  parent: "bolum-odeme" },
  baglanti: { student: "bolum-baglanti", teacher: "bolum-baglanti" },
  rozet:    { student: "bolum-rozet",    parent:  "bolum-rozet" },
  // Haftalık not: öğrencide ve velide ÖZET kartı (not şeridi orada),
  // koçta yazdığı kart. Koçun kendi yazdığı nota bildirim gitmiyor
  // ama ikinci koç yazdığında gidiyor.
  not:      { student: "bolum-haftalik-not", parent: "bolum-haftalik-not",
              teacher: "bolum-haftalik-not" },
  // Hedef görseli: öğrencide kendi panosu (kaldırıldı bildirimi),
  // koçta denetim kartı (yeni görsel bildirimi).
  hedef:    { student: "bolum-hedef-panosu", teacher: "bolum-hedef-denetimi" },
  mesaj:    { student: "bolum-mesaj",    teacher: "bolum-mesaj", parent: "bolum-mesaj" },
  // Plan bloğu tamamlandı (koça) / onaylandı-iade edildi (öğrenciye)
  plan:     { student: "bolum-plan",     teacher: "bolum-plan" },
  // Yalnızca yöneticiye gidiyor; aşağıdaki teacher→admin türetmesi bunu
  // etkilemiyor çünkü teacher anahtarı yok.
  kayit:    { admin: "bolum-rol" },
};

// Admin öğretmenin üst kümesi ve aynı paneli görüyor; bildirim hedefleri de
// aynı. Tek tek yazmak yerine türetiliyor ki yeni bir tür eklendiğinde
// admin'i güncellemeyi unutmak mümkün olmasın.
Object.values(HEDEFLER).forEach(h => { if (h.teacher) h.admin = h.teacher; });

export const bildirimHedefi = (tur, rol) => HEDEFLER[tur]?.[rol] ?? null;

// Hedefe kaydır ve kısa süre vurgula. Bölüm bulunamazsa sessizce geç.
//
// Hedef DOM'da olmayabiliyor ve bunun İKİ sebebi var:
//   · başka bir SAYFADA (panel sayfalara bölündü — moduller.js),
//   · kapalı bir SEKMEDE (bolumBaglam.js).
// İkisi de aynı deseni kullanıyor: ilgili kayıt defterinden sorup aç,
// React'in çizmesi için bir kare bekle, tekrar dene. Önce sayfa
// açılıyor — sekme o sayfa çizilmeden kayda bile girmiş olmuyor.
//
// `kalanDeneme` sonsuz döngüyü kesiyor: kayıt defterinde adı geçen ama
// hiç çizilmeyen bir hedef (veri yüzünden gizlenmiş bir bölüm) yoksa
// her karede kendini yeniden çağırırdı.
export function bolumeGit(hedefId, kalanDeneme = 4) {
  if (!hedefId) return false;
  let el = document.getElementById(hedefId);
  if (!el) {
    if (kalanDeneme <= 0) return false;
    // İkisi de çağrılıyor, `||` ile kısa devre YAPILMIYOR: sayfa
    // açıldığı turda hedefin sekmesi henüz kayıtlı değil (o Bolum
    // çizilmemişti). Kısa devre olsaydı her turda yalnız sayfa açılır,
    // sekmeye hiç sıra gelmezdi.
    const sayfaAcildi = modulSayfasiniAc(hedefId);
    const sekmeAcildi = bolumSekmesiniAc(hedefId);
    if (!sayfaAcildi && !sekmeAcildi) return false;
    requestAnimationFrame(() => bolumeGit(hedefId, kalanDeneme - 1));
    return true;
  }

  el.scrollIntoView({ behavior: "smooth", block: "center" });

  const eskiGolge = el.style.boxShadow;
  const eskiGecis = el.style.transition;
  el.style.transition = "box-shadow .25s ease";
  el.style.boxShadow  = "0 0 0 3px rgba(15,110,86,0.45)";
  setTimeout(() => {
    el.style.boxShadow = eskiGolge;
    setTimeout(() => { el.style.transition = eskiGecis; }, 300);
  }, 1600);
  return true;
}
