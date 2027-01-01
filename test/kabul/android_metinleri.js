// Kabul testi: aynı sayfa Android uygulamasında açılınca metinler Android'i anlatır. Kod görülmeden, yalnızca istenen davranıştan
// yazıldı (K1–K7). Her denetim mesajı madde kimliğiyle başlar. Öğeler rolüyle, görünen metniyle, etiketiyle bulunur.
//  K1 abonelik koşulu Google Play'i anlatır ("App Store" yok). K2 Premium ekranında apple.com bağlantısı yok, gizlilik politikası durur.
//  K3 telefonda okuma köprüsü varken fotoğraf maddesi "Google ML Kit" der. K4 iPhone'da (getPlatform "ios" ya da hiç yok) eski metinler.
//  K5 tarayıcıda ne "Apple Vision" ne "Google ML Kit". K6 Android'de iki ekranda Apple/App Store/iPhone/iOS yok. K7 Android'de satın alma.
// Dış yüzler: ağ (kapalı) ve uygulama köprüsü (window.Capacitor; yanıtlar 40 ms gecikmeli).
// Varsayımlar (sınayan seçti, doğrulanmadı): yeni cümle "Google Play" geçen öğede "abonelik"/"Subscription" sözcüğünü de taşır;
// K3 cümlesi "cihazdan/telefondan çıkmaz", "okuyamazsa/okunamazsa … gönderilir" kalıplarından birini korur.
const {ac,gorunur,yerlesince,bolumAc,ulkeSorusuKapat}=require('./_ortak.js');

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function yokla(fn,ms){const son=Date.now()+(ms||8000);for(;;){let v=false;try{v=await fn()}catch(e){v=false}if(v)return v;if(Date.now()>son)return false;await sleep(150)}}
const duz=t=>String(t).replace(/\s+/g,' ').trim();

const YILLIK='₺987,65';
const FIYAT={umi_premium_aylik:'₺123,45',umi_premium_yillik:YILLIK,umi_omur_t1:'₺1.111,11',umi_omur_t2:'₺2.222,22',umi_omur_t3:'₺3.333,33',umi_omur_t4:'₺4.444,44'};
// platform: 'android' | 'ios' | 'yok' (getPlatform hiç tanımlı değil)
function KOPRU({platform,fiyat}){
  const gec=v=>new Promise(r=>setTimeout(()=>r(v),40));
  let hak=null;
  const UmiMagaza={
    urunler:a=>gec({urunler:((a&&a.kimlikler)||[]).filter(x=>fiyat[x]).map(x=>({kimlik:x,fiyat:fiyat[x]}))}),
    satinAl:a=>{const omur=/omur/.test(a.kimlik),aylik=/aylik/.test(a.kimlik);
      hak={urun:a.kimlik,plan:omur?'omur':aylik?'aylik':'yillik',bitis:omur?null:Date.now()+(aylik?30:365)*86400000,yenile:!omur};
      return gec({sonuc:'tamam',hak})},
    geriYukle:()=>gec({sonuc:'bulunamadi',hak:null}),
    hak:()=>gec({hak}),
    addListener:()=>gec({remove:()=>Promise.resolve()}),
  };
  const YerelOku={metinOku:()=>gec({text:'',guven:0,kutu_surum:1,kutu:[],boyut:[1,1]}),barkodOku:()=>gec({kodlar:[]})};
  window.Capacitor={isNativePlatform:()=>true,Plugins:{UmiMagaza,YerelOku}};
  if(platform!=='yok')window.Capacitor.getPlatform=()=>platform;
}

const TR={kod:'tr',locale:'tr-TR',secenek:'Türkçe',pencere:'Umi Premium',devam:/^\s*Devam et/,aile:'Aile üyesi ekle',acik:'Premium açık',
  bolum:'Gizlilik: Fotoğrafınıza ne oluyor?',gizlilik:/Gizlilik politikası/i,kosul:/Kullanım Koşulları/,abonelik:/abonelik/i,
  cikmaz:/(cihazdan|telefondan) çıkmaz/i,okunamazsa:/(okuyamazsa|okunamazsa|okunamadığında|okuyamadığında)/i,gonder:/gönderil/i};
