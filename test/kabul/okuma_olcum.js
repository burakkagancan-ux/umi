// Kabul testi: okuma mimarisi ölçümleri C-20 ve C-21 (kullanıcı kararı; istenen davranıştan, koddan önce yazıldı).
//
// 1) Ülke ayrımlı barkod ölçümü (C-20): barkod aranıp sonuçlanınca, ölçüm açıkken Worker'a bir istek gider:
//    POST <Worker>/olcum?o=u&u=<ÜLKE>&s=<b|y>. u: Profilim › Ayarlar › Ülke'deki ISO kodu (TR, GB, US …), ülke seçilmemişse "-".
//    s: b içerik bulundu, y içerik bulunamadı ("henüz veritabanında yok" kartı; adı bilinen ama içeriği olmayan ürün de y).
//    Ürünü tanımlamayan (kısıtlı, mağaza içi 2…) barkod bu olayı GÖNDERMEZ. Sorguda yalnız o, u, s; barkod numarası ve ürün adı yok.
//    Ölçüm Ayarlar'dan kapatılınca (ya da tarayıcıda Global Privacy Control açıkken) o=u ve o=s hiç gitmez.
// 2) Süre ölçümü (C-21): POST <Worker>/olcum?o=s&k=<b|g|c>&z=<0..6>; k: b barkod, g fotoğrafın Google'la okunması (web),
//    c fotoğrafın cihazda okunması (mağaza uygulaması, köprü taklidi). z kovaları ms sınırlarıyla [500,1000,2000,3000,5000,10000]:
//    z=0 <500, 1 500–999, 2 1000–1999, 3 2000–2999, 4 3000–4999, 5 5000–9999, 6 ≥10000. Aynı fotoğrafın çerçeve değişince
//    yeniden okunması yeni süre olayı göndermez. Sorguda yalnız o, k, z.
// Denetimler (barkod_paralel.js d, e, f denetimlerin tamamlayıcısıdır):
//   a) o=u: bulunan/bulunmayan/adlı-içeriksiz/ülkesiz/kısıtlı (kısıtlıda önce kart görünür, sonra yokluk; sonra aynı sayfada
//      normal barkodla olayın canlı olduğu gösterilir)         b) ölçüm kapalı (ve GPC) → hiç yok; aynı adım açıkken istek üretir
//   c) sorgu parametre kümesi tam, barkod/ad yok               g) web fotoğraf: bir o=s&k=g, z=2; çerçeve değişince ikinci yok
//   h) mağaza uygulaması köprüsü: o=s&k=c
// Kullanıcı yolu: Etiket Oku > "Barkod okut" > "Barkod numarası" > "Ara"; Profilim > Ülke / Anonim Kullanım Sayımı (Kapalı);
// fotoğraf: "Galeriden" / "Fotoğraf çek". Worker (inapp-ocr-…workers.dev) p.route ile taklit; köprü yerel_okuma.js gibi.
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const K=require('./_okuma_ortak.js');
const {ac,gorunur,bekle,DIL,YOK,ADLI,KISITLI,workerKur,olayU,olayS,anahtar,ayarla,barkodAra,dosyaVerKamera,bekleKosul,yerles}=K;

const VERI=JSON.parse(fs.readFileSync(path.join(__dirname,'..','veri','foto_sentetik.json'),'utf8')).etiketler.find(k=>k.ad==='tek_sutun_cevreli__duz').vision;
function pngBoyut(w,h){
  const T=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;T[n]=c>>>0}
  const crc=b=>{let c=0xffffffff;for(const x of b)c=T[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0};
  const parca=(tur,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(tur),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([l,td,c])};
  const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=0;
  const ham=Buffer.alloc((w+1)*h,255);for(let y=0;y<h;y++)ham[y*(w+1)]=0;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),parca('IHDR',ih),parca('IDAT',zlib.deflateSync(ham)),parca('IEND',Buffer.alloc(0))]);
}

