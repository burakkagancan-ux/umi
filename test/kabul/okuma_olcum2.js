// Kabul testi: ölçüm olaylarının sınırları (okuma_olcum.js'in tamamlayıcısı; bozma turundan çıkan kurallar).
//  1) Gerçek yeniden okuma: fotoğrafın altındaki "Tümünü seç" (EN "Select all") çerçeveyi sıfırlar, fotoğraf yeniden okunur
//     (önkoşul: Google taklidine ikinci OCR isteği gitti); o=s sayısı yine 1 kalır (okuma_olcum.js g senaryosunda).
//  2) İlk Google okuması hata verir (500), çerçeve sıfırlanınca ikinci okuma başarılı olur → hiç o=s gitmez (süre yalnız fotoğrafın
//     ilk okumasının sonucu için ölçülür; ilk okuma başarısızsa o fotoğrafın süresi yok). Önkoşul: ikinci OCR isteği gitti, metin ekranda.
//  3) Topluluk (ocr.html#topluluk): içeriksiz ürün listesi (GET /topluluk?tur=gida → {eksik:[{kod,…}]}; biçim tarayıcıda keşfedildi)
//     "Bu ürün elimde" (EN "I have this product") ile açılınca ürün sonucu/bulunamadı kartı görünür ama o=u ve o=s GİTMEZ (okutma değil).
//  4) Barkod aranırken /urun ve /off ağ hatası verir → o=u ve o=s GİTMEZ (hiçbir kaynak yanıt vermedi; "bulunamadı" sayılamaz).
//     Karşıt: /urun 500, /off içerikli → ürün görünür ve o=u&s=b gider.
//  5) Gömülü barkod verisi (data/barkod_off.json) hiç yanıtlanmaz (ilk isteği sonsuza dek bekletilir) → gömülü veride olmayan
//     barkodda sonuç yine 6 sn içinde görünür (canlı /off içerikli); ikinci barkod da 6 sn içinde sonuçlanır.
const fs=require('fs'),path=require('path');
const K=require('./_okuma_ortak.js');
const {ac,gorunur,bekle,DIL,YOK,ean,workerKur,olayU,olayS,barkodAra,bekleKosul,yerles}=K;

const VERI=JSON.parse(fs.readFileSync(path.join(__dirname,'..','veri','foto_sentetik.json'),'utf8')).etiketler.find(k=>k.ad==='tek_sutun_cevreli__duz').vision;
const zlib=require('zlib');
function pngBoyut(w,h){
  const T=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;T[n]=c>>>0}
  const crc=b=>{let c=0xffffffff;for(const x of b)c=T[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0};
  const parca=(tur,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(tur),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([l,td,c])};
  const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=0;
  const ham=Buffer.alloc((w+1)*h,255);for(let y=0;y<h;y++)ham[y*(w+1)]=0;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),parca('IHDR',ih),parca('IDAT',zlib.deflateSync(ham)),parca('IEND',Buffer.alloc(0))]);
}
const govde=p=>p.locator('body').innerText();
const kisa=r=>r.w.olcum.map(x=>x.url.replace(/.*workers.dev/,'')).join(', ')||'(hiç)';
const OFF=d=>({bulundu:true,ad:'Ürün',marka:'Marka',t:1700000000,metin:{tr:d.metinOff,en:d.metinOff}});

