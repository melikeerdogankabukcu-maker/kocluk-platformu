-- ============================================================
-- Migration: hazır programlara sınıf ve sınav etiketi (L.2)
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── NEDEN ───────────────────────────────────────────────────
-- Koç, program kütüphanesindeki HER programı her öğrenciye
-- atayabiliyordu: 7. sınıf öğrencisine "Yoğun Atılım" (TYT fizik),
-- 12. sınıf öğrencisine "9. Sınıf Çizelgesi". Programlarda düzey
-- bilgisi hiç yoktu, yalnız `kod` adında geçiyordu.
--
-- ── İKİ AYRI ALAN, ÇÜNKÜ SINIF DAHA DAR ─────────────────────
-- `sinavlar` tek başına yetmiyor: "cizelge-9-sinif" programının
-- sınavı da TYT+AYT, "yogun"unki de. Ama 12. sınıf öğrencisine
-- 9. sınıf çizelgesi atanmamalı. Ayrımı yapan `siniflar`.
--
-- İkisi de NULL olabilir ve NULL **kısıtsız** demek:
--   • Koçun kendi yazdığı programlar etiketsiz kalıyor ve geriye
--     dönük gizlenmiyorlar. Koçun kendi programını kime atayacağını
--     bu göç bilemez.
--   • "yogun" ve "dengeli" sınıf kısıtı taşımıyor (9'dan mezuna
--     kadar herkese uygun), yalnız sınav kısıtı taşıyor.
--
-- ── ENGELLEME DEĞİL, SÜZME ──────────────────────────────────
-- Arayüz uygun olmayanı listeden çıkarıyor ama "tümünü göster" ile
-- geri getirilebiliyor (uyumsuzluğu yazılı olarak). Sınıf atlayan ya
-- da kurum programı izleyen öğrencinin yolunu kesmek bu işin amacı
-- değil; koçun önünü sadeleştirmek.
-- ============================================================

-- ── 1. ALANLAR ──────────────────────────────────────────────
ALTER TABLE study_programs
  ADD COLUMN IF NOT EXISTS sinavlar TEXT[],
  ADD COLUMN IF NOT EXISTS siniflar TEXT[];

COMMENT ON COLUMN study_programs.sinavlar IS
  'Programın hizmet ettiği müfredat türleri (TYT, AYT, LGS, 7. Sınıf, '
  'KPSS, DGS). NULL = kısıtsız.';
COMMENT ON COLUMN study_programs.siniflar IS
  'Programın hizmet ettiği sınıflar (5-12, Mezun). NULL = kısıtsız. '
  'Sınav etiketinden DAHA DAR bir ölçüt: 9. sınıf çizelgesinin sınavı '
  'da TYT+AYT ama 12. sınıfa atanmamalı.';

-- Geçerli değerler. Arayüzdeki ve ogrenci_duzeyi_migration'daki
-- listelerin aynısı; üçü birbirinden ayrı düşmesin.
-- Mevcut satırlara bakılarak ekleniyor (bkz. ogrenci_duzeyi_migration:
-- ADD CONSTRAINT tabloyu doğruluyor ve tek bir uyumsuz satır göçün
-- tamamını düşürürdü).
DROP TABLE IF EXISTS _program_kural_notu;
CREATE TEMP TABLE _program_kural_notu (not_metni TEXT);

DO $kural$
DECLARE n INT;
BEGIN
  ALTER TABLE study_programs DROP CONSTRAINT IF EXISTS study_programs_duzey_gecerli;

  SELECT count(*) INTO n FROM study_programs
   WHERE (sinavlar IS NOT NULL AND NOT (sinavlar <@ ARRAY['TYT','AYT','LGS','7. Sınıf','KPSS','DGS']::TEXT[]))
      OR (siniflar IS NOT NULL AND NOT (siniflar <@ ARRAY['5','6','7','8','9','10','11','12','Mezun']::TEXT[]));

  EXECUTE format(
    'ALTER TABLE study_programs ADD CONSTRAINT study_programs_duzey_gecerli CHECK ('
    '(sinavlar IS NULL OR sinavlar <@ ARRAY[''TYT'',''AYT'',''LGS'',''7. Sınıf'',''KPSS'',''DGS'']::TEXT[]) AND '
    '(siniflar IS NULL OR siniflar <@ ARRAY[''5'',''6'',''7'',''8'',''9'',''10'',''11'',''12'',''Mezun'']::TEXT[])) %s',
    CASE WHEN n > 0 THEN 'NOT VALID' ELSE '' END);

  INSERT INTO _program_kural_notu VALUES (
    CASE WHEN n = 0 THEN 'kural tam dogrulanmis eklendi'
         ELSE format('NOT VALID eklendi - %s satirda listede olmayan deger', n) END);
END $kural$;

