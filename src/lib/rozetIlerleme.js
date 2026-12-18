// ── ROZET İLERLEMESİ — GÖSTERİM TARAFI ──────────────────────────
//
// Koşullar ve eşikler BURADA DEĞİL: `rozet_kurallari` tablosunda ve
// oradan `rozet_ilerlemesi` ile geliyor (bkz.
// rozet_ilerlemesi_migration.sql). Burada yalnız o sayıların nasıl
// cümleye döküleceği var.
//
// Eşikleri buraya kopyalamak en kolay yoldu ve en kötüsü olurdu:
// iki liste zamanla ayrışır, öğrenci "1 görev kaldı" görür ama rozet
// gelmez. Aynı tuzağa müfredat eşleştirmede düşülmüştü.

// Ölçüt adı → cümlede geçecek sözcük. Türkçede sayıdan sonra tekil
// kullanılıyor ("3 görev", "3 görevler" değil), o yüzden çoğul yok.
const OLCUT_ADI = {
  gorev:         "görev",
  test:          "test kaydı",
  odev:          "onaylı ödev",
  ders:          "ders",
  sinav:         "deneme",
  blok:          "plan bloğu",
  tam_hafta:     "eksiksiz hafta",
  en_yuksek_net: "net",
  xp:            "puan",
};

// Kaç birim kaldı. Eşiği geçmişse 0.
export const kalanMiktar = (s) =>
  Math.max(0, Number(s?.esik ?? 0) - Number(s?.mevcut ?? 0));

// "3 görev daha" — net gibi ondalıklı olabilen ölçütlerde sayı
// yuvarlanıyor; "12.5 net daha" cümlesi okunmuyor.
export function kalanMetni(satir) {
  const kalan = kalanMiktar(satir);
  if (kalan <= 0) return null;
  const ad = OLCUT_ADI[satir.olcut] ?? "adım";
  const sayi = Number.isInteger(kalan) ? kalan : Math.ceil(kalan);
  return `${sayi.toLocaleString("tr-TR")} ${ad} daha`;
}

// Kazanılmamışlar arasında eşiğe EN YAKIN olan. Motive edici cümle
// bundan kuruluyor: ulaşılamayacak kadar uzak bir rozeti göstermek
// teşvik değil, tersi.
//
// `xp` bilerek dışarıda bırakılmıyor ama en yakın seçilirken
// dezavantajlı: puan eşikleri yüzlerce, yani görev/test rozetleri
// varken öne geçmiyor. Yalnız hepsi bittiğinde kalıyor.
export function enYakinRozet(ilerleme = []) {
  const adaylar = ilerleme
    .filter((s) => !s.kazanildi && kalanMiktar(s) > 0)
    .sort((a, b) => kalanMiktar(a) - kalanMiktar(b));
  return adaylar[0] ?? null;
}

// Satırları koda göre aramak için. `rozet_ilerlemesi` yalnız
// SAYILABİLEN rozetleri döndürüyor (net artışı, program bitirme gibi
// durum rozetleri orada yok), o yüzden her rozet kodunun karşılığı
// olmayabiliyor — çağıran taraf null'a hazır olmalı.
export const ilerlemeHaritasi = (ilerleme = []) =>
  Object.fromEntries(ilerleme.map((s) => [s.kod, s]));
