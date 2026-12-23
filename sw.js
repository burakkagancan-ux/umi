// Uygulamanın çevrimdışı da açılabilmesi için ilk kurulumda önbelleğe alınan dosyalar (CORE) ve önbellek adı (CACHE): gen_sw.py üretir
// <uretilen gen_sw.py>
// Elle düzenlenmez: python3 uret.py (gen_sw.py) yazar. CACHE dosya içeriklerinin özeti; CORE kurulumda önbelleğe alınanlar.
const CACHE = "tagsis-d65f4b3081b3";
const CORE = [
  "./",
  "index.html",
  "ocr.html",
  "ansiklopedi.html",
  "yontem.html",
  "manifest.webmanifest",
  "favicon-16.png",
  "favicon-32.png",
  "icon-192.png",
  "apple-touch-icon.png",
  "fonts/ansiklopedi.css",
  "tema.css",
  "css/liste.css",
  "js/depo.js",
  "js/tema.js",
  "js/veri_surum.js",
  "js/giris_liste.js",
  "js/dil.js",
  "js/yukari.js",
  "js/alt_menu.js",
  "js/hareket.js",
  "js/uygulama_olcum.js",
  "js/uygulama_acilis.js",
  "js/arayuz_liste.js",
  "css/ocr.css",
  "js/giris_ocr.js",
  "js/arayuz_ortak.js",
  "js/magaza.js",
  "js/arayuz_premium.js",
  "js/arayuz_profil.js",
  "js/arayuz_sonuc.js",
  "js/arayuz_kozmetik.js",
  "js/arayuz_temizlik.js",
  "js/arayuz_karsilastir.js",
  "js/arayuz_paylas.js",
  "js/arayuz_kayit.js",
  "js/arayuz_son.js",
  "js/arayuz_aylik.js",
  "js/arayuz_barkod.js",
  "js/arayuz_rozet.js",
  "js/arayuz_eklediklerim.js",
  "js/arayuz_topluluk.js",
  "js/arayuz_besin.js",
  "js/arayuz_olcum.js",
  "js/arayuz_sayfa.js",
  "css/ansiklopedi.css",
  "js/giris_ansiklopedi.js",
  "js/sonuca_don.js",
  "js/arayuz_ansiklopedi.js",
  "css/yontem.css",
  "js/giris_yontem.js",
  "js/kopru.js",
  "js/ceviri.js",
  "js/ortak.js",
  "js/gida.js",
  "js/kozmetik.js",
  "js/eslesme.js",
  "js/degerlendirme.js",
  "js/temizlik.js",
  "js/karsilastir_ayar.js",
  "js/karsilastir.js",
  "js/paylas_ayar.js",
  "js/paylas.js",
  "js/kayit.js",
  "js/besin.js",
  "js/barkod.js",
  "js/topluluk.js",
  "js/rozet.js",
  "js/profil_kart.js",
  "js/kacin.js",
  "js/olcum.js",
  "js/ulke.js",
  "js/aylik.js",
  "js/foto.js",
  "js/yerel_oku.js",
  "js/premium.js",
  "js/ansiklopedi.js",
  "js/barkod_onek.js",
  "js/ulke_oz.js",
  "fonts/manrope-latin-ext-wght-normal.woff2",
  "fonts/manrope-latin-wght-normal.woff2",
  "icon-512.png",
  "icon-maskable-512.png",
  "data/ansiklopedi.json",
  "data/besin.json",
  "data/kozmetik.json",
  "data/kozmetik_inci.json",
  "data/tagsis.json",
  "data/arsiv.json",
  "data/durum.json",
  "data/e_kodlari.json",
  "data/eslesmeler.json",
  "data/ulke.json",
  "data/alerjen_sozluk.json",
  "data/bilesenler.json",
  "data/rozetler.json",
  "data/e_aciklama.json",
  "data/temizlik.json",
  "i18n/diller.json",
  "i18n/tr.json",
  "data/ansiklopedi_tr.json",
];
// Her gün değişen Bakanlık verisi: özete girmez, her durumda önce ağdan sorulur
const GUNLUK = ["data/arsiv.json", "data/durum.json", "data/tagsis.json"];
// Dosya başına içerik özeti (SHA-256'nın ilk 8 basamağı): kurulumda inen dosya bu sürümün dosyası mı
const OZET = {
  "index.html": "ac9d5d18",
  "ocr.html": "119ce069",
  "ansiklopedi.html": "4cb9f32e",
  "yontem.html": "bd13cd09",
  "manifest.webmanifest": "c6f4e39f",
  "favicon-16.png": "14f57c9d",
  "favicon-32.png": "b2d5d64a",
  "icon-192.png": "89e9788e",
  "apple-touch-icon.png": "53c910b7",
  "fonts/ansiklopedi.css": "d392e71f",
  "tema.css": "3f191e22",
  "css/liste.css": "511e9c9a",
  "js/depo.js": "f8fce6cf",
  "js/tema.js": "9d92fef1",
  "js/veri_surum.js": "aa15d3b7",
  "js/giris_liste.js": "ee105d26",
  "js/dil.js": "e5f6f155",
  "js/yukari.js": "d5ab2d74",
  "js/alt_menu.js": "d0ef8d07",
  "js/hareket.js": "026cf0f2",
  "js/uygulama_olcum.js": "05bf62e4",
  "js/uygulama_acilis.js": "657426b4",
  "js/arayuz_liste.js": "92070feb",
  "css/ocr.css": "a2493de3",
  "js/giris_ocr.js": "46f0d1da",
  "js/arayuz_ortak.js": "60518943",
  "js/magaza.js": "67894ec0",
  "js/arayuz_premium.js": "774fe111",
  "js/arayuz_profil.js": "2132727f",
  "js/arayuz_sonuc.js": "1aaa8f02",
  "js/arayuz_kozmetik.js": "925f7a86",
  "js/arayuz_temizlik.js": "d68d1c26",
  "js/arayuz_karsilastir.js": "91ecc63d",
  "js/arayuz_paylas.js": "702c4413",
  "js/arayuz_kayit.js": "2f510c3a",
  "js/arayuz_son.js": "3b5222b4",
  "js/arayuz_aylik.js": "85a44074",
  "js/arayuz_barkod.js": "5353fc40",
  "js/arayuz_rozet.js": "f3401058",
  "js/arayuz_eklediklerim.js": "2824f59d",
  "js/arayuz_topluluk.js": "138c56c9",
  "js/arayuz_besin.js": "15bf816b",
  "js/arayuz_olcum.js": "caaba11f",
  "js/arayuz_sayfa.js": "22068686",
  "css/ansiklopedi.css": "f003a052",
  "js/giris_ansiklopedi.js": "b3d9e6f6",
  "js/sonuca_don.js": "3850cf99",
  "js/arayuz_ansiklopedi.js": "64b3b2d4",
  "css/yontem.css": "25347af2",
  "js/giris_yontem.js": "14de703b",
  "js/kopru.js": "9fbd7a45",
  "js/ceviri.js": "ed608be4",
  "js/ortak.js": "bbf56b0a",
  "js/gida.js": "4a8af1c6",
  "js/kozmetik.js": "5035a6e6",
  "js/eslesme.js": "40eb885e",
  "js/degerlendirme.js": "8496b729",
  "js/temizlik.js": "c05b223a",
  "js/karsilastir_ayar.js": "b49c4e77",
  "js/karsilastir.js": "7e4364c1",
  "js/paylas_ayar.js": "0e4dad8d",
  "js/paylas.js": "d1631315",
  "js/kayit.js": "0993a60d",
  "js/besin.js": "3a8ec213",
  "js/barkod.js": "be3a235e",
  "js/topluluk.js": "71c8cfca",
  "js/rozet.js": "7bf3a03c",
  "js/profil_kart.js": "25ed3fd1",
  "js/kacin.js": "50d6a533",
  "js/olcum.js": "1b5d950e",
  "js/ulke.js": "973a63b9",
  "js/aylik.js": "b33f75dc",
  "js/foto.js": "5b27ee59",
  "js/yerel_oku.js": "e78506e0",
  "js/premium.js": "a20008a9",
  "js/ansiklopedi.js": "0e635051",
  "js/barkod_onek.js": "0e9295ef",
  "js/ulke_oz.js": "9b8029ec",
  "fonts/manrope-latin-ext-wght-normal.woff2": "3911b66d",
  "fonts/manrope-latin-wght-normal.woff2": "a30ddcd3",
  "icon-512.png": "0589f225",
  "icon-maskable-512.png": "fc088d7c",
  "data/ansiklopedi.json": "9e00f2f7",
  "data/besin.json": "5eef35ab",
  "data/kozmetik.json": "a463f0e8",
  "data/kozmetik_inci.json": "3d021243",
  "data/e_kodlari.json": "484630e2",
  "data/eslesmeler.json": "b4123948",
  "data/ulke.json": "faa46fec",
  "data/alerjen_sozluk.json": "a36e5c23",
  "data/bilesenler.json": "dca3007c",
  "data/rozetler.json": "b843b16f",
  "data/e_aciklama.json": "36b802e8",
  "data/temizlik.json": "666ca8ae",
  "i18n/diller.json": "d123e59c",
  "i18n/tr.json": "cd525f1c",
  "data/ansiklopedi_tr.json": "b28dd34a",
};
// </uretilen>
// Kurulumda inmeyen, dile ve sayfaya bağlı dosyalar: i18n/<dil>.json, i18n/veri/<dil>.json, data/ansiklopedi_<dil>.json, data/ansiklopedi/…,
// dile özel yazı tipi, i18n/manifest/<dil>.webmanifest. Kullanıcı yalnızca kendi dilini ve açtığı sayfaları indirir (YOL_HARITASI.md O-10). Boyut bütçesi: test/onbellek.js
const DINAMIK = /^(i18n\/|data\/ansiklopedi[_/]|fonts\/)[\w./-]+\.(json|css|woff2|webmanifest)$/;
// Kurulumda alınamazsa kurulumu düşürmeyenler: sayfa bunlarsız da çalışır (günlük veri önce ağdan okunur; görsel ve yazı tipinin yedeği var)
const SECMELI = (u) => GUNLUK.includes(u) || /\.(png|woff2)$/.test(u);
// Süreler ms (seçildi, doğrulanmadı): SINIR ağın yanıtı için beklenen en uzun süre; YAVAS bundan geç gelen sayfa "yavaş ağ" sayılır;
// INDIRME kurulumda dosya başına üst sınır (askıda kalan tek dosya güncellemeyi kilitlemesin; dosyalar birlikte indiğinden çok yavaş ağda
// her biri uzun sürer); SABIR yeni sürümün sayfasında geciken dosya için SINIR'dan sonraki ek bekleme
// (ikisinin toplamı sayfanın kendi süresinden, js/dil.js GETIR_SURE 8 sn, kısa olmalı); GUNLUK_INDIRME kurulumda, cihazda kopyası olan günlük veri için
const SINIR = 2500, YAVAS = 600, INDIRME = 180000, SABIR = 5000, GUNLUK_INDIRME = 30000;
const yol = (u) => new URL(u, self.registration.scope).pathname.slice(new URL(self.registration.scope).pathname.length);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const onbellek = () => caches.open(CACHE);
// Yalnız BU sürümün önbelleği: caches.match bütün önbelleklere bakar, yarım kalmış yeni kurulumdan dosya verebilirdi
// Önbellek bozuksa (hata ya da yanıtsız) kopya yok sayılır: ağ sağlamken sayfa yine açılır
const kopya = (req, nav) => Promise.race([onbellek().then((c) => c.match(req, { ignoreSearch: !!nav })), bekle(SINIR)]).catch(() => null);
const TAZELE = "__tazele";

