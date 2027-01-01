/* Arayüz: barkodla ürün bulma (Etiket Oku). Saf mantık js/barkod.js; Worker uç noktaları /urun ve /off (worker/src/index.js).
   Akış: barkod (kamera, barkodun fotoğrafı ya da elle) → uygulamadaki Open Food Facts verisi ve kendi veritabanımız → OFF canlı sorgu
   → bulunursa içerik kutuya yazılır ve bugünkü analiz çalışır, üstte kaynak kartı ("etiket farklı olabilir", "fotoğrafla doğrula");
   bulunamazsa içerik listesinin fotoğrafı istenir ve okunan metin, kullanıcının açık izniyle barkodla birlikte kaydedilir.
   Bekleyen barkod sessionStorage'da da tutulur: telefon kamerayı açarken sayfayı yeniden yüklerse eşleşme kaybolmasın.
   Ters sıra (isteğe bağlı): önce içerik fotoğrafı okunur, sonuçtaki "Barkodu okut ve eşleştir" ile barkod sonradan bağlanır.
   Besin tablosu (A-02, isteğe bağlı): barkodun ekranındaki metne tablonun fotoğrafı eklenince (js/arayuz_besin.js) okunan değerler de
   açık izinle barkoda bağlanır (Worker POST /besin); içerik katkısından ayrıdır, içeriği bulunmuş ürüne de eklenebilir.
   Kamera: tarayıcının BarcodeDetector'ı; yoksa (iOS Safari) js/vendor/zxing (yalnızca gerekince yüklenir). */
var BARKOD=null;                 // {kod, r: bulunan sonuç ya da null, metin: kutuya yazılan içerik, t: zaman, foto: sonrasında etiket fotoğrafı okundu, katki: öneri bitti,
                                 //  icerik: fotoğraftan okunan içerik (katkı metni), ek: besin tablosu eklenmiş metin, soru/besinSoru: yanıtlanmamış soru kartı,
                                 //  cevap/besinCevap: "evet"|"hayir", gonderim: katkı gönderiminin durumu ve kartı (barkodGonderimCiz),
                                 //  kart: fotoğrafın barkodun kartındaki düğmeyle istendiği an (yalnızca o fotoğraf barkodla eşleşir; BARKOD_KART_SURE)}
var BARKOD_OFF=null;             // data/barkod_off.json (ilk barkodda yüklenir)
var BARKOD_KART_SURE=3*60000;    // kart düğmesinden sonra bu süre içinde seçilen fotoğraf eşleşir (dosya seçicinin "cancel" olayı gelmeyen eski tarayıcıda bayrak asılı kalmasın)
var BARKOD_FOTO_SURE=10*60000;   // barkoddan sonra en çok bu süre içinde okunan etiket fotoğrafı o barkodla ilişkilendirilir
var BARKOD_FOTO_METIN=null;      // son okunan içerik fotoğrafının metni ("Barkodu okut ve eşleştir" yalnızca ona sunulur)
var BARKOD_FOTO_KOK=null;        // o ürünün kökeni: OKU.kok nesnesinin kendisi (js/arayuz_sayfa.js), ürün ekrandayken eklenen tabloların bayraklarını da görür.
                                 // Sonuca dönüşte: ekrana o fotoğrafın ürünü döndüyse yine OKU.kok'un kendisi (barkodGeriYukle), başka ürün döndüyse saklanan
                                 // katlanmış kopya {s, c}. Eşleştirilince ürünün kökenine katılır (okuKokEkle); yoksa kapalı sayılır
var BARKOD_BEKLE="barkod_bekleyen";   // sessionStorage: bulunamayan ya da aranamayan barkod {kod, ad, tur, t, aranamadi}, fotoğraf gelene kadar
function barkodSira(){return [DIL.kod,"tr","en"].filter(function(x,i,a){return a.indexOf(x)===i})}
/* Worker'a giden her barkod isteği buradan geçer. Katkı (POST: /urun içerik, /besin tablo) yalnız hazırlandığı okuma kökeninde ve o köken
   açıkken gider (okuKatkiAcik, js/arayuz_sayfa.js; okuma.md §6). Köken bildirmeyen POST da gitmez: varsayılan kapalıdır, ileride eklenecek
   bir katkı isteği kökensiz yazılırsa sessizce gitmek yerine hiç gitmez. Okuma metni ya da değeri taşımayan POST'lar BARKOD_GOVDESIZ'dedir.
   Engel tek çıkış noktasında: bozma turu 17.12.2026'da yalnız içerik katkısı korunmuş, besin tablosu yolu atlanmıştı. Okuma (GET) etkilenmez. */
var BARKOD_GOVDESIZ=["/aranan","/katki"];   // eksik ürün bildirimi (kod, tür) ve katkı sayısı sorgusu (katkıcı kimliği)
/* Ekrandaki ürünün okuma kökeni katkıya kapalı mı. Tek ölçüt okuDogrulanmadi() (js/arayuz_sayfa.js; sonraki betik): o yokken kapalı sayılır */
function barkodSupheli(){return typeof okuDogrulanmadi!=="function"||okuDogrulanmadi()}
function barkodKokNo(){return typeof OKU!=="undefined"&&OKU&&OKU.kok?OKU.kok.no:null}
/* iz verilirse yanıt alınamadığında (ağ hatası, zaman aşımı, 2xx dışı) iz.hata=true olur: "bulunamadı" ile "sorulamadı" ayrılır (bozma turu B4);
   429 {kod:"yeterli"} gelince iz.yeter=true; 2xx gelince iz.tamam=true. Gövdesiz 204 başarı değildir: Worker onu yalnız veritabanı bağlı
   değilken döner, hiçbir şey kaydedilmemiştir (29.12.2026). Katkı gönderiminin başarısı yalnız iz.tamam'dan okunur */
function barkodWorker(yol,opt,iz,kokNo){
  if(!OCR_URL)return Promise.resolve(null);
  if(opt&&opt.method==="POST"&&BARKOD_GOVDESIZ.indexOf(yol)<0&&!(typeof okuKatkiAcik==="function"&&okuKatkiAcik(kokNo)))return Promise.resolve(null);
  var c=typeof AbortController!=="undefined"?new AbortController():null,tm=setTimeout(function(){if(c)c.abort()},opt&&opt.method==="POST"?BARKOD_AYAR.gonderAsimi:BARKOD_AYAR.zamanAsimi);
  var o=opt||{};if(c)o.signal=c.signal;
  return fetch(OCR_URL.replace(/\/$/,"")+yol,o).then(function(r){
    if(iz&&r.status===429)return r.json().then(function(j){iz[j&&j.kod==="yeterli"?"yeter":"hata"]=true;return null});   // yeterli: ürünün yeterli kaydı var (sık istek sınırı da 429, o hatadır)
    if(iz)iz[r.ok&&r.status!==204?"tamam":"hata"]=true;return r.ok&&r.status!==204?r.json():null}).catch(function(){if(iz)iz.hata=true;return null}).then(function(j){clearTimeout(tm);return j});
}
/* Gömülü OFF verisi (~0,5 MB): barkod alt sayfası açılınca yüklenmeye başlar (barkodAc; kullanıcı nişan alırken iner, C-21). Yükleme sözü
   paylaşılır: aynı anda iki çağrı iki kez indirmez. İnemezse söz bırakılır, sonraki barkod yeniden dener.
   ms verilirse en çok o kadar beklenir, sonra null döner (indirme sürer). İndirme offAski'den uzun askıda kaldıysa bırakılır: yanıt vermeyen
   bir istek sayfa yenilenene dek bütün aramaları kilitlemesin (bozma turu B1). */
var BARKOD_OFF_YUK=null,BARKOD_OFF_YUK_T=0;
function barkodOffYukle(ms){
  if(BARKOD_OFF)return Promise.resolve(BARKOD_OFF);
  if(BARKOD_OFF_YUK&&Date.now()-BARKOD_OFF_YUK_T>BARKOD_AYAR.offAski)BARKOD_OFF_YUK=null;
  if(!BARKOD_OFF_YUK){var p=BARKOD_OFF_YUK=getJson(BARKOD_AYAR.offDosya).then(function(j){BARKOD_OFF=j;return j}).catch(function(){if(BARKOD_OFF_YUK===p)BARKOD_OFF_YUK=null;return null});BARKOD_OFF_YUK_T=Date.now()}
  var y=BARKOD_OFF_YUK;if(!ms)return y;
  return new Promise(function(ok){var tm=setTimeout(function(){ok(null)},ms);y.then(function(v){clearTimeout(tm);ok(v)})});
}
function barkodUrun(kod,iz){
  return barkodWorker("/urun/"+kod,null,iz).then(function(j){
    if(!j||(!j.bulundu&&!j.besin))return null;
    var m={};if(j.bulundu)m[j.dil||"?"]=j.metin;   // içeriksiz kayıt yalnızca besin tablosu taşır (barkodBesinEkle)
    var r={kod:kod,kaynak:"urun",tur:j.bulundu?barkodTur(j.tur):"gida",ad:"",marka:"",t:j.t||0,metin:m,dogrulandi:!!j.dogrulandi,sayi:j.sayi||1};
    var bs=j.besin&&typeof besinKayitNorm==="function"?besinKayitNorm(j.besin):null;
    if(bs){r.besin=bs.b;r.besin.birim=bs.birim;r.besinLt=bs.lt;r.besinPor=bs.por||null;r.besinKaynak="topluluk";r.besinT=j.besinT||0;r.besinDogrulandi=!!j.besinDogrulandi}
    return r;
  });
}
function barkodOffCanli(kod,iz){
  return barkodWorker("/off/"+kod,null,iz).then(function(j){
    if(!j||!j.bulundu)return null;
    return {kod:kod,kaynak:"off",canli:true,db:j.db,tur:barkodTur(j.db),ad:j.ad||"",marka:j.marka||"",t:j.t||0,metin:j.metin||{},dogrulandi:null,besin:j.besin||null,kat:Array.isArray(j.kat)?j.kat:[]};
  });
}
/* Barkodu arar → bulunan sonuç (içeriksiz olabilir: r.icerikYok) ya da null.
   Ağ kaynakları aynı anda sorulur (C-21, okuma.md §4): gömülü veride içerik yoksa canlı OFF, kendi veritabanımızın (/urun) yanıtı
   beklenmeden hemen sorulur; gömülü veride içerik varsa canlı OFF hiç sorulmaz (maliyet). Seçim yanıtların geliş sırasına bağlı değildir:
   doğrulanmış /urun içeriği varsa canlı OFF yanıtı kullanılmaz (önceliği en üstte; zenginleştirme de yok), yoksa canlı OFF beklenir ve
   barkodSec'in sırası uygulanır (doğrulanmış > gömülü OFF > canlı OFF > doğrulanmamış katkı; 17.12.2026'dan önce doğrulanmamış katkı
   varken canlı OFF hiç sorulmuyordu). */
