-- ============================================================
-- Migration: video kitaplığı öğrenciye kapatıldı
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── SORUN ───────────────────────────────────────────────────
-- `video_kaynaklari` ve `kaynak_videolari` okuma politikaları
-- `kurumda_gorunur_mu(sahip_id)` kullanıyordu. O fonksiyonun içinde
-- "onaylı koçum yazdıysa" ve "çocuğumun koçu yazdıysa" dalları var.
-- Sonuç: koç bir oynatma listesini içe aktardığı anda ÖĞRENCİSİ o
-- kaynağın TAMAMINI okuyabiliyordu — kendisine hiçbir video
-- atanmamış olsa bile. Aynı kurumdaki her öğrenci de kurumun bütün
-- koçlarının kitaplığını görebiliyordu.
--
-- Arayüzde görünmüyordu: öğrenci paneli bu tabloları hiç sorgulamıyor.
-- Ama sınır arayüz değil, RLS. Kendi oturum anahtarıyla REST'e istek
-- atan herkes listeyi okuyabilirdi.
--
-- ── NEDEN GENİŞ YAZILMIŞTI ──────────────────────────────────
-- Özgün yorum şöyle diyordu: "öğrenci kendi ödevinin videosunu
-- görmek ZORUNDA, yoksa ödev başlıksız açılır."
--
-- Bu artık geçerli değil (belki hiç olmadı): video ödevi `tasks`
-- satırına BAŞLIĞIYLA ve `video_dis_id` ile yazılıyor
-- (video_odevi_migration.sql), plan bloğu da `video_url`u kendi
-- satırında taşıyor (calisma_plani_migration.sql). Öğrenci paneli
-- yalnız bu iki alanı okuyor. Kaynak tablosuna hiç bakmıyor.
--
-- ── KOÇSUZ ÖĞRENCİ İSTİSNASI ────────────────────────────────
-- Koçu olmayan öğrenci kendi planını kuruyor (rol = "kendi",
-- CalismaPlani.jsx) ve blok formunda video seçebiliyor. Onun
-- seçebilmesi gereken tek şey GÖMÜLÜ kaynak (sahip_id IS NULL),
-- yani platformun ortak içeriği. O dal duruyor.
--
-- ── KURUMDAKİ MESLEKTAŞ ─────────────────────────────────────
-- Aynı kurumdaki başka bir KOÇ kitaplığı görmeye devam ediyor;
-- kurum içi içerik paylaşımı bunun için var. Değişen şey, bu dalın
-- artık ÖĞRENCİYİ ve VELİYİ kapsamaması.
--
-- ── NEDEN AYRI FONKSİYON ────────────────────────────────────
-- `kurumda_gorunur_mu` müfredat (exam_topics) ve hazır programlar
-- tarafından da kullanılıyor. Onları da daraltmak öğrencinin konu
-- listesini ve hazır programları görmesini engellerdi — tam olarak
-- görmesi GEREKEN şeyleri. Video kendi kuralını alıyor.
-- ============================================================

-- ── 1. VİDEO KAYNAĞINA ÖZGÜ GÖRÜNÜRLÜK ──────────────────────
CREATE OR REPLACE FUNCTION public.video_kaynagi_gorunur_mu(p_sahip UUID)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT
       p_sahip IS NULL                  -- gömülü: ortak içerik, koçsuz öğrenci de seçiyor
    OR p_sahip = auth.uid()             -- kendi kitaplığı
    OR admin_mi()                       -- platform yöneticisi
    -- Kurumdaki meslektaş. ogretmen_mi() ŞART: bu dal olmadan
    -- kurumdaki her öğrenci ve veli de kitaplığı okurdu.
    OR (ogretmen_mi() AND ayni_kurumda_mi(p_sahip));
$fn$;

REVOKE ALL     ON FUNCTION public.video_kaynagi_gorunur_mu(UUID) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.video_kaynagi_gorunur_mu(UUID) TO authenticated;

-- ── 2. OKUMA POLİTİKALARI ───────────────────────────────────
-- Yazma politikaları DEĞİŞMİYOR: zaten yalnız sahibi (ve gömülü
-- kaynakta admin) yazabiliyordu.
DROP POLICY IF EXISTS "Video kaynagini gorunur olanlar okur" ON video_kaynaklari;
CREATE POLICY "Video kaynagini gorunur olanlar okur" ON video_kaynaklari
  FOR SELECT TO authenticated USING (video_kaynagi_gorunur_mu(sahip_id));

