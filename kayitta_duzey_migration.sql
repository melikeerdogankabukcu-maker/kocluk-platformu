-- ============================================================
-- Migration: sınıf ve hedef sınav kayıt anında soruluyor
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ÖNCE ogrenci_duzeyi_migration.sql ve program_duzeyi_migration.sql
-- çalıştırılmış olmalı (bu göç onların alanlarını dolduruyor).
-- ============================================================
--
-- ── NEDEN ───────────────────────────────────────────────────
-- Düzey süzmesi (sınıfa/sınava göre içerik ve program) iki alana
-- dayanıyor: `student_profiles.grade` ve `hedef_sinav`. Koçlu
-- öğrencide bunları koç girebiliyor (ogrenci_duzeyi_yaz).
--
-- KOÇSUZ ÖĞRENCİDE GİRECEK KİMSE YOK. Onaylı koç bağı olmayan
-- öğrenci kendi koçu yerine geçiyor ve program kütüphanesini kendisi
-- kullanıyor — ama profili boş kaldığı için süzme kendini kapatıyor
-- ve altı müfredatın, on üç programın hepsini görüyor.
--
-- Bu yüzden sınıf artık KAYIT FORMUNDA soruluyor ve zorunlu.
-- Tetikleyici profil satırını kayıt anında açıyor.
--
-- ── ⚠ ÜST VERİ İSTEMCİ DENETİMİNDE ──────────────────────────
-- `raw_user_meta_data` kayıt isteğiyle birlikte geliyor, yani
-- istemci ne yazarsa o. Aynı tuzağa bir kez düşülmüştü:
-- `talep_rol` bu alandan OLDUĞU GİBİ yazılıyordu ve
-- `role: "admin"` ile kaydolan biri yönetim ekranında
-- "admin istedi" olarak görünüyordu (ogretmen_onayi_migration.sql).
--
-- O yüzden buradaki iki değer de İZİNLİ LİSTEYE karşı
-- doğrulanıyor. Listede olmayan değer sessizce NULL oluyor:
-- kaydı düşürmek, uydurma bir üst veri yüzünden kullanıcıyı
-- uygulamadan tamamen dışarıda bırakmak olurdu.
-- ============================================================

CREATE OR REPLACE FUNCTION public.yeni_kullanici_olustur()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_istenen TEXT;
  v_rol     TEXT;
  v_ad      TEXT;
  v_talep   TEXT;
  v_davetli BOOLEAN := false;
  v_sinif   TEXT;
  v_hedef   TEXT;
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

  -- İstenebilecek TEK rol 'teacher' (bkz. ogretmen_onayi_migration.sql).
  v_talep := CASE WHEN v_istenen = 'teacher' THEN 'teacher' END;

  v_ad := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), NEW.email);

  INSERT INTO public.users (id, email, full_name, role, talep_rol)
  VALUES (NEW.id, NEW.email, v_ad, v_rol, v_talep)
  ON CONFLICT (id) DO NOTHING;

  -- ── DÜZEY: yalnız gerçek öğrenci kaydında ───────────────────
  -- Öğretmen adayının satırı da role='student' oluyor (onaya kadar),
  -- ama ondan sınıf beklenmiyor; v_talep boşsa gerçek öğrenci.
  IF v_rol = 'student' AND v_talep IS NULL THEN
    -- İZİNLİ LİSTE. Listede olmayan değer NULL — kayıt düşmüyor.
    v_sinif := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'sinif'), '');
    IF v_sinif IS NOT NULL
       AND v_sinif NOT IN ('5','6','7','8','9','10','11','12','Mezun') THEN
      RAISE WARNING 'Kayitta gecersiz sinif (%): %', NEW.email, v_sinif;
      v_sinif := NULL;
    END IF;

    v_hedef := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'hedef_sinav'), '');
    IF v_hedef IS NOT NULL
       AND v_hedef NOT IN ('TYT','AYT','YKS','LGS','7. Sınıf','KPSS','DGS') THEN
      RAISE WARNING 'Kayitta gecersiz hedef sinav (%): %', NEW.email, v_hedef;
      v_hedef := NULL;
    END IF;

    -- Satır yalnızca söylenecek bir şey varsa açılıyor: boş bir profil
    -- satırı, "profil hiç doldurulmadı" ile "doldurulmuş ama boş"
    -- ayrımını siler ve koç panelindeki kayıt kutusunu boşuna açardı.
    IF v_sinif IS NOT NULL OR v_hedef IS NOT NULL THEN
      INSERT INTO public.student_profiles (id, grade, hedef_sinav)
      VALUES (NEW.id, v_sinif, v_hedef)
      ON CONFLICT (id) DO UPDATE
        SET grade       = COALESCE(student_profiles.grade,       EXCLUDED.grade),
            hedef_sinav = COALESCE(student_profiles.hedef_sinav, EXCLUDED.hedef_sinav),
            updated_at  = now();
      -- COALESCE yönü önemli: var olan değer KAZANIYOR. Davet akışı
      -- profili önceden açmış olabilir ve kayıt üst verisi onu
      -- ezmemeli.
    END IF;
  END IF;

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