async function kur(br,B,opt,d,cfg,{gomuluTut,adres}={}){
  const ctx=await br.newContext({...opt,locale:d.loc});
  const p=await ctx.newPage(),errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_|net::/.test(m.text()))errs.push(m.text())});
  await p.route('**/*',q=>/^http:\/\/localhost:/.test(q.request().url())?q.continue():q.abort());
  const r={ctx,p,errs,tutulan:0};
  if(gomuluTut){   // gömülü barkod verisinin yalnız ilk isteği sonsuza dek bekler (yanıt verilmez); sonrakiler geçer
    let ilk=true;
    await p.route(/barkod_off\.json/,q=>{if(ilk){ilk=false;r.tutulan++;return}return q.continue()});
  }
  r.w=await workerKur(p,cfg);
  await p.goto(B+(adres||'ocr.html'),{waitUntil:'domcontentloaded'});
  await p.waitForLoadState('load').catch(()=>{});
  return r;
}
async function bitir(r,ok,ad){ok(r.errs.length===0,ad+': sayfa hatası: '+r.errs.join(' | '));await r.ctx.close()}
const foto=(d)=>pngBoyut(VERI.boyut[0],VERI.boyut[1]);

// 1+2 yardımcı: fotoğraf ver, (ilk okuma bitince) çerçeveyi sıfırla
async function sifirla(r,d,ad,ok){
  const dg=r.p.getByRole('button',{name:d.tumunu});
  ok(await gorunur(dg,8000),ad+': "'+d.tumunu+'" düğmesi görünmüyor (test önkoşulu)');
  await dg.click();
}

// 2: ilk okuma 500, sıfırlayınca ikinci okuma başarılı → o=s yok
async function ilkHata(br,B,opt,ok,k){
  const d=DIL[k],ad=k.toUpperCase()+' 2 ilk okuma hata';
  const r=await kur(br,B,opt,d,{ocr:{sira:[{durum:500},{ms:300,govde:VERI}]}});
  try{
    await r.p.getByLabel(d.galeri,{exact:true}).setInputFiles({name:'etiket.png',mimeType:'image/png',buffer:foto(d)});
    ok(await bekleKosul(()=>r.w.ocr>=1,10000),ad+': ilk Google isteği gitmedi');
    await bekle(1500);
    ok(r.w.ocr===1,ad+': ilk okuma sırasında '+r.w.ocr+' OCR isteği (1 bekleniyordu)');
    await sifirla(r,d,ad,ok);
    ok(await bekleKosul(()=>r.w.ocr>=2,10000),ad+': önkoşul: çerçeve sıfırlanınca ikinci OCR isteği gitmedi (ocr='+r.w.ocr+')');
    ok(await bekleKosul(async()=>(await r.p.getByPlaceholder(d.metinRe).inputValue()).length>20,10000),ad+': önkoşul: ikinci okumanın metni kutuda yok');
    const n=await yerles(()=>olayS(r).length,4000);
    ok(n===0,ad+': ilk okuma başarısızken '+n+' o=s isteği gitti (0 bekleniyordu): '+kisa(r));
  }finally{await bitir(r,ok,ad)}
}

// 3: Topluluk › "Bu ürün elimde" → kart; o=u ve o=s yok
async function topluluk(br,B,opt,ok,k){
  const d=DIL[k],ad=k.toUpperCase()+' 3 topluluk';
  const r=await kur(br,B,opt,d,{urun:{},off:{},topluluk:{eksik:[{kod:YOK,tur:'gida',sayi:5,s:5,n:5,adet:5,son:Date.now()-86400000}]}},{adres:'ocr.html#topluluk'});
  try{
    const dg=r.p.getByRole('button',{name:d.elimde});
    ok(await gorunur(dg,10000),ad+': "'+d.elimde+'" düğmesi görünmüyor (test önkoşulu: taklit liste okunmadı)');
    await dg.first().click();
    ok(await gorunur(r.p.getByText(d.yokRe),15000),ad+': önkoşul: ürün sonucu/bulunamadı kartı görünmedi. Ekran: '+(await govde(r.p)).replace(/\n+/g,' | ').slice(0,500));
    const n=await yerles(()=>olayU(r).length+olayS(r).length,4000);
    ok(n===0,ad+': topluluktan açılışta '+n+' o=u/o=s isteği gitti: '+kisa(r));
  }finally{await bitir(r,ok,ad)}
}

