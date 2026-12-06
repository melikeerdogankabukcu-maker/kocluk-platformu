-- ============================================================
-- Migration: video kaynakları (genel model)
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── NEDEN GENEL MODEL, TEK LİSTE DEĞİL ──────────────────────
-- İlk istek tek bir oynatma listesiydi ("45 Günde TYT Fizik Kampım",
-- 122 video). Koda gömmek bir günlük işti ama ikinci listede aynı iş
-- baştan yazılırdı. Burada kaynak bir KAYIT: adresi veriliyor,
-- videoları içe aktarılıyor, ödevlenebilir hâle geliyor. Fizik kampı
-- bu modelin ilk kaydı oluyor, tek kaydı değil.
--
-- ── TELİF: VİDEO BİZDE DURMUYOR ─────────────────────────────
-- Saklanan tek şey YouTube KİMLİĞİ ve başlık. Video indirilmiyor,
-- kopyalanmıyor, kendi sunucumuzda tutulmuyor; YouTube'un kendi
-- oynatıcısıyla gömülüyor — içerik sahibinin kazandığı yol budur.
-- Reklamı atlatmak ya da indirmek bu modelin dışında ve olmayacak.
--
-- ── KAYNAK SAHİBİ: GÖMÜLÜ Mü, KOÇUN MU ─────────────────────
-- `sahip_id IS NULL` = platformun gömülü kaynağı, herkes görür.
-- Doluysa o koçun kendi kaynağı ve yalnız kurumunda görünür. Aynı
-- kural exam_topics'te zaten var (kurumda_gorunur_mu); ikinci bir
-- görünürlük mantığı yazmak, ikisinin ayrışması demek olurdu.

