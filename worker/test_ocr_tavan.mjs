// C-19 aylık Google tavanı Worker testi: node worker/test_ocr_tavan.mjs
// D1 yerine gerçek SQLite (node:sqlite), test_olcum.mjs ile aynı düzen. Google (fetch) taklit edilir ve her çağrı sayılır.
// Denetlenen: tavan dolunca Google'a hiç istek gitmez; sayaç ay (Pasifik saati) değişince sıfırlanır; eşzamanlı isteklerde tavan aşılmaz;
// tavan tanımlı ama geçersizse ya da D1 yoksa/çöktüyse Google'a gidilmez; tavan tanımlı değilse eski davranış; yönetim görünümü sayıyı verir.
import { DatabaseSync } from "node:sqlite";
const KAYIT = []; console.error = (...a) => { KAYIT.push(a.join(" ")); };
import w from "./src/index.js";
import { ocrAy } from "./src/yonetim.js";
const ORIGIN = "https://burakkagancan-ux.github.io";
let fail = 0;
const ok = (c, m, x) => { if (!c) { fail++; console.log("HATA", m, x === undefined ? "" : JSON.stringify(x)); } else console.log("ok  ", m); };
// Eşzamanlılık: her deyim gerçek D1 gibi tek tek ve sırayla işlenir, ama araya await girer (iki istek aynı anda kritik bölgeye ulaşır)
function d1() {
  const db = new DatabaseSync(":memory:");
  const st = (sql) => ({ args: [], bind(...a) { this.args = a; return this; },
    async all() { await null; return { results: db.prepare(sql).all(...this.args) }; },
    async first() { await null; return db.prepare(sql).get(...this.args) ?? null; },
    async run() { await null; const r = db.prepare(sql).run(...this.args); return { meta: { changes: Number(r.changes) } }; } });
  return { db, prepare: st, batch: async (l) => { for (const s of l) await s.run(); return []; } };
}
let google = 0, simdi = Date.parse("2026-12-15T12:00:00Z");
Date.now = () => simdi;
globalThis.fetch = async () => { google++; return new Response(JSON.stringify({ responses: [{ fullTextAnnotation: { text: "Su, şeker" } }] }), { status: 200 }); };
const DB = d1();
const ANAHTAR = "k".repeat(40);
const sinirsiz = { limit: async () => ({ success: true }) };
const env = (o = {}) => ({ VISION_KEY: "k", ALLOWED_ORIGIN: ORIGIN, IP_LIMIT: sinirsiz, GLOBAL_LIMIT: sinirsiz, URUNLER: DB, YONETIM_ANAHTARI: ANAHTAR, ...o });
const img = "/9j/" + "A".repeat(200);
const oku = (e) => w.fetch(new Request("https://x.workers.dev/", { method: "POST", headers: { "Content-Type": "application/json", "Origin": ORIGIN, "CF-Connecting-IP": "1.2.3.4" }, body: JSON.stringify({ image: img }) }), e)
  .then(async (r) => ({ s: r.status, j: await r.json().catch(() => ({})), cors: r.headers.get("Access-Control-Allow-Origin") }));
const sayac = (ay) => (DB.db.prepare("SELECT n FROM ocr_ay WHERE ay = ?").get(ay) || { n: 0 }).n;

// Ay hesabı: Pasifik saati (Google faturası); yaz/kış saati geçişinde de doğru ay
ok(ocrAy(Date.parse("2026-12-01T07:59:00Z")) === "2026-11" && ocrAy(Date.parse("2026-12-01T08:00:00Z")) === "2026-12", "ay sınırı kışın UTC 08:00 (PST)");
ok(ocrAy(Date.parse("2026-07-01T06:59:00Z")) === "2026-06" && ocrAy(Date.parse("2026-07-01T07:00:00Z")) === "2026-07", "ay sınırı yazın UTC 07:00 (PDT)");

