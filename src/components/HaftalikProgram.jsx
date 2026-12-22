import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../supabase";
import Modal from "./Modal";
import Card from "./Card";
import { SIMGE } from "../lib/tasarim";
import SectionTitle from "./SectionTitle";

// Haftalık görev programının yazdırılabilir görünümü.
//
// PDF için harici kütüphane KULLANILMIYOR — VeliRaporu'ndaki kararın aynısı:
// jsPDF'in gömülü fontları Türkçe karakterleri (ş/ğ/ı/İ) bozuyor ve düzeltmek
// ~300KB font gömmeyi gerektiriyor. Tarayıcının yazdırma motoru hem Türkçe'yi
// doğru basıyor hem de "PDF olarak kaydet" seçeneğini zaten veriyor.
//
// İçerikte üç kaynak var ve üçü de aynı gün kutusuna basılıyor:
//   • görevler (tasks)
//   • haftalık çalışma planı blokları (calisma_bloklari)
//   • atanmış hazır programların adımları (program_atamalari)
// Öğrencinin haftası bunların toplamı; yalnızca görevleri basan bir çıktı
// (eski hâli) planla çalışan öğrenciye boş kâğıt veriyordu.

const GUN_ADLARI = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

const gunAnahtari = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// getDay(): 0=Pazar ... 6=Cumartesi. Bu dosyada gün indeksi
// 0=Pazartesi ... 6=Pazar, çünkü Pazar haftanın SONU sayılıyor.
const gunIndeksi = (d) => (d.getDay() + 6) % 7;

// Verilen tarihin içinde bulunduğu, `basGun`de başlayan 7 günlük
// pencerenin ilk günü.
//
// Eskiden hafta PAZARTESİ'ye sabitti. Koçun programı her zaman
// pazartesi başlamıyor (hafta sonu başlayan çalışma düzenleri var),
// bu yüzden başlangıç günü seçilebilir oldu.
function haftaBasi(tarih = new Date(), basGun = 0) {
  const d = new Date(tarih);
  d.setHours(0, 0, 0, 0);
  const geri = (gunIndeksi(d) - basGun + 7) % 7;
  d.setDate(d.getDate() - geri);
  return d;
}

// Seçilen başlangıç günü tarayıcıda kalıyor: koç her yazdırmada
// yeniden seçmesin.
const BASGUN_ANAHTARI = "mekapp.haftalik.baslangicGunu";

function kayitliBasGun() {
  // Depolama kapalıysa (gizli sekme, kısıtlı tarayıcı) varsayılan
  // pazartesi; okuma hatası yüzünden bileşen çökmemeli.
  try {
    const d = Number(localStorage.getItem(BASGUN_ANAHTARI));
    return Number.isInteger(d) && d >= 0 && d <= 6 ? d : 0;
  } catch { return 0; }
}

const kisaTarih = (d) =>
  d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });

// Plan bloğunun tarihi: planın haftası + bloğun gün indeksi (0 = Pazartesi).
// Blok kendi tarihini taşımıyor, plana bağlı.
function blokTarihi(haftaBasiMetni, gun) {
  if (!haftaBasiMetni) return null;
  const [y, a, g] = String(haftaBasiMetni).split("-").map(Number);
  if (!y || !a || !g) return null;
  const d = new Date(y, a - 1, g + (Number(gun) || 0));
  return gunAnahtari(d);
}

const DILIM_ADI = { sabah: "Sabah", ogle: "Öğleden sonra", aksam: "Akşam" };
const saatKisa = (s) => (s ? String(s).slice(0, 5) : null);

