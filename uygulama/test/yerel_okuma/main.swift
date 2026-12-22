// YerelOkuma.swift (cihaz içi okuma çekirdeği) testi: Mac'te Apple Vision ile koşar (iPhone'daki motorla aynı çatı; ölçüm yeri değil).
// Görüntüler testte çizilir (dış dosya yok): içerik listesi, yan çevrilmiş (EXIF 6) fotoğraf, küçük yazı, EAN-13 / EAN-8 barkod, boş görüntü.
// Denetlenen: Worker yanıt biçimi (text, boyut, kutu_surum 1, kutu 11 alanlı, sol üstten saat yönünde piksel köşeler), güven 0–1 ve
// okunaklı metinde yüksek, boşta 0; EXIF yönü; desteklenmeyen dil isteği hata vermez; barkod değeri ve türü; çözülemeyen base64 nil.
// 22.12.2026 (yerel tarayıcı ve seçici): sekiz EXIF yönü (kameradan gelen kare `dik`, dosyadan gelen `goruntu(veri:)`; ikisi de testin
// kendi piksel eşlemesiyle ve birbirleriyle karşılaştırılır), küçültme (büyütme yok), oranla kırpma (köşe sol üst), yakınlaştırma
// yarımları (%20 biner, bütün görüntüyü örter), okuma bütçesi (sahte saatle 1, 2 ve 3 geçiş), sınama etiketinin hükmü (eksik satır).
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

