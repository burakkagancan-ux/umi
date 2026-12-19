// Kabul testi: "Metin yapıştır" girişi (sınayan ajan, kod görülmeden).
// İstenen: sonuç yokken Karşılaştır'ın yanında "Metin yapıştır" (EN "Paste text") düğmesi. Basınca "Okunan Metin" bölümü açılır,
// odak metin kutusuna geçer, durum satırında "İnternetten alıyorsanız içindekiler listesini kopyalayıp yapıştırın. Ekran
// görüntüsünü Galeriden yükleyebilirsiniz." yazar. Kutuya liste yapıştırılınca sonuç kendiliğinden gelir. Sonuç varken düğme yok.
// Odak denetimi: kullanıcı gibi, klavyeyle yapıştırma (insertText) odaktaki öğeye gider; metin kutusunda görünüyorsa odak orada.
// Varsayım (doğrulanmadı): "yanında" = Karşılaştır ile dikey merkezleri 24 px içinde.
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const DIL={
  tr:{locale:'tr-TR',dugme:'Metin yapıştır',kars:'Karşılaştır',baslik:'Okunan Metin',ph:/Okunan metin burada görünür/,
    durum:'İnternetten alıyorsanız içindekiler listesini kopyalayıp yapıştırın. Ekran görüntüsünü Galeriden yükleyebilirsiniz.',
    metin:'İçindekiler: şeker, E102, su.',sonuc:/Tartrazin/},
  en:{locale:'en-US',dugme:'Paste text',kars:'Compare',baslik:'Text Read',ph:/text that was read appears here/i,
    durum:'Shopping online? Copy the ingredient list and paste it here. You can upload a screenshot from Gallery.',
    metin:'Ingredients: sugar, E102, water.',sonuc:/Tartrazine|E102/},
};

async function dene(br,B,opt,ok,dil){
  const d=DIL[dil],et=dil;
  const ctx=await br.newContext({...opt,locale:d.locale});
  try{
    const {p,errs}=await ac(ctx,B+'ocr.html');
    const dugme=p.getByRole('button',{name:d.dugme,exact:true});
    if(!await gorunur(dugme,5000)){ok(false,et+': sonuç yokken "'+d.dugme+'" düğmesi görünmüyor');return}
    const kutu=p.getByPlaceholder(d.ph);
    ok(!await gorunur(kutu,500),et+': ön koşul: düğmeye basmadan metin kutusu zaten açık');
    const a=await dugme.boundingBox(),b=await p.getByRole('button',{name:d.kars,exact:true}).first().boundingBox();
    ok(!!a&&!!b&&Math.abs((a.y+a.height/2)-(b.y+b.height/2))<=24,et+': "'+d.dugme+'" "'+d.kars+'" ile aynı satırda değil ('+JSON.stringify(a)+' / '+JSON.stringify(b)+')');
    await dugme.click();
    ok(await gorunur(kutu,3000),et+': basınca "'+d.baslik+'" bölümü/metin kutusu açılmadı');
    ok(await gorunur(p.getByText(d.durum,{exact:true}),3000),et+': durum satırında yönlendirme metni yok');
    // Odak metin kutusunda mı: yapıştırma odaktaki öğeye gider
    await p.keyboard.insertText(d.metin);
    ok(await yerlesince(()=>kutu.first().inputValue(),3000)===d.metin,et+': yapıştırılan metin metin kutusuna girmedi (odak kutuda değil)');
    ok(await gorunur(p.getByText(d.sonuc),8000),et+': yapıştırınca sonuç kendiliğinden gelmedi');
    ok(!await gorunur(dugme,1200),et+': sonuç varken "'+d.dugme+'" düğmesi hâlâ görünüyor');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

module.exports=async({br,B,opt,ok})=>{
  await Promise.all(['tr','en'].map(l=>dene(br,B,opt,ok,l).catch(e=>ok(false,l+': bölüm çöktü: '+e.message.split('\n')[0]))));
};
