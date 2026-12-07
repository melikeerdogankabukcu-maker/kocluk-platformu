-- ============================================================
-- KOÇSUZ ÖĞRENCİ — kendi kendine koçluk paketinin veritabanı zemini
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── PAKET SAKLANMIYOR, TÜRETİLİYOR ──────────────────────────
-- Üç paket (kendi kendine / tek koç / kurum) için yeni bir alan
-- açılmadı. Sebebi: alan açılsaydı iki doğruluk kaynağı olurdu —
-- `users.paket` "bireysel" derken `teacher_students`'ta onaylı bir koç
-- bağı durabilirdi ve hangisinin doğru olduğunu kimse bilemezdi.
-- Paketi belirleyen şey zaten veride duruyor:
--
--   onaylı koç bağı yok            → kendi kendine koçluk
--   onaylı koç bağı var            → koçlu
--   users.kurum_id dolu            → kurum
--
-- Böylece bağ onaylandığı an paket kendiliğinden değişiyor; göç,
-- elle düzeltme ya da senkron işi yok.
--
-- ── KURUM SATIRI DA GEREKMİYOR ──────────────────────────────
-- SURUM_2_PLANI.md "öğrenciye sahibi kendisi olan bir kurum açılsın"
-- diyordu. Koda bakınca gereksiz: `ayni_kurumda_mi()` zaten
-- `sahip.kurum_id IS NOT NULL` koşulu taşıyor, yani kurum_id boş olan
-- öğrenci bugün de yalıtılmış — yalnızca gömülü içeriği (sahip NULL)
-- ve kendi yazdığını görüyor. Boş bir kurum satırı her kayıtta bir
-- satır daha üretir, karşılığında hiçbir şey vermez.
--
-- ── NE AÇILIYOR ─────────────────────────────────────────────
-- Koçsuz öğrenci, kendi koçu yerine geçiyor:
--   · kendine görev ekleyebiliyor, düzenleyebiliyor, silebiliyor,
--   · kendi çalışma planını ve bloklarını açabiliyor,
--   · görevini kapatabiliyor.
-- Koçu olan öğrencide HİÇBİR ŞEY DEĞİŞMİYOR: eski kurallar
-- (yalnız video görevini kapatabilir) olduğu gibi duruyor.

-- ------------------------------------------------------------
-- 1. KOÇSUZ MU
--
-- Politikaların içinden çağrılıyor: SECURITY DEFINER şart, yoksa
-- teacher_students'ın kendi RLS'i araya girip fonksiyonu yanıltırdı.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.kocsuz_mu(p_student UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT p_student IS NOT NULL
     AND NOT EXISTS (
           SELECT 1 FROM teacher_students
            WHERE student_id = p_student AND durum = 'onaylandi'
         );
$fn$;

GRANT EXECUTE ON FUNCTION public.kocsuz_mu(UUID) TO authenticated;

COMMENT ON FUNCTION public.kocsuz_mu(UUID) IS
  'Öğrencinin onaylı koçu yok mu. Paket türetmenin tek ölçütü; '
  'bekleyen (onaylanmamış) bağ koçsuzluğu bozmaz.';


-- ------------------------------------------------------------
-- 2. ONAYIN KAYNAĞI
--
-- Koç damgası ile sistem damgası AYRILMAK ZORUNDA. Ayrılmazsa
-- `onaylayan_id` boş bir satır raporda "koç kontrol etti" diye okunur
-- ve gerçek olmayan bir şey söylemiş oluruz.
-- ------------------------------------------------------------
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS onay_kaynagi TEXT;

COMMENT ON COLUMN tasks.onay_kaynagi IS
  'koc = öğrencinin koçu doğruladı (onaylayan_id dolu). '
  'sistem = nesnel bir kayıt üzerine sunucu damgaladı (onaylayan_id boş). '
  'Sunucu yazıyor, istemcinin gönderdiği yok sayılıyor.';

-- Mevcut damgaların hepsi koçtan: o tarihte başka yol yoktu.
--
-- Bu UPDATE eski `gorev_onay_kilidi` tetikleyicisini TETİKLEMİYOR:
-- o tetikleyici kolon listesiyle sınırlı ve `onay_kaynagi` listede
-- yok (listeye 4. bölümde ekleniyor). Fırsat değil, sıra: kolonu
-- doldurmak koruma kolonlarına dokunmak sayılmıyor.
UPDATE tasks SET onay_kaynagi = 'koc'
 WHERE ogretmen_onayi IS NOT NULL AND onay_kaynagi IS NULL;

-- Tek CASE, iki ayrı CHECK değil: Postgres kısıt sırası garanti
-- etmiyor, ayrı yazılsa "onay yoksa kaynak da yok" kuralı değer
-- denetiminden önce çalışabilir ve hata mesajı yanlış yeri gösterirdi.
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_onay_kaynagi_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_onay_kaynagi_check CHECK (
  CASE WHEN ogretmen_onayi IS NULL THEN onay_kaynagi IS NULL
       ELSE onay_kaynagi IN ('koc', 'sistem') END
);


-- ------------------------------------------------------------
-- 3. GÖREV POLİTİKALARI
--
-- Politika "hangi satır", tetikleyici "hangi alan" sorusunu
-- cevaplıyor; ikisi birden gerekiyor.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Ogrenci video gorevini kapatir" ON tasks;
DROP POLICY IF EXISTS "Ogrenci kendi gorevini yazar"   ON tasks;
DROP POLICY IF EXISTS "Ogrenci kendi gorevini siler"   ON tasks;
DROP POLICY IF EXISTS "Ogrenci gorev satirini gunceller" ON tasks;

-- Yazma: yalnız koçsuz öğrenci, yalnız kendine, koç alanı BOŞ.
-- teacher_id boş kalmak zorunda: dolu olsaydı öğrenci kendi görevine
-- bir koç adı yazıp "koçum verdi" görüntüsü kurabilirdi.
--
-- ── DAMGA EKLEME ANINDA DA YASAK ────────────────────────────
-- Alan kilidi (aşağıdaki tetikleyiciler) yalnız UPDATE'te çalışıyor.
-- Onay alanları burada dışlanmasaydı öğrenci görevi DOĞRUDAN
-- `ogretmen_onayi = 'onaylandi'`, `onay_kaynagi = 'koc'` ve koçunun
-- kimliğiyle ekleyip uydurma bir doğrulama kurabilirdi — kilitlerin
-- hiçbiri devreye girmezdi, çünkü satır o hâlde doğuyor.
-- `is_done` serbest: geçmişte yapılmış bir işi kayda geçirmek meşru.
CREATE POLICY "Ogrenci kendi gorevini yazar" ON tasks
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = student_id
              AND public.kocsuz_mu(student_id)
              AND teacher_id   IS NULL
              AND ogretmen_onayi IS NULL
              AND onay_kaynagi   IS NULL
              AND onaylayan_id   IS NULL
              AND onay_tarihi    IS NULL);

