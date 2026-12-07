# Sürüm 2 Planı — mağaza öncesi

1 Aralık 2026'da çıkarıldı, **2 Aralık 2026'da dört karara göre
güncellendi**. Kaynak: kullanıcının altı maddesi, `ÜSTAD — Yeni Özellik
Değerlendirmesi.md` (14 Ekim) ve kodun bugünkü hâli.

Bu belge **ne yapılacağını değil, her maddenin neyi gerektirdiğini**
yazıyor. Tahmin yok: her iddia ya koddan ya ölçümden geliyor.

---

## Verilen kararlar (2 Aralık)

| | karar |
|---|---|
| Hazır programlar | **altı ayrı tek derslik program** |
| Koçsuz öğrencide ödev kontrolü | **sistem kendi yapacak** |
| Video ödevleri | **genel "video kaynağı" modeli** |
| Mağaza | **aralık sonu** |

---

## Takvim — en acil bulgu burada

Mağaza tarihi, özellik listesinden **bağımsız**. Ama hazır sanılan bir
dosya hazır değil ve takvimi asıl sıkıştıran şey o.

### Elimizdeki `.aab` eski — yeniden üretilmeli

`BEKLEYEN_ISLER.md` "dosya hazır, yüklenmedi" diyor. Dosyayı açıp
içine baktım (`USTAD - Google Play package/ustad.aab`, **9 Eylül 2026**):

| | paketin içindeki | olması gereken |
|---|---|---|
| Uygulama adı | **USTAD** | MEKAPP |
| Simge | **yeşil K** | yeşil M |
| Paket adı | `app.vercel.kocluk_platformu.twa` | **karar verildi: `co.mekapp.twa`** |
| Açılış adresi | `kocluk-platformu.vercel.app` | **karar verildi: `mekapp.co`** |

Yani bu paket yüklenirse telefonda **USTAD** adıyla ve **K** simgesiyle
kurulur — 1 Aralık'ta yaptığımız marka işinin hiçbiri görünmez. Paket
yeniden üretilmeli.

**Paket adı tek yönlü kapı.** `app.vercel.kocluk_platformu.twa` ilk
yüklemeden sonra **asla değişmez**; değiştirmek yeni bir mağaza kaydı
açmak, kurulumları ve yorumları sıfırlamak demek. Kullanıcıya görünen
bir ad değil (yalnızca mağaza adresinde ve ayarlarda geçer), ama içinde
"kocluk_platformu" yazıyor. Henüz kimse kurmadığı için **şu an
değiştirmek bedava, sonra bedeli yeni kayıt.** Önerim `app.vercel.mekapp.twa`.

