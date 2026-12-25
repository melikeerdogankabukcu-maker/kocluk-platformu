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

    -- Yeni dizinin her ögesi ya eskide VAR ya da bir MEZAR TAŞI.
    -- Mezar taşı: adı duran, adresi OLMAYAN iz. Gerçek bir ek
    -- eklemek hâlâ imkânsız, çünkü `url` taşıyan yeni öge geçmiyor.
    v_sadece_cikarma := NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(NEW.dosyalar, '[]'::jsonb)) e
       WHERE NOT (COALESCE(OLD.dosyalar, '[]'::jsonb) @> jsonb_build_array(e.value))
         AND NOT (e.value ->> 'suresi_doldu' = 'true' AND NOT (e.value ? 'url'))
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
DECLARE
  v_eski  JSONB;
  v_metin TEXT;
  v_kalan JSONB;
  v_yazdi BOOLEAN;
BEGIN
  SELECT dosyalar, content INTO v_eski, v_metin FROM messages WHERE id = p_id;
  IF NOT FOUND THEN RETURN false; END IF;

  v_kalan := COALESCE(p_kalan, '[]'::jsonb);

  -- ── MEZAR TAŞI ──────────────────────────────────────────
  -- `mesaj_bos_olamaz` kısıtı: metin boşsa en az bir ek olacak.
  -- FOTOĞRAFTAN İBARET bir mesajın ekini tamamen kaldırmak kaydı
  -- boşaltırdı ve kısıt reddederdi — 25 Aralık'ta tam bu oldu
  -- (23514). Veritabanında bugün böyle 3 mesaj var.
  --
  -- Kaydı silmek de seçenek değil: saklama kuralının tamamı "kayıt
  -- kalır, yalnız fotoğraf gider" üzerine kurulu.
  --
  -- O yüzden kaldırılan her ek için adı duran, ADRESİ OLMAYAN bir iz
  -- bırakılıyor. Kayıt ayakta kalıyor, kısıt sağlanıyor ve arayüz
  -- bozuk bir görsel yerine "saklama süresi doldu" diyebiliyor.
  IF COALESCE(btrim(v_metin), '') = '' AND jsonb_array_length(v_kalan) = 0 THEN
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
             'ad', COALESCE(d.value ->> 'ad', 'Fotoğraf'),
             'suresi_doldu', true)), '[]'::jsonb)
      INTO v_kalan
      FROM jsonb_array_elements(COALESCE(v_eski, '[]'::jsonb)) d;
  END IF;

  -- ── BAYRAK: AÇ, YAZ, KAPAT ──────────────────────────────
  -- `set_config(..., true)` İŞLEM kapsamı demek, işlev kapsamı değil.
  -- Canlıda ölçüldü (26 Ara): aynı işlemde işlevden sonra da duruyor,
  -- YENİ işlemde boş. Yani PostgREST üzerinden (her istek ayrı işlem)
  -- istekler arasına sızmıyor.
  --
  -- Ama aynı işlem içinde asılı kalması keskin bir kenar: işlevden
  -- sonra gelen bir UPDATE ek kilidini atlayabilirdi. Bugün böyle bir
  -- çağrı yolu yok, yarın olursa sessizce açılırdı. Bir satırla
  -- kapanıyor.
  PERFORM set_config('app.saklama_temizligi', 'evet', true);

  UPDATE messages
     SET dosyalar = v_kalan
   WHERE id = p_id
     AND dosyalar IS DISTINCT FROM v_kalan;

  v_yazdi := FOUND;

  -- Hata çıkarsa buraya gelinmiyor; ama o durumda işlem de düşüyor,
  -- yani sonraki ifade zaten çalışamıyor.
  PERFORM set_config('app.saklama_temizligi', '', true);

  RETURN v_yazdi;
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
  metinli UUID; metinsiz UUID; ozgun JSONB; ozgun2 JSONB; v JSONB;
  red BOOLEAN; gecen INT := 0;
