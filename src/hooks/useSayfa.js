import { useState, useEffect, useCallback, useRef } from "react";

// Panelin hangi sayfasında olduğumuz + tarayıcı geçmişi.
//
// ── GERİ TUŞU ───────────────────────────────────────────────────
// Mağazadan kurulan sürüm bir TWA: Android'in geri tuşu doğrudan
// uygulamaya gidiyor. Tek rotada geri tuşu uygulamayı KAPATIYORDU —
// kullanıcı bir sekmeye girip geri basınca kendini dışarıda buluyor.
// Sayfa değişimi geçmişe yazılınca geri tuşu bir önceki sayfaya
// dönüyor, ilk sayfada basılırsa uygulamadan çıkıyor. Beklenen
// davranış bu.
//
// ── ROTA DEĞİL ADRES PARÇASI ────────────────────────────────────
// `react-router` eklemedik: tek ihtiyacımız panel içinde dört sayfa.
// Adres parçası (#gelisim) bunu bağımlılıksız karşılıyor ve sunucu
// yapılandırması gerektirmiyor. Gerçek rotalar gerekirse
// (paylaşılabilir derin bağlantılar) o zaman taşınır; `vercel.json`
// bütün adresleri index.html'e yönlendirdiği için yol açık.
export function useSayfa(sayfalar, varsayilan) {
  const gecerliMi = useCallback(
    (id) => !!id && sayfalar.some(s => s.id === id),
    [sayfalar]
  );

  const ilkSayfa = varsayilan ?? sayfalar[0]?.id ?? null;

  const [sayfa, setSayfa] = useState(() => {
    if (typeof window === "undefined") return ilkSayfa;
    const h = window.location.hash.replace(/^#/, "");
    return gecerliMi(h) ? h : ilkSayfa;
  });

  // İlk çizimde pushState YAPILMIYOR: geçmişe aynı sayfadan iki kayıt
  // düşerdi ve kullanıcının bir kere geri basması hiçbir şey
  // değiştirmezdi.
  const ilk = useRef(true);

  // Güncel sayfa ref'te de duruyor. pushState'i setState'in GÜNCELLEYİCİ
  // fonksiyonunun içinde çağırmak yanlış olurdu: React o fonksiyonu
  // iki kez çalıştırabiliyor (StrictMode, yeniden deneme) ve geçmişe
  // iki kayıt düşerdi. Güncelleyici saf kalsın, yan etki dışarıda.
  const sayfaRef = useRef(sayfa);
  useEffect(() => { sayfaRef.current = sayfa; }, [sayfa]);

  const sayfayaGit = useCallback((id) => {
    if (!gecerliMi(id) || sayfaRef.current === id) return;
    sayfaRef.current = id;
    try {
      window.history.pushState({ sayfa: id }, "", `#${id}`);
    } catch {
      // Geçmişe yazılamadıysa (eski tarayıcı, kum havuzu) sayfa yine
      // değişsin; yalnız geri tuşu desteği olmaz.
    }
    setSayfa(id);
  }, [gecerliMi]);

  // Geri/ileri tuşu
  useEffect(() => {
    const geri = (e) => {
      const hedef = e.state?.sayfa
        ?? window.location.hash.replace(/^#/, "");
      setSayfa(gecerliMi(hedef) ? hedef : ilkSayfa);
    };
    window.addEventListener("popstate", geri);
    return () => window.removeEventListener("popstate", geri);
  }, [gecerliMi, ilkSayfa]);

  // Açılışta adres parçası varsa geçmişin ilk kaydına sayfayı yazıyoruz
  // ki geri gelindiğinde durum boş kalmasın.
  useEffect(() => {
    if (!ilk.current) return;
    ilk.current = false;
    if (!sayfa) return;
    try {
      window.history.replaceState({ sayfa }, "", `#${sayfa}`);
    } catch { /* yukarıdaki gerekçe */ }
  }, [sayfa]);

  // Sayfa listesi değişip (yetki, paket) içinde bulunduğumuz sayfa
  // kaybolursa boş ekranda kalmayalım.
  useEffect(() => {
    if (sayfa && !gecerliMi(sayfa)) setSayfa(ilkSayfa);
  }, [sayfa, gecerliMi, ilkSayfa]);

  return [sayfa, sayfayaGit];
}
