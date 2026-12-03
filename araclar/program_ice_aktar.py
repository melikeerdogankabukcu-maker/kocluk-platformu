"""Hazır çalışma programlarını Markdown dosyalarından study_programs'a çevirir.

    python araclar/program_ice_aktar.py                  # RAPOR (varsayılan)
    python araclar/program_ice_aktar.py --sql DOSYA      # göç SQL'i yaz

Seçenekler
    --kaynak KLASOR   Markdown dosyalarının klasörü
    --mufredat DOSYA  exam_topics tohumu (varsayılan exam_topics_migration.sql)
    --esik SAYI       müfredat eşleşmesi için en az puan (varsayılan 0.34)
    --eslesmeyen      yalnız eşleşmeyen maddeleri listele

── NEDEN BETİK, NEDEN ELLE YAZILMIŞ SQL DEĞİL ────────────────────
Altı dosya, 28 hafta, 262 konu maddesi. Elle JSON yazmak bir kerelik
bir iş gibi görünüyor ama dosyalar kullanıcının kendi hazırladığı
içerik ve değişmeye devam edecek. Betik, dosya değişince göçün
yeniden üretilebilmesi demek; elle yazılmış JSON, ikinci sürümde
baştan yazmak demekti.

── ALTI PROGRAM AYRI DURUYOR ─────────────────────────────────────
Dosyalar tek derslik olduğu için dosya başına bir program çıkıyor.
Rotasyon tablosundan birleşik program türetme işi yapılmıyor: koç
(ya da koçsuz öğrenci) hangi dersi isterse onu atıyor. Dosyaların
başındaki "Fen Dersleri Rotasyon Takvimi" bu yüzden okunmuyor —
o tablo altı programın nasıl birlikte kullanılacağını anlatıyor,
programın kendi içeriği değil.

── MUTLAK TARİHLER ATILIYOR ──────────────────────────────────────
Dosyalar "14 Ekim 2026 – 30 Nisan 2027" ve "Hafta 1–2 | 14–27 Ekim"
diyor. Bu tarihler SQL'e girmiyor. `icerik` hafta numarasıyla
çalışıyor ve gerçek tarih atama anında hesaplanıyor
(baslangic + (hafta-1)*7 + günIndeksi, bkz. lib/studyPrograms.js).
Sabit tarih yazılsaydı program gelecek sene çöpe giderdi.

Hafta aralığının tarih etiketi ("14–27 Ekim") yine de blok başlığı
olarak taşınıyor: hangi konuların birlikte çalışılacağını gösteriyor
ve kullanıcının dosyasındaki bağlamı koruyor.

── GÜN İNDEKSİ KRİTİK ────────────────────────────────────────────
`icerik.weeks[].days[]` DİZİ SIRASI tarihe çevriliyor: days[0] atama
başlangıcı, days[1] bir sonraki gün... `gun` alanı yalnız etiket.
Yani "Pzt–Çar–Cum" çalışan bir ders için günler 0, 2, 4
indekslerinde olmalı; aradaki günler BOŞ `dersler` listesiyle
duruyor. Üç günü dizinin başına koymak onları Pzt–Sal–Çar yapardı.

── MÜFREDATA BAĞLAMA ─────────────────────────────────────────────
Konu adı exam_topics'teki bir kazanıma bağlanmazsa program yalnızca
bir metin listesi olur: ilerleme işlenmez, konu analizine girmez.
Dosyadaki başlıklar müfredatla örtüşüyor ama birebir değil
("Fizik bilimine giriş, ölçme ve birimler (SI sistemi...)" →
"Fizik Bilimine Giriş").

Eşleştirme iki aşamalı: önce EL İLE yazılmış sözlük (ELLE_ESLEME),
sonra kalanlar için simge örtüşmesi. Otomatik eşleşme tek başına
yeterli değil — "Dinamik" ile "Kuvvet ve hareket" hiçbir ortak
kelime taşımıyor ama aynı kazanım. Betik eşleşmeyenleri raporluyor;
sözlüğe eklenmesi gereken satırlar oradan okunuyor.
"""

import argparse
import glob
import io
import json
import os
import re
import sys
import unicodedata

# ── Dosya adındaki ders → exam_topics.subject ────────────────────
# AYT'de ders adı değişebiliyor: TYT TÜRKÇE / AYT EDEBİYAT aynı
# dosyada. O yüzden eşleme bölüm başlığındaki adla yapılıyor.
DERS_ADI = {
    "FİZİK": "Fizik",
    "KİMYA": "Kimya",
    "BİYOLOJİ": "Biyoloji",
    "MATEMATİK": "Matematik",
    "GEOMETRİ": "Geometri",
    "TÜRKÇE": "Türkçe",
    "EDEBİYAT": "Edebiyat",
}

# Program adı. Elle yazılı, dosya başlığından türetilmiyor: Python'un
# `.title()`'ı Türkçe bilmiyor ve "FİZİK"i "Fi̇zi̇k" yapıyor (noktalı İ
# küçültülürken araya birleşik nokta giriyor). Simgeler dosyaların
# kendi başlıklarından.
PROGRAM_BASLIGI = {
    "FİZİK":             "⚡ Fizik Çalışma Programı",
    "KİMYA":             "🧪 Kimya Çalışma Programı",
    "BİYOLOJİ":          "🌿 Biyoloji Çalışma Programı",
    "MATEMATİK":         "📐 Matematik Çalışma Programı",
    "GEOMETRİ":          "📐 Geometri Çalışma Programı",
    "TÜRKÇE & EDEBİYAT": "📝 Türkçe ve Edebiyat Çalışma Programı",
}

# Program kodu (study_programs.kod — UNIQUE, göç yeniden çalıştığında
# aynı satırı güncellemek için anahtar).
PROGRAM_KODU = {
    "FİZİK": "hazir-fizik",
    "KİMYA": "hazir-kimya",
    "BİYOLOJİ": "hazir-biyoloji",
    "MATEMATİK": "hazir-matematik",
    "GEOMETRİ": "hazir-geometri",
    "TÜRKÇE & EDEBİYAT": "hazir-turkce-edebiyat",
}

GUNLER = ["PAZARTESİ", "SALI", "ÇARŞAMBA", "PERŞEMBE", "CUMA", "CUMARTESİ", "PAZAR"]

# Dosyadaki "Çalışma günleri" satırından okunan GÜN SAYISI. Serbest
# metin olduğu için kalıpla okunuyor; tanınmayan bir ifade sessizce
# varsayılana düşmüyor, hata veriyor.
GUN_SAYISI = {
    "Haftada ~3 gün": 3,
    "Haftada 6 gün":  6,
    "Haftada 2 gün":  2,
}

