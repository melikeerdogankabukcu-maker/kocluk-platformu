-- ══════════════════════════════════════════════════════════════
-- TELEFON BİLDİRİMİ (WEB PUSH) — L.7
-- ══════════════════════════════════════════════════════════════
--
-- Bugüne kadar 52 yerdeki `bildirim_ekle` yalnız `notifications`
-- tablosuna yazıyordu ve onu da uygulama içindeki zil gösteriyordu.
-- Telefonun kilit ekranına hiçbir şey düşmüyordu. Bu göç o yolu
-- açıyor.
--
--
-- ── EN ÖNEMLİ KARAR: SATIR BAŞINA DEĞİL, DAKİKADA BİR ──────────
--
-- Canlı veriye bakıldı (29 Aralık 2026). Tabloda 2.027 bildirim var
-- ve dağılım şöyle:
--
--     plan 1148 · gorev 745 · rozet 51 · ders 43 · baglanti 25
--     mesaj 15 · test 13 · odev 8 · sinav 8 · kayit 7 · odeme 6 · not 3
--
-- Satır başına bir push gönderilseydi şu ölçülen durum yaşanırdı:
-- **tek bir öğrenciye tek bir dakikada 79 `gorev` bildirimi**
-- yazılmış. Koç haftalık programı atadığında her görev için bir satır
-- açılıyor. O öğrencinin telefonu arka arkaya 79 kez titrerdi; ilk
-- gün bildirimleri kapatırdı ve bir daha açmazdı.
--
-- O yüzden gönderim BİRİKTİRİLİYOR: `push_at` damgası boş olan
-- satırlar dakikada bir toplanıyor, kullanıcı başına TEK bildirimde
-- özetleniyor ("79 yeni görev"), sonra damgalanıyor.
--
-- Bedeli: bildirim en geç ~1 dakika sonra düşüyor. Bu uygulamada
-- saniyesi önemli olan hiçbir bildirim yok — en acelesi mesaj ve
-- bağlantı isteği.
--
--
-- ── NEDEN AYRI BİR KUYRUK TABLOSU YOK ──────────────────────────
-- `notifications`'a tek bir `push_at` kolonu eklemek yetiyor:
-- damgasız satır = gönderilmeyi bekleyen satır. İkinci bir tablo
-- aynı bilgiyi iki yerde tutmak ve ikisinin birbirinden ayrı
-- düşebilmesi demekti.
--
--
-- ── GEÇMİŞ 2.027 SATIR GÖNDERİLMİŞ SAYILIYOR ───────────────────
-- Damga eklenince hepsi birden "bekliyor" durumuna düşerdi ve ilk
-- cron turunda herkese aylar öncesinin bildirimleri giderdi. Kolon
-- eklendiği anda geçmişin tamamı damgalanıyor (aşağıda, 2. bölüm).
--
--
-- ── SIRA ───────────────────────────────────────────────────────
-- Bu dosya Supabase SQL Editor'de TEK SEFERDE çalışır. Ama önce
-- Vault sırları girilmeli (6. bölümün başındaki not), yoksa cron
-- kurulur ve her dakika hiçbir şey yapmadan döner — zarar vermez,
-- sadece çalışmaz.

begin;

