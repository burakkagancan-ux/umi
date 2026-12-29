// Arayüz testi, 23. grup (29.12.2026): PR #272'nin testi yazılmamış dört davranışı. Birlikte Dikkat'in "Yeniden dene"si, okuma sürerken yapıştırma,
// yapıştırılan metnin geçmişte yeni kayıt açması ya da açmaması, beklenmedik hatanın sayılması ve ayar kapalıyken hiçbir isteğin gitmemesi.
// Tek başına çalışmaz: node test/arayuz.js 23
const {newPage,watch}=require('./ortak.js');
const {pngBoyut}=require('../kabul/_okuma_ortak.js');
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const FOTO=pngBoyut(1200,1600),OKUNAN='İçindekiler: Buğday unu, şeker, palm yağı, süt tozu, emülgatör (E322).';
const SALCA='İçindekiler: Domates, tuz, sirke, koruyucu (E202).';   // okunan metinle ortak tek sözcüğü "İçindekiler"

module.exports=async({br,B,opt,ok})=>{
  // o.eksik: ilk n isteği 503 alan veri dosyası; o.oku: okuma yanıtını tutan söz; o.kapali: Anonim Kullanım Sayımı kapalı
  const durum=async(ad,o,fn)=>{
    const ctx=await br.newContext({...opt,reducedMotion:'reduce'}),errs=[],w={eksik:0,oku:0,olc:[]},p=await newPage(ctx);watch(p,errs);
    await p.addInitScript(k=>{localStorage.setItem('dil','tr');localStorage.setItem('ulke','TR');if(k)localStorage.setItem('olcum',JSON.stringify({kapali:true}));
      navigator.sendBeacon=undefined;window.HATA_SAYI=0;addEventListener('error',()=>{window.HATA_SAYI++})},!!o.kapali);   // sayım fetch yoluyla gider: istek burada görülür
    if(o.eksik)await p.route('**/data/'+o.eksik[0]+'*',r=>++w.eksik<=o.eksik[1]?r.fulfill({status:503,body:'x'}):r.continue());
    await p.route('**/js/deneme_hata.js*',r=>r.fulfill({status:200,contentType:'text/javascript',body:'\n\nsetTimeout(function(){null.x},0);'}));
    await p.route('**/*workers.dev/**',async r=>{const q=r.request(),u=new URL(q.url());
      if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:CORS});
      if(u.pathname==='/olcum'){w.olc.push(u.search);return r.fulfill({status:204,headers:CORS}).catch(()=>{})}
      if(u.pathname==='/'){w.oku++;if(o.oku)await o.oku}
      return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:JSON.stringify(u.pathname==='/'?{text:OKUNAN}:{bulundu:false,ok:true,n:1})}).catch(()=>{})});
    try{await p.goto(B+'ocr.html');await p.waitForFunction(()=>DIL_KURULDU&&!!IDX&&!document.getElementById('m-koz').disabled,null,{timeout:20000});
      await fn(p,m=>ad+': '+m,w,errs);ok(!errs.length,ad+': sayfa hatası: '+errs.join(' | '))}
    catch(e){ok(false,ad+' durdu: '+e.message.split('\n')[0])}finally{await ctx.close()}};
  const olunca=async(f,ms)=>{const son=Date.now()+(ms||8000);while(!f()){if(Date.now()>son)return false;await new Promise(r=>setTimeout(r,40))}return true};
  const yapistir=(p,m)=>p.evaluate(m=>{const e=document.getElementById('metin');e.value=m;e.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste'}))},m);
  const sonuc=p=>p.waitForSelector('#sonuc .resbar',{timeout:15000});
  const gecmis=p=>p.evaluate(()=>histLoad().map(x=>x.text.trim()));

  // 1) Eşleşme listesi inmedi: "Yeniden dene"ye basılınca yeniden istenir. İlk deneme yine düşer (not ve düğme durur, odak düğmede), ikincisi iner
  await durum('1 Birlikte Dikkat',{eksik:['eslesmeler.json',4]},async(p,m,w,errs)=>{
    await yapistir(p,'İçindekiler: Su, koruyucu (E211), antioksidan (E300).');await sonuc(p);
    const notu=p.locator('#sonuc .res.u',{hasText:await p.evaluate(()=>t('eslesme.yuklenemedi'))}),dg=notu.getByRole('button',{name:await p.evaluate(()=>t('ocr.tekrar')),exact:true});
    await dg.waitFor({timeout:20000});ok(w.eksik>0,m('ön koşul: liste hiç istenmedi'));
    let son=w.eksik;w.eksik=0;await dg.click();
    ok(await olunca(()=>w.eksik>0),m('basınca liste yeniden istenmedi (önce '+son+')'));
    await olunca(()=>w.eksik>=4,20000);await dg.waitFor({timeout:20000});
    ok(await dg.isEnabled()&&await dg.count()===1,m('yine inmeyince düğme kapalı kaldı ya da çoğaldı'));
    ok(await p.waitForFunction(()=>!!document.activeElement.closest('#sonuc .res.u'),null,{timeout:4000}).then(()=>true,()=>false),m('odak yeni düğmede kalmadı'));
    w.eksik=4;await dg.click();
    ok(await p.waitForFunction(()=>!document.getElementById('sonuc').textContent.includes(t('eslesme.yuklenemedi')),null,{timeout:12000}).then(()=>true,()=>false),m('liste inince not kalkmadı'));
    ok(await p.evaluate(()=>[...document.querySelectorAll('#sonuc h2')].some(h=>h.textContent===t('eslesme.baslik'))),m('inen listenin uyarısı çizilmedi'));
    errs.splice(0,errs.length,...errs.filter(e=>!/503/.test(e)));   // bilerek verilen 503'ün konsol satırı
  });

  // 2) Okuma sürerken yapıştırıldı: yapıştırılan kalır; tutulan okuma sonradan bitse de ne kutuyu ne geçmişi değiştirir
  let ac;const kapi=new Promise(r=>{ac=r});
  await durum('2 okuma sürerken yapıştırma',{oku:kapi},async(p,m,w)=>{
    await p.setInputFiles('#dosya',{name:'a.png',mimeType:'image/png',buffer:FOTO});
    ok(await olunca(()=>w.oku>0,15000),m('ön koşul: okuma başlamadı'));ok(await p.evaluate(()=>okuSuruyor()),m('ön koşul: okuma sürmüyor'));
    await yapistir(p,SALCA);await sonuc(p);
    ok(!await p.evaluate(()=>okuSuruyor())&&await p.evaluate(()=>document.getElementById('okudur').hidden),m('yapıştırınca okuma sürüyor görünüyor'));
    ac();await p.waitForTimeout(1200);   // bekleme-bilerek: olumsuz iddia (geç yanıt hiçbir şeyi değiştirmez), beklenecek bir olay yok
    ok(await p.inputValue('#metin')===SALCA,m('geç biten okuma yapıştırılanı ezdi: '+await p.inputValue('#metin')));
    const g=await gecmis(p);ok(g.length===1&&g[0]===SALCA,m('geçmişte yalnız yapıştırılan olmalı: '+JSON.stringify(g)));
  });

  // 3) Başka ürün yapıştırılınca yeni kayıt açılır; aynı ürünün küçük düzeltmesi aynı kaydı günceller
  await durum('3 kayıt',{},async(p,m)=>{
    await yapistir(p,OKUNAN);await sonuc(p);await p.waitForFunction(()=>histLoad().length===1);
    const duzelt=OKUNAN.replace('süt tozu','yağsız süt tozu');await yapistir(p,duzelt);
    await p.waitForFunction(x=>histLoad().some(k=>k.text.trim()===x),duzelt,{timeout:8000});
    ok((await gecmis(p)).length===1,m('küçük düzeltme yeni kayıt açtı: '+JSON.stringify(await gecmis(p))));
    await yapistir(p,SALCA);await p.waitForFunction(x=>histLoad().some(k=>k.text.trim()===x),SALCA,{timeout:8000});
    const g=await gecmis(p);ok(g.length===2&&g.includes(duzelt),m('başka ürün eski kaydı ezdi: '+JSON.stringify(g)));
  });

  // 4) Uygulamanın dosyasında yakalanmayan hata: bir kez sayılır, yalnız türü ve yeri gider. Ayar kapalıyken hiçbir sayım isteği gitmez
  for(const kapali of [false,true])await durum('4 hata bildirimi'+(kapali?', ayar kapalı':''),{kapali},async(p,m,w,errs)=>{
    // Sayfanın kendi sayacı beklenir: WebKit yinelenen aynı hatayı sürücüye ikinci kez bildirmiyor
    const patlat=async n=>{await p.addScriptTag({url:B+'js/deneme_hata.js'});await p.waitForFunction(n=>window.HATA_SAYI>=n,n,{timeout:8000})};
    await patlat(1);await patlat(2);
    if(kapali){await yapistir(p,SALCA);await sonuc(p);await p.waitForTimeout(800);ok(!w.olc.length,m('istek gitti: '+w.olc))}
    else{
      const h=()=>w.olc.filter(x=>new URLSearchParams(x).get('o')==='h');
      ok(await olunca(()=>h().length>0),m('hata sayılmadı: '+w.olc));await p.waitForTimeout(500);
      ok(h().length===1,m('aynı hata bir kez gitmeli: '+h()));
      const q=[...new URLSearchParams(h()[0]||'')].map(x=>x.join('=')).sort().join('&');ok(q==='h=TypeError&o=h&y=deneme_hata.js:3',m('beklenmeyen içerik: '+q));
    }
    errs.splice(0,errs.length,...errs.filter(e=>!/reading 'x'|null\.x/.test(e)));   // bilerek doğurulan hata
  });
};
