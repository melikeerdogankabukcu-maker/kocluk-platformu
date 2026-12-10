-- ============================================================
-- ADMİN: KULLANICI BİLGİLERİNİ DÜZENLEME
--
-- İSTEK: admin kullanıcıya ait bilgileri değiştirebilsin.
--
-- Rol, onay, kurum zaten Kullanıcı Yönetimi ekranından
-- değiştirilebiliyordu. Eksik olanlar: ad, e-posta ve öğrenci profili
-- (sınıf, okul, telefon, veli bilgileri).
--
-- ── NEDEN RPC, NEDEN DOĞRUDAN UPDATE DEĞİL ──────────────────────
-- `users` üzerinde "Admin kullanici gunceller" politikası var, yani
-- admin adı doğrudan yazabilirdi. E-posta yazamaz: değiştirmek tek
-- başına YETMİYOR, kişinin giriş yapamaz hâle gelmesine yol açıyor.
-- Gerekçe aşağıda. Tek alanı RPC'ye alıp diğerini tabloda bırakmak
-- iki ayrı yol demek olurdu; hepsi tek kapıdan geçiyor ve denetim
-- kaydına tek parça düşüyor.
--
-- ── E-POSTA DEĞİŞTİRMEK ÜÇ YERE DOKUNUYOR ───────────────────────
-- Supabase'de giriş e-postası tek yerde durmuyor:
--
--   auth.users.email            — hesabın adresi
--   auth.identities             — 'email' sağlayıcısının kimlik kaydı;
--                                 şifreyle giriş BURADAN arıyor
--   public.users.email          — uygulamanın kendi kopyası
--
-- Yalnız auth.users güncellenirse kişi ESKİ adresiyle giriş yapmaya
-- devam eder ama uygulama onu yeni adresle gösterir; yalnız
-- public.users güncellenirse hiç giriş yapamaz. Üçü birlikte
-- yazılıyor.
--
-- auth.identities.email sütunu üretilmiş (generated) olabilir —
-- identity_data'dan türetiliyor — o yüzden doğrudan değil
-- identity_data üzerinden yazılıyor; iki şemada da çalışır.
--
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- (önce toplu_kayit_migration.sql çalıştırılmış olmalı)
-- ============================================================

CREATE OR REPLACE FUNCTION public.kullanici_duzenle(
  p_kisi   UUID,
  p_ad     TEXT  DEFAULT NULL,       -- NULL = dokunma
  p_eposta TEXT  DEFAULT NULL,       -- NULL = dokunma
  p_profil JSONB DEFAULT NULL        -- NULL = dokunma; öğrencide anlamlı
)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $fn$
DECLARE
  hedef    RECORD;
  v_ad     TEXT := NULLIF(trim(p_ad), '');
  v_ep     TEXT := lower(NULLIF(trim(p_eposta), ''));
  v_eski     JSONB;
  v_yeni_ad  TEXT;
