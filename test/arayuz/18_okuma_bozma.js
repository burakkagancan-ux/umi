// Arayüz testi, 18. grup: uygulamadaki fotoğraf okuma akışının bozma turu (21.12.2026) gerileme testleri. Yerel köprü (durum, tara, sec,
// metinOku, isit) ve Worker taklit edilir; yanıtlar en az 30 ms gecikir, sırayla verilir, son yanıt yinelenir.
// S1: orta güvenle okunan içeriğe besin tablosu fotoğrafı eklenince (tablo net okunsa da hiç okunamasa da) içerik veritabanına gitmez, notu kalır.
// S2: orta güvenle okunan metin, fotoğraf ekrandan kalktıktan sonra (tür değişip geri dönünce, ürün kaydedilince) da katkıya gitmez;
//   net okunan metin aynı yoldan gider (kontrol).
// S3: tara()/sec() hiç yanıt vermezse fotoğraf düğmeleri kilitli kalmaz: süre geçince dokunuş dosya girdisini açar; geç gelen yanıt o arada
//   seçilen fotoğrafı ezmez. Süre dolmadan ikinci dokunuş ikinci pencere açmaz (kontrol).
// S4: tarayıcıdan gelen fotoğrafın önizlemesi açılamazsa (404) bozuk görsel ve çerçeve ekranda kalmaz, telefondaki okuma sürer; Google'a
//   düşülürse 5 sn beklenmeden "açılamadı" yazılır ("bağlantı kurulamadı" ve işe yaramayan "Yeniden dene" yok), sonraki fotoğraf okunur.
// S5: OCR_URL boşken (Tesseract yedeği) önizlemesi açılamayan fotoğraf okuyucuyu kilitlemez; Tesseract yerel kaynağı da okur.
// S6: sonuç kaydırması: orta güvenli kozmetik okumasında liste geç yüklenirse de sonuç görünür alana gelir; çerçeve sürüklenirken gelen
//   sonuç sayfayı parmağın altından kaydırmaz; geç yüklenen önizleme, kendisi kaydıran kullanıcıyı geri çekmez.
// S7: modelin kendini sınaması (isit saglam:false) okumadan sonra gelirse ekrandaki cihaz metnine not düşülür ve metin katkıya gitmez; okuma
//   sürerken gelirse o okuma Google'a gider. Sınama sağlamsa hiçbiri olmaz (kontrol).
// S8: "Yeniden dene"ye basınca odak kaybolmaz (durum satırına geçer), hızlı çift tıklama tek istek yapar; okuma şeridi (#okudur) üst
//   tutamacın dairesini örtmez, büyük yazıda metni kesilmez, tıklamayı engellemez.
const {pngBoyut}=require('../kabul/_okuma_ortak.js');
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const FOTO=pngBoyut(1200,1600);
const uyu=ms=>new Promise(r=>setTimeout(r,ms));
// Koşul sağlanana dek yoklar (en çok ms); sağlandıysa true
async function olunca(f,ms=8000){const son=Date.now()+ms;for(;;){try{if(await f())return true}catch(e){}if(Date.now()>son)return false;await uyu(50)}}
const F=(k,yol)=>({ver:{yol:yol||'/ok/'+k+'.jpg',kaynak:k,boyut:[1200,1600],sure:200}});
const M=(text,guven,ek)=>({ver:{text,guven,kutu:[],kutu_surum:1,boyut:[1200,1600]},...ek});
const A='İçindekiler: Buğday unu, şeker, palm yağı, tuz, E322.',C='İçindekiler: Su, şeker, fındık.';
const TABLO='Besin değerleri 100 g\nEnerji 1850 kJ / 442 kcal\nYağ 21 g\nDoymuş yağ 12 g\nKarbonhidrat 56 g\nŞekerler 45 g\nProtein 6,4 g\nTuz 0,35 g';
const KOD='8699999123450';
/* kopru: {islev: [{ver | red: hata kodu, asla, tut, ms}]}; tut: test p.evaluate(()=>__ac.islev()) diyene dek bekler. worker: [{st, j, asla, abort}] */
async function kur(br,B,opt,{kopru={},worker=[],izin=false,vp={width:390,height:844},liste=null,onizleme=null,once=''}={}){
  const ctx=await br.newContext({...opt,viewport:vp,locale:'tr-TR'});
  const log={ocr:0,urun:0,besin:0,errs:[]};
  await ctx.addInitScript(({kopru,izin,once})=>{
    if(once)eval(once);
    if(izin)try{localStorage.setItem('barkod_katki','evet')}catch(e){}
    window.__log=[];window.__ac={};const P={};
    for(const ad of ['durum','tara','sec','metinOku','isit','ayarlar','barkodOku'])P[ad]=async arg=>{
      const n=window.__log.filter(x=>x.ad===ad).length,l=kopru[ad]||[],x=l[Math.min(n,l.length-1)]||{};
      window.__log.push({ad,arg:JSON.parse(JSON.stringify(arg||{}))});
      if(x.asla)return new Promise(()=>{});
      if(x.tut)await new Promise(r=>{window.__ac[ad]=r});
      await new Promise(r=>setTimeout(r,x.ms||30));
      if(x.red)throw Object.assign(new Error(x.red),{code:x.red});
      return x.ver};
    window.Capacitor={isNativePlatform:()=>true,convertFileSrc:y=>location.origin+'/__yerel__'+y,Plugins:{YerelOku:P}};
  },{kopru:Object.assign({durum:[{ver:{tarayici:true,secici:true}}],isit:[{ver:{saglam:true}}],barkodOku:[{ver:{kodlar:[]}}]},kopru),izin,once});
  const p=await ctx.newPage();p.on('pageerror',e=>log.errs.push(e.message));
  await p.route('**/*',async r=>{
    const q=r.request(),u=q.url(),post=q.method()==='POST',json=(st,j)=>r.fulfill({status:st,contentType:'application/json',headers:CORS,body:JSON.stringify(j)}).catch(()=>{});
    if(/\/__yerel__\//.test(u)){if(/\/yok\//.test(u))return r.fulfill({status:404,body:'yok'}).catch(()=>{});if(onizleme)await onizleme;return r.fulfill({status:200,contentType:'image/png',body:FOTO}).catch(()=>{})}
    if(/inapp-ocr-[^/]*\.workers\.dev/.test(u)){
      if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:CORS});
      if(post&&/"image"/.test(q.postData()||'')){const w=worker[Math.min(log.ocr,worker.length-1)]||{};log.ocr++;if(w.asla)return;await uyu(30);if(w.abort)return r.abort().catch(()=>{});return json(w.st||200,w.j||{text:''})}
      if(post&&/\/urun/.test(u))log.urun++;if(post&&/\/besin/.test(u))log.besin++;
      return json(200,post?{ok:true}:{bulundu:false})}
    if(!/^(blob:)?http:\/\/localhost:/.test(u))return r.abort().catch(()=>{});
    if(liste&&/kozmetik\.json/.test(u))await liste;
    return r.continue()});
  await p.goto(B+'ocr.html');
  await olunca(()=>p.evaluate(()=>typeof IDX!=='undefined'&&!!IDX&&!!YEREL.yetenek));
  return {ctx,p,log};
}
const cagri=(p,ad)=>p.evaluate(a=>window.__log.filter(x=>x.ad===a).length,ad);
const durum=p=>p.evaluate(()=>({st:document.getElementById('st').textContent,metin:document.getElementById('metin').value,not:!!document.querySelector('#sonuc .okunot'),mesgul:OKU.mesgul,y:scrollY}));
const cek=p=>p.getByText('Fotoğraf çek',{exact:true}).first().click();
const okundu=(p,re,ms)=>olunca(async()=>{const d=await durum(p);return re.test(d.metin)&&!d.mesgul},ms);
async function barkodAra(p){await p.getByRole('button',{name:'Barkod okut'}).click();await p.getByLabel('Barkod numarası').first().fill(KOD);await p.getByRole('button',{name:'Ara',exact:true}).click();
  await p.getByRole('button',{name:'İçerik listesini fotoğrafla'}).click({timeout:15000})}
