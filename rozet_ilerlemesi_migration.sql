-- ============================================================
-- Migration: rozet koşulları tek kaynağa (BEKLEYEN_ISLER.md K.4a)
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── SORUN ───────────────────────────────────────────────────
-- Rozet koşulları `rozetleri_guncelle` içinde ELLE YAZILMIŞ 25 IF
-- satırıydı ve arayüz onları hiç bilmiyordu. Sonuç: `Rozetler`
-- kartı kazanılmamış rozetleri soluk gösteriyor ama "ne kadar
-- kaldı" diyemiyordu. İstenen "bu rozet için şunları tamamla"
-- cümlesi bu yüzden yazılamıyordu.
--
-- Koşulları arayüze KOPYALAMAK en kolay yoldu ve en kötüsü olurdu:
-- iki liste zamanla ayrışır, öğrenci "1 görev kaldı" görür ama
-- rozet gelmez. Aynı tuzağa müfredat eşleştirmede düşülmüştü, o
-- yüzden iki içe aktarıcı eşleştirmeyi paylaşıyor.
--
-- ── ÇÖZÜM: ÜÇ PARÇA ─────────────────────────────────────────
--   rozet_kurallari   tablo — (kod, ölçüt, eşik). TEK kaynak.
--   rozet_olcumleri   öğrencinin bütün sayımları, tek sorguda.
--   rozet_ilerlemesi  ikisini birleştirip arayüze veriyor.
--
-- `rozetleri_guncelle` artık IF merdiveni yerine AYNI tablodan
-- okuyor. Eşik değiştirmek tek satır UPDATE; kod değişmiyor,
-- arayüz kendiliğinden doğru sayıyı gösteriyor.
--
-- ── SAYILAMAYANLAR TABLODA DEĞİL ────────────────────────────
-- net_artis, net_artis_10, hafta_tamam, hafta_4, program_tamam:
-- bunlar bir sayacın eşiği değil, bir durumun gerçekleşmesi
-- ("önceki denemeye göre arttı"). "3 tane daha" cümlesi zaten
-- kurulamaz. Kendi mantıklarıyla `rozetleri_guncelle` içinde
-- kalıyorlar.
-- ============================================================

-- ── 1. KURALLAR ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS rozet_kurallari (
  kod   TEXT    PRIMARY KEY,
  olcut TEXT    NOT NULL,
  esik  NUMERIC NOT NULL,
  ad    TEXT    NOT NULL,
  sira  INT     NOT NULL DEFAULT 0
);

ALTER TABLE rozet_kurallari DROP CONSTRAINT IF EXISTS rozet_kurali_esik;
ALTER TABLE rozet_kurallari ADD CONSTRAINT rozet_kurali_esik CHECK (esik > 0);

-- Ölçüt adları `rozet_olcumleri`nin döndürdüğü anahtarlarla birebir.
-- Kısıt, yazım hatasıyla eklenen bir kuralın sessizce hiç
-- tetiklenmemesini engelliyor: öyle bir kural ne rozet verir ne de
-- ilerleme gösterir, ve kimse fark etmez.
ALTER TABLE rozet_kurallari DROP CONSTRAINT IF EXISTS rozet_kurali_olcut;
ALTER TABLE rozet_kurallari ADD CONSTRAINT rozet_kurali_olcut
  CHECK (olcut IN ('gorev','test','odev','ders','sinav','blok',
                   'tam_hafta','en_yuksek_net','xp'));

ALTER TABLE rozet_kurallari ENABLE ROW LEVEL SECURITY;

-- Okuma herkese açık: rozet koşulu gizli bilgi değil, tam tersine
-- öğrencinin görmesi GEREKEN şey. Yazma politikası YOK — kurallar
-- yalnız göçle değişiyor.
DROP POLICY IF EXISTS "Rozet kurallarini herkes okur" ON rozet_kurallari;
CREATE POLICY "Rozet kurallarini herkes okur" ON rozet_kurallari
  FOR SELECT TO authenticated USING (true);

GRANT SELECT ON rozet_kurallari TO authenticated;