-- ── 2. BİLİNEN PROGRAMLARIN ETİKETİ ─────────────────────────
-- Yalnız `hazir = true` olanlar; koçun kendi programına dokunulmuyor.
-- Kodlar `cizelge_programlari_migration.sql`, `lgs_yillik_program_migration.sql`
-- ve `src/lib/studyPrograms.js`'ten.
--
-- Düzeyi kodun adından DEĞİL, elle eşleştirilmiş bir listeden
-- okunuyor: ada bakarak çıkarım yapmak ("tyt geçiyorsa TYT") yeni
-- bir program eklendiğinde sessizce yanlış etiketler.
WITH duzeyler(kod, sinavlar, siniflar) AS (
  VALUES
    -- Ortaokul
    ('cizelge-7-sinif',      ARRAY['7. Sınıf'],   ARRAY['7']),
    ('cizelge-lgs-8',        ARRAY['LGS'],        ARRAY['8']),
    ('lgs_yillik',           ARRAY['LGS'],        ARRAY['8']),
    -- Lise, sınıfa bağlı
    ('cizelge-9-sinif',      ARRAY['TYT','AYT'],  ARRAY['9']),
    ('cizelge-10-sinif',     ARRAY['TYT','AYT'],  ARRAY['10']),
    ('cizelge-11-sayisal',   ARRAY['TYT','AYT'],  ARRAY['11']),
    ('cizelge-11-ea',        ARRAY['TYT','AYT'],  ARRAY['11']),
    -- Ders çizelgeleri: sınıftan bağımsız, sınava bağlı
    ('cizelge-tarih-tyt',    ARRAY['TYT'],        NULL::TEXT[]),
    ('cizelge-tarih-ayt',    ARRAY['AYT'],        NULL::TEXT[]),
    ('cizelge-cografya-tyt', ARRAY['TYT'],        NULL::TEXT[]),
    ('cizelge-cografya-ayt', ARRAY['AYT'],        NULL::TEXT[]),
    -- Genel YKS programları: 9'dan mezuna kadar
    ('yogun',                ARRAY['TYT','AYT'],  NULL::TEXT[]),
    ('dengeli',              ARRAY['TYT','AYT'],  NULL::TEXT[])
)
UPDATE study_programs sp
   SET sinavlar = d.sinavlar,
       siniflar = d.siniflar,
       updated_at = now()
  FROM duzeyler d
 WHERE sp.kod = d.kod AND sp.hazir;


-- ------------------------------------------------------------
-- DOĞRULAMA
-- Satır yazmıyor, yalnız okuyor: etiketlenecek program eksik mi,
-- fazla mı kalmış?
-- ------------------------------------------------------------
DROP TABLE IF EXISTS _program_duzeyi_sonucu;
CREATE TEMP TABLE _program_duzeyi_sonucu (sonuc TEXT);

DO $test$
DECLARE
  n_hazir INT; n_etiketli INT; n_eksik INT; eksikler TEXT;
BEGIN
  SELECT count(*) INTO n_hazir    FROM study_programs WHERE hazir;
  SELECT count(*) INTO n_etiketli FROM study_programs
   WHERE hazir AND (sinavlar IS NOT NULL OR siniflar IS NOT NULL);

  -- Etiketsiz kalan hazır programlar. Bu bir HATA DEĞİL (yeni bir
  -- hazır program eklenmiş olabilir) ama koç onu herkese atayabilir,
  -- o yüzden adı sonuçta yazıyor.
  SELECT count(*), string_agg(kod, ', ' ORDER BY kod)
    INTO n_eksik, eksikler
    FROM study_programs
   WHERE hazir AND sinavlar IS NULL AND siniflar IS NULL;

  -- 7. sınıf programı 8. sınıfa uygun GÖRÜNMEMELİ: etiketlerin
  -- gerçekten ayrıştığını burada bir kez kontrol ediyoruz.
  IF EXISTS (
    SELECT 1 FROM study_programs
     WHERE kod = 'cizelge-7-sinif' AND hazir
       AND (siniflar IS NULL OR NOT ('7' = ANY(siniflar)) OR '8' = ANY(siniflar))
  ) THEN
    RAISE EXCEPTION 'SINAMA: 7. sinif programinin sinif etiketi yanlis';
  END IF;

  INSERT INTO _program_duzeyi_sonucu VALUES (format(
    '%s hazir programdan %s etiketlendi%s',
    n_hazir, n_etiketli,
    CASE WHEN n_eksik > 0 THEN format(' · ETIKETSIZ (%s): %s', n_eksik, eksikler)
         ELSE ' · etiketsiz kalan yok' END));
END $test$;

SELECT (SELECT sonuc     FROM _program_duzeyi_sonucu LIMIT 1) AS "programlar",
       (SELECT not_metni FROM _program_kural_notu    LIMIT 1) AS "kural";