-- ── 1. ABONELİK TABLOSU ───────────────────────────────────────
--
-- Bir kullanıcının birden çok cihazı olabilir: telefon, tablet,
-- bilgisayar. Her tarayıcı kurulumu kendi `endpoint`'ini üretiyor,
-- o yüzden anahtar kullanıcı değil endpoint.
--
-- `cihaz` yalnız kullanıcıya gösterilmek için: "hangi cihazın
-- bildirimini kapatıyorum" sorusunun cevabı. Tarayıcı bize cihazın
-- adını vermiyor, istemci user-agent'tan kabaca çıkarıyor.
create table if not exists public.push_abonelikleri (
  id              uuid        primary key default gen_random_uuid(),
  user_id         uuid        not null references public.users(id) on delete cascade,
  -- Push servisinin (FCM, Mozilla, Apple) o kuruluma verdiği adres.
  -- Tarayıcı verisi silinince değişiyor, o yüzden tekil olan bu.
  endpoint        text        not null unique,
  -- Şifreleme anahtarları; gönderen servis olmadan mesajı
  -- şifreleyemez. Push servisi içeriği okuyamıyor (uçtan uca).
  p256dh          text        not null,
  auth            text        not null,
  cihaz           text,
  created_at      timestamptz not null default now(),
  son_gonderim_at timestamptz,
  -- Üst üste başarısız gönderim: push servisi 404/410 dönerse satır
  -- zaten siliniyor, bu sayaç geçici hataları (429, 5xx) sayıyor.
  hata_sayisi     int         not null default 0
);

create index if not exists push_abonelikleri_kullanici
  on public.push_abonelikleri (user_id);

alter table public.push_abonelikleri enable row level security;

-- Kullanıcı yalnız kendi aboneliklerini görüyor ve siliyor.
-- Gönderen servis `service_role` ile bağlanıyor ve RLS'e takılmıyor.
drop policy if exists "Kendi aboneligini gorur" on public.push_abonelikleri;
create policy "Kendi aboneligini gorur" on public.push_abonelikleri
  for select using (auth.uid() = user_id);

drop policy if exists "Kendi aboneligini kapatir" on public.push_abonelikleri;
create policy "Kendi aboneligini kapatir" on public.push_abonelikleri
  for delete using (auth.uid() = user_id);

-- INSERT ve UPDATE ilkesi BİLEREK yok: yazma yolu tek, aşağıdaki
-- `push_abonelik_yaz`. Sebebi 1b'de.


-- ── 1b. ABONELİK YAZMA ────────────────────────────────────────
--
-- ── NEDEN DÜZ INSERT DEĞİL: ORTAK CİHAZ ───────────────────────
-- `endpoint` tarayıcı KURULUMUNA ait, kullanıcıya değil. Aynı
-- telefondan önce A, sonra B girerse tarayıcı ikisine de AYNI
-- endpoint'i veriyor. Düz `insert ... on conflict do nothing`
-- olsaydı satır A'nın üstünde kalır ve **A'nın bildirimleri B'nin
-- telefonuna düşerdi** — hem bozuk hem sızıntı.
--
-- Bu işlev önce o endpoint'in eski satırını siliyor, sonra kendi
-- adına yazıyor. Kullanıcı kimliği parametre DEĞİL, `auth.uid()`:
-- kimse başkası adına abonelik açamıyor.
create or replace function public.push_abonelik_yaz(
  p_endpoint text, p_p256dh text, p_auth text, p_cihaz text default null
) returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'oturum yok';
  end if;
  if coalesce(p_endpoint, '') = '' or coalesce(p_p256dh, '') = ''
     or coalesce(p_auth, '') = '' then
    raise exception 'eksik abonelik bilgisi';
  end if;

  delete from push_abonelikleri where endpoint = p_endpoint;

  insert into push_abonelikleri (user_id, endpoint, p256dh, auth, cihaz)
  values (v_user, p_endpoint, p_p256dh, p_auth, left(p_cihaz, 60));
end;
$fn$;

revoke all on function public.push_abonelik_yaz(text, text, text, text) from public, anon;
grant execute on function public.push_abonelik_yaz(text, text, text, text) to authenticated;


-- ── 2. BEKLEYEN DAMGASI ───────────────────────────────────────
alter table public.notifications
  add column if not exists push_at timestamptz;

comment on column public.notifications.push_at is
  'Telefon bildirimi olarak gönderildiği an. NULL = bekliyor. '
  'Gönderilemeyen de damgalanıyor: push en iyi çaba, zil asıl kayıt.';

