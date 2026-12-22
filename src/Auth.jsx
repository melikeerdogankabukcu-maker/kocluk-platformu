import { useState } from "react";
import { supabase } from "./supabase";
import { sinifinVarsayilanSinavi } from "./lib/ogrenciSinavi";
import { GIZLILIK_YOLU } from "./lib/gizlilik";
import MekappIsareti, { MekappYazisi } from "./components/MekappIsareti";
import { COLORS as PALET } from "./lib/theme";
import Tanitim from "./components/Tanitim";
import { tanitimGoruldu, tanitimiIsaretle } from "./lib/tanitim";

// Supabase hataları İngilizce ve teknik geliyor ("email rate limit exceeded").
// Kullanıcının ekranında ne yapması gerektiği yazsın diye çevriliyor.
//
// Önce error.code'a bakılıyor: metin Supabase sürümüyle değişebilir, kod
// değişmez. Kod tanınmazsa metne düşülüyor, o da tutmazsa ham mesaj
// gösteriliyor — bilinmeyen bir hatayı yutup "bir şeyler ters gitti"
// demek, sorunu bulmayı imkânsız kılardı.
const HATA_KODU = {
  over_email_send_rate_limit:
    "Çok fazla e-posta gönderildi. Lütfen bir saat sonra tekrar deneyin.",
  over_request_rate_limit:
    "Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar deneyin.",
  invalid_credentials: "E-posta veya şifre hatalı.",
  email_not_confirmed:
    "E-posta adresiniz henüz doğrulanmadı. Gelen kutunuzdaki bağlantıya tıklayın.",
  user_already_exists:
    "Bu e-posta ile zaten bir hesap var. Giriş yapmayı deneyin.",
  email_exists: "Bu e-posta ile zaten bir hesap var. Giriş yapmayı deneyin.",
  weak_password: "Şifre çok zayıf. En az 6 karakter kullanın.",
  validation_failed: "Bilgileri kontrol edin: e-posta veya şifre geçersiz.",
  signup_disabled: "Yeni kayıtlar şu anda kapalı.",
};

const HATA_METNI = [
  [/email rate limit exceeded/i,
    "Çok fazla e-posta gönderildi. Lütfen bir saat sonra tekrar deneyin."],
  // "...after 47 seconds" — kaç saniye kaldığı korunuyor, kullanıcı boşuna denemesin
  [/only request this after (\d+) seconds?/i,
    (m) => `Güvenlik gereği ${m[1]} saniye sonra tekrar deneyebilirsiniz.`],
  [/rate limit|too many requests/i,
    "Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar deneyin."],
  [/invalid login credentials/i, "E-posta veya şifre hatalı."],
  [/email not confirmed/i,
    "E-posta adresiniz henüz doğrulanmadı. Gelen kutunuzdaki bağlantıya tıklayın."],
  [/already registered|already exists/i,
    "Bu e-posta ile zaten bir hesap var. Giriş yapmayı deneyin."],
  [/password should be at least (\d+)/i,
    (m) => `Şifre en az ${m[1]} karakter olmalı.`],
  [/unable to validate email|invalid format/i, "E-posta adresi geçersiz."],
  [/requires a valid password|password.*required/i, "Şifre girin."],
];

function hataMesaji(error) {
  if (!error) return "";
  if (error.code && HATA_KODU[error.code]) return HATA_KODU[error.code];
  const metin = error.message ?? "";
  for (const [kalip, karsilik] of HATA_METNI) {
    const esles = metin.match(kalip);
    if (esles) return typeof karsilik === "function" ? karsilik(esles) : karsilik;
  }
  return metin;
}

