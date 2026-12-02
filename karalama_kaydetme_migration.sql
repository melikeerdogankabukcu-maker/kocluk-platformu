-- ============================================================
-- KARALAMANIN SUNUCUYA KAYDEDİLMESİ
--
-- ── İHTİYAÇ ─────────────────────────────────────────────────────
-- Öğrenci test çözerken sayfa fotoğrafının üstüne yazabiliyor
-- (SayfaKaralama): işlem yapıyor, şık eliyor, şekle not düşüyor.
-- Ama çizgiler yalnız tarayıcının belleğinde duruyor — test penceresi
-- kapanınca gidiyor. İki şey kaybediliyor:
--
--   1. Öğrenci yarıda bıraktığı testi açınca işlemleri yok; cevaplar
--      geri geliyor ama üstünde çalıştığı sayfa boş.
--   2. Koç öğrencinin NASIL çözdüğünü göremiyor. Yanlış cevabın
--      yanında işlem varsa hata nerede yapılmış görünür; kâğıt
--      kitapta koçun baktığı şey tam olarak bu.
--
-- ── NEDEN AYRI TABLO ────────────────────────────────────────────
-- Karalama soruya değil SAYFAYA ait: bir fotoğrafta 10-20 soru var ve
-- öğrenci hepsinin işlemini aynı görselin üstünde yapıyor.
-- oturum_cevaplari'na eklenemezdi, anahtarı (oturum, soru).
--
-- ── NEDEN STORAGE DEĞİL JSONB ───────────────────────────────────
-- Çizgiler oranlı nokta listesi; bir sayfa seyreltme sonrası birkaç
-- kilobayt. PNG olarak saklamak hem kotayı yer (bkz. 24 Kasım'daki
-- depo krizi) hem geri alınamaz hâle getirir — JSONB'de çizgiler
-- liste olarak kalıyor, yeniden düzenlenebiliyor.
--
-- ── BİTMİŞ TEST DONUYOR ─────────────────────────────────────────
-- Cevaplarda olduğu gibi: test bittikten sonra karalama da
-- değişmiyor. Değişebilseydi koçun gördüğü "çözüm" sonradan
-- düzeltilebilir olurdu ve kanıt değeri kalmazdı.
--
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- ============================================================

CREATE TABLE IF NOT EXISTS oturum_karalamalari (
  oturum_id  UUID NOT NULL REFERENCES test_oturumlari(id) ON DELETE CASCADE,
  gorsel_url TEXT NOT NULL,
  -- [{renk, noktalar:[[x,y], ...]}] — x,y görsele göre 0–1 oran.
  cizgiler   JSONB NOT NULL DEFAULT '[]'::jsonb,
  guncelleme TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (oturum_id, gorsel_url),
  CONSTRAINT karalama_dizi CHECK (jsonb_typeof(cizgiler) = 'array'),
  -- Kaçak bir döngü ya da seyreltmeyi atlayan bir istemci tek satıra
  -- megabaytlar yazabilir. 256 KB gerçek kullanımın çok üstünde:
  -- seyreltilmiş bir sayfa birkaç kilobayt.
  CONSTRAINT karalama_boyut CHECK (pg_column_size(cizgiler) <= 262144)
);

COMMENT ON TABLE oturum_karalamalari IS
  'Test oturumunda sayfa fotografi ustune yazilan cizgiler. '
  'Soruya degil sayfaya ait; bir gorselde birden cok soru olabiliyor.';

ALTER TABLE oturum_karalamalari ENABLE ROW LEVEL SECURITY;

-- Cevaplardaki politikanın aynısı: öğrenci kendi DEVAM EDEN
-- oturumuna yazar; koçu, velisi ve yönetici okur.
DROP POLICY IF EXISTS "Karalamayi ogrenci yazar" ON oturum_karalamalari;
CREATE POLICY "Karalamayi ogrenci yazar" ON oturum_karalamalari
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM test_oturumlari o
    WHERE o.id = oturum_id
      AND (o.student_id = auth.uid() OR ogrencim_mi(o.student_id)
           OR cocugum_mu(o.student_id) OR admin_mi())
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM test_oturumlari o
    WHERE o.id = oturum_id AND o.student_id = auth.uid() AND o.durum = 'devam'
  ));

GRANT SELECT, INSERT, UPDATE, DELETE ON oturum_karalamalari TO authenticated;

-- ------------------------------------------------------------
-- Bitmiş oturumun karalaması değişmiyor
--
-- WITH CHECK yalnız yazarken bakıyor; DELETE'i de kapatmak için
-- tetikleyici gerekiyor. oturum_cevabi_koru() ile aynı desen.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.oturum_karalamasi_koru()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE o_durum TEXT;
BEGIN
  SELECT durum INTO o_durum FROM test_oturumlari
   WHERE id = COALESCE(NEW.oturum_id, OLD.oturum_id);
  IF o_durum = 'bitti' AND NOT admin_mi() THEN
    RAISE EXCEPTION 'Bitmis testin karalamasi degistirilemez.' USING ERRCODE = '42501';
  END IF;
  IF TG_OP <> 'DELETE' THEN NEW.guncelleme := now(); END IF;
  RETURN COALESCE(NEW, OLD);
END $fn$;

DROP TRIGGER IF EXISTS oturum_karalama_kilidi ON oturum_karalamalari;
CREATE TRIGGER oturum_karalama_kilidi
  BEFORE INSERT OR UPDATE OR DELETE ON oturum_karalamalari
  FOR EACH ROW EXECUTE FUNCTION public.oturum_karalamasi_koru();


-- ------------------------------------------------------------
-- Doğrulama — en sonda, çünkü SQL Editor yalnız SON sorgunun
-- sonucunu gösteriyor.
-- ------------------------------------------------------------
SELECT
  (SELECT count(*) FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'oturum_karalamalari') AS kolon,
  (SELECT relrowsecurity FROM pg_class
    WHERE oid = 'public.oturum_karalamalari'::regclass)                   AS rls_acik,
  (SELECT count(*) FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'oturum_karalamalari')    AS politika,
  (SELECT count(*) FROM pg_trigger
    WHERE tgrelid = 'public.oturum_karalamalari'::regclass
      AND NOT tgisinternal)                                                AS tetikleyici;
