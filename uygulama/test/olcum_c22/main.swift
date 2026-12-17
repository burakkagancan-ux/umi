// C-22 ölçümü: fotoğrafları uygulamanın kendi cihaz içi okuma çekirdeğiyle (ios-kaynak/YerelOkuma.swift) okur. CI'da değil, Mac'te.
// Uygulamanın yolu: tarayıcı fotoğrafı EXIF yönüyle çizer, en uzun kenar 1800 px, JPEG 0,85 (js/arayuz_sayfa.js prep), base64 köprüye gider,
// YerelOkuma.goruntu + YerelOkuma.metin(diller: js/yerel_oku.js yerelDiller). Burada da aynı: fotoğraf → 1800 px JPEG 0,85 → base64 → çekirdek.
// Derleme ve kullanım: bash uygulama/test/olcum_c22.sh <liste.json'ların klasörü> [dil,…]  (çıktı her dil klasöründe cihaz.json)
// Doğrudan: olcum_c22 --diller fr-FR,tr-TR,en-US --cikti cihaz.json foto1.jpg foto2.jpg …
// Çıktı: {"<dosya adı>": {"text", "guven", "ms", "diller"}} (kutular yazılmaz: ölçüm metin ve güvenle yapılır).
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

var diller = YerelOkuma.varsayilanDiller, cikti = "", dosyalar: [String] = []
var a = Array(CommandLine.arguments.dropFirst())
while !a.isEmpty {
    let x = a.removeFirst()
    switch x {
    case "--diller": diller = a.removeFirst().split(separator: ",").map(String.init)
    case "--cikti": cikti = a.removeFirst()
    default: dosyalar.append(x)
    }
}
if cikti.isEmpty || dosyalar.isEmpty { FileHandle.standardError.write("kullanım: olcum_c22 --diller a,b --cikti c.json foto…\n".data(using: .utf8)!); exit(2) }

/// Uygulamanın gönderdiği base64: EXIF yönü uygulanmış, en uzun kenar ≤ 1800, JPEG 0,85
func uygulamaBase64(_ yol: String) -> String? {
    guard let k = CGImageSourceCreateWithURL(URL(fileURLWithPath: yol) as CFURL, nil) else { return nil }
    let s: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true,
                              kCGImageSourceThumbnailMaxPixelSize: 1800]
    guard let im = CGImageSourceCreateThumbnailAtIndex(k, 0, s as CFDictionary) else { return nil }
    let veri = NSMutableData()
    guard let h = CGImageDestinationCreateWithData(veri, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
    CGImageDestinationAddImage(h, im, [kCGImageDestinationLossyCompressionQuality: 0.85] as CFDictionary)
    guard CGImageDestinationFinalize(h) else { return nil }
    return (veri as Data).base64EncodedString()
}

let gecerli = YerelOkuma.gecerliDiller(diller)
var sonuc: [String: Any] = [:]
// Model ilk çağrıda yüklenir (Mac'te ~30 sn): süre ölçümü bozulmasın diye önce bir boş okuma
YerelOkuma.isit()
for (i, f) in dosyalar.enumerated() {
    let ad = (f as NSString).lastPathComponent
    guard let b = uygulamaBase64(f), let im = YerelOkuma.goruntu(base64: b) else { sonuc[ad] = ["hata": "okunamadı"]; continue }
    let t0 = Date()
    let r = YerelOkuma.metin(im, diller: diller)
    sonuc[ad] = ["text": r["text"] ?? "", "guven": r["guven"] ?? 0.0, "ms": Int(Date().timeIntervalSince(t0) * 1000), "diller": gecerli]
    if (i + 1) % 10 == 0 { FileHandle.standardError.write("\(i + 1)/\(dosyalar.count)\n".data(using: .utf8)!) }
}
let j = try JSONSerialization.data(withJSONObject: sonuc, options: [.sortedKeys])
try j.write(to: URL(fileURLWithPath: cikti))
print("\(sonuc.count) fotoğraf → \(cikti) (diller \(gecerli.joined(separator: ",")))")
