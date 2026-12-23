// Kabul testi: metin yapıştırınca sonucun görünür alana gelmesi (sınayan ajan, kod görülmeden, yalnız istenen davranıştan).
// Ölçütler (Etiket Oku; 320x568 ve 390x844; TR ve EN):
//  Y1. Metin kutusuna içerik yapıştırılınca "Özet"/"Summary" bölgesi kaydırmadan görünür alandadır (üst >= 0 ve
//      üst + min(yükseklik, 90) <= alt menünün üstü; okuma_karari.js K3 ile aynı), "Sonuç"/"Result" başlığı görünür alandadır,
//      odak metin kutusunda kalmaz. İki giriş yolu: "Metin yapıştır" düğmesi ve "Okunan Metin" bölümünü açıp kutuya dokunmak;
//      ayrıca sonuç varken kutudaki metnin yenisiyle değiştirilmesi.
//  Y2. Klavyeyle tek tek yazarken odak kutuda kalır, sayfa sonuç bölümüne kaymaz (bugünkü davranış).
// Yapıştırma gerçektir: metin ayrı bir boş sayfada Ctrl/Cmd+C ile panoya alınır, kutuda Ctrl/Cmd+V (tarayıcı "paste" olayını
// ve insertFromPaste girdisini üretir). Pano tarayıcıda ortak olduğundan kopyala+yapıştır sıraya sokulur.
// "Odak kutuda kalmaz" kullanıcı gibi ölçülür: ardından basılan tuşlar kutuya girmez.
const {ac,gorunur,yerlesince,bolumAc}=require('./_ortak.js');

const DIL={
  tr:{loc:'tr-TR',sayfa:'Etiket Oku',dugme:'Metin yapıştır',baslik:'Okunan Metin',ph:/Okunan metin burada görünür/,ozet:'Özet',sonuc:'Sonuç',
    metin:'İçindekiler: Buğday unu, süt tozu, şeker, E322, E102, E211, su.',ikinci:'İçindekiler: Buğday unu, süt tozu, E330, tuz.',
    yazi:'İçindekiler: süt, E102, su.'},
  en:{loc:'en-US',sayfa:'Read Label',dugme:'Paste text',baslik:'Text Read',ph:/text that was read appears here/i,ozet:'Summary',sonuc:'Result',
    metin:'Ingredients: Wheat flour, milk powder, sugar, E322, E102, E211, water.',ikinci:'Ingredients: Wheat flour, milk powder, E330, salt.',
    yazi:'Ingredients: milk, E102, water.'},
};
const EKRAN=[{width:320,height:568},{width:390,height:844}];
const bekle=ms=>new Promise(r=>setTimeout(r,ms));

