import { testOzetMetni } from "../lib/testHelpers";
import GuvenliBaglanti from "./GuvenliBaglanti";
import VideoOynatici from "./VideoOynatici";

// Görev öğesi: durum + koç doğrulaması.
//
// ── ÖĞRENCİ İŞARETLEMİYOR ───────────────────────────────────────
// Görevi yalnızca koç kapatıyor. İşaretleme kutusu duruyor ama SALT
// OKUNUR: görevin durumunu göstermeye devam ediyor, tıklanmıyor.
// Kutucuk tıklanabilir kalsaydı öğrenci tıklar, veritabanı yazmayı
// reddeder ve nedenini anlamazdı — sessiz bir arıza olurdu.
//
// ── KANIT TESTTEN GELİYOR ───────────────────────────────────────
// Ödev dosyası yükleme akışı kaldırıldı. Öğrenci testi göreve bağlayıp
// görsellerini oraya yüklüyor; koç puanı ve görselleri görüp doğruluyor.
// ── VİDEO GÖREVİ BİR İSTİSNA ────────────────────────────────────
// Yukarıdaki "öğrenci işaretlemiyor" kuralı video görevinde geçerli
// değil, çünkü videonun KANITI YOK: teste bağlanamıyor, fotoğrafı
// olmuyor, gömülü oynatıcının ilerleme bildirimi de atlanabiliyor.
// Geriye iki seçenek kalıyordu — öğrenci işaretlesin ya da koç yüzlerce
// videoyu izleyip izlemediğini bilmeden kapatsın.
//
// İstisnanın sınırı veritabanında zorlanıyor (kocsuz_ogrenci_migration.sql,
// 5. bölüm): öğrenci yalnız kendi VİDEO görevini, yalnız
// "yapılmadı → yapıldı" yönünde kapatabiliyor; başlığa, tarihe, koç
// onayına dokunamıyor.
//
// ── KOÇU OLMAYAN ÖĞRENCİ ────────────────────────────────────────
// Yukarıdaki kuralların hepsi "öbür uçta bir koç var" varsayımına
// dayanıyor. Kendi kendine çalışan öğrencide o uç boş: bekleyecek bir
// inceleme, iade edecek bir kişi yok. O yüzden `onIsaretle` verildiğinde
// kutucuk GERÇEKTEN tıklanabilir oluyor ve koçu anlatan metinler
// yazılmıyor.
//
// Damga iki kaynaktan geliyor ve AYRI yazılıyor (tasks.onay_kaynagi):
//   koc    → "Koç doğruladı"    — bir insan bakmış
//   sistem → "Sistem doğruladı" — nesnel bir kayıt var (video işareti,
//                                 bağlı test)
// Damga yoksa ve iş kapanmışsa "Kendim işaretledim" yazıyor. Üçü aynı
// şey değil; aynı yazılsa ekran doğrulanmamış bir işi doğrulanmış
// gösterirdi.
export default function TaskItem({ done, label, sub, color,
  ogretmenOnayi = null, onayNotu = null, onayKaynagi = null, testler = [],
  video = null, onIzledim = null, onIsaretle = null }) {
  const sistem = onayKaynagi === "sistem";
  // Kutucuk yalnız tıklanabildiğinde düğme: salt okunur kutucuğun
  // tıklanabilir görünmesi, tıklayıp hiçbir şey olmaması demekti.
  const tiklanir = Boolean(onIsaretle);
  return (
    <div style={{
      display: "flex", alignItems: "flex-start", gap: 12,
      padding: "10px 0", borderBottom: "1px solid #f5f2ee",
    }}>
      {/* Durum göstergesi. Koçlu öğrencide salt okunur; koçsuz
          öğrencide işaretleme düğmesi. */}
      <button type="button" onClick={tiklanir ? onIsaretle : undefined}
        disabled={!tiklanir}
        aria-label={done ? "Yapıldı" : "Yapılmadı"}
        title={tiklanir
          ? (done ? "Yapılmadı olarak işaretle" : "Yaptım olarak işaretle")
          : (done ? "Tamamlandı olarak işaretlendi" : "Henüz tamamlanmadı")}
        style={{
          width: 20, height: 20, borderRadius: 6, flexShrink: 0, marginTop: 1, padding: 0,
          border: done ? "none" : `2px solid ${color}55`,
          background: done ? color : "transparent",
          display: "flex", alignItems: "center", justifyContent: "center",
          cursor: tiklanir ? "pointer" : "default",
          font: "inherit",
        }}>
        {done && <span style={{ color: "#fff", fontSize: 11, fontWeight: 700 }}>✓</span>}
      </button>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 13, fontWeight: 500,
          color: done ? "#bbb" : "#222",
          textDecoration: done ? "line-through" : "none",
        }}>{label}</div>
        {sub && <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>{sub}</div>}

        {/* ── VİDEO ──────────────────────────────────────────────
            Oynatıcı yalnız bu satır çizildiğinde yükleniyor; öğrenci
            listeyi açar açmaz on video için iframe kurmak sayfayı
            ağırlaştırır ve hiç izlenmeyen videolar için üçüncü tarafa
            istek gönderirdi. (VideoOynatici'nin kendi notu da bu.) */}
        {video && (
          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
            <VideoOynatici adres={`https://www.youtube.com/watch?v=${video}`}
              color={{ bg: color, mid: color }} />
            {!done && onIzledim && (
              <button onClick={onIzledim} style={{
                alignSelf: "flex-start", padding: "7px 14px", borderRadius: 99,
                border: "none", background: color, color: "#fff",
                fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
              }}>İzledim ✓</button>
            )}
          </div>
        )}

        <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
          {/* Kararın kendisi ve KİMİN verdiği */}
          {ogretmenOnayi && (
            <span style={{
              fontSize: 11, padding: "2px 9px", borderRadius: 99, fontWeight: 600,
              background: ogretmenOnayi === "onaylandi" ? "#E8F9F0" : "#FFF0F0",
              color:      ogretmenOnayi === "onaylandi" ? "#1A6B3C" : "#A32D2D",
            }}>{ogretmenOnayi === "onaylandi"
                  ? (sistem ? "Sistem doğruladı ✓" : "Koç doğruladı ✓")
                  : "İade edildi ↩"}</span>
          )}

          {/* Damgasız kapanmış iş. "Doğrulandı" DEMİYOR: arkasında
              öğrencinin sözünden başka bir kayıt yok. */}
          {!ogretmenOnayi && done && tiklanir && (
            <span style={{
              fontSize: 11, padding: "2px 9px", borderRadius: 99, fontWeight: 600,
              background: "#F4F2EF", color: "#777",
            }}>Kendim işaretledim</span>
          )}

          {/* Bu göreve bağlanmış testler — kanıt buradan veriliyor.
              Test onaylandıktan sonra "Test Çözdüm" listesinden kalkıyor,
              o yüzden görevin altında görünmesi önemli: öğrencinin
              gönderdiği şeye ulaşabildiği tek yer burası. */}
          {testler.map(t => (
            <span key={t.id} style={{
              display: "inline-flex", alignItems: "center", gap: 4,
              flexWrap: "wrap", maxWidth: "100%", boxSizing: "border-box",
              fontSize: 11, padding: "2px 9px", borderRadius: 99,
              background: "#F8F3FC", color: "#7a5c92", fontWeight: 600,
            }}>
              🧪 {testOzetMetni(t)}
              {(t.dosyalar ?? []).map((d, i, hepsi) => (
                <GuvenliBaglanti key={d.url} url={d.url} baslik={d.ad}
                  style={{ color: "#7a5c92", textDecoration: "none" }}
                >📎{hepsi.length > 1 ? i + 1 : ""}</GuvenliBaglanti>
              ))}
            </span>
          ))}

          {/* Koç henüz bakmadıysa ne yapılacağını söyle. Video
              görevinde geçerli değil: orada kanıt teste bağlanmıyor,
              öğrenci aşağıdaki düğmeyle işaretliyor. */}
          {!video && !tiklanir && !ogretmenOnayi && testler.length === 0 && !done && (
            <span style={{ fontSize: 10.5, color: "#aaa" }}>
              Yaptığında “Test Çözdüm”den bu görevi seçerek gönder
            </span>
          )}
          {/* "Koç incelemesi bekliyor" yalnız bekleyecek bir koç varken:
              koçsuz öğrenciye yazılsaydı gelmeyecek bir şeyi beklerdi. */}
          {!tiklanir && !ogretmenOnayi && testler.length > 0 && (
            <span style={{
              fontSize: 11, padding: "2px 9px", borderRadius: 99,
              background: "#FFF7E6", color: "#854F0B", fontWeight: 600,
            }}>Koç incelemesi bekliyor</span>
          )}
        </div>

        {onayNotu && (
          <div style={{ fontSize: 11, color: "#A32D2D", marginTop: 4, fontStyle: "italic" }}>
            Koç: "{onayNotu}"
          </div>
        )}
      </div>
    </div>
  );
}
