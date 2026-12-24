-- ============================================================
-- Migration: konu takibi çözüm girildikçe kendiliğinden işaretleniyor
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── İSTEK ───────────────────────────────────────────────────
-- "Kitaptan çözüm girildikçe konu takipte kendiliğinden düşsün,
--  elle de işaretlenebilsin." (L.4)
--
-- ── ÖNCE EKSİK BİR BİLGİ VARDI ──────────────────────────────
-- Konu takip çizelgesinin sütunları KİTAP (`soru_bankalari`). Ama
-- `test_sessions` hangi kitaptan çözüldüğünü HİÇ TUTMUYORDU:
-- subject, topic, soru/doğru sayısı ve isteğe bağlı görev bağı var,
-- kitap yok. Görevlerde de yok.
--
-- Yani "kitaptan çözüm girildikçe" diyebilmek için önce kitabın
-- kaydedilmesi gerekiyordu. `banka_id` bu yüzden ekleniyor ve
-- öğrenci çözüm girerken seçiyor.
--
-- Kitap seçilmemişse HİÇBİR sütun işaretlenmiyor. İlk sütun
-- ("Konu anlatımı", banka_id NULL) "kitaptan değil dersten/videodan
-- çalışıldı" demek; soru çözümünü oraya yazmak veriyi yanlış
-- söyletmek olurdu.
--
-- ── OTOMATİK İŞARET SİLİNEBİLİR AMA GERİ GELİR ──────────────
-- Koç bir otomatik işareti kaldırabiliyor. Ama öğrenci aynı
-- kitaptan aynı konuya yeniden çözüm girerse işaret geri geliyor:
-- bu bir görüş değil, olmuş bir olayın kaydı. Arayüz bunu yazıyor.
-- Elle konan işaret ASLA ezilmiyor (ON CONFLICT DO NOTHING).
-- ============================================================

-- ── 1. ÇÖZÜMÜN KİTABI ──────────────────────────────────────
ALTER TABLE test_sessions
  ADD COLUMN IF NOT EXISTS banka_id UUID
    REFERENCES soru_bankalari(id) ON DELETE SET NULL;

COMMENT ON COLUMN test_sessions.banka_id IS
  'Çözümün hangi kitaptan yapıldığı. NULL = belirtilmemiş; o durumda '
  'konu takibinde hiçbir sütun kendiliğinden işaretlenmiyor.';

CREATE INDEX IF NOT EXISTS idx_test_sessions_banka
  ON test_sessions (banka_id) WHERE banka_id IS NOT NULL;

-- ── 2. İŞARETİN KAYNAĞI ─────────────────────────────────────
-- `isaretleyen` bu işi göremiyor: kolonun kuralı ON DELETE SET NULL,
-- yani işaretleyen kullanıcı silinince de NULL oluyor. "Otomatik"
-- ile "işaretleyeni silinmiş" ayrımı ayrı bir alan istiyor.
ALTER TABLE konu_takibi
  ADD COLUMN IF NOT EXISTS kaynak TEXT NOT NULL DEFAULT 'elle';

ALTER TABLE konu_takibi DROP CONSTRAINT IF EXISTS konu_takibi_kaynak_gecerli;
ALTER TABLE konu_takibi
  ADD CONSTRAINT konu_takibi_kaynak_gecerli
  CHECK (kaynak IN ('elle', 'test'));