function barkodAra(kod,iz){
  var sira=barkodSira(),s={},canli=null,gomuluGeldi=false;
  function canliSor(){if(!canli)canli=barkodOffCanli(kod,iz).then(function(c){s.offCanli=c});return canli}
  // Gömülü veri offErken içinde gelmezse canlı OFF beklemeden sorulur (içerikli mi bilinmiyor); gelirse ve içerikliyse hiç sorulmaz
  var erken=BARKOD_OFF?null:setTimeout(function(){if(!gomuluGeldi)canliSor()},BARKOD_AYAR.offErken);
  return Promise.all([
    barkodOffYukle(BARKOD_AYAR.offBekle).then(function(v){gomuluGeldi=true;clearTimeout(erken);s.off=barkodOffBul(v,kod);if(!barkodIcerikli(s.off,sira))canliSor()}),
    barkodUrun(kod,iz).then(function(u){s.urun=u})
  ]).then(function(){
    var u=s.urun,dogru=!!(u&&u.dogrulandi&&barkodIcerikli(u,sira));
    if(canli&&!dogru)return canli.then(function(){return barkodSec(s,sira)});
    var r=barkodSec({off:s.off,urun:s.urun},sira);   // canlı OFF yanıtı (gelmiş olsa da) katılmaz: sonuç sıraya bağlı kalmasın
    if(r&&!r.icerikYok)return r;
    return canliSor().then(function(){return barkodSec(s,sira)});
  }).then(function(r){
    // Gömülü veri bekleme sınırından (offBekle) sonra iniyorsa ve ağ kaynakları içerik vermediyse "bulunamadı" demeden önce o beklenir
    // (ikinci bozma turu Y1: gömülü veride içerikli ürüne "yok" denip fotoğraf isteniyordu); en çok offAski
    if((r&&!r.icerikYok)||s.off||BARKOD_OFF||!BARKOD_OFF_YUK)return r;
    return barkodOffYukle(BARKOD_AYAR.offAski).then(function(v){if(!v)return r;s.off=barkodOffBul(v,kod);return barkodSec(s,sira)});
  });
}
/* Barkod bulundu: sırayla ara, sonucu göster */
var BARKOD_ISTEK=0;               // son okutulan barkodun sıra numarası: yavaş gelen eski aramanın yanıtı yenisinin ekranını ezmesin (C-10 bozma turu)
/* Süren arama ("aranıyor", kartın "Yeniden dene"si) bırakılır: kullanıcı arada başka bir şey yaptı (metin yazdı/yapıştırdı, yeni fotoğraf seçti,
   çerçeveyi değiştirdi, kırpma önerisini uyguladı, kayıt açtı, geçersiz barkod okuttu). Geç gelen yanıt onun ekranını ezmez, kartın düğmesi kapalı kalmaz (bozma turu 22.12.2026) */
var BARKOD_SUREN=null;            // {kod, dugme: basılan "Yeniden dene" ya da null}
function barkodBirak(){
  var s=BARKOD_SUREN;if(!s)return;
  ++BARKOD_ISTEK;BARKOD_SUREN=null;
  if(s.dugme)s.dugme.disabled=false;
  if(ST.textContent===t("barkod.araniyor",{kod:s.kod}))ST.textContent=s.dugme&&s.dugme.isConnected?t("barkod.aranamadi_durum",{kod:s.kod}):"";
}
function barkodIsle(ham,ops){
  barkodBirak();
  var kod=barkodNorm(ham),no=++BARKOD_ISTEK,t0=Date.now(),iz={},olc=!(ops&&ops.olcum===false);
  if(!kod){ST.textContent=t("barkod.gecersiz",{kod:barkodTemiz(ham)});return}
  var ks=barkodKisitli(ham);if(ks){barkodKisitliGoster(kod,ks,null);return}   // C-10: aranmaz, katkı ve aranan bildirimi yok
  ST.textContent=t("barkod.araniyor",{kod:kod});
  BARKOD_SUREN={kod:kod,dugme:ops&&ops.dugme||null};
  // Ölçüm (C-20/C-21): sonuç ekrana çizildikten sonra; yerini yeni okutma alan arama sayılmaz. Okutma olmayan açılış (Topluluk "Bu ürün
  // elimde": ops.olcum false) sayılmaz; bulunamadıysa ve bir kaynak yanıt vermediyse (ağ hatası, zaman aşımı) "bulunamadı" denemez, sayılmaz
  barkodAra(kod,iz).then(function(r){if(no!==BARKOD_ISTEK)return;BARKOD_SUREN=null;var var_=!!(r&&!r.icerikYok);if(var_)barkodGoster(kod,r);else barkodYok(kod,r,!!iz.hata);
    if(olc&&(var_||!iz.hata)){olcumSure("b",t0);olcumBarkodUlke(var_)}
  }).catch(function(e){   // beklenmeyen hata: "aranıyor" ve kapalı düğme kalmaz, kart yeniden denemeyi sunar; çizilmiş sonuç silinmez
    if(typeof console!=="undefined")console.error(e);
    if(no!==BARKOD_ISTEK)return;
    barkodBirak();
    if(BARKOD&&BARKOD.kod===kod&&BARKOD.r&&barkodEkranda($("metin").value)&&$("sonuc").querySelector(".resbar"))return;
    barkodYok(kod,null,true);
  });
}
/* Ürünü tanımlamayan barkod (C-10; tür js/barkod.js barkodKisitli): açıklama kartı. Barkod unutulur (BARKOD yok, bekleyen kayıt silinir),
   Worker'a hiçbir istek gitmez. Mağaza içi barkodda kartın fotoğraf düğmeleri olağan taramayı başlatır, fotoğraf bu barkodla eşleşmez.
   yer: ters sırada (barkodEslestir) okunan içeriğin sonucu yerinde kalır, kart eşleştirme kartının yerine konur; yoksa sonuç alanı temizlenir. */
var BARKOD_KISITLI_METIN={   // tür → [başlık, açıklama] (anahtarlar açık yazılır: test/ceviri.js kullanılan anahtarı metinden bulur)
  magaza:["barkod.kisitli.magaza_baslik","barkod.kisitli.magaza"],
  yayin:["barkod.kisitli.yayin_baslik","barkod.kisitli.yayin"],
  urun_degil:["barkod.kisitli.urun_degil_baslik","barkod.kisitli.urun_degil"]
};
function barkodKisitliGoster(kod,tur,yer){
  BARKOD=null;barkodBekleSil();
  var m=BARKOD_KISITLI_METIN[tur]||BARKOD_KISITLI_METIN.urun_degil;
  var d=el("div","res u bkaynak");
  d.appendChild(el("div","t",t(m[0])));
  d.appendChild(el("div","ln",t(m[1])));
  d.appendChild(el("div","how",t("barkod.kod",{kod:kod})));
  if(tur==="magaza"){
    var row=el("div","row"),b=el("button",null,t("barkod.foto_cek"));b.type="button";b.onclick=function(){barkodFotoIste("foto")};
    var g=el("button","alt",t("foto.dosya"));g.type="button";g.onclick=function(){barkodFotoIste("dosya")};
    row.appendChild(b);row.appendChild(g);d.appendChild(row);
  }
  if(yer&&yer.isConnected)yer.replaceWith(d);
  else{fotoTemizle();$("metin").value="";var box=$("sonuc");box.textContent="";box.appendChild(d)}
  ST.textContent=t("barkod.kisitli_durum",{kod:kod});
}
function barkodAd(r){return r&&r.ad?((r.marka&&r.ad.toLocaleLowerCase(DIL.yerel).indexOf(r.marka.toLocaleLowerCase(DIL.yerel))<0?r.marka+" ":"")+r.ad):""}
/* Ekrandaki metin barkodu okunan ürünün mü? Öyleyse ürünün veritabanındaki adı, değilse "" */
function barkodUrunAdi(tx){return !BARKOD?"":BARKOD.foto?BARKOD.ad||"":BARKOD.metin&&BARKOD.metin.trim()===tx.trim()?barkodAd(BARKOD.r):""}
function barkodGoster(kod,r){
  var m=barkodMetin(r.metin,barkodSira());
  BARKOD={kod:kod,r:r,metin:m.s,dil:m.dil,t:Date.now(),foto:false,katki:false,ad:false};
  barkodBekleSil();fotoTemizle();
  $("metin").value="";HMOD=null;
  if(r.tur!==MODE)setMode(r.tur,true);
  $("metin").value=m.s;HSCAN=HOCR=true;
  if(typeof okuKokYeni==="function")okuKokYeni(false,false);   // kutu veritabanındaki metinle değişti: okuma kökeni yenilenir (önceki ürünün okuması bu ürünün tablo katkısını kapatmaz)
  ST.textContent=t("barkod.bulundu",{kod:kod});
  rozetSay("dedektif",r.tur,"b:"+kod,rozetGoster);   // aynı barkod bir kez sayılır
  olcumTarama("b",r.tur);
  SONUC_KAYDIR=Date.now();   // küçük ekranda sonuca kaydırılır, fotoğraftaki gibi (UX-04; js/arayuz_sayfa.js gözlemcisi)
  run();
}
/* aranamadi: içerik bulunamadı ama en az bir kaynak yanıt veremedi (hata, kopuk bağlantı, süre). Ürün veritabanında olabilir: "yok" denmez,
   eksik ürün diye bildirilmez (POST /aranan), "bulunamadı" taraması sayılmaz; kart yeniden denemeyi sunar (test/kabul/barkod_aranamadi.js) */
function barkodYok(kod,r,aranamadi){
  BARKOD={kod:kod,r:null,ad:r?barkodAd(r):"",kat:r&&r.kat||[],metin:null,t:Date.now(),foto:false,katki:false,aranamadi:!!aranamadi};
  barkodBekleYaz();
  if(!aranamadi)olcumTarama("y");
  fotoTemizle();
  if(r&&r.tur&&r.tur!==MODE){$("metin").value="";setMode(r.tur,true)}
  barkodYokKart(kod,(r&&r.tur)||MODE,!aranamadi);
}
/* "Henüz veritabanında yok" ya da (BARKOD.aranamadi) "Şu an aranamadı" kartı; bildir: eksik ürünler listesine bildirilir (sayfa yeniden
   açılınca bir daha bildirilmez) */
function barkodYokKart(kod,tur,bildir){
  $("metin").value="";
  var box=$("sonuc"),A=!!BARKOD.aranamadi;box.textContent="";
  var d=el("div","res u bkaynak");
  d.appendChild(el("div","t",A?t("barkod.aranamadi_baslik"):BARKOD.ad?t("barkod.icerik_yok",{ad:BARKOD.ad}):t("barkod.yok_baslik")));
  d.appendChild(el("div","ln",t(A?"barkod.aranamadi_metin":"barkod.yok_metin")));
  d.appendChild(el("div","how",t("barkod.kod",{kod:kod})));
  var row=el("div","row"),y=null,b=el("button",A?"alt":null,t("barkod.foto_cek")),g=el("button","alt",t("foto.dosya"));b.type=g.type="button";
  // Yeniden deneme sürerken fotoğraf istenirse bekleyen arama bırakılır: geç gelen yanıt çekilen fotoğrafı silmesin
  function foto(inp){barkodBirak();barkodKartFoto(inp)}
  b.onclick=function(){foto("foto")};g.onclick=function(){foto("dosya")};
  if(A){y=el("button",null,t("ocr.tekrar"));y.type="button";y.onclick=function(){
    if(document.activeElement===y){ST.textContent=t("barkod.araniyor",{kod:kod});ST.classList.remove("bilgi");ST.tabIndex=-1;   // tür değişince satır "…yüklendi" ile gizlidir, odak alamıyordu
      ST.focus({preventScroll:true})}   // düğme kapanıyor, kart yeniden çizilecek: odak sayfanın başına düşmesin (durumEylem gibi)
    y.disabled=true;barkodIsle(kod,{dugme:y})};row.appendChild(y)}
  row.appendChild(b);row.appendChild(g);d.appendChild(row);box.appendChild(d);
  ST.textContent=t(A?"barkod.aranamadi_durum":"barkod.yok_durum",{kod:kod});
  barkodKartGoster(d);
  // Topluluk (G-04): eksik ürünler listesi için bir kez bildirilir; başkaları da aradıysa söylenir
  if(bildir)arananBildir(kod,tur,function(n){if(BARKOD&&BARKOD.kod===kod&&d.isConnected)d.insertBefore(el("div","how",t("topluluk.yok_arandi",{n:n,s:dilSayi(n)})),row)});
}
/* Kartın ilk düğmesi kaydırmadan görünsün: 320x568'de "yok" kartının düğmesi alt menünün arkasında kalıyordu (22.12.2026; "Sonuç" başlığı
   body.sonuclu ile görünür, sonuç gözlemcisi onu bir adım sonra ekler: ölçümden önce burada eklenir) */
function barkodKartGoster(d){
  var b=d.querySelector("button");if(!b||typeof altSinir!=="function")return;
  document.body.classList.add("sonuclu");
  var sh=$("sonuch"),ust=(sh||d).getBoundingClientRect().top;
  if((ust<ustBosluk()||b.getBoundingClientRect().bottom>altSinir())&&d.scrollIntoView)(sh||d).scrollIntoView({block:"start"});
}
/* Barkodla eşleşecek fotoğraf yalnızca barkodun kartındaki düğmeyle istenir (02.11.2026, kullanıcı: A'nın barkodundan sonra ana "Fotoğraf çek"le
   çekilen B'nin içeriği A'ya kaydedilmeye önerildi). Ana kamera/galeri düğmesi yeni bir tarama başlatır: barkod unutulur (barkodFotoSecim). */
