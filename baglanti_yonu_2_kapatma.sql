-- =====================================================================
-- MEKAPP — Bağlantı yönü (2/2): dizin kapanıyor
-- 27 Aralık 2026
--
-- ÖN KOŞUL: baglanti_yonu_1_hazirlik.sql çalışmış VE yeni arayüz
-- yayına girmiş olmalı. Bu dosya eski geniş ilkeleri düşürüyor; eski
-- arayüz bundan sonra öğrenci/koç listelerini çekemez.
--
-- Gerekçelerin tamamı 1. dosyanın başında.
-- =====================================================================

begin;

-- ─────────────────────────────────────────────────────────────────────
-- 2) users SELECT ilkesi daraltılıyor
--
-- Eski ilke adı Türkçe ve tırnaklı; aynen yazılması gerekiyor yoksa
-- düşmez ve yenisinin yanında yaşamaya devam eder. RLS ilkeleri VEYA
-- ile birleşir: geride kalan geniş bir ilke, dar olanı anlamsız kılar.
-- ─────────────────────────────────────────────────────────────────────
drop policy if exists "Kimlik doğrulanmış kullanıcılar görebilir" on public.users;

create policy "Kullaniciyi ilgilisi gorur"
  on public.users for select
  using (public.gorunur_mu(id));

-- ─────────────────────────────────────────────────────────────────────
-- 3) kisi_dizini artık çağıranın yetkisiyle çalışıyor
--
-- security_invoker = true: görünüm users üzerindeki RLS'e TABİ. Asıl
-- düzeltme bu satır. WHERE koşulu da duruyor ama artık tek savunma
-- değil, ikinci kat.
-- ─────────────────────────────────────────────────────────────────────
create or replace view public.kisi_dizini
with (security_invoker = true)
as
select
  u.id,
  u.full_name,
  u.role,
  u.onay_durumu,
  u.kurum_id,
  public.eposta_maskele(u.email) as eposta_maskeli
from public.users u
where auth.uid() is not null
  and public.gorunur_mu(u.id);

-- ─────────────────────────────────────────────────────────────────────
-- 5) Bağı artık öğrenci açar
--
-- Eski ilke koçun kendisini teacher_id yazmasını yeterli sayıyordu.
-- Yeni ilke: teklifi yalnız öğrenci açabilir. Koç tarafı 6'daki
-- işlevden geçiyor.
-- ─────────────────────────────────────────────────────────────────────
drop policy if exists "Baglanti teklifi olustur" on public.teacher_students;

create policy "Baglanti teklifini ogrenci acar"
  on public.teacher_students for insert
  with check (
    auth.uid() = created_by
    and auth.uid() = student_id
  );

-- =====================================================================
-- SINAMA
--
-- Her adım kendi ön koşulunu doğruluyor. Oturum ayarı SET LOCAL ile
-- konuyor ve her sınamadan sonra geri alınıyor; en sonda da işlem
-- dışına hiçbir şey sızmadığı ayrıca doğrulanıyor.
-- =====================================================================
do $sinama$
declare
  v_koc      uuid;
  v_ogrenci  uuid;
  v_sayi     int;
begin
  -- a) Görünüm artık çağıranın yetkisiyle mi çalışıyor?
  select count(*) into v_sayi
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'kisi_dizini'
    and c.reloptions @> array['security_invoker=true'];
  if v_sayi <> 1 then
    raise exception 'SINAMA a: kisi_dizini hala tanimlayanin yetkisiyle calisiyor';
  end if;

  -- b) Geniş ilke gerçekten düştü mü?
  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'users'
      and policyname = 'Kimlik doğrulanmış kullanıcılar görebilir'
  ) then
    raise exception 'SINAMA b: eski genis users ilkesi hala duruyor';
  end if;

  -- c) users uzerinde SELECT ilkelerinden hicbiri artik herkese acik mi?
  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'users' and cmd = 'SELECT'
      and qual like '%authenticated%'
  ) then
    raise exception 'SINAMA c: users uzerinde hala rol tabanli genis bir SELECT ilkesi var';
  end if;

  -- d) Koç kendi başına bağ açamıyor mu?
  --    Ön koşul: sınanacak iki kişi gerçekten var mı?
  select id into v_koc from public.users
   where role = 'teacher' and onay_durumu = 'onaylandi' limit 1;
  select id into v_ogrenci from public.users
   where role = 'student' and onay_durumu = 'onaylandi' limit 1;

  if v_koc is null or v_ogrenci is null then
    raise notice 'SINAMA d atlandi: sinanacak kadar koc/ogrenci yok';
  else
    perform set_config('request.jwt.claims',
      json_build_object('sub', v_koc, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);

    begin
      insert into public.teacher_students (teacher_id, student_id, created_by, durum)
      values (v_koc, v_ogrenci, v_koc, 'beklemede');
      -- Buraya düşerse ilke tutmamış demektir.
      perform set_config('role', 'postgres', true);
      perform set_config('request.jwt.claims', '', true);
      raise exception 'SINAMA d: koc hala kendi basina bag acabiliyor';
    exception
      when insufficient_privilege then
        null;  -- beklenen
    end;

    perform set_config('role', 'postgres', true);
    perform set_config('request.jwt.claims', '', true);
  end if;

  -- e) Oturum ayarı işlem dışına sızmadı mı?
  if coalesce(current_setting('request.jwt.claims', true), '') <> '' then
    raise exception 'SINAMA e: oturum ayari islem disina sizdi';
  end if;
  if current_user <> 'postgres' then
    raise exception 'SINAMA e2: rol geri alinmamis (su an: %)', current_user;
  end if;

  raise notice 'SINAMA tamam: dizin kapandi, bag yonu tersine dondu.';
end;
$sinama$;

commit;
