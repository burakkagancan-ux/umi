/* Arayüz: açılış modu, alt menü, fotoğraf kırpma ve OCR (fotoğraf seçilince ve çerçeve değişince kendiliğinden okunur). Sayfadaki son betik; açılış işlemleri burada başlar. */
/* Açılış: veri yüklemesi ve mod, tüm betikler yüklendikten ve dil dosyası (js/dil.js, DIL_HAZIR) geldikten sonra başlar.
   Arayüz metinleri t() ile okunduğu için ekrana yazan hiçbir iş dil yüklenmeden çalışmaz. */
getJson("data/e_aciklama.json").then(function(a){ABOUT=a.about||{}}).catch(function(){ABOUT={}});
DIL_HAZIR.then(function(){
  // Sonuç gelene kadar "Sonuç" başlığı yerine fotoğraf ipuçları görünür (ocr.html .ipucu)
  new MutationObserver(function(){document.body.classList.add("sonuclu");if(SONUC_KAYDIR&&(Date.now()-SONUC_KAYDIR>20000))SONUC_KAYDIR=false;if(SONUC_KAYDIR){var sn=$("sonuc"),sh=$("sonuch");if(sn.firstElementChild||!sonucAraMesaj(sn.textContent))SONUC_KAYDIR=false;if(sh&&sh.scrollIntoView&&!sonucGorunur())sh.scrollIntoView({block:"start"})}}).observe($("sonuc"),{childList:true,characterData:true,subtree:true});
  if($("sonuc").firstElementChild)document.body.classList.add("sonuclu");   // gözlemciden önce çizilen sonuç gizli kalmasın
  // "Örnek metin dene" ocr.html'de disabled: işleyici (arayuz_sonuc.js) ve sonucu görünür kılan gözlemci kurulmadan dokunulursa dokunma kaybolur
  // ya da sonuç gizli çizilir (18.12.2026, CI kabul/firebase_analitik A4; test/arayuz/15_erken_tiklama.js 3-4)
  ORNEK_B.disabled=false;   // DOM'da yalnız ?ornek=1 ile (js/arayuz_sonuc.js)
  besinYukle();
  loadDb();
  sonucGeriAl();
  setMode(MODE,false);
  sonCiz();   // Son Okutulanlar (js/arayuz_son.js); sonuç gelince gizlenir (css/ocr.css body.sonuclu)
  if(typeof barkodGeriAl==="function")barkodGeriAl();   // kamera açılırken sayfa yeniden yüklendiyse bulunamayan barkod geri gelir
  window.addEventListener("hashchange",tabSync);tabSync();
  kayitProfil();
  rozetProfil();
  window.addEventListener("hashchange",rozetHash);rozetHash();
  ekleProfil();window.addEventListener("hashchange",ekleHash);ekleHash();
  ekleSunucu(EKLE_AYAR.tazeSn,rozetGoster);   // ürün rozetleri: sunucudaki doğrulanmış sayım (G-02)
  toplulukProfil();window.addEventListener("hashchange",toplulukHash);toplulukHash();   // ortak hedef ve eksik ürünler (G-04)
  aylikProfil();window.addEventListener("hashchange",aylikHash);aylikHash();   // Aylık Özetim (U-09, js/arayuz_aylik.js)
  olcumAc();   // A-03: günlük açan cihaz, yeni cihaz, geri dönüş (js/arayuz_olcum.js)
  ulkeSor();   // dil değiştikten sonra bir kez (js/arayuz_profil.js)
  yerelBasla();   // uygulamada: yerel tarayıcı/seçici var mı, okuma modeli ısınsın (aşağıda)
});
/* Sonucun özet kartı ve "Sonuç" başlığı ilk ekranda, alt menünün üstünde görünüyor mu (18.12.2026): sonuç varken giriş bölümü tek satıra
   indiği için 390x844'te kaydırma gerekmiyor, sayfa başı (başlık, tür seçici, Yeni Tarama) yerinde kalır; küçük ekranda (320x568) ve fotoğraf
   okumasından sonra (fotoğraf sonucu aşağı iter) sonuca kaydırılır (U1; denetim RF-01, 21.12.2026) */
function ustBosluk(){return parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0}   // iOS durum çubuğu (tema.css --ust)
/* Alt menünün tam boydaki üst kenarı: menü aşağı kaydırınca küçülür, yukarı kaydırınca büyür (js/alt_menu.js). Küçük haline göre yerleştirilen
   satır menü büyüyünce altında kalıyordu (23.12.2026). Ölçüm geçişsizdir (tema.css .tabbar.tamboy), menünün o anki hali geri konur. */
function altSinir(){
  var tb=document.querySelector(".tabbar"),y,k;if(!tb)return innerHeight;
  k=tb.classList.contains("kucuk");tb.classList.add("tamboy");tb.classList.remove("kucuk");
  y=tb.getBoundingClientRect().top;
  if(k)tb.classList.add("kucuk");tb.getBoundingClientRect();tb.classList.remove("tamboy");
  return y;
}
function sonucGorunur(){
  var oz=document.querySelector("#sonuc .ozet");if(!oz)return false;
  var r=oz.getBoundingClientRect(),sh=$("sonuch"),ust=ustBosluk();
  var c=oz.querySelector(".oz-cip"),alt=c?c.getBoundingClientRect().bottom:r.top+Math.min(r.height,90);   // riskli madde varsa ilk çipi de görünmeli (UX-04)
  return r.top>=ust&&alt<=altSinir()&&(!sh||sh.getBoundingClientRect().top>=ust);
}
/* Katkı sorusu (js/arayuz_barkod.js) çizilince düğmeleri ve "hatırla" satırı alt menünün üstünde kalacak kadar kaydırılır; özetteki riskli madde
   çipleri (yoksa özet kartı) ekrandan çıkmaz: önce ürünün uyarısı görünür (UX-04). Kare beklenir: önce sonucun kendi kaydırması biter.
   Kullanıcı bu sonuçta sayfayı kendisi kaydırdıysa, alt sayfa açıksa ya da okunan metni düzeltiyorsa dokunulmaz. ad ("katki", "besin"): soru her
   yeniden çizimde baştan kurulur, ürün başına bir kez kaydırılır (yoksa yazarken metin kutusu ekrandan çıkıyordu; bozma turu bulgu 1). */
function soruGorunsun(d,ad){requestAnimationFrame(function(){
  var lb=d.isConnected&&d.querySelector("label"),oz=document.querySelector("#sonuc .oz-cipler")||document.querySelector("#sonuc .ozet"),bar=document.querySelector("#sonuc .resbar");
  if(!lb||!oz||!$("sheet").hidden||(OKU.okundu&&KULLANICI_KAYDI===OKU.n)||document.activeElement===$("metin"))return;
  if(ad&&BARKOD){var g=BARKOD.kaydi||(BARKOD.kaydi={});if(g[ad])return;g[ad]=1}
  var eksik=lb.getBoundingClientRect().bottom+8-altSinir(),pay=oz.getBoundingClientRect().top-ustBosluk()-(bar?bar.offsetHeight:0)-6;
  if(eksik>0&&pay>0)window.scrollBy({top:Math.min(eksik,pay),behavior:"instant"});
})}
/* Rozetler (js/arayuz_rozet.js): kutlama kartı özetin altına (denetim RF-02, 21.12.2026: üstte özeti ilk ekrandan aşağı itiyordu) */
var ROZET_BEKLE=null;
function rozetGoster(c){if($("sonuc").querySelector(".resbar"))sonucAlt(c,true);else ROZET_BEKLE=c}
function rozetSonra(){if(ROZET_BEKLE&&$("sonuc").querySelector(".resbar")){sonucAlt(ROZET_BEKLE,true);ROZET_BEKLE=null}}

