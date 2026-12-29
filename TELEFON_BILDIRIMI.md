# Telefon Bildirimi (Web Push) — L.7

29 Aralık 2026. Kaynak: `BEKLEYEN_ISLER.md` L.7, `PLAY_STORE.md`.

Uygulama içindeki zil bildirimleri **uygulama açıkken** gösteriyordu.
Bu iş telefonun **kilit ekranına** düşen bildirimi kuruyor.

---

## Neyin ne olduğu

| parça | yer | ne yapıyor |
|---|---|---|
| Abonelik tablosu | `push_bildirim_migration.sql` | hangi cihaz hangi kullanıcının |
| `notifications.push_at` | aynı göç | damgasız satır = gönderilmeyi bekliyor |
| Dakikalık tur | aynı göç, 6. bölüm | `pg_cron` → `pg_net` → Edge Function |
| Gönderen servis | `supabase/functions/push-gonder/` | kuyruğu boşaltıp push atıyor |
| İstemci | `src/lib/push.js` | izin alıyor, aboneliği yazıyor |
| Arayüz | `src/components/BildirimAyari.jsx` | zilin altındaki aç/kapat |
| Gösterim | `public/sw.js` | `push` ve `notificationclick` |

---

## ⚠ En önemli karar: satır başına değil, dakikada bir

Canlı veriye bakıldı. `notifications` tablosunda 2.027 satır var ve
ölçülen en kötü durum şu: **tek bir öğrenciye, tek bir dakikada 79
`gorev` bildirimi**. Koç haftalık programı atadığında her görev için
bir satır açılıyor.

Satır başına push gönderilseydi o öğrencinin telefonu arka arkaya 79
kez titrerdi. İlk gün bildirimleri kapatır, bir daha açmazdı.

Onun yerine: damgasız satırlar **dakikada bir** toplanıyor, kullanıcı
başına **tek bildirimde** özetleniyor ("79 yeni görev"), sonra
damgalanıyor.

**Bedeli:** bildirim en geç ~1 dakika gecikmeyle düşüyor. Bu
uygulamada saniyesi önemli olan bildirim yok; en acelesi mesaj ve
bağlantı isteği.

---

## `.aab` yeniden üretmek GEREKMİYOR

`BEKLEYEN_ISLER.md`'de "push için paketin yeniden üretilmesi gerekecek"
yazıyordu. **Yanlıştı** — 29 Aralık'ta paketin içine bakıldı
(`MEKAPP.apk` → `AndroidManifest.xml`) ve elimizdeki pakette şunlar
zaten var:

```
android.permission.POST_NOTIFICATIONS
co.mekapp.twa.DelegationService
com.google.androidbrowserhelper.trusted.NotificationPermissionRequestActivity
```

PWABuilder paketi bildirim yetkilendirmesiyle (notification delegation)
üretmiş. Yani Android kabuğu web push'u siteden alıp Android
bildirimine çeviriyor; bu işin tamamı canlı siteden geliyor.

Paket **ad, simge ve ekran yönü** için yeniden üretilecek (bkz.
`PLAY_STORE.md`) — ama push onu beklemiyor.

---

## Kurulum — sizde olan adımlar

### 1. VAPID anahtar çifti

Push servisleri (FCM, Mozilla, Apple) göndereni bu çiftle tanıyor.

```powershell
npx web-push generate-vapid-keys
```

İki anahtar yazıyor. **Özel anahtarı bana yapıştırmayın** — sohbete
yazılan sır sohbette kalır. Açık anahtar zaten herkese açık
(tarayıcıya gömülüyor), onu paylaşabilirsiniz.

### 2. Supabase Edge Function sırları

Dashboard → Edge Functions → Secrets (ya da Project Settings →
Edge Functions):

| ad | değer |
|---|---|
| `VAPID_PUBLIC_KEY` | 1. adımdaki **açık** anahtar |
| `VAPID_PRIVATE_KEY` | 1. adımdaki **özel** anahtar |
| `VAPID_SUBJECT` | `mailto:` ya da `https://` ile başlamak **zorunda**, ör. `mailto:ornek@mekapp.co` |

