// Karıştırma kartı, ürün türü yalnız adda (U-11-asit): barkodla bulunan ürünün adı ve aynı metinle kayıtlı ürünün adı analizde kullanılır.
// Kabul testi (test/kabul/ev_karisim_asit.js) taranan metin ile kayıtlı adı sınar; burada barkod yolu ve kaydın yeniden taranması var.
const {watch}=require('./ortak.js');
const METIN='Su, noniyonik yüzey aktif madde, sitrik asit, parfüm.';
module.exports=async({br,B,opt,ok})=>{
  const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=[];watch(p,errs);
  const kart=()=>p.evaluate(()=>/Kaydettiğiniz Ürünlerle Karıştırmayın/i.test(document.getElementById('sonuc').textContent));
  // Riskli maddeler üstte (UX-04): özet ile karıştırma kartı arasına başka kart girmez
  const altinda=()=>p.evaluate(()=>{const o=document.querySelector('#sonuc .ozet'),k=o&&o.nextElementSibling;return !!k&&/Kaydettiğiniz Ürünlerle Karıştırmayın/i.test(k.textContent)&&k.getBoundingClientRect().height>40});
  const kayit=(L)=>p.evaluate(L=>localStorage.setItem('kayitli',JSON.stringify(L.map(([name,text],i)=>({id:'a'+i,t:i+1,u:i+1,mode:'tem',name:name,note:'',text:text,oz:{u:0,d:1,top:[]}})))),L);
  const ac=async()=>{await p.goto(B+'ocr.html');await p.click('[data-tur="tem"]');await p.waitForFunction(()=>typeof TIDX!=='undefined'&&TIDX&&typeof KIDX!=='undefined'&&KIDX)};
  // Sonuç çizilince döner: kutudaki metin istenen metin ve paylaş çubuğu ekranda
  const barkod=async(ad,metin)=>{await p.evaluate(([ad,m])=>{document.getElementById('sonuc').textContent='';barkodGoster('8690504012344',{kaynak:'off',db:'products',tur:'tem',ad:ad,marka:'',metin:{tr:m},t:null})},[ad,metin]);await p.waitForFunction(()=>document.querySelector('#sonuc .resbar'))};
  const yeniden=async m=>{await p.evaluate(m=>{document.getElementById('sonuc').textContent='';document.getElementById('metin').value=m;run()},m);await p.waitForFunction(()=>document.querySelector('#sonuc .resbar'))};
  await p.goto(B+'ocr.html');await p.waitForSelector('#metin',{state:'attached'});
  await kayit([['Beyaz A',"Su, sodyum hipoklorit (%5'ten az), sabun."]]);await ac();
  await barkod('Marka Kireç Çözücü',METIN);
  ok(await kart(),'barkod: adı kireç çözücü olan ürün, kart çıkmadı');
  ok(await altinda(),'barkod: karıştırma kartı özetin hemen altında değil');
  await yeniden(METIN+' Gliserin.');
  ok(!await kart(),'barkod: metin değişti, ad artık bu metnin değil; kart çıkmamalı');
  await barkod('Marka Bulaşık Deterjanı',METIN);
  ok(!await kart(),'barkod: adı deterjan olan ürün, kart çıkmamalı');
  await kayit([['Beyaz A',"Su, sodyum hipoklorit (%5'ten az), sabun."],['Kireç Çözücü',METIN]]);await ac();
  await yeniden(METIN);
  ok(await kart(),'kayıtlı "Kireç Çözücü" yeniden taranınca kart çıkmadı');
  // Bozma turu B6: barkodla bulunan ürün Son Taramalar'dan açılınca ad kayıttan okunur, uyarı kaybolmaz
  await kayit([['Beyaz A',"Su, sodyum hipoklorit (%5'ten az), sabun."]]);await p.evaluate(()=>localStorage.removeItem('taramalar'));await ac();
  await barkod('Marka Kireç Çözücü',METIN);
  const gecmis=await p.evaluate(()=>histLoad().map(x=>[x.name,x.text]));
  ok(gecmis.length===1&&gecmis[0][0]==='Marka Kireç Çözücü'&&gecmis[0][1].trim()===METIN,'geçmiş kaydı ürün adıyla: '+JSON.stringify(gecmis));
  await p.evaluate(()=>{document.getElementById('sonuc').textContent='';sonAcHak(histLoad()[0])});await p.waitForFunction(()=>document.querySelector('#sonuc .resbar'));
  ok(await p.evaluate(()=>!BARKOD),'Son Taramalar: barkod bağı yok');
  ok(await kart(),'Son Taramalar\'dan açılan "Marka Kireç Çözücü": kart çıkmadı');
  // Barkoddan sonra fotoğrafı çekilen ürün: ad fotoğraftan okunan metin için de kullanılır
  await p.evaluate(()=>{localStorage.removeItem('taramalar');barkodUnut();HCUR=null;BARKOD={kod:'8690504012344',foto:true,ad:'Marka Kireç Çözücü',katki:true,cevap:'x'}});
  await yeniden(METIN);
  ok(await kart(),'barkod + fotoğraf: ürünün adı kullanılmadı');
  // Kaydın adı değişince sınıfı yeniden hesaplanır (EV_ONB anahtarında ad var)
  await p.evaluate(()=>{barkodUnut();HCUR=null});
  await kayit([['Ürün',METIN]]);await yeniden("Su, sodyum hipoklorit (%5'ten az), sabun.");
  ok(!await kart(),'kayıt adı "Ürün": kart çıkmamalı');
  await kayit([['Kireç Çözücü',METIN]]);await yeniden("Su, sodyum hipoklorit (%5'ten az), sabun.");
  ok(await kart(),'kayıt adı "Kireç Çözücü" oldu: kart çıkmadı');
  // UX-04 düzeni: H kodlu üründe özet çipli; kart çiplerin altında ve ilk riskli maddeden önce
  await yeniden("Çamaşır suyu. Su, sodyum hipoklorit (%5'ten az), sabun. H314 H400 H410 EUH031");
  ok(await p.evaluate(()=>document.querySelectorAll('#sonuc .ozet .oz-cip').length>=3),'H kodlu ürün: özet çipleri yok');
  ok(await altinda(),'H kodlu ürün: karıştırma kartı özetin hemen altında değil');
  ok(!errs.length,'sayfa hatası: '+errs.join(' | '));
  await ctx.close();
};