/* ---------- Alt menü: "Profil" sekmesi bu sayfadaki profil bölümünü açar ---------- */
function tabSync(){
  var prof=/^#(profil|rozetler|eklediklerim|topluluk|aylik)$/.test(location.hash);
  document.querySelectorAll(".tabbar a").forEach(function(a){if(a.getAttribute("data-tab")===(prof?"profil":"oku"))a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
  document.body.classList.toggle("mode-profil",prof);
  document.querySelector("h1").textContent=t(prof?"profil.baslik":"sayfa.baslik");
  document.title=t(prof?"profil.baslik":"sayfa.baslik");
  if(prof&&CMP_IDS)closeCompare();
  if(prof&&location.hash!=="#profil"&&document.body.classList.contains("mode-kayit"))kayitKapat();   // Kaydedilen Ürünlerim hash kullanmaz: tarayıcı ileri/geri ile ikinci ekran üstüne açılmasın
  if(prof){$("pd").open=true;window.scrollTo(0,0)}
}
$("pd").addEventListener("toggle",function(){if(!$("pd").open&&location.hash==="#profil")history.replaceState(null,"",location.pathname+location.search);tabSync()});
try{if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(function(){})}catch(e){}

/* ---------- Kırpma: okunacak alanı seçme ---------- */
var CROP={x:0,y:0,w:1,h:1};   // görüntüye oranla (0-1)
var CROP_SURUK=false;         // çerçevenin tutamacı şu an sürükleniyor
function drawCrop(){var c=$("crop");c.style.left=CROP.x*100+"%";c.style.top=CROP.y*100+"%";c.style.width=CROP.w*100+"%";c.style.height=CROP.h*100+"%"}
function resetCrop(){CROP_SURUK=false;CROP={x:0,y:0,w:1,h:1};drawCrop()}
$("cropreset").onclick=function(){resetCrop();okuIste(0)};
(function(){
  var drag=null,MIN=0.08;
  function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
  $("crop").addEventListener("pointerdown",function(e){
    var h=e.target.getAttribute&&e.target.getAttribute("data-h");if(!h)return;
    e.preventDefault();e.target.setPointerCapture(e.pointerId);
    var r=$("pre").getBoundingClientRect();
    drag={h:h,r:r,x0:e.clientX,y0:e.clientY,c:{x:CROP.x,y:CROP.y,w:CROP.w,h:CROP.h},el:e.target};CROP_SURUK=true;
  });
  function move(e){
    if(!drag)return;e.preventDefault();
    var dx=(e.clientX-drag.x0)/drag.r.width,dy=(e.clientY-drag.y0)/drag.r.height,c=drag.c,h=drag.h;
    var x1=c.x,y1=c.y,x2=c.x+c.w,y2=c.y+c.h;
    if(h==="move"){var nx=clamp(c.x+dx,0,1-c.w),ny=clamp(c.y+dy,0,1-c.h);x1=nx;y1=ny;x2=nx+c.w;y2=ny+c.h}
    else{
      if(h.indexOf("w")>-1)x1=clamp(c.x+dx,0,x2-MIN);
      if(h.indexOf("e")>-1)x2=clamp(c.x+c.w+dx,x1+MIN,1);
      if(h.indexOf("n")>-1)y1=clamp(c.y+dy,0,y2-MIN);
      if(h.indexOf("s")>-1)y2=clamp(c.y+c.h+dy,y1+MIN,1);
    }
    CROP={x:x1,y:y1,w:x2-x1,h:y2-y1};drawCrop();drag.m=true;
  }
  function end(){if(drag&&drag.m)okuIste(800);drag=null;CROP_SURUK=false}   // çerçeve bırakılınca seçilen alan yeniden okunur
  $("crop").addEventListener("pointermove",move);
  $("crop").addEventListener("pointerup",end);$("crop").addEventListener("pointercancel",end);
})();
/* ---------- Fotoğrafın gelişi: dosya girdisi (web, eski kabuk) ya da uygulamanın yerel tarayıcısı / galeri seçicisi ----------
   Yeni kabukta (durum() tarayici/secici true) "Fotoğraf çek" telefonun kamerasını uygulamanın içinde açar, "Galeriden" sistemin fotoğraf
   seçicisini. Fotoğraf telefonda kalır: köprüden base64 geçmez (kaynak adıyla okunur), ekranda önizleme dosyasından gösterilir.
   Web'de, eski kabukta, yetenek yokken, model kendini sınayamadıysa ya da tarayıcı/seçici hata verdikten sonra dosya girdisi kullanılır
   (okuma.md §1). İzin dışındaki hata o yolu oturum boyunca kapatır: sonraki dokunuş sistemin kendi kamerasını/seçicisini açar. Bu seferlik
   hata (köprü kodu GECICI: ekran meşguldü, tek kare bozuktu, iCloud fotoğrafı inmedi) yolu kapatmaz; aynı yolda art arda ikincisi kapatır. */
var YEREL={yetenek:null,bozuk:false,saglam:null,isinma:null,taraKapali:false,secKapali:false,kaynak:null,acik:null,gecici:{foto:0,dosya:0}};
// yetenek: durum() yanıtı {tarayici, secici} (gelene kadar null); bozuk: isit saglam:false dedi (bu oturumda cihaz okuması yok);
// saglam: isit bu yüklemede sağlam dedi (true; cihaz okuması ancak o zaman katkıya açılır: okuKokAcik), bozuk dedi (false), henüz dönmedi ya da
// hüküm vermedi (null: yanıt ne bozuk ne sağlam, ör. sınama görseli çizilemedi; kabukta isit yok; js/yerel_oku.js yerelBozuk, yerelSaglam);
// isinma: isit'in bitişi (js/yerel_oku.js yerelIsinma; kabukta isit yoksa null): okuma süresi ondan sonra başlar;
// kaynak: ekrandaki fotoğrafın telefondaki adı {ad, yol} (dosya girdisinden geldiyse null); acik: yanıtı beklenen tarayıcı/seçici isteği {inp, t}
function yerelBasla(){   // açılışta bir kez (DIL_HAZIR): yetenek sorulur; model ısınır ve kendini sınar (ilk okuma beklemesin)
  var K=yerelKopru();if(!K)return;
  if(typeof K.durum==="function")Promise.resolve().then(function(){return K.durum()}).then(function(d){YEREL.yetenek=yerelYetenek(d)},function(){});
  if(typeof K.isit!=="function")return;
  var isi=Promise.resolve().then(function(){return K.isit({diller:yerelDiller(DIL.kod)})});YEREL.isinma=yerelIsinma(isi);
  isi.then(function(r){if(yerelBozuk(r))yerelBozulduYaz();else if(yerelSaglam(r))yerelSaglamYaz()},function(){});
}
/* Sınama sonucu ilk okumadan sonra da gelebilir (modelin ilk yüklenmesi uzun sürebilir; sonuca dönüşte ekrandaki metin sınamadan önce gelir).
   Cihaz okuması sınama olumlu dönene dek katkıya kapalıdır (okuKokAcik): bozuk gelirse geri alınacak soru ya da gönderim yoktur, ekrandaki
   cihaz metnine not düşülür; süren okuma Google'a gider (fotoOku). Sağlam gelirse bekleyen katkı sorusu o anda sorulur. */
function yerelBozulduYaz(){
  YEREL.bozuk=true;YEREL.saglam=false;
  if(typeof barkodKatkiYenile==="function")barkodKatkiYenile();   // köken kapandıysa ekrandaki soru ve "Yeniden dene" kartı kalkar
  if(!okuCihazli()||!$("metin").value.trim())return;
  OKU.not=true;
  if(!document.querySelector("#sonuc .okunot"))okuNot();
}
function yerelSaglamYaz(){
  YEREL.saglam=true;
  if(okuCihazli()&&typeof barkodKatkiYenile==="function")barkodKatkiYenile();
}
function fotoYerelMi(inp){
  var K=yerelKopru(),y=YEREL.yetenek;if(!K||!y||YEREL.bozuk)return false;
  return inp==="foto"?y.tarayici&&!YEREL.taraKapali&&typeof K.tara==="function":y.secici&&!YEREL.secKapali&&typeof K.sec==="function";
}
/* Kamera izni kapalı: iPhone'da tarayıcının KAMERA_IZIN hatası, Android'de izin reddedilen dosya girdisi (UmiKrom.java çağırır) */
function kameraIzniYaz(){
  var K=yerelKopru();if(!K)return;
  durumEylem(t("tara.izin"),t("tara.ayarlar"),function(){if(typeof K.ayarlar==="function")Promise.resolve().then(function(){return K.ayarlar()}).catch(function(){})});
  durumGoster();
}
/* Fotoğraf isteğinin tek girişi (ana düğmeler dosya girdisinin dokunuşundan, kartlar doğrudan): inp "foto" kamera, "dosya" galeri.
   ayar.barkod false: tarayıcı barkod önermez (istek zaten bir barkoda ya da ürüne bağlı); ayar.ipucu: tarayıcıdaki yönerge. */
function fotoIste(inp,ayar){yerelAskida();if(fotoYerelMi(inp))yerelFotoIste(inp,ayar||{});else $(inp).click()}
/* Pencere bütün ekranı kaplar: istekten YEREL_AYAR.askida sonra sayfaya dokunulabiliyorsa açılmamıştır ya da kapanıp yanıt vermemiştir. Kilit
   bırakılır, yanıtsız yol oturum boyunca kapanır (dokunuş dosya girdisini açar); yoksa fotoğraf düğmeleri sayfa yenilenene dek ölü kalıyordu. */
function yerelAskida(){
  var a=YEREL.acik;if(!a||Date.now()-a.t<YEREL_AYAR.askida)return;
  YEREL.acik=null;if(a.inp==="foto")YEREL.taraKapali=true;else YEREL.secKapali=true;
}
// Seçim yapılmadan kapandı: kart ve besin tablosu istekleri biter (bir sonraki ana düğme fotoğrafı onlara bağlanmasın)
function fotoIptal(){if(typeof barkodKartIptal==="function")barkodKartIptal();if(BESIN_EKLE&&BESIN_EKLE.n==null)BESIN_EKLE=BESIN_EKLE.onceki||null}   // ekrandaki fotoğraf tablo fotoğrafıysa bağı geri gelir
function yerelFotoIste(inp,ayar){
  if(YEREL.acik)return;   // çift dokunuş ikinci pencere açmasın
  var is=YEREL.acik={inp:inp,t:Date.now()},n0=OKU.n,m0=$("metin").value;
  var K=yerelKopru(),kam=inp==="foto",dil=yerelDiller(DIL.kod),barkod=kam&&ayar.barkod!==false;
  if(barkod&&typeof barkodOffYukle==="function")barkodOffYukle();   // gömülü barkod verisi nişan alınırken insin (C-21)
  Promise.resolve().then(function(){
    if(!kam)return K.sec({diller:dil,yazi:{vazgec:t("sec.vazgec")}});   // vazgec: fotoğraf inerken çıkan perdedeki düğme
    return K.tara({diller:dil,barkod:barkod,yazi:{ipucu:ayar.ipucu||$("camtxt").textContent,cek:t("foto.cek"),kapat:t("ortak.kapat"),
      isik:t("tara.isik"),barkod:t("tara.barkod"),hata:t("tara.cekilemedi"),okunuyor:t("ocr.okunuyor_cihaz")}});
  }).then(function(r){
    if(YEREL.acik===is)YEREL.acik=null;else if(OKU.n!==n0||$("metin").value!==m0)return;   // askıda sayılmış isteğin geç yanıtı: arada gelen fotoğrafı ya da yazılan metni ezmesin
    if(!r||r.iptal){fotoIptal();return}
    if(kam&&r.barkod){YEREL.gecici.foto=0;fotoIptal();if(typeof barkodIsle==="function")barkodIsle(String(r.barkod));return}   // tarayıcı barkod gördü: ürün aranır, fotoğraf okunmaz
    if(typeof r.kaynak!=="string"||!r.kaynak||typeof r.yol!=="string"||!r.yol)throw new Error("YEREL_YANIT");
    YEREL.gecici[kam?"foto":"dosya"]=0;
    yerelFotoGeldi(r);
  }).catch(function(e){
    if(YEREL.acik!==is)return;YEREL.acik=null;fotoIptal();
    if(e&&e.code==="KAMERA_IZIN"){   // izin kapalı: yol kapanmaz, kullanıcı Ayarlar'dan açıp yeniden deneyebilir
      kameraIzniYaz();return;
    }
    var gec=!!e&&e.code==="GECICI"&&++YEREL.gecici[kam?"foto":"dosya"]<2;   // bu seferlik hata: yol açık kalır, yeniden denenir
    if(!gec){if(kam)YEREL.taraKapali=true;else YEREL.secKapali=true}
    durumEylemKaldir();ST.textContent=t(kam?(gec?"tara.cekilemedi":"tara.hata"):"sec.hata");durumGoster();
  });
}
function fotoBirak(){var im=$("pre");if(im.src&&im.src.indexOf("blob:")===0)URL.revokeObjectURL(im.src)}
/* Fotoğraf ekrana geldi: kırpma alanı açılır, giriş bölümü tek satıra iner (css body.fotolu: fotoğrafın başı ve okuma durumu ilk ekranda
   kalsın; denetim RF-01), süren okuma bırakılır. Ayrı düğme yok: fotoğraf gelince okunur. */
function fotoAcildi(){
  $("cropwrap").style.display="block";$("cropbar").style.display="flex";resetCrop();document.body.classList.add("fotolu");
  OKU.n++;OKU.okundu=false;OKU.t0=Date.now();if(OKU.iptal)OKU.iptal();
  kirpKaldir();besinFotoSecildi();if(BESIN_EKLE)BESIN_EKLE.not=OKU.not;   // tablo fotoğrafı içeriğin notunu silmez (yaz())
  if(typeof barkodFotoSecim==="function")barkodFotoSecim();
  var r=$("cropwrap").getBoundingClientRect(),g=document.querySelector(".giris");   // kart düğmesinden gelindiyse sayfa aşağıdadır: fotoğrafa dönülür
  if((r.top<ustBosluk()||r.top+48>altSinir())&&g&&g.scrollIntoView)g.scrollIntoView({block:"start"});
}
// Kamera (capture) ya da galeri/dosya: ikisi de aynı kırpma ve okuma akışına girer
function fotoSec(){
  var f=this.files[0];if(!f)return;var im=$("pre");
  fotoBirak();YEREL.kaynak=null;fotoAcildi();
  var n=OKU.n;
  im.onload=function(){im.onload=im.onerror=null;if(n===OKU.n)okuIste(0)};
  im.onerror=function(){im.onload=im.onerror=null;if(n===OKU.n)fotoAcilamadi()};   // resim olmayan ya da bozuk dosya (denetim ONYUZ-09: hiçbir ileti çıkmıyordu)
  im.src=URL.createObjectURL(f);
  this.value="";   // aynı dosya yeniden seçilebilsin
}
/* Yerel tarayıcıdan/seçiciden gelen fotoğraf: r {yol: önizleme dosyası, kaynak: telefondaki ad, boyut, sure: deklanşörden (seçimden) bu yana ms} */
function yerelFotoGeldi(r){
  var im=$("pre"),C=window.Capacitor;
  fotoBirak();YEREL.kaynak={ad:r.kaynak,yol:r.yol};fotoAcildi();
  if(typeof r.sure==="number"&&r.sure>0&&r.sure<60000)OKU.t0-=r.sure;   // süre deklanşörden sayılır (C-21)
  var n=OKU.n;
  // Önizleme okumadan sonra yüklenirse sonucu aşağı iter: sonuç yeniden görünür alana alınır
  im.onload=function(){im.onload=im.onerror=null;var sh=$("sonuch"),G=GIDILEN;
    if(n===OKU.n&&G&&G.n===n&&G.k.isConnected&&G.y===scrollY&&!CROP_SURUK)G.k.scrollIntoView({block:"start",behavior:"instant"});   // çiple gidilen kart; kullanıcı sonra kaydırmadıysa yerinde kalır
    if(n===OKU.n&&OKU.okundu&&!CROP_SURUK&&KULLANICI_KAYDI!==n&&document.querySelector("#sonuc .ozet")&&sh&&sh.scrollIntoView){
      if(!sonucGorunur())sh.scrollIntoView({block:"start"});
      var sr=document.querySelector("#sonuc .bkaynak label");if(sr)soruGorunsun(sr.closest(".bkaynak"));   // ilk çip görünür kalsa da soru menünün altına itilmiş olabilir (kaydırma çapası olmayan tarayıcı)
    }};
  // Önizleme açılamadı: bozuk görsel ve işe yaramayan çerçeve kalkar; telefondaki kaynaktan okuma sürer (Google'a gönderilecek görüntü yok, gorsel())
  im.onerror=function(){im.onload=im.onerror=null;if(n!==OKU.n)return;YEREL.kaynak.bozuk=true;$("cropwrap").style.display="none";$("cropbar").style.display="none";mesgulBitti()};
  im.src=C&&typeof C.convertFileSrc==="function"?C.convertFileSrc(r.yol):r.yol;
  okuIste(0);   // önizlemenin yüklenmesi beklenmez: okuma telefondaki kaynaktan yapılır
}
// Kullanıcı bu fotoğrafın sonucunda sayfayı kendisi kaydırdı (OKU.n): geç yüklenen önizleme onu sonucun başına geri çekmez
var KULLANICI_KAYDI=0;
["wheel","touchmove"].forEach(function(a){window.addEventListener(a,function(){if(OKU.okundu&&!CROP_SURUK)KULLANICI_KAYDI=OKU.n},{passive:true})});
$("foto").onchange=fotoSec;$("dosya").onchange=fotoSec;
$("foto").oncancel=$("dosya").oncancel=fotoIptal;
/* Açılamayan dosya: önizleme kapanır; önceki ürünün sonucu bu dosyanınki sanılmasın diye kalkar (okuma hatasıyla aynı kural: besin tablosu
   eki ve barkod kartı aynı ürüne aittir, onlarda kalır) */
function fotoAcilamadi(){
  var ek=!!besinEkBagi(OKU.n);
  fotoTemizle();
  if(!ek&&!BARKOD&&$("metin").value){$("metin").value="";$("sonuc").replaceChildren()}
  durumEylemKaldir();ST.textContent=t("foto.acilamadi");durumGoster();
}
// Seçilen fotoğrafı ekrandan kaldırır: kayıttan sonra, sekme değişince, örnek/barkod/kayıtlı ürün açılınca eski görsel kalmasın
function fotoTemizle(){
  var im=$("pre");fotoBirak();im.onload=im.onerror=null;im.removeAttribute("src");YEREL.kaynak=null;
  $("cropwrap").style.display="none";$("cropbar").style.display="none";resetCrop();document.body.classList.remove("fotolu");
  OKU.n++;OKU.bekle=false;OKU.okundu=false;OKU.not=false;clearTimeout(OKU.zam);OKU.zam=null;BESIN_EKLE=null;kirpKaldir();   // okuma kökeni (OKU.kok) fotoğrafa değil ekrandaki ürüne aittir: burada değişmez
  if(OKU.iptal)OKU.iptal();mesgulBitti();
  // Okuma hiç başlamadıysa bitti() çalışmaz: bekleyen "gitmedi" notu burada yerleşir. Ertelenir, çünkü çağıran kutudaki metni bundan sonra değiştirebilir (sonAcHak)
  if(typeof barkodGitmeyenYerles==="function")setTimeout(barkodGitmeyenYerles,0);
}
/* Okuma sürerken durum: #st (ekran okuyucuya duyurulur) ve fotoğrafın üstünde görünen şerit (#okudur, aria-hidden). Durum satırı fotoğrafın
   altında, çoğu ekranda görünür alanın dışında kalıyordu (denetim RF-01: okuma sürerken y=991, ekran altı 777). */
function mesgulYaz(m){
  ST.textContent=m;
  var d=$("okudur");if(!d||$("cropwrap").style.display==="none")return;   // fotoğraf görünmüyorsa durum satırı zaten yerinde
  $("okudurm").textContent=m;d.style.top=($("cropwrap").offsetTop+14)+"px";d.hidden=false;
}
function mesgulBitti(){var d=$("okudur");if(d)d.hidden=true}
/* Durum satırının altında tek eylem düğmesi ("Yeniden dene", "Ayarları aç"): durum metni değişince kendiliğinden kalkar */
var ST_EYLEM=null;
function durumEylemKaldir(){if(ST_EYLEM){ST_EYLEM.g.disconnect();ST_EYLEM.k.remove();ST_EYLEM=null;barkodTekrarAd()}}
function durumEylem(m,etiket,fn){
  durumEylemKaldir();ST.textContent=m;   // önce eski gözlemci bırakılır: bu yazımı kendi değişikliği sanıp yeni düğmeyi kaldırmasın
  if(etiket===t("ocr.tekrar")){var ve=document.querySelector("#sonuc .verieksik .steylem");if(ve)ve.remove()}   // aynı adlı iki düğme olmasın
  var k=el("div","row steylem"),b=el("button",null,etiket);b.type="button";
  // Düğme durum değişince kalkar: odak sayfanın başına düşmesin, durum satırında kalsın (klavye, ekran okuyucu)
  b.onclick=function(){if(document.activeElement===b){ST.tabIndex=-1;ST.focus({preventScroll:true})}fn()};k.appendChild(b);
  ST.insertAdjacentElement("afterend",k);
  var g=new MutationObserver(durumEylemKaldir);g.observe(ST,{childList:true,characterData:true,subtree:true});
  ST_EYLEM={k:k,g:g};barkodTekrarAd();
}
/* Durum satırı (ve varsa eylem düğmesi) görünür alanda değilse ortaya kaydırılır: hata iletisi fotoğrafın altında gözden kaçmasın */
function durumGoster(){
  var a=ST.getBoundingClientRect(),b=(ST_EYLEM?ST_EYLEM.k:ST).getBoundingClientRect();
  if((a.top<ustBosluk()||b.bottom>altSinir())&&ST.scrollIntoView)ST.scrollIntoView({block:"center"});
}
function prep(img,on){
  // Yalnızca seçilen alan okunur; kırpılan alan küçükse daha yüksek çözünürlükte gönderilir
  var W=img.naturalWidth,H=img.naturalHeight,sx=Math.round(CROP.x*W),sy=Math.round(CROP.y*H),sw=Math.max(1,Math.round(CROP.w*W)),sh=Math.max(1,Math.round(CROP.h*H));
  var max=1800,sc=Math.min(1,max/Math.max(sw,sh));
  var c=document.createElement("canvas");c.width=Math.round(sw*sc);c.height=Math.round(sh*sc);
  var x=c.getContext("2d");x.drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height);
  if(on){
    var d=x.getImageData(0,0,c.width,c.height),a=d.data,h=new Array(256).fill(0),i,g;
    for(i=0;i<a.length;i+=4){g=(a[i]*0.299+a[i+1]*0.587+a[i+2]*0.114)|0;a[i]=a[i+1]=a[i+2]=g;h[g]++}
    var n=c.width*c.height,lo=0,hi=255,s=0;
    for(i=0;i<256;i++){s+=h[i];if(s>n*0.02){lo=i;break}}s=0;
    for(i=255;i>=0;i--){s+=h[i];if(s>n*0.02){hi=i;break}}
    var r=Math.max(1,hi-lo);
    for(i=0;i<a.length;i+=4){g=Math.max(0,Math.min(255,((a[i]-lo)*255/r)|0));a[i]=a[i+1]=a[i+2]=g}
    x.putImageData(d,0,0);
  }
  return c;
}
/* Okuma: aynı anda tek okuma; sürerken yeni istek gelirse (çerçeve değişti, yeni fotoğraf) eski sonuç atılır, bekleyen işi (Google isteği,
   köprü beklemesi) bırakılır ve yeniden okunur. Aynı fotoğrafın ilk okuması yeni kayıt açar; çerçeve değişince yapılan yeniden okuma aynı kaydı günceller. */
var OKU={n:0,mesgul:false,bekle:false,okundu:false,zam:null,kok:{no:0,s:false,c:false,ts:false,tc:false},t0:null,not:false,iptal:null};
// kok: ekrandaki ürünün okuma kökeni (aşağıda); t0: fotoğrafın seçildiği/çekildiği an (C-21 süre ölçümü);
// not: "okuma net değil" notu gösterilir (orta güvenli cihaz okuması); iptal: süren okumanın bekleyen işini bırakır (yeni fotoğraf beklemesin)
/* Okuma kökeni (kural 1: doğrulanmamış okuma topluluk veritabanına gitmez; okuma.md §6). Köken metne değil ekrandaki ürüne bağlıdır: elle
   düzeltme, kırpma önerisi, kutuyu boşaltıp yeniden yazma ya da yapıştırma, tür değişimi, kayıt ve fotoğrafın kalkması kökeni DEĞİŞTİRMEZ.
   (22.12.2026'ya dek işaret metnin kendisine bağlıydı ve kutuda alt dize olarak aranıyordu: üç bozma turunda ve bağımsız incelemede metni
   değiştiren her yol ayrı bir sızıntı çıkardı.)
   s: içeriğe doğrulanmamış okuma karıştı (orta güven, "doğrulanamadı"); c: içerik cihazda okundu; ts, tc: eklenen besin tablosu fotoğrafının
   son okuması için aynısı (aynı fotoğrafın çerçevesi değişip yeniden okununca yenilenir; yeni tablo fotoğrafı eklenince ve, taban elle
   değişmişse, aynı fotoğraf yeniden okununca içeriğe katılır: okuKokKat).
   no: köken numarası; katkı isteği hazırlandığı kökene bağlıdır (okuKatkiAcik).
   Köken yalnız kutunun tamamı başka kaynakla değişince yenilenir (okuKokYeni): içerik fotoğrafının okuması yazılınca (fotoOku yaz), barkodla
   bulunan ürün (barkodGoster), kayıtlı ürün (kayitSonuc) ya da eski tarama (sonAcHak) kutuya konunca ve sonuca dönüşte saklanan kökenle
   (okuGeriYukle; okunamayan köken kapalı). Başka hiçbir yerde temizlenmez.
   Kayıtlı ürün ve eski tarama köken taşımaz, barkod bağları da yoktur: tek çıkışları ters sıradır (barkodEslestir) ve o, metnin geldiği son
   içerik fotoğrafının kökenini, sonradan eklenen tablolarınkiyle birlikte, ürüne katar (okuKokEkle; js/arayuz_barkod.js BARKOD_FOTO_KOK). */
function okuKokYeni(s,c){OKU.kok={no:OKU.kok.no+1,s:!!s,c:!!c,ts:false,tc:false}}
function okuKokTablo(s,c){OKU.kok.ts=!!s;OKU.kok.tc=!!c}
// Tablonun kökeni içeriğe katılır ve kalıcılaşır: yeni tablo fotoğrafı ilk kez eklenirken (besinEkMetin: kutuda duran önceki tablonun metni
// artık tabanın parçası) ve aynı fotoğraf yeniden okunurken taban elle değişmiş metinden bulunduysa (besinEkAyir 1. ve 2. durum)
function okuKokKat(){var k=OKU.kok;k.s=k.s||k.ts;k.c=k.c||k.tc;k.ts=k.tc=false}
/* Başka bir okumanın kökeni bu ürüne katılır, hiçbir bayrağı açmaz (ters sıra, barkodEslestir: eşleşen metin son içerik fotoğrafının
   metnidir; o ürüne sonradan eklenen tablonun bayrağı da gelir). Bilinmeyen köken kapalıdır. */
function okuKokEkle(k){var o=OKU.kok;if(!k||k.s!==false||k.ts===true)o.s=true;if(!k||k.c!==false||k.tc===true)o.c=true}
function okuCihazli(){return OKU.kok.c||OKU.kok.tc}
function okuKokTemiz(){var k=OKU.kok;return !(k.s||k.ts||k.c||k.tc)}   // hiçbir okuma bayrağı yok: saklanacak köken bilgisi de yok (barkodSakla)
/* Bir okumanın kökeni açık mı: doğrulanmış ve, cihazda okunduysa, model bu yüklemede kendini sağlam buldu (YEREL.saglam; sınama dönmediyse,
   bozuksa ya da kabukta yoksa kapalı) */
function okuKokAcik(s,c){return s===false&&(c===false||YEREL.saglam===true)}
/* Ekrandaki ürün katkıya (js/arayuz_barkod.js) kapalı mı: katkı sorusu, kendiliğinden gönderim ve "Yeniden dene" buna bakar */
function okuDogrulanmadi(){var k=OKU.kok;return !okuKokAcik(k.s||k.ts,k.c||k.tc)}
/* Katkı isteği (POST) gidebilir mi: istek hazırlandığı kökende (no) ve o köken açıkken gider (barkodWorker; köken bildirmeyen istek gitmez) */
function okuKatkiAcik(no){return typeof no==="number"&&no===OKU.kok.no&&!okuDogrulanmadi()}
/* Sonuca dönüş (js/arayuz_barkod.js barkodSakla/barkodGeriYukle): köken metinle birlikte saklanır; okunamayan köken kapalı sayılır */
function okuSakla(){var k=OKU.kok;return {kok:{s:k.s||k.ts,c:k.c||k.tc},not:OKU.not}}
function okuGeriYukle(o){
  var k=o&&o.kok&&typeof o.kok==="object"?o.kok:null;
  okuKokYeni(!k||k.s!==false,!k||k.c!==false);
  if(o&&o.not===true&&$("metin").value.trim())OKU.not=true;   // "Okuma net değil" notu dönüşte de durur (okuma.md §4)
}
function okuIste(ms){if(typeof barkodBirak==="function")barkodBirak();kirpKaldir();clearTimeout(OKU.zam);OKU.zam=setTimeout(function(){OKU.zam=null;fotoOku()},ms)}
/* Fotoğraf seçildi, sonucu daha gelmedi (yükleniyor, sırada ya da okunuyor); okuma hata verdiyse sürmüyordur (hata() t0'ı siler) */
function okuSuruyor(){return OKU.mesgul||OKU.zam!=null||(document.body.classList.contains("fotolu")&&!OKU.okundu&&OKU.t0!=null)}
/* Orta güvenli cihaz okumasının notu (okuma.md §4): her çizimden sonra (run) sonucun başına; metin elle değişince kalkar (js/arayuz_sonuc.js) */
function okuNot(){
  if(!OKU.not||!$("metin").value.trim()||sonucAraMesaj($("sonuc").textContent))return;   // "listeler yükleniyor" ara yazısına not konmaz: kaydırma bayrağı erken iniyordu
  var c=el("div","res u okunot");c.setAttribute("role","note");c.appendChild(el("div","ln",t("ocr.not_net")));
  sonucUst(c);
}
function fotoOku(){
  var im=$("pre"),yk=YEREL.kaynak;if(!im.getAttribute("src")||(!yk&&!im.naturalWidth))return;   // yerel kaynak önizlemesi yüklenmeden okunur
  if(!DIL_KURULDU){DIL_HAZIR.then(fotoOku);return}   // okuma durumu ham anahtarla yazılmasın; art arda gelen çağrıları OKU.mesgul birleştirir
  if(OKU.mesgul){OKU.bekle=true;if(OKU.iptal)OKU.iptal();return}
  var n=OKU.n,t0=Date.now(),tb=(yk&&!OKU.okundu&&OKU.t0)||t0,isler=[],b64=null;   // tb: yerel kaynağın ilk okumasında süre deklanşörden yazılır
  OKU.mesgul=true;OKU.iptal=function(){isler.splice(0).forEach(function(f){f()})};
  mesgulYaz(t("ocr.hazirlaniyor"));
  function gecerli(){return n===OKU.n&&!OKU.bekle}
  // Yeni fotoğrafın okuması başlarken önceki ürünün metni ve sonucu kalkar: okuma (Google ya da doğrulama) sürerken eski alerjen sonucu yeni
  // ürünün sanılmasın (okuma.md §4; bozma turu 17.12.2026 B7). Besin tablosu eki ve barkod kartı aynı ürüne aittir, kalır (hata() ile aynı koşul).
  if(!OKU.okundu&&!besinEkBagi(n)&&!BARKOD&&$("metin").value){$("metin").value="";$("sonuc").replaceChildren()}
  // kaynak (C-21 süre ölçümü): "c" ekrandaki metin cihazın okuması, "g" Google'ın; yok: ölçülmez (Tesseract). not: "okuma net değil" notu
  function yaz(tx,msj,V,dogrulanmadi,kaynak,not){
    if(!gecerli())return;
    mesgulBitti();
    // Besin tablosu karışık sırayla okunduysa sözcük kutularının konumundan kurulur (A-02 / O-27, js/besin.js besinKonumSec; yalnızca gıda)
    if(V&&MODE==="gida"&&BESIN_SOZ)tx=besinKonumSec(tx,V,BESIN_SOZ);
    var kok={s:!!dogrulanmadi,c:kaynak==="c"};   // bu okumanın kökeni (OKU.kok'un açıklaması; okuma.md §6)
    // Besin tablosunun fotoğrafı: okunan metin içerik metninin sonuna eklenir, aynı tarama güncellenir (js/arayuz_besin.js)
    if(besinEkBagi(n)&&typeof runBekleyen==="function")runBekleyen();   // tablo kutudaki metne eklenir: yazılıp henüz analiz edilmemiş düzeltme varsa önce o işlenir
    besinEkAyir(n);   // tablo eklendikten sonra kutu elle değiştiyse taban yeniden bulunur (bulunamazsa okuma forma gider)
    var E=besinEkBagi(n),yo=besinYenidenOku(n,tx,kok),tablo=!!E;
    // Tablo fotoğrafı içerik metninin yanına gelir: içeriğin notu kalır. Yeniden çekilen tablonun metni kutuya yazılmaz: kökeni formla taşınır
    // (besinYenidenOku), ürünün kökenine dokunmaz. Doğrulanmamış yeniden çekim içerik katkısını kapatmaz; değerleri ise katkıya gitmez.
    OKU.not=tablo?!!E.not||(yo==null&&!!not):!!not;
    if(yo!=null){OKU.okundu=true;ST.textContent=yo;return}
    var ek=besinEkMetin(n,tx);
    // Boş dönen tablo okuması (çerçeve boş alana kaydı) hiçbir şeyi doğrulamaz: tablonun kökeni olduğu gibi kalır (içerikte de böyle, aşağıda)
    if(ek!=null){if(String(tx||"").trim())okuKokTablo(kok.s,kok.c);besinEkUygula(ek,n);$("metin").value=ek;HSCAN=false;HOCR=true;OKU.okundu=true;ST.textContent=besinEkMesaj(ek,msj);run();return}
    // Yeni içerik okuması kutunun tamamını değiştirir: köken yenilenir. Aynı fotoğrafın yeniden okuması boş dönerse yenilenmez: boş alan
    // seçip kutuyu elle doldurmak doğrulanmamış okumayı aklamaz.
    if(String(tx||"").trim()||!OKU.okundu)okuKokYeni(kok.s,kok.c);
    $("metin").value=tx;HSCAN=!OKU.okundu;HOCR=true;OKU.okundu=true;
    var ilk=HSCAN&&!!tx.trim();
    if(ilk){rozetSay("dedektif",MODE,"f:"+rozetIz(tx),rozetGoster);olcumTarama("f",MODE)}   // aynı fotoğrafın yeniden okunması (çerçeve) sayılmaz
    // Yeni fotoğrafın sonucu görünür alana gelir (gözlemci yukarıda; denetim RF-01: özet fotoğrafın altında, ekran dışında kalıyordu).
    // Çerçeve sürüklenirken (sayfa parmağın altından kaçmasın) ve çerçeve değişince yapılan yeniden okumada kaydırılmaz: kullanıcı çerçeveyi düzeltmeyi sürdürebilir.
    if(HSCAN&&!CROP_SURUK)SONUC_KAYDIR=Date.now();
    if(typeof barkodFoto==="function")barkodFoto();ST.textContent=msj;run();
    // Süre (C-21) yalnız fotoğrafın ilk okuma denemesinin sonucu için, çizildikten sonra: yeniden okuma ilk değil (HSCAN), ilk denemesi hata
    // veren fotoğrafın sonraki okuması da sayılmaz (hata() OKU.t0'ı siler: bozma turu B6, bekleme süresi okuma süresine katılıyordu)
    if(ilk&&kaynak&&OKU.t0!=null)olcumSure(kaynak,OKU.t0);
    kirpOner(V);
  }
  // tekrar: "Yeniden dene" düğmesi (aynı fotoğraf yeniden okunur); yeniden denemenin sonucu değiştirmeyeceği hatalarda yok (js/yerel_oku.js ocrHata)
  function hata(m,tekrar){
    if(!gecerli())return;OKU.t0=null;mesgulBitti();
    // Yeni fotoğraf okunamadı (ör. aylık tavan): önceki ürünün metni ve sonucu kalmasın, kullanıcı onu bu ürününki sanmasın. Besin tablosu
    // eki ve barkod kartı aynı ürüne aittir, onlarda kalır. Mesaj fotoğrafın altında ekran dışında kalabilir: görünür yere kaydırılır.
    // (C-19 bozma turu 17.12.2026, O-1 ve O-2; test/arayuz/1_acilis_barkod_besin.js "okuma hatası")
    if(!OKU.okundu&&!besinEkBagi(n)&&!BARKOD&&$("metin").value){$("metin").value="";$("sonuc").replaceChildren()}
    if(tekrar)durumEylem(m,t("ocr.tekrar"),function(){okuIste(0)});else{durumEylemKaldir();ST.textContent=m}
    durumGoster();
  }
  function bitti(){OKU.mesgul=false;OKU.iptal=null;if(OKU.bekle){OKU.bekle=false;fotoOku()}else mesgulBitti();if(typeof barkodGitmeyenYerles==="function")barkodGitmeyenYerles()}
  function sn(){return dilSayi((Date.now()-tb)/1000,1,true)}
  // Gönderilecek görüntü (seçilen alan, JPEG base64). Yerel kaynakta önizleme henüz yüklenmemiş olabilir: yüklenmesi beklenir.
  function gorselB64(){return b64||(b64=prep(im,false).toDataURL("image/jpeg",0.85).split(",")[1])}
  function gorselYok(ad){var e=new Error(ad);e.gorsel=true;return e}   // gorsel: ağ hatası değil, fotoğraf açılamadı
  function gorsel(){return gorselHazir().then(gorselB64)}
  function gorselHazir(){
    if(im.naturalWidth)return Promise.resolve();
    if(yk&&yk.bozuk)return Promise.reject(gorselYok("GORSEL_HATA"));
    return new Promise(function(ok,no){
      isler.push(function(){no(gorselYok("GORSEL_BIRAK"))});
      var z=setTimeout(function(){no(gorselYok("GORSEL_SURE"))},5000);
      im.addEventListener("load",function(){clearTimeout(z);ok()},{once:true});
      im.addEventListener("error",function(){clearTimeout(z);no(gorselYok("GORSEL_HATA"))},{once:true});
    });
  }
  // Google Cloud Vision (Worker): {text, kutu…}; hata nesnesinde srv (sunucu yanıtı) ve kod ("tavan": aylık tavan dolu, C-19). İstek
  // YEREL_AYAR.googleSure sonra ya da okuma bırakılınca iptal edilir (denetim ONYUZ-03: yanıtsız istek okuyucuyu kilitliyordu).
  function google(g64){
    var ac=typeof AbortController==="function"?new AbortController():null,z=null;
    if(ac){z=setTimeout(function(){ac.abort()},YEREL_AYAR.googleSure);isler.push(function(){ac.abort()})}
    return fetch(OCR_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({image:g64,kutu:true}),signal:ac?ac.signal:undefined})
    .then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(!r.ok||j.error){var er=new Error(j.error||("HTTP "+r.status));er.srv=true;er.kod=j.kod;throw er}return j})})
    .then(function(j){clearTimeout(z);return j},function(e){clearTimeout(z);throw e});
  }
  // Sunucunun metni ve tarayıcının ham hatası ekrana yazılmaz, kod çevrilir (C-19: aylık tavan ve ağ başına günlük sınır; Tesseract'a düşülmez, okuma.md §2)
  function googleHata(e){if(e&&e.gorsel){hata(t("foto.acilamadi"),false);return}var h=ocrHata(e);hata(t(h.anahtar),h.tekrar)}
  // Worker okuması. y: Google yanıt veremez ya da boş dönerse kullanılacak cihaz metni (j: cihazın yanıtı); yoksa null
  // gec: süresinde dönmeyen cihaz okuması (sürüyor). Google da yanıt veremezse beklenir, gelirse "doğrulanamadı" notuyla kullanılır (bozma turu O1)
  function googleIle(msj,y,j,gec){
    mesgulYaz(msj);
    return gorsel().then(function(g){return gecerli()?google(g):null}).then(function(g){
      if(!g||!gecerli())return;
      if(String(g.text||"").trim()||!y)yaz(g.text||"",t("ocr.tamam_vision",{sn:sn()}),g,false,"g");else yaz(y,t("ocr.dogrulanamadi"),j,true,"c");
    },function(e){
      if(y){yaz(y,t("ocr.dogrulanamadi"),j,true,"c");return}
      if(!gec||e&&e.gorsel||!gecerli()){googleHata(e);return}
      return yerelSureli(gec,YEREL_AYAR.sure).then(function(g){return YEREL.bozuk?null:g},function(){return null}).then(function(g){
        var m=yerelMetin(g);if(m)yaz(m,t("ocr.dogrulanamadi"),g,true,"c");else googleHata(e)});
    });
  }
  // Sonuç yazılırken istisna olursa da bitti() çalışır, okuyucu kilitlenmez (B5); yazım hatası ağ sorunu gibi gösterilmez (2. tur Y4)
  function beklenmeyen(e){if(typeof console!=="undefined")console.error(e);hata(t("ocr.hata_genel"),true)}
  /* Mağaza uygulaması (C-04, C-18; js/yerel_oku.js, okuma.md §1 ve §4): fotoğraf telefonda okunur. Güven eşikteyse sonuç doğrudan, orta
     banttaysa "okuma net değil" notuyla gösterilir; Google'a gidilmez. Cihaz okuyamadıysa (boş metin, güven alt sınırın altında) Google'a
     gidilir; o sürerken sonuç yazılmaz, "doğrulanıyor" yazar (hızlı gösterilen eksik sonuç sonra uyarıya dönmesin). Google yanıt veremezse
     (tavan, internet) ya da boş dönerse cihaz metni "doğrulanamadı, kontrol edin" notuyla kullanılır. Doğrulanmamış cihaz metni katkıya gitmez (B2). */
  var K=YEREL.bozuk?null:yerelKopru();
  if(K&&OCR_URL){
    var ist={diller:yerelDiller(DIL.kod)},kr=yk?yerelKirp(CROP):null,birak=null;
    if(yk){ist.kaynak=yk.ad;if(kr)ist.kirp=kr}   // yerel kaynak: görüntü köprüden geçmez; dosya girdisinden gelen fotoğraf base64 gider
    mesgulYaz(t("ocr.okunuyor_cihaz"));
    // Köprü YEREL_AYAR.sure içinde dönmezse ya da hata verirse Google yolu (B4). Vazgeçilen fotoğraf (yeni fotoğraf, çerçeve değişti)
    // beklenmez ve Google'a gönderilmez (B6).
    var vazgec=new Promise(function(_,no){birak=no});isler.push(function(){birak(new Error("YEREL_BIRAK"))});
    var okunan=Promise.resolve().then(function(){if(!yk)ist.image=gorselB64();return K.metinOku(ist)});
    yerelSureli(Promise.race([okunan,vazgec]),YEREL_AYAR.sure,YEREL.isinma).then(function(j){
      if(!gecerli())return;
      var yol=YEREL.bozuk?"zayif":yerelKarar(j);   // okuma sürerken model kendini sınayamadı: metnine güvenilmez
      if(yol==="zayif")return googleIle(t("ocr.dogrulaniyor"),YEREL.bozuk?null:yerelMetin(j),j);
      yaz(j.text,t("ocr.tamam_cihaz",{sn:sn()}),j,yol==="orta","c",yol==="orta");
    },function(e){
      if(gecerli())return googleIle(t("ocr.okunuyor"),null,null,e&&e.message==="YEREL_SURE"?okunan:null);
    }).catch(beklenmeyen).then(bitti);
    return;
  }
  if(OCR_URL){
    googleIle(t("ocr.okunuyor"),null,null).catch(beklenmeyen).then(bitti);
    return;
  }
  // Gri ton + kontrast germe yalnızca yedek OCR'da (Tesseract) yarar; Google Vision kendi ön işlemesini yapar
  // Önizleme beklenir: yerel kaynakta henüz yüklenmemiş ya da açılamamış olabilir (prep burada istisna atınca okuyucu kalıcı kilitleniyordu)
  gorselHazir().then(function(){return prep(im,true)}).then(function(cv){return tesseractYukle().then(function(){
    return Tesseract.createWorker("tur+eng",1,{logger:function(m){if(m.status&&gecerli())mesgulYaz(m.status+(m.progress?" %"+Math.round(m.progress*100):""))}}).then(function(w){
      return w.recognize(cv).then(function(r){
        yaz(r.data.text,t("ocr.tamam",{sn:sn()}));
        return w.terminate();
      });
    }).catch(function(e){hata(t("ocr.hata",{m:e&&e.message?e.message:e}))});
  },function(){hata(t("ocr.bilesen_yok"))})},googleHata).catch(beklenmeyen).then(bitti);
}
/* Tesseract.js yalnızca OCR_URL boşsa ve ilk okumada yüklenir (19.10.2026: önceden her açılışta jsDelivr'den iniyordu, OCR_URL dolu olduğu için hiç kullanılmıyordu).
   Sürüm sabit + SRI; sürüm yükseltilirse integrity yeniden hesaplanır */
