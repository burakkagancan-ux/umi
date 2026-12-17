// Kabul testi: iOS uygulamasında tek açılış ekranı (kullanıcıya görünen sözleşme; istenen davranıştan, koddan önce yazıldı).
// Sahte Capacitor kabuğu context.addInitScript ile kurulur; SplashScreen.hide çağrısı, çağrıldığı andaki sayfa saatiyle
// (performance.now(); sayfa gezinmesinin başlangıcından beri ms) context.exposeBinding ile Node tarafına yazılır.
//  1. Kabukta (isNativePlatform() true + Plugins.SplashScreen var) her sayfa açılışında (ocr, index, ansiklopedi, yontem)
//     SplashScreen.hide tam bir kez çağrılır.
//  2. hide en erken 1500 ms (açılış ekranı en az 1,5 sn görünür), en geç 4000 ms içinde çağrılır (takılı kalmaz).
//  3. Eklenti hide sözünü reddetse de ya da SplashScreen eklentisi hiç yoksa sayfada yakalanmamış hata (pageerror) olmaz.
//  4. Tarayıcıda (Capacitor yok) hata yok, sayfa eskisi gibi açılır.
const {ac,gorunur,yerlesince}=require('./_ortak.js');
const SAYFALAR=['ocr.html','index.html','ansiklopedi.html','yontem.html'];
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
async function bekleKosul(f,ms){const son=Date.now()+(ms||8000);while(Date.now()<son){if(await f())return true;await bekle(100)}return false}

// mod: 'yok' (tarayıcı), 'ok', 'reddet' (hide reddedilen Promise döndürür), 'eklentisiz' (Capacitor var, SplashScreen yok)
async function kur(br,B,opt,mod,sayfa){
  const ctx=await br.newContext({...opt,locale:'tr-TR'});
  const hide=[];   // {t: performance.now(), arg}
  if(mod!=='yok'){
    await ctx.exposeBinding('splashKayit',(src,t,json)=>{hide.push({t,arg:JSON.parse(json||'null')})});
    await ctx.addInitScript(m=>{
      const P={};
      if(m!=='eklentisiz')P.SplashScreen={
        hide:a=>{const s=window.splashKayit(performance.now(),JSON.stringify(a===undefined?null:a));
          return m==='reddet'?s.then(()=>{throw new Error('splash reddetti')}):s.then(()=>({}))},
        show:()=>Promise.resolve({})};
      window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:P};
    },mod);
  }
  const r=await ac(ctx,B+sayfa);
  return {ctx,p:r.p,errs:r.errs,hide};
}
async function bitir(r,ok,ad){ok(r.errs.length===0,ad+': sayfa hatası: '+r.errs.join(' | '));await r.ctx.close()}

module.exports=async({br,B,opt,ok})=>{
  // K1: tarayıcı: hata yok, sayfa açılır (gövde dolu, gezinme çubuğu görünür)
  for(const s of SAYFALAR){
    const ad='K1 web '+s,r=await kur(br,B,opt,'yok',s);
    try{
      ok(await gorunur(r.p.getByRole('navigation').first(),8000),ad+': sayfa açılmadı (gezinme çubuğu görünmüyor)');
    }finally{await bitir(r,ok,ad)}
  }
  // K2: kabuk: hide tam bir kez, 1500 <= t <= 4000
  for(const s of SAYFALAR){
    const ad='K2 kabuk '+s,r=await kur(br,B,opt,'ok',s);
    try{
      ok(await bekleKosul(()=>r.hide.length>=1,10000),ad+': SplashScreen.hide çağrılmadı');
      const n=await yerlesince(()=>r.hide.length,3000,500);
      ok(n===1,ad+': SplashScreen.hide '+n+' kez çağrıldı (tam 1 bekleniyordu)');
      const h=r.hide[0];
      if(h){
        ok(h.t>=1500,ad+': hide çok erken çağrıldı: '+Math.round(h.t)+' ms (en az 1500 bekleniyordu)');
        ok(h.t<=4000,ad+': hide çok geç çağrıldı: '+Math.round(h.t)+' ms (en çok 4000 bekleniyordu)');
      }
    }finally{await bitir(r,ok,ad)}
  }
  // K3: hide reddedilse de hata yok; eklenti hiç yoksa da hata yok
  for(const mod of ['reddet','eklentisiz']){
    for(const s of ['ocr.html','index.html']){
      const ad='K3 '+mod+' '+s,r=await kur(br,B,opt,mod,s);
      try{
        ok(await gorunur(r.p.getByRole('navigation').first(),8000),ad+': sayfa açılmadı');
        if(mod==='reddet')ok(await bekleKosul(()=>r.hide.length>=1,10000),ad+': SplashScreen.hide çağrılmadı (özellik yok)');
        else await yerlesince(()=>r.errs.length,5000,500);   // geç gelen hata da yakalansın
      }finally{await bitir(r,ok,ad)}
    }
  }
};
