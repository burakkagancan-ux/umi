# Umi: App Review notu

Sürüm: 1.0. Mağazaya giden metin aşağıdaki ilk ``` bloğudur (ortak sayfa motoru `asc_sayfa.py` yazar); blok dışı satırlar depo notudur. Sınır 4000 bayt.

Koddaki dayanaklar (okundu 29.12.2026): ekran adları `i18n/en.json`; günlük ücretsiz hak `js/premium.js` `gunlukHak`; ürünler `uygulama/arac/urunler.json`; satış ekranı `js/arayuz_premium.js`; izinler `uygulama/arac/xcode_ekle.py`; veri akışı `belgeler/mimari/okuma.md` ve `barkod_worker.md`; toplanan veri `uygulama/ios-kaynak/PrivacyInfo.xcprivacy`.

```
Umi reads the ingredient list on food, cosmetics and cleaning products and explains each ingredient with its official source. People choose allergens and preferences; Umi marks matches in the list. It gives no score and never says a product is safe.

NO ACCOUNT
There is no sign-in, so no demo account is needed.

QUICK TOUR
1. Read Label tab > Paste text. Try: Ingredients: sugar, wheat flour, palm oil, skimmed milk powder, emulsifier (soy lecithin), E471, colour E102
2. Or Take photo / From gallery with any ingredient list, or Scan barcode (the number can also be typed; try 3017620422003).
3. My Profile: choose for example Milk. The result now shows an alert.
- Compare: two products side by side. Encyclopedia tab: additives and ingredients with sources.
The interface is in English and Turkish.

IN-APP PURCHASES (UMI PREMIUM)
Scanning, all warnings and their sources are always free. Premium adds family profiles and removes the daily limit (5 comparisons and 5 history views per product type). All six products unlock the same thing:
- umi_premium_aylik: auto-renewable, 1 month; umi_premium_yillik: auto-renewable, 1 year. No free trial.
- umi_omur_t1, t2, t3, t4: non-consumable, lifetime. They are the same product at four price steps: the first buyers pay the founder price (t1), later buyers t2, then t3, then the regular price t4. The app shows only the step that is on sale now, so only one lifetime product is visible at a time.
Where: My Profile > Umi Premium. The screen has the prices, Restore purchases, Terms of Use and Privacy Policy.
Our server counts lifetime purchases through App Store Server Notifications to choose the step. No personal data is used.

PERMISSIONS
Camera: only for the ingredient list and the barcode. Add to Photos: only when Save Image is chosen while sharing. No location or notification permission.

EXTERNAL SERVICES
- Text recognition runs on the device (Apple Vision). Only if the text cannot be read reliably, the photo goes through our server to Google Cloud Vision; it is not stored.
- Barcode number: our server looks it up in our own list, then in Open Food Facts, Open Beauty Facts and Open Products Facts.
- Google Analytics for Firebase only after the user agrees (off by default; My Profile > Settings). Our server also counts anonymous daily totals, which can be turned off there.
- StoreKit. No ads, no tracking.

CONTENT ADDED BY USERS
If a barcode is not found, the user may save the ingredient text read from the label for other users. This is optional. Only ingredient text and nutrition values can be added: no photos, names, comments or messages, and there is no feed or profile page. An entry is shown only to people who look up the same barcode. It is marked as verified only after a second independent contribution, the number of contributions is limited, and we can remove any entry. Problems can be reported to hello@littlehazelnut.com (Support page).

HEALTH INFORMATION
Umi is for information only and is not a medical device. It does not diagnose or recommend treatment; the app says so and tells people to check the label and ask their doctor. Statements link to their source (EU regulations, EFSA, CosIng, WHO); information not yet checked against a source is marked as such. My Profile can show body mass index from height and weight typed by the user; it stays on the device.

REGIONS
Information about local rules and the poison control line follows the country chosen in the app. Everything else is the same everywhere.
```
