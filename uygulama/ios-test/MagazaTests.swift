// Umi Premium satın alma yolu gerçek StoreKit 2 ile (SKTestSession + Umi.storekit = arac/storekit_uret.py çıktısı; fiyatlar urunler.json fiyat_usd, onaylı 19.12.2026).
// App'te barındırılan birim testi (AppTests, arac/xcode_ekle.py 6. adım); koşu: bash uygulama/test/magaza_test.sh. Skeinkeep'in
// MagazaTests'inden (25.12.2026), oradaki ölçülmüş mağaza tuhaflıkları dahil: hak listesi birkaç kare geç dolar/boşalır, Ask to Buy testi
// sürecin ilk testi olmalı. Son test (testZZ) web görünümünün kendi düğmelerine basar: sayfa → köprü (UmiMagaza) → StoreKit → cihaz deposu.
import StoreKit
import StoreKitTest
import WebKit
import XCTest
@testable import App

@MainActor
final class MagazaTests: XCTestCase {
    private var oturum: SKTestSession!
    private static var kosan = 0

    override func setUp() async throws {
        Self.kosan += 1
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("Umi.storekit")
        oturum = try SKTestSession(contentsOf: url)
        oturum.resetToDefaultState()
        oturum.clearTransactions()
        oturum.disableDialogs = true
        oturum.askToBuyEnabled = false
        // Her test boş hak listesiyle başlar: silme listeye geç yansıyabilir, tek silme bazen etkisiz (Skeinkeep 25.12.2026)
        var deneme = 0
        await bekle("boş mağaza") {
            for await _ in Transaction.currentEntitlements {
                deneme += 1
                if deneme % 20 == 0 { self.oturum.clearTransactions() }
                return false
            }
            return true
        }
    }

    override func tearDown() async throws {
        oturum.clearTransactions()
        oturum = nil
    }

    /// Koşul sağlanana dek bekler, en çok 40 sn (Transaction.updates birkaç kare sonra gelir)
    private func bekle(_ aciklama: String, _ kosul: @MainActor () async -> Bool) async {
        for _ in 0..<400 {
            if await kosul() { return }
            try? await Task.sleep(nanoseconds: 100_000_000)
        }
        XCTFail("zaman aşımı: \(aciklama)")
    }

    /// Uygulama dışında yapılan alım (başka cihaz, önceki kurulum); hak listesine birkaç kare sonra düşer
    private func disaridaAl(_ id: String) async throws -> StoreKit.Transaction {
        let t = try await oturum.buyProduct(identifier: id)
        let m = Magaza()
        await bekle("dışarıdaki alım") { await m.hak() != nil }
        return t
    }

    func testUrunlerVeFiyatlar() async throws {
        let p = try await Magaza().urunleriYukle(MagazaCekirdek.hepsi)
        XCTAssertEqual(p.map(\.id), MagazaCekirdek.hepsi)
        XCTAssertEqual(p.map(\.displayPrice), ["$2.49", "$12.99", "$9.99", "$19.99", "$24.99", "$49.99"])
    }

    func testTaninmayanKimlikIstenmez() async throws {
        let p = try await Magaza().urunleriYukle(["baska_urun", "umi_premium_aylik"])
        XCTAssertEqual(p.map(\.id), ["umi_premium_aylik"])
        let bos = try await Magaza().urunleriYukle(["baska_urun"])
        XCTAssertTrue(bos.isEmpty)
    }

    func testYillikSatinAlma() async throws {
        let (s, h) = try await Magaza().satinAl(MagazaCekirdek.yillik)
        XCTAssertEqual(s, .tamam)
        XCTAssertEqual(h?.urun, MagazaCekirdek.yillik)
        XCTAssertGreaterThan(h?.bitis ?? .distantPast, Date())
        XCTAssertEqual(h?.yenile, true)
        XCTAssertEqual(MagazaCekirdek.sozluk(h)?["plan"] as? String, "yillik")
    }

