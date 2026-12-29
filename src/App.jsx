import { useState, useEffect, lazy, Suspense } from "react";
import { supabase } from "./supabase";
import { calistir } from "./lib/db";
import TopBar from "./components/TopBar";
import ParcaSinir from "./components/ParcaSinir";
import AnaEkranaEkle from "./components/AnaEkranaEkle";
import SifreBelirle from "./components/SifreBelirle";
import KvkkOnayi from "./components/KvkkOnayi";
import HesabiSil from "./components/HesabiSil";
import { onayGuncelMi } from "./lib/gizlilik";
import { servisiUyandir } from "./hooks/useAnaliz";
import { pushTazele } from "./lib/push";
import { TopicsProvider } from "./lib/TopicsContext";
import { TercihSaglayici } from "./lib/TercihContext";
import MkupIsareti from "./components/MkupIsareti";
// ── PANELLER AYRI PARÇALARDA ────────────────────────────────────
// Bir kullanıcı üç panelden yalnız BİRİNİ açıyor; üçü birden tek
// dosyada olunca öğrenci koç panelini de indiriyordu. Ana paket
// 971 KB'a çıkmıştı ve zayıf mobil bağlantıda transferin yarıda
// kesilmesinin zeminini bu hazırlıyordu (5 Kasım'da iki öğrencide
// "Safari sayfayı açamıyor" hatası görüldü).
//
// Giriş ekranı da ayrı: giriş yapmış kullanıcı onu hiç indirmiyor,
// giriş yapmamış kullanıcı da panelleri indirmiyor.
const Auth             = lazy(() => import("./Auth"));
const StudentDashboard = lazy(() => import("./dashboards/StudentDashboard"));
const TeacherDashboard = lazy(() => import("./dashboards/TeacherDashboard"));
const ParentDashboard  = lazy(() => import("./dashboards/ParentDashboard"));

// Her zaman okunan sutunlar. KVKK sutunlari AYRI tutuluyor: goc
// calismadan once de bu okuma calismak zorunda (asagidaki nota bakin).
const PROFIL_SUTUNLARI = "role, full_name, onay_durumu, sifre_degistirmeli";
const KVKK_SUTUNLARI   = "kvkk_onay_tarihi, kvkk_surum";

async function fetchUserProfile(userId) {
  // Bu okuma sessizce basarisiz olursa rol "student"a duser ve ogretmen
  // ogrenci paneliyle karsilasir. Hatayi yutmak yerine gorunur kil.
  let { data, error } = await supabase
    .from("users")
    .select(`${PROFIL_SUTUNLARI}, ${KVKK_SUTUNLARI}`)
    .eq("id", userId)
    .single();

  // ── GOC CALISMADAN SURUM CIKARSA ────────────────────────────────
  // kvkk_onay_migration.sql calismamissa bu iki sutun YOK (42703) ya da
  // sutun izni verilmemisse okunamiyor (42501). O durumda yukaridaki
  // sorgunun tamami duser; rol de okunamaz ve HERKES ogrenci paneline
  // iner. Dagitim sirasina guvenmek yerine sutunsuz tekrar deneniyor:
  // KVKK kapisi acilmaz (onayGuncelMi undefined'i "gecerli" sayiyor),
  // uygulamanin kalani calismaya devam eder.
  if (error && (error.code === "42703" || error.code === "42501")) {
    console.warn("[Kullanici profili] KVKK sutunlari okunamadi, gocu calistirin:", error.code);
    ({ data, error } = await supabase
      .from("users")
      .select(PROFIL_SUTUNLARI)
      .eq("id", userId)
      .single());
  }

  if (error) {
    console.error("[Kullanici profili]", error);
    // PGRST116 = single() sifir satir buldu. Bu bir arıza degil, cevap:
    // profil satiri YOK. Gecici bir okuma hatasindan ayirmak sart --
    // ikisini de "onayli" saymak, e-posta onayi kapaliyken kayit aninda
    // oturum acilacagi icin onay kapisini tam da korumasi gereken yerde
    // acik birakirdi.
    return { yok: error.code === "PGRST116" };
  }
  return data;
}

// Profil satiri okunamadiginda kapi ne yapsin?
//   satir YOK          -> bekletilir. Tanimadigimiz bir hesabi iceri almayiz.
//   okuma hata verdi   -> iceri alinir. Gecici bir aksaklik yuzunden mevcut
//                         kullaniciyi kendi uygulamasindan kilitlemek,
//                         korudugu seyden daha buyuk zarar verir.
function onayDegeri(profile) {
  if (profile?.onay_durumu) return profile.onay_durumu;
  return profile?.yok ? "beklemede" : "onaylandi";
}

