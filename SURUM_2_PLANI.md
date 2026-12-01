# Sürüm 2 Planı — mağaza öncesi

1 Aralık 2026'da çıkarıldı. Kaynak: kullanıcının altı maddesi,
`ÜSTAD — Yeni Özellik Değerlendirmesi.md` (14 Ekim) ve kodun bugünkü
hâli. Hepsi mağazaya çıkmadan önce yapılacak diye kararlaştırıldı.

Bu belge **ne yapılacağını değil, her maddenin neyi gerektirdiğini**
yazıyor. Tahmin yok: her iddia ya koddan ya ölçümden geliyor.

---

## Özet ve önerilen sıra

| # | iş | büyüklük | neye bağlı |
|---|---|---|---|
| 0 | Karalamanın sunucuya kaydedilmesi | küçük | — |
| 4 | Modül kaydı + gezinme | orta | — |
| 5 | Modüllerin yeri değiştirilebilsin | küçük | 4 |
| 2 | Hazır çalışma programları | orta | — |
| 3 | YouTube ders videolarıyla ödev | orta | 2 ile aynı aile |
| 1 | Uygulamanın üçe bölünmesi | **büyük** | 4, 2, 3 |

Sıra keyfî değil: **4 numara diğer ikisinin zeminini kuruyor.** Modüller
adreslenebilir birer birim hâline gelmeden ne yerleri değiştirilebilir
(5) ne de pakete göre gizlenebilir (1). Önce 4 yapılmazsa aynı iş üç
kez yazılır.

**Bir uyarı.** 1 numara tek başına bugün yaptığımız her şeyden büyük.
"Önce bunlar, sonra mağaza" dendiğinde mağaza birkaç ay ileri gidiyor.
Erken çıkmak önemliyse 1 numarayı dar hâliyle (kayıtta paket seçimi +
modül süzme, yeni özellik yok) yapıp gerisini sürüm 3'e bırakmak
mümkün. Karar sizin; plan tam hâline göre yazıldı.

---

## 0. Karalamanın sunucuya kaydedilmesi

Karar verilmişti, yazılmadı. Mağaza engellerinden bende kalan **tek**
madde. Ayrıntı `BEKLEYEN_ISLER.md` A bölümünde.

---

## 1. Uygulamanın üçe bölünmesi

**İstenen.** Üç kullanım: (1) öğrencinin kendi kendine koçluğu,
(2) tek koçun kendi öğrencileriyle kullanımı, (3) kurumlar.

### Bunlar üç uygulama değil, üç paket

Üç ayrı uygulama demek üç mağaza kaydı, üç inceleme, üç `.aab`, üç
gizlilik metni ve üç kez bakım demek — hem de tam mağazaya çıkarken.
Üstelik üçünün içeriği %80 ortak.

Asıl sebep teknik değil: **veri ortak kalmalı.** Bugün kendi kendine
çalışan öğrenci yarın bir koça bağlanabiliyor. Ayrı uygulamalarda o
öğrencinin geçmişi, denemeleri ve planı taşınmaz.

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

### Çözülmesi gereken sorular

- Yalnız çalışan öğrenci görevi kendine mi atıyor, program mı atıyor?
- Ödev kontrolü kimde? (Koç yoksa "kontrol edildi" ne demek?)
- Veli, koçsuz öğrenciye bağlanabiliyor mu?
- Paket sonradan değişebiliyor mu — öğrenci bir koça bağlanınca?

---

## 2. Hazır çalışma programları

**Kaynak.** `Documents/.../koçluk platformu/` altındaki altı dosya:
Fizik, Kimya, Biyoloji, Matematik, Geometri, Türkçe & Edebiyat.
Toplam 891 satır, **altısı da aynı yapıda**: ders → TYT/AYT → "Hafta
N–M | tarih aralığı" → konu maddeleri. Tek bir dönüştürücü altısını
da okur.

### Yeri hazır, yeni tablo gerekmiyor

`study_programs` tablosu tam bu iş için yazılmış:

