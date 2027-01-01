# OCR Worker

`ocr.html`'den gelen fotoğrafı Google Cloud Vision'a gönderip okunan metni döndüren Cloudflare Worker'ı.
Adres: https://inapp-ocr-3a8f.burakkagancan.workers.dev

İstek: `POST /` gövde `{image: <base64>}` → `{text}`. Gövdede `kutu: true` varsa (21.10.2026, A-02 / O-27) yanıta ilk sayfanın sözcük kutuları da eklenir: `boyut: [genişlik, yükseklik]`, `kutu_surum: 1`, `kutu: [[sözcük, x0, y0, x1, y1, x2, y2, x3, y3, blok, satır_sonu], …]` (Vision'ın okuma sırası; köşeler yazının sol üstünden saat yönünde, fotoğraf dönükse yazının yönü x0,y0 → x1,y1 vektöründen bulunur; blok = Vision bloğunun sırası; satır_sonu 1 = sözcükten sonra satır biter). En çok 3.000 sözcük (yanıt en kötü ~330 KB, yoğun etikette ~80 KB), aşılırsa `kutu_kesik: true`; yeni alan eklenirse sona eklenir ve `kutu_surum` artar. Kutu çıkarılırken beklenmeyen hata okunan metni düşürmez: `{text, kutu_hata: true}` ve `kutu_hata` kayıt satırı. Vision'a giden istek aynıdır, ek maliyet yok.

Hata yanıtı: `{error: "Türkçe açıklama", kod}`. `kod`: `sik` (429, ağın dakikalık sınırı), `yogun` (429, ortak sınır ya da Google kotası), `buyuk` (413), `bicim` (400/415), `sure` (504), `gecici` (500/502/503), `tavan` (503, aylık tavan), `gun` (503, günlük tavan), `kisi` (429, ağın günlük sınırı), `koken` (403). Google'ın ham hata iletisi yanıta girmez, `vision_hata` kayıt satırına yazılır.

## Korumalar
- **İstek sınırı:** ağ başına (IPv4 adresi, IPv6 /64) dakikada 6, toplamda dakikada 30 okuma (Cloudflare konumu başına; yaklaşık sayım). Aşınca 429 ve Türkçe mesaj. Toplam sınırı yalnız Google'a gidecek istek harcar.
- **Günlük sınırlar (`wrangler.toml` [vars]):** Google'a giden okuma ağ başına günde 10 (`OCR_AG_GUN`), IPv6'da ayrıca /48 bloğu başına 30 (`OCR_BLOK_GUN`), bütün kullanıcılar için 100 (`OCR_GUN_TAVAN`), ayda 1000 (`OCR_AY_TAVAN`). 30 ve 100 seçildi, ölçülmedi (kullanıcı kararı 28.12.2026). Ağ ve blok sınırı `KATKI_TUZ` ister.
- **Köken denetimi:** Yalnızca `ALLOWED_ORIGIN` adresleri kabul edilir (virgülle birden çok adres yazılabilir; panelde tanımlı). Android uygulamasının adresi `https://localhost` buna ek olarak kodda sabittir (`ANDROID_KOKEN`; test `worker/test_koken.mjs`).
- **Boyut ve biçim:** En fazla ~4 MB; yalnızca JPEG, PNG, WebP. Bütün POST uçlarında gövde sayılarak okunur (`src/govde.js`); `Content-Length` olmasa ya da yanlış olsa da sınır aşılınca okuma kesilir, 413.
- **Hata kaydı (15.10.2026):** Workers Logs açık, ama yalnızca Worker'ın kendi `kayit()` satırları yazılır: olay adı (ör. `vision_hata`, `vision_kota`, `vision_zaman_asimi`, `vision_bozuk_yanit`, `vision_ulasilamadi`, `off_hata`, `sinir_ip`, `sinir_genel`, `sinir_barkod`, `yonetim_yetkisiz`, `kutu_hata`, `beklenmeyen`) ve en çok 200 karakter ayrıntı. IP, fotoğraf, okunan metin, barkod ve katkıcı kimliği yazılmaz (`worker/test.mjs` denetler). İstek kayıtları (`invocation_logs`, IP ve başlık içerir) `wrangler.toml`'da kapalı. Görmek için: panel → Workers & Pages → `inapp-ocr-3a8f` → Observability → Logs. Ücretsiz planda günde 200.000 satıra kadar, 3 gün saklanır.
- **Yakalanmayan hata:** (ör. D1 kesintisi) Cloudflare'in CORS'suz hata sayfası yerine JSON 500 döner ve `beklenmeyen` satırı yazılır (yolun yalnızca ilk parçası, ör. `/urun`).
- **Zaman aşımı:** Vision 20 saniyede yanıt vermezse istek kesilir (504 `sure`). Open Food Facts 3 saniye; yanıt veremezse ve ürün başka yerde de bulunamazsa 503 `off_hata`, önbelleğe yazılmaz.
- **Paylaşım sayıları:** `GET /sayac` yalnız `Authorization: Bearer <YONETIM_ANAHTARI>` ile; yoksa 401 ve KV okunmaz.
- **Topluluk doğrulaması (19.10.2026):** Katkıcı kimliğini cihaz kendisi ürettiği için tek başına "farklı kişi"yi kanıtlamaz. Her içerik katkısı ve besin tablosuyla bir *iz* saklanır: gizli `KATKI_TUZ` anahtarıyla IP (IPv6'da ilk 64 bit) + barkoddan türetilen 16 haneli özet. IP saklanmaz; iz barkoda özgüdür. Aynı izden iki katkı birbirini doğrulamaz, bir barkoda aynı izden en çok 2 katkı/tablo girer; aynı kimlik bir barkodda tek satırdır. `KATKI_TUZ` panelde Secret olarak tanımlanmazsa iz yazılmaz.

## Dağıtım (Cloudflare Workers Builds)
1. Cloudflare paneli → Workers & Pages → `inapp-ocr-3a8f` → Settings → Builds → **Connect**.
2. GitHub'ı bağla, `burakkagancan-ux/umi` deposunu seç. Dal: `main`. **Root directory: `worker`**. Deploy command: `npx wrangler deploy` (varsayılan).
3. Varsa "Build watch paths" alanına `worker/*` ve `js/*` yaz (Worker `js/` altındaki ortak modülleri içe aktarır; yalnız `worker/*` yazılırsa oradaki değişiklik dağıtılmaz); böylece günlük veri güncellemeleri gereksiz dağıtım tetiklemez.
4. `VISION_KEY` ve `ALLOWED_ORIGIN` panelde kalır, dağıtım onları silmez (`keep_vars = true`).

`wrangler.toml` içindeki `name`, paneldeki Worker adıyla aynı olmalıdır.

## Test
`node worker/test.mjs` — Vision ve istek sınırı taklit edilerek denenir (sözcük kutuları dahil).
`node worker/test_saglamlik.mjs` — üst kaynak hataları, süreler, sınır sırası, gövde sınırı, hata kodları (D1 yerine gerçek SQLite).
`node worker/test_topluluk.mjs` — topluluk uç noktaları (/aranan, /topluluk), barkoda bağlı besin tablosu (/besin), katkı izi ve sayaçlar (yarıda kalan kurulum dahil), D1 yerine gerçek SQLite ile (Node 22.13+).
`node worker/test_yonetim.mjs` — yönetim sayfası: listeler, silme, İşlem Kaydı ve geri alma, sayaç farkları.

## Veritabanını geri yükleme (D1 Time Travel)
D1 son 7 günün (ücretsiz plan) her anına geri dönebilir; ayrıca kurmak gerekmez. Geri yükleme veritabanının tamamının üzerine yazar
(o andan sonraki bütün katkılar gider), bu yüzden tek satır için yönetim sayfasındaki İşlem Kaydı → Geri Al kullanılır.
```
npx wrangler d1 time-travel info tagsis-urunler --timestamp=<unix saniye>      # o anın yer imi
npx wrangler d1 time-travel restore tagsis-urunler --timestamp=<unix saniye>   # çıktıdaki eski yer imiyle geri alınabilir
```

## Ek güvence (kod dışı)
Google Cloud Console → APIs & Services → Cloud Vision API → Quotas → "Requests per minute" değerini düşürmek, Worker atlatılsa bile harcamaya üst sınır koyar.