> ⚠ Anahtarlar **URL güvenli base64** olmalı: sonunda `=` dolgusu,
> içinde `+` ya da `/` bulunamaz. Panodan gelen anahtar sık sık
> dolgulu oluyor ve web-push onu reddediyor. Servis 29 Aralık'tan beri
> yapıştırılanı kendisi normalleştiriyor, yani artık takılmıyor —
> ama yine de dolgusuz yapıştırın.

`SUPABASE_URL` ve `SUPABASE_SERVICE_ROLE_KEY` kendiliğinden tanımlı,
eklemeyin.

### 3. Vercel ortam değişkeni

| ad | değer |
|---|---|
| `VITE_VAPID_PUBLIC_KEY` | aynı **açık** anahtar |

Ekledikten sonra **yeniden yayın** gerekiyor: Vite ortam değişkenini
derleme anında gömüyor. Değişken tanımlı değilse arayüzde bildirim
anahtarı **hiç görünmüyor** (basınca bir şey olmayan düğme
göstermektense).

### 4. Göç — SQL Editor

`push_bildirim_migration.sql`, **iki çalıştırmada**:

1. Dosyanın başından `commit;` satırına kadar (1–5. bölümler).
2. 6. bölümdeki yorum satırlarını açıp çalıştırın — ama önce o
   bölümün başındaki iki `vault.create_secret` çağrısını yapın.
   `pg_net`/`pg_cron` aynı işlemde kurulup kullanılamıyor, o yüzden
   ayrı.

### 5. Edge Function'ı yayına alın

Ben MCP ile yayınlayabiliyorum; ya da:

```powershell
npx supabase functions deploy push-gonder
```

---

## Doğrulama

```sql
-- Cron kaydı duruyor mu
select * from cron.job where jobname = 'push-gonder';

-- Son turlar (hata varsa return_message'da yazıyor)
select status, return_message, start_time
  from cron.job_run_details order by start_time desc limit 5;

-- Kim abone oldu
select user_id, cihaz, created_at, son_gonderim_at, hata_sayisi
  from push_abonelikleri;

-- Bekleyen var mı (normalde 0, en fazla 1 dakika dolu kalır)
select count(*) from notifications where push_at is null;
```

Uçtan uca deneme: telefonda zile basıp **Aç**, sonra kendinize bir
bildirim doğuracak bir şey yapın (örneğin başka bir hesaptan mesaj
atın) ve bir dakika bekleyin.

---

## Bilerek böyle

**Gönderilemeyen bildirim yeniden denenmiyor.** Satır damgalanıp
geçiliyor. Asıl kayıt uygulamadaki zil; başarısızı geri açmak, push
servisi günlerce hata verirse sonsuz bir tur demekti.

**1 saatten eski bekleyen gönderilmiyor.** Servis bir gün dursa, geri
geldiğinde bir günlük birikmiş bildirimi göndermenin kimseye bir
faydası yok. Eskiler sessizce damgalanıyor.

**Geçmiş 2.027 satır gönderilmiş sayılıyor.** Kolon eklendiği anda
damgalanıyor, yoksa ilk turda herkese aylar öncesi giderdi.

**Tür bazında kapatma yok.** Tek anahtar: açık ya da kapalı. Türe göre
ayar, 12 türlü bir ayar ekranı demekti ve kimsenin istediği
görülmedi; gerekirse `push_abonelikleri`'ne bir `turler` dizisi
eklenerek sonradan yapılabilir.

**`badge` simgesi verilmiyor.** Android durum çubuğundaki küçük simge
için 96 pikselik, şeffaf zeminli, tek renk bir PNG gerekiyor.
`icon-192`'yi vermek dolu bir kare leke çıkarıyordu. Setteki
`svg/MKup_isaret_beyaz.svg`'den üretilmesi gereken bir dosya; o
gelene kadar Android kendi varsayılan simgesini koyuyor.

**Ortak cihaz düşünüldü.** `endpoint` tarayıcı kurulumuna ait,
kullanıcıya değil: aynı telefondan önce A, sonra B girerse tarayıcı
ikisine de aynı endpoint'i veriyor. `push_abonelik_yaz` önce o
endpoint'in eski satırını siliyor — yoksa A'nın bildirimleri B'nin
telefonuna düşerdi.

