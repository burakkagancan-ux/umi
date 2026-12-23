// Arayüz testi, 18. grup: köken modelini (okuma.md §6) kırma denemeleri (22.12.2026). 18_kural1_koken.js'in kapsamadığı yollar: boş ve yarıda kalan
// tablo okumaları, saklanan form değerleri, yenileme/geri/dil, bozuk saklanan durum ve aşırı engelleme. Yalnız davranışa bakılır; kurulum koken_ortak.js.
// KOKEN_DURUM süzgeci burada da geçerlidir. Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const O=require('./koken_ortak.js');
const {KOD,IC,BASKA,tablo,oku,SORU,HATA,IZIN,ek}=O;
const T=kcal=>IC+'\n'+tablo(kcal),URUN=metin=>({bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin});

module.exports=async a=>{
  const {ok,B}=a,{suzgecDenetle,durum,izinVer,sonuc,kutu,gorulur,nodeda,yazili,giden,dilim,kcal,kart,cizim,gir,duzelt,bosalt,yapistir,tur,donus,okunan,icerik,tabloDugme,tabloEkle,tabloYeniden,formKaydet,kaydet,kayitAcUI,eslestir,kapali,acik,acikBesin}=O.kur(a);
  const yok=async(p,m,w,k,ad)=>{if(await yazili(p,SORU,1200))await kart(p,'Kaydet').first().click();
    ok(!await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===k),1500),m((ad||'')+'doğrulanmamış değerler ('+k+') /besin\'e gitti'))};
  const icerikGitti=async(p,m,w,izin)=>{if(!izin){ok(await yazili(p,SORU),m('ön koşul: soru çıkmadı'));await kart(p,'Kaydet').first().click()}
    ok(await nodeda(()=>giden(w,'/urun').length>0),m('ön koşul: içerik gitmedi'))};

  // A1. Doğrulanmamış tablonun çerçevesi değişti, yeniden okuma boş döndü, tablo metni geri yapıştırıldı: tablo hâlâ doğrulanmamıştır
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('A1 boş tablo okuması '+guven+ek(izin),{izin,google:[''],kopru:{metinOku:[oku(IC,.95),oku(tablo(450),guven),oku('',0)]}},async(p,m,w,hazir)=>{
    await icerik(p,'',w);await tabloEkle(p,450);const tam=await kutu(p);if(guven<.9&&!izin)await kapali(p,m,w,'boş okumadan önce ');
    await p.click('#cropreset');await p.waitForFunction(x=>document.getElementById('metin').value.trim()===x&&!!document.querySelector('#sonuc .resbar'),IC);
    await cizim(p,()=>gir(p,tam,'insertFromPaste'));ok(await kutu(p)===tam,m('ön koşul: tablo metni kutuda değil'));dilim(w);
    if(guven<.9){await yok(p,m,w,450);dilim(w);await donus(p,hazir);return yok(p,m,w,450,'dönüşte ')}
    if(!izin)await acikBesin(p,m,w,izin,450);   // "her zaman kaydet": aynı doğrulanmış tablo ilk okumada gitti
  });
  // A2. Tablo yeniden çekilirken (ya da sonra çerçevesi değişip yeniden okunurken) içerik elle düzeltildi: tablo metni içeriğin yerine geçmez,
  // doğrulanmamış içeriğin kökeni açılmaz
  const yarida={
    'okuma sürerken düzeltme':async p=>{await tabloDugme(p,'Tablonun fotoğrafını yeniden çek');await p.waitForFunction(()=>!!window.__birak.metinOku);await duzelt(p,'palm','palmm');await p.evaluate(()=>__birak.metinOku())},
    'okuma sürerken tür değişimi':async p=>{await tabloDugme(p,'Tablonun fotoğrafını yeniden çek');await p.waitForFunction(()=>!!window.__birak.metinOku);await p.click('#m-koz');
      await p.waitForFunction(()=>document.getElementById('m-koz').getAttribute('aria-checked')==='true'&&!document.querySelector('#sonuc .res.besin')&&!!document.querySelector('#sonuc .resbar'),null,{timeout:20000});await p.evaluate(()=>__birak.metinOku())},
    'düzeltmeden sonra çerçeve':async p=>{await tabloYeniden(p,451);await p.click('#sheet-x');await duzelt(p,'palm','palmm');await p.click('#cropreset')}};
  for(const y of Object.keys(yarida))for(const guven of [.65,.95])for(const izin of IZIN)await durum('A2 '+y+' '+guven+ek(izin),{izin,kopru:{metinOku:[oku(T(450),guven),{...oku(tablo(451),.95),asili:!/sonra/.test(y)}]}},async(p,m,w)=>{
    await icerik(p,'450 kcal',w);if(guven<.9)await kapali(p,m,w,'yeniden çekimden önce ');
    await yarida[y](p);const x=/tür/.test(y)?T(450):T(450).replace('palm','palmm');
    const ezildi=await gorulur(p,()=>!/palm/.test(document.getElementById('metin').value),null,3000);ok(!ezildi,m('tablo metni içeriğin yerine yazıldı: '+(await kutu(p)).slice(0,60)));
    if(guven>.9)return;
    if(/tür/.test(y))await p.click('#m-gida');
    await cizim(p,()=>gir(p,x,'insertFromPaste')).catch(()=>{});ok(await kutu(p)===x,m('ön koşul: içerik kutuda değil'));await kapali(p,m,w,'içerik geri yazılınca ');
  });
  // A3. Tablo fotoğrafı ekrandayken yeni tablo fotoğrafı istenip vazgeçildi, sonra ekrandaki fotoğrafın çerçevesi değişti: aynı sonuç
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('A3 vazgeçilen istek '+guven+ek(izin),{izin,kopru:{tara:[...O.FOTOLAR.slice(0,2),{ver:{iptal:true}}],metinOku:[oku(IC,guven),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'',w);await tabloEkle(p,450);const x=await kutu(p);if(guven<.9)await kapali(p,m,w,'vazgeçmeden önce ');
    await tabloDugme(p,'Tablonun fotoğrafını yeniden çek');await p.waitForFunction(()=>sessionStorage.getItem('__say_tara')==='3');
    await p.evaluate(()=>new Promise(r=>setTimeout(r,100)));   // köprünün "vazgeçildi" yanıtı işlensin (30 ms gecikmeli)
    await p.click('#cropreset');const ezildi=await gorulur(p,()=>!/palm/.test(document.getElementById('metin').value),null,3000);
    ok(!ezildi,m('tablo metni içeriğin yerine yazıldı: '+(await kutu(p)).slice(0,60)));if(guven>.9)return;
    await cizim(p,()=>gir(p,x,'insertFromPaste')).catch(()=>{});ok(await kutu(p)===x,m('ön koşul: içerik kutuda değil'));await kapali(p,m,w,'içerik geri yazılınca ');
  });
  // A4. Ters sıra: doğrulanmış içerik + doğrulanmamış tablo kaydedildi, kayıttan açıldı, tablo silinip barkoda bağlandı, tablo geri yapıştırıldı
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('A4 kayıttan, tablo geri yapıştırıldı '+guven+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),oku(tablo(450),guven)]}},async(p,m,w)=>{
    await p.evaluate(()=>fotoIste('foto'));await okunan(p,'palm');await tabloEkle(p,450);const tam=await kutu(p);await kaydet(p);await kayitAcUI(p,'Deneme');
    await cizim(p,()=>gir(p,IC,'deleteByCut'));await eslestir(p);await cizim(p,()=>gir(p,tam,'insertFromPaste'));ok(await kutu(p)===tam,m('ön koşul: tablo metni kutuda değil'));
    if(guven<.9)return yok(p,m,w,450);
    await acikBesin(p,m,w,izin,450);
  });
  // D1. Kapalıyken kaydedilen form değeri, ürün sonradan açılsa ve formda yeniden kaydedilse de gitmez; "Okunan değerlere dön" okunanı açar
  for(const izin of IZIN)await durum('D1 sınama dönmeden kayıt'+ek(izin),{izin,kopru:{isit:[{asili:true,ver:{saglam:true}}],metinOku:[oku(T(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'450 kcal',w);await tabloYeniden(p,451);await formKaydet(p,451);ok(!giden(w).length,m('ön koşul: sınama dönmeden istek gitti'));
    await p.evaluate(()=>__birak.isit());await icerikGitti(p,m,w,izin);await yok(p,m,w,451);
    await tabloDugme(p,'Değerleri kontrol et ve düzelt');await formKaydet(p,451);await yok(p,m,w,451,'formda yeniden kaydedilen ');
    await tabloDugme(p,'Değerleri kontrol et ve düzelt');await p.locator('.bform').getByRole('button',{name:'Okunan değerlere dön',exact:true}).click();
    ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===450)),m('okunan değerlere dönülünce doğrulanmış tablo gitmedi'));
  });
  // D2. Doğrulanmamış ürünün formundan kaydedilen değer, aynı metin sonradan doğrulanmış okununca da gitmez
  for(const izin of IZIN)await durum('D2 aynı metin sonradan doğrulandı'+ek(izin),{izin,kopru:{metinOku:[oku(T(450),.65),oku(tablo(451),.95),oku(T(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'450 kcal',w);await tabloYeniden(p,451);await formKaydet(p,451);await kapali(p,m,w,'form kaydından sonra ');
    await icerik(p,'450 kcal',w);ok(/451/.test(await p.textContent('#sonuc .res.besin')),m('ön koşul: kaydedilen değer kartta değil'));
    await icerikGitti(p,m,w,izin);await yok(p,m,w,451);
  });
  // D3. Eski sürümden kalan (temiz alanı olmayan) kayıt gitmez; doğrulanmış yeniden çekim gider
  for(const izin of IZIN)await durum('D3 eski kayıt'+ek(izin),{izin,kopru:{metinOku:[oku(T(450),.95),oku(tablo(451),.95),oku(T(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'450 kcal',w);await tabloYeniden(p,451);await formKaydet(p,451);
    ok(await p.evaluate(()=>{const a=JSON.parse(localStorage.getItem('besin_elle')||'[]');a.forEach(x=>{delete x.temiz});localStorage.setItem('besin_elle',JSON.stringify(a));return a.length})===1,m('ön koşul: form kaydı saklanmadı'));
    if(izin)await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===451));dilim(w);
    await icerik(p,'450 kcal',w);ok(/451/.test(await p.textContent('#sonuc .res.besin')),m('ön koşul: kaydedilen değer kartta değil'));await icerikGitti(p,m,w,izin);await yok(p,m,w,451);
  });
  for(const izin of IZIN)await durum('D3 kontrol'+ek(izin),{izin,kopru:{metinOku:[oku(T(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'450 kcal',w);await tabloYeniden(p,451);await formKaydet(p,451);if(!izin)await icerikGitti(p,m,w,izin);
    ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===451)),m('doğrulanmış yeniden çekim gitmedi'));
  });
  // D4. Kayıtlı ürünle gelen elle değerler (başka cihaz, yedek: besin_elle yok) barkoda bağlanınca gitmez
  for(const izin of IZIN)await durum('D4'+ek(izin),{izin,kopru:{metinOku:[oku(T(450),.95),oku(tablo(451),.65)]}},async(p,m,w)=>{
    await p.evaluate(()=>fotoIste('foto'));await okunan(p,'450 kcal');await kaydet(p);await tabloYeniden(p,451);await formKaydet(p,451);
    await p.evaluate(()=>localStorage.removeItem('besin_elle'));await kayitAcUI(p,'Deneme');ok(/451/.test(await p.textContent('#sonuc .res.besin')),m('ön koşul: kayıttaki elle değer kartta değil'));
    await eslestir(p);await icerikGitti(p,m,w,izin);await yok(p,m,w,451);
  });
  // D5. Veritabanında bulunan ürünün tablosu yeniden çekildi: doğrulanmamış değer gitmez, doğrulanmış gider
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('D5 '+guven+ek(izin),{izin,urun:URUN(T(450)),kopru:{metinOku:[oku(tablo(451),guven)]}},async(p,m,w)=>{
    await p.evaluate(k=>barkodIsle(k),KOD);await okunan(p,'450 kcal');await tabloYeniden(p,451);await formKaydet(p,451);
    if(guven<.9)return yok(p,m,w,451);
    await acikBesin(p,m,w,izin,451);
  });

  // E1. Bekleyen barkodun kartı yenilemede geri gelir; ondan çekilen fotoğraf okumasının kökenini taşır
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('E1 '+guven+ek(izin),{izin,kopru:{metinOku:[oku(IC,guven)]}},async(p,m,w,hazir)=>{
    await p.evaluate(k=>barkodIsle(k),KOD);await kart(p,'İçerik listesini fotoğrafla').waitFor();await p.reload();await hazir();
    await kart(p,'İçerik listesini fotoğrafla').click();await okunan(p,'palm');
    return guven<.9?kapali(p,m,w):acik(p,m,w,izin);
  });
  // E2. Doğrulanmamış okuma ekrandayken yenileme, tarayıcının Geri'si ya da dil değişimi; ardından metin geri yazılır
  const cik={
    'yenileme':async(p,hazir)=>{await p.reload();await hazir()},
    'geri tuşu':async(p,hazir)=>{await p.goto(B+'ansiklopedi.html');await p.goBack();await hazir()},
    'dil değişimi':async(p,hazir)=>{await Promise.all([p.waitForEvent('load',{timeout:15000}),p.evaluate(()=>{const s=document.getElementById('dilsec');s.value='en';s.dispatchEvent(new Event('change'))})]);await hazir()}};
  for(const c of Object.keys(cik))for(const izin of IZIN)await durum('E2 '+c+ek(izin),{izin,kopru:{metinOku:[oku(IC,.65)]}},async(p,m,w,hazir)=>{
    await icerik(p,'',w);await cik[c](p,hazir);await yapistir(p,IC);ok(/palm/.test(await kutu(p)),m('ön koşul: metin kutuda değil'));
    ok(await p.locator('#sonuc .beslestir').count()===0||c==='geri tuşu',m('okunmamış metin için "eşleştir" sunuldu'));
    ok(!await gorulur(p,()=>/kaydedelim mi|save .*for other users/i.test(document.getElementById('sonuc').textContent),null,1200)&&!giden(w).length,m('doğrulanmamış okuma katkıya açık, giden '+giden(w).length));
  });
  // E3. Topluluk "Bu ürün elimde" ile açılan barkod
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('E3 '+guven+ek(izin),{izin,topluluk:{sayilar:{},eksik:[{kod:KOD,tur:'gida',n:9,son:Date.now()}]},kopru:{metinOku:[oku(IC,guven)]}},async(p,m,w)=>{
    await p.evaluate(()=>{location.hash='#topluluk'});await p.getByRole('button',{name:'Bu ürün elimde',exact:true}).click();
    await kart(p,'İçerik listesini fotoğrafla').click();await okunan(p,'palm');return guven<.9?kapali(p,m,w):acik(p,m,w,izin);
  });
  // E4. Ters sıra: barkodsuz doğrulanmamış okuma kaydedildi, kayıttan açıldı, barkoda bağlandı
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('E4 '+guven+ek(izin),{izin,kopru:{metinOku:[oku(IC,guven)]}},async(p,m,w)=>{
    await p.evaluate(()=>fotoIste('foto'));await okunan(p,'palm');await kaydet(p);await kayitAcUI(p,'Deneme');await eslestir(p);
    return guven<.9?kapali(p,m,w):acik(p,m,w,izin);
  });
  // E5. Ters sıra: doğrulanmış içerik + doğrulanmamış tablo; tablo elle silinip eşleştirildi
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('E5 '+guven+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),oku(tablo(450),guven)]}},async(p,m,w)=>{
    await p.evaluate(()=>fotoIste('foto'));await okunan(p,'palm');await tabloEkle(p,450);await cizim(p,()=>gir(p,IC));await eslestir(p);
    return guven<.9?kapali(p,m,w):acik(p,m,w,izin);
  });
  // E6. Doğrulanmamış tarama yenilemeden sonra Son Okutulanlar'dan açıldı: barkod bağı yok, katkı yolu yok
  for(const izin of IZIN)await durum('E6 Son Okutulanlar'+ek(izin),{izin,kopru:{metinOku:[oku(T(450),.65)]}},async(p,m,w,hazir)=>{
    await icerik(p,'450 kcal',w);await p.reload();await hazir();await p.locator('#son .kkayit').first().click();await okunan(p,'450 kcal');
    ok(!await p.locator('#sonuc .beslestir').count(),m('eski tarama için "eşleştir" sunuldu'));await kapali(p,m,w);
  });

  // F. Aşırı engelleme ve yinelenen gönderim
  // F1. Yalnız tablo gitmedi; dönüşte tablo yeniden gider, içerik ikinci kez gitmez
  for(const izin of IZIN)await durum('F1 tablo hatası, dönüş'+ek(izin),{izin,besin:[503,200],kopru:{metinOku:[oku(T(450),.95)]}},async(p,m,w,hazir)=>{
    await icerik(p,'450 kcal',w);if(!izin)await kart(p,'Kaydet').first().click();ok(await yazili(p,HATA),m('ön koşul: tablo hatası kartı çıkmadı'));ok(giden(w,'/urun').length===1,m('ön koşul: içerik '+giden(w,'/urun').length+' kez gitti'));
    dilim(w);await donus(p,hazir);ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===450)),m('tablo dönüşte gitmedi'));
    ok(!await yazili(p,SORU,1000)&&!giden(w,'/urun').length,m('içerik yeniden soruldu ya da gitti'));ok(giden(w,'/besin').length===1,m('tablo '+giden(w,'/besin').length+' kez gitti'));
  });
  // F2. Gönderimden sonra düzeltme yeni POST doğurmaz; teşekkür kartı bir kez, tek gönderim kartı
  for(const izin of IZIN)await durum('F2 düzeltme'+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95)]}},async(p,m,w,hazir)=>{
    await icerik(p,'',w);await icerikGitti(p,m,w,izin);await p.waitForSelector('#sonuc .tesekkur');
    await duzelt(p,'şeker','şekerr');await duzelt(p,'palm','palmm');await tur(p);
    ok(!await nodeda(()=>giden(w).length>1,1200),m('düzeltme yeniden gönderdi: '+giden(w).length));ok(!await yazili(p,SORU,300),m('yanıtlanan soru yeniden soruldu'));
    ok(await p.locator('#sonuc .tesekkur').count()<=1,m('birden çok teşekkür kartı'));
    await donus(p,hazir);ok(!await yazili(p,SORU,1200)&&giden(w).length===1,m('dönüşte yeniden soruldu ya da gitti: '+giden(w).length));ok(await p.locator('#sonuc .tesekkur').count()===0,m('teşekkür dönüşte yinelendi'));
  });
  // F3. "Kaydetme" tercihi: soru, istek ve kart yok
  await durum('F3 hayır',{ilk:{barkod_katki:'hayir'},kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95)]}},async(p,m,w,hazir)=>{
    await icerik(p,'',w);await tabloEkle(p,450);ok(!await yazili(p,SORU,1200)&&!giden(w).length,m('"kaydetme" tercihinde katkı açıldı'));await donus(p,hazir);ok(!await yazili(p,SORU,1000)&&!giden(w).length,m('dönüşte katkı açıldı'));
  });
  // F4. Doğrulanmamış üründen sonra yeni barkodla doğrulanmış okuma: önceki ürünün kökeni bulaşmaz
  for(const izin of IZIN)await durum('F4 sonraki ürün'+ek(izin),{izin,kopru:{metinOku:[oku(IC,.65),oku(BASKA,.95)]}},async(p,m,w)=>{
    await icerik(p,'',w);await kapali(p,m,w);await icerik(p,'fındık',w);if(await acik(p,m,w,izin))ok(giden(w,'/urun')[0].govde.metin===BASKA,m('giden metin yeni ürünün değil'));
  });
  // F5. Hata kartı olan ürünün ardından doğrulanmamış ürün: eski kart ve gövde gelmez
  for(const izin of IZIN)await durum('F5 hata, sonraki ürün doğrulanmamış'+ek(izin),{izin,post:[503,200],kopru:{metinOku:[oku(IC,.95),oku(BASKA,.65)]}},async(p,m,w)=>{
    await icerik(p,'',w);if(!izin)await kart(p,'Kaydet').first().click();ok(await yazili(p,HATA),m('ön koşul: hata kartı çıkmadı'));dilim(w);
    await icerik(p,'fındık',w);ok(await p.locator('#sonuc .gonder').count()===0,m('eski ürünün gönderim kartı duruyor'));await kapali(p,m,w);
  });
  // F6. Gönderim sürerken doğrulanmamış tablo eklendi, sonra gönderim hata aldı: basılınca bir şey yapmayan düğme kalmaz, istek gitmez
  for(const izin of IZIN){let birak;await durum('F6 sürerken köken kapandı'+ek(izin),{izin,post:[new Promise(r=>{birak=r}),200],kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.65)]}},async(p,m,w)=>{
    await icerik(p,'',w);if(!izin)await kart(p,'Kaydet').first().click();ok(await yazili(p,/Gönderiliyor/),m('ön koşul: gönderim sürmüyor'));
    await tabloEkle(p,450);dilim(w);await Promise.all([p.waitForResponse(r=>/\/urun$/.test(r.url())&&r.status()===503),birak(503)]);
    const y=kart(p,'Yeniden dene');if(await gorulur(p,()=>[...document.querySelectorAll('#sonuc button')].some(b=>b.textContent==='Yeniden dene'),null,1200)){await y.first().click();ok(await gorulur(p,()=>!document.querySelector('#sonuc .gonder'),null,1500),m('"Yeniden dene" kartı kalkmadı'))}
    await kapali(p,m,w);
  })}
  // F7. "Kaydet"e hızlı çift dokunuş tek istek yollar
  await durum('F7 çift dokunuş',{kopru:{metinOku:[oku(T(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'450 kcal',w);ok(await yazili(p,SORU),m('ön koşul: soru çıkmadı'));
    const y=kart(p,'Kaydet').first();await y.scrollIntoViewIfNeeded();const q=await y.boundingBox();await p.mouse.dblclick(q.x+q.width/2,q.y+q.height/2);
    await p.waitForSelector('#sonuc .tesekkur');ok(!await nodeda(()=>giden(w,'/urun').length>1||giden(w,'/besin').length>1,800),m('çift dokunuş iki kez gönderdi: '+giden(w).map(x=>x.yol)));
  });

  // G. Saklanan gönderim durumu eksik, yanlış türde ya da eski biçimde: istisna yok, sonuç çizilir, doğrulanmamış köken kapalı kalır
  const boz={'gonderim eski biçim':b=>{b.gonderim={urun:{yol:'/urun',govde:{},durum:'hata',iz:null},kart:{},tesekkur:false}},'gonderim metin':b=>{b.gonderim='x'},'gonderim dizi':b=>{b.gonderim=[]},
    'gonderim.urun null':b=>{b.gonderim={urun:null,besin:null,kart:{}}},'gonderim.besin metin':b=>{b.gonderim={besin:'x',bekler:{}}},'gonderim gitti, gövdesiz':b=>{b.gonderim={urun:{durum:'gitti'}}},'gonderim yok':b=>{delete b.gonderim},
    'soru nesne':b=>{b.soru={};b.besinSoru={};b.uygunDegil={}},'kat metin':b=>{b.kat='x'},'r boş nesne':b=>{b.r={}}};
  for(const ad of Object.keys(boz))for(const guven of [.65,.95])for(const izin of IZIN)await durum('G '+ad+' '+guven+ek(izin),{kopru:{metinOku:[oku(T(450),guven)]}},async(p,m,w,hazir)=>{
    await icerik(p,'450 kcal',w);if(izin)await izinVer(p);await p.goto(B+'ansiklopedi.html');
    ok(await p.evaluate(f=>{const o=JSON.parse(sessionStorage.getItem('umi_son_sonuc')||'null');if(!o||!o.barkod||!o.barkod.b)return false;(0,eval)('('+f+')')(o.barkod.b);sessionStorage.setItem('umi_son_sonuc',JSON.stringify(o));return true},boz[ad].toString()),m('ön koşul: saklanan barkod yok'));
    await p.goto(B+'ocr.html');await hazir();await sonuc(p);ok(/450 kcal/.test(await kutu(p)),m('sonuç geri gelmedi'));
    if(guven<.9)return kapali(p,m,w);
    if(ad!=='gonderim gitti, gövdesiz')await acik(p,m,w,izin);
  });

  suzgecDenetle();
};