const EN={kod:'en',locale:'en-US',secenek:'English',pencere:'Umi Premium',devam:/^\s*Continue/,aile:'Add family member',acik:'Premium active',
  bolum:'Privacy: What happens to your photo?',gizlilik:/Privacy policy/i,kosul:/Terms of Use/i,abonelik:/subscription/i,
  cikmaz:/does not leave (the|your) (device|phone)/i,okunamazsa:/(cannot|can't|could not|can not)( be)? read/i,gonder:/\bsent\b/i};

const APPLE=/\bApple\b|App Store|\biPhone\b|\biOS\b/i;
const APPLE_ADRES=/^(https?:)?\/\/([^/?#]*\.)?apple\.com(?=[/:?#]|$)/i;
const cevre=(t,re)=>{const i=t.search(re);return i<0?'':t.slice(Math.max(0,i-60),i+80)};

async function bolum(id,br,opt,D,platform,ok,fn){
  if(process.env.ANDROID_SADECE&&!new RegExp(process.env.ANDROID_SADECE).test(id))return;
  const ctx=await br.newContext({...opt,locale:D.locale});
  try{
    if(platform)await ctx.addInitScript(KOPRU,{platform,fiyat:FIYAT});
    await fn(ctx);
  }catch(e){ok(false,id+': beklenmedik hata: '+String(e.message).split('\n').slice(0,3).join(' '))}
  finally{await ctx.close()}
}

const pencere=(p,D)=>p.getByRole('dialog',{name:D.pencere});

// Premium ekranını verilen yoldan açar; fiyatlar yerleşince pencereyi döndürür
async function premiumAc(p,D,yol){
  const b=yol==='aile'?p.getByRole('button',{name:D.aile}):p.getByRole('button',{name:/Umi Premium/});
  if(!await gorunur(b,8000))return null;
  await b.first().click();
  const d=pencere(p,D);
  if(!await gorunur(d,5000))return null;
  await yokla(async()=>duz(await d.innerText()).includes(YILLIK),5000);
  await yerlesince(()=>d.innerText(),4000);
  return d;
}

// K1, K2, K6: açık Premium penceresi Android'i anlatıyor mu
async function androidPencere(K,d,D,ad){
  const t=duz(await d.innerText());
  const dolu=t.length>120&&t.includes(YILLIK)&&D.abonelik.test(t);
  K('K1',dolu,ad+' (ön koşul): Premium ekranı dolu değil (fiyat ve abonelik cümlesi beklenir): "'+t.slice(0,200)+'"');
  if(!dolu)return;
  K('K1',t.includes('Google Play'),ad+': Premium ekranında "Google Play" geçmiyor');
  K('K1',!/App Store/i.test(t),ad+': Premium ekranında "App Store" geçiyor: "…'+cevre(t,/App Store/i)+'…"');
  const gp=d.getByText(/Google Play/);
  K('K1',await gp.count()>0&&D.abonelik.test(duz(await gp.first().innerText())),ad+': "Google Play" abonelik koşulu cümlesinde değil');
  const l=d.getByRole('link'),adresler=[];
  for(let i=0,n=await l.count();i<n;i++)adresler.push((await l.nth(i).getAttribute('href'))||'');
  const giz=d.getByRole('link',{name:D.gizlilik});
  const gizVar=await gorunur(giz,3000);
  K('K2',gizVar&&((await giz.first().getAttribute('href'))||'').startsWith('https://littlehazelnut.com/umi/gizlilik/'),ad+': gizlilik politikası bağlantısı yok ya da adresi yanlış');
  const apple=adresler.filter(h=>APPLE_ADRES.test(h));
  K('K2',adresler.length>0&&apple.length===0,ad+': Premium ekranında apple.com bağlantısı var: '+apple.join(' , '));
  K('K6',!APPLE.test(t),ad+': Premium ekranında Apple sözcüğü: "…'+cevre(t,APPLE)+'…"');
}

// Profilim'deki gizlilik bölümünü açar; {bolum, foto} metinlerini döndürür (açılamazsa null)
async function gizlilikOku(p,D){
  const baslik=p.getByText(D.bolum,{exact:true});
  if(!await gorunur(baslik,10000))return null;
  const grup=p.getByRole('group').filter({has:baslik}).last();
  if(!await bolumAc(baslik,grup.getByText(/Google Cloud Vision/),800))return null;
  const bolumM=duz(await yerlesince(()=>grup.innerText(),4000));
  const foto=duz(await grup.getByText(/Google Cloud Vision/).first().innerText());
  return {bolum:bolumM,foto};
}
const dolu=(g,D)=>!!g&&g.bolum.includes(D.bolum)&&g.bolum.length>500&&g.foto.length>100;

// K3, K6: gizlilik bölümü Android'i anlatıyor mu
async function androidGizlilik(K,p,D,ad){
  const g=await gizlilikOku(p,D);
  K('K3',dolu(g,D),ad+' (ön koşul): gizlilik bölümü açılamadı ya da boş');
  if(!dolu(g,D))return;
  const f=g.foto;
  K('K3',f.includes('Google ML Kit'),ad+': fotoğraf maddesi "Google ML Kit" demiyor: "'+f.slice(0,160)+'"');
  K('K3',!/Apple Vision/i.test(f),ad+': fotoğraf maddesi "Apple Vision" diyor');
  K('K3',D.cikmaz.test(f),ad+': fotoğraf maddesi bu okumada fotoğrafın telefondan çıkmadığını söylemiyor: "'+f+'"');
  K('K3',D.okunamazsa.test(f)&&D.gonder.test(f)&&f.includes('Google Cloud Vision'),ad+': fotoğraf maddesi okunamazsa Google Cloud Vision\'a gönderildiğini söylemiyor: "'+f+'"');
  K('K6',!APPLE.test(g.bolum),ad+': gizlilik bölümünde Apple sözcüğü: "…'+cevre(g.bolum,APPLE)+'…"');
}

// iPhone'da (K4) eski metinler durur
async function iphone(K,p,D,ad){
  for(const yol of ['profil','aile']){
    const d=await premiumAc(p,D,yol);
    K('K4',!!d,ad+' '+yol+' (ön koşul): Premium ekranı açılmadı');
    if(!d)continue;
    const t=duz(await d.innerText());
    K('K4',/App Store/.test(t)&&!/Google Play/.test(t),ad+' '+yol+': Premium ekranı "App Store" demeli, "Google Play" dememeli');
    const eula=d.getByRole('link',{name:D.kosul});
    const h=await gorunur(eula,3000)?(await eula.first().getAttribute('href'))||'':'';
    K('K4',APPLE_ADRES.test(h),ad+' '+yol+': Apple EULA bağlantısı yok: "'+h+'"');
    await p.keyboard.press('Escape');
    K('K4',await yokla(async()=>!await d.isVisible(),3000),ad+' '+yol+' (ön koşul): Premium ekranı Escape ile kapanmadı');
  }
  const g=await gizlilikOku(p,D);
  K('K4',dolu(g,D),ad+' (ön koşul): gizlilik bölümü açılamadı ya da boş');
  if(dolu(g,D))K('K4',g.foto.includes('Apple Vision')&&!g.foto.includes('ML Kit'),ad+': fotoğraf maddesi "Apple Vision" demeli: "'+g.foto.slice(0,160)+'"');
}

// Ayarlar'dan dil değiştirir (sayfa yeniden yüklenir)
async function dilSec(p,B,D){
  await p.getByRole('combobox',{name:/Language/}).selectOption({label:D.secenek});
  const oldu=await gorunur(p.getByText(D.bolum,{exact:true}),10000);
  await p.waitForLoadState('networkidle');
  await ulkeSorusuKapat(p,2000);
  return oldu;
}

// Günlük karşılaştırma sınırı yolu: iki tarama, sonra Premium ekranı çıkana dek karşılaştır
async function sinirdanAc(ctx,B,D){
  for(const m of ['İçindekiler: şeker, E102, E211, su.','İçindekiler: su, E322, E330.']){
    const {p}=await ac(ctx,B+'ocr.html');
    await p.getByRole('radio',{name:'Gıda'}).click();
    const k=p.getByPlaceholder(/Okunan metin burada görünür/);
    await bolumAc(p.getByText('Okunan Metin',{exact:true}),k,400);
    await k.first().fill(m);
    await gorunur(p.getByRole('button',{name:/Sonucu görsel olarak paylaş/}),15000);
    await p.waitForTimeout(900);
    await p.close();
  }
  for(let n=1;n<=7;n++){
    const {p}=await ac(ctx,B+'ocr.html');
    await p.getByRole('radio',{name:'Gıda'}).click();
    await p.getByRole('button',{name:'Karşılaştır',exact:true}).click();
    const dlg=p.getByRole('dialog',{name:'Karşılaştır',exact:true}),d=pencere(p,D);
    await yokla(async()=>await dlg.isVisible()||await d.isVisible(),20000);
    if(await dlg.isVisible()){
      const satir=dlg.getByRole('button',{name:/^Tarama \d+/});
      await gorunur(satir,4000);
      for(let i=0;i<2&&i<await satir.count();i++)if(await satir.nth(i).getAttribute('aria-pressed')!=='true')await satir.nth(i).click();
      const git=dlg.getByRole('button',{name:'Karşılaştır',exact:true});
      if(await git.isEnabled().catch(()=>false))await git.click().catch(()=>{});
    }
    // sonuç ya da Premium ekranı
    await yokla(async()=>await d.isVisible()||await p.getByRole('button',{name:'Başka ürünle karşılaştır'}).first().isVisible(),5000);
    if(await gorunur(d,600)){await yerlesince(()=>d.innerText(),4000);return d}
    await p.close();
  }
  return null;
}

module.exports=async({br,B,opt,ok})=>{
  const K=(id,c,m)=>ok(c,id+': '+m);
  const PROFIL=B+'ocr.html#profil';
  const temiz=(id,r,ad)=>K(id,r.errs.length===0,ad+': sayfa hatası: '+r.errs.join(' | '));

  for(const D of [TR,EN]){
    // Android: Premium ekranı iki yoldan (Profilim düğmesi; kilitli özellik "aile üyesi ekle")
    for(const yol of ['profil','aile']){
      const ad=D.kod+' android '+yol;
      await bolum('premium '+ad,br,opt,D,'android',ok,async ctx=>{
        const r=await ac(ctx,PROFIL),d=await premiumAc(r.p,D,yol);
        K('K1',!!d,ad+' (ön koşul): Premium ekranı açılmadı');
        if(d)await androidPencere(K,d,D,ad);
        temiz('K1',r,ad);
      });
    }
    await bolum('gizlilik '+D.kod+' android',br,opt,D,'android',ok,async ctx=>{
      const r=await ac(ctx,PROFIL);
      await androidGizlilik(K,r.p,D,D.kod+' android');
      temiz('K3',r,D.kod+' android');
    });
    for(const platform of ['ios','yok']){
      const ad=D.kod+' iphone getPlatform='+platform;
      await bolum('K4 '+ad,br,opt,D,platform,ok,async ctx=>{
        const r=await ac(ctx,PROFIL);
        await iphone(K,r.p,D,ad);
        temiz('K4',r,ad);
      });
    }
    await bolum('K5 '+D.kod,br,opt,D,null,ok,async ctx=>{
      const r=await ac(ctx,PROFIL),g=await gizlilikOku(r.p,D);
      K('K5',dolu(g,D),D.kod+' web (ön koşul): gizlilik bölümü açılamadı ya da boş');
      if(dolu(g,D))K('K5',!/Apple Vision|ML Kit/i.test(g.bolum),D.kod+' web: tarayıcıda telefon okuma adı geçiyor: "…'+cevre(g.bolum,/Apple Vision|ML Kit/i)+'…"');
      temiz('K5',r,D.kod+' web');
    });
    await bolum('K7 '+D.kod,br,opt,D,'android',ok,async ctx=>{
      const r=await ac(ctx,PROFIL),p=r.p,d=await premiumAc(p,D,'profil');
      K('K7',!!d,D.kod+' (ön koşul): Premium ekranı açılmadı');
      if(!d)return;
      const b=d.getByRole('button',{name:D.devam}).first();
      let t='';
      K('K7',await yokla(async()=>{t=duz(await b.innerText({timeout:500}));return t.includes(YILLIK)},5000),D.kod+': satın alma düğmesi mağaza fiyatını göstermiyor (okunan: "'+t+'")');
      await b.click({timeout:5000});
      K('K7',await yokla(async()=>!await d.isVisible(),5000),D.kod+': satın alma sonrası ekran kapanmadı');
      K('K7',await gorunur(p.getByText(D.acik),5000),D.kod+': satın alma sonrası "'+D.acik+'" yok');
      temiz('K7',r,D.kod+' K7');
    });
  }

  // Uygulama içinden dil değiştirme: tr → en → tr
  await bolum('dil değiştir',br,opt,TR,'android',ok,async ctx=>{
    const r=await ac(ctx,PROFIL),p=r.p;
    for(const D of [EN,TR]){
      const ad='dil değiştirince '+D.kod+' android';
      const oldu=await dilSec(p,B,D);
      K('K3',oldu,ad+' (ön koşul): dil değişmedi');
      if(!oldu)return;
      const d=await premiumAc(p,D,'profil');
      K('K1',!!d,ad+' (ön koşul): Premium ekranı açılmadı');
      if(!d)return;
      await androidPencere(K,d,D,ad);
      await p.keyboard.press('Escape');
      K('K1',await yokla(async()=>!await d.isVisible(),3000),ad+' (ön koşul): Premium ekranı kapanmadı');
      await androidGizlilik(K,p,D,ad);
    }
    temiz('K1',r,'dil değiştir');
  });

  // İkinci kilitli özellik yolu: günlük karşılaştırma sınırı
  await bolum('sınır',br,opt,TR,'android',ok,async ctx=>{
    const d=await sinirdanAc(ctx,B,TR);
    K('K1',!!d,'tr android sınır (ön koşul): karşılaştırma sınırı Premium ekranını açmadı');
    if(d)await androidPencere(K,d,TR,'tr android karşılaştırma sınırı');
  });
};
