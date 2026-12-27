-- =====================================================================
-- MEKAPP — Kitap PDF (2/2): sayfa karalamaları
-- 27 Aralık 2026
--
-- ÖN KOŞUL: kitap_pdf_kova.sql çalışmış olmalı.
-- Gerekçelerin tamamı orada.
--
-- ── ÖĞRENCİ PDF ÜSTÜNE YAZIYOR ───────────────────────────────────────
-- Test çözerken yazılanlar `oturum_karalamalari`na gidiyor: oraya
-- yazmak bir test OTURUMU gerektiriyor. Kitabın üstüne çalışmak ise
-- oturumsuz bir iş — öğrenci kitabı açıp konu anlatımının kenarına
-- not düşüyor, soruyu çözüyor, bir dahaki sefere kaldığı yerden
-- devam ediyor. Bu yüzden ayrı tablo.
--
-- Anahtar (öğrenci × banka × sayfa): her sayfanın tek hâli var ve
-- üstüne yazıldıkça güncelleniyor. Tarihli sürüm tutulmuyor — kitap
-- defteri gibi davranıyor, sınav kâğıdı gibi değil.
-- =====================================================================

begin;

alter table public.soru_bankalari
  add column if not exists pdf_yolu   text,
  add column if not exists pdf_sayfa  int;

comment on column public.soru_bankalari.pdf_yolu is
  'kitap kovasındaki yol (<sahip_id>/<ad>.pdf). Doluysa banka PDF tabanlı; sayfa fotoğrafları yine olabilir.';

create table if not exists public.kitap_karalamalari (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.users(id) on delete cascade,
  banka_id    uuid not null references public.soru_bankalari(id) on delete cascade,
  sayfa       int  not null check (sayfa > 0),
  cizgiler    jsonb not null default '[]'::jsonb,
  updated_at  timestamptz not null default now(),
  unique (student_id, banka_id, sayfa)
);

alter table public.kitap_karalamalari enable row level security;

-- Öğrenci kendi yazdıklarını yönetiyor.
drop policy if exists "Kitap karalamasini sahibi yonetir" on public.kitap_karalamalari;
create policy "Kitap karalamasini sahibi yonetir"
  on public.kitap_karalamalari for all
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

-- ── KOÇ OKUYOR, YAZMIYOR ─────────────────────────────────────────
-- Koç öğrencinin kitap üstündeki çalışmasını görebilmeli: "çözmüş
-- mü, nerede takılmış" sorusunun cevabı orada. Ama ÜSTÜNE
-- yazmamalı — öğrencinin defteri. Bu yüzden ALL değil SELECT.
drop policy if exists "Kitap karalamasini kocu okur" on public.kitap_karalamalari;
create policy "Kitap karalamasini kocu okur"
  on public.kitap_karalamalari for select
  using (public.ogrencim_mi(student_id) or public.admin_mi());

create index if not exists kitap_karalama_ogrenci_banka
  on public.kitap_karalamalari (student_id, banka_id);

-- =====================================================================
-- SINAMA
-- =====================================================================
do $sinama$
declare
  v_koc   uuid;
  v_ogr   uuid;
  v_id    uuid;
  v_sayi  int;
begin
  -- a) Ön koşul: kova dosyası çalışmış mı?
  select count(*) into v_sayi from storage.buckets
   where id = 'kitap' and public = false
     and allowed_mime_types @> array['application/pdf'];
  if v_sayi <> 1 then
    raise exception 'SINAMA a: kitap kovasi yok — once kitap_pdf_kova.sql calistirin';
  end if;

  -- b) Sayfa numarası sıfır ya da eksi olamıyor mu?
  select ts.teacher_id, ts.student_id into v_koc, v_ogr
    from public.teacher_students ts where ts.durum = 'onaylandi' limit 1;

  if v_ogr is null then
    raise notice 'SINAMA b/c atlandi: onayli bag yok';
  else
    declare v_banka uuid;
    begin
      select id into v_banka from public.soru_bankalari limit 1;
      if v_banka is null then
        raise notice 'SINAMA b/c atlandi: soru bankasi yok';
      else
        begin
          insert into public.kitap_karalamalari (student_id, banka_id, sayfa)
          values (v_ogr, v_banka, 0);
          raise exception 'SINAMA b: sayfa 0 kabul edildi';
        exception when check_violation then null;   -- beklenen
        end;

        -- c) Aynı sayfa iki kez açılamıyor mu? (öğrenci × banka × sayfa tek)
        insert into public.kitap_karalamalari (student_id, banka_id, sayfa)
        values (v_ogr, v_banka, 1)
        returning id into v_id;

        begin
          insert into public.kitap_karalamalari (student_id, banka_id, sayfa)
          values (v_ogr, v_banka, 1);
          delete from public.kitap_karalamalari where id = v_id;
          raise exception 'SINAMA c: ayni sayfa icin ikinci satir acilabildi';
        exception when unique_violation then null;  -- beklenen
        end;

        delete from public.kitap_karalamalari where id = v_id;
      end if;
    end;
  end if;

  -- d) Koçun yazma ilkesi YOK, yalnız okuma var mı?
  select count(*) into v_sayi from pg_policies
   where schemaname = 'public' and tablename = 'kitap_karalamalari'
     and policyname = 'Kitap karalamasini kocu okur' and cmd = 'SELECT';
  if v_sayi <> 1 then
    raise exception 'SINAMA d: kocun okuma ilkesi yok ya da SELECT degil';
  end if;

  raise notice 'SINAMA tamam: kitap karalamalari kuruldu.';
end;
$sinama$;

commit;
