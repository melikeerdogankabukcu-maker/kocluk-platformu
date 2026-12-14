"""Çizelge biçimli (CSV) çalışma programlarını study_programs'a çevirir.

    python araclar/program_csv_ice_aktar.py                 # RAPOR (varsayılan)
    python araclar/program_csv_ice_aktar.py --sql DOSYA     # göç SQL'i yaz

Seçenekler
    --kaynak KLASOR   CSV dosyalarının klasörü
    --esik SAYI       müfredat eşleşmesi için en az puan (varsayılan 0.34)
    --eslesmeyen      yalnız eşleşmeyen konuları listele
    --tumu            her konunun eşleşmesini listele (gözden geçirme)

── NEDEN AYRI BETİK ──────────────────────────────────────────────
`program_ice_aktar.py` Markdown kaynakları okuyor ve biçimi bambaşka:
orada "Hafta 1–2" gibi hafta ARALIKLARI var, konular o aralığa eşit
aralıkla serpiliyor ve hangi gün çalışılacağı rotasyon metninden
çıkarılıyor. Buradaki CSV'ler ise hazır bir ÇİZELGE: hafta, gün, blok,
süre tek tek yazılmış, serpmeye gerek yok.

İki biçimi tek betiğe sokmak, her fonksiyonu "hangi kaynaktan geldi"
diye dallandırmak olurdu. Ayrı duruyorlar; ama MÜFREDAT EŞLEŞTİRME
ortak: `puan` ve `simgeler` oradan İÇE AKTARILIYOR. Eşleştirme iki
yerde ayrışırsa aynı konu iki programda farklı kazanıma bağlanır ve
konu ilerlemesi ikiye bölünür — tutarlı kalması gereken tek şey o.

── GÜN İNDEKSİ TARİHE ÇEVRİLİYOR ─────────────────────────────────
`icerik.weeks[].days[]` DİZİ SIRASI tarih demek: days[0] atamanın
başlangıç günü, days[1] ertesi gün (formül lib/studyPrograms.js'te).
CSV'deki "3. Gün" days[2]'ye yazılıyor, yani program pazartesi
atanırsa çarşambaya düşüyor. Dersin olmadığı günler BOŞ `dersler`
listesiyle duruyor; yalnız dolu günleri yazmak onları haftanın
başına kaydırırdı.

── `konu` SADECE GERÇEK KAZANIM ──────────────────────────────────
`konu` alanı göreve `topic` olarak geçiyor ve konu ilerlemesi /
analizi bu alandan birleşiyor. O yüzden yalnız exam_topics'te
GERÇEKTEN var olan bir kazanım adı yazılıyor; eşleşmeyen satırda boş
kalıyor. CSV'deki özgün metin her hâlükârda `baslik`te duruyor, yani
öğrenci ne çalışacağını görüyor — eşleşmeyen satır yalnızca konu
analizine girmiyor.

Bu yüzden "Haftanın tüm konuları" (branş denemesi) ve "Genel Deneme"
gibi satırlar bilerek boş `konu` ile geçiyor: onlar bir müfredat
konusu değil, çalışma adımı.

── 7. SINIF ESKİ MÜFREDATA GÖRE YAZILMIŞ ─────────────────────────
7. sınıf müfredatı artık exam_topics'te var
(`yedinci_sinif_mufredati_migration.sql`, exam_type = '7. Sınıf') ve
MEB'in 2026-2027 programından, yani Türkiye Yüzyılı Maarif
Modeli'nden alındı.

CSV ise ESKİ (2018) programa göre hazırlanmış. Başlıkların çoğu
karşılığını buluyor ve aşağıdaki el ile eşleme sözlüğüyle bağlandı,
ama altı başlığın yeni programda karşılığı YOK:

    Fen · Hücre ve Bölünmeler          hücre 7. sınıftan çıktı
    Sosyal · Ülkemizde Nüfus           nüfus 7. sınıfta değil
    Türkçe · Cümlede Anlam             Maarif Türkçe'de ünite değil
    İngilizce · Appearance and Personality
    İngilizce · Biographies            temalar tamamen değişti
    Din · Ahlaki Davranışlar           ahlak ayrı derse taşındı

Bunlar bilerek boş `konu` ile geçiyor. Yakın bir kazanıma bağlamak
öğrencinin konu ilerlemesine hiç çalışmadığı bir başlığı yazardı.
Çözüm kodda değil: CSV'deki o satırlar güncellenmeli.
"""

import argparse
import csv
import glob
import io
import json
import os
import re
import sys
import collections

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from program_ice_aktar import puan, GUNLER          # noqa: E402

VARSAYILAN_KAYNAK = os.path.expanduser(
    r"~/Documents/KENDİ İŞİMİN PATRONUYUM/Calisma_Programlari")

