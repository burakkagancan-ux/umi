// Worker sağlamlık kabul testi (denetim W-01, W-02, W-03, W-04, W-11, W-12, W-14, W-15, TB-kod-500): node worker/test_saglamlik.mjs
// Sınayan ajan yazdı; worker/src okunmadı. Kara kutu: fetch işleyicisine istek verilir, yanıt ve dış çağrılar (OFF, Google, KV,
// hız sınırı, önbellek) sayılır. D1 yerine gerçek SQLite (node:sqlite), öteki worker testleriyle aynı düzen.
// Süre payları (seçildi, doğrulanmadı): 10-60 sn'lik zamanlayıcılar 100 kat kısaltılır (Google'ın 20 sn'si 200 ms olur); OFF'un 3 sn'si gerçek.
// SAGLAMLIK_BOZ=1: koruma denetimlerinde (kor) beklenen değer bilerek yanlış verilir; hepsi düşmelidir (denetimin canlılığı).
import { DatabaseSync } from "node:sqlite";

const BOZ = process.env.SAGLAMLIK_BOZ === "1";
const KAYIT = []; console.error = (...a) => { KAYIT.push(a.join(" ")); };
let YAKALANMAYAN = 0; process.on("unhandledRejection", () => { YAKALANMAYAN++; });

// ---- zamanlayıcılar ----
const gercekST = globalThis.setTimeout.bind(globalThis);
const kisalt = (ms) => (ms >= 10_000 && ms <= 60_000 ? ms / 100 : ms);
globalThis.setTimeout = (f, ms, ...a) => gercekST(f, kisalt(ms), ...a);
AbortSignal.timeout = (ms) => { const c = new AbortController(); gercekST(() => c.abort(new DOMException("süre doldu", "TimeoutError")), kisalt(ms)); return c.signal; };
const bekle = (ms) => new Promise((r) => gercekST(r, ms));

// ---- önbellek taklidi (caches.default) ----
const ONBELLEK = new Map();
const anahtarUrl = (k) => (typeof k === "string" ? k : k.url);
const onbellek = {
  async match(k) { const v = ONBELLEK.get(anahtarUrl(k)); return v ? v.clone() : undefined; },
  async put(k, r) { if (/no-store/i.test(r.headers.get("Cache-Control") || "")) return; ONBELLEK.set(anahtarUrl(k), new Response(await r.arrayBuffer(), r)); },
  async delete(k) { return ONBELLEK.delete(anahtarUrl(k)); },
};
globalThis.caches = { default: onbellek, open: async () => onbellek };

// ---- dış istek taklidi ----
let GOOGLE = 0, OFF = [];
let googleYanit, offYanit;
const asili = (signal) => new Promise((_, red) => { if (!signal) return; if (signal.aborted) return red(signal.reason); signal.addEventListener("abort", () => red(signal.reason), { once: true }); });
const gecikmeli = (ms, signal, deger) => Promise.race([bekle(ms).then(() => (typeof deger === "function" ? deger() : deger)), asili(signal)]);
const json = (b, status = 200) => new Response(typeof b === "string" ? b : JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
// 200 başlık gelir, gövdenin yarısı gelir, gerisi hiç gelmez; istek iptal edilince gövde okuması da hata verir (gerçek fetch gibi)
const yarimAsili = (signal) => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"responses":[{"fullTextAnno'));
  const bitir = () => { try { c.error(signal.reason); } catch {} }; if (signal?.aborted) bitir(); else signal?.addEventListener("abort", bitir, { once: true }); } }), { status: 200 });
globalThis.fetch = async (girdi, opt = {}) => {
  const url = anahtarUrl(girdi), signal = opt.signal || girdi.signal;
  const m = /world\.open(food|beauty|products)facts\.org\/api\/v\d+\/product\/(\d+)/.exec(url);
  if (m) { OFF.push({ db: m[1], kod: m[2] }); return offYanit(m[1], m[2], signal); }
  if (/googleapis\.com/.test(url)) { GOOGLE++; return googleYanit(signal); }
  throw new Error("beklenmeyen dış adres: " + url);
};
const YAZI = () => json({ responses: [{ fullTextAnnotation: { text: "Su, şeker" } }] });
const URUN = (db, kod) => json({ status: 1, product: { code: kod, product_name: "ad-" + db, brands: "M", lang: "tr", ingredients_text_tr: "su, şeker", ingredients_text: "su, şeker" } });
const YOK = () => json({ status: 0 });
googleYanit = YAZI; offYanit = YOK;