export default function App() {
  const [role, setRole] = useState(null);
  const [user, setUser] = useState(null);
  const [userName, setUserName] = useState("");
  const [onay, setOnay] = useState("onaylandi");
  // Koç geçici şifre atadıysa panel yerine "yeni şifre belirle" ekranı
  const [sifreDegistir, setSifreDegistir] = useState(false);
  // Yürürlükteki gizlilik metnini onaylamamış kullanıcı panele giremiyor.
  // Mevcut kullanıcılar onay kutusunu hiç görmedi; metin değişince de
  // eski onay o metne verilmiş sayılamıyor (bkz. src/lib/gizlilik.js).
  const [kvkkGerekli, setKvkkGerekli] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        // Analiz servisi Render'ın ücretsiz katmanında uykuya geçiyor.
        // Kullanıcı "Akıllı Analiz"e basana kadar beklemesin diye burada,
        // panel açılırken arka planda uyandırılıyor.
        servisiUyandir();
        setUser(session.user);
        const profile = await fetchUserProfile(session.user.id);
        setRole(profile?.role ?? "student");
        setUserName(profile?.full_name ?? session.user.email);
        setOnay(onayDegeri(profile));
        setSifreDegistir(profile?.sifre_degistirmeli === true);
        setKvkkGerekli(!onayGuncelMi(profile));
      }
      setLoading(false);
    });
  }, []);

  // ── PUSH ABONELİĞİNİ TAZELE ─────────────────────────────────
  // Tarayıcı aboneliği kendiliğinden yenileyebiliyor; o anda endpoint
  // değişiyor ve veritabanındaki satır ölüyor. Servis çalışanı yenisini
  // yazamıyor (oturum jetonu yok), o yüzden uygulama her açıldığında
  // sessizce tazeleniyor.
  //
  // İzin verilmemişse hiçbir şey yapmıyor: kimseye bildirim kutusu
  // açmıyor, tek satır ağ isteği bile atmıyor (bkz. lib/push.js).
  useEffect(() => {
    if (!user) return;
    pushTazele();
  }, [user]);

  const handleLogin = async (loggedInUser) => {
    // Taze girişte getSession çalışmaz (yalnızca mount'ta); servisi burada
    // da uyandırmazsak yeni giren kullanıcı soğuk başlangıcı yiyor.
    servisiUyandir();
    setUser(loggedInUser);
    const profile = await fetchUserProfile(loggedInUser.id);
    setRole(profile?.role ?? "student");
    setUserName(profile?.full_name ?? loggedInUser.email);
    setOnay(onayDegeri(profile));
    setSifreDegistir(profile?.sifre_degistirmeli === true);
    setKvkkGerekli(!onayGuncelMi(profile));
  };

  const handleLogout = async () => {
    await calistir(supabase.auth.signOut(), "Cikis yapma", { sessiz: true });
    setUser(null);
    setRole(null);
    setUserName("");
    setSifreDegistir(false);
    setKvkkGerekli(false);
  };

  if (loading) return <YuklemeEkrani />;

  // Suspense yedeği oturum beklerkenki ekranın AYNISI: parça inerken
  // ekranın değişmesi "bir şey ters gitti" izlenimi verirdi.
  if (!user) return (
    <ParcaSinir>
      <Suspense fallback={<YuklemeEkrani />}>
        <Auth onLogin={handleLogin} />
      </Suspense>
    </ParcaSinir>
  );

  // Onay kapısı: yönetici onaylayana kadar panel açılmıyor. Reddedilen de
  // aynı yerde duruyor ama farklı mesajla — hesabın ne durumda olduğunu
  // bilmeden bekleyip durmasın.
  if (onay !== "onaylandi") {
    const reddedildi = onay === "reddedildi";
    return (
      <div style={{
        minHeight: "100vh", background: "#f7f4ef",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
        fontFamily: "'DM Sans', 'Helvetica Neue', Arial, sans-serif",
      }}>
        <div style={{
          background: "#fff", borderRadius: 20, padding: "34px 30px",
          maxWidth: 420, width: "100%", border: "1px solid #f0ede8", textAlign: "center",
        }}>
          <div style={{ fontSize: 34, marginBottom: 12 }}>{reddedildi ? "🚫" : "⏳"}</div>
          <h2 style={{ fontSize: 19, fontWeight: 700, color: "#111", marginBottom: 8 }}>
            {reddedildi ? "Hesabınız onaylanmadı" : "Hesabınız onay bekliyor"}
          </h2>
          <p style={{ fontSize: 13, color: "#777", lineHeight: 1.6, marginBottom: 20 }}>
            {reddedildi
              ? "Bu hesap yönetici tarafından onaylanmadı. Bir yanlışlık olduğunu düşünüyorsanız koçunuzla iletişime geçin."
              : `Merhaba ${userName}. Kaydınız alındı, yöneticinin onayından sonra panelinize erişebileceksiniz.`}
          </p>
          <button onClick={handleLogout} style={{
            padding: "10px 22px", borderRadius: 10, border: "1.5px solid #f0ede8",
            background: "#fff", color: "#888", fontSize: 13, cursor: "pointer", fontWeight: 600,
          }}>Çıkış yap</button>
        </div>
      </div>
    );
  }

  // KVKK kapısı şifre kapısından ÖNCE: rıza alınmadan veri işlemeye
  // devam etmiyoruz, şifre belirletmek de bir işlem.
  if (kvkkGerekli) return (
    <KvkkOnayi
      userName={userName}
      onOnaylandi={() => setKvkkGerekli(false)}
      onCikis={handleLogout}
    />
  );

  // Şifre kapısı onay kapısından SONRA: onaylanmamış birine şifre
  // belirletmenin anlamı yok, zaten içeri giremeyecek.
  if (sifreDegistir) return (
    <SifreBelirle
      userId={user.id} userName={userName}
      onTamam={() => setSifreDegistir(false)}
      onCikis={handleLogout}
    />
  );

  return (
    <div style={{
      minHeight: "100vh",
      background: "#f7f4ef",
      fontFamily: "'DM Sans', 'Helvetica Neue', Arial, sans-serif",
    }}>
      {/* Tercih sağlayıcı BARI DA kapsıyor: renk seçimi hem üst barda
          hem panelde aynı anda uygulanmalı, yoksa biri bir an eski
          renkte kalır. */}
      <TercihSaglayici userId={user.id} rol={role}>
        <TopBar role={role} userName={userName} userId={user.id} onLogout={handleLogout} />
        {/* iPhone'da ana ekrana ekleme yönlendirmesi: iOS, siteye 7 gün
            girilmezse servis çalışanını ve önbelleğini siliyor, yani
            "ağ koptuğunda uygulamayı önbellekten ver" düzeltmesi çoğu
            zaman devreye giremiyor. Ana ekrana eklenince o veri
            kalıcı oluyor. Yalnız iOS Safari'de ve zaten kurulu
            değilse çıkıyor. */}
        <AnaEkranaEkle />
        <TopicsProvider userId={user.id}>
          {/* Yedek yalnız panel parçası inerken görünüyor; üst bar
              zaten çizilmiş durumda, o yüzden tam ekran değil. */}
          <ParcaSinir>
            <Suspense fallback={<PanelYedegi />}>
              {role === "student" && <StudentDashboard userId={user.id} userName={userName} />}
              {/* Admin öğretmenin üst kümesi: aynı paneli görür */}
              {(role === "teacher" || role === "admin") && <TeacherDashboard userId={user.id} userName={userName} role={role} />}
              {role === "parent"  && <ParentDashboard  userId={user.id} userName={userName} />}

        {/* ── HESAP SİLME NEREDE ──────────────────────────────────
            Apple (5.1.1(v)) ve Google Play, hesap açılabilen her
            uygulamada silmenin de UYGULAMA İÇİNDEN yapılabilmesini
            zorunlu tutuyor — her rol için, yalnız öğrenci için değil.

            Öğrencide "Profilim" kutusunun, koçta "Profilim" sekmesinin
            içinde duruyor: hesapla ilgili işler orada aranıyor.
            Velinin profil ekranı yok, o yüzden onunki panelin altında.
            Burası silinirse veli hesabını silemez hâle gelir. */}
        {role === "parent" && (
          <div style={{ maxWidth: 640, margin: "0 auto", padding: "0 16px 48px" }}>
            <HesabiSil />
          </div>
        )}
            </Suspense>
          </ParcaSinir>
        </TopicsProvider>
      </TercihSaglayici>
    </div>
  );
}

// Oturum beklenirken ve tembel parçalar inerken aynı ekran.
function YuklemeEkrani() {
  return (
    <div style={{
      minHeight: "100vh", background: "#f7f4ef",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "'DM Sans', 'Helvetica Neue', Arial, sans-serif",
    }}>
      <div style={{ textAlign: "center" }}>
        {/* Yeşil zeminde "K" vardı: ne uygulamanın adıyla ne de
            simgesiyle tutuyordu. Gömülü SVG, çünkü bu ekran ağ
            beklerken çiziliyor — işaret için ikinci bir istek,
            işaretin tam da gerektiği anda gecikmesi demekti. */}
        <div style={{ width: 44, margin: "0 auto 14px" }}>
          <MkupIsareti boyut={44} />
        </div>
        <div style={{ fontSize: 14, color: "#aaa" }}>Yükleniyor...</div>
      </div>
    </div>
  );
}

function PanelYedegi() {
  return (
    <div style={{
      padding: "60px 20px", textAlign: "center",
      fontSize: 14, color: "#aaa",
      fontFamily: "'DM Sans', 'Helvetica Neue', Arial, sans-serif",
    }}>Yükleniyor...</div>
  );
}
