// Capacitor köprüsü: JavaScript'te window.Capacitor.Plugins.FirebaseIzin (js/uygulama_olcum.js faBaslat).
//   baslat() → {hazir: Bool}: Firebase'i FirebaseUmi.plist'ten yapılandırır; yalnız kullanıcı Google Analytics'e izin verince çağrılır.
// Yapılandırma dosyası bilerek GoogleService-Info.plist adıyla pakette değil: @capacitor-firebase/analytics o dosyayı bulunca açılışta
// Firebase'i kendisi başlatıyor, SDK da toplama kapalıyken bile app_instance_id üretip Installation ID istiyordu (bozma turu 2 Y1,
// simülatördeki uygulama kabı ve günlük, 17.12.2026). Başlatılmayan Firebase hiçbir kimlik üretmez, ağa çıkmaz.
import Capacitor
import FirebaseCore
import Foundation

@objc(FirebaseIzinEklentisi)
public class FirebaseIzinEklentisi: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FirebaseIzinEklentisi"
    public let jsName = "FirebaseIzin"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "baslat", returnType: CAPPluginReturnPromise),
    ]

    @objc func baslat(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if FirebaseApp.app() == nil,
               let yol = Bundle.main.path(forResource: "FirebaseUmi", ofType: "plist"),
               let secenek = FirebaseOptions(contentsOfFile: yol) {
                FirebaseApp.configure(options: secenek)
            }
            call.resolve(["hazir": FirebaseApp.app() != nil])
        }
    }
}
