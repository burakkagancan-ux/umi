// Kabul testi: iOS uygulamasında Firebase/Google Analytics, İZİNLE (kullanıcı kararı 17.12.2026: ilk açılışta sorulur, izin
// verilene dek kapalı). Koddan önce, istenen davranıştan yazıldı. Sahte Capacitor kabuğu context.addInitScript ile kurulur;
// eklenti çağrıları context.exposeBinding ile Node tarafına yazılır (sayfanın içine evaluate ile bakılmaz).
//  A1. Boş depoyla ilk açılışta (her sayfa) iletişim kutusu (dialog): "Google Analytics" geçer; tr "İzin ver"/"İzin verme",
//      en "Allow"/"Don't allow". Yanıt verilmeden setEnabled(true), logEvent, setCurrentScreen hiç yok.
//  A2. "İzin ver": kutu kapanır, setEnabled(true) ve sayfa adıyla setCurrentScreen bir kez; fotoğraf taramasında logEvent "tarama"
//      {tur, kaynak:"foto"} (uygulamada örnek düğmesi yok: tarama "Galeriden" + Worker okuma taklidiyle yapılır); yeniden yüklemede kutu yok, açılışta setEnabled(true) + setCurrentScreen.
//  A3. "İzin verme": kutu kapanır; setEnabled(true)/logEvent/setCurrentScreen yok; yeniden yüklemede kutu yok; tarama logEvent yok.
//  A4. Profilim > Ayarlar'da yalnız uygulamada "Google Analytics" seçicisi (Açık/Kapalı) verilen yanıtı gösterir; Kapalı:
//      setEnabled(false)+resetAnalyticsData, tarama logEvent yok, yenilemede Kapalı kalır, setEnabled(true) yok; Açık:
//      setEnabled(true). (i) açıklaması reklam kimliği gönderilmediğini söyler.
//  A5. "Anonim Kullanım Sayımı" eskisi gibi, Firebase'i etkilemez; (i) açıklaması uygulamada da Google Analytics'ten söz etmez.
//  A6. navigator.globalPrivacyControl true: uygulamada kutu yok, setEnabled(true) hiç yok.
//  A7. Depo yazımı başarısızken Kapalı seçilince sonraki sayfa açılışında setEnabled(true) çağrılmaz.
//  A8. Profilim "Gizlilik: Fotoğrafınıza ne oluyor?" bölümü uygulamada "Google Analytics" der, "izleme aracı kullanmaz" demez;
//      tarayıcıda eskisi gibi.
//  A9. Tarayıcıda: kutu yok, "Google Analytics" ayarı yok, hata yok.
//  A10. Eklenti sözleri reddedilse de pageerror yok.
// Ortak kural: olay adları yalnız tarama, okuma_suresi, barkod_sonuc, screen_view; parametre değerleri <=30 karakter, okunan
// metinden/ürün/barkoddan parça yok; setUserId hiç yok.
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const DIL={
  tr:{loc:'tr-TR',profil:'Profilim',etiketOku:'Etiket Oku',anonim:'Anonim Kullanım Sayımı',acik:'Açık',kapali:'Kapalı',ornek:'Örnek metin dene',galeri:'Galeriden',
    izin:'İzin ver',verme:'İzin verme',ga:'Google Analytics',gaBilgi:'Google Analytics hakkında bilgi',anonimBilgi:'Anonim Kullanım Sayımı hakkında bilgi',
    reklam:/reklam kimliğ/i,gizBaslik:'Gizlilik: Fotoğrafınıza ne oluyor?',gizPar:/Uygulama üyelik istemez/,gizEski:/izleme aracı kullanmaz/,
    tur:{gida:'Gıda',koz:'Kozmetik',tem:'Temizlik'}},
  en:{loc:'en-US',profil:'My Profile',etiketOku:'Read Label',anonim:'Anonymous Usage Count',acik:'On',kapali:'Off',ornek:'Try sample text',galeri:'From gallery',
    izin:'Allow',verme:"Don't allow",ga:'Google Analytics',gaBilgi:'About Google Analytics',anonimBilgi:'About Anonymous Usage Count',
    reklam:/advertising ID/i,gizBaslik:'Privacy: What happens to your photo?',gizPar:/does not require an account/,gizEski:/uses no advertising or tracking tools/,
    tur:{gida:'Food',koz:'Cosmetics',tem:'Cleaning'}},
};
const OLAYLAR=['tarama','okuma_suresi','barkod_sonuc','screen_view'];
const SAYFA={'ocr.html':'etiket_oku','index.html':'liste','ansiklopedi.html':'ansiklopedi','yontem.html':'yontem'};
const YASAK_DEGER=/DMDM|HYDANTOIN|şeker|buğday|wheat|sugar|tartrazin|\d{8,}/i;
// Fotoğraf taramasının Worker'dan dönen metni (tür başına); YASAK_DEGER'deki parçaları taşır ki olaya sızma görülsün
const METIN={gida:'İçindekiler: Buğday unu, şeker, E102 (tartrazin), tuz.',koz:'Ingredients: Aqua, Glycerin, DMDM Hydantoin, Parfum.',
  tem:'İçindekiler: %5-15 anyonik yüzey aktif madde, parfüm, DMDM Hydantoin.'};
