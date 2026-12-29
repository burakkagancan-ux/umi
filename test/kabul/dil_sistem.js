// Kabul testi: dil seçicisinde "Sistem" seçeneği.
// Kullanıcının isteği (değiştirmeden):
//  "Uygulama içi dil seçimi standardı: varsayılan sistem dili, içinden değiştirilebilir"
//  "Umi ve piksel-oyun: İkisinin dil seçicisine "Sistem" eklerim"
//
// Kabul ölçütleri (Profilim = ocr.html#profil; dil kutusu: tr "Dil · Language", en "Language"):
//  K1. Kutunun seçenekleri sırayla: "Sistem (Türkçe)" (en arayüzde "System (English)"), "Türkçe", "English".
//  K2. Hiç seçim yapmamış kullanıcıda seçili olan Sistem'dir ve arayüz cihaz dilindedir.
//  K3. Parantezdeki ad arayüzün değil CİHAZIN dilidir: tr cihazda English seçilince "System (Türkçe)", en cihazda
//      Türkçe seçilince "Sistem (English)".
//  K4. Elle seçilen dil yeniden yüklemede ve öteki sayfalarda kalır.
//  K5. Sistem'e dönülebilir: sayfa kendisi yenilenir, arayüz cihaz diline döner; yeniden yüklemede ve öteki sayfada kalır.
//  K6. Sistem'deyken cihaz dili değişirse uygulama izler; elle seçilmişse izlemez.
//  K7. Desteklenmeyen cihaz dili (de-DE): arayüz İngilizce, "System (English)".
//  K8. Cihaz dil listesi de-DE, tr-TR: listedeki ilk desteklenen dil (Türkçe).
//  K9. 320x568 ve büyük yazı öykünmesi (246x437 @1,3; 160x284 @2,0; firebase_izin_kutusu.js'teki yol): kutu yana
//      taşmaz, en az 44 px yüksek, sayfada yatay kaydırma yok.
//  K10. Konsol/sayfa hatası yok.
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const DIL={
  tr:{cihaz:'tr-TR',kutu:'Dil · Language',ulkeSor:'Hangi Ülkedesin?',sistem:'Sistem (Türkçe)',ad:'Türkçe',profil:'Profilim',
    sayfa:{'ansiklopedi.html':'Ansiklopedi','yontem.html':'Yöntem'}},
  en:{cihaz:'en-US',kutu:'Language',ulkeSor:'Which Country Are You In?',sistem:'System (English)',ad:'English',profil:'My Profile',
    sayfa:{'ansiklopedi.html':'Encyclopedia','yontem.html':'Method'}},
};
// Sistem seçeneğinin adı: başlık sözcüğü arayüz dilinde, parantez içi cihaz dilinde
const sistemAdi=(arayuz,cihaz)=>(arayuz==='tr'?'Sistem':'System')+' ('+DIL[cihaz].ad+')';
const liste=(arayuz,cihaz)=>[sistemAdi(arayuz,cihaz),'Türkçe','English'];

