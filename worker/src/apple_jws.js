/* App Store'un imzaladığı veri (JWS): App Store Server Notifications V2 yükü ve içindeki işlem (28.12.2026; worker/src/kurucu.js kullanır).
   Kural Apple'ın kendi kitaplığından (github.com/apple/app-store-server-library-node, jws_verification.ts; okundu 28.12.2026):
   - başlıkta x5c üç sertifika: yaprak, ara, kök. Gelen kök kullanılmaz; ara sertifika aşağıdaki sabit Apple kökünün anahtarıyla doğrulanır.
   - yaprak ara sertifikanın, ara kökün imzasını taşır ve veren adları birebir tutar; ara bir CA'dır.
   - yaprakta 1.2.840.113635.100.6.11.1, arada 1.2.840.113635.100.6.2.1 uzantısı bulunur.
   - üç sertifika da imza tarihinde (signedDate) geçerlidir (60 sn saat payı). Sonra yükün ES256 imzası yaprağın anahtarıyla doğrulanır.
   Apple'ın kitaplığında isteğe bağlı olan iptal (OCSP) sorgusu yapılmaz. Kitaplık değil WebCrypto: Worker'da bağımlılık ve nodejs_compat yok.
   Okuma ya da doğrulama tutmazsa null döner, istisna atmaz. */

/* Apple Root CA - G3 (https://www.apple.com/certificateauthority/AppleRootCA-G3.cer; herkese açık sertifika, gizli değer değil).
   SHA-256 63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179, geçerlilik sonu 30.04.2039 */
export const APPLE_KOK =
  "MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwSQXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZp" +
  "Y2F0aW9uIEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2WjBnMRswGQYD" +
  "VQQDDBJBcHBsZSBSb290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYD" +
  "VQQGEwJVUzB2MBAGByqGSM49AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtfTjjTuxxEtX/1H7YyYl3J6YRbTzBPEVoA" +
  "/VhYDKX1DyxNB0cTddqXl5dvMVztK517IDvYuVTZXpmkOlEKMaNCMEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySrMA8GA1UdEwEB/wQFMAMBAf8w" +
  "DgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49BAMDA2gAMGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3meoyhpmvOwgPUnPWTxnS4at+qIxUCMG1mihDK" +
  "1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkLF1vLUagM6BgD56KyKA==";

const YAPRAK_OID = "1.2.840.113635.100.6.11.1", ARA_OID = "1.2.840.113635.100.6.2.1", CA_OID = "2.5.29.19";
const EGRI = { "1.2.840.10045.3.1.7": ["P-256", 32], "1.3.132.0.34": ["P-384", 48] };
const OZET = { "1.2.840.10045.4.3.2": "SHA-256", "1.2.840.10045.4.3.3": "SHA-384" };
const SAAT_PAYI_MS = 60_000;

const bayt = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const b64url = (s) => { if (!/^[A-Za-z0-9_-]+$/.test(s)) throw new Error("base64url"); return bayt(s.replace(/-/g, "+").replace(/_/g, "/")); };
const json = (s) => JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(b64url(s)));
const ayni = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/* DER: b'nin i konumundaki öğe → {tur, ic: içerik, ham: başlığıyla birlikte, son}; sınır dışı ya da belirsiz uzunluk istisna */
function oge(b, i) {
  let n = b[i + 1], p = i + 2;
  if (n > 127) { const k = n & 127; if (k < 1 || k > 3) throw new Error("der"); n = 0; for (let j = 0; j < k; j++) n = n * 256 + b[p++]; }
  if (!(p + n <= b.length)) throw new Error("der");
  return { tur: b[i], ic: b.subarray(p, p + n), ham: b.subarray(i, p + n), son: p + n };
}
function ogeler(b) { const l = []; for (let i = 0; i < b.length;) { const o = oge(b, i); l.push(o); i = o.son; } return l; }
function oid(o) {
  if (!o || o.tur !== 6) throw new Error("oid");
  const l = []; let n = 0;
  for (const x of o.ic) { n = n * 128 + (x & 127); if (x < 128) { l.push(n); n = 0; } }
  const ilk = Math.min(2, Math.floor(l[0] / 40));
  return [ilk, l[0] - ilk * 40, ...l.slice(1)].join(".");
}
function tarih(o) {   // UTCTime (YYAAGGSSDDssZ) ya da GeneralizedTime
  const m = String.fromCharCode(...o.ic).match(o.tur === 0x17 ? /^(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)Z$/ : /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)Z$/);
  if (!m) throw new Error("tarih");
  const y = +m[1] + (o.tur === 0x17 ? (+m[1] < 50 ? 2000 : 1900) : 0);
  return Date.UTC(y, m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}

