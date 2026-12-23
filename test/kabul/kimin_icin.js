// Kabul testi: ilk açılışta "Kimin için bakıyorsunuz?" kartı. Kod görülmeden, yalnızca istenen davranıştan yazıldı (sınayan ajan).
// İstenen davranış:
//  1. Temiz cihazda (profil seçimi yok, tarama geçmişi yok) Etiket Oku'da, sonuç yokken, fotoğraf düğmelerinin altında kart:
//     başlık "Kimin İçin Bakıyorsunuz?", açıklama "Seçerseniz uyarılar o kişiye göre çıkar. Sonra Profilim'den değiştirebilirsiniz."
//  2. Altı düğme (aria-pressed): Hamileyim, Emziriyorum, Bebek (1 yaşından küçük), Çocuk, Vegan, Vejetaryen. Basınca hemen
//     Profilim'e kaydedilir: Profilim'de aynı seçenek işaretli görünür. Seçim sonucu etkiler (Hamileyim + alkol: hamilelik kartı).
//  3. "Alerjim var" Profilim'i açar, "Alerjenler" satırı açık gelir. "Tamam" kartı kapatır. Kapandıktan sonra (Tamam ya da
//     Alerjim var) sayfa yeniden yüklenince kart bir daha görünmez.
//  4. Kart yalnız yeni cihazda: tarama yapılmış cihazda ya da Profilim'de seçim yapılmışsa görünmez.
//  5. 320x568'de "Fotoğraf çek" kaydırmadan görünür kalır.
// Öğeler rolüyle / görünen metinle bulunur: karttaki "Hamileyim" DÜĞMESİ ile Profilim'deki "Hamileyim" ONAY KUTUSU rolüyle ayrılır.
// Her durum kendi yeni bağlamında (temiz cihaz) ve paralel koşar; TR ve EN.
// Belirsiz yorumlar (sınayan seçti, doğrulanmadı): sonuç ekrandayken kartın görünüp görünmediği sınanmaz; "Alerjenler satırı
// açık" = o satırdaki bir alerjen onay kutusu (Süt / Milk) görünür; "kayıtlı" = Profilim'de onay kutusu işaretli (checked).
const {ac,gorunur,yerlesince,bolumAc}=require('./_ortak.js');

const DIL={
  tr:{locale:'tr-TR',baslik:'Kimin İçin Bakıyorsunuz?',aciklama:"Seçerseniz uyarılar o kişiye göre çıkar. Sonra Profilim'den değiştirebilirsiniz.",
    sec:['Hamileyim','Emziriyorum','Bebek (1 yaşından küçük)','Çocuk','Vegan','Vejetaryen'],alerjim:'Alerjim var',tamam:'Tamam',
    profil:'Profilim',oku:'Etiket Oku',yasam:'Yaşam Evresi',alerjen:'Alerjenler',kutu:'Süt',foto:'Fotoğraf çek',ornek:'Örnek metin dene',
    metinBaslik:'Okunan Metin',ph:/Okunan metin burada görünür/,hamile:'Hamilelik: dikkat',metin:'İçindekiler: su, şeker, etil alkol, aroma.',
    paylas:/Sonucu görsel olarak paylaş/,son:'Son Okutulanlar'},
  en:{locale:'en-US',baslik:'Who Are You Checking For?',aciklama:'Choose and alerts are shown for that person. You can change this later in My Profile.',
    sec:['Pregnant','Breastfeeding','Baby (under 1 year)','Child','Vegan','Vegetarian'],alerjim:'I have allergies',tamam:'Done',
    profil:'My Profile',oku:'Read Label',yasam:'Life Stage',alerjen:'Allergens',kutu:'Milk',foto:'Take photo',ornek:'Try sample text',
    metinBaslik:'Text Read',ph:/text that was read appears here/i,hamile:'Pregnancy: caution',metin:'Ingredients: water, sugar, ethyl alcohol, flavouring.',
    paylas:/Share the result as an image/,son:'Recently Scanned'},
};

const baslik=(p,d)=>p.getByText(d.baslik,{exact:true});
const dugme=(p,ad,ek)=>p.getByRole('button',{name:ad,exact:true,...(ek||{})});
const onay=(p,ad,ek)=>p.getByRole('checkbox',{name:ad,exact:true,...(ek||{})});
// Profilim'de "Yaşam Evresi" satırını (kapalıysa) açar; onay kutusu görününce döner
async function yasamAc(p,d,ad){
  const cb=onay(p,ad);
  await bolumAc(p.getByText(d.yasam,{exact:true}),cb,800);
  return gorunur(cb,4000);
}
async function yeni(br,B,opt,dil,adres,boyut){
  const d=DIL[dil];
  const ctx=await br.newContext({...opt,locale:d.locale,...(boyut?{viewport:boyut}:{})});
  const r=await ac(ctx,B+(adres||'ocr.html'));
  return {...r,ctx,d};
}