-- Eşikler `plan_ilerleme_migration.sql`'deki IF merdiveninden
-- birebir alındı; bu göç davranışı DEĞİŞTİRMİYOR, yalnız yerini
-- değiştiriyor.
INSERT INTO rozet_kurallari (kod, olcut, esik, ad, sira) VALUES
  ('ilk_gorev',    'gorev',           1, 'İlk Adım',            10),
  ('gorev_10',     'gorev',          10, 'Düzenli',             11),
  ('gorev_50',     'gorev',          50, 'Azimli',              12),
  ('gorev_100',    'gorev',         100, 'Yılmaz',              13),
  ('ilk_test',     'test',            1, 'Deneme Başlangıcı',   20),
  ('test_25',      'test',           25, 'Soru Avcısı',         21),
  ('test_100',     'test',          100, 'Soru Ustası',         22),
  ('odev_5',       'odev',            5, 'Ödevci',              30),
  ('odev_20',      'odev',           20, 'Titiz',               31),
  ('ders_10',      'ders',           10, 'Sadık Öğrenci',       40),
  ('ilk_sinav',    'sinav',           1, 'İlk Deneme',          50),
  ('sinav_10',     'sinav',          10, 'Deneme Maratonu',     51),
  ('ilk_blok',     'blok',            1, 'Plana Başladın',      60),
  ('blok_25',      'blok',           25, 'Plana Sadık',         61),
  ('blok_100',     'blok',          100, 'Plan Ustası',         62),
  ('plan_haftasi', 'tam_hafta',       1, 'Haftanın Tamamı',     63),
  ('plan_hafta_4', 'tam_hafta',       4, 'Dört Hafta Eksiksiz', 64),
  ('net_50',       'en_yuksek_net',  50, '50 Net',              70),
  ('net_75',       'en_yuksek_net',  75, '75 Net',              71),
  ('net_100',      'en_yuksek_net', 100, '100 Net',             72),
  ('seviye_5',     'xp',            500, 'Seviye 5',            80),
  ('seviye_10',    'xp',           2250, 'Seviye 10',           81)
ON CONFLICT (kod) DO UPDATE
  SET olcut = EXCLUDED.olcut, esik = EXCLUDED.esik,
      ad    = EXCLUDED.ad,    sira = EXCLUDED.sira;


-- ── 2. ÖLÇÜMLER ─────────────────────────────────────────────
-- Öğrencinin bütün sayımları tek yerde. Hem rozet vermek hem
-- ilerleme göstermek buradan besleniyor; iki ayrı sayım olsaydı
-- "1 kaldı" diyen ekranla rozeti veren mantık ayrışabilirdi.
--
-- YETKİ KONTROLÜ YOK ve olmamalı: bu işlev tetikleyicilerin
-- içinden de çağrılıyor. Kapıyı `rozet_ilerlemesi` tutuyor;
-- bu işlev hiçbir role verilmiyor.
CREATE OR REPLACE FUNCTION public.rozet_olcumleri(p_user UUID)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_gorev INT; v_test INT; v_sinav INT; v_odev INT; v_ders INT;
  v_blok INT; v_tam_hafta INT; v_net NUMERIC;
BEGIN
  SELECT count(*) INTO v_gorev FROM tasks         WHERE student_id = p_user AND is_done;
  SELECT count(*) INTO v_test  FROM test_sessions WHERE student_id = p_user;
  SELECT count(*) INTO v_sinav FROM exam_results  WHERE student_id = p_user;
  SELECT count(*) INTO v_odev  FROM homework_submissions
    WHERE student_id = p_user AND status = 'onaylandi';
  SELECT count(*) INTO v_ders  FROM lessons WHERE student_id = p_user AND completed;

  SELECT count(*) INTO v_blok
    FROM calisma_bloklari k
    JOIN calisma_planlari p ON p.id = k.plan_id
   WHERE p.student_id = p_user AND k.yapildi;

  -- En az 3 bloklu, hiç eksiği olmayan hafta
  SELECT count(*) INTO v_tam_hafta
    FROM calisma_planlari p
   WHERE p.student_id = p_user
     AND (SELECT count(*) FROM calisma_bloklari k WHERE k.plan_id = p.id) >= 3
     AND NOT EXISTS (SELECT 1 FROM calisma_bloklari k
                      WHERE k.plan_id = p.id AND NOT k.yapildi);

  SELECT max(total_net) INTO v_net FROM exam_results WHERE student_id = p_user;

  RETURN jsonb_build_object(
    'gorev', v_gorev, 'test', v_test, 'sinav', v_sinav,
    'odev', v_odev, 'ders', v_ders, 'blok', v_blok,
    'tam_hafta', v_tam_hafta,
    'en_yuksek_net', COALESCE(v_net, 0),
    -- XP'nin formülü ogrenci_puan'da; burada yeniden yazmak
    -- seviye rozetlerini ekrandaki seviyeden ayırırdı.
    'xp', COALESCE((ogrenci_puan(p_user) ->> 'xp')::numeric, 0)
  );
END; $fn$;

REVOKE ALL ON FUNCTION public.rozet_olcumleri(UUID) FROM PUBLIC, anon, authenticated;


