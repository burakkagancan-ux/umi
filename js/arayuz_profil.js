/* Arayüz: Profilim (seçimler, kişisel bilgiler, BKİ, elle eklenen alerjenler, ayarlar, hakkında). Klasik betik; arayuz_ortak.js'ten sonra.
   Profil kartlarının kuralları saf mantıkta (js/profil_kart.js); burada yalnızca Profilim ekranı ve PROF. */
function profBos(){return {al:[],alOzel:[],kacin:[],kacinOzel:[],lactose:false,koku:false,astim:false,preg:false,emziriyorum:false,baby:false,child:false,vegan:false,veg:false,pku:false,pet:false,salt:false,cinsiyet:"",yas:null,boy:null,kilo:null}}
var PROF=profBos();
/* Aile profilleri (Premium, 18.12.2026): "Ben" depoda "profil" (eskisi gibi), üyeler "aile" {secili, uyeler:[{id, ad, p}]} (js/premium.js aileTemiz).
   Aile profilleri yalnız Premium açıkken kullanılır (kullanıcı kararı 19.12.2026; 18.12'deki "Premium yalnız yeni üye eklemek için"
   kuralının yerine). Premium yokken üyeler silinmez ve seçicide kilitli görünür; dokunmak satın alma ekranını açar; kullanılan profil
   "Ben"dir. Seçili üye depoda kalır (Premium dönünce geri gelir) ama aileSecili() onu döndürmez. Sessiz değil (bozma turu Y1
   18.12.2026: çocuğun uyarıları sessizce kayboluyordu): üye seçiliyken Premium bitmişse Profilim'de ve sonuçta "aile.kilit" notu
   (aileKilitNot). Güvenlik uyarıları ücretsiz kalır: her kişinin seçimleri "Ben" profilinde ücretsiz denetlenir; Premium aynı anda
   birden çok profil tutmaktır. Üyenin seçimleri Ben'e yazılmaz (E1: kayıt her zaman PROF_KIM'e). PROF her zaman kullanılan profilin alanlarıdır. */
var AILE=aileTemiz(depoJson("aile",null));
function aileDepoSecili(){return AILE.secili!=="ben"?AILE.uyeler.filter(function(u){return u.id===AILE.secili})[0]||null:null}
function aileSecili(){return premiumMi()?aileDepoSecili():null}
/* Üye seçiliyken Premium yok: sonuçlar Ben'e göre; kullanıcıya söylenir */
function aileKilitli(){return !premiumMi()&&!!aileDepoSecili()}
function aileKilitNot(){return aileKilitli()?el("p","ailekilit",t("aile.kilit")):null}   // canlı bölge değil: her çizimde yeniden oluşur, okuma sırasında okunur (bozma turu D3)
/* Premium sayfa açıkken bittiyse: yüklü PROF hâlâ üyenin; analizden önce Ben'e dönülür (run, js/arayuz_sonuc.js) */
function aileGecerli(){if(PROF_KIM!=="ben"&&!aileSecili()){profYukle();if(BDB&&$("profil")&&$("profil").childNodes.length)buildProfile();else updProfSum()}}
/* Yazmadan önce depodaki güncel aile kaydı okunur (iki sekme birbirinin değişikliğini ezmesin; bozma turu O1) */
function aileTaze(){if(!AILE_BEKLER)AILE=aileTemiz(depoJson("aile",null))}   // yazılamamış değişiklik varken bellekteki geçerli
/* Depoya yazılamayan (dolu ya da kapalı) seçimler bellekte tutulur ve kalıcı uyarı gösterilir (ONYUZ-06, 22.12.2026): PROF_BEKLER "Ben"in
   yazılamamış kopyası, AILE_BEKLER "aile" kaydı yazılamadı. Sonraki her yazımda, sayfa açılışında ve Profilim'e girişte
   yeniden denenir. Kopyası oturum deposunda ("prof_bekler", js/depo.js): başka sayfaya (Ansiklopedi) geçince ya da dil değişince alerji
   seçimi sessizce kaybolmasın; uyarı "uygulama kapanınca silinir" der (bozma turu 22.12.2026) */
var PROF_BEKLER=null,AILE_BEKLER=false;
(function(){var b=oturumJson("prof_bekler");if(!b)return;
  if(b.p&&typeof b.p==="object")PROF_BEKLER=b.p;
  if(b.aile){AILE=aileTemiz(b.aile);AILE_BEKLER=true}
  window.addEventListener("load",profDepola)})();
