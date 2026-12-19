# Rakip fiyatları ve Umi Premium fiyat önerisi (18.12.2026)

Kullanıcı isteği: "rakiplerden bir tık ucuz olsun; Intona'daki gibi ilk 100'e şu kadar, 1000'e bu kadar". Fiyatlar kullanıcı onayından sonra App Store Connect'te açılır; uygulama mağazanın yerel fiyat metnini gösterir (kodda fiyat yok, js/premium.js yalnız ürün kimlikleri).

## Rakipler (okundu: ABD App Store sayfası "In-App Purchases" bölümü, 18.12.2026)

| Uygulama | Kapsam | Ücretli katman ve fiyatlar (ABD) | Kaynak |
|---|---|---|---|
| Yuka | gıda + kozmetik | Premium Member 10 / 15 / 20 $ (yıllık, öde-istediğin-kadar) | apps.apple.com/us/app/id1092799236 |
| INCI Beauty | kozmetik | Premium (1 year) 14,99 $ | apps.apple.com/us/app/id1276113963 |
| Think Dirty | kozmetik | Premium 2,99–3,99 $ (aylık), 27,99–29,99 $ (yıllık); All Access 6,49–8,99 $ aylık, 48,99 $ yıllık; ömür boyu "Clean Beauty Boss" 199 $ | apps.apple.com/us/app/id687176839 |
| Fig | gıda (diyet/alerji filtreleri, çoklu profil "Multiple Figs") | Fig+ aylık 5,99–7,49 $, yıllık 34,99–69,99 $ | apps.apple.com/app/id1564434726 |
| Lupa | gıda, yalnız Türkiye | Premium 49,99 TL/ay | belgeler/rakipler/lupa.md (20.10.2026) |

Not: Aynı ürünün birden çok fiyatı mağazada eski/yeni ya da denemeli fiyat basamaklarıdır; sayfa hangisinin bugün satıldığını ayırmıyor (doğrulanmadı).

## Onaylanan fiyatlar (kullanıcı kararı 19.12.2026)

Aylık 2,49 $, yıllık 12,99 $ ve kurucu kademeleri 1–3 (9,99 / 19,99 / 24,99 $) aşağıdaki öneriyle aynen onaylandı. Normal ömür boyu fiyatı (umi_omur_t4, kurucu kademeleri dolduktan sonra) **49,99 $** oldu; önerilen 29,99 $ değil. Aynı karar: aile profilleri yalnızca Premium açıkken kullanılır (belgeler/mimari/etiket_oku.md, Aile).

## Öneri (18.12.2026; seçildi; doğrulanmadı: satış verisi yok)

| Ürün | Kimlik | ABD fiyatı | Gerekçe (türetildi: yukarıdaki tablodan) |
|---|---|---|---|
| Aylık | umi_premium_aylik | 2,49 $ | Think Dirty Premium'un en ucuzu 2,99 $, Fig 5,99 $: bir basamak altı |
| Yıllık | umi_premium_yillik | 12,99 $ | INCI 14,99 $, Yuka'nın orta basamağı 15 $, Think Dirty 27,99 $, Fig 34,99 $+: hepsinin altında; Yuka'nın en düşük basamağı 10 $'ın üstünde (Umi üç tür + aile) |
| Ömür boyu, kurucu 1 (ilk 100) | umi_omur_t1 | 9,99 $ | Yıllıktan ucuz: ilk alıcıya güçlü neden (Intona t1 düzeni) |
| Ömür boyu, kurucu 2 (sonraki 1000) | umi_omur_t2 | 19,99 $ | ~1,5 yıllık |
| Ömür boyu, kurucu 3 (sonraki 5000) | umi_omur_t3 | 24,99 $ | ~2 yıllık |
| Ömür boyu, normal (sonra) | umi_omur_t4 | 29,99 $ (onaylanan: 49,99 $) | ~2,3 yıllık (fiyat değerlendirmesi 25.11.2026: Intona'nın 1,33 katı düşük bulunmuştu); Think Dirty ömür boyu 199 $ |

- Aile ayrı katman değil, Premium'un içinde (kullanıcı listesi 18.12.2026); FIYAT_DEGERLENDIRMESI_2026-11-25.md'deki "Aile yıllık 39,99 $ ayrı katman" önerisinin yerine.
- Yıllıkta 7 gün ücretsiz deneme önerilir (Fig ve Think Dirty'de deneme var; Breathsail önerisiyle aynı).
- Bölge fiyatı: Intona'nın 4 bölge kademesi (tuner/tool/play_products.py) App Store Connect'te elle ya da betikle; TR "C" kademesi Lupa'nın 49,99 TL/ay'ının altında kalır.
