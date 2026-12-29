// Arayüz testi, 18. grup: kayıt ve profil sağlamlığı (22.12.2026; INC-9, UX-09, ONYUZ-06). Kabul testinin (test/kabul/kayit_profil_saglam.js)
// bakmadığı köşeler: başka türden kayıt, Enter sonrası odak, düğme yerleşimi, yer açma, depo düzelince yazma, aile üyesi, uyarının yeri; bozma turu: sayfa değişimi, barkod bağı, yazım önerisi, odak.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const {watch:izle}=require('./ortak.js');
const watch=p=>{const e=[];izle(p,e);return e};
const depo=(p,a)=>p.evaluate(a=>JSON.parse(localStorage.getItem(a)||'null'),a);
const yaz=(p,metin)=>p.evaluate(m=>{document.getElementById('okunan').open=true;const t=document.getElementById('metin');t.value=m;t.dispatchEvent(new Event('input'))},metin);
const gecmis=p=>depo(p,'taramalar').then(a=>(a||[]).map(x=>x.mode+'|'+x.text));
const gecmisBekle=(p,m)=>p.waitForFunction(m=>JSON.parse(localStorage.getItem('taramalar')||'[]').some(x=>x.text===m),m);
const UYARI='#profil .profuyari';
const uyari=(p,s)=>p.evaluate(s=>{const u=document.querySelector(s);return u?u.textContent:null},s||UYARI);
// DOLU: 'hep' her yazım hata verir; sayı: "profil"+"aile"+"taramalar" toplamı bu uzunluğu aşınca hata (gerçek kota gibi)
const TUZAK=()=>{const asil=Storage.prototype.setItem;window.DOLU=null;
  Storage.prototype.setItem=function(k,v){
    if(window.DOLU==='hep')throw new DOMException('quota','QuotaExceededError');
    if(typeof window.DOLU==='number'){const n=['profil','aile','taramalar'].reduce((s,x)=>s+(x===k?String(v):this.getItem(x)||'').length,0);
      if(n>window.DOLU)throw new DOMException('quota','QuotaExceededError')}
    return asil.call(this,k,v)}};
const profilAc=async(p,B)=>{await p.goto(B+'ocr.html#profil');await p.waitForSelector('#pd-alerjen',{state:'attached'});
  await p.evaluate(()=>{document.getElementById('pd-alerjen').open=true})};
const isaretle=(p,i)=>p.locator('#pd-alerjen .pg input').nth(i).check();

