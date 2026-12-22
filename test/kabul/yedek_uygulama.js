// Kabul testi: uygulamada kayıt yedeği sistemin paylaşım penceresiyle verilir (sınayan ajan, kod görülmeden).
// Sorun: iOS uygulaması içinde dosya indirme çalışmaz; "Yedek dosyası indir" hiçbir şey yapmaz. İstenen (TR ve EN):
//  Y1. Uygulamada düğme navigator.share'i tam 1 kez, tek JSON dosyasıyla çağırır (umi-kayitlar-<yıl>-<ay>-<gün>.json, içinde
//      kayıtlı ürün); paylaşım tamamlanınca "Yedek dosyası paylaşıldı."; dosya indirme başlamaz.
//  Y2. Kullanıcı pencereyi kapatırsa (AbortError): hata da "paylaşıldı" da yazmaz; yeniden basınca share yeniden çağrılır.
//  Y3. Paylaşılamıyorsa "Yedek dosyası bu cihazda paylaşılamadı.": (a) share yok, (b) NotAllowedError, (c) canShare hep false.
//  Y4. Cihaz application/json kabul etmiyor, text/plain ediyorsa: aynı dosya text/plain türüyle (adı .json) paylaşılır.
//  Y5. Paylaşım sürerken ikinci basış ikinci share çıkarmaz; bitince düğme yeniden kullanılır.
//  Y6. Web'de davranış aynı: dosya indirilir, share çağrılmaz.
//  Y7. Sayfa hatası olmaz.
// Dış yüzler taklit edilir: uygulama köprüsü (window.Capacitor) ve Web Share (navigator.share / canShare). Gerçek tarayıcıda
// share yalnız kullanıcı dokunuşunun etkisi sürerken çalışır; taklit de öyle (etki yoksa NotAllowedError). Paylaşım yanıtı
// en az 50 ms gecikir. Olumsuz denetimler ("yazmaz", "çağrılmaz") yalnız beklenen davranış başladıktan sonra anlamlı sayılır.
const fs=require('fs');
const {ac,gorunur,bolumAc}=require('./_ortak.js');

