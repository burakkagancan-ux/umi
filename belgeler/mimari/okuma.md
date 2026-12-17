# Okuma mimarisi: maliyet merdiveni, giriş sırası, hız

17.12.2026, kullanıcı kararı ("bu yapıyı kur"). Amaç: tarama maliyetini en aza indirirken okuma kalitesini ve hızı rakiplerin altına düşürmemek. İşler YOL_HARITASI.md C-18–C-22; bu dosya gerekçe ve kurallar. Bu alana dokunan iş önce bu dosyayı okur.

## 1. Maliyet merdiveni (C-18)

Her tarama en ucuz basamaktan başlar; bir üst basamağa yalnız alttaki yetmezse çıkılır.

| Basamak | Ne | Maliyet |
|---|---|---|
| 1. Kayıt | Barkodla kendi veritabanı (D1) ya da Open Food Facts; içerik oradan, fotoğraf okunmaz | 0 |
| 2. Cihaz içi okuma | Mağaza uygulamasında telefonun motoru (iOS: Apple Vision); web sürümünde yok | 0 |
| 3. Google yedeği | Worker → Google Cloud Vision; uygulamada yalnız cihaz okuması güvensizse (§4), web'de her fotoğraf | 1.000 görüntüde 1,50 $, ayda ilk 1.000 ücretsiz (okundu: cloud.google.com/vision/pricing, Document Text Detection, 17.12.2026) |
| 4. Geri yazma | Barkodla eşleşen başarılı okuma katkı olarak D1'e yazılır (bugünkü katkı akışı); o ürünü sonra okutan 1. basamakta kalır | 0 |

Maliyet tarama sayısıyla değil farklı ürün sayısıyla büyür (4. basamak). Kural: bir basamak değişikliği ölçüm setinde (C-22) Google'dan fazla bulgu kaçırıyorsa yayına çıkmaz.

## 2. Aylık Google tavanı (C-19)

Worker, Google'a giden isteği ay başına sayar; tavan dolunca Google'a istek gitmez, istemci "uygulamayı indirin ya da barkod okutun" der. Fatura en kötü durumda da bilinen bir sayıda kalır. Dakikalık sınırlar (IP_LIMIT, GLOBAL_LIMIT) ayrıca sürer; aynı ağdan günde en çok 10 Google okuması (OCR_AG_GUN; tek kişi ayı tek başına dolduramasın, kullanıcı kararı 17.12.2026). Tarayıcı içi ücretsiz okuyucuya (Tesseract) düşülmez: kalitesi belirgin düşük, alerjen kaçırma riski taşır (kullanıcı kararı 17.12.2026, önerilen yol). Uygulama sürümü tavandan etkilenmez: okuma cihazda. ✅ 17.12.2026 yapıldı (ayrıntı barkod_worker.md "Aylık Google tavanı"). Mağaza uygulaması yayına çıkınca mesaja "uygulamayı indirin" eklenir (bugün uygulama mağazada değil).

## 3. Giriş sırası ülkeye ve türe göre (C-20)