const govde=p=>p.locator('body').innerText();
const URUN_B=d=>({bulundu:true,dogrulandi:true,metin:d.metinU});   // doğrulanmış içerik: sonuç "bulundu"
const kisa=r=>r.w.olcum.map(x=>x.url.replace(/.*workers.dev/,'')).join(', ')||'(hiç)';

// Bağlam + sayfa + Worker taklidi. Döner {ctx,p,errs,w}
async function kur(br,B,opt,d,cfg,gpc){
  const ctx=await br.newContext({...opt,locale:d.loc});
  if(gpc)await ctx.addInitScript(()=>{Object.defineProperty(navigator,'globalPrivacyControl',{value:true,configurable:true})});
  const {p,errs}=await ac(ctx,B+'ocr.html');
  const w=await workerKur(p,cfg);
  return {ctx,p,errs,w};
}
async function bitir(r,ok,ad){ok(r.errs.length===0,ad+': sayfa hatası: '+r.errs.join(' | '));await r.ctx.close()}

// Bir barkodu arar; sonuç ya da kart görünene dek bekler. bek: 'b' (ürün bulundu), 'y' (bulunamadı kartı), 'k' (kısıtlı kart)
async function ara(r,d,ok,ad,kod,bek){
  await barkodAra(r.p,d,kod);
  const hedef=bek==='b'?r.p.getByText(/E322 ·/):bek==='y'?r.p.getByText(/henüz veritabanında yok|not in the database yet/):r.p.getByText(d.magaza,{exact:true});
  ok(await gorunur(hedef,15000),ad+': beklenen ekran ('+bek+') görünmedi. Ekran: '+(await govde(r.p)).replace(/\n+/g,' | ').slice(0,250));
}

// a + c: tam bir o=u, değerleri beklenen; parametre kümesi tam; barkod numarası/ad yok
async function olcumU(br,B,opt,ok,k,etiket,{ulke,kod,sonuc,u,s,cfg,varsayilan}){
  const d=DIL[k],ad=k.toUpperCase()+' '+etiket;
  const r=await kur(br,B,opt,d,cfg);
  try{
    await ayarla(r.p,d,ok,ad,{ulke});
    if(varsayilan){   // varsayılan, Profilim'de görünen ayarla aynı mı
      await r.p.getByRole('link',{name:d.profil}).first().click();
      ok(await bekleKosul(async()=>await r.p.getByRole('option',{name:varsayilan,selected:true}).count()===1,5000),ad+': Ülke seçicisinde "'+varsayilan+'" seçili görünmüyor');
      await r.p.getByRole('link',{name:d.etiketOku}).first().click();
    }
    await ara(r,d,ok,ad,kod,sonuc);
    ok(await bekleKosul(()=>olayU(r).length>=1,10000),ad+': o=u isteği gitmedi (Worker\'a gelen /olcum istekleri: '+kisa(r)+')');
    const n=await yerles(()=>olayU(r).length);
    ok(n===1,ad+': '+n+' tane o=u isteği gitti (tam 1 bekleniyordu)');
    const x=olayU(r)[0];
    if(x){
      ok(x.q.get('u')===u,ad+': u='+x.q.get('u')+' ('+u+' bekleniyordu)');
      ok(x.q.get('s')===s,ad+': s='+x.q.get('s')+' ('+s+' bekleniyordu)');
      ok(anahtar(x)==='o,s,u',ad+': sorgu parametreleri "'+anahtar(x)+'" (o,s,u bekleniyordu)');
      ok(!x.url.includes(kod.replace(/^0+/,''))&&!/Deneme|Uluda|gazoz|E322|%C3/i.test(decodeURIComponent(x.url)),ad+': istek barkod ya da ürün adı taşıyor: '+x.url);
      ok(!x.govde.includes(kod.replace(/^0+/,'')),ad+': istek gövdesi barkod taşıyor');
    }
  }finally{await bitir(r,ok,ad)}
}