/* ---------- Kurulum: ya bütün sürüm ya hiçbiri (ONYUZ-05) ----------
   Zorunlu dosyalardan biri inmezse kurulum düşer; eski sürüm ve önbelleği çalışmaya devam eder, tarayıcı sonraki açılışta yeniden dener.
   İnenler kalır (önbellek adı içerik özeti): yeniden deneme yalnız eksikleri indirir. İçerik OZET ile karşılaştırılır: yayından hemen
   sonra ara sunucu eski dosyayı verirse o dosya yeni sürüme karışmaz. Günlük veri en son, kurulum tamamlanınca iner: yarım kalan
   kurulumda eskiyip, etkinleşirken çalışan sürümün daha yeni listesinin yerine geçmesin. */
self.addEventListener("install", (e) => { e.waitUntil(kur().then(() => self.skipWaiting())); });
async function kur() {
  const c = await onbellek();
  const al = async (u, sure) => {
    const res = await Promise.race([indir(u), bekle(sure)]);
    if (!res) throw new Error("kurulum: " + u);
    await c.put(u, res);
  };
  const kod = CORE.filter((u) => !GUNLUK.includes(u));
  const s = await Promise.allSettled(kod.map(async (u) => { if (!await c.match(u)) await al(u, INDIRME); }));
  const eksik = kod.filter((u, i) => s[i].status === "rejected" && !SECMELI(u));
  if (eksik.length) throw new Error("kurulum yarım: " + eksik.length + " dosya");
  // İnmezse: çalışan sürümde kopyası varsa etkinleşirken o taşınsın diye buradaki silinir; başka kopya yoksa eldeki korunur
  await Promise.allSettled(GUNLUK.map(async (u) => {
    const baska = await baskaKopya(u);
    await al(u, baska || await c.match(u) ? GUNLUK_INDIRME : INDIRME).catch(() => baska && c.delete(u));
  }));
}
async function baskaKopya(u) {
  for (const k of await caches.keys()) if (k !== CACHE && await (await caches.open(k)).match(u)) return true;
  return false;
}
async function indir(u) {
  const res = await fetch(new Request(u, { cache: "reload" }));
  if (!res.ok) return null;
  const govde = await res.clone().arrayBuffer();   // gövde bütünüyle insin; yarım kalan dosya önbelleğe girmesin
  const oz = OZET[u === "./" ? "index.html" : u];
  if (oz && self.crypto && crypto.subtle) {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", govde));
    if (Array.from(h.slice(0, oz.length / 2), (b) => b.toString(16).padStart(2, "0")).join("") !== oz) return null;
  }
  return res;
}

