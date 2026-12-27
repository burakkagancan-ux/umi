// MagazaCekirdek.swift'in Mac testi (StoreKit'siz saf mantık): bash uygulama/test/magaza_cekirdek_test.sh
import Foundation

var hata = 0, n = 0
func ok(_ c: Bool, _ m: String) { n += 1; if !c { hata += 1; print("HATA", m) } }
typealias I = MagazaCekirdek.Islem
let simdi = Date(timeIntervalSince1970: 1_800_000_000)
let gun: TimeInterval = 86_400

// plan
ok(MagazaCekirdek.plan("umi_premium_aylik") == "aylik", "plan aylık")
ok(MagazaCekirdek.plan("umi_premium_yillik") == "yillik", "plan yıllık")
for k in 1...4 { ok(MagazaCekirdek.plan("umi_omur_t\(k)") == "omur", "plan ömür t\(k)") }
ok(MagazaCekirdek.plan("umi_omur_t5") == nil && MagazaCekirdek.plan("umi_omur_t") == nil && MagazaCekirdek.plan("") == nil, "tanınmayan ürün plan vermez")
ok(MagazaCekirdek.hepsi.count == 6 && Set(MagazaCekirdek.hepsi).count == 6, "altı ayrı ürün")

// etkin
ok(MagazaCekirdek.etkin([], simdi: simdi) == nil, "boş liste hak vermez")
let ay = I(urun: "umi_premium_aylik", bitis: simdi.addingTimeInterval(gun))
ok(MagazaCekirdek.etkin([ay], simdi: simdi) == ay, "süresi dolmamış aylık hak verir")
ok(MagazaCekirdek.etkin([I(urun: "umi_premium_aylik", bitis: simdi)], simdi: simdi) == nil, "bitişi tam şimdi olan abonelik hak vermez (sınır)")
ok(MagazaCekirdek.etkin([I(urun: "umi_premium_aylik", bitis: simdi.addingTimeInterval(1))], simdi: simdi) != nil, "bitişine 1 sn kalan abonelik hak verir (sınır)")
ok(MagazaCekirdek.etkin([I(urun: "umi_premium_aylik", bitis: simdi.addingTimeInterval(-1))], simdi: simdi) == nil, "süresi dolmuş abonelik hak vermez")
ok(MagazaCekirdek.etkin([I(urun: "umi_premium_yillik", bitis: nil)], simdi: simdi) == nil, "bitişi bilinmeyen abonelik hak vermez")
ok(MagazaCekirdek.etkin([I(urun: "umi_premium_yillik", bitis: simdi.addingTimeInterval(gun), iptal: true)], simdi: simdi) == nil, "iade edilmiş abonelik hak vermez")
let om = I(urun: "umi_omur_t2", bitis: nil)
ok(MagazaCekirdek.etkin([ay, om], simdi: simdi) == om && MagazaCekirdek.etkin([om, ay], simdi: simdi) == om, "ömür boyu, abonelikten önce gelir (sıradan bağımsız)")
ok(MagazaCekirdek.etkin([I(urun: "umi_omur_t1", bitis: nil, iptal: true)], simdi: simdi) == nil, "iade edilmiş ömür boyu hak vermez")
ok(MagazaCekirdek.etkin([I(urun: "umi_omur_t1", bitis: nil, iptal: true), ay], simdi: simdi) == ay, "iade edilen ömür boyu, geçerli aboneliği gölgelemez")
let yil = I(urun: "umi_premium_yillik", bitis: simdi.addingTimeInterval(300 * gun))
ok(MagazaCekirdek.etkin([ay, yil], simdi: simdi) == yil && MagazaCekirdek.etkin([yil, ay], simdi: simdi) == yil, "iki abonelikten en geç biteni")
ok(MagazaCekirdek.etkin([I(urun: "baska_urun", bitis: nil)], simdi: simdi) == nil, "tanınmayan ürün hak vermez")

// gecerliBitis (ödeme ek süresi)
let b = simdi.addingTimeInterval(-gun), e = simdi.addingTimeInterval(gun)
ok(MagazaCekirdek.gecerliBitis(b, ekSure: e) == e, "ek süre bitişi uzatır")
ok(MagazaCekirdek.gecerliBitis(e, ekSure: b) == e, "erken ek süre bitişi kısaltmaz")
ok(MagazaCekirdek.gecerliBitis(b, ekSure: nil) == b && MagazaCekirdek.gecerliBitis(nil, ekSure: e) == nil, "eksik değerde bitiş aynen")

// bekleyenAlim
ok(MagazaCekirdek.bekleyenAlim(nil, liste: []) == nil, "alım yoksa bekleyen yok")
ok(MagazaCekirdek.bekleyenAlim(yil, liste: []) == yil, "listeye düşmemiş alım bekler")
ok(MagazaCekirdek.bekleyenAlim(yil, liste: [yil]) == nil, "listede görünen alım bırakılır")
ok(MagazaCekirdek.bekleyenAlim(yil, liste: [I(urun: "umi_premium_yillik", bitis: simdi.addingTimeInterval(-10 * gun))]) == yil, "aynı ürünün eski (erken biten) kaydı yeni alımı göstermiş sayılmaz")
ok(MagazaCekirdek.bekleyenAlim(om, liste: [om]) == nil, "ömür boyu listede görünce bırakılır")
ok(MagazaCekirdek.bekleyenAlim(I(urun: "umi_omur_t1", bitis: nil, iptal: true), liste: []) == nil, "iade edilmiş alım bekletilmez")

// sozluk (web'e giden biçim)
ok(MagazaCekirdek.sozluk(nil) == nil, "hak yoksa sözlük yok")
let s = MagazaCekirdek.sozluk(I(urun: "umi_premium_yillik", bitis: Date(timeIntervalSince1970: 1_800_000_000.25), yenile: false))
ok(s?["plan"] as? String == "yillik" && s?["urun"] as? String == "umi_premium_yillik", "sözlük plan ve ürün")
ok(s?["bitis"] as? Double == 1_800_000_000_250, "bitiş milisaniye (Date.now biçimi)")
ok(s?["yenile"] as? Bool == false, "iptal edilmiş abonelik yenile:false")
let so = MagazaCekirdek.sozluk(I(urun: "umi_omur_t3", bitis: simdi, yenile: false))
ok(so?["plan"] as? String == "omur" && so?["bitis"] is NSNull && so?["yenile"] as? Bool == true, "ömür boyunda bitiş null, yenile true")
ok(MagazaCekirdek.sozluk(I(urun: "baska", bitis: nil)) == nil, "tanınmayan ürün sözlüğe girmez")

// geriYuklemeSonucu
ok(MagazaCekirdek.geriYuklemeSonucu(hata: true, vazgecti: true, hakVar: true) == .iptal, "vazgeçmek mesajsız (hak olsa da)")
ok(MagazaCekirdek.geriYuklemeSonucu(hata: true, vazgecti: false, hakVar: true) == .tamam, "eşitleme hata verse de hak varsa tamam")
ok(MagazaCekirdek.geriYuklemeSonucu(hata: false, vazgecti: false, hakVar: false) == .bulunamadi, "hak yoksa bulunamadı")
ok(MagazaCekirdek.geriYuklemeSonucu(hata: true, vazgecti: false, hakVar: false) == .hata, "eşitleme hatası ve hak yok: hata")

print("magaza_cekirdek: \(n - hata)/\(n) geçti")
exit(hata == 0 ? 0 : 1)
