import { useState } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { sinifinVarsayilanSinavi } from "../lib/ogrenciSinavi";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";
import Modal from "./Modal";

// Sınıfı girilmemiş öğrenciye bir kez soran kapı (L.11).
//
// ── NEDEN GEREKLİ ───────────────────────────────────────────────
// 24 Aralık'tan beri sınıf KAYIT FORMUNDA zorunlu. Ama ondan önce
// kaydolanların `student_profiles` satırı ya hiç yok ya da sınıfı
// boş. Düzey süzmesi (ders, konu ve hazır program listeleri) "bilmiyorsak
// gizlemiyoruz" diyerek kendini kapatıyor ve o öğrenciler altı
// müfredatın, on üç programın hepsini görmeye devam ediyor.
//
// Koçlu öğrencide koç girebiliyor (OgrenciDuzeyi). KOÇSUZ ÖĞRENCİDE
// GİRECEK KİMSE YOK — bu kapı tam onun için.
//
// ── NEDEN KİLİTLEMİYOR ──────────────────────────────────────────
// Kayıt formunda sınıf zorunlu, çünkü orada kullanıcı zaten form
// dolduruyor. Burada ise uygulamayı kullanmakta olan birinin önünü
// kesiyoruz. Sınav döneminde paneline girmeye çalışan öğrenciyi
// kilitlemek, çözdüğü sorundan büyük bir sorun olurdu.
//
// Onun yerine: "Şimdi değil" YALNIZ BU OTURUMU susturuyor, kalıcı
// bir damga atmıyor. Uygulama yeniden açıldığında soru geri geliyor.
// Avatar seçiminde de aynı kalıp var.

const SINIFLAR = ["5", "6", "7", "8", "9", "10", "11", "12", "Mezun"];
const SINAVLAR = ["TYT", "AYT", "YKS", "LGS", "7. Sınıf", "KPSS", "DGS"];

const sinifAdi = (g) => (g === "Mezun" ? "Mezun" : `${g}. Sınıf`);

export default function DuzeyKapisi({ studentId, color: c, onBitti, onSonra }) {
  const [sinif, setSinif] = useState("");
  // Boş = "sınıftan türet". Kayıt formundaki kuralın aynısı; öğrenci
  // kendi seçerse sınıf değişse bile korunuyor.
  const [hedef, setHedef] = useState("");
  const [islemde, setIslemde] = useState(false);

  const hedefDegeri = hedef || sinifinVarsayilanSinavi(sinif);

  const kaydet = async () => {
    if (!sinif) return;
    setIslemde(true);
    const { hata } = await calistir(
      supabase.rpc("ogrenci_duzeyi_yaz", {
        p_ogrenci: studentId,
        p_sinif: sinif,
        p_hedef_sinav: hedefDegeri || null,
      }),
      "Ogrenci duzeyi",
    );
    setIslemde(false);
    if (!hata) onBitti?.();
  };

  const secStil = {
    width: "100%", padding: "10px 12px", borderRadius: KOSE.s, fontSize: YAZI.govde,
    border: `1.5px solid ${RENK.cizgi}`, background: "#fff", fontFamily: "inherit",
    outline: "none", boxSizing: "border-box", cursor: "pointer",
  };

  return (
    <Modal title="Sınıfını seç" onClose={onSonra} maxWidth={420}>
      <div style={{ display: "flex", flexDirection: "column", gap: BOSLUK.m }}>
        <div style={{ fontSize: YAZI.ikincil, color: RENK.metinSoluk, lineHeight: 1.6 }}>
          Dersler, konular ve hazır programlar sınıfına göre süzülüyor.
          Şu anda hepsi gösteriliyor — sınıfını seçersen yalnız sana
          uyanları görürsün.
        </div>

        <div>
          <label style={{ display: "block", fontSize: YAZI.ikincil, fontWeight: 600,
                          color: RENK.metin, marginBottom: 5 }}>
            Sınıfın
          </label>
          <select value={sinif} onChange={e => setSinif(e.target.value)}
            style={{ ...secStil, color: sinif ? RENK.metin : RENK.metinCokSoluk }}>
            <option value="">Sınıf seç...</option>
            {SINIFLAR.map(g => <option key={g} value={g}>{sinifAdi(g)}</option>)}
          </select>
        </div>

        <div>
          <label style={{ display: "block", fontSize: YAZI.ikincil, fontWeight: 600,
                          color: RENK.metin, marginBottom: 5 }}>
            Hedef sınavın
          </label>
          <select value={hedefDegeri} onChange={e => setHedef(e.target.value)}
            style={{ ...secStil, color: hedefDegeri ? RENK.metin : RENK.metinCokSoluk }}>
            <option value="">Hedef sınav...</option>
            {SINAVLAR.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        <div style={{ display: "flex", gap: BOSLUK.s }}>
          <button onClick={onSonra} disabled={islemde} style={{
            flex: 1, padding: "11px 0", borderRadius: KOSE.m,
            border: `1.5px solid ${RENK.cizgi}`, background: "transparent",
            color: RENK.metinSoluk, fontSize: YAZI.govde, fontWeight: 600,
            cursor: "pointer", fontFamily: "inherit",
          }}>Şimdi değil</button>
          <button onClick={kaydet} disabled={islemde || !sinif} style={{
            flex: 1, padding: "11px 0", borderRadius: KOSE.m, border: "none",
            background: sinif ? c.bg : RENK.cizgi, color: "#fff",
            fontSize: YAZI.govde, fontWeight: 700, fontFamily: "inherit",
            cursor: islemde || !sinif ? "default" : "pointer",
            opacity: islemde ? 0.6 : 1,
          }}>{islemde ? "Kaydediliyor…" : "Kaydet"}</button>
        </div>

        <div style={{ fontSize: YAZI.mikro, color: RENK.metinCokSoluk, lineHeight: 1.5 }}>
          Sonradan profilinden değiştirebilirsin.
        </div>
      </div>
    </Modal>
  );
}
