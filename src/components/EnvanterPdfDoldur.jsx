import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { imzaliKovaUrl } from "../lib/depo";
import { pdfSayfalariCiz } from "../lib/pdfSayfa";
import { kayitIcin } from "../lib/karalama";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";
import Modal from "./Modal";
import SayfaKaralama from "./SayfaKaralama";

// PDF tabanlı envanterin doldurulması (ve koç tarafında incelenmesi).
//
// ── NEDEN PDF ÜSTÜNE YAZMA ──────────────────────────────────────
// Gerçekte kullanılan envanterlerin çoğu basılı form. Koçun onları
// soru soru uygulamaya geçirmesi hem uzun, hem de formu bozuyor:
// ölçeğin kendi yerleşimi, yönergesi, puanlama anahtarı kâğıdın
// üstünde duruyor. PDF olduğu gibi duruyor, öğrenci üstüne yazıyor.
//
// ── SAYFA SAYFA, GELDİKÇE ───────────────────────────────────────
// Sayfalar sırayla çiziliyor ve her biri gelir gelmez ekrana düşüyor.
// Hepsini bekleyip topluca göstermek, beş sayfalık bir formda boş
// ekranda beklemek demekti.
//
// ── KAYIT AÇIK BİR İŞ ───────────────────────────────────────────
// Test çözerken karalama kendiliğinden kaydediliyor (TestCoz), burada
// kaydedilmiyor: envanter bir teslim. Öğrenci "bitirdim" demeden
// yarım hâli koça gitmemeli. Kapatırken kaydedilmemiş iş varsa
// soruluyor.
export default function EnvanterPdfDoldur({
  kocEnvanteri, sonuc, userId, color: c,
  saltOkunur = false, onKapat, onKaydedildi,
}) {
  const [sayfalar, setSayfalar] = useState([]);       // dataURL listesi
  const [durum, setDurum]       = useState("yukleniyor");  // yukleniyor | hazir | hata
  const [hata, setHata]         = useState(null);
  // Salt okunurda (koç inceliyor) öğrencinin yazdıkları gösteriliyor.
  // Doldurma kipinde BOŞ başlıyor: her doldurma ayrı kayıt, öncekinin
  // mürekkebini taşımak iki doldurmayı birbirine karıştırırdı.
  const [karalamalar, setKaralamalar] = useState(
    saltOkunur ? (sonuc?.karalamalar ?? {}) : {});
  const [islemde, setIslemde]   = useState(false);
  const [kaydedildi, setKaydedildi] = useState(false);

  // Değişiklik oldu mu: kapatırken sormak için. State'in kendisine
  // bakmak yetmiyor — açılışta gelen karalamalar da "dolu" görünür.
  const degisti = useRef(false);

  // Bu oturumda açılan kaydın kimliği.
  //
  // ── HER DOLDURMA AYRI KAYIT ───────────────────────────────────
  // Modülün kuralı bu (bkz. Envanterlerim): aynı envanter üç ay sonra
  // tekrar doldurulunca değişim görünsün diye eski kayıt EZİLMİYOR.
  // Ama aynı oturumda ikinci kez "Kaydet"e basmak da yeni satır
  // açmamalı — o yüzden ilk kayıttan sonra kimlik burada tutuluyor ve
  // sonraki kayıtlar onu güncelliyor.
  const kayitId = useRef(null);

  useEffect(() => {
    let iptal = false;
    (async () => {
      if (!kocEnvanteri?.pdf_yolu) {
        setHata("Bu envanterin PDF'i yok.");
        setDurum("hata");
        return;
      }
      const url = await imzaliKovaUrl("envanter", kocEnvanteri.pdf_yolu);
      if (iptal) return;
      if (!url) {
        setHata("PDF açılamadı. Koçunuz dosyayı kaldırmış olabilir.");
        setDurum("hata");
        return;
      }
      try {
        await pdfSayfalariCiz(url, {
          onSayfa: (veri) => {
            if (iptal) return;
            setSayfalar(onceki => [...onceki, veri]);
            setDurum("hazir");
          },
        });
      } catch (e) {
        if (iptal) return;
        console.error("[Envanter PDF]", e);
        setHata("PDF çizilemedi: " + (e?.message ?? ""));
        setDurum("hata");
      }
    })();
    return () => { iptal = true; };
  }, [kocEnvanteri]);

  // Sayfa başına çizgi listesi. Anahtar sayfa numarası (1'den başlar),
  // veritabanındaki biçimle birebir aynı.
  const sayfaCizgileri = (no) => karalamalar?.[String(no)] ?? [];

  const sayfaYaz = useCallback((no) => (yeni) => {
    degisti.current = true;
    setKaydedildi(false);
    setKaralamalar(onceki => {
      const simdiki = onceki?.[String(no)] ?? [];
      const sonuc = typeof yeni === "function" ? yeni(simdiki) : yeni;
      return { ...onceki, [String(no)]: sonuc };
    });
  }, []);

  const kaydet = async () => {
    setIslemde(true);
    setHata(null);

    // Noktalar kayıt öncesi seyreltilip yuvarlanıyor (karalama.js):
    // ham dokunma izi sayfa başına binlerce nokta tutuyor ve jsonb
    // gereksiz yere şişiyordu.
    const temiz = {};
    Object.entries(karalamalar ?? {}).forEach(([no, cizgiler]) => {
      const k = kayitIcin(cizgiler ?? []);
      if (k.length > 0) temiz[no] = k;
    });

    const govde = {
      student_id: userId,
      koc_envanteri_id: kocEnvanteri.id,
      envanter_kod: null,
      cevaplar: {},
      karalamalar: temiz,
    };

    let h;
    if (kayitId.current) {
      ({ hata: h } = await calistir(
        supabase.from("envanter_sonuclari")
          .update({ karalamalar: temiz }).eq("id", kayitId.current),
        "Envanter kaydi", { sessiz: true }));
    } else {
      const { veri, hata: ekHata } = await calistir(
        supabase.from("envanter_sonuclari").insert(govde).select("id").single(),
        "Envanter kaydi", { sessiz: true });
      h = ekHata;
      if (veri?.id) kayitId.current = veri.id;
    }

    setIslemde(false);
    if (h) { setHata("Kaydedilemedi: " + (h.message ?? "")); return; }
    degisti.current = false;
    setKaydedildi(true);
    onKaydedildi?.();
  };

  const kapat = () => {
    if (!saltOkunur && degisti.current &&
        !window.confirm("Kaydedilmemiş yazılarınız var. Yine de kapatılsın mı?")) return;
    onKapat?.();
  };

  const baslik = saltOkunur
    ? `${kocEnvanteri?.ad ?? "Envanter"} — öğrencinin doldurduğu`
    : (kocEnvanteri?.ad ?? "Envanter");

  return (
    <Modal title={baslik} onClose={kapat} maxWidth={820}>
      {kocEnvanteri?.aciklama && (
        <div style={{
          fontSize: YAZI.mikro, color: RENK.metinIkincil, background: RENK.yuzey,
          padding: "8px 10px", borderRadius: KOSE.s, lineHeight: 1.6, marginBottom: BOSLUK.s,
        }}>{kocEnvanteri.aciklama}</div>
      )}

      {!saltOkunur && (
        <div style={{
          fontSize: YAZI.mikro, color: "#854F0B", background: "#FFF7E6",
          padding: "8px 10px", borderRadius: KOSE.s, lineHeight: 1.55, marginBottom: BOSLUK.s,
        }}>
          Yazmak için sayfanın altındaki <b>✏️ Yaz</b> düğmesine basın. Yazma
          açıkken sayfa kaymaz — kaydırmak için düğmeyi kapatın.
        </div>
      )}

      {hata && (
        <div style={{
          fontSize: YAZI.ikincil, color: "#A32D2D", background: "#FFF0F0",
          padding: "9px 11px", borderRadius: KOSE.s, marginBottom: BOSLUK.s,
        }}>{hata}</div>
      )}

      {durum === "yukleniyor" && sayfalar.length === 0 && (
        <div style={{ fontSize: YAZI.ikincil, color: RENK.metinSilik, padding: "20px 0", textAlign: "center" }}>
          PDF açılıyor...
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.m }}>
        {sayfalar.map((veri, i) => (
          <div key={i}>
            <div style={{ fontSize: YAZI.mikro, color: RENK.metinSilik, marginBottom: 4 }}>
              Sayfa {i + 1}
              {kocEnvanteri?.pdf_sayfa ? ` / ${kocEnvanteri.pdf_sayfa}` : ""}
            </div>
            <SayfaKaralama
              src={veri}
              cizgiler={sayfaCizgileri(i + 1)}
              onCizgiler={sayfaYaz(i + 1)}
              color={c}
              saltOkunur={saltOkunur} />
          </div>
        ))}
      </div>

      {!saltOkunur && sayfalar.length > 0 && (
        <div style={{
          display: "flex", gap: BOSLUK.s, alignItems: "center",
          marginTop: BOSLUK.m, paddingTop: BOSLUK.s, borderTop: `1px solid ${RENK.cizgi}`,
        }}>
          <button onClick={kaydet} disabled={islemde} style={{
            padding: "9px 20px", borderRadius: KOSE.tam, border: "none",
            background: islemde ? "#ddd" : c.bg, color: "#fff",
            fontSize: YAZI.ikincil, fontWeight: 700,
            cursor: islemde ? "default" : "pointer",
          }}>{islemde ? "Kaydediliyor..." : "Kaydet ve gönder"}</button>

          {kaydedildi && (
            <span style={{ fontSize: YAZI.mikro, color: "#1A6B3C", fontWeight: 600 }}>
              Kaydedildi — koçunuza gitti.
            </span>
          )}
          {!kaydedildi && (
            <span style={{ fontSize: YAZI.mikro, color: RENK.metinSilik }}>
              Kaydedene kadar koçunuza gitmez.
            </span>
          )}
        </div>
      )}
    </Modal>
  );
}
