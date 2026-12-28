// Umi Premium kurucu sayacı (src/kurucu.js): GET /kurucu sayıyı verir; POST /kurucu/apple yalnız Apple kök sertifikasına dek doğrulanan
// App Store bildirimini, yalnız ömür boyu ürünü, yalnız Production'ı ve aynı notificationUUID'yi bir kez sayar. node worker/test_kurucu.mjs
// Sertifika zinciri testte üretilir (kök P-384 → ara P-384 → yaprak P-256; anahtarlar her koşuda yeni). D1 yerine gerçek SQLite (node:sqlite).
import { DatabaseSync } from "node:sqlite";
const KAYIT = []; console.error = (...a) => { KAYIT.push(a.join(" ")); };
import w from "./src/index.js";
import { kurucu } from "./src/kurucu.js";
import { APPLE_KOK, appleDogrula, imzalamis, sertifika } from "./src/apple_jws.js";
let fail = 0;
const ok = (c, m, x) => { if (!c) { fail++; console.log("HATA", m, x === undefined ? "" : JSON.stringify(x)); } else console.log("ok  ", m); };
function d1() {
  const db = new DatabaseSync(":memory:");
  const st = (sql) => ({ args: [], bind(...a) { this.args = a; return this; },
    async all() { return { results: db.prepare(sql).all(...this.args) }; },
    async first() { return db.prepare(sql).get(...this.args) ?? null; },
    async run() { const r = db.prepare(sql).run(...this.args); return { meta: { changes: Number(r.changes) } }; } });
  return { db, prepare: st, batch: async (l) => { const r = []; for (const s of l) r.push(await s.run()); return r; } };
}

// --- DER ve sertifika üretimi (yalnız test) ---
const der = (tur, ...ic) => { const g = Buffer.concat(ic.map((x) => Buffer.from(x))), n = g.length; return Buffer.concat([Buffer.from(n < 128 ? [tur, n] : n < 256 ? [tur, 0x81, n] : [tur, 0x82, n >> 8, n & 255]), g]); };
const oid = (s) => { const p = s.split(".").map(Number), l = [p[0] * 40 + p[1], ...p.slice(2)], b = []; for (let n of l) { const k = [n & 127]; while ((n = Math.floor(n / 128))) k.unshift((n & 127) | 128); b.push(...k); } return der(6, b); };
const ad = (s) => der(0x30, der(0x31, der(0x30, oid("2.5.4.3"), der(0x0c, Buffer.from(s)))));
const zaman = (y) => der(0x17, Buffer.from(String(y).slice(2) + "0101000000Z"));
const tamsayi = (b) => { let i = 0; while (i < b.length - 1 && !b[i]) i++; b = b.subarray(i); return der(2, b[0] & 128 ? [0] : [], b); };
const anahtar = (egri) => crypto.subtle.generateKey({ name: "ECDSA", namedCurve: egri }, true, ["sign", "verify"]);
const YAPRAK = "1.2.840.113635.100.6.11.1", ARA = "1.2.840.113635.100.6.2.1";
async function sert({ kim, veren, k, imzaci, uz = [], ca = false, bas = 2024, son = 2036 }) {
  const alg = der(0x30, oid("1.2.840.10045.4.3.3")), spki = Buffer.from(await crypto.subtle.exportKey("spki", k.publicKey));
  const u = [...(ca ? [der(0x30, oid("2.5.29.19"), der(1, [255]), der(4, der(0x30, der(1, [255]))))] : []), ...uz.map((x) => der(0x30, oid(x), der(4, der(5))))];
  const tbs = der(0x30, der(0xa0, der(2, [2])), der(2, [7]), alg, ad(veren), der(0x30, zaman(bas), zaman(son)), ad(kim), spki, ...(u.length ? [der(0xa3, der(0x30, ...u))] : []));
  const h = Buffer.from(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-384" }, imzaci.privateKey, tbs)), y = h.length / 2;
  return der(0x30, tbs, alg, der(3, [0], der(0x30, tamsayi(h.subarray(0, y)), tamsayi(h.subarray(y))))).toString("base64");
}
const K = await anahtar("P-384"), AK = await anahtar("P-384"), YK = await anahtar("P-256");
const kok = await sert({ kim: "Kok", veren: "Kok", k: K, imzaci: K, ca: true });
const ara = await sert({ kim: "Ara", veren: "Kok", k: AK, imzaci: K, ca: true, uz: [ARA] });
const yaprak = await sert({ kim: "Yaprak", veren: "Ara", k: YK, imzaci: AK, uz: [YAPRAK] });
const u64 = (x) => Buffer.from(x).toString("base64url");
async function jws(yuk, { x5c = [yaprak, ara, kok], k = YK, alg = "ES256" } = {}) {
  const g = u64(JSON.stringify({ alg, x5c })) + "." + u64(JSON.stringify(yuk));
  return g + "." + u64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k.privateKey, Buffer.from(g)));
}