    func testOmurBoyuSatinAlma() async throws {
        let (s, h) = try await Magaza().satinAl("umi_omur_t1")
        XCTAssertEqual(s, .tamam)
        XCTAssertEqual(MagazaCekirdek.sozluk(h)?["plan"] as? String, "omur")
        XCTAssertTrue(MagazaCekirdek.sozluk(h)?["bitis"] is NSNull)
    }

    /// Yeniden açılış: yeni nesne (uygulamanın kendi saklı verisi olmadan) hakkı mağazadan okur
    func testYenidenAcilistaHakMagazadan() async throws {
        _ = try await Magaza().satinAl(MagazaCekirdek.aylik)
        let yeni = Magaza()
        await bekle("yeniden açılışta hak") { await yeni.hak()?.urun == MagazaCekirdek.aylik }
    }

    func testSatinAlmaHatasi() async throws {
        try await oturum.setSimulatedError(.generic(.networkError(URLError(.notConnectedToInternet))), forAPI: .purchase)
        let m = Magaza()
        do { _ = try await m.satinAl(MagazaCekirdek.yillik); XCTFail("hata beklenirdi") } catch {}
        let h = await m.hak()
        XCTAssertNil(h)
    }

    func testUrunYuklenemezseHata() async throws {
        try await oturum.setSimulatedError(.generic(.networkError(URLError(.notConnectedToInternet))), forAPI: .loadProducts)
        do { _ = try await Magaza().urunleriYukle(MagazaCekirdek.hepsi); XCTFail("hata beklenirdi") } catch {}
    }

    func testGeriYukleme() async throws {
        _ = try await disaridaAl("umi_omur_t2")
        let (s, h) = await Magaza().geriYukle()
        XCTAssertEqual(s, .tamam)
        XCTAssertEqual(h?.urun, "umi_omur_t2")
    }

    func testGeriYuklemeHakYoksaBulunamadi() async {
        let (s, h) = await Magaza().geriYukle()
        XCTAssertEqual(s, .bulunamadi)
        XCTAssertNil(h)
    }

    /// Hesap eşitlemesi ağsız düşse de cihazdaki hak bulunur (ağ yokken geri yükleme ödeyeni kilitlemez)
    func testGeriYuklemeEsitlemeHatasindaHakVarsaTamam() async throws {
        _ = try await disaridaAl(MagazaCekirdek.yillik)
        let m = Magaza()
        m.esitle = { throw URLError(.notConnectedToInternet) }
        let (s, h) = await m.geriYukle()
        XCTAssertEqual(s, .tamam)
        XCTAssertNotNil(h)
        m.esitle = { throw StoreKitError.userCancelled }
        let (s2, _) = await m.geriYukle()
        XCTAssertEqual(s2, .iptal, "App Store girişinden vazgeçmek mesajsız")
    }

    func testAbonelikBitinceHakKalkar() async throws {
        let m = Magaza()
        _ = try await m.satinAl(MagazaCekirdek.aylik)
        let once = await m.hak()
        XCTAssertNotNil(once)
        try oturum.expireSubscription(productIdentifier: MagazaCekirdek.aylik)
        await bekle("bitiş") { await Magaza().hak() == nil }
    }

    /// Yenilemeyi kapatmak (iptal) dönem sonuna dek hakkı korur ve web'e yenile:false gider; dönem bitince kalkar
    func testIptalDonemSonunaDekSurer() async throws {
        let t = try await disaridaAl(MagazaCekirdek.yillik)
        try oturum.disableAutoRenewForTransaction(identifier: UInt(t.id))
        await bekle("yenile:false") { await Magaza().hak()?.yenile == false }
        try oturum.expireSubscription(productIdentifier: MagazaCekirdek.yillik)
        await bekle("iptal sonrası bitiş") { await Magaza().hak() == nil }
    }

    func testIadeHakkiKaldirir() async throws {
        let t = try await disaridaAl("umi_omur_t1")
        try oturum.refundTransaction(identifier: UInt(t.id))
        await bekle("iade") { await Magaza().hak() == nil }
    }