# ── HANGİ DERS HANGİ GÜNLERDE ───────────────────────────────────
# 0 = Pazartesi ... 6 = Pazar.
#
# Gün sayısı dosyadan geliyor, GÜNLERİN KENDİSİ buradan. Sebep: dört
# fen dosyası da "rotasyon: Pzt–Çar–Cum" yazıyor. Olduğu gibi
# alınsaydı dört ders de aynı üç güne binerdi — Pazartesi dört fen
# dersi, Salı hiç. Oysa istenen, öğrencinin her fen gününde İKİ ders
# çalışması ve her derse haftada üç gün düşmesi.
#
# Dört ders × 3 gün = 12 ders-günü, altı güne bölününce günde tam 2
# çıkıyor. Yani eşleme zorunlu, tek seçim hangi dersin hangi ikilide
# olduğu: Fizik hesap, Biyoloji okuma ağırlıklı — aynı güne denk
# gelmeleri günü dengeliyor. Kimya ile Geometri öteki güne kalıyor.
#
# Dosyaların başındaki "Fen Dersleri Rotasyon Takvimi" bu yüzden
# okunmuyor: o tablo her derse AYDA ~3 gün veriyor (4 haftada bir
# tekrar), dosyanın kendi "haftada ~3 gün" başlığıyla çelişiyor.
#
# Matematik ve Türkçe rotasyonun parçası değil; günleri dosyada
# açıkça yazdığı gibi. Salı ve Perşembe bu yüzden daha kalabalık
# (2 fen + matematik + Türkçe); dört dersi altı güne başka türlü
# dağıtmak günde 2 fen kuralını bozuyor.
GUN_ATAMASI = {
    "FİZİK":             [0, 2, 4],              # Pzt – Çar – Cum
    "BİYOLOJİ":          [0, 2, 4],
    "KİMYA":             [1, 3, 5],              # Sal – Per – Cmt
    "GEOMETRİ":          [1, 3, 5],
    "MATEMATİK":         [0, 1, 2, 3, 4, 5],     # Pzt–Cmt
    "TÜRKÇE & EDEBİYAT": [1, 3],                 # Sal – Per
}

