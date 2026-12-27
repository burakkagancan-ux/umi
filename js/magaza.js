/* Mağaza köprüsü (Umi Premium; 18.12.2026, 25.12.2026'dan beri StoreKit 2 doğrudan). Klasik betik; arayuz_ortak.js'ten sonra, arayuz_premium.js'ten önce.
   Üç arka uç, aynı arayüz (magazaTeklifler, magazaAl, magazaGeriYukle, magazaYenile):
   - iOS uygulaması: Umi'nin kendi Capacitor eklentisi Capacitor.Plugins.UmiMagaza (uygulama/ios-kaynak/MagazaEklentisi.swift, Magaza.swift;
     StoreKit 2, RevenueCat yok, sunucu yok). Sözleşme ve kararlar belgeler/mimari/magaza.md. Hak cihazda Apple imzalı işlemden okunur,
     cihaz deposuna ("premium") yazılır ve her açılışta köprüden yenilenir; köprü yanıt vermez ya da reddederse (ağsız açılış) son kayıt kalır.
     Fiyat metni mağazanın ürününden (Product.displayPrice): kodda fiyat yok. Geri yükleme Swift'te AppStore.sync() + hak okuma.
   - Web: mağaza yok. Satın alma ekranı "Satın alma Umi'nin iOS uygulamasında yapılır." der, Devam et devre dışı.
   - Test: yalnız localhost'ta ?magaza=sahte (aynı sekmede gezinmede korunur, sessionStorage). Satın alma anında tamamlanır; geri yükleme
     bu cihazda daha önce sahte alınanı ("magaza_sahte") getirir. Gerçek sitede ve uygulamada parametre etkisizdir.
   Kurucu sayacı (ömür boyu kademeleri): Worker GET /kurucu → {"satilan":N}. Okunamazsa ve önceden okunmuşu yoksa sayı yok sayılır:
   satın alma ekranı kurucu satırı yazmaz ve normal (son kademe) ömür boyu fiyatını satar (uydurma sayı yok; Intona FounderCounter). */
var MAGAZA_AYAR={
  kurucuYol:"/kurucu"
};
/* Test bayrağı: adreste ?ad=değer varsa oturum boyunca hatırlanır (aynı sekmede sayfa değişince de geçerli) */
function testBayrak(ad){
  var v=null;
  try{v=new URLSearchParams(location.search).get(ad)}catch(e){}
  try{if(v!=null)sessionStorage.setItem("umi_"+ad,v);else v=sessionStorage.getItem("umi_"+ad)}catch(e){}
  return v;
}
/* Test bayrakları yalnız yerel geliştirme sunucusunda (http/https + localhost) geçerli: canlı sitede ?ornek=1 / ?magaza=sahte işe yaramaz
   (bozma turu D5). iOS uygulamasının adresi de capacitor://localhost'tur; orada da kapalı (denetim IOS-07, 22.12.2026: mağaza derlemesinde
   sahte mağaza bayrağıyla ücretsiz Premium açılabiliyordu). Köprü hata verirse kapı kapalı kalır. test/kabuk.js */
function yerelTest(){
  try{var C=window.Capacitor;if(C&&C.isNativePlatform&&C.isNativePlatform())return false}catch(e){return false}
  return /^https?:$/.test(location.protocol)&&/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
}
function magazaSahte(){return yerelTest()&&testBayrak("magaza")==="sahte"}
function magazaEklenti(){try{var C=window.Capacitor;return C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins&&C.Plugins.UmiMagaza||null}catch(e){return null}}
/* Satın alma yapılabilir mi (iOS uygulaması, ya da test) */
function magazaVar(){return magazaSahte()||!!magazaEklenti()}

/* Köprünün hakkı {urun, plan, bitis, yenile} → Premium durumu {plan, bitis, yenile, urun, kaynak:"appstore"} ya da null.
   Plan ürün kimliğinden yeniden çıkarılır (PREMIUM_AYAR.urun); tanınmayan ürün, bitişi olmayan abonelik null. */
