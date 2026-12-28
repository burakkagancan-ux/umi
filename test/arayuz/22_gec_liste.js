// Arayüz testi, 22. grup: geç inen liste ekrandaki başka kartı ezmez (29.12.2026). Kutuda metin varken Temizlik/Kozmetik listesi istenir, liste
// inmeden barkod okutulup kart çizilir; liste sonra inince sonuç yeniden çizilip kartın yerine "Önce metin girin" yazılıyordu (CI koşusu
// 52402384997). Listelerin yanıtı burada bilerek tutulur ve kart çizildikten sonra bırakılır: sıra makinenin hızına bağlı değildir.
// Kural: js/arayuz_ortak.js listeIndi. Tek başına çalışmaz: node test/arayuz.js 22
const {newPage,watch}=require('./ortak.js');
const YOK='5000112637922',MAGAZA='2012345678903';   // gömülü veride yok; mağaza içi (kısıtlı) barkod
const METIN={gida:'İçindekiler: Şeker, kakao, E322.',koz:'Ingredients: Aqua, Glycerin, Parfum, Linalool, Phenoxyethanol.',
  tem:'İçindekiler: %5-15 anyonik yüzey aktif maddeler, parfüm. DİKKAT. Cilt tahrişine yol açar.'};
const DOSYA={gida:'bilesenler',koz:'kozmetik',tem:'temizlik'},DIZIN={gida:'IDX',koz:'KIDX',tem:'TIDX'};
const GECMIS=[{id:'t1',mode:'gida',name:'A',text:'İçindekiler: Şeker, kakao, E322.',t:1000},{id:'t2',mode:'gida',name:'B',text:'İçindekiler: Şeker, kakao, E250.',t:2000}];