// Doğrulama bağlantısından gelen hatayı adresin parça bölümünden
// okur ve adresi temizler. Hata yoksa boş metin döner.
function baglantiHatasi() {
  if (typeof window === "undefined") return "";
  const ham = window.location.hash?.slice(1) ?? "";
  if (!ham.includes("error")) return "";

  const p = new URLSearchParams(ham);
  const kod = p.get("error_code") ?? "";
  const aciklama = p.get("error_description") ?? "";

  // Adres temizleniyor: yenileyen kullanıcı aynı hatayı bir daha
  // görmesin. replaceState geçmişe kayıt eklemiyor.
  window.history.replaceState(null, "", window.location.pathname + window.location.search);

  // En sık ikisi Türkçeleştiriliyor; tanınmayan hata ham hâliyle
  // gösteriliyor — yutmak sebebi bulunamaz kılardı.
  if (kod === "otp_expired")
    return "Doğrulama bağlantısının süresi dolmuş. Tekrar kayıt olmayı deneyin ya da koçunuzla iletişime geçin.";
  if (kod === "access_denied")
    return "Doğrulama bağlantısı geçersiz. Bağlantı daha önce kullanılmış olabilir; doğrudan giriş yapmayı deneyin.";
  return aciklama.replace(/\+/g, " ") || "Doğrulama bağlantısı çalışmadı.";
}

