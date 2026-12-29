// Arayüz testi, 11. grup: mağaza uygulamasında cihaz içi okuma (C-04, C-18) bozma turu (17.12.2026, Reality Checker) gerileme testleri.
// Yerel köprü (window.Capacitor.Plugins.YerelOku) ve Worker taklit edilir; köprü yanıtları sırayla verilir.
// Y1 (B4): köprü hiç dönmezse süre dolunca Google'a gidilir, okuyucu kilitlenmez (ikinci fotoğraf okunur).
// Y2 (B6): düşük güvenli okuma sürerken yeni fotoğraf seçilirse eski fotoğraf Google'a gitmez, yeni fotoğraf beklemeden okunur.
// Y3 (B5): sonuç yazılırken istisna olursa (Worker'dan bozuk metin) okuyucu kilitlenmez.
// Y4 (B7): yeni fotoğraf doğrulanırken önceki ürünün sonucu ve metni ekranda kalmaz.
// Y5 (B2, 2. tur Y1): Google'la doğrulanamayan cihaz metni katkı izni "evet" olsa da veritabanına gitmez: ne içerik (/urun) ne metindeki
//   besin tablosu (/besin); doğrulanmış okumada gider (kontrol).
// Y6 (2. tur Y1): doğrulanmış içerikten sonra eklenen doğrulanamayan besin tablosu fotoğrafı /besin'e gitmez.
// Y6b (INC-4 bozma turu, 22.12.2026): doğrulanmamış içerikten sonra okunan tablo fotoğrafı (iyi, okunamayan ya da açılamayan) ve ürünü
//   kaydetmek engeli kaldırmaz: içerik ne sorulur ne sormadan gider.
// Y7 (2. tur Y2): barkod köprüsü hiç dönmezse süre dolunca "okunuyor" biter, elle giriş kullanılabilir.
// Y8 (17.12.2026, ocr_kisi yük kararsızlığının nedeni): gıda listesi okumadan sonra yüklenince "listeler yüklendi" bilgisi okuma mesajını
//   (burada "doğrulanamadı" uyarısı) silmez; liste okumasız yüklenince bilgi yine görünür (kontrol). Web'de de aynı setSt yolu.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const png=()=>Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
const uyu=ms=>new Promise(r=>setTimeout(r,ms));
// Koşul sağlanana dek yoklar (en çok ms); sağlandıysa true
async function olunca(f,ms){const son=Date.now()+ms;for(;;){if(await f())return true;if(Date.now()>son)return false;await uyu(100)}}
async function kur(br,B,opt,{cevaplar,worker={},init=null,listeBekle=null}){
  const ctx=await br.newContext({...opt,viewport:{width:390,height:844},locale:'tr-TR'});
  const log={kopru:0,worker:0,urun:[],besin:[],errs:[]};
  await ctx.exposeBinding('kopruSay',()=>{log.kopru++});
  await ctx.addInitScript(([cv,ini])=>{
    if(ini)eval(ini);
    let i=0;
    window.Capacitor={isNativePlatform:()=>true,Plugins:{YerelOku:{
      isit:async()=>({saglam:true}),   // cihaz okuması ancak modelin sınaması sağlam dönünce katkıya açılır (askıda, bozuk, yok: 18_kural1_koken.js)
      metinOku:async()=>{const c=cv[Math.min(i,cv.length-1)];i++;await window.kopruSay();
        if(c.asla)return new Promise(()=>{});
        if(c.tut)await new Promise(r=>{window.__birak=r});   // test bırakana dek bekler (süre tahmini yok)
        await new Promise(r=>setTimeout(r,c.gecikme||20));
        return c.sonuc},
      barkodOku:async()=>window.__barkodAsla?new Promise(()=>{}):{kodlar:[]},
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
      if(rq.method()==='POST'&&/\/besin/.test(u)){log.besin.push(pd);return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:'{"ok":true}'})}
      return r.abort().catch(()=>{});
    }
    if(!/^(blob:)?http:\/\/localhost:/.test(u))return r.abort().catch(()=>{});
    if(listeBekle&&/\/data\/e_kodlari\.json/.test(u))await listeBekle;   // Y8: gıda listesi yavaş telefondaki gibi okumadan sonra gelir
    return r.continue();
  });
  await p.goto(B+'ocr.html');if(!listeBekle)await p.waitForLoadState('networkidle');
  await olunca(()=>p.evaluate(()=>typeof YEREL_AYAR!=='undefined'&&!!yerelKopru()),8000);
  return {ctx,p,log};
}
async function foto(p,ad){
  const fc=p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});
  await p.getByText(ad||'Fotoğraf çek',{exact:true}).click();
  await (await fc).setFiles({name:'e.png',mimeType:'image/png',buffer:png()});
}
const durum=p=>p.evaluate(()=>({st:document.getElementById('st').textContent,metin:document.getElementById('metin').value,
  sonuc:document.getElementById('sonuc').innerText,mesgul:OKU.mesgul}));
