/* Arayüz ortak (Etiket Oku): yardımcılar (el, $, vEl), durum satırı, veri yükleme, alt sayfa, kart çizimi. Klasik betik; sayfadaki ilk arayüz dosyası.
   15.10.2026'ya kadar js/arayuz.js'in ilk bölümüydü (U-07 6. adım: arayuz_ortak, arayuz_profil, arayuz_sonuc olarak bölündü; sıra ve kod aynı). */
/* getJsonDene ayarları (ms; seçildi, doğrulanmadı). Dosya yüklenirken çağrılır, onun için en başta: sonra tanımlanırsa ilk çağrı düşer */
var VERI_BEKLE=[300,1000,2200],VERI_SURE=[8000,10000,12000];
var OCR_URL="https://inapp-ocr-3a8f.burakkagancan.workers.dev";   // Cloudflare Worker adresi; boşsa telefonda Tesseract kullanılır
var DB=null,BDB=null,ABOUT={},IDX=null,FLAGS={},ST=document.getElementById("st"),LAST=[],LASTSUM=null;
var CLS=["g","u","y","r"],LBL_K=["risk.yok","risk.dogrulanmadi","risk.dikkat","risk.uyari"];
function LBL(i){return t(LBL_K[i])}
/* Ortak değerlendirme modelinin (js/degerlendirme.js) dizinleri: yüklenmemiş olan null */
function degBaglam(){return {idx:IDX,K:typeof KIDX!=="undefined"?KIDX:null,T:typeof TIDX!=="undefined"?TIDX:null,ptype:typeof PTYPE!=="undefined"?PTYPE:""}}
function $(i){return document.getElementById(i)}
function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
/* Sonuç ekranından ve Profilim'den yöntem sayfasına bağlantı (E-01) */
function yontemBag(cls,anahtar){var a=el("a",cls||"yontem-bag",t(anahtar||"yontem.bag"));a.href="yontem.html";return a}
/* Android uygulaması mı (Capacitor köprüsü): satın alma, koşullar ve cihaz içi okuma metinleri orada Google'ı anlatır. Tarayıcıda ve iPhone'da yanlış. */
function androidUygulama(){try{var C=window.Capacitor;return !!(C&&C.isNativePlatform&&C.isNativePlatform()&&C.getPlatform&&C.getPlatform()==="android")}catch(e){return false}}
/* Mağaza belgesindekiyle aynı adresler (test/magaza_metinleri.py denetler) */
var UMI_SAYFA={gizlilik:"https://littlehazelnut.com/umi/gizlilik/",destek:"https://littlehazelnut.com/umi/destek/"};
function disBag(cls,anahtar,adres){var a=el("a",cls,t(anahtar));a.href=adres;a.target="_blank";a.rel="noopener";return a}
/* Özet kartının satırı (gıda, kozmetik, temizlik; 17.10.2026): üstte ad, altında değer (telefonda dar iki sütun 4-5 satıra kırılıyordu). Değerin düzeyi
   (r/o uyarı, y dikkat) adın önünde sonuç kartlarındaki renk + şekil simgesiyle; ekran okuyucuya düzeyin adı metin olarak. Değer metni yazı renginde, kalın. */
function ozetSatir(d,label,val,cls){
  var r=el("div","srow"+(cls?" "+cls:"")),l=el("span","sl");
  if(cls){var lv=cls==="y"?"y":"r",ic=el("span","ic "+lv);ic.setAttribute("aria-hidden","true");l.appendChild(ic);l.appendChild(el("span","vh",t(lv==="y"?"risk.dikkat":"risk.uyari")+": "))}
  l.appendChild(document.createTextNode(label));r.appendChild(l);
  var v=el("span","sv"+(cls?" "+cls:""));if(typeof val==="string")v.textContent=val;else v.appendChild(val);r.appendChild(v);d.appendChild(r);
}
/* Veri metni öğesi: seçili dilde çevirisi yoksa metin kendi dilinde (lang) gösterilir, yanına küçük "henüz çevrilmedi" işareti eklenir (js/ceviri.js veriMetin) */
function vEl(tag,cls,tr,anahtar,resmi){var r=veriMetin(tr,anahtar,resmi);return vIsaret(el(tag,cls,r.s),r)}
function vIsaret(e,r){if(!r||!r.cevrilmedi)return e;e.lang=r.kod;var m=el("span","cvm",t("veri.cevrilmedi"));m.title=t("veri.cevrilmedi_aria");e.appendChild(document.createTextNode(" "));e.appendChild(m);return e}
function secBox(box,title,n){var d=el("details","sec");d.appendChild(el("summary",null,t("ortak.baslik_sayi",{ad:title,n:n})));box.appendChild(d);return d}   // varsayılan kapalı açılır bölüm
/* Durum satırı her mod için ayrı tutulur; mod değişince o modun mesajı gösterilir */
var STMSG={gida:"",koz:"",tem:""};
/* Durum satırı. bilgi=true: yalnızca bilgi ("listeler yüklendi"), ekranda gösterilmez; başka bir mesaj yazılınca satır yine görünür */
var ST_BILGI={};
/* Bilgi yazısı ("listeler yüklendi") yalnız durum satırında yükleniyor yazısı, başka bir bilgi ya da hiçbir şey varken yazılır: liste yavaş
   telefonda okumadan sonra gelirse okuma mesajını ("doğrulanamadı; kontrol edin", tavan, hata) silmesin (17.12.2026; test/arayuz/11 Y8). */
