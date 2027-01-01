// Arayüz testi, 24. grup: Android bozma turunun (01.01.2027, 2. aşama) gerileme testleri. Yerel köprü, kamera ve Worker taklittir; köprü
// yanıtları en az 30 ms gecikir. Yalnız bu grup: node test/arayuz.js 24
// O1a: model ısınırken (isit sürüyor) gelen okuma, köprü süresi dolsa da Google'a geçmez; ısınma bitince okunur.
// O1b: ısınma bittikten sonra köprü süresinde dönmeyen okuma Google'a geçer (kontrol); Google'a ulaşılamazsa geç gelen cihaz metni
//      "doğrulanamadı" notuyla kullanılır, "bağlantı kurulamadı" yazmaz.
// O1d: geç gelen metin, model bu arada bozuk çıktıysa kullanılmaz.
// O1c: cihaz metni hiç gelmezse bağlantı hatası yazılır, okuyucu kilitlenmez.
// O2: barkod kamerası sayfa gizlenince bırakılır, görününce yeni akışla açılır; sayfa kapandıysa açılmaz; akış dışarıdan biterse donuk
//     görüntü kalmaz.
// O3: paylaşım kartında "Paylaş" kaydırmadan bütünüyle görünür ve dokunulur (yatay ve küçük telefon).
// O4: kamera izni yoksa barkod ekranı nedeni ve "Ayarları aç"ı gösterir, boş video görünmez; Ayarlar'dan izinle dönünce kamera açılır.
// D1: geri yükleme hata verirse "satın alma tamamlanamadı" denmez.
const {pngBoyut}=require('../kabul/_okuma_ortak.js');
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const FOTO=pngBoyut(1200,1600),METIN='İçindekiler: Buğday unu, şeker, palm yağı, tuz, E322.';
const uyu=ms=>new Promise(r=>setTimeout(r,ms));
async function olunca(f,ms=8000){const son=Date.now()+ms;for(;;){try{if(await f())return true}catch(e){}if(Date.now()>son)return false;await uyu(50)}}

