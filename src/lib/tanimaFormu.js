// Öğrenci Tanıma ve İhtiyaç Analizi Formu — alan tanımı.
//
// Kaynak: formlar/Ogrenci_Tanima_Formu.pdf (8 sayfa).
//
// ── NEDEN VERİ, NEDEN JSX DEĞİL ─────────────────────────────────
// Formda ~80 soru var. Her birini elle JSX olarak yazmak, bir soru
// eklendiğinde ya da bir seçenek değiştiğinde dosyanın içinde arama
// yapmak demekti; üç bölümün de ayrı ayrı yazılması gerekirdi.
// Tanım veri olunca tek bir çizici (TanimaFormu.jsx) üçünü de
// basıyor ve soru metinleri PDF'le yan yana karşılaştırılabiliyor.
//
// ── GÖRÜNÜRLÜK ──────────────────────────────────────────────────
// Üç bölümün üç ayrı görünürlüğü var ve bu RLS ile zorlanıyor
// (tanima_formu_migration.sql). Satır başına bölüm tutulmasının
// sebebi tam bu: RLS satır düzeyinde çalışıyor, tek satırda üç
// bölüm olsaydı C bölümünü öğrenciden gizlemenin yolu yalnızca
// "istemci onu seçmesin" olurdu — bu güvenlik değil, umut.
//
// ── ALAN TÜRLERİ ────────────────────────────────────────────────
//   metin       tek satır
//   uzunMetin   çok satır
//   secim       tek seçim (secenekler)
//   cokluSecim  birden çok seçim (secenekler)
//   olcek       1–10 arası
//   tablo       sabit sütunlu satır listesi (sutunlar)
//   tarih       tarih

export const BOLUMLER = ["A", "B", "C"];

export const BOLUM_BILGISI = {
  A: {
    ad: "Bölüm A — Öğrenci",
    aciklama: "Bu bölümü öğrenci doldurur. Veli göremez.",
    dolduran: "student",
  },
  B: {
    ad: "Bölüm B — Veli",
    aciklama: "Bu bölümü veli doldurur. Öğrenci göremez.",
    dolduran: "parent",
  },
  C: {
    ad: "Bölüm C — Koç Değerlendirmesi",
    aciklama: "Yalnız koç doldurur ve görür. Öğrenci ve veliye kapalıdır.",
    dolduran: "teacher",
  },
};

const DENEME_SUTUNLARI = [
  { anahtar: "ad",       baslik: "Deneme adı" },
  { anahtar: "tarih",    baslik: "Tarih", tur: "tarih" },
  { anahtar: "turkce",   baslik: "Türkçe",  tur: "sayi" },
  { anahtar: "sosyal",   baslik: "Sosyal",  tur: "sayi" },
  { anahtar: "mat",      baslik: "Mat.",    tur: "sayi" },
  { anahtar: "fen",      baslik: "Fen",     tur: "sayi" },
  { anahtar: "toplam",   baslik: "Toplam net", tur: "sayi" },
  { anahtar: "siralama", baslik: "Sıralama",   tur: "sayi" },
];

const AKSIYON_SUTUNLARI = [
  { anahtar: "aksiyon",  baslik: "Aksiyon" },
  { anahtar: "sorumlu",  baslik: "Sorumlu" },
  { anahtar: "termin",   baslik: "Termin", tur: "tarih" },
  { anahtar: "olcut",    baslik: "Başarı ölçütü" },
];