var TESS_YUK=null;
function tesseractYukle(){
  if(window.Tesseract)return Promise.resolve();
  if(!TESS_YUK)TESS_YUK=new Promise(function(ok,no){var s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
    s.integrity="sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F";s.crossOrigin="anonymous";
    s.onload=function(){ok()};s.onerror=function(){TESS_YUK=null;no()};document.head.appendChild(s)});
  return TESS_YUK;
}
/* ---------- Otomatik kırpma önerisi (A-04, 21.10.2026; saf mantık js/foto.js icerikBolge) ----------
   Fotoğrafın tamamı okunduğunda (çerçeve değiştirilmemişse) ve metinde içerik listesi başlığının dışında başka bölümler de varsa (besin tablosu,
   adres, uyarı, ikinci dil) öneri kartı (liste dışındaki alerjen iz uyarısı cümleleri korunur, kirpMetni): çerçeve listeye çizilir, "Yalnızca içerik listesini analiz et" yeni okuma yapmadan (sözcük kutularından)
   metni listeyle sınırlar. Kartta listenin dışında geçip sonuçtan çıkacak alerjen ve dikkat/uyarı maddeleri yazılır (ör. ayrı satırdaki
   "… içerebilir"). Temizlikte önerilmez: tehlike ve önlem ifadeleri içerik listesinin dışındadır. Gıdada besin tablosu metni korunur. */
