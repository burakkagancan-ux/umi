// Arayüz testi, 18. grup: altı hat birleştikten sonraki bozma turu (22.12.2026): hatların kesişen yolculukları. Süren barkod araması, doğrulanmamış
// okuma, sonuca dönüş, tür değişimi, yerel tarayıcı ve yedek paylaşımı birbirinin ekranını ezmemeli, engelini kaldırmamalı.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const {newPage,watch,yerlesince}=require('./ortak.js');
const {pngBoyut}=require('../kabul/_okuma_ortak.js');
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const KOD='8699999123450',FOTO=pngBoyut(1200,1600);
const YOK={govde:{bulundu:false}},HATA={durum:503,govde:{error:'x',kod:'off_hata'}};
const URUN={govde:{bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin:'İçindekiler: Buğday unu, süt tozu, emülgatör (E322).'}};
const IC='İçindekiler: Buğday unu, şeker, palm yağı, süt tozu, emülgatör (E322).',METIN='İçindekiler: Şeker, fındık, E250.';
const foto=n=>({ver:{yol:'/f'+n+'.png',kaynak:'f'+n,boyut:[1200,1600],sure:200}}),oku=(text,guven)=>({ver:{text,guven,kutu:[],kutu_surum:1,boyut:[1200,1600]}});
const kapi=()=>{let ac;const soz=new Promise(r=>{ac=r});return {soz,ac}};

