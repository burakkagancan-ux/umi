// App Store görüntüsü çerçevesi (Umi, 29.12.2026; ölçme ve başlık yerleşimi Skeinkeep arac/goruntu_cerceve.swift'ten).
// Simgenin mavisi üstünde simgenin üç ışını (açık mavi, beyaz, lila): cihazdaki etikette birleşip ayrılır; sol ve sağ kenarda aynı
// yükseklikte ve yatay olduklarından mağazada yan yana duran görüntülerde kesintisiz sürer. Alfa kanalsız PNG.
//   swiftc -O -o cerceve arac/goruntu_cerceve.swift
//   cerceve <ekran.png> <çıktı.png> <genişlik> <yükseklik> "<başlık>" <dil>      dil: magaza_dilleri.json "apple" değeri (pt_BR, zh_Hans)
//   cerceve --tarihsiz <ham.png> <çıktı.png> <dil>      iPad durum çubuğundaki tarihi kapatır
//   cerceve --ada <ham.png>                              çıkış 3: Dinamik Ada görüntüde
// Başlık sığmazsa (en küçük boyda bile kutudan taşar, bir sözcük satıra sığmaz ya da sözcük ortasından kırılır) ya da
// çizilen çerçeve metnin tamamını taşımazsa çıkış 1: göz kararı yok.
import AppKit
import CoreText

func hata(_ s: String) -> Never { FileHandle.standardError.write(Data("HATA \(s)\n".utf8)); exit(1) }

let a = CommandLine.arguments
// Ada denetimi: cerceve --ada <ham.png> → çıkış 3, iPhone ham görüntüsünde Dinamik Ada (etkin durumda siyah hap)
// görünüyorsa. Boşta ada görüntüye girmez; açılıştan hemen sonra bir sistem etkinliğiyle 02'de görüldü (23.12.2026, de).
// Ölçü: üst ortada (x = genişlik/2, y = 30 pt · 3) piksel tam siyah mı; sahnelerin ve ekranların orası hiç siyah değil.
if a.count == 3, a[1] == "--ada" {
    guard let r = NSImage(contentsOfFile: a[2])?.cgImage(forProposedRect: nil, context: nil, hints: nil) else { hata("görüntü okunamadı: \(a[2])") }
    let rep = NSBitmapImageRep(cgImage: r)
    guard let c = rep.colorAt(x: r.width / 2, y: 90)?.usingColorSpace(.sRGB) else { hata("piksel okunamadı") }
    exit(c.redComponent < 0.03 && c.greenComponent < 0.03 && c.blueComponent < 0.03 ? 3 : 0)
}
// iPad durum çubuğu tarihi: cerceve --tarihsiz <ham.png> <çıktı.png> <dil> → baştan ikinci yazı öbeği (saat, tarih, uygulama adı)
// zemin rengiyle kapanır. Tarih çekim gününündür ve simctl onu yalnız İngilizce değiştirebiliyor (28.12.2026); ekrandaki
// tarih -bugun günü olduğundan aynı görüntüde iki ayrı gün okunurdu. Üç öbek bulunmazsa çıkış 1.
if a.count == 5, a[1] == "--tarihsiz" {
    guard let r = NSImage(contentsOfFile: a[2])?.cgImage(forProposedRect: nil, context: nil, hints: nil) else { hata("görüntü okunamadı: \(a[2])") }
    let (w, h) = (r.width, r.height)
    let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                      space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    c.draw(r, in: CGRect(x: 0, y: 0, width: w, height: h))
    let p = c.data!.bindMemory(to: UInt8.self, capacity: w * h * 4)
    let sag = a[4] == "ar", satirlar = 8 ..< 52
    func x(_ i: Int) -> Int { sag ? w - 1 - i : i }  // baş kenardan uzaklık
    func dolu(_ i: Int) -> Bool {
        satirlar.contains { y in (0 ..< 3).contains { abs(Int(p[(y * w + x(i)) * 4 + $0]) - Int(p[(y * w + x(10)) * 4 + $0])) > 20 } }
    }
    var obek: [(bas: Int, son: Int)] = []
    for i in 10 ..< w * 30 / 100 where dolu(i) {   // kaydırılmış sayfada (03) çubuğun ortasında içerik görünebilir
        if let o = obek.last, i - o.son < 16 { obek[obek.count - 1].son = i } else { obek.append((i, i)) }
    }
    guard obek.count == 3 else { hata("durum çubuğunda 3 öbek yok: \(obek)") }
    for i in obek[1].bas - 3 ... obek[1].son + 3 { for y in 4 ..< 62 { for k in 0 ..< 3 { p[(y * w + x(i)) * 4 + k] = p[(y * w + x(10)) * 4 + k] } } }
    guard let v = NSBitmapImageRep(cgImage: c.makeImage()!).representation(using: .png, properties: [:]) else { hata("yazılamadı") }
    try! v.write(to: URL(fileURLWithPath: a[3])); exit(0)
}
guard a.count == 7 else { hata("kullanım: ekran çıktı W H başlık dil") }
let (girdi, cikti, W, H, baslik, dil) = (a[1], a[2], CGFloat(Double(a[3])!), CGFloat(Double(a[4])!), a[5], a[6].replacingOccurrences(of: "_", with: "-"))
let sagdan = dil == "ar"
func resim(_ yol: String) -> CGImage {
    guard let r = NSImage(contentsOfFile: yol)?.cgImage(forProposedRect: nil, context: nil, hints: nil) else { hata("görüntü okunamadı: \(yol)") }
    return r
}
let ekran = resim(girdi)