    /// Alım bitti ama hak listesi henüz boş (ya da alımdan önce başlamış okuma sonra biter): hak kapanmaz
    func testAlimListeyeDusmedenHakSayilir() async throws {
        let m = Magaza()
        m.hakOku = { [] }
        let (s, h) = try await m.satinAl("umi_omur_t3")
        XCTAssertEqual(s, .tamam)
        XCTAssertEqual(h?.urun, "umi_omur_t3")
        let sonra = await m.hak()
        XCTAssertEqual(sonra?.urun, "umi_omur_t3", "geç düşen liste ödeyen kullanıcının hakkını kapattı")
        m.hakOku = { [MagazaCekirdek.Islem(urun: "umi_omur_t3", bitis: nil)] }
        _ = await m.hak()
        m.hakOku = { [] }
        let iade = await m.hak()
        XCTAssertNil(iade, "mağaza alımı bir kez gösterdikten sonra yalnız onun listesi geçerli")
    }

    /// Alımdan önce başlayan okuma alımdan sonra biterse eski liste alımın hakkını silmez (bozma turu 25.12 B1: olay ya da geri
    /// yükleme okuması sürerken alım bitip listeye düşünce eski okuma nil dönüyor, web Premium kaydını siliyordu)
    func testEskiOkumaAlimiEzmez() async throws {
        let m = Magaza()
        let alim = MagazaCekirdek.Islem(urun: "umi_omur_t2", bitis: nil)
        var n = 0
        var bekleyen: CheckedContinuation<Void, Never>?
        m.hakOku = {
            n += 1
            if n == 1 { await withCheckedContinuation { bekleyen = $0 }; return [] }   // alımdan önce başlayıp geç biten okuma
            return [alim]                                                            // alımdan sonraki okumalar alımı görür
        }
        let eskiOkuma = Task { await m.hak() }
        await bekle("ilk okuma başladı") { bekleyen != nil }
        let (s, h) = try await m.satinAl("umi_omur_t2")
        XCTAssertEqual(s, .tamam)
        XCTAssertEqual(h?.urun, "umi_omur_t2")
        bekleyen?.resume()
        let eski = await eskiOkuma.value
        XCTAssertEqual(eski?.urun, "umi_omur_t2", "alımdan önce başlayan okuma ödeyen kullanıcının hakkını sildi")
        let sonra = await m.hak()
        XCTAssertEqual(sonra?.urun, "umi_omur_t2")
    }

    /// Ebeveyn onayı (Ask to Buy): bekliyor, hak yok; onay Transaction.updates ile gelir ve degisti çağrılır (yenileme istenmeden).
    /// Adındaki 00 onu sürecin ilk testi yapar (XCTest ada göre sıralar): test mağazası aynı süreçte önceki alımların bekleyenini de
    /// listeye koyuyor, onayı bildirmiyor (Skeinkeep, ölçüldü 25.12.2026).
    func test00BekleyenOnaylaninca() async throws {
        XCTAssertEqual(Self.kosan, 1, "bu test sürecin ilk testi olmalı")
        oturum.askToBuyEnabled = true
        let m = Magaza()
        var gelen: MagazaCekirdek.Islem?
        m.degisti = { gelen = $0 }
        m.baslat()
        let (s, h) = try await m.satinAl(MagazaCekirdek.yillik)
        XCTAssertEqual(s, .bekliyor)
        XCTAssertNil(h)
        let bekleyen = try XCTUnwrap(oturum.allTransactions().first { $0.pendingAskToBuyConfirmation })
        try oturum.approveAskToBuyTransaction(identifier: bekleyen.identifier)
        await bekle("onay olayı") { gelen?.urun == MagazaCekirdek.yillik }
    }

    // MARK: Web yolu (sayfanın düğmeleri → köprü → StoreKit)