-- Videolar kaynağın görünürlüğünü miras almaya devam ediyor.
DROP POLICY IF EXISTS "Kaynak videolarini gorunur olanlar okur" ON kaynak_videolari;
CREATE POLICY "Kaynak videolarini gorunur olanlar okur" ON kaynak_videolari
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM video_kaynaklari k
                  WHERE k.id = kaynak_id AND video_kaynagi_gorunur_mu(k.sahip_id)));


-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- ------------------------------------------------------------
-- SQL Editor sorguları TABLO SAHİBİ olarak çalışır ve sahibe RLS
-- UYGULANMAZ; `SET LOCAL ROLE authenticated` olmadan politikalar hiç
-- devreye girmez. RAISE NOTICE görünmediği için sonuç geçici tabloya
-- yazılıp en sonda SATIR olarak dönüyor.
--
-- Sınama GERÇEK bir koç-öğrenci çifti arıyor; yoksa atlıyor. Kendi
-- çiftini kurmuyor çünkü kayıt tetikleyicileri ve onay akışı araya
-- girer ve sınama asıl ölçtüğü şeyden uzaklaşırdı.
DROP TABLE IF EXISTS _video_gizlilik_sonucu;
CREATE TEMP TABLE _video_gizlilik_sonucu (sonuc TEXT);

DO $test$
DECLARE
  koc UUID; ogr UUID; yonetici UUID;
  k_id UUID; g_id UUID;
  n INT; gecen INT := 0;
BEGIN
  SELECT teacher_id, student_id INTO koc, ogr
    FROM teacher_students WHERE durum = 'onaylandi' LIMIT 1;
  IF ogr IS NULL THEN
    INSERT INTO _video_gizlilik_sonucu VALUES
      ('ATLANDI - onayli koc-ogrenci cifti yok, davranis sinanamadi');
    RETURN;
  END IF;
  SELECT id INTO yonetici FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1;

  SET LOCAL ROLE authenticated;

  -- Koç kendi kitaplığını kuruyor
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  INSERT INTO video_kaynaklari (tur, baslik, kanal, dis_id, adres)
    VALUES ('youtube_liste', 'Gizlilik sinamasi', 'Sinama', 'PLgizlilik1', 'https://x')
    RETURNING id INTO k_id;
  INSERT INTO kaynak_videolari (kaynak_id, dis_id, baslik, sira)
    VALUES (k_id, 'dQw4w9WgXcQ', 'Atanmamis video', 1);

  -- a) koç kendi kaynağını görüyor
  SELECT count(*) INTO n FROM video_kaynaklari WHERE id = k_id;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA a: koc kendi kaynagini goremiyor'; END IF;
  gecen := gecen + 1;

  -- b) ÖĞRENCİ atanmamış kaynağı GÖRMÜYOR  ← bu göçün asıl sebebi
  PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);
  SELECT count(*) INTO n FROM video_kaynaklari WHERE id = k_id;
  IF n <> 0 THEN RAISE EXCEPTION 'SINAMA b: ogrenci kocunun kaynagini okuyabiliyor'; END IF;
  gecen := gecen + 1;

  -- c) öğrenci o kaynağın videolarını da görmüyor
  SELECT count(*) INTO n FROM kaynak_videolari WHERE kaynak_id = k_id;
  IF n <> 0 THEN RAISE EXCEPTION 'SINAMA c: ogrenci kocunun videolarini okuyabiliyor'; END IF;
  gecen := gecen + 1;

  -- d) GÖMÜLÜ kaynak öğrenciye AÇIK kalmalı: koçsuz öğrenci kendi
  --    planında video seçerken yalnız bunları görüyor.
  IF yonetici IS NOT NULL THEN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', yonetici)::text, true);
    INSERT INTO video_kaynaklari (tur, baslik, kanal, dis_id, adres, sahip_id)
      VALUES ('youtube_liste', 'Gomulu sinamasi', 'Sinama', 'PLgizlilik2', 'https://x', NULL)
      RETURNING id INTO g_id;

    PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);
    SELECT count(*) INTO n FROM video_kaynaklari WHERE id = g_id;
    IF n <> 1 THEN RAISE EXCEPTION 'SINAMA d: gomulu kaynak ogrenciye kapandi'; END IF;
    gecen := gecen + 1;
  END IF;

  -- Temizlik: her satır KENDİ sahibi olarak siliniyor, yazma
  -- politikası onu gerektiriyor.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  DELETE FROM video_kaynaklari WHERE id = k_id;
  IF g_id IS NOT NULL THEN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', yonetici)::text, true);
    DELETE FROM video_kaynaklari WHERE id = g_id;
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  INSERT INTO _video_gizlilik_sonucu VALUES
    (format('GECTI - %s davranis sinamasi', gecen));
END $test$;

SELECT sonuc AS "video_gizliligi" FROM _video_gizlilik_sonucu;
