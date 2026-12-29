# Bekleyen İşler

31 Ekim 2026'da çıkarıldı, **30 Aralık 2026'da güncellendi**. Kaynak:
`YOL_HARITASI.md`, `DIJITAL_TEST.md`, `KURUM_ALTYAPISI.md`,
`OKUMA_VE_ENVANTER.md`, `OCR.md`, `PLAY_STORE.md` ve oturum notları.

Sıralama öncelik değil, **ne tarafından engellendiği**. Çünkü bu
listede tıkanmaların çoğu kod değil: izin, hesap, bütçe ve karar.

---

## ✅ 8 Aralık 2026'da bitenler

**Yeni ikon seti.** Ultramarin zeminde kepli "m+". `public/` içindeki
web ikonları (favicon.svg + 16/32/48 PNG, apple-touch-icon,
icon-192/512, maskable-512) değişti; Play Console'a yüklenecek 512'lik
`magaza/google_play_512.png`. **7 Aralık'ta üretilen `MEKAPP.aab`
eskidi**: TWA'da içerik canlı siteden gelir ama kabuğun simgesi paketin
içindedir. Yüklemeden önce PWABuilder'da aynı `signing.keystore` ile
yeniden üretilmeli (bkz. `PLAY_STORE.md`).

**Tanıtım videoları eleniyor.** İçe aktarma önizlemesi artık videoları
listeliyor; işareti kaldırılan kaydedilmiyor. Kaydedilmiş kaynakta da
satırın yanındaki "Çıkar" var — satır silinmiyor, `'gizli'`
işaretleniyor, yoksa "Yenile" onları geri getirirdi
(`video_gizleme_migration.sql`).

**Plan bloğunda video seçimi başlığı ve süreyi dolduruyor.** Önceden
yalnız adresi dolduruyordu.

**Konu takip çizelgesi.** Kâğıttaki "KONU TAKİP ÇİZELGESİ.xlsx"in
uygulama hâli: konular satır, kaynaklar sütun, kutucuklar işaretli.
Koç işaretliyor (koçsuz öğrenci kendisi), öğrenci çizelgeyi ve
grafiği, veli grafiği görüyor. Kitap sütunları `soru_bankalari`'ndan
geliyor — öğrenci de koç da kendi kitabını oraya ekleyebiliyor, ikinci
bir kitap listesi açılmadı (`konu_takibi_migration.sql`).

---

## ✅ 3 Aralık 2026'da bitenler

**Öğrenci profili de kendi sayfasında.** Koçta profil beşinci sayfaydı,
öğrencide hero'daki avatar düğmesinin açtığı bir modal. Aynı şeyin iki
panelde iki ayrı yerde aranmaması için öğrencide de sayfaya alındı; iki
panel de beş sayfa ve sonuncusu her ikisinde profil. Hesap silme
profilin içinde kaldı.

**Bölüm başlıkları simgeli.** `tasarim.js` içinde bir simge sözlüğü
(`SIMGE`, 37 anahtar) var; 10 bölüm kartı ve 51 kart başlığı oradan
okuyor, sayfa şeridi de aynı sözlükten. Tek yerde durmasının sebebi
tutarlılık: "gelişim" koç panelinde de öğrencide de aynı simgeyi
alıyor. Sekme içindeki başlıklara simge BİLEREK konmuyor — oradaki
başlık küçük, soluk ve büyük harf, yani kasıtlı olarak geri çekilmiş.

---

## ✅ 2 Aralık 2026'da bitenler

**Karalama sunucuya kaydediliyor.** `oturum_karalamalari` tablosu
kuruldu ve göç çalıştırıldı. Öğrenci yarıda bıraktığı testi açınca
sayfa fotoğrafının üstündeki işlemler geri geliyor; test bitince
karalama donuyor. Kayıttan önce noktalar seyreltiliyor — yoğun bir
çizgide %94 yer kazancı. **Mağaza engellerinden bende kalan madde
kalmadı.** Kalan parça mağaza engeli değil: koç tarafında salt okunur
gösterim (bkz. `YOL_HARITASI.md` 4.5).

