import { useState, useEffect } from "react";
import { supabase } from "../supabase";
import { avatarSimgesi } from "../lib/avatarlar";
import { seviyeHesapla, avatarDurumu, uykudaMi } from "../lib/gamification";

// Başkalarının avatarları: { id -> { simge, uykuda, asama } }.
//
// ── NEDEN AYRI BİR KANCA ────────────────────────────────────────
// Kişinin KENDİ tercihi `TercihContext`ten geliyor; o bağlam tek bir
// kullanıcı için kurulu (tema da ona bağlı). Koç panelinde ise ONLARCA
// öğrencinin avatarı gerekiyor — her biri için bağlam kurulamaz.
//
// ── CANLI AVATAR (K.4d) ─────────────────────────────────────────
// Artık sabit bir kimlik simgesi değil, öğrencinin SEVİYESİYLE
// büyüyen varlığın o anki aşaması. Seviye XP'den geliyor, XP
// sunucuda hesaplanıyor; onlarca öğrenci için ayrı ayrı sormak
// onlarca tur demekti, `ogrenci_avatarlari` hepsini tek sorguda
// döndürüyor (canli_avatar_migration.sql).
//
// ── ESKİ SİMGEYE DÜŞÜŞ ──────────────────────────────────────────
// Göç çalıştırılmadıysa RPC yok. O durumda eski yol kullanılıyor:
// `kullanici_tercihleri.avatar`. Yeni bir uç, çalışan listeleri
// avatarsız bırakmamalı.
export default function useAvatarlar(idler) {
  const [avatarlar, setAvatarlar] = useState({});

  // Bağımlılık dizinin KENDİSİ değil içeriği: her render'da yeni bir
  // dizi geliyor (students.map(...)), referansa bakılsa sorgu sonsuz
  // tekrarlanırdı.
  const anahtar = (idler ?? []).filter(Boolean).sort().join(",");

  useEffect(() => {
    let iptal = false;
    const liste = anahtar ? anahtar.split(",") : [];
    if (liste.length === 0) return;

    (async () => {
      const { data, error } = await supabase.rpc("ogrenci_avatarlari", { p_idler: liste });
      if (iptal) return;

      if (!error && data) {
        const harita = {};
        data.forEach((r) => {
          const s = seviyeHesapla(r.xp ?? 0);
          const d = avatarDurumu(r.avatar_tur, s.seviye);
          harita[r.student_id] = {
            simge: d.asama.emoji,
            asama: d.asama.ad,
            seviye: s.seviye,
            uykuda: uykudaMi(r.son_hareket),
          };
        });
        setAvatarlar(harita);
        return;
      }

      // Eski yol — göç çalışmadıysa
      console.warn("[Avatarlar] canlı avatar okunamadı, eski simgeye düşülüyor:", error?.message);
      const { data: eski } = await supabase
        .from("kullanici_tercihleri").select("id, avatar").in("id", liste);
      if (iptal) return;
      const harita = {};
      (eski ?? []).forEach((t) => {
        const simge = avatarSimgesi(t.avatar);
        if (simge) harita[t.id] = { simge, uykuda: false };
      });
      setAvatarlar(harita);
    })();

    return () => { iptal = true; };
  }, [anahtar]);

  return avatarlar;
}
