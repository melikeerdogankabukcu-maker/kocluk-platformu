import { useMemo } from "react";
import { geriKalanlar, gecikmeSuresi } from "../lib/hatirlatma";
import { RENK, BOSLUK, KOSE, YAZI, SIMGE } from "../lib/tasarim";
import Card from "./Card";
import SectionTitle from "./SectionTitle";
import OgrenciAvatari from "./OgrenciAvatari";

// ── KOÇ: GECİKMESİ OLAN ÖĞRENCİLER (bekleyen işler K.3) ─────────
//
// İstenen şey "koça daha etkili bir geri bildirim"di. Koç tarafında
// bu bir pop-up DEĞİL: koç panele zaten bakmak için giriyor, önünü
// kesmenin anlamı yok. Değerli olan tek bakışta "kim geride"
// görebilmek — tek tek öğrenci açmadan.
//
// ── AYNI GECİKME TANIMI ─────────────────────────────────────────
// Öğrencinin gördüğü hatırlatmayla aynı işlevi kullanıyor
// (lib/hatirlatma.js). İki yerde iki ayrı "gecikmiş" tanımı olsaydı
// koçun gördüğüyle öğrencinin gördüğü ayrışır, konuşurken ikisi
// farklı sayı söylerdi.
//
// ── GECİKMESİ OLMAYAN LİSTEDE YOK ───────────────────────────────
// Bütün öğrencileri listeleyip yanlarına sıfır yazmak, kartı bir
// öğrenci listesine çevirirdi — o zaten panelde var. Burada yalnız
// eyleme konu olanlar duruyor; kimse geride değilse kart hiç
// çıkmıyor.

export default function GeriKalanlar({ ogrenciler = [], gorevler = [], avatarlar = {}, color: c, onOgrenci }) {
  const liste = useMemo(
    () => geriKalanlar(ogrenciler, gorevler),
    [ogrenciler, gorevler]
  );

  if (liste.length === 0) return null;

  return (
    <Card id="bolum-geri-kalanlar">
      <SectionTitle
        simge={SIMGE.bugun}
        title={`Bu hafta geride kalanlar (${liste.length})`}
        color={c.mid}
      />

      <div style={{
        fontSize: YAZI.ikincil, color: RENK.metinIkincil,
        lineHeight: 1.6, marginBottom: BOSLUK.m,
      }}>
        Son tarihi geçmiş işi olan öğrenciler. Öğrencinin kendisi de
        günde bir kez sakin bir hatırlatma görüyor.
      </div>

      <div style={{ display: "grid", gap: BOSLUK.s }}>
        {liste.map(({ ogrenci, gecikmis, enEski }) => (
          <button
            key={ogrenci.id}
            onClick={onOgrenci ? () => onOgrenci(ogrenci) : undefined}
            style={{
              display: "flex", alignItems: "center", gap: BOSLUK.m,
              padding: "10px 12px", borderRadius: KOSE.m,
              background: RENK.yuzey, border: `1px solid ${RENK.cizgi}`,
              textAlign: "left", width: "100%", fontFamily: "inherit",
              cursor: onOgrenci ? "pointer" : "default",
            }}
          >
            <OgrenciAvatari
              ad={ogrenci.full_name}
              simge={avatarlar[ogrenci.id]?.simge}
              uykuda={avatarlar[ogrenci.id]?.uykuda}
              boyut={32} kose={10}
              zemin={c.light} yazi={c.text}
            />
            <span style={{
              flex: 1, minWidth: 0, fontSize: YAZI.govde, fontWeight: 600,
              color: RENK.metin, overflow: "hidden",
              textOverflow: "ellipsis", whiteSpace: "nowrap",
            }}>{ogrenci.full_name}</span>

            {/* En eski gecikme, sayıdan daha çok şey söylüyor: iki
                günlük bir birikme ile üç haftalık sessizlik aynı
                sayıyı verebiliyor. */}
            <span style={{
              fontSize: YAZI.kucuk, color: RENK.metinSoluk, flexShrink: 0,
            }}>{gecikmeSuresi(enEski)}</span>

            <span style={{
              flexShrink: 0, fontSize: YAZI.kucuk, fontWeight: 700,
              color: c.text, background: c.light,
              padding: "3px 9px", borderRadius: KOSE.tam,
            }}>{gecikmis} iş</span>
          </button>
        ))}
      </div>
    </Card>
  );
}