let sira=Promise.resolve();
// Metni panoya alıp p sayfasında odaktaki öğeye yapıştırır
function yapistir(ctx,p,metin,once){
  const is=sira.then(async()=>{
    const k=await ctx.newPage();
    await k.setContent('<textarea aria-label="kaynak"></textarea>');
    const t=k.getByLabel('kaynak');
    await t.fill(metin);
    await t.press('ControlOrMeta+A');
    await k.keyboard.press('ControlOrMeta+C');
    await k.close();
    await p.bringToFront();
    if(once)await once();
    await p.keyboard.press('ControlOrMeta+V');
  });
  sira=is.catch(()=>{});
  return is;
}
async function kutuOf(loc){
  for(let i=0,n=await loc.count();i<n;i++){const e=loc.nth(i);if(await e.isVisible()){const b=await e.boundingBox();if(b)return b}}
  return null;
}
async function olc(p,d){
  const o=await kutuOf(p.getByRole('region',{name:d.ozet,exact:true}));
  const h=await kutuOf(p.getByRole('heading',{name:d.sonuc,exact:true}));
  const n=await kutuOf(p.getByRole('navigation'));
  return {ozet:o&&{ust:Math.round(o.y),boy:Math.round(o.height)},baslik:h&&{ust:Math.round(h.y),alt:Math.round(h.y+h.height)},menuUst:n&&Math.round(n.y)};
}
const tamam=m=>!!m.ozet&&!!m.baslik&&m.menuUst!==null&&m.ozet.ust>=0&&m.ozet.ust+Math.min(m.ozet.boy,90)<=m.menuUst&&m.baslik.ust>=0&&m.baslik.alt<=m.menuUst;
async function olcYerlesik(p,d){
  const son=Date.now()+6000;while(Date.now()<son&&!tamam(await olc(p,d)))await bekle(150);
  return JSON.parse(await yerlesince(async()=>JSON.stringify(await olc(p,d)),8000,700));
}
async function y1Denetle(p,d,ok,ad,metin,kod){
  const kutu=p.getByPlaceholder(d.ph);
  ok(await yerlesince(()=>kutu.first().inputValue(),3000)===metin,ad+' (kurulum): yapıştırılan metin kutuya girmedi');
  ok(await gorunur(p.getByText(kod),10000),ad+' (kurulum): sonuç gelmedi ('+kod.source+')');
  const m=await olcYerlesik(p,d);
  ok(tamam(m),ad+': Y1 yapıştırınca "'+d.ozet+'"/"'+d.sonuc+'" kaydırmadan görünür alanda değil '+JSON.stringify(m));
  await p.keyboard.type('qqq',{delay:30});
  const v=await yerlesince(()=>kutu.first().inputValue(),3000,300);
  ok(v===metin,ad+': Y1 yapıştırmadan sonra odak metin kutusunda kaldı (basılan tuşlar kutuya girdi: "'+v.slice(-20)+'")');
}
async function dugmeyleAc(p,d,ok,ad){
  const dg=p.getByRole('button',{name:d.dugme,exact:true});
  ok(await gorunur(dg,8000),ad+' (kurulum): "'+d.dugme+'" düğmesi yok');
  await dg.click();
  ok(await gorunur(p.getByPlaceholder(d.ph),5000),ad+' (kurulum): metin kutusu açılmadı');
}
async function bolumleAc(p,d,ok,ad){
  const kutu=p.getByPlaceholder(d.ph);
  ok(await bolumAc(p.getByText(d.baslik,{exact:true}),kutu,1000),ad+' (kurulum): "'+d.baslik+'" açılamadı');
  await kutu.click();
}