const bekleme=(p,ms=700)=>p.waitForTimeout(ms);   // yalnız "bir şey OLMAMALI" denetimlerinden önce

module.exports=async({br,B,opt,ok})=>{
  // S1
  for(const [ad,tabloOku,w] of [['net okunan',M(TABLO,.95),{}],['okunamayan',M('',0),{st:503,j:{error:'x',kod:'tavan'}}]]){
    const {ctx,p,log}=await kur(br,B,opt,{izin:true,kopru:{tara:[F('a'),F('t')],metinOku:[M(A,.6),tabloOku]},worker:[w]});
    await barkodAra(p);
    ok(await okundu(p,/Buğday/)&&(await durum(p)).not,'S1 kurulum: içerik orta güvenle okundu, notu var ('+ad+' tablo)');
    await p.locator('.besin button[aria-label*="otoğraf"]').first().click();
    ok(await olunca(async()=>await cagri(p,'metinOku')===2&&!(await durum(p)).mesgul),'S1 kurulum: tablo fotoğrafı okundu ('+ad+')');
    await p.evaluate(()=>run());await bekleme(p);   // bekleme-bilerek: katkı gitmediği denetleniyor, beklenecek olay yok
    const d=await durum(p);
    ok(log.urun===0&&log.besin===0,'S1: '+ad+' tablo eklenince doğrulanmamış içerik katkıya gitmez',JSON.stringify([log.urun,log.besin]));
    ok(d.not&&/Buğday/.test(d.metin),'S1: '+ad+' tablo eklenince içeriğin "okuma net değil" notu kalır');
    ok(!log.errs.length,'S1: sayfa hatası yok',log.errs.join());await ctx.close();
  }
  // S2
  for(const guven of [.6,.95]){
    const {ctx,p,log}=await kur(br,B,opt,{izin:true,kopru:{tara:[F('a')],metinOku:[M(A,guven)]}});
    await cek(p);await okundu(p,/Buğday/);
    await p.locator('#m-koz').click();await olunca(()=>p.evaluate(()=>MODE==='koz'));
    await p.locator('#m-gida').click();
    await p.locator('.beslestir button').first().click();
    await p.getByLabel('Barkod numarası').first().fill(KOD);await p.getByRole('button',{name:'Ara',exact:true}).click();
    await olunca(()=>p.evaluate(()=>/eşleş/.test(document.getElementById('st').textContent)));
    if(guven<.8){await bekleme(p);ok(log.urun===0,'S2: tür değişip geri dönülen doğrulanmamış metin katkıya gitmez',log.urun)}   // bekleme-bilerek: gitmediği denetleniyor
    else ok(await olunca(()=>log.urun===1),'S2 kontrol: net okunan metin aynı yoldan katkıya gider',log.urun);
    await ctx.close();
  }
  {
    const {ctx,p,log}=await kur(br,B,opt,{izin:true,kopru:{tara:[F('a')],metinOku:[M(A,.6)]}});
    await barkodAra(p);await okundu(p,/Buğday/);
    await p.locator('#sonuc .kayitb').click();await p.locator('.sheet-pn input').first().fill('Deneme');
    await p.locator('.sheet-pn button',{hasText:'Kaydet'}).first().click();
    ok(await olunca(()=>p.evaluate(()=>!document.getElementById('pre').getAttribute('src'))),'S2 kurulum: ürün kaydedildi, fotoğraf kalktı');
    await p.evaluate(()=>run());await bekleme(p);   // bekleme-bilerek: katkı gitmediği denetleniyor
    ok(log.urun===0,'S2: kaydedilen doğrulanmamış metin sonraki çizimde katkıya gitmez',log.urun);
    await ctx.close();
  }
  // S3
  for(const [ad,etiket] of [['tara','Fotoğraf çek'],['sec','Galeriden']]){
    const {ctx,p,log}=await kur(br,B,opt,{kopru:{[ad]:[{tut:1,...F('gec')}],metinOku:[M(C,.95),M(A,.95)]}});
    const bas=()=>p.getByText(etiket,{exact:true}).first().click();
    await p.evaluate(()=>{YEREL_AYAR.askida=1500});
    let secici=0;p.on('filechooser',()=>{secici++});
    await bas();await bas();await bekleme(p,300);   // bekleme-bilerek: ikinci pencerenin AÇILMADIĞI denetleniyor
    ok(await cagri(p,ad)===1&&secici===0,'S3 kontrol: '+ad+' beklerken ikinci dokunuş pencere açmaz');
    let fc=null;
    await olunca(async()=>{const f=p.waitForEvent('filechooser',{timeout:500}).catch(()=>null);await bas();fc=await f;return !!fc},6000);
    ok(!!fc,'S3: '+ad+' hiç yanıt vermezse dokunuş dosya girdisini açar');
    if(fc){await fc.setFiles({name:'e.png',mimeType:'image/png',buffer:FOTO});ok(await okundu(p,/fındık/),'S3: '+ad+' askıdayken dosyadan seçilen fotoğraf okunur');
      await p.evaluate(a=>window.__ac[a](),ad);await bekleme(p);   // bekleme-bilerek: geç yanıtın bir şey DEĞİŞTİRMEDİĞİ denetleniyor
      ok(/fındık/.test((await durum(p)).metin)&&await cagri(p,'metinOku')===1,'S3: '+ad+' geç yanıtı yeni fotoğrafı ezmez')}
    ok(!log.errs.length,'S3: sayfa hatası yok',log.errs.join());await ctx.close();
  }
  // S4
  {
    const {ctx,p,log}=await kur(br,B,opt,{kopru:{tara:[F('a','/yok/a.jpg'),F('b','/yok/b.jpg'),F('c')],metinOku:[M(A,.95),M('',0),M(C,.95)]},worker:[{j:{text:C}}]});
    const gorunen=()=>p.evaluate(()=>['cropwrap','cropbar','okudur'].filter(i=>document.getElementById(i).getClientRects().length));
    await cek(p);ok(await okundu(p,/Buğday/),'S4: önizlemesi açılamayan fotoğraf telefondaki kaynaktan okunur');
    ok(await olunca(async()=>!(await gorunen()).length,2000),'S4: bozuk görsel ve kırpma çerçevesi ekranda kalmaz',JSON.stringify(await gorunen()));
    await cek(p);await olunca(async()=>await cagri(p,'metinOku')===2);const t0=Date.now();
    const bitti=await olunca(async()=>!(await durum(p)).mesgul,9000),ms=Date.now()-t0,d=await durum(p);
    ok(bitti&&ms<3000,'S4: açılamayan önizleme Google yolunda 5 sn bekletmez',ms);
    ok(/açılamadı/.test(d.st)&&!/bağlantı/.test(d.st)&&await p.locator('.steylem button').count()===0,'S4: ileti fotoğrafın açılamadığını söyler, "Yeniden dene" yok',d.st);
    ok(!d.metin,'S4: önceki ürünün metni kalmaz');
    await cek(p);ok(await okundu(p,/fındık/)&&(await gorunen()).includes('cropwrap'),'S4: sonraki fotoğraf görünür ve okunur');
    ok(!log.errs.length,'S4: sayfa hatası yok',log.errs.join());await ctx.close();
  }
  // S5
  {
    const {ctx,p,log}=await kur(br,B,opt,{kopru:{tara:[F('a','/yok/a.jpg'),F('b')]}});
    await p.evaluate(m=>{OCR_URL='';window.Tesseract={createWorker:async()=>({recognize:async c=>{await new Promise(r=>setTimeout(r,50));return {data:{text:c.width>100?m:''}}},terminate:async()=>{}})}},C);
    await cek(p);await olunca(()=>p.evaluate(()=>OKU.n===1));
    ok(await olunca(async()=>{const d=await durum(p);return !d.mesgul&&/açılamadı/.test(d.st)},7000),'S5: Tesseract yolunda açılamayan önizleme okuyucuyu kilitlemez',(await durum(p)).st);
    await cek(p);ok(await okundu(p,/fındık/),'S5: Tesseract yedeği sonraki fotoğrafı okur',(await durum(p)).st);
    ok(!log.errs.length,'S5: sayfa hatası yok',log.errs.join());await ctx.close();
  }
  // S6
  {
    let ac;const liste=new Promise(r=>{ac=r});
    const {ctx,p}=await kur(br,B,opt,{liste,vp:{width:320,height:568},kopru:{tara:[F('a')],metinOku:[M('Ingredients: Aqua, Glycerin, Parfum, Linalool.',.6)]}});
    await p.locator('#m-koz').click();await cek(p);await okundu(p,/Aqua/);
    ok(await p.evaluate(()=>!document.querySelector('#sonuc .ozet')),'S6 kurulum: kozmetik listesi henüz yok, sonuç çizilmedi');
    ac();await olunca(()=>p.evaluate(()=>!!document.querySelector('#sonuc .ozet')));
    ok(await olunca(()=>p.evaluate(()=>sonucGorunur()),2000),'S6: geç yüklenen listeden sonra orta güvenli sonuç görünür alana gelir');
    ok((await durum(p)).not,'S6: not gerçek sonuçta durur');await ctx.close();
  }
  {
    const {ctx,p}=await kur(br,B,opt,{kopru:{tara:[F('a')],metinOku:[M(A,.95,{tut:1}),M(C,.95)]}});
    await cek(p);await olunca(()=>p.evaluate(()=>!!window.__ac.metinOku&&document.getElementById('pre').naturalWidth>0));
    const k=await p.locator('#crop [data-h="n"]').boundingBox(),x=k.x+k.width/2,y=k.y+k.height/2;
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+60,{steps:4});
    const y0=(await durum(p)).y;await p.evaluate(()=>window.__ac.metinOku());await okundu(p,/Buğday/);await bekleme(p,400);   // bekleme-bilerek: sayfanın KAYMADIĞI denetleniyor
    ok((await durum(p)).y===y0,'S6: çerçeve sürüklenirken gelen sonuç sayfayı kaydırmaz',[y0,(await durum(p)).y].join());
    await p.mouse.up();ok(await okundu(p,/fındık/),'S6: çerçeve bırakılınca seçilen alan yeniden okunur');await ctx.close();
  }
  {
    let ac;const onizleme=new Promise(r=>{ac=r});
    const {ctx,p}=await kur(br,B,opt,{onizleme,vp:{width:375,height:667},kopru:{tara:[F('a')],metinOku:[M(A,.95)]}});
    await cek(p);await okundu(p,/Buğday/);await olunca(()=>p.evaluate(()=>sonucGorunur()));
    await p.evaluate(()=>{window.__geri=0;const f=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(o){if(this.id==='sonuch')window.__geri++;return f.call(this,o)}});
    const y1=(await durum(p)).y;await p.mouse.move(180,300);await p.mouse.wheel(0,600);await olunca(async()=>(await durum(p)).y>y1+300);
    ac();await olunca(()=>p.evaluate(()=>document.getElementById('pre').naturalWidth>0));await bekleme(p,300);   // bekleme-bilerek: geri çekilMEdiği denetleniyor
    ok(await p.evaluate(()=>window.__geri)===0,'S6: geç yüklenen önizleme kaydıran kullanıcıyı sonucun başına çekmez');await ctx.close();
  }
  // S7
  for(const saglam of [false,true]){
    const {ctx,p,log}=await kur(br,B,opt,{izin:true,kopru:{isit:[{tut:1,ver:{saglam}}],tara:[F('a')],metinOku:[M(A,.95)]}});
    await cek(p);await okundu(p,/Buğday/);
    await p.evaluate(()=>window.__ac.isit());
    if(saglam)await bekleme(p,300);   // bekleme-bilerek: notun ÇIKMADIĞI denetleniyor
    else await olunca(()=>p.evaluate(()=>YEREL.bozuk));
    ok((await durum(p)).not===!saglam,'S7: sınama '+(saglam?'sağlamsa not çıkmaz (kontrol)':'okumadan sonra bozuk gelirse not düşülür'));
    await p.locator('.beslestir button').first().click();
    await p.getByLabel('Barkod numarası').first().fill(KOD);await p.getByRole('button',{name:'Ara',exact:true}).click();
    if(saglam)ok(await olunca(()=>log.urun===1),'S7 kontrol: sağlam okuma katkıya gider',log.urun);
    else{await olunca(()=>p.evaluate(()=>/eşleş/.test(document.getElementById('st').textContent)));await bekleme(p);ok(log.urun===0,'S7: bozuk modelin metni katkıya gitmez',log.urun)}   // bekleme-bilerek: gitmediği denetleniyor
    ok(!log.errs.length,'S7: sayfa hatası yok',log.errs.join());await ctx.close();
  }
  {
    const {ctx,p,log}=await kur(br,B,opt,{kopru:{isit:[{tut:1,ver:{saglam:false}}],tara:[F('a')],metinOku:[M(A,.95,{tut:1})]},worker:[{j:{text:C}}]});
    await cek(p);await olunca(()=>p.evaluate(()=>!!window.__ac.metinOku));
    await p.evaluate(()=>window.__ac.isit());await olunca(()=>p.evaluate(()=>YEREL.bozuk));await p.evaluate(()=>window.__ac.metinOku());
    ok(await okundu(p,/./)&&/fındık/.test((await durum(p)).metin)&&log.ocr===1,'S7: okuma sürerken bozuk gelirse sonuç Google\'dan alınır',(await durum(p)).metin);
    await ctx.close();
  }
  // S8
  {
    const {ctx,p,log}=await kur(br,B,opt,{vp:{width:320,height:568},kopru:{tara:[F('a')],metinOku:[M('',0)]},worker:[{abort:1},{asla:1}]});
    await cek(p);const b=p.getByRole('button',{name:'Yeniden dene'});await b.waitFor();
    await b.focus();await p.keyboard.press('Enter');
    ok(await olunca(()=>log.ocr===2),'S8: "Yeniden dene" klavyeyle çalışır',log.ocr);
    ok(await p.evaluate(()=>document.activeElement.id)==='st','S8: düğme kalkınca odak durum satırında',await p.evaluate(()=>document.activeElement.tagName));
    const o=()=>p.evaluate(()=>{const s=document.getElementById('okudur'),q=s.getBoundingClientRect(),h=document.querySelector('#crop [data-h="n"]').getBoundingClientRect(),m=document.getElementById('okudurm'),c=document.getElementById('cropwrap').parentElement.getBoundingClientRect();
      return {acik:!s.hidden,bosluk:q.top-(h.top+h.height/2+9),kesik:m.scrollWidth>m.clientWidth+1,tasma:q.left<0||q.right>innerWidth,tik:getComputedStyle(s).pointerEvents,tek:q.width>c.width}});
    let k=await o();ok(k.acik&&k.bosluk>=0&&k.tik==='none','S8: okuma şeridi üst tutamacın dairesini örtmez',JSON.stringify(k));
    await p.addStyleTag({content:'#okudur{font-size:25px!important}'});k=await o();
    ok(!k.kesik&&!k.tasma,'S8: 2 kat yazıda şeridin metni kesilmez ve taşmaz',JSON.stringify(k));
    await ctx.close();
  }
  {
    const {ctx,p,log}=await kur(br,B,opt,{kopru:{tara:[F('a')],metinOku:[M('',0)]},worker:[{abort:1},{asla:1}]});
    await cek(p);const b=p.getByRole('button',{name:'Yeniden dene'});await b.waitFor();await b.dblclick().catch(()=>{});
    await olunca(()=>log.ocr>=2);await bekleme(p,400);   // bekleme-bilerek: ikinci isteğin GİTMEDİĞİ denetleniyor
    ok(log.ocr===2,'S8: "Yeniden dene"ye çift tıklama tek istek yapar',log.ocr);await ctx.close();
  }
};