func renk(_ hex: UInt32, _ al: CGFloat = 1) -> CGColor {
    CGColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: al)
}
let zemin = renk(0x2741C8), koyu = renk(0x111314), yazi = renk(0xFFFFFF)  // simge zemini (kaynak/simge/umi.svg)
let isinlar: [(renk: CGColor, kay: CGFloat)] = [(renk(0x9FE3FF), 0.085), (renk(0xFFFFFF), 0), (renk(0xD2C4FF), -0.085)]

let ctx = CGContext(data: nil, width: Int(W), height: Int(H), bitsPerComponent: 8, bytesPerRow: 0,
                    space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
ctx.setFillColor(zemin); ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))

// Yerleşim (CG: y aşağıdan yukarı). Başlık alanı üstte H·0,215 (iPad 0,25); cihaz onun altında ortada.
let ipad = W > 1500
let baslikAlani: CGFloat = ipad ? 0.25 : 0.215
let ekranGen = W * (ipad ? 0.68 : 0.74)
let ekranYuk = ekranGen * CGFloat(ekran.height) / CGFloat(ekran.width)
let cerceveK = W * (ipad ? 0.012 : 0.016)
let ex = (W - ekranGen) / 2, ey = H * (1 - baslikAlani) - ekranYuk
guard ey - cerceveK > H * 0.01 else { hata("cihaz alttan taşıyor: \(ey)") }
let ekranR = CGRect(x: ex, y: ey, width: ekranGen, height: ekranYuk)
let kose = ekranGen * (ipad ? 0.03 : 0.12)

// Işınlar: kenarda yatay, ortada (cihazın arkasında) tek noktada birleşir.
let iy = H * 0.40, g = W * 0.036
ctx.saveGState()
ctx.setLineCap(.round); ctx.setLineWidth(g)
for i in isinlar {
    let ky = iy + H * i.kay
    for (kenar, yon) in [(CGFloat(0), CGFloat(1)), (W, -1)] {
        let yol = CGMutablePath()
        yol.move(to: CGPoint(x: kenar - yon * g, y: ky)); yol.addLine(to: CGPoint(x: kenar, y: ky))
        yol.addCurve(to: CGPoint(x: W / 2, y: iy), control1: CGPoint(x: kenar + yon * W * 0.10, y: ky), control2: CGPoint(x: kenar + yon * W * 0.22, y: iy))
        ctx.setStrokeColor(i.renk); ctx.addPath(yol); ctx.strokePath()
    }
}
ctx.restoreGState()

// Cihaz: koyu çerçeve + gölge, içinde ekran.
let dis = ekranR.insetBy(dx: -cerceveK, dy: -cerceveK)
ctx.saveGState()
ctx.setShadow(offset: CGSize(width: 0, height: -W * 0.012), blur: W * 0.045, color: renk(0x000000, 0.35))
ctx.addPath(CGPath(roundedRect: dis, cornerWidth: kose + cerceveK, cornerHeight: kose + cerceveK, transform: nil))
ctx.setFillColor(koyu); ctx.fillPath()
ctx.restoreGState()
ctx.saveGState()
ctx.addPath(CGPath(roundedRect: ekranR, cornerWidth: kose, cornerHeight: kose, transform: nil)); ctx.clip()
ctx.interpolationQuality = .high
ctx.draw(ekran, in: ekranR)
ctx.restoreGState()