# Müfredat tohumları depo kökündeki .sql dosyalarına yayılmış.
MUFREDAT_DESENI = re.compile(
    r"\(\s*(?:'[0-9]{4}'\s*,\s*)?'(TYT|AYT|LGS|KPSS|DGS|7\. Sınıf)'\s*,"
    r"\s*'([^']*)'\s*,\s*'((?:[^']|'')*)'")


# ── Dosya başına program kimliği ve başlık ───────────────────────
# `kod` UNIQUE ve göç tekrar çalıştırılabilir olmalı, o yüzden dosya
# adından TÜRETİLMİYOR: dosya yeniden adlandırılırsa eski kayıt öksüz
# kalır ve yanına ikinci bir kopya düşerdi.
#
# Önek `cizelge-`: Markdown kaynaklı altı program `hazir-` önekiyle
# duruyor ve o göçün doğrulama sorgusu `kod LIKE 'hazir-%'` süzüyor.
# Aynı öneki kullansaydık iki göç birbirinin satırlarını sayardı.
PROGRAMLAR = {
    "01_Cografya_TYT.csv": (
        "cizelge-cografya-tyt", "🗺️ Coğrafya (TYT) Çizelgesi",
        "TYT Coğrafya konu anlatımı ve soru çözümü dönüşümlü."),
    "02_Cografya_AYT.csv": (
        "cizelge-cografya-ayt", "🗺️ Coğrafya (AYT) Çizelgesi",
        "AYT Coğrafya konu anlatımı ve soru çözümü dönüşümlü."),
    "03_Tarih_TYT.csv": (
        "cizelge-tarih-tyt", "📜 Tarih (TYT) Çizelgesi",
        "TYT Tarih; her hafta branş denemesi ve yanlış analiziyle kapanıyor."),
    "04_Tarih_AYT.csv": (
        "cizelge-tarih-ayt", "📜 Tarih (AYT) Çizelgesi",
        "AYT Tarih; her hafta branş denemesi ve yanlış analiziyle kapanıyor."),
    "05_LGS_8_Sinif.csv": (
        "cizelge-lgs-8", "🎯 LGS 8. Sınıf Çizelgesi",
        "Matematik, Türkçe, Fen ağırlıklı; haftalık genel deneme dahil."),
    "06_7_Sinif.csv": (
        "cizelge-7-sinif", "📗 7. Sınıf Çizelgesi",
        "Matematik, Türkçe ve Fen ağırlıklı haftalık düzen."),
    "07_9_Sinif.csv": (
        "cizelge-9-sinif", "📘 9. Sınıf Çizelgesi",
        "Lise birinci sınıf; TYT temeli atan konular önde."),
    "08_10_Sinif.csv": (
        "cizelge-10-sinif", "📙 10. Sınıf Çizelgesi",
        "Lise ikinci sınıf; TYT konularıyla örtüşen başlıklar önde."),
    "09_11_Sinif_Sayisal.csv": (
        "cizelge-11-sayisal", "🔬 11. Sınıf Sayısal Çizelgesi",
        "Matematik, Fizik, Kimya, Biyoloji ağırlıklı; TYT Türkçe paragraf dahil."),
    "10_11_Sinif_EA.csv": (
        "cizelge-11-ea", "📚 11. Sınıf Eşit Ağırlık Çizelgesi",
        "Matematik, Edebiyat, Tarih, Coğrafya ağırlıklı; TYT Türkçe paragraf dahil."),
}

# ── Ders adı → exam_topics'te aranacak (sınav, ders) adayları ─────
# Sıra önemli: eşit puanda ilk aday kazanıyor.
#
# Konu bir dersin iki sınav türüne birden dağılmış olabiliyor
# ("Coğrafya" / "Coğrafya-2"), o yüzden ikisi de aranıyor.
DERS_ESLEME = {
    "T.C. İnkılap Tarihi": "İnkılap Tarihi",
    "Türk Dili ve Edebiyatı": "Edebiyat",
    "TYT Türkçe": "Türkçe",
    "İnkılap Tarihi": "İnkılap Tarihi",
}

# Ders DEĞİL, çalışma adımı: bunlarda kazanım aranmıyor.
DERS_OLMAYAN = {
    "Genel Deneme", "Haftalık Tekrar", "Deneme", "Tekrar",
    "Genel Tekrar", "Karma Deneme",
}

# Konu sütunu bir kazanım adı değil, çalışma adımı tarif ediyorsa
# aranmıyor. "Haftanın tüm konuları" branş denemesinin kapsamı.
ADIM_KALIBI = re.compile(
    r"haftanın tüm|tüm konular|genel tekrar|karma|deneme|eksik konu",
    re.IGNORECASE)


