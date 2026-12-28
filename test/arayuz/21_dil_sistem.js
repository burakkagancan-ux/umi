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
};
