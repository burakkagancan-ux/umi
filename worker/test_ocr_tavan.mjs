// C-19 aylık Google tavanı Worker testi: node worker/test_ocr_tavan.mjs
// D1 yerine gerçek SQLite (node:sqlite), test_olcum.mjs ile aynı düzen. Google (fetch) taklit edilir ve her çağrı sayılır.
// Denetlenen: tavan dolunca Google'a hiç istek gitmez; sayaç ay (Pasifik saati) değişince sıfırlanır; eşzamanlı isteklerde tavan aşılmaz;
// tavan tanımlı ama geçersizse ya da D1 yoksa/çöktüyse Google'a gidilmez; tavan tanımlı değilse eski davranış; yönetim görünümü sayıyı verir;
// ağ başına günlük sınır (12): aynı ağ/IPv6 /64 sınırı aşamaz, ağ saklanmaz, gün Pasifik, tuz yoksa kapalı, geçersizse gecici.
import { DatabaseSync } from "node:sqlite";
const KAYIT = []; console.error = (...a) => { KAYIT.push(a.join(" ")); };
import w from "./src/index.js";
import { ocrAy, ocrGun } from "./src/yonetim.js";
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
let giden = null;
globalThis.fetch = async (u, o) => { google++; giden = o && o.body ? JSON.parse(o.body).requests[0] : null; return new Response(JSON.stringify({ responses: [{ fullTextAnnotation: { text: "Su, şeker" } }] }), { status: 200 }); };
const DB = d1();
const ANAHTAR = "k".repeat(40);
const sinirsiz = { limit: async () => ({ success: true }) };
const env = (o = {}) => ({ VISION_KEY: "k", ALLOWED_ORIGIN: ORIGIN, IP_LIMIT: sinirsiz, GLOBAL_LIMIT: sinirsiz, URUNLER: DB, YONETIM_ANAHTARI: ANAHTAR, ...o });
const img = "/9j/" + "A".repeat(200);
const oku = (e, ip = "1.2.3.4") => w.fetch(new Request("https://x.workers.dev/", { method: "POST", headers: { "Content-Type": "application/json", "Origin": ORIGIN, ...(ip ? { "CF-Connecting-IP": ip } : {}) }, body: JSON.stringify({ image: img }) }), e)
  .then(async (r) => ({ s: r.status, j: await r.json().catch(() => ({})), cors: r.headers.get("Access-Control-Allow-Origin"), ra: r.headers.get("Retry-After") }));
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

