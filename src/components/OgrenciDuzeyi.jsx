import { useState } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";

// Öğrencinin SINIFI ve HEDEF SINAVI — koçun da girebildiği yer.
//
// ── NEDEN GEREKLİ ───────────────────────────────────────────────
// İki alan `student_profiles`'ta zaten vardı ama yalnız öğrenci kendi
// profil formundan doldurabiliyordu; koçunki salt okuma. Öğrenci
// profilini hiç açmazsa koçun elinde sınıf da hedef sınav da olmuyor
// — ve içerik süzmesi (bu iş) ile programı seviyeye göre atama
// (sıradaki iş) tam olarak bu iki alana dayanıyor.
//
// ── NEDEN DOĞRUDAN UPDATE DEĞİL ─────────────────────────────────
// Yazma, `ogrenci_duzeyi_yaz` işlevinden geçiyor: aynı tabloda veli
// telefonu ve e-postası da duruyor, koça geniş bir UPDATE ilkesi
// vermek onları da yazmaya açardı. İşlev yalnız bu iki kolona
// dokunuyor (bkz. ogrenci_duzeyi_migration.sql).

const SINIFLAR = ["5", "6", "7", "8", "9", "10", "11", "12", "Mezun"];
const SINAVLAR = ["TYT", "AYT", "YKS", "LGS", "7. Sınıf", "KPSS", "DGS"];

const sinifAdi = (g) => (g === "Mezun" ? "Mezun" : `${g}. Sınıf`);

export default function OgrenciDuzeyi({ studentId, profil, color: c, onKaydetti }) {
  // Açılır listelerde "seç..." değeri "" — veritabanındaki NULL ile
  // eşleşmesi için null/undefined boş metne indiriliyor.
  const [sinif, setSinif] = useState(profil?.grade ?? "");
  const [sinav, setSinav] = useState(profil?.hedef_sinav ?? "");
  const [islemde, setIslemde] = useState(false);
  const [bilgi, setBilgi] = useState("");

  const kirli = sinif !== (profil?.grade ?? "") || sinav !== (profil?.hedef_sinav ?? "");

  const kaydet = async () => {
    setIslemde(true);
    const { hata } = await calistir(
      supabase.rpc("ogrenci_duzeyi_yaz", {
        p_ogrenci: studentId,
        p_sinif: sinif || null,
        p_hedef_sinav: sinav || null,
      }),
      "Ogrenci duzeyi",
    );
    setIslemde(false);
    if (!hata) {
      setBilgi("Kaydedildi");
      onKaydetti?.();
    }
  };

  const secStil = {
    flex: 1, minWidth: 0, fontSize: 12, padding: "6px 8px", borderRadius: 8,
    border: "1px solid #ece8e1", background: "#fff", fontFamily: "inherit",
    cursor: "pointer",
  };

  return (
    <div style={{ padding: "8px 12px", borderRadius: 10, background: "#fafaf8", marginBottom: 8 }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: "#aaa", marginBottom: 5 }}>
        SINIF VE HEDEF SINAV
      </div>

      {/* Boşken neden önemli olduğu yazıyor: koç "doldurmasam da olur"
          sanmasın. Dolduğunda bu satır kayboluyor, gürültü olmasın. */}
      {!profil?.grade && !profil?.hedef_sinav && (
        <div style={{ fontSize: 11, color: "#857F76", marginBottom: 6, lineHeight: 1.45 }}>
          Boş. Doldurulduğunda ders ve konu listeleri öğrencinin sınavına
          göre süzülüyor.
        </div>
      )}

      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <select value={sinif} style={secStil}
          onChange={(e) => { setSinif(e.target.value); setBilgi(""); }}>
          <option value="">Sınıf seç...</option>
          {SINIFLAR.map(g => <option key={g} value={g}>{sinifAdi(g)}</option>)}
        </select>

        <select value={sinav} style={secStil}
          onChange={(e) => { setSinav(e.target.value); setBilgi(""); }}>
          <option value="">Hedef sınav seç...</option>
          {SINAVLAR.map(t => <option key={t} value={t}>{t}</option>)}
        </select>

        {kirli && (
          <button onClick={kaydet} disabled={islemde} style={{
            flexShrink: 0, fontSize: 11.5, fontWeight: 700, padding: "6px 12px",
            borderRadius: 8, border: "none", background: c.bg, color: "#fff",
            cursor: islemde ? "default" : "pointer", opacity: islemde ? 0.6 : 1,
          }}>{islemde ? "…" : "Kaydet"}</button>
        )}
      </div>

      {bilgi && (
        <div style={{ fontSize: 11, color: "#1A6B3C", marginTop: 5 }}>{bilgi}</div>
      )}
    </div>
  );
}
