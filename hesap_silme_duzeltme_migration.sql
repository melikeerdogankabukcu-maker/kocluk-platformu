-- ============================================================
-- HESAP SİLME DÜZELTMESİ — fonksiyon depo satırı yüzünden çalışmıyordu
--
-- ÖLÇÜLDÜ (1 Aralık 2026, hesap_silme_dogrulama.sql 4. satır):
--   storage.objects üzerinde `protect_objects_delete` tetikleyicisi
--   duruyor. hesap_silme_migration.sql'deki
--
--       DELETE FROM storage.objects WHERE owner = v_uid;
--
--   satırı bu tetikleyiciye takılıyor:
--
--       ERROR 42501: Direct deletion from storage tables is not
--       allowed. Use the Storage API instead.
--
--   Fonksiyon tek işlem olduğu için hata her şeyi geri alıyor:
--   kullanıcı "Hesabımı kalıcı olarak sil" diyor, ham veritabanı
--   hatasını görüyor ve HESAP SİLİNMİYOR. Apple 5.1.1(v) tam da bu
--   akışı zorunlu tuttuğu için sessiz kalamazdı.
--
-- NEDEN SATIRI KALDIRIYORUZ, DÜZELTMİYORUZ:
-- Tetikleyici devre dışı bırakılsa bile satırı silmek işe yaramazdı.
-- 24 Kasım'da ölçüldü: storage.objects satırını silmek diskteki
-- dosyayı silmiyor; dosya erişilemez hâlde kalıyor ve kullanım
-- rakamı düşmüyor. Yani o yol yerden kazandırmıyor, üstüne bir daha
-- toplanamayacak çöp bırakıyor. Dosyayı gerçekten silmenin tek yolu
-- Storage API — `araclar/depo_bakim.py` onu kullanıyor.
--
-- DOSYALAR NE OLACAK:
-- Hesap gidince dosyalar sahipsiz kalıyor: hiçbir kayıttan
-- gösterilmiyorlar ve okuma politikası `yol_sahibi(name) = auth.uid()`
-- ya da koç bağı istediği için kimse açamıyor — bağ satırı da cascade
-- ile gitti. `depo_bakim.py` sahipsizleri zaten siliyor; bakım
-- çalıştırılınca yer de geri geliyor.
--
-- İstemciye silme yetkisi VERİLMEDİ: storage.objects'te homework
-- kovası için DELETE politikası yok ve açılmamalı. Açılsaydı öğrenci
-- gönderdiği ödev fotoğrafını sonradan silebilirdi; o fotoğraf koçun
-- dayandığı kanıt.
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
  -- "DELETE ... WHERE id = null" zaten 0 satır siler ama niyeti
  -- açık bırakmak için elle kontrol ediliyor.
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadi';
  END IF;

  -- Depo dosyalarına BURADAN dokunulmuyor (yukarıdaki gerekçe).
  -- Sahipsiz kalan dosyaları araclar/depo_bakim.py topluyor.

  -- ON DELETE CASCADE zinciri public.users'ı ve ona bağlı tüm
  -- satırları (gorevler, deneme sonuclari, mesajlar, bildirimler,
  -- rozetler, bağlantılar) beraberinde götürür.
  DELETE FROM auth.users WHERE id = v_uid;
END;
$$;

-- CREATE OR REPLACE yetkileri korur, ama imza değişirse ya da
-- fonksiyon bir gün DROP/CREATE ile yeniden kurulursa PostgreSQL
-- PUBLIC'e otomatik EXECUTE verir. Tekrarı zararsız, eksikliği açık.
REVOKE ALL ON FUNCTION public.hesabimi_sil() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.hesabimi_sil() FROM anon;
GRANT EXECUTE ON FUNCTION public.hesabimi_sil() TO authenticated;

-- ============================================================
-- Doğrulama: hesap_silme_dogrulama.sql'i tekrar çalıştırın.
-- 4. satır ('storage silme engeli') hâlâ KALDI dönecek — tetikleyici
-- yerinde duruyor, kaldırmıyoruz. Önemli olan fonksiyonun artık o
-- tetikleyiciye dokunmaması.
--
-- Asıl sınama canlı: bir test hesabıyla giriş yapıp uygulamadan silin.
--   SELECT count(*) FROM auth.users   WHERE email = 'test@...';  -- 0
--   SELECT count(*) FROM public.users WHERE email = 'test@...';  -- 0
-- ============================================================
