/* App Store görüntüsünün sahneleri (29.12.2026). uygulama/arac/appstore_goruntu.sh verir: UmiViewController (yalnız Debug, -goruntuSahne)
   bu dosyayı önüne "window.__sahne={no,dil};" koyup saniyede bir sayfada çalıştırır; sahne hazır olunca window.__sahneSonuc dolar.
   Uygulamanın paketine girmez (hazirla.mjs yalnız sayfaları ve js/'i kopyalar). Ekranlar uygulamanın kendi akışıdır: metin "Okunan Metin"
   kutusuna yazılır, analizi sayfa yapar. Listeler gerçek bir ürünün etiketi değildir (seçildi); marka adı yok.
   1 gıda sonucu, 2 açılış (fotoğraf / barkod), 3 kozmetik sonucu, 4 ansiklopedi sayfası, 5 Profilim. 6 satın alma ekranı: mağaza sayfasında
   kullanılmaz, ürünlerin inceleme görüntüsüdür; fiyatlar urunler.json fiyat_usd (App Store Connect'teki ABD fiyatı), simülatörde mağaza olmadığı için
   teklif burada verilir, ekranın kendisi uygulamanındır */
(function(){
  var S=window.__sahne;
  if(!S||document.readyState!=="complete"||window.__sahneBasladi||location.protocol==="about:")return;
  window.__sahneBasladi=1;
  function ustBosluk(){var d=document.createElement("div");d.style.cssText="position:absolute;padding-top:env(safe-area-inset-top)";document.body.appendChild(d);
    var u=parseFloat(getComputedStyle(d).paddingTop)||0;d.remove();return u}   // durum çubuğu (simülatörde gerçek değer, tarayıcıda 0)
    var AD={1:"ocr.html",2:"ocr.html",3:"ocr.html",4:"ansiklopedi.html?id=E250",5:"ocr.html#profil",6:"ocr.html#profil"}[S.no],IZ="sahne"+S.no+S.dil;
  if(sessionStorage.getItem("sahne")!==IZ){   // ilk çalışma: temiz depo, dil ve (1, 5) profil; sonra sahnenin sayfası açılır
    localStorage.clear();sessionStorage.setItem("sahne",IZ);
    localStorage.setItem("dil",S.dil);
    localStorage.setItem("fa",JSON.stringify({izin:false,t:Date.now()}));
    if(S.no===1||S.no===5)localStorage.setItem("profil",JSON.stringify({al:["allergen_nuts","allergen_milk"],vegan:false}));
    var u=new URL(AD,location.href).href;
    if(location.href===u)location.reload();else{location.href=u;if(u.split("#")[0]===location.href.split("#")[0])location.reload()}
    return;
  }
  var L={
    1:{mode:"gida",tr:"İçindekiler: Buğday unu, şeker, bitkisel yağ (palm), fındık (%12), kakao kitlesi, yağsız süt tozu, glikoz şurubu, emülgatör (soya lesitini), kabartıcı (sodyum bikarbonat), tuz, renklendirici (E150d), aroma verici.",
       en:"Ingredients: Wheat flour, sugar, vegetable oil (palm), hazelnuts (12%), cocoa mass, skimmed milk powder, glucose syrup, emulsifier (soya lecithin), raising agent (sodium bicarbonate), salt, colour (E150d), flavouring."},
    3:{mode:"koz",tr:"Ingredients: Aqua, Glycerin, Cetearyl Alcohol, Butyrospermum Parkii Butter, Niacinamide, Panthenol, Methylparaben, Parfum, Butylphenyl Methylpropional, Linalool, Limonene, Citric Acid.",
       en:"Ingredients: Aqua, Glycerin, Cetearyl Alcohol, Butyrospermum Parkii Butter, Niacinamide, Panthenol, Methylparaben, Parfum, Butylphenyl Methylpropional, Linalool, Limonene, Citric Acid."}
  };
  function bekle(f,ms){return new Promise(function(ok,no){var s=Date.now();(function d(){var v;try{v=f()}catch(e){}if(v)return ok(v);
    if(Date.now()-s>ms)return no(new Error("zaman aşımı"));setTimeout(d,150)})()})}
  function dur(ms){return new Promise(function(r){setTimeout(r,ms)})}
  var is=bekle(function(){return window.DIL_HAZIR},20000).then(function(){return window.DIL_HAZIR}).then(function(){return document.fonts.ready});
  if(L[S.no])is=is.then(function(){return bekle(function(){return typeof IDX!=="undefined"&&IDX},20000)}).then(function(){
    document.getElementById("m-"+L[S.no].mode).click();return dur(300);
  }).then(function(){HSCAN=true;document.getElementById("metin").value=L[S.no][S.dil];run();
    return bekle(function(){return document.querySelector("#sonuc .resbar")&&document.querySelectorAll("#sonuc .res").length},20000);
  }).then(function(){return dur(1200)}).then(function(){var e=document.getElementById("sonuch");scrollTo(0,e.getBoundingClientRect().top+scrollY-ustBosluk()-12)});
  if(S.no===4)is=is.then(function(){return bekle(function(){return document.querySelector("#ana .risk")},20000)}).then(function(){return dur(1500)}).then(function(){
    var k=document.querySelector("#ana .rozetkut button[aria-label]");if(k)k.click()});   // ilk rozet kutlaması kendi düğmesiyle kapatılır
  if(S.no===5)is=is.then(function(){return bekle(function(){return document.querySelector("#profil label.pc")},20000)});
  if(S.no===6)is=is.then(function(){return bekle(function(){return document.querySelector("#profil label.pc")&&typeof premiumAc==="function"},20000)}).then(function(){
    var F=S.fiyat;magazaVar=function(){return true};
    magazaTeklifler=function(k){var u=PREMIUM_AYAR.urun,o=omurUrun(k);function f(id){return {id:id,fiyat:"$"+F[id]}}
      var r={aylik:f(u.aylik),yillik:f(u.yillik),omur:f(o)};r.omur.kademe=k;return Promise.resolve(r)};
    premiumAc(null,null);return bekle(function(){var b=document.querySelector(".premal");return b&&!b.disabled&&/\$/.test(b.textContent)},20000)});
  is.then(function(){return dur(1500)}).then(function(){document.activeElement&&document.activeElement.blur();
    window.__sahneSonuc=JSON.stringify({ok:true,no:S.no,dil:S.dil,dil_sayfa:document.documentElement.lang,sayfa:location.pathname,y:scrollY})
  }).catch(function(e){window.__sahneSonuc=JSON.stringify({ok:false,hata:String(e&&e.message||e)})});
})();