func jpegVeri(_ im: CGImage, yon: Int = 1) -> Data {
    let veri = NSMutableData()
    let d = CGImageDestinationCreateWithData(veri, UTType.jpeg.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(d, im, [kCGImageDestinationLossyCompressionQuality: 0.9, kCGImagePropertyOrientation: yon] as CFDictionary)
    CGImageDestinationFinalize(d)
    return veri as Data
}
func jpegBase64(_ im: CGImage, yon: Int = 1) -> String { jpegVeri(im, yon: yon).base64EncodedString() }

// Renkli dörtlük: dik (doğru) görüntüde sol üst kırmızı, sağ üst yeşil, sol alt mavi, sağ alt sarı
typealias Renk = (UInt8, UInt8, UInt8)
let KIRMIZI: Renk = (220, 30, 30), YESIL: Renk = (30, 180, 60), MAVI: Renk = (30, 60, 220), SARI: Renk = (240, 220, 40)
func dortluk(_ x: Int, _ y: Int, _ w: Int, _ h: Int) -> Renk { y < h / 2 ? (x < w / 2 ? KIRMIZI : YESIL) : (x < w / 2 ? MAVI : SARI) }
/// Piksel işleviyle görüntü (x sağa, y aşağı; satır 0 üstte)
func pikselden(_ w: Int, _ h: Int, _ f: (Int, Int) -> Renk) -> CGImage {
    let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(),
                      bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    let p = c.data!.bindMemory(to: UInt8.self, capacity: c.bytesPerRow * h)
    for y in 0..<h { for x in 0..<w { let (r, g, b) = f(x, y); let i = y * c.bytesPerRow + x * 4; p[i] = r; p[i + 1] = g; p[i + 2] = b; p[i + 3] = 255 } }
    return c.makeImage()!
}
/// Görüntünün (x, y) pikselini veren işlev (satır 0 üstte)
func pikseller(_ im: CGImage) -> (Int, Int) -> Renk {
    let w = im.width, h = im.height
    let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(),
                      bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    c.interpolationQuality = .none
    c.draw(im, in: CGRect(x: 0, y: 0, width: w, height: h))
    let bpr = c.bytesPerRow, veri = Data(bytes: c.data!, count: bpr * h)
    return { x, y in let i = y * bpr + x * 4; return (veri[i], veri[i + 1], veri[i + 2]) }
}
func yakin(_ a: Renk, _ b: Renk, _ t: Int = 45) -> Bool { abs(Int(a.0) - Int(b.0)) <= t && abs(Int(a.1) - Int(b.1)) <= t && abs(Int(a.2) - Int(b.2)) <= t }
/// Dört çeyreğin ortası beklenen renkte mi (dik görüntü)
func dortlukDogru(_ im: CGImage) -> Bool {
    let w = im.width, h = im.height, p = pikseller(im)
    return yakin(p(w / 4, h / 4), KIRMIZI) && yakin(p(3 * w / 4, h / 4), YESIL) && yakin(p(w / 4, 3 * h / 4), MAVI) && yakin(p(3 * w / 4, 3 * h / 4), SARI)
}
/// EXIF yönü `yon` olan kameranın kaydedeceği piksel dizisi (dik görüntü w x h dörtlük). EXIF tanımı: yön, kayıtlı dizinin 0. satırının ve
/// 0. sütununun sahnede nereye düştüğünü söyler: 1 üst/sol, 2 üst/sağ, 3 alt/sağ, 4 alt/sol, 5 sol/üst, 6 sağ/üst, 7 sağ/alt, 8 sol/alt.
/// Kapanışlarda c = kayıtlı sütun, r = kayıtlı satır. Bu eşleme koddan bağımsızdır: aşağıda Apple'ın ImageIO'su ile de doğrulanır.
func kayitli(_ yon: Int, _ w: Int, _ h: Int) -> CGImage {
    let T = { (x: Int, y: Int) in dortluk(x, y, w, h) }
    switch yon {
    case 2: return pikselden(w, h) { c, r in T(w - 1 - c, r) }
    case 3: return pikselden(w, h) { c, r in T(w - 1 - c, h - 1 - r) }
    case 4: return pikselden(w, h) { c, r in T(c, h - 1 - r) }
    case 5: return pikselden(h, w) { c, r in T(r, c) }
    case 6: return pikselden(h, w) { c, r in T(w - 1 - r, c) }
    case 7: return pikselden(h, w) { c, r in T(w - 1 - r, h - 1 - c) }
    case 8: return pikselden(h, w) { c, r in T(r, h - 1 - c) }
    default: return pikselden(w, h) { c, r in T(c, r) }
    }
}
/// Her çağrıda `adim` ms ilerleyen saat (okuma bütçesi testi: Vision'ın gerçek süresinden bağımsız)
func sahteSaat(_ adim: Double) -> () -> Double { var t = -adim; return { t += adim; return t } }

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
ok(YerelOkuma.goruntu(veri: Data("görüntü değil".utf8), enUzun: 2400) == nil, "görüntü olmayan dosya içeriği → nil")
ok(YerelOkuma.goruntu(veri: Data(), enUzun: 2400) == nil, "boş dosya içeriği → nil")

// 7) EXIF yönü: sekiz yönün her biri için kayıtlı piksel dizisi dik görüntüye döner (kameradan gelen kare `dik`, dosya `goruntu(veri:)`)
let GW = 240, GH = 120
ok(dortlukDogru(pikselden(GW, GH) { dortluk($0, $1, GW, GH) }), "ön koşul: dörtlük görüntü ve piksel okuma tutarlı")
ok(!dortlukDogru(kayitli(3, GW, GH)) && !dortlukDogru(kayitli(2, GW, GH)), "ön koşul: yönü uygulanmamış kayıt dik sayılmaz")
for yon in 1...8 {
    let k = kayitli(yon, GW, GH)
    let d = YerelOkuma.dik(k, yon: UInt32(yon), enUzun: 10_000)
    ok(d.width == GW && d.height == GH && dortlukDogru(d), "dik: EXIF \(yon) → \(d.width)x\(d.height), dört çeyrek yerinde")
    if let a = YerelOkuma.goruntu(veri: jpegVeri(k, yon: yon), enUzun: 10_000) {
        ok(a.width == GW && a.height == GH && dortlukDogru(a), "goruntu(veri:): EXIF \(yon) → \(a.width)x\(a.height), dört çeyrek yerinde (ImageIO; büyütme yok)")
    } else { ok(false, "goruntu(veri:): EXIF \(yon) çözülemedi") }
    let kucuk = YerelOkuma.dik(k, yon: UInt32(yon), enUzun: 60)
    ok(kucuk.width == 60 && kucuk.height == 30 && dortlukDogru(kucuk), "dik: EXIF \(yon) küçültmeyle → \(kucuk.width)x\(kucuk.height)")
}
let duz = kayitli(1, GW, GH)
ok(YerelOkuma.dik(duz, yon: 1, enUzun: 10_000) === duz && YerelOkuma.dik(duz, yon: 0, enUzun: 10_000) === duz && YerelOkuma.dik(duz, yon: 9, enUzun: 10_000) === duz,
   "dik: yön 1, 0 ve tanımsız (9) değerde, küçültme gerekmiyorsa aynı görüntü döner (kopya yok)")
let dosyaKucuk = YerelOkuma.goruntu(veri: jpegVeri(kayitli(6, GW, GH), yon: 6), enUzun: 60)
ok(dosyaKucuk?.width == 60 && dosyaKucuk?.height == 30 && dosyaKucuk.map(dortlukDogru) == true, "goruntu(veri:): uzun kenar sınırı uygulanır (EXIF 6, 60 px): \(dosyaKucuk?.width ?? 0)x\(dosyaKucuk?.height ?? 0)")

// 8) Küçültme: uzun kenar sınırı, büyütme yok
let s8 = YerelOkuma.sigdir(duz, enUzun: 60)
ok(s8.width == 60 && s8.height == 30 && dortlukDogru(s8), "sigdir: 240x120 → 60x30")
ok(YerelOkuma.sigdir(duz, enUzun: 240) === duz && YerelOkuma.sigdir(duz, enUzun: 5000) === duz && YerelOkuma.sigdir(duz, enUzun: 0) === duz,
   "sigdir: sınır aşılmıyorsa (ya da sınır 0 ise) aynı görüntü, büyütme yok")
let dikey = kayitli(1, GH, GW)   // 120x240
let s8b = YerelOkuma.sigdir(dikey, enUzun: 60)
ok(s8b.width == 30 && s8b.height == 60, "sigdir: dikey görüntüde uzun kenar yükseklik: \(s8b.width)x\(s8b.height)")

// 9) Oranla kırpma: [x0, y0, x1, y1], köşe sol üst
if let k9 = YerelOkuma.kirp(duz, oran: [0.25, 0.5, 0.75, 1]) {
    let p = pikseller(k9)
    ok(k9.width == 120 && k9.height == 60 && yakin(p(30, 30), MAVI) && yakin(p(90, 30), SARI), "kirp: alt yarının ortası → 120x60, solu mavi sağı sarı (y yukarıdan)")
} else { ok(false, "kirp: geçerli oran nil döndü") }
if let k9 = YerelOkuma.kirp(duz, oran: [0, 0, 0.5, 0.5]) {
    ok(k9.width == 120 && k9.height == 60 && yakin(pikseller(k9)(60, 30), KIRMIZI), "kirp: sol üst çeyrek kırmızı")
} else { ok(false, "kirp: sol üst çeyrek nil döndü") }
let tam = YerelOkuma.kirp(duz, oran: [-1, -1, 2, 2])
ok(tam?.width == GW && tam?.height == GH, "kirp: sınır dışı oranlar 0–1'e çekilir (bütün görüntü)")
ok(YerelOkuma.kirp(duz, oran: [0.75, 0, 0.25, 1]) == nil && YerelOkuma.kirp(duz, oran: [0, 0.9, 1, 0.1]) == nil, "kirp: ters çerçeve (x1 < x0 ya da y1 < y0) → nil")
ok(YerelOkuma.kirp(duz, oran: [0, 0, 0.02, 1]) == nil && YerelOkuma.kirp(duz, oran: [0, 0, 1, 0.05]) == nil, "kirp: 8 pikselden dar çerçeve → nil")
ok(YerelOkuma.kirp(duz, oran: [0, 0, 1]) == nil && YerelOkuma.kirp(duz, oran: []) == nil && YerelOkuma.kirp(duz, oran: [0, 0, .nan, 1]) == nil
   && YerelOkuma.kirp(duz, oran: [0, 0, .infinity, 1]) == nil, "kirp: eksik, NaN ya da sonsuz oran → nil")
ok(YerelOkuma.kirp(duz, oran: [0.5, 0.5, 0.5, 0.5]) == nil, "kirp: sıfır alanlı çerçeve → nil")

// 10) Yakınlaştırma yarımları: uzun kenar boyunca iki parça, %20 biner, birlikte bütün görüntüyü örter
func yarimDenet(_ w: Int, _ h: Int, _ ad: String) {
    let p = YerelOkuma.parcalar(w, h)
    guard p.count == 2 else { ok(false, "parcalar \(ad): iki yarım bekleniyordu, \(p.count)"); return }
    let tum = CGRect(x: 0, y: 0, width: w, height: h)
    let yatay = w >= h, uzun = Double(yatay ? w : h)
    let boy = Double(yatay ? p[0].width : p[0].height), bin = Double(yatay ? p[0].intersection(p[1]).width : p[0].intersection(p[1]).height)
    ok(p.allSatisfy { tum.contains($0) } && p[0].union(p[1]) == tum, "parcalar \(ad): yarımlar görüntünün içinde ve birlikte hepsini örter")
    ok(yatay ? (p[0].height == CGFloat(h) && p[1].height == CGFloat(h)) : (p[0].width == CGFloat(w) && p[1].width == CGFloat(w)), "parcalar \(ad): kısa kenar tam")
    ok(abs(bin / boy - YerelOkuma.bindirme) < 0.01 && abs(2 * boy - bin - uzun) < 1.5, "parcalar \(ad): binme yarımın %\(Int((bin / boy * 100).rounded()))'i (hedef %20), boy \(Int(boy))")
}
yarimDenet(2400, 1800, "yatay 2400x1800")
yarimDenet(1800, 2400, "dikey 1800x2400")
yarimDenet(1000, 1000, "kare 1000x1000")
yarimDenet(1201, 333, "tek sayılı 1201x333")
ok(YerelOkuma.parcalar(15, 400).isEmpty && YerelOkuma.parcalar(400, 15).isEmpty && YerelOkuma.parcalar(0, 0).isEmpty, "parcalar: 16 pikselden dar görüntüde yarım yok")

// 11) Okuma bütçesi (sahte saat: her saat okuması sabit adım ilerler). İlk geçiş her zaman yapılır; yarım ancak
//     geçen süre + geçiş ortalaması bütçeyi aşmıyorsa başlar. 800 ms bütçede adım 500 → 1 geçiş, 200 → 2, 100 → 3.
let bt1 = YerelOkuma.metin(im1, diller: ["tr-TR"], saat: sahteSaat(500))
ok(bt1["gecis"] as? Int == 1 && bt1["plan"] as? Int == 3, "bütçe: yavaş telefonda tek geçiş (gecis \(bt1["gecis"] ?? "-") / plan \(bt1["plan"] ?? "-"))")
ok(((bt1["text"] as? String) ?? "").lowercased().contains("fındık") && (bt1["kutu"] as? [[Any]] ?? []).count >= 12, "bütçe: tek geçişte de metin ve kutular tam")
let bt2 = YerelOkuma.metin(im1, diller: ["tr-TR"], saat: sahteSaat(200))
ok(bt2["gecis"] as? Int == 2 && bt2["plan"] as? Int == 3, "bütçe: orta hızda iki geçiş (gecis \(bt2["gecis"] ?? "-"))")
let bt3 = YerelOkuma.metin(im1, diller: ["tr-TR"], saat: sahteSaat(100))
ok(bt3["gecis"] as? Int == 3 && bt3["ilk"] as? Int == 100 && bt3["sure"] as? Int == 400, "bütçe: hızlı telefonda üç geçiş; ilk ve sure saatten (gecis \(bt3["gecis"] ?? "-"), ilk \(bt3["ilk"] ?? "-"), sure \(bt3["sure"] ?? "-"))")
let bt0 = YerelOkuma.metin(im1, diller: ["tr-TR"], butceMs: 0)
ok(bt0["gecis"] as? Int == 1 && ((bt0["text"] as? String) ?? "").lowercased().contains("fındık"), "bütçe 0: yalnız ilk geçiş, metin yine gelir")
let btSinirsiz = YerelOkuma.metin(im1, diller: ["tr-TR"], butceMs: 1e9)
ok(btSinirsiz["gecis"] as? Int == 3, "bütçe sınırsız: üç geçiş (gecis \(btSinirsiz["gecis"] ?? "-"))")
ok(Set(((bt1["text"] as? String) ?? "").split(separator: "\n").map { YerelOkuma.sade(String($0)) })
    .isSubset(of: Set(((btSinirsiz["text"] as? String) ?? "").split(separator: "\n").map { YerelOkuma.sade(String($0)) })),
   "yarımlar yalnız satır ekler: tek geçişin satırları üç geçişin metninde de var")
let ince = YerelOkuma.ciz(400, 12) { $0.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1)); $0.fill(CGRect(x: 0, y: 0, width: 400, height: 12)) }!
let bt4 = YerelOkuma.metin(ince, diller: ["tr-TR"])
ok(bt4["plan"] as? Int == 1 && bt4["gecis"] as? Int == 1 && (bt4["text"] as? String) == "", "çok dar görüntü: yarım planlanmaz, çökmez (plan \(bt4["plan"] ?? "-"))")

