// Etiket Oku OCR Worker'ı (Cloudflare Workers)
// Görev: ocr.html'den gelen fotoğrafı Google Cloud Vision'a gönderip okunan metni döndürmek.
//
// İstek:  POST { "image": "<base64 JPEG/PNG, data: öneki olmadan>" }
// Yanıt:  200 { "text": "..." }  |  4xx/5xx { "error": "Türkçe açıklama", "kod": "…" }
//         kod: sik (429, ağın dakikalık sınırı) | yogun (429, ortak sınır ya da Google kotası) | buyuk (413) | bicim (400/415) | sure (504)
//              gecici (500/502/503) | tavan (503, aylık Google tavanı, C-19) | gun (503, günlük Google tavanı) | kisi (429, ağın günlük sınırı) | koken (403)
//
// Gizlilik: fotoğraf ve okunan metin hiçbir yere yazılmaz, kayda (log) geçirilmez.
// Hata kaydı (Workers Logs, 15.10.2026): yalnızca kayit() satırları; olay adı ve kısa ayrıntı. IP, fotoğraf, metin, barkod ve
// katkıcı kimliği yazılmaz. İstek kayıtları (invocation logs, IP ve başlık içerir) wrangler.toml'da kapalı.
//
// Ortam (Cloudflare panelinde / wrangler.toml):
//   VISION_KEY      gizli (secret)  Google Cloud Vision API anahtarı
//   ALLOWED_ORIGIN  değişken/gizli  https://burakkagancan-ux.github.io (virgülle birden çok adres verilebilir)
//   IP_LIMIT        rate limit      ağ başına (IPv4 adresi, IPv6 /64) dakikada en fazla istek (wrangler.toml); aşağıdaki IP sınırları da böyle
//   GLOBAL_LIMIT    rate limit      tüm kullanıcılar için dakikada Google'a gidecek en fazla istek (Cloudflare konumu başına)
//   SAYAC           KV (isteğe bağlı) anonim paylaşım sayacı; bağlı değilse /sayac istekleri sayılmadan 204 döner
//   SAYAC_LIMIT     rate limit      paylaşım sayacı için IP başına sınır
//   OLCUM_LIMIT     rate limit      ölçüm (/olcum) için IP başına sınır (yoksa SAYAC_LIMIT)
//
//   URUNLER         D1 (isteğe bağlı) barkodlu ürün veritabanı (kullanıcı katkısı); bağlı değilse /urun sessizce devre dışı
//   BARKOD_LIMIT    rate limit      barkod uç noktaları için IP başına sınır
//   ARANAN_LIMIT    rate limit      aynı IP + barkod için dakikada bir arama sayımı (G-04)
//   KATKI_TUZ       gizli (secret, isteğe bağlı, en az 32 karakter) katkı izinin anahtarı (katkiIz); yoksa iz yazılmaz
//   OCR_AY_TAVAN    değişken (wrangler.toml [vars]) ayda Google'a gidecek en çok okuma (C-19); doluysa 503 {error, kod: "tavan"},
//                   denetlenemezse (geçersiz değer, D1 yok/hata) 503 {error, kod: "gecici"}
//   OCR_GUN_TAVAN   değişken: bütün kullanıcılar için günde Google'a gidecek en çok okuma (W-05); doluysa 503 {error, kod: "gun"}
//   OCR_AG_GUN, OCR_BLOK_GUN  değişken: ağ başına ve IPv6 /48 başına günde en çok okuma; doluysa 429 {error, kod: "kisi"}
//
// Barkod (08.10.2026):
//   GET  /off/:barkod   Open Food Facts / Open Beauty Facts / Open Products Facts'te arar (kullanıcının IP'si üçüncü tarafa gitmez;
//                       yanıt 1 gün önbellekte). 200 {bulundu, db, ad, marka, t, metin:{dil: metin}}
//                       Hiçbiri bulmadıysa ve biri bile yanıt veremediyse 503 {error, kod: "off_hata"}, önbelleğe yazılmaz
//   GET  /urun/:barkod  kendi veritabanımız: aynı barkoda gelen katkılar benzerliğe göre gruplanır; farklı zamanlarda gelen iki
//                       benzer katkı "doğrulanmış" sayılır. 200 {bulundu, tur, dil, metin, t, dogrulandi, sayi}
//   POST /urun          {kod, tur, dil, metin, kim?} katkı (yalnızca kullanıcının açık izniyle gönderilir). IP, cihaz ya da kişisel bilgi saklanmaz.
//                       kim: cihazda bir kez rastgele üretilen takma katkıcı kimliği (32 onaltılık hane; kişisel bilgiden türetilmez, O-22).
//                       Katkıları ileride rozet ve "Katkılarım" için sahibine yazmaya yarar; GET yanıtında hiç görünmez.
//   POST /katki         {kim} Eklediklerim ve ürün rozetleri (G-02): bu kimliğin eklediği barkodlar, durumları (bekliyor / doğrulandı,
//                       öncü, doğrulayıcı) ve türe göre sayılar. Kimlik URL'de değil gövdede (kayıtlara ve önbelleklere geçmesin).
//                       200 {eklenen, avci, oncu, dogrulayici: {tür: sayı}, urunler: [{kod, tur, t, dogrulandi, oncu, dogrulayici, ozet}]}
//                       Başkalarının metni ve kimliği yanıta girmez. Kimlik yoksa sayım yok (400).
//   POST /aranan        {kod, tur} Topluluk (G-04): uygulama barkodda içerik bulamayınca bir kez bildirir; barkod başına arama sayısı artar.
//                       Yalnızca barkod, tür, sayı ve ilk/son arama zamanı saklanır; IP, kimlik ya da cihaz bilgisi yok. İçeriği olan
//                       barkod sayılmaz. Aynı IP aynı barkodu dakikada en çok bir kez sayar (ARANAN_LIMIT; IP saklanmaz).
//                       200 {n} (bu barkod kaç kez arandı) | {n: 0, icerikVar: true}
//   GET  /topluluk?tur= Ortak hedef ve eksik ürünler: {sayilar: {urun, dogrulanan: {tür: n}}, eksik: [{kod, tur, n, son}], t}. Herkese açık,
//                       kişisel veri yok; 10 dakika önbellekte. eksik: çok aranan ama içeriği olmayan barkodlar (en çok 50).
//   POST /besin         {kod, besin: {b, lt, birim}, kim?} besin tablosu katkısı (A-02; yalnızca kullanıcının açık izniyle). İçerik katkısından
//                       ayrı tabloda: içeriği OFF'tan gelen ya da hiç olmayan barkoda da eklenebilir. Aynı katkıcı kimliği aynı barkodda
//                       tek satırdır (düzeltince yenilenir). GET /urun yanıtında seçilen tablo: {besin, besinT, besinDogrulandi} (içerik
//                       bulunmasa da). O-26: farklı katkıcıların uyuşan iki tablosu "doğrulanmış" sayılır ve önce gösterilir (barkod.js besinSec).
//   OFF verisi D1'e yazılmaz (ODbL ayrımı).
//
// Katkı denetimi (O-21/O-26, 14.10.2026): GET /yonetim sayfası ve /yonetim/api/* (ayrıntı src/yonetim.js). Veri uç noktaları gizli
//   YONETIM_ANAHTARI (en az 32 karakter; panelde Secret) ile açılır; tanımlı değilse yönetim kapalı (404). CORS başlığı yok.
//
// Paylaşım sayacı: POST /sayac?t=s|d (gövdesiz) günlük toplamı bir artırır (s: paylaşım menüsü, d: indirme).
//   Ürün, metin, IP ya da kişisel bilgi saklanmaz; anahtar yalnızca "g:YYYY-AA-GG:t". GET /sayac son 60 günün toplamlarını yalnız
//   yönetim anahtarıyla döndürür (Authorization: Bearer; yoksa 401 ve KV okunmaz, W-11).
//
// Ölçüm (A-03, 16.10.2026): POST /olcum?o=a|n|t|d7|d30[&k=f|b|y&m=gida|koz|tem][&ilk=YYYY-AA-GG] (gövdesiz) D1 `olcum` tablosunda
//   (gun, ad) satırını bir artırır: a günlük açan cihaz, n yeni cihaz, t:<kaynak>:<tür> tarama, d7/d30 geri dönüş (gun = ilk kullanım günü).
//   Kimlik, ürün, metin, barkod ve IP yazılmaz; bilinmeyen değer 400 (js/olcum.js olcumAnahtar). Okuma yalnızca yönetim sayfasından.
//   o=h&h=<hata türü>&y=<dosya:satır>: uygulamadaki beklenmedik hata (ONYUZ-10); ileti ve yığın gelmez, tür sabit listeden.
//   KV yerine D1: ücretsiz katmanda KV günde 1.000, D1 100.000 yazma; UPSERT eşzamanlı istekte de sayıyı kaybetmez.

