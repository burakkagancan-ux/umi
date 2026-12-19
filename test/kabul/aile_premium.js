// Kabul testi: aile profilleri yalnız Premium açıkken kullanılır (kullanıcı kararı 19.12.2026; "Premium yalnız yeni üye eklemek için"
// kuralı kaldırıldı). Kod görülmeden, yalnızca istenen davranıştan yazıldı (P1–P7). Her denetim mesajı madde kimliğiyle başlar.
// Öğeler rolüyle, görünen metniyle, etiketiyle bulunur; "bekle, sonra oku" yok (yokla/yerlesince/gorunur).
//
// Varsayımlar (istekte açık yazmayanlar; sınayan olarak seçildi, doğrulanmadı):
//  - Premium bitişi: onyuz_premium.js C5b'deki gibi localStorage 'premium' = {plan:'aylik',bitis:geçmiş}; başlangıç betiği yalnız BİR KEZ
//    yazar (işaret anahtarı '__aile_bitti'), yoksa P4'te yeniden satın alma her açılışta ezilirdi.
//  - Ben'in alerjeni "Gluten içeren tahıllar", metni "İçindekiler: buğday unu, şeker, su."; kişisel uyarı satırı "Gluten...: Buğday..." biçiminde
//    (Süt için bilinen kalıp "Süt: Süt tozu"ndan türetildi).
//  - İngilizcede alerjen adları bilinmediğinden P2'nin kişisel uyarı denetimi yalnız tr'de; en'de "Me" seçili, not, "Profile: Ayşe" yok sınanır.
//  - Not (P3) alt dize eşleşmesiyle aranır; Profilim'de ve sonuç ekranında ayrı ayrı.
//  - Açıklama (P7): "Aile" başlığı satırından "Ben" radio'suna/alerjen başlığına kadarki satırlar (en çok 8); Premium açık + üyesiz durumda
//    (not görünmediği) bakılır; yasak ifade her durumda gövde metninde aranır.
//  - Seçilemeyen üye (P1): tıklayınca Premium penceresi açılır; pencere açıkken arka plan gizli olduğundan Ben/Ayşe durumu includeHidden ile okunur.
const {ac,gorunur,yerlesince,bolumAc}=require('./_ortak.js');
const dis=u=>!/^http:\/\/localhost:/.test(u);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function yokla(fn,ms){const son=Date.now()+(ms||8000);for(;;){let v=false;try{v=await fn()}catch(e){v=false}if(v)return v;if(Date.now()>son)return false;await sleep(150)}}

const TR={kod:'tr',profil:'Profilim',oku:'Etiket Oku',ph:/Okunan metin burada görünür/,okunan:'Okunan Metin',gida:'Gıda',paylas:/Sonucu görsel olarak paylaş/,
  pBaslik:'Umi Premium',devam:'Devam et',
  not:'Aile profilleri Premium ile kullanılır; sonuçlar şu an Ben profiline göre.',
  yasak:/eklenen profiller her zaman kullanılabilir/i,
  aile:{baslik:'Aile',ben:'Ben',ekle:'Aile üyesi ekle',ad:'Ad',ekleDugme:'Ekle',alerjen:'Alerjenler',satir:n=>'Profil: '+n},
  glutenAd:'Gluten içeren tahıllar',glutenMetin:'İçindekiler: buğday unu, şeker, su.',glutenUyari:/Gluten[^\n:]*:\s*Buğday/i,
  sutAd:'Süt',sutMetin:'İçindekiler: süt tozu, şeker, su.',sutUyari:/Süt: Süt tozu/,genel:'İçindekiler: şeker, E102, su.'};
const EN={kod:'en',profil:'My Profile',oku:'Read Label',ph:/appears here/,okunan:'Text Read',gida:'Food',paylas:/Share the result as an image/,
  pBaslik:'Umi Premium',devam:'Continue',
  not:'Family profiles need Premium; results now use the Me profile.',
  yasak:/added profiles always stay available/i,
  aile:{baslik:'Family',ben:'Me',ekle:'Add family member',ad:'Name',ekleDugme:'Add',alerjen:'Allergens',satir:n=>'Profile: '+n},
  genel:'Ingredients: sugar, E102, water.'};