// Başlık yazı tipi: Latin, Kiril, Vietnam sistemin yuvarlak kalın yüzü (uygulamanın başlıklarıyla aynı aile); öbür yazılarda
// macOS'un o yazıya özgü kalın yüzü.
func yaziTipi(_ boy: CGFloat) -> NSFont {
    let ad: String? = switch dil {
    case "ja": "HiraginoSans-W7"
    case "zh-Hans": "PingFangSC-Semibold"
    case "zh-Hant": "PingFangTC-Semibold"
    case "ko": "AppleSDGothicNeo-Bold"
    case "th": "SukhumvitSet-Bold"
    case "ar": "GeezaPro-Bold"
    case "hi": "KohinoorDevanagari-Semibold"
    default: nil
    }
    if let ad {
        guard let f = NSFont(name: ad, size: boy) else { hata("yazı tipi yok: \(ad)") }
        return f
    }
    guard let t = NSFont.systemFont(ofSize: boy, weight: .bold).fontDescriptor.withDesign(.rounded), let f = NSFont(descriptor: t, size: boy)
    else { hata("yuvarlak sistem yazı tipi yok") }
    return f
}
let p = NSMutableParagraphStyle()
p.alignment = .natural; p.baseWritingDirection = .natural; p.lineBreakMode = .byWordWrapping
p.lineHeightMultiple = ["th", "hi", "ar"].contains(dil) ? 1.0 : 0.94
let ustBosluk = H * (ipad ? 0.04 : 0.05), altBosluk = H * 0.028
let kutu = CGRect(x: W * 0.08, y: H * (1 - baslikAlani) + cerceveK + altBosluk, width: W * 0.84,
                  height: H * baslikAlani - cerceveK - altBosluk - ustBosluk)
/// Boşluğun sözcük ayırmadığı yazılar (ja, zh, th): satırlar başlıkta "\n" ile elle kırılır, her satır tek satıra
/// sığmalı (sistem sözcük ortasından kırıyordu: "ロック画|面"). Öbürlerinde sistem sözcük sınırında kırar.
let boslukluYazi = !["ja", "zh-Hans", "zh-Hant", "th"].contains(dil)
let elleSatir = baslik.components(separatedBy: "\n").count
/// Korece boşlukla ayrılır ama CoreText Hangul'u hece arasından da kırar ("말|씀", 23.12.2026): sözcük içindeki
/// her hece arasına kırılmaz birleştirici (U+2060 WORD JOINER) konur, satır yalnız boşlukta biter.
let cizilen: String = dil == "ko"
    ? baslik.split(separator: " ", omittingEmptySubsequences: false).map { $0.map(String.init).joined(separator: "\u{2060}") }.joined(separator: " ")
    : baslik