/* nazik=true: görünür, ama okuma mesajını silmez (listeler yüklenemedi) */
function setSt(mode,msg,bilgi,nazik){
  STMSG[mode]=msg;if(bilgi)ST_BILGI[msg]=1;
  if((typeof MODE==="undefined"||!MODE?"gida":MODE)!==mode)return;
  var su=ST.textContent;
  if((!bilgi&&!nazik)||!su||ST_BILGI[su]||su===t(mode+".yukleniyor")||su===t(mode+".yuklenemedi_st")||su===t("kars.yukleniyor_"+mode))ST.textContent=msg;   // karşılaştırmanın bekleme yazısı da
}
new MutationObserver(function(){ST.classList.toggle("bilgi",!!ST_BILGI[ST.textContent])}).observe(ST,{childList:true,characterData:true,subtree:true});
window.onerror=function(m,src,l){ST.textContent=t("ortak.sayfa_hatasi",{m:m,l:l});};

/* ---------- Veri yükleme ---------- */
var PATHS=["data/e_kodlari.json","e_kodlari.json"];
/* Sonuçtan sonra inen eşleşme listesi: sonuç yeniden çizilir ki uyarısı eksik kalmasın (sonuca dönüşte analiz açılışta koşar) */
function gecListe(){if($("sonuc").querySelector(".resbar"))yenidenCiz()}
/* Kullanıcı istemeden yeniden çizim (geç inen liste): açtığı kart ve bölüm açık, odağı ve baktığı yer yerinde kalır (29.12.2026; önceden okunan
   kart kapanıyor, sayfa kayıyordu). Eşleşme ada göre: aynı adlı öğelerin kaçıncısı olduğu da sayılır; yeni çizimde eşi yoksa bırakılır.
   Yerinde tutulan öğe sırayla: odaktaki, açık alt sayfayı açan, açık olan, ekrandaki ilk düğme; hiçbiri görünmüyorsa ekranın hemen üstündeki.
   Yapışkan çubuktaki (.resbar) düğmeler sayılmaz: içerik kaysa da ekranda aynı yerde dururlar. Sonuçların hepsi ekranın altındaysa sayfaya dokunulmaz. */
