-- ============================================================
-- Migration: canlı avatar (BEKLEYEN_ISLER.md K.4d)
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- Öğrencinin seçtiği varlık seviyesiyle büyüyor ve artık HER YERDE
-- onun avatarı: kendi panelinde, koçun listesinde, veli
-- panelinde. Daha önce iki ayrı şey vardı — kimlik simgesi
-- (`avatar_simge`, 10 sabit emoji) ve seviye yaratığı
-- (`avatar_tur`). Kullanıcının kararı: canlı avatar simgenin
-- YERİNE geçiyor.
--
-- ── SOLAR AMA GERİ DÖNER ────────────────────────────────────
-- Kullanıcının kararı. Bir hafta hareket yoksa varlık "uykuya"
-- geçiyor: aynı aşama, solgun görünüm. İlk görevde canlanıyor.
-- SEVİYE DÜŞMÜYOR — kazanılmış emek geri alınmıyor. Gerçek
-- gerileme (Tamagotchi) reddedildi: 18 yaş altı kullanıcıda ceza
-- hissi bırakma sebebi olur.
--
-- ── NEDEN TEK RPC ───────────────────────────────────────────
-- Koç panelinde onlarca öğrencinin avatarı aynı anda gerekiyor.
-- Her biri için ayrı `ogrenci_puan` çağrısı onlarca tur demekti.
-- `ogrenci_avatarlari` hepsini tek sorguda döndürüyor.
--
-- XP formülü BURADA YENİDEN YAZILMIYOR: işlev `ogrenci_puan`ı
-- çağırıyor. Formülü kopyalamak, koç listesindeki seviyeyle
-- öğrencinin kendi panelindeki seviyenin ayrışması demekti.
-- ============================================================

-- ── 1. SEÇİM BİR KEZ İSTENİYOR ──────────────────────────────
-- `avatar_tur`un varsayılanı 'agac' ve bugün herkes onu taşıyor;
-- "seçti mi" sorusunu sütunun kendisinden okumak mümkün değil.
-- Ayrı bir damga: seçim ekranı yalnız damgasız olana çıkıyor.
--
-- localStorage YETMEZ: öğrenci okuldaki bilgisayardan girince
-- seçim ekranı yine karşısına çıkardı.
ALTER TABLE student_profiles
  ADD COLUMN IF NOT EXISTS avatar_secildi_at TIMESTAMPTZ;

-- ── 2. SON HAREKET ──────────────────────────────────────────
-- "Uykuda mı" sorusunun dayanağı. Üç kaynak: tamamlanan görev,
-- çözülen test, girilen deneme. Plan bloğu DIŞARIDA: `yapildi`
-- bir bayrak, ne zaman işaretlendiği tutulmuyor.
CREATE OR REPLACE FUNCTION public.ogrenci_son_hareket(p_user UUID)
RETURNS TIMESTAMPTZ
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT max(t) FROM (
    SELECT max(tamamlanma_tarihi) AS t FROM tasks
      WHERE student_id = p_user AND is_done
    UNION ALL
    SELECT max(created_at) FROM test_sessions WHERE student_id = p_user
    UNION ALL
    SELECT max(created_at) FROM exam_results  WHERE student_id = p_user
  ) x;
$fn$;

REVOKE ALL ON FUNCTION public.ogrenci_son_hareket(UUID) FROM PUBLIC, anon, authenticated;

-- ── 3. TOPLU AVATAR OKUMASI ─────────────────────────────────
CREATE OR REPLACE FUNCTION public.ogrenci_avatarlari(p_idler UUID[])
RETURNS TABLE (student_id UUID, avatar_tur TEXT, xp INT, son_hareket TIMESTAMPTZ)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE kimlik UUID;
BEGIN
  FOREACH kimlik IN ARRAY COALESCE(p_idler, ARRAY[]::UUID[]) LOOP
    -- Yetkisi olmayan ÖĞRENCİ SESSİZCE ATLANIYOR, istek
    -- düşmüyor: koçun listesinde bağı yeni kopmuş bir öğrenci
    -- varsa bütün avatarlar kaybolmasın.
    --
    -- admin_mi() burada: platform yöneticisi her öğrenciyi
    -- görüyor, `ogrenci_puan` ve `rozet_ilerlemesi` ile aynı
    -- kural. Yöneticiyi dışarıda bırakmak, kendi panelinden
    -- öğrenci listesine bakan admin'i avatarsız bırakırdı.
    CONTINUE WHEN NOT (
         kimlik = auth.uid()
      OR ogrencim_mi(kimlik)
      OR admin_mi()
      -- `fl.` ŞART: `student_id` hem bu işlevin ÇIKTI SÜTUNU hem
      -- family_links'in sütunu. Nitelenmeyince PL/pgSQL çıktı
      -- değişkenini seçiyor ve göç 42702 ile düşüyor
      -- ("column reference student_id is ambiguous").
      OR EXISTS (SELECT 1 FROM family_links fl
                  WHERE fl.parent_id = auth.uid() AND fl.student_id = kimlik)
    );

    RETURN QUERY
    SELECT kimlik,
           COALESCE(sp.avatar_tur, 'agac'),
           COALESCE((ogrenci_puan(kimlik) ->> 'xp')::int, 0),
           ogrenci_son_hareket(kimlik)
      FROM (SELECT 1) d
      LEFT JOIN student_profiles sp ON sp.id = kimlik;
  END LOOP;
