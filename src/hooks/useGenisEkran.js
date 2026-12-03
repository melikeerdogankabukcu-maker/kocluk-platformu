import { useState, useEffect } from "react";
import { IKI_BLOK_ESIGI } from "../lib/tasarim";

// Ekran iki bloğa yetecek kadar geniş mi?
//
// ── NEDEN KANCA ─────────────────────────────────────────────────
// Aynı ölçüm PanelDuzen, SayfaGezinme ve panellerin kendisinde üç
// (dördüncüsü eklenince dört) kez tekrarlanıyordu: üç ayrı useState,
// üç ayrı resize dinleyicisi, aynı eşik üç yerde. Eşik değişirse
// birini atlamak kolay ve atlanırsa şerit bir yerleşime, içerik başka
// bir yerleşime göre çizilir.
//
// ── MEDIA QUERY DEĞİL, JS ÖLÇÜMÜ ────────────────────────────────
// Stiller satır içi olduğu için @media kullanılamıyor. matchMedia de
// olurdu ama eşik tek bir sayı (bkz. tasarim.js) ve innerWidth ile
// karşılaştırmak hem okunur hem test edilebilir.
export function useGenisEkran(esik = IKI_BLOK_ESIGI) {
  const [genis, setGenis] = useState(
    typeof window !== "undefined" && window.innerWidth >= esik
  );

  useEffect(() => {
    const olc = () => setGenis(window.innerWidth >= esik);
    // Dinleyici kurulurken bir kez de ölçülüyor: ilk değer sunucu
    // tarafında (window yok) false hesaplanmış olabilir.
    olc();
    window.addEventListener("resize", olc);
    return () => window.removeEventListener("resize", olc);
  }, [esik]);

  return genis;
}
