-- ============================================================
-- HESAP SİLME — kullanıcı kendi hesabını uygulama içinden silebilsin
--
-- NEDEN: Apple App Store (Guideline 5.1.1(v)) ve Google Play, hesap
-- açılabilen her uygulamada hesabın UYGULAMA İÇİNDEN silinebilmesini
-- zorunlu tutuyor. Panelden yönetici eliyle silme bu şartı karşılamıyor;
-- eksikse uygulama doğrudan reddediliyor.
--
-- MEVCUT DURUM: kullanici_silme_migration.sql ile
-- public.users.id -> auth.users(id) ON DELETE CASCADE kuruldu.
-- Yani auth.users satırı gidince profil ve ona bağlı zincir de gidiyor.
-- Eksik olan tek şey: kullanıcının kendi satırını silebilmesi.
--
-- ÇÖZÜM: SECURITY DEFINER bir fonksiyon. auth şemasına yazma yetkisi
-- yalnızca fonksiyonun sahibinde (postgres); çağıran kullanıcıda değil.
-- Fonksiyon sadece auth.uid() satırını siliyor, parametre almıyor —
-- yani başkasının hesabını silmek için kullanılabilecek bir yüzeyi yok.
--
-- ── DEPO SATIRI NEDEN YOK ───────────────────────────────────────
-- Bu göçün ilk hâlinde şöyle bir satır vardı:
--
--     DELETE FROM storage.objects WHERE owner = v_uid;
--
-- ÖLÇÜLDÜ (1 Aralık 2026, hesap_silme_dogrulama.sql 4. satır):
-- storage.objects üzerinde `protect_objects_delete` tetikleyicisi
-- duruyor ve o satırı reddediyor:
--
--     ERROR 42501: Direct deletion from storage tables is not
--     allowed. Use the Storage API instead.
--
-- Fonksiyon tek işlem olduğu için hata HER ŞEYİ geri alıyordu:
-- kullanıcı "Hesabımı kalıcı olarak sil" diyor, ham veritabanı
-- hatasını görüyor ve hesap silinmiyordu. Apple 5.1.1(v) tam da bu
-- akışı zorunlu tuttuğu için sessiz kalınamazdı.
--
-- Satır KALDIRILDI, düzeltilmedi. Tetikleyici devre dışı bırakılsa
-- bile işe yaramazdı: 24 Kasım'da ölçüldü, storage.objects satırını
-- silmek diskteki dosyayı silmiyor — dosya erişilemez hâlde kalıyor
-- ve kullanım rakamı düşmüyor. O yol yerden kazandırmıyor, üstüne
-- bir daha toplanamayacak çöp bırakıyor. Dosyayı gerçekten silmenin
-- tek yolu Storage API.
--
-- ── DOSYALAR NE OLUYOR ──────────────────────────────────────────
-- Hesap gidince dosyalar sahipsiz kalıyor: hiçbir kayıttan
-- gösterilmiyorlar ve okuma politikası `yol_sahibi(name) = auth.uid()`
-- ya da koç bağı istediği için kimse açamıyor — bağ satırı da cascade
-- ile gitti. `araclar/depo_bakim.py` sahipsizleri siliyor; bakım
-- çalıştırılınca yer de geri geliyor.
--
-- İstemciye silme yetkisi VERİLMEDİ: storage.objects'te homework
-- kovası için DELETE politikası yok ve açılmamalı. Açılsaydı öğrenci
-- gönderdiği ödev fotoğrafını sonradan silebilirdi; o fotoğraf koçun
-- dayandığı kanıt.
--
-- Kurulumu doğrulamak için: hesap_silme_dogrulama.sql
--
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- ============================================================

CREATE OR REPLACE FUNCTION public.hesabimi_sil()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  -- Oturum yoksa hiçbir şey yapma. auth.uid() null iken
  -- "DELETE ... WHERE id = null" zaten 0 satır siler ama
  -- niyeti açık bırakmak için elle kontrol ediliyor.
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadi';
  END IF;

  -- Depo dosyalarına BURADAN dokunulmuyor. Ölçüldü (1 Aralık 2026):
  -- storage.objects üzerinde `protect_objects_delete` tetikleyicisi
  -- duruyor ve doğrudan DELETE'i 42501 ile reddediyor. Fonksiyon tek
  -- işlem olduğu için o hata HER ŞEYİ geri alırdı: kullanıcı "sil"
  -- diyor, ham veritabanı hatası görüyor, hesap silinmiyor.
  --
  -- Tetikleyici kaldırılsa bile bu satır işe yaramazdı: 24 Kasım'da
  -- ölçüldü, storage.objects satırını silmek diskteki dosyayı
  -- silmiyor — dosya erişilemez kalıyor, kullanım rakamı düşmüyor.
  -- Dosyayı gerçekten silmenin tek yolu Storage API; sahipsiz
  -- kalanları `araclar/depo_bakim.py` topluyor.

  -- Asıl silme. ON DELETE CASCADE zinciri public.users'ı ve ona
  -- bağlı tüm satırları (gorevler, deneme sonuclari, mesajlar,
  -- bildirimler, rozetler, bağlantılar) beraberinde götürür.
  DELETE FROM auth.users WHERE id = v_uid;
END;
$$;

-- PostgreSQL yeni fonksiyonlara PUBLIC için otomatik EXECUTE veriyor.
-- guvenlik_duzeltme_2_migration.sql'de tam bu yüzden açık oluşmuştu:
-- anon anahtarla SECURITY DEFINER fonksiyon çağrılabiliyordu.
-- Burada önce geri alınıyor, sonra yalnızca giriş yapmış kullanıcıya
-- veriliyor.
REVOKE ALL ON FUNCTION public.hesabimi_sil() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.hesabimi_sil() FROM anon;
GRANT EXECUTE ON FUNCTION public.hesabimi_sil() TO authenticated;

-- ============================================================
-- Doğrulama:
--
--   SELECT proname, prosecdef FROM pg_proc
--   WHERE proname = 'hesabimi_sil';
--   -- prosecdef true olmali
--
--   SELECT grantee, privilege_type
--   FROM information_schema.role_routine_grants
--   WHERE routine_name = 'hesabimi_sil';
--   -- yalnizca authenticated gorunmeli, PUBLIC/anon gorunmemeli
--
-- Test: bir test hesabıyla giriş yapıp uygulamadan silin, sonra
--   SELECT count(*) FROM auth.users WHERE email = 'test@...';  -- 0
--   SELECT count(*) FROM public.users WHERE email = 'test@...'; -- 0
-- ============================================================
