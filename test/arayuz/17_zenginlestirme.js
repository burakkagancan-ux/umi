// Arayüz testi, 17. grup: zenginleştirme (19.12.2026) bozma turunda kabul testlerinin kaçırdığı kuralların gerileme testi
// (belgeler/mimari/etiket_oku.md "Zenginleştirme").
// K1: "Kimin İçin" kartındaki seçim cihaza kaydedilir (yeniden yüklemede de seçili); kabul testi yalnız aynı sayfada bakıyordu.
// K2: Kaydedilenler'den açılan değişmiş ürün aynı oturumda listede artık "Değişti" sayılmaz (izleUnut).
// K3: Ekrandaki ürünün kendisi karışım kartına girmez: iki sınıflı (klor + amonyak) ürün kaydedilip yeniden açılınca kart yok.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const {watch:izle}=require('./ortak.js');
const watch=p=>{const e=[];izle(p,e);return e};
const depo=(p,a)=>p.evaluate(a=>JSON.parse(localStorage.getItem(a)||'null'),a);
const yaz=(p,metin)=>p.evaluate(m=>{const d=document.getElementById('okunan');d.open=true;const t=document.getElementById('metin');t.value=m;t.dispatchEvent(new Event('input'))},metin);
const kaydet=async(p,ad)=>{
  await p.waitForSelector('#sonuc .kayitb');await p.click('#sonuc .kayitb');
  await p.fill('.kform input[type=text]',ad);await p.click('.kform > button');
  await p.waitForFunction(ad=>(JSON.parse(localStorage.getItem('kayitli')||'[]')).some(k=>k.name===ad),ad);
};

