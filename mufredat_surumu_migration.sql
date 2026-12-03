-- ============================================================
-- Migration: müfredat sürümü (exam_topics)
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── NEDEN ───────────────────────────────────────────────────
-- Türkiye Yüzyılı Maarif Modeli kademeli uygulanıyor. Liselerde
-- 2026-2027'de 9, 10 ve 11. sınıflar yeni programla okuyor; yani yeni
-- müfredatla okuyan bir öğrenci YKS'ye İLK KEZ 2028'de giriyor. Aynısı
-- LGS'de de geçerli: 8. sınıfa yeni program 2027-2028'de geliyor.
--
-- Bugün tabloda duran 315 konu eski programın konuları. Üzerine yeni
-- müfredat yazılamaz: 2027'ye girecek öğrenciler eski programı
-- bitiriyor ve geçiş yılında iki müfredat AYNI ANDA geçerli oluyor.
-- Bu yüzden konu bir sürüme bağlanıyor.
--
-- ── SÜRÜM ÖĞRENCİYE BAĞLI DEĞİL ─────────────────────────────
-- Sürüm gömülü bir platform boyutu; öğrenci kaydında tutulmuyor.
-- Öğrenci başına tutulsaydı her öğrenci kaydına bir alan, her konu
-- seçen ekrana da o alanı okuma yükü gelirdi. Hangi sürümün etkin
-- olduğunu istemci söylüyor (src/lib/mufredat.js).
--
-- ── NEDEN SINIF SÜTUNU DA GEREKİYOR ─────────────────────────
-- Yeni program temaları SINIFLAR BOYUNCA TEKRARLIYOR: fizikte "Kuvvet
-- ve Hareket" 9, 10, 11 ve 12'de de var; kimyada üç tema dört sınıfta
-- da aynı. Yani (sürüm, sınav, ders, konu) dörtlüsü yeni müfredatta
-- bir satırı tanımlamıyor, sınıf da gerekiyor.
--
-- `sinif = 0` "belirtilmemiş" demek ve 2027 satırlarının tamamı öyle:
-- eski program konu listesi sınıf seviyesi taşımıyor. NULL
-- kullanılmadı çünkü PostgreSQL'de NULL'lar birbirinden FARKLI sayılır
-- ve tekillik kısıtı kopya satırları engellemezdi — göçün tekrar
-- çalıştırılabilirliği buna bağlı.
--
-- ── BU GÖÇ YENİ MÜFREDAT KONUSU EKLEMİYOR ───────────────────
-- Yeni programın konu listesi henüz YOK. MEB programı konuları "tema"
-- denen 82 geniş başlık altında topluyor, TYT/AYT ayrımı yapmıyor ve
-- Geometri'yi ayrı ders olarak tutmuyor (bkz. YENI_MUFREDAT.md).
-- Tahminle bir 2028 listesi yazmak, konu analizini uydurma başlıklar
-- üzerine kurmak olurdu. Şema hazır; içerik ÖSYM kılavuzu ya da elle
-- eşleme ile gelecek.
--
-- Bu göçün eklediği tek veri, 2027 müfredatında EKSİK olan 7 kazanım
-- (aşağıda).

-- ── 1. SÜRÜM VE SINIF SÜTUNLARI ─────────────────────────────
ALTER TABLE exam_topics
  ADD COLUMN IF NOT EXISTS mufredat TEXT     NOT NULL DEFAULT '2027',
  ADD COLUMN IF NOT EXISTS sinif    SMALLINT NOT NULL DEFAULT 0;

-- Dört haneli yıl. Serbest metin bırakılsaydı "2027", "2027 ", "27"
-- aynı müfredatın üç ayrı sürümü olurdu ve hiçbiri eşleşmezdi.
ALTER TABLE exam_topics DROP CONSTRAINT IF EXISTS exam_topics_mufredat_bicim;
ALTER TABLE exam_topics ADD CONSTRAINT exam_topics_mufredat_bicim
  CHECK (mufredat ~ '^[0-9]{4}$');

-- 0 = belirtilmemiş, 5-12 = sınıf seviyesi.
ALTER TABLE exam_topics DROP CONSTRAINT IF EXISTS exam_topics_sinif_araligi;
ALTER TABLE exam_topics ADD CONSTRAINT exam_topics_sinif_araligi
  CHECK (sinif = 0 OR sinif BETWEEN 5 AND 12);

