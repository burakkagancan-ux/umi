// Kabul testi: "Kaçındıklarım" listesi (sınayan ajan, kod görülmeden yalnızca istenen davranıştan).
// Profilim › Sizin İçin Uyarılar altında "Kaçındıklarım" açılır satırı: hazır onay kutuları, "N seçili", not, kendi madde ekleme
// (ekle / yinelenen / tek harf / sil). Sonuçta kişisel kart: "Kaçındıklarınızdan Var" (satır "Grup: etikette bulunan yazım" ve
// "Bu listeyi siz seçtiniz; sağlık uyarısı değildir.") ya da "Kaçındıklarınız Bulunamadı" ("Bu bir onay değildir" ile başlayan not).
// Olumsuz ifade sayılmaz (palm yağı içermez, alkolsüz); yağ alkolleri Alkol (etanol) değildir, ALCOHOL DENAT. öyledir; grup
// türe göre (Silikonlar/Parabenler gıdada kart çıkarmaz); kendi eklenen madde üç türde aranır. TR ve EN.
// Başlıklar CSS ile büyük harfe çevrilebilir: karşılaştırma boşluk ve büyük/küçük harf (dile göre) normalleştirilerek yapılır.
// Belirsizler (doğrulanmadı): kart satırı "Grup: yazım" tek metin parçası sayılır; "Bu bir onay değildir" notu başlıktan sonraki
// 400 karakterde aranır (EN karşılığı verilmedi: /not an? (approval|confirmation)/ kabul edilir); "N seçili" yalnız onay kutularını sayar.
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const DIL={
  tr:{locale:'tr-TR',loc:'tr',profil:'Profilim',oku:'Etiket Oku',satir:'Kaçındıklarım',
    not:"Uyarı değildir: Umi bu maddelere zararlı demez, yalnızca listenizdekileri etikette gösterir.",
    sec:['Palm yağı','Silikonlar','Parabenler','Sülfatlar (SLS, SLES)','Eklenmiş folik asit','Alkol (etanol)','Kafein'],
    secili:n=>n+' seçili',alan:'Başka bir madde ekleyin',ekle:'Listeme ekle',cikar:a=>a+' listemden çıkarılsın',
    zaten:a=>a+' zaten listenizde.',kisa:'En az 2 harf yazın.',
    var:'Kaçındıklarınızdan Var',yok:'Kaçındıklarınız Bulunamadı',siz:'Bu listeyi siz seçtiniz; sağlık uyarısı değildir.',onay:/Bu bir onay değildir/i,
    gida:'Gıda',koz:'Kozmetik',tem:'Temizlik',ph:/Okunan metin burada görünür/,metinBaslik:'Okunan Metin',kaydet:/Sonucu görsel olarak paylaş/,
    palm:'İçindekiler: su, şeker, palm yağı, tuz.',palmYok:'İçindekiler: su, şeker, tuz.',palmOlumsuz:'İçindekiler: su, şeker, tuz. Palm yağı içermez.',
    alkolsuz:'Alkolsüz içecek. İçindekiler: su, şeker, aroma.',
    kozYag:'Ingredients: Aqua, Cetyl Alcohol, Cetearyl Alcohol, Glycerin.',kozAlkol:'Ingredients: Aqua, Alcohol Denat., Glycerin.',
    kozHepsi:'Ingredients: Aqua, Methylparaben, Dimethicone, Cyclopentasiloxane, Sodium Laureth Sulfate.',
    gidaKoz:'İçindekiler: su, şeker, dimethicone, methylparaben, tuz.',
    ozel:'Zeytinoloz',gOzel:'İçindekiler: su, şeker, zeytinoloz, tuz.',kOzel:'Ingredients: Aqua, Zeytinoloz, Glycerin.',tOzel:'İçindekiler: su, zeytinoloz.'},
  en:{locale:'en-US',loc:'en',profil:'My Profile',oku:'Read Label',satir:'Things I Avoid',
    not:"Not a warning: Umi doesn't say these are harmful; it only shows the ones on your list on the label.",
    sec:['Palm oil','Silicones','Parabens','Sulphates (SLS, SLES)','Added folic acid','Alcohol (ethanol)','Caffeine'],
    secili:n=>n+' selected',alan:'Add another ingredient',ekle:'Add to my list',cikar:a=>'Remove '+a+' from my list',
    zaten:a=>a+' is already on your list.',kisa:'Type at least 2 letters.',
    var:'Contains Things You Avoid',yok:'None of the Things You Avoid Found',siz:'You chose this list; it is not a health warning.',onay:/not an? (approval|confirmation)/i,
    gida:'Food',koz:'Cosmetics',tem:'Cleaning',ph:/text that was read appears here/i,metinBaslik:'Text Read',kaydet:/Share the result as an image/,
    palm:'Ingredients: water, sugar, palm oil, salt.',palmYok:'Ingredients: water, sugar, salt.',palmOlumsuz:'Ingredients: water, sugar, salt. Contains no palm oil.',
    alkolsuz:'Alcohol-free drink. Ingredients: water, sugar, flavouring.',
    kozYag:'Ingredients: Aqua, Cetyl Alcohol, Cetearyl Alcohol, Glycerin.',kozAlkol:'Ingredients: Aqua, Alcohol Denat., Glycerin.',
    kozHepsi:'Ingredients: Aqua, Methylparaben, Dimethicone, Cyclopentasiloxane, Sodium Laureth Sulfate.',
    gidaKoz:'Ingredients: water, sugar, dimethicone, methylparaben, salt.',
    ozel:'Zeytinoloz',gOzel:'Ingredients: water, sugar, zeytinoloz, salt.',kOzel:'Ingredients: Aqua, Zeytinoloz, Glycerin.',tOzel:'Ingredients: water, zeytinoloz.'},
};
const norm=(s,d)=>s.replace(/\s+/g,' ').toLocaleLowerCase(d.loc);
const icerir=(t,s,d)=>norm(t,d).includes(norm(s,d));
const govde=p=>p.locator('body').innerText();
const onay=(p,ad)=>p.getByRole('checkbox',{name:ad,exact:true});
async function yokla(fn,ms){const son=Date.now()+(ms||5000);for(;;){let v=false;try{v=await fn()}catch(e){}if(v)return v;if(Date.now()>son)return false;await new Promise(r=>setTimeout(r,150))}}

