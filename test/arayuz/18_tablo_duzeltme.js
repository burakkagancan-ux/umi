// Arayüz testi, 18. grup: besin tablosu fotoğrafı ile elle düzeltmenin ve süren barkod aramasının etkileşimi (22.12.2026, beşinci bağımsız inceleme).
// Beklenen değerler kural cümlelerinden yazıldı (her bölümün başında). Yalnız davranışa bakılır (ekran, kutu, ağ günlüğü); kurulum koken_ortak.js.
// KOKEN_DURUM süzgeci burada da geçerlidir. Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const O=require('./koken_ortak.js');
const {KOD,IC,BASKA,COK,tablo,oku,FOTOLAR,SORU,IZIN,ek}=O;
const URUNSORU=/Bu ürünün içeriğini başka kullanıcılar için kaydedelim mi\?/,TABLOSORU=/Bu ürünün besin tablosunu başka kullanıcılar için kaydedelim mi\?/;
const OKUNAMADI=/okunamadı/i,IPUCU=/tablonun fotoğrafını da ekleyin/;
const EK='Kampanya kodu Zortbulus hediye çekilişi';   // tablo olarak ayrıştırılamayan okuma
const IC2='İçindekiler: Buğday unu, şeker, palm yağı, emülgatör (E322).';   // sütsüz: elle yazılan sütün uyarısı ayırt edilsin