// 12) Ağ başına günlük sınır (C-19 ek, kullanıcı kararı 17.12.2026): aynı ağdan günde en çok OCR_AG_GUN Google okuması
const TUZ = "t".repeat(40);
const agSayi = (gun) => DB.db.prepare("SELECT COUNT(*) AS c, COALESCE(SUM(n), 0) AS n FROM ocr_ag WHERE gun = ?").get(gun);
ok(ocrGun(Date.parse("2026-12-16T07:59:00Z")) === "2026-12-15" && ocrGun(Date.parse("2026-12-16T08:00:00Z")) === "2026-12-16", "gün sınırı Pasifik saati (kış UTC 08:00)");
ok(ocrGun(Date.parse("2027-07-02T06:59:00Z")) === "2027-07-01" && ocrGun(Date.parse("2027-07-02T07:00:00Z")) === "2027-07-02", "gün sınırı Pasifik saati (yaz UTC 07:00)");
{ simdi = Date.parse("2027-08-10T12:00:00Z"); google = 0; KAYIT.length = 0; const e = env({ OCR_AY_TAVAN: "100", OCR_AG_GUN: "3", KATKI_TUZ: TUZ });
  const r = []; for (let i = 0; i < 4; i++) r.push(await oku(e));
  ok(r.slice(0, 3).every((x) => x.s === 200), "ağ sınırı altı: üç okuma başarılı", r.map((x) => x.s));
  ok(r[3].s === 429 && r[3].j.kod === "kisi" && typeof r[3].j.error === "string" && r[3].j.error.length > 10, "ağ sınırı dolu: 429 + kod kisi", r[3]);
  ok(r[3].cors === ORIGIN && r[3].ra === "3600", "ağ sınırı yanıtında CORS ve Retry-After var", r[3]);
  ok(google === 3 && sayac("2027-08") === 3, "ağ sınırı dolunca Google'a gidilmez ve aylık sayaç artmaz", { google, ay: sayac("2027-08") });
  ok(KAYIT.some((k) => JSON.parse(k).olay === "ag_sinir_doldu"), "ag_sinir_doldu kaydı yazıldı");
  ok((await oku(e, "5.6.7.8")).s === 200 && google === 4, "başka ağ etkilenmez");
  ok((await oku(e, "2001:db8:1:2::1")).s === 200 && (await oku(e, "2001:db8:1:2:aaaa::9")).s === 200 && (await oku(e, "2001:0db8:0001:0002:ffff:0:0:1")).s === 200, "IPv6: aynı /64'ten üç okuma");
  ok((await oku(e, "2001:db8:1:2::77")).s === 429 && (await oku(e, "2001:db8:1:3::1")).s === 200, "IPv6: aynı /64'te adres değiştirmek sınırı aşmaz, başka /64 ayrı");
  const satir = DB.db.prepare("SELECT * FROM ocr_ag").all();
  ok(satir.length > 0 && satir.every((x) => Object.keys(x).sort().join() === "gun,iz,n" && /^[0-9a-f]{16}$/.test(x.iz)), "ocr_ag satırında yalnız gün, 16 haneli iz ve sayı", satir[0]);
  ok(!JSON.stringify(satir).includes("1.2.3") && !JSON.stringify(satir).includes("2001"), "D1'de IP yok");
  // Ertesi gün (Pasifik): sınır baştan, iki gün öncesinin satırları silinir
  simdi = Date.parse("2027-08-11T12:00:00Z");
  ok((await oku(e)).s === 200, "ertesi gün aynı ağ yeniden okuyabilir");
  ok(agSayi("2027-08-10").c > 0, "dünün satırları hâlâ var (yalnız daha eskisi silinir)");
  const izler = (gun) => new Set(DB.db.prepare("SELECT iz FROM ocr_ag WHERE gun = ?").all(gun).map((x) => x.iz));
  const dun = izler("2027-08-10"), bugun = izler("2027-08-11");
  ok(bugun.size === 1 && dun.size >= 1 && ![...bugun].some((x) => dun.has(x)), "aynı ağın izi her gün farklı: iki günün satırı birbirine bağlanamaz", { dun: [...dun], bugun: [...bugun] });
  simdi = Date.parse("2027-08-12T12:00:00Z");
  ok((await oku(e)).s === 200 && agSayi("2027-08-10").c === 0 && agSayi("2027-08-11").c === 1, "iki gün önceki satırlar ilk istekte silindi", { g10: agSayi("2027-08-10"), g11: agSayi("2027-08-11") }); }
// Eşzamanlı: sınır 2, aynı ağdan aynı anda 6 istek → 2 okuma
{ simdi = Date.parse("2027-09-10T12:00:00Z"); google = 0; const e = env({ OCR_AY_TAVAN: "100", OCR_AG_GUN: "2", KATKI_TUZ: TUZ });
  const r = await Promise.all(Array.from({ length: 6 }, () => oku(e, "9.9.9.9")));
  ok(r.filter((x) => x.s === 200).length === 2 && r.filter((x) => x.s === 429).length === 4 && google === 2, "eşzamanlı 6 istek aynı ağdan: 2 okuma, 4 ağ sınırı", r.map((x) => x.s)); }
// Aylık tavan doluysa ağ sınırı altında da tavan mesajı (ikisi ayrı kod)
{ simdi = Date.parse("2027-10-10T12:00:00Z"); google = 0; const e = env({ OCR_AY_TAVAN: "1", OCR_AG_GUN: "5", KATKI_TUZ: TUZ });
  const a = await oku(e, "8.8.8.8"), b = await oku(e, "8.8.4.4");
  ok(a.s === 200 && b.s === 503 && b.j.kod === "tavan" && google === 1, "aylık tavan dolu: başka ağa 503 tavan (kisi değil)", [a.s, b.s, b.j.kod]); }
// KATKI_TUZ yoksa ağ sınırı uygulanmaz (adalet sınırı; fatura sınırı aylık tavan), kayıt düşer
{ simdi = Date.parse("2027-11-10T12:00:00Z"); google = 0; KAYIT.length = 0; const e = env({ OCR_AY_TAVAN: "100", OCR_AG_GUN: "2" });
  const r = []; for (let i = 0; i < 4; i++) r.push(await oku(e));
  ok(r.every((x) => x.s === 200) && google === 4 && KAYIT.some((k) => JSON.parse(k).olay === "ag_sinir_tuz_yok"), "KATKI_TUZ yok: sınır uygulanmaz, ag_sinir_tuz_yok kaydı", r.map((x) => x.s));
  google = 0; const r2 = await oku(env({ OCR_AY_TAVAN: "100", OCR_AG_GUN: "2", KATKI_TUZ: "kisa" }));
  ok(r2.s === 200 && google === 1, "KATKI_TUZ 32 karakterden kısa: sınır uygulanmaz"); }
