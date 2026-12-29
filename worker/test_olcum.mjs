// Ölçüm (A-03) Worker testi: POST /olcum gerçek SQLite'a yazar, yönetim görünümü okur. node worker/test_olcum.mjs
// D1 yerine gerçek SQLite (node:sqlite, Node 22.13+), test_yonetim.mjs ile aynı düzen.
import { DatabaseSync } from "node:sqlite";
const KAYIT = []; console.error = (...a) => { KAYIT.push(a.join(" ")); };
import w from "./src/index.js";
const ORIGIN = "https://burakkagancan-ux.github.io";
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
const SIMDI = Date.parse("2026-10-16T09:00:00Z");
Date.now = () => SIMDI;
const ANAHTAR = "k".repeat(40);
const lim = (n) => { let c = 0; return { limit: async () => ({ success: ++c <= n }) }; };
// Tek veritabanı: Worker tabloları süreç başına bir kez kurar (D1_HAZIR), her ortam aynı SQLite'ı görür
const DB = d1();
const env = () => ({ ALLOWED_ORIGIN: ORIGIN, URUNLER: DB, YONETIM_ANAHTARI: ANAHTAR });
const olc = (e, q, o = {}) => w.fetch(new Request("https://x.workers.dev/olcum" + (q ? "?" + q : ""), { method: o.method || "POST", headers: { "Origin": o.origin ?? ORIGIN, "CF-Connecting-IP": "1.2.3.4" } }), e);
const tablo = (e) => e.URUNLER.db.prepare("SELECT gun, ad, n FROM olcum ORDER BY gun, ad").all().map((r) => r.gun + " " + r.ad + " " + r.n).join(" | ");

