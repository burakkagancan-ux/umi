// YerelOkuma.swift (cihaz içi okuma çekirdeği) testi: Mac'te Apple Vision ile koşar (iPhone'daki motorla aynı çatı; ölçüm yeri değil).
// Görüntüler testte çizilir (dış dosya yok): içerik listesi, yan çevrilmiş (EXIF 6) fotoğraf, küçük yazı, EAN-13 / EAN-8 barkod, boş görüntü.
// Denetlenen: Worker yanıt biçimi (text, boyut, kutu_surum 1, kutu 11 alanlı, sol üstten saat yönünde piksel köşeler), güven 0–1 ve
// okunaklı metinde yüksek, boşta 0; EXIF yönü; desteklenmeyen dil isteği hata vermez; barkod değeri ve türü; çözülemeyen base64 nil.
import CoreGraphics
import CoreText
import Foundation
import ImageIO
import UniformTypeIdentifiers

var hata = 0
func ok(_ c: Bool, _ m: String) { if c { print("ok   " + m) } else { hata += 1; print("HATA " + m) } }

func yaziGoruntusu(_ satirlar: [String], w: Int = 1200, punto: CGFloat = 44) -> CGImage {
    let h = 120 + satirlar.count * Int(punto * 1.6)
    return YerelOkuma.ciz(w, h) { c in
        c.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1)); c.fill(CGRect(x: 0, y: 0, width: w, height: h))
        let font = CTFontCreateWithName("Helvetica" as CFString, punto, nil)
        for (i, s) in satirlar.enumerated() {
            let a = NSAttributedString(string: s, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): font,
                                                                NSAttributedString.Key(kCTForegroundColorAttributeName as String): CGColor(red: 0, green: 0, blue: 0, alpha: 1)])
            c.textPosition = CGPoint(x: 60, y: CGFloat(h) - 80 - CGFloat(i) * punto * 1.6)
            CTLineDraw(CTLineCreateWithAttributedString(a), c)
        }
    }!
}

func jpegBase64(_ im: CGImage, yon: Int = 1) -> String {
    let veri = NSMutableData()
    let d = CGImageDestinationCreateWithData(veri, UTType.jpeg.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(d, im, [kCGImageDestinationLossyCompressionQuality: 0.9, kCGImagePropertyOrientation: yon] as CFDictionary)
    CGImageDestinationFinalize(d)
    return (veri as Data).base64EncodedString()
}

// EAN çizimi (GS1 kodlama tabloları), modül başına m piksel, sessiz bölge 11 modül
let L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"]
let G = L.map { String($0.reversed().map { $0 == "0" ? "1" : "0" }) }
let R = L.map { String($0.map { $0 == "0" ? "1" : "0" }) }
let ILK = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"]
func eanDesen(_ k: String) -> String {
    let d = k.compactMap { Int(String($0)) }
    if d.count == 8 { return "101" + d[0..<4].map { L[$0] }.joined() + "01010" + d[4..<8].map { R[$0] }.joined() + "101" }
    let p = Array(ILK[d[0]])
    let sol = (1...6).map { p[$0 - 1] == "L" ? L[d[$0]] : G[d[$0]] }.joined()
    return "101" + sol + "01010" + (7...12).map { R[d[$0]] }.joined() + "101"
}
func barkodGoruntusu(_ k: String, m: Int = 4) -> CGImage {
    let desen = Array(eanDesen(k)), w = (desen.count + 22) * m, h = 70 * m
    return YerelOkuma.ciz(w, h) { c in
        c.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1)); c.fill(CGRect(x: 0, y: 0, width: w, height: h))
        c.setFillColor(CGColor(red: 0, green: 0, blue: 0, alpha: 1))
        for (i, b) in desen.enumerated() where b == "1" { c.fill(CGRect(x: (11 + i) * m, y: 8 * m, width: m, height: h - 16 * m)) }
    }!
}

// 0) Isınma: ilk Vision çağrısı modeli yükler; isit() sonrası ilk gerçek okuma hızlı olmalı
let ti = Date(); YerelOkuma.isit(); print("     ısınma \(Int(Date().timeIntervalSince(ti) * 1000)) ms (Mac)")

