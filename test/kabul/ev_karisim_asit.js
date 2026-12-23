// Kabul testi: karıştırma uyarısında asit sınıfı, kireç çözücü asitleri (sınayan ajan, kod görülmeden).
// Sitrik, sülfamik, fosforik, formik, laktik asit; "Kaydettiğiniz Ürünlerle Karıştırmayın" kartı klor gazıyla çıkar, eğer
// (a) ürün türü asitli temizleyici (metinde ya da kayıtlı adda) ya da (b) asit su'dan sonra ilk sırada ya da (c) yanında en az %5.
// Kart yok: yalnız pH ayarlayıcı / sonda geçen asit, %5'ten az, uyarıda anılan asit ya da ürün türü, "içermez".
// Her durum kendi bağlamında. Olumsuz her bağlamın sonunda tuz ruhuyla kontrol: kart orada çalışıyor (olumsuz sonuç boşa geçmesin).
// EN'de ürün metinleri İngilizce yazılır (INCI adları; EN arayüzde Türkçe metin sınanmadı): doğrulanmadı.
const {ac,gorunur,yerlesince,bolumAc}=require('./_ortak.js');

const DIL={
  tr:{locale:'tr-TR',loc:'tr',tem:'Temizlik',ph:/Okunan metin burada görünür/,metinBaslik:'Okunan Metin',paylas:/Sonucu görsel olarak paylaş/,
    kaydet:'Bu ürünü kaydet',ad:'Ürün adı',kaydetOk:'Kaydet',
    baslik:'Kaydettiğiniz Ürünlerle Karıştırmayın',kaynak:'Kaynak: Sağlık Bakanlığı, Sağlıklı Temizlik Rehberi',
    klorS:'klorlu ağartıcı',asitS:'asit',gaz:'klor gazı',
    satir:(ad,bu,o,g)=>ad+': bu üründe '+bu+', onda '+o+'. Karışırsa '+g+' açığa çıkabilir.',
    camasir:"ÇAMAŞIR SUYU\nİçindekiler: Su, sodyum hipoklorit (%5'ten az), sodyum hidroksit.",camasirAd:'Beyaz A',
    tuzruhu:"İçindekiler: Su, hidroklorik asit (%5-15), noniyonik yüzey aktif maddeler (%5'ten az).",tuzruhuAd:'Tuz Ruhu A',
    // [kayıtlı ad, metin]: ürün türü yazıyor, asit ne ilk sırada ne oranlı
    turlu:{
      sitrik:['Banyo A','KİREÇ ÇÖZÜCÜ\nİçindekiler: Su, noniyonik yüzey aktif madde, sitrik asit, parfüm.'],
      'sülfamik':['Banyo B','KİREÇ SÖKÜCÜ\nİçindekiler: Su, noniyonik yüzey aktif madde, parfüm, sülfamik asit.'],
      fosforik:['Banyo C','TUVALET TEMİZLEYİCİ\nİçindekiler: Su, katyonik yüzey aktif madde, fosforik asit, boyar madde.'],
      formik:['Banyo D','WC TEMİZLEYİCİ\nİçindekiler: Su, noniyonik yüzey aktif madde, kıvam arttırıcı, formik asit.'],
      laktik:['Banyo E','KLOZET TEMİZLEYİCİ\nİçindekiler: Su, noniyonik yüzey aktif madde, laktik asit, parfüm.'],
    },
    ters:'KİREÇ ÇÖZÜCÜ\nİçindekiler: Su, noniyonik yüzey aktif madde, sülfamik asit, parfüm.',
    ilk:'BANYO BAKIM SIVISI\nİçindekiler: Su, sitrik asit, noniyonik yüzey aktif madde, parfüm.',
    oranli:'BANYO BAKIM SIVISI\nİçindekiler: Su, noniyonik yüzey aktif madde, sitrik asit (%5-15), parfüm.',
    adli:'İçindekiler: Su, noniyonik yüzey aktif madde, parfüm, sitrik asit.',adliAd:'Kireç Çözücü',
    yok:{
      'deterjan ve şampuan':[
        ['Deterjan A',"SIVI ÇAMAŞIR DETERJANI\nİçindekiler: Su, anyonik yüzey aktif madde (%5-15), noniyonik yüzey aktif madde (%5'ten az), sabun, parfüm, sitrik asit."],
        ['Şampuan A','ŞAMPUAN\nİçindekiler: Su, sodyum lauret sülfat, kokamidopropil betain, sodyum klorür, parfüm, sitrik asit.']],
      'pH ayarlayıcı':[['Bulaşık A','BULAŞIK DETERJANI\nİçindekiler: Su, anyonik yüzey aktif madde, amfoterik yüzey aktif madde, sodyum klorür, sitrik asit (pH ayarlayıcı), parfüm.']],
      'uyarıda asit':[['Beyaz B',"ÇAMAŞIR SUYU\nİçindekiler: Su, sodyum hipoklorit (%5'ten az), sodyum hidroksit.\nUyarı: Sitrik asit gibi asitlerle karıştırmayınız."]],
      'uyarıda ürün türü':[['Deterjan B','SIVI DETERJAN\nİçindekiler: Su, anyonik yüzey aktif madde, noniyonik yüzey aktif madde, parfüm, sitrik asit.\nUyarı: Kireç çözücülerle karıştırmayınız.']],
      'içermez':[['Banyo F','KİREÇ ÇÖZÜCÜ\nİçindekiler: Su, noniyonik yüzey aktif madde, parfüm.\nSitrik asit içermez.']],
      "%5'ten az":[['Yüzey A',"YÜZEY TEMİZLEYİCİ\nİçindekiler: Su, noniyonik yüzey aktif madde (%5'ten az), parfüm, sitrik asit (%5'ten az)."]],
    }},
  en:{locale:'en-US',loc:'en',tem:'Cleaning',ph:/text that was read appears here/i,metinBaslik:'Text Read',paylas:/Share the result as an image/,
    kaydet:'Save this product',ad:'Product name',kaydetOk:'Save',
    baslik:"Don't Mix With Your Saved Products",kaynak:'Source: Turkish Ministry of Health, Healthy Cleaning Guide',
    klorS:'chlorine bleach',asitS:'acid',gaz:'chlorine gas',
    satir:(ad,bu,o,g)=>ad+': this product has '+bu+', that one has '+o+'. Mixed, they can release '+g+'.',
    camasir:'BLEACH\nIngredients: water, sodium hypochlorite (<5%), sodium hydroxide.',camasirAd:'White A',
    tuzruhu:'Ingredients: water, hydrochloric acid (5-15%), non-ionic surfactants (<5%).',tuzruhuAd:'Spirit of Salt A',
    turlu:{
      sitrik:['Bath A','DESCALER\nIngredients: water, non-ionic surfactant, citric acid, perfume.'],
      'sülfamik':['Bath B','LIMESCALE REMOVER\nIngredients: water, non-ionic surfactant, perfume, sulfamic acid.'],
      fosforik:['Bath C','TOILET CLEANER\nIngredients: water, cationic surfactant, phosphoric acid, colourant.'],
      formik:['Bath D','TOILET BOWL CLEANER\nIngredients: water, non-ionic surfactant, thickener, formic acid.'],
      laktik:['Bath E','RUST REMOVER\nIngredients: water, non-ionic surfactant, lactic acid, perfume.'],
    },
    ters:'DESCALER\nIngredients: water, non-ionic surfactant, sulfamic acid, perfume.',
    ilk:'BATHROOM CARE LIQUID\nIngredients: water, citric acid, non-ionic surfactant, perfume.',
    oranli:'BATHROOM CARE LIQUID\nIngredients: water, non-ionic surfactant, citric acid 10%, perfume.',
    adli:'Ingredients: water, non-ionic surfactant, perfume, citric acid.',adliAd:'Descaler',
    yok:{
      'deterjan ve şampuan':[
        ['Detergent A','LIQUID LAUNDRY DETERGENT\nIngredients: water, anionic surfactant (5-15%), non-ionic surfactant (<5%), soap, perfume, citric acid.'],
        ['Shampoo A','SHAMPOO\nIngredients: water, sodium laureth sulfate, cocamidopropyl betaine, sodium chloride, parfum, citric acid.']],
      'pH ayarlayıcı':[['Dish A','DISHWASHING LIQUID\nIngredients: water, anionic surfactant, amphoteric surfactant, sodium chloride, citric acid (pH adjuster), perfume.']],
      'uyarıda asit':[['White B','BLEACH\nIngredients: water, sodium hypochlorite (<5%), sodium hydroxide.\nWarning: Do not mix with acids such as citric acid.']],
      'uyarıda ürün türü':[['Detergent B','LIQUID DETERGENT\nIngredients: water, anionic surfactant, non-ionic surfactant, perfume, citric acid.\nWarning: Do not mix with descalers.']],
      'içermez':[['Bath F','DESCALER\nIngredients: water, non-ionic surfactant, perfume.\nFree from citric acid.']],
      "%5'ten az":[['Surface A','SURFACE CLEANER\nIngredients: water, non-ionic surfactant (<5%), perfume, citric acid (<5%).']],
    }},
};
const norm=(s,d)=>s.replace(/[’‘]/g,"'").replace(/\s+/g,' ').toLocaleLowerCase(d.loc);