    private func web() throws -> WKWebView {
        let pencere = UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.windows.first }.first
        let vc = try XCTUnwrap(pencere?.rootViewController as? UmiViewController, "uygulamanın kök ekranı yok")
        return try XCTUnwrap(vc.webView, "web görünümü yok")
    }

    @discardableResult
    private func js(_ w: WKWebView, _ kod: String) async throws -> Any? {
        try await w.callAsyncJavaScript(kod, arguments: [:], contentWorld: .page)
    }

    private func bekleJS(_ w: WKWebView, _ aciklama: String, _ kosul: String) async {
        await bekle(aciklama) { ((try? await self.js(w, "return !!(\(kosul))")) as? Bool) == true }
    }

    /// Gerçek yol: Profilim'deki Umi Premium satırı → satın alma ekranı → Yıllık → Devam et; fiyat StoreKit'ten gelir; Premium cihaz
    /// deposuna "appstore" kaynağıyla yazılır. Sonra depo silinir (yeniden kurulum gibi) ve "Satın alımları geri yükle" düğmesi hakkı getirir.
    func testZZWebSatinAlmaVeGeriYukleme() async throws {
        let w = try web()
        await bekleJS(w, "sayfa hazır", "document.readyState==='complete'&&typeof premiumAc==='function'&&window.Capacitor&&Capacitor.Plugins.UmiMagaza")
        try await js(w, "depoSil('premium');depoSil('magaza_sahte');location.hash='#profil';if(typeof premiumDegisti==='function')premiumDegisti();return 1")
        await bekleJS(w, "Umi Premium satırı", "document.querySelector('.premkutu .premac')")
        try await js(w, "document.querySelector('.premkutu .premac').click();return 1")
        await bekleJS(w, "yıllık fiyat", "(document.querySelector('.premp[data-plan=yillik] .premfy')||{}).textContent==='$12.99'")
        let fiyatlar = try await js(w, "return [...document.querySelectorAll('.premp .premfy')].map(x=>x.textContent).join('|')") as? String
        // Ömür boyu kademesi Worker'ın kurucu sayısına bağlı (canlı GET /kurucu ya da okunamazsa t4): dördünden biri olmalı
        let f = (fiyatlar ?? "").split(separator: "|").map(String.init)
        XCTAssertEqual(Array(f.prefix(2)), ["$2.49", "$12.99"], "abonelik fiyatları StoreKit'ten değil: \(fiyatlar ?? "")")
        XCTAssertTrue(["$9.99", "$19.99", "$24.99", "$49.99"].contains(f.last ?? ""), "ömür boyu fiyatı StoreKit'ten değil: \(fiyatlar ?? "")")
        try await js(w, "document.querySelector('.premp[data-plan=yillik]').click();return 1")
        await bekleJS(w, "Devam et etkin", "!document.querySelector('.premal').disabled")
        let dugme = try await js(w, "return document.querySelector('.premal').textContent") as? String
        XCTAssertEqual(dugme?.hasSuffix("$12.99"), true, "birincil düğme seçili planın fiyatını taşımıyor: \(dugme ?? "")")
        try await js(w, "document.querySelector('.premal').click();return 1")
        await bekleJS(w, "Premium açık (satın alma)", "premiumMi()&&depoJson('premium',{}).kaynak==='appstore'&&depoJson('premium',{}).plan==='yillik'")
        let yaprak = try await js(w, "return document.getElementById('sheet').hidden") as? Bool
        XCTAssertEqual(yaprak, true, "satın alma ekranı kapanmadı")
        // Yeniden kurulum: cihaz deposu boş, hak mağazada
        try await js(w, "depoSil('premium');premiumDegisti();return 1")
        await bekleJS(w, "Premium kapalı", "!premiumMi()&&document.querySelector('.premkutu .premac')")
        try await js(w, "document.querySelector('.premkutu .premac').click();return 1")
        await bekleJS(w, "geri yükle düğmesi", "document.querySelector('.premgy')&&!document.querySelector('.premgy').disabled")
        try await js(w, "document.querySelector('.premgy').click();return 1")
        await bekleJS(w, "Premium açık (geri yükleme)", "premiumMi()&&depoJson('premium',{}).kaynak==='appstore'")
    }
}
