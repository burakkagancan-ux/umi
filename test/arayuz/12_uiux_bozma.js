// Arayüz testi, 12. grup: UI/UX düzeltmeleri bozma turu (17.12.2026) gerileme testleri.
// B1: veri geç gelirken "Örnek metin dene" yine sonuca kaydırır; bayrak takılı kalıp sonraki elle yazmada sayfayı kaydırmaz.
// B2: ansiklopedi grup başlığındaki uyarı/dikkat sayısı kategori adını ezmez (390 ve 412 px, tr ve en).
// B3: kozmetikte hiçbir bileşen tanınmayınca "Okunan metni düzelt" çıkar; basınca Okunan Metin açılır, odak metin kutusunda.
// B4: ansiklopedide ilk madde açılışında yeni rozet kartı genel değerlendirme kartını ilk ekranın dışına itmez (320x568).
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const {newPage,watch,ACILIS,yerlesince}=require('./ortak.js');
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
module.exports=async({br,B,opt,ok})=>{
  // B1
  for(const [tur,desen] of [['koz','**/data/kozmetik*.json'],['tem','**/data/temizlik.json']]){
    const ctx=await br.newContext({...opt,viewport:{width:320,height:568}}),errs=[],p=await newPage(ctx);watch(p,errs);
    await p.route(desen,async r=>{await bekle(1500);r.continue()});
    await p.goto(B+'ocr.html');await p.waitForFunction(ACILIS);
    await p.click('#m-'+tur);await p.click('#ornek');
    await p.waitForSelector('#sonuc .resbar',{timeout:10000}).catch(()=>{});
    const ust=await yerlesince(()=>p.evaluate(()=>Math.round(document.getElementById('sonuch').getBoundingClientRect().top)));
    ok(ust>=-2&&ust<=20,'B1 '+tur+': veri geç gelince de "Sonuç" başlığı ekranın üstünde: '+ust);
    await p.evaluate(()=>window.scrollTo(0,0));
    await p.evaluate(()=>{const m=document.getElementById('metin');m.value+=' ';m.dispatchEvent(new Event('input',{bubbles:true}))});
    await p.waitForTimeout(1200);   // bekleme-bilerek: 600 ms'lik yeniden analiz zamanlayıcısının geçmesi; ardından kaymamış olmalı
    const y=await p.evaluate(()=>window.scrollY);
    ok(y===0,'B1 '+tur+': elle düzeltmede sayfa kendiliğinden kaymaz (bayrak takılı kalmaz): scrollY '+y);
    ok(!errs.length,'B1 '+tur+': konsol hatası yok: '+errs.join(' | '));
    await ctx.close();
  }
  // B2
  for(const [loc,w] of [['en-US',390],['en-US',412],['tr-TR',390]]){
    const ctx=await br.newContext({...opt,locale:loc,viewport:{width:w,height:844}}),p=await newPage(ctx);
    await p.goto(B+'ansiklopedi.html');
    await p.waitForSelector('details.gdrop>summary .gsay',{timeout:10000}).catch(()=>{});
    const d=await p.evaluate(()=>[...document.querySelectorAll('details.gdrop>summary')].map(s=>{const a=s.firstElementChild,g=s.querySelector('.gdag');
      const ra=a.getBoundingClientRect(),rg=g?g.getBoundingClientRect():null;
      return {ad:a.textContent,tasar:a.scrollWidth>a.clientWidth+1,kesisir:!!rg&&ra.right>rg.left+0.5&&ra.left<rg.right&&ra.bottom>rg.top&&ra.top<rg.bottom}}));
    ok(d.length>0,'B2 '+loc+' '+w+': grup başlıkları çizildi');
    const kot=d.filter(x=>x.tasar||x.kesisir);
    ok(!kot.length,'B2 '+loc+' '+w+': kategori adı sayıların ya da şeridin altında kalmaz: '+JSON.stringify(kot.slice(0,3)));
    await ctx.close();
  }
  // B3
  {const ctx=await br.newContext(opt),errs=[],p=await newPage(ctx);watch(p,errs);
    await p.goto(B+'ocr.html');await p.waitForFunction(ACILIS);
    await p.click('#m-koz');await p.evaluate(()=>{const m=document.getElementById('metin');m.value='Ingredients: Xqzvium, Wrtpol, Kklmate.';m.dispatchEvent(new Event('input',{bubbles:true}))});   // metin kutusu kapalı Okunan Metin içinde
    const dg=p.locator('#sonuc .okduzelt');
    await dg.waitFor({state:'visible',timeout:10000}).catch(()=>{});
    ok(await dg.isVisible(),'B3: hiçbir bileşen tanınmayınca "Okunan metni düzelt" görünür');
    if(await dg.isVisible()){
      await p.evaluate(()=>{document.getElementById('okunan').open=false});await dg.click();
      const d=await yerlesince(()=>p.evaluate(()=>JSON.stringify({acik:document.getElementById('okunan').open,odak:document.activeElement&&document.activeElement.id})));
      ok(d==='{"acik":true,"odak":"metin"}','B3: düğme Okunan Metin\'i açar ve metne odaklanır: '+d);
    }
    ok(!errs.length,'B3: konsol hatası yok: '+errs.join(' | '));
    await ctx.close();
  }
  // B4
  {const ctx=await br.newContext({...opt,viewport:{width:320,height:568}}),p=await newPage(ctx);
    await p.goto(B+'ansiklopedi.html?m=e100-kurkumin');
    await p.waitForSelector('section.card.risk',{timeout:10000}).catch(()=>{});
    await p.waitForSelector('.rozetkut',{timeout:5000}).catch(()=>{});
    const d=await yerlesince(()=>p.evaluate(()=>{const r=document.querySelector('section.card.risk'),m=document.querySelector('.tabbar'),k=document.querySelector('.rozetkut');
      return JSON.stringify({risk:r?Math.round(r.getBoundingClientRect().top):null,menu:m?Math.round(m.getBoundingClientRect().top):null,rozet:!!k})}));
    const o=JSON.parse(d);
    ok(o.rozet,'B4 ön koşul: ilk madde açılışında rozet kartı çıktı: '+d);
    ok(o.risk!==null&&o.risk+24<o.menu,'B4: genel değerlendirme kartının başı ilk ekranda, alt menünün üstünde: '+d);
    await ctx.close();
  }
};
