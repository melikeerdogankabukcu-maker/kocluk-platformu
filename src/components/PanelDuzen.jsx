import { BOSLUK } from "../lib/tasarim";
import { useGenisEkran } from "../hooks/useGenisEkran";

// Panel yerleşimi: geniş ekranda İKİ BLOK, dar ekranda tek sütun.
//
// Paneller tek sütun hâlinde çok uzuyordu; geniş ekranda sağdaki boşluk
// boşa gidiyor, kullanıcı ise aradığını bulmak için kaydırıyordu.
//
// ── CSS GRID DEĞİL, İKİ AYRI SÜTUN ──────────────────────────────
// Grid ile tek bir listeyi iki sütuna bölseydik hangi kartın nereye
// düşeceğini yükseklikler belirlerdi ve her veri değişiminde sıra
// oynardı. Burada hangi bölümün hangi blokta olduğu ÇAĞIRAN tarafından
// belirleniyor: "asıl iş solda, destek sağda" kararı kod okunurken de
// görünüyor.
//
// Genişlik ölçümü useGenisEkran'da; aynı eşik şeritte ve panelde de
// kullanılıyor, üç ayrı dinleyici tutulmasın.
//
// ── ÜST BLOK SÜTUNLARIN DIŞINDA ─────────────────────────────────
// `ust` (hero + sayfa şeridi) iki sütunun ÜSTÜNDE, tam genişlikte
// duruyor. Asıl bloğun içine konsaydı iki sütunlu sayfalarda gezinme
// şeridi soldaki 1.6fr sütuna sıkışır, sayfadan sayfaya yeri
// değişiyormuş gibi görünürdü.
//
// ── ALT BLOK DA SÜTUNLARIN DIŞINDA ──────────────────────────────
// `altBlok` (bugün: "sırayı varsayılana döndür") sütunların ALTINDA,
// tam genişlikte. `ust`a konsaydı listeyi görmeden önce çıkardı;
// sütunun içine konsaydı iki sütunlu sayfada hangi sütuna ait
// olduğu belirsiz kalırdı — oysa ikisini birden sıfırlıyor.
//
// ── TEK SÜTUNA DÜŞME ────────────────────────────────────────────
// Panel sayfalara bölününce her sayfada iki blok dolmuyor: "Bugün"ün
// yan bloğu yok. İki sütunda ısrar edilseydi sayfanın yarısı boş
// kalırdı. Bir blok boşsa tek sütuna düşüp ortalanıyor.
export default function PanelDuzen({ ana, yan, ust, altBlok, altBosluk = 0 }) {
  const genis = useGenisEkran();

  const sutun = { display: "flex", flexDirection: "column", gap: BOSLUK.l, minWidth: 0 };
  const tekBlok = !ana || !yan;

  // Dar ekranda alt gezinme şeridi sabit konumlu; son kartı örtmesin.
  const dis = !genis
    ? { padding: BOSLUK.l, paddingBottom: BOSLUK.l + altBosluk, maxWidth: 720 }
    : { padding: BOSLUK.xl, maxWidth: tekBlok ? 900 : 1440 };

  const govde = (!genis || tekBlok) ? (
    // Tek sütun: asıl iş üstte, destek altta.
    <div style={sutun}>{ana}{yan}</div>
  ) : (
    <div style={{
      display: "grid",
      // Asıl blok daha geniş: takvim ve öğrenci listeleri orada.
      gridTemplateColumns: "minmax(0, 1.6fr) minmax(0, 1fr)",
      gap: BOSLUK.l,
      alignItems: "start",
    }}>
      <div style={sutun}>{ana}</div>
      <div style={sutun}>{yan}</div>
    </div>
  );

  return (
    <div style={{ ...dis, margin: "0 auto" }}>
      {ust && <div style={{ ...sutun, marginBottom: BOSLUK.l }}>{ust}</div>}
      {govde}
      {altBlok && <div style={{ ...sutun, marginTop: BOSLUK.l }}>{altBlok}</div>}
    </div>
  );
}
