// Kabul testi: gıda sonucundan ansiklopedi / Yöntem sayfasına gidip aynı sonuca dönme (kullanıcı isteği; ölçütler D1-D6).
// Kod görülmeden, yalnız istenen davranıştan yazıldı. Her denetim mesajı ölçüt kimliğiyle başlar. Ücretsiz kullanıcı.
//  D1: madde kartındaki "Ansiklopedide oku" (i18n gida.kart.ansiklopedi) ile gidilen sayfanın üstünde "← Sonuca dön" /
//      "← Back to result" (bağlantı ya da düğme); basınca Etiket Oku, aynı sonuç (Özet görünür, metin kutusunda aynı metin).
//  D2: aynı sayfadan alt menüdeki Etiket Oku ile dönünce de aynı sonuç.
//  D3: bu dönüşler geçmiş açma hakkını harcamaz: 7 kez gidip dönülür, sonra geçmişten gerçekten bir kez açılınca
//      "Bugün ücretsiz 4 geçmiş görüntüleme kaldı" görünür (5 haktan yalnız bu açma düşmüş).
//  D4: metin silinip sonuç kaldırıldıysa ansiklopediden dönünce eski sonuç gelmez (ve "Sonuca dön" sunulmaz).
//  D5: yeni oturum (aynı cihaz deposu, yeni tarayıcı bağlamı) Etiket Oku boş açılır; sonuçtan gelmeden girilen
//      ansiklopedide "Sonuca dön" yok.
//  D6: "Bu nasıl değerlendirildi?" (i18n yontem.bag) ile Yöntem sayfası için de D1 ve D2.
const {ac,gorunur,yerlesince,bolumAc}=require('./_ortak.js');

const D={
  tr:{loc:'tr-TR',metin:'İçindekiler: şeker, E171, E330, su.',kart:'E171 · Titanyum dioksit',ans:'Ansiklopedide oku',ansSayfa:'Ne işe yarar?',
    yontem:'Bu nasıl değerlendirildi?',yontemSayfa:'Neden puan vermiyoruz?',don:/Sonuca dön/,menu:'Uygulama bölümleri',oku:'Etiket Oku',ansik:'Ansiklopedi',
    okunan:'Okunan Metin',ph:/Okunan metin burada görünür/,ozet:'Özet',tarama:/^Tarama \d+/},
  en:{loc:'en-US',metin:'Ingredients: sugar, E171, E330, water.',kart:'E171 · Titanium dioxide',ans:'Read in the encyclopedia',ansSayfa:'What does it do?',
    yontem:'How was this assessed?',yontemSayfa:'Why don\'t we give a score?',don:/Back to result/,menu:'App sections',oku:'Read Label',ansik:'Encyclopedia',
    okunan:'Text Read',ph:/appears here/,ozet:'Summary',tarama:/^Scan \d+/},
};
const SINIR=/ücretsiz geçmiş görüntüleme hakkınız doldu|used today's 5 free history views/i;