# ── El ile eşleme ────────────────────────────────────────────────
# Simge örtüşmesi tek başına yetmiyor: "Periyodik Özellikler" ile
# "Atom ve Periyodik Sistem" aynı kazanım ama ortak tek kelime var,
# "Kalıtımın Genel İlkeleri" ile "Kalıtım" da öyle. Otomatik eşik
# düşürülseydi doğru olanlar değil YANLIŞ olanlar da geçerdi.
#
# Anahtar (ders, konu) TAM METİN — önek değil. CSV'ler makineyle
# üretildiği için başlıklar birebir sabit; tam metin anahtar, bir
# harfi kayan satırın sessizce yok sayılması yerine `dogrula`da
# "kullanılmayan eşleme" olarak patlaması demek.
#
# Değerler exam_topics'te GERÇEKTEN var olan kazanım adları;
# `dogrula` her birini müfredatta arıyor.
ELLE_ESLEME = {
    ("Coğrafya (TYT)", "Sıcaklığın Dağılışını Etkileyen Faktörler"):
        ("TYT", "Coğrafya", "Atmosfer ve Sıcaklık"),
    ("Coğrafya (AYT)", "Biyoçeşitlilik ve Biyomlar"):
        ("AYT", "Coğrafya", "Ekosistem"),
    ("Coğrafya (AYT)", "Canlıların Dağılışını Etkileyen Faktörler"):
        ("AYT", "Coğrafya", "Ekosistem"),
    ("Tarih (TYT)", "Osmanlı Kuruluş Dönemi (1299-1453)"):
        ("TYT", "Tarih", "Beylikten Devlete Osmanlı Siyaseti"),
    ("Matematik", "Kümeler"):
        ("TYT", "Matematik", "Kümeler – Kartezyen Çarpım"),
    ("Matematik", "Fonksiyonlarda Uygulamalar"):
        ("AYT", "Matematik", "Fonksiyonlar"),
    ("Kimya", "Periyodik Özellikler"):
        ("TYT", "Kimya", "Atom ve Periyodik Sistem"),
    ("Kimya", "Asitler, Bazlar ve Tuzlar"):
        ("TYT", "Kimya", "Asit, Baz ve Tuz"),
    ("Biyoloji", "Kalıtımın Genel İlkeleri"):
        ("TYT", "Biyoloji", "Kalıtım"),
    ("Coğrafya", "Dünyanın Tektonik Oluşumu"):
        ("TYT", "Coğrafya", "İç Kuvvetler / Dış Kuvvetler"),
    ("Türk Dili ve Edebiyatı", "Hikâye"):
        ("AYT", "Edebiyat", "Edebi Metinler (Düzyazı)"),
    ("Türk Dili ve Edebiyatı", "Roman"):
        ("AYT", "Edebiyat", "Edebi Metinler (Düzyazı)"),
    ("Türk Dili ve Edebiyatı", "Giriş; Hikâye (Olay ve Durum)"):
        ("AYT", "Edebiyat", "Edebi Metinler (Düzyazı)"),
}

