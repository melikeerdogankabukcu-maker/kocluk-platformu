-- ============================================================
-- Migration: öğrencinin sınıfı ve hedef sınavı — koç da yazabilsin
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── DURUM ───────────────────────────────────────────────────
-- `student_profiles.grade` ve `hedef_sinav` kolonları ZATEN VAR ve
-- öğrenci kendi profil formundan dolduruyor. Eksik olan iki şey:
--
--   1. KOÇ YAZAMIYOR. Profil üzerinde tek yazma ilkesi
--      "Öğrenci kendi profili" (auth.uid() = id); koçunki yalnız
--      okuma. Öğrenci profilini hiç doldurmazsa koçun elinde sınıf
--      da hedef sınav da olmuyor — ve L.2 (programı seviyeye göre
--      atama) tam olarak bu iki alana dayanıyor.
--
--   2. İçerikler bunlara göre süzülmüyor (arayüz tarafı).
--
-- Bu göç 1'i çözüyor.
--
-- ── NEDEN GENİŞ BİR UPDATE İLKESİ DEĞİL ─────────────────────
-- "Koç kendi öğrencisinin profilini güncelleyebilsin" demek, aynı
-- tablodaki VELİ TELEFONU, VELİ E-POSTASI, doğum tarihi, okul adı
-- gibi alanların hepsini de koça açardı. Koçun bu işte ihtiyacı
-- iki alan.
--
-- O yüzden geniş ilke yerine DAR BİR İŞLEV: yalnız `grade` ve
-- `hedef_sinav` yazıyor, başka hiçbir kolona dokunmuyor. Tablo
-- üzerindeki yazma ilkesi olduğu gibi kalıyor.
-- ============================================================

-- ── 1. GEÇERLİ DEĞERLER VERİTABANINDA DA SINIRLI ────────────
-- İstemci zaten açılır listeden seçtiriyor ama REST'e doğrudan
-- yazılabildiği için tek kapı burası. Liste arayüzdeki seçeneklerin
-- aynısı (5-12 + Mezun) ve müfredat tür adları.
-- Kural MEVCUT SATIRLARA BAKILARAK ekleniyor. `ADD CONSTRAINT`
-- varsayılan olarak tabloyu doğruluyor; listede olmayan tek bir eski
-- değer bile göçün tamamını düşürürdü. Eski veriyi sessizce NULL'a
-- çevirmek de yanlış olurdu — koçun girdiği bilgi.
--
-- Bu yüzden: ihlal yoksa kural tam doğrulanmış ekleniyor; varsa
-- NOT VALID ekleniyor (bundan sonraki YAZMALAR kurala uyuyor, eski
-- satırlar olduğu gibi duruyor) ve kaç satır olduğu sonuçta yazıyor.
DROP TABLE IF EXISTS _duzey_kural_notu;
CREATE TEMP TABLE _duzey_kural_notu (not_metni TEXT);

DO $kural$
DECLARE n_sinif INT; n_sinav INT;
BEGIN
  ALTER TABLE student_profiles DROP CONSTRAINT IF EXISTS student_profiles_grade_gecerli;
  ALTER TABLE student_profiles DROP CONSTRAINT IF EXISTS student_profiles_hedef_sinav_gecerli;

  SELECT count(*) INTO n_sinif FROM student_profiles
   WHERE grade IS NOT NULL
     AND grade NOT IN ('5','6','7','8','9','10','11','12','Mezun');

  SELECT count(*) INTO n_sinav FROM student_profiles
   WHERE hedef_sinav IS NOT NULL
     AND hedef_sinav NOT IN ('TYT','AYT','YKS','LGS','7. Sınıf','KPSS','DGS');

  EXECUTE format(
    'ALTER TABLE student_profiles ADD CONSTRAINT student_profiles_grade_gecerli '
    'CHECK (grade IS NULL OR grade IN (''5'',''6'',''7'',''8'',''9'',''10'',''11'',''12'',''Mezun'')) %s',
    CASE WHEN n_sinif > 0 THEN 'NOT VALID' ELSE '' END);

  EXECUTE format(
    'ALTER TABLE student_profiles ADD CONSTRAINT student_profiles_hedef_sinav_gecerli '
    'CHECK (hedef_sinav IS NULL OR hedef_sinav IN (''TYT'',''AYT'',''YKS'',''LGS'',''7. Sınıf'',''KPSS'',''DGS'')) %s',
    CASE WHEN n_sinav > 0 THEN 'NOT VALID' ELSE '' END);

  INSERT INTO _duzey_kural_notu VALUES (
    CASE WHEN n_sinif = 0 AND n_sinav = 0
      THEN 'kurallar tam dogrulanmis eklendi'
      ELSE format('NOT VALID eklendi - listede olmayan deger: %s sinif, %s hedef sinav satiri (eski veri korundu)',
                  n_sinif, n_sinav)
    END);
