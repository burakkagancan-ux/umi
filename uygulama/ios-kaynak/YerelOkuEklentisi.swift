// Capacitor köprüsü: JavaScript'te window.Capacitor.Plugins.YerelOku (js/yerel_oku.js ve js/arayuz_sayfa.js kullanır).
//   durum()                            → {tarayici, secici, surum}
//   tara({diller, yazi, barkod})       → {yol, kaynak, boyut, sure} | {barkod} | {iptal: true}      hata kodu: KAMERA_IZIN, TARAYICI_HATA, GECICI
//   sec({diller, yazi})                → {yol, kaynak, boyut, sure} | {iptal: true}                 hata kodu: SECICI_HATA, GECICI
//   metinOku({kaynak, diller, kirp?})  → {text, boyut, kutu_surum: 1, kutu, guven, gecis, plan, sure, ilk}   hata kodu: KAYNAK_YOK, MESGUL
//   metinOku({image: base64, diller})  → aynı biçim (sayfanın dosya girdisinden gelen fotoğraf)
//   barkodOku({image | kaynak})        → {kodlar: [{deger, tur}]}
//   isit({diller})                     → {saglam, bulunan, beklenen, ms}
//   ayarlar()                          → uygulamanın Ayarlar sayfasını açar (kamera izni)
// GECICI: bu seferlik hata (ekran meşgul, tek bozuk fotoğraf, inmeyen iCloud fotoğrafı): sayfa yolu kapatmaz, yeniden denenebilir.
// *_HATA: yol bu cihazda çalışmıyor; sayfa oturum boyunca dosya girdisine döner.
// Fotoğraf telefondan çıkmaz (ağ yok). Akış (belgeler/mimari/okuma.md §4):
//   - tara/sec fotoğrafı alır almaz okumayı BAŞLATIR (sayfa önizlemeyi çizerken Vision çalışır) ve sayfaya bir "kaynak" belirteci döner;
//     sayfanın metinOku({kaynak}) çağrısı o okumanın sonucunu alır. Fotoğraf base64 olarak sayfaya gidip geri gelmez.
//   - Bütün Vision işleri tek sırada (kuyruk): Vision metin tanımayı zaten sıraya dizer; ayrıca bir iş takılırsa (22.12.2026'da Mac'te
//     üç kez görüldü, okuma.md §5) sonraki çağrılar beklemez, MESGUL döner ve sayfa sunucu yoluna geçer.
//   - Fotoğrafın hazırlığı (yön, küçültme, önizleme dosyası) ve tara/sec'in yanıtı ayrı sırada (dosyaKuyruk): Vision sırası doluyken
//     (açılıştaki ısınma, takılmış iş) kamera ekranı ve galeri perdesi yine kapanır (bozma turu 22.12.2026).
import AVFoundation
import Capacitor
import Foundation
import ImageIO
import PhotosUI
import UIKit
import UniformTypeIdentifiers
import VisionKit