# ── El ile eşleme ────────────────────────────────────────────────
# (dönem, ders, madde metninin ilk 40 hanesi) → (sınav, kazanım)
#
# Yalnız otomatik eşleşmenin yetmediği maddeler burada; liste
# `--eslesmeyen` raporundan büyüyor. Değerin sınav türünü de taşıması
# şart: madde TYT döneminde çalışılıyor olsa da kazanım müfredatta
# AYT'de durabiliyor (ör. "Serbest düşme ve atış hareketleri" →
# AYT "Atışlar").
#
# None = MÜFREDATTA KARŞILIĞI YOK, bilerek boş bırakıldı. Yakın
# görünen bir kazanıma bağlamak konu analizini kirletirdi: öğrenci
# "Konikler" çalışırken "Çemberin Analitiği" ilerlemesi artardı ve
# o ilerleme yanlış olurdu. Bu satırlar exam_topics'teki gerçek
# boşlukları gösteriyor — müfredata eklenirlerse buraya bağlanırlar.
ELLE_ESLEME = {
    # ── Fizik ──
    ("TYT", "Fizik", "Sürtünme kuvveti"):            ("TYT", "Dinamik"),
    ("TYT", "Fizik", "Serbest düşme"):               ("AYT", "Atışlar"),
    ("TYT", "Fizik", "Seri-paralel devreler"):       ("TYT", "Elektrik"),
    ("TYT", "Fizik", "Elektrostatiğe giriş"):        ("TYT", "Elektrik"),
    ("TYT", "Fizik", "Manyetizma:"):                 ("TYT", "Manyetizma"),
    ("TYT", "Fizik", "Elektromanyetik indüksiyon"):  ("AYT", "İndüksiyon, Alternatif Akım ve Transformatörler"),
    ("AYT", "Fizik", "Kuvvet ve hareket (ileri)"):   ("AYT", "Newton’un Hareket Yasaları"),
    ("AYT", "Fizik", "Manyetik kuvvet ve tork"):     ("AYT", "Manyetik Alan ve Manyetik Kuvvet"),
    ("AYT", "Fizik", "Transformatörler"):            ("AYT", "İndüksiyon, Alternatif Akım ve Transformatörler"),
    ("AYT", "Fizik", "Dalgalar ileri"):              ("AYT", "Dalga Mekaniği ve Elektromanyetik Dalgalar"),
    ("AYT", "Fizik", "Kırılma, tam iç yansıma"):     ("TYT", "Optik"),
    ("AYT", "Fizik", "Atom modelleri"):              ("AYT", "Atom Fiziğine Giriş ve Radyoaktivite"),

    # ── Biyoloji ──
    ("TYT", "Biyoloji", "Bilimsel yöntem"):          ("TYT", "Canlıların Ortak Özellikleri"),
    ("TYT", "Biyoloji", "Hücre bölünmesi"):          ("TYT", "Mitoz ve Eşeysiz Üreme"),
    ("TYT", "Biyoloji", "Hücre döngüsü"):            ("TYT", "Mitoz ve Eşeysiz Üreme"),
    ("TYT", "Biyoloji", "Mitozun önemi"):            ("TYT", "Mitoz ve Eşeysiz Üreme"),
    ("TYT", "Biyoloji", "Monohibrit"):               ("TYT", "Kalıtım"),
    ("TYT", "Biyoloji", "Kan grupları"):             ("TYT", "Kalıtım"),
    ("TYT", "Biyoloji", "Canlı çeşitliliği"):        ("TYT", "Canlıların Sınıflandırılması"),
    ("TYT", "Biyoloji", "Virüsler"):                 ("TYT", "Canlıların Sınıflandırılması"),
    ("TYT", "Biyoloji", "Bitkiler alemi"):           ("AYT", "Bitki Biyolojisi"),
    ("AYT", "Biyoloji", "Biyolojik moleküller"):     ("TYT", "Canlıların Temel Bileşenleri"),
    ("AYT", "Biyoloji", "Enzimler"):                 ("TYT", "Canlıların Temel Bileşenleri"),
    ("AYT", "Biyoloji", "DNA yapısı"):               ("AYT", "Nükleik Asitler"),
    ("AYT", "Biyoloji", "Gen ifadesi"):              ("AYT", "Genetik Şifre ve Protein Sentezi"),
    ("AYT", "Biyoloji", "Mayoz bölünme"):            ("TYT", "Mayoz ve Eşeyli Üreme"),
    ("AYT", "Biyoloji", "Kalıtım ileri"):            ("TYT", "Kalıtım"),
    ("AYT", "Biyoloji", "Mutasyon"):                 ("TYT", "Kalıtım"),
    # 3 Aralık'ta mufredat_surumu_migration.sql ile eklendi.
    ("AYT", "Biyoloji", "Biyoteknoloji"):            ("AYT", "Biyoteknoloji ve Genetik Mühendisliği"),
    ("AYT", "Biyoloji", "Evrim"):                    ("AYT", "Evrim"),

    # ── Geometri ──
    ("TYT", "Geometri", "Temel kavramlar"):          ("TYT", "Doğruda Açılar"),
    ("TYT", "Geometri", "Açı çeşitleri"):            ("TYT", "Doğruda Açılar"),
    ("TYT", "Geometri", "Açı ölçümü"):               ("TYT", "Doğruda Açılar"),
    ("TYT", "Geometri", "Üçgen alan formülleri"):    ("TYT", "Üçgende Alan"),
    ("TYT", "Geometri", "Üçgende eşlik"):            ("TYT", "Üçgende Benzerlik"),
    ("TYT", "Geometri", "Benzerlik oranı"):          ("TYT", "Üçgende Benzerlik"),
    ("TYT", "Geometri", "Düzgün çokgenler"):         ("TYT", "Çokgenler"),
    ("TYT", "Geometri", "Dörtgenler:"):              ("TYT", "Dörtgenler"),
    ("TYT", "Geometri", "Çevre açısı"):              ("TYT", "Çemberde Açı"),
    ("TYT", "Geometri", "Teğet-kiriş"):              ("TYT", "Çemberde Açı"),
    ("TYT", "Geometri", "Çembere içten"):            ("TYT", "Çember ve Daire"),
    ("TYT", "Geometri", "Piramit"):                  ("TYT", "Katı Cisimler"),
    ("TYT", "Geometri", "Koordinat geometrisine"):   ("TYT", "Noktanın Analitiği"),
    ("AYT", "Geometri", "Çemberin analitik"):        ("AYT", "Çemberin Analitiği"),
    ("AYT", "Geometri", "Doğru-çember"):             ("AYT", "Çemberin Analitiği"),
    ("AYT", "Geometri", "Çembere dışarıdan"):        ("AYT", "Çemberde Uzun"),
    ("AYT", "Geometri", "Analitik üçgen"):           ("AYT", "Analitik Geometri"),
    ("AYT", "Geometri", "Koordinat geometrisi opt"): ("AYT", "Analitik Geometri"),
    # 3 Aralık'ta mufredat_surumu_migration.sql ile eklendi.
    ("AYT", "Geometri", "Vektörler:"):               ("AYT", "Vektörler"),
    ("AYT", "Geometri", "Vektörle alan"):            ("AYT", "Vektörler"),
    ("AYT", "Geometri", "İkinci derece eğriler"):    ("AYT", "Konikler"),
    ("AYT", "Geometri", "Konikler (devam)"):         ("AYT", "Konikler"),
    ("AYT", "Geometri", "Karmaşık sayıların"):       ("AYT", "Karmaşık Sayıların Geometrik Yorumu"),

    # ── Matematik ──
    # "Fonskiyonlar" ve "Logoritma" tohumdaki yazımıyla: kazanım adı
    # birebir eşleşmeli, düzeltmek burada değil müfredatta yapılır.
    ("TYT", "Matematik", "Sayılar:"):                ("TYT", "Temel Kavramlar"),
    ("TYT", "Matematik", "Cebirsel ifadeler"):       ("TYT", "Çarpanlara Ayırma"),
    ("TYT", "Matematik", "1. dereceden bir"):        ("TYT", "Denklem Çözme"),
    ("TYT", "Matematik", "Küme teorisi"):            ("TYT", "Kümeler – Kartezyen Çarpım"),
    ("TYT", "Matematik", "Fonksiyonlar:"):           ("TYT", "Fonskiyonlar"),
    ("TYT", "Matematik", "Bileşke ve ters"):         ("TYT", "Fonskiyonlar"),
    ("AYT", "Matematik", "2. dereceden fonksiyon"):  ("AYT", "Parabol"),
    ("AYT", "Matematik", "Logaritma"):               ("AYT", "Logoritma"),
    ("AYT", "Matematik", "Türevin geometrik"):       ("AYT", "Türev"),
    # 3 Aralık'ta mufredat_surumu_migration.sql ile eklendi.
    ("AYT", "Matematik", "Matrisler"):               ("AYT", "Matrisler ve Determinantlar"),
    ("AYT", "Matematik", "Analitik geometri"):       ("AYT", "Analitik Geometri"),

    # ── Türkçe & Edebiyat ──
    ("TYT", "Türkçe", "Denotasyon"):                 ("TYT", "Sözcükte Anlam"),
    ("TYT", "Türkçe", "Sözcük türetme"):             ("TYT", "Sözcükte Yapı/Ekler"),
    ("TYT", "Türkçe", "Fiil çekim ekleri"):          ("TYT", "Fiilde Anlam (Kip-Kişi-Yapı)"),
    ("TYT", "Türkçe", "Fiilimsiler"):                ("TYT", "Fiilimsi"),
    ("TYT", "Türkçe", "Nesne (belirtili"):           ("TYT", "Cümlenin Ögeleri"),
    ("TYT", "Türkçe", "Paragrafta anlam"):           ("TYT", "Paragrafta Anlatım Teknikleri"),
    ("TYT", "Türkçe", "Paragrafın konusu"):          ("TYT", "Paragrafta Konu-Ana Düşünce"),
    ("AYT", "Edebiyat", "Servet-i Fünûn"):           ("AYT", "Servetifünun ve Fecriati Edebiyatı"),
    ("AYT", "Edebiyat", "Fecr-i Âtî"):               ("AYT", "Servetifünun ve Fecriati Edebiyatı"),
    ("AYT", "Edebiyat", "Deneme, makale"):           ("AYT", "Edebi Metinler (Düzyazı)"),
    ("AYT", "Edebiyat", "Metin türleri"):            ("AYT", "Edebi Metinler (Düzyazı)"),

    # ── Kimya ──
    ("TYT", "Kimya", "Maddenin sınıflandırılması"):  ("TYT", "Karışımlar"),
    ("TYT", "Kimya", "Atom modelleri"):              ("TYT", "Atom ve Periyodik Sistem"),
    ("TYT", "Kimya", "Atomun yapısı"):               ("TYT", "Atom ve Periyodik Sistem"),
    ("TYT", "Kimya", "Periyodik tablo"):             ("TYT", "Atom ve Periyodik Sistem"),
    ("TYT", "Kimya", "Kimyasal bağlar:"):            ("TYT", "Kimyasal Türler Arası Etkileşimler"),
    ("TYT", "Kimya", "Moleküller arası kuvvetler"):  ("TYT", "Kimyasal Türler Arası Etkileşimler"),
    ("TYT", "Kimya", "Mol kavramı"):                 ("TYT", "Kimyasal Hesaplamalar"),
    ("TYT", "Kimya", "Nötralizasyon"):               ("TYT", "Asit, Baz ve Tuz"),
    ("TYT", "Kimya", "Derişim türleri"):             ("TYT", "Karışımlar"),
    ("TYT", "Kimya", "Seyreltme"):                   ("TYT", "Karışımlar"),
    ("TYT", "Kimya", "Termokimya:"):                 ("AYT", "Kimyasal Tepkimelerde Enerji"),
    ("AYT", "Kimya", "Elektron dizilimi"):           ("AYT", "Modern Atom Teorisi"),
    ("AYT", "Kimya", "Periyodik özellikler"):        ("AYT", "Modern Atom Teorisi"),
    ("AYT", "Kimya", "Kimyasal bağlar ileri"):       ("TYT", "Kimyasal Türler Arası Etkileşimler"),
    ("AYT", "Kimya", "Molekül geometrisi"):          ("TYT", "Kimyasal Türler Arası Etkileşimler"),
    ("AYT", "Kimya", "Difüzyon"):                    ("AYT", "Gazlar"),
    ("AYT", "Kimya", "Çözelti kimyası ileri"):       ("AYT", "Çözeltiler"),
    ("AYT", "Kimya", "Reaksiyon mekanizması"):       ("AYT", "Kimyasal Tepkimelerde Hız"),
    ("AYT", "Kimya", "Kimyasal denge ileri"):        ("AYT", "Kimyasal Tepkimelerde Denge"),
    ("AYT", "Kimya", "pH ve pOH"):                   ("AYT", "Asit-Baz Dengesi"),
    ("AYT", "Kimya", "Elektrokimya:"):               ("AYT", "Kimya ve Elektrik"),
    ("AYT", "Kimya", "Elektroliz"):                  ("AYT", "Kimya ve Elektrik"),
    ("AYT", "Kimya", "Termokimya ileri"):            ("AYT", "Kimyasal Tepkimelerde Enerji"),
    ("AYT", "Kimya", "Serbest enerji"):              ("AYT", "Kimyasal Tepkimelerde Enerji"),
    ("AYT", "Kimya", "Hidrokarbonlar"):              ("AYT", "Organik Kimya"),
    ("AYT", "Kimya", "Doğal polimerler"):            ("AYT", "Organik Kimya"),
}