// ---- D1, KV, sınır ----
function d1() {
  const db = new DatabaseSync(":memory:");
  const st = (sql) => ({ args: [], bind(...a) { this.args = a; return this; },
    async all() { return { results: db.prepare(sql).all(...this.args) }; },
    async first() { return db.prepare(sql).get(...this.args) ?? null; },
    async run() { const r = db.prepare(sql).run(...this.args); return { meta: { changes: Number(r.changes) } }; },
    batchRun() { const q = db.prepare(sql); if (/RETURNING/.test(sql)) return { results: q.all(...this.args), meta: {} }; const r = q.run(...this.args); return { results: [], meta: { changes: Number(r.changes) } }; } });
  return { db, prepare: st, batch: async (l) => { db.exec("BEGIN"); try { const r = []; for (const s of l) r.push(s.batchRun()); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; } } };
}
// Tek veritabanı: Worker tabloları süreç başına bir kez kurar
const DB = d1();
const sql = (q, ...a) => { try { return DB.db.prepare(q).all(...a); } catch { return []; } };
const temizle = () => { for (const t of ["ocr_ay", "ocr_ag"]) sql("DELETE FROM " + t); };
const kv = () => { const m = new Map(), c = { get: 0, list: 0, put: 0 }; return { m, c,
  get: async (k) => { c.get++; return m.get(k) ?? null; }, put: async (k, v) => { c.put++; m.set(k, v); },
  list: async ({ prefix = "" } = {}) => { c.list++; return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; } }; };
const lim = (n) => { const m = new Map(), cagri = []; return { cagri, limit: async ({ key } = {}) => { cagri.push(key); m.set(key, (m.get(key) || 0) + 1); return { success: m.get(key) <= n }; } }; };
const ORIGIN = "https://burakkagancan-ux.github.io";
const ANAHTAR = "k".repeat(40), TUZ = "t".repeat(40), RC = "rc-" + "s".repeat(30);
const SINIRLAR = ["IP_LIMIT", "GLOBAL_LIMIT", "SAYAC_LIMIT", "OLCUM_LIMIT", "BARKOD_LIMIT", "ARANAN_LIMIT"];
const env = (o = {}) => ({ VISION_KEY: "k", ALLOWED_ORIGIN: ORIGIN, URUNLER: DB, SAYAC: kv(), YONETIM_ANAHTARI: ANAHTAR, RC_WEBHOOK: RC,
  ...Object.fromEntries(SINIRLAR.map((s) => [s, lim(1e9)])), ...o });

// ---- istek ----
let w = (await import("./src/index.js")).default;
async function cagir(e, yol, { method = "GET", body, ip = "1.2.3.4", origin = ORIGIN, h = {} } = {}) {
  const basliklar = { "CF-Connecting-IP": ip, ...(origin ? { Origin: origin } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...h };
  const r = new Request("https://x.workers.dev" + yol, { method, headers: basliklar, body, ...(body instanceof ReadableStream ? { duplex: "half" } : {}) });
  const bekleyen = [], ctx = { waitUntil: (p) => bekleyen.push(Promise.resolve(p).catch(() => {})), passThroughOnException() {} };
  const t0 = performance.now();
  let son;
  const is = (async () => { const res = await w.fetch(r, e, ctx); const txt = await res.text(); let j = null; try { j = JSON.parse(txt); } catch {} return { s: res.status, j: j || {}, txt, h: res.headers }; })()
    .catch((x) => ({ s: "FIRLATTI", j: {}, txt: String(x), h: new Headers() }));
  son = await Promise.race([is, new Promise((r2) => { gercekST(() => r2({ s: "ASKIDA", j: {}, txt: "8 sn'de yanıt yok", h: new Headers() }), 8000).unref(); })]);
  son.ms = Math.round(performance.now() - t0);
  await Promise.race([Promise.all(bekleyen), bekle(100)]);
  return son;
}
const IMG = "/9j/" + "A".repeat(200);
const oku = (e, o = {}) => cagir(e, "/", { method: "POST", body: JSON.stringify({ image: IMG }), ...o });

// ---- denetim ----
const SAYIM = new Map();
function ok(kr, ad, kosul, bilgi) {
  const s = SAYIM.get(kr) || { kosan: 0, dusen: 0 }; SAYIM.set(kr, s); s.kosan++;
  if (!kosul) { s.dusen++; console.log("HATA", kr, ad, bilgi === undefined ? "" : JSON.stringify(bilgi).slice(0, 300)); } else console.log("ok  ", kr, ad);
}
// Koruma: bugün de geçmesi beklenen davranış. BOZ kipinde beklenen yerine inandırıcı yanlış değer konur.
const kor = (kr, ad, gercek, beklenen, bozuk) => ok(kr, "[koruma] " + ad, JSON.stringify(gercek) === JSON.stringify(BOZ ? bozuk : beklenen), { gercek });
const kodVar = (r) => typeof r.j.kod === "string" && r.j.kod.length > 0;

// EAN-13 üretici (869 öneki, geçerli kontrol hanesi): her durum ayrı barkod
let sira = 0;
const barkod = () => { const g = "869" + String(++sira).padStart(9, "0"); const t = [...g].reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0); return g + ((10 - (t % 10)) % 10); };

