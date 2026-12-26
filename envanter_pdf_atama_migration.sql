-- =====================================================================
-- MEKAPP — Envanter: PDF ve atama (2/2)
-- 27 Aralık 2026
--
-- İki istek, aynı modüle:
--   M.2  Envantere PDF yüklenebilsin, öğrenci üstüne yazabilsin
--   M.3  Koç envanteri öğrenciye atayabilsin
--
-- ── BUGÜNKÜ HÂLİ ─────────────────────────────────────────────────────
-- Envanter uygulama içinde tanımlanan sorulardan ibaret: koç
-- `koc_envanterleri.tanim` içine soruları yazıyor, öğrenci koçunun
-- BÜTÜN envanterlerini görüp istediğini dolduruyor. Atama diye bir
-- kavram yok.
--
-- Gerçekte kullanılan envanterlerin çoğu basılı form. Koçun onları
-- soru soru uygulamaya geçirmesi hem uzun hem de formu bozuyor:
-- ölçeğin kendi yerleşimi, yönergesi, puanlama anahtarı kâğıdın
-- üstünde duruyor. Bu yüzden PDF olduğu gibi yükleniyor ve öğrenci
-- ekranda onun üstüne yazıyor.
--
-- ── ENVANTER ARTIK İKİ TÜRDEN BİRİ ───────────────────────────────────
--   • soru tabanlı → `tanim.sorular` dolu, `pdf_yolu` boş (bugünküler)
--   • PDF tabanlı  → `pdf_yolu` dolu, `tanim` = '{"sorular": []}'
--
-- `tanim` bir NESNE ve soru dizisi onun içinde (`{"sorular": [...]}`),
-- dizinin kendisi değil. Kısıt da oraya bakıyor; doğrudan diziymiş
-- gibi bakmak canlı veride "non-array" hatası veriyordu. `tanim`
-- NOT NULL olduğu için PDF tabanlıda boş soru dizisiyle yazılıyor.
-- Kısıt ikisinden birini zorunlu kılıyor; ikisi de boş bir envanter
-- öğrenciye boş bir ekran açardı.
--
-- Cevap da türe göre ayrı yerde duruyor: soru tabanlıda `cevaplar`,
-- PDF tabanlıda `karalamalar` (sayfa numarası → çizgiler). Aynı
-- kolona tıkıştırmak, koçun değerlendirme ekranının hangisini
-- çizeceğini bilememesi demekti.
--
-- ── ATAMA ÖNERİDİR, KAPI DEĞİL ───────────────────────────────────────
-- Atanan envanter öğrencinin listesinde başa geçiyor ve bildirim
-- gidiyor, ama diğerleri doldurulabilir kalıyor. "Yalnız atanan
-- görünsün" demek, koç atamayı unuttuğunda öğrencinin hiçbir envanter
-- görememesi demekti — bugün doldurulabilen şeyler kaybolurdu.
-- =====================================================================

begin;

-- ÖN KOŞUL: envanter_pdf_kova.sql çalışmış olmalı (kova + ilkeleri).

-- ─────────────────────────────────────────────────────────────────────
-- 2) Envanterin PDF tarafı
-- ─────────────────────────────────────────────────────────────────────
alter table public.koc_envanterleri
  add column if not exists pdf_yolu   text,
  add column if not exists pdf_sayfa  int;

comment on column public.koc_envanterleri.pdf_yolu is
  'envanter kovasındaki yol (<sahip_id>/<ad>.pdf). Doluysa envanter PDF tabanlı, tanim boş kalır.';
comment on column public.koc_envanterleri.pdf_sayfa is
  'PDF sayfa sayısı. Yükleyen taraf yazıyor; öğrenci ekranı kaç tuval çizeceğini buradan biliyor.';

-- Boş envanter olamaz: ya soru ya PDF.
alter table public.koc_envanterleri
  drop constraint if exists envanter_bos_olamaz;