import { duz, jsonOku } from "./govde.js";
import { kurucu } from "./kurucu.js";
import { barkodGecerli, besinKatki, besinOff, besinSec, katkiOzet, kisitliKosul, sozcukler, toplamFark, toplulukSay, urunSec } from "./barkod.js";
import { YONETIM_CSP, YONETIM_CSS, YONETIM_HTML, YONETIM_JS, ocrAy, ocrGun, sayacGunler, toplamUygula, yonetimApi, yonetimYetki } from "./yonetim.js";
import { OLCUM_AYAR, olcumAnahtar } from "../../js/olcum.js";
import { barkodKisitli } from "../../js/barkod.js";
// C-10: ürünü tanımlamayan barkod (GS1 önek tablosu, kaynak/gs1_onek.tsv) OFF'a sorulmaz, D1'de aranmaz, hiçbir tabloya yazılmaz. Uygulama da
// aramaz; bu denetim eski uygulama sürümleri ve doğrudan istekler için. Yanıt: GET → bulundu:false + kisitli, POST → 400 + kisitli.
const KISITLI = { error: "Bu barkod bir ürünü tanımlamaz (mağaza içi, yayın ya da kupon); katkı alınmaz." };

// C-19 aylık Google tavanı (17.12.2026, belgeler/mimari/okuma.md §2): OCR_AY_TAVAN (wrangler.toml [vars]) tanımlıysa Google'a giden her
// istek önce D1 `ocr_ay` tablosunda bu ayın sayacından tek UPSERT ile ayrılır; tavan doluysa Google'a gidilmez, 503 {kod: "tavan"}.
// Ay Google faturasının ayı: Pasifik saati (America/Los_Angeles). Ayrılan istek Google hata verse de geri verilmez (tavan muhafazakâr
// kalır). Tavan tanımlı ama geçersizse ya da D1 yoksa/çalışmıyorsa Google'a gidilmez (fatura sınırı kullanılabilirlikten önce gelir).
// Tanımlı değilse tavan yok (yerel testler); üretimde tanımlı olduğunu test/ocr_tavan_ayar.js denetler.
const TAVAN = { error: "Bu ayın fotoğraf okuma kapasitesi doldu. Barkodu okutabilir ya da içerik listesini elle yazabilirsiniz.", kod: "tavan" };
// Günlük tavan (W-05, kullanıcı kararı 28.12.2026: bütün kullanıcılar için günde 100; seçildi, ölçülmedi): çok ağdan gelen kötüye kullanım ayın
// hakkını bir günde bitirmesin. Aynı tabloda, anahtarı Pasifik günü ("YYYY-AA-GG"; ay anahtarıyla karışmaz). OCR_GUN_TAVAN tanımsızsa uygulanmaz.
const GUN = { error: "Bugünün fotoğraf okuma kapasitesi doldu. Barkodu okutabilir ya da içerik listesini elle yazabilirsiniz; yarın yeniden deneyebilirsiniz.", kod: "gun" };
// Tavan denetlenemedi (D1 yok/hata, değer geçersiz): yine Google'a gidilmez ama kullanıcıya "ay doldu" denmez (bozma turu 17.12.2026, D-1)
const GECICI = { error: "Fotoğraf okuma şu an kullanılamıyor. Biraz sonra yeniden deneyin ya da barkodu okutun.", kod: "gecici" };
// ayir false: yalnız yoklar, yazmaz (W-04, W-14: dolu tavanda ne ağın günlük hakkı ne ortak dakikalık hak harcanır). Kesin sınır yine
// ayir true'daki tek UPSERT'tür; yoklama ile ayırma arasına başka istek girerse tavan aşılmaz.
// Önce gün, sonra ay ayrılır: gün doluysa aylık sayaç artmaz. Yoklamada önce ay: dolu ayda "yarın yeniden deneyin" denmesin.
async function ocrTavan(env, ayir) {
  const simdi = Date.now(), ay = [env.OCR_AY_TAVAN, () => ocrAy(simdi), TAVAN, "tavan"], gun = [env.OCR_GUN_TAVAN, () => ocrGun(simdi), GUN, "gun_tavan"];
  const l = (ayir ? [gun, ay] : [ay, gun]).filter((x) => x[0] !== undefined);
  if (!l.length) return { ok: true };
  for (const [deger, , , ad] of l) if (!sinirGecerli(deger)) { kayit(ad + "_gecersiz", String(deger).slice(0, 20)); return { ok: false, durum: 503, yanit: GECICI }; }
  if (!env.URUNLER) { kayit("tavan_d1_yok"); return { ok: false, durum: 503, yanit: GECICI }; }
  try {
    const db = await d1(env);
    for (const [deger, anahtar, yanit, ad] of l) {
      const k = anahtar(), tavan = Number(deger);
      let yer;
      if (ayir) yer = await db.prepare("INSERT INTO ocr_ay (ay, n) VALUES (?, 1) ON CONFLICT(ay) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n").bind(k, tavan).first();
      else { const r = await db.prepare("SELECT n FROM ocr_ay WHERE ay = ?").bind(k).first(); yer = !r || r.n < tavan; }
      if (!yer) { kayit(ad + "_doldu"); return { ok: false, durum: 503, yanit }; }
    }
    return { ok: true };
  } catch (e) { kayit("tavan_d1_hata", e && e.message); return { ok: false, durum: 503, yanit: GECICI }; }
}
function sinirGecerli(x) { const n = Number(x); return Number.isInteger(n) && n >= 1; }