const png=()=>Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
async function bekleKosul(f,ms){const son=Date.now()+(ms||8000);while(Date.now()<son){if(await f())return true;await bekle(100)}return false}

// mod: 'yok' (tarayıcı), 'ok', 'reddet' (her eklenti sözü reddedilir). s: {gpc, sayfa}
async function kur(br,B,opt,d,mod,s){
  s=s||{};
  const ctx=await br.newContext({...opt,locale:d.loc});
  const kayit=[],omur=[];   // omur: 'yuklendi' (load) | 'yasadi' (load'dan sayfanın saatiyle 3 sn sonra)
  await ctx.exposeBinding('sayfaIz',(src,x)=>{omur.push(x)});
  await ctx.addInitScript(()=>{addEventListener('load',()=>{window.sayfaIz('yuklendi');setTimeout(()=>window.sayfaIz('yasadi'),3000)})});
  if(s.gpc)await ctx.addInitScript(()=>{Object.defineProperty(navigator,'globalPrivacyControl',{value:true,configurable:true})});
  if(mod!=='yok'){
    await ctx.exposeBinding('faKayit',(src,ad,json)=>{kayit.push({ad,arg:JSON.parse(json||'null')})});
    await ctx.addInitScript(m=>{
      const f=ad=>a=>{const q=window.faKayit(ad,JSON.stringify(a===undefined?null:a));
        return m==='reddet'?q.then(()=>{throw new Error('eklenti reddetti: '+ad)}):q.then(()=>({}))};
      const P={};['setEnabled','logEvent','setCurrentScreen','setUserId','setUserProperty','resetAnalyticsData','setCollectionEnabled']
        .forEach(ad=>{P[ad]=f(ad)});
      window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{FirebaseAnalytics:P,
        SplashScreen:{hide:()=>m==='reddet'?Promise.reject(new Error('splash')):Promise.resolve({}),show:()=>Promise.resolve({})}}};
    },mod);
  }
  const sf=s.sayfa||'ocr.html';
  const r=await ac(ctx,B+sf+(sf==='ocr.html'?'?ornek=1':''));
  const o={ctx,p:r.p,errs:r.errs,kayit,omur,d,uygulama:mod!=='yok',ocr:0,metin:''};
  if(o.uygulama)await o.p.route(/inapp-ocr-[^/]*\.workers\.dev/,q=>{
    const rq=q.request();
    if(rq.method()==='POST'&&/"image"/.test(rq.postData()||'')){o.ocr++;
      return q.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({text:o.metin})})}
    return q.abort();
  });
  return o;
}
const say=(r,ad)=>r.kayit.filter(x=>x.ad===ad);
const acikSay=r=>say(r,'setEnabled').filter(x=>x.arg&&x.arg.enabled===true).length;
const kapaliSay=r=>say(r,'setEnabled').filter(x=>x.arg&&x.arg.enabled===false).length;
const olayAd=x=>(x.arg&&(x.arg.name||x.arg.eventName))||'';
const olayPr=x=>(x.arg&&(x.arg.params||x.arg.parameters))||{};
const taramalar=r=>say(r,'logEvent').filter(x=>olayAd(x)==='tarama');
const kutu=r=>r.p.getByRole('dialog').filter({hasText:'Google Analytics'});
async function bitir(r,ok,ad){ok(r.errs.length===0,ad+': sayfa hatası: '+r.errs.join(' | '));await r.ctx.close()}
const gec=async(r)=>{await r.p.waitForLoadState('networkidle')};

