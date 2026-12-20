# E-posta onayı — kurulum

20 Aralık 2026. Bekleyen işler L.6 ("kayıtta onay e-postası
gelmiyor") maddesinin cevabı.

## Teşhis

**Kodda hata yoktu.** Supabase'de e-posta onayı kapalıydı:

```
GET /auth/v1/settings  →  { "mailer_autoconfirm": true, ... }
```

`mailer_autoconfirm: true` demek, `signUp` hesabı anında onaylıyor ve
**hiç e-posta göndermiyor**. İki sonucu vardı:

- `Auth.jsx`'teki "adresinize doğrulama bağlantısı gönderdik" dalı
  hiç çalışmıyordu — ölü koddu.
- Kaydolan kişi doğrudan **yönetici onay kapısına** düşüyordu
  ("Hesabınız onay bekliyor"). Bu e-posta onayı değil, admin onayı;
  karışan şey büyük olasılıkla buydu.

Başka hiçbir akış Supabase e-postasına bağlı değil: şifre sıfırlama
koçun atadığı geçici şifreyle, toplu kayıt da `davetler` tablosuyla
çalışıyor. Uygulama kendiliğinden e-posta atmıyor.

## ⚠ SIRA ÖNEMLİ

**Önce SMTP çalışır hâle gelecek, SONRA onay açılacak.** Ters sırada
yapılırsa yeni kaydolan herkes e-posta bekler, e-posta gelmez ve
hesaplar yarım kalır. Yerleşik göndericiyle açmak da aynı kapıya
çıkar: Supabase'in kendi göndericisi **saatte ~2 e-posta** ve
"yalnız test için" işaretli.

## 1. E-posta servisi (sizde)

Resend, SendGrid, Postmark, Brevo — herhangi biri. Gereken tek şey
SMTP bilgileri ve `mekapp.co` alan adının doğrulanması.

Alan adı doğrulaması DNS kaydı eklemek demek (servis size tam
değerleri veriyor):

| kayıt | ne işe yarıyor |
|---|---|
| SPF (TXT) | bu servisin sizin adınıza göndermeye yetkili olduğunu söylüyor |
| DKIM (TXT/CNAME) | gönderilen e-postayı imzalıyor |
| DMARC (TXT) | ikisi tutmazsa ne yapılacağını söylüyor |

**Doğrulamadan göndermeyin.** İmzasız e-posta Gmail'de doğrudan
spam'e düşer; testçi "gelmedi" der ve sorun büyümüş olur.

Gönderen adresi `noreply@mekapp.co` gibi bir şey olmalı; kişisel bir
Gmail adresi kullanılamaz.

## 2. Supabase SMTP ayarı (sizde)

Dashboard → Project Settings → Authentication → SMTP Settings:
host, port, kullanıcı, parola, gönderen adresi ve görünen ad
(`MEKAPP`).

Kaydettikten sonra **sınayın**: kendi adresinizle bir hesap açın ve
e-postanın geldiğini görün. Bu adım geçmeden 4'e geçmeyin.

## 3. E-posta metinleri (sizde)

Authentication → Email Templates. Varsayılan metinler **İngilizce**;
kullanıcıların çoğu 18 yaş altı ve velileri okuyacak. En azından
"Confirm signup" şablonu Türkçeleştirilmeli.

Şablondaki `{{ .ConfirmationURL }}` değişkenine dokunmayın.

## 4. Onayı aç (sizde)

Authentication → Providers → Email → **Confirm email: ON**.

Aynı ekranda URL yapılandırması:

- **Site URL:** `https://mekapp.co`
- **Redirect URLs:** `https://mekapp.co/**`

İkincisi şart. Kod bağlantıyı `emailRedirectTo` ile açıkça
gönderiyor ama adres izinli listede yoksa Supabase onu yok sayıp
Site URL'ine düşürüyor.

## 5. Kod tarafı — ✅ yapıldı (20 Aralık 2026)

`src/Auth.jsx`:

- `signUp` çağrısına `emailRedirectTo: window.location.origin`
  eklendi. Verilmezse Supabase Site URL'ine düşürüyor; o değer
  yanlışsa kullanıcı tıklayınca hiçbir yere varmıyor.
- Süresi geçmiş ya da ikinci kez tıklanmış bağlantı artık
  **görünür**: Supabase hatayı adresin parça bölümünde
  (`#error=...`) döndürüyor, uygulama bunu okuyup Türkçe bir
  mesaj gösteriyor ve adresi temizliyor. Okunmasaydı kullanıcı
  sıradan giriş ekranı görür ve "tıkladım, bir şey olmadı" derdi.
- Kök adres yeterli: `supabase-js` oturum belirtecini adresten
  kendisi alıyor (`detectSessionInUrl` varsayılan açık) ve
  kullanıcı giriş yapmış hâlde paneline düşüyor.

Bu değişiklikler **onay kapalıyken hiçbir şeyi bozmuyor**:
`emailRedirectTo` yok sayılıyor, hata dalı hiç tetiklenmiyor.

## Bilinmesi gerekenler

**Mevcut kullanıcılar etkilenmiyor.** Onay açılması yalnızca YENİ
kayıtları ilgilendiriyor; 12 testçi zaten onaylı sayılıyor ve
girişleri değişmiyor.

**Supabase'in kendi hız sınırı ayrı.** Özel SMTP'yle bile auth
e-postaları için bir saatlik sınır var (varsayılan 30). Toplu bir
kayıt günü planlıyorsanız Authentication → Rate Limits'ten
yükseltin.

**Yönetici onayı yerinde kalıyor.** E-posta onayı "bu adres gerçekten
senin mi" sorusunu cevaplıyor; yönetici onayı "bu kişiyi içeri alıyor
muyuz" sorusunu. İkisi ayrı kapı ve ikisi de duruyor.

**Uygulamadan tıklanınca** bağlantı TWA'da açılıyor (assetlinks
doğrulaması yapıldı); tarayıcıdan tıklanırsa tarayıcıda açılıyor.
İkisi de çalışıyor.
