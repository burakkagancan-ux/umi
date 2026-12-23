// Kabul testi: kayıtlı ürün ve profil sağlamlığı (sınayan ajan, kod görülmeden). TR ve EN, 390x844.
//  S1. Kayıttan açılan ürün geçmişteki başka ürünü bozmaz: B kaydedilir, A analiz edilir, Kaydedilenler'den B açılıp metnine
//      madde eklenir; Son Okutulanlar'dan A açılınca metin kutusunda A'nın özgün metni vardır. İki yol: A'dan sonra sayfa
//      yeniden yüklenmeden (uygulama içinde Profilim'e geçiş) ve yeniden yüklenerek.
//  S2. Kaydet formunda ad yazıp Enter'a basınca kayıt yapılır.
//  S3. Ad boşken (ya da yalnız boşluk) Kaydet: uyarı alert rolünde ve görünür; kayıt yapılmaz.
//  S4. Kayıtlı ürün formundaki silme düğmesi önce onay sorar (confirm, metin kayit.islem.sil_onay); ret: kayıt durur; kabul: silinir.
//  S5. Depo yazılamıyorken Profilim'de alerjen işaretlenince kalıcı uyarı görünür, seçim işaretli kalır; depo normalken uyarı yok.
const {ac,gorunur,yerlesince,bolumAc}=require('./_ortak.js');

const DIL={
  tr:{loc:'tr-TR',ph:/Okunan metin burada görünür/,metinBaslik:'Okunan Metin',kaydetAria:'Bu ürünü kaydet',ad:'Ürün adı',kaydet:'Kaydet',
    profil:'Profilim',kayitlar:'Kaydedilen Ürünlerim',ac:'Sonucu aç',henuzYok:'Henüz kayıt yok',son:'Son Okutulanlar',
    kayitli:a=>'Kayıtlı ürün: '+a+'. Düzenlemek için dokunun',sil:'Kaydı sil',onay:a=>'“'+a+'” kayıtlardan silinsin mi?',
    silindi:a=>'“'+a+'” kayıtlardan silindi.',kaydedildi:a=>'“'+a+'” kaydedildi.',adVer:'Ürüne bir ad verin.',
    alerjenler:'Alerjenler',sut:'Süt',yumurta:'Yumurta',
    uyari:'Seçimleriniz bu cihaza kaydedilemedi; uygulama kapanınca silinir.',
    urunB:'B ürünü',a:'İçindekiler: su, E100, tuz.',b:'İçindekiler: su, E200, tuz.'},
  en:{loc:'en-US',ph:/The text that was read appears here/,metinBaslik:'Text Read',kaydetAria:'Save this product',ad:'Product name',kaydet:'Save',
    profil:'My Profile',kayitlar:'My Saved Products',ac:'Open result',henuzYok:'No saved products yet',son:'Recently Scanned',
    kayitli:a=>'Saved product: '+a+'. Tap to edit',sil:'Delete entry',onay:a=>'Delete “'+a+'” from saved products?',
    silindi:a=>'“'+a+'” removed from saved products.',kaydedildi:a=>'“'+a+'” saved.',adVer:'Give the product a name.',
    alerjenler:'Allergens',sut:'Milk',yumurta:'Eggs',
    uyari:'Your selections couldn\'t be saved on this device and will be lost when the app closes.',
    urunB:'Product B',a:'Ingredients: water, E100, salt.',b:'Ingredients: water, E200, salt.'},
};
const kacis=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const govde=p=>p.locator('body').innerText();