-- ── 1. KAYNAK ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS video_kaynaklari (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  -- 'youtube_liste' = oynatma listesinden içe aktarılan
  -- 'elle'          = videoları tek tek eklenen derleme
  tur         TEXT        NOT NULL DEFAULT 'youtube_liste',
  baslik      TEXT        NOT NULL,
  -- Kanal/yayıncı adı. Telif açısından önemli: ekranda kimin
  -- içeriğini oynattığımız yazılı olmalı.
  kanal       TEXT,
  -- YouTube oynatma listesi kimliği (PL...). 'elle' kaynakta NULL.
  dis_id      TEXT,
  adres       TEXT,
  aciklama    TEXT,
  sahip_id    UUID        REFERENCES users(id) ON DELETE CASCADE,
  aktif       BOOLEAN     NOT NULL DEFAULT true,
  -- En son ne zaman içe aktarıldı. "Kanal yeni video ekledi mi"
  -- sorusunun cevabı buradan okunuyor.
  son_aktarim TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Aynı oynatma listesi aynı sahip tarafından iki kez eklenmesin.
-- sahip_id NULL olabildiği için kısmi iki indeks: NULL'lar
-- birbirinden farklı sayıldığı için tek kısıt yetmiyor.
CREATE UNIQUE INDEX IF NOT EXISTS uq_video_kaynagi_sahipli
  ON video_kaynaklari (sahip_id, dis_id) WHERE dis_id IS NOT NULL AND sahip_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_video_kaynagi_gomulu
  ON video_kaynaklari (dis_id) WHERE dis_id IS NOT NULL AND sahip_id IS NULL;

-- ── 2. KAYNAĞIN VİDEOLARI ───────────────────────────────────
CREATE TABLE IF NOT EXISTS kaynak_videolari (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  kaynak_id  UUID        NOT NULL REFERENCES video_kaynaklari(id) ON DELETE CASCADE,
  -- YouTube video kimliği. Gömme adresi bundan kuruluyor; tam adres
  -- saklanmıyor çünkü biçimi (watch / youtu.be / embed) değişken ve
  -- kimlik tek doğru kaynak.
  dis_id     TEXT        NOT NULL,
  baslik     TEXT        NOT NULL,
  sira       INT         NOT NULL DEFAULT 0,
  sure_sn    INT,
  -- ── KONU EŞLEŞTİRMESİ ELLE DÜZELTİLEBİLİR ────────────────
  -- İlk kaynakta başlıklar "N) ... | Konu | Alt Konu" kalıbında ve
  -- içe aktarıcı bundan konu çıkarabiliyor. Ama GENEL modelde kalıba
  -- güvenilemez: her kanal kendi biçimini kullanıyor. O yüzden
  -- eşleştirme veri olarak duruyor ve koç düzeltebiliyor.
  --
  -- Müfredat sürümü de taşınıyor (bkz. mufredat_surumu_migration.sql):
  -- aynı video iki müfredatta farklı konuya denk gelebilir.
  mufredat   TEXT,
  exam_type  TEXT,
  subject    TEXT,
  topic      TEXT,
  -- ── KAYBOLAN VİDEO ───────────────────────────────────────
  -- Kanal sahibi videoyu silebilir ya da gizleyebilir. O zaman ödev
  -- SESSİZCE boş açılırdı. Durum veri olarak tutuluyor ki ekran
  -- "bu video kaldırılmış" diyebilsin ve koç yerine başkasını
  -- atayabilsin. Kaynak sayısı arttıkça kaybolan video da artıyor.
  durum      TEXT        NOT NULL DEFAULT 'var',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (kaynak_id, dis_id),
  CONSTRAINT kaynak_videosu_durum CHECK (durum IN ('var', 'kaldirildi'))
);

CREATE INDEX IF NOT EXISTS idx_kaynak_videolari_kaynak
  ON kaynak_videolari (kaynak_id, sira);
-- Konuya göre video aramak ("bu konunun videosu var mı") ödev
-- önerisinin ana sorgusu.
CREATE INDEX IF NOT EXISTS idx_kaynak_videolari_konu
  ON kaynak_videolari (mufredat, exam_type, subject, topic)
  WHERE topic IS NOT NULL;

-- ── 3. ÖDEVE BAĞLANMASI ─────────────────────────────────────
-- Video ödevi ayrı bir tablo DEĞİL: `tasks` zaten ödevin yeri ve
-- öğrenci işaretlemesi, koç onayı, tarih, bildirim hep oraya bağlı.
-- Ayrı tablo kurmak bütün o zinciri ikinci kez yazmak olurdu.
ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS video_id     UUID REFERENCES kaynak_videolari(id) ON DELETE SET NULL,
  -- ── KİMLİK ÖDEVDE DE SAKLANIYOR ──────────────────────────
  -- Kaynak silinirse FK NULL'a düşüyor ama ödev duruyor. Kimlik
  -- burada olmasa ödev oynatılacak videoyu kaybederdi; öğrencinin
  -- yarısı yapılmış ödevi sessizce boşalırdı.
  ADD COLUMN IF NOT EXISTS video_dis_id TEXT;

-- ── 4. SATIR GÜVENLİĞİ ──────────────────────────────────────
ALTER TABLE video_kaynaklari ENABLE ROW LEVEL SECURITY;
ALTER TABLE kaynak_videolari ENABLE ROW LEVEL SECURITY;

-- Okuma: gömülü kaynak herkese, koçun kendi kaynağı kurumuna ve
-- öğrencisine. exam_topics ile aynı fonksiyon — öğrenci kendi
-- ödevinin videosunu görmek ZORUNDA, yoksa ödev başlıksız açılır.
DROP POLICY IF EXISTS "Video kaynagini gorunur olanlar okur" ON video_kaynaklari;
CREATE POLICY "Video kaynagini gorunur olanlar okur" ON video_kaynaklari
  FOR SELECT TO authenticated USING (kurumda_gorunur_mu(sahip_id));

-- Yazma: yalnız kaynağın sahibi. Gömülü kaynakları (sahip_id NULL)
-- yalnız platform yöneticisi yönetiyor; bir koç ortak tabanı
-- değiştirememeli.
DROP POLICY IF EXISTS "Video kaynagini sahibi yonetir" ON video_kaynaklari;
CREATE POLICY "Video kaynagini sahibi yonetir" ON video_kaynaklari
  FOR ALL TO authenticated
  USING      (sahip_id = auth.uid() OR (sahip_id IS NULL AND admin_mi()))
  WITH CHECK (sahip_id = auth.uid() OR (sahip_id IS NULL AND admin_mi()));

-- Videolar kaynağın görünürlüğünü miras alıyor: ikinci bir kural
-- yazmak, kaynağı görünmeyen birinin videolarını görmesi gibi bir
-- ayrışmaya kapı açardı.
DROP POLICY IF EXISTS "Kaynak videolarini gorunur olanlar okur" ON kaynak_videolari;
CREATE POLICY "Kaynak videolarini gorunur olanlar okur" ON kaynak_videolari
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM video_kaynaklari k
                  WHERE k.id = kaynak_id AND kurumda_gorunur_mu(k.sahip_id)));

