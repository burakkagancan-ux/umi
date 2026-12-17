// Kabul testi: mağaza uygulamasında fotoğraf önce telefonun kendi motoruyla okunur, Google'a (Worker) yalnız cihazın güveni düşükse
// gidilir (kullanıcının isteği: "Umi de öyle bir yapı kurmalıyız ki maliyeti minimize edecek ama verimi maksimumda tutacak.";
// karar belgeler/mimari/okuma.md §1 ve §4). Ölçütler TR ve EN arayüzde:
//  1. Köprü var, cihaz güveni 0,95: Worker'a OCR isteği GİTMEZ; içerik kutusunda cihaz metni olur; analiz sonucu görünür.
//  2. Köprü var, güven 0,40; Worker 2 sn gecikmeyle yanıtlar: tam 1 Worker isteği; yanıt gelmeden ekranda "doğrulanıyor" türü bir durum
//     vardır ve "bulunamadı", "Okuma tamamlandı" ve analiz sonucu GÖRÜNMEZ; yanıttan sonra kutuda Worker metni olur.
//  3. Köprü var, güven 0,40; Worker 503 {kod:"tavan"} ya da ağ hatası verir: cihaz metni kullanılır, metnin doğrulanamadığını söyleyen
//     uyarı görünür; cdn.jsdelivr.net'e istek gitmez.
//  4. Köprü var, metinOku hata verir: Worker'a 1 istek gider, Worker metni kutuya yazılır.
//  5. Köprü yok (web): Worker'a 1 istek gider, Worker metni kutuya yazılır, "doğrulanıyor" durumu hiç görünmez.
//  6. Barkod: köprü var, barkodOku bir EAN-13 verir; "Barkod okut" > "Barkodun fotoğrafını seç" yolunda kod köprüden alınır,
//     js/vendor/zxing betiğine istek GİTMEZ.
// Dış yüzler taklit edilir: yerel köprü (context.addInitScript; çağrı sayacı exposeBinding ile Node tarafına), Worker (p.route).
// Sayfanın içine bakılmaz; ekranda görünen metin ve içerik kutusu (yer tutucusuyla) okunur.
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const DIL={
  tr:{loc:'tr-TR',foto:'Fotoğraf çek',barkod:'Barkod okut',barkodSec:'Barkodun fotoğrafını seç',
    dogruluyor:/doğrulan/i,bulunamadi:/bulunamadı/i,tamam:/Okuma tamamlandı/,analiz:/Alerjenler|Katkı maddesi|Okunan Diğer İçerik/,
    gluten:/Alerjenler[\s\S]*(gluten|süt)/i,
    uyari:/doğrulanamad|doğrulayamad|doğrulanmad|doğrulanmam|kontrol edin|kontrol etmeniz|kontrol edilmeli/i,
    barkodYok:/Fotoğrafta barkod okunamadı/,
    ph:/Okunan metin burada görünür/,cihaz_tam:'Su, şeker, buğday unu, süt tozu'},
  en:{loc:'en-US',foto:'Take photo',barkod:'Scan barcode',barkodSec:'Choose a photo of the barcode',
    dogruluyor:/verif/i,bulunamadi:/not found/i,tamam:/Reading complete/,analiz:/Allergens|Additive|Other Ingredients Read/,
    gluten:/Allergens[\s\S]*(gluten|milk)/i,
    uyari:/could not be verified|couldn.t be verified|not (been )?verified|unverified|unable to verify|could not verify|couldn.t verify|please check|check (it|the text|that)|double-check|should be checked|needs? (to be )?checking/i,
    barkodYok:/No barcode could be read in the photo/,
    ph:/The text that was read appears here/,cihaz_tam:'Water, sugar, wheat flour, milk powder'},
};
const EAN='8690504025207';

function png(){return Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64')}
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};

