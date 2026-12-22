// Öğrencinin sınıfı ve hedef sınavından, ona uyan müfredat türleri.
//
// ── NEDEN AYRI BİR DOSYA ────────────────────────────────────────
// Aynı kural dört yerde lazım: test kaydı formu, çalışma bloğu formu,
// konu seçimi ve (sıradaki iş) programı seviyeye göre atama. Her
// birinde ayrı yazılsaydı dördü birbirinden ayrı düşerdi.
//
// ── TEMEL KURAL: BİLMİYORSAK GİZLEMİYORUZ ───────────────────────
// Sınıf da hedef sınav da boşsa HEPSİ dönüyor. Öğrencinin profili
// eksik diye önüne boş bir liste koymak, süzmenin kendisinden daha
// büyük bir arıza olurdu.

// Hedef sınav NE DEDİYSE o geçerli: öğrencinin kendi beyanı,
// sınıfından çıkarılan tahminden önce gelir.
//
// 'AYT' seçen öğrenci TYT'yi de çözüyor — YKS iki oturum ve TYT
// puanı AYT'ye de giriyor. Bu yüzden AYT tek başına değil.
const SINAVDAN = {
  "TYT":      ["TYT"],
  "AYT":      ["TYT", "AYT"],
  "YKS":      ["TYT", "AYT"],
  "LGS":      ["LGS"],
  "7. Sınıf": ["7. Sınıf"],
  "KPSS":     ["KPSS"],
  "DGS":      ["DGS"],
};

// Sınıftan çıkarım. 5 ve 6 bilerek YOK: o sınıfların müfredatı
// `exam_topics`'te bulunmuyor, dolayısıyla onlara süzme uygulamak
// listeyi boşaltırdı. Onlar "hepsi" dalına düşüyor.
const SINIFTAN = {
  "7":     ["7. Sınıf"],
  "8":     ["LGS"],
  "9":     ["TYT", "AYT"],
  "10":    ["TYT", "AYT"],
  "11":    ["TYT", "AYT"],
  "12":    ["TYT", "AYT"],
  "Mezun": ["TYT", "AYT"],
};

/**
 * @param profil      student_profiles satırı (ya da null)
 * @param tumTurler   Elde olan bütün müfredat türleri (TopicsContext'ten)
 * @returns `tumTurler`in, öğrenciye uyan ve ONUN sırasını koruyan alt kümesi
 */
export function ogrencininSinavlari(profil, tumTurler = []) {
  const istenen =
    SINAVDAN[profil?.hedef_sinav?.trim()] ??
    SINIFTAN[String(profil?.grade ?? "").trim()] ??
    null;

  if (!istenen) return tumTurler;

  // Sıra `tumTurler`den geliyor (TopicsContext'teki TUR_SIRASI), bu
  // dosyadaki dizilerden değil: tür sırası tek yerde tanımlı kalsın.
  const suzulmus = tumTurler.filter(t => istenen.includes(t));

  // Hedefi olan ama o müfredat elde olmayan öğrenci (ör. veritabanında
  // henüz KPSS konusu yoksa) boş liste görmesin.
  return suzulmus.length > 0 ? suzulmus : tumTurler;
}

/** Süzme gerçekten bir şey eliyor mu? "Tümünü göster" düğmesi buna bakıyor. */
export function suzmeEtkiliMi(profil, tumTurler = []) {
  return ogrencininSinavlari(profil, tumTurler).length < tumTurler.length;
}

/** Kullanıcıya süzmenin neye dayandığını söyleyen kısa metin. */
export function suzmeGerekcesi(profil) {
  const hedef = profil?.hedef_sinav?.trim();
  if (SINAVDAN[hedef]) return `hedef sınav: ${hedef}`;
  const sinif = String(profil?.grade ?? "").trim();
  if (SINIFTAN[sinif]) return sinif === "Mezun" ? "mezun" : `${sinif}. sınıf`;
  return null;
}