/* ---------- Etkinleşme: ağa gidilmez ----------
   Sayfanın istekleri etkinleşme bitene dek bekler; burada ağ beklenirse uygulama açılmaz. Dile ve sayfaya bağlı dosyalar ve inmemiş günlük veri olduğu gibi
   taşınır, tazelenecekler TAZELE kaydına yazılır ve sonraki açılışlarda arka planda yenilenir (tazele). */
self.addEventListener("activate", (e) => { e.waitUntil(etkinles().then(() => self.clients.claim())); });
async function etkinles() {
  const yeni = await onbellek(), liste = new Set();
  for (const k of (await caches.keys()).filter((k) => k !== CACHE).reverse()) {   // en yeni önbellek önce: aynı dosyanın yenisi kalır
    const eski = await caches.open(k);
    for (const r of await eski.keys()) {
      const y = yol(r.url);
      if (!(GUNLUK.includes(y) || DINAMIK.test(y) && !CORE.includes(y)) || await yeni.match(r)) continue;
      const res = await eski.match(r);
      if (res) { await yeni.put(r, res); liste.add(y); }
    }
  }
  if (liste.size) await yeni.put(TAZELE, new Response(JSON.stringify([...liste])));
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
}
async function tazele() {
  const c = await onbellek(), not = await c.match(TAZELE);
  if (!not) return;
  const kalan = [];
  await Promise.all((await not.json()).map(async (u) => {
    // Bu sürümden yenisi yayındaysa onun metni bu önbelleğe girmesin; yeni sürüm kurulunca kendi tazelemesini yapar
    if (!GUNLUK.includes(u) && await Promise.race([yayin(5000), bekle(SINIR)]) !== "ayni") { kalan.push(u); return; }
    const r = await Promise.race([fetch(u, { cache: "no-cache" }).catch(() => null), bekle(INDIRME)]);
    if (r && r.ok) await c.put(u, r); else if (!r || r.status !== 404) kalan.push(u);
  }));
  if (kalan.length) await c.put(TAZELE, new Response(JSON.stringify(kalan))); else await c.delete(TAZELE);
}