function magazaDurum(h){
  if(!h||typeof h!=="object"||typeof h.urun!=="string")return null;
  var u=PREMIUM_AYAR.urun,id=h.urun;
  var plan=id===u.aylik?"aylik":id===u.yillik?"yillik":id.indexOf(u.omur)===0&&/^[1-4]$/.test(id.slice(u.omur.length))?"omur":null;
  if(!plan)return null;
  if(plan==="omur")return {plan:"omur",bitis:null,yenile:true,urun:id,kaynak:"appstore"};
  if(typeof h.bitis!=="number"||!isFinite(h.bitis))return null;
  return {plan:plan,bitis:h.bitis,yenile:h.yenile!==false,urun:id,kaynak:"appstore"};   // yenile:false = iptal edildi, dönem sonunda biter (bozma turu D6)
}
/* Köprü yanıtının hak alanı: {sil:true} yalnız mağaza açıkça "hak yok" (null) dediğinde; tanınan hak {d}; başka her biçim (eksik alan,
   tanınmayan ürün, bitişi sayı olmayan abonelik, alan hiç yok) {yok:true}: kayıt değişmez, ödeyen sessizce kilitlenmez (bozma turu 25.12 B3) */
function magazaHak(h){
  if(h===null)return {d:null};
  var d=magazaDurum(h);return d?{d:d}:{yok:true};
}
/* Abonelik bitişinde köprüye yeniden sorulur: yenilenen abonelik ekranda kapanıp kalmasın (Transaction.updates de bildirir; bu yedek) */
var MAGAZA_ZAM=null;
function magazaYaz(d){
  if(d)depoYaz("premium",d);else depoSil("premium");
  clearTimeout(MAGAZA_ZAM);
  if(d&&typeof d.bitis==="number"&&magazaEklenti()){var ms=d.bitis-Date.now()+1500;if(ms>0&&ms<2147483647)MAGAZA_ZAM=setTimeout(magazaYenile,ms)}
  if(typeof premiumDegisti==="function")premiumDegisti();
}
/* Sıra: açılıştaki okuma satın almadan, geri yüklemeden ya da olaydan önce başlayıp sonra biterse onların yazdığını ezmez */
var MAGAZA_SIRA=0;
function magazaYazSon(d){MAGAZA_SIRA++;magazaYaz(d)}
var MAGAZA_DINLE=false;
function magazaDinle(P){
  if(MAGAZA_DINLE||!P||typeof P.addListener!=="function")return;MAGAZA_DINLE=true;
  // Uygulama dışındaki değişiklik: Ebeveyn onayı, yenileme, iade, başka cihazda alım
  try{var r=P.addListener("hakDegisti",function(o){var k=magazaHak(o?o.hak:undefined);if(!k.yok)magazaYazSon(k.d)});if(r&&r.catch)r.catch(function(){})}catch(e){}
}

/* Açılışta: uygulamada Premium durumu mağazadan yenilenir (iptal/bitiş/iade cihaza yansır). Web'de ve testte bir şey yapmaz. */
function magazaYenile(){
  var P=magazaSahte()?null:magazaEklenti();
  if(!P)return Promise.resolve();
  magazaDinle(P);
  var n=++MAGAZA_SIRA;
  return Promise.resolve().then(function(){return P.hak()}).then(function(r){var k=magazaHak(r?r.hak:undefined);if(n===MAGAZA_SIRA&&!k.yok)magazaYaz(k.d)}).catch(function(){});
}

/* Satın alma ekranının teklifleri: {aylik, yillik, omur:{id,fiyat,kademe}} — fiyat mağazanın yerel metni; mağaza yoksa ya da hiç ürün
   gelmezse null ("Fiyatlar yüklenemedi"). Gelmeyen tek ürünün planı fiyatsız kalır, o plan satılmaz. */
var SAHTE_FIYAT={aylik:"1,99 $",yillik:"9,99 $",omur:["4,99 $","9,99 $","14,99 $","19,99 $"]};
function magazaTeklifler(kademe){
  if(magazaSahte())return Promise.resolve({aylik:{id:"aylik",fiyat:SAHTE_FIYAT.aylik},yillik:{id:"yillik",fiyat:SAHTE_FIYAT.yillik},
    omur:{id:"omur",fiyat:SAHTE_FIYAT.omur[kademe-1],kademe:kademe}});
  var P=magazaEklenti();if(!P)return Promise.resolve(null);
  var u=PREMIUM_AYAR.urun,ids=[u.aylik,u.yillik,omurUrun(kademe)];
  return Promise.resolve().then(function(){return P.urunler({kimlikler:ids})}).then(function(r){
    var l=r&&Array.isArray(r.urunler)?r.urunler:[];
    function bul(k){var x=l.filter(function(y){return y&&y.kimlik===k&&typeof y.fiyat==="string"&&y.fiyat})[0];return x?{id:x.kimlik,fiyat:x.fiyat}:null}
    var o={aylik:bul(ids[0]),yillik:bul(ids[1]),omur:bul(ids[2])};if(o.omur)o.omur.kademe=kademe;
    return o.aylik||o.yillik||o.omur?o:null;
  }).catch(function(){return null});
}
/* Satın alır. Döner: "tamam" (Premium açıldı) | "iptal" (vazgeçti) | "bekliyor" (Ebeveyn onayı; onay hakDegisti olayıyla gelir) |
   "saat" (mağaza alımı onayladı ama hak bu cihazın saatine göre geçerli değil: saat ileri alınmış olabilir; ücret alınmış kullanıcıya
   "tekrar deneyin" denmez, bozma turu 25.12 B4). Hata reddeder */