async function ac2(ctx,adres){
  const p=await ctx.newPage(),errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_|net::/.test(m.text()))errs.push(m.text())});
  await p.route('**/*',r=>dis(r.request().url())?r.abort():r.continue());
  await p.goto(adres);await p.waitForLoadState('networkidle');
  return {p,errs};
}
async function bolum(id,br,opt,ok,fn){
  if(process.env.AILE_SADECE&&!new RegExp(process.env.AILE_SADECE).test(id))return;
  const ctx=await br.newContext(opt);
  try{await fn(ctx)}catch(e){ok(false,id+': beklenmedik hata: '+String(e.message).split('\n').slice(0,3).join(' ')+' @'+(e.stack||'').split('\n').filter(l=>/aile_premium/.test(l)).slice(0,1).join())}
  finally{await ctx.close()}
}
const dlg=(p,D)=>p.getByRole('dialog',{name:D.pBaslik});
async function satinAl(p,D){
  await p.getByRole('button',{name:/Umi Premium/}).click();
  const d=dlg(p,D);
  if(!await gorunur(d,4000))return false;
  await d.getByRole('button',{name:D.devam}).click();
  return yokla(async()=>!await d.isVisible(),4000);
}
async function uyeEkle(p,D,ad){
  const A=D.aile;
  await p.getByRole('button',{name:A.ekle}).first().click();
  const k=p.getByLabel(A.ad,{exact:true});
  if(!await gorunur(k,3000))return false;
  await k.fill(ad);
  await p.getByRole('button',{name:A.ekleDugme,exact:true}).click();
  return gorunur(p.getByRole('radio',{name:ad,exact:true}),3000);
}
const alerjen=async(p,D,ad)=>{const c=p.getByRole('checkbox',{name:ad,exact:true});await bolumAc(p.getByText(new RegExp('^'+D.aile.alerjen)),c,1200);return c};
const radio=(p,ad)=>p.getByRole('radio',{name:ad,exact:true,includeHidden:true});
async function tara(p,D,metin){
  await p.getByRole('radio',{name:D.gida}).click();
  const k=p.getByPlaceholder(D.ph);
  await bolumAc(p.getByText(D.okunan,{exact:true}),k,400);
  await k.first().fill(metin);
  return gorunur(p.getByRole('button',{name:D.paylas}),15000);
}
// Bu bağlamdaki sonraki bütün açılışlarda Premium bitmiş sayılır (yalnız ilk açılışta yazar; sonradan satın alma ezilmez)
const bitir=ctx=>ctx.addInitScript(()=>{if(!localStorage.getItem('__aile_bitti')){localStorage.setItem('__aile_bitti','1');localStorage.setItem('premium',JSON.stringify({plan:'aylik',bitis:Date.now()-86400000}))}});
const oku=p=>yerlesince(()=>p.locator('body').innerText(),5000);
// Profilim bölümü DOM'da sonuçtan önce gelir ve Etiket Oku'dayken gizlidir: gizli ilk eşleşmeyi değil, görünür olanı bekler
const notVar=(p,D,ms)=>yokla(async()=>{const l=p.getByText(D.not),n=await l.count();for(let i=0;i<n;i++)if(await l.nth(i).isVisible())return true;return false},ms||4000);

// Premium açıkken Ayşe (ve tr'de seçimler) kurulur; sonra Premium biter. Döner: {p,errs} ya da null (ön koşul düştü)
async function kur(ctx,B,D){
  const {p}=await ac2(ctx,B+'ocr.html?magaza=sahte#profil');
  if(!await satinAl(p,D)){await p.close();return null}
  if(D.kod==='tr')await (await alerjen(p,D,D.glutenAd)).check();
  const eklendi=await uyeEkle(p,D,'Ayşe');
  if(eklendi&&D.kod==='tr'){
    await p.getByRole('radio',{name:'Ayşe',exact:true}).click();
    await (await alerjen(p,D,D.sutAd)).check();
    await p.waitForTimeout(300);
  }
  await p.close();
  if(!eklendi)return null;
  await bitir(ctx);
  return ac2(ctx,B+'ocr.html?magaza=sahte#profil');
}

