-- ============================================================
-- TOPLU KULLANICI YÜKLEME + ADMİN KULLANICI SİLME
--
-- İSTEK: admin, kurum yöneticisi ve bireysel koç kullanıcıları
-- Excel'den toplu yükleyebilsin. Ayrıca admin kullanıcı silebilsin.
--
-- ── NEDEN HESAP AÇMIYORUZ, DAVET YAZIYORUZ ──────────────────────
-- Tarayıcı auth hesabı AÇAMAZ: supabase.auth.admin.createUser
-- service_role anahtarı istiyor ve o anahtar istemciye konulamaz
-- (konulsa herkes herkesin verisini okurdu). Render'daki sunucuya
-- yetkili bir uç eklenebilirdi ama o uç ele geçirilirse bütün
-- kullanıcı tabanı açılır.
--
-- Onun yerine yüklenen satırlar DAVET kaydı oluyor. Kişi kendi
-- e-postasıyla kaydolduğunda kayıt tetikleyicisi daveti buluyor ve
-- şunları KENDİLİĞİNDEN kuruyor:
--
--   • rolü            (öğrenci / veli / koç)
--   • onay durumu     ('onaylandi' — admin tek tek onaylamıyor)
--   • kurumu
--   • koç bağlantısı  (teacher_students)
--   • veli-öğrenci bağı (family_links, iki yönde de)
--   • öğrenci profili (sınıf, okul, telefon, veli bilgileri)
--
-- Yani Excel bugün 5 el işini (kaydol → onayla → rol ver → veli bağla
-- → koça bağla) tek yüklemeye indiriyor; kişinin kendi şifresini
-- belirlemesi ve KVKK onayını kendi vermesi korunuyor.
--
-- ── KİM KİMİ DAVET EDEBİLİR ─────────────────────────────────────
--   admin            → öğrenci, veli, koç · istediği kuruma
--   kurum yöneticisi → öğrenci, veli, koç · YALNIZ kendi kurumuna
--   bireysel koç     → öğrenci, veli      · kendi kurumuna, kendine bağlı
--
-- Kurum yöneticisinin koç davet edebilmesi bilinçli: `kuruma_koc_ekle`
-- ile zaten var olan koçu kurumuna alabiliyordu, etkisi kendi
-- kurumuyla sınırlı kalıyor.
--
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- ============================================================


-- ------------------------------------------------------------
-- 1) Davet tablosu
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.davetler (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eposta        TEXT NOT NULL,
  ad            TEXT NOT NULL,
  rol           TEXT NOT NULL,
  -- Öğrenci satırında: kaydolunca bağlanacağı veli / koç.
  -- E-posta olarak saklanıyor çünkü o kişiler henüz kayıtlı olmayabilir.
  veli_epostasi TEXT,
  koc_epostasi  TEXT,
  -- Öğrenci profiline geçecek alanlar (sınıf, okul, telefon, veli adı…)
  profil        JSONB NOT NULL DEFAULT '{}'::jsonb,
  kurum_id      UUID REFERENCES public.kurumlar(id) ON DELETE CASCADE,
  davet_eden    UUID REFERENCES public.users(id)    ON DELETE SET NULL,
  durum         TEXT NOT NULL DEFAULT 'bekliyor',
  kullanan_id   UUID REFERENCES public.users(id)    ON DELETE SET NULL,
  kullanildi_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT davet_rol_check   CHECK (rol   = ANY (ARRAY['student','parent','teacher'])),
  CONSTRAINT davet_durum_check CHECK (durum = ANY (ARRAY['bekliyor','kullanildi','iptal']))
);

-- Aynı e-postaya aynı anda İKİ bekleyen davet olamaz: olsaydı kişi
-- kaydolduğunda hangisinin uygulanacağı rastgele olurdu. Kullanılmış
-- ve iptal edilmiş davetler kısıtın dışında — kayıt olarak duruyorlar.
CREATE UNIQUE INDEX IF NOT EXISTS uq_davet_bekleyen
  ON public.davetler (lower(trim(eposta))) WHERE durum = 'bekliyor';