-- Geçmişin tamamı gönderilmiş sayılıyor (dosyanın başındaki nota
-- bakın). Kolon yeni eklendiyse 2.027 satırı damgalıyor; ikinci
-- çalıştırmada hiçbir satıra dokunmuyor.
update public.notifications
   set push_at = created_at
 where push_at is null;

-- Bekleyenleri bulan sorgu dakikada bir dönüyor; kısmi dizin
-- olmasaydı her turda 2.000+ satır taranırdı ve tablo büyüdükçe
-- bu artardı. Dizin yalnız bekleyen satırları tutuyor, yani
-- normalde boş.
create index if not exists notifications_push_bekleyen
  on public.notifications (created_at)
  where push_at is null;


-- ── 3. KUYRUKTAN ALMA ─────────────────────────────────────────
--
-- Gönderen servis bu işlevi çağırıyor. Okumak ve damgalamak TEK
-- deyimde oluyor: iki ayrı deyim olsaydı, arada ikinci bir tur
-- başlarsa aynı satır iki kez gönderilirdi.
--
-- `for update skip locked`: aynı anda iki tur çalışırsa biri
-- diğerinin aldığı satırları beklemiyor, atlıyor.
--
-- ── 1 SAATTEN ESKİSİ GÖNDERİLMİYOR ────────────────────────────
-- Servis bir gün durursa, geri geldiğinde bir günlük birikmiş
-- bildirimi göndermek kullanıcıya hiçbir şey anlatmaz. Eskiler
-- damgalanıp geçiliyor; zil listesinde zaten duruyorlar.
create or replace function public.push_kuyruktan_al(p_limit int default 500)
returns table (id uuid, user_id uuid, tur text, baslik text, mesaj text)
language plpgsql
security definer
set search_path = public
as $fn$
begin
  -- Önce eskiyenler sessizce kapatılıyor.
  update notifications
     set push_at = now()
   where push_at is null
     and created_at <= now() - interval '1 hour';

  -- Damgalama bir CTE'nin içinde, çünkü `return query` yalnız SELECT
  -- alıyor: `return query update ... returning` söz dizimi hatası.
  return query
  with alinan as (
    select n.id
      from notifications n
     where n.push_at is null
     order by n.created_at
     limit greatest(1, least(p_limit, 2000))
       for update skip locked
  ), damgali as (
    update notifications n
       set push_at = now()
      from alinan a
     where n.id = a.id
    returning n.id, n.user_id, n.tur, n.baslik, n.mesaj
  )
  select d.id, d.user_id, d.tur, d.baslik, d.mesaj from damgali d;
end;
$fn$;

-- Yalnız gönderen servis çağırabiliyor. `authenticated`a açık olsaydı
-- herhangi bir kullanıcı başkalarının bildirim metinlerini okuyabilir
-- ve herkesin kuyruğunu boşaltabilirdi.
revoke all on function public.push_kuyruktan_al(int) from public, anon, authenticated;
grant execute on function public.push_kuyruktan_al(int) to service_role;


-- ── 4. ÖLÜ ABONELİĞİ SİLME ────────────────────────────────────
-- Push servisi 404/410 dönerse o kurulum artık yok (uygulama
-- silinmiş, tarayıcı verisi temizlenmiş). Satırı tutmak her turda
-- boşa istek demek.
create or replace function public.push_abonelik_sil(p_endpoint text)
returns void
language sql
security definer
set search_path = public
as $fn$
  delete from push_abonelikleri where endpoint = p_endpoint;
$fn$;

revoke all on function public.push_abonelik_sil(text) from public, anon, authenticated;
grant execute on function public.push_abonelik_sil(text) to service_role;


-- ── 5. BAŞARILI/BAŞARISIZ DAMGASI ─────────────────────────────
create or replace function public.push_sonuc_yaz(p_endpoint text, p_basarili boolean)
returns void
language sql
security definer
set search_path = public
as $fn$
  update push_abonelikleri
     set son_gonderim_at = case when p_basarili then now() else son_gonderim_at end,
         hata_sayisi     = case when p_basarili then 0 else hata_sayisi + 1 end
   where endpoint = p_endpoint;
