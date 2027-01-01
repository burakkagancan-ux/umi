// Android kökeni (https://localhost) öteki kökenlerle aynı sınırlara tabidir: node worker/test_koken_kota.mjs
// Bozma turu (31.12.2026) buldu: kökene kota muafiyeti, anahtarsız yönetim ya da /sayac ile /olcum reddi verilince hiçbir test düşmüyordu.
// test_koken.mjs hangi kökenin kabul edildiğini, bu dosya kabul edilenin ayrıcalık kazanmadığını sınar. Ağa çıkılmaz.
import { DatabaseSync } from "node:sqlite";
import w from "./src/index.js";

let GOOGLE = 0, hata = 0, n = 0;
globalThis.fetch = async (g) => {
  const u = String(g?.url || g);
  if (/googleapis\.com/.test(u)) { GOOGLE++; return new Response(JSON.stringify({ responses: [{ fullTextAnnotation: { text: "Su, şeker" } }] })); }
  if (/open(food|beauty|products)facts\.org/.test(u)) return new Response(JSON.stringify({ status: 0 }));
  throw new Error("beklenmeyen dış adres: " + u);
};
console.error = () => {};
const ok = (ad, c, gorulen) => { n++; if (!c) { hata++; console.log("HATA", ad, "| görülen:", JSON.stringify(gorulen)); } };
function d1() { const db = new DatabaseSync(":memory:");
  const st = (sql) => ({ args: [], bind(...a) { this.args = a; return this; }, async all() { return { results: db.prepare(sql).all(...this.args) }; }, async first() { return db.prepare(sql).get(...this.args) ?? null; },
    async run() { const r = db.prepare(sql).run(...this.args); return { meta: { changes: Number(r.changes) } }; },
    batchRun() { const q = db.prepare(sql); if (/RETURNING/.test(sql)) return { results: q.all(...this.args), meta: {} }; const r = q.run(...this.args); return { results: [], meta: { changes: Number(r.changes) } }; } });
  return { db, prepare: st, batch: async (l) => { db.exec("BEGIN"); try { const r = []; for (const s of l) r.push(s.batchRun()); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; } } }; }
const lim = (n) => { const m = new Map(); return { limit: async ({ key }) => { m.set(key, (m.get(key) || 0) + 1); return { success: m.get(key) <= n }; } }; };
const kv = () => { const m = new Map(); return { get: async (a) => m.get(a) ?? null, put: async (a, v) => void m.set(a, v), list: async () => ({ keys: [...m.keys()].map((name) => ({ name })), list_complete: true }) }; };
const ANDROID = "https://localhost", LISTE = "https://a.example, capacitor://localhost";
// Worker tabloları süreçte bir kez kurar: veritabanı tek, denemeler ayrı ağ adresiyle ayrılır.
const DB = d1(); let AG = 0; const yeniAg = () => `9.8.${++AG}.1`;
const env = (o = {}) => ({
  AG: yeniAg(), VISION_KEY: "k", URUNLER: DB, SAYAC: kv(), KATKI_TUZ: "t".repeat(40), YONETIM_ANAHTARI: "y".repeat(40), ALLOWED_ORIGIN: LISTE,
  OCR_AY_TAVAN: "1000", OCR_AG_GUN: "1000", OCR_BLOK_GUN: "1000", OCR_GUN_TAVAN: "1000",
  ...Object.fromEntries(["IP_LIMIT", "GLOBAL_LIMIT", "SAYAC_LIMIT", "OLCUM_LIMIT", "BARKOD_LIMIT", "ARANAN_LIMIT"].map((a) => [a, lim(1e9)])), ...o });
const FOTO = JSON.stringify({ image: "/9j/" + "A".repeat(200) });
const cagir = async (e, m, yol, { koken = ANDROID, govde, baslik } = {}) => (await w.fetch(new Request("https://x.workers.dev" + yol, {
  method: m, headers: { Origin: koken, "CF-Connecting-IP": e.AG, "Content-Type": "application/json", ...baslik }, body: govde }), e)).status;
const dizi = async (kez, f) => { const r = []; for (let i = 0; i < kez; i++) r.push(await f()); return r.join(); };

// Sınırlar: her biri tek başına açık, ötekiler bol. Android ile listedeki köken aynı diziyi görür.
for (const koken of [ANDROID, "https://a.example"]) {
  const K = koken + ": ";
  { const e = env({ IP_LIMIT: lim(2) }); GOOGLE = 0; const r = await dizi(3, () => cagir(e, "POST", "/", { koken, govde: FOTO }));
    ok(K + "dakikalık okuma sınırı", r === "200,200,429" && GOOGLE === 2, [r, GOOGLE]); }
  { const e = env({ OCR_AG_GUN: "2" }); GOOGLE = 0; const r = await dizi(3, () => cagir(e, "POST", "/", { koken, govde: FOTO }));
    ok(K + "ağ başına günlük okuma sınırı", r === "200,200,429" && GOOGLE === 2, [r, GOOGLE]); }
  { const e = env({ BARKOD_LIMIT: lim(2) }), r = await dizi(3, () => cagir(e, "GET", "/urun/8690504000006", { koken }));
    ok(K + "barkod sınırı", r === "200,200,429", r); }
  // Sayaç ve ölçüm: köken reddedilmez, yönetim ise anahtarsız ve yanlış anahtarla açılmaz.
  for (const yol of ["/sayac?t=s", "/olcum?o=a"]) { const s = await cagir(env(), "POST", yol, { koken }); ok(K + yol + " kabul", s === 204, s); }
  for (const baslik of [{}, { Authorization: "Bearer yanlis" }]) {
    const s = await cagir(env(), "GET", "/yonetim/api/liste", { koken, baslik }); ok(K + "yönetim anahtarsız kapalı", s === 401, s); }
}
// Listede virgülden sonra boşlukla yazılan köken de tanınır; localhost'a benzeyen başka adresler tanınmaz.
ok("boşluklu listede ikinci köken", (await cagir(env(), "OPTIONS", "/", { koken: "capacitor://localhost" })) === 204);
for (const koken of ["https://app.localhost", "https://127.0.0.1", "https://[::1]"]) { const s = await cagir(env(), "OPTIONS", "/", { koken }); ok(koken + " reddedilir", s === 403, s); }

console.log(`${n} denetim, ${hata} hata`);
process.exit(hata ? 1 : 0);