var ACILIR="[aria-expanded],summary",TUTULUR="button,summary,a";
function acilirAnahtar(kok,sec){
  var say={};return [].map.call(kok.querySelectorAll(sec),function(x){var a=x.tagName+"|"+(x.getAttribute("aria-label")||x.textContent);say[a]=(say[a]||0)+1;return {x:x,a:a+"|"+say[a]}});
}
function acilirAcik(x){return x.tagName==="SUMMARY"?x.parentNode.open:x.getAttribute("aria-expanded")==="true"}
var YENIDEN=false;   // ekrandaki sonuç kullanıcı istemeden yeniden çiziliyor: giriş canlandırması ve sayaç oynamaz
function yenidenCiz(){
  var s=$("sonuc"),acik=acilirAnahtar(s,ACILIR).filter(function(o){return acilirAcik(o.x)}),hepsi=acilirAnahtar(s,TUTULUR),yerli=hepsi.filter(function(o){return !o.x.closest(".resbar")&&o.x.getClientRects().length}),
    ust=function(o){return o.x.getBoundingClientRect()},ayni=function(x){return hepsi.filter(function(o){return o.x===x})[0]||null},
    odak=ayni(document.activeElement),acan=$("sheet").hidden?null:ayni(SHEET_RET),
    aday=[odak,acan].concat(acik.map(function(o){return ayni(o.x)}),yerli).filter(function(o){return yerli.indexOf(o)>-1}),
    dur=aday.filter(function(o){var r=ust(o);return r.bottom>0&&r.top<innerHeight})[0]||yerli.filter(function(o){return ust(o).bottom<=0}).pop(),
    y=dur?ust(dur).top:0,vardi=!!s.querySelector(".resbar");
  YENIDEN=vardi;try{run()}finally{YENIDEN=false}
  var bul=function(a,sec){var e=acilirAnahtar(s,sec).filter(function(o){return o.a===a})[0];return e?e.x:null};
  // Belge sırasıyla açılır: açılan bölümün içindeki düğmeler de aynı sırada durur
  acik.forEach(function(o){var x=bul(o.a,ACILIR);if(!x||acilirAcik(x))return;if(x.tagName==="SUMMARY")x.parentNode.open=true;else x.click()});
  // Giriş canlandırması yeni sonuç içindir: burada oynarsa kartlar okunurken sıçrar, ölçülen yer de kayık çıkar. İlk kez çizilen sonuçta (önce "yükleniyor" ya da "liste yüklenemedi" yazıyordu) oynar
  if(vardi&&s.getAnimations)s.getAnimations({subtree:true}).forEach(function(k){try{k.finish()}catch(e){}});   // sonsuz canlandırma bitirilemez, sürer
  if(acan)SHEET_RET=bul(acan.a,TUTULUR)||SHEET_RET;   // alt sayfa kapanınca odak yeni çizilen eşe döner
  var f=odak&&bul(odak.a,TUTULUR),d=dur&&bul(dur.a,TUTULUR);
  if(f)f.focus({preventScroll:true});
  if(d)window.scrollBy({top:d.getBoundingClientRect().top-y,behavior:"instant"});
}
/* Geç inen liste (tür listeleri, ülke verisi) yalnız metin sonucunu tazeler. Sonuç alanında başka bir kart duruyorsa (barkod kartı, analiz hatası)
   dokunmaz: kart çizilirken kutu boşaldığından yerine "Önce metin girin" yazılıyordu (29.12.2026; test/arayuz/22_gec_liste.js). Metin sonucu:
   çizilmiş sonuç, "liste yüklenemedi" kartı, "tanınmadı" iletisi, henüz boş alan ya da "yükleniyor" ara yazısı (kutu boşaldıysa da: takılı kalmasın).
   Liste inince yeniden çizen her çağrı run yerine bunu kullanır; karşılaştırma ayrı bölümdedir (#kars), altındaki sonuç çizilir, ona dokunulmaz. */