- `icerik` JSONB — `{weeks:[{week, title, days:[...]}]}`
- `hazir BOOLEAN` — sistemle gelen, silinemeyen program
- Atama anında içerik `program_atamalari.program_icerik`'e
  **kopyalanıyor**, yani program sonradan düzenlenince devam eden
  öğrencinin planı bozulmuyor.

İş, altı dosyayı bu tabloya çeviren bir içe aktarıcıdan ibaret.

### Üç karar

**Tarihler kalkmalı.** Dosyalar "14 Ekim 2026 – 30 Nisan 2027" diyor.
Sabit tarih yazılırsa program gelecek yıl çöpe gider. `icerik` zaten
hafta numarasıyla çalışıyor (`week: N`); atama tarihi çapa olsun,
mutlak tarihler atılsın.

**Granülerlik uyuşmuyor.** Dosyalar 2 haftalık konu blokları veriyor,
`icerik.weeks[].days[]` ise gün gün ders istiyor. Dosyalardaki
rotasyon tablosu (Hafta A/B/C/D → Pzt/Çar/Cum) buna yetiyor, ama
rotasyon **dersler arası**, her dosya ise **tek ders**. Yani:

- altı ayrı tek derslik program → koç hangisini isterse atar, veya
- rotasyondan türetilmiş tek birleşik program → hazır bir haftalık düzen.

İkisi de yapılabilir; hangisi isteniyor, karar gerek.

**Konular müfredata bağlanmalı.** Konu adları `konular` tablosundaki
kazanımlarla eşleşmezse program yalnızca bir metin listesi olur:
ilerleme işlenmez, konu analizine girmez. Eşleştirme işin asıl
maliyeti; dosyalardaki başlıklar müfredatla büyük ölçüde örtüşüyor
ama birebir değil.

---

## 3. YouTube ders videolarıyla ödev

**Kaynak ölçüldü** (1 Aralık, tarayıcıdan):

| | |
|---|---|
| Oynatma listesi | 45 Günde TYT Fizik 2027 Tarz Kampım |
| Kanal | Altuğ Güneş FİZİK |
| Video | **122** |
| Süre | 8–40 dakika arası |
| Güncelleme | 1 Temmuz 2026 |

Başlıklar `N) ... | Konu | Alt Konu` kalıbında ve her konunun sonunda
bir "Sınav Tarzı ve Özgün Tarz Soru Çözümü" videosu var. Kalıp düzenli
olduğu için **konu eşleştirmesi neredeyse bedava** — başlıktan çıkar.

### Telif — izinsiz girilecek bir alan değil

Videolar başkasının içeriği. YouTube'un kendi oynatıcısıyla gömmek
izinlidir ve içerik sahibinin kazandığı yol budur; **indirmek, kendi
sunucumuzda tutmak ya da reklamı atlatmak değildir.** Bu, listede
zaten duran yayınevi izni maddesiyle aynı kategoride.

Kanal sahibi videoyu silebilir. Bu yüzden ödevde YouTube kimliği
saklanmalı ve "video kaldırılmış" hâli ekranda ele alınmalı — yoksa
ödev sessizce boş açılır.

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
kampın kendi "soru çözümü" videosu yapar. Sahte bir kesinlik
kurmayalım.

### Kapsam sorusu

Bu tek ders, tek kanal. Kalıcı çözüm, modeli "video kaynağı" diye
genel kurmak (oynatma listesi adresi → içe aktar), tek listeyi koda
gömmek değil.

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

---

## 5. Modüllerin yeri değiştirilebilsin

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

## Karar bekleyenler

1. Mağaza ne zaman? Altı madde de önce yapılırsa birkaç ay gidiyor.
   1 numara dar hâliyle yapılsın mı?
2. Hazır programlar: altı ayrı tek derslik mi, rotasyondan türetilmiş
   tek birleşik program mı?
3. Koçsuz öğrencide ödev kontrolü ne demek?
4. Video ödevleri tek oynatma listesine mi bağlı, yoksa genel bir
   "video kaynağı" modeli mi?