$fn$;

revoke all on function public.push_sonuc_yaz(text, boolean) from public, anon, authenticated;
grant execute on function public.push_sonuc_yaz(text, boolean) to service_role;

commit;


-- ══════════════════════════════════════════════════════════════
-- 6. DAKİKALIK TUR — AYRI ÇALIŞTIRIN
-- ══════════════════════════════════════════════════════════════
--
-- ⚠ BURADAN AŞAĞISI YUKARIDAKİYLE AYNI ÇALIŞTIRMADA GİTMESİN.
-- `create extension` aynı işlem içinde kurulan eklentiyi hemen
-- kullanamıyor (`net` ve `cron` şemaları o işlemde henüz görünmüyor);
-- Supabase SQL Editor'de hepsi tek işlem olarak gidiyor.
--
-- ⚠ ÖNCE VAULT SIRLARI. Aşağısı iki sır okuyor ve ikisini de SİZ
-- giriyorsunuz — ben görmüyorum:
--
--   select vault.create_secret(
--     'https://dcgvlskumqrcxgvbbsid.functions.supabase.co/push-gonder',
--     'push_islev_url', 'Push gönderen Edge Function adresi');
--
--   select vault.create_secret(
--     'SERVICE_ROLE_ANAHTARINIZ',   -- Project Settings → API → service_role
--     'push_servis_anahtari', 'Edge Function cagrisi icin');
--
-- Servis anahtarı veritabanı yöneticisi dışında kimseye görünmüyor
-- (Vault şifreli tutuyor), ama yine de sohbete yapıştırmayın.

-- create extension if not exists pg_net  with schema extensions;
-- create extension if not exists pg_cron with schema extensions;
--
-- create or replace function public.push_tetikle()
-- returns void
-- language plpgsql
-- security definer
-- set search_path = public
-- as $fn$
-- declare
--   v_url text;
--   v_key text;
-- begin
--   -- Bekleyen yoksa ağa hiç çıkılmıyor: günün çoğunda böyle.
--   if not exists (select 1 from notifications where push_at is null) then
--     return;
--   end if;
--
--   select decrypted_secret into v_url
--     from vault.decrypted_secrets where name = 'push_islev_url';
--   select decrypted_secret into v_key
--     from vault.decrypted_secrets where name = 'push_servis_anahtari';
--
--   -- Sırlar girilmediyse sessizce dönüyor. Hata fırlatmak cron
--   -- kaydını her dakika kırmızıya boyardı.
--   if v_url is null or v_key is null then
--     return;
--   end if;
--
--   perform net.http_post(
--     url     := v_url,
--     headers := jsonb_build_object(
--                  'Content-Type',  'application/json',
--                  'Authorization', 'Bearer ' || v_key),
--     body    := '{}'::jsonb,
--     timeout_milliseconds := 8000
--   );
-- end;
-- $fn$;
--
-- revoke all on function public.push_tetikle() from public, anon, authenticated;
--
-- -- Aynı adla ikinci bir kayıt açılmasın.
-- select cron.unschedule('push-gonder')
--  where exists (select 1 from cron.job where jobname = 'push-gonder');
--
-- select cron.schedule('push-gonder', '* * * * *', $cron$select public.push_tetikle()$cron$);


-- ══════════════════════════════════════════════════════════════
-- DOĞRULAMA
-- ══════════════════════════════════════════════════════════════
-- select count(*) from notifications where push_at is null;      -- 0 olmalı
-- select * from cron.job where jobname = 'push-gonder';
-- select jobid, status, return_message, start_time
--   from cron.job_run_details order by start_time desc limit 5;
-- select user_id, cihaz, created_at, son_gonderim_at, hata_sayisi
--   from push_abonelikleri;