alter table public.koc_envanterleri
  add constraint envanter_bos_olamaz check (
    pdf_yolu is not null
    or (
      jsonb_typeof(tanim -> 'sorular') = 'array'
      and jsonb_array_length(tanim -> 'sorular') > 0
    )
  );

-- ─────────────────────────────────────────────────────────────────────
-- 3) Öğrencinin PDF üstüne yazdıkları
--
-- Biçim: { "1": [çizgi, ...], "2": [...] } — anahtar sayfa numarası.
-- Çizgiler ORANLI nokta tutuyor (src/lib/karalama.js), piksel değil:
-- öğrenci telefonda yazıp koç ekranda büyük görünce kayma olmasın.
-- ─────────────────────────────────────────────────────────────────────
alter table public.envanter_sonuclari
  add column if not exists karalamalar jsonb not null default '{}'::jsonb;

comment on column public.envanter_sonuclari.karalamalar is
  'PDF tabanlı envanterde sayfa numarası → çizgi dizisi. Soru tabanlıda boş kalır, cevaplar kullanılır.';

-- ─────────────────────────────────────────────────────────────────────
-- 4) Atamalar
--
-- Hedef ya hazır envanter (envanter_kod) ya koçun envanteri
-- (koc_envanteri_id) — envanter_sonuclari'ndaki ikiliğin aynısı.
--
-- envanter_adi neden burada duruyor: hazır envanterlerin adları
-- yalnız arayüz kodunda (src/lib/envanterler.js), veritabanında yok.
-- Bildirimi yazan tetikleyicinin adı bir yerden okuması gerekiyor;
-- atayan taraf yazıyor.
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.envanter_atamalari (
  id                uuid primary key default gen_random_uuid(),
  student_id        uuid not null references public.users(id) on delete cascade,
  atayan_id         uuid not null references public.users(id) on delete cascade,
  envanter_kod      text,
  koc_envanteri_id  uuid references public.koc_envanterleri(id) on delete cascade,
  envanter_adi      text not null,
  not_metni         text,
  son_tarih         date,
  created_at        timestamptz not null default now(),
  constraint atama_tek_hedef check (
    (envanter_kod is not null) <> (koc_envanteri_id is not null)
  )
);

-- Aynı envanter aynı öğrenciye iki kez atanmasın: ikinci atama yeni
-- bir satır değil, var olanın tazelenmesi olmalı. İki ayrı kısmi
-- indeks, çünkü hedef kolonlarından biri her zaman NULL.
create unique index if not exists envanter_atama_hazir_tek
  on public.envanter_atamalari (student_id, envanter_kod)
  where envanter_kod is not null;
create unique index if not exists envanter_atama_koc_tek
  on public.envanter_atamalari (student_id, koc_envanteri_id)
  where koc_envanteri_id is not null;

alter table public.envanter_atamalari enable row level security;

drop policy if exists "Atamayi ilgilisi gorur" on public.envanter_atamalari;
create policy "Atamayi ilgilisi gorur"
  on public.envanter_atamalari for select
  using (
    student_id = auth.uid()
    or public.ogrencim_mi(student_id)
    or public.admin_mi()
  );

-- Atamayı yalnız koç yapar ve yalnız KENDİ öğrencisine.
-- ogrencim_mi onaylı bağ arıyor; bağ yoksa atama da yok.
drop policy if exists "Atamayi koc yonetir" on public.envanter_atamalari;
create policy "Atamayi koc yonetir"
  on public.envanter_atamalari for all
  using (public.ogrencim_mi(student_id) or public.admin_mi())
  with check (
    (public.ogrencim_mi(student_id) or public.admin_mi())
    and atayan_id = auth.uid()
  );

-- ─────────────────────────────────────────────────────────────────────
-- 5) Atama bildirimi
--
-- Atama sessiz kalırsa öğrenci envanter listesine kendiliğinden
-- bakmadıkça atandığını öğrenemez; atamanın tek anlamı da bu zaten.
-- ─────────────────────────────────────────────────────────────────────
create or replace function public.trg_bildirim_envanter_atama()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.bildirim_ekle(
    NEW.student_id,
    'envanter',
    'Yeni envanter atandı',
    NEW.envanter_adi
      || case when NEW.son_tarih is not null
              then ' · son ' || to_char(NEW.son_tarih, 'DD.MM.YYYY')
              else '' end,
    NEW.id
  );
  return NEW;
