/* iOS uygulamasında Firebase Analytics (17.12.2026; ortak şema ~/Documents/Claude_Yedek/ANALITIK_SEMASI.md). Klasik betik, her sayfada
   depo.js'ten sonra (defer). Tarayıcıda (Capacitor yok) hiçbir şey yapmaz: web yalnız Umi'nin kendi kimliksiz sayımını kullanır (A-03).
   Köprü: window.Capacitor.Plugins.FirebaseAnalytics (@capacitor-firebase/analytics, IDFA'sız; uygulama/capacitor.config.json).
   Toplama açılışta kapalıdır (Info.plist FIREBASE_ANALYTICS_COLLECTION_ENABLED false, uygulama/arac/xcode_ekle.py); burada Profilim ›
   Ayarlar'daki "Anonim Kullanım Sayımı" açıksa açılır, kapalıysa kapalı kalır. Kapatınca cihazdaki ölçüm verisi de silinir.
   Gönderilen yalnız FA_OLAYLAR'daki olaylar ve kısa kodlu parametreleri; metin, ürün, barkod numarası gitmez, kullanıcı kimliği atanmaz.
   Hiçbir çağrı hata fırlatmaz (eklentinin reddettiği söz de yutulur). */
var FA_OLAYLAR=["tarama","okuma_suresi","barkod_sonuc"];   // + ekran adı (setCurrentScreen → screen_view)
var FA_EKRAN={"ocr.html":"etiket_oku","index.html":"liste","":"liste","ansiklopedi.html":"ansiklopedi","yontem.html":"yontem"};
function faEklenti(){try{var C=window.Capacitor;return C&&typeof C.isNativePlatform==="function"&&C.isNativePlatform()&&C.Plugins&&C.Plugins.FirebaseAnalytics||null}catch(e){return null}}
function faCagir(ad,arg){
  var F=faEklenti();if(!F||typeof F[ad]!=="function")return;
  try{var p=arg===undefined?F[ad]():F[ad](arg);if(p&&typeof p.catch==="function")p.catch(function(){})}catch(e){}
}
/* Ölçüm ayarı (depo "olcum".kapali) ve tarayıcı gizlilik sinyali; js/arayuz_olcum.js olcumAcik ile aynı koşul, OCR adresi aranmaz */
function faAcik(){
  try{if(navigator.globalPrivacyControl===true||navigator.doNotTrack==="1")return false}catch(e){}
  var d=typeof depoJson==="function"?depoJson("olcum",{}):{};return !(d&&d.kapali);
}
/* Ayar değişince (js/arayuz_olcum.js olcumAyarKutusu): açık → toplama açılır; kapalı → durur ve cihazdaki ölçüm verisi silinir */
function faAyar(acik){faCagir("setEnabled",{enabled:!!acik});if(!acik)faCagir("resetAnalyticsData")}
function faOlay(ad,p){if(FA_OLAYLAR.indexOf(ad)<0||!faEklenti()||!faAcik())return;faCagir("logEvent",{name:ad,params:p||{}})}
/* Açılış: toplama durumu her açılışta ayardan yeniden kurulur (setEnabled kalıcıdır; ayar başka sekmede değişmiş olabilir), sonra ekran adı */
(function(){
  if(!faEklenti())return;
  var acik=faAcik();faCagir("setEnabled",{enabled:acik});
  if(!acik)return;
  var ad=(location.pathname||"").split("/").pop(),ek=FA_EKRAN[ad];
  if(ek)faCagir("setCurrentScreen",{screenName:ek});
})();
