-- ============================================================
-- KURUM KISA ADI — üst barın ikinci satırı
--
-- ── NEDEN ───────────────────────────────────────────────────────
-- Üst barda tek satır vardı ve orada yazan şey platformun markası
-- değil, KURUMUN adıydı. Tek kişilik (bireysel) kurumlarda bu, koçun
-- tam adı demek: öğrenci "melike erdoğan kabukcu" yazısını uygulamanın
-- adı sanıyordu.
--
-- Yeni düzen iki satır: üstte MEKAPP, altta kurum satırı.
--   bireysel kurum → "Koç-MEK"      (kısa ad)
--   okul           → "Özel ... Kurs" (kurumun tam adı)
--
-- ── KISA AD NEDEN AYRI SÜTUN ────────────────────────────────────
-- Baş harflerden türetmek varsayılan olarak yeterli ama her zaman
-- doğru değil: "Mehmet Emin Kaya" MEK verir, oysa kurum kendini
-- "MEKA" diye tanıtıyor olabilir. Sütun override imkânı bırakıyor;
-- boş bırakıldığında türetme devreye giriyor (marka_kurumum içinde
-- COALESCE ile), yani kimsenin bir şey doldurması gerekmiyor.
--
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- ============================================================

ALTER TABLE kurumlar ADD COLUMN IF NOT EXISTS kisa_ad TEXT;

-- ------------------------------------------------------------
-- 1) Ad → baş harfler
-- ------------------------------------------------------------
-- upper() Türkçe'de 'i' harfini 'I' yapıyor; önce i→İ ve ı→I
-- çevriliyor ki "İbrahim Kaya" İK olsun, IK değil.
-- Dört harfle sınırlı: beş kelimelik adlar barın ikinci satırını
-- okunmaz bir harf dizisine çeviriyordu.
CREATE OR REPLACE FUNCTION public.bas_harfler(p_ad TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $fn$
  SELECT NULLIF(
    LEFT(string_agg(upper(translate(left(w, 1), 'iı', 'İI')), '' ORDER BY i), 4),
    ''
  )
  FROM unnest(regexp_split_to_array(btrim(coalesce(p_ad, '')), '\s+'))
       WITH ORDINALITY AS t(w, i)
  WHERE w <> '';
$fn$;

-- Saf bir metin fonksiyonu ama proje kuralı gereği anon'a kapalı:
-- yeni fonksiyona PostgreSQL otomatik PUBLIC EXECUTE veriyor.
REVOKE ALL ON FUNCTION public.bas_harfler(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bas_harfler(TEXT) TO authenticated;

-- ------------------------------------------------------------
-- 2) Mevcut bireysel kurumlara kısa ad
--    Okullara dokunulmuyor: onların tam adı zaten markadır.
--    Dolu olan atlanıyor, göç tekrar çalıştırılabilsin.
-- ------------------------------------------------------------
UPDATE kurumlar kr
   SET kisa_ad = public.bas_harfler(u.full_name)
  FROM users u
 WHERE u.id = kr.sahip_id
   AND kr.tur = 'bireysel'
   AND kr.kisa_ad IS NULL;

-- Sahibi silinmiş bireysel kurum: kurumun kendi adından türet.
UPDATE kurumlar
   SET kisa_ad = public.bas_harfler(ad)
 WHERE tur = 'bireysel' AND kisa_ad IS NULL;

-- ------------------------------------------------------------
-- 3) marka_kurumum artık tür ve kısa ad da dönüyor
-- ------------------------------------------------------------
-- Gövde değişmedi, yalnız dönen sütunlar genişledi. RETURNS TABLE
-- değiştiği için CREATE OR REPLACE yetmiyor, önce DROP gerekiyor.
DROP FUNCTION IF EXISTS public.marka_kurumum();

CREATE FUNCTION public.marka_kurumum()
RETURNS TABLE (kurum_id UUID, ad TEXT, logo_url TEXT, tur TEXT, kisa_ad TEXT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE ben UUID := auth.uid(); rolum TEXT; k UUID;
BEGIN
  IF ben IS NULL THEN RETURN; END IF;
  SELECT u.role INTO rolum FROM users u WHERE u.id = ben;

  -- ── SIRAYLA DENİYOR, DIŞLAYICI DEĞİL ─────────────────────
  -- Kişinin kuruma BAĞLANMA YOLU belirliyor, rolü değil: aynı kişi
  -- hem koç hem veli olabiliyor. Üç yol sırayla, ilk dolu kazanıyor.

  -- 1) Personelsem kendi kurumum
  IF rolum IN ('teacher', 'admin') THEN
    SELECT u.kurum_id INTO k FROM users u WHERE u.id = ben;
  END IF;

  -- 2) Birinin öğrencisiysem koçumun kurumu.
  --    LOGOSU OLAN kurum tercih ediliyor, eşitlikte en eski bağ.
  IF k IS NULL THEN
    SELECT koc.kurum_id INTO k
      FROM teacher_students ts
      JOIN users koc ON koc.id = ts.teacher_id
      LEFT JOIN kurumlar kr ON kr.id = koc.kurum_id
     WHERE ts.student_id = ben AND ts.durum = 'onaylandi'
       AND koc.kurum_id IS NOT NULL
     ORDER BY (kr.logo_url IS NULL), ts.created_at
     LIMIT 1;
  END IF;

  -- 3) Birinin velisiysem çocuğumun koçunun kurumu
  IF k IS NULL THEN
    SELECT koc.kurum_id INTO k
      FROM family_links fl
      JOIN teacher_students ts ON ts.student_id = fl.student_id AND ts.durum = 'onaylandi'
      JOIN users koc ON koc.id = ts.teacher_id
      LEFT JOIN kurumlar kr ON kr.id = koc.kurum_id
     WHERE fl.parent_id = ben AND koc.kurum_id IS NOT NULL
     ORDER BY (kr.logo_url IS NULL), ts.created_at
     LIMIT 1;
  END IF;

  IF k IS NULL THEN RETURN; END IF;

  -- kisa_ad boşsa anında türetiliyor: koç kaydı göçten SONRA açılmış
  -- olabilir (kurum açma tek seferlik bir blok, tetikleyici değil).
  -- Böylece arayüzde "boş olabilir" diye bir hâl kalmıyor.
  RETURN QUERY
    SELECT kr.id, kr.ad, kr.logo_url, kr.tur,
           COALESCE(kr.kisa_ad,
                    public.bas_harfler(sahip.full_name),
                    public.bas_harfler(kr.ad))
      FROM kurumlar kr
      LEFT JOIN users sahip ON sahip.id = kr.sahip_id
     WHERE kr.id = k;
END $fn$;

REVOKE ALL ON FUNCTION public.marka_kurumum() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.marka_kurumum() TO authenticated;

-- PostgREST şema önbelleği: yeni imza hemen görünsün.
NOTIFY pgrst, 'reload schema';

-- ------------------------------------------------------------
-- DOĞRULAMA — çalıştırdıktan sonra tek tablo döner
-- ------------------------------------------------------------
SELECT kr.tur AS "tur", kr.ad AS "kurum", kr.kisa_ad AS "kisa_ad",
       CASE WHEN kr.tur = 'okul' THEN kr.ad
            ELSE 'Koç-' || COALESCE(kr.kisa_ad, '?') END AS "barda_gorunecek"
  FROM kurumlar kr
 ORDER BY kr.tur, kr.ad;
