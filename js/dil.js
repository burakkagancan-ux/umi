/* Arayüz: dil dosyalarını yükler (i18n/diller.json, i18n/<dil>.json, i18n/veri/<dil>.json), <html lang dir>, dile özel yazı tipi,
   sayfadaki data-i18n işaretli metinler. Saf mantık js/ceviri.js'te. Açılış işleri DIL_HAZIR çözülünce başlar (js/arayuz_sayfa.js). */
/* Veri ve dil dosyalarının ortak getiricisi (ONYUZ-04, belgeler/mimari/etiket_oku.md "Zayıf ağ"). Yanıtı hiç gelmeyen istek sonsuza dek
   beklemez: başlık `sure` ms içinde gelmezse ya da gövdeden GETIR_GOVDE ms boyunca
   yeni parça gelmezse istek bırakılır (hata.sure=true); yavaş ama akan gövde beklenir. Ağdan alınamayan dosyanın bu
   cihazda kayıtlı kopyası varsa o verilir. Süreler seçildi, doğrulanmadı. */
var GETIR_SURE=8000,GETIR_GOVDE=30000;
function jsonGetir(p,sure,ayar){
  var ac=typeof AbortController==="function"?new AbortController():null,z,o={};
  for(var k in ayar||{})o[k]=ayar[k];
  if(ac)o.signal=ac.signal;
  var bitti=false;
  return new Promise(function(coz,at){
    function kur(ms){clearTimeout(z);z=setTimeout(function(){var h=new Error(p);h.sure=true;at(h);if(ac)ac.abort()},ms)}
    kur(sure||GETIR_SURE);
    fetch(p,o).then(function(r){if(!r.ok)throw new Error(p);kur(GETIR_GOVDE);govdeIzle(r,function(){if(!bitti)kur(GETIR_GOVDE);return !bitti});return r.json()}).then(coz,at);
  }).then(function(j){bitti=true;clearTimeout(z);return j},function(h){bitti=true;clearTimeout(z);return kayitliKopya(p).catch(function(){throw h})});
}
/* Gövdenin her parçasında ilerledi() çağrılır; false dönerse izleme biter. Akış okunamayan ortamda GETIR_GOVDE bütün gövdenin sınırıdır */
function govdeIzle(r,ilerledi){
  if(!r.body||!r.body.getReader)return;
  var k=r.clone().body.getReader();
  (function oku(){k.read().then(function(x){if(!x.done&&ilerledi())oku()}).catch(function(){})})();
}
/* Tarayıcıda service worker'ın önbelleği; telefon uygulamasında (WKWebView) ve güvensiz bağlantıda önbellek yoktur: reddeder */
function kayitliKopya(p){
  if(typeof caches==="undefined")return Promise.reject(new Error(p));
  return caches.match(p).then(function(r){if(!r)throw new Error(p);return r.json()});
}
/* Artan aralıkla (bekle) yeniden dener. Süresi dolan her istekten sonra sıradaki süreye geçilir: ağ çok yavaşsa sonraki deneme daha
   uzun bekler; süreler bitince durulur. Hepsi düşerse son hatayla reddeder. getir(süre) */
function yenidenDene(getir,bekle,sureler){
  return (function dene(i,a){
    return getir(sureler[a]).catch(function(h){
      if(h&&h.sure)a++;
      if(i>=bekle.length||a>=sureler.length)throw h;
      return new Promise(function(r){setTimeout(r,bekle[i])}).then(function(){return dene(i+1,a)});
    });
  })(0,0);
}
function dilGetir(p,sureler){return yenidenDene(function(s){return jsonGetir(p,s)},[300,1000],sureler)}
/* Arayüz metinleri. Hiçbir dil dosyası alınamazsa açılış sürmez (ekrana ham anahtar yazılırdı): iki dilli kısa ileti çıkar, düğmeye
   basınca, bağlantı gelince ya da 15 sn sonra yeniden denenir. Bu ileti çeviri dosyasından gelemez; tek sabit metin budur. */
function metinGetir(u){
  return Promise.all(u.map(function(p){return dilGetir(p,[8000,20000]).catch(function(){return null})})).then(function(v){
    var k=document.getElementById("metinyok");
    if(v.some(Boolean)){if(k)k.remove();return v.map(function(x){return x||{}})}
    return new Promise(function(r){metinYok(r);window.addEventListener("online",r,{once:true});setTimeout(r,15000)}).then(function(){return metinGetir(u)});
  });
}
function metinYok(dene){
  var k=document.getElementById("metinyok");if(k)k.remove();
  k=document.createElement("div");k.id="metinyok";k.setAttribute("role","alert");
  k.style.cssText="position:fixed;inset:0 0 auto 0;z-index:99;padding:16px;text-align:center;background:#fff;color:#111;border-bottom:1px solid #111;font:16px/1.5 system-ui,sans-serif";
  k.textContent="Uygulama yüklenemedi. Bağlantınızı kontrol edin. / The app could not be loaded. Check your connection. ";
  var b=document.createElement("button");b.type="button";b.textContent="Yeniden dene / Try again";b.style.cssText="min-height:44px;padding:0 16px;font:inherit";
  b.onclick=function(){b.disabled=true;dene()};k.appendChild(b);document.body.appendChild(k);
}
/* Dile ve sayfaya bağlı dosyalar kurulumda önbelleğe inmez (sw.js); sayfa kullandıklarını service worker'a bildirir ki internetsiz de açılsın.
   (İlk ziyarette sayfa henüz service worker'ın denetiminde değil; kendi isteği önbelleğe yazılmaz.) */
