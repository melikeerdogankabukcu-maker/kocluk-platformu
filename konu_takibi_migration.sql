-- ============================================================
-- Migration: konu takip çizelgesi
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── KAĞITTAKİ ÇİZELGE ───────────────────────────────────────
-- Koçluk dosyalarındaki "KONU TAKİP ÇİZELGESİ.xlsx" şu biçimde:
-- her ders bir sütun öbeği, altında o dersin konuları satır satır,
-- yanında "1. KİTAP / 2. KİTAP / 3. KİTAP" kutucukları. Öğrenci bir
-- konuyu hangi kitaptan bitirdiyse o kutucuğu işaretliyor.
--
-- Tablo bunun aynısı: (öğrenci, konu, kaynak) üçlüsü bir satır.
-- Satır VARSA işaretli, YOKSA değil. "durum" sütunu yok çünkü
-- kâğıtta da yok: kutucuk ya dolu ya boş.
--
-- ── KONU exam_topics'TEN, METİN DEĞİL ───────────────────────
-- `topic TEXT` tutmak kolay olurdu ama müfredat düzenlenebilir
-- (KonuYonetimi): bir konunun adı düzeltilince bütün işaretler
-- sahipsiz kalırdı. Kimlik bağı bunu engelliyor, konu silinirse
-- işaretler de gidiyor (CASCADE) — zaten anlamları kalmıyor.
--
-- Müfredat SÜRÜMÜ ayrıca tutulmuyor: exam_topics satırının kendisi
-- sürümünü taşıyor (mufredat_surumu_migration).
--
-- ── KAYNAK = soru_bankalari ─────────────────────────────────
-- Kitap sütunları için yeni bir tablo AÇILMADI. `soru_bankalari`
-- zaten "öğrencinin kitabı" demek, dersi var, içindekileri var ve
-- 7 Aralık'taki göçten beri ÖĞRENCİ de kendi kitabını ekleyebiliyor
-- ("Herkes kendi kaynagini yonetir"). İkinci bir kitap listesi
-- açmak, aynı kitabı iki yerde tanımlatmak olurdu.
--
-- banka_id NULL = "konu anlatımı" sütunu: kitaptan değil, dersten /
-- videodan çalışılmış konu. Çizelgede her dersin ilk kutucuğu bu.
--
-- ── KİM İŞARETLER ───────────────────────────────────────────
-- Koç. Çizelge koçun öğrenciyle birlikte doldurduğu bir takip
-- aracı; öğrenci kendi kendine işaretleyebilseydi "bitti" demek
-- ile bitirmek arasındaki fark kaybolurdu. Öğrenci ve veli
-- OKUYOR (çizelge + grafik).
--
-- Tek istisna KOÇSUZ öğrenci: üçüncü pakette kendi koçu olduğu için
-- kendi çizelgesini kendi işaretliyor (bkz. kocsuz_ogrenci_migration,
-- aynı kural görevlerde ve çalışma planında da var).