module.exports=async({br,B,opt,ok})=>{
  // ---- K4 (bozma turu Y3): kozmetik kaydı kendi ürün tipiyle izlenir; tip seçimi sonra değişince "değişti" denmez
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    const KZ='Aqua, Glycerin, Phenoxyethanol, Methylchloroisothiazolinone, Methylisothiazolinone, Zinc Pyrithione.';
    await p.goto(B+'ocr.html');await p.click('[data-tur="koz"]');await p.waitForFunction(()=>typeof KIDX!=='undefined'&&KIDX);
    await yaz(p,KZ);await kaydet(p,'Krem');
    await p.evaluate(()=>localStorage.setItem('ktip','leave'));
    await p.goto(B+'ocr.html');await p.click('[data-tur="koz"]');await p.waitForFunction(()=>typeof KIDX!=='undefined'&&KIDX);
    await p.click('[data-tur="gida"]');
    const bil=await p.evaluate(()=>{const b=document.getElementById('izle');return b.hidden?'':b.textContent});
    ok(!bil,'K4: veri değişmedi, yalnız ürün tipi seçimi değişti; yine de bildirim: '+bil);
    ok(!errs.length,'K4: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- K5 (O5): Kaydedilenler'de değişen ürün silinip Etiket Oku'ya dönülünce bildirim sayısı güncel
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    await p.goto(B+'ocr.html');await p.waitForSelector('#metin',{state:'attached'});
    await p.evaluate(()=>localStorage.setItem('kayitli',JSON.stringify([
      {id:'k1',t:1,u:1,mode:'gida',name:'Bir',note:'',text:'İçindekiler: su, E102, tuz.',oz:{u:0,d:0,top:[]}},
      {id:'k2',t:2,u:2,mode:'gida',name:'Iki',note:'',text:'İçindekiler: su, E110, tuz.',oz:{u:0,d:0,top:[]}}])));
    await p.reload();await p.waitForSelector('#izle:not([hidden]) button');
    await p.click('#izle button');await p.waitForSelector('#kayit:not([hidden]) .kkayit');
    p.once('dialog',d=>d.accept());
    await p.click('#kayit .kkayit[data-k="k1"]');await p.waitForSelector('#sheet:not([hidden]) button');
    await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>b.textContent.trim()==='Sil').click());
    await p.waitForFunction(()=>JSON.parse(localStorage.getItem('kayitli')).length===1);
    await p.evaluate(()=>{if(!document.getElementById('sheet').hidden)closeSheet()});
    await p.click('#kayit .kback');
    const t=await p.textContent('#izle');
    ok(/1 üründe/.test(t),'K5: silindikten sonra bildirim sayısı eski: '+t);
    ok(!errs.length,'K5: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- K6 (D2): "Tamam"dan sonra odak sayfada kalır (BODY'ye düşmez); "Alerjim var"dan sonra Alerjenler satırında
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    await p.goto(B+'ocr.html');await p.waitForSelector('#kimin .kimintm');
    await p.focus('#kimin .kimintm');await p.keyboard.press('Enter');
    const od=await p.evaluate(()=>document.activeElement&&document.activeElement.tagName);
    ok(od&&od!=='BODY','K6: "Tamam"dan sonra odak BODY\'ye düştü');
    await ctx.close();
    const ctx2=await br.newContext(opt),p2=await ctx2.newPage();
    await p2.goto(B+'ocr.html');await p2.waitForSelector('#kimin .kiminal');
    await p2.focus('#kimin .kiminal');await p2.keyboard.press('Enter');
    await p2.waitForFunction(()=>document.getElementById('pd-alerjen')&&document.getElementById('pd-alerjen').open);
    const od2=await p2.evaluate(()=>!!document.activeElement.closest('#pd-alerjen'));
    ok(od2,'K6: "Alerjim var"dan sonra odak Alerjenler satırında değil');
    ok(!errs.length,'K6: sayfa hatası: '+errs.join(' | '));
    await ctx2.close();
  }
  // ---- K7 (D3): çok kayıtlı üründe karışım kartı en çok 5 ürün satırı + "ve N ürün daha"
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    await p.goto(B+'ocr.html');await p.waitForSelector('#metin',{state:'attached'});
    await p.evaluate(()=>localStorage.setItem('kayitli',JSON.stringify(Array.from({length:12},(_,i)=>({id:'a'+i,t:i+1,u:i+1,mode:'tem',name:'Asit '+i,note:'',text:'Su, hidroklorik asit (%5-15), '+i+'.',oz:{u:0,d:1,top:[]}})))));
    await p.reload();await p.click('[data-tur="tem"]');await p.waitForFunction(()=>typeof TIDX!=='undefined'&&TIDX);
    await yaz(p,"Su, sodyum hipoklorit (%5'ten az), sabun.");
    await p.waitForFunction(()=>[...document.querySelectorAll('#sonuc .res')].some(c=>/Karıştırmayın/i.test(c.textContent)));
    const k=await p.evaluate(()=>{const c=[...document.querySelectorAll('#sonuc .res')].find(c=>/Karıştırmayın/i.test(c.querySelector('.t').textContent));return [...c.querySelectorAll('.ln')].map(x=>x.textContent)});
    ok(k.filter(x=>/^Asit \d+:/.test(x)).length===5,'K7: ürün satırı 5 değil: '+k.length);
    ok(k.some(x=>/ve 7 kayıtlı ürün daha/.test(x)),'K7: "ve 7 kayıtlı ürün daha" satırı yok: '+JSON.stringify(k.slice(-3)));
    ok(!errs.length,'K7: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- K1: karttan seçim kalıcı
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    await p.goto(B+'ocr.html');await p.waitForSelector('#kimin .kiming button');
    await p.click('#kimin .kiming button:first-child');   // Hamileyim (preg)
    const pr=await depo(p,'profil');
    ok(pr&&pr.preg===true,'K1: karttan seçim cihaza yazılmadı: '+JSON.stringify(pr));
    await p.reload();await p.waitForLoadState('networkidle');
    await p.goto(B+'ocr.html#profil');await p.waitForSelector('#profil label.pc',{state:'attached'});
    const isaret=await p.evaluate(()=>{const l=[...document.querySelectorAll('#profil label.pc')].find(x=>x.textContent.trim()==='Hamileyim');return l?l.querySelector('input').checked:null});
    ok(isaret===true,'K1: yeniden yüklemede Profilim\'de "Hamileyim" işaretli değil: '+isaret);
    ok(!errs.length,'K1: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- K2: açılan değişmiş ürün aynı oturumda "Değişti" sayılmaz
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    await p.goto(B+'ocr.html');await p.waitForSelector('#metin',{state:'attached'});
    await p.evaluate(()=>localStorage.setItem('kayitli',JSON.stringify([
      {id:'k1',t:1,u:1,mode:'gida',name:'Degisen',note:'',text:'İçindekiler: su, E102, tuz.',oz:{u:0,d:0,top:[]}},
      {id:'k2',t:2,u:2,mode:'gida',name:'Ikinci',note:'',text:'İçindekiler: su, E110, tuz.',oz:{u:0,d:0,top:[]}}])));
    await p.reload();await p.waitForSelector('#izle:not([hidden]) button');
    const bas=await p.textContent('#izle .t');
    ok(/2 üründe/.test(bas),'K2: ön koşul: iki değişen ürün sayılmadı: '+bas);
    await p.click('#izle button');await p.waitForSelector('#kayit:not([hidden]) .kkayit');
    const say=()=>p.evaluate(()=>[...document.querySelectorAll('#kayit .kkayit')].filter(b=>/Değişti/.test(b.textContent)).map(b=>b.querySelector('.kin').textContent));
    ok((await say()).length===2,'K2: ön koşul: iki satırda "Değişti" yok: '+JSON.stringify(await say()));
    await p.click('#kayit .kkayit[data-k="k1"]');await p.waitForSelector('#sheet:not([hidden]) button');
    await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].find(b=>b.textContent.trim()==='Sonucu aç').click());
    await p.waitForFunction(()=>/Kaydettiğinizden bu yana/.test(document.getElementById('sonuc').textContent));
    await p.evaluate(()=>kayitAc());await p.waitForSelector('#kayit:not([hidden]) .kkayit');
    const son=await say();
    ok(son.length===1&&son[0]==='Ikinci','K2: açılan ürün listede hâlâ "Değişti": '+JSON.stringify(son));
    ok(!errs.length,'K2: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- K3: iki sınıflı ürün kendi kaydına karşı kart vermez; başka bir klorlu ürün taranınca kart çıkar (kontrol)
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    const IKI='Su, sodyum hipoklorit, amonyak.';
    await p.goto(B+'ocr.html');await p.click('[data-tur="tem"]');await p.waitForFunction(()=>typeof TIDX!=='undefined'&&TIDX);
    await yaz(p,IKI);await kaydet(p,'Iki Sinif');
    // Yeni sayfa, aynı metin yeniden taranır: kayıttan sonraki çizim (genel karıştırma kartı çizilince sonuç tamam)
    await p.goto(B+'ocr.html');await p.click('[data-tur="tem"]');await p.waitForFunction(()=>typeof TIDX!=='undefined'&&TIDX);
    await yaz(p,IKI);await p.waitForFunction(()=>document.querySelector('#sonuc .resbar')&&/klor/i.test(document.getElementById('sonuc').textContent));
    const kendi=await p.evaluate(()=>/Kaydettiğiniz Ürünlerle Karıştırmayın/i.test(document.getElementById('sonuc').textContent));
    ok(!kendi,'K3: ürünün kendisi (aynı metin) karışım kartı verdi');
    await yaz(p,"Su, sodyum hipoklorit (%5'ten az), sabun.");
    await p.waitForFunction(()=>/Kaydettiğiniz Ürünlerle Karıştırmayın/i.test(document.getElementById('sonuc').textContent),null,{timeout:8000}).then(()=>ok(true,''),()=>ok(false,'K3: kontrol: başka klorlu üründe kart çıkmadı'));
    ok(!errs.length,'K3: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
};
