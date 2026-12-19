// Kabul testi: kayıtlı ürün izleme (sınayan ajan, kod görülmeden). Gıda ürünleriyle.
// Kaydedilen bir ürünün değerlendirmesi kaydedildiğinden bu yana değiştiyse (veri güncellemesi), uygulama açılınca Etiket Oku'da
// sonuç yokken kart: "Kaydettiğiniz {n} üründe değerlendirme değişti" + "Göster". "Göster" Kaydedilenler'i açar; değişen ürünün
// satırında "Değişti" etiketi, değişmeyende yok. Ürün açılınca mevcut "Kaydettiğinizden bu yana değerlendirme değişti" kartı
// görünür; ondan sonra o ürün sayılmaz (tek ürün değiştiyse kart kaybolur). Değişiklik yok / kayıt yok: kart yok.
// Değişiklik üretimi: ürünler kaydedildikten sonra, yeni sayfa yüklemesinde data/e_kodlari.json yanıtı p.route ile değiştirilir
// (E100 Kurkumin: yeşil → kırmızı). Hizmet çalışanı kabul bağlamında kapalı (opt.serviceWorkers='block'): engel çıkmadı.
// Belirsiz (doğrulanmadı): "Değişti" etiketi satır düğmesinin görünen metninde aranır.
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const dis=u=>!/^http:\/\/localhost:/.test(u);
const DIL={
  tr:{locale:'tr-TR',loc:'tr',ph:/Okunan metin burada görünür/,metinBaslik:'Okunan Metin',paylas:/Sonucu görsel olarak paylaş/,
    kaydet:'Bu ürünü kaydet',ad:'Ürün adı',kaydetOk:'Kaydet',kayitlar:'Kaydedilen Ürünlerim',ac:'Sonucu aç',foto:'Fotoğraf çek',
    kart:n=>'Kaydettiğiniz '+n+' üründe değerlendirme değişti',goster:'Göster',degisti:'Değişti',eski:'Kaydettiğinizden bu yana değerlendirme değişti',
    a:'Kurkuma',b:'Sabit',ma:'İçindekiler: su, E100, tuz.',mb:'İçindekiler: su, E200, tuz.'},
  en:{locale:'en-US',loc:'en',ph:/text that was read appears here/i,metinBaslik:'Text Read',paylas:/Share the result as an image/,
    kaydet:'Save this product',ad:'Product name',kaydetOk:'Save',kayitlar:'My Saved Products',ac:'Open result',foto:'Take photo',
    kart:n=>'The assessment changed for '+n+' of your saved products',goster:'Show',degisti:'Changed',eski:'The assessment has changed since you saved it',
    a:'Turmeric',b:'Steady',ma:'Ingredients: water, E100, salt.',mb:'Ingredients: water, E200, salt.'},
};

// E100'ü kırmızıya çeviren sayfa açılışı (degis=false: veri aynen)
async function ac2(ctx,adres,degis){
  const p=await ctx.newPage(),errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_|net::/.test(m.text()))errs.push(m.text())});
  await p.route('**/*',r=>dis(r.request().url())?r.abort():r.continue());
  if(degis)await p.route(/\/data\/e_kodlari\.json/,async r=>{
    const res=await r.fetch();const j=await res.json();
    for(const x of j.ingredients)if(x.id==='E100')x.risk_level='red';
    await r.fulfill({response:res,json:j});
  });
  await p.goto(adres);await p.waitForLoadState('networkidle');
  return {p,errs};
}
async function kaydet(ctx,B,d,ad,metin){
  const {p}=await ac2(ctx,B+'ocr.html',false);
  const kutu=p.getByPlaceholder(d.ph);
  if(!await gorunur(kutu,500))await p.getByText(d.metinBaslik,{exact:true}).first().click();
  await kutu.first().fill(metin);
  await gorunur(p.getByRole('button',{name:d.paylas}),10000);
  await p.getByRole('button',{name:d.kaydet}).click();
  await p.getByLabel(d.ad).first().fill(ad);
  await p.getByRole('button',{name:d.kaydetOk,exact:true}).click();
  await gorunur(p.getByText(ad).first(),4000);
  await p.close();
}
const kartYok=async(p,d,n,et,ok)=>{
  ok(await gorunur(p.getByText(d.foto,{exact:true}),5000),et+': ön koşul: Etiket Oku açılmadı');
  ok(!await gorunur(p.getByText(d.kart(n),{exact:true}),1500)&&!await gorunur(p.getByRole('button',{name:d.goster,exact:true}),300),et+': kart görünmemeliydi');
};

