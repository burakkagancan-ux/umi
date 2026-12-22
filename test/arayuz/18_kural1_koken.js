// Arayüz testi, 18. grup: kural 1 köken senaryoları (22.12.2026). Doğrulanmamış okuma (orta güven ya da "doğrulanamadı") topluluk veritabanına
// gönderilmez ve sorulmaz: köken ürüne bağlıdır, metne değil; ürün ekrandayken ne yapılırsa yapılsın kapalı kalır. Yalnız davranışa bakılır
// (ekran, ağ günlüğü, sayfa hatası); iç değişken okunmaz. Her sızıntının yanında aynı adımların doğrulanmış okumayla katkıya gittiği denetlenir.
// KOKEN_DURUM='K5' gibi bir süzgeçle yalnız adı eşleşen durumlar koşar (koken_ortak.js). Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const O=require('./koken_ortak.js');
const {KOD,IC,BASKA,tablo,oku,satirli,ADRES,COK,SORU,HATA,IZIN,ek}=O;

module.exports=async a=>{
  const {ok}=a,{suzgecDenetle,durum,izinVer,sonuc,kutu,gorulur,nodeda,yazili,giden,kcal,kart,cizim,gir,duzelt,bosalt,yapistir,tur,donus,okunan,icerik,tabloDugme,tabloEkle,tabloYeniden,formKaydet,kirp,kaydet,kayitAcUI,eslestir,kapali,acik,acikBesin}=O.kur(a);

  // K1. Orta güvenli içerik, düzeltme, tablo eki, ikinci düzeltme, tablonun çerçevesi değişip yeniden okunması: geri gelen taban doğrulanmamıştır
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('K1 '+guven+ek(izin),{izin,kopru:{metinOku:[oku(IC,guven),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p);await duzelt(p,'şeker','şekerr');await tabloEkle(p,450);await duzelt(p,'palm','palmm');
    if(guven>.9)w.gov.length=0;
    await p.click('#cropreset');await okunan(p,'451 kcal');ok(/şekerr/.test(await kutu(p)),m('ön koşul: düzeltilmiş içerik kutuda değil'));
    if(guven<.9)return kapali(p,m,w);
    if(!izin)return acik(p,m,w,izin);
    ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===451)),m('doğrulanmış tablo katkıya gitmedi'));   // içerik ilk okumada gitti (yukarıda silindi)
  });

  // K2. Doğrulanmış içerik + tablo; tablo orta güvenle yeniden çekilip formdan kaydedildi: o değerler hiçbir çıkışta /besin'e gitmez, içerik gider
  const cikis={
    'tür değişimi':p=>tur(p),
    'ürünü kaydetme':async p=>{await kaydet(p);
      await tabloDugme(p,'Değerleri kontrol et ve düzelt');await formKaydet(p,451)},
    'sonuca dönüş':(p,hazir)=>donus(p,hazir)};
  for(const guven of [.65,.95])for(const c of Object.keys(cikis))for(const izin of IZIN)await durum('K2 '+c+' '+guven+ek(izin),{izin,kopru:{metinOku:[oku(IC+'\n'+tablo(450),.95),oku(tablo(451),guven)]}},async(p,m,w,hazir)=>{
    await icerik(p,'450 kcal');ok(izin?await nodeda(()=>giden(w,'/urun').length>0):await yazili(p,SORU),m('ön koşul: doğrulanmış içerik katkıya açılmadı'));
    await tabloYeniden(p,451);await formKaydet(p,451);await cikis[c](p,hazir);
    if(!izin&&await yazili(p,SORU,3000))await kart(p,'Kaydet').first().click();
    const yeni=()=>giden(w,'/besin').filter(x=>kcal(x)===451).length,gitti=await nodeda(()=>yeni()>0,guven>.9?8000:1500);
    ok(guven>.9?yeni()===1:!gitti,m('formdan kaydedilen '+(guven>.9?'doğrulanmış':'doğrulanmamış')+' değerler /besin\'e '+yeni()+' kez gitti'));
    ok(giden(w,'/urun').length>0,m('içerik katkısı engellendi'));
    ok(!await yazili(p,HATA,300),m('"gönderilemedi" kartı çıktı'));
  });
  // K2b. Aynı tablo barkodsuz üründe; metin kayıttan açılıp barkoda bağlanınca da gitmez
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('K2b '+guven+ek(izin),{izin,kopru:{metinOku:[oku(IC+'\n'+tablo(450),.95),oku(tablo(451),guven)]}},async(p,m,w,hazir)=>{
    await p.evaluate(()=>fotoIste('foto'));await okunan(p,'450 kcal');await tabloYeniden(p,451);await formKaydet(p,451);
    await kaydet(p);await kayitAcUI(p,'Deneme');await okunan(p,'450 kcal');
    ok(/451/.test(await p.textContent('#sonuc .res.besin')),m('ön koşul: formdan kaydedilen değer kartta değil'));
    await eslestir(p);
    if(!izin&&await yazili(p,SORU,3000))await kart(p,'Kaydet').first().click();
    const yeni=()=>giden(w,'/besin').filter(x=>kcal(x)===451).length,gitti=await nodeda(()=>yeni()>0,guven>.9?8000:1500);
    ok(guven>.9?yeni()===1:!gitti,m('formdan kaydedilen '+(guven>.9?'doğrulanmış':'doğrulanmamış')+' değerler /besin\'e '+yeni()+' kez gitti'));
  });

  // K3. Cihaz okuması ancak modelin sınaması sağlam dönünce katkıya açılır; kırpma önerisi uygulanmış olsa da
  const KIRPMA=[satirli([IC,ADRES],.95)];
  for(const saglam of [false,true])for(const izin of IZIN)await durum('K3 saglam:'+saglam+ek(izin),{izin,kopru:{isit:[{asili:true,ver:{saglam}}],metinOku:KIRPMA}},async(p,m,w)=>{
    await icerik(p);await p.waitForFunction(()=>!!window.__birak.isit);await p.waitForSelector('#sonuc .kirponer button',{timeout:8000});
    const s=await yazili(p,SORU,1200);ok(!s&&!giden(w).length,m('sınama dönmeden katkı açıldı: soru '+(s?'var':'yok')+', giden '+giden(w).length));
    await kirp(p);const son=await kutu(p);ok(/palm/.test(son)&&!/Üretici/.test(son),m('ön koşul: kırpılmış metin kutuda değil'));
    w.gov.length=0;await p.evaluate(()=>__birak.isit());
    if(!saglam){ok(await gorulur(p,()=>document.querySelectorAll('#sonuc .okunot').length===1),m('"okuma net değil" notu düşmedi'));return kapali(p,m,w)}
    if(await acik(p,m,w,izin))ok(giden(w,'/urun')[0].govde.metin===son,m('giden metin kutudaki değil: '+giden(w,'/urun')[0].govde.metin));
  });
  // Sınaması olmayan ya da hata veren kabuk: cihaz okuması çalışır, katkıya gitmez
  for(const [ad,isit] of [['isit yok',null],['isit reddetti',[{red:'HATA'}]]])for(const izin of IZIN)await durum('K3 '+ad+ek(izin),{izin,kopru:{isit,metinOku:[oku(IC,.95)]}},async(p,m,w)=>{
    await icerik(p);await kapali(p,m,w)});
  // Google okuması sınamayı beklemez
  for(const izin of IZIN)await durum('K3 Google, sınama askıda'+ek(izin),{izin,kopru:{isit:[{asili:true,ver:{saglam:true}}],metinOku:[oku('x',.2)]}},async(p,m,w)=>{await icerik(p);await acik(p,m,w,izin)});

  // K4. Düzeltilmiş doğrulanmamış metin kesilip geri yapıştırıldı ya da kutuya başka liste yazıldı: köken ürüne bağlı, açılmaz
  for(const guven of [.65,.95])for(const [ad,son] of [['aynı metin',null],['başka metin',BASKA]])for(const izin of IZIN)await durum('K4 '+ad+' '+guven+ek(izin),{izin,kopru:{metinOku:[oku(IC,guven)]}},async(p,m,w)=>{
    await icerik(p);await duzelt(p,'şeker','şekerr');await tur(p);const x=son||await kutu(p);await bosalt(p);
    if(guven>.9)w.gov.length=0;
    if(son){await gir(p,x);await sonuc(p)}else await yapistir(p,x);
    ok(await kutu(p)===x,m('ön koşul: metin kutuda değil'));
    if(guven<.9)return kapali(p,m,w);
    if(!izin)return acik(p,m,w,izin);
    ok(!await yazili(p,HATA,300),m('hata kartı çıktı'));   // "her zaman kaydet": içerik ilk okumada gitti (yukarıda silindi), aynı üründe ikinci kez istenmez
  });

  // K5. Gönderim hatası kartı varken köken kapandı: eski gövde "Yeniden dene" ile gitmez, kart döngüye girmez
  for(const izin of IZIN)for(const [ad,yap] of [
    ['hemen',null],
    ['tablo elle silindi',async p=>{await cizim(p,()=>gir(p,IC))}],
    ['tür değişti, başka liste',async p=>{await tur(p);await bosalt(p);await gir(p,BASKA);await sonuc(p)}]])
    await durum('K5 '+ad+ek(izin),{izin,post:[503,200],kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.65)]}},async(p,m,w)=>{
      await icerik(p);if(!izin)await kart(p,'Kaydet').first().click();ok(await yazili(p,HATA),m('ön koşul: gönderim hatası kartı çıkmadı'));
      await tabloEkle(p,450);if(yap)await yap(p);w.gov.length=0;
      const y=kart(p,'Yeniden dene');if(await y.count()){await y.first().click();await nodeda(()=>giden(w).length>0,1500)}
      ok(!giden(w).length,m('köken kapalıyken eski gövde gitti'));
      ok(await gorulur(p,()=>![...document.querySelectorAll('#sonuc .bkaynak button')].some(b=>b.textContent==='Yeniden dene'),null,1500),m('"Yeniden dene" kartı sonuçsuz döngüde kaldı'));
      await kapali(p,m,w);
    });
  for(const izin of IZIN)await durum('K5 kontrol'+ek(izin),{izin,post:[503,200],kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p);if(!izin)await kart(p,'Kaydet').first().click();ok(await yazili(p,HATA),m('ön koşul: gönderim hatası kartı çıkmadı'));
    await tabloEkle(p,450);w.gov.length=0;await kart(p,'Yeniden dene').first().click();
    ok(await nodeda(()=>giden(w,'/urun').length>0),m('doğrulanmış içerik yeniden denenmedi'));ok(await gorulur(p,()=>!!document.querySelector('#sonuc .tesekkur')),m('teşekkür kartı çıkmadı'));
  });

  // K6. Sorunun "Kaydet"i o anda kutudaki metni yollar; yeniden çizim beklenirken basılırsa hiçbir şey gitmez
  await durum('K6',{kopru:{metinOku:[oku(IC,.95)]}},async(p,m,w)=>{
    await icerik(p);ok(await yazili(p,SORU),m('ön koşul: soru çıkmadı'));const yeni=IC.replace('palm','ayçiçek');
    await cizim(p,()=>p.evaluate(x=>{const e=document.getElementById('metin'),k=[...document.querySelectorAll('#sonuc .bkaynak button')].find(b=>b.textContent==='Kaydet');
      e.value=x;e.dispatchEvent(new InputEvent('input',{inputType:'insertText'}));k.click()},yeni));
    ok(!await nodeda(()=>giden(w).length>0,1000),m('çizim beklenirken basılan "Kaydet" gönderdi: '+(giden(w)[0]||{govde:{}}).govde.metin));
    w.gov.length=0;const s=await yazili(p,SORU,3000);ok(s,m('yeni metin için soru çıkmadı'));if(!s)return;
    await kart(p,'Kaydet').first().click();await nodeda(()=>giden(w,'/urun').length>0);
    ok((giden(w,'/urun')[0]||{govde:{}}).govde.metin===yeni,m('giden metin yeni metin değil: '+JSON.stringify((giden(w,'/urun')[0]||{}).govde)));
  });
  // Düzeltme çizildikten sonra basılan "Kaydet" de yeni metni yollar
  await durum('K6 çizimden sonra',{kopru:{metinOku:[oku(IC,.95)]}},async(p,m,w)=>{
    await icerik(p);ok(await yazili(p,SORU),m('ön koşul: soru çıkmadı'));await duzelt(p,'palm','ayçiçek');ok(await yazili(p,SORU),m('soru kayboldu'));
    await kart(p,'Kaydet').first().click();await nodeda(()=>giden(w,'/urun').length>0);
    ok((giden(w,'/urun')[0]||{govde:{}}).govde.metin===IC.replace('palm','ayçiçek'),m('giden metin kutudaki değil: '+JSON.stringify((giden(w,'/urun')[0]||{}).govde)));
  });

  // K7. Tablo okunurken metin yeniden düzeltildi: geri gelen taban doğrulanmamıştır
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('K7 '+guven+ek(izin),{izin,kopru:{metinOku:[oku(IC,guven),{...oku(tablo(450),.95),asili:true}]}},async(p,m,w)=>{
    await icerik(p);await duzelt(p,'şeker','şekerr');if(guven>.9)w.gov.length=0;
    await tabloDugme(p,'Tablonun fotoğrafını çek');await p.waitForFunction(()=>!!window.__birak.metinOku);await duzelt(p,'palm','palmm');
    await p.evaluate(()=>__birak.metinOku());await okunan(p,'450 kcal');ok(/şekerr/.test(await kutu(p)),m('ön koşul: düzeltilmiş içerik kutuda değil'));
    if(guven<.9)return kapali(p,m,w);
    if(!izin)return acik(p,m,w,izin);
    ok(await nodeda(()=>giden(w,'/besin').length>0),m('doğrulanmış tablo katkıya gitmedi'));
  });

  // K8. Doğrulanmış içeriğin sorusu ekrandayken tablo orta güvenle yeniden çekildi, form kaydedilmedi: "Kaydet" içeriği yollar
  await durum('K8',{kopru:{metinOku:[oku(IC+'\n'+tablo(450),.95),oku(tablo(451),.65)]}},async(p,m,w)=>{
    await icerik(p,'450 kcal');ok(await yazili(p,SORU),m('ön koşul: soru çıkmadı'));await tabloYeniden(p,451);await p.click('#sheet-x');
    ok(await yazili(p,SORU),m('soru kayboldu'));await kart(p,'Kaydet').first().click();
    ok(await gorulur(p,()=>!!document.querySelector('#sonuc .tesekkur')),m('katkı tamamlanmadı'));ok(!await yazili(p,HATA,300),m('"gönderilemedi" kartı çıktı'));
    ok(giden(w,'/urun').length===1,m('/urun '+giden(w,'/urun').length+' kez gitti'));ok(!giden(w,'/besin').some(x=>kcal(x)===451),m('doğrulanmamış tablo gitti'));
  });

  // K9. Gönderim hatası (ya da süren gönderim) varken başka sayfaya gidilip dönüldü: sonuç çizilir, katkı yeniden sunulur
  for(const [ad,ilk,bekle] of [['hata',503,p=>yazili(p,HATA)],['sürerken',new Promise(()=>{}),p=>yazili(p,/Gönderiliyor/)]])for(const izin of IZIN)
    await durum('K9 '+ad+ek(izin),{izin,post:[ilk,200],kopru:{metinOku:[oku(IC,.95)]}},async(p,m,w,hazir)=>{
      await icerik(p);if(!izin)await kart(p,'Kaydet').first().click();ok(await bekle(p),m('ön koşul: gönderim kartı çıkmadı'));
      w.gov.length=0;await donus(p,hazir);await acik(p,m,w,izin,'dönüşte ');
    });

  // K10. "Uygun değil" kartı kırpmadan (ya da düzeltmeden) sonra yeniden değerlendirilir
  for(const [ad,yap] of [['kırpma',kirp],['düzeltme',p=>cizim(p,()=>gir(p,IC))]])for(const izin of IZIN)await durum('K10 '+ad+ek(izin),{izin,kopru:{metinOku:[satirli([IC.slice(0,-1),COK],.95)]}},async(p,m,w)=>{
    await icerik(p);ok(await yazili(p,/içerik listesine benzemiyor/),m('ön koşul: "uygun değil" kartı çıkmadı'));ok(!giden(w).length,m('uygun olmayan metin gitti'));
    await yap(p);await acik(p,m,w,izin);ok(!await yazili(p,/içerik listesine benzemiyor/,300),m('eski "uygun değil" kartı duruyor'));
    const g=giden(w,'/urun')[0];if(g)ok(!/Qwbir/.test(g.govde.metin),m('eski metin gitti: '+g.govde.metin));
  });

  // K11. Sonuca dönüşte cihaz okuması, o yüklemenin sınaması sağlam dönmeden gönderilmez, sorulmaz
  for(const saglam of [false,true])for(const izin of IZIN)await durum('K11 saglam:'+saglam+ek(izin),{kopru:{isit:[{ver:{saglam:true}},{asili:true,ver:{saglam}}],metinOku:[oku(IC,.95)]}},async(p,m,w,hazir)=>{
    await icerik(p);ok(await yazili(p,SORU),m('ön koşul: ilk yüklemede soru çıkmadı'));if(izin)await izinVer(p);   // tercih sonradan: ilk yüklemede gönderim olmaz
    await donus(p,hazir);await p.waitForFunction(()=>!!window.__birak.isit);
    const s=await yazili(p,SORU,1200);ok(!s&&!giden(w).length,m('sınama dönmeden katkı açıldı: soru '+(s?'var':'yok')+', giden '+giden(w).length));
    w.gov.length=0;await p.evaluate(()=>__birak.isit());
    if(!saglam){ok(await gorulur(p,()=>document.querySelectorAll('#sonuc .okunot').length===1),m('"okuma net değil" notu düşmedi'));return kapali(p,m,w)}
    await acik(p,m,w,izin);
  });

  // K12 (koruyucu). Barkodsuz orta güvenli okuma, başka kayıt açıldı, kutu elle fotoğrafın metnine çevrildi: eşleştirilse de katkıya gitmez
  for(const izin of IZIN)await durum('K12'+ek(izin),{izin,kopru:{metinOku:[oku(IC,.65)]}},async(p,m,w)=>{
    await p.evaluate(x=>kayitStore([{id:'b',t:2,u:2,mode:'gida',name:'Ürün B',text:x}]),BASKA);
    await p.evaluate(()=>fotoIste('foto'));await okunan(p,'palm');
    await kayitAcUI(p,'Ürün B');await okunan(p,'fındık');
    await cizim(p,()=>gir(p,IC));ok(await kutu(p)===IC,m('ön koşul: metin kutuda değil'));
    if(await p.locator('#sonuc .beslestir button').count())await eslestir(p);
    await kapali(p,m,w);
  });

  // K13. Doğrulanmamış tablo eki ürünü kapatır; aynı fotoğrafın çerçevesi değişip doğrulanmış okununca açılır, yeni tablo fotoğrafı istenirse kapalı kalır
  for(const izin of IZIN){
    await durum('K13 aynı fotoğraf'+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.65),oku(tablo(451),.95)]}},async(p,m,w)=>{
      await icerik(p);ok(izin?await nodeda(()=>giden(w,'/urun').length>0):await yazili(p,SORU),m('ön koşul: doğrulanmış içerik katkıya açılmadı'));w.gov.length=0;
      await tabloEkle(p,450);ok(!await yazili(p,SORU,1200)&&!giden(w).length,m('doğrulanmamış tablo eki ürünü kapatmadı'));
      await p.click('#cropreset');await okunan(p,'451 kcal');if(!izin&&!await acik(p,m,w,izin))return;
      ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===451)),m('doğrulanmış tablo katkıya gitmedi'));
    });
    await durum('K13 yeni fotoğraf'+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.65),oku(tablo(451),.95)]}},async(p,m,w)=>{
      await icerik(p);ok(izin?await nodeda(()=>giden(w,'/urun').length>0):await yazili(p,SORU),m('ön koşul: doğrulanmış içerik katkıya açılmadı'));w.gov.length=0;
      await tabloEkle(p,450);await tabloYeniden(p,451);await formKaydet(p,451);await kapali(p,m,w);
    });
  }

  // K14. Doğrulanmamış içerik okuması başka sayfaya gidip dönünce de kapalıdır (18_sonuca_donus.js durum 3'ün doğrulanmamış kolları)
  for(const [ad,ilk,google] of [['orta güven',oku(IC,.65),null],['doğrulanamadı',oku(IC,.3),[503]],['doğrulanmış',oku(IC,.95),null]])for(const izin of IZIN)
    await durum('K14 '+ad+ek(izin),{google,kopru:{metinOku:[ilk]}},async(p,m,w,hazir)=>{
      await icerik(p);const s=await yazili(p,SORU,ad==='doğrulanmış'?8000:1200);ok(s===(ad==='doğrulanmış'),m('ön koşul: çıkarken soru '+(s?'var':'yok')));
      if(izin)await izinVer(p);await donus(p,hazir);ok(/palm/.test(await kutu(p)),m('ön koşul: metin dönüşte yok'));
      return ad==='doğrulanmış'?acik(p,m,w,izin):kapali(p,m,w);
    });

  // K15. Gönderim hatası + doğrulanmamış tablo eki: "Yeniden dene" ve soru yok; aynı fotoğraf doğrulanmış okununca düğme geri gelir ve içerik gider
  for(const izin of IZIN)await durum('K15'+ek(izin),{izin,post:[503,200],kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.65),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p);if(!izin)await kart(p,'Kaydet').first().click();ok(await yazili(p,HATA),m('ön koşul: gönderim hatası kartı çıkmadı'));w.gov.length=0;
    await tabloEkle(p,450);ok(await kart(p,'Yeniden dene').count()===0,m('doğrulanmamış tablo eklenince "Yeniden dene" duruyor'));await kapali(p,m,w);
    await p.click('#cropreset');await okunan(p,'451 kcal');ok(await gorulur(p,()=>[...document.querySelectorAll('#sonuc .bkaynak button')].some(b=>/^Yeniden dene/.test(b.textContent))),m('doğrulanınca "Yeniden dene" geri gelmedi'));
    await p.locator('#sonuc .gonder button').first().click();ok(await nodeda(()=>giden(w,'/urun').length>0),m('içerik yeniden denenmedi'));
    ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===451)),m('doğrulanmış tablo gitmedi'));ok(!giden(w,'/besin').some(x=>kcal(x)===450),m('doğrulanmamış tablo gitti'));
  });

  // K16. Veritabanında bulunan ürün + tablo eki: doğrulanmamışsa sorulmaz, aynı fotoğraf doğrulanmış okununca sorulur ve gider
  for(const izin of IZIN)await durum('K16'+ek(izin),{izin,urun:{bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin:IC},kopru:{metinOku:[oku(tablo(450),.65),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await p.evaluate(k=>barkodIsle(k),KOD);await okunan(p,'palm');await tabloEkle(p,450);await kapali(p,m,w);
    await p.click('#cropreset');await okunan(p,'451 kcal');await acikBesin(p,m,w,izin,451);ok(!giden(w,'/besin').some(x=>kcal(x)===450),m('doğrulanmamış tablo gitti'));
  });

  suzgecDenetle();
};