// 1) Tavan 3: üç okuma Google'a gider, dördüncü gitmez
{ const e = env({ OCR_AY_TAVAN: "3" }); google = 0;
  const r = [];
  for (let i = 0; i < 4; i++) r.push(await oku(e));
  ok(r.slice(0, 3).every((x) => x.s === 200 && x.j.text === "Su, şeker"), "tavan altı: üç okuma başarılı");
  ok(r[3].s === 503 && r[3].j.kod === "tavan" && typeof r[3].j.error === "string" && r[3].j.error.length > 10, "tavan dolu: 503 + kod tavan", r[3]);
  ok(r[3].cors === ORIGIN, "tavan yanıtında CORS başlığı var (tarayıcı gövdeyi okuyabilsin)");
  ok(google === 3, "tavan dolunca Google'a istek gitmedi (3 çağrı)", google);
  ok(sayac("2026-12") === 3, "sayaç tavanda kalır, aşmaz", sayac("2026-12"));
  for (let i = 0; i < 5; i++) await oku(e);
  ok(google === 3 && sayac("2026-12") === 3, "tavan doluyken art arda istekler de gitmez");
  ok(KAYIT.some((k) => JSON.parse(k).olay === "tavan_doldu"), "tavan_doldu kaydı yazıldı"); }

// 2) Ay değişince sayaç baştan (Pasifik saatiyle 1 Ocak 00:00 = UTC 08:00)
{ const e = env({ OCR_AY_TAVAN: "3" }); simdi = Date.parse("2027-01-01T07:59:00Z"); google = 0;
  ok((await oku(e)).s === 503 && google === 0, "UTC'de yeni ay ama Pasifik'te hâlâ aralık: tavan dolu");
  simdi = Date.parse("2027-01-01T08:00:00Z");
  ok((await oku(e)).s === 200 && google === 1 && sayac("2027-01") === 1, "Pasifik'te yeni ay: sayaç 1'den başlar");
  ok(sayac("2026-12") === 3, "önceki ayın sayısı değişmedi"); }

// 3) Eşzamanlı istekler: tavan 2, aynı anda 6 istek → yalnız 2'si Google'a
{ simdi = Date.parse("2027-02-10T12:00:00Z"); const e = env({ OCR_AY_TAVAN: "2" }); google = 0;
  const r = await Promise.all(Array.from({ length: 6 }, () => oku(e)));
  ok(r.filter((x) => x.s === 200).length === 2 && r.filter((x) => x.s === 503).length === 4 && google === 2 && sayac("2027-02") === 2, "eşzamanlı 6 istek: 2 okuma, 4 tavan", r.map((x) => x.s)); }

// 4) Tavan değeri yükseltilince aynı ay sürer
{ const e = env({ OCR_AY_TAVAN: "4" }); google = 0;
  ok((await oku(e)).s === 200 && (await oku(e)).s === 200 && (await oku(e)).s === 503 && google === 2 && sayac("2027-02") === 4, "tavan 2 → 4: iki okuma daha"); }

// 5) Tavan tanımlı ama geçersiz: Google'a gidilmez (fatura sınırı önce)
for (const v of ["", "abc", "0", "-5", "2.5", "1e3x"]) {
  simdi = Date.parse("2027-03-10T12:00:00Z"); google = 0; KAYIT.length = 0;
  const r = await oku(env({ OCR_AY_TAVAN: v }));
  ok(r.s === 503 && r.j.kod === "gecici" && google === 0 && KAYIT.some((k) => JSON.parse(k).olay === "tavan_gecersiz"), "geçersiz tavan " + JSON.stringify(v) + ": Google'a gidilmez, kod gecici (ay doldu denmez)", r);
}
ok(sayac("2027-03") === 0, "geçersiz tavanda sayaç yazılmaz");

// 6) Tavan tanımlı, D1 yok ya da çöktü: Google'a gidilmez
{ google = 0; KAYIT.length = 0; const e = env({ OCR_AY_TAVAN: "1000" }); delete e.URUNLER;
  const r = await oku(e);
  ok(r.s === 503 && r.j.kod === "gecici" && google === 0 && KAYIT.some((k) => JSON.parse(k).olay === "tavan_d1_yok"), "D1 yok: Google'a gidilmez, kod gecici", r); }
{ google = 0; KAYIT.length = 0;
  const bozuk = { prepare() { throw new Error("D1 çöktü"); }, batch: async () => { throw new Error("D1 çöktü"); } };
  const r = await oku(env({ OCR_AY_TAVAN: "1000", URUNLER: bozuk }));
  ok(r.s === 503 && r.j.kod === "gecici" && google === 0 && KAYIT.some((k) => JSON.parse(k).olay === "tavan_d1_hata"), "D1 çöktü: Google'a gidilmez, kod gecici", r); }

