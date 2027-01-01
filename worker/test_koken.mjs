// Worker köken kabul testi (Android uygulamasının sayfası https://localhost kökeninden açılır): node worker/test_koken.mjs
// Sınayan ajan yazdı; worker/src okunmadı. Kara kutu: fetch işleyicisine Request verilir, yanıt okunur. Ağa çıkılmaz.
//  W1 https://localhost ALLOWED_ORIGIN'de yazmasa da kabul edilir. W2 ortamda yazılı kökenler eskisi gibi.
//  W3 benzer kökenler reddedilir. W4 ALLOWED_ORIGIN boş ya da yokken yalnız https://localhost.
// "Başlıkta izin yok" = Access-Control-Allow-Origin isteğin kökeni (ya da "*") değil: tarayıcı o zaman yanıtı vermez.
// (30.12.2026'da Worker reddettiği yanıtta ortamdaki ilk kökeni yazıyordu; başlığın hiç olmaması istenmiyor.)
import w from "./src/index.js";

let DIS = 0;
globalThis.fetch = async (u) => {
  if (!/googleapis\.com/.test(String(u?.url || u))) throw new Error("beklenmeyen dış adres: " + (u?.url || u));
  DIS++; return new Response(JSON.stringify({ responses: [{ fullTextAnnotation: { text: "Su, şeker" } }] }), { status: 200 });
};
console.error = () => {};

let hata = 0, n = 0;
const ok = (ad, c, gorulen) => { n++; if (!c) { hata++; console.log("HATA", ad, "| görülen:", JSON.stringify(gorulen)); } };

const sinirsiz = { limit: async () => ({ success: true }) };
const env = (izin) => ({ VISION_KEY: "k", IP_LIMIT: sinirsiz, GLOBAL_LIMIT: sinirsiz, ...(izin === undefined ? {} : { ALLOWED_ORIGIN: izin }) });
const govde = JSON.stringify({ image: "/9j/" + "A".repeat(200) });
const YOLLAR = [["OPTIONS", "/"], ["OPTIONS", "/topluluk"], ["GET", "/topluluk"], ["POST", "/"]];
const BEKLENEN = { "OPTIONS /": 204, "OPTIONS /topluluk": 204, "GET /topluluk": 200, "POST /": 200 };

async function cagir(e, method, yol, koken) {
  const h = { "CF-Connecting-IP": "1.2.3.4", "Content-Type": "application/json", ...(koken === null ? {} : { Origin: koken }) };
  const r = await w.fetch(new Request("https://x.workers.dev" + yol, { method, headers: h, body: method === "POST" ? govde : undefined }), e);
  return { s: r.status, izin: r.headers.get("Access-Control-Allow-Origin") };
}
async function kabul(ad, izin, koken) {
  for (const [m, y] of YOLLAR) {
    const r = await cagir(env(izin), m, y, koken), bek = BEKLENEN[m + " " + y];
    ok(`${ad}: ${koken} ${m} ${y} ${bek} ve izin başlığı kendi kökeni`, r.s === bek && r.izin === koken, r);
  }
}
async function red(ad, izin, koken) {
  for (const [m, y] of YOLLAR) {
    const once = DIS, r = await cagir(env(izin), m, y, koken);
    ok(`${ad}: ${koken} ${m} ${y} 403, izin yok, dış istek yok`, r.s === 403 && r.izin !== koken && r.izin !== "*" && DIS === once, r);
  }
}

const LISTE = "https://a.example,capacitor://localhost";
const BENZER = ["http://localhost", "https://localhost:8080", "https://localhost.example.com", "https://evil.example", "null", "HTTPS://LOCALHOST", "https://localhost/"];

// W1: listede yazmasa da (ve yazılı olsa da) Android kökeni
await kabul("W1", "https://a.example", "https://localhost");
await kabul("W1", LISTE, "https://localhost");
await kabul("W1 listede de yazılı", LISTE + ",https://localhost", "https://localhost");

// W2: ortamda yazılı kökenler
for (const k of LISTE.split(",")) await kabul("W2", LISTE, k);

// W3: benzerler
for (const k of BENZER) await red("W3", LISTE, k);
// W3: köken başlığı hiç yokken bugünkü davranış (koddan önce okundu): OPTIONS, GET /topluluk ve POST / 403; GET / 405
for (const izin of [LISTE, "", undefined]) {
  for (const [m, y] of YOLLAR) { const r = await cagir(env(izin), m, y, null); ok(`W3 köken başlığı yok (liste ${JSON.stringify(izin)}): ${m} ${y} 403`, r.s === 403 && r.izin !== "*" && r.izin !== "null", r); }
  const r = await cagir(env(izin), "GET", "/", null);
  ok(`W3 köken başlığı yok (liste ${JSON.stringify(izin)}): GET / 405`, r.s === 405 && r.izin !== "*", r);
}

// W4: liste boş ya da tanımsız
for (const izin of [undefined, ""]) {
  const ad = "W4 liste " + (izin === undefined ? "tanımsız" : "boş");
  await kabul(ad, izin, "https://localhost");
  for (const k of [...BENZER, "https://a.example", "capacitor://localhost", "https://burakkagancan-ux.github.io"]) await red(ad, izin, k);
}

console.log(`${n} köken denetimi, ${hata} hata`);
process.exit(hata ? 1 : 0);
