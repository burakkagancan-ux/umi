// Arayüz testi, 18. grup: özet kartındaki riskli madde çipleri (UX-04, 23.12.2026). Ana davranış test/kabul/riskli_ustte.js'te (kör kabul);
// burada onun görmediği köşeler:
// R1: çip, kartın kendi başlığını ve düzey sözcüğünü yazar; sıra kartların sırasıdır (üç türde).
// R2: çipten açılan gıda ayrıntısı kapanınca odak o kartın bilgi düğmesine döner; kozmetikte ikinci dokunuş açık ayrıntıyı kapatmaz.
// R3: yazı iki katına çıkınca (320x568, 568x320) özet kartının hiçbir yazısı kutusundan taşmaz, çipler ekranda kalır.
// R4: kozmetik özet kutusunda aynı madde bir kez yazılır, taşıdığı bütün nitelikler o satırın adındadır.
// Bozma turundan (23.12.2026) gerileme testleri:
// R5: katkı sorusu ekrandayken okunan metin düzeltilince sayfa kaymaz, kutu yerinde kalır (okumadan ve sonuca dönüşten sonra); kutu dışındayken yeniden çizim de kaydırmaz.
// R6: çiple gidilen kart, geç yüklenen fotoğraf önizlemesinden sonra da yerinde kalır (tarayıcının kendi kaydırma telafisi kapalıyken; her motorda yok).
// R7: barkodla bulunan ürüne tablo eklenince, önizleme geç gelse de "hatırla" satırı alt menünün üstündedir.
// R8: kozmetik özetinde sayı yalnız niteliğin bütün maddeleri o satırdaysa yazılır; satırlar ağırdan hafife, düzeyi farklı madde ayrı satırda.
//     Temizlikte de ağır düzey önce; durumu doğrulanmamış madde çip olmaz.
// R9: benzer yazımla ya da "içerebilir" bölümünde bulunan maddenin çipi bunu yazar, kesin bulunanınki yazmaz.
// R11: doğrulanmamış kullanıcı kaydı özetin başında sözcükle yazar ve kaydırmadan görünür; doğrulanmış ve Open Food Facts kaydında yazmaz.
// R12: aynı satır, küçülmüş alt menü yeniden büyüyünce de menünün üstündedir (CI 23.12.2026: 604, menü 600; satır küçük menüye göre kaydırılıyordu).
// R10: barkodla bulunan üründe ilk çip kaydırmadan görünür, ürünün adı özetin başında, kaynak kartı özetin altındadır.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const {newPage,yerlesince,sample,ACILIS}=require('./ortak.js');
const {kur,oku:okuma,tablo,KOD}=require('./koken_ortak.js');

