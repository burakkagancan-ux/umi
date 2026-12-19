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