DROP POLICY IF EXISTS "Kaynak videolarini sahibi yonetir" ON kaynak_videolari;
CREATE POLICY "Kaynak videolarini sahibi yonetir" ON kaynak_videolari
  FOR ALL TO authenticated
  USING      (EXISTS (SELECT 1 FROM video_kaynaklari k WHERE k.id = kaynak_id
                       AND (k.sahip_id = auth.uid() OR (k.sahip_id IS NULL AND admin_mi()))))
  WITH CHECK (EXISTS (SELECT 1 FROM video_kaynaklari k WHERE k.id = kaynak_id
                       AND (k.sahip_id = auth.uid() OR (k.sahip_id IS NULL AND admin_mi()))));

GRANT SELECT, INSERT, UPDATE, DELETE ON video_kaynaklari TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON kaynak_videolari TO authenticated;

-- sahip_id varsayılanı auth.uid(): istemci göndermek zorunda kalmasın
-- ve WITH CHECK kendiliğinden sağlansın (aynı karar exam_topics'te de
-- verilmişti). Gömülü kaynak eklemek için AÇIKÇA NULL yazılıyor.
ALTER TABLE video_kaynaklari ALTER COLUMN sahip_id SET DEFAULT auth.uid();

CREATE OR REPLACE FUNCTION public.video_kaynagi_zamani()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $fn$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS video_kaynagi_zaman_damgasi ON video_kaynaklari;
CREATE TRIGGER video_kaynagi_zaman_damgasi
  BEFORE INSERT OR UPDATE ON video_kaynaklari
  FOR EACH ROW EXECUTE FUNCTION public.video_kaynagi_zamani();

-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- ------------------------------------------------------------
-- SQL Editor sorguları TABLO SAHİBİ olarak çalışır ve sahibe RLS
-- UYGULANMAZ; `SET LOCAL ROLE authenticated` olmadan politikalar hiç
-- devreye girmez (bu tuzak kullanici_tercihleri göçünde bir kez
-- yaşandı). RAISE NOTICE görünmediği için sonuç geçici tabloya
-- yazılıp en sonda SATIR olarak dönüyor.
DROP TABLE IF EXISTS _sinama_sonucu;
CREATE TEMP TABLE _sinama_sonucu (sonuc TEXT);

DO $test$
DECLARE
  koc UUID; ogr UUID; duz_koc UUID; k_id UUID; v_id UUID;
  red BOOLEAN; n INT; gecen INT := 0; atlanan TEXT := '';
