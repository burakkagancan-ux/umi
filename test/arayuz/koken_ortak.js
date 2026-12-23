// Kural 1 köken testlerinin ortak kurulumu (18_kural1_koken.js, 18_kural1_kirma.js): sahte yerel köprü, sahte Worker ve kullanıcı adımları.
// Yalnız davranışa bakar (ekran, ağ günlüğü, sayfa hatası); iç değişken okumaz, yazmaz. Grup dosyası değildir, tek başına koşmaz.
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

const kur=({br,B,opt,ok})=>{
  // o.kopru: yerel köprü taklidi (ad başına sırayla yanıt, sayaç sayfa değişince sürer; asili: window.__birak[ad]() ile bırakılır; red: hata; null: yöntem yok)
  // o.post, o.besin: POST /urun ve /besin yanıt kodları (sırayla, son yinelenir; söz: çözülünce, değeri kod ya da 200); o.google: okuma yanıtları (metin, hata kodu ya da 0: ağ yok);
  // o.urun: GET /urun yanıtı (bulunan ürün); o.off: GET /off yanıtı (ürün adı buradan gelir); o.topluluk: GET /topluluk yanıtı; o.urunBekle: o yanıtı bekleten söz; o.ilk: sayfa betiklerinden önce localStorage'a yazılanlar
  // w.gov: giden katkı istekleri {yol, govde}; w.diger: öteki POST'ların yolları (/aranan, /katki)
  // KOKEN_DURUM (düzenli ifade, durum adına uygulanır): yalnız eşleşen durumlar koşar; hiçbiri eşleşmezse dosya düşer (suzgecDenetle, dosya sonunda)
  const suzgec=process.env.KOKEN_DURUM?new RegExp(process.env.KOKEN_DURUM):null;let kosan=0;
  const suzgecDenetle=()=>{if(suzgec)ok(kosan>0,'KOKEN_DURUM hiçbir durumla eşleşmedi: '+suzgec)};
  // Her durumun sonunda: aynı ürün ekrandayken (w.okuma: barkod okutma sayısı) kaydedilmiş (2xx) bir gövde ikinci kez gitmemiş olmalı
  const iki=(w,ad)=>{const g={};w.gov.forEach(x=>{const k=x.okuma+x.yol+JSON.stringify(x.govde);ok(!g[k],ad+': aynı gövde iki kez gitti: '+x.yol);if(x.kod<300)g[k]=true})};
  const durum=async(ad,o,fn)=>{
    if(suzgec&&!suzgec.test(ad))return;
    kosan++;
    const ctx=await br.newContext({...opt,serviceWorkers:'block',reducedMotion:'reduce'}),errs=[],w={gov:[],bas:0,diger:[],okuma:0},say={};const sira=(ad,l)=>l[Math.min((say[ad]=(say[ad]||0)+1)-1,l.length-1)];
    await ctx.addInitScript(K=>{const P={},say=ad=>{const k='__say_'+ad,i=+(sessionStorage.getItem(k)||0)+1;sessionStorage.setItem(k,i);return i};window.__birak={};
      Object.keys(K).forEach(ad=>{if(K[ad])P[ad]=async()=>{const l=K[ad],i=say(ad),x=l[Math.min(i-1,l.length-1)];
        await new Promise(r=>setTimeout(r,30));if(x.asili)await new Promise(r=>{window.__birak[ad]=r});
        if(x.red)throw Object.assign(new Error(x.red),{code:x.red});return x.ver}});
      window.Capacitor={isNativePlatform:()=>true,convertFileSrc:y=>location.origin+'/__yerel__'+y,Plugins:{YerelOku:P}}},
      {durum:[{ver:{tarayici:true,secici:true}}],isit:[{ver:{saglam:true}}],barkodOku:[{ver:{kodlar:[]}}],tara:FOTOLAR,sec:FOTOLAR,ayarlar:[{ver:{}}],...o.kopru});
    if(o.ilk)await ctx.addInitScript(x=>Object.keys(x).forEach(k=>{if(localStorage.getItem(k)==null)localStorage.setItem(k,x[k])}),o.ilk);
    const p=await newPage(ctx);watch(p,errs);
    await p.route(/\/__yerel__\//,r=>r.fulfill({status:200,contentType:'image/png',body:FOTO}));
    await p.route('**/*workers.dev/**',async r=>{const q=r.request(),y=new URL(q.url()).pathname,m=q.method();
      if(m==='OPTIONS')return r.fulfill({status:204,headers:CORS});
      let d=200,g=m==='GET'?(o.urun&&y==='/urun/'+KOD?o.urun:o.off&&y==='/off/'+KOD?o.off:o.topluluk&&y==='/topluluk'?o.topluluk:{bulundu:false}):{ok:true,n:1};
      if(m==='POST'&&y==='/'){const x=o.google?sira('google',o.google):IC;if(x===0)return r.abort('failed').catch(()=>{});if(typeof x==='number'){d=x;g={error:'hata'}}else g={text:x}}
      else if(m==='POST'&&KATKI.test(y)){const x={yol:y,govde:JSON.parse(q.postData()||'{}'),okuma:w.okuma};w.gov.push(x);
        const l=y==='/urun'?o.post:o.besin;if(l){d=sira(y,l);if(typeof d!=='number')d=await d||200}x.kod=d}
      else if(m==='POST')w.diger.push(y);
      if(m==='GET'&&y==='/urun/'+KOD&&o.urunBekle)await o.urunBekle;
      return r.fulfill({status:d,contentType:'application/json',headers:CORS,body:JSON.stringify(g)}).catch(()=>{})});
    const hazir=()=>p.waitForFunction(()=>typeof IDX!=='undefined'&&!!IDX&&!document.getElementById('m-koz').disabled&&!!YEREL.yetenek,null,{timeout:20000});
    try{await p.goto(B+'ocr.html');if(o.izin)await izinVer(p);await hazir();await fn(p,m=>ad+': '+m,w,hazir);iki(w,ad);ok(!errs.filter(e=>!/503|ERR_FAILED/.test(e)).length,ad+': sayfa hatası: '+errs.join(' | '))}
    catch(e){ok(false,ad+' durdu: '+e.message.split('\n')[0])}finally{await ctx.close()}};

  // ---------- Yardımcılar ----------
  const izinVer=p=>p.evaluate(()=>localStorage.setItem('barkod_katki','evet'));
  const sonuc=p=>p.waitForSelector('#sonuc .resbar',{timeout:15000});
  const kutu=p=>p.inputValue('#metin');
  // Koşul ms içinde gerçekleşti mi (olumsuz iddia: beklenen süre boyunca hiç görülmedi)
  const gorulur=(p,f,a,ms)=>p.waitForFunction(f,a,{timeout:ms||8000}).then(()=>true,()=>false);
  const nodeda=async(f,ms)=>{const son=Date.now()+(ms||8000);while(!f()){if(Date.now()>son)return false;await new Promise(r=>setTimeout(r,40))}return true};
  const yazili=(p,re,ms)=>gorulur(p,([s,f])=>new RegExp(s,f).test(document.getElementById('sonuc').textContent),[re.source,re.flags],ms);
  const giden=(w,yol)=>w.gov.slice(w.bas).filter(x=>!yol||x.yol===yol);
  const dilim=w=>{w.bas=w.gov.length};   // bundan sonra giden() yalnız yeni istekleri verir; kanıt (w.gov) silinmez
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
  const icerik=async(p,m,w)=>{if(w)w.okuma++;await p.evaluate(k=>barkodIsle(k),KOD);await kart(p,'İçerik listesini fotoğrafla').click();await okunan(p,m||'palm')};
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
    const g=await nodeda(()=>giden(w,'/urun').length>0);ok(g,m((ad||'')+'içerik katkıya gitmedi'));if(!g)return g;
    // İkinci isteğin gelebileceği kadar izlenir; gövde bu barkodun ve boş değil
    const cok=await nodeda(()=>giden(w,'/urun').length>1,500);ok(!cok,m((ad||'')+'içerik '+giden(w,'/urun').length+' kez gitti'));
    ok(giden(w).every(x=>x.govde.kod===KOD)&&!!giden(w,'/urun')[0].govde.metin,m((ad||'')+'giden gövde bozuk: '+JSON.stringify(giden(w).map(x=>x.govde)).slice(0,200)));return g};
  async function eslestir(p){await p.click('#sonuc .beslestir button');await p.locator('form.belle input').fill(KOD);await p.locator('form.belle button').click();
    await p.waitForFunction(()=>/barkoduyla eşleştirildi/.test(document.getElementById('sonuc').textContent))}
  // Kontrol: besin tablosu (kcal k) gider; tercih yoksa ve soru varsa "Kaydet"le
  const acikBesin=async(p,m,w,izin,k)=>{if(!izin){const s=await yazili(p,SORU);ok(s,m('tablo sorulmadı'));if(!s)return false;await kart(p,'Kaydet').first().click()}
    const g=await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===k));ok(g,m('besin tablosu ('+k+') katkıya gitmedi'));if(g)ok(!await nodeda(()=>giden(w,'/besin').filter(x=>kcal(x)===k).length>1,500),m('besin tablosu ('+k+') iki kez gitti'));return g};
  return {suzgecDenetle,durum,izinVer,sonuc,kutu,gorulur,nodeda,yazili,giden,dilim,kcal,kart,cizim,gir,duzelt,bosalt,yapistir,tur,donus,okunan,icerik,tabloDugme,tabloEkle,tabloYeniden,formKaydet,kirp,kaydet,kayitAcUI,eslestir,kapali,acik,acikBesin};
};
module.exports={kur,KOD,IC,BASKA,tablo,FOTOLAR,oku,satirli,ADRES,COK,SORU,HATA,IZIN,ek};
