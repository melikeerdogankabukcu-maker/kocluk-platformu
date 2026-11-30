-- ============================================================
-- KVKK AÇIK RIZA — onayın KAYDA GEÇMESİ
--
-- ── BUGÜNKÜ DURUM BİR AÇIK ──────────────────────────────────────
-- Kayıt ekranındaki onay kutusu yalnızca formu kilitleyen bir
-- useState'ti: hiçbir yere yazılmıyordu. KVKK açısından asıl şart
-- rızanın ALINDIĞININ İSPATLANABİLMESİ; ekranda kutu göstermek
-- tek başına bunu karşılamıyor.
--
-- Ayrıca mevcut kullanıcılar bu kutuyu hiç görmedi. Metin yürürlüğe
-- girmeden önce açılmış hesaplar için de onay alınması gerekiyor —
-- uygulama doğum tarihi, okul, veli iletişim bilgisi ve profil
-- fotoğrafı topluyor ve kullanıcıların çoğu 18 yaş altı.
--
-- ── SÜRÜM NEDEN TUTULUYOR ───────────────────────────────────────
-- Metin değişince eski onay o metne verilmiş sayılamaz. Sürüm
-- saklanınca metni güncellemek yeniden onay istemeye dönüşüyor:
-- GIZLILIK_SURUM artırılır, kapı herkese yeniden açılır.
-- Sürümün JS tarafındaki eşi: src/lib/gizlilik.js
--
-- ── RIZA TARİHİNİ İSTEMCİ YAZMIYOR ──────────────────────────────
-- Sütunlar istemciye UPDATE'e açılmadı; yazan tek yer SECURITY
-- DEFINER olan kvkk_onayla(). Tarihi ve sürümü sunucu damgalıyor,
-- yoksa onay kaydı kendi kendini doğrulayan bir alan olurdu.
--
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- ============================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS kvkk_onay_tarihi TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS kvkk_surum       TEXT;

-- ------------------------------------------------------------
-- 1) Yürürlükteki metin sürümü
-- ------------------------------------------------------------
-- Metin değişince BURAYI ve src/lib/gizlilik.js'i birlikte artırın.
-- İkisi ayrışırsa olan şey fazladan bir onay ekranı; veri kaybı ya
-- da açık kalan bir kapı değil.
CREATE OR REPLACE FUNCTION public.gizlilik_surumu()
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $fn$ SELECT '1.0'::TEXT $fn$;

-- ------------------------------------------------------------
-- 2) Kullanıcı kendi onayını veriyor
-- ------------------------------------------------------------
-- Geri dönüş sürüm: istemci neyi onayladığını sunucudan öğreniyor,
-- kendi sabitine güvenmiyor.
CREATE OR REPLACE FUNCTION public.kvkk_onayla()
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE ben UUID := auth.uid(); v_surum TEXT := public.gizlilik_surumu();
BEGIN
  IF ben IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadi';
  END IF;

  -- Her onayda tarih tazeleniyor: yeni sürüme verilen rıza, eskisinin
  -- tarihiyle kayda geçmemeli.
  UPDATE users
     SET kvkk_onay_tarihi = now(),
         kvkk_surum       = v_surum
   WHERE id = ben;

  RETURN v_surum;
END $fn$;

REVOKE ALL ON FUNCTION public.kvkk_onayla() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kvkk_onayla() TO authenticated;

-- ------------------------------------------------------------
-- 3) Kayıt anındaki onay
-- ------------------------------------------------------------
-- Kayıt ekranında kutu zorunlu; işaretlenmeden signUp çağrılmıyor.
-- Metadata'dan gelen değer yine de DOĞRULANIYOR: 'true' değilse
-- damga atılmıyor ve kullanıcı ilk girişte onay kapısına düşüyor.
-- Gövdenin kalanı veli_bagi_migration.sql'deki hâliyle aynı.
CREATE OR REPLACE FUNCTION public.yeni_kullanici_olustur()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_istenen TEXT;
  v_rol     TEXT;
  v_ad      TEXT;
  v_talep   TEXT;
  v_cocuk   TEXT;
  v_kvkk    TIMESTAMPTZ;
  v_surum   TEXT;
BEGIN
  v_istenen := COALESCE(NEW.raw_user_meta_data ->> 'role', 'student');
  v_rol := v_istenen;
  IF v_rol NOT IN ('student', 'parent') THEN
    v_rol := 'student';
  END IF;
  v_talep := CASE WHEN v_istenen <> v_rol THEN v_istenen END;
  v_ad := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), NEW.email);

  v_cocuk := CASE WHEN v_rol = 'parent'
    THEN NULLIF(LOWER(TRIM(NEW.raw_user_meta_data ->> 'ogrenci_email')), '') END;

  IF LOWER(COALESCE(NEW.raw_user_meta_data ->> 'kvkk_onay', '')) = 'true' THEN
    v_kvkk  := now();
    v_surum := public.gizlilik_surumu();
  END IF;

  INSERT INTO public.users (id, email, full_name, role, talep_rol,
                            talep_ogrenci_email, kvkk_onay_tarihi, kvkk_surum)
  VALUES (NEW.id, NEW.email, v_ad, v_rol, v_talep, v_cocuk, v_kvkk, v_surum)
  ON CONFLICT (id) DO NOTHING;

  PERFORM bildirim_ekle(
    u.id,
    'kayit',
    'Yeni kayıt: ' || v_ad,
    CASE
      WHEN v_talep = 'teacher' THEN 'Öğretmen olarak kaydolmak istiyor. Onayınızı bekliyor.'
      WHEN v_cocuk IS NOT NULL THEN 'Veli kaydı — çocuk: ' || v_cocuk || '. Onayınızı bekliyor.'
      ELSE 'Yeni hesap onayınızı bekliyor.'
    END,
    NEW.id
  )
  FROM public.users u WHERE u.role = 'admin';

  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.yeni_kullanici_olustur() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.yeni_kullanici_olustur();

-- ------------------------------------------------------------
-- 4) Sütun izni — ATLANIRSA KAPI HERKESE KAPANIR
-- ------------------------------------------------------------
-- users'ta tablo geneli SELECT yok (users_sutun_izni_migration.sql):
-- izin verilen sütunlar tek tek sayılı. Yeni sütun o listeye
-- eklenmezse arayüzdeki profil okuması "permission denied" alır.
GRANT SELECT (kvkk_onay_tarihi, kvkk_surum) ON public.users TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ------------------------------------------------------------
-- DOĞRULAMA
-- ------------------------------------------------------------
SELECT
  public.gizlilik_surumu()                                   AS "yururlukteki_surum",
  count(*)                                                   AS "kullanici",
  count(*) FILTER (WHERE kvkk_surum = public.gizlilik_surumu()) AS "onayi_guncel",
  count(*) FILTER (WHERE kvkk_onay_tarihi IS NULL)           AS "hic_onay_vermemis"
FROM users;
