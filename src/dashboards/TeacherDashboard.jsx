import { useState, useEffect, Fragment } from "react";
import { supabase } from "../supabase";
import { calistir, hatalariBildir } from "../lib/db";
import { API_URL } from "../lib/config";
import { useTercih } from "../lib/TercihContext";
import { genelDegerlendirmeStil } from "../lib/analizHelpers";
import { useTopics } from "../lib/TopicsContext";
import { programTakvimOgeleri } from "../lib/studyPrograms";
import { odevDosyalari } from "../lib/odevDosyalari";
import { fmtTime } from "../lib/lessonHelpers";
import { testOzetMetni } from "../lib/testHelpers";
import SinavGirisFormu from "../components/SinavGirisFormu";
import EnvanterYonetimi from "../components/EnvanterYonetimi";
import OkumaYonetimi from "../components/OkumaYonetimi";
import KonuYonetimi from "../components/KonuYonetimi";
import BaglantiYonetimi from "../components/BaglantiYonetimi";
import VeliBaglantilari from "../components/VeliBaglantilari";
import OgretmenProfili from "../components/OgretmenProfili";
import HaftalikOzet from "../components/HaftalikOzet";
import Asistan from "../components/Asistan";
import GrupYonetimi from "../components/GrupYonetimi";
import VeliRaporu from "../components/VeliRaporu";
import HaftalikProgram from "../components/HaftalikProgram";
import OgrenciDuzeyi from "../components/OgrenciDuzeyi";
import TanimaFormu from "../components/TanimaFormu";
import Mesajlar from "../components/Mesajlar";
import DenetimKaydi from "../components/DenetimKaydi";
import RolYonetimi from "../components/RolYonetimi";
import KurumYonetimi from "../components/KurumYonetimi";
import KurumPaneli from "../components/KurumPaneli";
import TopluKullaniciYukle from "../components/TopluKullaniciYukle";
import Davetler from "../components/Davetler";
import useKurumRolu from "../hooks/useKurumRolu";
import { useGruplar } from "../hooks/useGruplar";
import ProgramDuzenleyici from "../components/ProgramDuzenleyici";
import { useAnalizCache } from "../hooks/useAnaliz";
import Card from "../components/Card";
import { RENK, SIMGE } from "../lib/tasarim";
import SectionTitle from "../components/SectionTitle";
import StatCard from "../components/StatCard";
import AlertChip from "../components/AlertChip";
import LessonPlanner from "../components/LessonPlanner";
import SinavAnalizi from "../components/SinavAnalizi";
import Bolum from "../components/Bolum";
import Modal from "../components/Modal";
import OgrenciAvatari from "../components/OgrenciAvatari";
import useAvatarlar from "../hooks/useAvatarlar";
import GuvenliBaglanti from "../components/GuvenliBaglanti";
import SoruBankasi from "../components/SoruBankasi";
import VideoKaynaklari from "../components/VideoKaynaklari";
import KonuTakibi from "../components/KonuTakibi";
import OdevOnerisi from "../components/OdevOnerisi";
import PanelDuzen from "../components/PanelDuzen";
import SayfaGezinme, { ALT_SERIT_YUKSEKLIGI } from "../components/SayfaGezinme";
import { useSayfa } from "../hooks/useSayfa";
import {
  KOC_SAYFALARI, modulleriSuz, modulleriSirala, sayfaModulleri,
  doluSayfalar, sayfalariKaydet, sayfaSirasiniUygula,
} from "../lib/moduller";
import { DuzenDugmesi, ModulListesi, SirayiSifirla } from "../components/ModulDuzeni";
import { useGenisEkran } from "../hooks/useGenisEkran";
import CalismaPlani from "../components/CalismaPlani";
import HaftalikNotYaz from "../components/HaftalikNotYaz";
import GeriKalanlar from "../components/GeriKalanlar";
import HedefDenetimi from "../components/HedefDenetimi";
import { useHaftalikPlanlar } from "../hooks/useHaftalikPlanlar";
import { ogrencilerinBloklari, blokSayisi } from "../lib/planVerisi";
import { GUN_KISA, DILIMLER, TURLER, ilerleme, sureMetni, saatAraligi, blokAltBilgi } from "../lib/calismaPlani";

// ── KOÇ PANELİNİN MODÜL KAYDI ───────────────────────────────────
// Öğrenci panelindeki desenin aynısı (bkz. StudentDashboard ve
// src/lib/moduller.js): hangi sayfa, hangi sütun, hangi bildirim
// kimliklerinin sahibi.
//
// `roller` burada ÖZELLİKLE boş: yönetici koçun üst kümesi ve aynı
// paneli görüyor. Yönetim sekmelerinin rol kapısı Bolum'un içinde,
// sekme bazında duruyor — modül düzeyine taşınsaydı koçta "Profil"
// sayfası tamamen kaybolurdu.
// `ad` ve `simge` yalnız SIRALAMA KİPİNDE kullanılıyor: modülün
// içeriği çizilmediğinde kullanıcı neyi taşıdığını buradan okuyor.
const KOC_MODULLERI = [
  { id: "ozet",         ad: "Özet",                simge: SIMGE.bugun,      sayfa: "ogrenciler", sutun: "ana" },
  { id: "ogrenciler",   ad: "Öğrencilerim",        simge: SIMGE.ogrenciler, sayfa: "ogrenciler", sutun: "ana", hedefler: ["bolum-ogrenciler"] },
  // Bağlantılar SOSYAL sayfasında: "kim benim öğrencim, velisi kim,
  // hangi grupta" soruları mesajlaşmayla aynı işin parçası. Öğrenciler
  // sayfası artık günlük takibe ayrılmış durumda.
  { id: "baglantilar",  ad: "Bağlantılar",         simge: SIMGE.baglanti,   sayfa: "iletisim",   sutun: "yan", hedefler: ["bolum-baglanti"] },
  // Hedef görselleri bir ÖĞRENCİ işi, planlama değil: öğrencinin
  // ne koyduğuna bakmak, listesine bakmakla aynı sayfada olmalı.
  { id: "hedef-denetimi", ad: "Hedef Görselleri",  simge: SIMGE.hedef,      sayfa: "ogrenciler", sutun: "yan", hedefler: ["bolum-hedef-denetimi"] },

  { id: "plan",         ad: "Haftalık Planlar",    simge: SIMGE.plan,       sayfa: "planlama",   sutun: "ana", hedefler: ["bolum-plan"] },
  { id: "takvim",       ad: "Takvim",              simge: SIMGE.takvim,     sayfa: "planlama",   sutun: "ana", hedefler: ["bolum-ders"] },
  // Haftalık not planın YANINDA: plan ne çalışılacağını söylüyor,
  // not bu hafta neye dikkat edileceğini. Aynı sayfada olmaları,
  // koçun haftayı kurarken ikisini birlikte düşünmesi için.
  // Haftalık not ÖĞRENCİLER sayfasında: öğrenci listesine bakarken
  // yazılan bir şey. Planlamada dururken koç önce öğrenciye bakıp
  // sonra sayfa değiştirmek zorundaydı.
  { id: "haftalik-not", ad: "Haftalık Not",         simge: SIMGE.mesaj,      sayfa: "ogrenciler", sutun: "yan", hedefler: ["bolum-haftalik-not"] },
  { id: "odev-onerisi", ad: "Ödev Öner",           simge: SIMGE.yapayZeka,  sayfa: "planlama",   sutun: "yan" },
  { id: "icerik",       ad: "İçerik",              simge: SIMGE.kaynak,     sayfa: "planlama",   sutun: "yan", hedefler: ["bolum-soru-bankasi"] },

  { id: "olcme",        ad: "Sınav ve Gelişim",    simge: SIMGE.gelisim,    sayfa: "olcme",      sutun: "ana",
    hedefler: ["bolum-sinav", "bolum-test", "bolum-envanter", "bolum-okuma"] },

  { id: "mesajlar",     ad: "Mesajlar",            simge: SIMGE.mesaj,      sayfa: "iletisim",   sutun: "ana", hedefler: ["bolum-mesaj"] },
  { id: "asistan",      ad: "Koç Yardımcısı",      simge: SIMGE.yapayZeka,  sayfa: "iletisim",   sutun: "yan" },

  { id: "yonetim",      ad: "Profil ve Yönetim",   simge: SIMGE.yonetim,    sayfa: "yonetim",    sutun: "ana",
    hedefler: ["bolum-kurum", "bolum-rol"] },
];

