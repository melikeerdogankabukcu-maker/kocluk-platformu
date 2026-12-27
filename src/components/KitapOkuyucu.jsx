import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { imzaliKovaUrl } from "../lib/depo";
import { pdfAc } from "../lib/pdfSayfa";
import { kayitIcin } from "../lib/karalama";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";
import Modal from "./Modal";
import SayfaKaralama from "./SayfaKaralama";

// PDF kitabı sayfa sayfa açar, öğrenci üstüne yazar.
//
// ── NEDEN SAYFA SAYFA ───────────────────────────────────────────
// Envanterde bütün sayfalar birden çiziliyor; orası beş sayfalık bir
// form. Kitap üç yüz sayfa olabiliyor ve her sayfa birkaç yüz
// kilobaytlık bir görüntü — hepsini çizmek telefonu kilitler. Burada
// belge bir kez açılıyor, sayfa ancak görüntüleneceği zaman çiziliyor.
//
// ── KARALAMA SAYFA BAŞINA, OTURUMSUZ ────────────────────────────
// Test çözerken yazılanlar `oturum_karalamalari`na gidiyor ve oraya
// yazmak bir test OTURUMU gerektiriyor. Kitap üstünde çalışmak
// oturumsuz bir iş: öğrenci konu anlatımının kenarına not düşüyor,
// bir dahaki sefere kaldığı yerden devam ediyor. Ayrı tablo
// (kitap_karalamalari), anahtar öğrenci × banka × sayfa.
//
// ── KAYIT KENDİLİĞİNDEN ─────────────────────────────────────────
// Envanterde kayıt açık bir iş (teslim), burada değil: defter gibi
// davranıyor. Son çizimden bir buçuk saniye sonra yazılıyor —
// TestCoz'daki kuralın aynısı.
//
// ── İNDİRME YOK ─────────────────────────────────────────────────
// Ham PDF hiçbir yerde bağlantı olarak verilmiyor; yalnız sayfa
// görüntüsü tuvale çiziliyor. Bu kopyalamayı imkânsız kılmıyor
// (ekran görüntüsü her zaman mümkün), ham dosyayı dolaşıma
// sokmuyor.
const KAYIT_GECIKME = 1500;