// 12) Sınama etiketi (ısınma + sağlık denetimi): hüküm okunan metinden; bir satır eksikse sağlam değil
let tamMetin = YerelOkuma.sinamaSatirlar.joined(separator: "\n")
ok(YerelOkuma.sinamaBulunan(tamMetin) == 6 && YerelOkuma.sinamaBeklenen.count == 6 && YerelOkuma.sinamaSatirlar.count == 6, "sınama: tam metinde 6/6 satır")
for i in 0..<6 {
    var eksik = YerelOkuma.sinamaSatirlar; eksik.remove(at: i)
    ok(YerelOkuma.sinamaBulunan(eksik.joined(separator: "\n")) == 5, "sınama: \(i + 1). satır düşünce 5/6 (her satırın sözcükleri yalnız o satırda)")
}
ok(YerelOkuma.sinamaBulunan(tamMetin.replacingOccurrences(of: "Bitter", with: "Bltter")) == 6, "sınama: bir sözcükte tek harf yanlışı satırı düşürmez (ikinci sözcük yeter)")
ok(YerelOkuma.sinamaBulunan(tamMetin.uppercased().replacingOccurrences(of: " ", with: "  ")) == 6, "sınama: büyük harf ve boşluk farkı önemsiz")
ok(YerelOkuma.sinamaBulunan("") == 0, "sınama: boş okuma 0/6")
if let sg = YerelOkuma.sinamaGoruntu() { ok(sg.width == 1800 && sg.height == 380, "sınama etiketi çizilir: \(sg.width)x\(sg.height)") } else { ok(false, "sınama etiketi çizilemedi") }
let ist = YerelOkuma.isit()
let ib = ist["bulunan"] as? Int ?? -1, ibek = ist["beklenen"] as? Int ?? -1
ok(ibek == 6 && ib >= 0 && ib <= 6 && (ist["saglam"] as? Bool) == (ib == 6) && ist["ms"] is Int, "isit: hüküm bulunan satır sayısından (\(ib)/\(ibek), sağlam \(ist["saglam"] ?? "-"))")
if ib != 6 { print("     UYARI: bu Mac'te sınama etiketi \(ib)/6 okundu (modelin derlenmiş kopyası bozuk olabilir; okuma.md §5)") }

print(hata == 0 ? "\ntüm testler geçti" : "\n\(hata) HATA")
exit(hata == 0 ? 0 : 1)
