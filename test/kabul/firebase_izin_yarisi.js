// Kabul testi: Firebase'in kendisi yalnız izinle başlar (üçüncü bozma turu, Z1; koddan önce, istenen davranıştan yazıldı).
// Sözleşme: uygulamada window.Capacitor.Plugins.FirebaseIzin={baslat:()=>Promise} vardır. baslat çözülene dek FirebaseAnalytics'e
// HİÇBİR çağrı gitmez; çözülünce ({hazir:true}) izin hâlâ varsa setConsent {type:"ANALYTICS_STORAGE",status:"GRANTED"} +
// setEnabled(true) gider. Sahte baslat 2500 ms gecikmeli çözülür; çağrılar context.exposeBinding ile Node'a yazılır.
//  R1: boş depo, kutu > "İzin ver" > baslat sürerken (ilk 1 sn) Profilim > "Google Analytics" > Kapalı. baslat çözülünce hiç
//      setEnabled(true), hiç setConsent GRANTED yok; seçici Kapalı gösterir.
//  R2: izin kayıtlı yeniden açılış (baslat yine gecikmeli), baslat sürerken Kapalı > aynı iddia (yeniden yüklemeden sonraki çağrılar).
//  R3: kontrol: izin ver, dokunma > baslat çözülünce setConsent GRANTED + setEnabled(true) bir kez; çözülmeden önce hiç çağrı yok.
//  R4: baslat reddedilirse sayfa hatası yok ve FirebaseAnalytics'e çağrı yok.
const {ac,gorunur,yerlesince}=require('./_ortak.js');
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
async function bekleKosul(f,ms){const son=Date.now()+(ms||8000);while(Date.now()<son){if(await f())return true;await bekle(100)}return false}
const FA=['setEnabled','logEvent','setCurrentScreen','setUserId','setUserProperty','resetAnalyticsData','setCollectionEnabled','setConsent'];
const D={loc:'tr-TR',profil:'Profilim',izin:'İzin ver',ga:'Google Analytics',kapali:'Kapalı'};

// mod: 'gecikmeli' (baslat 2500 ms sonra çözülür), 'reddet' (baslat reddedilir)
async function kur(br,B,opt,mod){
  const ctx=await br.newContext({...opt,locale:D.loc});
  const kayit=[];   // {ad,arg}; ad: FirebaseAnalytics yöntemi ya da 'baslat' | 'baslatCozuldu'
  await ctx.exposeBinding('faKayit',(src,ad,json)=>{kayit.push({ad,arg:JSON.parse(json||'null')})});
  await ctx.addInitScript(([m,fa])=>{
    const P={};fa.forEach(ad=>{P[ad]=a=>window.faKayit(ad,JSON.stringify(a===undefined?null:a)).then(()=>({}))});
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{FirebaseAnalytics:P,
      SplashScreen:{hide:()=>Promise.resolve({}),show:()=>Promise.resolve({})},
      FirebaseIzin:{baslat:()=>{window.faKayit('baslat','null');
        if(m==='reddet')return Promise.reject(new Error('baslatılamadı'));
        return new Promise(res=>setTimeout(()=>{window.faKayit('baslatCozuldu','null').then(()=>res({hazir:true}))},2500))}}}};
  },[mod,FA]);
  const r=await ac(ctx,B+'ocr.html');
  return {ctx,p:r.p,errs:r.errs,kayit};
}
const faCagri=(r,bas)=>r.kayit.slice(bas||0).filter(x=>FA.includes(x.ad));
const acik=(r,bas)=>faCagri(r,bas).filter(x=>x.ad==='setEnabled'&&x.arg&&x.arg.enabled===true);
const verildi=(r,bas)=>faCagri(r,bas).filter(x=>x.ad==='setConsent'&&x.arg&&x.arg.status==='GRANTED');
const cozuldu=(r,bas)=>r.kayit.slice(bas||0).filter(x=>x.ad==='baslatCozuldu').length;
const kutu=r=>r.p.getByRole('dialog').filter({hasText:'Google Analytics'});
async function bitir(r,ok,ad){ok(r.errs.length===0,ad+': sayfa hatası: '+r.errs.join(' | '));await r.ctx.close()}
async function izinVer(r,ok,ad){
  if(!await gorunur(kutu(r),12000)){ok(false,ad+': izin kutusu görünmedi');return false}
  await kutu(r).getByRole('button',{name:D.izin,exact:true}).click();
  return true;
}
async function kapat(r,ok,ad){
  await r.p.getByRole('link',{name:D.profil}).first().click();
  const sec=r.p.getByRole('combobox',{name:D.ga,exact:true});
  if(!await gorunur(sec,4000)){ok(false,ad+': "Google Analytics" seçicisi görünmüyor');return null}
  await sec.first().selectOption({label:D.kapali});
  return sec.first();
}
// baslat çözülene, sonra sayımlar yerleşene dek bekler
async function coz(r,ok,ad,bas){
  ok(await bekleKosul(()=>cozuldu(r,bas)>=1,10000),ad+': baslat hiç çağrılmadı ya da çözülmedi');
  await yerlesince(()=>faCagri(r,bas).length,4000,700);
}

