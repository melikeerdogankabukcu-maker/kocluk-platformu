# Play Store'a yükleme — TWA yolu

## Verilen kararlar (7 Aralık 2026)

| | değer | neden |
|---|---|---|
| Paket adı | **`co.mekapp.twa`** | Sahip olunan alan adının ters çevrilmişi. İlk yüklemeden sonra DEĞİŞMİYOR. |
| Adres | **`https://mekapp.co`** | www değil; `assetlinks.json` apex'te yönlendirmesiz duruyor. |
| Uygulama adı / simge | **MKüp** / ultramarin zeminde beyaz **m**, sağ üstte kırmızı küp | `public/manifest.webmanifest`, canlı. 29 Aralık'ta MEKAPP'ten değişti — **mağazadaki `.aab` hâlâ eski adı ve simgeyi taşıyor**, yeniden üretilmeden telefonda görünmez. |
| İmza parmak izi | `5B:86:1B:…:BD:FF` | **8 Aralık'ta üretilen** anahtar. `assetlinks.json`'da. 7 Aralık'taki `30:9C:…` artık geçersiz. |

**Paket üretildi (7 Aralık).** PWABuilder, `MEKAPP.aab` (1,04 MB) +
`signing.keystore`. Zip `Documents/KENDİ İŞİMİN PATRONUYUM/` altında.

**Paket 8 Aralık'ta YENİDEN üretildi** — ikon değiştiği için gerekti:
TWA'da içerik canlı siteden gelir ama **kabuğun simgesi `.aab` içine
gömülüdür**, eski paket yüklenseydi ana ekranda hâlâ eski yeşil M
çıkardı. Yeni zip: `Documents/KENDİ İŞİMİN PATRONUYUM/mekapp-Google
play package.zip` (`MEKAPP.aab`, 1,22 MB). İçindeki `.aab`'nin
ultramarin simgeyi taşıdığı açılarak doğrulandı.

> ⚠️ **İMZA ANAHTARI DEĞİŞTİ.** Yeni paket PWABuilder'ın ürettiği YENİ
> bir anahtarla imzalandı (`5B:86:1B:…`), 7 Aralık'taki `30:9C:…` ile
> değil. **Play'e o tarihte hiçbir şey yüklenmemişti**, bu yüzden
> sakıncası yok: tek sonucu `assetlinks.json`'daki parmak izini
> değiştirmekti ve o yapıldı.
>
> Bundan sonrası için geçerli anahtar **yeni zipteki
> `signing.keystore`**. İlk yükleme yapıldıktan sonra bu anahtar
> kaybolursa uygulama bir daha GÜNCELLENEMEZ. Zipi depo dışında,
> yedekli bir yerde saklayın; depoya girmedi ve girmeyecek.
Anahtar depoya **girmedi** ve girmeyecek; parmak izi herkese açık bir
değer olduğu için `assetlinks.json`'da duruyor.

Kalan tek parmak izi işi: Play yükledikten sonra **App signing key
certificate** parmak izini aynı dosyaya İKİNCİ kayıt olarak eklemek
(aşağıda 3. adımın notu).

**`app.vercel.mekapp.twa` önerilmişti, vazgeçildi.** O öneri site
`kocluk-platformu.vercel.app`'teyken yazılmıştı; artık `mekapp.co`
alınmış durumda ve `app.vercel.*` sahip olunmayan bir alanı işaret
ediyordu. Teknik bir engel değildi — Play yalnız benzersizlik istiyor —
ama ad gerçeği anlatmıyordu.

### www yönlendirmesi ters çevrildi

Vercel'de önce `mekapp.co` → 308 → `www.mekapp.co` duruyordu.
**Android'in doğrulayıcısı `assetlinks.json` için yönlendirme
izlemiyor**; dosyayı tam adreste 200 ile bulmak zorunda. O hâliyle
paket üretilseydi uygulama açılır ama üstte adres çubuğu kalırdı ve
sebebi geç anlaşılırdı.

7 Aralık'ta çevrildi: `mekapp.co` Production, `www.mekapp.co` → 308 →
`mekapp.co`. Sıra önemliydi — ters yapılsa iki taraf birbirine
yönlenip döngü olurdu.

