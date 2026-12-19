// Kabul testi: kaydedilen temizlik ürünleriyle karıştırma uyarısı (sınayan ajan, kod görülmeden).
// Kaydedilmiş bir temizlik ürünü ile taranan temizlik ürünü tehlikeli gaz çıkaran sınıflardaysa (klor+asit: klor gazı,
// klor+amonyak: zehirli gaz) sonuçta "Kaydettiğiniz Ürünlerle Karıştırmayın" kartı: satır
// "{ad}: bu üründe {bu}, onda {o}. Karışırsa {gaz} açığa çıkabilir." ve "Kaynak: Sağlık Bakanlığı, Sağlıklı Temizlik Rehberi".
// Sıra iki yönde. Kart yok: aynı sınıf, tehlikesiz karışım (amonyak+asit), kaydedilmemiş ürün, aynı ürünün kendisi açılınca.
// Her durum kendi bağlamında (cihaz deposu); her taramada sayfa yeniden açılır. Bölüm içi "kontrol" taramaları kartın o bağlamda
// çalıştığını gösterir (olumsuz sonuçlar boşa geçmesin). Büyük/küçük harf ve boşluk normalleştirilerek karşılaştırılır.
// EN'de ürün metinleri İngilizce yazılır (INCI adları; EN arayüzde Türkçe metin sınanmadı): doğrulanmadı.
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const DIL={
  tr:{locale:'tr-TR',loc:'tr',tem:'Temizlik',ph:/Okunan metin burada görünür/,metinBaslik:'Okunan Metin',paylas:/Sonucu görsel olarak paylaş/,
    kaydet:'Bu ürünü kaydet',ad:'Ürün adı',kaydetOk:'Kaydet',profil:'Profilim',kayitlar:'Kaydedilen Ürünlerim',ac:'Sonucu aç',
    baslik:'Kaydettiğiniz Ürünlerle Karıştırmayın',kaynak:'Kaynak: Sağlık Bakanlığı, Sağlıklı Temizlik Rehberi',
    sinif:{klor:'klorlu ağartıcı',asit:'asit',amonyak:'amonyak'},gaz:{klor:'klor gazı',zehir:'zehirli gaz'},
    satir:(ad,bu,o,g)=>ad+': bu üründe '+bu+', onda '+o+'. Karışırsa '+g+' açığa çıkabilir.',
    metin:{klor:"Su, sodyum hipoklorit (%5'ten az), sodyum hidroksit.",klor2:'Su, sodyum hipoklorit, sabun.',
      asit:'Su, hidroklorik asit (%5-15), noniyonik yüzey aktif maddeler (%5\'ten az).',amonyak:'Su, amonyak, parfüm.'}},
  en:{locale:'en-US',loc:'en',tem:'Cleaning',ph:/text that was read appears here/i,metinBaslik:'Text Read',paylas:/Share the result as an image/,
    kaydet:'Save this product',ad:'Product name',kaydetOk:'Save',profil:'My Profile',kayitlar:'My Saved Products',ac:'Open result',
    baslik:"Don't Mix With Your Saved Products",kaynak:'Source: Turkish Ministry of Health, Healthy Cleaning Guide',
    sinif:{klor:'chlorine bleach',asit:'acid',amonyak:'ammonia'},gaz:{klor:'chlorine gas',zehir:'toxic gas'},
    satir:(ad,bu,o,g)=>ad+': this product has '+bu+', that one has '+o+'. Mixed, they can release '+g+'.',
    metin:{klor:'Ingredients: water, sodium hypochlorite, sodium hydroxide.',klor2:'Ingredients: water, sodium hypochlorite, soap.',
      asit:'Ingredients: water, hydrochloric acid (5-15%), non-ionic surfactants (<5%).',amonyak:'Ingredients: water, ammonia, perfume.'}},
};
const norm=(s,d)=>s.replace(/[’‘]/g,"'").replace(/\s+/g,' ').toLocaleLowerCase(d.loc);
const govde=p=>p.locator('body').innerText();
const ADLAR={klor:'Klor A',asit:'Asit A',amonyak:'Amonyak A'};

async function yeni(br,opt,d){return br.newContext({...opt,locale:d.locale})}
async function tara(ctx,B,d,metin){
  const {p,errs}=await ac(ctx,B+'ocr.html');
  await p.getByRole('radio',{name:d.tem}).click();
  const kutu=p.getByPlaceholder(d.ph);
  if(!await gorunur(kutu,500))await p.getByText(d.metinBaslik,{exact:true}).first().click();
  await kutu.first().fill(metin);
  await gorunur(p.getByRole('button',{name:d.paylas}),10000);
  return {p,errs};
}
async function kaydet(ctx,B,d,tur){
  const {p}=await tara(ctx,B,d,d.metin[tur]);
  await p.getByRole('button',{name:d.kaydet}).click();
  await p.getByLabel(d.ad).first().fill(ADLAR[tur]);
  await p.getByRole('button',{name:d.kaydetOk,exact:true}).click();
  await gorunur(p.getByText(ADLAR[tur]).first(),4000);
  await p.close();
}
// Sonuç metni yerleşene dek; beklenen varsa o gerçekleşene dek yoklanır (en çok 8 sn)
async function metin(p,beklenen){
  const son=Date.now()+8000;let t;
  for(;;){t=await yerlesince(()=>govde(p),3000);if(!beklenen||beklenen(t)||Date.now()>son)return t}
}
const blok=(t,d)=>{const n=norm(t,d),i=n.indexOf(norm(d.baslik,d));return i<0?'':n.slice(i,i+900)};

