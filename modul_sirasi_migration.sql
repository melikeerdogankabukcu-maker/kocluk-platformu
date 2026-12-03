-- ============================================================
-- Migration: panel modüllerinin sırası (kullanıcı tercihi)
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── NEDEN MEVCUT TABLOYA SÜTUN ──────────────────────────────
-- kullanici_tercihleri zaten "bu kullanıcının paneli nasıl görünsün"
-- sorusunun yeri (tema, avatar). Ayrı bir tablo kurmak her panel
-- açılışında ikinci bir sorgu demek olurdu; o satır zaten okunuyor.
-- Okuma politikası da hazır ve doğru: tercihi kişinin kendisi yazıyor.
--
-- ── NEDEN JSONB DİZİ, MODÜL BAŞINA SATIR DEĞİL ──────────────
-- Sıra bir LİSTE; anlamı ancak bütünüyle var. Modül başına bir satır
-- tutulsaydı tek bir "yukarı taşı" birden fazla satırı güncellemek
-- olurdu ve araya düşen bir hata yarım yazılmış, bozuk bir sıra
-- bırakırdı. Tek sütun tek yazma: ya hepsi ya hiçbiri.
--
-- ── NE SAKLAMIYOR ───────────────────────────────────────────
-- Yalnız modül kimlikleri ("ozet", "takvim"); kişisel veri değil.
--
-- Kimliklerin geçerliliği SUNUCUDA DOĞRULANMIYOR ve bu bilinçli:
-- modül tanımı istemcide (src/lib/moduller.js) ve her sürümle
-- değişiyor. Sunucuya bir liste yazmak, o listeyi iki yerde birden
-- güncellemeyi unutma riski demek olurdu — ve unutulduğu gün
-- kullanıcı sıralamasını kaydedemezdi. Tanınmayan kimlik panelde
-- sessizce yok sayılıyor (modulleriSirala), yani kötü bir değerin
-- yapabileceği en kötü şey kendi sırasını kaybetmek.

ALTER TABLE kullanici_tercihleri
  ADD COLUMN IF NOT EXISTS modul_sirasi JSONB;

-- Dizi olmayan değer panelin sırasını bozar. İstemci de kontrol
-- ediyor ama son söz burada: istemciye güvenmek, istemciyi atlayan
-- her isteğe güvenmek demek.
--
-- Üst sınır da aynı kısıtta. Panelde bugün 11 modül var; 100 bol bir
-- pay. Sınırsız bir JSONB sütunu, depoyu şişirmenin bedava yoluydu —
-- bu projede kota krizi bir kez yaşandı, ikincisini davet etmeyelim.
--
-- ── NEDEN TEK KISIT VE NEDEN CASE ───────────────────────────
-- İlk hâli iki ayrı kısıttı: biri diziliği, diğeri uzunluğu kontrol
-- ediyordu. Göç ÇALIŞMADI:
--
--   ERROR 22023: cannot get array length of a non-array
--
-- Sebep, PostgreSQL'in kısıtları (ve bir AND zincirinin parçalarını)
-- HANGİ SIRADA değerlendireceğini garanti etmemesi. Uzunluk kısıtı,
-- dizilik kısıtının geçtiğini varsayamıyor: bir nesne verildiğinde
-- `jsonb_array_length` false dönmüyor, HATA ATIYOR — ve atılan hata
-- kısıt ihlali değil, sorgunun tamamının çökmesi oluyor.
--
-- Aynı sebeple `jsonb_typeof(...) = 'array' AND jsonb_array_length(...)`
-- yazmak da yetmiyor: AND de kısa devre garantisi vermiyor. CASE veriyor
-- — dalları sırayla değerlendirmesi belgelenmiş. O yüzden iki kontrol
-- tek kısıtta ve tehlikeli çağrı CASE'in THEN dalında.
ALTER TABLE kullanici_tercihleri DROP CONSTRAINT IF EXISTS modul_sirasi_dizi;
ALTER TABLE kullanici_tercihleri DROP CONSTRAINT IF EXISTS modul_sirasi_boyut;
ALTER TABLE kullanici_tercihleri DROP CONSTRAINT IF EXISTS modul_sirasi_gecerli;
ALTER TABLE kullanici_tercihleri ADD CONSTRAINT modul_sirasi_gecerli
  CHECK (
    modul_sirasi IS NULL OR
    CASE WHEN jsonb_typeof(modul_sirasi) = 'array'
         THEN jsonb_array_length(modul_sirasi) <= 100
              AND pg_column_size(modul_sirasi) <= 4096
         ELSE false
    END
  );

-- Eleman TÜRÜ burada zorlanamıyor: CHECK içinde alt sorgu
-- (jsonb_array_elements) kullanılamıyor. Gerek de yok — dizideki bir
-- sayı ya da nesne istemcide anahtar olarak hiçbir modüle denk
-- gelmiyor ve yok sayılıyor.