module.exports=async({br,B,opt,ok})=>{
  // isitTut: isit, test window.__isit() diyene dek sürer. okuMs: metinOku süresi (0: hiç dönmez). izin: kamera izni var mı
  const durum=async(ad,{isitTut=false,okuMs=30,izin=true,vp={width:390,height:844}},fn)=>{
    const ctx=await br.newContext({...opt,viewport:vp,locale:'tr-TR',reducedMotion:'reduce'}),p=await ctx.newPage(),errs=[],w={oku:0};
    p.on('pageerror',e=>errs.push(e.message));
    await ctx.addInitScript(({isitTut,okuMs,izin,METIN})=>{
      localStorage.setItem('dil','tr');localStorage.setItem('ulke','TR');
      const gec=(v,ms)=>new Promise(r=>setTimeout(()=>r(v),ms||30));
      window.__izin=izin;window.__akislar=[];window.__ayar=0;window.__geriHata=true;
      const YerelOku={durum:()=>gec({tarayici:false,secici:false}),
        isit:()=>isitTut?new Promise(r=>{window.__isit=()=>r({saglam:true,bulunan:6,beklenen:6})}):gec({saglam:true,bulunan:6,beklenen:6}),
        metinOku:()=>okuMs?gec({text:METIN,guven:.95,kutu:[],kutu_surum:1,boyut:[1200,1600]},okuMs):new Promise(()=>{}),
        barkodOku:()=>gec({kodlar:window.__kod||[]},window.__kod?900:30),ayarlar:()=>{window.__ayar++;return gec()}};
      const UmiMagaza={urunler:a=>gec({urunler:((a&&a.kimlikler)||[]).map(k=>({kimlik:k,fiyat:'₺10'}))}),hak:()=>gec({hak:null}),
        geriYukle:async()=>{await gec();throw Object.assign(new Error('x'),{code:'MAGAZA_HATA'})},satinAl:()=>gec({sonuc:'iptal'}),addListener:()=>gec({remove:()=>{}})};
      window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{YerelOku,UmiMagaza}};
      let gizli=false;Object.defineProperty(document,'hidden',{get:()=>gizli});
      window.__gizle=v=>{gizli=v;document.dispatchEvent(new Event('visibilitychange'))};
      if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=async()=>{await gec();
        if(!window.__izin)throw new DOMException('izin yok','NotAllowedError');
        const c=document.createElement('canvas');c.width=320;c.height=240;c.getContext('2d').fillRect(0,0,10,10);
        const s=c.captureStream(5);window.__akislar.push(s);return s};
    },{isitTut,okuMs,izin,METIN});
    await p.route('**/*',async r=>{const q=r.request(),u=q.url();
      if(/workers\.dev/.test(u)){if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:CORS});
        if(/"image"/.test(q.postData()||'')){w.oku++;await uyu(30);return r.abort().catch(()=>{})}   // Google'a ulaşılamıyor
        return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:'{"bulundu":false}'}).catch(()=>{})}
      return /^(blob:)?http:\/\/localhost:/.test(u)?r.continue():r.abort().catch(()=>{})});
    const m=s=>'24 '+ad+': '+s;
    try{await p.goto(B+'ocr.html');await p.waitForFunction(()=>typeof IDX!=='undefined'&&!!IDX&&DIL_KURULDU&&!!YEREL.yetenek,null,{timeout:20000});
      await fn(p,m,w);ok(!errs.length,m(errs.join(' | ')))}
    catch(e){ok(false,m('istisna '+String(e.message).split('\n')[0]))}finally{await ctx.close()}
  };
  const sec=p=>p.setInputFiles('#dosya',{name:'a.png',mimeType:'image/png',buffer:FOTO});
  const st=p=>p.evaluate(()=>({st:document.getElementById('st').textContent,metin:document.getElementById('metin').value,mesgul:OKU.mesgul}));
  const T=(p,k)=>p.evaluate(k=>t(k),k);
  const kisalt=p=>p.evaluate(()=>{YEREL_AYAR.sure=400});

  await durum('O1a ısınırken okuma',{isitTut:true,okuMs:1200},async(p,m,w)=>{
    await kisalt(p);await sec(p);
    ok(await olunca(async()=>/Buğday/.test((await st(p)).metin),5000),m('süre ısınmayı saydı, cihaz metni yazılmadı: '+JSON.stringify(await st(p))));
    ok(w.oku===0,m('Google\'a '+w.oku+' istek gitti'));
    const kod=await p.evaluate(()=>{window.__kod=[{deger:'8690504025207',tur:'ean13'}];const c=document.createElement('canvas');c.width=c.height=64;return barkodYerelCozucu(yerelKopru())(c)});
    ok(kod==='8690504025207',m('barkod süresi ısınmayı saydı: '+kod));
    await p.evaluate(()=>window.__isit());
  });
  await durum('O1b geç gelen okuma, Google yok',{okuMs:700},async(p,m,w)=>{
    await kisalt(p);await p.evaluate(()=>YEREL.isinma);await sec(p);
    ok(await olunca(async()=>/Buğday/.test((await st(p)).metin),5000),m('geç gelen cihaz metni kullanılmadı: '+JSON.stringify(await st(p))));
    ok(w.oku===1,m('ön koşul: Google denenmedi ('+w.oku+')'));
    const d=await st(p);ok(d.st===await T(p,'ocr.dogrulanamadi'),m('not yok: '+d.st));ok(!d.mesgul,m('okuyucu kilitli'));
  });
  await durum('O1d geç gelen okuma, model bozuk çıktı',{okuMs:700},async(p,m,w)=>{
    await kisalt(p);await p.evaluate(()=>YEREL.isinma);await sec(p);ok(await olunca(()=>w.oku===1),m('ön koşul: Google denenmedi'));
    await p.evaluate(()=>{YEREL.bozuk=true});const h=await T(p,'ocr.hata_internet');
    ok(await olunca(async()=>(await st(p)).st===h,5000),m('bağlantı hatası yazılmadı: '+JSON.stringify(await st(p))));
    ok(!/Buğday/.test((await st(p)).metin),m('bozuk modelin metni yazıldı'));
  });
  await durum('O1c okuma hiç dönmez, Google yok',{okuMs:0},async(p,m,w)=>{
    await kisalt(p);await p.evaluate(()=>YEREL.isinma);await sec(p);const h=await T(p,'ocr.hata_internet');
    ok(await olunca(async()=>{const d=await st(p);return d.st===h&&!d.mesgul},5000),m('bağlantı hatası yazılmadı ya da kilitlendi: '+JSON.stringify(await st(p))));
    ok(w.oku===1,m('Google isteği '+w.oku));
  });

  const kam=p=>p.evaluate(()=>{const v=document.querySelector('.bvid');return {n:__akislar.length,canli:__akislar.filter(s=>s.getTracks().some(t=>t.readyState==='live')).length,
    son:!!v&&v.srcObject===__akislar[__akislar.length-1],gor:!!v&&v.getBoundingClientRect().height>0,st:(document.querySelector('.bsheet .how')||{}).textContent}});
  const kamAc=async p=>{await p.click('#barkodb');return olunca(async()=>(await kam(p)).canli===1)};
  await durum('O2 arka plandan dönüş',{},async(p,m)=>{
    ok(await kamAc(p),m('ön koşul: kamera açılmadı'));
    await p.evaluate(()=>__gizle(true));let k=await kam(p);ok(k.canli===0,m('gizliyken kamera açık '+JSON.stringify(k)));
    await p.evaluate(()=>__gizle(false));const hz=await T(p,'barkod.kamera_hazir');
    ok(await olunca(async()=>{k=await kam(p);return k.n===2&&k.canli===1&&k.son&&k.gor&&k.st===hz}),m('dönünce yeni akış yok '+JSON.stringify(k)));
    await p.evaluate(()=>__gizle(true));await p.click('#sheet-x');await p.evaluate(()=>__gizle(false));await uyu(400);
    k=await kam(p);ok(k.n===2&&k.canli===0,m('kapalı sayfada kamera açıldı '+JSON.stringify(k)));
  });
  await durum('O2 akış dışarıdan biter',{},async(p,m)=>{
    ok(await kamAc(p),m('ön koşul: kamera açılmadı'));
    await p.evaluate(()=>{const t=__akislar[0].getTracks()[0];t.stop();t.dispatchEvent(new Event('ended'))});
    const k=await kam(p);ok(!k.gor&&k.st===await T(p,'barkod.kamera_yok'),m('donuk görüntü kaldı '+JSON.stringify(k)));
  });
  await durum('O4 izin yok',{izin:false},async(p,m)=>{
    await p.click('#barkodb');const iz=await T(p,'tara.izin'),b=p.locator('.bsheet').getByRole('button',{name:await T(p,'tara.ayarlar'),exact:true});
    ok(await olunca(async()=>(await kam(p)).st===iz),m('neden yazılmadı '+JSON.stringify(await kam(p))));
    ok(!(await kam(p)).gor,m('boş video görünüyor'));ok(await b.count()===1,m('"Ayarları aç" yok'));
    await p.evaluate(()=>{__gizle(true);__gizle(false)});await uyu(200);ok((await kam(p)).n===0,m('Ayarlar açılmadan yeniden denendi'));
    await b.click();ok(await p.evaluate(()=>__ayar)===1,m('ayarlar açılmadı'));
    await p.evaluate(()=>{__gizle(true);window.__izin=true;__gizle(false)});
    ok(await olunca(async()=>{const k=await kam(p);return k.canli===1&&k.gor}),m('izinle dönünce kamera açılmadı '+JSON.stringify(await kam(p))));
    ok(await b.count()===0,m('düğme kaldı'));
  });

  for(const vp of [{width:800,height:308},{width:568,height:268},{width:320,height:513}])await durum('O3 '+vp.width+'x'+vp.height,{vp},async(p,m)=>{
    await sec(p);ok(await olunca(async()=>!!(await st(p)).metin&&!(await st(p)).mesgul),m('ön koşul: okunmadı'));
    await p.waitForSelector('#sonuc .resbar');await p.evaluate(()=>payOpen(null));
    const b=p.locator('.paysheet').getByRole('button',{name:await T(p,'pay.dugme'),exact:true});
    ok(await olunca(()=>b.isEnabled()),m('ön koşul: kart hazır değil'));
    const r=await b.evaluate(e=>{const r=e.getBoundingClientRect(),u=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {ust:r.top,alt:r.bottom,h:innerHeight,ustte:u===e||e.contains(u)}});
    ok(r.ust>=0&&r.alt<=r.h&&r.ustte,m('"Paylaş" kaydırmadan görünmüyor '+JSON.stringify(r)));
  });

  await durum('D1 geri yükleme hatası',{},async(p,m)=>{
    await p.evaluate(()=>premiumAc());const b=p.locator('#sheet').getByRole('button',{name:await T(p,'prem.geri_yukle'),exact:true});
    await olunca(()=>b.isEnabled());await b.click();const h=await T(p,'prem.geri_hata');
    ok(await olunca(()=>p.locator('#sheet').getByText(h,{exact:true}).count()),m('geri yükleme iletisi yok'));
    ok(!await p.locator('#sheet').getByText(await T(p,'prem.hata'),{exact:true}).count(),m('satın alma hatası yazıyor'));
  });
};