COMMENT ON COLUMN konu_takibi.kaynak IS
  '''elle'' = koç ya da koçsuz öğrenci işaretledi. ''test'' = çözüm '
  'kaydından kendiliğinden düştü (konu_takibi_otomatik tetikleyicisi).';

-- ── 3. ETKİN MÜFREDAT ───────────────────────────────────────
-- Tek yerde dursun: istemci tarafı `src/lib/mufredat.js` içindeki
-- AKTIF_MUFREDAT. İKİSİ BİRDEN değişmeli — 2028 listesi girdiğinde
-- yalnız birini değiştirmek, konuların sessizce eşleşmemesine yol
-- açar.
CREATE OR REPLACE FUNCTION public.etkin_mufredat()
RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$ SELECT '2027'::TEXT $$;

COMMENT ON FUNCTION public.etkin_mufredat() IS
  'Etkin müfredat sürümü. src/lib/mufredat.js AKTIF_MUFREDAT ile '
  'AYNI olmalı.';

-- ── 4. KONU ÇÖZÜMLEMESİ ─────────────────────────────────────
-- `test_sessions` sınav türü TUTMUYOR (yalnız subject + topic). Aynı
-- (ders, konu) ikilisi iki müfredat türünde birden bulunabiliyor —
-- "Türkçe · Sözcükte Anlam" hem LGS'de hem 7. Sınıf'ta var, bu
-- çakışma CSV içe aktarımında da elle çözülmüştü.
--
-- O yüzden: TEK aday varsa işaretleniyor. Birden çok adayda önce
-- öğrencinin hedef sınavıyla daraltılıyor; yine tek kalmıyorsa
-- İŞARETLENMİYOR. Yanlış konuyu işaretlemek, hiç işaretlememekten
-- kötü: konu analizi uydurma bir satır üzerine kurulurdu.
CREATE OR REPLACE FUNCTION public.cozumun_konusu(
  p_student UUID, p_subject TEXT, p_topic TEXT
)
RETURNS UUID
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_hedef  TEXT;
  v_turler TEXT[];
  v_id     UUID;
  v_adet   INT;
BEGIN
  IF p_subject IS NULL OR p_topic IS NULL THEN RETURN NULL; END IF;

  SELECT id, count(*) OVER () INTO v_id, v_adet
    FROM exam_topics
   WHERE aktif
     AND COALESCE(mufredat, etkin_mufredat()) = etkin_mufredat()
     AND subject = p_subject
     AND topic   = p_topic
   LIMIT 1;

  IF v_adet IS NULL THEN RETURN NULL; END IF;   -- hiç eşleşme yok
  IF v_adet = 1 THEN RETURN v_id; END IF;

  -- Belirsiz: öğrencinin hedef sınavıyla daralt.
  SELECT hedef_sinav INTO v_hedef FROM student_profiles WHERE id = p_student;
  IF v_hedef IS NULL THEN RETURN NULL; END IF;

  -- 'YKS' iki oturum demek; geri kalan hedefler exam_type adının
  -- kendisi. (src/lib/ogrenciSinavi.js'deki SINAVDAN ile aynı kural —
  -- yalnız YKS satırı burada tekrarlanıyor.)
  v_turler := CASE WHEN v_hedef = 'YKS' THEN ARRAY['TYT','AYT']
                   ELSE ARRAY[v_hedef] END;

  SELECT id, count(*) OVER () INTO v_id, v_adet
    FROM exam_topics
   WHERE aktif
     AND COALESCE(mufredat, etkin_mufredat()) = etkin_mufredat()
     AND subject = p_subject
     AND topic   = p_topic
     AND exam_type = ANY(v_turler)
   LIMIT 1;

  RETURN CASE WHEN v_adet = 1 THEN v_id ELSE NULL END;
END $fn$;

REVOKE ALL ON FUNCTION public.cozumun_konusu(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cozumun_konusu(UUID, TEXT, TEXT) TO authenticated;

-- ── 5. TETİKLEYİCİ ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.konu_takibi_otomatik()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v_konu UUID;
BEGIN
  -- Kitap yoksa işaretlenecek sütun da yok.
  IF NEW.banka_id IS NULL THEN RETURN NEW; END IF;

  v_konu := cozumun_konusu(NEW.student_id, NEW.subject, NEW.topic);
  IF v_konu IS NULL THEN RETURN NEW; END IF;

  -- ON CONFLICT DO NOTHING: elle konmuş işaret EZİLMİYOR. Çakışma
  -- kısmi tekil indeksten geliyor (uq_konu_takibi_kitapli); hedef
  -- kolonları yazmak şart, çünkü kısmi indeks ancak WHERE'iyle
  -- birlikte eşleşiyor.
  INSERT INTO konu_takibi (student_id, exam_topic_id, banka_id, kaynak, isaretleyen)
  VALUES (NEW.student_id, v_konu, NEW.banka_id, 'test', NULL)
  ON CONFLICT (student_id, exam_topic_id, banka_id) WHERE banka_id IS NOT NULL
  DO NOTHING;

  RETURN NEW;
END $fn$;

REVOKE ALL ON FUNCTION public.konu_takibi_otomatik() FROM PUBLIC, anon, authenticated;

-- Güncellemede de çalışıyor: öğrenci çözümü düzenleyip konuyu ya da
-- kitabı sonradan doğru girebiliyor ve o da bir çözüm kaydı.
DROP TRIGGER IF EXISTS trg_konu_takibi_otomatik ON test_sessions;
CREATE TRIGGER trg_konu_takibi_otomatik
  AFTER INSERT OR UPDATE OF subject, topic, banka_id ON test_sessions
  FOR EACH ROW EXECUTE FUNCTION public.konu_takibi_otomatik();


-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- Kobay olarak VAR OLAN bir öğrenci ve konu kullanılıyor; açılan
-- çözüm kaydı ve işaret sınama sonunda siliniyor.
-- ------------------------------------------------------------
DROP TABLE IF EXISTS _konu_otomatik_sonucu;
CREATE TEMP TABLE _konu_otomatik_sonucu (sonuc TEXT);

DO $test$
DECLARE
  kobay UUID; banka UUID; konu RECORD;
  n INT; gecen INT := 0;
  -- Açılan çözüm kayıtlarının kimlikleri. Konuya ve zamana göre
  -- silmek, öğrencinin GERÇEK bir kaydını silebilirdi.
  v_testler UUID[] := ARRAY[]::UUID[];
  v_id UUID;
BEGIN
  SELECT id INTO kobay FROM users WHERE role = 'student' ORDER BY created_at LIMIT 1;

  -- Çakışmayan bir konu seç: (ders, konu) ikilisi etkin müfredatta
  -- TEK olmalı, yoksa tetikleyici bilerek işaretlemez.
  SELECT e.id, e.subject, e.topic INTO konu
    FROM exam_topics e
   WHERE e.aktif AND COALESCE(e.mufredat, etkin_mufredat()) = etkin_mufredat()
   GROUP BY e.id, e.subject, e.topic
  HAVING (SELECT count(*) FROM exam_topics x
           WHERE x.aktif AND COALESCE(x.mufredat, etkin_mufredat()) = etkin_mufredat()
             AND x.subject = e.subject AND x.topic = e.topic) = 1
   LIMIT 1;

  SELECT id INTO banka FROM soru_bankalari ORDER BY created_at LIMIT 1;

  IF kobay IS NULL OR konu IS NULL OR banka IS NULL THEN
    INSERT INTO _konu_otomatik_sonucu VALUES (format(
      'ATLANDI - eksik: %s%s%s',
      CASE WHEN kobay IS NULL THEN 'ogrenci ' ELSE '' END,
      CASE WHEN konu  IS NULL THEN 'cakismayan-konu ' ELSE '' END,
      CASE WHEN banka IS NULL THEN 'kitap' ELSE '' END));
    RETURN;
  END IF;

  -- a) kitaplı çözüm işaret düşürüyor
  DELETE FROM konu_takibi
   WHERE student_id = kobay AND exam_topic_id = konu.id AND banka_id = banka;

  INSERT INTO test_sessions (student_id, subject, topic, question_count, correct_count, banka_id)
  VALUES (kobay, konu.subject, konu.topic, 10, 8, banka)
  RETURNING id INTO v_id;
  v_testler := v_testler || v_id;

  SELECT count(*) INTO n FROM konu_takibi
   WHERE student_id = kobay AND exam_topic_id = konu.id
     AND banka_id = banka AND kaynak = 'test';
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA a: isaret dusmedi (%)', n; END IF;
  gecen := gecen + 1;

  -- b) ikinci çözüm ikinci işaret açmıyor
  INSERT INTO test_sessions (student_id, subject, topic, question_count, correct_count, banka_id)
  VALUES (kobay, konu.subject, konu.topic, 5, 5, banka) RETURNING id INTO v_id;
  v_testler := v_testler || v_id;
  SELECT count(*) INTO n FROM konu_takibi
   WHERE student_id = kobay AND exam_topic_id = konu.id AND banka_id = banka;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA b: isaret cogaldi (%)', n; END IF;
  gecen := gecen + 1;

  -- c) elle konmuş işaret EZİLMİYOR
  DELETE FROM konu_takibi
   WHERE student_id = kobay AND exam_topic_id = konu.id AND banka_id = banka;
  INSERT INTO konu_takibi (student_id, exam_topic_id, banka_id, kaynak, isaretleyen)
  VALUES (kobay, konu.id, banka, 'elle', kobay);
  INSERT INTO test_sessions (student_id, subject, topic, question_count, correct_count, banka_id)
  VALUES (kobay, konu.subject, konu.topic, 7, 6, banka) RETURNING id INTO v_id;
  v_testler := v_testler || v_id;
  SELECT count(*) INTO n FROM konu_takibi
   WHERE student_id = kobay AND exam_topic_id = konu.id
     AND banka_id = banka AND kaynak = 'elle';
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA c: elle isaret ezildi'; END IF;
  gecen := gecen + 1;

  -- d) kitapsız çözüm HİÇBİR sütunu işaretlemiyor
  DELETE FROM konu_takibi WHERE student_id = kobay AND exam_topic_id = konu.id;
  INSERT INTO test_sessions (student_id, subject, topic, question_count, correct_count)
  VALUES (kobay, konu.subject, konu.topic, 9, 7) RETURNING id INTO v_id;
  v_testler := v_testler || v_id;
  SELECT count(*) INTO n FROM konu_takibi
   WHERE student_id = kobay AND exam_topic_id = konu.id;
  IF n <> 0 THEN RAISE EXCEPTION 'SINAMA d: kitapsiz cozum isaretledi (%)', n; END IF;
  gecen := gecen + 1;

  -- e) müfredatta olmayan konu işaretlemiyor
  INSERT INTO test_sessions (student_id, subject, topic, question_count, correct_count, banka_id)
  VALUES (kobay, konu.subject, '__MUFREDATTA_OLMAYAN_KONU__', 4, 3, banka)
  RETURNING id INTO v_id;
  v_testler := v_testler || v_id;
  SELECT count(*) INTO n FROM konu_takibi
   WHERE student_id = kobay AND kaynak = 'test' AND exam_topic_id = konu.id;
  IF n <> 0 THEN RAISE EXCEPTION 'SINAMA e: uydurma konu isaretledi'; END IF;
  gecen := gecen + 1;

  -- ── TEMİZLİK ────────────────────────────────────────────
  -- Yalnız bu blokta açılan satırlar siliniyor, kimliklerine göre.
  DELETE FROM test_sessions WHERE id = ANY(v_testler);
  DELETE FROM konu_takibi WHERE student_id = kobay AND exam_topic_id = konu.id;

  SELECT count(*) INTO n FROM test_sessions WHERE id = ANY(v_testler);
  IF n <> 0 THEN RAISE EXCEPTION 'SINAMA: sinama kayitlari temizlenmedi (%)', n; END IF;
  gecen := gecen + 1;

  INSERT INTO _konu_otomatik_sonucu VALUES (format(
    'GECTI - %s sinama (konu: %s / %s, kobay: %s)',
    gecen, konu.subject, konu.topic, kobay));
END $test$;

SELECT sonuc AS "konu_takibi_otomatik" FROM _konu_otomatik_sonucu;
