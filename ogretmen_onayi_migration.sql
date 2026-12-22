-- ============================================================
-- Migration: öğretmen kaydı tek adımda onaylanıyor
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── SORUN ───────────────────────────────────────────────────
-- Öğretmen olarak kaydolan kişinin hesabı ÖĞRENCİ açılıyor,
-- isteği `users.talep_rol`a yazılıyor ve onay ekranında
-- "Öğretmen istedi" diye görünüyordu. Ama `hesap_onayla` yalnızca
-- `onay_durumu`nu çeviriyordu; rolü DEĞİŞTİRMİYORDU.
--
-- Yani yönetici İKİ iş yapmak zorundaydı: önce onayla, sonra ayrı
-- bir adımda rolü öğretmene çevir. İkincisi unutulduğunda kişi
-- öğrenci paneliyle karşılaşıyor ve kimse sebebini anlamıyordu.
--
-- Artık onay, isteği de uyguluyor.
--
-- ── ⚠ YAN AÇIK: talep_rol HER METNİ ALABİLİYORDU ────────────
-- Kayıt tetikleyicisi isteneni olduğu gibi yazıyordu:
--
--     v_talep := CASE WHEN v_istenen <> v_rol THEN v_istenen END;
--
-- `v_istenen` doğrudan kayıt üst verisinden geliyor, yani istemci
-- ne yazarsa o. `role: "admin"` ile kaydolan birinin satırında
-- `talep_rol = 'admin'` yazıyordu ve yönetim ekranında
-- **"admin istedi"** diye görünüyordu.
--
-- Rol kilidi (`users_rol_koru`) 'admin'i zaten reddediyor, yani
-- hesap açılamazdı — ama onayı talebe bağlayacak bu göç, o metni
-- bir karar girdisine çeviriyor. O yüzden kaynakta kapatılıyor:
-- **yalnız 'teacher' talep olarak kaydedilebiliyor**, başka her
-- değer sessizce yok sayılıyor (kişi öğrenci olarak devam ediyor).
--
-- Var olan satırlardaki uydurma talepler de temizleniyor.
-- ============================================================

-- ── 1. MEVCUT VERİ ──────────────────────────────────────────
UPDATE users
   SET talep_rol = NULL
 WHERE talep_rol IS NOT NULL
   AND talep_rol <> 'teacher';

-- ── 2. KAYIT TETİKLEYİCİSİ ──────────────────────────────────
-- Gövde `toplu_kayit_migration.sql`den birebir alındı; tek fark
-- `v_talep`in yalnız 'teacher' kabul etmesi.
CREATE OR REPLACE FUNCTION public.yeni_kullanici_olustur()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_istenen TEXT;
  v_rol     TEXT;
  v_ad      TEXT;
  v_talep   TEXT;
  v_davetli BOOLEAN := false;
BEGIN
  -- ── önce davet ──
  -- EXCEPTION bloğu şart: buradaki herhangi bir hata yakalanmazsa
  -- auth.users insert'ini geri alır ve kişi hiç kaydolamaz.
  BEGIN
    PERFORM daveti_uygula(NEW.id, NEW.email);
    v_davetli := EXISTS (SELECT 1 FROM public.users WHERE id = NEW.id);
  EXCEPTION WHEN OTHERS THEN
    v_davetli := false;
    RAISE WARNING 'Davet uygulanamadi (%): %', NEW.email, SQLERRM;
  END;

  IF v_davetli THEN
    RETURN NEW;      -- satır davetten açıldı, normal akış atlanıyor
  END IF;

  -- ── davetsiz kayıt ──
  v_istenen := COALESCE(NEW.raw_user_meta_data ->> 'role', 'student');
  v_rol := v_istenen;
  IF v_rol NOT IN ('student', 'parent') THEN
    v_rol := 'student';
  END IF;

  -- İstenebilecek TEK rol 'teacher'. Başka bir değer (ör. 'admin')
  -- talep olarak bile kaydedilmiyor: aşağıdaki onay akışı talebi
  -- uyguluyor ve istemcinin yazdığı metin bir karar girdisine
  -- dönüşmemeli.
  v_talep := CASE WHEN v_istenen = 'teacher' THEN 'teacher' END;

  v_ad := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), NEW.email);

  INSERT INTO public.users (id, email, full_name, role, talep_rol)
  VALUES (NEW.id, NEW.email, v_ad, v_rol, v_talep)
  ON CONFLICT (id) DO NOTHING;

  PERFORM bildirim_ekle(
    u.id, 'kayit', 'Yeni kayıt: ' || v_ad,
    CASE WHEN v_talep = 'teacher'
         THEN 'Öğretmen olarak kaydolmak istiyor. Onaylarsanız doğrudan öğretmen olur.'
         ELSE 'Yeni hesap onayınızı bekliyor.' END,
    NEW.id
  )
  FROM public.users u WHERE u.role = 'admin';

  RETURN NEW;