// --- Doğrulayıcı ---
const T = Date.parse("2026-12-28T12:00:00Z"), YUK = { a: 1, signedDate: T };
{ const s = sertifika(Uint8Array.from(Buffer.from(APPLE_KOK, "base64")));
  ok(s.ca && new Date(s.son).toISOString().startsWith("2039-04-30") && await imzalamis(s, s), "gömülü Apple kökü okunur ve kendi imzasını taşır"); }
ok((await appleDogrula(await jws(YUK), kok))?.a === 1, "geçerli zincir ve imza: yük döner");
ok(await appleDogrula(await jws(YUK)) === null, "kendi üretilen kök Apple kökü yerine geçmez");
{ const j = (await jws(YUK)).split("."); j[1] = u64(JSON.stringify({ a: 2, signedDate: T })); ok(await appleDogrula(j.join("."), kok) === null, "yük değişince imza tutmaz"); }
ok(await appleDogrula(await jws(YUK, { k: await anahtar("P-256") }), kok) === null, "başka anahtarla imza reddedilir");
{ const K2 = await anahtar("P-384"), a2 = await sert({ kim: "Ara", veren: "Kok", k: AK, imzaci: K2, ca: true, uz: [ARA] }), kok2 = await sert({ kim: "Kok", veren: "Kok", k: K2, imzaci: K2, ca: true });
  ok(await appleDogrula(await jws(YUK, { x5c: [yaprak, a2, kok2] }), kok) === null, "aynı adlı sahte kökün zinciri reddedilir"); }
for (const [m, o] of [["yaprakta Apple uzantısı yok", { y: { uz: [] } }], ["arada Apple uzantısı yok", { a: { uz: [] } }], ["ara CA değil", { a: { ca: false } }], ["yaprağın süresi dolmuş", { y: { son: 2025 } }], ["ara henüz geçerli değil", { a: { bas: 2030 } }], ["yaprağın vereni başka ad", { y: { veren: "Baska" } }]]) {
  const a = await sert({ kim: "Ara", veren: "Kok", k: AK, imzaci: K, ca: true, uz: [ARA], ...o.a }), y = await sert({ kim: "Yaprak", veren: "Ara", k: YK, imzaci: AK, uz: [YAPRAK], ...o.y });
  ok(await appleDogrula(await jws(YUK, { x5c: [y, a, kok] }), kok) === null, m + ": reddedilir");
}
ok(await appleDogrula(await jws(YUK, { x5c: [yaprak, ara] }), kok) === null, "iki sertifikalı zincir reddedilir");
ok(await appleDogrula(await jws(YUK, { alg: "none" }), kok) === null, "alg none reddedilir");
for (const x of [undefined, null, 5, "", "a.b", "a.b.c", "....", u64("{}") + "." + u64("{}") + ".AA"]) ok(await appleDogrula(x, kok) === null, "bozuk girdi istisnasız null: " + String(x).slice(0, 12));

// --- Uç nokta ---
const DB = d1(), env = (o = {}) => ({ ALLOWED_ORIGIN: "https://burakkagancan-ux.github.io", URUNLER: DB, ...o });
const al = (e) => w.fetch(new Request("https://x.workers.dev/kurucu"), e).then(async (r) => ({ s: r.status, j: await r.json() }));
await al(env());   // tablolar kurulur
const R = (s, j) => ({ s, j });
const gonder = (govde, e = env(), k = kok, m = "POST") => kurucu(new Request("https://x.workers.dev/kurucu/apple", { method: m, ...(m === "POST" ? { body: govde } : {}) }), e, R, "/kurucu/apple", async (x) => x.URUNLER, k);
const PAKET = "com.burakkagancan.umi";
const bildirim = async (id, { urun = "umi_omur_t1", tur = "ONE_TIME_CHARGE", d = {}, i = {}, is = {} } = {}) => JSON.stringify({ signedPayload: await jws({ notificationType: tur, notificationUUID: id, version: "2.0", signedDate: T,
  data: { bundleId: PAKET, environment: "Production", ...d, signedTransactionInfo: await jws({ bundleId: PAKET, environment: "Production", productId: urun, transactionId: "20001", signedDate: T, ...i }, is) } }) });