function barkodKartFoto(inp){if(BARKOD){BARKOD.kart=Date.now();BARKOD.t=BARKOD.kart}barkodFotoIste(inp)}   // kart düğmesi açık istek: eşleşme süresi de yenilenir
/* Karttan istenen içerik fotoğrafı: uygulamada yerel tarayıcı/seçici (barkod önermez: istek zaten bir barkoddan geldi), yoksa dosya girdisi
   (js/arayuz_sayfa.js fotoIste; o betik yüklenmeden dokunulduysa dosya girdisi) */
function barkodFotoIste(inp){if(typeof fotoIste==="function")fotoIste(inp,{barkod:false,ipucu:t("barkod.foto_cek")});else $(inp).click()}
/* Ekrana kayıtlı ürün ya da eski tarama konuyor (kayitSonuc, sonAcHak): önceki ürünün barkodu ona bağlanmaz (yoksa içeriği o barkodla
   katkıya önerilirdi), süren arama da ekranı ezmez (bozma turu 22.12.2026; test/arayuz/18_kayit_profil.js G8) */
function barkodUnut(){barkodBirak();BARKOD=null;barkodBekleSil();ST.textContent=""}
function barkodKartIptal(){if(BARKOD)BARKOD.kart=false}   // dosya seçici kapatıldı: sonraki ana düğme fotoğrafı eşleşmez
/* Fotoğraf seçildi (fotoSec, besinFotoSecildi'den sonra): kart düğmesiyle ya da besin tablosu için istendiyse barkod kalır, yoksa unutulur */
function barkodFotoSecim(){
  barkodBirak();
  if(!BARKOD)return;
  if(BARKOD.kart&&Date.now()-BARKOD.kart<BARKOD_KART_SURE||BESIN_EKLE){BARKOD.kart=false;return}
  BARKOD=null;barkodBekleSil();
}
/* Etiket fotoğrafı okundu (js/arayuz_sayfa.js çağırır): barkoddan sonra süre içindeyse o barkodla ilişkilenir */
function barkodFoto(){
  BARKOD_FOTO_METIN=$("metin").value.trim();BARKOD_FOTO_KOK=typeof OKU!=="undefined"&&OKU&&OKU.kok?OKU.kok:null;barkodBekleSil();   // kopya değil nesnenin kendisi: sonradan eklenen doğrulanmamış tablo, kayıttan açılıp eşleştirilince kaybolmasın
  if(!BARKOD)return;
  if(Date.now()-BARKOD.t>BARKOD_FOTO_SURE){BARKOD=null;return}
  BARKOD.foto=true;BARKOD.katki=false;
  ["icerik","ek","tablo","soru","cevap","besinSoru","besinCevap","gonderim"].forEach(function(k){BARKOD[k]=null});   // yeni içerik fotoğrafı: baştan
}
/* Bekleyen (bulunamayan) barkod oturum deposunda: kamera açılırken sayfa yeniden yüklenirse barkodGeriAl geri getirir */
function barkodBekleYaz(){try{sessionStorage.setItem(BARKOD_BEKLE,JSON.stringify({kod:BARKOD.kod,ad:BARKOD.ad,kat:BARKOD.kat||[],tur:MODE,t:BARKOD.t,aranamadi:!!BARKOD.aranamadi}))}catch(e){}}
/* Kart ekrandayken tür değişti: sayfa yeniden yüklenince barkodGeriAl eski türe dönüyor, fotoğraf yanlış türle değerlendiriliyordu */
function barkodBekleTur(){var v=null;try{v=sessionStorage.getItem(BARKOD_BEKLE)}catch(e){}if(v&&BARKOD&&!BARKOD.r)barkodBekleYaz()}
function barkodBekleSil(){try{sessionStorage.removeItem(BARKOD_BEKLE)}catch(e){}}
function barkodGeriAl(){   // açılışta, dil ve mod hazır olunca (js/arayuz_sayfa.js)
  if(!BARKOD_AYAR.acik||!$("barkodb"))return;
  var b=null;try{b=JSON.parse(sessionStorage.getItem(BARKOD_BEKLE)||"null")}catch(e){}
  if(!b||!barkodGecerli(b.kod)||barkodKisitli(b.kod)||!(Date.now()-b.t<BARKOD_FOTO_SURE)||BARKOD||$("metin").value.trim()){barkodBekleSil();return}   // kısıtlı: güncellemeden önce kalmış kayıt
  BARKOD={kod:b.kod,r:null,ad:String(b.ad||""),kat:Array.isArray(b.kat)?b.kat.filter(function(x){return typeof x==="string"}).slice(0,60):[],metin:null,t:b.t,foto:false,katki:false,aranamadi:b.aranamadi===true};
  if(b.tur&&b.tur!==MODE&&["gida","koz","tem"].indexOf(b.tur)>-1)setMode(b.tur,true);
  barkodYokKart(b.kod,MODE,false);
}
/* Sonuca dönüş (js/arayuz_sonuc.js): kaynak kartı ve eşleşme de geri gelir. Soru ve gönderim kartları DOM öğesi: saklanmaz. Yanıtlanmamış
   soru yeniden kurulur; gitmemiş (süren ya da hata almış) gönderim de dönüşte yeniden sunulur (tercihe göre soru ya da kendiliğinden;
   22.12.2026: kart {} olarak saklanıyor, dönüşte sonuç çizimi istisna atıyordu). Okuma kökeni de saklanır (okuSakla): doğrulanamayan metin
   dönüşten sonra da veritabanına önerilmez (okuma.md §6). */
function barkodGonderimSakla(G){   // yalnız gitmiş parçalar (aynı tablo dönüşte yeniden gönderilmesin) ve düz bayraklar
  if(!G||typeof G!=="object")return null;
  var o={tesekkur:!!G.tesekkur,tercih:!!G.tercih};
  ["urun","besin"].forEach(function(a){var p=G[a];if(p&&(p.durum==="gitti"||p.durum==="yeter"))o[a]={yol:p.yol,govde:p.govde,iz:p.iz,durum:p.durum,soylendi:!!p.soylendi}});
  return o;
}
/* İçerik isteği hazırlandı ama gitmedi (sürüyor ya da hata aldı): dönüşte içerik yeniden sunulur (yanıt da unutulur). Yalnız tablo gitmediyse
   içerik yeniden sorulmaz; "Kaydet" yanıtı durduğu için tablo dönüşte kendiliğinden yeniden gider (barkodBesinKatki). */
function barkodIcerikGitmedi(G){return !!(G&&G.urun&&G.urun.durum!=="gitti"&&G.urun.durum!=="yeter")}
function barkodSakla(tx){
  var B=BARKOD,b=null;
  if(barkodEkranda(tx)){
    var gitmedi=barkodIcerikGitmedi(B.gonderim);
    b=Object.assign({},B,{katki:!!B.katki&&!B.soru&&!B.uygunDegil&&!gitmedi,soru:null,besinSoru:null,uygunDegil:null,kart:false,gonderim:barkodGonderimSakla(B.gonderim)});
    if(gitmedi)b.cevap=null;
  }
  // Saklanacak bir şey yok: barkod bağı yok, metin son fotoğrafın metni değil, okuma bayrağı yok (hiç okunmamış ya da doğrulanmış Google okuması), not yok
  if(!b&&tx.trim()!==BARKOD_FOTO_METIN&&typeof okuKokTemiz==="function"&&okuKokTemiz()&&!(typeof OKU!=="undefined"&&OKU.not))return null;
  var fk=BARKOD_FOTO_KOK,bu=!!fk&&typeof OKU!=="undefined"&&fk===OKU.kok;   // fotoBu: ekrandaki ürün o fotoğrafın ürünü (dönüşte köken yine ortak tutulur)
  return Object.assign({b:b,foto:BARKOD_FOTO_METIN,fotoKok:fk?{s:fk.s!==false||fk.ts===true,c:fk.c!==false||fk.tc===true}:null,fotoBu:bu},typeof okuSakla==="function"?okuSakla():{});
}
function barkodGeriYukle(o){
  var b=o.b;
  if(typeof okuGeriYukle!=="function")return;   // köken geri yüklenemiyorsa barkod bağı da kurulmaz (kökensiz bağ katkıya açık olurdu)
  if(typeof o.foto==="string"){BARKOD_FOTO_METIN=o.foto;BARKOD_FOTO_KOK=o.fotoKok&&typeof o.fotoKok==="object"?{s:o.fotoKok.s!==false,c:o.fotoKok.c!==false}:null}
  okuGeriYukle(o);
  // Ekrandaki ürün o fotoğrafın ürünüydü: köken yine ortak nesnedir (dönüşten sonra eklenen tablo da görülsün). Saklanan iki köken tutmuyorsa
  // (bozuk kayıt) kapalı olan geçerlidir: katılır, hiçbir bayrağı açmaz
  if(typeof o.foto==="string"&&o.fotoBu===true){okuKokEkle(BARKOD_FOTO_KOK);BARKOD_FOTO_KOK=OKU.kok}
  if(!BARKOD_AYAR.acik||!b||typeof b!=="object"||!barkodGecerli(b.kod)||barkodKisitli(b.kod))return;
  if(b.foto?typeof b.icerik!=="string":!(b.r&&typeof b.r==="object"&&typeof b.metin==="string"))return;
  if(barkodIcerikGitmedi(b.gonderim)){b.katki=false;b.cevap=null}   // eski biçimli kayıt: gitmemiş içerik yeniden sunulur
  b.soru=b.besinSoru=b.uygunDegil=null;b.kart=false;b.gonderim=barkodGonderimSakla(b.gonderim);
  BARKOD=b;
}
/* Metin barkodun ekranındaki metin mi: bulunan içerik (fotoğrafsız), fotoğraftan okunan içerik ya da tablosu eklenmiş hali */
function barkodEkranda(tx){
  if(!BARKOD)return false;tx=String(tx||"").trim();
  return !!tx&&(tx===BARKOD.ek||(BARKOD.foto?tx===BARKOD.icerik:!!BARKOD.metin&&tx===BARKOD.metin.trim()));
}
/* Besin kartı için metnin bağlı olduğu barkod (A-08 ürün tipi: kategori ve ad). Fotoğraf barkoddan sonra okunduysa ilk çizimde
   BARKOD.icerik henüz atanmamıştır (barkodSonra kart çizildikten sonra atar): o anda ekrandaki metin o fotoğrafın metnidir. */
function barkodBesinBag(tx){
  if(!BARKOD)return null;
  if(barkodEkranda(tx))return BARKOD;
  return BARKOD.foto&&!BARKOD.icerik&&String(tx||"").trim()?BARKOD:null;
}
/* Besin tablosu metne eklendi (js/arayuz_besin.js besinEkUygula; eski: tablodan önce ekranda duran metin(ler), taban: tablonun eklendiği metin).
   İçerik katkısının metni tablosuz kalır: fotoğraftan okunan üründe içerik, tabanın sonunda duran önceki tablo fotoğraflarının metni
   (BARKOD.tablo'nun bölümleri: ikinci tablo fotoğrafı ve onun yeniden okuması; barkodTabloBasi) çıkınca kalandır. BARKOD.tablo: içerikten
   sonra eklenmiş tablo metni (fotoğraflar arasında boş satır); metin sonradan elle bozulsa da saklı kalır (barkodIcerikAyir), yeni içerik
   fotoğrafında silinir (barkodFoto). Tabanı içerikle ya da bağlı metinle (BARKOD.ek) karşılaştırmak yetmiyordu: ikinci fotoğraf yeniden okununca, ya da
   metni kısmen silinip yeniden okununca, ilk tablo fotoğrafının metni içerik katkısına giriyordu (bağımsız incelemeler 22.12.2026).
   Fotoğraftan okunan üründe tablo her zaman bağlanır: kutu o ürünün metnidir (barkodSonra her çizimde öyle sayar). O anda içerik henüz
   atanmamış (sonradan eşleştirmede ad araması sürüyor), kutu boşaltılmış ya da hiçbir madde tanınmadığı için içerik güncellenmemiş olabilir;
   bağlanmayınca sonradan tablonun üstüne yazılan içeriğin sorusu tabloyu da içerik diye yolluyordu (sekizinci inceleme, 22.12.2026).
   Okuma metne bir şey eklemediyse (boş döndü) bağ, içerik ve soru olduğu gibi kalır: kutu boşken dönen boş okuma saklı tablo metnini
   siliyor, kutuya geri yazılan metinde ilk tablo fotoğrafının metni içerik katkısına giriyordu (dokuzuncu inceleme, 22.12.2026).
   Barkodla bulunan üründe tablo yalnız barkodun ekranındaki metne eklendiyse bağlanır. İçerik değiştiyse yanıtlanmamış soru yeni metin
   için yeniden kurulur. */