-- Silme: yalnız kendi yazdığı görev. Koçtan kalan görev silinmiyor —
-- bağ koptuktan sonra geçmişi temizlemek olurdu.
CREATE POLICY "Ogrenci kendi gorevini siler" ON tasks
  FOR DELETE TO authenticated
  USING (auth.uid() = student_id
         AND public.kocsuz_mu(student_id)
         AND teacher_id IS NULL);

-- Güncelleme iki durumu birden kapsıyor:
--   · koçsuz öğrenci  → kendi görevlerinde (alan kilidi aşağıda)
--   · koçlu öğrenci   → yalnız video görevinde (eski kural, bozulmadı)
CREATE POLICY "Ogrenci gorev satirini gunceller" ON tasks
  FOR UPDATE TO authenticated
  USING      (auth.uid() = student_id
              AND (public.kocsuz_mu(student_id) OR video_dis_id IS NOT NULL))
  WITH CHECK (auth.uid() = student_id
              AND (public.kocsuz_mu(student_id) OR video_dis_id IS NOT NULL));


-- ------------------------------------------------------------
-- 4. ONAY DAMGASI — kim vurabilir
--
-- İki yol var ve ikisi de sunucuda karara bağlanıyor:
--   koç/yönetici → her zaman, kaynak 'koc'
--   öğrenci      → yalnız KOÇSUZSA ve yalnız NESNEL BİR KAYIT varsa,
--                  kaynak 'sistem', onaylayan_id boş
--
-- Nesnel kayıt ne demek:
--   · video görevi    → "izledim" işareti (abartmıyoruz: beyandır,
--                        ama kaydı vardır)
--   · teste bağlı iş  → test sunucuda puanlanmış, bağ duruyor
--
-- Konu çalışması ve süre beyanı BU LİSTEDE YOK. Sebebi dürüstlük:
-- onların arkasında öğrencinin sözünden başka bir şey olmuyor ve
-- "doğrulandı" damgası sahte bir kesinlik kurardı. O görevler
-- is_done ile kapanıyor, damgasız — ekranda "kendim işaretledim"
-- diye görünecek.
--
-- Hedef sayısına (doğru/yanlış/boş toplamı) bakılmıyor: tasks'ta
-- hedef alanı yok ve uydurmak ölçüm değil varsayım olurdu.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.gorev_onayi_koru()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  yetkili  BOOLEAN;
  kocsuz   BOOLEAN;
  kanit    BOOLEAN;
  degisti  BOOLEAN;
BEGIN
  degisti := (NEW.ogretmen_onayi, NEW.onay_notu, NEW.onaylayan_id,
              NEW.onay_tarihi,    NEW.onay_kaynagi)
             IS DISTINCT FROM
             (OLD.ogretmen_onayi, OLD.onay_notu, OLD.onaylayan_id,
              OLD.onay_tarihi,    OLD.onay_kaynagi);

  IF NOT degisti THEN
    RETURN NEW;
  END IF;

  -- ── OTURUMSUZ YAZMA ─────────────────────────────────────────
  -- auth.uid() boşsa yazan taraf tablo sahibi (göç, SQL Editor) ya da
  -- service_role (arka uç) oluyor; ikisi de güvenilen yol. Bu dal
  -- OLMADAN aşağıdaki karşılaştırma NULL'a düşer, "NOT NULL" da NULL
  -- olduğu için koşul hiç tutmaz ve fonksiyon sahibin yazdığı her onay
  -- güncellemesini reddederdi. `anon` buraya ulaşamıyor: tasks'ta
  -- GRANT'i de politikası da yok.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  yetkili := admin_mi() OR ogrencim_mi(NEW.student_id);

  IF yetkili THEN
    -- Damgayı sunucu yazıyor: koç istemcisi saat ya da başka bir kişi
    -- adı gönderemesin.
    IF NEW.ogretmen_onayi IS DISTINCT FROM OLD.ogretmen_onayi THEN
      NEW.onay_tarihi  := CASE WHEN NEW.ogretmen_onayi IS NULL THEN NULL ELSE now() END;
      NEW.onaylayan_id := CASE WHEN NEW.ogretmen_onayi IS NULL THEN NULL ELSE auth.uid() END;
      NEW.onay_kaynagi := CASE WHEN NEW.ogretmen_onayi IS NULL THEN NULL ELSE 'koc' END;
    ELSE
      -- Kararın kendisi değişmediyse damga da değişmiyor. Yoksa koç
      -- yalnız notu düzeltirken istemcinin gönderdiği `onay_kaynagi`
      -- geçer ve koç onayı "sistem" diye yazılabilirdi.
      NEW.onay_tarihi  := OLD.onay_tarihi;
      NEW.onaylayan_id := OLD.onaylayan_id;
      NEW.onay_kaynagi := OLD.onay_kaynagi;
    END IF;
    RETURN NEW;
  END IF;

  -- Buradan aşağısı: yazan kişi koç değil.
  kocsuz := auth.uid() = OLD.student_id AND public.kocsuz_mu(OLD.student_id);

  IF NOT kocsuz THEN
    RAISE EXCEPTION 'Gorev dogrulamasini yalnizca ogrencinin kocu degistirebilir.'
      USING ERRCODE = '42501';
  END IF;

  -- Öğrenci yalnız "onaylandi" vurabiliyor. 'iade_edildi' koçun bir
  -- kararı; kendi kendine iade etmek bir anlam taşımıyor.
  IF NEW.ogretmen_onayi IS DISTINCT FROM 'onaylandi' THEN
    RAISE EXCEPTION 'Kendi gorevinize yalniz tamamlandi damgasi vurabilirsiniz.'
      USING ERRCODE = '42501';
  END IF;

  -- VAR OLAN DAMGANIN ÜZERİNE YAZILAMAZ. Bu dal olmasaydı şöyle bir
  -- kayıp olurdu: koçu ayrılmış bir öğrencinin eski görevi koç
  -- damgasını taşıyor (kaynak 'koc', onaylayan dolu); öğrenci aynı
  -- değeri tekrar gönderdiğinde aşağıdaki satırlar damgayı 'sistem'e
  -- çevirip onaylayanı siler — koçun gerçekten baktığı kayıt silinir.
  IF OLD.ogretmen_onayi IS NOT NULL THEN
    RAISE EXCEPTION 'Bu gorev zaten dogrulanmis.'
      USING ERRCODE = '42501';
  END IF;

  -- COALESCE: is_done nullable (DEFAULT false, NOT NULL değil). NULL
  -- kalsaydı `kanit` NULL olur, "NOT kanit" de NULL olduğu için
  -- reddetme koşulu hiç tutmaz ve damga kanıtsız vurulurdu.
  kanit := COALESCE(NEW.is_done, false) AND (
             NEW.video_dis_id IS NOT NULL
             OR EXISTS (SELECT 1 FROM test_sessions s WHERE s.task_id = NEW.id)
           );

  IF NOT kanit THEN
    RAISE EXCEPTION 'Bu gorevin nesnel bir kaydi yok; sistem dogrulayamaz.'
      USING ERRCODE = '42501';
  END IF;

  -- Not öğrenciden gelmiyor: damganın yanındaki metin koçun sözüdür.
  NEW.onay_notu    := OLD.onay_notu;
  NEW.onay_tarihi  := now();
  NEW.onaylayan_id := NULL;
  NEW.onay_kaynagi := 'sistem';
  RETURN NEW;