END; $fn$;

REVOKE ALL     ON FUNCTION public.ogrenci_avatarlari(UUID[]) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.ogrenci_avatarlari(UUID[]) TO authenticated;


-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- ------------------------------------------------------------
DROP TABLE IF EXISTS _avatar_sonucu;
CREATE TEMP TABLE _avatar_sonucu (sonuc TEXT);

DO $test$
DECLARE
  koc UUID; ogr UUID; yabanci UUID;
  n INT; gecen INT := 0;
BEGIN
  SELECT teacher_id, student_id INTO koc, ogr
    FROM teacher_students WHERE durum = 'onaylandi' LIMIT 1;
  IF ogr IS NULL THEN
    INSERT INTO _avatar_sonucu VALUES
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

  -- a) öğrenci kendi avatarını okuyor
  PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);
  SELECT count(*) INTO n FROM ogrenci_avatarlari(ARRAY[ogr]);
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA a: ogrenci kendi avatarini okuyamadi'; END IF;
  gecen := gecen + 1;

  -- b) koç öğrencisinin avatarını okuyor
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  SELECT count(*) INTO n FROM ogrenci_avatarlari(ARRAY[ogr]);
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA b: koc ogrencisinin avatarini okuyamadi'; END IF;
  gecen := gecen + 1;

  -- c) yetkisiz öğrenci SESSİZCE atlanıyor, istek düşmüyor
  --
  -- Bu adım ÖĞRENCİ gözünden yapılıyor, koç gözünden değil: koç
  -- hesabı aynı zamanda ADMIN olabiliyor ve admin herkesi görüyor
  -- (tasarım gereği). İlk hâl koç gözünden bakıyordu ve admin olan
  -- bir koçta iki satır dönüp sınama "başarısız" diyordu — işlev
  -- doğru çalışırken.
  IF yabanci IS NOT NULL THEN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);
    SELECT count(*) INTO n FROM ogrenci_avatarlari(ARRAY[ogr, yabanci]);
    IF n <> 1 THEN
      RAISE EXCEPTION 'SINAMA c: yetkisiz kayit atlanmadi (% satir)', n;
    END IF;
    gecen := gecen + 1;

    -- yabancı, başkasının avatarını hiç okuyamıyor
    PERFORM set_config('request.jwt.claims', json_build_object('sub', yabanci)::text, true);
    SELECT count(*) INTO n FROM ogrenci_avatarlari(ARRAY[ogr]);
    IF n <> 0 THEN RAISE EXCEPTION 'SINAMA c2: yabanci avatari okuyabildi'; END IF;
    gecen := gecen + 1;
  END IF;

  -- d) boş dizi çökmüyor
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  SELECT count(*) INTO n FROM ogrenci_avatarlari(ARRAY[]::UUID[]);
  IF n <> 0 THEN RAISE EXCEPTION 'SINAMA d: bos dizi satir dondurdu'; END IF;
  gecen := gecen + 1;

  -- e) seçim damgası sütunu yazılabiliyor
  RESET ROLE;
  SELECT count(*) INTO n FROM information_schema.columns
   WHERE table_name = 'student_profiles' AND column_name = 'avatar_secildi_at';
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA e: avatar_secildi_at sutunu yok'; END IF;
  gecen := gecen + 1;

  PERFORM set_config('request.jwt.claims', '', true);
  INSERT INTO _avatar_sonucu VALUES
    (format('GECTI - %s davranis sinamasi', gecen));
END $test$;

SELECT sonuc AS "canli_avatar" FROM _avatar_sonucu;