Supabase Auth da apex'e alındı (Site URL `https://mekapp.co/`, izinli
adreslere `https://mekapp.co/**`). Kodda hiç `redirectTo` yok, yani
şifre sıfırlama ve e-posta onayı bağlantılarının tamamı Site URL'den
üretiliyor. `www.mekapp.co/` kaydı listede BIRAKILDI: daha önce
gönderilmiş e-postalardaki bağlantılar bozulmasın.

---

Play Store **imzalanmış `.aab`** (Android App Bundle) istiyor. Yeni
uygulamalarda APK kabul edilmiyor. Bu depo bir web uygulaması olduğu
için `.aab`, siteyi saran bir Android kabuğundan (TWA — Trusted Web
Activity) üretiliyor.

TWA'nın önemli sonucu: **içerik canlı siteden geliyor.** Vercel'e her
push kullanıcıya anında ulaşıyor, mağazadan yeni sürüm çıkmak
gerekmiyor. Yalnızca kabuğun kendisi (ikon, ad, açılış ekranı)
değişirse yeni `.aab` gerekiyor.

---

## Depoda hazır olanlar

| Dosya | İşi |
|---|---|
| `public/manifest.webmanifest` | Uygulama adı, ikonlar, renkler. Kurulabilirliğin şartı. |
| `public/sw.js` | Servis çalışanı. Kurulabilirlik için gerekli; bilerek yalnızca `/assets/` önbelleğe alıyor. |
| `public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Uygulama simgeleri. Maskable olan, Android'in yuvarlak/köşeli kırpmasına dayanacak şekilde daha bol kenar boşluklu. |
| `public/apple-touch-icon.png` | iOS ana ekran simgesi. |
| `public/favicon.svg`, `favicon-16/32/48.png` | Tarayıcı sekmesi. PNG'ler yedek değil: 16-32 px'te SVG'nin ince artısı kayboluyor, bunlar o boyut için kalın artılı ayrı çizim. |
| `magaza/google_play_512.png` | Play Console → Mağaza girişi → **Uygulama simgesi** alanına yüklenecek 512×512. |
| `public/.well-known/assetlinks.json` | Paket adı yazılı, **parmak izi boş** — 3. adımda doldurulacak. |
| `vercel.json` | `sw.js` ve manifest için önbellek/MIME başlıkları. |

---

## Adımlar

### 1. Siteyi yayına al

Bu değişiklikler `main`'e girip Vercel dağıtımı indikten sonra devam et.
Doğrulama (kendi alan adınla):

```bash
curl -sI https://mekapp.co/manifest.webmanifest | head -5
curl -sI https://mekapp.co/.well-known/assetlinks.json | head -5
```

İkisi de **308 değil 200** dönmeli. Manifestte
`content-type: application/manifest+json` görmelisin; HTML dönüyorsa
dosya yayına çıkmamış demektir. 308 görüyorsan Vercel'deki alan adı
yönlendirmesi yine tersine dönmüş demektir — paketi üretme, önce onu
düzelt.

### 2. PWABuilder'dan paketi üret

<https://www.pwabuilder.com> adresine **`https://mekapp.co`** yaz
(www'suz).

- Manifest ve servis çalışanı puanlarının yeşil olması gerekiyor.
- **Package For Stores → Android → Generate Package**.
- Paket adı: **`co.mekapp.twa`**. Bir kez seçiliyor ve **sonradan
  değiştirilemiyor**; PWABuilder'ın önerdiği `app.vercel...` adını
  kabul etme, elle yaz.
- Host / Launch URL alanında `mekapp.co` yazdığını doğrula.

#### Sürüm numaraları — ikisi de değişmeli, sebepleri farklı

PWABuilder iki ayrı kutu soruyor ve karıştırılması kolay:

| kutu | ne | kural |
|---|---|---|
| **App version** | `1.0.0.1` gibi, insanın gördüğü | Play zorunlu tutmuyor |
| **App version code** | `2` gibi, tam sayı | **Play dayatıyor** |

**Version code** Play'in iç sayacı; kullanıcı hiçbir yerde görmüyor.
Daha önce **herhangi bir kanala** (kapalı test dâhil) yüklenmiş en
yüksek koddan büyük olmak zorunda, yoksa paket reddediliyor. Bir kod
bir kez kullanıldıktan sonra o sürüm silinse bile tekrar
kullanılamıyor — emin değilken bir fazlasını vermek zararsız.

**Version** (versionName) teknik olarak aynı kalabilir: kodu artırıp
sürümü `1.0.0.0`'da bırakan paket kabul edilir. Ama insana görünen
tek numara bu, ve aynı numarayı taşıyan iki farklı paket çıktığında
testçinin "bende 1.0.0.0 var" demesi hiçbir şey anlatmıyor. Paket
değiştiyse bu da değişmeli.

Mağazadaki paketin numarasını Console'da sürümün yanında
`Sürüm 1 (1.0.0.0)` biçiminde görüyorsun: parantezin **dışındaki**
sayı version code, içindeki version.

> ⚠ Paketin içinden version**Name** okunabiliyor
> (`AndroidManifest.xml` içinde düz metin), ama version**Code** ikili
> biçimde gömülü — metin olarak çıkmıyor. Yani elindeki `.aab`'ye
> bakarak kodu öğrenemezsin, Console'dan bakman gerekiyor.

7 Aralık paketi `1.0.0.0`'la üretildi. Marka değişimiyle (MKüp, yeni
simge, yatay dönme) üretilen ikinci paket: **App version `1.0.0.1`,
App version code `2`**.
- İnen zip'te şunlar var:
  - `app-release-bundle.aab` → **Play Console'a yükleyeceğin dosya bu**
  - `signing.keystore` + `signing-key-info.txt` → **imza anahtarın**
  - `assetlinks.json` → bir sonraki adım

