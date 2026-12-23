// Karıştırma kartı, ürün türü yalnız adda (U-11-asit): barkodla bulunan ürünün adı ve aynı metinle kayıtlı ürünün adı analizde kullanılır.
// Kabul testi (test/kabul/ev_karisim_asit.js) taranan metin ile kayıtlı adı sınar; burada barkod yolu ve kaydın yeniden taranması var.
const {watch}=require('./ortak.js');
const METIN='Su, noniyonik yüzey aktif madde, sitrik asit, parfüm.';
module.exports=async({br,B,opt,ok})=>{
  const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=[];watch(p,errs);
  const kart=()=>p.evaluate(()=>/Kaydettiğiniz Ürünlerle Karıştırmayın/i.test(document.getElementById('sonuc').textContent));
  const kayit=(L)=>p.evaluate(L=>localStorage.setItem('kayitli',JSON.stringify(L.map(([name,text],i)=>({id:'a'+i,t:i+1,u:i+1,mode:'tem',name:name,note:'',text:text,oz:{u:0,d:1,top:[]}})))),L);
  const ac=async()=>{await p.goto(B+'ocr.html');await p.click('[data-tur="tem"]');await p.waitForFunction(()=>typeof TIDX!=='undefined'&&TIDX&&typeof KIDX!=='undefined'&&KIDX)};
  // Sonuç çizilince döner: kutudaki metin istenen metin ve paylaş çubuğu ekranda
  const barkod=async(ad,metin)=>{await p.evaluate(([ad,m])=>{document.getElementById('sonuc').textContent='';barkodGoster('8690504012344',{kaynak:'off',db:'products',tur:'tem',ad:ad,marka:'',metin:{tr:m},t:null})},[ad,metin]);await p.waitForFunction(()=>document.querySelector('#sonuc .resbar'))};
  const yeniden=async m=>{await p.evaluate(m=>{document.getElementById('sonuc').textContent='';document.getElementById('metin').value=m;run()},m);await p.waitForFunction(()=>document.querySelector('#sonuc .resbar'))};
  await p.goto(B+'ocr.html');await p.waitForSelector('#metin',{state:'attached'});
  await kayit([['Beyaz A',"Su, sodyum hipoklorit (%5'ten az), sabun."]]);await ac();
  await barkod('Marka Kireç Çözücü',METIN);
  ok(await kart(),'barkod: adı kireç çözücü olan ürün, kart çıkmadı');
  await yeniden(METIN+' Gliserin.');
  ok(!await kart(),'barkod: metin değişti, ad artık bu metnin değil; kart çıkmamalı');
  await barkod('Marka Bulaşık Deterjanı',METIN);
  ok(!await kart(),'barkod: adı deterjan olan ürün, kart çıkmamalı');
  await kayit([['Beyaz A',"Su, sodyum hipoklorit (%5'ten az), sabun."],['Kireç Çözücü',METIN]]);await ac();
  await yeniden(METIN);
  ok(await kart(),'kayıtlı "Kireç Çözücü" yeniden taranınca kart çıkmadı');
  ok(!errs.length,'sayfa hatası: '+errs.join(' | '));
  await ctx.close();
};
