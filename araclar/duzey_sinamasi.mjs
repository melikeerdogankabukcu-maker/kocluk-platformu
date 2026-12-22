// Öğrenci düzeyi ve program görünürlüğü sınaması.
//
//   node araclar/duzey_sinamasi.mjs
//
// ── NEDEN DEPODA DURUYOR ────────────────────────────────────────
// Buradaki tablo bir ÜRÜN KARARI: hangi sınıf hangi programı görecek.
// "9. sınıf 9. içeriğini, 10. sınıf 10'u, 11 say/ea 11leri ve YKS
// programlarını görsün" (22 Aralık 2026). Kararı kodda yorum olarak
// bırakmak, bir gün etiket değiştiğinde sessizce bozulmasına izin
// verirdi; burası onu her çalıştırmada ölçüyor.
//
// PROGRAM_ETIKETLERI, program_duzeyi_migration.sql'deki değerlerin
// birebir kopyası. İkisi ayrı düşerse sınama geçer ama canlı yanlış
// olur — o yüzden etiketi değiştirirken İKİSİNİ birden değiştirin.

import {
  ogrencininSinavlari, programUygunMu, programUyumsuzlugu, istenenSinavlar,
} from "../src/lib/ogrenciSinavi.js";

const TUM_TURLER = ["TYT", "AYT", "LGS", "7. Sınıf", "KPSS", "DGS"];

const PROGRAM_ETIKETLERI = [
  ["cizelge-7-sinif",      ["7. Sınıf"],   ["7"]],
  ["cizelge-lgs-8",        ["LGS"],        ["8"]],
  ["lgs_yillik",           ["LGS"],        ["8"]],
  ["cizelge-9-sinif",      ["TYT", "AYT"], ["9"]],
  ["cizelge-10-sinif",     ["TYT", "AYT"], ["10"]],
  ["cizelge-11-sayisal",   ["TYT", "AYT"], ["11"]],
  ["cizelge-11-ea",        ["TYT", "AYT"], ["11"]],
  ["cizelge-tarih-tyt",    ["TYT"],        null],
  ["cizelge-tarih-ayt",    ["AYT"],        null],
  ["cizelge-cografya-tyt", ["TYT"],        null],
  ["cizelge-cografya-ayt", ["AYT"],        null],
  ["yogun",                ["TYT", "AYT"], null],
  ["dengeli",              ["TYT", "AYT"], null],
].map(([kod, sinavlar, siniflar]) => ({ kod, sinavlar, siniflar }));

// Sınıftan bağımsız, sınava bağlı programlar: 9'dan mezuna kadar
// bütün YKS öğrencileri bunları görüyor.
const YKS_PROGRAMLARI = [
  "cizelge-tarih-tyt", "cizelge-tarih-ayt",
  "cizelge-cografya-tyt", "cizelge-cografya-ayt",
  "yogun", "dengeli",
];

const gorunenProgramlar = (profil) =>
  PROGRAM_ETIKETLERI.filter(p => programUygunMu(p, profil)).map(p => p.kod);

let sayac = 0, hata = 0;
const esit = (gelen, beklenen, ad) => {
  sayac++;
  const a = JSON.stringify(gelen), b = JSON.stringify(beklenen);
  if (a !== b) {
    hata++;
    console.log(`  BASARISIZ — ${ad}\n      gelen:    ${a}\n      beklenen: ${b}`);
  }
};

// ── SINIF BAŞINA PROGRAM GÖRÜNÜRLÜĞÜ ────────────────────────────
esit(gorunenProgramlar({ grade: "7" }),
  ["cizelge-7-sinif"], "7. sinif yalniz 7. sinif programini gorur");

esit(gorunenProgramlar({ grade: "8", hedef_sinav: "LGS" }),
  ["cizelge-lgs-8", "lgs_yillik"], "8. sinif yalniz LGS programlarini gorur");

esit(gorunenProgramlar({ grade: "9", hedef_sinav: "YKS" }),
  ["cizelge-9-sinif", ...YKS_PROGRAMLARI], "9. sinif: 9 + YKS");

