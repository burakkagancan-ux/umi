// Capacitor köprüsü: JavaScript'te window.Capacitor.Plugins.UmiMagaza (js/magaza.js). StoreKit 2 işi Magaza.swift'te.
// Sözleşme (belgeler/mimari/magaza.md; kabul testi test/kabul/magaza_storekit.js aynı biçimle sahte eklenti kurar):
//   urunler({kimlikler}) → {urunler:[{kimlik, fiyat}]}  fiyat = Product.displayPrice (mağazanın yerel metni; kodda fiyat yok)
//   satinAl({kimlik})    → {sonuc: tamam|iptal|bekliyor, hak}; hata reddeder
//   geriYukle()          → {sonuc: tamam|bulunamadi|iptal|hata, hak}
//   hak()                → {hak}; olay "hakDegisti" → {hak}
//   hak = {urun, plan: aylik|yillik|omur, bitis: ms | null, yenile} ya da null
import Capacitor
import Foundation

@objc(MagazaEklentisi)
public class MagazaEklentisi: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MagazaEklentisi"
    public let jsName = "UmiMagaza"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "urunler", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "satinAl", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "geriYukle", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "hak", returnType: CAPPluginReturnPromise),
    ]

    private static func hak(_ h: MagazaCekirdek.Islem?) -> Any { MagazaCekirdek.sozluk(h) ?? NSNull() }

    override public func load() {
        Task { @MainActor [weak self] in
            let m = Magaza.paylasilan
            m.sahne = { [weak self] in self?.bridge?.viewController?.view.window?.windowScene }
            m.degisti = { [weak self] h in self?.notifyListeners("hakDegisti", data: ["hak": MagazaEklentisi.hak(h)]) }
            m.baslat()
        }
    }

    @objc func urunler(_ call: CAPPluginCall) {
        let k = (call.getArray("kimlikler") ?? []).compactMap { $0 as? String }
        Task { @MainActor in
            do {
                let p = try await Magaza.paylasilan.urunleriYukle(k)
                call.resolve(["urunler": p.map { ["kimlik": $0.id, "fiyat": $0.displayPrice] }])
            } catch { call.reject("Ürünler yüklenemedi", "urun", error) }
        }
    }

    @objc func satinAl(_ call: CAPPluginCall) {
        guard let k = call.getString("kimlik") else { return call.reject("Ürün kimliği yok", "girdi") }
        Task { @MainActor in
            do {
                let (s, h) = try await Magaza.paylasilan.satinAl(k)
                call.resolve(["sonuc": s.rawValue, "hak": MagazaEklentisi.hak(h)])
            } catch { call.reject("Satın alma tamamlanamadı", "satin_alma", error) }
        }
    }

    @objc func geriYukle(_ call: CAPPluginCall) {
        Task { @MainActor in
            let (s, h) = await Magaza.paylasilan.geriYukle()
            call.resolve(["sonuc": s.rawValue, "hak": MagazaEklentisi.hak(h)])
        }
    }

    @objc func hak(_ call: CAPPluginCall) {
        Task { @MainActor in call.resolve(["hak": MagazaEklentisi.hak(await Magaza.paylasilan.hak())]) }
    }
}
