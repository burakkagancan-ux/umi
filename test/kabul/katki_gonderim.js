// Kabul testi: topluluk katkısı gönderimi (sınayan ajan, kod görülmeden, yalnız istenen davranıştan).
// Ölçütler (Etiket Oku, 390x844, TR ve EN):
//  G1. Katkı isteği (Worker'a POST /urun) yanıt beklerken teşekkür kartı GÖRÜNMEZ, "Gönderiliyor…"/"Sending…" görünür;
//      2xx gelince teşekkür kartı görünür.
//  G2. Worker 429 dönerse, ayrıca istek ağda kesilirse: teşekkür kartı görünmez; "Katkınız gönderilemedi. …" iletisi ve
//      "Yeniden dene"/"Try again" düğmesi görünür; düğmeye basınca istek yeniden gider (toplam 2); bu kez 2xx ise teşekkür
//      kartı görünür, hata iletisi kaybolur.
//  G3. Başarılı gönderimde bugünkü teşekkür kartı aynen görünür (bugünkü davranış).
// Yorum: başarı ya da hata gelince "Gönderiliyor…" kalkar; G2 "Sormadan kaydet" tercihiyle de geçerlidir (TR'de sınanır).
// Akış tesekkur_karti.js'teki gibi: "Barkod okut" > numara > "Ara" (bulunamaz) > kartın fotoğraf yükleme düğmesi > soru > "Kaydet".
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const DIL={
  tr:{loc:'tr-TR',barkod:'Barkod okut',elle:'Barkod numarası',ara:'Ara',yukle:'Galeriden ya da dosyadan fotoğraf yükle',
    soru:'Bu ürünün içeriğini başka kullanıcılar için kaydedelim mi?',kaydet:'Kaydet',baslik:'Teşekkürler!',tesekkur:/Teşekkürler/,
    metin:'İçerik barkodla kaydedildi. Bu ürünü okutan bir sonraki kişi fotoğraf çekmeden sonucu görecek.',
    ilk:'Bu ay eklediğiniz ilk ürün',kapat:'Kapat',gonderiliyor:/Gönderiliyor…/,
    hata:'Katkınız gönderilemedi. Bağlantınızı kontrol edip yeniden deneyin.',tekrar:'Yeniden dene'},
  en:{loc:'en-US',barkod:'Scan barcode',elle:'Barcode number',ara:'Search',yukle:'Upload a photo from gallery or file',
    soru:'Save this product\'s ingredients for other users?',kaydet:'Save',baslik:'Thank you!',tesekkur:/Thank you/,
    metin:'The ingredients were saved with the barcode. The next person who scans this product will see the result without taking a photo.',
    ilk:'Your first product added this month',kapat:'Close',gonderiliyor:/Sending…/,
    hata:/Your contribution couldn[’']t be sent\. Check your connection and try again\./,tekrar:'Try again'},
};
const ICERIK='İçindekiler: buğday unu, şeker, su.';
const ean=b=>{let s=0;[...b].forEach((c,i)=>s+=+c*(i%2?3:1));return b+((10-s%10)%10)};
const KOD=ean('869100000123');
const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
const png=()=>Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
async function yokla(f,ms){const son=Date.now()+(ms||8000);for(;;){if(await f())return true;if(Date.now()>son)return false;await bekle(150)}}
function kapiYap(){let ac_;const p=new Promise(r=>{ac_=r});return {p,ac:ac_}}

// Sayfayı açar; Worker taklidi: OCR → metin, POST /urun → yanitlar[n] ({durum}|'abort'|{kapi}|{} = 200)
async function kur(ctx,B,adres,yanitlar){
  const r=await ac(ctx,B+adres);
  r.istek=0;
  await r.p.route(/inapp-ocr-[^/]*\.workers\.dev/,async q=>{
    const rq=q.request();
    if(rq.method()==='OPTIONS')return q.fulfill({status:204,headers:H}).catch(()=>{});
    let g=null;if(rq.method()==='POST'){try{g=JSON.parse(rq.postData()||'')}catch(e){}}
    const u=rq.url().split('?')[0];
    const yanit=(st,o)=>q.fulfill({status:st,contentType:'application/json',headers:H,body:JSON.stringify(o)}).catch(()=>{});
    if(g&&typeof g.image==='string')return yanit(200,{text:ICERIK});
    if(rq.method()==='POST'&&/\/urun(\/|$)/.test(u)){
      const y=yanitlar[Math.min(r.istek,yanitlar.length-1)];r.istek++;
      if(y==='abort')return q.abort().catch(()=>{});
      if(y.kapi)await y.kapi;
      return y.durum?yanit(y.durum,{hata:'x'}):yanit(200,{ok:true});
    }
    return q.abort().catch(()=>{});
  });
  return r;
}
// Bulunamayan barkod → kartın yükleme düğmesi → (soru varsa) "Kaydet"
async function gonder(r,d,ok,ad,sormadan){
  const p=r.p;
  await p.getByRole('button',{name:d.barkod}).click();
  const kutu=p.getByLabel(d.elle);
  ok(await gorunur(kutu,15000),ad+' (kurulum): barkod kutusu görünmüyor');
  await kutu.first().fill(KOD);
  await p.getByRole('button',{name:d.ara,exact:true}).click();
  const yukle=p.getByText(d.yukle);
  ok(await gorunur(yukle,30000),ad+' (kurulum): "'+d.yukle+'" görünmüyor');
  const fc=p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});
  await yukle.first().click();
  await (await fc).setFiles({name:'etiket.png',mimeType:'image/png',buffer:png()});
  if(!sormadan){
    ok(await gorunur(p.getByText(d.soru),15000),ad+' (kurulum): kaydetme sorusu çıkmadı');
    await p.getByRole('button',{name:d.kaydet,exact:true}).last().click();
  }
}
const kart=(p,d)=>p.getByRole('status').filter({hasText:d.baslik});
const tesekkurGorunen=async(p,d)=>{const l=p.getByText(d.tesekkur);for(let i=0,n=await l.count();i<n;i++)if(await l.nth(i).isVisible())return true;return false};
const gorunen=async loc=>{for(let i=0,n=await loc.count();i<n;i++)if(await loc.nth(i).isVisible())return true;return false};
// Süre boyunca yoklar: teşekkür hiçbir an görünmemeli
async function tesekkurHic(p,d,ms){const son=Date.now()+ms;while(Date.now()<son){if(await tesekkurGorunen(p,d))return false;await bekle(100)}return true}