export default function HaftalikProgram({
  tasks = [], programOgeleri = [], planBloklari = [], ogrenciAdi, color: c,
  variant = "buton", baslik = "Haftalık Program", studentId,
}) {
  const [acik, setAcik] = useState(false);
  const [basGun, setBasGun] = useState(() => kayitliBasGun());
  const [bas, setBas] = useState(() => haftaBasi(new Date(), kayitliBasGun()));

  // ── YAPILAN ÇALIŞMALAR ──────────────────────────────────────
  // Plan neyin yapılacağını söylüyor; bunlar neyin YAPILDIĞINI.
  // İkisi aynı kâğıtta olmalı, yoksa koç "program verildi ama ne
  // oldu?" sorusunu başka bir ekrandan cevaplamak zorunda kalıyor.
  //
  // Veri burada çekiliyor, panelden prop olarak alınmıyor: koç
  // panelindeki test listesi YALNIZ SON 7 GÜN (TeacherDashboard'daki
  // `weekAgo` penceresi), dolayısıyla geçmiş bir haftayı yazdırırken
  // boş çıkardı. Pencereye göre sorgulamak tek doğru yol.
  const [yapilanlar, setYapilanlar] = useState([]);

  useEffect(() => {
    // Yalnız pencere açıkken: koç panelinde her öğrenci için bir
    // kopya çiziliyor, kapalıyken sorgulamak boşa yük olurdu.
    if (!acik || !studentId) return undefined;
    let iptal = false;
    (async () => {
      const bitis = new Date(bas);
      bitis.setDate(bitis.getDate() + 7);
      // select("*"): tek haftalık birkaç satır, ve kolon adı
      // saymaktan kaçınıyoruz — eksik bir kolon bütün sorguyu
      // düşürürdü.
      const { data } = await supabase.from("test_sessions").select("*")
        .eq("student_id", studentId)
        .gte("created_at", bas.toISOString())
        .lt("created_at", bitis.toISOString())
        .order("created_at");
      if (!iptal) setYapilanlar(data ?? []);
    })();
    return () => { iptal = true; };
  }, [acik, studentId, bas]);

  const gunler = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(bas);
    d.setDate(d.getDate() + i);
    return d;
  });
  const son = gunler[6];

  // Görevler ve gömülü program adımları farklı şekillerde geliyor; çıktı için
  // ortak bir biçime indiriliyor. Böylece gün kutusu tek tip satır basıyor.
  const ogeler = [
    ...tasks.map(t => ({
      id: `g-${t.id}`,
      tarih: t.due_date,
      baslik: t.title,
      alt: [t.subject, t.topic,
        t.estimated_minutes ? `${t.estimated_minutes} dk` : null,
        t.description].filter(Boolean).join(" · "),
      bitti: t.is_done,
      etiket: t.kaynak_program ?? null,
      saat: saatKisa(t.due_time),
    })),
    // Haftalık çalışma planı blokları. Tarih planın haftasından türüyor;
    // zaman dilimi (sabah/öğle/akşam) etiket olarak basılıyor ki kâğıtta
    // günün hangi bölümü olduğu görünsün.
    ...planBloklari.map(b => ({
      id: `b-${b.id}`,
      tarih: blokTarihi(b.hafta_basi, b.gun),
      baslik: b.baslik?.trim() || b.konu?.trim() || b.ders?.trim() || "Çalışma",
      alt: [
        b.ders, b.ders && b.konu !== b.baslik ? b.konu : null,
        b.baslangic_saati && b.bitis_saati
          ? `${saatKisa(b.baslangic_saati)}–${saatKisa(b.bitis_saati)}`
          : null,
        b.sure_dk ? `${b.sure_dk} dk` : null,
        b.aciklama,
      ].filter(Boolean).join(" · "),
      bitti: b.yapildi,
      etiket: DILIM_ADI[b.dilim] ?? null,
      saat: saatKisa(b.baslangic_saati),
    })),
    // Gömülü hazır programların adımları (program_atamalari). Bunlarda baslik
    // alanı yok — o alan sonradan eklendi ve yalnızca yeni satırlarda var —
    // bu yüzden konudan, o da yoksa dersten türetiliyor.
    ...programOgeleri.map(o => ({
      id: `p-${o.id}`,
      tarih: o.tarih,
      baslik: o.baslik?.trim() || o.konu?.trim() || o.ders?.trim() || "Çalışma",
      alt: [o.ders, o.sure, o.aciklama].filter(Boolean).join(" · "),
      bitti: o.tamamlandi,
      etiket: o.hafta ? `${o.hafta}. hafta` : null,
      oncelik: o.oncelik ?? null,
      saat: null,
    })),
  ];

  // Testin günü: kaydedildiği an. Ayrı bir "çalışma tarihi" alanı
  // yok, o yüzden kayıt zamanı kullanılıyor — gece yarısından sonra
  // girilen çalışma ertesi güne düşebilir. Kâğıtta hangi gün ne
  // yapıldığını göstermek için yeterince doğru.
  const yapilanGunu = (t) => {
    const d = new Date(t.created_at);
    return Number.isNaN(d.getTime()) ? null : gunAnahtari(d);
  };

  const yapilanSatiri = (t) => {
    const dogru  = Number(t.correct_count);
    const yanlis = t.yanlis_count === null || t.yanlis_count === undefined
      ? null : Number(t.yanlis_count);
    return [
      t.question_count ? `${t.question_count} soru` : null,
      Number.isFinite(dogru) ? `${dogru} doğru` : null,
      Number.isFinite(yanlis) ? `${yanlis} yanlış` : null,
      t.sayacla_olculen_dk ? `${t.sayacla_olculen_dk} dk` : null,
    ].filter(Boolean).join(" · ");
  };

  const gunlukler = gunler.map(d => {
    const anahtar = gunAnahtari(d);
    return {
      tarih: d,
      anahtar,
      yapilanlar: yapilanlar.filter(t => yapilanGunu(t) === anahtar),
      // Saati olan önce ve saatine göre; saatsizler alfabetik. Gün
      // içindeki sıra kâğıtta okunur olmalı — plan bloklarının saati var.
      gorevler: ogeler
        .filter(o => o.tarih === anahtar)
        .sort((a, b) =>
          (a.saat ?? "99:99").localeCompare(b.saat ?? "99:99") ||
          a.baslik.localeCompare(b.baslik, "tr")),
    };
  });

  const haftaToplam = gunlukler.reduce((s, g) => s + g.gorevler.length, 0);
  const haftaBiten  = gunlukler.reduce((s, g) => s + g.gorevler.filter(t => t.bitti).length, 0);

  // Pencereye düşen çalışma kayıtları. `yapilanlar` zaten pencereye
  // göre çekiliyor ama tarihi okunamayan bir satır gün kutusuna
  // girmez; toplam da gün kutularından sayılıyor ki kâğıttaki
  // rakamla başlıktaki rakam birbirini tutsun.
  const haftaCalisma = gunlukler.reduce((s, g) => s + g.yapilanlar.length, 0);
  const haftaSoru = gunlukler.reduce((s, g) =>
    s + g.yapilanlar.reduce((t, y) => t + (Number(y.question_count) || 0), 0), 0);
  const haftaDogru = gunlukler.reduce((s, g) =>
    s + g.yapilanlar.reduce((t, y) => t + (Number(y.correct_count) || 0), 0), 0);

  // Tarihi olmayan bekleyen görevler haftaya düşmüyor ama öğrencinin yapması
  // gereken işler; çıktının altında ayrı bir bölümde listeleniyor.
  // Program adımlarının tarihi her zaman olur, bu yüzden yalnızca görevler.
  const tarihsiz = tasks.filter(t => !t.due_date && !t.is_done);

  const haftaKaydir = (yon) => {
    const d = new Date(bas);
    d.setDate(d.getDate() + yon * 7);
    setBas(d);
  };

  // Başlangıç günü değişince pencere, ŞU ANDA GÖRÜNEN haftayı
  // kapsayacak şekilde kayıyor: koç 22 Aralık haftasına bakarken
  // cumartesiyi seçerse 20 Aralık'a düşüyor, bugüne atlamıyor.
  const basGunSec = (g) => {
    setBasGun(g);
    setBas(haftaBasi(bas, g));
    try { localStorage.setItem(BASGUN_ANAHTARI, String(g)); } catch { /* depolama kapalı */ }
  };

  // Basılacak blok. Hem modalda (ekran önizlemesi) hem de baskı
  // kökünde çiziliyor; `id` taşımıyor çünkü iki kopya var ve aynı
  // kimlik iki kez geçerdi. Baskı CSS'i kimliğe değil kök
  // kapsayıcıya (#baski-kok) bakıyor.
  const baskiBlogu = (
      <div style={{ background: "#fff" }}>
        {/* Başlık */}
        <div style={{ borderBottom: "2px solid #222", paddingBottom: 8, marginBottom: 14 }}>
          <div style={{ fontSize: 17, fontWeight: 800, color: "#111" }}>
            Haftalık Çalışma Programı
          </div>
          <div style={{ fontSize: 12.5, color: "#555", marginTop: 3 }}>
            {ogrenciAdi ? `${ogrenciAdi} · ` : ""}
            {kisaTarih(bas)} – {kisaTarih(son)} {son.getFullYear()}
          </div>
          <div style={{ fontSize: 11.5, color: "#777", marginTop: 2 }}>
            {haftaToplam} görev{haftaToplam > 0 ? ` · ${haftaBiten} tamamlandı` : ""}
            {haftaCalisma > 0 &&
              ` · ${haftaSoru} soru çözüldü (${haftaDogru} doğru)`}
          </div>
        </div>

        {haftaToplam === 0 && haftaCalisma === 0 && (
          <div style={{ fontSize: 12.5, color: "#888", padding: "18px 0", textAlign: "center" }}>
            Bu haftaya atanmış görev ve kayıtlı çalışma yok.
          </div>
        )}

        {/* Günler */}
        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          {gunlukler.map((g) => {
            // Görev yoksa ama çalışma varsa gün yine basılıyor:
            // öğrencinin kendi başına yaptığı iş kâğıttan düşmesin.
            if (g.gorevler.length === 0 && g.yapilanlar.length === 0) return null;
            return (
              <div key={g.anahtar} className="gun-kutusu" style={{
                border: "1px solid #ddd", borderRadius: 6, overflow: "hidden",
              }}>
                <div style={{
                  padding: "5px 10px", background: "#f4f4f2",
                  borderBottom: "1px solid #ddd",
                  display: "flex", justifyContent: "space-between", alignItems: "baseline",
                }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#222" }}>
                    {/* Gün adı TARİHTEN türüyor, döngü indeksinden değil:
                        başlangıç günü seçilebildiği için ikinci gün
                        artık her zaman salı değil. */}
                    {GUN_ADLARI[gunIndeksi(g.tarih)]}
                  </span>
                  <span style={{ fontSize: 10.5, color: "#777" }}>
                    {kisaTarih(g.tarih)}
                    {g.gorevler.length > 0 && ` · ${g.gorevler.length} görev`}
                    {g.yapilanlar.length > 0 && ` · ${g.yapilanlar.length} çalışma`}
                  </span>
                </div>
                <div>
                  {g.gorevler.map((t, j) => (
                    <div key={t.id} style={{
                      display: "flex", alignItems: "flex-start", gap: 8,
                      padding: "6px 10px",
                      borderTop: j > 0 ? "1px solid #f0f0ee" : "none",
                    }}>
                      {/* Kağıt üzerinde işaretlenebilsin diye kutucuk */}
                      <span style={{
                        flexShrink: 0, marginTop: 1,
                        width: 11, height: 11, border: "1.3px solid #888", borderRadius: 2,
                        display: "inline-flex", alignItems: "center", justifyContent: "center",
                        fontSize: 9, color: "#222", lineHeight: 1,
                      }}>{t.bitti ? "✓" : ""}</span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 12, color: "#111", fontWeight: 600 }}>
                          {t.oncelik ? `${t.oncelik} ` : ""}{t.baslik}
                        </div>
                        {t.alt && (
                          <div style={{ fontSize: 10.5, color: "#777", marginTop: 1 }}>{t.alt}</div>
                        )}
                      </div>
                      {t.etiket && (
                        <span style={{
                          flexShrink: 0, fontSize: 9, color: "#888",
                          border: "1px solid #e2e2e0", borderRadius: 99, padding: "1px 6px",
                          maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                        }}>{t.etiket}</span>
                      )}
                    </div>
                  ))}

                  {/* ── YAPILAN ÇALIŞMA ──────────────────────────
                      Plandan GÖRSEL OLARAK AYRI duruyor ve kutucuğu
                      yok: plan işaretlenmek için basılıyor, bu ise
                      olmuş bitmiş bir kayıt. Aynı biçimde basılsaydı
                      kâğıtta ikisi birbirine karışırdı. */}
                  {g.yapilanlar.length > 0 && (
                    <div style={{
                      borderTop: g.gorevler.length > 0 ? "1px solid #e8e8e4" : "none",
                      background: "#fbfaf7", padding: "5px 10px 6px",
                    }}>
                      <div style={{
                        fontSize: 9.5, fontWeight: 700, color: "#6B675F",
                        letterSpacing: 0.3, marginBottom: 3,
                      }}>YAPILAN ÇALIŞMA</div>
                      {g.yapilanlar.map(y => (
                        <div key={`y-${y.id}`} style={{ display: "flex", gap: 6, padding: "1.5px 0" }}>
                          <span style={{ flexShrink: 0, color: "#999", fontSize: 11 }}>✓</span>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <span style={{ fontSize: 11.5, color: "#222", fontWeight: 600 }}>
                              {y.subject || "Çalışma"}
                            </span>
                            {y.topic && (
                              <span style={{ fontSize: 11.5, color: "#555" }}> — {y.topic}</span>
                            )}
                            {yapilanSatiri(y) && (
                              <span style={{ fontSize: 10.5, color: "#777" }}>
                                {" · "}{yapilanSatiri(y)}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {tarihsiz.length > 0 && (
          <div className="gun-kutusu" style={{ marginTop: 12, border: "1px dashed #ccc", borderRadius: 6, overflow: "hidden" }}>
            <div style={{ padding: "5px 10px", background: "#fafafa", borderBottom: "1px dashed #ddd",
              fontSize: 11.5, fontWeight: 700, color: "#666" }}>
              Tarihi belirtilmemiş görevler ({tarihsiz.length})
            </div>
            {tarihsiz.map((t, j) => (
              <div key={t.id} style={{
                display: "flex", alignItems: "flex-start", gap: 8, padding: "6px 10px",
                borderTop: j > 0 ? "1px solid #f0f0ee" : "none",
              }}>
                <span style={{
                  flexShrink: 0, marginTop: 1, width: 11, height: 11,
                  border: "1.3px solid #888", borderRadius: 2,
                }} />
                <div style={{ fontSize: 12, color: "#111" }}>
                  {t.title}
                  {t.subject && <span style={{ color: "#777" }}> · {t.subject}</span>}
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ marginTop: 14, paddingTop: 8, borderTop: "1px solid #eee",
          fontSize: 9.5, color: "#aaa" }}>
          MEKAPP · {new Date().toLocaleDateString("tr-TR")}
        </div>
      </div>
  );

  const govde = (
    <>
      <style>{`
        /* ── BASKI KÖKÜ EKRANDA GİZLİ ──────────────────────────
           İçerik baskı için body'nin altına ikinci bir kopya olarak
           asılıyor (aşağıdaki portal); ekranda görünen kopya
           modalın içindeki. */
        #baski-kok { display: none; }

        @media print {
          /* ── NEDEN visibility DEĞİL display ──────────────────
             Eski hâli "body * { visibility: hidden }" + basılacak
             bloğu position:absolute yapıyordu. İki ayrı hata:

             1. visibility:hidden eleman YER KAPLAMAYA DEVAM EDER.
                Panelin tamamı (takvim, listeler, grafikler) kendi
                yüksekliğini işgal ettiği için yazıcı o yüksekliğe
                yetecek kadar sayfa üretiyordu — 12 sayfa.
             2. position:absolute eleman sayfa akışına girmiyor,
                yani sayfalara BÖLÜNEMİYOR. Her sayfada kendi
                kapsayıcısının tepesinden yeniden çiziliyor; sonuç
                aynı birinci sayfanın 12 kez tekrarlanması.

             Doğrusu: basılmayacak her şeyi AKIŞTAN ÇIKARMAK
             (display:none) ve basılan içeriği normal, statik akışta
             bırakmak. Alttaki seçici body'nin doğrudan
             çocuklarını hedefliyor: React kökü (#root) gidiyor,
             baskı kökü kalıyor. Basılan blok artık #baski-kok'un
             içinde normal akışta olduğu için sayfalara kendiliğinden
             bölünüyor. */
          body > *:not(#baski-kok) { display: none !important; }
          #baski-kok { display: block !important; }

          .yazdirma-gizle { display: none !important; }
          /* Bir gün kutusu sayfa sonunda ikiye bölünmesin */
          .gun-kutusu { break-inside: avoid; page-break-inside: avoid; }
          @page { margin: 14mm; }
        }
      `}</style>

      {/* Hafta seçimi ve yazdırma — çıktıda görünmez */}
      <div className="yazdirma-gizle" style={{ display: "flex", gap: 6, marginBottom: 12, alignItems: "center" }}>
        <button onClick={() => haftaKaydir(-1)} style={gezBtn(c)}>‹</button>
        <button onClick={() => setBas(haftaBasi(new Date(), basGun))}
          style={{ ...gezBtn(c), width: "auto", padding: "0 12px" }}>
          Bu hafta
        </button>
        <button onClick={() => haftaKaydir(1)} style={gezBtn(c)}>›</button>

        <label style={{ fontSize: 11, color: "#888", marginLeft: 4 }}>
          Başlangıç
          <select value={basGun} onChange={(e) => basGunSec(Number(e.target.value))}
            style={{
              marginLeft: 5, fontSize: 11.5, padding: "4px 6px", borderRadius: 7,
              border: "1px solid #e8e4dd", background: "#fff", color: "#333",
              fontFamily: "inherit", cursor: "pointer",
            }}>
            {GUN_ADLARI.map((ad, i) => <option key={ad} value={i}>{ad}</option>)}
          </select>
        </label>

        <div style={{ flex: 1 }} />
        <button onClick={() => window.print()} style={{
          padding: "9px 16px", borderRadius: 10, border: "none",
          background: c.bg, color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer",
        }}>🖨️ Yazdır / PDF olarak kaydet</button>
      </div>

      {baskiBlogu}
    </>
  );


  return (
    <>
      {variant === "buton" ? (
        <button onClick={() => setAcik(true)} style={{
          fontSize: 11, padding: "4px 12px", borderRadius: 99, fontWeight: 600,
          border: `1px solid ${c.mid}55`, background: "transparent", color: c.mid, cursor: "pointer",
        }}>🗓️ Haftalık Program</button>
      ) : (
        <Card id="bolum-haftalik">
          <SectionTitle simge={SIMGE.takvim} title={baslik} color={c.mid} />
          <button onClick={() => setAcik(true)} style={{
            width: "100%", padding: "11px 0", borderRadius: 12,
            border: `1.5px dashed ${c.mid}`, background: "transparent",
            color: c.mid, fontSize: 13, fontWeight: 600, cursor: "pointer",
          }}>🗓️ Haftalık programı yazdır</button>
        </Card>
      )}

      {acik && (
        <Modal title={baslik} onClose={() => setAcik(false)} maxWidth={680}>
          {govde}
        </Modal>
      )}

      {/* ── BASKI KOPYASI BODY'NİN ALTINDA ───────────────────────
          Modal `position: fixed` ve kendi içinde kaydırılıyor; içindeki
          bir blok kâğıda düzgün bölünemiyor. Baskı içeriği bu yüzden
          portal ile body'nin DOĞRUDAN çocuğu olarak ikinci kez
          çiziliyor: orada normal, statik akışta duruyor ve sayfalara
          kendiliğinden bölünüyor.

          İki kopya olması israf gibi görünüyor ama alternatifi, modalın
          ve bütün ata zincirinin konumlandırmasını baskı için tek tek
          geri almaktı — her yeni sarmalayıcıda bozulan bir çözüm.
          Kopya yalnız pencere AÇIKKEN var ve ekranda gizli. */}
      {acik && createPortal(
        <div id="baski-kok">{baskiBlogu}</div>,
        document.body
      )}
    </>
  );
}

const gezBtn = (c) => ({
  width: 32, height: 32, borderRadius: 8, border: "1px solid #f0ede8",
  background: "#fff", color: c.mid, fontSize: 14, cursor: "pointer",
  display: "inline-flex", alignItems: "center", justifyContent: "center",
  fontWeight: 700, flexShrink: 0,
});