// 1) Temiz cihaz: kart, açıklama, altı düğme (basılı değil), "Alerjim var", "Tamam"; kart fotoğraf düğmesinin altında
async function gorunum(br,B,opt,ok,dil){
  const et='1 '+dil;
  const {p,errs,ctx,d}=await yeni(br,B,opt,dil);
  try{
    ok(await gorunur(baslik(p,d),6000),et+': temiz cihazda "'+d.baslik+'" kartı görünmüyor');
    ok(await gorunur(p.getByText(d.aciklama,{exact:true}),2000),et+': kart açıklaması görünmüyor');
    for(const ad of d.sec){
      ok(await gorunur(dugme(p,ad,{pressed:false}),2000),et+': "'+ad+'" düğmesi (basılı değil) görünmüyor');
    }
    ok(await gorunur(dugme(p,d.alerjim),2000),et+': "'+d.alerjim+'" düğmesi görünmüyor');
    ok(await gorunur(dugme(p,d.tamam),2000),et+': "'+d.tamam+'" düğmesi görünmüyor');
    const kb=await baslik(p,d).first().boundingBox(),fb=await p.getByText(d.foto,{exact:true}).first().boundingBox();
    ok(!!kb&&!!fb&&kb.y>=fb.y+fb.height-1,et+': kart fotoğraf düğmelerinin altında değil (kart y='+(kb&&kb.y)+', fotoğraf düğmesi alt='+(fb&&fb.y+fb.height)+')');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

// 2) Bir seçenek: basılı olur, Profilim'de işaretli görünür (her seçenek kendi temiz cihazında)
async function secim(br,B,opt,ok,dil,i){
  const {p,errs,ctx,d}=await yeni(br,B,opt,dil),ad=d.sec[i],et='2 '+dil+' "'+ad+'"';
  try{
    if(!await gorunur(baslik(p,d),6000)){ok(false,et+': kart görünmüyor');return}
    await dugme(p,ad).click();
    ok(await gorunur(dugme(p,ad,{pressed:true}),3000),et+': basınca düğme basılı (aria-pressed=true) olmadı');
    await p.getByRole('link',{name:d.profil}).first().click();
    ok(await yasamAc(p,d,ad),et+': Profilim\'de "'+ad+'" onay kutusu bulunamadı');
    ok(await gorunur(onay(p,ad,{checked:true}),4000),et+': Profilim\'de "'+ad+'" işaretli değil (hemen kaydedilmedi)');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

// 3) Seçim sonucu etkiler: Hamileyim + alkollü gıda metni → hamilelik kartı
async function etki(br,B,opt,ok,dil){
  const {p,errs,ctx,d}=await yeni(br,B,opt,dil),et='3 '+dil;
  try{
    if(!await gorunur(baslik(p,d),6000)){ok(false,et+': kart görünmüyor');return}
    await dugme(p,d.sec[0]).click();
    ok(await gorunur(dugme(p,d.sec[0],{pressed:true}),3000),et+': "'+d.sec[0]+'" basılı olmadı');
    const kutu=p.getByPlaceholder(d.ph);
    await bolumAc(p.getByText(d.metinBaslik,{exact:true}),kutu,500);
    await kutu.first().fill(d.metin);
    ok(await gorunur(p.getByText(d.hamile,{exact:true}),8000),et+': alkollü metinde "'+d.hamile+'" kartı çıkmadı (kart seçimi profile yazmadı)');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

// 4) "Alerjim var": Profilim açılır, "Alerjenler" satırı açık; yeniden yüklenince kart yok
async function alerjim(br,B,opt,ok,dil){
  const {p,errs,ctx,d}=await yeni(br,B,opt,dil),et='4 '+dil;
  try{
    if(!await gorunur(baslik(p,d),6000)){ok(false,et+': kart görünmüyor');return}
    await dugme(p,d.alerjim).click();
    ok(await gorunur(p.getByRole('checkbox',{name:d.kutu,exact:true}),5000),et+': "'+d.alerjim+'" sonrası Profilim\'de "'+d.alerjen+'" satırı açık gelmedi ("'+d.kutu+'" onay kutusu görünmüyor)');
    await p.goto(B+'ocr.html');await p.waitForLoadState('networkidle');
    ok(await gorunur(p.getByText(d.foto,{exact:true}),5000),et+': ön koşul: Etiket Oku yeniden yüklenmedi');
    ok(!await gorunur(baslik(p,d),1500),et+': "'+d.alerjim+'" sonrası yeniden yüklemede kart yine görünüyor');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

// 5) "Tamam": kart kapanır, yeniden yüklemede yok
async function tamam(br,B,opt,ok,dil){
  const {p,errs,ctx,d}=await yeni(br,B,opt,dil),et='5 '+dil;
  try{
    if(!await gorunur(baslik(p,d),6000)){ok(false,et+': kart görünmüyor');return}
    await dugme(p,d.tamam).click();
    ok(await yerlesince(async()=>!await baslik(p,d).first().isVisible().catch(()=>false),4000),et+': "'+d.tamam+'" kartı kapatmadı');
    await p.goto(B+'ocr.html');await p.waitForLoadState('networkidle');
    ok(await gorunur(p.getByText(d.foto,{exact:true}),5000),et+': ön koşul: Etiket Oku yeniden yüklenmedi');
    ok(!await gorunur(baslik(p,d),1500),et+': "'+d.tamam+'" sonrası yeniden yüklemede kart yine görünüyor');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

// 6) Yeni cihaz değil: tarama yapılmış cihaz (örnek metin, sonra sayfayı yenileme) ve Profilim'de seçim yapılmış cihaz
async function eskiCihaz(br,B,opt,ok,dil){
  const et='6 '+dil;
  {
    const {p,errs,ctx,d}=await yeni(br,B,opt,dil,'ocr.html?ornek=1');
    try{
      ok(await gorunur(baslik(p,d),6000),et+': ön koşul: temiz cihazda kart yok');
      await p.getByRole('button',{name:d.ornek}).click();
      ok(await gorunur(p.getByRole('button',{name:d.paylas}),8000),et+': ön koşul: örnek metin sonuç vermedi');
      // Gerçek yenileme: aynı sekmede adrese yeniden gitmek son sonucu geri getirir, "Son Okutulanlar" yenilemede görünür
      await p.reload();await p.waitForLoadState('networkidle');
      ok(await gorunur(p.getByText(d.son,{exact:true}),5000),et+': ön koşul: yeniden yüklemede "'+d.son+'" görünmüyor');
      ok(!await gorunur(baslik(p,d),1500),et+': tarama yapılmış cihazda kart görünüyor');
      ok(errs.length===0,et+': tarama: sayfa hatası: '+errs.join(' | '));
    }finally{await ctx.close()}
  }
  {
    // Profilim'de seçim (kartı hiç görmeden: adres doğrudan #profil)
    const {p,errs,ctx,d}=await yeni(br,B,opt,dil,'ocr.html#profil');
    try{
      ok(await yasamAc(p,d,d.sec[1]),et+': ön koşul: Profilim "'+d.yasam+'" satırı açılmadı');
      await onay(p,d.sec[1]).check();
      ok(await gorunur(onay(p,d.sec[1],{checked:true}),3000),et+': ön koşul: seçenek işaretlenmedi');
      await p.getByRole('link',{name:d.oku}).first().click();
      ok(await gorunur(p.getByText(d.foto,{exact:true}),5000),et+': ön koşul: Etiket Oku açılmadı');
      ok(!await gorunur(baslik(p,d),1500),et+': Profilim\'de seçim varken kart görünüyor (gezinme)');
      await p.goto(B+'ocr.html');await p.waitForLoadState('networkidle');
      ok(await gorunur(p.getByText(d.foto,{exact:true}),5000),et+': ön koşul: yeniden yükleme sonrası Etiket Oku açılmadı');
      ok(!await gorunur(baslik(p,d),1500),et+': Profilim\'de seçim varken yeniden yüklemede kart görünüyor');
      ok(errs.length===0,et+': seçimli: sayfa hatası: '+errs.join(' | '));
    }finally{await ctx.close()}
  }
}

// 7) 320x568: kart fotoğraf düğmesini ilk ekrandan itmez
async function kucukEkran(br,B,opt,ok,dil){
  const {p,errs,ctx,d}=await yeni(br,B,opt,dil,'ocr.html',{width:320,height:568}),et='7 '+dil;
  try{
    ok(await gorunur(baslik(p,d),6000),et+': ön koşul: kart görünmüyor (test boşa geçerdi)');
    const fb=await p.getByText(d.foto,{exact:true}).first().boundingBox();
    ok(!!fb&&fb.y>=0&&fb.y+fb.height<=568,et+': 320x568 ekranda "'+d.foto+'" kaydırmadan görünmüyor (kutu: '+JSON.stringify(fb)+')');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  for(const dil of ['tr','en']){
    isler.push(gorunum(br,B,opt,ok,dil),etki(br,B,opt,ok,dil),alerjim(br,B,opt,ok,dil),tamam(br,B,opt,ok,dil),eskiCihaz(br,B,opt,ok,dil),kucukEkran(br,B,opt,ok,dil));
    for(let i=0;i<6;i++)isler.push(secim(br,B,opt,ok,dil,i));
  }
  // Bir bölüm çökerse ötekiler sürer (ok ile işaretlenir)
  await Promise.all(isler.map(s=>s.catch(e=>ok(false,'bölüm çöktü: '+e.message.split('\n')[0]))));
};
