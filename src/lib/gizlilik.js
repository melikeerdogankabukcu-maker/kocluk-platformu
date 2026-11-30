// Yürürlükteki gizlilik metni sürümü.
//
// SQL tarafındaki eşi: public.gizlilik_surumu() (kvkk_onay_migration.sql).
// Metin değişince İKİSİ BİRDEN artırılmalı. Ayrışırlarsa olan şey
// fazladan bir onay ekranı — veri kaybı ya da açık kalan kapı değil,
// o yüzden tek kaynağa indirgemek için ekstra bir sorgu atılmıyor.
//
// Damgayı sunucu basıyor: istemci yalnızca "onay güncel mi" sorusunu
// yanıtlamak için bu sabiti kullanıyor.
export const GIZLILIK_SURUM = "1.0";

export const GIZLILIK_YOLU = "/gizlilik.html";

// Kullanıcının onayı yürürlükteki metne mi verilmiş?
//
// Profil okuması hata verdiğinde (sütun yok, geçici arıza) buraya
// `undefined` geliyor. O durumda kapı AÇILIYOR: geçici bir aksaklık
// yüzünden mevcut kullanıcıyı kendi uygulamasından kilitlemek,
// koruduğu şeyden büyük zarar verir. App.jsx'teki onay kapısı da
// aynı ilkeyle yazılmış.
export function onayGuncelMi(profil) {
  if (!profil || profil.yok) return true;          // kapıyı başka kat tutuyor
  if (profil.kvkk_surum === undefined) return true; // okunamadı
  return profil.kvkk_surum === GIZLILIK_SURUM && !!profil.kvkk_onay_tarihi;
}
