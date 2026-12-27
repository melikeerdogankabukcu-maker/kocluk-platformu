import { useState, useEffect, useRef, Fragment } from "react";
import { supabase } from "../supabase";
import { calistir, hatalariBildir } from "../lib/db";
import { branslariEkle, kocEtiketi } from "../lib/branslar";
import { odevDosyalari, yeniDosyaYolu, DOSYA_SINIRI, BOYUT_SINIRI_MB } from "../lib/odevDosyalari";
import { gorseliKucult, listeyiKucult } from "../lib/gorselKucult";
import { useTercih } from "../lib/TercihContext";
import { avatarSimgesi } from "../lib/avatarlar";
import { useTopics } from "../lib/TopicsContext";
import { genelDegerlendirmeStil } from "../lib/analizHelpers";
import { computeTopicProgress, planOzeti } from "../lib/progressHelpers";
import { ogrencininBloklari } from "../lib/planVerisi";
import { sureMetni } from "../lib/calismaPlani";
import { testOzeti, testOzetMetni } from "../lib/testHelpers";
import { fmtTime } from "../lib/lessonHelpers";
import { useAnaliz } from "../hooks/useAnaliz";
import Card from "../components/Card";
import { RENK, SIMGE } from "../lib/tasarim";
import SectionTitle from "../components/SectionTitle";
import StatCard from "../components/StatCard";
import TaskItem from "../components/TaskItem";
import ProgressBar from "../components/ProgressBar";
import AlertChip from "../components/AlertChip";
import LessonPlanner from "../components/LessonPlanner";
import HaftalikProgram from "../components/HaftalikProgram";
import VideoKaynaklari from "../components/VideoKaynaklari";
import TanimaFormu from "../components/TanimaFormu";
import { ogrencininSinavlari, suzmeEtkiliMi, suzmeGerekcesi } from "../lib/ogrenciSinavi";
import { ogrencininKitaplari } from "../lib/kaynakErisim";
import Mesajlar from "../components/Mesajlar";
import Modal from "../components/Modal";
import SinavAnalizi from "../components/SinavAnalizi";
import HaftalikOzet from "../components/HaftalikOzet";
import Asistan from "../components/Asistan";
import Bolum from "../components/Bolum";
import PanelDuzen from "../components/PanelDuzen";
import SayfaGezinme, { ALT_SERIT_YUKSEKLIGI } from "../components/SayfaGezinme";
import { useSayfa } from "../hooks/useSayfa";
import {
  OGRENCI_SAYFALARI, modulleriSuz, modulleriSirala, sayfaModulleri,
  doluSayfalar, sayfalariKaydet, sayfaSirasiniUygula,
} from "../lib/moduller";
import { DuzenDugmesi, ModulListesi, SirayiSifirla } from "../components/ModulDuzeni";
import { useGenisEkran } from "../hooks/useGenisEkran";
import CalismaPlani from "../components/CalismaPlani";
import KendiGoreviFormu from "../components/KendiGoreviFormu";
import BaglantiYonetimi from "../components/BaglantiYonetimi";
import Rozetler from "../components/Rozetler";
import SeviyeAvatar from "../components/SeviyeAvatar";
import OgrenciAvatari from "../components/OgrenciAvatari";
import HesabiSil from "../components/HesabiSil";
import HaftaninSozu from "../components/HaftaninSozu";
import HaftalikNot from "../components/HaftalikNot";
import Hatirlatma from "../components/Hatirlatma";
import HedefSeridi from "../components/HedefSeridi";
import HedefPanosu from "../components/HedefPanosu";
import AvatarSecimi from "../components/AvatarSecimi";
import DuzeyKapisi from "../components/DuzeyKapisi";
import useAvatarlar from "../hooks/useAvatarlar";
import SinavHedefi from "../components/SinavHedefi";
import GuvenliBaglanti from "../components/GuvenliBaglanti";
import SoruBankasi from "../components/SoruBankasi";
import KonuTakibi from "../components/KonuTakibi";
import Testlerim from "../components/Testlerim";
import Envanterlerim from "../components/Envanterlerim";
import OkumaKartim from "../components/OkumaKartim";
import { HaftalikSoruGrafigi, CalismaSerisi, DogrulukTrendi, DersDagilimi, CalismaSuresiGrafigi } from "../components/CalismaGrafikleri";
import { useProgramAtama } from "../hooks/useProgramAtama";
import { programTakvimOgeleri, atamaProgrami } from "../lib/studyPrograms";

// ── ÖĞRENCİ PANELİNİN MODÜL KAYDI ───────────────────────────────
// Panelin bütün bölümleri burada tek listede: hangi sayfada, hangi
// sütunda, hangi bildirim kimliklerinin sahibi. Liste bileşenin
// DIŞINDA, çünkü içeriği değil yapıyı anlatıyor ve her çizimde
// yeniden kurulması gereksiz.
//
// `hedefler` olmadan bildirim kırılır: başka sayfadaki bir bölüm
// DOM'da bulunmadığı için bolumeGit sessizce hiçbir şey yapmaz.
// Yeni bir bölüm eklerken kimliklerini buraya yazmak şart.
// `ad` ve `simge` yalnız SIRALAMA KİPİNDE kullanılıyor: modülün
// içeriği çizilmediğinde kullanıcı neyi taşıdığını buradan okuyor.
// Kartın kendi başlığından türetilemezdi — başlık modülün içinde,
// bazen bir sayaçla birlikte ("Gruplar (3)") kuruluyor.
const OGRENCI_MODULLERI = [
  { id: "ozet",      ad: "Özet",                 simge: SIMGE.bugun,     sayfa: "bugun",    sutun: "ana", hedefler: ["bolum-haftalik-not"] },
  { id: "plan",      ad: "Haftalık Planım",      simge: SIMGE.plan,      sayfa: "bugun",    sutun: "ana", hedefler: ["bolum-plan"] },
  { id: "takvim",    ad: "Takvimim",             simge: SIMGE.takvim,    sayfa: "bugun",    sutun: "ana", hedefler: ["bolum-ders"] },
  // Başarılar GELİŞİM sayfasındaydı; oraya ancak netlerine bakmaya
  // giden öğrenci uğruyordu, yani rozet en çok ihtiyaç duyulan anda
  // — her gün panele girildiğinde — görünmüyordu. Oyunlaştırmanın
  // işe yaraması görünür olmasına bağlı.
  //
  // Yan sütunda: ana sütun günün işi (plan, takvim), rozet ona
  // eşlik ediyor, önüne geçmiyor.
  { id: "basarilar", ad: "Başarılarım",          simge: SIMGE.basari,    sayfa: "bugun",    sutun: "yan", hedefler: ["bolum-rozet", "bolum-seviye"] },

  { id: "test-ekle", ad: "Test Çözdüm",          simge: SIMGE.test,      sayfa: "calisma",  sutun: "ana", hedefler: ["bolum-test"] },
  { id: "kaynaklar", ad: "Programım ve Kaynaklarım", simge: SIMGE.kaynak, sayfa: "calisma", sutun: "yan",
    hedefler: ["bolum-program", "bolum-soru-bankasi", "bolum-testler",
               "bolum-envanter", "bolum-okuma"] },

  { id: "gelisim",   ad: "Gelişimim",            simge: SIMGE.gelisim,   sayfa: "gelisim",  sutun: "ana", hedefler: ["bolum-sinav"] },
  { id: "grafikler", ad: "Çalışma Grafiklerim",  simge: SIMGE.grafik,    sayfa: "gelisim",  sutun: "yan", hedefler: ["bolum-grafik"] },
  // Konu takibi gelişim sayfasında: "müfredatın ne kadarı bitti"
  // sorusu, netler ve çalışma grafikleriyle aynı soruya bakıyor.
  { id: "konu-takibi", ad: "Konu Takibim",       simge: SIMGE.konu,      sayfa: "gelisim",  sutun: "yan", hedefler: ["bolum-konu-takibi"] },

  { id: "mesajlar",  ad: "Mesajlar",             simge: SIMGE.mesaj,     sayfa: "iletisim", sutun: "ana", hedefler: ["bolum-mesaj"] },
  // Koçlarım SOSYAL sayfasında: koçla bağ kurmak ve koça yazmak aynı
  // işin iki yüzü. Önceden "Koçlarım ve Program" diye tek bölümdeydi
  // ve program/kaynak sekmelerinin arasında kayboluyordu.
  { id: "baglantilar", ad: "Koçlarım",          simge: SIMGE.baglanti,  sayfa: "iletisim", sutun: "yan", hedefler: ["bolum-baglanti"] },
  { id: "asistan",   ad: "Çalışma Asistanım",    simge: SIMGE.yapayZeka, sayfa: "iletisim", sutun: "yan" },

  // Profil tek başına bir sayfa: yanına koyacak ikinci bir şey yok
  // ve hesap silme burada. Başka bir sayfanın altına sıkıştırılsaydı
  // kullanıcı kendi bilgilerini alakasız bir yerde arardı.
  { id: "profil",    ad: "Profilim",             simge: SIMGE.profil,    sayfa: "profil",   sutun: "ana", hedefler: ["bolum-hedef-panosu"] },
];

