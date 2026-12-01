-- ============================================================
-- HESAP SİLME — DOĞRULAMA (salt okunur, hiçbir şeyi değiştirmez)
--
-- hesap_silme_migration.sql çalıştıktan SONRA bunu çalıştırın.
-- SQL Editor yalnız son sorgunun sonucunu gösterdiği için bütün
-- kontroller tek tabloda birleştirildi.
--
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- ============================================================

SELECT sira, kontrol, sonuc, ayrinti FROM (

  -- 1) Fonksiyon var mı ve SECURITY DEFINER mı?
  --    Olmasaydı çağıran kullanıcının auth.users'a yazma yetkisi
  --    olmadığı için silme hiç çalışmazdı.
  SELECT 1 AS sira, 'fonksiyon SECURITY DEFINER' AS kontrol,
         CASE WHEN bool_or(p.prosecdef) THEN 'GECTI' ELSE 'KALDI' END AS sonuc,
         CASE WHEN count(*) = 0 THEN 'hesabimi_sil bulunamadi'
              ELSE 'prosecdef=' || bool_or(p.prosecdef)::text END AS ayrinti
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'hesabimi_sil'

  -- 2) Yetki yalnız authenticated'te mi?
  --    PostgreSQL yeni fonksiyona PUBLIC için otomatik EXECUTE verir;
  --    geri alınmazsa anon anahtarla çağrılabilir.
  UNION ALL
  SELECT 2, 'yetki yalniz authenticated',
         CASE WHEN count(*) FILTER (WHERE grantee IN ('PUBLIC', 'anon')) > 0
                   THEN 'KALDI'
              WHEN count(*) FILTER (WHERE grantee = 'authenticated') = 0
                   THEN 'KALDI'
              ELSE 'GECTI' END,
         coalesce(string_agg(DISTINCT grantee, ', '), 'hic yetki yok')
    FROM information_schema.role_routine_grants
   WHERE routine_schema = 'public' AND routine_name = 'hesabimi_sil'
     AND privilege_type = 'EXECUTE'

  -- 3) public.users -> auth.users ON DELETE CASCADE duruyor mu?
  --    Fonksiyon yalnız auth.users satırını siliyor; profil ve ona
  --    bağlı zincir bu cascade ile gidiyor. Yoksa hesap "silindi"
  --    görünür ama profil listede kalır.
  UNION ALL
  SELECT 3, 'users cascade',
         CASE WHEN bool_or(c.confdeltype = 'c') THEN 'GECTI' ELSE 'KALDI' END,
         CASE WHEN count(*) = 0 THEN 'auth.users yabanci anahtari yok'
              ELSE 'confdeltype=' || string_agg(c.confdeltype, ',') END
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public' AND t.relname = 'users'
     AND c.contype = 'f' AND c.confrelid = 'auth.users'::regclass

  -- 4) storage.objects üzerindeki DELETE tetikleyicileri.
  --    24 Kasım'da ölçüldü: storage.protect_delete() doğrudan
  --    DELETE FROM storage.objects'i engelliyor (42501). Fonksiyonun
  --    içinde böyle bir DELETE var; tetikleyici duruyorsa çağrı hata
  --    verir ve işlem geri alınır — yani hesap HİÇ silinmez.
  --    'KALDI' dönerse fonksiyondaki depo satırı kaldırılmalı.
  UNION ALL
  SELECT 4, 'storage silme engeli',
         CASE WHEN count(*) > 0 THEN 'KALDI' ELSE 'GECTI' END,
         coalesce(string_agg(tg.tgname, ', '), 'engelleyici tetikleyici yok')
    FROM pg_trigger tg
    JOIN pg_class c ON c.oid = tg.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'storage' AND c.relname = 'objects'
     AND NOT tg.tgisinternal
     AND (tg.tgtype & 8) = 8        -- DELETE tetikleyicisi

  -- 5) RLS kapalı tablo kaldı mı?
  --    public şemasında RLS'siz tablo, anon anahtarla okunabilen
  --    tablo demek.
  UNION ALL
  SELECT 5, 'RLS kapali tablo',
         CASE WHEN count(*) > 0 THEN 'KALDI' ELSE 'GECTI' END,
         coalesce(string_agg(c.relname, ', ' ORDER BY c.relname),
                  'hepsinde RLS acik')
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r'
     AND NOT c.relrowsecurity

  -- 6) RLS açık ama hiç politikası olmayan tablo.
  --    Bu tablolar kimseye görünmez; sessizce boş liste dönen
  --    ekranların bilinen sebebi.
  UNION ALL
  SELECT 6, 'RLS acik ama politikasiz',
         CASE WHEN count(*) > 0 THEN 'BAK' ELSE 'GECTI' END,
         coalesce(string_agg(c.relname, ', ' ORDER BY c.relname), 'yok')
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity
     AND NOT EXISTS (SELECT 1 FROM pg_policies p
                      WHERE p.schemaname = 'public'
                        AND p.tablename = c.relname)

) x ORDER BY sira;
