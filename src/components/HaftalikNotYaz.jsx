import { useState, useEffect } from "react";
import { supabase } from "../supabase";
import { calistir, hatalariBildir } from "../lib/db";
import { haftaBasi, tarihMetni } from "../lib/calismaPlani";
import { RENK, BOSLUK, KOSE, YAZI, SIMGE } from "../lib/tasarim";
import Card from "./Card";
import SectionTitle from "./SectionTitle";

// ── KOÇUN HAFTALIK NOTU — YAZMA ─────────────────────────────────
//
// Koç panelinde, haftalık planların yanında. Not planın yerine
// geçmiyor, ona eşlik ediyor: plan ne çalışılacağını söylüyor, not
// bu hafta neye dikkat edileceğini.
//
// ── VELİ DE OKUYOR, BU EKRANDA YAZIYOR ──────────────────────────
// Kullanıcının kararı. Koçun bunu not yazarken bilmesi şart; sonradan
// öğrenmek, yazılmış bir metni geri alamamak demek. O yüzden uyarı
// metin kutusunun ÜSTÜNDE, yazmaya başlamadan önce okunacağı yerde.
//
// ── HAFTA BAŞINA TEK NOT ────────────────────────────────────────
// Kaydet, aynı haftanın notu varsa onu GÜNCELLİYOR (tekil dizin
// `uq_haftalik_not`). İkinci bir not açsaydı öğrenci aynı koçtan iki
// not görür, hangisinin geçerli olduğunu bilemezdi.
//
// ── YALNIZ İÇİNDE BULUNULAN HAFTA ───────────────────────────────
// Geçmiş haftaya not yazmak için gezinme yok. Geçen haftaya "bu hafta
// şuna dikkat et" yazmanın bir anlamı yok ve ekranı karmaşıklaştırır.

const SINIR = 2000;   // haftalik_not_metin kısıtıyla aynı