// C-19 ek, ağ başına günlük sınır (kullanıcı kararı 17.12.2026: tek kişi aylık tavanı tek başına dolduramasın). OCR_AG_GUN (wrangler.toml
// [vars]) tanımlıysa aynı ağdan (IPv4 adresi, IPv6 /64: agOnek) bir günde (Pasifik saati) Google'a en çok bu kadar istek gider; doluysa
// 429 {kod: "kisi"} ve aylık tavana dokunulmaz. Ağ saklanmaz: D1 `ocr_ag` yalnız HMAC(KATKI_TUZ, "ocr:" + ağ + ":" + gün) ilk 8 baytını
// tutar (gün girdiği için iki günün satırı birbirine bağlanamaz), dünden eski satırlar o günün ilk isteğinde silinir.
// Fatura sınırı aylık tavandır; bu sınır adalet içindir: KATKI_TUZ yoksa ya da kısaysa sınır uygulanmaz (yönetimde "kapalı" görünür),
// değer geçersizse ya da D1 çalışmıyorsa Google'a gidilmez (GECICI, aylık tavanla aynı). OCR_AG_GUN × 31 < OCR_AY_TAVAN (test/ocr_tavan_ayar.js).
const KISI = { error: "Bugün bu bağlantıdan yapılabilecek fotoğraf okuma sayısı doldu. Barkodu okutabilir ya da içerik listesini elle yazabilirsiniz; yarın yeniden deneyebilirsiniz.", kod: "kisi" };
export function agSinirAcik(env) { return env.OCR_AG_GUN !== undefined && !!env.KATKI_TUZ && String(env.KATKI_TUZ).length >= 32; }
// W-05 (kullanıcı kararı 28.12.2026): bir bağlantı çoğu kez /48 alır ve içinde 65.536 ayrı /64 seçebilir; bu yüzden IPv6'da /48 başına da
// günlük sınır var (OCR_BLOK_GUN; seçildi, ölçülmedi). İzi aynı tabloda "48:" önekiyle durur, yanıtı aynı (kisi).
async function ocrAg(env, request, ayir) {   // ayir: ocrTavan ile aynı
  if (env.OCR_AG_GUN === undefined) return { ok: true };
  for (const x of [env.OCR_AG_GUN, env.OCR_BLOK_GUN]) if (x !== undefined && !sinirGecerli(x)) { kayit("ag_sinir_gecersiz", String(x).slice(0, 20)); return { ok: false, durum: 503, yanit: GECICI }; }
  if (!agSinirAcik(env)) { if (ayir) kayit("ag_sinir_tuz_yok"); return { ok: true }; }
  if (!env.URUNLER) { kayit("tavan_d1_yok"); return { ok: false, durum: 503, yanit: GECICI }; }
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip) { kayit("ag_ip_yok"); return { ok: false, durum: 503, yanit: GECICI }; }
  const simdi = Date.now(), gun = ocrGun(simdi), blok = env.OCR_BLOK_GUN === undefined ? "" : agBlok(ip);
  const l = [["", agOnek(ip), Number(env.OCR_AG_GUN)]];
  if (blok) l.push(["48:", blok, Number(env.OCR_BLOK_GUN)]);
  try {
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(env.KATKI_TUZ)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const db = await d1(env);
    for (const [on, ag, sinir] of l) {
      const h = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("ocr:" + ag + ":" + gun)));
      const iz = on + [...h.slice(0, 8)].map((x) => x.toString(16).padStart(2, "0")).join("");
      if (!ayir) {
        const v = await db.prepare("SELECT n FROM ocr_ag WHERE gun = ? AND iz = ?").bind(gun, iz).first();
        if (v && v.n >= sinir) { kayit("ag_sinir_doldu"); return { ok: false, durum: 429, yanit: KISI }; }
        continue;
      }
      const r = await db.prepare("INSERT INTO ocr_ag (gun, iz, n) VALUES (?, ?, 1) ON CONFLICT(gun, iz) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n")
        .bind(gun, iz, sinir).first();
      if (!r) { kayit("ag_sinir_doldu"); return { ok: false, durum: 429, yanit: KISI }; }
      if (r.n === 1) await db.prepare("DELETE FROM ocr_ag WHERE gun < ?").bind(ocrGun(simdi - 86_400_000)).run();
    }
    return { ok: true };
  } catch (e) { kayit("tavan_d1_hata", e && e.message); return { ok: false, durum: 503, yanit: GECICI }; }
}

const MAX_BODY = 4_000_000;         // ~4 MB (eski Worker'la aynı); uygulama 1800 px JPEG gönderir (genelde 0,3-1 MB)
const VISION_TIMEOUT_MS = 20_000;
const KUTU_EN_COK = 3000;             // istek {kutu: true} ise döndürülen en çok sözcük kutusu (yanıt boyutu sınırı)

// Vision fullTextAnnotation → sözcük kutuları (A-02, besin tablosunu konumdan kurmak için; yalnızca {kutu: true} isteyene).
// Yalnızca ilk sayfa (fotoğrafta Vision tek sayfa verir). boyut: [genişlik, yükseklik]; kutu_surum: alan eklenirse artar (yeni alan sona).
// kutu: [[sözcük, x0, y0, x1, y1, x2, y2, x3, y3, blok, satır_sonu], …] Vision'ın okuma sırasıyla; köşeler Vision'daki sırayla
// (yazının sol üstünden saat yönünde: fotoğraf dönükse x0,y0 → x1,y1 yazının yönüdür); eksik koordinat 0; blok = Vision bloğunun sırası;
// satır_sonu 1 = sözcükten sonra satır biter (detectedBreak LINE_BREAK / EOL_SURE_SPACE). Bozuk yapı istisna atmaz, o parça atlanır.
const KUTU_SURUM = 1;
const dizi = x => (Array.isArray(x) ? x : []);
const tam = x => { const n = Math.round(Number(x)); return Number.isFinite(n) ? n : 0; };
export function visionKutular(fta) {
  const kutu = [], sayfa = (fta && dizi(fta.pages)[0]) || {};
  let kesik = false;
  tum: for (const [b, bl] of dizi(sayfa.blocks).entries()) {
    for (const pa of dizi(bl && bl.paragraphs)) for (const wd of dizi(pa && pa.words)) {
      const sem = dizi(wd && wd.symbols).filter(x => x && typeof x.text === "string");
      const yazi = sem.map(x => x.text).join("");
      if (!yazi) continue;
      if (kutu.length >= KUTU_EN_COK) { kesik = true; break tum; }
      const v = dizi(wd.boundingBox && wd.boundingBox.vertices), k = [yazi];
      for (let i = 0; i < 4; i++) k.push(tam(v[i] && v[i].x), tam(v[i] && v[i].y));
      const br = (((sem[sem.length - 1].property || {}).detectedBreak) || {}).type;
      k.push(b, br === "LINE_BREAK" || br === "EOL_SURE_SPACE" ? 1 : 0);
      kutu.push(k);
    }
  }
  const sonuc = { boyut: [tam(sayfa.width), tam(sayfa.height)], kutu_surum: KUTU_SURUM, kutu };
  if (kesik) sonuc.kutu_kesik = true;
  return sonuc;
}

// Android uygulamasının (Capacitor WebView) sayfa adresi: her kurulumda aynı, sır değil. Paneldeki listeye elle yazılmaz ki
// panel boşalınca ya da değişince yayındaki uygulama fotoğraf okuma, topluluk ve kurucu sayacından kopmasın.
// Kimlik kanıtı değildir (başka Capacitor uygulamaları da bu adresi kullanır): sınırlar öteki kökenlerle aynı işler (test_koken_kota.mjs).
const ANDROID_KOKEN = "https://localhost";
function origins(env) {
  return [...(env.ALLOWED_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean), ANDROID_KOKEN];
}

function cors(env, origin) {
  const list = origins(env);
  return {
    "Access-Control-Allow-Origin": list.includes(origin) ? origin : list[0] || "",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function kayit(olay, ayrinti) {
  console.error(JSON.stringify(ayrinti == null ? { olay } : { olay, ayrinti: String(ayrinti).slice(0, 200) }));
}

function reply(env, origin, status, obj, extra) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors(env, origin), ...(extra || {}) },
  });
}

async function sayac(request, env, allowed, R) {
  if (request.method === "GET") {   // W-11: her okuma onlarca KV işlemidir; yalnız yönetim anahtarıyla, anahtar denemesi de sınırlı
    if (!(await sinirda(env.BARKOD_LIMIT, "yonetim:" + agAnahtar(request)))) return R(429, { error: "Çok sık istek. Biraz sonra tekrar deneyin." }, { "Retry-After": "60" });
    if (await yonetimYetki(env, request) !== "tamam") return R(401, { error: "Paylaşım sayıları yönetim sayfasındadır." });
    if (!env.SAYAC) return R(200, { gunler: {}, not: "Sayaç bağlı değil." });
    return R(200, { gunler: await sayacGunler(env.SAYAC) });
  }
  if (request.method !== "POST") return R(405, { error: "Yalnızca POST isteği kabul edilir." });
  if (!allowed) return R(403, { error: "Bu adresten istek kabul edilmiyor." });
  if (!(await sinirda(env.SAYAC_LIMIT, "sayac:" + agAnahtar(request)))) return new Response(null, { status: 429 });
  if (!env.SAYAC) return new Response(null, { status: 204 });
  const t = new URL(request.url).searchParams.get("t") === "d" ? "d" : "s";
  const key = "g:" + new Date().toISOString().slice(0, 10) + ":" + t;
  const n = Number(await env.SAYAC.get(key)) || 0;   // yaklaşık sayım: aynı anda gelen iki istek tek sayılabilir
  await env.SAYAC.put(key, String(n + 1));
  return new Response(null, { status: 204 });
}

