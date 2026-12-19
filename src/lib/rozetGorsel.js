import { ROZETLER } from "./badges";

// ── ROZET RENKLERİ (bekleyen işler K.4b) ────────────────────────
//
// Her rozetin kendi rengi var; çizimi `RozetSimgesi` taşıyor.
//
// ── NEDEN GRUBA GÖRE TEK RENK DEĞİL ─────────────────────────────
// İlk hâl grubu bir simgeye, sırayı üç basamak rengine
// indirmişti. Tutarlıydı ve bakımı ucuzdu ama kullanıcının
// tespiti doğru çıktı: **emojiler daha motive ediciydi**. Rozetin
// çekiciliği kendine özgü olmasından geliyor; "Yılmaz" ile
// "Düzenli"yi aynı resme indirmek o özgünlüğü siliyordu. Rozet
// tutarlı olmak için değil, istenmek için var.
//
// Renkler konuya göre: filiz yeşil, alev turuncu, madalya kendi
// metali. Öğrenci rozeti renginden de tanıyor.
//
// ── ÜÇLÜ ────────────────────────────────────────────────────────
//   ana    çizginin ve dolu alanların rengi
//   ikinci vurgu (ikinci katman, detay)
//   zemin  madalyonun yumuşak diski
//
// Zemin her zaman ananın çok açık hâli: diskler yan yana
// dizildiğinde sayfa alacalı görünmesin.

const RENKLER = {
  // Görev — büyüme ve güç
  ilk_gorev:     { ana: "#2E9E5B", ikinci: "#8B5E34", zemin: "#E9F7EF" },
  gorev_10:      { ana: "#3B7DD8", ikinci: "#2E9E5B", zemin: "#E8F1FC" },
  gorev_50:      { ana: "#4A5568", ikinci: "#2D3748", zemin: "#EDF0F5" },
  gorev_100:     { ana: "#E08A3C", ikinci: "#C2410C", zemin: "#FDF1E4" },

  // Test — nişan ve isabet
  ilk_test:      { ana: "#7C5BD0", ikinci: "#A78BFA", zemin: "#F1ECFC" },
  test_25:       { ana: "#D13B3B", ikinci: "#F0A4A4", zemin: "#FDECEC" },
  test_100:      { ana: "#8B5E34", ikinci: "#D13B3B", zemin: "#F7EFE8" },

  // Ödev — belge
  odev_5:        { ana: "#5A6B8C", ikinci: "#93A3BD", zemin: "#EEF1F6" },
  odev_20:       { ana: "#3B7DD8", ikinci: "#93A3BD", zemin: "#E8F1FC" },

  // Ders
  ders_10:       { ana: "#E0A23C", ikinci: "#3B7DD8", zemin: "#FCF4E4" },

  // Sınav — ölçüm ve yükseliş
  ilk_sinav:     { ana: "#3B7DD8", ikinci: "#8FB8EE", zemin: "#E8F1FC" },
  sinav_10:      { ana: "#1E9E8A", ikinci: "#7ED3C6", zemin: "#E6F6F3" },
  net_artis:     { ana: "#2E9E5B", ikinci: "#A8C4B4", zemin: "#E9F7EF" },
  net_artis_10:  { ana: "#E04B4B", ikinci: "#FFB648", zemin: "#FDECEC" },
  // Madalyalar kendi metallerini taşıyor: bronz/gümüş/altın farkı
  // rozetin ANLAMI, rastgele bir renk değil.
  net_50:        { ana: "#B4762F", ikinci: "#E0B088", zemin: "#FBF1E3" },
  net_75:        { ana: "#8C96A8", ikinci: "#C9D1DD", zemin: "#F1F3F7" },
  net_100:       { ana: "#D4A017", ikinci: "#F2D98B", zemin: "#FCF6E3" },

  // Plan
  ilk_blok:      { ana: "#1E6E8C", ikinci: "#D13B3B", zemin: "#E6F2F6" },
  blok_25:       { ana: "#5B4AC4", ikinci: "#E08A3C", zemin: "#EDEBFB" },
  blok_100:      { ana: "#B4572F", ikinci: "#E0A98B", zemin: "#FAEEE8" },
  plan_haftasi:  { ana: "#2E9E5B", ikinci: "#8ED3AC", zemin: "#E9F7EF" },
  plan_hafta_4:  { ana: "#E86A1C", ikinci: "#FFC24A", zemin: "#FDEFE2" },

  // Program
  hafta_tamam:   { ana: "#5B4AC4", ikinci: "#2E9E5B", zemin: "#EDEBFB" },
  hafta_4:       { ana: "#E04B1C", ikinci: "#FFB648", zemin: "#FDEBE4" },
  program_tamam: { ana: "#D4A017", ikinci: "#B4762F", zemin: "#FCF6E3" },

  // Seviye
  seviye_5:      { ana: "#E0B020", ikinci: "#F2D98B", zemin: "#FCF6E3" },
  seviye_10:     { ana: "#1E2BA6", ikinci: "#F2C438", zemin: "#E8EAFA" },
};

const VARSAYILAN = { ana: "#7A7A7A", ikinci: "#B0B0B0", zemin: "#F2F0ED" };

export const rozetRengi = (kod) => RENKLER[kod] ?? VARSAYILAN;

// Rengi tanımlı olmayan rozet kalmasın: `badges.js`'e yeni bir
// rozet eklenip buraya eklenmezse gri çıkar ve kimse fark etmez.
// Sınama bunu yakalıyor.
export const renksizRozetler = () =>
  Object.keys(ROZETLER).filter((kod) => !RENKLER[kod]);