async function kartTam(r,d,ok,ad){
  const p=r.p,k=kart(p,d);
  const var_=await gorunur(k,10000);
  ok(var_,ad+': teşekkür kartı (role=status, "'+d.baslik+'") görünmedi');
  if(!var_)return;
  ok(await gorunur(k.getByRole('heading',{name:d.baslik}),5000),ad+': kartta "'+d.baslik+'" başlığı yok');
  const m=(await yerlesince(()=>k.first().innerText(),6000)).replace(/\s+/g,' ');
  ok(m.includes(d.metin),ad+': kart metni bugünkü gibi değil: "'+m+'"');
  ok(m.includes(d.ilk),ad+': kartta "'+d.ilk+'" etiketi yok: "'+m+'"');
  ok(await gorunur(k.getByRole('button',{name:d.kapat,exact:true}),5000),ad+': kartta "'+d.kapat+'" düğmesi yok');
}

async function g1(r,d,ok,ad,kapi){
  const p=r.p;
  await gonder(r,d,ok,ad);
  ok(await yokla(()=>r.istek===1,10000),ad+' (kurulum): katkı isteği Worker\'a gitmedi');
  ok(await gorunur(p.getByText(d.gonderiliyor),5000),ad+': G1 istek yanıt beklerken "'+d.gonderiliyor.source+'" görünmüyor');
  ok(await tesekkurHic(p,d,1500),ad+': G1 istek yanıtlanmadan teşekkür iletisi/kartı görünüyor');
  kapi.ac();
  ok(await gorunur(kart(p,d),10000),ad+': G1 2xx sonrasında teşekkür kartı görünmedi');
  ok(await yokla(async()=>!await gorunen(p.getByText(d.gonderiliyor)),5000),ad+': G1 2xx sonrasında "'+d.gonderiliyor.source+'" duruyor');
  ok(!await gorunen(p.getByText(d.hata)),ad+': G1 başarılı gönderimde hata iletisi görünüyor');
}
async function g2(r,d,ok,ad,sormadan){
  const p=r.p;
  await gonder(r,d,ok,ad,sormadan);
  ok(await yokla(()=>r.istek===1,10000),ad+' (kurulum): katkı isteği Worker\'a gitmedi');
  const ileti=p.getByText(d.hata);
  const var_=await gorunur(ileti,10000);
  ok(var_,ad+': G2 gönderim başarısız olunca "'+(d.hata.source||d.hata)+'" iletisi görünmüyor');
  ok(await tesekkurHic(p,d,1500),ad+': G2 gönderim başarısız olduğu hâlde teşekkür iletisi/kartı görünüyor');
  ok(!await gorunen(p.getByText(d.gonderiliyor)),ad+': G2 hata sonrasında "'+d.gonderiliyor.source+'" duruyor');
  const dg=p.getByRole('button',{name:d.tekrar,exact:true});
  const dv=await gorunur(dg,var_?5000:1000);
  ok(dv,ad+': G2 "'+d.tekrar+'" düğmesi görünmüyor');
  ok(r.istek===1,ad+': G2 düğmeye basılmadan '+r.istek+' istek gitti (1 bekleniyordu)');
  if(dv)await dg.first().click();
  ok(dv&&await yokla(()=>r.istek===2,8000),ad+': G2 "'+d.tekrar+'" sonrasında istek yeniden gitmedi (toplam '+r.istek+')');
  ok(dv&&await gorunur(kart(p,d),10000),ad+': G2 yeniden denemede 2xx gelince teşekkür kartı görünmedi');
  ok(dv&&await yokla(async()=>!await gorunen(ileti),5000),ad+': G2 başarıdan sonra hata iletisi duruyor ya da hiç denenemedi');
  if(dv){
    await bekle(800); // bekleme-bilerek: fazladan gidecek bir istek sayılsın
    ok(r.istek===2,ad+': G2 toplam '+r.istek+' istek gitti (2 bekleniyordu)');
  }
}
async function g3(r,d,ok,ad){
  await gonder(r,d,ok,ad);
  await kartTam(r,d,ok,ad+': G3');
  ok(await yokla(()=>r.istek===1,8000),ad+': G3 katkı isteği sayısı '+r.istek+' (1 bekleniyordu)');
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  const durum=(ad,d,yanitlar,fn,hazirla)=>isler.push(async()=>{
    const ctx=await br.newContext({...opt,locale:d.loc,viewport:{width:390,height:844}});
    try{
      if(hazirla)await hazirla(ctx);
      const r=await kur(ctx,B,'ocr.html',yanitlar);
      await fn(r);
      ok(r.errs.filter(e=>!/status of 429/.test(e)).length===0,ad+': sayfa hatası: '+r.errs.join(' | '));
    }catch(e){ok(false,ad+': durum çöktü: '+e.message.split('\n')[0])}
    finally{await ctx.close()}
  });
  const sormadanSec=async ctx=>{
    const {p}=await ac(ctx,B+'ocr.html#profil');
    await p.getByLabel('Barkodlu Ürün Katkısı',{exact:true}).selectOption({label:'Sormadan kaydet'});
    await p.waitForTimeout(800);
    await p.close();
  };
  for(const [dil,d] of Object.entries(DIL)){
    const A=dil.toUpperCase();
    const kapi=kapiYap();
    durum(A+' G1',d,[{kapi:kapi.p}],r=>g1(r,d,ok,A+' G1',kapi).finally(kapi.ac));
    durum(A+' G2 429',d,[{durum:429},{}],r=>g2(r,d,ok,A+' G2 429'));
    durum(A+' G2 kesik',d,['abort',{}],r=>g2(r,d,ok,A+' G2 kesik'));
    durum(A+' G3',d,[{}],r=>g3(r,d,ok,A));
  }
  durum('TR G2 sormadan 429',DIL.tr,[{durum:429},{}],r=>g2(r,DIL.tr,ok,'TR G2 sormadan 429',true),sormadanSec);
  let i=0;
  await Promise.all(Array.from({length:3},async()=>{while(i<isler.length)await isler[i++]()}));
};
