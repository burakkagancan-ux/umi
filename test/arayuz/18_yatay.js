// Arayüz testi, 18. grup: yatay telefonda (kısa ekran) giriş eylemleri (22.12.2026). Ana davranış test/kabul/yatay_giris.js'te (kör kabul:
// gıda türünde beş eylem kaydırmadan görünür); burada onun görmediği köşeler:
// Y1: en küçük yatay ekranda (568x320) Kozmetik seçilince araya giren "Ürün Tipi" satırıyla birlikte beş eylem yine alt menünün üstünde
//     kalır, satır eylemlerle üst üste binmez; Temizlik'te de aynı.
// Y2: yatayda sonuç varken giriş bölümü dikeydeki gibi dört eylemli tek satırdır ("Metin yapıştır" yok): yatay kuralı sonuç ekranını bozmaz.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const {newPage,yerlesince,scan}=require('./ortak.js');
const EYLEM=['label.camera','label.dosya','#barkodb','#karsla','#yapistir'];

module.exports=async({br,B,opt,ok})=>{
  // Görünen eylemlerin dikdörtgenleri, alt menünün üstü, "Ürün Tipi" satırı
  const olc=p=>p.evaluate(E=>{
    const r=e=>{const b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.right),Math.round(b.bottom)]};
    const gor=e=>!!e&&getComputedStyle(e).display!=='none'&&e.getClientRects().length>0;
    const pt=document.getElementById('ptype');
    return JSON.stringify({menu:Math.round(document.querySelector('.tabbar').getBoundingClientRect().top),w:innerWidth,y:Math.round(scrollY),
      e:E.map(s=>{const e=document.querySelector(s);return gor(e)?r(e):null}),ptype:gor(pt)?r(pt):null});
  },EYLEM);
  const ac=async(dil,boy)=>{
    const ctx=await br.newContext({...opt,viewport:boy,locale:dil,reducedMotion:'reduce'}),errs=[],p=await newPage(ctx);
    p.on('pageerror',e=>errs.push(e.message));
    await p.goto(B+'ocr.html');await p.waitForFunction(()=>typeof IDX!=='undefined'&&IDX&&!document.getElementById('m-koz').disabled);
    return {ctx,p,errs};
  };

  // Y1
  for(const dil of ['tr-TR','en-US'])for(const tur of ['koz','tem']){
    const ad='Y1 568x320 '+dil+' '+tur,{ctx,p,errs}=await ac(dil,{width:568,height:320});
    await p.click('#m-'+tur);
    await p.waitForFunction(t=>MODE===t,tur);
    const o=JSON.parse(await yerlesince(()=>olc(p),4000,300));
    ok(o.y===0&&o.e.every(b=>b&&b[0]>=0&&b[2]<=o.w&&b[1]>=0&&b[3]<=o.menu),ad+': beş eylem kaydırmadan alt menünün üstünde değil '+JSON.stringify(o));
    ok(o.e.every(b=>b&&b[3]-b[1]>=44&&b[2]-b[0]>=44),ad+': dokunma alanı 44x44 altında '+JSON.stringify(o.e));
    if(tur==='koz')ok(!!o.ptype&&o.ptype[3]<=Math.min(...o.e.map(b=>b?b[1]:0)),ad+': "Ürün Tipi" satırı yok ya da eylemlerle üst üste '+JSON.stringify(o));
    ok(!errs.length,ad+': sayfa hatası '+errs.join(' | '));await ctx.close();
  }

  // Y2
  for(const boy of [{width:568,height:320},{width:844,height:390}]){
    const ad='Y2 '+boy.width+'x'+boy.height,{ctx,p,errs}=await ac('tr-TR',boy);
    await scan(p,'gida','İçindekiler: Şeker, kakao, E322.');
    await p.waitForFunction(()=>document.body.classList.contains('sonuclu'));
    const o=JSON.parse(await yerlesince(()=>olc(p),4000,300)),g=o.e.slice(0,4);
    ok(g.every(b=>!!b)&&o.e[4]===null,ad+': sonuç varken dört eylem görünür ve "Metin yapıştır" gizli olmalı '+JSON.stringify(o.e));
    ok(g.every(b=>b&&b[1]===g[0][1]&&b[3]-b[1]>=44),ad+': sonuç varken dört eylem tek satırda değil ya da 44 px altında '+JSON.stringify(g));
    ok(!errs.length,ad+': sayfa hatası '+errs.join(' | '));await ctx.close();
  }
};