END $fn$;

REVOKE ALL ON FUNCTION public.gorev_onayi_koru() FROM PUBLIC, anon, authenticated;

-- Tetikleyici kolonları AÇIKÇA dinliyor; listede olmayan kolon
-- değişince hiç çalışmaz. onay_kaynagi listeye EKLENDİ.
DROP TRIGGER IF EXISTS gorev_onay_kilidi ON tasks;
CREATE TRIGGER gorev_onay_kilidi
  BEFORE UPDATE OF ogretmen_onayi, onay_notu, onaylayan_id, onay_tarihi, onay_kaynagi
  ON tasks
  FOR EACH ROW EXECUTE FUNCTION public.gorev_onayi_koru();


-- ------------------------------------------------------------
-- 5. ÖĞRENCİNİN ALAN ZARFI
--
-- video_gorevi_koru() yerine geçiyor. Sebep: o fonksiyon koçsuz
-- öğrenciyi de reddediyordu —
--   "OLD.video_dis_id IS NULL → Bu gorevi yalniz kocunuz kapatabilir"
-- ve koçu olmayan öğrencinin kapatacak bir kocu yok. İki tetikleyiciyi
-- yan yana bırakmak yerine tek bir zarf yazıldı: "öğrenci kendi
-- satırında neye dokunabilir" sorusunun tek bir cevabı olsun.
--
-- Üç durum var:
--   a) koçlu, video görevi      → yalnız is_done
--   b) koçsuz, koçtan kalan iş  → yalnız is_done (+ damga)
--   c) koçsuz, kendi yazdığı iş → her şey; kimlik alanları hariç
-- ------------------------------------------------------------
DROP TRIGGER  IF EXISTS video_gorevi_alan_kilidi ON tasks;
DROP FUNCTION IF EXISTS public.video_gorevi_koru();

CREATE OR REPLACE FUNCTION public.ogrenci_gorevi_koru()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  kocsuz  BOOLEAN;
  kendisi BOOLEAN;
  izinli  TEXT[];
