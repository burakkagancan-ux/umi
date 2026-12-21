/* Umi Premium kurucu sayacı (18.12.2026): ömür boyu satın almaların dünya genelindeki sayısı. Uygulama satın alma ekranında kademeyi
   (ilk 100, sonraki 1000, sonraki 5000 alıcı; js/premium.js) ve "N kişi kaldı" satırını bundan hesaplar (Intona FounderCounter düzeni).
   - GET /kurucu → {"satilan": N}. Herkes okuyabilir; kimlik ya da kişisel veri yok.
   - POST /kurucu/rc → RevenueCat webhook. Authorization başlığı RC_WEBHOOK gizli değeriyle aynı olmalı (RevenueCat panelinde
     Integrations > Webhooks > Authorization header). Yalnız ömür boyu ürünlerin (umi_omur_t1..t4) satın alma olayı sayılır; aynı olay
     kimliği iki kez gelirse bir kez sayılır (RevenueCat yeniden dener). İade sayıyı düşürmez (kurucu koltuğu kullanılmıştır).
   - Yalnız PRODUCTION olayı sayılır: App Review, TestFlight ve geliştirici denemeleri (SANDBOX) kurucu koltuğu düşürmez (bozma turu Y3).
   Tablo: kurucu (olay TEXT PRIMARY KEY, urun TEXT, t INTEGER) + kurucu_say (k=1, n): GET tek satır okur (her istekte COUNT(*) yerine;
   D1 okunan satırı faturalar, bozma turu O4) ve yanıt 60 sn önbelleğe alınır. D1 bağlı değilse GET {satilan:null}, POST 503. */
import { jsonOku } from "./govde.js";

const ONBELLEK_SN = 60;
const RC_GOVDE_EN_COK = 60_000;   // webhook gövdesinin karakter sınırı (seçildi, doğrulanmadı)
const SAYILAN = new Set(["NON_RENEWING_PURCHASE", "INITIAL_PURCHASE"]);
const OMUR = /^umi_omur_t[1-4]$/;

function esit(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let f = 0; for (let i = 0; i < a.length; i++) f |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return f === 0;
}

export async function kurucu(request, env, R, yol, d1) {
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
  if (yol === "/kurucu/rc") {
    if (request.method !== "POST") return R(405, { error: "Yalnızca POST." });
    if (!env.RC_WEBHOOK) return R(503, { error: "Yapılandırılmamış." });
    const yetki = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!esit(yetki, env.RC_WEBHOOK)) return R(401, { error: "Yetkisiz." });
    if (!env.URUNLER) return R(503, { error: "Veritabanı yok." });
    const { j: g, durum } = await jsonOku(request, RC_GOVDE_EN_COK);
    if (durum) return R(durum, { error: "Geçersiz istek." });
    const o = (g && g.event) || {};
    if (o.environment !== "PRODUCTION" || !SAYILAN.has(o.type) || typeof o.product_id !== "string" || !OMUR.test(o.product_id) || typeof o.id !== "string" || !o.id || o.id.length > 100)
      return R(200, { sayildi: false });
    const db = await d1(env);
    const r = await db.prepare("INSERT OR IGNORE INTO kurucu (olay, urun, t) VALUES (?, ?, ?)").bind(o.id, o.product_id, Date.now()).run();
    const yeni = !!(r && r.meta && r.meta.changes);
    if (yeni) await db.prepare("INSERT INTO kurucu_say (k, n) VALUES (1, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1").run();
    return R(200, { sayildi: yeni });
  }
  return R(404, { error: "Yok." });
}