async function olcum(request, env, allowed, R) {
  if (request.method !== "POST") return R(405, { error: "Yalnızca POST isteği kabul edilir." });
  if (!allowed) return R(403, { error: "Bu adresten istek kabul edilmiyor." });
  // Kendi sınırı (OLCUM_LIMIT, dakikada 60): barkod başına 3 olay (t, s, u) gider; paylaşım sayacının 10'u art arda okutmada ve ortak
  // IP'de (CGNAT) 4. barkodu düşürüyordu (C-21 bozma turu B5). Bağlama yoksa eski sınır. IP saklanmaz, yalnızca sınırın anahtarı.
  if (!(await sinirda(env.OLCUM_LIMIT || env.SAYAC_LIMIT, "olcum:" + agAnahtar(request)))) return new Response(null, { status: 429 });
  const a = olcumAnahtar(new URL(request.url).searchParams, Date.now());
  if (!a) return R(400, { error: "Geçersiz ölçüm." });
  if (!env.URUNLER) return new Response(null, { status: 204 });
  const db = await d1(env);
  // Hata satırı (ONYUZ-10) istemcinin yazdığı yerden oluşur: günde en çok hataGunEnCok farklı satır, var olan satır her zaman artar
  if (a.ad.startsWith("h:")) await db.prepare("INSERT INTO olcum (gun, ad, n) SELECT ?1, ?2, 1 WHERE EXISTS (SELECT 1 FROM olcum WHERE gun = ?1 AND ad = ?2) OR (SELECT COUNT(*) FROM olcum WHERE gun = ?1 AND ad >= 'h:' AND ad < 'h;') < ?3 ON CONFLICT (gun, ad) DO UPDATE SET n = n + 1").bind(a.gun, a.ad, OLCUM_AYAR.hataGunEnCok).run();
  else await db.prepare("INSERT INTO olcum (gun, ad, n) VALUES (?, ?, 1) ON CONFLICT (gun, ad) DO UPDATE SET n = n + 1").bind(a.gun, a.ad).run();
  return new Response(null, { status: 204 });
}

// ---------- Barkod ----------
const OFF_TIMEOUT_MS = 3_000;
const OFF_EK_SURE_MS = 400;            // ilk isabetten sonra daha öncelikli veritabanına tanınan ek süre (seçildi, doğrulanmadı)
const OFF_CACHE_SN = 86_400;           // bulunan ürün 1 gün, bulunamayan 6 saat önbellekte
const OFF_UA = "Umi/1.0 (https://github.com/burakkagancan-ux/umi; barkod sorgusu)";
const OFF_DB = [["food", "world.openfoodfacts.org"], ["beauty", "world.openbeautyfacts.org"], ["products", "world.openproductsfacts.org"]];
const OFF_DIL = ["tr", "en", "de", "fr", "nl", "ar", "ru", "es", "it"];
const KATKI_BARKOD_EN_COK = 30;        // bir barkoda en çok bu kadar katkı (kötüye kullanım sınırı)
const KATKI_IZ_EN_COK = 2;             // aynı izden (ağdan) bir barkoda en çok bu kadar içerik katkısı ya da besin tablosu
const KATKICI_RE = /^[0-9a-f]{32}$/;   // js/barkod.js katkiciGecerli ile aynı