BEGIN
  IF NOT admin_mi() THEN
    RAISE EXCEPTION 'Kullanici duzenleme yalnizca yoneticiye acik.' USING ERRCODE = '42501';
  END IF;

  SELECT u.id, u.full_name, u.email, u.role INTO hedef FROM users u WHERE u.id = p_kisi;
  IF hedef IS NULL THEN
    RAISE EXCEPTION 'Kullanici bulunamadi.' USING ERRCODE = 'P0001';
  END IF;
  v_eski := to_jsonb(hedef);

  -- ── ad ──
  IF v_ad IS NOT NULL AND v_ad IS DISTINCT FROM hedef.full_name THEN
    IF length(v_ad) > 120 THEN
      RAISE EXCEPTION 'Ad 120 karakterden uzun olamaz.' USING ERRCODE = '22023';
    END IF;
    UPDATE users SET full_name = v_ad WHERE id = p_kisi;
  END IF;

  -- ── e-posta ──
  IF v_ep IS NOT NULL AND v_ep IS DISTINCT FROM lower(trim(hedef.email)) THEN
    IF v_ep !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
      RAISE EXCEPTION 'E-posta gecersiz.' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (SELECT 1 FROM users u WHERE lower(trim(u.email)) = v_ep AND u.id <> p_kisi)
       OR EXISTS (SELECT 1 FROM auth.users a WHERE lower(trim(a.email)) = v_ep AND a.id <> p_kisi) THEN
      RAISE EXCEPTION 'Bu e-posta baska bir hesapta kullaniliyor.' USING ERRCODE = 'P0001';
    END IF;

    -- 1) hesabın adresi. Bekleyen e-posta değişimi varsa temizleniyor:
    --    kalırsa kişi eski "adresinizi onaylayın" bağlantısına tıklayıp
    --    adresi geri alabilirdi.
    UPDATE auth.users
       SET email                  = v_ep,
           email_change           = '',
           email_change_token_new = '',
           email_change_sent_at   = NULL,
           updated_at             = now()
     WHERE id = p_kisi;

    -- 2) şifreyle girişin baktığı kimlik kaydı
    UPDATE auth.identities
       SET identity_data = jsonb_set(identity_data, '{email}', to_jsonb(v_ep)),
           updated_at    = now()
     WHERE user_id = p_kisi AND provider = 'email';

    -- 3) uygulamanın kopyası
    UPDATE users SET email = v_ep WHERE id = p_kisi;

    -- Kişiye haber ver: adresi değişen kişi bunu bilmeli, yoksa bir
    -- daha giremediğinde sebebini bulamaz.
    PERFORM bildirim_ekle(p_kisi, 'hesap', 'Giriş adresiniz değişti',
      'Yöneticiniz hesabınızın e-posta adresini güncelledi. Bundan sonra ' ||
      v_ep || ' adresiyle giriş yapacaksınız. Şifreniz değişmedi.', NULL);
  END IF;

  -- ── öğrenci profili ──
  -- Yalnız GÖNDERİLEN alanlar yazılıyor: COALESCE ile eski değer
  -- korunuyor, böylece kısmi düzenleme diğer alanları silmiyor.
  IF p_profil IS NOT NULL AND hedef.role = 'student' THEN
    INSERT INTO student_profiles (id, grade, school_name, phone,
                                  parent_name, parent_phone, parent_email)
    VALUES (
      p_kisi,
      NULLIF(p_profil ->> 'sinif',         ''),
      NULLIF(p_profil ->> 'okul',          ''),
      NULLIF(p_profil ->> 'telefon',       ''),
      NULLIF(p_profil ->> 'veli_adi',      ''),
      NULLIF(p_profil ->> 'veli_telefonu', ''),
      NULLIF(p_profil ->> 'veli_epostasi', '')
    )
    ON CONFLICT (id) DO UPDATE SET
      grade        = COALESCE(NULLIF(p_profil ->> 'sinif',         ''), student_profiles.grade),
      school_name  = COALESCE(NULLIF(p_profil ->> 'okul',          ''), student_profiles.school_name),
      phone        = COALESCE(NULLIF(p_profil ->> 'telefon',       ''), student_profiles.phone),
      parent_name  = COALESCE(NULLIF(p_profil ->> 'veli_adi',      ''), student_profiles.parent_name),
      parent_phone = COALESCE(NULLIF(p_profil ->> 'veli_telefonu', ''), student_profiles.parent_phone),
      parent_email = COALESCE(NULLIF(p_profil ->> 'veli_epostasi', ''), student_profiles.parent_email);
  END IF;

  -- Denetim kaydı: users tetikleyicisi ad/e-posta değişimini zaten
  -- yazıyor ama profil ayrı tabloda ve e-posta değişimi auth'a da
  -- dokunuyor. Tek satırda "admin şu kişiyi düzenledi" kaydı,
  -- parçaları birbirine bağlıyor.
  INSERT INTO audit_log (tablo, kayit_id, islem, kim, eski_veri, yeni_veri)
  VALUES ('users', p_kisi, 'UPDATE', auth.uid(), v_eski,
          jsonb_build_object('ad', v_ad, 'eposta', v_ep, 'profil', p_profil));

  -- Dönen ad TABLODAN yeniden okunuyor: çağıran taraf kaydedilmiş
  -- hâli gösteriyor, gönderdiği hâli değil.
  SELECT u.full_name INTO v_yeni_ad FROM users u WHERE u.id = p_kisi;
  RETURN v_yeni_ad;