// Geçersiz sınır değeri ya da IP başlığı yok: Google'a gidilmez (gecici)
for (const v of ["", "abc", "0", "-1", "1.5"]) {
  simdi = Date.parse("2027-12-10T12:00:00Z"); google = 0; KAYIT.length = 0;
  const r = await oku(env({ OCR_AY_TAVAN: "100", OCR_AG_GUN: v, KATKI_TUZ: TUZ }));
  ok(r.s === 503 && r.j.kod === "gecici" && google === 0 && KAYIT.some((k) => JSON.parse(k).olay === "ag_sinir_gecersiz"), "geçersiz ağ sınırı " + JSON.stringify(v) + ": 503 gecici, Google'a gidilmez", r);
}
ok(sayac("2027-12") === 0, "geçersiz ağ sınırında aylık sayaç yazılmaz");
{ google = 0; const r = await oku(env({ OCR_AY_TAVAN: "100", OCR_AG_GUN: "3", KATKI_TUZ: TUZ }), null);
  ok(r.s === 503 && r.j.kod === "gecici" && google === 0, "IP başlığı yok: 503 gecici (herkes tek ağ sayılmaz)", r); }
// D1 çöktü: Google'a gidilmez
{ google = 0; const bozuk = { prepare() { throw new Error("D1 çöktü"); }, batch: async () => { throw new Error("D1 çöktü"); } };
  const r = await oku(env({ OCR_AY_TAVAN: "100", OCR_AG_GUN: "3", KATKI_TUZ: TUZ, URUNLER: bozuk }));
  ok(r.s === 503 && r.j.kod === "gecici" && google === 0, "ağ sınırında D1 çöktü: 503 gecici", r); }
// Yönetim görünümü: bugün okuma yapan ve sınırı dolduran ağ sayısı, açık/kapalı
{ simdi = Date.parse("2027-10-10T13:00:00Z");   // 8.8.8.8 bir okuma (önceki günlerin satırları silindi); tavana takılan 8.8.4.4 sayılmaz (W-14)
  ok(agSayi("2027-10-10").c === 1, "tavan doluyken gelen ağın günlük hakkı harcanmadı", agSayi("2027-10-10"));
  await oku(env({ OCR_AY_TAVAN: "100", OCR_AG_GUN: "5", KATKI_TUZ: TUZ }), "8.8.4.4");
  const api = async (o) => (await (await w.fetch(new Request("https://x.workers.dev/yonetim/api/olcum", { headers: { Authorization: "Bearer " + ANAHTAR } }), env(o))).json()).ocr.ag;
  const a = await api({ OCR_AY_TAVAN: "100", OCR_AG_GUN: "5", KATKI_TUZ: TUZ }), a1 = await api({ OCR_AY_TAVAN: "100", OCR_AG_GUN: "1", KATKI_TUZ: TUZ });
  ok(a && a.gun === "2027-10-10" && a.sinir === 5 && a.acik === true && a.ag === 2 && a.dolan === 0, "yönetim: bugün 2 ağ, sınır 5'te dolan yok", a);
  ok(a1.ag === 2 && a1.dolan === 2, "yönetim: sınır 1'de iki ağ da dolu", a1);
  ok((await api({ OCR_AY_TAVAN: "100", OCR_AG_GUN: "3" })).acik === false, "yönetim: KATKI_TUZ yoksa sınır kapalı görünür");
  ok((await api({ OCR_AY_TAVAN: "100", OCR_AG_GUN: "x", KATKI_TUZ: TUZ })).sinir === "gecersiz", "yönetim: geçersiz sınır \"gecersiz\"");
  ok((await api({ OCR_AY_TAVAN: "100" })).sinir === null, "yönetim: sınır tanımsızsa null"); }

