// Arayüz testi, 18. grup: kural 1 köken senaryoları (22.12.2026). Doğrulanmamış okuma (orta güven ya da "doğrulanamadı") topluluk veritabanına
// gönderilmez ve sorulmaz: köken ürüne bağlıdır, metne değil; ürün ekrandayken ne yapılırsa yapılsın kapalı kalır. Yalnız davranışa bakılır
// (ekran, ağ günlüğü, sayfa hatası); iç değişken okunmaz. Her sızıntının yanında aynı adımların doğrulanmış okumayla katkıya gittiği denetlenir.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const {newPage,watch}=require('./ortak.js');
const {pngBoyut}=require('../kabul/_okuma_ortak.js');
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const KOD='8699999123450',FOTO=pngBoyut(1200,1600);
const IC='İçindekiler: Buğday unu, şeker, palm yağı, süt tozu, emülgatör (E322).',BASKA='İçindekiler: Şeker, fındık, kakao yağı, süt tozu.';
const tablo=kcal=>'Besin değerleri 100 g için: Enerji '+kcal+' kcal, Yağ 20 g, Doymuş yağ 8 g, Karbonhidrat 60 g, Şekerler 30 g, Protein 6 g, Tuz 0,5 g';
const foto=n=>({ver:{yol:'/f'+n+'.png',kaynak:'f'+n,boyut:[1200,1600],sure:200}}),FOTOLAR=[1,2,3,4].map(foto);
const oku=(text,guven,kutu)=>({ver:{text,guven,kutu:kutu||[],kutu_surum:1,boyut:[1200,1600]}});
// Satırların sözcük kutuları (blok başına bir satır): kırpma önerisi için
const kutular=satirlar=>{const k=[];satirlar.forEach((m,b)=>{let x=10;const y=10+b*190,ws=m.split(' ');
  ws.forEach((w,i)=>{const g=10*w.length;k.push([w,x,y,x+g,y,x+g,y+20,x,y+20,b,i===ws.length-1?1:0]);x+=g+8})});return k};
const satirli=(l,guven)=>oku(l.join('\n'),guven,kutular(l));
const ADRES='Üretici: Örnek Gıda Sanayi ve Ticaret Limited Şirketi Atatürk Caddesi No 12';
const COK='Qwbir, Qwiki, Qwuc, Qwdort, Qwbes, Qwalti, Qwyedi, Qwsekiz, Qwdokuz, Qwon';
const SORU=/Bu ürünün (içeriğini|besin tablosunu) başka kullanıcılar için kaydedelim mi\?/,HATA=/gönderilemedi|kaydedilemedi/i;
const KATKI=/^\/(urun|besin)$/,IZIN=['','evet'];
const ek=izin=>izin?', her zaman kaydet':'';