function barkodBesinEk(eski,ek,taban){
  var B=BARKOD;if(!B)return;
  if(!B.foto&&!eski.some(barkodEkranda))return;
  var yeni=String(ek||"").trim(),tb=String(taban||"").trim();
  if(B.foto&&yeni===tb)return;
  B.ek=yeni;
  if(!B.foto)return;
  var i=barkodTabloBasi(tb,B.tablo),ic=i>0&&tb.slice(0,i).trim()||tb;
  if(B.icerik!=null&&B.icerik!==ic&&!B.cevap){B.katki=false;B.soru=null;B.uygunDegil=null}
  B.icerik=ic;
  B.tablo=B.ek.length>ic.length&&B.ek.slice(0,ic.length)===ic?B.ek.slice(ic.length).trim()||null:null;
}
/* tx'in sonu, harfleriyle, kt ile aynıysa o son kısmın tx'te başladığı satırın başı, değilse -1. Yalnız harfler karşılaştırılır: tablodaki
   sayılar, işaretler ve boşluklar elle düzeltilmiş olabilir (yalnız rakam, virgül ve nokta atlanırken tabloya yazılan tek bir "<" ya da "%"
   tablonun tamamını içerik katkısına sokuyordu). Tabloya (içine, altına, ilk satırının başına) harf yazılmış ya da tablodan harf silinmişse
   tutmaz. Tablo, ilk harfinin durduğu satırın başında başlar; kt harfsiz satırlarla (yalnız sayı) başlıyorsa tx'te o kadar harfsiz satır
   da tablonundur. */
function barkodSonTablo(tx,kt){
  var H=/[\p{L}\p{M}]/u,i=tx.length,j=kt.length,ilk=-1;
  for(;;){
    while(j>0&&!H.test(kt.charAt(j-1)))j--;
    if(j===0)break;
    while(i>0&&!H.test(tx.charAt(i-1)))i--;
    if(i===0||tx.charAt(i-1)!==kt.charAt(j-1))return -1;
    i--;j--;ilk=j;
  }
  if(ilk<0)return -1;   // harfsiz metin tablo diye tanınmaz
  var s=tx.lastIndexOf("\n",i-1)+1;
  if(H.test(tx.slice(s,i)))return -1;   // tablo satır başında değil (önünde harf var)
  for(var n=(kt.slice(0,ilk).match(/\n/g)||[]).length;n>0&&s>0;n--){
    var o=tx.lastIndexOf("\n",s-2)+1;
    if(H.test(tx.slice(o,s)))break;
    s=o;
  }
  return s>0?s:-1;   // öncesinde içerik yoksa ayrılacak bir şey de yok
}
/* tx'in sonunda eklenen tablo metninin (kt: BARKOD.tablo) tamamı ya da boş satırla ayrılmış bölümlerinden ardışık bir kısmı duruyorsa o
   kısmın tx'te başladığı yer; yoksa -1. Bölüm: bir tablo fotoğrafının metni (fotoğraflar boş satırla eklenir) ya da o metnin boş satırla
   ayrılmış parçası. Baştaki bölümler: sonraki tablo fotoğrafının metni silinmiş ya da o fotoğraf yeniden okunuyor (taban ondan öncesidir);
   sondakiler: önceki tablo fotoğrafının (ör. tablo diye okunamayan ilk çekimin) metni kutudan silinmiş. En uzun olan seçilir. */
function barkodTabloBasi(tx,kt){
  if(typeof kt!=="string"||!kt)return -1;
  var bas=[0],son=[],p=0;
  while((p=kt.indexOf("\n\n",p))>=0){son.push(p);p+=2;bas.push(p)}
  son.push(kt.length);
  var en=-1;
  for(var b=son.length-1;b>=0;b--)for(var a=0;a<bas.length&&bas[a]<son[b];a++){
    var i=barkodSonTablo(tx,kt.slice(bas[a],son[b]));
    if(i>0){if(en<0||i<en)en=i;break}   // aynı sonla daha kısa başlangıç daha geç başlar: bakılmaz
  }
  return en;
}
/* Tablosu eklenmiş metin elle değişti; içerik katkısının metni tablosuz kalır: eklenen tablo (BARKOD.tablo; harfleriyle: barkodSonTablo;
   tamamı ya da ardışık bölümleri: barkodTabloBasi) sonda duruyorsa içerik ondan öncesidir. Döner: yeni içerik metni ya da null (tablo kısmına harf yazılmış ya da tablodan harf silinmiş:
   neyin tablo olduğu bilinemez, metnin tamamı içerik sayılır; kullanıcının tablonun altına yazdığı madde katkıdan düşmez). Tablo metni
   saklı kalır: yazarken araya giren çizimde ayrılamayan metin (silinen sözcük henüz yeniden yazılmadı, yazılan harf henüz silinmedi)
   sonraki çizimde yine ayrılır. Yalnız bağlı metinden (BARKOD.ek) bulunurken 600 ms'lik tek bir duraksama bağı kalıcı koparıyor, son
   metinde yalnız bir rakam değişmiş olsa da içerik katkısı tabloyu taşıyordu (bağımsız inceleme 22.12.2026). */
function barkodIcerikAyir(tx){
  var i=barkodTabloBasi(tx,BARKOD.tablo);
  return i>0?tx.slice(0,i).trim()||null:null;
}
/* Her analizden sonra (run) çağrılır: kaynak kartı, geçmişte ürün adı, katkı önerisi */
function barkodSonra(){
  if(!$("sonuc").querySelector(".resbar")){
    if(!$("sonuc").firstElementChild||$("sonuc").querySelector(".verieksik"))return;   // veri yükleniyor ya da yüklenemedi: "tanınmadı" denemez
    // Fotoğrafta hiçbir şey tanınmadı: eşleşme bekliyor, nedeni ve çaresi söylenir (çerçeve değişince yeniden okunur)
    if(BARKOD&&!BARKOD.foto&&$("metin").value.trim()&&!barkodEkranda($("metin").value)){barkodAyril();return}   // karttan sonra elle yazılan metin tanınmasa da
    if(BARKOD&&BARKOD.foto&&$("metin").value.trim()&&OCR_URL)$("sonuc").appendChild(el("div","res u bkaynak how",t("barkod.uygun_degil",{kod:BARKOD.kod})));
    return;
  }
  barkodGitmeyenYerles();
  if(!BARKOD){barkodEslestirOner();return}
  var tx=$("metin").value.trim(),ek=!!BARKOD.ek&&tx===BARKOD.ek;
  if(BARKOD.metin&&!BARKOD.foto&&(ek||tx===BARKOD.metin.trim())){
    sonucAlt(barkodKaynakKart());   // özetin altında: üstteyken riskli madde çipleri ilk ekrandan çıkıyordu (UX-04); hangi ürün olduğu özetin başında
    var oz=$("sonuc").querySelector(".ozet");
    if(oz){
      // Kaynak kartı altta kaldığı için, doğrulanmamış kullanıcı kaydı olduğu burada da yazar: ilk ekranda görünür kalmalı (test R11)
      if(BARKOD.r.kaynak==="urun"&&!BARKOD.r.dogrulandi)oz.insertBefore(el("div","oz-kayit",t("ozet.kayit_dogrulanmadi")),oz.firstChild);
      oz.insertBefore(el("div","oz-urun",barkodAd(BARKOD.r)||t("barkod.kod",{kod:BARKOD.kod})),oz.firstChild);
    }
    if(!BARKOD.adVerildi){BARKOD.adVerildi=true;barkodGecmisAdi(barkodAd(BARKOD.r))}
    barkodBesinKatki();
    return;
  }
  if(BARKOD.foto&&tx){
    if(!ek){
      // İçerik değişti (elle düzeltme, kırpma önerisi): yanıtlanmamış soru ve "uygun değil" eski metne aitti, yeni metin için yeniden kurulur.
      // Eklenen tablo sonda duruyorsa içerik ondan öncesidir, tablo bağı sürer (barkodIcerikAyir)
      var ic=barkodIcerikAyir(tx),yeni=ic||tx;
      if(BARKOD.icerik!=null&&BARKOD.icerik!==yeni&&!BARKOD.cevap){BARKOD.katki=false;BARKOD.soru=null;BARKOD.uygunDegil=null}
      BARKOD.icerik=yeni;BARKOD.ek=ic?tx:null}
    if(BARKOD.ad&&!BARKOD.adVerildi){BARKOD.adVerildi=true;barkodGecmisAdi(BARKOD.ad)}
    if(BARKOD.sonradan&&!$("sonuc").querySelector(".eslnot"))sonucUst(el("div","res u bkaynak how eslnot",t("barkod.eslesti",{kod:BARKOD.kod})));   // geç gelen ad araması ikinci kez eklemesin
    barkodKatki();
    barkodBesinKatki();
    return;
  }
  barkodAyril();
  barkodEslestirOner();
}
/* Metin elle başka bir şeye çevrildi: barkodla ilişki biter; bekleyen kayıt da silinir (yenilemede eski ürünün kartı geri geliyordu),
   eski kartın durum yazısı yeni sonucun üstünde kalmaz (bozma turu 22.12.2026) */