// Kutunun görünmesini bekler
async function kutuGor(r,ok,ad){
  const g=await gorunur(kutu(r),12000);
  ok(g,ad+': "Google Analytics" iletişim kutusu (role=dialog) görünmedi');
  return g;
}
// Kutunun kapanmasını bekler
async function kutuKapan(r,ok,ad){
  ok(await bekleKosul(async()=>!(await kutu(r).first().isVisible()),8000),ad+': kutu yanıttan sonra kapanmadı');
}
// Kutu yok iddiası: kutu açılıştan yaklaşık 2 sn sonra çıktığından, son yüklenen sayfa 3 sn yaşadıktan sonra okunur (22.12.2026: yalnız
// sayım yerleşince okunurken kutunun çıkacağı bir sayfada bile olağan hızda 1220. ms'de "yok" deniyordu; kutu 2062. ms'de çıktı)
async function kutuYok(r,ok,ad){
  ok(await bekleKosul(()=>r.omur.includes('yuklendi')&&r.omur.lastIndexOf('yasadi')>r.omur.lastIndexOf('yuklendi'),20000),ad+': ölçülemedi: sayfa açılıştan sonra 3 sn yaşamadı');
  const n=await yerlesince(()=>kutu(r).count(),3500,500);
  ok(n===0,ad+': kutu çıkmamalıydı');
}
async function yanit(r,ok,ad,izin){
  if(!await kutuGor(r,ok,ad))return false;
  await kutu(r).getByRole('button',{name:izin?r.d.izin:r.d.verme,exact:true}).click();
  await kutuKapan(r,ok,ad);return true;
}
async function profilAc(r){await r.p.getByRole('link',{name:r.d.profil}).first().click()}
async function okuyaDon(r){await r.p.getByRole('link',{name:r.d.etiketOku}).first().click()}
async function secici(r,ok,ad,adi,exact){
  await profilAc(r);
  const sec=r.p.getByRole('combobox',{name:adi,exact:!!exact});
  ok(await gorunur(sec,8000),ad+': "'+adi+'" seçicisi görünmüyor');
  return sec.first();
}
async function sec(r,ok,ad,adi,etiket,exact){const c=await secici(r,ok,ad,adi,exact);await c.selectOption({label:etiket})}
async function tara(r,ok,ad,tur){
  await r.p.getByRole('radio',{name:r.d.tur[tur],exact:true}).click();
  r.metin=METIN[tur];const once=r.ocr;
  const fc=r.p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});
  await r.p.getByText(r.d.galeri,{exact:true}).first().click();
  await (await fc).setFiles({name:'icerik.png',mimeType:'image/png',buffer:png()});
  const g=await bekleKosul(()=>r.ocr>once,10000)&&await gorunur(r.p.getByText('Özet',{exact:true}),10000);
  ok(g,ad+': fotoğraf taraması sonucu ("Özet") görünmedi (okuma isteği '+(r.ocr-once)+')');return g;
}
async function bilgiMetni(r,ok,ad,dugme){
  await profilAc(r);
  const dg=r.p.getByRole('button',{name:dugme,exact:true});
  ok(await gorunur(dg,8000),ad+': "'+dugme+'" düğmesi görünmüyor');
  await dg.first().click();
  const dlg=r.p.getByRole('dialog');
  ok(await gorunur(dlg,5000),ad+': açıklama kutusu açılmadı');
  return yerlesince(()=>dlg.last().innerText());
}
function olayDenetle(r,ok,ad){
  say(r,'logEvent').forEach(x=>{
    ok(OLAYLAR.includes(olayAd(x)),ad+': izin verilmeyen olay adı "'+olayAd(x)+'"');
    Object.entries(olayPr(x)).forEach(([k,v])=>{
      const s=String(v);
      ok(s.length<=30,ad+': "'+k+'" parametresi 30 karakterden uzun: '+s.slice(0,60));
      ok(!YASAK_DEGER.test(s),ad+': "'+k+'" parametresi metinden/ürün/barkoddan parça taşıyor: '+s);
    });
  });
  ok(say(r,'setUserId').length===0,ad+': setUserId çağrıldı');
}
// Üç türde fotoğraf taraması: her biri logEvent "tarama" {tur, kaynak:"foto"}
async function taramaOlaylari(r,ok,ad){
  let n=0;
  for(const tur of ['gida','koz','tem']){
    if(!await tara(r,ok,ad+' '+tur,tur))continue;n++;
    ok(await bekleKosul(()=>taramalar(r).length>=n,8000),ad+' '+tur+': tarama sonuçlandı ama logEvent "tarama" çağrılmadı');
    const son=taramalar(r)[n-1];
    if(son){const pr=olayPr(son);
      ok(pr.tur===tur&&pr.kaynak==='foto',ad+': tur "'+tur+'", kaynak "foto" bekleniyordu: '+JSON.stringify(pr));
      ok(Object.keys(pr).every(a=>['tur','kaynak'].includes(a)),ad+': parametreler yalnız tur ve kaynak: '+Object.keys(pr).join(','));}
  }
}
// Yeniden yükleme sonrası: kayıt sayacı geçişinden bu yana
async function yenile(r){await r.p.reload();await gec(r)}

