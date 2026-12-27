// ── MODÜL KAYDI ─────────────────────────────────────────────────
//
// Paneller tek bir dev bileşendi: StudentDashboard 1448, Teacher 1297
// satır, hepsi tek rotada alt alta. Üç ayrı istek aynı eksikten
// doğuyor ve üçü de aynı şeye ihtiyaç duyuyor:
//
//   · bölümler sayfalara dağılsın          (tek ekran çok karışık)
//   · bölümlerin yeri değiştirilebilsin    (kullanıcı sıralasın)
//   · pakete göre bölüm gizlensin          (öğrenci / koç / kurum)
//
// Üçü de "bölüm" diye adreslenebilir bir birim istiyor. Bu dosya o
// birimi tanımlıyor: her bölüm bir kayıt satırı oluyor, üç özellik de
// aynı listeden okuyor. Kayıt kurulmasaydı aynı iş üç kez yazılırdı.
//
// ── BİLEŞEN DEĞİL, HAZIR İÇERİK ─────────────────────────────────
// Kayıttaki `icerik` bir bileşen türü değil, çizilmiş JSX. Bileşen
// tutsaydık her modülün propları kayda taşınırdı: StudentDashboard'daki
// onlarca state (tasks, profile, haftaPlani...) tek tek aktarılacaktı.
// İçeriği panel kendi kurup kayda veriyor; kayıt yalnız "hangi bölüm,
// nerede, kime" sorusunu yanıtlıyor.

// ── SAYFA KAYIT DEFTERİ ─────────────────────────────────────────
// Bildirimler `bolum-test`, `bolum-sinav` gibi kimliklere kaydırıyor.
// Bölümler sayfalara dağılınca BAŞKA SAYFADAKİ bölüm DOM'da hiç
// bulunmuyor — sekmelerde yaşanan sorunun aynısı (bkz. bolumBaglam.js).
// Bildirime tıklayan kullanıcı için hiçbir şey olmaz, hata da görünmez.
//
// Panel, hangi hedef kimliğinin hangi sayfada olduğunu buraya yazıyor;
// `bolumeGit` önce sayfayı açıyor, sonra sekmeyi, sonra kaydırıyor.
// Simgeler tek sozlukten: kart baslıklarıyla aynı yerden okunuyor,
// yoksa "gelişim" sayfa şeridinde bir, kart başlığında başka bir
// simgeyle çıkabilirdi.
import { SIMGE } from "./tasarim";

export const sayfaSahibi = new Map();   // hedefId -> sayfayı açan fonksiyon

// Panelin kendi sayfa geçişi. Üst bar panellerin DIŞINDA (App.jsx)
// çiziliyor ve sayfayı değiştirmesi gerekiyor: addaki "melike"ye
// basınca profil açılmalı. Adres parçasını elle yazmak işe yaramaz —
// useSayfa yalnız popstate dinliyor, location.hash atamak hashchange
// doğuruyor ve sayfa değişmezdi.
let sayfaGecisi = null;

export function panelSayfasinaGit(id) {
  if (!sayfaGecisi) return false;
  sayfaGecisi(id);
  return true;
}

export function modulSayfasiniAc(hedefId) {
  const ac = sayfaSahibi.get(hedefId);
  if (!ac) return false;
  ac();
  return true;
}

// Panelin kayıt defterine yazdığı girdileri toplu kurar ve kaldırır.
// useEffect içinden çağrılıyor.
export function sayfalariKaydet(moduller, sayfayaGit) {
  sayfaGecisi = sayfayaGit;
  const kimlikler = [];
  moduller.forEach(m => {
    (m.hedefler ?? []).forEach(h => {
      sayfaSahibi.set(h, () => sayfayaGit(m.sayfa));
      kimlikler.push(h);
    });
  });
  return () => {
    kimlikler.forEach(k => sayfaSahibi.delete(k));
    if (sayfaGecisi === sayfayaGit) sayfaGecisi = null;
  };
}

// ── SÜZME ───────────────────────────────────────────────────────
// `roller` ve `paketler` boş bırakılırsa modül herkese açık. Açıkça
// yazılmış bir liste varsa yalnız oradakiler görüyor.
//
// `gorunur` ayrıca çalışıyor: veriye bağlı gizleme (ör. koçu olmayan
// öğrencide "Koçlarım") panelin kendi bileceği iş.
export function modulleriSuz(moduller, { rol, paket } = {}) {
  return (moduller ?? []).filter(m => {
    if (!m || !m.icerik) return false;
    if (m.gorunur === false) return false;
    if (m.roller?.length && rol && !m.roller.includes(rol)) return false;
    if (m.paketler?.length && paket && !m.paketler.includes(paket)) return false;
    return true;
  });
}

// ── SIRALAMA ────────────────────────────────────────────────────
// Kullanıcının kendi sırası (5 numaralı madde) buradan okunacak.
// Sıra listesi kısmi olabiliyor: kaydedilmiş sırada adı geçmeyen
// modüller — sonradan eklenen bir bölüm — kendi yerlerinde kalıyor,
// listenin sonuna atılmıyorlar. Atılsalardı yeni bir bölüm eklendiğinde
// eski kullanıcıların panelinde en altta belirirdi.
export function modulleriSirala(moduller, sira) {
  if (!sira?.length) return moduller;
  const yer = new Map(sira.map((id, i) => [id, i]));
  return [...moduller].sort((a, b) => {
    const ai = yer.get(a.id), bi = yer.get(b.id);
    if (ai == null && bi == null) return 0;
    if (ai == null) return 1;
    if (bi == null) return -1;
    return ai - bi;
  });
}

