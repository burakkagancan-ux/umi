/* İstek gövdesini sınırlı okuma (W-15) ve gövde alanlarının güvenli metne çevrilmesi (TB-kod-500).
   request.text() gövdenin tamamını belleğe aldıktan sonra uzunluğa bakar; Content-Length yoksa ya da yalansa sınır koruma sağlamaz.
   Burada Content-Length sınırı aşıyorsa gövdeye hiç dokunulmaz; aşmıyorsa akış sayılarak okunur ve sınır aşılınca kesilir. */

/* Dönen: {raw} | {durum: 413} | {durum: 400} (gövde okunamadı). enCokKarakter: çözülmüş metnin sınırı. Bayt sınırı verilmezse karakterin
   3 katı (türetildi: bir UTF-16 birimi UTF-8'de en çok 3 bayttır), yani karakter sınırına uyan hiçbir gövde bayt sınırına takılmaz. */
export async function govdeOku(request, enCokKarakter, enCokBayt = enCokKarakter * 3) {
  if (Number(request.headers.get("Content-Length") || "0") > enCokBayt) return { durum: 413 };
  if (!request.body) return { raw: "" };
  const parcalar = [];
  let n = 0;
  try {
    const okur = request.body.getReader();
    for (;;) {
      const { done, value } = await okur.read();
      if (done) break;
      n += value.byteLength;
      if (n > enCokBayt) { okur.cancel().catch(() => {}); return { durum: 413 }; }
      parcalar.push(value);
    }
  } catch { return { durum: 400 }; }
  // Parçalar birleştirilip bir kerede çözülür: parça sınırına denk gelen çok baytlı harf (ş, İ) bozulmaz
  const hepsi = new Uint8Array(n);
  let i = 0;
  for (const p of parcalar) { hepsi.set(p, i); i += p.byteLength; }
  const raw = new TextDecoder().decode(hepsi);
  return raw.length > enCokKarakter ? { durum: 413 } : { raw };
}

/* Dönen: {j} | {durum: 413} | {durum: 400} (okunamadı ya da JSON değil) */
export async function jsonOku(request, enCokKarakter, enCokBayt) {
  const g = await govdeOku(request, enCokKarakter, enCokBayt);
  if (g.durum) return g;
  try { return { j: JSON.parse(g.raw) }; } catch { return { durum: 400 }; }
}

/* Gövdeden gelen değer → metin. String(nesne) istemcinin yolladığı toString alanı yüzünden hata atabilir, tek öğeli dizi de barkod gibi
   görünür. Metin ve sayı dışındaki her şey "?" olur; "?" hiçbir alanın (barkod, dil, kimlik, içerik metni) denetiminden geçmez. */
export function duz(x) {
  if (x == null) return "";
  return typeof x === "string" || typeof x === "number" ? String(x) : "?";
}
