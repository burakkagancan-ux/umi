// Arayüz testi, 16. grup: Umi Premium bozma turu bulgularının gerileme testi (18.12.2026, Reality Checker; belgeler/mimari/etiket_oku.md "Umi Premium").
// E1: Premium açıkken biterse seçili aile üyesinin profili "Ben"in kaydının üstüne yazılıyordu (Ben'in alerjisi siliniyordu).
// Y1: Premium bitince aile üyesinin kişisel alerji uyarısı sessizce kayboluyordu (ilke: kişisel uyarılar ücretli katmana girmez).
//     Karar: Premium yalnız YENİ üye eklemek için; var olan üyeler hep seçilir, uyarıları çıkar.
// Y2: satın alma ekranında birincil "Devam et" (ve seçili planın fiyatı) 320x568'de ve büyük yazıda kaydırmadan görünmüyordu.
// O1: iki sekmede aile kaydı birbirini eziyordu. O3: fiyatlar gelmeden "Devam et" etkindi. D1: "Ben" adıyla ikinci "Ben" eklenebiliyordu.
// D7: test mağazasında bitmiş abonelik geri yüklenince "açıldı" deniyordu.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır. Gruplar Premium açık başlar (test/arayuz.js TEST_INIT);
// bu grup kendi "premium" kaydını açılıştan önce yazar.
const {watch:izle}=require('./ortak.js');
const watch=p=>{const e=[];izle(p,e);return e};

const SUT='İçindekiler: süt tozu, şeker, kakao.';
// Açılıştan önce depoya yazılacak kayıtlar (addInitScript: her yüklemede yalnız boşsa yazar, sayfanın kendi değişikliğini ezmez)
// Worker kurucu sayacı yerine sabit yanıt (dış ağ yok)
const tohum=(ctx,kayit)=>ctx.route(/\/kurucu$/,r=>r.fulfill({json:{satilan:37}})).then(()=>ctx.addInitScript(k=>{try{if(sessionStorage.getItem('tohum16'))return;sessionStorage.setItem('tohum16','1');
  for(const [a,v] of Object.entries(k))localStorage.setItem(a,JSON.stringify(typeof v==='function'?v():v))}catch(e){}},kayit));
const depo=(p,a)=>p.evaluate(a=>JSON.parse(localStorage.getItem(a)||'null'),a);
const AILE={secili:'u1',uyeler:[{id:'u1',ad:'Ayşe',p:{al:['allergen_milk']}}]};
const BITMIS={plan:'aylik',bitis:Date.now()-86400000,kaynak:'test'};
const alerjenAc=async p=>{await p.evaluate(()=>{const d=[...document.querySelectorAll('#profil details')].find(x=>/Alerjen/.test(x.querySelector('summary').textContent));if(d)d.open=true})};
const isaretle=(p,ad)=>p.evaluate(ad=>{const l=[...document.querySelectorAll('#profil label.pc')].find(x=>x.textContent.trim()===ad);if(!l)return false;l.querySelector('input').click();return true},ad);