-- ── 3. ROZETLERİ GÜNCELLE — ARTIK TABLODAN OKUYOR ───────────
CREATE OR REPLACE FUNCTION public.rozetleri_guncelle(p_user UUID)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  o jsonb;
  k RECORD;
  r RECORD;
  v_son NUMERIC; v_onceki NUMERIC; v_fark NUMERIC; v_hafta INT;
BEGIN
  o := rozet_olcumleri(p_user);

  -- Sayılabilen rozetlerin tamamı: 22 IF satırı yerine tek döngü.
  FOR k IN SELECT kod, olcut, esik, ad FROM rozet_kurallari LOOP
    IF COALESCE((o ->> k.olcut)::numeric, 0) >= k.esik THEN
      PERFORM rozet_ver(p_user, k.kod, k.ad);
    END IF;
  END LOOP;

  -- ── SAYILAMAYANLAR ──────────────────────────────────────
  -- Net artışı: aynı türdeki son iki deneme
  FOR r IN SELECT exam_type FROM exam_results
           WHERE student_id = p_user AND total_net IS NOT NULL
           GROUP BY exam_type HAVING count(*) >= 2 LOOP
    SELECT total_net INTO v_son FROM exam_results
      WHERE student_id = p_user AND exam_type = r.exam_type AND total_net IS NOT NULL
      ORDER BY exam_date DESC, created_at DESC LIMIT 1;
    SELECT total_net INTO v_onceki FROM exam_results
      WHERE student_id = p_user AND exam_type = r.exam_type AND total_net IS NOT NULL
      ORDER BY exam_date DESC, created_at DESC OFFSET 1 LIMIT 1;
    v_fark := COALESCE(v_son, 0) - COALESCE(v_onceki, 0);
    IF v_fark >   0 THEN PERFORM rozet_ver(p_user, 'net_artis',    'Yükseliş'); END IF;
    IF v_fark >= 10 THEN PERFORM rozet_ver(p_user, 'net_artis_10', 'Sıçrama');  END IF;
  END LOOP;

  -- Program hedefleri (program kütüphanesinden atanan programlar)
  FOR r IN SELECT * FROM program_atamalari WHERE student_id = p_user LOOP
    IF r.toplam_satir > 0
       AND jsonb_array_length(r.tamamlananlar) >= r.toplam_satir THEN
      PERFORM rozet_ver(p_user, 'program_tamam', 'Program Bitti');
    END IF;
    SELECT count(*) INTO v_hafta
    FROM (SELECT split_part(kk, '-', 1) AS hafta, count(*) AS adet
          FROM jsonb_array_elements_text(r.tamamlananlar) kk
          GROUP BY 1) t
    WHERE (r.hafta_satirlari ->> t.hafta)::int IS NOT NULL
      AND t.adet >= (r.hafta_satirlari ->> t.hafta)::int;
    IF v_hafta >= 1 THEN PERFORM rozet_ver(p_user, 'hafta_tamam', 'Haftayı Bitirdin'); END IF;
    IF v_hafta >= 4 THEN PERFORM rozet_ver(p_user, 'hafta_4',     'Dört Hafta Aralıksız'); END IF;
  END LOOP;
END; $fn$;

REVOKE ALL     ON FUNCTION public.rozetleri_guncelle(UUID) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.rozetleri_guncelle(UUID) TO authenticated;


-- ── 4. İLERLEME — ARAYÜZÜN OKUDUĞU UÇ ───────────────────────
-- Kapı burada: öğrencinin kendisi, onaylı koçu ve velisi.
-- `ogrenci_puan` ile AYNI üç koşul; ikisi ayrışsaydı aynı panelde
-- biri veri verir öteki hata verirdi.
CREATE OR REPLACE FUNCTION public.rozet_ilerlemesi(p_user UUID)
RETURNS TABLE (kod TEXT, olcut TEXT, mevcut NUMERIC, esik NUMERIC, kazanildi BOOLEAN)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE o jsonb;
BEGIN
  IF NOT (
       p_user = auth.uid()
    OR ogrencim_mi(p_user)
    OR EXISTS (SELECT 1 FROM family_links
                WHERE parent_id = auth.uid() AND student_id = p_user)
  ) THEN
    RAISE EXCEPTION 'Bu ogrencinin rozet ilerlemesini goruntuleme yetkiniz yok'
      USING ERRCODE = '42501';
  END IF;

  o := rozet_olcumleri(p_user);

  RETURN QUERY
  SELECT r.kod,
         r.olcut,
         COALESCE((o ->> r.olcut)::numeric, 0),
         r.esik,
         EXISTS (SELECT 1 FROM badges b
                  WHERE b.user_id = p_user AND b.rozet_kod = r.kod)
    FROM rozet_kurallari r
   ORDER BY r.sira;