END $fn$;

REVOKE ALL ON FUNCTION public.yeni_kullanici_olustur() FROM PUBLIC, anon, authenticated;

-- ── 3. ONAY TALEBİ DE UYGULUYOR ─────────────────────────────
CREATE OR REPLACE FUNCTION public.hesap_onayla(p_kisi UUID, p_ogrenci UUID DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_talep TEXT;
BEGIN
  IF NOT admin_mi() THEN
    RAISE EXCEPTION 'Hesap onayi yalnizca yonetici tarafindan yapilabilir.';
  END IF;

  SELECT talep_rol INTO v_talep FROM users WHERE id = p_kisi;

  -- Talep burada da SÜZÜLÜYOR, yalnız yazılırken değil. İki kapı:
  -- eski satırlarda kalmış bir değer ya da ileride tetikleyiciye
  -- eklenecek yeni bir talep türü, buradan sessizce rol olmasın.
  IF v_talep = 'teacher' THEN
    -- Rol kilidi (users_rol_koru) bu UPDATE'i görüyor ve admin_mi()
    -- sorduğu için geçiyor: işlev SECURITY DEFINER olsa da
    -- auth.uid() hâlâ çağıran yönetici.
    UPDATE users
       SET onay_durumu = 'onaylandi', role = 'teacher', talep_rol = NULL
     WHERE id = p_kisi;
  ELSE
    UPDATE users SET onay_durumu = 'onaylandi' WHERE id = p_kisi;
  END IF;

  IF p_ogrenci IS NOT NULL THEN
    PERFORM veli_bagi_kur(p_kisi, p_ogrenci);
  END IF;
END $fn$;

REVOKE ALL     ON FUNCTION public.hesap_onayla(UUID, UUID) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.hesap_onayla(UUID, UUID) TO authenticated;


-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- ------------------------------------------------------------
DROP TABLE IF EXISTS _ogretmen_onayi_sonucu;
CREATE TEMP TABLE _ogretmen_onayi_sonucu (sonuc TEXT);

DO $test$
DECLARE
  yonetici UUID; kobay UUID;
  y_rol TEXT; y_onay TEXT; y_talep TEXT;      -- kobayın özgün hâli
  v_rol TEXT; v_onay TEXT; v_talep TEXT;
  n INT; red BOOLEAN; gecen INT := 0;
BEGIN
  SELECT id INTO yonetici FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1;
  IF yonetici IS NULL THEN
    INSERT INTO _ogretmen_onayi_sonucu VALUES ('ATLANDI - admin hesabi yok');
    RETURN;
  END IF;

  -- a) uydurma talep kalmadı (satır gerektirmeyen veri sınaması)
  SELECT count(*) INTO n FROM users
   WHERE talep_rol IS NOT NULL AND talep_rol <> 'teacher';
  IF n <> 0 THEN RAISE EXCEPTION 'SINAMA a: % uydurma talep kaldi', n; END IF;
  gecen := gecen + 1;

  -- ── KOBAY GERÇEK BİR SATIR ──────────────────────────────────
  -- İlk hâl uydurma bir satır açmaya çalışıyordu ve göç 23503 ile
  -- düştü: `public.users.id` → `auth.users(id)` yabancı anahtarı
  -- var, yani auth tarafında karşılığı olmayan profil satırı
  -- açılamıyor. auth.users'a elle satır yazmak da bu şema sürümden
  -- sürüme değiştiği için güvenilmez.
  --
  -- Onun yerine VAR OLAN bir öğrenci kullanılıyor: özgün hâli
  -- alınıyor, sınama bitince birebir geri yazılıyor. Sınama
  -- ortasında bir hata çıkarsa SQL Editor işlemin tamamını geri
  -- alıyor, yani satır yine eski hâlinde kalıyor.
  SELECT id INTO kobay FROM users
   WHERE role = 'student' AND id <> yonetici
   ORDER BY created_at LIMIT 1;

  IF kobay IS NULL THEN
    INSERT INTO _ogretmen_onayi_sonucu VALUES
      (format('KISMI - %s veri sinamasi gecti, davranis icin ogrenci hesabi yok', gecen));
    RETURN;
  END IF;

  SELECT role, onay_durumu, talep_rol INTO y_rol, y_onay, y_talep
    FROM users WHERE id = kobay;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', yonetici)::text, true);

  -- b) onay, rolü de çeviriyor
  UPDATE users SET onay_durumu = 'beklemede', talep_rol = 'teacher' WHERE id = kobay;
  PERFORM hesap_onayla(kobay);
  SELECT role, onay_durumu, talep_rol INTO v_rol, v_onay, v_talep
    FROM users WHERE id = kobay;
  IF v_rol   <> 'teacher'    THEN RAISE EXCEPTION 'SINAMA b: rol % kaldi', v_rol; END IF;
  IF v_onay  <> 'onaylandi'  THEN RAISE EXCEPTION 'SINAMA b: onay islenmedi';     END IF;
  IF v_talep IS NOT NULL     THEN RAISE EXCEPTION 'SINAMA b: talep temizlenmedi'; END IF;
  gecen := gecen + 1;

  -- c) talebi olmayan onaylanınca ÖĞRENCİ kalıyor
  UPDATE users SET role = 'student', onay_durumu = 'beklemede', talep_rol = NULL
   WHERE id = kobay;
  PERFORM hesap_onayla(kobay);
  SELECT role INTO v_rol FROM users WHERE id = kobay;
  IF v_rol <> 'student' THEN RAISE EXCEPTION 'SINAMA c: talepsiz hesap % oldu', v_rol; END IF;
  gecen := gecen + 1;

  -- d) uydurma talep rol olmuyor
  UPDATE users SET onay_durumu = 'beklemede', talep_rol = 'admin' WHERE id = kobay;
  PERFORM hesap_onayla(kobay);
  SELECT role INTO v_rol FROM users WHERE id = kobay;
  IF v_rol <> 'student' THEN RAISE EXCEPTION 'SINAMA d: uydurma talep % oldu', v_rol; END IF;
  gecen := gecen + 1;

  -- e) yönetici olmayan onaylayamıyor
  PERFORM set_config('request.jwt.claims', json_build_object('sub', kobay)::text, true);
  red := false;
  BEGIN
    PERFORM hesap_onayla(kobay);
  EXCEPTION WHEN OTHERS THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA e: yetkisiz onay gecti'; END IF;
  gecen := gecen + 1;

  -- ── GERİ YAZMA ──────────────────────────────────────────────
  -- Yönetici kimliğiyle yapılıyor: rol kilidi (users_rol_koru)
  -- admin_mi() soruyor ve RESET ROLE'den sonra auth.uid() boş
  -- olacağı için geri yazma reddedilirdi.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', yonetici)::text, true);
  UPDATE users SET role = y_rol, onay_durumu = y_onay, talep_rol = y_talep
   WHERE id = kobay;

  SELECT role, onay_durumu INTO v_rol, v_onay FROM users WHERE id = kobay;
  IF v_rol <> y_rol OR v_onay <> y_onay THEN
    RAISE EXCEPTION 'SINAMA: kobay eski haline donmedi (% / %)', v_rol, v_onay;
  END IF;
  gecen := gecen + 1;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  INSERT INTO _ogretmen_onayi_sonucu VALUES
    (format('GECTI - %s sinama (kobay: %s, eski haline donduruldu)', gecen, kobay));
END $test$;

SELECT sonuc AS "ogretmen_onayi" FROM _ogretmen_onayi_sonucu;