function metinSonucu(){
  var s=$("sonuc"),dolu=!!$("metin").value.trim();
  if(s.firstElementChild)return dolu&&!!s.querySelector(".resbar,.verieksik,.bosmsg");
  return sonucAraMesaj(s.textContent)||dolu&&!s.textContent;
}
function listeIndi(){if(metinSonucu())yenidenCiz()}
// Geçici ağ hatasında yeniden denenir (getJsonDene): tek hatada "Birlikte Dikkat" uyarıları oturum boyunca sessizce düşüyordu (bozma turu 22.12.2026)
// Hiçbiri inmezse bağlantı gelince yeniden istenir ("online" aşağıda)
var COMBO=null,COMBO_YOK=false;
function comboYukle(){COMBO_YOK=false;return getJsonDene("data/eslesmeler.json").then(function(j){COMBO=j.rules;gecListe()}).catch(function(){if(!COMBO){COMBO_YOK=true;gecListe()}})}   // inmezse sonuçta not ve "Yeniden dene" (js/arayuz_sonuc.js comboSection)
comboYukle();
/* Ülke mevzuat katmanı (B-05, js/ulke.js): seçili ülkenin özellikleri ve katkı durumları. Ülke koşulu kodda yazılmaz, ulkeOz ile sorulur. */
var ULKE_VERI=null,ULKE_HAZIR=getJsonDene("data/ulke.json").then(function(j){
  ULKE_VERI=j;if(ULKE_GEC)listeIndi();   // gıda listesi beklemeden açıldıysa sonuç ülke satırlarıyla yeniden çizilir
},function(){ULKE_VERI=null}),ULKE_GEC=false;
/* Gıda listesi ülke verisini en çok 3 sn bekler (askıda kalan tek dosya ana listeyi kilitlemesin; bozma turu 21.10.2026) */
function ulkeBekle(){return Promise.race([ULKE_HAZIR,new Promise(function(r){setTimeout(function(){ULKE_GEC=!ULKE_VERI;r()},3000)})])}
function ulkeK(){return ulkeKatman(ULKE_VERI,ulke())}
function ulkeOz(ad){return ulkeOzellik(ulkeK(),ad)}
/* Süre sınırı ve kayıtlı kopya: js/dil.js jsonGetir */
function getJson(p,sure){return jsonGetir(p,sure,{cache:"no-store"}).catch(function(h){var e=new Error(t("ortak.dosya_yok",{p:p}));e.sure=h&&h.sure;throw e})}
/* Geçici ağ hatasında üç, yanıt hiç gelmiyorsa iki kez daha dener (bekleme ms; seçildi, doğrulanmadı). Hepsi düşerse son hatayla reddeder */
function getJsonDene(p){return yenidenDene(function(s){return getJson(p,s)},VERI_BEKLE,VERI_SURE)}
/* Elle eklenen adların dil karşılıkları; bütün türler bekler. Reddetmez: alınamazsa "denetlenemedi" kartı (js/profil_kart.js) */
var SOZLUK_P=null;
function sozlukYukle(){
  return SOZLUK_P||(SOZLUK_P=getJsonDene("data/alerjen_sozluk.json").then(ozelSozlukKur,function(){SOZLUK_P=null;ozelSozlukKur(null)}));
}
/* Gıda verisi (ONYUZ-01, belgeler/mimari/etiket_oku.md "Veri yüklenemeyince"): iki dosyadan biri eksikse dizin KURULMAZ (IDX null),
   yoksa sütlü üründe "alerjen bulunamadı" deniyordu; BILESEN_YOK ile sonuç yerine veriEksik kartı. */