@objc(YerelOkuEklentisi)
public class YerelOkuEklentisi: CAPPlugin, CAPBridgedPlugin, PHPickerViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
    public let identifier = "YerelOkuEklentisi"
    public let jsName = "YerelOku"
    public let pluginMethods: [CAPPluginMethod] = {
        var l: [CAPPluginMethod] = [
            CAPPluginMethod(name: "durum", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "tara", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "sec", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "metinOku", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "barkodOku", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "isit", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "ayarlar", returnType: CAPPluginReturnPromise),
        ]
        #if DEBUG
        l.append(CAPPluginMethod(name: "denemeKaynak", returnType: CAPPluginReturnPromise))   // simülatör öz-sınaması; mağaza derlemesinde yok
        #endif
        return l
    }()

    /// Elde tutulan son fotoğraf (kamera ya da galeri). Yalnız `kuyruk` içinde okunur ve yazılır.
    private final class Kaynak {
        let ad: String
        let calisma: CGImage                    // uzun kenarı en çok YerelOkuma.enUzun: okunan görüntü, önizleme ve kutular bu ölçüde
        var veri: Data?                         // galeriden gelen özgün dosya: kırpma tam çözünürlükten yapılır
        var kare: (CGImage, UInt32)?            // kameradan gelen tam kare ve EXIF yönü; bellek uyarısında bırakılır
        var sonuc: [String: [String: Any]] = [:]   // tanıma dillerine göre okuma sonucu
        init(ad: String, calisma: CGImage, veri: Data?, kare: (CGImage, UInt32)?) { self.ad = ad; self.calisma = calisma; self.veri = veri; self.kare = kare }

        /// Kırpma için en ayrıntılı görüntü (uzun kenar en çok 4032)
        func tam() -> CGImage {
            if let (im, yon) = kare { return YerelOkuma.dik(im, yon: yon, enUzun: 4032) }
            if let veri, let im = YerelOkuma.goruntu(veri: veri, enUzun: 4032) { return im }
            return calisma
        }
    }

    private let kuyruk = DispatchQueue(label: "umi.yerel-oku", qos: .userInitiated)          // Vision: tek sıra
    private let dosyaKuyruk = DispatchQueue(label: "umi.yerel-oku.dosya", qos: .userInitiated)   // fotoğrafın hazırlığı ve önizleme dosyası: okumayla aynı anda
    private var kaynak: Kaynak?              // yalnız kuyruk içinde
    private var isinma: [String: Any]?       // yalnız kuyruk içinde: ısınma ve sağlık denetimi oturumda bir kez
    private let kilit = NSLock()
    private var isBasi: Double?              // süren Vision işinin başladığı an (ms); kilit ile
    private var sayac = 0                    // kilit ile
    private var secCagri: CAPPluginCall?     // yalnız ana iş parçacığında
    private var secDiller: [String] = []
    private var secVazgec = "Cancel"         // perdedeki düğmenin yazısı: sayfa kendi dilinde gönderir (i18n ortak.vazgec)
    private var perde: UIView?
    private var yuklemeBirak: (() -> Void)?  // süren galeri yüklemesini "Vazgeç" ile bırakır; yalnız ana iş parçacığında
    /// Bir Vision işi bu kadar süredir bitmediyse takılmış sayılır (ms): yeni okuma beklemeden MESGUL döner.
    private static let takilma = 6000.0
    /// Galeriden seçilen fotoğrafın inmesi için süre sınırı (sn; iCloud'daki fotoğraf, ağ yavaş ya da yok). Seçildi; cihazda doğrulanmadı.
    private static let yuklemeSure = 30.0

    /// Galeri yüklemesinin durumu: yanıt tek kez verilir; süre sınırı ve "Vazgeç" yalnız indirme sürerken geçerlidir.
    private final class Yukleme {
        private let k = NSLock()
        private var asama = 0   // 0: iniyor, 1: indi (hazırlanıyor), 2: yanıt verildi
        /// İndirme bitti, hazırlığa geçilir. Yanıt çoktan verildiyse (süre doldu, vazgeçildi) yanlış.
        func indi() -> Bool { k.lock(); defer { k.unlock() }; if asama != 0 { return false }; asama = 1; return true }
        /// İndirme sürerken bırakma (süre sınırı, vazgeç). İndirme bittiyse yanlış: hazırlık kısa sürer, yanıt ondan gelir.
        func birak() -> Bool { k.lock(); defer { k.unlock() }; if asama != 0 { return false }; asama = 2; return true }
        /// Hazırlık bitti, yanıt verilir.
        func bitti() -> Bool { k.lock(); defer { k.unlock() }; if asama != 1 { return false }; asama = 2; return true }
    }

    override public func load() {
        // Önceki oturumdan kalan önizleme dosyaları
        dosyaKuyruk.async { try? FileManager.default.removeItem(at: YerelOkuEklentisi.onizlemeKlasor) }
        // Bellek daralınca ya da uygulama arka plana geçince tam kare bırakılır (kırpma çalışma görüntüsünden sürer); bellek uyarısında
        // galeriden gelen özgün dosya da bırakılır
        for ad in [UIApplication.didReceiveMemoryWarningNotification, UIApplication.didEnterBackgroundNotification] {
            NotificationCenter.default.addObserver(forName: ad, object: nil, queue: nil) { [weak self] _ in
                self?.kuyruk.async {
                    self?.kaynak?.kare = nil
                    if ad == UIApplication.didReceiveMemoryWarningNotification { self?.kaynak?.veri = nil }
                }
            }
        }
    }

    // MARK: durum, ısınma, ayarlar

    @objc func durum(_ call: CAPPluginCall) {
        Task { @MainActor in
            var tarayici = false
            if #available(iOS 16.0, *) { tarayici = DataScannerViewController.isSupported }   // kamerasız ya da eski işlemcili cihazda yanlış
            call.resolve(["tarayici": tarayici, "secici": true, "surum": 2])
        }
    }

    /// Modeli yükler ve okumanın sağlam olduğunu sınar (YerelOkuma.isit). Sayfa açılışta bir kez çağırır; ikinci çağrı aynı yanıtı alır.
    @objc func isit(_ call: CAPPluginCall) {
        let diller = dilleriAl(call)
        kuyruk.async {
            if let r = self.isinma { call.resolve(r); return }
            var r = self.calis { YerelOkuma.isit(diller: diller) }
            if (r["saglam"] as? Bool) == false { r["onarim"] = self.modelOnbellegiSil() }
            self.isinma = r
            call.resolve(r)
        }
    }

    @objc func ayarlar(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard let u = URL(string: UIApplication.openSettingsURLString) else { call.reject("ayarlar açılamadı", "AYAR_HATA"); return }
            UIApplication.shared.open(u, options: [:]) { ok in
                if ok { call.resolve() } else { call.reject("ayarlar açılamadı", "AYAR_HATA") }
            }
        }
    }

    // MARK: okuma

    @objc func metinOku(_ call: CAPPluginCall) {
        let diller = dilleriAl(call)
        if takildi { call.reject("okuma meşgul", "MESGUL"); return }
        if let ad = call.getString("kaynak") {
            let kirp = call.getArray("kirp")?.compactMap { ($0 as? NSNumber)?.doubleValue }
            kuyruk.async {
                guard let k = self.kaynak, k.ad == ad else { call.reject("fotoğraf artık elde değil", "KAYNAK_YOK"); return }
                if let kirp {
                    // Kırpma: tam çözünürlükten kesilir (çalışma görüntüsünden değil), sonra çalışma boyuna indirilir.
                    // Tam boy görüntünün açılması da bütçeden düşülür: toplam süre bütçeyi aşmasın.
                    let t0 = YerelOkuma.simdi()
                    guard let parca = YerelOkuma.kirp(k.tam(), oran: kirp) else { call.reject("kırpma geçersiz", "KIRP_HATA"); return }
                    let im = YerelOkuma.sigdir(parca, enUzun: YerelOkuma.enUzun)
                    let butce = max(250, YerelOkuma.butceMs - (YerelOkuma.simdi() - t0))
                    call.resolve(self.calis { YerelOkuma.metin(im, diller: diller, butceMs: butce) })
                    return
                }
                call.resolve(self.kaynakOku(k, diller, butce: YerelOkuma.butceMs))
            }
            return
        }
        guard let b64 = call.getString("image") else { call.reject("görüntü yok", "GORUNTU_HATA"); return }
        kuyruk.async {
            guard let im = YerelOkuma.goruntu(base64: b64) else { call.reject("görüntü çözülemedi", "GORUNTU_HATA"); return }
            call.resolve(self.calis { YerelOkuma.metin(im, diller: diller) })
        }
    }

    @objc func barkodOku(_ call: CAPPluginCall) {
        if takildi { call.reject("okuma meşgul", "MESGUL"); return }
        if let ad = call.getString("kaynak") {
            kuyruk.async {
                guard let k = self.kaynak, k.ad == ad else { call.reject("fotoğraf artık elde değil", "KAYNAK_YOK"); return }
                call.resolve(["kodlar": self.calis { YerelOkuma.barkod(k.calisma) }])
            }
            return
        }
        guard let b64 = call.getString("image") else { call.reject("görüntü yok", "GORUNTU_HATA"); return }
        kuyruk.async {
            guard let im = YerelOkuma.goruntu(base64: b64) else { call.reject("görüntü çözülemedi", "GORUNTU_HATA"); return }
            call.resolve(["kodlar": self.calis { YerelOkuma.barkod(im) }])
        }
    }

    /// Kaynağın bu dillerdeki okuması: daha önce okunduysa (tara/sec'in başlattığı okuma) o sonuç, yoksa şimdi okunur. Yalnız kuyruk içinde.
    private func kaynakOku(_ k: Kaynak, _ diller: [String], butce: Double) -> [String: Any] {
        let anahtar = diller.joined(separator: ",")
        if let r = k.sonuc[anahtar] { return r }
        let r = calis { YerelOkuma.metin(k.calisma, diller: diller, butceMs: butce) }
        if r["hata"] == nil { k.sonuc[anahtar] = r }   // Vision hata verdiyse saklanmaz: aynı fotoğrafta "Yeniden dene" yeniden okur
        return r
    }

    /// Yeni fotoğraf: belirteç üretir, okumayı Vision sırasına koyar, önizlemeyi yazar ve sayfaya dönecek yanıtı verir (önizleme
    /// yazılamadıysa nil). Yalnız `dosyaKuyruk` içinde çağrılır: Vision sırası doluyken de (açılıştaki ısınma, takılmış bir iş) çağrı
    /// döner; sayfa o durumda metinOku'dan MESGUL alır ya da kendi süre sınırıyla sunucu yoluna geçer. (22.12.2026 bozma turu: hazırlık
    /// Vision sırasındayken, ısınma sürerken çekilen fotoğrafta kamera ekranı donmuş karede kalıyor, Kapat çalışmıyordu.)
    /// `basla`: fotoğrafın istendiği an (deklanşör ya da seçim; ms): sayfaya dönen `sure` ve okuma bütçesi buradan sayılır.
    private func yeniKaynak(calisma: CGImage, veri: Data?, kare: (CGImage, UInt32)?, diller: [String], basla: Double) -> [String: Any]? {
        kilit.lock(); sayac += 1; let ad = "k\(sayac)-\(UUID().uuidString.prefix(8))"; kilit.unlock()
        // Sıra takılıysa okuma sıraya konmaz: fotoğraflar (kare başına onlarca MB) hiç koşmayacak işlerde birikmesin. Sayfa metinOku'dan
        // MESGUL ya da KAYNAK_YOK alır ve önizleme dosyasıyla sunucu yoluna geçer.
        if !takildi {
            let k = Kaynak(ad: ad, calisma: calisma, veri: veri, kare: kare)
            kuyruk.async {
                self.kaynak = k
                // Okuma bütçesi fotoğrafın istendiği andan sayılır: çekim, küçültme ve sırada bekleme uzun sürdüyse yakınlaştırma
                // geçişlerine daha az süre kalır
                let butce = max(250, min(YerelOkuma.butceMs, 900 - (YerelOkuma.simdi() - basla)))
                _ = self.kaynakOku(k, diller, butce: butce)
            }
        }
        guard let yol = YerelOkuEklentisi.onizlemeYaz(calisma, ad: ad) else { return nil }
        return ["yol": yol, "kaynak": ad, "boyut": [calisma.width, calisma.height], "sure": Int((YerelOkuma.simdi() - basla).rounded())]
    }

    #if DEBUG
    /// Simülatör öz-sınaması (uygulama/test/simulator_test.sh): simülatörde kamera yoktur, sistem seçicisi de betikle sürülemez. Verilen
    /// görüntü galeriden seçilmiş gibi aynı yoldan geçer (hazırlık → yeniKaynak → önizleme dosyası → sayfaya yanıt); sayfa onu
    /// yerelFotoGeldi ile karşılar. Yalnız Debug derlemede (test/kabuk.js denetler).
    @objc func denemeKaynak(_ call: CAPPluginCall) {
        let diller = dilleriAl(call)
        guard let b64 = call.getString("image"), let veri = Data(base64Encoded: b64, options: .ignoreUnknownCharacters) else {
            call.reject("görüntü yok", "GORUNTU_HATA"); return
        }
        let basla = YerelOkuma.simdi()
        dosyaKuyruk.async {
            guard let calisma = YerelOkuma.goruntu(veri: veri, enUzun: YerelOkuma.enUzun),
                  let r = self.yeniKaynak(calisma: calisma, veri: veri, kare: nil, diller: diller, basla: basla) else {
                call.reject("fotoğraf açılamadı", "GECICI"); return
            }
            call.resolve(r)
        }
    }
    #endif

    // MARK: kamera tarayıcısı

    @objc func tara(_ call: CAPPluginCall) {
        let diller = dilleriAl(call)
        let yazi = TarayiciYazi(call.getObject("yazi"))
        let barkod = call.getBool("barkod") ?? true
        Task { @MainActor in
            guard #available(iOS 16.0, *), DataScannerViewController.isSupported else { call.reject("tarayıcı yok", "TARAYICI_HATA"); return }
            guard await YerelOkuEklentisi.kameraIzni() else { call.reject("kamera izni yok", "KAMERA_IZIN"); return }
            guard let ev = self.bridge?.viewController, ev.presentedViewController == nil else { call.reject("ekran meşgul", "GECICI"); return }
            let t = UmiTarayici(yazi: yazi, barkodGoster: barkod)
            t.modalPresentationStyle = .fullScreen
            t.modalTransitionStyle = .crossDissolve
            t.olay = { [weak self, weak t] o in
                guard let self, let ekran = t else { return }
                switch o {
                case .iptal: ekran.dismiss(animated: true); call.resolve(["iptal": true])
                case .barkod(let kod): ekran.dismiss(animated: true); call.resolve(["barkod": kod])
                case .izin: ekran.dismiss(animated: true); call.reject("kamera izni yok", "KAMERA_IZIN")
                case .hata(let m): ekran.dismiss(animated: true); call.reject(m, "TARAYICI_HATA")
                case .foto(let foto, let basildi):
                    guard let cg = foto.cgImage else { ekran.dismiss(animated: true); call.reject("kare alınamadı", "GECICI"); return }
                    let yon = YerelOkuEklentisi.exifYon(foto.imageOrientation)
                    // Hazırlık dosya sırasında: Vision sırası doluyken de ekran kapanır ve çağrı döner (yeniKaynak)
                    self.dosyaKuyruk.async {
                        let calisma = YerelOkuma.dik(cg, yon: yon, enUzun: YerelOkuma.enUzun)
                        let r = self.yeniKaynak(calisma: calisma, veri: nil, kare: (cg, yon), diller: diller, basla: basildi)
                        if let r { call.resolve(r) } else { call.reject("önizleme yazılamadı", "TARAYICI_HATA") }
                        DispatchQueue.main.async { ekran.dismiss(animated: true) }
                    }
                }
            }
            ev.present(t, animated: true)
        }
    }

    @MainActor private static func kameraIzni() async -> Bool {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: return true
        case .notDetermined: return await AVCaptureDevice.requestAccess(for: .video)
        default: return false
        }
    }

    /// UIImage yönü → EXIF yönü (1–8)
    static func exifYon(_ y: UIImage.Orientation) -> UInt32 {
        switch y {
        case .up: return 1
        case .upMirrored: return 2
        case .down: return 3
        case .downMirrored: return 4
        case .leftMirrored: return 5
        case .right: return 6
        case .rightMirrored: return 7
        case .left: return 8
        @unknown default: return 1
        }
    }

    // MARK: galeri seçici

    /// Sistem fotoğraf seçicisi (PHPicker): ayrı süreçte çalışır, fotoğraf arşivi izni istemez; uygulama yalnız seçilen fotoğrafı görür.
    @objc func sec(_ call: CAPPluginCall) {
        let diller = dilleriAl(call)
        Task { @MainActor in
            guard self.secCagri == nil, self.yuklemeBirak == nil, let ev = self.bridge?.viewController, ev.presentedViewController == nil else {
                call.reject("ekran meşgul", "GECICI"); return
            }
            if let v = call.getObject("yazi")?["vazgec"] as? String, !v.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { self.secVazgec = v }
            var ayar = PHPickerConfiguration()
            ayar.filter = .images
            ayar.selectionLimit = 1
            ayar.preferredAssetRepresentationMode = .current   // dönüştürme yok: özgün dosya (HEIC/JPEG) olduğu gibi gelir
            let s = PHPickerViewController(configuration: ayar)
            s.delegate = self
            self.secCagri = call
            self.secDiller = diller
            s.presentationController?.delegate = self
            ev.present(s, animated: true)
        }
    }

    public func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let call = secCagri else { return }
        secCagri = nil
        guard let saglayici = results.first?.itemProvider else { call.resolve(["iptal": true]); return }
        let diller = secDiller, basla = YerelOkuma.simdi()
        let durum = Yukleme()
        bekleniyor(true)   // iCloud'daki fotoğraf inerken ekran boş kalmasın; perdede "Vazgeç" var
        let ilerleme = saglayici.loadDataRepresentation(forTypeIdentifier: UTType.image.identifier) { [weak self] veri, _ in
            guard let self, durum.indi() else { return }   // süre doldu ya da vazgeçildi: yanıt verildi
            // Hazırlık dosya sırasında: Vision sırası doluyken de perde kalkar ve çağrı döner (yeniKaynak)
            self.dosyaKuyruk.async {
                var yanit: [String: Any]?, ileti = "fotoğraf yüklenemedi", kod = "GECICI"   // tek fotoğrafın hatası yolu kapatmaz
                if let veri {
                    if let calisma = YerelOkuma.goruntu(veri: veri, enUzun: YerelOkuma.enUzun) {
                        // Bütçe yüklemeden sonra başlar: iCloud'dan inme süresi okuma süresi değildir
                        yanit = self.yeniKaynak(calisma: calisma, veri: veri, kare: nil, diller: diller, basla: YerelOkuma.simdi())
                        if yanit == nil { ileti = "önizleme yazılamadı"; kod = "SECICI_HATA" }
                    } else { ileti = "fotoğraf açılamadı" }
                }
                guard durum.bitti() else { return }
                DispatchQueue.main.async { self.yuklemeBirak = nil; self.bekleniyor(false) }
                if var r = yanit {
                    r["sure"] = Int((YerelOkuma.simdi() - basla).rounded())
                    call.resolve(r)
                } else { call.reject(ileti, kod) }
            }
        }
        // İndirme sürerken bırakma: perdedeki "Vazgeç" ya da süre sınırı (eskiden ağ yokken perde uygulamayı süresiz kilitliyordu)
        let birak: (Bool) -> Void = { [weak self] vazgecildi in
            guard durum.birak() else { return }
            ilerleme.cancel()
            self?.yuklemeBirak = nil
            self?.bekleniyor(false)
            if vazgecildi { call.resolve(["iptal": true]) } else { call.reject("fotoğraf yüklenemedi", "GECICI") }
        }
        yuklemeBirak = { birak(true) }
        DispatchQueue.main.asyncAfter(deadline: .now() + YerelOkuEklentisi.yuklemeSure) { birak(false) }
    }

    /// Seçici aşağı çekilerek kapatılırsa (didFinishPicking gelmeyebilir) çağrı "iptal" ile kapanır.
    public func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        guard let call = secCagri else { return }
        secCagri = nil
        call.resolve(["iptal": true])
    }

    /// Fotoğraf yüklenirken web görünümünün üstünde dönen gösterge ve "Vazgeç" düğmesi; çeyrek saniyeden kısa süren yüklemede hiç
    /// görünmez. Yalnız ana iş parçacığından çağrılır.
    private func bekleniyor(_ ac: Bool) {
        if !ac { perde?.removeFromSuperview(); perde = nil; return }
        guard perde == nil, let v = bridge?.viewController?.view else { return }
        let p = UIView(frame: v.bounds)
        p.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        p.backgroundColor = UIColor.black.withAlphaComponent(0.45)
        p.alpha = 0
        p.accessibilityViewIsModal = true   // ekran okuyucu perdenin arkasındaki sayfaya geçmesin
        let d = UIActivityIndicatorView(style: .large)
        d.color = .white
        d.startAnimating()
        var b = UIButton.Configuration.filled()
        b.title = secVazgec
        b.baseBackgroundColor = UIColor.black.withAlphaComponent(0.7)
        b.baseForegroundColor = .white
        b.cornerStyle = .capsule
        b.contentInsets = NSDirectionalEdgeInsets(top: 12, leading: 22, bottom: 12, trailing: 22)
        let dugme = UIButton(configuration: b, primaryAction: UIAction { [weak self] _ in self?.yuklemeBirak?() })
        dugme.titleLabel?.adjustsFontForContentSizeCategory = true
        let yigin = UIStackView(arrangedSubviews: [d, dugme])
        yigin.axis = .vertical
        yigin.alignment = .center
        yigin.spacing = 20
        yigin.translatesAutoresizingMaskIntoConstraints = false
        p.addSubview(yigin)
        NSLayoutConstraint.activate([
            yigin.centerXAnchor.constraint(equalTo: p.centerXAnchor), yigin.centerYAnchor.constraint(equalTo: p.centerYAnchor),
            yigin.leadingAnchor.constraint(greaterThanOrEqualTo: p.safeAreaLayoutGuide.leadingAnchor, constant: 16),
            yigin.trailingAnchor.constraint(lessThanOrEqualTo: p.safeAreaLayoutGuide.trailingAnchor, constant: -16),
            dugme.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
        ])
        v.addSubview(p)
        perde = p
        UIView.animate(withDuration: 0.2, delay: 0.25, options: [.allowUserInteraction]) { p.alpha = 1 }
    }

    // MARK: yardımcılar

    private func dilleriAl(_ call: CAPPluginCall) -> [String] {
        let l = (call.getArray("diller") ?? []).compactMap { $0 as? String }
        return l.isEmpty ? YerelOkuma.varsayilanDiller : l
    }

    /// Vision işini başlangıç zamanını kaydederek koşar (takılma denetimi). Yalnız kuyruk içinde çağrılır.
    private func calis<T>(_ f: () -> T) -> T {
        kilit.lock(); isBasi = YerelOkuma.simdi(); kilit.unlock()
        defer { kilit.lock(); isBasi = nil; kilit.unlock() }
        return f()
    }

    private var takildi: Bool {
        kilit.lock(); defer { kilit.unlock() }
        if let b = isBasi { return YerelOkuma.simdi() - b > YerelOkuEklentisi.takilma }
        return false
    }

    static let onizlemeKlasor = FileManager.default.temporaryDirectory.appendingPathComponent("umi-foto", isDirectory: true)

    /// Önizleme JPEG'i (sayfa Capacitor.convertFileSrc ile gösterir; zayıf okumada sunucuya giden görüntü de budur). Öncekiler silinir.
    static func onizlemeYaz(_ im: CGImage, ad: String) -> String? {
        let fm = FileManager.default
        try? fm.createDirectory(at: onizlemeKlasor, withIntermediateDirectories: true)
        for f in (try? fm.contentsOfDirectory(at: onizlemeKlasor, includingPropertiesForKeys: nil)) ?? [] { try? fm.removeItem(at: f) }
        let url = onizlemeKlasor.appendingPathComponent(ad + ".jpg")
        guard let h = CGImageDestinationCreateWithURL(url as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(h, im, [kCGImageDestinationLossyCompressionQuality: 0.8] as CFDictionary)
        return CGImageDestinationFinalize(h) ? url.path : nil
    }

    /// Sağlık denetimi düştüğünde modelin bu uygulama için derlenmiş kopyası silinir: sonraki açılışta yeniden derlenir (bozuk kopya
    /// kalıcıydı, yeniden derleme çoğu kez sağlam çıktı; okuma.md §5). Aynı iOS ve uygulama sürümünde en çok iki kez denenir: denetim
    /// bir cihazda yanlış alarm veriyorsa her açılışta yeniden derleme olmasın. Dönen: silinen klasör sayısı.
    private func modelOnbellegiSil() -> Int {
        let fm = FileManager.default, ayar = UserDefaults.standard
        let surum = UIDevice.current.systemVersion + "|" + ((Bundle.main.infoDictionary?["CFBundleVersion"] as? String) ?? "")
        let onceki = ayar.string(forKey: "umi.model_onarim") ?? ""
        let sayi = onceki.hasPrefix(surum + "#") ? (Int(onceki.dropFirst(surum.count + 1)) ?? 0) : 0
        guard sayi < 2, let c = fm.urls(for: .cachesDirectory, in: .userDomainMask).first else { return 0 }
        var aday = [c.appendingPathComponent("com.apple.e5rt.e5bundlecache")]
        if let b = Bundle.main.bundleIdentifier { aday.append(c.appendingPathComponent(b).appendingPathComponent("com.apple.e5rt.e5bundlecache")) }
        var n = 0
        for u in aday where fm.fileExists(atPath: u.path) { if (try? fm.removeItem(at: u)) != nil { n += 1 } }
        ayar.set(surum + "#\(sayi + 1)", forKey: "umi.model_onarim")
        return n
    }
}