// Kart var: kayıtlı ürün + taranan ürün sınıfları; gaz anahtarı
async function varDene(br,B,opt,ok,dil,kayitli,taranan,gaz){
  const d=DIL[dil],et=dil+' kayıtlı '+kayitli+' → taranan '+taranan;
  const ctx=await yeni(br,opt,d);
  try{
    await kaydet(ctx,B,d,kayitli);
    const {p,errs}=await tara(ctx,B,d,d.metin[taranan]);
    const t=await metin(p,t=>norm(t,d).includes(norm(d.baslik,d)));
    ok(norm(t,d).includes(norm(d.baslik,d)),et+': "'+d.baslik+'" kartı çıkmadı');
    const b=blok(t,d);
    const beklenen=d.satir(ADLAR[kayitli],d.sinif[taranan],d.sinif[kayitli],d.gaz[gaz]);
    ok(b.includes(norm(beklenen,d)),et+': satır yok: "'+beklenen+'"; kart: '+b.slice(0,300));
    ok(b.includes(norm(d.kaynak,d)),et+': "'+d.kaynak+'" satırı kartta yok');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

// Kart yok durumları, sonda bir kontrol (kart gerçekten çalışıyor)
async function yokDene(br,B,opt,ok,dil,ad){
  const d=DIL[dil],et=dil+' '+ad;
  const ctx=await yeni(br,opt,d);
  const kartYok=async(p,neden)=>{
    const t=await metin(p);
    ok(!norm(t,d).includes(norm(d.baslik,d)),et+': kart çıkmamalıydı ('+neden+')');
  };
  try{
    if(ad==='aynı sınıf'){
      await kaydet(ctx,B,d,'klor');
      const {p}=await tara(ctx,B,d,d.metin.klor2);await kartYok(p,'iki klorlu');await p.close();
    }else if(ad==='tehlikesiz'){
      await kaydet(ctx,B,d,'amonyak');
      const {p}=await tara(ctx,B,d,d.metin.asit);await kartYok(p,'amonyak + asit');await p.close();
    }else if(ad==='kaydedilmemiş'){
      {const {p}=await tara(ctx,B,d,d.metin.klor);await p.close()}   // yalnızca tarandı
      const {p}=await tara(ctx,B,d,d.metin.asit);await kartYok(p,'klorlu yalnızca tarandı, kaydedilmedi');await p.close();
    }else if(ad==='kendisi'){
      await kaydet(ctx,B,d,'klor');
      const {p}=await ac(ctx,B+'ocr.html#profil');
      await p.getByText(d.kayitlar,{exact:true}).first().click();
      await p.getByRole('button',{name:new RegExp(ADLAR.klor)}).first().click();
      await p.getByRole('button',{name:d.ac,exact:true}).click();
      await gorunur(p.getByRole('button',{name:d.paylas}),10000);
      await kartYok(p,'kayıtlı ürünün kendisi açıldı');await p.close();
    }
    // Kontrol: aynı bağlamda gerçekten tehlikeli bir karışım kartı çıkıyor (ör. klor kayıtlı değilse amonyak kaydedilip klor taranır)
    if(ad!=='tehlikesiz')await kaydet(ctx,B,d,'amonyak');   // "tehlikesiz"de amonyaklı zaten kayıtlı (düğmesi "Kaydedildi" olur)
    const {p}=await tara(ctx,B,d,d.metin.klor);
    const t=await metin(p,t=>norm(t,d).includes(norm(d.baslik,d)));
    ok(norm(t,d).includes(norm(d.baslik,d)),et+': kontrol: kayıtlı amonyaklı + taranan klorlu için kart çıkmadı (olumsuz denetim boşa geçerdi)');
  }finally{await ctx.close()}
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  for(const dil of ['tr','en']){
    isler.push(varDene(br,B,opt,ok,dil,'klor','asit','klor'),varDene(br,B,opt,ok,dil,'asit','klor','klor'),
      varDene(br,B,opt,ok,dil,'klor','amonyak','zehir'),varDene(br,B,opt,ok,dil,'amonyak','klor','zehir'));
    for(const ad of ['aynı sınıf','tehlikesiz','kaydedilmemiş','kendisi'])isler.push(yokDene(br,B,opt,ok,dil,ad));
  }
  await Promise.all(isler.map(s=>s.catch(e=>ok(false,'bölüm çöktü: '+e.message.split('\n')[0]))));
};
