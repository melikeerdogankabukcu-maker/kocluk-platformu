-- ============================================================
-- 7. SINIF MÜFREDATI (Türkiye Yüzyılı Maarif Modeli)
--
-- Kaynak: MEB Öğretim Programları — tymm.meb.gov.tr, her dersin
-- 7. sınıf temalarındaki "İçerik Çerçevesi" bölümü. Tema adları
-- değil, çerçevedeki konu maddeleri alındı: "4. Tema: Geometrik
-- Nicelikler" bir öğrencinin çalışacağı konu değil, "Daire ve Daire
-- Diliminin Alanı" öyle.
--
-- ── NEDEN GEREKTİ ───────────────────────────────────────────
-- exam_topics'te 7. sınıf müfredatı YOKTU. LGS tohumu 8. sınıf
-- içeriği. 7. sınıf hazır çalışma programı (cizelge-7-sinif) bu
-- yüzden konu analizine girmiyordu: satırların konusu hiçbir
-- kazanıma denk gelmiyor, öğrencinin "Konu ilerlemesi" listesinde
-- hiçbir sınav verisiyle kesişmeyen satırlar olarak görünüyordu.
--
-- ── exam_type NEDEN '7. Sınıf' ──────────────────────────────
-- 'LGS' altına sinif=7 ile koymak da mümkündü ama LGS listesi
-- karışırdı: LGS sınavı yalnız 8. sınıf içeriğinden soruluyor ve
-- koç sınav sonucu girerken 7. sınıf konularını da görürdü.
-- Arayüz sınav türlerini veriden okuyor (TopicsContext), o yüzden
-- yeni tür kendiliğinden listeye giriyor.
--
-- ── TÜRKÇE'NİN FARKI ────────────────────────────────────────
-- Maarif Türkçe programı tema + beceri üzerine kurulu; dil bilgisi
-- ayrı ünite DEĞİL. İçerik çerçevesinde "Motivasyon", "Çalışkanlık",
-- "Çözümleme" gibi değer ve beceri maddeleri de var — bunlar
-- çalışılacak konu değil, o yüzden alınmadı. Aşağıdaki Türkçe
-- listesi çerçevedeki dil/metin maddeleri ile öğrenme çıktılarında
-- adı AÇIKÇA geçen dil bilgisi konularından oluşuyor (isim ve fiil
-- çekim ekleri, zarflar, yazım, noktalama).
--
-- İçerik doğruluğu size ait. Eksik ya da fazla gördüğünüzü
-- Konu Yönetimi ekranından düzeltebilirsiniz.
--
-- TEKRAR ÇALIŞTIRILABİLİR: aynı satır varsa atlanıyor.
--
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- ============================================================

DO $$
DECLARE
  v_admin   UUID;
  v_eklenen INT;
