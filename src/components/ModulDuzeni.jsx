import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";
import { tasi } from "../lib/moduller";

// Panel bölümlerinin sırasını kullanıcı belirlesin.
//
// ── DÜZENLEME KİPİNDE MODÜLLER KATLANIYOR ───────────────────────
// İlk tasarım kartları olduğu gibi bırakıp her birinin üstüne bir
// taşıma şeridi koyuyordu. Uygulamada işe yaramaz: takvim kartı tek
// başına ekrandan uzun, yani birinci modülü dördüncünün altına almak
// üç kartlık kaydırma demek. Kullanıcı neyi nereye taşıdığını hiç
// göremiyor.
//
// Düzenleme kipinde modülün İÇERİĞİ hiç çizilmiyor; yerine tek
// satırlık bir şerit geliyor. Sayfanın tamamı aynı anda görünüyor ve
// sıra bir bakışta anlaşılıyor. Kartlar yerinde kaldığı için de
// hangi sayfayı düzenlediğiniz belirsiz kalmıyor — ayrı bir ayar
// ekranına gitseydik bu bağ kopardı.
//
// ── SÜRÜKLEME YOK, YUKARI/AŞAĞI VAR ─────────────────────────────
// Dokunmatikte sürükleme sayfa kaydırmasıyla çakışıyor; sürüklemeyi
// masaüstüne ayırmak iki ayrı yol yazmak demek. Sayfa başına en fazla
// dört modül var — bu uzunlukta düğme sürüklemeden hızlı, klavyeyle
// de çalışıyor ve ekran okuyucuda anlamı net. Sürükleme listeler
// uzadığında gerekebilir; bugün gereksiz bir karmaşıklık.

// Sıralama kipini açıp kapatan düğme. Sayfanın tek modülü varsa
// gösterilmiyor: sıralanacak bir şey yok.
export function DuzenDugmesi({ acik, onDegistir, modulSayisi, color: c }) {
  if (modulSayisi < 2) return null;

  return (
    <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: BOSLUK.s }}>
      {acik && (
        <span style={{ fontSize: YAZI.ikincil, color: RENK.metinSoluk }}>
          Bölümleri yukarı/aşağı taşıyın
        </span>
      )}
      <button onClick={() => onDegistir(!acik)} style={{
        display: "flex", alignItems: "center", gap: BOSLUK.xs,
        padding: `${BOSLUK.xs}px ${BOSLUK.m}px`,
        borderRadius: KOSE.tam, cursor: "pointer", fontFamily: "inherit",
        border: acik ? "none" : `1px solid ${RENK.cizgi}`,
        background: acik ? c.bg : RENK.kart,
        color: acik ? "#fff" : RENK.metinSoluk,
        fontSize: YAZI.ikincil, fontWeight: 600,
      }}>
        {acik ? "✓ Bitti" : "⇅ Sırala"}
      </button>
    </div>
  );
}

const okStili = (etkin, c) => ({
  width: 32, height: 32, borderRadius: KOSE.m,
  border: `1px solid ${RENK.cizgi}`,
  background: RENK.kart,
  color: etkin ? c.text : RENK.cizgi,
  fontSize: YAZI.govde, lineHeight: 1,
  cursor: etkin ? "pointer" : "default",
  fontFamily: "inherit", flexShrink: 0,
});

// Düzenleme kipinde modülün yerine çizilen şerit.
export function ModulSeridi({ ad, simge, ilk, son, onYukari, onAsagi, color: c }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: BOSLUK.m,
      padding: `${BOSLUK.s}px ${BOSLUK.m}px`,
      background: RENK.kart,
      border: `1px dashed ${c.mid}`,
      borderRadius: KOSE.kart,
    }}>
      {simge && (
        <span aria-hidden="true" style={{ fontSize: YAZI.baslik, lineHeight: 1, flexShrink: 0 }}>{simge}</span>
      )}
      <span style={{
        flex: 1, minWidth: 0,
        fontSize: YAZI.vurgu, fontWeight: 700, color: RENK.metinBaslik,
        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
      }}>{ad}</span>

      {/* Sınırdaki düğme gizlenmiyor, DEVRE DIŞI kalıyor: gizlenseydi
          satırların düğme sayısı değişir, ikinci modülün "aşağı"
          düğmesi birincinin "yukarı" düğmesinin altına düşmezdi ve
          liste boyunca tıklanacak yer oynardı. */}
      <button onClick={ilk ? undefined : onYukari} disabled={ilk}
        aria-label={`${ad} bölümünü yukarı taşı`}
        style={okStili(!ilk, c)}>↑</button>
      <button onClick={son ? undefined : onAsagi} disabled={son}
        aria-label={`${ad} bölümünü aşağı taşı`}
        style={okStili(!son, c)}>↓</button>
    </div>
  );
}

// Bir listeyi şerit şerit çizer ve taşıma düğmelerini bağlar.
//
// ── DAR EKRANDA TEK LİSTE, GENİŞTE SÜTUN BAŞINA LİSTE ───────────
// Kaydedilen sıra düz: bütün sayfaların modülleri aynı dizide. Geniş
// ekranda bu sıra iki sütuna yansıyor ve modül sütun DEĞİŞTİRMİYOR —
// yani iki sütunu tek liste gibi gösterip son soldaki ile ilk sağdaki
// yer değiştirilseydi ekranda hiçbir şey olmazdı. Düğmenin görünür bir
// etkisi olmaması, en kötü geri bildirim.
//
// O yüzden çağıran taraf geniş ekranda sütun başına bir liste veriyor,
// dar ekranda (tek sütun) hepsini tek liste olarak. Her iki durumda da
// listede görünen sıra, düğmenin değiştireceği sıranın aynısı.
export function ModulListesi({ moduller, onSirala, color: c }) {
  const idler = moduller.map(m => m.id);

  return moduller.map((m, i) => (
    <ModulSeridi key={m.id} ad={m.ad ?? m.id} simge={m.simge} color={c}
      ilk={i === 0} son={i === moduller.length - 1}
      onYukari={() => onSirala(tasi(idler, i, -1))}
      onAsagi={() => onSirala(tasi(idler, i, +1))} />
  ));
}

// Kullanıcının kendi sırası varsa varsayılana dönme yolu. Düzenleme
// kipinin içinde değil altında duruyor: sık kullanılacak bir şey
// değil ve taşıma düğmelerinin arasında yanlışlıkla basılabilirdi.
export function SirayiSifirla({ onSifirla, color: c }) {
  return (
    <button onClick={onSifirla} style={{
      alignSelf: "center",
      padding: `${BOSLUK.s}px ${BOSLUK.l}px`,
      borderRadius: KOSE.tam, border: `1px solid ${RENK.cizgi}`,
      background: "transparent", color: RENK.metinSoluk,
      fontSize: YAZI.ikincil, fontWeight: 600,
      cursor: "pointer", fontFamily: "inherit",
    }}>Sırayı varsayılana döndür</button>
  );
}