**Modül kaydı + sayfa gezinmesi.** İki panel de tek ekrandı; bölümler
sayfalara dağıldı — öğrencide Bugün / Çalışma / Gelişim / İletişim,
koçta Öğrenciler / Planlama / Ölçme / İletişim / Profil (profil
öğrenciye 3 Aralık'ta eklendi). `src/lib/moduller.js` her bölümü bir kayıt satırı yapıyor;
sürüm 2'nin 5 (sıralama) ve 1 (paketler) maddeleri aynı listeden
okuyacak. Android geri tuşu artık uygulamadan çıkmıyor, önceki
sayfaya dönüyor. Veli paneli tek sayfa kaldı (454 satır, bölünmesi
gerekmiyor).

---

## ✅ 1 Aralık 2026'da bitenler

Üçü de mağaza engeliydi, üçü de kapandı.

**Marka MEKAPP.** Giriş ekranı, üst bar, sekme başlığı, manifest,
servis çalışanı önbelleği, haftalık program çıktısı ve veli raporu.
İkonlar M oldu — `favicon.svg` canlıda **Claude'un mor logosuydu**,
PNG'ler yeşil K'ydı.

**Düzeltme (2 Aralık).** Burada önce "mağazaya giden `.aab`
`icon-512`'yi taşıyor" yazıyordu; dosyanın içine bakınca doğru
olmadığı görüldü. `.aab` web ikonunu okumuyor, derleme anında kendi
`res/mipmap-*/ic_launcher.png` kopyalarını gömüyor. Elimizdeki paket
9 Eylül tarihli, yani hâlâ **yeşil K** ve adı **USTAD**. Yeniden
üretilmeden yüklenirse marka işinin hiçbiri telefonda görünmez.

Üst bar iki satıra çıktı: üstte MEKAPP, altta kurum satırı. Oradaki
yazı platformun değil KURUMUN adıydı; bireysel kurumda bu koçun tam
adı demek, öğrenci onu uygulamanın adı sanıyordu. `kurumlar.kisa_ad`
eklendi (`Koç-MEK`), okullar tam adıyla kalıyor.

**Hesap silme artık görünüyor.** Bileşen yazılmıştı ama hiçbir yere
bağlı değildi. Şimdi öğrencinin profil modalında, koçun profil
sekmesinde, velininkinde panel altında. Ayrıca `hesabimi_sil()`
çalışmıyordu: içindeki `DELETE FROM storage.objects` satırı
`protect_objects_delete` tetikleyicisine takılıyor, fonksiyon tek
işlem olduğu için hesap **hiç silinmiyordu**. Satır kaldırıldı.

**KVKK onayı kayda geçiyor.** Kayıt ekranındaki kutu yalnızca formu
kilitleyen bir `useState`'ti, hiçbir yere yazılmıyordu — ispatlanabilir
rıza yoktu. Artık `users.kvkk_onay_tarihi` + `kvkk_surum` tutuluyor,
damgayı sunucu basıyor, onaysız kullanıcı panel yerine onay kapısına
düşüyor. Mevcut 9 kullanıcının hepsi bu kapıdan geçecek.

**Gizlilik metni tamamlandı.** 12 boş alan dolduruldu (9 değil, sayım
eksikti) ve 3 aylık fotoğraf saklama süresi yazıya geçti — sistem
bunu zaten yapıyordu ama metinde yazmıyordu. Geriye yalnız hukuki
inceleme kaldı.

---

## ✅ 5 Kasım 2026'da bitenler

Bu listeye bir şey eklemiyorlar, çıkarıyorlar — kayıt için.

**Üç arıza.** Zayıf bağlantıda "Safari sayfayı açamıyor" (servis
çalışanı artık sayfa isteğini de yakalıyor, önce ağ); açılışta yanlış
renk sıçraması (tercih cihazda da tutuluyor); "dosya yüklerken
donuyor" (fotoğraflar yüklemeden önce küçültülüyor + ilerleme yazısı).

**Paket bölme** — ilk açılış 280 → 117 KB gzip. Ayrıntı: E.2.

**Kurumsal altyapı** — kurum yöneticisi paneli (koç/öğrenci listesi,
e-postayla koç ekleme, çıkarma, öğrenci devri, kurum raporu), üyeye
salt okuma görünümü, seçmeli içerik paylaşımı (`kuruma_acik`), kurum
logosu üst barda. Ayrıntı: `KURUM_ALTYAPISI.md`.

**İki yerleşim hatası** — kullanıcı isimlerinin harf harf kırılması,
sığmayan sekmelerin görünmez olması.

**Müfredat yazım hatası** — AYT Fizik "Savit" → "Sabit"; canlıdaki
satır da düzeltildi, bağlı kayıtlar yerinde güncellendi.

---

## A. Mağazaya çıkmadan önce — zorunlu

| iş | durum | kimde |
|---|---|---|
| **Hukuki inceleme** | yapılmadı — metin artık tam, inceletilebilir | sizde |
| **Kapalı test için 12 testçi** | ✅ **başladı** — 14 günlük sayaç 22 Aralık 2026 itibarıyla **9. günde** (kesintiye uğramazsa ~27 Aralık'ta dolar) | ✅ |
| **`.aab` yeniden üretimi** | ⚠ **yeniden gerekiyor (29 Aralık).** Elimizdeki 8 Aralık paketi `MEKAPP` adını, eski simgeyi ve **dikey kilidi** taşıyor; üçü de paketin içine gömülü, canlı siteden gelmiyor. Push İÇİN gerekmiyor: paket `POST_NOTIFICATIONS` iznini ve `DelegationService`'i zaten taşıyor (APK manifestinden doğrulandı) | ✅ |
| **Play App Signing parmak izi** | ✅ `assetlinks.json`'a ikinci kayıt eklendi | ✅ |
| **Yapay zekâ asistanı** | kod hazır, `ANTHROPIC_API_KEY` Render'a eklenmedi; `/asistan/durum` hâlâ 404 (eski sürüm servis ediliyor); hiç canlı denenmedi | sizde + bende |

Asistanı erteleme kararı sizindi ("mağazaya yüklemeden önce aktive
edeceğiz"), o yüzden kendiliğinden gündeme getirmiyorum.

**Parmak izi maddesi atlanırsa** mağazadan kurulan sürümde adres
çubuğu görünür — uygulama "web sitesi" gibi açılır.

---

## B. Dijital test ve soru hattı

**PDF ölçümü — bütün bir kararın önünde duruyor.** Şekilli soruların
kapsama girip girmeyeceği buna bağlı ve tahminle cevaplanmayacak:
bir PDF kitabın yolunu verirseniz (a) metin katmanı var mı yoksa
taranmış görüntü mü, (b) soruların yüzde kaçında şekil var, (c) şıklar
düzenli bir kalıpta mı duruyor — üçünü çıkarıp belgeye yazarım.
*İstendi, henüz gelmedi.*

- **PDF'ten içe aktarma hattı** — asıl girdi yolu olacak diye
  kararlaştırıldı; ölçümü bekliyor.
- **Mevcut sayfaların konusu.** Konu alanı 26 Ekim'de zorunlu oldu;
  daha önce yüklenen sayfalar konusuz olabilir. Sorular ekranında
  "N sorunun konusu yok" uyarısı varsa o sorular öğrenciye tek yığın
  çıkıyor ve konu analizine işlenmiyor.
- **Cevap anahtarı kitabın tamamı için tek olacak.** Bugünkü
  `cevap_anahtarlari` bölüme bağlı. Sorular `dogru_cevap` taşıdığı
  için pratikte aşıldı; tablo yine de eski hâlinde duruyor.
- **Ertelenmiş dosyalar** (⏸ başlıklı, arayüze bağlı değil):
  `CevapKagidi.jsx`, `cevapKagidi.js`, `cevap_kagidi_migration.sql`.
  Kimlik şeridi tasarımı ileride lazım olabilir (24 veri + 6 sağlama
  biti; 500 denemede tek kare hatasının 500'ü yakalandı).
- **Okuma (OCR) servisi yayına alınmadı** — `kocluk-backend/ocr`,
  ölçülmüş ve çalışır durumda. Render'da ayrı servis tanımı hazır
  ama **ücretli plan gerekiyor**.

---

## B.1 Optik form okuma — ⏸ ŞİMDİLİK GEREK YOK (25 Aralık 2026)

**Melike'nin kararı: şimdilik gerek yok.** Yol haritası aşağıda
duruyor, gerektiğinde buradan devam edilir.

**Uygulamadaki ve mağaza metnindeki iddialar KALDIRILDI** (25 Ara):
giriş ekranındaki tanıtım sayfasında "Optik okuma — bastırılan cevap
kâğıdını telefon kamerasıyla okutma" yazıyordu ve `MAGAZA_METINLERI.md`
aynı satırı taşıyordu. Olmayan bir özelliği reklam etmek Play'in
"yanıltıcı tanıtım" başlığına girer; ikisi de çıkarıldı.

**Durum: yazan taraf hazır, okuyan taraf YOK.** 14 Ekim'de
"öğrenci testi dijital ortamda çözecek" gerekçesiyle ertelenmişti.

### Elde ne var

`src/lib/cevapKagidi.js` ve `src/components/CevapKagidi.jsx` basılacak
kâğıdı üretiyor ve **okuyan tarafı düşünerek** yazılmış:

| parça | durum |
|---|---|
| Dört köşedeki dolu kareler (perspektif düzeltme dayanağı) | ✅ basılıyor |
| Kimlik şeridi, 24 veri + 6 sağlama biti | ✅ basılıyor |
| `kodBitleri` — koddan kareye | ✅ |
| **`bitlerdenKod` — kareden koda, sağlama tutmazsa `null`** | ✅ yazılmış, okuyan taraf için |
| `sutunDuzeni` / `soruYeri` — baloncuk nerede | ✅ paylaşılan tek gerçek |
| `cevap_kagidi_migration.sql` | ✅ duruyor |
| **Görüntüden baloncuk ölçme** | ❌ **hiç yok** |

Yani eksik olan tek şey, fotoğraftan köşeleri bulup perspektifi
düzeltmek ve hesaplanan yerlerdeki doluluğu ölçmek.

### ⚠ OCR servisiyle KARIŞTIRILMAMALI

`kocluk-backend/ocr` **yazı okuyor** (CRAFT + PARSeq): sayfa numarası,
kitap sayfası, soru bloğu. Ağır model, ücretli Render planı gerekiyor.

Optik form okuma **işaret ölçüyor**: eşikleme + geometri. Model yok,
kütüphane yok, sunucu yok — telefondaki fotoğraf üzerinde tarayıcıda
dönüyor. **Yani bu iş ücretli plana bağlı değil** ve OCR'ın
beklemesi onu bloklamıyor.

### Önerilen sıra

1. **Önce dijital yol uçtan uca denensin.** F bölümünde "dijital testi
   bitirme + sunucu puanlaması uçtan uca denenmedi" yazıyor. Ertelemenin
   gerekçesi "dijital yeterli"ydi; dijitalin çalıştığı görülmeden
   optik yazmak, iki yarım yol demek. **Bu adım Melike'de.**
2. **Neden gerektiği bir cümleyle yazılsın.** Optiğin dijitalde
   olmayan karşılığı ne: kâğıt alışkanlığı mı, sınav gerçekliği mi,
   cihazsız öğrenci mi, kurs sınıfında toplu uygulama mı? Cevap
   kapsamı belirliyor — "kurs sınıfı" ise koç 30 kâğıdı arka arkaya
   okutacak demektir ve akış ona göre kurulur.
3. **Okuyucu, ölçülmüş bir örnek üzerinde.** Önce bir kâğıt basılıp
   elle işaretlenir, telefonla çekilir; köşe bulma ve doluluk eşiği
   O FOTOĞRAFLA ayarlanır. Dosyanın kendi notu bunu söylüyor:
   *"bu iş bir kez önkabul sınanmadan yazıldı"* — ikinci kez
   yapılmamalı.
4. **Kabul ölçütü baştan konsun.** Örn. 20 kâğıt, 40 soru: kaç
   baloncukta yanlış okuma kabul edilebilir? Sıfır olmayacak;
   eşiği baştan yazmak, sonradan "yeterli mi" tartışmasını önler.
   Kimlik şeridinde eşik ZATEN sıfır: sağlama tutmazsa kâğıt
   reddediliyor, tahmin edilmiyor.
5. **Belirsiz işaret ne olacak.** İki şık da doluysa, hiçbiri
   dolu değilse, silinti varsa — koça gösterilip elle mi
   düzeltilecek? Bu karar arayüzü belirliyor ve koddan önce
   verilmeli.

### Tahmin

1 ve 2 Melike'de. 3-5 bende: köşe bulma + perspektif + doluluk ölçümü
saf matematik ve `cevapKagidi.js` kalıbıyla Node'da sınanabilir —
iki üç günlük iş. Ama **4. maddedeki ölçüm olmadan "çalışıyor"
denemez**; kâğıdı basıp fotoğraflamak gerekiyor.

---

## C. Telif ve pilot

- **Yayınevi izni / işbirliği.** Şu an izin YOK; kitaplar
  `kapalı pilot` hak durumunda. Müfredattan kalkmak telif hakkını
  sona erdirmiyor — bu seçim riski azaltıyor, izinli yapmıyor.
  Gereken somut adım: bir izin mektubu.
- **Pro plan kararı.** Öğrenci pilotu başlayınca Supabase ücretsiz
  katmanın 7 günlük duraklatması kabul edilemez olacak. Pro'ya
  geçildiğinde `.github/workflows/canli-tut.yml` **silinmeli** —
  o dosya geçici bir yama ve kalıcı sanılmamalı.

---

## D. Notlanmış riskler — 31 Ekim 2026'da KAPATILDI

Dördü de ele alındı. Kayıt olarak duruyor; yeni bir iş değil.

- ✅ **`users` e-posta sızıntısı** (`9cb5413`). Satırlar değil
  SÜTUNLAR daraltıldı: `authenticated` artık `email` ve
  `talep_ogrenci_email` sütunlarını seçemiyor. Dizin `kisi_dizini`
  görünümünden maskeli adresle (`a***@gmail.com`) geliyor, maskeleme
  sunucuda. Gerçek adres yalnız admin'e, `yonetim_kullanicilari()`
  RPC'siyle. Satır daraltılmadı çünkü bağlantı kurmak dizin
  gerektiriyor — dizin işin gereği, e-postanın dizinde olması değil.
- ✅ **Eski kalıp politikalar** (`eski_kalip_politika_temizligi.sql`).
  Ölçüldü: görev atamış her koç–öğrenci çiftinin onaylı bağlantısı
  var, fazladan geçen kimse yok. Üç politika kaldırıldı; yetki artık
  yalnız `ogrencim_mi()`'den geliyor, yani bağlantı kalkınca erişim
  de kalkıyor.
- ✅ **Depo iki biçim** (`280f8ad`). Not yanlıştı: eski kalıntı değil,
  BÜYÜYEN bir ayrışmaydı — kova kapalı olmasına rağmen dört yer her
  yeni yüklemede public adres yazıyordu. Artık yol yazılıyor. Eski
  satırlara dokunulmadı ve **göç önerilmiyor**: okuma zaten iki
  biçimi de kabul ediyor, yarısı dönmüş bir göç dosyaları büsbütün
  erişilemez yapardı.
- ✅ **Sessiz hatalar** (`93f5cc7`). 180 çağrının 120'si zaten
  sarılıydı; 8 yer çıktı. Altısında hata tamamen düşüyordu, ikisi
  boş bırakılmış `storage.remove`'du. Davranış değil İZ sorunuydu:
  izin reddi ile "veri yok" ayırt edilemiyordu.

---

## E. Arayüz eksikleri — 31 Ekim 2026

- ✅ **Avatarlar koç ve veli panelinde** (`0251735`). Öğrenci simgesini
  seçiyor, kendi panelinde görüyordu; koçun listesinde baş harfler
  duruyordu. Veritabanı izni baştan vardı, eksik olan okumaydı.
  `useAvatarlar` kancası onlarca öğrencinin avatarını tek sorguda
  okuyor (kendi tercihi için kurulu `TercihContext` tek kullanıcıya
  bağlı, çoğaltılamaz).
- ✅ **ISBN'den kitap adı ve yayınevi** (`0251735`). Google Books;
  dışarı çıkan tek şey ISBN. Kendiliğinden değil düğmeyle, gelen ad
  doğrudan yazılmıyor önerilip onaylanıyor, bulunamamak hata değil
  (sınav kaynaklarının çoğu katalogda yok).
- ⛔ **iPhone'da barkod taraması — ÖLÇÜLDÜ, YAPILMIYOR.** Bu maddedeki
  "jsQR (~15 KB)" notu **yanlıştı**: jsQR QR okur, kitap barkodu ise
  EAN-13 — 1D çözücü gerekiyor (zxing sınıfı, birkaç yüz KB). Dinamik
  yüklemeyle maliyeti yalnız iPhone kullanıcısına yıkmak mümkün, ama
  kazanç kitap başına bir kez 13 hane yazmaktan kurtulmak; iOS
  Safari'nin kamera davranışı da ayrı bir iş. Yapılmadı; bunun yerine
  destek olmayan cihazda **sebebi yazan bir satır** eklendi — düğmeyi
  arayan koç cihazını suçlamasın.
- ⏸ **Google Meet otomatik bağlantısı** — şu an elle link alanı var.
  Calendar API + OAuth gerekiyor, yani Google Cloud'da proje ve onay
  akışı: **sizin tarafta** bir adım olmadan başlanamaz.

---

## E.2 Paket bölme — ✅ 5 Kasım 2026

**İlk açılışta inen JavaScript: ~280 KB → ~117 KB gzip (%58 azalma).**

Üç panel ve giriş ekranı ayrı parçalara alındı (`React.lazy`). Bir
kullanıcı zaten yalnız birini açıyor; üçü tek dosyadayken öğrenci koç
panelini de indiriyordu.

| | önce | sonra |
|---|---|---|
| giriş ekranı açılana kadar | ~280 KB | **117 KB** |
| öğrenci panelinin tamamı | ~280 KB | 117 + 131 KB (aşamalı) |

Önemli olan ilk sütun: "sayfa hiç açılmıyor" arızası orada yaşanıyordu.
Panel parçaları uygulama ekrana geldikten sonra iniyor.

**Tembel yükleme yeni bir kırılma noktası açtı** ve kapatıldı: parça
inemezse React çöküp beyaz ekran bırakıyordu. `ParcaSinir` hata sınırı
"Bu bölüm yüklenemedi / Tekrar dene" gösteriyor; yenileme değil, yalnız
durumu sıfırlayıp parçayı yeniden istiyor.

**Daha fazlası YAPILMADI, gerekçesiyle:** kalan en büyük parça (57 KB
gzip) hazır çalışma programlarının verisi. `atamaProgrami()` takvimi
çizerken onu eşzamanlı istiyor; ayırmak bu zinciri asenkrona çevirmeyi
gerektiriyor. Maliyeti, uygulama zaten ekrana geldikten sonraki bir
kazanç için fazla.

---

## F. Geri bildirim bekleyenler — hepsi sizin tarafta

Bunlar yazılacak kod değil: ya denenmesi ya içerik girilmesi gerekiyor.

- **Ödev öneri motoru DENENDİ (22 Ara 2026): çalışıyor ama önerileri
  zayıf.** Artık geri bildirim beklemiyor — **iş bende.** Eşikler
  (`YETERLI_SORU=10`, `ZAYIF_ESIGI=65`, `SAYFA_DILIMI=12`,
  `TEKRAR_BEKLEME_GUN=7`) ayarlanacak. Ama önce aşağıdaki
  "içindekiler verisi eksik" maddesine bakılmalı: motor 41 bölümün
  hepsi Fizik + Geometri olan bir veriyle öneri üretiyor, yani zayıf
  dönüşün sebebi eşikler değil VERİ olabilir. Eşikleri veri
  düzelmeden ayarlamak yanlış yere nişan almak olur.
- **İçindekiler verisi eksik.** 4 kaynaktan 2'sinin içindekileri boş;
  41 bölümün hepsi Fizik + Geometri'den, oysa öğrencilerin ölçülebilir
  zayıflığı **Matematik**'te. Bir matematik kitabı aktarılırsa motor
  belirgin biçimde işe yarar. Aktarılmış bölümlerde OCR kalıntısı da
  var (tuhaf aralıklar, geriye giden sayfa numaraları).
- **Dijital testi bitirme + sunucu puanlaması** uçtan uca denenmedi.
- **Okuma modülü ve envanterler** yazıldı ama uçtan uca denenmedi:
  kitap atama → öğrencide kapak ve günlük hedef; envanter doldurma →
  koçta değerlendirme → öğrencide görünmesi.
- ✅ **Kurum logosu çalışıyor** (22 Ara 2026).

---

## G. Tanımsız iki modül — ✅ İKİSİ DE YAPILDI (31 Ekim – 5 Kasım)

Öneri yazıldı, onaylandı, uygulandı. Ayrıntı `OKUMA_VE_ENVANTER.md`.

- **Kitap okuma modülü** — koç kapak + süre + öğrenci veriyor, sistem
  kalan günü sayıyor; öğrenci sayfa ilerlemesini bildiriyor. Koç
  "geride" uyarısı görüyor.
- **Gelişim envanterleri** — platformun hazır "Çalışma Alışkanlığı
  Envanteri" (13 soru / 6 boyut, puanlamayan, etiket yapıştırmayan) +
  koçun kendi envanterini **şablondan yapıştırarak** yüklemesi.
  Sonucu öğrenci ve koç görüyor; veli yalnız koçun değerlendirmesini.

Aşağıdaki özgün öneri metni, kapsamın neden böyle çizildiğini
anlatmak için duruyor.

### G.1 Kitap okuma modülü

Dört okunuşu vardı. Üçünü eliyorum, gerekçeleriyle:

- ~~Kitabın içeriğini uygulamada göstermek~~ — telif. Soru
  bankasında aldığımız riskin kat kat üstü ve bu sefer eser bütünüyle
  çoğaltılıyor. Yayınevi izni olsa bile ayrı bir ürün.
- ~~Genel "okuma süresi" sayacı~~ — çalışma planı bunu zaten yapıyor
  (blok türü "serbest"). İkinci bir sayaç aynı veriyi iki yere yazar.
- ~~Bağımsız kitap listesi~~ — tek başına bir liste, hiçbir kararı
  değiştirmiyor. Rozet dışında çıktısı yok.

**Öneri: "Okuma alışkanlığı" — koçluğun kendi verisine bağlı.**
Öğrenci okuduğu kitabı (ad + yazar + sayfa sayısı) ve ilerlemesini
giriyor; koç haftalık okuma hedefi veriyor (örn. 30 sayfa/gün) ve bu
hedef **çalışma planında bir blok** olarak görünüyor. Kazanç: paragraf
sorularındaki başarıyla okuma alışkanlığı yan yana konabiliyor —
Türkçe neti düşük olan öğrenciye "paragraf çalış" demek yerine
ölçülmüş bir alışkanlık verisi oluyor.

Veri: `okuma_kayitlari` (öğrenci, kitap adı, yazar, toplam sayfa,
okunan sayfa, başlangıç/bitiş). Mevcut plan ve rapor altyapısına
bağlanıyor, yeni bir ekran ağacı gerekmiyor.

**Kapsam dışı bıraktığım şey:** kitap önerisi/küratörlük. Yaş grubuna
kitap önermek editoryal bir iş ve yanlış öneri veliyi karşımıza alır.

### G.2 Kişisel gelişim katmanı

Değerlendirmede "kişisel gelişim" diye geçiyordu ama veri, izleyici ve
etkisi yazılmamıştı. Üçünü yazmadan bu madde plana giremez; öneri:

**Öneri: çalışma alışkanlığı anketi (H'deki karara bağlı).**
Psikolojik test yerine zaten bu kararlaştırılmıştı. 10–12 soruluk,
puanlanmayan, tanı koymayan bir anket: öğrenme biçimi tercihi,
kesintisiz çalışma süresi, günün hangi saatinde verimli, erteleme
eğilimi, çalışma ortamı.

- **Hangi veri:** yalnız öğrencinin kendi beyanı. Özel nitelikli veri
  (sağlık, ruh hâli) **yok** — KVKK'da o kategoriye hiç girmiyoruz.
- **Kime görünüyor:** öğrenciye ve koçuna. Veliye **özet bile
  gitmiyor**; öğrenci koçuna "sabah verimsizim" diyebilmeli ve bunun
  evde konuşulacağını düşünmemeli.
- **Neyi değiştiriyor:** tek bir şey — çalışma planı önerisinin blok
  süresi ve günün saati. 25 dakikada dağılan öğrenciye 90 dakikalık
  blok önermemek. Bu olmazsa anket sadece veri toplamış olur.

**Kapsam dışı:** puan, profil etiketi ("görsel öğrenen" gibi), koç
panelinde kişilik kartı. Etiket bir kez yapışıyor ve yanlış olduğunda
öğrenciyi takip ediyor.

---

## J. Müfredat sürümü — 3 Aralık 2026, ikisi de SONRAYA BIRAKILDI

Şema kuruldu (`mufredat_surumu_migration.sql`): `exam_topics` artık
`mufredat` ve `sinif` taşıyor, gömülü 315 konu **2027 müfredatı**
olarak etiketlendi. Etkin sürüm `src/lib/mufredat.js` içinde.

Yeni müfredatın araştırması bitti ve çıkan tema listeleri
`YENI_MUFREDAT.md`'de duruyor. **Konu listesi eklenmedi**, çünkü yeni
program konu değil tema veriyor: 82 geniş tema, TYT/AYT ayrımı yok,
Geometri ayrı ders değil. Tahminle liste yazmak konu analizini uydurma
başlıklar üzerine kurmak olurdu.

Kullanıcı 3 Aralık'ta ikisini de sonraya bıraktı:

- **Ortaokul (LGS) tema listeleri çıkarılmadı.** Ortaokul 5-8
  programları da Maarif Modeli'ne geçiyor ve aynı tema yapısını
  kullanıyor, yani aynı sonuç çıkacak. `exam_topics`'teki LGS konuları
  da 2027 olarak etiketli; sürümleme onları da kapsıyor.
- **2028 konu listesi üretilmedi.** Üç yol var: ÖSYM'nin 2028
  kılavuzunu beklemek (en doğru, tarih belli değil), yayınevi konu
  listelerini beklemek, ya da temaların altındaki öğrenme
  çıktılarından konu adlarını elle türetmek (editöryal iş, alan
  bilgisi gerektiriyor).

**Bu iki madde hatırlatılmadan açılmayacak.** Şema beklemeye hazır:
ikinci sürüm girdiğinde yalnız veri eklenecek, kod değişmeyecek.

---

## K. Yeni istekler — 19 Aralık 2026

(Melike'nin 18 Aralık'taki listesi ayrı: **L bölümü**.)

**19 Aralık 2026: dört maddenin de kararları verildi. K.1, K.3, K.4a
ve K.2 yapıldı; geriye oyunlaştırmanın görsel yarısı kaldı.**
Sıra — aşağıdaki sıra gerekçesiyle
birlikte yazılı.

**Sıra ve gerekçesi.** K.3 ile K.4'ün "günlük/haftalık hatırlatma"
parçası AYNI MEKANİZMA: ikisi de öğrenciye yapılmayan işi nazikçe
hatırlatıyor. Ayrı ayrı yapılsaydı iki ayrı dırdır sistemi olurdu,
o yüzden K.4c K.3'ün içine alındı.

1. ✅ K.1 — haftalık not
2. ✅ K.3 — hatırlatma (K.4c dahil)
3. ✅ K.4a — rozet koşulları tek kaynağa
4. ✅ K.2 — hedef görselleri (depo bakımıyla birlikte)
5. **K.4b** — çizilmiş rozet ve seviye seti
6. ✅ K.4d — canlı avatar

### K.1 Koçun haftalık notu — ✅ 19 Aralık 2026

Koç her hafta öğrenciye bir not yazıyor; not öğrencinin **Bugün**
sayfasında, haftanın sözünün üstünde duruyor. Velisi de okuyor.

Mesajlaşma bunu çözmüyordu: mesaj akışta aşağı kayar, haftalık not
hafta boyunca gözün takıldığı yerde sabit durmalı.

`haftalik_notlar` tablosu + RLS (`haftalik_not_migration.sql`).
Koç panelinde Planlama sayfasında, haftalık planların yanında —
plan ne çalışılacağını söylüyor, not bu hafta neye dikkat
edileceğini.

Verilen kararlar:

- **Veli görüyor.** Koç notu yazarken bunu biliyor: uyarı metin
  kutusunun ÜSTÜNDE duruyor, yazmaya başlamadan önce okunacağı
  yerde. Sonradan öğrenmek, yazılmış bir metni geri alamamak demek.
- **Hafta başına tek not, KOÇ BAŞINA.** Öğrencinin iki koçu
  olabiliyor (`ikinci_koc_migration.sql`); `(öğrenci, hafta)` tekil
  olsaydı ikinci koç birincinin notunu ezerdi. İkisi de yazarsa
  öğrenci iki not görüyor, her birinin altında kimin yazdığı.
- **Yalnız içinde bulunulan hafta gösteriliyor.** Koç bu hafta
  yazmadıysa şerit hiç çıkmıyor; geçen haftanın notunu bırakmak,
  koçun bu hafta bir şey söylediği izlenimi verirdi. Geçmiş tabloda
  duruyor — gösterilmesi ayrı bir iş.
- **Koçsuz öğrenci kendine not yazmıyor.** Not yoksa kart çıkmıyor.
  Kendi kendine "bu hafta şuna dikkat et" yazdırmak, planın
  kendisiyle aynı işi ikinci kez yapmak olurdu.

Bildirim öğrenciye ve velisine düşüyor; güncellemede yalnız metin
değiştiyse gidiyor (bir harf düzeltmesi ikinci bildirim atmasın).

### K.2 Öğrencinin hedef görselleri — ✅ 19 Aralık 2026

Öğrenci hedefini temsil eden görselleri **Profilim → Hedef Panom**'dan
ekliyor; Bugün sayfasında sınav hedefinin hemen altında **değişen bir
şerit** olarak çıkıyorlar. Biri hedefin sayısı (sıralama, puan), öteki
yüzü — rakam tek başına kimseyi sabah altıda kaldırmıyor.

Her açılışta **sıradaki** görsel geliyor, rastgele değil: rastgele
seçim aynı görseli üst üste verebiliyor ve "hep aynısı çıkıyor"
şikâyetine dönüşüyor.

**Üç ay kuralı çözüldü.** `araclar/depo_bakim.py` muaf listesine
`/hedef/` eklendi ve sınandı. Eklenmeseydi pano üç ay sonra
kendiliğinden boşalırdı — öğrenci silmemiş, koç kaldırmamış olurdu.

**Denetim.** Yüklenen her görsel koça **küçültülmüş hâliyle** bildirim
olarak düşüyor (256 piksellik ayrı bir dosya; zil listesinde 1600
piksellik görsel indirmek mobilde israf). Koç panelinde Öğrenciler
sayfasında bir denetim kartı var. Kaldırma yetkisi koç, kurum
yöneticisi ve admin'de.

**Kaldırma silme değil:** satır duruyor, kim/ne zaman/neden
damgalanıyor ve öğrenci kendi panosunda sebebi görüyor. Reşit olmayan
kullanıcıların içeriği üzerinde yapılan bir denetim işleminin izsiz
olması olmaz.

Sınırlar veritabanında da var, yalnız arayüzde değil: öğrenci başına
**8 görsel** (tetikleyici) ve yol kısıtı `{öğrenci}/hedef/%`. Depo
kotası 24 Kasım'da dolup proje bütün servisleriyle kısıtlanmıştı.

Depo politikası için yeni bir yükleme/okuma kuralı gerekmedi; eksik
tek rol kurum yöneticisiydi, onun için var olan politikaya
dokunmadan **ayrı ve dar** bir okuma politikası eklendi.

### K.3 Yapılmayan hedefler için geri bildirim — ✅ 19 Aralık 2026

Bildirim zili **pasifti**: yapılmayan görev kendiliğinden kimseyi
uyarmıyor, koç bakmadıkça fark edilmiyordu. Artık iki taraf da
görüyor, iki ayrı biçimde.

**Öğrenci: günde bir kez sakin bir hatırlatma.** Verilen ton kararına
göre: suçlama yok, sayı dökümü yok. Başlık "Hedefine giden yolda",
gövde öğrencinin KENDİ hedefine bağlanıyor — "TYT · 480 puan hedefin
için bekleyen 3 iş var". Hedef girilmemişse cümle sade kuruluyor,
uydurma hedef yazılmıyor.

**Koç: "Bu hafta geride kalanlar" kartı**, Özet sayfasında
sayıların hemen altında. Sayılar "ne kadar" diyor, bu kart "kimde"
diyor. Koçta pop-up YOK: koç panele zaten bakmak için giriyor,
önünü kesmenin anlamı yok.

Pop-up'ın tuzağına karşı üç kural:

1. Yalnız **son tarihi geçmiş** iş varsa çıkıyor. Bekleyen iş normal,
   gecikmiş iş bir sinyal. Bugün son tarihli olan gecikmiş sayılmıyor.
2. Günde en fazla bir kez.
3. "Sonra" denince o gün bir daha yok.

Damga pencere GERÇEKTEN göründüğünde yazılıyor, panel açılışında
değil: bugün hiç gecikmiş işi olmayan öğrencinin günü harcanmasın,
işi akşam gecikirse hatırlatma yine çıkabilsin.

**Tek gecikme tanımı** (`src/lib/hatirlatma.js`) iki tarafın da
kaynağı. İki ayrı tanım olsaydı koçun gördüğüyle öğrencinin gördüğü
ayrışır, konuşurken farklı sayı söylerlerdi. Dosyada React yok;
eşikler ve metin kararları sınanabilir yerde duruyor.

**Kapsam:** v1 yalnız GÖREVLERE bakıyor (`tasks.due_date`). Haftalık
plan bloklarının kaçırılanları henüz sayılmıyor — ayrı bir artırım,
plan verisi öğrenci panelinde ayrı bir yerden geliyor.

### K.4 Oyunlaştırmanın görsel zenginleşmesi ve canlı avatar

Elde olan: `badges` tablosu, `lib/badges.js` (gösterim bilgileri),
`lib/gamification.js` (puan tablosu), `SeviyeAvatar`, `Rozetler`
(kazanılmayanlar soluk gösteriliyor, yani hedef zaten görünüyor).

Dört parça, ayrı ayrı yapılabilir — birlikte yapılması şart değil:

1. ✅ **"Bu rozet için şunu tamamla." — 19 Aralık 2026.** Koşullar
   `rozetleri_guncelle` içinde elle yazılmış 22 IF satırıydı ve
   arayüz hiçbirini bilmiyordu. Artık `rozet_kurallari` tablosunda:
   hem rozeti veren mantık hem arayüz aynı satırdan okuyor
   (`rozet_ilerlemesi_migration.sql`). Eşik değiştirmek tek satır
   UPDATE; kod değişmiyor.

   Rozet kartında kilitli rozetlerin altında "3 görev daha" yazıyor
   ve liste **eşiğe yakınlığa** göre sıralı. Kartın üstünde bir
   "SIRADAKİ ROZET" satırı var; aynı satır, hatırlatma penceresi
   zaten açıldıysa onun içinde de çıkıyor — ama hatırlatmayı
   AÇTIRMIYOR. Rozet teşviki, günde bir kez önü kesilecek kadar
   acil değil.

   Sayılamayan beş rozet (net artışı, program bitirme, hafta
   tamamlama) tabloda yok: bunlar bir sayacın eşiği değil bir
   durumun gerçekleşmesi, "3 tane daha" cümlesi kurulamaz.
2. **Günlük/haftalık hatırlatma.** Uygulama içi bildirim zili bugün
   var ve bu iş için yeter. **Telefon bildirimi ayrı bir iştir**:
   TWA'da web push, izin akışı ve bir gönderim altyapısı gerekiyor.
   Hangisi olduğu baştan ayrılmalı, çünkü maliyetleri aynı değil.
3. **Rozet ve seviye görselleri — ÇİZİM DENENDİ, GERİ ALINDI.**
   27 rozet elle SVG olarak çizildi ve kullanıcı emojileri tercih
   etti: "eskiler daha gerçekçiydi". Emoji kaldı.

   Kayıt olarak duruyor ki aynı yol ikinci kez denenmesin: emoji'nin
   işletim sistemine göre değişmesi GERÇEK bir sorun ama kullanıcının
   şikâyet ettiği bir sorun değildi, ve çözümü çizimin maliyetine
   değmedi. Görsel zenginleşme istenirse yol emoji setini
   genişletmek — her rozete ayrı ve daha anlatıcı bir emoji.

   **Başarılarım ana sayfaya taşındı** (19 Aralık 2026): Gelişim
   sayfasındaydı, oraya ancak netlerine bakmaya giden öğrenci
   uğruyordu. Rozet en çok ihtiyaç duyulduğu anda görünmüyordu.
4. ✅ **Canlı avatar — 19 Aralık 2026.** Öğrencinin seçtiği varlık
   seviyesiyle büyüyor ve artık HER YERDE onun avatarı: kendi
   panelinde, koçun listesinde, veli panelinde. Daha önce iki ayrı
   şey vardı — kimlik simgesi (10 sabit emoji) ve seviye yaratığı;
   canlı avatar simgenin yerine geçti.

   **Solar ama geri döner** (kullanıcının kararı): bir hafta hareket
   yoksa varlık uykuya geçiyor — aynı aşama, solgun görünüm, "bir
   görev tamamla, uyansın" notu. **Seviye düşmüyor**; kazanılmış
   emek geri alınmıyor. Gerçek gerileme (Tamagotchi) reddedildi:
   18 yaş altı kullanıcıda ceza hissi bırakma sebebi olur.

   Tür sayısı 3'ten 7'ye çıktı — avatar artık her yerde görünen
   kimlik olduğu için üç seçenekte herkes birbirine benziyordu.
   Yeni türler de emoji; çizim üretmenin maliyeti seçenek sayısıyla
   çarpılırdı.

   **Bir kerelik seçim** `student_profiles.avatar_secildi_at`
   damgasıyla: localStorage yetmezdi, öğrenci başka cihazdan
   girince ekran yine çıkardı. Pencere panelin ÜSTÜNDE açılıyor —
   seçim yapılana kadar eski avatar yerinde, öğrenci onu kaybolmuş
   bulmuyor. "Sonra seçerim" damgayı atmıyor; zorunlu olsaydı
   acelesi olan rastgele birini seçerdi.

   Koç listesi için `ogrenci_avatarlari` toplu RPC'si: onlarca
   öğrenci için ayrı ayrı sormak onlarca tur demekti. XP formülü
   orada YENİDEN YAZILMIYOR, `ogrenci_puan` çağrılıyor — kopyalansa
   koç listesindeki seviyeyle öğrencinin kendi panelindeki seviye
   ayrışırdı.

---

## L. Melike'nin istek listesi — 18 Aralık 2026

Sıra Melike'nin verdiği sıra. **2 ile 5 aynı temele dayanıyor**
(öğrencinin sınıfı + hedef sınavı) ve birlikte ele alınmalı; **8 de
5'i besliyor** (formdaki hedef/sınıf/sınav bilgisi profil alanlarına
akıyor).

| # | iş | durum |
|---|---|---|
| 0 | **8. sınıf LGS yıllık programı** — 14 Eyl 2026 → 13 Haz 2027, 39 hafta, 664 satır; ara tatil ve yarıyıl tekrar haftaları, son 5 hafta deneme kampı. Üretici `araclar/lgs_yillik_program.py`, koddaki yedek `src/lib/lgsYillikProgram.js`, göç `lgs_yillik_program_migration.sql` | ✅ canlıda (18 Ara 2026, `kod = lgs_yillik`; 664 satır birebir doğrulandı). **Kod 20 Aralık'ta depoya alındı** — o güne kadar yalnız ana checkout'ta duruyordu |
| 1 | **Haftalık program çıktısı:** yapılan çalışmalar da yazdırılsın; yazdırırken başlangıç günü seçilebilsin | ✅ **22 Aralık 2026.** Çıktıya gün kutusu başına "YAPILAN ÇALIŞMA" bölümü eklendi (ders — konu · soru/doğru/yanlış · süre) ve başlığa haftalık toplam. Başlangıç günü artık seçilebiliyor (pazartesi sabitliği kalktı), seçim tarayıcıda saklanıyor. Göç gerekmedi, veri zaten `test_sessions`'da |
| 2 | **Programı seviyeye göre atama:** koç yalnızca öğrencinin sınıfına uygun program atayabilsin | ✅ **22 Aralık 2026** (`program_duzeyi_migration.sql`). `study_programs`'a `sinavlar` ve `siniflar` dizileri eklendi, 13 hazır program etiketlendi. **İki alan gerekli, çünkü sınıf daha dar:** 9. sınıf çizelgesinin sınavı da TYT+AYT, "yogun"unki de — ayrımı `siniflar` yapıyor. NULL = kısıtsız, koçun kendi programı geriye dönük gizlenmiyor. Atama penceresinde uygun olmayan gizleniyor, "tümünü göster" ile uyumsuzluk sebebi yazılı olarak geri geliyor; program kütüphanesinden sabit programla gelindiğinde süzülemiyor ama uyarı çıkıyor. Grup atamasında program HEPSİNE uygun olmalı. **Kayıtta sınıf artık zorunlu** (`kayitta_duzey_migration.sql`): koçsuz öğrencide düzeyi girecek kimse yoktu, profili boş kalınca süzme kendini kapatıyordu. Hedef sınav sınıftan ön doldurulmuş, değiştirilebilir. Üst veri istemci denetiminde olduğu için tetikleyici iki değeri de izinli listeye karşı doğruluyor. Sınıf başına görünürlük `araclar/duzey_sinamasi.mjs` ile sabitlendi (`node araclar/duzey_sinamasi.mjs`, 22 doğrulama) |
| 3 | **Kendine koçluk yapan öğrenci video yükleyebilsin** (kendi içeriği için) | ✅ **24 Aralık 2026.** **Göç gerekmedi** — veritabanı bunu baştan beri veriyordu: yazma ilkesi `sahip_id = auth.uid()` rol sormuyor ve kolonun varsayılanı `auth.uid()`. Görünürlük de hazırdı (`video_kaynagi_gorunur_mu`, PR #32): öğrenci kendi kaynağını ve platform kaynaklarını görüyor, başkasınınkini değil. Eksik olan yalnız arayüzdü. **Tek gerçek engel `teacher_id` idi:** koçsuz öğrencinin görev ekleme ilkesi `teacher_id IS NULL` şart koşuyor, bileşen ise oraya `userId` yazıyordu — kendi kendine atamada RLS reddederdi. "kendi" kipinde boş gidiyor. Yanında eski bir arıza da kapandı: platform kaynağında "Sil" ve "Yenile" düğmeleri RLS'e takılıp hata veriyordu, artık yalnız kendi kaynağında çıkıyor. ⚠ **İçe aktarma sunucudaki `YOUTUBE_API_KEY`'e bağlı;** tanımlı değilse öğrenci "İçe aktarma kapalı" görüyor ve yalnız platform kaynaklarını kullanabiliyor (elle video ekleme yolu arayüzde yok, tablo destekliyor) |
| 4 | **Konu takibi otomatik + manuel:** kitaptan çözüm girildikçe konu takipte kendiliğinden düşsün, elle de işaretlenebilsin | ✅ **24 Aralık 2026** (`konu_takibi_otomatik_migration.sql`). **Önce eksik bir bilgi vardı:** çizelgenin sütunları kitap ama `test_sessions` hangi kitaptan çözüldüğünü hiç tutmuyordu (görevlerde de yok). `banka_id` eklendi, öğrenci çözüm girerken seçiyor (isteğe bağlı). Tetikleyici `(ders, konu)` ikilisini etkin müfredatta çözümleyip kutucuğu işaretliyor; **belirsizse işaretlemiyor** — aynı ikili iki sınav türünde birden olabiliyor ("Türkçe · Sözcükte Anlam" hem LGS'de hem 7. Sınıf'ta), önce öğrencinin hedef sınavıyla daraltılıyor, yine tek kalmazsa bırakılıyor. Yanlış konuyu işaretlemek hiç işaretlememekten kötü. Kitap seçilmemişse hiçbir sütun işaretlenmiyor (ilk sütun "konu anlatımı" demek). `konu_takibi.kaynak` ile elle/otomatik ayrımı; elle konan işaret asla ezilmiyor, otomatik işaret çizelgede yeşil ve kaldırılırsa yeni çözümde geri geliyor. Yanında: kitap erişim kuralı üç yerde kopyalanmıştı, `src/lib/kaynakErisim.js` ile ortaklaştırıldı |
| 5 | **Öğrenci profilinde sınıf ve hedef sınav seçimi;** içerikler buna göre süzülsün | ✅ **22 Aralık 2026** (`ogrenci_duzeyi_migration.sql`). İki alan zaten vardı ve öğrenci dolduruyordu; eksik olan **koçun yazamaması** (profilde tek yazma ilkesi `auth.uid() = id` idi) ve **hiçbir yerde süzme olmaması**. Dar bir işlev eklendi (`ogrenci_duzeyi_yaz` — yalnız bu iki kolon; geniş bir UPDATE ilkesi veli telefonunu da koça açardı), koç panelinde düzey kutusu, ve `src/lib/ogrenciSinavi.js` ortak kuralı. Test kaydı formunda sınav türleri süzülüyor, "tüm sınavları göster" ile kapatılabiliyor. **Kapsam dışı:** `BlokFormu`, `ProgramDuzenleyici` ve hazır program listesi — ikisi de L.2'nin konusu, onunla birlikte süzülecek |
| 6 | **Kayıtta onay e-postası gelmiyor** | ✅ **22 Aralık 2026.** Kod hatası değildi: Supabase'de onay kapalıydı (`mailer_autoconfirm: true`). Resend üzerinden SMTP kuruldu (DKIM + SPF doğrulandı), Türkçe şablon yazıldı, onay açıldı ve uçtan uca denendi. Ayrıntı `EPOSTA_ONAYI.md` |
| 7 | **Android'de bildirim ekrana düşmüyor** (açılır bildirim yok) | ✅ **BİTTİ — 30 Aralık 2026'da canlıda uçtan uca doğrulandı** (`push_bildirim_migration.sql` + `supabase/functions/push-gonder/` + `src/lib/push.js`; ayrıntı `TELEFON_BILDIRIMI.md`). Arıza değildi, hiç kurulmamıştı: `sw.js`'te `push`/`notificationclick` işleyicisi, VAPID anahtarı ve abonelik tablosu yoktu; 52 yerdeki `bildirim_ekle` yalnız `notifications`'a yazıyordu. **EN ÖNEMLİ KARAR — satır başına değil dakikada bir:** canlı veri ölçüldü, tek bir öğrenciye tek bir dakikada **79 `gorev` bildirimi** yazılmış (koç haftalık programı atayınca her görev bir satır). Satır başına push o telefonu 79 kez titretirdi ve kullanıcı bildirimleri kalıcı olarak kapatırdı. Damgasız satırlar (`notifications.push_at IS NULL`) dakikada bir toplanıp kullanıcı başına TEK özette gönderiliyor ("79 yeni görev"). Bedeli ~1 dakika gecikme; bu uygulamada saniyesi önemli bildirim yok. **Ayrı kuyruk tablosu yok** — tek bir `push_at` kolonu yetiyor, ikinci tablo aynı bilgiyi iki yerde tutmak olurdu. **Geçmiş 2.027 satır damgalanıyor**, yoksa ilk turda herkese aylar öncesi giderdi. Gönderilemeyen yeniden DENENMİYOR (asıl kayıt zil; başarısızı geri açmak sonsuz tur demek). **Ortak cihaz açığı kapatıldı:** `endpoint` tarayıcı kurulumuna ait, kullanıcıya değil — aynı telefondan A'dan sonra B girerse tarayıcı aynı endpoint'i veriyor ve düz `insert` ile A'nın bildirimleri B'nin telefonuna düşerdi; yazma yolu `push_abonelik_yaz` işlevine alındı, önce eski satırı siliyor. iOS'ta kurulu değilken izin kutusu yerine ana ekrana ekleme yönlendirmesi açılıyor (`AnaEkranaEkle` `zorla` kipi), Android/TWA'da hiç çıkmıyor. <br><br>⚠ **ÖNCEKİ RAPOR YANLIŞTI: `.aab` GEREKMİYOR.** Burada "push için paket yeniden üretilmeli" yazıyordu. 29 Aralık'ta paketin içine bakıldı (`MEKAPP.apk` → `AndroidManifest.xml`): `POST_NOTIFICATIONS`, `co.mekapp.twa.DelegationService` ve `NotificationPermissionRequestActivity` **zaten var** — PWABuilder bildirim yetkilendirmesiyle üretmiş. Paket ad/simge/ekran yönü için yenilenecek ama push onu beklemiyor. <br><br>**KURULUM TAMAM.** VAPID çifti, üç Edge Function sırrı, Vercel değişkeni, göçün iki çalıştırması ve iki Vault sırrı yapıldı. Doğrulama: `{"bildirim":7,"kullanici":2,"gonderilen":2,"silinen":0,"basarisiz":0}` — kuyruk sıfırlandı, iPhone/Safari ve Windows/Chrome cihazlarına düştü.<br><br>⚠ **İKİ TUZAK, İKİSİ DE KODDANDI** (PR #79; kurulum doğru yapılmıştı). **(a)** Kapı gelen jetonu `SUPABASE_SERVICE_ROLE_KEY` ile **birebir dizgi** karşılaştırıyordu ve her tur 401 döndü — Vault'taki anahtar geçerli bir `service_role` JWT'siydi ama Supabase'in işleve enjekte ettiği değerle aynı dizgi değildi (yeni anahtar düzenine geçiş). Artık jetonun `role` iddiası doğrulanıyor; imzayı `verify_jwt` zaten doğruluyor. **(b)** VAPID açık anahtarı dolgulu (`=` ile biten) yapıştırılmıştı; `setVapidDetails` istisna fırlattı ve dışarıya düz "Internal Server Error" düştü. Anahtar artık normalleştiriliyor, geçersizse sebep yanıtta yazıyor. **Dersi:** kurulumda yanlış yapılabilecek her şey için hata mesajı NE olduğunu söylemeli — "yetkisiz" ve "Internal Server Error" doğru ama işe yaramaz yanıtlardı ve bir akşam yediler. Ayrıntı `TELEFON_BILDIRIMI.md` |
| 9 | **Öğretmen kaydı tek adımda onaylansın** — öğretmen olarak kaydolan kişinin hesabı öğrenci açılıyor, `talep_rol`a "teacher" yazılıyordu ama `hesap_onayla` rolü değiştirmiyordu; yönetici ikinci bir adımda rolü çevirmek zorundaydı. ✅ **22 Aralık 2026** (`ogretmen_onayi_migration.sql`). Yanında bir açık da kapandı: `talep_rol` kayıt üst verisinden gelen HER metni alıyordu (`role: "admin"` yazan biri yönetim ekranında "admin istedi" olarak görünüyordu); artık yalnız `teacher` kabul ediliyor | ✅ |
| 13 | **YZ KOÇ — kendine koçluğun yapay zekâ ile kurulması** (24 Aralık 2026 fikri). Öğrenciden ne istediğini ve nasıl bir çalışma düzeni istediğini sohbetle al, ona bir YZ koç ata, istediği sistem ve sınav içeriğine göre plan ve çalışma ataması yapsın.<br><br>**ELDE OLAN:** Asistan yazılmış (`app/asistan.py` + `Asistan.jsx`) — sunucu öğrencinin haftalık istatistiklerini, açık görevlerini ve denemelerini toplayıp modele veriyor, yönergeyi SUNUCU seçiyor. Ama **salt okunur**. Yazma makinesi de hazır: `programiPlanaAktar`, `programGorevSatirlari`, `videolariYay`, ve koçsuz öğrencinin kendi görevini yazabilmesi (`kocsuz_mu`). L.2'den sonra programların sınıf/sınav etiketi de var.<br><br>**MİMARİ KARAR — YZ PLANI YAZMAMALI, SEÇMELİ.** Bütün konu takibi ve analizi `exam_topics`'teki BİREBİR metinlere dayanıyor. YZ "Türev ve Uygulamaları" yazarsa müfredatta "Türev" olduğu için o satır hiçbir analize girmez ve kimse fark etmez. (J bölümünde yeni müfredat konu listesini tahminle yazmayı reddetme sebebinin aynısı.) YZ'nin çıktısı kısıtlı bir seçim olmalı: hangi hazır program, başlangıç, kaç hafta, haftada kaç gün, zaman dilimi, hangi haftalar, derslere ağırlık. Yazmayı mevcut makine yapar. Hazır program uymuyorsa YZ konulardan derleyebilir — ama kendisine VERİLEN geçerli konu listesinden seçerek, ve sunucu listede olmayanı reddederek. **Onay ekranı şart:** öğrenci planı görmeden yazılmamalı.<br><br>**ÖNKOŞULLAR (ikisi de sizde):** (a) `ANTHROPIC_API_KEY` Render'a eklenmedi, `/asistan/durum` hâlâ 404, asistan canlıda HİÇ çalışmadı — bu fikir onun üstüne kurulacak. (b) İçindekiler verisi: ödev öneri motoru "çalışıyor ama iyi dönüş vermiyor", sebebi büyük olasılıkla eşikler değil VERİ (41 bölümün hepsi Fizik + Geometri, oysa ölçülen zayıflık Matematik'te). Aynı veriden beslenen bir YZ KOÇ aynı zayıf planı üretir, sadece daha kendinden emin bir dille.<br><br>**HUKUKİ:** 18 yaş altı kullanıcıdan serbest metin alan ve çalışma tavsiyesi veren bir YZ, verilmiş içerik derecelendirmesi ve veri güvenliği beyanlarını değiştirebilir — yayına çıkmadan önce yeniden bakılmalı (beyan sizde). Ekranda "koç" denen şeyin yapay zekâ olduğu açıkça yazmalı; mağaza metni açısından da.<br><br>**SIRA:** 1) anahtar + canlı deneme (sizde) · 2) içindekiler verisi (sizde) · 3) tanıma sohbeti → tercihler tablosu · 4) YZ önerir, öğrenci onaylar, mevcut makine yazar · 5) gerekirse konulardan derleme. 3-4 bende, birkaç günlük iş; 1 ve 2 olmadan yapılırsa çalıştığı hiç görülemez | bekliyor — önkoşulları sizde |
| 14 | **Tanıma formundaki "son 3 deneme" tablosu deneme kayıtlarına aktarılsın** | ✅ **25 Aralık 2026.** Göç gerekmedi: `exam_results`'a hem öğrenci (kendi satırı) hem koç (`ogrencim_mi`) yazabiliyor. **`subject_nets` BİLEREK boş bırakılıyor** ve bu canlı veriyle doğrulandı: formun sütunları OTURUM neti (Türkçe · Sosyal · Mat. · Fen), `subject_nets` ise DERS adı tutuyor ve TYT'nin dersleri Türkçe/Matematik/Geometri/Fizik/Kimya/Biyoloji/Tarih/Coğrafya/Felsefe/Din — yani **"Sosyal" diye bir ders yok**, o bir oturum ve altında dört ders var. "Sosyal: 15"i bu dörde bölmenin yolu yok; uydurma anahtar yazmak konu analizini ve ödev öneri motorunu sessizce yanlış beslerdi. Oturum netleri ve sıralama `notes`a yazılıyor, kaybolmuyor. Önizleme zorunlu (aktarım geri alınamıyor, kayıtlar analize ve veli raporuna giriyor), ad+tarih ikilisiyle çift kayıt eleniyor, ders netinin neden aktarılmadığı ekranda yazıyor. 32 node doğrulaması |
| 11 | **Eski kayıtların düzeyi boş** — 24 Aralık'tan önce kaydolanların sınıfı girilmemiş olabiliyor | ✅ **25 Aralık 2026.** Göç gerekmedi: yazma yolu `ogrenci_duzeyi_yaz` (L.5) zaten öğrencinin kendisine de açık. Öğrenci panelinde bir kez soran kapı (`DuzeyKapisi.jsx`). **Kilitlemiyor:** kayıt formunda sınıf zorunlu çünkü orada kullanıcı zaten form dolduruyor; burada uygulamayı kullanmakta olan birinin önünü kesiyoruz ve sınav döneminde paneline girmeye çalışan öğrenciyi kilitlemek çözdüğünden büyük bir sorun olurdu. "Şimdi değil" YALNIZ o oturumu susturuyor, kalıcı damga yok — soru uygulama yeniden açıldığında geri geliyor (avatar seçimindeki kalıbın aynısı). Düzey kapısı açıkken avatar seçimi bekliyor, yoksa üst üste iki pencere olurdu. **Canlıda ölçüldü (25 Ara):** 10 öğrencinin 8'inin sınıfı ve hedef sınavı dolu, **2'sinin profil satırı hiç yok** — kapı tam o ikisi için |
| 12 | **KPSS/DGS adayına hazır program yok** — düzey süzmesi doğru çalışıyor ama o iki sınav için kütüphanede hiç program bulunmadığından liste boş çıkıyor (arayüz "Bu düzeye uygun hazır program yok" diyor). Arıza değil, içerik eksiği; bir KPSS ya da DGS çizelgesi eklenince kendiliğinden düzelir | içerik — sizde |
| 10 | **~~`test_sessions` ilkesi çok geniş~~ — YANLIŞ RAPOR, açık yok** | ❌ **25 Aralık 2026'da canlıdan doğrulandı.** 22 Aralık'ta "herhangi bir öğretmen bütün öğrencilerin test kayıtlarını okuyabiliyor" demiştim; **doğru değildi.** `test_sessions_migration.sql` (14 Ağustos) içindeki geniş ilkeyi güncel sanmıştım, oysa aynı gün `teacher_students_migration.sql` onu düşürüp dar olanı koymuş, 31 Ekim'de `cekirdek_tablolar_migration.sql` dar hâli yeniden yazmıştı. Canlıdaki tek öğretmen SELECT ilkesi: `ogrencim_mi(student_id)`. **Ders:** bir ilkenin bugünkü hâli tek bir `*.sql` dosyasından okunamaz — depoda 60+ göç var ve sonrakiler öncekilerin ilkelerini düşürüyor. Supabase MCP ile `pg_policies`'e sormak birkaç saniye. Aynı gün iki tarama daha yapıldı: rolü sorup sahipliği sormayan başka ilke yok (`soru_bankalari`'ndaki `role IN ('teacher','admin')` dalı dış kapının `AND`'i altında, yani genişletmiyor — gereksiz ama açık değil); koşulsuz okuyan iki tablo var (`ogretmen_profilleri`, `rozet_kurallari`) ve ikisi de bilerek açık |
| 8 | **Öğrenci Tanıma ve İhtiyaç Analizi Formu MEKAPP'e** — kaynak `formlar/Ogrenci_Tanima_Formu.pdf` | ✅ **24 Aralık 2026** (`tanima_formu_migration.sql`). 96 alan, üç bölüm. Alan tanımı **veri olarak** `src/lib/tanimaFormu.js`'de, tek çizici `TanimaFormu.jsx` üçünü de basıyor — 96 alanı elle JSX yazmak üç bölümün birbirinden ayrı düşmesi demekti. **Bölüm satıra yazıldı**, çünkü RLS satır düzeyinde çalışıyor: üçü tek satırda olsaydı C'yi öğrenciden gizlemenin yolu yalnızca "istemci o kolonu seçmesin" olurdu. A → öğrenci + koç (veli göremez, formun kendi kuralı); B → veli + koç (öğrenci göremez, B3 veliden zayıf yönleri istiyor); C → yalnız koç. **Özel nitelikli veri ayrı tabloda** (`tanima_ozel_nitelikli`): ayrı açık rıza gerekiyor ve erişimi daha dar — **yöneticiye bile kapalı**, ki bu aynı satırda bir kolon olarak yapılamazdı. Rıza kutusu işaretlenmeden metin kutusu açılmıyor, veritabanı da `CHECK (acik_riza OR metin IS NULL)` ile kapatıyor; rıza geri alınırsa metin siliniyor. A1'deki kimlik/okul/sınıf alanları SORULMUYOR, profilden okunuyor — formu profilin kopyası yapmak birbirini tutmayan iki ad soyad demekti (L.5'in "profil alanlarını besliyor" maddesinin karşılığı bu) |

**Sıra önerisi:** 6 ve 7 arızalar, ucuz ve kullanıcıyı doğrudan
etkiliyor — önce onlar. Sonra 5 → 2 → 8 zinciri (ikisi de 5'in
alanlarını bekliyor). 1, 3 ve 4 bağımsız, araya girebilir.

---

## M. Yeni istekler — 27 Aralık 2026

| # | iş | durum |
|---|---|---|
| 1 | **Koçlar sistemdeki bütün öğrencileri görüyor ve hepsine bağlantı isteği atabiliyor** | ✅ **27 Aralık 2026** (PR #70, #71). Melike fark etti, doğrulandı — üç ayrı açık, aynı kökten. **(a)** `users` SELECT ilkesi `auth.role() = 'authenticated'` idi: oturum açan HERKES her satırı okuyabiliyordu ve tabloda `email` düz metin duruyor. Koç/öğrenci/veli ayrımı yoktu. **(b)** `kisi_dizini` e-postayı maskeliyor ama `security_invoker` olmadan tanımlanmış, yani postgres yetkisiyle çalışıp RLS'i baştan atlıyordu — tabloyu sıkılaştırmak tek başına hiçbir şey kapatmazdı. **(c)** `teacher_students` ekleme ilkesi koçun kendini `teacher_id` yazmasını yeterli sayıyordu; herhangi bir `student_id` için satır açılabiliyordu. **Çözüm: yön tersine.** Öğrenci dizini kalkıyor, `koc_dizini` (e-postasız vitrin) kalıyor; teklifi öğrenci açıyor; koç tarafı öğrencinin verdiği **bağlantı koduyla** bağlanıyor (`baglanti_kodlari`, `kod_ile_baglan`). Kod rızanın değil dizinin yerine geçiyor — bağ yine beklemede açılıyor. Göç üçe bölündü: `baglanti_yonu_1_hazirlik.sql` (ekler), `baglanti_yonu_1b_bekleyen_adlar.sql` (beklemedeki isteğin adı), `baglanti_yonu_2_kapatma.sql` (**arayüz yayına girdikten SONRA**). Aynı türden dördüncü sızıntı — `VeliBaglantilari` sistemdeki bütün velileri listeliyordu — veritabanı tarafından kendiliğinden kapanıyor |
| 2 | **Envanter: PDF yükleme ve üzerine yazabilme** | ✅ **27 Aralık 2026** (`envanter_pdf_kova.sql` + `envanter_pdf_atama_migration.sql`). Envanter artık iki türden biri: soru tabanlı (`tanim.sorular`, puanlanıyor) ya da PDF tabanlı (`pdf_yolu`, puanlanmıyor). Bir kısıt ikisinden birini zorunlu kılıyor. **PDF `homework` kovasına KONMADI** — `araclar/depo_bakim.py` o kovayı süpürüyor ve envanter formu bir teslim değil, koçun yıllarca kullandığı araç; oraya konsa 90 gün sonra envanterin kendisi silinirdi. Ayrı `envanter` kovası, PDF dışına kapalı. Okuma izni ayrı kural değil: doğrudan `koc_envanterleri`'ne bakıyor, yani paylaşım değişince dosya izni kendiliğinden takip ediyor. Sayfalar `pdfjs` ile görüntüye çevrilip mevcut `SayfaKaralama` tuvaline veriliyor (tuvale salt okunur kipi eklendi — koç incelerken öğrencinin cevabını değiştirmemeli). Çizgiler oranlı tutuluyor, telefonda yazılan koçun ekranında aynı yere düşüyor. **PDF'te puanlama yok:** uygulama kâğıttaki ölçeği bilmiyor, bilmediği şeyi ortalamaya çevirmek uydurma sayı üretmek olurdu |
| 3 | **Koç envanteri öğrenciye atayabilsin** | ✅ **27 Aralık 2026** (`envanter_atamalari`). **Atama öneri, kapı değil:** atanan envanter öğrencinin listesinde başa geçiyor, çerçevesi ve "koçun atadı" rozetiyle işaretli duruyor, bildirim gidiyor — ama diğerleri doldurulabilir kalıyor. "Yalnız atanan görünsün" seçilmedi: koç atamayı unuttuğunda öğrencinin hiçbir envanter görememesi, bugün doldurulabilen şeylerin kaybolması demekti. (öğrenci × envanter) tek satır; tekrar atama yeni kayıt değil tazeleme, bildirim de yenileniyor. Son tarih ve not isteğe bağlı |

| 4 | **Yerleşim: Bağlantılar Sosyal'e, Haftalık Not ana sayfaya, ad rozeti profile** | ✅ **27 Aralık 2026** (PR #73). "İletişim" sayfası **"Sosyal"** oldu — artık yalnız mesaj değil bağlantıları da taşıyor. Öğrenci tarafında "Koçlarım" sekmesi "Koçlarım ve Program" bölümünün içinde kayboluyordu, kendi modülü oldu. Üst bardaki ad rozeti profil sayfasını açıyor: adres parçasını elle yazmak işe yaramazdı (`useSayfa` yalnız `popstate` dinliyor), panel sayfa geçişini `moduller.js`'teki deftere yazıyor |
| 5 | **Kitap içeriği PDF olarak yüklenebilsin, üstüne yazılabilsin, öğrenci indiremesin** | ✅ **27 Aralık 2026** (`kitap_pdf_kova.sql` + `kitap_pdf_migration.sql`). PDF, sayfa fotoğrafı akışının **yerine değil yanına**: yüklü 15 banka ve cevap anahtarları olduğu gibi çalışıyor. Yükleyen koç da olabilir öğrenci de — banka ilkesi zaten `sahip_id = auth.uid()` diyordu, yeni yetki açılmadı. Ayrı `kitap` kovası (50 MB, PDF dışına kapalı): `homework`'e konsa `depo_bakim.py` 90 günde silerdi. Karalamalar `kitap_karalamalari`'nda, anahtar (öğrenci × banka × sayfa) — `oturum_karalamalari`'na yazmak test OTURUMU gerektiriyor, kitap üstünde çalışmak oturumsuz bir iş. Koç **okuyor ama yazmıyor** (ilke `ALL` değil `SELECT`): öğrencinin defteri. Sayfalar istendiğinde çiziliyor, hepsi birden değil — 300 sayfalık PDF telefonu kilitlerdi. ⚠ **İNDİRME TAM OLARAK ENGELLENEMİYOR:** ham PDF hiçbir yerde bağlantı olarak verilmiyor ve indirme düğmesi yok, ama sayfa tarayıcıda çizildiğine göre içerik cihaza iniyor. Ekran görüntüsü her zaman mümkün. Kopyalama zahmetli, imkânsız değil |
| 6 | **Marka MKüp, tablette yatay dönme** | ✅ **29 Aralık 2026**. Ad `MEKAPP` → **MKüp** ("m üssü küp"), simge ultramarin zeminde beyaz "m" + kırmızı küp (`MKup_ikon_seti`). Değişenler: `public/` web ikonları, manifest adı, sekme başlığı, giriş/KVKK/tanıtım ekranları, üst bar, haftalık program çıktısı, veli raporu, gizlilik metni, mağaza metinleri. Yazılı logo artık metin değil **eğriye çevrilmiş SVG** — "mküp"teki ü'nün noktaları iki kırmızı küp, düz yazıyla taklit edilemiyordu. Simge gömülü SVG olarak kalıyor (açılış ekranında ağ isteği olmasın). **Paket adı `co.mekapp.twa` DEĞİŞMİYOR** — ilk yüklemeden sonra sabit, ama kullanıcı görmüyor. Yatay dönme: tek engel manifestteki `"orientation": "portrait"` idi, `"any"` oldu; tarayıcıda ve iOS'ta hemen geçerli, **Android kabuğunda `.aab` yeniden üretilince** |

## H. Bilerek ertelenenler — gerekçeler hâlâ geçerli

Bunlar "yapılacak iş" değil, **verilmiş kararlar**. Üçünün gerekçesi
hukuki ya da kapsamsal; değişmedikçe açılmamalı. Dördüncüsü (anket)
G.2'de öneri olarak duruyor — onay verirseniz H'den çıkıp plana girer.

- **Sosyal mecra.** Kullanıcıların çoğu 18 yaş altı; moderasyon,
  raporlama, içerik denetimi ve veli onayı altyapısı kurulmadan
  açılmamalı.
- **Psikolojik testler → çalışma alışkanlığı anketi.** Test uygulama
  ve yorumlama yetkisi lisanslı uzmanlarda, veriler KVKK'da özel
  nitelikli. Anket aynı faydayı verir, riski taşımaz.
- **Tam tema / karanlık mod.** Kodda 144 elle yazılmış hex var.
- **`src/fen-tekrar-programi.jsx`** — 752 satır, hiçbir yerden
  import edilmiyor; sonra entegre edilecek. **Dokunulmayacak.**

---

## I. Depo ve saklama süresi — 24 Kasım 2026

**Ne oldu.** Ücretsiz plan depo kotası aşıldı (1476 MB / 539 dosya) ve
proje bütün servisleriyle kısıtlandı — REST, Storage, Auth hepsi 402
döndü. Dosyaların tamamı 5 Kasım öncesinde, yükleme öncesi küçültme
eklenmeden yüklenmiş telefon fotoğraflarıydı (ortalama 2,8 MB).

Ölçülüp kaydedilen iki şey:

- **SQL ile depo dosyası silmenin yolu yok.** `storage.protect_delete()`
  tetikleyicisi doğrudan `DELETE FROM storage.objects`'i engelliyor
  (42501). Kayıt: `depo_sql_silme_sondasi.sql`. Bir daha denenmesin.
- **Pro'ya geçmek tek başına yetmiyor**; harcama sınırı (spend cap) da
  kaldırılmadan servisler dönmüyor.

**Yapılan.** `araclar/depo_bakim.py`: sahipsizleri siliyor, büyük
fotoğrafları aynı yola geri yazarak küçültüyor (1600 px / JPEG 0.8,
istemci tarafıyla aynı), `--eski-sil GUN` ile saklama süresini
uyguluyor. 1476 MB → **127,9 MB** (ücretsiz 1 GB sınırının sekizde
biri): 26 sahipsiz dosya silindi, 496 fotoğraf küçültüldü, süresi
dolan 6 dosya silindi.

Saklama süresi **1 Aralık 2026'da gizlilik metnine de yazıldı**;
artık yapılan işlemle yazılı taahhüt örtüşüyor.

| iş | durum | kimde |
|---|---|---|
| **Ücretsiz plana dönüş** | panel işlemi; küçültme bitmeden yapılmamalı | sizde |
| **Saklama süresinin kendiliğinden işlemesi** | betik var, düzenli çalıştıran yok; Vercel cron **sizin kararınızla ertelendi** | bende |

### I.1 Vercel Cron — saklama süresi (karar verildi, yazılmadı)

Betik elle çalıştırılıyor; ayda bir yeter ama birinin hatırlaması
gerekiyor. Kalıcı çözüm: `vercel.json`'a günlük bir cron ve aynı işi
yapan bir sunucu rotası.

Betikten taşınacak mantık (hepsi `araclar/depo_bakim.py` içinde
çalışır hâlde):

- 90 günden eski **ödev/test/plan/mesaj** fotoğrafları silinir.
- **Kayıt silinmez**, yalnız fotoğraf; sonra `dosyalar[]` ve
  `file_url` bağlantıları temizlenir. Bağlantı kalsaydı arayüz olmayan
  bir fotoğrafı göstermeye çalışırdı.
- **Sıra:** önce dosya, sonra bağlantı. Tersi olsa bağlantı giderdi ve
  dosya diskte bulunamaz hâlde kalırdı.
- **İçerik dosyalarına dokunulmaz:** `sorular/`, `kitaplar/`,
  `kurum/`, profil fotoğrafları. Bunlar kanıt değil içerik.

Çözülmesi gereken üç nokta:

1. ✅ **Yedek — 25 Aralık 2026'da çözüldü (elle çalıştırma için).**
   Arşiv artık tanımlı bir yere düşüyor:
   `<kök>/saklama/<YYYY-AA-GG>/<yol>`, yanında `KUNYE.json` (hangi
   dosya, kaç bayt, depodaki tarihi, hangi eşikle silindi). Kök
   sırası: `--yedek` > `.env`'deki `DEPO_YEDEK` > `./depo_yedek`;
   çalışma klasörüne göreli varsayılan, betik başka bir dizinden
   çağrılınca yedeği beklenmedik yere düşürüyordu. Küçültme yedeğiyle
   KARIŞMIYOR: o `<kök>/<yol>` altında ve geçici, arşiv ise kalıcı ve
   tek kopya. Yedek diske yazıldığı boyutla DOĞRULANIYOR; kısa yazma
   sessizce geçerse dosya silinir ve arşiv bozuk kalırdı.
   **Sunucudaki disksizlik hâlâ geçerli:** bu çözüm elle çalıştırmayı
   güvenli yapıyor, Vercel cron'u mümkün kılmıyor (aşağıya bakın).
2. **Yetki.** Rota servis anahtarıyla çalışır; `CRON_SECRET` ile
   korunmalı, yoksa herkes çağırabilir.
3. **Süre sınırı.** Vercel işlevi 10 sn (ücretsiz) sonra kesiliyor;
   iş öbekler hâlinde, kaldığı yerden devam edecek şekilde yazılmalı.

**✅ Karar verildi (25 Ara 2026): arşiv 90 gün tutulup siliniyor.**
Melike'nin gerekçesi: silme şart, yoksa disk çabuk doluyor; ama
yanlış silmeye karşı bir kopya dursun.

- Dosya depodan siliniyor → arşiv `<kök>/saklama/<tarih>/` altına
  yazılıyor → **90 gün sonra arşiv klasörü de siliniyor**
  (`--arsiv-gun`, varsayılan 90; `0` = hiç silme).
- Arşiv **buluta gitmiyor**: yeni bir veri işleyen eklemek, gizlilik
  metninin 7. bölümünü ve yurt dışı aktarım beyanını değiştirmek
  demekti. Reşit olmayan öğrencilerin ödev fotoğrafları için bu
  bilerek seçilmedi.
- **Gizlilik metni güncellendi** (`public/gizlilik.html`, 9. bölüm):
  "silinen fotoğrafların bir kopyası en çok 3 ay daha yedekte tutulur
  ve sonra o da silinir; yedek yalnızca bizim erişimimizdedir." Süresiz
  kopya tutmak "3 ay sonra silinir" cümlesini yanlışlardı.
- Arşiv silme **en sonda** çalışıyor: bu çalışmada yeni arşivlenen
  dosyalar depodan kaldırılmadan önce silinmemeli.
- Tarih adı taşımayan klasöre dokunulmuyor (elle konmuş olabilir).
- **Mesaj ekleri kalıcı olarak takılıyordu (25 Ara'da yaşandı).**
  `mesaj_metnini_koru` tetikleyicisi gönderilmiş mesajın eklerini
  kilitliyor — haklı, yoksa alıcı karşı tarafın ekini silebilirdi. Ama
  saklama temizliği de ona takıldı: 282 dosya depodan silindi, 2 mesaj
  kaydının bağlantısı temizlenemedi ve betik "tekrar çalıştırın"
  diyordu, oysa kilit kalıcı. `mesaj_saklama_temizligi_migration.sql`
  dar bir kapı açtı: oturum ayarı + **yalnız çıkarma** kuralı (ekleme
  ve değiştirme hâlâ yasak), yalnız servis anahtarı çağırabiliyor.
- **İlk hâli yetmedi: `mesaj_bos_olamaz` kısıtı (26 Ara).** Göç `23514`
  ile düştü. Kısıt metin boşsa en az bir ek istiyor; takılan iki mesaj
  **yalnız fotoğraftan ibaret** (canlıda böyle 3 mesaj var), yani ekini
  tamamen kaldırmak kaydı boşaltırdı. Kaydı silmek de seçenek değil —
  saklama kuralının tamamı "kayıt kalır, yalnız fotoğraf gider" üzerine
  kurulu. Çözüm **mezar taşı**: kaldırılan her ek için adı duran,
  adresi olmayan bir iz. Kısıt sağlanıyor, kayıt ayakta kalıyor ve
  arayüz bozuk görsel yerine "📎 ad · saklama süresi doldu" yazıyor
  (`suresiDolanEkler`, `Mesajlar.jsx`). Tetikleyici mezar taşına izin
  veriyor ama `url` taşıyan yeni ögeye vermiyor, yani gerçek bir ek
  eklemek hâlâ imkânsız.
- **Üçüncü düşüş: bayrak kapsamı (26 Ara).** `SINAMA e` patladı.
  `set_config(..., true)` **işlem** kapsamı demek, işlev kapsamı değil;
  göç tek işlemde çalıştığı için bayrak işlevden sonra da duruyordu.
  Canlıda ölçüldü: aynı işlemde duruyor, **yeni işlemde boş** — yani
  PostgREST üzerinden (her istek ayrı işlem) istekler arasına
  sızmıyordu, tasarım güvenliydi, yanlış olan sınamaydı. Yine de
  aynı işlem içinde asılı kalması keskin bir kenar: işlev artık
  bayrağı **kendisi kapatıyor** ve sınama "arkasında bayrak bırakmıyor"
  ile "kapandıktan sonra kilit yine çalışıyor"u ölçüyor.
- **Dördüncü düşüş: sınama kendi ön koşulunu bozuyordu (26 Ara).**
  `SINAMA e2` "kilit açık kalmış" dedi; oysa adım `dosyalar`'a `[]`
  yazmaya çalışıyordu ve önceki adım onu zaten `[]` yapmıştı. Aynı
  değeri yazınca `IS DISTINCT FROM` false kalıyor, tetikleyicinin
  dosyalar dalı **hiç çalışmıyor** ve güncelleme sessizce geçiyor.
  **Kural eklendi:** "reddedilmeli" diyen her adım önce gerçekten bir
  değişiklik denediğini doğruluyor. Üç adımda (a, d, e2) ön koşul
  denetimi var; biri bozulursa sınama "kilit açılmış" diye yanlış
  alarm vermek yerine "ön koşul yok" diyor.
- **Rapor modu arşiv hedefini de yazıyor** (25 Ara, bir az kalsındı):
  `DEPO_YEDEK` betiğin okuduğu `.env`'de değilse arşiv çalışma
  klasörüne düşüyor ve kullanıcı onu aradığı yerde bulamıyor. Betik
  `C:\Users\asus\kocluk-backend\.env` okuyor — platform deposunun
  `.env`'i DEĞİL. Hedef ve kaynağı (`--yedek` / `DEPO_YEDEK` /
  varsayılan) artık `--uygula`'dan önce basılıyor.

**Cron hâlâ yazılmadı** ve sunucudaki disksizlik sürüyor: arşiv yerel
diske yazıldığı için bu akış ELLE çalıştırmaya bağlı. Aylık bir
hatırlatma yeterli.

---

## Süreç kuralı (14 Ekim'de öğrenildi)

Optik form yolu önkabul sınanmadan yazıldı: üç migration ve birkaç
bileşen arka arkaya çıktı, sonra yolun kendisi değişti.

**Bundan sonra her yeni akışta önce akışın tamamı yazılıp onaylanacak,
veri modeli sonra.**

Ve ölçüm ilkesi: *her değişiklik gerçek veriyle ölçülür, ölçülmeyen
iyileştirme iyileştirme sayılmaz.* Fotoğraftan okuma işinde bu düzen
89/147'den 110/147'ye çıkardı ve iki kez "iyi fikir" sanılan
değişikliği eledi.