module.exports=async({br,B,opt,ok})=>{
  // A9 + K1: tarayıcı: kutu yok, GA ayarı yok, hata yok, Anonim açıklaması Google'sız
  for(const k of ['tr','en']){
    const d=DIL[k],ad='A9 web '+k.toUpperCase(),r=await kur(br,B,opt,d,'yok');
    try{
      ok(await gorunur(r.p.getByRole('button',{name:d.ornek}),8000),ad+': örnek düğmesi görünmüyor');
      await kutuYok(r,ok,ad);
      const m=await bilgiMetni(r,ok,ad,d.anonimBilgi);
      ok(m.includes(d.anonim),ad+': açıklama metni boş/yanlış: '+m.slice(0,80));
      ok(!/firebase|google|analytics/i.test(m),ad+': web açıklaması Google/Firebase/Analytics diyor: '+m.slice(0,200));
      await r.p.keyboard.press('Escape');
      await profilAc(r);
      ok(await r.p.getByRole('combobox',{name:d.ga}).count()===0,ad+': tarayıcıda "Google Analytics" ayarı görünüyor');
    }finally{await bitir(r,ok,ad)}
  }

  // A1: ilk açılışta kutu, her sayfa (tr) ve ocr (en); yanıtsızken hiçbir şey gitmez
  for(const [k,sayfa] of [...Object.keys(SAYFA).map(s=>['tr',s]),['en','ocr.html']]){
    const d=DIL[k],ad='A1 '+k.toUpperCase()+' '+sayfa,r=await kur(br,B,opt,d,'ok',{sayfa});
    try{
      if(await kutuGor(r,ok,ad)){
        const kt=kutu(r);
        ok(await gorunur(kt.getByRole('button',{name:d.izin,exact:true}),3000),ad+': "'+d.izin+'" düğmesi yok');
        ok(await gorunur(kt.getByRole('button',{name:d.verme,exact:true}),3000),ad+': "'+d.verme+'" düğmesi yok');
        ok(await gorunur(kt.getByText(/Google Analytics/).first(),3000),ad+': kutuda "Google Analytics" yazmıyor');
        const toplam=await yerlesince(()=>acikSay(r)+say(r,'logEvent').length+say(r,'setCurrentScreen').length,3000,500);
        ok(toplam===0,ad+': yanıt verilmeden setEnabled(true)/logEvent/setCurrentScreen çağrıldı ('+toplam+')');
      }
    }finally{await bitir(r,ok,ad)}
  }

  // A2: İzin ver, her sayfa: setEnabled(true) + setCurrentScreen bir kez; yenilemede kutu yok, yine ikisi
  for(const [sayfa,ekran] of Object.entries(SAYFA)){
    const d=DIL.tr,ad='A2 '+sayfa,r=await kur(br,B,opt,d,'ok',{sayfa});
    try{
      if(await yanit(r,ok,ad,true)){
        ok(await bekleKosul(()=>acikSay(r)>=1&&say(r,'setCurrentScreen').length>=1,8000),ad+': izinden sonra setEnabled(true)/setCurrentScreen çağrılmadı');
        const n=await yerlesince(()=>say(r,'setCurrentScreen').length,3000,500);
        ok(n===1,ad+': setCurrentScreen '+n+' kez (1 bekleniyordu)');
        const a=say(r,'setCurrentScreen')[0];
        ok(a&&a.arg&&a.arg.screenName===ekran,ad+': screenName "'+ekran+'" bekleniyordu: '+JSON.stringify(a&&a.arg));
        if(sayfa==='ocr.html'){await taramaOlaylari(r,ok,ad);olayDenetle(r,ok,ad)}
        const e0=acikSay(r),c0=say(r,'setCurrentScreen').length;
        await yenile(r);
        ok(await bekleKosul(()=>acikSay(r)>e0&&say(r,'setCurrentScreen').length>c0,8000),ad+': yenilemede setEnabled(true)/setCurrentScreen çağrılmadı');
        const n2=await yerlesince(()=>say(r,'setCurrentScreen').length-c0,3000,500);
        ok(n2===1,ad+': yenilemede setCurrentScreen '+n2+' kez (1 bekleniyordu)');
        await kutuYok(r,ok,ad+' yenileme');
      }
    }finally{await bitir(r,ok,ad)}
  }

  // A3: İzin verme: hiçbir şey gitmez; yenilemede kutu yok; tarama logEvent yok
  {
    const d=DIL.tr,ad='A3 izin verme',r=await kur(br,B,opt,d,'ok');
    try{
      if(await yanit(r,ok,ad,false)){
        const t=await yerlesince(()=>acikSay(r)+say(r,'logEvent').length+say(r,'setCurrentScreen').length,3000,500);
        ok(t===0,ad+': izin verilmedi ama setEnabled(true)/logEvent/setCurrentScreen çağrıldı');
        await yenile(r);
        await kutuYok(r,ok,ad+' yenileme');
        if(await tara(r,ok,ad,'gida')){
          const l=await yerlesince(()=>say(r,'logEvent').length+acikSay(r)+say(r,'setCurrentScreen').length,3500,500);
          ok(l===0,ad+': izin yokken tarama/yenileme sonrası çağrı var ('+l+')');
        }
      }
    }finally{await bitir(r,ok,ad)}
  }

  // A4: Google Analytics ayarı (tr ve en gösterim; tr tam akış)
  for(const k of ['tr','en']){
    const d=DIL[k],ad='A4 '+k.toUpperCase(),r=await kur(br,B,opt,d,'ok');
    try{
      if(await yanit(r,ok,ad,true)){
        ok(await bekleKosul(()=>acikSay(r)>=1,8000),ad+': izinden sonra setEnabled(true) yok');
        const c=await secici(r,ok,ad,d.ga,true);
        ok(await bekleKosul(async()=>await c.getByRole('option',{name:d.acik,selected:true}).count()===1,5000),ad+': seçici verilen yanıtı ("'+d.acik+'") göstermiyor');
        if(k==='tr'){
          const k0=kapaliSay(r),r0=say(r,'resetAnalyticsData').length;
          await c.selectOption({label:d.kapali});
          ok(await bekleKosul(()=>kapaliSay(r)>k0,8000),ad+': Kapalı seçilince setEnabled(false) yok');
          ok(await bekleKosul(()=>say(r,'resetAnalyticsData').length>r0,8000),ad+': Kapalı seçilince resetAnalyticsData yok');
          await okuyaDon(r);
          const l0=say(r,'logEvent').length;
          if(await tara(r,ok,ad+' kapalı','gida')){
            const n=await yerlesince(()=>say(r,'logEvent').length,3500,500);
            ok(n===l0,ad+': Kapalıyken logEvent çağrıldı');
          }
          const e0=acikSay(r),s0=say(r,'setCurrentScreen').length;
          await yenile(r);
          const t=await yerlesince(()=>(acikSay(r)-e0)+(say(r,'setCurrentScreen').length-s0)+(say(r,'logEvent').length-l0),3500,500);
          ok(t===0,ad+': yenilemede Kapalıyken setEnabled(true)/setCurrentScreen/logEvent çağrıldı');
          await kutuYok(r,ok,ad+' yenileme');
          const c2=await secici(r,ok,ad,d.ga,true);
          ok(await bekleKosul(async()=>await c2.getByRole('option',{name:d.kapali,selected:true}).count()===1,5000),ad+': yenilemeden sonra seçici Kapalı göstermiyor');
          const e1=acikSay(r);
          await c2.selectOption({label:d.acik});
          ok(await bekleKosul(()=>acikSay(r)>e1,8000),ad+': Açık seçilince setEnabled(true) yok');
          await okuyaDon(r);
          if(await tara(r,ok,ad+' açık','tem')){
            ok(await bekleKosul(()=>taramalar(r).length>l0&&taramalar(r).length>=1,8000),ad+': Açıkken tarama logEvent üretmedi');
            const son=taramalar(r).pop(),pr=son?olayPr(son):{};
            ok(pr.tur==='tem'&&pr.kaynak==='foto',ad+': tur "tem", kaynak "foto" bekleniyordu: '+JSON.stringify(pr));
          }
          olayDenetle(r,ok,ad);
        }
        const m=await bilgiMetni(r,ok,ad,d.gaBilgi);
        ok(/Google Analytics/.test(m),ad+': (i) açıklaması "Google Analytics" demiyor: '+m.slice(0,200));
        ok(d.reklam.test(m),ad+': (i) açıklaması reklam kimliği gönderilmediğini söylemiyor: '+m.slice(0,300));
      }
    }finally{await bitir(r,ok,ad)}
  }

  // A5: Anonim Kullanım Sayımı eskisi gibi, Firebase'i etkilemez; açıklaması uygulamada da Google'sız
  for(const k of ['tr','en']){
    const d=DIL[k],ad='A5 '+k.toUpperCase(),r=await kur(br,B,opt,d,'ok');
    try{
      if(await yanit(r,ok,ad,true)){
        ok(await bekleKosul(()=>acikSay(r)>=1,8000),ad+': izinden sonra setEnabled(true) yok');
        const m=await bilgiMetni(r,ok,ad,d.anonimBilgi);
        ok(m.includes(d.anonim),ad+': açıklama metni boş/yanlış: '+m.slice(0,80));
        ok(!/firebase|google|analytics/i.test(m),ad+': Anonim sayım açıklaması uygulamada Google/Analytics diyor: '+m.slice(0,300));
        await r.p.keyboard.press('Escape');
        if(k==='tr'){
          const s0=kapaliSay(r),r0=say(r,'resetAnalyticsData').length;   // yalnız kapatan çağrılar sayılır: "Etiket Oku" tam sayfa yüklemesi izin varsa setEnabled(true)+setCurrentScreen getirir
          await sec(r,ok,ad,d.anonim,d.kapali,true);
          await okuyaDon(r);
          if(await tara(r,ok,ad+' anonim kapalı','koz')){
            ok(await bekleKosul(()=>taramalar(r).length>=1,8000),ad+': Anonim sayım Kapalıyken Firebase taraması durdu (etkilememeliydi)');
            const t=await yerlesince(()=>kapaliSay(r)-s0+say(r,'resetAnalyticsData').length-r0,3000,500);
            ok(t===0,ad+': Anonim sayım Kapalı Firebase\'i kapattı/sıfırladı (setEnabled(false)/resetAnalyticsData)');
          }
        }
      }
    }finally{await bitir(r,ok,ad)}
  }

  // A6: gizlilik sinyali: uygulamada kutu yok, setEnabled(true) hiç yok
  {
    const d=DIL.tr,ad='A6 GPC',r=await kur(br,B,opt,d,'ok',{gpc:true});
    try{
      ok(await gorunur(r.p.getByText(d.galeri,{exact:true}),8000),ad+': sayfa açılmadı');
      await kutuYok(r,ok,ad);
      await tara(r,ok,ad,'gida');
      const t=await yerlesince(()=>acikSay(r)+say(r,'logEvent').length+say(r,'setCurrentScreen').length,3500,500);
      ok(t===0,ad+': gizlilik sinyaliyle setEnabled(true)/logEvent/setCurrentScreen çağrıldı ('+t+')');
    }finally{await bitir(r,ok,ad)}
  }

  // A7: depo yazımı bozukken Kapalı seçilince sonraki açılışta setEnabled(true) yok
  {
    const d=DIL.tr,ad='A7 bozuk depo',r=await kur(br,B,opt,d,'ok');
    try{
      if(await yanit(r,ok,ad,true)){
        ok(await bekleKosul(()=>acikSay(r)>=1,8000),ad+': izinden sonra setEnabled(true) yok');
        await r.ctx.addInitScript(()=>{Storage.prototype.setItem=function(){throw new Error('kota doldu')}});
        await r.p.goto(B+'ocr.html?ornek=1');await gec(r);
        ok(await bekleKosul(()=>acikSay(r)>=2,8000),ad+': izinli açılışta setEnabled(true) yok');
        const k0=kapaliSay(r);
        await sec(r,ok,ad,d.ga,d.kapali,true);
        ok(await bekleKosul(()=>kapaliSay(r)>k0,8000),ad+': Kapalı seçilince setEnabled(false) yok');
        const e0=acikSay(r),s0=say(r,'setCurrentScreen').length,l0=say(r,'logEvent').length;
        await r.p.goto(B+'ansiklopedi.html');await gec(r);
        const t=await yerlesince(()=>(acikSay(r)-e0)+(say(r,'setCurrentScreen').length-s0)+(say(r,'logEvent').length-l0),3500,500);
        ok(t===0,ad+': depo yazılamadığı için Kapalı kaydedilemedi ama yeni açılışta Google Analytics yeniden açıldı ('+t+')');
      }
    }finally{await bitir(r,ok,ad)}
  }

  // A8: gizlilik bölümü
  for(const k of ['tr','en']){
    for(const mod of ['ok','yok']){
      const d=DIL[k],ad='A8 '+k.toUpperCase()+(mod==='ok'?' uygulama':' web'),r=await kur(br,B,opt,d,mod);
      try{
        // Uygulamada kutu yanıtlanmadan sayfaya dokunulamaz; yavaş makinede kutu tıklamalardan önce çıkıyordu
        if(mod==='ok'&&!await yanit(r,ok,ad,false))continue;
        await profilAc(r);
        const bas=r.p.getByText(d.gizBaslik).first();
        ok(await gorunur(bas,8000),ad+': "'+d.gizBaslik+'" bölümü görünmüyor');
        await bas.click();
        const par=r.p.getByText(d.gizPar).first();
        if(await gorunur(par,5000)){
          const m=await par.innerText();
          if(mod==='ok'){
            ok(/Google Analytics/.test(m),ad+': gizlilik metni "Google Analytics" demiyor: '+m.slice(0,200));
            ok(!d.gizEski.test(m),ad+': gizlilik metni hâlâ "izleme aracı kullanmaz" diyor');
          }else{
            ok(d.gizEski.test(m),ad+': web gizlilik metni eskisi gibi değil: '+m.slice(0,200));
            ok(!/Google Analytics/.test(m),ad+': web gizlilik metni Google Analytics diyor');
          }
        }else ok(false,ad+': gizlilik paragrafı ("'+d.gizPar+'") görünmüyor');
      }finally{await bitir(r,ok,ad)}
    }
  }

  // A10: eklenti sözleri reddedilse de pageerror yok (kutu, ayar, sayfa geçişi)
  {
    const d=DIL.tr,ad='A10 reddeden eklenti',r=await kur(br,B,opt,d,'reddet');
    try{
      if(await yanit(r,ok,ad,true)){
        ok(await bekleKosul(()=>acikSay(r)>=1,8000),ad+': izinden sonra setEnabled(true) yok');
        if(await tara(r,ok,ad,'gida'))ok(await bekleKosul(()=>taramalar(r).length>=1,8000),ad+': tarama sonrası logEvent yok');
        const r0=say(r,'resetAnalyticsData').length;
        await sec(r,ok,ad,d.ga,d.kapali,true);
        ok(await bekleKosul(()=>say(r,'resetAnalyticsData').length>r0,8000),ad+': Kapalı seçilince resetAnalyticsData yok');
        await sec(r,ok,ad,d.ga,d.acik,true);
        await r.p.goto(B+'ansiklopedi.html');await gec(r);
        ok(await bekleKosul(()=>say(r,'setCurrentScreen').length>=1,8000),ad+': yeni sayfada setCurrentScreen yok');
      }
    }finally{await bitir(r,ok,ad)}
  }
};
