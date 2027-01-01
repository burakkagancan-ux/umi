# Umi Premium satın alma: StoreKit 2 doğrudan (25.12.2026)

Kullanıcının isteği (25.12.2026, birebir): "uminin fiyat onayı yok store kitte yap". O gün mağaza tarafına hiçbir şey yazılmadı (ürünler ve bölgesel fiyatlar 29.12.2026'da yazıldı, §7); Worker dağıtılmadı; RevenueCat ya da başka bir hesap açılmadı. Ne kuruldu, neden, hangi kararlara dokunduğu ve mağaza adımları aşağıda. **26.12.2026 (kullanıcı, birebir): "19.12 kararı geçerli"**: fiyatlar onaylı (§4); mağazaya yine yazılmadı.

## 1. Ne kuruldu
- **iOS (Swift).** `uygulama/ios-kaynak/Magaza.swift`: StoreKit 2 doğrudan. Ürünleri yükler (`Product.products`), satın alır (`purchase`, iOS 17+'da onay penceresi uygulamanın sahnesinde), geri yükler (`AppStore.sync` + hak okuma), hakkı her istekte `Transaction.currentEntitlements`'tan okur ve uygulama açılır açılmaz `Transaction.updates`'i dinler (yenileme, iade, Ebeveyn onayı, başka cihazdaki alım). İmzası doğrulanamayan işlem hak vermez. Biten ama hak listesine birkaç kare geç düşen alım, liste onu gösterene dek hak sayılır (Skeinkeep'te ölçülen mağaza davranışı).
- `MagazaCekirdek.swift`: StoreKit'siz saf mantık. Hangi işlem hak verir (iade edilmemiş ömür boyu önce, yoksa süresi dolmamış aboneliklerden en geç biteni), ödeme ek süresi, geç düşen alım, web'e giden biçim, geri yükleme sonucu.
- `MagazaEklentisi.swift`: Capacitor köprüsü (JavaScript'te `Capacitor.Plugins.UmiMagaza`), `UmiViewController`'da kayıtlı.
- **Web.** `js/magaza.js` aynı dört işlevi (`magazaTeklifler`, `magazaAl`, `magazaGeriYukle`, `magazaYenile`) bu köprüyle sunar. RevenueCat kodu, anahtarı (`rcAnahtar`) ve entitlement adı kalktı. Satın alma ekranı (`js/arayuz_premium.js`) aynı ekran. Eklenen tek görünür şey: Ebeveyn onayı bekleyen alımın satırı (`prem.bekliyor`). Hak cihaz deposuna (`premium`) yazılır. Ağsız açılışta ya da köprü yanıt vermezse son yazılan kalır; mağaza "hak yok" derse silinir.
- **Ürün listesi tek kaynak:** `uygulama/arac/urunler.json` → `uygulama/arac/storekit_uret.py` → `uygulama/ios-test/Umi.storekit` (yerel StoreKit yapılandırması; elle yazılmaz). Kimliklerin `js/premium.js`, `MagazaCekirdek.swift` ve `.storekit` ile aynı olduğunu `test/magaza_urun.js` denetler.
- **Xcode:** `uygulama/arac/xcode_ekle.py` 6. adımı App'te barındırılan `AppTests` birim testi hedefini ve paylaşılan `App.xcscheme`'yı üretir. Şemanın Test eylemi `AppTests`'i koşar. Run eylemi `Umi.storekit`'i kullanır: Xcode'dan çalıştırınca simülatördeki gerçek satın alma penceresi yerel ürünlerle açılır. `AppTests` arşive (mağaza paketine) girmez.

## 2. Neden StoreKit 2 doğrudan (RevenueCat yerine)
- Kullanıcının isteği StoreKit. 18.12.2026'daki köprü RevenueCat'e göre yazılmıştı ama hiç kurulmadı: eklenti pakette yoktu, anahtar boştu (TestFlight 1.0 (4): "Satın alma iOS uygulamasında yapılır" notu).
- Hesap, SDK ve veri işleyen üçüncü taraf yok. RevenueCat projesi açmak bu işin yasakları arasında. Gizlilik metnine "RevenueCat" satırı eklemek gerekmez.
- Kardeş uygulamalarla aynı düzen: Skeinkeep, Pagemill, Systolo ve Nesim StoreKit 2 doğrudan, sunucusuz (okundu: `~/Projects/skeinkeep/Uygulama/Skeinkeep/ProModeli.swift`, `~/Documents/Claude_Yedek/yayin_kapisi/kapi.py` A-SUNUCU-BILDIRIM yorumu). Test düzeni ve ölçülmüş mağaza tuhaflıkları Skeinkeep'ten alındı.
- Karar verildiğinde Umi yalnız App Store'daydı; 30.12.2026'dan beri Google Play'de de var (§ Google Play). İki mağazanın hakkı ayrıdır: hesap ve sunucu yok, iPhone'da alınan Premium Android'e geçmez. RevenueCat'in asıl getirisi olan ortak hak bu yüzden yok; istenirse karar yeniden açılır.
- Hak cihazda Apple imzalı işlemden okunur, ağsız da çalışır; sunucu gerekmez.
- **Bedeli: kurucu sayacı.** Ömür boyu satışlarını sayan Worker ucu (`POST /kurucu/rc`) RevenueCat webhook'uyla besleniyordu; o yol artık yok. Sayacın yeni kaynağı App Store Server Notifications V2 → Worker'da yeni bir uç (`/kurucu/apple`, Apple imzalı JWS'nin doğrulanmasıyla). Uç 28.12.2026'da yazıldı (barkod_worker.md); App Store Connect'e adres yazılmadıkça (§7 adım 5) sayaç 0'da kalır ve her alıcı 1. kurucu kademesinden alır. Engel: `uygulama/yayin_kapisi.json`'da `satin_alma` açıldığı anda `L-KURUCU-SAYAC` kod şartı da bulunmak zorunda (`test/magaza_urun.js`; şart `worker/src/kurucu.js`'te `/kurucu/apple` yokken yayın kapısında EKSIK verir). Bugün `satin_alma` ve `abonelik` kapalı: mağazada ürün yok ve mağaza metni 19 dilde "satın alma yok" diyor (`test/magaza_metinleri.py` bu bayrakları metne bağlar). Bayrak, ürünler açıldığı gün metinle birlikte açılır (§7).

## 3. Köprü sözleşmesi (`UmiMagaza`)
Kabul testi (`test/kabul/magaza_storekit.js`) aynı biçimde sahte bir eklenti kurar. Biçim değişirse önce bu bölüm ve kabul testi değişir.
| Yöntem | Yanıt |
|---|---|
| `urunler({kimlikler})` | `{urunler:[{kimlik, fiyat}]}`: `fiyat` = `Product.displayPrice` (mağazanın yerel metni; kodda fiyat yok). Tanınmayan kimlik istenmez. Ağ yoksa reddeder. |
| `satinAl({kimlik})` | `{sonuc, hak}`: `tamam` (hak dolu), `iptal` (vazgeçti), `bekliyor` (Ebeveyn onayı; onay `hakDegisti` ile gelir). Hata reddeder. |
| `geriYukle()` | `{sonuc, hak}`: `tamam`, `bulunamadi`, `iptal` (App Store girişinden vazgeçti; mesaj yok), `hata`. Eşitleme ağsız düşse de cihazda hak varsa `tamam`. |
| `hak()` | `{hak}`. Sayfa her açılışta çağırır. |
| olay `hakDegisti` | `{hak}`: uygulama dışındaki her değişiklikten sonra. |

`hak` = `{urun, plan: "aylik"|"yillik"|"omur", bitis: ms | null, yenile}` ya da `null`. `yenile: false` = abonelik iptal edildi, dönem sonunda biter. Profilim "… tarihine kadar" yazar. iOS 17.2'den eski sistemde bu bilgi okunamaz, `true` gider.

## 4. Fiyatlar
- Arayüz fiyatı koddan değil, StoreKit'in döndürdüğü üründen (`displayPrice`) gösterir. Fiyat gelmezse "Fiyatlar yüklenemedi" der, Devam et kapalı kalır.
- ABD fiyatları **onaylı**: aylık 2,49, yıllık 12,99, ömür boyu 9,99 / 19,99 / 24,99 / 49,99 $ (kullanıcı kararı 19.12.2026, `belgeler/rakipler/fiyatlar.md` "Onaylanan fiyatlar"; 25.12'deki "fiyat onayı yok" sözünden sonra 26.12.2026'da "19.12 kararı geçerli" diye teyit edildi). Tek kaynak `uygulama/arac/urunler.json` `fiyat_usd`; `Umi.storekit` bundan üretilir ve `test/magaza_urun.js` ikisinin aynı olduğunu denetler.
- 25.12.2026'da bu değerler onaysız yer tutucu olarak girmişti (alan `yer_tutucu_fiyat_usd`, ürün adları "YER TUTUCU FIYAT"); 26.12'de kalktı.
- App Store Connect'e yazıldı 29.12.2026 (kullanıcı isteği: "storeda yayınlamadığımız uygulamaları app store a at ve gerekli bilgilerini doldur"): altı ürün, 20 yerelde ad ve açıklama, 175 ülkede bölgesel fiyat. Araç `uygulama/arac/appstore_urunleri.py` (`--apple` yazar, `--denetim` okur ve farkta 1 döner).

## 5. Testler ve sınanamayanlar
- `bash uygulama/test/magaza_cekirdek_test.sh` (Mac, `npm test` içinde): saf hak mantığı, sınır değerler.
- `bash uygulama/test/magaza_test.sh [UDID]` (simülatör, CI'da değil): `ios-test/MagazaTests.swift`, gerçek StoreKit 2 + SKTestSession + `Umi.storekit`. Kapsadığı durumlar:
  - ürünler ve fiyatlar;
  - aylık/yıllık/ömür boyu satın alma;
  - satın alma ve ürün yükleme hatası;
  - Ebeveyn onayı ve sonradan gelen onay olayı;
  - geri yükleme (var, yok, eşitleme hatası, vazgeçme);
  - abonelik bitişi;
  - iptal (dönem sonuna dek sürer);
  - iade;
  - yeniden açılışta hakkın mağazadan okunması;
  - geç düşen hak listesi.

  Son test web görünümünün kendi düğmelerine basar: Profilim › Umi Premium › Yıllık › Devam et, sonra cihaz deposu silinip "Satın alımları geri yükle". Böylece sayfa → köprü → StoreKit → depo yolu baştan sona koşar. Bu testte ömür boyu kademesi için canlı Worker'dan `GET /kurucu` okunur (yalnız okuma).
- `node test/magaza_urun.js`: ürün kimlikleri ve onaylı fiyatlar tek kaynakta (.storekit ile aynı), RevenueCat kalıntısı yok.
- Kabul testi `test/kabul/magaza_storekit.js` (kodu görmeyen ajan yazdı) ve bozma turu gerileme testleri: `belgeler/mimari/testler.md`.
- Mağazada ürün yokken (bugünkü durum) uygulamada satış ekranı açılır, fiyatlar gelmez, "Fiyatlar yüklenemedi" yazar, Devam et kapalı kalır. Eski RevenueCat yolunda anahtar boşken aynı ekran "Satın alma Umi'nin iOS uygulamasında yapılır." diyordu.
- **Bozma turu (25.12.2026, Reality Checker, kodu yazan değil):** engelleyici/yüksek bulgu yok; ücretsiz Premium açtırılamadı. Bulgular ve gerileme testleri (her biri düzeltme geri alınarak sınandı, hepsi yakalandı):
  - B1 (orta): alımdan önce başlayan bir hak okuması (olay ya da geri yükleme) alımdan sonra bitince eski listeyle nil dönüp web'deki Premium kaydını silebiliyordu. `Magaza.swift` sürüm sayacı: okuma sürerken alım ya da dış değişiklik olduysa liste yeniden okunur. Test `ios-test/MagazaTests.swift` testEskiOkumaAlimiEzmez.
  - B2 (düşük): bir mağaza işlemi sürerken ikincisi başlayabiliyordu; onay bekleyen alımdan sonra ikinci dokunuş ebeveyne ikinci istek gönderiyordu. İşlem sürerken iki düğme de kapalı, bekleyen alımdan sonra Devam et kapalı.
  - B3 (düşük): bozuk ya da eksik köprü yanıtı "hak yok" sayılıp kaydı siliyordu. Yalnız açık `hak: null` siler (`js/magaza.js` magazaHak).
  - B4 (düşük): cihaz saati ileri alınmışsa ücreti alınmış kullanıcıya "tekrar deneyin" deniyordu. Artık `prem.saat`: tarih ve saati denetleyip geri yüklemesi söylenir.
  - B2–B4 testi `test/arayuz/20_magaza_bozma.js`. B5 (test zayıflığı): kodda fiyat denetimi yalnız "12,99 $" biçimini görüyordu; `test/magaza_urun.js` artık simge önde/arkada, TL/USD/EUR biçimlerini ve öz sınamasını içeriyor.
  - Doğrulanmadı (tur kanıtlayamadı): saat geri alınıp ağsızken bitmiş aboneliğin `currentEntitlements`'ta kalıp kalmadığı; imzası doğrulanamayan iade olayı; aynı grupta yıllıktan aylığa geçişte dönen işlem; arka planda gelen olayın web görünümüne ulaşması. Telefonda ve sandbox'ta bakılır.
- Simülatör koşusu (25.12.2026, iPhone 17e, iOS 27.0): yeni açılmış simülatörde ilk koşuda ürünler gelmedi (4 test `urunYok`, biri asılı kaldı; Skeinkeep'te de ölçülen durum), betiğin yinelemesinde 16/16 geçti; B1 testiyle 17 test.
- **Sınanamayan:**
  - gerçek App Store / sandbox hesabıyla satın alma (telefonda denenmedi);
  - SKTestSession'ın kuramadığı kullanıcı vazgeçmesi (web katmanında sahteyle sınanıyor);
  - aile paylaşımı (ürünlerde kapalı);
  - telefonda deneme (kullanıcı yapar).

## 6. Dokunulan duran kararlar
`ozet-ekle.py kararlar "Umi"` çıktısı ve `YOL_HARITASI.md` §6'dan okunan, bu işin değindiği kararlar:
| Karar | Durum |
|---|---|
| Değişmez ilke: tarama ve bütün uyarılar her zaman ücretsiz, güvenlik uyarısı ücretli katmanda değil (CLAUDE.md, D-01) | **değişmiyor**: Premium kapıları aynı (aile, karşılaştırma, geçmiş) |
| D-01 gelir modeli: Premium içeriği, aylık + yıllık abonelik | **değişmiyor** |
| D-02 (18.12.2026): mağaza köprüsü RevenueCat, Intona düzeni | **değişmesi öneriliyor**: bu PR ile StoreKit 2 doğrudan (kullanıcının 25.12.2026 isteği). PR birleşirse D-02 satırı buna göre güncellenir (bu PR'da güncellendi) |
| Fiyat kararı 19.12.2026 (`fiyatlar.md`: "aynen onaylandı"; aylık 2,49, yıllık 12,99, kurucu 9,99/19,99/24,99, normal 49,99 $) | **değişmiyor**: kullanıcı 25.12.2026'da "fiyat onayı yok" demişti; 26.12.2026'da "19.12 kararı geçerli" dedi. Değerler `urunler.json` `fiyat_usd`'ye yazıldı |
| Kurucu kademeleri ilk 100 / 1000 / 5000, sonra normal fiyat; sayı Worker `/kurucu` | Kademeler ve okuma yolu **değişmiyor**. Sayacın beslenme yolu **değişmesi öneriliyor** (RevenueCat webhook → App Store Server Notifications V2). Hangi yol ve ne zaman **soruluyor** (§2) |
| Kodda fiyat yok, uygulama mağazanın yerel fiyat metnini gösterir (18.12.2026) | **değişmiyor** (StoreKit `displayPrice`) |
| Web'de satın alma yok ("Satın alma Umi'nin iOS uygulamasında yapılır.") | **değişmiyor** |
| Aile profilleri yalnız Premium açıkken (19.12.2026) | **değişmiyor**: hak kapanınca aynı yol (bitiş olayı) |
| Bölgesel fiyat bütün uygulamalarda App Store'da yazılı (25.12.2026) | **değişmiyor**: 29.12.2026'da ürünlerle birlikte yazıldı (§7 adım 4) |
| Gizlilik metnine RevenueCat satırı (18.12.2026 açık madde) | **değişmesi öneriliyor**: madde kalkar, RevenueCat yok |
| Analitik (07.12.2026): her uygulamada Firebase Analytics | **değişmiyor**. Hiç gönderilmeyen `premium_ekran` çağrısı 28.12.2026'da silindi. Satın alma sonucu olayı eklenmedi: istenirse ayrı iş (**soruluyor**) |

## 7. Fiyat onaylanınca yapılacaklar (sırayla)
Her adım kullanıcı onayıyla; geri alınması zahmetli olanlar `app-store-release` becerisiyle, önce ucuz denemeyle.
1. ~~**Fiyat onayı (kullanıcı).**~~ Yapıldı 26.12.2026: 19.12 kararı geçerli; değerler `urunler.json` `fiyat_usd` (bu PR).
2. ~~**App Store Connect › Ücretli Uygulamalar sözleşmesi**~~ Okundu 29.12.2026, Business sayfası: Paid Apps ve Free Apps sözleşmesi, banka ve vergi Active (kapı A-SOZLESME).
3. **Ürünler.** Yazıldı 29.12.2026 (`appstore_urunleri.py --apple`); kalan: inceleme görüntüsü (`--inceleme G.png`).
   - "Umi Premium" abonelik grubu: `umi_premium_yillik` (1 yıl) ve `umi_premium_aylik` (1 ay) aynı grupta, yıllık üst sırada.
   - Dört tek seferlik ürün: `umi_omur_t1`..`t4`.
   - Her ürüne ad ve açıklama (mağaza dilleri), inceleme ekran görüntüsü ve notu.
   - Aile paylaşımı kapalı (kurucu koltuğu kişiye).
4. ~~**Bölgesel fiyat**~~ Yazıldı 29.12.2026 (`appstore_urunleri.py`, tablo `bolge_fiyat.py`); `--denetim`: altı üründe kademe dışı ülke 0.
5. **Kurucu sayacı:**
   - ~~Worker'a App Store Server Notifications V2 ucu `/kurucu/apple`~~ Yazıldı 28.12.2026 (imza zinciri Apple köküne dek, yalnız `ONE_TIME_CHARGE`, `umi_omur_t*`, `Production`, aynı `notificationUUID` bir kez); `POST /kurucu/rc` kaldırıldı. Testi worker/test_kurucu.mjs.
   - ~~App Store Server Notifications Production adresi (Version 2)~~ Yazıldı ve geri okundu 29.12.2026, API `apps.subscriptionStatusUrl`: `https://inapp-ocr-3a8f.burakkagancan.workers.dev/kurucu/apple`. Sandbox adresi boş: uç yalnız `Production` sayar.
   - Cloudflare'de `RC_WEBHOOK` tanımlıysa silinir (artık okunmuyor).
   - Kapı `L-KURUCU-SAYAC` OK olur.
6. ~~**App Privacy**~~ Yayınlandı ve geri okundu 29.12.2026 (6 tür, `uygulama/ios-kaynak/PrivacyInfo.xcprivacy` ile aynı). Satın alma geçmişi beyan edilmedi: StoreKit cihazda, sunucu bildirimi kişiye bağlanmayan işlem kimliği taşır.
7. ~~**Yayın kapısı ve mağaza metni**~~ Yapıldı 29.12.2026. İstenen: `uygulama/yayin_kapisi.json`'da `satin_alma` ve `abonelik` açılır, `kod_sartlari`'na `L-KURUCU-SAYAC` (desen `/kurucu/apple`, dosya `../worker/src/kurucu.js`) eklenir. Mağaza metninin 19 dildeki "satın alma yok" iddiası `belgeler/MAGAZA_METINLERI.md`'de Premium'u anlatacak biçimde yeniden yazılır, `test/magaza_metinleri.py`'deki bayrak denetimi buna göre değişir.
8. **Sürüm:** sayfa yapılandırması `uygulama/arac/asc_sayfa.json`, inceleme notu `belgeler/INCELEME_NOTU.md`, görüntüler `uygulama/arac/appstore_goruntu.sh`.
   - İlk ürünler sürümle birlikte seçilir (kapı A-ILK-URUNLER).
   - Açıklamada kullanım koşulları bağlantısı olur (A-EULA).
   - TestFlight'ta sandbox hesabıyla satın alma, geri yükleme ve iptal telefonda denenir (kullanıcı).
9. **Bilinen açık:** Rusya vitrininde Apple satış yapmıyor (Skeinkeep'te `satilmayanVitrinler`, Apple 126891; okundu: `~/Projects/skeinkeep/Cekirdek/Sources/SkeinkeepCekirdek/Pro.swift`). Umi Rusya'da satılıyorsa satış ekranı oraya göre ayarlanır; bu işte yapılmadı.

## Google Play (30.12.2026, kullanıcı kararı)

- **Aynı sözleşme, iki dil.** `MagazaEklentisi.java` (Google Play Faturalandırma) köprüde iPhone'dakiyle aynı adı, yöntemleri, yanıtları ve `hakDegisti` olayını verir; `js/magaza.js` platformu bilmez. Saf kurallar `MagazaKarar.java`'da (`MagazaKararTest`), Swift karşılığı `MagazaCekirdek.swift`. Biri değişince öteki de değişir.
- Okunamayan hesap reddedilir, "hak yok" denmez: sayfa bilinen hakkı korur. Hesapta geçerli hak varken ikinci kez para alınmaz.
- **Bağlantı sırası.** Google Play bağlantısı kurulurken gelen ikinci istek yeni bağlantı açmaz, aynı sonucu bekler (`BaglantiSirasi.java`);
  açılıştaki hak okuması ile satış ekranının ürün isteği çakışınca ikincisi hemen hata alıyordu.
- **Ödeme sırasında kopan bağlantı hata değildir:** hizmet kopması, ağ ve genel hata yanıtında önce hesap okunur, alım oradaysa hak verilir.
- **Açılış kipi `singleTop`.** `singleTask`'ta banka uygulamasına geçip dönmek alımı iptal edebilir (`TEKNIK_BORC.md`, Android).
- **Ürünler** aynı kaynaktan (`uygulama/arac/urunler.json`): `python3 -I uygulama/arac/play_urunleri.py --kuru | --yaz | --denetim`. Var olan aboneliğin fiyatını betik değiştirmez.
- **Metin** `belgeler/MAGAZA_METINLERI.md` + `uygulama/arac/play_metinleri.json` (kısa açıklama ve sürüm notu yalnız Play'de). Apple'ın sözleşme satırı Play'de yazılmaz. Uygulama içi metinlerin Android hâli: kabul testi `test/kabul/android_metinleri.js`.
- **Paket:** `npm --prefix uygulama run android-paket` → paket içi denetim (`android_paket.py`) → küçültülmüş paketle açılış testi. Yükleme ayrı: `play_yukle.py`; kapalı test `--iz alpha`, üretim `--uretim-onay` ister.
- Play API'sinde `commit`, kurulumu biten uygulamada bekleyen bütün değişiklikleri incelemeye gönderir; aynı uygulama için iki düzenleme aynı anda açılmaz (biri ötekini düşürür).
- **Worker** Android uygulamasının kökenini (`https://localhost`) ayrıca kabul etmelidir; etmezse barkod sorgusu ve Google yedeği çalışmaz, cihaz içi okuma çalışır.
