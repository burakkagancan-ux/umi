// Kabul testi: iOS uygulamasında Firebase Analytics (kullanıcıya görünen sözleşme; istenen davranıştan, koddan önce yazıldı).
// Sahte Capacitor kabuğu context.addInitScript ile kurulur; eklenti çağrıları context.exposeBinding ile Node tarafına yazılır
// (yerel_okuma.js ile aynı yol; sayfanın içine evaluate ile bakılmaz). Eklenti: window.Capacitor.Plugins.FirebaseAnalytics.
//  1. Kabukta (isNativePlatform() true + eklenti var) sayfa açılışında ölçüm Açıksa setEnabled({enabled:true}); Kapalıysa
//     setEnabled({enabled:false}) ve hiç logEvent yok.
//  2. Ayarlar'da "Anonim Kullanım Sayımı" Kapalı → setEnabled({enabled:false}) + resetAnalyticsData(); sonraki taramada logEvent yok.
//     Açık → setEnabled({enabled:true}).
//  3. Ayar açıkken tarama sonuçlanınca logEvent "tarama", parametreler yalnız {tur: gida|koz|tem, kaynak: foto|barkod|barkod_yok|ornek}
//     kısa kodları ("Örnek metin dene" ile yapılan tarama foto/barkod değildir: kaynak tam "ornek"); hiçbir parametre okunan metni/ürün adını/barkodu ya da 30 karakterden uzun değer taşımaz; olay adları yalnız
//     tarama, okuma_suresi, barkod_sonuc, screen_view; setUserId hiç çağrılmaz.
//  4. Her sayfa açılışında setCurrentScreen({screenName}) bir kez: ocr.html etiket_oku, index.html liste, ansiklopedi.html
//     ansiklopedi, yontem.html yontem.
//  5. Tarayıcıda (Capacitor yok) hata yok, davranış eskisi gibi; Ayarlar'daki (i) açıklaması Firebase/Google Analytics'ten söz
//     etmez. Uygulamada (sahte Capacitor) açıklama "Google Analytics" içerir (tr, en) ve reklam kimliği gönderilmediğini söyler.
//  6. Eklenti çağrıları reddedilen Promise döndürse de yakalanmamış hata (pageerror) olmaz.
// Kullanıcı yolu: Etiket Oku > tür seçimi > "Örnek metin dene"; Profilim > Anonim Kullanım Sayımı (Açık/Kapalı) ve (i) düğmesi.
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const DIL={
  tr:{loc:'tr-TR',profil:'Profilim',etiketOku:'Etiket Oku',olcum:'Anonim Kullanım Sayımı',acik:'Açık',kapali:'Kapalı',ornek:'Örnek metin dene',
    bilgi:'Anonim Kullanım Sayımı hakkında bilgi',reklam:/reklam kimliğ/i,
    tur:{gida:'Gıda',koz:'Kozmetik',tem:'Temizlik'}},
  en:{loc:'en-US',profil:'My Profile',etiketOku:'Read Label',olcum:'Anonymous Usage Count',acik:'On',kapali:'Off',ornek:'Try sample text',
    bilgi:'About Anonymous Usage Count',reklam:/advertising ID/i,
    tur:{gida:'Food',koz:'Cosmetics',tem:'Cleaning'}},
};
const OLAYLAR=['tarama','okuma_suresi','barkod_sonuc','screen_view'];
const SAYFA={'ocr.html':'etiket_oku','index.html':'liste','ansiklopedi.html':'ansiklopedi','yontem.html':'yontem'};
const YASAK_DEGER=/DMDM|HYDANTOIN|şeker|buğday|wheat|sugar|tartrazin|\d{8,}/i;   // örnek metinden ve barkoddan parça
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
async function bekleKosul(f,ms){const son=Date.now()+(ms||8000);while(Date.now()<son){if(await f())return true;await bekle(100)}return false}