# Hangi sözlük anahtarları gerçekten bir maddeye denk geldi.
# --dogrula bunu kullanıyor.
ELLE_KULLANIM = set()


def tr_kucuk(s):
    return s.replace("I", "ı").replace("İ", "i").lower()


def simgeler(s):
    """Metni karşılaştırılabilir simge kümesine çevirir."""
    s = tr_kucuk(s)
    # Parantez içi açıklama ("(SI sistemi, ölçüm hataları)") konuyu
    # tarif ediyor, adlandırmıyor: eşleşmeyi saptırıyor, atılıyor.
    s = re.sub(r"\([^)]*\)", " ", s)
    # Aksanları düşür: "ölçme" ~ "olcme". Türkçe'de ı/i ayrımı
    # anlamlı ama müfredat ile dosya arasındaki fark yazım farkı.
    s = "".join(c for c in unicodedata.normalize("NFKD", s)
                if not unicodedata.combining(c))
    s = re.sub(r"[^a-z0-9ıi ]+", " ", s)
    kume = {p for p in s.split() if len(p) > 2 and p not in DURAK}
    return kume


DURAK = {
    "ve", "ile", "icin", "gibi", "bir", "the", "ileri", "duzey", "temel",
    "genel", "giris", "konu", "konular", "uygulama", "uygulamalar",
    "problem", "problemler", "soru", "sorular", "cozum", "cozumu",
    "tekrar", "karma", "bankasi", "deneme", "analizi", "eksik",
}


def puan(madde, kazanim):
    """Kazanım ile madde metninin örtüşme puanı: ortak² / kazanım.

    Yön önemli: kazanım ADI kısa ("Dalgalar"), madde metni uzun
    ("Dalgalar ve ses: frekans, dalga boyu, hız, yansıma"). Ortak
    simge / kazanım simgesi oranı, ortak / birleşim oranından çok
    daha iyi ayırıyor — ikincisinde uzun madde metni her kazanımı
    cezalandırıyordu.

    ── NEDEN ORTAĞIN KARESİ ──────────────────────────────────────
    Düz oran (ortak/kazanım) tek kelimelik kazanımları ödüllendiriyor
    ve ÖZGÜL olanı eziyordu. "Basit harmonik hareket (SHM)" maddesi:

        "Hareket"                → 1/1 = 1.00   ← kazanıyordu
        "Basit Harmonik Hareket" → 3/3 = 1.00   ← eşit, sırada sonra

    İkisi de 1.00 ve ilk bulunan kazanıyordu. Aynı hata "Sabit ivmeli
    hareket"i de "Hareket"e bağlıyordu ("Bir Boyutta Sabit İvmeli
    Hareket" 3/4 = 0.75 ile geride kalıyordu). Ortak simge sayısının
    karesi bu dengeyi çeviriyor: eşleşen kelime sayısı arttıkça puan
    hızla büyüyor, yani "üç kelimesi de tutan uzun kazanım", "tek
    kelimesi tutan kısa kazanımdan" önce geliyor.

        "Hareket"                → 1²/1 = 1.00
        "Basit Harmonik Hareket" → 3²/3 = 3.00   ← doğru olan
    """
    k = simgeler(kazanim)
    if not k:
        return 0.0
    ortak = len(k & simgeler(madde))
    return ortak * ortak / len(k)


def mufredati_oku(yol):
    """exam_topics tohumundan (sınav, ders) → [konu] çıkarır."""
    metin = io.open(yol, encoding="utf-8").read()
    out = {}
    # İki satır biçimi var ve ikisi de okunmalı:
    #   ('TYT', 'Fizik', 'Basınç', ...)                 — ilk tohum
    #   ('2027', 'AYT', 'Geometri', 'Konikler', ...)     — sürümlü göç
    # Başta dört haneli bir yıl varsa atlanıyor; müfredat sürümü bu
    # betiğin işi değil, kazanım ADININ var olup olmadığı önemli.
    for sinav, ders, konu in re.findall(
            r"\((?:'[0-9]{4}',\s*)?'(TYT|AYT)',\s*'([^']*)',\s*'((?:[^']|'')*)'", metin):
        out.setdefault((sinav, ders), []).append(konu.replace("''", "'"))
    return out


