// Kabul testi (C-19 ek, kullanıcı kararı 17.12.2026): aynı ağdan günlük Google okuma sınırı.
// Worker aynı ağdan günlük sınır dolunca HTTP 429, gövde {"error":"…","kod":"kisi"} döndürür. Etiket Oku sayfası
// (ocr.html) o zaman "ocr.kisi" metnini gösterir; Tesseract yedeğine düşmez ("tavan" aylık kapasite, "gecici"
// kullanılamıyor mesajlarından ayrı üç durum).
//  tr: "Bugün bu bağlantıdan yapılabilecek fotoğraf okuma sayısı doldu. Barkodu okutabilir ya da içerik listesini
//       kutuya elle yazabilirsiniz; yarın yeniden deneyebilirsiniz."
//  en: "Today's photo reading limit for this connection has been reached. You can scan the barcode or type the
//       ingredient list into the box; you can try again tomorrow."
// Ölçütler:
//  1. TR ve EN: 429/kisi → ilgili dilde tam metin görünür; sunucunun "error" metni sayfada görünmez.
//  2. Mesaj kaydırmadan görünür: 320x568 ve 390x844'te ekranın içinde, alt menünün üstünde.
//  3. Önceki başarılı okumanın metni ve sonuç kartları temizlenir (içerik kutusu boş, "Okuma tamamlandı" yok).
//  4. Üç mesaj ayrı: kisi yanıtında "tavan" ve "gecici" metni görünmez; tavan (503) yanıtında "kisi" metni görünmez.
//  5. Tesseract yedeğine (cdn.jsdelivr.net) düşülmez; sayfa hatası yok.
// Worker dış servistir: p.route ile taklit edilir; yanıt 200 ms gecikmeyle verilir.
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const SUNUCU='Sunucu: aynı ağdan günlük sınır doldu (ham metin).';
const ICERIK='İçindekiler: buğday unu, şeker, su.';
const DIL={
  tr:{locale:'tr-TR',galeri:'Galeriden',metin:'Okunan Metin',ph:/Okunan metin burada görünür/,
    kisi:'Bugün bu bağlantıdan yapılabilecek fotoğraf okuma sayısı doldu. Barkodu okutabilir ya da içerik listesini kutuya elle yazabilirsiniz; yarın yeniden deneyebilirsiniz.',
    tavan:/Bu ayın fotoğraf okuma kapasitesi doldu/,gecici:/Fotoğraf okuma şu an kullanılamıyor/,
    tamam:/Okuma tamamlandı/},
  en:{locale:'en-US',galeri:'From gallery',metin:'Text Read',ph:/text that was read appears here/i,
    kisi:'Today\'s photo reading limit for this connection has been reached. You can scan the barcode or type the ingredient list into the box; you can try again tomorrow.',
    tavan:/This month's photo reading capacity is full/,gecici:/Photo reading is unavailable right now/,
    tamam:/Reading complete/},
};
const BOYUT=[{width:320,height:568},{width:390,height:844}];
function png(){return Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64')}
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const gec=ms=>new Promise(r=>setTimeout(r,ms));
const govdeMetni=p=>yerlesince(()=>p.locator('body').innerText(),8000,400);

async function foto(p,d){
  const fc=p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});
  await p.getByText(d.galeri,{exact:true}).click();
  await (await fc).setFiles({name:'etiket.png',mimeType:'image/png',buffer:png()});
}
// Her fotoğraf isteğine sıradaki yanıt verilir ([durum,gövde] listesi); sonuncu tekrarlanır.
async function dene(br,B,opt,ok,ad,dil,boyut,yanitlar,fn){
  const d=DIL[dil],ctx=await br.newContext({...opt,viewport:boyut,locale:d.locale});
  try{
    const {p,errs}=await ac(ctx,B+'ocr.html');
    const cdn=[];let n=0;
    p.on('request',q=>{if(/cdn\.jsdelivr\.net/.test(q.url()))cdn.push(q.url())});
    await p.route(/inapp-ocr-[^/]*\.workers\.dev/,async q=>{
      const rq=q.request();
      if(rq.method()==='OPTIONS')return q.fulfill({status:204,headers:CORS});
      if(rq.method()==='POST'&&/"image"/.test(rq.postData()||'')){
        const [durum,govde]=yanitlar[Math.min(n,yanitlar.length-1)];n++;
        await gec(200);
        return q.fulfill({status:durum,contentType:'application/json',headers:CORS,body:JSON.stringify(govde)});
      }
      return q.abort();
    });
    await fn({p,d,cdn,errs,istek:()=>n,ad});
  }finally{await ctx.close()}
}
const KISI=[429,{error:SUNUCU,kod:'kisi'}];

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  for(const dil of ['tr','en'])for(const boyut of BOYUT){
    const ad='kisi '+dil+' '+boyut.width+'x'+boyut.height;
    isler.push(dene(br,B,opt,ok,ad,dil,boyut,[KISI],async({p,d,cdn,errs,istek,ad})=>{
      await foto(p,d);
      const msg=p.getByText(d.kisi);
      ok(await gorunur(msg,10000),ad+': 429/kisi yanıtında ocr.kisi metni görünmedi');
      const t=await govdeMetni(p);
      ok(!t.includes(SUNUCU),ad+': sunucunun ham "error" metni sayfada görünüyor');
      ok(!d.tavan.test(t),ad+': kisi yanıtında "tavan" mesajı görünüyor');
      ok(!d.gecici.test(t),ad+': kisi yanıtında "gecici" mesajı görünüyor');
      ok(istek()===1,ad+': Worker\'a '+istek()+' okuma isteği (1 bekleniyordu)');
      const b=await msg.first().boundingBox();   // görünürlük yukarıda 10 sn ile doğrulandı; ikinci 500 ms bekleme yükte zaman aşımına düşüyordu
      ok(!!b&&b.y>=0&&b.y+b.height<=boyut.height,ad+': mesaj kaydırmadan ekranda değil: '+JSON.stringify(b));
      const nav=p.getByRole('navigation');
      if(b&&await gorunur(nav,1000)){
        const nb=await nav.last().boundingBox();
        ok(!nb||b.y+b.height<=nb.y+1,ad+': mesaj alt menünün altında kalıyor: mesaj '+JSON.stringify(b)+' menü '+JSON.stringify(nb));
      }
      ok(cdn.length===0,ad+': Tesseract yedeğine düşüldü: '+cdn.join(','));
      ok(errs.length===0,ad+': sayfa hatası: '+errs.join(' | '));
    }));
  }
  for(const dil of ['tr','en'])isler.push(dene(br,B,opt,ok,'kisi '+dil+' temizlik',dil,BOYUT[1],
    [[200,{text:ICERIK}],KISI],async({p,d,ad})=>{
      await foto(p,d);
      ok(await gorunur(p.getByText(d.tamam),10000),ad+': ilk (başarılı) okuma tamamlanmadı');
      await foto(p,d);
      ok(await gorunur(p.getByText(d.kisi),10000),ad+': ikinci okumada ocr.kisi metni görünmedi');
      const t=await govdeMetni(p);
      ok(!d.tamam.test(t),ad+': eski "Okuma tamamlandı" sonucu duruyor');
      ok(!t.includes('buğday unu'),ad+': önceki okumanın metni sayfada duruyor');
      await p.getByText(d.metin,{exact:true}).click();
      const v=await p.getByPlaceholder(d.ph).inputValue();
      ok(v==='',ad+': içerik kutusunda önceki okumanın metni duruyor: '+v.slice(0,80));
    }));
  for(const dil of ['tr','en'])isler.push(dene(br,B,opt,ok,'tavan '+dil+' kisi değil',dil,BOYUT[1],
    [[503,{error:'Google tavanı aşıldı, sonra deneyin.',kod:'tavan'}]],async({p,d,ad})=>{
      await foto(p,d);
      ok(await gorunur(p.getByText(d.tavan),10000),ad+': 503/tavan yanıtında tavan mesajı görünmedi');
      const t=await govdeMetni(p);
      ok(!t.includes(d.kisi),ad+': tavan yanıtında kisi mesajı göründü');
    }));
  await Promise.all(isler);
};