-- ── 2. TEKİLLİK KISITI SÜRÜMÜ KAPSASIN ──────────────────────
-- Eskisi UNIQUE (exam_type, subject, topic) idi; iki müfredatta aynı
-- adı taşıyan konu (ör. "Kuvvet ve Hareket") reddedilirdi.
--
-- Kısıt adı CREATE TABLE'daki UNIQUE'ten otomatik gelmişti; adı
-- değişmiş olabileceği için sütunlarından bulunup düşürülüyor.
--
-- ── SÜTUN ADLARI METNE ÇEVRİLİYOR ───────────────────────────
-- İlk hâli sütun adlarını dizi olarak karşılaştırıyordu:
--
--   array_agg(a.attname ...) = ARRAY['exam_type','subject','topic']
--
-- Göç ÇALIŞMADI. Sebep: `pg_attribute.attname` `name` türünde, yani
-- soldaki `name[]`, sağdaki `text[]` oluyor. PostgreSQL `name` → `text`
-- için örtük dönüşüme izin veriyor ama DİZİ türleri arasında
-- vermiyor, dolayısıyla eşitlik operatörü hiç bulunamıyor.
--
-- Virgülle birleştirilmiş tek metin bu sorunu tamamen atlıyor:
-- `attname::text` açık dönüşüm, karşılaştırma da metin ile metin.
DO $$
DECLARE k TEXT;
BEGIN
  FOR k IN
    SELECT c.conname FROM pg_constraint c
    WHERE c.conrelid = 'public.exam_topics'::regclass
      AND c.contype = 'u'
      AND c.conname <> 'exam_topics_surum_tekil'
      AND (SELECT string_agg(a.attname::text, ',' ORDER BY a.attname::text)
             FROM unnest(c.conkey) ck
             JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ck)
          = 'exam_type,subject,topic'
  LOOP
    EXECUTE format('ALTER TABLE exam_topics DROP CONSTRAINT %I', k);
  END LOOP;
END $$;

ALTER TABLE exam_topics DROP CONSTRAINT IF EXISTS exam_topics_surum_tekil;
ALTER TABLE exam_topics ADD CONSTRAINT exam_topics_surum_tekil
  UNIQUE (mufredat, exam_type, subject, topic, sinif);

-- Konu listesi her zaman (sürüm, sınav, ders) ile okunuyor.
DROP INDEX IF EXISTS idx_exam_topics_lookup;
CREATE INDEX IF NOT EXISTS idx_exam_topics_lookup
  ON exam_topics (mufredat, exam_type, subject, sira);

-- ── 3. 2027 MÜFREDATINDA EKSİK OLAN 7 KAZANIM ───────────────
-- Hazır çalışma programlarının içe aktarılmasında çıktı: dosyalarda
-- geçen 9 konu maddesinin exam_topics'te karşılığı yoktu. Dokuzu yedi
-- kazanıma düşüyor (vektörler ve konikler ikişer maddede geçiyor).
--
-- Yakın bir kazanıma bağlanmadılar, çünkü konu analizini kirletirdi:
-- öğrenci "Konikler" çalışırken "Çemberin Analitiği" ilerlemesi
-- artardı ve o ilerleme yanlış olurdu.
--
-- sahip_id: gömülü müfredat NULL olmalı. Sütunun DEFAULT'u auth.uid()
-- (bkz. ikinci_koc_migration.sql) olduğu için AÇIKÇA NULL yazılıyor;
-- yazılmasaydı satırlar göçü çalıştıran kişinin özel konuları olurdu
-- ve kurum izolasyonu yüzünden kimse göremezdi.
INSERT INTO exam_topics (mufredat, exam_type, subject, topic, sira, aktif, sahip_id, sinif)
VALUES
  ('2027', 'AYT', 'Biyoloji',  'Biyoteknoloji ve Genetik Mühendisliği', 90, true, NULL, 0),
  ('2027', 'AYT', 'Biyoloji',  'Evrim',                                 91, true, NULL, 0),
  ('2027', 'AYT', 'Geometri',  'Vektörler',                             90, true, NULL, 0),
  ('2027', 'AYT', 'Geometri',  'Konikler',                              91, true, NULL, 0),
  ('2027', 'AYT', 'Geometri',  'Karmaşık Sayıların Geometrik Yorumu',   92, true, NULL, 0),
  ('2027', 'AYT', 'Matematik', 'Matrisler ve Determinantlar',           90, true, NULL, 0),
  ('2027', 'AYT', 'Matematik', 'Analitik Geometri',                     91, true, NULL, 0)
ON CONFLICT (mufredat, exam_type, subject, topic, sinif) DO NOTHING;

-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- ------------------------------------------------------------
-- SQL Editor sorguları TABLO SAHİBİ olarak çalışır ve sahibe RLS
-- UYGULANMAZ. Buradaki sınamalar RLS değil ŞEMA sınaması olduğu için
-- rol değiştirmiyor; amaç kısıtların gerçekten işlediğini görmek.
--
-- RAISE NOTICE çıktısı SQL Editor'de görünmüyor; sonuç geçici bir
-- tabloya yazılıp en sonda SATIR olarak dönüyor.
DROP TABLE IF EXISTS _sinama_sonucu;
CREATE TEMP TABLE _sinama_sonucu (sonuc TEXT);