function profBekleYaz(){oturumYaz("prof_bekler",PROF_BEKLER||AILE_BEKLER?{p:PROF_BEKLER,aile:AILE_BEKLER?AILE:null}:null)}
var PROF_KIM="ben";   // PROF'un hangi profile ait olduğu (profYukle yazar; ilk çağrıdan önce tanımlı olmalı); kayıt her zaman ona gider, o anki seçime değil (bozma turu E1)
function profYukle(){
  PROF=profBos();var u=aileSecili(),sp=u?u.p:PROF_BEKLER||depoJson("profil",null);PROF_KIM=u?u.id:"ben";
  if(sp&&typeof sp==="object")Object.keys(PROF).forEach(function(k){if(sp[k]!==undefined)PROF[k]=sp[k]});
  if(!Array.isArray(PROF.al))PROF.al=[];if(!Array.isArray(PROF.alOzel))PROF.alOzel=[];
  ["kacin","kacinOzel"].forEach(function(k){PROF[k]=Array.isArray(PROF[k])?PROF[k].filter(function(x){return typeof x==="string"&&x}):[]});   // Kaçındıklarım (js/kacin.js); eski profilde yok
}
profYukle();
/* Seçenek: [profil alanı, çeviri anahtarı] */
var LIFE=[["baby","profil.secenek.baby"],["child","profil.secenek.child"],["preg","profil.secenek.preg"],["emziriyorum","profil.secenek.emziriyorum"],["vegan","profil.secenek.vegan"],["veg","profil.secenek.veg"],["pet","profil.secenek.pet"]];
var OTHER=[["lactose","profil.secenek.lactose"],["koku","profil.secenek.koku"],["astim","profil.secenek.astim"],["salt","profil.secenek.salt"],["pku","profil.secenek.pku"]];
/* Profilim'in altındaki sorumluluk reddi beyanı (metin i18n dosyalarında profil.sorumluluk.1-4) */
var SORUMLULUK=["profil.sorumluluk.1","profil.sorumluluk.2","profil.sorumluluk.3","profil.sorumluluk.4"];
function saveProf(){
  if(PROF_KIM==="ben"){PROF_BEKLER=JSON.parse(JSON.stringify(PROF));return profDepola()}
  aileTaze();var u=AILE.uyeler.filter(function(x){return x.id===PROF_KIM})[0];if(!u)return false;   // üye başka sekmede silinmişse yazılmaz
  u.p=JSON.parse(JSON.stringify(PROF));return aileYaz();
}
function aileYaz(){AILE_BEKLER=true;return profDepola()}
/* Bekleyen profil yazımlarını dener, uyarıyı günceller; hepsi yazıldıysa true */
function profDepola(){
  if(PROF_BEKLER&&profDepoYaz("profil",PROF_BEKLER))PROF_BEKLER=null;
  if(AILE_BEKLER&&profDepoYaz("aile",AILE))AILE_BEKLER=false;
  profBekleYaz();
  document.querySelectorAll(".profuyari").forEach(profUyariYaz);
  return !PROF_BEKLER&&!AILE_BEKLER;
}
/* Yer yoksa en eski tarama kayıtları birer birer silinip yeniden denenir (profil geçmişten önemlidir). Sorun yer değilse geçmiş geri konur */
function profDepoYaz(k,v){
  if(depoYaz(k,v))return true;
  var ilk=histLoad(),a=ilk.slice();   // en yeni başta (histAdd)
  while(a.length){a.pop();if(!histStore(a))break;if(depoYaz(k,v)){PROF_SILINEN+=ilk.length-a.length;if(typeof sonCiz==="function")sonCiz();return true}}
  if(a.length<ilk.length)histStore(ilk);
  return false;
}
var PROF_SILINEN=0;   // yer açmak için silinen eski tarama sayısı: kullanıcıya söylenir (kullanıcı kararı 28.12.2026), sayfadan çıkınca sıfırlanır
function profUyariYaz(d){var h=PROF_BEKLER||AILE_BEKLER,m=h?t("profil.kaydedilemedi"):PROF_SILINEN?t("profil.tarama_silindi",{n:PROF_SILINEN}):"";d.classList.toggle("bilgi",!h);if(d.textContent!==m)d.textContent=m}
function profUyari(){var d=el("div","profuyari");d.setAttribute("role","alert");profUyariYaz(d);return d}
window.addEventListener("hashchange",function(){if(location.hash!=="#profil")PROF_SILINEN=0;if(PROF_BEKLER||AILE_BEKLER)profDepola();else document.querySelectorAll(".profuyari").forEach(profUyariYaz)});
/* Profil değişince (aile üyesi seçimi, Premium açılıp kapanması) Profilim yeniden çizilir, ekrandaki sonuç yeni profile göre yenilenir */
function aileDegisti(){profYukle();if(BDB&&$("profil"))buildProfile();else updProfSum();if((typeof LAST!=="undefined"&&LAST.length)||$("metin").value.trim())run()}
/* Profilim › Aile: profil seçici (Ben + üyeler), üye ekleme (Premium) ve silme */
function aileBolum(){
  var sc=el("section","pbol pb-ai aile"),h=el("h2");
  h.innerHTML='<span class="pbic"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9.5" r="2.4"/><path d="M3 20c0-3.6 2.8-5.6 6-5.6s6 2 6 5.6M15 14.8c3 0 5.5 1.6 5.5 4.6"/></svg></span>';
  h.appendChild(document.createTextNode(t("aile.baslik")));sc.appendChild(h);
  sc.appendChild(el("p","mut",t("aile.not",{n:PREMIUM_AYAR.aileEnFazla})));
  var pm=premiumMi(),secili=aileSecili(),grp=el("div","aileseg");grp.setAttribute("role","radiogroup");grp.setAttribute("aria-label",t("aile.secim_aria"));
  [{id:"ben",ad:t("aile.ben")}].concat(AILE.uyeler).forEach(function(u){
    var on=(secili?secili.id:"ben")===u.id,kilit=!pm&&u.id!=="ben",b=el("button","ailep"+(on?" on":"")+(kilit?" kilit":""),u.ad);b.type="button";b.setAttribute("role","radio");b.setAttribute("aria-checked",on?"true":"false");
    if(kilit){var ki=el("span","ailekilitic");ki.setAttribute("aria-hidden","true");ki.innerHTML='<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';b.appendChild(ki);
      b.setAttribute("aria-description",t("aile.kilit_aria"))}   // ad (erişilebilir ad) değişmez: "Ayşe"; kilit ek açıklama
    b.onclick=function(){if(!premiumMi()){if(u.id!=="ben"){premiumAc("aile",b);return}if(!aileDepoSecili())return;aileTaze();AILE.secili="ben";aileYaz();aileDegisti();aileOdak();return}
      if(on)return;aileTaze();AILE.secili=u.id;aileYaz();aileDegisti();aileOdak()};
    grp.appendChild(b)});
  sc.appendChild(grp);
  var kn=aileKilitNot();if(kn)sc.appendChild(kn);
  // Premium yokken kilitli üyeler de silinebilir: silme hakkı ücretli değil (bozma turu 19.12 O4)
  if(!pm)AILE.uyeler.forEach(function(u){
    var ks=el("button","alt ailesil",t("aile.sil_ad",{ad:u.ad}));ks.type="button";
    ks.onclick=function(){if(!confirm(t("aile.sil_onay",{ad:u.ad})))return;aileTaze();AILE.uyeler=AILE.uyeler.filter(function(x){return x.id!==u.id});if(AILE.secili===u.id)AILE.secili="ben";aileYaz();aileDegisti();aileOdak()};
    sc.appendChild(ks)});
  if(secili){
    var sl=el("button","alt ailesil",t("aile.sil",{ad:secili.ad}));sl.type="button";
    sl.onclick=function(){if(!confirm(t("aile.sil_onay",{ad:secili.ad})))return;aileTaze();AILE.uyeler=AILE.uyeler.filter(function(u){return u.id!==secili.id});AILE.secili="ben";aileYaz();aileDegisti();aileOdak()};
    sc.appendChild(sl);
  }
  if(AILE.uyeler.length<PREMIUM_AYAR.aileEnFazla){
    var ek=el("button","alt aileekle","+ "+t("aile.ekle"));ek.type="button";
    ek.onclick=function(){if(!premiumMi()){premiumAc("aile",ek);return}aileEkleForm(ek)};
    sc.appendChild(ek);
  }
  return sc;
}
/* Profilim yeniden çizilince odak seçili profil düğmesine (eski düğme DOM'dan çıkıyor; bozma turu D2) */
function aileOdak(){setTimeout(function(){var y=document.querySelector('.aileseg [aria-checked="true"]');if(y)y.focus()},0)}
/* Başka sekmede profil, aile ya da Premium değişirse bu sekme de güncellenir (bozma turu O1) */
window.addEventListener("storage",function(e){if(e.key==="premium"&&typeof premiumDegisti==="function"){aileTaze();premiumDegisti();return}   // bitiş izlemesi de kurulur (yeniden sınama N1)
  if(e.key==="aile"||e.key==="profil"){if(e.key==="aile")AILE_BEKLER=false;else PROF_BEKLER=null;profBekleYaz();   // öteki sekmenin yazdığı geçerli
    aileTaze();aileDegisti()}});
