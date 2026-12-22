# -*- coding: utf-8 -*-
"""8. sınıf LGS yıllık programı üretici (2026-2027).

Çıktılar (depo köküne göre):
  src/lib/lgsYillikProgram.js         -> koddaki hazır program (yedek)
  lgs_yillik_program_migration.sql    -> study_programs tablosuna ekleme

Takvim (MEB): 1. dönem 14 Eyl 2026 – 22 Oca 2027, ara tatil 16–20 Kas,
yarıyıl 25 Oca – 5 Şub, 2. dönem 8 Şub, ara tatil 8–12 Mar 2027,
LGS 13 Haziran 2027 Pazar. 2026-27'de 8. sınıf Maarif Modeline geçmedi,
konular eski öğretim programından.

Konu adları exam_topics'teki LGS adlarıyla BİREBİR aynı: plan blokları
ders+konu anahtarıyla öneri motoruna gidiyor.

Çalıştırma: python3 araclar/lgs_yillik_program.py   (depo kökünden)
"""
import json, datetime, os, sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BAS = datetime.date(2026, 9, 14)
HAFTA_SAYISI = 39  # 7 Haziran haftası son; Pazar 13 Haziran = LGS
AYLAR = ["", "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz",
         "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]
GUNLER = ["PAZARTESİ", "SALI", "ÇARŞAMBA", "PERŞEMBE", "CUMA", "CUMARTESİ", "PAZAR"]

MAT, FEN, TR, INK, DIN, ING = ("Matematik", "Fen Bilimleri", "Türkçe",
                               "İnkılap Tarihi", "Din Kültürü", "İngilizce")
DENEME, TEKRAR, OKUMA, DINLEN, HEDEF = ("📝 DENEME", "🔁 TEKRAR", "📚 OKUMA",
                                        "😴 DİNLENME", "🎯 LGS")

# --- Konu sırası (okul yıllık planına paralel) -----------------------------
# hafta -> (konu, alt başlık)
K = {
 MAT: {
  1: ("Çarpanlar ve Katlar", "Çarpanlar, asal çarpanlara ayırma"),
  2: ("Çarpanlar ve Katlar", "EBOB–EKOK hesaplama"),
  3: ("Çarpanlar ve Katlar", "EBOB–EKOK problemleri, aralarında asal sayılar"),
  4: ("Üslü İfadeler", "Tam sayıların kuvvetleri, negatif üs"),
  5: ("Üslü İfadeler", "Çarpma–bölme, 10'un kuvvetleri"),
  6: ("Üslü İfadeler", "Çok büyük ve çok küçük sayılar, bilimsel gösterim"),
  7: ("Kareköklü İfadeler", "Tam kare sayılar, karekök tahmini"),
  8: ("Kareköklü İfadeler", "a√b biçimi, çarpma–bölme"),
  9: ("Kareköklü İfadeler", "Toplama–çıkarma, ondalık sayıların karekökü, gerçek sayılar"),
  11: ("Veri Analizi", "Çizgi ve sütun grafikleri"),
  12: ("Veri Analizi", "Grafikler arası dönüşüm ve yorumlama"),
  13: ("Olasılık", "Olası durumlar, eş olasılık"),
  14: ("Olasılık", "Basit olayların olma olasılığı"),
  15: ("Cebirsel İfadeler ve Özdeşlikler", "Cebirsel ifadelerle çarpma"),
  16: ("Cebirsel İfadeler ve Özdeşlikler", "Özdeşlikler: tam kare, iki kare farkı"),
  17: ("Cebirsel İfadeler ve Özdeşlikler", "Çarpanlara ayırma"),
  22: ("Doğrusal Denklemler", "Birinci dereceden bir bilinmeyenli denklemler"),
  23: ("Doğrusal Denklemler", "Koordinat sistemi, doğrusal ilişkiler ve grafikleri"),
  24: ("Doğrusal Denklemler", "Doğrunun eğimi, grafik yorumlama"),
  25: ("Eşitsizlikler", "Birinci dereceden eşitsizlikler, sayı doğrusunda gösterim"),
  27: ("Üçgenler", "Kenarortay, açıortay, yükseklik; üçgen eşitsizliği"),
  28: ("Üçgenler", "Kenar–açı bağıntısı, Pisagor bağıntısı"),
  29: ("Eşlik ve Benzerlik", "Eş ve benzer üçgenler, benzerlik oranı"),
  30: ("Eşlik ve Benzerlik", "Benzerlik problemleri"),
  31: ("Dönüşüm Geometrisi", "Öteleme"),
  32: ("Dönüşüm Geometrisi", "Yansıma, ardışık dönüşümler"),
  33: ("Geometrik Cisimler", "Dik prizma ve silindir: açınım, alan, hacim"),
  34: ("Geometrik Cisimler", "Dik piramit ve dik koni"),
 },
 FEN: {
  1: ("Mevsimler ve İklim", "Mevsimlerin oluşumu, eksen eğikliği"),
  2: ("Mevsimler ve İklim", "Gün ışığı süresi, gölge boyu, ışık açısı"),
  3: ("Mevsimler ve İklim", "İklim ve hava olayları, rüzgâr oluşumu"),
  4: ("DNA ve Genetik Kod", "DNA'nın yapısı, nükleotit, eşlenme"),
  5: ("DNA ve Genetik Kod", "Kalıtım, çaprazlama"),
  6: ("DNA ve Genetik Kod", "Soyağacı, eşeye bağlı kalıtım"),
  7: ("DNA ve Genetik Kod", "Mutasyon, modifikasyon, adaptasyon"),
  8: ("DNA ve Genetik Kod", "Doğal seçilim, biyoteknoloji"),
  9: ("Basınç", "Katı basıncı"),
  11: ("Basınç", "Sıvı basıncı"),
  12: ("Basınç", "Gaz basıncı ve günlük hayattaki uygulamaları"),
  13: ("Madde ve Endüstri", "Periyodik sistem: metal, ametal, yarı metal, soygaz"),
  14: ("Madde ve Endüstri", "Fiziksel ve kimyasal değişimler"),
  15: ("Madde ve Endüstri", "Kimyasal tepkimeler, kütlenin korunumu"),
  16: ("Madde ve Endüstri", "Asitler ve bazlar, pH"),
  17: ("Madde ve Endüstri", "Asit–baz tepkimeleri, asit yağmurları"),
  22: ("Madde ve Endüstri", "Isı alışverişi, öz ısı, hal değişimi; kimya endüstrisi"),
  23: ("Basit Makineler", "Sabit ve hareketli makara, palanga"),
  24: ("Basit Makineler", "Kaldıraç, eğik düzlem"),
  25: ("Basit Makineler", "Çıkrık, dişli, vida; kuvvetten kazanç"),
  27: ("Enerji Dönüşümleri ve Çevre Bilimi", "Besin zinciri, enerji akışı"),
  28: ("Enerji Dönüşümleri ve Çevre Bilimi", "Fotosentez ve solunum"),
  29: ("Enerji Dönüşümleri ve Çevre Bilimi", "Madde döngüleri, sürdürülebilir kalkınma"),
  30: ("Elektrik Yükleri ve Elektrik Enerjisi", "Elektriklenme çeşitleri"),
  31: ("Elektrik Yükleri ve Elektrik Enerjisi", "Elektroskop, topraklama"),
  32: ("Elektrik Yükleri ve Elektrik Enerjisi", "Elektrik enerjisinin dönüşümü"),
  33: ("Elektrik Yükleri ve Elektrik Enerjisi", "Santraller, güç ve enerji tasarrufu"),
 },
 TR: {
  1: ("Sözcükte Anlam", "Gerçek, mecaz, terim anlam; deyim ve atasözleri"),
  2: ("Sözcükte Anlam", "Sözcükler arası anlam ilişkileri"),
  3: ("Cümlede Anlam", "Neden–sonuç, amaç–sonuç, koşul"),
  4: ("Cümlede Anlam", "Öznel–nesnel yargı, örtülü anlam"),
  5: ("Fiilimsiler", "İsim-fiil"),
  6: ("Fiilimsiler", "Sıfat-fiil"),
  7: ("Fiilimsiler", "Zarf-fiil"),
  8: ("Paragrafta Anlam", "Ana düşünce, yardımcı düşünce"),
  9: ("Paragrafta Anlam", "Paragrafın yapısı, akışı bozan cümle"),
  11: ("Söz Sanatları", "Benzetme, kişileştirme, abartma, konuşturma"),
  12: ("Cümlenin Ögeleri", "Yüklem ve özne"),
  13: ("Cümlenin Ögeleri", "Nesne, dolaylı tümleç, zarf tümleci"),
  14: ("Cümlenin Ögeleri", "Karma uygulama, vurgu"),
  15: ("Anlatım Biçimleri", "Açıklama, tartışma, betimleme, öyküleme"),
  16: ("Düşünceyi Geliştirme Yolları", "Tanımlama, karşılaştırma, örnekleme, tanık gösterme"),
  17: ("Yazım Kuralları", "Büyük harfler, sayılar, bitişik–ayrı yazım"),
  22: ("Fiilde Çatı", "Etken–edilgen çatı"),
  23: ("Fiilde Çatı", "Geçişli–geçişsiz çatı"),
  24: ("Cümle Türleri", "Yüklemine ve yüklemin yerine göre"),
  25: ("Cümle Türleri", "Anlamına ve yapısına göre"),
  27: ("Noktalama İşaretleri", "Nokta, virgül, noktalı virgül, iki nokta"),
  28: ("Anlatım Bozuklukları", "Anlama dayalı bozukluklar"),
  29: ("Anlatım Bozuklukları", "Yapıya dayalı bozukluklar"),
  30: ("Noktalama İşaretleri", "Tırnak, kesme, ayraç, kısa çizgi"),
  31: ("Metin Türleri", "Edebî ve öğretici metin türleri"),
  32: ("Yazım Kuralları", "Yazım ve noktalama karma"),
  33: ("Paragrafta Anlam", "Sözel mantık, tablo ve görsel yorumlama"),
  34: ("Fiilimsiler", "Dil bilgisi genel tekrar: fiilimsi, öge, çatı, cümle türleri"),
 },
 INK: {
  1: ("Bir Kahraman Doğuyor", "20. yüzyıl başında Avrupa ve Osmanlı Devleti"),
  2: ("Bir Kahraman Doğuyor", "Mustafa Kemal'in çocukluğu ve öğrenim hayatı"),
  3: ("Bir Kahraman Doğuyor", "Askerlik hayatı, fikir hayatını etkileyenler"),
  4: ("Millî Uyanış", "Trablusgarp ve Balkan Savaşları"),
  5: ("Millî Uyanış", "I. Dünya Savaşı ve cepheler"),
  6: ("Millî Uyanış", "Mondros, işgaller, cemiyetler"),
  7: ("Millî Uyanış", "Kuvâ-yı Millîye, Samsun'a çıkış"),
  8: ("Millî Uyanış", "Genelgeler ve kongreler"),
  9: ("Millî Bir Destan: Ya İstiklal Ya Ölüm", "Misak-ı Millî, TBMM'nin açılışı"),
  11: ("Millî Bir Destan: Ya İstiklal Ya Ölüm", "TBMM'ye karşı ayaklanmalar, Sevr"),
  12: ("Millî Bir Destan: Ya İstiklal Ya Ölüm", "Doğu ve Güney cepheleri"),
  13: ("Millî Bir Destan: Ya İstiklal Ya Ölüm", "Düzenli ordu, İnönü muharebeleri"),
  14: ("Millî Bir Destan: Ya İstiklal Ya Ölüm", "Kütahya–Eskişehir, Sakarya"),
  15: ("Millî Bir Destan: Ya İstiklal Ya Ölüm", "Büyük Taarruz, Mudanya"),
  16: ("Millî Bir Destan: Ya İstiklal Ya Ölüm", "Lozan Barış Antlaşması"),
  17: ("Millî Bir Destan: Ya İstiklal Ya Ölüm", "Ünite tekrarı"),
  22: ("Atatürkçülük ve Çağdaşlaşan Türkiye", "Atatürk ilkeleri"),
  23: ("Atatürkçülük ve Çağdaşlaşan Türkiye", "Siyasi alanda inkılaplar"),
  24: ("Atatürkçülük ve Çağdaşlaşan Türkiye", "Hukuk ve eğitim alanında inkılaplar"),
  25: ("Atatürkçülük ve Çağdaşlaşan Türkiye", "Toplumsal hayat ve ekonomi"),
  27: ("Atatürkçülük ve Çağdaşlaşan Türkiye", "Sağlık, bilim ve sanat"),
  28: ("Demokratikleşme Çabaları", "Çok partili hayata geçiş denemeleri"),
  29: ("Demokratikleşme Çabaları", "Şeyh Sait İsyanı, Menemen Olayı"),
  30: ("Atatürk Dönemi Dış Politika", "Musul, nüfus mübadelesi, Milletler Cemiyeti"),
  31: ("Atatürk Dönemi Dış Politika", "Montrö, Balkan Antantı, Sadabat, Hatay"),
  32: ("Atatürk'ün Ölümü ve Sonrası", "Atatürk'ün ölümü, II. Dünya Savaşı ve Türkiye"),
  33: ("Atatürk'ün Ölümü ve Sonrası", "Atatürk'ün manevi mirası"),
 },
 DIN: {
  1: ("Kader ve Kaza", "Kader ve kaza inancı"),
  2: ("Kader ve Kaza", "İnsanın iradesi ve kader"),
  3: ("Kader ve Kaza", "Evrendeki yasalar"),
  4: ("Kader ve Kaza", "Ecel, rızık, tevekkül kavramları"),
  5: ("Kader ve Kaza", "Âyete'l-Kürsî ve anlamı"),
  6: ("Kader ve Kaza", "Ünite tekrarı"),
  7: ("Zekât ve Sadaka", "Paylaşma ve yardımlaşma"),
  8: ("Zekât ve Sadaka", "Zekât ve sadaka ibadeti"),
  9: ("Zekât ve Sadaka", "Bireysel ve toplumsal faydaları"),
  11: ("Zekât ve Sadaka", "Mâûn Suresi ve anlamı"),
  12: ("Zekât ve Sadaka", "Ünite tekrarı"),
  13: ("Din ve Hayat", "Din, birey ve toplum"),
  14: ("Din ve Hayat", "Dinin temel gayesi"),
  15: ("Din ve Hayat", "Din, aile ve kültür"),
  16: ("Din ve Hayat", "Kâfirûn Suresi ve anlamı"),
  17: ("Din ve Hayat", "Ünite tekrarı"),
  22: ("Hz. Muhammed'in Örnekliği", "Doğruluğu ve güvenilirliği"),
  23: ("Hz. Muhammed'in Örnekliği", "Merhameti"),
  24: ("Hz. Muhammed'in Örnekliği", "Adaleti"),
  25: ("Hz. Muhammed'in Örnekliği", "İstişareye önem vermesi"),
  27: ("Hz. Muhammed'in Örnekliği", "Ünite tekrarı"),
  28: ("Kur'an-ı Kerim ve Özellikleri", "Kur'an'ın ana konuları"),
  29: ("Kur'an-ı Kerim ve Özellikleri", "Kur'an'da öğütler ve örnekler"),
  30: ("Kur'an-ı Kerim ve Özellikleri", "Kur'an'ın evrensel mesajları"),
  31: ("Kur'an-ı Kerim ve Özellikleri", "Yâsîn Suresi (ilk 12 ayet) ve anlamı"),
  32: ("Kur'an-ı Kerim ve Özellikleri", "Ünite tekrarı"),
 },
 ING: {
  1: ("Friendship", "Accepting/refusing invitations, apologizing"),
  2: ("Friendship", "Giving explanations and reasons"),
  3: ("Friendship", "Ünite testi + kelime tekrarı"),
  4: ("Teen Life", "Likes, dislikes, preferences"),
  5: ("Teen Life", "Expressing opinions, routines"),
  6: ("Teen Life", "Ünite testi + kelime tekrarı"),
  7: ("In the Kitchen", "Describing a process, sequencing (recipes)"),
  8: ("In the Kitchen", "Ünite kelimeleri ve okuma"),
  9: ("In the Kitchen", "Ünite testi"),
  11: ("On the Phone", "Phone conversations, making plans"),
  12: ("On the Phone", "Leaving messages, apologizing"),
  13: ("On the Phone", "Ünite testi + kelime tekrarı"),
  14: ("The Internet", "Internet use, accepting/refusing"),
  15: ("The Internet", "Giving reasons, online safety vocabulary"),
  16: ("The Internet", "Ünite testi"),
  17: ("The Internet", "1. dönem kelime tekrarı (5 ünite)"),
  22: ("Adventures", "Making comparisons, preferences"),
  23: ("Adventures", "Ünite testi + kelime tekrarı"),
  24: ("Tourism", "Describing places, experiences"),
  25: ("Tourism", "Ünite testi + kelime tekrarı"),
  27: ("Chores", "Expressing obligations and responsibilities"),
  28: ("Chores", "Ünite testi + kelime tekrarı"),
  29: ("Science", "Describing experiments and processes"),
  30: ("Science", "Ünite testi + kelime tekrarı"),
  31: ("Natural Forces", "Natural disasters, making predictions"),
  32: ("Natural Forces", "Ünite testi + kelime tekrarı"),
 },
}

TUM_KONULAR = {
 MAT: ["Çarpanlar ve Katlar", "Üslü İfadeler", "Kareköklü İfadeler", "Veri Analizi", "Olasılık",
       "Cebirsel İfadeler ve Özdeşlikler", "Doğrusal Denklemler", "Eşitsizlikler", "Üçgenler",
       "Eşlik ve Benzerlik", "Dönüşüm Geometrisi", "Geometrik Cisimler"],
 FEN: ["Mevsimler ve İklim", "DNA ve Genetik Kod", "Basınç", "Madde ve Endüstri",
       "Basit Makineler", "Enerji Dönüşümleri ve Çevre Bilimi",
       "Elektrik Yükleri ve Elektrik Enerjisi"],
 TR: ["Fiilimsiler", "Cümlenin Ögeleri", "Fiilde Çatı", "Cümle Türleri", "Anlatım Bozuklukları",
      "Söz Sanatları", "Yazım Kuralları", "Noktalama İşaretleri", "Sözcükte Anlam", "Cümlede Anlam",
      "Metin Türleri", "Anlatım Biçimleri", "Düşünceyi Geliştirme Yolları"],
 INK: ["Bir Kahraman Doğuyor", "Millî Uyanış", "Millî Bir Destan: Ya İstiklal Ya Ölüm",
       "Atatürkçülük ve Çağdaşlaşan Türkiye", "Demokratikleşme Çabaları",
       "Atatürk Dönemi Dış Politika", "Atatürk'ün Ölümü ve Sonrası"],
 DIN: ["Kader ve Kaza", "Zekât ve Sadaka", "Din ve Hayat", "Hz. Muhammed'in Örnekliği",
       "Kur'an-ı Kerim ve Özellikleri"],
 ING: ["Friendship", "Teen Life", "In the Kitchen", "On the Phone", "The Internet",
       "Adventures", "Tourism", "Chores", "Science", "Natural Forces"],
}

ARA_TATIL = {10: "1. DÖNEM ARA TATİLİ", 26: "2. DÖNEM ARA TATİLİ"}
YARIYIL = {20, 21}
DONEM_SONU = {18, 19}
KONU_BITIS = {34}
KAMP = {35, 36, 37, 38}
FINAL = 39

def satir(ders, konu, sure, oncelik, aciklama=""):
    return {"ders": ders, "konu": konu, "sure": sure, "oncelik": oncelik, "aciklama": aciklama}

ONC = {MAT: "🔴", FEN: "🔴", TR: "🔴", INK: "🟠", DIN: "🟠", ING: "🟠"}

def tarih_araligi(n):
    a = BAS + datetime.timedelta(days=7 * (n - 1))
    b = a + datetime.timedelta(days=6)
    if a.month == b.month:
        return f"{a.day}–{b.day} {AYLAR[a.month]}"
    return f"{a.day} {AYLAR[a.month]} – {b.day} {AYLAR[b.month]}"

def islenen(ders, n):
    """n. haftadan önce bitmiş/başlamış konular, işlenme sırasıyla."""
    sira = []
    for h in sorted(K[ders]):
        if h < n and K[ders][h][0] not in sira:
            sira.append(K[ders][h][0])
    return sira

def eski_konu(ders, n, kayma=0):
    """Haftaya göre dönen tekrar konusu (aralıklı tekrar). Bu haftanın konusu hariç."""
    bu = K[ders].get(n, (None,))[0]
    liste = [k for k in islenen(ders, n) if k != bu]
    if not liste:
        return None
    return liste[(n + kayma) % len(liste)]

def konu_satiri(ders, n, sure, ek=""):
    # O hafta bu derste yeni konu yoksa (ünite bitti) eski konu tekrarı
    if n not in K[ders]:
        eski = eski_konu(ders, n, 2)
        return satir(ders, eski, sure, ONC[ders], "Konular bitti – genel tekrar: 15 soru")
    konu, alt = K[ders][n]
    aciklama = alt + (f" – {ek}" if ek else "")
    return satir(ders, konu, sure, ONC[ders], aciklama)

def paragraf(adet, sure):
    return satir(TR, "Paragrafta Anlam", sure, "🔴", f"Her gün paragraf: {adet} soru, süre tut")

def normal_hafta(n):
    ikinci_donem = n >= 22
    tam_deneme = n >= 22 or (n >= 11 and n % 2 == 1)
    g = [[] for _ in range(7)]
    g[0] += [konu_satiri(MAT, n, "50 dk", "konu anlatımı + 15 soru"), paragraf(15, "20 dk")]
    g[1] += [konu_satiri(FEN, n, "50 dk", "konu anlatımı + 15 soru"), konu_satiri(INK, n, "30 dk", "özet + 10 soru")]
    g[2] += [{**konu_satiri(MAT, n, "40 dk"), "aciklama": "Soru çözümü: 30 soru (yeni nesil ağırlıklı)"},
             konu_satiri(TR, n, "40 dk", "konu + 20 soru")]
    g[3] += [{**konu_satiri(FEN, n, "40 dk"), "aciklama": "Soru çözümü: 25 soru (yeni nesil ağırlıklı)"},
             konu_satiri(ING, n, "30 dk", "kelime + 10 soru")]
    g[4] += [konu_satiri(DIN, n, "30 dk", "özet + 10 soru"), paragraf(15, "20 dk")]
    if n >= 11:
        ders = MAT if n % 2 == 0 else FEN
        eski = eski_konu(ders, n)
        if eski:
            g[4].append(satir(ders, eski, "30 dk", "🟡", "Eski konu tekrarı: 20 soru, yanlışları deftere"))
    if ikinci_donem:
        eski_soz = eski_konu(INK, n, 1)
        if eski_soz:
            g[4].append(satir(INK, eski_soz, "20 dk", "🟡", "Eski ünite tekrarı: 10 soru"))
    if tam_deneme:
        g[5] += [satir(DENEME, "LGS Deneme (90 soru)", "155 dk", "⚪", "Sözel 75 dk + sayısal 80 dk, gerçek sınav koşullarında"),
                 satir(TEKRAR, "Deneme analizi", "45 dk", "⚪", "Her yanlışın konusunu ve nedenini (bilgi / dikkat / süre) yaz")]
    else:
        g[5] += [satir(DENEME, "Branş denemesi: Matematik + Fen + Türkçe", "1 sa", "⚪", "İşlenen konulardan 20'şer soru"),
                 satir(TEKRAR, "Yanlış defteri", "30 dk", "⚪", "Haftanın yanlışlarını çözümüyle deftere geçir")]
    g[6] += [satir(TEKRAR, "Haftalık tekrar", "1 sa", "⚪", "Bu haftanın 6 dersinden özet + yanlış defteri"),
             satir(OKUMA, "Kitap okuma", "30 dk", "⚪", "Paragraf hızı için her gün okuma alışkanlığı")]
    return g

def tatil_hafta(n):
    m = islenen(MAT, n); f = islenen(FEN, n); t = islenen(TR, n)
    g = [[] for _ in range(7)]
    g[0] += [satir(MAT, m[0], "1 sa", "🔴", "Dönem tekrarı: 30 soru"), satir(MAT, m[1 % len(m)], "1 sa", "🔴", "Dönem tekrarı: 30 soru"), paragraf(20, "25 dk")]
    g[1] += [satir(FEN, f[0], "1 sa", "🔴", "Dönem tekrarı: 30 soru"), satir(FEN, f[1 % len(f)], "1 sa", "🔴", "Dönem tekrarı: 30 soru"), satir(INK, islenen(INK, n)[0], "30 dk", "🟠", "Ünite tekrarı")]
    g[2] += [satir(DENEME, "LGS Deneme (90 soru)", "155 dk", "⚪", "Ara tatil denemesi 1"), satir(TEKRAR, "Deneme analizi", "45 dk", "⚪", "")]
    g[3] += [satir(MAT, m[2 % len(m)], "1 sa", "🔴", "Dönem tekrarı: 30 soru"), satir(TR, t[0], "45 dk", "🔴", "Dil bilgisi tekrarı"), satir(ING, islenen(ING, n)[0], "30 dk", "🟠", "Kelime tekrarı")]
    g[4] += [satir(FEN, f[2 % len(f)], "1 sa", "🔴", "Dönem tekrarı: 30 soru"), satir(TR, t[1 % len(t)], "45 dk", "🔴", "Dil bilgisi tekrarı"), satir(DIN, islenen(DIN, n)[0], "30 dk", "🟠", "Ünite tekrarı")]
    g[5] += [satir(DENEME, "LGS Deneme (90 soru)", "155 dk", "⚪", "Ara tatil denemesi 2"), satir(TEKRAR, "Deneme analizi + yanlış defteri", "1 sa", "⚪", "")]
    g[6] += [satir(DINLEN, "Dinlenme", "—", "⚪", "Ara tatilin son günü: dinlen, yeni haftaya hazırlan")]
    return g

def toplu_tekrar(n, gunluk, deneme_gunleri, etiket, sure_ana="1 sa"):
    """Her gün: 1 Matematik + 1 Fen + Türkçe + 1 sözel konu tekrarı, konular sırayla döner."""
    # İnkılap, Din, İngilizce sırayla karışık: kısa kamplarda hiçbiri dışarıda kalmasın
    kaynak = [[(d, k) for k in islenen(d, n)] for d in (INK, DIN, ING)]
    sozel = []
    for i in range(max(len(x) for x in kaynak)):
        for x in kaynak:
            if i < len(x):
                sozel.append(x[i])
    m, f, t = islenen(MAT, n), islenen(FEN, n), [k for k in islenen(TR, n) if k != "Paragrafta Anlam"]
    g = [[] for _ in range(7)]
    sayac = gunluk
    for gi in range(7):
        if gi == 6:
            g[gi] += [satir(TEKRAR, "Haftalık tekrar + yanlış defteri", "1.5 sa", "⚪", etiket), satir(OKUMA, "Kitap okuma", "30 dk", "⚪", "")]
            continue
        if gi in deneme_gunleri:
            g[gi] += [satir(DENEME, "LGS Deneme (90 soru)", "155 dk", "⚪", etiket),
                      satir(TEKRAR, "Deneme analizi", "45 dk", "⚪", "Yanlış konuları ertesi günün tekrarına ekle")]
            continue
        i = sayac; sayac += 1
        g[gi] += [satir(MAT, m[i % len(m)], sure_ana, "🔴", f"{etiket}: konu özeti + 30 soru"),
                  satir(FEN, f[i % len(f)], sure_ana, "🔴", f"{etiket}: konu özeti + 25 soru"),
                  satir(TR, t[i % len(t)], "30 dk", "🔴", f"{etiket}: 20 soru") if t else paragraf(20, "25 dk"),
                  paragraf(20, "25 dk")]
        so = sozel[i % len(sozel)]
        g[gi].append(satir(so[0], so[1], "30 dk", "🟠", f"{etiket}: 15 soru"))
    return g

def final_hafta(n):
    g = [[] for _ in range(7)]
    g[0] += [satir(DENEME, "Son LGS denemesi", "155 dk", "⚪", "Sınav saatinde (09.30) başla"), satir(TEKRAR, "Deneme analizi", "45 dk", "⚪", "")]
    g[1] += [satir(MAT, "Geometrik Cisimler", "45 dk", "🔴", "Formül kartları: alan–hacim"), satir(FEN, "Basit Makineler", "45 dk", "🔴", "Kavram kartları"), paragraf(20, "25 dk")]
    g[2] += [satir(MAT, "Üslü İfadeler", "30 dk", "🔴", "Kural tekrarı, hafif soru"), satir(FEN, "DNA ve Genetik Kod", "30 dk", "🔴", "Kavram haritası"), satir(INK, "Millî Bir Destan: Ya İstiklal Ya Ölüm", "30 dk", "🟠", "Kronoloji tekrarı")]
    g[3] += [satir(TEKRAR, "Yanlış defteri son okuma", "1 sa", "⚪", "Yeni soru çözme, yalnızca oku"), paragraf(15, "20 dk")]
    g[4] += [satir(TEKRAR, "Hafif tekrar", "45 dk", "⚪", "Kendine güven: bildiklerini gözden geçir")]
    g[5] += [satir(DINLEN, "Dinlenme", "—", "⚪", "Sınav belgesi, kimlik, kalem hazırla; erken uyu")]
    g[6] += [satir(HEDEF, "LGS Merkezî Sınav – 13 Haziran 2027", "—", "⚪", "Sözel ve sayısal oturum. Başarılar!")]
    return g

def tr_upper(metin):
    return metin.replace("i", "İ").replace("ı", "I").upper()

def tema(n):
    if n in ARA_TATIL: return ARA_TATIL[n] + " · TEKRAR VE DENEME"
    if n in YARIYIL: return "YARIYIL TATİLİ · 1. DÖNEM TEKRAR KAMPI"
    if n in DONEM_SONU: return "1. DÖNEM GENEL TEKRAR"
    if n in KAMP: return f"LGS KAMPI {n - 34}/4 · DENEME + TEKRAR"
    if n == FINAL: return "LGS HAFTASI"
    ek = " · KONULAR TAMAM" if n in KONU_BITIS else ""
    fen = tr_upper(K[FEN][n][0]) if n in K[FEN] else "1. DÖNEM FEN TEKRARI"
    return f"{tr_upper(K[MAT][n][0])} · {fen}{ek}"

def hafta(n):
    if n in ARA_TATIL: g = tatil_hafta(n)
    elif n in YARIYIL: g = toplu_tekrar(n, (n - 20) * 5, {2, 5}, "Yarıyıl tekrar kampı", "1 sa")
    elif n in DONEM_SONU: g = toplu_tekrar(n, (n - 18) * 3 + 7, {5}, "Dönem sonu tekrarı", "40 dk")
    elif n in KAMP: g = toplu_tekrar(n, (n - 35) * 4, {2, 5}, "LGS kampı", "50 dk")
    elif n == FINAL: g = final_hafta(n)
    else: g = normal_hafta(n)
    # dönem sonu haftasında okul açık: blok sayısını hafiflet
    if n in DONEM_SONU:
        for gi in range(5):
            if g[gi] and g[gi][0]["ders"] != DENEME:
                g[gi] = g[gi][:3]
    return {"week": n, "title": f"{tarih_araligi(n)} · {tema(n)}",
            "days": [{"gun": GUNLER[i], "dersler": g[i]} for i in range(7)]}

PROGRAM = {
  "id": "lgs_yillik",
  # Düzey etiketi (L.2). program_duzeyi_migration.sql veritabanındaki
  # satıra aynı değerleri yazıyor; burası koddaki yedek için.
  "sinavlar": ["LGS"],
  "siniflar": ["8"],
  "title": "🎯 LGS Yıllık Program",
  "subtitle": "8. Sınıf · 2026-2027 · 39 Hafta",
  "description": ("14 Eylül 2026'dan 13 Haziran 2027 LGS'ye kadar okul müfredatıyla paralel giden "
                  "tam yıl programı. Matematik, Fen ve Türkçe her hafta iki seans; İnkılap, Din ve "
                  "İngilizce birer seans; her gün paragraf. Ara tatiller ve yarıyıl tekrar haftası, "
                  "konular 9 Mayıs'ta bitiyor, son 5 hafta deneme kampı. Hafta başlıklarında tarih var: "
                  "yıl ortasında başlayan öğrenciye o haftadan itibaren aktarın."),
  "weeks": [hafta(n) for n in range(1, HAFTA_SAYISI + 1)],
}

# --- Denetim -----------------------------------------------------------------
gecerli = {MAT, FEN, TR, INK, DIN, ING}
for w in PROGRAM["weeks"]:
    assert len(w["days"]) == 7
    for d in w["days"]:
        for s in d["dersler"]:
            if s["ders"] in gecerli:
                assert s["konu"] in TUM_KONULAR[s["ders"]] + (["Paragrafta Anlam"] if s["ders"] == TR else []), (w["week"], s)
for ders, konular in TUM_KONULAR.items():
    kullanilan = {s["konu"] for w in PROGRAM["weeks"] for d in w["days"] for s in d["dersler"] if s["ders"] == ders}
    eksik = set(konular) - kullanilan
    assert not eksik, (ders, eksik)

satir_say = sum(len(d["dersler"]) for w in PROGRAM["weeks"] for d in w["days"])

# --- Çıktılar ----------------------------------------------------------------
js = ("// 8. sınıf LGS yıllık programı (2026-2027) — ÜRETİLMİŞ DOSYA, elle düzenlemeyin.\n"
      "// Kaynak: araclar/lgs_yillik_program.py  →  python3 araclar/lgs_yillik_program.py\n"
      "// Aynı içerik lgs_yillik_program_migration.sql ile study_programs'a da yazılıyor.\n"
      "// Paket boyutu için sıkıştırılmış: her hafta tek satır.\n"
      "export const LGS_YILLIK = {\n"
      + "".join(f"  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)},\n"
                for k, v in PROGRAM.items() if k != "weeks")
      + "  \"weeks\": [\n"
      + ",\n".join("    " + json.dumps(w, ensure_ascii=False, separators=(",", ":")) for w in PROGRAM["weeks"])
      + "\n  ]\n};\n")
open(os.path.join(KOK, "src/lib/lgsYillikProgram.js"), "w", encoding="utf-8").write(js)

icerik = json.dumps({"weeks": PROGRAM["weeks"]}, ensure_ascii=False, separators=(",", ":"))
assert "$icerik$" not in icerik
q = lambda s: s.replace("'", "''")
sql = f"""-- ============================================================
-- Migration: 8. sınıf LGS yıllık programı (2026-2027) → study_programs
--
-- ÜRETİLMİŞ DOSYA: araclar/lgs_yillik_program.py
-- Hazır program (hazir = true): her kurumdaki koç görür, silinemez,
-- kopyalanıp düzenlenebilir. Atama anında içerik kopyalandığı için
-- yeniden çalıştırmak devam eden öğrencilerin planını BOZMAZ.
--
-- {HAFTA_SAYISI} hafta · {satir_say} satır · 14 Eylül 2026 – 13 Haziran 2027
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- ============================================================

INSERT INTO study_programs (kod, title, subtitle, description, icerik, hazir) VALUES (
  '{PROGRAM['id']}',
  '{q(PROGRAM['title'])}',
  '{q(PROGRAM['subtitle'])}',
  '{q(PROGRAM['description'])}',
  $icerik${icerik}$icerik$::jsonb,
  true
)
ON CONFLICT (kod) DO UPDATE SET
  title = EXCLUDED.title, subtitle = EXCLUDED.subtitle,
  description = EXCLUDED.description, icerik = EXCLUDED.icerik
WHERE study_programs.hazir = true;

-- Doğrulama:
--   SELECT kod, title, jsonb_array_length(icerik->'weeks') AS hafta
--   FROM study_programs WHERE kod = '{PROGRAM['id']}';   -- beklenen: {HAFTA_SAYISI}
"""
open(os.path.join(KOK, "lgs_yillik_program_migration.sql"), "w", encoding="utf-8").write(sql)
print(f"{HAFTA_SAYISI} hafta, {satir_say} satır yazıldı")