> **İmza anahtarını kaybedersen uygulamayı bir daha güncelleyemezsin.**
> Yeni anahtarla yüklenen paket Play tarafından farklı bir uygulama
> sayılıyor. `signing.keystore` ve şifresini depoya **koyma**, ayrı ve
> yedekli bir yerde sakla.

### 3. assetlinks.json'ı doldur

PWABuilder'ın verdiği `assetlinks.json` içindeki
`sha256_cert_fingerprints` değerini
`public/.well-known/assetlinks.json` dosyasındaki **boş diziye** yaz,
push et. Paket adı dosyada zaten doğru.

Parmak izi, dosyadaki dizi boş kaldığı sürece hiçbir uygulama
doğrulanmıyor — yani bu adım atlanırsa adres çubuğu çıkar.

Bu dosya doğru değilse uygulama açılır ama **üstte adres çubuğu görünür**
— yani tarayıcı gibi durur. Yayına çıktıktan sonra:

```bash
curl -s https://mekapp.co/.well-known/assetlinks.json
```

> Play App Signing kullanıyorsan (varsayılan olarak açık), Play kendi
> anahtarıyla yeniden imzalıyor. O zaman Play Console → Setup → App
> signing ekranındaki **App signing key certificate** parmak izini de
> aynı dosyaya ikinci bir kayıt olarak eklemen gerekiyor. Bu adım
> atlandığında adres çubuğu ilk yüklemede değil, mağazadan kurulan
> sürümde çıkıyor ve nedeni geç anlaşılıyor.

### 4. Play Console

- Geliştirici hesabı: tek seferlik 25 $.
- Yeni uygulama oluştur → `MEKAPP.aab` yükle.
- Gerekli olacaklar: 512×512 ikon (`magaza/google_play_512.png`),
  1024×500 öne çıkan görsel, en az 2
  telefon ekran görüntüsü, kısa ve uzun açıklama, **gizlilik politikası
  URL'si**, veri güvenliği formu, içerik derecelendirme anketi.
- Yazı metinleri hazır: **`MAGAZA_METINLERI.md`** (uygulama adı, kısa
  açıklama, tam açıklama, sürüm notu — hepsi sınır içinde, kopyala-yapıştır).
- Console'a yazılacak iki adres:

| Alan | Adres |
|---|---|
| Privacy policy | `https://mekapp.co/gizlilik.html` |
| Account deletion (Data safety) | `https://mekapp.co/gizlilik.html#silme` |

---

## Asistan açılmadan önce yapılacaklar

Uygulamada yapay zekâ asistanı var (öğrencide "Çalışma Asistanım",
koçta "Koç Yardımcısı") ama **servis yapılandırılmadı**: Render'da
`ANTHROPIC_API_KEY` tanımlı değil, `/asistan/durum` `hazir: false`
dönüyor. Bu yüzden ne mağaza metninde ne gizlilik politikasında yer
alıyor — bugün çalışmayan bir özellik.

Anahtar tanımlandığı an durum değişiyor. `app/asistan.py`,
`ogrenci_baglami()` içinde şunları **Anthropic'in API'sine** gönderiyor:

