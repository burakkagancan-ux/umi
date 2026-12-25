/* iOS uygulamasında tek açılış ekranı (D-ACILIS-MARKA, 17.12.2026): yerel açılış (uygulama/ios-kaynak/acilis/LaunchScreen.storyboard;
   ortada Umi logosu + adı, altta Little Hazelnut imzası) JS gizler; JS hiç koşmazsa yerel yedek kaldırır (capacitor.config SplashScreen launchAutoHide true, launchShowDuration 6000; yerel süre eklenti yüklenince, JS'inki sayfa gezinmesinden sayılır, bu yüzden yerel yedek belirgin uzun).
   Burada sayfanın açılışından en az ACILIS_SURE ms sonra yerel açılış gizlenir; web katmanı ayrı bir açılış çizmez (iki ekran görünmesin).
   Her sayfada bir kez; açılış zaten kalkmışsa çağrı etkisizdir. Tarayıcıda ve eklenti yoksa hiçbir şey yapmaz; hata fırlatmaz. */
var ACILIS_SURE=1500,ACILIS_EN_GEC=3800;
(function(){
  var SplashScreen;
  try{var C=window.Capacitor;SplashScreen=C&&typeof C.isNativePlatform==="function"&&C.isNativePlatform()&&C.Plugins&&C.Plugins.SplashScreen}catch(e){SplashScreen=null}
  if(!SplashScreen||typeof SplashScreen.hide!=="function")return;
  function simdi(){return typeof performance!=="undefined"&&performance.now?performance.now():Date.now()-T0}
  var T0=Date.now(),bitti=false;
  function gizle(){if(bitti)return;bitti=true;try{var p=SplashScreen.hide({fadeOutDuration:300});if(p&&typeof p.catch==="function")p.catch(function(){})}catch(e){}}
  /* Sayfa dili yüklenip ilk içerik boyanmadan gizlenmez (bozma turu 2 Y4: yavaş açılışta logo → boş sayfa → içerik görüldü);
     en az ACILIS_SURE, en geç ACILIS_EN_GEC ms (yerel yedek capacitor.config launchShowDuration 6000 bundan sonra gelir). */
  var hazir=typeof DIL_HAZIR!=="undefined"&&DIL_HAZIR&&typeof DIL_HAZIR.then==="function"?DIL_HAZIR:Promise.resolve();
  var kare=window.requestAnimationFrame||function(f){setTimeout(f,16)};
  hazir.catch(function(){}).then(function(){kare(function(){kare(function(){
    setTimeout(gizle,Math.max(0,ACILIS_SURE-simdi())+20)   // +20: zamanlayıcı birkaç ms erken dönebilir, sınır 1500'ün altına düşmesin
  })})});
  setTimeout(gizle,Math.max(0,ACILIS_EN_GEC-simdi()));
})();