CREATE INDEX IF NOT EXISTS idx_davet_kurum ON public.davetler (kurum_id);
CREATE INDEX IF NOT EXISTS idx_davet_eden  ON public.davetler (davet_eden);
-- Veli kaydolduğunda "beni veli olarak gösteren öğrenciler" taranıyor.
CREATE INDEX IF NOT EXISTS idx_davet_veli
  ON public.davetler (lower(trim(veli_epostasi))) WHERE veli_epostasi IS NOT NULL;

ALTER TABLE public.davetler ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies
           WHERE schemaname = 'public' AND tablename = 'davetler' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.davetler', r.policyname);
  END LOOP;
END $$;

-- YALNIZ OKUMA politikası var. Yazma tamamen RPC'lerde: davet yazmak
-- "şu kişi şu rolle, şu kuruma, onaylı olarak girsin" demek. Bunu RLS
-- ile açmak, yetkinin satır içeriğine bakılarak denetlenmesi demekti;
-- tek tek fonksiyonlarda denetlemek daha dar.
CREATE POLICY "Daveti ilgilisi gorur" ON public.davetler
  FOR SELECT TO authenticated
  USING (
    admin_mi()
    OR davet_eden = auth.uid()
    OR (kurum_id IS NOT NULL AND kurum_id = kurumum() AND kurum_yoneticisi_mi())
  );


