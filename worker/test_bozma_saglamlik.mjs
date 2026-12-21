// Worker sağlamlık, bozma turu gerileme testleri (22.12.2026): node worker/test_bozma_saglamlik.mjs
// B1 IPv4 eşlemeli IPv6 adresi (::ffff:1.2.3.4) IPv4 ağı sayılır; yoksa /64'e indirilince hepsi tek anahtarda toplanıp birbirinin hakkını harcar.
// S  sınır değerler: gövde sınırına tam uyan istek geçer, bir fazlası 413 (Content-Length'li ve akışlı).
// E  eşzamanlılık: yazmadan yoklama (W-14) aylık tavanı ve ağ sınırını gevşetmez; Google'a giden = ayrılan yer.
import { DatabaseSync } from "node:sqlite";
console.error = () => {};
let hata = 0;
const ok = (ad, kosul, bilgi) => { if (kosul) console.log("ok   " + ad); else { hata++; console.log("HATA " + ad, bilgi === undefined ? "" : JSON.stringify(bilgi).slice(0, 300)); } };

const db = new DatabaseSync(":memory:");
const st = (sql) => ({ args: [], bind(...a) { this.args = a; return this; },
  async first() { await 0; return db.prepare(sql).get(...this.args) ?? null; }, async all() { await 0; return { results: db.prepare(sql).all(...this.args) }; },
  async run() { await 0; return { meta: { changes: Number(db.prepare(sql).run(...this.args).changes) } }; } });
const D1 = { prepare: st, batch: async (l) => { for (const s of l) await s.run(); } };
const sayi = (t) => Number(db.prepare("SELECT COALESCE(SUM(n), 0) AS n FROM " + t).get().n);
const temizle = () => { for (const t of ["ocr_ay", "ocr_ag"]) db.exec("DELETE FROM " + t); };