// Koşul metni sayfada görünene dek bekler (en çok ms)
async function metinBekle(p,desen,ms){return gorunur(p.getByText(desen),ms||10000)}
const kutuOf=(p,d)=>p.getByPlaceholder(d.ph);
async function kutuAc(p,d){const k=kutuOf(p,d);await bolumAc(p.getByText(d.metinBaslik,{exact:true}),k,700);return k.first()}
// Metni yazar, sonuçta verilen E kodu satırının çıkmasını ve sayfanın yerleşmesini bekler
async function analiz(p,d,metin,kod){
  const k=await kutuAc(p,d);
  await k.fill(metin);
  const geldi=await metinBekle(p,new RegExp(kod+' · '));
  await yerlesince(()=>govde(p));
  return geldi;
}
async function formAc(p,d){
  await p.getByRole('button',{name:d.kaydetAria}).click();
  const ad=p.getByLabel(d.ad).first();
  await gorunur(ad,5000);
  return ad;
}
// B'yi kaydeder (düğmeyle: S2'deki Enter yolundan bağımsız ön koşul); döner: kayıt iletisi göründü mü
async function kaydet(p,d){
  const ad=await formAc(p,d);
  await ad.fill(d.urunB);
  await p.getByRole('button',{name:d.kaydet,exact:true}).click();
  return metinBekle(p,d.kaydedildi(d.urunB),6000);
}
// Profilim › Kaydedilen Ürünlerim (uygulama içi gezinme; sayfa yeniden yüklenmez)
async function kayitlaraGit(p,d){
  await p.getByRole('link',{name:d.profil}).first().click();
  await p.getByRole('button',{name:new RegExp(kacis(d.kayitlar))}).first().click();
  return gorunur(p.getByRole('heading',{name:d.kayitlar,exact:true}),5000);
}
const kayitSatiri=(p,d)=>p.getByRole('button',{name:new RegExp(kacis(d.urunB))});
// Temiz açılışta Profilim: B kayıtlı mı ('var' | 'yok' | 'belirsiz')
async function kayitDurumu(ctx,B,d){
  const {p}=await ac(ctx,B+'ocr.html#profil');
  try{
    const dugme=p.getByRole('button',{name:new RegExp(kacis(d.kayitlar))}).first();
    if(!await gorunur(dugme,8000))return 'belirsiz';
    const yazi=await yerlesince(()=>dugme.innerText(),4000);
    if(yazi.includes(d.henuzYok))return 'yok';
    await dugme.click();
    return await gorunur(kayitSatiri(p,d),5000)?'var':'belirsiz';
  }finally{await p.close()}
}

// ---- S1 ----
async function s1(ctx,B,d,ok,yukle,et){
  let {p,errs}=await ac(ctx,B+'ocr.html');
  // 1. B analiz edilip kaydedilir
  ok(await analiz(p,d,d.b,'E200'),et+': ön koşul: B sonucu gelmedi');
  ok(await kaydet(p,d),et+': ön koşul: B kaydedilemedi');
  await p.close();
  // 2. A analiz edilir (yeni açılış: yeni tarama)
  ({p,errs}=await ac(ctx,B+'ocr.html'));
  ok(await analiz(p,d,d.a,'E100'),et+': ön koşul: A sonucu gelmedi');
  if(yukle){
    await p.reload();await p.waitForLoadState('networkidle');
    ok(await gorunur(p.getByText(d.son,{exact:true}),8000),et+': ön koşul: "'+d.son+'" görünmüyor');
    const ust=p.getByRole('button').filter({hasText:/E100|E200/}).first();
    ok(await gorunur(ust,5000)&&(await ust.innerText()).includes(d.a),et+': ön koşul: Son Okutulanlar\'da en üstte A yok');
  }
  // 3. Kaydedilenler'den B açılır
  ok(await kayitlaraGit(p,d),et+': ön koşul: Kaydedilenler açılmadı');
  await kayitSatiri(p,d).first().click();
  await p.getByRole('button',{name:d.ac,exact:true}).click();
  ok(await metinBekle(p,/E200 · /),et+': Kaydedilenler\'den açılan sonuç B\'nin değil (E200 yok)');
  await yerlesince(()=>govde(p));
  ok(!/E100 · /.test(await govde(p)),et+': B açıldıktan sonra sonuçta A\'nın maddesi (E100) duruyor');
  // 4. Metne madde eklenir, sonuç yenilenir
  const kutu=await kutuAc(p,d);
  ok(await yerlesince(()=>kutu.inputValue())===d.b,et+': B açılınca metin kutusunda B\'nin metni yok: '+await kutu.inputValue());
  await kutu.fill(d.b+', E330');
  ok(await metinBekle(p,/E330 · /),et+': eklenen madde sonucu yenilemedi');
  await yerlesince(()=>govde(p));
  // 5. Son Okutulanlar'dan A açılır
  await p.reload();await p.waitForLoadState('networkidle');
  ok(await gorunur(p.getByText(d.son,{exact:true}),8000),et+': "'+d.son+'" görünmüyor');
  const satirA=p.getByRole('button').filter({hasText:d.a});
  const var_=await gorunur(satirA,6000);
  ok(var_,et+': A Son Okutulanlar\'dan kayboldu ya da metni bozuldu. Ekran: '+(await govde(p)).replace(/\n+/g,' | ').slice(0,700));
  if(var_){
    await satirA.first().click();
    await metinBekle(p,/E\d+[a-z]? · /);
    const k=await kutuAc(p,d);
    const metin=await yerlesince(()=>k.inputValue());
    ok(metin===d.a,et+': A açılınca metin kutusunda A\'nın özgün metni yok: "'+metin+'"');
    ok(!/E200|E330/.test(metin),et+': A\'nın metnine B\'nin metni ya da eklenen madde karışmış: "'+metin+'"');
  }
  ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  await p.close();
}