# ── DOSYAYA BAĞLI EL İLE EŞLEME ─────────────────────────────────
# Yukarıdaki sözlüğün anahtarı (ders, konu) ve dosyadan bağımsız.
# 7. sınıf için bu YETMEZ: "Türkçe · Sözcükte Anlam" hem 7. sınıf
# hem LGS çizelgesinde geçiyor ve ikisi ayrı müfredata bağlanmalı.
# Dosyadan bağımsız bir anahtar yazılsaydı 7. sınıf eşlemesi LGS
# satırını da kaçırır, LGS konusu sessizce 7. sınıf kazanımına
# bağlanırdı.
#
# Bu sözlük ÖNCE bakılıyor; bulunamazsa ELLE_ESLEME'ye düşülüyor.
ELLE_ESLEME_DOSYA = {
    "06_7_Sinif.csv": {
        # ── Matematik ──
        ("Matematik", "Tam Sayılarla İşlemler"):
            ("7. Sınıf", "Matematik", "Tam Sayılar"),
        ("Matematik", "Rasyonel Sayılar"):
            ("7. Sınıf", "Matematik", "Rasyonel Sayılar ve Farklı Temsilleri"),
        ("Matematik", "Cebirsel İfadeler"):
            ("7. Sınıf", "Matematik", "Cebirsel İfadelerle İşlemler"),
        ("Matematik", "Eşitlik ve Denklem"):
            ("7. Sınıf", "Matematik", "Denklem ve Eşitsizlikler"),

        # ── Türkçe ──
        # Maarif Türkçe'de dil bilgisi ayrı ünite değil; karşılıklar
        # öğrenme çıktılarında adı geçen maddeler.
        #
        # None = BİLEREK EŞLEŞMESİN. Otomatik eşleştirme "Cümlede
        # Anlam"ı 0.50 puanla "Derin Anlam"a bağlıyordu; tek ortak
        # kelime "Anlam". Derin anlam metnin yüzey anlamının ötesini
        # okumak, cümlede anlam ise cümleler arası anlam ilişkileri —
        # ayrı şeyler. Öğrencinin konu ilerlemesine hiç çalışmadığı
        # bir başlık düşerdi.
        ("Türkçe", "Cümlede Anlam"): None,
        ("Türkçe", "Sözcükte Anlam"):
            ("7. Sınıf", "Türkçe", "Söz Varlığı"),
        ("Türkçe", "Fiiller ve Fiilimsiye Giriş"):
            ("7. Sınıf", "Türkçe", "Fiil Çekim Ekleri (Kip ve Kişi)"),
        ("Türkçe", "Paragrafta Anlam"):
            ("7. Sınıf", "Türkçe", "Metin Yapıları"),

        # ── Fen Bilimleri ──
        ("Fen Bilimleri", "Güneş Sistemi ve Ötesi"):
            ("7. Sınıf", "Fen Bilimleri", "Uzayda Neler Var?"),
        ("Fen Bilimleri", "Kuvvet ve Enerji"):
            ("7. Sınıf", "Fen Bilimleri", "Kuvvet, İş ve Enerji İlişkisi"),
        ("Fen Bilimleri", "Saf Madde ve Karışımlar"):
            ("7. Sınıf", "Fen Bilimleri", "Saf Maddeler"),

        # ── Sosyal Bilgiler ──
        ("Sosyal Bilgiler", "İletişim ve İnsan İlişkileri"):
            ("7. Sınıf", "Sosyal Bilgiler",
             "Gruplarda ve Sosyal Hayatta İletişimin Önemi"),
        ("Sosyal Bilgiler", "Türk Tarihinde Yolculuk"):
            ("7. Sınıf", "Sosyal Bilgiler",
             "Osmanlı Devleti'nin Cihan Devleti Hâline Gelmesini Sağlayan Politikalar"),
        ("Sosyal Bilgiler", "Ekonomi ve Sosyal Hayat"):
            ("7. Sınıf", "Sosyal Bilgiler",
             "Ekonomik Gelişmişlik ile Üretim, Dağıtım ve Tüketim Arasındaki Döngü"),

        # ── İngilizce ──
        # Yeni programın tema adları; alt başlıkları CSV'dekini karşılıyor
        # ("sports events in different parts of the world",
        #  "animals and natural resources in nature").
        ("İngilizce", "Sports"):
            ("7. Sınıf", "İngilizce", "Life in the World & Culture"),
        ("İngilizce", "Wild Animals"):
            ("7. Sınıf", "İngilizce", "Life in Nature"),

        # ── Din Kültürü ──
        ("Din Kültürü", "Melek ve Ahiret İnancı"):
            ("7. Sınıf", "Din Kültürü",
             "Melek ve Ahiret İnancının İnsan Davranışına Etkileri"),
        ("Din Kültürü", "Hac ve Kurban"):
            ("7. Sınıf", "Din Kültürü", "Hac ve Umre İbadeti"),
        ("Din Kültürü", "Allah'ın Kulu ve Elçisi Hz. Muhammed"):
            ("7. Sınıf", "Din Kültürü", "Hz. Muhammed'in Daveti: Mekke Dönemi"),
    },
}

# El ile eşlemenin kullanıldığı anahtarlar; `dogrula` boşta kalanı
# hata sayıyor.
ELLE_KULLANIM = set()
ELLE_KULLANIM_DOSYA = set()


def sinav_adaylari(dosya, ders):
    """Bu dosyadaki bu ders için hangi (sınav, ders) çiftleri aranacak."""
    d = ders.strip()
    if d in DERS_OLMAYAN:
        return []

    # "Coğrafya (TYT)" gibi ders adında sınav türü yazılıysa o öncelikli.
    m = re.match(r"^(.*?)\s*\((TYT|AYT)\)$", d)
    if m:
        ad, tur = m.group(1).strip(), m.group(2)
        oteki = "AYT" if tur == "TYT" else "TYT"
        return [(tur, ad), (tur, ad + "-2"), (oteki, ad), (oteki, ad + "-2")]

    ad = DERS_ESLEME.get(d, d)

    # Ortaokul dosyaları lise müfredatında aranmamalı: 7. sınıf
    # "Oran Orantı" maddesini TYT kazanımına bağlamak konu analizine
    # yanlış veri sokardı. Her biri KENDİ müfredatında aranıyor —
    # 7. sınıf LGS'de de aranmıyor, çünkü LGS yalnız 8. sınıf içeriği.
    if "7_Sinif" in dosya:
        return [("7. Sınıf", ad)]
    if "LGS" in dosya:
        return [("LGS", ad)]

    # 9/10/11. sınıf: sınıf müfredatı yok ama bu başlıklar TYT ve AYT
    # kazanımlarıyla büyük ölçüde örtüşüyor; öğrenci zaten o sınava
    # hazırlanıyor. Eşleşmeyen başlık boş geçiyor.
    adaylar = [("TYT", ad), ("AYT", ad), ("AYT", ad + "-2"), ("TYT", ad + "-2")]
    if ad == "Edebiyat":
        adaylar.append(("TYT", "Türkçe"))
    return adaylar