END; $fn$;

REVOKE ALL     ON FUNCTION public.rozet_ilerlemesi(UUID) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.rozet_ilerlemesi(UUID) TO authenticated;


-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- ------------------------------------------------------------
-- Asıl sorulan: kurallar tablosu ile rozet veren mantık AYNI
-- sonucu mu veriyor? Sınama bunu bir öğrencinin gerçek verisi
-- üzerinde ölçüyor.
DROP TABLE IF EXISTS _rozet_sonucu;
CREATE TEMP TABLE _rozet_sonucu (sonuc TEXT);

DO $test$
DECLARE
  ogr UUID; koc UUID; yabanci UUID;
  n INT; red BOOLEAN; gecen INT := 0;
BEGIN
  SELECT teacher_id, student_id INTO koc, ogr
    FROM teacher_students WHERE durum = 'onaylandi' LIMIT 1;
  IF ogr IS NULL THEN
    INSERT INTO _rozet_sonucu VALUES
      ('ATLANDI - onayli koc-ogrenci cifti yok, davranis sinanamadi');
    RETURN;
  END IF;

  -- a) kurallar yüklendi
  SELECT count(*) INTO n FROM rozet_kurallari;
  IF n <> 22 THEN RAISE EXCEPTION 'SINAMA a: 22 kural bekleniyordu, % var', n; END IF;
  gecen := gecen + 1;

  -- b) her kuralın ölçütü `rozet_olcumleri`nin anahtarlarında var mı?
  --    Yazım hatası olan bir kural sessizce hiç tetiklenmezdi.
  SELECT count(*) INTO n
    FROM rozet_kurallari r
   WHERE rozet_olcumleri(ogr) -> r.olcut IS NULL;
  IF n <> 0 THEN RAISE EXCEPTION 'SINAMA b: % kuralin olcutu olcumlerde yok', n; END IF;
  gecen := gecen + 1;

  -- c) ilerleme satır sayısı kural sayısıyla aynı
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);
  SELECT count(*) INTO n FROM rozet_ilerlemesi(ogr);
  IF n <> 22 THEN RAISE EXCEPTION 'SINAMA c: ilerleme % satir dondu', n; END IF;
  gecen := gecen + 1;

  -- d) koç kendi öğrencisinin ilerlemesini görüyor
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  SELECT count(*) INTO n FROM rozet_ilerlemesi(ogr);
  IF n <> 22 THEN RAISE EXCEPTION 'SINAMA d: koc ilerlemeyi goremedi'; END IF;
  gecen := gecen + 1;

  -- e) yabancı göremiyor
  SELECT u.id INTO yabanci FROM users u
   WHERE u.role = 'student' AND u.id <> ogr
     AND NOT EXISTS (SELECT 1 FROM teacher_students ts
                      WHERE ts.student_id = u.id AND ts.teacher_id = koc
                        AND ts.durum = 'onaylandi')
   LIMIT 1;
  IF yabanci IS NOT NULL THEN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', yabanci)::text, true);
    red := false;
    BEGIN
      PERFORM count(*) FROM rozet_ilerlemesi(ogr);
    EXCEPTION WHEN insufficient_privilege THEN red := true;
              WHEN others THEN red := true;
    END;
    IF NOT red THEN RAISE EXCEPTION 'SINAMA e: yabanci ilerlemeyi okuyabildi'; END IF;
    gecen := gecen + 1;
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  -- f) TUTARLILIK: eşiği geçmiş her kural için rozet VERİLMİŞ olmalı.
  --    Bu, tablonun rozet veren mantıkla aynı sonucu ürettiğini
  --    gösteriyor — göçün asıl iddiası bu.
  PERFORM rozetleri_guncelle(ogr);
  SELECT count(*) INTO n
    FROM rozet_kurallari r,
         LATERAL (SELECT rozet_olcumleri(ogr) AS o) x
   WHERE COALESCE((x.o ->> r.olcut)::numeric, 0) >= r.esik
     AND NOT EXISTS (SELECT 1 FROM badges b
                      WHERE b.user_id = ogr AND b.rozet_kod = r.kod);
  IF n <> 0 THEN
    RAISE EXCEPTION 'SINAMA f: esigi gecen % rozet verilmemis', n;
  END IF;
  gecen := gecen + 1;

  INSERT INTO _rozet_sonucu VALUES
    (format('GECTI - %s davranis sinamasi', gecen));
END $test$;

SELECT sonuc AS "rozet_ilerlemesi" FROM _rozet_sonucu;

-- Gözle bakmak isterseniz (öğrencinin kendi oturumunda çalışır):
--   SELECT * FROM rozet_ilerlemesi('<ogrenci-uuid>');
