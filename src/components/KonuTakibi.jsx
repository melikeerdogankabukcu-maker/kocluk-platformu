import { useState, useEffect, useMemo } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { bankaSahipleri } from "../lib/kaynakErisim";
import { useBolumIcinde } from "../lib/bolumBaglam";
import { mufredattaMi } from "../lib/mufredat";
import { dersleriSirala } from "../lib/examSubjects";
import { RENK, BOSLUK, KOSE, YAZI, SIMGE } from "../lib/tasarim";
import Card from "./Card";
import SectionTitle from "./SectionTitle";
import ProgressBar from "./ProgressBar";

// ── KONU TAKİP ÇİZELGESİ ────────────────────────────────────────
//
// Koçluk dosyalarındaki "KONU TAKİP ÇİZELGESİ.xlsx"in uygulama hâli:
// her ders için konular satır satır, yanlarında "hangi kaynaktan
// çalışıldı" kutucukları. Koç işaretliyor; öğrenci ve veli okuyor.
//
// ── MÜFREDAT TopicsContext'TEN DEĞİL, DOĞRUDAN ────────────────
// İki sebep:
//
//   1) Kimlik gerekiyor. Context yalnız konu ADLARINI veriyor;
//      işaretler `exam_topics.id`'ye bağlı (ad düzeltilince işaret
//      sahipsiz kalmasın diye, bkz. konu_takibi_migration.sql).
//
//   2) Koçun KONU TERCİHİ burada uygulanmamalı. Context gizlenen
//      konuları eliyor ve bu koça göre değişiyor; yüzdenin paydası
//      da değişirdi. O zaman koç %60, öğrenci %48 görürdü ve ikisi
//      de doğru olurdu — aynı çizelgenin iki farklı yüzdesi.
//      Payda herkes için aynı: o dersin ETKİN müfredattaki aktif
//      konu sayısı.
//
// ── KAYNAK SÜTUNLARI = soru_bankalari ─────────────────────────
// Kitaplar için ayrı liste açılmadı; soru bankası zaten öğrencinin
// kitabı ve öğrenci de kendi kitabını ekleyebiliyor. İlk sütun
// "Konu anlatımı" (banka_id NULL): kitaptan değil dersten/videodan
// çalışılan konu. Kâğıtta da her dersin ilk kutucuğu bu işi görüyor.

const ANAHTAR = (konuId, bankaId) => `${konuId}|${bankaId ?? ""}`;

// Yüklenmemiş öğrencinin işaret kümesi. Sabit: her render'da yeni bir
// Set üretmek useMemo bağımlılıklarını her turda bozardı.
const BOS_KUME = new Set();
// Aynı sebeple boş liste de sabit: `?? []` her render'da yeni dizi
// üretir ve useMemo'ları boşuna yeniden çalıştırır.
const BOS_LISTE = [];

