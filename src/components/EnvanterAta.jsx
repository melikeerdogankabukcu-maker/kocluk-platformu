import { useState } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";
import Modal from "./Modal";

// Koç: envanteri öğrenciye atama.
//
// ── ATAMA ÖNERİDİR, KAPI DEĞİL ──────────────────────────────────
// Atanan envanter öğrencinin listesinde başa geçiyor ve bildirim
// gidiyor; diğerleri doldurulabilir kalıyor. "Yalnız atanan görünsün"
// demek, koç atamayı unuttuğunda öğrencinin hiçbir envanter
// görememesi demekti — bugün doldurulabilen şeyler kaybolurdu.
//
// ── TEKRAR ATAMA TAZELEMEDİR ────────────────────────────────────
// Veritabanında (öğrenci × envanter) tek satır: ikinci atama yeni bir
// kayıt değil, var olanın yenilenmesi. Önce siliniyor sonra
// ekleniyor, böylece bildirim de yeniden düşüyor — koç yeniden
// atadıysa öğrencinin bunu duyması gerekiyor.
export default function EnvanterAta({
  userId, students = [], envanter, color: c, onKapat, onAtandi,
}) {
  const [secili, setSecili]   = useState([]);
  const [sonTarih, setSonTarih] = useState("");
  const [not, setNot]         = useState("");
  const [islemde, setIslemde] = useState(false);
  const [hata, setHata]       = useState(null);

  const degistir = (id) => setSecili(s =>
    s.includes(id) ? s.filter(x => x !== id) : [...s, id]);

  const ata = async () => {
    if (secili.length === 0) return;
    setIslemde(true);
    setHata(null);

    const hedef = envanter.kod
      ? { envanter_kod: envanter.kod, koc_envanteri_id: null }
      : { envanter_kod: null, koc_envanteri_id: envanter.id };

    // Önce varsa eski atama siliniyor: tabloda (öğrenci × envanter)
    // tek satır var ve ikinci ekleme kısıta takılırdı.
    const silme = supabase.from("envanter_atamalari").delete()
      .in("student_id", secili);
    const { hata: silmeHatasi } = await calistir(
      envanter.kod
        ? silme.eq("envanter_kod", envanter.kod)
        : silme.eq("koc_envanteri_id", envanter.id),
      "Eski atama", { sessiz: true });
    if (silmeHatasi) {
      setIslemde(false);
      setHata("Eski atama temizlenemedi: " + (silmeHatasi.message ?? ""));
      return;
    }

    const { hata: h } = await calistir(
      supabase.from("envanter_atamalari").insert(
        secili.map(sid => ({
          ...hedef,
          student_id: sid,
          atayan_id: userId,
          envanter_adi: envanter.ad,
          not_metni: not.trim() || null,
          son_tarih: sonTarih || null,
        }))),
      "Envanter atama", { sessiz: true });

    setIslemde(false);
    if (h) { setHata("Atanamadı: " + (h.message ?? "")); return; }
    onAtandi?.(secili.length);
    onKapat?.();
  };

  const girdi = {
    width: "100%", padding: "8px 11px", borderRadius: KOSE.s,
    border: `1.5px solid ${RENK.cizgi}`, fontSize: YAZI.ikincil,
    boxSizing: "border-box", fontFamily: "inherit",
  };

  return (
    <Modal title={`"${envanter.ad}" ata`} onClose={onKapat} maxWidth={520}>
      <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.s }}>

        <div style={{ fontSize: YAZI.mikro, color: RENK.metinIkincil }}>
          Öğrenciler ({secili.length} seçili)
        </div>

        {students.length === 0 ? (
          <div style={{ fontSize: YAZI.ikincil, color: RENK.metinSilik, padding: "10px 0" }}>
            Bağlı öğrenciniz yok.
          </div>
        ) : (
          <div style={{
            maxHeight: 220, overflowY: "auto",
            border: `1px solid ${RENK.cizgi}`, borderRadius: KOSE.s,
          }}>
            {students.map((s, i) => (
              <label key={s.id} style={{
                display: "flex", alignItems: "center", gap: 8, cursor: "pointer",
                padding: "8px 11px", fontSize: YAZI.ikincil, color: RENK.metin,
                borderBottom: i < students.length - 1 ? `1px solid ${RENK.cizgiSolgun}` : "none",
                background: secili.includes(s.id) ? c.light : "#fff",
              }}>
                <input type="checkbox" checked={secili.includes(s.id)}
                  onChange={() => degistir(s.id)} />
                {s.full_name}
              </label>
            ))}
          </div>
        )}

        <label style={{ fontSize: YAZI.mikro, color: RENK.metinIkincil }}>
          <div style={{ marginBottom: 3 }}>Son tarih (isteğe bağlı)</div>
          <input type="date" value={sonTarih}
            onChange={e => setSonTarih(e.target.value)} style={girdi} />
        </label>

        <label style={{ fontSize: YAZI.mikro, color: RENK.metinIkincil }}>
          <div style={{ marginBottom: 3 }}>Not (isteğe bağlı)</div>
          <input value={not} placeholder="Öğrenciye görünen kısa not"
            onChange={e => setNot(e.target.value)} style={girdi} />
        </label>

        {hata && (
          <div style={{
            fontSize: YAZI.ikincil, color: "#A32D2D", background: "#FFF0F0",
            padding: "9px 11px", borderRadius: KOSE.s,
          }}>{hata}</div>
        )}

        <div style={{ fontSize: YAZI.mikro, color: RENK.metinSilik, lineHeight: 1.5 }}>
          Atanan envanter öğrencinin listesinde başa geçer ve bildirim gider.
          Diğer envanterler yine doldurulabilir kalır. Aynı envanteri tekrar
          atarsanız bildirim yenilenir.
        </div>

        <div style={{ display: "flex", gap: BOSLUK.s }}>
          <button onClick={ata} disabled={islemde || secili.length === 0} style={{
            padding: "9px 20px", borderRadius: KOSE.tam, border: "none",
            background: secili.length > 0 && !islemde ? c.bg : "#ddd", color: "#fff",
            fontSize: YAZI.ikincil, fontWeight: 700,
            cursor: secili.length > 0 && !islemde ? "pointer" : "not-allowed",
          }}>{islemde ? "Atanıyor..." : "Ata"}</button>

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