module.exports=async({br,B,opt,ok})=>{
  // o.urun / o.off: sırayla verilen yanıtlar (son yanıt yinelenir; kapi: söz çözülünce); o.kopru: yerel köprü taklidi; o.eksik: 503 verilen dosya ve kaç kez; o.tut: söz çözülünce inen dosya
  const durum=async(ad,o,fn)=>{
    const ctx=await br.newContext({...opt,serviceWorkers:'block',reducedMotion:'reduce'}),errs=[],w={urun:0,off:0,posts:[],eksik:0};
    if(o.init)await ctx.addInitScript(o.init);
    if(o.kopru)await ctx.addInitScript(K=>{const P={},say={};
      ['durum','isit','tara','sec','metinOku','barkodOku','ayarlar'].forEach(ad=>{P[ad]=async()=>{const l=K[ad]||[{}],i=say[ad]=(say[ad]||0)+1,x=l[Math.min(i-1,l.length-1)];
        await new Promise(r=>setTimeout(r,30));if(x.asili)await new Promise(r=>{window.__birak=r});
        if(x.red)throw Object.assign(new Error(x.red),{code:x.red});return x.ver}});
      window.Capacitor={isNativePlatform:()=>true,convertFileSrc:y=>location.origin+'/__yerel__'+y,Plugins:{YerelOku:P}}},
      {durum:[{ver:{tarayici:true,secici:true}}],isit:[{ver:{saglam:true}}],barkodOku:[{ver:{kodlar:[]}}],...o.kopru});
    const p=await newPage(ctx);watch(p,errs);
    await p.route(/\/__yerel__\//,r=>r.fulfill({status:200,contentType:'image/png',body:FOTO}));
    if(o.eksik)await p.route('**/data/'+o.eksik[0]+'*',r=>++w.eksik<=o.eksik[1]?r.fulfill({status:503,body:'x'}):r.continue());
    if(o.tut)await p.route('**/data/'+o.tut[0]+'*',async r=>{await o.tut[1];return r.continue().catch(()=>{})});
    await p.route('**/*workers.dev/**',async r=>{const q=r.request(),y=new URL(q.url()).pathname,m=q.method();
      if(m==='OPTIONS')return r.fulfill({status:204,headers:CORS});
      const k=m==='GET'&&(y.match(/^\/(urun|off)\//)||[])[1];let v={govde:y==='/'?{text:IC}:{ok:true,n:1}};
      if(k){const l=o[k]||[YOK];v=l[Math.min(w[k]++,l.length-1)];if(v.kapi)await v.kapi}else if(m==='POST')w.posts.push(y);
      return r.fulfill({status:v.durum||200,contentType:'application/json',headers:CORS,body:JSON.stringify(v.govde)}).catch(()=>{})});
    const hazir=()=>p.waitForFunction(k=>typeof IDX!=='undefined'&&!!IDX&&!document.getElementById('m-koz').disabled&&(!k||!!YEREL.yetenek),!!o.kopru,{timeout:20000});
    try{await p.goto(B+'ocr.html');await hazir();await fn(p,m=>ad+': '+m,w,hazir);ok(!errs.filter(e=>!/503/.test(e)).length,ad+': sayfa hatası: '+errs.join(' | '))}
    catch(e){ok(false,ad+' durdu: '+e.message.split('\n')[0])}finally{await ctx.close()}};
  // Node tarafındaki koşul gerçekleşene dek yoklanır (yerlesince aynı değeri iki kez görünce döner: henüz olmamış olayı "olmadı" sayar)
  const olunca=async(f,ms)=>{const son=Date.now()+(ms||8000);while(!f()){if(Date.now()>son)return false;await new Promise(r=>setTimeout(r,40))}return true};
  const oku1=(p,f,ms)=>yerlesince(()=>p.evaluate(f),ms||4000,400);
  const ara=async p=>{await p.evaluate(k=>barkodIsle(k),KOD);await p.waitForSelector('#sonuc .bkaynak button')};
  const dugme=(p,ad)=>p.locator('#sonuc .bkaynak').getByRole('button',{name:ad,exact:true});
  const gir=(p,m,tur)=>p.evaluate(([m,tur])=>{const e=document.getElementById('metin');e.value=m;e.dispatchEvent(new InputEvent('input',{inputType:tur}))},[m,tur||'insertFromPaste']);
  const sonuc=p=>p.waitForSelector('#sonuc .resbar',{timeout:15000});

  // 1. "Yeniden dene" sürerken kullanıcı başka bir şey yaptı: geç gelen yanıt (ürün ya da yine hata) onun ekranını ezmez
  for(const [ad,yap,bekle] of [
    ['yapıştırma',p=>gir(p,METIN),METIN],
    ['yazma',p=>gir(p,METIN,'insertText'),METIN],
    ['ana düğmeden fotoğraf',async p=>{await p.setInputFiles('#dosya',{name:'a.png',mimeType:'image/png',buffer:FOTO})},IC]])
    for(const [son,yanit] of [['ürün',URUN],['hata',HATA]]){const K=kapi();
      await durum('1 '+ad+', geç '+son,{urun:[HATA,{...yanit,kapi:K.soz}],off:[HATA,{...HATA,kapi:K.soz}]},async(p,m,w)=>{
        await ara(p);await dugme(p,'Yeniden dene').click();await p.waitForFunction(()=>/aranıyor/.test(document.getElementById('st').textContent));
        await yap(p);await sonuc(p);
        const yanitlar=p.waitForResponse(r=>/\/off\//.test(r.url()));K.ac();await yanitlar;
        const s=await oku1(p,()=>document.getElementById('metin').value+'||'+document.getElementById('st').textContent+'||'+!!document.querySelector('#sonuc .resbar'));
        ok(s.startsWith(bekle+'||')&&s.endsWith('||true'),m('geç gelen yanıt ekranı ezdi: '+s));
        ok(!/aranıyor/.test(s),m('durum satırında "aranıyor" kaldı: '+s));
      })}
  // Geçersiz barkod okutuldu: arama bırakılır ama kartın düğmesi kapalı kalmaz
  await durum('1 geçersiz barkod',{urun:[HATA,{...HATA,kapi:new Promise(()=>{})}],off:[HATA]},async(p,m)=>{
    await ara(p);await dugme(p,'Yeniden dene').click();await p.evaluate(()=>barkodIsle('8699999123451'));
    ok(await dugme(p,'Yeniden dene').isEnabled(),m('"Yeniden dene" kapalı kaldı'));
    ok(/Geçersiz barkod/.test(await p.textContent('#st')),m('geçersiz barkod söylenmedi'));
  });

  // 2. Orta güvenli okuma, araya giren adım, sonra metinde tek harf düzeltme: içerik topluluk veritabanına gitmez, sorulmaz ("Her zaman kaydet" seçiliyken de)
  const TABLO='Besin değerleri 100 g için: Enerji 450 kcal, Yağ 20 g, Doymuş yağ 8 g, Karbonhidrat 60 g, Şekerler 30 g, Protein 6 g, Tuz 0,5 g';
  const adim={
    'dönüş':async(p,hazir)=>{await p.goto(B+'ansiklopedi.html');await p.goto(B+'ocr.html');await hazir();await sonuc(p)},
    'tür':async p=>{await p.click('#m-koz');await p.waitForFunction(()=>MODE==='koz'&&!!KIDX&&!!document.getElementById('sonuc').firstElementChild,null,{timeout:20000});await p.click('#m-gida');await sonuc(p)},
    'tablo':async p=>{await p.evaluate(()=>besinFotoIste(document.getElementById('metin').value,'dosya',false));await p.waitForFunction(()=>/450 kcal/.test(document.getElementById('metin').value))}};
  for(const yol of [['dönüş'],['tür'],['tablo'],['tür','tablo'],['tablo','dönüş']])for(const izin of ['','evet'])await durum('2 '+yol.join('+')+(izin?' (her zaman kaydet)':''),{urun:[HATA],off:[HATA],
    kopru:{tara:[foto(1)],sec:[foto(2)],metinOku:[oku(IC,.65),oku(TABLO,.95)]}},async(p,m,w,hazir)=>{
    if(izin)await p.evaluate(()=>localStorage.setItem('barkod_katki','evet'));
    await ara(p);await dugme(p,'İçerik listesini fotoğrafla').click();await p.waitForSelector('#sonuc .okunot');
    for(const a of yol)await adim[a](p,hazir);
    ok(await p.evaluate(k=>!!BARKOD&&BARKOD.kod===k,KOD),m('ön koşul: ürün barkoda bağlı değil'));
    await gir(p,(await p.inputValue('#metin')).replace('şeker','şekerr'),'insertText');
    await p.waitForFunction(()=>histLoad().some(x=>/şekerr/.test(x.text)));
    ok(!await oku1(p,()=>document.getElementById('sonuc').textContent.includes(t('barkod.katki_soru'))),m('düzeltilen orta güvenli okuma katkıya soruldu'));
    ok(!w.posts.some(x=>/^\/(urun|besin)/.test(x)),m('doğrulanmamış içerik gönderildi: '+w.posts));
  });
  // Engel yeni üründe kalmaz: doğrulanmış okuma katkıya sorulur
  await durum('2 yeni okuma',{urun:[HATA],off:[HATA],kopru:{tara:[foto(1),foto(2)],metinOku:[oku(IC,.65),oku(IC,.95)]}},async(p,m)=>{
    await ara(p);await dugme(p,'İçerik listesini fotoğrafla').click();await p.waitForSelector('#sonuc .okunot');await gir(p,IC+' Tuz.','insertText');
    await p.waitForFunction(()=>histLoad().some(x=>/Tuz/.test(x.text)));await ara(p);await dugme(p,'İçerik listesini fotoğrafla').click();await sonuc(p);
    ok(await oku1(p,()=>document.getElementById('sonuc').textContent.includes(t('barkod.katki_soru'))),m('doğrulanmış yeni okumada katkı sorulmadı'));
  });

  // 3. Aranamadı kartından sonra metin yapıştırıldı: eski kartın durum yazısı kalkar, yenilemede eski ürünün kartı geri gelmez
  await durum('3',{urun:[HATA],off:[HATA]},async(p,m,w,hazir)=>{
    await ara(p);await gir(p,METIN,'insertText');await sonuc(p);
    ok(!/aranamadı/.test(await oku1(p,()=>document.getElementById('st').textContent)),m('yeni sonucun üstünde eski ürünün "aranamadı" yazısı duruyor'));
    await p.reload();await hazir();
    ok(!/aranamadı/.test(await oku1(p,()=>document.getElementById('sonuc').textContent+document.getElementById('st').textContent)),m('yenilemede eski ürünün kartı geri geldi'));
  });

  // 4. Kart ekrandayken tür değişti: yenilemede kart seçilen türle gelir (eski türe dönmez)
  await durum('4',{urun:[HATA],off:[HATA]},async(p,m,w,hazir)=>{
    await ara(p);await p.click('#m-koz');await p.reload();await hazir();await p.waitForSelector('#sonuc .bkaynak button');
    ok(await oku1(p,()=>MODE)==='koz',m('yenilemede seçilen tür kayboldu'));
  });

  // 5. Yedek paylaşımı sürerken ekran yeniden çizildi (süzgeç, çık-gir): düğme kapalı kalır, sonuç yeni ekranda duyurulur
  for(const [ad,yap] of [['süzgeç',p=>p.locator('.kseg button').nth(1).click()],['çık-gir',async p=>{await p.click('#kayit .kback');await p.evaluate(()=>kayitAc())}]])
    await durum('5 '+ad,{kopru:{},init:()=>{navigator.canShare=()=>true;window.__p=[];navigator.share=()=>new Promise(r=>window.__p.push(r))}},async(p,m)=>{
      await p.evaluate(()=>{kayitStore([{id:'k1',t:1,u:1,mode:'gida',name:'A',text:'İçindekiler: su'}]);kayitAc()});
      const b=p.locator('.kyedek button').first();await b.click();await yap(p);
      ok(await b.isDisabled(),m('paylaşım sürerken yeniden çizilen ekranda düğme açık'));
      await p.evaluate(()=>__p[0]());
      const s=await oku1(p,()=>document.querySelector('.kyedek [role=status]').textContent+'|'+document.querySelector('.kyedek button').disabled+'|'+__p.length);
      ok(s==='Yedek dosyası paylaşıldı.|false|1',m('paylaşımın sonucu ekranda yok: '+s));
    });

  // 6. "Okuma net değil" notu metin elle düzeltilene kadar durur (okuma.md §4): sonuca dönüşte ve tür değişince de
  for(const a of ['dönüş','tür'])await durum('6 '+a,{urun:[HATA],off:[HATA],kopru:{tara:[foto(1)],metinOku:[oku(IC,.65)]}},async(p,m,w,hazir)=>{
    await p.evaluate(()=>fotoIste('foto'));await p.waitForSelector('#sonuc .okunot');await adim[a](p,hazir);
    ok(await oku1(p,()=>document.querySelectorAll('#sonuc .okunot').length)===1,m('orta güvenli okumanın notu kayboldu'));
    await gir(p,IC+' Tuz.','insertText');await p.waitForFunction(()=>histLoad().some(x=>/Tuz/.test(x.text)));
    ok(await oku1(p,()=>document.querySelectorAll('#sonuc .okunot').length)===0,m('metin düzeltilince not kalkmadı'));
  });

  // 7. "Yeniden dene" klavyeyle basıldı: kart yeniden çizilince odak sayfanın başına düşmez, durum satırındadır
  await durum('7',{urun:[HATA],off:[HATA]},async(p,m,w)=>{
    await ara(p);await dugme(p,'Yeniden dene').focus();await p.keyboard.press('Enter');
    // Arama sürerken düğme kapalıdır ve değer sabit durur: önce aramanın bittiği beklenir
    ok(await olunca(()=>w.urun===2),m('yeniden aranmadı'));await p.waitForFunction(()=>!!document.querySelector('#sonuc .bkaynak button')&&!document.querySelector('#sonuc button:disabled'));
    ok(await oku1(p,()=>document.activeElement.id+'|'+!!document.querySelector('#sonuc button:disabled'))==='st|false',m('odak kayboldu'));
  });

  // 8. Askıda sayılan tarayıcının geç fotoğrafı, arada yapıştırılan metni ve sonucunu ezmez
  await durum('8',{kopru:{tara:[{...foto(1),asili:true}],sec:[{ver:{iptal:true}}],metinOku:[oku(IC,.95)]}},async(p,m)=>{
    await p.evaluate(()=>fotoIste('foto'));await p.waitForFunction(()=>!!window.__birak);
    await p.evaluate(()=>{YEREL.acik.t-=YEREL_AYAR.askida+1;fotoIste('dosya')});await p.waitForFunction(()=>!YEREL.acik);
    await gir(p,METIN);await sonuc(p);await p.evaluate(()=>__birak());
    const s=await oku1(p,()=>document.getElementById('metin').value);ok(s===METIN,m('geç gelen fotoğraf yapıştırılan metni sildi: '+s));
  });

  // 9. Eşleşme listesi ilk istekte inmedi: yeniden denenir, "Birlikte Dikkat" uyarısı sessizce düşmez
  await durum('9',{eksik:['eslesmeler.json',2]},async(p,m,w)=>{
    await gir(p,'İçindekiler: Su, koruyucu (E211), antioksidan (E300).');await sonuc(p);
    await p.waitForFunction(()=>/Birlikte Dikkat/i.test(document.getElementById('sonuc').textContent),null,{timeout:10000}).catch(()=>{});
    ok(await p.evaluate(()=>/Birlikte Dikkat/i.test(document.getElementById('sonuc').textContent)),m('E211 + E300 uyarısı yok (istek '+w.eksik+')'));
  });

  // ---------- İkinci tur (22.12.2026): bağımsız kod incelemesinin iddiaları ----------
  const fotoCek=async p=>{await p.evaluate(()=>fotoIste('foto'));await sonuc(p)};
  const kayitlar=p=>p.evaluate(([a,b])=>kayitStore([{id:'a',t:1,u:1,mode:'gida',name:'Ürün A',text:a},{id:'b',t:2,u:2,mode:'gida',name:'Ürün B',text:b}]),[IC,METIN]);
  const kayitAcUI=async(p,ad,metin)=>{await p.evaluate(()=>kayitAc());await p.locator('.kkayit',{hasText:ad}).click();await p.getByRole('button',{name:'Sonucu aç',exact:true}).click();
    await p.waitForFunction(x=>document.getElementById('metin').value===x&&!!document.querySelector('#sonuc .resbar'),metin)};
  const eslestir=async p=>{await p.click('#sonuc .beslestir button');await p.locator('form.belle input').fill(KOD);await p.locator('form.belle button').click();
    await p.waitForFunction(k=>!!BARKOD&&BARKOD.kod===k&&BARKOD.icerik===document.getElementById('metin').value.trim()&&!/aranıyor/.test(document.getElementById('st').textContent),KOD)};
  const katkiSoru=p=>oku1(p,()=>document.getElementById('sonuc').textContent.includes(t('barkod.katki_soru')));
  const duzelt=async p=>{await gir(p,(await p.inputValue('#metin')).replace('şeker','şekerr'),'insertText');await p.waitForFunction(()=>histLoad().some(x=>/şekerr/.test(x.text)))};
  const katkisiz=async(p,m,w,izin)=>{
    if(izin)await yerlesince(()=>w.posts.length,2500,1000);
    ok(!await katkiSoru(p),m('doğrulanmamış okuma katkıya soruldu'));ok(!w.posts.some(x=>/^\/(urun|besin)/.test(x)),m('doğrulanmamış okuma gönderildi: '+w.posts))};

  const katkilar=w=>w.posts.filter(x=>/^\/(urun|besin)/.test(x));

  // 10. Orta güvenli okuma, elle düzeltme, sonuca dönüş, düzeltilmemiş kaydı açma, barkodla eşleştirme: ilk okumanın işareti de dönüşte durur (okuma.md §6)
  for(const [ad,yol] of [
    ['düzelt, dönüş',async(p,hazir)=>{await duzelt(p);await adim['dönüş'](p,hazir)}],
    ['düzelt, iki dönüş',async(p,hazir)=>{await duzelt(p);await adim['dönüş'](p,hazir);await adim['dönüş'](p,hazir)}],
    ['başka ürün, dönüş',async(p,hazir)=>{await p.evaluate(k=>barkodIsle(k),KOD);await p.waitForFunction(x=>document.getElementById('metin').value===x,URUN.govde.metin);await sonuc(p);await adim['dönüş'](p,hazir)}]])
    for(const [izin,guven] of [['',.65],['evet',.65],['evet',.95]])await durum('10 '+ad+(izin?', her zaman kaydet':'')+' '+guven,{urun:ad[0]==='b'?[URUN]:[HATA],off:[HATA],
      kopru:{tara:[foto(1)],metinOku:[oku(IC,guven)]}},async(p,m,w,hazir)=>{
      if(izin)await p.evaluate(()=>localStorage.setItem('barkod_katki','evet'));
      await kayitlar(p);
      if(ad[0]==='b')await fotoCek(p);else{await ara(p);await dugme(p,'İçerik listesini fotoğrafla').click();await sonuc(p)}
      await yol(p,hazir);w.posts.length=0;await kayitAcUI(p,'Ürün A',IC);await eslestir(p);
      if(guven<.9)return katkisiz(p,m,w,izin);
      ok(await olunca(()=>w.posts.includes('/urun')),m('kontrol: doğrulanmış okuma katkıya gitmedi '+w.posts));
    });

  // 11. Modelin kendini sınaması geç dönüyor, arada ekran değişti: sınama dönmeden katkı açılmaz. Bozuk dönerse hiç açılmaz ve "okuma net değil"
  // notu düşer; sağlam dönerse soru o anda çıkar ("her zaman kaydet"te gider)
  for(const saglam of [false,true])for(const izin of ['','evet'])for(const [ad,yol] of [
    ['düzeltme',duzelt],
    ['dönüş',(p,hazir)=>adim['dönüş'](p,hazir)],
    ['tablo Google\'la',async p=>{await p.evaluate(()=>besinFotoIste(document.getElementById('metin').value,'dosya',false));await p.waitForFunction(x=>document.getElementById('metin').value.length>x.length+20,IC)}]])
    await durum('11 '+ad+' saglam:'+saglam+(izin?', her zaman kaydet':''),{urun:[HATA],off:[HATA],kopru:{isit:[{asili:true,ver:{saglam}}],tara:[foto(1)],sec:[foto(2)],metinOku:[oku(IC,.95),oku('x',.2)]}},async(p,m,w,hazir)=>{
      if(izin)await p.evaluate(()=>localStorage.setItem('barkod_katki','evet'));
      await ara(p);await dugme(p,'İçerik listesini fotoğrafla').click();await sonuc(p);await yol(p,hazir);await sonuc(p);await p.waitForFunction(()=>!!window.__birak);
      ok(!await katkiSoru(p)&&!katkilar(w).length,m('sınama dönmeden katkı açıldı '+w.posts));
      ok(await p.locator('#sonuc .okunot').count()===0,m('ön koşul: not sınamadan önce var'));
      await p.evaluate(()=>__birak());
      if(!saglam){await p.waitForSelector('#sonuc .okunot');ok(await p.locator('#sonuc .okunot').count()===1,m('birden çok not'));return katkisiz(p,m,w,izin)}
      if(!izin){await p.waitForFunction(()=>document.getElementById('sonuc').textContent.includes(t('barkod.katki_soru')));await dugme(p,'Kaydet').first().click()}
      ok(await olunca(()=>w.posts.includes('/urun')),m('sınama sağlam döndü, katkı gitmedi '+w.posts));
      ok(await p.locator('#sonuc .okunot').count()===0,m('sağlam modelin metnine not düştü'));
    });
  for(const izin of ['','evet'])await durum('11 kayıt'+(izin?', her zaman kaydet':''),{urun:[HATA],off:[HATA],kopru:{isit:[{asili:true,ver:{saglam:false}}],tara:[foto(1)],metinOku:[oku(IC,.95)]}},async(p,m,w)=>{
    if(izin)await p.evaluate(()=>localStorage.setItem('barkod_katki','evet'));
    await kayitlar(p);await fotoCek(p);await kayitAcUI(p,'Ürün B',METIN);
    await p.evaluate(()=>new Promise(r=>{__birak();setTimeout(r,0)}));   // köprü yanıtı mikro görevlerle işlenir: zamanlayıcıdan önce biter
    ok(await oku1(p,()=>document.querySelectorAll('#sonuc .okunot').length)===0,m('cihazın okumadığı ürüne not düşüldü'));
    await kayitAcUI(p,'Ürün A',IC);await eslestir(p);await katkisiz(p,m,w,izin);
  });

  // 12. Barkod araması sürerken çerçeve değişti ya da kırpma önerisi uygulandı: geç yanıt yeni okumayı ezmez
  for(const [ad,yap] of [['çerçeve',p=>p.click('#cropreset')],
    ['kırpma önerisi',p=>p.evaluate(x=>{const O=KIRP_ONERI={B:{x:0,y:0,w:1,h:.5},metin:x,tam:document.getElementById('metin').value,n:KIRP_SAY};kirpUygula(O)},METIN)]]){const K=kapi();
    await durum('12 '+ad,{urun:[{...URUN,kapi:K.soz}],off:[{...HATA,kapi:K.soz}],kopru:{tara:[foto(1)],metinOku:[oku(IC,.95),oku(METIN,.95)]}},async(p,m)=>{
      await fotoCek(p);await p.evaluate(k=>barkodIsle(k),KOD);await p.waitForFunction(()=>/aranıyor/.test(document.getElementById('st').textContent));
      await yap(p);await p.waitForFunction(x=>document.getElementById('metin').value===x&&!!document.querySelector('#sonuc .resbar'),METIN);
      const y=p.waitForResponse(r=>/\/urun\//.test(r.url()));K.ac();await y;
      const s=await oku1(p,()=>document.getElementById('metin').value+'|'+/aranıyor/.test(document.getElementById('st').textContent));
      ok(s===METIN+'|false',m('geç yanıt ekranı ezdi: '+s));
    })}

  // 13. Arama beklenmedik biçimde düştü: "aranıyor" ve kapalı düğme kalmaz, kart yeniden denemeyi sunar
  for(const [ad,boz] of [['arama',()=>{barkodAra=()=>Promise.reject(new Error('/503/ deneme'))}],
    ['gösterim',()=>{barkodAra=()=>Promise.resolve({kod:'x',kaynak:'urun',tur:'gida',metin:{tr:'İçindekiler: su'}});barkodGoster=()=>{throw new Error('/503/ deneme')}}]])
    await durum('13 '+ad,{urun:[HATA],off:[HATA]},async(p,m)=>{
      await ara(p);await p.evaluate(boz);await dugme(p,'Yeniden dene').click();
      const s=await oku1(p,()=>document.getElementById('st').textContent+'|'+[...document.querySelectorAll('#sonuc .bkaynak button')].filter(b=>b.textContent==='Yeniden dene'&&!b.disabled).length);
      ok(/aranamadı/.test(s)&&s.endsWith('|1'),m('arama takılı kaldı: '+s));
    });
  await durum('13 eşleştirme',{kopru:{tara:[foto(1)],metinOku:[oku(IC,.95)]}},async(p,m)=>{
    await fotoCek(p);await p.evaluate(()=>{barkodAra=()=>Promise.reject(new Error('/503/ deneme'))});
    await p.click('#sonuc .beslestir button');await p.locator('form.belle input').fill(KOD);await p.locator('form.belle button').click();
    ok(!/aranıyor/.test(await oku1(p,()=>document.getElementById('st').textContent)),m('"aranıyor" kaldı'));ok(await katkiSoru(p),m('eşleşme tamamlanmadı'));
  });

  // 14. Kart ekrandayken tanınmayan metin yazıldı ya da yapıştırıldı: eski kartın yazısı kalkar, yenilemede kart geri gelmez
  for(const tur of ['insertText','insertFromPaste'])await durum('14 '+tur,{urun:[HATA],off:[HATA]},async(p,m,w,hazir)=>{
    await ara(p);await gir(p,'asdf',tur);await p.waitForFunction(()=>!!document.getElementById('sonuc').firstElementChild&&!document.querySelector('#sonuc .bkaynak'));
    ok(!await p.evaluate(()=>!!document.querySelector('#sonuc .resbar')),m('ön koşul: metin tanındı'));
    ok(!/aranamadı/.test(await oku1(p,()=>document.getElementById('st').textContent)),m('"aranamadı" yazısı kaldı'));
    await p.reload();await hazir();ok(!/aranamadı/.test(await oku1(p,()=>document.getElementById('sonuc').textContent)),m('yenilemede eski kart geri geldi'));
  });

  // 15. Tür değişti, sonra "Yeniden dene": arama sürerken de odak durum satırında, "aranıyor" görünür
  {const K=kapi();await durum('15',{urun:[HATA,{...HATA,kapi:K.soz}],off:[HATA]},async(p,m)=>{
    await ara(p);await p.click('#m-koz');await p.waitForFunction(()=>!!KIDX&&document.getElementById('st').classList.contains('bilgi'));
    await dugme(p,'Yeniden dene').focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>/aranıyor/.test(document.getElementById('st').textContent));
    const s=await oku1(p,()=>document.activeElement.id+'|'+(document.getElementById('st').offsetHeight>0));K.ac();ok(s==='st|true',m('odak kayboldu: '+s));
  })}

  // 16. Barkodsuz orta güvenli okumaya tablo eklendi, sonuca dönüldü: "okuma net değil" notu durur
  await durum('16',{kopru:{tara:[foto(1)],sec:[foto(2)],metinOku:[oku(IC,.65),oku(TABLO,.95)]}},async(p,m,w,hazir)=>{
    await p.evaluate(()=>fotoIste('foto'));await p.waitForSelector('#sonuc .okunot');await adim.tablo(p);await p.waitForSelector('#sonuc .okunot');await adim['dönüş'](p,hazir);
    ok(await oku1(p,()=>document.querySelectorAll('#sonuc .okunot').length+'')==='1',m('not dönüşte kayboldu'));
  });

  // 17. Eşleşme listesi hiç inmedi: bağlantı geri gelince yeniden istenir
  await durum('17',{eksik:['eslesmeler.json',4]},async(p,m,w)=>{
    await gir(p,'İçindekiler: Su, koruyucu (E211), antioksidan (E300).');await sonuc(p);await p.waitForFunction(()=>COMBO_YOK===true,null,{timeout:20000});   // 'online' dinleyicisi ancak bundan sonra iş yapar
    
    const not=()=>document.getElementById('sonuc').textContent.includes(t('eslesme.yuklenemedi'));   // inmeyince not ve "Yeniden dene" görünür (28.12.2026)
    ok(w.eksik===4&&await p.waitForFunction(not,null,{timeout:6000}).then(()=>true,()=>false),m('ön koşul: "indirilemedi" notu yok ('+w.eksik+')'));
    await p.evaluate(()=>window.dispatchEvent(new Event('online')));
    ok(await p.waitForFunction(()=>{const s=document.getElementById('sonuc').textContent;return /Birlikte Dikkat/i.test(s)&&!s.includes(t('eslesme.yuklenemedi'))},null,{timeout:6000}).then(()=>true,()=>false),m('bağlantı gelince uyarı gelmedi (istek '+w.eksik+')'));
  });

  // 18. Doğrulanmamış okuma, ardından elle yazılan kısa metin ("Su"), barkodla bulunan başka ürünün tablo katkısını kapatmaz
  for(const izin of ['','evet'])await durum('18'+(izin?', her zaman kaydet':''),{urun:[HATA,{govde:{...URUN.govde,metin:URUN.govde.metin+' Su. '+TABLO}}],off:[HATA],kopru:{tara:[foto(1)],metinOku:[oku(IC,.65)]}},async(p,m,w)=>{
    if(izin)await p.evaluate(()=>localStorage.setItem('barkod_katki','evet'));
    const BSORU='besin tablosunu başka kullanıcılar için kaydedelim mi?';
    await ara(p);await dugme(p,'İçerik listesini fotoğrafla').click();await p.waitForSelector('#sonuc .okunot');
    await gir(p,'Su','insertText');await p.waitForFunction(()=>histLoad().some(x=>x.text.trim()==='Su'));await katkisiz(p,m,w,izin);
    await p.evaluate(k=>barkodIsle(k),KOD);await p.waitForFunction(()=>/450 kcal/.test(document.getElementById('metin').value));await sonuc(p);
    if(!izin){ok(await p.waitForFunction(x=>document.getElementById('sonuc').textContent.includes(x),BSORU,{timeout:6000}).then(()=>true,()=>false),m('bulunan ürünün tablosu sorulmadı'));await dugme(p,'Kaydet').first().click()}
    ok(await olunca(()=>w.posts.includes('/besin')),m('bulunan ürünün tablosu gitmedi '+w.posts));
  });

  // 19. Paylaşım sözü hiç sonuçlanmadı: süre geçince yeniden çizilen ekranda düğme açılır; "zaten sürüyor" hatası sessiz kalmaz; eski sözün geç sonucu yeni paylaşımı bozmaz
  await durum('19',{kopru:{},init:()=>{navigator.canShare=()=>true;window.__p=[];navigator.share=()=>new Promise((r,x)=>window.__p.push([r,x]))}},async(p,m)=>{
    const ciz=()=>p.evaluate(()=>kayitAc()),b=p.locator('.kyedek button').first();
    await kayitlar(p);await ciz();await b.click();await ciz();ok(await b.isDisabled(),m('süren paylaşımda düğme açık'));
    await p.evaluate(()=>{const d=Date.now;Date.now=()=>d()+61000});await ciz();ok(await b.isEnabled(),m('düğme oturum boyunca kapalı kaldı'));
    if(!await b.isEnabled())return;
    await b.click();await p.evaluate(()=>__p[0][0]());ok(await oku1(p,()=>document.querySelector('.kyedek button').disabled),m('eski sözün sonucu süren paylaşımın düğmesini açtı'));
    await p.evaluate(()=>__p[1][1](new DOMException('x','InvalidStateError')));
    const s=await oku1(p,()=>document.querySelector('.kyedek [role=status]').textContent+'|'+document.querySelector('.kyedek button').disabled);
    ok(/paylaşılamadı/i.test(s)&&s.endsWith('|false'),m('ikinci paylaşımın hatası sessiz: '+s));
  });

  // 20. Besin düzeltme formu açıkken geç inen liste sonucu yeniden çizdi: kaydedilen değer karttadır
  {const K=kapi();await durum('20',{tut:['eslesmeler.json',K.soz]},async(p,m)=>{
    await gir(p,IC+'\n\n'+TABLO);await p.waitForSelector('#sonuc .res.besin');await p.evaluate(()=>{window.__k=document.querySelector('#sonuc .res.besin')});
    await p.locator('#sonuc .res.besin button.ikb').first().click();await p.locator('.bform input[data-alan=kcal]').fill('321');
    K.ac();await p.waitForFunction(()=>!__k.isConnected&&!!document.querySelector('#sonuc .res.besin'));
    await p.locator('.bform').getByRole('button',{name:'Kaydet',exact:true}).click();
    ok(/321/.test(await oku1(p,()=>document.querySelector('#sonuc .res.besin').textContent)),m('kaydedilen değer kartta yok'));
  })}

};