// 13) W-05: IPv6 /48 başına günlük sınır ve bütün kullanıcılar için günlük tavan
{ simdi = Date.parse("2028-01-10T12:00:00Z"); google = 0; const o = { OCR_AY_TAVAN: "100", OCR_AG_GUN: "2", OCR_BLOK_GUN: "3", KATKI_TUZ: TUZ }, e = env(o);
  const r = []; for (let i = 1; i <= 4; i++) r.push(await oku(e, "2001:db8:7:" + i + "::1"));
  ok(r.map((x) => x.s).join() === "200,200,200,429" && r[3].j.kod === "kisi" && google === 3 && sayac("2028-01") === 3, "aynı /48'de /64 değiştirmek blok sınırını aşmaz", r.map((x) => x.s));
  ok((await oku(e, "2001:db8:8:1::1")).s === 200, "başka /48 ayrı sayılır");
  ok((await oku(e, "7.7.7.7")).s === 200 && (await oku(e, "::ffff:7.7.7.7")).s === 200 && (await oku(e, "7.7.7.7")).s === 429, "IPv4 ve IPv4 eşlemeli adreste blok yok, ağ sınırı aynı");
  const a = (await (await w.fetch(new Request("https://x.workers.dev/yonetim/api/olcum", { headers: { Authorization: "Bearer " + ANAHTAR } }), env({ ...o, OCR_GUN_TAVAN: "9" }))).json()).ocr;
  ok(a.ag.ag === 5 && a.gunluk.blok === 3 && a.gunluk.tavan === 9, "yönetim: blok izleri ağ sayısına katılmaz", a); }
{ simdi = Date.parse("2028-02-10T12:00:00Z"); google = 0; KAYIT.length = 0; const e = env({ OCR_AY_TAVAN: "100", OCR_GUN_TAVAN: "2" });
  const r = await Promise.all(["1.1.1.1", "2.2.2.2", "3.3.3.3", "4.4.4.4"].map((ip) => oku(e, ip)));
  ok(r.filter((x) => x.s === 200).length === 2 && r.filter((x) => x.s === 503 && x.j.kod === "gun").length === 2 && google === 2 && sayac("2028-02") === 2 && sayac("2028-02-10") === 2, "günlük tavan 2: eşzamanlı 4 okumadan 2'si, aylık sayaç da 2", r.map((x) => [x.s, x.j.kod]));
  ok(KAYIT.some((k) => JSON.parse(k).olay === "gun_tavan_doldu"), "gun_tavan_doldu kaydı");
  simdi = Date.parse("2028-02-11T12:00:00Z"); ok((await oku(e)).s === 200, "ertesi gün okuma açık"); }
for (const o of [{ OCR_GUN_TAVAN: "0" }, { OCR_AG_GUN: "3", OCR_BLOK_GUN: "x", KATKI_TUZ: TUZ }]) {
  google = 0; const r = await oku(env({ OCR_AY_TAVAN: "100", ...o }));
  ok(r.s === 503 && r.j.kod === "gecici" && google === 0, "geçersiz günlük tavan ya da blok sınırı: 503 gecici, Google'a gidilmez", r); }

// 14) W-09 ölçüm okuması: yalnız yönetim anahtarıyla; dil ipucu yalnız ölçümde kaldırılabilir; ağın günlük hakkı harcanmaz, aylık ve günlük tavana sayılır
{ simdi = Date.parse("2028-03-10T12:00:00Z"); google = 0; const e = env({ OCR_AY_TAVAN: "4", OCR_AG_GUN: "1", KATKI_TUZ: TUZ });
  const olc = (govde, anahtar) => w.fetch(new Request("https://x.workers.dev/", { method: "POST", headers: { "Content-Type": "application/json", "Origin": ORIGIN, "CF-Connecting-IP": "6.6.6.6",
    ...(anahtar ? { Authorization: "Bearer " + anahtar } : {}) }, body: JSON.stringify({ image: img, ...govde }) }), e).then(async (r) => ({ s: r.status, j: await r.json() }));
  const ip = () => JSON.stringify((giden.imageContext || {}).languageHints || null);
  for (const a of [null, "y".repeat(40)]) { const r = await olc({ deneme: true, ipucu: false }, a); ok(r.s === 401 && google === 0 && sayac("2028-03") === 0, "ölçüm: anahtarsız ya da yanlış anahtarla 401, Google'a gidilmez", r); }
  ok((await olc({ deneme: true, ipucu: false }, ANAHTAR)).s === 200 && google === 1 && ip() === "null", "ölçüm: ipucu kaldırıldı", giden);
  ok((await olc({ deneme: true, ipucu: true }, ANAHTAR)).s === 200 && ip() === '["tr","en"]', "ölçüm: ipuçlu okuma kullanıcınınkiyle aynı", giden);
  ok((await olc({ ipucu: false })).s === 200 && ip() === '["tr","en"]', "kullanıcı isteği ipucunu kaldıramaz; ölçümler ağın hakkını (1) harcamamıştı", giden);
  ok((await olc({})).s === 429 && sayac("2028-03") === 3, "ağın hakkı kullanıcı okumasıyla doldu; ölçümler aylık sayaçta", sayac("2028-03"));
  ok((await olc({ deneme: true }, ANAHTAR)).s === 200 && (await olc({ deneme: true }, ANAHTAR)).j.kod === "tavan" && google === 4, "ölçüm aylık tavanı aşamaz", google); }

// 11) Kayıtta içerik, IP yok
ok(!KAYIT.some((k) => /1\.2\.3\.4|2001:|9\.9\.9\.9|Su, şeker/.test(k)), "kayıtlarda IP ve okunan metin yok");

console.log(fail ? `\n${fail} HATA` : "\ntüm testler geçti");
process.exit(fail ? 1 : 0);
