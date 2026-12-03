# Yeni müfredat (Türkiye Yüzyılı Maarif Modeli) — araştırma notu

**3 Aralık 2026.** Kaynak: MEB Talim ve Terbiye Kurulu müfredat portalı
(`mufredat.meb.gov.tr`), "TYMM Ortaöğretim" bölümü. Programlar 2026
tarihli ve 9–12. sınıfları kapsıyor. PDF'ler indirilip metinleri
çıkarıldı; aşağıdaki listeler o metinlerden birebir alındı.

---

## Takvim: yeni müfredat YKS'ye 2028'de giriyor

Maarif Modeli kademeli uygulanıyor. 2026-2027 eğitim öğretim yılında
liselerde **9, 10 ve 11. sınıflar** yeni programla okuyor; ortaokulda
5, 6 ve 7. sınıflar.

Buradan çıkan sonuç: yeni programla okuyan bir öğrenci YKS'ye **ilk kez
2028'de** giriyor. 2027 YKS'ye girecek 12. sınıflar eski programı
bitiriyor. Aynı mantık LGS'de de geçerli — 8. sınıfa yeni program
2027-2028'de geldiği için LGS 2028 ilk yeni müfredat sınavı oluyor.

Bakanlık açıklamalarını aktaran haberler de sınav sisteminin
değişmeyeceğini, soruların yeni müfredattan geleceğini söylüyor. ÖSYM
tarafında 2027 için yayımlanmış bir konu değişikliği kararı
görünmüyor.

**Platformdaki karşılığı:** bugün gömülü olan 315 konu = **2027
müfredatı.** İkinci sürüm = **2028 müfredatı.**

---

## ⚠️ Önemli bulgu: yeni program KONU LİSTESİ vermiyor

Bu, işin kapsamını belirleyen bulgu. Yeni programlar konuları
"tema" (fizikte "ünite") denen az sayıda geniş başlık altında
topluyor ve altına "öğrenme çıktıları" yazıyor. Yani:

| | 2027 (bugün gömülü) | 2028 (yeni program) |
|---|---|---|
| Birim | konu | tema / ünite |
| Beş ders için sayı | 315 konu (tüm dersler) | **82 tema** |
| TYT / AYT ayrımı | var | **yok** |
| Örnek | "Basınç", "Optik", "Mol Kavramı" | "Etkileşim", "Sürdürülebilirlik" |

Üç somut sonuç:

1. **TYT/AYT ayrımı yok.** Program sınıf seviyesine göre yazılmış
   (9/10/11/12). Hangi temanın TYT'de hangisinin AYT'de olacağı ÖSYM'nin
   kararı ve 2028 kılavuzu henüz yok.
2. **Temalar sınıflar boyunca tekrarlıyor.** Fizikte "Kuvvet ve Hareket"
   dört sınıfta da var; kimyada üç tema dört sınıfta da aynı. Yani tema
   adı tek başına bir satırı tanımlamıyor — sınıf seviyesi de gerekiyor.
3. **Geometri ayrı ders değil.** Matematik programının içinde
   "Geometrik Şekiller" ve "Geometrik Cisimler" temaları olarak duruyor.
   Bugünkü `exam_topics`'te Geometri ayrı bir ders (60 konu).

Edebiyat tarafı daha da farklı: temalar "Sözün İnceliği", "Anlam
Arayışı" gibi edebî temalar, sınavda sorulan konu adları değil.

---

## FİZİK — ünite listesi

| sınıf | üniteler |
|---|---|
| 9 | Fizik Bilimi ve Kariyer Keşfi · Kuvvet ve Hareket · Akışkanlar · Enerji |
| 10 | Kuvvet ve Hareket · Enerji · Elektrik · Dalgalar |
| 11 | Kuvvet ve Hareket · Elektrik ve Manyetizma · Optik |
| 12 | Kuvvet ve Hareket · Enerji · Dalgalar · Madde ve Doğası |

Kodlama: `FİZ.9.1.` … `FİZ.12.4.`

## KİMYA — tema listesi

Dört sınıfın tamamında aynı üç tema:

| sınıf | temalar |
|---|---|
| 9 / 10 / 11 / 12 | Etkileşim · Çeşitlilik · Sürdürülebilirlik |

Temalar içeride bölümlere ayrılıyor (ör. 9. sınıf "Etkileşim" teması
"Kimya Hayattır" ve "Atomdan Periyodik Tabloya" bölümlerinden
oluşuyor). Konu düzeyine en yakın başlıklar bu bölüm adları.

## BİYOLOJİ — tema listesi

| sınıf | temalar |
|---|---|
| 9 | Yaşam · Organizasyon |
| 10 | Enerji · Ekoloji |
| 11 | Tepki · Homeostazi |
| 12 | Üreme · Gen |