def dosyayi_ayristir(yol):
    """Markdown → {ders, gunler, bloklar:[...]}"""
    metin = io.open(yol, encoding="utf-8").read()

    bas = re.search(r"^# .*?([A-ZÇĞİÖŞÜ&][A-ZÇĞİÖŞÜ&\s]*?)\s+ÇALIŞMA PROGRAMI",
                    metin, re.M)
    if not bas:
        raise SystemExit("Başlık okunamadı: " + yol)
    dosyaDersi = bas.group(1).strip()

    g = re.search(r"\*\*Çalışma günleri:\*\*\s*(.+?)\s*$", metin, re.M)
    if not g:
        raise SystemExit("Çalışma günleri satırı yok: " + yol)
    gunMetni = g.group(1).strip()
    sayi = next((v for k, v in GUN_SAYISI.items() if k in gunMetni), None)
    if sayi is None:
        raise SystemExit("Çalışma günleri tanınmadı (%s): %s" % (gunMetni, yol))

    gunler = GUN_ATAMASI.get(dosyaDersi)
    if gunler is None:
        raise SystemExit("Gün ataması yok: %s" % dosyaDersi)
    # Gün SAYISI dosyadan, günlerin kendisi GUN_ATAMASI'ndan. İkisi
    # ayrışırsa sessizce birini seçmek yanlış: dosya "haftada 2 gün"
    # derken programa 3 gün koymak, dosyayı yazan kişinin kararını
    # sessizce değiştirmek olurdu.
    if len(gunler) != sayi:
        raise SystemExit("Gün sayısı uyuşmuyor (%s): dosya %d, atama %d"
                         % (dosyaDersi, sayi, len(gunler)))

    hedef = re.search(r"\*\*Hedef:\*\*\s*(.+?)\s*$", metin, re.M)

    # ── GÜNLÜK SORU HEDEFİ ────────────────────────────────────────
    # Dosyanın sonundaki "Günlük Hedefler" tablosu. Konu düşmeyen
    # çalışma günlerine bu hedefle bir soru çözümü adımı konuyor —
    # uydurma değil, dosyanın kendi yazdığı hedef. Etiket dosyaya göre
    # değişiyor ("TYT dönemi", "TYT Türkçe dönemi"), o yüzden yalnız
    # TYT/AYT ile başlaması yetiyor.
    soruHedefi = {}
    for etiket, deger in re.findall(r"^\|\s*(TYT|AYT)[^|]*\|\s*([^|]+?)\s*\|\s*$",
                                    metin, re.M):
        soruHedefi.setdefault(etiket, deger.strip())

    # Bölüm başlıkları sınav türünü ve ders adını veriyor; aradaki
    # her şey o bölümün hafta blokları.
    bolumBasliklari = list(re.finditer(
        r"^## (?:\U0001F4D8|\U0001F4D7)\s*(TYT|AYT)\s+([^—\n]+?)\s*—", metin, re.M))
    if not bolumBasliklari:
        raise SystemExit("TYT/AYT bölümü bulunamadı: " + yol)

    bloklar = []
    for i, b in enumerate(bolumBasliklari):
        sinav = b.group(1)
        dersAdi = b.group(2).strip()
        ders = DERS_ADI.get(dersAdi)
        if not ders:
            raise SystemExit("Ders adı tanınmadı: %s (%s)" % (dersAdi, yol))

        son = bolumBasliklari[i + 1].start() if i + 1 < len(bolumBasliklari) else len(metin)
        govde = metin[b.end():son]

        for h in re.finditer(
                r"^### Hafta (\d+)(?:[–-](\d+))?\s*\|\s*(.+?)\s*$([\s\S]*?)(?=^### |\Z)",
                govde, re.M):
            haftaBas = int(h.group(1))
            haftaSon = int(h.group(2) or h.group(1))
            etiket = h.group(3).strip()
            maddeler = [x.strip() for x in re.findall(r"^- \[ \] (.+?)\s*$", h.group(4), re.M)]
            # "✅" ile başlayan maddeler tekrar/deneme adımları; konu
            # değil ama programın parçası, olduğu gibi taşınıyor.
            if not maddeler:
                continue
            bloklar.append({
                "sinav": sinav, "ders": ders,
                "haftaBas": haftaBas, "haftaSon": haftaSon,
                "etiket": etiket, "maddeler": maddeler,
            })

    return {
        "dosyaDersi": dosyaDersi,
        "hedef": hedef.group(1).strip() if hedef else None,
        "gunMetni": gunMetni,
        "gunler": gunler,
        "soruHedefi": soruHedefi,
        "bloklar": bloklar,
    }


# Konu değil, çalışma adımı olan maddeler. Müfredata bağlanmaları
# gerekmiyor ve zorlanmamalı: "genel tekrar" bir kazanım değil.
# Eşleşmeyen listesinde görünmesinler, yoksa gerçek eksikleri gizler.
ADIM_KALIBI = re.compile(r"^✅|genel tekrar|soru bankası|deneme sınavı|"
                         r"eksik konu|zor soru|hızlı tarama|metin analizi",
                         re.I)


def kazanim_bul(blok, madde, mufredat, esik):
    """Maddeyi bir exam_topics kazanımına bağlar; bulamazsa None.

    ── SINAV TÜRÜ SERBEST, DERS SABİT ────────────────────────────
    İlk hâli kazanımı yalnız maddenin bölümündeki sınav türünde
    arıyordu ve biyolojide eşleşme %38'de kaldı. Sebep: program
    dosyasındaki "TYT BİYOLOJİ" başlığı ÇALIŞMA DÖNEMİNİ anlatıyor,
    konunun müfredattaki sınav türünü değil. TYT döneminde "Sinir
    sistemi" çalışılıyor ama o kazanım exam_topics'te AYT'de duruyor;
    AYT döneminde "Mayoz bölünme" çalışılıyor ama o TYT'de.

    O yüzden arama dersin iki türünde birden yapılıyor; eşit puanda
    maddenin kendi dönemi tercih ediliyor. Eşleşen kaydın sınav türü
    MÜFREDATTAN alınıyor — konu analizi için doğru olan o.
    """
    kullanilan = ELLE_KULLANIM
    # ── ANAHTAR ÖNEK, TAM METİN DEĞİL ─────────────────────────────
    # İlk hâli maddenin ilk 40 hanesini anahtar yapıyordu ve sözlüğe
    # satır eklemek hane saymak demekti: bir karakter kayan anahtar
    # sessizce hiçbir maddeye denk gelmiyor, otomatik (yanlış)
    # eşleşme yerinde kalıyor ve hata hiçbir yerde görünmüyordu.
    # Şimdi anahtar maddenin BAŞINI tanıyan kısa bir önek; en uzun
    # eşleşen önek kazanıyor ("Termokimya:" ile "Termokimya ileri"
    # ayrı satırlar). --dogrula boşa düşen öneki hata sayıyor.
    enUzun, hedef = -1, None
    for (s, d, onek), v in ELLE_ESLEME.items():
        if s == blok["sinav"] and d == blok["ders"] and madde.startswith(onek):
            if len(onek) > enUzun:
                enUzun, hedef = len(onek), v
                kullanilan.add((s, d, onek))
    if enUzun >= 0:
        # None: müfredatta karşılığı yok, bilerek boş. -2.0 bu durumu
        # "aranmadı" (-1.0, çalışma adımı) ve "bulunamadı"dan ayırıyor.
        # inf: raporda EL İLE eşlemeyi otomatik tam puandan ayırıyor.
        return (hedef, float("inf")) if hedef else (None, -2.0)

    if ADIM_KALIBI.search(madde):
        return None, -1.0          # konu değil, çalışma adımı

    # Önce maddenin kendi dönemi; eşit puanda o kazanıyor.
    turler = [blok["sinav"]] + [t for t in ("TYT", "AYT") if t != blok["sinav"]]
    enIyi, enPuan = None, 0.0
    for tur in turler:
        for k in mufredat.get((tur, blok["ders"]), []):
            p = puan(madde, k)
            if p > enPuan:
                enIyi, enPuan = (tur, k), p
    return (enIyi, enPuan) if enPuan >= esik else (None, enPuan)