export default function KonuTakibi({
  studentId = null,          // sabit öğrenci (öğrenci / veli paneli)
  students = [],             // koç paneli: seçici
  duzenlenebilir = false,    // işaretleme hakkı
  yalnizGrafik = false,      // veli: çizelge değil grafik
  color: c,
  baslik = "Konu Takibi",
}) {
  // ── SEKME İÇİNDE KATLAMA YOK ────────────────────────────────
  // Bir Bolum sekmesi yalnız seçiliyken çiziliyor, yani "aç" zaten
  // sekmeye tıklamak. İkinci bir aç/kapa, kullanıcıdan aynı şeyi iki
  // kez istemek olurdu. Tek başına duran kartta (öğrenci paneli)
  // katlanıyor: gelişim sayfası uzun ve çizelge iri bir bölüm.
  const icerde = useBolumIcinde();
  const [acildi, setAcildi] = useState(false);
  const acik = icerde || acildi;
  const setAcik = setAcildi;
  // Dışarıdan öğrenci verildiyse (öğrenci/veli paneli) seçici yok ve
  // kimin çizelgesi olduğu tartışmasız. Seçim bir STATE değil TÜRETME:
  // prop değişince efektle güncellemek, bir tur boyunca önceki
  // öğrencinin işaretlerini göstermek demekti.
  const [ogrenciSecim, setOgrenciSecim] = useState(students[0]?.id ?? "");
  const ogrenci = studentId ?? ogrenciSecim;

  const [turSecim, setTurSecim]   = useState("");
  const [dersSecim, setDersSecim] = useState("");
  const [islemde, setIslemde] = useState(false);

  // ── MÜFREDAT VE KAYNAKLAR ───────────────────────────────────
  // Tek seferlik: açılışta okunuyor, sonra sabit. `null` = henüz
  // okunmadı; ayrı bir "yükleniyor" bayrağı tutulmuyor çünkü bayrağı
  // efektin gövdesinde true'ya çekmek fazladan bir render turu ve
  // lint uyarısı demek (aynı karar BlokFormu'nda da verildi).
  const [temel, setTemel] = useState(null);
  const konular  = temel?.konular  ?? BOS_LISTE;
  const bankalar = temel?.bankalar ?? BOS_LISTE;
  const yukleniyor = acik && !temel;

  useEffect(() => {
    if (!acik || temel) return;
    let iptal = false;
    (async () => {
      // `select("*")`: göç çalıştırılmadan önce `mufredat` sütunu yok
      // ve adları tek tek yazmak sorguyu 42703 ile düşürürdü (aynı
      // karar TopicsContext'te de verildi).
      const [{ veri: kon }, { veri: ban }, { veri: atm }] = await Promise.all([
        calistir(supabase.from("exam_topics").select("*")
          .order("exam_type").order("subject").order("sira"),
          "Konu listesi", { sessiz: true }),
        calistir(supabase.from("soru_bankalari").select("id, ad, ders"),
          "Kaynaklar", { sessiz: true }),
        calistir(supabase.from("soru_bankasi_atamalari").select("banka_id, student_id"),
          "Kaynak atamalari", { sessiz: true }),
      ]);
      if (iptal) return;

      const tanimli = bankaSahipleri(atm);

      setTemel({
        konular: (kon ?? []).filter(k => mufredattaMi(k) && k.aktif !== false),
        bankalar: (ban ?? []).map(b => ({ ...b, ogrenciler: tanimli.get(b.id) ?? null })),
      });
    })();
    return () => { iptal = true; };
  }, [acik, temel]);

  // ── İŞARETLER ───────────────────────────────────────────────
  // Küme KİMİN olduğuyla birlikte tutuluyor: öğrenci değiştiğinde
  // yeni istek dönene kadar önceki öğrencinin işaretleri ekranda
  // kalmasın. Bir öğrencinin çizelgesini başkasınınki gibi göstermek,
  // koçun yanlış kutucuğu işaretlemesine yol açardı.
  const [takip, setTakip] = useState({ ogrenci: null, kume: BOS_KUME, otomatik: BOS_KUME });
  const isaretler = takip.ogrenci === ogrenci ? takip.kume : BOS_KUME;
  const otomatikler = takip.ogrenci === ogrenci ? (takip.otomatik ?? BOS_KUME) : BOS_KUME;

  useEffect(() => {
    if (!acik || !ogrenci) return;
    let iptal = false;
    calistir(
      supabase.from("konu_takibi").select("exam_topic_id, banka_id, kaynak")
        .eq("student_id", ogrenci),
      "Konu takibi", { sessiz: true }
    ).then(({ veri }) => {
      if (!iptal) {
        setTakip({ ogrenci,
          kume: new Set((veri ?? []).map(r => ANAHTAR(r.exam_topic_id, r.banka_id))),
          // Çözüm kaydından kendiliğinden düşen işaretler (L.4).
          // `kaynak` göç çalışmadan önce HİÇ YOK: o durumda hepsi
          // elle sayılıyor, yoksa eski işaretler otomatik görünürdü.
          otomatik: new Set((veri ?? [])
            .filter(r => r.kaynak === "test")
            .map(r => ANAHTAR(r.exam_topic_id, r.banka_id))),
        });
      }
    });
    return () => { iptal = true; };
  }, [acik, ogrenci]);

  // Kümeyi yalnız SAHİBİ hâlâ seçiliyse değiştiriyor: istek yoldayken
  // öğrenci değişirse iyimser işaret yanlış çizelgeye düşmesin.
  const isaretGuncelle = (fn) => setTakip(t =>
    t.ogrenci !== ogrenci ? t : { ogrenci, kume: fn(t.kume) });

  // ── TÜR VE DERS ─────────────────────────────────────────────
  const turler = useMemo(
    () => [...new Set(konular.map(k => k.exam_type))].sort(),
    [konular]);

  // ── SEÇİM TÜRETİLİYOR, EFEKTLE KURULMUYOR ─────────────────
  // "Liste gelince ilk türü seç" bir efekt olsaydı ilk render boş bir
  // çizelge çizer, ikinci render doldururdu — kullanıcı bir an "veri
  // yok" görürdü. Türetme ilk render'da doğru değeri veriyor.
  //
  // Seçim listede yoksa (müfredat değişti, ders kalktı) geçerli ilkine
  // düşüyor: kullanıcıyı var olmayan bir seçimle baş başa bırakmak,
  // boş bir tablo göstermek demekti.
  const tur = turler.includes(turSecim) ? turSecim
            : (turler.includes("TYT") ? "TYT" : turler[0] ?? "");

  const dersler = useMemo(() => {
    if (!tur) return [];
    return dersleriSirala(tur, [...new Set(
      konular.filter(k => k.exam_type === tur).map(k => k.subject))]);
  }, [konular, tur]);

  const ders = dersler.includes(dersSecim) ? dersSecim : (dersler[0] ?? "");


  // ── GRAFİK ──────────────────────────────────────────────────
  // Ders başına: kaç konu işaretlenmiş / o derste kaç konu var.
  // Bir konu HANGİ kaynaktan işaretlendiyse işaretlenmiş sayılıyor;
  // üç kitaptan da çalışmak tek konuyu üç kez saydırmaz.
  const ilerleme = useMemo(() => {
    const isaretliKonu = new Set(
      [...isaretler].map(a => a.slice(0, a.indexOf("|"))));
    return dersler.map(d => {
      const liste = konular.filter(k => k.exam_type === tur && k.subject === d);
      const islenen = liste.filter(k => isaretliKonu.has(k.id)).length;
      return { ders: d, toplam: liste.length, islenen,
               yuzde: liste.length ? Math.round((islenen / liste.length) * 100) : 0 };
    });
  }, [dersler, konular, tur, isaretler]);

  const genel = useMemo(() => {
    const toplam  = ilerleme.reduce((t, s) => t + s.toplam, 0);
    const islenen = ilerleme.reduce((t, s) => t + s.islenen, 0);
    return { toplam, islenen, yuzde: toplam ? Math.round((islenen / toplam) * 100) : 0 };
  }, [ilerleme]);

  // ── ÇİZELGE ─────────────────────────────────────────────────
  const satirlar = useMemo(
    () => konular.filter(k => k.exam_type === tur && k.subject === ders),
    [konular, tur, ders]);

  // Dersin kaynak sütunları. Tanımlaması olan kitap yalnız tanımlandığı
  // öğrencilere, tanımlaması hiç olmayan kitap herkese (Ödev Öner ve
  // plan bloğundaki kuralın aynısı).
  const sutunlar = useMemo(() => {
    const uygun = bankalar.filter(b =>
      b.ders === ders &&
      (!b.ogrenciler || b.ogrenciler.size === 0 || b.ogrenciler.has(ogrenci)));
    return [{ id: null, ad: "Konu anlatımı" },
            ...uygun.sort((a, b) => (a.ad ?? "").localeCompare(b.ad ?? "", "tr"))];
  }, [bankalar, ders, ogrenci]);

  // ── İŞARETLEME ──────────────────────────────────────────────
  // İyimser: kutucuk anında doluyor, istek arkadan gidiyor. Çizelge
  // tıklaya tıklaya dolduruluyor ve her tıkta sunucuyu beklemek
  // kullanılamaz hâle getirirdi. İstek düşerse işaret geri alınıyor.
  const isaretDegis = async (konuId, bankaId) => {
    if (!duzenlenebilir || !ogrenci) return;
    const anahtar = ANAHTAR(konuId, bankaId);
    const vardi = isaretler.has(anahtar);

    isaretGuncelle(k => {
      const y = new Set(k);
      vardi ? y.delete(anahtar) : y.add(anahtar);
      return y;
    });
    setIslemde(true);

    const sorgu = vardi
      ? (() => {
          let q = supabase.from("konu_takibi").delete()
            .eq("student_id", ogrenci).eq("exam_topic_id", konuId);
          // `.eq("banka_id", null)` PostgREST'te `eq.null` üretir ve
          // HİÇBİR satırı bulmaz; NULL karşılaştırması `is` ile olur.
          return bankaId ? q.eq("banka_id", bankaId) : q.is("banka_id", null);
        })()
      : supabase.from("konu_takibi").insert({
          student_id: ogrenci, exam_topic_id: konuId, banka_id: bankaId,
        });

    const { hata } = await calistir(sorgu, vardi ? "Isaret kaldirma" : "Isaretleme");
    setIslemde(false);
    if (hata) {
      isaretGuncelle(k => {
        const y = new Set(k);
        vardi ? y.add(anahtar) : y.delete(anahtar);
        return y;
      });
    }
  };

  // ── DERSİN TAMAMI ───────────────────────────────────────────
  // Bir dersi baştan sona bitiren öğrenci için 30 kutucuk tıklamak
  // çizelgeyi kullanılmaz yapıyordu.
  const dersiDoldur = async (bankaId) => {
    if (!duzenlenebilir || !ogrenci) return;
    const eksik = satirlar.filter(k => !isaretler.has(ANAHTAR(k.id, bankaId)));
    if (!eksik.length) return;
    if (!window.confirm(
      `${ders} dersinin işaretsiz ${eksik.length} konusu "${
        sutunlar.find(s => s.id === bankaId)?.ad ?? "kaynak"
      }" sütununda işaretlenecek.`)) return;

    setIslemde(true);
    const { hata } = await calistir(
      supabase.from("konu_takibi").insert(eksik.map(k => ({
        student_id: ogrenci, exam_topic_id: k.id, banka_id: bankaId,
      }))), "Toplu isaretleme");
    setIslemde(false);
    if (!hata) {
      isaretGuncelle(k => {
        const y = new Set(k);
        eksik.forEach(x => y.add(ANAHTAR(x.id, bankaId)));
        return y;
      });
    }
  };

  const kucukDugme = (ek = {}) => ({
    padding: `${BOSLUK.xs}px ${BOSLUK.m}px`, borderRadius: KOSE.tam,
    border: `1px solid ${RENK.cizgi}`, background: RENK.kart,
    color: RENK.metinSoluk, fontSize: YAZI.ikincil, fontWeight: 600,
    cursor: "pointer", fontFamily: "inherit", ...ek,
  });

  const secici = {
    padding: `${BOSLUK.s}px ${BOSLUK.m}px`, borderRadius: KOSE.m,
    border: `1px solid ${RENK.cizgi}`, fontSize: YAZI.ikincil,
    fontFamily: "inherit", background: "#fff",
  };

  return (
    <Card id="bolum-konu-takibi">
      <SectionTitle simge={SIMGE.konu} title={baslik} color={c.mid}
        {...(icerde ? {} : { acik, onToggle: () => setAcik(v => !v) })} />

      {!acik ? null : yukleniyor ? (
        <div style={{ fontSize: YAZI.ikincil, color: RENK.metinSoluk, padding: BOSLUK.m }}>
          Yükleniyor…
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.m }}>

          {/* Öğrenci seçimi yalnız koçta */}
          {students.length > 0 && !studentId && (
            <select value={ogrenci} onChange={e => setOgrenciSecim(e.target.value)} style={secici}>
              {students.map(s => (
                <option key={s.id} value={s.id}>{s.full_name ?? s.email ?? "Öğrenci"}</option>
              ))}
            </select>
          )}

          {turler.length === 0 ? (
            <div style={{ fontSize: YAZI.ikincil, color: RENK.metinCokSoluk,
                          textAlign: "center", padding: BOSLUK.m }}>
              Müfredat listesi boş.
            </div>
          ) : (
            <>
              <div style={{ display: "flex", gap: BOSLUK.xs, flexWrap: "wrap" }}>
                {turler.map(t => (
                  <button key={t} onClick={() => setTurSecim(t)} style={{
                    flex: 1, minWidth: 64, padding: "6px 0", borderRadius: KOSE.m,
                    cursor: "pointer", fontSize: YAZI.kucuk, fontWeight: 600,
                    fontFamily: "inherit",
                    border: `1.5px solid ${tur === t ? c.mid : RENK.cizgi}`,
                    background: tur === t ? c.light : "#fff",
                    color: tur === t ? c.text : RENK.metinSoluk,
                  }}>{t}</button>
                ))}
              </div>

              {/* ── GRAFİK ─────────────────────────────────────
                  Çizelgenin üstünde: asıl merak edilen "ne kadarı
                  bitti", tek tek kutucuklar değil. */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between",
                              alignItems: "baseline", marginBottom: BOSLUK.s }}>
                  <span style={{ fontSize: YAZI.ikincil, fontWeight: 700,
                                 color: RENK.metinBaslik }}>
                    {tur} genel ilerleme
                  </span>
                  <span style={{ fontSize: YAZI.kucuk, color: RENK.metinSoluk }}>
                    {genel.islenen} / {genel.toplam} konu · %{genel.yuzde}
                  </span>
                </div>
                {ilerleme.map(s => (
                  <ProgressBar key={s.ders} pct={s.yuzde} color={c.bg}
                    label={s.ders} sub={`${s.islenen}/${s.toplam}`} />
                ))}
              </div>

              {!yalnizGrafik && (
                <>
                  <select value={ders} onChange={e => setDersSecim(e.target.value)} style={secici}>
                    {dersler.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>

                  <div style={{ fontSize: YAZI.mikro, color: RENK.metinSoluk }}>
                    {duzenlenebilir
                      ? "Konuyu hangi kaynaktan bitirdiyse o kutucuğu işaretleyin. Değişiklik anında kaydediliyor."
                      : "İşaretleri koçunuz dolduruyor."}
                    {" "}Kitap sütunları <b>Soru Bankası</b>'ndaki kaynaklardan geliyor;
                    öğrenci de kendi kitabını oraya ekleyebiliyor.
                  </div>

                  {satirlar.length === 0 ? (
                    <div style={{ fontSize: YAZI.ikincil, color: RENK.metinCokSoluk,
                                  textAlign: "center", padding: BOSLUK.m }}>
                      Bu derste konu yok.
                    </div>
                  ) : (
                    /* Yatay kaydırma: kaynak sayısı artınca tablo
                       telefona sığmıyor ve sütunları daraltmak konu
                       adlarını okunmaz yapardı. */
                    <div style={{ overflowX: "auto" }}>
                      {/* Yeşil kutucuğun ne olduğu yazılı olmalı: `title`
                          ipucu dokunmatik ekranda görünmüyor ve koç
                          işaretlemediği bir işareti merak eder. Yalnız
                          otomatik işaret VARSA çıkıyor. */}
                      {otomatikler.size > 0 && (
                        <div style={{
                          display: "flex", alignItems: "center", gap: BOSLUK.xs,
                          fontSize: YAZI.mikro, color: RENK.metinSoluk,
                          marginBottom: BOSLUK.xs,
                        }}>
                          <span style={{
                            width: 11, height: 11, borderRadius: 3, flexShrink: 0,
                            background: RENK.basari.zemin,
                            border: `1px solid ${RENK.cizgi}`,
                          }} />
                          Yeşil kutucuk: çözüm kaydından kendiliğinden işaretlendi.
                        </div>
                      )}

                      <table style={{ borderCollapse: "collapse", width: "100%",
                                      fontSize: YAZI.ikincil }}>
                        <thead>
                          <tr>
                            <th style={{
                              textAlign: "left", padding: BOSLUK.xs, position: "sticky",
                              left: 0, background: RENK.kart, zIndex: 1,
                              fontSize: YAZI.kucuk, color: RENK.metinSoluk, fontWeight: 600,
                              borderBottom: `1px solid ${RENK.cizgi}`, minWidth: 150,
                            }}>Konu</th>
                            {sutunlar.map(s => (
                              <th key={s.id ?? "yok"} style={{
                                padding: BOSLUK.xs, fontSize: YAZI.mikro,
                                color: RENK.metinSoluk, fontWeight: 600, minWidth: 74,
                                borderBottom: `1px solid ${RENK.cizgi}`, lineHeight: 1.3,
                              }}>
                                {s.ad}
                                {duzenlenebilir && (
                                  <div>
                                    <button type="button" disabled={islemde}
                                      onClick={() => dersiDoldur(s.id)}
                                      title={`${ders} dersinin tamamını bu sütunda işaretle`}
                                      style={kucukDugme({
                                        padding: "0 6px", marginTop: 2,
                                        fontSize: YAZI.mikro, fontWeight: 600,
                                      })}>tümü</button>
                                  </div>
                                )}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {satirlar.map(k => (
                            <tr key={k.id}>
                              <td style={{
                                padding: BOSLUK.xs, position: "sticky", left: 0,
                                background: RENK.kart, color: RENK.metinBaslik,
                                borderBottom: `1px solid ${RENK.cizgiSolgun}`,
                              }}>{k.topic}</td>
                              {sutunlar.map(s => {
                                const anahtar = ANAHTAR(k.id, s.id);
                                const isaretli = isaretler.has(anahtar);
                                // Çözüm kaydından kendiliğinden düşen
                                // işaret. Kaldırılabiliyor ama aynı
                                // kitaptan aynı konuya yeni bir çözüm
                                // girilirse geri geliyor: bu bir görüş
                                // değil, olmuş bir olayın kaydı.
                                const otomatik = isaretli && otomatikler.has(anahtar);
                                return (
                                  <td key={s.id ?? "yok"} style={{
                                    textAlign: "center", padding: BOSLUK.xs,
                                    borderBottom: `1px solid ${RENK.cizgiSolgun}`,
                                    background: otomatik ? RENK.basari.zemin : undefined,
                                  }}>
                                    <input type="checkbox" checked={isaretli}
                                      disabled={!duzenlenebilir}
                                      onChange={() => isaretDegis(k.id, s.id)}
                                      aria-label={`${k.topic} — ${s.ad}`
                                        + (otomatik ? " (çözüm kaydından)" : "")}
                                      title={otomatik
                                        ? "Çözüm kaydından kendiliğinden işaretlendi. "
                                          + "Kaldırırsanız yeni bir çözüm girildiğinde geri gelir."
                                        : undefined}
                                      style={{ width: 17, height: 17,
                                               cursor: duzenlenebilir ? "pointer" : "default" }} />
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}
    </Card>
  );
}
