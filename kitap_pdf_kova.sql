-- =====================================================================
-- MEKAPP — Kitap PDF kovası (1/2)
-- 27 Aralık 2026
--
-- AYRI DOSYA: storage.objects ilkeleri Supabase SQL Editor'da tablo
-- göçleriyle aynı çalıştırmada güvenilir değil. Önce bu, sonra
-- kitap_pdf_migration.sql.
--
-- ── NEDEN ────────────────────────────────────────────────────────────
-- Soru bankası bugün SAYFA FOTOĞRAFLARINDAN oluşuyor: koç her sayfayı
-- tek tek çekip ilk soru numarası ve cevap anahtarıyla yüklüyor. Elde
-- PDF varken bu gereksiz bir ara adım — ve çoğu yayın PDF olarak
-- duruyor.
--
-- PDF, fotoğrafın YERİNE geçmiyor, yanına geliyor: bugün yüklü 15
-- banka ve cevap anahtarları olduğu gibi çalışmaya devam ediyor, tek
-- bir sayfayı telefonla çekmek hâlâ pratik.
--
-- ── İNDİRME ──────────────────────────────────────────────────────────
-- Kova KAPALI ve ham dosya hiçbir yerde indirilebilir bağlantı olarak
-- verilmiyor: arayüz sayfaları tuvale çiziyor, PDF'in kendisini
-- kullanıcıya sunmuyor.
--
-- Bunun sınırını açıkça yazıyorum: sayfa tarayıcıda çizildiğine göre
-- içerik öğrencinin cihazına İNİYOR. Ekran görüntüsü her zaman
-- mümkün, ağ trafiğini açan biri görüntülere ulaşır. Buradaki kural
-- kopyalamayı imkânsız kılmıyor, zahmetli kılıyor ve ham dosyayı
-- dolaşıma sokmuyor. Telif tarafında savunulabilir olan da bu.
--
-- ── NEDEN homework KOVASI DEĞİL ──────────────────────────────────────
-- araclar/depo_bakim.py 'homework'u süpürüyor ve süresi dolan
-- kayıtların dosyalarını siliyor. Kitap bir teslim değil, yıllarca
-- kullanılan kaynak. Envanterde olduğu gibi ayrı kova.
--
-- Sınır 50 MB: envanterdeki 10 MB bir forma yeter, kitaba yetmez.
-- =====================================================================

begin;

-- Okuma ilkesi aşağıda soru_bankalari.pdf_yolu'na bakıyor; kolon
-- ilkeden ÖNCE var olmalı. İkinci dosyada da `if not exists` ile
-- duruyor, orada kalması o dosyanın kendi başına okunabilmesi için.
alter table public.soru_bankalari
  add column if not exists pdf_yolu   text,
  add column if not exists pdf_sayfa  int;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kitap', 'kitap', false, 52428800, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Yol düzeni: <sahip_id>/<rastgele>.pdf
-- Sahibi koç da olabilir öğrenci de: kendi kaynağını kuran öğrenci
-- (L.3'te videoda yapıldığı gibi) kendi kitabını da yükleyebiliyor.
-- Yazma izni ilk klasöre bakıyor, role değil.
drop policy if exists "Kitap pdf yazma" on storage.objects;
create policy "Kitap pdf yazma"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'kitap'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Kitap pdf silme" on storage.objects;
create policy "Kitap pdf silme"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'kitap'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.admin_mi())
  );

-- ── OKUMA İZNİ KİTABIN KENDİSİNE BAKIYOR ─────────────────────────
-- "Bu PDF'i okuyabilir misin" sorusunun cevabı "bu bankayı
-- görebiliyor musun" ile aynı. soru_bankalari üzerindeki ilke
-- (sahibi, aynı kurum, onaylı koçu, atanmış öğrenci, velisi) burada
-- da geçerli: alt sorgu çağıranın yetkisiyle çalışıyor.
--
-- Böylece atama değiştiğinde dosya izni kendiliğinden takip ediyor.
drop policy if exists "Kitap pdf okuma" on storage.objects;
create policy "Kitap pdf okuma"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'kitap'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.soru_bankalari sb
        where sb.pdf_yolu = storage.objects.name
      )
    )
  );

commit;