// 4: kaynaklar ağ hatası → ölçüm yok; /urun 500 + /off içerikli → o=u&s=b
async function agHatasi(br,B,opt,ok,k){
  const d=DIL[k],ad=k.toUpperCase()+' 4 ağ hatası';
  const r=await kur(br,B,opt,d,{urun:{mod:'abort'},off:{mod:'abort'}});
  try{
    await barkodAra(r.p,d,YOK);
    ok(await bekleKosul(()=>r.w.urunGet.length>=1&&r.w.offGet.length>=1,15000),ad+': önkoşul: /urun ve /off istekleri gitmedi');
    await bekle(1500);
    const n=await yerles(()=>olayU(r).length+olayS(r).length,4000);
    ok(n===0,ad+': iki kaynak da hata verirken '+n+' o=u/o=s isteği gitti ("bulunamadı" sayılamaz): '+kisa(r));
  }finally{await bitir(r,ok,ad)}
  const ad2=k.toUpperCase()+' 4b /urun 500, /off içerikli';
  const r2=await kur(br,B,opt,d,{urun:{durum:500},off:{govde:OFF(d)}});
  try{
    await barkodAra(r2.p,d,YOK);
    ok(await gorunur(r2.p.getByText(d.bulundu(YOK)),15000),ad2+': /off içeriği olan ürün görünmedi. Ekran: '+(await govde(r2.p)).replace(/\n+/g,' | ').slice(0,300));
    ok(await bekleKosul(()=>olayU(r2).length>=1,10000),ad2+': o=u gitmedi: '+kisa(r2));
    const n=await yerles(()=>olayU(r2).length);
    ok(n===1,ad2+': '+n+' o=u (1 bekleniyordu)');
    const x=olayU(r2)[0];
    ok(!x||(x.q.get('s')==='b'),ad2+': s='+(x&&x.q.get('s'))+' (b bekleniyordu)');
  }finally{await bitir(r2,ok,ad2)}
}

// 5: gömülü veri hiç yanıtlanmaz → canlı kaynaklarla 6 sn içinde sonuç; ikinci barkod da
async function gomuluTakili(br,B,opt,ok,k){
  const d=DIL[k],ad=k.toUpperCase()+' 5 gömülü veri takılı';
  const r=await kur(br,B,opt,d,{urun:{govde:{bulundu:false}},off:{govde:OFF(d)}},{gomuluTut:true});
  try{
    const K2=ean('869999912346');
    for(const [no,kod] of [[1,YOK],[2,K2]]){
      await barkodAra(r.p,d,kod);
      const bas=Date.now();
      let g=false;
      while(Date.now()-bas<6000){if(await r.p.getByText(d.bulundu(kod)).first().isVisible().catch(()=>false)){g=true;break}await bekle(100)}
      ok(g,ad+': '+no+'. barkod ('+kod+') 6 sn içinde sonuçlanmadı. Ekran: '+(await govde(r.p)).replace(/\n+/g,' | ').slice(0,300));
      if(no===1)ok(r.tutulan>=1,ad+': önkoşul: gömülü veri isteği bekletilmedi (tutulan='+r.tutulan+')');
    }
  }finally{await bitir(r,ok,ad)}
}

async function sirayla(isler,n){
  for(let b=0;b<isler.length;b+=n)await Promise.all(isler.slice(b,b+n).map(f=>f()));
}
module.exports=async({br,B,opt,ok})=>{
  const sar=(ad,f)=>()=>f().catch(e=>ok(false,ad+' beklenmedik hatayla durdu: '+String(e.message).split('\n').slice(0,3).join(' ')));
  const isler=[];
  for(const k of ['tr','en']){
    isler.push(sar(k+' 2',()=>ilkHata(br,B,opt,ok,k)),sar(k+' 3',()=>topluluk(br,B,opt,ok,k)),
      sar(k+' 4',()=>agHatasi(br,B,opt,ok,k)),sar(k+' 5',()=>gomuluTakili(br,B,opt,ok,k)));
  }
  await sirayla(isler,4);
};
