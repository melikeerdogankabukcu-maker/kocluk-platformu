-- ============================================================
-- Migration: öğrencinin hedef görselleri (BEKLEYEN_ISLER.md K.2)
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema + storage politikası.
-- ============================================================
--
-- Öğrenci hedefini temsil eden görseller yüklüyor; Bugün sayfasında
-- her açılışta sıradakini gösteren bir şerit olarak çıkıyorlar.
--
-- ── KARARLAR (kullanıcının) ─────────────────────────────────
-- · Tam ekran karşılama DEĞİL, Bugün'de değişen bir şerit. Her
--   açılışta önüne çıkan tam ekran üçüncü günde kapatılmayı
--   öğretir; hedef görseli motive etmek yerine aşılacak bir engele
--   dönerdi.
-- · Kaldırma yetkisi koç, kurum yöneticisi ve admin'de. Öğrenci
--   kendi görselini silebiliyor ama BAŞKASININKİNE dokunamıyor.
-- · Yüklenen görsel koça KÜÇÜLTÜLMÜŞ hâliyle bildirim olarak
--   düşüyor. Denetimin çalışması buna bağlı: koçun "acaba bir şey
--   yüklendi mi" diye bakması gerekmiyor.
--
-- ── ⚠ ÜÇ AY KURALI ──────────────────────────────────────────
-- `araclar/depo_bakim.py` 90 günden eski fotoğrafları siliyor.
-- Hedef görselleri KALICI içerik: betikteki muaf listesine
-- eklendi (`/hedef/` yolu). Eklenmeseydi öğrencinin hedef panosu
-- üç ay sonra kendiliğinden boşalırdı — hem de kimse sebebini
-- anlamadan.
--
-- ── KALDIRMA SİLME DEĞİL ────────────────────────────────────
-- Koç kaldırdığında satır duruyor, `kaldirildi_at` damgalanıyor ve
-- KİMİN kaldırdığı yazılıyor. Reşit olmayan kullanıcıların içeriği
-- üzerinde yapılan bir denetim işleminin izsiz olması olmaz;
-- öğrenci de "görselim nereye gitti" sorusunun cevabını alıyor.
--
-- ── DEPO POLİTİKASI ─────────────────────────────────────────
-- Yükleme ve okuma için YENİ politika gerekmiyor: yükleme zaten
-- `{uid}/...` altına izin veriyor (homework_submissions_migration),
-- okuma da sahibi/koç/veli/admin'i kapsıyor (depo_kapat_migration).
-- EKSİK olan tek rol kurum yöneticisi — onun için aşağıda AYRI ve
-- DAR bir okuma politikası var. Var olan politikayı yeniden yazmak
-- yerine ikinci bir politika: politikalar OR'lanıyor, yani mevcut
-- davranışa hiç dokunulmuyor.
-- ============================================================

-- ── 1. BİLDİRİMDE KÜÇÜK GÖRSEL ──────────────────────────────
-- Zil listesinde 1600 piksellik bir görsel indirmek mobilde
-- israf; ayrı bir 256 piksellik küçük hâl yükleniyor ve bildirim
-- onu taşıyor.
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS gorsel_yolu TEXT;

