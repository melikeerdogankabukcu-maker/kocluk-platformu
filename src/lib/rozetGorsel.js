import { ROZETLER } from "./badges";

// ── ROZETLERİN GÖRSEL DİLİ (bekleyen işler K.4b) ────────────────
//
// Rozetler emojiydi. Emoji üç sorunu birden taşıyor: her işletim
// sisteminde başka çiziliyor (öğrencinin telefonundaki 🏋️ ile
// koçun bilgisayarındaki aynı rozet değil), markayla hiçbir ilgisi
// yok, ve kazanılmışla kilitli arasındaki farkı yalnız opaklık
// anlatıyordu.
//
// ── NEDEN 27 AYRI ÇİZİM DEĞİL ───────────────────────────────────
// Her rozete özgün bir illüstrasyon en gösterişlisi olurdu ve
// burada yapılacak iş değil: 27 elle çizilmiş SVG'yi kod içinde
// üretmek hem kötü görünür hem de her yeni rozet bir çizim işi
// hâline gelirdi.
//
// Onun yerine bir SİSTEM: madalyon biçimi sabit, içindeki simge
// GRUBU anlatıyor (görev, test, sınav...), rengi ise aynı gruptaki
// KAÇINCI basamak olduğunu. "Düzenli" ile "Yılmaz" aynı ailenin
// iki basamağı olduğunu bir bakışta söylüyor — emoji listesinde
// (📋 ve 💪) söylemiyordu.
//
// Yeni rozet eklemek çizim işi değil: grubu belli olan her rozet
// kendiliğinden doğru madalyonu alıyor.

// Grup → madalyonun içindeki geometrik simge. Tek renk, çizgi
// ağırlıkları eşit; hepsi 24x24 kutuda çiziliyor.
export const GRUP_SIMGESI = {
  "Görev":   "onay",
  "Test":    "hedef",
  "Ödev":    "belge",
  "Ders":    "saat",
  "Sınav":   "grafik",
  "Plan":    "takvim",
  "Program": "bayrak",
  "Seviye":  "yildiz",
  "Diğer":   "yildiz",
};

// Basamak renkleri. Altın/gümüş/bronz yerine markanın kendi
// tonları: ultramarin ailesi. Metalik taklit etmek, uygulamanın
// geri kalanının yanında yapıştırma durur.
export const BASAMAKLAR = [
  { ad: "bronz",  halka: "#B4762F", zemin: "#FBF1E3", yazi: "#7A4D17" },
  { ad: "gumus",  halka: "#6E7A96", zemin: "#EFF2F8", yazi: "#3E4761" },
  { ad: "altin",  halka: "#1E2BA6", zemin: "#E8EAFA", yazi: "#141C72" },
];

// ── BASAMAK: GRUP İÇİNDEKİ SIRADAN, ORANSAL ─────────────────────
//
// Sıra badges.js'teki tanım sırası ve o sıra eşik sırası
// (ilk_gorev → gorev_10 → gorev_50 → gorev_100). Eşiği buraya
// KOPYALAMIYORUZ: eşikler `rozet_kurallari` tablosunda ve tek
// kaynak orası (rozet_ilerlemesi_migration.sql). İki yere yazılmış
// bir eşik ayrışır.
//
// İlk hâl basamağı doğrudan sıradan alıyordu (0.→bronz, 1.→gümüş,
// 2. ve sonrası→altın). Kontak sayfasında görüldü: yedi üyeli
// "Sınav" grubunun BEŞİ aynı altın madalyonu alıyor ve liste
// düzleşiyor — emoji listesinin sorununun başka kılığı.
//
// Oran, grubun uzunluğundan bağımsız olarak üç basamağa eşit
// dağıtıyor: iki üyeli grupta bronz+altın, yedi üyelide 2-2-3.
const BASAMAK_NO = (() => {
  const gruplar = {};
  for (const [kod, r] of Object.entries(ROZETLER)) {
    (gruplar[r.grup] ??= []).push(kod);
  }
  const out = {};
  for (const kodlar of Object.values(gruplar)) {
    const n = kodlar.length;
    kodlar.forEach((kod, i) => {
      out[kod] = n <= 1 ? 0
        : Math.min(Math.floor((i * BASAMAKLAR.length) / n), BASAMAKLAR.length - 1);
    });
  }
  return out;
})();

export function basamak(kod) {
  return BASAMAKLAR[BASAMAK_NO[kod] ?? 0];
}

// Madalyonun altındaki nokta sayısı: grubun kaçıncı basamağı.
// Renk tek ayırt edici olamaz (renk körlüğü) ve aynı gruptaki
// komşu rozetler aynı rengi paylaşabiliyor.
export const basamakNo = (kod) => (BASAMAK_NO[kod] ?? 0) + 1;

export function grupSimgesi(kod) {
  const grup = ROZETLER[kod]?.grup ?? "Diğer";
  return GRUP_SIMGESI[grup] ?? "yildiz";
}