END $fn$;

REVOKE ALL ON FUNCTION public.kullanici_duzenle(UUID, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kullanici_duzenle(UUID, TEXT, TEXT, JSONB) TO authenticated;


-- ------------------------------------------------------------
-- Admin için öğrenci profilini okuma
--
-- student_profiles politikası öğrenciyi, velisini ve bağlı koçu
-- geçiriyor. Admin'in bağı olmayan bir öğrenciyi düzenleyebilmesi
-- için önce mevcut değerleri GÖRMESİ gerekiyor; düzenleme kutusunu
-- boş açmak, kaydedince alanları silme riski demekti.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.yonetim_ogrenci_profili(p_kisi UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v JSONB;
BEGIN
  IF NOT admin_mi() THEN
    RAISE EXCEPTION 'Yetkiniz yok.' USING ERRCODE = '42501';
  END IF;
  SELECT jsonb_build_object(
           'sinif',         COALESCE(s.grade, ''),
           'okul',          COALESCE(s.school_name, ''),
           'telefon',       COALESCE(s.phone, ''),
           'veli_adi',      COALESCE(s.parent_name, ''),
           'veli_telefonu', COALESCE(s.parent_phone, ''),
           'veli_epostasi', COALESCE(s.parent_email, ''))
    INTO v
    FROM student_profiles s WHERE s.id = p_kisi;
  RETURN COALESCE(v, '{}'::jsonb);
END $fn$;

REVOKE ALL ON FUNCTION public.yonetim_ogrenci_profili(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.yonetim_ogrenci_profili(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';


-- ============================================================
-- DOĞRULAMA
--
-- 1) Yetki — anon/PUBLIC görünmemeli:
--      SELECT routine_name, grantee, privilege_type
--        FROM information_schema.role_routine_grants
--       WHERE routine_name IN ('kullanici_duzenle','yonetim_ogrenci_profili');
--
-- 2) Ad değişimi:
--      SELECT kullanici_duzenle(
--        (SELECT id FROM users WHERE email = 'deneme@ornek.com'),
--        p_ad => 'Yeni Ad');
--      SELECT full_name FROM users WHERE email = 'deneme@ornek.com';
--
-- 3) E-POSTA DEĞİŞİMİ — üç yerin de değiştiğini doğrulayın.
--    ÖNEMLİ: önce bir DENEME hesabıyla sınayın, gerçek kullanıcıyla değil.
--      SELECT kullanici_duzenle(
--        (SELECT id FROM users WHERE email = 'deneme@ornek.com'),
--        p_eposta => 'yeni@ornek.com');
--
--      SELECT a.email          AS auth_users,
--             i.identity_data ->> 'email' AS kimlik,
--             u.email          AS uygulama
--        FROM auth.users a
--        JOIN public.users u    ON u.id = a.id
--        LEFT JOIN auth.identities i ON i.user_id = a.id AND i.provider = 'email'
--       WHERE a.id = (SELECT id FROM public.users WHERE email = 'yeni@ornek.com');
--      -- ÜÇÜ DE 'yeni@ornek.com' olmalı
--
--    Sonra o hesapla YENİ adres ve ESKİ şifreyle giriş yapmayı deneyin.
--    Giriş çalışmıyorsa adresi geri alın ve bana bildirin: bu durumda
--    Supabase'in kimlik şeması beklenenden farklı demektir.
--
-- 4) Çakışma reddi — var olan bir adresi vermeyi deneyin, hata dönmeli.
-- ============================================================