BEGIN
  -- Yazan kişi görevin ÖĞRENCİSİ değilse (koç, yönetici, servis)
  -- buradaki kilit işlemiyor: onların yetkisi kendi politikalarında.
  IF auth.uid() IS DISTINCT FROM OLD.student_id THEN
    RETURN NEW;
  END IF;

  kocsuz  := public.kocsuz_mu(OLD.student_id);
  kendisi := kocsuz AND OLD.teacher_id IS NULL;

  IF NOT kocsuz AND OLD.video_dis_id IS NULL THEN
    RAISE EXCEPTION 'Bu gorevi yalniz kocunuz kapatabilir.'
      USING ERRCODE = '42501';
  END IF;

  -- ── TARİHİ KİM YAZIYOR ────────────────────────────────────
  -- `tamamlanma_tarihi`nin sahibi gorev_tamamlanma_zamani(): bu
  -- tetikleyiciden ÖNCE çalışıyor (tetikleyiciler ada göre sırayla:
  -- "gorev_tamamlanma..." < "ogrenci_gorev...") ve istemci açıkça bir
  -- tarih verdiyse ona dokunmuyor — geriye dönük giriş için bilerek
  -- öyle yazılmış.
  --
  -- Koçtan gelen işte o esneklik istenmiyor: öğrenci kapatırken tarihi
  -- kendi seçebilseydi "ne zaman bitirdi" cevabı beyana düşerdi. O
  -- yüzden burada OLD ve NEW.is_done'dan YENİDEN türetiliyor,
  -- istemcinin gönderdiği yok sayılıyor. Kendi yazdığı işte
  -- karışılmıyor: orada kayıt zaten kendisinin.
  --
  -- Dahası: o tetikleyici yalnız `is_done` güncellemenin kolon
  -- listesinde olduğunda çalışıyor. Tek başına tamamlanma_tarihi
  -- gönderilse hiç devreye girmez; aşağıdaki satır o boşluğu da
  -- kapatıyor.
  IF NOT kendisi THEN
    NEW.tamamlanma_tarihi := CASE WHEN NEW.is_done
                                  THEN COALESCE(OLD.tamamlanma_tarihi, now())
                                  ELSE NULL END;
  END IF;

  -- Geri alma: kendi yazdığı işte serbest (kimse izlemiyor, planı
  -- kendisinin). Koçtan gelen işte kapalı — koçun gördüğü durumu
  -- sessizce değiştirmek olurdu.
  -- COALESCE: is_done nullable; NULL kalsaydı koşul NULL'a düşer ve
  -- geri alma sessizce geçerdi.
  IF COALESCE(OLD.is_done, false) AND NOT COALESCE(NEW.is_done, false)
     AND NOT kendisi THEN
    RAISE EXCEPTION 'Tamamlanmis gorev geri alinamaz.'
      USING ERRCODE = '42501';
  END IF;

  IF kendisi THEN
    -- Kendi yazdığı işte her alan serbest; kimlik alanları hariç.
    -- teacher_id de burada: boş kalmak zorunda, yoksa öğrenci kendi
    -- görevine bir koç adı yazıp "koçum verdi" görüntüsü kurabilirdi.
    IF (NEW.id, NEW.student_id, NEW.teacher_id, NEW.created_at)
       IS DISTINCT FROM
       (OLD.id, OLD.student_id, OLD.teacher_id, OLD.created_at) THEN
      RAISE EXCEPTION 'Gorevin kimlik alanlari degistirilemez.'
        USING ERRCODE = '42501';
    END IF;
  ELSE
    -- ── SATIRIN TAMAMI KARŞILAŞTIRILIYOR ────────────────────
    -- Sütunları tek tek saymak yerine satır JSON'a çevrilip izinli
    -- alanlar çıkarılıyor. Sebep: liste yazılsaydı tasks'a sonradan
    -- eklenen HER sütun kilidin dışında kalırdı ve bunu kimse fark
    -- etmezdi — kilit sessizce gevşerdi.
    izinli := ARRAY['is_done', 'tamamlanma_tarihi',
                    'ogretmen_onayi', 'onay_notu', 'onaylayan_id',
                    'onay_tarihi', 'onay_kaynagi'];
    IF (to_jsonb(NEW) - izinli) IS DISTINCT FROM (to_jsonb(OLD) - izinli) THEN
      RAISE EXCEPTION 'Bu gorevde yalniz tamamlandi isareti degistirilebilir.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END $fn$;

REVOKE ALL ON FUNCTION public.ogrenci_gorevi_koru() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS ogrenci_gorev_kilidi ON tasks;
CREATE TRIGGER ogrenci_gorev_kilidi
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION public.ogrenci_gorevi_koru();


-- ------------------------------------------------------------
-- 6. KENDİ ÇALIŞMA PLANI
--
-- Plan açmak bugün `ogrencim_mi` istiyor, yani koçsuz öğrenci kendi
-- planını açamıyor. Hazır programı plana aktarma da buradan geçtiği
-- için bu kilit madde 2'nin koçsuz öğrencide hiç çalışmaması demek.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Kocsuz ogrenci kendi planini yonetir" ON calisma_planlari;
CREATE POLICY "Kocsuz ogrenci kendi planini yonetir" ON calisma_planlari
  FOR ALL TO authenticated
  USING      (student_id = auth.uid() AND public.kocsuz_mu(student_id))
  WITH CHECK (student_id = auth.uid() AND public.kocsuz_mu(student_id));

-- `koc_onayi IS NULL` koşulu INSERT için: blok alan kilidi
-- (trg_calisma_blogu_koru) BEFORE UPDATE, yani eklenirken çalışmıyor ve
-- öğrenci bloğu doğrudan "onaylandı" doğurabilirdi. UPDATE'te de
-- geçerli olması istenen şeyin kendisi: koçsuz öğrencide blok damgasız
-- kapanıyor. Tamamlama fonksiyonunun onayı SIFIRLAMASI (NULL) geçiyor.
DROP POLICY IF EXISTS "Kocsuz ogrenci kendi bloklarini yonetir" ON calisma_bloklari;
CREATE POLICY "Kocsuz ogrenci kendi bloklarini yonetir" ON calisma_bloklari
  FOR ALL TO authenticated
  USING      (public.plan_ogrencisi(plan_id) = auth.uid()
              AND public.kocsuz_mu(public.plan_ogrencisi(plan_id)))
  WITH CHECK (public.plan_ogrencisi(plan_id) = auth.uid()
              AND public.kocsuz_mu(public.plan_ogrencisi(plan_id))
              AND koc_onayi IS NULL);


-- ------------------------------------------------------------
-- 7. BLOĞUN ALAN KİLİDİ — koçsuz öğrenci kendi planında serbest
--
-- Politika satırı açıyor, bu tetikleyici alanı kısıyordu: "Öğrenci
-- bloğu yalnızca işaretleyebilir ve süresini girebilir". Koçlu
-- öğrencide doğru, koçsuz öğrencide planını hiç kuramaması demek.
--
-- Gövde plan_onay_migration.sql'deki hâlinden ALINDI; tek fark `kendi`
-- dalı. Kolon listesi olduğu gibi duruyor: değiştirilirse koçlu
-- öğrencinin kilidi gevşer.
--
-- ONAY DALI KOÇSUZDA DA KAPALI: koçu olmayan öğrenci kendi bloğuna
-- `koc_onayi = 'onaylandi'` yazamıyor. Yazabilseydi raporda "koç
-- doğruladı" diye okunurdu ve doğrulayan kimse olmadı. Koçsuz
-- öğrencide blok damgasız kapanıyor; ekran da öyle göstermeli.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.calisma_blogu_koru()
RETURNS TRIGGER
LANGUAGE plpgsql AS $fn$
DECLARE
  ogrenci UUID;
  -- COALESCE ŞART: bayrak hiç ayarlanmadıysa current_setting NULL döner
  -- ve "NOT bayrak" NULL'a düşüp korumayı sessizce kapatırdı.
  sayac_yetkisi BOOLEAN := COALESCE(current_setting('app.sayac_rpc', true), '') = 'evet';
  blok_yetkisi  BOOLEAN := COALESCE(current_setting('app.blok_rpc',  true), '') = 'evet';
  koc   BOOLEAN;
  kendi BOOLEAN;