module.exports=async({br,B,opt,ok})=>{
  const K=(id,c,m)=>ok(c,id+': '+m);
  for(const D of [TR,EN]){
    const o=D===TR?opt:{...opt,locale:'en-US'},dil=D.kod,A=D.aile;
    await bolum('P2 '+dil,br,o,ok,async ctx=>{
      const r=await kur(ctx,B,D);
      K('P2',!!r,dil+': ön koşul: Premium satın alınıp Ayşe eklenemedi');
      if(!r)return;
      const p=r.p;
      K('P1',await gorunur(p.getByRole('radio',{name:'Ayşe',exact:true}),5000),dil+': Premium bitince eklenmiş üye "Ayşe" Profilim›'+A.baslik+'\'da görünmüyor');
      K('P2',await p.getByText(dil==='tr'?'Premium açık':'Premium active').count()===0,dil+': ön koşul: Premium hâlâ açık görünüyor (bitiş geçmişe alınamadı)');
      K('P2',await yokla(()=>radio(p,A.ben).isChecked(),4000),dil+': Premium bitince "'+A.ben+'" seçili profil olmadı');
      K('P2',!await radio(p,'Ayşe').isChecked().catch(()=>true),dil+': Premium bitince Ayşe hâlâ seçili');
      K('P3',await notVar(p,D),dil+': Profilim›'+A.baslik+'\'da not yok: "'+D.not+'"');
      if(dil==='tr'){
        K('P5',await (await alerjen(p,D,D.glutenAd)).isChecked(),'Ben\'in Gluten seçimi duruyor olmalıydı');
        K('P5',!await (await alerjen(p,D,D.sutAd)).isChecked(),'Ayşe\'nin Süt seçimi Ben\'e geçmiş');
      }
      await p.getByRole('link',{name:D.oku,exact:true}).click();await p.waitForLoadState('networkidle');
      if(dil==='tr'){
        K('P2',await tara(p,D,D.glutenMetin),'tr: Gluten metni sonuç vermedi');
        const t=await oku(p);
        K('P2',D.glutenUyari.test(t),'tr: Ben\'in alerjeni (Gluten) içeren metinde kişisel uyarı çıkmadı');
        K('P2',await p.getByText(A.satir('Ayşe'),{exact:true}).count()===0,'tr: sonuçta "Profil: Ayşe" yazıyor');
        K('P3',await notVar(p,D),'tr: Etiket Oku sonuç ekranında not yok: "'+D.not+'"');
        await p.close();
        const q=await ac2(ctx,B+'ocr.html?magaza=sahte');
        K('P2',await tara(q.p,D,D.sutMetin),'tr: Süt metni sonuç vermedi');
        const t2=await oku(q.p);
        K('P2',!D.sutUyari.test(t2),'tr: yalnız Ayşe\'nin alerjeni (Süt) için Ben profilinde kişisel uyarı çıktı');
        K('P2',await q.p.getByText(A.satir('Ayşe'),{exact:true}).count()===0,'tr: Süt metninde "Profil: Ayşe" yazıyor');
        K('P3',await notVar(q.p,D),'tr: Süt taramasında sonuç ekranında not yok');
        await q.p.close();
      }else{
        K('P2',await tara(p,D,D.genel),'en: metin sonuç vermedi');
        await oku(p);
        K('P2',await p.getByText(A.satir('Ayşe'),{exact:true}).count()===0,'en: sonuçta "Profile: Ayşe" yazıyor');
        K('P3',await notVar(p,D),'en: sonuç ekranında not yok: "'+D.not+'"');
        await p.close();
      }
      K('P2',r.errs.length===0,dil+': sayfa hatası: '+r.errs.join(' | '));
    });
    await bolum('P1 '+dil,br,o,ok,async ctx=>{
      const r=await kur(ctx,B,D);
      K('P1',!!r,dil+': ön koşul: Premium satın alınıp Ayşe eklenemedi');
      if(!r)return;
      const p=r.p;
      K('P1',await gorunur(p.getByRole('radio',{name:'Ayşe',exact:true}),5000),dil+': eklenmiş üye "Ayşe" görünmüyor');
      await p.getByRole('radio',{name:'Ayşe',exact:true}).click({force:true}).catch(()=>{});
      K('P1',await gorunur(dlg(p,D),4000),dil+': Premium yokken Ayşe\'ye dokunmak satın alma ekranını açmadı');
      K('P1',await radio(p,A.ben).isChecked().catch(()=>false),dil+': Ayşe\'ye dokununca "'+A.ben+'" seçili kalmadı');
      K('P1',!await radio(p,'Ayşe').isChecked().catch(()=>true),dil+': Premium yokken Ayşe seçilebildi (radio işaretlendi)');
      await p.close();
      const s=await ac2(ctx,B+'ocr.html?magaza=sahte#profil');
      await s.p.getByRole('button',{name:A.ekle}).first().click();
      K('P6',await gorunur(dlg(s.p,D),4000),dil+': Premium yokken "'+A.ekle+'" satın alma ekranını açmadı');
      K('P6',await s.p.getByLabel(A.ad,{exact:true}).count()===0,dil+': Premium yokken ad sorusu açıldı');
      await s.p.close();
    });
  }
  for(const D of [TR,EN]){
    const o=D===TR?opt:{...opt,locale:'en-US'},dil=D.kod,A=D.aile;
    await bolum('P3-P7 '+dil,br,o,ok,async ctx=>{
      const {p}=await ac2(ctx,B+'ocr.html?magaza=sahte#profil');
      K('P3',await satinAl(p,D),dil+': ön koşul: Premium satın alınamadı');
      await yerlesince(()=>p.locator('body').innerText(),3000);
      K('P3',await p.getByText(D.not).count()===0,dil+': Premium açık ve üyesizken Profilim\'de not görünüyor');
      const t=await oku(p);
      K('P7',!D.yasak.test(t),dil+': Aile açıklaması hâlâ "'+(dil==='tr'?'eklenen profiller her zaman kullanılabilir':'added profiles always stay available')+'" diyor');
      if(dil==='tr'){
        const s=t.split('\n').map(x=>x.trim());
        const i=s.findIndex(x=>x===A.baslik);
        const j=i<0?-1:s.findIndex((x,k)=>k>i&&(x===A.ben||/^Alerjenler/.test(x)));
        const acik=i<0?'':s.slice(i+1,j<0?i+9:j).join(' ');
        K('P7',i>=0&&/Premium/.test(acik),'tr: Aile açıklama metninde "Premium" geçmiyor (okunan: "'+acik+'")');
      }
      await p.getByRole('link',{name:D.oku,exact:true}).click();await p.waitForLoadState('networkidle');
      K('P3',await tara(p,D,D.genel),dil+': metin sonuç vermedi');
      await yerlesince(()=>p.locator('body').innerText(),3000);
      K('P3',await p.getByText(D.not).count()===0,dil+': Premium açık ve üyesizken sonuç ekranında not görünüyor');
      await p.close();
    });
  }
  await bolum('P7 tr yok',br,opt,ok,async ctx=>{
    const {p}=await ac2(ctx,B+'ocr.html#profil');
    const t=await oku(p);
    K('P7',!TR.yasak.test(t),'tr: Premium yokken Aile açıklaması eski ifadeyi söylüyor');
    await p.close();
  });
  await bolum('P4',br,opt,ok,async ctx=>{
    const D=TR,A=D.aile;
    const r=await kur(ctx,B,D);
    K('P4',!!r,'ön koşul: Premium satın alınıp Ayşe eklenemedi');
    if(!r)return;
    const p=r.p;
    K('P4',await notVar(p,D),'ön koşul: Premium bitmişken not görünmüyor');
    K('P4',await satinAl(p,D),'ön koşul: Premium yeniden satın alınamadı (sahte mağaza)');
    K('P4',await gorunur(p.getByText('Premium açık'),4000),'yeniden satın alımdan sonra "Premium açık" yok');
    K('P3',await yokla(async()=>await p.getByText(D.not).count()===0,3000),'Premium yeniden açılınca not hâlâ görünüyor');
    const ayse=p.getByRole('radio',{name:'Ayşe',exact:true});
    K('P4',await gorunur(ayse,3000),'Premium yeniden açılınca Ayşe görünmüyor (üye verisi silinmiş)');
    await ayse.click();
    K('P4',await yokla(()=>ayse.isChecked(),3000),'Premium açıkken Ayşe seçilemedi');
    K('P4',!await dlg(p,D).isVisible().catch(()=>false),'Premium açıkken Ayşe\'ye dokununca satın alma ekranı açıldı');
    K('P4',await (await alerjen(p,D,D.sutAd)).isChecked(),'Ayşe\'nin Süt seçimi aynen durmuyor');
    await p.getByRole('link',{name:D.oku,exact:true}).click();await p.waitForLoadState('networkidle');
    K('P4',await tara(p,D,D.sutMetin),'Süt metni sonuç vermedi');
    K('P4',await gorunur(p.getByText(A.satir('Ayşe'),{exact:true}),5000),'Ayşe seçiliyken sonuçta "Profil: Ayşe" yazmıyor');
    K('P4',await gorunur(p.getByText(D.sutUyari),3000),'Ayşe seçiliyken Süt kişisel uyarısı çıkmadı');
    K('P4',await p.getByText(D.not).count()===0,'Premium açıkken sonuç ekranında not görünüyor');
    await p.getByRole('link',{name:D.profil,exact:true}).click();
    await p.getByRole('radio',{name:A.ben,exact:true}).click();
    K('P5',await (await alerjen(p,D,D.glutenAd)).isChecked(),'Ben\'in Gluten seçimi kayboldu');
    K('P5',!await (await alerjen(p,D,D.sutAd)).isChecked(),'Ayşe\'nin Süt seçimi Ben\'e geçmiş');
    K('P4',r.errs.length===0,'sayfa hatası: '+r.errs.join(' | '));
    await p.close();
  });
};