- Kozmetik ve temizlik: her ülkede önce etiket (gömülü veride 2.850 gıda kaydına karşı 29 temizlik, 0 kozmetik; okundu: data/barkod_off.json, 17.12.2026).
- Gıda: ülke başına "barkod okutuldu ve içerik bulundu" oranı ölçülür. Oran eşiğin üstündeyse o ülkede birincil düğme barkod, altındaysa etiket. Başlangıç eşiği %50 (kullanıcı kararı 17.12.2026; veri gelince yeniden konuşulur). Elle ülke listesi tutulmaz.
- Etiket önce olduğunda barkod kaybolmaz, sona geçer: barkod, okunan etiketin kaydedilme anahtarıdır (4. basamak). Sonuçtaki "Barkodu okut ve eşleştir" akışı bunu yapar.
- Ülke: uygulamadaki ülke ayarı (B-05), IP değil.
- Bugünkü arayüz her ülkede etiket-önce; oran ölçümü (C-20 1. adım) eşiği geçen ilk ülke çıkınca geçiş kodu yazılır.
- ✅ 1. adım (17.12.2026): her barkod araması sonuçlanınca A-03 ölçümüne `o=u&u=<ülke>&s=b|y` gider (b: içerik bulundu, y: bulunamadı ya da yalnız adı var; kısıtlı barkod, "Barkodu okut ve eşleştir" ve Topluluk'taki "Bu ürün elimde" sayılmaz; bulunamadıysa ve bir kaynak yanıt vermediyse — ağ hatası, zaman aşımı, 2xx dışı — o arama hiç sayılmaz, bağlantısı kötü ülke "bulunamadı"ya yazılmasın). Ülke `ulke()` (uygulamadaki ayar; seçilmemişse ve listede değilse `-`), Worker yalnız `ULKELER`'deki ülkeyi ya da `-`'yi kabul eder (js/ceviri.js; elle ayrı liste yok). /yonetim › Ölçüm "Ülkeye Göre Barkod": son 60 günün toplamı, oran, en az 30 okumada (OLCUM_AYAR.ulkeEnAz, seçildi) "eşiği geçti: barkod önce" ya da "eşiğin altında"; `-` hiçbir zaman geçmez. Bilinen sınır: dili Türkçe olmayan ve ülke seçmeyen kullanıcı `-` sayılır (ülke ayarı varsayılanı yalnız Türkçede TR); `-` payı büyük kalırsa ülke sorusu ayrı karar.

## 4. Hız (C-21)

Rakiplerin hızı cihaz içi barkod okuyucu ve hazır kayıttan gösterimden geliyor (Lupa APK'sı: ML Kit barkod, yerel önbellek; belgeler/rakipler/lupa.md). Hedefler (seçildi, doğrulanmadı): okutmadan sonuca barkodda 1 sn, etikette 2 sn altı.

1. Cihaz içi barkod (uygulamada Apple Vision; ölçüm §5).
2. Önce yerel kayıt; ağ kaynakları sırayla değil aynı anda sorulur, öncelik sırası korunur.
3. Deklanşörsüz etiket okuma: canlı kameradan kareler (uygulamada).
4. Aşamalı gösterim: uyarılar ve alerjenler önce, ayrıntılar sonra.
5. Süre ölçümü: "okutmadan sonuca" süresi anonim, kovalı sayılır (A-03 ölçümüne yeni anahtar); hedefi aşan değişiklik yayına girmez.

✅ 17.12.2026 (2. ve 5.): web'de barkod araması (js/arayuz_barkod.js barkodAra) gömülü veride içerik yoksa canlı OFF'u (/off) kendi veritabanımızın (/urun) yanıtını beklemeden sorar; gömülü veride içerik varsa /off hiç sorulmaz. Seçim yanıt sırasına bağlı değil: doğrulanmış /urun içeriği varsa /off yanıtı kullanılmaz, yoksa /off beklenir ve barkodSec sırası uygulanır (doğrulanmış > gömülü OFF > canlı OFF > doğrulanmamış katkı; önceden doğrulanmamış katkı varken /off hiç sorulmuyordu, o ürün artık canlı OFF'ta içerikliyse OFF metni gösterilir). Kabul testinde iki kaynak 1,5 sn gecikmeyle: sonuç ~1,9 sn'de (önce ~3,5 sn; türetildi: tek başına koşu, sonda). Gömülü veri (≈200 KB sıkıştırılmış) barkod sayfası açılınca inmeye başlar; 0,4 sn içinde gelmezse canlı OFF beklemeden sorulur (BARKOD_AYAR.offErken, seçildi; içerikli mi bilinmediği için: gömülü veride içerikli ürün o aramada bir /off isteğine mal olabilir, gösterimde gömülü kopya öndedir), sonuç için en çok 1,5 sn beklenir (offBekle); 20 sn'den uzun askıda kalan indirme bırakılıp yeniden denenir (bozma turu: askıda kalan tek istek sayfa yenilenene dek bütün aramaları kilitliyordu). Süre: `o=s&k=b|c|g&z=<0–6>` (b barkod: numara alındıktan sonuç ya da "bulunamadı" kartı çizilene dek; c/g fotoğraf: seçildiği andan analiz çizilene dek, ekrandaki metin cihazın mı Google'ın mı; doğrulanamayan cihaz metni c; yalnız fotoğrafın ilk okuma denemesi: çerçeve değişince yeniden okuma ve ilk denemesi hata veren fotoğrafın sonraki okuması sayılmaz). Kovalar 500, 1000, 2000, 3000, 5000, 10 000 ms (OLCUM_AYAR.sureKova). /yonetim › Ölçüm "Okutmadan Sonuca Süre": son 7 gün, hedefin altındaki pay (barkod 1 sn, etiket 2 sn). Ölçülmeyen: barkod kamerasının açılıp kodu bulması (kullanıcının nişan alma süresi karışır), Tesseract yolu.

**Değişmez kural:** güven düşükken ya da Google yedeği sürerken ekranda "bulunamadı" sonucu gösterilmez, "doğrulanıyor" yazar. Hızlı gösterilen boş sonucun bir saniye sonra alerjen uyarısına dönmesi kabul edilmez.

## 5. Ölçümler (17.12.2026; ayrıntı ve betikler depo dışında: ~/Documents/Claude_Yedek/umi-yerel-ocr-2026-12-17/RAPOR.md)

Google'a istek atılmadı. Apple Vision bu Mac'te (macOS 27.2) koşuldu; iPhone'da ölçülmedi.

- İçerik listesi, 100 gerçek etiket (Open Food Facts fotoğrafı + OFF'un yayınladığı Google Vision yanıtı; seçim barkod özetine göre, elle değil), 234 bulgu (alerjen + dikkat/uyarı katkı): kaçırılan Google 15, Apple tek okuma 27, Apple 2x2 parçalı okuma 21; karma yol (Apple güveni < 0,80 ise Google) 15, fotoğrafların %14'ü Google'a. Eşik aynı sette seçildi: ayrı setle doğrulanmalı (C-22).
- Besin tablosu, yapay 30 etiket (test/veri/besin_sentetik.json, 225 satır, konumdan kurma): doğru satır Google 115, Apple 135; yanlış renkli etiket Google 2, Apple 0. Apple'ın kutuları `kutu_surum 1` biçimine çevrilince js/besin.js ve js/foto.js değişmeden çalıştı.
- Barkod, yapay 288 kare: ZXing (bugünkü iOS yolu) 236, Apple 252; kare başına ZXing ortalama 88 ms, Apple ortanca 8 ms (bu Mac).
- Apple'ın desteklediği diller (33): en, fr, it, de, es, pt, zh-Hans/Hant, yue, ko, ja, ru, uk, th, vi, ar, tr, id, cs, da, nl, no/nn/nb, ms, pl, ro, sv, fi, hi, mr. Yunanca, İbranice, Bengalce yok: bu alfabelerde Google yedeği ya da ayrı model (C-22 ölçümü isterse).
- **C-22 çok dilli set (17.12.2026, 7 dil; ham çıktı ~/Documents/Claude_Yedek/umi-c22/SONUC_7dil_2026-12-17.txt):** OFF'tan dil başına 100 etiket (ülke araması, SHA-1 sırası, önceki setler hariç), OFF'un yayınladığı Google Vision yanıtı, cihaz okuması uygulamanın Swift çekirdeğiyle (bu Mac). Bulgu = OFF'un referans metinde işaretlediği alerjen sözcükleri + E koduna bağlı katkılar (dilden bağımsız; Umi analizi yalnız tr/en tanır). Kaçırılan bulgu, Google / cihaz / karma (eşik 0,80) — okundu, SONUC dosyası: de 22/24/24, en 20/22/22, fr 44/50/49, it 6/11/11, nl 13/23/23, pt 14/31/27, tr 33/49/46; toplam 700 etiket, 2507 bulgu: 152 / 210 / 202, fotoğrafların %9'u Google'a gitti. **Sonuç: karma yol 7 dilin 7'sinde Google'dan fazla kaçırıyor** (de/en +2, fr/it +5, nl +10, pt/tr +13). Eşik taraması (türetildi, aynı set): 0,90'da %21 Google'a, kaçırılan 188; 0,95'te %32, 178; hepsi Google'a 152. Kaçanların çoğu cihazın yüksek güvenle yanlış okuduğu sözcük ("ksantan" → "kantan"): güven eşiği bu hatayı yakalamıyor. C-04 kabul ölçütü ("karma, Google'dan fazla kaçırmaz") bu sette tutmadı; eşik yükseltmek maliyeti hızla artırıyor. Karar kullanıcıda (YOL_HARITASI C-22). Kalan diller (es, pl, sv, ro, cs, ru, el, hu, bg) OFF görsel sunucusu yanıt vermediği için inmedi; araçlar hazır.
- "Otomatik dil" ayarı Türkçe sette fark yaratmadı, İngilizce sette bir fotoğrafta takıldı: kullanılmaz.

## 6. Mağaza uygulaması (iOS, C-03/C-04/C-18; 17.12.2026)

- Kabuk: `uygulama/` (Capacitor 8). Web dosyaları depo kökünden `www/`'ye kopyalanır (`uygulama/hazirla.mjs`; sw.js'deki çevrimdışı listenin her dosyası olmalı), iOS projesi `npx cap add ios` ile üretilir, Umi'nin parçalarını `uygulama/arac/xcode_ekle.py` bağlar (Swift kaynakları, kök ekran SceneDelegate + storyboard, kamera izni). Komut: `cd uygulama && npm run sync`. Paket kimliği `com.burakkagancan.umi`.
- Yerel okuma: `uygulama/ios-kaynak/YerelOkuma.swift` (Apple Vision; ölçümdeki araçla aynı yol: accurate + dil düzeltmesi, 2x2 parçalı okuma, Worker'ın `kutu_surum 1` biçimi, `guven` = harf ağırlıklı satır güveni), köprü `YerelOkuEklentisi.swift` (`window.Capacitor.Plugins.YerelOku.metinOku/barkodOku`), istemci kuralı `js/yerel_oku.js`.
- Karma kural (js/arayuz_sayfa.js): güven ≥ 0,80 → cihaz metni, Google'a gidilmez; altında → "Okuma doğrulanıyor…" yazar, Google'a gidilir, sonuç Google'ınki; Google yanıt veremezse (tavan, internet) cihaz metni "doğrulanamadı, kontrol edin" notuyla. Köprü hata verirse Google. Web'de köprü yok, akış değişmedi.
- Köprü 10 sn içinde dönmezse Google yolu (YEREL_AYAR.sure; okuyucu kilitlenmez). Vazgeçilen fotoğraf (yeni fotoğraf, çerçeve değişti) Google'a gönderilmez. Yeni fotoğraf okunurken önceki ürünün metni ve sonucu kalkar (web'de de; doğrulama sürerken eski alerjen sonucu görünmesin). Google'la doğrulanamayan cihaz metni topluluk veritabanına gitmez, katkı da sorulmaz (OKU.dogrulanmadi).
- Kırpma önerisi (js/foto.js): cihaz metninde olup kutusu olmayan parça satırları atılacaklar arasında denetlenir (içlerinde alerjen varsa öneri çıkmaz); "fotoğraf zaten liste" oranı kutulu sözcüklere göre.
- Doğrulanamayan cihaz metniyle hiçbir katkı gitmez: engel Worker'a giden her barkod isteğinin geçtiği barkodWorker'da (POST /urun içerik ve /besin tablo); 2. tur Y1'de yalnız içerik korunmuş, besin tablosu yolu açık kalmıştı. Barkod köprüsünün de süresi var (10 sn; dönmezse "okunamadı", elle giriş açık).
- Liste yavaş yüklenince "listeler yüklendi" bilgisi durum satırındaki okuma mesajını (doğrulanamadı uyarısı, tavan, hata) silmez (js/arayuz_ortak.js setSt; web dahil).
- Bozma turu 17.12.2026 (Reality Checker): bulunan B1–B10'dan B1, B2, B4–B10 düzeltildi, gerileme testleri test/arayuz/11_yerel_okuma.js (Y1–Y5), test/foto.js K11, test/yerel_oku.js, uygulama/test/xcode_ekle_test.py; geri alma turunda 11 düzeltmenin 11'i testi düşürdü. B3 (parça kırıntıları görünen metinde) TEKNIK_BORC.md'de. 2. turda B1, B5–B10 kapandı; B2 ve B4'ün kalan yolları (besin tablosu, barkod köprüsü) ve yeni bulgular düzeltildi: geri alma turunda 7 düzeltmenin 7'si testi düşürdü. Doğrulanmadı: iPhone'da soğuk açılışta ilk okuma 10 sn'yi aşıp gereksiz Google'a gidiyor mu (simülatörde 3,7 sn).
- Barkod (js/arayuz_barkod.js barkodCozucu): uygulamada Apple Vision (ZXing ve BarcodeDetector yüklenmez).
- Parça kırıntıları: kenarda kesilen satırları ayıklayan süzgeç 100 gerçek etikette kaçırılan bulguyu 19'dan 23'e çıkardı, eklenmedi (fazla uyarı, kaçırmaktan iyi). Bu yolla 100 etikette kaçırılan: Apple 19, Google 15, karma (0,80) 17, Google'a giden %14 (türetildi: arac/olc_karma.js, uygulamanın yolu: 1800 px JPEG 0,85).
- İlk okuma: Vision modeli ilk çağrıda yüklenir (Mac'te 33 sn, sonra 20–100 ms). Eklenti açılıştan 3 sn sonra arka planda bir boş okuma yapar (hemen başlatınca simülatörde web görünümü yüklenmedi). Simülatörde soğuk açılışta fotoğraftan sonuca 5,3 sn (iPhone'da ölçülmedi; hedef 2 sn, §4).
- Testler: `node test/yerel_oku.js` (kural), `test/kabul/yerel_okuma.js` (kör kabul: köprü ve Worker taklidi), `cd uygulama && npm test` (paket + Swift çekirdeği Mac'te), `npm run simulator` (simülatörde uçtan uca: köprü bulundu, telefonda okundu, Türkçe metin, analiz kartı).
- Analitik (17.12.2026, kullanıcı kararı: ilk mağaza derlemesinden önce Firebase): `@capacitor-firebase/analytics` 8.7.0, IDFA'sız (`capacitor.config.json` AnalyticsWithoutAdIdSupport), Firebase projesi umi-bkc, GA mülkü 570794442, iOS akışı 16573004652 (okundu: Firebase konsolu › Entegrasyonlar). `GoogleService-Info.plist` ve `PrivacyInfo.xcprivacy` `ios-kaynak/`'ta, xcode_ekle.py Resources'a bağlar. Toplama açılışta kapalı (Info.plist FIREBASE_ANALYTICS_COLLECTION_ENABLED, reklam sinyali, reklam ağı kaydı, IDFV kapalı); `js/uygulama_olcum.js` her sayfada ölçüm ayarı (Profilim › Anonim Kullanım Sayımı, GPC/DNT) açıksa `setEnabled(true)` ve ekran adı (etiket_oku, liste, ansiklopedi, yontem), kapalıysa false; ayar kapatılınca `resetAnalyticsData`. Olaylar A-03 noktalarından: `tarama` {tur, kaynak: foto|barkod|barkod_yok|ornek}, `okuma_suresi` {yol, kova}, `barkod_sonuc` {ulke, bulundu}; metin, ürün, barkod, kullanıcı kimliği gitmez. Web'de hiçbir şey yapmaz. Uygulamada ayar açıklamasına `olcum.ayar_metin_uygulama` eklenir. Kabul: `test/kabul/firebase_analitik.js`; paket: `uygulama/test/xcode_ekle_test.py`. GoogleAppMeasurement 12.19.2'nin SPM ikilisi kendi gizlilik manifestini taşımıyor; uygulama manifestinin ProductInteraction/DeviceID satırları ortak şemadan (doğrulanmadı).
- Yayına kalan (C-03): ALLOWED_ORIGIN'e `capacitor://localhost` yazıldı (17.12.2026; canlı OPTIONS 204), uygulama simgesi ve açılış ekranı (bugün Capacitor'ın varsayılanı; D-ACILIS-MARKA), kamera izni metninin çevirisi (InfoPlist.strings; bugün yalnız İngilizce, "çoğu fotoğraf telefonda okunur, okunamayan sunucuya gider, saklanmaz"), imza (App Store kaydı açıldı 17.12.2026: Apple kimliği 6848791138, "Umi: Ingredient Checker"), iPhone'da ölçüm.

## 7. Sınırlar

- Cihaz içi okuma yalnız mağaza uygulamasında; web sürümü Google'la sürer ve tavan (§2) onu sınırlar.
- Canlı kameradan deklanşörsüz okuma (§4.3) henüz yok: uygulama bugün fotoğrafla okur.
- Android: Play Store 23.11.2026 kararıyla bırakıldı; gerekirse karşılığı ML Kit (ölçülmedi).
- OFF'taki referans içerik metni çoğu zaman Google OCR'ından türetilip düzeltilir: §5'teki karşılaştırma Google lehine yanlı olabilir (doğrulanmadı).