module.exports=async({br,B,opt,ok})=>{
  const geriDugme=(p,d)=>p.getByRole('link',{name:d.don}).or(p.getByRole('button',{name:d.don}));
  const menuden=(p,d,ad)=>p.getByRole('navigation',{name:d.menu}).getByRole('link',{name:ad}).first().click({timeout:15000});
  async function yaz(p,d,metin){
    const k=p.getByPlaceholder(d.ph);
    await bolumAc(p.getByText(d.okunan,{exact:true}),k,500);
    await k.first().fill(metin);
  }
  async function analiz(p,d,ok2){
    await yaz(p,d,d.metin);
    ok2(await gorunur(p.getByText(d.ozet,{exact:true}),20000),'analiz sonucu çizilmedi');
    await yerlesince(()=>p.locator('body').innerText(),10000,400);
  }
  // Sonuçtan ansiklopediye ('ans') ya da Yöntem'e ('yontem') gider
  async function git(p,d,hedef){
    if(hedef==='ans'){
      await p.getByText(d.kart,{exact:true}).first().click({timeout:15000});
      await p.getByRole('link',{name:d.ans}).first().click({timeout:15000});
    }else await p.getByRole('link',{name:d.yontem}).first().click({timeout:15000});
    const vardi=await gorunur(p.getByText(hedef==='ans'?d.ansSayfa:d.yontemSayfa,{exact:true}),20000);
    await p.waitForLoadState('networkidle');
    return vardi;
  }
  // Etiket Oku'da aynı sonuç ekranda mı
  async function ayniSonuc(p,d){
    const ozet=await gorunur(p.getByText(d.ozet,{exact:true}),8000);
    if(!ozet)return {tamam:false,n:'Özet görünmüyor. Ekran: '+(await p.locator('body').innerText()).replace(/\n+/g,' | ').slice(0,300)};
    await yerlesince(()=>p.locator('body').innerText(),8000,400);
    const metin=await yerlesince(()=>p.getByPlaceholder(d.ph).first().inputValue(),6000,300);
    const kart=await gorunur(p.getByText(d.kart,{exact:true}),5000);
    return {tamam:metin===d.metin&&kart,n:'metin kutusu "'+metin+'", E171 kartı '+(kart?'görünüyor':'görünmüyor')};
  }
  // "Sonuca dön" sayfanın üstünde mi; basar. Döner: basıldı mı
  async function geriBas(p,d,m){
    const g=geriDugme(p,d);
    const vardi=await gorunur(g,6000);
    ok(vardi,m+': "← '+d.don.source+'" bağlantısı/düğmesi görünmüyor');
    if(!vardi){ok(false,m+': düğme olmadığından sayfanın üstünde olduğu ölçülemedi');return false}
    const b=await g.first().boundingBox();
    ok(!!b&&b.y>=0&&b.y+b.height<=200,m+': "Sonuca dön" sayfanın üstünde değil (y='+(b&&Math.round(b.y))+')');
    await g.first().click({timeout:15000});
    return true;
  }
  async function baglam(dil,fn,id,ek){
    const d=D[dil],ctx=await br.newContext({...opt,locale:d.loc,...ek});
    try{const {p,errs}=await ac(ctx,B+'ocr.html');await fn(ctx,p,d);ok(!errs.length,id+' ['+dil+']: sayfa hatası: '+errs.join(' ; '))}
    catch(e){ok(false,id+' ['+dil+']: akış yarıda kaldı: '+String(e.message).split('\n').slice(0,3).join(' '))}
    finally{await ctx.close()}
  }

  // D1, D2 (ansiklopedi) ve D6 (Yöntem): TR ve EN
  for(const dil of ['tr','en'])for(const [hedef,idG,idM] of [['ans','D1','D2'],['yontem','D6/D1','D6/D2']]){
    await baglam(dil,async(ctx,p,d)=>{
      const m=idG+' ['+dil+']';
      await analiz(p,d,(c,n)=>ok(c,m+': '+n));
      ok(await git(p,d,hedef),m+': hedef sayfa açılmadı');
      if(await geriBas(p,d,m)){
        ok(await gorunur(p.getByPlaceholder(d.ph).or(p.getByText(d.okunan,{exact:true})),10000),m+': Etiket Oku\'ya dönülmedi');
        const r=await ayniSonuc(p,d);ok(r.tamam,m+': "Sonuca dön" sonrası aynı sonuç ekranda değil: '+r.n);
      }else ok(false,m+': düğme olmadığından dönüş ölçülemedi');
    },idG);
    await baglam(dil,async(ctx,p,d)=>{
      const m=idM+' ['+dil+']';
      await analiz(p,d,(c,n)=>ok(c,m+': '+n));
      ok(await git(p,d,hedef),m+': hedef sayfa açılmadı');
      await menuden(p,d,d.oku);
      const r=await ayniSonuc(p,d);ok(r.tamam,m+': alt menüden dönünce aynı sonuç ekranda değil: '+r.n);
    },idM);
  }

  // D3: 7 kez gidip dön (sırayla düğmeyle ve alt menüyle), sonra geçmişten bir kez gerçekten aç
  await baglam('tr',async(ctx,p,d)=>{
    await analiz(p,d,(c,n)=>ok(c,'D3: '+n));
    let donus=0,neden='';
    for(let i=0;i<7;i++){
      if(!await git(p,d,'ans')){neden='ansiklopedi açılmadı';break}
      const g=geriDugme(p,d);
      if(i%2===0){if(!await gorunur(g,6000)){neden='"Sonuca dön" yok';break}await g.first().click({timeout:15000})}
      else await menuden(p,d,d.oku);
      const r=await ayniSonuc(p,d);
      if(!r.tamam){neden=r.n;break}
      if(await p.getByRole('dialog',{name:'Umi Premium'}).isVisible()){neden='Umi Premium ekranı çıktı';break}
      if(SINIR.test(await p.locator('body').innerText())){neden='sınır mesajı çıktı';break}
      donus++;
    }
    ok(donus===7,'D3: 7 dönüşün her birinde sonuç görünmeli; başarılı '+donus+'. '+neden);
    const p2=(await ac(ctx,B+'ocr.html')).p;
    await p2.getByRole('button',{name:d.tarama}).first().click({timeout:15000});
    ok(await gorunur(p2.getByText(d.ozet,{exact:true}),15000),'D3: dönüşlerden sonra geçmişten tarama açılamadı');
    const t=await yerlesince(()=>p2.locator('body').innerText(),10000,400);
    ok(donus===7&&/Bugün ücretsiz 4 geçmiş görüntüleme kaldı/.test(t),
      'D3: 7 dönüş + 1 gerçek geçmiş açmadan sonra "Bugün ücretsiz 4 geçmiş görüntüleme kaldı" görünmeli (dönüşler hak harcamamalı); başarılı dönüş '+donus+', görünen: '+((t.match(/.*geçmiş görüntüleme.*/)||['yok'])[0]));
  },'D3');

  // D4: metin silinince eski sonuç geri gelmez (a: doğrudan; b: daha önce bir kez gidip dönüldükten sonra)
  for(const [ad,oncedenGit] of [['D4a',false],['D4b',true]]){
    await baglam('tr',async(ctx,p,d)=>{
      await analiz(p,d,(c,n)=>ok(c,ad+': '+n));
      if(oncedenGit){
        ok(await git(p,d,'ans'),ad+': ansiklopedi açılmadı');
        await menuden(p,d,d.oku);
        await gorunur(p.getByText(d.ozet,{exact:true}),5000);
        if(await p.getByPlaceholder(d.ph).first().inputValue()!==d.metin)await analiz(p,d,(c,n)=>ok(c,ad+': '+n));
      }
      await yaz(p,d,'');
      ok(await p.getByText(d.ozet,{exact:true}).waitFor({state:'hidden',timeout:10000}).then(()=>true,()=>false),ad+': metin silinince sonuç kalkmadı');
      await menuden(p,d,d.ansik);
      await p.waitForLoadState('networkidle');
      ok(await yerlesince(()=>geriDugme(p,d).first().isVisible(),3000,500)===false,ad+': sonuç kaldırıldığı halde ansiklopedide "Sonuca dön" görünüyor');
      await menuden(p,d,d.oku);
      await p.waitForLoadState('networkidle');
      await yerlesince(()=>p.locator('body').innerText(),10000,1500);   // geç gelen geri yükleme de yakalansın
      const metin=await p.getByPlaceholder(d.ph).first().inputValue();
      ok(metin==='',ad+': silinen metin geri geldi: "'+metin+'"');
      ok(!await p.getByText(d.ozet,{exact:true}).isVisible(),ad+': silinen sonuç geri geldi');
    },ad);
  }

  // D5: yeni oturum (cihaz deposu aynı, oturum yeni) boş açılır; doğrudan ansiklopedide "Sonuca dön" yok
  for(const dil of ['tr','en']){
    let depo;
    await baglam(dil,async(ctx,p,d)=>{
      await analiz(p,d,(c,n)=>ok(c,'D5 ['+dil+']: '+n));
      ok(await git(p,d,'ans'),'D5 ['+dil+']: ansiklopedi açılmadı');
      depo=await ctx.storageState();
    },'D5');
    await baglam(dil,async(ctx,p,d)=>{
      const m='D5 ['+dil+']';
      await yerlesince(()=>p.locator('body').innerText(),10000,1500);   // geç gelen geri yükleme de yakalansın
      ok(await p.getByPlaceholder(d.ph).first().inputValue()==='',m+': yeni oturumda metin kutusu boş değil');
      ok(!await p.getByText(d.ozet,{exact:true}).isVisible(),m+': yeni oturumda Etiket Oku sonuçla açıldı');
      for(const adres of ['ansiklopedi.html?m=e171-titanyum-dioksit','ansiklopedi.html']){
        await p.goto(B+adres);
        await p.waitForLoadState('networkidle');
        await yerlesince(()=>p.locator('body').innerText(),8000,500);
        ok(!await geriDugme(p,d).first().isVisible(),m+': '+adres+' doğrudan açılınca "Sonuca dön" görünmemeli');
      }
      await p.goto(B+'ocr.html');
      await p.waitForLoadState('networkidle');
      await menuden(p,d,d.ansik);
      await p.waitForLoadState('networkidle');
      await yerlesince(()=>p.locator('body').innerText(),8000,500);
      ok(!await geriDugme(p,d).first().isVisible(),m+': sonuç yokken alt menüden girilen ansiklopedide "Sonuca dön" görünmemeli');
    },'D5',{storageState:depo});
  }
};