// Katkı izi: HMAC-SHA256(KATKI_TUZ, ağ + ":" + barkod) ilk 8 baytı (16 onaltılık hane). IP saklanmaz ve izden geri çıkarılamaz
// (anahtar yalnızca panelde); barkod da girdiği için iki barkodun izi birbirine bağlanamaz. Yalnızca aynı barkoda aynı ağdan gelen
// katkıların birbirini "doğrulamasını" ve barkodu doldurmasını önler (barkod.js ayniKisi). IPv6'da ağ = ilk 64 bit (cihaz kendi
// adresini o ağ içinde değiştirebilir). KATKI_TUZ yoksa ya da kısaysa iz yazılmaz (null).
export function agOnek(ip) {
  ip = String(ip || "").trim().toLowerCase();
  if (!ip.includes(":")) return ip;
  const v4 = ip.match(/^(?:::|(?:0{1,4}:){5})ffff:(?:(\d{1,3}(?:\.\d{1,3}){3})|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/);   // IPv4 eşlemeli (::ffff:1.2.3.4): ağ IPv4 adresidir, /64'te hepsi tek anahtar olurdu
  if (v4) return v4[1] || [v4[2], v4[3]].map((x) => parseInt(x, 16)).map((n) => (n >> 8) + "." + (n & 255)).join(".");
  const [bas, son = ""] = ip.split("::"), b = bas ? bas.split(":") : [], s2 = ip.includes("::") && son ? son.split(":") : [];
  const tam = ip.includes("::") ? [...b, ...Array(Math.max(0, 8 - b.length - s2.length)).fill("0"), ...s2] : b;
  return tam.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}
// IPv6 adresinin /48 bloğu; IPv4 ve IPv4 eşlemeli adreste "" (orada tek adres sayılır)
export function agBlok(ip) {
  const o = agOnek(ip);
  return o.endsWith("::/64") ? o.slice(0, -5).split(":").slice(0, 3).join(":") + "::/48" : "";
}
// Hız sınırı anahtarı (W-04): IPv6'da /64, yoksa aynı bağlantı adres değiştirerek her sınırı aşar. Saklanmaz, yalnız sınırın anahtarı.
function agAnahtar(request) { return agOnek(request.headers.get("CF-Connecting-IP")) || "bilinmiyor"; }
async function sinirda(lim, key) { return !lim || (await lim.limit({ key })).success; }   // bağlama yoksa sınır yok
async function katkiIz(env, request, kod) {
  const tuz = env.KATKI_TUZ, ip = request.headers.get("CF-Connecting-IP");
  if (!tuz || String(tuz).length < 32 || !ip) return null;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(tuz)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(agOnek(ip) + ":" + kod)));
  return [...h.slice(0, 8)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

// Bir veritabanının yanıtı: {p: ürün} buldu | {yok: true} ürünü tanımıyor (404 ya da status 0) | {hata: neden} yanıt veremedi (W-01).
// "Yok" ile "yanıt veremedi" ayrılır: ikincisi bulunamadı diye gösterilmez ve önbelleğe girmez.
async function offSor(alan, kod, f, signal) {
  try {
    const r = await fetch(`https://${alan}/api/v2/product/${kod}?fields=${f}`, { headers: { "User-Agent": OFF_UA }, signal });
    if (r.status === 404) return { yok: true };
    if (!r.ok) return { hata: r.status };
    const j = await r.json();
    if (j && j.status === 1 && j.product) return { p: j.product };
    return j && j.status === 0 ? { yok: true } : { hata: "bicim" };
  } catch (e) { return { hata: signal.aborted ? "sure" : (e && e.name) || "ag" }; }
}

// Üç veritabanı birlikte sorulur; öncelik gıda, kozmetik, temizlik (OFF_DB sırası). İsabetten daha öncelikli olanların hepsi yanıtladıysa
// hemen, yanıtlamadıysa en çok OFF_EK_SURE_MS sonra dönülür (W-02: asılı kalan bir veritabanı bulunan ürünü 3 sn bekletmesin).
// İsabet yokken erken vazgeçilmez. Dönen: {i: OFF_DB sırası ya da -1, durum: [her veritabanının yanıtı; null = bitmedi]}
async function offYaris(kod, f) {
  const ctrl = new AbortController(), durum = OFF_DB.map(() => null);
  const timer = setTimeout(() => ctrl.abort(), OFF_TIMEOUT_MS);
  let ek;
  try {
    return await new Promise((coz) => {
      const bak = (sureDoldu) => {
        const i = durum.findIndex((s) => s && s.p);
        if (i < 0) { if (durum.every(Boolean)) coz({ i, durum: [...durum] }); return; }
        if (sureDoldu || durum.slice(0, i).every(Boolean)) coz({ i, durum: [...durum] });
        else if (!ek) ek = setTimeout(() => bak(true), OFF_EK_SURE_MS);
      };
      OFF_DB.forEach(([, alan], i) => offSor(alan, kod, f, ctrl.signal).then((s) => { durum[i] = s; bak(false); }));
    });
  } finally { clearTimeout(timer); clearTimeout(ek); ctrl.abort(); }   // bekleyen istekler bırakılır
}

// Dönen: {hata: true} (hiçbiri bulmadı ve en az biri yanıt veremedi) | {j: yanıt, kesin: daha öncelikli veritabanlarının hepsi "yok" dedi}
async function offAra(kod) {
  const f = "code,product_name,product_name_tr,product_name_en,brands,lang,last_modified_t,ingredients_text,nutriments,quantity,categories_tags," + OFF_DIL.map((d) => "ingredients_text_" + d).join(",");
  const { i, durum } = await offYaris(kod, f);
  if (i < 0) {
    const hatali = durum.map((s, n) => (s.hata ? OFF_DB[n][0] + ":" + s.hata : "")).filter(Boolean);
    if (!hatali.length) return { j: { bulundu: false }, kesin: true };
    kayit("off_hata", hatali.join(" "));   // barkod yazılmaz
    return { hata: true };
  }
  const db = OFF_DB[i][0], p = durum[i].p, metin = {};
  for (const d of OFF_DIL) { const v = String(p["ingredients_text_" + d] || "").trim(); if (v) metin[d] = v.slice(0, 4000); }
  const genel = String(p.ingredients_text || "").trim(), lang = String(p.lang || "");
  if (genel && /^[a-z]{2}$/.test(lang) && !metin[lang]) metin[lang] = genel.slice(0, 4000);
  let marka = p.brands || ""; if (Array.isArray(marka)) marka = marka.join(",");
  return { kesin: durum.slice(0, i).every((s) => s && s.yok), j: { bulundu: true, db, ad: String(p.product_name_tr || p.product_name || p.product_name_en || "").slice(0, 200),
    marka: String(marka).split(",")[0].trim().slice(0, 100), t: Number(p.last_modified_t || 0) * 1000, metin,
    besin: db === "food" ? besinOff(p.nutriments, p.quantity) : null,
    // A-08: ürün tipi (renk gösterilmeyen tipler) uygulamada kaynak/besin_istisna.json ile bulunur; burada yalnızca etiketler
    kat: db === "food" && Array.isArray(p.categories_tags) ? p.categories_tags.filter((x) => typeof x === "string" && x.length <= 80).slice(0, 60) : [] } };
}

async function off(request, kod, R) {
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const key = new Request("https://onbellek.tagsis/off/" + kod);
  if (cache) { const c = await cache.match(key); if (c) return R(200, await c.json()); }
  const { hata, j, kesin } = await offAra(kod);
  if (hata) return R(503, { error: "Ürün veritabanına şu an ulaşılamıyor. Biraz sonra yeniden deneyin.", kod: "off_hata" });
  // Kısa süre: bulunamayan ürün ve daha öncelikli bir veritabanı yanıt vermeden dönülen ürün
  if (cache) await cache.put(key, new Response(JSON.stringify(j), { headers: { "Cache-Control": "max-age=" + (j.bulundu && kesin ? OFF_CACHE_SN : OFF_CACHE_SN / 4) } }));
  return R(200, j);
}

let D1_HAZIR = false;
async function d1(env) {
  if (!D1_HAZIR) {
    await env.URUNLER.batch([
      env.URUNLER.prepare("CREATE TABLE IF NOT EXISTS katki (id INTEGER PRIMARY KEY AUTOINCREMENT, kod TEXT NOT NULL, tur TEXT NOT NULL, dil TEXT, metin TEXT NOT NULL, t INTEGER NOT NULL, kim TEXT)"),
      env.URUNLER.prepare("CREATE INDEX IF NOT EXISTS katki_kod ON katki (kod)"),
      // G-04: aranan = içerik bulunamayan barkodların arama sayısı (kişisel veri yok); toplam = topluluk sayaçları ("urun:gida", "dogrulanan:koz"…)
      env.URUNLER.prepare("CREATE TABLE IF NOT EXISTS aranan (kod TEXT PRIMARY KEY, tur TEXT NOT NULL, n INTEGER NOT NULL, ilk INTEGER NOT NULL, son INTEGER NOT NULL)"),
      env.URUNLER.prepare("CREATE INDEX IF NOT EXISTS aranan_sira ON aranan (tur, n DESC, son DESC)"),
      env.URUNLER.prepare("CREATE INDEX IF NOT EXISTS aranan_son ON aranan (son)"),
      env.URUNLER.prepare("CREATE TABLE IF NOT EXISTS toplam (ad TEXT PRIMARY KEY, n INTEGER NOT NULL)"),
      // A-02: barkoda bağlı besin tablosu (besin: JSON {b, lt, birim}); kişisel veri yok, kim yalnızca aynı kişinin satırını yenilemek için
      env.URUNLER.prepare("CREATE TABLE IF NOT EXISTS besin (id INTEGER PRIMARY KEY AUTOINCREMENT, kod TEXT NOT NULL, besin TEXT NOT NULL, t INTEGER NOT NULL, kim TEXT)"),
      env.URUNLER.prepare("CREATE INDEX IF NOT EXISTS besin_kod ON besin (kod, t DESC)"),
      // A-03: günlük ölçüm toplamları (gun "YYYY-AA-GG", ad "a"|"n"|"t:f:gida"…|"d7"|"d30"); kimlik ve içerik yok
      env.URUNLER.prepare("CREATE TABLE IF NOT EXISTS olcum (gun TEXT NOT NULL, ad TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (gun, ad))"),
      // C-19: Google'a giden okuma isteği, ay başına (ay "YYYY-AA", Pasifik saati); kimlik ve içerik yok
      env.URUNLER.prepare("CREATE TABLE IF NOT EXISTS ocr_ay (ay TEXT PRIMARY KEY, n INTEGER NOT NULL)"),
      // C-19 ek: ağ başına günlük Google okuma sayısı; iz = HMAC(KATKI_TUZ, ağ + gün) ilk 8 baytı, ağ saklanmaz; dünden eskisi silinir
      env.URUNLER.prepare("CREATE TABLE IF NOT EXISTS ocr_ag (gun TEXT NOT NULL, iz TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (gun, iz))"),
      // Yönetimde silinen satırlar geri alınabilsin diye (yonetim.js): islem = her silme ve geri alma; silinen = silinen satırın
      // tamamı (JSON), SILINEN_OMUR_GUN gün sonra kalıcı silinir
      env.URUNLER.prepare("CREATE TABLE IF NOT EXISTS islem (id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER NOT NULL, ne TEXT NOT NULL, ayrinti TEXT NOT NULL, geri INTEGER)"),
      // Umi Premium kurucu sayacı (src/kurucu.js): ömür boyu satın alma olayları; kişi bilgisi yok, yalnız Apple bildirim kimliği ve ürün
      env.URUNLER.prepare("CREATE TABLE IF NOT EXISTS kurucu (olay TEXT PRIMARY KEY, urun TEXT NOT NULL, t INTEGER NOT NULL)"),
      env.URUNLER.prepare("CREATE TABLE IF NOT EXISTS kurucu_say (k INTEGER PRIMARY KEY, n INTEGER NOT NULL)"),   // sayaç tek satır (GET bir satır okur)
      env.URUNLER.prepare("CREATE TABLE IF NOT EXISTS silinen (id INTEGER PRIMARY KEY AUTOINCREMENT, islem INTEGER NOT NULL, tablo TEXT NOT NULL, satir TEXT NOT NULL, t INTEGER NOT NULL)"),
    ]);
    // Sonradan eklenen sütunlar (eski satırlarda boş kalır): kim O-22, iz katkı izi. Sütun zaten varsa SQLite hata verir; yok sayılır.
    for (const [tablo, sutun] of [["katki", "kim"], ["katki", "iz"], ["besin", "iz"]])
      try { await env.URUNLER.prepare("ALTER TABLE " + tablo + " ADD COLUMN " + sutun + " TEXT").run(); } catch (e) { if (!/duplicate column/i.test(e && e.message)) kayit("d1_alter", e && e.message); }
    await env.URUNLER.prepare("CREATE INDEX IF NOT EXISTS katki_kim ON katki (kim)").run();
    D1_HAZIR = true;
  }
  return env.URUNLER;
}

async function urun(request, env, kod, R) {
  if (request.method === "GET") {
    if (!env.URUNLER) return R(200, { bulundu: false, devreDisi: true });
    const db = await d1(env);
    const { results } = await db.prepare("SELECT tur, dil, metin, t, kim, iz FROM katki WHERE kod = ? ORDER BY t DESC LIMIT 50").bind(kod).all();
    const { results: bs } = await db.prepare("SELECT besin, t, kim, iz FROM besin WHERE kod = ? ORDER BY t DESC LIMIT " + BESIN_BARKOD_EN_COK).bind(kod).all();
    return R(200, { ...urunSec(results || []), ...(besinSec(bs) || {}) });
  }
  // POST: katkı
  const { j, durum } = await jsonOku(request, 20_000);
  if (durum) return R(durum, { error: durum === 413 ? "Metin çok uzun." : "Geçersiz istek." });
  const k = duz(j && j.kod).replace(/[^0-9]/g, ""), tur = j && j.tur, dil = duz((j && j.dil) || "");
  const metin = duz(j && j.metin).replace(/\s+/g, " ").trim();
  const kim = duz(j && j.kim) || null;   // eski uygulama sürümleri kimlik göndermez
  if (!barkodGecerli(k)) return R(400, { error: "Geçersiz barkod." });
  if (barkodKisitli(k)) return R(400, { ...KISITLI, kisitli: barkodKisitli(k) });
  if (!["gida", "koz", "tem"].includes(tur)) return R(400, { error: "Geçersiz tür." });
  if (dil && !/^[a-z]{2}$/.test(dil)) return R(400, { error: "Geçersiz dil." });
  if (kim && !KATKICI_RE.test(kim)) return R(400, { error: "Geçersiz katkıcı kimliği." });
  if (metin.length < 20 || metin.length > 4000 || sozcukler(metin).length < 3) return R(400, { error: "İçerik metni uygun değil." });
  if (!env.URUNLER) return new Response(null, { status: 204 });
  const db = await d1(env);
  const { results } = await db.prepare("SELECT tur, dil, metin, t, kim, iz FROM katki WHERE kod = ? ORDER BY t DESC LIMIT 50").bind(k).all();
  const once = results || [];
  // Aynı katkıcı kimliği bir barkodda tek satırdır (yeniden gönderince yenilenir): tek kimlik barkodu dolduramaz
  const kalan = kim ? once.filter((s) => s.kim !== kim) : once;
  if (kalan.length >= KATKI_BARKOD_EN_COK) return R(429, { error: "Bu ürün için yeterli katkı var.", kod: "yeterli" });
  const iz = await katkiIz(env, request, k);
  if (iz && kalan.filter((s) => s.iz === iz).length >= KATKI_IZ_EN_COK) return R(429, { error: "Bu ürün için yeterli katkı var.", kod: "yeterli" });
  const yeni = { tur, dil, metin, t: Date.now(), kim, iz };
  if (kalan.length < once.length) await db.prepare("DELETE FROM katki WHERE kod = ? AND kim = ?").bind(k, kim).run();
  await db.prepare("INSERT INTO katki (kod, tur, dil, metin, t, kim, iz) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(k, tur, dil, metin, yeni.t, kim, iz).run();
  // Topluluk sayaçları (G-04): barkodun önceki ve sonraki durumunun farkı (ilk içerik → ürün +1, doğrulanmaya geçiş → doğrulanan +1;
  // kendi katkısını değiştiren katkıcı durumu geri de alabilir). İlk içerikte barkod eksik ürünler listesinden çıkar.
  // Yaklaşık sayım: aynı barkoda aynı anda gelen iki katkı geçişi iki kez sayabilir (önemsiz).
  if (!once.length) await db.prepare("DELETE FROM aranan WHERE kod = ?").bind(k).run();
  await toplamUygula(db, toplamFark(urunSec(once), urunSec([yeni, ...kalan])));
  return R(201, { tamam: true });
}

// POST /besin: barkoda besin tablosu (A-02). Kimlikli katkı aynı barkodda önceki satırını değiştirir; kimliksiz her gönderim yeni satır
// (aynı izden en çok KATKI_IZ_EN_COK).
const BESIN_BARKOD_EN_COK = 20;
async function besinEkle(request, env, R) {
  const { j, durum } = await jsonOku(request, 2000);
  if (durum) return R(durum, { error: "Geçersiz istek." });
  const kod = duz(j && j.kod).replace(/[^0-9]/g, "");
  const kim = duz(j && j.kim) || null;
  if (!barkodGecerli(kod)) return R(400, { error: "Geçersiz barkod." });
  if (barkodKisitli(kod)) return R(400, { ...KISITLI, kisitli: barkodKisitli(kod) });
  if (kim && !KATKICI_RE.test(kim)) return R(400, { error: "Geçersiz katkıcı kimliği." });
  const b = besinKatki(j && j.besin);
  if (!b) return R(400, { error: "Besin tablosu uygun değil." });
  if (!env.URUNLER) return new Response(null, { status: 204 });
  const db = await d1(env);
  const iz = await katkiIz(env, request, kod);
  if (iz) {   // aynı izden en çok KATKI_IZ_EN_COK tablo (aynı kimliğin kendi satırı sayılmaz, aşağıda yenilenir)
    const m = await db.prepare("SELECT COUNT(*) AS n FROM besin WHERE kod = ? AND iz = ? AND (kim IS NULL OR kim != ?)").bind(kod, iz, kim || "").first();
    if (m && m.n >= KATKI_IZ_EN_COK) return R(429, { error: "Bu ürün için yeterli katkı var.", kod: "yeterli" });
  }
  if (kim) await db.prepare("DELETE FROM besin WHERE kod = ? AND kim = ?").bind(kod, kim).run();
  const n = await db.prepare("SELECT COUNT(*) AS n FROM besin WHERE kod = ?").bind(kod).first();
  if (n && n.n >= BESIN_BARKOD_EN_COK) return R(429, { error: "Bu ürün için yeterli katkı var.", kod: "yeterli" });
  await db.prepare("INSERT INTO besin (kod, besin, t, kim, iz) VALUES (?, ?, ?, ?, ?)").bind(kod, JSON.stringify(b), Date.now(), kim, iz).run();
  return R(201, { tamam: true });
}

// ---------- Topluluk (G-04) ----------
const TURLER = ["gida", "koz", "tem"];
const TOPLULUK_CACHE_SN = 600;         // GET /topluluk yanıtı 10 dakika önbellekte (D1 okumasını sınırlar)
const EKSIK_EN_COK = 50;               // listede en çok bu kadar barkod
const ARANAN_OMUR_MS = 180 * 86_400_000;   // 180 gündür aranmayan barkod listeden silinir
async function aranan(request, env, R) {
  const { j, durum } = await jsonOku(request, 500);
  if (durum) return R(durum, { error: "Geçersiz istek." });
  const kod = duz(j && j.kod).replace(/[^0-9]/g, ""), tur = j && j.tur;
  if (!barkodGecerli(kod)) return R(400, { error: "Geçersiz barkod." });
  if (barkodKisitli(kod)) return R(400, { ...KISITLI, kisitli: barkodKisitli(kod) });
  if (!TURLER.includes(tur)) return R(400, { error: "Geçersiz tür." });
  if (!env.URUNLER) return new Response(null, { status: 204 });
  // Aynı ağ aynı barkodu dakikada bir kez sayar; ağ yalnızca bu sınırın anahtarında, saklanmaz
  if (!(await sinirda(env.ARANAN_LIMIT, "aranan:" + agAnahtar(request) + ":" + kod))) return R(429, { error: "Bu barkod az önce sayıldı." });
  const db = await d1(env);
  if (await db.prepare("SELECT 1 AS x FROM katki WHERE kod = ? LIMIT 1").bind(kod).first()) return R(200, { n: 0, icerikVar: true });
  const t = Date.now();
  const r = await db.prepare("INSERT INTO aranan (kod, tur, n, ilk, son) VALUES (?, ?, 1, ?, ?) ON CONFLICT(kod) DO UPDATE SET n = n + 1, son = excluded.son, tur = excluded.tur RETURNING n")
    .bind(kod, tur, t, t).first();
  return R(200, { n: (r && r.n) || 1 });
}
// Sayaçlar ilk açılışta (G-04 öncesi katkılar için) bir kez bütün katkılardan sayılır. Barkodlar TOPLULUK_KUR_PARCA'lık parçalarla
// okunur (bütün tablo belleğe alınmaz); "kurulum" satırı sayaçlarla aynı toplu yazımda, sayım bittikten sonra yazılır: yarıda kalan
// sayım hiçbir şey yazmaz, sonraki istek yeniden dener. Yönetimde silme ve geri alma artık sayaçları silmez, yalnızca farkı uygular
// (yonetim.js), bu yüzden baştan sayım yalnızca boş veritabanında ya da toplam tablosu elle silinince olur.
const TOPLULUK_KUR_PARCA = 200;
async function toplulukKur(db) {
  if (await db.prepare("SELECT 1 AS x FROM toplam WHERE ad = 'kurulum'").first()) return;
  const o = { urun: {}, dogrulanan: {} };
  for (let son = ""; ;) {
    const { results: kodlar } = await db.prepare("SELECT DISTINCT kod FROM katki WHERE kod > ? ORDER BY kod LIMIT " + TOPLULUK_KUR_PARCA).bind(son).all();
    if (!kodlar || !kodlar.length) break;
    son = kodlar[kodlar.length - 1].kod;
    const { results } = await db.prepare("SELECT kod, tur, metin, t, kim, iz FROM katki WHERE kod >= ? AND kod <= ?").bind(kodlar[0].kod, son).all();
    const p = toplulukSay(results || []);
    for (const a of ["urun", "dogrulanan"]) for (const [tur, n] of Object.entries(p[a])) o[a][tur] = (o[a][tur] || 0) + n;
    if (kodlar.length < TOPLULUK_KUR_PARCA) break;
  }
  const yaz = [];
  for (const a of ["urun", "dogrulanan"]) for (const tur of TURLER)
    yaz.push(db.prepare("INSERT OR REPLACE INTO toplam (ad, n) VALUES (?, ?)").bind(a + ":" + tur, o[a][tur] || 0));
  yaz.push(db.prepare("INSERT OR REPLACE INTO toplam (ad, n) VALUES ('kurulum', ?)").bind(Date.now()));
  await db.batch(yaz);
}
async function topluluk(request, env, R) {
  const q = new URL(request.url).searchParams.get("tur") || "";
  const tur = TURLER.includes(q) ? q : "";
  const bos = { sayilar: { urun: {}, dogrulanan: {} }, eksik: [], t: Date.now() };
  if (!env.URUNLER) return R(200, { ...bos, devreDisi: true });
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const key = new Request("https://onbellek.tagsis/topluluk/" + (tur || "hepsi"));
  if (cache) { const c = await cache.match(key); if (c) return R(200, await c.json()); }
  const db = await d1(env);
  await toplulukKur(db);
  await db.prepare("DELETE FROM aranan WHERE son < ?").bind(Date.now() - ARANAN_OMUR_MS).run();
  const { results: say } = await db.prepare("SELECT ad, n FROM toplam").all();
  const sayilar = { urun: {}, dogrulanan: {} };
  for (const r of say || []) { const [a, tr] = String(r.ad).split(":"); if (sayilar[a] && TURLER.includes(tr)) sayilar[a][tr] = Number(r.n) || 0; }
  const eksikSql = "SELECT kod, tur, n, son FROM aranan WHERE " + (tur ? "tur = ? AND " : "") +
    "NOT EXISTS (SELECT 1 FROM katki WHERE katki.kod = aranan.kod) AND NOT " + kisitliKosul("aranan.kod") +   // C-10: LIMIT'ten önce (bozma turu O1)
    " ORDER BY n DESC, son DESC LIMIT " + EKSIK_EN_COK;
  const st = db.prepare(eksikSql);
  const { results: eksik } = await (tur ? st.bind(tur) : st).all();
  const j = { sayilar, eksik: (eksik || []).map((r) => ({ kod: r.kod, tur: r.tur, n: r.n, son: r.son })), t: Date.now() };
  if (cache) await cache.put(key, new Response(JSON.stringify(j), { headers: { "Cache-Control": "max-age=" + TOPLULUK_CACHE_SN } }));
  return R(200, j);
}
const KATKICI_BARKOD_EN_COK = 500;     // Eklediklerim: bir kimliğin en yeni bu kadar barkodu değerlendirilir
async function katki(request, env, R) {
  const { j, durum } = await jsonOku(request, 1000);
  if (durum) return R(durum, { error: "Geçersiz istek." });
  const kim = duz(j && j.kim);
  if (!KATKICI_RE.test(kim)) return R(400, { error: "Geçersiz katkıcı kimliği." });
  const bos = { eklenen: {}, avci: {}, oncu: {}, dogrulayici: {}, urunler: [] };
  if (!env.URUNLER) return R(200, { ...bos, devreDisi: true });
  const db = await d1(env);
  const { results } = await db.prepare("SELECT kod, tur, metin, t, kim, iz FROM katki WHERE kod IN (SELECT kod FROM katki WHERE kim = ? AND NOT " + kisitliKosul("kod") + " GROUP BY kod ORDER BY MAX(t) DESC LIMIT " + KATKICI_BARKOD_EN_COK + ") ORDER BY t DESC").bind(kim).all();
  return R(200, katkiOzet(results || [], kim));   // reply zaten no-store
}

// Katkı denetimi: sayfa, betik ve stil Worker'dan; veri anahtarla. Yanıtlar CORS'suz (yalnızca bu adresten okunur), önbelleğe girmez.
const YONETIM_BASLIK = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY" };
async function yonetim(request, env, yol) {
  const dosya = { "/yonetim": [YONETIM_HTML, "text/html"], "/yonetim/sayfa.js": [YONETIM_JS, "text/javascript"], "/yonetim/sayfa.css": [YONETIM_CSS, "text/css"] }[yol];
  if (dosya) {
    if (request.method !== "GET") return new Response(null, { status: 405, headers: YONETIM_BASLIK });
    return new Response(dosya[0], { headers: { ...YONETIM_BASLIK, "Content-Type": dosya[1] + "; charset=utf-8", "Content-Security-Policy": YONETIM_CSP } });
  }
  const R = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { ...YONETIM_BASLIK, "Content-Type": "application/json; charset=utf-8" } });
  if (!yol.startsWith("/yonetim/api/")) return R(404, { error: "Bulunamadı." });
  // Anahtar denemesi de sınırlı (IP saklanmaz)
  if (!(await sinirda(env.BARKOD_LIMIT, "yonetim:" + agAnahtar(request)))) return R(429, { error: "Çok sık istek. Biraz sonra tekrar deneyin." });
  const yetki = await yonetimYetki(env, request);
  if (yetki === "kapali") return R(404, { error: "Yönetim kapalı.", kapali: true });
  if (yetki !== "tamam") { kayit("yonetim_yetkisiz"); return R(401, { error: "Anahtar geçersiz." }); }
  if (!env.URUNLER) return R(503, { error: "Veritabanı bağlı değil." });
  return yonetimApi(request, env, await d1(env), yol, R);
}