module.exports=async({br,B,opt,ok})=>{
  const ac=async(boy)=>{
    const ctx=await br.newContext({...opt,viewport:boy,locale:'tr-TR',reducedMotion:'reduce'}),errs=[],p=await newPage(ctx);
    p.on('pageerror',e=>errs.push(e.message));
    await p.goto(B+'ocr.html?ornek=1');await p.waitForFunction(ACILIS);
    return {ctx,p,errs};
  };
  const oku=(p,f,a)=>yerlesince(()=>p.evaluate(f,a).then(JSON.stringify),4000,300).then(JSON.parse);

  // R1, R2, R4
  {
    const {ctx,p,errs}=await ac({width:390,height:844});
    for(const tur of ['gida','koz','tem']){
      await sample(p,tur);
      const o=await oku(p,()=>{
        const y=e=>e.textContent.trim(),cip=[...document.querySelectorAll('#sonuc .oz-cip:not(.oz-fazla)')];
        // Riskli kart: düzeyi kırmızı/turuncu ya da sarı olan madde kartı (kişisel uyarı ve besin kartı değil)
        const kart=[...document.querySelectorAll('#sonuc>.res')].filter(k=>k.querySelector('button.info')&&!k.matches('.prof,.besin,.bkaynak'));
        return {cip:cip.map(c=>[y(c.querySelector('.oz-ad')),y(c.querySelector('.oz-dz'))]),kart:kart.map(k=>[y(k.querySelector('.t')),k.textContent])};
      });
      ok(o.cip.length>0&&o.cip.length<=3,'R1 '+tur+': çip sayısı '+o.cip.length);
      let son=-1;
      for(const [ad,dz] of o.cip){
        const i=o.kart.findIndex(k=>k[0]===ad);
        ok(i>son,'R1 '+tur+': "'+ad+'" kartı yok ya da sıra kartlarınki değil');son=i;
        ok(i<0||tur==='gida'||o.kart[i][1].includes(dz),'R1 '+tur+': kartta "'+dz+'" yazmıyor: '+ad);
      }
      const c=p.locator('#sonuc .oz-cip').first(),ad=o.cip.length?o.cip[0][0]:'';
      if(tur==='gida'){
        await c.click();await p.waitForFunction(()=>!document.getElementById('sheet').hidden);
        await p.keyboard.press('Escape');await p.waitForFunction(()=>document.getElementById('sheet').hidden);
        const od=await oku(p,()=>{const a=document.activeElement,k=a&&a.closest('.res');return [a?a.className:'',k?k.querySelector('.t').textContent.trim():'']});
        ok(/\binfo\b/.test(od[0])&&od[1]===ad,'R2 gida: odak karta dönmedi '+JSON.stringify(od));
      }
      if(tur==='koz'){
        const acik=()=>oku(p,a=>[...document.querySelectorAll('#sonuc>.res')].filter(k=>k.querySelector('.t')&&k.querySelector('.t').textContent.trim()===a).map(k=>k.querySelector('button.info').getAttribute('aria-expanded')),ad);
        await c.click();const bir=await acik();await c.click();const iki=await acik();
        ok(bir.join()==='true','R2 koz: çip ayrıntıyı açmadı '+bir);ok(iki.join()==='true','R2 koz: ikinci dokunuş ayrıntıyı kapattı '+iki);
        const sat=await oku(p,()=>[...document.querySelector('#sonuc .sumbox').children].map(e=>e.innerText).filter(x=>x.includes('BUTYLPHENYL METHYLPROPIONAL')));
        ok(sat.length===1,'R4: madde '+sat.length+' satırda');
        for(const n of ["AB'de yasak",'Başka ülkede yasak','Endokrin bozucu şüphesi'])ok(sat.length===1&&sat[0].includes(n),'R4: "'+n+'" maddenin satırında yok: '+sat);
      }
    }
    ok(!errs.length,'R1: sayfa hatası '+errs.join(' | '));await ctx.close();
  }

  // R3
  for(const boy of [{width:320,height:568},{width:568,height:320}]){
    const {ctx,p,errs}=await ac(boy);
    for(const tur of ['gida','koz','tem']){
      await sample(p,tur);
      await p.evaluate(()=>[...document.querySelectorAll('#sonuc .ozet,#sonuc .ozet *')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]).forEach(([e,f])=>{e.style.fontSize=f*2+'px'}));
      const o=await oku(p,()=>{
        const oz=document.querySelector('#sonuc .ozet'),q=[...oz.querySelectorAll('*')].filter(e=>e.clientWidth>0);
        return {n:oz.querySelectorAll('.oz-cip').length,tasan:q.filter(e=>e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth).map(e=>e.className),sayfa:document.documentElement.scrollWidth-innerWidth};
      });
      ok(o.n>0&&!o.tasan.length&&o.sayfa<=0,'R3 '+boy.width+'x'+boy.height+' '+tur+': iki kat yazıda taşma '+JSON.stringify(o));
    }
    ok(!errs.length,'R3: sayfa hatası '+errs.join(' | '));await ctx.close();
  }

  const RISKLI='İçindekiler: buğday unu, şeker, su, palm yağı, E102, E110, E250, E621.',KOZ='Ingredients: Aqua, Butylphenyl Methylpropional, PTFE, Methylisothiazolinone, Citral, Talc, Glycerin.';
  const konum=(p,s)=>oku(p,s=>{const g=e=>{const r=e&&e.getBoundingClientRect();return r?[Math.round(r.top),Math.round(r.bottom)]:null};
    return {o:g(document.querySelector(s)),menu:g(document.querySelector('.tabbar'))[0]}},s);
  const HATIRLA='#sonuc .bkaynak label',boyla=(w,h)=>kur({br,B,opt:{...opt,viewport:{width:w,height:h}},ok});
  // Fotoğraf önizlemesi bırakılana dek yüklenmez; birak() yüklenmesini de bekler
  const gecOnizleme=async p=>{let ac2;const soz=new Promise(r=>{ac2=r});await p.route(/\/__yerel__\//,async r=>{await soz;await r.fallback()});
    return async()=>{ok(await p.evaluate(()=>!document.getElementById('pre').naturalWidth),'ön koşul: önizleme erken yüklendi');ac2();await p.waitForFunction(()=>document.getElementById('pre').naturalWidth>0)}};

  // R5
  for(const [w,h] of [[320,568],[390,844]])for(const donuste of [false,true]){
    const {durum,icerik,donus,cizim,duzelt}=boyla(w,h);
    await durum('R5 '+w+'x'+h+(donuste?' dönüş':''),{kopru:{metinOku:[okuma(RISKLI,.95)]}},async(p,m,ww,hazir)=>{
      await icerik(p,'palm',ww);await p.waitForSelector(HATIRLA);if(donuste){await donus(p,hazir);await p.waitForSelector(HATIRLA)}
      const h1=await konum(p,HATIRLA),c1=await konum(p,'#sonuc .oz-cip');
      if(!donuste)ok(h1.o[0]>=0&&h1.o[1]<=h1.menu&&c1.o[0]>=0&&c1.o[0]<h1.o[0],m('soru ile ilk çip aynı ekranda değil: çip '+c1.o+', hatırla '+h1.o+', menü '+h1.menu));
      await p.evaluate(()=>{document.getElementById('okunan').open=true;scrollTo(0,0)});await p.locator('#metin').click({position:{x:60,y:15}});
      const once=await konum(p,'#metin');await cizim(p,()=>p.keyboard.type(' x'));const son=await konum(p,'#metin');
      ok(await p.locator(HATIRLA).count()===1,m('ön koşul: yazdıktan sonra soru yok'));
      ok(Math.abs(son.o[0]-once.o[0])<=2,m('yazarken metin kutusu kaydı: '+once.o+' → '+son.o));
      // Odak kutudan çıktıktan sonra çizilen düzeltme: soru yeni metinle baştan kurulur, ürün başına bir kez kaydırılmıştı, sayfa yerinde kalır
      if(!donuste){await p.evaluate(()=>{document.activeElement.blur();scrollTo(0,0)});await duzelt(p,'E621','E330');
        const y=await oku(p,()=>Math.round(scrollY));ok(await p.locator(HATIRLA).count()===1&&y<=2,m('yeniden çizimde sayfa kaydı: '+y))}});
  }

  // R6
  for(const [w,h] of [[320,568],[390,844]]){
    const {durum,icerik}=boyla(w,h);
    await durum('R6 '+w+'x'+h,{kopru:{metinOku:[okuma(KOZ,.95)]}},async(p,m,ww)=>{
      const birak=await gecOnizleme(p);await p.addStyleTag({content:'*{overflow-anchor:none}'});await p.click('#m-koz');await p.evaluate(()=>loadK());await icerik(p,'Aqua',ww);
      await p.locator('#sonuc .oz-cip').first().click();await p.evaluate(()=>{document.activeElement.closest('.res').id='gidilen'});
      const once=await konum(p,'#gidilen');ok(once.o[0]>=0&&once.o[0]<once.menu,m('ön koşul: çip karta götürmedi '+once.o));
      await birak();const son=await konum(p,'#gidilen');ok(Math.abs(son.o[0]-once.o[0])<=2,m('önizleme gelince kart yerinden oynadı: '+once.o+' → '+son.o))});
  }

  // R12: ölçü, hareket açıkken ve menü küçükken de tam boyun üst kenarıdır; menünün hali değişmez
  {
    const ctx=await br.newContext({...opt,viewport:{width:375,height:667},locale:'tr-TR',reducedMotion:'no-preference'}),p=await newPage(ctx);
    await p.goto(B+'ocr.html?ornek=1');await p.waitForFunction(ACILIS);
    const ust=()=>oku(p,()=>document.querySelector('.tabbar').getBoundingClientRect().top),tam=await ust();
    await p.evaluate(()=>document.querySelector('.tabbar').classList.add('kucuk'));const kc=await ust();
    const o=await p.evaluate(()=>{const y=altSinir(),m=document.querySelector('.tabbar');return {y,sinif:m.className,ust:m.getBoundingClientRect().top}});
    ok(kc>=tam+6,'R12 ölçü ön koşul: menü küçülmedi '+tam+' → '+kc);
    ok(Math.abs(o.y-tam)<1,'R12 ölçü: '+o.y+', tam boyun üst kenarı '+tam);
    ok(Math.abs(o.ust-kc)<1&&/\bkucuk\b/.test(o.sinif)&&!/tamboy/.test(o.sinif),'R12 ölçü menünün halini değiştirdi: '+JSON.stringify(o)+', önce '+kc);
    await ctx.close();
  }

  // R7, R10
  const URUN={bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin:RISKLI};
  for(const [w,h] of [[320,568],[375,667],[390,844]]){
    const {durum,sonuc,tabloEkle}=boyla(w,h);
    // çapasız: tarayıcı kaydırma çapası uygulamazsa geç gelen önizleme sonucu aşağı iter; ilk çip hâlâ görünse de satır yerine alınır
    for(const capasiz of [false,true])await durum('R7 '+w+'x'+h+(capasiz?' çapasız':''),{urun:URUN,kopru:{metinOku:[okuma(tablo(450),.95)]}},async(p,m)=>{
      const birak=await gecOnizleme(p);if(capasiz)await p.addStyleTag({content:'*{overflow-anchor:none}'});await p.evaluate(k=>barkodIsle(k),KOD);await sonuc(p);await tabloEkle(p,450);await p.waitForSelector(HATIRLA);
      await konum(p,HATIRLA);await p.evaluate(()=>document.querySelector('.tabbar').classList.add('kucuk'));   // önizleme, menü küçükken gelir
      // Satır menünün üstünde. Tek ayrık durum 320x568: çiplerle satır birlikte sığmaz; çipler Kaydet/Paylaş çubuğunun altına dayanmışsa satırın
      // en çok 8 px'i (44 px'lik hedefin boş payı) menünün altında kalabilir. Öteki ekranlarda pay yok.
      const yer=async()=>{const k=await konum(p,HATIRLA),c=await konum(p,'#sonuc .oz-cipler'),b=await konum(p,'#sonuc .resbar');
        return {k,iyi:k.o[0]>=0&&(k.o[1]<=k.menu||w===320&&c.o[0]-b.o[1]<=8&&k.o[1]-k.menu<=8),yaz:k.o+', menü '+k.menu+', çipler '+c.o+', çubuk '+b.o}};
      await birak();await p.waitForFunction(()=>document.getElementById('pre').naturalWidth>0&&!document.getElementById('pre').onload);
      const k=await yer();ok(k.iyi,m('"hatırla" satırı ekranda değil: '+k.yaz));
      // R12
      await p.evaluate(()=>document.querySelector('.tabbar').classList.add('kucuk'));const kc=await konum(p,HATIRLA);
      await p.evaluate(()=>document.querySelector('.tabbar').classList.remove('kucuk'));const tam=await yer();
      ok(tam.k.menu<=kc.menu-6,m('R12 ön koşul: menü büyümedi '+kc.menu+' → '+tam.k.menu));
      ok(tam.iyi,m('R12: menü tam boyuna dönünce "hatırla" satırı altında kaldı: '+tam.yaz))});
    await durum('R10 '+w+'x'+h,{urun:URUN,off:{bulundu:true,db:'food',ad:'Deneme Bisküvi',marka:'',metin:{}}},async(p,m)=>{
      await p.evaluate(k=>barkodIsle(k),KOD);await sonuc(p);const k=await konum(p,'#sonuc .oz-cip');
      ok(k.o[0]>=0&&k.o[1]<=k.menu,m('ilk çip ekranda değil: '+k.o+', menü '+k.menu));
      const s=await oku(p,()=>{const oz=document.querySelector('#sonuc .ozet'),b=document.querySelector('#sonuc .bkaynak');
        return {ilk:oz.firstElementChild.textContent,ad:b.querySelector('.t').textContent,alt:!!(oz.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING),n:document.querySelectorAll('#sonuc .oz-urun').length}});
      ok(s.ilk&&s.ilk===s.ad&&s.n===1&&s.alt,m('ürün adı özetin başında ve kaynak kartı altında değil: '+JSON.stringify(s)))});
    // R11: doğrulanmamış kullanıcı kaydı kaydırmadan belli olur (kaynak kartı altta kalsa da); doğrulanmış ve Open Food Facts kaydında bu satır yok
    for(const [ad,metin] of [['riskli',RISKLI],['risksiz','İçindekiler: Buğday unu, su, tuz.']])
      await durum('R11 '+ad+' '+w+'x'+h,{urun:{...URUN,dogrulandi:false,metin}},async(p,m)=>{
        await p.evaluate(k=>barkodIsle(k),KOD);await sonuc(p);ok(await p.locator('#sonuc .oz-kayit').count()===1,m('doğrulanmamış kayıt satırı yok'));
        const k=await konum(p,'#sonuc .oz-kayit');ok(k.o[0]>=0&&k.o[1]<=k.menu,m('doğrulanmamış kayıt satırı ekranda değil: '+k.o+', menü '+k.menu));
        ok(/doğrulanmamış/i.test(await p.locator('#sonuc .oz-kayit').textContent()),m('satır sözcükle söylemiyor'));
        if(ad==='riskli'){const c=await konum(p,'#sonuc .oz-cip');ok(c.o[0]>=0&&c.o[1]<=c.menu,m('ilk çip ekranda değil: '+c.o+', menü '+c.menu))}});
    await durum('R11 doğrulanmış '+w+'x'+h,{urun:URUN},async(p,m)=>{
      await p.evaluate(k=>barkodIsle(k),KOD);await sonuc(p);ok(await p.locator('#sonuc .oz-urun').count()===1&&await p.locator('#sonuc .oz-kayit').count()===0,m('doğrulanmış kayıtta doğrulanmadı satırı'))});
    await durum('R11 OFF '+w+'x'+h,{off:{bulundu:true,db:'food',ad:'Deneme Bisküvi',marka:'',metin:{tr:RISKLI}}},async(p,m)=>{
      await p.evaluate(k=>barkodIsle(k),KOD);await sonuc(p);ok(await p.locator('#sonuc .oz-urun').count()===1&&await p.locator('#sonuc .oz-kayit').count()===0,m('Open Food Facts kaydında kullanıcı kaydı satırı'))});
  }

  // R8, R9
  {
    const {ctx,p,errs}=await ac({width:390,height:844});
    const yaz=async(tur,metin)=>{await p.click('#m-'+tur);await p.evaluate(async([tur,metin])=>{if(tur==='koz')await loadK();if(tur==='tem')await loadT();document.getElementById('sonuc').textContent='';document.getElementById('metin').value=metin;run()},[tur,metin]);
      await p.waitForSelector('#sonuc .resbar')};
    const satirlar=()=>oku(p,()=>[...document.querySelectorAll('#sonuc .sumbox .srow')].map(e=>e.innerText.replace(/\s+/g,' ')));
    await yaz('koz','Ingredients: Aqua, Linalool, Butylphenyl Methylpropional, Limonene, Citral, Methylisothiazolinone, Phenoxyethanol, PTFE, Talc.');
    let s=await satirlar();const bul=x=>s.findIndex(y=>y.includes(x));
    ok(bul('TALC')>-1&&bul('PTFE')>-1&&bul('PTFE')<bul('TALC'),'R8: ağır düzey (PTFE) dikkatten (TALC) sonra '+JSON.stringify(s));
    // Koku alerjeni dört madde: biri (yasaklı olan) başka satırda; "3" toplam gibi okunurdu
    for(const ad of ['LINALOOL','PHENOXYETHANOL'])ok(bul(ad)>-1&&!/\d/.test(s[bul(ad)]),'R8: eksik sayı yazılmış '+s[bul(ad)]);
    await yaz('koz','Ingredients: Aqua, Linalool, Limonene, Glycerin.');s=await satirlar();
    ok(bul('LINALOOL')>-1&&/\b2\b/.test(s[bul('LINALOOL')]),'R8: tam listede sayı yok '+JSON.stringify(s));
    await yaz('koz','Ingredients: Aqua, Salicylic Acid, Triclosan.');s=await satirlar();
    ok(bul('TRICLOSAN')>-1&&bul('SALICYLIC ACID')>-1&&bul('TRICLOSAN')!==bul('SALICYLIC ACID'),'R8: düzeyi farklı iki madde aynı satırda '+JSON.stringify(s));
    const cipler=()=>oku(p,()=>[...document.querySelectorAll('#sonuc .oz-cip')].map(e=>e.textContent));
    for(const [tur,metin,var_,yok] of [['koz','Ingredients: Aqua, Butylphenyl Methylpropionl, Glycerin.',/benzer yazım/,/içerebilir/],['gida','İçindekiler: un, tartrazn, su.',/benzer yazım/,/içerebilir/],
      ['gida','İçindekiler: un, su. Eser miktarda E110 içerebilir.',/içerebilir/,/benzer yazım/],['gida','İçindekiler: un, E110, su.',/E110/,/benzer yazım|içerebilir/]]){
      await yaz(tur,metin);const c=await cipler();ok(c.length===1&&var_.test(c[0])&&!yok.test(c[0]),'R9 '+metin+': '+JSON.stringify(c))}
    // Temizlikte iki düzey: ağır olan önce, düzey sözcüğü kartınkiyle aynı
    await yaz('tem','Tehlike! H314 Ciddi cilt yanıklarına ve göz hasarına yol açar. İçindekiler: methylisothiazolinone, limonene.');let c=await cipler();
    ok(c.length===2&&/H314.*Ciddi tehlike$/.test(c[0])&&/METHYLISOTHIAZOLINONE.*Dikkat$/.test(c[1]),'R8: temizlikte ağır düzey önce değil '+JSON.stringify(c));
    // "Durum doğrulanmadı" riskli sayılmaz. Veride bugün böyle madde yok (23.12.2026): düzey burada değiştirilir
    await yaz('gida','İçindekiler: un, E100, E110.');ok((await cipler()).length===1,'ön koşul: E100 riskli görünüyor');
    await p.evaluate(()=>{IDX.byId.E100.risk_level='unrated'});await yaz('gida','İçindekiler: un, su, E100, E110.');c=await cipler();
    ok(await p.locator('#sonuc .res.u').count()>0,'ön koşul: durumu doğrulanmamış kart çizilmedi');
    ok(c.length===1&&/E110/.test(c[0]),'R8: durumu doğrulanmamış madde çipte '+JSON.stringify(c));
    ok(!errs.length,'R8: sayfa hatası '+errs.join(' | '));await ctx.close();
  }
};