// Sahte Capacitor kabuğu. mod: 'yok' (tarayıcı), 'ok', 'reddet' (her yöntem reddedilen Promise döndürür)
async function kur(br,B,opt,d,mod,sayfa){
  const ctx=await br.newContext({...opt,locale:d.loc});
  const kayit=[];   // {ad, arg}
  if(mod!=='yok'){
    await ctx.exposeBinding('faKayit',(src,ad,json)=>{kayit.push({ad,arg:JSON.parse(json||'null')})});
    await ctx.addInitScript(m=>{
      const f=ad=>a=>{const s=window.faKayit(ad,JSON.stringify(a===undefined?null:a));
        return m==='reddet'?s.then(()=>{throw new Error('eklenti reddetti: '+ad)}):s.then(()=>({}))};
      const P={};['setEnabled','logEvent','setCurrentScreen','setUserId','setUserProperty','resetAnalyticsData','setCollectionEnabled']
        .forEach(ad=>{P[ad]=f(ad)});
      window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{FirebaseAnalytics:P}};
    },mod);
  }
  const r=await ac(ctx,B+(sayfa||'ocr.html'));
  return {ctx,p:r.p,errs:r.errs,kayit};
}
const say=(r,ad)=>r.kayit.filter(x=>x.ad===ad);
const olayAd=x=>(x.arg&&(x.arg.name||x.arg.eventName))||'';
const olayPr=x=>(x.arg&&(x.arg.params||x.arg.parameters))||{};
async function bitir(r,ok,ad){
  ok(r.errs.length===0,ad+': sayfa hatası: '+r.errs.join(' | '));await r.ctx.close();
}
// Profilim'e gider; ölçüm seçicisini verilen etikete getirir
async function olcumSec(r,d,ok,ad,etiket){
  await r.p.getByRole('link',{name:d.profil}).first().click();
  const sec=r.p.getByRole('combobox',{name:d.olcum});
  ok(await gorunur(sec,8000),ad+': "'+d.olcum+'" seçicisi görünmüyor');
  await sec.first().selectOption({label:etiket});
}
async function okuyaDon(r,d){await r.p.getByRole('link',{name:d.etiketOku}).first().click()}
// Örnek metinle tarama; sonuç görünene dek bekler (görünürse true). tur: gida|koz|tem
async function tara(r,d,ok,ad,tur){
  await r.p.getByRole('radio',{name:d.tur[tur],exact:true}).click();
  await r.p.getByRole('button',{name:d.ornek}).click();
  const g=await gorunur(r.p.getByText('Özet',{exact:true}),10000);
  ok(g,ad+': örnek tarama sonucu ("Özet") görünmedi (sahte kurulum ya da sayfa bozuk)');
  return g;
}
// (i) düğmesini açar, iletişim kutusu metnini döndürür
async function bilgiMetni(r,d,ok,ad){
  await r.p.getByRole('link',{name:d.profil}).first().click();
  const dg=r.p.getByRole('button',{name:d.bilgi});
  ok(await gorunur(dg,8000),ad+': "'+d.bilgi+'" düğmesi görünmüyor');
  await dg.first().click();
  const dlg=r.p.getByRole('dialog');
  ok(await gorunur(dlg,5000),ad+': açıklama iletişim kutusu açılmadı');
  return yerlesince(()=>dlg.innerText());
}
function olayDenetle(r,ok,ad){
  say(r,'logEvent').forEach(x=>{
    ok(OLAYLAR.includes(olayAd(x)),ad+': izin verilmeyen olay adı "'+olayAd(x)+'"');
    Object.entries(olayPr(x)).forEach(([k,v])=>{
      const s=String(v);
      ok(s.length<=30,ad+': "'+k+'" parametresi 30 karakterden uzun: '+s.slice(0,60));
      ok(!YASAK_DEGER.test(s),ad+': "'+k+'" parametresi okunan metinden/ürün/barkoddan parça taşıyor: '+s);
    });
  });
  ok(say(r,'setUserId').length===0,ad+': setUserId çağrıldı (kullanıcı kimliği atanmaz)');
}
const taramalar=r=>say(r,'logEvent').filter(x=>olayAd(x)==='tarama');

