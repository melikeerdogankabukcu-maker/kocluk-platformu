-- =====================================================================
-- MEKAPP — Envanter PDF kovası (1/2)
-- 27 Aralık 2026
--
-- AYRI DOSYA, çünkü storage.objects üzerindeki ilkeler Supabase SQL
-- Editor'da tablo göçleriyle AYNI çalıştırmada güvenilir değil: kova
-- şemasının sahibi farklı ve tek işlemde çalıştırıldığında yetki
-- hatası veriyor. Önce bu, sonra envanter_pdf_atama_migration.sql.
--
-- Gerekçelerin tamamı ikinci dosyanın başında.
-- =====================================================================

-- ─────────────────────────────────────────────────────────────────────
-- 1) PDF'ler için ayrı kova
--
-- `homework` kovasına KONMUYOR, bilerek: depo bakımı (araclar/
-- depo_bakim.py, KOVA = "homework") o kovayı süpürüyor ve süresi dolan
-- kayıtların dosyalarını siliyor. Envanter formu bir teslim değil, bir
-- araç — koç onu yıllarca kullanacak. Oraya konsa 90 gün sonra
-- envanterin kendisi silinirdi.
--
-- PDF dışına kapalı: tarayıcıda pdf.js ile çizilecek, başka bir tür
-- gelirse öğrenciye boş sayfa açardı.
-- ─────────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('envanter', 'envanter', false, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ── KOLONLAR ÖNCE ────────────────────────────────────────────────
-- Okuma ilkesi aşağıda koc_envanterleri.pdf_yolu'na bakıyor, yani
-- kolon ilkeden ÖNCE var olmalı. İkinci dosyada da `if not exists`
-- ile duruyor; orada kalması dosyanın kendi başına okunabilmesi için.
alter table public.koc_envanterleri
  add column if not exists pdf_yolu   text,
  add column if not exists pdf_sayfa  int;

-- Yol düzeni: <sahip_id>/<rastgele>.pdf
-- İlk klasör sahibin kimliği; yazma izni buna bakıyor.
drop policy if exists "Envanter pdf yazma" on storage.objects;
create policy "Envanter pdf yazma"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'envanter'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Envanter pdf silme" on storage.objects;
create policy "Envanter pdf silme"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'envanter'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.admin_mi())
  );

-- ── OKUMA İZNİ ENVANTERİN KENDİSİNE BAKIYOR ──────────────────────
-- Ayrı bir kural yazmıyoruz: "bu PDF'i okuyabilir misin" sorusunun
-- cevabı "bu envanteri görebiliyor musun" ile aynı. koc_envanterleri
-- üzerindeki ilkeler (sahibi, öğrencisi, kurumu) burada da geçerli,
-- çünkü alt sorgu çağıranın yetkisiyle çalışıyor.
--
-- Böylece envanter paylaşımı değiştiğinde dosya izni kendiliğinden
-- onu takip ediyor; iki ayrı yerde iki ayrı kural tutmak, birini
-- güncelleyip diğerini unutmanın kısa yolu olurdu.
drop policy if exists "Envanter pdf okuma" on storage.objects;
create policy "Envanter pdf okuma"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'envanter'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.koc_envanterleri ke
        where ke.pdf_yolu = storage.objects.name
      )
    )
  );
