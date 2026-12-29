/* Umi Premium kurucu sayacı (18.12.2026): ömür boyu satın almaların dünya genelindeki sayısı. Uygulama satın alma ekranında kademeyi
   (ilk 100, sonraki 1000, sonraki 5000 alıcı; js/premium.js) ve "N kişi kaldı" satırını bundan hesaplar (Intona FounderCounter düzeni).
   - GET /kurucu → {"satilan": N}. Herkes okuyabilir; kimlik ya da kişisel veri yok.
   - POST /kurucu/apple → App Store Server Notifications V2 {signedPayload}. Bildirimin ve içindeki işlemin imzası Apple kök sertifikasına dek
     doğrulanır (apple_jws.js); tutmazsa 401. Yalnız ONE_TIME_CHARGE, bizim uygulama kimliğimiz, ömür boyu ürünler (umi_omur_t1..t4) ve
     Production sayılır: App Review, TestFlight ve geliştirici denemeleri (Sandbox) kurucu koltuğu düşürmez (bozma turu Y3). Aile
     Paylaşımı'yla gelen erişim satın alma değildir, sayılmaz. Aynı notificationUUID bir kez sayılır (Apple yanıt alamazsa yeniden gönderir).
     Sayılmayan geçerli bildirime 200 döner. İade sayıyı düşürmez (kurucu koltuğu kullanılmıştır). İşlem kimliği ve kişisel veri yazılmaz.
   Tablo: kurucu (olay TEXT PRIMARY KEY, urun TEXT, t INTEGER) + kurucu_say (k=1, n): GET tek satır okur (her istekte COUNT(*) yerine;
   D1 okunan satırı faturalar, bozma turu O4) ve yanıt 60 sn önbelleğe alınır. D1 bağlı değilse GET {satilan:null}, POST 503. */
import { appleDogrula } from "./apple_jws.js";
import { jsonOku } from "./govde.js";

const ONBELLEK_SN = 60;
const GOVDE_EN_COK = 60_000;   // bildirim gövdesinin karakter sınırı (seçildi, doğrulanmadı)
const PAKET = "com.burakkagancan.umi";
const OMUR = /^umi_omur_t[1-4]$/;

// kok: yalnız test kendi kök sertifikasını verir (index.js vermez; Apple kökü kullanılır)
export async function kurucu(request, env, R, yol, d1, kok) {
  if (yol === "/kurucu") {
    if (request.method !== "GET") return R(405, { error: "Yalnızca GET." });
    if (!env.URUNLER) return R(200, { satilan: null });
    const cache = typeof caches !== "undefined" ? caches.default : null, key = new Request("https://kurucu.onbellek/say");
    let n = null;
    if (cache) { const h = await cache.match(key); if (h) n = (await h.json()).n; }
    if (n == null) {
      const db = await d1(env);
      const r = await db.prepare("SELECT n FROM kurucu_say WHERE k = 1").first();
      n = Number((r && r.n) || 0);
      if (cache) await cache.put(key, new Response(JSON.stringify({ n }), { headers: { "Cache-Control": "max-age=" + ONBELLEK_SN } }));
    }
    return R(200, { satilan: n });
  }
  if (yol === "/kurucu/apple") {
    if (request.method !== "POST") return R(405, { error: "Yalnızca POST." });
    if (!env.URUNLER) return R(503, { error: "Veritabanı yok." });
    const { j: g, durum } = await jsonOku(request, GOVDE_EN_COK);
    if (durum) return R(durum, { error: "Geçersiz istek." });
    const o = await appleDogrula(g && g.signedPayload, kok);
    if (!o) return R(401, { error: "İmza doğrulanamadı." });
    const v = o.data || {}, id = o.notificationUUID;
    if (o.notificationType !== "ONE_TIME_CHARGE" || v.bundleId !== PAKET || v.environment !== "Production") return R(200, { sayildi: false });
    const a = await appleDogrula(v.signedTransactionInfo, kok);
    if (!a) return R(401, { error: "İmza doğrulanamadı." });
    if (a.bundleId !== PAKET || a.environment !== "Production" || typeof a.productId !== "string" || !OMUR.test(a.productId) || a.inAppOwnershipType === "FAMILY_SHARED" || typeof id !== "string" || !id || id.length > 100)
      return R(200, { sayildi: false });
    // İki yazım tek işlemde: olay yazılıp sayaç yazılamazsa Apple'ın yeniden denemesi satışı kaçırırdı
    const db = await d1(env), r = await db.batch([
      db.prepare("INSERT OR IGNORE INTO kurucu (olay, urun, t) VALUES (?, ?, ?)").bind(id, a.productId, Date.now()),
      db.prepare("INSERT INTO kurucu_say (k, n) SELECT 1, COUNT(*) FROM kurucu WHERE true ON CONFLICT(k) DO UPDATE SET n = excluded.n"),
    ]);
    return R(200, { sayildi: !!(r[0] && r[0].meta && r[0].meta.changes) });
  }
  return R(404, { error: "Yok." });
}