> **7 Aralık: `co.mekapp.twa` seçildi.** Yukarıdaki öneri site hâlâ
> `kocluk-platformu.vercel.app`'teyken yazılmıştı; `mekapp.co` alınınca
> `app.vercel.*` sahip olunmayan bir alanı işaret eder oldu. Açılış
> adresi de `mekapp.co` (www'suz) ve Vercel'deki yönlendirme bunun için
> ters çevrildi. Ayrıntı: `PLAY_STORE.md`.

### 12 testçi / 14 gün geri sayımı

Yeni kişisel geliştirici hesapları için Google'ın kuralı: **en az 12
testçi, 14 gün boyunca kesintisiz** kapalı testte kalmalı; ancak ondan
sonra üretim erişimi başvurusu yapılabiliyor. Araya giren çıkış, 14
günü sıfırlıyor. Başvurunun incelenmesi de ayrıca gün alıyor.

31 Aralık'tan geriye sayınca:

| ne zaman | ne |
|---|---|
| ~22 Aralık | üretim erişimi başvurusu (14 gün dolmuş olmalı) |
| **~8 Aralık** | **kapalı testin başlaması gereken son gün** |
| bugün → 8 Aralık | `.aab` yeniden üretimi, yükleme, 12 testçinin toplanması, parmak izi |

Yani darboğaz özellikler değil, **önümüzdeki altı gün**. Şu an 9
kullanıcı var, 12 testçi gerekiyor.

### İyi haber: özellikler mağaza tarihini bloke etmiyor

Uygulama bir **TWA** — `.aab` yalnızca ince bir Android kabuğu, içerik
canlı olarak Vercel'den geliyor. Testçiler kapalı testte dolaşırken biz
Vercel'e yayın yapmaya devam edebiliyoruz ve gördükleri şey anında
güncelleniyor. **Yeni bir `.aab` yalnızca kabuk değişirse gerekiyor**
(ad, simge, paket adı, açılış adresi).

Sonuç: "önce altı madde, sonra mağaza" diye bir zorunluluk yok. Kabuk
bu hafta yüklenir, 14 günlük saat işlemeye başlar, özellikler aralık
boyunca ve 31 Aralık'tan sonra da sürerek yayınlanır.

**Tek disiplin:** yarım iş üretime çıkmasın. Testçiler üretimdeki
içeriği görüyor, dolayısıyla her madde tamamlandığında yayınlanmalı.
Dal önizlemeleri (Vercel preview) bunun için zaten çalışıyor.

---

## Özet ve önerilen sıra

| # | iş | büyüklük | neye bağlı |
|---|---|---|---|
| 0 | Karalamanın sunucuya kaydedilmesi | küçük | — |
| 4 | Modül kaydı + gezinme | orta | — |
| 5 | Modüllerin yeri değiştirilebilsin | küçük | 4 |
| 2 | Hazır çalışma programları | orta | — |
| 3 | Video ödevleri | orta | 2 ile aynı aile |
| 1 | Üç paket | **büyük** | 4, 2, 3 — **kuruldu, 7 Aralık** |

Sıra keyfî değil: **4 numara diğer ikisinin zeminini kuruyor.** Modüller
adreslenebilir birer birim hâline gelmeden ne yerleri değiştirilebilir
(5) ne de pakete göre gizlenebilir (1). Önce 4 yapılmazsa aynı iş üç
kez yazılır.

1 numara tek başına diğer beşinin toplamından büyük ve 31 Aralık'a
yetişmesi beklenmemeli. Mağaza tarihinden bağımsız olduğu için bu bir
sorun değil — kabuk çıkar, paketler ocakta gelir.

---

## 0. Karalamanın sunucuya kaydedilmesi

Karar verilmişti, yazılmadı. Mağaza engellerinden bende kalan **tek**
madde. Ayrıntı `BEKLEYEN_ISLER.md` A bölümünde.

---

## 1. Üç paket

**Durum (7 Aralık): kuruldu.** `kocsuz_ogrenci_migration.sql` +
öğrenci ekranı. Aşağıdaki çözümleme olduğu gibi duruyor; verilen
kararlar ve plandan sapan iki nokta burada.

| soru | karar |
|---|---|
| Görev nereden geliyor | hazır program **ve** öğrencinin kendi yazdığı |
| Veli bağlanabiliyor mu | evet |
| Paket sonradan değişiyor mu | kendiliğinden: saklanmıyor, türetiliyor |

**Paket saklanmıyor.** Ayrı bir alan açılsaydı iki doğruluk kaynağı
olurdu: `users.paket` "bireysel" derken `teacher_students`'ta onaylı
bir bağ durabilirdi ve hangisinin doğru olduğu belirsiz kalırdı.
Ölçüt veride zaten var — onaylı koç bağı yok → kendi kendine koçluk.
Bağ onaylandığı an paket değişiyor; göç ya da elle düzeltme yok.
`kocsuz_mu(uuid)` bu ölçütün tek yeri.

**Kurum satırı da açılmadı** (aşağıda önerilmişti). Koda bakınca
gereksiz: `ayni_kurumda_mi()` zaten `sahip.kurum_id IS NOT NULL`
koşulu taşıyor, yani `kurum_id` boş olan öğrenci bugün de yalıtılmış —
yalnızca gömülü içeriği ve kendi yazdığını görüyor. Boş bir kurum
satırı her kayıtta bir satır daha üretir, karşılığında bir şey vermez.

**Kilidin yeri plandan farklı çıktı.** Aşağıda yalnız
`gorev_onayi_koru()` yazılı; kodu okuyunca dört ayrı yer çıktı:

| yer | neydi |
|---|---|
| `tasks` politikaları | öğrencinin tabloda hiç yazma yetkisi yoktu |
| `video_gorevi_koru()` | koçsuz öğrenciyi de reddediyordu |
| `calisma_planlari/bloklari` | plan açmak `ogrencim_mi` istiyordu |
| `calisma_plani_olustur()` | SECURITY DEFINER, kendi yetki denetimi |

Son satır önemli: politika eklemek yetmiyordu, RPC öğrenciyi geri
döndürüyor ve plan hiç açılmıyordu.

**Sistem onayı dar tutuldu.** Damga yalnız nesnel bir kayıt üzerine
vuruluyor: video işareti ya da göreve bağlı (sunucunun puanladığı)
test. Konu çalışması ve süre beyanı damgasız kapanıyor ve ekranda
"Kendim işaretledim" yazıyor — "doğrulandı" demek sahte bir kesinlik
kurardı. Aşağıdaki tabloda geçen "hedefi tutuyor mu" ölçütü
kullanılmadı: `tasks`'ta hedef alanı yok, uydurmak ölçüm değil
varsayım olurdu.

**Veli için hiçbir şey yazılmadı, gerek de yoktu.** Kayıt akışı zaten
çalışıyor: veli çocuğunun e-postasıyla kaydoluyor, yöneticinin onayı
bağı kuruyor (`hesap_onayla` → `veli_bagi_kur`, `admin_mi()` dalı koç
aramıyor). Öğrencinin KENDİ velisini bağlaması eklenmedi: öğrenciye
bütün veli hesaplarının listesini açmak demekti.

**Yapılmayan:** modülleri pakete göre gizleme. `modulleriSuz`'un
`paket` ölçütü duruyor ama hiçbir modül kullanmıyor — çünkü gizlenmesi
gereken bir modül çıkmadı. Mesajlar bölümü gizleniyor, ama ölçütü
paket değil "konuşacak kimse var mı": koçu olmayan ama velisi olan
öğrencide mesajlaşma işe yarıyor.

---

**İstenen.** Üç kullanım: (1) öğrencinin kendi kendine koçluğu,
(2) tek koçun kendi öğrencileriyle kullanımı, (3) kurumlar.

### Bunlar üç uygulama değil, üç paket

Üç ayrı uygulama demek üç mağaza kaydı, üç inceleme, üç `.aab`, üç
gizlilik metni ve üç kez bakım demek. Yukarıdaki takvim buna tek
başına cevap: **tek bir `.aab` için bile altı günümüz var.**

Asıl sebep yine de teknik değil: **veri ortak kalmalı.** Bugün kendi
kendine çalışan öğrenci yarın bir koça bağlanabiliyor. Ayrı
uygulamalarda o öğrencinin geçmişi, denemeleri ve planı taşınmaz.

### Model zaten üçte ikisi hazır

`kurumlar` tablosu bugün **kiracı sınırı** olarak çalışıyor:
`users.kurum_id` içerik paylaşımını, marka ve logoyu belirliyor,
`kurumlar.tur` ise `bireysel` / `okul` ayrımını tutuyor. Yani (2) ve
(3) modelde var.

Eksik olan tek şey **yalnız çalışan öğrenci**. Önerim yeni bir eksen
açmamak: `kurumlar.tur`'a üçüncü bir değer eklemek ve öğrenciye de
sahibi kendisi olan bir kurum açmak. Böylece izolasyon, marka ve
paylaşım kuralları olduğu gibi çalışmaya devam ediyor.

### Asıl iş kayıt ekranı değil

Zor kısım şurada: **uygulamanın neredeyse tamamı bir koç olduğunu
varsayıyor.** Görevi koç atıyor, planı koç onaylıyor, ödevi koç
kontrol ediyor, mesajın öbür ucunda koç var. Koçsuz öğrencide bu
döngülerin hepsi boşa düşüyor.

O boşluğu dolduracak olan şey 2 ve 3 numaralı maddeler: hazır program
ve video ödevleri. Yani **1 numara 2 ve 3 olmadan anlamlı değil**;
listede sona konmasının sebebi de bu.

### Ödev kontrolünü sistem yapacak — veritabanı buna bugün izin vermiyor

Karar verildi, ama uygulanacak yer kilitli ve bu kilit **bilerek**
kondu. `gorev_onayi_migration.sql`'deki durum:

- `tasks.ogretmen_onayi` ∈ {`onaylandi`, `iade_edildi`}, yanında
  `onaylayan_id`, `onay_notu`, `onay_tarihi`.
- `gorev_onayi_koru()` tetikleyicisi bu dört kolona **yalnızca
  öğrencinin koçunun** yazmasına izin veriyor.
- Gerekçesi göçün kendi başlığında yazıyor: *"korunmasaydı öğrenci
  kendi görevine `onaylandi` yazıp koçun doğrulamasını kendi
  uydururdu."*

Yani "sistem onaylasın" istemciden yazılarak yapılamaz — ya tetikleyici
reddeder ya da tetikleyici gevşetilip **öğrencinin kendini onaylaması
deliği yeniden açılır.** Doğru yol, onayı sunucuya almak:

- `SECURITY DEFINER` bir `gorev_sistem_onayi()` fonksiyonu ölçütü
  kendisi değerlendirip damgayı vursun; tetikleyici bu fonksiyonun
  işlem-yerel bayrağını tanısın, istemciyi tanımasın.
- **Kaynak ayrı tutulmalı:** `onay_kaynagi` ∈ {`koc`, `sistem`}.
  Ayrılmazsa `onaylayan_id` boş bir satır raporda "koç kontrol etti"
  diye okunur — gerçek olmayan bir şey söylemiş oluruz.

**Ölçüt ne?** Görev türüne göre nesnel bir sinyal gerekiyor:

| görev türü | sistemin bakacağı şey |
|---|---|
| soru çözümü | girilen doğru/yanlış/boş toplamı hedefi tutuyor mu |
| deneme / dijital test | zaten sunucu puanlıyor, otomatik |
| video ödevi | "izledim" işareti (bkz. 3 — abartmıyoruz) |
| konu çalışması | süre kaydı ya da öğrencinin beyanı |

Son satır dürüstlük gerektiriyor: beyana dayanan bir damga
"yapıldı" demez, "öğrenci yaptığını söyledi" der. Ekranda da öyle
yazmalı. Sahte kesinlik kurmayalım.

### Çözülmesi gereken sorular

- Yalnız çalışan öğrenci görevi kendine mi atıyor, program mı atıyor?
- Veli, koçsuz öğrenciye bağlanabiliyor mu?
- Paket sonradan değişebiliyor mu — öğrenci bir koça bağlanınca?

---

## 2. Hazır çalışma programları — altı ayrı tek derslik

**Durum (3 Aralık): kuruldu.** `araclar/program_ice_aktar.py` altı
Markdown dosyasını okuyup `hazir_programlar_migration.sql` üretiyor.
Üretilmiş dosya; kaynak değişince betik yeniden çalıştırılır.

| | |
|---|---|
| Program | 6, her biri 28 hafta |
| Konu maddesi | 262, hepsi birer kez |
| Müfredata bağlı | 230 satır / 139 ayrı kazanım (%96) |
| Soru çözümü günü | 298 |

**Günler.** Dosyaların dördü de "rotasyon: Pzt–Çar–Cum" yazıyor; olduğu
gibi alınsaydı dört fen dersi aynı üç güne binerdi. Ders sayısı
dosyadan, günler platform kararı: Fizik+Biyoloji Pzt/Çar/Cum,
Kimya+Geometri Sal/Per/Cmt. Dört ders × 3 gün = 12 ders-günü, altı güne
bölününce **günde tam 2 fen dersi** çıkıyor ve her derse haftada üç gün
düşüyor. Dosyaların rotasyon tablosu okunmuyor: o tablo her derse ayda
~3 gün veriyor ve dosyanın kendi "haftada ~3 gün" başlığıyla çelişiyor.

**Boş çalışma günü yok.** Bir blokta ("Hafta 1–2") 2–3 konu, 6 çalışma
günü var. Konular blok boyunca eşit aralıkla yerleşiyor; kalan günlere
dosyanın kendi günlük soru hedefi (`20–25 soru/ders günü`) geliyor.
Uydurma değil, dosyanın "Günlük Hedefler" tablosundan.

**`konu` yalnız gerçek kazanım.** Bu alan göreve `topic` olarak geçiyor
ve konu analizi buradan birleşiyor. Soru çözümü günlerinde, "genel
tekrar" adımlarında ve müfredatta karşılığı olmayan 9 maddede boş
kalıyor; öğrencinin gördüğü metin `baslik`ten geliyor. Madde metnini
`konu`ya yazmak konu analizine müfredatta olmayan satırlar sokardı.

**Müfredatta olmayan 9 konu** — biyoteknoloji, evrim, konikler (2),
vektörler (2), karmaşık sayılar, matrisler, analitik geometri
(Matematik altında). Bilerek bağlanmadı; müfredat sürümlemesiyle
birlikte eklenecek.

Aşağısı özelliğin öncesinde yazılmış çözümleme:


**Kaynak.** `Documents/.../koçluk platformu/` altındaki altı dosya:
Fizik, Kimya, Biyoloji, Matematik, Geometri, Türkçe & Edebiyat.
Toplam 891 satır, **altısı da aynı yapıda**: ders → TYT/AYT → "Hafta
N–M | tarih aralığı" → konu maddeleri. Tek bir dönüştürücü altısını
da okur.

**Karar:** altı program ayrı ayrı duracak, birleştirilmeyecek. Koç
(ya da koçsuz öğrenci) hangisini isterse onu atar. Dosyalar zaten tek
derslik olduğu için bu, dosya başına bir program demek — rotasyon
tablosundan birleşik program türetme işi **tamamen düşüyor.** İşin en
belirsiz parçası böylece listeden çıktı.

### Yeri hazır, yeni tablo gerekmiyor

`study_programs` tablosu tam bu iş için yazılmış:

- `icerik` JSONB — `{weeks:[{week, title, days:[...]}]}`
- `hazir BOOLEAN` — sistemle gelen, silinemeyen program
- Atama anında içerik `program_atamalari.program_icerik`'e
  **kopyalanıyor**, yani program sonradan düzenlenince devam eden
  öğrencinin planı bozulmuyor.

İş, altı dosyayı bu tabloya çeviren bir içe aktarıcıdan ibaret.

### İki karar kaldı

**Tarihler kalkmalı.** Dosyalar "14 Ekim 2026 – 30 Nisan 2027" diyor.
Sabit tarih yazılırsa program gelecek yıl çöpe gider. `icerik` zaten
hafta numarasıyla çalışıyor (`week: N`); atama tarihi çapa olsun,
mutlak tarihler atılsın.

**Konular müfredata bağlanmalı.** Konu adları `konular` tablosundaki
kazanımlarla eşleşmezse program yalnızca bir metin listesi olur:
ilerleme işlenmez, konu analizine girmez. Eşleştirme işin asıl
maliyeti; dosyalardaki başlıklar müfredatla büyük ölçüde örtüşüyor
ama birebir değil.

---

## 3. Video ödevleri — genel "video kaynağı" modeli

**Karar:** tek oynatma listesi koda gömülmeyecek. Model genel kurulacak:
oynatma listesi adresi verilir, içe aktarılır, videolar ödevlenebilir
hâle gelir. Fizik kampı bu modelin **ilk kaydı** olur, tek kaydı değil.

Bu karar doğru olanı seçiyor ama işi büyütüyor: içe aktarıcı, kaynak
yönetimi ekranı ve konu eşleştirmesinin kanal kalıbından bağımsız
çalışması gerekiyor. Tek listeyi gömmek bir günlük işti; bu değil.

**İlk kaynak ölçüldü** (1 Aralık, tarayıcıdan):

| | |
|---|---|
| Oynatma listesi | 45 Günde TYT Fizik 2027 Tarz Kampım |
| Kanal | Altuğ Güneş FİZİK |
| Video | **122** |
| Süre | 8–40 dakika arası |
| Güncelleme | 1 Temmuz 2026 |

Başlıklar `N) ... | Konu | Alt Konu` kalıbında ve her konunun sonunda
bir "Sınav Tarzı ve Özgün Tarz Soru Çözümü" videosu var. Kalıp bu
kanalda düzenli, ama **genel modelde kalıba güvenilemez** — eşleştirme
elle düzeltilebilir olmalı.

### Telif — izinsiz girilecek bir alan değil

Videolar başkasının içeriği. YouTube'un kendi oynatıcısıyla gömmek
izinlidir ve içerik sahibinin kazandığı yol budur; **indirmek, kendi
sunucumuzda tutmak ya da reklamı atlatmak değildir.** Bu, listede
zaten duran yayınevi izni maddesiyle aynı kategoride.

Kanal sahibi videoyu silebilir. Bu yüzden ödevde YouTube kimliği
saklanmalı ve "video kaldırılmış" hâli ekranda ele alınmalı — yoksa
ödev sessizce boş açılır. Genel modelde bu daha da önemli: kaynak
sayısı arttıkça kaybolan video sayısı da artar.

### Çocuk güvenliği

Gömülü oynatıcı reklam ve ilgili video önerir. İki karar:

- `youtube-nocookie.com` üzerinden gömmek,
- YouTube uygulamasına **çıkmamak** — öğrenci uygulama içinde kalsın.

Dışarı atan bir bağlantı, öğrenciyi denetlenmeyen bir akışa bırakır.
14 Ekim değerlendirmesinde "sosyal mecra" maddesini erteleten mağaza
politikası burada da geçerli.

### İzleme takibi — abartmayalım

IFrame API ilerleme bildirebiliyor ama atlanabilir. Dürüst kurgu:
öğrenci "izledim" işaretler, ölçme işini konunun soru bankası ya da
kampın kendi "soru çözümü" videosu yapar. 1 numaradaki sistem
onayı da bu sinyale bu sınırla güvenmeli.

---

## 4. Açılır sayfa yapısı

**Bugünkü durum.** `StudentDashboard` 1448 satır, `TeacherDashboard`
1297 satır. `PanelDuzen` geniş ekranda iki sütun açıyor, `Bolum`
kartları sekmelere topluyor. Hepsi **tek rota**: `react-router` bağımlı
değil. (`vercel.json` zaten bütün adresleri `index.html`'e yönlendiriyor,
yani yönlendirici eklendiği an çalışır.)

### Akordiyon tek başına yetmez

Bölümleri katlamak ekranı kısaltır ama altındaki sorunu çözmez: tek
dev bileşen, tek kaydırma, geri tuşu yok, paylaşılabilir adres yok.
Uygulamayı uygulama gibi yapan şey gezinme: dört–beş üst sayfa ve
telefonda alt şerit.

**Durum (2 Aralık): öğrenci panelinde kuruldu.** `src/lib/moduller.js`
kaydı tutuyor, `useSayfa` adres parçasıyla geçmişe yazıyor (Android
geri tuşu artık uygulamadan çıkmıyor, önceki sayfaya dönüyor),
`SayfaGezinme` geniş ekranda üstte / telefonda alt şeritte çiziyor.
İki panel de beş sayfa, sonuncusu her ikisinde profil:

| | sayfalar |
|---|---|
| Öğrenci | Bugün / Çalışma / Gelişim / İletişim / **Profil** |
| Koç | Öğrenciler / Planlama / Ölçme / İletişim / **Profil** |

Profilin iki panelde de son sayfa olması bilinçli. Öğrencide profil
hero'daki avatar düğmesinin açtığı bir modaldı; koçta sayfa olunca aynı
şey iki panelde iki ayrı yerde aranır hâle geliyordu. Modal ayrıca uzun
düzenleme formu için dar bir yerdi. Hesap silme de profilin içinde —
Apple ve Google bunu uygulama içinden yapılabilir olmaya zorluyor, yani
erişilebilir bir yerde durması şart. Hero'daki avatar düğmesi kaldı ama
artık modal açmıyor, profil sayfasına götürüyor.

Veli paneli (454 satır) tek sayfa kaldı: bölünmesini gerektirecek
kadar uzun değil.

### Önerilen zemin: modül kaydı

Her bölüm tek bir dosyada tanımlansın:

```
{ id, başlık, bileşen, hangi rollerde, hangi pakette }
```

Bu tek liste üç maddeyi birden besliyor:

- **4** modülleri sayfalara dağıtır,
- **5** sıralamayı aynı listeden okur,
- **1** paket alanına göre süzer.

Kayıt kurulmazsa aynı iş üç kez yazılır.

**TWA notu.** Geri tuşu burada ayrıca önemli: mağazadan kurulan sürümde
Android'in geri tuşu uygulamadan çıkmak yerine sayfalar arasında
gezinmeli. Tek rotada geri tuşu uygulamayı kapatıyor.

---

## 5. Modüllerin yeri değiştirilebilsin

**Durum (3 Aralık): kuruldu.** `modul_sirasi` sütunu
`kullanici_tercihleri`ne eklendi (göç: `modul_sirasi_migration.sql`),
şeritteki "⇅ Sırala" düğmesi modülleri katlayıp yukarı/aşağı
düğmeleriyle taşımaya açıyor, sıra her taşımada kaydediliyor.

Sürükleme YAPILMADI, bilerek: sayfa başına en fazla dört modül var ve
bu uzunlukta düğme sürüklemeden hızlı, klavyeyle de çalışıyor. Dokunmatikte
sürükleme sayfa kaydırmasıyla çakıştığı için ayrıca iki ayrı yol yazmak
gerekirdi. Listeler uzarsa yeniden değerlendirilir.

Modül sütun ya da sayfa DEĞİŞTİRMİYOR, yalnız sırası değişiyor. Telefonda
sayfanın bütün modülleri tek liste olduğu için bu bir kısıt değil; geniş
ekranda sütun başına ayrı liste çıkıyor.

Aşağısı özelliğin öncesinde yazılmış çözümleme:

En küçük madde, çünkü iki parçası da hazır:

- **Sürükleme** — `@dnd-kit/core` zaten bağımlı (`CalismaPlani.jsx`
  kullanıyor), yeni kütüphane yok.
- **Kullanıcı başına tercih** — `TercihContext` + `kullanici_tercihleri`
  bunu yapıyor ve zor kısmı (önce cihazdan oku, sunucu son sözü
  söylesin) renk sıçraması düzeltilirken çözülmüş. Modül sırası aynı
  yola girer.

**Telefon uyarısı.** Dokunmatikte sürükleme kaydırmayla çakışıyor.
Açık bir "Düzenle" kipi ve yukarı/aşağı düğmeleri gerekiyor; sürükleme
masaüstünde kalsın.

4 numaraya bağlı: sıralanacak şeyin önce adı olmalı.

---

## Sırada ne var

**Sizde, 8 Aralık'a kadar:**

1. `.aab`'nin MEKAPP adı ve M simgesiyle yeniden üretilmesi
   (paket adı kararı önce verilmeli — tek yönlü kapı).
2. Kapalı test kanalına yükleme, 12 testçinin toplanması (şu an 9).
3. Play App Signing parmak izinin `assetlinks.json`'a **ikinci** kayıt
   olarak eklenmesi — atlanırsa uygulama adres çubuğuyla açılır.

**Bende, aynı hafta:** karalamanın sunucuya kaydedilmesi.

**Sonra:** 4 → 5 → 2 → 3 → 1, her biri tamamlandıkça yayına.
