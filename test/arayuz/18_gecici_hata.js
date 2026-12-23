// Arayüz testi, 18. grup: tarayıcının/seçicinin "bu seferlik" hatası (köprü kodu GECICI; 22.12.2026). Eklenti ekran meşgulken, tek kare
// bozukken ya da iCloud fotoğrafı inemeyince GECICI döner; sayfa eskiden her hatada o yolu oturum boyunca kapatıyordu.
// G1: ilk geçici hatada ileti çıkar, yol açık kalır: sonraki dokunuş yine yerel pencereyi açar ve fotoğraf okunur (dosya girdisi açılmaz).
// G2: aynı yolda art arda iki geçici hata yolu kapatır: üçüncü dokunuş dosya girdisini açar (kullanıcı döngüde kalmaz).
// G3: araya başarılı fotoğraf girerse sayaç sıfırlanır: sonraki tek geçici hata yolu kapatmaz.
// G4: seçici çağrısı perdedeki düğmenin yazısını sayfanın dilinde gönderir (yazi.vazgec).
// K: kalıcı hata (TARAYICI_HATA / SECICI_HATA) ilk seferde kapatır (kontrol; ana davranış test/kabul/yerel_tarayici.js T8, T10).
// Yerel köprü ve Worker taklit edilir; köprü yanıtları 30 ms gecikir, sırayla verilir, son yanıt yinelenir.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const {pngBoyut}=require('../kabul/_okuma_ortak.js');
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const FOTO=pngBoyut(1200,1600);
const uyu=ms=>new Promise(r=>setTimeout(r,ms));
// Koşul sağlanana dek yoklar (en çok ms); sağlandıysa true
async function olunca(f,ms=8000){const son=Date.now()+ms;for(;;){try{if(await f())return true}catch(e){}if(Date.now()>son)return false;await uyu(50)}}
const F=k=>({ver:{yol:'/ok/'+k+'.jpg',kaynak:k,boyut:[1200,1600],sure:200}});
const GEC={red:'GECICI'},METIN='İçindekiler: Su, şeker, fındık.';
const YOL=[
  {ad:'tara',dugme:'label.camera',bayrak:'taraKapali',kalici:'TARAYICI_HATA',gecici:'Fotoğraf çekilemedi. Yeniden deneyin.'},
  {ad:'sec',dugme:'label.dosya',bayrak:'secKapali',kalici:'SECICI_HATA',gecici:'Fotoğraf açılamadı. Yeniden deneyin.'},
];

