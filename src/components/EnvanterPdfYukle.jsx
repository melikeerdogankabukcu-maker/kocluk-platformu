import { useState } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { pdfSayfaSayisi, EN_FAZLA_SAYFA } from "../lib/pdfSayfa";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";
import Modal from "./Modal";

const EN_BUYUK = 10 * 1024 * 1024;   // kova sınırıyla aynı

// Koç: PDF envanter yükleme.
//
// Soru soru tanımlamanın (EnvanterIceAktar) yanındaki ikinci yol.
// Hangisinin seçileceğini envanterin kendisi belirliyor: ölçeklenebilir
// bir anket soru tabanlı olmalı (koç boyut ortalamalarını görüyor),
// basılı bir form PDF olarak kalmalı.
//
// ── PDF'İN KENDİSİ DEĞERLENDİRİLMİYOR ───────────────────────────
// PDF tabanlı envanterde puanlama yok: uygulama kâğıdın üstündeki
// ölçeği bilmiyor, bilmediği bir şeyi ortalamaya çevirmek uydurma
// sayı üretmek olurdu. Koç öğrencinin yazdığına bakıp kendi
// değerlendirmesini yazıyor.
export default function EnvanterPdfYukle({ userId, color: c, onKapat, onEklendi }) {
  const [ad, setAd] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [kurumaAcik, setKurumaAcik] = useState(false);
  const [dosya, setDosya] = useState(null);
  const [sayfa, setSayfa] = useState(null);
  const [islemde, setIslemde] = useState(false);
  const [hata, setHata] = useState(null);

  const girdi = {
    width: "100%", padding: "8px 11px", borderRadius: KOSE.s,
    border: `1.5px solid ${RENK.cizgi}`, fontSize: YAZI.ikincil,
    boxSizing: "border-box", fontFamily: "inherit",
  };

  const dosyaSec = async (d) => {
    setHata(null);
    setSayfa(null);
    setDosya(null);
    if (!d) return;

    if (d.type !== "application/pdf") {
      setHata("Yalnız PDF yüklenebilir.");
      return;
    }
    if (d.size > EN_BUYUK) {
      setHata(`Dosya çok büyük (${(d.size / 1048576).toFixed(1)} MB). Sınır 10 MB.`);
      return;
    }

    // Sayfa sayısı YÜKLEMEDEN ÖNCE okunuyor: bozuk ya da şifreli bir
    // PDF'i depoya koyup sonra açılamadığını görmektense burada
    // söylemek daha dürüst.
    try {
      const n = await pdfSayfaSayisi(d);
      if (n > EN_FAZLA_SAYFA) {
        setHata(`PDF ${n} sayfa; en fazla ${EN_FAZLA_SAYFA} sayfa açılabiliyor.`);
        return;
      }
      setSayfa(n);
      setDosya(d);
      if (!ad.trim()) setAd(d.name.replace(/\.pdf$/i, ""));
    } catch (e) {
      console.error("[PDF okuma]", e);
      setHata("PDF okunamadı. Şifreli ya da bozuk olabilir.");
    }
  };

  const yukle = async () => {
    if (!dosya || !ad.trim()) return;
    setIslemde(true);
    setHata(null);

    // Yol düzeni: <sahip_id>/<rastgele>.pdf — depo ilkesi ilk klasöre
    // bakıyor. Özgün dosya adı kullanılmıyor: Türkçe karakter ve boşluk
    // taşıyor, ayrıca iki koçun aynı adlı dosyası çakışırdı.
    const yol = `${userId}/${crypto.randomUUID()}.pdf`;

    const { error: yuklemeHatasi } = await supabase.storage
      .from("envanter").upload(yol, dosya, { contentType: "application/pdf" });
    if (yuklemeHatasi) {
      setIslemde(false);
      setHata("Yüklenemedi: " + yuklemeHatasi.message);
      return;
    }

    // tanim NOT NULL ve kısıt "ya soru ya PDF" diyor: PDF tabanlıda
    // boş soru dizisiyle yazılıyor.
    const { hata: h } = await calistir(
      supabase.from("koc_envanterleri").insert({
        sahip_id: userId,
        ad: ad.trim(),
        aciklama: aciklama.trim() || null,
        tanim: { sorular: [] },
        pdf_yolu: yol,
        pdf_sayfa: sayfa,
        kuruma_acik: kurumaAcik,
      }),
      "Envanter pdf", { sessiz: true });

    if (h) {
      // Satır açılamadıysa dosya ortada kalmasın: kimsenin göremediği
      // bir PDF depoda yer tutar ve kota bu projede dar.
      await supabase.storage.from("envanter").remove([yol]);
      setIslemde(false);
      setHata("Envanter kaydedilemedi: " + (h.message ?? ""));
      return;
    }

    setIslemde(false);
    onEklendi?.();
    onKapat?.();
  };

  return (
    <Modal title="PDF envanter yükle" onClose={onKapat} maxWidth={560}>
      <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.s }}>

        <div style={{
          fontSize: YAZI.mikro, color: RENK.metinIkincil, background: RENK.yuzey,
          padding: "8px 10px", borderRadius: KOSE.s, lineHeight: 1.6,
        }}>
          Basılı bir envanteri olduğu gibi yükleyin; öğrenci ekranda üstüne
          yazarak doldurur. <b>Puanlama yapılmaz</b> — uygulama kâğıttaki
          ölçeği bilmiyor, siz öğrencinin yazdığına bakıp değerlendirmenizi
          yazarsınız. Ölçekli anketler için "Envanter içe aktar" daha uygun:
          orada boyut ortalamalarını görürsünüz.
        </div>

        <label style={{ fontSize: YAZI.mikro, color: RENK.metinIkincil }}>
          <div style={{ marginBottom: 3 }}>PDF dosyası</div>
          <input type="file" accept="application/pdf"
            onChange={e => dosyaSec(e.target.files?.[0])}
            style={{ ...girdi, padding: "7px 9px" }} />
        </label>

        {sayfa != null && (
          <div style={{ fontSize: YAZI.mikro, color: "#1A6B3C" }}>
            {sayfa} sayfa okundu.
          </div>
        )}

        <label style={{ fontSize: YAZI.mikro, color: RENK.metinIkincil }}>
          <div style={{ marginBottom: 3 }}>Envanter adı</div>
          <input value={ad} placeholder="Örn. Sınav Kaygısı Ölçeği"
            onChange={e => setAd(e.target.value)} style={girdi} />
        </label>

        <label style={{ fontSize: YAZI.mikro, color: RENK.metinIkincil }}>
          <div style={{ marginBottom: 3 }}>Açıklama (isteğe bağlı)</div>
          <input value={aciklama} placeholder="Öğrenciye görünen kısa açıklama"
            onChange={e => setAciklama(e.target.value)} style={girdi} />
        </label>

        <label style={{
          display: "flex", alignItems: "center", gap: 7,
          fontSize: YAZI.mikro, color: RENK.metinIkincil, cursor: "pointer",
        }}>
          <input type="checkbox" checked={kurumaAcik}
            onChange={e => setKurumaAcik(e.target.checked)} />
          Kurumumdaki diğer koçlar da kullanabilsin
        </label>

        {hata && (
          <div style={{
            fontSize: YAZI.ikincil, color: "#A32D2D", background: "#FFF0F0",
            padding: "9px 11px", borderRadius: KOSE.s,
          }}>{hata}</div>
        )}

        <div style={{ display: "flex", gap: BOSLUK.s, marginTop: 2 }}>
          <button onClick={yukle} disabled={islemde || !dosya || !ad.trim()} style={{
            padding: "9px 20px", borderRadius: KOSE.tam, border: "none",
            background: (dosya && ad.trim() && !islemde) ? c.bg : "#ddd", color: "#fff",
            fontSize: YAZI.ikincil, fontWeight: 700,
            cursor: (dosya && ad.trim() && !islemde) ? "pointer" : "not-allowed",
          }}>{islemde ? "Yükleniyor..." : "Yükle"}</button>

          <button onClick={onKapat} style={{
            padding: "9px 16px", borderRadius: KOSE.tam,
            border: `1px solid ${RENK.cizgi}`, background: "#fff",
            color: RENK.metinIkincil, fontSize: YAZI.ikincil, cursor: "pointer",
          }}>Vazgeç</button>
        </div>
      </div>
    </Modal>
  );
}