// a: kısıtlı barkod: önce kart görünür, sonra o=u yok; aynı sayfada normal barkod o=u üretir (olay hattı canlı)
async function kisitli(br,B,opt,ok,k){
  const d=DIL[k],ad=k.toUpperCase()+' kısıtlı';
  const r=await kur(br,B,opt,d,{});
  try{
    await ara(r,d,ok,ad,KISITLI,'k');
    const n=await yerles(()=>olayU(r).length,3500);
    ok(n===0,ad+': kısıtlı barkod için '+n+' o=u isteği gitti (0 bekleniyordu): '+kisa(r));
    // canlılık: normal barkod aynı sayfada o=u üretir
    await ara(r,d,ok,ad+' (normal barkod, canlılık)',YOK,'y');
    ok(await bekleKosul(()=>olayU(r).length>=1,10000),ad+': kısıtlıdan sonra normal barkod için de o=u gitmedi (olay hattı kapalı; yokluk iddiası boşuna geçmiş olabilir)');
    const m=await yerles(()=>olayU(r).length);
    ok(m===1,ad+': kısıtlı + normal barkodta toplam '+m+' o=u (1 bekleniyordu)');
  }finally{await bitir(r,ok,ad)}
}

// b: ölçüm kapalı/GPC; aynı adımlar (barkod + web fotoğrafı) açıkken istek üretir, kapalıyken üretmez
async function kapaliAdim(br,B,opt,ok,k,etiket,{kapali,gpc}){
  const d=DIL[k],ad=k.toUpperCase()+' '+etiket;
  const r=await kur(br,B,opt,d,{urun:{govde:URUN_B(d)},ocr:{ms:400,govde:{text:d.metinFoto}}},gpc);
  try{
    await ayarla(r.p,d,ok,ad,{olcumKapali:kapali});
    await ara(r,d,ok,ad,YOK,'b');
    await r.p.getByLabel(d.galeri,{exact:true}).setInputFiles({name:'etiket.png',mimeType:'image/png',buffer:K.png()});
    ok(await gorunur(r.p.getByText(d.tamam),15000),ad+': fotoğraf okuması tamamlanmadı (adım çalışmadı)');
    if(kapali||gpc){
      const n=await yerles(()=>olayU(r).length+olayS(r).length,4000);
      ok(n===0,ad+': ölçüm kapalıyken '+n+' o=u/o=s isteği gitti: '+kisa(r));
    }else{
      ok(await bekleKosul(()=>olayU(r).length>=1&&olayS(r).some(x=>x.q.get('k')==='b')&&olayS(r).some(x=>x.q.get('k')==='g'),10000),
        ad+': ölçüm açıkken aynı adımlar o=u, o=s&k=b, o=s&k=g üretmedi (kapalı denetiminin önkoşulu): '+kisa(r));
    }
  }finally{await bitir(r,ok,ad)}
}