var KIRP_ONERI=null,KIRP_SAY=0;   // KIRP_SAY: her kaldırmada artar; bekleyen karar ve eski kartın düğmesi geçersiz olur
/* Kart, o fotoğrafın okumasına (OKU.n) ve çerçevesine bağlıdır: yeni fotoğraf, çerçeve değişimi ya da yeni okuma kartı kaldırır, eski kartın
   düğmesi hiçbir şey yapmaz (bozma turu 21.10.2026). Veri (kozmetik/temizlik listesi) henüz yüklenmediyse yüklenince karar verilir; güvenlik
   denetimi (js/foto.js kirpGuvenli) veri ister: adres dışında atılacak satırlardaki her madde ve alerjen tutulan metinde yoksa öneri yok. */
function kirpKaldir(){KIRP_ONERI=null;KIRP_SAY++;document.querySelectorAll(".kirponer").forEach(function(x){x.remove()})}
function kirpOner(V){
  kirpKaldir();
  if(MODE==="tem"||!V||!Array.isArray(V.kutu)||!V.kutu.length)return;
  if(CROP.x!==0||CROP.y!==0||CROP.w!==1||CROP.h!==1)return;   // kullanıcı çerçeveyi kendisi seçti
  var n=KIRP_SAY,mode=MODE,tam=$("metin").value;
  var hazir=degHazir(mode,degBaglam())?Promise.resolve():mode==="koz"?loadK():Promise.reject();
  hazir.then(function(){
    if(n!==KIRP_SAY||MODE!==mode||$("metin").value!==tam)return;   // bu arada yeni fotoğraf, tür değişimi ya da elle düzeltme
    // Tablo konumdan kurulduysa öneri metnine kurulan tablo girer, Vision'ın karışık bölümü değil. İki okuma ayrıştıysa (metin = Vision
    // metni + kurulan tablo, şüpheli) öneri yok: kırpma ikisinden birini atıp belirsizliği sessizce çözerdi (bozma turu 22.10.2026)
    var K=mode==="gida"&&tam!==V.text&&BESIN_SOZ?besinKonumMetni(V,BESIN_SOZ):null;
    if(K&&tam!==K.metin)return;
    var plan=kirpPlan(V,DIL.kod,mode==="gida",K&&K.tablo);if(!plan)return;
    var bul=function(tx){return kirpBulgu(degerlendir(mode,tx,degBaglam(),PROF,""))};
    if(!kirpGuvenli(plan,bul).ok)return;
    var O={B:plan.B,metin:plan.metin,tam:tam,n:n};KIRP_ONERI=O;
    var c=el("div","res u kirponer");c.setAttribute("role","status");
    c.appendChild(el("div","t",t("foto.oneri.baslik")));
    c.appendChild(el("div","ln",t("foto.oneri.ne")));
    var cik=kirpCikanlar(mode,tam,plan.metin);
    if(cik.length)c.appendChild(el("div","ln",t("foto.oneri.cikacak",{l:cik.join(", ")})));
    var b=el("button",null,t("foto.oneri.uygula"));b.type="button";b.onclick=function(){kirpUygula(O)};c.appendChild(b);
    sonucUst(c);
  },function(){});
}
/* Listenin dışında kalıp sonuçtan çıkacaklar (yalnızca adres bölümünden gelebilir; öteki atılanlar güvenlik denetiminde): dikkat/uyarı
   seviyeli maddeler ve (gıdada) alerjenler */
