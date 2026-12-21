// Kabul testi: gıda Özet tablosunda "Başka ülkede yasak" satırı (kullanıcı isteği; ölçütler U1-U3). Kod görülmeden, yalnız
// istenen davranıştan yazıldı. Her denetim mesajı ölçüt kimliğiyle başlar. Her metin temiz depoyla, ayrı sayfada analiz edilir.
//  U1: AB'de yasak/geri çekilmiş (data/e_kodlari.json banned_eu: E171) ya da ABD'de yasak (fda_banned: E123) katkı içeren metinde
//      Özet'te "Başka ülkede yasak" (i18n koz.ozet.baska_ulke) satırı görünür ve katkının kodunu ya da adını içerir.
//  U2: böyle katkı yoksa satır görünmez (kırmızı olup yasak listesinde olmayan E102, E250 dahil).
//  U3: katkı olumsuz bağlamda ("içermez" / "free from") ise satır görünmez.
// "Satır": Özet ile Besin Değerleri başlıkları arasında, etiketin ayrı bir görünen satırı; değeri etiketin ardından gelen,
// bir sonraki satır etiketine kadarki görünen satırlardır (kozmetik özetindeki satırın görünen biçimiyle aynı).
const {ac,gorunur,yerlesince,bolumAc}=require('./_ortak.js');

const D={
  tr:{loc:'tr-TR',satir:'Başka ülkede yasak',ozet:'Özet',son:/^Besin Değerleri$/,okunan:'Okunan Metin',ph:/Okunan metin burada görünür/,
    dur:/^(Katkı maddesi|Şeker|Palm yağı|Ultra işlenmiş gıda|Alerjenler|Üretim yolu|Etiket beyanı|Kanserojen olabilir|Uyarı:|Dikkat:|Ultra işlenmiş gıda işaretleri.*)$/},
  en:{loc:'en-US',satir:'Banned in another country',ozet:'Summary',son:/^Nutrition$/,okunan:'Text Read',ph:/appears here/,
    dur:/^(Additive|Sugar|Palm oil|Ultra-processed food|Allergens|Production method|Label claim|May be carcinogenic|Warning:|Caution:|Ultra-processed food markers.*)$/},
};
const E171=/E\s?-?171(?!\d)|titanyum dioksit|titanium dioxide/i, E123=/E\s?-?123(?!\d)|amarant/i;

// Görünen metinden Özet bölümünü ve aranan satırın değerini çıkarır
function ozet(metin,d){
  const L=metin.split(/\n|\t/).map(s=>s.trim()).filter(Boolean);
  const bas=L.findIndex(s=>s===d.ozet);if(bas<0)return {var_:false,adet:0,deger:'',bolum:''};
  let son=L.findIndex((s,i)=>i>bas&&d.son.test(s));if(son<0)son=L.length;
  const B=L.slice(bas+1,son);
  const yer=B.map((s,i)=>s===d.satir||s.startsWith(d.satir+':')||s.startsWith(d.satir+' ')?i:-1).filter(i=>i>=0);
  if(!yer.length)return {var_:false,adet:0,deger:'',bolum:B.join(' | ')};
  const deger=[B[yer[0]].slice(d.satir.length)];
  for(let i=yer[0]+1;i<B.length&&i<yer[0]+6&&!d.dur.test(B[i]);i++)deger.push(B[i]);
  return {var_:true,adet:yer.length,deger:deger.join(' | '),bolum:B.join(' | ')};
}

module.exports=async({br,B,opt,ok})=>{
  async function analiz(dil,metin,beklenen){
    const d=D[dil],ctx=await br.newContext({...opt,locale:d.loc});
    try{
      const {p,errs}=await ac(ctx,B+'ocr.html');
      const k=p.getByPlaceholder(d.ph);
      await bolumAc(p.getByText(d.okunan,{exact:true}),k,500);
      await k.first().fill(metin);
      const geldi=await gorunur(p.getByText(d.ozet,{exact:true}),20000);
      const oku=async()=>p.locator('body').innerText();
      let t=await yerlesince(oku,10000,400);
      // Satır beklenen durumda geç çizilirse bir süre daha yoklanır (yük altında)
      if(beklenen&&!ozet(t,d).var_){await gorunur(p.getByText(d.satir),4000);t=await yerlesince(oku,6000,400)}
      return {geldi,o:ozet(t,d),errs};
    }finally{await ctx.close()}
  }
  async function varOlmali(id,dil,metin,icerir,icermez){
    const r=await analiz(dil,metin,true),m=id+' ['+dil+'] "'+metin+'": ';
    ok(r.geldi,m+'Özet tablosu çizilmedi');
    ok(r.o.var_,m+'Özet\'te "'+D[dil].satir+'" satırı yok. Özet: '+r.o.bolum);
    ok(r.o.adet===1,m+'satır tam bir kez görünmeli, görünen: '+r.o.adet);
    for(const re of icerir)ok(r.o.var_&&re.test(r.o.deger),m+'satır katkının kodunu/adını ('+re.source+') içermiyor. Değer: '+r.o.deger);
    if(icermez)ok(r.o.var_&&!icermez.test(r.o.deger),m+'satırda olumsuz bağlamdaki/yasak olmayan katkı ('+icermez.source+') var. Değer: '+r.o.deger);
    ok(!r.errs.length,m+'sayfa hatası: '+r.errs.join(' ; '));
  }
  async function yokOlmali(id,dil,metin){
    const r=await analiz(dil,metin,false),m=id+' ['+dil+'] "'+metin+'": ';
    ok(r.geldi,m+'Özet tablosu çizilmedi (yokluk denetimi anlamsız kalır)');
    ok(r.geldi&&!r.o.var_,m+'"'+D[dil].satir+'" satırı görünmemeli. Değer: '+r.o.deger);
    ok(!r.errs.length,m+'sayfa hatası: '+r.errs.join(' ; '));
  }

  await varOlmali('U1','tr','İçindekiler: şeker, E171, su.',[E171]);
  await varOlmali('U1','tr','İçindekiler: şeker, renklendirici (titanyum dioksit), su.',[E171]);
  await varOlmali('U1','tr','İçindekiler: şeker, E123, su.',[E123]);
  await varOlmali('U1','tr','İçindekiler: şeker, E171, E123, E330, su.',[E171,E123],/E\s?330|sitrik/i);
  await varOlmali('U1','en','Ingredients: sugar, E171, water.',[E171]);
  await varOlmali('U1','en','Ingredients: sugar, E123, water.',[E123]);

  await yokOlmali('U2','tr','İçindekiler: şeker, E330, su.');
  await yokOlmali('U2','tr','İçindekiler: şeker, E102, E250, su.');
  await yokOlmali('U2','en','Ingredients: sugar, E102, E250, water.');

  await yokOlmali('U3','tr','İçindekiler: şeker, su. E171 içermez.');
  await yokOlmali('U3','tr','İçindekiler: şeker, su. Titanyum dioksit içermez.');
  await yokOlmali('U3','en','Ingredients: sugar, water. Free from E171.');
  await varOlmali('U3','tr','İçindekiler: şeker, E171, su. E123 içermez.',[E171],E123);
};