def mufredati_oku(yollar):
    """Tohum dosyalarından (sınav, ders) → [kazanım] çıkarır."""
    out = collections.defaultdict(list)
    for yol in yollar:
        metin = io.open(yol, encoding="utf-8", errors="replace").read()
        for sinav, ders, konu in MUFREDAT_DESENI.findall(metin):
            k = konu.replace("''", "'")
            if k not in out[(sinav, ders)]:
                out[(sinav, ders)].append(k)
    return out


def kazanim_bul(dosya, ders, konu, mufredat, esik):
    """Konuyu bir exam_topics kazanımına bağlar.

    Dönüş: (kazanim | None, puan). puan -1.0 ise aranmadı
    (çalışma adımı ya da ders değil), böylece rapor "bulunamadı" ile
    "aranmadı"yı ayırabiliyor.
    """
    if not konu or ADIM_KALIBI.search(konu):
        return None, -1.0
    adaylar = sinav_adaylari(dosya, ders)
    if not adaylar:
        return None, -1.0

    # El ile eşleme otomatik aramanın ÖNÜNDE: otomatik puan düşük
    # olduğu için buraya yazıldı, yani kazanması gerekiyor.
    # inf puanı raporda el ile eşlemeyi otomatik tam puandan ayırıyor.
    anahtar = (ders.strip(), konu)

    # Dosyaya bağlı sözlük ÖNCE: aynı (ders, konu) iki çizelgede
    # farklı müfredata bağlanabiliyor.
    dosyasi = os.path.basename(dosya)
    tablo = ELLE_ESLEME_DOSYA.get(dosyasi, {})
    if anahtar in tablo:
        ELLE_KULLANIM_DOSYA.add((dosyasi,) + anahtar)
        hedef = tablo[anahtar]
        # None: otomatik eşleştirmenin kurduğu yanlış bağ kesiliyor.
        # 0.0 puanla dönüyor, yani raporda "eşleşmedi" olarak çıkıyor.
        if hedef is None:
            return None, 0.0
        return hedef, float("inf")

    elle = ELLE_ESLEME.get(anahtar)
    if elle:
        ELLE_KULLANIM.add(anahtar)
        return elle, float("inf")

    enIyi, enPuan = None, 0.0
    for anahtar in adaylar:
        for k in mufredat.get(anahtar, []):
            p = puan(konu, k)
            if p > enPuan:
                enIyi, enPuan = (anahtar[0], anahtar[1], k), p
    return (enIyi, enPuan) if enPuan >= esik else (None, enPuan)


def sayi(metin, varsayilan=0):
    m = re.search(r"\d+", metin or "")
    return int(m.group()) if m else varsayilan


def dosyayi_oku(yol, mufredat, esik):
    """Bir CSV'yi programa çevirir."""
    ad = os.path.basename(yol)
    # utf-8-sig: dosyalar Excel'den geldiği için BOM ile başlıyor.
    with io.open(yol, encoding="utf-8-sig", newline="") as f:
        satirlar = list(csv.DictReader(f))

    # (hafta, günIndeksi) -> [ (blokNo, satır) ]
    yerlesim = collections.defaultdict(list)
    eslesmeler = []

    for r in satirlar:
        hafta = sayi(r.get("Hafta"))
        gun = sayi(r.get("Gün"))
        blok = sayi(r.get("Blok"), 1)
        if hafta < 1 or gun < 1:
            continue
        gunIdx = gun - 1
        if gunIdx > 6:
            raise SystemExit(
                "%s: '%s' yedi günlük haftaya sığmıyor." % (ad, r.get("Gün")))

        ders = (r.get("Ders") or "").strip()
        konu = (r.get("Konu") or "").strip()
        tur = (r.get("Çalışma Türü") or "").strip()
        hedef = (r.get("Soru Hedefi") or "").strip()
        not_ = (r.get("Açıklama") or "").strip()
        dk = sayi(r.get("Süre (dk)"))

        kazanim, p = kazanim_bul(ad, ders, konu, mufredat, esik)
        eslesmeler.append((ders, konu, kazanim, p))

        # Öğrencinin gördüğü metin: ne yapacağı ve hangi konuda.
        baslik = " · ".join(x for x in (tur, konu) if x)
        # Soru hedefi ve dosyanın kendi notu aynı alanda: ikisi de
        # "bu adımda ne bekleniyor" diyor.
        aciklama = " — ".join(x for x in (hedef, not_) if x)

        yerlesim[(hafta, gunIdx)].append((blok, {
            # Ders adı MÜFREDATTAN alınıyor (eşleştiyse): koçun
            # atadığı görevler dersi konu listesinden alıyor ve iki
            # yazım bir arada olursa öğrencinin konu ilerlemesinde
            # aynı ders iki satır olarak çıkıyor.
            "ders": kazanim[1] if kazanim else ders,
            "konu": kazanim[2] if kazanim else "",
            "baslik": baslik or ders,
            "sure": ("%d dk" % dk) if dk else "",
            "oncelik": "",
            "aciklama": aciklama,
        }))

    if not yerlesim:
        raise SystemExit("%s: okunabilir satır yok." % ad)

    enSonHafta = max(h for h, _ in yerlesim)
    weeks = []
    for h in range(1, enSonHafta + 1):
        days = []
        for g in range(7):
            # Blok numarası gün içindeki SIRA: 1. blok önce yazılmalı.
            bloklar = sorted(yerlesim.get((h, g), []), key=lambda x: x[0])
            days.append({"gun": GUNLER[g], "dersler": [x[1] for x in bloklar]})
        weeks.append({"week": h, "title": "%d. hafta" % h, "days": days})

    gunSayisi = len({g for (_, g) in yerlesim})
    return {
        "dosya": ad,
        "icerik": {"weeks": weeks},
        "haftaSayisi": enSonHafta,
        "gunSayisi": gunSayisi,
        "satirSayisi": sum(len(v) for v in yerlesim.values()),
        "eslesmeler": eslesmeler,
    }