func dizgi(_ b: CGFloat) -> NSAttributedString {
    NSAttributedString(string: cizilen, attributes: [.font: yaziTipi(b), .foregroundColor: NSColor(cgColor: yazi)!, .paragraphStyle: p,
                                                    NSAttributedString.Key(kCTForegroundColorAttributeName as String): yazi])
}
/// Ölçü ve çizim aynı CoreText yerleşiminden (CTFramesetter): ölçülen yükseklik çizilenle aynıdır. NSString ölçüsüyle
/// çizilince ko'da (Apple SD Gothic Neo) son satır çerçeveye sığmayıp sessizce düşüyordu (23.12.2026: "...잘림 없이" ile bitti).
func yukseklik(_ d: NSAttributedString, _ g: CGFloat) -> CGFloat {
    CTFramesetterSuggestFrameSizeWithConstraints(CTFramesetterCreateWithAttributedString(d), CFRange(location: 0, length: 0), nil,
                                                 CGSize(width: g, height: .greatestFiniteMagnitude), nil).height.rounded(.up)
}
/// Satırların metni.
func satirlar(_ d: NSAttributedString, _ g: CGFloat) -> [String] {
    let c = CTFramesetterCreateFrame(CTFramesetterCreateWithAttributedString(d), CFRange(location: 0, length: 0),
                                     CGPath(rect: CGRect(x: 0, y: 0, width: g, height: 100_000), transform: nil), nil)
    return (CTFrameGetLines(c) as! [CTLine]).map {
        let r = CTLineGetStringRange($0)
        return (d.string as NSString).substring(with: NSRange(location: r.location, length: r.length))
    }
}
/// Boşlukla ayrılan her sözcük satıra sığmalı (yoksa sözcük ortadan bölünür).
func sozcuklerSigar(_ b: CGFloat, _ g: CGFloat) -> Bool {
    baslik.split(whereSeparator: { $0 == " " || $0 == "\n" }).allSatisfy {
        NSAttributedString(string: String($0), attributes: [.font: yaziTipi(b)]).size().width <= g
    }
}
/// Boşluklu yazıda son satır dışındaki her satır boşlukta (ya da tirede) biter: sözcük ortasından kırılmaz.
func sozcukSinirinda(_ s: [String]) -> Bool {
    s.dropLast().allSatisfy { $0.last.map { $0.isWhitespace || $0 == "-" || $0 == "\u{2011}" } ?? true }
}
func sigar(_ b: CGFloat) -> Bool {
    let d = dizgi(b)
    guard yukseklik(d, kutu.width) <= kutu.height else { return false }
    return boslukluYazi ? sozcuklerSigar(b, kutu.width) && sozcukSinirinda(satirlar(d, kutu.width))
                        : satirlar(d, kutu.width).count == elleSatir
}
let enBuyuk = W * (ipad ? 0.064 : 0.088), enKucuk = W * (ipad ? 0.045 : 0.060)
/// Dengeli kırılma: satır sayısı aynı kalan en dar genişlik (CSS text-wrap: balance); tek sözcüklük son satır
/// (yetim) böyle aşağı iner. Yetim kalırsa nil (bir küçük boy denenir). Yetim: son satırda tek, 9 harften kısa
/// sözcük ("off."); uzun bileşik sözcük ("Home-Bildschirm") tek başına kalabilir, yoksa başlık gereksiz küçülüyordu.
func dengele(_ b: CGFloat) -> CGFloat? {
    let d = dizgi(b)
    guard boslukluYazi else { return kutu.width }
    let n = satirlar(d, kutu.width).count
    var (alt, ust) = (kutu.width * 0.4, kutu.width)
    while ust - alt > 2 {
        let orta = (alt + ust) / 2
        let so = satirlar(d, orta)
        if so.count == n, sozcukSinirinda(so), sozcuklerSigar(b, orta), yukseklik(d, orta) <= kutu.height { ust = orta } else { alt = orta }
    }
    let s = satirlar(d, ust)
    let son = s.last!.trimmingCharacters(in: .whitespacesAndNewlines)
    if s.count > 1, baslik.contains(" "), !son.contains(" "), son.count < 9 { return nil }
    return ust
}
var boy = enBuyuk
var genislik: CGFloat? = nil
while boy >= enKucuk {
    if sigar(boy), let g = dengele(boy) { genislik = g; break }
    boy -= 2
}
guard let genislik else { hata("başlık sığmıyor ya da son satırı tek sözcük (\(dil), en küçük \(Int(enKucuk)) px): \(baslik)") }
let d = dizgi(boy)
let yuk = yukseklik(d, genislik)
// Sağdan sola yazıda (ar) dar kutu sağa yaslanır.
let x = sagdan ? kutu.maxX - genislik : kutu.minX
let alan = CGRect(x: x, y: kutu.minY + (kutu.height - yuk) * 0.35, width: genislik, height: yuk)
let cerceve = CTFramesetterCreateFrame(CTFramesetterCreateWithAttributedString(d), CFRange(location: 0, length: 0),
                                       CGPath(rect: alan, transform: nil), nil)
// Kesilme denetimi: çizilecek çerçeve bütün metni taşımalı (ölçülen değil, çizilen).
let gorunen = CTFrameGetVisibleStringRange(cerceve)
guard gorunen.location == 0, gorunen.length == (d.string as NSString).length else {
    hata("başlık kesildi (\(dil)): \(gorunen.length)/\((d.string as NSString).length) karakter görünüyor: \(baslik)")
}
guard alan.minY >= kutu.minY - 0.5, alan.maxY <= kutu.maxY + 0.5 else { hata("başlık kutudan taşıyor (\(dil))") }
CTFrameDraw(cerceve, ctx)
print("\(dil) başlık \(Int(boy)) px, \(satirlar(d, genislik).count) satır, \(Int(yuk))/\(Int(kutu.height)) px")

let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
do { try rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: cikti)) } catch { hata("yazılamadı: \(cikti)") }
