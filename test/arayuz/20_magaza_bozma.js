// Arayüz testi, 20. grup: Umi Premium StoreKit köprüsü bozma turu gerilemeleri (25.12.2026; belgeler/mimari/magaza.md).
// Sahte UmiMagaza köprüsü (Capacitor eklentisi taklidi) her yanıtı en az bir kare gecikmeyle verir; satın alma ve geri yükleme elle bekletilebilir.
// B2: bir mağaza işlemi sürerken ikincisi başlamaz; onay bekleyen alımdan sonra ikinci dokunuş ikinci istek göndermez.
// B3: bozuk ya da eksik köprü yanıtı cihazdaki Premium kaydını silmez; yalnız açık "hak yok" (null) siler (kontrol).
// B4: mağaza alımı onayladı ama hak cihaz saatine göre geçmişse "tekrar deneyin" değil saat iletisi çıkar.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const {newPage,ACILIS}=require('./ortak.js');
const T={hata:'Satın alma tamamlanamadı',saat:'cihazın tarih ve saatini',bekliyor:'Satın alma onay bekliyor'};
function kopru(){
  const M=window.__m={cagri:[],hakYanit:{hak:null},hakBekle:false,satinAlYanit:{sonuc:'tamam',hak:null},satinAlBekle:false,geriYanit:{sonuc:'bulunamadi',hak:null},geriBekle:false,dinle:null};
  const gec=v=>new Promise(r=>requestAnimationFrame(()=>setTimeout(()=>r(typeof v==='function'?v():v),16)));
  const ertele=ad=>new Promise(r=>{M['coz_'+ad]=v=>gec(v).then(r)});
  window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{UmiMagaza:{
    urunler:a=>{M.cagri.push('urunler');return gec({urunler:((a&&a.kimlikler)||[]).map(k=>({kimlik:k,fiyat:'P-'+k}))})},
    satinAl:a=>{M.cagri.push('satinAl');return M.satinAlBekle?ertele('satinAl'):gec(()=>M.satinAlYanit)},
    geriYukle:()=>{M.cagri.push('geriYukle');return M.geriBekle?ertele('geriYukle'):gec(()=>M.geriYanit)},
    hak:()=>{M.cagri.push('hak');return M.hakBekle?new Promise(()=>{}):gec(()=>M.hakYanit)},
    addListener:(ad,f)=>{if(ad==='hakDegisti')M.dinle=f;return Promise.resolve({remove(){}})}
  }}};
}
const YIL=()=>({plan:'yillik',bitis:Date.now()+30*864e5,yenile:true,urun:'umi_premium_yillik',kaynak:'appstore'});
async function sayfa(br,B,opt,ilk){
  const ctx=await br.newContext({...opt,locale:'tr-TR'});
  await ctx.route(/\/kurucu$/,r=>r.fulfill({json:{satilan:37}}));
  await ctx.addInitScript(kopru);
  // test/arayuz.js grupları Premium açık başlatır (TEST_INIT); bu grup satış ekranını sınar: ilk yüklemede kayıt silinir
  await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('t20')){sessionStorage.setItem('t20','1');localStorage.removeItem('premium')}}catch(e){}});
  if(ilk)await ctx.addInitScript(ilk);
  const p=await newPage(ctx),errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(B+'ocr.html#profil');await p.waitForFunction(ACILIS);
  return {ctx,p,errs};
}
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
async function yokla(f,ms){const son=Date.now()+(ms||4000);while(Date.now()<son){if(await f())return true;await bekle(50)}return false}
async function ekran(p){
  const ac=p.getByRole('button',{name:/Umi Premium/}).first();
  if(!await yokla(()=>ac.isVisible(),8000))throw new Error('Umi Premium düğmesi yok: '+JSON.stringify(await p.evaluate(()=>({mode:document.body.className,hash:location.hash,kutu:(document.querySelector('.premkutu')||{}).outerHTML,sheet:!document.getElementById('sheet').hidden,prem:localStorage.getItem('premium'),cagri:window.__m.cagri,hb:window.__m.hakBekle}))).slice(-500));
  await ac.click();
  const d=p.getByRole('dialog',{name:'Umi Premium'});
  const dv=d.locator('.premal'),gy=d.locator('.premgy');
  const hazir=await yokla(async()=>await dv.isEnabled(),5000);
  return {d,dv,gy,hazir};
}
const say=(p,ad)=>p.evaluate(a=>window.__m.cagri.filter(x=>x===a).length,ad);