async function w01() {
  const K = "W-01";
  const HATALAR = {
    "503": () => json("Service Unavailable", 503),
    "429": () => json({ status: 0 }, 429),
    "ağ hatası": () => { throw new TypeError("fetch failed"); },
    "süre aşımı": (s) => asili(s),
    "bozuk JSON": () => json('{"status":1,"prod', 200),
  };
  // Her hata türü: (a) üçü de hata (b) yalnız biri hata, öteki ikisi "yok"
  const durumlar = [];
  for (const [ad, h] of Object.entries(HATALAR)) {
    durumlar.push([ad + ", üçü de", () => true, h]);
    for (const hatali of ["food", "beauty", "products"]) durumlar.push([ad + ", yalnız " + hatali, (db) => db === hatali, h]);
  }
  // süre aşımı durumları 3 sn sürer: hepsi birlikte koşar. Barkod başına taklit.
  const plan = new Map(durumlar.map((d) => [barkod(), d]));
  offYanit = (db, kod, signal) => { const d = plan.get(kod); return d && d[1](db) ? d[2](signal) : YOK(); };
  ONBELLEK.clear();
  const e = env();
  const sonuc = await Promise.all([...plan.keys()].map(async (kod) => ({ kod, r: await cagir(e, "/off/" + kod) })));
  for (const { kod, r } of sonuc) ok(K, plan.get(kod)[0] + ": 503 kod off_hata", r.s === 503 && r.j.kod === "off_hata", { s: r.s, g: r.txt });
  ok(K, "hatalı yanıtlar önbelleğe yazılmadı", ONBELLEK.size === 0, { onbellek: ONBELLEK.size });
  ok(K, "503 yanıtında CORS başlığı var", sonuc.every((x) => x.r.s === 503 && x.r.h.get("Access-Control-Allow-Origin") === ORIGIN), sonuc.map((x) => x.r.s).slice(0, 5));
  // Üst kaynak düzelince: aynı barkod OFF'a yeniden gider ve ürünü döndürür
  offYanit = (db, kod) => (db === "food" ? URUN(db, kod) : YOK());
  const duzelen = sonuc.filter((x) => /üçü de|yalnız food/.test(plan.get(x.kod)[0]));
  for (const { kod } of duzelen) {
    OFF = []; const r = await cagir(e, "/off/" + kod);
    ok(K, plan.get(kod)[0] + ": düzelince OFF'a yeniden gider, ürün döner", OFF.some((c) => c.kod === kod && c.db === "food") && r.s === 200 && r.j.bulundu === true && r.j.db === "food", { off: OFF.length, s: r.s, g: r.txt });
  }
  // Hepsi "yok": 200 bulundu:false ve önbellek
  for (const [ad, y] of [["status 0", YOK], ["404", () => json({ status: 0 }, 404)]]) {
    ONBELLEK.clear(); offYanit = y; const kod = barkod();
    const r = await cagir(e, "/off/" + kod); OFF = []; const r2 = await cagir(e, "/off/" + kod);
    kor(K, "hepsi " + ad + ": 200 bulundu:false", [r.s, r.j.bulundu], [200, false], [503, false]);
    kor(K, "hepsi " + ad + ": önbellekten, OFF'a ikinci istek yok", [r2.s, r2.j.bulundu, OFF.length], [200, false, 0], [200, false, 3]);
  }
  // Biri hata, biri buldu: ürün döner
  offYanit = (db, kod) => (db === "beauty" ? URUN(db, kod) : db === "food" ? json("x", 503) : YOK());
  const r = await cagir(e, "/off/" + barkod());
  kor(K, "gıda 503 ama kozmetik buldu: 200 ürün", [r.s, r.j.bulundu, r.j.db], [200, true, "beauty"], [503, undefined, undefined]);
}

async function w02() {
  const K = "W-02";
  const e = env();
  // plan: db → { ms, var } ; var yoksa "yok", ms Infinity askıda
  const kos = async (plan) => {
    ONBELLEK.clear();
    offYanit = (db, kod, s) => { const p = plan[db] || { ms: 0 }; return p.ms === Infinity ? asili(s) : gecikmeli(p.ms, s, () => (p.var ? URUN(db, kod) : YOK())); };
    return cagir(e, "/off/" + barkod());
  };
  let r = await kos({ food: { ms: 0, var: 1 }, beauty: { ms: Infinity }, products: { ms: Infinity } });
  ok(K, "gıda hemen buldu, ötekiler askıda: < 1 sn", r.s === 200 && r.j.db === "food" && r.ms < 1000, { ms: r.ms, db: r.j.db });
  r = await kos({ food: { ms: 0, var: 1 }, beauty: { ms: 2500 }, products: { ms: 2500, var: 1 } });
  ok(K, "gıda hemen buldu, ötekiler 2,5 sn: < 1 sn", r.s === 200 && r.j.db === "food" && r.ms < 1000, { ms: r.ms, db: r.j.db });
  r = await kos({ food: { ms: Infinity }, beauty: { ms: 0, var: 1 }, products: { ms: Infinity } });
  ok(K, "kozmetik buldu, gıda askıda: ek süreden sonra kozmetik, < 1 sn", r.s === 200 && r.j.db === "beauty" && r.ms < 1000, { ms: r.ms, db: r.j.db });
  r = await kos({ food: { ms: 1500, var: 1 }, beauty: { ms: 0, var: 1 }, products: { ms: 0 } });
  ok(K, "kozmetik buldu, gıda 1,5 sn sonra: beklenmez, < 1 sn", r.s === 200 && r.j.db === "beauty" && r.ms < 1000, { ms: r.ms, db: r.j.db });
  r = await kos({ food: { ms: Infinity }, beauty: { ms: Infinity }, products: { ms: 0, var: 1 } });
  ok(K, "yalnız temizlik buldu, ötekiler askıda: < 1 sn", r.s === 200 && r.j.ad === "ad-products" && r.ms < 1000, { ms: r.ms, ad: r.j.ad });
  // Öncelik sırası: düşük öncelikli önce bulsa da kısa ek süre içinde gelen yüksek öncelikli döner
  r = await kos({ food: { ms: 150, var: 1 }, beauty: { ms: 0, var: 1 }, products: { ms: 0, var: 1 } });
  kor(K, "kozmetik+temizlik önce, gıda 150 ms sonra: gıda", r.j.ad, "ad-food", "ad-beauty");
  r = await kos({ food: { ms: 0 }, beauty: { ms: 150, var: 1 }, products: { ms: 0, var: 1 } });
  kor(K, "temizlik önce, kozmetik 150 ms sonra: kozmetik", r.j.ad, "ad-beauty", "ad-products");
  r = await kos({ food: { ms: 700 }, beauty: { ms: 800, var: 1 }, products: { ms: 800 } });
  kor(K, "hiç isabet yokken erken vazgeçilmez (kozmetik 800 ms)", [r.j.bulundu, r.j.ad], [true, "ad-beauty"], [false, undefined]);
}