// g: web fotoğrafı, Google taklidi 1200 ms → tek o=s&k=g, z=2; çerçeve değişince yeniden okuma yeni olay göndermez
async function foto(br,B,opt,ok,k,cerceve){
  const d=DIL[k],ad=k.toUpperCase()+' g web fotoğraf';
  const govdeOcr=cerceve?VERI:{text:d.metinFoto};
  const r=await kur(br,B,opt,d,{ocr:{ms:1200,govde:govdeOcr}});
  try{
    const buf=cerceve?pngBoyut(VERI.boyut[0],VERI.boyut[1]):K.png();
    const bas=Date.now();
    await r.p.getByLabel(d.galeri,{exact:true}).setInputFiles({name:'etiket.png',mimeType:'image/png',buffer:buf});
    ok(await gorunur(r.p.getByText(d.tamam),15000),ad+': okuma tamamlanmadı');
    const sure=Date.now()-bas;
    ok(await bekleKosul(()=>olayS(r).length>=1,10000),ad+': o=s isteği gitmedi ('+kisa(r)+')');
    let n=await yerles(()=>olayS(r).length);
    ok(n===1,ad+': '+n+' tane o=s isteği (1 bekleniyordu)');
    const x=olayS(r)[0];
    if(x){
      ok(x.q.get('k')==='g',ad+': k='+x.q.get('k')+' (g bekleniyordu)');
      const z=+x.q.get('z'),kv=K.kova(sure);
      ok(z>=2,ad+': z='+z+' (1200 ms\'lik okuma için en az 2 bekleniyordu)');
      ok(z<=kv,ad+': z='+z+', testin ölçtüğü '+sure+' ms için kova '+kv+' (z ≤ kova bekleniyordu: test penceresi uygulamanınkini kapsar)');
      ok(anahtar(x)==='k,o,z',ad+': sorgu parametreleri "'+anahtar(x)+'" (k,o,z bekleniyordu)');
    }
    ok(r.w.ocr===1,ad+': Google okuması '+r.w.ocr+' kez gitti (1 bekleniyordu)');
    if(cerceve){
      // Gerçek yeniden okuma: "Tümünü seç" (EN "Select all") çerçeveyi sıfırlar ve fotoğraf yeniden okunur
      const dg=r.p.getByRole('button',{name:d.tumunu});
      ok(await gorunur(dg,5000),ad+': çerçeve düğmesi ("'+d.tumunu+'") yok (test önkoşulu)');
      await dg.click();
      ok(await bekleKosul(()=>r.w.ocr>=2,8000),ad+': önkoşul: çerçeve sıfırlanınca ikinci Google okuması gitmedi (ocr='+r.w.ocr+')');
      await bekle(2500);   // ikinci okuma (1200 ms) bitsin
      n=await yerles(()=>olayS(r).length);
      ok(n===1,ad+': yeniden okumadan sonra o=s sayısı '+n+' oldu (1 kalmalıydı)');
    }
  }finally{await bitir(r,ok,ad)}
}

// h: mağaza uygulaması: köprü (Capacitor.Plugins.YerelOku) güvenli cihaz okuması → o=s&k=c; Worker'a OCR gitmez
async function cihaz(br,B,opt,ok,k){
  const d=DIL[k],ad=k.toUpperCase()+' h cihaz okuması';
  const ctx=await br.newContext({...opt,locale:d.loc});
  await ctx.addInitScript(cfg=>{
    window.Capacitor={isNativePlatform:()=>true,Plugins:{YerelOku:{
      metinOku:async()=>{await new Promise(r=>setTimeout(r,1200));return {text:cfg.text,guven:0.95,kutu_surum:1,kutu:[],boyut:[1,1]}},
      barkodOku:async()=>({kodlar:[]}),
    }}};
  },{text:k==='tr'?'Su, şeker, buğday unu, süt tozu':'Water, sugar, wheat flour, milk powder'});
  const {p,errs}=await ac(ctx,B+'ocr.html');
  const w=await workerKur(p,{});
  const r={ctx,p,errs,w};
  try{
    const bas=Date.now();
    await dosyaVerKamera(p,p.getByText(d.foto,{exact:true}));
    ok(await bekleKosul(async()=>/Alerjenler|Allergens|Katkı maddesi|Additive/.test(await govde(p)),15000),ad+': analiz sonucu görünmedi');
    const sure=Date.now()-bas;
    ok(await bekleKosul(()=>olayS(r).length>=1,10000),ad+': o=s isteği gitmedi ('+kisa(r)+')');
    const n=await yerles(()=>olayS(r).length);
    ok(n===1,ad+': '+n+' tane o=s isteği (1 bekleniyordu)');
    const x=olayS(r)[0];
    if(x){
      ok(x.q.get('k')==='c',ad+': k='+x.q.get('k')+' (c bekleniyordu)');
      ok(/^[0-6]$/.test(x.q.get('z')||''),ad+': z='+x.q.get('z')+' (0..6 bekleniyordu)');
      const z=+x.q.get('z'),kv=K.kova(sure);
      ok(z>=2,ad+': z='+z+' (1200 ms\'lik cihaz okuması için en az 2 bekleniyordu)');
      ok(z<=kv,ad+': z='+z+', testin ölçtüğü '+sure+' ms için kova '+kv+' (z ≤ kova bekleniyordu: test penceresi uygulamanınkini kapsar)');
      ok(anahtar(x)==='k,o,z',ad+': sorgu parametreleri "'+anahtar(x)+'" (k,o,z bekleniyordu)');
    }
    ok(w.ocr===0,ad+': güvenli cihaz okumasında Worker\'a '+w.ocr+' OCR isteği gitti');
  }finally{await bitir(r,ok,ad)}
}