function dilOnbellege(u){try{if(navigator.serviceWorker)navigator.serviceWorker.ready.then(function(r){if(r.active)r.active.postMessage({onbellek:u})})}catch(e){}}
function dilKayitli(){return depoMetin("dil")}
/* Profilim'deki "Sistem" seçeneğinin gösterdiği dil: kayıtlı seçime bakılmaksızın cihazın dili (yalnız DIL kurulduktan sonra çağrılır) */
function dilCihaz(){return dilSec(null,navigator.languages||[navigator.language],Object.keys(DIL.bilgi))}
function ulkeKayitli(){return depoMetin("ulke")}
var DIL_SECILEN="";   // seçilen dil; sözlüğü inmediyse ekrandaki dil (DIL.kod) başka olabilir, ülke tahmini seçilene göre kalır
function ulke(){return ulkeSec(ulkeKayitli(),DIL_SECILEN||DIL.kod)}   // ULKELER'den biri ya da "" (seçilmedi)
/* <html data-ulke>: alt menüdeki Liste (Bakanlık listesi) yalnızca Türkiye seçiliyken görünür (tema.css). Dil dosyası inmeden önce tahminle
   konur ki Türkiye'de menü açılışta kaymasın; dil kurulunca ve ülke değişince kesinleşir. */
function ulkeIsaretle(u){document.documentElement.setAttribute("data-ulke",u)}
ulkeIsaretle(ulkeSec(ulkeKayitli(),dilSec(dilKayitli(),navigator.languages||[navigator.language],["tr","en"])));
var DIL_KURULDU=false;   // DIL_HAZIR'ın eşzamanlı hâli: false iken t() ham anahtar döndürür, ekrana yazan iş beklemeli
var DIL_HAZIR=dilGetir("i18n/diller.json",[4000,4000]).catch(function(){return {diller:{tr:{ad:"Türkçe",yon:"ltr"},en:{ad:"English",yon:"ltr"}}}}).then(function(b){
  var bilgi=b.diller||{},destek=Object.keys(bilgi);
  var kod=dilSec(dilKayitli(),navigator.languages||[navigator.language],destek);
  var gerek=[DIL_KAYNAK,kod===DIL_KAYNAK?null:DIL_YEDEK,kod].filter(function(x,i,a){return x&&a.indexOf(x)===i});
  var u=gerek.map(function(k){return "i18n/"+k+".json"}),vu="i18n/veri/"+kod+".json";
  var veri=kod===DIL_KAYNAK?Promise.resolve(null):dilGetir(vu,[8000,8000]).catch(function(){return null});
  return Promise.all([metinGetir(u),veri]).then(function(x){
    var v=x[0].concat([x[1]]);
    var s={};gerek.forEach(function(k,i){s[k]=v[i]});
    var vd={};if(v[gerek.length])vd[kod]=v[gerek.length];
    // Seçilen dilin sözlüğü alınamadıysa (çevrimdışı, hiç inmemiş) metinler yedek dilde çıkar: <html lang>, sayı/tarih biçimi ve veri metinleri de o
    // dilde olur. Kayıtlı seçim değişmez; bağlantı gelince sonraki açılış seçilen dilde olur.
    DIL_SECILEN=kod;
    var etkin=[kod,DIL_YEDEK,DIL_KAYNAK].filter(function(k){return s[k]&&Object.keys(s[k]).length})[0]||kod;
    dilKur(etkin,s,bilgi,vd);DIL_KURULDU=true;dilUygula(document);ulkeIsaretle(ulke());
    var mf=dilManifest(document);
    dilOnbellege(u.concat(v[gerek.length]?[vu]:[],DIL.yazi&&DIL.yazi.css?[DIL.yazi.css]:[],mf?[mf]:[]));
  });
});
/* Ana ekrana eklenen uygulamanın adı ve kısayolları seçili dilde: kaynak dilde manifest.webmanifest, öteki dillerde
   i18n/manifest/<dil>.webmanifest (gen_manifest.py). Bağlantı değişince tarayıcı yeni manifesti okur. Döner: değişen dosya ya da null */
function dilManifest(doc){
  var ad=doc.querySelector('meta[name="apple-mobile-web-app-title"]');if(ad)ad.setAttribute("content",t("manifest.kisa_ad"));
  var l=doc.querySelector('link[rel="manifest"]');if(!l||DIL.kod===DIL_KAYNAK)return null;
  var p="i18n/manifest/"+DIL.kod+".webmanifest";l.setAttribute("href",p);return p;
}
/* <html lang dir>, yazı tipi (dil dosyasında tanımlıysa) ve data-i18n / data-i18n-attr ("aria-label:anahtar;placeholder:anahtar").
   lang/dir yalnızca arayüzü çevrilen sayfada değişir (<html data-cevrilen>: ocr.html, ansiklopedi.html, index.html). */
function dilUygula(doc){
  var h=doc.documentElement;if(!h.hasAttribute("data-cevrilen"))return;
  h.lang=DIL.kod;h.dir=DIL.yon;
  if(DIL.yazi){
    if(DIL.yazi.baslik)h.style.setProperty("--hf",DIL.yazi.baslik);
    if(DIL.yazi.govde)h.style.setProperty("--bf",DIL.yazi.govde);
    if(DIL.yazi.css&&!doc.querySelector('link[data-dil-yazi]')){var l=doc.createElement("link");l.rel="stylesheet";l.href=DIL.yazi.css;l.setAttribute("data-dil-yazi","");doc.head.appendChild(l)}
  }
  doc.querySelectorAll("[data-i18n]").forEach(function(e){e.textContent=t(e.getAttribute("data-i18n"))});
  doc.querySelectorAll("[data-i18n-attr]").forEach(function(e){
    e.getAttribute("data-i18n-attr").split(";").forEach(function(p){var kv=p.split(":");if(kv.length===2)e.setAttribute(kv[0].trim(),t(kv[1].trim()))});
  });
}