END $kural$;

-- ── 2. DAR YAZMA İŞLEVİ ─────────────────────────────────────
-- Boş metin NULL'a çevriliyor: açılır listede "seç..." seçeneğinin
-- değeri "" ve onu olduğu gibi yazmak CHECK'i düşürürdü.
CREATE OR REPLACE FUNCTION public.ogrenci_duzeyi_yaz(
  p_ogrenci     UUID,
  p_sinif       TEXT DEFAULT NULL,
  p_hedef_sinav TEXT DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  -- Öğrencinin kendisi, onaylı koçu, ya da yönetici.
  -- Veli BİLEREK dışarıda: profili okuyor ama düzeyi koç belirliyor.
  IF NOT (p_ogrenci = auth.uid() OR ogrencim_mi(p_ogrenci) OR admin_mi()) THEN
    RAISE EXCEPTION 'Bu ogrencinin duzeyini degistirme yetkiniz yok.';
  END IF;

  -- Profil satırı olmayabilir: öğrenci hiç profil doldurmadıysa koç
  -- yine de sınıfını girebilmeli, yoksa L.2 hiç başlamıyor.
  INSERT INTO student_profiles (id, grade, hedef_sinav)
  VALUES (p_ogrenci, NULLIF(TRIM(p_sinif), ''), NULLIF(TRIM(p_hedef_sinav), ''))
  ON CONFLICT (id) DO UPDATE
    SET grade       = NULLIF(TRIM(p_sinif), ''),
        hedef_sinav = NULLIF(TRIM(p_hedef_sinav), ''),
        updated_at  = now();
END $fn$;

REVOKE ALL     ON FUNCTION public.ogrenci_duzeyi_yaz(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.ogrenci_duzeyi_yaz(UUID, TEXT, TEXT) TO authenticated;

COMMENT ON FUNCTION public.ogrenci_duzeyi_yaz(UUID, TEXT, TEXT) IS
  'Yalnız grade ve hedef_sinav yazar. Geniş bir UPDATE ilkesi veli '
  'iletişim bilgilerini de koça açardı; bu işlev iki alanla sınırlı.';


-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
--
-- Kobay olarak VAR OLAN bir öğrenci kullanılıyor: public.users.id
-- auth.users(id)'ye bağlı, uydurma satır açılamıyor (bkz.
-- ogretmen_onayi_migration.sql, aynı tuzak). Özgün hâli alınıyor,
-- sonunda birebir geri yazılıyor; arada hata çıkarsa SQL Editor
-- işlemin tamamını geri alıyor.
-- ------------------------------------------------------------
DROP TABLE IF EXISTS _ogrenci_duzeyi_sonucu;
CREATE TEMP TABLE _ogrenci_duzeyi_sonucu (sonuc TEXT);

DO $test$
DECLARE
  yonetici UUID; kobay UUID; yabanci UUID;
  vardi BOOLEAN;
  y_sinif TEXT; y_hedef TEXT;
  v_sinif TEXT; v_hedef TEXT;
  red BOOLEAN; gecen INT := 0;
BEGIN
  SELECT id INTO yonetici FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1;
  SELECT id INTO kobay    FROM users WHERE role = 'student' ORDER BY created_at LIMIT 1;
  IF yonetici IS NULL OR kobay IS NULL THEN
    INSERT INTO _ogrenci_duzeyi_sonucu VALUES ('ATLANDI - admin ya da ogrenci hesabi yok');
    RETURN;
  END IF;

  SELECT EXISTS (SELECT 1 FROM student_profiles WHERE id = kobay) INTO vardi;
  SELECT grade, hedef_sinav INTO y_sinif, y_hedef
    FROM student_profiles WHERE id = kobay;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', yonetici)::text, true);

  -- a) yazıyor
  PERFORM ogrenci_duzeyi_yaz(kobay, '11', 'AYT');
  SELECT grade, hedef_sinav INTO v_sinif, v_hedef
    FROM student_profiles WHERE id = kobay;
  IF v_sinif <> '11' OR v_hedef <> 'AYT' THEN
    RAISE EXCEPTION 'SINAMA a: yazilmadi (% / %)', v_sinif, v_hedef;
  END IF;
  gecen := gecen + 1;

  -- b) boş metin NULL oluyor, CHECK düşmüyor
  PERFORM ogrenci_duzeyi_yaz(kobay, '', '');
  SELECT grade, hedef_sinav INTO v_sinif, v_hedef
    FROM student_profiles WHERE id = kobay;
  IF v_sinif IS NOT NULL OR v_hedef IS NOT NULL THEN
    RAISE EXCEPTION 'SINAMA b: bos metin NULL olmadi';
  END IF;
  gecen := gecen + 1;

  -- c) geçersiz değer reddediliyor
  red := false;
  BEGIN
    PERFORM ogrenci_duzeyi_yaz(kobay, '13', NULL);
  EXCEPTION WHEN OTHERS THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA c: gecersiz sinif gecti'; END IF;
  gecen := gecen + 1;

  red := false;
  BEGIN
    PERFORM ogrenci_duzeyi_yaz(kobay, NULL, 'ALES');
  EXCEPTION WHEN OTHERS THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA c2: gecersiz sinav gecti'; END IF;
  gecen := gecen + 1;

  -- d) ilgisiz biri yazamıyor.
  -- Kobay'ın KENDİSİ değil, onun koçu da olmayan başka bir öğrenci
  -- seçiliyor; öğrenci rolü ogrencim_mi'den de admin_mi'den de geçmez.
  SELECT id INTO yabanci FROM users
   WHERE role = 'student' AND id <> kobay ORDER BY created_at LIMIT 1;
  IF yabanci IS NOT NULL THEN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', yabanci)::text, true);
    red := false;
    BEGIN
      PERFORM ogrenci_duzeyi_yaz(kobay, '9', 'TYT');
    EXCEPTION WHEN OTHERS THEN red := true; END;
    IF NOT red THEN RAISE EXCEPTION 'SINAMA d: yetkisiz yazma gecti'; END IF;
    gecen := gecen + 1;
  END IF;

  -- e) öğrenci kendi düzeyini yazabiliyor
  PERFORM set_config('request.jwt.claims', json_build_object('sub', kobay)::text, true);
  PERFORM ogrenci_duzeyi_yaz(kobay, '12', 'YKS');
  SELECT grade INTO v_sinif FROM student_profiles WHERE id = kobay;
  IF v_sinif <> '12' THEN RAISE EXCEPTION 'SINAMA e: ogrenci kendi duzeyini yazamadi'; END IF;
  gecen := gecen + 1;

  -- ── GERİ YAZMA ──────────────────────────────────────────────
  -- Öğrencinin kendi kimliğiyle; kendi satırı olduğu için yetiyor.
  -- Profil satırı sınama ÖNCESİ yoksa (koç senaryosu onu açıyor)
  -- satır tamamen siliniyor, yoksa sınama veri bırakırdı.
  IF vardi THEN
    PERFORM ogrenci_duzeyi_yaz(kobay, y_sinif, y_hedef);
    SELECT grade, hedef_sinav INTO v_sinif, v_hedef
      FROM student_profiles WHERE id = kobay;
    IF v_sinif IS DISTINCT FROM y_sinif OR v_hedef IS DISTINCT FROM y_hedef THEN
      RAISE EXCEPTION 'SINAMA: kobay eski haline donmedi';
    END IF;
  ELSE
    RESET ROLE;
    DELETE FROM student_profiles WHERE id = kobay;
  END IF;
  gecen := gecen + 1;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  INSERT INTO _ogrenci_duzeyi_sonucu VALUES
    (format('GECTI - %s sinama (kobay: %s, eski haline donduruldu)', gecen, kobay));
END $test$;

SELECT (SELECT sonuc FROM _ogrenci_duzeyi_sonucu LIMIT 1)  AS "sinama",
       (SELECT not_metni FROM _duzey_kural_notu  LIMIT 1)  AS "kurallar";