export default function KitapOkuyucu({
  banka, userId, color: c, saltOkunur = false, ogrenciId, onKapat,
}) {
  // Koç salt okunur bakarken karalamalar ÖĞRENCİnin; kendi kimliğiyle
  // sorgulamak boş sonuç verirdi.
  const sahipId = saltOkunur ? (ogrenciId ?? userId) : userId;

  const [belge, setBelge]       = useState(null);   // pdfAc sonucu
  const [sayfaNo, setSayfaNo]   = useState(1);
  const [gorsel, setGorsel]     = useState(null);
  const [cizgiler, setCizgiler] = useState([]);
  const [durum, setDurum]       = useState("aciliyor");  // aciliyor | hazir | hata
  const [hata, setHata]         = useState(null);
  const [kayitDurumu, setKayitDurumu] = useState(null);  // null | "yaziliyor" | "yazildi"

  const zamanlayici = useRef(null);
  const sonKaydedilen = useRef(null);   // kaydedilmiş hâlin JSON'u

  // ── Belgeyi aç ────────────────────────────────────────────────
  useEffect(() => {
    let iptal = false;
    let acilan = null;
    (async () => {
      if (!banka?.pdf_yolu) {
        setHata("Bu kaynağın PDF'i yok.");
        setDurum("hata");
        return;
      }
      // İmza ömrü kısa: adres paylaşılabilir bir bağlantı ve bu bir
      // telif meselesi. Okuma süresince yetiyor.
      const url = await imzaliKovaUrl("kitap", banka.pdf_yolu, 900);
      if (iptal) return;
      if (!url) {
        setHata("PDF açılamadı.");
        setDurum("hata");
        return;
      }
      try {
        acilan = await pdfAc(url);
        if (iptal) { acilan.kapat(); return; }
        setBelge(acilan);
        setDurum("hazir");
      } catch (e) {
        if (iptal) return;
        console.error("[Kitap PDF]", e);
        setHata("PDF açılamadı: " + (e?.message ?? ""));
        setDurum("hata");
      }
    })();
    return () => { iptal = true; acilan?.kapat(); };
  }, [banka]);

  // ── Sayfayı çiz + o sayfanın karalamasını getir ───────────────
  useEffect(() => {
    if (!belge) return;
    let iptal = false;
    (async () => {
      // setGorsel etkinin GÖVDESİNDE değil içeride: gövdede
      // çağırmak zincirleme yeniden çizim doğuruyor (eslint de
      // uyarıyor) ve burada gereği yok — sayfa zaten eşzamansız
      // geliyor.
      setGorsel(null);
      const [veri, { veri: kayit }] = await Promise.all([
        belge.ciz(sayfaNo),
        calistir(
          supabase.from("kitap_karalamalari")
            .select("cizgiler")
            .eq("student_id", sahipId).eq("banka_id", banka.id).eq("sayfa", sayfaNo)
            .maybeSingle(),
          "Kitap karalamasi", { sessiz: true }),
      ]);
      if (iptal) return;
      setGorsel(veri);
      const gelen = kayit?.cizgiler ?? [];
      setCizgiler(gelen);
      sonKaydedilen.current = JSON.stringify(gelen);
      setKayitDurumu(null);
    })();
    return () => { iptal = true; };
  }, [belge, sayfaNo, banka, sahipId]);

  // ── Gecikmeli kayıt ───────────────────────────────────────────
  const kaydet = useCallback(async (liste) => {
    const temiz = kayitIcin(liste ?? []);
    const imza = JSON.stringify(temiz);
    if (imza === sonKaydedilen.current) return;

    setKayitDurumu("yaziliyor");
    const { hata: h } = await calistir(
      supabase.from("kitap_karalamalari").upsert({
        student_id: userId, banka_id: banka.id, sayfa: sayfaNo,
        cizgiler: temiz, updated_at: new Date().toISOString(),
      }, { onConflict: "student_id,banka_id,sayfa" }),
      "Kitap karalamasi", { sessiz: true });

    if (h) { setKayitDurumu(null); setHata("Yazdıklarınız kaydedilemedi."); return; }
    sonKaydedilen.current = imza;
    setKayitDurumu("yazildi");
  }, [userId, banka, sayfaNo]);

  const cizgiYaz = useCallback((yeni) => {
    setCizgiler(onceki => {
      const sonuc = typeof yeni === "function" ? yeni(onceki) : yeni;
      clearTimeout(zamanlayici.current);
      zamanlayici.current = setTimeout(() => kaydet(sonuc), KAYIT_GECIKME);
      return sonuc;
    });
  }, [kaydet]);

  // Sayfa değişirken ya da pencere kapanırken bekleyen kayıt uçmasın.
  const bekleyeniYaz = useCallback(() => {
    if (saltOkunur) return;
    clearTimeout(zamanlayici.current);
    kaydet(cizgiler);
  }, [saltOkunur, kaydet, cizgiler]);

  useEffect(() => () => clearTimeout(zamanlayici.current), []);

  const sayfaGit = (no) => {
    if (!belge || no < 1 || no > belge.sayfaSayisi || no === sayfaNo) return;
    bekleyeniYaz();
    setSayfaNo(no);
  };

  const kapat = () => { bekleyeniYaz(); onKapat?.(); };

  const dugme = (pasif) => ({
    padding: "6px 14px", borderRadius: KOSE.tam, cursor: pasif ? "default" : "pointer",
    border: `1.5px solid ${pasif ? RENK.cizgi : c.mid}`,
    background: "#fff", color: pasif ? RENK.metinSilik : c.text,
    fontSize: YAZI.mikro, fontWeight: 700, fontFamily: "inherit",
  });

  const sonSayfa = belge?.sayfaSayisi ?? banka?.pdf_sayfa ?? 1;

  return (
    <Modal title={banka?.ad ?? "Kitap"} onClose={kapat} maxWidth={860}>
      {hata && (
        <div style={{
          fontSize: YAZI.ikincil, color: "#A32D2D", background: "#FFF0F0",
          padding: "9px 11px", borderRadius: KOSE.s, marginBottom: BOSLUK.s,
        }}>{hata}</div>
      )}

      {durum === "aciliyor" && (
        <div style={{ fontSize: YAZI.ikincil, color: RENK.metinSilik, padding: "20px 0", textAlign: "center" }}>
          Kitap açılıyor...
        </div>
      )}

      {durum === "hazir" && (
        <>
          {/* Sayfa gezinmesi ÜSTTE: kitapta sayfa değiştirmek en sık
              yapılan iş, her seferinde aşağı kaydırmak gerekmesin. */}
          <div style={{
            display: "flex", alignItems: "center", gap: BOSLUK.s,
            flexWrap: "wrap", marginBottom: BOSLUK.s,
          }}>
            <button onClick={() => sayfaGit(sayfaNo - 1)}
              disabled={sayfaNo <= 1} style={dugme(sayfaNo <= 1)}>‹ Önceki</button>

            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <input
                type="number" min={1} max={sonSayfa} value={sayfaNo}
                onChange={e => {
                  const n = parseInt(e.target.value, 10);
                  if (Number.isFinite(n)) sayfaGit(n);
                }}
                style={{
                  width: 64, padding: "6px 8px", borderRadius: KOSE.s,
                  border: `1.5px solid ${RENK.cizgi}`, fontSize: YAZI.ikincil,
                  textAlign: "center", fontFamily: "inherit",
                }} />
              <span style={{ fontSize: YAZI.mikro, color: RENK.metinSilik }}>/ {sonSayfa}</span>
            </div>

            <button onClick={() => sayfaGit(sayfaNo + 1)}
              disabled={sayfaNo >= sonSayfa} style={dugme(sayfaNo >= sonSayfa)}>Sonraki ›</button>

            <span style={{ flex: 1 }} />

            {!saltOkunur && kayitDurumu && (
              <span style={{
                fontSize: YAZI.mikro,
                color: kayitDurumu === "yazildi" ? "#1A6B3C" : RENK.metinSilik,
              }}>{kayitDurumu === "yazildi" ? "kaydedildi" : "kaydediliyor..."}</span>
            )}
          </div>

          {!gorsel ? (
            <div style={{
              fontSize: YAZI.ikincil, color: RENK.metinSilik,
              padding: "40px 0", textAlign: "center",
            }}>Sayfa çiziliyor...</div>
          ) : (
            <SayfaKaralama
              src={gorsel} cizgiler={cizgiler} onCizgiler={cizgiYaz}
              color={c} saltOkunur={saltOkunur} />
          )}

          <div style={{ fontSize: YAZI.mikro, color: RENK.metinSilik, marginTop: BOSLUK.s, lineHeight: 1.5 }}>
            {saltOkunur
              ? "Öğrencinin bu sayfaya yazdıkları. Siz üstüne yazamazsınız."
              : "Yazdıklarınız sayfa başına kendiliğinden kaydediliyor; bir dahaki sefere kaldığınız yerden devam edersiniz."}
          </div>
        </>
      )}
    </Modal>
  );
}