BEGIN
  IF NEW.yapildi IS DISTINCT FROM OLD.yapildi THEN
    NEW.yapildi_tarihi := CASE WHEN NEW.yapildi THEN now() ELSE NULL END;
  ELSE
    NEW.yapildi_tarihi := OLD.yapildi_tarihi;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT sayac_yetkisi AND (
       NEW.sayac_baslangic    IS DISTINCT FROM OLD.sayac_baslangic
    OR NEW.sayacla_olculen_dk IS DISTINCT FROM OLD.sayacla_olculen_dk
  ) THEN
    RAISE EXCEPTION 'Sayaç yalnızca sayaç üzerinden değiştirilebilir'
      USING ERRCODE = '42501';
  END IF;

  SELECT student_id INTO ogrenci FROM calisma_planlari WHERE id = OLD.plan_id;
  koc   := public.ogrencim_mi(ogrenci) OR public.admin_mi();
  kendi := ogrenci = auth.uid() AND public.kocsuz_mu(ogrenci);

  -- Onay damgası sunucudan: kim, ne zaman. Koç istemcisi saat ya da
  -- başka bir kişi adı gönderemesin.
  IF NEW.koc_onayi IS DISTINCT FROM OLD.koc_onayi THEN
    NEW.onay_tarihi  := CASE WHEN NEW.koc_onayi IS NULL THEN NULL ELSE now() END;
    NEW.onaylayan_id := CASE WHEN NEW.koc_onayi IS NULL THEN NULL ELSE auth.uid() END;
  ELSE
    NEW.onay_tarihi  := OLD.onay_tarihi;
    NEW.onaylayan_id := OLD.onaylayan_id;
  END IF;

  IF NOT koc THEN
    -- Alan kilidi: koçsuz öğrenci kendi planında bunun dışında.
    IF NOT kendi AND
       (NEW.plan_id, NEW.gun, NEW.dilim, NEW.sira, NEW.tur, NEW.baslik, NEW.ders,
        NEW.konu, NEW.sure_dk, NEW.banka_id, NEW.bolum_id, NEW.sayfa_bas,
        NEW.sayfa_son, NEW.video_url, NEW.aciklama, NEW.devreden,
        NEW.baslangic_saati, NEW.bitis_saati)
       IS DISTINCT FROM
       (OLD.plan_id, OLD.gun, OLD.dilim, OLD.sira, OLD.tur, OLD.baslik, OLD.ders,
        OLD.konu, OLD.sure_dk, OLD.banka_id, OLD.bolum_id, OLD.sayfa_bas,
        OLD.sayfa_son, OLD.video_url, OLD.aciklama, OLD.devreden,
        OLD.baslangic_saati, OLD.bitis_saati)
    THEN
      RAISE EXCEPTION 'Öğrenci bloğu yalnızca işaretleyebilir ve süresini girebilir'
        USING ERRCODE = '42501';
    END IF;

    -- Öğrenci kendini onaylayamaz — koçsuz olsa da. Tamamlama
    -- fonksiyonu yalnızca onayı SIFIRLAYABİLİR (iade sonrası yeniden
    -- teslim); başka değer yazamaz.
    IF (NEW.koc_onayi, NEW.onay_notu) IS DISTINCT FROM (OLD.koc_onayi, OLD.onay_notu)
       AND NOT (blok_yetkisi AND NEW.koc_onayi IS NULL)
    THEN
      RAISE EXCEPTION 'Bloğun onayını yalnızca koç değiştirebilir'
        USING ERRCODE = '42501';
    END IF;

    -- Onaylanmış iş sonradan değişmez: işaret kaldırılamaz, süre
    -- oynatılamaz. Koç iade ederse yeniden açılır.
    IF OLD.koc_onayi = 'onaylandi'
       AND (NEW.yapildi, NEW.calisilan_dk) IS DISTINCT FROM (OLD.yapildi, OLD.calisilan_dk)
    THEN
      RAISE EXCEPTION 'Koçun onayladığı blok değiştirilemez'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END $fn$;


-- ------------------------------------------------------------
-- 8. KENDİNE ATADIĞI GÖREV İÇİN BİLDİRİM YOK
--
-- `bildirim_gorev` her INSERT'te öğrenciye "Yeni görev atandı" diyor.
-- Koçsuz öğrencide bu, kişinin kendi yazdığı göreve kendi kendine
-- bildirim alması demek — bildirim listesini gürültüye çeviriyor.
--
-- Koşul DAR tutuldu: yalnız görevi yazan kişi öğrencinin KENDİSİ
-- olduğunda atlanıyor. "teacher_id boş" tek başına yeterli değildi;
-- koçun geçmişte teacher_id yazmadan açtığı bir görev de olabilir ve
-- onun bildirimi gitmeye devam etmeli.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_bildirim_gorev()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF NEW.teacher_id IS NULL AND auth.uid() = NEW.student_id THEN
    RETURN NEW;
  END IF;

  PERFORM bildirim_ekle(
    NEW.student_id, 'gorev', 'Yeni görev atandı',
    COALESCE(NEW.title, 'Görev')
      || CASE WHEN NEW.due_date IS NOT NULL
              THEN ' · teslim: ' || to_char(NEW.due_date, 'DD.MM.YYYY') ELSE '' END,
    NEW.id);
  RETURN NEW;
END $fn$;