// 1) İçerik listesi
let liste = ["İÇİNDEKİLER: Su, şeker, buğday unu,", "süt tozu, fındık, emülgatör (soya lesitini),", "koruyucu (potasyum sorbat)."]
let im1 = YerelOkuma.goruntu(base64: jpegBase64(yaziGoruntusu(liste)))!
let t0 = Date()
let r1 = YerelOkuma.metin(im1, diller: ["tr-TR", "en-US"])
let sure = Int(Date().timeIntervalSince(t0) * 1000)
ok(sure < 3000, "ısınmadan sonra ilk okuma 3 sn altında (Mac): \(sure) ms")
let tx = (r1["text"] as? String ?? "").lowercased()
ok(["şeker", "buğday", "süt", "fındık", "soya", "sorbat"].allSatisfy { tx.contains($0) }, "içerik listesi okundu (Türkçe harfler dahil): \(tx.replacingOccurrences(of: "\n", with: " | "))")
ok(r1["kutu_surum"] as? Int == 1, "kutu_surum 1")
let b1 = r1["boyut"] as? [Int] ?? []
ok(b1 == [im1.width, im1.height], "boyut görüntünün pikseli: \(b1)")
let g1 = r1["guven"] as? Double ?? -1
ok(g1 >= 0.8 && g1 <= 1, "okunaklı metinde güven ≥ 0,80 (eşik üstü, Google'a gidilmez): \(g1)")
let k1 = r1["kutu"] as? [[Any]] ?? []
ok(k1.count >= 12, "sözcük kutuları var: \(k1.count)")
ok(k1.allSatisfy { $0.count == 11 && $0[0] is String && $0[1...10].allSatisfy { $0 is Int } }, "her kutu 11 alan: [sözcük, 8 köşe, blok, satır_sonu]")
if let s = k1.first(where: { ($0[0] as? String ?? "").lowercased().hasPrefix("su") }) {
    let x0 = s[1] as! Int, y0 = s[2] as! Int, x1 = s[3] as! Int, y2 = s[6] as! Int
    ok(x1 > x0 && y2 > y0, "köşeler sol üstten saat yönünde (x sağa, y aşağı artar): \(s[1...8])")
    ok(y0 < im1.height / 3, "ilk satır görüntünün üstünde (y aşağı doğru piksel): y0=\(y0)")
} else { ok(false, "'Su' sözcüğünün kutusu bulunamadı") }
let satirSonu = k1.filter { $0[10] as? Int == 1 }.count
ok(satirSonu >= 3, "her satırın son sözcüğü satır_sonu=1: \(satirSonu)")

// 2) Yan çekilmiş fotoğraf: piksel yan, EXIF 6 (telefon dik tutulmuş) → dik okunur
let yan = YerelOkuma.dondur(yaziGoruntusu(liste), 270)
let im2 = YerelOkuma.goruntu(base64: jpegBase64(yan, yon: 6))!
ok(im2.width == im1.width && im2.height == im1.height, "EXIF 6 uygulandı: \(im2.width)x\(im2.height)")
ok(((YerelOkuma.metin(im2, diller: ["tr-TR"])["text"] as? String) ?? "").lowercased().contains("fındık"), "EXIF yönlü fotoğraf okundu")

// 3) Desteklenmeyen dil isteği hata vermez, varsayılana düşer
ok(YerelOkuma.gecerliDiller(["xx-XX", "el-GR"]) == YerelOkuma.varsayilanDiller, "desteklenmeyen diller → tr-TR, en-US")
ok(YerelOkuma.gecerliDiller(["de-DE", "tr-TR", "de-DE"]) == ["de-DE", "tr-TR"], "desteklenenler sırası korunur, tekrar atılır")

// 4) Boş görüntü: metin yok, güven 0
let bos = YerelOkuma.ciz(800, 600) { $0.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1)); $0.fill(CGRect(x: 0, y: 0, width: 800, height: 600)) }!
let r4 = YerelOkuma.metin(bos, diller: ["tr-TR"])
ok((r4["text"] as? String) == "" && (r4["guven"] as? Double) == 0 && (r4["kutu"] as? [[Any]])?.isEmpty == true, "boş görüntü: metin yok, güven 0")

// 5) Barkod
let ean13 = "8690504025207", ean8 = "96385074"
let k5 = YerelOkuma.barkod(YerelOkuma.goruntu(base64: jpegBase64(barkodGoruntusu(ean13)))!)
ok(k5.first?["deger"] == ean13 && k5.first?["tur"] == "ean13", "EAN-13 okundu: \(k5)")
let k6 = YerelOkuma.barkod(barkodGoruntusu(ean8))
ok(k6.first?["deger"] == ean8 && k6.first?["tur"] == "ean8", "EAN-8 okundu: \(k6)")
ok(YerelOkuma.barkod(bos).isEmpty, "barkodsuz görüntü: boş liste")
ok(YerelOkuma.barkod(YerelOkuma.dondur(barkodGoruntusu(ean13), 90)).first?["deger"] == ean13, "dik duran barkod da okunur")

// 6) Bozuk girdi
ok(YerelOkuma.goruntu(base64: "bm90IGFuIGltYWdl") == nil, "görüntü olmayan base64 → nil (eklenti reddeder)")

print(hata == 0 ? "\ntüm testler geçti" : "\n\(hata) HATA")
exit(hata == 0 ? 0 : 1)