-- ------------------------------------------------------------
-- 2) Toplu davet yazma
--
-- Satırlar JSONB dizisi olarak geliyor; her satır için ne olduğu
-- TEK TEK geri dönüyor. İçe aktarmanın en can sıkıcı hâli "40 satır
-- yükledim, 31'i girdi, hangileri girmedi bilmiyorum" — o yüzden
-- sonuç satır satır raporlanıyor.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.toplu_davet(
  p_satirlar JSONB,
  p_kurum    UUID DEFAULT NULL       -- yalnız admin için anlamlı
)
RETURNS TABLE (eposta TEXT, sonuc TEXT, aciklama TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_ben       UUID    := auth.uid();
  v_admin     BOOLEAN := admin_mi();
  v_yonetici  BOOLEAN := kurum_yoneticisi_mi();
  v_ogretmen  BOOLEAN := ogretmen_mi();
  v_kurumum   UUID    := kurumum();
  v_benim_ep  TEXT;
  s           JSONB;
  v_ep        TEXT;
  v_ad        TEXT;
  v_rol       TEXT;
  v_veli      TEXT;
  v_koc       TEXT;
  v_kurum     UUID;
  v_profil    JSONB;
  v_mevcut    UUID;
BEGIN
  IF v_ben IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadi.' USING ERRCODE = '42501';
  END IF;
  IF NOT (v_admin OR v_yonetici OR v_ogretmen) THEN
    RAISE EXCEPTION 'Toplu yukleme yalnizca yoneticiye ve koca acik.'
      USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(p_satirlar) <> 'array' THEN
    RAISE EXCEPTION 'Satirlar bir dizi olmali.' USING ERRCODE = '22023';
  END IF;
  -- Tek seferde yüklenebilecek üst sınır: kazara 50 000 satırlık bir
  -- yapıştırma veritabanını kilitlemesin.
  IF jsonb_array_length(p_satirlar) > 500 THEN
    RAISE EXCEPTION 'Tek seferde en cok 500 satir yuklenebilir.' USING ERRCODE = '22023';
  END IF;

  SELECT lower(trim(u.email)) INTO v_benim_ep FROM users u WHERE u.id = v_ben;

  -- Hedef kurum: adminin seçtiği, diğerlerinde KENDİ kurumu.
  -- Kurum yöneticisi başka kuruma yazamasın diye parametre yok sayılıyor.
  v_kurum := CASE WHEN v_admin THEN p_kurum ELSE v_kurumum END;

  FOR s IN SELECT * FROM jsonb_array_elements(p_satirlar) LOOP
    v_ep   := lower(trim(COALESCE(s ->> 'eposta', '')));
    v_ad   := NULLIF(trim(COALESCE(s ->> 'ad', '')), '');
    v_rol  := COALESCE(NULLIF(trim(COALESCE(s ->> 'rol', '')), ''), 'student');
    v_veli := lower(NULLIF(trim(COALESCE(s ->> 'veli_epostasi', '')), ''));
    v_koc  := lower(NULLIF(trim(COALESCE(s ->> 'koc_epostasi',  '')), ''));
    v_profil := COALESCE(s -> 'profil', '{}'::jsonb);

    eposta := v_ep;

    -- ── satır doğrulama ──
    IF v_ep = '' OR v_ep !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
      sonuc := 'atlandi'; aciklama := 'E-posta gecersiz.'; RETURN NEXT; CONTINUE;
    END IF;
    IF v_ad IS NULL THEN
      sonuc := 'atlandi'; aciklama := 'Ad bos.'; RETURN NEXT; CONTINUE;
    END IF;
    IF v_rol NOT IN ('student', 'parent', 'teacher') THEN
      sonuc := 'atlandi'; aciklama := 'Taninmayan rol: ' || v_rol; RETURN NEXT; CONTINUE;
    END IF;

    -- ── yetki: bireysel koç öğretmen davet edemez ──
    IF v_rol = 'teacher' AND NOT (v_admin OR v_yonetici) THEN
      sonuc := 'atlandi';
      aciklama := 'Koc davet etmek kurum yoneticisine ve yoneticiye acik.';
      RETURN NEXT; CONTINUE;
    END IF;

    -- Kurumu olmayan bireysel koç kuruma yazamaz ama davet edebilir:
    -- öğrencisi kendisine bağlanır, kurum alanı boş kalır.

    -- ── zaten kayıtlı mı ──
    SELECT u.id INTO v_mevcut FROM users u WHERE lower(trim(u.email)) = v_ep;
    IF v_mevcut IS NOT NULL THEN
      sonuc := 'atlandi';
      aciklama := 'Bu e-posta zaten kayitli; baglantiyi Baglanti Yonetimi ekranindan kurun.';
      RETURN NEXT; CONTINUE;
    END IF;

    -- ── koç ataması ──
    -- Bireysel koç kendi listesine yüklüyor: koç sütunu ne yazarsa
    -- yazsın KENDİSİ atanıyor. Başka koça öğrenci yazabilmek, bir koçun
    -- meslektaşının listesini doldurabilmesi olurdu.
    IF NOT (v_admin OR v_yonetici) THEN
      v_koc := v_benim_ep;
    ELSIF v_koc IS NULL AND v_rol = 'student' AND v_ogretmen THEN
      v_koc := v_benim_ep;          -- yönetici de koçluk yapıyorsa varsayılan kendisi
    END IF;
    IF v_rol <> 'student' THEN
      v_koc := NULL;                -- koç bağı yalnız öğrencide anlamlı
      v_veli := NULL;
    END IF;

    -- ── yaz ──
    -- Bekleyen davet varsa üzerine yazılıyor: aynı listeyi düzeltip
    -- yeniden yüklemek en olağan kullanım.
    UPDATE davetler d SET
      ad = v_ad, rol = v_rol, veli_epostasi = v_veli, koc_epostasi = v_koc,
      profil = v_profil, kurum_id = v_kurum, davet_eden = v_ben, created_at = now()
    WHERE lower(trim(d.eposta)) = v_ep AND d.durum = 'bekliyor'
      AND (v_admin OR d.davet_eden = v_ben OR d.kurum_id = v_kurumum);

    IF FOUND THEN
      sonuc := 'guncellendi'; aciklama := 'Bekleyen davet yenilendi.';
      RETURN NEXT; CONTINUE;
    END IF;

    -- Başkasının bekleyen daveti varsa üstüne yazılmıyor.
    IF EXISTS (SELECT 1 FROM davetler d
               WHERE lower(trim(d.eposta)) = v_ep AND d.durum = 'bekliyor') THEN
      sonuc := 'atlandi';
      aciklama := 'Bu e-posta icin baska bir davet bekliyor.';
      RETURN NEXT; CONTINUE;
    END IF;

    INSERT INTO davetler (eposta, ad, rol, veli_epostasi, koc_epostasi,
                          profil, kurum_id, davet_eden)
    VALUES (v_ep, v_ad, v_rol, v_veli, v_koc, v_profil, v_kurum, v_ben);

    sonuc := 'eklendi'; aciklama := NULL;
    RETURN NEXT;
  END LOOP;
END $fn$;

REVOKE ALL ON FUNCTION public.toplu_davet(JSONB, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toplu_davet(JSONB, UUID) TO authenticated;


-- ------------------------------------------------------------
-- 3) Daveti iptal etme
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.daveti_iptal(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE d RECORD;
BEGIN
  SELECT * INTO d FROM davetler WHERE id = p_id;
  IF d IS NULL THEN
    RAISE EXCEPTION 'Davet bulunamadi.' USING ERRCODE = 'P0001';
  END IF;
  IF d.durum <> 'bekliyor' THEN
    RAISE EXCEPTION 'Yalnizca bekleyen davet iptal edilebilir.' USING ERRCODE = 'P0001';
  END IF;
  IF NOT (admin_mi()
          OR d.davet_eden = auth.uid()
          OR (d.kurum_id IS NOT NULL AND d.kurum_id = kurumum() AND kurum_yoneticisi_mi())) THEN
    RAISE EXCEPTION 'Bu daveti iptal etme yetkiniz yok.' USING ERRCODE = '42501';
  END IF;

  UPDATE davetler SET durum = 'iptal' WHERE id = p_id;
END $fn$;

REVOKE ALL ON FUNCTION public.daveti_iptal(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.daveti_iptal(UUID) TO authenticated;


-- ------------------------------------------------------------
-- 4) Daveti uygulama — kayıt tetikleyicisinden çağrılıyor
--
-- AYRI FONKSİYON: kayıt tetikleyicisinin içinde durmuyor çünkü
-- buradaki her hata, çağıran taraf yakalamazsa auth.users insert'ini
-- geri alır — yani bozuk bir davet kişinin HİÇ kaydolamamasına yol
-- açardı. Çağıran taraf bu çağrıyı EXCEPTION bloğuna alıyor.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.daveti_uygula(p_kisi UUID, p_eposta TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_ep    TEXT := lower(trim(p_eposta));
  d       RECORD;
  v_koc   UUID;
  v_veli  UUID;
  v_kurum UUID;
  r       RECORD;
BEGIN
  SELECT * INTO d FROM davetler
   WHERE lower(trim(eposta)) = v_ep AND durum = 'bekliyor'
   ORDER BY created_at DESC LIMIT 1;

  -- Daveti olmayan kişi normal akışta kalıyor: rolü student,
  -- onay_durumu 'beklemede'. Hiçbir şey yapılmıyor.
  IF d.id IS NULL THEN RETURN; END IF;

  v_kurum := d.kurum_id;

  -- ── rol, onay, kurum ──
  -- UPDATE yapılıyor ama users_rol_kilidi tetikleyicisi admin_mi()
  -- istiyor ve burada oturum YENİ KULLANICININ kendisi. Tetikleyici
  -- bu işlem boyunca kapatılamaz (eşzamanlı kayıtları da etkilerdi),
  -- o yüzden satır tetikleyiciyi atlayacak şekilde değil, kilidin
  -- izin verdiği tek yoldan yazılıyor: kilit yalnız UPDATE'i dinliyor,
  -- INSERT'i değil. Satırı çağıran taraf henüz yazmadı; burada
  -- yazıyoruz ve sonra çağıran ON CONFLICT DO NOTHING ile geçiyor.
  INSERT INTO users (id, email, full_name, role, onay_durumu, kurum_id, kurum_rolu)
  VALUES (p_kisi, p_eposta, d.ad, d.rol, 'onaylandi',
          v_kurum, 'uye')
  ON CONFLICT (id) DO NOTHING;

  -- Kurumsuz davet edilen koça kendi bireysel kurumu açılıyor —
  -- RolYonetimi'nin "her koç kendi kurumu" kuralının aynısı.
  IF d.rol = 'teacher' AND v_kurum IS NULL THEN
    INSERT INTO kurumlar (ad, tur, sahip_id)
    VALUES (d.ad, 'bireysel', p_kisi)
    RETURNING id INTO v_kurum;
    UPDATE users SET kurum_id = v_kurum, kurum_rolu = 'yonetici' WHERE id = p_kisi;
  END IF;

  -- ── öğrenci profili ──
  -- Veli e-postası profilin parçası değil ama profile yazılıyor;
  -- yalnız o doluyken de satır açılmalı.
  IF d.rol = 'student' AND (d.profil <> '{}'::jsonb OR d.veli_epostasi IS NOT NULL) THEN
    INSERT INTO student_profiles (id, grade, school_name, phone,
                                  parent_name, parent_phone, parent_email)
    VALUES (
      p_kisi,
      NULLIF(d.profil ->> 'sinif',        ''),
      NULLIF(d.profil ->> 'okul',         ''),
      NULLIF(d.profil ->> 'telefon',      ''),
      NULLIF(d.profil ->> 'veli_adi',     ''),
      NULLIF(d.profil ->> 'veli_telefonu',''),
      d.veli_epostasi
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- ── koç bağı ──
  IF d.rol = 'student' AND d.koc_epostasi IS NOT NULL THEN
    SELECT u.id INTO v_koc FROM users u
     WHERE lower(trim(u.email)) = lower(trim(d.koc_epostasi))
       AND u.role IN ('teacher', 'admin');
    IF v_koc IS NOT NULL THEN
      INSERT INTO teacher_students (teacher_id, student_id, created_by, durum)
      VALUES (v_koc, p_kisi, d.davet_eden, 'onaylandi')
      ON CONFLICT (teacher_id, student_id) DO NOTHING;
    END IF;
  END IF;

  -- ── veli bağı: ÖĞRENCİ önce kaydolduysa ──
  -- veli_bagi_kur() çağrılmıyor: o fonksiyon auth.uid() üzerinden
  -- yetki arıyor, burada oturum yeni kullanıcının kendisi ve yetkisi
  -- yok. Yetkiyi davetin kendisi veriyor (davet_eden kayıtlı).
  IF d.rol = 'student' AND d.veli_epostasi IS NOT NULL THEN
    SELECT u.id INTO v_veli FROM users u
     WHERE lower(trim(u.email)) = lower(trim(d.veli_epostasi)) AND u.role = 'parent';
    IF v_veli IS NOT NULL THEN
      INSERT INTO family_links (parent_id, student_id)
      VALUES (v_veli, p_kisi) ON CONFLICT (parent_id, student_id) DO NOTHING;
    END IF;
  END IF;

  -- ── veli bağı: VELİ önce kaydolduysa ──
  -- Kayıt sırası bilinmiyor. Veli kaydolduğunda, onu veli olarak
  -- gösteren bütün öğrenci davetleri taranıyor; kaydolmuş olanlara
  -- bağ kuruluyor. Durum süzgeci YOK: öğrenci daha önce kaydolup
  -- davetini 'kullanildi' yapmış olabilir.
  IF d.rol = 'parent' THEN
    FOR r IN
      SELECT u.id AS ogrenci
        FROM davetler od
        JOIN users u ON lower(trim(u.email)) = lower(trim(od.eposta)) AND u.role = 'student'
       WHERE od.rol = 'student' AND lower(trim(od.veli_epostasi)) = v_ep
    LOOP
      INSERT INTO family_links (parent_id, student_id)
      VALUES (p_kisi, r.ogrenci) ON CONFLICT (parent_id, student_id) DO NOTHING;
    END LOOP;
  END IF;

  UPDATE davetler
     SET durum = 'kullanildi', kullanan_id = p_kisi, kullanildi_at = now()
   WHERE id = d.id;

  -- Davet eden kişiye haber: listesine kimin katıldığını görsün.
  IF d.davet_eden IS NOT NULL THEN
    PERFORM bildirim_ekle(d.davet_eden, 'kayit',
      d.ad || ' kaydoldu',
      'Davet ettiğiniz kişi hesabını açtı ve listenize eklendi.', p_kisi);
  END IF;
END $fn$;

REVOKE ALL ON FUNCTION public.daveti_uygula(UUID, TEXT) FROM PUBLIC, anon, authenticated;


-- ------------------------------------------------------------
-- 5) Kayıt tetikleyicisi — daveti uygula, yoksa eski davranış
--
-- hesap_onayi_migration.sql'deki sürümün üzerine yazıyor. Oradaki
-- mantık (rol doğrulama, talep_rol, yöneticiye bildirim) AYNEN
-- duruyor; önüne davet kontrolü ekleniyor.
-- ------------------------------------------------------------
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
  -- auth.users insert'ini geri alır ve kişi hiç kaydolamaz. Bozuk bir
  -- davet, kaydın tamamını engellemek yerine yok sayılıyor; kişi
  -- normal akışta (öğrenci, onay bekler) devam ediyor ve yönetici
  -- durumu onay ekranında görüyor.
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

  -- ── davetsiz kayıt: eski akış ──
  v_istenen := COALESCE(NEW.raw_user_meta_data ->> 'role', 'student');
  v_rol := v_istenen;
  IF v_rol NOT IN ('student', 'parent') THEN
    v_rol := 'student';
  END IF;
  v_talep := CASE WHEN v_istenen <> v_rol THEN v_istenen END;
  v_ad := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), NEW.email);

  INSERT INTO public.users (id, email, full_name, role, talep_rol)
  VALUES (NEW.id, NEW.email, v_ad, v_rol, v_talep)
  ON CONFLICT (id) DO NOTHING;

  PERFORM bildirim_ekle(
    u.id, 'kayit', 'Yeni kayıt: ' || v_ad,
    CASE WHEN v_talep = 'teacher'
         THEN 'Öğretmen olarak kaydolmak istiyor. Onayınızı bekliyor.'
         ELSE 'Yeni hesap onayınızı bekliyor.' END,
    NEW.id
  )
  FROM public.users u WHERE u.role = 'admin';

  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.yeni_kullanici_olustur();


-- ------------------------------------------------------------
-- 6) ADMİN KULLANICI SİLME
--
-- Bugüne kadar silme yalnızca Supabase panelinden yapılabiliyordu
-- (kullanici_silme_migration.sql). public.users zaten auth.users'tan
-- CASCADE geliyor, yani auth satırını silmek her şeyi götürüyor —
-- eksik olan, bunu UYGULAMADAN yapabilmekti.
--
-- hesabimi_sil() ile aynı gövde; farkı hedefin başkası olması ve
-- yetkinin denetlenmesi.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.kullanici_sil(p_kisi UUID)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $fn$
DECLARE hedef RECORD;
BEGIN
  IF NOT admin_mi() THEN
    RAISE EXCEPTION 'Kullanici silme yalnizca yoneticiye acik.' USING ERRCODE = '42501';
  END IF;
  IF p_kisi = auth.uid() THEN
    RAISE EXCEPTION 'Kendi hesabinizi buradan silemezsiniz; Hesabimi Sil ekranini kullanin.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT u.id, u.full_name, u.email, u.role INTO hedef
    FROM users u WHERE u.id = p_kisi;
  IF hedef IS NULL THEN
    RAISE EXCEPTION 'Kullanici bulunamadi.' USING ERRCODE = 'P0001';
  END IF;

  -- Yönetici yöneticiyi silemiyor. Silebilseydi iki yöneticiden biri
  -- diğerini atıp sistemi tek başına devralabilirdi; ikinci yönetici
  -- zaten bilerek SQL'den açılıyor, kapatılması da öyle olmalı.
  IF hedef.role = 'admin' THEN
    RAISE EXCEPTION 'Yonetici hesabi uygulamadan silinemez.' USING ERRCODE = 'P0001';
  END IF;

  -- Denetim kaydı ELLE yazılıyor: users üzerindeki audit tetikleyicisi
  -- auth.users silinmesiyle tetiklenen CASCADE sırasında da çalışır ama
  -- `kim` alanı o anda güvenilir değil. Silmeden önce, silen kişi
  -- belliyken yazmak kaydı kesinleştiriyor.
  INSERT INTO audit_log (tablo, kayit_id, islem, kim, eski_veri)
  VALUES ('users', p_kisi, 'DELETE', auth.uid(), to_jsonb(hedef));

  -- Bekleyen daveti varsa kapat: kişi silindikten sonra aynı e-postayla
  -- yeniden kaydolan biri eski daveti devralmasın.
  UPDATE davetler SET durum = 'iptal'
   WHERE lower(trim(eposta)) = lower(trim(hedef.email)) AND durum = 'bekliyor';

  -- Depo dosyalarına dokunulmuyor — gerekçesi hesap_silme_migration.sql'de:
  -- storage.objects DELETE'i tetikleyici reddediyor ve o hata bütün
  -- işlemi geri alırdı. Sahipsiz dosyaları araclar/depo_bakim.py topluyor.
  DELETE FROM auth.users WHERE id = p_kisi;

  RETURN hedef.full_name;
