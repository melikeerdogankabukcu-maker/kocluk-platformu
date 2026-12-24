-- ============================================================
-- Migration: Öğrenci Tanıma ve İhtiyaç Analizi Formu (L.8)
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- Kaynak: formlar/Ogrenci_Tanima_Formu.pdf (8 sayfa, 96 alan).
-- Alan tanımı kodda: src/lib/tanimaFormu.js
--
-- ── NEDEN SATIR BAŞINA BÖLÜM ────────────────────────────────
-- Formun üç bölümü var ve ÜÇÜ DE FARKLI KİŞİYE AÇIK:
--
--   A (öğrenci)  → öğrenci + koç.   Veli GÖREMEZ.
--   B (veli)     → veli + koç.      Öğrenci GÖREMEZ.
--   C (koç)      → yalnız koç.      İkisi de göremez.
--
-- Üçü tek satırda tutulsaydı C bölümünü öğrenciden gizlemenin yolu
-- yalnızca "istemci o kolonu seçmesin" olurdu — bu güvenlik değil,
-- umut. RLS satır düzeyinde çalışıyor, o yüzden bölüm satıra yazıldı
-- ve her bölümün görünürlüğü ilkeyle zorlanıyor.
--
-- A'nın veliye kapalı olması formun kendi kuralı: "Öğrenciyle yapılan
-- görüşmelerin içeriği, öğrencinin güvenliğini ilgilendiren durumlar
-- dışında veliyle birebir paylaşılmaz."
--
-- B'nin öğrenciye kapalı olması bizim kararımız: B3 veliden
-- öğrencinin zayıf yönlerini istiyor ve bunu ham hâliyle öğrenciye
-- göstermek, velinin açık konuşmasını da engellerdi.
--
-- ── NEDEN ÖZEL NİTELİKLİ VERİ AYRI TABLODA ──────────────────
-- A8'deki sağlık/özel durum beyanı KVKK 6. madde kapsamında özel
-- nitelikli kişisel veri. İki şey gerekiyor:
--
--   1. AYRI AÇIK RIZA. Formun geri kalanının rızası bunu kapsamıyor.
--   2. DAHA DAR ERİŞİM. Formun geri kalanını yönetici de okuyabilir
--      (platform sahibi veri sorumlusu); sağlık beyanını OKUYAMAZ.
--      RLS satır düzeyinde çalıştığı için bunu aynı satırda bir
--      kolon olarak yapmanın yolu yok — ayrı tablo şart.
--
-- Ayrıca "istediğin zaman sildirebilirsin" sözü, ayrı tabloda tek
-- satırlık bir silme oluyor; formun geri kalanı duruyor.
-- ============================================================

