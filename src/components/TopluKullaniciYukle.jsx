import { useState, useMemo } from "react";
import { supabase } from "../supabase";
import { calistir } from "../lib/db";
import {
  davetleriCoz, rolSayilari, sablonMetni, ROLLER, SABLON_SUTUNLARI,
} from "../lib/davetSablonu";
import { RENK, BOSLUK, KOSE, YAZI } from "../lib/tasarim";

// Toplu kullanıcı yükleme — admin, kurum yöneticisi ve koç.
//
// ── ÖNİZLEME ZORUNLU ────────────────────────────────────────────
// Satırlar kaydetmeden ÖNCE gösteriliyor. İçe aktarmanın en olası
// hatası bir sütunun kayması; burada bunun bedeli envanterdekinden
// ağır: kayma "veli" satırını öğrenci yapar ve bir yetişkin, çocuğun
// ekranıyla açılır. Rol sütunu önizlemede her satırda yazıyor.
//
// ── SONUÇ SATIR SATIR ───────────────────────────────────────────
// Sunucu her satır için ayrı sonuç döndürüyor (eklendi / güncellendi
// / atlandı + sebep). "40 satır yükledim, 31'i girdi, hangileri
// girmedi bilmiyorum" durumunu önlüyor.
//
// ── HESAP AÇILMIYOR ─────────────────────────────────────────────
// Bu ekran DAVET yazıyor. Kişi kendi e-postasıyla kaydolduğunda rolü,
// kurumu, koç ve veli bağları kendiliğinden kuruluyor. Kullanıcıya
// bunu açıkça söylüyoruz, yoksa "yükledim ama kimse yok" beklentisi
// oluşuyor. Gerekçe: toplu_kayit_migration.sql.

const SONUC_RENGI = {
  eklendi:     RENK.basari,
  guncellendi: RENK.bilgi,
  atlandi:     RENK.uyari,
};