def rapor(programlar, esik):
    print("Eşik: %.2f\n" % esik)
    print("%-26s %6s %6s %6s %8s %7s" % (
        "dosya", "hafta", "gün/hf", "satır", "konulu", "eşleşen"))
    print("-" * 64)
    for p in programlar:
        aranan = [e for e in p["eslesmeler"] if e[3] >= 0.0]
        bulunan = [e for e in aranan if e[2]]
        oran = (len(bulunan) / len(aranan) * 100) if aranan else 0.0
        print("%-26s %6d %6d %6d %8d %6.0f%%" % (
            p["dosya"], p["haftaSayisi"], p["gunSayisi"], p["satirSayisi"],
            len(aranan), oran))
    print()


def eslesmeyenleri_yaz(programlar):
    for p in programlar:
        kalan = sorted({(e[0], e[1], round(e[3], 2))
                        for e in p["eslesmeler"] if e[3] >= 0.0 and not e[2]})
        if not kalan:
            continue
        print("\n%s — %d eşleşmeyen konu" % (p["dosya"], len(kalan)))
        for ders, konu, pu in kalan:
            print("   [%s] %s   (en iyi puan %.2f)" % (ders, konu, pu))


def tum_eslesmeleri_yaz(programlar):
    for p in programlar:
        print("\n=== %s ===" % p["dosya"])
        for ders, konu, kazanim, pu in sorted(
                {(e[0], e[1], e[2], round(e[3], 2)) for e in p["eslesmeler"]}):
            if pu < 0:
                print("   [%s] %s  →  (çalışma adımı, aranmadı)" % (ders, konu))
            elif kazanim:
                print("   [%s] %s  →  %s / %s / %s  (%.2f)" % (
                    ders, konu, kazanim[0], kazanim[1], kazanim[2], pu))
            else:
                print("   [%s] %s  →  EŞLEŞMEDİ  (%.2f)" % (ders, konu, pu))


