// Arayüz testi, 18. grup: sonuca dönüş ve yapıştırma (denetim UX-02, UX-06; 22.12.2026). Ana davranış test/kabul/sonuca_donus.js ve
// yapistir_gorunur.js'te; burada onların görmediği köşeler: barkod kaynağı ve doğrulanmamış okuma dönüşte korunur, geçmiş ve aylık özet
// değişmez, veri gelmeden çıkılınca sonuç kaybolmaz, metni boşaltan başka yollar saklananı siler, bozuk kayıt; geç gelen veride yapıştırma.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const {newPage,watch,scan,ACILIS}=require('./ortak.js');
const GIDA='  İçindekiler: Şeker, süt tozu, E250, su.\n',KOZ='Ingredients: Aqua, Glycerin, Methylparaben, Parfum.';
const sonuc=p=>p.waitForSelector('#sonuc .resbar',{timeout:15000});
const don=async p=>{await p.click('#sonucadon');await p.waitForURL(/ocr\.html$/);await sonuc(p)};
const sakli=p=>p.evaluate(()=>sessionStorage.getItem('umi_son_sonuc'));
const kayit=p=>p.evaluate(()=>JSON.stringify([localStorage.getItem('taramalar'),aylikOzet(aylikLoad(),ayAnahtar(Date.now())),localStorage.getItem('rozetler')]));

