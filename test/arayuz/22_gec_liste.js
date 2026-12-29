// Arayüz testi, 22. grup: geç inen liste ekrandaki başka kartı ezmez (29.12.2026). Kutuda metin varken Temizlik/Kozmetik listesi istenir, liste
// inmeden barkod okutulup kart çizilir; liste sonra inince sonuç yeniden çizilip kartın yerine "Önce metin girin" yazılıyordu (CI koşusu
// 52402384997). Listelerin yanıtı burada bilerek tutulur ve kart çizildikten sonra bırakılır: sıra makinenin hızına bağlı değildir.
// Kural: js/arayuz_ortak.js listeIndi. Tek başına çalışmaz: node test/arayuz.js 22
const {newPage,watch,yerlesince}=require('./ortak.js');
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

  // 7) Kullanıcı bir kartı ve bölümü açtıktan sonra eşleşme listesi iner: uyarı eklenir, açtıkları açık, odağı ve baktığı yer yerinde kalır
  // (29.12.2026; önceden okuduğu kart kapanıyordu). E211 + E300: "Benzoat + C vitamini" kuralı.
  // Yer, canlandırmalar bitince ölçülür: giriş canlandırması oynarken ölçülünce 7 px'lik kayma görünmüyordu
  const odakY=p=>yerlesince(()=>p.evaluate(()=>document.activeElement.getBoundingClientRect().top),6000);
  const ACILAN={gida:['İçindekiler: Su, şeker, tuz, süt, E211, E300, E322.','eslesmeler'],koz:[METIN.koz,'eslesmeler'],tem:[METIN.tem,'eslesmeler']};
  for(const tur of ['gida','koz','tem'])await durum(tur+' / açık kart',[tur,ACILAN[tur][1],null],async({p,birak},m)=>{
    await p.waitForFunction(d=>!!window[d],DIZIN[tur],{timeout:20000});await yaz(p,ACILAN[tur][0]);await p.waitForSelector('#sonuc .resbar',{timeout:15000});
    const once=await p.evaluate(()=>{
      const s=document.getElementById('sonuc'),gor=x=>x.getClientRects().length>0;
      const d=[...s.querySelectorAll('[aria-expanded="false"]')].filter(gor),son=d[d.length-1],sm=[...s.querySelectorAll('summary')].filter(gor).pop();
      if(son)son.click();if(sm)sm.click();
      const o=son||sm;o.focus({preventScroll:true});o.scrollIntoView({block:'center',behavior:'instant'});s.querySelector('.resbar').dataset.eski='1';
      return {n:s.querySelectorAll('[aria-expanded="true"]').length,d:s.querySelectorAll('details[open]').length,ad:o.getAttribute('aria-label')||o.textContent,ac:!!son,bol:!!sm}});
    once.y=await odakY(p);
    ok(once.n+once.d>0&&(once.ac?once.n===1:true)&&(once.bol?once.d>=1:true),m('ön koşul: açılan var: '+JSON.stringify(once)));
    birak();await p.waitForSelector('#sonuc .resbar:not([data-eski])',{state:'attached',timeout:15000});
    const sonra=await p.evaluate(()=>{const s=document.getElementById('sonuc'),a=document.activeElement;
      return {n:s.querySelectorAll('[aria-expanded="true"]').length,d:s.querySelectorAll('details[open]').length,ad:s.contains(a)?a.getAttribute('aria-label')||a.textContent:null,uyari:/Benzoat \+ C vitamini/.test(s.textContent)}});
    sonra.y=await odakY(p);
    ok(sonra.n===once.n&&sonra.d===once.d,m('açılanlar açık kalır: '+JSON.stringify([once,sonra])));
    ok(sonra.ad===once.ad,m('odak aynı öğede: '+once.ad+' / '+sonra.ad));
    ok(Math.abs(sonra.y-once.y)<=2,m('bakılan yer kaymaz: '+once.y+' / '+sonra.y));
    if(tur==='gida')ok(sonra.uyari,m('geç inen uyarı eklendi'));
  });

  // 8) Alt sayfa açıkken, hiçbir şey açılmamışken ve sonuçların üstündeyken inen liste ekrandaki yeri oynatmaz. Hiçbir şey açılmamışsa
  // ekrandaki ilk öğe sabittir: uyarı görünen alana eklenirse altındakiler iner (uyarı görünsün), ekranın üstüne eklenirse hiçbir şey oynamaz
  const METIN8='İçindekiler: buğday unu, şeker, palm yağı, tuz, su, E102, E211, E300, E330, E621, E951.';
  for(const hal of ['alt sayfa','açılmamış','üstte'])await durum('gıda / yer, '+hal,['gida','eslesmeler',null],async({p,birak},m)=>{
    await p.waitForFunction(()=>!!window.IDX,null,{timeout:20000});await yaz(p,METIN8);await p.waitForSelector('#sonuc .resbar',{timeout:15000});
    const ust=hal==='açılmamış'?8:320,d=p.getByRole('button',{name:/^Tartrazin hakkında bilgi$/i,includeHidden:true}).first(),yer=async()=>JSON.parse(await yerlesince(()=>d.evaluate(x=>JSON.stringify([x.getBoundingClientRect().top,scrollY])),6000));
    await yer();await d.evaluate((x,u)=>window.scrollTo({top:scrollY+x.getBoundingClientRect().top-u,behavior:'instant'}),ust);
    if(hal==='alt sayfa'){await d.click();await p.waitForSelector('#sheet:not([hidden])')}
    if(hal==='üstte')await p.evaluate(()=>{document.activeElement.blur();window.scrollTo({top:0,behavior:'instant'})});
    const ilk=await yer();
    ok(hal==='üstte'?ilk[1]===0&&ilk[0]>844:ilk[1]>0&&Math.abs(ilk[0]-ust)<=2,m('ön koşul: yer '+ilk));
    await p.evaluate(()=>{document.querySelector('#sonuc .resbar').dataset.eski='1'});birak();
    await p.waitForSelector('#sonuc .resbar:not([data-eski])',{state:'attached',timeout:15000});
    const son=await yer();ok(await p.evaluate(()=>/Birlikte Dikkat/.test(document.getElementById('sonuc').textContent)),m('uyarı eklendi'));
    if(hal==='üstte')ok(son[1]===0&&son[0]-ilk[0]>50,m('sayfa oynamaz, uyarı altta eklenir: '+ilk+' / '+son));
    else ok(Math.abs(son[0]-ilk[0])<=2&&son[1]-ilk[1]>50,m('bakılan yer kaymaz: '+ilk+' / '+son));
    if(hal==='alt sayfa'){await p.keyboard.press('Escape');ok(await d.evaluate(x=>x===document.activeElement),m('sayfa kapanınca odak yeni çizilen karta döner'))}
  });

  // 9) Kanser açıklaması açıkken liste iner (bozma turu 29.12.2026): (i) düğmesi kapalıyken aria-expanded taşımıyordu, yeniden açılmıyordu.
  // Özet sayıları da yeniden çizimde sıfırdan saymaz: her karede ya önceki ya yeni özet yazar ("0 maddede uyarı" görünmez)
  const KANSER={gida:'İçindekiler: Su, şeker, tuz, süt, sosis, E250, E251, E102, E211, E300, E322.',
    koz:'Ingredients: Aqua, Glycerin, Trimethylbenzoyl Diphenylphosphine Oxide, Butylphenyl Methylpropional, Methylparaben, Retinol, Linalool, Parfum.',
    tem:'DİKKAT. H351 Kansere yol açma şüphesi var. Çamaşır suyu, sodium hypochlorite, hydrochloric acid, amonyak. Parfüm.'};
  for(const tur of ['gida','koz','tem'])await durum(tur+' / kanser açıklaması',[tur,'eslesmeler',null],async({p,birak},m)=>{
    await p.waitForFunction(d=>!!window[d],DIZIN[tur],{timeout:20000});
    await p.evaluate(()=>{window.KARE=[];(function k(){const o=document.querySelector('#sonuc .ozet');if(o&&KARE[KARE.length-1]!==o.textContent)KARE.push(o.textContent);requestAnimationFrame(k)})()});
    await yaz(p,KANSER[tur]);await p.waitForSelector('#sonuc .resbar',{timeout:15000});
    const oz=()=>yerlesince(()=>p.evaluate(()=>document.querySelector('#sonuc .ozet').textContent),6000,600),once=await oz();
    ok(await p.evaluate(()=>KARE.length)>1,m('ön koşul: ilk çizimde sayılar sayar'));
    const b=p.locator('#sonuc').getByRole('button',{name:await p.evaluate(k=>t(k),tur==='tem'?'kanser.tem_hakkinda':'kanser.hakkinda'),exact:true});
    ok(await b.count()===1&&await b.getAttribute('aria-expanded')==='false',m('kapalı düğme kapalı olduğunu bildirir: '+await b.count()));
    await b.click();ok(await b.getAttribute('aria-expanded')==='true',m('ön koşul: açıldı'));
    await p.evaluate(()=>{KARE.length=0;document.querySelector('#sonuc .resbar').dataset.eski='1'});
    birak();await p.waitForSelector('#sonuc .resbar:not([data-eski])',{state:'attached',timeout:15000});
    const son=await oz(),kare=await p.evaluate(()=>KARE);
    ok(await b.getAttribute('aria-expanded')==='true'&&await b.evaluate(x=>{const i=x.closest('.res').querySelector('.ipanel');return !!i&&!i.hidden}),m('açıklama açık kalır'));
    ok(kare.length>0&&kare.every(x=>x===once||x===son),m('özet sayıları yeniden saymaz: '+kare.slice(0,4).join(' / ')));
  });

  // 10) İlk sonuç olağan canlandırmayla çizilir: önce yalnız "liste yüklenemedi" ya da "yükleniyor" yazıyorsa ekranda okunan bir sayı yoktur
  await durum('tem / ilk sonuç',['tem','temizlik',null],async({p,birak},m)=>{
    await yaz(p,METIN.tem);await bekliyor(p);
    await p.evaluate(()=>{window.SAYAC=0;const f=window.hareketSay;window.hareketSay=d=>{SAYAC++;return f(d)}});
    birak();await p.waitForSelector('#sonuc .resbar',{timeout:15000});
    ok(await p.evaluate(()=>SAYAC)===1&&await p.evaluate(()=>YENIDEN)===false,m('ilk sonuçta sayaç oynar'));
  });
};