/* X.509 sertifikasının gereken alanları (RFC 5280 sırası) */
export function sertifika(b) {
  const [tbs, alg, imza] = ogeler(oge(b, 0).ic), t = ogeler(tbs.ic);
  if (t[0].tur === 0xa0) t.shift();   // sürüm
  const [, , veren, sure, ad, spki] = t, [bas, son] = ogeler(sure.ic).map(tarih);
  const uzanti = new Map(), u = t.find((x) => x.tur === 0xa3);
  if (u) for (const x of ogeler(oge(u.ic, 0).ic)) { const l = ogeler(x.ic); uzanti.set(oid(l[0]), l[l.length - 1].ic); }
  const ca = uzanti.has(CA_OID) ? ogeler(oge(uzanti.get(CA_OID), 0).ic)[0] : null;
  return { tbs: tbs.ham, ozet: OZET[oid(ogeler(alg.ic)[0])], imza: imza.ic.subarray(1), veren: veren.ham, ad: ad.ham, bas, son,
    spki: spki.ham, egri: EGRI[oid(ogeler(ogeler(spki.ic)[0].ic)[1])], uzanti, ca: !!ca && ca.tur === 1 && ca.ic[0] !== 0 };
}

/* alt sertifikayı ust imzalamış mı (ECDSA; sertifikadaki DER imza WebCrypto'nun r||s biçimine çevrilir) */
export async function imzalamis(alt, ust) {
  if (!alt.ozet || !ust.egri || !ayni(alt.veren, ust.ad)) return false;
  const [ad, boy] = ust.egri, rs = new Uint8Array(boy * 2);
  ogeler(oge(alt.imza, 0).ic).forEach((o, i) => { let v = o.ic; while (v.length > boy && v[0] === 0) v = v.subarray(1); if (i > 1 || v.length > boy) throw new Error("imza"); rs.set(v, boy * (i + 1) - v.length); });
  const k = await crypto.subtle.importKey("spki", ust.spki, { name: "ECDSA", namedCurve: ad }, false, ["verify"]);
  return crypto.subtle.verify({ name: "ECDSA", hash: alt.ozet }, k, rs, alt.tbs);
}

/* jws: imzalı metin; kok: güvenilen kök (yalnız test kendi kökünü verir) → doğrulanmış yük (nesne) ya da null */
export async function appleDogrula(jws, kok = APPLE_KOK) {
  try {
    const p = typeof jws === "string" ? jws.split(".") : [];
    if (p.length !== 3) return null;
    const bas = json(p[0]), yuk = json(p[1]);
    if (!bas || bas.alg !== "ES256" || !Array.isArray(bas.x5c) || bas.x5c.length !== 3 || !yuk || typeof yuk !== "object" || Array.isArray(yuk)) return null;
    const yaprak = sertifika(bayt(bas.x5c[0])), ara = sertifika(bayt(bas.x5c[1])), k = sertifika(bayt(kok));
    if (!ara.ca || !yaprak.uzanti.has(YAPRAK_OID) || !ara.uzanti.has(ARA_OID) || !yaprak.egri || yaprak.egri[0] !== "P-256") return null;
    const t = yuk.signedDate === undefined ? Date.now() : yuk.signedDate;
    if (!Number.isFinite(t) || [yaprak, ara, k].some((s) => s.bas > t + SAAT_PAYI_MS || s.son < t - SAAT_PAYI_MS)) return null;
    if (!(await imzalamis(ara, k)) || !(await imzalamis(yaprak, ara))) return null;
    const a = await crypto.subtle.importKey("spki", yaprak.spki, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return (await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, a, b64url(p[2]), new TextEncoder().encode(p[0] + "." + p[1]))) ? yuk : null;
  } catch { return null; }
}
