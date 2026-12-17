// Kabul testi: Google fotoğraf okuma isteği için aylık tavan (kullanıcının isteği). Tavan dolunca okuma sunucusu fotoğrafı
// okumaz: HTTP 503, gövde {"error":"<Türkçe açıklama>","kod":"tavan"}. Uygulama o zaman tarayıcı içi yedek okuyucuya
// (Tesseract, cdn.jsdelivr.net) DÜŞMEZ; kullanıcıya bu ayın fotoğraf okuma kapasitesinin dolduğunu ve barkodu
// okutabileceğini ya da içerik listesini elle yazabileceğini söyler. Mesaj arayüz dilindedir.
//
// Ölçütler:
//  1. TR arayüz, galeriden fotoğraf, 503/tavan → ekranda aylık kapasitenin dolduğunu söyleyen, "barkod" içeren mesaj.
//  2. EN arayüz aynı durumda → mesaj İngilizce ("barcode"); sunucunun Türkçe "error" metni sayfada görünmez.
//  3. Tavandan sonra cdn.jsdelivr.net'e istek gitmez, içerik kutusu boş kalır, "bulunamadı"/onay gibi sonuç gösterilmez.
//  4. Başka hata (502 {"error":"OCR hatası: x"}) → bugünkü davranış (hata görünür); tavan mesajı görünmez.
// Worker dış servistir: POST (gövdesinde "image") p.route ile taklit edilir. Fotoğraf testin içinde üretilen küçük PNG.
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const SUNUCU_TR='Google tavanı aşıldı, sonra deneyin.';
const DIL={
  tr:{locale:'tr-TR',galeri:'Galeriden',metin:'Okunan Metin',ph:/Okunan metin burada görünür/,
    tavan:/(kapasite|dol)[^]{0,200}barkod|barkod[^]{0,200}(kapasite|dol)/i,ay:/\bay\b|ayın|aylık/i,
    sonuc:/bulunamadı|Okuma tamamlandı|Eşleşen/i},
  en:{locale:'en-US',galeri:'From gallery',metin:'Text Read',ph:/text that was read appears here/i,
    tavan:/(capacity|full|limit|reached)[^]{0,200}barcode|barcode[^]{0,200}(capacity|full|limit|reached)/i,ay:/month/i,
    sonuc:/not found|Reading complete|No match/i},
};
function png(){return Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64')}
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};

async function dene(br,B,opt,ok,ad,dil,durum,govde,fn){
  const d=DIL[dil],ctx=await br.newContext({...opt,locale:d.locale});
  try{
    const {p,errs}=await ac(ctx,B+'ocr.html');
    const cdn=[];let ocr=0;
    p.on('request',q=>{if(/cdn\.jsdelivr\.net/.test(q.url()))cdn.push(q.url())});
    await p.route(/inapp-ocr-[^/]*\.workers\.dev/,q=>{
      const rq=q.request();
      if(rq.method()==='OPTIONS')return q.fulfill({status:204,headers:CORS});
      if(rq.method()==='POST'&&/"image"/.test(rq.postData()||'')){ocr++;
        return q.fulfill({status:durum,contentType:'application/json',headers:CORS,body:JSON.stringify(govde)})}
      return q.abort();
    });
    const fc=p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});
    await p.getByText(d.galeri,{exact:true}).click();
    await (await fc).setFiles({name:'etiket.png',mimeType:'image/png',buffer:png()});
    await fn({p,d,cdn,errs,ocr:()=>ocr,ad});
  }finally{await ctx.close()}
}
const govdeMetni=p=>yerlesince(()=>p.locator('body').innerText(),8000,400);

module.exports=async({br,B,opt,ok})=>{
  const TAVAN={error:SUNUCU_TR,kod:'tavan'};
  await Promise.all([
    // 1 + 3: TR
    dene(br,B,opt,ok,'1 TR tavan','tr',503,TAVAN,async({p,d,cdn,errs,ocr,ad})=>{
      ok(await gorunur(p.getByText(d.tavan),10000),ad+': aylık kapasitenin dolduğunu söyleyen, "barkod" içeren mesaj görünmedi');
      const t=await govdeMetni(p);
      ok(d.ay.test(t),ad+': mesajda "ay" geçmiyor: '+t.slice(0,300).replace(/\n/g,' ⏎ '));
      ok(ocr()===1,ad+': Worker\'a '+ocr()+' okuma isteği (1 bekleniyordu)');
      await p.waitForTimeout(2500);
      ok(cdn.length===0,ad+': Tesseract yedeğine düşüldü, cdn.jsdelivr.net isteği: '+cdn.join(','));
      ok(!d.sonuc.test(t),ad+': tavandan sonra analiz sonucu/onay gösterildi: '+(t.match(d.sonuc)||[''])[0]);
      await p.getByText(d.metin,{exact:true}).click();
      const kutu=p.getByPlaceholder(d.ph);
      ok((await kutu.inputValue())==='',ad+': içerik kutusuna metin yazıldı: '+(await kutu.inputValue()).slice(0,80));
      ok(errs.length===0,ad+': sayfa hatası: '+errs.join(' | '));
    }),
    // 2 + 3: EN
    dene(br,B,opt,ok,'2 EN tavan','en',503,TAVAN,async({p,d,cdn,ocr,ad})=>{
      ok(await gorunur(p.getByText(d.tavan),10000),ad+': İngilizce kapasite dolu + "barcode" mesajı görünmedi');
      const t=await govdeMetni(p);
      ok(d.ay.test(t),ad+': mesajda "month" geçmiyor: '+t.slice(0,300).replace(/\n/g,' ⏎ '));
      ok(!t.includes(SUNUCU_TR)&&!/tavanı aşıldı/.test(t),ad+': sunucunun Türkçe metni İngilizce arayüzde görünüyor');
      ok(ocr()===1,ad+': Worker\'a '+ocr()+' okuma isteği (1 bekleniyordu)');
      await p.waitForTimeout(2500);
      ok(cdn.length===0,ad+': Tesseract yedeğine düşüldü: '+cdn.join(','));
      ok(!d.sonuc.test(t),ad+': tavandan sonra analiz sonucu gösterildi');
      await p.getByText(d.metin,{exact:true}).click();
      const kutu=p.getByPlaceholder(d.ph);
      ok((await kutu.inputValue())==='',ad+': içerik kutusuna metin yazıldı');
    }),
    // 4: tavan dışı hata (TR ve EN) tavan mesajına dönüşmez
    ...['tr','en'].map(dil=>dene(br,B,opt,ok,'4 '+dil+' 502',dil,502,{error:'OCR hatası: x'},async({p,d,ad})=>{
      const t=await govdeMetni(p);
      await p.waitForTimeout(2500);
      const t2=await govdeMetni(p);
      ok(/OCR|hata|error|failed|could not|unable/i.test(t2),ad+': 502\'de hiçbir hata mesajı görünmüyor: '+t2.slice(0,300).replace(/\n/g,' ⏎ '));
      ok(!d.tavan.test(t2)&&!d.tavan.test(t),ad+': 502\'de tavan mesajı göründü (her hataya yapışmamalı)');
    })),
  ]);
};