module.exports=async({br,B,opt,ok})=>{
  // ---- E1: Premium sayfa açıkken biter, sonra profil değişir: Ben'in kaydı aynı kalır, değişiklik seçili üyeye gider
  {
    const ctx=await br.newContext(opt);
    await tohum(ctx,{premium:{plan:'aylik',bitis:Date.now()+2500,kaynak:'test'},profil:{al:['allergen_gluten']},aile:AILE});
    const p=await ctx.newPage(),errs=watch(p);
    await p.goto(B+'ocr.html#profil');await p.waitForSelector('#profil .aileseg');
    await p.waitForFunction(()=>{const d=JSON.parse(localStorage.getItem('premium'));return Date.now()>d.bitis},null,{timeout:6000});
    await alerjenAc(p);
    ok(await isaretle(p,'Yumurta'),'E1: Alerjenler listesinde "Yumurta" yok');
    const ben=await depo(p,'profil'),ai=await depo(p,'aile');
    ok(JSON.stringify(ben&&ben.al)==='["allergen_gluten"]','E1: Premium bitince profil değişikliği Ben\'in kaydına yazıldı: '+JSON.stringify(ben));
    const ay=ai&&ai.uyeler.find(u=>u.id==='u1');
    ok(ay&&ay.p.al.includes('allergen_milk')&&ay.p.al.includes('allergen_egg'),'E1: değişiklik seçili üyeye (Ayşe) yazılmadı: '+JSON.stringify(ay));
    ok(!errs.length,'E1: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- Y1: Premium bitmiş; Ayşe hâlâ seçilebilir ve seçili, süt uyarısı çıkar, "Profil: Ayşe" yazar; ekleme Premium ister
  {
    const ctx=await br.newContext(opt);
    await tohum(ctx,{premium:BITMIS,profil:{al:['allergen_gluten']},aile:AILE});
    const p=await ctx.newPage(),errs=watch(p);
    await p.goto(B+'ocr.html#profil');await p.waitForSelector('#profil .aileseg');
    const ad=await p.locator('#profil .aileseg [role=radio]').allTextContents();
    ok(ad.join('|')==='Ben|Ayşe','Y1: Premium bitince aile üyeleri seçicide yok: '+ad.join('|'));
    ok(await p.locator('#profil .aileseg [aria-checked=true]').textContent()==='Ayşe','Y1: Premium bitince seçili üye Ben\'e döndü');
    ok(/^Ayşe ·/.test(await p.locator('#profsum').textContent().catch(()=>'')),'Y1: profil özetinde seçili üyenin adı yok');
    await p.getByRole('link',{name:'Etiket Oku',exact:true}).click();
    await p.getByRole('radio',{name:'Gıda'}).click();
    await p.evaluate(t=>{const m=document.getElementById('metin');m.value=t;m.dispatchEvent(new Event('input',{bubbles:true}));if(typeof run==='function')run()},SUT);
    await p.waitForSelector('#sonuc .ozet');
    const tx=await p.locator('#sonuc').innerText();
    ok(/Seçtiğiniz alerjen var/.test(tx),'Y1: Premium bitince aile üyesinin süt alerjisi uyarısı çıkmadı');
    ok(/Profil: Ayşe/.test(tx),'Y1: sonuçta "Profil: Ayşe" yok');
    await p.getByRole('link',{name:'Profilim',exact:true}).click();
    await p.getByRole('button',{name:/Aile üyesi ekle/}).click();
    ok(await p.getByRole('dialog',{name:'Umi Premium'}).isVisible(),'Y1: Premium değilken "Aile üyesi ekle" satın alma ekranını açmadı');
    ok(!errs.length,'Y1: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- D1 + O1: "Ben" adıyla üye eklenmez; iki sekmede ekleme ve alerji değişikliği birbirini ezmez
  {
    const ctx=await br.newContext(opt);
    await tohum(ctx,{premium:{plan:'omur',kaynak:'test'},aile:AILE});
    const a=await ctx.newPage(),b=await ctx.newPage(),errs=watch(a).concat(watch(b));
    await a.goto(B+'ocr.html#profil');await a.waitForSelector('#profil .aileseg');
    await b.goto(B+'ocr.html#profil');await b.waitForSelector('#profil .aileseg');
    const ekle=async(p,ad)=>{await p.getByRole('button',{name:/Aile üyesi ekle/}).click();await p.getByLabel('Ad',{exact:true}).fill(ad);await p.getByRole('button',{name:'Ekle',exact:true}).click()};
    await ekle(b,'ben');
    ok(await b.getByText('Bu adla bir profil zaten var.').isVisible(),'D1: "ben" adıyla üye eklenebildi');
    await b.keyboard.press('Escape');
    await ekle(b,'Can');
    await a.waitForFunction(()=>[...document.querySelectorAll('#profil .aileseg [role=radio]')].some(x=>x.textContent==='Can'),null,{timeout:4000}).catch(()=>{});
    await a.getByRole('radio',{name:'Ayşe'}).click();
    await alerjenAc(a);ok(await isaretle(a,'Yumurta'),'O1: Alerjenler listesinde "Yumurta" yok');
    const ai=await depo(a,'aile');
    ok(ai.uyeler.some(u=>u.ad==='Can'),'O1: ikinci sekmede eklenen üye ilk sekmenin kaydıyla silindi: '+JSON.stringify(ai));
    const ay=ai.uyeler.find(u=>u.id==='u1');
    ok(ay&&ay.p.al.includes('allergen_egg')&&ay.p.al.includes('allergen_milk'),'O1: ilk sekmedeki alerji değişikliği kaydedilmedi: '+JSON.stringify(ay));
    ok(!errs.length,'D1/O1: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- Y2 + O3: satın alma ekranı; birincil düğme ve seçili planın fiyatı kaydırmadan görünür (ensureVisible/scroll yok)
  // Yazı ölçeği görüntü alanı 1/ölçek küçültülerek benzetilir (320x568 1,3 = 246x437; 2,0 = 160x284)
  for(const [w,h,ad] of [[320,568,'320x568'],[246,437,'320x568 yazı 1,3'],[300,649,'390x844 yazı 1,3'],[195,422,'390x844 yazı 2,0']]){
    const ctx=await br.newContext({...opt,viewport:{width:w,height:h}});
    await tohum(ctx,{premium:BITMIS});
    const p=await ctx.newPage(),errs=watch(p);
    await p.goto(B+'ocr.html?magaza=sahte#profil');await p.waitForSelector('#profil .premkutu');
    await p.locator('.premkutu .premac').click();
    const dv=p.locator('#sheet .premal');
    await p.waitForFunction(()=>{const d=document.querySelector('#sheet .premal');return d&&!d.disabled},null,{timeout:6000}).catch(()=>{});
    // açılış animasyonu (kaydırarak belirme) bitince ölçülür
    await p.waitForFunction(()=>document.getAnimations().every(x=>x.playState!=='running'),null,{timeout:4000}).catch(()=>{});
    const r=await dv.evaluate(e=>{const b=e.getBoundingClientRect(),x=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
      return {top:b.top,bottom:b.bottom,ic:innerHeight,ust:x===e||e.contains(x),metin:e.textContent,kapali:e.disabled}});
    ok(r.top>=0&&r.bottom<=r.ic+.5&&r.ust,'Y2: '+ad+': "Devam et" kaydırmadan görünmüyor/dokunulamıyor: '+JSON.stringify(r));
    ok(/9,99/.test(r.metin),'Y2: '+ad+': birincil düğmede seçili planın (Yıllık) fiyatı yok: '+r.metin);
    ok(!r.kapali,'O3: '+ad+': fiyatlar geldikten sonra "Devam et" kapalı');
    ok(!errs.length,'Y2: '+ad+': sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  // ---- O3 (web, mağaza yok): Devam et ve Geri yükle kapalı, iOS notu yazar
  {
    const ctx=await br.newContext(opt);await tohum(ctx,{premium:BITMIS});
    const p=await ctx.newPage();
    await p.goto(B+'ocr.html#profil');await p.waitForSelector('#profil .premkutu');await p.locator('.premkutu .premac').click();
    ok(await p.locator('#sheet .premal').isDisabled()&&await p.locator('#sheet .premgy').isDisabled(),'O3: web\'de satın alma düğmeleri etkin');
    ok(await p.getByText('Satın alma Umi\'nin iOS uygulamasında yapılır.').isVisible(),'O3: web\'de iOS notu yok');
    await ctx.close();
  }
  // ---- D7: test mağazasında bitmiş abonelik geri yüklenince "açıldı" denmez
  {
    const ctx=await br.newContext(opt);await tohum(ctx,{premium:BITMIS,magaza_sahte:BITMIS});
    const p=await ctx.newPage();
    await p.goto(B+'ocr.html?magaza=sahte#profil');await p.waitForSelector('#profil .premkutu');await p.locator('.premkutu .premac').click();
    await p.locator('#sheet .premgy').click();
    await p.waitForFunction(()=>document.querySelector('#sheet .premdur')&&document.querySelector('#sheet .premdur').textContent,null,{timeout:4000}).catch(()=>{});
    ok(await p.getByRole('dialog',{name:'Umi Premium'}).isVisible(),'D7: bitmiş abonelik geri yüklenince satın alma ekranı "açıldı" diye kapandı');
    await ctx.close();
  }
};