-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- ------------------------------------------------------------
-- SQL Editor sorguları TABLO SAHİBİ olarak çalışır ve sahibe RLS
-- UYGULANMAZ; `SET LOCAL ROLE authenticated` olmadan politikalar hiç
-- devreye girmez (bkz. kullanici_tercihleri_migration.sql, aynı tuzak
-- orada bir kez yaşandı).
--
-- RAISE NOTICE çıktısı SQL Editor'de GÖRÜNMÜYOR; sonuç geçici bir
-- tabloya yazılıp en sonda SATIR olarak dönüyor. Hatasız bitmek tek
-- başına yeterli değil: çift bulunamazsa blok sessizce atlar ve o da
-- hatasız görünür.
DROP TABLE IF EXISTS _sinama_sonucu;
CREATE TEMP TABLE _sinama_sonucu (sonuc TEXT);

DO $test$
DECLARE
  koc UUID; ogr UUID; red BOOLEAN; okunan JSONB; gecen INTEGER := 0;
BEGIN
  SELECT teacher_id, student_id INTO koc, ogr
    FROM teacher_students WHERE durum = 'onaylandi' LIMIT 1;
  IF ogr IS NULL THEN
    INSERT INTO _sinama_sonucu VALUES
      ('ATLANDI - onayli koc-ogrenci cifti yok, davranis sinanamadi');
    RETURN;
  END IF;

  SET LOCAL ROLE authenticated;

  -- a) öğrenci kendi sırasını yazabilir
  PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);
  INSERT INTO kullanici_tercihleri (id, modul_sirasi)
    VALUES (ogr, '["takvim","plan","ozet"]'::jsonb)
    ON CONFLICT (id) DO UPDATE SET modul_sirasi = '["takvim","plan","ozet"]'::jsonb;
  gecen := gecen + 1;

  -- b) yazdığı sıra geri okunuyor (sütun gerçekten kalıcı)
  SELECT modul_sirasi INTO okunan FROM kullanici_tercihleri WHERE id = ogr;
  IF okunan IS NULL OR jsonb_array_length(okunan) <> 3 THEN
    RAISE EXCEPTION 'SINAMA b: yazilan sira geri okunamadi (%)', okunan;
  END IF;
  gecen := gecen + 1;

  -- c) dizi olmayan değer REDDEDİLİYOR — ve HATA ATMADAN reddediliyor.
  --    Bu sınama göçün ilk hâlini yakaladı: kısıt "kabul etmiyor" ama
  --    22023 ile sorguyu çökertiyordu, yani kısıt ihlali değil arıza
  --    üretiyordu. Beklenen tür check_violation; 22023 buraya
  --    düşmediği için blok hatayla duruyor ve sorun görünür oluyor.
  red := false;
  BEGIN
    UPDATE kullanici_tercihleri SET modul_sirasi = '{"a":1}'::jsonb WHERE id = ogr;
  EXCEPTION WHEN check_violation THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA c: dizi olmayan modul_sirasi kabul edildi'; END IF;
  gecen := gecen + 1;

  -- d) fazla uzun dizi REDDEDİLİYOR. Aynı kısıtın ikinci yarısı:
  --    tür kontrolü geçtikten sonra uzunluk gerçekten bakılıyor mu?
  red := false;
  BEGIN
    UPDATE kullanici_tercihleri
       SET modul_sirasi = (SELECT jsonb_agg(i::text) FROM generate_series(1, 101) i)
     WHERE id = ogr;
  EXCEPTION WHEN check_violation THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA d: 101 ogeli modul_sirasi kabul edildi'; END IF;
  gecen := gecen + 1;

  -- e) öğrenci KOÇUN sırasını yazamaz — panel sırası kişinin kendi
  --    kararı, koç da öğrencinin panelini yeniden dizemez.
  red := false;
  BEGIN
    INSERT INTO kullanici_tercihleri (id, modul_sirasi) VALUES (koc, '["ozet"]'::jsonb);
  EXCEPTION WHEN insufficient_privilege THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA e: ogrenci kocun modul sirasini yazabildi'; END IF;
  gecen := gecen + 1;

  -- f) koç öğrencinin sırasını DEĞİŞTİREMEZ. Yazma politikası yalnız
  --    kişinin kendisine açık; koçun UPDATE'i hiç satır bulamıyor.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  red := false;
  BEGIN
    UPDATE kullanici_tercihleri SET modul_sirasi = '["ozet"]'::jsonb WHERE id = ogr;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA f: koc ogrencinin modul sirasini degistirebildi'; END IF;
  gecen := gecen + 1;

  -- Temizlik rol geri alındıktan SONRA: silmeyi de RLS engelliyor.
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  DELETE FROM kullanici_tercihleri WHERE id IN (ogr, koc);

  INSERT INTO _sinama_sonucu VALUES (format('GECTI - %s davranis sinamasi', gecen));
END $test$;

-- Migration'ın sonucu: bu satır SQL Editor'de görünür.
SELECT sonuc AS "modul_sirasi" FROM _sinama_sonucu;
