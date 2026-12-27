import { useState, useEffect, useCallback } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { pdfSayfaSayisi } from "../lib/pdfSayfa";
import KitapOkuyucu from "./KitapOkuyucu";
import { useTopics } from "../lib/TopicsContext";
import { sadelestir } from "../lib/konuEslestir";
import { RENK, BOSLUK, KOSE, YAZI, SIMGE } from "../lib/tasarim";
import { isbnCoz, isbnYaz } from "../lib/isbn";
import { kitapAra } from "../lib/kitapBilgisi";
import { taramaVarMi } from "../lib/kodOkuyucu";
import BarkodTarayici from "./BarkodTarayici";
import CevapAnahtari from "./CevapAnahtari";
import SoruYonetimi from "./SoruYonetimi";
import { HAK_DURUMU } from "../lib/hakDurumu";
import Card from "./Card";
import SectionTitle from "./SectionTitle";
import IcindekilerAktar from "./IcindekilerAktar";

// Soru bankası kitaplığı — hem koçta hem öğrencide.
//
// Koçun eklediği kitap bütün öğrencileri için ortak: aynı kitabı beş
// öğrenci çözüyorsa içindekiler beş kez ayrıştırılmasın. Öğrenci de
// KENDİ elindeki kaynağı ekleyebiliyor; koç onu görüyor, çünkü
// öğrencinin elinde olmayan bir kitaptan ödev veremez.
//
// ── EKLEYEN YÖNETİR ─────────────────────────────────────────────
// Herkes yalnızca kendi eklediği kaynağı düzenleyip silebiliyor (RLS).
// Karşı tarafın kitabı listede salt okunur duruyor: kimin ne eklediği
// belli olsun ve kimse ötekinin kaynağını sessizce değiştirmesin.
//
// Bölümlerin müfredat konusuna bağlanması ödev önerisinin temeli:
// "öğrenci şu konuda zayıf" bilgisi zaten var, eksik olan o konunun
// hangi kitabın hangi sayfalarında olduğuydu.

