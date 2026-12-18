/* iOS uygulamasında Firebase Analytics (17.12.2026; ortak şema ~/Documents/Claude_Yedek/ANALITIK_SEMASI.md). Klasik betik, her sayfada
   depo.js'ten sonra (defer). Tarayıcıda (Capacitor yok) hiçbir şey yapmaz: web yalnız Umi'nin kendi kimliksiz sayımını kullanır (A-03).
   Köprü: window.Capacitor.Plugins.FirebaseAnalytics (@capacitor-firebase/analytics, IDFA'sız; uygulama/capacitor.config.json).
   İzin (kullanıcı kararı 17.12.2026, bozma turu B1/B2): Firebase uygulamaya özgü rastgele bir kimlik gönderdiği için "anonim sayım"dan ayrı
   bir izindir. İlk açılışta bir kez sorulur (faSoru); yanıt verilene dek ve "İzin verme" denince toplama kapalı kalır (Info.plist
   FIREBASE_ANALYTICS_COLLECTION_ENABLED false, uygulama/arac/xcode_ekle.py). Yanıt depo "fa" {izin:true|false}; Profilim › Ayarlar ›
   "Google Analytics" seçicisinden değişir (js/arayuz_olcum.js faAyarKutusu). Tarayıcı gizlilik sinyali (GPC/DNT) varsa sorulmaz, kapalı kalır.
   "Anonim Kullanım Sayımı" (depo "olcum") bunu etkilemez. Kapatınca cihazdaki ölçüm verisi de silinir.
   Gönderilen: FA_OLAYLAR'daki olaylar ve kısa kodlu parametreleri, ekran adı (setCurrentScreen) ve SDK'nın kendi oturum olayları
   (first_open, session_start, user_engagement); otomatik ekran raporu kapalı (Info.plist FirebaseAutomaticScreenReportingEnabled false).
   Metin, ürün, barkod numarası gitmez, kullanıcı kimliği atanmaz. Hiçbir çağrı hata fırlatmaz (eklentinin reddettiği söz de yutulur). */
var FA_OLAYLAR=["tarama","okuma_suresi","barkod_sonuc"];   // + ekran adı (setCurrentScreen → screen_view)
var FA_EKRAN={"ocr.html":"etiket_oku","index.html":"liste","":"liste","ansiklopedi.html":"ansiklopedi","yontem.html":"yontem"};
var FA_SORU_SURE=1900;   // açılış ekranı (js/uygulama_acilis.js, 1500 ms + 300 ms solma) kalktıktan sonra sorulur
function faEklenti(){try{var C=window.Capacitor;return C&&typeof C.isNativePlatform==="function"&&C.isNativePlatform()&&C.Plugins&&C.Plugins.FirebaseAnalytics||null}catch(e){return null}}
function faCagir(ad,arg){
  var F=faEklenti();if(!F||typeof F[ad]!=="function"||faBaslamadi())return;
  try{var p=arg===undefined?F[ad]():F[ad](arg);if(p&&typeof p.catch==="function")p.catch(function(){})}catch(e){}
}
function faSinyal(){try{return navigator.globalPrivacyControl===true||navigator.doNotTrack==="1"}catch(e){return false}}
/* Kayıtlı yanıt: true (izin verdi), false (vermedi), null (sorulmadı ya da okunamadı) */
function faIzin(){var d=typeof depoJson==="function"?depoJson("fa",null):null;return d&&typeof d==="object"&&typeof d.izin==="boolean"?d.izin:null}
function faAcik(){return !faSinyal()&&faIzin()===true}
function faEkranAdi(){var ad=(location.pathname||"").split("/").pop();return FA_EKRAN[ad]||null}
/* Yanıtı yazar ve toplamayı ona göre kurar. Kapalı yanıt yazılamazsa (depo dolu/kapalı) eski "izin verdi" kaydı silinir:
   sonraki sayfa kaydı bulamaz, yeniden sorar ama toplamayı açmaz (bozma turu B4). */
function faYanit(izin){
  izin=!!izin&&!faSinyal();
  if(typeof depoYaz==="function"&&!depoYaz("fa",{izin:izin})&&!izin&&typeof depoSil==="function")depoSil("fa");
  if(izin)faBaslat().then(faUygula);
  else{faIzinKur(false);faCagir("resetAnalyticsData")}   // başlamamışsa çağrı gitmez: başlamamış Firebase'de veri yok
  var sec=document.getElementById("fasec");if(sec)sec.value=faAcik()?"acik":"kapali";   // Profilim yanıttan önce çizilmiş olabilir
}
/* Toplama + Consent Mode birlikte: Info.plist varsayılanı analytics_storage reddedilmiş (uygulama/arac/xcode_ekle.py; bozma turu 2 Y1:
   izin yokken SDK kimlik üretmesin). İzin verilince analytics_storage GRANTED, reklam onayları hep reddedilmiş kalır. */
function faIzinKur(izin){faCagir("setConsent",{type:"ANALYTICS_STORAGE",status:izin?"GRANTED":"DENIED"});faCagir("setEnabled",{enabled:!!izin})}
/* Firebase'in kendisi yalnız izinle başlar (uygulama/ios-kaynak/FirebaseIzinEklentisi.swift; yapılandırma FirebaseUmi.plist, varsayılan adla
   pakette değil). Başlamamış Firebase'e hiçbir çağrı yapılmaz. Eklenti yoksa (eski paket, test sahtesi) Firebase başlamış sayılır. */
