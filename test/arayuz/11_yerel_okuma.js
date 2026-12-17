// Arayüz testi, 11. grup: mağaza uygulamasında cihaz içi okuma (C-04, C-18) bozma turu (17.12.2026, Reality Checker) gerileme testleri.
// Yerel köprü (window.Capacitor.Plugins.YerelOku) ve Worker taklit edilir; köprü yanıtları sırayla verilir.
// Y1 (B4): köprü hiç dönmezse süre dolunca Google'a gidilir, okuyucu kilitlenmez (ikinci fotoğraf okunur).
// Y2 (B6): düşük güvenli okuma sürerken yeni fotoğraf seçilirse eski fotoğraf Google'a gitmez, yeni fotoğraf beklemeden okunur.
// Y3 (B5): sonuç yazılırken istisna olursa (Worker'dan bozuk metin) okuyucu kilitlenmez.
// Y4 (B7): yeni fotoğraf doğrulanırken önceki ürünün sonucu ve metni ekranda kalmaz.
// Y5 (B2): Google'la doğrulanamayan cihaz metni katkı izni "evet" olsa da veritabanına gitmez; doğrulanmış okumada gider (kontrol).
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const png=()=>Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
const uyu=ms=>new Promise(r=>setTimeout(r,ms));
// Koşul sağlanana dek yoklar (en çok ms); sağlandıysa true
async function olunca(f,ms){const son=Date.now()+ms;for(;;){if(await f())return true;if(Date.now()>son)return false;await uyu(100)}}
async function kur(br,B,opt,{cevaplar,worker={},init=null}){
  const ctx=await br.newContext({...opt,viewport:{width:390,height:844},locale:'tr-TR'});
  const log={kopru:0,worker:0,urun:[],errs:[]};
  await ctx.exposeBinding('kopruSay',()=>{log.kopru++});
  await ctx.addInitScript(([cv,ini])=>{
    if(ini)eval(ini);
    let i=0;
    window.Capacitor={isNativePlatform:()=>true,Plugins:{YerelOku:{
      metinOku:async()=>{const c=cv[Math.min(i,cv.length-1)];i++;await window.kopruSay();
        if(c.asla)return new Promise(()=>{});
        await new Promise(r=>setTimeout(r,c.gecikme||20));
        return c.sonuc},
      barkodOku:async()=>({kodlar:[]}),
    }}};
  },[cevaplar,init]);
  const p=await ctx.newPage();
  p.on('pageerror',e=>log.errs.push(e.message));
  await p.route('**/*',async r=>{
    const u=r.request().url(),rq=r.request();
    if(/inapp-ocr-[^/]*\.workers\.dev/.test(u)){
      if(rq.method()==='OPTIONS')return r.fulfill({status:204,headers:CORS});
      const pd=rq.postData()||'';
      if(rq.method()==='POST'&&/"image"/.test(pd)){
        log.worker++;const w=(worker.sira&&worker.sira[log.worker-1])||worker;
        await uyu(w.gecikme||20);
        if(w.mod==='ok')return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:JSON.stringify(w.yanit||{text:w.text})}).catch(()=>{});
        if(w.mod==='503')return r.fulfill({status:503,contentType:'application/json',headers:CORS,body:JSON.stringify({error:'x',kod:'tavan'})}).catch(()=>{});
        return r.abort().catch(()=>{});
      }
      if(rq.method()==='POST'&&/\/urun/.test(u)){log.urun.push(pd);return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:'{"ok":true}'})}
      return r.abort().catch(()=>{});
    }
    if(!/^http:\/\/localhost:/.test(u))return r.abort().catch(()=>{});
    return r.continue();
  });
  await p.goto(B+'ocr.html');await p.waitForLoadState('networkidle');
  await olunca(()=>p.evaluate(()=>typeof YEREL_AYAR!=='undefined'&&!!yerelKopru()),8000);
  return {ctx,p,log};
}
async function foto(p,ad){
  const fc=p.waitForEvent('filechooser',{timeout:8000});
  await p.getByText(ad||'Fotoğraf çek',{exact:true}).click();
  await (await fc).setFiles({name:'e.png',mimeType:'image/png',buffer:png()});
}
const durum=p=>p.evaluate(()=>({st:document.getElementById('st').textContent,metin:document.getElementById('metin').value,
  sonuc:document.getElementById('sonuc').innerText,mesgul:OKU.mesgul}));
const IYI={text:'İçindekiler: Su, şeker, süt tozu, fındık.',guven:0.95};