def sql_uret(programlar):
    """Göç SQL'i. Tekrar çalıştırılabilir: kod UNIQUE, çakışmada güncelliyor."""
    parcalar = ["""-- ============================================================
-- Migration: çizelge biçimli hazır çalışma programları
-- Supabase Dashboard > SQL Editor > yapıştır > Run
--
-- ÜRETİLMİŞ DOSYA — elle düzenlenmez.
--   python araclar/program_csv_ice_aktar.py --sql cizelge_programlari_migration.sql
-- Kaynak CSV dosyaları değişince betik yeniden çalıştırılır.
--
-- ── NE YAPIYOR ──────────────────────────────────────────────
-- study_programs'a on satır yazıyor (hazir = true). Tablo ve
-- politikalar study_programs_migration.sql'de kurulu; burada yalnız
-- veri var. Markdown kaynaklı altı program ('hazir-%') ayrı duruyor
-- ve bu göç onlara DOKUNMUYOR.
--
-- ── ÖNCE 7. SINIF MÜFREDATI ─────────────────────────────────
-- yedinci_sinif_mufredati_migration.sql BU DOSYADAN ÖNCE
-- çalıştırılmalı. 7. sınıf çizelgesinin konuları exam_topics'teki
-- '7. Sınıf' kazanımlarına bağlı; o göç çalışmadan aşağıdaki
-- 3. doğrulama sorgusu o satırları öksüz olarak listeler.
-- (Programlar yine de yazılır; eksik olan yalnız konu analizi.)
--
-- ── TEKRAR ÇALIŞTIRILABİLİR ─────────────────────────────────
-- kod UNIQUE ve çakışmada içerik GÜNCELLENİYOR. Atanmış programlar
-- bozulmuyor: atama anında içerik program_atamalari.program_icerik'e
-- kopyalanıyor, yani devam eden öğrencinin planı sabit kalıyor.
--
-- ── MUTLAK TARİH YOK ────────────────────────────────────────
-- icerik hafta numarasıyla çalışıyor; gerçek tarih atama anında
-- hesaplanıyor (baslangic + (hafta-1)*7 + günIndeksi). days dizisi
-- her hafta yedi gün taşıyor, boş günler boş `dersler` ile duruyor.
-- ============================================================
"""]

    for p in programlar:
        kod, baslik, aciklama = PROGRAMLAR[p["dosya"]]
        altBaslik = "%d hafta · haftada %d gün" % (p["haftaSayisi"], p["gunSayisi"])
        parcalar.append(
            "\nINSERT INTO study_programs (kod, title, subtitle, description, icerik, hazir)\n"
            "VALUES (\n"
            "  $kod$%s$kod$,\n  $t$%s$t$,\n  $s$%s$s$,\n  $d$%s$d$,\n"
            "  $icerik$%s$icerik$::jsonb,\n  true\n)\n"
            "ON CONFLICT (kod) DO UPDATE SET\n"
            "  title = EXCLUDED.title, subtitle = EXCLUDED.subtitle,\n"
            "  description = EXCLUDED.description, icerik = EXCLUDED.icerik,\n"
            "  hazir = true;\n"
            % (kod, baslik, altBaslik, aciklama,
               json.dumps(p["icerik"], ensure_ascii=False, separators=(",", ":")))
        )

    parcalar.append("""
-- ============================================================
-- DOĞRULAMA
-- ============================================================

-- 1) On satır, her biri 4 hafta.
SELECT kod, title, subtitle,
       jsonb_array_length(icerik->'weeks') AS hafta,
       (SELECT count(*) FROM jsonb_array_elements(icerik->'weeks') w,
               jsonb_array_elements(w->'days') d,
               jsonb_array_elements(d->'dersler') x) AS satir,
       (SELECT count(*) FROM jsonb_array_elements(icerik->'weeks') w,
               jsonb_array_elements(w->'days') d,
               jsonb_array_elements(d->'dersler') x
         WHERE x->>'konu' <> '') AS konulu_satir
FROM study_programs WHERE hazir AND kod LIKE 'cizelge-%'
ORDER BY kod;

-- 2) Markdown kaynaklı altı program yerinde duruyor mu (6 satır beklenir):
SELECT count(*) AS markdown_programlari
FROM study_programs WHERE hazir AND kod LIKE 'hazir-%';

-- 3) ÖKSÜZ KONU DENETİMİ — SIFIR SATIR BEKLENİR.
--
-- `konu` alanı göreve `topic` olarak geçiyor ve konu ilerlemesi /
-- analizi bu alandan birleşiyor. exam_topics'te karşılığı olmayan
-- bir değer, öğrencinin "Konu ilerlemesi" listesinde hiçbir sınav
-- verisiyle kesişmeyen uydurma bir satır olarak belirir.
--
-- Betik eşleştirmeyi depodaki tohum DOSYALARINA bakarak yapıyor;
-- bu sorgu CANLI tabloya bakıyor. İkisi ayrışmışsa (tohum
-- çalıştırılmamış, kazanım adı sonradan değişmiş) burada çıkar.
SELECT DISTINCT x->>'ders' AS ders, x->>'konu' AS konu, sp.kod
FROM study_programs sp,
     jsonb_array_elements(sp.icerik->'weeks') w,
     jsonb_array_elements(w->'days') d,
     jsonb_array_elements(d->'dersler') x
WHERE sp.kod LIKE 'cizelge-%'
  AND COALESCE(x->>'konu', '') <> ''
  AND NOT EXISTS (
    SELECT 1 FROM exam_topics t
     WHERE t.topic = x->>'konu' AND t.subject = x->>'ders')
ORDER BY ders, konu;
""")
    return "".join(parcalar)


