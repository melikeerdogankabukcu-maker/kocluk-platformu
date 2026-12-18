-- ============================================================
-- Migration: koçun haftalık notu (BEKLEYEN_ISLER.md K.1)
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── NEDEN MESAJLAŞMA DEĞİL ──────────────────────────────────
-- Mesaj akışta aşağı kayıyor; koçun o haftaya dair sözü hafta
-- boyunca gözün takıldığı yerde sabit durmalı. Öğrencinin Bugün
-- sayfasında, haftanın sözü şeridinin yanında duruyor.
--
-- ── VELİ DE GÖRÜYOR ─────────────────────────────────────────
-- Kullanıcının kararı. Koç notu yazarken velinin de okuyacağını
-- biliyor; arayüzde bu AÇIKÇA yazıyor, yoksa koç özel sandığı bir
-- şeyi yazar ve veli okur.
--
-- ── HAFTA BAŞINA BİR NOT, KOÇ BAŞINA ────────────────────────
-- Tekillik (student, teacher, hafta). Öğrencinin İKİ koçu
-- olabiliyor (ikinci_koc_migration.sql); (student, hafta) tekil
-- olsaydı ikinci koç birincinin notunu ezerdi. İkisi de yazarsa
-- öğrenci iki not görüyor, her birinin altında kimin yazdığı.
--
-- ── KOÇSUZ ÖĞRENCİ ──────────────────────────────────────────
-- Kendine not yazmıyor: not yoksa kart hiç çıkmıyor. Kendi kendine
-- "bu hafta şuna dikkat et" yazdırmak, planın kendisiyle aynı işi
-- ikinci kez yapmak olurdu.
-- ============================================================

