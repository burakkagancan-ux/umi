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

## 4. Hız (C-21)

Rakiplerin hızı cihaz içi barkod okuyucu ve hazır kayıttan gösterimden geliyor (Lupa APK'sı: ML Kit barkod, yerel önbellek; belgeler/rakipler/lupa.md). Hedefler (seçildi, doğrulanmadı): okutmadan sonuca barkodda 1 sn, etikette 2 sn altı.

1. Cihaz içi barkod (uygulamada Apple Vision; ölçüm §5).
2. Önce yerel kayıt; ağ kaynakları sırayla değil aynı anda sorulur, öncelik sırası korunur.
3. Deklanşörsüz etiket okuma: canlı kameradan kareler (uygulamada).
4. Aşamalı gösterim: uyarılar ve alerjenler önce, ayrıntılar sonra.
5. Süre ölçümü: "okutmadan sonuca" süresi anonim, kovalı sayılır (A-03 ölçümüne yeni anahtar); hedefi aşan değişiklik yayına girmez.

**Değişmez kural:** güven düşükken ya da Google yedeği sürerken ekranda "bulunamadı" sonucu gösterilmez, "doğrulanıyor" yazar. Hızlı gösterilen boş sonucun bir saniye sonra alerjen uyarısına dönmesi kabul edilmez.

## 5. Ölçümler (17.12.2026; ayrıntı ve betikler depo dışında: ~/Documents/Claude_Yedek/umi-yerel-ocr-2026-12-17/RAPOR.md)

Google'a istek atılmadı. Apple Vision bu Mac'te (macOS 27.2) koşuldu; iPhone'da ölçülmedi.

- İçerik listesi, 100 gerçek etiket (Open Food Facts fotoğrafı + OFF'un yayınladığı Google Vision yanıtı; seçim barkod özetine göre, elle değil), 234 bulgu (alerjen + dikkat/uyarı katkı): kaçırılan Google 15, Apple tek okuma 27, Apple 2x2 parçalı okuma 21; karma yol (Apple güveni < 0,80 ise Google) 15, fotoğrafların %14'ü Google'a. Eşik aynı sette seçildi: ayrı setle doğrulanmalı (C-22).
- Besin tablosu, yapay 30 etiket (test/veri/besin_sentetik.json, 225 satır, konumdan kurma): doğru satır Google 115, Apple 135; yanlış renkli etiket Google 2, Apple 0. Apple'ın kutuları `kutu_surum 1` biçimine çevrilince js/besin.js ve js/foto.js değişmeden çalıştı.
- Barkod, yapay 288 kare: ZXing (bugünkü iOS yolu) 236, Apple 252; kare başına ZXing ortalama 88 ms, Apple ortanca 8 ms (bu Mac).
- Apple'ın desteklediği diller (33): en, fr, it, de, es, pt, zh-Hans/Hant, yue, ko, ja, ru, uk, th, vi, ar, tr, id, cs, da, nl, no/nn/nb, ms, pl, ro, sv, fi, hi, mr. Yunanca, İbranice, Bengalce yok: bu alfabelerde Google yedeği ya da ayrı model (C-22 ölçümü isterse).
- "Otomatik dil" ayarı Türkçe sette fark yaratmadı, İngilizce sette bir fotoğrafta takıldı: kullanılmaz.

## 6. Sınırlar

- Cihaz içi okuma yalnız mağaza uygulamasında; web sürümü Google'la sürer ve tavan (§2) onu sınırlar.
- Android: Play Store 23.11.2026 kararıyla bırakıldı; gerekirse karşılığı ML Kit (ölçülmedi).
- OFF'taki referans içerik metni çoğu zaman Google OCR'ından türetilip düzeltilir: §5'teki karşılaştırma Google lehine yanlı olabilir (doğrulanmadı).
