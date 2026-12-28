// Kabul testi: veri dosyası inmediğinde uygulama onay benzeri sonuç göstermez. Kod görülmeden, yalnızca istenen davranıştan
// yazıldı (sınayan ajan).
//  V1  Bileşen verisi (data/bilesenler.json) 503: "alerjen bulunamadı" iletisi yok, "Özet" bölümü yok, hata kartı ve
//      "Yeniden dene" düğmesi var; dosya gelince düğme normal sonucu çizer.
//  V1k Aynı, metne E330 eklenmiş (bugün bu girdide "Özet" çiziliyor).
//  V1e Veri normal (yavaş gelse de): hata kartı hiç görünmez, normal sonuç çizilir.
// Yeni metinlerde düz (') ve kıvrık (’) kesme işareti ikisi de kabul edilir.
const {ac,gorunur,yerlesince,bolumAc}=require('./_ortak.js');

const DIL={
  tr:{locale:'tr-TR',alerjenYok:'Seçtiğiniz alerjenler metinde bulunamadı',alerjenVar:'Seçtiğiniz alerjen var',sut:'Süt',sutSatir:/Süt: Süt tozu/,
    ozet:'Özet',kart:/Bileşen listesi yüklenemedi; alerjen ve katkı kontrolü yapılamadı\./,dene:'Yeniden dene',
    alerjenler:'Alerjenler',icerir:/İçerir: Süt/,okunan:'Okunan Metin',ph:/Okunan metin burada görünür/,ulke:'Ülke',
    kozmetik:'Kozmetik',satir:/Tarama \d+/,son:'Son Okutulanlar'},
  en:{locale:'en-US',alerjenYok:'The allergens you selected were not found in the text',alerjenVar:'Contains an allergen you selected',sut:'Milk',sutSatir:/Milk: Milk powder/,
    ozet:'Summary',kart:/The ingredient list couldn['’]t be loaded, so allergens and additives couldn['’]t be checked\./,dene:'Try again',
    alerjenler:'Allergens',icerir:/Contains: Milk/,okunan:'Text Read',ph:/text that was read appears here/i,ulke:'Country',
    kozmetik:'Cosmetics',satir:/Scan \d+/,son:'Recently Scanned'},
};
const METIN='İçindekiler: süt tozu, fındık, yumurta';
const BILESEN='**/data/bilesenler.json*';

