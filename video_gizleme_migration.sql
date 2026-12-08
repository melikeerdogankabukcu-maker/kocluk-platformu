-- ============================================================
-- Migration: kaynak videosu listeden çıkarılabilsin ('gizli')
-- Supabase Dashboard > SQL Editor > yapıştır > Run
-- Yalnız public şema, idempotent.
-- ============================================================
--
-- ── SORUN ───────────────────────────────────────────────────
-- Bir oynatma listesi içe aktarılınca KANALIN HER VİDEOSU geliyor:
-- "kampa hoş geldiniz", "abone olmayı unutmayın", tanıtım fragmanı.
-- Bunlar ödev olarak atanacak şeyler değil ama listede konu
-- videolarının arasında duruyor ve koç her seçimde onları eliyor.
--
-- ── NEDEN SİLME DEĞİL ───────────────────────────────────────
-- İlk akla gelen satırı DELETE etmek. Ama "Yenile" (yenidenAktar)
-- listeyi YouTube'dan baştan okuyor ve tabloda olmayan her videoyu
-- YENİ sayıyor: silinen tanıtım videoları ilk yenilemede geri
-- gelirdi. Koç aynı işi her seferinde tekrar yapardı ve sebebini
-- bulmak zor olurdu.
--
-- Bu yüzden çıkarma bir DURUM: video kayıtta kalıyor, 'gizli'
-- işaretleniyor. Yenileme onu tanıyor ve dokunmuyor; koç isterse
-- geri alabiliyor. Veri kaybı da yok.
--
-- ── 'kaldirildi' İLE AYNI ŞEY DEĞİL ─────────────────────────
-- 'kaldirildi' = YouTube'da artık yok (kanal sahibi sildi/gizledi).
-- 'gizli'      = duruyor ama KOÇ bu listede istemiyor.
-- İkisini tek değere katlamak, "video kayboldu mu yoksa ben mi
-- çıkardım" sorusunu cevapsız bırakırdı.

ALTER TABLE kaynak_videolari DROP CONSTRAINT IF EXISTS kaynak_videosu_durum;
ALTER TABLE kaynak_videolari ADD CONSTRAINT kaynak_videosu_durum
  CHECK (durum IN ('var', 'kaldirildi', 'gizli'));

-- ------------------------------------------------------------
-- DAVRANIŞ SINAMASI
-- ------------------------------------------------------------
-- SQL Editor sorguları TABLO SAHİBİ olarak çalışır ve sahibe RLS
-- UYGULANMAZ; `SET LOCAL ROLE authenticated` olmadan politikalar hiç
-- devreye girmez. RAISE NOTICE görünmediği için sonuç geçici tabloya
-- yazılıp en sonda SATIR olarak dönüyor.
DROP TABLE IF EXISTS _sinama_sonucu;
CREATE TEMP TABLE _sinama_sonucu (sonuc TEXT);

DO $test$
DECLARE
  koc UUID; ogr UUID; k_id UUID; v_id UUID;
  red BOOLEAN; n INT; gecen INT := 0;
BEGIN
  SELECT teacher_id, student_id INTO koc, ogr
    FROM teacher_students WHERE durum = 'onaylandi' LIMIT 1;
  IF ogr IS NULL THEN
    INSERT INTO _sinama_sonucu VALUES
      ('ATLANDI - onayli koc-ogrenci cifti yok, davranis sinanamadi');
    RETURN;
  END IF;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);

  INSERT INTO video_kaynaklari (tur, baslik, kanal, dis_id, adres)
    VALUES ('youtube_liste', 'Gizleme sinamasi', 'Sinama', 'PLgizli1', 'https://x')
    RETURNING id INTO k_id;
  INSERT INTO kaynak_videolari (kaynak_id, dis_id, baslik, sira)
    VALUES (k_id, 'dQw4w9WgXcQ', 'Tanitim videosu', 1) RETURNING id INTO v_id;

  -- a) koç videoyu gizleyebiliyor
  UPDATE kaynak_videolari SET durum = 'gizli' WHERE id = v_id;
  SELECT count(*) INTO n FROM kaynak_videolari WHERE id = v_id AND durum = 'gizli';
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA a: gizli yazilamadi'; END IF;
  gecen := gecen + 1;

  -- b) geri alabiliyor
  UPDATE kaynak_videolari SET durum = 'var' WHERE id = v_id;
  SELECT count(*) INTO n FROM kaynak_videolari WHERE id = v_id AND durum = 'var';
  IF n <> 1 THEN RAISE EXCEPTION 'SINAMA b: geri alinamadi'; END IF;
  gecen := gecen + 1;

  -- c) uydurma durum HÂLÂ reddediliyor (kısıt gevşetilmedi, genişletildi)
  red := false;
  BEGIN
    UPDATE kaynak_videolari SET durum = 'bilinmiyor' WHERE id = v_id;
  EXCEPTION WHEN check_violation THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA c: gecersiz durum kabul edildi'; END IF;
  gecen := gecen + 1;

  -- d) ÖĞRENCİ gizleyemiyor: liste koçun kararı
  PERFORM set_config('request.jwt.claims', json_build_object('sub', ogr)::text, true);
  red := false;
  BEGIN
    UPDATE kaynak_videolari SET durum = 'gizli' WHERE id = v_id;
    IF NOT FOUND THEN red := true; END IF;
  EXCEPTION WHEN insufficient_privilege THEN red := true; END;
  IF NOT red THEN RAISE EXCEPTION 'SINAMA d: ogrenci videoyu gizleyebildi'; END IF;
  gecen := gecen + 1;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', koc)::text, true);
  DELETE FROM video_kaynaklari WHERE id = k_id;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);

  INSERT INTO _sinama_sonucu VALUES
    (format('GECTI - %s davranis sinamasi', gecen));
END $test$;

SELECT sonuc AS "video_gizleme" FROM _sinama_sonucu;