function barkodAyril(){
  if([t("barkod.aranamadi_durum",{kod:BARKOD.kod}),t("barkod.yok_durum",{kod:BARKOD.kod})].indexOf(ST.textContent)>-1)ST.textContent="";
  BARKOD=null;barkodBekleSil();
}
/* Ters sıra: içerik fotoğrafı okunmuş, barkod yok → sonuçta "Barkodu okut ve eşleştir" (yalnızca içerik listesine benzeyen metinde) */
function barkodEslestirOner(){
  var tx=$("metin").value.trim();
  if(!BARKOD_AYAR.acik||!OCR_URL||!$("barkodb")||!tx||tx!==BARKOD_FOTO_METIN||!barkodUygun(tx))return;
  var d=el("div","res u bkaynak beslestir");
  d.appendChild(el("div","how",t("barkod.eslestir_metin")));
  var b=el("button","alt",t("barkod.eslestir"));b.type="button";
  b.onclick=function(){barkodAc(b,function(ham){barkodEslestir(ham,tx,d)})};
  d.appendChild(b);sonucAlt(d);
}
/* Okutulan barkod ekrandaki (fotoğraftan okunmuş) içerikle eşleşir: içerik fotoğraftan kalır, barkoddan yalnızca ürün adı alınır */
function barkodEslestir(ham,tx,kart){
  var kod=barkodNorm(ham);
  if(!kod){ST.textContent=t("barkod.gecersiz",{kod:barkodTemiz(ham)});return}
  if($("metin").value.trim()!==tx){barkodIsle(kod);return}   // arada metin değişti: olağan barkod akışı
  barkodBirak();   // bekleyen olağan arama sonuçlanınca bu ekranı ezmesin
  var ks=barkodKisitli(ham);if(ks){barkodKisitliGoster(kod,ks,kart);return}   // C-10: içerik bu barkoda bağlanmaz
  var B=BARKOD={kod:kod,r:null,ad:"",metin:null,t:Date.now(),foto:true,katki:false,sonradan:true};
  var fk=tx===BARKOD_FOTO_METIN?BARKOD_FOTO_KOK:null;
  // Eşleşen metin son içerik fotoğrafının metnidir: o ürünün kökeni (tablolarıyla) ekrandaki ürüne katılır; araya kayıt ya da eski tarama
  // açıldıysa ekrandaki köken başka bir nesnedir. Bilinmiyorsa kapalı.
  if(typeof okuKokEkle==="function"&&(!fk||fk!==OKU.kok))okuKokEkle(fk);
  if(kart)kart.remove();
  ST.textContent=t("barkod.araniyor",{kod:kod});
  barkodAra(kod).catch(function(e){if(typeof console!=="undefined")console.error(e);return null}).then(function(r){   // ad bulunamasa da eşleşme sürer
    if(B!==BARKOD)return;
    B.ad=r?barkodAd(r):"";B.kat=r&&r.kat||[];
    // A-08: besin kartı barkoddan önce çizildi; ürün tipi kategoriden bilinince kart yeniden çizilir
    var bk=$("sonuc").querySelector(".res.besin");if(bk&&B.kat.length&&typeof besinKart==="function")bk.replaceWith(besinKart($("metin").value));   // arama sürerken metin düzeltilmiş olabilir: kart ekrandaki metinle çizilir
    ST.textContent=t("barkod.eslesti",{kod:kod});
    // Yazma sürüyorsa katkı önerisi şimdi kurulmaz: "her zaman kaydet" tercihinde yarım yazılmış metin gidiyor, tamamlanmış hali bir daha
    // gitmiyordu. Yazma bitince çizilen sonuç (run), ya da tablo okuması beklemeyi baştan başlattıysa bekleme dolunca barkodErtelenen,
    // aynı işi son metinle yapar.
    if(typeof runBekliyor==="function"&&runBekliyor())return;
    barkodSonra();
  });
}
function barkodGecmisAdi(ad){
  if(!ad||!HCUR)return;
  var e=histLoad().filter(function(x){return x.id===HCUR})[0];
  if(e&&histOtoNo(e.name))histRename(HCUR,ad.slice(0,60));
}
function barkodOffBag(db){
  var dom={food:"world.openfoodfacts.org",beauty:"world.openbeautyfacts.org",products:"world.openproductsfacts.org"}[db]||"world.openfoodfacts.org";
  var a=el("a",null,t("barkod.off_ad"));a.href="https://"+dom+"/product/"+BARKOD.kod;a.target="_blank";a.rel="noopener";return a;
}
function barkodKaynakKart(){
  var r=BARKOD.r,d=el("div","res u bkaynak");
  d.appendChild(el("div","t",barkodAd(r)||t("barkod.kod",{kod:BARKOD.kod})));
  var l=el("div","ln");
  if(r.kaynak==="off"){
    l.appendChild(document.createTextNode(r.t?t("barkod.kaynak_off",{tarih:dilTarih(r.t,"gun")}):t("barkod.kaynak_off_tarihsiz")));
    l.appendChild(document.createTextNode(" "));
    l.appendChild(barkodOffBag(r.db));
  }else{
    l.appendChild(document.createTextNode(r.dogrulandi?t("barkod.kaynak_urun_dogru",{n:r.sayi}):t("barkod.kaynak_urun")));
    if(r.adOff){l.appendChild(document.createTextNode(" "+t("barkod.ad_off")+" "));l.appendChild(barkodOffBag(r.adOff))}   // INC-13: içerik katkıdan, ad OFF'tan
  }
  d.appendChild(l);
  if(BARKOD.dil&&BARKOD.dil!==DIL.kod)d.appendChild(el("div","how",t("barkod.dil",{dil:barkodDilAdi(BARKOD.dil)})));
  d.appendChild(el("div","how",t("barkod.etiket_asil")));
  var b=el("button","alt",t("barkod.dogrula"));b.type="button";b.onclick=function(){BARKOD.t=Date.now();barkodKartFoto("foto")};
  d.appendChild(b);
  return d;
}
function barkodDilAdi(k){
  if(DIL.bilgi&&DIL.bilgi[k]&&DIL.bilgi[k].ad)return DIL.bilgi[k].ad;
  try{return new Intl.DisplayNames([DIL.yerel],{type:"language"}).of(k)}catch(e){return k}
}
/* Okunan içerik, kaydetmeye uygun mu (çoğu tanınmış bir içerik listesi) */
function barkodUygun(tx){
  try{
    var c=degBaglam();if(!degHazir(MODE,c))return false;
    var P=degerlendir(MODE,tx,c,null,""),n=degTanima(P);return barkodKatkiUygun(P.mode,n.total,n.found);
  }catch(e){return false}
}
function barkodIzin(){return depoMetin("barkod_katki")||""}
function barkodIzinYaz(v){if(v)depoYazMetin("barkod_katki",v);else depoSil("barkod_katki")}
/* Katkıcı kimliği yalnızca ilk katkıda üretilir (katkı yapmayanın cihazında hiç yoktur); yedek dosyasına girer */
function katkiciAl(){return depoMetin("katkici")||""}
function katkiciYaz(k){if(katkiciGecerli(k))depoYazMetin("katkici",k)}
function katkiciKimlik(){
  var k=katkiciAl();if(katkiciGecerli(k))return k;
  try{var b=new Uint8Array(16);crypto.getRandomValues(b);k=katkiciUret(b)}catch(e){return ""}
  katkiciYaz(k);return katkiciAl()===k?k:"";   // saklanamıyorsa (gizli sekme) kimliksiz gönderilir
}
function barkodDil(tx){return /[ğışĞİŞ]|içindekiler/i.test(tx)?"tr":/\b(ingredients|contains)\b/i.test(tx)?"en":""}
/* ---------- Katkı gönderimi (INC-4; belgeler/mimari/barkod_worker.md "Katkı gönderiminin durumu") ----------
   Teşekkür yalnız Worker 2xx dönünce. İçerik ve tablo ayrı istek, tek kart: aynı anda tek "Yeniden dene", yalnız gitmeyeni yollar.
   B.gonderim: {urun, besin: {yol, govde, durum: "bekle"|"gitti"|"yeter"|"hata", iz, no: hazırlandığı okuma kökeni; besin'de tx: tablonun Gıda'daki son
   değerlendirmesinde kutudaki metin ya da null}, kart: bekleyen/hata kartı, bekler: ekranda sonuç yokken hazırlanan kartlar, not: "yeniden
   gönderilmedi" notu, tesekkur, tercih: sormadan gönderildi} */
/* Söz: "gitti" (2xx) | "yeter" (429 yeterli: ürünün yeterli kaydı var, yeniden denenmez) | "hata". Gövde ilk gönderimde sabitlenir (yeniden denemede mod değişmiş olabilir) */
function barkodYolla(yol,govde,kokNo){
  var iz={};
  return barkodWorker(yol,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(govde)},iz,kokNo).then(function(){return iz.tamam?"gitti":iz.yeter?"yeter":"hata"});
}
function barkodParcaYolla(B,ad){
  var G=B.gonderim,p=G[ad];p.durum="bekle";
  barkodYolla(p.yol,p.govde,p.no).then(function(d){
    if(d==="gitti"&&ad==="urun"&&typeof aylikKatkiYaz==="function")aylikKatkiYaz(B.kod);   // Aylık Özetim: bu cihazdan eklenen (U-09)
    if(B.gonderim!==G||G[ad]!==p)return;   // arada yeni içerik fotoğrafı okundu ya da tablo düzeltildi: eski yanıt ekranı değiştirmez
    p.durum=d;
    if(d==="hata"&&B!==BARKOD){barkodGitmedi(B);return}   // ekranda başka ürün var: kart ve "Yeniden dene" çizilemez, sessiz de kalınmaz
    barkodGonderimCiz(B);
  });
}
/* Gönderim sürerken başka ürüne geçildi ya da metin değişti, sonra istek düştü (29.12.2026; önceden hiçbir şey yazılmıyordu). Yeniden yollanamaz:
   katkı kendi okuma kökenine bağlıdır (okuKatkiAcik). Ekrandaki sonuçta tek not çıkar; sonuç yoksa (barkod kartı) ilk sonuçta. Not o sonucun
   metni değişene dek yeniden çizimlerde durur. Fotoğraf okunurken yerleştirilmez: ekrandaki metin değişmek üzeredir, not eski metne bağlanıp
   onunla kayboluyordu; okuma bitince (js/arayuz_sayfa.js bitti) yerleşir. Aynı barkod yeniden ekrana gelirse not düşer: katkı ya yeniden sorulur
   ya da ürünün içeriği artık veritabanındadır (kopan istek sunucuya ulaşmış da olabilir). */
var BARKOD_GITMEYEN=[];   // {kod, kart, tx: ilk gösterildiği metin}
function barkodGitmedi(B){
  if(BARKOD_GITMEYEN.some(function(x){return x.kod===B.kod}))return;   // içerik ve tablo birlikte düştü: tek not
  var k=el("div","res u bkaynak how gitmedi",t("barkod.gitmedi_eski",{ad:B.ad||barkodAd(B.r)||t("barkod.kod",{kod:B.kod})}));
  k.setAttribute("role","status");BARKOD_GITMEYEN.push({kod:B.kod,kart:k,tx:null});barkodGitmeyenYerles();
}
function barkodGitmeyenYerles(){
  if(!BARKOD_GITMEYEN.length||!$("sonuc").querySelector(".resbar")||typeof okuSuruyor==="function"&&okuSuruyor())return;
  var tx=$("metin").value.trim();
  BARKOD_GITMEYEN=BARKOD_GITMEYEN.filter(function(x){
    if(BARKOD&&BARKOD.kod===x.kod||x.tx!==null&&x.tx!==tx){x.kart.remove();return false}
    x.tx=tx;if(!x.kart.isConnected)sonucAlt(x.kart);return true;
  });
}
function barkodGonder(B,tx){
  B.gonderim=B.gonderim||{};
  B.gonderim.urun={yol:"/urun",govde:{kod:B.kod,tur:MODE,dil:barkodDil(tx),metin:tx,kim:katkiciKimlik()||undefined},no:barkodKokNo()};
  barkodParcaYolla(B,"urun");
}
/* Okuma hatasının düğmesi (durumEylem) de ekrandaysa adları ayrılır */
function barkodTekrarAd(b){b=b||document.querySelector(".gonder button");if(b)b.textContent=t(ST_EYLEM?"barkod.katki_tekrar":"ocr.tekrar")}
/* "Yeniden dene" hiçbir şey yollamadı (ürün, tablo ya da metin değişti; köken kapandı): kartın yerine nedeni yazılır. Durum satırına
   yazılmaz: satır o anda ekranın dışında olabilir, yazı değişince okuma hatasının iletisi ve düğmesi de kalkar (durumEylem). Basılan
   düğme kalktığı için odak nota verilir: klavye ve ekran okuyucu sayfanın başına düşmesin (sekizinci inceleme, 22.12.2026). Not kalıcı
   değildir: sonuç yeniden çizilince ya da o ürün için yeni bir gönderim kartı çizilince kalkar (gonderim.not; barkodGonderimCiz). Döner: not. */
