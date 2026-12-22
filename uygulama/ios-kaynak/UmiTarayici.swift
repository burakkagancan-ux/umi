// Uygulama içi tarayıcı (C-21, belgeler/mimari/okuma.md §4 ve §6): sistem kamerası sayfası yerine tek ekran.
//   - İçerik listesi: deklanşöre basılır; fotoğraf "Fotoğrafı Kullan" adımı olmadan köprüye verilir, telefonda okunur (YerelOkuEklentisi.tara).
//   - Barkod: görüş alanına girince altta "Ürünü aç" düğmesi çıkar; ekran kendiliğinden kapanmaz (içerik listesinin yanında basılı barkod,
//     listeyi çekmek isteyeni barkod yoluna sürüklemesin). Barkod görüş alanından çıkınca düğme kısa süre sonra kalkar.
// Kamera, odak, yön ve iki parmakla yakınlaştırma Apple'ın DataScannerViewController'ındadır (iOS 16+); burada yalnız üstündeki düğmeler
// ve akış var. Simülatörde kamera yoktur (isSupported yanlış): köprünün durum() yanıtı tarayici: false olur, sayfa dosya girdisini
// kullanır (js/arayuz_sayfa.js).
// Deklanşöre basılınca çekilen kare ekranda dondurulur; ekranı köprü kapatır (önizleme dosyası yazılır yazılmaz, okuma sürerken).
import AVFoundation
import UIKit
import Vision
import VisionKit

/// Ekrandaki yazılar: sayfa kendi dilinde gönderir (i18n `tara.*`); gelmeyen İngilizce kalır.
struct TarayiciYazi {
    var ipucu = "Take a photo of the ingredient list"
    var cek = "Take photo"
    var kapat = "Close"
    var okunuyor = "Reading…"
    var barkod = "Barcode found: open product"
    var hata = "The photo could not be taken. Try again."
    var isik = "Flashlight"

    init(_ s: [String: Any]?) {
        func al(_ k: String, _ v: inout String) { if let x = s?[k] as? String, !x.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { v = x } }
        al("ipucu", &ipucu); al("cek", &cek); al("kapat", &kapat); al("okunuyor", &okunuyor); al("barkod", &barkod); al("hata", &hata); al("isik", &isik)
    }
}

@available(iOS 16.0, *)
final class UmiTarayici: UIViewController, DataScannerViewControllerDelegate {
    enum Olay {
        case iptal
        case barkod(String)
        case foto(UIImage, basildi: Double)   // basildi: deklanşöre basılan an (YerelOkuma.simdi, ms); süre ölçümü buradan başlar
        case izin                             // kamera izni yok ya da kısıtlı
        case hata(String)
    }

    /// Tek olay bildirilir (iptal, barkod, fotoğraf ya da hata); ekranı kapatmak dinleyenin işidir.
    var olay: ((Olay) -> Void)?

    private let yazi: TarayiciYazi
    private let barkodGoster: Bool
    private let tarayici: DataScannerViewController
    private var bildirildi = false
    private var cekiliyor = false
    private var barkodKod: String?
    private var barkodSil: DispatchWorkItem?
    /// Barkod görüş alanından çıktıktan sonra düğmenin kalma süresi (sn): kamera oynarken yanıp sönmesin, parmak düğmeye yetişsin; ama
    /// barkodu görünmeyen başka ürüne dönülünce eski ürünü açmasın. Seçildi; cihazda doğrulanmadı.
    private static let barkodKalma = 3.0

    private let cekDugme = UIButton(type: .custom)
    private let kapatDugme = UIButton(type: .system)
    private let barkodDugme = UIButton(type: .system)
    private let isikDugme = UIButton(type: .system)
    private let ipucu = UmiTarayici.etiket()
    private let dondur = UIImageView()

    /// `barkodGoster` yanlışsa görülen barkod için düğme çıkmaz (barkodu bulunamayan ürünün içerik listesi çekilirken).
    init(yazi: TarayiciYazi, barkodGoster: Bool) {
        self.yazi = yazi
        self.barkodGoster = barkodGoster
        // Canlı tanıma yalnız barkod: içerik listesi çekilen karede, ölçülmüş okuma yoluyla (YerelOkuma.metin) okunur.
        tarayici = DataScannerViewController(recognizedDataTypes: [.barcode(symbologies: [.ean13, .ean8, .upce])],
                                             qualityLevel: .balanced, recognizesMultipleItems: false,
                                             isHighFrameRateTrackingEnabled: false, isPinchToZoomEnabled: true,
                                             isGuidanceEnabled: false, isHighlightingEnabled: true)
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("kullanılmaz") }