module.exports=async({br,B,opt,ok})=>{
  // Y1: köprü dönmüyor (süre testte 500 ms'ye indirilir; ürün değeri test/yerel_oku.js'te 3–20 sn sınırıyla)
  {const r=await kur(br,B,opt,{cevaplar:[{asla:true},{sonuc:IYI}],worker:{mod:'ok',text:'İçindekiler: Google metni, tuz.'}});
    await r.p.evaluate(()=>{YEREL_AYAR.sure=500});
    await foto(r.p);
    const g=await olunca(async()=>/Google metni/.test((await durum(r.p)).metin),6000);
    ok(g&&r.log.worker===1,'Y1: köprü dönmeyince süre dolunca Google okudu (Worker '+r.log.worker+')');
    await olunca(async()=>!(await durum(r.p)).mesgul,3000);
    await foto(r.p);
    ok(await olunca(async()=>/fındık/.test((await durum(r.p)).metin),6000),'Y1: okuyucu kilitlenmedi, ikinci fotoğraf okundu: '+JSON.stringify(await durum(r.p)).slice(0,160));
    ok(!r.log.errs.length,'Y1: sayfa hatası yok '+r.log.errs);
    await r.ctx.close();}

  // Y2: vazgeçilen fotoğraf Google'a gitmez
  {const r=await kur(br,B,opt,{cevaplar:[{gecikme:800,sonuc:{text:'Su, şe',guven:0.4}},{sonuc:IYI}],worker:{mod:'ok',text:'ESKİ FOTOĞRAFIN GOOGLE METNİ',gecikme:3000}});
    await foto(r.p);await olunca(()=>r.log.kopru>=1,3000);
    const t0=Date.now();await foto(r.p);
    const geldi=await olunca(async()=>/fındık/.test((await durum(r.p)).metin),6000),ms=Date.now()-t0;
    ok(geldi&&ms<2500,'Y2: yeni fotoğraf Google\'ı beklemeden okundu ('+ms+' ms)');
    await olunca(async()=>!(await durum(r.p)).mesgul,4000);
    ok(r.log.kopru===2&&r.log.worker===0,'Y2: eski fotoğraf Google\'a gönderilmedi (köprü '+r.log.kopru+', Worker '+r.log.worker+')');
    ok(!/ESKİ/.test((await durum(r.p)).metin),'Y2: eski fotoğrafın metni yazılmadı');
    await r.ctx.close();}

  // Y3: yazarken istisna (Worker metni sayı) okuyucuyu kilitlemez
  {const r=await kur(br,B,opt,{cevaplar:[{sonuc:{text:'Su',guven:0.3}},{sonuc:IYI}],worker:{sira:[{mod:'ok',yanit:{text:123}}]}});
    await foto(r.p);
    ok(await olunca(()=>r.log.worker===1,4000),'Y3 ön koşul: düşük güven Google\'a gitti');
    ok(await olunca(async()=>!(await durum(r.p)).mesgul,4000),'Y3: istisnadan sonra okuyucu serbest');
    await foto(r.p);
    ok(await olunca(async()=>/fındık/.test((await durum(r.p)).metin),5000),'Y3: ikinci fotoğraf okundu');
    await r.ctx.close();}

  // Y4: doğrulama sürerken önceki ürünün sonucu görünmez
  {const r=await kur(br,B,opt,{cevaplar:[{sonuc:{text:'İçindekiler: Buğday unu, şeker, süt tozu.',guven:0.95}},{sonuc:{text:'Su, şe',guven:0.4}}],
      worker:{mod:'ok',text:'İçindekiler: Su, şeker, fındık.',gecikme:2500}});
    await foto(r.p);
    ok(await olunca(async()=>/Gluten/.test((await durum(r.p)).sonuc),6000),'Y4 ön koşul: ilk ürünün sonucunda gluten var');
    await foto(r.p);
    ok(await olunca(async()=>/doğrulanıyor/i.test((await durum(r.p)).st),4000),'Y4 ön koşul: ikinci fotoğraf doğrulanıyor');
    const d=await durum(r.p);
    ok(!/Gluten|Süt/.test(d.sonuc)&&!/Buğday/.test(d.metin),'Y4: doğrulanırken önceki ürünün sonucu ve metni yok: '+JSON.stringify({metin:d.metin,sonuc:d.sonuc.slice(0,120)}));
    ok(await olunca(async()=>/fındık/.test((await durum(r.p)).metin),6000),'Y4: doğrulanan metin geldi');
    await r.ctx.close();}

  // Y5: doğrulanamayan cihaz metni katkıya gitmez; doğrulanmış (yüksek güven) okumada gider (testin yolu gerçekten katkıya ulaşıyor)
  const ean=b=>{let s=0;[...b].forEach((c,i)=>s+=+c*(i%2?3:1));return b+((10-s%10)%10)};
  for(const [guven,ad,beklenen] of [[0.55,'doğrulanamadı',0],[0.95,'kontrol: güvenli cihaz okuması',1]]){
    const r=await kur(br,B,opt,{init:"try{localStorage.setItem('barkod_katki','evet')}catch(e){}",
      cevaplar:[{sonuc:{text:'İçindekiler: Buğday unu, şeker, palm yağı, tuz, E322.',guven}}],worker:{mod:'503'}});
    await r.p.getByRole('button',{name:'Barkod okut'}).click();
    await r.p.getByLabel('Barkod numarası').first().fill(ean('869999912345'));
    await r.p.getByRole('button',{name:'Ara',exact:true}).click();
    await r.p.getByRole('button',{name:'İçerik listesini fotoğrafla'}).waitFor({timeout:25000});
    await foto(r.p,'Galeriden ya da dosyadan fotoğraf yükle');
    await olunca(async()=>/Buğday/.test((await durum(r.p)).metin),6000);
    await olunca(()=>r.log.urun.length>=beklenen&&beklenen>0,beklenen?5000:1500);
    const govde=await r.p.locator('body').innerText();
    ok(r.log.urun.length===beklenen&&/Teşekkürler/.test(govde)===!!beklenen,'Y5 '+ad+': veritabanına giden katkı '+r.log.urun.length+' (beklenen '+beklenen+')');
    if(!beklenen)ok(/doğrulanamadı/.test((await durum(r.p)).st),'Y5: doğrulanamadı notu görünüyor');
    await r.ctx.close();}
};