module.exports=async({br,B,opt,ok})=>{
  // K1: tarayıcı (Capacitor yok): hata yok, örnek tarama eskisi gibi, (i) açıklaması Firebase/Analytics'ten söz etmez (tr, en)
  for(const k of ['tr','en']){
    const d=DIL[k],ad='K1 web '+k.toUpperCase();
    const r=await kur(br,B,opt,d,'yok');
    try{
      ok(await gorunur(r.p.getByRole('button',{name:d.ornek}),8000),ad+': örnek düğmesi görünmüyor');
      const m=await bilgiMetni(r,d,ok,ad);
      ok(m.includes(d.olcum),ad+': açıklama metni boş/yanlış: '+m.slice(0,80));
      ok(!/firebase|google|analytics/i.test(m),ad+': web açıklaması Firebase/Google Analytics\'ten söz ediyor: '+m.slice(0,200));
    }finally{await bitir(r,ok,ad)}
  }

  // K2: kabuk, ölçüm açık (varsayılan): açılışta setEnabled true; tarama logEvent "tarama" üretir (üç tür); kısa kodlar; kimlik yok
  {
    const d=DIL.tr,ad='K2 kabuk açık';
    const r=await kur(br,B,opt,d,'ok');
    try{
      ok(await bekleKosul(()=>say(r,'setEnabled').some(x=>x.arg&&x.arg.enabled===true),8000),ad+': açılışta setEnabled({enabled:true}) çağrılmadı. Kayıt: '+r.kayit.map(x=>x.ad).join(','));
      ok(!say(r,'setEnabled').some(x=>x.arg&&x.arg.enabled===false),ad+': ölçüm açıkken setEnabled(false) çağrıldı');
      ok(taramalar(r).length===0,ad+': taramadan önce "tarama" olayı var');
      let beklenen=0;
      for(const tur of ['gida','koz','tem']){
        if(!await tara(r,d,ok,ad+' '+tur,tur))continue;
        beklenen++;
        ok(await bekleKosul(()=>taramalar(r).length>=beklenen,8000),
          ad+' '+tur+': tarama sonuçlandı ama logEvent "tarama" çağrılmadı. Olaylar: '+say(r,'logEvent').map(x=>JSON.stringify(x.arg)).join(' ; '));
        const son=taramalar(r).pop();
        if(son){
          const pr=olayPr(son);
          ok(pr.tur===tur,ad+': tarama olayında tur "'+tur+'" bekleniyordu: '+JSON.stringify(pr));
          ok(pr.kaynak==='ornek',ad+': "Örnek metin dene" taramasında kaynak tam "ornek" olmalı (foto sayılırsa veri bozulur): '+JSON.stringify(pr));
          ok(Object.keys(pr).every(a=>['tur','kaynak'].includes(a)),ad+': tarama parametreleri yalnız tur ve kaynak olmalı: '+Object.keys(pr).join(','));
        }
      }
      olayDenetle(r,ok,ad);
    }finally{await bitir(r,ok,ad)}
  }

  // K3: ayarlardan Kapalı: setEnabled(false) + resetAnalyticsData(); sonraki taramada logEvent yok; yenileyince Kapalı kalır; Açık: setEnabled(true)
  {
    const d=DIL.tr,ad='K3 kapat/aç';
    const r=await kur(br,B,opt,d,'ok');
    try{
      ok(await bekleKosul(()=>say(r,'setEnabled').length>=1,8000),ad+': açılışta setEnabled çağrılmadı');
      const s0=say(r,'setEnabled').length;
      await olcumSec(r,d,ok,ad,d.kapali);
      ok(await bekleKosul(()=>say(r,'setEnabled').slice(s0).some(x=>x.arg&&x.arg.enabled===false),8000),ad+': Kapalı seçilince setEnabled({enabled:false}) çağrılmadı');
      ok(await bekleKosul(()=>say(r,'resetAnalyticsData').length>=1,8000),ad+': Kapalı seçilince resetAnalyticsData() çağrılmadı');
      await okuyaDon(r,d);
      const l0=say(r,'logEvent').length;
      if(await tara(r,d,ok,ad+' kapalı','gida')){
        const n=await yerlesince(()=>say(r,'logEvent').length,4000,500);
        ok(n===l0,ad+': ölçüm kapalıyken logEvent çağrıldı ('+(n-l0)+' yeni): '+say(r,'logEvent').slice(l0).map(x=>JSON.stringify(x.arg)).join(' ; '));
      }
      // yenileme: ayar kalıcı, açılışta setEnabled(false), logEvent yok
      const s1=say(r,'setEnabled').length;
      await r.p.reload();await r.p.waitForLoadState('networkidle');
      ok(await bekleKosul(()=>say(r,'setEnabled').slice(s1).some(x=>x.arg&&x.arg.enabled===false),8000),ad+': yenilemede (ayar Kapalı) setEnabled({enabled:false}) çağrılmadı');
      ok(!say(r,'setEnabled').slice(s1).some(x=>x.arg&&x.arg.enabled===true),ad+': yenilemede ayar Kapalıyken setEnabled(true) çağrıldı');
      ok(say(r,'logEvent').length===l0,ad+': yenilemede ölçüm kapalıyken logEvent çağrıldı');
      // tekrar Açık
      const s2=say(r,'setEnabled').length;
      await olcumSec(r,d,ok,ad,d.acik);
      ok(await bekleKosul(()=>say(r,'setEnabled').slice(s2).some(x=>x.arg&&x.arg.enabled===true),8000),ad+': Açık seçilince setEnabled({enabled:true}) çağrılmadı');
      await okuyaDon(r,d);
      if(await tara(r,d,ok,ad+' yeniden açık','tem'))
        {
          ok(await bekleKosul(()=>taramalar(r).length>=1,8000),ad+': Açık yapılınca sonraki taramada logEvent "tarama" çağrılmadı');
          const son=taramalar(r).pop(),pr=son?olayPr(son):{};
          ok(pr.tur==='tem'&&pr.kaynak==='ornek',ad+': örnek taramada tur "tem", kaynak "ornek" bekleniyordu: '+JSON.stringify(pr));
        }
      olayDenetle(r,ok,ad);
    }finally{await bitir(r,ok,ad)}
  }

  // K4: ölçüm Kapalı kaydedildikten sonra yeni açılış: yalnız setEnabled(false), logEvent yok
  {
    const d=DIL.tr,ad='K4 açılışta kapalı';
    const r=await kur(br,B,opt,d,'ok');
    try{
      await olcumSec(r,d,ok,ad,d.kapali);
      await okuyaDon(r,d);
      const s=say(r,'setEnabled').length,l=say(r,'logEvent').length;
      await r.p.goto(B+'ocr.html');await r.p.waitForLoadState('networkidle');
      ok(await bekleKosul(()=>say(r,'setEnabled').length>s,8000),ad+': yeni açılışta setEnabled çağrılmadı');
      ok(say(r,'setEnabled').slice(s).every(x=>x.arg&&x.arg.enabled===false),ad+': ayar Kapalıyken setEnabled(true) çağrıldı');
      if(await tara(r,d,ok,ad,'koz')){
        const n=await yerlesince(()=>say(r,'logEvent').length,4000,500);
        ok(n===l,ad+': ayar Kapalıyken logEvent çağrıldı');
      }
    }finally{await bitir(r,ok,ad)}
  }

  // K5: ekran adları: her sayfa açılışında setCurrentScreen bir kez
  for(const [sayfa,ekran] of Object.entries(SAYFA)){
    const d=DIL.tr,ad='K5 '+sayfa;
    const r=await kur(br,B,opt,d,'ok',sayfa);
    try{
      ok(await bekleKosul(()=>say(r,'setCurrentScreen').length>=1,8000),ad+': setCurrentScreen çağrılmadı');
      const n=await yerlesince(()=>say(r,'setCurrentScreen').length,3000,500);
      ok(n===1,ad+': setCurrentScreen '+n+' kez çağrıldı (1 bekleniyordu)');
      const a=say(r,'setCurrentScreen')[0];
      ok(a&&a.arg&&a.arg.screenName===ekran,ad+': screenName "'+ekran+'" bekleniyordu: '+JSON.stringify(a&&a.arg));
      olayDenetle(r,ok,ad);
    }finally{await bitir(r,ok,ad)}
  }

  // K6: ölçüm Kapalıyken yeni sayfada ekran adı da gitmez
  {
    const d=DIL.tr,ad='K6 kapalıyken ekran';
    const r=await kur(br,B,opt,d,'ok');
    try{
      await olcumSec(r,d,ok,ad,d.kapali);
      await okuyaDon(r,d);
      const e=say(r,'setEnabled').length,s=say(r,'setCurrentScreen').length;
      await r.p.goto(B+'ansiklopedi.html');await r.p.waitForLoadState('networkidle');
      ok(await bekleKosul(()=>say(r,'setEnabled').length>e,8000),ad+': yeni sayfada setEnabled çağrılmadı');
      const n=await yerlesince(()=>say(r,'setCurrentScreen').length,3000,500);
      ok(n===s,ad+': ölçüm Kapalıyken yeni sayfada setCurrentScreen çağrıldı');
    }finally{await bitir(r,ok,ad)}
  }

  // K7: uygulamada (i) açıklaması "Google Analytics" der ve reklam kimliği gönderilmediğini söyler (tr, en)
  for(const k of ['tr','en']){
    const d=DIL[k],ad='K7 kabuk açıklama '+k.toUpperCase();
    const r=await kur(br,B,opt,d,'ok');
    try{
      const m=await bilgiMetni(r,d,ok,ad);
      ok(/Google Analytics/.test(m),ad+': açıklama "Google Analytics" içermiyor: '+m.slice(0,300));
      ok(d.reklam.test(m),ad+': açıklama reklam kimliği gönderilmediğini söylemiyor: '+m.slice(0,300));
    }finally{await bitir(r,ok,ad)}
  }

  // K8: eklenti çağrıları reddedilse de yakalanmamış hata yok; uygulama çalışmaya devam eder
  {
    const d=DIL.tr,ad='K8 reddeden eklenti';
    const r=await kur(br,B,opt,d,'reddet');
    try{
      ok(await bekleKosul(()=>say(r,'setEnabled').length>=1,8000),ad+': açılışta setEnabled çağrılmadı (özellik yok)');
      if(await tara(r,d,ok,ad,'gida'))ok(await bekleKosul(()=>say(r,'logEvent').length>=1,8000),ad+': tarama sonrası logEvent çağrılmadı');
      const s=say(r,'setEnabled').length;
      await olcumSec(r,d,ok,ad,d.kapali);
      ok(await bekleKosul(()=>say(r,'resetAnalyticsData').length>=1,8000),ad+': Kapalı seçilince resetAnalyticsData çağrılmadı');
      ok(say(r,'setEnabled').length>s,ad+': Kapalı seçilince setEnabled çağrılmadı');
      await okuyaDon(r,d);
      await r.p.goto(B+'ansiklopedi.html');await r.p.waitForLoadState('networkidle');
      ok(await bekleKosul(()=>say(r,'setCurrentScreen').length>=1,8000),ad+': yeni sayfada setCurrentScreen çağrılmadı');
    }finally{await bitir(r,ok,ad)}
  }
};
