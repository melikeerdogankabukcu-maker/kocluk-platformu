import { useState, useEffect, useRef } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import { gorseliKucult } from "../lib/gorselKucult";
import { gorunurler, hedefYolu, uzantiAl, yeniDamga, EN_FAZLA } from "../lib/hedefGorsel";
import GuvenliGorsel from "./GuvenliGorsel";
import Card from "./Card";
import SectionTitle from "./SectionTitle";
import { RENK, BOSLUK, KOSE, YAZI, SIMGE } from "../lib/tasarim";

// ── HEDEF PANOSU — ÖĞRENCİNİN YÖNETİMİ (K.2) ────────────────────
//
// Öğrenci hedefini temsil eden görselleri buradan ekliyor ve
// siliyor. Gösterim Bugün sayfasındaki şeritte (HedefSeridi).
//
// ── İKİ BOY YÜKLENİYOR ──────────────────────────────────────────
// Tam hâl 1600 piksel (şerit ve büyütme için), küçük hâl 256
// (koça giden bildirim için). Bildirimde 1600 piksellik bir
// görsel indirmek mobilde israf; zil listesi küçük bir kare
// gösteriyor. 24 Kasım'da depo kotası dolup proje bütün
// servisleriyle kısıtlanmıştı — ikinci dosya o yüzden 256.
//
// ── KOÇ GÖRÜYOR, ÖĞRENCİ BİLİYOR ────────────────────────────────
// Yüklenen her görsel koça bildirim olarak düşüyor ve koç
// kaldırabiliyor. Bu kartta AÇIKÇA yazıyor: öğrenci neyin kime
// gittiğini bilmeden yüklememeli. Kullanıcıların bir bölümü 18
// yaşından küçük.