**iOS ana ekrana ekleme istiyor.** iPhone'da web bildirimi yalnız
"Ana Ekrana Ekle" ile kurulmuş uygulamada çalışıyor (iOS 16.4+).
Kurulu değilken arayüz izin kutusu yerine ekleme yönlendirmesini
açıyor (`AnaEkranaEkle`, `zorla` kipi). Android/TWA'da bu
yönlendirme hiç çıkmıyor.

---

## `npm:web-push` — denendi, çalışıyor

Gönderen servis şifrelemeyi ve VAPID başlıklarını `npm:web-push`'tan
alıyor. Kütüphanenin **kendi göndericisi kullanılmıyor**
(`sendNotification` Node'un `https` modülüne dayanıyor, Deno'da en
kırılgan yer); yalnız `generateRequestDetails` çağrılıyor ve isteği
Deno'nun `fetch`'i atıyor.

Yine de `node:crypto` gerekiyor (ECDH, HKDF, AES-GCM) ve bu, Edge
Runtime'da sessizce kırılabilecek tek bağımlılık. **29 Aralık'ta
canlıda denendi ve çalışıyor:**

```
{"hata":"yetkisiz","sifreleme":"tamam (122 bayt sifreli govde)"}
```

İşlev kendi kendini sınıyor: geçici bir VAPID çifti üretip sahte bir
aboneliğe şifreli istek **hazırlıyor** (hiçbir yere göndermiyor).
Sonuç yalnız 401 yanıtında görünüyor ve içinde sır yok — anahtar
çifti o çağrıya özel üretilip atılıyor.

Kendiniz çalıştırmak için (anon anahtar yeter, servis anahtarı
gerekmez):

```powershell
curl -s -X POST "https://dcgvlskumqrcxgvbbsid.functions.supabase.co/push-gonder" -H "Authorization: Bearer ANON_ANAHTARINIZ" -d "{}"
```

`"sifreleme":"kirik: ..."` dönerse Edge Runtime sürümü şifrelemeyi
bozmuş demektir. Yolu: şifrelemeyi WebCrypto ile elle yazmak
(RFC 8291 `aes128gcm`, ~150 satır); kütüphane bağımlılığı tamamen
kalkar.

---

## Durum — ✅ 30 Aralık 2026'da uçtan uca çalıştı

Canlı doğrulama: `{"bildirim":7,"kullanici":2,"gonderilen":2,"silinen":0,"basarisiz":0}`
— kuyruk sıfırlandı, iki cihazın `son_gonderim_at` damgası düştü
(iPhone/Safari ve Windows/Chrome).

## Kurulumda iki akşam yiyen iki tuzak

**1. Vault'a yanlış anahtar.** Önce publishable (`sb_p…`), sonra
doğru `service_role` JWT'si kondu — ikisinde de 401 geldi. Sebebi
koddu: kapı, gelen jetonu `SUPABASE_SERVICE_ROLE_KEY` ortam
değişkeniyle **birebir dizgi** karşılaştırıyordu ve Supabase'in işleve
enjekte ettiği değer, panelde görünen legacy JWT ile aynı dizgi
değildi (yeni anahtar düzenine geçiş). Düzeltildi: artık jetonun
`role` iddiası doğrulanıyor — imzayı `verify_jwt` zaten doğruluyor.

**2. VAPID açık anahtarı dolguluydu.** `setVapidDetails` istisna
fırlattı, dışarıya düz "Internal Server Error" düştü ve belirti sebebi
hiç anlatmadı. İkisi de düzeltildi: anahtar normalleştiriliyor,
geçersizse sebep yanıtta yazıyor.

**Ders:** kurulum sırasında yanlış yapılabilecek her şey için hata
mesajı NE olduğunu söylemeli. "yetkisiz" ve "Internal Server Error"
doğru ama işe yaramaz yanıtlardı.

Yayındaki kopya depodaki dosyayla işlevsel olarak aynı; yalnız
yorumları kısaltılmış hâlde yüklendi. `npx supabase functions deploy
push-gonder` ile depodaki tam hâli yayına alınabilir, davranış
değişmez.