module.exports=async a=>{
  const {ok}=a,{suzgecDenetle,durum,kutu,gorulur,nodeda,yazili,giden,dilim,kcal,kart,cizim,gir,duzelt,okunan,icerik,tabloDugme,tabloEkle,formKaydet,kaydet,kayitAcUI,kapali,acik}=O.kur(a);
  const asili=x=>({...x,asili:true}),bekliyor=(p,ad)=>p.waitForFunction(ad=>!!window.__birak[ad],ad),birak=(p,ad)=>p.evaluate(ad=>window.__birak[ad](),ad);
  const bekleten=()=>{let b;const s=new Promise(r=>{b=r});return [s,b]};
  const fotoIlk=async(p,m)=>{await p.evaluate(()=>fotoIste('foto'));await okunan(p,m||'palm')};   // barkodsuz içerik fotoğrafı
  const kez=(s,x)=>s.split(x).length-1;
  // Eşleştirme adımları; barkod araması o.urunBekle ile asılı kalır
  const eslestirBasla=async p=>{await p.click('#sonuc .beslestir button');await p.locator('form.belle input').fill(KOD);
    await Promise.all([p.waitForRequest(r=>/\/urun\//.test(r.url())),p.locator('form.belle button').click()])};
  const yanitla=(p,b)=>Promise.all([p.waitForResponse(r=>/\/urun\//.test(r.url())),b()]);
  // İçerik gövdeleri tablosuz (soru varsa önce "Kaydet"); tablo ayrı gider
  const tablosuz=(w,m)=>{const g=w.gov.filter(x=>x.yol==='/urun'&&/kcal|Besin değerleri/i.test(x.govde.metin||''));ok(!g.length,m('içerik katkısının metni tabloyu da taşıyor: '+(g[0]?g[0].govde.metin.slice(0,160):'')))};
  const tabloGitti=async(w,m,k)=>ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===k)),m('tablo ('+k+') katkıya gitmedi: '+JSON.stringify(giden(w).map(x=>[x.yol,kcal(x)]))));
  // Doğrulanmış içerik okundu; tercih "her zaman"sa o anda kendisi gider: sonrası ayrı izlenir
  const ilkIcerik=async(p,m,w,izin)=>{await icerik(p,'palm',w);if(izin){ok(await nodeda(()=>giden(w,'/urun').length===1),m('ön koşul: doğrulanmış içerik gitmedi'));dilim(w)}};
  // Katkı açık: tercih yoksa içerik (tablosuz) ve tablo soruyla, "her zaman"sa (içerik gitmişti) tablo kendiliğinden gider
  const acikTablo=async(p,m,w,izin,k)=>{if(!izin&&!await acik(p,m,w,izin))return;await tabloGitti(w,m,k);tablosuz(w,m)};
  const formda=(p,k)=>gorulur(p,x=>{const i=document.querySelector('.bform input[data-alan=kcal]');return !!i&&i.value===x},String(k),4000);

  // T1. Tablo fotoğrafı ekrandaki ürün için istenir: istek sürerken sonuçlanan barkod araması ekrandaki ürünü değiştirmez. İkiz: istek yokken değiştirir
  for(const istek of [true,false]){const [s,b]=bekleten();await durum('T1 süren arama'+(istek?'':', istek yok'),{urun:{bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin:BASKA},urunBekle:s,kopru:{tara:[FOTOLAR[0],asili(FOTOLAR[1])],metinOku:[oku(IC,.95),oku(tablo(450),.95)]}},async(p,m)=>{
    await fotoIlk(p);await Promise.all([p.waitForRequest(r=>/\/urun\//.test(r.url())),p.evaluate(k=>{barkodIsle(k)},KOD)]);
    ok(await gorulur(p,()=>/aranıyor/.test(ST.textContent)),m('ön koşul: "aranıyor" yazısı yok'));ok(/palm/.test(await kutu(p)),m('ön koşul: ekrandaki ürün aramada kalktı'));
    if(istek){await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'tara')}
    await yanitla(p,b);
    const geldi=await gorulur(p,()=>/fındık/.test(document.getElementById('metin').value),null,istek?1500:8000);
    if(!istek)return ok(geldi,m('bulunan ürün gösterilmedi'));
    ok(!geldi,m('arama sonucu ekrandaki ürünün yerine geçti'));await birak(p,'tara');ok(await gorulur(p,()=>/450 kcal/.test(document.getElementById('metin').value)),m('tablo eklenmedi'));
    const k=await kutu(p);ok(k===IC+'\n\n'+tablo(450),m('kutu ürünün içeriği + tablo değil: '+k.slice(0,90)));
    ok(!/fındık/i.test(await p.textContent('#sonuc'))&&!await p.locator('#sonuc .bkaynak .t').count(),m('öteki ürünün kartı ekranda'));
    ok(!/aranıyor/.test(await p.evaluate(()=>ST.textContent)),m('durum satırında "aranıyor" kaldı'));
  })}
  // T2. Aynı tablo fotoğrafının yeniden okuması (çerçeve) yalnız o fotoğrafın eklediği tablonun yerine geçer; içerikteki elle düzeltme silinmez
  await durum('T2a düzeltme silinmez',{kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);await duzelt(p,'palm yağı','palmm yağı, badem');ok(await yazili(p,/badem/i),m('ön koşul: eklenen badem sonuçta yok'));
    await p.click('#cropreset');await okunan(p,'451 kcal');const k=await kutu(p);
    ok(/palmm/.test(k),m('elle düzeltme silindi'));ok(!/450 kcal/.test(k)&&kez(k,'451 kcal')===1,m('eski tablo kaldı ya da yeni tablo bir kez değil: '+k.slice(-200)));
    ok(await yazili(p,/badem/i,1500),m('elle eklenen bademin uyarısı kalktı'));
  });
  await durum('T2b ilk okuma boş',{google:[''],kopru:{metinOku:[oku(IC,.95),oku('',0),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloDugme(p,'Tablonun fotoğrafını çek');ok(await gorulur(p,([s,f])=>new RegExp(s,f).test(ST.textContent),[OKUNAMADI.source,OKUNAMADI.flags]),m('ön koşul: boş okuma bildirilmedi'));
    await duzelt(p,'palm','palmm');await p.click('#cropreset');await okunan(p,'451 kcal');const k=await kutu(p);ok(/palmm/.test(k),m('elle düzeltme silindi'));ok(kez(k,'451 kcal')===1,m('tablo bir kez eklenmedi'));
  });
  // İçerik katkısının metni tablosuzdur: tablo eklendikten sonra içerik düzeltilince de, tablo yeniden okununca da (d3: hepsi doğrulanmış, açık)
  for(const yeniden of [false,true])for(const izin of IZIN)await durum((yeniden?'T2d3 düzeltme ve yeniden okuma':'T2c düzeltme')+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);await duzelt(p,'palm','palmm');
    if(yeniden){await p.click('#cropreset');await okunan(p,'451 kcal');ok(/palmm/.test(await kutu(p)),m('elle düzeltme silindi'))}
    if(!await acik(p,m,w,izin))return;tablosuz(w,m);
    if(!izin)ok(/palmm/.test(giden(w,'/urun')[0].govde.metin),m('giden içerik düzeltilmiş metin değil'));   // "her zaman kaydet": içerik düzeltmeden önce gitti
    await tabloGitti(w,m,yeniden?451:450);
  });
  // Kural 1 ikizleri: doğrulanmış yeni okuma, kutuda elle kalmış doğrulanmamış metni aklamaz
  for(const [ad,yap] of [['T2d1 tablonun kopyası içerikte',k=>tablo(450)+'\n'+k],['T2d2 içerikte tek sözcük',k=>k.replace('palm','palmm')]])
    for(const izin of IZIN)await durum(ad+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.65),oku(tablo(451),.95)]}},async(p,m,w)=>{
      await ilkIcerik(p,m,w,izin);await tabloEkle(p,450);
      const k=await kutu(p);await cizim(p,()=>gir(p,yap(k)));await p.click('#cropreset');await okunan(p,'451 kcal');await kapali(p,m,w);
    });
  // d5: tablo da içerik de elle değişmişse kutu değişmez, değerler formda gelir; katkı eski tablonun kökenine de bakar
  for(const guven of [.65,.95])await durum('T2d5 ikisi de değişti '+guven,{kopru:{metinOku:[oku(IC,.95),oku(tablo(450),guven),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);const k=(await kutu(p)).replace('palm','palmm').replace('450 kcal','455 kcal');await cizim(p,()=>gir(p,k));
    await p.click('#cropreset');const f=await formda(p,451);ok(f,m('okunan değerler formda gelmedi'));ok(await kutu(p)===k,m('kutu değişti: '+(await kutu(p)).slice(0,80)));if(!f)return;
    await formKaydet(p,451);if(guven<.9)return kapali(p,m,w);if(await acik(p,m,w,'')){tablosuz(w,m);await tabloGitti(w,m,451)}
  });
  // d6: yalnız tablo elle değişmişse yeni okuma onun yerine geçer, içerik aynı kalır
  await durum('T2d6 yalnız tablo değişti',{kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);await duzelt(p,'450 kcal','455 kcal');await p.click('#cropreset');await okunan(p,'451 kcal');
    const k=await kutu(p);ok(k===IC+'\n\n'+tablo(451),m('kutu içerik + yeni tablo değil: '+k.slice(0,60)+' … '+k.length));
  });
  // d4: kutuya dokunulmadan yeniden okuma (doğrulanmış) açar. d6k: yalnız tablo elle değişmişse o kısım tümüyle kalkar, köken yeni okumanınkidir: açık
  for(const [ad,yap] of [['T2d4 dokunulmadı'],['T2d6k yalnız tablo değişti',true]])for(const izin of IZIN)await durum(ad+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.65),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await ilkIcerik(p,m,w,izin);await tabloEkle(p,450);if(yap)await duzelt(p,'450 kcal','455 kcal');
    await p.click('#cropreset');await okunan(p,'451 kcal');ok(await kutu(p)===IC+'\n\n'+tablo(451),m('kutu içerik + yeni tablo değil'));await acikTablo(p,m,w,izin,451);
  });
  // d7: doğrulanmamış tablo boş okumayla kutudan kalktı, içerik elle düzeltildi: doğrulanmış okuma açmaz. İkiz: düzeltme yoksa açar
  for(const duz of [true,false])for(const izin of IZIN)await durum('T2d7 boş okuma'+(duz?' ve düzeltme':', düzeltme yok')+ek(izin),{izin,google:[''],kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.65),oku('',0),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await ilkIcerik(p,m,w,izin);await tabloEkle(p,450);
    await p.click('#cropreset');await p.waitForFunction(x=>document.getElementById('metin').value.trim()===x&&!!document.querySelector('#sonuc .resbar'),IC);
    if(duz)await duzelt(p,'palm','palmm');await p.click('#cropreset');await okunan(p,'451 kcal');if(duz)return kapali(p,m,w);
    await acikTablo(p,m,w,izin,451);
  });
  // (Kaydedince fotoğraf kalkar: tablo kayıttan sonra eklenir, kayıt tablolu metne taşınır.) Kayıt, ekrandaki metin kaydın metniyken yeni tabloya taşınır; elle değişmiş metin o kayıt değildir
  for(const duz of [true,false])await durum('T2e kayıt '+(duz?'elle düzeltmede kalır':'yeni tabloya taşınır'),{kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m)=>{
    await fotoIlk(p);await kaydet(p);await tabloEkle(p,450);if(duz)await duzelt(p,'palm','palmm');await p.click('#cropreset');await okunan(p,'451 kcal');
    await kayitAcUI(p,'Deneme');const k=await kutu(p);ok(!/palmm/.test(k),m('kayıt elle düzeltmeyi kendiliğinden aldı'));
    ok(k.trim()===IC+'\n\n'+tablo(duz?450:451),m(duz?'kaydın metni değişti':'kayıt yeni tabloya taşınmadı'));
  });
  // e2: yalnız tablo satırı elle değişmişse ekrandaki ürün yine o kayıttır: kayıt yeni tabloya taşınır, ikinci kayıt açılmaz
  await durum('T2e2 kayıtta yalnız tablo değişti',{kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m)=>{
    await fotoIlk(p);await kaydet(p);await tabloEkle(p,450);await duzelt(p,'450 kcal','455 kcal');await p.click('#cropreset');await okunan(p,'451 kcal');
    await p.evaluate(()=>kayitAc());await p.locator('.kkayit:visible').first().waitFor();const n=await p.locator('.kkayit:visible').count();ok(n===1,m('kayıt listesinde '+n+' ürün'));
    await kayitAcUI(p,'Deneme');const k=await kutu(p);ok(k.trim()===IC+'\n\n'+tablo(451),m('kayıt yeni tabloya taşınmadı: '+k.slice(-170,-100)));
  });
  // T3. Metin elle düzeltilince "Okuma net değil" notu kalkar; sonradan okunan tablo onu geri getirmez. Tablonun kendi okuması net değilse not gelir
  const not=p=>p.locator('#sonuc .okunot').count();
  for(const [ad,ig,duz,tg,beklenen] of [['düzeltildi',.65,true,.95,0],['düzeltilmedi',.65,false,.95,1],['düzeltildi, tablo net değil',.65,true,.65,1],['içerik net, tablo net değil',.95,false,.65,1]])
    for(const cerceve of [false,true])await durum('T3 '+ad+(cerceve?', çerçeve':', okuma sürerken'),{kopru:{metinOku:cerceve?[oku(IC,ig),oku(tablo(450),.95),oku(tablo(451),tg)]:[oku(IC,ig),asili(oku(tablo(451),tg))]}},async(p,m,w)=>{
      await icerik(p,'palm',w);ok(await not(p)===(ig<.9?1:0),m('ön koşul: içerik notu yanlış'));
      if(cerceve)await tabloEkle(p,450);else{await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'metinOku')}
      if(duz){await duzelt(p,'palm','palmm');ok(await not(p)===0,m('ön koşul: düzeltmede not kalkmadı'))}
      if(cerceve)await p.click('#cropreset');else await birak(p,'metinOku');
      await okunan(p,'451 kcal');const n=await not(p);ok(n===beklenen,m('"okuma net değil" notu '+n+' tane, beklenen '+beklenen));
    });
  // T3b. Bekleyen yeni tablo isteği (vazgeçme olayı gelmedi) varken içerik düzeltildi, ekrandaki tablonun çerçevesi değişti: not geri gelmez
  for(const duz of [true,false])await durum('T3b bekleyen istek'+(duz?'':', düzeltme yok'),{kopru:{tara:[FOTOLAR[0],FOTOLAR[1],asili(FOTOLAR[2])],metinOku:[oku(IC,.65),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);ok(await not(p)===1,m('ön koşul: içerik notu yok'));await tabloDugme(p,'Tablonun fotoğrafını yeniden çek');await bekliyor(p,'tara');
    if(duz){await duzelt(p,'palm','palmm');ok(await not(p)===0,m('ön koşul: düzeltmede not kalkmadı'))}
    await p.click('#cropreset');await okunan(p,'451 kcal');const n=await not(p);ok(n===(duz?0:1),m('"okuma net değil" notu '+n+' tane'));
  });
  // T4. Ters sırada içerik katkısının metni yalnız içeriktir; ad araması sürerken tablo eklenmiş olsa da
  for(const izin of IZIN){const [s,b]=bekleten();await durum('T4 aramada eklenen tablo'+ek(izin),{izin,urunBekle:s,kopru:{metinOku:[oku(IC,.95),asili(oku(tablo(450),.95))]}},async(p,m,w)=>{
    await fotoIlk(p);await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'metinOku');await eslestirBasla(p);
    await birak(p,'metinOku');await okunan(p,'450 kcal');await yanitla(p,b);if(!await acik(p,m,w,izin))return;tablosuz(w,m);await tabloGitti(w,m,450);
  })}
  // KATKI-1. Tabloya "Hayır" denmiş üründe teşekkür kartı tablo fotoğrafına çağırmaz (ikizi: 18_kural1_tablo.js "B6 kontrol, tablo yok")
  await durum('KATKI-1 hayır denen tablo',{kopru:{metinOku:[oku(COK+', şeker\n'+tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'450 kcal',w);ok(await yazili(p,TABLOSORU)&&!await yazili(p,URUNSORU,300),m('ön koşul: yalnız tablo sorusu çıkmadı'));await kart(p,'Hayır').first().click();
    await cizim(p,()=>gir(p,IC));ok(await yazili(p,URUNSORU),m('içerik sorulmadı'));if(!await acik(p,m,w,''))return;await p.waitForSelector('#sonuc .tesekkur');
    ok(!IPUCU.test(await p.textContent('#sonuc .tesekkur')),m('"Hayır" denen tablonun fotoğrafı istendi'));
  });
  // KATKI-2. Yazma sürerken gelen ad araması yanıtı katkıyı yarım metinle göndermez; yazma bitince son metinle bir kez gider. Saat testin elinde
  {const [s,b]=bekleten();await durum('KATKI-2 yazarken gelen yanıt',{izin:'evet',urunBekle:s,kopru:{metinOku:[oku(IC,.95)]}},async(p,m,w)=>{
    await fotoIlk(p);await eslestirBasla(p);const t0=await p.evaluate(()=>Date.now());await p.clock.install({time:t0});await p.clock.pauseAt(t0+60000);
    const yaz=(x,y)=>p.evaluate(([x,y])=>{const e=document.getElementById('metin');e.value=e.value.replace(x,y);e.dispatchEvent(new InputEvent('input',{inputType:'insertText'}))},[x,y]);await yaz('palm','palmm');await yanitla(p,b);
    let islendi=false;for(let i=0;i<200&&!islendi;i++)islendi=await p.evaluate(()=>/eşleştirildi/.test(ST.textContent));
    /* yanıt işlendiyse durum yazısı değişmiştir; ürün yazmanın bitmesini bekleyip geç de yazabilir: ön koşul değil */await yaz('palmm','palmmm');await p.clock.runFor(700);await p.clock.resume();
    ok(await nodeda(()=>giden(w,'/urun').length>0),m('içerik gitmedi'));await nodeda(()=>giden(w,'/urun').length>1,800);
    const g=giden(w,'/urun').map(x=>(x.govde.metin.match(/palm+/)||[''])[0]);ok(g.length===1&&g[0]==='palmmm',m('son metinle bir kez gitmedi: '+JSON.stringify(g)));
  })}
  // B1 (form). Form açıkken aynı fotoğrafın doğrulanmış yeniden okuması aynı metinle biterse formdan kaydedilen değer katkıya gider
  // (başka ürün geldiyse gitmez: 18_kural1_koken.js "Sözleşme f ürün değişti")
  for(const izin of IZIN)await durum('Form açıkken aynı metin yeniden okundu'+ek(izin),{izin,kopru:{metinOku:[oku(IC+'\n'+tablo(450),.95),asili(oku(IC+'\n'+tablo(450),.95))]}},async(p,m,w)=>{
    await icerik(p,'450 kcal',w);await p.click('#cropreset');await bekliyor(p,'metinOku');
    await tabloDugme(p,'Değerleri kontrol et ve düzelt');await p.locator('.bform input[data-alan=kcal]').fill('460');
    w.okuma++;await cizim(p,()=>birak(p,'metinOku'));await formKaydet(p,460);
    if(!izin){const s=await yazili(p,SORU);ok(s,m('katkı sorulmadı'));if(s)await kart(p,'Kaydet').first().click()}
    await tabloGitti(w,m,460);
  });
  // G1. İçerik katkısının metni tablo fotoğraflarının metnini taşımaz: ikinci tablo fotoğrafı eklenip yeniden okununca da (farklı ya da aynı metinle)
  for(const son of [451,450])for(const izin of IZIN)await durum('G1 iki tablo fotoğrafı, yeniden okuma '+son+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),oku(EK,.95),oku(tablo(450),.95),oku(tablo(son),.95)]}},async(p,m,w)=>{
    await ilkIcerik(p,m,w,izin);await tabloDugme(p,'Tablonun fotoğrafını çek');await okunan(p,'Zortbulus');await tabloEkle(p,450);
    ok(await kutu(p)===[IC,EK,tablo(450)].join('\n\n'),m('ön koşul: kutu içerik + ek + tablo değil'));await cizim(p,()=>p.click('#cropreset'));await okunan(p,son+' kcal');
    if(!izin){if(!await acik(p,m,w,izin))return;ok(giden(w,'/urun')[0].govde.metin===IC,m('/urun metni yalnız içerik değil: '+giden(w,'/urun')[0].govde.metin.slice(0,160)))}
    await tabloGitti(w,m,son);if(izin)ok(!await nodeda(()=>giden(w,'/urun').length>0,800),m('içerik ikinci kez gitti'));
  });
  // Z2 ikizleri: tablonun bir kısmı silinmişse yeni okuma yerine geçer; içerikle tablo arasına yazılan satır içeriktir, korunur. İkisinde de form gelmez
  const ikiz=(ad,yap,bekle)=>durum('Z2 ikiz '+ad,{kopru:{metinOku:[oku(IC2,.95),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
      await icerik(p,'palm',w);await tabloEkle(p,450);const o=await kutu(p),k=yap(o);ok(k!==o,m('ön koşul: metin değişmedi'));await cizim(p,()=>gir(p,k));await cizim(p,()=>p.click('#cropreset'));
      const y=(await kutu(p)).split('\n').map(x=>x.trim()).filter(Boolean);ok(JSON.stringify(y)===JSON.stringify(bekle),m('kutu beklenen değil: '+JSON.stringify(y).slice(0,260)));
      ok(await p.evaluate(()=>document.getElementById('sheet').hidden),m('form açıldı'));if(bekle.length===3)ok(/süt/i.test(await p.textContent('#sonuc')),m('süt uyarısı kalktı'));
    });
  await ikiz('tablonun sonu silindi',k=>k.replace(', Protein 6 g, Tuz 0,5 g',''),[IC2,tablo(451)]);
  // Z2-katkı: tablo kısmına sözcük yazılmışsa içerik katkısının metni kutunun tamamıdır, yazılan madde katkıdan düşmez
  await durum('Z2-katkı sözcük yazıldı',{kopru:{metinOku:[oku(IC2,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);const k=await kutu(p)+'\nsüt';await cizim(p,()=>gir(p,k));
    if(await acik(p,m,w,''))ok(giden(w,'/urun')[0].govde.metin.trim()===k,m('/urun metni kutunun tamamı değil: '+giden(w,'/urun')[0].govde.metin.slice(-120)));
  });
  // Z2. Aynı tablo fotoğrafının yeniden okuması kullanıcının yazdığı hiçbir sözcüğü silmez: tablo kısmına sözcük yazılmışsa kutu değişmez, değerler formda gelir
  const sonuctaVar=(p,s)=>p.evaluate(s=>document.getElementById('sonuc').textContent.toLocaleLowerCase('tr').includes(s),s);
  const YAZILAN=[['alt satıra süt',k=>k+'\nsüt','süt'],['satır sonuna süt',k=>k+' süt','süt'],['tablonun içine fındık',k=>k.replace('Yağ 20 g,','Yağ 20 g, fındık,'),'fındık'],['tabloda geçen sözcük alta',k=>k+'\nYağ']];
  for(const [ad,yap,madde] of YAZILAN)await durum('Z2 '+ad,{kopru:{metinOku:[oku(IC2,.95),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);if(madde)ok(!await sonuctaVar(p,madde),m('ön koşul: madde yazılmadan önce de sonuçta'));
    const k=yap(await kutu(p));await cizim(p,()=>gir(p,k));if(madde)ok(await sonuctaVar(p,madde),m('ön koşul: yazılan madde sonuçta yok'));
    await p.click('#cropreset');ok(await formda(p,451),m('okunan değerler formda gelmedi'));ok(await kutu(p)===k,m('kutu değişti: '+(await kutu(p)).slice(-170)));
    if(madde)ok(await sonuctaVar(p,madde),m('yazılan maddenin uyarısı kalktı'));
  });
  // Köken: doğrulanmamış tablo, sözcük kutuda kaldığı için kapalı kalır; ikisi de doğrulanmışsa formdan kaydedilen tablo gider
  for(const guven of [.65,.95])for(const izin of IZIN)await durum('Z2 köken '+guven+ek(izin),{izin,kopru:{metinOku:[oku(IC2,.95),oku(tablo(450),guven),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await ilkIcerik(p,m,w,izin);await tabloEkle(p,450);const k=await kutu(p)+'\nsüt';await cizim(p,()=>gir(p,k));
    await p.click('#cropreset');const f=await formda(p,451);ok(f,m('okunan değerler formda gelmedi'));if(f)await formKaydet(p,451);
    if(guven<.9)return kapali(p,m,w);if(izin||await acik(p,m,w,izin))await tabloGitti(w,m,451);
  });
  await ikiz('araya satır yazıldı',k=>k.replace(IC2,IC2+'\nsüt'),[IC2,'süt',tablo(451)]);
  // Z2-katkı. Tablo kısmında yalnız sayı düzeltildiyse içerik katkısı tablosuz kalır, yanıtlanmamış içerik sorusu yerindedir
  await durum('Z2-katkı yalnız sayı düzeltildi',{kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);await duzelt(p,'450 kcal','455 kcal');ok(await yazili(p,URUNSORU),m('içerik sorusu yerinde değil'));
    if(await acik(p,m,w,''))ok(giden(w,'/urun')[0].govde.metin===IC,m('/urun metni yalnız içerik değil: '+giden(w,'/urun')[0].govde.metin.slice(0,160)));
  });
  // Z3. Yazma sürerken (bekleme dolmadan) çizilen sonuç içerik katkısını kurmaz: yarım metin gitmez, sorulmaz; bekleme dolunca tamamlanmış metin bir kez. Saat donuk
  const yokla=async(p,f,a,ms)=>{const son=Date.now()+(ms||8000);do{if(await p.evaluate(f,a))return true;await new Promise(r=>setTimeout(r,40))}while(Date.now()<son);return false};   // donuk saatte waitForFunction ilerlemez
  const soruSay=([s,f])=>[...document.querySelectorAll('#sonuc .bkaynak')].filter(e=>new RegExp(s,f).test(e.textContent)).length,SR=[SORU.source,SORU.flags];
  for(const [yaz,izin] of [[true,'evet'],[true,''],[false,'evet']]){const [s,b]=bekleten();await durum('Z3 '+(yaz?'yazarken gelen tablo':'yazma yok')+ek(izin),{izin,urunBekle:s,kopru:{metinOku:[oku(IC,.95),asili(oku(tablo(450),.95))]}},async(p,m,w)=>{
    const degis=(x,y)=>p.evaluate(([x,y])=>{const e=document.getElementById('metin');e.value=e.value.replace(x,y);e.dispatchEvent(new InputEvent('input',{inputType:'insertText'}))},[x,y]);
    await fotoIlk(p);await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'metinOku');await eslestirBasla(p);
    const t0=await p.evaluate(()=>Date.now());await p.clock.install({time:t0});await p.clock.pauseAt(t0+60000);
    if(yaz)await degis('palm yağı','pal yağı');await birak(p,'metinOku');ok(await yokla(p,()=>/450 kcal/.test(document.getElementById('metin').value)),m('tablo kutuya eklenmedi'));
    if(!yaz){ok(await nodeda(()=>giden(w,'/urun').length>0),m('içerik gitmedi'));if(giden(w,'/urun').length)ok(giden(w,'/urun')[0].govde.metin===IC,m('/urun metni özgün içerik değil: '+giden(w,'/urun')[0].govde.metin.slice(0,120)))
      return b()}
    if(izin)ok(!await nodeda(()=>giden(w,'/urun').length>0,1000),m('yarım metin gitti: '+giden(w,'/urun').map(x=>x.govde.metin.slice(0,60))));
    else ok(!await yokla(p,([s,f])=>new RegExp(s,f).test(document.getElementById('sonuc').textContent),SR,1000),m('yazarken katkı sorusu çizildi'));
    await degis('pal yağı','palmiye yağı');await p.clock.runFor(700);await p.clock.resume();
    if(!izin){ok(await yokla(p,([s,f])=>new RegExp(s,f).test(document.getElementById('sonuc').textContent),SR),m('yazma bitince soru çıkmadı'));const n=await p.evaluate(soruSay,SR);ok(n===1,m('katkı sorusu '+n+' tane'));
      if(!n)return;await kart(p,'Kaydet').first().click()}
    ok(await nodeda(()=>giden(w,'/urun').length>0),m('tamamlanmış içerik gitmedi'));await yanitla(p,b);await nodeda(()=>giden(w,'/urun').length>1,800);
    const g=giden(w,'/urun').map(x=>x.govde.metin);ok(g.length===1&&g[0]===IC.replace('palm','palmiye'),m('tamamlanmış içerik (tablosuz) bir kez gitmedi: '+JSON.stringify(g.map(x=>x.slice(0,110)))));
    if(!izin)await tabloGitti(w,m,450);
  })}

  suzgecDenetle();
};
