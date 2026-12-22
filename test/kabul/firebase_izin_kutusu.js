// Kabul testi: Google Analytics izin kutusu, ikinci bozma turu bulguları (koddan önce, istenen davranıştan yazıldı).
// Sahte Capacitor + FirebaseAnalytics + SplashScreen (context.addInitScript); uygulama içine bakılmaz (evaluate yok).
//  Y2. Kutunun iki düğmesi (tr "İzin ver"/"İzin verme", en "Allow"/"Don't allow") kaydırmadan, dikdörtgenleri tamamen görüntü
//      alanı içinde ve dokunulabilir (tıklama denemesi: başka öğe üstünü örtmüyor): 160x284 (320x568 @2,0 öykünmesi), 246x437
//      (@1,3), 320x568, 568x320 yatay; tr ve en. (Yazı kırpılması scrollWidth ister: evaluate yasağı yüzünden denetlenemez;
//      yerine düğme dikdörtgeninin kutu içinde kalması ve yazının görünür olması denetlenir.)
//  Y3. Kutu açıkken Esc: kutu açık kalır, odak kutunun içinde, Tab×5 sonra hâlâ içinde. Senaryo A: kutu gelmeden Profilim >
//      bir (i) bilgi sayfası açılır (sayfanın saati durdurulur, kutu ancak sayfa açıldıktan sonra gelebilir), kutu gelince Esc, Tab×5. Senaryo B: yalnız Esc + Tab×5.
//  Y5. Kutu metni kaba konumdan söz eder (tr /konum/, en /location/).
//  B1. Uygulamada Profilim > "Gizlilik: Fotoğrafınıza ne oluyor?" içinde "yalnızca günlük toplamlar"/"only daily totals" YOK;
//      tarayıcıda eskisi gibi VAR.
const {ac,gorunur,yerlesince}=require('./_ortak.js');
const DIL={
  tr:{loc:'tr-TR',profil:'Profilim',izin:'İzin ver',verme:'İzin verme',konum:/konum/i,anonim:'Anonim Kullanım Sayımı',bilgi:'Anonim Kullanım Sayımı hakkında bilgi',
    gizBaslik:'Gizlilik: Fotoğrafınıza ne oluyor?',gunluk:/yalnızca günlük toplamlar/i},
  en:{loc:'en-US',profil:'My Profile',izin:'Allow',verme:"Don't allow",konum:/location/i,bilgi:'About Anonymous Usage Count',
    gizBaslik:'Privacy: What happens to your photo?',gunluk:/only daily totals/i},
};
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
async function bekleKosul(f,ms){const son=Date.now()+(ms||8000);while(Date.now()<son){if(await f())return true;await bekle(100)}return false}
async function kur(br,B,opt,d,mod,viewport,saatDur){
  const ctx=await br.newContext({...opt,locale:d.loc,...(viewport?{viewport}:{})});
  if(mod!=='yok')await ctx.addInitScript(()=>{
    const f=()=>()=>Promise.resolve({});const P={};
    ['setEnabled','logEvent','setCurrentScreen','setUserId','setUserProperty','resetAnalyticsData','setCollectionEnabled'].forEach(a=>{P[a]=f()});
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{FirebaseAnalytics:P,SplashScreen:{hide:()=>Promise.resolve({}),show:()=>Promise.resolve({})}}};
  });
  if(saatDur){const t=Date.now();await ctx.clock.install({time:t});await ctx.clock.pauseAt(t+1000)}   // sayfanın zamanlayıcıları clock.resume'a dek işlemez
  const r=await ac(ctx,B+'ocr.html');
  return {ctx,p:r.p,errs:r.errs,d};
}
const kutu=r=>r.p.getByRole('dialog').filter({hasText:'Google Analytics'});
async function bitir(r,ok,ad){ok(r.errs.length===0,ad+': sayfa hatası: '+r.errs.join(' | '));await r.ctx.close()}
// Dokunulabilir mi: deneme tıklaması. Hüküm süreden değil, Playwright'ın bildirdiği engelden verilir (art arda iki denemede). 22.12.2026:
// yalnız 3 sn'lik zaman aşımına bakılırken, yavaş makinede örtülmeyen düğme (günlükte "visible, enabled and stable") "örtülü" sayılıyordu.
// Döner: '' (dokunulur) | engelin adı | 'ölçülemedi'
async function dokunmaEngeli(dg){
  let once='';
  for(const son=Date.now()+20000;Date.now()<son;){
    try{await dg.click({trial:true,timeout:3000});return ''}
    catch(e){const m=/intercepts pointer events|element is not enabled|element is not visible|outside of the viewport/.exec(e.message),n=m?m[0]:'';if(n&&once)return n;once=n}
  }
  return 'ölçülemedi';
}
const odakIcinde=r=>kutu(r).locator(':focus').count();

