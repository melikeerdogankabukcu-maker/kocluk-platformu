-- ============================================================
-- KURUM TÜRÜ DÜZELTMESİ — tek satırlık veri düzeltmesi
--
-- ── NE OLDU ─────────────────────────────────────────────────────
-- Kurumlar bir kerelik bir blokla açılmıştı (kurum_migration.sql) ve
-- tür elle girilmiş. "melike erdoğan kabukcu" kurumu `okul` olarak
-- kayıtlı ama adı bir kişi adı: tek kişilik bir koçluk, okul değil.
--
-- Sonucu üst barda görünüyordu. Yeni iki satırlı barda
--   okul     → kurumun TAM ADI
--   bireysel → "Koç-" + kısa ad
-- olduğu için bu satır öğrenciye "melike erdoğan kabukcu" diye
-- görünmeye devam ediyordu — düzeltilmek istenen şeyin ta kendisi.
--
-- ── NEDEN RİSKSİZ ───────────────────────────────────────────────
-- kurumlar.tur başka hiçbir yerde okunmuyor; yetki, içerik paylaşımı
-- ve üyelik tamamen users.kurum_id ve kurum_rolu üzerinden işliyor.
-- Bu satır yalnızca üst barın ikinci satırını belirliyor.
--
-- "yek" kaydına DOKUNULMUYOR: sahibinin deneme kaydı, kalması istendi.
-- "faraday kurs" gerçekten okul, olduğu gibi duruyor.
--
-- Tekrar çalıştırılabilir: ikinci çalıştırmada eşleşen satır kalmaz.
--
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- ============================================================

UPDATE kurumlar
   SET tur     = 'bireysel',
       -- Baş harfler: "melike erdoğan kabukcu" → MEK.
       -- Zaten doluysa ona dokunulmuyor (kurum kendi kısaltmasını
       -- yazmış olabilir).
       kisa_ad = COALESCE(kisa_ad, public.bas_harfler(ad))
 WHERE tur = 'okul'
   AND lower(btrim(ad)) = 'melike erdoğan kabukcu';

-- ------------------------------------------------------------
-- DOĞRULAMA — barda ne görüneceği
-- ------------------------------------------------------------
SELECT kr.tur AS "tur", kr.ad AS "kurum", kr.kisa_ad AS "kisa_ad",
       CASE WHEN kr.tur = 'okul' THEN kr.ad
            ELSE 'Koç-' || COALESCE(kr.kisa_ad, '?') END AS "barda_gorunecek"
  FROM kurumlar kr
 ORDER BY kr.tur, kr.ad;
