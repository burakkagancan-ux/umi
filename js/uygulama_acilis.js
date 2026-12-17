/* iOS uygulamasında tek açılış ekranı (D-ACILIS-MARKA, 17.12.2026): yerel açılış (uygulama/ios-kaynak/acilis/LaunchScreen.storyboard;
   ortada Umi logosu + adı, altta Little Hazelnut imzası) kendiliğinden kalkmaz (capacitor.config SplashScreen launchAutoHide false).
   Burada sayfanın açılışından en az ACILIS_SURE ms sonra yerel açılış gizlenir; web katmanı ayrı bir açılış çizmez (iki ekran görünmesin).
   Her sayfada bir kez; açılış zaten kalkmışsa çağrı etkisizdir. Tarayıcıda ve eklenti yoksa hiçbir şey yapmaz; hata fırlatmaz. */
var ACILIS_SURE=1500;
(function(){
  var SplashScreen;
  try{var C=window.Capacitor;SplashScreen=C&&typeof C.isNativePlatform==="function"&&C.isNativePlatform()&&C.Plugins&&C.Plugins.SplashScreen}catch(e){SplashScreen=null}
  if(!SplashScreen||typeof SplashScreen.hide!=="function")return;
  var gecen=typeof performance!=="undefined"&&performance.now?performance.now():0;
  setTimeout(function(){
    try{var p=SplashScreen.hide({fadeOutDuration:300});if(p&&typeof p.catch==="function")p.catch(function(){})}catch(e){}
  },Math.max(0,ACILIS_SURE-gecen)+20);   // +20: zamanlayıcı birkaç ms erken dönebilir, sınır 1500'ün altına düşmesin
})();