// ── SIRA DÜZENLEME ──────────────────────────────────────────────
// Kaydedilen sıra TEK bir düz liste: bütün sayfaların modülleri aynı
// dizide. Sayfa başına ayrı liste tutulmadı çünkü `modulleriSirala`
// zaten düz bir liste bekliyor ve `sayfaModulleri` sonradan sayfaya
// göre süzüyor — düz sıra her sayfaya kendiliğinden yansıyor. Sayfa
// başına nesne tutsaydık aynı bilgi iki biçimde dolaşırdı.
//
// Geniş ekranda aynı düz sıra İKİ SÜTUNA yansıyor: modül sütun
// değiştirmiyor, sütununun içinde yer değiştiriyor. Telefonda tek
// sütun olduğu için sıra göründüğü gibi.

// Listede bir öğeyi bir basamak taşır. Sınırda listeyi aynen
// döndürüyor; "ilk mi, son mu" kontrolü her çağrı yerinde
// tekrarlanmasın.
export function tasi(liste, indeks, yon) {
  const hedef = indeks + yon;
  if (indeks < 0 || indeks >= liste.length) return liste;
  if (hedef < 0 || hedef >= liste.length) return liste;
  const yeni = [...liste];
  [yeni[indeks], yeni[hedef]] = [yeni[hedef], yeni[indeks]];
  return yeni;
}

// Bir sayfanın yeni sırasını TAM listeye işler.
//
// Sayfanın modülleri tam listede nerede başlıyorsa yeni sıra oraya
// blok olarak yazılıyor; başka sayfaların modüllerine dokunulmuyor.
// Yeni sırayı listenin sonuna eklemek daha kolaydı ama o zaman bir
// sayfayı düzenlemek, hiç düzenlenmemiş sayfaların sırasını da
// değiştirirdi.
export function sayfaSirasiniUygula(tamSira, yeniSayfaSirasi) {
  const kume = new Set(yeniSayfaSirasi);
  const sonuc = [];
  let yazildi = false;
  (tamSira ?? []).forEach(id => {
    if (!kume.has(id)) { sonuc.push(id); return; }
    // Sayfanın ilk modülünün yerine bütün blok konuyor, kalan
    // girdileri atlanıyor.
    if (!yazildi) { sonuc.push(...yeniSayfaSirasi); yazildi = true; }
  });
  // Tam sırada bu sayfadan hiç modül yoksa (ilk düzenleme) sona.
  if (!yazildi) sonuc.push(...yeniSayfaSirasi);
  return sonuc;
}

// Modülleri sayfaya ve sütuna göre ayırır.
export function sayfaModulleri(moduller, sayfaId) {
  const buSayfa = moduller.filter(m => m.sayfa === sayfaId);
  return {
    ana: buSayfa.filter(m => m.sutun !== "yan"),
    yan: buSayfa.filter(m => m.sutun === "yan"),
  };
}

// Hangi sayfalarda gerçekten modül var. Boş bir sayfanın şeritte
// görünmemesi gerekiyor: tıklanınca boş ekran açılırdı.
export function doluSayfalar(sayfalar, moduller) {
  const dolu = new Set(moduller.map(m => m.sayfa));
  return sayfalar.filter(s => dolu.has(s.id));
}

// ── SAYFALAR ────────────────────────────────────────────────────
// Telefonda alt şeride dört–beş sekme sığıyor; belirleyici olan sekme
// sayısı değil ETİKET UZUNLUĞU. 375 piksel genişlikte beş sekme
// sekme başına ~75 piksel bırakıyor, "Öğrenciler" oraya sığan en uzun
// kelime. Daha uzun bir etiket üç nokta ile kesilir.
export const OGRENCI_SAYFALARI = [
  { id: "bugun",    ad: "Bugün",    simge: SIMGE.bugun },
  { id: "calisma",  ad: "Çalışma",  simge: SIMGE.calisma },
  { id: "gelisim",  ad: "Gelişim",  simge: SIMGE.gelisim },
  // "Sosyal": sayfa artık yalnız mesaj değil, bağlantıları da taşıyor
  // (koçlarım/velilerim). "İletişim" o ikinciyi kapsamıyordu.
  { id: "iletisim", ad: "Sosyal",   simge: SIMGE.iletisim },
  { id: "profil",   ad: "Profil",   simge: SIMGE.profil },
];

// Koçta da beş sayfa ve sonuncusu yine profil. İki panelde aynı
// yerde durması önemli: profil (ve içindeki hesap silme) öğrencide
// sayfa, koçta açılır pencere olsaydı aynı şey iki ayrı yerde
// aranırdı. Koçta sayfa yönetim sekmelerini de taşıyor, çünkü
// yöneticinin kurum/kullanıcı/denetim işleri de "ayarlar" demek.
export const KOC_SAYFALARI = [
  { id: "ogrenciler", ad: "Öğrenciler", simge: SIMGE.ogrenciler },
  { id: "planlama",   ad: "Planlama",   simge: SIMGE.planlama },
  { id: "olcme",      ad: "Ölçme",      simge: SIMGE.olcme },
  { id: "iletisim",   ad: "Sosyal",     simge: SIMGE.iletisim },
  { id: "yonetim",    ad: "Profil",     simge: SIMGE.yonetim },
];