module.exports=async({br,B,opt,ok})=>{
  // tut: yanıtı tutulan veri dosyası; birak(hata) hepsini bırakır. sunucu: barkod sorgusunun yanıtı (null: 503, "aranamadı" kartı)
  async function ac(tur,tut,sunucu){
    const ctx=await br.newContext(opt),errs=[],p=await newPage(ctx);watch(p,errs);
    let coz;const kapi=new Promise(r=>{coz=r});
    await p.addInitScript(([tur,g])=>{localStorage.setItem('dil','tr');localStorage.setItem('ulke','TR');localStorage.setItem('tur',tur);localStorage.setItem('taramalar',JSON.stringify(g))},[tur,GECMIS]);
    await p.route('**/data/'+tut+'.json',async r=>{const hata=await kapi;await (hata?r.fulfill({status:404,body:''}):r.continue()).catch(()=>{})});
    const cors={'Access-Control-Allow-Origin':'*'};
    await p.route(/workers\.dev\/(urun|off)\/\d+$/,r=>r.fulfill(sunucu?{status:200,contentType:'application/json',headers:cors,body:JSON.stringify(sunucu)}:{status:503,contentType:'application/json',headers:cors,body:'{"error":"x"}'}));
    await p.route(/workers\.dev\/aranan$/,r=>r.fulfill({status:200,contentType:'application/json',headers:cors,body:'{"n":5}'}));
    await p.goto(B+'ocr.html');await p.waitForFunction(()=>DIL_KURULDU&&!document.getElementById('m-koz').disabled&&typeof barkodIsle==='function');
    return {ctx,p,errs,birak:h=>coz(!!h)};
  }
  const HTML=p=>p.evaluate(()=>document.getElementById('sonuc').innerHTML);
  // Kullanıcı gibi: "Okunan Metin" açılır, kutuya yazılır; yazma durunca (600 ms) uygulama kendisi analiz eder
  const yaz=async(p,m)=>{if(!await p.isVisible('#metin'))await p.click('#okunan>summary',{timeout:5000});await p.fill('#metin',m,{timeout:5000})};
  const bekliyor=p=>p.waitForFunction(()=>sonucAraMesaj(document.getElementById('sonuc').textContent),null,{timeout:8000});
  const kart=(p,re)=>p.waitForFunction(s=>new RegExp(s).test((document.querySelector('#sonuc .bkaynak')||{}).textContent||''),re,{timeout:15000});
  // Liste kuruldu ve ona bağlı bütün işleyiciler çalıştı (söz işleyicileri dizini kuran görevde biter; waitForFunction sonraki karede bakar)
  const indi=(p,tur)=>p.waitForFunction(d=>!!window[d],DIZIN[tur],{timeout:20000});
  const durum=async(ad,kur,fn)=>{let r;try{r=await ac(...kur);await fn(r,m=>ad+': '+m);ok(!r.errs.length,ad+': sayfa hatası yok: '+r.errs.join(' | '))}
    catch(e){ok(false,ad+' durdu: '+e.message.split('\n')[0])}finally{if(r){r.birak();await r.ctx.close()}}};

  // 1) Üç barkod kartı, üç tür: liste kart çizildikten sonra iner, kart aynen kalır
  for(const tur of ['tem','koz','gida'])for(const [adi,kod,re,sunucu] of [['yok',YOK,'5 kez arandı',{bulundu:false}],['aranamadı',YOK,'aranamadı',null],['kısıtlı',MAGAZA,'Fotoğraf|fotoğraf',null]])
    await durum(tur+' / '+adi+' kartı',[tur,DOSYA[tur],sunucu],async({p,birak},m)=>{
      await yaz(p,METIN[tur]);await bekliyor(p);
      await p.evaluate(k=>barkodIsle(k),kod);await kart(p,re);
      const once=await HTML(p);birak();await indi(p,tur);
      const sonra=await HTML(p);
      ok(sonra===once,m('geç inen liste kartı değiştirmez: '+(await p.textContent('#sonuc')).slice(0,120)));
      // Liste yine kullanılır: ardından yazılan metin olağan sonucu verir
      await yaz(p,METIN[tur]);ok(await p.waitForSelector('#sonuc .resbar',{timeout:8000}).then(()=>true,()=>false),m('sonraki metin analiz edilir'));
    });

  // 2) Kart ekrandayken kutuya yazılmaya başlandı (analiz henüz istenmedi): liste inse de inemese de kart, yazılan analiz edilene dek kalır
  for(const hata of [false,true])await durum('tem / kart ve yarım metin'+(hata?', liste inemedi':''),['tem','temizlik',{bulundu:false}],async({p,birak},m)=>{
    await yaz(p,METIN.tem);await bekliyor(p);await p.evaluate(k=>barkodIsle(k),YOK);await kart(p,'5 kez arandı');
    await p.evaluate(()=>{document.getElementById('metin').value='İçin'});
    const once=await HTML(p);birak(hata);
    if(hata)await p.waitForFunction(()=>TLOAD===null&&!TIDX,null,{timeout:20000});else await indi(p,'tem');
    ok(await HTML(p)===once,m('kart yerinde: '+(await p.textContent('#sonuc')).slice(0,120)));
  });

  // 3) Metin sonucu bekleniyorsa liste inince çizilir (koruma olağan yolu kapatmaz)
  for(const tur of ['tem','koz','gida'])await durum(tur+' / metin bekliyor',[tur,DOSYA[tur],null],async({p,birak},m)=>{
    await yaz(p,METIN[tur]);await bekliyor(p);birak();
    ok(await p.waitForSelector('#sonuc .resbar',{timeout:15000}).then(()=>true,()=>false),m('liste inince sonuç çizilir'));
  });

  // 4) Beklerken kutu boşaldı: "yükleniyor" yazısı takılı kalmaz
  await durum('tem / kutu boşaldı',['tem','temizlik',null],async({p,birak},m)=>{
    await yaz(p,METIN.tem);await bekliyor(p);await p.evaluate(()=>{document.getElementById('metin').value=''});birak();await indi(p,'tem');
    ok(!await p.evaluate(()=>sonucAraMesaj(document.getElementById('sonuc').textContent)),m('"yükleniyor" yazısı kalkar: '+await p.textContent('#sonuc')));
  });

  // 5) Karşılaştırma açıkken liste iner: karşılaştırma aynen kalır; altındaki bekleyen metnin sonucu çizilir, kapatınca "yükleniyor" kalmaz
  await durum('tem / karşılaştırma açık',['tem','temizlik',null],async({p,birak},m)=>{
    await p.waitForFunction(()=>!!IDX,null,{timeout:15000});await yaz(p,METIN.tem);await bekliyor(p);
    await p.evaluate(()=>showCompare('t1','t2'));await p.waitForSelector('#kars .ktab');
    const oku=()=>p.evaluate(()=>({h:document.getElementById('kars').innerHTML,c:/mode-kars/.test(document.body.className),y:Math.round(scrollY)}));
    const once=await oku();birak();await indi(p,'tem');const sonra=await oku();
    ok(once.c&&JSON.stringify(once)===JSON.stringify(sonra),m('karşılaştırma ekranı değişmez: '+JSON.stringify([once.c,sonra.c,once.y,sonra.y,once.h===sonra.h])));
    await p.evaluate(()=>closeCompare());ok(await p.locator('#sonuc .resbar').isVisible(),m('kapatınca metnin sonucu hazır'));
  });

  // 6) Ülke verisi gıda listesinden sonra indi (js/arayuz_ortak.js ULKE_GEC): metin sonucu yeniden çizilir, barkod kartına dokunulmaz
  await durum('gıda / geç ülke verisi, sonuç',['gida','ulke',null],async({p,birak},m)=>{
    await p.waitForFunction(()=>!!IDX,null,{timeout:15000});await yaz(p,METIN.gida);await p.waitForSelector('#sonuc .resbar');
    await p.evaluate(()=>{document.querySelector('#sonuc .resbar').dataset.eski='1'});birak();
    ok(await p.waitForFunction(()=>!!document.querySelector('#sonuc .resbar:not([data-eski])'),null,{timeout:10000}).then(()=>true,()=>false),m('ülke verisi inince yeniden çizilir'));
  });
  await durum('gıda / geç ülke verisi, kart',['gida','ulke',{bulundu:false}],async({p,birak},m)=>{
    await p.waitForFunction(()=>!!IDX,null,{timeout:15000});await p.evaluate(k=>barkodIsle(k),YOK);await kart(p,'5 kez arandı');
    await p.evaluate(()=>{document.getElementById('metin').value='İçin'});
    const once=await HTML(p);birak();await p.waitForFunction(()=>!!ULKE_VERI);
    ok(await HTML(p)===once,m('kart yerinde: '+(await p.textContent('#sonuc')).slice(0,120)));
  });
};
