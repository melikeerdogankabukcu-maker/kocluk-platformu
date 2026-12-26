import { useState, useEffect, useCallback } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { ENVANTERLER, envanterBul } from "../lib/envanterler";
import { RENK, BOSLUK, KOSE, YAZI, SIMGE } from "../lib/tasarim";
import Card from "./Card";
import SectionTitle from "./SectionTitle";
import EnvanterDoldur from "./EnvanterDoldur";
import EnvanterPdfDoldur from "./EnvanterPdfDoldur";

// Öğrencinin envanterleri: platformun hazır envanterleri + koçunun
// kendi yüklediği envanterler, altında geçmiş sonuçlar.
//
// ── TEKRAR DOLDURULABİLİYOR ─────────────────────────────────────
// Benzersizlik kısıtı yok: aynı envanter üç ay sonra tekrar
// doldurulunca değişim görünüyor. Bu yüzden "doldurdun" diye
// kilitlemek yerine "son: 12 Kasım" yazıp yeniden doldurmaya izin
// veriyor.
export default function Envanterlerim({ userId, color: c, baslik = "Gelişim Envanterleri" }) {
  const [kocEnvanterleri, setKocEnvanterleri] = useState([]);
  const [sonuclar, setSonuclar] = useState([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [acik, setAcik] = useState(null);        // { envanter } | { kocEnvanteri }
  const [pdfAcik, setPdfAcik] = useState(null);  // { kocEnvanteri, sonuc }
  const [atamalar, setAtamalar] = useState([]);

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    const [{ veri: kocLar }, { veri: gecmis }] = await Promise.all([
      // Politika yalnız KOÇUNUN envanterlerini geçiriyor; süzgece
      // gerek yok, RLS zaten daraltıyor.
      calistir(supabase.from("koc_envanterleri")
        .select("id, ad, aciklama, tanim, pdf_yolu, pdf_sayfa")
        .order("created_at", { ascending: false }),
        "Koc envanterleri", { sessiz: true }),
      calistir(supabase.from("envanter_sonuclari")
        .select("id, envanter_kod, koc_envanteri_id, created_at, koc_degerlendirmesi")
        .eq("student_id", userId).order("created_at", { ascending: false }),
        "Envanter sonuclari", { sessiz: true }),
    ]);
    setKocEnvanterleri(kocLar ?? []);
    setSonuclar(gecmis ?? []);

    // Koçun atadıkları. İlke yalnız kendi satırlarını geçiriyor,
    // süzgece gerek yok.
    const { veri: atm } = await calistir(
      supabase.from("envanter_atamalari")
        .select("envanter_kod, koc_envanteri_id, not_metni, son_tarih"),
      "Envanter atamalari", { sessiz: true });
    setAtamalar(atm ?? []);

    setYukleniyor(false);
  }, [userId]);

  useEffect(() => { yukle(); }, [yukle]);

  const sonDoldurma = (kod, kocId) => sonuclar.find(s =>
    kod ? s.envanter_kod === kod : s.koc_envanteri_id === kocId);

  const tarih = (t) => t ? new Date(t).toLocaleDateString("tr-TR",
    { day: "numeric", month: "long" }) : "";

  const atamaBul = (kod, kocId) => atamalar.find(a =>
    kod ? a.envanter_kod === kod : a.koc_envanteri_id === kocId);

  const gunTarih = (t) => t
    ? new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })
    : "";

  const satir = (ad, aciklama, son, onBasla, anahtar, atama) => (
    <div key={anahtar} style={{
      display: "flex", alignItems: "center", gap: BOSLUK.s,
      padding: "10px 12px", borderRadius: KOSE.m,
      // Atanan envanter çerçevesinden belli oluyor: listede başa
      // geçmesi tek başına yetmiyor, öğrenci sıranın neden değiştiğini
      // göremez.
      border: atama ? `1.5px solid ${c.mid}` : `1px solid ${RENK.cizgi}`,
      background: atama ? c.light : RENK.yuzey,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: YAZI.ikincil, fontWeight: 600, color: RENK.metin,
          display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap",
        }}>
          {ad}
          {atama && (
            <span style={{
              fontSize: 9.5, fontWeight: 700, padding: "2px 8px", borderRadius: 99,
              background: c.bg, color: "#fff", whiteSpace: "nowrap",
            }}>koçun atadı</span>
          )}
        </div>
        {atama && (atama.not_metni || atama.son_tarih) && (
          <div style={{ fontSize: YAZI.mikro, color: c.text, marginTop: 2 }}>
            {[atama.not_metni, atama.son_tarih ? `son ${gunTarih(atama.son_tarih)}` : null]
              .filter(Boolean).join(" · ")}
          </div>
        )}
        <div style={{ fontSize: YAZI.mikro, color: RENK.metinSoluk, lineHeight: 1.45 }}>
          {son
            ? `Son: ${tarih(son.created_at)}${son.koc_degerlendirmesi ? " · koçun değerlendirdi" : " · koçun değerlendirmesi bekleniyor"}`
            : aciklama}
        </div>
      </div>
      <button onClick={onBasla} style={{
        flexShrink: 0, padding: "7px 15px", borderRadius: KOSE.tam, border: "none",
        background: son ? "#fff" : c.bg, color: son ? c.text : "#fff",
        boxShadow: son ? `inset 0 0 0 1.5px ${c.mid}` : "none",
        fontSize: YAZI.mikro, fontWeight: 700, cursor: "pointer",
      }}>{son ? "Tekrar doldur" : "Doldur"}</button>
    </div>
  );

  // Hiç envanter yoksa kart görünmesin — ama hazır envanter her zaman
  // en az bir tane var, yani bu yalnız yükleme anında geçerli.
  if (!yukleniyor && ENVANTERLER.length === 0 && kocEnvanterleri.length === 0) return null;

  return (
    <>
      <Card id="bolum-envanter">
        <SectionTitle simge={SIMGE.envanter} title={baslik} color={c.mid} />

        {yukleniyor ? (
          <div style={{ fontSize: YAZI.ikincil, color: RENK.metinSoluk }}>Yükleniyor...</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.s }}>
            {/* ── ATANANLAR BAŞA ────────────────────────────────
                Atama bir öneri, kapı değil: hepsi listede kalıyor,
                atanan yalnız başa geçiyor ve işaretli duruyor. Koç
                atamayı unutursa öğrenci yine her envanteri görüyor. */}
            {[
              ...ENVANTERLER.map(e => ({
                anahtar: `h-${e.kod}`,
                ad: e.ad,
                aciklama: `${e.sure} · puan yok, öneri çıkıyor`,
                son: sonDoldurma(e.kod, null),
                atama: atamaBul(e.kod, null),
                ac: () => setAcik({ envanter: e }),
              })),
              ...kocEnvanterleri.map(k => ({
                anahtar: `k-${k.id}`,
                ad: k.ad,
                aciklama: k.aciklama || (k.pdf_yolu
                  ? `Koçunun yüklediği form · ${k.pdf_sayfa ?? "?"} sayfa · üstüne yazarak doldurun`
                  : `Koçunun hazırladığı envanter · ${k.tanim?.sorular?.length ?? 0} soru`),
                son: sonDoldurma(null, k.id),
                atama: atamaBul(null, k.id),
                // PDF tabanlıysa karalama ekranı, değilse soru ekranı.
                // Doldurma boş sayfayla başlıyor (her doldurma ayrı
                // kayıt); önceki doldurmaya koç kendi panelinden bakıyor.
                ac: () => k.pdf_yolu
                  ? setPdfAcik({ kocEnvanteri: k })
                  : setAcik({ kocEnvanteri: k }),
              })),
            ]
              .sort((a, b) => (b.atama ? 1 : 0) - (a.atama ? 1 : 0))
              .map(x => satir(x.ad, x.aciklama, x.son, x.ac, x.anahtar, x.atama))}
          </div>
        )}

        {/* Koçun değerlendirmeleri. Öğrenci kendi önerilerini doldurma
            sonunda görüyor; burada koçun yazdığı duruyor. */}
        {sonuclar.some(s => s.koc_degerlendirmesi) && (
          <div style={{ marginTop: BOSLUK.m }}>
            <div style={{ fontSize: YAZI.mikro, fontWeight: 700, color: RENK.metinSoluk, marginBottom: 6 }}>
              KOÇUNUN DEĞERLENDİRMESİ
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {sonuclar.filter(s => s.koc_degerlendirmesi).map(s => (
                <div key={s.id} style={{
                  padding: "10px 12px", borderRadius: KOSE.m,
                  background: c.light, color: c.text, fontSize: YAZI.kucuk, lineHeight: 1.55,
                }}>
                  <div style={{ fontSize: YAZI.mikro, color: c.mid, marginBottom: 3 }}>
                    {envanterBul(s.envanter_kod)?.ad
                      ?? kocEnvanterleri.find(k => k.id === s.koc_envanteri_id)?.ad
                      ?? "Envanter"} · {tarih(s.created_at)}
                  </div>
                  {s.koc_degerlendirmesi}
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {pdfAcik && (
        <EnvanterPdfDoldur
          kocEnvanteri={pdfAcik.kocEnvanteri}
          userId={userId} color={c}
          onKapat={() => { setPdfAcik(null); yukle(); }}
          onKaydedildi={yukle} />
      )}

      {acik && (
        <EnvanterDoldur
          envanter={acik.envanter} kocEnvanteri={acik.kocEnvanteri}
          studentId={userId} color={c}
          onKapat={() => { setAcik(null); yukle(); }}
          onKaydedildi={yukle}
        />
      )}
    </>
  );
}