/* ---------- İstekler (ONYUZ-02) ----------
   Önce ağ, ama en çok SINIR kadar; süre dolar, bağlantı kurulamaz ya da sunucu hata (5xx, 429) verirse önbellekteki kopya.
   Sürüm karışmasın diye karar sayfa açılırken verilir. Sayfa önbellekten açıldıysa o sayfanın kod, çeviri ve veri istekleri de aynı
   önbellekten gelir (KAYITLI). Sayfa ağdan geldiyse geciken dosyada yayındaki sürüme bakılır (SURUM: gelen sayfa kopyadan farklıysa ya da açılışta sorulan
   sw.js'in CACHE adı başkaysa yeni; sayfa farkı, ara sunucu sw.js'i bayat verse de yeni sürümü gösterir):
   aynı sürümse kalanlar önbellekten; yeni sürümse eski kopya son çaredir, ağ SABIR kadar daha beklenir; bilinmiyorsa yalnız o dosya kopyadan.
   Bakanlık verisi (GUNLUK) her durumda önce ağdan sorulur.
   cache: "no-cache": tarayıcının HTTP önbelleği (GitHub Pages max-age=600) atlanır, her dosya sunucuya sorulur (değişmediyse 304, ucuz).
   Yoksa yayından sonraki 10 dakikada yeni tr.json ile eski arayuz.js karışıp ekranda çeviri anahtarı görünebiliyordu (14.10.2026). */