function aileEkleForm(ret){
  var f=document.createElement("form");f.className="aileform";
  var l=el("label","pn"),i=document.createElement("input");l.appendChild(el("span",null,t("aile.ad")));i.type="text";i.maxLength=PREMIUM_AYAR.aileAdEnUzun;i.autocomplete="off";l.appendChild(i);f.appendChild(l);
  var uy=el("p","mut");uy.setAttribute("role","status");f.appendChild(uy);
  var b=el("button","premal",t("aile.ekle_dugme"));b.type="submit";f.appendChild(b);
  f.onsubmit=function(e){
    e.preventDefault();aileTaze();var ad=i.value.replace(/\s+/g," ").trim(),h=aileEkleHata(AILE,ad);
    if(!h&&ad.toLocaleLowerCase()===t("aile.ben").toLocaleLowerCase())h="ayni";   // "Ben" adıyla ikinci bir "Ben" olmasın (bozma turu D1)
    if(h){uy.textContent=t("aile.hata."+h,{n:PREMIUM_AYAR.aileEnFazla});return}
    var id="u"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    AILE.uyeler.push({id:id,ad:ad,p:profBos()});AILE.secili=id;aileYaz();closeSheet();aileDegisti();aileOdak();
  };
  openSheet(t("aile.ekle"),t("aile.ekle_not"),f,ret,"yuzen");setTimeout(function(){i.focus()},0);
}
/* Ülke seçenekleri: Ayarlar'daki kutu ve dil değişince çıkan soru ortak kullanır; "" = seçilmedi */
function ulkeSecenek(kutu,secili){
  [""].concat(ULKELER.slice().sort(function(a,b){return t("ulke.ad."+a.toLowerCase()).localeCompare(t("ulke.ad."+b.toLowerCase()),DIL.kod)})).forEach(function(k){var op=document.createElement("option");op.value=k;op.textContent=t(k?"ulke.ad."+k.toLowerCase():"ulke.secilmedi");if(k===secili)op.selected=true;kutu.appendChild(op)});
}
/* Ülkesini hiç seçmemiş kullanıcı dil değiştirince bir kez sorulur (kullanıcı kararı 28.12.2026): ülke o zamana dek dilden tahmin ediliyordu, dil değişince
   sessizce değişirdi. Kutuda önceki ülke seçili gelir. Kaydet seçimi yazar; kapatılırsa hiçbir şey yazılmaz ve yeniden sorulmaz. Başka bir pencere açıksa
   sonraki açılışta sorulur. Elle seçilmiş ülkede soru hiç kurulmaz (dilsec onchange). */
