-- ============================================================
-- Migration: video ödevini öğrenci işaretleyebilsin
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
--
-- ⚠ BU DOSYA ARTIK TEK BAŞINA ÇALIŞTIRILMAMALI.
-- Buradaki politika ve tetikleyicinin yerini
-- `kocsuz_ogrenci_migration.sql` aldı: `video_gorevi_koru()` koçsuz
-- öğrenciyi de reddediyordu ve iki ayrı tetikleyici aynı tabloda
-- çakışıyordu. Bu dosya yeniden çalıştırılırsa eski tetikleyici geri
-- gelir ve koçsuz öğrenci kendi görevini kapatamaz. Geçmiş kaydı
-- olarak duruyor; sıralı kurulumda ARDINDAN kocsuz_ogrenci çalışmalı.
-- ============================================================
--
-- ── NEDEN DAR BİR İSTİSNA ───────────────────────────────────
-- Öğrencinin görev kapatma yetkisi BİLEREK kaldırılmıştı
-- ("Ogrenci gorevini tamamlar" politikası, bkz.
-- test_gorev_bagi_migration.sql). Gerekçe: görev kanıtla kapanıyor —
-- öğrenci testi göreve bağlıyor, koç puanı ve görselleri görüp
-- doğruluyor. Kendi kendine işaretleme o kanıt zincirini boşa
-- çıkarıyordu.
--
-- Videoda o kanıt YOK: teste bağlanamıyor, fotoğrafı olmuyor. Gömülü
-- oynatıcı ilerleme bildirebiliyor ama atlanabiliyor, yani "izledi mi"
-- sorusunun teknik bir cevabı da yok. Geriye iki seçenek kalıyordu:
-- öğrenci işaretlesin ya da koç 122 videoyu tek tek kapatsın —
-- ikincisinde koç zaten izlenip izlenmediğini bilmiyor.
--
-- O yüzden istisna var ama SINIRI İLKELİ:
--   · yalnız VİDEO görevinde (video_dis_id dolu),
--   · yalnız kendi görevinde,
--   · yalnız "yapılmadı → yapıldı" yönünde,
--   · yalnız `is_done` ve `tamamlanma_tarihi` alanlarında.
-- Başlık, tarih, ders, koç onayı — hiçbirine dokunamıyor.
--
-- Ölçme buradan gelmiyor: izleme işareti bir niyet beyanı. Gerçek
-- ölçüm konunun soru bankasından ya da kampın kendi "soru çözümü"
-- videosundan geliyor (bkz. SURUM_2_PLANI.md, 3. madde).

-- ── 1. POLİTİKA ─────────────────────────────────────────────
-- Politika "hangi satır", tetikleyici "hangi alan" sorusunu
-- cevaplıyor. İkisi birden gerekiyor: WITH CHECK satırın SON hâline
-- bakıyor, yani tek başına "yalnız is_done değişsin" diyemiyor.
DROP POLICY IF EXISTS "Ogrenci video gorevini kapatir" ON tasks;
CREATE POLICY "Ogrenci video gorevini kapatir" ON tasks
  FOR UPDATE TO authenticated
  USING      (auth.uid() = student_id AND video_dis_id IS NOT NULL)
  WITH CHECK (auth.uid() = student_id AND video_dis_id IS NOT NULL);

-- ── 2. ALAN KİLİDİ ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.video_gorevi_koru()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  -- Yazan kişi görevin ÖĞRENCİSİ değilse (koç, yönetici, servis)
  -- buradaki kilit işlemiyor: onların yetkisi kendi politikalarında.
  IF auth.uid() IS DISTINCT FROM OLD.student_id THEN
    RETURN NEW;
  END IF;

  IF OLD.video_dis_id IS NULL THEN
    RAISE EXCEPTION 'Bu gorevi yalniz kocunuz kapatabilir.'
      USING ERRCODE = '42501';
  END IF;

  -- Geri alma öğrencide kapalı: "yaptım" deyip geri almak, koçun
  -- gördüğü durumu sessizce değiştirmek olurdu.
  IF OLD.is_done AND NOT NEW.is_done THEN
    RAISE EXCEPTION 'Tamamlanmis gorev geri alinamaz.'
      USING ERRCODE = '42501';
  END IF;

  -- ── SATIRIN TAMAMI KARŞILAŞTIRILIYOR ──────────────────────
  -- Sütunları tek tek saymak yerine satır JSON'a çevrilip izinli iki
  -- alan çıkarılıyor. Sebep: liste yazılsaydı tasks'a sonradan
  -- eklenen HER sütun kilidin dışında kalırdı ve bunu kimse fark
  -- etmezdi — kilit sessizce gevşerdi.
  IF (to_jsonb(NEW) - 'is_done' - 'tamamlanma_tarihi')
     IS DISTINCT FROM
     (to_jsonb(OLD) - 'is_done' - 'tamamlanma_tarihi') THEN
    RAISE EXCEPTION 'Video gorevinde yalniz tamamlandi isareti degistirilebilir.'
      USING ERRCODE = '42501';
  END IF;

  -- Zamanı sunucu yazıyor: istemcinin gönderdiği saate güvenmek
  -- "ne zaman izledi" sorusunu cevapsız bırakırdı.
  NEW.tamamlanma_tarihi := CASE WHEN NEW.is_done THEN now() ELSE NULL END;
  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS video_gorevi_alan_kilidi ON tasks;