export default function HedefPanosu({ studentId, color: c }) {
  const [gorseller, setGorseller] = useState([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [tetik, setTetik] = useState(0);
  const dosyaRef = useRef(null);

  useEffect(() => {
    if (!studentId) return;
    let iptal = false;

    (async () => {
      const { data, error } = await supabase
        .from("hedef_gorselleri")
        .select("id, yol, baslik, sira, created_at, kaldirildi_at, kaldirma_notu")
        .eq("student_id", studentId);
      if (iptal) return;
      if (error) { console.warn("[Hedef panosu]", error.message); return; }
      setGorseller(data ?? []);
    })();

    return () => { iptal = true; };
  }, [studentId, tetik]);

  const acik = gorunurler(gorseller);
  // Kaldırılanlar listede KALIYOR ama ayrı: öğrenci "görselim
  // nereye gitti" sorusunun cevabını görüyor, sessizce kaybolmuyor.
  const kaldirilan = gorseller.filter((g) => g.kaldirildi_at);

  const sec = async (e) => {
    const dosya = e.target.files?.[0];
    e.target.value = "";
    if (!dosya) return;
    if (!dosya.type.startsWith("image/")) {
      alert("Yalnızca görsel dosyası yükleyebilirsin.");
      return;
    }
    if (acik.length >= EN_FAZLA) {
      alert(`En fazla ${EN_FAZLA} görsel ekleyebilirsin. Birini sil, sonra yenisini ekle.`);
      return;
    }

    setYukleniyor(true);
    try {
      const damga = yeniDamga();
      const buyuk = await gorseliKucult(dosya, { enBuyuk: 1600 });
      // `esik: 0` ŞART: gorseliKucult varsayılan olarak 600 KB'ın
      // altındaki dosyaya dokunmuyor. Varsayılanla bırakılsaydı
      // 300 KB'lık bir fotoğrafın "küçük hâli" özgün dosyanın
      // kendisi olurdu ve bildirim tam boy görsel indirirdi —
      // küçük hâlin varlık sebebi tam da bu.
      const kucuk = await gorseliKucult(dosya, { enBuyuk: 256, esik: 0 });

      // Uzantı SONUÇ dosyasından: küçültme PNG'yi JPEG'e çeviriyor
      // ve ikisi farklı sonuçlanabiliyor (büyüğü atlanıp özgün PNG
      // kalırken küçüğü JPEG olabilir). Özgün addan türetilseydi
      // yol ".png" derken içerik JPEG olurdu.
      const yol  = hedefYolu(studentId, damga, uzantiAl(buyuk.name));
      const kYol = hedefYolu(studentId, damga, uzantiAl(kucuk.name), true);

      for (const [hedefYol, icerik] of [[yol, buyuk], [kYol, kucuk]]) {
        const { error } = await supabase.storage
          .from("homework")
          .upload(hedefYol, icerik, { upsert: true, contentType: icerik.type });
        if (error) throw error;
      }

      // Satır DOSYALARDAN SONRA yazılıyor: ters sırada, yükleme
      // yarıda kalırsa dosyası olmayan bir satır kalır ve şerit
      // boş bir kare gösterirdi.
      const { hata } = await calistir(
        supabase.from("hedef_gorselleri").insert({
          student_id: studentId, yol, kucuk_yol: kYol,
          sira: acik.length,
        }),
        "Hedef görseli ekleme"
      );
      if (!hata) setTetik((t) => t + 1);
    } catch (err) {
      console.error("Hedef gorseli yuklenemedi:", err);
      alert("Görsel yüklenemedi: " + err.message);
    } finally {
      setYukleniyor(false);
    }
  };

  const sil = async (g) => {
    if (!window.confirm("Bu görsel panondan silinsin mi?")) return;
    const { hata } = await calistir(
      supabase.from("hedef_gorselleri").delete().eq("id", g.id),
      "Hedef görseli silme"
    );
    if (!hata) setTetik((t) => t + 1);
  };

  const basligiYaz = async (g) => {
    const yeni = window.prompt("Bu görsel için kısa bir not (boş bırakabilirsin):", g.baslik ?? "");
    if (yeni === null) return;
    const { hata } = await calistir(
      supabase.from("hedef_gorselleri")
        .update({ baslik: yeni.trim().slice(0, 120) || null }).eq("id", g.id),
      "Hedef görseli notu"
    );
    if (!hata) setTetik((t) => t + 1);
  };

  return (
    <Card id="bolum-hedef-panosu">
      <SectionTitle
        simge={SIMGE.hedef}
        title={`Hedef Panom (${acik.length}/${EN_FAZLA})`}
        color={c.mid}
      />

      <div style={{
        fontSize: YAZI.ikincil, color: RENK.metinIkincil,
        lineHeight: 1.6, marginBottom: BOSLUK.m,
      }}>
        Seni motive eden görseller. Bugün sayfanda her açılışta
        sıradaki çıkıyor.{" "}
        <b style={{ color: c.text }}>Koçun eklediklerini görüyor ve
        uygun bulmazsa kaldırabiliyor.</b>
      </div>

      {acik.length > 0 && (
        <div style={{
          display: "grid", gap: BOSLUK.s, marginBottom: BOSLUK.m,
          gridTemplateColumns: "repeat(auto-fill, minmax(104px, 1fr))",
        }}>
          {acik.map((g) => (
            <div key={g.id} style={{
              borderRadius: KOSE.m, overflow: "hidden",
              border: `1px solid ${RENK.cizgi}`, background: RENK.yuzey,
            }}>
              <GuvenliGorsel
                url={g.yol} alt={g.baslik || "Hedef görseli"}
                style={{ width: "100%", height: 96, objectFit: "cover", display: "block" }}
                yedek={<div style={{ width: "100%", height: 96, background: c.light }} />}
              />
              {g.baslik && (
                <div style={{
                  fontSize: YAZI.kucuk, color: RENK.metinIkincil,
                  padding: "5px 7px 0", lineHeight: 1.35,
                  overflowWrap: "anywhere",
                }}>{g.baslik}</div>
              )}
              <div style={{ display: "flex", gap: 4, padding: "5px 6px 6px" }}>
                <button onClick={() => basligiYaz(g)} style={kucukDugme(c)}>Not</button>
                <button onClick={() => sil(g)} style={kucukDugme(c, true)}>Sil</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <input ref={dosyaRef} type="file" accept="image/*" onChange={sec}
        style={{ display: "none" }} />
      <button
        onClick={() => dosyaRef.current?.click()}
        disabled={yukleniyor || acik.length >= EN_FAZLA}
        style={{
          padding: "10px 18px", borderRadius: KOSE.m, border: "none",
          background: c.bg, color: "#fff", fontFamily: "inherit",
          fontSize: YAZI.govde, fontWeight: 700,
          cursor: yukleniyor || acik.length >= EN_FAZLA ? "default" : "pointer",
          opacity: yukleniyor || acik.length >= EN_FAZLA ? 0.55 : 1,
        }}
      >
        {yukleniyor ? "Yükleniyor..."
          : acik.length >= EN_FAZLA ? `En fazla ${EN_FAZLA} görsel`
          : "🖼️ Görsel ekle"}
      </button>

      {kaldirilan.length > 0 && (
        <div style={{
          marginTop: BOSLUK.m, padding: "10px 12px", borderRadius: KOSE.m,
          background: "#FFF7E6", border: "1px solid #F0E2C0",
          fontSize: YAZI.ikincil, color: "#854F0B", lineHeight: 1.55,
        }}>
          <b>{kaldirilan.length} görsel koçun tarafından kaldırıldı.</b>
          {kaldirilan.some((g) => g.kaldirma_notu) && (
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
              {kaldirilan.filter((g) => g.kaldirma_notu).map((g) => (
                <li key={g.id}>{g.kaldirma_notu}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}

const kucukDugme = (c, sonlandirici = false) => ({
  flex: 1, padding: "4px 0", borderRadius: KOSE.s,
  border: `1px solid ${RENK.cizgi}`, background: RENK.kart,
  color: sonlandirici ? "#A32D2D" : c.text,
  fontSize: YAZI.mikro, fontWeight: 700, fontFamily: "inherit",
  cursor: "pointer",
});