function kirpCikanlar(mode,tam,kesik){
  try{
    var A=degerlendir(mode,tam,degBaglam(),PROF,""),K=degerlendir(mode,kesik,degBaglam(),PROF,""),var_={},o=[];
    K.items.forEach(function(it){var_[it.key]=1});
    A.items.forEach(function(it){if(it.rank>=2&&!var_[it.key])o.push(it.name)});
    if(mode==="gida"&&A.S&&K.S){Object.keys(A.S.allergen).forEach(function(k){var a=A.S.allergen[k],b=K.S.allergen[k];
      if((a.yes.length||a.may.length)&&!(b&&(b.yes.length||b.may.length)))o.push(alName(k))})}
    // Elle eklenen alerjen (bulgu 3, 12.12.2026): tam metinde var, kesikte yoksa çıkacaklar satırında adıyla yazılır
    ((PROF&&PROF.alOzel)||[]).forEach(function(ad){var a=ozelAraHepsi(tam,ad),b=ozelAraHepsi(kesik,ad);
      if((a.yes.length||a.may.length)&&!(b.yes.length||b.may.length))o.push(ozelGoster(ad,DIL.kod))});
    return o;
  }catch(e){return []}
}
function kirpUygula(O){
  if(!O||O!==KIRP_ONERI||O.n!==KIRP_SAY||$("metin").value!==O.tam){kirpKaldir();return}
  kirpKaldir();if(typeof barkodBirak==="function")barkodBirak();   // süren barkod araması uygulanan listeyi ezmesin
  CROP={x:O.B.x,y:O.B.y,w:O.B.w,h:O.B.h};drawCrop();
  $("metin").value=O.metin;HSCAN=false;HOCR=true;   // aynı tarama güncellenir (yeni kayıt açılmaz); okuma kökeni de aynı kalır (kısaltılan metin aynı okumadır)
  ST.textContent=t("foto.oneri.uygulandi");run();
  var s=$("sonuc");if(s&&s.scrollIntoView)s.scrollIntoView({block:"start"});
}
// Bu betik yüklenmeden seçilen fotoğraf (change işleyicisiz geçti) kaybolmasın: girişte bekleyen dosya betiğin sonunda (OKU ve okuma işlevleri tanımlandıktan sonra) okunur (18.12.2026; erken dokunma
// yarışı, test/arayuz/15_erken_tiklama.js 2). İkisi de doluysa son seçilen bilinemez; kamera önce.
["foto","dosya"].some(function(id){var g=$(id);if(g&&g.files&&g.files.length){fotoSec.call(g);return true}});
// Uygulamada dosya girdisine giden her dokunuş (etiket, klavye, ekran okuyucu) yerel tarayıcıya/seçiciye çevrilir; yoksa girdi olağan çalışır
["foto","dosya"].forEach(function(id){$(id).addEventListener("click",function(e){yerelAskida();if(fotoYerelMi(id)){e.preventDefault();yerelFotoIste(id,{})}})});