// ---- S2 ----
async function s2(ctx,B,d,ok,et){
  const {p,errs}=await ac(ctx,B+'ocr.html');
  ok(await analiz(p,d,d.b,'E200'),et+': ön koşul: sonuç gelmedi');
  const ad=await formAc(p,d);
  await ad.fill(d.urunB);
  await ad.press('Enter');
  ok(await metinBekle(p,d.kaydedildi(d.urunB),6000),et+': Enter sonrası "kaydedildi" iletisi yok');
  ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  await p.close();
  ok(await kayitDurumu(ctx,B,d)==='var',et+': Enter ile "'+d.urunB+'" Kaydedilenler\'e girmedi');
}

// ---- S3 ----
async function s3(ctx,B,d,ok,et){
  const {p,errs}=await ac(ctx,B+'ocr.html');
  ok(await analiz(p,d,d.b,'E200'),et+': ön koşul: sonuç gelmedi');
  const ad=await formAc(p,d);
  const uyari=p.getByRole('alert').filter({hasText:d.adVer});
  for(const [girdi,ne] of [['','boş ad'],['   ','yalnız boşluk']]){
    await ad.fill(girdi);
    await p.getByRole('button',{name:d.kaydet,exact:true}).click();
    ok(await gorunur(uyari,4000),et+' ('+ne+'): "'+d.adVer+'" uyarısı alert rolünde ve görünür değil');
    const acik=await gorunur(ad,1000);
    ok(acik,et+' ('+ne+'): form kapandı');
    if(!acik)break;   // form kapandıysa aşağıdaki "kayıt yapılmadı" denetimi yine koşsun
  }
  ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  await p.close();
  ok(await kayitDurumu(ctx,B,d)==='yok',et+': adsız kayıt yapıldı (Kaydedilenler boş değil)');
}

// ---- S4 ----
async function silmeyeBas(ctx,B,d,ok,kabul,et){
  const {p,errs}=await ac(ctx,B+'ocr.html');
  const sorular=[];
  p.on('dialog',async q=>{sorular.push({tur:q.type(),metin:q.message()});await (kabul?q.accept():q.dismiss())});
  ok(await kayitlaraGit(p,d),et+': ön koşul: Kaydedilenler açılmadı');
  await kayitSatiri(p,d).first().click();
  await p.getByRole('button',{name:d.ac,exact:true}).click();
  const rozet=p.getByRole('button',{name:d.kayitli(d.urunB),exact:true});
  ok(await gorunur(rozet,8000),et+': ön koşul: sonuçta kayıtlı ürün düğmesi yok');
  await rozet.click();
  const sil=p.getByRole('button',{name:d.sil,exact:true});
  ok(await gorunur(sil,5000),et+': ön koşul: formda "'+d.sil+'" yok');
  await sil.click();
  const silindi=p.getByText(d.silindi(d.urunB));
  if(kabul)ok(await gorunur(silindi,6000),et+': onay kabul edilince "silindi" iletisi yok');
  else ok(!await gorunur(silindi,1500),et+': onay reddedildiği hâlde "silindi" iletisi çıktı');
  ok(sorular.length===1,et+': silme düğmesi bir kez onay sormalıydı; diyalog sayısı: '+sorular.length);
  if(sorular.length){
    ok(sorular[0].tur==='confirm',et+': diyalog confirm değil: '+sorular[0].tur);
    ok(sorular[0].metin===d.onay(d.urunB),et+': onay metni yanlış: "'+sorular[0].metin+'", beklenen "'+d.onay(d.urunB)+'"');
  }
  ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  await p.close();
}
async function s4(ctx,B,d,ok,et){
  const {p}=await ac(ctx,B+'ocr.html');
  ok(await analiz(p,d,d.b,'E200'),et+': ön koşul: sonuç gelmedi');
  ok(await kaydet(p,d),et+': ön koşul: kaydedilemedi');
  await p.close();
  await silmeyeBas(ctx,B,d,ok,false,et+' ret');
  const durum=await kayitDurumu(ctx,B,d);
  ok(durum==='var',et+': onay reddedildiği hâlde kayıt silindi');
  if(durum!=='var')return;
  await silmeyeBas(ctx,B,d,ok,true,et+' kabul');
  ok(await kayitDurumu(ctx,B,d)==='yok',et+': onay kabul edildiği hâlde kayıt duruyor');
}

