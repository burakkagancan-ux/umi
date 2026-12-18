// Umi Premium kurucu sayacı (src/kurucu.js): GET /kurucu sayıyı verir, POST /kurucu/rc yalnız yetkili RevenueCat olayını, yalnız ömür boyu
// ürünü ve aynı olayı bir kez sayar. node worker/test_kurucu.mjs. D1 yerine gerçek SQLite (node:sqlite), test_olcum.mjs düzeni.
import { DatabaseSync } from "node:sqlite";
const KAYIT = []; console.error = (...a) => { KAYIT.push(a.join(" ")); };
import w from "./src/index.js";
let fail = 0;
const ok = (c, m, x) => { if (!c) { fail++; console.log("HATA", m, x === undefined ? "" : JSON.stringify(x)); } else console.log("ok  ", m); };
function d1() {
  const db = new DatabaseSync(":memory:");
  const st = (sql) => ({ args: [], bind(...a) { this.args = a; return this; },
    async all() { return { results: db.prepare(sql).all(...this.args) }; },
    async first() { return db.prepare(sql).get(...this.args) ?? null; },
    async run() { const r = db.prepare(sql).run(...this.args); return { meta: { changes: Number(r.changes) } }; } });
  return { db, prepare: st, batch: async (l) => { for (const s of l) await s.run(); return []; } };
}
const DB = d1(), GIZLI = "rc-" + "s".repeat(30);
const env = (o = {}) => ({ ALLOWED_ORIGIN: "https://burakkagancan-ux.github.io", URUNLER: DB, RC_WEBHOOK: GIZLI, ...o });
const al = (e) => w.fetch(new Request("https://x.workers.dev/kurucu"), e).then(async (r) => ({ s: r.status, j: await r.json() }));
const rc = (e, ev, yetki = "Bearer " + GIZLI) => w.fetch(new Request("https://x.workers.dev/kurucu/rc", { method: "POST", headers: { "Authorization": yetki, "Content-Type": "application/json" }, body: JSON.stringify({ event: ev }) }), e).then(async (r) => ({ s: r.status, j: await r.json() }));
const olay = (id, type = "NON_RENEWING_PURCHASE", product_id = "umi_omur_t1", environment = "PRODUCTION") => ({ id, type, product_id, environment });

let r = await al(env());
ok(r.s === 200 && r.j.satilan === 0, "başlangıçta 0", r);
r = await rc(env(), olay("e1")); ok(r.s === 200 && r.j.sayildi === true, "ömür boyu satın alma sayılır", r);
r = await rc(env(), olay("e1")); ok(r.j.sayildi === false, "aynı olay ikinci kez sayılmaz", r);
r = await rc(env(), olay("e2", "INITIAL_PURCHASE", "umi_omur_t2")); ok(r.j.sayildi === true, "INITIAL_PURCHASE + t2 sayılır", r);
r = await rc(env(), olay("e3", "INITIAL_PURCHASE", "umi_premium_yillik")); ok(r.j.sayildi === false, "abonelik sayılmaz", r);
r = await rc(env(), olay("e4", "RENEWAL", "umi_omur_t1")); ok(r.j.sayildi === false, "başka olay türü sayılmaz", r);
r = await rc(env(), olay("e5", "NON_RENEWING_PURCHASE", "umi_omur_t5")); ok(r.j.sayildi === false, "bilinmeyen kademe sayılmaz", r);
r = await rc(env(), olay("s1", "NON_RENEWING_PURCHASE", "umi_omur_t1", "SANDBOX")); ok(r.j.sayildi === false, "SANDBOX (TestFlight, App Review) sayılmaz", r);
r = await rc(env(), { id: "s2", type: "NON_RENEWING_PURCHASE", product_id: "umi_omur_t1" }); ok(r.j.sayildi === false, "ortamı yazmayan olay sayılmaz", r);
r = await rc(env(), olay("e6"), "Bearer yanlis"); ok(r.s === 401, "yanlış yetki 401", r);
r = await rc(env(), olay("e6"), ""); ok(r.s === 401, "yetkisiz 401", r);
r = await rc(env({ RC_WEBHOOK: "" }), olay("e7")); ok(r.s === 503, "gizli değer yoksa 503 (herkese açık sayaç şişirilemez)", r);
r = await rc(env(), { id: "", type: "NON_RENEWING_PURCHASE", product_id: "umi_omur_t1" }); ok(r.j.sayildi === false, "olay kimliği boşsa sayılmaz", r);
const bozuk = await w.fetch(new Request("https://x.workers.dev/kurucu/rc", { method: "POST", headers: { "Authorization": "Bearer " + GIZLI }, body: "{x" }), env());
ok(bozuk.status === 400, "bozuk gövde 400", bozuk.status);
r = await al(env()); ok(r.s === 200 && r.j.satilan === 2, "GET sayıyı verir (2)", r);
const p = await w.fetch(new Request("https://x.workers.dev/kurucu", { method: "POST" }), env()); ok(p.status === 405, "GET dışı 405", p.status);
r = await al(env({ URUNLER: undefined })); ok(r.s === 200 && r.j.satilan === null, "D1 yoksa satilan null (uydurma sayı yok)", r);
ok(DB.db.prepare("SELECT n FROM kurucu_say WHERE k = 1").get().n === 2, "sayaç satırı kurucu tablosuyla aynı (2)");
const sutun = DB.db.prepare("PRAGMA table_info(kurucu)").all().map((c) => c.name).join();
ok(sutun === "olay,urun,t", "tabloda kimlik/IP sütunu yok", sutun);
console.log(fail ? fail + " hata" : "kurucu: tamam"); process.exit(fail ? 1 : 0);