-- ------------------------------------------------------------
-- 9. PLAN AÇMA FONKSİYONU
--
-- Politika yetmiyor: plan `calisma_plani_olustur` RPC'siyle açılıyor
-- ve o fonksiyon SECURITY DEFINER, yani kendi yetki denetimini kendi
-- yapıyor — `ogrencim_mi(p_student) OR admin_mi()`. Koçsuz öğrenci
-- buradan geçemiyordu ve 6. bölümdeki politika hiç devreye girmiyordu.
--
-- Gövde plan_kopya_yapilmayan_migration.sql'deki hâlinden ALINDI; iki
-- fark var:
--   · yetki denetimine "kendi, koçsuzsa" dalı eklendi,
--   · teacher_id artık auth.uid() DEĞİL: kendi açtığı planda koç
--     alanına kendi kimliğini yazmak "koçum var" demek olurdu.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.calisma_plani_olustur(
  p_student UUID, p_hafta DATE, p_kopyala BOOLEAN DEFAULT true
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  yeni   UUID;
  kaynak UUID;
  kendi  BOOLEAN := auth.uid() = p_student AND public.kocsuz_mu(p_student);
BEGIN
  IF NOT (kendi OR public.ogrencim_mi(p_student) OR public.admin_mi()) THEN
    RAISE EXCEPTION 'Bu öğrenci için plan oluşturma yetkiniz yok' USING ERRCODE = '42501';
  END IF;
  IF extract(isodow FROM p_hafta) <> 1 THEN
    RAISE EXCEPTION 'Hafta başı pazartesi olmalı: %', p_hafta;
  END IF;

  SELECT id INTO yeni FROM calisma_planlari
   WHERE student_id = p_student AND hafta_basi = p_hafta;
  IF yeni IS NOT NULL THEN
    RETURN yeni;
  END IF;

  INSERT INTO calisma_planlari (student_id, teacher_id, hafta_basi)
  VALUES (p_student, CASE WHEN kendi THEN NULL ELSE auth.uid() END, p_hafta)
  RETURNING id INTO yeni;

  IF p_kopyala THEN
    -- "Geçen hafta" değil "en son plan": koç bir hafta atladıysa iki
    -- hafta önceki plan kaynak oluyor, boş başlamak zorunda kalmıyor.
    SELECT id INTO kaynak FROM calisma_planlari
     WHERE student_id = p_student AND hafta_basi < p_hafta
     ORDER BY hafta_basi DESC LIMIT 1;

    IF kaynak IS NOT NULL THEN
      -- Yalnızca yapılmayanlar. Süre, sayaç ve onay sütunları
      -- KOPYALANMIYOR: yeni haftanın çalışması sıfırdan başlıyor.
      INSERT INTO calisma_bloklari
        (plan_id, gun, dilim, sira, tur, baslik, ders, konu, sure_dk,
         banka_id, bolum_id, sayfa_bas, sayfa_son, video_url, aciklama, devreden,
         baslangic_saati, bitis_saati)
      SELECT yeni, gun, dilim, sira, tur, baslik, ders, konu, sure_dk,
             banka_id, bolum_id, sayfa_bas, sayfa_son, video_url, aciklama,
             true, baslangic_saati, bitis_saati
        FROM calisma_bloklari
       WHERE plan_id = kaynak
         AND NOT yapildi;
    END IF;
  END IF;

  RETURN yeni;
END $fn$;

REVOKE ALL ON FUNCTION public.calisma_plani_olustur(UUID, DATE, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.calisma_plani_olustur(UUID, DATE, BOOLEAN) TO authenticated;


-- ------------------------------------------------------------
-- 10. ONAY BİLDİRİMİ "KOÇ" DEMEYİ BIRAKIYOR
--
-- Bu bölüm bir sınama bulgusu üzerine yazıldı. 9. bölüme kadar her şey
-- geçiyordu; (j) sınaması "kendi yazdığı göreve 1 bildirim düştü"
-- diye düştü ve bildirimin kaynağı `gorev_onay_bildirimi` çıktı:
--
--     'Koçun görevini onayladı ✓'
--
-- Koçu olmayan öğrencide bu cümle OLMAYAN BİR KİŞİYİ anlatıyor.
-- 8. bölümdeki ile aynı hata sınıfı: bildirim, bilmediği bir şeyi
-- iddia ediyor.
--
-- İki şey birden yapılıyor:
--
--   1. Kendi vurduğu damga bildirim ÜRETMİYOR. Düğmeye basan kişi
--      ile bildirimi alan kişi aynı; haber verilecek bir şey yok,
--      yalnız bildirim listesi şişerdi.
--   2. Damga sistemden geldiğinde metin değişiyor. Bu dal bugün
--      kullanılmıyor (sistem damgası yalnız öğrencinin kendi
--      güncellemesinde vuruluyor, o da 1. kuralla atlanıyor) ama
--      yarın damgayı sunucu tarafında bir iş vurduğunda — zamanlanmış
--      bir kapatma, arka uçtan bir akış — metin hazır ve doğru olsun.
--      Eskisi kalsaydı o gün sessizce yanlış cümle gönderilirdi.
--
-- İade dalına dokunulmuyor: 'iade_edildi' yalnız koçtan gelebiliyor
-- (bkz. 4. bölüm, öğrenci yalnız 'onaylandi' vurabiliyor).
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_bildirim_gorev_onayi()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF NEW.ogretmen_onayi IS NOT DISTINCT FROM OLD.ogretmen_onayi
     OR NEW.ogretmen_onayi IS NULL THEN
    RETURN NEW;
  END IF;

  -- Kişinin kendi işaretlemesi: haber verilecek bir şey yok.
  IF NEW.onay_kaynagi = 'sistem' AND auth.uid() = NEW.student_id THEN
    RETURN NEW;
  END IF;

  PERFORM bildirim_ekle(
    NEW.student_id,
    'gorev',
    CASE WHEN NEW.ogretmen_onayi <> 'onaylandi' THEN 'Görevin iade edildi'
         WHEN NEW.onay_kaynagi = 'sistem'       THEN 'Görevin tamamlandı sayıldı ✓'
         ELSE 'Koçun görevini onayladı ✓' END,
    COALESCE(NEW.title, 'Görev')
      || CASE WHEN NEW.onay_notu IS NOT NULL THEN ' — ' || NEW.onay_notu ELSE '' END,
    NEW.id
  );
  RETURN NEW;
END $fn$;

REVOKE ALL ON FUNCTION public.trg_bildirim_gorev_onayi() FROM PUBLIC, anon, authenticated;

-- Tetikleyici `onay_kaynagi`yı da dinlemek ZORUNDA DEĞİL: kararın
-- kendisi (`ogretmen_onayi`) değişmeden kaynak değişemiyor (4. bölüm
-- onu sabitliyor). Kolon listesi olduğu gibi kalıyor.


-- ============================================================
-- DAVRANIŞ SINAMASI
--
-- SQL Editor sorguları TABLO SAHİBİ olarak çalışır ve sahibe RLS
-- UYGULANMAZ; `SET LOCAL ROLE authenticated` olmadan politikalar hiç
-- devreye girmez.
--
-- ── REDDEDİLME İKİ HATA SINIFINDAN GELİYOR ──────────────────
-- Bu tabloda korumalar iki ayrı tetikleyiciden geliyor ve bazısı
-- ERRCODE vermeyen `RAISE EXCEPTION` kullanıyor; o zaman SQLSTATE
-- P0001 (raise_exception) oluyor, 42501 değil. Sınamanın sorusu
-- "hangi kod" değil "reddedildi mi", o yüzden iki sınıf da
-- yakalanıyor. WHEN OTHERS kullanılmadı: o, gerçek bir arızayı da
-- "geçti" sayardı.
-- ============================================================
DROP TABLE IF EXISTS _sinama_sonucu;
CREATE TEMP TABLE _sinama_sonucu (sonuc TEXT);

DO $test$
DECLARE
  yalniz UUID;              -- koçsuz kişi
  koc UUID; ogr UUID;       -- koçlu çift (gerileme sınamaları)
  g1 UUID; g2 UUID; g3 UUID; vg UUID;
  p1 UUID; b1 UUID;
  red BOOLEAN; n INT; kaynak TEXT; onaylayan UUID; gecen INT := 0;
BEGIN
  -- Koçsuz kişi: onaylı koç bağı olmayan, yönetici OLMAYAN biri.
  -- Yönetici dışarıda çünkü admin_mi() onu her koşulda yetkili
  -- yapıyor ve sınama o dalı değil öğrenci dalını ölçüyor.
  SELECT u.id INTO yalniz
    FROM users u
   WHERE u.role <> 'admin'
     AND public.kocsuz_mu(u.id)
   ORDER BY CASE WHEN u.role = 'student' THEN 0 ELSE 1 END, u.created_at
   LIMIT 1;

  IF yalniz IS NULL THEN
    INSERT INTO _sinama_sonucu VALUES
      ('ATLANDI - kocsuz kullanici yok, davranis sinanamadi');
    RETURN;
  END IF;

  SELECT teacher_id, student_id INTO koc, ogr
    FROM teacher_students WHERE durum = 'onaylandi' LIMIT 1;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', yalniz)::text, true);

  -- a) kendine görev ekleyebiliyor
  INSERT INTO tasks (student_id, title) VALUES (yalniz, 'Kendi gorevim')
    RETURNING id INTO g1;
  IF g1 IS NULL THEN RAISE EXCEPTION 'SINAMA a: kocsuz ogrenci kendine gorev ekleyemedi'; END IF;
  gecen := gecen + 1;

  -- b) koç adı yazarak ekleyemiyor
  red := false;
  BEGIN
    INSERT INTO tasks (student_id, teacher_id, title)
      VALUES (yalniz, COALESCE(koc, yalniz), 'Uydurma koc');
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA b: ogrenci gorevine koc adi yazabildi'; END IF;
  gecen := gecen + 1;

  -- b2) damgalı görev ekleyemiyor (alan kilidi UPDATE'te, bu INSERT'te)
  red := false;
  BEGIN
    INSERT INTO tasks (student_id, title, is_done, ogretmen_onayi, onay_kaynagi)
      VALUES (yalniz, 'Uydurma damga', true, 'onaylandi', 'koc');
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA b2: ogrenci damgali gorev ekleyebildi'; END IF;
  gecen := gecen + 1;

  -- c) kendi görevinin başlığını değiştirebiliyor
  UPDATE tasks SET title = 'Yeni baslik' WHERE id = g1;
  SELECT count(*) INTO n FROM tasks WHERE id = g1 AND title = 'Yeni baslik';
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA c: kendi gorevinin basligini degistiremedi'; END IF;
  gecen := gecen + 1;

  -- d) kendi görevini kapatabiliyor, tarih düşüyor
  UPDATE tasks SET is_done = true WHERE id = g1;
  SELECT count(*) INTO n FROM tasks
   WHERE id = g1 AND is_done AND tamamlanma_tarihi IS NOT NULL;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA d: kocsuz ogrenci kendi gorevini kapatamadi'; END IF;
  gecen := gecen + 1;

  -- e) nesnel kayıt yokken damga vuramıyor
  red := false;
  BEGIN
    UPDATE tasks SET ogretmen_onayi = 'onaylandi' WHERE id = g1;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA e: kanitsiz goreve sistem damgasi vurulabildi'; END IF;
  gecen := gecen + 1;

  -- f) video görevinde damga vurulabiliyor, kaynak 'sistem' ve
  --    onaylayan BOŞ kalıyor
  INSERT INTO tasks (student_id, title, video_dis_id)
    VALUES (yalniz, 'Kendi video gorevim', 'dQw4w9WgXcQ')
    RETURNING id INTO vg;
  UPDATE tasks SET is_done = true, ogretmen_onayi = 'onaylandi' WHERE id = vg;
  SELECT onay_kaynagi, onaylayan_id INTO kaynak, onaylayan FROM tasks WHERE id = vg;
  IF kaynak <> 'sistem' OR onaylayan IS NOT NULL THEN
    RAISE EXCEPTION 'SINAMA f: sistem damgasi yanlis (kaynak %, onaylayan %)', kaynak, onaylayan;
  END IF;
  gecen := gecen + 1;

  -- g) 'iade_edildi' vuramıyor
  INSERT INTO tasks (student_id, title, video_dis_id)
    VALUES (yalniz, 'Iade denemesi', 'abcdefghijk')
    RETURNING id INTO g2;
  red := false;
  BEGIN
    UPDATE tasks SET is_done = true, ogretmen_onayi = 'iade_edildi' WHERE id = g2;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA g: ogrenci kendine iade damgasi vurabildi'; END IF;
  gecen := gecen + 1;

  -- h) kendi çalışma planını ve bloğunu açabiliyor, bloğu düzenliyor
  --
  -- Plan DOĞRUDAN eklenmiyor, uygulamanın kullandığı RPC çağrılıyor:
  -- 9. bölümdeki yetki dalı da böylece sınanıyor. Düz INSERT geçse
  -- bile RPC reddedebilirdi ve ekranda plan hiç açılmazdı.
  --
  -- Hafta UZAK bir gelecekte: calisma_planlari'nda
  -- UNIQUE (student_id, hafta_basi) var ve bu kişinin bu haftaya ait
  -- bir planı zaten duruyorsa sınama kendi kurduğu çakışmaya düşerdi.
  -- date_trunc('week') pazartesi veriyor; kısıt da pazartesi istiyor.
  --
  -- p_kopyala = false: kişinin geçmiş planları varsa yapılmayan
  -- blokları kopyalanır ve temizlik eksik kalırdı.
  SELECT public.calisma_plani_olustur(
           yalniz, date_trunc('week', now() + interval '120 weeks')::date, false)
    INTO p1;
  IF p1 IS NULL THEN
    RAISE EXCEPTION 'SINAMA h: kocsuz ogrenci kendi planini acamadi';
  END IF;
  -- Koç alanı BOŞ kalmalı: kendi açtığı plana kendini koç yazmak
  -- "koçum var" demek olurdu.
  SELECT count(*) INTO n FROM calisma_planlari WHERE id = p1 AND teacher_id IS NULL;
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA h: kendi planinda teacher_id dolu'; END IF;
  INSERT INTO calisma_bloklari (plan_id, gun, dilim, sira, tur, baslik)
    VALUES (p1, 0, 'aksam', 0, 'konu', 'Kendi blogum')
    RETURNING id INTO b1;
  UPDATE calisma_bloklari SET baslik = 'Blok duzenlendi' WHERE id = b1;
  SELECT count(*) INTO n FROM calisma_bloklari WHERE id = b1 AND baslik = 'Blok duzenlendi';
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA h: kocsuz ogrenci kendi blogunu duzenleyemedi'; END IF;
  gecen := gecen + 1;

  -- i) kendi bloğuna koç onayı yazamıyor
  red := false;
  BEGIN
    UPDATE calisma_bloklari SET koc_onayi = 'onaylandi' WHERE id = b1;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA i: kocsuz ogrenci kendi blogunu onaylayabildi'; END IF;
  gecen := gecen + 1;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  -- j) kendi işi kendine bildirim üretmiyor (8. ve 10. bölüm)
  --
  -- İki kaynak birden ölçülüyor: görev EKLEME (bildirim_gorev) ve
  -- damga (gorev_onay_bildirimi). İkincisi bu sınamanın bulgusu:
  -- "Koçun görevini onayladı ✓" diyordu ve koç yoktu.
  SELECT string_agg(baslik, ' | ') INTO kaynak FROM notifications
   WHERE user_id = yalniz AND tur = 'gorev' AND ilgili_id IN (g1, g2, vg);
  IF kaynak IS NOT NULL THEN
    RAISE EXCEPTION 'SINAMA j: kendi isine bildirim dustu: %', kaynak;
  END IF;
  gecen := gecen + 1;

  -- ── GERİLEME: KOÇLU ÖĞRENCİDE HİÇBİR ŞEY DEĞİŞMEDİ ────────
  IF ogr IS NOT NULL THEN
    INSERT INTO tasks (teacher_id, student_id, title)
      VALUES (koc, ogr, 'Koclu duz gorev') RETURNING id INTO g3;
    INSERT INTO tasks (teacher_id, student_id, title, video_dis_id)
      VALUES (koc, ogr, 'Koclu video gorevi', 'dQw4w9WgXcQ') RETURNING id INTO vg;

    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);

    -- k) düz görevi kapatamıyor
    red := false;
    BEGIN
      UPDATE tasks SET is_done = true WHERE id = g3;
      IF NOT FOUND THEN red := true; END IF;
    EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
    IF NOT red THEN RAISE EXCEPTION 'SINAMA k: koclu ogrenci duz gorevi kapatabildi'; END IF;
    gecen := gecen + 1;

    -- l) video görevini kapatabiliyor (eski istisna duruyor)
    UPDATE tasks SET is_done = true WHERE id = vg;
    SELECT count(*) INTO n FROM tasks WHERE id = vg AND is_done;
    IF n <> 1 THEN RAISE EXCEPTION 'SINAMA l: koclu ogrenci video gorevini kapatamadi'; END IF;
    gecen := gecen + 1;

    -- m) video görevinin başlığını değiştiremiyor
    red := false;
    BEGIN
      UPDATE tasks SET title = 'ele gecirildi' WHERE id = vg;
      IF NOT FOUND THEN red := true; END IF;
    EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
    IF NOT red THEN RAISE EXCEPTION 'SINAMA m: koclu ogrenci video gorevinin basligini degistirebildi'; END IF;
    gecen := gecen + 1;

    -- n) yabancı, koçsuz öğrencinin görevine dokunamıyor
    PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);
    red := false;
    BEGIN
      UPDATE tasks SET is_done = true WHERE id = g1;
      IF NOT FOUND THEN red := true; END IF;
    EXCEPTION WHEN insufficient_privilege OR raise_exception THEN red := true; END;
    IF NOT red THEN RAISE EXCEPTION 'SINAMA n: yabanci kocsuz ogrencinin gorevini kapatabildi'; END IF;
    gecen := gecen + 1;

    RESET ROLE;
    PERFORM set_config('request.jwt.claims', '', true);
    DELETE FROM tasks WHERE id IN (g3, vg);
  END IF;

  -- Temizlik. Başlığa göre siliniyor çünkü `vg` gerileme bölümünde
  -- yeniden kullanıldı ve koçsuz kişinin video görevinin kimliği
  -- kayboldu. Bildirim silinmiyor: (j) hiç üretilmediğini kanıtlıyor.
  DELETE FROM calisma_bloklari WHERE id = b1;
  DELETE FROM calisma_planlari WHERE id = p1;
  DELETE FROM tasks WHERE student_id = yalniz
    AND title IN ('Yeni baslik', 'Kendi video gorevim', 'Iade denemesi');

  INSERT INTO _sinama_sonucu VALUES (
    format('GECTI - %s davranis sinamasi%s', gecen,
           CASE WHEN ogr IS NULL
                THEN ' (onayli koc-ogrenci cifti yok: gerileme sinamalari atlandi)'
                ELSE '' END));
END $test$;

SELECT sonuc AS "kocsuz_ogrenci" FROM _sinama_sonucu;
