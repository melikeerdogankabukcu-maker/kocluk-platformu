// PDF sayfalarını görüntüye çevirir.
//
// ── NEDEN GÖRÜNTÜ ───────────────────────────────────────────────
// Envanterin PDF'i ekranda gösterilip üstüne yazılacak. Karalama
// tuvali (SayfaKaralama) bir GÖRÜNTÜNÜN üstüne çiziyor ve zaten
// yazılmış, denenmiş bir bileşen. PDF'i olduğu gibi gömmek (iframe,
// <embed>) tuvali üstüne koymayı imkânsız kılardı: tarayıcının kendi
// PDF görüntüleyicisi kendi kaydırmasını yönetiyor, üstündeki katman
// sayfayla birlikte kaymıyor.
//
// Sayfayı görüntüye çevirince tuval sayfanın kendisiyle aynı kutuda
// duruyor ve çizgiler ORANLI tutulduğu için (karalama.js) telefonda
// yazılan şey koçun büyük ekranında aynı yere düşüyor.
//
// ── KÜTÜPHANE GEREKTİĞİNDE YÜKLENİYOR ───────────────────────────
// pdfjs-dist megabaytlarca yer tutuyor; metinCikar.js'teki kuralın
// aynısı: dinamik import, yalnız gerçekten PDF açan indiriyor.

// Hedef genişlik. Daha büyüğü telefonda belleği zorluyor, daha küçüğü
// envanterin küçük puntolu yönergesini okunmaz yapıyor.
const HEDEF_GENISLIK = 1400;

// Üst sınır: kaza eseri yüklenmiş 300 sayfalık bir kitap tarayıcıyı
// kilitlemesin. Envanterler birkaç sayfadır.
export const EN_FAZLA_SAYFA = 30;

async function pdfjsAl() {
  const pdfjs = await import("pdfjs-dist");
  // Worker'ı Vite'ın çözebileceği biçimde veriyoruz; ayarlanmazsa
  // pdf.js kendi CDN'ini arar ve çevrimdışı ortamda sessizce takılır.
  pdfjs.GlobalWorkerOptions.workerSrc =
    new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  return pdfjs;
}

function kaynaktanParametre(kaynak) {
  if (typeof kaynak === "string") return { url: kaynak };
  if (kaynak instanceof ArrayBuffer) return { data: kaynak };
  return null;   // File ise çağıran arrayBuffer'a çeviriyor
}

// Kaç sayfa olduğunu söyler, sayfaları çizmeden. Yükleme sırasında
// pdf_sayfa'yı yazmak için: bütün sayfaları çizip atmak gereksiz iş.
export async function pdfSayfaSayisi(dosya) {
  const pdfjs = await pdfjsAl();
  const veri = dosya instanceof ArrayBuffer ? dosya : await dosya.arrayBuffer();
  const belge = await pdfjs.getDocument({ data: veri }).promise;
  const sayi = belge.numPages;
  await belge.destroy();
  return sayi;
}

// Sayfaları sırayla görüntüye çevirir.
//
// `onSayfa` her sayfa bitince çağrılıyor: bütün PDF bitene kadar
// beklemek yerine ilk sayfa gelir gelmez gösterilebilsin. Beş sayfalık
// bir formda bu, boş ekranda beklemek ile okumaya başlamak arasındaki
// fark.
export async function pdfSayfalariCiz(kaynak, { onSayfa, enFazla = EN_FAZLA_SAYFA } = {}) {
  const pdfjs = await pdfjsAl();
  const param = kaynaktanParametre(
    kaynak instanceof ArrayBuffer || typeof kaynak === "string" ? kaynak : await kaynak.arrayBuffer());
  if (!param) throw new Error("PDF kaynağı tanınmadı");

  const belge = await pdfjs.getDocument(param).promise;
  const sayfaSayisi = Math.min(belge.numPages, enFazla);
  const goruntuler = [];

  for (let i = 1; i <= sayfaSayisi; i++) {
    const sayfa = await belge.getPage(i);
    const birim = sayfa.getViewport({ scale: 1 });
    const olcek = HEDEF_GENISLIK / birim.width;
    const gorunum = sayfa.getViewport({ scale: olcek });

    const tuval = document.createElement("canvas");
    tuval.width  = Math.round(gorunum.width);
    tuval.height = Math.round(gorunum.height);
    const ctx = tuval.getContext("2d");

    // Beyaz zemin ŞART: PDF sayfası saydam geliyor ve JPEG saydamlığı
    // bilmiyor. Boyanmazsa taranmış form siyah zemine düşüyor.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, tuval.width, tuval.height);

    await sayfa.render({ canvasContext: ctx, viewport: gorunum }).promise;

    // JPEG, PNG değil: envanter sayfası çoğunlukla taranmış kâğıt ve
    // PNG'si birkaç megabayt tutuyor. 0.85 kalitede yönerge puntosu
    // okunur kalıyor.
    const veri = tuval.toDataURL("image/jpeg", 0.85);
    goruntuler.push(veri);
    onSayfa?.(veri, i, sayfaSayisi);

    // Tuvali bırak: otuz sayfada bellek birikiyor.
    tuval.width = 0;
    tuval.height = 0;
    sayfa.cleanup();
  }

  await belge.destroy();
  return goruntuler;
}

// ── KİTAP İÇİN: SAYFAYI İSTENDİĞİNDE ÇİZ ────────────────────────
// pdfSayfalariCiz bütün sayfaları sırayla çiziyor; envanterin beş
// sayfası için doğru, kitabın üç yüz sayfası için felaket: her sayfa
// birkaç yüz kilobaytlık bir görüntü ve hepsi bellekte kalıyor,
// telefon kilitleniyor.
//
// Burada belge bir kez açılıyor ve sayfa ancak GÖRÜNTÜLENECEĞİ ZAMAN
// çiziliyor. Okuyucu kapanınca belge bırakılıyor.
export async function pdfAc(kaynak, { hedefGenislik = HEDEF_GENISLIK } = {}) {
  const pdfjs = await pdfjsAl();
  const param = kaynaktanParametre(
    kaynak instanceof ArrayBuffer || typeof kaynak === "string" ? kaynak : await kaynak.arrayBuffer());
  if (!param) throw new Error("PDF kaynağı tanınmadı");

  const belge = await pdfjs.getDocument(param).promise;

  return {
    sayfaSayisi: belge.numPages,

    // no: 1'den başlayan sayfa numarası. Dönen şey dataURL.
    async ciz(no) {
      if (no < 1 || no > belge.numPages) return null;
      const sayfa = await belge.getPage(no);
      const birim = sayfa.getViewport({ scale: 1 });
      const gorunum = sayfa.getViewport({ scale: hedefGenislik / birim.width });

      const tuval = document.createElement("canvas");
      tuval.width  = Math.round(gorunum.width);
      tuval.height = Math.round(gorunum.height);
      const ctx = tuval.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, tuval.width, tuval.height);
      await sayfa.render({ canvasContext: ctx, viewport: gorunum }).promise;

      const veri = tuval.toDataURL("image/jpeg", 0.85);
      tuval.width = 0;
      tuval.height = 0;
      sayfa.cleanup();
      return veri;
    },

    async kapat() {
      try { await belge.destroy(); } catch { /* zaten kapanmış */ }
    },
  };
}