const URUN='Yedek Sınama Ürünü 7391';
const DOSYA=/^umi-kayitlar-\d{4}-\d{1,2}-\d{1,2}\.json$/;
const SURE=20000;   // yüklü makine / CI
const DIL={
  tr:{loc:'tr-TR',ph:/Okunan metin burada görünür/,metinBaslik:'Okunan Metin',kaydet:'Bu ürünü kaydet',ad:'Ürün adı',kaydetOk:'Kaydet',
    kayitlar:'Kaydedilen Ürünlerim',yedek:'Yedek',indir:'Yedek dosyası indir',paylasildi:'Yedek dosyası paylaşıldı.',
    olmadi:/Yedek dosyası bu cihazda paylaşılamadı\./,metin:'İçindekiler: su, E100, tuz.'},
  en:{loc:'en-US',ph:/text that was read appears here/i,metinBaslik:'Text Read',kaydet:'Save this product',ad:'Product name',kaydetOk:'Save',
    kayitlar:'My Saved Products',yedek:'Backup',indir:'Download backup file',paylasildi:'Backup file shared.',
    olmadi:/The backup file couldn[’']t be shared on this device\./,metin:'Ingredients: water, E100, salt.'},
};
const PAYLASILDI=/dosyası paylaşıldı|file shared/i;
const PAYLASILAMADI=/paylaşılamadı|couldn[’']t be shared/i;

// Koşul gerçekleşene dek yoklar; gerçekleşmezse false. "Olmamalı" denetimlerinde kısa süreyle gözlem penceresi olur.
async function olunca(kosul,ms){
  const son=Date.now()+(ms||SURE);
  for(;;){if(await kosul())return true;if(Date.now()>son)return false;await new Promise(r=>setTimeout(r,100))}
}
async function yaziyor(p,ne){
  const l=p.getByText(ne);
  for(let i=0,n=await l.count();i<n;i++)if(await l.nth(i).isVisible())return true;
  return false;
}

// Uygulama köprüsü ve Web Share taklidi (sayfanın içinde, yüklenmeden önce)
const KOPRU=()=>{window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{}}};
const PAYLASIM=mod=>{
  const tanim=(ad,value)=>Object.defineProperty(Navigator.prototype,ad,{value,configurable:true,writable:true});
  if(mod==='yok'){delete Navigator.prototype.share;delete Navigator.prototype.canShare;return}
  const kabul=veri=>{
    const f=(veri&&veri.files)||[];
    if(mod==='dosyasiz')return !f.length;
    if(mod==='metin')return f.every(x=>x.type.split(';')[0].trim()==='text/plain');
    return true;
  };
  tanim('canShare',function(veri){return kabul(veri)});
  tanim('share',async function(veri){
    const etkin=!navigator.userActivation||navigator.userActivation.isActive;
    const dosyalar=await Promise.all(Array.from((veri&&veri.files)||[]).map(async x=>({ad:x.name,tur:x.type,metin:await x.text()})));
    const red=await window.paylasCagri({dosyalar,etkin});
    if(!etkin||!kabul(veri))throw new DOMException('paylaşım izni yok','NotAllowedError');
    if(red)throw new DOMException(red,red);
  });
};

// Bağlam kurar, ürünü kullanıcı yoluyla kaydeder, Kaydedilen Ürünlerim'e gider. o.web: köprü yok. o.mod: paylaşım taklidi.
// Kurulum tutmazsa null döner.
async function kur(br,B,opt,ok,d,et,o){
  const ctx=await br.newContext({...opt,locale:d.loc});
  const s={ctx,paylas:[],indirme:[],errs:[],red:null,kapi:null};
  await ctx.exposeBinding('paylasCagri',async(src,v)=>{
    s.paylas.push(v);
    const kapi=s.kapi;
    await new Promise(r=>setTimeout(r,50)); // bekleme-bilerek: gerçek paylaşım penceresi yanıtı gecikir
    if(kapi)await kapi;
    return s.red;
  });
  if(!o.web)await ctx.addInitScript(KOPRU);
  await ctx.addInitScript(PAYLASIM,o.mod||'evet');
  try{
    const k=await ac(ctx,B+'ocr.html');s.errs.push(k.errs);
    const kutu=k.p.getByPlaceholder(d.ph);
    await bolumAc(k.p.getByText(d.metinBaslik,{exact:true}),kutu,500);
    await kutu.first().fill(d.metin);
    await k.p.getByRole('button',{name:d.kaydet}).click({timeout:SURE});
    await k.p.getByLabel(d.ad).first().fill(URUN);
    await k.p.getByRole('button',{name:d.kaydetOk,exact:true}).click();
    const kaydedildi=await gorunur(k.p.getByText(URUN),SURE);
    await k.p.close();
    const r=await ac(ctx,B+'ocr.html#profil');s.p=r.p;s.errs.push(r.errs);
    s.p.on('download',x=>s.indirme.push(x));
    await s.p.getByText(d.kayitlar,{exact:true}).first().click({timeout:SURE});
    const satir=await gorunur(s.p.getByRole('button',{name:new RegExp(URUN)}),SURE);
    ok(satir,et+' (kurulum): kaydedilen ürün Kaydedilenler ekranında yok'+(kaydedildi?'':' (kaydetme de doğrulanamadı)'));
    s.indir=s.p.getByRole('button',{name:d.indir,exact:true});
    const dugme=await gorunur(s.indir,SURE);
    ok(dugme&&await gorunur(s.p.getByText(d.yedek,{exact:true}),SURE),et+' (kurulum): "'+d.yedek+'" bölümü ve "'+d.indir+'" düğmesi görünmedi');
    if(!satir||!dugme){await ctx.close();return null}
    return s;
  }catch(e){await ctx.close();throw e}
}

const bas=s=>s.indir.click({timeout:SURE});
const cagri=(s,n,ms)=>olunca(()=>s.paylas.length>=n,ms||8000);
const hatalar=s=>[].concat(...s.errs);
// Olmaması gereken yazı: gözlem penceresi boyunca bir kez bile görünürse true
const belirdi=(s,re,ms)=>olunca(()=>yaziyor(s.p,re),ms||1500);

function dosyaDenetle(ok,et,s,turler){
  const v=s.paylas[0],f=v&&v.dosyalar[0];
  ok(!!v&&v.dosyalar.length===1,et+': share files içinde tam 1 dosya olmalı (okunan: '+(v?v.dosyalar.length:'share çağrılmadı')+')');
  ok(!!f&&DOSYA.test(f.ad),et+': dosya adı umi-kayitlar-<yıl>-<ay>-<gün>.json kalıbında değil: '+(f?f.ad:'dosya yok'));
  ok(!!f&&turler.includes(f.tur.replace(/\s/g,'').toLowerCase()),et+': dosya türü '+turler.join(' ya da ')+' olmalı: '+(f?f.tur:'dosya yok'));
  let gecerli=false;try{JSON.parse(f.metin);gecerli=true}catch(e){}
  ok(gecerli,et+': paylaşılan metin geçerli JSON değil');
  ok(gecerli&&JSON.stringify(JSON.parse(f.metin)).includes(URUN),et+': paylaşılan yedekte kaydedilen ürünün adı yok');
}

const SENARYO={
  // Y1: paylaşım; Y4 aynı akışın yalnız text/plain kabul eden cihazdaki hali
  async Y1({ok,d,et,s}){
    await bas(s);
    await cagri(s,1);
    ok(s.paylas.length===1,et+': navigator.share tam 1 kez çağrılmalı (okunan: '+s.paylas.length+')');
    dosyaDenetle(ok,et,s,['application/json','application/json;charset=utf-8']);
    ok(await gorunur(s.p.getByText(d.paylasildi,{exact:true}),8000),et+': "'+d.paylasildi+'" yazısı görünmedi');
    await olunca(()=>s.indirme.length>0||s.paylas.length>1,1500);
    ok(s.indirme.length===0,et+': uygulamada dosya indirme başlamamalıydı');
    ok(s.paylas.length===1,et+': gözlem penceresinden sonra share sayısı 1 kalmalı (okunan: '+s.paylas.length+')');
  },
  async Y2({ok,d,et,s}){
    s.red='AbortError';
    await bas(s);
    const c=await cagri(s,1);
    ok(c,et+': navigator.share çağrılmadı');
    const hata=c&&await belirdi(s,PAYLASILAMADI);
    ok(c&&!hata,et+': pencere kapatılınca hata yazısı görünmemeli'+(c?'':' (share çağrılmadığı için sınanamadı)'));
    ok(c&&!await yaziyor(s.p,PAYLASILDI),et+': pencere kapatılınca "paylaşıldı" yazmamalı'+(c?'':' (share çağrılmadığı için sınanamadı)'));
    await bas(s);
    await cagri(s,2);
    ok(s.paylas.length===2,et+': yeniden basınca share yeniden çağrılmalı (toplam 2; okunan: '+s.paylas.length+')');
  },
  async Y3({ok,d,et,s,mod}){
    if(mod==='evet')s.red='NotAllowedError';
    await bas(s);
    const geldi=await gorunur(s.p.getByText(d.olmadi),8000);
    ok(geldi,et+': "paylaşılamadı" iletisi görünmedi');
    const yanlis=geldi&&await belirdi(s,PAYLASILDI);
    ok(geldi&&!yanlis,et+': "paylaşıldı" yazmamalı'+(geldi?'':' (ileti çıkmadığı için sınanamadı)'));
    if(mod==='dosyasiz')ok(geldi&&s.paylas.length===0,et+': canShare false iken share çağrılmamalı'+(geldi?' (okunan: '+s.paylas.length+')':' (ileti çıkmadığı için sınanamadı)'));
    if(mod==='evet')ok(s.paylas.length===1,et+': share 1 kez çağrılmalı (okunan: '+s.paylas.length+')');
  },
  async Y4({ok,d,et,s}){
    await bas(s);
    await cagri(s,1);
    ok(await gorunur(s.p.getByText(d.paylasildi,{exact:true}),8000),et+': "'+d.paylasildi+'" yazısı görünmedi');
    ok(s.paylas.length===1,et+': navigator.share tam 1 kez çağrılmalı (okunan: '+s.paylas.length+')');
    dosyaDenetle(ok,et,s,['text/plain','text/plain;charset=utf-8']);
  },
  async Y5({ok,d,et,s}){
    let birak;s.kapi=new Promise(r=>{birak=r});
    await bas(s);
    const c=await cagri(s,1);
    ok(c,et+': navigator.share çağrılmadı');
    if(!c){birak();return}
    ok(!await yaziyor(s.p,PAYLASILDI),et+': paylaşım sonuçlanmadan "paylaşıldı" yazmamalı');
    // İkinci basış: düğme devre dışıysa (ya da adı geçici değiştiyse) basış boşa gider; ikisi de kabul
    await s.indir.click({force:true,timeout:2000}).catch(()=>{});
    await cagri(s,2,2000);
    ok(s.paylas.length===1,et+': paylaşım sürerken ikinci basış yeni share çıkardı ('+s.paylas.length+')');
    s.kapi=null;birak();
    ok(await gorunur(s.p.getByText(d.paylasildi,{exact:true}),8000),et+': söz çözülünce "'+d.paylasildi+'" görünmedi');
    const once=s.paylas.length;
    await bas(s);
    await cagri(s,once+1);
    ok(s.paylas.length===once+1,et+': bittikten sonra düğme yeniden share çağırmalı (okunan: '+s.paylas.length+')');
  },
  async Y6({ok,d,et,s}){
    await bas(s);
    const indi=await olunca(()=>s.indirme.length>0);
    ok(indi,et+': web\'de dosya indirme başlamadı');
    if(indi){
      const x=s.indirme[0];
      ok(DOSYA.test(x.suggestedFilename()),et+': indirilen dosyanın adı kalıpta değil: '+x.suggestedFilename());
      ok(fs.readFileSync(await x.path(),'utf8').includes(URUN),et+': indirilen yedekte kaydedilen ürünün adı yok');
    }
    await cagri(s,1,1500);
    ok(indi&&s.paylas.length===0,et+': web\'de navigator.share çağrılmamalı (okunan: '+s.paylas.length+')');
  },
};

module.exports=async({br,B,opt,ok})=>{
  const liste=[
    ['Y1','Y1',{}],
    ['Y2','Y2',{}],
    ['Y3','Y3a share yok',{mod:'yok'}],
    ['Y3','Y3b NotAllowedError',{mod:'evet'}],
    ['Y3','Y3c canShare false',{mod:'dosyasiz'}],
    ['Y4','Y4',{mod:'metin'}],
    ['Y5','Y5',{}],
    ['Y6','Y6 web',{web:true}],
  ];
  for(const dil of ['tr','en']){
    const d=DIL[dil];
    for(const [tur,ad,o] of liste){
      const et=ad+' '+dil;let s=null;
      try{
        s=await kur(br,B,opt,ok,d,et,o);
        if(!s)continue;
        await SENARYO[tur]({ok,d,et,s,mod:o.mod||'evet'});
      }catch(e){ok(false,et+': senaryo tamamlanamadı: '+String(e.message).split('\n')[0])}
      finally{
        if(s){
          ok(hatalar(s).length===0,'Y7 '+et+': sayfa hatası: '+hatalar(s).join(' | '));
          await s.ctx.close().catch(()=>{});
        }
      }
    }
  }
};
