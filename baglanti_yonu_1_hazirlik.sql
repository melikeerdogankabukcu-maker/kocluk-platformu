-- =====================================================================
-- MEKAPP — Bağlantı yönü (1/2): yeni parçalar kuruluyor
-- 27 Aralık 2026
--
-- ── SORUN ────────────────────────────────────────────────────────────
-- Üç ayrı açık, aynı kökten: sistemdeki herkes herkesi görebiliyordu.
--
--   1. users tablosunun SELECT ilkesi `auth.role() = 'authenticated'`
--      idi. Yani oturum açmış HERKES her satırı okuyabiliyordu ve
--      tabloda email DÜZ METİN duruyor. Koç, öğrenci, veli ayrımı yok:
--      herhangi bir kullanıcı bütün kullanıcıların e-postasını çekebilir.
--
--   2. kisi_dizini görünümü e-postayı maskeliyor ama bu bir perde değil
--      bir süsmüş: görünüm security_invoker OLMADAN tanımlanmış, yani
--      postgres yetkisiyle çalışıyor ve users üzerindeki RLS'i baştan
--      atlıyor. Görünümü sıkılaştırmadan tabloyu sıkılaştırmak hiçbir
--      şeyi kapatmazdı.
--
--   3. teacher_students ekleme ilkesi koçun kendisini teacher_id
--      yazmasını yeterli sayıyordu. Koç, HERHANGİ bir student_id için
--      satır açabiliyordu. Öğrencinin rızası yalnız onay aşamasında
--      devreye giriyordu — istek atmayı hiçbir şey engellemiyordu.
--
-- ── ÇÖZÜM: YÖN TERSİNE ───────────────────────────────────────────────
-- Dizinde durmanın bir bedeli var ve bu bedeli yalnız rıza gösteren
-- öder. Koç kendini listelenmek üzere kaydeder — branşı, unvanı,
-- kurumu zaten yayımlanacak bilgidir. Öğrenci öyle değil: adının bir
-- dizinde durması onun için bir açıktır, karşılığında bir şey
-- kazanmaz.
--
-- Bu yüzden:
--   • Öğrenci dizini KALKIYOR. koc_dizini kalıyor, ogrenci_dizini
--     diye bir şey olmuyor.
--   • Bağı öğrenci kurar. Koç listeden öğrenci seçemez.
--   • Koç kendi tarafından ulaşmak isterse BAĞLANTI KODU kullanır:
--     öğrencinin panelinde süreli bir kod çıkar, öğrenci koçuna verir.
--     Kod, dizin gerektirmeden tek bir kişiyi işaret eder.
--   • Kayıtlı olmayan öğrenci için davetler tablosu zaten var, o yol
--     olduğu gibi duruyor.
--
-- Kod kullanıldığında bağ yine BEKLEMEDE açılıyor, doğrudan kurulmuyor.
-- Kod elden ele geçebilir; öğrencinin "bu kodu kime verdiysem o değil"
-- diyebilmesi gerekiyor. Kodun kazandırdığı şey onayı atlamak değil,
-- dizini gereksiz kılmak.
-- =====================================================================

begin;

-- =====================================================================
-- BU DOSYA HİÇBİR ŞEYİ KAPATMIYOR.
-- Yalnız yeni parçaları kuruyor: görünürlük işlevi, koç vitrini,
-- bağlantı kodları. Eski geniş ilkeler olduğu gibi duruyor, yani
-- arayüz bu dosyadan sonra da eskisi gibi çalışır.
-- Kapatma işi ikinci dosyada ve ARAYÜZ YAYINA GİRDİKTEN SONRA.
-- =====================================================================


-- ─────────────────────────────────────────────────────────────────────
-- 1) gorunur_mu(uuid) — kim kimin kaydını görebilir
--
-- Tek yerde toplanıyor: hem users ilkesi hem kisi_dizini buna bakıyor.
-- İki ayrı yerde iki ayrı kural yazmak, birini güncelleyip diğerini
-- unutmanın kısa yolu olurdu.
--
-- SECURITY DEFINER şart: ilkenin kendisi users'ı okuyor, invoker
-- yetkisiyle çalışsa kendi ilkesini tetikleyip sonsuz döngüye girerdi.
-- ─────────────────────────────────────────────────────────────────────
create or replace function public.gorunur_mu(p_kisi uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    -- kendisi
    p_kisi = auth.uid()
    -- yönetici
    or public.admin_mi()
    -- kurum yöneticisi, yalnız kendi kurumundakini
    or (
      public.kurum_yoneticisi_mi()
      and exists (
        select 1 from public.users u
        where u.id = p_kisi
          and u.kurum_id is not null
          and u.kurum_id = public.kurumum()
      )
    )
    -- onaylı koç ↔ öğrenci, iki yön
    or exists (
      select 1 from public.teacher_students ts
      where ts.durum = 'onaylandi'
        and (
          (ts.teacher_id = auth.uid() and ts.student_id = p_kisi)
          or (ts.student_id = auth.uid() and ts.teacher_id = p_kisi)
        )
    )
    -- veli ↔ çocuk, iki yön
    or exists (
      select 1 from public.family_links fl
      where (fl.parent_id = auth.uid() and fl.student_id = p_kisi)
         or (fl.student_id = auth.uid() and fl.parent_id = p_kisi)
    )
    -- koç ↔ kendi öğrencisinin velisi, iki yön.
    -- Koçun veliyle yazışması gerekiyor; velinin de koçun kim olduğunu
    -- bilmesi gerekiyor. İkisi de öğrenci üzerinden bağlı.
    or exists (
      select 1
      from public.teacher_students ts
      join public.family_links fl on fl.student_id = ts.student_id
      where ts.durum = 'onaylandi'
        and (
          (ts.teacher_id = auth.uid() and fl.parent_id = p_kisi)
          or (fl.parent_id = auth.uid() and ts.teacher_id = p_kisi)
        )
    )
$$;

comment on function public.gorunur_mu(uuid) is
  'Oturumdaki kullanıcı p_kisi''nin kaydını görebilir mi? users ilkesi ve kisi_dizini aynı kurala bakar.';

-- ─────────────────────────────────────────────────────────────────────
-- 4) koc_dizini — tek kasıtlı dizin
--
-- Öğrencinin koç seçebilmesi için koçların listelenmesi gerekiyor ve
-- bu, gorunur_mu'nun izin verdiği şeyin dışında: öğrenci henüz hiçbir
-- koça bağlı değil.
--
-- security_invoker BİLEREK kapalı. Bu görünüm users RLS'ini atlıyor
-- çünkü işi tam olarak bu: rıza gösterilmiş bir vitrin. Karşılığında
-- E-POSTA HİÇ YOK — maskelisi bile. Dışarı çıkan tek şey koçun kendi
-- yazdığı tanıtım bilgisi ve adı.
--
-- Yalnız onaylanmış öğretmenler: yönetici kabul etmeden kimse vitrine
-- çıkmamalı.
-- ─────────────────────────────────────────────────────────────────────
create or replace view public.koc_dizini
with (security_invoker = false)
as
select
  u.id,
  u.full_name,
  u.kurum_id,
  p.brans,
  p.unvan,
  p.hakkinda,
  p.deneyim_yili,
  k.ad      as kurum_adi,
  k.kisa_ad as kurum_kisa_ad,
  k.tur     as kurum_turu