// Bağlam + sayfa kurar. kopru: null (web) ya da {text,guven,reject,kodlar}; worker: {mod:'ok'|'503'|'abort', text, gecikme}
async function kur(br,B,opt,d,kopru,worker){
  const ctx=await br.newContext({...opt,locale:d.loc});
  const sayac={metin:0,barkod:0};
  if(kopru){
    await ctx.exposeBinding('sayacArt',(src,ad)=>{sayac[ad]++});
    await ctx.addInitScript(cfg=>{
      window.Capacitor={isNativePlatform:()=>true,Plugins:{YerelOku:{
        metinOku:async()=>{await window.sayacArt('metin');if(cfg.reject)throw new Error('yerel okuma yok');
          return {text:cfg.text,guven:cfg.guven,kutu_surum:1,kutu:[],boyut:[1,1]}},
        barkodOku:async()=>{await window.sayacArt('barkod');return {kodlar:cfg.kodlar||[]}},
      }}};
    },kopru);
  }
  const r=await ac(ctx,B+'ocr.html');
  r.ctx=ctx;r.worker=0;r.sayac=sayac;r.cdn=0;r.zxing=0;
  r.p.on('request',q=>{const u=q.url();if(/cdn\.jsdelivr\.net/.test(u))r.cdn++;if(/js\/vendor\/zxing/.test(u))r.zxing++});
  await r.p.route(/inapp-ocr-[^/]*\.workers\.dev/,async q=>{
    const rq=q.request();
    if(rq.method()==='OPTIONS')return q.fulfill({status:204,headers:CORS});
    if(rq.method()==='POST'&&/"image"/.test(rq.postData()||'')){
      r.worker++;
      const w=worker||{mod:'abort'};
      if(w.gecikme)await bekle(w.gecikme);
      if(w.mod==='ok')return q.fulfill({status:200,contentType:'application/json',headers:CORS,body:JSON.stringify({text:w.text})}).catch(()=>{});
      if(w.mod==='503')return q.fulfill({status:503,contentType:'application/json',headers:CORS,body:JSON.stringify({error:'x',kod:'tavan'})}).catch(()=>{});
    }
    return q.abort().catch(()=>{});
  });
  return r;
}
async function dosyaVer(p,loc){
  const fc=p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});
  await loc.click();
  await (await fc).setFiles({name:'etiket.png',mimeType:'image/png',buffer:png()});
}
const kutu=(p,d)=>p.getByPlaceholder(d.ph);
const govde=p=>p.locator('body').innerText();
// Görünen sayfa metninde (gizli öğeler sayılmaz) ifade belirene dek yoklar; getByText().first() gizli bir eşleşmeyi seçebilir
async function metinVar(p,re,ms){const son=Date.now()+ms;while(Date.now()<son){if(re.test(await govde(p)))return true;await bekle(200)}return false}
async function kutuMetni(p,d,ms){return yerlesince(()=>kutu(p,d).inputValue(),ms||6000,300)}
async function kutuda(p,d,parca,ms){
  const son=Date.now()+(ms||10000);let t='';
  while(Date.now()<son){t=await kutu(p,d).inputValue();if(t.includes(parca))return t;await bekle(200)}
  return t;
}

