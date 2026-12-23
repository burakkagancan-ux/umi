// Arayüz testi, 13. grup: barkod ölçümünün (C-20, o=u) sayılmadığı yanıtlar — ikinci bozma turu (17.12.2026) gerileme testi.
// /urun 2xx dışı (500) yanıt verir, /off {bulundu:false}: bir kaynak sorulamadı, "bulunamadı" denemez → o=u ve o=s gitmez.
// 22.12.2026'dan beri ekrandaki kart da "Şu an aranamadı"dır ("henüz veritabanında yok" değil; ayrıntı test/arayuz/18_aranamadi.js).
// Kontrol: ikisi de {bulundu:false} (200) → o=u&s=y gider (taklit ve ölçüm yolu çalışıyor).
// Y9: gömülü veri yavaşken canlı /off beklemeden sorulur. Y1: gömülü veri geç iner + canlı OFF düşer → içerikli ürün yine bulunur (aşağıda).
// Tek başına çalışmaz; test/arayuz.js grupları paralel çalıştırır.
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const KOD='4006381333931';
const YOKB='Bu ürün henüz veritabanında yok',ARANAMADI='Şu an aranamadı';
async function kos(br,B,opt,urunDurum){
  const c=await br.newContext({...opt,locale:'tr-TR'}),p=await c.newPage(),olc=[],errs=[];let urun=0,off=0;
  p.on('pageerror',e=>errs.push(e.message));
  await p.route(/^(?!http:\/\/localhost)/,q=>q.abort());
  await p.route(/inapp-ocr-[^/]*\.workers\.dev/,q=>{
    const u=new URL(q.request().url());
    if(q.request().method()==='OPTIONS')return q.fulfill({status:204,headers:CORS}).catch(()=>{});
    if(u.pathname==='/olcum'){olc.push(u.search);return q.fulfill({status:204,headers:CORS}).catch(()=>{})}
    if(/^\/urun\//.test(u.pathname)){urun++;return q.fulfill({status:urunDurum,headers:CORS,contentType:'application/json',body:urunDurum===200?'{"bulundu":false}':'{"error":"x"}'}).catch(()=>{})}
    if(/^\/off\//.test(u.pathname)){off++;return q.fulfill({status:200,headers:CORS,contentType:'application/json',body:'{"bulundu":false}'}).catch(()=>{})}
    return q.fulfill({status:200,headers:CORS,contentType:'application/json',body:'{}'}).catch(()=>{});
  });
  await p.goto(B+'ocr.html');await p.waitForLoadState('networkidle');
  await p.getByRole('button',{name:'Barkod okut'}).click();
  await p.getByLabel('Barkod numarası').first().fill(KOD);
  await p.getByRole('button',{name:'Ara',exact:true}).click();
  const kart=await p.getByText(urunDurum===200?YOKB:ARANAMADI,{exact:true}).first().waitFor({timeout:10000}).then(()=>true,()=>false);
  await bekle(1500);   // bekleme-bilerek: ölçüm isteği çizimden sonra gider; olmaması iddia edilecek
  const yok=await p.getByText(YOKB,{exact:true}).count(),aranamadi=await p.getByText(ARANAMADI,{exact:true}).count();
  const r={kart,yok,aranamadi,urun,off,u:olc.filter(x=>/o=u/.test(x)),s:olc.filter(x=>/o=s/.test(x)),errs};
  await c.close();return r;
}
// Y1 (ikinci bozma turu): gömülü veri bekleme sınırından (offBekle 1,5 sn) geç iner, canlı /off ağ hatası verir, /urun bulundu:false →
// gömülü veride içerikli ürün yine bulunur ("henüz veritabanında yok" kartı hiç görünmez; yanlış "yok" fotoğraf ister, eksik listesine yazar)
async function gecGomulu(br,B,opt){
  const c=await br.newContext({...opt,locale:'tr-TR'}),p=await c.newPage(),errs=[];let gomulu=0,off=0,yokGordu=false;
  p.on('pageerror',e=>errs.push(e.message));
  await p.route(/^(?!http:\/\/localhost)/,q=>q.abort());
  await p.route(/inapp-ocr-[^/]*\.workers\.dev/,q=>{
    const u=new URL(q.request().url());
    if(q.request().method()==='OPTIONS')return q.fulfill({status:204,headers:CORS}).catch(()=>{});
    if(/^\/off\//.test(u.pathname)){off++;return q.abort().catch(()=>{})}
    return q.fulfill({status:200,headers:CORS,contentType:'application/json',body:/^\/urun\//.test(u.pathname)?'{"bulundu":false}':'{}'}).catch(()=>{});
  });
  await p.route(/\/data\/barkod_off\.json$/,async q=>{gomulu++;await bekle(3500);q.continue().catch(()=>{})});
  await p.goto(B+'ocr.html',{waitUntil:'domcontentloaded'});
  await p.getByRole('button',{name:'Barkod okut'}).click();
  await p.getByLabel('Barkod numarası').first().fill(GOMULU);
  await p.getByRole('button',{name:'Ara',exact:true}).click();
  const son=Date.now()+12000;let bulundu=false;
  while(Date.now()<son){const tx=await p.locator('#sonuc').innerText().catch(()=>'');if(/henüz veritabanında yok/.test(tx))yokGordu=true;if(new RegExp('Ürün bulundu \\('+GOMULU+'\\)').test(await p.locator('body').innerText()))bulundu=true;if(bulundu||yokGordu)break;await bekle(100)}
  await c.close();return {gomulu,off,bulundu,yokGordu,errs};
}
// Y9 (CI, 17.12.2026): gömülü veri yavaş inerken (2,5 sn) canlı /off onu beklemez: /urun ile /off isteği arası < 700 ms (önce 1,5 sn
// bekleniyordu; CI'da kabul d senaryosu 1855 ms ölçtü). Barkod gömülü veride yok.
async function yavasGomulu(br,B,opt){
  const c=await br.newContext({...opt,locale:'tr-TR'}),p=await c.newPage();const t={};
  await p.route(/^(?!http:\/\/localhost)/,q=>q.abort());
  await p.route(/inapp-ocr-[^/]*\.workers\.dev/,q=>{
    const u=new URL(q.request().url());
    if(q.request().method()==='OPTIONS')return q.fulfill({status:204,headers:CORS}).catch(()=>{});
    const k=/^\/urun\//.test(u.pathname)?'urun':/^\/off\//.test(u.pathname)?'off':null;if(k&&t[k]==null)t[k]=Date.now();
    return q.fulfill({status:200,headers:CORS,contentType:'application/json',body:k?'{"bulundu":false}':'{}'}).catch(()=>{});
  });
  await p.route(/\/data\/barkod_off\.json$/,async q=>{t.gomulu=(t.gomulu||0)+1;await bekle(2500);q.continue().catch(()=>{})});
  await p.goto(B+'ocr.html',{waitUntil:'domcontentloaded'});
  await p.getByRole('button',{name:'Barkod okut'}).click();
  await p.getByLabel('Barkod numarası').first().fill(KOD);
  await p.getByRole('button',{name:'Ara',exact:true}).click();
  await p.getByText('Bu ürün henüz veritabanında yok',{exact:true}).first().waitFor({timeout:10000}).catch(()=>{});
  await c.close();return t;
}
const GOMULU='8699118059905';   // data/barkod_off.json'da içerikli (kabul f senaryosu)
module.exports=async({br,B,opt,ok})=>{
  {const g=await gecGomulu(br,B,opt);
   ok(g.gomulu>=1&&g.off>=1,'Y1 ön koşul: gömülü veri geciktirildi ('+g.gomulu+'), canlı /off soruldu ve düştü ('+g.off+')');
   ok(g.bulundu&&!g.yokGordu,'Y1: gömülü veri geç inse de içerikli ürün bulunur, "yok" kartı görünmez (bulundu '+g.bulundu+', yok '+g.yokGordu+')');
   ok(!g.errs.length,'Y1: sayfa hatası yok: '+g.errs.join(' | '));}
  {const t=await yavasGomulu(br,B,opt);
   ok(t.gomulu>=1&&t.urun&&t.off,'Y9 ön koşul: gömülü veri geciktirildi, /urun ve /off soruldu ('+JSON.stringify(t)+')');
   ok(t.urun&&t.off&&Math.abs(t.off-t.urun)<700,'Y9: gömülü veri yavaşken /off /urun\'dan '+(t.off-t.urun)+' ms sonra (< 700 bekleniyordu)');}
  const [h,k]=await Promise.all([kos(br,B,opt,500),kos(br,B,opt,200)]);
  ok(k.kart&&!k.aranamadi&&k.urun===1&&k.off===1,'B-ölçüm kontrol ön koşul: iki kaynak soruldu, bulunamadı kartı göründü ("aranamadı" değil)');
  ok(k.u.length===1&&/u=TR/.test(k.u[0])&&/s=y/.test(k.u[0])&&k.s.length===1,'B-ölçüm kontrol: ikisi yanıt verince o=u&s=y ve o=s gider: '+k.u.concat(k.s).join(' '));
  ok(h.kart&&!h.yok&&h.urun===1&&h.off===1,'B-ölçüm ön koşul: /urun 500, /off soruldu, "Şu an aranamadı" kartı göründü ("yok" kartı değil: '+h.yok+')');
  ok(!h.u.length&&!h.s.length,'B-ölçüm: /urun 500 dönünce arama sayılmaz (o=u/o=s yok): '+h.u.concat(h.s).join(' '));
  ok(!h.errs.length&&!k.errs.length,'B-ölçüm: sayfa hatası yok: '+h.errs.concat(k.errs).join(' | '));
};
