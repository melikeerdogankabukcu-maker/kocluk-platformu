import { useState, useEffect } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { FORM, BOLUM_BILGISI, doluluk } from "../lib/tanimaFormu";
import { RENK, BOSLUK, KOSE, YAZI, SIMGE } from "../lib/tasarim";
import DenemeAktarimi from "./DenemeAktarimi";
import Card from "./Card";
import SectionTitle from "./SectionTitle";
import ProgressBar from "./ProgressBar";

// Öğrenci Tanıma ve İhtiyaç Analizi Formu — tek çizici, üç bölüm.
//
// Alan tanımı veri olarak `src/lib/tanimaFormu.js` içinde; bu dosya
// yalnızca onu çiziyor ve kaydediyor. 96 alanı elle JSX yazmak, üç
// bölümün üç ayrı dosyada birbirinden ayrı düşmesi demekti.
//
// ── GÖRÜNÜRLÜK İSTEMCİDE DEĞİL ──────────────────────────────────
// Hangi bölümü kimin göreceği RLS ile zorlanıyor
// (tanima_formu_migration.sql). Buradaki `bolum` prop'u yalnızca
// HANGİSİNİ ÇİZECEĞİNİ söylüyor; yetki değil. Yanlış bölüm istense
// bile veritabanı boş dönüyor.
//
// ── ÖZEL NİTELİKLİ ALAN AYRI TABLODA ────────────────────────────
// A8'in sağlık beyanı `tanima_ozel_nitelikli`de: ayrı açık rıza
// gerekiyor ve erişimi daha dar (yönetici bile okuyamıyor). O yüzden
// bu bileşen iki tabloya birden yazıyor.

const girdiStil = {
  width: "100%", padding: "9px 11px", borderRadius: KOSE.s, fontSize: YAZI.govde,
  border: `1.5px solid ${RENK.cizgi}`, outline: "none", boxSizing: "border-box",
  fontFamily: "inherit", background: "#fff",
};

const etiketStil = {
  display: "block", fontSize: YAZI.ikincil, fontWeight: 600,
  color: RENK.metin, marginBottom: 5, lineHeight: 1.45,
};