async function w03() {
  const K = "W-03";
  const g = (s) => () => new Response(s, { status: 200 });
  for (const [ad, y] of [["yarım JSON", g('{"responses":[{"fullTextAnnotation":{"text":"Su')], ["HTML gövde", g("<html>hata</html>")], ["boş gövde", g("")],
    ["gövde yarıda koptu", () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"resp')); gercekST(() => c.error(new TypeError("bağlantı koptu")), 10); } }), { status: 200 })]]) {
    temizle(); googleYanit = y; const r = await oku(env());
    ok(K, "200 + " + ad + ": 502 kod gecici", r.s === 502 && r.j.kod === "gecici" && r.j.text === undefined, { s: r.s, g: r.txt });
  }
  temizle(); googleYanit = yarimAsili; let r = await oku(env());
  ok(K, "200 + gövde okunurken süre doldu: 504 kod sure", r.s === 504 && r.j.kod === "sure" && r.j.text === undefined, { s: r.s, g: r.txt, ms: r.ms });
  temizle(); googleYanit = () => json({ responses: [{}] }); r = await oku(env());
  kor(K, "yazısız fotoğraf (responses:[{}]): 200 text boş", [r.s, r.j.text], [200, ""], [502, undefined]);
  googleYanit = YAZI;
}

async function w04() {
  const K = "W-04";
  const A1 = "2001:db8:aa:bb:1111:2222:3333:4444", A2 = "2001:0DB8:00AA:00BB:5:6:7:8", B = "2001:db8:aa:cc:1111:2222:3333:4444";
  const post = (yol, b, h) => [yol, { method: "POST", body: b === undefined ? undefined : JSON.stringify(b), h }];
  const yetki = { Authorization: "Bearer " + ANAHTAR };
  const yollar = [
    ["OCR", post("/", { image: IMG }), true],
    ["/off", ["/off/" + barkod(), {}], true],
    ["/urun GET", ["/urun/8690504025207", {}], true],
    ["/urun POST", post("/urun", { kod: "8690504025207", tur: "gida", dil: "tr", metin: "İçindekiler: su, şeker, buğday unu, tuz, kakao, süt tozu" }), true],
    ["/besin", post("/besin", { kod: "8690504025207", besin: { b: { yag: 1, tuz: 1, seker: 2 } } }), false],
    ["/aranan", post("/aranan", { kod: "4006381333931", tur: "gida" }), true],
    ["/topluluk", ["/topluluk", {}], false],
    ["/katki", post("/katki", { kim: "a".repeat(32) }), false],
    ["/sayac", post("/sayac?t=s"), true],
    ["/olcum", post("/olcum?o=a"), true],
    ["/yonetim/api", ["/yonetim/api/liste", { h: yetki }], true],
    ["/kurucu", ["/kurucu", {}], false],
  ];
  offYanit = YOK; googleYanit = YAZI;
  for (const [ad, [yol, o], sinirli] of yollar) {
    const anahtarlar = {};
    for (const [k, ip] of [["A1", A1], ["A2", A2], ["B", B]]) {
      temizle(); const e = env(); await cagir(e, yol, { ...o, ip });
      anahtarlar[k] = SINIRLAR.flatMap((s) => e[s].cagri.map((a) => [s, String(a)]));
    }
    if (!sinirli && !anahtarlar.A1.length) continue;   // bu uçta hız sınırı yok: ölçülecek anahtar yok
    const ozel = (l) => l.filter(([s]) => s !== "GLOBAL_LIMIT");
    ok(K, ad + ": aynı /64'ten iki adres aynı anahtarlar", ozel(anahtarlar.A1).length > 0 && JSON.stringify(anahtarlar.A1) === JSON.stringify(anahtarlar.A2), { A1: anahtarlar.A1, A2: anahtarlar.A2 });
    kor(K, ad + ": başka /64 ayrı anahtar", ozel(anahtarlar.A1).length > 0 && ozel(anahtarlar.A1).every(([s, a], i) => ozel(anahtarlar.B)[i]?.[0] === s && ozel(anahtarlar.B)[i][1] !== a), true, false);
  }
  // Davranış: aynı /64'te adres değiştirerek dakikalık sınır aşılamaz
  { temizle(); const e = env({ IP_LIMIT: lim(6) }); const r = [];
    for (let i = 1; i <= 7; i++) r.push((await oku(e, { ip: "2001:db8:1:2::" + i })).s);
    ok(K, "IP_LIMIT 6: aynı /64'ten 7. adres 429", JSON.stringify(r) === "[200,200,200,200,200,200,429]", r); }
  { const e = env({ BARKOD_LIMIT: lim(2) }); const r = [];
    for (let i = 1; i <= 3; i++) r.push((await cagir(e, "/urun/8690504025207", { ip: "2001:db8:1:2::" + i })).s);
    ok(K, "BARKOD_LIMIT 2: aynı /64'ten 3. adres 429", JSON.stringify(r) === "[200,200,429]", r); }
  { const e = env(); const r = [];
    for (const ip of ["10.0.0.1", "10.0.0.2"]) { temizle(); await oku(e, { ip }); r.push(e.IP_LIMIT.cagri.at(-1)); }
    kor(K, "IPv4 adresleri ayrı anahtar", r[0] !== r[1], true, false); }
  // Ortak (GLOBAL) hak yalnız Google'a gidecek isteğin
  const gecersizler = [["bozuk JSON", "{x", 400], ["resim alanı yok", "{}", 400], ["resim değil", JSON.stringify({ image: "SGVsbG8".repeat(30) }), 415], ["çok büyük", JSON.stringify({ image: "/9j/" + "A".repeat(4_100_000) }), 413]];
  for (const [ad, govde] of gecersizler) {
    temizle(); const e = env({ IP_LIMIT: lim(1e9), GLOBAL_LIMIT: lim(30) }); GOOGLE = 0;
    const n = ad === "çok büyük" ? 31 : 30;
    for (let i = 0; i < n; i++) await cagir(e, "/", { method: "POST", body: govde, ip: "1.2.3.4" });
    const harcanan = e.GLOBAL_LIMIT.cagri.length;
    const r = await oku(e, { ip: "5.6.7.8" });
    ok(K, n + " geçersiz (" + ad + ") GLOBAL harcamaz, başka ağ 200", harcanan === 0 && r.s === 200, { harcanan, s: r.s });
  }
  { temizle(); const e = env({ IP_LIMIT: lim(6), GLOBAL_LIMIT: lim(30) });
    for (let i = 1; i <= 30; i++) await cagir(e, "/", { method: "POST", body: "{x", ip: "2001:db8:7:7::" + i });
    const r = await oku(e, { ip: "5.6.7.8" });
    ok(K, "IPv6 adres değiştirerek 30 geçersiz istek: başka ağ 200", r.s === 200, { s: r.s, g: r.txt }); }
  // Geçerli gövde ama Google'a gitmeyecek (tavan / ağ sınırı dolu): ortak hak harcanmaz
  { temizle(); const o = { OCR_AY_TAVAN: "1" }; await oku(env(o), { ip: "9.9.9.9" });
    const e = env(o); GOOGLE = 0; for (let i = 0; i < 5; i++) await oku(e);
    ok(K, "tavan doluyken GLOBAL harcanmaz", GOOGLE === 0 && e.GLOBAL_LIMIT.cagri.length === 0, { google: GOOGLE, global: e.GLOBAL_LIMIT.cagri.length }); }
  { temizle(); const o = { OCR_AY_TAVAN: "100", OCR_AG_GUN: "1", KATKI_TUZ: TUZ }; await oku(env(o));
    const e = env(o); GOOGLE = 0; for (let i = 0; i < 5; i++) await oku(e);
    ok(K, "ağ günlük sınırı doluyken GLOBAL harcanmaz", GOOGLE === 0 && e.GLOBAL_LIMIT.cagri.length === 0, { google: GOOGLE, global: e.GLOBAL_LIMIT.cagri.length }); }
  // Ortak sınır dolu: ret aylık ve ağ sayacını da harcamaz
  { temizle(); const e = env({ OCR_AY_TAVAN: "100", OCR_AG_GUN: "5", KATKI_TUZ: TUZ, GLOBAL_LIMIT: lim(0) });
    for (let i = 0; i < 3; i++) await oku(e);
    const ay = sql("SELECT COALESCE(SUM(n),0) AS n FROM ocr_ay")[0]?.n ?? 0, ag = sql("SELECT COALESCE(SUM(n),0) AS n FROM ocr_ag")[0]?.n ?? 0;
    kor(K, "ortak sınır reddi aylık ve ağ sayacını harcamaz", [ay, ag], [0, 0], [3, 3]); }
  temizle();
}

async function w12() {
  const K = "W-12";
  temizle();
  const HAM = "Cloud Vision API has not been used in project 123456789012 before or it is disabled. Enable it at https://console.developers.google.com/apis/api/vision.googleapis.com/overview?project=123456789012 (billing)";
  const sizinti = (t) => /123456789012|console\.developers|googleapis|billing|Cloud Vision API has|API key not valid|PERMISSION_DENIED|RESOURCE_EXHAUSTED/i.test(t);
  const denetle = (ad, r, s, kodlar) => {
    ok(K, ad + ": " + (s ?? "hata") + " + kod " + (kodlar ? kodlar.join("|") : "(boş değil)"), (s ? r.s === s : r.s >= 400) && (kodlar ? kodlar.includes(r.j.kod) : kodVar(r)), { s: r.s, g: r.txt });
    kor(K, ad + ": error Türkçe metin alanı durur, CORS", [typeof r.j.error === "string" && r.j.error.length > 5, r.h.get("Access-Control-Allow-Origin") === ORIGIN || r.s === 403], [true, true], [false, true]);
  };
  denetle("ağ başına dakikalık", await oku(env({ IP_LIMIT: lim(0) })), 429, ["sik"]);
  denetle("ortak sınır", await oku(env({ GLOBAL_LIMIT: lim(0) })), 429, ["yogun"]);
  denetle("çok büyük", await cagir(env(), "/", { method: "POST", body: JSON.stringify({ image: "/9j/" + "A".repeat(4_100_000) }) }), 413, ["buyuk"]);
  for (const [ad, govde, s] of [["bozuk JSON", "{x", 400], ["resim alanı yok", "{}", 400], ["resim metin değil", '{"image":5}', null], ["null gövde", "null", null], ["resim biçimi değil", JSON.stringify({ image: "SGVsbG8".repeat(30) }), 415]])
    { const r = await cagir(env(), "/", { method: "POST", body: govde }); denetle(ad, r, s, ["bicim"]); kor(K, ad + ": 400/415", r.s === 400 || r.s === 415, true, false); }
  denetle("yabancı köken", await oku(env(), { origin: "https://evil.example" }), 403, null);
  denetle("anahtar yok", await oku(env({ VISION_KEY: undefined })), null, null);
  googleYanit = (s) => asili(s); denetle("Google yanıt vermiyor", await oku(env()), 504, ["sure"]);
  googleYanit = () => { throw new TypeError("fetch failed"); }; denetle("Google'a ağ hatası", await oku(env()), null, ["gecici"]);
  const govdeli = [
    ["Google 400 anahtar", json.bind(null, { error: { code: 400, message: "API key not valid. " + HAM, status: "INVALID_ARGUMENT" } }, 400)],
    ["Google 403 fatura", () => json({ error: { code: 403, message: HAM, status: "PERMISSION_DENIED" } }, 403)],
    ["Google 500", () => json({ error: { message: HAM } }, 500)],
    ["Google 429 kota", () => json({ error: { message: HAM, status: "RESOURCE_EXHAUSTED" } }, 429)],
    ["Google 400 responses[0].error", () => json({ responses: [{ error: { message: HAM } }] }, 400)],
    ["Google 200 responses[0].error", () => json({ responses: [{ error: { code: 7, message: HAM } }] })],
    ["Google 500 düz metin", () => new Response(HAM, { status: 500 })],
  ];
  for (const [ad, y] of govdeli) {
    temizle(); googleYanit = y; KAYIT.length = 0; const r = await oku(env());
    denetle(ad, r, null, null);
    if (/düz metin|429/.test(ad)) kor(K, ad + ": ham Google iletisi yanıtta yok", [r.s >= 400, sizinti(r.txt)], [true, false], [true, true]);
    else ok(K, ad + ": ham Google iletisi yanıtta yok", r.s >= 400 && !sizinti(r.txt), { s: r.s, g: r.txt });
    if (!/düz metin|429/.test(ad)) kor(K, ad + ": ham ileti günlükte", KAYIT.some((k) => /123456789012|Cloud Vision API|API key not valid/.test(k)), true, false);
  }
  googleYanit = YAZI; temizle();
  await oku(env({ OCR_AY_TAVAN: "1" }));
  const t = await oku(env({ OCR_AY_TAVAN: "1" }));
  kor(K, "aylık tavan: 503 tavan", [t.s, t.j.kod], [503, "tavan"], [503, "gecici"]);
  temizle(); const o = { OCR_AY_TAVAN: "100", OCR_AG_GUN: "1", KATKI_TUZ: TUZ }; await oku(env(o)); const k = await oku(env(o));
  kor(K, "ağ günlük sınırı: 429 kisi", [k.s, k.j.kod], [429, "kisi"], [429, "sik"]);
  const g = await oku(env({ OCR_AY_TAVAN: "x" }));
  kor(K, "denetlenemeyen tavan: 503 gecici", [g.s, g.j.kod], [503, "gecici"], [503, "tavan"]);
  temizle();
}

async function w14() {
  const K = "W-14";
  temizle(); googleYanit = YAZI;
  const o = { OCR_AY_TAVAN: "1", OCR_AG_GUN: "10", KATKI_TUZ: TUZ };
  await oku(env(o), { ip: "9.9.9.9" });
  const agToplam = () => sql("SELECT COALESCE(SUM(n),0) AS n FROM ocr_ag")[0]?.n ?? 0;
  const once = agToplam(); GOOGLE = 0;
  const e = env(o), r = [];
  for (let i = 0; i < 11; i++) { const x = await oku(e); r.push(x.s + ":" + x.j.kod); }
  ok(K, "11 denemenin hepsi 503 tavan", r.every((x) => x === "503:tavan"), r);
  ok(K, "ağın günlük sayacı harcanmadı", agToplam() === once, { once, sonra: agToplam() });
  const acik = await oku(env({ ...o, OCR_AY_TAVAN: "1000" }));
  ok(K, "tavan yükselince aynı ağ aynı gün okuyabilir", acik.s === 200, { s: acik.s, g: acik.txt });
  ok(K, "Google'a yalnız tavan yükseltildikten sonraki tek istek gitti", GOOGLE === 1, { GOOGLE });
  temizle();
}

// Parça parça, yalnız istendikçe üreten gövde; kaç bayt çekildiği sayılır
function akis(bas, toplam, parca = 65536) {
  const d = { okunan: 0 }; const ilk = new TextEncoder().encode(bas), dolgu = new Uint8Array(parca).fill(65); let ilkMi = true;
  d.govde = new ReadableStream({ pull(c) { if (d.okunan >= toplam) return c.close(); const p = ilkMi ? ilk : dolgu; ilkMi = false; d.okunan += p.byteLength; c.enqueue(p.slice()); } }, { highWaterMark: 0 });
  return d;
}

async function w15() {
  const K = "W-15";
  temizle(); googleYanit = YAZI;
  const BUYUK = 60_000_000;
  const PAY_OCR = 6_000_000, PAY_KUCUK = 256 * 1024;   // seçildi (doğrulanmadı): sınır ~4 MB (OCR) ve birkaç KB (ötekiler) + bir iki parça
  const yetki = { Authorization: "Bearer " + ANAHTAR };
  const uclar = [
    // ad, yol, gövde başı, başlıklar, üst okuma, gövdesiz uç mu
    ["OCR", "/", '{"image":"/9j/', {}, PAY_OCR, false],
    ["/urun", "/urun", '{"metin":"', {}, PAY_KUCUK, false],
    ["/besin", "/besin", '{"x":"', {}, PAY_KUCUK, false],
    ["/aranan", "/aranan", '{"x":"', {}, PAY_KUCUK, false],
    ["/katki", "/katki", '{"x":"', {}, PAY_KUCUK, false],
    ["/kurucu/rc", "/kurucu/rc", '{"x":"', { Authorization: "Bearer " + RC }, PAY_KUCUK, false],
    ["/yonetim/api/sil", "/yonetim/api/sil", '{"x":"', yetki, PAY_KUCUK, false],
    ["/yonetim/api/geri", "/yonetim/api/geri", '{"x":"', yetki, PAY_KUCUK, false],
    ["/sayac", "/sayac?t=s", "x", {}, PAY_KUCUK, true],
    ["/olcum", "/olcum?o=a", "x", {}, PAY_KUCUK, true],
  ];
  for (const [ad, yol, bas, h, pay, govdesiz] of uclar) {
    for (const [tur, cl] of [["doğru Content-Length", BUYUK], ["Content-Length yok", null], ["yalan Content-Length (10)", 10]]) {
      temizle(); const a = akis(bas, BUYUK); GOOGLE = 0;
      const r = await cagir(env(), yol, { method: "POST", body: a.govde, h: { ...h, ...(cl === null ? {} : { "Content-Length": String(cl) }) } });
      if (govdesiz) { kor(K, ad + " (gövdesiz uç), " + tur + ": büyük gövde okunmaz, 500 yok", [a.okunan <= pay, typeof r.s === "number" && r.s < 500], [true, true], [false, true]); continue; }
      if (cl === BUYUK && ad === "OCR") kor(K, ad + ", " + tur + ": gövde okunmadan 413", [r.s, a.okunan], [413, 0], [413, BUYUK]);
      else if (cl === BUYUK) ok(K, ad + ", " + tur + ": gövde okunmadan 413", r.s === 413 && a.okunan === 0, { s: r.s, okunan: a.okunan });
      else ok(K, ad + ", " + tur + ": sınır aşılınca kesilir, 413", r.s === 413 && a.okunan <= pay, { s: r.s, okunan: a.okunan });
      if (ad === "OCR") ok(K, ad + ", " + tur + ": Google'a gidilmez, kod buyuk", GOOGLE === 0 && r.j.kod === "buyuk", { GOOGLE, kod: r.j.kod });
    }
  }
  // Korumalar: olağan gövdeler parçalı akışla (Content-Length'siz) da çalışır; çok baytlı harf parça sınırında bozulmaz
  const parcali = (metin, boy) => { const b = new TextEncoder().encode(metin); let i = 0; return new ReadableStream({ pull(c) { if (i >= b.length) return c.close(); c.enqueue(b.slice(i, (i += boy))); } }, { highWaterMark: 0 }); };
  const metin = "İçindekiler: buğday unu, şeker, palm yağı, kakao tozu, tuz, emülgatör (soya lesitini), kabartıcı.";
  const kod = barkod();
  const r1 = await cagir(env(), "/urun", { method: "POST", body: parcali(JSON.stringify({ kod, tur: "gida", dil: "tr", metin }), 1) });
  kor(K, "parça parça (1 bayt) gelen /urun: 201, Türkçe metin bozulmaz", [r1.s, sql("SELECT metin FROM katki WHERE kod = ?", kod)[0]?.metin], [201, metin], [201, metin.replace("İ", "I")]);
  temizle();
  const r2 = await cagir(env(), "/", { method: "POST", body: parcali(JSON.stringify({ image: "/9j/" + "A".repeat(3_900_000) }), 65536) });
  kor(K, "3,9 MB parçalı OCR isteği: 200", r2.s, 200, 413);
  temizle();
}

async function tbKod() {
  const K = "TB-kod-500";
  const degerler = [["{}", {}], ['{"a":1}', { a: 1 }], ["[]", []], ["[barkod] (dizi)", ["8690504025207"]], ['{"toString":1}', { toString: 1 }], ['{"toString":null,"valueOf":null}', { toString: null, valueOf: null }], ['[{"toString":1}]', [{ toString: 1 }]]];
  const metin = "İçindekiler: buğday unu, şeker, palm yağı, kakao tozu, tuz, emülgatör (soya lesitini).";
  const uclar = [
    ["/urun", (kod) => ({ kod, tur: "gida", dil: "tr", metin }), {}],
    ["/besin", (kod) => ({ kod, besin: { b: { yag: 1, tuz: 1, seker: 2 } } }), {}],
    ["/aranan", (kod) => ({ kod, tur: "gida" }), {}],
    ["/yonetim/api/sil", (kod) => ({ tablo: "aranan", kod }), { Authorization: "Bearer " + ANAHTAR }],
  ];
  for (const [yol, govde, h] of uclar) for (const [ad, v] of degerler) {
    const r = await cagir(env(), yol, { method: "POST", body: JSON.stringify(govde(v)), h });
    if (["{}", '{"a":1}', "[]"].includes(ad)) kor(K, yol + " kod=" + ad + ": 400", r.s, 400, 500);
    else ok(K, yol + " kod=" + ad + ": 400", r.s === 400, { s: r.s, g: r.txt });
  }
}

async function w11() {
  const K = "W-11";
  const gun = new Date().toISOString().slice(0, 10);
  for (const [ad, o] of [["uygulama kökeni", {}], ["yabancı köken", { origin: "https://evil.example" }], ["kökensiz", { origin: null }], ["yanlış anahtar", { h: { Authorization: "Bearer " + "x".repeat(40) } }]]) {
    const e = env(); e.SAYAC.m.set("g:" + gun + ":s", "3");
    const r = await cagir(e, "/sayac", o);
    ok(K, "GET /sayac (" + ad + "): 405/401/403, KV okunmaz", [405, 401, 403].includes(r.s) && e.SAYAC.c.get === 0 && e.SAYAC.c.list === 0 && !r.txt.includes(gun), { s: r.s, kv: e.SAYAC.c });
  }
  const e = env();
  const p = await cagir(e, "/sayac?t=s", { method: "POST" });
  kor(K, "POST /sayac çalışır: 204 ve sayar", [p.s, e.SAYAC.m.get("g:" + gun + ":s")], [204, "1"], [405, undefined]);
  await cagir(e, "/sayac?t=d", { method: "POST" });
  const y = await cagir(e, "/yonetim/api/olcum", { h: { Authorization: "Bearer " + ANAHTAR } });
  kor(K, "yönetim Ölçüm ucu paylaşım sayacını gösterir", [y.s, y.j.ozet?.paylasim >= 1], [200, true], [200, false]);
}

for (const f of [w01, w02, w03, w04, w11, w12, w14, w15, tbKod]) {
  try { await f(); } catch (x) { ok(f.name, "bölüm çöktü: " + x.stack, false); }
  googleYanit = YAZI; offYanit = YOK; ONBELLEK.clear(); temizle();
}
if (YAKALANMAYAN) ok("genel", "yakalanmayan söz reddi yok", false, YAKALANMAYAN);
let kosan = 0, dusen = 0;
console.log("\nölçüt        koşan  düşen");
for (const [k, s] of SAYIM) { kosan += s.kosan; dusen += s.dusen; console.log(k.padEnd(12), String(s.kosan).padStart(5), String(s.dusen).padStart(6)); }
console.log(dusen ? `\n${kosan} denetimden ${dusen} HATA` : `\n${kosan} denetim, tüm testler geçti`);
process.exit(dusen ? 1 : 0);
