// Cihaz içi okuma çekirdeği (C-04, belgeler/mimari/okuma.md §1 ve §5): Apple Vision ile metin ve barkod.
// Yalnız Foundation/Vision/CoreGraphics kullanır: aynı dosya iOS eklentisinde (YerelOkuEklentisi.swift) ve Mac'teki testte
// (uygulama/test/yerel_okuma_test.sh) derlenir. 17.12.2026 ölçümündeki araçla (Claude_Yedek/umi-yerel-ocr-2026-12-17/arac/ocr.swift) aynı yol:
//   - bütün fotoğraf "accurate" düzeyde, dil düzeltmesi açık okunur; kutular ve güven bu okumadan
//   - 2x2 örtüşen parça ayrıca okunur, bütün okumada olmayan satırlar metnin sonuna eklenir (küçük yazı; ölçümde kaçırılan bulgu 27 → 21)
//   - "otomatik dil" kullanılmaz (ölçümde bir fotoğrafta takıldı)
// Çıktı Worker'ın yanıt biçimidir: {text, boyut, kutu_surum: 1, kutu, guven}; kutu: [sözcük, x0,y0,x1,y1,x2,y2,x3,y3, blok, satır_sonu]
// (worker/src/index.js visionKutular ile aynı sıra: sol üstten saat yönünde, piksel). js/besin.js ve js/foto.js bu biçimi okur.
// guven: satır güveni × harf sayısı toplamı / toplam harf (0–1). İstemci 0,80 altında Google'a gider (js/yerel_oku.js).
import CoreGraphics
import Foundation
import ImageIO
import Vision

enum YerelOkuma {
    static let varsayilanDiller = ["tr-TR", "en-US"]
    static let karo = 2

    /// base64 JPEG/PNG → dik duran görüntü (EXIF yönü uygulanır). Çözülemezse nil.
    static func goruntu(base64: String) -> CGImage? {
        guard let veri = Data(base64Encoded: base64, options: .ignoreUnknownCharacters),
              let kaynak = CGImageSourceCreateWithData(veri as CFData, nil),
              let im = CGImageSourceCreateImageAtIndex(kaynak, 0, nil) else { return nil }
        let ozellik = CGImageSourceCopyPropertiesAtIndex(kaynak, 0, nil) as? [CFString: Any]
        switch (ozellik?[kCGImagePropertyOrientation] as? UInt32) ?? 1 {
        case 6: return dondur(im, 90)
        case 3: return dondur(im, 180)
        case 8: return dondur(im, 270)
        default: return im
        }
    }

    /// İstenen dillerden Apple'ın desteklediği olanlar; hiçbiri yoksa varsayılan (desteklenmeyen dil isteği hata verir).
    static func gecerliDiller(_ istenen: [String]) -> [String] {
        let r = VNRecognizeTextRequest()
        r.recognitionLevel = .accurate
        let destek = Set((try? r.supportedRecognitionLanguages()) ?? [])
        var gorulen = Set<String>()
        let l = istenen.filter { destek.contains($0) && gorulen.insert($0).inserted }
        return l.isEmpty ? varsayilanDiller : l
    }

    static func metin(_ im: CGImage, diller: [String]) -> [String: Any] {
        let dl = gecerliDiller(diller)
        let W = Double(im.width), H = Double(im.height)
        guard let istek = oku(im, dl) else {
            return ["text": "", "boyut": [Int(W), Int(H)], "kutu_surum": 1, "kutu": [[Any]](), "guven": 0.0]
        }
        var satir: [String] = [], kutu: [[Any]] = []
        var blok = -1, onceki: CGRect? = nil
        var agirlik = 0.0, harf = 0
        for g in istek.results ?? [] {
            guard let aday = g.topCandidates(1).first else { continue }
            let s = aday.string
            agirlik += Double(aday.confidence) * Double(s.count)
            harf += s.count
            // Apple blok vermez: art arda satırlar dikeyde yakın ve yatayda örtüşüyorsa aynı blok
            let b = g.boundingBox
            if let o = onceki {
                let dikey = o.minY - b.maxY, yatay = min(o.maxX, b.maxX) - max(o.minX, b.minX)
                if dikey > 0.8 * b.height || dikey < -1.5 * b.height || yatay <= 0 { blok += 1 }
            } else { blok = 0 }
            onceki = b
            satir.append(s)
            let parca = sozcukler(s)
            for (n, r) in parca.enumerated() {
                var k: [Any] = [String(s[r])]
                if let d = try? aday.boundingBox(for: r) {
                    for p in [d.topLeft, d.topRight, d.bottomRight, d.bottomLeft] {
                        k.append(Int((Double(p.x) * W).rounded()))
                        k.append(Int(((1 - Double(p.y)) * H).rounded()))
                    }
                } else { k.append(contentsOf: [Int](repeating: 0, count: 8)) }
                k.append(blok)
                k.append(n == parca.count - 1 ? 1 : 0)
                kutu.append(k)
            }
        }
        // Parçalı okuma: komşu parçalar %20 örtüşür. Parça kenarında kesilen satır kırıntısı da eklenir ("…buğday unu" → "…buğa"): kırıntıyı
        // ayıklayan süzgeç 17.12.2026'da 100 gerçek etikette kaçırılan bulguyu 19'dan 23'e çıkardı (karma yolda 17 → 21), kaldırıldı.
        // Bedeli: kırıntı fazla ya da "içerebilir" bağlamı kopmuş uyarı üretebilir (fazla uyarı, kaçırmaktan iyidir; okuma.md §5).
        var gorulen = Set(satir.map(sade)), ek: [String] = []
        if karo > 1 {
            let pw = Int(W / (Double(karo) * 0.8 + 0.2)), ph = Int(H / (Double(karo) * 0.8 + 0.2))
            for sy in 0..<karo {
                for sx in 0..<karo {
                    let x = Int(Double(sx) * (W - Double(pw)) / Double(karo - 1)), y = Int(Double(sy) * (H - Double(ph)) / Double(karo - 1))
                    guard let p = im.cropping(to: CGRect(x: x, y: y, width: pw, height: ph)), let r = oku(p, dl) else { continue }
                    for s in (r.results ?? []).compactMap({ $0.topCandidates(1).first?.string }) where gorulen.insert(sade(s)).inserted {
                        ek.append(s)
                    }
                }
            }
        }
        return ["text": (satir + ek).joined(separator: "\n"), "boyut": [Int(W), Int(H)], "kutu_surum": 1, "kutu": kutu,
                "guven": harf == 0 ? 0.0 : agirlik / Double(harf)]
    }