from public.users u
left join public.ogretmen_profilleri p on p.id = u.id
left join public.kurumlar k on k.id = u.kurum_id
where u.role = 'teacher'
  and u.onay_durumu = 'onaylandi'
  and auth.uid() is not null;

comment on view public.koc_dizini is
  'Öğrencinin koç seçebilmesi için koç vitrini. E-posta YOK. Yalnız onaylanmış öğretmenler.';

grant select on public.koc_dizini to authenticated;

-- ─────────────────────────────────────────────────────────────────────
-- 6) Bağlantı kodları
--
-- Öğrenci başına tek satır: kod döndürülünce eskisi geçersiz oluyor.
-- Birden çok kodu aynı anda yaşatmak, öğrencinin "hangi kodu kime
-- verdim" sorusunu cevaplayamaması demekti.
--
-- Kod okunaklı olsun diye I, O, 0, 1 dışarıda: öğrenci bunu telefonda
-- okuyup söyleyecek.
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.baglanti_kodlari (
  ogrenci_id     uuid primary key references public.users(id) on delete cascade,
  kod            text not null unique,
  gecerli_bitis  timestamptz not null,
  created_at     timestamptz not null default now()
);

alter table public.baglanti_kodlari enable row level security;

drop policy if exists "Kodunu sahibi gorur" on public.baglanti_kodlari;
create policy "Kodunu sahibi gorur"
  on public.baglanti_kodlari for select
  using (ogrenci_id = auth.uid() or public.admin_mi());

-- Yazma yalnız 7'deki işlevden. Doğrudan insert/update ilkesi
-- bilerek yok: kodun biçimini ve süresini işlev belirliyor.

create or replace function public.baglanti_kodu_uret()
returns table (kod text, gecerli_bitis timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rol     text;
  v_kod     text;
  v_bitis   timestamptz;
  v_alfabe  text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_deneme  int := 0;
begin
  if auth.uid() is null then
    raise exception 'Oturum yok';
  end if;

  select u.role into v_rol from public.users u where u.id = auth.uid();
  if v_rol is distinct from 'student' then
    raise exception 'Bağlantı kodunu yalnız öğrenci üretebilir';
  end if;

  -- Çakışma olasılığı düşük ama sıfır değil; unique kısıt zaten
  -- yakalıyor, burada birkaç kez deneyip pes ediyoruz.
  loop
    v_deneme := v_deneme + 1;
    v_kod := (
      select string_agg(substr(v_alfabe, 1 + floor(random() * length(v_alfabe))::int, 1), '')
      from generate_series(1, 8)
    );
    v_bitis := now() + interval '7 days';

    begin
      insert into public.baglanti_kodlari (ogrenci_id, kod, gecerli_bitis)
      values (auth.uid(), v_kod, v_bitis)
      on conflict (ogrenci_id) do update
        set kod = excluded.kod,
            gecerli_bitis = excluded.gecerli_bitis,
            created_at = now();
      exit;
    exception when unique_violation then
      if v_deneme >= 5 then
        raise exception 'Kod üretilemedi, tekrar deneyin';
      end if;
    end;
  end loop;

  return query select v_kod, v_bitis;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────
-- 7) Koç kodla bağlanır
--
-- Koç öğrenciyi göremediği için öğrenciyi işaret etmesinin tek yolu bu.
-- İşlev SECURITY DEFINER: koçun okuyamadığı baglanti_kodlari tablosuna
-- bakıyor. Dışarı hiçbir şey sızdırmıyor — geçersiz kodda öğrencinin
-- var olup olmadığını bile söylemiyor, tek bir "geçersiz" diyor.
-- ─────────────────────────────────────────────────────────────────────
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
  if v_rol is distinct from 'teacher' then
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

revoke all on function public.baglanti_kodu_uret() from public;
revoke all on function public.kod_ile_baglan(text) from public;
grant execute on function public.baglanti_kodu_uret() to authenticated;
grant execute on function public.kod_ile_baglan(text) to authenticated;


commit;
