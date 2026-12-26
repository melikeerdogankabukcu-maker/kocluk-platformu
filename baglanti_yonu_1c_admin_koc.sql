-- =====================================================================
-- MEKAPP — Bağlantı yönü (1c): yönetici de kod kullanabilsin
-- 27 Aralık 2026
--
-- ── HATA ─────────────────────────────────────────────────────────────
-- kod_ile_baglan rolü `teacher` olmayan herkesi geri çeviriyordu.
-- Denemede ortaya çıktı: platformun asıl koçluk yapan hesabının rolü
-- `admin`. O hesapta 6 bağlantı ve veritabanındaki 451 görevin
-- TAMAMI duruyor — yani sistemdeki en aktif koç, koç sayılmıyordu.
--
-- Eski ekleme ilkesi rolü hiç sormadığı için bu ayrım bugüne kadar
-- görünmemişti. Kontrolü ilk kez ben koydum ve fazla dar koydum.
--
-- ── NEDEN admin DA SAYILIYOR ─────────────────────────────────────────
-- Bu kurulumda `admin` ayrı bir meslek değil, koçun üstüne binen bir
-- yetki: aynı kişi hem paneli yönetiyor hem öğrenci takip ediyor.
-- Rolü `teacher`a çevirmek yönetim yetkisini düşürürdü; ayrı bir koç
-- hesabı açmak 451 görevi öksüz bırakırdı.
--
-- Yeni bir kapı açılmıyor: admin zaten admin_mi() üzerinden her şeyi
-- görebiliyor. Burada yalnız kendi adına bağ kurabilmesi sağlanıyor.
-- =====================================================================

begin;

create or replace function public.kod_ile_baglan(p_kod text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rol      text;
  v_ogrenci  uuid;
begin
  if auth.uid() is null then
    raise exception 'Oturum yok';
  end if;

  select u.role into v_rol from public.users u where u.id = auth.uid();

  -- admin da koçluk yapıyor: bu kurulumda ayrı bir meslek değil,
  -- koçun üstüne binen bir yetki.
  if v_rol is null or v_rol not in ('teacher', 'admin') then
    raise exception 'Kodu yalnız koç kullanabilir';
  end if;

  select bk.ogrenci_id into v_ogrenci
  from public.baglanti_kodlari bk
  where upper(trim(bk.kod)) = upper(trim(p_kod))
    and bk.gecerli_bitis > now();

  if v_ogrenci is null then
    -- Tek mesaj: "böyle bir kod yok" ile "süresi dolmuş" ayrımı bile
    -- kod deneyen birine bilgi verirdi.
    raise exception 'Kod geçersiz veya süresi dolmuş';
  end if;

  -- Bağ BEKLEMEDE açılıyor. Kod rızanın yerine geçmiyor, dizinin
  -- yerine geçiyor.
  insert into public.teacher_students (teacher_id, student_id, created_by, durum)
  values (auth.uid(), v_ogrenci, auth.uid(), 'beklemede')
  on conflict do nothing;

  return v_ogrenci;
end;
$$;

revoke all on function public.kod_ile_baglan(text) from public;
grant execute on function public.kod_ile_baglan(text) to authenticated;

do $sinama$
declare
  v_admin  uuid;
  v_ogr    uuid;
  v_mesaj  text;
begin
  select id into v_admin from public.users where role = 'admin' limit 1;

  if v_admin is null then
    raise notice 'SINAMA atlandi: admin rolunde kullanici yok';
  else
    perform set_config('request.jwt.claims',
      json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

    -- a) Admin artık rol kapısına takılmamalı. Uydurma bir kodla
    --    çağırıyoruz: beklenen hata KODLA ilgili olmalı, ROLLE değil.
    begin
      perform public.kod_ile_baglan('ZZZZZZZZ');
      v_mesaj := '(hata gelmedi)';
    exception when others then
      v_mesaj := SQLERRM;
    end;

    if v_mesaj like '%yalnız koç%' then
      perform set_config('request.jwt.claims', '', true);
      raise exception 'SINAMA a: admin hala rol kapisina takiliyor';
    end if;
    if v_mesaj not like '%geçersiz%' then
      perform set_config('request.jwt.claims', '', true);
      raise exception 'SINAMA a2: beklenmeyen hata: %', v_mesaj;
    end if;

    perform set_config('request.jwt.claims', '', true);
  end if;

  -- b) Öğrenci hâlâ kod KULLANAMAMALI: kodu üreten taraf o, kullanan
  --    değil. Gevşettiğimiz şey yalnız admin.
  select id into v_ogr from public.users where role = 'student' limit 1;
  if v_ogr is not null then
    perform set_config('request.jwt.claims',
      json_build_object('sub', v_ogr, 'role', 'authenticated')::text, true);
    begin
      perform public.kod_ile_baglan('ZZZZZZZZ');
      v_mesaj := '(hata gelmedi)';
    exception when others then
      v_mesaj := SQLERRM;
    end;
    perform set_config('request.jwt.claims', '', true);

    if v_mesaj not like '%yalnız koç%' then
      raise exception 'SINAMA b: ogrenci kod kullanabiliyor (% )', v_mesaj;
    end if;
  end if;

  -- c) Oturum ayarı işlem dışına sızmadı mı?
  if coalesce(current_setting('request.jwt.claims', true), '') <> '' then
    raise exception 'SINAMA c: oturum ayari islem disina sizdi';
  end if;

  raise notice 'SINAMA tamam: admin kod kullanabiliyor, ogrenci kullanamiyor.';
end;
$sinama$;

commit;
