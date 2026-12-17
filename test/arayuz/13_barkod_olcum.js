// Arayüz testi, 13. grup: barkod ölçümünün (C-20, o=u) sayılmadığı yanıtlar — ikinci bozma turu (17.12.2026) gerileme testi.
// /urun 2xx dışı (500) yanıt verir, /off {bulundu:false}: bir kaynak sorulamadı, "bulunamadı" denemez → o=u ve o=s gitmez.
// Kontrol: ikisi de {bulundu:false} (200) → o=u&s=y gider (taklit ve ölçüm yolu çalışıyor).
// Tek başına çalışmaz; test/arayuz.js grupları paralel çalıştırır.
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const KOD='4006381333931';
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
  const kart=await p.getByText('Bu ürün henüz veritabanında yok',{exact:true}).first().waitFor({timeout:10000}).then(()=>true,()=>false);
  await bekle(1500);   // bekleme-bilerek: ölçüm isteği çizimden sonra gider; olmaması iddia edilecek
  const r={kart,urun,off,u:olc.filter(x=>/o=u/.test(x)),s:olc.filter(x=>/o=s/.test(x)),errs};
  await c.close();return r;
}
module.exports=async({br,B,opt,ok})=>{
  const [h,k]=await Promise.all([kos(br,B,opt,500),kos(br,B,opt,200)]);
  ok(k.kart&&k.urun===1&&k.off===1,'B-ölçüm kontrol ön koşul: iki kaynak soruldu, bulunamadı kartı göründü');
  ok(k.u.length===1&&/u=TR/.test(k.u[0])&&/s=y/.test(k.u[0])&&k.s.length===1,'B-ölçüm kontrol: ikisi yanıt verince o=u&s=y ve o=s gider: '+k.u.concat(k.s).join(' '));
  ok(h.kart&&h.urun===1&&h.off===1,'B-ölçüm ön koşul: /urun 500, /off soruldu, bulunamadı kartı göründü');
  ok(!h.u.length&&!h.s.length,'B-ölçüm: /urun 500 dönünce arama sayılmaz (o=u/o=s yok): '+h.u.concat(h.s).join(' '));
  ok(!h.errs.length&&!k.errs.length,'B-ölçüm: sayfa hatası yok: '+h.errs.concat(k.errs).join(' | '));
};