var BILESEN_YOK=false,BILESEN_AN=0,GLOAD=null;
function loadDb(){
  if(IDX||GLOAD)return;
  BILESEN_YOK=false;setSt("gida",t("gida.yukleniyor"),false,true);
  // Biçimi bozuk dosya da "yüklenemedi" sayılır
  GLOAD=Promise.all([getJsonDene(PATHS[0]).catch(function(e){if(e.sure)throw e;return getJson(PATHS[1])}),getJsonDene("data/bilesenler.json"),sozlukYukle(),ulkeBekle()]).then(function(a){
    IDX=buildIndex(a[0],a[1]);DB=a[0];BDB=a[1];FLAGS=(DB.meta&&DB.meta.flags)||{};
  });
  GLOAD.then(function(){
    GLOAD=null;
    setSt("gida",t("gida.yuklendi",{n:DB.ingredients.length,b:BDB.items.length}),true);
    buildProfile();
    // Liste gelmeden analiz istendiyse (metin kutusu doluyken açılış, Son Okutulanlar'dan erken dokunuş) "henüz yüklenmedi" yazısı takılı kalmasın
    if(MODE==="gida")listeIndi();
    if(typeof sonCiz==="function"&&!document.body.classList.contains("sonuclu"))sonCiz();   // eski kayıtların özeti artık hesaplanabilir
  },function(){
    GLOAD=null;BILESEN_YOK=true;BILESEN_AN=Date.now();setSt("gida",t("gida.yuklenemedi_st"),false,true);buildProfile();
    if(MODE==="gida")listeIndi();
  });
}
/* Kullanıcının kendi eklediklerinden metinde BULUNANLAR (yalnız kırmızı/sarı kart; "bulunamadı" demez) */
function kisiselBulunan(box,mod){
  if(typeof PROF==="undefined")return;
  var m=$("metin").value;[ozelKartVeri(m,PROF),kacinKartVeri(m,PROF,mod)].forEach(function(v){if(v&&(v.cls==="r"||v.cls==="y"))box.appendChild(kartEl(v))});
}
/* Denetim verisi yüklenemedi: sonuç yerine kart ve "Yeniden dene"; altında yalnız kesin bulunanlar, geçmiş kaydı yok */
var VERI_EKSIK={gida:"gida.bilesen_yok",koz:"koz.yuklenemedi",tem:"tem.yuklenemedi"},VERI_ODAK=false;
function veriEksik(mod){
  if(MODE!==mod||!$("metin").value.trim())return;
  var box=$("sonuc"),k=card("y",t(VERI_EKSIK[mod]),[]),g=el("div","row steylem"),b=el("button",null,t("ocr.tekrar"));
  k.classList.add("verieksik");b.type="button";g.appendChild(b);k.appendChild(g);
  // Aynı adlı ikinci düğme kalmasın: okumanın "Yeniden dene"si (js/arayuz_sayfa.js) kalkar
  if(typeof durumEylemKaldir==="function"&&ST_EYLEM&&ST_EYLEM.k.textContent===t("ocr.tekrar"))durumEylemKaldir();
  var yeni=!box.querySelector(".verieksik");
  box.textContent="";box.appendChild(k);kisiselBulunan(box,mod);
  b.onclick=function(){VERI_ODAK=true;veriTekrar()};
  if(VERI_ODAK&&document.activeElement===document.body)b.focus();   // düğme kayboldu: odak yenisine; yazanınki alınmaz
  VERI_ODAK=false;
  // Küçük ekranda düğme alt menünün arkasında kalmasın (320x568: 562–606, menü 501). Metin kutusu kartın üstündedir: yazarken de görünür kalır
  if(yeni&&typeof barkodKartGoster==="function")barkodKartGoster(k);
  /* Kullanıcı incelemeyi yeniden istedi: gıda listesi de yeniden istenir (kozmetik ve temizlikte run() ister). Deneme düşünce loadDb
     sonucu kendisi çizer; o çizim yeni deneme başlatmasın diye son düşüşten sonra ara verilir (ms; seçildi, doğrulanmadı) */
  if(mod==="gida"&&BILESEN_YOK&&Date.now()-BILESEN_AN>5000)loadDb();
}
function veriTekrar(){
  if(MODE==="gida"){$("sonuc").textContent=t("gida.yukleniyor");loadDb()}else run();   // koz ve tem: run() listeyi kendisi yeniden ister
}
/* Bağlantı geri geldi: alınamayan listeler kendiliğinden yeniden istenir */
window.addEventListener("online",function(){
  if(BILESEN_YOK)loadDb();
  if(COMBO_YOK)comboYukle();
  if(MODE!=="gida"&&$("sonuc").querySelector(".verieksik"))run();
  if(ozelSozlukYok())sozlukYukle().then(function(){if(!ozelSozlukYok()&&(PROF.alOzel.length||PROF.kacinOzel.length)&&$("sonuc").querySelector(".resbar"))yenidenCiz()});
});

/* ---------- Alt sayfa ---------- */
/* Alt sayfa: başlık, durum satırı ve içerik; kapatınca odak açan düğmeye döner.
   cls verilirse (ör. "yuzen") sayfaya eklenir; her açılışta sıfırlanır.
   kapaninca verilirse sayfa hangi yoldan kapanırsa kapansın (×, arka plan, Esc, üstüne başka sayfa açılması) bir kez çağrılır (barkod: kamerayı durdurur) */
var SHEET_RET=null,SHEET_KAPAN=null;
function sheetTemizle(){var k=SHEET_KAPAN;SHEET_KAPAN=null;if(k)k()}
function openSheet(title,how,body,ret,cls,kapaninca){
  sheetTemizle();SHEET_KAPAN=kapaninca||null;
  $("sheet").className="sheet"+(cls?" "+cls:"");$("sheet-t").textContent=title;var sb=$("sheet-b");sb.textContent="";
  if(how)sb.appendChild(el("div","how",how));sb.appendChild(body);
  SHEET_RET=ret||null;$("sheet").hidden=false;sheetArka(true);document.body.style.overflow="hidden";$("sheet-x").focus();
}
/* Kapanışta odak açan öğeye döner. Açan öğe sayfa açıkken yeniden çizildiyse (geç gelen barkod yanıtı besin kartını yeniler) ya da artık
   görünmüyorsa odak kaybolmasın: aynı sınıflı, aynı adlı (aria-label ve yazı), görünür TEK eş öğeye; eşi yoksa ya da birden çoksa (hangisi
   olduğu bilinemez) "Sonuç" başlığına, o görünmüyorsa sayfa başlığına verilir. Ad yalnız yazıdan okunsaydı bütün bilgi düğmeleri ("i") ve
   yazısız simge düğmeleri birbirinin eşi sayılır, odak başka maddenin düğmesine giderdi. Başlığa verilirken sayfa kaydırılmaz (sekizinci
   inceleme, 22.12.2026). */
