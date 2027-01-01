// Android kabuğunun, cihazsız çalıştırılamayan bağları: kural sınıfları doğru yerde kullanılıyor mu?   node uygulama/test/android_kabuk_test.mjs
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
const oku = y => readFileSync(fileURLToPath(new URL('../android/app/src/main/' + y, import.meta.url)), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
const J = 'java/com/burakkagancan/umi/', hata = []; let n = 0;
const ol = (ad, k) => { n++; if (!k) hata.push(ad); };
const manifest = oku('AndroidManifest.xml'), ana = oku(J + 'MainActivity.java'), satis = oku(J + 'MagazaEklentisi.java'), izin = oku(J + 'FirebaseIzinEklentisi.java'), okuma = oku(J + 'YerelOkuEklentisi.java');
const govde = (kaynak, imza) => { const i = kaynak.indexOf(imza); if (i < 0) return ''; let d = 0, j = kaynak.indexOf('{', i); const b = j; do { d += kaynak[j] === '{' ? 1 : kaynak[j] === '}' ? -1 : 0; j++; } while (d && j < kaynak.length); return kaynak.slice(b, j); };
// yazı boyu ayarı değişince bölüm yeniden başlamaz; sınır hem açılışta hem ayar değişince uygulanır
ol('manifest: fontScale configChanges içinde', /<activity[^>]*android:configChanges="[^"]*\bfontScale\b[^"]*"/.test(manifest));
// ödeme sırasında banka uygulamasına geçilir: singleTask'ta dönüşte alım iptal olabilir
ol('manifest: açılış kipi singleTop', (manifest.match(/android:launchMode="\w+"/g) || []).join() === 'android:launchMode="singleTop"');
ol('yazı sınırı sayfa görünümüne uygulanır', /setTextZoom\(\s*YaziOlcegi\.yuzde\(\s*\w+\.fontScale\s*\)\s*\)/.test(govde(ana, 'void yaziBoyu(')));
ol('yazı sınırı açılışta uygulanır', /yaziBoyu\(/.test(govde(ana, 'void onCreate(')));
ol('yazı sınırı ayar değişince uygulanır', /yaziBoyu\(/.test(govde(ana, 'void onConfigurationChanged(')));
// geri tuşu: önce sayfanın kendisi, sonra geçmiş, en son arka plan; uygulama kapanmaz
const geri = govde(ana, 'void handleOnBackPressed(');
ol('geri tuşu sayfadaki uygulamaGeri işlevine sorar', /GERI = "typeof uygulamaGeri==='function'&&uygulamaGeri\(\)===true"/.test(ana) && /evaluateJavascript\(\s*GERI/.test(geri));
ol('geri tuşu sırası: sayfa, geçmiş, arka plan', /"true"\.equals\(sonuc\)\) return;[\s\S]*canGoBack\(\)\) web\.goBack\(\);\s*else moveTaskToBack\(true\)/.test(geri));
// ölçüm: Firebase kendiliğinden başlamaz, yalnız sayfa izin alıp istediğinde başlar
ol('manifest: FirebaseInitProvider çıkarılır', /<provider[^>]*com\.google\.firebase\.provider\.FirebaseInitProvider[^>]*tools:node="remove"/.test(manifest));
ol('manifest: toplama kapalı doğar', /firebase_analytics_collection_enabled"\s+android:value="false"/.test(manifest));
ol('Firebase yalnız baslat() içinde kurulur', govde(izin, 'void baslat(').includes('initializeApp') && izin.split('initializeApp').length === 2 && ![ana, satis, okuma].some(k => k.includes('FirebaseApp')));
// canlı barkod: izin bildirilmezse web görünümü kamerayı hiç açmaz; kamerasız cihaz da kurabilir
ol('manifest: kamera izni bildirilir, kamera şart değil', /<uses-permission android:name="android.permission.CAMERA" \/>/.test(manifest) && /hardware\.camera"\s+android:required="false"/.test(manifest));
const krom = oku(J + 'UmiKrom.java');
ol('ileti ve onay kutusu uygulamanın dilinde, yanıtsız kalmaz', ['Alert', 'Confirm'].every((a) => { const g = govde(krom, `boolean onJs${a}(`); return g.includes('android.R.string.ok') && g.includes('setOnCancelListener') && /sonuc\.confirm\(\)/.test(g) && /return true;/.test(g); }));
ol('izin reddi sayfaya söylenir', /setWebChromeClient\(new UmiKrom\(bridge\)\)/.test(govde(ana, 'void onCreate(')) && /typeof kameraIzniYaz==='function'&&kameraIzniYaz\(\)/.test(krom) && govde(krom, 'boolean onShowFileChooser(').includes('IZIN_YOK'));
ol('onay kutusunun düğmeleri sistem dilinde', /android\.R\.string\.ok/.test(krom) && /android\.R\.string\.cancel/.test(krom));
ol('paylaşılan dosyanın klasörü sağlayıcıda', /<cache-path[^>]*path="paylas\/"/.test(oku('res/xml/file_paths.xml')) && oku(J + 'DosyaEklentisi.java').includes('getCacheDir(), "paylas"'));
// eklentiler: kayıtlı ve sayfanın bildiği adla
for (const [sinif, ad, kaynak] of [['DosyaEklentisi', 'UmiDosya', oku(J + 'DosyaEklentisi.java')], ['YerelOkuEklentisi', 'YerelOku', okuma], ['MagazaEklentisi', 'UmiMagaza', satis], ['FirebaseIzinEklentisi', 'FirebaseIzin', izin]]) {
  const b = govde(ana, 'void onCreate('), i = b.indexOf(`registerPlugin(${sinif}.class)`);
  ol(`${ad} köprü kurulmadan önce kayıtlı`, i > 0 && i < b.indexOf('super.onCreate') && kaynak.includes(`@CapacitorPlugin(name = "${ad}"`));
}
// ödeme ekranı bir kez açılır; süre dolduktan sonra gelen ürün yanıtı ekran açmaz, açık ekranı süre kapatmaz
const al = govde(satis, 'void satinAl('), ac = govde(satis, 'void odemeyiAc(');
ol('ödeme ekranı tek yerden açılır', ac.includes('launchBillingFlow') && satis.split('launchBillingFlow').length === 2);
ol('açıldı bilgisi ekrandan önce yazılır', ac.indexOf('odemeAcildi = true') > 0 && ac.indexOf('odemeAcildi = true') < ac.indexOf('launchBillingFlow'));
ol('açılmış ödeme süreyle düşürülmez', /hata = \(\) -> \{ if \(satinAlma == call && !odemeAcildi\)/.test(al));
ol('yanıtsız mağaza süreyle biter', /postDelayed\(\s*hata\s*,\s*SURE_MS\s*\)/.test(al));
ol('öne dönüşte hesap yalnız ödeme açıldıysa okunur', /odemeAcildi/.test(govde(satis, 'void handleOnResume(')));
hata.forEach(h => console.error('KALDI  ' + h)); console.log(`android_kabuk_test: ${n - hata.length}/${n} geçti`); process.exit(hata.length ? 1 : 0);