def dogrula(programlar, mufredat):
    """Üretilen içeriği ve el ile eşleme sözlüğünü denetler.

    ── NEDEN SÖZLÜK DE DENETLENİYOR ──────────────────────────────
    Yanlış yazılmış bir anahtar hiçbir satıra denk gelmez ve
    SESSİZCE yok sayılır: eşleşme kurulmaz, kimse fark etmez.
    Yanlış yazılmış bir DEĞER daha kötü — müfredatta olmayan bir
    kazanım adı `konu` alanına yazılır ve konu analizine hiçbir
    sınav verisiyle kesişmeyen uydurma bir satır sokar.
    """
    hata = 0

    kullanilmayan = set(ELLE_ESLEME) - ELLE_KULLANIM
    for ders, konu in sorted(kullanilmayan):
        print("HATA: el ile eşleme hiçbir satıra denk gelmedi → (%s) %s"
              % (ders, konu))
        hata += 1

    for anahtar, (sinav, dersAdi, kazanim) in sorted(ELLE_ESLEME.items()):
        if kazanim not in mufredat.get((sinav, dersAdi), []):
            print("HATA: '%s' kazanımı %s/%s müfredatında yok (kaynak: %s / %s)"
                  % (kazanim, sinav, dersAdi, anahtar[0], anahtar[1]))
            hata += 1

    # Dosyaya bağlı sözlük aynı iki denetimden geçiyor.
    for dosya, tablo in sorted(ELLE_ESLEME_DOSYA.items()):
        if dosya not in PROGRAMLAR:
            print("HATA: el ile eşleme bilinmeyen dosyaya bağlı → %s" % dosya)
            hata += 1
        for (ders, konu), hedef in sorted(tablo.items(), key=lambda x: x[0]):
            if (dosya, ders, konu) not in ELLE_KULLANIM_DOSYA:
                print("HATA: el ile eşleme hiçbir satıra denk gelmedi → %s (%s) %s"
                      % (dosya, ders, konu))
                hata += 1
            if hedef is None:
                continue        # bilerek eşleşmiyor, denetlenecek kazanım yok
            sinav, dersAdi, kazanim = hedef
            if kazanim not in mufredat.get((sinav, dersAdi), []):
                print("HATA: '%s' kazanımı %s/%s müfredatında yok (kaynak: %s / %s / %s)"
                      % (kazanim, sinav, dersAdi, dosya, ders, konu))
                hata += 1

    for p in programlar:
        if p["dosya"] not in PROGRAMLAR:
            print("HATA: %s için program kimliği tanımlı değil." % p["dosya"])
            hata += 1
        for w in p["icerik"]["weeks"]:
            if len(w["days"]) != 7:
                print("HATA: %s hafta %d → %d gün (7 olmalı)"
                      % (p["dosya"], w["week"], len(w["days"])))
                hata += 1
        if p["satirSayisi"] == 0:
            print("HATA: %s boş." % p["dosya"])
            hata += 1
    kodlar = [PROGRAMLAR[p["dosya"]][0] for p in programlar if p["dosya"] in PROGRAMLAR]
    for kod, n in collections.Counter(kodlar).items():
        if n > 1:
            print("HATA: '%s' kodu %d programda kullanılmış." % (kod, n))
            hata += 1
        if not kod.startswith("cizelge-"):
            print("HATA: '%s' kodu 'cizelge-' ile başlamıyor." % kod)
            hata += 1
    return hata


def main():
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument("--kaynak", default=VARSAYILAN_KAYNAK)
    ap.add_argument("--mufredat", action="append", default=None,
                    help="exam_topics tohum dosyası (birden çok verilebilir)")
    ap.add_argument("--esik", type=float, default=0.34)
    ap.add_argument("--eslesmeyen", action="store_true")
    ap.add_argument("--tumu", action="store_true")
    ap.add_argument("--sql")
    a = ap.parse_args()

    # Müfredat tohumu birden fazla dosyaya yayılmış: çekirdek liste
    # exam_topics_migration.sql'de, sonradan eklenenler başka göçlerde.
    # Hepsi okunmazsa gerçekten var olan bir kazanım "yok" sayılır.
    tohumlar = a.mufredat or sorted(glob.glob("*.sql"))
    if not tohumlar:
        raise SystemExit("Müfredat tohumu bulunamadı; depo kökünden çalıştırın.")
    mufredat = mufredati_oku(tohumlar)

    yollar = sorted(glob.glob(os.path.join(a.kaynak, "*.csv")))
    if not yollar:
        raise SystemExit("CSV bulunamadı: %s" % a.kaynak)

    programlar = [dosyayi_oku(y, mufredat, a.esik) for y in yollar]

    if a.tumu:
        tum_eslesmeleri_yaz(programlar)
        return
    if a.eslesmeyen:
        eslesmeyenleri_yaz(programlar)
        return

    rapor(programlar, a.esik)

    if a.sql:
        if dogrula(programlar, mufredat):
            raise SystemExit("DOĞRULAMA BAŞARISIZ — SQL yazılmadı")
        io.open(a.sql, "w", encoding="utf-8", newline="\n").write(sql_uret(programlar))
        print("SQL yazıldı: %s" % a.sql)


if __name__ == "__main__":
    main()