async function kur(br,B,opt,kopru){
  const ctx=await br.newContext({...opt,viewport:{width:390,height:844},locale:'tr-TR'}),errs=[];
  await ctx.addInitScript(kopru=>{
    window.__log=[];const P={};
    for(const ad of ['durum','tara','sec','metinOku','isit','ayarlar','barkodOku'])P[ad]=async arg=>{
      const n=window.__log.filter(x=>x.ad===ad).length,l=kopru[ad]||[],x=l[Math.min(n,l.length-1)]||{};
      window.__log.push({ad,arg:JSON.parse(JSON.stringify(arg||{}))});
      await new Promise(r=>setTimeout(r,30));
      if(x.red)throw Object.assign(new Error(x.red),{code:x.red});
      return x.ver};
    window.Capacitor={isNativePlatform:()=>true,convertFileSrc:y=>location.origin+'/__yerel__'+y,Plugins:{YerelOku:P}};
  },Object.assign({durum:[{ver:{tarayici:true,secici:true}}],isit:[{ver:{saglam:true}}],barkodOku:[{ver:{kodlar:[]}}],
    metinOku:[{ver:{text:METIN,guven:.95,kutu:[],kutu_surum:1,boyut:[1200,1600]}}]},kopru));
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/*',async r=>{
    const q=r.request(),u=q.url();
    if(/\/__yerel__\//.test(u))return r.fulfill({status:200,contentType:'image/png',body:FOTO}).catch(()=>{});
    if(/workers\.dev/.test(u)){
      if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:CORS}).catch(()=>{});
      return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:JSON.stringify(q.method()==='POST'?{ok:true}:{bulundu:false})}).catch(()=>{})}
    if(!/^http:\/\/localhost:/.test(u))return r.abort().catch(()=>{});
    return r.continue()});
  await p.goto(B+'ocr.html');
  await olunca(()=>p.evaluate(()=>typeof IDX!=='undefined'&&!!IDX&&!!YEREL.yetenek));
  return {ctx,p,errs};
}
// [köprü çağrısı sayısı, yol kapalı mı, durum satırı]
const hal=(p,y)=>p.evaluate(y=>JSON.stringify([window.__log.filter(x=>x.ad===y.ad).length,YEREL[y.bayrak],document.getElementById('st').textContent]),y);
const bekle=(p,y,beklenen)=>olunca(async()=>await hal(p,y)===JSON.stringify(beklenen));
const okundu=p=>olunca(()=>p.evaluate(()=>/fındık/.test(document.getElementById('metin').value)&&!OKU.mesgul));

module.exports=async({br,B,opt,ok})=>{
  for(const y of YOL){
    const bas=p=>p.click(y.dugme);
    const durum=async(ad,kopru,f)=>{
      let s=null;
      try{s=await kur(br,B,opt,{[y.ad]:kopru});await f(s.p,m=>ad+' '+y.ad+': '+m);ok(s.errs.length===0,ad+' '+y.ad+': sayfa hatası '+s.errs.join(' | '))}
      catch(e){ok(false,ad+' '+y.ad+' durdu: '+String(e.message).split('\n')[0])}
      finally{if(s)await s.ctx.close().catch(()=>{})}
    };

    // G1 ve G4
    await durum('G1',[GEC,F('a')],async(p,m)=>{
      let secici=0;p.on('filechooser',()=>{secici++});
      await bas(p);
      ok(await bekle(p,y,[1,false,y.gecici]),m('ilk geçici hatada ileti ve açık yol bekleniyordu '+await hal(p,y)));
      await bas(p);
      ok(await okundu(p),m('geçici hatadan sonraki dokunuşta fotoğraf okunmadı '+await hal(p,y)));
      ok(JSON.parse(await hal(p,y))[0]===2&&secici===0,m('ikinci dokunuş yerel pencere yerine dosya girdisini açtı (çağrı, seçici: '+JSON.parse(await hal(p,y))[0]+', '+secici+')'));
      if(y.ad==='sec'){
        const arg=await p.evaluate(()=>window.__log.filter(x=>x.ad==='sec')[0].arg);
        ok(!!arg.yazi&&arg.yazi.vazgec==='Vazgeç','G4 sec: perdedeki düğmenin yazısı gönderilmedi '+JSON.stringify(arg));
      }
    });

    // G2
    await durum('G2',[GEC,GEC,F('a')],async(p,m)=>{
      await bas(p);
      ok(await bekle(p,y,[1,false,y.gecici]),m('ilk geçici hata '+await hal(p,y)));
      await bas(p);
      ok(await olunca(async()=>{const h=JSON.parse(await hal(p,y));return h[0]===2&&h[1]===true}),m('art arda ikinci geçici hata yolu kapatmadı '+await hal(p,y)));
      const [fc]=await Promise.all([p.waitForEvent('filechooser',{timeout:6000}).catch(()=>null),bas(p)]);
      ok(!!fc&&JSON.parse(await hal(p,y))[0]===2,m('yol kapandıktan sonra dokunuş dosya girdisini açmadı '+await hal(p,y)));
    });

    // G3
    await durum('G3',[GEC,F('a'),GEC,F('b')],async(p,m)=>{
      let secici=0;p.on('filechooser',()=>{secici++});
      await bas(p);
      ok(await bekle(p,y,[1,false,y.gecici]),m('ilk geçici hata '+await hal(p,y)));
      await bas(p);
      ok(await okundu(p),m('araya giren fotoğraf okunmadı '+await hal(p,y)));
      await bas(p);
      ok(await bekle(p,y,[3,false,y.gecici]),m('başarıdan sonraki tek geçici hata yolu kapattı ya da ileti yok '+await hal(p,y)));
      await bas(p);
      ok(await olunca(async()=>JSON.parse(await hal(p,y))[0]===4)&&secici===0,m('sayaç sıfırlanmadı: dördüncü dokunuş yerel pencereyi açmadı '+await hal(p,y)+' seçici '+secici));
    });

    // K
    await durum('K',[{red:y.kalici}],async(p,m)=>{
      await bas(p);
      ok(await olunca(async()=>{const h=JSON.parse(await hal(p,y));return h[0]===1&&h[1]===true}),m('kalıcı hata ilk seferde yolu kapatmadı '+await hal(p,y)));
      const [fc]=await Promise.all([p.waitForEvent('filechooser',{timeout:6000}).catch(()=>null),bas(p)]);
      ok(!!fc&&JSON.parse(await hal(p,y))[0]===1,m('kalıcı hatadan sonra dokunuş dosya girdisini açmadı '+await hal(p,y)));
    });
  }
};
