# Play Store'a yükleme — TWA yolu

## Verilen kararlar (7 Aralık 2026)

| | değer | neden |
|---|---|---|
| Paket adı | **`co.mekapp.twa`** | Sahip olunan alan adının ters çevrilmişi. İlk yüklemeden sonra DEĞİŞMİYOR. |
| Adres | **`https://mekapp.co`** | www değil; `assetlinks.json` apex'te yönlendirmesiz duruyor. |
| Uygulama adı / simge | MEKAPP / yeşil M | `public/manifest.webmanifest`, canlı. |
| İmza parmak izi | `30:9C:83:…:1C:9D` | 7 Aralık'ta üretilen anahtar. `assetlinks.json`'da. |

**Paket üretildi (7 Aralık).** PWABuilder, `MEKAPP.aab` (1,04 MB) +
`signing.keystore`. Zip `Documents/KENDİ İŞİMİN PATRONUYUM/` altında.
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
- Yeni uygulama oluştur → `app-release-bundle.aab` yükle.
- Gerekli olacaklar: 512×512 ikon, 1024×500 öne çıkan görsel, en az 2
  telefon ekran görüntüsü, kısa ve uzun açıklama, **gizlilik politikası
  URL'si**, veri güvenliği formu, içerik derecelendirme anketi.

---

## Kodla ilgisi olmayan ama süreci belirleyen üç şey

**1. Kapalı test şartı.** Hesabı bireysel açtıysan Google, üretime
geçmeden önce **12 test kullanıcısının 14 gün kesintisiz** kapalı testte
kalmasını istiyor. Kurumsal hesapta bu şart yok. Takvimi bu belirliyor.

**2. Gizlilik politikası ve KVKK.** Zorunlu ve şu an yok. Uygulama
öğrenci adı, doğum tarihi, fotoğraf, okul, veli telefonu ve e-postası
tutuyor. Veri güvenliği formunda bunların hepsi beyan edilmeli;
beyanla uygulamanın gerçekte topladığı veri uyuşmazsa uygulama
kaldırılıyor.

**3. Kullanıcıların bir kısmı reşit değil.** Uygulama ortaokul/lise
öğrencilerine yönelik ve onların kişisel verilerini işliyor. Bu, Play'in
**Families** politikasını devreye sokuyor: hedef yaş grubu beyanı,
çocuk verisi için ek kurallar, reklam ve analitik SDK kısıtları.
Reddedilmelerin sık nedenlerinden biri burası — formu doldurmadan önce
üzerinden geçmekte fayda var.