BEGIN
  SELECT teacher_id, student_id INTO koc, ogr
    FROM teacher_students WHERE durum = 'onaylandi' LIMIT 1;

  -- ── (g) İÇİN YÖNETİCİ OLMAYAN BİR KOÇ GEREKİYOR ──────────────
  -- İlk hâli yukarıdaki `koc`u kullanıyordu ve göç şöyle düştü:
  --   SINAMA g: koc gomulu kaynak ekleyebildi
  -- Politika doğru çalışıyordu; sınama yanlış kişiyi seçmişti. Bu
  -- kurulumda öğrencilere koçluk yapan hesabın rolü 'admin' ve
  -- yönetici gömülü kaynak ekleyebilir — kuralın kendisi bu.
  --
  -- O yüzden (g) için rolü açıkça 'teacher' olan bir koç aranıyor.
  -- Yoksa sınama ATLANIYOR: olmayan bir kullanıcıyla "koç
  -- ekleyemiyor"u kanıtlamak mümkün değil ve geçmiş gibi göstermek
  -- hiç sınamamaktan kötü olurdu.
  SELECT ts.teacher_id INTO duz_koc
    FROM teacher_students ts
    JOIN users u ON u.id = ts.teacher_id
   WHERE ts.durum = 'onaylandi' AND u.role = 'teacher'
   LIMIT 1;
  IF ogr IS NULL THEN
    INSERT INTO _sinama_sonucu VALUES
      ('ATLANDI - onayli koc-ogrenci cifti yok, davranis sinanamadi');
    RETURN;
  END IF;

  SET LOCAL ROLE authenticated;

  -- a) koç kendi kaynağını ekliyor
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  INSERT INTO video_kaynaklari (tur, baslik, kanal, dis_id, adres)
    VALUES ('youtube_liste', 'Sinama Listesi', 'Sinama Kanal', 'PLsinama1', 'https://x')
    RETURNING id INTO k_id;
  gecen := gecen + 1;

  -- b) kaynağa video ekliyor
  INSERT INTO kaynak_videolari (kaynak_id, dis_id, baslik, sira)
    VALUES (k_id, 'dQw4w9WgXcQ', 'Sinama videosu', 1) RETURNING id INTO v_id;
  gecen := gecen + 1;

  -- c) ÖĞRENCİSİ kaynağı ve videoyu OKUYABİLİYOR (ödevin videosunu
  --    görmek zorunda)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);
  SELECT count(*) INTO n FROM video_kaynaklari WHERE id = k_id;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA c: ogrenci kocunun kaynagini okuyamadi'; END IF;
  SELECT count(*) INTO n FROM kaynak_videolari WHERE id = v_id;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA c: ogrenci videoyu okuyamadi'; END IF;
  gecen := gecen + 1;

  -- d) öğrenci kaynağı DEĞİŞTİREMİYOR
  red := false;
  BEGIN
    UPDATE video_kaynaklari SET baslik = 'ele gecirildi' WHERE id = k_id;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA d: ogrenci kaynagi degistirebildi'; END IF;
  gecen := gecen + 1;

  -- e) öğrenci videoyu DEĞİŞTİREMİYOR
  red := false;
  BEGIN
    UPDATE kaynak_videolari SET baslik = 'ele gecirildi' WHERE id = v_id;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA e: ogrenci videoyu degistirebildi'; END IF;
  gecen := gecen + 1;

  -- f) YABANCI kullanıcı kaynağı GÖREMİYOR
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-000000000000')::text, true);
  SELECT count(*) INTO n FROM video_kaynaklari WHERE id = k_id;
  IF n <> 0 THEN RAISE EXCEPTION 'SINAMA f: yabanci kaynagi gorebildi'; END IF;
  gecen := gecen + 1;

  -- g) YÖNETİCİ OLMAYAN koç GÖMÜLÜ kaynak ekleyemiyor
  --    (ortak taban yalnız yöneticide)
  IF duz_koc IS NULL THEN
    atlanan := atlanan || ' (g atlandi: rolu teacher olan koc yok)';
  ELSE
    PERFORM set_config('request.jwt.claims', json_build_object('sub', duz_koc)::text, true);
    red := false;
    BEGIN
      INSERT INTO video_kaynaklari (baslik, sahip_id) VALUES ('Gomulu denemesi', NULL);
    EXCEPTION WHEN insufficient_privilege THEN red := true; END;
    IF NOT red THEN RAISE EXCEPTION 'SINAMA g: koc gomulu kaynak ekleyebildi'; END IF;
    gecen := gecen + 1;
  END IF;

  -- g2) YÖNETİCİ gömülü kaynak EKLEYEBİLİYOR. (g)'nin aynadaki yüzü:
  --     kural "kimse ekleyemez" değil, "yalnız yönetici ekler".
  --     Yalnız reddi sınamak, özelliğin hiç çalışmadığı bir hâli de
  --     geçmiş gösterirdi.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  IF admin_mi() THEN
    INSERT INTO video_kaynaklari (baslik, sahip_id)
      VALUES ('Gomulu sinama', NULL);
    DELETE FROM video_kaynaklari WHERE baslik = 'Gomulu sinama' AND sahip_id IS NULL;
    gecen := gecen + 1;
  ELSE
    atlanan := atlanan || ' (g2 atlandi: sinamadaki koc yonetici degil)';
  END IF;

  -- h) geçersiz durum reddediliyor. (g) jwt'yi başka bir kullanıcıya
  --     çevirmiş olabilir; videonun sahibi olan koça geri dönülüyor,
  --     yoksa UPDATE hiç satır bulamaz ve sınama yanlış sebepten geçer.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  red := false;
  BEGIN
    UPDATE kaynak_videolari SET durum = 'bilinmiyor' WHERE id = v_id;
  EXCEPTION WHEN check_violation THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA h: gecersiz durum kabul edildi'; END IF;
  gecen := gecen + 1;

  -- i) kaynak silinince videoları da gidiyor (CASCADE)
  DELETE FROM video_kaynaklari WHERE id = k_id;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  SELECT count(*) INTO n FROM kaynak_videolari WHERE kaynak_id = k_id;
  IF n <> 0 THEN RAISE EXCEPTION 'SINAMA i: kaynak silindi ama videolari kaldi'; END IF;
  gecen := gecen + 1;

  INSERT INTO _sinama_sonucu VALUES
    (format('GECTI - %s davranis sinamasi%s', gecen, atlanan));
END $test$;

-- Migration'ın sonucu: bu satır SQL Editor'de görünür.
SELECT sonuc AS "video_kaynaklari" FROM _sinama_sonucu;
