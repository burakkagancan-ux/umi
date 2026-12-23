// Arayüz testi, 18. grup: denetim verisi inmeyince yanlış güvence verilmez (denetim ONYUZ-01, ONYUZ-07; 22.12.2026). Kabul testi
// test/kabul/veri_eksik.js'in görmediği köşeler: geçmiş kaydı, tek "Yeniden dene", ikinci kez düşen deneme, kendiliğinden yeniden
// isteme, kozmetik ve temizlik türleri, alerjen sözlüğü, marka listesinin gereksiz yeniden çizmemesi.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const {newPage,watch,yerlesince}=require('./ortak.js');
const K=require('./koken_ortak.js');
module.exports=async({br,B,opt,ok})=>{
  const GIDA='İçindekiler: süt tozu, fındık, asitlik düzenleyici (E330).',KOZ='Ingredients: Aqua, Glycerin, Parfum, Phenoxyethanol, Linalool.',
    TEM='İçindekiler: %5-15 anyonik yüzey aktif maddeler, parfüm. DİKKAT. Cilt tahrişine yol açar.';
  const GUVENCE=/bulunamadı|Özel uyarı yok|Özet/,KART='#sonuc .verieksik';
  const tekrar=p=>p.getByRole('button',{name:'Yeniden dene',exact:true});
  const gecmis=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('taramalar')||'[]').length);
  const gor=(p,s,ms)=>p.waitForSelector(s,{timeout:ms||12000}).then(()=>true,()=>false);
  // bozuk: {dosya adı: true} olanlar 503; sonradan false yapılınca dosya gelir. istek: dosya başına istek sayısı
  async function ac(bozuk,tur,profil){
    const ctx=await br.newContext(opt),errs=[],istek={},p=await newPage(ctx);watch(p,errs);
    await p.addInitScript(([tur,profil])=>{if(localStorage.getItem('hazir18'))return;localStorage.setItem('hazir18','1');localStorage.setItem('dil','tr');localStorage.setItem('ulke','TR');
      localStorage.setItem('tur',tur);if(profil)localStorage.setItem('profil',JSON.stringify(profil))},[tur||'gida',profil||null]);
    for(const f of Object.keys(bozuk))await p.route('**/data/'+f+'.json',r=>{istek[f]=(istek[f]||0)+1;return bozuk[f]===true||bozuk[f]>=istek[f]?r.fulfill({status:503,body:''}):r.continue()});
    await p.goto(B+'ocr.html');await p.waitForFunction(()=>!document.getElementById('m-koz').disabled);
    return {ctx,p,errs,istek,yaz:m=>p.evaluate(m=>{document.getElementById('metin').value=m;HSCAN=HOCR=true;run()},m)};
  }

  const yazP=(p,m)=>p.evaluate(m=>{document.getElementById('metin').value=m;HSCAN=HOCR=true;run()},m);

  // 1) Bileşen verisi yok: kart, geçmiş kaydı yok, güvence yazısı yok; ikinci deneme de düşünce kart ve odak geri gelir; başarıda tek kayıt
  {const bozuk={bilesenler:true},{ctx,p,errs,yaz}=await ac(bozuk,'gida',{al:['milk'],alOzel:['fındık']});
    await yaz(GIDA);ok(await gor(p,KART),'gıda: bileşen verisi yokken kart çizilir');
    const s=await p.textContent('#sonuc');
    ok(!GUVENCE.test(s),'gıda: kartla birlikte Özet/bulunamadı yazısı yok: '+s.slice(0,200));
    ok(/Seçtiğiniz alerjen var/.test(s)&&/fındık/i.test(s),'gıda: elle eklenen alerjen metinde varsa kartın altında yine söylenir');
    ok(await gecmis(p)===0,'gıda: veri yokken geçmişe kayıt yazılmaz');
    ok(/yüklenemedi/.test(await p.textContent('#st'))&&await p.locator('#st').isVisible(),'gıda: durum satırı listelerin yüklenemediğini söyler');
    await yaz('zzqx wwkk');await gor(p,KART);
    ok(!GUVENCE.test(await p.textContent('#sonuc')),'gıda: tanınmayan metinde de "bulunamadı" yazmaz');
    await p.evaluate(()=>{BARKOD={kod:'8690000000000',foto:true}});await yaz(GIDA);await gor(p,KART);
    ok(!await p.locator('#sonuc .bkaynak').count(),'gıda: veri yokken barkod akışı "tanınmadı" demez');await p.evaluate(()=>{BARKOD=null});
    // Aynı adlı iki düğme olmaz: hangi hata sonraysa düğme onun
    await p.evaluate(()=>durumEylem('okuma hatası',t('ocr.tekrar'),()=>{}));
    ok(await tekrar(p).count()===1&&await p.locator('.verieksik').count()===1,'okuma hatası kartın üstüne gelince tek "Yeniden dene" kalır');
    await yaz(GIDA);await gor(p,KART+' button');
    ok(await tekrar(p).count()===1,'kart yeniden çizilince okuma hatasının düğmesi kalkar');
    await p.evaluate(()=>karsOpen(null,null));   // iki kayıt yok: yalnız hata vermediği
    await tekrar(p).click();await p.waitForSelector(KART,{state:'detached',timeout:3000}).catch(()=>{});
    ok(await gor(p,KART),'gıda: yeniden deneme de düşerse kart geri gelir');
    ok(await p.evaluate(()=>document.activeElement&&document.activeElement.textContent)==='Yeniden dene','gıda: odak yeni "Yeniden dene" düğmesinde');
    bozuk.bilesenler=false;await tekrar(p).click();
    ok(await gor(p,'#sonuc .resbar'),'gıda: dosya gelince normal sonuç çizilir');
    ok(await gecmis(p)===1,'gıda: başarılı denemeden sonra geçmişte tek kayıt: '+await gecmis(p));
    ok(!/yüklenemedi/.test(await p.textContent('#st')),'gıda: "yüklenemedi" durum yazısı kalkar: '+await p.textContent('#st'));
    ok(!errs.length,'gıda: sayfa hatası yok: '+errs.join(' | '));await ctx.close()}

  // 2) Geçici hata (ilk iki istek 503): kullanıcı bir şey yapmadan sonuç gelir, kart hiç çizilmez
  {const {ctx,p,istek,yaz}=await ac({bilesenler:2});
    await p.evaluate(()=>{window.KG=0;new MutationObserver(()=>{if(document.querySelector('.verieksik'))KG++}).observe(document.getElementById('sonuc'),{childList:true,subtree:true})});
    await yaz(GIDA);ok(await gor(p,'#sonuc .resbar')&&istek.bilesenler===3,'geçici hata: üçüncü istekte sonuç gelir ('+istek.bilesenler+' istek)');
    ok(await p.evaluate(()=>KG)===0,'geçici hata: kart bir an bile çizilmez');await ctx.close()}

  // 3) Katkı listesi (e_kodlari) yok: aynı kart; bağlantı geri gelince kendiliğinden düzelir
  {const bozuk={e_kodlari:true},{ctx,p,yaz}=await ac(bozuk);
    await yaz(GIDA);ok(await gor(p,KART)&&!GUVENCE.test(await p.textContent('#sonuc'))&&await gecmis(p)===0,'katkı listesi yokken de aynı kart, kayıt yok');
    bozuk.e_kodlari=false;await p.evaluate(()=>window.dispatchEvent(new Event('online')));
    ok(await gor(p,'#sonuc .resbar'),'bağlantı geri gelince sonuç kendiliğinden çizilir');await ctx.close()}

  // 4) Kozmetik ve temizlik: listelerden biri (INCI ad listesi dahil) yoksa sonuç yerine kart
  for(const [tur,dosya,metin] of [['koz','kozmetik_inci',KOZ],['koz','kozmetik',KOZ],['tem','temizlik',TEM],['tem','kozmetik_inci',TEM]]){
    const ad=tur+' / '+dosya,bozuk={[dosya]:true},{ctx,p,errs,yaz}=await ac(bozuk,tur);
    await yaz(metin);ok(await gor(p,KART),ad+': kart çizilir');
    const s=await p.textContent('#sonuc');
    ok(/listesi yüklenemedi/.test(s)&&!GUVENCE.test(s)&&await gecmis(p)===0,ad+': güvence yazısı ve geçmiş kaydı yok: '+s.slice(0,160));
    ok(await tekrar(p).count()===1,ad+': tek "Yeniden dene"');
    bozuk[dosya]=false;await tekrar(p).click().catch(()=>{});
    ok(await gor(p,'#sonuc .resbar')&&await gecmis(p)===1,ad+': yeniden deneme sonucu çizer, tek kayıt');
    ok(!errs.length,ad+': sayfa hatası yok: '+errs.join(' | '));await ctx.close();
  }
  // 4b) Gıda sonucu ekrandayken kozmetiğe geçiş: kozmetik verisi yoksa eski gıda sonucu kalmaz, kart gelir
  {const {ctx,p,yaz}=await ac({kozmetik_inci:true});
    await yaz(GIDA);await gor(p,'#sonuc .resbar');await p.click('#m-koz');
    ok(await gor(p,KART)&&!await p.locator('#sonuc .resbar').count(),'türe geçişte veri yoksa eski sonucun yerine kart gelir');await ctx.close()}

  // 5) Alerjen sözlüğü yok: elle eklenen ad yalnız yazıldığı gibi aranır, yeşil "bulunamadı" yerine "denetlenemedi" kartı
  for(const [tur,metin] of [['gida','İçindekiler: şeker, fındık, E330.'],['koz',KOZ]]){
    const {ctx,p,yaz}=await ac({alerjen_sozluk:true},tur,{alOzel:['kiwi']});
    await yaz(metin);await gor(p,'#sonuc .resbar');const s=await p.textContent('#sonuc');
    ok(/Elle eklediğiniz adlar tam denetlenemedi/.test(s)&&!/Seçtiğiniz alerjenler metinde bulunamadı/.test(s),tur+': sözlük yokken yeşil alerjen kartı yok: '+s.slice(0,200));
    await ctx.close();
  }

  // 6) Marka listesi: eşleşme yoksa geç gelişi sonucu yeniden çizmez; hiç gelmezse tanınmayan metinde de satır var
  {const ctx=await br.newContext(opt),p=await newPage(ctx);let birak;const bekle=new Promise(r=>birak=r);
    await p.addInitScript(()=>{localStorage.setItem('dil','tr');localStorage.setItem('ulke','TR')});
    await p.route('**/data/tagsis.json',async r=>{await bekle;await r.continue()});
    await p.goto(B+'ocr.html');await p.waitForFunction(()=>typeof IDX!=='undefined'&&IDX);
    await p.evaluate(m=>{document.getElementById('metin').value=m;run();document.querySelector('#sonuc .resbar').dataset.iz='1'},GIDA);
    ok(!/marka denetimi yapılamadı/.test(await p.textContent('#sonuc')),'liste yalnız yavaşsa "yapılamadı" yazmaz');
    birak();await p.waitForFunction(()=>!!BRANDS);
    ok(await p.locator('#sonuc .resbar[data-iz="1"]').count()===1,'eşleşme yoksa geç gelen liste sonucu yeniden çizmez');await ctx.close()}
  {const bozuk={tagsis:true},{ctx,p,yaz}=await ac(bozuk);
    await p.waitForFunction(()=>typeof IDX!=='undefined'&&IDX);await yaz('zzqx wwkk');
    ok(await gor(p,'#sonuc .markayok'),'liste alınamadı: tanınmayan metinde de satır var');
    await yaz(GIDA);ok(await p.locator('#sonuc .markayok').count()===1,'liste alınamadı: sonuçta tek satır');
    bozuk.tagsis=false;await p.evaluate(()=>window.dispatchEvent(new Event('online')));
    ok(await p.waitForSelector('#sonuc .markayok',{state:'detached',timeout:8000}).then(()=>true,()=>false),'bağlantı geri gelince satır kalkar');await ctx.close()}

  // 7) Yeniden deneme sürerken metin kutusuna geçen kullanıcının odağı alınmaz (bozma turu); başarılı denemeden sonra da
  {const bozuk={bilesenler:true,kozmetik_inci:true},{ctx,p,yaz}=await ac(bozuk);
    const kutuda=()=>p.evaluate(()=>{document.getElementById('okunan').open=true;const m=document.getElementById('metin');m.focus();return document.activeElement===m}),odak=()=>p.evaluate(()=>document.activeElement.id);
    await yaz(GIDA);await gor(p,KART);await tekrar(p).click();
    ok(await kutuda()&&!await p.locator(KART).count(),'odak ölçümü: deneme sürerken metin kutusunda');
    ok(await gor(p,KART)&&await odak()==='metin','düşen deneme yazan kullanıcının odağını almaz: '+await odak());
    bozuk.bilesenler=false;await tekrar(p).click();await gor(p,'#sonuc .resbar');
    await p.evaluate(()=>setMode('koz',false));await kutuda();
    ok(await gor(p,KART)&&await odak()==='metin','başarılı denemeden sonra başka türün kartı da odağı almaz: '+await odak());await ctx.close()}

  // 8) Tür değişince önceki türün sonucu ("alerjen bulunamadı" dahil) yeni listenin yüklenmesi boyunca kalmaz (bozma turu)
  {const {ctx,p,yaz}=await ac({kozmetik_inci:true,temizlik:true},'gida',{al:['fish']});
    for(const m of ['koz','tem']){
      await p.evaluate(()=>setMode('gida',false));await p.waitForFunction(()=>IDX);await yaz(GIDA);await gor(p,'#sonuc .resbar');
      const s=await p.evaluate(m=>{const o=document.getElementById('sonuc'),once=o.textContent;setMode(m,false);return {once,sonra:o.textContent}},m);
      ok(/metinde bulunamadı/.test(s.once),m+': geçişten önce gıda sonucu ekranda');
      ok(!GUVENCE.test(s.sonra)&&/yükleniyor/.test(s.sonra),m+': geçişte eski sonuç yerine "yükleniyor": '+s.sonra.slice(0,160));
      ok(await gor(p,KART),m+': liste gelmeyince kart');
    }await ctx.close()}

  // 9) Geç gelen marka listesi yalnız kendi yerini doldurur: açık besin formu, açılmış bölüm ve rozet kartı bozulmaz (bozma turu)
  for(const gelir of [true,false]){const ad='geç marka listesi '+(gelir?'(marka var)':'(alınamadı)'),ctx=await br.newContext(opt),errs=[],p=await newPage(ctx);watch(p,errs);let birak;const bekle=new Promise(r=>birak=r);
    await p.addInitScript(()=>{localStorage.setItem('dil','tr');localStorage.setItem('ulke','TR')});
    await p.route('**/data/tagsis.json',async r=>{await bekle;await (gelir?r.continue():r.fulfill({status:503,body:''}))});
    await p.goto(B+'ocr.html');await p.waitForFunction(()=>typeof IDX!=='undefined'&&IDX);
    const marka=await p.evaluate(async()=>{const d=await (await fetch('data/tagsis.json?dogrudan')).json(),b=buildBrands(d);for(const l of Object.values(d.listeler))for(const k of l){const m=String(k.Marka||'').trim();if(/^[A-Z]{7,14}$/.test(m)&&findBrands(m+' süt tozu',b).length)return m}});
    ok(!!marka,ad+': veride tek sözcüklü marka var');
    await yazP(p,marka+' '+GIDA);await p.waitForSelector('#sonuc .resbar');
    await p.evaluate(()=>{document.querySelector('#sonuc .resbar').dataset.iz='1'});
    await p.locator('#sonuc .besin button').last().click();await p.fill('.bform input[data-alan="kcal"]','250');
    birak();await p.waitForFunction(()=>BRANDS||BRANDS_YOK,null,{timeout:12000});
    ok(await gor(p,gelir?'#sonuc .markayer .res:not(.markayok)':'#sonuc .markayok',6000),ad+': uyarı ya da satır gelir');
    ok(await p.locator('#sonuc .resbar[data-iz="1"]').count()===1,ad+': sonuç baştan çizilmez');
    await p.locator('.bform .brad button').first().click();await p.locator('.bform > button').first().click();
    ok(await p.waitForFunction(()=>/250 kcal/.test(document.querySelector('#sonuc .besin').textContent),null,{timeout:4000}).then(()=>true,()=>false),ad+': o sırada girilen besin değeri ekrana gelir');
    ok(await gecmis(p)===1&&!errs.length,ad+': tek geçmiş kaydı, sayfa hatası yok: '+errs.join(' | '));await ctx.close()}

  // 10) Alerjen sözlüğü sonradan gelirse (bağlantı geri gelince) "tam denetlenemedi" kartı sayfa yenilenmeden kalkar (bozma turu)
  {const bozuk={alerjen_sozluk:true},{ctx,p,yaz}=await ac(bozuk,'gida',{alOzel:['kiwi']});
    await yaz('İçindekiler: şeker, E330.');await gor(p,'#sonuc .resbar');
    ok(/tam denetlenemedi/.test(await p.textContent('#sonuc')),'sözlük yok: gri kart');
    bozuk.alerjen_sozluk=false;await p.evaluate(()=>window.dispatchEvent(new Event('online')));
    ok(await p.waitForFunction(()=>!/tam denetlenemedi/.test(document.getElementById('sonuc').textContent),null,{timeout:8000}).then(()=>true,()=>false)&&await gecmis(p)===1,'bağlantı gelince sözlük yeniden istenir, kart kalkar, tek kayıt');await ctx.close()}

  // 11) Biçimi bozuk liste (200 ile {}) de "yüklenemedi" sayılır; metin silinince eski kart yerine "önce metin" (bozma turu)
  {const ctx=await br.newContext(opt),errs=[],p=await newPage(ctx);watch(p,errs);let bozuk=true;
    await p.addInitScript(()=>{localStorage.setItem('dil','tr');localStorage.setItem('ulke','TR')});
    await p.route('**/data/bilesenler.json',r=>bozuk?r.fulfill({status:200,contentType:'application/json',body:'{}'}):r.continue());
    await p.goto(B+'ocr.html');await p.waitForFunction(()=>!document.getElementById('m-koz').disabled);await yazP(p,GIDA);
    ok(await gor(p,KART,6000),'biçimi bozuk liste: kart çizilir');
    await yazP(p,'');ok(/Önce metin girin/.test(await p.textContent('#sonuc')),'veri yokken boş metin: "önce metin": '+(await p.textContent('#sonuc')).slice(0,120));
    await yazP(p,GIDA);bozuk=false;await tekrar(p).click({timeout:3000}).catch(()=>{});
    ok(await gor(p,'#sonuc .resbar',6000)&&!errs.length,'biçimi bozuk liste düzelince sonuç gelir, sayfa hatası yok: '+errs.join(' | '));await ctx.close()}

  // 12) Küçük ekranda (320x568) geçmişten açılan kozmetik kaydında "Yeniden dene" kaydırmadan görünür (alt menünün arkasında kalıyordu:
  //     562–606, menü 501); metin kutusuna yazan kullanıcıda da düğme görünür, yazdığı kutu ekranda ve odak onda kalır (bütünleştirme, 22.12.2026)
  for(const yol of ['gecmis','yazan']){
    const ctx=await br.newContext({...opt,viewport:{width:320,height:568},reducedMotion:'reduce'}),errs=[],p=await newPage(ctx);watch(p,errs);
    await p.addInitScript(([K,yol])=>{if(localStorage.getItem('hazir18'))return;localStorage.setItem('hazir18','1');localStorage.setItem('dil','tr');localStorage.setItem('ulke','TR');
      localStorage.setItem('tur','koz');if(yol==='gecmis')localStorage.setItem('taramalar',JSON.stringify([{id:'g1',t:Date.now()-5000,mode:'koz',name:'Tarama 1',text:K,oz:{u:0,d:0,top:[]}}]))},[KOZ,yol]);
    await p.route('**/data/kozmetik*.json',r=>r.fulfill({status:503,body:''}));
    await p.goto(B+'ocr.html');await p.waitForFunction(()=>!document.getElementById('m-koz').disabled);
    if(yol==='gecmis')await p.locator('#son button.kitem').first().click();
    else await p.evaluate(m=>{const e=document.getElementById('metin'),d=e.closest('details');if(d)d.open=true;e.focus();e.value=m;HSCAN=HOCR=true;run()},KOZ);
    ok(await gor(p,KART+' button',15000),'12 '+yol+': kart çizilir');
    // [düğme görünür mü, metin kutusunun görünen yüksekliği (px), odak]
    const olc=()=>p.evaluate(()=>{const b=document.querySelector('#sonuc .verieksik button').getBoundingClientRect(),tb=document.querySelector('.tabbar').getBoundingClientRect().top,
      m=document.getElementById('metin').getBoundingClientRect();
      return JSON.stringify([b.top>=0&&b.bottom<=tb,Math.round(Math.max(0,Math.min(m.bottom,tb)-Math.max(m.top,0))),document.activeElement.id])});
    const o=JSON.parse(await yerlesince(olc,4000,300));
    if(yol==='gecmis')ok(o[0]===true,'12 geçmişten açılan kayıt: "Yeniden dene" kaydırmadan görünmüyor '+JSON.stringify(o));
    else ok(o[0]===true&&o[1]>=100&&o[2]==='metin','12 yazan kullanıcı: düğme görünmüyor, yazdığı kutu ekrandan çıktı ya da odak alındı '+JSON.stringify(o));
    ok(!errs.length,'12 '+yol+': sayfa hatası yok: '+errs.join(' | '));await ctx.close()}

  // 13) Kural (belgeler/mimari/besin.md): sonuç alanında yalnız "yükleniyor" yazısı varken kutudaki metin değerlendirilmez: barkod bağı olduğu gibi
  //     kalır, "tanınmadı" notu yazılmaz. Yol: barkod okutulur, Kozmetik'e geçilir, kozmetik listesi yavaş iner (koruyucu test, 22.12.2026)
  const {durum,icerik,gir,gorulur,sonuc}=K.kur({br,B,opt,ok}),BULUNAN={bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin:K.IC};
  const yavasKoz=async p=>{let birak;const bekle=new Promise(r=>birak=r);await p.route('**/data/kozmetik_inci.json',async r=>{await bekle;await r.continue().catch(()=>{})});
    await p.click('#m-koz');return birak};
  const alan=p=>p.evaluate(()=>{const o=document.getElementById('sonuc');return {yazi:o.textContent,oge:o.childElementCount}});
  const yukleniyor=s=>/^Kozmetik listeleri yükleniyor…$/.test(s.yazi)&&s.oge===0;
  await durum('13a fotoğrafla eşleşen barkod',{kopru:{metinOku:[K.oku(K.IC,.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);const birak=await yavasKoz(p),s=await alan(p);
    ok(yukleniyor(s),m('liste yüklenirken yalnız "yükleniyor" yazmıyor ("tanınmadı" notu?): '+JSON.stringify(s).slice(0,260)));
    await p.click('#m-gida');await sonuc(p);birak()});
  // Liste inmeden metin değiştirilip geri alınır: bağ sürdüğü için Gıda'ya dönünce ürünün kaynak kartı yine gelir
  await durum('13b bulunan ürün, düzeltme geri alındı',{urun:BULUNAN},async(p,m)=>{
    const kaynak=()=>/etiket fotoğraf/.test((document.querySelector('#sonuc .bkaynak')||{}).textContent||'');
    await p.evaluate(k=>barkodIsle(k),K.KOD);await sonuc(p);ok(await gorulur(p,kaynak),m('ön koşul: bulunan ürünün kaynak kartı yok'));
    const birak=await yavasKoz(p);ok(yukleniyor(await alan(p)),m('ön koşul: "yükleniyor" yazmıyor'));
    // Yazma beklemesi (600 ms) dolunca analiz yapılır: ekrandaki yazı değişmediği için analizin yapıldığı beklemenin bitişinden okunur
    for(const x of [K.IC+' tuz',K.IC]){await gir(p,x);if(!await p.evaluate(()=>runBekliyor()))throw new Error('ön koşul: yazma beklemesi kurulmadı');
      await p.waitForFunction(()=>!runBekliyor(),null,{timeout:8000});ok(yukleniyor(await alan(p)),m('liste yüklenirken başka bir şey çizildi'))}
    await p.click('#m-gida');await sonuc(p);ok(await gorulur(p,kaynak,null,3000),m('metin geri alındığı halde barkod bağı koptu: kaynak kartı yok'));birak()});
};