export default function TeacherDashboard({ userId, userName, role }) {
  // Renk kullanıcının seçiminden geliyor; seçim yoksa rolün
  // varsayılan paleti (bkz. lib/theme.js, paletCoz).
  const { palet: c, tercih: gorunumTercihi, kaydet: tercihKaydet } = useTercih("teacher");
  const { sinavTurleri, examSubjectsOf, topicsOf, tumDersler: tumDerslerFn, tumKonular: tumKonularFn, dersinTuru } = useTopics();
  const { gruplar, yukle: gruplariTazele } = useGruplar(userId);
  const [students,    setStudents]    = useState([]);
  const [taskMap,     setTaskMap]     = useState({});
  const [profileMap,  setProfileMap]  = useState({});
  const [recentTests, setRecentTests] = useState([]);
  // Ogrenci basina gomulu program adimlari (haftalik program ciktisinda kullaniliyor)
  const [programMap,  setProgramMap]  = useState({});
  // task_id -> o goreve baglanmis testler (kanit)
  const [gorevTestMap, setGorevTestMap] = useState({});
  // task_id -> eski akistan gelen odev gonderimi (yukleme kaldirildi,
  // gosterim duruyor)
  const [gorevGonderimMap, setGorevGonderimMap] = useState({});
  // Mesajlasilabilecek veliler: ogrencilerin family_links kayitlarindan
  const [veliler,     setVeliler]     = useState([]);
  // Diğer koçlar (yönetici dahil) — personel kendi arasında yazışabilsin
  const [koclar,      setKoclar]      = useState([]);
  const [bagKurulabilir, setBagKurulabilir] = useState(false);  // teacher_students tablosu var mı

  // Görev listesi uzun olabilir (bir program tek seferde onlarca görev açar);
  // varsayılan olarak son 6 tanesi gösterilir, bu state hangi öğrencinin
  // listesinin tamamen açıldığını tutar.
  const [acikGorevListesi, setAcikGorevListesi] = useState(null);
  // Profili açık olan öğrenci. Sınav/seviye, kayıt bilgileri ve
  // görüşme formu yalnızca burada çıkıyor.
  const [acikProfil, setAcikProfil] = useState(null);
  // Düzenlenen görevin taslağı: { id, title, subject, topic, due_date, estimated_minutes }
  const [gorevTaslak, setGorevTaslak] = useState(null);
  const [loading,     setLoading]     = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  // due_dates: birden fazla tarih seçilebilir. Her (öğrenci × tarih) için
  // ayrı görev satırı açılır — grup atamasındaki mantığın aynısı, herkes
  // kendi ilerlemesini tutsun diye.
  const [form, setForm] = useState({
    student_id: "", title: "", subject: "", custom_subject: "", topic: "",
    exam_type: "TYT", estimated_minutes: "", due_dates: [], due_time: "",
  });
  const [tarihGirdi, setTarihGirdi] = useState("");

  const tarihEkle = (t) => {
    if (!t) return;
    setForm(f => (f.due_dates.includes(t) ? f : { ...f, due_dates: [...f.due_dates, t].sort() }));
  };
  const tarihCikar = (t) =>
    setForm(f => ({ ...f, due_dates: f.due_dates.filter(x => x !== t) }));

  // Öğrenci analizi (Python backend) — satıra tıklayınca getir + önbelleğe al
  const { expandedId: expandedStudent, toggle: toggleAnaliz, getAnaliz, getOneriler, isLoading: isLoadingAnalizFor, isUyaniyor: isUyaniyorAnalizFor } = useAnalizCache();

  // Bu haftanın planları — öğrenci satırında plan uyumu, açılınca bloklar.
  // Öğrenci listesiyle birlikte yeniden okunuyor (students değişince).
  const { planlar: haftaPlanlari, yukle: planlariTazele } = useHaftalikPlanlar(students.map(s => s.id));

  // Öğrencilerin KENDİ seçtiği avatarlar. Öğrenci simgesini seçiyor ve
  // kendi panelinde görüyordu; koçun listesinde baş harfler kalıyordu.
  // Veritabanı izni baştan vardı, eksik olan bu okumaydı.
  const ogrenciAvatarlari = useAvatarlar(students.map(s => s.id));

  // Kurum paneli yalnız ÇOK KİŞİLİ bir kurumun yöneticisinde. Her koç
  // kendi bireysel kurumunun yöneticisi olduğu için yalnız "yönetici
  // mi" sorulsaydı sekme herkeste çıkar, tek başına çalışan koç içinde
  // yalnız kendisi olan bir kurum ekranı görürdü. Kararı panel
  // verseydi sekme listede durup boş açılırdı (Testler sekmesindeki
  // hata).
  const kurum = useKurumRolu(userId);
  // Toplu yükleme bitince davet listesini tazelemek için artan sayaç.
  const [davetYenile, setDavetYenile] = useState(0);
  // Program Kütüphanesi'nden plana aktarım olunca plan panosu yeniden okusun
  const [planSurumu, setPlanSurumu] = useState(0);
  // Öğrenci başına TÜM zamanların plan blokları: satırdaki ilerleme çubuğu,
  // durum rozeti ve yazdırılabilir haftalık program bunu kullanıyor.
  // (Başlıktaki 📅 rozeti yalnızca BU haftayı gösteriyor; ikisi farklı
  // sorulara cevap veriyor.)
  const [ogrenciBloklari, setOgrenciBloklari] = useState({});

  const loadData = async () => {
    // Yalnızca bu öğretmene bağlı öğrenciler. teacher_students tablosu henüz
    // yoksa (migration çalışmadıysa) eski davranışa düşülür.
    const { data: baglar, error: bagHata } = await supabase
      .from("teacher_students").select("student_id")
      .eq("teacher_id", userId).eq("durum", "onaylandi");

    let studentData = [];
    if (bagHata) {
      // Eskiden burada SİSTEMDEKİ BÜTÜN öğrenciler çekiliyordu —
      // teacher_students okunamadığında diye. Kaldırıldı: koçun
      // bağlı olmadığı öğrenciyi görmesi tam da kapattığımız açık.
      // Bağ listesi gelmiyorsa panel boş kalır; yanlış öğrenci
      // göstermektense hiç göstermemek doğru.
      console.error("[Bagli ogrenciler]", bagHata);
      studentData = [];
    } else {
      const ids = (baglar ?? []).map(b => b.student_id);
      if (ids.length > 0) {
        const { data, error } = await supabase
          .from("users").select("id, full_name").in("id", ids);
        if (error) console.error("[Bagli ogrenciler]", error);
        studentData = data ?? [];
      }
    }
    setBagKurulabilir(!bagHata);

    const studentIds = studentData.map(s => s.id);

    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const sonuclar = await Promise.all([
      supabase.from("tasks").select("*").eq("teacher_id", userId),
      studentIds.length > 0
        ? supabase.from("student_profiles").select("*").in("id", studentIds)
        : Promise.resolve({ data: [] }),
      studentIds.length > 0
        ? supabase.from("test_sessions")
            .select("*")
            .in("student_id", studentIds)
            .gte("created_at", weekAgo.toISOString())
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      studentIds.length > 0
        ? supabase.from("program_atamalari").select("*")
            .in("student_id", studentIds).eq("aktif", true)
        : Promise.resolve({ data: [] }),
      // Ogrencilerin velileri — mesajlasma kisi listesi icin
      studentIds.length > 0
        ? supabase.from("family_links").select("parent_id, student_id")
            .in("student_id", studentIds)
        : Promise.resolve({ data: [] }),
      // Odev gonderimleri. Yukleme arayuzu kaldirildi ama ESKI PAKETI
      // onbellekte tasiyan ogrenciler yazmaya devam edebiliyor; okumayi
      // da kaldirmak o dosyalari GORUNMEZ kilar. Ogrencinin emegi
      // kaybolmasin diye gorev satirinda gosteriliyor.
      studentIds.length > 0
        ? supabase.from("homework_submissions").select("*")
            .in("student_id", studentIds)
            .order("submitted_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      // Goreve bagli testler — kanit artik buradan geliyor, dolayisiyla
      // recentTests'in 7 gunluk penceresi yetmez: gorev ne zaman
      // gonderilmis olursa olsun kocun gormesi gerekiyor.
      studentIds.length > 0
        ? supabase.from("test_sessions").select("*")
            .in("student_id", studentIds).not("task_id", "is", null)
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
    ]);
    hatalariBildir(sonuclar,
      ["gorevler", "ogrenci profilleri", "testler",
       "program atamalari", "veli baglantilari", "odev gonderimleri",
       "goreve bagli testler"]);
    const [{ data: taskData }, { data: profileData },
      { data: testData }, { data: atamaData }, { data: veliBaglari },
      { data: gonderimler }, { data: gorevTestleri }] = sonuclar;

    // task_id -> odev gonderimi
    const gonderimMap = {};
    (gonderimler ?? []).forEach(g => { gonderimMap[g.task_id] = g; });
    setGorevGonderimMap(gonderimMap);

    // task_id -> testler
    const testMap = {};
    (gorevTestleri ?? []).forEach(t => { (testMap[t.task_id] ??= []).push(t); });
    setGorevTestMap(testMap);

    // Gomulu programlarin adimlarini ogrenciye gore grupla. Ogretmenin kendi
    // yazdigi programlar zaten goreve donustugu icin burada yer almaz.
    const progMap = {};
    (atamaData ?? []).forEach(a => {
      (progMap[a.student_id] ??= []).push(...programTakvimOgeleri(a));
    });

    const grouped = {};
    (taskData ?? []).forEach(t => {
      if (!grouped[t.student_id]) grouped[t.student_id] = [];
      grouped[t.student_id].push(t);
    });

    const profMap = {};
    (profileData ?? []).forEach(p => { profMap[p.id] = p; });

    setStudents(studentData);
    setOgrenciBloklari(await ogrencilerinBloklari(studentIds));
    setTaskMap(grouped);
    setProfileMap(profMap);
    setRecentTests(testData ?? []);
    setProgramMap(progMap);

    // Veli adlarini cek; hangi ogrencinin velisi oldugu etikette gosteriliyor
    const veliIdleri = [...new Set((veliBaglari ?? []).map(v => v.parent_id))];
    if (veliIdleri.length > 0) {
      const { veri } = await calistir(
        supabase.from("users").select("id, full_name").in("id", veliIdleri),
        "Veli listesi", { sessiz: true }
      );
      const ogrenciAdi = Object.fromEntries(studentData.map(s => [s.id, s.full_name]));
      setVeliler((veri ?? []).map(v => {
        const bag = (veliBaglari ?? []).find(b => b.parent_id === v.id);
        return { ...v, etiket: bag ? `· ${ogrenciAdi[bag.student_id] ?? ""} velisi` : "· veli" };
      }));
    } else setVeliler([]);

    // Diğer koçlar. Kendisi listede çıkmasın; mesajlasabilir_mi zaten
    // kişinin kendine yazmasını reddediyor ama listede görünmesi anlamsız.
    const { veri: kocData } = await calistir(
      supabase.from("users").select("id, full_name, role")
        .in("role", ["teacher", "admin"]).eq("onay_durumu", "onaylandi"),
      "Koc listesi", { sessiz: true }
    );
    setKoclar((kocData ?? [])
      .filter(k => k.id !== userId)
      .map(k => ({ id: k.id, full_name: k.full_name,
                   etiket: k.role === "admin" ? "· yönetici" : "· koç" })));

    setLoading(false);
  };

  useEffect(() => { loadData(); }, [userId]);

  // Seçili hedefin öğrenci id'leri — tek öğrenci ya da bir grubun tamamı
  const hedefOgrenciler = () => {
    if (form.student_id.startsWith("grup:")) {
      const g = gruplar.find(x => x.id === form.student_id.slice(5));
      return g ? g.uyeler : [];
    }
    return form.student_id ? [form.student_id] : [];
  };

  const handleAssign = async () => {
    const hedefler = hedefOgrenciler();
    if (hedefler.length === 0 || !form.title.trim()) return;
    setSaving(true);
    const ortak = {
      teacher_id: userId,
      title: form.title.trim(),
      subject: (form.subject === "__diger" ? form.custom_subject.trim() : form.subject) || null,
      // Ders seçici değişince topic zaten temizleniyor (aşağıdaki onChange),
      // bu yüzden burada ayrıca __diger kontrolü gerekmiyor. Kaldırılması
      // kopyalanan görevin konusunu koruyor: müfredat dışı dersli bir görev
      // kopyalandığında konusu da geliyor.
      topic: form.topic || null,
      estimated_minutes: form.estimated_minutes ? parseInt(form.estimated_minutes) : null,
    };
    // Her (öğrenci × tarih) için ayrı satır: gruba atamadaki mantığın aynısı,
    // herkes kendi ilerlemesini tutsun diye. Tarih seçilmediyse tek satır ve
    // due_date null — eski davranış korunur.
    const tarihler = form.due_dates.length > 0 ? form.due_dates : [null];
    const satirlar = hedefler.flatMap(sid =>
      // Saat TÜM tarihlere aynı uygulanıyor: "her gün 19:00" en sık
      // istenen şey. Tarihsiz göreve saat yazılmıyor — veritabanındaki
      // kısıt da bunu reddederdi.
      tarihler.map(t => ({ ...ortak, student_id: sid, due_date: t,
                           due_time: t ? (form.due_time || null) : null }))
    );
    // Gruptaki bir ogrencinin bagi onayli degilse WITH CHECK tum insert'i
    // reddeder; hata okunmazsa ogretmen hicbir gorev atanmadigini fark etmez.
    const { hata } = await calistir(
      supabase.from("tasks").insert(satirlar),
      "Gorev atama"
    );
    setSaving(false);
    if (hata) return;
    setForm({ student_id: "", title: "", subject: "", custom_subject: "", topic: "",
      exam_type: "TYT", estimated_minutes: "", due_dates: [], due_time: "" });
    setTarihGirdi("");
    setShowForm(false);
    loadData();
  };

  // Görev düzenleme/silme. RLS'de ek iş yok: "Ogretmen kendi ogrencisinin
  // gorevleri" politikası FOR ALL ve ogrencim_mi(student_id) kontrollü.
  // Ders/konu listeleri TYT ve AYT'nin birleşimi: tasks tablosunda exam_type
  // tutulmuyor, hangi sınavdan geldiği bilinmiyor.
  // Gorev duzenlemede ders/konu listeleri TUM sinav turlerinin birlesimi:
  // tasks tablosunda exam_type tutulmuyor, gorevin hangi sinavdan geldigi
  // bilinmiyor. Once yalnizca TYT+AYT birlestiriliyordu; KPSS/LGS/DGS
  // eklenince o dersler listede hic gorunmezdi.
  const tumDersler = tumDerslerFn();
  const tumKonular = (ders) => tumKonularFn(ders);

  const duzenleInput = {
    padding: "6px 9px", borderRadius: 7, border: "1.5px solid #f0ede8",
    fontSize: 11.5, boxSizing: "border-box", width: "100%", background: "#fff",
  };

  const gorevDuzenle = (t) => setGorevTaslak({
    id: t.id, title: t.title ?? "", subject: t.subject ?? "", topic: t.topic ?? "",
    due_date: t.due_date ?? "", due_time: (t.due_time ?? "").slice(0, 5),
    estimated_minutes: t.estimated_minutes ?? "",
  });

  const gorevKaydet = async () => {
    if (!gorevTaslak?.title.trim()) { alert("Görev başlığı boş olamaz"); return; }
    setSaving(true);
    const { hata } = await calistir(
      supabase.from("tasks").update({
        title: gorevTaslak.title.trim(),
        subject: gorevTaslak.subject || null,
        topic: gorevTaslak.topic || null,
        due_date: gorevTaslak.due_date || null,
        // Tarih silinirse saat de gitmeli; kısıt tarihsiz saati reddediyor.
        due_time: gorevTaslak.due_date ? (gorevTaslak.due_time || null) : null,
        estimated_minutes: gorevTaslak.estimated_minutes
          ? parseInt(gorevTaslak.estimated_minutes) : null,
      }).eq("id", gorevTaslak.id),
      "Gorev guncelleme"
    );
    setSaving(false);
    if (hata) return;
    setGorevTaslak(null);
    loadData();
  };

  // Kopyalama ayrı bir form açmıyor: mevcut "Görev Ata" formunu görevin
  // içeriğiyle dolduruyor. Böylece çoklu tarih ve gruba atama gibi tüm
  // yetenekler kopyada da geçerli oluyor.
  const gorevKopyala = (t) => {
    // Dersin hangi sınav müfredatında olduğunu bul; hiçbirinde yoksa
    // "Diğer (elle yaz)" kipine düş, ders adı kaybolmasın.
    // Konu da veriliyor: aynı ders birden fazla sınavda geçebiliyor,
    // konu eşleşmesi hangi sınava ait olduğunu kesinleştiriyor.
    const tur = dersinTuru(t.subject, t.topic);
    setForm({
      student_id: t.student_id,
      title: t.title ?? "",
      subject: tur ? t.subject : (t.subject ? "__diger" : ""),
      custom_subject: tur ? "" : (t.subject ?? ""),
      topic: t.topic ?? "",
      exam_type: tur ?? "TYT",
      estimated_minutes: t.estimated_minutes ?? "",
      due_dates: [],            // tarihi öğretmen yeniden seçsin
      due_time: (t.due_time ?? "").slice(0, 5),   // saat kopyalanıyor
    });
    setTarihGirdi("");
    // Form artık modalda; kaydırmaya gerek yok, pencere zaten öne geliyor.
    setShowForm(true);
  };

  // "+ Görev Ata" — boş formla modalı açar.
  //
  // Form önce sayfada duran bir karttı ve bu düğmenin onAction'ı hiç
  // bağlanmamıştı: tıklayınca hiçbir şey olmuyordu. Görev atama günde
  // birkaç kez yapılan bir iş; sürekli açık duran uzun bir form olarak
  // panelin ortasında yer kaplamasına gerek yok.
  const gorevAtamayaBasla = () => {
    setForm({ student_id: "", title: "", subject: "", custom_subject: "", topic: "",
      exam_type: sinavTurleri[0] ?? "TYT", estimated_minutes: "", due_dates: [], due_time: "" });
    setTarihGirdi("");
    setShowForm(true);
  };

  const gorevSil = async (t) => {
    if (!window.confirm(`"${t.title}" görevi silinsin mi?\n\nBu işlem geri alınamaz.`)) return;
    setSaving(true);
    const { hata } = await calistir(
      supabase.from("tasks").delete().eq("id", t.id),
      "Gorev silme"
    );
    setSaving(false);
    if (hata) return;
    loadData();
  };

  // Koçun görevi fiziksel olarak doğrulaması.
  //
  // is_done da BİRLİKTE set ediliyor. Asıl ihtiyaç şuydu: öğrenci
  // işaretlemeyi unutmuş ama iş yapılmış; koç defteri görüp kapatabilmeli.
  // Yalnızca onay kolonunu yazsaydık görev öğrencide "yapılacak" olarak
  // durmaya devam eder, iki yerde iki farklı gerçek olurdu.
  //
  // İade tersini yapıyor: görev yeniden "yapılacak"a düşüyor ki
  // öğrencinin listesinde yeniden çıksın.
  const gorevDogrula = async (t, karar) => {
    const onay = karar === "onaylandi";
    let not = null;
    if (!onay) {
      not = window.prompt(
        `"${t.title}" iade edilecek.\n\n` +
        `Öğrenci görevi yeniden "yapılacak" olarak görecek.\n` +
        `Sebebini yazabilirsiniz (isteğe bağlı):`, ""
      );
      if (not === null) return;            // vazgeçildi
    }
    setSaving(true);
    const { hata } = await calistir(
      supabase.from("tasks").update({
        ogretmen_onayi: karar,
        onay_notu:      not?.trim() || null,
        onaylayan_id:   userId,
        onay_tarihi:    new Date().toISOString(),
        is_done:        onay,
      }).eq("id", t.id),
      onay ? "Gorev dogrulama" : "Gorev iadesi"
    );
    setSaving(false);
    if (hata) return;
    loadData();
  };



  const totalTasks = Object.values(taskMap).flat().length;
  const doneTasks  = Object.values(taskMap).flat().filter(t => t.is_done).length;
  // Bütün öğrencilerin plan blokları (tüm zamanlar)
  const planToplam = Object.values(ogrenciBloklari).reduce((a, liste) => {
    const g = blokSayisi(liste);
    return { toplam: a.toplam + g.toplam, yapilan: a.yapilan + g.yapilan };
  }, { toplam: 0, yapilan: 0 });


  // Son testler kartı bir sekme içeriği olarak veriliyor; boşsa Bolum
  // o sekmeyi hiç göstermiyor.
  const sonTestKarti = recentTests.length > 0 ? (
    <Card id="bolum-test">
              <SectionTitle simge={SIMGE.test} title={`Son Çözülen Testler (${recentTests.length})`} color={c.mid} />
              {recentTests.map((t, i) => {
                const student = students.find(s => s.id === t.student_id);
                const oran = t.question_count > 0 ? Math.round((t.correct_count / t.question_count) * 100) : null;
                return (
                  <div key={t.id} style={{
                    display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8,
                    padding: "10px 0", borderBottom: i < recentTests.length - 1 ? "1px solid #f5f2ee" : "none",
                  }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "#222" }}>
                        {student?.full_name ?? "—"}
                      </div>
                      <div style={{ fontSize: 11, color: "#888", marginTop: 2 }}>
                        🧪 {t.subject}{t.topic ? ` · ${t.topic}` : ""} · {new Date(t.created_at).toLocaleDateString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
                      {t.file_url && (
                        <GuvenliBaglanti url={t.file_url} style={{
                          fontSize: 11, padding: "3px 10px", borderRadius: 99,
                          background: "#f5f2ee", color: "#555", textDecoration: "none",
                        }}>📎 Görüntüle</GuvenliBaglanti>
                      )}
                      {oran != null && (
                        <span style={{
                          fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 99,
                          background: oran >= 70 ? "#E8F9F0" : oran >= 50 ? "#FFF7E6" : "#FFF0F0",
                          color:      oran >= 70 ? "#1A6B3C" : oran >= 50 ? "#854F0B" : "#A32D2D",
                        }}>{testOzetMetni(t)}{oran !== null ? ` · %${oran}` : ""}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </Card>
  ) : null;

  // ── SAYFALAR ──────────────────────────────────────────────────
  // Panel tek ekrandı (1297 satır). Bölümler beş sayfaya dağılıyor;
  // adres parçası geçmişe yazıldığı için Android geri tuşu
  // uygulamadan çıkmak yerine önceki sayfaya dönüyor.
  const [sayfa, sayfayaGit] = useSayfa(KOC_SAYFALARI);

  // Sıralama kipi sayfa değişince kapanmıyor: açık bir kip, kullanıcı
  // "Bitti"ye basana kadar sürüyor.
  const [siralamaKipi, setSiralamaKipi] = useState(false);
  const [siraHatasi, setSiraHatasi] = useState(null);
  const genisEkran = useGenisEkran();

  // Bildirim hedefleri hangi sayfada: bolumeGit önce sayfayı açıyor.
  useEffect(() => sayfalariKaydet(KOC_MODULLERI, sayfayaGit), [sayfayaGit]);

  // Modül içerikleri. Kayıt (KOC_MODULLERI) hangi bölümün nerede
  // duracağını söylüyor; içerik burada kuruluyor çünkü panelin
  // bütün state'ine burada erişiliyor.
  const icerikler = {
    "ozet": (<>
              {/* Stats — dar ekranda alt satıra sarıyor */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(104px, 1fr))", gap: 10 }}>
                <StatCard label="Öğrenci"     value={students.length} sub="kayıtlı"   color={c.mid} />
                <StatCard label="Atanan görev" value={totalTasks}      sub="toplam"    color={c.mid} />
                <StatCard label="Tamamlanan"  value={doneTasks}        sub="görev"     color={c.mid} />
                {/* Plan bloğu: görev sayıları planı hiç anlatmıyordu.
                    Hiç plan yoksa kart çıkmıyor. */}
                {planToplam.toplam > 0 && (
                  <StatCard label="Plan bloğu" value={`${planToplam.yapilan}/${planToplam.toplam}`}
                    sub="yapıldı" color={c.mid} />
                )}
              </div>

              {/* Geride kalanlar — sayıların HEMEN ALTINDA. Sayılar
                  "ne kadar" diyor, bu kart "kimde" diyor; koçun
                  sonraki hareketi ikincisinden çıkıyor. Kimse geride
                  değilse kart hiç çizilmiyor. */}
              <GeriKalanlar ogrenciler={students} gorevler={Object.values(taskMap).flat()}
                avatarlar={ogrenciAvatarlari} color={c} />
    </>),
    "ogrenciler": (<>
        {/* Öğrenciler — panelin ana işi, geniş blokta */}
              {/* Öğrenci listesi */}
              <Card id="bolum-ogrenciler">
                <SectionTitle simge={SIMGE.gorev} title="Öğrenci durumu" action="+ Görev Ata"
                  onAction={gorevAtamayaBasla} color={c.mid} />
                {loading ? (
                  <div style={{ fontSize: 13, color: "#aaa", padding: "12px 0" }}>Yükleniyor...</div>
                ) : students.length === 0 ? (
                  <div style={{ fontSize: 13, color: "#aaa", padding: "12px 0", textAlign: "center" }}>
                    Henüz öğrenci yok 📭
                  </div>
                ) : students.map((s, i) => {
                  const sTasks  = taskMap[s.id] ?? [];
                  const gDone   = sTasks.filter(t => t.is_done).length;
                  const gTotal  = sTasks.length;
                  // İlerleme = görev + haftalık plan bloğu. Yalnızca göreve
                  // bakmak, işini plan üzerinden yapan öğrenciyi "Başlamadı"
                  // gösteriyordu — 26 bloğu biten öğrenci boş çubukla duruyordu.
                  const blok    = blokSayisi(ogrenciBloklari[s.id] ?? []);
                  const done    = gDone + blok.yapilan;
                  const total   = gTotal + blok.toplam;
                  const pct     = total > 0 ? Math.round((done / total) * 100) : 0;
                  const alertType = total > 0 && pct === 0 ? "danger" : pct < 50 && total > 0 ? "warn" : null;
                  const isOpen    = expandedStudent === s.id;
                  const sAnaliz   = getAnaliz(s.id);
                  const sOneriler = getOneriler(s.id);
                  const isLoadingThis = isLoadingAnalizFor(s.id);
                    const isUyaniyorThis = isUyaniyorAnalizFor(s.id);

                  return (
                    <div key={s.id} style={{ borderBottom: i < students.length - 1 ? "1px solid #f5f2ee" : "none" }}>
                      <div onClick={() => toggleAnaliz(s.id)} style={{
                        display: "flex", alignItems: "center", gap: 12,
                        padding: "10px 0", cursor: "pointer",
                      }}>
                        <OgrenciAvatari ad={s.full_name} fotoUrl={profileMap[s.id]?.photo_url}
                          simge={ogrenciAvatarlari[s.id]?.simge}
                          uykuda={ogrenciAvatarlari[s.id]?.uykuda}
                          boyut={36} kose={10} zemin={c.light} yazi={c.text} yaziBoyut={12} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                            {/* Ad taşarsa üç noktayla kesiliyor. Önce
                                sarıyordu: "Hamid Ömer Erkuş" dar ekranda üç
                                satıra bölünüp yanındaki rozetle iç içe
                                geçmiş görünüyordu. */}
                            <span title={s.full_name} style={{
                              fontSize: 13, fontWeight: 600, color: "#222",
                              flex: 1, minWidth: 0,
                              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                            }}>{s.full_name}</span>
                            <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
                              {alertType && <AlertChip type={alertType} text={alertType === "danger" ? "Başlamadı" : "Az ilerledi"} />}
                              {/* Bu haftanın plan uyumu. Planı yoksa hiç çıkmıyor:
                                  "plan yok" ile "plan var ama yapılmadı" aynı
                                  görünmesin. */}
                              {haftaPlanlari[s.id]?.bloklar.length > 0 && (() => {
                                const oz = ilerleme(haftaPlanlari[s.id].bloklar);
                                const renk = oz.oran >= 70 ? "#1A6B3C" : oz.oran >= 35 ? "#854F0B" : "#A32D2D";
                                const ipucu = "Bu haftaki plan: " + oz.toplam + " bloğun " + oz.yapilan + " tanesi yapıldı"
                                  + (oz.calisilanDk ? ", " + sureMetni(oz.calisilanDk) + " çalışıldı" : "")
                                  + (oz.devreden ? ", " + oz.devreden + " blok geçen haftadan devretti" : "");
                                // Tamamlanıp koçun henüz bakmadığı bloklar
                                const bekleyen = haftaPlanlari[s.id].bloklar.filter(b => b.yapildi && !b.koc_onayi).length;
                                return (
                                  <span title={ipucu + (bekleyen ? ", " + bekleyen + " blok onay bekliyor" : "")}
                                    style={{ fontSize: 10.5, fontWeight: 700, color: renk, whiteSpace: "nowrap" }}>
                                    📅 {oz.yapilan}/{oz.toplam}{oz.devreden > 0 ? " ↻" + oz.devreden : ""}
                                    {bekleyen > 0 && <span style={{ color: "#854F0B" }}> ⏳{bekleyen}</span>}
                                  </span>
                                );
                              })()}
                              <span title={blok.toplam > 0
                                  ? `${gDone}/${gTotal} görev · ${blok.yapilan}/${blok.toplam} plan bloğu`
                                  : undefined}
                                style={{ fontSize: 11, color: "#888", whiteSpace: "nowrap" }}>
                                {gDone}/{gTotal} görev
                                {blok.toplam > 0 && <> · {blok.yapilan}/{blok.toplam} blok</>}
                              </span>
                              <span style={{ fontSize: 11, color: c.mid, fontWeight: 700 }}>{isOpen ? "▲" : "▼"}</span>
                            </div>
                          </div>
                          <div style={{ height: 5, borderRadius: 99, background: "#f0ede8", overflow: "hidden" }}>
                            <div style={{
                              width: `${pct}%`, height: "100%", borderRadius: 99,
                              background: alertType === "danger" ? "#E24B4A" : alertType === "warn" ? "#EF9F27" : c.mid,
                              transition: "width .6s ease",
                            }} />
                          </div>
                        </div>
                      </div>

                      {/* Genişleyen analiz paneli */}
                      {isOpen && (
                        <div style={{ padding: "4px 0 16px 48px" }}>
                          {/* Bu haftaki plan — konu konu ne planlandı, ne yapıldı, testi
                              ne çıktı. "Yapıldı" işaretinin arkasında ne olduğu
                              burada: süre ve bağlı test sonucu. */}
                          {haftaPlanlari[s.id]?.bloklar.length > 0 && (() => {
                            const { bloklar: pb, testler: pt } = haftaPlanlari[s.id];
                            const oz = ilerleme(pb);
                            const dilimAd = Object.fromEntries(DILIMLER.map(x => [x.kod, x.ad]));
                            return (
                              <div style={{ padding: "8px 12px", borderRadius: 10, background: "#fafaf8", marginBottom: 8 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                                  <span style={{ fontSize: 10, fontWeight: 700, color: "#aaa" }}>
                                    BU HAFTAKİ PLAN ({oz.yapilan}/{oz.toplam})
                                  </span>
                                  <span style={{ fontSize: 10, color: "#999" }}>
                                    {oz.dakika > 0 && "planlanan " + sureMetni(oz.dakika)}
                                    {oz.calisilanDk > 0 && " · çalışılan " + sureMetni(oz.calisilanDk)}
                                    {oz.sayacDk > 0 && " (sayaçla " + sureMetni(oz.sayacDk) + ")"}
                                  </span>
                                </div>
                                <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                  {pb.map(b => {
                                    const t = pt[b.id];
                                    const alt = blokAltBilgi(b);
                                    return (
                                      <div key={b.id} style={{ display: "flex", alignItems: "baseline", gap: 7, fontSize: 11.5 }}>
                                        <span style={{ flexShrink: 0, color: b.yapildi ? "#1A6B3C" : b.sayac_baslangic ? "#E0A526" : "#c8c2ba", fontWeight: 700 }}>
                                          {b.yapildi ? "✓" : b.sayac_baslangic ? "⏱" : "○"}
                                        </span>
                                        <span style={{ flexShrink: 0, color: "#888", minWidth: 58 }}>
                                          {GUN_KISA[b.gun]} {saatAraligi(b) || dilimAd[b.dilim]}
                                        </span>
                                        <span style={{ flex: 1, minWidth: 0, color: b.yapildi ? "#777" : "#333" }}>
                                          {TURLER[b.tur]?.simge} {b.baslik}
                                          {alt && <span style={{ color: "#aaa" }}> · {alt}</span>}
                                          {b.devreden && !b.yapildi && <span style={{ color: "#854F0B", fontWeight: 600 }}> · ↻ devretti</span>}
                                        </span>
                                        {b.calisilan_dk != null && (
                                          <span style={{ flexShrink: 0, color: "#888", fontSize: 10.5 }}
                                            title={b.sayacla_olculen_dk ? "Sayaçla ölçülen " + b.sayacla_olculen_dk + " dk" : "Öğrencinin bildirdiği"}>
                                            {sureMetni(b.calisilan_dk) || "0 dk"}{b.sayacla_olculen_dk > 0 ? " ⚲" : ""}
                                          </span>
                                        )}
                                        {t && (
                                          <span style={{
                                            flexShrink: 0, fontSize: 9.5, fontWeight: 700, padding: "1px 6px", borderRadius: 99,
                                            background: "#F8F3FC", color: "#7a5c92",
                                          }}>
                                            {t.correct_count}/{t.question_count}
                                            {t.yanlis_count != null ? " · " + (Math.round((t.correct_count - t.yanlis_count / 4) * 100) / 100) + " net" : ""}
                                          </span>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                                <div style={{ fontSize: 9.5, color: "#bbb", marginTop: 5 }}>
                                  ⚲ sayaçla ölçülmüş süre · diğer süreler öğrencinin bildirdiği
                                </div>
                              </div>
                            );
                          })()}

                          {/* Atanan görevler — hangi görev, hangi tarihe, hangi programdan */}
                          {sTasks.length > 0 && (() => {
                            const hepsi = acikGorevListesi === s.id;

                            // ── ESKİ KAPANMIŞ GÖREVLER LİSTEDEN DÜŞÜYOR ─────
                            // Öğrenci panelindeki kuralın aynısı. Burada
                            // güvenli olmasının nedeni, is_done'ı YALNIZCA
                            // koçun yazabilmesi (TaskItem'daki kutu salt
                            // okunur): koçun bakmasını bekleyen her görev
                            // is_done=false, yani filtreye takılmıyor.
                            // Koç incelemesi bekleyen testli görevler de
                            // öyle — hiçbiri kaybolmuyor.
                            //
                            // tamamlanma_tarihi NULL olanlar eski sayılıyor:
                            // bunlar tetikleyici eklenmeden önce kapanmış
                            // kayıtlar, tam da temizlemek istediğimiz yığın.
                            const birHaftaOnce = Date.now() - 7 * 86400000;
                            const guncel = sTasks.filter(t => !t.is_done ||
                              (t.tamamlanma_tarihi && new Date(t.tamamlanma_tarihi).getTime() >= birHaftaOnce));
                            const gizlenen = sTasks.length - guncel.length;

                            // ── SIRALAMA ÜÇ KADEMELİ ──────────────────
                            // 1) TAMAMLANANLAR HER ZAMAN EN ALTTA. Bitmiş iş
                            //    listenin başını tutmamalı; koç bu listeye
                            //    "ne kaldı" diye bakıyor.
                            // 2) Bekleyenler içinde TARİHSİZLER ÜSTTE. Tarihi
                            //    olmayan görev hiçbir güne düşmüyor; dipte
                            //    kalırsa ilk altı satırın altına kayıp koçun
                            //    gözünden tamamen çıkıyordu.
                            // 3) Tarihliler kendi aralarında en yeni üstte.
                            //
                            // İlk sürümde 1. kademe yoktu ve tamamlanmış
                            // tarihsiz görevler de başa geçiyordu — düzeltme
                            // tam olarak bu.
                            const sirala = (liste) => [...liste].sort((a, b) => {
                              if (!!a.is_done !== !!b.is_done) return a.is_done ? 1 : -1;
                              const at = !a.due_date, bt = !b.due_date;
                              if (at !== bt) return at ? -1 : 1;
                              return (b.due_date ?? "").localeCompare(a.due_date ?? "");
                            });
                            // "Tümünü göster" gerçekten TÜMÜ: gizlenen eski
                            // görevler de o zaman geliyor. Koç bazen geçmişe
                            // bakmak zorunda; erişimi kapatmadan sadeleştirme.
                            const sirali = sirala(guncel);
                            const gosterilen = hepsi ? sirala(sTasks) : sirali.slice(0, 6);
                            return (
                              <div style={{ padding: "8px 12px", borderRadius: 10, background: "#fafaf8", marginBottom: 8 }}>
                                <div style={{ fontSize: 10, fontWeight: 700, color: "#aaa", marginBottom: 6 }}>
                                  ATANAN GÖREVLER ({done}/{total})
                                </div>
                                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                  {gosterilen.map(t => (
                                    gorevTaslak?.id === t.id ? (
                                      /* Düzenleme kipi */
                                      <div key={t.id} style={{
                                        display: "flex", flexDirection: "column", gap: 5,
                                        padding: 8, borderRadius: 8, background: "#fff",
                                        border: `1.5px solid ${c.mid}`,
                                      }}>
                                        <input autoFocus value={gorevTaslak.title}
                                          placeholder="Görev başlığı"
                                          onChange={e => setGorevTaslak(g => ({ ...g, title: e.target.value }))}
                                          onKeyDown={e => { if (e.key === "Escape") setGorevTaslak(null); }}
                                          style={{ ...duzenleInput, fontWeight: 600 }} />
                                        <div style={{ display: "flex", gap: 5 }}>
                                          <select value={gorevTaslak.subject}
                                            onChange={e => setGorevTaslak(g => ({ ...g, subject: e.target.value, topic: "" }))}
                                            style={{ ...duzenleInput, flex: 1 }}>
                                            <option value="">Ders yok</option>
                                            {gorevTaslak.subject && !tumDersler.includes(gorevTaslak.subject) && (
                                              <option value={gorevTaslak.subject}>{gorevTaslak.subject}</option>
                                            )}
                                            {tumDersler.map(d => <option key={d} value={d}>{d}</option>)}
                                          </select>
                                          <select value={gorevTaslak.topic}
                                            onChange={e => setGorevTaslak(g => ({ ...g, topic: e.target.value }))}
                                            style={{ ...duzenleInput, flex: 1 }}>
                                            <option value="">Konu yok</option>
                                            {/* Müfredatta olmayan mevcut konu kaybolmasın */}
                                            {gorevTaslak.topic && !tumKonular(gorevTaslak.subject).includes(gorevTaslak.topic) && (
                                              <option value={gorevTaslak.topic}>{gorevTaslak.topic}</option>
                                            )}
                                            {tumKonular(gorevTaslak.subject).map(k => <option key={k} value={k}>{k}</option>)}
                                          </select>
                                        </div>
                                        <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
                                          <input type="date" value={gorevTaslak.due_date}
                                            onChange={e => setGorevTaslak(g => ({ ...g, due_date: e.target.value }))}
                                            style={{ ...duzenleInput, flex: 1 }} />
                                          <input type="time" value={gorevTaslak.due_time} title="Saat"
                                            onChange={e => setGorevTaslak(g => ({ ...g, due_time: e.target.value }))}
                                            style={{ ...duzenleInput, width: 88 }} />
                                          <input type="number" placeholder="dk" value={gorevTaslak.estimated_minutes}
                                            onChange={e => setGorevTaslak(g => ({ ...g, estimated_minutes: e.target.value }))}
                                            style={{ ...duzenleInput, width: 62 }} />
                                          <div style={{ flex: 1 }} />
                                          <button onClick={() => setGorevTaslak(null)} disabled={saving} style={{
                                            fontSize: 10.5, padding: "5px 10px", borderRadius: 99,
                                            border: "1px solid #f0ede8", background: "#fff", color: "#888",
                                            cursor: "pointer", fontWeight: 600,
                                          }}>Vazgeç</button>
                                          <button onClick={gorevKaydet} disabled={saving} style={{
                                            fontSize: 10.5, padding: "5px 12px", borderRadius: 99, border: "none",
                                            background: c.bg, color: "#fff", cursor: "pointer", fontWeight: 700,
                                            opacity: saving ? 0.7 : 1,
                                          }}>{saving ? "..." : "Kaydet"}</button>
                                        </div>
                                      </div>
                                    ) : (
                                    <div key={t.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 7, fontSize: 11.5 }}>
                                      <span style={{ flexShrink: 0, color: t.is_done ? "#1A6B3C" : "#c8c2ba", fontWeight: 700 }}>
                                        {t.is_done ? "✓" : "○"}
                                      </span>
                                      <span style={{ flexShrink: 0, color: "#888", minWidth: 52 }}>
                                        {t.due_date
                                          ? new Date(t.due_date).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })
                                            + (t.due_time ? ` ${fmtTime(t.due_time)}` : "")
                                          : "tarihsiz"}
                                      </span>
                                      <span style={{
                                        flex: "1 1 160px", minWidth: 0, textAlign: "left",
                                        color: t.is_done ? "#9aa" : "#333",
                                        textDecoration: t.is_done ? "line-through" : "none",
                                      }}>
                                        {t.title}
                                        {(t.subject || t.topic) && (
                                          <span style={{ color: "#aaa" }}>
                                            {" · "}{[t.subject, t.topic].filter(Boolean).join(" · ")}
                                          </span>
                                        )}
                                      </span>
                                      <span style={{
                                        display: "inline-flex", flexWrap: "wrap", alignItems: "center",
                                        justifyContent: "flex-end", gap: 5, marginLeft: "auto", maxWidth: "100%",
                                      }}>
                                      {t.kaynak_program && (
                                        <span title={`${t.kaynak_program} programından`} style={{
                                          flexShrink: 0, fontSize: 9.5, fontWeight: 700, padding: "1px 6px",
                                          borderRadius: 99, background: c.light, color: c.text,
                                          maxWidth: 110, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                                        }}>{t.kaynak_program}</span>
                                      )}
                                      {/* Öğrencinin gönderdiği kanıt: göreve bağlı test.
                                          Puan ve görseller burada; koç doğrulamadan
                                          önce görebilmeli. */}
                                      {(gorevTestMap[t.id] ?? []).map(ts => (
                                        <span key={ts.id} style={{
                                          display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 4,
                                          maxWidth: "100%", boxSizing: "border-box",
                                          fontSize: 9.5, fontWeight: 700, padding: "1px 6px",
                                          borderRadius: 99, background: "#F8F3FC", color: "#7a5c92",
                                        }}>
                                          🧪 {ts.correct_count ?? 0}/{ts.question_count ?? 0}
                                          {odevDosyalari(ts).map((d, i) => (
                                            <GuvenliBaglanti key={d.url} url={d.url}
                                              baslik={d.ad} style={{ color: "#7a5c92", textDecoration: "none" }}
                                            >📎{odevDosyalari(ts).length > 1 ? i + 1 : ""}</GuvenliBaglanti>
                                          ))}
                                        </span>
                                      ))}
                                      {/* Eski ödev akışından gelen dosyalar. Yükleme
                                          kaldırıldı ama önbellekte eski paket taşıyan
                                          öğrenciler hâlâ gönderebiliyor; göstermezsek
                                          yükledikleri şey kimseye ulaşmıyor. */}
                                      {odevDosyalari(gorevGonderimMap[t.id]).map((d, i, hepsi) => (
                                        <GuvenliBaglanti key={d.url} url={d.url}
                                          baslik={`Ödev dosyası: ${d.ad}`} style={{
                                            flexShrink: 0, fontSize: 9.5, fontWeight: 700,
                                            padding: "1px 6px", borderRadius: 99,
                                            background: "#f5f2ee", color: "#555", textDecoration: "none",
                                          }}>📎{hepsi.length > 1 ? i + 1 : ""} ödev</GuvenliBaglanti>
                                      ))}
                                      {/* Doğrulama rozeti — koç bir karar verdiyse görünür */}
                                      {t.ogretmen_onayi && (
                                        <span title={t.onay_notu ?? undefined} style={{
                                          flexShrink: 0, fontSize: 9.5, fontWeight: 700,
                                          padding: "1px 6px", borderRadius: 99,
                                          background: t.ogretmen_onayi === "onaylandi" ? "#E8F9F0" : "#FFF0F0",
                                          color:      t.ogretmen_onayi === "onaylandi" ? "#1A6B3C" : "#A32D2D",
                                        }}>{t.ogretmen_onayi === "onaylandi" ? "doğrulandı" : "iade"}</span>
                                      )}
                                      {/* Fiziksel doğrulama. Öğrenci işaretlememiş olsa
                                          bile koç "yapıldığını gördüm" diyebiliyor —
                                          asıl ihtiyaç buydu; doğrulama is_done'ı da
                                          birlikte set ediyor. */}
                                      {t.ogretmen_onayi !== "onaylandi" && (
                                        <button onClick={() => gorevDogrula(t, "onaylandi")} disabled={saving}
                                          title="Yapıldığını gördüm — doğrula" style={{
                                            flexShrink: 0, background: "none", border: "none", padding: "0 2px",
                                            color: "#1A6B3C", fontSize: 12, cursor: "pointer", fontWeight: 700,
                                          }}>✓</button>
                                      )}
                                      {t.ogretmen_onayi !== "iade_edildi" && (
                                        <button onClick={() => gorevDogrula(t, "iade_edildi")} disabled={saving}
                                          title="İade et — tekrar yapılsın" style={{
                                            flexShrink: 0, background: "none", border: "none", padding: "0 2px",
                                            color: "#C98A8A", fontSize: 12, cursor: "pointer", fontWeight: 700,
                                          }}>↩</button>
                                      )}
                                      <button onClick={() => gorevKopyala(t)} title="Kopyala — Görev Ata formunu bu görevle doldurur" style={{
                                        flexShrink: 0, background: "none", border: "none", padding: "0 2px",
                                        color: c.mid, fontSize: 12, cursor: "pointer",
                                      }}>⧉</button>
                                      <button onClick={() => gorevDuzenle(t)} title="Düzenle" style={{
                                        flexShrink: 0, background: "none", border: "none", padding: "0 2px",
                                        color: c.mid, fontSize: 12, cursor: "pointer",
                                      }}>✎</button>
                                      <button onClick={() => gorevSil(t)} disabled={saving} title="Sil" style={{
                                        flexShrink: 0, background: "none", border: "none", padding: "0 2px",
                                        color: "#C98A8A", fontSize: 12, cursor: "pointer",
                                      }}>✕</button>
                                      </span>
                                    </div>
                                    )
                                  ))}
                                </div>
                                {/* Gizlenen görevler sessizce yok olmasın:
                                    sayıları yazıyor ve düğme onlara açılıyor. */}
                                {!hepsi && gizlenen > 0 && (
                                  <div style={{ fontSize: 10.5, color: "#bbb", marginTop: 6 }}>
                                    Bir haftadan eski {gizlenen} tamamlanan görev gizlendi.
                                  </div>
                                )}
                                {(sirali.length > 6 || gizlenen > 0) && (
                                  <button onClick={() => setAcikGorevListesi(hepsi ? null : s.id)} style={{
                                    marginTop: 6, background: "none", border: "none", padding: 0,
                                    color: c.mid, fontSize: 11, fontWeight: 600, cursor: "pointer",
                                  }}>
                                    {hepsi ? "▴ daha az" : `▾ tümünü göster (${sTasks.length})`}
                                  </button>
                                )}
                              </div>
                            );
                          })()}

                          {/* Sınav analizi — veri yalnızca açılınca çekilir */}
                          <div style={{ marginBottom: 8, display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {/* Profil — sınav/seviye, kayıt bilgileri ve görüşme
                                (tanıma) formu buradan açılıyor. Görev listesinin
                                altında ya da üstünde değil: her öğrencinin kendi
                                başlığı var. */}
                            <button onClick={() => setAcikProfil(s.id)} style={{
                              fontSize: 11, padding: "4px 12px", borderRadius: 99, fontWeight: 600,
                              border: `1px solid ${c.mid}55`, background: "transparent", color: c.mid, cursor: "pointer",
                            }}>👤 Profil</button>
                            <SinavAnalizi
                              studentId={s.id} color={c} variant="buton" hemenYukle={false}
                              baslik={`${s.full_name} — Sınav Analizi`}
                            />
                            <VeliRaporu
                              studentId={s.id} studentName={s.full_name} color={c} variant="buton"
                              baslik={`${s.full_name} — Doğrulanmış Çalışma Kaydı`}
                            />
                            <HaftalikProgram
                              tasks={sTasks} programOgeleri={programMap[s.id] ?? []}
                              planBloklari={ogrenciBloklari[s.id] ?? []}
                              ogrenciAdi={s.full_name} color={c} variant="buton"
                              baslik={`${s.full_name} — Haftalık Program`}
                              studentId={s.id}
                            />
                          </div>

                          {acikProfil === s.id && (
                            <Modal title={`${s.full_name} — Profil`}
                              onClose={() => setAcikProfil(null)} maxWidth={680}>
                          {/* Kayıt bilgileri (profil doluysa göster) */}
                          {/* Sınıf ve hedef sınav — "KAYIT BİLGİLERİ"nin
                              koşulunun DIŞINDA duruyor: o kutu profil
                              satırı yoksa hiç çıkmıyor, oysa düzeyin
                              girilmesi gereken asıl durum tam da bu. */}
                          <OgrenciDuzeyi
                            studentId={s.id} profil={profileMap[s.id]} color={c}
                            onKaydetti={loadData}
                          />

                          {(() => {
                            const prof = profileMap[s.id];
                            const fLabel = { sayisal: "Sayısal", esit_agirlik: "Eşit Ağırlık", sozel: "Sözel" };
                            const rLabel = { anne: "Anne", baba: "Baba", vasi: "Vasi/Diğer" };
                            // Hedef de bir "kayıt bilgisi": öğrenci yalnızca
                            // hedefini yazmışsa da kutu çıkmalı, yoksa koç
                            // hedefi hiçbir yerde göremezdi.
                            const hedefVar = prof && (prof.hedef_siralama || prof.hedef_puan || prof.hedef_aciklama);
                            if (!prof || (!prof.school_name && !prof.grade && !prof.parent_name && !hedefVar)) return null;
                            return (
                              <div style={{ padding: "8px 12px", borderRadius: 10, background: "#fafaf8", marginBottom: 8 }}>
                                <div style={{ fontSize: 10, fontWeight: 700, color: "#aaa", marginBottom: 5 }}>KAYIT BİLGİLERİ</div>
                                {hedefVar && (
                                  <div style={{ fontSize: 12, color: c.text, fontWeight: 600, marginBottom: 4 }}>
                                    🎯 {[
                                      prof.hedef_sinav,
                                      prof.hedef_siralama ? `${Number(prof.hedef_siralama).toLocaleString("tr-TR")}. sıralama` : null,
                                      prof.hedef_puan ? `${prof.hedef_puan} puan` : null,
                                      prof.hedef_aciklama,
                                    ].filter(Boolean).join(" · ")}
                                  </div>
                                )}
                                {(prof.school_name || prof.grade || prof.field_preference) && (
                                  <div style={{ fontSize: 12, color: "#555", marginBottom: prof.parent_name ? 4 : 0 }}>
                                    🏫 {[
                                      prof.school_name,
                                      prof.grade ? (prof.grade === "Mezun" ? "Mezun" : `${prof.grade}. Sınıf`) : null,
                                      fLabel[prof.field_preference] ?? null,
                                    ].filter(Boolean).join(" · ")}
                                  </div>
                                )}
                                {prof.parent_name && (
                                  <div style={{ fontSize: 12, color: "#555", marginBottom: prof.parent2_name ? 3 : 0 }}>
                                    👤 {prof.parent_name}
                                    {rLabel[prof.parent_relationship] ? ` (${rLabel[prof.parent_relationship]})` : ""}
                                    {prof.parent_phone ? ` · 📞 ${prof.parent_phone}` : ""}
                                    {prof.parent_email ? ` · ✉️ ${prof.parent_email}` : ""}
                                  </div>
                                )}
                                {prof.parent2_name && (
                                  <div style={{ fontSize: 12, color: "#555" }}>
                                    👤 {prof.parent2_name}
                                    {rLabel[prof.parent2_relationship] ? ` (${rLabel[prof.parent2_relationship]})` : ""}
                                    {prof.parent2_phone ? ` · 📞 ${prof.parent2_phone}` : ""}
                                    {prof.parent2_email ? ` · ✉️ ${prof.parent2_email}` : ""}
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          {/* ── TANIMA FORMU ────────────────────────
                              Koç üç bölümü de görüyor ama A ve B SALT
                              OKUNUR değil: form aslında bir görüşme
                              formu ve koç yüz yüze görüşmede kaydediyor
                              (PDF'in kendi akışı). C yalnız onda.
                              Görünürlüğü RLS zorluyor; buradaki üç
                              sekme yalnızca hangisini çizeceğini
                              söylüyor. */}
                          <Bolum simge={SIMGE.plan} baslik="Tanıma Formu" color={c} sekmeler={[
                            { ad: "A · Öğrenci",
                              icerik: <TanimaFormu studentId={s.id} bolum="A" color={c} varyant="gomulu" /> },
                            { ad: "B · Veli",
                              icerik: <TanimaFormu studentId={s.id} bolum="B" color={c} varyant="gomulu" /> },
                            { ad: "C · Değerlendirmem",
                              icerik: <TanimaFormu studentId={s.id} bolum="C" color={c} varyant="gomulu" /> },
                          ]} />
                            </Modal>
                          )}

                          {isLoadingThis ? (
                            <div style={{ fontSize: 12, color: "#aaa" }}>
                              {isUyaniyorThis
                                ? "Analiz servisi uyanıyor, birkaç saniye..."
                                : "Analiz yükleniyor..."}
                            </div>
                          ) : !sAnaliz ? (
                            <div style={{ fontSize: 12, color: "#aaa" }}>
                              Analiz alınamadı — backend çalışıyor mu? ({API_URL})
                            </div>
                          ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                              {/* Genel değerlendirme: çaba (görev tamamlama) + sonuç (sınav trendi) birleşimi */}
                              {sAnaliz.genel_degerlendirme && (() => {
                                const gd = sAnaliz.genel_degerlendirme;
                                const stil = genelDegerlendirmeStil(gd.durum);
                                return (
                                  <div style={{
                                    padding: "10px 12px", borderRadius: 10,
                                    background: stil.bg, border: `1px solid ${stil.renk}22`,
                                  }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                                      <span style={{ fontSize: 13 }}>{stil.emoji}</span>
                                      <span style={{ fontSize: 12.5, fontWeight: 700, color: stil.renk }}>{gd.baslik}</span>
                                    </div>
                                    <div style={{ fontSize: 11.5, color: "#444", lineHeight: 1.5 }}>{gd.aciklama}</div>
                                    {gd.ek_notlar?.length > 0 && (
                                      <div style={{ marginTop: 6, paddingTop: 6, borderTop: `1px solid ${stil.renk}22`, display: "flex", flexDirection: "column", gap: 3 }}>
                                        {gd.ek_notlar.map((n, i) => (
                                          <div key={i} style={{ fontSize: 10.5, color: "#666", lineHeight: 1.4 }}>{n}</div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}

                              {/* Sınav trendi */}
                              {sAnaliz.sinav_trend?.mesaj && (
                                <div style={{
                                  display: "flex", alignItems: "center", gap: 8,
                                  padding: "8px 12px", borderRadius: 10, fontSize: 12,
                                  background: sAnaliz.sinav_trend.durum === "artis" ? c.light
                                    : sAnaliz.sinav_trend.durum === "dusus" ? "#FFF0F0" : "#FFF7E6",
                                  color: "#333",
                                }}>
                                  <span>{sAnaliz.sinav_trend.durum === "artis" ? "📈" : sAnaliz.sinav_trend.durum === "dusus" ? "📉" : "💡"}</span>
                                  {sAnaliz.sinav_trend.mesaj}
                                </div>
                              )}

                              {/* Güçlü / zayıf ders */}
                              {(sAnaliz.en_guclu_ders || sAnaliz.en_zayif_ders) && (
                                <div style={{ display: "flex", gap: 8 }}>
                                  {sAnaliz.en_guclu_ders && (
                                    <div style={{ flex: 1, background: c.light, borderRadius: 8, padding: "7px 10px", fontSize: 11 }}>
                                      <span style={{ color: c.text, fontWeight: 700 }}>🏆 {sAnaliz.en_guclu_ders.ders}</span>
                                      <span style={{ color: c.mid, marginLeft: 6 }}>{sAnaliz.en_guclu_ders.net} net</span>
                                    </div>
                                  )}
                                  {sAnaliz.en_zayif_ders && (
                                    <div style={{ flex: 1, background: "#FFF0F0", borderRadius: 8, padding: "7px 10px", fontSize: 11 }}>
                                      <span style={{ color: "#A32D2D", fontWeight: 700 }}>⚠️ {sAnaliz.en_zayif_ders.ders}</span>
                                      <span style={{ color: "#E24B4A", marginLeft: 6 }}>{sAnaliz.en_zayif_ders.net} net</span>
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Öncelikli konular */}
                              {sOneriler.length > 0 ? (
                                <div>
                                  <div style={{ fontSize: 11, fontWeight: 700, color: "#888", marginBottom: 6 }}>ÖNCELİKLİ KONULAR</div>
                                  {sOneriler.map((o, oi) => (
                                    <div key={oi} style={{
                                      display: "flex", justifyContent: "space-between", alignItems: "center",
                                      padding: "6px 0", borderTop: oi === 0 ? "none" : "1px solid #f5f2ee",
                                    }}>
                                      <div>
                                        <div style={{ fontSize: 12, fontWeight: 500, color: "#222" }}>{o.oneri}</div>
                                        <div style={{ fontSize: 10, color: "#aaa" }}>{o.aciklama}</div>
                                      </div>
                                      <span style={{
                                        fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 99,
                                        background: o.oncelik === "yuksek" ? "#FFF0F0" : "#FFF7E6",
                                        color:      o.oncelik === "yuksek" ? "#A32D2D"  : "#854F0B",
                                      }}>{o.oncelik === "yuksek" ? "Acil" : "Orta"}</span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div style={{ fontSize: 12, color: "#bbb" }}>Şu an öncelikli konu tespit edilmedi 👍</div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </Card>
    </>),
    "plan": (<>
        {/* Haftalık çalışma planı — öğrenci listesinin hemen altında.
            Görev atamanın YERİNE değil YANINDA: görev tek seferlik,
            tarihli iş; plan haftanın ızgarasına yerleşen çalışma blokları. */}
              <CalismaPlani rol="koc" ogrenciler={students} color={c} onDegisti={planlariTazele} tazele={planSurumu} />
    </>),
    "takvim": (<>
        {/* Takvim ve ders planlama */}
              {/* Takvim + Ders Planlama */}
              <div id="bolum-ders"><LessonPlanner userId={userId} role="teacher" counterparts={students} color={c} /></div>
    </>),
    "baglantilar": (<>
        {/* Aynı alana ait üç kart tek bölümde: kim benim öğrencim,
            velisi kim, hangi grupta. Önceden üçü ayrı ayrı alt alta
            duruyordu. */}
        <Bolum simge={SIMGE.baglanti} baslik="Bağlantılar" color={c} id="bolum-baglanti" sekmeler={[
          { ad: "Öğrencilerim",
            icerik: bagKurulabilir
              ? <BaglantiYonetimi userId={userId} rol="teacher" color={c} onDegisti={loadData} />
              : null },
          { ad: "Veliler", icerik: <VeliBaglantilari userId={userId} rol={role} color={c} /> },
          { ad: "Gruplar", icerik: <GrupYonetimi userId={userId} students={students} color={c} onDegisti={gruplariTazele} /> },
          // Toplu yükleme Bağlantılar'da: koçun burada yaptığı iş
          // "kim benim öğrencim" ve toplu yükleme de tam bunu kuruyor.
          // Öğrenci kaydolduğunda kendiliğinden bu listeye düşüyor.
          { ad: "Toplu Yükle",
            icerik: (
              <>
                <TopluKullaniciYukle
                  color={c}
                  kocDavetiVar={role === "admin" || kurum.yonetici}
                  onKapat={() => setDavetYenile(n => n + 1)}
                  onBitti={() => { setDavetYenile(n => n + 1); loadData(); }} />
                <Davetler color={c} yenile={davetYenile} />
              </>
            ) },
        ]} />
    </>),
    "olcme": (<>
        {/* Ölçme: sınav girişi, haftalık seri ve son testler aynı alan */}
        <Bolum simge={SIMGE.gelisim} baslik="Sınav ve Gelişim" color={c} sekmeler={[
          { ad: "Sınav Gir", id: "bolum-sinav",
            icerik: <div id="bolum-sinav"><SinavGirisFormu students={students} profileMap={profileMap} color={c} onKaydedildi={loadData} /></div> },
          { ad: "Haftalık Gelişim",
            icerik: students.length > 0
              ? <HaftalikOzet students={students} color={c} yenilenebilir baslik="Haftalık Gelişim" />
              : null },
          { ad: "Son Testler", id: "bolum-test", rozet: recentTests.length, icerik: sonTestKarti },
          // Envanter bu bölümde: sınav ve test gibi ÖLÇME işi, ayrı bir
          // bölüm açmak paneli bir kart daha uzatırdı.
          { ad: "Envanterler", id: "bolum-envanter",
            icerik: <EnvanterYonetimi userId={userId} students={students} color={c} /> },
          { ad: "Okuma", id: "bolum-okuma",
            icerik: <OkumaYonetimi userId={userId} students={students} color={c} /> },
          // Konu takip çizelgesi ölçme bölümünde: "müfredatın ne kadarı
          // bitti" sorusu netlerle ve haftalık gelişimle aynı soruya
          // bakıyor. İçerik sekmelerine konsaydı koç, öğrencinin
          // durumunu kaynakların arasında arardı.
          { ad: "Konu Takibi", id: "bolum-konu-takibi",
            icerik: students.length > 0
              ? <KonuTakibi students={students} color={c} duzenlenebilir
                  baslik="Konu Takip Çizelgesi" />
              : null },
        ]} />
    </>),
    "hedef-denetimi": (<>
        <HedefDenetimi ogrenciler={students} color={c} />
    </>),
    "haftalik-not": (<>
        <HaftalikNotYaz userId={userId} students={students} color={c} />
    </>),
    "odev-onerisi": (<>
        {/* Ödev önerisi — kaynakların hemen üstünde: öneriler o
            kitaplardan çıkıyor, ikisi birlikte okunsun. */}
        <OdevOnerisi userId={userId} students={students} color={c} onAtandi={loadData} />
    </>),
    "icerik": (<>
        <Bolum simge={SIMGE.kaynak} baslik="İçerik" color={c} sekmeler={[
          { ad: "Programlar", icerik: <ProgramDuzenleyici userId={userId} students={students} color={c}
              onPlanaAktarildi={() => { setPlanSurumu(v => v + 1); planlariTazele(); }} /> },
          { ad: "Müfredat", icerik: <KonuYonetimi userId={userId} color={c} /> },
          { ad: "Soru Bankası", id: "bolum-soru-bankasi",
            icerik: <SoruBankasi userId={userId} students={students} color={c} /> },
          // Video kaynakları içerik sekmelerinin yanına: program, müfredat
          // ve soru bankasıyla aynı soruyu cevaplıyor — "öğrenciye ne
          // vereceğim". Ayrı bir sayfaya konsaydı koç içeriği iki ayrı
          // yerde arardı.
          { ad: "Videolar", id: "bolum-video",
            icerik: <VideoKaynaklari userId={userId} students={students} color={c} /> },
        ]} />
    </>),
    "asistan": (<>
        {/* Koç yardımcısı — öğrenci seçicili */}
        {students.length > 0 && (
          <Asistan students={students} color={c} baslik="Koç Yardımcısı" />
        )}
    </>),
    "mesajlar": (<>
        <div id="bolum-mesaj">
          <Mesajlar userId={userId} color={c} kisiler={[
            ...students.map(s => ({ ...s, etiket: "· öğrenci" })),
            ...veliler, ...koclar,
          ]} />
        </div>
    </>),
    "yonetim": (<>
        {/* Profil herkeste, yönetim sekmeleri yalnızca yöneticide.
            Bolum boş sekmeleri eliyor: koçta tek sekmeli, yöneticide
            dört sekmeli bir kart olarak çıkıyor. */}
        <Bolum simge={SIMGE.yonetim} baslik="Profil ve Yönetim" color={c} sekmeler={[
          { ad: "Profilim", icerik: <OgretmenProfili userId={userId} color={c} /> },
          { ad: "Kurumum", id: "bolum-kurum",
            icerik: kurum.kurumGorunsun ? <KurumPaneli color={c} kurum={kurum} /> : null },
          { ad: "Kurumlar", icerik: role === "admin" ? <KurumYonetimi color={c} /> : null },
          { ad: "Kullanıcılar", id: "bolum-rol",
            icerik: role === "admin" ? <RolYonetimi userId={userId} color={c} /> : null },
          { ad: "Denetim", icerik: role === "admin" ? <DenetimKaydi color={c} /> : null },
        ]} />
    </>),
  };


  // Kullanıcının kendi sırası varsa uygulanıyor. Sıra kısmi olabilir:
  // sonradan eklenmiş bir modül kendi yerinde kalıyor.
  const moduller = modulleriSirala(
    modulleriSuz(
      KOC_MODULLERI.map(m => ({ ...m, icerik: icerikler[m.id] })),
      { rol: role }
    ),
    gorunumTercihi.modul_sirasi
  );
  const serit = doluSayfalar(KOC_SAYFALARI, moduller);
  const { ana: anaModuller, yan: yanModuller } = sayfaModulleri(moduller, sayfa);
  const ciz = (liste) => liste.map(m => <Fragment key={m.id}>{m.icerik}</Fragment>);

  // Dar ekranda sayfanın bütün modülleri tek liste (PanelDuzen de tek
  // sütuna düşüyor); geniş ekranda sütun başına bir liste.
  const duzenListesi = genisEkran ? anaModuller : [...anaModuller, ...yanModuller];
  const siralanabilir = genisEkran
    ? Math.max(anaModuller.length, yanModuller.length)
    : duzenListesi.length;

  // Her taşımada kaydediliyor; TercihContext iyimser davrandığı için
  // ekran hemen güncelleniyor.
  const siraUygula = (yeniListe) => {
    setSiraHatasi(null);
    const tam = sayfaSirasiniUygula(moduller.map(m => m.id), yeniListe);
    tercihKaydet({ modul_sirasi: tam }).then(({ hata }) => {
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
    <PanelDuzen altBosluk={ALT_SERIT_YUKSEKLIGI}
      ust={<>
              {/* Başlık her sayfada görünüyor. */}
              <div style={{ background: c.bg, borderRadius: 18, padding: "22px 24px" }}>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.7)", marginBottom: 4 }}>Merhaba, {userName}</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: "#fff", marginBottom: 12, lineHeight: 1.2 }}>
                  {students.length} öğrenci<br />toplam {totalTasks} görev atandı
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <AlertChip type="success" text={`${doneTasks} görev tamamlandı`} />
                  <AlertChip type="warn"    text={`${totalTasks - doneTasks} bekliyor`} />
                </div>
              </div>

              <SayfaGezinme sayfalar={serit} secili={sayfa} onSec={sayfayaGit} color={c} />

              {/* Görev atama penceresi HER SAYFADA çiziliyor: açan düğme
                  öğrenci listesinde ama pencere position:fixed, yerleşimi
                  etkilemiyor. Tek sayfaya bağlansaydı başka sayfadan
                  açıldığında hiç görünmezdi. */}
        {/* Öğrenci listesinin başlığındaki "+ Görev Ata" ve bir görevin
            "Kopyala" düğmesi bunu açıyor. */}
              {showForm && (
                <Modal title="Görev Ata" onClose={() => setShowForm(false)}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {/* Hedef: tek öğrenci ya da grup */}
                    <select value={form.student_id} onChange={e => setForm(f => ({ ...f, student_id: e.target.value }))}
                      style={{ padding: "9px 12px", borderRadius: 10, border: "1.5px solid #f0ede8", fontSize: 13, color: "#222" }}>
                      <option value="">Öğrenci veya grup seç...</option>
                      {gruplar.filter(g => g.uyeler.length > 0).length > 0 && (
                        <optgroup label="Gruplar (toplu atama)">
                          {gruplar.filter(g => g.uyeler.length > 0).map(g => (
                            <option key={g.id} value={`grup:${g.id}`}>{g.ad} ({g.uyeler.length} öğrenci)</option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Öğrenciler">
                        {students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                      </optgroup>
                    </select>

                    {/* Sınav türü (müfredat seçimi için) */}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {sinavTurleri.map(tip => (
                        <button key={tip} onClick={() => setForm(f => ({ ...f, exam_type: tip, subject: "", topic: "" }))} style={{
                          flex: 1, padding: "7px 0", borderRadius: 10, fontSize: 12, fontWeight: 600,
                          border: `2px solid ${form.exam_type === tip ? c.bg : "#f0ede8"}`,
                          background: form.exam_type === tip ? c.bg : "#fff",
                          color: form.exam_type === tip ? "#fff" : "#888", cursor: "pointer",
                        }}>{tip}</button>
                      ))}
                    </div>

                    {/* Ders (müfredattan) */}
                    <select value={form.subject}
                      onChange={e => setForm(f => ({ ...f, subject: e.target.value, topic: "" }))}
                      style={{ padding: "9px 12px", borderRadius: 10, border: "1.5px solid #f0ede8", fontSize: 13, color: form.subject ? "#222" : "#aaa" }}>
                      <option value="">Ders seç...</option>
                      {examSubjectsOf(form.exam_type).map(d => <option key={d} value={d}>{d}</option>)}
                      <option value="__diger">Diğer (elle yaz)</option>
                    </select>

                    {/* Konu (seçilen dersin müfredatından) veya serbest ders adı */}
                    {form.subject === "__diger" ? (
                      <input
                        placeholder="Ders adı (ör. İngilizce)"
                        value={form.custom_subject}
                        onChange={e => setForm(f => ({ ...f, custom_subject: e.target.value }))}
                        style={{ padding: "9px 12px", borderRadius: 10, border: "1.5px solid #f0ede8", fontSize: 13 }}
                      />
                    ) : form.subject && (
                      <select value={form.topic}
                        onChange={e => {
                          const konu = e.target.value;
                          // Konu seçilince başlığı öner; öğretmen elle yazdıysa dokunma
                          setForm(f => ({ ...f, topic: konu, title: (!f.title || f.title === f.topic) ? konu : f.title }));
                        }}
                        style={{ padding: "9px 12px", borderRadius: 10, border: "1.5px solid #f0ede8", fontSize: 13, color: form.topic ? "#222" : "#aaa" }}>
                        <option value="">Konu seç...</option>
                        {topicsOf(form.exam_type, form.subject).map(k => <option key={k} value={k}>{k}</option>)}
                      </select>
                    )}

                    <div style={{ display: "flex", gap: 8 }}>
                      {/* Görev başlığı (konu seçilince otomatik dolar, düzenlenebilir) */}
                      <input
                        placeholder="Görev başlığı (ör. Türev — 50 soru)"
                        value={form.title}
                        onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                        style={{ flex: 1, padding: "9px 12px", borderRadius: 10, border: "1.5px solid #f0ede8", fontSize: 13 }}
                      />
                      {/* Süre */}
                      <input
                        placeholder="Süre (dk)"
                        type="number"
                        value={form.estimated_minutes}
                        onChange={e => setForm(f => ({ ...f, estimated_minutes: e.target.value }))}
                        style={{ width: 90, padding: "9px 12px", borderRadius: 10, border: "1.5px solid #f0ede8", fontSize: 13 }}
                      />
                    </div>

                    {/* Tarihler — birden fazla seçilebilir, her tarih için ayrı görev açılır */}
                    <div>
                      <div style={{ fontSize: 11, color: "#888", marginBottom: 4 }}>
                        Tarih {form.due_dates.length > 0 && `(${form.due_dates.length} seçili)`}
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <input type="date" value={tarihGirdi}
                          onChange={e => { tarihEkle(e.target.value); setTarihGirdi(""); }}
                          style={{ flex: 1, minWidth: 0, padding: "9px 12px", borderRadius: 10, border: "1.5px solid #f0ede8", fontSize: 13, boxSizing: "border-box" }} />
                        {/* Saat SEÇİLEN TÜM TARİHLERE uygulanıyor. Tarih başına
                            ayrı saat, "her gün 19:00" gibi asıl kullanımda
                            işi kolaylaştırmak yerine zorlaştırırdı. */}
                        <input type="time" value={form.due_time} title="Saat (isteğe bağlı)"
                          onChange={e => setForm(f => ({ ...f, due_time: e.target.value }))}
                          style={{ width: 118, flexShrink: 0, padding: "9px 12px", borderRadius: 10, border: "1.5px solid #f0ede8", fontSize: 13, boxSizing: "border-box" }} />
                      </div>
                      <div style={{ fontSize: 10.5, color: "#bbb", marginTop: 4 }}>
                        Saat isteğe bağlı; girilirse seçilen tarihlerin hepsine uygulanır.
                      </div>

                      {form.due_dates.length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                          {form.due_dates.map(t => (
                            <span key={t} style={{
                              display: "inline-flex", alignItems: "center", gap: 6,
                              background: c.light, color: c.bg, fontSize: 12, fontWeight: 600,
                              padding: "5px 8px 5px 10px", borderRadius: 999,
                            }}>
                              {new Date(`${t}T00:00:00`).toLocaleDateString("tr-TR",
                                { day: "numeric", month: "short", weekday: "short" })}
                              <button onClick={() => tarihCikar(t)} title="Kaldır" style={{
                                background: "none", border: "none", color: c.bg, cursor: "pointer",
                                fontSize: 14, lineHeight: 1, padding: 0,
                              }}>×</button>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Kaç görev açılacağını önceden göster: gruba çok tarihli atamada
                          satır sayısı hızla büyüyor, öğretmen bunu görmeden onaylamasın. */}
                      {(() => {
                        const ogr = hedefOgrenciler().length;
                        const tar = Math.max(form.due_dates.length, 1);
                        if (ogr === 0) return null;
                        return (
                          <div style={{ fontSize: 11, color: "#888", marginTop: 8 }}>
                            {ogr} öğrenci × {tar} tarih = <b style={{ color: c.bg }}>{ogr * tar} görev</b>
                          </div>
                        );
                      })()}
                    </div>

                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={handleAssign} disabled={saving} style={{
                        flex: 1, padding: "11px 0", borderRadius: 12, border: "none",
                        background: c.bg, color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer",
                        opacity: saving ? 0.7 : 1,
                      }}>{saving ? "Kaydediliyor..." : "Görevi Ata"}</button>
                      <button onClick={() => setShowForm(false)} style={{
                        padding: "11px 16px", borderRadius: 12,
                        border: "1.5px solid #f0ede8", background: "#fff",
                        color: "#888", fontSize: 13, cursor: "pointer",
                      }}>İptal</button>
                    </div>
                  </div>
                </Modal>
              )}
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
        ? (genisEkran && yanModuller.length
            ? <ModulListesi moduller={yanModuller} onSirala={siraUygula} color={c} />
            : null)
        : (yanModuller.length ? <>{ciz(yanModuller)}</> : null)}
    />
  );
}