async function y1a(ctx,p,d,ok,ad){
  await dugmeyleAc(p,d,ok,ad);
  await yapistir(ctx,p,d.metin);
  await y1Denetle(p,d,ok,ad,d.metin,/E322/);
}
async function y1b(ctx,p,d,ok,ad){
  await bolumleAc(p,d,ok,ad);
  await yapistir(ctx,p,d.metin);
  await y1Denetle(p,d,ok,ad,d.metin,/E322/);
}
// Sonuç varken (elle yazılmış metin) kutudakinin tamamı yenisiyle değiştirilir
async function y1c(ctx,p,d,ok,ad){
  await dugmeyleAc(p,d,ok,ad);
  const kutu=p.getByPlaceholder(d.ph);
  await p.keyboard.type(d.yazi,{delay:20});
  ok(await gorunur(p.getByText(/E102/),10000),ad+' (kurulum): yazılan metnin sonucu gelmedi');
  await yerlesince(()=>p.locator('body').innerText(),5000,500);
  await yapistir(ctx,p,d.ikinci,async()=>{await kutu.first().click();await p.keyboard.press('ControlOrMeta+A')});
  await y1Denetle(p,d,ok,ad,d.ikinci,/E330/);
}
async function y2(ctx,p,d,ok,ad,yol){
  if(yol==='dugme')await dugmeyleAc(p,d,ok,ad);else await bolumleAc(p,d,ok,ad);
  const kutu=p.getByPlaceholder(d.ph);
  // İki ölçü: kutu ekranda kalır; sayfa aşağı (sonuca doğru) kaymaz. Sonuç gelince kutunun üstündeki düzen kısalabildiği
  // için kutunun yeri tek başına kaydırma sayılmaz; kaydırma sayfa başlığının (h1) yukarı gitmesiyle ölçülür.
  const h1=p.getByRole('heading',{level:1,name:d.sayfa});
  const alanda=async()=>{const b=await kutuOf(kutu),n=await kutuOf(p.getByRole('navigation')),h=await h1.first().boundingBox();
    return {tamam:!!b&&!!n&&b.y>=0&&b.y<n.y-40,h:h&&h.y,not:JSON.stringify({baslik:h&&Math.round(h.y),kutu:b&&Math.round(b.y),menu:n&&Math.round(n.y)})}};
  await yerlesince(async()=>JSON.stringify(await kutuOf(kutu)),5000,400);
  const once=await alanda();
  const sabit=x=>x.tamam&&x.h!==null&&once.h!==null&&x.h>=once.h-4;
  const yari=Math.floor(d.yazi.length-6);
  await p.keyboard.type(d.yazi.slice(0,yari),{delay:60});
  await bekle(2000); // bekleme-bilerek: yazarken duraklayan kullanıcı; bu arada analiz çizilir, sayfa kaymamalı
  const ara=await alanda();
  ok(sabit(ara),ad+': Y2 yazarken duraklayınca sayfa kaydı ya da kutu ekrandan çıktı (önce '+once.not+', şimdi '+ara.not+')');
  await p.keyboard.type(d.yazi.slice(yari),{delay:60});
  await bekle(2000); // bekleme-bilerek: yazma bitince gecikmeli bir kaydırma ya da odak alma olursa görülsün
  const v=await kutu.first().inputValue();
  ok(v===d.yazi,ad+': Y2 yazılan metin kutuda eksik (odak kayboldu): "'+v+'"');
  await p.keyboard.type('qqq',{delay:30});
  ok((await yerlesince(()=>kutu.first().inputValue(),3000,300))===d.yazi+'qqq',ad+': Y2 yazma bittikten sonra odak kutuda kalmadı');
  ok(await gorunur(p.getByText(/E102/),10000),ad+' (kurulum): yazılan metnin sonucu gelmedi');
  const son=await alanda();
  ok(sabit(son),ad+': Y2 sayfa sonuç bölümüne kaydı ya da kutu ekrandan çıktı (önce '+once.not+', şimdi '+son.not+')');
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  const durum=(ad,d,ekran,fn)=>isler.push(async()=>{
    const ctx=await br.newContext({...opt,locale:d.loc,viewport:ekran});
    try{
      const {p,errs}=await ac(ctx,B+'ocr.html');
      await fn(ctx,p);
      ok(errs.length===0,ad+': sayfa hatası: '+errs.join(' | '));
    }catch(e){ok(false,ad+': durum çöktü: '+e.message.split('\n')[0])}
    finally{await ctx.close()}
  });
  for(const [dil,d] of Object.entries(DIL))for(const e of EKRAN){
    const et=dil.toUpperCase()+' '+e.width+'x'+e.height;
    durum(et+' Y1a düğme',d,e,(c,p)=>y1a(c,p,d,ok,et+' Y1a düğme'));
    durum(et+' Y1b bölüm',d,e,(c,p)=>y1b(c,p,d,ok,et+' Y1b bölüm'));
    durum(et+' Y1c değiştirme',d,e,(c,p)=>y1c(c,p,d,ok,et+' Y1c değiştirme'));
    for(const yol of ['dugme','bolum'])durum(et+' Y2 '+yol,d,e,(c,p)=>y2(c,p,d,ok,et+' Y2 '+yol,yol));
  }
  let i=0;
  await Promise.all(Array.from({length:4},async()=>{while(i<isler.length)await isler[i++]()}));
};