module.exports=async({br,B,opt,ok})=>{
  // R1
  {
    const ad='R1 izin sonrası hemen Kapalı',r=await kur(br,B,opt,'gecikmeli');
    try{
      if(await izinVer(r,ok,ad)){
        const sec=await kapat(r,ok,ad);
        await coz(r,ok,ad,0);
        ok(acik(r).length===0,ad+': Kapalı seçildikten sonra setEnabled(true) çağrıldı ('+acik(r).length+')');
        ok(verildi(r).length===0,ad+': Kapalı seçildikten sonra setConsent GRANTED çağrıldı');
        if(sec)ok(await bekleKosul(async()=>await sec.getByRole('option',{name:D.kapali,selected:true}).count()===1,3000),ad+': seçici Kapalı göstermiyor');
      }
    }finally{await bitir(r,ok,ad)}
  }
  // R2
  {
    const ad='R2 izinli açılışta baslat sürerken Kapalı',r=await kur(br,B,opt,'gecikmeli');
    try{
      if(await izinVer(r,ok,ad)){
        await coz(r,ok,ad,0);   // ilk yükleme tamamen bitsin
        const bas=r.kayit.length,c0=cozuldu(r);
        await r.p.reload();await r.p.waitForLoadState('networkidle');
        ok(await gorunur(r.p.getByRole('link',{name:D.profil}).first(),8000),ad+': sayfa açılmadı');
        ok(await gorunur(kutu(r),1500)===false,ad+': izin kayıtlıyken kutu çıktı');
        const sec=await kapat(r,ok,ad);
        ok(await bekleKosul(()=>cozuldu(r)>c0,10000),ad+': yeniden yüklemede baslat çözülmedi');
        await yerlesince(()=>faCagri(r,bas).length,4000,700);
        ok(acik(r,bas).length===0,ad+': Kapalı seçildikten sonra yeniden yüklemede setEnabled(true) çağrıldı ('+acik(r,bas).length+')');
        ok(verildi(r,bas).length===0,ad+': Kapalı seçildikten sonra yeniden yüklemede setConsent GRANTED çağrıldı');
        if(sec)ok(await bekleKosul(async()=>await sec.getByRole('option',{name:D.kapali,selected:true}).count()===1,3000),ad+': seçici Kapalı göstermiyor');
      }
    }finally{await bitir(r,ok,ad)}
  }
  // R3: kontrol
  {
    const ad='R3 dokunmadan izin',r=await kur(br,B,opt,'gecikmeli');
    try{
      if(await izinVer(r,ok,ad)){
        ok(await bekleKosul(()=>r.kayit.some(x=>x.ad==='baslat'),5000),ad+': baslat çağrılmadı');
        ok(await bekleKosul(()=>cozuldu(r)>=1,10000),ad+': baslat çözülmedi');
        const i=r.kayit.findIndex(x=>x.ad==='baslatCozuldu');
        const once=r.kayit.slice(0,i).filter(x=>FA.includes(x.ad));
        ok(once.length===0,ad+': baslat çözülmeden FirebaseAnalytics çağrıldı: '+once.map(x=>x.ad+JSON.stringify(x.arg)).join(' ; '));
        ok(await bekleKosul(()=>verildi(r).length>=1&&acik(r).length>=1,8000),ad+': baslat çözülünce setConsent GRANTED + setEnabled(true) gelmedi');
        await yerlesince(()=>faCagri(r).length,3000,700);
        ok(verildi(r).length===1,ad+': setConsent GRANTED '+verildi(r).length+' kez (1 bekleniyordu)');
        ok(acik(r).length===1,ad+': setEnabled(true) '+acik(r).length+' kez (1 bekleniyordu)');
        const c=verildi(r)[0];
        ok(!c||c.arg.type==='ANALYTICS_STORAGE',ad+': setConsent type ANALYTICS_STORAGE olmalı: '+JSON.stringify(c&&c.arg));
      }
    }finally{await bitir(r,ok,ad)}
  }
  // R4
  {
    const ad='R4 baslat reddedilir',r=await kur(br,B,opt,'reddet');
    try{
      if(await izinVer(r,ok,ad)){
        ok(await bekleKosul(()=>r.kayit.some(x=>x.ad==='baslat'),8000),ad+': baslat çağrılmadı (özellik yok)');
        await yerlesince(()=>faCagri(r).length,3000,700);
        ok(faCagri(r).length===0,ad+': baslat reddedildi ama FirebaseAnalytics çağrıldı: '+faCagri(r).map(x=>x.ad).join(','));
      }
    }finally{await bitir(r,ok,ad)}
  }
};