module.exports=async({br,B,opt,ok})=>{
  const durum=async(ad,o,fn)=>{const ctx=await br.newContext({...opt,reducedMotion:'reduce',...o}),errs=[],p=await newPage(ctx);watch(p,errs);
    try{await p.goto(B+'ocr.html');await p.waitForFunction(ACILIS,null,{timeout:15000});await fn(p,m=>ad+': '+m);ok(!errs.length,ad+': sayfa hatası: '+errs.join(' | '))}
    catch(e){ok(false,ad+' durdu: '+e.message.split('\n')[0])}finally{await ctx.close()}};

  // 1. Kozmetik, 320x568: tür, metin (boşluklarıyla), kayıt kimliği döner; geçmiş, aylık özet, rozet değişmez; özet ilk ekranda
  await durum('1',{viewport:{width:320,height:568}},async(p,m)=>{
    await scan(p,'koz',KOZ);await scan(p,'gida',GIDA);await sonuc(p);
    // Geçmişteki eski kayıt açık: dönüş onu yeni tarama gibi yazarsa sıra değişir
    await p.evaluate(()=>sonAcHak(histLoad().filter(x=>x.mode==='koz')[0],null));await p.waitForFunction(()=>MODE==='koz'&&/Methylparaben/i.test(document.getElementById('sonuc').textContent));
    await p.evaluate(()=>{document.getElementById('metin').value+='\n '});
    const once=await kayit(p),id=await p.evaluate(()=>HCUR);
    await p.goto(B+'yontem.html');await don(p);
    const s=await p.evaluate(()=>({m:document.getElementById('metin').value,mod:MODE,id:HCUR,g:sonucGorunur(),y:scrollY}));
    ok(s.m===KOZ+'\n '&&s.mod==='koz'&&s.id===id,m('metin, tür ya da kayıt kimliği değişti '+JSON.stringify(s)));
    ok(s.g,m('dönüşte özet görünür alanda değil '+JSON.stringify(s)));
    ok(await kayit(p)===once,m('dönüş geçmişi, aylık özeti ya da rozetleri değiştirdi'));
    // Yenileme eskisi gibi: sonuç yerine Son Okutulanlar
    await p.goto(B+'ocr.html');await sonuc(p);await p.reload();await p.waitForSelector('#son button',{timeout:8000}).catch(()=>{});
    ok(await p.isVisible('#son button')&&await p.inputValue('#metin')==='',m('yenilemede Son Okutulanlar yerine eski sonuç geldi'));
    await p.evaluate(()=>sonAcHak(histLoad().filter(x=>x.mode==='koz')[0],null));await sonuc(p);await p.goto(B+'yontem.html');await don(p);
    // Elle düzeltme aynı kaydı günceller, yenisini açmaz
    const n=await p.evaluate(()=>histLoad().length);
    await p.locator('#metin').evaluate(e=>{e.value+=' Linalool.';e.dispatchEvent(new Event('input'))});
    await p.waitForFunction(()=>histLoad().some(x=>/Linalool/.test(x.text)),null,{timeout:8000}).catch(()=>{});
    ok(await p.evaluate(()=>histLoad().length)===n&&await p.evaluate(i=>/Linalool/.test((histLoad().filter(x=>x.id===i)[0]||{}).text),id),m('dönüşten sonraki düzeltme aynı kaydı güncellemedi'));
  });

  // 2. Barkodla bulunan ürün: kaynak kartı döner
  await durum('2',{},async(p,m)=>{
    await p.evaluate(()=>barkodGoster('8690504012344',{kaynak:'off',db:'food',tur:'gida',ad:'Deneme Bisküvi',marka:'',metin:{tr:'Şeker, süt tozu, E322, su.'},t:null}));await sonuc(p);
    const kart=()=>p.evaluate(()=>[...document.querySelectorAll('#sonuc .bkaynak')].map(x=>x.textContent).join('|'));
    const k0=await kart();ok(/Deneme Bisküvi/.test(k0),m('ön koşul: kaynak kartı yok: '+k0));
    await p.goto(B+'ansiklopedi.html');await don(p);
    ok(await kart()===k0,m('dönüşte barkod kaynak kartı farklı: '+await kart()));
    // Bulunamayan barkodun kartı metni boşaltır: eski ürünün sonucu geri gelmemeli
    await p.evaluate(()=>barkodYok('8690504012351',null));
    await p.goto(B+'ansiklopedi.html');await p.waitForLoadState('networkidle');
    ok(await p.isHidden('#sonucadon')&&await sakli(p)===null,m('bulunamayan barkoddan sonra eski ürüne "Sonuca dön" sunuldu'));
  });

  // 3. Barkodla eşleşen fotoğraf metni: yanıtlanmamış katkı sorusu yeniden kurulur; doğrulanmamış okumada dönüşten sonra da sorulmaz (okuma.md §6)
  // İşaretin iki kaynağı da (son okuma: OKU.dogrulanmadi; yalnız metin: OKU.suphe, ör. ardından tablo fotoğrafı okunmuş) saklanır ve dönüşte
  // metne bağlı geri gelir: dönüşten sonraki doğrulanmış bir tablo okuması engeli kaldırmaz (bütünleştirme, 22.12.2026)
  for(const [ad,isaret] of [['doğrulanmış',null],['doğrulanmamış',"son"],['doğrulanmamış (yalnız metin)',"metin"]])await durum('3 '+ad,{},async(p,m)=>{
    const dogrulanmadi=!!isaret;
    await p.evaluate(([x,d])=>{barkodYok('8690504012351',null);if(d==="son")OKU.dogrulanmadi=true;if(d==="metin")OKU.suphe.push({n:OKU.n,tx:x.trim()});document.getElementById('metin').value=x;HSCAN=HOCR=true;barkodFoto();run()},[await p.evaluate(()=>t('ornek.gida')),isaret]);await sonuc(p);
    const soru=()=>p.evaluate(()=>document.getElementById('sonuc').textContent.includes(t('barkod.katki_soru')));
    ok(await soru()===!dogrulanmadi,m('ön koşul: katkı sorusu beklenen gibi değil'));
    await p.goto(B+'ansiklopedi.html');await don(p);
    ok(await soru()===!dogrulanmadi,m('dönüşte katkı sorusu '+(dogrulanmadi?'çıktı':'kayboldu')));
    ok(await p.evaluate(()=>okuDogrulanmadi())===dogrulanmadi,m('doğrulanmamış okuma işareti korunmadı'));
    ok(await p.evaluate(()=>{OKU.dogrulanmadi=false;return okuDogrulanmadi()})===dogrulanmadi,m('işaret metne bağlı değil: sonraki doğrulanmış okuma (tablo fotoğrafı) engeli kaldırır'));
  });

  // 4. Dönüşte veri gelmeden yeniden çıkılırsa sonuç kaybolmaz; metni silinip beklenmeden çıkılırsa saklanan da gider
  await durum('4',{},async(p,m)=>{
    await scan(p,'gida',GIDA);await sonuc(p);
    await p.goto(B+'ansiklopedi.html');
    let birak;const bekle=new Promise(r=>{birak=r});
    await p.route(/\/i18n\/tr\.json|\/data\/e_kod[^/]*\.json|\/data\/bilesenler\.json/,async r=>{await bekle;await r.continue().catch(()=>{})});
    await p.click('#sonucadon');await p.waitForFunction(()=>typeof sonucSakla==='function');
    await p.goto(B+'yontem.html',{waitUntil:'commit'});birak();await p.waitForLoadState('load');await p.unrouteAll({behavior:'ignoreErrors'});   // yüklenirken kaldırılırsa bekleyen istekler yutulur, sayfa asılı kalır
    await p.waitForSelector('#sonucadon:not([hidden])',{timeout:8000}).catch(()=>{});
    ok(await p.isVisible('#sonucadon'),m('veri gelmeden çıkınca sonuç kayboldu'));
    // Metin kutuya kondu, liste henüz gelmedi ("yükleniyor" yazısı): yine kaybolmaz
    let birak2;const bekle2=new Promise(r=>{birak2=r});
    await p.route(/\/data\/e_kod[^/]*\.json/,async r=>{await bekle2;await r.continue().catch(()=>{})});
    await p.click('#sonucadon');await p.waitForFunction(()=>typeof MODE!=='undefined'&&!!document.getElementById('metin').value,null,{timeout:8000});
    ok(!await p.$('#sonuc .resbar'),m('ön koşul: liste geciktirilemedi'));
    await p.goto(B+'yontem.html',{waitUntil:'commit'});birak2();await p.waitForLoadState('load');await p.unrouteAll({behavior:'ignoreErrors'});
    await p.waitForSelector('#sonucadon:not([hidden])',{timeout:8000}).catch(()=>{});
    ok(await p.isVisible('#sonucadon'),m('liste yüklenirken çıkınca sonuç kayboldu'));
    await don(p);ok(await p.inputValue('#metin')===GIDA,m('metin farklı'));
    await p.locator('#metin').evaluate(e=>{e.value='';e.dispatchEvent(new Event('input'));location.href='ansiklopedi.html'});   // 600 ms'lik analiz beklenmeden
    await p.waitForURL(/ansiklopedi/);await p.waitForLoadState('networkidle');
    ok(await p.isHidden('#sonucadon')&&await sakli(p)===null,m('silinen metnin sonucu saklı kaldı'));
  });

  // 5. Bozuk kayıt: hata yok, bağlantı yok, sonuç yok
  await durum('5',{},async(p,m)=>{
    for(const x of ['{','5','{"mode":"x","text":3}','{"mode":"gida","text":"  "}']){
      await p.goto(B+'yontem.html');await p.evaluate(v=>sessionStorage.setItem('umi_son_sonuc',v),x);
      await p.reload();ok(await p.isHidden('#sonucadon'),m('bozuk kayıtta bağlantı görünüyor: '+x));
      await p.goto(B+'ocr.html');await p.waitForFunction(ACILIS,null,{timeout:15000});
      ok(await p.inputValue('#metin')===''&&!await p.$('#sonuc .resbar'),m('bozuk kayıt sonuç üretti: '+x));
    }
  });

  // 6. Kozmetik verisi geç gelirken yapıştırma: veri gelince sonuç görünür. Arada elle yazılırsa gecikmeli kaydırma olmaz. Boşluk yapıştırınca odak kalır.
  for(const yazar of [false,true])await durum('6 '+(yazar?'sonra yazan':'yalnız yapıştıran'),{viewport:{width:320,height:568}},async(p,m)=>{
    let birak;const bekle=new Promise(r=>{birak=r});
    await p.route('**/data/kozmetik*.json',async r=>{await bekle;await r.continue()});
    await p.click('#m-koz');await p.click('#yapistir');
    const yap=v=>p.evaluate(v=>{const e=document.getElementById('metin');e.value=v;e.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste'}))},v);
    const odak=()=>p.evaluate(()=>document.activeElement===document.getElementById('metin'));
    await yap('  \n');ok(await odak(),m('boşluk yapıştırınca odak kutudan çıktı'));
    await yap(KOZ);ok(!await odak(),m('yapıştırınca odak kutuda kaldı'));
    if(yazar){await p.focus('#metin');await p.keyboard.type('a')}
    const y=await p.evaluate(()=>scrollY);birak();await sonuc(p);
    if(yazar)ok(await p.evaluate(()=>scrollY)<=y&&await odak(),m('yazarken sayfa sonuca kaydı ('+y+' → '+await p.evaluate(()=>scrollY)+')'));
    else ok(await p.evaluate(()=>sonucGorunur()),m('geç gelen veride yapıştırılan metnin sonucu görünür alanda değil'));
  });
};
