-- ============================================================
-- Migration: saklama süresi temizliği mesaj eklerini de temizleyebilsin
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── NE OLDU ─────────────────────────────────────────────────
-- 25 Aralık 2026'da saklama süresi işletildi: 282 dosya depodan
-- silindi ve kayıtlardaki bağlantıları temizlendi. İki MESAJ kaydında
-- temizlik başarısız oldu:
--
--   HATA messages ...: P0001 Gonderilmis mesajin ekleri degistirilemez.
--
-- Betik "komutu tekrar çalıştırın" diyor ama tekrar çalıştırmak da
-- aynı hatayı veriyor — kilit kalıcı. Yani dosyalar depodan gitti,
-- o iki mesaj ise hâlâ olmayan dosyaları gösteriyor. Bağlantının
-- temizlenmesinin sebebi tam da buydu: arayüz olmayan bir fotoğrafı
-- göstermeye çalışıyor ve kullanıcı dosyanın bozulduğunu sanıyor.
--
-- ── KİLİT HAKLI, AMA ÇOK GENİŞ ──────────────────────────────
-- `mesaj_metnini_koru()` gönderilmiş mesajın eklerini korumakta
-- haklı: korunmasaydı ALICI, karşı tarafın gönderdiği eki silebilir
-- ya da değiştirebilirdi. Korunması gereken şey bu.
--
-- Saklama temizliği ise başka bir şey: dosya ZATEN silindi, geriye
-- kalan ölü bağlantıyı kaldırmak mesajı değiştirmek değil, kaydı
-- gerçekle tutarlı hâle getirmek.
--
-- ── KAPI NEDEN BU KADAR DAR ─────────────────────────────────
-- İzin iki koşula birden bağlı:
--
--   1. Oturumda `app.saklama_temizligi = 'evet'` ayarı olacak. Bunu
--      yalnız aşağıdaki işlev kuruyor ve `set_config(..., true)` ile
--      İŞLEME ÖZEL kuruyor — işlem bitince düşüyor. İstemci bu ayarı
--      REST üzerinden kuramıyor.
--   2. Yeni dizi eskinin ALT KÜMESİ olacak: ekleme ve değiştirme hâlâ
--      yasak. Yani kapıdan geçen biri bile ek EKLEYEMİYOR; en fazla
--      çıkarabiliyor, o da temizliğin zaten yaptığı şey.
--
-- Aynı kalıp `hedef_gorselleri`nde de var (K.2): denetim alanlarını
-- kilitleyen tetikleyici, kaldırma işlevine oturum ayarıyla izin
-- veriyor.
-- ============================================================

-- ── 1. KİLİT, DAR BİR KAPIYLA ───────────────────────────────
-- Gövde `mesaj_dosya_migration.sql`den birebir; tek fark `dosyalar`
-- dalındaki istisna.
CREATE OR REPLACE FUNCTION public.mesaj_metnini_koru()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $fn$
DECLARE
  v_temizlik BOOLEAN;
  v_sadece_cikarma BOOLEAN;
BEGIN
  IF NEW.content IS DISTINCT FROM OLD.content THEN
    RAISE EXCEPTION 'Gonderilmis mesajin metni degistirilemez.';
  END IF;

  IF NEW.dosyalar IS DISTINCT FROM OLD.dosyalar THEN
    v_temizlik := COALESCE(current_setting('app.saklama_temizligi', true), '') = 'evet';

    -- Yeni dizinin HER ögesi eskide de var mı? Varsa yapılan iş
    -- yalnızca çıkarma. NULL ve boş dizi de bu tanıma giriyor.
    v_sadece_cikarma := NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(NEW.dosyalar, '[]'::jsonb)) e
       WHERE NOT (COALESCE(OLD.dosyalar, '[]'::jsonb) @> jsonb_build_array(e.value))
    );

    IF NOT (v_temizlik AND v_sadece_cikarma) THEN
      RAISE EXCEPTION 'Gonderilmis mesajin ekleri degistirilemez.';
    END IF;
  END IF;

  IF NEW.sender_id IS DISTINCT FROM OLD.sender_id
     OR NEW.receiver_id IS DISTINCT FROM OLD.receiver_id THEN
    RAISE EXCEPTION 'Mesajin taraflari degistirilemez.';
  END IF;

  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS mesaj_metin_kilidi ON messages;
CREATE TRIGGER mesaj_metin_kilidi
  BEFORE UPDATE ON messages
  FOR EACH ROW EXECUTE FUNCTION public.mesaj_metnini_koru();

