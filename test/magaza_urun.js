// Umi Premium mağaza ürünleri tek kaynaktan (25.12.2026, StoreKit 2 doğrudan; belgeler/mimari/magaza.md). Çalıştır: node test/magaza_urun.js
// 1. uygulama/arac/urunler.json ↔ js/premium.js PREMIUM_AYAR.urun (+ kurucu kademe sayısı) ↔ uygulama/ios-kaynak/MagazaCekirdek.swift ↔
//    uygulama/ios-test/Umi.storekit: aynı altı kimlik, aynı türler (aylık/yıllık abonelik, dört ömür boyu tek seferlik).
// 2. Fiyatlar onaylı (kullanıcı kararı 19.12.2026, 26.12.2026 teyit): urunler.json fiyat_usd, .storekit displayPrice ile aynı; eski
//    yer_tutucu_fiyat_usd alanı yok. Sayfa fiyatı koddan değil mağazanın ürününden gösterir: js/magaza.js'te sabit fiyat yalnız
//    yerel test mağazasında (SAHTE_FIYAT, ?magaza=sahte, localhost).
// 3. RevenueCat kalktı: js/ ve uygulama/ios-kaynak/'ta RevenueCat eklentisi (Capacitor.Plugins.Purchases), anahtarı ya da SDK'sı yok;
//    uygulamanın paket listesinde purchases-capacitor yok; köprü UmiMagaza eklentisi, UmiViewController'da kayıtlı.
const fs=require('fs'),path=require('path'),L=require('./yukle.js');
const R=path.join(__dirname,'..'),oku=p=>fs.readFileSync(path.join(R,p),'utf8');
let hata=0,n=0;const ok=(c,m)=>{n++;if(!c){hata++;console.log('HATA',m)}};
const {PREMIUM_AYAR}=L;

const u=JSON.parse(oku('uygulama/arac/urunler.json'));
const beklenen=[PREMIUM_AYAR.urun.aylik,PREMIUM_AYAR.urun.yillik,...[1,2,3,4].map(k=>PREMIUM_AYAR.urun.omur+k)];
ok(PREMIUM_AYAR.kurucuKademe.length+1===4,'kurucu kademe sayısı + normal fiyat = 4 ömür boyu ürünü (umi_omur_t1..t4)');
const kim=u.urunler.map(x=>x.kimlik);
ok(JSON.stringify(kim)===JSON.stringify(beklenen),'urunler.json kimlikleri premium.js ile aynı: '+kim.join(','));
ok(u.urunler.slice(0,2).every(x=>x.tur==='abonelik')&&u.urunler[0].sure==='P1M'&&u.urunler[1].sure==='P1Y','aylık P1M, yıllık P1Y abonelik');
ok(u.urunler.slice(2).every(x=>x.tur==='tek_sefer'),'ömür boyu ürünleri tek seferlik');
ok(u.urunler.every(x=>!('yer_tutucu_fiyat_usd' in x)&&/^\d+\.\d\d$/.test(x.fiyat_usd||'')),'urunler.json: her üründe fiyat_usd, yer tutucu alan yok');
ok(/19\.12\.2026/.test(u._not)&&/App Store Connect'e henüz yazılmadı/.test(u._not),'urunler.json notu onayın tarihini ve mağazaya yazılmadığını söylüyor');

const sw=oku('uygulama/ios-kaynak/MagazaCekirdek.swift');
const deger=ad=>(sw.match(new RegExp('static let '+ad+' = "([^"]+)"'))||[])[1];
const omurSw=JSON.parse((sw.match(/static let omurler = (\[[^\]]*\])/)||[,'[]'])[1]);
ok(JSON.stringify([deger('aylik'),deger('yillik'),...omurSw])===JSON.stringify(beklenen),'MagazaCekirdek.swift kimlikleri aynı: '+[deger('aylik'),deger('yillik'),...omurSw].join(','));

const sk=JSON.parse(oku('uygulama/ios-test/Umi.storekit'));
const skUrun=[...sk.subscriptionGroups.flatMap(g=>g.subscriptions),...sk.products];
ok(JSON.stringify(skUrun.map(x=>x.productID).sort())===JSON.stringify(beklenen.slice().sort()),'Umi.storekit ürünleri aynı altı kimlik');
ok(skUrun.every(x=>u.urunler.some(y=>y.kimlik===x.productID&&y.fiyat_usd===x.displayPrice)),'Umi.storekit fiyatları urunler.json fiyat_usd ile aynı');
ok(sk.subscriptionGroups.length===1&&sk.subscriptionGroups[0].subscriptions.length===2,'tek abonelik grubu (aylık ve yıllık aynı grupta: biri ötekinin yerine geçer, iki kez ücret yok)');