function barkodTekrarDustu(kart){
  var n=el("div","res u bkaynak how",t("barkod.tekrar_dustu")),odak=kart.contains(document.activeElement);
  n.setAttribute("role","status");kart.replaceWith(n);
  if(odak){n.tabIndex=-1;n.focus({preventScroll:true})}
  return n;
}
/* yer: yerine geçilecek kart (soru); yoksa önceki gönderim kartı, o da ekranda değilse özetin altı */
function barkodGonderimCiz(B,yer){
  var G=B.gonderim,u=G.urun,b=G.besin,var_=function(d){return !!(u&&u.durum===d||b&&b.durum===d)},eski=yer||G.kart,yeni=[];
  if(yer&&G.kart&&G.kart!==yer)G.kart.remove();   // soru kartının yerine çizilirken önceki gönderim kartı sahipsiz kalmasın: ekranda iki "Yeniden dene" oluyordu (sekizinci inceleme, 22.12.2026)
  G.kart=null;
  if(var_("bekle")){
    G.kart=el("div","res u bkaynak gonder");G.kart.setAttribute("role","status");G.kart.appendChild(el("div","ln",t("barkod.gonderiliyor")));yeni.push(G.kart);
  }else{
    var tk=u&&u.durum==="gitti"&&!G.tesekkur;
    if(var_("hata")){
      G.kart=el("div","res u bkaynak gonder");G.kart.setAttribute("role","alert");
      G.kart.appendChild(el("div","ln",t(u&&u.durum==="hata"?"barkod.katki_hata":"barkod.besin_hata")));
      var y=el("button");y.type="button";barkodTekrarAd(y);
      y.onclick=function(){
        // Ürün değişti ya da köken kapandı: istek yollanmaz, kart kalkar (sonuçsuz "Yeniden dene" döngüsü olmasın). Kart saklanır: köken
        // yeniden açılırsa (aynı tablo fotoğrafı doğrulanmış okunursa) sonraki çizimde yerine konur (barkodGonderimYerles).
        var kart=y.parentNode;
        if(B!==BARKOD||barkodSupheli()){barkodTekrarDustu(kart);return}
        // Başka kökende hazırlanmış parça (olağan akışta kalmaz: yeni okuma gönderimi sıfırlar) yollanmaz, düşer. Gidemeyen tablo da
        // ekrandaki gönderilebilir tablo değilse düşer (tercih "kaydetme"ye çevrilip tablo formda düzeltilmiş, yoldayken düzeltilen tablonun
        // isteği sonradan düşmüş, metin değişmiş ama henüz çizilmemiş olabilir): "Yeniden dene" ekranda olmayan tabloyu yollamaz. Başka
        // türde tablo ekranda değildir, okunamaz da (barkodBesinAl yalnız Gıda'da): tablonun Gıda'daki son değerlendirmesinde ekrandaki
        // tablo bu gövdeyle aynıydıysa ve kutudaki metin o andan beri değişmediyse (p.tx: o andaki kutu, tablo bu gövde değilse null;
        // barkodBesinKatki) ilk gövde gider; değilse düşer (Gıda'ya dönülünce ekrandaki tablo yeniden değerlendirilir).
        // Sekizinci incelemeden önce başka türde düzeltilen ya da silinen tablonun eski gövdesi gidiyordu.
        var no=barkodKokNo(),gida=MODE==="gida",tb=gida?JSON.stringify(barkodBesinAl()||null):null,kutu=$("metin").value.trim(),dustu=false,gitti=false;
        ["urun","besin"].forEach(function(ad){var p=G[ad];if(!p||p.durum!=="hata")return;if(p.no!==no||(ad==="besin"&&(gida?p.iz!==tb:p.tx!==kutu))){delete G[ad];dustu=true}else{barkodParcaYolla(B,ad);gitti=true}});
        var n=dustu&&!gitti?barkodTekrarDustu(kart):null;   // hiçbir şey gitmedi: nedeni kartın yerinde (kart belgeden çıktı, aşağıdaki çizim yerine bir şey koymaz)
        barkodGonderimCiz(B);G.not=n};
      G.kart.appendChild(y);yeni.push(G.kart);
    }else if(b&&!b.soylendi&&!tk)yeni.push(el("div","res u bkaynak how",t("barkod.besin_gitti",{kod:B.kod})));
    if(tk){
      G.tesekkur=true;
      var c=barkodTesekkur(B,!!b&&b.durum==="gitti"),g=c.querySelector(".tkg");
      var bk=!b&&MODE==="gida"&&typeof besinKaynak==="function"&&typeof BESIN_SOZ!=="undefined"&&BESIN_SOZ?besinKaynak($("metin").value):null;   // sözlük inmeden tablo aranmaz
      // Metinde okunmuş tablo varken (gönderilemese de) "tablonun fotoğrafını ekleyin" denmez; tablo için "Hayır" dendiyse de denmez
      // (o üründe eklenen tablo sorulmaz ve gitmez: "o da bu barkoda eklenir" sözü tutulmuyordu)
      if(!b&&MODE==="gida"&&B.besinCevap!=="hayir"&&!(bk&&bk.okunan))g.appendChild(el("div","how",t("barkod.besin_ipucu")));
      if(G.tercih)g.appendChild(el("div","how",t("barkod.tesekkur_tercih")));
      yeni.push(c);
    }
    [u,b].forEach(function(p){   // yeterli kayıt var: teşekkür ve açıklama, düğme yok (kullanıcı kararı 28.12.2026)
      if(!p||p.durum!=="yeter"||p.soylendi)return;p.soylendi=true;
      var n=el("div","res u bkaynak how",t(p===u?"barkod.yeterli":"barkod.besin_yeterli"));n.setAttribute("role","status");yeni.push(n);
    });
    if(b&&b.durum==="gitti"&&!var_("hata"))b.soylendi=true;
  }
  // Yeni kart çizilirken önceki "yeniden gönderilmedi" notu kalkar: formdan kaydetme sonucu yeniden çizmeden yeni gönderim başlatır, not
  // "Gönderiliyor…" ve "kaydedildi" yazılarıyla yan yana kalıyordu (dokuzuncu inceleme, 22.12.2026)
  if(yeni.length&&G.not){G.not.remove();G.not=null}
  if(eski&&eski.isConnected){
    var odak=eski.contains(document.activeElement);eski.replaceWith.apply(eski,yeni);
    if(odak&&yeni[0]){yeni[0].tabIndex=-1;yeni[0].focus({preventScroll:true})}   // basılan düğme kalktı: odak kaybolmasın
  }else if(B===BARKOD&&$("sonuc").querySelector(".resbar")&&!(var_("hata")&&barkodSupheli()))yeni.reverse().forEach(sonucAlt);
  else G.bekler=yeni;
}
/* Sonuç yeniden çizilince gönderim kartını yerine koyar */
function barkodGonderimYerles(B){
  var G=B.gonderim;if(!G)return;
  var k=G.bekler||(G.kart?[G.kart]:[]);G.bekler=null;
  k.slice().reverse().forEach(function(c){if(!c.isConnected)sonucAlt(c)});
}
/* Katkıdan sonra teşekkür kartı (01.11.2026, kullanıcı seçimi "A · Kutlama"): madalyonda onay, kısa konfeti, başlık, bu ayki katkı sırası.
   Yalnız Worker 2xx dönünce çizilir (barkodGonderimCiz). Sayı Aylık Özetim'in yerel kaydından (aylikKatkiYaz karttan önce yazar; yazılamadıysa
   bu barkod için +1). Hareketi azaltta animasyon yok. */
function barkodTesekkur(B,besin){
  var c=el("section","tesekkur");c.setAttribute("role","status");
  var x=el("button","rzx","×");x.type="button";x.setAttribute("aria-label",t("ortak.kapat"));x.onclick=function(){c.remove()};
  var m=el("div","tkmed");m.setAttribute("aria-hidden","true");
  m.innerHTML='<span class="tkhal"></span><span class="tkdisk"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';
  var kf=el("div","tkkonfeti");kf.setAttribute("aria-hidden","true");
  for(var i=0;i<22;i++){   // Umi renklerinde, çember üstünde simetrik dağılım; konum CSS değişkenleriyle
    var p=el("span","k"+(i%4)+(i%3===0?" yuv":"")),a=i/22*Math.PI*2+(i%2?.12:-.12),r=70+i*37%50;
    p.style.setProperty("--dx",Math.round(Math.cos(a)*r*1.4)+"px");p.style.setProperty("--dy",Math.round(Math.sin(a)*r*.9-20)+"px");
    p.style.setProperty("--r",i*67%360+"deg");p.style.animationDelay=(.18+i%5*.02)+"s";kf.appendChild(p);
  }
  var g=el("div","tkg");
  g.appendChild(el("h3","tkh",t("barkod.tesekkur_baslik")));
  g.appendChild(el("p","tkp",t(besin?"barkod.tesekkur_besin":"barkod.tesekkur_metin")));
  var n=barkodAySira(B.kod);
  if(n)g.appendChild(el("span","tkay",n===1?t("barkod.tesekkur_ay_ilk"):t("barkod.tesekkur_ay",{n:n})));
  c.appendChild(x);c.appendChild(m);c.appendChild(kf);c.appendChild(g);
  return c;
}
/* Bu barkodun bu ay bu cihazdan eklenenler arasındaki sırası (zaten sayıldıysa toplam); okunamazsa 0 */
function barkodAySira(kod){
  try{
    if(typeof aylikLoad!=="function")return 0;
    var a=aylikLoad().ay[ayAnahtar(Date.now())],e=a&&a.e?a.e:{};
    return Object.keys(e).length+(e[kod]?0:1);
  }catch(err){return 0}
}
/* İçerik katkısı önerisi (fotoğraftan okunan içerik için bir kez). Sonuç yeniden çizilince (ör. tablo eklendi) yanıtlanmamış soru yerinde kalır. */
function barkodKatki(){
  var B=BARKOD,tx=B.icerik;
  // Okuma kökeni kapalı ürün (doğrulanmamış okuma karışmış; cihaz okumasında model sınaması olumlu dönmemiş) veritabanına gitmez, sorulmaz da
  // (kural 1; okuma.md §6). Elle düzeltme kökeni açmaz; aynı ürün doğrulanmış bir okumayla yeniden okunursa katkı o zaman sorulur. Bekleyen soru
  // ve gönderim kartı da çizilmez: düğmeleri engellenen isteği yollardı.
  if(barkodSupheli())return;
  if(B.katki){barkodGonderimYerles(B);if(B.soru&&!B.soru.isConnected)sonucAlt(B.soru);else if(B.uygunDegil&&!B.uygunDegil.isConnected)sonucAlt(B.uygunDegil);return}
  // Yazma sürüyor (analiz yazmanın bitmesini bekliyor; o sırada çizilen sonuç: tablo fotoğrafı okundu, tür değişti): öneri yarım metinle
  // kurulmaz, "her zaman kaydet" tercihinde yarım metin gitmez; yazma bitince çizilen sonuçta, sonuç zaten çizilmişse (tablo okuması
  // beklemeyi baştan başlattı) bekleme dolunca barkodErtelenen ile kurulur (js/arayuz_sonuc.js runBekliyor, runBekleyen)
  if(typeof runBekliyor==="function"&&runBekliyor())return;
  B.katki=true;B.uygunDegil=null;
  barkodGonderimYerles(B);   // içerik değişip öneri baştan kurulurken de: gidemeyen tablonun kartı ("uygun değil" içerikte, tercih "her zaman") kayboluyordu
  var iz=barkodIzin();
  if(iz==="hayir"||!OCR_URL)return;
  // İçerik listesine benzemiyorsa (ör. bütün paket okundu) ya da Worker sınırını (4000) aşıyorsa çaresi söylenir
  if(tx.length>4000||!barkodUygun(tx)){B.uygunDegil=el("div","res u bkaynak how",t("barkod.uygun_degil",{kod:B.kod}));sonucAlt(B.uygunDegil);return}
  if(iz==="evet"){B.cevap="evet";barkodGonder(B,tx);B.gonderim.tercih=true;barkodGonderimCiz(B);return}
  var d=el("div","res u bkaynak");
  d.appendChild(el("div","t",t("barkod.katki_soru")));
  d.appendChild(el("div","ln",t("barkod.katki_ne",{kod:B.kod})+(B.ad?" ("+B.ad+")":"")));
  var lb=el("label","pc"),cb=document.createElement("input");cb.type="checkbox";lb.appendChild(cb);lb.appendChild(document.createTextNode(" "+t("barkod.katki_hatirla")));
  var row=el("div","row"),e=el("button",null,t("barkod.katki_evet")),h=el("button","alt",t("barkod.katki_hayir"));e.type=h.type="button";
  e.onclick=function(){
    // Kart çizildikten sonra metin değiştiyse (yeniden çizim bekleniyor), ürün değiştiyse ya da köken kapandıysa hiçbir şey gitmez, tercih de
    // yazılmaz: kart kalkar, sonraki çizimde yeni metin için yeniden sorulur (22.12.2026: kart çizildiği andaki metni yolluyordu)
    if(B!==BARKOD||barkodSupheli()||B.icerik!==tx||!barkodEkranda($("metin").value)){d.remove();if(B.soru===d){B.soru=null;B.katki=false}return}
    if(cb.checked)barkodIzinYaz("evet");B.cevap="evet";B.soru=null;
    barkodGonder(B,tx);
    if(B===BARKOD&&B.besinCevap!=="hayir")barkodBesinGonder(B);   // tablo eklenmişse o da gider (soru tabloyu da anlatıyor); tablo için "Hayır" denmişse gitmez
    barkodGonderimCiz(B,d);
  };
  h.onclick=function(){if(cb.checked)barkodIzinYaz("hayir");B.cevap="hayir";B.soru=null;d.remove()};
  row.appendChild(e);row.appendChild(h);d.appendChild(row);d.appendChild(lb);
  if(MODE==="gida"&&B.besinCevap!=="hayir")d.appendChild(el("div","how",t("barkod.katki_besin")));   // tablo için "Hayır" dendiyse tablo gitmez: gideceği de söylenmez
  d.appendChild(el("div","how",t("barkod.katki_gizlilik")));
  B.soru=d;sonucAlt(d);soruGorunsun(d,"katki");
}
/* Ekrandaki, etiketten okunmuş (ya da okunup formda düzeltilmiş) besin tablosu; şüpheliyse, doğrulanmamış okumadan kaydedildiyse ya da OFF'tan geliyorsa null (OFF verisi
   kendi veritabanımıza yazılmaz, ODbL ayrımı). Döner {b, lt, birim, por?} (por: porsiyondan çevrildi, yuvarlama aralığıyla; O-23).
   "Şüpheli" burada tablonun kendi tutarlılığıdır (besinGorunum); ürünün okuma kökenine bakılmaz: onu çağıran ayrıca sorar (barkodSupheli). */
