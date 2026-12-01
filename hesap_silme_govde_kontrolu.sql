-- SALT OKUNUR. Düzeltme uygulandı mı: fonksiyonun gövdesinde
-- storage.objects silme satırı kaldı mı?
SELECT
  CASE WHEN prosrc ILIKE '%storage.objects%' THEN 'KALDI' ELSE 'GECTI' END
    AS "duzeltme",
  CASE WHEN prosrc ILIKE '%storage.objects%'
       THEN 'govdede hala storage.objects var -- duzeltme calismamis'
       ELSE 'govdede storage.objects yok -- fonksiyon artik tetikleyiciye dokunmuyor'
  END AS "ayrinti",
  prosecdef AS "security_definer"
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'hesabimi_sil';