async function barkod(request, env, allowed, R, yol) {
  if (request.method === "OPTIONS") return new Response(null, { status: allowed ? 204 : 403, headers: cors(env, request.headers.get("Origin") || "") });
  if (!allowed) return R(403, { error: "Bu adresten istek kabul edilmiyor." });
  if (!(await sinirda(env.BARKOD_LIMIT, "barkod:" + agAnahtar(request)))) { kayit("sinir_barkod"); return R(429, { error: "Çok sık sorgu yapıldı. Lütfen biraz sonra tekrar deneyin." }, { "Retry-After": "60" }); }
  const p = yol.split("/").filter(Boolean);   // ["off", kod] | ["urun", kod] | ["urun"] | ["besin"] | ["katki"] | ["aranan"] | ["topluluk"]
  if (p[0] === "urun" && request.method === "POST" && p.length === 1) return urun(request, env, null, R);
  if (p[0] === "besin") return request.method === "POST" && p.length === 1 ? besinEkle(request, env, R) : R(405, { error: "Geçersiz istek." });
  if (p[0] === "katki") return request.method === "POST" && p.length === 1 ? katki(request, env, R) : R(405, { error: "Geçersiz istek." });
  if (p[0] === "aranan") return request.method === "POST" && p.length === 1 ? aranan(request, env, R) : R(405, { error: "Geçersiz istek." });
  if (p[0] === "topluluk") return request.method === "GET" && p.length === 1 ? topluluk(request, env, R) : R(405, { error: "Geçersiz istek." });
  if (request.method !== "GET" || p.length !== 2) return R(405, { error: "Geçersiz istek." });
  const kod = p[1];
  if (!/^\d{8,14}$/.test(kod)) return R(400, { error: "Geçersiz barkod." });
  const ks = barkodKisitli(kod);
  if (ks) return R(200, { bulundu: false, kisitli: ks });
  return p[0] === "off" ? off(request, kod, R) : urun(request, env, kod, R);
}