var FA_BASLADI=false,FA_BASLAT=null;
function faIzinEklentisi(){try{var C=window.Capacitor;return C&&C.Plugins&&C.Plugins.FirebaseIzin&&typeof C.Plugins.FirebaseIzin.baslat==="function"?C.Plugins.FirebaseIzin:null}catch(e){return null}}
function faBaslat(){
  if(!FA_BASLAT){var E=faIzinEklentisi(),p;try{p=E?E.baslat():null}catch(e){p=null}
    FA_BASLAT=Promise.resolve(p).catch(function(){return null}).then(function(r){FA_BASLADI=!E||!!(r&&r.hazir);return FA_BASLADI})}
  return FA_BASLAT;
}
function faBaslamadi(){return faIzinEklentisi()&&!FA_BASLADI}
/* Başlatma bittiğinde O ANKİ yanıt uygulanır: başlatma sürerken "Kapalı" seçildiyse toplama açılmaz, kapatılır ve sıfırlanır
   (bozma turu 3 Z1: izin verilip başlatma sürerken Kapalı seçilince söz çözülünce toplama yine açılıyordu). */
function faUygula(){
  if(faAcik()){faIzinKur(true);var ek=faEkranAdi();if(ek)faCagir("setCurrentScreen",{screenName:ek})}
  else{faIzinKur(false);faCagir("resetAnalyticsData")}
}
function faOlay(ad,p){if(FA_OLAYLAR.indexOf(ad)<0||!faEklenti()||!faAcik())return;faCagir("logEvent",{name:ad,params:p||{}})}
/* İlk açılış sorusu: alttan çıkan, arkası erişilemez kutu (tema.css .faonay); iki eşit düğme (karanlık desen yok), Esc ile kapanmaz. */
function faSoru(){
  if(document.getElementById("faonay"))return;
  var tt=typeof t==="function"?t:function(k){return k};
  var k=document.createElement("div");k.id="faonay";k.className="faonay";
  var p=document.createElement("div");p.className="faonay-pn";p.setAttribute("role","dialog");p.setAttribute("aria-modal","true");
  p.setAttribute("aria-labelledby","faonay-t");p.setAttribute("aria-describedby","faonay-m");
  var h=document.createElement("h2");h.id="faonay-t";h.textContent=tt("fa.soru_baslik");
  var m=document.createElement("p");m.id="faonay-m";m.textContent=tt("fa.soru_metin");
  var n=document.createElement("p");n.className="faonay-not";n.textContent=tt("fa.soru_not");
  var g=document.createElement("div");g.className="faonay-g";   // metin kayar, düğmeler hep görünür (dar ekran, büyük yazı)
  var b=document.createElement("div");b.className="faonay-b";
  var arka=Array.prototype.filter.call(document.body.children,function(x){return x.tagName!=="SCRIPT"&&!x.inert});
  var onceki=document.activeElement;   // kutu kapanınca odak buraya döner (bozma turu 3 Z3)
  /* Esc kutuyu kapatmaz ve arkadaki alt sayfaya da ulaşmaz (o kapanınca arkası etkinleşiyordu: bozma turu 2 Y3); Tab kutuda kalır */
  function tus(e){
    if(e.key==="Escape"){e.stopImmediatePropagation();e.preventDefault()}
    else if(e.key==="Tab"){   // odak kutunun iki düğmesi arasında döner (sayfanın dışına, adres çubuğuna da çıkmaz)
      var d=b.querySelectorAll("button"),i=Array.prototype.indexOf.call(d,document.activeElement);
      e.preventDefault();d[(i<0?0:i+(e.shiftKey?d.length-1:1))%d.length].focus();
    }
  }
  document.addEventListener("keydown",tus,true);
  function kapat(izin){document.removeEventListener("keydown",tus,true);faYanit(izin);arka.forEach(function(x){x.inert=false;x.removeAttribute("aria-hidden")});if(k.parentNode)k.parentNode.removeChild(k);try{if(onceki&&onceki!==document.body&&document.contains(onceki))onceki.focus()}catch(e){}}
  [["fa.izin_verme",false],["fa.izin_ver",true]].forEach(function(o){
    var d=document.createElement("button");d.type="button";d.className="faonay-d";d.textContent=tt(o[0]);d.onclick=function(){kapat(o[1])};b.appendChild(d);
  });
  g.appendChild(h);g.appendChild(m);g.appendChild(n);p.appendChild(g);p.appendChild(b);k.appendChild(p);
  arka.forEach(function(x){x.inert=true;x.setAttribute("aria-hidden","true")});
  document.body.appendChild(k);b.firstChild.focus();
}
/* Açılış: setEnabled kalıcıdır, her açılışta kayıttan yeniden kurulur; yanıt yoksa kapalı tutulur ve (sinyal yoksa) sorulur */
(function(){
  if(!faEklenti())return;
  var izin=faIzin();
  if(faSinyal()||izin!==true){
    faIzinKur(false);
    if(!faSinyal()&&izin===null){
      var gecen=typeof performance!=="undefined"&&performance.now?performance.now():0;
      var hazir=typeof DIL_HAZIR!=="undefined"&&DIL_HAZIR&&typeof DIL_HAZIR.then==="function"?DIL_HAZIR:Promise.resolve();
      hazir.catch(function(){}).then(function(){setTimeout(function(){if(faIzin()===null)faSoru()},Math.max(0,FA_SORU_SURE-gecen))});
    }
    return;
  }
  faBaslat().then(faUygula);
})();