-- Mevcut bildirim yazıcısını bozmadan genişletiyoruz: eski imza
-- (5 argüman) yerinde kalıyor, görselli çağrı yeni imzayı
-- kullanıyor. Tek imzayı değiştirmek, onu çağıran sekiz
-- tetikleyiciyi de dokunmaya zorlardı.
CREATE OR REPLACE FUNCTION public.bildirim_ekle_gorselli(
  p_user UUID, p_tur TEXT, p_baslik TEXT, p_mesaj TEXT,
  p_ilgili UUID, p_gorsel TEXT
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF p_user IS NULL THEN RETURN; END IF;
  INSERT INTO notifications (user_id, tur, baslik, mesaj, ilgili_id, gorsel_yolu)
  VALUES (p_user, p_tur, p_baslik, p_mesaj, p_ilgili, p_gorsel);
END; $fn$;

REVOKE ALL ON FUNCTION public.bildirim_ekle_gorselli(UUID, TEXT, TEXT, TEXT, UUID, TEXT)
  FROM PUBLIC, anon, authenticated;


-- ── 2. TABLO ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS hedef_gorselleri (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  yol           TEXT        NOT NULL,
  kucuk_yol     TEXT,
  baslik        TEXT,
  sira          INT         NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Denetim izi: kim, ne zaman, neden kaldırdı
  kaldiran_id   UUID        REFERENCES users(id) ON DELETE SET NULL,
  kaldirildi_at TIMESTAMPTZ,
  kaldirma_notu TEXT
);

ALTER TABLE hedef_gorselleri DROP CONSTRAINT IF EXISTS hedef_gorseli_baslik;
ALTER TABLE hedef_gorselleri ADD CONSTRAINT hedef_gorseli_baslik
  CHECK (baslik IS NULL OR length(baslik) <= 120);

-- Yol öğrencinin KENDİ klasöründe ve /hedef/ altında olmalı. Depo
-- politikası da aynı şeyi söylüyor ama tablo kendi başına da
-- tutarlı olmalı: buraya başka bir yol yazılabilseydi, şerit
-- öğrencinin ödev fotoğrafını hedef diye gösterebilirdi.
ALTER TABLE hedef_gorselleri DROP CONSTRAINT IF EXISTS hedef_gorseli_yol;
ALTER TABLE hedef_gorselleri ADD CONSTRAINT hedef_gorseli_yol
  CHECK (yol LIKE (student_id::text || '/hedef/%'));

CREATE INDEX IF NOT EXISTS idx_hedef_gorseli_ogrenci
  ON hedef_gorselleri (student_id, sira, created_at);

-- ── ADET SINIRI ─────────────────────────────────────────────
-- Depo kotası 24 Kasım'da dolmuş ve proje bütün servisleriyle
-- kısıtlanmıştı. Sınırı yalnız arayüze koymak sınır değil: REST'e
-- doğrudan istek atan biri yüzlerce satır yazabilirdi.
CREATE OR REPLACE FUNCTION public.hedef_gorseli_siniri()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $fn$
DECLARE v_adet INT;
BEGIN
  SELECT count(*) INTO v_adet FROM hedef_gorselleri
   WHERE student_id = NEW.student_id AND kaldirildi_at IS NULL;
  IF v_adet >= 8 THEN
    RAISE EXCEPTION 'En fazla 8 hedef görseli eklenebilir'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END; $fn$;

DROP TRIGGER IF EXISTS trg_hedef_gorseli_siniri ON hedef_gorselleri;
CREATE TRIGGER trg_hedef_gorseli_siniri
  BEFORE INSERT ON hedef_gorselleri
  FOR EACH ROW EXECUTE FUNCTION public.hedef_gorseli_siniri();


-- ── 3. SATIR GÜVENLİĞİ ──────────────────────────────────────
ALTER TABLE hedef_gorselleri ENABLE ROW LEVEL SECURITY;

-- Okuma: öğrenci, onaylı koçları, velisi, kurumunun yöneticisi,
-- admin. Kurum yöneticisi burada VAR çünkü kaldırma yetkisi onda
-- da; göremediği bir şeyi kaldıramaz.
DROP POLICY IF EXISTS "Hedef gorselini ilgililer okur" ON hedef_gorselleri;
CREATE POLICY "Hedef gorselini ilgililer okur" ON hedef_gorselleri
  FOR SELECT TO authenticated
  USING (
    student_id = auth.uid()
    OR ogrencim_mi(student_id)
    OR cocugum_mu(student_id)
    OR admin_mi()
    OR (kurum_yoneticisi_mi() AND ayni_kurumda_mi(student_id))
  );

-- Yazma: YALNIZ öğrencinin kendisi, yalnız kendi satırı. Koç
-- öğrenci adına görsel ekleyemiyor — hedef öğrencinin kendi sözü.
DROP POLICY IF EXISTS "Hedef gorselini ogrenci ekler" ON hedef_gorselleri;
CREATE POLICY "Hedef gorselini ogrenci ekler" ON hedef_gorselleri
  FOR INSERT TO authenticated
  WITH CHECK (student_id = auth.uid());

-- Başlık ve sıra düzenleme + kendi görselini silme.
-- `kaldirildi_at` buradan YAZILAMIYOR (aşağıdaki tetikleyici);
-- kaldırma bir denetim işlemi ve kendi RPC'si var.
DROP POLICY IF EXISTS "Hedef gorselini ogrenci duzenler" ON hedef_gorselleri;
CREATE POLICY "Hedef gorselini ogrenci duzenler" ON hedef_gorselleri
  FOR UPDATE TO authenticated
  USING      (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "Hedef gorselini ogrenci siler" ON hedef_gorselleri;
CREATE POLICY "Hedef gorselini ogrenci siler" ON hedef_gorselleri
  FOR DELETE TO authenticated
  USING (student_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON hedef_gorselleri TO authenticated;

-- Öğrenci kendi satırını güncelleyebiliyor ama DENETİM ALANLARINA
-- dokunamıyor. Politika sütun ayrımı yapamıyor, o yüzden kural
-- tetikleyicide: öğrenci kendi görselini "kaldırılmamış" gösteremez,
-- kaldıranın adını da değiştiremez.
CREATE OR REPLACE FUNCTION public.hedef_gorseli_denetim_kilidi()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $fn$
BEGIN
  IF NEW.kaldirildi_at IS DISTINCT FROM OLD.kaldirildi_at
     OR NEW.kaldiran_id IS DISTINCT FROM OLD.kaldiran_id
     OR NEW.kaldirma_notu IS DISTINCT FROM OLD.kaldirma_notu THEN
    -- RPC SECURITY DEFINER olarak çalışıyor ve tetikleyiciyi de o
    -- geçecek; ayırt etmek için oturum değişkeni kullanılıyor.
    IF current_setting('app.hedef_kaldirma', true) <> '1' THEN
      RAISE EXCEPTION 'Denetim alanları yalnız kaldırma işlemiyle değişir'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  -- Yol ve sahip hiç değişmiyor: değişseydi kısıt ile depo
  -- politikası ayrışabilirdi.
  NEW.student_id := OLD.student_id;
  NEW.yol        := OLD.yol;
  RETURN NEW;
END; $fn$;

DROP TRIGGER IF EXISTS trg_hedef_gorseli_denetim ON hedef_gorselleri;
CREATE TRIGGER trg_hedef_gorseli_denetim
  BEFORE UPDATE ON hedef_gorselleri
  FOR EACH ROW EXECUTE FUNCTION public.hedef_gorseli_denetim_kilidi();


-- ── 4. KALDIRMA (koç / kurum yöneticisi / admin) ────────────
CREATE OR REPLACE FUNCTION public.hedef_gorseli_kaldir(p_id UUID, p_not TEXT DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_ogrenci UUID;
BEGIN
  SELECT student_id INTO v_ogrenci FROM hedef_gorselleri WHERE id = p_id;
  IF v_ogrenci IS NULL THEN
    RAISE EXCEPTION 'Görsel bulunamadı' USING ERRCODE = 'no_data_found';
  END IF;

  IF NOT (admin_mi()
          OR ogrencim_mi(v_ogrenci)
          OR (kurum_yoneticisi_mi() AND ayni_kurumda_mi(v_ogrenci))) THEN
    RAISE EXCEPTION 'Bu görseli kaldırma yetkiniz yok' USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('app.hedef_kaldirma', '1', true);
  UPDATE hedef_gorselleri
     SET kaldirildi_at = now(), kaldiran_id = auth.uid(),
         kaldirma_notu = NULLIF(btrim(COALESCE(p_not, '')), '')
   WHERE id = p_id AND kaldirildi_at IS NULL;
  PERFORM set_config('app.hedef_kaldirma', '0', true);

  -- Öğrenci sessizce kaybetmiyor: ne olduğunu öğreniyor.
  PERFORM bildirim_ekle(
    v_ogrenci, 'hedef', 'Hedef görselin kaldırıldı',
    COALESCE(NULLIF(btrim(COALESCE(p_not, '')), ''),
             'Koçun bu görseli panondan kaldırdı.'),
    p_id);
END; $fn$;

REVOKE ALL     ON FUNCTION public.hedef_gorseli_kaldir(UUID, TEXT) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.hedef_gorseli_kaldir(UUID, TEXT) TO authenticated;


-- ── 5. YÜKLENİNCE KOÇA BİLDİRİM (küçük görselle) ────────────
CREATE OR REPLACE FUNCTION public.trg_bildirim_hedef_gorseli()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_koc UUID; v_ad TEXT;
BEGIN
  v_ad := kisi_adi(NEW.student_id);
  FOR v_koc IN
    SELECT teacher_id FROM teacher_students
     WHERE student_id = NEW.student_id AND durum = 'onaylandi'
  LOOP
    PERFORM bildirim_ekle_gorselli(
      v_koc, 'hedef', v_ad || ' hedef görseli ekledi',
      COALESCE(NEW.baslik, 'Panosuna yeni bir görsel koydu.'),
      NEW.id, COALESCE(NEW.kucuk_yol, NEW.yol));
  END LOOP;
  RETURN NEW;
END; $fn$;

DROP TRIGGER IF EXISTS trg_hedef_gorseli_bildirim ON hedef_gorselleri;
CREATE TRIGGER trg_hedef_gorseli_bildirim
  AFTER INSERT ON hedef_gorselleri
  FOR EACH ROW EXECUTE FUNCTION public.trg_bildirim_hedef_gorseli();


-- ── 6. DEPO: KURUM YÖNETİCİSİNİN OKUMASI ────────────────────
-- Var olan okuma politikasına DOKUNULMUYOR; ikinci ve dar bir
-- politika ekleniyor. Politikalar OR'landığı için bu, mevcut
-- davranışı değiştirmeden yalnız bu rolü ekliyor.
DROP POLICY IF EXISTS "Hedef gorselini kurum yoneticisi okur" ON storage.objects;
CREATE POLICY "Hedef gorselini kurum yoneticisi okur" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'homework'
    AND strpos(name, '/hedef/') > 0
    AND public.kurum_yoneticisi_mi()
    AND public.ayni_kurumda_mi(public.yol_sahibi(name))
  );


-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- ------------------------------------------------------------
DROP TABLE IF EXISTS _hedef_sonucu;
CREATE TEMP TABLE _hedef_sonucu (sonuc TEXT);

DO $test$
DECLARE
  koc UUID; ogr UUID; yabanci UUID; g_id UUID;
  n INT; red BOOLEAN; gecen INT := 0;
BEGIN
  SELECT teacher_id, student_id INTO koc, ogr
    FROM teacher_students WHERE durum = 'onaylandi' LIMIT 1;
  IF ogr IS NULL THEN
    INSERT INTO _hedef_sonucu VALUES
      ('ATLANDI - onayli koc-ogrenci cifti yok, davranis sinanamadi');
    RETURN;
  END IF;
  SELECT u.id INTO yabanci FROM users u
   WHERE u.role = 'student' AND u.id <> ogr
     AND NOT EXISTS (SELECT 1 FROM teacher_students ts
                      WHERE ts.teacher_id = koc AND ts.student_id = u.id
                        AND ts.durum = 'onaylandi')
   LIMIT 1;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);

  -- a) öğrenci kendi görselini ekliyor
  INSERT INTO hedef_gorselleri (student_id, yol, kucuk_yol, baslik)
    VALUES (ogr, ogr::text || '/hedef/sinama.jpg', ogr::text || '/hedef/sinama-k.jpg', 'Sinama')
    RETURNING id INTO g_id;
  gecen := gecen + 1;

  -- b) başkasının adına EKLEYEMİYOR
  IF yabanci IS NOT NULL THEN
    red := false;
    BEGIN
      INSERT INTO hedef_gorselleri (student_id, yol)
        VALUES (yabanci, yabanci::text || '/hedef/olmamali.jpg');
    EXCEPTION WHEN insufficient_privilege THEN red := true; END;
    IF NOT red THEN RAISE EXCEPTION 'SINAMA b: baskasi adina gorsel eklenebildi'; END IF;
    gecen := gecen + 1;
  END IF;

  -- c) başka öğrencinin klasörünü gösteren yol kısıta takılıyor
  red := false;
  BEGIN
    INSERT INTO hedef_gorselleri (student_id, yol)
      VALUES (ogr, 'baska/hedef/x.jpg');
  EXCEPTION WHEN check_violation THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA c: yabanci yol kabul edildi'; END IF;
  gecen := gecen + 1;

  -- d) koç görseli görüyor
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  SELECT count(*) INTO n FROM hedef_gorselleri WHERE id = g_id;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA d: koc gorseli goremiyor'; END IF;
  gecen := gecen + 1;

  -- e) yabancı göremiyor
  IF yabanci IS NOT NULL THEN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', yabanci)::text, true);
    SELECT count(*) INTO n FROM hedef_gorselleri WHERE id = g_id;
    IF n <> 0 THEN RAISE EXCEPTION 'SINAMA e: yabanci gorseli okuyabiliyor'; END IF;
    gecen := gecen + 1;

    -- yabancı kaldıramıyor
    red := false;
    BEGIN
      PERFORM hedef_gorseli_kaldir(g_id, 'olmamali');
    EXCEPTION WHEN others THEN red := true; END;
    IF NOT red THEN RAISE EXCEPTION 'SINAMA e2: yabanci gorseli kaldirabildi'; END IF;
    gecen := gecen + 1;
  END IF;

  -- f) koç kaldırabiliyor, öğrenci geri alamıyor
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  PERFORM hedef_gorseli_kaldir(g_id, 'sinama');
  SELECT count(*) INTO n FROM hedef_gorselleri
   WHERE id = g_id AND kaldirildi_at IS NOT NULL AND kaldiran_id = koc;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA f: kaldirma islenmedi'; END IF;
  gecen := gecen + 1;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);
  red := false;
  BEGIN
    UPDATE hedef_gorselleri SET kaldirildi_at = NULL WHERE id = g_id;
  EXCEPTION WHEN insufficient_privilege THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA f2: ogrenci kaldirmayi geri alabildi'; END IF;
  gecen := gecen + 1;

  -- g) koça bildirim gitti (görsel yoluyla)
  RESET ROLE;
  SELECT count(*) INTO n FROM notifications
   WHERE user_id = koc AND tur = 'hedef' AND ilgili_id = g_id
     AND gorsel_yolu IS NOT NULL;
  IF n < 1 THEN RAISE EXCEPTION 'SINAMA g: koca gorselli bildirim gitmedi'; END IF;
  gecen := gecen + 1;

  -- Temizlik
  DELETE FROM notifications WHERE ilgili_id = g_id;
  DELETE FROM hedef_gorselleri WHERE id = g_id;
  PERFORM set_config('request.jwt.claims', '', true);

  INSERT INTO _hedef_sonucu VALUES
    (format('GECTI - %s davranis sinamasi', gecen));
END $test$;

SELECT sonuc AS "hedef_gorselleri" FROM _hedef_sonucu;
