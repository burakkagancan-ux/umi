// Cihaz içi okuma çekirdeği (C-04, C-18, C-21; belgeler/mimari/okuma.md §1, §4, §5): Apple Vision ile metin ve barkod.
// Yalnız Foundation/Vision/CoreGraphics/CoreText/ImageIO kullanır: aynı dosya iOS eklentisinde (YerelOkuEklentisi.swift) ve Mac'teki testte
// (uygulama/test/yerel_okuma_test.sh) derlenir.
//
// Okuma düzeni (22.12.2026 ölçümü, okuma.md §5; 100 gerçek Türkçe etiket, Mac):
//   1. Bütün fotoğraf "accurate" düzeyde, dil düzeltmesi açık okunur; kutular ve güven bu okumadan. Bu geçiş her zaman yapılır.
//   2. Uzun kenar boyunca %20 binen iki yarım ayrıca okunur; bütün okumada olmayan satırlar metnin sonuna eklenir (küçük yazı).
//      Ölçümde 3 geçiş, eski 2x2 düzeninin 5 geçişiyle aynı sayıda bulgu kaçırdı (Umi analizinde 23'e 23; 212 bulguda), fazla uyarı
//      10'dan 5'e indi, süre ortancası 410'dan 372 ms'ye düştü (okuma.md §6; ham çıktı olc_duzen.txt).
//   3. Zaman bütçesi (butceMs): bir yarım, ancak o ana dek geçen süre + geçiş ortalaması bütçeyi aşmıyorsa başlatılır. Yavaş telefonda
//      okuma tek geçişle biter; hızlı telefonda üçü de koşar. Kaç geçiş yapıldığı yanıtta (gecis) döner.
//   - "otomatik dil" kullanılmaz (17.12.2026 ölçümünde bir fotoğrafta takıldı). Geçişler sırayla koşar: Vision metin tanımayı kendi içinde
//     tek kuyruğa dizer, aynı anda verilen istekler hız kazandırmaz (22.12.2026'da dispatch_apply ile verilenler kilitlendi).
// Çıktı Worker'ın yanıt biçimidir: {text, boyut, kutu_surum: 1, kutu, guven} + {gecis, plan, sure, ilk}; Vision hata verdiyse ayrıca {hata: true};
//   kutu: [sözcük, x0,y0,x1,y1,x2,y2,x3,y3, blok, satır_sonu] (worker/src/index.js visionKutular ile aynı sıra: sol üstten saat yönünde, piksel).
//   js/besin.js ve js/foto.js bu biçimi okur. guven: satır güveni × harf sayısı toplamı / toplam harf (0–1); karar js/yerel_oku.js'te.
import CoreGraphics
import CoreText
import Foundation
import ImageIO
import Vision

enum YerelOkuma {
    static let varsayilanDiller = ["tr-TR", "en-US"]
    /// Yerel fotoğrafın (tarayıcı, galeri) çalışma boyu: uzun kenar bu pikseli geçmez. Seçildi: 22.12.2026 ölçümünde tek geçişte 1800–4032
    /// arası fark ölçüm gürültüsü içinde kaldı (kaçırılan 34–41 / 212); 2400, yarımlara 1800'den fazla ayrıntı bırakır.
    static let enUzun = 2400
    /// Okuma bütçesi (ms): hedef "fotoğraftan sonuca 1 sn altı" (okuma.md §4). Seçildi; iPhone'da doğrulanmadı.
    static let butceMs = 800.0
    /// Yarımların binme oranı (17.12.2026'dan beri 0,2)
    static let bindirme = 0.2

    static func simdi() -> Double { Double(DispatchTime.now().uptimeNanoseconds) / 1e6 }

    // MARK: görüntü

    /// base64 JPEG/PNG → dik duran görüntü (EXIF yönü uygulanır). Çözülemezse nil. Sayfanın gönderdiği (en çok 1800 px) fotoğrafın yolu.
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