async function tara(ctx,B,d,metin){
  const {p,errs}=await ac(ctx,B+'ocr.html');
  await p.getByRole('radio',{name:d.tem}).click();
  const kutu=p.getByPlaceholder(d.ph);
  await bolumAc(p.getByText(d.metinBaslik,{exact:true}),kutu,500);
  await kutu.first().fill(metin);
  await gorunur(p.getByRole('button',{name:d.paylas}),10000);
  return {p,errs};
}
async function kaydet(ctx,B,d,ad,metin){
  const {p}=await tara(ctx,B,d,metin);
  await p.getByRole('button',{name:d.kaydet}).click();
  await p.getByLabel(d.ad).first().fill(ad);
  await p.getByRole('button',{name:d.kaydetOk,exact:true}).click();
  await gorunur(p.getByText(ad).first(),4000);
  await p.close();
}
// Taranır; sonuç metni yerleşene dek okunur (kart bekleniyorsa çıkana dek, en çok 8 sn)
async function sonuc(ctx,B,d,metin,kartBekle){
  const {p,errs}=await tara(ctx,B,d,metin);
  const son=Date.now()+8000;let t;
  for(;;){t=norm(await yerlesince(()=>p.locator('body').innerText(),3000),d);if(!kartBekle||t.includes(norm(d.baslik,d))||Date.now()>son)break}
  await p.close();
  const i=t.indexOf(norm(d.baslik,d));
  return {var:i>=0,kart:i<0?'':t.slice(i,i+900),errs};
}
function kartDenetle(ok,et,d,r,satir){
  ok(r.var,et+': "'+d.baslik+'" kartı çıkmadı');
  if(!r.var)return;   // kart yoksa tek hata yeter
  ok(r.kart.includes(norm(satir,d)),et+': satır yok: "'+satir+'"; kart: '+r.kart.slice(0,300));
  ok(r.kart.includes(norm(d.gaz,d)),et+': kartta "'+d.gaz+'" yok');
  ok(r.kart.includes(norm(d.kaynak,d)),et+': kartta "'+d.kaynak+'" yok');
  ok(r.errs.length===0,et+': sayfa hatası: '+r.errs.join(' | '));
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  const is=(et,dil,f)=>isler.push(async()=>{
    const d=DIL[dil],ctx=await br.newContext({...opt,locale:d.locale});
    try{await f(ctx,d,dil+' '+et)}catch(e){ok(false,dil+' '+et+': akış çöktü: '+e.message.split('\n')[0])}finally{await ctx.close()}
  });
  for(const dil of ['tr','en']){
    const D=DIL[dil];
    // KART VAR. kayıtlı asitli ürün → taranan çamaşır suyu
    const asitKayitli=(et,ad,metin)=>is(et,dil,async(ctx,d,e)=>{
      await kaydet(ctx,B,d,ad,metin);
      kartDenetle(ok,e,d,await sonuc(ctx,B,d,d.camasir,true),d.satir(ad,d.klorS,d.asitS,d.gaz));
    });
    for(const [asit,[ad,metin]] of Object.entries(D.turlu))asitKayitli('1 türlü '+asit,ad,metin);                 // 1
    is('2 ters yön',dil,async(ctx,d,e)=>{                                                                          // 2
      await kaydet(ctx,B,d,d.camasirAd,d.camasir);
      kartDenetle(ok,e,d,await sonuc(ctx,B,d,d.ters,true),d.satir(d.camasirAd,d.asitS,d.klorS,d.gaz));
    });
    asitKayitli('3 asit ilk sırada','Banyo G',D.ilk);                                                              // 3
    asitKayitli('4 asit oranlı','Banyo H',D.oranli);                                                               // 4
    asitKayitli('5 tür kayıtlı adda',D.adliAd,D.adli);                                                             // 5

    // KART YOK (6-9 istekte; "içermez" ve "%5'ten az" ek). İki yön, her birinin sonunda tuz ruhu kontrolü
    for(const [neden,urunler] of Object.entries(D.yok)){
      is('yok, taranan: '+neden,dil,async(ctx,d,e)=>{
        await kaydet(ctx,B,d,d.camasirAd,d.camasir);
        for(const [ad,metin] of urunler){
          const r=await sonuc(ctx,B,d,metin,false);
          ok(!r.var,e+' ('+ad+'): kart çıkmamalıydı; kart: '+r.kart.slice(0,200));
        }
        kartDenetle(ok,e+' kontrol',d,await sonuc(ctx,B,d,d.tuzruhu,true),d.satir(d.camasirAd,d.asitS,d.klorS,d.gaz));
      });
      is('yok, kayıtlı: '+neden,dil,async(ctx,d,e)=>{
        for(const [ad,metin] of urunler)await kaydet(ctx,B,d,ad,metin);
        const r=await sonuc(ctx,B,d,d.camasir,false);
        ok(!r.var,e+': kart çıkmamalıydı; kart: '+r.kart.slice(0,200));
        await kaydet(ctx,B,d,d.tuzruhuAd,d.tuzruhu);
        const k=await sonuc(ctx,B,d,d.camasir,true);
        kartDenetle(ok,e+' kontrol',d,k,d.satir(d.tuzruhuAd,d.klorS,d.asitS,d.gaz));
        for(const [ad] of urunler)ok(!k.kart.includes(norm(ad+':',d)),e+': kartta "'+ad+'" için de satır var');
      });
    }
  }
  for(let i=0;i<isler.length;i+=7)await Promise.all(isler.slice(i,i+7).map(f=>f()));
};
