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
 * Kayıt formunda sınıf seçilince hedef sınavın ÖN DOLDURULAN değeri.
 *
 * Çoğu öğrenci için tek bir karar kalsın diye var: 8. sınıf seçen
 * birine ayrıca "hedefin LGS mi?" diye sormak gereksiz. Ama değer
 * kilitli değil — KPSS/DGS adayı bir sınıfta olmadığı için onun yolu
 * açık kalmalı, "Mezun" seçip hedefini kendisi değiştirebiliyor.
 *
 * 5 ve 6 boş dönüyor: o müfredatlar `exam_topics`'te yok, uydurma bir
 * hedef yazmak yanlış süzmeye yol açardı.
 */
export function sinifinVarsayilanSinavi(sinif) {
  const s = String(sinif ?? "").trim();
  if (s === "7") return "7. Sınıf";
  if (s === "8") return "LGS";
  if (["9", "10", "11", "12", "Mezun"].includes(s)) return "YKS";
  return "";
}

/**
 * Öğrencinin sınavları, ELDEKİ müfredatlardan bağımsız olarak.
 * `null` = bilinmiyor (sınıf da hedef sınav da yok ya da tanınmıyor).
 *
 * Program eşleştirmesi bunu kullanıyor: orada "elde olan türler" diye
 * bir liste yok, programın kendi etiketiyle karşılaştırılıyor.
 */
export function istenenSinavlar(profil) {
  return (
    SINAVDAN[profil?.hedef_sinav?.trim()] ??
    SINIFTAN[String(profil?.grade ?? "").trim()] ??
    null
  );
}

/**
 * @param profil      student_profiles satırı (ya da null)
 * @param tumTurler   Elde olan bütün müfredat türleri (TopicsContext'ten)
 * @returns `tumTurler`in, öğrenciye uyan ve ONUN sırasını koruyan alt kümesi
 */
export function ogrencininSinavlari(profil, tumTurler = []) {
  const istenen = istenenSinavlar(profil);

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


// ── HAZIR PROGRAM EŞLEŞTİRMESİ ──────────────────────────────────
// `study_programs.sinavlar` ve `siniflar` dizileri. İkisi de NULL
// olabilir ve NULL "kısıtsız" demek — koçun kendi yazdığı programlar
// böyle ve geriye dönük gizlenmemeli.

const dizi = (d) => (Array.isArray(d) ? d.filter(Boolean) : []);

/**
 * Program bu öğrenciye uygun mu?
 *
 * Kural, süzmenin genel kuralıyla aynı: BİLMİYORSAK ENGELLEMİYORUZ.
 * Programın etiketi yoksa ya da öğrencinin düzeyi girilmemişse uygun
 * sayılıyor. Engellemek yalnız iki taraf da biliniyor ve
 * çakışıyorsa.
 */
export function programUygunMu(program, profil) {
  const sinavlar = dizi(program?.sinavlar);
  const siniflar = dizi(program?.siniflar);
  if (sinavlar.length === 0 && siniflar.length === 0) return true;

  // Sınıf, sınavdan DAHA DAR bir ölçüt: "cizelge-9-sinif" programının
  // sınavı TYT+AYT ama 12. sınıf öğrencisine atanmamalı. O yüzden
  // sınıf kısıtı varsa önce o bakılıyor.
  const sinif = String(profil?.grade ?? "").trim();
  if (siniflar.length > 0 && sinif && !siniflar.includes(sinif)) return false;

  const istenen = istenenSinavlar(profil);
  if (sinavlar.length > 0 && istenen && !sinavlar.some(t => istenen.includes(t))) {
    return false;
  }

  return true;
}

/** Programın neden uygun olmadığını söyleyen kısa metin (uygunsa null). */
export function programUyumsuzlugu(program, profil) {
  if (programUygunMu(program, profil)) return null;

  const siniflar = dizi(program?.siniflar);
  const sinif = String(profil?.grade ?? "").trim();
  if (siniflar.length > 0 && sinif && !siniflar.includes(sinif)) {
    const adlar = siniflar.map(g => (g === "Mezun" ? "mezun" : `${g}. sınıf`));
    return `${adlar.join(" / ")} programı`;
  }

  const sinavlar = dizi(program?.sinavlar);
  return sinavlar.length > 0 ? `${sinavlar.join(" / ")} programı` : "farklı düzey";
}

/**
 * Birden çok öğrenciye birden atanıyorsa (grup): program HEPSİNE
 * uygun olmalı. Biri için uygunsuzsa grup ataması o öğrenciye yanlış
 * programı verirdi.
 */
export function programGrubaUygunMu(program, profiller = []) {
  if (profiller.length === 0) return true;
  return profiller.every(pr => programUygunMu(program, pr));
}