// ---- S5 ----
// Çerez bayrağı "depo_dolu=1" varken depoya her yazım QuotaExceededError verir; bayrak sayfa açıldıktan sonra kurulur
const DEPO_TUZAGI=()=>{const asil=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){
    if(document.cookie.includes('depo_dolu=1'))throw new DOMException('quota','QuotaExceededError');
    return asil.call(this,k,v)}};
async function alerjenAc(ctx,B,d){
  const r=await ac(ctx,B+'ocr.html#profil');
  const kutu=r.p.getByRole('checkbox',{name:d.sut,exact:true});
  await bolumAc(r.p.getByText(d.alerjenler,{exact:true}),kutu,1000);
  return {...r,sut:kutu.first(),yumurta:r.p.getByRole('checkbox',{name:d.yumurta,exact:true}).first()};
}
async function s5normal(ctx,B,d,ok,et){
  await ctx.addInitScript(DEPO_TUZAGI);
  let {p,errs,sut}=await alerjenAc(ctx,B,d);
  await sut.check();
  await yerlesince(()=>govde(p));
  ok(await sut.isChecked(),et+': seçim işaretli kalmadı');
  ok(!await gorunur(p.getByText(d.uyari),1500),et+': depo normalken "kaydedilemedi" uyarısı görünüyor');
  await p.close();
  ({p,errs,sut}=await alerjenAc(ctx,B,d));
  ok(await sut.isChecked(),et+': depo normalken seçim yeniden açılışta korunmadı');
  ok(!await gorunur(p.getByText(d.uyari),800),et+': depo normalken yeniden açılışta uyarı görünüyor');
  ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  await p.close();
}
async function s5dolu(ctx,B,d,ok,et){
  await ctx.addInitScript(DEPO_TUZAGI);
  const {p,errs,sut,yumurta}=await alerjenAc(ctx,B,d);
  const uyari=p.getByText(d.uyari);
  ok(!await gorunur(uyari,500),et+': seçim yapılmadan uyarı görünüyor');
  await ctx.addCookies([{name:'depo_dolu',value:'1',url:B}]);
  await sut.check();
  const cikti=await gorunur(uyari,5000);
  ok(cikti,et+': depo yazılamıyorken uyarı görünmüyor: "'+d.uyari+'"');
  ok(await sut.isChecked(),et+': depo yazılamıyorken seçim ekranda işaretli kalmadı');
  if(cikti){
    await p.waitForTimeout(6000); // bekleme-bilerek: uyarı kalıcı olmalı, kendiliğinden kaybolan ileti yetmez
    ok(await gorunur(uyari,500),et+': uyarı 6 sn sonra kayboldu (kalıcı olmalı)');
    await yumurta.check();
    await yerlesince(()=>govde(p));
    ok(await gorunur(uyari,3000),et+': ikinci seçimden sonra uyarı kayboldu');
    ok(await sut.isChecked()&&await yumurta.isChecked(),et+': iki seçim birlikte işaretli kalmadı');
  }
  ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  await p.close();
}

module.exports=async({br,B,opt,ok})=>{
  // Her senaryo kendi bağlamında (temiz depo); diller paralel, senaryolar sırayla
  await Promise.all(['tr','en'].map(async dil=>{
    const d=DIL[dil];
    for(const [ad,f] of [
      ['S1 aynı açılış',(c,et)=>s1(c,B,d,ok,false,et)],
      ['S1 yeniden yüklemeli',(c,et)=>s1(c,B,d,ok,true,et)],
      ['S2',(c,et)=>s2(c,B,d,ok,et)],
      ['S3',(c,et)=>s3(c,B,d,ok,et)],
      ['S4',(c,et)=>s4(c,B,d,ok,et)],
      ['S5 normal depo',(c,et)=>s5normal(c,B,d,ok,et)],
      ['S5 yazılamayan depo',(c,et)=>s5dolu(c,B,d,ok,et)],
    ]){
      const et=dil+' '+ad;
      const ctx=await br.newContext({...opt,viewport:{width:390,height:844},locale:d.loc});
      try{await f(ctx,et)}
      catch(e){ok(false,et+': bölüm çöktü: '+e.message.split('\n').slice(0,3).join(' '))}
      finally{await ctx.close()}
    }
  }));
};
