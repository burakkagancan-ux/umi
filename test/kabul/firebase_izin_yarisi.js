// Kabul testi: Firebase'in kendisi yalnız izinle başlar (üçüncü bozma turu, Z1; koddan önce, istenen davranıştan yazıldı).
// Sözleşme: uygulamada window.Capacitor.Plugins.FirebaseIzin={baslat:()=>Promise} vardır. baslat çözülene dek FirebaseAnalytics'e
// HİÇBİR çağrı gitmez; çözülünce ({hazir:true}) izin hâlâ varsa setConsent {type:"ANALYTICS_STORAGE",status:"GRANTED"} +
// setEnabled(true) gider. Çağrılar context.exposeBinding ile Node'a yazılır. Sahte baslat'ı test çözer (birak): "baslat sürerken"
// ön koşulu saatle değil yapıyla sağlanır. (22.12.2026: sahte sabit 2500 ms'de çözülürken testin adımları olağan hızda 2,2-2,35 sn
// sürüyordu; yük altında "Kapalı" çözülmeden sonra seçiliyor, test doğru davranışı hata sayıyordu.) Olumsuz iddialar, sayfanın kendi
// saatine bağlı işaretlerden sonra okunur: yavaş makinede sayfa daha işini bitirmeden "çağrı yok" denmez.
//  R1: boş depo, kutu > "İzin ver" > baslat sürerken Profilim > "Google Analytics" > Kapalı. baslat çözülünce hiç
//      setEnabled(true), hiç setConsent GRANTED yok; seçici Kapalı gösterir.
//  R2: izin kayıtlı yeniden açılış, baslat (bu yüklemeninki) sürerken Kapalı > aynı iddia (yeniden yüklemeden sonraki çağrılar).
//  R3: kontrol: izin ver, dokunma > baslat çözülünce setConsent GRANTED + setEnabled(true) bir kez; çözülmeden önce hiç çağrı yok.
//  R4: baslat reddedilirse sayfa hatası yok ve FirebaseAnalytics'e çağrı yok.
const {ac,gorunur,yerlesince}=require('./_ortak.js');
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
async function bekleKosul(f,ms){const son=Date.now()+(ms||8000);while(Date.now()<son){if(await f())return true;await bekle(100)}return false}
const FA=['setEnabled','logEvent','setCurrentScreen','setUserId','setUserProperty','resetAnalyticsData','setCollectionEnabled','setConsent'];
const D={loc:'tr-TR',profil:'Profilim',izin:'İzin ver',ga:'Google Analytics',kapali:'Kapalı'};

// mod: 'elde' (baslat, test birak() deyince çözülür; her çağrı ayrı bırakılır), 'reddet' (baslat reddedilir)
async function kur(br,B,opt,mod){
  const ctx=await br.newContext({...opt,locale:D.loc});
  // {ad,arg}; ad: FirebaseAnalytics yöntemi ya da 'baslat' (çağrıldı) | 'baslatSurdu' (çağrıdan sayfanın saatiyle 3 sn sonra) |
  // 'baslatCozuldu' (sayfada çözüldü) | 'baslatSonrasi' (çözülmeden ya da retten sayfanın saatiyle 1 sn sonra)
  const kayit=[],bekleyen=[];
  await ctx.exposeBinding('faKayit',(src,ad,json)=>{kayit.push({ad,arg:JSON.parse(json||'null')})});
  await ctx.exposeBinding('baslatBekle',()=>new Promise(res=>{bekleyen.push(res)}));
  await ctx.addInitScript(([m,fa])=>{
    const isaret=(ad,ms)=>setTimeout(()=>window.faKayit(ad,'null'),ms);
    const P={};fa.forEach(ad=>{P[ad]=a=>window.faKayit(ad,JSON.stringify(a===undefined?null:a)).then(()=>({}))});
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{FirebaseAnalytics:P,
      SplashScreen:{hide:()=>Promise.resolve({}),show:()=>Promise.resolve({})},
      FirebaseIzin:{baslat:()=>{window.faKayit('baslat','null');
        if(m==='reddet'){isaret('baslatSonrasi',1000);return Promise.reject(new Error('baslatılamadı'))}
        isaret('baslatSurdu',3000);
        return window.baslatBekle().then(()=>window.faKayit('baslatCozuldu','null')).then(()=>{isaret('baslatSonrasi',1000);return {hazir:true}})}}}};
  },[mod,FA]);
  const r=await ac(ctx,B+'ocr.html');
  return {ctx,p:r.p,errs:r.errs,kayit,birak:()=>bekleyen.splice(0).forEach(f=>f())};
}
const faCagri=(r,bas)=>r.kayit.slice(bas||0).filter(x=>FA.includes(x.ad));
const acik=(r,bas)=>faCagri(r,bas).filter(x=>x.ad==='setEnabled'&&x.arg&&x.arg.enabled===true);
const verildi=(r,bas)=>faCagri(r,bas).filter(x=>x.ad==='setConsent'&&x.arg&&x.arg.status==='GRANTED');
const isaretSay=(r,ad,bas)=>r.kayit.slice(bas||0).filter(x=>x.ad===ad).length;
const cozuldu=(r,bas)=>isaretSay(r,'baslatCozuldu',bas);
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
// baslat çağrıldı mı (bas: kayıttaki başlangıç yeri)
const cagrildi=async(r,ok,ad,bas)=>{const c=await bekleKosul(()=>isaretSay(r,'baslat',bas)>=1,10000);ok(c,ad+': baslat hiç çağrılmadı');return c};
// baslat çağrısından sonra sayfa 3 sn yaşadı, baslat hâlâ sürüyor
const surdu=async(r,ok,ad,bas)=>ok(await bekleKosul(()=>isaretSay(r,'baslatSurdu',bas)>=1,20000)&&cozuldu(r,bas)===0,ad+': ölçülemedi: baslat 3 sn sürmedi');
// Ön koşul: "Kapalı" seçildi, baslat o anda sürüyor. Sağlanmadıysa olumsuz iddia okunmaz
function suruyor(r,ok,ad,bas,sec){
  const n=isaretSay(r,'baslat',bas),c=cozuldu(r,bas),v=!!sec&&n>=1&&c===0;
  ok(v,ad+': ölçülemedi: Kapalı '+(sec?'seçildiğinde':'seçilemedi;')+' baslat sürüyor olmalıydı (çağrılan '+n+', çözülen '+c+')');return v;
}
// baslat'ı çözer; çözülene ve sayfa ardından 1 sn yaşayana, sonra sayımlar yerleşene dek bekler
async function coz(r,ok,ad,bas){
  r.birak();
  ok(await bekleKosul(()=>isaretSay(r,'baslatSonrasi',bas)>=1,20000),ad+': ölçülemedi: baslat sayfada çözülmedi');
  await yerlesince(()=>faCagri(r,bas).length,4000,700);
}