async function yeni(br,B,opt,dil,adres){
  const d=DIL[dil],ctx=await br.newContext({...opt,locale:d.locale});
  return {ctx,d,...await ac(ctx,B+(adres||'ocr.html#profil'))};
}
// Profilim'de "Kaçındıklarım" satırını açar
async function satirAc(p,d){
  if(!await gorunur(onay(p,d.sec[0]),600))await p.getByText(d.satir,{exact:true}).first().click();
  return gorunur(onay(p,d.sec[0]),4000);
}
async function sec(p,d,adlar){for(const a of adlar)await onay(p,a).check()}
// Yeni sayfada ürün metnini girer ve sonucu bekler; döner: sayfa (bağlam aynı: seçimler cihazda kalır)
async function tara(ctx,B,d,tur,metin){
  const {p,errs}=await ac(ctx,B+'ocr.html');
  await p.getByRole('radio',{name:tur}).click();
  const kutu=p.getByPlaceholder(d.ph);
  if(!await gorunur(kutu,500))await p.getByText(d.metinBaslik,{exact:true}).first().click();
  await kutu.first().fill(metin);
  return {p,errs};
}
// Sonuç ekranının yerleşmiş metni; beklenen (varsa) gerçekleşene dek yoklanır
async function sonuc(p,d,beklenen){
  await gorunur(p.getByRole('button',{name:d.kaydet}),10000);
  const son=Date.now()+8000;let t;
  for(;;){t=await yerlesince(()=>govde(p),3000);if(!beklenen||beklenen(t)||Date.now()>son)return t}
}
const blok=(t,d,baslik)=>{const n=norm(t,d),i=n.indexOf(norm(baslik,d));return i<0?'':n.slice(i,i+700)};

