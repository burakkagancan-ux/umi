// Arayüz testi, 21. grup: dil seçicisinde "Sistem" (28.12.2026; belgeler/mimari/cok_dil.md "Dil seçimi"). Kabul testi test/kabul/dil_sistem.js seçimin
// kendisini sınar; burada bozuk kayıt, kutudaki metnin sığması, satırların düzeni ve Profilim'in dar ekranda yana kaymaması.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const {newPage,watch,ACILIS}=require('./ortak.js');
const AD={tr:'Türkçe',en:'English'},SIS={tr:'Sistem',en:'System'};

module.exports=async({br,B,opt,ok})=>{
  const ac=async(yerel,kayit,boyut)=>{
    const ctx=await br.newContext({...opt,locale:yerel,viewport:boyut||opt.viewport}),errs=[];
    if(kayit!==undefined)await ctx.addInitScript(k=>{try{if(!sessionStorage.getItem('t21')){sessionStorage.setItem('t21','1');localStorage.setItem('dil',k)}}catch(e){}},kayit);
    const p=await newPage(ctx);watch(p,errs);
    await p.goto(B+'ocr.html#profil');await p.waitForFunction(ACILIS);await p.waitForSelector('#dilsec');
    return {ctx,p,errs};
  };
  const oku=p=>p.evaluate(()=>{const s=document.getElementById('dilsec');return {dil:document.documentElement.lang,deger:s.value,yazi:s.options[s.selectedIndex].textContent,kayit:localStorage.getItem('dil'),adet:s.options.length}});

  // 1. Cihaz dili × kayıt: desteklenmeyen kayıt Sistem gibi davranır; desteklenmeyen cihaz dilinde Sistem İngilizcedir
  for(const [yerel,kayit,dil,deger] of [['tr-TR',undefined,'tr',''],['en-US',undefined,'en',''],['de-DE',undefined,'en',''],
    ['tr-TR','xx','tr',''],['en-US','','en',''],['tr-TR','toString','tr',''],['tr-TR','en','en','en'],['en-US','tr','tr','tr'],['tr-TR','tr','tr','tr']]){
    const {ctx,p,errs}=await ac(yerel,kayit),s=await oku(p),cihaz=yerel==='tr-TR'?'tr':'en',ad=yerel+' kayıt '+JSON.stringify(kayit);
    const beklenen=deger?AD[deger]:SIS[dil]+' ('+AD[cihaz]+')';
    ok(s.dil===dil&&s.deger===deger&&s.yazi===beklenen&&s.adet===3,ad+': beklenen '+dil+' / '+beklenen+', görülen '+JSON.stringify(s));
    ok(!errs.length,ad+' konsol hatası: '+errs.join(' | '));
    await ctx.close();
  }

  // 2. Elle seçilen dil kayda yazılır ve Sistem cihazın dilini söyler; Sistem'e dönünce kayıt silinir ve cihaz dili izlenir
  {const {ctx,p}=await ac('tr-TR');
    const sec=async d=>{await Promise.all([p.waitForNavigation(),p.selectOption('#dilsec',d)]);await p.waitForFunction(ACILIS);await p.waitForSelector('#dilsec')};
    await sec('en');let s=await oku(p);ok(s.dil==='en'&&s.kayit==='en'&&s.deger==='en','elle İngilizce: '+JSON.stringify(s));
    const sistem=await p.$eval('#dilsec option',o=>o.textContent);ok(sistem==='System (Türkçe)','İngilizce ekranda Sistem cihazın dilini söylemeli: '+sistem);
    await sec('');s=await oku(p);ok(s.dil==='tr'&&s.kayit===null&&s.deger==='','Sistem\'e dönüş: '+JSON.stringify(s));
    await ctx.close()}

  // 3. Dar ekran (320 px; 246 ve 160: telefonda büyük yazıya denk): yana kayma yok, seçili metin 246 px'te bile tam okunur, kutu en az 44 px
  for(const [w,h] of [[390,844],[320,568],[246,437],[160,284]])for(const yerel of ['tr-TR','en-US']){
    const {ctx,p}=await ac(yerel,undefined,{width:w,height:h}),ad=w+' px '+yerel;
    await p.evaluate(()=>document.fonts.ready);
    // Ülke (#ulkesec) ve Görünüm (#temasec) de ölçülür; 320 px ve üstünde kutu adın yanında durur
    const saglar=[];
    for(const id of ['dilsec','ulkesec','temasec']){
      const o=await p.evaluate(([id,uzun])=>{const s=document.getElementById(id),k=s.cloneNode(true);
        if(!uzun)[...k.options].forEach((x,i)=>{if(i!==s.selectedIndex)x.remove()});
        k.style.cssText='position:absolute;visibility:hidden;width:max-content;max-width:none';s.after(k);   // tarayıcının ok payıyla birlikte istediği genişlik
        const dogal=k.getBoundingClientRect().width;k.remove();
        const r=s.getBoundingClientRect(),a=s.previousElementSibling.getBoundingClientRect(),st=s.parentElement.getBoundingClientRect();
        return {dogal,en:r.width,boy:r.height,sag:r.right,sinir:innerWidth,
          yan:r.top<a.bottom-1&&a.top<r.bottom-1,binme:r.left<a.right-1&&r.top<a.bottom-1&&a.top<r.bottom-1,pay:Math.min(a.top-st.top,st.bottom-r.bottom)}},[id,id!=='ulkesec'||w>=320]);   // en uzun ülke adı 246 px'e sığmaz (üç noktayla biter): orada seçili olan ölçülür
      ok(o.boy>=43.9&&o.sag<=o.sinir&&!o.binme&&o.pay>=5,ad+' '+id+': kutu en az 44 px, ada binmez, satır kenarından 5 px içeride: '+JSON.stringify(o));
      saglar.push(o.sag);
      if(w>=320)ok(o.yan,ad+' '+id+': kutu adın yanında olmalı '+JSON.stringify(o));
      if(w>=246)ok(o.dogal>40&&o.en>=o.dogal-0.5,ad+' '+id+': metin kesik '+JSON.stringify(o));
    }
    ok(Math.max(...saglar)-Math.min(...saglar)<=1,ad+': üç kutunun sağ kenarı aynı hizada olmalı '+saglar);
    // Kaçındıklarım formu kapalı bölümde: açılıp ölçülür (yazı kutusu yok olmasın, düğme ekrandan çıkmasın)
    const fo=await p.evaluate(()=>{const f=document.querySelector('.pkacinf');f.closest('details').open=true;const l=f.children[0].getBoundingClientRect(),b=f.children[1].getBoundingClientRect();return {kutu:l.width,sag:b.right,sinir:innerWidth}});
    ok(fo.kutu>=44&&fo.sag<=fo.sinir,ad+' kaçındıklarım formu: '+JSON.stringify(fo));
    const sw=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
    ok(sw[0]<=sw[1],ad+': Profilim yana kayıyor '+sw);
    await ctx.close();
  }

// Dil değişince ülke bir kez sorulur (karar 28.12.2026): yalnız ülkesini hiç seçmemiş kullanıcıya; kutuda önceki ülke seçili gelir
{const soru=p=>p.evaluate(()=>{const k=document.querySelector('#sheet:not([hidden]) .ulkesor select');return k?k.value:null}),depo=p=>p.evaluate(()=>[localStorage.getItem('ulke'),localStorage.getItem('ulke_soru')]);
 const sec=async(p,d)=>{await Promise.all([p.waitForNavigation(),p.selectOption('#dilsec',d)]);await p.waitForFunction(ACILIS);await p.waitForSelector('#dilsec')};
 {const {ctx,p,errs}=await ac('tr-TR');ok(await soru(p)===null,'ülke sorusu dil değişmeden çıktı');
  await sec(p,'en');ok(await soru(p)==='TR','ülke sorusu: önceki ülke seçili gelmedi '+await soru(p));
  await p.selectOption('.ulkesor select','GB');await p.click('.ulkesor button');
  ok(JSON.stringify(await depo(p))==='["GB","1"]','ülke yazılmadı '+await depo(p));ok(await p.evaluate(()=>document.getElementById('ulkesec').value)==='GB','Ayarlar kutusu eski ülkede');
  await sec(p,'tr');ok(await soru(p)===null&&(await depo(p))[0]==='GB','elle seçilmiş ülke korunmadı ya da yeniden soruldu');ok(!errs.length,'ülke sorusu hata: '+errs.join(' | '));await ctx.close()}
 {const {ctx,p}=await ac('tr-TR');await sec(p,'en');await p.keyboard.press('Escape');ok((await depo(p))[0]===null,'kapatılınca ülke yazıldı');
  await sec(p,'tr');ok(await soru(p)===null,'ülke ikinci kez soruldu');await ctx.close()}
 // Sistem dili zaten seçilen dilse ekran dili değişmez, soru yok
 {const {ctx,p}=await ac('tr-TR');await sec(p,'tr');ok(await soru(p)===null,'dil değişmeden ülke soruldu');await ctx.close()}
}

// Ayar cihaza yazılamazsa değişiklik uygulanmış gibi görünmez (B3): kutu eski değerine döner, ileti çıkar, sayfa yenilenmez
{const {ctx,p}=await ac('tr-TR');await p.evaluate(()=>{window.AYNI=1;Storage.prototype.setItem=function(){throw new DOMException('dolu','QuotaExceededError')}});
 for(const [id,v] of [['temasec','koyu'],['ulkesec','GB'],['dilsec','en']]){const e=await p.evaluate(i=>document.getElementById(i).value,id);await p.selectOption('#'+id,v);
  const s=await p.evaluate(i=>[document.getElementById(i).value,document.querySelector('.ayaruyari').textContent.length>10,window.AYNI],id);ok(s[0]===e&&s[1]&&s[2]===1,id+' yazılamayan seçim: '+JSON.stringify(s))}
 await ctx.close()}

// Seçilen dilin sözlüğü alınamıyorsa (B4) <html lang> ekrandaki metnin dilidir, kayıtlı seçim değişmez
{const ctx=await br.newContext({...opt,locale:'tr-TR'});await ctx.addInitScript(()=>localStorage.setItem('dil','en'));const p=await newPage(ctx);
 await p.route(/\/i18n\/en\.json$/,r=>r.abort());await p.goto(B+'ocr.html#profil');await p.waitForSelector('#dilsec',{timeout:30000});
 const s=await p.evaluate(()=>[document.documentElement.lang,document.querySelector('[data-i18n="nav.profil"]')?.textContent,localStorage.getItem('dil'),ulke()]);ok(s[0]==='tr'&&s[2]==='en'&&s[3]==='','sözlüksüz dil: '+JSON.stringify(s));await ctx.close()}

};