export default function HaftalikNotYaz({ userId, students = [], color: c }) {
  // Seçim TÜRETİLMİYOR, tutuluyor; ama ilk değer effect'te değil
  // burada belirleniyor. Effect içinde setState çağırmak
  // `react-hooks/set-state-in-effect` kuralına takılıyor ve zincirleme
  // çizime yol açıyor.
  const [secim, setSecim] = useState("");
  const secili = secim || students[0]?.id || "";

  const [metin, setMetin] = useState("");
  const [yuklendi, setYuklendi] = useState(false);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [bilgi, setBilgi] = useState("");

  const pzt = tarihMetni(haftaBasi());

  useEffect(() => {
    if (!secili || !userId) return;
    let iptal = false;

    (async () => {
      // teacher_id SÜZÜLÜYOR: öğrencinin iki koçu olabiliyor ve okuma
      // politikası ikisinin notunu da döndürüyor. Süzülmeseydi koç
      // öteki koçun notunu kendi kutusunda görür, kaydedince kendi
      // adına ikinci bir not açardı.
      const sonuc = await supabase
        .from("haftalik_notlar")
        .select("metin")
        .eq("student_id", secili)
        .eq("hafta", pzt)
        .eq("teacher_id", userId)
        .maybeSingle();

      if (iptal) return;
      hatalariBildir([sonuc], ["Haftalık not okuma"]);
      setMetin(sonuc.data?.metin ?? "");
      setYuklendi(true);
    })();

    return () => { iptal = true; };
  }, [secili, pzt, userId]);

  const kaydet = async () => {
    const temiz = metin.trim();
    if (!secili || !temiz) return;
    setKaydediliyor(true);
    setBilgi("");

    // teacher_id GÖNDERİLMİYOR: sütunun varsayılanı auth.uid() ve
    // yazma politikası zaten onu şart koşuyor. İstemciden göndermek,
    // politikanın tek doğruluk kaynağı olmasını bozardı.
    //
    // onConflict tekil dizinin sütunlarını birebir sayıyor; eksik
    // yazılsaydı PostgREST çakışmayı tanımaz ve ikinci kayıt
    // 23505 ile düşerdi.
    const { hata } = await calistir(
      supabase.from("haftalik_notlar")
        .upsert({ student_id: secili, hafta: pzt, metin: temiz },
                { onConflict: "student_id,teacher_id,hafta" }),
      "Haftalık notu kaydetme"
    );

    setKaydediliyor(false);
    if (!hata) setBilgi("Kaydedildi. Öğrenci ve velisi bildirim aldı.");
  };

  const sil = async () => {
    if (!secili) return;
    if (!confirm("Bu haftanın notu silinsin mi?")) return;
    setKaydediliyor(true);
    const { hata } = await calistir(
      supabase.from("haftalik_notlar").delete()
        .eq("student_id", secili).eq("hafta", pzt).eq("teacher_id", userId),
      "Haftalık notu silme"
    );
    setKaydediliyor(false);
    if (!hata) { setMetin(""); setBilgi("Not silindi."); }
  };

  if (students.length === 0) return null;

  const kutuStili = {
    width: "100%", boxSizing: "border-box",
    padding: "10px 12px", borderRadius: KOSE.m,
    border: `1.5px solid ${RENK.cizgi}`, outline: "none",
    fontSize: YAZI.govde, fontFamily: "inherit",
  };

  return (
    <Card id="bolum-haftalik-not">
      <SectionTitle simge={SIMGE.mesaj} title="Haftalık Not" color={c.mid} />

      <div style={{
        fontSize: YAZI.ikincil, color: RENK.metinIkincil,
        lineHeight: 1.6, marginBottom: BOSLUK.m,
      }}>
        Öğrencinin <b>Bugün</b> sayfasında hafta boyunca duruyor.{" "}
        <b style={{ color: c.text }}>Velisi de okuyor.</b>
      </div>

      <select
        value={secili}
        onChange={(e) => {
          setSecim(e.target.value);
          setYuklendi(false);
          setBilgi("");   // önceki öğrencinin "Kaydedildi"si kalmasın
        }}
        style={{ ...kutuStili, marginBottom: BOSLUK.s }}
      >
        {students.map((s) => (
          <option key={s.id} value={s.id}>{s.full_name}</option>
        ))}
      </select>

      <textarea
        value={metin}
        onChange={(e) => setMetin(e.target.value.slice(0, SINIR))}
        placeholder={yuklendi ? "Bu hafta neye dikkat etsin?" : "Yükleniyor..."}
        rows={5}
        disabled={!yuklendi}
        style={{ ...kutuStili, resize: "vertical", lineHeight: 1.55 }}
      />

      <div style={{
        display: "flex", alignItems: "center", gap: BOSLUK.s,
        marginTop: BOSLUK.s, flexWrap: "wrap",
      }}>
        <button
          onClick={kaydet}
          disabled={kaydediliyor || !yuklendi || !metin.trim()}
          style={{
            padding: "9px 18px", borderRadius: KOSE.m, border: "none",
            background: c.bg, color: "#fff",
            fontSize: YAZI.govde, fontWeight: 700, fontFamily: "inherit",
            cursor: kaydediliyor || !metin.trim() ? "default" : "pointer",
            opacity: kaydediliyor || !metin.trim() ? 0.55 : 1,
          }}
        >
          {kaydediliyor ? "Kaydediliyor..." : "Kaydet"}
        </button>

        <button
          onClick={sil}
          disabled={kaydediliyor || !metin.trim()}
          style={{
            padding: "9px 14px", borderRadius: KOSE.m,
            border: `1.5px solid ${RENK.cizgi}`, background: RENK.kart,
            color: RENK.metinSoluk, fontSize: YAZI.ikincil, fontWeight: 600,
            fontFamily: "inherit", cursor: "pointer",
          }}
        >
          Sil
        </button>

        <span style={{
          marginLeft: "auto", fontSize: YAZI.kucuk,
          color: metin.length >= SINIR ? "#A32D2D" : RENK.metinCokSoluk,
        }}>
          {metin.length}/{SINIR}
        </span>
      </div>

      {bilgi && (
        <div style={{
          marginTop: BOSLUK.s, fontSize: YAZI.ikincil,
          color: c.text, background: c.light,
          padding: "8px 11px", borderRadius: KOSE.m,
        }}>{bilgi}</div>
      )}
    </Card>
  );
}