## MATEMATİK — tema listesi

| sınıf | temalar |
|---|---|
| Hazırlık | Nicelikler ve Değişimler · Mantıksal Çıkarım · Algoritma ve Bilişim · Geometrik Şekiller · İstatistiksel Araştırma Süreci |
| 9 | Sayılar · Nicelikler ve Değişimler · Geometrik Şekiller · Eşlik ve Benzerlik · Algoritma ve Bilişim · İstatistiksel Araştırma Süreci · Veriden Olasılığa |
| 10 | Geometrik Şekiller · İstatistiksel Araştırma Süreci · Sayılar · Nicelikler ve Değişimler · Sayma, Algoritma ve Bilişim · Analitik İnceleme · Veriden Olasılığa |
| 11 | İstatistiksel Araştırma Süreci · Geometrik Şekiller · Nicelikler ve Değişimler |
| 12 | Nicelikler ve Değişimler · Geometrik Şekiller · Geometrik Cisimler · Değişimin Matematiği · Hazır Veriler Üzerinde Çalışma |

Kodlama: `MAT.H.1.` … `MAT.12.5.`

## TÜRK DİLİ VE EDEBİYATI — tema listesi

| sınıf | temalar |
|---|---|
| 9 | Sözün İnceliği · Anlam Arayışı · Anlamın Yapı Taşları · Dilin Zenginliği |
| 10 | Sözün Ezgisi · Kelimelerin Ritmi · Dünden Bugüne · Nesillerin Mirası |
| 11 | Bir Diyeceğim Var! · Kültür Yolculuğu · Yaşamın İzinde · Hayatın Aynası |
| 12 | Sanatın Dili · Sözün Peşinde · Okurun Dünyası · Sözün Ebrusu |
| Hazırlık | Benim Yolculuğum · Toplumun Ahengi · Hayatın Dengesi · Hayalimdeki Yarın |

Her tema altında Okuma / Dinleme-İzleme / Konuşma / Yazma başlıkları ve
"Metin Tahlili", "Edebiyat Atölyesi" bölümleri var.

---

## Kaynak PDF'ler

| ders | adres |
|---|---|
| Matematik (Hazırlık, 9-12) | `mufredat.meb.gov.tr/Dosyalar/2026518151640408-matedöp.pdf` |
| Fizik (9-12) | `mufredat.meb.gov.tr/Dosyalar/2026518151437471-fizikdöp.pdf` |
| Kimya (9-12) | `mufredat.meb.gov.tr/Dosyalar/2026518151539674-kimya.pdf` |
| Biyoloji (9-12) | `mufredat.meb.gov.tr/Dosyalar/202651815105221-biyolojidöp.pdf` |
| Türk Dili ve Edebiyatı (Hazırlık, 9-12) | `mufredat.meb.gov.tr/Dosyalar/2026518151228236-edebiyatdöp.pdf` |

Program listesi: `mufredat.meb.gov.tr/Programlar.aspx` → "TYMM
Ortaöğretim". Portalda Coğrafya (PID=2251), Felsefe (PID=2253), Tarih
(PID=2271), Din Kültürü (PID=2153) programları da var; bu notta yalnız
YKS'de ağırlığı olan beş ders çıkarıldı.

## Henüz çıkarılmayan: ortaokul (LGS)

LGS için ortaokul 5-8 programları da Maarif Modeli'ne geçiyor ve aynı
tema yapısını kullanıyor. `exam_topics`'teki LGS konuları (LGS /
Türkçe, Matematik, Fen Bilimleri, …) bu yüzden aynı sürümleme
ihtiyacını taşıyor. Ortaokul programlarının tema listeleri henüz
çıkarılmadı.

---

## Ne yapılmadı ve neden

**2028 için konu listesi üretilmedi.** Üretilebilecek tek şey yukarıdaki
82 tema; o da TYT/AYT ayrımı olmadan ve sınıf seviyesiyle birlikte.
Bugünkü 315 konuluk listenin dengi bir 2028 listesi ancak şu üçünden
biriyle çıkar:

1. **ÖSYM'nin 2028 kılavuzu** — henüz yayımlanmadı.
2. **Yayınevi konu listeleri** — sınav tanımlandıktan sonra çıkıyor.
3. **Elle eşleme** — temaların altındaki öğrenme çıktılarından konu
   adları türetmek. Bu editöryal bir iş ve alan bilgisi gerektiriyor.

Tahminle bir liste üretmek, platformun konu analizini uydurma başlıklar
üzerine kurmak olurdu: öğrenci bir konuyu çalışır, ilerleme müfredatta
karşılığı olmayan bir satıra yazılır ve sınav verisiyle hiç kesişmez.