esit(gorunenProgramlar({ grade: "10", hedef_sinav: "YKS" }),
  ["cizelge-10-sinif", ...YKS_PROGRAMLARI], "10. sinif: 10 + YKS");

esit(gorunenProgramlar({ grade: "11", hedef_sinav: "YKS" }),
  ["cizelge-11-sayisal", "cizelge-11-ea", ...YKS_PROGRAMLARI], "11. sinif: 11ler + YKS");

esit(gorunenProgramlar({ grade: "12", hedef_sinav: "YKS" }),
  YKS_PROGRAMLARI, "12. sinif: yalniz YKS (sinifa bagli cizelge yok)");

esit(gorunenProgramlar({ grade: "Mezun", hedef_sinav: "YKS" }),
  YKS_PROGRAMLARI, "mezun: yalniz YKS");

// Çapraz sızıntı: her sınıf, BAŞKA sınıfın çizelgesini görmemeli.
for (const [sinif, yabanci] of [
  ["9",  ["cizelge-10-sinif", "cizelge-11-ea", "cizelge-lgs-8", "cizelge-7-sinif"]],
  ["10", ["cizelge-9-sinif",  "cizelge-11-sayisal"]],
  ["11", ["cizelge-9-sinif",  "cizelge-10-sinif"]],
  ["12", ["cizelge-9-sinif",  "cizelge-10-sinif", "cizelge-11-ea"]],
]) {
  const gorunen = gorunenProgramlar({ grade: sinif, hedef_sinav: "YKS" });
  esit(yabanci.filter(k => gorunen.includes(k)), [],
    `${sinif}. sinifa baska sinifin cizelgesi sizmiyor`);
}

// ── DÜZEYİ BİLİNMEYEN ÖĞRENCİ ───────────────────────────────────
// Kayıtta sınıf artık ZORUNLU, ama eski kayıtların profili boş
// olabilir. O durumda engellemiyoruz: boş liste, süzmeden beter.
esit(gorunenProgramlar(null).length, PROGRAM_ETIKETLERI.length,
  "profili olmayan ogrenci hepsini gorur");
esit(gorunenProgramlar({}).length, PROGRAM_ETIKETLERI.length,
  "bos profil hepsini gorur");

// Koçun kendi yazdığı program (etiketsiz) herkese görünür.
esit(programUygunMu({ kod: "kocun", sinavlar: null, siniflar: null }, { grade: "8" }), true,
  "etiketsiz program geriye donuk gizlenmiyor");

// ── HEDEF SINAV SINIFI EZİYOR ───────────────────────────────────
esit(istenenSinavlar({ grade: "12", hedef_sinav: "KPSS" }), ["KPSS"], "hedef sinav sinifi ezer");
esit(gorunenProgramlar({ grade: "12", hedef_sinav: "KPSS" }), [],
  "KPSS adayina hicbir hazir program uymuyor (henuz KPSS programi yok)");

// ── MÜFREDAT SÜZMESİ ────────────────────────────────────────────
esit(ogrencininSinavlari({ grade: "7" }, TUM_TURLER), ["7. Sınıf"], "7. sinif mufredati");
esit(ogrencininSinavlari({ grade: "8" }, TUM_TURLER), ["LGS"], "8. sinif mufredati");
esit(ogrencininSinavlari({ grade: "11" }, TUM_TURLER), ["TYT", "AYT"], "11. sinif mufredati");
esit(ogrencininSinavlari({ hedef_sinav: "AYT" }, TUM_TURLER), ["TYT", "AYT"],
  "AYT ogrencisi TYT'yi de cozer");
esit(ogrencininSinavlari({}, TUM_TURLER), TUM_TURLER, "bilinmiyorsa hepsi");

// ── GEREKÇE METNİ ───────────────────────────────────────────────
esit(programUyumsuzlugu(PROGRAM_ETIKETLERI.find(p => p.kod === "cizelge-9-sinif"),
  { grade: "12" }), "9. sınıf programı", "uyumsuzluk gerekcesi");

console.log(hata === 0
  ? `GECTI — ${sayac} dogrulama`
  : `BASARISIZ — ${hata}/${sayac}`);
process.exit(hata ? 1 : 0);