export default function Auth({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  // Tanıtım yalnız İLK açılışta kendiliğinden geliyor. Sonraki her
  // girişte doğrudan form açılıyor; tanıtıma aşağıdaki "MEKAPP nedir?"
  // bağlantısından ulaşılıyor. Kapatma kararı ilk çizimde okunuyor
  // (useState'in tembel başlangıcı) — her yeniden çizimde localStorage
  // okumanın anlamı yok.
  const [tanitim, setTanitim] = useState(() => !tanitimGoruldu());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("student");
  // Veli kaydında çocuğun e-postası. Zorunlu DEĞİL: velinin e-postayı
  // bilmediği durumda kayıt tıkanmasın. Bağı zaten yönetici onay
  // ekranındaki seçimi kuruyor, bu alan orayı ön-dolduruyor.
  const [ogrenciEmail, setOgrenciEmail] = useState("");
  // KVKK açık rıza. Kayıt ekranında zorunlu: uygulama doğum tarihi,
  // okul, veli iletişim bilgisi ve profil fotoğrafı topluyor ve
  // kullanıcıların çoğu 18 yaş altı. Onay metadata ile gidiyor,
  // kaydı kayıt tetikleyicisi atıyor (kvkk_onay_migration.sql) —
  // burada tutulan değer yalnızca formu kilitliyor.
  const [kvkkOnay, setKvkkOnay] = useState(false);

  // ── SINIF VE HEDEF SINAV (kayıt anında) ─────────────────────
  // Düzey süzmesi bu iki alana dayanıyor. Koçlu öğrencide koç
  // girebiliyor; KOÇSUZ öğrencide girecek kimse yok ve profili boş
  // kaldığı için süzme kendini kapatıyor — altı müfredatın, on üç
  // programın hepsini görüyor. Bu yüzden sınıf burada ve zorunlu.
  const [sinif, setSinif] = useState("");
  // Boş = "sınıftan türet". Öğrenci açılır listeden değiştirirse
  // kendi seçimi yazılıyor ve sınıf değişse bile korunuyor; durum
  // olarak tutmak, etkide senkron setState'ten (cascading render)
  // kaçınmanın da yolu.
  const [hedefSinav, setHedefSinav] = useState("");
  const hedefSinavDegeri = hedefSinav || sinifinVarsayilanSinavi(sinif);
  // ── BAĞLANTI HATASI ADRESTE GELİYOR ───────────────────────
  // Süresi geçmiş ya da ikinci kez tıklanmış doğrulama bağlantısı
  // uygulamayı `#error=...&error_description=...` ile açıyor.
  // Okunmazsa kullanıcı sıradan giriş ekranı görüyor ve "tıkladım,
  // hiçbir şey olmadı" diyor.
  //
  // Mount'ta BİR KEZ okunuyor (useState'in tembel başlangıcı):
  // adres okumak yan etki değil, ama her çizimde yapmanın anlamı
  // da yok. Adres hemen temizleniyor ki yenilemede hata tekrar
  // çıkmasın.
  const [error, setError] = useState(() => baglantiHatasi());
  const [bilgi, setBilgi] = useState("");
  const [loading, setLoading] = useState(false);

  // ── RENKLER TEK YERDEN ────────────────────────────────────────
  // Burada rollerin hex'leri ELLE yazılıydı ve theme.js'tekilerin
  // kopyasıydı. Marka rengi ultramarine dönünce bu kopya yeşil kaldı:
  // giriş ekranının simgesi mavi, düğmesi yeşil çıktı. İkinci bir
  // liste tutmanın bedeli bu — artık paletin kendisinden okunuyor.
  const COLORS = Object.fromEntries(
    Object.entries(PALET).map(([rol, p]) => [rol, p.bg]));

  // Tanıtım kapandığında bir daha kendiliğinden açılmıyor; damga
  // ATILAMASA bile (gizli sekme) bu oturumda kapalı kalıyor, çünkü
  // kararı `tanitim` durumu taşıyor.
  const tanitimiKapat = () => {
    tanitimiIsaretle();
    setTanitim(false);
  };

  // Tanıtımdaki rol kutusu kayıt formunu O ROLLE açıyor: kullanıcı
  // kendini tarif eden kutuya bastıktan sonra aynı seçimi formda
  // ikinci kez yapmasın.
  const tanitimdanKaydol = (rol) => {
    setRole(rol);
    setIsLogin(false);
    tanitimiKapat();
  };

  const handleSubmit = async () => {
    // Sınıf ZORUNLU: atlanabilir olsaydı çoğu öğrenci geçerdi ve
    // koçsuz öğrenci için süzme yine ölü kalırdı. Veli ve öğretmen
    // kaydında sorulmuyor.
    if (!isLogin && role === "student" && !sinif) {
      setError("Devam etmek için sınıfınızı seçin.");
      return;
    }
    if (!isLogin && !kvkkOnay) {
      setError("Devam etmek için Gizlilik Politikası ve KVKK Aydınlatma Metni'ni onaylayın.");
      return;
    }
    setLoading(true);
    setError("");
    setBilgi("");

    if (isLogin) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(hataMesaji(error));
      else onLogin(data.user);
    } else {
      // Ad ve rol metadata olarak gidiyor; profil satırını auth.users
      // üzerindeki tetikleyici oluşturuyor (kayit_akisi_migration.sql).
      // Buradan users tablosuna insert YAPILMIYOR: e-posta onayı açıkken
      // signUp oturum döndürmediği için o insert anon olarak çalışır ve
      // RLS tarafından reddedilirdi.
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          // ── DOĞRULAMA BAĞLANTISI NEREYE DÜŞÜYOR ──────────────
          // Verilmezse Supabase projenin "Site URL"ine düşürüyor;
          // o değer yanlışsa (ör. localhost) kullanıcı tıkladığında
          // hiçbir yere varmıyor ve sebebini anlamıyor. Burada
          // AÇIKÇA yazılıyor.
          //
          // Adresin Supabase'deki izinli yönlendirme listesinde de
          // bulunması gerekiyor, yoksa bağlantı Site URL'ine
          // düşürülür (bkz. EPOSTA_ONAYI.md).
          //
          // Kök adres yeterli: supabase-js oturum belirtecini
          // adresteki parçadan kendisi alıyor (detectSessionInUrl
          // varsayılan olarak açık) ve kullanıcı giriş yapmış
          // hâlde paneline düşüyor.
          emailRedirectTo: window.location.origin,
          data: {
            full_name: fullName.trim(),
            role,
            // Tetikleyici yalnızca veli kaydında okuyor
            ogrenci_email: role === "parent" ? ogrenciEmail.trim() : "",
            // Tetikleyici bunları İZİNLİ LİSTEYE karşı doğruluyor
            // (kayitta_duzey_migration.sql): üst veri istemci
            // denetiminde ve buraya yazılan her şey doğru sanılamaz.
            sinif:       role === "student" ? sinif : "",
            hedef_sinav: role === "student" ? hedefSinavDegeri : "",
            // Tetikleyici bunu DOĞRULUYOR: 'true' değilse damga atılmıyor
            // ve kullanıcı ilk girişte onay kapısına düşüyor.
            kvkk_onay: kvkkOnay ? "true" : "false",
          },
        },
      });

      if (error) {
        setError(hataMesaji(error));
      } else if (!data.session) {
        // Onay bekleniyor — kullanıcı henüz giriş yapmış değil.
        setBilgi(
          `${email} adresine bir doğrulama bağlantısı gönderdik. ` +
          `Bağlantıya tıkladıktan sonra giriş yapabilirsiniz.` +
          (role === "teacher"
            ? " Öğretmen yetkisi için yöneticinin onayı gerekiyor."
            : "")
        );
        setIsLogin(true);
        setPassword("");
      } else {
        onLogin(data.user);
      }
    }
    setLoading(false);
  };

  if (tanitim) return (
    <Tanitim onKaydol={tanitimdanKaydol} onGiris={tanitimiKapat} />
  );

  return (
    <div style={{
      minHeight: "100vh", background: "#f7f4ef",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "'DM Sans', 'Helvetica Neue', Arial, sans-serif",
    }}>
      <div style={{
        background: "#fff", borderRadius: 20, padding: "36px 32px",
        width: "100%", maxWidth: 400, border: "1px solid #f0ede8",
        boxShadow: "0 4px 24px rgba(0,0,0,0.06)",
      }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 28 }}>
          {/* Giriş ekranında TAM simge: arkasında rol rengi yok,
              kullanıcı burada uygulamayı tanıyor. Telefonundaki
              simgenin aynısını görmesi gerekiyor. */}
          <MekappIsareti boyut={36} />
          <MekappYazisi boyut={18} renk="#111" acikZemin />
        </div>

        {/* Başlık */}
        <h2 style={{ fontSize: 22, fontWeight: 700, color: "#111", marginBottom: 6 }}>
          {isLogin ? "Giriş Yap" : "Hesap Oluştur"}
        </h2>
        <p style={{ fontSize: 13, color: "#888", marginBottom: 14 }}>
          {isLogin ? "Hesabına giriş yap" : "Yeni hesap oluştur"}
        </p>

        {/* Tanıtım bir kez görüldükten sonra kendiliğinden açılmıyor;
            tek kapısı burası. Kayıt olmaya karar vermeden önce "bu
            uygulama bana mı?" sorusunu soran kullanıcı, formu
            terk etmek zorunda kalmasın. */}
        <button
          onClick={() => setTanitim(true)}
          style={{
            background: "none", border: "none", padding: 0, marginBottom: 22,
            color: COLORS[role], fontSize: 12.5, fontWeight: 600,
            cursor: "pointer", textDecoration: "underline",
            fontFamily: "inherit",
          }}
        >
          MEKAPP nedir, kimler kullanır?
        </button>

        {/* Rol Seçimi */}
        {!isLogin && (
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: "#555", display: "block", marginBottom: 8 }}>
              Rol
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              {[
                { value: "student", label: "Öğrenci" },
                { value: "teacher", label: "Öğretmen" },
                { value: "parent", label: "Veli" },
              ].map(r => (
                <button key={r.value} onClick={() => setRole(r.value)} style={{
                  flex: 1, padding: "8px 0", borderRadius: 10, fontSize: 12, fontWeight: 600,
                  border: `2px solid ${role === r.value ? COLORS[r.value] : "#f0ede8"}`,
                  background: role === r.value ? COLORS[r.value] : "#fff",
                  color: role === r.value ? "#fff" : "#888", cursor: "pointer",
                }}>{r.label}</button>
              ))}
            </div>
            {/* Öğretmen seçimi SESSİZCE yok sayılıyordu: güvenlik gereği hesap
                öğrenci olarak açılıyor ve yönetici onayı gerekiyor. Seçenek
                duruyor ki talep kayda geçsin, ama ne olacağı artık yazıyor. */}
            {role === "teacher" && (
              <div style={{
                fontSize: 11, color: "#854F0B", background: "#FFF7E6",
                padding: "8px 11px", borderRadius: 9, marginTop: 8, lineHeight: 1.5,
              }}>
                Öğretmen hesapları <b>yönetici onayıyla</b> açılır. Onaylanana
                kadar giriş yapamazsınız; onaylandığınızda doğrudan öğretmen
                paneline düşersiniz.
              </div>
            )}

            {/* Sınıf ZORUNLU, hedef sınav sınıftan ön doldurulmuş.
                Düzey süzmesi (içerik ve hazır program) bu ikisine
                dayanıyor ve koçsuz öğrencide başka girecek kimse yok. */}
            {role === "student" && (
              <div style={{ marginTop: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#555", display: "block", marginBottom: 6 }}>
                  Sınıfınız <span style={{ color: "#A32D2D" }}>*</span>
                </label>
                <div style={{ display: "flex", gap: 8 }}>
                  <select
                    value={sinif}
                    onChange={e => { setSinif(e.target.value); setError(""); }}
                    style={{
                      flex: 1, minWidth: 0, padding: "10px 12px", borderRadius: 10, fontSize: 14,
                      border: "1.5px solid #f0ede8", outline: "none", boxSizing: "border-box",
                      background: "#fff", color: sinif ? "#222" : "#aaa", fontFamily: "inherit",
                    }}>
                    <option value="">Sınıf seçin...</option>
                    {["5", "6", "7", "8", "9", "10", "11", "12", "Mezun"].map(g => (
                      <option key={g} value={g}>{g === "Mezun" ? "Mezun" : `${g}. Sınıf`}</option>
                    ))}
                  </select>

                  <select
                    value={hedefSinavDegeri}
                    onChange={e => setHedefSinav(e.target.value)}
                    style={{
                      flex: 1, minWidth: 0, padding: "10px 12px", borderRadius: 10, fontSize: 14,
                      border: "1.5px solid #f0ede8", outline: "none", boxSizing: "border-box",
                      background: "#fff", color: hedefSinavDegeri ? "#222" : "#aaa", fontFamily: "inherit",
                    }}>
                    <option value="">Hedef sınav...</option>
                    {["TYT", "AYT", "YKS", "LGS", "7. Sınıf", "KPSS", "DGS"].map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div style={{ fontSize: 11, color: "#857F76", marginTop: 6, lineHeight: 1.5 }}>
                  Dersler, konular ve hazır programlar buna göre süzülüyor.
                  Sonradan profilinizden değiştirebilirsiniz.
                </div>
              </div>
            )}

            {/* Veli, çocuğunu kayıt anında bildiriyor. Yönetici onaylarken
                bu e-postanın hangi öğrenciye denk geldiğini AD olarak
                görüyor, böylece yanlış adres onaydan önce yakalanıyor. */}
            {role === "parent" && (
              <div style={{ marginTop: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: "#555", display: "block", marginBottom: 6 }}>
                  Çocuğunuzun e-posta adresi
                  <span style={{ color: "#aaa", fontWeight: 400 }}> (biliyorsanız)</span>
                </label>
                <input
                  type="email" value={ogrenciEmail}
                  onChange={e => setOgrenciEmail(e.target.value)}
                  placeholder="ogrenci@example.com"
                  style={{
                    width: "100%", padding: "10px 14px", borderRadius: 10, fontSize: 14,
                    border: "1.5px solid #f0ede8", outline: "none", boxSizing: "border-box",
                  }}
                />
                <div style={{
                  fontSize: 11, color: "#854F0B", background: "#FFF7E6",
                  padding: "8px 11px", borderRadius: 9, marginTop: 8, lineHeight: 1.5,
                }}>
                  Çocuğunuzun platformdaki hesabının e-postasını yazın. Yönetici
                  kaydınızı onayladığında hesabınız <b>doğrudan çocuğunuza bağlanır</b>.
                  Bilmiyorsanız boş bırakabilirsiniz — bağlantıyı yönetici kurar.
                </div>
              </div>
            )}
          </div>
        )}

        {/* Ad Soyad */}
        {!isLogin && (
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: "#555", display: "block", marginBottom: 6 }}>
              Ad Soyad
            </label>
            <input
              type="text" value={fullName} onChange={e => setFullName(e.target.value)}
              placeholder="Adınızı girin"
              style={{
                width: "100%", padding: "10px 14px", borderRadius: 10, fontSize: 14,
                border: "1.5px solid #f0ede8", outline: "none", boxSizing: "border-box",
              }}
            />
          </div>
        )}

        {/* Email */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "#555", display: "block", marginBottom: 6 }}>
            E-posta
          </label>
          <input
            type="email" value={email} onChange={e => setEmail(e.target.value)}
            placeholder="email@example.com"
            style={{
              width: "100%", padding: "10px 14px", borderRadius: 10, fontSize: 14,
              border: "1.5px solid #f0ede8", outline: "none", boxSizing: "border-box",
            }}
          />
        </div>

        {/* Şifre */}
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "#555", display: "block", marginBottom: 6 }}>
            Şifre
          </label>
          <input
            type="password" value={password} onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
            style={{
              width: "100%", padding: "10px 14px", borderRadius: 10, fontSize: 14,
              border: "1.5px solid #f0ede8", outline: "none", boxSizing: "border-box",
            }}
          />
        </div>

        {/* KVKK açık rıza — yalnızca kayıt akışında */}
        {!isLogin && (
          <label style={{
            display: "flex", alignItems: "flex-start", gap: 9,
            marginBottom: 18, cursor: "pointer",
          }}>
            <input
              type="checkbox"
              checked={kvkkOnay}
              onChange={e => setKvkkOnay(e.target.checked)}
              style={{ marginTop: 2, width: 16, height: 16, flexShrink: 0, cursor: "pointer" }}
            />
            <span style={{ fontSize: 12, color: "#666", lineHeight: 1.55 }}>
              <a
                href={GIZLILIK_YOLU} target="_blank" rel="noopener noreferrer"
                onClick={e => e.stopPropagation()}
                style={{ color: COLORS[role], fontWeight: 600, textDecoration: "underline" }}
              >
                Gizlilik Politikası ve KVKK Aydınlatma Metni
              </a>
              'ni okudum, kişisel verilerimin burada açıklandığı şekilde
              işlenmesini kabul ediyorum.
              <span style={{ display: "block", marginTop: 4, color: "#888" }}>
                18 yaşından küçükseniz bu onayı veliniz ile birlikte verin.
              </span>
            </span>
          </label>
        )}

        {/* Hata mesajı */}
        {error && (
          <div style={{
            background: "#FFF0F0", color: "#A32D2D", fontSize: 12,
            padding: "10px 14px", borderRadius: 10, marginBottom: 16,
          }}>{error}</div>
        )}

        {/* E-posta onayı bekleniyor */}
        {bilgi && (
          <div style={{
            background: PALET.student.light, color: PALET.student.text, fontSize: 12,
            padding: "10px 14px", borderRadius: 10, marginBottom: 16,
            lineHeight: 1.5,
          }}>{bilgi}</div>
        )}

        {/* Buton */}
        <button onClick={handleSubmit} disabled={loading} style={{
          width: "100%", padding: "12px 0", borderRadius: 12, fontSize: 14,
          fontWeight: 700, border: "none", cursor: "pointer",
          background: COLORS[role], color: "#fff",
          opacity: loading ? 0.7 : 1,
        }}>
          {loading ? "Yükleniyor..." : isLogin ? "Giriş Yap" : "Kayıt Ol"}
        </button>

        {/* Geçiş */}
        <p style={{ textAlign: "center", fontSize: 13, color: "#888", marginTop: 20 }}>
          {isLogin ? "Hesabın yok mu?" : "Zaten hesabın var mı?"}
          <button onClick={() => setIsLogin(!isLogin)} style={{
            background: "none", border: "none", color: COLORS[role],
            fontWeight: 600, cursor: "pointer", marginLeft: 6, fontSize: 13,
          }}>
            {isLogin ? "Kayıt Ol" : "Giriş Yap"}
          </button>
        </p>

        {/* Gizlilik metni GİRİŞ ekranında da erişilebilir olmalı:
            mağaza incelemesi metni uygulama içinden arıyor ve kayıtlı
            kullanıcı onay kutusunu bir daha görmüyor. */}
        <p style={{ textAlign: "center", marginTop: 14, marginBottom: 0 }}>
          <a
            href={GIZLILIK_YOLU} target="_blank" rel="noopener noreferrer"
            style={{ fontSize: 11.5, color: "#aaa", textDecoration: "underline" }}
          >
            Gizlilik Politikası ve KVKK Aydınlatma Metni
          </a>
        </p>
      </div>
    </div>
  );
}