-- ── 1. FORM ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tanima_formu (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id   UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bolum        TEXT        NOT NULL CHECK (bolum IN ('A', 'B', 'C')),
  -- Alan tanımı kodda (src/lib/tanimaFormu.js); burada anahtar→değer.
  -- 96 alanı 96 kolon yapmak, her soru değişikliğinde bir göç demekti.
  icerik       JSONB       NOT NULL DEFAULT '{}'::jsonb,
  -- Kim doldurdu. A'yı öğrenci ya da görüşmeyi yapan koç, B'yi veli
  -- ya da koç doldurabiliyor; "kim yazdı" raporda gerekiyor.
  dolduran_id  UUID        REFERENCES users(id) ON DELETE SET NULL,
  -- Onay ve gizlilik beyanı (formun son sayfası).
  onaylandi_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_tanima_formu
  ON tanima_formu (student_id, bolum);

-- ── 2. ÖZEL NİTELİKLİ BEYAN ─────────────────────────────────
CREATE TABLE IF NOT EXISTS tanima_ozel_nitelikli (
  student_id UUID        PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  -- A8'in sağlık/özel durum yanıtı.
  metin      TEXT,
  -- Rıza olmadan metin yazılamıyor (aşağıdaki kural).
  acik_riza  BOOLEAN     NOT NULL DEFAULT false,
  riza_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Rıza yoksa metin de yok. İstemci de kontrol ediyor ama tek kapı
-- burası: REST'e doğrudan yazılabiliyor.
ALTER TABLE tanima_ozel_nitelikli
  DROP CONSTRAINT IF EXISTS tanima_ozel_riza_sart;
ALTER TABLE tanima_ozel_nitelikli
  ADD CONSTRAINT tanima_ozel_riza_sart
  CHECK (acik_riza OR metin IS NULL);

COMMENT ON TABLE tanima_ozel_nitelikli IS
  'KVKK 6. madde kapsamında özel nitelikli kişisel veri. Formun geri '
  'kalanından AYRI tutuluyor: ayrı açık rıza gerekiyor ve erişimi daha '
  'dar — yönetici bile okuyamıyor.';

-- ── 3. GÖRÜNÜRLÜK ───────────────────────────────────────────
-- Tek yerde tanımlı: üç bölümün kuralı dört ilkeye dağılsaydı
-- birbirinden ayrı düşerdi.
CREATE OR REPLACE FUNCTION public.tanima_gorebilir_mi(p_student UUID, p_bolum TEXT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE p_bolum
    -- A: öğrenci + koç + yönetici. Veli yok.
    WHEN 'A' THEN p_student = auth.uid() OR ogrencim_mi(p_student) OR admin_mi()
    -- B: veli + koç + yönetici. Öğrenci yok.
    WHEN 'B' THEN cocugum_mu(p_student) OR ogrencim_mi(p_student) OR admin_mi()
    -- C: yalnız koç + yönetici.
    WHEN 'C' THEN ogrencim_mi(p_student) OR admin_mi()
    ELSE false
  END
$$;

CREATE OR REPLACE FUNCTION public.tanima_yazabilir_mi(p_student UUID, p_bolum TEXT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE p_bolum
    -- A'yı öğrenci kendisi doldurabiliyor; koç da doldurabiliyor
    -- çünkü form aslında bir GÖRÜŞME formu ve koç yüz yüze
    -- görüşmede kaydediyor.
    WHEN 'A' THEN p_student = auth.uid() OR ogrencim_mi(p_student) OR admin_mi()
    WHEN 'B' THEN cocugum_mu(p_student) OR ogrencim_mi(p_student) OR admin_mi()
    WHEN 'C' THEN ogrencim_mi(p_student) OR admin_mi()
    ELSE false
  END
$$;

REVOKE ALL     ON FUNCTION public.tanima_gorebilir_mi(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL     ON FUNCTION public.tanima_yazabilir_mi(UUID, TEXT) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.tanima_gorebilir_mi(UUID, TEXT) TO authenticated;
GRANT  EXECUTE ON FUNCTION public.tanima_yazabilir_mi(UUID, TEXT) TO authenticated;

ALTER TABLE tanima_formu          ENABLE ROW LEVEL SECURITY;
ALTER TABLE tanima_ozel_nitelikli ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Tanima formunu gorenler okur"  ON tanima_formu;
CREATE POLICY "Tanima formunu gorenler okur" ON tanima_formu
  FOR SELECT TO authenticated
  USING (tanima_gorebilir_mi(student_id, bolum));

DROP POLICY IF EXISTS "Tanima formunu dolduranlar yazar" ON tanima_formu;
CREATE POLICY "Tanima formunu dolduranlar yazar" ON tanima_formu
  FOR ALL TO authenticated
  USING      (tanima_yazabilir_mi(student_id, bolum))
  WITH CHECK (tanima_yazabilir_mi(student_id, bolum));

-- Özel nitelikli: YALNIZ öğrenci ve onaylı koçu. Yönetici YOK —
-- sağlık beyanı platform yöneticisinin işine yaramıyor ve erişimi
-- dar tutmak KVKK 6'nın gereği.
DROP POLICY IF EXISTS "Ozel nitelikli beyani ogrenci ve kocu" ON tanima_ozel_nitelikli;
CREATE POLICY "Ozel nitelikli beyani ogrenci ve kocu" ON tanima_ozel_nitelikli
  FOR ALL TO authenticated
  USING      (student_id = auth.uid() OR ogrencim_mi(student_id))
  WITH CHECK (student_id = auth.uid() OR ogrencim_mi(student_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON tanima_formu          TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON tanima_ozel_nitelikli TO authenticated;

-- ── 4. updated_at ───────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_tanima_formu_updated ON tanima_formu;
CREATE TRIGGER trg_tanima_formu_updated
  BEFORE UPDATE ON tanima_formu
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trg_tanima_ozel_updated ON tanima_ozel_nitelikli;
CREATE TRIGGER trg_tanima_ozel_updated
  BEFORE UPDATE ON tanima_ozel_nitelikli
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- Kobay satırları açılıyor ve sonunda siliniyor; var olan bir
-- öğrenciye ait olsalar da bu tablolar bugün BOŞ, yani kimsenin
-- verisinin üstüne yazılmıyor.
-- ------------------------------------------------------------
DROP TABLE IF EXISTS _tanima_sonucu;
CREATE TEMP TABLE _tanima_sonucu (sonuc TEXT);

DO $test$
DECLARE
  ogrenci UUID; yabanci UUID; yonetici UUID;
  red BOOLEAN; n INT; gecen INT := 0;
BEGIN
  SELECT id INTO ogrenci  FROM users WHERE role = 'student' ORDER BY created_at LIMIT 1;
  SELECT id INTO yabanci  FROM users WHERE role = 'student' AND id <> ogrenci
                                      ORDER BY created_at LIMIT 1;
  SELECT id INTO yonetici FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1;

  IF ogrenci IS NULL OR yonetici IS NULL THEN
    INSERT INTO _tanima_sonucu VALUES ('ATLANDI - ogrenci ya da admin hesabi yok');
    RETURN;
  END IF;

  -- Üç bölüm de açılıyor (tablo sahibi olarak, RLS dışı).
  INSERT INTO tanima_formu (student_id, bolum, icerik)
  VALUES (ogrenci, 'A', '{"ikamet":"Sinama"}'::jsonb),
         (ogrenci, 'B', '{"evde_kisi":"4"}'::jsonb),
         (ogrenci, 'C', '{"hazir_bulunus":"Orta"}'::jsonb)
  ON CONFLICT (student_id, bolum) DO NOTHING;

  -- a) RIZA OLMADAN SAĞLIK BEYANI YAZILAMIYOR
  red := false;
  BEGIN
    INSERT INTO tanima_ozel_nitelikli (student_id, metin, acik_riza)
    VALUES (ogrenci, 'sinama metni', false);
  EXCEPTION WHEN check_violation THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA a: riza olmadan saglik beyani yazildi'; END IF;
  gecen := gecen + 1;

  -- b) rıza varsa yazılıyor
  INSERT INTO tanima_ozel_nitelikli (student_id, metin, acik_riza, riza_at)
  VALUES (ogrenci, 'sinama metni', true, now())
  ON CONFLICT (student_id) DO UPDATE
    SET metin = EXCLUDED.metin, acik_riza = true, riza_at = now();
  gecen := gecen + 1;

  -- ── GÖRÜNÜRLÜK ──────────────────────────────────────────
  SET LOCAL ROLE authenticated;

  -- c) ÖĞRENCİ: A'yı görür, B ve C'yi GÖRMEZ
  PERFORM set_config('request.jwt.claims', json_build_object('sub', ogrenci)::text, true);
  SELECT count(*) INTO n FROM tanima_formu WHERE student_id = ogrenci AND bolum = 'A';
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA c: ogrenci kendi A bolumunu goremedi'; END IF;
  SELECT count(*) INTO n FROM tanima_formu
   WHERE student_id = ogrenci AND bolum IN ('B', 'C');
  IF n <> 0 THEN RAISE EXCEPTION 'SINAMA c: ogrenci B/C bolumunu gordu (%)', n; END IF;
  gecen := gecen + 1;

  -- d) ÖĞRENCİ kendi sağlık beyanını görür
  SELECT count(*) INTO n FROM tanima_ozel_nitelikli WHERE student_id = ogrenci;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA d: ogrenci kendi beyanini goremedi'; END IF;
  gecen := gecen + 1;

  -- e) İLGİSİZ ÖĞRENCİ hiçbir bölümü görmez
  IF yabanci IS NOT NULL THEN
    PERFORM set_config('request.jwt.claims', json_build_object('sub', yabanci)::text, true);
    SELECT count(*) INTO n FROM tanima_formu WHERE student_id = ogrenci;
    IF n <> 0 THEN RAISE EXCEPTION 'SINAMA e: yabanci ogrenci formu gordu (%)', n; END IF;
    SELECT count(*) INTO n FROM tanima_ozel_nitelikli WHERE student_id = ogrenci;
    IF n <> 0 THEN RAISE EXCEPTION 'SINAMA e: yabanci ogrenci saglik beyanini gordu'; END IF;
    gecen := gecen + 1;
  END IF;

  -- f) YÖNETİCİ üç bölümü de görür AMA sağlık beyanını GÖRMEZ
  PERFORM set_config('request.jwt.claims', json_build_object('sub', yonetici)::text, true);
  SELECT count(*) INTO n FROM tanima_formu WHERE student_id = ogrenci;
  IF n <> 3 THEN RAISE EXCEPTION 'SINAMA f: yonetici uc bolumu goremedi (%)', n; END IF;
  SELECT count(*) INTO n FROM tanima_ozel_nitelikli WHERE student_id = ogrenci;
  IF n <> 0 THEN
    RAISE EXCEPTION 'SINAMA f: yonetici saglik beyanini gordu — ozel nitelikli '
                    'veri yoneticiye KAPALI olmaliydi';
  END IF;
  gecen := gecen + 1;

  -- ── TEMİZLİK ────────────────────────────────────────────
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  DELETE FROM tanima_formu          WHERE student_id = ogrenci;
  DELETE FROM tanima_ozel_nitelikli WHERE student_id = ogrenci;
  gecen := gecen + 1;

  INSERT INTO _tanima_sonucu VALUES (format('GECTI - %s sinama', gecen));
END $test$;

SELECT sonuc AS "tanima_formu" FROM _tanima_sonucu;