function barkodBesinAl(){
  if(MODE!=="gida"||typeof besinKaynak!=="function")return null;
  var tx=$("metin").value;if(!barkodEkranda(tx))return null;
  var K=besinKaynak(tx);if(!K||!K.okunan||(K.kaynak!=="etiket"&&K.kaynak!=="elle"))return null;
  if(K.kaynak==="elle"&&!K.temiz)return null;   // formdan kaydedilen değerler yalnız doğrulanmış kökende kaydedildiyse (js/arayuz_besin.js besinFormTemiz; kural 1)
  var G=besinGorunum(K.k);if(!G||G.neden==="suphe")return null;
  var o={b:K.k.b,lt:K.k.lt||{},birim:G.birim};if(K.k.por)o.por=K.k.por;
  return o;
}
/* Tabloyu barkoda gönderir (kartı çağıran çizer: barkodGonderimCiz). Döner: 0 gönderilecek tablo yok, 1 aynısı zaten kaydedildi, gidiyor ya da
   gidemedi (gidemeyen yalnız "Yeniden dene" ile yeniden yollanır), 2 şimdi yollandı */
function barkodBesinGonder(B){
  if(barkodSupheli())return 0;   // doğrulanmamış tablo gönderilmez (barkodWorker da engeller); 0 = gitmedi, teşekkür yok
  var p=barkodBesinAl();if(!p)return 0;
  // tx: parça hazırlanırken kutudaki metin ("Yeniden dene" başka türde buna bakar); Gıda'daki sonraki değerlendirmelerde yenilenir ya da
  // silinir (barkodBesinKatki)
  var k=JSON.stringify(p),G=B.gonderim=B.gonderim||{};if(G.besin&&G.besin.iz===k)return 1;
  G.besin={yol:"/besin",govde:{kod:B.kod,besin:p,kim:katkiciKimlik()||undefined},iz:k,no:barkodKokNo(),tx:$("metin").value.trim()};
  barkodParcaYolla(B,"besin");
  return 2;
}
/* Ekrandaki tablo artık katkıya gidemez (kapalı kaydedilen değer, şüpheli değer, tablo metinden kalktı): bekleyen sorusu ve gidemeyen eski
   tablonun "Yeniden dene"si düşer. Yoksa soru ölü kalıyor ("Kaydet" hiçbir şey göndermeden kartı kaldırıyordu), "Yeniden dene" ekranda olmayan
   eski tabloyu yolluyordu (bağımsız inceleme 22.12.2026). Yoldaki ("bekle") ve gitmiş parçaya dokunulmaz. */
function barkodBesinDustu(B){
  if(B.besinSoru){B.besinSoru.remove();B.besinSoru=null}
  var G=B.gonderim;if(G&&G.besin&&G.besin.durum==="hata"){delete G.besin;G.bekler=null;barkodGonderimCiz(B)}
}
/* Besin tablosu katkısı: içerik için "Kaydet" denmişse (ya da tercih "her zaman") sormadan, yoksa ayrı soruyla. İçerik sorusu
   bekliyorsa onun "Kaydet"i tabloyu da gönderir. Düzeltilen tablo yeniden gider (Worker aynı katkıcının satırını yeniler). */
function barkodBesinKatki(){
  var B=BARKOD,iz=barkodIzin();
  if(!B)return;
  var p=barkodBesinAl(),b=B.gonderim&&B.gonderim.besin;
  // Gıda'da tablo her değerlendirildiğinde (her çizim, formdan kaydetme; ürün katkıya kapalıyken, içerik sorusu beklerken, soruya "Hayır" ya da
  // tercihte "Kaydetme" denmişken de: aşağıdaki erken dönüşlerin hepsinden önce) yoldaki ya da gidemeyen tablo parçasının kutu metni yenilenir:
  // ekrandaki tablo (barkodBesinAl; ürünün kökenine bakmaz) o gövdeyle aynıysa o andaki kutu, değilse (formda düzeltildi, şüpheli oldu, kapalı
  // kaydedildi) null. "Yeniden dene" başka türde buna bakar (barkodGonderimCiz). Yalnız gönderim anında yenilenirken soru bekleyen üründe Gıda'da
  // içeriği düzeltilen değişmemiş tablo başka türde düşüyor, formda düzeltilen tablonun eski gövdesi başka türde gidiyordu (dokuzuncu inceleme,
  // 22.12.2026). Köken kapalıyken yenilenmediğinde de aynısı oluyordu: o sırada formda düzeltilen tablonun eski gövdesi, ürün başka türde yeniden
  // açılınca gidiyordu (onuncu inceleme, 22.12.2026). Kapalı kökende buradan öteye geçilmez: hiçbir şey sorulmaz, gönderilmez, düşürülmez.
  if(b&&MODE==="gida")b.tx=p&&JSON.stringify(p)===b.iz?$("metin").value.trim():null;
  if(barkodSupheli())return;
  if(B.metin&&!B.foto)barkodGonderimYerles(B);   // bulunan üründe içerik sorusu yok: tablo gönderiminin kartı burada yerine konur
  if(!p&&MODE==="gida")barkodBesinDustu(B);   // başka türe geçiş tabloyu değiştirmez: orada dokunulmaz
  if(iz==="hayir"||B.cevap==="hayir"||B.besinCevap==="hayir"||!OCR_URL||B.soru||!p)return;
  if(iz==="evet"||B.cevap==="evet"||B.besinCevap==="evet"){
    if(barkodBesinGonder(B)===2)barkodGonderimCiz(B);
    return;
  }
  if(B.besinSoru){if(!B.besinSoru.isConnected)sonucAlt(B.besinSoru);return}
  // Yazma sürüyor: içerik sorusu yazma bitince kurulacak (barkodKatki) ve tabloyu da kapsayacak; o gelmeden tablo ayrı sorulmaz
  if(typeof runBekliyor==="function"&&runBekliyor())return;
  var d=el("div","res u bkaynak"),ad=B.ad||barkodAd(B.r);
  d.appendChild(el("div","t",t("barkod.besin_soru")));
  d.appendChild(el("div","ln",t("barkod.besin_ne",{kod:B.kod})+(ad?" ("+ad+")":"")));
  var lb=el("label","pc"),cb=document.createElement("input");cb.type="checkbox";lb.appendChild(cb);lb.appendChild(document.createTextNode(" "+t("barkod.katki_hatirla")));
  var row=el("div","row"),e=el("button",null,t("barkod.katki_evet")),h=el("button","alt",t("barkod.katki_hayir"));e.type=h.type="button";
  e.onclick=function(){
    if(B!==BARKOD||barkodSupheli()||!barkodBesinAl()){d.remove();if(B.besinSoru===d)B.besinSoru=null;return}   // ürün değişti, köken kapandı ya da ekrandaki tablo artık gönderilemez: gitmez, tercih yazılmaz
    if(cb.checked)barkodIzinYaz("evet");B.besinCevap="evet";B.besinSoru=null;
    if(B===BARKOD&&barkodBesinGonder(B)===2)barkodGonderimCiz(B,d);else d.remove();
  };
  h.onclick=function(){if(cb.checked)barkodIzinYaz("hayir");B.besinCevap="hayir";B.besinSoru=null;d.remove()};
  row.appendChild(e);row.appendChild(h);d.appendChild(row);d.appendChild(lb);
  d.appendChild(el("div","how",t("barkod.katki_gizlilik")));
  B.besinSoru=d;sonucAlt(d);soruGorunsun(d,"besin");
}
/* Katkı önerisini çizim beklemeden yeniler: cihaz okumasının sorusu modelin sınaması olumlu dönünce sorulur (js/arayuz_sayfa.js
   yerelSaglamYaz; sonuca dönüşte ekrandaki metin sınamadan önce gelir). Kaynak kartına ve sonucun kendisine dokunmaz. */
function barkodKatkiYenile(){
  var B=BARKOD,tx=$("metin").value;
  if(!B)return;
  if(barkodSupheli()){   // köken kapandı (sınama bozuk döndü): düğmeleri artık hiçbir şey yollamayan kartlar ekrandan kalkar; durumları durur
    var G=B.gonderim,hata=!!G&&["urun","besin"].some(function(a){return !!G[a]&&G[a].durum==="hata"});
    [B.soru,B.besinSoru,hata?G.kart:null].forEach(function(c){if(c&&c.isConnected)c.remove()});
    return;
  }
  if(!$("sonuc").querySelector(".resbar")||!barkodEkranda(tx))return;
  if(B.foto)barkodKatki();
  barkodBesinKatki();
}
/* Yazma beklemesi yeni tuş gelmeden doldu; sonuç bekleme sürerken çizilmişti (js/arayuz_sonuc.js runBekleyen). O çizimlerde kurulmayan
   katkı işleri sonuç yeniden çizilmeden tamamlanır: içerik önerisi, tablonun sorusu, bekleme sürerken dönen eşleştirme yanıtının notu ve
   geçmişteki adı. Fotoğraftan okunan üründe barkodSonra yinelenebilir (not ve ad bir kez eklenir, kurulmuş soru yerinde kalır); bulunan
   üründe kaynak kartı ikinci kez eklenmesin diye yalnız tablonun sorusu kurulur. */
function barkodErtelenen(){
  var B=BARKOD,tx=$("metin").value;
  if(!B||!tx.trim()||!$("sonuc").querySelector(".resbar"))return;
  if(B.foto)barkodSonra();
  else if(barkodEkranda(tx))barkodBesinKatki();
}
/* Profilim: katkı tercihi (Sor / Her zaman kaydet / Kaydetme) */
function barkodAyarKutusu(){
  var d=el("div","pbark"),hd=el("div","pt",t("barkod.ayar_baslik"));d.appendChild(hd);
  // açıklama (i) düğmesinin arkasında, alt sayfada
  var ib=el("button","info sm","i");ib.type="button";ib.setAttribute("aria-label",t("ortak.hakkinda",{ad:t("barkod.ayar_baslik")}));
  ib.onclick=function(){openSheet(t("barkod.ayar_baslik"),null,el("p",null,t("barkod.ayar_metin")),ib)};hd.appendChild(ib);
  var s=document.createElement("select");s.setAttribute("aria-label",t("barkod.ayar_baslik"));
  [["",t("barkod.ayar_sor")],["evet",t("barkod.ayar_evet")],["hayir",t("barkod.ayar_hayir")]].forEach(function(o){var op=document.createElement("option");op.value=o[0];op.textContent=o[1];s.appendChild(op)});
  s.value=barkodIzin();s.onchange=function(){barkodIzinYaz(s.value)};
  d.appendChild(s);return d;
}