const tesekkur=async p=>/Teşekkürler/.test(await p.locator('body').innerText());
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
  {const r=await kur(br,B,opt,{cevaplar:[{tut:true,sonuc:{text:'Su, şe',guven:0.4}},{sonuc:IYI}],worker:{mod:'ok',text:'ESKİ FOTOĞRAFIN GOOGLE METNİ',gecikme:3000}});
    await foto(r.p);ok(await olunca(()=>r.log.kopru>=1,3000),'Y2 ön koşul: ilk fotoğraf köprüde');
    await foto(r.p);   // ilk okuma hâlâ köprüde: kullanıcı yeni fotoğraf seçti
    const t0=Date.now();await r.p.evaluate(()=>window.__birak());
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

  // Y5: doğrulanmamış cihaz metni katkıya gitmez: orta güvende (0,50–0,80; Google'a gidilmez, "okuma net değil" notu) ve Google'ın yanıt
  // veremediği düşük güvende ("doğrulanamadı"); doğrulanmış (yüksek güven) okumada gider (testin yolu gerçekten katkıya ulaşıyor)
  const ean=b=>{let s=0;[...b].forEach((c,i)=>s+=+c*(i%2?3:1));return b+((10-s%10)%10)};
  const TAB='Besin değerleri 100 g\nEnerji 1850 kJ / 442 kcal\nYağ 21 g\nDoymuş yağ 12 g\nKarbonhidrat 56 g\nŞekerler 45 g\nProtein 6,4 g\nTuz 0,35 g';
  const ICERIK='İçindekiler: Buğday unu, şeker, palm yağı, tuz, E322.';
  for(const [guven,ad,beklenen] of [[0.55,'orta güven (okuma net değil)',0],[0.30,'doğrulanamadı',0],[0.95,'kontrol: güvenli cihaz okuması',1]]){
    const r=await kur(br,B,opt,{init:"try{localStorage.setItem('barkod_katki','evet')}catch(e){}",
      cevaplar:[{sonuc:{text:ICERIK+'\n'+TAB,guven}}],worker:{mod:'503'}});
    await r.p.getByRole('button',{name:'Barkod okut'}).click();
    await r.p.getByLabel('Barkod numarası').first().fill(ean('869999912345'));
    await r.p.getByRole('button',{name:'Ara',exact:true}).click();
    await r.p.getByRole('button',{name:'İçerik listesini fotoğrafla'}).waitFor({timeout:25000});
    await foto(r.p,'Galeriden ya da dosyadan fotoğraf yükle');
    await olunca(async()=>/Buğday/.test((await durum(r.p)).metin),6000);
    // Teşekkür istek çıkınca değil yanıt dönünce yazılır: yalnız isteğe bakıp sayfayı okumak yavaş makinede düşüyordu (22.12.2026, CI)
    await olunca(async()=>beklenen>0&&r.log.urun.length>=beklenen&&await tesekkur(r.p),beklenen?8000:1500);
    const govde=await r.p.locator('body').innerText();
    ok(r.log.urun.length===beklenen&&/Teşekkürler/.test(govde)===!!beklenen,'Y5 '+ad+': veritabanına giden katkı '+r.log.urun.length+' (beklenen '+beklenen+')');
    ok(r.log.besin.length===beklenen,'Y5 '+ad+': giden besin tablosu '+r.log.besin.length+' (beklenen '+beklenen+')');
    if(!beklenen&&guven<0.5)ok(/doğrulanamadı/.test((await durum(r.p)).st)&&r.log.worker===1,'Y5: doğrulanamadı notu görünüyor, Google bir kez denendi (Worker '+r.log.worker+')');
    if(!beklenen&&guven>=0.5){
      ok(/Okuma net değil; sonuç eksik olabilir\./.test(govde)&&/telefonda/.test((await durum(r.p)).st),'Y5 '+ad+': sonuç "okuma net değil" notuyla gösterildi: '+(await durum(r.p)).st);
      ok(r.log.worker===0,'Y5 '+ad+': Google\'a gidilmedi (Worker '+r.log.worker+')');
    }
    // Ortak çıkış noktasının (barkodWorker) kapısı: 18_kural1_koken.js "Sözleşme a"
    await r.ctx.close();}

  // Y6: doğrulanmış içerik, sonra doğrulanamayan besin tablosu eki
  {const r=await kur(br,B,opt,{init:"try{localStorage.setItem('barkod_katki','evet')}catch(e){}",
      cevaplar:[{sonuc:{text:ICERIK,guven:0.95}},{sonuc:{text:TAB,guven:0.5}}],worker:{mod:'503'}});
    await r.p.getByRole('button',{name:'Barkod okut'}).click();
    await r.p.getByLabel('Barkod numarası').first().fill(ean('869999912346'));
    await r.p.getByRole('button',{name:'Ara',exact:true}).click();
    await r.p.getByRole('button',{name:'İçerik listesini fotoğrafla'}).waitFor({timeout:25000});
    await foto(r.p,'Galeriden ya da dosyadan fotoğraf yükle');
    ok(await olunca(async()=>r.log.urun.length===1&&await tesekkur(r.p),8000),'Y6 ön koşul: doğrulanmış içerik katkısı gitti, yanıtı döndü');
    const btn=r.p.getByRole('button',{name:/Galeriden ya da dosyadan/}).last();
    ok(await btn.count()>0,'Y6 ön koşul: besin tablosu kartında galeri düğmesi var');
    if(await btn.count()){const fc=r.p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});await btn.click();await (await fc).setFiles({name:'t.png',mimeType:'image/png',buffer:png()});
      ok(await olunca(async()=>/Protein/.test((await durum(r.p)).metin)&&await r.p.locator('#sonuc .okunot').count()===1,6000),'Y6 ön koşul: tablo okundu, "okuma net değil" notu düştü');
      await olunca(()=>r.log.besin.length>0,1500);
      ok(r.log.besin.length===0,'Y6: doğrulanamayan besin tablosu eki gönderilmedi ('+r.log.besin.length+')');}
    await r.ctx.close();}

  // Y6b: doğrulanmamış içerik, sonra tablo fotoğrafı ya da "Kaydet"
  for(const son of ['iyi','okunamadı','bozuk dosya','kaydet'])for(const izin of ['','evet']){
    const ad='Y6b '+son+(izin?' (sormadan kaydet)':'');
    const r=await kur(br,B,opt,{init:izin?"try{localStorage.setItem('barkod_katki','evet')}catch(e){}":null,
      cevaplar:[{sonuc:{text:ICERIK,guven:0.3}},{sonuc:son==='iyi'?{text:TAB,guven:0.95}:{text:'',guven:0}}],worker:{mod:'503'}});
    await r.p.getByRole('button',{name:'Barkod okut'}).click();
    await r.p.getByLabel('Barkod numarası').first().fill(ean('869999912347'));
    await r.p.getByRole('button',{name:'Ara',exact:true}).click();
    await r.p.getByRole('button',{name:'İçerik listesini fotoğrafla'}).waitFor({timeout:25000});
    await foto(r.p,'Galeriden ya da dosyadan fotoğraf yükle');
    ok(await olunca(async()=>{const d=await durum(r.p);return !d.mesgul&&/doğrulanamadı/.test(d.st)&&/Buğday/.test(d.metin)&&await r.p.locator('#sonuc .resbar').count()===1},8000),ad+' ön koşul: içerik doğrulanamadı');
    if(son==='kaydet')await r.p.evaluate(()=>fotoTemizle());   // ürün kaydedilince fotoğraf kalkar, sonuç ekranda kalır (js/arayuz_kayit.js)
    else{const st=(await durum(r.p)).st,fc=r.p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});await r.p.getByRole('button',{name:/Galeriden ya da dosyadan/}).last().click();
      await (await fc).setFiles({name:'t.png',mimeType:'image/png',buffer:son==='bozuk dosya'?Buffer.from('x'):png()});
      ok(await olunca(async()=>{const d=await durum(r.p);return !d.mesgul&&d.st!==st&&(son!=='iyi'||/Protein/.test(d.metin))},10000),ad+' ön koşul: tablo fotoğrafı işlendi: '+(await durum(r.p)).st);}
    await r.p.evaluate(()=>run());await uyu(500);   // bekleme-bilerek: gitmemesi gereken istek görünsün (profil değişince de böyle yeniden çizilir)
    ok(r.log.urun.length+r.log.besin.length===0&&!/kaydedelim/.test((await durum(r.p)).sonuc),ad+': doğrulanmamış içerik sorulmaz, gitmez: '+r.log.urun.length+'/'+r.log.besin.length);
    ok(!r.log.errs.length,ad+': sayfa hatası yok '+r.log.errs);
    await r.ctx.close();}

  // Y7: barkod köprüsü dönmüyor
  {const r=await kur(br,B,opt,{cevaplar:[{sonuc:IYI}],init:'window.__barkodAsla=true'});
    await r.p.evaluate(()=>{YEREL_AYAR.sure=500});
    await r.p.getByRole('button',{name:'Barkod okut'}).click();
    const fc=r.p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});await r.p.getByText('Barkodun fotoğrafını seç',{exact:true}).click();
    await (await fc).setFiles({name:'b.png',mimeType:'image/png',buffer:png()});
    ok(await olunca(()=>r.p.evaluate(()=>window.__barkodAsla===true),2000),'Y7 ön koşul: barkod köprüsü dönmüyor');
    const bitti=await olunca(async()=>!/barkod okunuyor/i.test(await r.p.locator('body').innerText()),5000);
    ok(bitti,'Y7: süre dolunca "okunuyor" bitti');
    ok(await r.p.getByLabel('Barkod numarası').first().isVisible(),'Y7: elle barkod girişi kullanılabilir');
    ok(!r.log.errs.length,'Y7: sayfa hatası yok '+r.log.errs);
    await r.ctx.close();}

  // Y8: liste okumadan sonra yüklenir
  {const TR=require('../../i18n/tr.json');let birak;const listeBekle=new Promise(r=>{birak=r});
    const r=await kur(br,B,opt,{cevaplar:[{sonuc:{text:'Su',guven:0.3}}],worker:{mod:'503'},listeBekle});
    await foto(r.p);
    ok(await olunca(async()=>(await durum(r.p)).st===TR['ocr.dogrulanamadi'],8000),'Y8 ön koşul: "doğrulanamadı" uyarısı liste yüklenmeden görünüyor');
    ok(await r.p.evaluate(()=>typeof IDX==='undefined'||!IDX),'Y8 ön koşul: gıda listesi henüz yüklenmedi');
    birak();
    ok(await olunca(()=>r.p.evaluate(()=>typeof IDX!=='undefined'&&!!IDX),8000),'Y8 ön koşul: liste sonradan yüklendi');
    ok((await durum(r.p)).st===TR['ocr.dogrulanamadi'],'Y8: liste yüklenince "doğrulanamadı" uyarısı silinmedi ('+(await durum(r.p)).st+')');
    await r.ctx.close();}
  {const r=await kur(br,B,opt,{cevaplar:[{sonuc:IYI}]});
    ok(await olunca(async()=>/listeleri yüklendi/.test((await durum(r.p)).st),8000),'Y8 kontrol: okuma yokken "listeler yüklendi" bilgisi görünüyor');
    await r.ctx.close();}
  // Y9 (18.12.2026, gizlilik metni): uygulamada (köprü var) Gizlilik maddesi cihaz içi okumayı anlatır; web'de eski metin. İkisinde de ağ başına
  // günlük okuma sınırının izi (gizlilik.7) yazar. Madde sayısı 7: biri düşerse ya da iki kez eklenirse düşer.
  {const TR=require('../../i18n/tr.json');
    const maddeler=p=>p.evaluate(()=>[...document.querySelectorAll('details.gzp li')].map(x=>x.textContent));
    const r=await kur(br,B,opt,{cevaplar:[{sonuc:IYI}]});
    ok(await olunca(async()=>(await maddeler(r.p)).length>0,8000),'Y9 ön koşul: uygulamada gizlilik maddeleri çizildi');
    const u=await maddeler(r.p);
    ok(u.length===7,'Y9: uygulamada 7 gizlilik maddesi ('+u.length+')');
    ok(u.includes(TR['gizlilik.1_uygulama'])&&!u.includes(TR['gizlilik.1']),'Y9: uygulamada cihaz içi okuma anlatılıyor, "her fotoğraf Google\'a" metni yok');
    ok(u.includes(TR['gizlilik.7']),'Y9: uygulamada ağ sınırı izi maddesi var');
    await r.ctx.close();
    const ctx=await br.newContext({...opt,viewport:{width:390,height:844},locale:'tr-TR'});const p=await ctx.newPage();
    await p.route('**/*',x=>/^(blob:)?http:\/\/localhost:/.test(x.request().url())?x.continue():x.abort().catch(()=>{}));
    await p.goto(B+'ocr.html');
    ok(await olunca(async()=>(await maddeler(p)).length>0,8000),'Y9 ön koşul: web\'de gizlilik maddeleri çizildi');
    const w=await maddeler(p);
    ok(w.length===7&&w.includes(TR['gizlilik.1'])&&!w.includes(TR['gizlilik.1_uygulama'])&&w.includes(TR['gizlilik.7']),
      'Y9: web\'de 7 madde, Google metni ve ağ sınırı izi: '+w.length);
    await ctx.close();}
};