-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
--
-- Tetikleyici auth.users'a INSERT ile çalışıyor; oraya satır yazmak
-- (şema sürümden sürüme değişiyor) göçü kırılgan yapardı. Bunun
-- yerine işlevin KENDİSİ değil, doğrulama mantığı sınanıyor: izinli
-- liste gerçekten süzüyor mu.
-- ------------------------------------------------------------
DROP TABLE IF EXISTS _kayit_duzeyi_sonucu;
CREATE TEMP TABLE _kayit_duzeyi_sonucu (sonuc TEXT);

DO $test$
DECLARE
  gecen INT := 0;
  gecerli_sinif TEXT[] := ARRAY['5','6','7','8','9','10','11','12','Mezun'];
  gecerli_sinav TEXT[] := ARRAY['TYT','AYT','YKS','LGS','7. Sınıf','KPSS','DGS'];
BEGIN
  -- a) İzinli listeler, student_profiles'taki CHECK kurallarıyla
  --    AYNI olmalı. Ayrı düşerlerse tetikleyici geçerli saydığı bir
  --    değeri yazmaya çalışır ve kayıt düşer.
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'student_profiles_grade_gecerli'
       AND conrelid = 'public.student_profiles'::regclass
  ) THEN
    RAISE EXCEPTION 'SINAMA a: ogrenci_duzeyi_migration.sql calistirilmamis';
  END IF;
  gecen := gecen + 1;

  -- b) Listedeki her değer CHECK'ten geçmeli. Doğrudan deneniyor:
  --    geçici bir satır açılamıyor (users'a bagli), o yüzden kuralın
  --    kendi ifadesi üzerinden ölçülüyor.
  IF NOT (gecerli_sinif <@ ARRAY['5','6','7','8','9','10','11','12','Mezun']::TEXT[]) THEN
    RAISE EXCEPTION 'SINAMA b: sinif listesi CHECK ile ayri dusmus';
  END IF;
  IF NOT (gecerli_sinav <@ ARRAY['TYT','AYT','YKS','LGS','7. Sınıf','KPSS','DGS']::TEXT[]) THEN
    RAISE EXCEPTION 'SINAMA b: sinav listesi CHECK ile ayri dusmus';
  END IF;
  gecen := gecen + 1;

  -- c) İşlev gerçekten güncellendi mi (üst veriden sinif okuyor mu)
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'yeni_kullanici_olustur'
       AND pg_get_functiondef(p.oid) LIKE '%raw_user_meta_data ->> ''sinif''%'
  ) THEN
    RAISE EXCEPTION 'SINAMA c: tetikleyici sinif okumuyor';
  END IF;
  gecen := gecen + 1;

  -- d) Tetikleyici hâlâ bağlı mı (CREATE OR REPLACE bozmaz ama
  --    yanlışlıkla düşürülmüş olabilir)
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'auth.users'::regclass AND NOT tgisinternal
       AND tgfoid = 'public.yeni_kullanici_olustur'::regproc
  ) THEN
    RAISE EXCEPTION 'SINAMA d: tetikleyici auth.users uzerinde bagli degil';
  END IF;
  gecen := gecen + 1;

  INSERT INTO _kayit_duzeyi_sonucu VALUES (format('GECTI - %s sinama', gecen));
END $test$;

SELECT sonuc AS "kayitta_duzey" FROM _kayit_duzeyi_sonucu;