module.exports=async({br,B,opt,ok})=>{
  // Y2 + Y5: görüntü alanları
  const ALANLAR=[[160,284],[246,437],[320,568],[568,320]];
  for(const k of ['tr','en']){
    for(const [w,h] of ALANLAR){
      const d=DIL[k],ad='Y2 '+k.toUpperCase()+' '+w+'x'+h,r=await kur(br,B,opt,d,'ok',{width:w,height:h});
      try{
        if(!await gorunur(kutu(r),12000)){ok(false,ad+': izin kutusu görünmedi');continue}
        for(const adi of [d.izin,d.verme]){
          const dg=kutu(r).getByRole('button',{name:adi,exact:true});
          const kt=await dg.boundingBox(),kk=await kutu(r).boundingBox();
          if(!kt){ok(false,ad+': "'+adi+'" düğmesi dikdörtgeni yok');continue}
          ok(kt.x>=0&&kt.y>=0&&kt.x+kt.width<=w+0.5&&kt.y+kt.height<=h+0.5,
            ad+': "'+adi+'" kaydırmadan görüntü alanı içinde değil: '+JSON.stringify(kt));
          ok(kk&&kt.x>=kk.x-0.5&&kt.x+kt.width<=kk.x+kk.width+0.5,ad+': "'+adi+'" kutunun yanından taşıyor');
          // dokunulabilir: deneme tıklaması (kaydırma gerekirse de eylem başarısız sayılmaz; üstünü örten öğe varsa engel bildirilir)
          const engel=await dokunmaEngeli(dg);
          ok(engel==='',ad+': "'+adi+'" '+(engel==='ölçülemedi'?'ölçülemedi: deneme tıklaması 20 sn içinde ne tamamlandı ne engel bildirdi':'dokunulamıyor (başka öğe örtüyor ya da etkin değil: '+engel+')'));
        }
        if(k==='tr'||w===320)ok(await gorunur(kutu(r).getByText(d.konum).first(),3000),ad+': kutu metni kaba konumdan söz etmiyor (Y5)');
      }finally{await bitir(r,ok,ad)}
    }
  }

  // Y3 senaryo B: Esc + Tab×5
  for(const k of ['tr','en']){
    const d=DIL[k],ad='Y3B '+k.toUpperCase(),r=await kur(br,B,opt,d,'ok');
    try{
      if(!await gorunur(kutu(r),12000)){ok(false,ad+': izin kutusu görünmedi');continue}
      await r.p.keyboard.press('Escape');
      ok(await gorunur(kutu(r),2000),ad+': Esc kutuyu kapattı (kapanmamalı)');
      ok(await bekleKosul(async()=>await odakIcinde(r)>=1,3000),ad+': Esc sonrası odak kutunun içinde değil');
      for(let i=1;i<=5;i++){
        await r.p.keyboard.press('Tab');
        ok(await bekleKosul(async()=>await odakIcinde(r)>=1,3000),ad+': Tab '+i+' sonrası odak kutudan çıktı');
      }
      ok(await gorunur(kutu(r),1000),ad+': kutu Tab/Esc sonrası kapandı');
    }finally{await bitir(r,ok,ad)}
  }
  // Y3 senaryo A: kutu gelmeden (i) bilgi sayfası açılır; kutu gelince Esc, Tab×5
  {
    const d=DIL.tr,ad='Y3A',r=await kur(br,B,opt,d,'ok',null,true);
    try{
      await r.p.getByRole('link',{name:d.profil}).first().click();
      await r.p.getByRole('button',{name:d.bilgi,exact:true}).first().click();
      ok(await gorunur(r.p.getByRole('dialog').filter({hasText:d.anonim}),5000)&&await kutu(r).count()===0,ad+': ölçülemedi: kutu gelmeden bilgi sayfası açılmadı');
      await r.ctx.clock.resume();
      if(!await gorunur(kutu(r),12000)){ok(false,ad+': izin kutusu görünmedi');}
      else{
        await r.p.keyboard.press('Escape');
        ok(await gorunur(kutu(r),2000),ad+': Esc kutuyu kapattı (kapanmamalı)');
        ok(await bekleKosul(async()=>await odakIcinde(r)>=1,3000),ad+': Esc sonrası odak kutunun içinde değil');
        for(let i=1;i<=5;i++){
          await r.p.keyboard.press('Tab');
          ok(await bekleKosul(async()=>await odakIcinde(r)>=1,3000),ad+': Tab '+i+' sonrası odak kutudan çıktı (arkadaki öğeler etkin)');
        }
      }
    }finally{await bitir(r,ok,ad)}
  }

  // B1: gizlilik listesinde "yalnızca günlük toplamlar" uygulamada yok, tarayıcıda var
  for(const k of ['tr','en']){
    for(const mod of ['ok','yok']){
      const d=DIL[k],ad='B1 '+k.toUpperCase()+(mod==='ok'?' uygulama':' web'),r=await kur(br,B,opt,d,mod);
      try{
        if(mod==='ok'&&await gorunur(kutu(r),8000))await kutu(r).getByRole('button',{name:d.verme,exact:true}).click();
        await r.p.getByRole('link',{name:d.profil}).first().click();
        const bas=r.p.getByText(d.gizBaslik).first();
        ok(await gorunur(bas,8000),ad+': gizlilik bölümü görünmüyor');
        await bas.click();
        const n=await yerlesince(()=>r.p.getByText(d.gunluk).count(),3000,500);
        if(mod==='ok')ok(n===0,ad+': uygulamada "'+d.gunluk+'" ifadesi hâlâ var ('+n+')');
        else ok(n>=1,ad+': web gizlilik listesinde "'+d.gunluk+'" ifadesi yok');
      }finally{await bitir(r,ok,ad)}
    }
  }
};