function sheetOdakDon(r){
  var gor=function(x){return !!x&&x.isConnected&&x.getClientRects().length>0},ad=function(x){return (x.getAttribute("aria-label")||"")+"\n"+x.textContent};
  if(!r)return;
  if(gor(r)){r.focus();return}
  var es=[].filter.call(document.getElementsByTagName(r.tagName),function(x){return x.className===r.className&&ad(x)===ad(r)&&gor(x)});
  if(es.length===1){es[0].focus();return}
  var h=[$("sonuch"),document.querySelector("h1")].filter(gor)[0];
  if(h){h.tabIndex=-1;h.focus({preventScroll:true})}
}
function closeSheet(){if($("sheet").hidden)return;sheetTemizle();$("sheet").hidden=true;sheetArka(false);document.body.style.overflow="";sheetOdakDon(SHEET_RET)}
/* Alt sayfa açıkken arkadaki sayfa (aria-modal) erişilemez: ekran okuyucu ve klavye yalnızca alt sayfada gezer (21.10.2026; Son Okutulanlar
   listesi alt sayfanın arkasında kalıyordu) */
function sheetArka(on){document.querySelectorAll("body>.w,body>nav.tabbar").forEach(function(x){x.inert=on;if(on)x.setAttribute("aria-hidden","true");else x.removeAttribute("aria-hidden")})}
$("sheet-x").onclick=closeSheet;$("sheet-bg").onclick=closeSheet;
document.addEventListener("keydown",function(e){if(e.key==="Escape")closeSheet()});
/* ---------- Kart ---------- */
function card(cls,title,lines){
  var d=el("div","res prof "+cls);d.appendChild(el("div","t",title));
  (lines||[]).forEach(function(l){if(l)d.appendChild(typeof l==="string"?el("div","ln",l):l)});
  return d;
}
/* Profil kartı verisini (js/profil_kart.js) çizer; {ozel:"zehir"} satırı Zehir Danışma Hattı kutusu (js/arayuz_temizlik.js) */
function kartEl(v){return card(v.cls,v.title,v.lines.map(function(l){return typeof l==="string"?l:l&&l.ozel==="zehir"?zehirHatti():null}))}
/* "Hiçbir şey bulunamadı" iletisi "Okunan Metin"i açıp düzeltmeyi söylüyordu ama bölüm kapalı kalıyordu (UI/UX değerlendirmesi U11, 17.12.2026):
   iletinin altında bölümü açan ve metin kutusuna odaklanan düğme. */
function ortakOkunanDugme(){
  var b=el("button","alt okduzelt",t("sayfa.okunan_duzelt"));b.type="button";
  b.onclick=function(){var d=$("okunan");if(d)d.open=true;var m=$("metin");if(m){m.focus();if(m.scrollIntoView)m.scrollIntoView({block:"center"})}};
  return b;
}
/* mod verilirse: başka hiçbir şey tanınmasa da metinde BULUNAN kişisel eşleşmeler (Profilim'de elle eklenen alerjen, Kaçındıklarım)
   iletinin altında gösterilir (zenginleştirme 19.12.2026: temizlikte tanınmayan metinde eklenen alerjen sessizce kayboluyordu) */
function ortakBosSonuc(box,msg,mod){
  box.textContent="";var kn=typeof aileKilitNot==="function"?aileKilitNot():null;if(kn)box.appendChild(kn);box.appendChild(el("p","bosmsg",msg));
  if(mod)kisiselBulunan(box,mod);
  box.appendChild(ortakOkunanDugme());
}
/* "Metin yapıştır" (zenginleştirme 19.12.2026; rakip yorumlarında "internetten alırken ürünü okutamıyorum"): sonuç yokken Okunan Metin'i
   açar, odağı kutuya verir, durum satırında yönlendirir. Pano kendiliğinden okunmaz (navigator.clipboard izin sorar, panodaki ilgisiz
   metni yapıştırabilir): kullanıcı kendi yapıştırır, kutunun "input" dinleyicisi sonucu getirir (js/arayuz_sonuc.js). */
$("yapistir").onclick=function(){
  var d=$("okunan"),m=$("metin");if(d)d.open=true;ST.textContent=t("giris.yapistir_ipucu");
  if(m){m.focus();if(m.scrollIntoView)m.scrollIntoView({block:"center"})}
};