// Yakalanmayan hata (ör. D1 kesintisi): Cloudflare'in CORS'suz hata sayfası yerine JSON 500 ve bir kayıt satırı (yolun yalnızca ilk parçası)
export default {
  async fetch(request, env) {
    try { return await isle(request, env); }
    catch (e) {
      kayit("beklenmeyen", "/" + (new URL(request.url).pathname.split("/")[1] || "") + " " + ((e && e.message) || e));
      return reply(env, request.headers.get("Origin") || "", 500, { error: "Beklenmeyen bir hata oldu. Lütfen biraz sonra tekrar deneyin.", kod: "gecici" });
    }
  },
};

async function isle(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = origins(env).includes(origin);
  const R = (status, obj, extra) => reply(env, origin, status, obj, extra);
  const yol = new URL(request.url).pathname;
  if (yol === "/sayac") return sayac(request, env, allowed, R);
  if (yol === "/olcum") return olcum(request, env, allowed, R);
  if (/^\/(off|urun|besin|katki|aranan|topluluk)(\/|$)/.test(yol)) return barkod(request, env, allowed, R, yol);
  if (yol === "/yonetim" || yol.startsWith("/yonetim/")) return yonetim(request, env, yol);
  if (yol === "/kurucu" || yol === "/kurucu/apple") return kurucu(request, env, R, yol, d1);   // Umi Premium kurucu sayacı (src/kurucu.js)

  if (request.method === "OPTIONS") {
    return new Response(null, { status: allowed ? 204 : 403, headers: cors(env, origin) });
  }
  if (request.method !== "POST") return R(405, { error: "Yalnızca POST isteği kabul edilir." });
  // Hata yanıtlarında kod alanı (W-12): sik, yogun, buyuk, bicim, sure, gecici, tavan, kisi, koken; uygulama iletiyi koddan seçer
  if (!allowed) return R(403, { error: "Bu adresten istek kabul edilmiyor.", kod: "koken" });

  // 1) Ağ başına dakikalık sınır
  if (!(await sinirda(env.IP_LIMIT, "ip:" + agAnahtar(request)))) { kayit("sinir_ip"); return R(429, { error: "Çok sık okuma yapıldı. Lütfen bir dakika sonra tekrar deneyin.", kod: "sik" }, { "Retry-After": "60" }); }

  // 2) Boyut ve biçim denetimi
  const { j: g, durum } = await jsonOku(request, MAX_BODY, MAX_BODY);
  if (durum === 413) return R(413, { error: "Fotoğraf çok büyük. Daha küçük bir alan seçip tekrar deneyin.", kod: "buyuk" });
  if (durum) return R(400, { error: "Geçersiz istek.", kod: "bicim" });
  const image = g && g.image, kutuIste = !!g && g.kutu === true;
  if (typeof image !== "string" || image.length < 100) return R(400, { error: "Fotoğraf bulunamadı.", kod: "bicim" });
  // Yalnızca JPEG (/9j/), PNG (iVBOR) ve WebP (UklGR) kabul edilir
  if (!/^(\/9j\/|iVBOR|UklGR)/.test(image) || /[^A-Za-z0-9+/=]/.test(image)) {
    return R(415, { error: "Desteklenmeyen dosya biçimi.", kod: "bicim" });
  }

  // Ölçüm okuması (W-09; test/olcum_ipucu.mjs): yalnız yönetim anahtarıyla. Ağın günlük sınırına sayılmaz, aylık tavana sayılır; ipucu:false dil ipucunu kaldırır.
  const deneme = g.deneme === true;
  if (deneme && await yonetimYetki(env, request) !== "tamam") return R(401, { error: "Yetki yok.", kod: "yetki" });
  const ipucu = !(deneme && g.ipucu === false);

  if (!env.VISION_KEY) { kayit("vision_anahtar_yok"); return R(500, { error: "Okuma hizmeti yapılandırılmamış.", kod: "gecici" }); }

  // 3) Aylık tavan ve ağın günlük sınırı önce yazmadan yoklanır, sonra ortak dakikalık sınır, en son yer ayrılır (W-04, W-14): Google'a
  // gitmeyecek istek hiçbir ortak ya da kişisel hakkı harcamaz. Ayırma (tek UPSERT) kesin sınırdır; biri yer ayıramazsa Google'a gidilmez.
  const ret = (s) => R(s.durum, s.yanit, s.durum === 429 ? { "Retry-After": "3600" } : undefined);
  let yer = await ocrTavan(env, false);   // yoklamada önce tavan: dolu ayda "yarın yeniden deneyin" denmesin
  if (yer.ok && !deneme) yer = await ocrAg(env, request, false);
  if (!yer.ok) return ret(yer);
  if (!(await sinirda(env.GLOBAL_LIMIT, "global"))) { kayit("sinir_genel"); return R(429, { error: "Hizmet şu an yoğun. Lütfen biraz sonra tekrar deneyin.", kod: "yogun" }, { "Retry-After": "60" }); }
  if (!deneme) yer = await ocrAg(env, request, true);   // ayırmada önce ağ: ağ sınırı dolunca aylık sayaç artmasın
  if (yer.ok) yer = await ocrTavan(env, true);
  if (!yer.ok) return ret(yer);

  // 4) Google Cloud Vision
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), VISION_TIMEOUT_MS);
  try {
    const r = await fetch("https://vision.googleapis.com/v1/images:annotate?key=" + encodeURIComponent(env.VISION_KEY), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: [{
          image: { content: image },
          features: [{ type: "DOCUMENT_TEXT_DETECTION" }],
          ...(ipucu ? { imageContext: { languageHints: ["tr", "en"] } } : {}),
        }],
      }),
      signal: ctrl.signal,
    });
    // Hata yanıtının gövdesi JSON olmayabilir; başarılı yanıtın bozuk ya da yarım gövdesi "yazı yok" sayılmaz, aşağıdaki catch'e düşer (W-03)
    const j = await r.json().catch((e) => { if (r.ok || ctrl.signal.aborted) throw e; return null; });
    const res = j && Array.isArray(j.responses) ? j.responses[0] : null, hata = (res && res.error) || (j && j.error);
    if (!r.ok || hata) {
      if (r.status === 429 || (hata && hata.status === "RESOURCE_EXHAUSTED")) { kayit("vision_kota"); return R(429, { error: "Okuma kapasitesi doldu. Lütfen daha sonra tekrar deneyin.", kod: "yogun" }); }
      // Google'ın iletisi (proje numarası, fatura durumu içerebilir) yalnız günlüğe; kullanıcıya gitmez (W-12)
      kayit("vision_hata", (hata && hata.message) || "HTTP " + r.status);
      return R(502, GECICI);
    }
    if (!res || typeof res !== "object") { kayit("vision_bozuk_yanit", "responses yok"); return R(502, GECICI); }
    const text = (res.fullTextAnnotation && res.fullTextAnnotation.text) || "";
    if (!kutuIste) return R(200, { text });
    // Kutular yardımcı iş: ne olursa olsun okunan metni düşürmez
    let kt;
    try { kt = visionKutular(res.fullTextAnnotation); }
    catch (e) { kayit("kutu_hata", e && e.message); kt = { kutu_hata: true }; }
    return R(200, { text, ...kt });
  } catch (e) {
    if (ctrl.signal.aborted) { kayit("vision_zaman_asimi"); return R(504, { error: "Okuma zaman aşımına uğradı. Lütfen yeniden deneyin.", kod: "sure" }); }
    // JSON hatasının iletisi gövdeden parça (okunan metin) içerebilir: yalnız adı yazılır
    if (e instanceof SyntaxError) kayit("vision_bozuk_yanit", e.name); else kayit("vision_ulasilamadi", e && e.message);
    return R(502, GECICI);
  } finally {
    clearTimeout(timer);
  }
}