module.exports=async({br,B,opt,ok})=>{
  // ---------- B3: bozuk yanıt kaydı silmez ----------
  const bozuk=[['boş nesne',{}],['hak alanı yok',{baska:1}],['bitiş metin',{hak:{urun:'umi_premium_yillik',plan:'yillik',bitis:'2030-01-01',yenile:true}}],
    ['ürün yok',{hak:{plan:'yillik',bitis:Date.now()+864e5}}],['tanınmayan ürün',{hak:{urun:'umi_omur_t9',plan:'omur',bitis:null}}],['tanımsız',undefined],
    ['açık hak yok (kontrol)',{hak:null},true]];
  {
    const {ctx,p,errs}=await sayfa(br,B,opt,()=>{window.__m.hakBekle=true});
    for(const [ad,yanit,sil] of bozuk){
      await p.evaluate(d=>{depoYaz('premium',d)},YIL());
      await p.evaluate(o=>{window.__m.hakBekle=false;window.__m.hakYanit=o.yok?undefined:o.v;return magazaYenile()},{v:yanit===undefined?null:yanit,yok:yanit===undefined});
      const kayit=await p.evaluate(()=>depoJson('premium',null));
      ok(sil?kayit===null:!!(kayit&&kayit.plan==='yillik'),'B3 hak(): '+ad+': '+(sil?'kayıt silinmeli':'kayıt korunmalı')+': '+JSON.stringify(kayit));
      // Aynısı hakDegisti olayıyla
      await p.evaluate(d=>{depoYaz('premium',d)},YIL());
      await p.evaluate(o=>{const f=window.__m.dinle;if(f)f(o.yok?undefined:o.v)},{v:yanit===undefined?null:yanit,yok:yanit===undefined});
      const k2=await p.evaluate(()=>depoJson('premium',null));
      ok(sil?k2===null:!!(k2&&k2.plan==='yillik'),'B3 hakDegisti: '+ad+': '+(sil?'kayıt silinmeli':'kayıt korunmalı')+': '+JSON.stringify(k2));
    }
    ok(await p.evaluate(()=>!!window.__m.dinle),'B3 ön koşul: hakDegisti dinleyicisi kuruldu');
    ok(!errs.length,'B3 sayfa hatası yok: '+errs.join(' | '));
    await ctx.close();
  }
  // Geri yükleme bozuk hakla döner: kayıt değişmez, mesaj "bulunamadı"
  {
    const {ctx,p,errs}=await sayfa(br,B,opt,()=>{window.__m.hakBekle=true});
    const {gy}=await ekran(p);
    await p.evaluate(dd=>{depoYaz('premium',dd);window.__m.geriYanit={sonuc:'bulunamadi',hak:{baska:1}}},{...YIL(),bitis:Date.now()-864e5});
    await gy.click();
    ok(await yokla(async()=>await p.evaluate(()=>window.__m.cagri.includes('geriYukle')),3000),'B3 ön koşul: geri yükleme çağrıldı');
    await bekle(400);
    const k=await p.evaluate(()=>depoJson('premium',null));
    ok(!!(k&&k.plan==='yillik'),'B3 geri yükleme bozuk hakla döndü: kayıt korunmalı: '+JSON.stringify(k));
    ok(!errs.length,'B3 geri yükleme sayfa hatası yok: '+errs.join(' | '));
    await ctx.close();
  }
  // ---------- B2: aynı anda iki mağaza işlemi yok ----------
  {
    const {ctx,p,errs}=await sayfa(br,B,opt);
    const {d,dv,gy,hazir}=await ekran(p);
    ok(hazir,'B2 ön koşul: fiyatlar geldi, Devam et etkin');
    // Satın alma sürerken Geri yükle kapalı
    await p.evaluate(()=>{window.__m.satinAlBekle=true});
    await dv.click();
    ok(await yokla(async()=>await say(p,'satinAl')===1,3000),'B2 satın alma başladı');
    ok(await gy.isDisabled(),'B2 satın alma sürerken Geri yükle kapalı');
    await gy.click({force:true}).catch(()=>{});await bekle(200);
    ok(await say(p,'geriYukle')===0,'B2 satın alma sürerken geri yükleme başlamadı');
    // Onay bekliyor: sonra Devam et kapalı kalır, ikinci dokunuş ikinci istek göndermez
    await p.evaluate(()=>window.__m.coz_satinAl({sonuc:'bekliyor',hak:null}));
    ok(await yokla(async()=>await d.getByText(T.bekliyor,{exact:false}).count()>0,4000),'B2 "onay bekliyor" görünür');
    ok(await dv.isDisabled(),'B2 onay bekliyorken Devam et kapalı');
    await dv.click({force:true}).catch(()=>{});await bekle(300);
    ok(await say(p,'satinAl')===1,'B2 onay bekliyorken ikinci dokunuş satın alma çağırmadı ('+await say(p,'satinAl')+')');
    ok(await gy.isEnabled(),'B2 onay bekliyorken Geri yükle açık (işlem bitti)');
    ok(!errs.length,'B2 sayfa hatası yok: '+errs.join(' | '));
    await ctx.close();
  }
  {
    const {ctx,p,errs}=await sayfa(br,B,opt);
    const {dv,gy,hazir}=await ekran(p);
    ok(hazir,'B2b ön koşul: Devam et etkin');
    await p.evaluate(()=>{window.__m.geriBekle=true});
    await gy.click();
    ok(await yokla(async()=>await say(p,'geriYukle')===1,3000),'B2b geri yükleme başladı');
    ok(await dv.isDisabled(),'B2b geri yükleme sürerken Devam et kapalı');
    await dv.click({force:true}).catch(()=>{});await bekle(200);
    ok(await say(p,'satinAl')===0,'B2b geri yükleme sürerken satın alma başlamadı');
    await p.evaluate(()=>window.__m.coz_geriYukle({sonuc:'bulunamadi',hak:null}));
    ok(await yokla(async()=>await dv.isEnabled(),3000),'B2b geri yükleme bitince Devam et yeniden açık (kontrol)');
    ok(!errs.length,'B2b sayfa hatası yok: '+errs.join(' | '));
    await ctx.close();
  }
  // ---------- B4: cihaz saati ileride ----------
  for(const [ad,hak] of [['bitişi geçmiş hak',()=>({urun:'umi_premium_aylik',plan:'aylik',bitis:Date.now()-5*864e5,yenile:true})],['hak yok',()=>null]]){
    const {ctx,p,errs}=await sayfa(br,B,opt);
    const {d,dv,hazir}=await ekran(p);
    ok(hazir,'B4 '+ad+': ön koşul Devam et etkin');
    await p.evaluate(h=>{window.__m.satinAlYanit={sonuc:'tamam',hak:h}},hak());
    await dv.click();
    ok(await yokla(async()=>await d.getByText(T.saat,{exact:false}).count()>0,4000),'B4 '+ad+': saat iletisi görünür');
    ok(await d.getByText(T.hata,{exact:false}).count()===0,'B4 '+ad+': "tekrar deneyin" hatası çıkmadı');
    ok(!errs.length,'B4 '+ad+': sayfa hatası yok: '+errs.join(' | '));
    await ctx.close();
  }
  // Kontrol: geçerli hakla satın alma Premium'u açar, saat iletisi yok
  {
    const {ctx,p,errs}=await sayfa(br,B,opt);
    const {d,dv}=await ekran(p);
    await p.evaluate(()=>{window.__m.satinAlYanit={sonuc:'tamam',hak:{urun:'umi_premium_yillik',plan:'yillik',bitis:Date.now()+365*864e5,yenile:true}}});
    await dv.click();
    ok(await yokla(async()=>!await d.isVisible(),4000),'B4 kontrol: geçerli hakla ekran kapandı');
    ok(await p.evaluate(()=>premiumMi()),'B4 kontrol: Premium açık');
    ok(!errs.length,'B4 kontrol sayfa hatası yok: '+errs.join(' | '));
    await ctx.close();
  }
};