let GOOGLE = 0;
globalThis.fetch = async (u) => {
  if (/googleapis/.test(String(u))) { GOOGLE++; await new Promise((r) => setTimeout(r, 5)); return new Response(JSON.stringify({ responses: [{}] })); }
  return new Response(JSON.stringify({ status: 0 }), { status: 404 });
};
const { default: w, agOnek } = await import("./src/index.js");
const ORIGIN = "https://a.example", BOY = 4_000_000;   // BOY: okundu, src/index.js MAX_BODY
const lim = (n) => { const m = new Map(); return { m, limit: async ({ key }) => { m.set(key, (m.get(key) || 0) + 1); return { success: m.get(key) <= n }; } }; };
const env = (o = {}) => ({ VISION_KEY: "k", ALLOWED_ORIGIN: ORIGIN, URUNLER: D1, KATKI_TUZ: "t".repeat(40), ...o });
const cagir = async (e, yol, ip, o = {}) => { const r = await w.fetch(new Request("https://x.workers.dev" + yol, { ...o, headers: { Origin: ORIGIN, "CF-Connecting-IP": ip, ...(o.headers || {}) } }), e); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const IMG = JSON.stringify({ image: "/9j/" + "A".repeat(200) });
const oku = (e, ip, o = {}) => cagir(e, "/", ip, { method: "POST", body: IMG, ...o });
await oku(env({ OCR_AY_TAVAN: "10" }), "9.9.9.9");   // tablolar kurulsun

// ---- B1 ----
for (const [ad, adres] of [["::ffff:1.2.3.N", (i) => "::ffff:1.2.3." + i], ["::FFFF:0102:030N", (i) => "::FFFF:0102:030" + i], ["0:0:0:0:0:ffff:1.2.3.N", (i) => "0:0:0:0:0:ffff:1.2.3." + i]]) {
  temizle();
  const e = env({ IP_LIMIT: lim(1), BARKOD_LIMIT: lim(1), OCR_AY_TAVAN: "100", OCR_AG_GUN: "1" }), r = [];
  for (let i = 1; i <= 3; i++) r.push((await oku(e, adres(i))).s, (await cagir(e, "/off/4005900036650", adres(i))).s);
  ok("B1 " + ad + ": üç ayrı kişi birbirinin sınırına takılmaz (dakikalık, barkod, günlük)", r.every((s) => s === 200), r);
  ok("B1 " + ad + ": düz IPv4 ile aynı anahtar", (await cagir(e, "/off/4005900036650", "1.2.3.1")).s === 429, [...e.BARKOD_LIMIT.m.keys()]);
}
for (const [g, b] of [["::ffff:255.0.10.1", "255.0.10.1"], ["::ffff:ff00:a01", "255.0.10.1"], ["0000:0000:0000:0000:0000:FFFF:ff00:0a01", "255.0.10.1"], ["::ffff:1:2:3", "0:0:0:0::/64"], ["2001:db8::ffff:102:304", "2001:db8:0:0::/64"], ["64:ff9b::1.2.3.4", "64:ff9b:0:0::/64"]])
  ok("B1 agOnek " + g + " → " + b, agOnek(g) === b, agOnek(g));
{ const e = env({ BARKOD_LIMIT: lim(1) }), r = [];
  for (const ip of ["2001:db8:1:2::1", "2001:0DB8:1:2:ffff:0:1:2", "2001:db8:1:3::1"]) r.push((await cagir(e, "/off/4005900036650", ip)).s);
  ok("B1 olağan IPv6 yine /64 (kontrol)", r.join() === "200,429,200", r); }

// ---- S ----
const govde = (n) => { const bas = '{"image":"/9j/', son = '"}'; return bas + "A".repeat(n - bas.length - son.length) + son; };
const akis = (s) => { const b = new TextEncoder().encode(s); let i = 0; return new ReadableStream({ pull(c) { if (i >= b.length) return c.close(); c.enqueue(b.slice(i, (i += 65536))); } }); };
for (const [n, s] of [[BOY, 200], [BOY + 1, 413]]) {
  const b = govde(n);
  ok("S " + n + " bayt, Content-Length'li: " + s, (await oku(env(), "1.1.1.1", { body: b, headers: { "Content-Length": String(n) } })).s === s);
  ok("S " + n + " bayt, akış: " + s, (await oku(env(), "1.1.1.1", { body: akis(b), duplex: "half" })).s === s);
}

// /urun gövde sınırı 20.000 karakter (okundu, src/index.js); çok baytlı metinde bayt değil karakter sayılır.
for (const [n, s] of [[20000, 400], [20001, 413]]) for (const h of ["a", "ş"]) {
  const r = await cagir(env(), "/urun", "1.1.1.1", { method: "POST", body: '{"x":"' + h.repeat(n - 8) + '"}', headers: { "Content-Type": "application/json" } });
  ok("S /urun " + n + " karakter ('" + h + "'): " + s, r.s === s && (s !== 413 || r.j.error === "Metin çok uzun."), r);
}
// Beklenmeyen hatada yanıt, isteğin kendi kökenine CORS başlığı taşır; yoksa istemci hata iletisini okuyamaz.
{ const iki = "https://b.example", e = env({ ALLOWED_ORIGIN: ORIGIN + "," + iki, BARKOD_LIMIT: { limit: async () => { throw new Error("patladı"); } } });
  const r = await w.fetch(new Request("https://x.workers.dev/off/4005900036650", { headers: { Origin: iki, "CF-Connecting-IP": "1.1.1.1" } }), e);
  ok("S beklenmeyen hata: 500, ikinci izinli kökende de CORS başlığı, iç hata iletisi sızmaz", r.status === 500 && r.headers.get("Access-Control-Allow-Origin") === iki && !/patladı/.test(await r.text()), r.status); }

// ---- E ----
temizle(); GOOGLE = 0;
{ const e = env({ OCR_AY_TAVAN: "15", OCR_AG_GUN: "4" });
  const a = await Promise.all(Array.from({ length: 40 }, (_, i) => oku(e, "2001:db8:1:2::" + (i + 1).toString(16))));
  ok("E aynı /64'ten 40 eşzamanlı istek: 4 okuma, 36 kisi", GOOGLE === 4 && a.filter((x) => x.j.kod === "kisi").length === 36, { GOOGLE });
  const b = await Promise.all(Array.from({ length: 40 }, (_, i) => oku(e, "11.0.0." + i)));
  ok("E 40 ayrı ağdan eşzamanlı istek: tavan 15 aşılmaz", GOOGLE === 15 && sayi("ocr_ay") === 15 && b.filter((x) => x.j.kod === "tavan").length === 29, { GOOGLE, ay: sayi("ocr_ay") });
  const ag = sayi("ocr_ag"); await Promise.all(Array.from({ length: 10 }, (_, i) => oku(e, "12.0.0." + i)));
  ok("E dolu tavanda gelen 10 yeni ağın günlük hakkı harcanmaz", sayi("ocr_ag") === ag && GOOGLE === 15, { ag, sonra: sayi("ocr_ag") }); }

console.log(hata ? "\n" + hata + " HATA" : "\ntüm testler geçti");
process.exit(hata ? 1 : 0);
