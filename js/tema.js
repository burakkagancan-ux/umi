/* Tema seçimi (17.10.2026, kullanıcı isteği: "profilin içine tema seçeneği koy, dark veya normal"): Profilim > Ayarlar > Görünüm: Telefona göre | Açık | Koyu.
   Seçim cihaz deposunda "tema" ("acik" | "koyu"; yoksa telefona göre). Klasik betik; üç sayfada <head>'de depo.js'ten hemen sonra, defer'siz:
   sayfa çizilmeden <html data-tema="acik|koyu"> konur, açılışta yanlış renk bir an bile görünmez. Koyu renkler tema.css ve sayfa dosyalarında
   :root[data-tema="koyu"] / [data-tema="koyu"] ile (önceki @media (prefers-color-scheme:dark) yerine). Telefona göre seçiliyken telefonun modu
   değişince sayfa da değişir; başka sekmede seçim değişince bu sekme de uyar. Tarayıcı çubuğunun rengi (theme-color) seçime uyar.
   iOS uygulamasında durum çubuğunun (saat, pil) yazı rengi de seçime uyar (temaCubuk; denetim IOS-06, 22.12.2026). */
var TEMA_RENK={acik:"#1c4286",koyu:"#111314"};
/* Kayıtlı seçim: "acik", "koyu" ya da "" (telefona göre) */
function temaSecim(){var s=depoMetin("tema");return s==="acik"||s==="koyu"?s:""}
function temaTelefonKoyu(){try{return !!(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches)}catch(e){return false}}
function temaUygula(){
  var s=temaSecim(),g=s||(temaTelefonKoyu()?"koyu":"acik");   // görünen tema
  document.documentElement.setAttribute("data-tema",g);
  // theme-color: seçim varsa iki etiket de seçilen renkte; telefona göreyse her etiket kendi media koşulunun rengine döner
  var ms=document.querySelectorAll('meta[name="theme-color"]');
  for(var i=0;i<ms.length;i++)ms[i].setAttribute("content",TEMA_RENK[s||(/dark/.test(ms[i].getAttribute("media")||"")?"koyu":"acik")]);
  temaCubuk(s);
}
/* iOS uygulamasında durum çubuğunun yazı rengi: seçim elle yapıldıysa temaya uyar, telefona göreyse sisteme bırakılır. Önce telefon açık
   temadayken uygulamada Koyu seçilince koyu zeminde (body::before, --bg) koyu yazı kalıyordu. Capacitor çekirdeğinin SystemBars eklentisi:
   DARK = koyu zemin, açık yazı; LIGHT = açık zemin, koyu yazı; DEFAULT = telefona göre. Web'de (Capacitor yok ya da yerel değil) hiçbir şey
   yapmaz; eklenti yoksa ya da hata verirse sayfa etkilenmez. Döner: çağrı yapıldıysa true. test/kabuk.js */
function temaCubuk(s){
  try{
    var C=window.Capacitor,P=C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins&&C.Plugins.SystemBars;
    if(!P||typeof P.setStyle!=="function")return false;
    var r=P.setStyle({style:s==="koyu"?"DARK":s==="acik"?"LIGHT":"DEFAULT"});
    if(r&&typeof r.catch==="function")r.catch(function(){});
    return true;
  }catch(e){return false}
}
/* Seçimi kaydeder ve uygular ("" = telefona göre). Döner: cihaza yazılabildi mi (yazılamadıysa eski görünüm kalır) */
function temaSec(s){var y=s==="acik"||s==="koyu"?depoYazMetin("tema",s):depoSil("tema");temaUygula();return y}
temaUygula();
(function(){
  try{var mq=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)");
    if(mq){if(mq.addEventListener)mq.addEventListener("change",temaUygula);else if(mq.addListener)mq.addListener(temaUygula)}}catch(e){}
  window.addEventListener("storage",function(e){if(e.key==="tema"||e.key===null)temaUygula()});
})();