CREATE TRIGGER video_gorevi_alan_kilidi
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION public.video_gorevi_koru();

-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- ------------------------------------------------------------
-- SQL Editor sorguları TABLO SAHİBİ olarak çalışır ve sahibe RLS
-- UYGULANMAZ; `SET LOCAL ROLE authenticated` olmadan politikalar hiç
-- devreye girmez. Tetikleyici sahibe de işler, politika işlemez —
-- ikisini de sınamak için rol değiştiriliyor.
DROP TABLE IF EXISTS _sinama_sonucu;
CREATE TEMP TABLE _sinama_sonucu (sonuc TEXT);

DO $test$
DECLARE
  koc UUID; ogr UUID; vg UUID; dg UUID;
  red BOOLEAN; n INT; gecen INT := 0;
BEGIN
  SELECT teacher_id, student_id INTO koc, ogr
    FROM teacher_students WHERE durum = 'onaylandi' LIMIT 1;
  IF ogr IS NULL THEN
    INSERT INTO _sinama_sonucu VALUES
      ('ATLANDI - onayli koc-ogrenci cifti yok, davranis sinanamadi');
    RETURN;
  END IF;

  -- Sınama satırları sahibi olarak açılıyor (koçun atadığı iki görev).
  INSERT INTO tasks (teacher_id, student_id, title, video_dis_id, is_done)
    VALUES (koc, ogr, 'Sinama video gorevi', 'dQw4w9WgXcQ', false)
    RETURNING id INTO vg;
  INSERT INTO tasks (teacher_id, student_id, title, is_done)
    VALUES (koc, ogr, 'Sinama duz gorev', false)
    RETURNING id INTO dg;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);

  -- ── REDDEDİLME İKİ HATA SINIFINDAN GELİYOR ──────────────────
  -- Sınamalar önce yalnız `insufficient_privilege` (42501)
  -- yakalıyordu ve göç şöyle düştü:
  --
  --   P0001: Gorev dogrulamasini yalnizca ogrencinin kocu degistirebilir
  --
  -- Koruma çalışıyordu; yakalayıcı dardı. Sebep: `RAISE EXCEPTION`
  -- ERRCODE verilmezse varsayılan SQLSTATE'i P0001 (raise_exception)
  -- oluyor. Bu tablodaki korumalar iki ayrı tetikleyiciden geliyor —
  -- gorev_onayi_koru() kodsuz RAISE kullanıyor, buradaki
  -- video_gorevi_koru() ise 42501 veriyor — ve ikisi de aynı UPDATE'te
  -- devreye girebiliyor (tetikleyiciler ADA GÖRE sırayla çalışıyor,
  -- "gorev_onayi..." < "video_gorevi...").
  --
  -- Sınamanın sorusu "hangi kod" değil, "reddedildi mi". O yüzden iki
  -- sınıf da yakalanıyor. WHEN OTHERS kullanılmadı: o, gerçek bir
  -- arızayı da "geçti" sayardı.

  -- a) öğrenci VİDEO görevini kapatabiliyor
  UPDATE tasks SET is_done = true WHERE id = vg;
  SELECT count(*) INTO n FROM tasks WHERE id = vg AND is_done AND tamamlanma_tarihi IS NOT NULL;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA a: ogrenci video gorevini kapatamadi'; END IF;
  gecen := gecen + 1;

  -- b) DÜZ görevi kapatamıyor (eski kural duruyor)
  red := false;
  BEGIN
    UPDATE tasks SET is_done = true WHERE id = dg;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA b: ogrenci duz gorevi kapatabildi'; END IF;
  gecen := gecen + 1;

  -- c) başlığı değiştiremiyor
  red := false;
  BEGIN
    UPDATE tasks SET title = 'ele gecirildi' WHERE id = vg;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA c: ogrenci video gorevinin basligini degistirebildi'; END IF;
  gecen := gecen + 1;

  -- d) koç onayını kendi veremiyor
  red := false;
  BEGIN
    UPDATE tasks SET ogretmen_onayi = true WHERE id = vg;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA d: ogrenci kendi gorevini onaylayabildi'; END IF;
  gecen := gecen + 1;

  -- e) geri alamıyor
  red := false;
  BEGIN
    UPDATE tasks SET is_done = false WHERE id = vg;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA e: ogrenci tamamlanmis gorevi geri alabildi'; END IF;
  gecen := gecen + 1;

  -- f) BAŞKA öğrencinin video görevine dokunamıyor
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-000000000000')::text, true);
  red := false;
  BEGIN
    UPDATE tasks SET is_done = true WHERE id = vg;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA f: yabanci baskasinin gorevini kapatabildi'; END IF;
  gecen := gecen + 1;

  -- g) KOÇ hâlâ her şeyi yapabiliyor (kilit onu engellemiyor)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  UPDATE tasks SET title = 'Koc degistirdi', is_done = false WHERE id = vg;
  SELECT count(*) INTO n FROM tasks WHERE id = vg AND title = 'Koc degistirdi';
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA g: koc video gorevini degistiremedi'; END IF;
  gecen := gecen + 1;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  DELETE FROM tasks WHERE id IN (vg, dg);

  INSERT INTO _sinama_sonucu VALUES (format('GECTI - %s davranis sinamasi', gecen));
END $test$;

-- Migration'ın sonucu: bu satır SQL Editor'de görünür.
SELECT sonuc AS "video_odevi" FROM _sinama_sonucu;
