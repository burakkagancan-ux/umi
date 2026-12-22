// Arayüz testi, 18. grup: besin tablosu fotoğrafının içerik katkısıyla etkileşimi (22.12.2026, bağımsız inceleme bulguları): süren okumanın yerini
// kaybetmesi, artık ekranda olmayan tablonun soru ve "Yeniden dene" kartları, "Hayır" yanıtı, ipuçları. Yalnız davranışa bakılır; kurulum
// koken_ortak.js. KOKEN_DURUM süzgeci burada da geçerlidir. Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const O=require('./koken_ortak.js');
const {KOD,IC,BASKA,COK,tablo,oku,FOTOLAR,SORU,HATA,IZIN,ek}=O;
const EK='Kampanya kodu Zortbulus hediye çekilişi';   // tablo olarak ayrıştırılamayan okuma
const URUNSORU=/Bu ürünün içeriğini başka kullanıcılar için kaydedelim mi\?/,TABLOSORU=/Bu ürünün besin tablosunu başka kullanıcılar için kaydedelim mi\?/;

module.exports=async a=>{
  const {ok}=a,{suzgecDenetle,durum,kutu,gorulur,nodeda,yazili,giden,dilim,kcal,kart,cizim,gir,duzelt,donus,okunan,icerik,tabloDugme,tabloEkle,tabloYeniden,formKaydet,kaydet,kayitAcUI,eslestir,kapali,acik,acikBesin}=O.kur(a);
  const bekliyor=(p,ad)=>p.waitForFunction(ad=>!!window.__birak[ad],ad);
  const dugmeVar=(p,ad)=>gorulur(p,ad=>[...document.querySelectorAll('#sonuc .bkaynak button')].some(b=>b.textContent===ad),ad,1200);
  const asili=x=>({...x,asili:true});

  // B1. İçeriğin çerçevesi değişti, okuma dönmeden tablo fotoğrafı istendi; yeni içerik (T2) geldikten sonra gelen tablo eski metni (T1) geri getirmez
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('B1 eski içerik geri geldi '+guven+ek(izin),{izin,kopru:{tara:[FOTOLAR[0],asili(FOTOLAR[1])],metinOku:[oku(IC,guven),asili(oku(BASKA,.95)),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);if(guven<.9)await kapali(p,m,w,'ilk okuma ');
    await p.click('#cropreset');await bekliyor(p,'metinOku');await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'tara');
    await p.evaluate(()=>__birak.metinOku());await okunan(p,'fındık');dilim(w);const once=w.gov.length;
    await p.evaluate(()=>__birak.tara());await okunan(p,'450 kcal');
    const k=await kutu(p);ok(/fındık/.test(k)&&!/palm/.test(k),m('eski metin kutuya geri geldi: '+k.slice(0,60)));
    if(!izin){const s=await yazili(p,SORU);ok(s,m('doğrulanmış yeni içerik sorulmadı'));if(s)await kart(p,'Kaydet').first().click()}
    ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===450)),m('doğrulanmış tablo gitmedi'));
    ok(await nodeda(()=>w.gov.some(x=>/fındık/.test(x.govde.metin||''))),m('yeni içerik gitmedi'));
    // T1 doğrulanmışsa "her zaman kaydet"te ilk okumada kendisi olarak gitmiştir: yalnız sonrası denetlenir
    ok(!(guven<.9?w.gov:w.gov.slice(once)).some(x=>/palm/.test(x.govde.metin||'')),m('eski içerik katkıya gitti'));
  });
  // B2. Tablo olarak okunamayan ekin çerçevesi değişti, okuma dönmeden yeniden tablo fotoğrafı istendi: süren okuma içeriğin yerine yazılmaz
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('B2 süren ek okuması '+guven+ek(izin),{izin,kopru:{tara:[FOTOLAR[0],FOTOLAR[1],asili(FOTOLAR[2])],metinOku:[oku(IC,.95),oku(EK,.65),asili(oku(EK,guven)),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);ok(izin?await nodeda(()=>giden(w,'/urun').length===1):await yazili(p,SORU),m('ön koşul: doğrulanmış içerik açık değil'));
    await tabloDugme(p,'Tablonun fotoğrafını çek');await okunan(p,'Zortbulus');ok(/palm/.test(await kutu(p)),m('ön koşul: içerik kutuda değil'));
    await p.click('#cropreset');await bekliyor(p,'metinOku');await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'tara');
    await p.evaluate(()=>__birak.metinOku());
    ok(!await gorulur(p,()=>!/palm/.test(document.getElementById('metin').value),null,1500),m('süren tablo okuması içeriğin yerine yazıldı: '+(await kutu(p)).slice(0,60)));
    await p.evaluate(()=>__birak.tara());await okunan(p,'450 kcal');ok(/palm/.test(await kutu(p)),m('içerik kutuda değil'));
    if(!izin&&await yazili(p,SORU,1500))await kart(p,'Kaydet').first().click();
    ok(!await nodeda(()=>w.gov.some(x=>/zortbulus/i.test(JSON.stringify(x.govde))),1500),m('tablo eki katkıya gitti'));
  });
  // B3. Bulunan ürünün tablo sorusu ekrandayken tablo doğrulanmamış okumayla değişti: soru kalkar, tercih yazılmaz
  for(const guven of [.65,.95])await durum('B3 ölü tablo sorusu '+guven,{urun:{bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin:IC},kopru:{metinOku:[oku(tablo(450),.95),oku(tablo(451),guven)]}},async(p,m,w)=>{
    w.okuma++;await p.evaluate(k=>barkodIsle(k),KOD);await okunan(p,'palm');await tabloEkle(p,450);ok(await yazili(p,TABLOSORU),m('ön koşul: tablo sorusu çıkmadı'));
    await tabloYeniden(p,451);await formKaydet(p,451);
    if(guven>.9)return acikBesin(p,m,w,'',451);
    const kalkti=await gorulur(p,()=>!/besin tablosunu başka kullanıcılar için/.test(document.getElementById('sonuc').textContent),null,2000);ok(kalkti,m('tablo sorusu ekranda kaldı'));
    if(!kalkti){await p.locator('#sonuc .bkaynak input[type=checkbox]').first().check();await kart(p,'Kaydet').first().click()}
    ok(!await nodeda(()=>giden(w).length>0,1200),m('istek gitti: '+giden(w).map(x=>x.yol)));
    ok(await p.evaluate(()=>localStorage.getItem('barkod_katki'))===null,m('hiçbir şey gönderilmeden "her zaman kaydet" tercihi yazıldı'));
  });
  // B4. Tabloya "Hayır" dendi, sonra metin içerik listesine çevrilip içerik kaydedildi: tablo gitmez, ipucu da yok
  for(const yanit of ['Hayır',''])await durum('B4 '+(yanit?'tabloya hayır':'kontrol'),{kopru:{metinOku:[oku(COK+', şeker\n'+tablo(450),.95)]}},async(p,m,w)=>{
    if(yanit){await icerik(p,'450 kcal',w);ok(await yazili(p,/içerik listesine benzemiyor/),m('ön koşul: "benzemiyor" notu yok'));ok(await yazili(p,TABLOSORU),m('ön koşul: tablo sorusu çıkmadı'));
      ok(!await yazili(p,URUNSORU,300),m('ön koşul: içerik sorusu da çıktı'));await kart(p,'Hayır').first().click()}
    else await icerik(p,'450 kcal',w);
    await cizim(p,()=>gir(p,IC+'\n'+tablo(450)));const s=await yazili(p,URUNSORU);ok(s,m('içerik sorulmadı'));if(!s)return;
    if(yanit)ok(!await yazili(p,/tablo da bu barkodla kaydedilir/,300),m('"tablo da kaydedilir" ipucu duruyor'));
    await p.locator('#sonuc .bkaynak',{hasText:URUNSORU}).getByRole('button',{name:'Kaydet',exact:true}).click();
    ok(await nodeda(()=>giden(w,'/urun').length>0),m('içerik gitmedi'));const g=await nodeda(()=>giden(w,'/besin').length>0,yanit?1500:8000);
    ok(yanit?!g:g,m(yanit?'"Hayır" denen tablo /besin\'e gitti':'tablo içerikle birlikte gitmedi'));
  });
  // B5. Tablo gönderimi hata aldı, tablo doğrulanmamış okumayla değişti: ekranda olmayan tablonun "Yeniden dene"si kalkar
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('B5 eski tablonun hatası '+guven+ek(izin),{izin,besin:[503,200],kopru:{metinOku:[oku(IC+'\n'+tablo(450),.95),oku(tablo(451),guven)]}},async(p,m,w)=>{
    await icerik(p,'450 kcal',w);if(!izin){ok(await yazili(p,SORU),m('ön koşul: soru çıkmadı'));await kart(p,'Kaydet').first().click()}
    ok(await yazili(p,/Besin tablosu gönderilemedi/),m('ön koşul: tablo hatası kartı çıkmadı'));dilim(w);await tabloYeniden(p,451);await formKaydet(p,451);
    if(guven>.9){ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===451)),m('doğrulanmış yeni tablo gitmedi'));return}
    const v=await dugmeVar(p,'Yeniden dene');ok(!v,m('eski tablonun "Yeniden dene" kartı duruyor'));if(v)await kart(p,'Yeniden dene').first().click();
    ok(!await nodeda(()=>giden(w,'/besin').length>0,1500),m('/besin\'e gitti: '+giden(w,'/besin').map(kcal)));
  });
  // B6. Metinde okunmuş ama şüpheli tablo varken teşekkür kartı "tablonun fotoğrafını da ekleyin" demez; tablo yokken der
  const suphe=tablo(450).replace(' 100 g için','');
  for(const [ad,ic] of [['şüpheli tablo',IC+'\n'+suphe],['kontrol, tablo yok',IC]])for(const izin of IZIN)await durum('B6 '+ad+ek(izin),{izin,kopru:{metinOku:[oku(ic,.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);if(ic!==IC)ok(/450/.test(await p.textContent('#sonuc .res.besin')),m('ön koşul: tablo kartta okunmuş değil'));
    if(!await acik(p,m,w,izin))return;await p.waitForSelector('#sonuc .tesekkur');if(ic!==IC)ok(!giden(w,'/besin').length,m('ön koşul: tablo şüpheli değil, gitti'));
    const v=/tablonun fotoğrafını da ekleyin/.test(await p.textContent('#sonuc .tesekkur'));ok(ic===IC?v:!v,m(v?'tablo okunmuşken fotoğrafı istendi':'tablo yokken ipucu yazmadı'));
  });
  // B7. Ters sıra: barkod aranırken metin düzeltildi, sonra yanıt geldi: "eşleştirildi" notu bir tane
  {let birak;await durum('B7 çift eşleşme notu',{urunBekle:new Promise(r=>{birak=r}),kopru:{metinOku:[oku(IC,.95)]}},async(p,m,w)=>{
    await p.evaluate(()=>fotoIste('foto'));await okunan(p,'palm');await p.click('#sonuc .beslestir button');await p.locator('form.belle input').fill(KOD);
    await Promise.all([p.waitForRequest(r=>/\/urun\//.test(r.url())),p.locator('form.belle button').click()]);
    await duzelt(p,'palm','palmm');await Promise.all([p.waitForResponse(r=>/\/urun\//.test(r.url())),birak()]);
    ok(await gorulur(p,()=>/eşleştirildi/.test(ST.textContent)),m('ön koşul: arama sonuçlanmadı'));
    const n=()=>p.evaluate(()=>[...document.querySelectorAll('#sonuc .bkaynak')].filter(e=>/barkoduyla eşleştirildi/.test(e.textContent)).length);
    ok(await n()===1,m('"eşleştirildi" notu '+await n()+' tane'));await acik(p,m,w,'');
  })}
  // B8. Modelin sınaması hiç sözcük aramadıysa (beklenen 0) ya da eksik bulduysa olumlu sayılmaz
  for(const [v,acilir] of [[{saglam:true,bulunan:0,beklenen:0,ms:0}],[{saglam:true,bulunan:4,beklenen:6}],[{saglam:true,bulunan:6,beklenen:6},true],[{saglam:true},true]])
    for(const izin of IZIN)await durum('B8 '+JSON.stringify(v)+ek(izin),{izin,kopru:{isit:[{ver:v}],metinOku:[oku(IC,.95)]}},async(p,m,w)=>{await icerik(p,'palm',w);return acilir?acik(p,m,w,izin):kapali(p,m,w)});
  // B9. Tablo okunurken içerik elle düzeltildi, yazma beklemesi dolmadan okuma bitti: düzeltme silinmez, katkıya düzeltilmiş metin gider
  for(const izin of IZIN)await durum('B9 okunurken düzeltme'+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),asili(oku(tablo(450),.95))]}},async(p,m,w)=>{
    await icerik(p,'palm',w);ok(izin?await nodeda(()=>giden(w,'/urun').length===1):await yazili(p,URUNSORU),m('ön koşul: içerik katkıya açılmadı'));
    await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'metinOku');
    await p.evaluate(()=>{const e=document.getElementById('metin');e.value=e.value.replace('palm','palmm');e.dispatchEvent(new InputEvent('input',{inputType:'insertText'}));__birak.metinOku()});
    await okunan(p,'450 kcal');ok(/palmm/.test(await kutu(p)),m('tablo okuması elle düzeltmeyi sildi'));
    if(izin){ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===450)),m('tablo katkıya gitmedi'));return}   // içerik düzeltmeden önce gitti
    if(!await acik(p,m,w,izin))return;const g=giden(w,'/urun')[0].govde.metin;
    ok(/palmm/.test(g)&&!/kcal/.test(g),m('giden içerik düzeltilmiş metin değil: '+g.slice(0,120)));ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===450)),m('tablo katkıya gitmedi'));
  });
  // B10. Sonuca dönüşten sonra eklenen doğrulanmamış tablo; ürün kaydedilip açıldı, tablo silinip barkoda bağlandı, geri yapıştırıldı
  const bagla=async(p,m,w,tam)=>{await eslestir(p);await cizim(p,()=>gir(p,tam,'insertFromPaste'));ok(await kutu(p)===tam,m('ön koşul: tablo metni kutuda değil'))};
  const sonrasi=async(p,m,w,izin,guven)=>{if(guven<.9)return kapali(p,m,w);
    if(await acik(p,m,w,izin))ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===450)),m('doğrulanmış tablo gitmedi'))};
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('B10 dönüşten sonra tablo '+guven+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),oku(tablo(450),guven)]}},async(p,m,w,hazir)=>{
    await p.evaluate(()=>fotoIste('foto'));await okunan(p,'palm');await donus(p,hazir);ok(await kutu(p)===IC&&await p.locator('#sonuc .beslestir').count()===1,m('ön koşul: sonuç ve "eşleştir" dönüşte gelmedi'));
    await tabloEkle(p,450);const tam=await kutu(p);await kaydet(p);await kayitAcUI(p,'Deneme');ok(await kutu(p)===tam,m('ön koşul: kayıt tabloyla açılmadı'));
    await cizim(p,()=>gir(p,IC,'deleteByCut'));await bagla(p,m,w,tam);await sonrasi(p,m,w,izin,guven);
  });
  // B11. Kayıttan açılan üründe tablo elle silindi, sonra sayfadan çıkılıp dönüldü; barkoda bağlandı, tablo geri yapıştırıldı
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('B11 kayıt açıkken dönüş '+guven+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),oku(tablo(450),guven)]}},async(p,m,w,hazir)=>{
    await p.evaluate(()=>fotoIste('foto'));await okunan(p,'palm');await tabloEkle(p,450);const tam=await kutu(p);await kaydet(p);await kayitAcUI(p,'Deneme');
    await cizim(p,()=>gir(p,IC,'deleteByCut'));await donus(p,hazir);ok(await kutu(p)===IC,m('ön koşul: içerik dönüşte gelmedi'));await bagla(p,m,w,tam);await sonrasi(p,m,w,izin,guven);
  });
  // Q1. Doğrulanmamış tablodan sonra eklenen doğrulanmış tablo ürünü açmaz (kapalılık kalıcı); ikisi de doğrulanmışsa açıktır
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('Q1 iki tablo '+guven+ek(izin),{izin:guven<.9?'':izin,kopru:{metinOku:[oku(IC,.95),oku(EK,guven),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);if(guven<.9)ok(await yazili(p,SORU),m('ön koşul: içerik sorulmadı'));
    await tabloDugme(p,'Tablonun fotoğrafını çek');await okunan(p,'Zortbulus');if(guven<.9&&izin)await p.evaluate(()=>localStorage.setItem('barkod_katki','evet'));
    await tabloEkle(p,450);if(guven<.9)return kapali(p,m,w);
    if(await acik(p,m,w,izin))ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===450)),m('doğrulanmış tablo gitmedi'));
  });
  // Q2. Google'a hiç ulaşılamadı (ağ yok): cihazın metni "doğrulanamadı" sayılır, katkı yok; dönüşte de
  for(const izin of IZIN)await durum('Q2 ağ yok'+ek(izin),{izin,google:[0],kopru:{metinOku:[oku(IC,.3)]}},async(p,m,w,hazir)=>{
    await icerik(p,'palm',w);ok(await p.evaluate(()=>/doğrulanamadı/.test(ST.textContent)),m('ön koşul: "doğrulanamadı" iletisi yok'));await kapali(p,m,w);await donus(p,hazir);await kapali(p,m,w,'dönüşte ');
  });

  suzgecDenetle();
};
