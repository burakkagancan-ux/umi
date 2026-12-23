// Arayüz testi, 18. grup: özet kartındaki riskli madde çipleri (UX-04, 23.12.2026). Ana davranış test/kabul/riskli_ustte.js'te (kör kabul);
// burada onun görmediği köşeler:
// R1: çip, kartın kendi başlığını ve düzey sözcüğünü yazar; sıra kartların sırasıdır (üç türde).
// R2: çipten açılan gıda ayrıntısı kapanınca odak o kartın bilgi düğmesine döner; kozmetikte ikinci dokunuş açık ayrıntıyı kapatmaz.
// R3: yazı iki katına çıkınca (320x568, 568x320) özet kartının hiçbir yazısı kutusundan taşmaz, çipler ekranda kalır.
// R4: kozmetik özet kutusunda aynı madde bir kez yazılır, taşıdığı bütün nitelikler o satırın adındadır.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const {newPage,yerlesince,sample,ACILIS}=require('./ortak.js');

module.exports=async({br,B,opt,ok})=>{
  const ac=async(boy)=>{
    const ctx=await br.newContext({...opt,viewport:boy,locale:'tr-TR',reducedMotion:'reduce'}),errs=[],p=await newPage(ctx);
    p.on('pageerror',e=>errs.push(e.message));
    await p.goto(B+'ocr.html?ornek=1');await p.waitForFunction(ACILIS);
    return {ctx,p,errs};
  };
  const oku=(p,f,a)=>yerlesince(()=>p.evaluate(f,a).then(JSON.stringify),4000,300).then(JSON.parse);

  // R1, R2, R4
  {
    const {ctx,p,errs}=await ac({width:390,height:844});
    for(const tur of ['gida','koz','tem']){
      await sample(p,tur);
      const o=await oku(p,()=>{
        const y=e=>e.textContent.trim(),cip=[...document.querySelectorAll('#sonuc .oz-cip:not(.oz-fazla)')];
        // Riskli kart: düzeyi kırmızı/turuncu ya da sarı olan madde kartı (kişisel uyarı ve besin kartı değil)
        const kart=[...document.querySelectorAll('#sonuc>.res')].filter(k=>k.querySelector('button.info')&&!k.matches('.prof,.besin,.bkaynak'));
        return {cip:cip.map(c=>[y(c.querySelector('.oz-ad')),y(c.querySelector('.oz-dz'))]),kart:kart.map(k=>[y(k.querySelector('.t')),k.textContent])};
      });
      ok(o.cip.length>0&&o.cip.length<=3,'R1 '+tur+': çip sayısı '+o.cip.length);
      let son=-1;
      for(const [ad,dz] of o.cip){
        const i=o.kart.findIndex(k=>k[0]===ad);
        ok(i>son,'R1 '+tur+': "'+ad+'" kartı yok ya da sıra kartlarınki değil');son=i;
        ok(i<0||tur==='gida'||o.kart[i][1].includes(dz),'R1 '+tur+': kartta "'+dz+'" yazmıyor: '+ad);
      }
      const c=p.locator('#sonuc .oz-cip').first(),ad=o.cip.length?o.cip[0][0]:'';
      if(tur==='gida'){
        await c.click();await p.waitForFunction(()=>!document.getElementById('sheet').hidden);
        await p.keyboard.press('Escape');await p.waitForFunction(()=>document.getElementById('sheet').hidden);
        const od=await oku(p,()=>{const a=document.activeElement,k=a&&a.closest('.res');return [a?a.className:'',k?k.querySelector('.t').textContent.trim():'']});
        ok(/\binfo\b/.test(od[0])&&od[1]===ad,'R2 gida: odak karta dönmedi '+JSON.stringify(od));
      }
      if(tur==='koz'){
        const acik=()=>oku(p,a=>[...document.querySelectorAll('#sonuc>.res')].filter(k=>k.querySelector('.t')&&k.querySelector('.t').textContent.trim()===a).map(k=>k.querySelector('button.info').getAttribute('aria-expanded')),ad);
        await c.click();const bir=await acik();await c.click();const iki=await acik();
        ok(bir.join()==='true','R2 koz: çip ayrıntıyı açmadı '+bir);ok(iki.join()==='true','R2 koz: ikinci dokunuş ayrıntıyı kapattı '+iki);
        const sat=await oku(p,()=>[...document.querySelector('#sonuc .sumbox').children].map(e=>e.innerText).filter(x=>x.includes('BUTYLPHENYL METHYLPROPIONAL')));
        ok(sat.length===1,'R4: madde '+sat.length+' satırda');
        for(const n of ["AB'de yasak",'Başka ülkede yasak','Endokrin bozucu şüphesi'])ok(sat.length===1&&sat[0].includes(n),'R4: "'+n+'" maddenin satırında yok: '+sat);
      }
    }
    ok(!errs.length,'R1: sayfa hatası '+errs.join(' | '));await ctx.close();
  }

  // R3
  for(const boy of [{width:320,height:568},{width:568,height:320}]){
    const {ctx,p,errs}=await ac(boy);
    for(const tur of ['gida','koz','tem']){
      await sample(p,tur);
      await p.evaluate(()=>[...document.querySelectorAll('#sonuc .ozet,#sonuc .ozet *')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]).forEach(([e,f])=>{e.style.fontSize=f*2+'px'}));
      const o=await oku(p,()=>{
        const oz=document.querySelector('#sonuc .ozet'),q=[...oz.querySelectorAll('*')].filter(e=>e.clientWidth>0);
        return {n:oz.querySelectorAll('.oz-cip').length,tasan:q.filter(e=>e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth).map(e=>e.className),sayfa:document.documentElement.scrollWidth-innerWidth};
      });
      ok(o.n>0&&!o.tasan.length&&o.sayfa<=0,'R3 '+boy.width+'x'+boy.height+' '+tur+': iki kat yazıda taşma '+JSON.stringify(o));
    }
    ok(!errs.length,'R3: sayfa hatası '+errs.join(' | '));await ctx.close();
  }
};
