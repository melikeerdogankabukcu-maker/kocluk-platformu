// ── MARKA RENKLERİ ──────────────────────────────────────────────
//
// Uygulama simgesinin kendi renkleri (MKup_ikon_seti/BENIOKU.txt).
//
// tasarim.js'te DEĞİL: oradakiler arayüz belirteçleri ve rolle,
// kullanıcının palet seçimiyle değişiyor. Bunlar marka: simgede,
// favicon'da ve mağaza görselinde ne varsa o, ve değişmiyor.
//
// Kendi dosyasında çünkü hem bir bileşen (MkupIsareti) hem de
// palet tablosu (theme.js) okuyor; bileşen dosyasından dışa
// verilince hızlı yenileme (react-refresh) bozuluyor.
export const MARKA = {
  zemin: "#1E2BA6",   // ultramarin — simgenin zemini, varsayılan palet
  kup:   "#FF4B4B",   // "m üssü küp"teki kırmızı küp; çevresi beyaz konturlu
};