// ── TEK ALAN ────────────────────────────────────────────────────
function Alan({ alan, deger, onDegis, okunur }) {
  const ortak = { disabled: okunur, style: girdiStil };

  if (alan.tur === "uzunMetin") {
    return <textarea rows={3} value={deger ?? ""} {...ortak}
      onChange={e => onDegis(e.target.value)} />;
  }

  if (alan.tur === "tarih") {
    return <input type="date" value={deger ?? ""} {...ortak}
      onChange={e => onDegis(e.target.value)} />;
  }

  if (alan.tur === "secim") {
    return (
      <select value={deger ?? ""} {...ortak}
        onChange={e => onDegis(e.target.value)}>
        <option value="">Seçin...</option>
        {alan.secenekler.map(s => <option key={s} value={s}>{s}</option>)}
      </select>
    );
  }

  if (alan.tur === "cokluSecim") {
    const secili = Array.isArray(deger) ? deger : [];
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: BOSLUK.xs }}>
        {alan.secenekler.map(s => {
          const var_ = secili.includes(s);
          return (
            <button key={s} type="button" disabled={okunur}
              onClick={() => onDegis(var_ ? secili.filter(x => x !== s) : [...secili, s])}
              style={{
                fontSize: YAZI.kucuk, padding: "5px 11px", borderRadius: KOSE.tam,
                border: var_ ? "none" : `1px solid ${RENK.cizgi}`,
                background: var_ ? RENK.basari.zemin : "#fff",
                color: var_ ? RENK.basari.metin : RENK.metinSoluk,
                fontWeight: var_ ? 700 : 400, fontFamily: "inherit",
                cursor: okunur ? "default" : "pointer",
              }}>{s}</button>
          );
        })}
      </div>
    );
  }

  if (alan.tur === "olcek") {
    // 1–10. Düğme dizisi, kaydırıcı değil: kaydırıcıda hangi sayıda
    // durduğu telefonda okunmuyor ve 7 ile 8 arasındaki fark bu
    // formda anlamlı.
    return (
      <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
          <button key={n} type="button" disabled={okunur}
            onClick={() => onDegis(deger === n ? null : n)}
            style={{
              width: 30, height: 30, borderRadius: KOSE.s, flexShrink: 0,
              border: deger === n ? "none" : `1px solid ${RENK.cizgi}`,
              background: deger === n ? RENK.basari.metin : "#fff",
              color: deger === n ? "#fff" : RENK.metinSoluk,
              fontSize: YAZI.ikincil, fontWeight: 700, fontFamily: "inherit",
              cursor: okunur ? "default" : "pointer",
            }}>{n}</button>
        ))}
      </div>
    );
  }

  if (alan.tur === "tablo") {
    const satirlar = Array.isArray(deger) ? deger : [];
    const bosSatir = Object.fromEntries(alan.sutunlar.map(s => [s.anahtar, ""]));
    return (
      <div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 480 }}>
            <thead>
              <tr>
                {alan.sutunlar.map(s => (
                  <th key={s.anahtar} style={{
                    fontSize: YAZI.mikro, fontWeight: 700, color: RENK.metinSoluk,
                    textAlign: "left", padding: "4px 6px", whiteSpace: "nowrap",
                    borderBottom: `1px solid ${RENK.cizgi}`,
                  }}>{s.baslik}</th>
                ))}
                <th style={{ width: 28, borderBottom: `1px solid ${RENK.cizgi}` }} />
              </tr>
            </thead>
            <tbody>
              {satirlar.map((satir, i) => (
                <tr key={i}>
                  {alan.sutunlar.map(s => (
                    <td key={s.anahtar} style={{ padding: "3px 4px" }}>
                      <input
                        type={s.tur === "tarih" ? "date" : (s.tur === "sayi" ? "number" : "text")}
                        value={satir?.[s.anahtar] ?? ""}
                        disabled={okunur}
                        onChange={e => onDegis(satirlar.map((r, j) =>
                          j === i ? { ...r, [s.anahtar]: e.target.value } : r))}
                        style={{ ...girdiStil, padding: "6px 8px", fontSize: YAZI.kucuk,
                                 minWidth: s.tur === "sayi" ? 64 : 100 }} />
                    </td>
                  ))}
                  <td style={{ padding: "3px 4px", textAlign: "center" }}>
                    {!okunur && (
                      <button type="button" aria-label="Satırı sil"
                        onClick={() => onDegis(satirlar.filter((_, j) => j !== i))}
                        style={{
                          border: "none", background: "none", cursor: "pointer",
                          color: RENK.hata.metin, fontSize: YAZI.ikincil, padding: 2,
                        }}>×</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!okunur && satirlar.length < (alan.enCok ?? 10) && (
          <button type="button" onClick={() => onDegis([...satirlar, bosSatir])}
            style={{
              marginTop: 5, fontSize: YAZI.kucuk, fontWeight: 600, padding: "5px 11px",
              borderRadius: KOSE.tam, border: `1px dashed ${RENK.cizgi}`,
              background: "transparent", color: RENK.metinSoluk,
              cursor: "pointer", fontFamily: "inherit",
            }}>+ Satır ekle</button>
        )}
      </div>
    );
  }

  // metin (varsayılan)
  return <input type="text" value={deger ?? ""} {...ortak}
    onChange={e => onDegis(e.target.value)} />;
}

// ── ÖZEL NİTELİKLİ ALAN ─────────────────────────────────────────
// Rıza kutusu İŞARETLENMEDEN metin kutusu açılmıyor. Veritabanı da
// aynı yeri kapatıyor (CHECK: acik_riza OR metin IS NULL), ama
// kullanıcıya yazdırıp sonra reddetmek kötü bir deneyim olurdu.
function OzelNitelikli({ alan, metin, riza, onMetin, onRiza, okunur }) {
  return (
    <div style={{
      border: `1px solid ${RENK.uyari.zemin}`, background: RENK.uyari.zemin,
      borderRadius: KOSE.m, padding: BOSLUK.m,
    }}>
      <label style={etiketStil}>{alan.etiket}</label>
      <div style={{ fontSize: YAZI.kucuk, color: RENK.uyari.metin, lineHeight: 1.55,
                    marginBottom: BOSLUK.s }}>
        {alan.not}
      </div>

      <label style={{ display: "flex", gap: 7, alignItems: "flex-start",
                      fontSize: YAZI.kucuk, color: RENK.metin, cursor: okunur ? "default" : "pointer",
                      marginBottom: riza ? BOSLUK.s : 0 }}>
        <input type="checkbox" checked={!!riza} disabled={okunur}
          onChange={e => onRiza(e.target.checked)}
          style={{ marginTop: 2, flexShrink: 0, width: 15, height: 15 }} />
        <span>{alan.rizaMetni}</span>
      </label>

      {riza && (
        <textarea rows={3} value={metin ?? ""} disabled={okunur}
          onChange={e => onMetin(e.target.value)}
          placeholder="Paylaşmak istediğiniz kadarını yazın."
          style={girdiStil} />
      )}
    </div>
  );
}

// ── FORM ────────────────────────────────────────────────────────
export default function TanimaFormu({
  studentId, bolum, okunur = false, color: c,
  baslik = null, varyant = "kart",
}) {
  const bilgi = BOLUM_BILGISI[bolum];
  const gruplar = FORM[bolum] ?? [];

  const [acik, setAcik] = useState(varyant === "gomulu");
  const [yuklendi, setYuklendi] = useState(false);
  const [icerik, setIcerik] = useState({});
  const [onay, setOnay] = useState(null);
  const [ozel, setOzel] = useState({ metin: "", acik_riza: false });
  const [islemde, setIslemde] = useState(false);
  const [bilgiMetni, setBilgiMetni] = useState("");

  const ozelVar = gruplar.some(g => g.alanlar.some(a => a.tur === "ozelNitelikli"));

  useEffect(() => {
    if (!acik || yuklendi) return undefined;
    let iptal = false;
    (async () => {
      // Özel nitelikli tablo yalnız o alanı olan bölümde sorgulanıyor
      // (bugün A). Koşullu `push` yerine çözülmüş bir söz: dizi
      // uzunluğu render'a göre değişince React derleyicisi
      // belleklemeyi koruyamıyor.
      const [form, oz] = await Promise.all([
        calistir(supabase.from("tanima_formu")
          .select("icerik, onaylandi_at")
          .eq("student_id", studentId).eq("bolum", bolum).maybeSingle(),
          "Tanima formu", { sessiz: true }),
        ozelVar
          ? calistir(supabase.from("tanima_ozel_nitelikli")
              .select("metin, acik_riza").eq("student_id", studentId).maybeSingle(),
              "Ozel nitelikli beyan", { sessiz: true })
          : Promise.resolve({ veri: null }),
      ]);
      if (iptal) return;
      setIcerik(form?.veri?.icerik ?? {});
      setOnay(form?.veri?.onaylandi_at ?? null);
      setOzel({ metin: oz?.veri?.metin ?? "", acik_riza: !!oz?.veri?.acik_riza });
      setYuklendi(true);
    })();
    return () => { iptal = true; };
  }, [acik, yuklendi, studentId, bolum, ozelVar]);

  const alanDegis = (anahtar, deger) => {
    setIcerik(i => ({ ...i, [anahtar]: deger }));
    setBilgiMetni("");
  };

  const kaydet = async (onayla = false) => {
    setIslemde(true);
    const { data: oturum } = await supabase.auth.getUser();

    const govde = {
      student_id: studentId, bolum, icerik,
      dolduran_id: oturum?.user?.id ?? null,
      ...(onayla ? { onaylandi_at: new Date().toISOString() } : {}),
    };
    const { hata } = await calistir(
      supabase.from("tanima_formu").upsert(govde, { onConflict: "student_id,bolum" }),
      "Tanima formu kaydetme");

    // Özel nitelikli beyan AYRI tabloya. Rıza kaldırılmışsa metin de
    // siliniyor: rızanın geri alınması, verinin kalması demek değil.
    let ozelHata = null;
    if (!hata && ozelVar) {
      const r = await calistir(
        supabase.from("tanima_ozel_nitelikli").upsert({
          student_id: studentId,
          metin: ozel.acik_riza ? (ozel.metin || null) : null,
          acik_riza: ozel.acik_riza,
          riza_at: ozel.acik_riza ? new Date().toISOString() : null,
        }, { onConflict: "student_id" }),
        "Ozel nitelikli beyan kaydetme");
      ozelHata = r.hata;
    }

    setIslemde(false);
    if (hata || ozelHata) return;
    if (onayla) setOnay(new Date().toISOString());
    setBilgiMetni(onayla ? "Onaylandı ve kaydedildi." : "Kaydedildi.");
  };

  const ilerleme = doluluk(bolum, icerik);

  const govde = !yuklendi ? (
    <div style={{ fontSize: YAZI.ikincil, color: RENK.metinCokSoluk, padding: BOSLUK.m }}>
      Yükleniyor…
    </div>
  ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.m }}>
      <div style={{ fontSize: YAZI.kucuk, color: RENK.metinSoluk, lineHeight: 1.55 }}>
        {bilgi.aciklama}
      </div>

      <ProgressBar
        pct={ilerleme.toplam ? Math.round((ilerleme.dolu / ilerleme.toplam) * 100) : 0}
        color={c.bg}
        label={`${ilerleme.dolu} / ${ilerleme.toplam} alan dolduruldu`}
        sub={onay ? `${new Date(onay).toLocaleDateString("tr-TR")} tarihinde onaylandı` : null} />

      {gruplar.map(grup => (
        <div key={grup.kod} style={{
          border: `1px solid ${RENK.cizgiSolgun}`, borderRadius: KOSE.m,
          padding: BOSLUK.m, display: "flex", flexDirection: "column", gap: BOSLUK.s,
        }}>
          <div style={{ fontSize: YAZI.vurgu, fontWeight: 700, color: RENK.metinBaslik }}>
            {grup.kod} · {grup.baslik}
          </div>
          {grup.not && (
            <div style={{ fontSize: YAZI.mikro, color: RENK.metinSoluk, lineHeight: 1.5 }}>
              {grup.not}
            </div>
          )}

          {grup.alanlar.map(alan => (
            alan.tur === "ozelNitelikli" ? (
              <OzelNitelikli key={alan.anahtar} alan={alan}
                metin={ozel.metin} riza={ozel.acik_riza} okunur={okunur}
                onMetin={m => { setOzel(o => ({ ...o, metin: m })); setBilgiMetni(""); }}
                onRiza={r => { setOzel(o => ({ ...o, acik_riza: r })); setBilgiMetni(""); }} />
            ) : (
              <div key={alan.anahtar}>
                <label style={etiketStil}>{alan.etiket}</label>
                <Alan alan={alan} deger={icerik[alan.anahtar]} okunur={okunur}
                  onDegis={d => alanDegis(alan.anahtar, d)} />
                {alan.aktarim === "deneme" && !okunur && (
                  <DenemeAktarimi studentId={studentId}
                    satirlar={icerik[alan.anahtar]} color={c} />
                )}
              </div>
            )
          ))}
        </div>
      ))}

      {!okunur && (
        <>
          <div style={{
            fontSize: YAZI.mikro, color: RENK.metinSoluk, lineHeight: 1.55,
            background: "#fafaf8", padding: BOSLUK.s, borderRadius: KOSE.s,
          }}>
            Bu formdaki bilgiler yalnızca koçluk hizmetinin planlanması amacıyla
            toplanır; açık rıza olmadan üçüncü kişilerle paylaşılmaz.
          </div>
          <div style={{ display: "flex", gap: BOSLUK.s, flexWrap: "wrap" }}>
            <button onClick={() => kaydet(false)} disabled={islemde} style={{
              flex: 1, minWidth: 120, padding: "10px 0", borderRadius: KOSE.m, border: "none",
              background: c.bg, color: "#fff", fontSize: YAZI.govde, fontWeight: 700,
              cursor: islemde ? "default" : "pointer", opacity: islemde ? 0.6 : 1,
              fontFamily: "inherit",
            }}>{islemde ? "Kaydediliyor…" : "Kaydet"}</button>
            {!onay && (
              <button onClick={() => kaydet(true)} disabled={islemde} style={{
                flex: 1, minWidth: 120, padding: "10px 0", borderRadius: KOSE.m,
                border: `1.5px solid ${c.mid}`, background: "transparent", color: c.text,
                fontSize: YAZI.govde, fontWeight: 700, fontFamily: "inherit",
                cursor: islemde ? "default" : "pointer",
              }}>Kaydet ve onayla</button>
            )}
          </div>
        </>
      )}

      {bilgiMetni && (
        <div style={{ fontSize: YAZI.ikincil, color: RENK.basari.metin }}>{bilgiMetni}</div>
      )}
    </div>
  );

  if (varyant === "gomulu") return govde;

  return (
    <Card>
      <SectionTitle simge={SIMGE.plan}
        title={baslik ?? bilgi.ad} color={c.mid} />
      {!acik ? (
        <button onClick={() => setAcik(true)} style={{
          width: "100%", padding: "11px 0", borderRadius: KOSE.m,
          border: `1.5px dashed ${c.mid}`, background: "transparent",
          color: c.mid, fontSize: YAZI.govde, fontWeight: 600, cursor: "pointer",
          fontFamily: "inherit",
        }}>{okunur ? "Formu görüntüle" : "Formu doldur"}</button>
      ) : govde}
    </Card>
  );
}