def rapor(programlar, esik):
    """Kapsama raporu.

    KONU sayısı, çalışma adımlarını (genel tekrar, soru bankası)
    dışarıda bırakıyor: onların müfredatta karşılığı olmaması
    eksiklik değil, doğru davranış. Oran bu yüzden konu üzerinden
    hesaplanıyor — adımları paya katmak kapsamayı olduğundan düşük
    gösterirdi.
    """
    T = K = E = 0
    print("%-20s %-5s %-10s %6s %5s %6s %6s"
          % ("PROGRAM", "DÖNEM", "DERS", "MADDE", "ADIM", "KONU", "EŞLEŞ"))
    for p in programlar:
        for sinav in ("TYT", "AYT"):
            bl = [b for b in p["bloklar"] if b["sinav"] == sinav]
            if not bl:
                continue
            md = [(b, m) for b in bl for m in b["maddeler"]]
            adim = sum(1 for b, m in md if b["eslesme"][m][1] == -1.0)
            konu = len(md) - adim
            es = sum(1 for b, m in md if b["eslesme"][m][0])
            T += len(md); K += konu; E += es
            print("%-20s %-5s %-10s %6d %5d %6d %5d%%"
                  % (p["dosyaDersi"][:20], sinav, bl[0]["ders"], len(md), adim,
                     konu, round(100 * es / konu) if konu else 0))
    print("-" * 64)
    print("%-20s %-5s %-10s %6d %5d %6d %5d%%"
          % ("TOPLAM", "", "", T, T - K, K, round(100 * E / K) if K else 0))
    return K, E


def eslesmeyenleri_yaz(programlar):
    """İki ayrı liste: eklenecek sözlük satırları ve müfredat boşlukları.

    Karıştırılmamaları önemli. İlki yapılacak iş; ikincisi bilinçli bir
    karar ve exam_topics'te gerçek bir eksiği gösteriyor. Tek listede
    dururlarsa ikinci grup her raporda "yapılacak iş" gibi görünür ve
    bir süre sonra ikisine de bakılmaz.
    """
    eksik, bosluk = [], []
    for p in programlar:
        for b in p["bloklar"]:
            for m in b["maddeler"]:
                kazanim, pn = b["eslesme"][m]
                if kazanim or pn == -1.0:
                    continue
                satir = (b["sinav"], b["ders"], m[:40].replace('"', "'"), pn)
                (bosluk if pn == -2.0 else eksik).append(satir)

    if eksik:
        print("\n── SÖZLÜĞE EKLENECEK (%d) ──" % len(eksik))
        for s, d, m, pn in eksik:
            print('    ("%s", "%s", "%s"): ("", ""),   # en iyi puan %.2f'
                  % (s, d, m, pn))

    if bosluk:
        print("\n── MÜFREDATTA KARŞILIĞI OLMAYAN KONULAR (%d) ──" % len(bosluk))
        print("   Bilerek boş. exam_topics'e eklenirlerse sözlüğe bağlanabilirler;")
        print("   yakın bir kazanıma bağlamak konu analizini kirletirdi.")
        for s, d, m, _ in bosluk:
            print("    %-5s %-10s %s" % (s, d, m))


def tum_eslesmeleri_yaz(programlar):
    """Her maddenin hangi kazanıma bağlandığını gözden geçirmek için.

    Otomatik eşleşmeyi denetlemenin tek yolu bu. YANLIŞ bir eşleşme,
    eşleşmemekten kötü: öğrenci bir konuyu çalışırken bambaşka bir
    kazanımın ilerlemesi artar ve kimse farkı göremez.
    """
    for p in programlar:
        print("\n### " + p["dosyaDersi"])
        for b in p["bloklar"]:
            araligi = "" if b["haftaSon"] == b["haftaBas"] else "-%d" % b["haftaSon"]
            print("  [%s] Hafta %s%s | %s"
                  % (b["sinav"], b["haftaBas"], araligi, b["etiket"]))
            for m in b["maddeler"]:
                kazanim, pn = b["eslesme"][m]
                if pn == -1.0:
                    im = "adım "
                elif pn == -2.0:
                    im = "BOŞ  "
                elif pn == float("inf"):
                    im = "el   "
                else:
                    im = "%.2f " % pn
                hedef = ("%s / %s" % kazanim) if kazanim else "—"
                print("      %s %-42s → %s" % (im, m[:42], hedef))


