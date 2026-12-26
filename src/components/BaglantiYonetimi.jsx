import { useState, useEffect, useCallback } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import Card from "./Card";
import { SIMGE } from "../lib/tasarim";
import SectionTitle from "./SectionTitle";
import SifreSifirlaDugmesi from "./SifreSifirlaDugmesi";
import KocSecimi from "./KocSecimi";

// Öğretmen ↔ öğrenci bağlarını yönetir. Aynı bileşen iki panelde de kullanılır;
// rol yalnızca "karşı tarafın" kim olduğunu belirler.
//
// ── BAĞ NASIL KURULUR ───────────────────────────────────────────────
// Eskiden iki taraf da teklif edebiliyordu ve her iki tarafta da karşı
// tarafın TAM LİSTESİ bir açılır menüde duruyordu. Koç, sistemdeki
// herhangi bir öğrenciye istek atabiliyordu; öğrencinin adının o
// listede durmasına kimse rıza göstermemişti.
//
// Artık tek yön var: teklifi ÖĞRENCİ açar.
//   • Öğrenci → "Koç ara" ile koç vitrininden (koc_dizini) seçer.
//   • Koç → öğrenci listesi görmez. Öğrencinin verdiği BAĞLANTI KODUNU
//     girer; kod tek bir kişiyi işaret eder, dizin gerekmez.
// İki yolda da bağ beklemede açılıyor ve karşı taraf onaylıyor.
//
// Veritabanı da aynı şeyi söylüyor: teacher_students ekleme ilkesi
// yalnız öğrencinin satır açmasına izin veriyor, koç tarafı
// kod_ile_baglan işlevinden geçiyor. Buradaki düzen bir nezaket değil,
// sunucunun zorladığı kural.
export default function BaglantiYonetimi({ userId, rol, color: c, onDegisti }) {
  const ogretmenMiyim = rol === "teacher";
  const benimAlan     = ogretmenMiyim ? "teacher_id" : "student_id";
  const karsiAlan     = ogretmenMiyim ? "student_id" : "teacher_id";
  const baslik        = ogretmenMiyim ? "Öğrencilerim" : "Öğretmenlerim";

  const [acik, setAcik]       = useState(false);
  const [baglar, setBaglar]   = useState([]);   // teacher_students satırları
  const [kisiler, setKisiler] = useState({});   // id -> {full_name, eposta_maskeli, brans, unvan}
  const [islemde, setIslemde] = useState(false);
  const [kocSecimi, setKocSecimi] = useState(false);
  // Koç tarafı: öğrencinin verdiği kod
  const [kod, setKod]           = useState("");
  const [kodMesaj, setKodMesaj] = useState(null);  // {tur: "iyi"|"kotu", metin}
  // Öğrenci tarafı: kendi kodu
  const [kendiKod, setKendiKod] = useState(null);  // {kod, gecerli_bitis}

  const yukle = useCallback(async () => {
    const { data: satirlar, error } = await supabase
      .from("teacher_students").select("*").eq(benimAlan, userId);
    if (error) { setBaglar([]); return; }
    setBaglar(satirlar ?? []);

    const karsiIdler = (satirlar ?? []).map(b => b[karsiAlan]);
    if (karsiIdler.length === 0) { setKisiler({}); return; }

    // ── ADLAR AYRI BİR KAYNAKTAN ──────────────────────────────────
    // bag_kisi_adlari yalnız AD döndürüyor ve yalnız kendi bağlantı
    // satırlarımın karşı tarafı için. Beklemedeki bir istekte users
    // satırı görünmüyor — görünseydi, teklif atmak birinin e-postasını
    // açmaya yeterdi. Ama isteğin kimden geldiğini yazabilmek için ada
    // ihtiyaç var; bu görünüm tam o dar pencere.
    const { veri: adlar } = await calistir(
      supabase.from("bag_kisi_adlari").select("id, full_name").in("id", karsiIdler),
      "Baglanti adlari", { sessiz: true });

    const harita = {};
    (adlar ?? []).forEach(k => { harita[k.id] = { ...k }; });

    // Maskeli e-posta yalnız ONAYLI bağlarda geliyor: kisi_dizini
    // gorunur_mu'ya bakıyor, o da beklemedekini saymıyor. Gelmezse
    // satır e-postasız çiziliyor — doğru davranış.
    const { veri: dizin } = await calistir(
      supabase.from("kisi_dizini").select("id, full_name, eposta_maskeli").in("id", karsiIdler),
      "Kisi dizini", { sessiz: true });
    (dizin ?? []).forEach(k => { harita[k.id] = { ...harita[k.id], ...k }; });

    // Öğrenci karşı tarafta öğretmen görüyorsa branşı da gelsin: birden
    // fazla koçu olan öğrenci hangisine ne soracağını bilmeli. Artık
    // koc_dizini'nden — ogretmen_profilleri'ni doğrudan okumak yerine
    // vitrinin yayımladığı alanlar.
    if (!ogretmenMiyim) {
      const { veri: profiller } = await calistir(
        supabase.from("koc_dizini").select("id, brans, unvan").in("id", karsiIdler),
        "Koc dizini", { sessiz: true });
      (profiller ?? []).forEach(pr => { harita[pr.id] = { ...harita[pr.id], ...pr }; });
    }

    setKisiler(harita);
  }, [userId, benimAlan, karsiAlan, ogretmenMiyim]);

  useEffect(() => { if (acik) yukle(); }, [acik, yukle]);

  const tazele = async () => { await yukle(); onDegisti?.(); };

  // Koç tarafı: öğrencinin verdiği kodu kullan.
  //
  // İşlev sunucuda SECURITY DEFINER çalışıyor; koçun okuyamadığı
  // baglanti_kodlari tablosuna o bakıyor. Geçersiz kodda tek bir mesaj
  // dönüyor — "böyle bir kod yok" ile "süresi dolmuş" ayrımı bile kod
  // deneyen birine bilgi verirdi.
  const kodKullan = async () => {
    const temiz = kod.trim().toUpperCase();
    if (!temiz) return;
    setIslemde(true);
    setKodMesaj(null);
    const { error } = await supabase.rpc("kod_ile_baglan", { p_kod: temiz });
    setIslemde(false);
    if (error) {
      setKodMesaj({ tur: "kotu", metin: error.message || "Kod kullanılamadı." });
      return;
    }
    setKod("");
    setKodMesaj({ tur: "iyi", metin: "İstek gönderildi. Öğrencinin onayına düştü." });
    tazele();
  };

  // Öğrenci tarafı: kendi kodunu üret/döndür.
  // Tek satır tutuluyor, yani yeni kod eskisini geçersiz kılıyor —
  // öğrencinin "hangi kodu kime verdim" sorusunu cevaplayabilmesi için.
  const kodUret = async () => {
    setIslemde(true);
    setKodMesaj(null);
    const { data, error } = await supabase.rpc("baglanti_kodu_uret");
    setIslemde(false);
    if (error) {
      setKodMesaj({ tur: "kotu", metin: error.message || "Kod üretilemedi." });
      return;
    }
    const satir = Array.isArray(data) ? data[0] : data;
    if (satir) setKendiKod(satir);
  };

  const yanitla = async (bag, onay) => {
    setIslemde(true);
    const { error } = await supabase.from("teacher_students")
      .update({ durum: onay ? "onaylandi" : "reddedildi" })
      .eq("teacher_id", bag.teacher_id).eq("student_id", bag.student_id);
    setIslemde(false);
    if (error) { alert("İşlem başarısız: " + error.message); return; }
    tazele();
  };

  const kaldir = async (bag, ad) => {
    if (!window.confirm(`${ad} bağlantısı kaldırılsın mı?\n\nVeriler silinmez, yalnızca erişim kalkar.`)) return;
    setIslemde(true);
    const { error } = await supabase.from("teacher_students")
      .delete().eq("teacher_id", bag.teacher_id).eq("student_id", bag.student_id);
    setIslemde(false);
    if (error) { alert("Kaldırılamadı: " + error.message); return; }
    tazele();
  };

  const ad = (bag) => kisiler[bag[karsiAlan]]?.full_name ?? "—";

  const onayli   = baglar.filter(b => b.durum === "onaylandi");
  const gelen    = baglar.filter(b => b.durum === "beklemede" && b.created_by !== userId);
  const giden    = baglar.filter(b => b.durum === "beklemede" && b.created_by === userId);
  const reddedilen = baglar.filter(b => b.durum === "reddedildi");

  const inputStyle = {
    padding: "8px 11px", borderRadius: 9, border: "1.5px solid #f0ede8",
    fontSize: 12.5, boxSizing: "border-box",
  };
  const satirStil = {
    display: "flex", alignItems: "center", gap: 8,
    padding: "7px 9px", borderRadius: 8,
  };

  return (
    <Card>
      <SectionTitle simge={SIMGE.baglanti}
        title={`${baslik}${onayli.length ? ` (${onayli.length})` : ""}${gelen.length ? ` · ${gelen.length} istek` : ""}`}
        color={c.mid}
        acik={acik} onToggle={() => setAcik(v => !v)} />

      {!acik ? null : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>

          {/* Onayımı bekleyen istekler */}
          {gelen.length > 0 && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#854F0B", marginBottom: 6 }}>
                ONAYINIZI BEKLEYEN ({gelen.length})
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {gelen.map(b => (
                  <div key={b[karsiAlan]} style={{ ...satirStil, background: "#FFF7E6" }}>
                    <span style={{ flex: 1, fontSize: 12.5, color: "#333", minWidth: 0 }}>{ad(b)}</span>
                    <button onClick={() => yanitla(b, true)} disabled={islemde} style={{
                      fontSize: 11, padding: "4px 11px", borderRadius: 99, border: "none",
                      background: "#E8F9F0", color: "#1A6B3C", cursor: "pointer", fontWeight: 700,
                    }}>✓ Onayla</button>
                    <button onClick={() => yanitla(b, false)} disabled={islemde} style={{
                      fontSize: 11, padding: "4px 11px", borderRadius: 99, border: "none",
                      background: "#FFF0F0", color: "#A32D2D", cursor: "pointer", fontWeight: 600,
                    }}>✕ Reddet</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Onaylı bağlantılar */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#888", marginBottom: 6 }}>
              BAĞLANTILAR ({onayli.length})
            </div>
            {onayli.length === 0 ? (
              <div style={{ fontSize: 12.5, color: "#aaa", textAlign: "center", padding: "10px 0" }}>
                Henüz onaylı bağlantı yok
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {onayli.map(b => {
                  const k = kisiler[b[karsiAlan]];
                  return (
                    <div key={b[karsiAlan]} style={{ ...satirStil, background: "#fafaf8", flexWrap: "wrap" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12.5, color: "#333", fontWeight: 500 }}>
                          {ad(b)}
                          {k?.brans && (
                            <span style={{
                              fontSize: 9.5, fontWeight: 700, marginLeft: 6,
                              padding: "1px 7px", borderRadius: 99,
                              background: c.light, color: c.text,
                            }}>{k.brans}</span>
                          )}
                        </div>
                        {k?.unvan && <div style={{ fontSize: 10.5, color: "#888" }}>{k.unvan}</div>}
                        {k?.eposta_maskeli && <div style={{ fontSize: 10.5, color: "#aaa" }}>{k.eposta_maskeli}</div>}
                      </div>
                      {/* Şifre sıfırlama yalnızca öğretmen tarafında: öğrenci
                          kendi öğretmeninin şifresini sıfırlayamaz. Sunucu da
                          zaten reddediyor, düğmeyi göstermek yanıltıcı olurdu. */}
                      {ogretmenMiyim && k && <SifreSifirlaDugmesi kisi={k} kompakt />}
                      <button onClick={() => kaldir(b, ad(b))} disabled={islemde} style={{
                        fontSize: 11, padding: "4px 10px", borderRadius: 99, border: "none",
                        background: "#FFF0F0", color: "#A32D2D", cursor: "pointer", fontWeight: 600, flexShrink: 0,
                      }}>Kaldır</button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Gönderdiğim, yanıt bekleyen teklifler */}
          {giden.length > 0 && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#888", marginBottom: 6 }}>
                YANIT BEKLEYEN TEKLİFLERİM ({giden.length})
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {giden.map(b => (
                  <div key={b[karsiAlan]} style={{ ...satirStil, background: "#fafaf8" }}>
                    <span style={{ flex: 1, fontSize: 12.5, color: "#666", minWidth: 0 }}>{ad(b)}</span>
                    <span style={{ fontSize: 10.5, color: "#854F0B", background: "#FFF7E6",
                      padding: "2px 9px", borderRadius: 99, fontWeight: 600 }}>Onay bekleniyor</span>
                    <button onClick={() => kaldir(b, ad(b))} disabled={islemde} style={{
                      fontSize: 11, padding: "4px 9px", borderRadius: 99,
                      border: "1px solid #f0ede8", background: "#fff", color: "#999", cursor: "pointer",
                    }}>İptal</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reddedilenler — tekrar denenebilsin diye kaldırılabilir */}
          {reddedilen.length > 0 && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#aaa", marginBottom: 6 }}>
                REDDEDİLEN ({reddedilen.length})
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {reddedilen.map(b => (
                  <div key={b[karsiAlan]} style={{ ...satirStil, background: "#fafaf8" }}>
                    <span style={{ flex: 1, fontSize: 12.5, color: "#aaa", minWidth: 0 }}>{ad(b)}</span>
                    <button onClick={() => kaldir(b, ad(b))} disabled={islemde} style={{
                      fontSize: 11, padding: "4px 9px", borderRadius: 99,
                      border: "1px solid #f0ede8", background: "#fff", color: "#999", cursor: "pointer",
                    }}>Kaydı sil</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── YENİ BAĞLANTI ─────────────────────────────────────
              İki tarafta iki ayrı akış. Ortak bir açılır liste YOK:
              koçun öğrenci listesi görmesi tam da kaldırdığımız şey. */}
          {ogretmenMiyim ? (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#888", marginBottom: 6 }}>
                ÖĞRENCİ EKLE
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  value={kod}
                  onChange={e => setKod(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") kodKullan(); }}
                  placeholder="Bağlantı kodu"
                  maxLength={16}
                  style={{
                    ...inputStyle, flex: 1,
                    textTransform: "uppercase", letterSpacing: 1.5, fontWeight: 600,
                  }} />
                <button onClick={kodKullan} disabled={islemde || !kod.trim()} style={{
                  padding: "8px 16px", borderRadius: 9, border: "none",
                  background: kod.trim() ? c.bg : "#ddd", color: "#fff",
                  fontSize: 12.5, fontWeight: 700,
                  cursor: kod.trim() ? "pointer" : "not-allowed",
                }}>Bağlan</button>
              </div>
              <div style={{ fontSize: 10.5, color: "#aaa", marginTop: 6, lineHeight: 1.5 }}>
                Öğrenci listesi yok — koçlar sistemdeki öğrencileri arayamaz.
                Öğrenciniz kendi panelindeki bağlantı kodunu size versin, ya da
                sizi "Koç ara" sayfasından kendisi bulsun.
              </div>
            </div>
          ) : (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#888", marginBottom: 6 }}>
                KOÇ EKLE
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button onClick={() => setKocSecimi(true)} style={{
                  padding: "8px 16px", borderRadius: 9, border: "none",
                  background: c.bg, color: "#fff", fontSize: 12.5, fontWeight: 700,
                  cursor: "pointer",
                }}>Koç ara</button>
                <button onClick={kodUret} disabled={islemde} style={{
                  padding: "8px 14px", borderRadius: 9,
                  border: `1.5px solid ${c.mid}`, background: "#fff", color: c.text,
                  fontSize: 12.5, fontWeight: 600, cursor: "pointer",
                }}>{kendiKod ? "Yeni kod üret" : "Bağlantı kodum"}</button>
              </div>

              {/* Kod büyük ve aralıklı: öğrenci bunu telefonda okuyup
                  söyleyecek. Harflerde I, O ve rakamlarda 0, 1 hiç yok —
                  karıştırılan çiftler kodu baştan dışarıda bırakıyor. */}
              {kendiKod && (
                <div style={{
                  marginTop: 8, padding: "10px 12px", borderRadius: 10,
                  background: c.light, textAlign: "center",
                }}>
                  <div style={{
                    fontSize: 20, fontWeight: 800, letterSpacing: 4,
                    color: c.text, fontFamily: "ui-monospace, monospace",
                  }}>{kendiKod.kod}</div>
                  <div style={{ fontSize: 10.5, color: "#888", marginTop: 4 }}>
                    {new Date(kendiKod.gecerli_bitis).toLocaleDateString("tr-TR")} tarihine kadar geçerli
                  </div>
                </div>
              )}

              <div style={{ fontSize: 10.5, color: "#aaa", marginTop: 6, lineHeight: 1.5 }}>
                Koçunuzu listede bulamıyorsanız bağlantı kodunuzu ona verin.
                Kodu girdiğinde istek yine size düşer, onaylamadan hiçbir şey
                paylaşılmaz. Yeni kod ürettiğinizde eskisi geçersiz olur.
              </div>
            </div>
          )}

          {kodMesaj && (
            <div style={{
              fontSize: 12, borderRadius: 9, padding: "8px 11px",
              background: kodMesaj.tur === "iyi" ? "#E8F9F0" : "#FFF0F0",
              color:      kodMesaj.tur === "iyi" ? "#1A6B3C" : "#A32D2D",
            }}>{kodMesaj.metin}</div>
          )}

          <div style={{ fontSize: 10.5, color: "#aaa", lineHeight: 1.5 }}>
            {ogretmenMiyim
              ? "Yalnızca onaylı öğrencilerinizin profil, sınav, test ve ödev verilerine erişebilirsiniz."
              : "Onayladığınız öğretmen profilinizi, sınav ve ödev verilerinizi görebilir."}
            {" "}Bağlantı kaldırıldığında veriler silinmez.
          </div>

        </div>
      )}

      {kocSecimi && (
        <KocSecimi
          userId={userId} color={c}
          mevcutIdler={baglar.map(b => b[karsiAlan])}
          onKapat={() => setKocSecimi(false)}
          onGonderildi={() => { setKocSecimi(false); tazele(); }} />
      )}
    </Card>
  );
}
