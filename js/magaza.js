/* Mağaza köprüsü (Umi Premium; 18.12.2026). Klasik betik; arayuz_ortak.js'ten sonra, arayuz_premium.js'ten önce.
   Üç arka uç, aynı arayüz (magazaTeklifler, magazaAl, magazaGeriYukle, magazaYenile):
   - iOS uygulaması: RevenueCat Capacitor eklentisi (Capacitor.Plugins.Purchases; Intona'daki yapı). Anahtar MAGAZA_AYAR.rcAnahtar;
     boşsa ya da eklenti yoksa mağaza yok sayılır. Hak (entitlement) adı "premium"; satın alma Apple'da doğrulanır, sonuç cihaz deposuna
     ("premium") yazılır ve her açılışta mağazadan yenilenir.
   - Web: mağaza yok. Satın alma ekranı "Satın alma Umi'nin iOS uygulamasında yapılır." der, Devam et devre dışı.
   - Test: yalnız localhost'ta ?magaza=sahte (aynı sekmede gezinmede korunur, sessionStorage). Satın alma anında tamamlanır; geri yükleme
     bu cihazda daha önce sahte alınanı ("magaza_sahte") getirir. Gerçek sitede ve uygulamada parametre etkisizdir.
   Kurucu sayacı (ömür boyu kademeleri): Worker GET /kurucu → {"satilan":N}. Okunamazsa ve önceden okunmuşu yoksa sayı yok sayılır:
   satın alma ekranı kurucu satırı yazmaz ve normal (son kademe) ömür boyu fiyatını satar (uydurma sayı yok; Intona FounderCounter). */
var MAGAZA_AYAR={
  rcAnahtar:"",          // RevenueCat iOS genel anahtarı (appl_…); fiyatlar onaylanıp ürünler App Store Connect'te açılınca yazılır
  hak:"premium",         // RevenueCat entitlement kimliği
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
function magazaEklenti(){try{var C=window.Capacitor;return C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins&&C.Plugins.Purchases||null}catch(e){return null}}
/* Satın alma yapılabilir mi (iOS uygulaması + anahtar, ya da test) */
function magazaVar(){return magazaSahte()||!!(magazaEklenti()&&MAGAZA_AYAR.rcAnahtar)}

var MAGAZA_HAZIR=null;
function magazaKur(){
  if(MAGAZA_HAZIR)return MAGAZA_HAZIR;
  var P=magazaEklenti();
  MAGAZA_HAZIR=(!magazaSahte()&&P&&MAGAZA_AYAR.rcAnahtar)?P.configure({apiKey:MAGAZA_AYAR.rcAnahtar}).then(function(){return P}).catch(function(){return null}):Promise.resolve(null);
  return MAGAZA_HAZIR;
}
/* RevenueCat müşteri bilgisinden Premium durumu {plan, bitis, kaynak} ya da null */
function magazaDurum(ci){
  var e=ci&&ci.entitlements&&ci.entitlements.active&&ci.entitlements.active[MAGAZA_AYAR.hak];if(!e)return null;
  var id=e.productIdentifier||"",bitis=e.expirationDate?Date.parse(e.expirationDate):null;
  var plan=id.indexOf(PREMIUM_AYAR.urun.omur)===0||!bitis?"omur":id===PREMIUM_AYAR.urun.aylik?"aylik":"yillik";
  return {plan:plan,bitis:plan==="omur"?null:bitis,yenile:e.willRenew!==false,kaynak:"appstore"};   // yenile:false = iptal edildi, dönem sonunda biter (bozma turu D6)
}
function magazaYaz(d){if(d)depoYaz("premium",d);else depoSil("premium");if(typeof premiumDegisti==="function")premiumDegisti()}

/* Açılışta: uygulamada Premium durumu mağazadan yenilenir (iptal/bitiş cihaza yansır). Web'de ve testte bir şey yapmaz. */
function magazaYenile(){
  return magazaKur().then(function(P){
    if(!P)return;
    return P.getCustomerInfo().then(function(r){magazaYaz(magazaDurum(r&&r.customerInfo))}).catch(function(){});
  });
}

/* Satın alma ekranının teklifleri: {aylik, yillik, omur:{id,fiyat,kademe}} — fiyat mağazanın yerel metni; mağaza yoksa fiyatsız */
var SAHTE_FIYAT={aylik:"1,99 $",yillik:"9,99 $",omur:["4,99 $","9,99 $","14,99 $","19,99 $"]};
function magazaTeklifler(kademe){
  if(magazaSahte())return Promise.resolve({aylik:{id:"aylik",fiyat:SAHTE_FIYAT.aylik},yillik:{id:"yillik",fiyat:SAHTE_FIYAT.yillik},
    omur:{id:"omur",fiyat:SAHTE_FIYAT.omur[kademe-1],kademe:kademe}});
  return magazaKur().then(function(P){
    if(!P)return null;
    return P.getOfferings().then(function(o){
      var hepsi=[];Object.keys((o&&o.all)||{}).forEach(function(k){hepsi=hepsi.concat(o.all[k].availablePackages||[])});
      function bul(urun){var p=hepsi.filter(function(x){return x.product&&x.product.identifier===urun})[0];return p?{id:p,fiyat:p.product.priceString}:null}
      var om=bul(omurUrun(kademe));if(om)om.kademe=kademe;
      return {aylik:bul(PREMIUM_AYAR.urun.aylik),yillik:bul(PREMIUM_AYAR.urun.yillik),omur:om};
    }).catch(function(){return null});
  });
}
/* Satın alır; Premium açıldıysa true. Kullanıcı vazgeçerse false, hata olursa reddedilir */
function magazaAl(plan,teklif){
  if(magazaSahte()){
    var d={plan:plan,bitis:plan==="omur"?null:Date.now()+(plan==="aylik"?31:366)*864e5,kaynak:"sahte"};
    depoYaz("magaza_sahte",d);magazaYaz(d);return Promise.resolve(true);
  }
  return magazaKur().then(function(P){
    if(!P||!teklif||!teklif.id)throw new Error("magaza");
    return P.purchasePackage({aPackage:teklif.id}).then(function(r){var d=magazaDurum(r&&r.customerInfo);magazaYaz(d);return !!d})
      .catch(function(e){if(e&&(e.userCancelled||e.code==="1"||e.code===1))return false;throw e});
  });
}
/* Geri yükleme; Premium bulunduysa true */
function magazaGeriYukle(){
  if(magazaSahte()){var d=depoJson("magaza_sahte",null);if(d)magazaYaz(d);return Promise.resolve(premiumAcik(d,Date.now()))}   // bitmiş kayıt "açıldı" sayılmaz (bozma turu D7)
  return magazaKur().then(function(P){
    if(!P)throw new Error("magaza");
    return P.restorePurchases().then(function(r){var d=magazaDurum(r&&r.customerInfo);magazaYaz(d);return premiumAcik(d,Date.now())});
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
