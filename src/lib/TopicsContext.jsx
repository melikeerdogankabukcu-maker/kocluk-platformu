import { createContext, useContext, useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "../supabase";
import { calistir } from "./db";
import { mufredattaMi } from "./mufredat";
import { EXAM_TOPICS as YEDEK_TOPICS } from "./examTopics";
import { STATIK_DERSLER, dersleriSirala } from "./examSubjects";

// Konu başlıkları veritabanında (exam_topics) tutulur ve öğretmen panelinden
// yönetilir. Tablo henüz oluşturulmadıysa ya da okunamazsa koddaki
// examTopics.js listesine düşülür — uygulama hiçbir durumda konusuz kalmaz.
const TopicsCtx = createContext(null);

// Sınav türleri artık koda gömülü değil, exam_topics verisinden geliyor —
// yeni bir müfredat eklendiğinde arayüz kendiliğinden tanıyor. Sıra ise
// alfabetik olmamalı: öğretmen TYT/AYT'yi en sık kullanıyor, onlar başta
// dursun. Listede olmayan türler sona alfabetik eklenir.
// "7. Sınıf" LGS'nin yanında: ikisi de ortaokul, aynı koç art arda
// kullanıyor. Listede olmasaydı sona alfabetik düşerdi — rakamla
// başladığı için KPSS/DGS'nin de ardına, yani ilgisiz bir yere.
const TUR_SIRASI = ["TYT", "AYT", "LGS", "7. Sınıf", "KPSS", "DGS"];
const turleriSirala = (turler) => [
  ...TUR_SIRASI.filter(t => turler.includes(t)),
  ...turler.filter(t => !TUR_SIRASI.includes(t)).sort((a, b) => a.localeCompare(b, "tr")),
];

// Provider dışında çağrılırsa (ör. izole test) statik listeyle çalışır
const yedekDeger = {
  EXAM_TOPICS: YEDEK_TOPICS,
  examSubjectsOf: (tur) => dersleriSirala(tur, Object.keys(YEDEK_TOPICS[tur] ?? {})),
  topicsOf: (tur, ders) => YEDEK_TOPICS[tur]?.[ders] ?? [],
  dersleriGetir: (tur) => dersleriSirala(tur,
    Object.keys(YEDEK_TOPICS[tur] ?? {}).length
      ? Object.keys(YEDEK_TOPICS[tur])
      : (STATIK_DERSLER[tur] ?? [])),
  sinavTurleri: turleriSirala(Object.keys(YEDEK_TOPICS)),
  tumDersler: () => [...new Set(Object.values(YEDEK_TOPICS).flatMap(d => Object.keys(d)))],
  tumKonular: (ders) => !ders ? [] : [...new Set(
    Object.values(YEDEK_TOPICS).flatMap(d => d[ders] ?? []))],
  dersinTuru: (ders, konu = null) => {
    const turler = turleriSirala(Object.keys(YEDEK_TOPICS));
    if (konu) {
      const tam = turler.find(t => (YEDEK_TOPICS[t]?.[ders] ?? []).includes(konu));
      if (tam) return tam;
    }
    return turler.find(t => Object.keys(YEDEK_TOPICS[t] ?? {}).includes(ders)) ?? null;
  },
  veritabanindan: false,
  loading: false,
  reload: async () => {},
};

// userId: giriş yapmış kullanıcı. Öğretmense kendi konu tercihleri (hangi
// konuyu gizlediği) yüklenip uygulanır. Öğrencide sorgu boş döner —
// RLS teacher_id = auth.uid() istiyor — ve öğrenci TAM müfredatı görür.
// Bu bilinçli: konuyu gizlemek koçun kendi listesini sadeleştirmesi
// içindir, öğrencinin çalıştığı konuyu seçmesini engellememeli.
export function TopicsProvider({ userId, children }) {
  const [topics,  setTopics]  = useState(null);   // null → yedeğe düş
  const [loading, setLoading] = useState(true);

  const yukle = useCallback(async () => {
    setLoading(true);
    // ── `select("*")` BİLEREK ──────────────────────────────────
    // Sütun adları tek tek yazılsaydı, göç çalıştırılana kadar
    // `mufredat` olmayan tabloda sorgu 42703 ile düşer ve konu
    // listesinin TAMAMI koddaki yedeğe geçerdi. Yeni bir sütun,
    // çalışan bir listeyi boşaltmamalı.
    const { data, error } = await supabase
      .from("exam_topics")
      .select("*")
      .order("exam_type", { ascending: true })
      .order("subject",   { ascending: true })
      .order("sira",      { ascending: true });

    // Tablo yoksa / boşsa / hata varsa koddaki listeyle devam
    if (error || !data || data.length === 0) {
      setTopics(null);
      setLoading(false);
      return;
    }

    // Öğretmenin kendi tercihleri. Tablo henüz yoksa (migration
    // çalışmadıysa) sessizce boş geçilir, taban değerler kullanılır.
    let tercih = {};
    if (userId) {
      const { veri: t } = await calistir(
        supabase.from("ogretmen_konu_tercihi")
          .select("exam_topic_id, aktif")
          .eq("teacher_id", userId),
        "Ogretmen konu tercihi", { sessiz: true });
      (t ?? []).forEach(r => { if (r.aktif != null) tercih[r.exam_topic_id] = r.aktif; });
    }

    const harita = {};
    data.forEach(r => {
      // ── YALNIZ ETKİN MÜFREDAT ───────────────────────────────
      // Geçiş yılında tabloda iki sürüm birden duruyor (2027 ve
      // 2028). Süzülmezse iki müfredatın konuları tek listede
      // birleşir ve öğrenci kendi programında olmayan konuyu seçer.
      // Süzme sunucuda değil burada: `.eq("mufredat", ...)` göç
      // çalıştırılmadan önce sorguyu düşürürdü (bkz. select("*")).
      if (!mufredattaMi(r)) return;
      // Etkin aktiflik: koçun tercihi varsa o, yoksa tablodaki taban.
      if ((tercih[r.id] ?? r.aktif) === false) return;
      (harita[r.exam_type] ??= {});
      (harita[r.exam_type][r.subject] ??= []).push(r.topic);
    });
    setTopics(harita);
    setLoading(false);
  }, [userId]);

  useEffect(() => { yukle(); }, [yukle]);

  const deger = useMemo(() => {
    const aktif = topics ?? YEDEK_TOPICS;
    return {
      EXAM_TOPICS: aktif,
      examSubjectsOf: (tur) => dersleriSirala(tur, Object.keys(aktif[tur] ?? {})),
      topicsOf: (tur, ders) => aktif[tur]?.[ders] ?? [],
      // Sınav giriş formu için: TYT/AYT müfredattan, LGS/Okul Sınavı sabit listeden
      // Sınav sonucu girerken dersler kâğıttaki oturum sırasıyla listelensin
      dersleriGetir: (tur) => {
        const mufredat = Object.keys(aktif[tur] ?? {});
        return dersleriSirala(tur, mufredat.length > 0 ? mufredat : (STATIK_DERSLER[tur] ?? []));
      },
      sinavTurleri: turleriSirala(Object.keys(aktif)),
      // Bir dersin hangi sınav türünde geçtiğini bilmediğimiz durumlar için
      // (ör. tasks tablosunda exam_type tutulmuyor) tüm türlerin birleşimi.
      tumDersler: () => [...new Set(
        Object.values(aktif).flatMap(d => Object.keys(d))
      )].sort((a, b) => a.localeCompare(b, "tr")),
      tumKonular: (ders) => !ders ? [] : [...new Set(
        Object.values(aktif).flatMap(d => d[ders] ?? [])
      )],
      // Dersin ilk geçtiği sınav türü — kopyalama/düzenlemede sekme seçmek için
      // Görevde exam_type tutulmadığı için dersin hangi sınava ait olduğu
      // tahmin ediliyor. KONU da verilirse kesin sonuç alınır: aynı ders
      // birden fazla sınavda geçebiliyor (Matematik hem TYT hem AYT'de) ve
      // exam_type alfabetik sıralandığı için AYT hep önce bulunuyordu —
      // TYT görevi kopyalanınca AYT sekmesi açılıyordu.
      dersinTuru: (ders, konu = null) => {
        if (!ders) return null;
        const turler = turleriSirala(Object.keys(aktif));   // TYT, AYT, LGS, ...
        if (konu) {
          const tam = turler.find(t => (aktif[t]?.[ders] ?? []).includes(konu));
          if (tam) return tam;
        }
        return turler.find(t => Object.keys(aktif[t] ?? {}).includes(ders)) ?? null;
      },
      veritabanindan: topics != null,
      loading,
      reload: yukle,
    };
  }, [topics, loading, yukle]);

  return <TopicsCtx.Provider value={deger}>{children}</TopicsCtx.Provider>;
}

export const useTopics = () => useContext(TopicsCtx) ?? yedekDeger;
