// Capacitor köprüsü: JavaScript'te window.Capacitor.Plugins.YerelOku (js/yerel_oku.js kullanır).
//   metinOku({image: base64, diller: ["tr-TR", …]}) → {text, boyut, kutu_surum: 1, kutu, guven}
//   barkodOku({image: base64}) → {kodlar: [{deger, tur}]}
// Okuma ana iş parçacığını tutmasın diye ayrı kuyrukta; fotoğraf telefondan çıkmaz (ağ yok).
import Capacitor
import Foundation

@objc(YerelOkuEklentisi)
public class YerelOkuEklentisi: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "YerelOkuEklentisi"
    public let jsName = "YerelOku"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "metinOku", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "barkodOku", returnType: CAPPluginReturnPromise),
    ]
    private let kuyruk = DispatchQueue(label: "umi.yerel-oku", qos: .userInitiated)

    override public func load() {
        // İlk okumadaki model yüklemesi açılıştan 3 sn sonra, arka planda (YerelOkuma.isit). Hemen başlatılınca simülatörde web görünümü
        // hiç yüklenmedi (beyaz ekran, 17.12.2026); önce sayfa açılsın. iPhone'da ölçülmedi.
        kuyruk.asyncAfter(deadline: .now() + 3) { YerelOkuma.isit() }
    }

    @objc func metinOku(_ call: CAPPluginCall) {
        guard let b64 = call.getString("image"), let im = YerelOkuma.goruntu(base64: b64) else {
            call.reject("görüntü çözülemedi")
            return
        }
        let diller = (call.getArray("diller") as? [String]) ?? YerelOkuma.varsayilanDiller
        kuyruk.async { call.resolve(YerelOkuma.metin(im, diller: diller)) }
    }

    @objc func barkodOku(_ call: CAPPluginCall) {
        guard let b64 = call.getString("image"), let im = YerelOkuma.goruntu(base64: b64) else {
            call.reject("görüntü çözülemedi")
            return
        }
        kuyruk.async { call.resolve(["kodlar": YerelOkuma.barkod(im)]) }
    }
}
