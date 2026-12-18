// ── YAPILMAYAN İŞLER İÇİN HATIRLATMA ────────────────────────────
//
// Bekleyen işler K.3. Karar verilen ton: **sakin bir hatırlatma,
// hedefe yönelik ve motive edici.** Suçlama yok, sayı dökümü yok.
// "Üç görevini yapmadın" değil, "hedefine giden yolda şunlar seni
// bekliyor".
//
// ── NEDEN AYRI DOSYA ────────────────────────────────────────────
// Burada React yok: ne zaman gösterileceği ve ne yazacağı saf
// işlevler. Eşik ve metin kararları gözle doğrulanabilir bir yerde
// duruyor, ekranın içine gömülü değil — ve aynı mantık koç tarafında
// da kullanılıyor.
//
// ── POP-UP'IN TUZAĞI ────────────────────────────────────────────
// Her açılışta çıkan uyarı KAPATILMAYI ÖĞRETİR ve üçüncü günden
// sonra okunmaz. Üç kural bunu engelliyor:
//   1. Yalnız SON TARİHİ GEÇMİŞ iş varsa çıkıyor. Bekleyen iş normal,
//      gecikmiş iş bir sinyal.
//   2. Günde en fazla bir kez.
//   3. "Sonra" denince o gün bir daha çıkmıyor.
// `AnaEkranaEkle` aynı sorunu aynı kalıpla çözüyor.

const ANAHTAR = "mekapp.hatirlatma";

// ── GÜNÜN DAMGASI ───────────────────────────────────────────────
// Yerel tarih kullanılıyor, toISOString DEĞİL: UTC'ye çevirmek
// Türkiye saatinde gece yarısından sonraki üç saatte günü bir geri
// kaydırıyor ve hatırlatma aynı gün iki kez çıkabiliyordu.
// (Aynı tuzak lib/calismaPlani.js'te de not edilmiş.)
export const gunDamgasi = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Depolama okunamazsa (gizli sekme) "bugün gösterildi" sayılıyor.
// Tersi, hatırlatmayı HER açılışta önüne koymak olurdu — tam da
// kaçınmak istediğimiz şey.
export function bugunGosterildiMi(bugun = gunDamgasi()) {
  try {
    return localStorage.getItem(ANAHTAR) === bugun;
  } catch {
    return true;
  }
}

export function bugunGosterildi(bugun = gunDamgasi()) {
  try {
    localStorage.setItem(ANAHTAR, bugun);
  } catch {
    // Depolama yoksa işaretlenemiyor; bu oturumda kapalı kalması
    // bileşenin kendi durumuna bağlı.
  }
}

// ── GECİKMİŞ İŞLER ──────────────────────────────────────────────
// Son tarihi BUGÜNDEN ÖNCE olan ve tamamlanmamış görevler.
// Bugün son tarihli olan gecikmiş SAYILMIYOR: günün henüz
// bitmediği bir işi gecikmiş ilan etmek haksız olurdu.
//
// Tarihsiz görevler de dışarıda: son tarihi olmayan bir iş
// gecikemez.
export function gecikmisIsler(gorevler = [], bugun = gunDamgasi()) {
  return gorevler
    .filter((g) => !g.is_done && g.due_date && g.due_date < bugun)
    .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));
}

// ── HEDEF CÜMLESİ ───────────────────────────────────────────────
// Öğrencinin kendi hedefi varsa hatırlatma ona bağlanıyor; istenen
// "hedeflere yönelik motive edici" ton tam olarak bu. Hedef
// girilmemişse cümle hedefsiz kuruluyor — uydurma bir hedef
// yazmaktansa sade kalması iyi.
export function hedefCumlesi(profil) {
  if (!profil) return null;
  const parcalar = [
    profil.hedef_siralama
      ? `${Number(profil.hedef_siralama).toLocaleString("tr-TR")}. sıralama`
      : null,
    profil.hedef_puan ? `${profil.hedef_puan} puan` : null,
  ].filter(Boolean);

  if (parcalar.length === 0) return profil.hedef_sinav || null;
  const hedef = parcalar.join(" · ");
  return profil.hedef_sinav ? `${profil.hedef_sinav} · ${hedef}` : hedef;
}

// Hatırlatmanın gövde cümlesi. Sayı veriyor ama YARGI vermiyor:
// kaç iş beklediğini bilmek gerekiyor, "geciktirdin" demek
// gerekmiyor.
export function hatirlatmaMetni(adet, profil) {
  const hedef = hedefCumlesi(profil);
  return hedef
    ? `${hedef} hedefin için bekleyen ${adet} iş var.`
    : `Seni bekleyen ${adet} iş var.`;
}

// ── GÖSTERİLSİN Mİ ──────────────────────────────────────────────
// Tek karar noktası; bileşen bunu çağırıp sonucuna uyuyor.
export function hatirlatmaGerekli(gorevler, { bugun = gunDamgasi() } = {}) {
  if (bugunGosterildiMi(bugun)) return [];
  return gecikmisIsler(gorevler, bugun);
}

// ── KOÇ TARAFI ──────────────────────────────────────────────────
// "Bu hafta üç öğrencin geride" — koçun tek tek bakmasına gerek
// kalmasın. Aynı gecikme tanımı kullanılıyor; iki yerde iki farklı
// "gecikmiş" tanımı olsaydı koçun gördüğüyle öğrencinin gördüğü
// ayrışırdı.
//
// Dönüş: [{ ogrenci, gecikmis, enEski }] — yalnız gecikmesi olanlar,
// çoktan aza.
export function geriKalanlar(ogrenciler = [], gorevler = [], bugun = gunDamgasi()) {
  const gecikmis = gecikmisIsler(gorevler, bugun);
  const sayac = new Map();
  for (const g of gecikmis) {
    const o = sayac.get(g.student_id) ?? { adet: 0, enEski: g.due_date };
    o.adet += 1;
    if (String(g.due_date) < String(o.enEski)) o.enEski = g.due_date;
    sayac.set(g.student_id, o);
  }

  return ogrenciler
    .map((o) => {
      const v = sayac.get(o.id);
      return v ? { ogrenci: o, gecikmis: v.adet, enEski: v.enEski } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.gecikmis - a.gecikmis);
}

// "3 gün" / "2 hafta" — gün sayısı büyüdükçe okunabilirlik düşüyor.
export function gecikmeSuresi(sonTarih, bugun = gunDamgasi()) {
  const gun = Math.round(
    (new Date(`${bugun}T00:00:00`) - new Date(`${sonTarih}T00:00:00`)) / 86400000
  );
  if (gun <= 0) return "";
  if (gun === 1) return "dün";
  if (gun < 14) return `${gun} gün önce`;
  const hafta = Math.floor(gun / 7);
  return `${hafta} hafta önce`;
}
