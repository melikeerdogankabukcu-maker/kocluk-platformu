-- =====================================================================
-- MEKAPP — Bağlantı yönü (1b): bekleyen isteğin adı
-- 27 Aralık 2026
--
-- 1. dosyanın devamı, yine hiçbir şeyi kapatmıyor. 2. dosyadan ÖNCE
-- çalışmalı, çünkü 2. dosya olmadan da zararsız ama 2. dosyadan sonra
-- şart olacak.
--
-- ── NEDEN ────────────────────────────────────────────────────────────
-- gorunur_mu yalnız ONAYLI bağı sayıyor. Beklemedeki bir istekte iki
-- taraf birbirinin kaydını göremiyor — yani koça "bir bağlantı isteği
-- var" diyeceğiz ama kimden geldiğini yazamayacağız. Onaylanacak mı
-- reddedilecek mi, adı görmeden karar verilemez.
--
-- ── NEDEN gorunur_mu'YU GEVŞETMİYORUZ ────────────────────────────────
-- "Beklemede olan da görsün" demek kolay olurdu ve açık bırakırdı:
-- öğrenci bütün koçlara teklif atıp hepsinin users satırını açabilir,
-- oradan da düz metin e-postalarını toplayabilirdi. Teklif atmak
-- ucuzdur; karşılığında bir kişinin tüm kaydını açmamalı.
--
-- Bu yüzden buradan çıkan tek şey KİMLİK ve AD. E-posta yok, rol yok,
-- kurum yok. Üstelik yalnız kendi bağlantı satırlarınızın karşı tarafı:
-- taraf olmadığınız bir satır buradan hiç görünmüyor.
--
-- security_invoker BİLEREK kapalı — görünümün işi zaten users RLS'inin
-- bırakmadığı dar bir pencereyi açmak. Pencerenin darlığı WHERE'de.
-- =====================================================================

begin;

create or replace view public.bag_kisi_adlari
with (security_invoker = false)
as
select distinct
  u.id,
  u.full_name
from public.users u
join public.teacher_students ts
  on (ts.student_id = u.id and ts.teacher_id = auth.uid())
  or (ts.teacher_id = u.id and ts.student_id = auth.uid())
where auth.uid() is not null;

comment on view public.bag_kisi_adlari is
  'Bağlantı satırlarımın karşı tarafının YALNIZ adı. E-posta/rol/kurum yok. Beklemedeki istekte kimin olduğunu yazabilmek için.';

grant select on public.bag_kisi_adlari to authenticated;

do $sinama$
declare
  v_sayi int;
begin
  -- a) Görünüm e-posta sızdırmıyor mu?
  select count(*) into v_sayi
  from information_schema.columns
  where table_schema = 'public' and table_name = 'bag_kisi_adlari'
    and column_name not in ('id', 'full_name');
  if v_sayi <> 0 then
    raise exception 'SINAMA a: bag_kisi_adlari id ve full_name disinda sutun donduruyor';
  end if;

  -- b) Oturumsuz çağrıda boş mu dönüyor?
  --    auth.uid() burada zaten null; görünüm hiçbir satır vermemeli.
  select count(*) into v_sayi from public.bag_kisi_adlari;
  if v_sayi <> 0 then
    raise exception 'SINAMA b: oturum yokken bile % satir donuyor', v_sayi;
  end if;

  raise notice 'SINAMA tamam: bag_kisi_adlari yalniz ad donduruyor.';
end;
$sinama$;

commit;