/* ---------- Okuma: kamera, barkodun fotoğrafı ya da elle ---------- */
var BARKOD_AKIS=null,BARKOD_DONGU=null,BARKOD_ZX=null;
function barkodDur(){
  clearTimeout(BARKOD_DONGU);BARKOD_DONGU=null;
  if(BARKOD_AKIS){BARKOD_AKIS.getTracks().forEach(function(tr){tr.stop()});BARKOD_AKIS=null}
}
function barkodZxYukle(){
  if(window.ZXing)return Promise.resolve(window.ZXing);
  if(BARKOD_ZX)return BARKOD_ZX;
  BARKOD_ZX=new Promise(function(ok,no){var s=document.createElement("script");s.src="js/vendor/zxing-0.21.3.min.js";function dustu(){BARKOD_ZX=null;s.remove();var e=new Error("zxing");e.ag=true;no(e)}s.onload=function(){if(window.ZXing)ok(window.ZXing);else dustu()};s.onerror=dustu;document.head.appendChild(s)});   // inemezse söz unutulur: sonraki deneme yeniden ister (INC-14)
  return BARKOD_ZX;
}
/* Çözücü: (kaynak: video, resim ya da tuval; tum: bütün yönler bir seferde, fotoğraf için) → barkod metni ya da null */
function barkodCozucu(){
  var K=yerelKopru();if(K)return Promise.resolve(barkodYerelCozucu(K));
  if("BarcodeDetector" in window){
    return Promise.resolve(BarcodeDetector.getSupportedFormats?BarcodeDetector.getSupportedFormats():["ean_13"]).then(function(f){
      var bi=["ean_13","ean_8","upc_a","upc_e"].filter(function(x){return f.indexOf(x)>-1});
      if(!bi.length)throw new Error("format");
      var det=new BarcodeDetector({formats:bi});
      return function(src){return det.detect(src).then(function(l){return l.length?l[0].rawValue:null},function(){return null})};
    }).catch(barkodZxCozucu);
  }
  return barkodZxCozucu();
}
/* Mağaza uygulamasında barkod telefonda okunur (Apple Vision, C-04; js/yerel_oku.js): 17.12.2026 ölçümünde ZXing'den çok okudu (288 karede
   252'ye 236) ve kare başına ~10 kat hızlı (okuma.md §5); her yönü kendisi dener, döndürme gerekmez. Köprü hata verirse kare okunmamış sayılır. */
function barkodYerelCozucu(K){
  var cv=document.createElement("canvas"),x=cv.getContext("2d");
  return function(src){
    var w=src.videoWidth||src.naturalWidth||src.width,hh=src.videoHeight||src.naturalHeight||src.height;if(!w||!hh)return Promise.resolve(null);
    var sc=Math.min(1,1280/Math.max(w,hh));cv.width=Math.round(w*sc);cv.height=Math.round(hh*sc);x.drawImage(src,0,0,cv.width,cv.height);
    var b64=cv.toDataURL("image/jpeg",0.9).split(",")[1];
    // Köprü YEREL_AYAR.sure içinde dönmezse "okunamadı" (null): barkod okuma sonsuz beklemesin (2. tur Y2)
    return yerelSureli(Promise.resolve().then(function(){return K.barkodOku({image:b64})}),YEREL_AYAR.sure,YEREL.isinma).then(yerelBarkod,function(){return null});
  };
}
/* ZXing çizgi barkodu yalnızca yataya yakınken (±30°) okur: kare döndürülerek denenir. Canlı kamerada her karede bir yön (yatay ve dik
   daha sık), fotoğrafta hepsi. ZXing'in kendi 90° denemesi kapalı (kare başına tek geçiş). decodeWithState: decode(bm) ipuçlarını siler,
   TRY_HARDER düşer ve yalnızca görüntünün ortasındaki birkaç satır taranır (barkod ortada ve yatay değilse okunmuyordu). */
var BARKOD_YON=[0,90,45,0,90,135];
function barkodZxCozucu(){
  return barkodZxYukle().then(function(Z){
    var h=new Map(),F=Z.BarcodeFormat;h.set(Z.DecodeHintType.POSSIBLE_FORMATS,[F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E]);h.set(Z.DecodeHintType.TRY_HARDER,true);
    var rd=new Z.MultiFormatReader();rd.setHints(h);
    var cv=document.createElement("canvas"),x=cv.getContext("2d",{willReadFrequently:true}),n=0;
    function dene(src,w,hh,a){
      var sc=Math.min(1,1280/Math.max(w,hh)),W=w*sc,H=hh*sc,r=a*Math.PI/180,c=Math.abs(Math.cos(r)),s=Math.abs(Math.sin(r));
      cv.width=Math.round(W*c+H*s);cv.height=Math.round(W*s+H*c);
      if(a){x.fillStyle="#fff";x.fillRect(0,0,cv.width,cv.height);x.save();x.translate(cv.width/2,cv.height/2);x.rotate(r);x.drawImage(src,-W/2,-H/2,W,H);x.restore()}
      else x.drawImage(src,0,0,cv.width,cv.height);
      try{var ls=new Z.HTMLCanvasElementLuminanceSource(cv);ls.isRotateSupported=function(){return false};
        return rd.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(ls))).getText()}
      catch(e){return null}
    }
    return function(src,tum){
      var w=src.videoWidth||src.naturalWidth||src.width,hh=src.videoHeight||src.naturalHeight||src.height;if(!w||!hh)return Promise.resolve(null);
      if(!tum)return Promise.resolve(dene(src,w,hh,BARKOD_YON[n++%BARKOD_YON.length]));
      for(var i=0,k=null;i<4&&!k;i++)k=dene(src,w,hh,[0,90,45,135][i]);
      return Promise.resolve(k);
    };
  });
}
/* Destekleyen tarayıcıda (çoğu Android) sürekli odak: yakın tutulan barkod bulanık kalmasın. iOS Safari yok sayar. */
function barkodOdak(s){
  try{var tr=s.getVideoTracks()[0],k=tr&&tr.getCapabilities&&tr.getCapabilities();
    if(k&&k.focusMode&&k.focusMode.indexOf("continuous")>-1)tr.applyConstraints({advanced:[{focusMode:"continuous"}]}).catch(function(){})}catch(e){}
}
/* isle: okunan barkodla ne yapılacağı (verilmezse barkodIsle: ürünü bul ve göster) */
function barkodAc(ret,isle){
  barkodOffYukle();   // gömülü veri nişan alınırken insin (C-21); okutunca en çok BARKOD_AYAR.offBekle beklenir
  var body=el("div","bsheet"),vid=document.createElement("video");vid.setAttribute("playsinline","");vid.muted=true;vid.className="bvid";
  var st=el("div","how",t("barkod.kamera_aciliyor"));
  body.appendChild(vid);body.appendChild(st);
  // Barkodun fotoğrafı (kamera açılamazsa ya da bilgisayarda)
  var fl=el("label","dosya"),fi=document.createElement("input");fi.type="file";fi.accept="image/*";fi.className="vh";
  fl.appendChild(document.createTextNode(t("barkod.foto_sec")));fl.appendChild(fi);body.appendChild(fl);
  // Elle giriş
  var f=document.createElement("form");f.className="row belle";
  var inp=document.createElement("input");inp.type="text";inp.inputMode="numeric";inp.autocomplete="off";inp.maxLength=14;inp.setAttribute("aria-label",t("barkod.elle"));inp.placeholder=t("barkod.elle");
  var ara=el("button",null,t("barkod.ara"));ara.type="submit";f.appendChild(inp);f.appendChild(ara);body.appendChild(f);
  body.appendChild(el("div","how",t("barkod.not")));
  /* Arka plandayken Android akışı bitirir, dönünce görüntü donuk kalıyordu (bozma turu 01.01.2027 O2): gizlenince kamera bırakılır, görününce
     yeniden açılır. askida: görününce kamera açılacak (arka plana gidildi ya da izin için Ayarlar açıldı). */
  var askida=false,ayar=null;
  function gorunum(){
    if(document.hidden){if(BARKOD_AKIS){barkodDur();askida=true}}
    else if(askida){askida=false;kamera()}
  }
  function kapan(){document.removeEventListener("visibilitychange",gorunum);barkodDur()}
  function kamerasiz(m){barkodDur();vid.hidden=true;st.textContent=m}
  function bitti(kod){barkodDur();closeSheet();(isle||barkodIsle)(kod)}
  // Kamerada tanınınca görüntü bir an yeşil çerçeveyle göçer (css/ocr.css), sonra kapanır; arada alt sayfa kapatıldıysa (akış durdu) bir şey yapılmaz
  function bulundu(kod){if(typeof hareketAz==="function"&&hareketAz()){bitti(kod);return}body.classList.add("bulundu");setTimeout(function(){if(BARKOD_AKIS)bitti(kod)},220)}
  f.onsubmit=function(e){e.preventDefault();var k=barkodTemiz(inp.value);if(!barkodGecerli(k)){st.textContent=t("barkod.gecersiz",{kod:k});inp.focus();return}bitti(k)};
  var coz=null;
  fi.onchange=function(){
    var fl0=fi.files[0];if(!fl0)return;var im=new Image();st.textContent=t("barkod.foto_okunuyor");
    im.onload=function(){(coz||barkodCozucu()).then(function(c){coz=coz||Promise.resolve(c);return c(im,true)}).then(function(k){
      URL.revokeObjectURL(im.src);if(k&&barkodGecerli(k))bitti(k);else st.textContent=t("barkod.fotoda_yok")}).catch(function(e){st.textContent=t(e&&e.ag?"barkod.cozucu_yok":"barkod.fotoda_yok")})};   // ag: çözücü inmedi (barkodZxYukle)
    im.src=URL.createObjectURL(fl0);fi.value="";
  };
  openSheet(t("barkod.baslik"),null,body,ret,null,kapan);
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){kamerasiz(t("barkod.kamera_yok"));return}
  document.addEventListener("visibilitychange",gorunum);kamera();
  function kamera(){
  if(ayar){ayar.remove();ayar=null}
  vid.hidden=false;st.textContent=t("barkod.kamera_aciliyor");
  navigator.mediaDevices.getUserMedia({video:{facingMode:"environment",width:{ideal:1280},height:{ideal:720}},audio:false}).then(function(s){
    if($("sheet").hidden||!body.isConnected||document.hidden){s.getTracks().forEach(function(tr){tr.stop()});askida=document.hidden;return}
    s.getTracks().forEach(function(tr){tr.onended=function(){if(BARKOD_AKIS===s)kamerasiz(t("barkod.kamera_yok"))}});   // başka uygulama kamerayı aldı
    BARKOD_AKIS=s;vid.srcObject=s;barkodOdak(s);return vid.play().then(function(){
      st.textContent=t("barkod.kamera_hazir");
      return barkodCozucu().then(function(c){
        coz=Promise.resolve(c);
        (function tara(){
          if(!BARKOD_AKIS)return;
          c(vid).then(function(k){
            if(BARKOD_AKIS!==s)return;   // akış bu arada bırakıldı ya da yenilendi: eski döngü biter
            if(k&&barkodGecerli(k)){yerelTitret();bulundu(k);return}
            BARKOD_DONGU=setTimeout(tara,100);   // çözme kendisi kare başına ~30-200 ms; bekleme işlemciyi biraz dinlendirir
          });
        })();
      });
    });
  }).catch(function(e){
    if(!body.isConnected)return;
    if(document.hidden||askida){askida=true;return}   // arka plana geçerken kesilen açılış: dönünce yeniden denenir
    var K=yerelKopru();
    if(e&&e.name==="NotAllowedError"&&K&&typeof K.ayarlar==="function"){
      kamerasiz(t("tara.izin"));
      ayar=el("button","bayar",t("tara.ayarlar"));ayar.type="button";st.insertAdjacentElement("afterend",ayar);
      ayar.onclick=function(){askida=true;Promise.resolve().then(function(){return K.ayarlar()}).catch(function(){askida=false})};
    }else kamerasiz(t(e&&e.ag?"barkod.cozucu_yok":"barkod.kamera_yok"));
  });
  }
}
if($("barkodb")){
  $("barkodb").hidden=!BARKOD_AYAR.acik;
  // Alt sayfa dil dosyası geldikten sonra kurulur: düğme HTML'de baştan görünür, yavaş açılışta dokunulunca sayfa çevrilmemiş anahtarlarla
  // ("barkod.baslik") açılıyordu (17.12.2026, yük altında kabul testinde görüldü). Basılan dokunuş kaybolmaz, dil gelince açılır.
  var barkodAcBekle=false;   // dil beklenirken ikinci dokunuş ikinci sayfa açmasın
  $("barkodb").onclick=function(){if(barkodAcBekle)return;barkodAcBekle=true;DIL_HAZIR.then(function(){barkodAcBekle=false;barkodAc($("barkodb"))})};
}
