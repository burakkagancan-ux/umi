// Umi Premium hakkının saf mantığı (25.12.2026; StoreKit, UIKit ve Capacitor'dan bağımsız: Mac'te test/magaza_cekirdek ile koşar).
// StoreKit 2 katmanı MagazaEklentisi.swift; sözleşme ve kararlar belgeler/mimari/magaza.md.
// Ürün kimlikleri uygulama/arac/urunler.json ve js/premium.js PREMIUM_AYAR.urun ile aynı (test/magaza_urun.js denetler).
import Foundation

enum MagazaCekirdek {
    static let aylik = "umi_premium_aylik"
    static let yillik = "umi_premium_yillik"
    static let omurler = ["umi_omur_t1", "umi_omur_t2", "umi_omur_t3", "umi_omur_t4"]
    static let hepsi = [aylik, yillik] + omurler

    /// Mağazadaki bir işlemin hakka dönüşen kısmı. bitis: abonelikte mağazanın bildirdiği son an (ek süre dahil), ömür boyunda nil.
    struct Islem: Equatable {
        var urun: String
        var bitis: Date?
        var iptal: Bool = false        // iade edildi ya da Apple geri aldı (revocationDate)
        var yenile: Bool = true        // false: kullanıcı yenilemeyi kapattı, dönem sonunda biter
    }

    /// Ürünün planı; tanınmayan ürün nil (hak vermez).
    static func plan(_ urun: String) -> String? {
        if urun == aylik { return "aylik" }
        if urun == yillik { return "yillik" }
        if omurler.contains(urun) { return "omur" }
        return nil
    }

    /// Hak veren tek işlem: iade edilmemiş ömür boyu her zaman önce; yoksa bitişi gelecekte olan aboneliklerden en geç biteni.
    /// Bitişi bilinmeyen abonelik hak vermez (sonsuz sayılırsa iptal edilen abonelik hiç kapanmazdı).
    static func etkin(_ liste: [Islem], simdi: Date = Date()) -> Islem? {
        let gecerli = liste.filter { !$0.iptal && plan($0.urun) != nil }
        if let o = gecerli.first(where: { plan($0.urun) == "omur" }) { return o }
        return gecerli.filter { ($0.bitis ?? .distantPast) > simdi }.max { ($0.bitis ?? .distantPast) < ($1.bitis ?? .distantPast) }
    }

    /// Aboneliğin hak veren son anı: ödeme alınamayınca Apple'ın tanıdığı ek süre (billing grace period) boyunca hak sürer.
    static func gecerliBitis(_ bitis: Date?, ekSure: Date?) -> Date? {
        guard let bitis, let ekSure else { return bitis }
        return max(bitis, ekSure)
    }

    /// Yeni biten alım mağazanın hak listesine birkaç kare geç düşebilir: listede görünene dek alım hak sayılır (Skeinkeep, 25.12.2026).
    /// Aynı ürünün daha erken biten eski kaydı yeni alımı göstermiş sayılmaz. İade edilen alım bekletilmez.
    static func bekleyenAlim(_ alinan: Islem?, liste: [Islem]) -> Islem? {
        guard let alinan, !alinan.iptal, !liste.contains(where: {
            $0.urun == alinan.urun && ($0.bitis ?? .distantFuture) >= (alinan.bitis ?? .distantFuture)
        }) else { return nil }
        return alinan
    }

    /// Web'e giden hak: {urun, plan, bitis (ms) | NSNull, yenile}. Hak yoksa nil (köprü NSNull yazar).
    static func sozluk(_ i: Islem?) -> [String: Any]? {
        guard let i, let p = plan(i.urun) else { return nil }
        let ms: Any = p == "omur" ? NSNull() : (i.bitis.map { ($0.timeIntervalSince1970 * 1000).rounded() } ?? NSNull())
        return ["urun": i.urun, "plan": p, "bitis": ms, "yenile": p == "omur" ? true : i.yenile]
    }

    enum Sonuc: String { case tamam, iptal, bekliyor, bulunamadi, hata }

    /// Geri yükleme: App Store girişinden vazgeçmek mesajsız (iptal); hak varsa tamam (eşitleme hata verse de); yoksa hata ya da bulunamadı.
    static func geriYuklemeSonucu(hata: Bool, vazgecti: Bool, hakVar: Bool) -> Sonuc {
        if vazgecti { return .iptal }
        if hakVar { return .tamam }
        return hata ? .hata : .bulunamadi
    }
}
