import { useState } from "react";
import { useLessons } from "../hooks/useLessons";
import { fmtTime, lessonStatusStyle, lessonTypeLabel, toDateStr,
  saatEkle, VARSAYILAN_DERS_DK } from "../lib/lessonHelpers";
import { testOzetMetni } from "../lib/testHelpers";
import Card from "./Card";
import { SIMGE } from "../lib/tasarim";
import SectionTitle from "./SectionTitle";
import CalendarMonth from "./CalendarMonth";
import Modal from "./Modal";
import GuvenliBaglanti from "./GuvenliBaglanti";

// Ortak ders planlama bloğu (öğretmen + öğrenci).
// props:
//  - userId, role: 'teacher' | 'student'
//  - counterparts: karşı taraf listesi [{ id, full_name }]
//      (öğretmen için öğrenciler, öğrenci için öğretmenler)
//  - color: tema renk objesi (c)
// renderTaskDisari: seçili günün görev satırını çağıran belirlesin. Öğrenci
//   panelinde görevler ayrı bir karttan değil buradan yönetiliyor, o yüzden
//   işaretleme kutusu ve ödev yükleme içeren satır dışarıdan geliyor.
// takvimAlti: takvimin ALTINDA duracak içerik (tarihsiz ve tamamlanan görevler).
export default function LessonPlanner({ userId, role, counterparts, color: c,
  tasks = [], tests = [], programItems = [], onProgramCevir, programOzet,
  renderTask: renderTaskDisari, takvimAlti }) {
  const { lessons, createLesson, respondLesson, updateLesson, cancelLesson, katilimIsaretle, katilimOzeti, confirmPaid } = useLessons(userId);

  // Katılım rozeti — işaretlenmiş derslerde herkes görür (veli dahil)
  const KATILIM = {
    geldi:     { label: "Geldi ✓",    bg: "#E8F9F0", color: "#1A6B3C" },
    gec_geldi: { label: "Geç geldi",  bg: "#FFF7E6", color: "#854F0B" },
    gelmedi:   { label: "Gelmedi",    bg: "#FFF0F0", color: "#A32D2D" },
  };

  // Ödeme durumu rozeti
  const paymentBadge = (ps) => {
    switch (ps) {
      case "odendi":     return { label: "Ödendi ✓",        bg: "#E8F9F0", color: "#1A6B3C" };
      case "bildirildi": return { label: "Ödeme bildirildi", bg: "#FFF7E6", color: "#854F0B" };
      default:           return { label: "Ödenmedi",         bg: "#FFF0F0", color: "#A32D2D" };
    }
  };

  const [showForm, setShowForm] = useState(false);
  const [saving,   setSaving]   = useState(false);

  // ── VARSAYILAN 1 SAAT ───────────────────────────────────────────
  // Başlangıç saati girilince bitiş kendiliğinden bir saat sonrası
  // olarak DOLUYOR. Dersler neredeyse hep bir saat; her seferinde iki
  // alan doldurmak gereksiz, boş bırakılınca da ders süresiz kalıyordu
  // (takvimde yalnızca başlangıç görünüyor, katılım ve ücret için
  // "ne kadar sürdü" hiçbir yerde yazmıyordu).
  //
  // ÖNERİ, DAYATMA DEĞİL: öğretmen bitişi elle değiştirdiği anda bu
  // bayrak düşüyor ve başlangıç sonradan oynasa bile yazdığı saate
  // dokunulmuyor. Aksi hâlde "1.5 saat" diye ayarladığı ders, saati
  // kaydırınca sessizce 1 saate dönerdi.
  const [otoBitis,    setOtoBitis]    = useState(true);
  const [otoBitisDuz, setOtoBitisDuz] = useState(true);   // düzenleme formu için ayrı
  // Düzenlenen ders: { id, lesson_date, start_time, end_time, location, meeting_link }
  const [duzenlenen,   setDuzenlenen]   = useState(null);
  const [kaydediliyor, setKaydediliyor] = useState(false);

  const duzenlemeyeBasla = (l) => {
    // Bitişi zaten yazılmış bir dersi düzenlerken otomatik öneri
    // KAPALI başlıyor: kayıtlı süre kullanıcının kararı, saati
    // kaydırınca onu 1 saate çekmek olmaz.
    setOtoBitisDuz(!l.end_time);
    setDuzenlenen({
      id:           l.id,
      lesson_date:  l.lesson_date  ?? "",
      // time alanları "14:30:00" gelebiliyor; input[type=time] "14:30" bekliyor,
      // saniyeli değer verilirse alan BOŞ açılır ve öğretmen saati silinmiş sanır
      start_time:   (l.start_time ?? "").slice(0, 5),
      end_time:     (l.end_time   ?? "").slice(0, 5),
      location:     l.location     ?? "",
      meeting_link: l.meeting_link ?? "",
    });
  };

  // Başlangıç değişince bitişi öner (yalnızca otomatik bayrak açıkken)
  const baslangicDegisti = (deger, duzenlemede = false) => {
    const oto = duzenlemede ? otoBitisDuz : otoBitis;
    const yeniBitis = oto && deger ? saatEkle(deger, VARSAYILAN_DERS_DK) : null;
    if (duzenlemede) {
      setDuzenlenen(d => ({ ...d, start_time: deger, end_time: yeniBitis ?? d.end_time }));
    } else {
      setForm(f => ({ ...f, start_time: deger, end_time: yeniBitis ?? f.end_time }));
    }
  };

  const kaydetDuzenleme = async () => {
    if (!duzenlenen?.lesson_date || !duzenlenen.start_time) return;
    const ders = lessons.find(l => l.id === duzenlenen.id);
    if (!ders) { setDuzenlenen(null); return; }
    setKaydediliyor(true);
    const cevrimici = ders.lesson_type === "online";
    const { hata } = await updateLesson(ders, {
      lesson_date:  duzenlenen.lesson_date,
      start_time:   duzenlenen.start_time,
      end_time:     duzenlenen.end_time || null,
      location:     cevrimici ? null : (duzenlenen.location     || null),
      meeting_link: cevrimici ? (duzenlenen.meeting_link || null) : null,
    });
    setKaydediliyor(false);
    if (hata) return;
    setDuzenlenen(null);
  };
  const [form, setForm] = useState({
    counterpart_id: "", lesson_type: "yuzyuze",
    location: "", meeting_link: "",
    lesson_date: "", start_time: "", end_time: "",
    title: "", note: "",
  });

  const counterpartLabel = role === "teacher" ? "Öğrenci" : "Öğretmen";
  const isOnline = form.lesson_type === "online";
  const todayStr = toDateStr(new Date());

  const inputStyle = { padding: "9px 12px", borderRadius: 10, border: "1.5px solid #f0ede8", fontSize: 13, boxSizing: "border-box" };

  const handleCreate = async () => {
    if (!form.counterpart_id || !form.lesson_date || !form.start_time) return;
    setSaving(true);
    const payload = {
      teacher_id: role === "teacher" ? userId : form.counterpart_id,
      student_id: role === "student" ? userId : form.counterpart_id,
      lesson_type:  form.lesson_type,
      location:     isOnline ? null : (form.location || null),
      meeting_link: isOnline ? (form.meeting_link || null) : null,
      lesson_date:  form.lesson_date,
      start_time:   form.start_time,
      end_time:     form.end_time || null,
      title:        form.title || null,
      note:         form.note || null,
    };
    const { error } = await createLesson(payload);
    setSaving(false);
    if (error) { alert("Ders oluşturulamadı: " + error.message); return; }
    setForm({ counterpart_id: "", lesson_type: "yuzyuze", location: "", meeting_link: "",
      lesson_date: "", start_time: "", end_time: "", title: "", note: "" });
    setOtoBitis(true);           // sonraki ders yine 1 saat önerisiyle açılsın
    setShowForm(false);
  };

  // Karşı tarafın oluşturduğu, benim onayımı bekleyen teklifler
  const pendingForMe = lessons.filter(l => l.status === "beklemede" && l.created_by !== userId);

  // Öğretmen için: velinin ödeme bildirdiği, onay bekleyen dersler
  const paymentToConfirm = lessons.filter(l => l.completed && l.payment_status === "bildirildi");

  // Bir dersin karşı taraf adını verir
  const otherName = (l) => role === "teacher" ? (l.student?.full_name ?? "—") : (l.teacher?.full_name ?? "—");

  // Takvimde bir görevin (yapılacak) gösterimi
  const renderTask = (t) => (
    <div key={"task-" + t.id} style={{ padding: "10px 12px", borderRadius: 10, background: "#F3F7FF", border: "1px solid #DCE7FB" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{
            fontSize: 13, fontWeight: 600,
            color: t.is_done ? "#9aa" : "#222",
            textDecoration: t.is_done ? "line-through" : "none",
          }}>📌 {t.title}</div>
          {/* Saat varsa ders adının yanında — takvimde gün zaten belli,
              eksik olan tek şey gün içindeki saatti. */}
          {(t.subject || t.due_time) && (
            <div style={{ fontSize: 11, color: "#8896b5", marginTop: 1 }}>
              {[t.due_time ? `🕘 ${fmtTime(t.due_time)}` : null, t.subject].filter(Boolean).join(" · ")}
            </div>
          )}
        </div>
        <span style={{
          fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 99, flexShrink: 0,
          background: t.is_done ? "#E8F9F0" : "#EAF1FE",
          color:      t.is_done ? "#1A6B3C" : "#3763C4",
        }}>{t.is_done ? "Yapıldı ✓" : "Yapılacak"}</span>
      </div>
    </div>
  );

  // Takvimde çözülen bir testin gösterimi
  const renderTest = (t) => (
    <div key={"test-" + t.id} style={{ padding: "10px 12px", borderRadius: 10, background: "#F8F3FC", border: "1px solid #EAD9F5" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#222" }}>
            🧪 {t.subject}{t.topic ? ` · ${t.topic}` : ""}
          </div>
          <div style={{ fontSize: 11, color: "#9b7fb0", marginTop: 1 }}>
            {testOzetMetni(t)}
          </div>
        </div>
        {t.file_url && (
          <GuvenliBaglanti url={t.file_url} style={{
            fontSize: 11, padding: "3px 10px", borderRadius: 99, flexShrink: 0,
            background: "#fff", color: "#7B4FA0", textDecoration: "none", border: "1px solid #EAD9F5",
          }}>📎 Görüntüle</GuvenliBaglanti>
        )}
      </div>
    </div>
  );

  // Takvimde bir çalışma programı adımı — tıklayınca tamamlandı olarak işaretlenir
  const renderProgram = (o) => (
    <div key={o.id} onClick={() => onProgramCevir?.(o.atamaId, o.anahtar)}
      style={{
        display: "flex", alignItems: "flex-start", gap: 9,
        padding: "10px 12px", borderRadius: 10,
        background: o.tamamlandi ? "#F4FBF7" : "#FFFAF0",
        border: `1px solid ${o.tamamlandi ? "#D5EBDE" : "#F0E2C4"}`,
        cursor: onProgramCevir ? "pointer" : "default",
      }}>
      <div style={{
        width: 17, height: 17, borderRadius: 5, flexShrink: 0, marginTop: 1,
        border: o.tamamlandi ? "none" : "2px solid #E0A526",
        background: o.tamamlandi ? "#1A6B3C" : "transparent",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        {o.tamamlandi && <span style={{ color: "#fff", fontSize: 10, fontWeight: 700 }}>✓</span>}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 12.5, fontWeight: 600,
          color: o.tamamlandi ? "#9bb0a5" : "#222",
          textDecoration: o.tamamlandi ? "line-through" : "none",
        }}>
          {/* Başlık önce `baslik`ten: `konu` alanı yalnız MÜFREDAT
              kazanımının adını taşıyor ve her satırda dolu değil.
              Soru çözümü günleri ile "genel tekrar" adımlarının
              müfredatta karşılığı yok; `konu` okunsaydı onlarda
              "FİZİK — " diye yarım bir satır çıkardı. Aynı sıra
              HaftalikProgram'da da kullanılıyor. */}
          <span style={{ marginRight: 4 }}>{o.oncelik}</span>
          {o.ders} — {o.baslik?.trim() || o.konu}
        </div>
        <div style={{ fontSize: 10.5, color: "#a08c6a", marginTop: 1 }}>
          {/* Süre boş olabiliyor: hazır tek derslik programlar konu
              başına saat vermiyor (kaynak dosyada yok, uydurulmadı).
              Şablon sabit "· " yazıyordu ve o satırlarda askıda bir
              ayraç kalıyordu. */}
          {[`${o.hafta}. hafta`, o.sure, o.aciklama].filter(x => x && String(x).trim()).join(" · ")}
        </div>
      </div>
    </div>
  );

  // Takvimde bir dersin gösterimi
  const renderLesson = (l) => {
    const st = lessonStatusStyle(l.status);
    const mine = l.created_by === userId;
    return (
      <div key={l.id} style={{ padding: "10px 12px", borderRadius: 10, background: "#fafaf8", border: "1px solid #f0ede8" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#222" }}>
              {fmtTime(l.start_time)}{l.end_time ? `–${fmtTime(l.end_time)}` : ""} · {otherName(l)}
            </div>
            <div style={{ fontSize: 11, color: "#888", marginTop: 2 }}>
              {lessonTypeLabel(l.lesson_type)}
              {l.lesson_type === "yuzyuze" && l.location ? ` · 📍 ${l.location}` : ""}
              {l.title ? ` · ${l.title}` : ""}
            </div>
            {l.lesson_type === "online" && l.meeting_link && l.status === "onaylandi" && (
              <a href={l.meeting_link} target="_blank" rel="noreferrer" style={{
                display: "inline-block", marginTop: 6, fontSize: 11, fontWeight: 600,
                padding: "3px 10px", borderRadius: 99, background: c.light, color: c.text, textDecoration: "none",
              }}>🎥 Derse Katıl</a>
            )}
          </div>
          <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 99, background: st.bg, color: st.color, flexShrink: 0 }}>
            {st.label}
          </span>
        </div>
        {/* Onay YALNIZCA KOÇTA. Öğrenci ders onaylamıyor; kendi talebi
            koçun onayını bekliyor (aşağıdaki satır). */}
        {l.status === "beklemede" && role === "student" && (
          <div style={{ fontSize: 10.5, color: "#854F0B", marginTop: 8 }}>
            {mine ? "Talebin koçun onayını bekliyor" : "Koç onayı bekleniyor"}
          </div>
        )}
        {l.status === "beklemede" && role === "teacher" && !mine && (
          <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
            <button onClick={() => respondLesson(l, true)} style={{
              fontSize: 11, padding: "4px 12px", borderRadius: 99, border: "none",
              background: "#E8F9F0", color: "#1A6B3C", cursor: "pointer", fontWeight: 600,
            }}>✓ Onayla</button>
            <button onClick={() => respondLesson(l, false)} style={{
              fontSize: 11, padding: "4px 12px", borderRadius: 99, border: "none",
              background: "#FFF0F0", color: "#A32D2D", cursor: "pointer", fontWeight: 600,
            }}>✕ Reddet</button>
          </div>
        )}
        {/* Öğretmen: onaylı & kapanmamış derste katılım işaretler — sadece günü gelince.
            Katılım işaretlemek dersi de kapatıyor, ayrı "yapıldı" düğmesi kalktı. */}
        {role === "teacher" && l.status === "onaylandi" && !l.completed && (
          l.lesson_date <= todayStr ? (
            <div style={{ display: "flex", gap: 5, marginTop: 8, flexWrap: "wrap" }}>
              {Object.entries(KATILIM).map(([durum, v]) => (
                <button key={durum} onClick={() => katilimIsaretle(l.id, durum)} style={{
                  fontSize: 11, padding: "4px 11px", borderRadius: 99, border: "none",
                  background: v.bg, color: v.color, cursor: "pointer", fontWeight: 600,
                }}>{v.label}</button>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 10, color: "#bbb", marginTop: 8 }}>
              Ders günü gelince katılım işaretlenebilir
            </div>
          )
        )}
        {/* Tamamlanan ders → yapıldı + (öğrenciye gösterilmeyen) ödeme rozeti.
            ÖDEME ÖĞRENCİYE GÖSTERİLMİYOR: ücret velinin ve koçun arasındaki
            bir konu. "Ödenmedi" rozetini dersinin altında gören öğrenci,
            kendi çalışmasıyla ilgisi olmayan bir borç bilgisiyle karşılaşmış
            oluyordu. Veli kendi panelindeki Ödeme Durumu kartından takip
            ediyor, koç da burayı görmeye devam ediyor. */}
        {l.completed && (() => {
          const pb = paymentBadge(l.payment_status);
          const odemeGorunur = role !== "student";
          const odendi = l.payment_status === "odendi";
          return (
            <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
              {l.katilim && KATILIM[l.katilim] && (
                <span style={{
                  fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 99,
                  background: KATILIM[l.katilim].bg, color: KATILIM[l.katilim].color,
                }}>{KATILIM[l.katilim].label}</span>
              )}
              <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: c.light, color: c.text }}>Yapıldı ✓</span>
              {odemeGorunur && (
                <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 99, background: pb.bg, color: pb.color }}>{pb.label}</span>
              )}
              {/* Koç ödemeyi kendisi kaydedebiliyor: veli "ödedim" demeyi
                  unutsa da (ya da elden / havaleyle ödense de) ödeme
                  bilgisini oluşturacak bir yol olmalı. */}
              {role === "teacher" && (
                <button onClick={() => confirmPaid(l.id, !odendi)} style={{
                  fontSize: 10, padding: "3px 10px", borderRadius: 99, cursor: "pointer",
                  border: `1px solid ${odendi ? "#f0ede8" : "#CDEBDA"}`,
                  background: odendi ? "#fff" : "#E8F9F0",
                  color:      odendi ? "#999"  : "#1A6B3C",
                  fontWeight: 600,
                }}>{odendi ? "Ödemeyi geri al" : "₺ Ödendi işaretle"}</button>
              )}
            </div>
          );
        })()}
        {/* Düzenleme formu — tarih, saat, yer değiştirilebiliyor */}
        {duzenlenen?.id === l.id && (
          <div style={{
            marginTop: 8, padding: "9px 10px", borderRadius: 9,
            background: "#fff", border: "1.5px solid #f0ede8",
            display: "flex", flexDirection: "column", gap: 6,
          }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <input type="date" value={duzenlenen.lesson_date}
                onChange={e => setDuzenlenen(d => ({ ...d, lesson_date: e.target.value }))}
                style={{ ...inputStyle, fontSize: 12, padding: "7px 9px", flex: "1 1 130px" }} />
              <input type="time" value={duzenlenen.start_time}
                onChange={e => baslangicDegisti(e.target.value, true)}
                style={{ ...inputStyle, fontSize: 12, padding: "7px 9px", flex: "1 1 90px" }} />
              <input type="time" value={duzenlenen.end_time}
                onChange={e => { setOtoBitisDuz(false); setDuzenlenen(d => ({ ...d, end_time: e.target.value })); }}
                style={{ ...inputStyle, fontSize: 12, padding: "7px 9px", flex: "1 1 90px" }} />
            </div>
            {l.lesson_type === "online" ? (
              <input value={duzenlenen.meeting_link} placeholder="Görüşme bağlantısı"
                onChange={e => setDuzenlenen(d => ({ ...d, meeting_link: e.target.value }))}
                style={{ ...inputStyle, fontSize: 12, padding: "7px 9px" }} />
            ) : (
              <input value={duzenlenen.location} placeholder="Yer / adres"
                onChange={e => setDuzenlenen(d => ({ ...d, location: e.target.value }))}
                style={{ ...inputStyle, fontSize: 12, padding: "7px 9px" }} />
            )}
            <div style={{ fontSize: 10, color: "#854F0B", background: "#FFF7E6",
              padding: "6px 9px", borderRadius: 8, lineHeight: 1.45 }}>
              Değişiklikten sonra ders <b>yeniden onay bekleyecek</b>.{" "}
              {otherName(l)} yeni zamanı onaylayana kadar kesinleşmiş sayılmaz.
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button onClick={kaydetDuzenleme} disabled={kaydediliyor || !duzenlenen.lesson_date || !duzenlenen.start_time}
                style={{
                  flex: 1, fontSize: 11.5, padding: "7px 0", borderRadius: 9, border: "none",
                  background: (duzenlenen.lesson_date && duzenlenen.start_time) ? c.bg : "#ddd",
                  color: "#fff", fontWeight: 700, cursor: "pointer",
                }}>{kaydediliyor ? "Kaydediliyor..." : "Kaydet"}</button>
              <button onClick={() => setDuzenlenen(null)} style={{
                fontSize: 11.5, padding: "7px 14px", borderRadius: 9,
                border: "1.5px solid #f0ede8", background: "#fff", color: "#888", cursor: "pointer",
              }}>Vazgeç</button>
            </div>
          </div>
        )}

        {/* Düzenle / İptal — yapılmamış onaylı ders veya bekleyen teklif.
            Tamamlanmış ya da iptal edilmiş ders değiştirilemiyor. */}
        {((l.status === "onaylandi" && !l.completed) || l.status === "beklemede") && (
          <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
            {duzenlenen?.id !== l.id && (
              <button onClick={() => duzenlemeyeBasla(l)} style={{
                fontSize: 10, padding: "3px 10px", borderRadius: 99,
                border: "1px solid #f0ede8", background: "#fff", color: "#777", cursor: "pointer",
              }}>✎ Düzenle</button>
            )}
            {((l.status === "onaylandi" && !l.completed) || (l.status === "beklemede" && mine)) && (
              <button onClick={() => cancelLesson(l.id)} style={{
                fontSize: 10, padding: "3px 10px", borderRadius: 99,
                border: "1px solid #f0ede8", background: "#fff", color: "#999", cursor: "pointer",
              }}>İptal et</button>
            )}
          </div>
        )}
      </div>
    );
  };

  // ── DERS PLANLAMA FORMU ─────────────────────────────────────────
  // Sayfada ayrı bir "Ders Planla" kartı olarak duruyordu; panelin en
  // üstünde yer kaplıyor, çoğu gün kullanılmıyordu. Görev atamada
  // yapılanın aynısı: takvimin üstünde küçük bir düğme, form açılır
  // pencerede.
  const formIcerigi = (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <select value={form.counterpart_id}
              onChange={e => setForm(f => ({ ...f, counterpart_id: e.target.value }))}
              style={{ ...inputStyle, color: form.counterpart_id ? "#222" : "#aaa" }}>
              <option value="">{counterpartLabel} seç...</option>
              {counterparts.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </select>

            {/* Ders türü */}
            <div style={{ display: "flex", gap: 8 }}>
              {[["yuzyuze", "Yüz yüze"], ["online", "Online"]].map(([val, label]) => (
                <button key={val} onClick={() => setForm(f => ({ ...f, lesson_type: val }))} style={{
                  flex: 1, padding: "8px 0", borderRadius: 10, fontSize: 12, fontWeight: 600,
                  border: `2px solid ${form.lesson_type === val ? c.bg : "#f0ede8"}`,
                  background: form.lesson_type === val ? c.bg : "#fff",
                  color: form.lesson_type === val ? "#fff" : "#888", cursor: "pointer",
                }}>{label}</button>
              ))}
            </div>

            {/* Yer / link */}
            {isOnline ? (
              <input placeholder="Toplantı linki (Google Meet / Zoom)" value={form.meeting_link}
                onChange={e => setForm(f => ({ ...f, meeting_link: e.target.value }))}
                style={{ ...inputStyle, width: "100%" }} />
            ) : (
              <input placeholder="Yer (ör. Merkez şube, 2. kat)" value={form.location}
                onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                style={{ ...inputStyle, width: "100%" }} />
            )}

            {/* Tarih + saatler */}
            <input type="date" value={form.lesson_date}
              onChange={e => setForm(f => ({ ...f, lesson_date: e.target.value }))}
              style={{ ...inputStyle, width: "100%" }} />
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, color: "#888", marginBottom: 4 }}>Başlangıç</div>
                <input type="time" value={form.start_time}
                  onChange={e => baslangicDegisti(e.target.value)}
                  style={{ ...inputStyle, width: "100%" }} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, color: "#888", marginBottom: 4 }}>
                  Bitiş {otoBitis && <span style={{ color: c.mid, fontWeight: 600 }}>· 1 saat önerildi</span>}
                </div>
                <input type="time" value={form.end_time}
                  onChange={e => { setOtoBitis(false); setForm(f => ({ ...f, end_time: e.target.value })); }}
                  style={{ ...inputStyle, width: "100%" }} />
              </div>
            </div>

            <input placeholder="Ders konusu (opsiyonel)" value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              style={{ ...inputStyle, width: "100%" }} />
            <input placeholder="Not (opsiyonel)" value={form.note}
              onChange={e => setForm(f => ({ ...f, note: e.target.value }))}
              style={{ ...inputStyle, width: "100%" }} />

            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={handleCreate} disabled={saving} style={{
                flex: 1, padding: "11px 0", borderRadius: 12, border: "none",
                background: c.bg, color: "#fff", fontSize: 13, fontWeight: 700,
                cursor: "pointer", opacity: saving ? 0.7 : 1,
              }}>{saving ? "Gönderiliyor..." : role === "teacher" ? "Dersi Planla" : "Talep Gönder"}</button>
              <button onClick={() => setShowForm(false)} style={{
                padding: "11px 16px", borderRadius: 12, border: "1.5px solid #f0ede8",
                background: "#fff", color: "#888", fontSize: 13, cursor: "pointer",
              }}>İptal</button>
            </div>
            <div style={{ fontSize: 11, color: "#aaa", textAlign: "center" }}>
              {role === "teacher"
                ? "Ders takvime düşer ve öğrenciye bildirim gider."
                : "Talebin koç onayladıktan sonra takvimde görünür."}
            </div>
          </div>
  );

  return (
    <>
      {showForm && (
        <Modal title={role === "teacher" ? "Ders Planla" : "Ders Talebi"}
          onClose={() => setShowForm(false)} maxWidth={460}>
          {formIcerigi}
        </Modal>
      )}

      {/* Onay bekleyen talepler — YALNIZCA KOÇTA. Öğrencinin onaylayacağı
          bir şey kalmadı; koç planladığı anda ders onaylı. */}
      {role === "teacher" && pendingForMe.length > 0 && (
        <Card>
          <SectionTitle simge={SIMGE.bekleyen} title={`Onayını Bekleyen Talepler (${pendingForMe.length})`} color={c.mid} />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {pendingForMe.map(renderLesson)}
          </div>
        </Card>
      )}

      {/* Öğretmen: veli ödeme bildirimlerini onayla */}
      {role === "teacher" && paymentToConfirm.length > 0 && (
        <Card>
          <SectionTitle simge={SIMGE.odeme} title={`Ödeme Onayları (${paymentToConfirm.length})`} color={c.mid} />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {paymentToConfirm.map(l => (
              <div key={l.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 10, background: "#fafaf8" }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#222" }}>{otherName(l)}</div>
                  <div style={{ fontSize: 11, color: "#888", marginTop: 2 }}>
                    {new Date(l.lesson_date).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}
                    {l.title ? ` · ${l.title}` : ""} · Veli "ödedim" dedi
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                  <button onClick={() => confirmPaid(l.id, true)} style={{
                    fontSize: 11, padding: "4px 12px", borderRadius: 99, border: "none",
                    background: "#E8F9F0", color: "#1A6B3C", cursor: "pointer", fontWeight: 600,
                  }}>✓ Onayla</button>
                  <button onClick={() => confirmPaid(l.id, false)} style={{
                    fontSize: 11, padding: "4px 12px", borderRadius: 99, border: "none",
                    background: "#FFF0F0", color: "#A32D2D", cursor: "pointer", fontWeight: 600,
                  }}>✕ Geri al</button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Takvim */}
      <Card>
        <SectionTitle simge={SIMGE.takvim} title="Takvimim" color={c.mid} />

        <button onClick={() => setShowForm(true)} style={{
          display: "block", marginBottom: 12, padding: "6px 12px", borderRadius: 99,
          border: `1.5px solid ${c.mid}`, background: "#fff", color: c.text,
          fontSize: 11.5, fontWeight: 700, cursor: "pointer",
        }}>+ {role === "teacher" ? "Ders Planla" : "Ders Talebi"}</button>

        {/* Devamsızlık özeti — yalnızca öğretmende, yalnızca işaretlenmiş
            dersi olan öğrenciler için. Katılım işaretlenmemişse satır
            gösterilmiyor; "0 devamsızlık" ile "hiç işaretlenmemiş" aynı
            görünmesin. */}
        {role === "teacher" && (() => {
          const satirlar = counterparts
            .map(k => ({ ...k, ozet: katilimOzeti(k.id) }))
            .filter(k => k.ozet.toplam > 0);
          if (satirlar.length === 0) return null;
          return (
            <div style={{ marginBottom: 12, padding: "9px 11px", borderRadius: 10, background: "#fafaf8" }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#aaa", marginBottom: 6 }}>
                DERS KATILIMI
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {satirlar.map(k => (
                  <div key={k.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5 }}>
                    <span style={{ flex: 1, minWidth: 0, color: "#444" }}>{k.full_name}</span>
                    <span style={{ color: "#888", flexShrink: 0 }}>{k.ozet.toplam} ders</span>
                    {k.ozet.gec > 0 && (
                      <span style={{ color: "#854F0B", flexShrink: 0 }}>{k.ozet.gec} geç</span>
                    )}
                    <span style={{
                      flexShrink: 0, fontWeight: 700,
                      color: k.ozet.gelmedi === 0 ? "#1A6B3C" : k.ozet.oran >= 25 ? "#A32D2D" : "#854F0B",
                    }}>
                      {k.ozet.gelmedi === 0
                        ? "devamsızlık yok"
                        : `${k.ozet.gelmedi} gelmedi · %${k.ozet.oran}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
        {programOzet}
        <CalendarMonth
          lessons={lessons} tasks={tasks} tests={tests} programItems={programItems}
          color={c}
          renderLesson={renderLesson} renderTask={renderTaskDisari ?? renderTask}
          renderTest={renderTest} renderProgram={renderProgram}
        />
        {takvimAlti}
      </Card>
    </>
  );
}