    /// Fotoğraftaki EAN-13 / EAN-8 / UPC-E barkodları (UPC-A, Apple'da başına 0 eklenmiş EAN-13 olarak gelir).
    static func barkod(_ im: CGImage) -> [[String: String]] {
        let r = VNDetectBarcodesRequest()
        r.symbologies = [.ean13, .ean8, .upce]
        try? VNImageRequestHandler(cgImage: im, options: [:]).perform([r])
        var gorulen = Set<String>(), sonuc: [[String: String]] = []
        for g in r.results ?? [] {
            guard let d = g.payloadStringValue, gorulen.insert(d).inserted else { continue }
            let tur: String
            switch g.symbology {
            case .ean8: tur = "ean8"
            case .upce: tur = "upce"
            default: tur = "ean13"
            }
            sonuc.append(["deger": d, "tur": tur])
        }
        return sonuc
    }

    /// İlk Vision çağrısı modeli yükler: 17.12.2026'da Mac'te ilk okuma 33 sn, sonrakiler 20–100 ms sürdü (iPhone'da ölçülmedi).
    /// Eklenti yüklenirken arka planda bir kez boş görüntü okunur ki kullanıcının ilk fotoğrafı beklemesin.
    static func isit() {
        guard let im = ciz(64, 32, { $0.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1)); $0.fill(CGRect(x: 0, y: 0, width: 64, height: 32)) }) else { return }
        _ = oku(im, gecerliDiller(varsayilanDiller))
        _ = barkod(im)
    }

    // MARK: yardımcılar

    static func oku(_ im: CGImage, _ diller: [String]) -> VNRecognizeTextRequest? {
        let r = VNRecognizeTextRequest()
        r.recognitionLevel = .accurate
        r.usesLanguageCorrection = true
        r.recognitionLanguages = diller
        do { try VNImageRequestHandler(cgImage: im, options: [:]).perform([r]) } catch { return nil }
        return r
    }

    static func sozcukler(_ s: String) -> [Range<String.Index>] {
        var l: [Range<String.Index>] = [], i = s.startIndex
        while i < s.endIndex {
            while i < s.endIndex, s[i] == " " { i = s.index(after: i) }
            if i >= s.endIndex { break }
            var j = i
            while j < s.endIndex, s[j] != " " { j = s.index(after: j) }
            l.append(i..<j)
            i = j
        }
        return l
    }

    static func sade(_ s: String) -> String { s.lowercased().filter { !$0.isWhitespace } }


    static func ciz(_ w: Int, _ h: Int, _ f: (CGContext) -> Void) -> CGImage? {
        guard let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(),
                                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
        c.interpolationQuality = .high
        f(c)
        return c.makeImage()
    }

    /// Saat yönünde 90'ın katı kadar döndürülmüş kopya
    static func dondur(_ im: CGImage, _ derece: Int) -> CGImage {
        let w = im.width, h = im.height, r = CGRect(x: 0, y: 0, width: w, height: h)
        switch derece {
        case 90: return ciz(h, w) { $0.translateBy(x: 0, y: CGFloat(w)); $0.rotate(by: -.pi / 2); $0.draw(im, in: r) } ?? im
        case 180: return ciz(w, h) { $0.translateBy(x: CGFloat(w), y: CGFloat(h)); $0.rotate(by: .pi); $0.draw(im, in: r) } ?? im
        case 270: return ciz(h, w) { $0.translateBy(x: CGFloat(h), y: 0); $0.rotate(by: .pi / 2); $0.draw(im, in: r) } ?? im
        default: return im
        }
    }
}