{
  const e = env();
  for (const q of ["o=n", "o=a", "o=a", "o=t&k=f&m=gida", "o=t&k=f&m=gida", "o=t&k=b&m=koz", "o=t&k=y", "o=d7&ilk=2026-10-08"]) {
    const r = await olc(e, q); if (r.status !== 204) ok(false, "204 bekleniyordu: " + q, r.status);
  }
  ok(tablo(e) === "2026-10-08 d7 1 | 2026-10-16 a 2 | 2026-10-16 n 1 | 2026-10-16 t:b:koz 1 | 2026-10-16 t:f:gida 2 | 2026-10-16 t:y 1", "satırlar bir artar, geri dönüş ilk kullanım gününe", tablo(e));
  const sutun = e.URUNLER.db.prepare("PRAGMA table_info(olcum)").all().map((c) => c.name).join();
  ok(sutun === "gun,ad,n", "tabloda yalnızca gün, ad, sayı (kimlik, IP, içerik sütunu yok)", sutun);
  for (const q of ["", "o=x", "o=t&k=f&m=x", "o=d7&ilk=2026-10-15", "o=a&kim=" + "a".repeat(32)]) {
    const r = await olc(e, q);
    if (q.includes("kim=")) ok(r.status === 204, "fazladan alan yok sayılır, saklanmaz");
    else ok(r.status === 400, "geçersiz ölçüm 400: " + q, r.status);
  }
  ok(!/kim|aaaa/.test(tablo(e)), "fazladan alan tabloya girmez", tablo(e));
  ok((await olc(e, "o=a", { origin: "https://evil.example" })).status === 403, "yabancı köken reddedilir");
  ok((await olc(e, "o=a", { method: "GET" })).status === 405, "GET reddedilir (okuma yalnızca yönetimden)");
  // Yönetim görünümü
  const y = await w.fetch(new Request("https://x.workers.dev/yonetim/api/olcum", { headers: { "Authorization": "Bearer " + ANAHTAR } }), e);
  const j = await y.json();
  ok(y.status === 200 && j.gunler[0].gun === "2026-10-16" && j.gunler[0].aktif === 3 && j.gunler[0].tarama === 4 && j.gunler.find((g) => g.gun === "2026-10-08").d7 === 1, "yönetim: günlük toplamlar", j.gunler[0]);
  ok((await w.fetch(new Request("https://x.workers.dev/yonetim/api/olcum"), e)).status === 401, "yönetim: anahtarsız 401");
}
{
  // C-20 ülke ayrımlı barkod, C-21 süre kovası (okuma.md §3, §4): aynı tablo, yalnız gün/ad/sayı
  const e = env();
  for (const q of ["o=u&u=TR&s=b", "o=u&u=TR&s=b", "o=u&u=TR&s=y", "o=u&u=-&s=y", "o=s&k=b&z=1", "o=s&k=g&z=3", "o=s&k=c&z=0"]) {
    const r = await olc(e, q); if (r.status !== 204) ok(false, "204 bekleniyordu: " + q, r.status);
  }
  const t = tablo(e);
  ok(/2026-10-16 u:TR:b 2/.test(t) && /u:TR:y 1/.test(t) && /u:-:y 1/.test(t) && /s:b:1 1/.test(t) && /s:g:3 1/.test(t) && /s:c:0 1/.test(t), "ülke ve süre satırları", t);
  for (const q of ["o=u&u=ZZ&s=b", "o=u&u=TR&s=x", "o=s&k=b&z=9", "o=s&k=f&z=1"]) ok((await olc(e, q)).status === 400, "geçersiz 400: " + q);
  ok(!/ZZ|:9|s:f/.test(tablo(e)), "geçersiz değer tabloya girmez", tablo(e));
  const j = await (await w.fetch(new Request("https://x.workers.dev/yonetim/api/olcum", { headers: { "Authorization": "Bearer " + ANAHTAR } }), e)).json();
  const tr = (j.ozet.ulke || []).find((x) => x.u === "TR");
  ok(tr && tr.b === 2 && tr.y === 1 && j.ozet.sure.b.n === 1 && j.ozet.sure.g.n === 1, "yönetim: ülke oranı ve süre özeti", j.ozet);
}
{
  const e = env(); e.SAYAC = (() => { const m = new Map([["g:2026-10-16:s", "4"], ["g:2026-10-16:d", "1"]]); return { get: async (k) => m.get(k) ?? null, list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) }; })();
  const j = await (await w.fetch(new Request("https://x.workers.dev/yonetim/api/olcum", { headers: { "Authorization": "Bearer " + ANAHTAR } }), e)).json();
  ok(j.gunler[0].paylasim === 5 && j.ozet.paylasim === 5, "yönetim: paylaşım sayacı (KV) eklenir", j.ozet);
}
{
  const e = env(); e.SAYAC_LIMIT = lim(10);
  for (let i = 0; i < 10; i++) await olc(e, "o=a");
  ok((await olc(e, "o=a")).status === 429, "IP sınırı (11. istek)");
}
{ // C-21 bozma turu B5: ölçümün kendi sınırı varsa o kullanılır (paylaşım sayacının 10'u barkod başına 3 olayla 4. barkodu düşürüyordu)
  const e = env(); e.SAYAC_LIMIT = lim(10); e.OLCUM_LIMIT = lim(60);
  let s = []; for (let i = 0; i < 12; i++) s.push((await olc(e, "o=a")).status);
  ok(s.every((x) => x === 204), "OLCUM_LIMIT varken 12 istek geçer (SAYAC_LIMIT'e takılmaz)", s);
  for (let i = 12; i < 60; i++) await olc(e, "o=a");
  ok((await olc(e, "o=a")).status === 429, "OLCUM_LIMIT sınırı (61. istek)");
}
{ // ONYUZ-10: beklenmedik hata yalnız tür ve dosya:satır; bir günde en çok hataGunEnCok farklı satır, var olan satır sayılmayı sürdürür
  const e = env(), say = () => e.URUNLER.db.prepare("SELECT COUNT(*) AS n FROM olcum WHERE ad LIKE 'h:%'").get().n;
  ok((await olc(e, "o=h&h=TypeError&y=arayuz_sonuc.js:12&m=gizli")).status === 204 && /h:TypeError:arayuz_sonuc\.js:12 1/.test(tablo(e)) && !/gizli/.test(tablo(e)), "hata satırı, ileti yok", tablo(e));
  ok((await olc(e, "o=h&h=Uydurma&y=a.js:1")).status === 400, "bilinmeyen hata türü 400");
  for (let i = 0; i < 220; i++) await olc(e, "o=h&h=Error&y=a.js:" + i);
  ok(say() === 200, "farklı hata satırı sınırı", say());
  await olc(e, "o=h&h=TypeError&y=arayuz_sonuc.js:12"); ok(say() === 200 && /arayuz_sonuc\.js:12 2/.test(tablo(e)), "sınır doluyken var olan satır artar");
  const j = await (await w.fetch(new Request("https://x.workers.dev/yonetim/api/olcum", { headers: { "Authorization": "Bearer " + ANAHTAR } }), e)).json();
  ok(j.ozet.hata.length === 30 && j.ozet.hata[0].yer === "arayuz_sonuc.js:12" && j.ozet.hata[0].n === 2, "yönetim: hata listesi", j.ozet.hata[0]);
}
{ // wrangler.toml: OLCUM_LIMIT bağlaması tanımlı, dakikada en az 30 (barkod başına 3 olay × 10 barkod); ad alanı başka sınırla çakışmaz
  const fs = await import("node:fs"), t = fs.readFileSync(new URL("./wrangler.toml", import.meta.url), "utf8");
  const bl = t.split("[[ratelimits]]").slice(1).map((b) => ({ ad: (b.match(/name = "(\w+)"/) || [])[1], ns: (b.match(/namespace_id = "(\d+)"/) || [])[1], lim: +(b.match(/limit = (\d+)/) || [])[1], per: +(b.match(/period = (\d+)/) || [])[1] }));
  const o = bl.find((b) => b.ad === "OLCUM_LIMIT");
  ok(o && o.lim >= 30 && o.per === 60, "wrangler.toml OLCUM_LIMIT ≥ 30/dk", o);
  ok(new Set(bl.map((b) => b.ns)).size === bl.length, "ratelimit ad alanları (namespace_id) benzersiz", bl.map((b) => b.ad + ":" + b.ns));
}
{
  const e = env(); delete e.URUNLER;
  ok((await olc(e, "o=a")).status === 204, "D1 bağlı değilse sayılmadan 204");
}
ok(!KAYIT.some((s) => /1\.2\.3\.4/.test(s)), "hata kaydında IP yok", KAYIT);
console.log(fail ? fail + " hata" : "tamam");
process.exit(fail ? 1 : 0);
