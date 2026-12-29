# Play Console mağaza metinleri

Buradaki metinler **doğrudan kopyalanıp** Play Console'a yapıştırılmak
için yazıldı. Her birinin başında Google'ın karakter sınırı ve metnin
gerçek uzunluğu yazıyor; sınırı aşan metni Console kaydetmiyor.

Metinleri değiştirirsen uzunluğu yeniden saydır:

    node araclar/metin-uzunlugu.mjs

## Neden yapay zekâ asistanından söz edilmiyor

Uygulamada bir asistan kartı var ama servis **yapılandırılmadı**
(`/asistan/durum` → `hazir: false`), yani bugün çalışmıyor. Mağaza
açıklamasında çalışmayan özellikten söz etmek Play'in "yanıltıcı
tanıtım" maddesine giriyor ve ret sebebi. Asistan açıldığında hem bu
metne hem gizlilik politikasına eklenmesi gerekiyor — ayrıntısı
`PLAY_STORE.md` içinde.

---

## 1. Uygulama adı — sınır 30

```
MKüp — Koçluk Uygulaması
```

## 2. Kısa açıklama — sınır 80

Arama sonucunda uygulama adının altında çıkan tek satır.

```
Haftalık çalışma programı, görev takibi, deneme analizi ve veli iletişimi.
```

## 3. Tam açıklama — sınır 4000

29 Aralık 2026'da yeniden yazıldı: marka MKüp oldu ve 9 Aralık'tan
beri eklenen modüller girdi — bağlantıyı öğrencinin kurması, konu
takip çizelgesi, PDF kaynak ve kitabın üstüne yazma, envanter ve
tanıma formu, koçun haftalık notu, sınıfa göre süzülen programlar.
3.645 / 4.000 karakter.

**Bilerek YAZMADIKLARIM:** yapay zekâ asistanı (`ANTHROPIC_API_KEY`
sunucuda yok, hiç canlı çalışmadı), optik form okuma (ertelendi) ve
telefon bildirimi (altyapı hazır ama anahtarlar girilip uçtan uca
denenmeden mağaza metnine yazılmamalı — denendikten sonra
"İLETİŞİM" başlığındaki bildirim maddesine eklenebilir).
```
MKüp, öğrenci koçluğunu tek yerde toplayan bir takip uygulamasıdır. Koç haftalık programı hazırlar, görev atar ve öğrencinin ilerleyişini sayılarla görür. Öğrenci ne çalışacağını açıp bakar, yaptığını işaretler. Veli çocuğunun durumunu kendi ekranından izler.

ÜÇ FARKLI KULLANIM

• Koçu olmayan öğrenci: programını kendisi kurar, kendine görev yazar, yaptığını kendisi işaretler.
• Koçuyla çalışan öğrenci: programı ve görevleri koçu verir, tamamlananları koçu onaylar.
• Kurum: dershane ya da kurs, kendi koçlarını ve öğrencilerini tek panelden yönetir. Her koç yalnızca kendi öğrencisini görür.

BAĞLANTIYI ÖĞRENCİ KURAR

• Koçlar öğrenci listesi görmez, kimseye kendiliğinden bağlantı isteği gönderemez.
• Öğrenci koç dizininden koçunu kendisi seçer ve isteği kendisi gönderir.
• Koç tarafı, öğrencinin verdiği bağlantı koduyla bağlanır.
• Veli çocuğuna aynı yoldan bağlanır.

HAFTALIK ÇALIŞMA PROGRAMI

• Gün ve saat bloklarından oluşan program tablosu.
• Sınıfa ve hedef sınava göre süzülmüş hazır şablonlar ya da sıfırdan kurma.
• Bloğun içine ders, konu, soru hedefi veya konu videosu koyma.
• Programın yazdırılabilir hâli — duvara asmak isteyen için.
• Koçun haftalık notu: o haftaya dair kısa değerlendirme.

GÖREV TAKİBİ

• Ders ve konu seçilerek görev atama; son tarih ve tahmini süre.
• Öğrenci tamamladığını işaretler, isterse fotoğrafını yükler.
• Koç onaylar ya da iade eder, gerekçesini yazar.
• Koçu olmayan öğrencide kanıtı olan görev (izlenen video, çözülen test) tamamlanmış sayılır.

ÖLÇME VE GELİŞİM

• Çözülen test kaydı: ders, konu, doğru, yanlış, net.
• Deneme sonuçları: TYT, AYT, LGS, KPSS, DGS ve okul sınavı.
• Cevap anahtarı girilerek puanlama.
• Konu takip çizelgesi: hangi konu hangi kaynaktan çalışıldı. Çözüm girildikçe kendiliğinden işaretlenir, elle de işaretlenebilir.
• Ders ve konu bazında gelişim grafikleri.
• Haftalık özet: verilen görev, yapılan görev, çözülen soru, derse katılım.

İÇERİK VE KAYNAKLAR

• Soru bankası ve kitapların PDF olarak yüklenmesi; sayfanın üstüne ekranda yazma, çizme.
• Koçun kendi kaynağını öğrenciye sayfa sayfa ataması.
• Konu videosu atama ve öğrencinin izlemesi.
• Dijital test çözme.
• Kitap okuma takibi; barkodla kitap ekleme.

ENVANTER VE FORMLAR

• Öğrenci tanıma ve ihtiyaç analizi formu.
• Koçun kendi envanterini PDF olarak yüklemesi, öğrencinin ekranda doldurması.
• Koçun envanteri öğrencilerine atayabilmesi.

DERS VE TAKVİM

• Ders planlama: tarih, saat, yer veya görüşme bağlantısı.
• Katılım durumu: geldi, geç geldi, gelmedi.
• Ders ücreti takibi. Ödeme uygulama üzerinden alınmaz, yalnızca kaydedilir.

İLETİŞİM

• Koç, öğrenci ve veli arasında uygulama içi mesajlaşma.
• Mesaja dosya ekleme.
• Bildirim: yeni görev, onay, yeni mesaj.

ROZET VE SEVİYE

Tamamlanan görev ve çözülen soru seviye kazandırır. Rozetler öğrencinin kendi geçmişine göre verilir; öğrenciler birbiriyle sıralanmaz.

VERİLERİNİZ

• Reklam yok. Uygulama içi satın alma yok. Üçüncü taraf reklam veya analitik yazılımı yok.
• Veriler satılmaz, pazarlama için kullanılmaz.
• Her kullanıcı yalnızca yetkili olduğu kaydı görür: koç kendi onaylı öğrencisini, veli kendi çocuğunu.
• Yüklenen fotoğraflar kapalı depoda tutulur ve üç ay sonra silinir.
• Hesabınızı uygulamanın içinden silebilirsiniz.
• Gizlilik politikası ve KVKK aydınlatma metni: https://mekapp.co/gizlilik.html

Kullanıcıların bir bölümü 18 yaşından küçüktür. Çocuğa ait kişisel verilerin işlenmesi velisinin bilgisi ve onayıyla yapılır. Uygulamada çocuklara yönelik reklam gösterilmez.

MKüp bir web uygulamasıdır; bu uygulama onu telefonunuzda tam ekran açar. Aynı hesapla bilgisayardan ve tabletten de girebilirsiniz.
```