module.exports=async({br,B,opt,ok})=>{
  // ---- G1: başka türden kayıt açılıp düzeltilince önceki tarama değişmez; düzeltme kendi kaydına gider
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    const A='İçindekiler: su, E100, tuz.',K='Aqua, Glycerin, Phenoxyethanol.',G='İçindekiler: su, E200, tuz.';
    await p.addInitScript(([K,G])=>{if(!localStorage.getItem('kayitli'))localStorage.setItem('kayitli',JSON.stringify([
      {id:'k1',t:1,u:1,mode:'koz',name:'Krem',note:'',text:K,oz:{u:0,d:0,top:[]}},{id:'k2',t:2,u:2,mode:'gida',name:'Gofret',note:'',text:G,oz:{u:0,d:0,top:[]}}]))},[K,G]);
    await p.goto(B+'ocr.html');await p.waitForFunction(()=>karsReady('gida'));
    await yaz(p,A);await gecmisBekle(p,A);
    // Aynı türden kayıt: A'nın üstüne yazılmaz
    await p.evaluate(()=>kayitSonuc(kayitGet('k2')));
    await p.waitForFunction(()=>MODE==='gida'&&document.querySelector('#sonuc .resbar .kayitb.on'));
    await yaz(p,G+' E330');await gecmisBekle(p,G+' E330');
    // Başka türden kayıt
    await p.evaluate(()=>kayitSonuc(kayitGet('k1')));
    await p.waitForFunction(()=>MODE==='koz'&&karsReady('koz')&&document.querySelector('#sonuc .resbar .kayitb.on'));
    await yaz(p,K+' Parfum.');await gecmisBekle(p,K+' Parfum.');
    let L=await gecmis(p);
    ok(L.length===3&&L.includes('gida|'+A)&&L.includes('koz|'+K+' Parfum.')&&L.includes('gida|'+G+' E330'),'G1: kayıttan açılan ürünler geçmişteki taramaları bozdu: '+JSON.stringify(L));
    // Aynı metinli tarama geçmişteyse düzeltme onu günceller (Son Okutulanlar'dan açmakla aynı), yeni satır açılmaz
    await p.evaluate(()=>{const a=JSON.parse(localStorage.getItem('taramalar'));a.push({id:'hB',t:5,mode:'gida',name:'Gofret',text:kayitGet('k2').text});localStorage.setItem('taramalar',JSON.stringify(a));kayitSonuc(kayitGet('k2'))});
    await p.waitForFunction(()=>MODE==='gida'&&document.querySelector('#sonuc .resbar .kayitb.on'));
    ok(await p.evaluate(()=>HCUR)==='hB','G1: aynı metinli geçmiş kaydı bulunmadı');
    await yaz(p,G+' E202');await gecmisBekle(p,G+' E202');L=await depo(p,'taramalar');
    ok(L.length===4&&L.find(x=>x.id==='hB').text===G+' E202'&&L.some(x=>x.text===A),'G1: düzeltme aynı kaydı güncellemedi: '+JSON.stringify(L.map(x=>x.id+'|'+x.text)));
    ok(!errs.length,'G1: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- G2: Enter formu yeniden açmaz; adsız Enter uyarır; Kaydet tam genişlik, uyarı üstünde, "Kaydı sil" ayrık (390 ve 320, iki tema)
  for(const [w,tema] of [[390,'acik'],[320,'koyu']]){
    const ctx=await br.newContext({...opt,viewport:{width:w,height:w===320?568:844}}),p=await ctx.newPage(),errs=watch(p);
    await p.addInitScript(t=>localStorage.setItem('tema',t),tema);
    await p.goto(B+'ocr.html');await p.waitForFunction(()=>karsReady('gida'));
    await yaz(p,'İçindekiler: su, E200, tuz.');await p.waitForSelector('#sonuc .resbar .kayitb');
    await p.click('#sonuc .resbar .kayitb');
    ok(await p.locator('.kform [role=alert]').textContent()==='','G2: uyarı baştan dolu');
    await p.press('.kform input[type=text]','Enter');
    ok(await p.locator('.kform [role=alert]').textContent()==='Ürüne bir ad verin.'&&await depo(p,'kayitli')===null,'G2: adsız Enter uyarmadı ya da kaydetti');
    const y=await p.evaluate(()=>{const f=document.querySelector('.kform'),r=s=>f.querySelector(s).getBoundingClientRect(),b=r(':scope>button:not(.alt)'),u=r('[role=alert]');
      return {f:f.getBoundingClientRect().width,b:b.width,ust:b.top,alt:u.bottom,yukseklik:u.height,renk:getComputedStyle(f.querySelector('[role=alert]')).color,mut:getComputedStyle(f.querySelector('.how')).color}});
    ok(Math.abs(y.f-y.b)<1.5,'G2 '+w+': Kaydet tam genişlik değil: '+JSON.stringify(y));
    ok(y.yukseklik>0&&y.alt<=y.ust&&y.renk!==y.mut,'G2 '+w+': uyarı düğmenin üstünde ve kendi renginde değil: '+JSON.stringify(y));
    await p.fill('.kform input[type=text]','Gofret');await p.press('.kform input[type=text]','Enter');
    await p.waitForSelector('#sonuc .resbar .kayitb.on');
    ok(await p.evaluate(()=>document.getElementById('sheet').hidden)&&(await depo(p,'kayitli')).length===1,'G2: Enter sonrası form kapalı ve tek kayıt değil');
    await p.click('#sonuc .resbar .kayitb');await p.waitForSelector('.kform .ksil');
    const s=await p.evaluate(()=>{const f=document.querySelector('.kform'),b=f.querySelector(':scope>button:not(.alt)').getBoundingClientRect(),d=f.querySelector('.ksil').getBoundingClientRect();return {ara:d.top-b.bottom,h:d.height}});
    ok(s.ara>=12&&s.h>=44,'G2 '+w+': "Kaydı sil" Kaydet\'ten ayrık değil ya da küçük: '+JSON.stringify(s));
    ok(!errs.length,'G2: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- G3: yer kalmayınca yalnız gerektiği kadar en eski tarama silinir, profil yazılır, silinen sayısı söylenir
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    await p.addInitScript(TUZAK);
    await p.goto(B+'ocr.html');
    await p.evaluate(()=>localStorage.setItem('taramalar',JSON.stringify(Array.from({length:10},(_,i)=>({id:'h'+i,t:100-i,mode:'gida',name:'T'+i,text:'su '.repeat(40)+i,oz:{u:0,d:0,top:[]}})))));
    await p.reload();await profilAc(p,B);
    await p.evaluate(()=>{window.DOLU=localStorage.getItem('taramalar').length+100});
    await isaretle(p,0);
    const kalan=(await depo(p,'taramalar')).map(x=>x.id),pr=await depo(p,'profil');
    ok(pr&&pr.al.length===1,'G3: yer açılıp profil yazılmadı: '+JSON.stringify(pr));
    ok(kalan.length>=7&&kalan.length<10&&kalan.every((x,i)=>x==='h'+i),'G3: yalnız en eski kayıtlar silinmeliydi, kalan: '+kalan);
    // Silinen tarama sayısı bilgi olarak söylenir, hata değil (kullanıcı kararı 28.12.2026)
    const g3=await p.evaluate(n=>{const u=document.querySelector('#profil .profuyari');return {yazi:u.textContent,bekle:t('profil.tarama_silindi',{n}),bilgi:u.classList.contains('bilgi')}},10-kalan.length);
    ok(g3.yazi===g3.bekle&&g3.bilgi,'G3: silinen tarama bilgisi yanlış: '+JSON.stringify(g3));
    ok(!errs.length,'G3: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- G4: yer açmak yetmezse geçmiş geri konur; seçimler profil yeniden yüklense de durur; depo düzelince hepsi yazılır, uyarı kalkar
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    await p.addInitScript(TUZAK);
    await p.goto(B+'ocr.html');
    await p.evaluate(()=>localStorage.setItem('taramalar',JSON.stringify([{id:'h1',t:2,mode:'gida',name:'T1',text:'su',oz:{u:0,d:0,top:[]}},{id:'h2',t:1,mode:'gida',name:'T2',text:'tuz',oz:{u:0,d:0,top:[]}}])));
    await p.reload();await profilAc(p,B);
    await p.evaluate(()=>{const g=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(window.PROFIL_YOK&&k==='profil')throw new DOMException('quota','QuotaExceededError');return g.call(this,k,v)};window.PROFIL_YOK=true});
    await isaretle(p,0);
    ok(!!await uyari(p),'G4: uyarı yok');
    ok((await depo(p,'taramalar')).length===2,'G4: profil yine yazılamadığı hâlde geçmiş silindi');
    // Uyarı, sayfa kaydırılmışken de ekranda
    await p.locator('#profil .pset').scrollIntoViewIfNeeded();await p.locator('#pd-alerjen .pg input').last().scrollIntoViewIfNeeded();
    const yer=await p.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return {ust:r.top,alt:r.bottom,h:innerHeight,y:scrollY}},UYARI);
    ok(yer.ust>=0&&yer.alt<=yer.h&&yer.y>0,'G4: uyarı kaydırılınca ekran dışında: '+JSON.stringify(yer));
    await p.evaluate(()=>aileDegisti());   // Premium açılıp kapanması, profil değişimi
    ok(await p.evaluate(()=>PROF.al.length)===1&&!!await uyari(p),'G4: Profilim yeniden çizilince seçim ya da uyarı kayboldu');
    await p.evaluate(()=>{window.PROFIL_YOK=false;location.hash=''});await p.evaluate(()=>{location.hash='#profil'});
    await p.waitForFunction(s=>document.querySelector(s).textContent==='',UYARI);
    ok(((await depo(p,'profil'))||{al:[]}).al.length===1,'G4: depo düzelince bekleyen seçim yazılmadı');
    ok(!errs.length,'G4: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- G5: aile üyesinin yazılamayan seçimi analizde de geçerli kalır, Ben'e karışmaz; depo düzelince üyeye yazılır
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    await p.addInitScript(TUZAK);await profilAc(p,B);
    await p.evaluate(()=>{window.DOLU='hep'});
    await p.click('.aileekle');await p.fill('.aileform input','Ayşe');await p.press('.aileform input','Enter');
    await p.waitForFunction(()=>PROF_KIM!=='ben');
    ok(!!await uyari(p),'G5: üye kaydedilemedi, uyarı yok');
    await p.evaluate(()=>{document.getElementById('pd-alerjen').open=true});
    await isaretle(p,0);await p.evaluate(()=>run());
    ok(await p.evaluate(()=>PROF_KIM!=='ben'&&PROF.al.length===1),'G5: yazılamayan üye seçimi analizde kayboldu');
    await p.evaluate(()=>{window.DOLU=null;document.getElementById('pd-alerjen').open=true});await isaretle(p,1);
    const a=await depo(p,'aile'),b=await depo(p,'profil');
    ok(a&&a.uyeler.length===1&&a.uyeler[0].p.al.length===2&&!(b&&b.al.length),'G5: seçimler üyeye yazılmadı ya da Ben\'e karıştı: '+JSON.stringify([a,b]));
    ok(await uyari(p)==='','G5: yazıldığı hâlde uyarı duruyor');
    ok(!errs.length,'G5: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- G6: ilk açılış kartındaki ("Kimin İçin") seçim yazılamazsa uyarı kartta görünür
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    await p.addInitScript(TUZAK);await p.goto(B+'ocr.html');await p.waitForSelector('#kimin .kiming button');
    await p.evaluate(()=>{window.DOLU='hep'});await p.locator('#kimin .kiming button').first().click();
    ok(await p.locator('#kimin .profuyari').isVisible()&&/kaydedilemedi/.test(await uyari(p,'#kimin .profuyari')),'G6: kartta uyarı yok');
    ok(!errs.length,'G6: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- G7 (bozma turu): yazılamayan seçim başka sayfaya (Ansiklopedi) geçip dönünce ve dil değişince (sayfa yenilenir) sessizce kaybolmaz; uyarı
  // "uygulama kapanınca silinir" der. Depo düzelince yazılır, bekleyen kopya kalmaz
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    // Yalnız cihaz deposu dolu (oturum deposunun kotası ayrı); çerez gezinmede korunur
    await p.addInitScript(()=>{const g=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&document.cookie.includes('dolu=1'))throw new DOMException('quota','QuotaExceededError');return g.call(this,k,v)}});
    await profilAc(p,B);await ctx.addCookies([{name:'dolu',value:'1',url:B}]);
    await isaretle(p,0);const al=await p.evaluate(()=>PROF.al.slice());
    await p.click('.tabbar a[data-tab="ansiklopedi"]');await p.waitForURL(/ansiklopedi/);await p.waitForFunction(()=>typeof prof==='function');
    ok(JSON.stringify(await p.evaluate(()=>(prof()||{}).al))===JSON.stringify(al),'G7: ansiklopedi yazılamamış seçimi görmüyor');
    await p.goto(B+'ocr.html');await p.waitForFunction(()=>karsReady('gida'));
    ok(JSON.stringify(await p.evaluate(()=>PROF.al))===JSON.stringify(al),'G7: sayfa değişince seçim sessizce kayboldu: '+JSON.stringify(await p.evaluate(()=>PROF.al)));
    await profilAc(p,B);
    ok(/kaydedilemedi/.test(await uyari(p)),'G7: dönünce uyarı yok');
    await ctx.clearCookies();await p.reload();
    await p.waitForFunction(()=>JSON.parse(localStorage.getItem('profil')||'{"al":[]}').al.length===1,null,{timeout:8000}).catch(()=>{});
    ok(((await depo(p,'profil'))||{al:[]}).al.length===1,'G7: depo düzelince açılışta yazılmadı');
    ok(await p.evaluate(()=>sessionStorage.getItem('prof_bekler'))===null,'G7: yazıldıktan sonra bekleyen kopya kaldı');
    ok(!errs.length,'G7: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- G8 (bozma turu): barkodla eşleşen fotoğraftan sonra kayıt ya da eski tarama açılınca o ürün önceki barkoda bağlanmaz (katkı önerilmez);
  // süren barkod araması da açılan kaydın ekranını ezmez
  for(const yol of ['kayit','son']){
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    const G='İçindekiler: su, E200, tuz, buğday unu.',KOD='8690000000005';
    await p.addInitScript(G=>{if(localStorage.getItem('kayitli'))return;localStorage.setItem('kayitli',JSON.stringify([{id:'k2',t:2,u:2,mode:'gida',name:'Gofret',note:'',text:G,oz:{u:0,d:0,top:[]}}]));
      localStorage.setItem('taramalar',JSON.stringify([{id:'h2',t:2,mode:'gida',name:'Gofret',text:G,oz:{u:0,d:0,top:[]}}]))},G);
    await p.goto(B+'ocr.html');await p.waitForFunction(()=>karsReady('gida'));
    const ac=()=>p.evaluate(y=>{if(y==='kayit')kayitSonuc(kayitGet('k2'));else sonAc(histGet('h2'))},yol);
    await p.evaluate(kod=>{BARKOD={kod,r:null,ad:'A ürünü',kat:[],metin:null,t:Date.now(),foto:false,katki:false};
      document.getElementById('metin').value='İçindekiler: su, E100, şeker, tuz.';HSCAN=HOCR=true;barkodFoto();run()},KOD);
    ok(await p.evaluate(()=>!!BARKOD&&/E100/.test(BARKOD.icerik)),'G8 '+yol+': ön koşul: fotoğraf barkodla eşleşmedi');
    await ac();await p.waitForFunction(()=>document.querySelector('#sonuc .resbar .kayitb.on'));
    const r=await p.evaluate(kod=>({b:BARKOD&&BARKOD.icerik,yazi:document.getElementById('sonuc').innerText.includes(kod)}),KOD);
    ok(!r.b&&!r.yazi,'G8 '+yol+': açılan ürünün içeriği önceki ürünün barkoduna bağlandı: '+JSON.stringify(r));
    // Yavaş arama: yanıt kayıt açıldıktan sonra gelir
    const m=await p.evaluate(async([y,kod])=>{let coz;window.barkodAra=()=>new Promise(r=>{coz=r});barkodIsle(kod);
      if(y==='kayit')kayitSonuc(kayitGet('k2'));else sonAc(histGet('h2'));
      coz({kod,ad:'C ürünü',tur:'gida',metin:{tr:'İçindekiler: su, E330.'}});await new Promise(r=>setTimeout(r,50));return document.getElementById('metin').value},[yol,KOD]);
    ok(m===G,'G8 '+yol+': geç gelen barkod yanıtı açılan kaydı ezdi: '+m);
    ok(!/aranıyor/.test(await p.locator('#st').textContent()),'G8 '+yol+': vazgeçilen aramanın "aranıyor" iletisi duruyor');
    ok(!errs.length,'G8 '+yol+': sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- G9 (bozma turu): yazım önerisini onaylayan Enter (Safari: isComposing false, keyCode 229) kaydetmez; kaydetme ve silme sonrası odak düğmede kalır
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    await p.goto(B+'ocr.html');await p.waitForFunction(()=>karsReady('gida'));
    await yaz(p,'İçindekiler: su, E200, tuz.');await p.click('#sonuc .resbar .kayitb');await p.fill('.kform input[type=text]','にほ');
    await p.evaluate(()=>document.querySelector('.kform input').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:229,which:229,bubbles:true,cancelable:true})));
    ok(await depo(p,'kayitli')===null,'G9: yazım önerisini onaylayan Enter kaydetti');
    const odak=()=>p.evaluate(()=>document.activeElement===document.querySelector('#sonuc .resbar .kayitb'));
    await p.press('.kform input[type=text]','Enter');await p.waitForSelector('#sonuc .resbar .kayitb.on');
    ok(await odak(),'G9: kaydedince odak düğmeden sayfanın başına düştü');
    await p.click('#sonuc .resbar .kayitb');p.once('dialog',d=>d.accept());await p.click('.kform .ksil');await p.waitForSelector('#sonuc .resbar .kayitb:not(.on)');
    ok(await odak(),'G9: silince odak düğmeden sayfanın başına düştü');
    // Form açılır açılmaz not kutusuna dokunulursa gecikmeli odak yazıyı ad kutusuna çekmez (yük altında not, adın sonuna yazılıyordu)
    ok(await p.evaluate(()=>{document.querySelector('#sonuc .resbar .kayitb').click();const n=document.querySelector('.kform textarea');n.focus();return new Promise(r=>setTimeout(()=>r(document.activeElement===n),200))}),'G9: gecikmeli odak not kutusundan ad kutusuna atladı');
    ok(!errs.length,'G9: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
};