-- ── 2. TEMİZLİK İŞLEVİ ──────────────────────────────────────
-- Kalan diziyi ÇAĞIRAN hesaplıyor: hangi `url` değerinin hangi depo
-- yoluna denk geldiğini betik zaten biliyor (dosyalar tarihsel olarak
-- hem tam adres hem düz yol taşıyabiliyor) ve o mantığı SQL'e ikinci
-- kez yazmak iki ayrı doğruluk demekti. Güvenliği sağlayan şey
-- tetikleyicideki "yalnız çıkarma" kuralı: çağıran ne gönderirse
-- göndersin ek EKLEYEMİYOR.
CREATE OR REPLACE FUNCTION public.mesaj_eklerini_temizle(p_id UUID, p_kalan JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  -- İŞLEME ÖZEL: üçüncü argüman true, yani işlem bitince düşüyor ve
  -- sonraki isteklere sızmıyor.
  PERFORM set_config('app.saklama_temizligi', 'evet', true);

  UPDATE messages
     SET dosyalar = COALESCE(p_kalan, '[]'::jsonb)
   WHERE id = p_id
     AND dosyalar IS DISTINCT FROM COALESCE(p_kalan, '[]'::jsonb);

  RETURN FOUND;
END $fn$;

-- Yalnız servis anahtarı çağırabiliyor. Betik onunla çalışıyor;
-- uygulamanın hiçbir yerinden erişilmiyor.
REVOKE ALL     ON FUNCTION public.mesaj_eklerini_temizle(UUID, JSONB)
               FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.mesaj_eklerini_temizle(UUID, JSONB)
               TO service_role;

COMMENT ON FUNCTION public.mesaj_eklerini_temizle(UUID, JSONB) IS
  'Saklama süresi temizliği: silinmiş dosyaların bağlantısını mesajdan '
  'çıkarır. Yalnız servis anahtarı çağırabilir; tetikleyici ekleme ve '
  'değiştirmeyi yine de reddediyor.';


-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- Var olan bir mesaj kullanılıyor; özgün ekleri sonunda geri yazılıyor.
-- ------------------------------------------------------------
DROP TABLE IF EXISTS _mesaj_temizlik_sonucu;
CREATE TEMP TABLE _mesaj_temizlik_sonucu (sonuc TEXT);

DO $test$
DECLARE
  kobay UUID; ozgun JSONB; v JSONB;
  red BOOLEAN; gecen INT := 0;
BEGIN
  SELECT id, dosyalar INTO kobay, ozgun
    FROM messages
   WHERE dosyalar IS NOT NULL AND jsonb_array_length(dosyalar) > 0
   ORDER BY created_at LIMIT 1;

  IF kobay IS NULL THEN
    INSERT INTO _mesaj_temizlik_sonucu VALUES ('ATLANDI - ekli mesaj yok');
    RETURN;
  END IF;

  -- a) DÜZ GÜNCELLEME HÂLÂ REDDEDİLİYOR (kilit duruyor)
  red := false;
  BEGIN
    UPDATE messages SET dosyalar = '[]'::jsonb WHERE id = kobay;
  EXCEPTION WHEN OTHERS THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA a: kilit acilmis, duz guncelleme gecti'; END IF;
  gecen := gecen + 1;

  -- b) temizlik işlevi geçiyor
  PERFORM mesaj_eklerini_temizle(kobay, '[]'::jsonb);
  SELECT dosyalar INTO v FROM messages WHERE id = kobay;
  IF v <> '[]'::jsonb THEN RAISE EXCEPTION 'SINAMA b: temizlik yazmadi (%)', v; END IF;
  gecen := gecen + 1;

  -- c) EKLEME işlevden bile geçmiyor: "yalnız çıkarma" kuralı
  red := false;
  BEGIN
    PERFORM mesaj_eklerini_temizle(kobay, ozgun);   -- boştan doluya = ekleme
  EXCEPTION WHEN OTHERS THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA c: islev uzerinden ek EKLENDI'; END IF;
  gecen := gecen + 1;

  -- d) oturum ayarı işlem dışına sızmıyor
  IF COALESCE(current_setting('app.saklama_temizligi', true), '') = 'evet' THEN
    RAISE EXCEPTION 'SINAMA d: oturum ayari islem disina sizdi';
  END IF;
  gecen := gecen + 1;

  -- ── GERİ YAZMA ──────────────────────────────────────────
  -- Ekleme tetikleyiciden geçmiyor, o yüzden kilit geçici olarak
  -- devre dışı bırakılıyor. Sınama kobayın ekini SİLDİ; geri
  -- yazmamak gerçek bir mesajı eksik bırakmak olurdu.
  ALTER TABLE messages DISABLE TRIGGER mesaj_metin_kilidi;
  UPDATE messages SET dosyalar = ozgun WHERE id = kobay;
  ALTER TABLE messages ENABLE TRIGGER mesaj_metin_kilidi;

  SELECT dosyalar INTO v FROM messages WHERE id = kobay;
  IF v IS DISTINCT FROM ozgun THEN
    RAISE EXCEPTION 'SINAMA: kobayin ekleri geri yazilamadi';
  END IF;
  gecen := gecen + 1;

  INSERT INTO _mesaj_temizlik_sonucu VALUES (format('GECTI - %s sinama', gecen));
END $test$;

SELECT sonuc AS "mesaj_saklama_temizligi" FROM _mesaj_temizlik_sonucu;