// 7) Tavan tanımlı değil (yerel geliştirme, eski davranış): sayılmaz, okunur
{ simdi = Date.parse("2027-04-10T12:00:00Z"); google = 0; const e = env(); delete e.OCR_AY_TAVAN;
  const r = await oku(e);
  ok(r.s === 200 && google === 1 && sayac("2027-04") === 0, "tavan tanımsız: eski davranış, sayaç yok"); }

// 8) Tavana yalnız Google'a gidecek istek sayılır: geçersiz istek (biçim, köken, boyut) sayacı artırmaz
{ simdi = Date.parse("2027-05-10T12:00:00Z"); google = 0; const e = env({ OCR_AY_TAVAN: "5" });
  const r1 = await w.fetch(new Request("https://x.workers.dev/", { method: "POST", headers: { "Origin": ORIGIN, "CF-Connecting-IP": "1.2.3.4" }, body: JSON.stringify({ image: "SGVsbG8".repeat(30) }) }), e);
  const r2 = await w.fetch(new Request("https://x.workers.dev/", { method: "POST", headers: { "Origin": "https://evil.example", "CF-Connecting-IP": "1.2.3.4" }, body: JSON.stringify({ image: img }) }), e);
  ok(r1.status === 415 && r2.status === 403 && sayac("2027-05") === 0 && google === 0, "geçersiz istekler sayılmaz"); }

// 9) Yönetim görünümü bu ayın sayısını ve tavanı verir
{ simdi = Date.parse("2026-12-20T12:00:00Z");
  const r = await w.fetch(new Request("https://x.workers.dev/yonetim/api/olcum", { headers: { Authorization: "Bearer " + ANAHTAR } }), env({ OCR_AY_TAVAN: "3" }));
  const j = await r.json();
  ok(r.status === 200 && j.ocr && j.ocr.ay === "2026-12" && j.ocr.n === 3 && j.ocr.tavan === 3, "yönetim: bu ay 3 / tavan 3", j.ocr);
  const r2 = await w.fetch(new Request("https://x.workers.dev/yonetim/api/olcum", { headers: { Authorization: "Bearer " + ANAHTAR } }), env());
  ok((await r2.json()).ocr.tavan === null, "yönetim: tavan tanımsızsa null");
  for (const v of ["", "0", "abc", "2.5"]) {
    const r3 = await w.fetch(new Request("https://x.workers.dev/yonetim/api/olcum", { headers: { Authorization: "Bearer " + ANAHTAR } }), env({ OCR_AY_TAVAN: v }));
    ok((await r3.json()).ocr.tavan === "gecersiz", "yönetim: geçersiz tavan " + JSON.stringify(v) + " \"gecersiz\" (okuma kapalı; tanımsızla karışmaz)");
  } }

// 10) Google hata verse de ayrılan yer geri verilmez (tavan muhafazakâr; hata döngüsü faturayı aşamaz)
{ simdi = Date.parse("2027-06-10T12:00:00Z"); const e = env({ OCR_AY_TAVAN: "2" }); const eski = globalThis.fetch; google = 0;
  globalThis.fetch = async () => { google++; return new Response(JSON.stringify({ error: { message: "x" } }), { status: 500 }); };
  const r = [await oku(e), await oku(e), await oku(e)];
  globalThis.fetch = eski;
  ok(r[0].s === 502 && r[1].s === 502 && r[2].s === 503 && google === 2 && sayac("2027-06") === 2, "Google hatası da sayılır, üçüncü istek tavanda", r.map((x) => x.s)); }

// 11) Kayıtta içerik, IP yok
ok(!KAYIT.some((k) => /1\.2\.3\.4|Su, şeker/.test(k)), "kayıtlarda IP ve okunan metin yok");

console.log(fail ? `\n${fail} HATA` : "\ntüm testler geçti");
process.exit(fail ? 1 : 0);