async function durum(br,B,opt,ok,ad,d,kopru,worker,fn){
  const r=await kur(br,B,opt,d,kopru,worker);
  try{
    ok(!d.dogruluyor.test(await govde(r.p))&&!d.tamam.test(await govde(r.p)),ad+': açılışta (fotoğraftan önce) doğrulama/okuma durumu zaten görünüyor');
    await fn(r);
    ok(r.errs.length===0,ad+': sayfa hatası: '+r.errs.join(' | '));
  }finally{await r.ctx.close()}
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  for(const [k,d] of Object.entries(DIL)){
    const A=k.toUpperCase();
    const TEL={text:d.cihaz_tam,guven:0.95};
    const ZAYIF={text:k==='tr'?'Su, şeker':'Water, sugar',guven:0.40};
    const FINDIK=k==='tr'?'Su, şeker, fındık':'Water, sugar, hazelnut';
    const FPARCA=k==='tr'?'fındık':'hazelnut';
    const ZPARCA=k==='tr'?'Su, şeker':'Water, sugar';

    // 1: güven yüksek → Worker'a istek yok, cihaz metni kutuda, analiz görünür
    isler.push(durum(br,B,opt,ok,A+' 1 güven yüksek',d,TEL,{mod:'ok',text:'WORKER METNİ'},async r=>{
      const ad=A+' 1 güven yüksek';
      await dosyaVer(r.p,r.p.getByText(d.foto,{exact:true}));
      const t=await kutuda(r.p,d,d.cihaz_tam,8000);
      ok(t.includes(d.cihaz_tam),ad+': içerik kutusunda cihaz metni yok: "'+t+'"');
      ok(await gorunur(r.p.getByText(d.gluten),8000)||d.gluten.test(await govde(r.p)),ad+': analiz sonucu (gluten/süt uyarısı) görünmüyor');
      await bekle(1500);
      ok(r.worker===0,ad+': Worker\'a '+r.worker+' OCR isteği gitti (0 bekleniyordu)');
      ok(r.sayac.metin===1,ad+': köprü metinOku '+r.sayac.metin+' kez çağrıldı (1 bekleniyordu)');
      ok(!(await kutu(r.p,d).inputValue()).includes('WORKER'),ad+': kutuya Worker metni yazıldı');
    }));

    // 2: güven düşük → 1 Worker isteği; yanıt gelene dek "doğrulanıyor", sonuç/"bulunamadı" yok; sonra Worker metni
    isler.push(durum(br,B,opt,ok,A+' 2 güven düşük',d,ZAYIF,{mod:'ok',text:FINDIK,gecikme:2000},async r=>{
      const ad=A+' 2 güven düşük';
      await dosyaVer(r.p,r.p.getByText(d.foto,{exact:true}));
      // Worker 2 sn sonra yanıtlar: yanıttan önceki pencerede (1,6 sn) 100 ms aralıkla yoklanır; doğrulama durumu en az bir kez
      // görülmeli, yasak metinler hiç görülmemeli (sabit bir an yerine pencere: paralel koşuda köprü gidiş-dönüşü yavaşlayabilir)
      let gordu=false,ilk='';const yasak=[];
      const bas=Date.now();
      while(Date.now()-bas<1600){
        const t=await govde(r.p);if(!ilk)ilk=t;
        if(d.dogruluyor.test(t))gordu=true;
        if(d.bulunamadi.test(t))yasak.push('bulunamadı');
        if(d.tamam.test(t))yasak.push('Okuma tamamlandı');
        if(d.analiz.test(t))yasak.push('analiz sonucu');
        await bekle(100);
      }
      ok(gordu,ad+': Worker yanıtı gelmeden doğrulamanın sürdüğünü söyleyen durum hiç görünmedi. İlk ekran: '+ilk.replace(/\n+/g,' | ').slice(0,300));
      ok(yasak.length===0,ad+': Worker yanıtı gelmeden görünmemesi gerekenler göründü: '+[...new Set(yasak)].join(', '));
      const son=await kutuda(r.p,d,FPARCA,9000);
      ok(son.includes(FPARCA),ad+': yanıttan sonra kutuda Worker metni ('+FPARCA+') yok: "'+son+'"');
      await bekle(800);
      ok(r.worker===1,ad+': Worker\'a '+r.worker+' OCR isteği gitti (1 bekleniyordu)');
    }));

    // 3: güven düşük + Worker 503 (tavan) ya da ağ hatası → cihaz metni + doğrulanamadı uyarısı, jsdelivr'e istek yok
    for(const [mod,etiket] of [['503','503 tavan'],['abort','ağ hatası']]){
      isler.push(durum(br,B,opt,ok,A+' 3 '+etiket,d,ZAYIF,{mod},async r=>{
        const ad=A+' 3 '+etiket;
        await dosyaVer(r.p,r.p.getByText(d.foto,{exact:true}));
        ok(await metinVar(r.p,d.uyari,12000),ad+': metnin doğrulanamadığını söyleyen uyarı görünmüyor. Ekran: '+(await govde(r.p)).replace(/\n+/g,' | ').slice(0,300));
        const t=await kutuMetni(r.p,d,5000);
        ok(t.includes(ZPARCA),ad+': kutuda cihaz metni ("'+ZPARCA+'") yok: "'+t+'"');
        ok(r.worker>=1,ad+': Worker\'a hiç gidilmedi');
        ok(r.cdn===0,ad+': cdn.jsdelivr.net\'e '+r.cdn+' istek gitti');
      }));
    }

    // 4: köprü hata verir → Worker'a 1 istek, Worker metni kutuda
    isler.push(durum(br,B,opt,ok,A+' 4 köprü hata',d,{reject:true},{mod:'ok',text:FINDIK},async r=>{
      const ad=A+' 4 köprü hata';
      await dosyaVer(r.p,r.p.getByText(d.foto,{exact:true}));
      const t=await kutuda(r.p,d,FPARCA,10000);
      ok(t.includes(FPARCA),ad+': kutuda Worker metni yok: "'+t+'"');
      await bekle(800);
      ok(r.worker===1,ad+': Worker\'a '+r.worker+' OCR isteği gitti (1 bekleniyordu)');
    }));

    // 5: köprü yok (web) → bugünkü davranış: 1 Worker isteği, Worker metni, "doğrulanıyor" hiç görünmez
    isler.push(durum(br,B,opt,ok,A+' 5 web',d,null,{mod:'ok',text:FINDIK,gecikme:700},async r=>{
      const ad=A+' 5 web';
      let gordu=false,once=true;
      const iz=setInterval(async()=>{try{if(d.dogruluyor.test(await govde(r.p)))gordu=true}catch(e){}},80);
      try{
        await dosyaVer(r.p,r.p.getByText(d.foto,{exact:true}));
        const t=await kutuda(r.p,d,FPARCA,10000);
        ok(t.includes(FPARCA),ad+': kutuda Worker metni yok: "'+t+'"');
        await bekle(800);
      }finally{clearInterval(iz)}
      ok(!gordu,ad+': web sürümünde "doğrulanıyor" durumu göründü (mevcut davranış korunmalı)');
      ok(r.worker===1,ad+': Worker\'a '+r.worker+' OCR isteği gitti (1 bekleniyordu)');
    }));

    // 6: barkod — köprüden okunur, zxing betiğine istek gitmez
    isler.push(durum(br,B,opt,ok,A+' 6 barkod',d,{kodlar:[{deger:EAN,tur:'ean13'}]},{mod:'abort'},async r=>{
      const ad=A+' 6 barkod';
      await r.p.getByRole('button',{name:d.barkod}).click();
      await dosyaVer(r.p,r.p.getByText(d.barkodSec,{exact:true}));
      ok(await gorunur(r.p.getByText(EAN),10000),ad+': köprüden gelen barkod ('+EAN+') ekranda görünmüyor. Ekran: '+(await govde(r.p)).replace(/\n+/g,' | ').slice(0,300));
      ok(!d.barkodYok.test(await govde(r.p)),ad+': "barkod okunamadı" görünüyor');
      ok(r.sayac.barkod>=1,ad+': köprü barkodOku çağrılmadı');
      ok(r.zxing===0,ad+': js/vendor/zxing betiğine '+r.zxing+' istek gitti');
    }));
  }
  await Promise.all(isler);
};