module.exports=async({br,B,opt,ok})=>{
  const hatalar=[];

  async function ortam(cihaz,ek){
    return br.newContext({...opt,locale:cihaz,...(ek||{})});
  }
  async function sayfaAc(ctx,adres){
    const r=await ac(ctx,B+(adres||'ocr.html#profil'));
    hatalar.push(r.errs);
    return r.p;
  }
  const kutu=(p,arayuz)=>p.getByRole('combobox',{name:DIL[arayuz].kutu,exact:true});
  const oku=async loc=>yerlesince(async()=>JSON.stringify((await loc.allTextContents()).map(s=>s.trim())),4000);

  // Profilim sayfasının durumu: arayüz dili, seçenek listesi, seçili seçenek
  async function durum(p,ad,arayuz,cihaz,secili){
    const d=DIL[arayuz],k=kutu(p,arayuz);
    if(!await gorunur(k,5000)){ok(false,ad+': "'+d.kutu+'" adlı dil kutusu görünmüyor (arayüz '+arayuz+' değil)');return}
    ok(await gorunur(p.getByRole('link',{name:d.profil,exact:true}),3000),ad+': arayüz '+arayuz+' değil ("'+d.profil+'" bağlantısı yok)');
    const l=await oku(k.getByRole('option'));
    ok(l===JSON.stringify(liste(arayuz,cihaz)),ad+': seçenekler '+JSON.stringify(liste(arayuz,cihaz))+' olmalıydı, görülen '+l);
    const s=await oku(k.getByRole('option',{selected:true}));
    const beklenen=secili==='sistem'?sistemAdi(arayuz,cihaz):secili;
    ok(s===JSON.stringify([beklenen]),ad+': seçili "'+beklenen+'" olmalıydı, görülen '+s);
  }

  // Kutudan seçim. yenilenir: sayfanın kendiliğinden yeniden yüklenmesi beklenir ve denetlenir.
  // Ülkesini seçmemiş kullanıcıya dil değişince bir kez ülke sorulur (karar 28.12.2026); soru açıksa Escape ile kapatılır.
  async function sec(p,ad,arayuz,etiket,yenilenir){
    const k=kutu(p,arayuz);
    if(!await gorunur(k,5000)){ok(false,ad+': "'+DIL[arayuz].kutu+'" kutusu yok, seçim yapılamadı');return false}
    const l=await oku(k.getByRole('option'));
    if(!JSON.parse(l).includes(etiket)){ok(false,ad+': kutuda "'+etiket+'" seçeneği yok, görülen '+l);return false}
    const yukleme=yenilenir?p.waitForEvent('load',{timeout:8000}).then(()=>true).catch(()=>false):null;
    await k.selectOption({label:etiket},{timeout:5000});
    if(yenilenir){
      const oldu=await yukleme;
      ok(oldu,ad+': "'+etiket+'" seçilince sayfa kendisi yenilenmedi');
      await p.waitForLoadState('networkidle');
      const soru=p.getByRole('dialog',{name:new RegExp(DIL.tr.ulkeSor.replace('?','\\?')+'|'+DIL.en.ulkeSor.replace('?','\\?'))});
      if(await gorunur(soru,1500))await p.keyboard.press('Escape');
    }
    return true;
  }

  // Elle yeniden yükleme ve öteki sayfalar: her biri beklenen arayüz dilinde
  async function sayfalar(p,ad,arayuz){
    const d=DIL[arayuz];
    for(const [adres,baslik] of Object.entries(d.sayfa)){
      await p.goto(B+adres);await p.waitForLoadState('networkidle');
      ok(await gorunur(p.getByRole('heading',{level:1,name:baslik,exact:true}),5000),ad+': '+adres+' başlığı "'+baslik+'" değil');
      ok(await gorunur(p.getByRole('link',{name:d.profil,exact:true}),3000),ad+': '+adres+' gezinmesinde "'+d.profil+'" yok');
    }
    await p.goto(B+'ocr.html#profil');await p.waitForLoadState('networkidle');
  }

  async function senaryo(ad,f){
    try{await f()}catch(e){ok(false,ad+' yarıda kaldı: '+e.message.split('\n')[0])}
  }

  // K1 + K2: hiç seçim yok
  for(const c of ['tr','en'])await senaryo('K1/K2 '+c,async()=>{
    const ctx=await ortam(DIL[c].cihaz),p=await sayfaAc(ctx);
    await durum(p,'K1/K2 hiç seçim yok, cihaz '+c,c,c,'sistem');
    await p.reload();await p.waitForLoadState('networkidle');
    await durum(p,'K2 yeniden yükleme, cihaz '+c,c,c,'sistem');
    await ctx.close();
  });

  // K3 + K4 + K5: elle seçim, kalıcılık, Sistem'e dönüş
  for(const [c,o] of [['tr','en'],['en','tr']]){
    const ad='cihaz '+c+', elle '+o;
    await senaryo(ad,async()=>{
      const ctx=await ortam(DIL[c].cihaz),p=await sayfaAc(ctx);
      if(!await sec(p,'K4 '+ad,c,DIL[o].ad,true))return ctx.close();
      // K4: bugünkü davranış (Sistem seçeneğine bağlı değil)
      ok(await gorunur(kutu(p,o),5000),'K4 '+ad+': seçimden sonra arayüz '+o+' olmadı');
      await p.reload();await p.waitForLoadState('networkidle');
      ok(await gorunur(kutu(p,o),5000),'K4 '+ad+': yeniden yüklemede seçim kalmadı');
      await sayfalar(p,'K4 '+ad,o);
      ok(await gorunur(kutu(p,o),5000),'K4 '+ad+': öteki sayfalardan dönünce seçim kalmadı');
      // K3
      await durum(p,'K3 '+ad,o,c,DIL[o].ad);
      // K5
      if(await sec(p,'K5 '+ad,o,sistemAdi(o,c),true)){
        await durum(p,'K5 '+ad+', Sistem\'e dönüş',c,c,'sistem');
        await p.reload();await p.waitForLoadState('networkidle');
        await durum(p,'K5 '+ad+', Sistem\'e dönüş + yeniden yükleme',c,c,'sistem');
        await sayfalar(p,'K5 '+ad+', Sistem\'e dönüş',c);
        await durum(p,'K5 '+ad+', öteki sayfalardan dönüş',c,c,'sistem');
      }
      await ctx.close();
    });
  }

  // K6: cihaz dili değişir (birinci bağlamın deposu, başka dilli ikinci bağlama)
  async function tasi(ad,ilk,adimlar,ikinci,denetle){
    await senaryo(ad,async()=>{
      const a=await ortam(ilk),p=await sayfaAc(a);
      const tamam=await adimlar(p);
      const depo=await a.storageState();await a.close();
      if(!tamam)return;
      const b=await ortam(ikinci,{storageState:depo}),q=await sayfaAc(b);
      await denetle(q);await b.close();
    });
  }
  for(const [c,o] of [['tr','en'],['en','tr']]){
    const hic='K6 hiç seçim yok, cihaz '+c+' → '+o;
    await tasi(hic,DIL[c].cihaz,async p=>{
      ok(await gorunur(kutu(p,c),5000),hic+': ilk cihazda arayüz '+c+' değil');return true;
    },DIL[o].cihaz,q=>durum(q,hic,o,o,'sistem'));

    // ilk cihaz c; elle öteki dil; Sistem'e dönüş; cihaz dili o olur
    const don='K6 Sistem\'e dönülmüş, cihaz '+c+' → '+o;
    await tasi(don,DIL[c].cihaz,async p=>
      await sec(p,don,c,DIL[o].ad,true)&&await sec(p,don,o,sistemAdi(o,c),true),
      DIL[o].cihaz,q=>durum(q,don,o,o,'sistem'));

    // elle seçilen dil o anki cihaz diliyle AYNI (Sistem değil); cihaz dili değişince izlenmez
    const ayni='K6 elle '+c+' (cihazla aynı), cihaz '+c+' → '+o;
    await tasi(ayni,DIL[c].cihaz,async p=>{
      if(!await gorunur(kutu(p,c),5000))return false;
      const l=await oku(kutu(p,c).getByRole('option'));
      // Sistem seçeneği yoksa "cihazla aynı dili elle seçmek" diye bir durum kurulamaz
      if(!JSON.parse(l).includes(DIL[c].sistem)){ok(false,ayni+': Sistem seçeneği yok, durum kurulamadı; görülen '+l);return false}
      return sec(p,ayni,c,DIL[c].ad,false);
    },DIL[o].cihaz,q=>durum(q,ayni,c,o,DIL[c].ad));
  }

  // elle seçilen dil cihaz dilinden farklı; cihaz desteklenmeyen dile geçince de kalır. Yalnız elle Türkçe ayırt edicidir:
  // desteklenmeyen dil zaten İngilizce verir, elle English seçimi izlenmekten ayrılamazdı.
  const farkli='K6 elle tr, cihaz en → de-DE';
  await tasi(farkli,'en-US',p=>sec(p,farkli,'en','Türkçe',true),'de-DE',q=>durum(q,farkli,'tr','en','Türkçe'));

  // K7: desteklenmeyen cihaz dili
  await senaryo('K7',async()=>{
    const ctx=await ortam('de-DE'),p=await sayfaAc(ctx);
    await durum(p,'K7 cihaz de-DE','en','en','sistem');
    await ctx.close();
  });

  // K8: cihaz dil listesinde ilk dil desteklenmiyor, ikincisi destekleniyor
  await senaryo('K8',async()=>{
    const ctx=await ortam('de-DE'),kanit=[];
    await ctx.addInitScript(()=>{
      Object.defineProperty(Navigator.prototype,'languages',{configurable:true,get:()=>['de-DE','tr-TR']});
      console.log('cihaz-dilleri:'+navigator.languages.join(','));
    });
    ctx.on('console',m=>{if(m.text().startsWith('cihaz-dilleri:'))kanit.push(m.text())});
    const p=await sayfaAc(ctx);
    ok(kanit.includes('cihaz-dilleri:de-DE,tr-TR'),'K8 kurulum: dil listesi taklidi tutmadı '+JSON.stringify(kanit));
    await durum(p,'K8 cihaz dilleri de-DE, tr-TR','tr','tr','sistem');
    await ctx.close();
  });

  // K9: dar ekran ve büyük yazı öykünmesi
  const BOY=[[320,568,'320x568'],[246,437,'320x568 yazı 1,3'],[160,284,'320x568 yazı 2,0']];
  for(const [w,h,boy] of BOY)for(const [c,elle] of [['tr',null],['en',null],['tr','en']]){
    const ad='K9 '+boy+', cihaz '+c+(elle?', elle '+elle:'');
    await senaryo(ad,async()=>{
      const ctx=await ortam(DIL[c].cihaz,{viewport:{width:w,height:h}}),p=await sayfaAc(ctx);
      if(elle&&!await sec(p,ad,c,DIL[elle].ad,true))return ctx.close();
      const k=kutu(p,elle||c);
      if(!await gorunur(k,5000)){ok(false,ad+': dil kutusu görünmüyor');return ctx.close()}
      await k.scrollIntoViewIfNeeded();
      const konum=()=>yerlesince(async()=>JSON.stringify(await k.boundingBox()),3000);
      const r=JSON.parse(await konum());
      ok(!!r&&r.x>=0&&r.x+r.width<=w,ad+': kutu ekrandan yana taşıyor '+JSON.stringify(r));
      ok(!!r&&r.height>=44,ad+': kutu yüksekliği '+(r&&Math.round(r.height))+' px (en az 44)');
      // Yatay kaydırma: yana tekerlek çevrilince kutu yer değiştirmemeli
      await p.mouse.move(w/2,h/2);await p.mouse.wheel(2000,0);
      const s=JSON.parse(await konum());
      ok(!!r&&!!s&&Math.abs(s.x-r.x)<1,ad+': sayfa yana kaydı (kutu x '+(r&&r.x)+' → '+(s&&s.x)+')');
      // Ölçümün kendisi: sayfa bilerek genişletilince aynı tekerlek kaydırmalı
      await p.addStyleTag({content:'body{min-width:2000px!important}'});
      await p.mouse.wheel(2000,0);
      const g=JSON.parse(await konum());
      ok(!!s&&!!g&&s.x-g.x>50,ad+': yatay kaydırma ölçümü çalışmıyor (kutu x '+(s&&s.x)+' → '+(g&&g.x)+')');
      await ctx.close();
    });
  }

  // K10
  const tum=hatalar.flat();
  ok(hatalar.length>0&&tum.length===0,'K10 konsol/sayfa hatası: '+JSON.stringify(tum.slice(0,5)));
};