const KAYITLI = new Set();   // önbellekten açılan sayfaların istemci kimlikleri
const SURUM = new Map();     // sayfa → yayındaki sürüm sözü: "ayni" | "yeni" | null (öğrenilemedi)
const kirp = (k) => { if (k.size > 50) k.delete(k.keys().next().value); };
function isaretle(id) { if (!id) return; KAYITLI.add(id); kirp(KAYITLI); }
let sorulan = { an: 0, soz: null };
// Yayındaki sürüm; son `ms` içinde sorulduysa aynı yanıt
function yayin(ms) {
  if (!sorulan.soz || Date.now() - sorulan.an >= ms) sorulan = { an: Date.now(), soz: fetch("sw.js", { cache: "no-cache" }).then((r) => r.ok ? r.text() : "").then((m) => {
    const x = /const CACHE = "([^"]+)"/.exec(m);
    return x && (x[1] === CACHE ? "ayni" : "yeni");
  }).catch(() => null) };
  return sorulan.soz;
}
function surumSor(id, farkli) {
  if (!id) return;
  const soz = yayin(0);
  SURUM.set(id, Promise.resolve(farkli).then((f) => f ? "yeni" : soz));
  kirp(SURUM);
}
const surum = (id, ms) => Promise.race([Promise.resolve(SURUM.get(id)), bekle(ms || 0)]);
const iyi = (r) => !!r && r.status < 500 && r.status !== 429;
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.mode === "navigate") { e.respondWith(gezinme(e)); e.waitUntil(tazele().catch(() => null)); return; }
  if (KAYITLI.has(e.clientId) && !GUNLUK.includes(yol(req.url))) e.respondWith(kayitli(e));
  else e.respondWith(agdan(e));
});
async function gezinme(e) {
  const req = e.request, bas = Date.now(), ag = fetch(req, { cache: "no-cache" });
  const k = kopya(req, true);   // index.html?q=... gibi adresler için sorgu kısmı yok sayılır
  const kg = Promise.race([k.then((h) => h && h.clone().arrayBuffer()), bekle(SINIR)]).catch(() => null);
  // Sayfa bütünüyle insin: başlık gelip gövde askıda kalırsa boş ekran yerine kopya açılır
  const sayfa = Promise.race([ag.then((r) => r.clone().arrayBuffer().then((g) => ({ r, g }))).catch(() => null), bekle(SINIR)]);
  const farkli = Promise.all([sayfa, kg]).then(([s, g]) => !!s && s.r.ok && !!g && !ayni(s.g, g));
  surumSor(e.resultingClientId, farkli);
  const s = await sayfa;
  const geldi = !!s && iyi(s.r);
  if (geldi && Date.now() - bas <= YAVAS) return s.r;
  const hit = await k;
  if (!hit) return ag.catch(cevrimdisi);
  // Yavaş ağda sayfa değişmemişse kalan dosyalar ağ beklenmeden aynı önbellekten gelir (ETag her yayında değişebilir, içeriğe bakılır)
  if (geldi && (!s.r.ok || !await kg || await farkli)) return s.r;
  isaretle(e.resultingClientId);
  return hit;
}
function ayni(a, b) {
  const x = new Uint8Array(a), y = new Uint8Array(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
}
// Önbellekten açılan sayfanın dosyası. Eski sürümden taşınıp henüz tazelenmemiş dil dosyası önce ağdan: yeni kodla eski metin karışmasın
async function kayitli(e) {
  const y = yol(e.request.url);
  if (DINAMIK.test(y) && !CORE.includes(y) && await bayat(y) && await surum(e.clientId, YAVAS) === "ayni") return agdan(e);
  return await kopya(e.request) || agdan(e);
}
const bayat = (y) => kopya(TAZELE).then((n) => n ? n.json() : []).then((l) => l.includes(y)).catch(() => false);
async function agdan(e) {
  const req = e.request, y = yol(req.url), ag = fetch(req, { cache: "no-cache" });
  e.waitUntil(Promise.race([ag.then((r) => sakla(req, y, r.ok && r.clone(), e.clientId)).catch(() => null), bekle(INDIRME)]));
  if (!SURUM.has(e.clientId)) surumSor(e.clientId);   // sayfa açıkken servis çalışanı yeniden başladıysa bilgi silinmiştir
  let r = await Promise.race([ag.catch(() => null), bekle(SINIR)]);
  if (iyi(r)) return r;
  const hit = await kopya(req);
  if (!hit) return r || ag;             // kopyası yok: ağın kendi yanıtı (süreyi sayfa sınırlar, js/dil.js jsonGetir)
  if (GUNLUK.includes(y)) return hit;
  const s = await surum(e.clientId);
  if (s === "ayni") isaretle(e.clientId);   // kalan dosyalar için yeniden beklenmesin; içerik zaten aynı
  if (s !== "yeni") return hit;
  const yine = ag.then((x) => iyi(x) ? x : Promise.reject(x)).catch(() => bekle(300).then(() => fetch(req, { cache: "no-cache" })));
  r = await Promise.race([yine.catch(() => null), bekle(SABIR)]);
  return iyi(r) ? r : hit;
}
// Kurulumda inen dosyanın üstüne yazılmaz: önbellek tek sürüm kalır, yenisi yeni kurulumla gelir. Günlük veri her
// zaman, dinamik dosya yalnız yayındaki sürümün hâlâ bu sürüm olduğu görülürse yenilenir (sayfa açıkken yeni sürüm yayınlanmış olabilir)
async function sakla(req, y, res, id) {
  if (!res) return;
  const c = await onbellek();
  if (!GUNLUK.includes(y) && await c.match(req) && (CORE.includes(y) || await surum(id, SINIR) === "yeni" || await Promise.race([yayin(5000), bekle(SINIR)]) !== "ayni")) return;
  await c.put(req, res);
}
// İnternet yok ve istenen sayfa bu cihazda yok: başka sayfa açılmaz, açıkça söylenir (dil: cihazın dili, inmemişse İngilizce,
// o da yoksa Türkçe). Önbellek okunamıyorsa tarayıcının kendi hata sayfası çıkar
async function cevrimdisi() {
  const c = { match: kopya }, diller = [...(self.navigator.languages || []), "en", "tr"].map((d) => d.slice(0, 2));
  let m = null, dil = "tr";
  for (const d of diller) {
    const h = await c.match("i18n/" + d + ".json"), s = h && await h.json().catch(() => null);
    if (s && s["ortak.cevrimdisi"]) { m = s; dil = d; break; }
  }
  if (!m) return Response.error();
  const html = (x) => String(x || "").replace(/[&<>"]/g, (k) => "&#" + k.charCodeAt(0) + ";");
  return new Response('<!doctype html><html lang="' + dil + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Umi</title>' +
    '<body dir="auto" style="font:18px/1.5 system-ui;padding:24px"><p>' + html(m["ortak.cevrimdisi"]) + '</p><p><a href="">' + html(m["ocr.tekrar"]) + "</a></p>",
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
// Sayfa kullandığı dile ve sayfaya bağlı dosyaları bildirir (js/dil.js dilOnbellege); önbellekte yoksa indirilir
self.addEventListener("message", (e) => {
  const u = e.data && e.data.onbellek;
  if (!Array.isArray(u)) return;
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(u.filter((x) => typeof x === "string" && DINAMIK.test(x)).map((x) =>
    c.match(x).then((hit) => hit || c.add(x).catch(() => null))))));
});
