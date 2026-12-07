// Play Console mağaza metinlerinin karakter uzunluğunu sayar.
//
// NEDEN AYRI ARAÇ: Console sınırı aşan metni kaydetmiyor ve nerede
// aştığını söylemiyor. Metin elle değiştirildiğinde sınır sessizce
// geçilebilir; bu dosya MAGAZA_METINLERI.md'deki kod bloklarını
// okuyup tek tek ölçüyor.
//
// SAYIM BİRİMİ: Array.from ile kod NOKTASI sayılıyor, string.length
// değil. "ğ" tek kod noktası ama emoji ve bazı işaretler .length'te
// iki sayılır; Console kod noktası sayıyor.
import { readFileSync } from "node:fs";

const SINIR = {
  "1. Uygulama adı": 30,
  "2. Kısa açıklama": 80,
  "3. Tam açıklama": 4000,
  "4. Sürüm notu": 500,
};

const metin = readFileSync(new URL("../MAGAZA_METINLERI.md", import.meta.url), "utf8");

// "## 3. Tam açıklama — sınır 4000" başlığını ve ardından gelen ilk
// ``` bloğunu eşleştiriyor.
const bloklar = [...metin.matchAll(/^## (\d+\. [^—\n]+?)\s*—[^\n]*\n[\s\S]*?```\n([\s\S]*?)\n```/gm)];

// Başlıktaki parantezli ek ("(What's new)") atılıyor: SINIR anahtarı
// kısa kalsın, başlık Console'daki alan adını taşıyabilsin.
const anahtar = (h) => h.replace(/\s*\([^)]*\)\s*$/, "").trim();

let hata = 0;
for (const [, baslikHam, govde] of bloklar) {
  const baslik = anahtar(baslikHam);
  const sinir = SINIR[baslik];
  if (!sinir) continue;
  const uzunluk = Array.from(govde).length;
  const asti = uzunluk > sinir;
  if (asti) hata++;
  console.log(
    `${asti ? "AŞTI " : "tamam"}  ${baslik.padEnd(20)} ${String(uzunluk).padStart(5)} / ${sinir}`
  );
}

const bulunan = bloklar.filter(([, b]) => SINIR[anahtar(b)]).length;
if (bulunan !== Object.keys(SINIR).length) {
  console.log(`\nUYARI: ${Object.keys(SINIR).length} metin bekleniyordu, ${bulunan} bulundu.`);
  hata++;
}
process.exit(hata ? 1 : 0);
