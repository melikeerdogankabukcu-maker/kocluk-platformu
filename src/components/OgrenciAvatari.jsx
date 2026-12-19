// Öğrenci avatarı: fotoğraf varsa fotoğraf, yoksa baş harfler.
//
// Üç yerde aynı daire çiziliyordu (öğrencinin hero'su, profil kartı, koçun
// öğrenci listesi) ve fotoğraf eklenince üçünün de aynı davranması
// gerekiyor. Tek yerde tutuluyor ki biri baş harflerde kalmasın.
//
// Fotoğraf yüklenemezse (dosya silinmiş, yetki yok, ağ yok) sessizce
// baş harflere düşüyor: kırık görsel simgesi göstermek, fotoğrafı hiç
// olmayan öğrencininkinden daha kötü görünürdü.
//
// Fotoğraf artık kapalı bir depodan geliyor ve imzalı adresi
// GuvenliGorsel üretiyor; imza gelene kadar da baş harfler duruyor,
// yani boş bir kutu görünmüyor.
import GuvenliGorsel from "./GuvenliGorsel";

export const basHarfler = (ad = "") =>
  ad.trim().split(/\s+/).filter(Boolean).map(w => w[0]).join("").slice(0, 2).toLocaleUpperCase("tr");

export default function OgrenciAvatari({
  ad, fotoUrl, simge, boyut = 36, kose = 10,
  zemin = "#eee", yazi = "#555", yaziBoyut, uykuda = false,
}) {
  const harfler = (
    <span style={{
      fontSize: yaziBoyut ?? Math.round(boyut * 0.34),
      fontWeight: 800, color: yazi, letterSpacing: 0.5,
    }}>{basHarfler(ad)}</span>
  );

  // Sıra: FOTOĞRAF > SEÇİLEN SİMGE > BAŞ HARFLER.
  // Fotoğraf önce geliyor çünkü yüklemek bilinçli ve daha kişisel bir
  // tercih; simgeyi fotoğrafın üstüne koymak, kullanıcının yüklediği
  // şeyi görünmez kılardı.
  // ── UYKUDA (K.4d) ─────────────────────────────────────────
  // Bir hafta hareket yoksa varlık solgun görünüyor. AŞAMA aynı:
  // seviye düşmüyor, yalnız "seni bekliyor" diyor. Ceza değil
  // hatırlatma — gri tonlama bunu renk değiştirmeden anlatıyor.
  const icerik = simge
    ? (
      <span style={{
        fontSize: Math.round(boyut * 0.52), lineHeight: 1,
        filter: uykuda ? "grayscale(1)" : "none",
        opacity: uykuda ? 0.65 : 1,
      }}>{simge}</span>
    )
    : harfler;

  return (
    <div style={{
      width: boyut, height: boyut, borderRadius: kose, flexShrink: 0,
      background: zemin, overflow: "hidden",
      display: "flex", alignItems: "center", justifyContent: "center",
    }}>
      {fotoUrl ? (
        <GuvenliGorsel url={fotoUrl} alt={ad ?? "Profil fotoğrafı"} yedek={icerik}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      ) : icerik}
    </div>
  );
}
