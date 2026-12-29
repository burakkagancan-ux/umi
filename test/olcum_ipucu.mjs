// W-09 ölçümü (CI'da değil): Google'a giden sabit "Türkçe, İngilizce" dil ipucu okumayı iyileştiriyor mu, bozuyor mu?
// Aynı etiket yayındaki Worker'a ipuçlu ve ipuçsuz gönderilir; kaçan alerjen ve E kodu sayılır (tanım: test/olcum_bulgu.js).
// Etiketler okumadan ÖNCE sabitlenir: C-22 setinin sırasıyla (SHA-1; elle seçilmez) bulgusu olan ilk SECIM[dil] etiket, toplam 40.
// Yönetim anahtarı gerekir (yalnız ortam değişkeni UMI_YONETIM; çıktıya yazılmaz). Okumalar aylık ve günlük tavana sayılır; bu yüzden koşu başına
// en çok 40 okuma yapılır ve biten okumalar <çıktı>'da durur: ikinci koşu kaldığı yerden sürer.
// Kullanım: node test/olcum_ipucu.mjs <C-22 seti> <çıktı.json> [--kuru] [--en-cok 40]
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const { bulgular, eksikler } = createRequire(import.meta.url)("./olcum_bulgu.js");
const SECIM = { tr: 16, en: 8, de: 4, fr: 4, es: 4, ru: 4 };
const ADRES = /var OCR_URL="([^"]+)"/.exec(fs.readFileSync(new URL("../js/arayuz_ortak.js", import.meta.url), "utf8"))[1] + "/", KOKEN = "https://burakkagancan-ux.github.io", ARA_MS = 11000;   // IP_LIMIT dakikada 6

export function sec(set) {
  const o = [];
  for (const [dil, n] of Object.entries(SECIM)) {
    const l = JSON.parse(fs.readFileSync(path.join(set, dil, "liste.json"), "utf8")).etiketler.filter((e) => bulgular(e).length && fs.existsSync(path.join(set, dil, e.ad + ".jpg"))).slice(0, n);
    if (l.length !== n) throw new Error(dil + ": " + n + " etiket yok (" + l.length + ")");
    for (const e of l) o.push({ dil, e, dosya: path.join(set, dil, e.ad + ".jpg") });
  }
  return o;
}
// Dil başına: bulgu sayısı, ipuçlu ve ipuçsuz okumada kaçan; yalnız iki okuması da bitmiş etiketler
export function say(liste, okunan) {
  const d = {}, fark = [];
  for (const { dil, e } of liste) {
    const v = okunan[e.ad]; if (!v || v.var === undefined || v.yok === undefined) continue;
    const B = bulgular(e), a = eksikler(B, v.var), b = eksikler(B, v.yok), s = (d[dil] = d[dil] || { etiket: 0, bulgu: 0, ipuclu: 0, ipucsuz: 0 });
    s.etiket++; s.bulgu += B.length; s.ipuclu += a.length; s.ipucsuz += b.length;
    if (a.join() !== b.join()) fark.push(`${dil} ${e.ad}: ipuçlu [${a}] ipuçsuz [${b}]`);
  }
  return { d, fark };
}
if (process.argv[1] && import.meta.url.endsWith("/" + path.basename(process.argv[1]))) {
  const arg = process.argv.slice(2), kuru = arg.includes("--kuru"), i = arg.indexOf("--en-cok"), enCok = i < 0 ? 40 : +arg[i + 1];
  const [set, cikti] = arg.filter((x, n) => !x.startsWith("--") && (i < 0 || n !== i + 1));   // bayrak yollardan önce de yazılabilir
  const yabanci = arg.some((x) => x.startsWith("--") && x !== "--kuru" && x !== "--en-cok");   // yanlış yazılmış --kuru gerçek okuma başlatmasın
  if (!cikti || !(enCok > 0) || yabanci) { console.error("kullanım: node test/olcum_ipucu.mjs <set> <çıktı.json> [--kuru] [--en-cok 40]"); process.exit(2); }
  const liste = sec(set), okunan = fs.existsSync(cikti) ? JSON.parse(fs.readFileSync(cikti, "utf8")) : {};
  const is = liste.flatMap((x) => ["var", "yok"].map((k) => [x, k])).filter(([x, k]) => (okunan[x.e.ad] || {})[k] === undefined);
  console.log(`${liste.length} etiket, kalan okuma ${is.length}`);
  if (!kuru) {
    if (!process.env.UMI_YONETIM) { console.error("UMI_YONETIM yok"); process.exit(2); }
    // Bozuk yapıştırılmış anahtarı (ortasında satır sonu) fetch hata iletisine olduğu gibi basıyor: değer yazılmadan çıkılır
    if (!/^[\x21-\x7e]+$/.test(process.env.UMI_YONETIM)) { console.error("UMI_YONETIM biçimi bozuk (boşluk ya da satır sonu var)"); process.exit(2); }
    for (const [x, k] of is.slice(0, enCok)) {
      const r = await fetch(ADRES, { method: "POST", headers: { "Content-Type": "application/json", Origin: KOKEN, Authorization: "Bearer " + process.env.UMI_YONETIM },
        body: JSON.stringify({ image: fs.readFileSync(x.dosya).toString("base64"), deneme: true, ipucu: k === "var" }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || typeof j.text !== "string") { console.error(`durdu: ${x.e.ad} ${k}: ${r.status} ${j.kod || ""}`); process.exit(1); }
      (okunan[x.e.ad] = okunan[x.e.ad] || {})[k] = j.text; fs.writeFileSync(cikti, JSON.stringify(okunan));
      await new Promise((c) => setTimeout(c, ARA_MS));
    }
  }
  const { d, fark } = say(liste, okunan);
  for (const [dil, s] of Object.entries(d)) console.log(`${dil}: ${s.etiket} etiket, ${s.bulgu} bulgu, kaçan ipuçlu ${s.ipuclu}, ipuçsuz ${s.ipucsuz}`);
  fark.forEach((f) => console.log("  " + f));
}