def icerik_uret(p):
    """Programı study_programs.icerik biçimine çevirir.

    ── GÜN İNDEKSİ TARİHE ÇEVRİLİYOR ─────────────────────────────
    `days` DİZİ SIRASI tarih demek: days[0] atamanın başlangıç günü,
    days[1] bir sonraki gün (bkz. lib/studyPrograms.js, aynı formül
    iki yerde). O yüzden her hafta YEDİ gün taşıyor; dersin olmadığı
    günler boş `dersler` listesiyle duruyor. Yalnız çalışma günlerini
    yazmak onları haftanın ilk günlerine kaydırırdı.

    ── KONULAR BLOK BOYUNCA EŞİT ARALIKLA ────────────────────────
    Dosya "Hafta 1–2" diyor ve o bloğa 2–3 konu koyuyor; haftada üç
    gün çalışılan bir derste blok 6 çalışma günü demek. Konular
    bloğun BAŞINA doldurulsaydı ikinci hafta bomboş kalırdı. Eşit
    aralıkla yerleşiyorlar; aradaki günlere dosyanın kendi günlük
    soru hedefi geliyor, yani her çalışma gününde iş var.
    """
    gunler = p["gunler"]
    # (hafta, günIndeksi) -> çizilecek satır
    yerlesim = {}

    for b in p["bloklar"]:
        yuvalar = [(h, g) for h in range(b["haftaBas"], b["haftaSon"] + 1)
                   for g in gunler]
        maddeler = b["maddeler"]
        # Konuları yuvalara eşit aralıkla serp.
        konuluYuva = {}
        for i, m in enumerate(maddeler):
            if not yuvalar:
                break
            konuluYuva[(i * len(yuvalar)) // len(maddeler)] = m

        hedefMetni = p["soruHedefi"].get(b["sinav"])
        # ── `ders` BLOKTAN, DOSYA ADINDAN DEĞİL ───────────────────
        # İlk hâli dosya başlığını kullanıyordu ("FİZİK") ve iki ayrı
        # hata üretiyordu:
        #
        # 1. BÜYÜK HARF. Koçun atadığı görevler dersi konu
        #    listesinden alıyor, yani "Fizik". İki biçim bir arada
        #    olunca öğrencinin "Konu ilerlemesi" listesinde aynı ders
        #    ve aynı konu İKİ AYRI satır olarak çıkıyor
        #    (computeTopicProgress (subject, topic) ile gruplandırıyor).
        #
        # 2. TÜRKÇE & EDEBİYAT. Dosya tek ama müfredatta iki ders var:
        #    TYT bölümü "Türkçe", AYT bölümü "Edebiyat". Dosya adı
        #    kullanıldığında o programın hiçbir satırı hiçbir derse
        #    denk gelmiyordu.
        #
        # Bölüm başlığından okunan `ders` ikisini birden çözüyor:
        # exam_topics.subject ile birebir aynı yazım.
        dersAdi = b["ders"]
        for i, yuva in enumerate(yuvalar):
            madde = konuluYuva.get(i)
            if madde:
                kazanim, _ = b["eslesme"][madde]
                # ── `konu` SADECE GERÇEK KAZANIM ──────────────────
                # `konu`, görev satırına `topic` olarak geçiyor ve
                # konu ilerlemesi/analizi bu alandan birleşiyor. O
                # yüzden yalnız müfredatta GERÇEKTEN olan bir kazanım
                # adı yazılıyor; eşleşmeyen maddede boş kalıyor.
                #
                # Madde metnini buraya yazmak kolay olurdu ama konu
                # analizine uydurma bir konu sokardı: öğrencinin
                # "Konu ilerlemesi" listesinde müfredatta olmayan bir
                # satır belirir ve hiçbir sınav verisiyle kesişmezdi.
                # Öğrencinin gördüğü metin `baslik`ten geliyor.
                yerlesim[yuva] = {
                    "ders": dersAdi,
                    "konu": kazanim[1] if kazanim else "",
                    "baslik": madde,
                    "sure": "",
                    "oncelik": "",
                    "aciklama": "",
                }
            else:
                # Konu düşmeyen çalışma günü boş kalmıyor: dosyanın
                # kendi günlük soru hedefi geliyor. `konu` boş —
                # soru çözümü bir müfredat konusu değil.
                yerlesim[yuva] = {
                    "ders": dersAdi,
                    "konu": "",
                    "baslik": "Soru çözümü",
                    "sure": "",
                    "oncelik": "",
                    "aciklama": hedefMetni or "",
                }

    # Blokların kapsadığı hafta aralığı
    enSon = max(b["haftaSon"] for b in p["bloklar"])
    etiket = {}
    for b in p["bloklar"]:
        ad = "%s · %d." % (b["sinav"], b["haftaBas"])
        if b["haftaSon"] != b["haftaBas"]:
            ad = "%s · %d–%d." % (b["sinav"], b["haftaBas"], b["haftaSon"])
        for h in range(b["haftaBas"], b["haftaSon"] + 1):
            # ── MUTLAK TARİH TAŞINMIYOR ───────────────────────────
            # Dosyadaki "14–27 Ekim" etiketi başlığa YAZILMIYOR.
            # Program hafta numarasıyla çalışıyor ve atama tarihi
            # çapa: Mart'ta başlayan öğrenciye "14–27 Ekim" yazmak
            # yanlış bilgi olurdu.
            etiket[h] = ad + " hafta"

    weeks = []
    for h in range(1, enSon + 1):
        days = []
        for g in range(7):
            satir = yerlesim.get((h, g))
            days.append({"gun": GUNLER[g], "dersler": [satir] if satir else []})
        weeks.append({"week": h, "title": etiket.get(h, ""), "days": days})

    return {"weeks": weeks}


def sql_uret(programlar):
    """Göç SQL'i. Tekrar çalıştırılabilir: kod UNIQUE, çakışmada güncelliyor."""
    parcalar = ["""-- ============================================================
-- Migration: altı hazır çalışma programı (tek derslik)
-- Supabase Dashboard > SQL Editor > yapıştır > Run
--
-- ÜRETİLMİŞ DOSYA — elle düzenlenmez.
--   python araclar/program_ice_aktar.py --sql hazir_programlar_migration.sql
-- Kaynak Markdown dosyaları değişince betik yeniden çalıştırılır.
--
-- ── NE YAPIYOR ──────────────────────────────────────────────
-- study_programs'a altı satır yazıyor (hazir = true). Tablo ve
-- politikalar study_programs_migration.sql'de kurulu; burada yalnız
-- veri var.
--
-- ── TEKRAR ÇALIŞTIRILABİLİR ─────────────────────────────────
-- kod UNIQUE ve çakışmada içerik GÜNCELLENİYOR. Atanmış programlar
-- bozulmuyor: atama anında içerik program_atamalari.program_icerik'e
-- kopyalanıyor, yani devam eden öğrencinin planı sabit kalıyor.
--
-- ── MUTLAK TARİH YOK ────────────────────────────────────────
-- icerik hafta numarasıyla çalışıyor; gerçek tarih atama anında
-- hesaplanıyor (baslangic + (hafta-1)*7 + günIndeksi). Programlar
-- bu yüzden gelecek yıl da kullanılabilir.
-- ============================================================
"""]

    for p in programlar:
        kod = PROGRAM_KODU[p["dosyaDersi"]]
        icerik = icerik_uret(p)
        hafta = len(icerik["weeks"])
        gun = len(p["gunler"])
        baslik = PROGRAM_BASLIGI[p["dosyaDersi"]]
        altBaslik = "%d hafta · haftada %d gün" % (hafta, gun)
        aciklama = "Tek derslik program. %s Çalışma günleri: %s" % (
            ("Hedef: %s." % p["hedef"]) if p["hedef"] else "", p["gunMetni"])

        parcalar.append(
            "\nINSERT INTO study_programs (kod, title, subtitle, description, icerik, hazir)\n"
            "VALUES (\n"
            "  $kod$%s$kod$,\n  $t$%s$t$,\n  $s$%s$s$,\n  $d$%s$d$,\n"
            "  $icerik$%s$icerik$::jsonb,\n  true\n)\n"
            "ON CONFLICT (kod) DO UPDATE SET\n"
            "  title = EXCLUDED.title, subtitle = EXCLUDED.subtitle,\n"
            "  description = EXCLUDED.description, icerik = EXCLUDED.icerik,\n"
            "  hazir = true;\n"
            % (kod, baslik, altBaslik, aciklama.strip(),
               json.dumps(icerik, ensure_ascii=False, separators=(",", ":")))
        )

    parcalar.append("""
-- Doğrulama: altı satır, her biri 28 hafta.
SELECT kod, title, subtitle,
       jsonb_array_length(icerik->'weeks') AS hafta,
       (SELECT count(*) FROM jsonb_array_elements(icerik->'weeks') w,
               jsonb_array_elements(w->'days') d,
               jsonb_array_elements(d->'dersler') x) AS satir
FROM study_programs WHERE hazir AND kod LIKE 'hazir-%'
ORDER BY kod;
""")
    return "".join(parcalar)


def dogrula(programlar, mufredat):
    """Sözlüğün kendisini denetler. Hata sayısını döndürür.

    İki sessiz arıza türü var ve ikisi de rapora hiç yansımıyor:

    1. BOŞA DÜŞEN ÖNEK — sözlüğe yazılan önek hiçbir maddeye denk
       gelmiyorsa (kaynak dosya değişti, harf hatası) o madde sessizce
       otomatik eşleşmeye düşüyor. Satır duruyor, işe yaramıyor.

    2. OLMAYAN KAZANIM — el ile yazılan kazanım adı exam_topics'te
       yoksa program o kazanıma bağlanıyor gibi görünüyor ama
       veritabanında karşılığı olmadığı için ilerleme hiç işlenmiyor.
       "Fonskiyonlar" gibi tohumdaki yazım hataları bu yüzden
       OLDUĞU GİBİ yazılmak zorunda.
    """
    hata = 0

    bosta = [k for k in ELLE_ESLEME if k not in ELLE_KULLANIM]
    if bosta:
        hata += len(bosta)
        print("\n── HİÇBİR MADDEYE DENK GELMEYEN SÖZLÜK ANAHTARLARI ──")
        for s, d, onek in bosta:
            print('    ("%s", "%s", "%s")' % (s, d, onek))

    # ── KAZANIM DENETİMİ: DERS DE SORULUYOR ───────────────────────
    # İlk hâli yalnız (sınav, kazanım) çiftini arıyordu ve ders
    # kontrolünü "bilinçli olabilir" diye atlıyordu. Yanlıştı:
    # programın `ders` alanı MATEMATİK ama bağlandığı kazanım
    # Geometri altında duruyorsa konu analizi o ikisini hiç
    # birleştirmiyor — (ders, konu) çifti tabloda yok. Yani
    # bağlanmış GÖRÜNEN ama hiç işlemeyen bir satır çıkıyor.
    #
    # Aynı sınıf hata göçün sınamasında da vardı: kazanımı yalnız
    # ada göre sayıyordu ve bu adların altısı başka derslerde zaten
    # olduğu için 7 yerine 12 bulup düştü.
    #
    # Ders, sözlük ANAHTARINDAN geliyor (programın kendi dersi);
    # sınav türü değerden, çünkü kazanım başka sınav türünde
    # durabiliyor — TYT döneminde çalışılan bir konu müfredatta
    # AYT'de olabiliyor ve o serbestlik kasıtlı.
    yok = set()
    for (_donem, ders, _onek), v in ELLE_ESLEME.items():
        if v and v[1] not in mufredat.get((v[0], ders), []):
            yok.add((v[0], ders, v[1]))
    if yok:
        hata += len(yok)
        print("\n── exam_topics'TE OLMAYAN (SINAV, DERS, KAZANIM) ──")
        for s, d, k in sorted(yok):
            print("    %-5s %-12s %s" % (s, d, k))

    if not hata:
        print("\nDOĞRULAMA GEÇTİ: %d sözlük anahtarının hepsi bir maddeye "
              "denk geldi, kazanım adları müfredatta var." % len(ELLE_ESLEME))
    return hata


def main():
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument("--kaynak", default=os.path.expanduser(
        r"~/Documents/KENDİ İŞİMİN PATRONUYUM/koçluk platformu"))
    # Müfredat tohumu birden fazla dosyaya yayılmış olabiliyor:
    # çekirdek liste exam_topics_migration.sql'de, sonradan eklenen
    # kazanımlar başka göçlerde. Doğrulama hepsini okumak zorunda,
    # yoksa gerçekten var olan bir kazanımı "yok" sayar.
    ap.add_argument("--mufredat", action="append", default=None,
                    help="exam_topics tohum dosyası (birden çok verilebilir)")
    ap.add_argument("--esik", type=float, default=0.34)
    ap.add_argument("--eslesmeyen", action="store_true")
    ap.add_argument("--tumu", action="store_true",
                    help="her maddenin eşleşmesini listele (gözden geçirme)")
    ap.add_argument("--dogrula", action="store_true",
                    help="sözlük ve kazanım adlarını denetle, hatada çık")
    ap.add_argument("--sql")
    a = ap.parse_args()

    kaynaklar = a.mufredat or ["exam_topics_migration.sql",
                               "mufredat_surumu_migration.sql"]
    mufredat = {}
    for yol in kaynaklar:
        for k, v in mufredati_oku(yol).items():
            mufredat.setdefault(k, []).extend(v)

    dosyalar = sorted(glob.glob(os.path.join(a.kaynak, "*ÇALIŞMA PROGRAMI.md")))
    if not dosyalar:
        raise SystemExit("Kaynak dosya bulunamadı: " + a.kaynak)

    programlar = []
    for yol in dosyalar:
        p = dosyayi_ayristir(yol)
        for b in p["bloklar"]:
            b["eslesme"] = {m: kazanim_bul(b, m, mufredat, a.esik) for m in b["maddeler"]}
        programlar.append(p)

    rapor(programlar, a.esik)
    if a.eslesmeyen:
        eslesmeyenleri_yaz(programlar)
    if a.tumu:
        tum_eslesmeleri_yaz(programlar)

    if a.dogrula and dogrula(programlar, mufredat):
        raise SystemExit(1)

    if a.sql:
        # Göç yazılmadan önce sözlük denetleniyor: bozuk bir anahtar
        # ya da olmayan bir kazanım adı, sessizce yanlış veri yazmak
        # demek. Doğrulama hata verirse dosya hiç oluşmuyor.
        if dogrula(programlar, mufredat):
            raise SystemExit("DOĞRULAMA BAŞARISIZ — SQL yazılmadı")
        io.open(a.sql, "w", encoding="utf-8", newline="\n").write(sql_uret(programlar))
        print("\nSQL yazıldı: %s" % a.sql)


if __name__ == "__main__":
    main()