BEGIN
  -- İki ayrı kobay: davranış metnin dolu olup olmamasına göre
  -- DEĞİŞİYOR (mesaj_bos_olamaz kısıtı), tek kobayla ikisi birden
  -- sınanamaz.
  SELECT id, dosyalar INTO metinli, ozgun
    FROM messages
   WHERE jsonb_array_length(COALESCE(dosyalar, '[]'::jsonb)) > 0
     AND COALESCE(btrim(content), '') <> ''
   ORDER BY created_at LIMIT 1;

  SELECT id, dosyalar INTO metinsiz, ozgun2
    FROM messages
   WHERE jsonb_array_length(COALESCE(dosyalar, '[]'::jsonb)) > 0
     AND COALESCE(btrim(content), '') = ''
   ORDER BY created_at LIMIT 1;

  IF metinli IS NULL AND metinsiz IS NULL THEN
    INSERT INTO _mesaj_temizlik_sonucu VALUES ('ATLANDI - ekli mesaj yok');
    RETURN;
  END IF;

  -- ── ÖN KOŞUL KURALI ─────────────────────────────────────
  -- "Reddedilmeli" diyen her adım, önce GERÇEKTEN BİR DEĞİŞİKLİK
  -- denediğini doğrulamalı. Aynı değeri yazmak `IS DISTINCT FROM`'u
  -- false bırakıyor, tetikleyicinin dosyalar dalı HİÇ çalışmıyor ve
  -- güncelleme sessizce geçiyor — sınama da "kilit açılmış" diye
  -- yanlış alarm veriyor. 26 Aralık'ta tam bu oldu.
  SELECT dosyalar INTO v FROM messages WHERE id = COALESCE(metinli, metinsiz);
  IF v IS NOT DISTINCT FROM '[]'::jsonb THEN
    RAISE EXCEPTION 'SINAMA a: on kosul yok — kobayin eki zaten bos';
  END IF;

  -- a) DÜZ GÜNCELLEME HÂLÂ REDDEDİLİYOR (kilit duruyor)
  red := false;
  BEGIN
    UPDATE messages SET dosyalar = '[]'::jsonb
     WHERE id = COALESCE(metinli, metinsiz);
  EXCEPTION WHEN OTHERS THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA a: kilit acilmis, duz guncelleme gecti'; END IF;
  gecen := gecen + 1;

  -- b) METİNLİ mesajda ek tamamen kalkıyor
  IF metinli IS NOT NULL THEN
    PERFORM mesaj_eklerini_temizle(metinli, '[]'::jsonb);
    SELECT dosyalar INTO v FROM messages WHERE id = metinli;
    IF v <> '[]'::jsonb THEN
      RAISE EXCEPTION 'SINAMA b: metinli mesajda ek kalkmadi (%)', v;
    END IF;
    gecen := gecen + 1;
  END IF;

  -- c) METİNSİZ mesajda MEZAR TAŞI kalıyor — kısıt düşmüyor
  IF metinsiz IS NOT NULL THEN
    PERFORM mesaj_eklerini_temizle(metinsiz, '[]'::jsonb);
    SELECT dosyalar INTO v FROM messages WHERE id = metinsiz;
    IF jsonb_array_length(v) = 0 THEN
      RAISE EXCEPTION 'SINAMA c: metinsiz mesaj bosaltildi, kisit dusmeliydi';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(v) e
                WHERE e.value ? 'url' OR e.value ->> 'suresi_doldu' IS DISTINCT FROM 'true') THEN
      RAISE EXCEPTION 'SINAMA c: iz mezar tasi degil (%)', v;
    END IF;
    gecen := gecen + 1;
  END IF;

  -- d) EKLEME işlevden bile geçmiyor: "yalnız çıkarma" kuralı
  SELECT dosyalar INTO v FROM messages WHERE id = COALESCE(metinli, metinsiz);
  IF v IS NOT DISTINCT FROM COALESCE(ozgun, ozgun2) THEN
    RAISE EXCEPTION 'SINAMA d: on kosul yok — eklenecek bir sey kalmamis';
  END IF;

  red := false;
  BEGIN
    PERFORM mesaj_eklerini_temizle(COALESCE(metinli, metinsiz),
                                   COALESCE(ozgun, ozgun2));
  EXCEPTION WHEN OTHERS THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA d: islev uzerinden ek EKLENDI'; END IF;
  gecen := gecen + 1;

  -- e) İŞLEV ARKASINDA BAYRAK BIRAKMIYOR
  -- Bu sınamanın ilk hâli "işlem dışına sızmıyor" diyordu ve yanlıştı:
  -- göç tek işlemde çalışıyor, `set_config(..., true)` da işlem
  -- kapsamlı — elbette duruyordu. Ölçülen şey artık doğru olan:
  -- işlev kendi arkasını topluyor mu.
  IF COALESCE(current_setting('app.saklama_temizligi', true), '') <> '' THEN
    RAISE EXCEPTION 'SINAMA e: islev bayragi acik birakti (%)',
      current_setting('app.saklama_temizligi', true);
  END IF;
  gecen := gecen + 1;

  -- e2) BAYRAK KAPANDIKTAN SONRA KİLİT YİNE ÇALIŞIYOR
  -- Burada `[]` yazmak İŞE YARAMAZ: (b) adımı kobayın ekini zaten
  -- boşaltmıştı, yani aynı değeri yazmak hiçbir şeyi değiştirmiyor ve
  -- tetikleyici hiç devreye girmiyor. Gerçek bir değişiklik
  -- deneniyor: ekleri geri yazmak. Bu bir EKLEME, reddedilmeli.
  SELECT dosyalar INTO v FROM messages WHERE id = COALESCE(metinli, metinsiz);
  IF v IS NOT DISTINCT FROM COALESCE(ozgun, ozgun2) THEN
    RAISE EXCEPTION 'SINAMA e2: on kosul yok — deger zaten ozgun halinde';
  END IF;

  red := false;
  BEGIN
    UPDATE messages SET dosyalar = COALESCE(ozgun, ozgun2)
     WHERE id = COALESCE(metinli, metinsiz);
  EXCEPTION WHEN OTHERS THEN red := true; END;
  IF NOT red THEN
    RAISE EXCEPTION 'SINAMA e2: islevden sonra kilit acik kalmis';
  END IF;
  gecen := gecen + 1;

  -- ── GERİ YAZMA ──────────────────────────────────────────
  -- Ekleme tetikleyiciden geçmiyor, o yüzden kilit geçici olarak
  -- devre dışı. Sınama kobayların ekini SİLDİ; geri yazmamak gerçek
  -- mesajları eksik bırakmak olurdu.
  ALTER TABLE messages DISABLE TRIGGER mesaj_metin_kilidi;
  IF metinli  IS NOT NULL THEN UPDATE messages SET dosyalar = ozgun  WHERE id = metinli;  END IF;
  IF metinsiz IS NOT NULL THEN UPDATE messages SET dosyalar = ozgun2 WHERE id = metinsiz; END IF;
  ALTER TABLE messages ENABLE TRIGGER mesaj_metin_kilidi;

  IF metinli IS NOT NULL THEN
    SELECT dosyalar INTO v FROM messages WHERE id = metinli;
    IF v IS DISTINCT FROM ozgun THEN RAISE EXCEPTION 'SINAMA: metinli kobay geri yazilamadi'; END IF;
  END IF;
  IF metinsiz IS NOT NULL THEN
    SELECT dosyalar INTO v FROM messages WHERE id = metinsiz;
    IF v IS DISTINCT FROM ozgun2 THEN RAISE EXCEPTION 'SINAMA: metinsiz kobay geri yazilamadi'; END IF;
  END IF;
  gecen := gecen + 1;

  INSERT INTO _mesaj_temizlik_sonucu VALUES (format('GECTI - %s sinama', gecen));
END $test$;

SELECT sonuc AS "mesaj_saklama_temizligi" FROM _mesaj_temizlik_sonucu;