// A) Profilim arayüzü
async function arayuz(br,B,opt,ok,dil){
  const {p,errs,ctx,d}=await yeni(br,B,opt,dil),et='A '+dil;
  try{
    ok(await gorunur(p.getByText(d.satir,{exact:true}),5000),et+': Profilim\'de "'+d.satir+'" satırı yok');
    if(!await satirAc(p,d)){ok(false,et+': satır açılınca "'+d.sec[0]+'" onay kutusu görünmüyor');return}
    ok(await gorunur(p.getByText(d.not,{exact:true}),2000),et+': not metni görünmüyor');
    for(const a of d.sec)ok(await gorunur(onay(p,a),1500),et+': "'+a+'" onay kutusu yok');
    await onay(p,d.sec[0]).check();
    ok(await gorunur(p.getByText(d.secili(1),{exact:true}),3000),et+': 1 seçimden sonra "'+d.secili(1)+'" görünmüyor');
    await onay(p,d.sec[6]).check();
    ok(await gorunur(p.getByText(d.secili(2),{exact:true}),3000),et+': 2 seçimden sonra "'+d.secili(2)+'" görünmüyor');
    const alan=p.getByLabel(d.alan),ekle=p.getByRole('button',{name:d.ekle,exact:true});
    ok(await gorunur(alan,2000)&&await gorunur(ekle,1000),et+': "'+d.alan+'" alanı ya da "'+d.ekle+'" düğmesi yok');
    await alan.first().fill(d.ozel);await ekle.click();
    const cikar=p.getByRole('button',{name:d.cikar(d.ozel),exact:true});
    ok(await gorunur(cikar,3000),et+': eklenen ad için "'+d.cikar(d.ozel)+'" düğmesi yok');
    await alan.first().fill(d.ozel);await ekle.click();
    ok(await gorunur(p.getByText(d.zaten(d.ozel),{exact:true}),3000),et+': yinelenen ad için "'+d.zaten(d.ozel)+'" iletisi yok');
    ok(await cikar.count()===1,et+': aynı ad iki kez eklendi ('+await cikar.count()+' silme düğmesi)');
    await alan.first().fill('a');await ekle.click();
    ok(await gorunur(p.getByText(d.kisa,{exact:true}),3000),et+': tek harf için "'+d.kisa+'" iletisi yok');
    await cikar.first().click();
    ok(await yokla(async()=>await cikar.count()===0,3000),et+': silme düğmesi eklenen adı kaldırmadı');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

// B) Gıda: bulundu / bulunamadı / olumsuz ifade (bir bağlamda ayrı sayfalarla; seçim cihazda kalır)
async function gida(br,B,opt,ok,dil){
  const {p:pp,ctx,d}=await yeni(br,B,opt,dil),et='B '+dil;
  try{
    if(!await satirAc(pp,d)){ok(false,et+': satır açılmadı');return}
    await sec(pp,d,[d.sec[0],d.sec[5]]);
    {
      const {p,errs}=await tara(ctx,B,d,d.gida,d.palm);
      const t=await sonuc(p,d,t=>icerir(t,d.var,d));
      ok(icerir(t,d.var,d),et+': palm yağı içeren metinde "'+d.var+'" başlığı yok');
      const b=blok(t,d,d.var);
      ok(b.includes(norm(d.sec[0]+': '+d.sec[0].toLocaleLowerCase(d.loc),d)),et+': satır "'+d.sec[0]+': '+d.sec[0].toLowerCase()+'" biçiminde yok: '+b.slice(0,200));
      ok(b.includes(norm(d.siz,d)),et+': "'+d.siz+'" notu yok');
      ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
      await p.close();
    }
    for(const [ad,metin] of [['hiçbiri yok',d.palmYok],['olumsuz palm',d.palmOlumsuz],['alkolsüz',d.alkolsuz]]){
      const {p}=await tara(ctx,B,d,d.gida,metin);
      const t=await sonuc(p,d,t=>icerir(t,d.yok,d));
      ok(icerir(t,d.yok,d),et+' ('+ad+'): "'+d.yok+'" başlığı yok');
      ok(!icerir(t,d.var,d),et+' ('+ad+'): olumsuz ifade ya da yokluk "bulundu" sayıldı');
      ok(d.onay.test(blok(t,d,d.yok)),et+' ('+ad+'): "'+d.yok+'" altında "onay değildir" notu yok');
      await p.close();
    }
  }finally{await ctx.close()}
}

// C) Kozmetik: yağ alkolleri Alkol değil, ALCOHOL DENAT. Alkol; paraben/silikon/sülfat grupları
async function kozmetik(br,B,opt,ok,dil){
  const {p:pp,ctx,d}=await yeni(br,B,opt,dil),et='C '+dil;
  try{
    if(!await satirAc(pp,d)){ok(false,et+': satır açılmadı');return}
    await sec(pp,d,[d.sec[1],d.sec[2],d.sec[3],d.sec[5]]);
    {
      const {p}=await tara(ctx,B,d,d.koz,d.kozYag);
      const t=await sonuc(p,d);
      ok(icerir(t,d.yok,d)&&!icerir(t,d.var,d),et+': yağ alkolleri (cetyl/cetearyl) "'+d.sec[5]+'" sayıldı ya da "'+d.yok+'" yok');
      await p.close();
    }
    {
      const {p}=await tara(ctx,B,d,d.koz,d.kozAlkol);
      const t=await sonuc(p,d,t=>icerir(t,d.var,d));
      ok(blok(t,d,d.var).includes(norm(d.sec[5]+': alcohol denat',d)),et+': ALCOHOL DENAT. için "'+d.sec[5]+': alcohol denat…" satırı yok: '+blok(t,d,d.var).slice(0,200));
      await p.close();
    }
    {
      const {p}=await tara(ctx,B,d,d.koz,d.kozHepsi);
      const t=await sonuc(p,d,t=>icerir(t,d.var,d));
      const b=blok(t,d,d.var);
      ok(b.includes(norm(d.sec[2]+': methylparaben',d)),et+': "'+d.sec[2]+': methylparaben" satırı yok: '+b.slice(0,300));
      ok(b.includes(norm(d.sec[1]+': ',d))&&b.includes('dimethicone')&&b.includes('cyclopentasiloxane'),et+': "'+d.sec[1]+'" altında dimethicone ve cyclopentasiloxane yok: '+b.slice(0,300));
      ok(b.includes(norm(d.sec[3]+': sodium laureth sulfate',d)),et+': "'+d.sec[3]+': sodium laureth sulfate" satırı yok');
      await p.close();
    }
  }finally{await ctx.close()}
}

// D) Silikonlar/Parabenler gıdada kart çıkarmaz
async function gidaGrup(br,B,opt,ok,dil){
  const {p:pp,ctx,d}=await yeni(br,B,opt,dil),et='D '+dil;
  try{
    if(!await satirAc(pp,d)){ok(false,et+': satır açılmadı');return}
    await sec(pp,d,[d.sec[1],d.sec[2]]);
    const {p}=await tara(ctx,B,d,d.gida,d.gidaKoz);
    const t=await sonuc(p,d);
    ok(!icerir(t,d.var,d)&&!icerir(t,d.yok,d),et+': yalnız silikon/paraben seçiliyken gıdada Kaçındıklarım kartı çıktı');
  }finally{await ctx.close()}
}

// E) Kendi eklenen madde üç türde aranır
async function ozel(br,B,opt,ok,dil){
  const {p:pp,ctx,d}=await yeni(br,B,opt,dil),et='E '+dil;
  try{
    if(!await satirAc(pp,d)){ok(false,et+': satır açılmadı');return}
    await pp.getByLabel(d.alan).first().fill(d.ozel);
    await pp.getByRole('button',{name:d.ekle,exact:true}).click();
    ok(await gorunur(pp.getByRole('button',{name:d.cikar(d.ozel),exact:true}),3000),et+': ön koşul: madde eklenmedi');
    for(const [tur,metin] of [[d.gida,d.gOzel],[d.koz,d.kOzel],[d.tem,d.tOzel]]){
      const {p}=await tara(ctx,B,d,tur,metin);
      const t=await sonuc(p,d,t=>icerir(t,d.var,d));
      ok(blok(t,d,d.var).includes(norm(d.ozel+': '+d.ozel,d)),et+' ('+tur+'): kendi eklenen madde için "'+d.ozel+': '+d.ozel.toLowerCase()+'" satırı yok');
      await p.close();
    }
  }finally{await ctx.close()}
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  for(const dil of ['tr','en'])isler.push(arayuz(br,B,opt,ok,dil),gida(br,B,opt,ok,dil),kozmetik(br,B,opt,ok,dil),gidaGrup(br,B,opt,ok,dil),ozel(br,B,opt,ok,dil));
  await Promise.all(isler.map(s=>s.catch(e=>ok(false,'bölüm çöktü: '+e.message.split('\n')[0]))));
};