CREATE TABLE IF NOT EXISTS haftalik_notlar (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  teacher_id UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Haftanın PAZARTESİ'si. Serbest tarih bırakılsaydı aynı haftanın
  -- iki günü iki ayrı not olurdu ve tekillik hiçbir şeyi korumazdı.
  hafta      DATE        NOT NULL,
  metin      TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE haftalik_notlar DROP CONSTRAINT IF EXISTS haftalik_not_metin;
ALTER TABLE haftalik_notlar ADD CONSTRAINT haftalik_not_metin
  CHECK (btrim(metin) <> '' AND length(metin) <= 2000);

-- ISODOW: pazartesi = 1. Tarih normalleştirmesi istemcide yapılıyor
-- (lib/calismaPlani.js → haftaBasi); bu kısıt onun bozulmasını
-- sessiz bir veri hatası olmaktan çıkarıp hata hâline getiriyor.
ALTER TABLE haftalik_notlar DROP CONSTRAINT IF EXISTS haftalik_not_pazartesi;
ALTER TABLE haftalik_notlar ADD CONSTRAINT haftalik_not_pazartesi
  CHECK (EXTRACT(ISODOW FROM hafta) = 1);

CREATE UNIQUE INDEX IF NOT EXISTS uq_haftalik_not
  ON haftalik_notlar (student_id, teacher_id, hafta);

-- Öğrencinin ve velinin okuması her zaman "şu öğrencinin son notları".
CREATE INDEX IF NOT EXISTS idx_haftalik_not_ogrenci
  ON haftalik_notlar (student_id, hafta DESC);

-- ── GÜNCELLEME ZAMANI ───────────────────────────────────────
CREATE OR REPLACE FUNCTION public.haftalik_not_zamani()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $fn$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END; $fn$;

DROP TRIGGER IF EXISTS trg_haftalik_not_zamani ON haftalik_notlar;
CREATE TRIGGER trg_haftalik_not_zamani
  BEFORE UPDATE ON haftalik_notlar
  FOR EACH ROW EXECUTE FUNCTION public.haftalik_not_zamani();

-- ── SATIR GÜVENLİĞİ ─────────────────────────────────────────
ALTER TABLE haftalik_notlar ENABLE ROW LEVEL SECURITY;

-- Okuma: öğrencinin kendisi, onaylı koçları, velisi, yönetici.
-- `ogrencim_mi` ikinci koçu da kapsıyor — iki koç birbirinin notunu
-- görüyor. Bilerek: aynı öğrenciye iki ayrı yerden çelişen şey
-- yazılmasın.
DROP POLICY IF EXISTS "Haftalik notu ilgililer okur" ON haftalik_notlar;
CREATE POLICY "Haftalik notu ilgililer okur" ON haftalik_notlar
  FOR SELECT TO authenticated
  USING (
    student_id = auth.uid()
    OR teacher_id = auth.uid()
    OR ogrencim_mi(student_id)
    OR cocugum_mu(student_id)
    OR admin_mi()
  );

-- Yazma: yalnız notun sahibi koç, yalnız kendi onaylı öğrencisine.
-- İki koşul da gerekli: `ogrencim_mi` tek başına bir koçun ötekinin
-- notunu düzenlemesine izin verirdi, `teacher_id = auth.uid()` tek
-- başına bağı kopmuş bir koça yazdırmaya devam ederdi.
DROP POLICY IF EXISTS "Haftalik notu kocu yazar" ON haftalik_notlar;
CREATE POLICY "Haftalik notu kocu yazar" ON haftalik_notlar
  FOR ALL TO authenticated
  USING      (teacher_id = auth.uid() AND ogrencim_mi(student_id))
  WITH CHECK (teacher_id = auth.uid() AND ogrencim_mi(student_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON haftalik_notlar TO authenticated;

-- İstemci göndermek zorunda kalmasın ve WITH CHECK kendiliğinden
-- sağlansın (aynı karar video_kaynaklari ve exam_topics'te de verildi).
ALTER TABLE haftalik_notlar ALTER COLUMN teacher_id SET DEFAULT auth.uid();

-- ── BİLDİRİM ────────────────────────────────────────────────
-- Not yazılınca öğrenciye ve VELİSİNE düşüyor. Veli notu görüyor
-- (kullanıcının kararı); görmesi gereken bir şeyin geldiğini
-- panele girip keşfetmesi gerekmemeli.
--
-- Güncellemede de gidiyor ama YALNIZ metin değiştiyse: koç bir
-- harf düzeltince ikinci bildirim atmak, bildirimi değersizleştirir.
CREATE OR REPLACE FUNCTION public.trg_bildirim_haftalik_not()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_baslik TEXT;
  v_ozet   TEXT;
  v_veli   UUID;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.metin IS NOT DISTINCT FROM OLD.metin THEN
    RETURN NEW;
  END IF;

  v_baslik := CASE WHEN TG_OP = 'INSERT'
                   THEN 'Koçundan haftalık not'
                   ELSE 'Haftalık not güncellendi' END;

  -- Bildirimde notun TAMAMI değil ilk satırı duruyor: zil listesi dar
  -- ve uzun metin orada okunmuyor; asıl yer panelin kartı.
  v_ozet := left(regexp_replace(NEW.metin, E'\\s+', ' ', 'g'), 120);

  PERFORM bildirim_ekle(NEW.student_id, 'not', v_baslik, v_ozet, NEW.id);

  FOR v_veli IN
    SELECT parent_id FROM family_links WHERE student_id = NEW.student_id
  LOOP
    PERFORM bildirim_ekle(
      v_veli, 'not',
      kisi_adi(NEW.student_id) || ' için haftalık not',
      v_ozet, NEW.id);
  END LOOP;

  RETURN NEW;
END; $fn$;

DROP TRIGGER IF EXISTS trg_haftalik_not_bildirim ON haftalik_notlar;
CREATE TRIGGER trg_haftalik_not_bildirim
  AFTER INSERT OR UPDATE ON haftalik_notlar
  FOR EACH ROW EXECUTE FUNCTION public.trg_bildirim_haftalik_not();


-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- ------------------------------------------------------------
-- SQL Editor sorguları TABLO SAHİBİ olarak çalışır ve sahibe RLS
-- UYGULANMAZ; `SET LOCAL ROLE authenticated` olmadan politikalar hiç
-- devreye girmez. RAISE NOTICE görünmediği için sonuç geçici tabloya
-- yazılıp en sonda SATIR olarak dönüyor.
DROP TABLE IF EXISTS _haftalik_not_sonucu;
CREATE TEMP TABLE _haftalik_not_sonucu (sonuc TEXT);

DO $test$
DECLARE
  koc UUID; ogr UUID; yabanci UUID; n_id UUID;
  pzt DATE := date_trunc('week', CURRENT_DATE)::date;   -- ISO: pazartesi
  red BOOLEAN; n INT; gecen INT := 0;
BEGIN
  SELECT teacher_id, student_id INTO koc, ogr
    FROM teacher_students WHERE durum = 'onaylandi' LIMIT 1;
  IF ogr IS NULL THEN
    INSERT INTO _haftalik_not_sonucu VALUES
      ('ATLANDI - onayli koc-ogrenci cifti yok, davranis sinanamadi');
    RETURN;
  END IF;

  -- Bu koçun öğrencisi OLMAYAN bir öğrenci
  SELECT u.id INTO yabanci FROM users u
   WHERE u.role = 'student' AND u.id <> ogr
     AND NOT EXISTS (SELECT 1 FROM teacher_students ts
                      WHERE ts.teacher_id = koc AND ts.student_id = u.id
                        AND ts.durum = 'onaylandi')
   LIMIT 1;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);

  -- a) koç kendi öğrencisine not yazabiliyor
  INSERT INTO haftalik_notlar (student_id, hafta, metin)
    VALUES (ogr, pzt, 'Sinama notu') RETURNING id INTO n_id;
  gecen := gecen + 1;

  -- b) öğrenci notu okuyor
  PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);
  SELECT count(*) INTO n FROM haftalik_notlar WHERE id = n_id;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA b: ogrenci kendi notunu goremiyor'; END IF;
  gecen := gecen + 1;

  -- c) öğrenci notu DEĞİŞTİREMİYOR: not koçun sözü
  red := false;
  BEGIN
    UPDATE haftalik_notlar SET metin = 'ogrenci yazdi' WHERE id = n_id;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA c: ogrenci notu degistirebildi'; END IF;
  gecen := gecen + 1;

  -- d) başka bir öğrencinin notu görünmüyor
  IF yabanci IS NOT NULL THEN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', yabanci)::text, true);
    SELECT count(*) INTO n FROM haftalik_notlar WHERE id = n_id;
    IF n <> 0 THEN RAISE EXCEPTION 'SINAMA d: yabanci ogrenci notu okuyabiliyor'; END IF;
    gecen := gecen + 1;

    -- e) koç kendi öğrencisi olmayana not YAZAMIYOR
    PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
    red := false;
    BEGIN
      INSERT INTO haftalik_notlar (student_id, hafta, metin)
        VALUES (yabanci, pzt, 'olmamali');
    EXCEPTION WHEN insufficient_privilege THEN red := true; END;
    IF NOT red THEN RAISE EXCEPTION 'SINAMA e: koc yabanci ogrenciye not yazabildi'; END IF;
    gecen := gecen + 1;
  END IF;

  -- f) bildirim öğrenciye düştü
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  RESET ROLE;
  SELECT count(*) INTO n FROM notifications
   WHERE user_id = ogr AND tur = 'not' AND ilgili_id = n_id;
  IF n < 1 THEN RAISE EXCEPTION 'SINAMA f: ogrenciye bildirim gitmedi'; END IF;
  gecen := gecen + 1;

  -- Temizlik
  DELETE FROM notifications WHERE ilgili_id = n_id;
  DELETE FROM haftalik_notlar WHERE id = n_id;
  PERFORM set_config('request.jwt.claims', '', true);

  INSERT INTO _haftalik_not_sonucu VALUES
    (format('GECTI - %s davranis sinamasi', gecen));
END $test$;

SELECT sonuc AS "haftalik_not" FROM _haftalik_not_sonucu;