const mg=oku('js/magaza.js');
const mgKod=mg.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'');  // yorumda "RevenueCat yok" yazabilir
ok(!/RevenueCat|Plugins\.Purchases|rcAnahtar|purchasePackage|getOfferings/.test(mgKod),'js/magaza.js RevenueCat kullanmıyor');
ok(/Plugins\.UmiMagaza/.test(mg),'js/magaza.js UmiMagaza köprüsünü kullanıyor');
// Fiyat biçimi: simge önde ya da arkada ($2.49, 2,49 €, ₺12,99, 12.99 USD, 49,99 TL). Bozma turu 25.12 B5: yalnız "12,99 $" yakalanıyordu
const FIYAT_RE=/(?:[$€£₺¥]\s?\d+[.,]\d\d|\d+[.,]\d\d\s?(?:[$€£₺¥]|TL|USD|EUR|TRY)(?![A-Za-z]))/g;
const fiyatSay=x=>(String(x).match(FIYAT_RE)||[]).length;
const sahteBlok=(mg.match(/SAHTE_FIYAT=\{[^}]*\}/)||[''])[0];
ok(sahteBlok&&fiyatSay(mg)===fiyatSay(sahteBlok),'js/magaza.js: sabit fiyat yalnız SAHTE_FIYAT içinde ('+fiyatSay(mg)+' / '+fiyatSay(sahteBlok)+')');
for(const f of ['js/arayuz_premium.js','js/premium.js','uygulama/ios-kaynak/Magaza.swift','uygulama/ios-kaynak/MagazaEklentisi.swift','uygulama/ios-kaynak/MagazaCekirdek.swift'])
  ok(fiyatSay(oku(f))===0,f+': sabit fiyat yok');
for(const d of ['tr','en']){const j=JSON.parse(oku('i18n/'+d+'.json'));const k=Object.keys(j).filter(x=>/^prem\./.test(x)&&fiyatSay(j[x]));ok(!k.length,'i18n/'+d+'.json prem.* metninde sabit fiyat yok '+k.join(','))}
ok(['$2.49','2,49 €','₺12,99','12.99 USD','49,99 TL','9,99 $'].every(x=>fiyatSay(x)===1)&&['v2.49','12.99USDx','1.5 $'].every(x=>fiyatSay(x)===0),'fiyat deseni öz sınaması');
const ios=fs.readdirSync(path.join(R,'uygulama/ios-kaynak')).filter(f=>f.endsWith('.swift')).map(f=>oku('uygulama/ios-kaynak/'+f)).join('\n');
ok(!/import RevenueCat|import Purchases|Purchases\.shared/.test(ios),'ios-kaynak RevenueCat kullanmıyor');
ok(/registerPluginInstance\(MagazaEklentisi\(\)\)/.test(oku('uygulama/ios-kaynak/UmiViewController.swift')),'MagazaEklentisi UmiViewController\'da kayıtlı');
ok(/jsName = "UmiMagaza"/.test(oku('uygulama/ios-kaynak/MagazaEklentisi.swift')),'eklentinin JavaScript adı UmiMagaza');
const pk=JSON.parse(oku('uygulama/package.json'));
ok(!Object.keys({...pk.dependencies,...pk.devDependencies}).some(d=>/purchases|revenuecat/i.test(d)),'uygulama paketlerinde RevenueCat yok');
const kp=JSON.parse(oku('uygulama/yayin_kapisi.json'));
ok(!kp.ozellikler.sdk.some(s=>/RevenueCat/i.test(s)),'yayın kapısı: RevenueCat SDK yok');
// satin_alma/abonelik mağazada ürün açılana dek false (mağaza metni 19 dilde "satın alma yok" diyor; test/magaza_metinleri.py).
// Açıldığı gün kurucu sayacının beslendiği de yayın kapısında denenmeli: StoreKit doğrudan, RevenueCat webhook'u yok (belgeler/mimari/magaza.md §2)
ok(kp.ozellikler.satin_alma===kp.ozellikler.abonelik,'yayın kapısı: satın alma ve abonelik birlikte açılır (aynı satış ekranı)');
ok(!kp.ozellikler.satin_alma||(kp.kod_sartlari||[]).some(k=>k.kod==='L-KURUCU-SAYAC'&&/\/kurucu\/apple/.test(k.desen)),'yayın kapısı: satın alma açıksa L-KURUCU-SAYAC şartı var (/kurucu/apple)');

console.log(`magaza_urun: ${n-hata}/${n} geçti`);
process.exit(hata?1:0);