    override var prefersStatusBarHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .all }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        tarayici.delegate = self
        addChild(tarayici)
        tarayici.view.frame = view.bounds
        tarayici.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(tarayici.view)
        tarayici.didMove(toParent: self)
        duzenKur()
        NotificationCenter.default.addObserver(self, selector: #selector(etkinOldu), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    /// Arka plandan dönüldü: tarama durmuşsa yeniden başlar; fener arka planda söner, düğmesi de öyle görünür.
    @objc private func etkinOldu() {
        isikGoster(AVCaptureDevice.default(for: .video)?.torchMode == .on)
        guard viewIfLoaded?.window != nil, !bildirildi, !cekiliyor, !tarayici.isScanning else { return }
        try? tarayici.startScanning()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard !tarayici.isScanning, !cekiliyor else { return }
        do { try tarayici.startScanning() } catch {
            if case DataScannerViewController.ScanningUnavailable.cameraRestricted = error { bildir(.izin) }
            else { bildir(.hata("tarayıcı başlamadı: \(error.localizedDescription)")) }
        }
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        if tarayici.isScanning { tarayici.stopScanning() }
    }

    // MARK: düzen

    private static func etiket() -> UILabel {
        let l = UILabel()
        l.translatesAutoresizingMaskIntoConstraints = false
        l.textColor = .white
        l.textAlignment = .center
        l.numberOfLines = 0
        l.font = .preferredFont(forTextStyle: .subheadline)
        l.adjustsFontForContentSizeCategory = true
        return l
    }

    private func duzenKur() {
        let g = view.safeAreaLayoutGuide

        // Çekilen kare: düğmelerin altında, tarayıcının üstünde; çekime kadar gizli
        dondur.translatesAutoresizingMaskIntoConstraints = false
        dondur.contentMode = .scaleAspectFill
        dondur.clipsToBounds = true
        dondur.isHidden = true
        view.addSubview(dondur)

        // Üstte ipucu
        let ipucuKutu = UIView()
        ipucuKutu.translatesAutoresizingMaskIntoConstraints = false
        ipucuKutu.backgroundColor = UIColor.black.withAlphaComponent(0.55)
        ipucuKutu.layer.cornerRadius = 12
        ipucuKutu.isUserInteractionEnabled = false
        ipucu.text = yazi.ipucu
        ipucuKutu.addSubview(ipucu)
        view.addSubview(ipucuKutu)

        // Kapat
        kapatDugme.translatesAutoresizingMaskIntoConstraints = false
        kapatDugme.setImage(UIImage(systemName: "xmark", withConfiguration: UIImage.SymbolConfiguration(pointSize: 18, weight: .semibold)), for: .normal)
        kapatDugme.tintColor = .white
        kapatDugme.backgroundColor = UIColor.black.withAlphaComponent(0.55)
        kapatDugme.layer.cornerRadius = 22
        kapatDugme.accessibilityLabel = yazi.kapat
        kapatDugme.addTarget(self, action: #selector(kapatBasildi), for: .touchUpInside)
        view.addSubview(kapatDugme)

        // El feneri: yalnız feneri olan cihazda. Kamerayı tarayıcı yönetir; fener aynı aygıtın ayarından açılır.
        isikDugme.translatesAutoresizingMaskIntoConstraints = false
        isikDugme.tintColor = .white
        isikDugme.backgroundColor = UIColor.black.withAlphaComponent(0.55)
        isikDugme.layer.cornerRadius = 22
        isikDugme.accessibilityLabel = yazi.isik
        isikDugme.addTarget(self, action: #selector(isikBasildi), for: .touchUpInside)
        isikDugme.isHidden = AVCaptureDevice.default(for: .video)?.hasTorch != true
        isikGoster(false)
        view.addSubview(isikDugme)

        // Deklanşör: beyaz daire, dışında halka
        cekDugme.translatesAutoresizingMaskIntoConstraints = false
        cekDugme.backgroundColor = .white
        cekDugme.layer.cornerRadius = 34
        cekDugme.layer.borderColor = UIColor.black.withAlphaComponent(0.35).cgColor
        cekDugme.layer.borderWidth = 4
        cekDugme.accessibilityLabel = yazi.cek
        cekDugme.addTarget(self, action: #selector(cekBasildi), for: .touchUpInside)
        let halka = UIView()
        halka.translatesAutoresizingMaskIntoConstraints = false
        halka.isUserInteractionEnabled = false
        halka.layer.cornerRadius = 40
        halka.layer.borderColor = UIColor.white.cgColor
        halka.layer.borderWidth = 3
        view.addSubview(halka)
        view.addSubview(cekDugme)

        // Barkod görülünce çıkan düğme
        var b = UIButton.Configuration.filled()
        b.baseBackgroundColor = UIColor.black.withAlphaComponent(0.7)
        b.baseForegroundColor = .white
        b.cornerStyle = .capsule
        b.image = UIImage(systemName: "barcode.viewfinder")
        b.imagePadding = 8
        b.contentInsets = NSDirectionalEdgeInsets(top: 10, leading: 16, bottom: 10, trailing: 16)
        barkodDugme.configuration = b
        barkodDugme.translatesAutoresizingMaskIntoConstraints = false
        barkodDugme.titleLabel?.adjustsFontForContentSizeCategory = true
        barkodDugme.isHidden = true
        barkodDugme.addTarget(self, action: #selector(barkodBasildi), for: .touchUpInside)
        view.addSubview(barkodDugme)

        NSLayoutConstraint.activate([
            dondur.topAnchor.constraint(equalTo: view.topAnchor), dondur.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            dondur.leadingAnchor.constraint(equalTo: view.leadingAnchor), dondur.trailingAnchor.constraint(equalTo: view.trailingAnchor),

            kapatDugme.topAnchor.constraint(equalTo: g.topAnchor, constant: 12),
            kapatDugme.leadingAnchor.constraint(equalTo: g.leadingAnchor, constant: 12),
            kapatDugme.widthAnchor.constraint(equalToConstant: 44), kapatDugme.heightAnchor.constraint(equalToConstant: 44),
            isikDugme.topAnchor.constraint(equalTo: g.topAnchor, constant: 12),
            isikDugme.trailingAnchor.constraint(equalTo: g.trailingAnchor, constant: -12),
            isikDugme.widthAnchor.constraint(equalToConstant: 44), isikDugme.heightAnchor.constraint(equalToConstant: 44),

            ipucuKutu.topAnchor.constraint(equalTo: g.topAnchor, constant: 12),
            ipucuKutu.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            ipucuKutu.leadingAnchor.constraint(greaterThanOrEqualTo: kapatDugme.trailingAnchor, constant: 8),
            ipucuKutu.trailingAnchor.constraint(lessThanOrEqualTo: isikDugme.leadingAnchor, constant: -8),
            ipucu.topAnchor.constraint(equalTo: ipucuKutu.topAnchor, constant: 10), ipucu.bottomAnchor.constraint(equalTo: ipucuKutu.bottomAnchor, constant: -10),
            ipucu.leadingAnchor.constraint(equalTo: ipucuKutu.leadingAnchor, constant: 14), ipucu.trailingAnchor.constraint(equalTo: ipucuKutu.trailingAnchor, constant: -14),

            cekDugme.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            cekDugme.bottomAnchor.constraint(equalTo: g.bottomAnchor, constant: -28),
            cekDugme.widthAnchor.constraint(equalToConstant: 68), cekDugme.heightAnchor.constraint(equalToConstant: 68),
            halka.centerXAnchor.constraint(equalTo: cekDugme.centerXAnchor), halka.centerYAnchor.constraint(equalTo: cekDugme.centerYAnchor),
            halka.widthAnchor.constraint(equalToConstant: 80), halka.heightAnchor.constraint(equalToConstant: 80),

            barkodDugme.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            barkodDugme.bottomAnchor.constraint(equalTo: halka.topAnchor, constant: -16),
            barkodDugme.leadingAnchor.constraint(greaterThanOrEqualTo: g.leadingAnchor, constant: 16),
            barkodDugme.trailingAnchor.constraint(lessThanOrEqualTo: g.trailingAnchor, constant: -16),
        ])
    }

    // MARK: akış

    private func bildir(_ o: Olay) {
        guard !bildirildi else { return }
        bildirildi = true
        olay?(o)
    }

    @objc private func kapatBasildi() { bildir(.iptal) }

    private func isikGoster(_ acik: Bool) {
        isikDugme.setImage(UIImage(systemName: acik ? "flashlight.on.fill" : "flashlight.off.fill",
                                   withConfiguration: UIImage.SymbolConfiguration(pointSize: 18, weight: .semibold)), for: .normal)
        isikDugme.accessibilityValue = acik ? "1" : "0"
    }

    @objc private func isikBasildi() {
        guard let c = AVCaptureDevice.default(for: .video), c.hasTorch, c.isTorchAvailable else { isikDugme.isHidden = true; return }
        do {
            try c.lockForConfiguration()
            c.torchMode = c.torchMode == .on ? .off : .on
            c.unlockForConfiguration()
            isikGoster(c.torchMode == .on)
        } catch { isikDugme.isHidden = true }   // açılamıyorsa düğme kalkar; çekim etkilenmez
    }

    @objc private func barkodBasildi() {
        guard let kod = barkodKod, !cekiliyor else { return }
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        bildir(.barkod(kod))
    }

    @objc private func cekBasildi() {
        guard !bildirildi, !cekiliyor else { return }
        cekiliyor = true
        let basildi = YerelOkuma.simdi()
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        cekDugme.isEnabled = false
        barkodSil?.cancel(); barkodSil = nil
        barkodDugme.isHidden = true
        Task { @MainActor [weak self] in
            guard let self else { return }
            do {
                let foto = try await self.tarayici.capturePhoto()
                self.tarayici.stopScanning()   // okuma sürerken kamera ve canlı tanıma işlemciyi paylaşmasın
                self.dondur.image = foto
                self.dondur.isHidden = false
                UIAccessibility.post(notification: .announcement, argument: self.yazi.okunuyor)
                self.bildir(.foto(foto, basildi: basildi))
            } catch {
                // Çekilemedi: ekran açık kalır, yeniden denenebilir
                self.cekiliyor = false
                self.cekDugme.isEnabled = true
                self.ipucu.text = self.yazi.hata
                UIAccessibility.post(notification: .announcement, argument: self.yazi.hata)
            }
        }
    }

    // MARK: DataScannerViewControllerDelegate

    func dataScanner(_ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) { barkodBak(allItems) }
    func dataScanner(_ dataScanner: DataScannerViewController, didUpdate updatedItems: [RecognizedItem], allItems: [RecognizedItem]) { barkodBak(allItems) }
    func dataScanner(_ dataScanner: DataScannerViewController, didRemove removedItems: [RecognizedItem], allItems: [RecognizedItem]) { barkodBak(allItems) }

    func dataScanner(_ dataScanner: DataScannerViewController, becameUnavailableWithError error: DataScannerViewController.ScanningUnavailable) {
        if case .cameraRestricted = error { bildir(.izin) } else { bildir(.hata("kamera kullanılamıyor")) }
    }

    /// Görüş alanındaki ilk geçerli barkod (yalnız rakam, 8–14 hane; js/yerel_oku.js yerelBarkod ile aynı ölçüt) düğmede gösterilir.
    /// Geçerli barkod kalmadıysa düğme `barkodKalma` sonra kalkar: birinci ürünün barkodu görüldükten sonra barkodu görünmeyen ikinci
    /// ürüne dönülünce düğme birinci ürünü açıyordu (bozma turu 22.12.2026).
    private func barkodBak(_ ogeler: [RecognizedItem]) {
        guard barkodGoster, !cekiliyor, !bildirildi else { return }
        for o in ogeler {
            guard case .barcode(let b) = o, let kod = b.payloadStringValue, UmiTarayici.barkodGecerli(kod) else { continue }
            barkodSil?.cancel(); barkodSil = nil
            if kod != barkodKod {
                barkodKod = kod
                var c = barkodDugme.configuration
                c?.title = yazi.barkod
                c?.subtitle = kod
                barkodDugme.configuration = c
                barkodDugme.accessibilityLabel = yazi.barkod + " " + kod
                barkodDugme.isHidden = false
                UIAccessibility.post(notification: .layoutChanged, argument: barkodDugme)
            }
            return
        }
        guard barkodKod != nil, barkodSil == nil else { return }
        let sil = DispatchWorkItem { [weak self] in
            guard let self else { return }
            self.barkodSil = nil
            self.barkodKod = nil
            self.barkodDugme.isHidden = true
        }
        barkodSil = sil
        DispatchQueue.main.asyncAfter(deadline: .now() + UmiTarayici.barkodKalma, execute: sil)
    }

    static func barkodGecerli(_ s: String) -> Bool {
        (8...14).contains(s.count) && s.allSatisfy { $0.isASCII && $0.isNumber }
    }
}