- öğrencinin **adı soyadı** (`users.full_name`),
- son 8 haftanın özeti (verilen/yapılan görev, soru, net, derse katılım),
- açık görevlerin başlığı, dersi, konusu, son tarihi,
- son 5 denemenin adı, tarihi, toplam neti ve ders bazlı netleri.

Yani yeni bir **yurt dışı aktarım** ve yeni bir veri işleyen. Anahtarı
girmeden önce üçü birden yapılmalı, yoksa beyanla gerçek ayrışır:

1. `public/gizlilik.html` 7. bölümdeki aktarım tablosuna Anthropic
   satırı (işlevi, aktarılan veri, sunucu konumu). Metin, yazışmanın
   saklanmadığını da söylemeli — `asistan.py` hiçbir yere yazmıyor.
2. **`GIZLILIK_SURUM` artırılmalı** (`src/lib/gizlilik.js` **ve**
   `public.gizlilik_surumu()`, ikisi birden). Yeni bir aktarım alıcısı
   KVKK m.9 kapsamında yeniden açık rıza istiyor; bu, kullanıcıya onay
   ekranının çıkması demek.
3. Play Console veri güvenliği formunda "veri üçüncü taraflarla
   paylaşılıyor" kısmı güncellenmeli.

Asistan kartı kullanıcıya görünüyor ama açıldığında "yapılandırılmadı"
diyor. Mağaza incelemesinde sorun değil; sorun, anahtarı girip bu üç
adımı atlamak olur.

---

## Kodla ilgisi olmayan ama süreci belirleyen üç şey

**1. Kapalı test şartı.** Hesabı bireysel açtıysan Google, üretime
geçmeden önce **12 test kullanıcısının 14 gün kesintisiz** kapalı testte
kalmasını istiyor. Kurumsal hesapta bu şart yok. Takvimi bu belirliyor.

**2. Gizlilik politikası ve KVKK.** Zorunlu, **hazır**:
`https://mekapp.co/gizlilik.html` (kaynağı `public/gizlilik.html`).
7 Aralık'ta Play için genişletildi — metin artık Android uygulamasını da
kapsadığını söylüyor, Google Play'i aktarım tablosuna aldı, cihaz izni
istemediğini yazıyor ve hesap silmeyi `#silme` çapasıyla ayrı bir
bölümde anlatıyor.

Veri güvenliği formunu doldururken **3. bölümdeki tabloyu kaynak al**:
orada uygulamanın gerçekte tuttuğu alanlar tek tek yazılı (ad soyad,
e-posta, doğum tarihi, telefon, profil fotoğrafı, okul, sınıf, hedef,
görev/test/deneme kayıtları, ders ve ödeme durumu, yüklenen dosyalar,
mesajlar). Beyanla gerçek uyuşmazsa uygulama kaldırılıyor; bu yüzden
iki belgeyi ayrı ayrı doldurma, biri ötekini doğrulasın.

Formda şunlar işaretlenmeli: veri **şifreli taşınıyor** (HTTPS),
kullanıcı **silme talep edebiliyor ve uygulama içinden kendisi
silebiliyor**, veri **satılmıyor**, reklam/analitik için
**kullanılmıyor**.

**3. Kullanıcıların bir kısmı reşit değil.** Uygulama ortaokul/lise
öğrencilerine yönelik ve onların kişisel verilerini işliyor. Bu, Play'in
**Families** politikasını devreye sokuyor: hedef yaş grubu beyanı,
çocuk verisi için ek kurallar, reklam ve analitik SDK kısıtları.
Reddedilmelerin sık nedenlerinden biri burası — formu doldurmadan önce
üzerinden geçmekte fayda var.

Gizlilik metninin 6. bölümü bu formun sorduğu şeyleri karşılıyor:
veli onayı, çocuğa yönelik reklam yok, üçüncü taraf reklam/analitik SDK
yok, uygulama içi satın alma yok. Ders ücreti uygulamada yalnızca takip
ediliyor, ödeme alınmıyor — Families formunda "ödeme alıyor mu"
sorusuna bu yüzden hayır.

Hedef yaş grubu beyanında dikkat: ortaokul 10-14 yaşı kapsıyor, yani
**13 yaş altı** kullanıcı var. O kutuyu işaretlediğin an Families
politikası tam olarak devreye giriyor. Yalnızca 13+ işaretlemek formu
kolaylaştırır ama gerçeğe aykırı olur.