export const FORM = {
  // ══════════════════════════════════════════════════════════
  A: [
    {
      kod: "A1", baslik: "Kimlik ve İletişim Bilgileri",
      // Ad, okul, sınıf gibi alanlar PROFİLDE zaten var; burada
      // yeniden sorulmuyor. Formu profilin kopyası yapmak, iki yerde
      // birbirini tutmayan iki ad soyad demekti.
      not: "Ad, okul, sınıf ve iletişim bilgileriniz profilinizden alınıyor. "
         + "Eksikse profilinizden tamamlayın.",
      alanlar: [
        { anahtar: "ikamet",       etiket: "İkamet (İlçe / Şehir)", tur: "metin" },
        { anahtar: "kacinci_giris", etiket: "Sınava kaçıncı girişi", tur: "metin" },
      ],
    },
    {
      kod: "A2", baslik: "Tanışma",
      alanlar: [
        { anahtar: "kendini_tanit", etiket: "Kendini birkaç cümleyle nasıl tanıtırsın? Seni sen yapan üç özellik nedir?", tur: "uzunMetin" },
        { anahtar: "bos_zaman",     etiket: "Okul dışında zamanını en çok neyle geçiriyorsun?", tur: "uzunMetin" },
        { anahtar: "gurur",         etiket: "Son bir yılda kendinle ilgili gurur duyduğun bir şey neydi?", tur: "uzunMetin" },
      ],
    },
    {
      kod: "A3", baslik: "Akademik Geçmiş ve Mevcut Durum",
      alanlar: [
        { anahtar: "okul_ortalama",  etiket: "Okul başarı ortalaması", tur: "metin" },
        { anahtar: "sinif_siralama", etiket: "Sınıf içi sıralaması", tur: "metin" },
        { anahtar: "sevdigi_ders",   etiket: "En sevdiği ders", tur: "metin" },
        { anahtar: "zorlandigi_ders", etiket: "En zorlandığı ders", tur: "metin" },
        { anahtar: "kaynaklar",      etiket: "Kullandığı kaynaklar", tur: "metin" },
        { anahtar: "haftalik_deneme", etiket: "Haftalık deneme sayısı", tur: "metin" },
        // `aktarim`: bu tablonun altında ayrı bir eylem çıkıyor
        // (DenemeAktarimi). Çizicide anahtar adına bakmak yerine
        // tanımda durması, yeni bir aktarım gerektiğinde çiziciyi
        // değiştirmeden eklenebilmesini sağlıyor.
        { anahtar: "son_denemeler",  etiket: "Son 3 deneme", tur: "tablo",
          sutunlar: DENEME_SUTUNLARI, enCok: 3, aktarim: "deneme" },
        { anahtar: "tikanma",        etiket: "Zorlandığın derste tıkanma tam olarak nerede başlıyor?", tur: "secim",
          secenekler: ["Konu eksiği", "Soru çözememe", "Zaman yetiştirememe", "Dikkat"] },
        { anahtar: "tikanma_aciklama", etiket: "Açıklaman", tur: "uzunMetin" },
        { anahtar: "onceki_destek",  etiket: "Daha önce hangi destekleri aldın (dershane, özel ders, kurs, koçluk)? Sence ne işe yaradı, ne yaramadı?", tur: "uzunMetin" },
      ],
    },
    {
      kod: "A4", baslik: "Hedefler",
      alanlar: [
        { anahtar: "hedef_meslek",  etiket: "Hedef meslek", tur: "metin" },
        { anahtar: "tercih_1",      etiket: "Hedef bölüm — 1. tercih", tur: "metin" },
        { anahtar: "tercih_2",      etiket: "Hedef bölüm — 2. tercih", tur: "metin" },
        { anahtar: "tercih_3",      etiket: "Hedef bölüm — 3. tercih", tur: "metin" },
        { anahtar: "hedef_sehir",   etiket: "Hedef üniversite / şehir", tur: "metin" },
        { anahtar: "hedef_siralama", etiket: "Hedef sıralama veya puan", tur: "metin" },
        { anahtar: "hedef_kimin",   etiket: "Bu hedef kime ait?", tur: "secim",
          secenekler: ["Tamamen bana", "Ağırlıklı bana, kısmen aileme",
                       "Ağırlıklı aileme", "Henüz net değil"] },
        { anahtar: "hedef_inanc",   etiket: "Bu hedefe ulaşabileceğine ne kadar inanıyorsun?", tur: "olcek" },
        { anahtar: "hedef_hayal",   etiket: "Bu bölümü kazandığını hayal et. Hayatında somut olarak ne değişmiş olur?", tur: "uzunMetin" },
        { anahtar: "hedef_engel",   etiket: "Hedefine ulaşmanı engelleyebilecek en büyük üç şey nedir?", tur: "uzunMetin" },
      ],
    },
    {
      kod: "A5", baslik: "Çalışma Alışkanlıkları",
      alanlar: [
        { anahtar: "gunluk_sure",   etiket: "Günlük çalışma süresi", tur: "metin" },
        { anahtar: "nerede",        etiket: "Nerede çalışıyor", tur: "metin" },
        { anahtar: "verimli_saat",  etiket: "En verimli saat aralığı", tur: "metin" },
        { anahtar: "odak_suresi",   etiket: "Kesintisiz odak süresi", tur: "metin" },
        { anahtar: "plan",          etiket: "Plan kullanıyor musun?", tur: "secim",
          secenekler: ["Yazılı günlük/haftalık plan", "Kafamda plan var",
                       "Plansız, o an ne gelirse"] },
        { anahtar: "deneme_analiz", etiket: "Çözdüğün denemeleri analiz ediyor musun?", tur: "secim",
          secenekler: ["Düzenli, yanlış defteri tutarım", "Ara sıra bakarım",
                       "Sadece netime bakarım"] },
        { anahtar: "konu_tekrari",  etiket: "Konu tekrarı yapıyor musun?", tur: "secim",
          secenekler: ["Belirli aralıklarla", "Yalnızca deneme öncesi", "Yapmıyorum"] },
        { anahtar: "oyalanma",      etiket: "Masaya oturana kadar geçen süre ne kadar? Seni en çok ne oyalıyor?", tur: "uzunMetin" },
        { anahtar: "ekran_suresi",  etiket: "Günde ekran / telefon süren yaklaşık ne kadar? Bunun ne kadarı ders dışı?", tur: "uzunMetin" },
        { anahtar: "erteleme",      etiket: "En çok hangi dersi ertelersin? Sence neden?", tur: "uzunMetin" },
      ],
    },
    {
      kod: "A6", baslik: "Öğrenme Stili",
      alanlar: [
        { anahtar: "ogrenme_yolu",  etiket: "Bir konuyu en iyi nasıl öğrenirsin?", tur: "cokluSecim",
          secenekler: ["Dinleyerek / video", "Okuyarak", "Yazarak, not çıkararak",
                       "Başkasına anlatarak", "Bol soru çözerek"] },
        { anahtar: "anlatim_tercihi", etiket: "Konu anlatımında tercihin", tur: "secim",
          secenekler: ["Kitaptan", "Video / dijital", "Öğretmenden birebir", "Karma"] },
        { anahtar: "cozemeyince",   etiket: "Bir soruyu çözemediğinde ilk ne yaparsın?", tur: "uzunMetin" },
        { anahtar: "paragraf",      etiket: "Uzun paragrafları okurken zorlanıyor musun? Dikkatin ne kadar sürede dağılıyor?", tur: "uzunMetin" },
      ],
    },
    {
      kod: "A7", baslik: "Motivasyon, Kaygı ve Öz Yönetim",
      alanlar: [
        { anahtar: "motivasyon",    etiket: "Şu anki genel motivasyon düzeyin", tur: "olcek" },
        { anahtar: "kaygi",         etiket: "Sınav kaygı düzeyin", tur: "olcek" },
        { anahtar: "deneme_oncesi", etiket: "Denemeye girmeden hemen önce ve deneme sırasında neler hissediyorsun?", tur: "uzunMetin" },
        { anahtar: "kotu_sonuc",    etiket: "Kötü bir deneme sonucundan sonra genellikle ne oluyor? Toparlanman ne kadar sürüyor?", tur: "uzunMetin" },
        { anahtar: "iten_sey",      etiket: "Seni çalışmaya iten şey ne? Motivasyonunu en çok ne düşürüyor?", tur: "uzunMetin" },
        { anahtar: "destek",        etiket: "Zorlandığında kime danışırsın? Kimden destek görüyorsun?", tur: "uzunMetin" },
      ],
    },
    {
      kod: "A8", baslik: "Yaşam Düzeni",
      alanlar: [
        { anahtar: "yatis",         etiket: "Yatış saati", tur: "metin" },
        { anahtar: "kalkis",        etiket: "Kalkış saati", tur: "metin" },
        { anahtar: "uyku",          etiket: "Günlük uyku süresi", tur: "metin" },
        { anahtar: "spor",          etiket: "Düzenli spor / aktivite", tur: "metin" },
        { anahtar: "ogun",          etiket: "Öğün düzeni", tur: "metin" },
        { anahtar: "mesguliyet",    etiket: "Haftalık sabit meşguliyetler", tur: "metin" },
        // ── ÖZEL NİTELİKLİ ──────────────────────────────────
        // Sağlık ve psikolojik duruma ilişkin beyan, KVKK 6. madde
        // kapsamında özel nitelikli kişisel veri: ayrı açık rıza
        // gerektiriyor ve rıza yoksa KAYDEDİLEMEZ. Veritabanı da
        // aynı yeri kapatıyor (tanima_formu_migration.sql).
        { anahtar: "saglik", tur: "ozelNitelikli",
          etiket: "Koçunun bilmesinde fayda olan, çalışma düzenini etkileyen bir sağlık "
                + "durumu ya da özel bir durum var mı?",
          not: "Paylaşmak tamamen senin tercihin. Bu bilgi özel nitelikli kişisel veridir; "
             + "yalnızca açık rızanla kaydedilir, üçüncü kişilerle paylaşılmaz ve "
             + "istediğin zaman sildirebilirsin.",
          rizaMetni: "Bu bilginin koçluk hizmetinin planlanması amacıyla kaydedilmesine "
                   + "açık rıza veriyorum." },
      ],
    },
    {
      kod: "A9", baslik: "Koçluk Beklentisi",
      alanlar: [
        { anahtar: "beklenti",      etiket: "Bu süreçte benden en çok ne bekliyorsun?", tur: "uzunMetin" },
        { anahtar: "zorlama_alan",  etiket: "Hangi konuda seni zorlamamı, hangi konuda sana alan tanımamı istersin?", tur: "uzunMetin" },
        { anahtar: "iletisim",      etiket: "İletişim tercihi", tur: "secim",
          secenekler: ["Telefon", "Mesaj / WhatsApp", "Yüz yüze", "Görüntülü görüşme"] },
        { anahtar: "gorusme_sikligi", etiket: "Görüşme sıklığı tercihi", tur: "metin" },
        { anahtar: "ulasilabilir",  etiket: "Ulaşılabilir olduğun saatler", tur: "metin" },
        { anahtar: "iki_soz",       etiket: "Bir sonraki görüşmeye kadar yapacağına söz verdiğin iki somut şey", tur: "uzunMetin" },
      ],
    },
  ],

  // ══════════════════════════════════════════════════════════
  B: [
    {
      kod: "B1", baslik: "Veli Bilgileri",
      not: "Ad, yakınlık ve iletişim bilgileriniz öğrencinin profilinden alınıyor.",
      alanlar: [
        { anahtar: "ulasilabilir",  etiket: "Ulaşılabilir saatler", tur: "metin" },
      ],
    },
    {
      kod: "B2", baslik: "Aile Yapısı ve Ev Ortamı",
      alanlar: [
        { anahtar: "evde_kisi",     etiket: "Evde yaşayan kişi sayısı", tur: "metin" },
        { anahtar: "kardes",        etiket: "Kardeş sayısı ve yaşları", tur: "metin" },
        { anahtar: "kendi_odasi",   etiket: "Öğrencinin kendi odası var mı?", tur: "secim",
          secenekler: ["Var", "Yok", "Paylaşıyor"] },
        { anahtar: "ortam_uygun",   etiket: "Çalışma ortamının uygunluğu", tur: "metin" },
        { anahtar: "kim_takip",     etiket: "Evde öğrencinin ders sürecini kim takip ediyor? Bu takip nasıl işliyor?", tur: "uzunMetin" },
        { anahtar: "zorlastiran",   etiket: "Evde çalışmayı zorlaştıran bir durum var mı? (gürültü, yoğun misafir, ev içi sorumluluklar vb.)", tur: "uzunMetin" },
      ],
    },
    {
      kod: "B3", baslik: "Velinin Gözünden Öğrenci",
      alanlar: [
        { anahtar: "guclu_yonler",  etiket: "Çocuğunuzun en güçlü üç yönü nedir?", tur: "uzunMetin" },
        { anahtar: "gelisecek",     etiket: "Geliştirilmesi gerektiğini düşündüğünüz üç yön nedir?", tur: "uzunMetin" },
        { anahtar: "tikanma",       etiket: "Sizce şu anda tam olarak nerede tıkanıyor?", tur: "uzunMetin" },
        { anahtar: "iyi_donem",     etiket: "Geçmişte gerçekten iyi gittiği bir dönem oldu mu? O dönemde ne farklıydı?", tur: "uzunMetin" },
      ],
    },
    {
      kod: "B4", baslik: "Beklentiler ve Hedef Uyumu",
      alanlar: [
        { anahtar: "veli_hedefi",   etiket: "Sizin hedefiniz (bölüm / meslek)", tur: "metin" },
        { anahtar: "ogrenci_hedefi", etiket: "Öğrencinin belirttiği hedef", tur: "metin" },
        { anahtar: "hedef_uyumu",   etiket: "Hedef uyumu", tur: "secim",
          secenekler: ["Tamamen örtüşüyor", "Kısmen örtüşüyor", "Örtüşmüyor"] },
        { anahtar: "guven",         etiket: "Sürecin sonunda beklentinizin karşılanacağına dair güveniniz", tur: "olcek" },
        { anahtar: "kaygi",         etiket: "Bu süreçte sizin en büyük kaygınız ne?", tur: "uzunMetin" },
      ],
    },
    {
      kod: "B5", baslik: "Geçmiş Destekler ve Ev Kuralları",
      alanlar: [
        { anahtar: "onceki_destek", etiket: "Daha önce alınan destekler (dershane, özel ders, koçluk, psikolojik destek) ve sonuçları", tur: "uzunMetin" },
        { anahtar: "ekran_kurali",  etiket: "Evde ekran / telefon kuralı", tur: "secim",
          secenekler: ["Var ve uygulanıyor", "Var ama uygulanmıyor", "Yok"] },
        { anahtar: "odul",          etiket: "Ödül / harçlık sistemi", tur: "secim",
          secenekler: ["Başarıya bağlı", "Sabit", "Yok"] },
        { anahtar: "ders_saatleri", etiket: "Evde belirlenmiş ders çalışma saatleri", tur: "metin" },
        { anahtar: "yatma_kurali",  etiket: "Yatma saati kuralı", tur: "metin" },
      ],
    },
    {
      kod: "B6", baslik: "İletişim Protokolü",
      not: "Öğrenciyle yapılan görüşmelerin içeriği, öğrencinin güvenliğini ilgilendiren "
         + "durumlar dışında sizinle birebir paylaşılmaz.",
      alanlar: [
        { anahtar: "rapor_sikligi", etiket: "Raporlama sıklığı", tur: "secim",
          secenekler: ["Haftalık", "İki haftada bir", "Aylık"] },
        { anahtar: "rapor_kanali",  etiket: "Raporlama kanalı", tur: "secim",
          secenekler: ["Telefon görüşmesi", "Yazılı rapor", "Yüz yüze toplantı"] },
        { anahtar: "derhal_aranma", etiket: "Hangi durumlarda derhal aranmak istersiniz?", tur: "uzunMetin" },
      ],
    },
  ],

  // ══════════════════════════════════════════════════════════
  C: [
    {
      kod: "C1", baslik: "Görüşme Gözlemi",
      alanlar: [
        { anahtar: "tutum",         etiket: "Görüşme sırasındaki genel tutum (iletişime açıklık, göz teması, savunmacılık, isteklilik)", tur: "uzunMetin" },
        { anahtar: "hazir_bulunus", etiket: "Sürece hazır bulunuşluk", tur: "secim",
          secenekler: ["Yüksek", "Orta", "Düşük", "Dirençli"] },
      ],
    },
    {
      kod: "C2", baslik: "Profil Özeti",
      alanlar: [
        { anahtar: "ogrenme_stili", etiket: "Baskın öğrenme stili", tur: "metin" },
        { anahtar: "guclu_alan",    etiket: "Güçlü ders alanı", tur: "metin" },
        { anahtar: "zayif_alan",    etiket: "Kritik zayıf alan", tur: "metin" },
        { anahtar: "baslangic",     etiket: "Tahmini başlangıç seviyesi", tur: "metin" },
        { anahtar: "profil_ozeti",  etiket: "Üç cümleyle öğrenci profili", tur: "uzunMetin" },
      ],
    },
    {
      kod: "C3", baslik: "Risk Alanları",
      alanlar: [
        { anahtar: "riskler",       etiket: "Öne çıkan riskler", tur: "cokluSecim",
          secenekler: ["Hedef sahipliği zayıf", "Sınav kaygısı", "Ekran / dikkat",
                       "Uyku düzeni", "Aile baskısı", "Ağır konu eksiği",
                       "Plan ve disiplin", "Motivasyon dalgalanması"] },
        { anahtar: "kritik_risk",   etiket: "En kritik risk ve buna yönelik ilk müdahale yöntemi", tur: "uzunMetin" },
      ],
    },
    {
      kod: "C4", baslik: "İlk İki Haftanın Aksiyon Planı",
      alanlar: [
        { anahtar: "aksiyonlar",    etiket: "Aksiyonlar", tur: "tablo",
          sutunlar: AKSIYON_SUTUNLARI, enCok: 8 },
      ],
    },
    {
      kod: "C5", baslik: "Takip",
      alanlar: [
        { anahtar: "sonraki_gorusme", etiket: "Bir sonraki görüşme tarihi", tur: "tarih" },
        { anahtar: "gorusme_bicimi",  etiket: "Görüşme biçimi", tur: "metin" },
        { anahtar: "veli_bilgilendirme", etiket: "Velinin bilgilendirileceği tarih", tur: "tarih" },
        { anahtar: "program_teslim",  etiket: "Programın teslim tarihi", tur: "tarih" },
      ],
    },
  ],
};

/** Bir bölümün bütün alanları, düz liste hâlinde. */
export function bolumunAlanlari(bolum) {
  return (FORM[bolum] ?? []).flatMap(g => g.alanlar);
}

/** Bölümdeki özel nitelikli alanların anahtarları. */
export function ozelNitelikliAlanlar(bolum) {
  return bolumunAlanlari(bolum).filter(a => a.tur === "ozelNitelikli").map(a => a.anahtar);
}

/** Doldurulmuş alan sayısı / toplam — ilerleme çubuğu için. */
export function doluluk(bolum, icerik) {
  const alanlar = bolumunAlanlari(bolum);
  const dolu = alanlar.filter(a => {
    const d = icerik?.[a.anahtar];
    if (Array.isArray(d)) return d.length > 0;
    return d !== undefined && d !== null && String(d).trim() !== "";
  }).length;
  return { dolu, toplam: alanlar.length };
}