module.exports=async({br,B,opt,ok})=>{
  const BUL=k=>({urun:{govde:URUN_B(DIL[k])}});
  const is=[
    // a + c (TR): bulundu, bulunamadı, ülkesiz, adı bilinen/içeriksiz
    ()=>olcumU(br,B,opt,ok,'tr','a bulundu TR',{ulke:'TR',kod:YOK,sonuc:'b',u:'TR',s:'b',cfg:BUL('tr')}),
    ()=>olcumU(br,B,opt,ok,'tr','a bulunamadı GB',{ulke:'GB',kod:YOK,sonuc:'y',u:'GB',s:'y',cfg:{}}),
    // Türkçe arayüzde ülke hiç seçilmemişse varsayılan TR'dir (Ülke seçicisinde "Türkiye" seçili görünür); "-" yalnız
    // kullanıcı "Seçilmedi"yi seçince ya da İngilizce arayüzde hiç dokunulmamışken olur (B-05, kullanıcı kararı)
    ()=>olcumU(br,B,opt,ok,'tr','a ülke "Seçilmedi" seçildi',{ulke:'YOK',kod:YOK,sonuc:'y',u:'-',s:'y',cfg:{}}),
    ()=>olcumU(br,B,opt,ok,'tr','a ülkeye dokunulmadı (varsayılan TR)',{ulke:null,kod:YOK,sonuc:'y',u:'TR',s:'y',cfg:{},varsayilan:'Türkiye'}),
    ()=>olcumU(br,B,opt,ok,'en','a ülkeye dokunulmadı (EN, ülke yok)',{ulke:null,kod:YOK,sonuc:'y',u:'-',s:'y',cfg:{}}),
    ()=>olcumU(br,B,opt,ok,'tr','a adlı ama içeriksiz',{ulke:'US',kod:ADLI,sonuc:'y',u:'US',s:'y',cfg:{}}),
    // a + c (EN)
    ()=>olcumU(br,B,opt,ok,'en','a bulundu US',{ulke:'US',kod:YOK,sonuc:'b',u:'US',s:'b',cfg:BUL('en')}),
    ()=>olcumU(br,B,opt,ok,'en','a bulunamadı GB',{ulke:'GB',kod:YOK,sonuc:'y',u:'GB',s:'y',cfg:{}}),
    ()=>kisitli(br,B,opt,ok,'tr'),()=>kisitli(br,B,opt,ok,'en'),
    // b
    ()=>kapaliAdim(br,B,opt,ok,'tr','b ölçüm açık',{}),
    ()=>kapaliAdim(br,B,opt,ok,'tr','b ölçüm kapalı',{kapali:true}),
    ()=>kapaliAdim(br,B,opt,ok,'en','b ölçüm açık',{}),
    ()=>kapaliAdim(br,B,opt,ok,'en','b ölçüm kapalı',{kapali:true}),
    ()=>kapaliAdim(br,B,opt,ok,'tr','b GPC açık',{gpc:true}),
    // g
    ()=>foto(br,B,opt,ok,'tr',true),()=>foto(br,B,opt,ok,'en',true),
    // h
    ()=>cihaz(br,B,opt,ok,'tr'),()=>cihaz(br,B,opt,ok,'en'),
  ];
  // Tek tarayıcıda hepsi aynı anda açılınca yük altında sayfalar geç çiziliyordu: en çok 4'lük partiler
  for(let b=0;b<is.length;b+=4)await Promise.all(is.slice(b,b+4).map((f,n)=>f().catch(e=>ok(false,'senaryo '+(b+n+1)+' beklenmedik hatayla durdu (öğe bulunamadı olabilir): '+String(e.message).split('\n').slice(0,3).join(' ')))));
};