DO $test$
DECLARE red BOOLEAN; n INT; gecen INT := 0;
BEGIN
  -- a) eski satırların tamamı 2027'ye ve sinif = 0'a düştü
  SELECT count(*) INTO n FROM exam_topics WHERE mufredat <> '2027' OR sinif <> 0;
  IF n > 0 THEN RAISE EXCEPTION 'SINAMA a: % satir 2027/0 disinda', n; END IF;
  gecen := gecen + 1;

  -- b) İKİ MÜFREDATTA AYNI ADLI KONU artık kabul ediliyor. Eski
  --    tekillik kısıtı düşmediyse bu satır reddedilirdi.
  INSERT INTO exam_topics (mufredat, exam_type, subject, topic, sira, sahip_id, sinif)
  VALUES ('2028', 'AYT', 'Fizik', 'Optik', 1, NULL, 11);
  gecen := gecen + 1;

  -- c) AYNI müfredatta aynı konu hâlâ reddediliyor
  red := false;
  BEGIN
    INSERT INTO exam_topics (mufredat, exam_type, subject, topic, sira, sahip_id, sinif)
    VALUES ('2028', 'AYT', 'Fizik', 'Optik', 2, NULL, 11);
  EXCEPTION WHEN unique_violation THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA c: ayni surumde kopya konu kabul edildi'; END IF;
  gecen := gecen + 1;

  -- d) aynı tema BAŞKA SINIFTA ayrı satır olabiliyor (yeni müfredat
  --    temaları sınıflar boyunca tekrarlıyor)
  INSERT INTO exam_topics (mufredat, exam_type, subject, topic, sira, sahip_id, sinif)
  VALUES ('2028', 'AYT', 'Fizik', 'Optik', 1, NULL, 12);
  gecen := gecen + 1;

  -- e) biçimsiz sürüm reddediliyor
  red := false;
  BEGIN
    INSERT INTO exam_topics (mufredat, exam_type, subject, topic, sira, sahip_id)
    VALUES ('27', 'AYT', 'Fizik', 'Deneme', 1, NULL);
  EXCEPTION WHEN check_violation THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA e: bicimsiz mufredat kabul edildi'; END IF;
  gecen := gecen + 1;

  -- f) geçersiz sınıf reddediliyor
  red := false;
  BEGIN
    INSERT INTO exam_topics (mufredat, exam_type, subject, topic, sira, sahip_id, sinif)
    VALUES ('2028', 'AYT', 'Fizik', 'Deneme', 1, NULL, 3);
  EXCEPTION WHEN check_violation THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA f: gecersiz sinif kabul edildi'; END IF;
  gecen := gecen + 1;

  -- g) eklenen 7 kazanım yerinde.
  --
  -- ── NEDEN DERS VE SINAV DA SORULUYOR ──────────────────────────
  -- İlk hâli yalnız `topic IN (...)` ile sayıyordu ve göç 12 bulup
  -- düştü. Sebep kısıtlar değil sınamanın kendisiydi: bu adların
  -- altısı BAŞKA derslerde zaten var — AYT Fizik/Vektörler, AYT
  -- Matematik/Vektörler ve TYT, AYT, KPSS, DGS Geometri'de
  -- "Analitik Geometri". Konu adı tek başına bir satırı
  -- tanımlamıyor; tanımlayan üçlü (sınav, ders, konu).
  --
  -- Aynı sebeple sayım artık eklenen satırların ÜÇLÜSÜNÜ arıyor,
  -- yani tabloya başka ne eklenirse eklensin sonuç değişmiyor.
  SELECT count(*) INTO n
    FROM (VALUES
      ('AYT', 'Biyoloji',  'Biyoteknoloji ve Genetik Mühendisliği'),
      ('AYT', 'Biyoloji',  'Evrim'),
      ('AYT', 'Geometri',  'Vektörler'),
      ('AYT', 'Geometri',  'Konikler'),
      ('AYT', 'Geometri',  'Karmaşık Sayıların Geometrik Yorumu'),
      ('AYT', 'Matematik', 'Matrisler ve Determinantlar'),
      ('AYT', 'Matematik', 'Analitik Geometri')
    ) AS v(tur, ders, konu)
    JOIN exam_topics e
      ON e.mufredat = '2027' AND e.exam_type = v.tur
     AND e.subject = v.ders  AND e.topic = v.konu;
  IF n <> 7 THEN
    RAISE EXCEPTION 'SINAMA g: eklenen 7 kazanimdan % tanesi bulundu', n;
  END IF;
  gecen := gecen + 1;

  -- Sınama satırları temizleniyor; kalıcı veri değiller.
  DELETE FROM exam_topics WHERE mufredat = '2028';

  INSERT INTO _sinama_sonucu VALUES (format('GECTI - %s sema sinamasi', gecen));
END $test$;

-- Migration'ın sonucu: bu satır SQL Editor'de görünür.
SELECT (SELECT sonuc FROM _sinama_sonucu)              AS "sinama",
       (SELECT count(*) FROM exam_topics
         WHERE mufredat = '2027')                      AS "2027 konu sayisi",
       (SELECT count(*) FROM exam_topics
         WHERE mufredat <> '2027')                     AS "diger surumler";