module.exports=async({br,B,opt,ok})=>{
  // o.kopru: yerel köprü taklidi (ad başına sırayla yanıt, sayaç sayfa değişince sürer; asili: window.__birak[ad]() ile bırakılır; red: hata; null: yöntem yok)
  // o.post: POST /urun yanıt kodları (sırayla, son yinelenir; söz: çözülünce 200); w.gov: giden katkı istekleri {yol, govde}
  const durum=async(ad,o,fn)=>{
    const ctx=await br.newContext({...opt,serviceWorkers:'block',reducedMotion:'reduce'}),errs=[],w={gov:[]};let n=0;
    await ctx.addInitScript(K=>{const P={},say=ad=>{const k='__say_'+ad,i=+(sessionStorage.getItem(k)||0)+1;sessionStorage.setItem(k,i);return i};window.__birak={};
      Object.keys(K).forEach(ad=>{if(K[ad])P[ad]=async()=>{const l=K[ad],i=say(ad),x=l[Math.min(i-1,l.length-1)];
        await new Promise(r=>setTimeout(r,30));if(x.asili)await new Promise(r=>{window.__birak[ad]=r});
        if(x.red)throw Object.assign(new Error(x.red),{code:x.red});return x.ver}});
      window.Capacitor={isNativePlatform:()=>true,convertFileSrc:y=>location.origin+'/__yerel__'+y,Plugins:{YerelOku:P}}},
      {durum:[{ver:{tarayici:true,secici:true}}],isit:[{ver:{saglam:true}}],barkodOku:[{ver:{kodlar:[]}}],tara:FOTOLAR,sec:FOTOLAR,ayarlar:[{ver:{}}],...o.kopru});
    const p=await newPage(ctx);watch(p,errs);
    await p.route(/\/__yerel__\//,r=>r.fulfill({status:200,contentType:'image/png',body:FOTO}));
    await p.route('**/*workers.dev/**',async r=>{const q=r.request(),y=new URL(q.url()).pathname,m=q.method();
      if(m==='OPTIONS')return r.fulfill({status:204,headers:CORS});
      let d=200,g=m==='GET'?{bulundu:false}:y==='/'?{text:IC}:{ok:true,n:1};
      if(m==='POST'&&KATKI.test(y)){w.gov.push({yol:y,govde:JSON.parse(q.postData()||'{}')});
        if(y==='/urun'&&o.post){d=o.post[Math.min(n++,o.post.length-1)];if(typeof d!=='number'){await d;d=200}}}
      return r.fulfill({status:d,contentType:'application/json',headers:CORS,body:JSON.stringify(g)}).catch(()=>{})});
    const hazir=()=>p.waitForFunction(()=>typeof IDX!=='undefined'&&!!IDX&&!document.getElementById('m-koz').disabled&&!!YEREL.yetenek,null,{timeout:20000});
    try{await p.goto(B+'ocr.html');if(o.izin)await izinVer(p);await hazir();await fn(p,m=>ad+': '+m,w,hazir);ok(!errs.filter(e=>!/503/.test(e)).length,ad+': sayfa hatası: '+errs.join(' | '))}
    catch(e){ok(false,ad+' durdu: '+e.message.split('\n')[0])}finally{await ctx.close()}};

  // ---------- Yardımcılar ----------
  const izinVer=p=>p.evaluate(()=>localStorage.setItem('barkod_katki','evet'));
  const sonuc=p=>p.waitForSelector('#sonuc .resbar',{timeout:15000});
  const kutu=p=>p.inputValue('#metin');
  // Koşul ms içinde gerçekleşti mi (olumsuz iddia: beklenen süre boyunca hiç görülmedi)
  const gorulur=(p,f,a,ms)=>p.waitForFunction(f,a,{timeout:ms||8000}).then(()=>true,()=>false);
  const nodeda=async(f,ms)=>{const son=Date.now()+(ms||8000);while(!f()){if(Date.now()>son)return false;await new Promise(r=>setTimeout(r,40))}return true};
  const yazili=(p,re,ms)=>gorulur(p,([s,f])=>new RegExp(s,f).test(document.getElementById('sonuc').textContent),[re.source,re.flags],ms);
  const giden=(w,yol)=>w.gov.filter(x=>!yol||x.yol===yol);
  const kcal=x=>x.govde.besin&&x.govde.besin.b&&x.govde.besin.b.kcal;
  const kart=(p,ad)=>p.locator('#sonuc .bkaynak').getByRole('button',{name:ad,exact:true});
  // Sonucun yeniden çizilmesini beklemek için önceki çizim işaretlenir
  const cizim=async(p,yap)=>{await p.evaluate(()=>{window.__c=document.querySelector('#sonuc .resbar')});await yap();
    await p.waitForFunction(()=>{const s=document.querySelector('#sonuc .resbar');return !!s&&s!==window.__c},null,{timeout:15000})};
  const gir=(p,m,tur)=>p.evaluate(([m,tur])=>{const e=document.getElementById('metin');e.value=m;e.dispatchEvent(new InputEvent('input',{inputType:tur}))},[m,tur||'insertText']);
  const duzelt=async(p,a,b)=>{const m=await kutu(p);await cizim(p,()=>gir(p,m.replace(a,b)));if(!(await kutu(p)).includes(b))throw new Error('ön koşul: düzeltme kutuda değil')};
  const bosalt=async p=>{await gir(p,'','deleteByCut');await p.waitForFunction(()=>!document.querySelector('#sonuc .resbar'))};
  const yapistir=async(p,m)=>{await gir(p,m,'insertFromPaste');await sonuc(p)};
  const tur=async p=>{await p.click('#m-koz');await p.waitForFunction(()=>document.getElementById('m-koz').getAttribute('aria-checked')==='true'&&!!document.getElementById('sonuc').firstElementChild&&!/yükleniyor/.test(document.getElementById('sonuc').textContent),null,{timeout:20000});await cizim(p,()=>p.click('#m-gida'))};
  const donus=async(p,hazir)=>{await p.goto(B+'ansiklopedi.html');await p.goto(B+'ocr.html');await hazir();await sonuc(p)};
  const okunan=(p,m)=>p.waitForFunction(x=>document.getElementById('metin').value.includes(x)&&!!document.querySelector('#sonuc .resbar'),m,{timeout:15000});
  // Bulunamayan barkodun kartından içerik fotoğrafı; m: kutuda beklenen metin parçası
  const icerik=async(p,m)=>{await p.evaluate(k=>barkodIsle(k),KOD);await kart(p,'İçerik listesini fotoğrafla').click();await okunan(p,m||'palm')};
  const tabloDugme=(p,ad)=>p.locator('#sonuc').getByRole('button',{name:ad,exact:true}).first().click();
  const tabloEkle=async(p,k)=>{await tabloDugme(p,'Tablonun fotoğrafını çek');await okunan(p,k+' kcal')};
  // Tablo yeniden çekilir: okunan değerler formda gelir
  const tabloYeniden=async(p,k)=>{await tabloDugme(p,'Tablonun fotoğrafını yeniden çek');await p.waitForFunction(x=>{const i=document.querySelector('.bform input[data-alan=kcal]');return !!i&&i.value===x},String(k))};
  const formKaydet=async(p,k)=>{await p.locator('.bform').getByRole('button',{name:'Kaydet',exact:true}).click();await p.waitForFunction(x=>document.getElementById('sheet').hidden&&document.querySelector('#sonuc .res.besin').textContent.includes(x),String(k))};
  const kirp=async p=>{await p.locator('#sonuc .kirponer button').click({timeout:8000});await p.waitForFunction(()=>!/Üretici|Qwbir/.test(document.getElementById('metin').value)&&!!document.querySelector('#sonuc .resbar'))};
  const kaydet=async p=>{await p.click('#sonuc .resbar .kayitb');await p.locator('#sheet .kform input').first().fill('Deneme');await p.locator('#sheet .kform').getByRole('button',{name:'Kaydet',exact:true}).click();await p.waitForFunction(()=>document.getElementById('sheet').hidden)};
  const kayitAcUI=async(p,ad)=>{await p.evaluate(()=>kayitAc());await p.locator('.kkayit:visible',{hasText:ad}).first().click();await cizim(p,()=>p.getByRole('button',{name:'Sonucu aç',exact:true}).click())};
  // Kural 1: soru çıkmaz, istek gitmez. Soru çıkmışsa "Kaydet"ine de basılır (gerçekten gidiyor mu)
  const kapali=async(p,m,w,ad)=>{const s=await yazili(p,SORU,1200);
    if(s){const k=kart(p,'Kaydet');if(await k.count()){await k.first().click();await nodeda(()=>giden(w).length>0,2000)}}
    ok(!s&&!giden(w).length,m((ad||'')+'doğrulanmamış okuma katkıya açık: soru '+(s?'var':'yok')+', giden '+JSON.stringify(giden(w).map(x=>x.yol))))};
  // Kontrol: katkı gider (tercih yoksa soruyla)
  const acik=async(p,m,w,izin,ad)=>{if(!izin){const s=await yazili(p,SORU);ok(s,m((ad||'')+'katkı sorulmadı'));if(!s)return false;await kart(p,'Kaydet').first().click()}
    const g=await nodeda(()=>giden(w,'/urun').length>0);ok(g,m((ad||'')+'içerik katkıya gitmedi'));return g};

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
  async function eslestir(p){await p.click('#sonuc .beslestir button');await p.locator('form.belle input').fill(KOD);await p.locator('form.belle button').click();
    await p.waitForFunction(()=>/barkoduyla eşleştirildi/.test(document.getElementById('sonuc').textContent))}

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
};