// Değişiklik var: kart, Göster, satır etiketleri, ürünü aç, sonra sayılmaz
async function degisen(br,B,opt,ok,dil){
  const d=DIL[dil],et='değişen '+dil;
  const ctx=await br.newContext({...opt,locale:d.locale});
  try{
    await kaydet(ctx,B,d,d.a,d.ma);
    await kaydet(ctx,B,d,d.b,d.mb);
    let {p,errs}=await ac2(ctx,B+'ocr.html',true);
    if(!await gorunur(p.getByText(d.kart(1),{exact:true}),8000)){ok(false,et+': "'+d.kart(1)+'" kartı çıkmadı');return}
    const goster=p.getByRole('button',{name:d.goster,exact:true});
    ok(await gorunur(goster,2000),et+': "'+d.goster+'" düğmesi yok');
    await goster.click();
    // Ekranın başlığı (heading): aynı metin Profilim'deki "Kaydedilen Ürünlerim" düğmesinde de var ve o ekran açılınca gizlenir
    ok(await gorunur(p.getByRole('heading',{name:d.kayitlar,exact:true}),4000),et+': "'+d.goster+'" Kaydedilenler ekranını açmadı');
    const satirA=p.getByRole('button',{name:new RegExp(d.a)}).first(),satirB=p.getByRole('button',{name:new RegExp(d.b)}).first();
    ok(await gorunur(satirA,3000)&&await gorunur(satirB,3000),et+': ön koşul: iki kayıt satırı görünmüyor');
    ok((await yerlesince(()=>satirA.innerText(),3000)).includes(d.degisti),et+': değişen ürün satırında "'+d.degisti+'" etiketi yok');
    ok(!(await satirB.innerText()).includes(d.degisti),et+': değişmeyen ürün satırında "'+d.degisti+'" etiketi var');
    // Değişen ürünü aç: mevcut kart görünür
    await satirA.click();
    await p.getByRole('button',{name:d.ac,exact:true}).click();
    ok(await gorunur(p.getByText(d.eski,{exact:true}),8000),et+': ürün açılınca "'+d.eski+'" kartı görünmüyor');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
    await p.close();
    // Açıldıktan sonra sayılmaz: tek ürün değişmişti, kart kaybolur (veri hâlâ değişik)
    ({p,errs}=await ac2(ctx,B+'ocr.html',true));
    await kartYok(p,d,1,et+' (açıldıktan sonra)',ok);
    await p.close();
  }finally{await ctx.close()}
}

// Değişiklik yok ve kayıt yok: kart yok (kontrol: kayıt varken, veri aynıyken)
async function degismeyen(br,B,opt,ok,dil){
  const d=DIL[dil],et='değişmeyen '+dil;
  const ctx=await br.newContext({...opt,locale:d.locale});
  try{
    {const {p}=await ac2(ctx,B+'ocr.html',true);await kartYok(p,d,1,et+' (kayıt yok, veri değişik)',ok);await p.close()}
    await kaydet(ctx,B,d,d.a,d.ma);
    {const {p,errs}=await ac2(ctx,B+'ocr.html',false);await kartYok(p,d,1,et+' (kayıt var, veri aynı)',ok);
     ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));await p.close()}
    // Ürün değişirse kart gelir: kontrol, olumsuz denetimlerin boşa geçmediğini gösterir
    {const {p}=await ac2(ctx,B+'ocr.html',true);
     ok(await gorunur(p.getByText(d.kart(1),{exact:true}),8000),et+': kontrol: veri değişince kart çıkmadı');await p.close()}
  }finally{await ctx.close()}
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  for(const dil of ['tr','en'])isler.push(degisen(br,B,opt,ok,dil),degismeyen(br,B,opt,ok,dil));
  await Promise.all(isler.map(s=>s.catch(e=>ok(false,'bölüm çöktü: '+e.message.split('\n')[0]))));
};