export default function SoruBankasi({ userId, students = [], color: c, rol = "teacher" }) {
  const { sinavTurleri, examSubjectsOf, topicsOf } = useTopics();

  const [acik,     setAcik]     = useState(false);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [bankalar, setBankalar] = useState([]);
  const [bolumMap, setBolumMap] = useState({});      // banka_id -> bölümler
  const [secili,   setSecili]   = useState(null);    // açık kitabın id'si
  const [yeniForm, setYeniForm] = useState(null);    // null = form kapalı
  const [tarayici, setTarayici] = useState(false);   // barkod penceresi açık mı
  const [isbnHata, setIsbnHata] = useState(null);
  const [kitapAraniyor, setKitapAraniyor] = useState(false);
  const [kitapOnerisi, setKitapOnerisi] = useState(null);   // { ad, yayinevi, yil } | "yok"
  // Hangi bölümün cevap anahtarı açık + hangi bölümlerde anahtar var
  const [soruBanka, setSoruBanka] = useState(null);   // soru yönetimi açık mı
  const [anahtarBolum, setAnahtarBolum] = useState(null);
  const [anahtarli, setAnahtarli] = useState({});   // bolum_id -> { soru_sayisi, sik_sayisi }
  const [aktaran,  setAktaran]  = useState(null);    // içindekiler aktarılan kitabın id'si
  const [duzenlenen, setDuzenlenen] = useState(null); // { id, ad, yayinevi, sinav_turu, ders }
  const [islemde,  setIslemde]  = useState(false);
  const [bilgi,    setBilgi]    = useState(null);   // son işlemin sonucu
  // banka_id -> Set(student_id). Boş küme = tüm öğrencilere açık.
  const [atamalar, setAtamalar] = useState({});
  const [okunan, setOkunan] = useState(null);      // PDF okuyucuda açık kitap
  const [pdfYukleniyor, setPdfYukleniyor] = useState(null);  // yüklenen bankanın id'si

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    const { veri } = await calistir(
      supabase.from("soru_bankalari")
        .select("*, sahip:users!soru_bankalari_sahip_id_fkey(full_name)")
        .order("created_at", { ascending: false }),
      "Soru bankalari"
    );
    const liste = veri ?? [];
    setBankalar(liste);

    if (liste.length > 0) {
      // Bölümler tek sorguda: kitap başına ayrı istek, on kitaplı bir
      // kütüphanede on tur demekti.
      const { veri: bolumler } = await calistir(
        supabase.from("soru_bankasi_bolumleri").select("*")
          .in("banka_id", liste.map(b => b.id))
          .order("sira", { ascending: true }),
        "Soru bankasi bolumleri", { sessiz: true }
      );
      const harita = {};
      (bolumler ?? []).forEach(b => { (harita[b.banka_id] ??= []).push(b); });
      setBolumMap(harita);

      // Tablo yoksa (migration çalışmadıysa) sessizce boş geçiyor:
      // tanımlama olmadan da kitaplık eskisi gibi çalışıyor.
      const { veri: atama } = await calistir(
        supabase.from("soru_bankasi_atamalari").select("*")
          .in("banka_id", liste.map(b => b.id)),
        "Kaynak atamalari", { sessiz: true }
      );
      const aHarita = {};
      (atama ?? []).forEach(a => { (aHarita[a.banka_id] ??= new Set()).add(a.student_id); });
      setAtamalar(aHarita);

      // Hangi bölümde cevap anahtarı var? Anahtarın KENDİSİ çekilmiyor,
      // yalnız soru sayısı: listede göstermek için yeterli ve anahtarı
      // gereksiz yere belleğe almamak daha doğru.
      const bolumIdler = Object.values(harita).flat().map(x => x.id);
      if (bolumIdler.length) {
        const { veri: anahtarlar } = await calistir(
          supabase.from("cevap_anahtarlari").select("bolum_id, soru_sayisi, sik_sayisi").in("bolum_id", bolumIdler),
          "Cevap anahtarlari", { sessiz: true }
        );
        const kHarita = {};
        (anahtarlar ?? []).forEach(k => {
          kHarita[k.bolum_id] = { soru_sayisi: k.soru_sayisi, sik_sayisi: k.sik_sayisi };
        });
        setAnahtarli(kHarita);
      } else setAnahtarli({});
    } else { setBolumMap({}); setAtamalar({}); setAnahtarli({}); }

    setYukleniyor(false);
  }, []);

  useEffect(() => { if (acik) yukle(); }, [acik, yukle]);

  // ── KİTABA PDF YÜKLEME ──────────────────────────────────────
  // Sayfa fotoğrafı akışının YERİNE değil YANINA: bugün yüklü
  // bankalar ve cevap anahtarları olduğu gibi çalışıyor, tek bir
  // sayfayı telefonla çekmek hâlâ pratik. Elde PDF varken sayfa
  // sayfa fotoğraflamak gereksiz bir ara adımdı.
  //
  // Yükleyen koç da olabilir öğrenci de: banka ilkesi zaten
  // `sahip_id = auth.uid()` diyor, yeni bir yetki açılmıyor.
  const pdfYukle = async (banka, dosya) => {
    if (!dosya) return;
    setBilgi(null);
    if (dosya.type !== "application/pdf") { setBilgi("Yalnız PDF yüklenebilir."); return; }
    if (dosya.size > 50 * 1024 * 1024) {
      setBilgi(`Dosya çok büyük (${(dosya.size / 1048576).toFixed(0)} MB). Sınır 50 MB.`);
      return;
    }

    setPdfYukleniyor(banka.id);

    // Sayfa sayısı YÜKLEMEDEN ÖNCE okunuyor: bozuk ya da şifreli bir
    // PDF'i depoya koyup sonra açılamadığını görmektense burada
    // söylemek daha dürüst.
    let sayfa;
    try {
      sayfa = await pdfSayfaSayisi(dosya);
    } catch (e) {
      console.error("[Kitap PDF okuma]", e);
      setPdfYukleniyor(null);
      setBilgi("PDF okunamadı. Şifreli ya da bozuk olabilir.");
      return;
    }

    const yol = `${userId}/${crypto.randomUUID()}.pdf`;
    const { error: yuklemeHatasi } = await supabase.storage
      .from("kitap").upload(yol, dosya, { contentType: "application/pdf" });
    if (yuklemeHatasi) {
      setPdfYukleniyor(null);
      setBilgi("Yüklenemedi: " + yuklemeHatasi.message);
      return;
    }

    const eski = banka.pdf_yolu;
    const { hata } = await calistir(
      supabase.from("soru_bankalari")
        .update({ pdf_yolu: yol, pdf_sayfa: sayfa }).eq("id", banka.id),
      "Kitap pdf", { sessiz: true });

    if (hata) {
      // Satır güncellenemediyse dosya ortada kalmasın: kimsenin
      // göremediği bir PDF depoda yer tutar, kota bu projede dar.
      await supabase.storage.from("kitap").remove([yol]);
      setPdfYukleniyor(null);
      setBilgi("Kaydedilemedi: " + (hata.message ?? ""));
      return;
    }

    // Eskisi artık hiçbir satırın işaret etmediği bir dosya.
    if (eski) await supabase.storage.from("kitap").remove([eski]);

    setPdfYukleniyor(null);
    setBilgi(`PDF yüklendi (${sayfa} sayfa).`);
    yukle();
  };

  const kitapEkle = async () => {
    if (!yeniForm?.ad?.trim()) return;
    setIslemde(true);
    const { hata } = await calistir(
      supabase.from("soru_bankalari").insert({
        sahip_id:   userId,
        ad:         yeniForm.ad.trim(),
        yayinevi:   yeniForm.yayinevi?.trim() || null,
        sinav_turu: yeniForm.sinav_turu || null,
        ders:       yeniForm.ders || null,
        // Sağlaması tutmayan numara hiç kaydedilmiyor: yanlış ISBN,
        // ileride "aynı kitap mı" sorusunu sessizce yanlış cevaplar.
        isbn:       isbnCoz(yeniForm.isbn).isbn,
      }),
      "Kitap ekleme"
    );
    setIslemde(false);
    if (hata) return;
    setYeniForm(null);
    yukle();
  };

  // Kaynak bilgilerini güncelle. Bölümlere DOKUNMUYOR: kitabın adını
  // düzeltmek içindekileri yeniden aktarmayı gerektirmemeli.
  const kitapGuncelle = async () => {
    if (!duzenlenen?.ad?.trim()) return;
    setIslemde(true);
    const { hata } = await calistir(
      supabase.from("soru_bankalari").update({
        hak_durumu: duzenlenen.hak_durumu ?? "deneme",
        kuruma_acik: !!duzenlenen.kuruma_acik,
        ad:         duzenlenen.ad.trim(),
        yayinevi:   duzenlenen.yayinevi?.trim() || null,
        sinav_turu: duzenlenen.sinav_turu || null,
        ders:       duzenlenen.ders || null,
      }).eq("id", duzenlenen.id),
      "Kaynak guncelleme"
    );
    setIslemde(false);
    if (hata) return;
    setDuzenlenen(null);
    yukle();
  };

  const kitapSil = async (b) => {
    const adet = (bolumMap[b.id] ?? []).length;
    if (!window.confirm(
      `"${b.ad}" kitaplıktan silinsin mi?\n\n` +
      (adet > 0 ? `${adet} bölüm de silinecek. ` : "") +
      `Bu kitaptan verilmiş görevler silinmez, kaynak bağı kopar.`
    )) return;
    setIslemde(true);
    const { hata } = await calistir(
      supabase.from("soru_bankalari").delete().eq("id", b.id),
      "Kitap silme"
    );
    setIslemde(false);
    if (hata) return;
    if (secili === b.id) setSecili(null);
    yukle();
  };

  // İçindekiler kaydı — ÜSTÜNE YAZMIYOR, EKLİYOR.
  //
  // Önceki sürüm önce bütün bölümleri siliyordu. Sonucu şuydu: bir
  // kitabın içindekileri iki sayfaysa, ikinci sayfayı aktaran koç
  // birinciyi kaybediyordu — üstelik bunu ancak kaydettikten sonra
  // fark ediyordu. İçindekiler çoğu kitapta birden fazla sayfa ve
  // fotoğraf fotoğraf aktarılıyor; doğal akış eklemek.
  //
  // ── TEKRAR EDENLER ATLANIYOR ──────────────────────────────────
  // Ekleme, aynı sayfayı iki kez aktaran koçta her bölümü iki kez
  // gösterme riski taşıyor. Aynı başlık + aynı başlangıç sayfası
  // zaten varsa o satır yazılmıyor ve koça kaç tanesinin atlandığı
  // söyleniyor.
  const bolumleriKaydet = async (banka, bolumler) => {
    setIslemde(true);
    const mevcut = bolumMap[banka.id] ?? [];
    const anahtar = (baslik, sayfa) => `${sadelestir(baslik)}#${sayfa ?? ""}`;
    const varolan = new Set(mevcut.map(b => anahtar(b.baslik, b.sayfa_bas)));

    const yeniler = bolumler.filter(b => !varolan.has(anahtar(b.baslik, b.sayfaBas)));
    const atlanan = bolumler.length - yeniler.length;

    if (yeniler.length === 0) {
      setIslemde(false);
      setBilgi(`Bu bölümlerin hepsi kitapta zaten var (${atlanan} satır atlandı).`);
      setAktaran(null);
      setSecili(banka.id);
      return;
    }

    // Sıra mevcutların devamından: yeni satırlar listenin sonuna
    // eklensin, araya karışmasın.
    const enBuyukSira = mevcut.reduce((m, b) => Math.max(m, b.sira ?? 0), 0);

    const { hata } = await calistir(
      supabase.from("soru_bankasi_bolumleri").insert(
        yeniler.map((b, i) => ({
          banka_id:  banka.id,
          sira:      enBuyukSira + i + 1,
          baslik:    b.baslik,
          konu:      b.konu || null,
          sayfa_bas: b.sayfaBas ?? null,
          sayfa_son: b.sayfaSon ?? null,
        }))
      ),
      "Bolum kaydetme"
    );
    setIslemde(false);
    if (hata) return;
    setBilgi(`${yeniler.length} bölüm eklendi.` +
      (atlanan > 0 ? ` ${atlanan} satır zaten vardı, atlandı.` : ""));
    setAktaran(null);
    setSecili(banka.id);
    yukle();
  };

  // İçindekileri tamamen temizle.
  //
  // Ekleme varsayılan olunca, baştan almak isteyen koçun elinde bir yol
  // kalmıyordu: eskiden yeniden aktarmak sessizce siliyordu, artık
  // silmiyor. Bu düğme o işi AÇIKÇA ve onay alarak yapıyor.
  const bolumleriTemizle = async (banka) => {
    const adet = (bolumMap[banka.id] ?? []).length;
    if (adet === 0) return;
    if (!window.confirm(
      `"${banka.ad}" kitabının ${adet} bölümü silinsin mi?

` +
      `İçindekileri baştan aktarmak için kullanın. Bu kitaptan verilmiş ` +
      `görevler silinmez.`
    )) return;
    setIslemde(true);
    const { hata } = await calistir(
      supabase.from("soru_bankasi_bolumleri").delete().eq("banka_id", banka.id),
      "Bolumleri temizleme"
    );
    setIslemde(false);
    if (hata) return;
    setBilgi(`${adet} bölüm silindi.`);
    yukle();
  };

  // Bir öğrenciyi kaynağa ekle / çıkar.
  //
  // Liste BOŞKEN kaynak tüm öğrencilere açık; ilk öğrenci eklendiği an
  // kural daralıyor. Bu, mevcut kaynakların bu özellik eklenince
  // birdenbire görünmez olmasını engelliyor.
  const atamaDegistir = async (banka, ogrenciId, ekle) => {
    setIslemde(true);
    const { hata } = ekle
      ? await calistir(
          supabase.from("soru_bankasi_atamalari")
            .upsert({ banka_id: banka.id, student_id: ogrenciId },
                    { onConflict: "banka_id,student_id" }),
          "Kaynak atama")
      : await calistir(
          supabase.from("soru_bankasi_atamalari").delete()
            .eq("banka_id", banka.id).eq("student_id", ogrenciId),
          "Kaynak atamasi kaldirma");
    setIslemde(false);
    if (hata) return;
    setAtamalar(a => {
      const kume = new Set(a[banka.id] ?? []);
      if (ekle) kume.add(ogrenciId); else kume.delete(ogrenciId);
      return { ...a, [banka.id]: kume };
    });
  };

  // Kitabın dersine ait müfredat konuları. Ders seçilmemişse o sınavın
  // tüm dersleri birleştiriliyor — eşleştirme yine çalışsın.
  const kitabinKonulari = (banka) => {
    const tur = banka.sinav_turu || sinavTurleri[0];
    if (banka.ders) return topicsOf(tur, banka.ders);
    return examSubjectsOf(tur).flatMap(d => topicsOf(tur, d));
  };

  // ISBN'den kitap bilgisi. Gelen ad DOĞRUDAN yazılmıyor: öneri olarak
  // gösterilip onaylanıyor. Koç zaten bir ad yazmış olabilir ve
  // katalogdaki ad her zaman daha iyi değil (yayınevi kısaltmaları,
  // yılı adın içine koyan kayıtlar).
  const kitabiAra = async () => {
    const { isbn, hata } = isbnCoz(yeniForm?.isbn);
    if (hata || !isbn) { setIsbnHata(hata ?? "ISBN girin."); return; }
    setKitapAraniyor(true);
    setKitapOnerisi(null);
    setIsbnHata(null);
    const { kitap, hata: aramaHatasi } = await kitapAra(isbn);
    setKitapAraniyor(false);
    if (aramaHatasi) { setIsbnHata(aramaHatasi); return; }
    // Bulunamamak HATA DEĞİL: sınav kaynaklarının çoğu katalogda yok.
    setKitapOnerisi(kitap ?? "yok");
  };

  const girdiStil = {
    width: "100%", boxSizing: "border-box", padding: "9px 12px",
    borderRadius: KOSE.m, border: `1.5px solid ${RENK.cizgi}`, fontSize: YAZI.ikincil,
  };

  const aktarilanKitap = bankalar.find(b => b.id === aktaran);

  return (
    <Card id="bolum-soru-bankasi">
      <SectionTitle simge={SIMGE.kaynak} title={`Soru Bankası${bankalar.length ? ` (${bankalar.length})` : ""}`}
        color={c.mid} acik={acik} onToggle={() => setAcik(v => !v)} />

      {!acik ? null : yukleniyor ? (
        <div style={{ fontSize: YAZI.ikincil, color: RENK.metinCokSoluk, padding: "12px 0", textAlign: "center" }}>
          Yükleniyor...
        </div>
      ) : aktarilanKitap ? (
        <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.m }}>
          <div style={{ fontSize: YAZI.govde, fontWeight: 700, color: RENK.metinBaslik }}>
            {aktarilanKitap.ad} — içindekiler
          </div>
          <IcindekilerAktar
            konular={kitabinKonulari(aktarilanKitap)}
            color={c}
            kaydediliyor={islemde}
            onKaydet={(bolumler) => bolumleriKaydet(aktarilanKitap, bolumler)}
            onVazgec={() => setAktaran(null)}
          />
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.s }}>
          {bilgi && (
            <div style={{
              fontSize: YAZI.ikincil, color: RENK.basari.metin, background: RENK.basari.zemin,
              padding: `${BOSLUK.s}px ${BOSLUK.m}px`, borderRadius: KOSE.m, lineHeight: 1.5,
            }}>{bilgi}</div>
          )}
          {/* Kitap listesi */}
          {bankalar.length === 0 && !yeniForm && (
            <div style={{ fontSize: YAZI.ikincil, color: RENK.metinCokSoluk, padding: "10px 0", textAlign: "center", lineHeight: 1.55 }}>
              {rol === "student"
                ? "Henüz kaynak yok. Elindeki soru bankalarını ekleyip içindekilerini aktarırsan koçun onlardan ödev verebilir."
                : "Henüz kitap yok. Kullandığınız soru bankalarını ekleyip içindekilerini aktarın; ödev önerileri bu kitapların sayfalarından çıkacak."}
            </div>
          )}

          {bankalar.map(b => {
            const bolumler = bolumMap[b.id] ?? [];
            const bagli = bolumler.filter(x => x.konu).length;
            const isOpen = secili === b.id;
            const benim  = b.sahip_id === userId;
            return (
              <div key={b.id} style={{
                borderRadius: KOSE.m, border: `1px solid ${RENK.cizgi}`,
                background: RENK.yuzey, overflow: "hidden",
              }}>
                <div onClick={() => setSecili(isOpen ? null : b.id)} style={{
                  display: "flex", alignItems: "center", gap: BOSLUK.s,
                  padding: `${BOSLUK.s}px ${BOSLUK.m}px`, cursor: "pointer",
                }}>
                  <span style={{ fontSize: 15, flexShrink: 0 }}>📕</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: YAZI.ikincil, fontWeight: 600, color: RENK.metin }}>{b.ad}</div>
                    <div style={{ fontSize: YAZI.mikro, color: RENK.metinSilik, marginTop: 1 }}>
                      {[
                        b.yayinevi, b.sinav_turu, b.ders,
                        // Kimin eklediği görünüyor: karşı tarafın kaynağı
                        // salt okunur ve bunun nedeni belli olsun.
                        benim ? null : (b.sahip?.full_name ?? "başkası") + " ekledi",
                      ].filter(Boolean).join(" · ") || "bilgi girilmedi"}
                    </div>
                  </div>
                  <span style={{ fontSize: YAZI.mikro, color: RENK.metinSoluk, flexShrink: 0 }}>
                    {bolumler.length === 0 ? "içindekiler yok" : `${bagli}/${bolumler.length} bölüm bağlı`}
                  </span>
                  {/* Dijital test: sorular burada yönetiliyor. Yalnız
                      kitabın sahibinde — doğru cevap sorunun içinde. */}
                  {benim && rol !== "student" && (
                    <button onClick={(e) => { e.stopPropagation(); setSoruBanka(b); }} style={{
                      flexShrink: 0, fontSize: YAZI.mikro, cursor: "pointer",
                      padding: "2px 9px", borderRadius: KOSE.tam,
                      border: `1px solid ${RENK.cizgi}`, background: "#fff", color: RENK.metinSoluk,
                    }}>❓ sorular</button>
                  )}
                  <span style={{ fontSize: YAZI.kucuk, color: c.mid, fontWeight: 700, flexShrink: 0 }}>
                    {isOpen ? "▴" : "▾"}
                  </span>
                </div>

                {isOpen && (
                  <div style={{ padding: `0 ${BOSLUK.m}px ${BOSLUK.m}px`, display: "flex", flexDirection: "column", gap: BOSLUK.s }}>
                    {bolumler.length > 0 && (
                      <div style={{ display: "flex", flexDirection: "column", gap: 3, maxHeight: 260, overflowY: "auto" }}>
                        {bolumler.map(x => (
                          <div key={x.id} style={{
                            display: "flex", gap: BOSLUK.s, alignItems: "baseline",
                            fontSize: YAZI.kucuk, padding: "3px 0",
                            borderBottom: `1px solid ${RENK.cizgiSolgun}`,
                          }}>
                            <span style={{ color: RENK.metinSilik, flexShrink: 0, minWidth: 54 }}>
                              {x.sayfa_bas}–{x.sayfa_son ?? "?"}
                            </span>
                            <span style={{ flex: 1, minWidth: 0, color: RENK.metin }}>{x.baslik}</span>
                            <span style={{
                              flexShrink: 0, fontSize: YAZI.mikro,
                              color: x.konu ? c.text : RENK.uyari.metin,
                            }}>{x.konu ?? "bağlanmadı"}</span>
                            {/* Cevap anahtarı yalnız kitabın sahibinde:
                                anahtar öğrenciye kapalı (veritabanında da
                                politikası yok). */}
                            {benim && rol !== "student" && (<>
                              <button onClick={() => setAnahtarBolum(x)} style={{
                                flexShrink: 0, fontSize: YAZI.mikro, cursor: "pointer",
                                padding: "2px 8px", borderRadius: KOSE.tam,
                                border: `1px solid ${anahtarli[x.id] ? c.mid : RENK.cizgi}`,
                                background: anahtarli[x.id] ? c.light : "#fff",
                                color: anahtarli[x.id] ? c.text : RENK.metinSoluk,
                                fontWeight: anahtarli[x.id] ? 700 : 500,
                              }}>{anahtarli[x.id] ? `🔑 ${anahtarli[x.id].soru_sayisi} soru` : "🔑 anahtar"}</button>
                            </>)}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* ── BU KAYNAĞI KİMLER KULLANIYOR ──────────────
                        Kitap fiziksel bir nesne: öğrencinin elinde
                        olmayan kaynaktan ödev vermek anlamsız. Liste
                        BOŞKEN kaynak tüm öğrencilere açık kalıyor —
                        aksi hâlde bu özellik eklendiği anda mevcut
                        kaynaklar hiç kimseye görünmez olurdu. */}
                    {benim && rol !== "student" && students.length > 0 && (() => {
                      const secilenler = atamalar[b.id] ?? new Set();
                      const hepsi = secilenler.size === 0;
                      return (
                        <div style={{
                          padding: BOSLUK.m, borderRadius: KOSE.m,
                          background: RENK.yuzey, border: `1px solid ${RENK.cizgi}`,
                        }}>
                          <div style={{
                            fontSize: YAZI.mikro, fontWeight: 700, color: RENK.metinCokSoluk,
                            letterSpacing: 0.3, marginBottom: BOSLUK.s,
                          }}>
                            BU KAYNAK KİMDE VAR — {hepsi
                              ? "tüm öğrencileriniz"
                              : `${secilenler.size} öğrenci`}
                          </div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: BOSLUK.xs }}>
                            {students.map(o => {
                              const secili2 = secilenler.has(o.id);
                              return (
                                <button key={o.id} disabled={islemde}
                                  onClick={() => atamaDegistir(b, o.id, !secili2)} style={{
                                    padding: "5px 11px", borderRadius: KOSE.tam,
                                    fontSize: YAZI.kucuk, fontWeight: 600, cursor: "pointer",
                                    border: `1.5px solid ${secili2 ? c.bg : RENK.cizgi}`,
                                    background: secili2 ? c.bg : "#fff",
                                    color: secili2 ? "#fff" : RENK.metinSoluk,
                                  }}>{o.full_name}</button>
                              );
                            })}
                          </div>
                          <div style={{ fontSize: YAZI.mikro, color: RENK.metinSilik, marginTop: BOSLUK.s, lineHeight: 1.5 }}>
                            {hepsi
                              ? "Kimse seçilmediği için bu kaynak tüm öğrencilerinize açık. Bir öğrenci seçtiğinizde yalnızca seçtikleriniz görür ve ödev önerisi yalnızca onlara bu kaynaktan çıkar."
                              : "Yalnızca seçili öğrenciler bu kaynağı görüyor. Hepsinin seçimini kaldırırsanız kaynak yine tüm öğrencilerinize açılır."}
                          </div>
                        </div>
                      );
                    })()}

                    {!benim && (
                      <div style={{ fontSize: YAZI.mikro, color: RENK.metinSilik, lineHeight: 1.5 }}>
                        Bu kaynağı {b.sahip?.full_name ?? "başka biri"} ekledi; yalnızca ekleyen düzenleyebilir.
                      </div>
                    )}
                    {/* Düzenleme formu — yalnızca ekleyende */}
                    {benim && duzenlenen?.id === b.id && (
                      <div style={{
                        display: "flex", flexDirection: "column", gap: BOSLUK.s,
                        padding: BOSLUK.m, borderRadius: KOSE.m,
                        background: "#fff", border: `1.5px solid ${c.mid}`,
                      }}>
                        <input autoFocus value={duzenlenen.ad} placeholder="Kaynak adı"
                          onChange={e => setDuzenlenen(d => ({ ...d, ad: e.target.value }))}
                          style={girdiStil} />
                        <input value={duzenlenen.yayinevi} placeholder="Yayınevi"
                          onChange={e => setDuzenlenen(d => ({ ...d, yayinevi: e.target.value }))}
                          style={girdiStil} />
                        {/* Kurum içi paylaşım SEÇMELİ. Bu migration'dan
                            ÖNCE açılmış kitaplar açık geldi; yeni
                            açılanlar kapalı başlıyor. */}
                        <label style={{
                          display: "flex", alignItems: "center", gap: 8, cursor: "pointer",
                          fontSize: YAZI.mikro, color: RENK.metinIkincil, lineHeight: 1.5,
                        }}>
                          <input type="checkbox" checked={!!duzenlenen.kuruma_acik}
                            onChange={e => setDuzenlenen(d => ({ ...d, kuruma_acik: e.target.checked }))}
                            style={{ width: 16, height: 16, flexShrink: 0, cursor: "pointer" }} />
                          <span>Kurumumdaki diğer koçlar da görebilsin</span>
                        </label>

                        <label style={{ fontSize: YAZI.mikro, color: RENK.metinIkincil }}>
                          <div style={{ marginBottom: 3 }}>Soruların durumu</div>
                          <select value={duzenlenen.hak_durumu ?? "deneme"}
                            onChange={e => setDuzenlenen(d => ({ ...d, hak_durumu: e.target.value }))}
                            style={{ ...girdiStil, width: "100%" }}>
                            {HAK_DURUMU.map(h => <option key={h.kod} value={h.kod}>{h.ad}</option>)}
                          </select>
                        </label>
                        <div style={{ display: "flex", gap: BOSLUK.s }}>
                          <select value={duzenlenen.sinav_turu}
                            onChange={e => setDuzenlenen(d => ({ ...d, sinav_turu: e.target.value, ders: "" }))}
                            style={{ ...girdiStil, flex: 1 }}>
                            <option value="">Sınav türü...</option>
                            {sinavTurleri.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                          <select value={duzenlenen.ders}
                            onChange={e => setDuzenlenen(d => ({ ...d, ders: e.target.value }))}
                            style={{ ...girdiStil, flex: 1 }}>
                            <option value="">Ders...</option>
                            {(duzenlenen.sinav_turu ? examSubjectsOf(duzenlenen.sinav_turu) : []).map(d => (
                              <option key={d} value={d}>{d}</option>
                            ))}
                          </select>
                        </div>
                        {/* Ders değişikliği kayıtlı bölümlerin konu bağını
                            OTOMATİK yenilemiyor: sessizce yeniden eşleştirseydik
                            koçun elle düzelttiği bağlar da silinirdi. */}
                        {bolumler.length > 0 && duzenlenen.ders !== (b.ders ?? "") && (
                          <div style={{
                            fontSize: YAZI.mikro, color: RENK.uyari.metin, background: RENK.uyari.zemin,
                            padding: `${BOSLUK.s}px ${BOSLUK.m}px`, borderRadius: KOSE.s, lineHeight: 1.5,
                          }}>
                            Ders değişiyor. Kayıtlı {bolumler.length} bölümün konu bağı olduğu gibi
                            kalır; yeni derse göre eşleştirmek için içindekileri yeniden aktarın.
                          </div>
                        )}
                        <div style={{ display: "flex", gap: BOSLUK.s }}>
                          <button onClick={kitapGuncelle} disabled={islemde || !duzenlenen.ad.trim()} style={{
                            flex: 1, padding: "9px 0", borderRadius: KOSE.m, border: "none",
                            background: duzenlenen.ad.trim() ? c.bg : "#ddd", color: "#fff",
                            fontSize: YAZI.ikincil, fontWeight: 700, cursor: "pointer",
                          }}>{islemde ? "Kaydediliyor..." : "Kaydet"}</button>
                          <button onClick={() => setDuzenlenen(null)} style={{
                            padding: "9px 14px", borderRadius: KOSE.m,
                            border: `1.5px solid ${RENK.cizgi}`, background: "#fff",
                            color: RENK.metinSoluk, fontSize: YAZI.ikincil, cursor: "pointer",
                          }}>Vazgeç</button>
                        </div>
                      </div>
                    )}

                    {/* Kitabı aç: PDF varsa HERKESE (bankayı görebilen
                        zaten görebiliyor). İndirme düğmesi bilerek yok —
                        ham dosya hiçbir yerde bağlantı olarak verilmiyor. */}
                    {b.pdf_yolu && (
                      <button onClick={() => setOkunan(b)} style={{
                        width: "100%", padding: "9px 0", borderRadius: KOSE.m,
                        border: "none", background: c.bg, color: "#fff",
                        fontSize: YAZI.ikincil, fontWeight: 700, cursor: "pointer",
                        marginBottom: BOSLUK.s,
                      }}>📕 Kitabı aç{b.pdf_sayfa ? ` (${b.pdf_sayfa} sayfa)` : ""}</button>
                    )}

                    {benim && duzenlenen?.id !== b.id && (
                      <label style={{
                        display: "block", width: "100%", textAlign: "center",
                        padding: "8px 0", borderRadius: KOSE.m, cursor: "pointer",
                        border: `1.5px dashed ${c.mid}`, color: c.mid,
                        fontSize: YAZI.ikincil, fontWeight: 600, marginBottom: BOSLUK.s,
                        boxSizing: "border-box",
                      }}>
                        {pdfYukleniyor === b.id
                          ? "Yükleniyor..."
                          : b.pdf_yolu ? "PDF'i değiştir" : "📄 PDF yükle"}
                        <input type="file" accept="application/pdf" style={{ display: "none" }}
                          disabled={pdfYukleniyor === b.id}
                          onChange={e => { const d = e.target.files?.[0]; e.target.value = ""; pdfYukle(b, d); }} />
                      </label>
                    )}

                    {benim && duzenlenen?.id !== b.id && (
                    <div style={{ display: "flex", gap: BOSLUK.s }}>
                      <button onClick={() => { setBilgi(null); setAktaran(b.id); }} style={{
                        flex: 1, padding: "8px 0", borderRadius: KOSE.m,
                        border: `1.5px dashed ${c.mid}`, background: "transparent",
                        color: c.mid, fontSize: YAZI.ikincil, fontWeight: 600, cursor: "pointer",
                      }}>
                        {bolumler.length === 0 ? "İçindekileri aktar" : "+ İçindekiler ekle"}
                      </button>
                      <button onClick={() => kitapSil(b)} disabled={islemde} style={{
                        padding: "8px 14px", borderRadius: KOSE.m,
                        border: `1.5px solid ${RENK.cizgi}`, background: "#fff",
                        color: RENK.metinSoluk, fontSize: YAZI.ikincil, cursor: "pointer",
                      }}>Sil</button>
                    </div>
                    )}
                    {benim && bolumler.length > 0 && duzenlenen?.id !== b.id && (
                      <button onClick={() => bolumleriTemizle(b)} disabled={islemde} style={{
                        alignSelf: "flex-start", background: "none", border: "none", padding: 0,
                        color: RENK.metinSoluk, fontSize: YAZI.kucuk, cursor: "pointer",
                      }}>İçindekileri temizle ({bolumler.length} bölüm)</button>
                    )}
                    {benim && duzenlenen?.id !== b.id && (
                      <button onClick={() => setDuzenlenen({
                        id: b.id, ad: b.ad ?? "", yayinevi: b.yayinevi ?? "",
                        sinav_turu: b.sinav_turu ?? "", ders: b.ders ?? "",
                        // Mevcut durum forma taşınmazsa düzenleme her
                        // seferinde kitabı sessizce 'deneme'ye çevirirdi.
                        hak_durumu: b.hak_durumu ?? "deneme",
                        kuruma_acik: !!b.kuruma_acik,
                      })} style={{
                        alignSelf: "flex-start", background: "none", border: "none", padding: 0,
                        color: c.mid, fontSize: YAZI.kucuk, fontWeight: 600, cursor: "pointer",
                      }}>✏️ Kaynak bilgilerini düzenle</button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Yeni kitap */}
          {yeniForm ? (
            <div style={{
              display: "flex", flexDirection: "column", gap: BOSLUK.s,
              padding: BOSLUK.m, borderRadius: KOSE.m, border: `1.5px solid ${c.mid}`,
            }}>
              <input autoFocus placeholder="Kitap adı (ör. TYT Matematik Soru Bankası)"
                value={yeniForm.ad}
                onChange={e => setYeniForm(f => ({ ...f, ad: e.target.value }))}
                style={girdiStil} />
              <input placeholder="Yayınevi (isteğe bağlı)" value={yeniForm.yayinevi}
                onChange={e => setYeniForm(f => ({ ...f, yayinevi: e.target.value }))}
                style={girdiStil} />
              <div style={{ display: "flex", gap: BOSLUK.s }}>
                <select value={yeniForm.sinav_turu}
                  onChange={e => setYeniForm(f => ({ ...f, sinav_turu: e.target.value, ders: "" }))}
                  style={{ ...girdiStil, flex: 1 }}>
                  <option value="">Sınav türü...</option>
                  {sinavTurleri.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={yeniForm.ders}
                  onChange={e => setYeniForm(f => ({ ...f, ders: e.target.value }))}
                  style={{ ...girdiStil, flex: 1 }}>
                  <option value="">Ders...</option>
                  {(yeniForm.sinav_turu ? examSubjectsOf(yeniForm.sinav_turu) : []).map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              {/* ISBN: kitabın adı değil KİMLİĞİ. Bugün hızlı ekleme,
                  yarın "bu kitap sistemde var mı" sorusunun cevabı. */}
              <div style={{ display: "flex", gap: BOSLUK.s }}>
                <input placeholder="ISBN (isteğe bağlı)" value={yeniForm.isbn ?? ""}
                  inputMode="numeric"
                  onChange={e => { setYeniForm(f => ({ ...f, isbn: e.target.value })); setIsbnHata(null); }}
                  onBlur={e => {
                    const ham = e.target.value.trim();
                    if (!ham) { setIsbnHata(null); return; }
                    const { isbn, hata } = isbnCoz(ham);
                    setIsbnHata(hata);
                    if (isbn) setYeniForm(f => ({ ...f, isbn }));
                  }}
                  style={{ ...girdiStil, flex: 1 }} />
                {/* Düğme YALNIZCA destekleyen tarayıcıda: iPhone'da
                    gösterip tıklayınca "olmadı" demek, kullanıcıya kendi
                    cihazını suçlatırdı. */}
                {taramaVarMi() && (
                  <button onClick={() => setTarayici(true)} style={{
                    padding: "0 14px", borderRadius: KOSE.m, cursor: "pointer",
                    border: `1.5px solid ${c.mid}`, background: "#fff",
                    color: c.text, fontSize: YAZI.ikincil, fontWeight: 600,
                  }}>Tara</button>
                )}
                <button onClick={kitabiAra} disabled={kitapAraniyor}
                  title="Kitap adını ve yayınevini ISBN'den getir" style={{
                    padding: "0 14px", borderRadius: KOSE.m, cursor: "pointer",
                    border: `1.5px solid ${RENK.cizgi}`, background: "#fff",
                    color: RENK.metinIkincil, fontSize: YAZI.ikincil,
                  }}>{kitapAraniyor ? "..." : "📖 Getir"}</button>
              </div>

              {/* Öneri kutusu. Katalogdan gelen ad doğrudan forma
                  yazılmıyor; koçun yazdığını habersiz değiştirmemek
                  için onay isteniyor. */}
              {kitapOnerisi === "yok" && (
                <div style={{ fontSize: YAZI.mikro, color: RENK.metinSilik, lineHeight: 1.5 }}>
                  Bu ISBN katalogda bulunamadı. Sınav kaynaklarının çoğu
                  kataloglarda yok; adı elle yazabilirsiniz.
                </div>
              )}
              {kitapOnerisi && kitapOnerisi !== "yok" && (
                <div style={{
                  display: "flex", alignItems: "center", gap: BOSLUK.s,
                  padding: "8px 10px", borderRadius: KOSE.s,
                  background: c.light, fontSize: YAZI.mikro, color: c.text, lineHeight: 1.45,
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b>{kitapOnerisi.ad}</b>
                    {[kitapOnerisi.yayinevi, kitapOnerisi.yil].filter(Boolean).length > 0 && (
                      <div style={{ color: c.mid }}>
                        {[kitapOnerisi.yayinevi, kitapOnerisi.yil].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </div>
                  <button onClick={() => {
                    setYeniForm(f => ({
                      ...f,
                      ad: kitapOnerisi.ad,
                      yayinevi: kitapOnerisi.yayinevi ?? f.yayinevi,
                    }));
                    setKitapOnerisi(null);
                  }} style={{
                    flexShrink: 0, padding: "5px 11px", borderRadius: KOSE.tam, border: "none",
                    background: c.bg, color: "#fff", fontSize: YAZI.mikro,
                    fontWeight: 700, cursor: "pointer",
                  }}>Kullan</button>
                  <button onClick={() => setKitapOnerisi(null)} style={{
                    flexShrink: 0, background: "none", border: "none",
                    cursor: "pointer", color: c.mid, fontSize: YAZI.mikro,
                  }}>yoksay</button>
                </div>
              )}
              {/* Destek yoksa düğme hiç çizilmiyor (yukarıda) ama sebebi
                  yazılıyor: düğmeyi arayan koç kendi cihazını ya da
                  uygulamayı suçlamasın. Kitap barkodu EAN-13 ve iOS'ta
                  yerleşik çözücü yok; harici 1D çözücü birkaç yüz KB
                  olduğu için eklenmedi, elle giriş zaten çalışıyor. */}
              {!taramaVarMi() && (
                <div style={{ fontSize: YAZI.mikro, color: RENK.metinSilik, lineHeight: 1.5 }}>
                  Bu cihazda kamerayla barkod okuma yok (iPhone'da hiçbir
                  tarayıcı desteklemiyor). ISBN'i elle yazıp <b>📖 Getir</b>'e
                  basabilirsiniz.
                </div>
              )}
              {isbnHata && (
                <div style={{ fontSize: YAZI.mikro, color: RENK.hata.metin }}>{isbnHata}</div>
              )}
              {!isbnHata && isbnCoz(yeniForm.isbn).isbn && (
                <div style={{ fontSize: YAZI.mikro, color: RENK.basari.metin }}>
                  ✓ {isbnYaz(isbnCoz(yeniForm.isbn).isbn)}
                </div>
              )}
              <div style={{ fontSize: YAZI.mikro, color: RENK.metinSilik, lineHeight: 1.5 }}>
                Ders seçmek eşleştirmeyi belirgin biçimde iyileştirir: konu
                yalnızca o dersin müfredatında aranır.
              </div>
              <div style={{ display: "flex", gap: BOSLUK.s }}>
                <button onClick={kitapEkle} disabled={islemde || !yeniForm.ad.trim()} style={{
                  flex: 1, padding: "10px 0", borderRadius: KOSE.m, border: "none",
                  background: yeniForm.ad.trim() ? c.bg : "#ddd", color: "#fff",
                  fontSize: YAZI.ikincil, fontWeight: 700, cursor: "pointer",
                }}>{islemde ? "Ekleniyor..." : "Kitabı ekle"}</button>
                <button onClick={() => setYeniForm(null)} style={{
                  padding: "10px 16px", borderRadius: KOSE.m,
                  border: `1.5px solid ${RENK.cizgi}`, background: "#fff",
                  color: RENK.metinSoluk, fontSize: YAZI.ikincil, cursor: "pointer",
                }}>Vazgeç</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setYeniForm({ ad: "", yayinevi: "", sinav_turu: "", ders: "" })} style={{
              padding: "10px 0", borderRadius: KOSE.m,
              border: `1.5px dashed ${c.mid}`, background: "transparent",
              color: c.mid, fontSize: YAZI.ikincil, fontWeight: 600, cursor: "pointer",
            }}>+ Kitap ekle</button>
          )}
        </div>
      )}

      {soruBanka && (
        <SoruYonetimi
          banka={soruBanka}
          bolumler={bolumMap[soruBanka.id] ?? []}
          color={c}
          onDegisti={yukle}
          onKapat={() => setSoruBanka(null)}
        />
      )}

      {anahtarBolum && (
        <CevapAnahtari
          bolum={anahtarBolum} color={c}
          onKaydedildi={(bolumId, bilgi) =>
            setAnahtarli(m => {
              const yeni = { ...m };
              if (bilgi == null) delete yeni[bolumId]; else yeni[bolumId] = bilgi;
              return yeni;
            })}
          onKapat={() => setAnahtarBolum(null)}
        />
      )}

      {okunan && (
        <KitapOkuyucu banka={okunan} userId={userId} color={c}
          onKapat={() => setOkunan(null)} />
      )}

      {tarayici && (
        <BarkodTarayici
          onSecildi={(isbn) => { setYeniForm(f => ({ ...(f ?? { ad: "", yayinevi: "", sinav_turu: "", ders: "" }), isbn })); setIsbnHata(null); }}
          onKapat={() => setTarayici(false)}
        />
      )}
    </Card>
  );
}