async function baglam(br,B,opt,dil,{sutSec,ulke}={}){
  const d=DIL[dil],ctx=await br.newContext({...opt,locale:d.locale});
  if(sutSec||ulke){
    const {p}=await ac(ctx,B+'ocr.html#profil');
    if(sutSec){
      const cb=p.getByRole('checkbox',{name:d.sut,exact:true});
      await bolumAc(p.getByText(d.alerjenler,{exact:true}),cb,800);
      await cb.first().check();
    }
    if(ulke)await p.getByRole('combobox',{name:d.ulke}).first().selectOption({label:'Türkiye'});
    await yerlesince(()=>p.locator('body').innerText());
    await p.close();
  }
  return ctx;
}
// Sayfa: dış istekler kapalı, verilen data rotası sayfa açılmadan önce kurulur. networkidle beklenmez (bekletilen istek olabilir)
async function sayfa(ctx,B,rota,isleyici){
  const p=await ctx.newPage(),errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/*',r=>/^http:\/\/localhost:/.test(r.request().url())?r.continue():r.abort());
  if(rota)await p.route(rota,isleyici);
  await p.goto(B+'ocr.html');
  return {p,errs};
}
async function yaz(p,d,metin){
  const kutu=p.getByPlaceholder(d.ph);
  await bolumAc(p.getByText(d.okunan,{exact:true}),kutu,800);
  await kutu.first().fill(metin);
}
const govde=p=>()=>p.locator('body').innerText();
const gorunenSay=async loc=>{let n=0;for(const e of await loc.all())if(await e.isVisible())n++;return n};
const yokMu=async(p,metin)=>await gorunenSay(p.getByText(metin,typeof metin==='string'?{exact:true}:undefined))===0;
const bir=(p,metin,ms)=>gorunur(p.getByText(metin,typeof metin==='string'?{exact:true}:undefined),ms);
const s503=r=>r.fulfill({status:503,body:''});

// V1: bileşen verisi 503, sonra dosya gelir ve "Yeniden dene"
async function v1(br,B,opt,ok,dil){
  const d=DIL[dil],et='V1 '+dil;
  const ctx=await baglam(br,B,opt,dil,{sutSec:true});
  try{
    let bozuk=true,istek=0;
    const {p,errs}=await sayfa(ctx,B,BILESEN,r=>{istek++;return bozuk?s503(r):r.continue()});
    await p.waitForLoadState('networkidle');
    await yaz(p,d,METIN);
    const kart=await bir(p,d.kart,8000);
    await yerlesince(govde(p));
    ok(istek>0,et+': data/bilesenler.json hiç istenmedi (taklit devreye girmedi)');
    ok(await yokMu(p,d.alerjenYok),et+' (a): veri yokken "'+d.alerjenYok+'" iletisi görünüyor');
    ok(await yokMu(p,d.ozet),et+' (b): veri yokken "'+d.ozet+'" bölümü çizilmiş');
    ok(kart,et+' (c): hata kartının metni görünmüyor');
    const dugme=p.getByRole('button',{name:d.dene,exact:true});
    const var_=await gorunur(dugme,kart?4000:500);
    ok(var_,et+' (c): "'+d.dene+'" düğmesi görünmüyor');
    if(kart&&var_){
      const k=await p.getByText(d.kart).first().boundingBox(),b=await dugme.first().boundingBox();
      ok(!!k&&!!b&&b.y>=k.y-1&&b.y<=k.y+k.height+120,et+' (c): "'+d.dene+'" düğmesi kart metninin yanında/altında değil (metin alt='+(k&&k.y+k.height)+', düğme y='+(b&&b.y)+')');
    }else ok(false,et+' (c): düğmenin kartta olduğu denetlenemedi (kart ya da düğme yok)');
    // (d) dosya artık geliyor
    bozuk=false;
    if(var_)await dugme.first().click();
    ok(var_&&await bir(p,d.alerjenVar,10000),et+' (d): "'+d.dene+'" sonrası "'+d.alerjenVar+'" uyarısı görünmüyor');
    ok(var_&&await bir(p,d.sutSatir,4000),et+' (d): "'+d.dene+'" sonrası süt satırı görünmüyor');
    ok(var_&&await bir(p,d.ozet,4000),et+' (d): "'+d.dene+'" sonrası "'+d.ozet+'" bölümü çizilmedi');
    if(var_)await yerlesince(govde(p));
    ok(var_&&await yokMu(p,d.kart),et+' (d): "'+d.dene+'" sonrası hata kartı hâlâ görünüyor ya da düğme yoktu');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

// V1k: aynı durum, metinde bileşen listesi olmadan da tanınan bir E kodu var (uygulama sonuç çizebiliyor)
async function v1k(br,B,opt,ok,dil){
  const d=DIL[dil],et='V1k '+dil+' (E kodlu)';
  const ctx=await baglam(br,B,opt,dil,{sutSec:true});
  try{
    const {p,errs}=await sayfa(ctx,B,BILESEN,s503);
    await p.waitForLoadState('networkidle');
    await yaz(p,d,METIN+', E330');
    const kart=await bir(p,d.kart,8000);
    await yerlesince(govde(p));
    ok(await yokMu(p,d.alerjenYok),et+' (a): veri yokken "'+d.alerjenYok+'" iletisi görünüyor');
    ok(await yokMu(p,d.ozet),et+' (b): veri yokken "'+d.ozet+'" bölümü çizilmiş');
    ok(kart,et+' (c): hata kartının metni görünmüyor');
    ok(await gorunur(p.getByRole('button',{name:d.dene,exact:true}),kart?4000:500),et+' (c): "'+d.dene+'" düğmesi görünmüyor');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

// V1e: veri normal (1,5 sn yavaş): yükleme boyunca ve sonuçta hata kartı hiç görünmez
async function v1e(br,B,opt,ok,dil){
  const d=DIL[dil],et='V1e '+dil;
  const ctx=await baglam(br,B,opt,dil,{sutSec:true});
  try{
    let goruldu=false,bitti=false,sayfaRef=null;
    const {p,errs}=await sayfa(ctx,B,BILESEN,async r=>{await new Promise(z=>setTimeout(z,1500));await r.continue().catch(()=>{})});
    sayfaRef=p;
    const izle=(async()=>{while(!bitti){try{if(!await yokMu(sayfaRef,d.kart))goruldu=true}catch(e){}await new Promise(z=>setTimeout(z,100))}})();
    await yaz(p,d,METIN);
    ok(await bir(p,d.alerjenVar,15000),et+': normal veriyle "'+d.alerjenVar+'" uyarısı görünmüyor');
    ok(await bir(p,d.sutSatir,4000),et+': süt satırı görünmüyor');
    ok(await bir(p,d.ozet,4000),et+': "'+d.ozet+'" bölümü görünmüyor');
    await p.waitForLoadState('networkidle');
    await yerlesince(govde(p));
    bitti=true;await izle;
    ok(!goruldu&&await yokMu(p,d.kart),et+': veri normal gelirken hata kartı göründü');
    ok(await gorunenSay(p.getByRole('button',{name:d.dene,exact:true}))===0,et+': veri normalken "'+d.dene+'" düğmesi görünüyor');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

module.exports=async({br,B,opt,ok})=>{
  // Bir senaryo yarıda kalırsa ötekiler yine koşsun
  const kos=(ad,f)=>f().catch(e=>ok(false,ad+' durdu: '+e.message.split('\n')[0]));
  for(const dil of ['tr','en']){
    await Promise.all([
      kos('V1 '+dil,()=>v1(br,B,opt,ok,dil)),
      kos('V1k '+dil,()=>v1k(br,B,opt,ok,dil)),
      kos('V1e '+dil,()=>v1e(br,B,opt,ok,dil)),
    ]);
  }
};