end;
$$;

drop trigger if exists bildirim_envanter_atama on public.envanter_atamalari;
create trigger bildirim_envanter_atama
  after insert on public.envanter_atamalari
  for each row execute function public.trg_bildirim_envanter_atama();

-- =====================================================================
-- SINAMA
-- =====================================================================
do $sinama$
declare
  v_koc    uuid;
  v_ogr    uuid;
  v_id     uuid;
  v_sayi   int;
begin
  -- a) Ön koşul: kova dosyası çalışmış mı?
  --    Bu dosya tek başına çalıştırılırsa PDF'in gidecek yeri olmaz
  --    ve hata ancak koç dosya yüklemeye kalkınca görünürdü.
  select count(*) into v_sayi from storage.buckets
   where id = 'envanter' and public = false
     and allowed_mime_types @> array['application/pdf'];
  if v_sayi <> 1 then
    raise exception 'SINAMA a: envanter kovasi yok — once envanter_pdf_kova.sql calistirin';
  end if;

  -- b) Boş envanter gerçekten reddediliyor mu?
  --    GERÇEK bir sahip kimliğiyle deneniyor: uydurma kimlik kullansaydık
  --    yabancı anahtar da patlayabilirdi ve onu "beklenen" saymak, kısıt
  --    hiç çalışmasa bile sınamayı geçirirdi.
  select id into v_koc from public.users limit 1;
  if v_koc is null then
    raise notice 'SINAMA b atlandi: hic kullanici yok';
  else
    begin
      insert into public.koc_envanterleri (sahip_id, ad, tanim)
      values (v_koc, '__sinama__', '{"sorular": []}'::jsonb);
      delete from public.koc_envanterleri
       where sahip_id = v_koc and ad = '__sinama__';
      raise exception 'SINAMA b: sorusuz ve pdfsiz envanter kabul edildi';
    exception when check_violation then null;    -- beklenen
    end;
  end if;
  v_koc := null;

  -- c) Aynı envanter aynı öğrenciye iki kez atanamıyor mu?
  select ts.teacher_id, ts.student_id into v_koc, v_ogr
    from public.teacher_students ts
   where ts.durum = 'onaylandi' limit 1;

  if v_koc is null then
    raise notice 'SINAMA c atlandi: onayli bag yok';
  else
    insert into public.envanter_atamalari
      (student_id, atayan_id, envanter_kod, envanter_adi)
    values (v_ogr, v_koc, '__sinama__', 'Sinama envanteri')
    returning id into v_id;

    begin
      insert into public.envanter_atamalari
        (student_id, atayan_id, envanter_kod, envanter_adi)
      values (v_ogr, v_koc, '__sinama__', 'Sinama envanteri');
      delete from public.envanter_atamalari where id = v_id;
      raise exception 'SINAMA c: ayni envanter iki kez atanabildi';
    exception when unique_violation then null;   -- beklenen
    end;

    -- d) Bildirim gerçekten düştü mü?
    select count(*) into v_sayi from public.notifications
     where ilgili_id = v_id and tur = 'envanter';
    if v_sayi <> 1 then
      delete from public.envanter_atamalari where id = v_id;
      raise exception 'SINAMA d: atama bildirimi olusmadi (% adet)', v_sayi;
    end if;

    -- Sınama satırlarını topluyoruz; bildirim atamaya bağlı olduğu
    -- için onunla birlikte gidiyor.
    delete from public.notifications where ilgili_id = v_id;
    delete from public.envanter_atamalari where id = v_id;
  end if;

  raise notice 'SINAMA tamam: pdf kovasi, bos envanter kisiti, atama tekligi ve bildirim.';
end;
$sinama$;

commit;