## 4. Sürüm notu (What's new) — sınır 500

İlk sürümde zorunlu değil ama boş bırakılan alan Console'da uyarı
veriyor.

```
İlk sürüm.

• Haftalık çalışma programı, görev takibi ve onay akışı
• Deneme ve test sonuçları, gelişim grafikleri, haftalık özet
• Ders takvimi ve katılım takibi
• Koç, öğrenci ve veli arasında mesajlaşma
• Koçu olmayan öğrencinin kendi programını kurması
```

## 5. İletişim ve kategori

| Alan | Değer |
|---|---|
| Kategori | Eğitim (Education) |
| Etiketler | Eğitim, Üretkenlik |
| İletişim e-postası | `melikeerdogankabukcu@gmail.com` |
| Web sitesi | `https://mekapp.co` |
| Privacy policy | `https://mekapp.co/gizlilik.html` |
| Account deletion | `https://mekapp.co/gizlilik.html#silme` |

İletişim e-postası Console listelemesinde **herkese görünür**. Zaten
gizlilik metninde de açıkta; ayrı bir adres kullanmak istersen ikisini
birden değiştir, yoksa KVKK başvuru adresiyle mağaza adresi ayrışır.

## 6. Yazmaktan kaçınılan şeyler

Play, mağaza metninde şunları ret sebebi sayıyor; metinde bilerek yok:

- **Sonuç vaadi.** "Netini yükseltir", "sınavı kazandırır" gibi
  ölçülemeyen iddia yok.
- **Üstünlük iddiası.** "En iyi", "Türkiye'nin 1 numaralı" yok.
- **Anahtar kelime yığını.** Ders ve sınav adlarını listeleyip
  tekrarlayan bir blok yok; sınav adları yalnızca gerçekten
  seçilebildiği yerde geçiyor.
- **Çalışmayan özellik.** Yapay zekâ asistanı anlatılmıyor (yukarı bak).
- **Başka marka.** YouTube ve Vimeo gibi adlar mağaza metninde geçmiyor;
  gizlilik politikasında geçiyor, orada geçmesi gereken yer orası.