function magazaAl(plan,teklif){
  if(magazaSahte()){
    var d={plan:plan,bitis:plan==="omur"?null:Date.now()+(plan==="aylik"?31:366)*864e5,kaynak:"sahte"};
    depoYaz("magaza_sahte",d);magazaYaz(d);return Promise.resolve("tamam");
  }
  var P=magazaEklenti();
  if(!P||!teklif||!teklif.id)return Promise.reject(new Error("magaza"));
  magazaDinle(P);
  return Promise.resolve().then(function(){return P.satinAl({kimlik:teklif.id})}).then(function(r){
    var s=r&&r.sonuc;
    if(s==="tamam"){var k=magazaHak(r.hak);if(k.d)magazaYazSon(k.d);return premiumAcik(k.d,Date.now())?"tamam":"saat"}
    if(s==="bekliyor")return "bekliyor";
    if(s==="iptal")return "iptal";
    throw new Error("magaza_sonuc");
  });
}
/* Geri yükleme. Döner: "tamam" (Premium açıldı) | "bulunamadi" | "iptal" (App Store girişinden vazgeçti; mesaj yok). Hata reddeder.
   Vazgeçme ya da eşitleme hatasında cihazdaki kayıt yalnız köprü bir hak getirdiyse değişir (ağsız geri yükleme ödeyeni kilitlemez). */
function magazaGeriYukle(){
  if(magazaSahte()){var d=depoJson("magaza_sahte",null);if(d)magazaYaz(d);return Promise.resolve(premiumAcik(d,Date.now())?"tamam":"bulunamadi")}   // bitmiş kayıt "açıldı" sayılmaz (bozma turu D7)
  var P=magazaEklenti();
  if(!P)return Promise.reject(new Error("magaza"));
  magazaDinle(P);
  return Promise.resolve().then(function(){return P.geriYukle()}).then(function(r){
    var s=r&&r.sonuc,k=magazaHak(r?r.hak:undefined),d=k.d||null;
    if(!k.yok&&(d||s==="tamam"||s==="bulunamadi"))magazaYazSon(d);
    if(premiumAcik(d,Date.now()))return "tamam";   // vazgeçse de cihazda geçerli hak varsa Premium açılmıştır
    if(s==="iptal")return "iptal";
    if(s==="hata")throw new Error("magaza_geri");
    return "bulunamadi";
  });
}

/* Kurucu sayacı: önce cihazdaki son okunan, sonra Worker. Döner: satılan sayısı ya da null */
var KURUCU_SATILAN=null;
function kurucuYenile(){
  var c=kurucuOku(depoJson("kurucu",null));if(c!=null&&(KURUCU_SATILAN==null||c>KURUCU_SATILAN))KURUCU_SATILAN=c;
  if(!OCR_URL)return Promise.resolve(KURUCU_SATILAN);
  var ac=typeof AbortController==="function"?new AbortController():null,zs=setTimeout(function(){if(ac)ac.abort()},4000);
  return fetch(OCR_URL+MAGAZA_AYAR.kurucuYol,{cache:"no-store",signal:ac?ac.signal:undefined}).then(function(r){return r.ok?r.json():null})
    .then(function(j){var n=kurucuOku(j);if(n!=null){KURUCU_SATILAN=n;depoYaz("kurucu",{satilan:n})}return KURUCU_SATILAN})
    .catch(function(){return KURUCU_SATILAN}).then(function(v){clearTimeout(zs);return v});
}