function ulkeSor(){
  var s=depoMetin("ulke_soru")||"";if(s.indexOf("sor:")!==0)return;
  if(ulkeKayitli()!==null){depoYazMetin("ulke_soru","1");return}
  if([].some.call(document.querySelectorAll('[aria-modal="true"]'),function(x){return x.getClientRects().length>0}))return;
  depoYazMetin("ulke_soru","1");
  var g=el("div","ulkesor pset"),l=el("label","pn"),k=document.createElement("select"),u=el("div","ayaruyari"),b=el("button","premal",t("kayit.kaydet"));
  k.setAttribute("aria-label",t("profil.ulke"));u.setAttribute("role","alert");b.type="button";
  ulkeSecenek(k,s.slice(4));
  l.appendChild(el("span",null,t("profil.ulke")));l.appendChild(k);g.appendChild(l);g.appendChild(u);g.appendChild(b);
  b.onclick=function(){
    if(!depoYazMetin("ulke",k.value)){u.textContent=t("profil.ayar_kaydedilemedi");return}
    var a=$("ulkesec");if(a)a.value=ulke();
    closeSheet();if(LAST.length||$("metin").value.trim())run();
  };
  openSheet(t("ulke.soru"),t("ulke.soru_not"),g,null);
}
var PROFIL_ODAK=false;   // "Yeniden dene"ye basıldı
function buildProfile(){
  var box=$("profil");box.textContent="";
  box.appendChild(profUyari());
  if(!BDB){
    box.appendChild(el("div","mut",t("profil.bilesen_gerekli")));
    if(BILESEN_YOK){   // indirilemedi: yeniden denenir (loadDb bitince Profilim yeniden çizilir; yine inmezse odak yeni düğmede kalır)
      var yr=el("div","row"),yb=el("button",null,t("ocr.tekrar"));yb.type="button";
      yb.onclick=function(){PROFIL_ODAK=true;yb.disabled=true;yb.textContent=t("gida.yukleniyor");loadDb()};
      yr.appendChild(yb);box.appendChild(yr);if(PROFIL_ODAK)yb.focus({preventScroll:true});
    }
    PROFIL_ODAK=false;return;
  }
  PROFIL_ODAK=false;
  box.appendChild(premiumKutusu());box.appendChild(aileBolum());   // Umi Premium ve aile profilleri (18.12.2026)
  function degisti(){saveProf();updProfSum();[b1,b4,b2,b3].forEach(function(b){if(b)b._upd()});if(LAST.length||$("metin").value.trim())run()}
  function cb(label,checked,on){var l=el("label","pc");var i=document.createElement("input");i.type="checkbox";i.checked=checked;i.onchange=function(){on(i.checked);degisti()};l.appendChild(i);l.appendChild(document.createTextNode(" "+label));return l}
  // Bölüm: başlık, isteğe bağlı kısa açıklama ve içerik kutusu (liste ya da kart)
  // Her bölümün kendi renkli simgesi (14.10.2026, kullanıcı isteği: profil daha renkli); renkler risk renklerinden ayrı
  var PBIC={uy:'<path d="M12 3l7 3v5c0 4.5-3 8.3-7 9.5C8 19.3 5 15.5 5 11V6z"/><path d="M9 12l2 2 4-4"/>',
    ki:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    ay:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    hk:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>'};
  function bolum(ad,not,cls,ik){var sc=el("section","pbol pb-"+ik),h=el("h2");h.innerHTML='<span class="pbic"><svg viewBox="0 0 24 24" aria-hidden="true">'+PBIC[ik]+'</svg></span>';h.appendChild(document.createTextNode(ad));sc.appendChild(h);if(not)sc.appendChild(el("p","mut",not));var k=el("div",cls);sc.appendChild(k);box.appendChild(sc);return k}
  // Açılır satır (kapalı başlar); başlıkta seçili sayısı görünür. n(): o satırdaki seçim sayısı
  function pdrop(ust,ad,n){var d=document.createElement("details");d.className="pdrop";var sm=el("summary","pt"),c=el("span","pcnt");sm.appendChild(el("span","pad",ad));sm.appendChild(c);   // ad kendi öğesinde: "1 seçili" sayısı adına yapışmasın
   d.appendChild(sm);ust.appendChild(d);
    d._upd=function(){var k=n();c.textContent=k?t("profil.secili",{n:k}):""};d._upd();return d}
  function abc(a){return a.map(function(x){return [x[0],t(x[1])]}).sort(function(x,y){return dilKarsilastir(x[1],y[1])})}
  var uy=bolum(t("profil.uyarilar"),t("profil.uyarilar_not"),"plist","uy"),
      kb=bolum(t("profil.kisisel"),t("profil.kilo_notu"),"pkart","ki"),
      ay=bolum(t("profil.ayarlar"),null,"plist pset","ay"),
      hk=bolum(t("profil.hakkinda"),null,"plist","hk");
  // Sizin için uyarılar: Alerjenler, Yaşam Evresi, Diğer (seçimler düğme gibi görünen onay kutuları)
  var b1=null,b2=null,b3=null,b4=null;
  b1=pdrop(uy,t("profil.alerjenler"),function(){return PROF.al.length+PROF.alOzel.length});b1.id="pd-alerjen";var g=el("div","pg");
  alAbc(BDB.meta.allergens).forEach(function(a){g.appendChild(cb(a[1],PROF.al.indexOf(a[0])>-1,function(v){PROF.al=PROF.al.filter(function(x){return x!==a[0]});if(v)PROF.al.push(a[0])}))});
  b1.appendChild(g);
  b1.appendChild(ozelAlerjenKutusu(degisti));
  b4=pdrop(uy,t("kacin.baslik"),function(){return PROF.kacin.length+PROF.kacinOzel.length});b4.appendChild(kacinKutusu(degisti));   // Kaçındıklarım
  b2=pdrop(uy,t("profil.yasam"),function(){return LIFE.filter(function(x){return PROF[x[0]]}).length});var g2=el("div","pg");
  abc(LIFE).forEach(function(x){g2.appendChild(cb(x[1],!!PROF[x[0]],function(v){PROF[x[0]]=v}))});
  b2.appendChild(g2);
  b3=pdrop(uy,t("profil.diger"),function(){return OTHER.filter(function(x){return PROF[x[0]]}).length});var g3=el("div","pg");
  abc(OTHER).forEach(function(x){g3.appendChild(cb(x[1],!!PROF[x[0]],function(v){PROF[x[0]]=v}))});
  b3.appendChild(g3);
  // Kişisel bilgiler: cinsiyet, yaş, boy, kilo (2×2) ve BKİ
  var g0=el("div","pg pnum");
  var cl=el("label","pn");cl.appendChild(el("span",null,t("profil.cinsiyet")));var cs=document.createElement("select");
  [["","profil.secin"],["kadin","profil.kadin"],["erkek","profil.erkek"]].forEach(function(o){var op=document.createElement("option");op.value=o[0];op.textContent=t(o[1]);if(PROF.cinsiyet===o[0])op.selected=true;cs.appendChild(op)});
  cs.onchange=function(){PROF.cinsiyet=cs.value;saveProf();updProfSum()};cl.appendChild(cs);g0.appendChild(cl);
  [["yas","profil.yas","profil.yil",0,120],["boy","profil.boy","birim.cm",80,220],["kilo","profil.kilo","birim.kg",2,300]].forEach(function(f){
    var l=el("label","pn");l.appendChild(el("span",null,t(f[1])));var i=document.createElement("input");i.type="text";i.inputMode="decimal";i.autocomplete="off";
    if(PROF[f[0]]!=null)i.value=dilSayi(PROF[f[0]],6);
    i.onchange=function(){var v=parseFloat(String(i.value).replace(",","."));if(isNaN(v)||v<f[3]||v>f[4]){PROF[f[0]]=null;i.value=""}else{PROF[f[0]]=f[0]==="yas"?Math.floor(v):v;i.value=dilSayi(PROF[f[0]],6)}saveProf();updProfSum();updBmi();if(LAST.length||$("metin").value.trim())run()};
    l.appendChild(i);l.appendChild(el("span","mut",t(f[2])));g0.appendChild(l)});
  kb.appendChild(g0);
  var bmiRow=el("div","bmi");kb.appendChild(bmiRow);
  function updBmi(){
    bmiRow.textContent="";
    var lab=el("span",null,t("profil.bki.etiket"));bmiRow.appendChild(lab);
    if(PROF.boy&&PROF.kilo){
      var v=PROF.kilo/Math.pow(PROF.boy/100,2),d=bkiDilim(v),c=[d.renk,t("profil.bki."+d.k)];
      var dot=el("span","bmidot");dot.style.background=c[0];bmiRow.appendChild(dot);
      var val=el("b",null,sayi(Math.round(v*10)/10)+" · "+c[1]);val.style.color=c[0];bmiRow.appendChild(val);
    }else bmiRow.appendChild(el("span","mut",t("profil.bki.girin")));
    var bb=el("button","info sm","i");bb.type="button";bb.setAttribute("aria-label",t("profil.bki.nedir"));
    bb.onclick=function(){bkiSayfa(bb)};
    bmiRow.appendChild(bb);
  }
  updBmi();
  // Ayarlar: dil, ülke, görünüm, barkodlu ürün katkısı (satırda ad solda, seçim sağda)
  // Dil: ilk seçenek "Sistem (<cihazın dili>)" kaydı siler ve cihaz dilini izler; elle seçim localStorage "dil"de kalır.
  // Sayfa seçilen dilde yeniden yüklenir (i18n/diller.json'daki her dil kendi adıyla)
  var dl=el("label","pn"),ds=document.createElement("select");ds.id="dilsec";ds.setAttribute("aria-label",t("profil.dil"));
  // Kayıt yoksa ya da desteklenmiyorsa hiçbir seçenek işaretlenmez, kutu ilk seçeneği (Sistem) gösterir: dilSec de cihaz dilini seçmiştir
  var dk=dilKayitli();
  [""].concat(Object.keys(DIL.bilgi)).forEach(function(k){var op=document.createElement("option");op.value=k;op.textContent=k?DIL.bilgi[k].ad:t("profil.dil_sistem",{ad:DIL.bilgi[dilCihaz()].ad});if(k)op.lang=k;if(k===dk)op.selected=true;ds.appendChild(op)});
  // Yazılamayan seçim uygulanmış gibi görünmez: kutu eski değerine döner, altta ileti çıkar (B3)
  var au=el("div","ayaruyari");au.setAttribute("role","alert");
  function yazildi(kutu,eski,oldu){au.textContent=oldu?"":t("profil.ayar_kaydedilemedi");if(!oldu)kutu.value=eski;return oldu}
  ds.onchange=function(){
    var once=ulke(),yeni=dilSec(ds.value||null,navigator.languages||[navigator.language],Object.keys(DIL.bilgi));
    if(!yazildi(ds,dk&&DIL.bilgi[dk]?dk:"",ds.value?depoYazMetin("dil",ds.value):depoSil("dil")))return;
    if(yeni!==DIL_SECILEN&&ulkeKayitli()===null&&!depoMetin("ulke_soru"))depoYazMetin("ulke_soru","sor:"+once);   // yeniden yüklenince ulkeSor
    location.reload();
  };
  dl.appendChild(el("span",null,t("profil.dil")));dl.appendChild(ds);ay.appendChild(dl);
  // Ülke: seçim localStorage "ulke"de ("" = seçilmedi); ülkeye özgü kartlar ve notlar buna göre gösterilir
  var ul=el("label","pn"),us=document.createElement("select");us.id="ulkesec";us.setAttribute("aria-label",t("profil.ulke"));
  ulkeSecenek(us,ulke());
  us.onchange=function(){if(!yazildi(us,ulke(),depoYazMetin("ulke",us.value)))return;if(LAST.length||$("metin").value.trim())run()};
  ul.appendChild(el("span",null,t("profil.ulke")));ul.appendChild(us);ay.appendChild(ul);
  // Görünüm: telefona göre, açık ya da koyu (js/tema.js; seçim cihaz deposunda "tema", hemen uygulanır)
  var tl=el("label","pn"),ts=document.createElement("select");ts.id="temasec";ts.setAttribute("aria-label",t("profil.tema"));
  [["","profil.tema.telefon"],["acik","profil.tema.acik"],["koyu","profil.tema.koyu"]].forEach(function(x){var op=document.createElement("option");op.value=x[0];op.textContent=t(x[1]);if(x[0]===temaSecim())op.selected=true;ts.appendChild(op)});
  ts.onchange=function(){var e=temaSecim();yazildi(ts,e,temaSec(ts.value))};
  tl.appendChild(el("span",null,t("profil.tema")));tl.appendChild(ts);ay.appendChild(tl);
  if(typeof barkodAyarKutusu==="function")ay.appendChild(barkodAyarKutusu());   // barkodlu ürün katkısı tercihi
  if(typeof olcumAyarKutusu==="function")ay.appendChild(olcumAyarKutusu());       // anonim kullanım sayımı (A-03)
  if(typeof faEklenti==="function"&&faEklenti()&&typeof faAyarKutusu==="function")ay.appendChild(faAyarKutusu());   // iOS: Google Analytics izni
  ay.parentNode.appendChild(au);
  ay.parentNode.appendChild(el("div","how",t("profil.dil_not")+" "+t("profil.ulke_not")));
  // Hakkında: sorumluluk reddi ve gizlilik (15.10.2026'dan beri yalnızca burada; Etiket Oku altbilgisinden kaldırıldı)
  var sr=document.createElement("details");sr.className="pdrop sorumlu";sr.appendChild(el("summary","pt",t("profil.sorumluluk_baslik")));
  SORUMLULUK.forEach(function(k){sr.appendChild(el("p",null,t(k)))});hk.appendChild(sr);
  var gk=document.createElement("details");gk.className="pdrop gzp";gk.appendChild(el("summary","pt",t("gizlilik.baslik")));
  var gl=document.createElement("ul");["gizlilik.1","gizlilik.2","gizlilik.3","gizlilik.4","gizlilik.5","gizlilik.6","gizlilik.7"].forEach(function(k){
    // gizlilik.7: ağ başına günlük Google okuma sınırının izi (C-19). Uygulamada cihaz içi okuma (köprü varsa) ve Google Analytics izni anlatılır
    if(k==="gizlilik.1"&&typeof yerelKopru==="function"&&yerelKopru())k=androidUygulama()?"gizlilik.1_android":"gizlilik.1_uygulama";
    if(typeof faEklenti==="function"&&faEklenti())k={"gizlilik.4":"gizlilik.4_uygulama","gizlilik.6":"gizlilik.6_uygulama"}[k]||k;
    gl.appendChild(el("li",null,t(k)))});gk.appendChild(gl);
  var gb=el("p","gzbag");gb.appendChild(disBag(null,"gizlilik.politika",UMI_SAYFA.gizlilik));gb.appendChild(disBag(null,"gizlilik.destek",UMI_SAYFA.destek));gk.appendChild(gb);   // denetim IOS-02
  hk.appendChild(gk);
  var yb=yontemBag("pbag","yontem.baslik"),yo=el("span","ok","›");yo.setAttribute("aria-hidden","true");yb.appendChild(yo);hk.appendChild(yb);   // E-01: renk ölçütleri, kaynak sırası, neyi yapmadığımız
  box.appendChild(el("p","mut pcihaz",t("profil.cihazda")));
  updProfSum();
}
/* BKİ dilimleri (WHO): üst sınır (dahil değil) ve renk; Profilim satırı ve bilgi sayfası aynı listeyi kullanır */
var BKI=[{k:"zayif",ust:18.5,renk:"#3B7DD8"},{k:"normal",ust:25,renk:"#2E8B57"},{k:"fazla",ust:30,renk:"#D98E04"},{k:"obez",ust:Infinity,renk:"#C2410C"}];
function bkiDilim(v){for(var i=0;i<BKI.length;i++)if(v<BKI[i].ust)return BKI[i];return BKI[BKI.length-1]}
/* BKİ bilgi sayfası (14.10.2026, kullanıcı isteği: düz uyarı kutusu karışık görünüyordu): formül kutusu, girilmişse kişinin değeri,
   renkli dilim satırları (kişinin dilimi vurgulu), not ve kaynak. 19.10.2026, kullanıcı isteği: alt sayfa çok büyüktü; ortada küçük yüzen pencere */
function bkiSayfa(ret){
  var b=el("div","bkis"),v=PROF.boy&&PROF.kilo?PROF.kilo/Math.pow(PROF.boy/100,2):null,dv=v!=null?bkiDilim(v):null;
  b.appendChild(el("div","bkif",t("profil.bki.formul")));
  if(dv){var sz=el("div","bkiv");sz.style.setProperty("--c",dv.renk);sz.appendChild(el("span",null,t("profil.bki.siz")));
    sz.appendChild(el("b",null,sayi(Math.round(v*10)/10)+" · "+t("profil.bki."+dv.k)));b.appendChild(sz)}
  var ls=el("div","bkil");
  BKI.forEach(function(d){var r=el("div","bkir"+(d===dv?" on":""));r.style.setProperty("--c",d.renk);
    r.appendChild(el("span","bkid"));r.appendChild(el("b",null,t("profil.bki."+d.k)));r.appendChild(el("span","bkia",t("profil.bki.aralik."+d.k)));
    if(d===dv)r.appendChild(el("span","bkit",t("profil.bki.siz_kisa")));ls.appendChild(r)});
  b.appendChild(ls);
  b.appendChild(el("p","bkin",t("profil.bki.not")));
  b.appendChild(el("p","mut",t("profil.bki.kaynak")));
  openSheet(t("profil.bki.baslik"),null,b,ret,"yuzen");
}
/* Listede olmayan alerjen: kullanıcı adını yazar, eklediklerini görür ve siler (PROF.alOzel; etiket metninde ozelAraHepsi ile aranır).
   Etikette yazılan ad seçili dilde gösterilir (ozelGoster); sözlükte olmayan adlar yazıldığı gibi kalır ve altta ayrıca belirtilir. */
var OZEL_EN_COK=30;
function ozelAlerjenKutusu(degisti){
  var k=el("div","pozel");k.appendChild(el("div","pt",t("profil.ozel.baslik")));
  var f=document.createElement("form"),i=document.createElement("input"),b=el("button",null,t("profil.ozel.ekle")),ls=el("div","pozl"),uy=el("p","mut"),sz=el("p","mut pozsz");
  i.type="text";i.maxLength=40;i.autocomplete="off";i.placeholder=t("profil.ozel.yer");i.setAttribute("aria-label",t("profil.ozel.baslik"));b.type="submit";
  f.appendChild(i);f.appendChild(b);k.appendChild(f);k.appendChild(uy);k.appendChild(ls);k.appendChild(sz);k.appendChild(el("p","mut",t("profil.ozel.not")));
  function ciz(){
    ls.textContent="";
    PROF.alOzel.forEach(function(ad){
      var g=ozelGoster(ad,DIL.kod),c=el("span","chip pozc",g),x=el("button","pozsil","×");x.type="button";x.setAttribute("aria-label",t("profil.ozel.sil",{ad:g}));
      x.onclick=function(){PROF.alOzel=PROF.alOzel.filter(function(y){return y!==ad});degisti();if(typeof hareketCik==="function")hareketCik(c,ciz);else ciz()};
      c.appendChild(x);ls.appendChild(c)});
    var yok=PROF.alOzel.filter(function(ad){return !ozelKayit(ad)});sz.textContent=yok.length?t("profil.ozel.sozluksuz",{l:yok.join(", ")}):"";
    var dolu=PROF.alOzel.length>=OZEL_EN_COK;i.disabled=b.disabled=dolu;uy.textContent=dolu?t("profil.ozel.cok",{n:OZEL_EN_COK}):"";
  }
  f.onsubmit=function(e){
    e.preventDefault();var ad=i.value.replace(/\s+/g," ").trim();i.value="";if(!ad)return;
    if(norm(ad).replace(/ /g,"").length<2){uy.textContent=t("profil.ozel.kisa");return}
    if(PROF.alOzel.some(function(y){return ozelAyni(y,ad)})){uy.textContent=t("profil.ozel.var",{ad:ozelGoster(ad,DIL.kod)});return}
    if(PROF.alOzel.length>=OZEL_EN_COK)return;
    PROF.alOzel.push(ad);ciz();degisti();i.focus();
  };
  ciz();return k;
}
/* Profilim › Kaçındıklarım: hazır gruplar (js/kacin.js KACIN_GRUP) ve kendi eklenen adlar. Uyarı değildir; sonuçta yalnızca gösterilir. */
function kacinKutusu(degisti){
  var k=el("div","pkacin");k.appendChild(el("p","mut",t("kacin.not")));
  var g=el("div","pg");
  KACIN_GRUP.map(function(x){return [x.id,t("kacin.grup."+x.id)]}).forEach(function(x){
    var l=el("label","pc"),i=document.createElement("input");i.type="checkbox";i.checked=PROF.kacin.indexOf(x[0])>-1;
    i.onchange=function(){PROF.kacin=PROF.kacin.filter(function(y){return y!==x[0]});if(i.checked)PROF.kacin.push(x[0]);degisti()};
    l.appendChild(i);l.appendChild(document.createTextNode(" "+x[1]));g.appendChild(l);
  });
  k.appendChild(g);
  var f=document.createElement("form"),lb=el("label","pkacinl"),i=document.createElement("input"),b=el("button",null,t("kacin.ekle")),ls=el("div","pozl"),uy=el("p","mut");
  uy.setAttribute("role","status");
  i.type="text";i.maxLength=40;i.autocomplete="off";lb.appendChild(el("span",null,t("kacin.alan")));lb.appendChild(i);b.type="submit";
  f.className="pkacinf";f.appendChild(lb);f.appendChild(b);k.appendChild(f);k.appendChild(uy);k.appendChild(ls);
  function ciz(){
    ls.textContent="";
    PROF.kacinOzel.forEach(function(ad){
      var c=el("span","chip pozc",ad),x=el("button","pozsil","×");x.type="button";x.setAttribute("aria-label",t("kacin.sil",{ad:ad}));
      x.onclick=function(){PROF.kacinOzel=PROF.kacinOzel.filter(function(y){return y!==ad});degisti();if(typeof hareketCik==="function")hareketCik(c,ciz);else ciz()};
      c.appendChild(x);ls.appendChild(c)});
    var dolu=PROF.kacinOzel.length>=KACIN_OZEL_EN_COK;i.disabled=b.disabled=dolu;if(dolu)uy.textContent=t("kacin.cok",{n:KACIN_OZEL_EN_COK});
  }
  f.onsubmit=function(e){
    e.preventDefault();var ad=i.value.replace(/\s+/g," ").trim();i.value="";uy.textContent="";if(!ad)return;
    if(ozelNorm(ad).replace(/ /g,"").length<2){uy.textContent=t("profil.ozel.kisa");return}
    if(PROF.kacinOzel.some(function(y){return ozelAyni(y,ad)})){uy.textContent=t("kacin.zaten",{ad:ad});return}
    if(PROF.kacinOzel.length>=KACIN_OZEL_EN_COK)return;
    PROF.kacinOzel.push(ad);ciz();degisti();i.focus();
  };
  ciz();return k;
}
/* Alerjen adları veriden (bilesenler.json meta.allergens; çevirisi i18n/veri "alerjen.<kimlik>"); sıralama dilin alfabesine göre */
function alAbc(a){return a.map(function(x){return [x[0],veriS(x[1],"alerjen."+x[0])]}).sort(function(x,y){return dilKarsilastir(x[1],y[1])})}
function alName(f){var a=(BDB&&BDB.meta.allergens)||[];for(var i=0;i<a.length;i++)if(a[i][0]===f)return veriS(a[i][1],"alerjen."+f);return f}
function updProfSum(){
  var n=(PROF.cinsiyet?1:0)+(PROF.kilo!=null?1:0)+(PROF.yas!=null?1:0)+(PROF.boy!=null?1:0)+PROF.al.length+PROF.alOzel.length+PROF.kacin.length+PROF.kacinOzel.length+LIFE.filter(function(x){return PROF[x[0]]}).length+OTHER.filter(function(x){return PROF[x[0]]}).length;
  var u=aileSecili();
  $("profsum").textContent=(u?u.ad+" · ":"")+(n?t("profil.ozet_secim",{n:n}):t("profil.baslik"));
}

/* İlk açılışta "Kimin İçin Bakıyorsunuz?" (zenginleştirme 19.12.2026; rakiplerde karşılama sorusu kişisel uyarıyı ilk taramadan açıyor).
   Yalnız yeni cihazda: profilde hiçbir seçim, aile üyesi, tarama geçmişi ve kayıt yokken ve kart daha önce kapatılmadıysa ("kimin_icin").
   Koşul sayfa açılışında bir kez okunur: karttan bir seçenek seçilince kart açık kalır (birden çok seçim). Düğmeler PROF'a hemen yazar
   (Profilim'deki onay kutularıyla aynı alanlar). Sonuç gelince gizlenir (css/ocr.css body.sonuclu #kimin). */
var KIMIN_SEC=[["preg","profil.secenek.preg"],["emziriyorum","profil.secenek.emziriyorum"],["baby","profil.secenek.baby"],["child","profil.secenek.child"],["vegan","profil.secenek.vegan"],["veg","profil.secenek.veg"]];
var KIMIN_ACIK=null;
function profilBosMu(p){var b=profBos();return Object.keys(b).every(function(k){var v=p[k];return Array.isArray(v)?!v.length:!v})}
function kiminKapat(odak){depoYazMetin("kimin_icin","1");KIMIN_ACIK=false;var box=$("kimin");if(box){box.textContent="";box.hidden=true}
  if(odak){var h=document.querySelector("h1");if(h){h.tabIndex=-1;h.focus()}}}   // kaldırılan düğmeden odak BODY'ye düşmesin (bozma turu D2)
function kiminCiz(){
  var box=$("kimin");if(!box)return;
  if(KIMIN_ACIK===null){aileTaze();KIMIN_ACIK=!depoMetin("kimin_icin")&&profilBosMu(PROF)&&!AILE.uyeler.length&&!histLoad().length&&!depoDizi("kayitli").length}
  if(!KIMIN_ACIK||box.firstChild){box.hidden=!KIMIN_ACIK;return}
  var c=el("div","kimin");c.appendChild(el("h2",null,t("kimin.baslik")));c.appendChild(el("p","mut",t("kimin.not")));
  var g=el("div","kiming");
  KIMIN_SEC.forEach(function(x){
    var b=el("button");b.type="button";var ok=el("span","kimok","✓ ");ok.setAttribute("aria-hidden","true");b.appendChild(ok);b.appendChild(document.createTextNode(t(x[1])));   // işaret adın parçası değil
    b.setAttribute("aria-pressed",String(!!PROF[x[0]]));
    b.onclick=function(){
      PROF[x[0]]=!PROF[x[0]];saveProf();b.setAttribute("aria-pressed",String(PROF[x[0]]));
      if(BDB&&$("profil"))buildProfile();else updProfSum();
      if($("metin").value.trim())run();
    };
    g.appendChild(b);
  });
  var al=el("button","kiminal",t("kimin.alerji"));al.type="button";
  al.onclick=function(){kiminKapat();location.hash="#profil";setTimeout(function(){var d=$("pd-alerjen");if(d){d.open=true;var sm=d.querySelector("summary");if(sm)sm.focus();if(d.scrollIntoView)d.scrollIntoView({block:"start"})}},0)};
  g.appendChild(al);c.appendChild(g);c.appendChild(profUyari());
  var tm=el("button","alt kimintm",t("kimin.tamam"));tm.type="button";tm.onclick=function(){kiminKapat(true)};c.appendChild(tm);
  box.appendChild(c);box.hidden=false;
}