BEGIN
  SELECT id INTO v_admin FROM public.users WHERE role = 'admin' ORDER BY created_at LIMIT 1;
  IF v_admin IS NULL THEN
    RAISE EXCEPTION 'Admin hesabi bulunamadi — once admin_rolu_migration.sql calistirilmali';
  END IF;

  INSERT INTO public.exam_topics (exam_type, subject, topic, sira, aktif, sahip_id, mufredat, sinif)
  SELECT v.exam_type, v.subject, v.topic, v.sira, true, v_admin, '2027', 7
  FROM (VALUES

    -- ═══════════ Türkçe (22) ═══════════
    ('7. Sınıf','Türkçe','Söz Varlığı',1),
    ('7. Sınıf','Türkçe','Metin Yapıları',2),
    ('7. Sınıf','Türkçe','Düşünceyi Geliştirme Yolları',3),
    ('7. Sınıf','Türkçe','Söz Sanatları',4),
    ('7. Sınıf','Türkçe','Derin Anlam',5),
    ('7. Sınıf','Türkçe','Açık ve Örtük İfade',6),
    ('7. Sınıf','Türkçe','Görselle İletilen Anlam',7),
    ('7. Sınıf','Türkçe','Anahtar Kelime',8),
    ('7. Sınıf','Türkçe','Geçiş ve Bağlantı İfadeleri',9),
    ('7. Sınıf','Türkçe','Medya İçerikleri',10),
    ('7. Sınıf','Türkçe','İkna Etme Teknikleri',11),
    ('7. Sınıf','Türkçe','İsim Çekim Ekleri',12),
    ('7. Sınıf','Türkçe','Fiil Çekim Ekleri (Kip ve Kişi)',13),
    ('7. Sınıf','Türkçe','Zarflar',14),
    ('7. Sınıf','Türkçe','Yazım Kuralları',15),
    ('7. Sınıf','Türkçe','Noktalama İşaretleri',16),
    ('7. Sınıf','Türkçe','Hazırlıklı Konuşma',17),
    ('7. Sınıf','Türkçe','Sözlü Sunum',18),
    ('7. Sınıf','Türkçe','Tartışma',19),
    ('7. Sınıf','Türkçe','Çoklu Ortam Ögeleri',20),
    ('7. Sınıf','Türkçe','Okuma Alışkanlığı',21),
    ('7. Sınıf','Türkçe','Dijital Okuma',22),

    -- ═══════════ Matematik (21) ═══════════
    ('7. Sınıf','Matematik','Tam Sayılar',1),
    ('7. Sınıf','Matematik','Rasyonel Sayılar ve Farklı Temsilleri',2),
    ('7. Sınıf','Matematik','Rasyonel Sayılarda Karşılaştırma ve Sıralama',3),
    ('7. Sınıf','Matematik','Rasyonel Sayılarla İşlemler ve Problem Çözme',4),
    ('7. Sınıf','Matematik','Oran',5),
    ('7. Sınıf','Matematik','Orantılı Durumlar',6),
    ('7. Sınıf','Matematik','Doğru Orantılı Durumlara İlişkin Problem Çözme',7),
    ('7. Sınıf','Matematik','Cebirsel İfadelerle İşlemler',8),
    ('7. Sınıf','Matematik','Denklem ve Eşitsizlikler',9),
    ('7. Sınıf','Matematik','İspat',10),
    ('7. Sınıf','Matematik','Cebirsel İfadelerle İşlemler ve Algoritma',11),
    ('7. Sınıf','Matematik','Yansıma Dönüşümü',12),
    ('7. Sınıf','Matematik','Orta Dikme ve Açıortay İnşası',13),
    ('7. Sınıf','Matematik','Cisimlerin Farklı Yönlerden Görünümleri',14),
    ('7. Sınıf','Matematik','Dikdörtgenler Prizmasının Hacmi ve Yüzey Alanı',15),
    ('7. Sınıf','Matematik','Hacim Ölçme Birimleri',16),
    ('7. Sınıf','Matematik','Eşkenar Dörtgen ve Yamuk',17),
    ('7. Sınıf','Matematik','Daire ve Daire Diliminin Alanı',18),
    ('7. Sınıf','Matematik','Üçgenlerde Kenarortay ve İnşası, Açıortay, Yükseklik',19),
    ('7. Sınıf','Matematik','Kategorik ve Nicel (Sürekli) Veri Dağılımları',20),
    ('7. Sınıf','Matematik','Teorik Olasılık',21),

    -- ═══════════ Fen Bilimleri (17) ═══════════
    ('7. Sınıf','Fen Bilimleri','Türkiye ve Uzay Araştırmaları',1),
    ('7. Sınıf','Fen Bilimleri','Uzayda Neler Var?',2),
    ('7. Sınıf','Fen Bilimleri','Kuvvet, İş ve Enerji İlişkisi',3),
    ('7. Sınıf','Fen Bilimleri','Enerji Dönüşümleri',4),
    ('7. Sınıf','Fen Bilimleri','Sindirim Sistemi',5),
    ('7. Sınıf','Fen Bilimleri','Dolaşım Sistemi',6),
    ('7. Sınıf','Fen Bilimleri','Solunum Sistemi',7),
    ('7. Sınıf','Fen Bilimleri','Boşaltım Sistemi',8),
    ('7. Sınıf','Fen Bilimleri','Işığın Kırılması',9),
    ('7. Sınıf','Fen Bilimleri','Mercekler',10),
    ('7. Sınıf','Fen Bilimleri','Maddenin Tanecikli Yapısı',11),
    ('7. Sınıf','Fen Bilimleri','Saf Maddeler',12),
    ('7. Sınıf','Fen Bilimleri','Karışımlar',13),
    ('7. Sınıf','Fen Bilimleri','Karışımların Ayrılması',14),
    ('7. Sınıf','Fen Bilimleri','Elektrik Yükleri ve Elektriklenme',15),
    ('7. Sınıf','Fen Bilimleri','Besin Zinciri ve Enerji Akışı',16),
    ('7. Sınıf','Fen Bilimleri','Sürdürülebilir Yaşam',17),

    -- ═══════════ Sosyal Bilgiler (17) ═══════════
    ('7. Sınıf','Sosyal Bilgiler','Gruplarda ve Sosyal Hayatta İletişimin Önemi',1),
    ('7. Sınıf','Sosyal Bilgiler','Özel Gereksinimli Bireyler İçin Fırsat Eşitliği',2),
    ('7. Sınıf','Sosyal Bilgiler','Millî Meseleler Karşısında Türk Toplumunun Tutum ve Davranışları',3),
    ('7. Sınıf','Sosyal Bilgiler','Küreselleşmenin İnsan ve Toplum Hayatına Etkisi',4),
    ('7. Sınıf','Sosyal Bilgiler','Bölgesel ve Küresel Sorunların Çözümünde Ülkemizin Rolü',5),
    ('7. Sınıf','Sosyal Bilgiler','Osmanlı Devleti''nin Cihan Devleti Hâline Gelmesini Sağlayan Politikalar',6),
    ('7. Sınıf','Sosyal Bilgiler','Osmanlı Devleti''nin Uygulamaya Koyduğu Yenilikler',7),
    ('7. Sınıf','Sosyal Bilgiler','Osmanlı Kültür ve Medeniyeti',8),
    ('7. Sınıf','Sosyal Bilgiler','Türkiye Cumhuriyeti''nin Nitelikleri',9),
    ('7. Sınıf','Sosyal Bilgiler','Türkiye Cumhuriyeti''nin Yönetim Yapısı',10),
    ('7. Sınıf','Sosyal Bilgiler','Ülkemizde Demokrasinin Gelişimi',11),
    ('7. Sınıf','Sosyal Bilgiler','Demokrasinin Uygulanma Sürecinde Karşılaşılan Sorunlar',12),
    ('7. Sınıf','Sosyal Bilgiler','Millî Kalkınma Hamleleri',13),
    ('7. Sınıf','Sosyal Bilgiler','Ekonomik Gelişmişlik ile Üretim, Dağıtım ve Tüketim Arasındaki Döngü',14),
    ('7. Sınıf','Sosyal Bilgiler','Bilimsel ve Teknolojik Gelişmelerin Gelecekteki Hayata Etkisi',15),
    ('7. Sınıf','Sosyal Bilgiler','Sosyal Bilimlerin Çalışma Alanları',16),
    ('7. Sınıf','Sosyal Bilgiler','Toplumsal Hayatta Karşılaşılabilecek Problemlere Çözüm Üretme',17),

    -- ═══════════ İngilizce (8) ═══════════
    ('7. Sınıf','İngilizce','School Life & Education',1),
    ('7. Sınıf','İngilizce','Classroom Life & Learning',2),
    ('7. Sınıf','İngilizce','Personal Life & Well-Being',3),
    ('7. Sınıf','İngilizce','Family Life & Home',4),
    ('7. Sınıf','İngilizce','Life in the Neighbourhood & City and Social Life',5),
    ('7. Sınıf','İngilizce','Life in the World & Culture',6),
    ('7. Sınıf','İngilizce','Life in Nature',7),
    ('7. Sınıf','İngilizce','Life in the Universe & Future',8),

    -- ═══════════ Din Kültürü (20) ═══════════
    ('7. Sınıf','Din Kültürü','Varlıklar Âlemi',1),
    ('7. Sınıf','Din Kültürü','Dünya ve Ahiret Hayatı',2),
    ('7. Sınıf','Din Kültürü','Melek ve Ahiret İnancının İnsan Davranışına Etkileri',3),
    ('7. Sınıf','Din Kültürü','Bir Sure Öğreniyorum: Nâs Suresi',4),
    ('7. Sınıf','Din Kültürü','Hac ve Umre İbadeti',5),
    ('7. Sınıf','Din Kültürü','Kurban İbadeti',6),
    ('7. Sınıf','Din Kültürü','Hac ve Kurban İbadetinin Kültürümüze Yansımaları',7),
    ('7. Sınıf','Din Kültürü','Bir Sure Öğreniyorum: Kâfirun Suresi',8),
    ('7. Sınıf','Din Kültürü','Din Anlayışındaki Yorum Farklılıkları',9),
    ('7. Sınıf','Din Kültürü','İslam Düşüncesinde Yorum Biçimleri',10),
    ('7. Sınıf','Din Kültürü','Kültürümüzdeki Tasavvufi Yorumlar',11),
    ('7. Sınıf','Din Kültürü','Alevilik Bektaşilik ile İlgili Temel Kavramlar ve Cem Erkânları',12),
    ('7. Sınıf','Din Kültürü','Hz. Muhammed''in Daveti: Mekke Dönemi',13),
    ('7. Sınıf','Din Kültürü','Hicret',14),
    ('7. Sınıf','Din Kültürü','Hz. Muhammed''in Daveti: Medine Dönemi',15),
    ('7. Sınıf','Din Kültürü','Bir Sure Öğreniyorum: Nasr Suresi',16),
    ('7. Sınıf','Din Kültürü','Yahudilik',17),
    ('7. Sınıf','Din Kültürü','Hristiyanlık',18),
    ('7. Sınıf','Din Kültürü','Hinduizm',19),
    ('7. Sınıf','Din Kültürü','Budizm',20)
  ) AS v(exam_type, subject, topic, sira)
  -- Tekillik kısıtının tamamı (mufredat, exam_type, subject, topic, sinif)
  -- karşılaştırılıyor; kısıttan dar bir kontrol, ikinci çalıştırmada
  -- kopya satır üretir ya da çakışma hatası verirdi.
  WHERE NOT EXISTS (
    SELECT 1 FROM public.exam_topics e
    WHERE e.mufredat  = '2027'
      AND e.exam_type = v.exam_type
      AND e.subject   = v.subject
      AND e.topic     = v.topic
      AND e.sinif     = 7
  );

  GET DIAGNOSTICS v_eklenen = ROW_COUNT;
  RAISE NOTICE '7. sinif: eklenen konu sayisi %', v_eklenen;
END $$;


-- ============================================================
-- DOĞRULAMA
-- ============================================================

-- 1) Ders başına konu sayısı. Beklenen 6 ders / 105 konu:
--    Din Kültürü 20 · Fen Bilimleri 17 · İngilizce 8 ·
--    Matematik 21 · Sosyal Bilgiler 17 · Türkçe 22
SELECT subject, count(*) AS konu
FROM exam_topics
WHERE exam_type = '7. Sınıf' AND mufredat = '2027'
GROUP BY subject
ORDER BY subject;

-- 2) Diğer müfredatlar bozulmadı mı? (bu göç yalnız '7. Sınıf' ekliyor)
SELECT exam_type, count(DISTINCT subject) AS ders, count(*) AS konu
FROM exam_topics
GROUP BY exam_type
ORDER BY exam_type;