END $fn$;

REVOKE ALL ON FUNCTION public.kullanici_sil(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kullanici_sil(UUID) TO authenticated;


-- ------------------------------------------------------------
-- 7) Davet tablosuna denetim kaydı
-- ------------------------------------------------------------
DROP TRIGGER IF EXISTS davetler_denetim ON public.davetler;
CREATE TRIGGER davetler_denetim
  AFTER INSERT OR UPDATE OR DELETE ON public.davetler
  FOR EACH ROW EXECUTE FUNCTION audit_kaydet();


-- ============================================================
-- DOĞRULAMA
--
-- 1) Tablo ve kısıt:
--      SELECT count(*) FROM davetler;                       -- 0
--      SELECT indexname FROM pg_indexes
--       WHERE tablename = 'davetler';                       -- 4 indeks
--
-- 2) Politika — yalnız SELECT olmalı, yazma politikası OLMAMALI:
--      SELECT policyname, cmd FROM pg_policies
--       WHERE tablename = 'davetler';
--
-- 3) Fonksiyon yetkileri — anon/PUBLIC görünmemeli:
--      SELECT routine_name, grantee, privilege_type
--        FROM information_schema.role_routine_grants
--       WHERE routine_name IN ('toplu_davet','daveti_iptal',
--                              'daveti_uygula','kullanici_sil');
--      -- daveti_uygula HİÇ görünmemeli (yalnız tetikleyici çağırıyor)
--
-- 4) Uçtan uca deneme (test e-postasıyla):
--      SELECT * FROM toplu_davet('[
--        {"eposta":"deneme.ogrenci@ornek.com","ad":"Deneme Ogrenci",
--         "rol":"student","veli_epostasi":"deneme.veli@ornek.com",
--         "profil":{"sinif":"12","okul":"Ornek Lisesi"}},
--        {"eposta":"deneme.veli@ornek.com","ad":"Deneme Veli","rol":"parent"}
--      ]'::jsonb);
--      -- iki satır da 'eklendi' dönmeli
--
--    Sonra iki hesabı uygulamadan açın (hangi sırayla olursa olsun):
--      SELECT u.email, u.role, u.onay_durumu FROM users u
--       WHERE u.email LIKE 'deneme.%';        -- onaylandi, dogru roller
--      SELECT v.email AS veli, o.email AS ogrenci
--        FROM family_links f
--        JOIN users v ON v.id = f.parent_id
--        JOIN users o ON o.id = f.student_id
--       WHERE o.email LIKE 'deneme.%';        -- bağ kurulmuş olmalı
--      SELECT durum FROM davetler
--       WHERE eposta LIKE 'deneme.%';          -- iki satır 'kullanildi'
--
--    Temizlik — silmeyi de sınar:
--      SELECT kullanici_sil(id) FROM users WHERE email LIKE 'deneme.%';
--
-- 5) Yetki sınırı: bireysel koç hesabıyla rol "teacher" göndermeyi
--    deneyin, satır 'atlandi' dönmeli.
-- ============================================================