export default function StudentDashboard({ userId, userName }) {
  // Renk kullanıcının seçiminden geliyor; seçim yoksa rolün
  // varsayılan paleti (bkz. lib/theme.js, paletCoz).
  const { palet: c, tercih: gorunumTercihi, kaydet: tercihKaydet } = useTercih("student");
  // ── CANLI AVATAR (K.4d) ──────────────────────────────────
  // Öğrencinin avatarı artık seviyesiyle büyüyen varlığın o anki
  // aşaması; `useAvatarlar` sunucudan seviye ve son hareketle
  // birlikte getiriyor. Eski sabit simge YEDEK: göç
  // çalıştırılmadıysa kanca ona düşüyor ve panel avatarsız
  // kalmıyor.
  const canliAvatarim = useAvatarlar([userId])[userId];
  const avatarSimgem = canliAvatarim?.simge ?? avatarSimgesi(gorunumTercihi.avatar);
  const avatarUykuda = canliAvatarim?.uykuda ?? false;
  const [avatarSecimiKapali, setAvatarSecimiKapali] = useState(false);
  // "Şimdi değil" YALNIZ bu oturumu susturuyor; kalıcı damga yok, soru
  // uygulama yeniden açıldığında geri geliyor (bkz. DuzeyKapisi).
  const [duzeyKapisiKapali, setDuzeyKapisiKapali] = useState(false);
  const { sinavTurleri, examSubjectsOf, topicsOf, dersinTuru } = useTopics();

  const [tasks,        setTasks]        = useState([]);
  // Haftalık plan blokları: konu ilerlemesi ve özet kartları için.
  const [planBloklari, setPlanBloklari] = useState({ bloklar: [], buHafta: [] });
  const [testSessions, setTestSessions] = useState([]);
  const [examResults,  setExamResults]  = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [teachers,        setTeachers]        = useState([]);
  // ── KOÇSUZ MU ─────────────────────────────────────────────────
  // Paket ayrı bir alanda saklanmıyor, durumdan türetiliyor
  // (kocsuz_ogrenci_migration.sql, 1. bölüm): onaylı koç bağı yoksa
  // öğrenci kendi kendine çalışıyor ve kendi koçu yerine geçiyor.
  //
  // Varsayılan FALSE: bağ sorgusu hata verirse "koçu yok" diye
  // davranmak, koçu olan öğrenciye kendi planını düzenletmeye
  // çalışmak olurdu — veritabanı reddeder, öğrenci nedenini anlamaz.
  const [kocsuz, setKocsuz] = useState(false);
  // Velisi — mesajlaşma kişi listesinde çıkıyor. loadAll içinde
  // doldurulduğu için tanımı yukarıda olmak zorunda.
  const [veliler,         setVeliler]         = useState([]);
  const [profile,      setProfile]      = useState(null);
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [savingProfile,   setSavingProfile]   = useState(false);
  const [tamamlananlarAcik, setTamamlananlarAcik] = useState(false);
  const [gorevFormu, setGorevFormu] = useState(false);
  // Test listesi varsayılan olarak kısa; düzenleme eklendiği için eski
  // testlere de ulaşılabilmeli, yoksa yalnızca son 4'ü düzeltilebilirdi.
  const [tumTestlerAcik, setTumTestlerAcik] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [profileForm,  setProfileForm]  = useState({
    birth_date: "", phone: "",
    parent_name: "", parent_relationship: "", parent_occupation: "",
    parent_phone: "", parent_email: "",
    parent2_name: "", parent2_relationship: "", parent2_occupation: "",
    parent2_phone: "", parent2_email: "",
    school_name: "", grade: "", field_preference: "",
    hedef_sinav: "", hedef_siralama: "", hedef_puan: "", hedef_aciklama: "",
  });
  // Profil fotoğrafı formun parçası DEĞİL: seçilir seçilmez yükleniyor ve
  // kaydediliyor. Forma bağlasaydık, öğrenci fotoğrafı seçip "İptal"e
  // basınca dosya depoya yüklenmiş ama profile hiç bağlanmamış olurdu.
  const fotoInputRef = useRef(null);
  const [fotoYukleniyor, setFotoYukleniyor] = useState(false);

  // Çalışma programları — ayrı kart yok, adımlar takvime işleniyor.
  // Birden fazla program aynı anda aktif olabilir: yeni atama artık öncekini
  // pasife almıyor, hepsinin adımları takvimde birlikte görünüyor.
  const { atamalar: programAtamalari, satirCevir: programCevir } = useProgramAtama(userId);
  const programOgeleri = programAtamalari.flatMap(a => programTakvimOgeleri(a));

  // Takvimin üstünde duran kompakt program şeridi — her aktif program için bir tane
  const programSeridi = (atama) => {
    const p = atamaProgrami(atama);
    if (!p?.weeks) return null;
    const yapilan = (atama.tamamlananlar ?? []).length;
    const toplam  = atama.toplam_satir || 1;
    const oran    = Math.round((yapilan / toplam) * 100);
    const gecen   = Math.floor((Date.now() - new Date(atama.baslangic).getTime()) / 86400000);
    const hafta   = Math.min(Math.max(Math.floor(gecen / 7) + 1, 1), p.weeks.length);
    const buHafta = p.weeks.find(w => w.week === hafta);
    return (
      <div key={atama.id} style={{
        padding: "10px 12px", borderRadius: 10, marginBottom: 12,
        background: "#FFFAF0", border: "1px solid #F0E2C4",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: "#222", minWidth: 0 }}>{p.title ?? atama.program_adi ?? "Çalışma programı"}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: "#8a6d1f", flexShrink: 0 }}>%{oran}</span>
        </div>
        <div style={{ fontSize: 10.5, color: "#a08c6a", marginTop: 2 }}>
          {hafta}. hafta{buHafta ? ` — ${buHafta.title}` : ""} · {yapilan}/{toplam} adım
          {" · "}takvimde sarı noktalı günler
        </div>
        <div style={{ height: 5, borderRadius: 99, background: "#F0E2C4", overflow: "hidden", marginTop: 6 }}>
          <div style={{ width: `${oran}%`, height: "100%", background: "#E0A526", transition: "width .5s ease" }} />
        </div>
      </div>
    );
  };
  const programOzetSeridi = programAtamalari.map(programSeridi).filter(Boolean);

  // Akıllı analiz (Python backend) — kendi analiz ve önerilerimiz
  const { analiz, oneriler } = useAnaliz(userId);

  // Test formu
  const [showTestForm,  setShowTestForm]  = useState(false);
  const [savingTest,    setSavingTest]    = useState(false);
  // Yükleme sırasında ekranda ne olduğu yazıyor. Eskiden yalnız
  // "Kaydediliyor..." vardı ve beş fotoğraf dakikalarca sürerken
  // ekran hiç değişmediği için uygulama donmuş görünüyordu.
  const [yuklemeDurumu, setYuklemeDurumu] = useState(null);
  const [testForm,      setTestForm]      = useState({
    exam_type: null, subject: "", topic: "", banka_id: "",
    custom_subject: "", custom_topic: "",
    question_count: "", correct_count: "", wrong_count: "",
    task_id: "",                     // hangi görevi yerine getiriyor (boş olabilir)
  });
  // Formdaki sayıların özeti — boş ve net anlık görünsün
  const testOzet = testOzeti(testForm);

  // Teste eklenecek çözüm görselleri. Tek dosyaydı; ödevdeki gibi birden
  // fazla sayfa yüklenebilmeli.
  const [testFiles, setTestFiles] = useState([]);
  // Düzenlenen testin id'si (null = yeni kayıt) ve o testte ZATEN duran
  // görseller. Yeni seçilenlerden ayrı tutuluyor: birinciler yüklenmiş,
  // ikincilerin daha yüklenmesi gerekiyor.
  const [duzenlenenTest, setDuzenlenenTest] = useState(null);
  const [mevcutDosyalar, setMevcutDosyalar] = useState([]);
  const testFileInputRef = useRef(null);

  // ── SINAV TÜRÜ SÜZMESİ ──────────────────────────────────────
  // Altı müfredat türünün hepsi her öğrenciye gösteriliyordu: 12.
  // sınıf öğrencisi LGS, 7. Sınıf, KPSS ve DGS düğmelerinin arasından
  // TYT'yi seçiyordu. Sınıf ve hedef sınav profilde zaten duruyordu,
  // yalnız kullanılmıyordu.
  //
  // Süzme KAPATILABİLİR: bir öğrencinin listede olmayan bir
  // müfredattan çalışması gerekebilir (sınıf atlama, kurum
  // programı, kendi merakı) ve o durumda uygulama onu
  // engellememeli — sadece önünü sadeleştirmeli.
  const [tumTurleriGoster, setTumTurleriGoster] = useState(false);

  // ── ÇÖZÜMÜN KİTABI (L.4) ────────────────────────────────────
  // Konu takip çizelgesinin sütunları kitap; çözüm kaydı ise hangi
  // kitaptan çözüldüğünü HİÇ tutmuyordu. Kitap seçilince tetikleyici
  // (konu_takibi_otomatik_migration.sql) çizelgedeki kutucuğu
  // kendiliğinden işaretliyor. Seçilmezse hiçbir sütun işaretlenmiyor
  // — ilk sütun "konu anlatımı" demek ve soru çözümünü oraya yazmak
  // veriyi yanlış söyletirdi.
  const [kitaplar, setKitaplar] = useState([]);

  const suzulmusTurler = tumTurleriGoster
    ? sinavTurleri
    : ogrencininSinavlari(profile, sinavTurleri);

  // AÇIKÇA seçilmiş bir tür süzmeyle gizlenmiyor. İki yoldan geliyor:
  // öğrenci düğmeye basmış, ya da koçun atadığı görevden/plan
  // bloğundan ön doldurulmuş. İkincisi önemli — koç 8. sınıf
  // öğrencisine LGS görevi atadıysa süzme onu ezmemeli.
  // Kitaplar yalnız form AÇILDIĞINDA ve bir kez yükleniyor: panel
  // her açılışında iki sorgu atmanın anlamı yok.
  useEffect(() => {
    if (!showTestForm || kitaplar.length) return undefined;
    let iptal = false;
    (async () => {
      const [{ data: ban }, { data: atm }] = await Promise.all([
        supabase.from("soru_bankalari").select("id, ad, ders"),
        supabase.from("soru_bankasi_atamalari").select("banka_id, student_id"),
      ]);
      if (!iptal) setKitaplar(ogrencininKitaplari(ban, atm, userId));
    })();
    return () => { iptal = true; };
  }, [showTestForm, kitaplar.length, userId]);

  // Profil satırı HİÇ olmayan öğrenci de bu kapının hedefi, o yüzden
  // `loading` ile ayrılıyor: "yüklenmedi" ile "yok" aynı şey değil.
  const duzeyKapisiAcik = !loading && !profile?.grade && !duzeyKapisiKapali;

  const gosterilenTurler =
    testForm.exam_type && !suzulmusTurler.includes(testForm.exam_type)
      ? [...suzulmusTurler, testForm.exam_type]
      : suzulmusTurler;

  // Seçilmemişse (form yeni açıldı) öğrenciye uyan İLK tür. Eskiden
  // burada sabit "TYT" vardı ve 8. sınıf öğrencisine TYT dersleri
  // listeleniyordu. Durum yazılmıyor, okunurken türetiliyor: etkide
  // setState çağırmak cascading render demek (react-hooks kuralı).
  // exam_type test kaydında zaten tutulmuyor — yalnız müfredat
  // seçmeye yarıyor, o yüzden null güvenli bir başlangıç.
  const etkinTur = testForm.exam_type ?? gosterilenTurler[0] ?? "TYT";

  const loadAll = async () => {
    const [t, ts, er, prof, tch, vel] = await Promise.all([
      supabase.from("tasks").select("*").eq("student_id", userId).order("created_at", { ascending: false }),
      supabase.from("test_sessions").select("*").eq("student_id", userId).order("created_at", { ascending: false }),
      supabase.from("exam_results").select("*").eq("student_id", userId).order("exam_date", { ascending: false }),
      supabase.from("student_profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("teacher_students").select("teacher_id")
        .eq("student_id", userId).eq("durum", "onaylandi"),
      // Velisi — mesajlaşma kişi listesi için
      supabase.from("family_links").select("parent_id").eq("student_id", userId),
    ]);
    hatalariBildir([t, ts, er, prof, tch, vel],
      ["gorevler", "testler", "sinavlar", "profil",
       "bagli ogretmenler", "veli baglantisi"]);
    setTasks(t.data ?? []);
    setPlanBloklari(await ogrencininBloklari(userId));
    setTestSessions(ts.data ?? []);
    setExamResults(er.data ?? []);
    // Bağlı öğretmenler.
    //
    // Eskiden burada bir geri adım vardı: teacher_students okunamazsa
    // SİSTEMDEKİ BÜTÜN öğretmenler çekiliyordu. Göç çalışmadığı günler
    // için yazılmıştı ama artık bir açık: kullanıcı dizini kapandı,
    // öğrencinin bağlı olmadığı koçun kaydını görmesi gerekmiyor.
    // Koç aramak isteyen öğrenci koc_dizini'ne (Koç ara) gidiyor —
    // orada e-posta yok, burada vardı.
    if (tch.error) {
      setTeachers([]);
    } else {
      const ids = (tch.data ?? []).map(b => b.teacher_id);
      setKocsuz(ids.length === 0);
      const { veri } = ids.length
        ? await calistir(
            supabase.from("users").select("id, full_name").in("id", ids),
            "Bagli ogretmenler", { sessiz: true }
          )
        : { veri: [] };
      setTeachers(await branslariEkle(veri ?? []));
    }

    // Veli adları
    const veliIdleri = (vel.data ?? []).map(v => v.parent_id);
    if (veliIdleri.length > 0) {
      const { veri } = await calistir(
        supabase.from("users").select("id, full_name").in("id", veliIdleri),
        "Veli listesi", { sessiz: true }
      );
      setVeliler(veri ?? []);
    } else setVeliler([]);

    const profData = prof.data ?? null;
    setProfile(profData);
    if (profData) {
      setProfileForm({
        birth_date:           profData.birth_date           ?? "",
        phone:                profData.phone                ?? "",
        parent_name:          profData.parent_name          ?? "",
        parent_relationship:  profData.parent_relationship  ?? "",
        parent_occupation:    profData.parent_occupation    ?? "",
        parent_phone:         profData.parent_phone         ?? "",
        parent_email:         profData.parent_email         ?? "",
        parent2_name:         profData.parent2_name         ?? "",
        parent2_relationship: profData.parent2_relationship ?? "",
        parent2_occupation:   profData.parent2_occupation   ?? "",
        parent2_phone:        profData.parent2_phone        ?? "",
        parent2_email:        profData.parent2_email        ?? "",
        school_name:          profData.school_name          ?? "",
        grade:                profData.grade                ?? "",
        field_preference:     profData.field_preference     ?? "",
        hedef_sinav:          profData.hedef_sinav          ?? "",
        // Sayılar input'a metin olarak giriyor; null "" olmalı, yoksa
        // alanda "null" yazar.
        hedef_siralama:       profData.hedef_siralama ?? "",
        hedef_puan:           profData.hedef_puan     ?? "",
        hedef_aciklama:       profData.hedef_aciklama ?? "",
      });
    }
    setLoading(false);
  };

  useEffect(() => { loadAll(); }, [userId]);

  // Haftalık istatistikler
  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
  const weekTests        = testSessions.filter(t => new Date(t.created_at) >= weekAgo);
  const totalQuestionsWk = weekTests.reduce((s, t) => s + (t.question_count || 0), 0);
  const totalCorrectWk   = weekTests.reduce((s, t) => s + (t.correct_count  || 0), 0);
  const accuracyWk       = totalQuestionsWk > 0 ? Math.round((totalCorrectWk / totalQuestionsWk) * 100) : null;

  const pendingTasks = tasks.filter(t => !t.is_done);
  const pendingCount = pendingTasks.length;

  // ── TAMAMLANANLAR BİR HAFTA SONRA LİSTEDEN ÇIKIYOR ──────────────
  // Bitmiş görevler birikince liste zamanla yalnızca kapanmış işlerden
  // oluşan bir arşive dönüyordu ve öğrencinin bakması gereken yeri
  // gölgeliyordu. Son bir haftanınkiler duruyor — dün bitirdiğini
  // görmek hem kontrol hem motivasyon.
  //
  // Kaybolmuyorlar: takvimde kendi günlerinde durmaya devam ediyorlar,
  // koç panelinde de hepsi görünüyor. Buradan çıkan yalnızca liste.
  //
  // tamamlanma_tarihi NULL olanlar (tetikleyici eklenmeden önce kapanan
  // eski kayıtlar) ESKİ sayılıyor: tarihi bilinmeyen bir görevi "bu
  // hafta yapıldı" varsaymak, listeyi tam da temizlemek istediğimiz
  // şeyle doldururdu.
  const birHaftaOnce = Date.now() - 7 * 86400000;
  const doneTasks = tasks.filter(t =>
    t.is_done && t.tamamlanma_tarihi && new Date(t.tamamlanma_tarihi).getTime() >= birHaftaOnce
  );
  const eskiTamamlanan = tasks.filter(t => t.is_done).length - doneTasks.length;
  // Tarihi olmayan bekleyen görevler takvimde hiçbir güne düşmez; ayrı bir
  // görev kartı da kalmadığı için takvimin altında gösterilmezlerse
  // öğrenciye tamamen görünmez olurlar.
  const tarihsizBekleyen = pendingTasks.filter(t => !t.due_date);

  // Test formundaki görev listesi: koçun henüz kapatmadığı görevler.
  // TARİHSİZLER EN ÜSTTE (koç panelindeki kuralın aynısı), sonra tarihi
  // yakın olan. Tarihsiz bir görev hiçbir güne düşmediği için listenin
  // dibinde kaybolmamalı.
  const bekleyenGorevler = tasks
    .filter(t => !t.is_done && t.ogretmen_onayi !== "onaylandi")
    // Aynı güne düşen görevlerde saati erken olan üstte; saatsizler o
    // günün sonuna. Sıralama metin karşılaştırması olduğu için "09:00"
    // < "14:00" doğru çalışıyor.
    .sort((a, b) =>
      `${a.due_date ?? "0000-00-00"}T${a.due_time ?? "99:99"}`
        .localeCompare(`${b.due_date ?? "0000-00-00"}T${b.due_time ?? "99:99"}`));

  // Görev seçilince ders ve konu kendiliğinden dolsun.
  //
  // Görevdeki ders/konu hangi sınav türüne aitse form o türe geçiyor —
  // görev TYT konusuysa AYT sekmesinde açık kalması hem yanlış hem de
  // konu listesini boş bırakırdı.
  //
  // Ders müfredatta yoksa (koç serbest metinle yazmış olabilir) form
  // "Diğer"e düşüp adları elle yazılan alanlara koyuyor. Sessizce boş
  // bırakmak, öğrencinin kendi görevinin dersini yeniden seçmesi
  // demekti — kolaylık olsun diye eklenen şey zahmete dönerdi.
  const gorevSec = (taskId) => {
    const gorev = bekleyenGorevler.find(t => t.id === taskId);
    setTestForm(f => {
      const temel = { ...f, task_id: taskId };
      if (!gorev?.subject) return temel;

      const tur = dersinTuru(gorev.subject, gorev.topic);
      if (tur) {
        const konular = topicsOf(tur, gorev.subject);
        return {
          ...temel,
          exam_type: tur,
          subject:   gorev.subject,
          // Konu müfredatta yoksa boş bırakılıyor: olmayan bir seçeneği
          // seçili göstermek açılır listeyi bozar
          topic:     konular.includes(gorev.topic) ? gorev.topic : "",
          custom_subject: "", custom_topic: "",
        };
      }
      // dersinTuru harf büyüklüğüne duyarlı; görevlerde "MATEMATİK" ve
      // "kimya" gibi varyantlar var (103 görevin 3'ü). Bunları "Diğer"e
      // düşürmek, öğrenciye müfredatta zaten duran dersi elle yazdırmak
      // olurdu. Türkçe küçültme ŞART: düz toLowerCase "İ" harfini
      // birleşik noktalı i'ye çeviriyor ve "matematik" ile eşleşmiyor.
      const kucult = (x) => (x ?? "").toLocaleLowerCase("tr").trim();
      for (const t of sinavTurleri) {
        const ders = examSubjectsOf(t).find(d => kucult(d) === kucult(gorev.subject));
        if (!ders) continue;
        const konu = topicsOf(t, ders).find(k => kucult(k) === kucult(gorev.topic));
        return {
          ...temel,
          exam_type: t, subject: ders, topic: konu ?? "",
          custom_subject: "", custom_topic: "",
        };
      }

      return {
        ...temel,
        subject: "__diger",
        custom_subject: gorev.subject,
        custom_topic:   gorev.topic ?? "",
      };
    });
  };

  // Göreve bağlanmış testler — kanıt artık buradan geliyor
  const gorevinTestleri = (taskId) => testSessions.filter(ts => ts.task_id === taskId);

  // Görev satırı: durum + koç doğrulaması. Hem takvimde seçili günde
  // hem takvim altındaki listelerde aynı bileşen kullanılıyor.
  // ── "İZLEDİM" ─────────────────────────────────────────────────
  // Yalnız video görevinde çıkıyor; kural veritabanında zorlanıyor
  // (video_odevi_migration.sql). İYİMSER DEĞİL: yazma başarısız
  // olursa satır eski hâlinde kalmalı, çünkü burada ekranı düzeltmek
  // öğrenciye "yaptım" dedirtip koça hiç göstermemek olurdu.
  const izledim = async (t) => {
    const { hata } = await calistir(
      supabase.from("tasks").update({ is_done: true }).eq("id", t.id),
      "Video gorevi isaretleme");
    if (hata) {
      // Göç çalıştırılmadıysa politika yok ve yazma reddediliyor.
      alert("İşaretlenemedi. Koçunuz bu görevi kapatacak.");
      return;
    }
    loadAll();
  };

  // Koçsuz öğrencinin kendi görevini açıp kapatması. Video görevindeki
  // `izledim` ile birleştirilmedi: o istisna KOÇLU öğrencide de geçerli
  // ve metni ("İzledim") oraya ait.
  const isaretle = async (t) => {
    const { hata } = await calistir(
      supabase.from("tasks").update({ is_done: !t.is_done }).eq("id", t.id),
      "Gorev isaretleme");
    if (hata) {
      alert("İşaretlenemedi. Sayfayı yenileyip tekrar denemek işe yaramazsa "
          + "bir koça bağlıysanız görevi koçunuz kapatıyor olabilir.");
      return;
    }
    loadAll();
  };

  // Geri alma yalnız KENDİ yazdığı görevde açık; koçtan kalan görevi
  // geri almak veritabanında reddediliyor (koçun gördüğü durumu
  // sessizce değiştirmek olurdu). Düğmeyi de o yüzden göstermiyoruz.
  const isaretlenebilir = (t) => kocsuz && (!t.teacher_id || !t.is_done);

  const gorevSatiri = (t) => (
    <TaskItem
      key={t.id} id={t.id} color={c.bg} done={t.is_done} label={t.title}
      video={t.video_dis_id ?? null}
      onIzledim={t.video_dis_id ? () => izledim(t) : null}
      sub={[t.subject, t.topic, t.estimated_minutes ? `${t.estimated_minutes} dk` : null,
        // Saat varsa tarihin yanında: "12 Eylül · 19:00"
        t.due_date
          ? new Date(t.due_date).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })
            + (t.due_time ? ` · ${fmtTime(t.due_time)}` : "")
          : null,
        t.description].filter(Boolean).join(" · ")}
      testler={gorevinTestleri(t.id)}
      ogretmenOnayi={t.ogretmen_onayi} onayNotu={t.onay_notu}
      onayKaynagi={t.onay_kaynagi ?? null}
      onIsaretle={isaretlenebilir(t) ? () => isaretle(t) : null}
    />
  );

  const takvimAltiBolum = (
    <>
      {/* Kendine görev yazma. Yalnız koçsuz öğrencide: koçu olan
          öğrencide görevi koç atıyor ve veritabanı da ekleme yetkisini
          ona veriyor. */}
      {kocsuz && (
        <div style={{ marginTop: 14 }}>
          {!gorevFormu ? (
            <button onClick={() => setGorevFormu(true)} style={{
              width: "100%", padding: "11px 0", borderRadius: 12,
              border: `1.5px dashed ${c.mid}`, background: "transparent",
              color: c.mid, fontSize: 13, fontWeight: 600, cursor: "pointer",
            }}>+ Kendime görev ekle</button>
          ) : (
            <KendiGoreviFormu userId={userId} color={c}
              onEklendi={loadAll} onKapat={() => setGorevFormu(false)} />
          )}
        </div>
      )}

      {tarihsizBekleyen.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#888", marginBottom: 8 }}>
            TARİHSİZ GÖREVLER ({tarihsizBekleyen.length})
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {tarihsizBekleyen.map(gorevSatiri)}
          </div>
        </div>
      )}

      {(doneTasks.length > 0 || eskiTamamlanan > 0) && (
        <div style={{ marginTop: 14 }}>
          <button onClick={() => setTamamlananlarAcik(v => !v)} style={{
            width: "100%", padding: "10px 0", borderRadius: 12,
            border: "1px solid #f0ede8", background: "#fafaf8",
            color: c.text, fontSize: 12, fontWeight: 600, cursor: "pointer",
          }}>
            {tamamlananlarAcik ? "▾" : "▸"} Bu hafta tamamlananlar ({doneTasks.length})
          </button>
          {tamamlananlarAcik && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
              {doneTasks.map(gorevSatiri)}
              {/* Listeden düşenler sessizce yok olmasın: sayı görünüyor,
                  görevlerin kendisi takvimde kendi günlerinde duruyor. */}
              {eskiTamamlanan > 0 && (
                <div style={{ fontSize: 11, color: "#aaa", textAlign: "center", padding: "4px 0" }}>
                  Daha eski {eskiTamamlanan} tamamlanan görev takvimde duruyor.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );

  // Konu ilerlemesi: görevler + haftalık plan blokları (elle giriş yok)
  const progressList = computeTopicProgress(tasks, planBloklari.bloklar);
  const haftaPlani = planOzeti(planBloklari.buHafta);

  // Çözülen testler takvimde kayıt günlerinde görünür
  const testsForCalendar = testSessions.map(t => ({ ...t, date: (t.created_at ?? "").split("T")[0] }));

  // Bir testi düzenlemeye al. exam_type test kaydında TUTULMUYOR (yalnız
  // ders/konu var), o yüzden müfredattan geri türetiliyor; bulunamazsa
  // form "Diğer"e düşüp adları serbest alanlara koyuyor — testin dersi
  // kaybolmasın.
  // Koç görevi onayladıysa test kilitli: onaylanan kanıt sonradan
  // değişmemeli. Kural sunucuda da var (RLS), buradaki yalnızca
  // çalışmayacak bir düğmeyi göstermemek için.
  const testDuzenlenebilir = (t) => {
    if (!t.task_id) return true;
    return tasks.find(x => x.id === t.task_id)?.ogretmen_onayi !== "onaylandi";
  };

  // Koçun onayladığı testler bu listede DURMUYOR: iş bitmiş, üzerinde
  // yapılabilecek bir şey yok ve liste zamanla kapanmış kayıtlarla
  // dolar. Kaybolmuyorlar — bağlı oldukları görevin altında puanı ve
  // görselleriyle görünmeye devam ediyorlar.
  const acikTestler = testSessions.filter(testDuzenlenebilir);
  const onayliTestSayisi = testSessions.length - acikTestler.length;

  const testiDuzenle = (t) => {
    const tur = dersinTuru(t.subject, t.topic);
    const mufredatta = tur && examSubjectsOf(tur).includes(t.subject);
    setTestForm({
      exam_type:      tur,
      // Kitap geri yüklenmezse düzenleyip kaydeden öğrenci onu
      // sessizce siler ve çizelgedeki işaret dayanaksız kalırdı.
      banka_id:       t.banka_id ?? "",
      subject:        mufredatta ? t.subject : "__diger",
      topic:          mufredatta && topicsOf(tur, t.subject).includes(t.topic) ? t.topic : "",
      custom_subject: mufredatta ? "" : (t.subject ?? ""),
      custom_topic:   mufredatta ? "" : (t.topic ?? ""),
      question_count: t.question_count ?? "",
      correct_count:  t.correct_count ?? "",
      wrong_count:    t.yanlis_count === null || t.yanlis_count === undefined ? "" : t.yanlis_count,
      task_id:        t.task_id ?? "",
    });
    setMevcutDosyalar(odevDosyalari(t));
    setTestFiles([]);
    setDuzenlenenTest(t.id);
    setShowTestForm(true);
  };

  const testiSil = async (t) => {
    if (!window.confirm(
      `"${t.subject}${t.topic ? " · " + t.topic : ""}" testi silinsin mi?

` +
      `Bu işlem geri alınamaz; analiz ve haftalık özetten de düşer.`
    )) return;
    const { hata } = await calistir(
      supabase.from("test_sessions").delete().eq("id", t.id),
      "Test silme"
    );
    if (hata) return;
    if (duzenlenenTest === t.id) testFormuKapat();
    loadAll();
  };

  // Formu kapatırken düzenleme durumu da temizlenmeli; yoksa bir sonraki
  // "Test Ekle" eski testin üstüne yazardı.
  const testFormuKapat = () => {
    setShowTestForm(false);
    setDuzenlenenTest(null);
    setMevcutDosyalar([]);
    setTestFiles([]);
    setTestForm({ exam_type: null, subject: "", topic: "", banka_id: "", custom_subject: "",
      custom_topic: "", question_count: "", correct_count: "", wrong_count: "", task_id: "" });
  };

  const handleTestSave = async () => {
    const serbest = testForm.subject === "__diger";
    const ders = (serbest ? testForm.custom_subject : testForm.subject).trim();
    const konu = (serbest ? testForm.custom_topic   : testForm.topic).trim();
    if (!ders || !testForm.question_count) return;
    setSavingTest(true);
    try {
      // Çözüm görselleri — ödevdeki yol üretimiyle aynı. Eskiden yol
      // `{ogrenci}/test_{damga}` idi ve tek dosya alıyordu; her dosya
      // kendi anahtarına yazılmalı, yoksa üst üste binerler.
      const damga = Date.now();
      const yuklenen = [];
      // Fotoğraflar yüklemeden ÖNCE küçültülüyor: telefon kamerası
      // 3-8 MB üretiyor ve zayıf bağlantıda bu "donuyor" diye
      // bildirilen bekleme demekti (bkz. lib/gorselKucult.js).
      const hazir = await listeyiKucult(testFiles,
        (bitti, toplam) => setYuklemeDurumu(bitti < toplam ? `Hazırlanıyor ${bitti + 1}/${toplam}` : null));
      for (let i = 0; i < hazir.length; i++) {
        const dosya = hazir[i];
        setYuklemeDurumu(`Yükleniyor ${i + 1}/${hazir.length}`);
        const yol = yeniDosyaYolu(userId, `test`, dosya.name, i, damga);
        const { error: yuklemeHatasi } = await supabase.storage
          .from("homework").upload(yol, dosya, { upsert: true, contentType: dosya.type });
        if (yuklemeHatasi) throw yuklemeHatasi;
        // Kova kapalı: public adres açılabilir bir bağlantı değil.
        // Yeni kayda yolun kendisi yazılıyor (bkz. lib/depo.js).
        yuklenen.push({ url: yol, ad: dosya.name });
      }

      // Düzenlemede duran görseller korunuyor, yeniler sonuna ekleniyor
      const tumDosyalar = [...mevcutDosyalar, ...yuklenen];
      const satir = {
        student_id:     userId,
        subject:        ders,
        topic:          konu || null,
        question_count: parseInt(testForm.question_count),
        correct_count:  parseInt(testForm.correct_count) || 0,
        yanlis_count:   testForm.wrong_count === "" ? null : (parseInt(testForm.wrong_count) || 0),
        task_id:        testForm.task_id || null,
        // Boş metin değil NULL: yabancı anahtar boş metni kabul etmez
        // ve tetikleyici "kitap yok" dalına düşmeli.
        banka_id:       testForm.banka_id || null,
        dosyalar:       tumDosyalar,
        // Eski kod yolları ve raporlar yalnızca file_url'i biliyor
        file_url:       tumDosyalar[0]?.url ?? null,
        file_name:      tumDosyalar[0]?.ad  ?? null,
      };
      const { error } = duzenlenenTest
        ? await supabase.from("test_sessions").update(satir).eq("id", duzenlenenTest)
        : await supabase.from("test_sessions").insert(satir);
      if (error) throw error;

      setTestForm({ exam_type: null, subject: "", topic: "", banka_id: "", custom_subject: "", custom_topic: "", question_count: "", correct_count: "", wrong_count: "", task_id: "" });
      setTestFiles([]);
      setMevcutDosyalar([]);
      setDuzenlenenTest(null);
      setShowTestForm(false);
      loadAll();
    } catch (err) {
      console.error("Test kaydetme hatası:", err);
      alert("Test kaydedilemedi: " + err.message);
    } finally {
      setSavingTest(false);
      setYuklemeDurumu(null);
    }
  };

  const handleProfileSave = async () => {
    setSavingProfile(true);
    const { error } = await supabase.from("student_profiles").upsert({
      id:                  userId,
      birth_date:          profileForm.birth_date          || null,
      phone:               profileForm.phone               || null,
      parent_name:          profileForm.parent_name          || null,
      parent_relationship:  profileForm.parent_relationship  || null,
      parent_occupation:    profileForm.parent_occupation    || null,
      parent_phone:         profileForm.parent_phone         || null,
      parent_email:         profileForm.parent_email         || null,
      parent2_name:         profileForm.parent2_name         || null,
      parent2_relationship: profileForm.parent2_relationship || null,
      parent2_occupation:   profileForm.parent2_occupation   || null,
      parent2_phone:        profileForm.parent2_phone        || null,
      parent2_email:        profileForm.parent2_email        || null,
      school_name:          profileForm.school_name          || null,
      grade:               profileForm.grade               || null,
      field_preference:    profileForm.field_preference    || null,
      hedef_sinav:         profileForm.hedef_sinav         || null,
      // Boş alan null olmalı: "" sayısal sütuna gidince PostgREST hata
      // veriyor ve tüm profil kaydı düşüyordu.
      hedef_siralama:      profileForm.hedef_siralama ? parseInt(profileForm.hedef_siralama, 10) : null,
      hedef_puan:          profileForm.hedef_puan     ? parseFloat(profileForm.hedef_puan)       : null,
      hedef_aciklama:      profileForm.hedef_aciklama || null,
      updated_at:          new Date().toISOString(),
    });
    setSavingProfile(false);
    if (error) {
      console.error("Profil kaydetme hatası:", error);
      alert("Profil kaydedilemedi: " + error.message);
      return;
    }
    setShowProfileForm(false);
    loadAll();
  };

  // ── PROFİL FOTOĞRAFI ────────────────────────────────────────────
  // Dosya mevcut 'homework' bucket'ına, `{userId}/profil/` altına
  // gidiyor. Yeni bucket açılmadı: oradaki INSERT politikası "yolun ilk
  // parçası auth.uid() olacak" diyor ve profil fotoğrafı bu kurala
  // olduğu gibi uyuyor — öğrenci başkasının klasörüne yazamıyor.
  //
  // Dosya adı ANAHTARA GİRMİYOR, zaman damgası kullanılıyor: Türkçe
  // karakter ve boşluk içeren adlar depo anahtarını bozuyor. Damga aynı
  // zamanda tarayıcı önbelleğini de kırıyor; sabit bir ad kullansaydık
  // yeni fotoğraf yüklendiğinde eski görsel ekranda kalırdı.
  const fotoSec = async (e) => {
    const dosya = e.target.files?.[0];
    e.target.value = "";                     // aynı dosya tekrar seçilebilsin
    if (!dosya) return;
    if (!dosya.type.startsWith("image/")) {
      alert("Yalnızca görsel dosyası yükleyebilirsiniz.");
      return;
    }
    if (dosya.size > 5 * 1024 * 1024) {
      alert("Fotoğraf en fazla 5 MB olabilir.");
      return;
    }
    setFotoYukleniyor(true);
    try {
      // Profil fotoğrafı da küçültülüyor; 40 piksellik bir dairede
      // gösterilen görselin 4 MB olmasının bir anlamı yok.
      const kucuk = await gorseliKucult(dosya, { enBuyuk: 512 });
      const uzanti = (kucuk.name.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const yol = `${userId}/profil/${Date.now()}.${uzanti}`;
      const { error: yuklemeHatasi } = await supabase.storage
        .from("homework").upload(yol, kucuk, { upsert: true, contentType: kucuk.type });
      if (yuklemeHatasi) throw yuklemeHatasi;
      // photo_url artık yolun kaydı; GuvenliGorsel imzalı adrese çeviriyor.
      const { error } = await supabase.from("student_profiles")
        .upsert({ id: userId, photo_url: yol, updated_at: new Date().toISOString() });
      if (error) throw error;
      await loadAll();
    } catch (err) {
      console.error("Profil fotografi yuklenemedi:", err);
      alert("Fotoğraf yüklenemedi: " + err.message);
    } finally {
      setFotoYukleniyor(false);
    }
  };

  // Fotoğrafı kaldır — depodaki dosyaya dokunmuyor, yalnızca bağı kesiyor.
  // Silmek için ayrıca DELETE politikası gerekirdi ve yanlışlıkla
  // kaldıranın geri dönüşü olmazdı.
  const fotoKaldir = async () => {
    if (!window.confirm("Profil fotoğrafın kaldırılsın mı?")) return;
    setFotoYukleniyor(true);
    const { hata } = await calistir(
      supabase.from("student_profiles")
        .update({ photo_url: null, updated_at: new Date().toISOString() }).eq("id", userId),
      "Profil fotografi kaldirma"
    );
    setFotoYukleniyor(false);
    if (hata) return;
    loadAll();
  };



  // Profil yeterince doluysa "tamamlandı" sayılır
  const profileComplete = !!(profile?.school_name && profile?.grade && profile?.field_preference);

  // Hedefin yanında gösterilen bugünkü ölçü. Hem ana ekrandaki hem
  // profildeki hedef kartı aynı sayıyı kullanıyor.
  const enIyiNet = examResults.reduce(
    (m, s) => (s.total_net != null && (m == null || s.total_net > m) ? s.total_net : m), null);

  const fieldLabel = { sayisal: "Sayısal", esit_agirlik: "Eşit Ağırlık", sozel: "Sözel" };
  const relLabel   = { anne: "Anne", baba: "Baba", vasi: "Vasi/Diğer" };
  const initials   = (name = "") => name.trim().split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  const inputStyle = { padding: "9px 12px", borderRadius: 10, border: "1.5px solid #f0ede8", fontSize: 13, boxSizing: "border-box" };

  // ── SAYFALAR ──────────────────────────────────────────────────
  // Panel tek ekrandı; bölümler artık dört sayfaya dağılıyor ve
  // adres parçasıyla (#gelisim) geçmişe yazılıyor — Android geri
  // tuşu uygulamadan çıkmak yerine önceki sayfaya dönüyor.
  const [sayfa, sayfayaGit] = useSayfa(OGRENCI_SAYFALARI);

  // Sıralama kipi sayfa değişince kapanmıyor: açık bir kip, kullanıcı
  // "Bitti"ye basana kadar sürüyor. Sayfalar arası gezinip birkaç
  // sayfayı üst üste düzenlemek böyle mümkün.
  const [siralamaKipi, setSiralamaKipi] = useState(false);
  const [siraHatasi, setSiraHatasi] = useState(null);
  const genisEkran = useGenisEkran();

  // Bildirim hedefleri hangi sayfada: bolumeGit önce sayfayı açıyor.
  useEffect(() => sayfalariKaydet(OGRENCI_MODULLERI, sayfayaGit), [sayfayaGit]);

  // Modül içerikleri. Kayıt (OGRENCI_MODULLERI) hangi bölümün
  // nerede duracağını söylüyor; içeriği burada kuruluyor çünkü
  // panelin bütün state'ine burada erişiliyor.
  const icerikler = {
    "ozet": (<>
              {/* Sınav hedefi — hero'nun hemen altında, panelin en görünür
                  yerinde. Girilmemişse hatırlatma olarak çıkıyor ve
                  doğrudan hedef alanlarının olduğu forma götürüyor. */}
              <SinavHedefi profil={profile} enIyiNet={enIyiNet} color={c}
                onDuzenle={() => { setShowProfileForm(true); sayfayaGit("profil"); }} />

              {/* Koçun bu haftaki notu — haftanın sözünün ÜSTÜNDE.
                  İkisi de birer şerit ama biri sabit bir listeden
                  geliyor, öteki koçun o öğrenciye yazdığı söz; sıra
                  buna göre. Koç bu hafta yazmadıysa hiç çıkmıyor. */}
              {/* Hedef görseli — sınav hedefinin hemen altında.
                  Biri hedefin SAYISI (sıralama, puan), öteki YÜZÜ.
                  Arka arkaya durmaları bilerek: rakam tek başına
                  kimseyi sabah altıda kaldırmıyor.
                  Görsel yoksa şerit hiç çizilmiyor. */}
              <HedefSeridi studentId={userId} color={c} />

              {/* Gecikmiş işler için günde bir kez sakin hatırlatma.
                  ÖZET içeriğinde duruyor çünkü öğrencinin panele
                  girdiğinde ilk gördüğü sayfa bu; kendisi sabit
                  konumlu bir pencere, yerleşimi etkilemiyor. */}
              <Hatirlatma studentId={userId} gorevler={tasks} profil={profile} color={c} />

              {/* Sınıfı girilmemiş öğrenciye düzey kapısı (L.11).
                  `profile` NULL olabilir — profil satırı hiç açılmamış
                  öğrenci tam da bu kapının hedefi — o yüzden `loading`
                  ile ayrılıyor: "yüklenmedi" ile "yok" aynı şey değil.
                  Avatar seçiminden ÖNCE: düzey uygulamanın ne
                  göstereceğini belirliyor, avatar yalnız görünüm. */}
              {duzeyKapisiAcik && (
                <DuzeyKapisi
                  studentId={userId} color={c}
                  onBitti={() => { setDuzeyKapisiKapali(true); loadAll(); }}
                  onSonra={() => setDuzeyKapisiKapali(true)}
                />
              )}

              {/* Bir kerelik avatar seçimi. Panelin ÜSTÜNDE açılıyor,
                  panel çizilmeye devam ediyor: seçim yapılana kadar
                  eski avatar yerinde duruyor, öğrenci onu kaybolmuş
                  bulmuyor. "Sonra seçerim" damgayı atmıyor. */}
              {/* Düzey kapısı AÇIKKEN avatar seçimi beklıyor: ikisi
                  birden çizilseydi üst üste iki pencere olurdu. */}
              {!duzeyKapisiAcik && profile && !profile.avatar_secildi_at && !avatarSecimiKapali && (
                <AvatarSecimi
                  studentId={userId}
                  mevcut={profile.avatar_tur ?? "agac"}
                  color={c}
                  onBitti={() => { setAvatarSecimiKapali(true); loadAll(); }}
                  onSonra={() => setAvatarSecimiKapali(true)}
                />
              )}

              <div id="bolum-haftalik-not">
                <HaftalikNot studentId={userId} color={c} />
              </div>

              {/* Haftanın sözü — istatistiklerin üstünde. Panele her
                  girişte görülen ama sıranın önüne geçmeyen bir yer. */}
              <HaftaninSozu color={c} />

              {/* İstatistikler — dar ekranda alt satıra sarıyor */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(104px, 1fr))", gap: 10 }}>
                <StatCard label="Bu hafta soru" value={totalQuestionsWk || "—"} sub="çözüldü"    color={c.mid} />
                <StatCard label="Doğruluk"      value={accuracyWk != null ? `%${accuracyWk}` : "—"} sub="bu hafta" color={c.mid} />
                {/* Plan uyumu: plan yoksa "—" yazıyor. "%0" yazmak,
                    yapılmamış bir iş ile hiç verilmemiş bir haftayı aynı
                    gösterirdi. */}
                <StatCard label="Plan uyumu"
                  value={haftaPlani.oran != null ? `%${haftaPlani.oran}` : "—"}
                  sub={haftaPlani.toplam ? `${haftaPlani.yapilan}/${haftaPlani.toplam} blok` : "bu hafta plan yok"}
                  color={c.mid} />
                <StatCard label="Çalışma süresi"
                  value={haftaPlani.dakika ? sureMetni(haftaPlani.dakika) : "—"}
                  sub="bu hafta" color={c.mid} />
                <StatCard label="Sınav kaydı"   value={examResults.length || "—"} sub="toplam"   color={c.mid} />
              </div>
    </>),
    "plan": (<>
        {/* Takvim — öğrencinin her gün baktığı yer, en üstte */}
              {/* Takvim + Ders Planlama (dersler + görevler + çözülen testler) */}
              {/* Haftalık çalışma planı — takvimin üstünde: öğrencinin
                  "bugün ne çalışacağım" sorusunun cevabı burada. */}
              <CalismaPlani rol={kocsuz ? "kendi" : "ogrenci"} studentId={userId}
                color={c} baslik="Bu Haftaki Planım" />
    </>),
    "takvim": (<>
              <div id="bolum-ders"><LessonPlanner
                userId={userId} role="student" counterparts={teachers} color={c}
                tasks={tasks} tests={testsForCalendar}
                programItems={programOgeleri}
                onProgramCevir={programCevir}
                programOzet={programOzetSeridi}
                renderTask={gorevSatiri}
                takvimAlti={takvimAltiBolum}
              /></div>
    </>),
    "test-ekle": (<>
              <Card id="bolum-test">
                <SectionTitle simge={SIMGE.test} title="Test Çözdüm" color={c.mid} />
                {!showTestForm ? (
                  <button onClick={() => { testFormuKapat(); setShowTestForm(true); }} style={{ width: "100%", padding: "11px 0", borderRadius: 12, border: `1.5px dashed ${c.mid}`, background: "transparent", color: c.mid, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                    + Test Ekle
                  </button>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 12 }}>
                    {/* Görev bağı — zorunlu değil. Bir görevi yerine getirmek için
                        çözülüyorsa görev seçiliyor, koç bunu görüp doğruluyor.
                        Kendi isteğiyle çözülen test boş bırakılıyor. */}
                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 600, color: "#555", display: "block", marginBottom: 5 }}>
                        Bir görev için mi çözdün?
                      </label>
                      <select value={testForm.task_id}
                        onChange={e => gorevSec(e.target.value)}
                        style={{ ...inputStyle, width: "100%", color: testForm.task_id ? "#222" : "#aaa" }}>
                        <option value="">Hayır, kendim çözdüm</option>
                        {bekleyenGorevler.map(t => (
                          <option key={t.id} value={t.id}>
                            {t.title}{t.subject ? ` · ${t.subject}` : ""}
                            {t.due_date ? ` · ${new Date(t.due_date).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}` : ""}
                            {t.due_time ? ` ${fmtTime(t.due_time)}` : ""}
                          </option>
                        ))}
                      </select>
                      {testForm.task_id && (
                        <div style={{
                          fontSize: 10.5, color: c.text, background: c.light,
                          padding: "7px 10px", borderRadius: 8, marginTop: 6, lineHeight: 1.45,
                        }}>
                          Bu test koçuna gönderilecek. Görevi <b>koçun doğrulamasıyla</b> kapanır.
                        </div>
                      )}
                    </div>

                    {/* Sınav türü (müfredat seçimi için) */}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {gosterilenTurler.map(tip => (
                        <button key={tip} onClick={() => setTestForm(f => ({ ...f, exam_type: tip, subject: "", topic: "" }))} style={{
                          flex: 1, padding: "7px 0", borderRadius: 10, fontSize: 12, fontWeight: 600,
                          border: `2px solid ${etkinTur === tip ? c.bg : "#f0ede8"}`,
                          background: etkinTur === tip ? c.bg : "#fff",
                          color: etkinTur === tip ? "#fff" : "#888", cursor: "pointer",
                        }}>{tip}</button>
                      ))}
                    </div>

                    {/* Süzme kapatılabilir: sınıf atlayan, kurum programı
                        izleyen ya da merak eden öğrenci engellenmemeli. */}
                    {suzmeEtkiliMi(profile, sinavTurleri) && (
                      <button onClick={() => setTumTurleriGoster(g => !g)} style={{
                        alignSelf: "flex-start", background: "none", border: "none",
                        padding: 0, fontSize: 11, color: "#857F76", cursor: "pointer",
                        textDecoration: "underline", fontFamily: "inherit",
                      }}>
                        {tumTurleriGoster
                          ? "Yalnız bana uyanları göster"
                          : `Tüm sınavları göster${suzmeGerekcesi(profile) ? ` (şu an: ${suzmeGerekcesi(profile)})` : ""}`}
                      </button>
                    )}

                    {/* Ders (müfredattan) */}
                    <select value={testForm.subject}
                      onChange={e => setTestForm(f => ({ ...f, subject: e.target.value, topic: "" }))}
                      style={{ ...inputStyle, color: testForm.subject ? "#222" : "#aaa" }}>
                      <option value="">Ders seç...</option>
                      {examSubjectsOf(etkinTur).map(d => <option key={d} value={d}>{d}</option>)}
                      <option value="__diger">Diğer (elle yaz)</option>
                    </select>

                    {/* Konu (müfredattan) veya serbest ders+konu */}
                    {testForm.subject === "__diger" ? (
                      <div style={{ display: "flex", gap: 8 }}>
                        <input placeholder="Ders adı" value={testForm.custom_subject}
                          onChange={e => setTestForm(f => ({ ...f, custom_subject: e.target.value }))}
                          style={{ ...inputStyle, flex: 1 }} />
                        <input placeholder="Konu adı" value={testForm.custom_topic}
                          onChange={e => setTestForm(f => ({ ...f, custom_topic: e.target.value }))}
                          style={{ ...inputStyle, flex: 1 }} />
                      </div>
                    ) : testForm.subject && (
                      <select value={testForm.topic}
                        onChange={e => setTestForm(f => ({ ...f, topic: e.target.value }))}
                        style={{ ...inputStyle, color: testForm.topic ? "#222" : "#aaa" }}>
                        <option value="">Konu seç...</option>
                        {topicsOf(etkinTur, testForm.subject).map(k => <option key={k} value={k}>{k}</option>)}
                      </select>
                    )}
                    {/* Hangi kitaptan — seçilirse konu takip
                        çizelgesindeki o kitabın kutucuğu kendiliğinden
                        işaretleniyor. İsteğe bağlı: her çalışma bir
                        kitaptan olmuyor. */}
                    {kitaplar.length > 0 && (
                      <div>
                        <select value={testForm.banka_id}
                          onChange={e => setTestForm(f => ({ ...f, banka_id: e.target.value }))}
                          style={{ ...inputStyle, width: "100%", color: testForm.banka_id ? "#222" : "#aaa" }}>
                          <option value="">Hangi kitaptan? (isteğe bağlı)</option>
                          {kitaplar.map(b => (
                            <option key={b.id} value={b.id}>
                              {b.ad}{b.ders ? ` · ${b.ders}` : ""}
                            </option>
                          ))}
                        </select>
                        {testForm.banka_id && (
                          <div style={{ fontSize: 11, color: "#857F76", marginTop: 4 }}>
                            Konu takibinde bu kitabın kutucuğu işaretlenecek.
                          </div>
                        )}
                      </div>
                    )}

                    <div style={{ display: "flex", gap: 8 }}>
                      <input placeholder="Toplam" type="number" min="0" value={testForm.question_count}
                        onChange={e => setTestForm(f => ({ ...f, question_count: e.target.value }))}
                        style={{ ...inputStyle, flex: 1, minWidth: 0 }} />
                      <input placeholder="Doğru" type="number" min="0" value={testForm.correct_count}
                        onChange={e => setTestForm(f => ({ ...f, correct_count: e.target.value }))}
                        style={{ ...inputStyle, flex: 1, minWidth: 0 }} />
                      <input placeholder="Yanlış" type="number" min="0" value={testForm.wrong_count}
                        onChange={e => setTestForm(f => ({ ...f, wrong_count: e.target.value }))}
                        style={{ ...inputStyle, flex: 1, minWidth: 0 }} />
                    </div>

                    {/* Testte zaten duran görseller (düzenlemede) */}
                    {mevcutDosyalar.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                        {mevcutDosyalar.map((d, i) => (
                          <span key={d.url} style={{
                            display: "inline-flex", alignItems: "center", gap: 4,
                            fontSize: 11, padding: "3px 5px 3px 10px", borderRadius: 99,
                            background: "#f5f2ee", color: "#555", maxWidth: 200,
                          }}>
                            <GuvenliBaglanti url={d.url} baslik={d.ad}
                              style={{ color: "#555", textDecoration: "none", overflow: "hidden",
                                textOverflow: "ellipsis", whiteSpace: "nowrap" }}>📎 {d.ad}</GuvenliBaglanti>
                            <button onClick={() => setMevcutDosyalar(l => l.filter((_, j) => j !== i))}
                              title="Kaldır" style={{
                                border: "none", background: "transparent", cursor: "pointer",
                                color: "#a99", fontSize: 12, lineHeight: 1, padding: "0 3px",
                              }}>✕</button>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Çözüm görselleri — birden fazla sayfa yüklenebiliyor */}
                    {testFiles.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                        {testFiles.map((f, i) => (
                          <span key={`${f.name}-${i}`} style={{
                            display: "inline-flex", alignItems: "center", gap: 4,
                            fontSize: 11, padding: "3px 5px 3px 10px", borderRadius: 99,
                            background: c.light, color: c.text, maxWidth: 200,
                          }}>
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              📎 {f.name}
                            </span>
                            <button onClick={() => setTestFiles(l => l.filter((_, j) => j !== i))}
                              title="Kaldır" style={{
                                border: "none", background: "transparent", cursor: "pointer",
                                color: c.text, fontSize: 12, lineHeight: 1, padding: "0 3px",
                              }}>✕</button>
                          </span>
                        ))}
                      </div>
                    )}
                    {mevcutDosyalar.length + testFiles.length < DOSYA_SINIRI && (
                      <button onClick={() => testFileInputRef.current?.click()} style={{
                        width: "100%", padding: "9px 0", borderRadius: 10,
                        border: `1.5px dashed ${testFiles.length ? c.mid : "#d8d4cd"}`,
                        background: "transparent",
                        color: testFiles.length ? c.text : "#999", fontSize: 12, fontWeight: 600, cursor: "pointer",
                      }}>
                        {testFiles.length
                          ? `📎 Görsel ekle (${testFiles.length}/${DOSYA_SINIRI})`
                          : "📎 Çözüm görseli ekle"}
                      </button>
                    )}
                    <input ref={testFileInputRef} type="file" multiple accept="image/*,application/pdf"
                      style={{ display: "none" }}
                      onChange={e => {
                        const secilenler = Array.from(e.target.files ?? []);
                        e.target.value = "";
                        if (secilenler.length === 0) return;
                        if (mevcutDosyalar.length + testFiles.length + secilenler.length > DOSYA_SINIRI) {
                          alert(`En fazla ${DOSYA_SINIRI} görsel eklenebilir.`);
                          return;
                        }
                        const buyuk = secilenler.find(f => f.size > BOYUT_SINIRI_MB * 1024 * 1024);
                        if (buyuk) {
                          alert(`"${buyuk.name}" çok büyük. Dosya başına sınır ${BOYUT_SINIRI_MB} MB.`);
                          return;
                        }
                        setTestFiles(l => [...l, ...secilenler]);
                      }} />

                    {/* Boş sayısı hesaplanıyor, ayrı bir alan olarak SORULMUYOR:
                        üçü de elle girilseydi birbiriyle çelişebilirdi. Toplamı
                        aşan giriş burada anında görünüyor. */}
                    {testOzet && (
                      <div style={{
                        fontSize: 12, padding: "8px 12px", borderRadius: 8,
                        background: testOzet.gecersiz ? "#FFF0F0" : c.light,
                        color:      testOzet.gecersiz ? "#A32D2D" : c.text,
                      }}>
                        {testOzet.gecersiz
                          ? `Doğru + yanlış (${testOzet.dogru + testOzet.yanlis}) toplam soruyu (${testOzet.toplam}) aşıyor.`
                          : <>
                              Boş: <b>{testOzet.bos}</b>
                              {" · "}Net: <b>{testOzet.net}</b>
                              {" · "}Doğruluk: %{testOzet.oran}
                            </>}
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={handleTestSave} disabled={savingTest} style={{ flex: 1, padding: "11px 0", borderRadius: 12, border: "none", background: c.bg, color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", opacity: savingTest ? 0.7 : 1 }}>
                        {savingTest ? (yuklemeDurumu ?? "Kaydediliyor...") : duzenlenenTest ? "Değişikliği kaydet" : "Kaydet"}
                      </button>
                      <button onClick={testFormuKapat} style={{ padding: "11px 16px", borderRadius: 12, border: "1.5px solid #f0ede8", background: "#fff", color: "#888", fontSize: 13, cursor: "pointer" }}>İptal</button>
                    </div>
                  </div>
                )}
                {(tumTestlerAcik ? acikTestler : acikTestler.slice(0, 4)).map((t) => (
                  <div key={t.id} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6, padding: "8px 0", borderTop: "1px solid #f5f2ee" }}>
                    <div style={{ flex: "1 1 150px", minWidth: 0, textAlign: "left" }}>
                      <span style={{ fontSize: 13, fontWeight: 500, color: "#222" }}>{t.subject}</span>
                      {t.topic && <span style={{ fontSize: 11, color: "#aaa", marginLeft: 6 }}>{t.topic}</span>}
                      <div style={{ fontSize: 11, color: "#999", marginTop: 1 }}>{testOzetMetni(t)}</div>
                      <div style={{ fontSize: 11, color: "#bbb", marginTop: 1 }}>{new Date(t.created_at).toLocaleDateString("tr-TR")}</div>
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 6, alignItems: "center", marginLeft: "auto", maxWidth: "100%" }}>
                      {odevDosyalari(t).map((d, i, hepsi) => (
                        <GuvenliBaglanti key={d.url} url={d.url} baslik={d.ad} style={{
                          fontSize: 11, padding: "2px 7px", borderRadius: 99,
                          background: "#f5f2ee", color: "#555", textDecoration: "none",
                        }}>📎{hepsi.length > 1 ? i + 1 : ""}</GuvenliBaglanti>
                      ))}
                      <span style={{
                        fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 99,
                        background: Math.round((t.correct_count / t.question_count) * 100) >= 70 ? c.light : "#FFF7E6",
                        color:      Math.round((t.correct_count / t.question_count) * 100) >= 70 ? c.text  : "#854F0B",
                      }}>%{Math.round((t.correct_count / t.question_count) * 100)}</span>

                      {/* Koç onayladıysa düğmeler hiç çıkmıyor: tıklanıp
                          reddedilen bir düğme, olmayandan daha kafa karıştırıcı */}
                      {testDuzenlenebilir(t) ? (
                        <>
                          <button onClick={() => testiDuzenle(t)} title="Düzenle" style={{
                            background: "none", border: "none", padding: "0 2px",
                            color: c.mid, fontSize: 13, cursor: "pointer",
                          }}>✎</button>
                          <button onClick={() => testiSil(t)} title="Sil" style={{
                            background: "none", border: "none", padding: "0 2px",
                            color: "#C98A8A", fontSize: 13, cursor: "pointer",
                          }}>✕</button>
                        </>
                      ) : (
                        <span title="Koç bu görevi onayladı, test artık değiştirilemez"
                          style={{ fontSize: 11, color: "#bbb" }}>🔒</span>
                      )}
                    </div>
                  </div>
                ))}
                {acikTestler.length > 4 && (
                  <button onClick={() => setTumTestlerAcik(a => !a)} style={{
                    marginTop: 8, width: "100%", background: "none", border: "none",
                    color: c.mid, fontSize: 11.5, fontWeight: 600, cursor: "pointer",
                  }}>
                    {tumTestlerAcik ? "▴ daha az" : `▾ tümünü göster (${acikTestler.length})`}
                  </button>
                )}
                {onayliTestSayisi > 0 && (
                  <div style={{ marginTop: 8, fontSize: 10.5, color: "#aaa", textAlign: "center" }}>
                    Koçun onayladığı {onayliTestSayisi} test listeden kaldırıldı —
                    bağlı oldukları görevlerin altında duruyorlar.
                  </div>
                )}
              </Card>
    </>),
    "gelisim": (<>
        {/* Gelişimim: hafta hafta seri, sınav analizi, konu ilerlemesi
            ve akıllı analiz aynı soruyu farklı açılardan yanıtlıyor —
            dördü ayrı kart olarak alt alta durmasın. */}
        <Bolum simge={SIMGE.gelisim} baslik="Gelişimim" color={c} sekmeler={[
          { ad: "Haftalık", icerik: <HaftalikOzet studentId={userId} color={c} baslik="Haftalık Gelişimim" /> },
          { ad: "Sınav Analizi", id: "bolum-sinav",
            icerik: <div id="bolum-sinav"><SinavAnalizi studentId={userId} color={c} /></div> },
          { ad: "Konularım", icerik: (
                  <Card>
                    <div onClick={() => setShowProgressModal(true)} style={{
                      display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer",
                    }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "#111" }}>Konu İlerlemesi</div>
                        <div style={{ fontSize: 12, color: "#888", marginTop: 3 }}>
                          {loading ? "Yükleniyor..."
                            : progressList.length > 0 ? `${progressList.length} konu kaydı`
                            : "Henüz ilerleme kaydedilmedi 📊"}
                        </div>
                      </div>
                      <span style={{ fontSize: 20, color: c.mid, fontWeight: 700 }}>›</span>
                    </div>
                  </Card>
          ) },
          { ad: "Akıllı Analiz", icerik: analiz ? (
            <Card>
                      <SectionTitle simge={SIMGE.yapayZeka} title="Akıllı Analiz" color={c.mid} />

                      {/* Genel değerlendirme: çaba (görev tamamlama) + sonuç (sınav trendi) birleşimi */}
                      {analiz.genel_degerlendirme && (() => {
                        const gd = analiz.genel_degerlendirme;
                        const stil = genelDegerlendirmeStil(gd.durum);
                        return (
                          <div style={{
                            padding: "14px 16px", borderRadius: 12, marginBottom: 12,
                            background: stil.bg, border: `1px solid ${stil.renk}22`,
                          }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                              <span style={{ fontSize: 16 }}>{stil.emoji}</span>
                              <span style={{ fontSize: 14, fontWeight: 700, color: stil.renk }}>{gd.baslik}</span>
                            </div>
                            <div style={{ fontSize: 12.5, color: "#444", lineHeight: 1.5 }}>{gd.aciklama}</div>
                            {gd.ek_notlar?.length > 0 && (
                              <div style={{ marginTop: 8, paddingTop: 8, borderTop: `1px solid ${stil.renk}22`, display: "flex", flexDirection: "column", gap: 4 }}>
                                {gd.ek_notlar.map((n, i) => (
                                  <div key={i} style={{ fontSize: 11.5, color: "#666", lineHeight: 1.4 }}>{n}</div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Sınav trendi */}
                      {analiz.sinav_trend?.mesaj && (
                        <div style={{
                          display: "flex", alignItems: "center", gap: 10,
                          padding: "10px 14px", borderRadius: 10, marginBottom: 8,
                          background: analiz.sinav_trend.durum === "artis" ? c.light
                            : analiz.sinav_trend.durum === "dusus" ? "#FFF0F0" : "#FFF7E6",
                        }}>
                          <span style={{ fontSize: 14 }}>
                            {analiz.sinav_trend.durum === "artis" ? "📈" : analiz.sinav_trend.durum === "dusus" ? "📉" : "💡"}
                          </span>
                          <span style={{ fontSize: 13, fontWeight: 500, color: "#333" }}>
                            {analiz.sinav_trend.mesaj}
                          </span>
                        </div>
                      )}

                      {/* En güçlü / en zayıf */}
                      {(analiz.en_guclu_ders || analiz.en_zayif_ders) && (
                        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                          {analiz.en_guclu_ders && (
                            <div style={{ flex: 1, background: c.light, borderRadius: 10, padding: "10px 12px" }}>
                              <div style={{ fontSize: 10, color: c.text, fontWeight: 600, marginBottom: 2 }}>EN GÜÇLÜ</div>
                              <div style={{ fontSize: 13, fontWeight: 700, color: c.text }}>{analiz.en_guclu_ders.ders}</div>
                              <div style={{ fontSize: 12, color: c.mid }}>{analiz.en_guclu_ders.net} net</div>
                            </div>
                          )}
                          {analiz.en_zayif_ders && (
                            <div style={{ flex: 1, background: "#FFF0F0", borderRadius: 10, padding: "10px 12px" }}>
                              <div style={{ fontSize: 10, color: "#A32D2D", fontWeight: 600, marginBottom: 2 }}>GELİŞİM ALANI</div>
                              <div style={{ fontSize: 13, fontWeight: 700, color: "#A32D2D" }}>{analiz.en_zayif_ders.ders}</div>
                              <div style={{ fontSize: 12, color: "#E24B4A" }}>{analiz.en_zayif_ders.net} net</div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Öncelikli konular */}
                      {oneriler.length > 0 && (
                        <>
                          <div style={{ fontSize: 12, fontWeight: 700, color: "#888", marginBottom: 8, marginTop: 4 }}>
                            ÖNCELİKLİ KONULAR
                          </div>
                          {oneriler.map((o, i) => (
                            <div key={i} style={{
                              display: "flex", justifyContent: "space-between", alignItems: "center",
                              padding: "9px 0", borderTop: i === 0 ? "none" : "1px solid #f5f2ee",
                            }}>
                              <div>
                                <div style={{ fontSize: 13, fontWeight: 500, color: "#222" }}>{o.oneri}</div>
                                <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>{o.aciklama}</div>
                              </div>
                              <span style={{
                                fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 99,
                                background: o.oncelik === "yuksek" ? "#FFF0F0" : "#FFF7E6",
                                color:      o.oncelik === "yuksek" ? "#A32D2D"  : "#854F0B",
                              }}>{o.oncelik === "yuksek" ? "Acil" : "Orta"}</span>
                            </div>
                          ))}
                        </>
                      )}

                      {/* Görev tamamlanma */}
                      {analiz.gorev_istatistik?.toplam > 0 && (
                        <div style={{ marginTop: 12, padding: "10px 14px", background: "#fafaf8", borderRadius: 10 }}>
                          <div style={{ fontSize: 12, color: "#888", marginBottom: 6 }}>Görev tamamlanma oranı</div>
                          <div style={{ height: 6, borderRadius: 99, background: "#f0ede8", overflow: "hidden" }}>
                            <div style={{ width: `${analiz.gorev_istatistik.oran}%`, height: "100%", borderRadius: 99, background: c.mid, transition: "width .6s ease" }} />
                          </div>
                          <div style={{ fontSize: 12, color: c.text, marginTop: 4, fontWeight: 600 }}>
                            {analiz.gorev_istatistik.tamamlanan}/{analiz.gorev_istatistik.toplam} görev · %{analiz.gorev_istatistik.oran}
                          </div>
                        </div>
                      )}

                      {/* Haftalık plan — görevden ayrı bir çalışma kaydı */}
                      {analiz.plan_istatistik?.oran != null && (
                        <div style={{ marginTop: 8, padding: "10px 14px", background: "#fafaf8", borderRadius: 10 }}>
                          <div style={{ fontSize: 12, color: "#888", marginBottom: 6 }}>Haftalık plan tamamlanma oranı</div>
                          <div style={{ height: 6, borderRadius: 99, background: "#f0ede8", overflow: "hidden" }}>
                            <div style={{ width: `${analiz.plan_istatistik.oran}%`, height: "100%", borderRadius: 99, background: c.mid, transition: "width .6s ease" }} />
                          </div>
                          <div style={{ fontSize: 12, color: c.text, marginTop: 4, fontWeight: 600 }}>
                            {analiz.plan_istatistik.yapilan}/{analiz.plan_istatistik.toplam} blok · %{analiz.plan_istatistik.oran}
                            {analiz.plan_istatistik.calisilan_dk > 0 &&
                              ` · ${sureMetni(analiz.plan_istatistik.calisilan_dk)} çalışıldı`}
                          </div>
                        </div>
                      )}
                    </Card>
          ) : null },
        ]} />
    </>),
    "grafikler": (<>
        {/* Çalışma grafikleri — dördü ayrı ayrı kart olsaydı yan blok
            dört kart uzardı; aynı soruyu farklı açılardan yanıtladıkları
            için tek bölümde sekme sekme duruyorlar. */}
        <Bolum simge={SIMGE.grafik} baslik="Çalışma Grafiklerim" color={c} id="bolum-grafik" sekmeler={[
          { ad: "Çalışma süresi", icerik: <CalismaSuresiGrafigi studentId={userId} color={c} /> },
          { ad: "Haftalık soru", icerik: <HaftalikSoruGrafigi tests={testSessions} color={c} /> },
          { ad: "Serim",         icerik: <CalismaSerisi tests={testSessions} tasks={tasks} color={c} /> },
          { ad: "Doğruluk",      icerik: <DogrulukTrendi tests={testSessions} color={c} /> },
          { ad: "Ders dağılımı", icerik: <DersDagilimi tests={testSessions} color={c} /> },
        ]} />
    </>),
    // Çizelgeyi koç dolduruyor; öğrenci okuyor. Tek istisna KOÇSUZ
    // öğrenci: üçüncü pakette kendi koçu olduğu için kendi
    // çizelgesini kendi işaretliyor (görevlerde ve çalışma planında
    // da aynı kural).
    "konu-takibi": (<>
        <KonuTakibi studentId={userId} color={c} duzenlenebilir={kocsuz}
          baslik="Konu Takibim" />
    </>),
    "basarilar": (<>
        <Bolum simge={SIMGE.basari} baslik="Başarılarım" color={c} sekmeler={[
          { ad: "Seviyem", icerik: <SeviyeAvatar studentId={userId} color={c} /> },
          { ad: "Rozetlerim", id: "bolum-rozet",
            icerik: <div id="bolum-rozet"><Rozetler studentId={userId} color={c} /></div> },
        ]} />
    </>),
    "asistan": (<>
        {/* Çalışma asistanı — mesajların hemen üstünde: ikisi de
            "birine sor" işi, biri insana biri yapay zekâya. */}
        <Asistan color={c} baslik="Çalışma Asistanım" />
    </>),
    "mesajlar": (<>
        {/* bolum-mesaj kimliği EKSİKTİ: mesaj bildirimine tıklayan
            öğrenci hiçbir yere gitmiyordu ve hata da görünmüyordu. */}
        <div id="bolum-mesaj">
          <Mesajlar userId={userId} color={c} baslik="Mesajlar" kisiler={[
        ...teachers.map(t => ({ ...t, etiket: kocEtiketi(t) })),
        ...veliler.map(v => ({ ...v, etiket: "· veliniz" })),
      ]} />
        </div>
    </>),
    "baglantilar": (<>
        <div id="bolum-baglanti">
          <BaglantiYonetimi userId={userId} rol="student" color={c} onDegisti={loadAll} />
        </div>
    </>),
    "kaynaklar": (<>
        <Bolum simge={SIMGE.kaynak} baslik="Programım ve Kaynaklarım" color={c} id="bolum-program" sekmeler={[
          { ad: "Haftalık Program", icerik: <HaftalikProgram tasks={tasks} programOgeleri={programOgeleri}
              planBloklari={planBloklari.bloklar} ogrenciAdi={userName} color={c} variant="kart"
              studentId={userId} /> },
          // Öğrenci kendi kaynağını ekliyor; koçun eklediklerini de
          // burada salt okunur görüyor.
          // Tanıma formu Bölüm A — öğrencinin kendi bölümü. B ve C
          // burada HİÇ istenmiyor; RLS de vermiyor ama istemediğin
          // şeyi çizmemek daha doğru.
          { ad: "Tanıma Formu", id: "bolum-tanima",
            icerik: <TanimaFormu studentId={userId} bolum="A" color={c} varyant="gomulu" /> },
          { ad: "Kaynaklarım", id: "bolum-soru-bankasi",
            icerik: <SoruBankasi userId={userId} color={c} rol="student" /> },
          // Video kaynağı YALNIZ koçsuz öğrencide (L.3): koçu olan
          // öğrencide videoyu koç seçiyor ve görev ekleme yetkisi de
          // onda. Veritabanı aynı yeri kapatıyor — koçlu öğrencinin
          // kendine görev yazması `kocsuz_mu` ilkesinden geçmez — ama
          // reddedilecek bir düğmeyi göstermemek gerekiyor.
          ...(kocsuz ? [{
            ad: "Videolarım", id: "bolum-video",
            icerik: <VideoKaynaklari userId={userId} color={c} kendi
              baslik="Video Kaynaklarım" />,
          }] : []),
          // Dijital test: yalnız koçun açtığı kitaplarda çıkıyor,
          // hiç test yoksa kart kendini göstermiyor.
          { ad: "Testler", id: "bolum-testler",
            icerik: <Testlerim color={c} /> },
          // Gelişim envanterleri: platformun hazır envanterleri +
          // koçun kendi yüklediği envanterler.
          { ad: "Envanterler", id: "bolum-envanter",
            icerik: <Envanterlerim userId={userId} color={c} /> },
          // Okuma: koçun verdiği kitaplar, kalan gün, sayfa ilerlemesi.
          // Ataması olmayan öğrencide kart kendini göstermiyor.
          { ad: "Okuma", id: "bolum-okuma",
            icerik: <OkumaKartim userId={userId} color={c} /> },
        ]} />
    </>),
    // ── PROFİL SAYFASI ────────────────────────────────────────
    // Eskiden hero'daki avatar düğmesinin açtığı bir modaldı.
    // Koç panelinde profil kendi sayfasında duruyor; iki panelde
    // aynı şeyin iki ayrı yerde (biri sayfa, biri açılır pencere)
    // aranmaması için öğrencide de sayfaya alındı.
    //
    // Düzenleme formu yine aynı yerde kalıyor: `showProfileForm`
    // görüntüleme ile form arasında geçiş yapıyor, sayfa değişmiyor.
    // Form uzun; modal yüksekliğinde değil sayfada daha rahat.
    "profil": (<>
        <Card>
          <SectionTitle simge={SIMGE.profil} title="Profilim" />
              {/* Gizli dosya seçici — "Fotoğraf ekle" düğmesi bunu tetikliyor */}
              <input ref={fotoInputRef} type="file" accept="image/*" onChange={fotoSec}
                style={{ display: "none" }} />
              {!showProfileForm ? (
                /* Görüntüleme modu */
                !profile ? (
                  /* Hiç kaydedilmemiş — "ekle" butonu */
                  <button onClick={() => setShowProfileForm(true)} style={{
                    width: "100%", padding: "11px 0", borderRadius: 12,
                    border: `1.5px dashed ${c.mid}`, background: "transparent",
                    color: c.mid, fontSize: 13, fontWeight: 600, cursor: "pointer",
                  }}>+ Profil bilgilerini ekle</button>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {/* Avatar kartı — tıklayınca düzenleme açılır */}
                    <div onClick={() => setShowProfileForm(true)} style={{
                      display: "flex", alignItems: "center", gap: 14,
                      cursor: "pointer", padding: "14px 16px", borderRadius: 14,
                      background: c.light, border: `1px solid ${c.mid}22`,
                    }}>
                      <OgrenciAvatari ad={userName} fotoUrl={profile.photo_url} simge={avatarSimgem} uykuda={avatarUykuda}
                        boyut={54} kose={16} zemin={c.bg} yazi="#fff" yaziBoyut={20} />
                      {/* İsim + eğitim bilgileri */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 700, color: "#222", marginBottom: 3 }}>{userName}</div>
                        {(profile.grade || profile.field_preference) && (
                          <div style={{ fontSize: 12, color: c.text, fontWeight: 600, marginBottom: 2 }}>
                            {[
                              profile.grade ? (profile.grade === "Mezun" ? "Mezun" : `${profile.grade}. Sınıf`) : null,
                              fieldLabel[profile.field_preference] ?? null,
                            ].filter(Boolean).join(" · ")}
                          </div>
                        )}
                        {profile.school_name && (
                          <div style={{ fontSize: 11, color: "#888" }}>🏫 {profile.school_name}</div>
                        )}
                      </div>
                      {/* Düzenle ipucu */}
                      <span style={{ fontSize: 11, color: c.mid, fontWeight: 600, flexShrink: 0 }}>✏️ düzenle</span>
                    </div>

                    {/* Fotoğraf düğmeleri avatar kartının DIŞINDA: kartın
                        kendisi düzenleme formunu açıyor, içine düğme koymak
                        iki farklı tıklama anlamını üst üste bindirirdi. */}
                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={() => fotoInputRef.current?.click()} disabled={fotoYukleniyor} style={{
                        flex: 1, padding: "9px 0", borderRadius: 10, cursor: fotoYukleniyor ? "default" : "pointer",
                        border: `1.5px dashed ${c.mid}`, background: "transparent",
                        color: c.mid, fontSize: 12, fontWeight: 600, opacity: fotoYukleniyor ? 0.6 : 1,
                      }}>
                        {fotoYukleniyor ? "Yükleniyor..." : profile.photo_url ? "📷 Fotoğrafı değiştir" : "📷 Fotoğraf ekle"}
                      </button>
                      {profile.photo_url && (
                        <button onClick={fotoKaldir} disabled={fotoYukleniyor} style={{
                          padding: "9px 14px", borderRadius: 10, cursor: "pointer",
                          border: "1.5px solid #f0ede8", background: "#fff",
                          color: "#888", fontSize: 12,
                        }}>Kaldır</button>
                      )}
                    </div>

                    {/* Hedef — artık ayrı bir bileşen; aynısı ana ekranda da
                        duruyor. İki kopya yazsaydık biri güncellenip diğeri
                        eskide kalırdı. */}
                    <SinavHedefi profil={profile} enIyiNet={enIyiNet} color={c}
                      onDuzenle={() => setShowProfileForm(true)} sikistir />

                    {/* Kişisel */}
                    {(profile.birth_date || profile.phone) && (
                      <div style={{ display: "flex", gap: 8 }}>
                        {profile.birth_date && (
                          <div style={{ flex: 1, background: "#fafaf8", borderRadius: 10, padding: "10px 14px" }}>
                            <div style={{ fontSize: 10, color: "#aaa", marginBottom: 2 }}>DOĞUM TARİHİ</div>
                            <div style={{ fontSize: 13, color: "#333" }}>
                              📅 {new Date(profile.birth_date).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}
                            </div>
                          </div>
                        )}
                        {profile.phone && (
                          <div style={{ flex: 1, background: "#fafaf8", borderRadius: 10, padding: "10px 14px" }}>
                            <div style={{ fontSize: 10, color: "#aaa", marginBottom: 2 }}>TELEFON</div>
                            <div style={{ fontSize: 13, color: "#333" }}>📞 {profile.phone}</div>
                          </div>
                        )}
                      </div>
                    )}
                    {/* 1. Veli */}
                    {profile.parent_name && (
                      <div style={{ background: "#fafaf8", borderRadius: 10, padding: "10px 14px" }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "#aaa", marginBottom: 5 }}>1. VELİ</div>
                        <div style={{ fontSize: 13, color: "#333", marginBottom: 3 }}>
                          👤 {profile.parent_name}
                          {relLabel[profile.parent_relationship] ? ` (${relLabel[profile.parent_relationship]})` : ""}
                          {profile.parent_occupation ? ` · ${profile.parent_occupation}` : ""}
                        </div>
                        {profile.parent_phone && <div style={{ fontSize: 12, color: "#666" }}>📞 {profile.parent_phone}</div>}
                        {profile.parent_email && <div style={{ fontSize: 12, color: "#666" }}>✉️ {profile.parent_email}</div>}
                      </div>
                    )}
                    {/* 2. Veli */}
                    {profile.parent2_name && (
                      <div style={{ background: "#fafaf8", borderRadius: 10, padding: "10px 14px" }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "#aaa", marginBottom: 5 }}>2. VELİ</div>
                        <div style={{ fontSize: 13, color: "#333", marginBottom: 3 }}>
                          👤 {profile.parent2_name}
                          {relLabel[profile.parent2_relationship] ? ` (${relLabel[profile.parent2_relationship]})` : ""}
                          {profile.parent2_occupation ? ` · ${profile.parent2_occupation}` : ""}
                        </div>
                        {profile.parent2_phone && <div style={{ fontSize: 12, color: "#666" }}>📞 {profile.parent2_phone}</div>}
                        {profile.parent2_email && <div style={{ fontSize: 12, color: "#666" }}>✉️ {profile.parent2_email}</div>}
                      </div>
                    )}
                  </div>
                )
              ) : (
                /* Düzenleme modu */
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#888" }}>KİŞİSEL</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 11, color: "#888", marginBottom: 4 }}>Doğum tarihi</div>
                      <input type="date" value={profileForm.birth_date}
                        onChange={e => setProfileForm(f => ({ ...f, birth_date: e.target.value }))}
                        style={{ ...inputStyle, width: "100%" }} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 11, color: "#888", marginBottom: 4 }}>Telefon</div>
                      <input placeholder="05xx xxx xx xx" value={profileForm.phone}
                        onChange={e => setProfileForm(f => ({ ...f, phone: e.target.value }))}
                        style={{ ...inputStyle, width: "100%" }} />
                    </div>
                  </div>

                  <div style={{ fontSize: 11, fontWeight: 700, color: "#888" }}>EĞİTİM</div>
                  <input placeholder="Okul adı" value={profileForm.school_name}
                    onChange={e => setProfileForm(f => ({ ...f, school_name: e.target.value }))}
                    style={{ ...inputStyle, width: "100%" }} />
                  <div style={{ display: "flex", gap: 8 }}>
                    <select value={profileForm.grade}
                      onChange={e => setProfileForm(f => ({ ...f, grade: e.target.value }))}
                      style={{ flex: 1, ...inputStyle, color: profileForm.grade ? "#222" : "#aaa" }}>
                      <option value="">Sınıf seç...</option>
                      {["5","6","7","8","9","10","11","12","Mezun"].map(g => (
                        <option key={g} value={g}>{g !== "Mezun" ? `${g}. Sınıf` : "Mezun"}</option>
                      ))}
                    </select>
                    <select value={profileForm.field_preference}
                      onChange={e => setProfileForm(f => ({ ...f, field_preference: e.target.value }))}
                      style={{ flex: 1, ...inputStyle, color: profileForm.field_preference ? "#222" : "#aaa" }}>
                      <option value="">Alan seç...</option>
                      <option value="sayisal">Sayısal</option>
                      <option value="esit_agirlik">Eşit Ağırlık</option>
                      <option value="sozel">Sözel</option>
                    </select>
                  </div>

                  <div style={{ fontSize: 11, fontWeight: 700, color: "#888" }}>🎯 SINAV HEDEFİM</div>
                  <select value={profileForm.hedef_sinav}
                    onChange={e => setProfileForm(f => ({ ...f, hedef_sinav: e.target.value }))}
                    style={{ ...inputStyle, width: "100%", color: profileForm.hedef_sinav ? "#222" : "#aaa" }}>
                    <option value="">Hedef sınav seç...</option>
                    {sinavTurleri.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <div style={{ display: "flex", gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 11, color: "#888", marginBottom: 4 }}>Hedef sıralama</div>
                      <input type="number" min="1" placeholder="ör. 5000" value={profileForm.hedef_siralama}
                        onChange={e => setProfileForm(f => ({ ...f, hedef_siralama: e.target.value }))}
                        style={{ ...inputStyle, width: "100%" }} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 11, color: "#888", marginBottom: 4 }}>Hedef puan</div>
                      <input type="number" min="0" max="600" step="0.001" placeholder="ör. 480" value={profileForm.hedef_puan}
                        onChange={e => setProfileForm(f => ({ ...f, hedef_puan: e.target.value }))}
                        style={{ ...inputStyle, width: "100%" }} />
                    </div>
                  </div>
                  <input placeholder="Hedef üniversite / bölüm (ör. ODTÜ Bilgisayar Müh.)"
                    value={profileForm.hedef_aciklama}
                    onChange={e => setProfileForm(f => ({ ...f, hedef_aciklama: e.target.value }))}
                    style={{ ...inputStyle, width: "100%" }} />

                  <div style={{ fontSize: 11, fontWeight: 700, color: "#888" }}>1. VELİ BİLGİLERİ</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input placeholder="Veli adı soyadı" value={profileForm.parent_name}
                      onChange={e => setProfileForm(f => ({ ...f, parent_name: e.target.value }))}
                      style={{ ...inputStyle, flex: 1 }} />
                    <select value={profileForm.parent_relationship}
                      onChange={e => setProfileForm(f => ({ ...f, parent_relationship: e.target.value }))}
                      style={{ flex: 1, ...inputStyle, color: profileForm.parent_relationship ? "#222" : "#aaa" }}>
                      <option value="">Yakınlık...</option>
                      <option value="anne">Anne</option>
                      <option value="baba">Baba</option>
                      <option value="vasi">Vasi/Diğer</option>
                    </select>
                  </div>
                  <input placeholder="Veli mesleği" value={profileForm.parent_occupation}
                    onChange={e => setProfileForm(f => ({ ...f, parent_occupation: e.target.value }))}
                    style={{ ...inputStyle, width: "100%" }} />
                  <div style={{ display: "flex", gap: 8 }}>
                    <input placeholder="Veli telefonu" value={profileForm.parent_phone}
                      onChange={e => setProfileForm(f => ({ ...f, parent_phone: e.target.value }))}
                      style={{ ...inputStyle, flex: 1 }} />
                    <input placeholder="Veli e-postası" value={profileForm.parent_email}
                      onChange={e => setProfileForm(f => ({ ...f, parent_email: e.target.value }))}
                      style={{ ...inputStyle, flex: 1 }} />
                  </div>

                  <div style={{ fontSize: 11, fontWeight: 700, color: "#888" }}>2. VELİ BİLGİLERİ</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input placeholder="2. Veli adı soyadı" value={profileForm.parent2_name}
                      onChange={e => setProfileForm(f => ({ ...f, parent2_name: e.target.value }))}
                      style={{ ...inputStyle, flex: 1 }} />
                    <select value={profileForm.parent2_relationship}
                      onChange={e => setProfileForm(f => ({ ...f, parent2_relationship: e.target.value }))}
                      style={{ flex: 1, ...inputStyle, color: profileForm.parent2_relationship ? "#222" : "#aaa" }}>
                      <option value="">Yakınlık...</option>
                      <option value="anne">Anne</option>
                      <option value="baba">Baba</option>
                      <option value="vasi">Vasi/Diğer</option>
                    </select>
                  </div>
                  <input placeholder="2. Veli mesleği" value={profileForm.parent2_occupation}
                    onChange={e => setProfileForm(f => ({ ...f, parent2_occupation: e.target.value }))}
                    style={{ ...inputStyle, width: "100%" }} />
                  <div style={{ display: "flex", gap: 8 }}>
                    <input placeholder="2. Veli telefonu" value={profileForm.parent2_phone}
                      onChange={e => setProfileForm(f => ({ ...f, parent2_phone: e.target.value }))}
                      style={{ ...inputStyle, flex: 1 }} />
                    <input placeholder="2. Veli e-postası" value={profileForm.parent2_email}
                      onChange={e => setProfileForm(f => ({ ...f, parent2_email: e.target.value }))}
                      style={{ ...inputStyle, flex: 1 }} />
                  </div>

                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={handleProfileSave} disabled={savingProfile} style={{
                      flex: 1, padding: "11px 0", borderRadius: 12, border: "none",
                      background: c.bg, color: "#fff", fontSize: 13, fontWeight: 700,
                      cursor: "pointer", opacity: savingProfile ? 0.7 : 1,
                    }}>{savingProfile ? "Kaydediliyor..." : "Kaydet"}</button>
                    <button onClick={() => setShowProfileForm(false)} style={{
                      padding: "11px 16px", borderRadius: 12,
                      border: "1.5px solid #f0ede8", background: "#fff",
                      color: "#888", fontSize: 13, cursor: "pointer",
                    }}>İptal</button>
                  </div>
                </div>
              )}

              {/* Hesap silme profilin içinde: Apple ve Google, hesap
                  açılabilen uygulamada silmenin de uygulama içinden
                  yapılabilmesini zorunlu tutuyor ve kullanıcı bunu
                  profilinde arıyor. Düzenleme modunda gizli — formu
                  doldururken "hesabı sil" düğmesi yanlış yere basma
                  riski. */}
              {!showProfileForm && <HesabiSil />}
        </Card>

        {/* Hedef panosu profilde: "benimle ilgili şeyler" burada
            aranıyor, ve görselleri yönetmek günlük bir iş değil.
            Günlük olan şerit, o Bugün sayfasında. */}
        <HedefPanosu studentId={userId} color={c} />
    </>),
  };


  // Kullanıcının kendi sırası varsa uygulanıyor. Sıra kısmi olabilir:
  // kaydedilmiş sırada adı geçmeyen (sonradan eklenmiş) bir modül
  // kendi yerinde kalıyor, listenin sonuna atılmıyor.
  // ── MESAJLAR: KONUŞACAK KİMSE YOKSA GÖSTERİLMİYOR ───────────
  // Kendi kendine çalışan öğrencinin ne koçu ne velisi olabiliyor; o
  // durumda Mesajlar boş bir kutu ve "iletisim" sayfası boş bir sekme
  // oluyor. Ölçüt PAKET değil KİŞİ: koçu olmayan ama velisi olan
  // öğrencide mesajlaşma işe yarıyor, pakete bakılsa gizlenirdi.
  //
  // `loading` şart: ilk yüklemede iki liste de boş ve bölüm bir an
  // görünüp kaybolurdu.
  const konusacakVar = teachers.length > 0 || veliler.length > 0;
  const moduller = modulleriSirala(
    modulleriSuz(
      OGRENCI_MODULLERI.map(m => ({
        ...m, icerik: icerikler[m.id],
        ...(m.id === "mesajlar" && !loading && !konusacakVar ? { gorunur: false } : {}),
      })),
      { rol: "student" }
    ),
    gorunumTercihi.modul_sirasi
  );
  const serit = doluSayfalar(OGRENCI_SAYFALARI, moduller);
  const { ana: anaModuller, yan: yanModuller } = sayfaModulleri(moduller, sayfa);
  const ciz = (liste) => liste.map(m => <Fragment key={m.id}>{m.icerik}</Fragment>);

  // ── SIRALAMA KİPİ ───────────────────────────────────────────
  // Dar ekranda sayfanın bütün modülleri tek liste (PanelDuzen de
  // tek sütuna düşüyor); geniş ekranda sütun başına bir liste.
  const duzenListesi = genisEkran ? anaModuller : [...anaModuller, ...yanModuller];
  const siralanabilir = genisEkran
    ? Math.max(anaModuller.length, yanModuller.length)
    : duzenListesi.length;

  // Her taşımada kaydediliyor. İyimser: TercihContext ekranı hemen
  // güncelliyor, sunucu arkadan yetişiyor. "Kaydet" düğmesi koysaydık
  // kullanıcı basmadan çıktığında sırası sessizce kaybolurdu.
  const siraUygula = (yeniListe) => {
    setSiraHatasi(null);
    const tam = sayfaSirasiniUygula(moduller.map(m => m.id), yeniListe);
    tercihKaydet({ modul_sirasi: tam }).then(({ hata }) => {
      // Göç çalıştırılmadıysa sütun yok (42703) ve kayıt düşüyor.
      // TercihContext eski değere dönüyor; kullanıcı sebebini bilsin.
      if (hata) setSiraHatasi("Sıra kaydedilemedi, eski düzene dönüldü.");
    });
  };

  const siraSifirla = () => {
    setSiraHatasi(null);
    tercihKaydet({ modul_sirasi: null }).then(({ hata }) => {
      if (hata) setSiraHatasi("Sıra sıfırlanamadı.");
    });
  };

  return (
    <>
            {showProgressModal && (
              <Modal title="Konu İlerlemesi" onClose={() => setShowProgressModal(false)}>
                {loading ? <div style={{ fontSize: 13, color: "#aaa", padding: "12px 0" }}>Yükleniyor...</div>
                  : progressList.length === 0 ? <div style={{ fontSize: 13, color: "#aaa", padding: "12px 0", textAlign: "center" }}>Henüz ilerleme kaydedilmedi 📊</div>
                  : progressList.map(p => (
                    <ProgressBar key={`${p.subject}||${p.topic}`} pct={p.percentage}
                      color={p.percentage >= 80 ? "#0F6E56" : p.percentage >= 50 ? c.mid : "#ccc"}
                      label={`${p.subject} — ${p.topic}`}
                      sub={`${p.done}/${p.total} görev · %${p.percentage}${p.percentage >= 80 ? " ✓" : ""}`} />
                  ))}
              </Modal>
            )}

    <PanelDuzen altBosluk={ALT_SERIT_YUKSEKLIGI}
      ust={<>
              {/* Hero her sayfada: profil düğmesi (ve içindeki hesap
                  silme) tek bir sayfaya kilitlenmesin. */}
              {/* Hero */}
              <div style={{ background: c.bg, borderRadius: 18, padding: "22px 24px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", marginBottom: 4 }}>Merhaba, {userName}</div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: "#fff", marginBottom: 12, lineHeight: 1.2 }}>
                    {pendingCount > 0 ? <>{pendingCount} görev<br />seni bekliyor!</> : <>Tüm görevler<br />tamamlandı! 🎉</>}
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <AlertChip type="success" text={`${tasks.filter(t => t.is_done).length} görev tamamlandı`} />
                    {examResults.length > 0 && <AlertChip type="success" text={`${examResults.length} sınav kaydı`} />}
                    {!profileComplete && <AlertChip type="warn" text="Profilini tamamla 👤" />}
                  </div>
                </div>
                <button onClick={() => { setShowProfileForm(false); sayfayaGit("profil"); }} title="Profilim" style={{
                  width: 64, borderRadius: 16, background: "transparent",
                  border: "none", cursor: "pointer", padding: 0, flexShrink: 0,
                  display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
                }}>
                  {/* Fotoğraf varsa daire onu gösteriyor; yoksa eskisi gibi
                      baş harfler (ya da profil hiç yoksa 👤). */}
                  {profile?.photo_url ? (
                    <OgrenciAvatari ad={userName} fotoUrl={profile.photo_url} simge={avatarSimgem} uykuda={avatarUykuda}
                      boyut={54} kose={16} zemin="rgba(255,255,255,0.18)" yazi="#fff" />
                  ) : (
                    <div style={{
                      width: 54, height: 54, borderRadius: 16, background: "rgba(255,255,255,0.18)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      <span style={{ fontSize: profile ? 20 : 24, fontWeight: 800, color: "#fff", letterSpacing: 1, lineHeight: 1 }}>
                        {profile ? initials(userName) : "👤"}
                      </span>
                    </div>
                  )}
                  <span style={{ fontSize: 8, color: "rgba(255,255,255,0.85)", fontWeight: 700, letterSpacing: 0.5 }}>PROFİL</span>
                </button>
              </div>

              <SayfaGezinme sayfalar={serit} secili={sayfa} onSec={sayfayaGit} color={c} />

              <DuzenDugmesi acik={siralamaKipi} onDegistir={setSiralamaKipi}
                modulSayisi={siralanabilir} color={c} />

              {siraHatasi && (
                <div style={{
                  fontSize: 12, color: RENK.uyari.metin, background: RENK.uyari.zemin,
                  padding: "8px 12px", borderRadius: 10,
                }}>{siraHatasi}</div>
              )}
      </>}

      altBlok={siralamaKipi && gorunumTercihi.modul_sirasi
        ? <SirayiSifirla onSifirla={siraSifirla} color={c} />
        : null}

      ana={siralamaKipi
        ? (duzenListesi.length
            ? <ModulListesi moduller={duzenListesi} onSirala={siraUygula} color={c} />
            : null)
        : (anaModuller.length ? <>{ciz(anaModuller)}</> : null)}

      yan={siralamaKipi
        // Geniş ekranda sağ sütun kendi listesi; dar ekranda sağ sütun
        // yok, modülleri soldaki tek listeye katıldı.
        ? (genisEkran && yanModuller.length
            ? <ModulListesi moduller={yanModuller} onSirala={siraUygula} color={c} />
            : null)
        : (yanModuller.length ? <>{ciz(yanModuller)}</> : null)}
    />
    </>
  );
}