    /// Dosya içeriği (JPEG, HEIC, PNG) → dik duran, uzun kenarı en çok `enUzun` olan görüntü. Bütün fotoğrafı belleğe açmadan küçültür
    /// (ImageIO; EXIF yönünün sekizi de uygulanır). Çözülemezse nil. Yerel seçicinin ve kırpmanın yolu.
    static func goruntu(veri: Data, enUzun: Int) -> CGImage? {
        guard let k = CGImageSourceCreateWithData(veri as CFData, nil) else { return nil }
        let s: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true,
                                  kCGImageSourceThumbnailMaxPixelSize: max(1, enUzun), kCGImageSourceShouldCacheImmediately: true]
        return CGImageSourceCreateThumbnailAtIndex(k, 0, s as CFDictionary)
    }

    /// Uzun kenarı `enUzun`u geçiyorsa küçültülmüş kopya; geçmiyorsa aynı görüntü (büyütme yok).
    static func sigdir(_ im: CGImage, enUzun: Int) -> CGImage {
        let L = max(im.width, im.height)
        guard L > enUzun, enUzun > 0 else { return im }
        let k = Double(enUzun) / Double(L), w = max(1, Int((Double(im.width) * k).rounded())), h = max(1, Int((Double(im.height) * k).rounded()))
        return ciz(w, h) { $0.draw(im, in: CGRect(x: 0, y: 0, width: w, height: h)) } ?? im
    }

    /// EXIF yönü (1–8) uygulanmış, uzun kenarı en çok `enUzun` olan kopya: tek çizimde döndürür ve küçültür (kameradan gelen kare için).
    static func dik(_ im: CGImage, yon: UInt32, enUzun: Int) -> CGImage {
        let yan = yon >= 5 && yon <= 8                       // 5–8: genişlik ve yükseklik yer değiştirir
        let W0 = Double(im.width), H0 = Double(im.height)
        let k = min(1, Double(max(1, enUzun)) / max(W0, H0))
        let sw = W0 * k, sh = H0 * k                         // küçültülmüş kaynak
        let w = max(1, Int((yan ? sh : sw).rounded())), h = max(1, Int((yan ? sw : sh).rounded()))
        if yon <= 1 || yon > 8 { return k < 1 ? (ciz(w, h) { $0.draw(im, in: CGRect(x: 0, y: 0, width: w, height: h)) } ?? im) : im }
        let W = CGFloat(w), H = CGFloat(h)
        return ciz(w, h) { c in
            // Hedef uzayı: köşe sol alt. Her yön için kaynak dikdörtgeni (0,0,sw,sh) hedefe taşıyan dönüşüm. EXIF yönü, kayıtlı dizinin
            // 0. satırının ve 0. sütununun sahnede nereye düştüğünü söyler (5: sol/üst, 7: sağ/alt). 22.12.2026'ya dek 5 ile 7 yer
            // değiştirmişti (aynalı ve yan kare baş aşağı çıkıyordu); test/yerel_okuma/main.swift sekiz yönü Apple'ın ImageIO'suyla karşılaştırır.
            switch yon {
            case 2: c.translateBy(x: W, y: 0); c.scaleBy(x: -1, y: 1)                                     // yatay ayna
            case 3: c.translateBy(x: W, y: H); c.rotate(by: .pi)                                          // 180
            case 4: c.translateBy(x: 0, y: H); c.scaleBy(x: 1, y: -1)                                     // dikey ayna
            case 5: c.concatenate(CGAffineTransform(a: 0, b: -1, c: -1, d: 0, tx: W, ty: H))               // köşegen ayna: (u, v) → (W - v, H - u)
            case 6: c.translateBy(x: 0, y: H); c.rotate(by: -.pi / 2)                                     // saat yönünde 90
            case 7: c.concatenate(CGAffineTransform(a: 0, b: 1, c: 1, d: 0, tx: 0, ty: 0))                 // ters köşegen ayna: (u, v) → (v, u)
            default: c.translateBy(x: W, y: 0); c.rotate(by: .pi / 2)                                     // 8: saat yönünün tersine 90
            }
            c.draw(im, in: CGRect(x: 0, y: 0, width: sw, height: sh))
        } ?? im
    }

    /// Oranlarla kırpma: [x0, y0, x1, y1], 0–1 arası, köşe sol üst (sayfanın kırpma çerçevesi). Geçersizse nil.
    static func kirp(_ im: CGImage, oran: [Double]) -> CGImage? {
        guard oran.count == 4, oran.allSatisfy({ $0.isFinite }) else { return nil }
        let x0 = min(max(oran[0], 0), 1), y0 = min(max(oran[1], 0), 1), x1 = min(max(oran[2], 0), 1), y1 = min(max(oran[3], 0), 1)
        guard x1 > x0, y1 > y0 else { return nil }   // ters çerçeve: CGRect eksi genişliği sessizce düzeltir, yanlış yer kırpılırdı
        let W = Double(im.width), H = Double(im.height)
        let r = CGRect(x: (x0 * W).rounded(), y: (y0 * H).rounded(), width: ((x1 - x0) * W).rounded(), height: ((y1 - y0) * H).rounded())
        guard r.width >= 8, r.height >= 8 else { return nil }
        return im.cropping(to: r)
    }

    /// Yakınlaştırma geçişlerinin dikdörtgenleri (piksel, köşe sol üst): uzun kenar boyunca `bindirme` oranında binen iki yarım.
    static func parcalar(_ w: Int, _ h: Int) -> [CGRect] {
        let W = Double(w), H = Double(h)
        guard w >= 16, h >= 16 else { return [] }
        if W >= H {
            let pw = (W / (2 - bindirme)).rounded()
            return [CGRect(x: 0, y: 0, width: pw, height: H), CGRect(x: W - pw, y: 0, width: pw, height: H)]
        }
        let ph = (H / (2 - bindirme)).rounded()
        return [CGRect(x: 0, y: 0, width: W, height: ph), CGRect(x: 0, y: H - ph, width: W, height: ph)]
    }

    // MARK: metin

    private static let dilKilit = NSLock()
    private static var dilOnbellek: [String: [String]] = [:]

    /// İstenen dillerden Apple'ın desteklediği olanlar; hiçbiri yoksa varsayılan (desteklenmeyen dil isteği hata verir).
    static func gecerliDiller(_ istenen: [String]) -> [String] {
        let anahtar = istenen.joined(separator: ",")
        dilKilit.lock(); let hazir = dilOnbellek[anahtar]; dilKilit.unlock()
        if let hazir { return hazir }
        let r = VNRecognizeTextRequest()
        r.recognitionLevel = .accurate
        let destek = Set((try? r.supportedRecognitionLanguages()) ?? [])
        var gorulen = Set<String>()
        let l = istenen.filter { destek.contains($0) && gorulen.insert($0).inserted }
        let sonuc = l.isEmpty ? varsayilanDiller : l
        if !destek.isEmpty { dilKilit.lock(); dilOnbellek[anahtar] = sonuc; dilKilit.unlock() }
        return sonuc
    }

    /// Fotoğrafı okur. `butceMs`: yakınlaştırma geçişleri için süre sınırı (ilk geçiş her zaman yapılır); `saat`: test için saat (ms).
    /// `yaziOnce`: yarımlar, ilk geçişte daha çok yazı bulunan yarım önce gelecek biçimde sıralanır (bütçe yalnız birine yeterse o okunur).
    static func metin(_ im: CGImage, diller: [String], butceMs: Double = YerelOkuma.butceMs, yaziOnce: Bool = true,
                      saat: () -> Double = YerelOkuma.simdi) -> [String: Any] {
        let t0 = saat()
        let dl = gecerliDiller(diller)
        let W = Double(im.width), H = Double(im.height)
        var plan = parcalar(im.width, im.height)
        guard let istek = oku(im, dl) else {
            // Vision hata verdi: boş metin (sayfa sunucu yoluna geçer); `hata` ile işaretlenir ki sonuç saklanmasın (YerelOkuEklentisi.kaynakOku)
            return ["text": "", "boyut": [Int(W), Int(H)], "kutu_surum": 1, "kutu": [[Any]](), "guven": 0.0, "hata": true,
                    "gecis": 1, "plan": 1 + plan.count, "sure": Int((saat() - t0).rounded()), "ilk": Int((saat() - t0).rounded())]
        }
        var satir: [String] = [], kutu: [[Any]] = []
        var yazi = [Int](repeating: 0, count: plan.count)   // her yarımın içine düşen satırların harf sayısı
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
            let orta = CGPoint(x: Double(b.midX) * W, y: (1 - Double(b.midY)) * H)
            for (n, r) in plan.enumerated() where r.contains(orta) { yazi[n] += s.count }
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
        let ilk = saat() - t0
        // Yakınlaştırma: komşu yarımlar %20 biner. Yarım kenarında kesilen satır kırıntısı da eklenir ("…buğday unu" → "…buğa"): kırıntıyı
        // ayıklayan süzgeç 17.12.2026'da 100 gerçek etikette kaçırılan bulguyu 19'dan 23'e çıkardı (karma yolda 17 → 21), kaldırıldı.
        // Bedeli: kırıntı fazla ya da "içerebilir" bağlamı kopmuş uyarı üretebilir (fazla uyarı, kaçırmaktan iyidir; okuma.md §5).
        var gorulen = Set(satir.map(sade)), ek: [String] = []
        var gecis = 1
        if yaziOnce, plan.count == 2, yazi[1] > yazi[0] { plan.swapAt(0, 1) }
        for r in plan {
            let gecen = saat() - t0
            if gecen + gecen / Double(gecis) > butceMs { break }
            gecis += 1
            guard let p = im.cropping(to: r), let y = oku(p, dl) else { continue }
            for s in (y.results ?? []).compactMap({ $0.topCandidates(1).first?.string }) where gorulen.insert(sade(s)).inserted {
                ek.append(s)
            }
        }
        return ["text": (satir + ek).joined(separator: "\n"), "boyut": [Int(W), Int(H)], "kutu_surum": 1, "kutu": kutu,
                "guven": harf == 0 ? 0.0 : agirlik / Double(harf),
                "gecis": gecis, "plan": 1 + plan.count, "sure": Int((saat() - t0).rounded()), "ilk": Int(ilk.rounded())]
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

    // MARK: ısınma ve sağlık

    /// Sınama etiketi: bilinen metinli, altı satırlık sık paragraf (gerçek içerik listesi düzeni). Hem ısınma hem sağlık denetimi bunu okur.
    static let sinamaSatirlar = [
        "TR Bitter Cikolata. Icindekiler: Kakao kitlesi, seker, kakao yagi, yagi azaltilmis kakao tozu, peynir alti",
        "suyu tozu, sade yag (sut), emulgatorler (soya lesitini, poligliserol polirisinoleat), aroma verici. Kakao",
        "kuru maddesi en az %60. Eser miktarda gluten, yumurta, yer fistigi ve sert kabuklu meyveler",
        "icerebilir. EN Dark Chocolate. Ingredients: Cocoa mass, sugar, cocoa butter, fat reduced cocoa",
        "powder, whey powder, butter oil (milk), emulsifiers (soy lecithin, polyglycerol polyricinoleate),",
        "flavouring. Cocoa solids: 60% minimum. May contain traces of gluten, egg, peanuts and nuts.",
    ]
    /// Her satırdan, yalnız o satırda geçen iki sözcük (sade() biçiminde aranır). Dil düzeltmesinin değiştirmeyeceği, yazımı zaten doğru
    /// sözcükler seçildi ("cikolata" gibi düzeltilebilecek olanlar değil). Bir satır, iki sözcüğünden en az biri okunduysa "bulundu" sayılır:
    /// tek harf yanlışı sağlam telefonu bozuk göstermez, düşen satır ise yakalanır.
    static let sinamaBeklenen = [["bitter", "peynir"], ["lesitini", "polirisinoleat"], ["miktarda", "yumurta"],
                                 ["ingredients", "reduced"], ["whey", "polyglycerol"], ["traces", "peanuts"]]

    static func sinamaGoruntu() -> CGImage? {
        let w = 1800, h = 380, boy: CGFloat = 30, aralik: CGFloat = 58
        let font = CTFontCreateWithName("Helvetica" as CFString, boy, nil)
        let siyah = CGColor(red: 0.08, green: 0.08, blue: 0.08, alpha: 1)
        return ciz(w, h) { c in
            c.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
            c.fill(CGRect(x: 0, y: 0, width: w, height: h))
            c.textMatrix = .identity
            for (i, s) in sinamaSatirlar.enumerated() {
                let a = NSAttributedString(string: s, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): font,
                                                                   NSAttributedString.Key(kCTForegroundColorAttributeName as String): siyah])
                let satir = CTLineCreateWithAttributedString(a)
                c.textPosition = CGPoint(x: 28, y: CGFloat(h) - 48 - CGFloat(i) * aralik)
                CTLineDraw(satir, c)
            }
        }
    }

    /// İlk Vision çağrısı modeli yükler (17.12.2026'da Mac'te ilk okuma 33 sn, sonrakiler 20–100 ms; iPhone'da ölçülmedi): kullanıcının
    /// ilk fotoğrafı beklemesin diye açılışta bir kez, YAZILI bir görüntü okunur (boş görüntü tanıma modelini yüklemiyordu: ısınmadan
    /// sonra ilk okuma yine 1,65 sn sürdü, 21.12.2026).
    /// Aynı okuma sağlık denetimidir: 22.12.2026'da Mac'te, modelin o süreç için derlenmiş kopyası bozuk çıktığında Vision sık paragrafta
    /// satırları sessizce atladı (gerçek etikette 6 satırdan 2'sini, bu sınama etiketinde 6 satırdan 4'ünü okudu; güven yine 1,0;
    /// okuma.md §5). Sınama etiketinin bir satırı bile eksikse `saglam` yanlış döner; sayfa o oturumda cihaz okumasını kullanmaz
    /// (js/yerel_oku.js), eklenti de modelin derlenmiş kopyasını siler ki sonraki açılışta yeniden derlensin (YerelOkuEklentisi.swift).
    @discardableResult
    static func isit(diller: [String] = varsayilanDiller) -> [String: Any] {
        let t0 = simdi()
        guard let im = sinamaGoruntu() else { return ["saglam": true, "bulunan": 0, "beklenen": 0, "ms": 0] }   // çizilemedi: hüküm yok
        let r = oku(im, gecerliDiller(diller))
        _ = barkod(im)
        let bulunan = sinamaBulunan((r?.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: " "))
        return ["saglam": r != nil && bulunan == sinamaBeklenen.count, "bulunan": bulunan, "beklenen": sinamaBeklenen.count,
                "ms": Int((simdi() - t0).rounded())]
    }

    /// Okunan metinde sınama etiketinin kaç satırı bulundu (satır başına iki sözcükten biri yeter; büyük/küçük harf ve boşluk önemsiz)
    static func sinamaBulunan(_ okunan: String) -> Int {
        let o = sade(okunan)
        return sinamaBeklenen.filter { satir in satir.contains { o.contains($0) } }.count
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