export default function TopluKullaniciYukle({
  color: c,
  kurumId = null,          // yalnız admin anlamlı gönderiyor
  kocDavetiVar = false,    // admin ve kurum yöneticisinde true
  onKapat,
  onBitti,
}) {
  const [metin, setMetin] = useState("");
  const [islemde, setIslemde] = useState(false);
  const [hata, setHata] = useState(null);
  const [sonuclar, setSonuclar] = useState(null);   // [{ eposta, sonuc, aciklama }]

  const cozum = useMemo(() => davetleriCoz(metin), [metin]);
  const sayilar = useMemo(() => rolSayilari(cozum.satirlar), [cozum.satirlar]);

  const engel =
    !metin.trim() ? "Tabloyu yapıştırın."
    : cozum.hata  ? cozum.hata
    : (!kocDavetiVar && sayilar.teacher > 0)
      ? "Koç davet etmek kurum yöneticisine ve yöneticiye açık. Rol sütununu düzeltin."
    : null;

  const sablonuIndir = () => {
    // BOM: Excel Türkçe karakterleri ancak bununla doğru açıyor.
    const bom = "﻿";
    const url = URL.createObjectURL(
      new Blob([bom + sablonMetni()], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "kullanici-yukleme-sablonu.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const yukle = async () => {
    if (engel) return;
    setIslemde(true);
    setHata(null);
    const { veri, hata: h } = await calistir(
      supabase.rpc("toplu_davet", {
        p_satirlar: cozum.satirlar,
        p_kurum: kurumId,
      }),
      "Toplu davet", { sessiz: true });
    setIslemde(false);
    if (h) { setHata(h.message ?? "Yüklenemedi."); return; }
    setSonuclar(veri ?? []);
    onBitti?.();
  };

  const girdi = {
    width: "100%", padding: "8px 10px", borderRadius: KOSE.s, boxSizing: "border-box",
    border: `1.5px solid ${RENK.cizgi}`, fontSize: YAZI.ikincil, fontFamily: "inherit",
  };

  // ── sonuç ekranı ──
  if (sonuclar) {
    const say = (t) => sonuclar.filter(s => s.sonuc === t).length;
    return (
      <div style={{
        display: "flex", flexDirection: "column", gap: BOSLUK.s,
        padding: BOSLUK.m, borderRadius: KOSE.m, border: `1.5px solid ${c.mid}`,
        marginBottom: BOSLUK.m,
      }}>
        <div style={{ fontSize: YAZI.ikincil, fontWeight: 700, color: RENK.metin }}>
          Yükleme tamamlandı
        </div>
        <div style={{ fontSize: YAZI.mikro, color: RENK.metinIkincil, lineHeight: 1.6 }}>
          <b>{say("eklendi")}</b> davet eklendi
          {say("guncellendi") > 0 && <> · <b>{say("guncellendi")}</b> güncellendi</>}
          {say("atlandi") > 0 && <> · <b>{say("atlandi")}</b> atlandı</>}
        </div>

        <div style={{
          maxHeight: 240, overflowY: "auto",
          border: `1px solid ${RENK.cizgi}`, borderRadius: KOSE.s,
        }}>
          {sonuclar.map((s, i) => {
            const r = SONUC_RENGI[s.sonuc] ?? RENK.uyari;
            return (
              <div key={s.eposta + i} style={{
                display: "flex", gap: 6, alignItems: "baseline", flexWrap: "wrap",
                padding: "5px 8px", fontSize: YAZI.mikro,
                borderBottom: i < sonuclar.length - 1 ? `1px solid ${RENK.cizgiSolgun}` : "none",
              }}>
                <span style={{
                  flexShrink: 0, fontWeight: 700, padding: "1px 6px", borderRadius: KOSE.tam,
                  background: r.zemin, color: r.metin,
                }}>{s.sonuc}</span>
                <span style={{ color: RENK.metin, flexShrink: 0 }}>{s.eposta}</span>
                {s.aciklama && (
                  <span style={{ color: RENK.metinSoluk, flex: "1 1 140px", lineHeight: 1.4 }}>
                    {s.aciklama}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div style={{
          fontSize: YAZI.mikro, color: RENK.metinIkincil, background: RENK.yuzey,
          padding: "8px 10px", borderRadius: KOSE.s, lineHeight: 1.6,
        }}>
          <b>Sırada ne var:</b> davet ettiğiniz kişilere uygulamanın adresini
          gönderin ve <b>listedeki e-posta adresiyle</b> kaydolmalarını söyleyin.
          Kaydolduklarında rolleri, kurumları ve bağlantıları kendiliğinden
          kurulur — ayrıca onaylamanız gerekmez.
        </div>

        <div style={{ display: "flex", gap: BOSLUK.s }}>
          <button onClick={() => { setSonuclar(null); setMetin(""); }} style={{
            flex: 1, padding: "9px 0", borderRadius: KOSE.m, border: `1.5px solid ${c.mid}`,
            background: "#fff", color: c.text, fontSize: YAZI.ikincil,
            fontWeight: 700, cursor: "pointer",
          }}>Yeni liste yükle</button>
          <button onClick={onKapat} style={{
            padding: "9px 14px", borderRadius: KOSE.m, cursor: "pointer",
            border: `1.5px solid ${RENK.cizgi}`, background: "#fff",
            fontSize: YAZI.ikincil, color: RENK.metinIkincil,
          }}>Kapat</button>
        </div>
      </div>
    );
  }

  // ── yükleme ekranı ──
  return (
    <div style={{
      display: "flex", flexDirection: "column", gap: BOSLUK.s,
      padding: BOSLUK.m, borderRadius: KOSE.m, border: `1.5px solid ${c.mid}`,
      marginBottom: BOSLUK.m,
    }}>
      <div style={{ fontSize: YAZI.ikincil, fontWeight: 700, color: RENK.metin }}>
        Kullanıcıları toplu yükle
      </div>

      <div style={{ fontSize: YAZI.mikro, color: RENK.metinSilik, lineHeight: 1.55 }}>
        Şablonu indirip Excel ya da Google Sheets'te doldurun. Sonra{" "}
        <b>tabloyu seçip kopyalayın</b> ve aşağıya yapıştırın — dosya
        yüklemek gerekmiyor.
      </div>

      <button onClick={sablonuIndir} style={{
        alignSelf: "flex-start", padding: "6px 13px", borderRadius: KOSE.tam,
        border: `1.5px solid ${c.mid}`, background: "#fff", color: c.text,
        fontSize: YAZI.mikro, fontWeight: 600, cursor: "pointer",
      }}>⬇ Şablonu indir (.csv)</button>

      <div style={{
        fontSize: YAZI.mikro, color: RENK.metinIkincil, background: RENK.yuzey,
        padding: "8px 10px", borderRadius: KOSE.s, lineHeight: 1.6,
      }}>
        <b>Sütunlar:</b> {SABLON_SUTUNLARI.join(" · ")}<br />
        <b>Zorunlu:</b> yalnız <code>ad</code> ve <code>e-posta</code>. Gerisi boş kalabilir.<br />
        <b>rol:</b> <code>öğrenci</code> · <code>veli</code>
        {kocDavetiVar && <> · <code>koç</code></>} — boş bırakılırsa öğrenci sayılır.<br />
        <b>veli e-postası:</b> öğrenci satırına yazılır; veli de listede olmalı
        (kendi satırıyla). İkisi kaydolunca bağ kurulur.<br />
        <b>koç e-postası:</b> öğrencinin bağlanacağı koç.
        {!kocDavetiVar && " Siz yüklerken bu sütun yok sayılır, öğrenciler size bağlanır."}
      </div>

      {/* Hesap açılmadığını BURADA söylüyoruz, sonuç ekranında değil:
          beklenti baştan doğru kurulmazsa kullanıcı yükledikten sonra
          "hesaplar nerede" diye arar. */}
      <div style={{
        fontSize: YAZI.mikro, color: RENK.bilgi.metin, background: RENK.bilgi.zemin,
        padding: "8px 10px", borderRadius: KOSE.s, lineHeight: 1.6,
      }}>
        Bu liste <b>hesap açmaz</b>, davet oluşturur. Herkes kendi şifresini
        kendisi belirleyerek kaydolur; kaydolduğunda rolü, kurumu ve
        bağlantıları hazır gelir ve ayrıca onay beklemez.
      </div>

      <label style={{ fontSize: YAZI.mikro, color: RENK.metinIkincil }}>
        <div style={{ marginBottom: 3 }}>Tablo</div>
        <textarea rows={7} value={metin} placeholder="Tabloyu buraya yapıştırın"
          onChange={e => setMetin(e.target.value)}
          style={{ ...girdi, resize: "vertical", fontFamily: "monospace", fontSize: 11.5 }} />
      </label>

      {/* Önizleme */}
      {cozum.satirlar.length > 0 && (
        <div>
          <div style={{ fontSize: YAZI.mikro, color: RENK.metinIkincil, marginBottom: 5 }}>
            {cozum.satirlar.length} satır okundu ·{" "}
            {Object.entries(sayilar).filter(([, n]) => n > 0)
              .map(([r, n]) => `${n} ${ROLLER[r].toLocaleLowerCase("tr")}`).join(" · ")}
          </div>
          <div style={{
            maxHeight: 220, overflowY: "auto",
            border: `1px solid ${RENK.cizgi}`, borderRadius: KOSE.s,
          }}>
            {cozum.satirlar.map((s, i) => (
              <div key={s.eposta} style={{
                display: "flex", gap: 6, alignItems: "baseline", flexWrap: "wrap",
                padding: "5px 8px", fontSize: YAZI.mikro,
                borderBottom: i < cozum.satirlar.length - 1 ? `1px solid ${RENK.cizgiSolgun}` : "none",
              }}>
                <span style={{ color: RENK.metinSilik, flexShrink: 0, width: 20 }}>{i + 1}</span>
                {/* Rol HER SATIRDA görünüyor: sütun kayması ancak böyle
                    gözle yakalanıyor. */}
                <span style={{
                  flexShrink: 0, fontWeight: 700, padding: "1px 6px", borderRadius: KOSE.tam,
                  background: s.rol === "teacher" ? c.light : RENK.yuzey,
                  color: s.rol === "teacher" ? c.text : RENK.metinIkincil,
                }}>{ROLLER[s.rol]}</span>
                <span style={{ color: RENK.metin, flexShrink: 0 }}>{s.ad}</span>
                <span style={{ color: RENK.metinSoluk, flex: "1 1 120px", minWidth: 0 }}>
                  {s.eposta}
                </span>
                {s.profil.sinif && (
                  <span style={{ color: RENK.metinSoluk, flexShrink: 0 }}>{s.profil.sinif}. sınıf</span>
                )}
                {s.veli_epostasi && (
                  <span style={{ color: RENK.metinSoluk, flexShrink: 0 }}>veli: {s.veli_epostasi}</span>
                )}
                {s.koc_epostasi && (
                  <span style={{ color: RENK.metinSoluk, flexShrink: 0 }}>koç: {s.koc_epostasi}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {cozum.uyarilar.length > 0 && (
        <div style={{
          background: RENK.uyari.zemin, color: RENK.uyari.metin, fontSize: 11.5,
          padding: "8px 10px", borderRadius: KOSE.s, lineHeight: 1.5,
          maxHeight: 140, overflowY: "auto",
        }}>
          {cozum.uyarilar.map((u, i) => <div key={i}>• {u}</div>)}
        </div>
      )}

      {(engel || hata) && (
        <div style={{
          background: hata ? RENK.hata.zemin : RENK.uyari.zemin,
          color: hata ? RENK.hata.metin : RENK.uyari.metin,
          fontSize: 11.5, padding: "8px 10px", borderRadius: KOSE.s, lineHeight: 1.5,
        }}>{hata ?? engel}</div>
      )}

      <div style={{ display: "flex", gap: BOSLUK.s }}>
        <button onClick={yukle} disabled={!!engel || islemde} style={{
          flex: 1, padding: "9px 0", borderRadius: KOSE.m, border: "none",
          background: engel ? "#ddd" : c.bg, color: "#fff",
          fontSize: YAZI.ikincil, fontWeight: 700, cursor: engel ? "default" : "pointer",
        }}>
          {islemde ? "Yükleniyor..."
            : cozum.satirlar.length > 0 ? `${cozum.satirlar.length} kişiyi davet et`
            : "Davet et"}
        </button>
        <button onClick={onKapat} style={{
          padding: "9px 14px", borderRadius: KOSE.m, cursor: "pointer",
          border: `1.5px solid ${RENK.cizgi}`, background: "#fff",
          fontSize: YAZI.ikincil, color: RENK.metinIkincil,
        }}>Vazgeç</button>
      </div>
    </div>
  );
}