let r = await al(env()); ok(r.s === 200 && r.j.satilan === 0, "başlangıçta 0", r);
const b1 = await bildirim("n1");
r = await gonder(b1); ok(r.s === 200 && r.j.sayildi === true, "ömür boyu satın alma sayılır", r);
r = await gonder(b1); ok(r.s === 200 && r.j.sayildi === false, "aynı notificationUUID ikinci kez sayılmaz", r);
r = await gonder(await bildirim("n2", { urun: "umi_omur_t2" })); ok(r.j.sayildi === true, "t2 sayılır", r);
for (const [m, id, o] of [["abonelik", "n3", { urun: "umi_premium_yillik" }], ["bilinmeyen kademe", "n4", { urun: "umi_omur_t5" }], ["iade", "n5", { tur: "REFUND" }], ["deneme bildirimi", "n6", { tur: "TEST" }],
  ["Sandbox bildirimi", "n7", { d: { environment: "Sandbox" } }], ["Sandbox işlemi", "n8", { i: { environment: "Sandbox" } }], ["başka uygulamanın bildirimi", "n9", { d: { bundleId: "com.baska" } }],
  ["başka uygulamanın işlemi", "n10", { i: { bundleId: "com.baska" } }], ["Aile Paylaşımı", "n11", { i: { inAppOwnershipType: "FAMILY_SHARED" } }], ["kimliksiz bildirim", "", {}]]) {
  r = await gonder(await bildirim(id, o)); ok(r.s === 200 && r.j.sayildi === false, m + " sayılmaz, 200 (Apple yeniden denemesin)", r);
}
r = await gonder(await bildirim("n12", { is: { k: await anahtar("P-256") } })); ok(r.s === 401, "içteki işlemin imzası tutmazsa 401", r);
r = await gonder(b1, env(), APPLE_KOK); ok(r.s === 401, "Apple köküne dayanmayan bildirim 401", r);
r = await gonder(JSON.stringify({ signedPayload: "x" })); ok(r.s === 401, "imzasız yük 401", r);
r = await gonder("{x"); ok(r.s === 400, "bozuk gövde 400", r);
r = await gonder("", env(), kok, "GET"); ok(r.s === 405, "POST dışı 405", r);
r = await gonder(b1, env({ URUNLER: undefined })); ok(r.s === 503, "D1 yoksa 503 (Apple yeniden dener)", r);
{ const s = await w.fetch(new Request("https://x.workers.dev/kurucu/apple", { method: "POST", body: b1 }), env()); ok(s.status === 401, "Worker yolu bağlı ve Apple kökünü kullanır", s.status); }
{ const s = await w.fetch(new Request("https://x.workers.dev/kurucu/rc", { method: "POST", body: "{}" }), env({ RC_WEBHOOK: "x".repeat(33) })); ok(s.status >= 400, "eski RevenueCat ucu kapalı", s.status); }
r = await al(env()); ok(r.s === 200 && r.j.satilan === 2, "GET sayıyı verir (2)", r);
const p = await w.fetch(new Request("https://x.workers.dev/kurucu", { method: "POST" }), env()); ok(p.status === 405, "GET dışı 405", p.status);
r = await al(env({ URUNLER: undefined })); ok(r.s === 200 && r.j.satilan === null, "D1 yoksa satilan null (uydurma sayı yok)", r);
ok(DB.db.prepare("SELECT n FROM kurucu_say WHERE k = 1").get().n === 2, "sayaç satırı kurucu tablosuyla aynı (2)");
const sutun = DB.db.prepare("PRAGMA table_info(kurucu)").all().map((c) => c.name).join();
ok(sutun === "olay,urun,t" && !JSON.stringify(DB.db.prepare("SELECT * FROM kurucu").all()).includes("20001"), "tabloda kimlik/IP sütunu ve işlem kimliği yok", sutun);
console.log(fail ? fail + " hata" : "kurucu: tamam"); process.exit(fail ? 1 : 0);
