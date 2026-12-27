// Umi Premium satın alma, StoreKit 2 doğrudan (25.12.2026; RevenueCat'in yerine, sunucu yok). Web'e MagazaEklentisi.swift bağlar.
// Hak her istekte cihazdaki Transaction.currentEntitlements'tan okunur (ağsız da çalışır: StoreKit imzalı işlemleri cihazda tutar);
// uygulama dışındaki değişiklikler (yenileme, iade, Ebeveyn onayı, başka cihazda alım) Transaction.updates'ten gelir.
// Saf mantık MagazaCekirdek.swift; testler uygulama/ios-test/MagazaTests.swift (SKTestSession, Umi.storekit); belgeler/mimari/magaza.md.
import Foundation
import StoreKit
import UIKit

enum MagazaHatasi: Error { case urunYok, dogrulanmadi, bilinmeyen }

@MainActor
final class Magaza {
    static let paylasilan = Magaza()

    // Mağaza kaynakları: testte değiştirilir (sıra, gecikme ve vazgeçme gerçek mağazayla kurulamıyor)
    var hakOku: () async -> [MagazaCekirdek.Islem] = { await Magaza.magazaHaklari() }
    var urunOku: ([String]) async throws -> [Product] = { try await Product.products(for: $0) }
    var esitle: () async throws -> Void = { try await AppStore.sync() }
    /// Satın alma onayının gösterileceği sahne (iOS 17+ purchase(confirmIn:)); eklenti verir, testte nil
    var sahne: () -> UIScene? = { nil }
    /// Uygulama dışındaki her değişiklikten sonra güncel hak (eklenti web'e "hakDegisti" olarak iletir)
    var degisti: ((MagazaCekirdek.Islem?) -> Void)?

    /// Biten ama hak listesinde daha görünmeyen alım (MagazaCekirdek.bekleyenAlim)
    private var alinan: MagazaCekirdek.Islem?
    private var urunler: [String: Product] = [:]
    private var dinleyici: Task<Void, Never>?
    /// Her alımda ve her dış değişiklik olayında artar: okuma sürerken değiştiyse eski liste kullanılmaz (bozma turu 25.12 B1)
    private var surum = 0

    /// Açılışta bir kez (eklentinin load'ı): dinleyici erken kurulmazsa açılıştan önce gelen yenileme/onay kaçar
    func baslat() {
        guard dinleyici == nil else { return }
        dinleyici = Task { [weak self] in
            for await g in Transaction.updates {
                self?.surum += 1
                if case .verified(let t) = g {
                    await t.finish()
                    if t.revocationDate != nil, self?.alinan?.urun == t.productID { self?.alinan = nil }
                }
                guard let self else { return }
                let h = await self.hak()
                self.degisti?(h)
            }
        }
    }

    /// Güncel hak. Liste alımdan önce başlamış bir okumadan gelse de biten alım (alinan) sonuca katılır: ödeyen kullanıcının
    /// hakkı geç düşen listeyle kapanmaz. Okuma sürerken alım ya da dış değişiklik olduysa (surum değişti) liste yeniden okunur:
    /// yoksa alımı listede gören başka bir okuma alinan'ı temizlemiş olur ve bu eski liste hakkı nil yapar (bozma turu 25.12 B1).
    func hak() async -> MagazaCekirdek.Islem? {
        var liste: [MagazaCekirdek.Islem] = []
        for _ in 0..<3 {
            let s = surum
            liste = await hakOku()
            if s == surum { break }
        }
        alinan = MagazaCekirdek.bekleyenAlim(alinan, liste: liste)
        if let alinan { liste.append(alinan) }
        return MagazaCekirdek.etkin(liste)
    }

    /// İstenen ürünlerden mağazada bulunanlar, kimlik sırasıyla. Tanınmayan kimlik istenmez.
    func urunleriYukle(_ kimlikler: [String]) async throws -> [Product] {
        let istenen = kimlikler.filter { MagazaCekirdek.hepsi.contains($0) }
        guard !istenen.isEmpty else { return [] }
        let p = try await urunOku(istenen)
        for u in p { urunler[u.id] = u }
        return istenen.compactMap { k in p.first { $0.id == k } }
    }

    func satinAl(_ kimlik: String) async throws -> (MagazaCekirdek.Sonuc, MagazaCekirdek.Islem?) {
        var urun = urunler[kimlik]
        if urun == nil { urun = try await urunleriYukle([kimlik]).first }
        guard let urun else { throw MagazaHatasi.urunYok }
        let s: Product.PurchaseResult
        do {
            if #available(iOS 17.0, *), let sc = sahne() { s = try await urun.purchase(confirmIn: sc) } else { s = try await urun.purchase() }
        } catch StoreKitError.userCancelled { return (.iptal, nil) }
        switch s {
        case .success(.verified(let t)):
            await t.finish()
            alinan = await Self.islem(t)
            surum += 1
            return (.tamam, await hak())
        case .success(.unverified): throw MagazaHatasi.dogrulanmadi   // imzası doğrulanamayan işlem hak vermez
        case .pending: return (.bekliyor, nil)                         // Ebeveyn onayı: onay Transaction.updates'ten gelir
        case .userCancelled: return (.iptal, nil)
        @unknown default: throw MagazaHatasi.bilinmeyen
        }
    }

    /// Geri yükleme önce App Store hesabını eşitler (giriş isteyebilir), sonra hakkı okur.
    func geriYukle() async -> (MagazaCekirdek.Sonuc, MagazaCekirdek.Islem?) {
        var hata = false, vazgecti = false
        do { try await esitle() } catch {
            hata = true
            if case StoreKitError.userCancelled = error { vazgecti = true }
        }
        let h = await hak()
        return (MagazaCekirdek.geriYuklemeSonucu(hata: hata, vazgecti: vazgecti, hakVar: h != nil), h)
    }

    private static func magazaHaklari() async -> [MagazaCekirdek.Islem] {
        var liste: [MagazaCekirdek.Islem] = []
        for await g in Transaction.currentEntitlements {
            guard case .verified(let t) = g else { continue }   // doğrulanamayan kayıt hak vermez
            liste.append(await islem(t))
        }
        return liste
    }

    static func islem(_ t: StoreKit.Transaction) async -> MagazaCekirdek.Islem {
        var bitis = t.expirationDate, yenile = true
        // Yenileme bilgisi (iptal edildi mi, ödeme ek süresi) Transaction.subscriptionStatus'tan: iOS 17.2+. Daha eskide yenileniyor
        // sayılır ve ek süre yok (Umi iOS 15'ten açılır; ekrandaki tek fark "yenilenme" yerine "… tarihine kadar" yazmaması)
        if #available(iOS 17.2, *), t.expirationDate != nil, let durum = await t.subscriptionStatus, case .verified(let y) = durum.renewalInfo {
            yenile = y.willAutoRenew
            if let b = bitis, b <= Date() { bitis = MagazaCekirdek.gecerliBitis(b, ekSure: y.gracePeriodExpirationDate) }
        }
        return MagazaCekirdek.Islem(urun: t.productID, bitis: bitis, iptal: t.revocationDate != nil, yenile: yenile)
    }
}