CREATE TABLE IF NOT EXISTS konu_takibi (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id    UUID        NOT NULL REFERENCES users(id)         ON DELETE CASCADE,
  exam_topic_id UUID        NOT NULL REFERENCES exam_topics(id)   ON DELETE CASCADE,
  -- NULL = konu anlatımı (kitapsız). Kitap silinirse o sütundaki
  -- işaretler de gider; kalan işaret hangi kitaba aitti bilinemezdi.
  banka_id      UUID        REFERENCES soru_bankalari(id)         ON DELETE CASCADE,
  -- Kim işaretledi: koç mu, koçsuz öğrenci kendisi mi. Rapor
  -- "koç kontrol etti" diyecekse dayanağı bu sütun.
  isaretleyen   UUID        REFERENCES users(id)                  ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Aynı kutucuk iki kez işaretlenmesin. İki kısmi indeks gerekiyor:
-- NULL'lar UNIQUE içinde birbirinden FARKLI sayıldığı için tek kısıt
-- "konu anlatımı" sütununu korumazdı (aynı tuzak video_kaynaklari'nda
-- da vardı).
CREATE UNIQUE INDEX IF NOT EXISTS uq_konu_takibi_kitapli
  ON konu_takibi (student_id, exam_topic_id, banka_id) WHERE banka_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_konu_takibi_kitapsiz
  ON konu_takibi (student_id, exam_topic_id)           WHERE banka_id IS NULL;

-- Çizelge ve grafik hep "bu öğrencinin işaretleri" diye okunuyor.
CREATE INDEX IF NOT EXISTS idx_konu_takibi_ogrenci
  ON konu_takibi (student_id);

ALTER TABLE konu_takibi ENABLE ROW LEVEL SECURITY;

-- ── OKUMA: öğrenci, koçu, velisi ────────────────────────────
-- Veli de okuyor: istenen şey zaten "tutulan grafiği öğrenci ve veli
-- görebilsin". Yazma hakkı vermiyor.
DROP POLICY IF EXISTS "Konu takibini taraflar okur" ON konu_takibi;
CREATE POLICY "Konu takibini taraflar okur" ON konu_takibi
  FOR SELECT TO authenticated
  USING (
    student_id = auth.uid()
    OR public.ogrencim_mi(student_id)
    OR public.cocugum_mu(student_id)
    OR public.admin_mi()
  );

-- ── YAZMA: koç (ve koçsuz öğrenci kendisi) ──────────────────
DROP POLICY IF EXISTS "Konu takibini koc isaretler" ON konu_takibi;
CREATE POLICY "Konu takibini koc isaretler" ON konu_takibi
  FOR ALL TO authenticated
  USING (
    public.ogrencim_mi(student_id)
    OR (student_id = auth.uid() AND public.kocsuz_mu(student_id))
    OR public.admin_mi()
  )
  WITH CHECK (
    public.ogrencim_mi(student_id)
    OR (student_id = auth.uid() AND public.kocsuz_mu(student_id))
    OR public.admin_mi()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON konu_takibi TO authenticated;

-- İşaretleyen istemciden gelmek zorunda kalmasın (aynı karar
-- video_kaynaklari.sahip_id'de de verilmişti).
ALTER TABLE konu_takibi ALTER COLUMN isaretleyen SET DEFAULT auth.uid();


-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- ------------------------------------------------------------
-- SQL Editor sorguları TABLO SAHİBİ olarak çalışır ve sahibe RLS
-- UYGULANMAZ; `SET LOCAL ROLE authenticated` olmadan politikalar hiç
-- devreye girmez. RAISE NOTICE görünmediği için sonuç geçici tabloya
-- yazılıp en sonda SATIR olarak dönüyor.
DROP TABLE IF EXISTS _sinama_sonucu;
CREATE TEMP TABLE _sinama_sonucu (sonuc TEXT);

DO $test$
DECLARE
  koc UUID; ogr UUID; veli UUID; konu UUID; t_id UUID;
  red BOOLEAN; n INT; gecen INT := 0; atlanan TEXT := '';
BEGIN
  SELECT teacher_id, student_id INTO koc, ogr
    FROM teacher_students WHERE durum = 'onaylandi' LIMIT 1;
  SELECT id INTO konu FROM exam_topics LIMIT 1;

  IF ogr IS NULL OR konu IS NULL THEN
    INSERT INTO _sinama_sonucu VALUES
      ('ATLANDI - onayli koc-ogrenci cifti ya da konu yok');
    RETURN;
  END IF;

  SELECT parent_id INTO veli FROM family_links WHERE student_id = ogr LIMIT 1;

  SET LOCAL ROLE authenticated;

  -- a) koç işaretliyor (konu anlatımı sütunu: banka_id NULL)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  INSERT INTO konu_takibi (student_id, exam_topic_id) VALUES (ogr, konu)
    RETURNING id INTO t_id;
  gecen := gecen + 1;

  -- b) aynı kutucuk iki kez işaretlenemiyor. Kısmi indeks OLMASAYDI
  --    NULL'lar farklı sayılır ve bu ikinci satır sessizce girerdi;
  --    çizelge aynı kutuyu iki kez dolu sayardı.
  red := false;
  BEGIN
    INSERT INTO konu_takibi (student_id, exam_topic_id) VALUES (ogr, konu);
  EXCEPTION WHEN unique_violation THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA b: ayni kutucuk iki kez isaretlendi'; END IF;
  gecen := gecen + 1;

  -- c) işaretleyen kendiliğinden yazılıyor
  SELECT count(*) INTO n FROM konu_takibi WHERE id = t_id AND isaretleyen = koc;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA c: isaretleyen yazilmadi'; END IF;
  gecen := gecen + 1;

  -- d) ÖĞRENCİ okuyor ama İŞARETLEYEMİYOR (koçu var)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);
  SELECT count(*) INTO n FROM konu_takibi WHERE id = t_id;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA d: ogrenci kendi takibini okuyamadi'; END IF;
  red := false;
  BEGIN
    DELETE FROM konu_takibi WHERE id = t_id;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA d: kocu olan ogrenci isareti silebildi'; END IF;
  gecen := gecen + 1;

  -- e) VELİ okuyor, yazamıyor
  IF veli IS NULL THEN
    atlanan := atlanan || ' (e atlandi: ogrencinin velisi yok)';
  ELSE
    PERFORM set_config('request.jwt.claims', json_build_object('sub', veli)::text, true);
    SELECT count(*) INTO n FROM konu_takibi WHERE id = t_id;
    IF n <> 1 THEN RAISE EXCEPTION 'SINAMA e: veli cocugunun takibini okuyamadi'; END IF;
    red := false;
    BEGIN
      DELETE FROM konu_takibi WHERE id = t_id;
      IF NOT FOUND THEN red := true; END IF;
    EXCEPTION WHEN insufficient_privilege THEN red := true; END;
    IF NOT red THEN RAISE EXCEPTION 'SINAMA e: veli isaret silebildi'; END IF;
    gecen := gecen + 1;
  END IF;

  -- f) YABANCI göremiyor
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-000000000000')::text, true);
  SELECT count(*) INTO n FROM konu_takibi WHERE id = t_id;
  IF n <> 0 THEN RAISE EXCEPTION 'SINAMA f: yabanci takibi gorebildi'; END IF;
  gecen := gecen + 1;

  -- temizlik
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  DELETE FROM konu_takibi WHERE id = t_id;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  INSERT INTO _sinama_sonucu VALUES
    (format('GECTI - %s davranis sinamasi%s', gecen, atlanan));
END $test$;

SELECT sonuc AS "konu_takibi" FROM _sinama_sonucu;