module.exports=async({br,B,opt,ok})=>{
  // R1
  {
    const ad='R1 izin sonrası hemen Kapalı',r=await kur(br,B,opt,'elde');
    try{
      if(await izinVer(r,ok,ad)){
        const c=await cagrildi(r,ok,ad,0),sec=c?await kapat(r,ok,ad):null;
        if(c&&suruyor(r,ok,ad,0,sec)){
          await coz(r,ok,ad,0);
          ok(acik(r).length===0,ad+': Kapalı seçildikten sonra setEnabled(true) çağrıldı ('+acik(r).length+')');
          ok(verildi(r).length===0,ad+': Kapalı seçildikten sonra setConsent GRANTED çağrıldı');
        }
        if(sec)ok(await bekleKosul(async()=>await sec.getByRole('option',{name:D.kapali,selected:true}).count()===1,3000),ad+': seçici Kapalı göstermiyor');
      }
    }finally{await bitir(r,ok,ad)}
  }
  // R2
  {
    const ad='R2 izinli açılışta baslat sürerken Kapalı',r=await kur(br,B,opt,'elde');
    try{
      if(await izinVer(r,ok,ad)){
        if(await cagrildi(r,ok,ad+' ilk yükleme',0))await coz(r,ok,ad+' ilk yükleme',0);   // ilk yükleme tamamen bitsin
        const bas=r.kayit.length;
        await r.p.reload();await r.p.waitForLoadState('networkidle');
        ok(await gorunur(r.p.getByRole('link',{name:D.profil}).first(),8000),ad+': sayfa açılmadı');
        const c=await cagrildi(r,ok,ad+' yeniden yükleme',bas);
        if(c)await surdu(r,ok,ad+' yeniden yükleme',bas);   // kutu açılıştan yaklaşık 2 sn sonra çıkardı: yokluğu o süre geçince okunur
        ok(await kutu(r).count()===0,ad+': izin kayıtlıyken kutu çıktı');
        const sec=c?await kapat(r,ok,ad):null;
        if(c&&suruyor(r,ok,ad,bas,sec)){
          await coz(r,ok,ad,bas);
          ok(acik(r,bas).length===0,ad+': Kapalı seçildikten sonra yeniden yüklemede setEnabled(true) çağrıldı ('+acik(r,bas).length+')');
          ok(verildi(r,bas).length===0,ad+': Kapalı seçildikten sonra yeniden yüklemede setConsent GRANTED çağrıldı');
        }
        if(sec)ok(await bekleKosul(async()=>await sec.getByRole('option',{name:D.kapali,selected:true}).count()===1,3000),ad+': seçici Kapalı göstermiyor');
      }
    }finally{await bitir(r,ok,ad)}
  }
  // R3: kontrol
  {
    const ad='R3 dokunmadan izin',r=await kur(br,B,opt,'elde');
    try{
      if(await izinVer(r,ok,ad)){
        await cagrildi(r,ok,ad,0);
        // Çözülmeden önce çağrı gelebileceği süre (sayfanın saatiyle 3 sn) izlenir, sonra bırakılır
        await surdu(r,ok,ad,0);
        await yerlesince(()=>faCagri(r).length,3000,500);
        await coz(r,ok,ad,0);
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
        ok(await bekleKosul(()=>isaretSay(r,'baslatSonrasi')>=1,20000),ad+': ölçülemedi: retten sonra sayfa 1 sn yaşamadı');
        await yerlesince(()=>faCagri(r).length,3000,700);
        ok(faCagri(r).length===0,ad+': baslat reddedildi ama FirebaseAnalytics çağrıldı: '+faCagri(r).map(x=>x.ad).join(','));
      }
    }finally{await bitir(r,ok,ad)}
  }
};
