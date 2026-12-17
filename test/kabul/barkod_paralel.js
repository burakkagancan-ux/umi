// Kabul testi: barkod kaynakları aynı anda sorulur (C-21; kullanıcı kararı, istenen davranıştan, koddan önce yazıldı).
// Barkod aranırken ağ kaynakları (Worker'da kendi veritabanımız GET /urun/<kod>, canlı Open Food Facts GET /off/<kod>) sırayla
// değil aynı anda sorulur: ikisi D ms gecikmeyle yanıtlayınca ve gömülü veride barkod yokken sonuç (bulundu ya da bulunamadı
// kartı) yaklaşık D ms sonra görünür, 2·D değil. Öncelik korunur: /urun doğrulanmış içerik döndürüyorsa /off daha önce farklı
// içerikle yanıtlasa da ekranda /urun'un içeriği görünür. Gömülü veride içeriği olan barkodda canlı /off hiç sorulmaz.
// Bütün kaynaklar yanıtlamadan "bulunamadı" kartı gösterilmez.
// Denetimler (TR ve EN):
//   d) /urun ve /off 1500 ms gecikmeli, barkod gömülü veride yok → /off isteği /urun'un yanıtını beklemeden çıkar (iki istek
//      arası < 700 ms; sıralıda ≥ 1500; duvar saati üst sınırı yok, paralel koşuda kararsız: testler.md), sonuç 1400 ms'den önce
//      görünmez; o=s&k=b, z ≥ 2 ve testin ölçtüğü süreden hesaplanan kovadan büyük değil (2 ≤ z ≤ kova(ölçülen); test penceresi uygulamanınkini kapsar); ikisine de tam 1 istek gider
//   e) /off 100 ms'de farklı içerikle (E330), /urun 1200 ms'de doğrulanmış içerikle (E322) → ekranda E322 (/urun'unki), E330 yok,
//      "henüz veritabanında yok" kartı hiç görünmez
//   f) gömülü veride içerikli barkod (8699118059905, data/barkod_off.json) → sonuç görünür, /off isteği yok
// /urun yanıtı {bulundu:true,dogrulandi:true,metin:"…"}; /off yanıtı {bulundu:true,ad,marka,metin:{dil:"…"}} (04.11.2026'daki
// kabul testleri ve tarayıcıda kara kutu olarak denenerek bulundu; kod okunmadı). Sonuçta "E322 · Lesitinler" / "E330 · Sitrik asit".
// Kullanıcı yolu: Etiket Oku > "Barkod okut" > "Barkod numarası" > "Ara".
const K=require('./_okuma_ortak.js');
const {ac,gorunur,bekle,DIL,YOK,GOMULU,workerKur,olayS,anahtar,barkodAra,bekleKosul,yerles}=K;

const govde=p=>p.locator('body').innerText();
const OFF=d=>({bulundu:true,ad:'Ürün',marka:'Marka',t:1700000000,metin:{tr:d.metinOff,en:d.metinOff}});

async function kur(br,B,opt,d,cfg){
  const ctx=await br.newContext({...opt,locale:d.loc});
  const {p,errs}=await ac(ctx,B+'ocr.html');
  const w=await workerKur(p,cfg);
  return {ctx,p,errs,w};
}
async function bitir(r,ok,ad){ok(r.errs.length===0,ad+': sayfa hatası: '+r.errs.join(' | '));await r.ctx.close()}

// d
async function d_sure(br,B,opt,ok,k){
  const d=DIL[k],ad=k.toUpperCase()+' d süre';
  const r=await kur(br,B,opt,d,{urun:{ms:1500},off:{ms:1500}});
  try{
    await r.p.getByRole('button',{name:d.barkod}).click();
    await r.p.getByLabel(d.elle).first().fill(YOK);
    const bas=Date.now();
    await r.p.getByRole('button',{name:d.ara,exact:true}).click();
    const kart=r.p.getByText(d.yok,{exact:true});
    let sure=-1;
    while(Date.now()-bas<8000){if(await kart.first().isVisible().catch(()=>false)){sure=Date.now()-bas;break}await bekle(40)}
    ok(sure>=0,ad+': "bulunamadı" kartı 8 sn içinde görünmedi');
    ok(sure<0||sure>=1400,ad+': sonuç '+sure+' ms\'de göründü: yanıtlar (1500 ms) gelmeden "bulunamadı" gösterilmiş');
    // Yapı: /off isteği /urun'un yanıtını (1500 ms) beklemeden çıkar. Duvar saati üst sınırı yok (paralel koşuda kararsız).
    const ara=r.w.urunGet.length&&r.w.offGet.length?Math.abs(r.w.offGet[0]-r.w.urunGet[0]):-1;
    ok(ara>=0&&ara<700,ad+': /urun ve /off istekleri arasında '+ara+' ms var (aynı anda < 700; sıralıda ≥ 1500)');
    ok(r.w.urunGet.length===1,ad+': /urun\'a '+r.w.urunGet.length+' istek gitti (1 bekleniyordu)');
    ok(r.w.offGet.length===1,ad+': /off\'a '+r.w.offGet.length+' istek gitti (1 bekleniyordu)');
    ok(await bekleKosul(()=>olayS(r).length>=1,10000),ad+': o=s isteği gitmedi: '+(r.w.olcum.map(x=>x.url.replace(/.*workers.dev/,'')).join(', ')||'(hiç)'));
    const n=await yerles(()=>olayS(r).length);
    ok(n===1,ad+': '+n+' tane o=s isteği (1 bekleniyordu)');
    const x=olayS(r)[0];
    if(x){
      ok(x.q.get('k')==='b',ad+': k='+x.q.get('k')+' (b bekleniyordu)');
      const z=+x.q.get('z'),kv=K.kova(sure);
      ok(z>=2,ad+': z='+z+' (1500 ms\'lik bekleme için en az 2 bekleniyordu)');
      ok(sure>=0&&z<=kv,ad+': z='+z+', testin ölçtüğü '+sure+' ms için kova '+kv+' (z ≤ kova bekleniyordu: test penceresi uygulamanınkini kapsar)');
      ok(anahtar(x)==='k,o,z',ad+': sorgu parametreleri "'+anahtar(x)+'" (k,o,z bekleniyordu)');
    }
  }finally{await bitir(r,ok,ad)}
}

// e
async function e_oncelik(br,B,opt,ok,k){
  const d=DIL[k],ad=k.toUpperCase()+' e öncelik';
  const r=await kur(br,B,opt,d,{urun:{ms:1200,govde:{bulundu:true,dogrulandi:true,metin:d.metinU}},off:{ms:100,govde:OFF(d)}});
  try{
    await r.p.getByRole('button',{name:d.barkod}).click();
    await r.p.getByLabel(d.elle).first().fill(YOK);
    await r.p.getByRole('button',{name:d.ara,exact:true}).click();
    // /urun yanıtı gelene dek (≈1,2 sn) ve sonrasında 50 ms aralıkla yoklanır: "bulunamadı" kartı hiç görülmemeli
    let yokGordu=false,e322=false;const son=Date.now()+10000;
    while(Date.now()<son){
      const t=await govde(r.p);
      if(t.includes(d.yok))yokGordu=true;
      if(/E322 ·/.test(t)){e322=true;break}
      await bekle(50);
    }
    ok(e322,ad+': /urun\'un doğrulanmış içeriği (E322) görünmedi. Ekran: '+(await govde(r.p)).replace(/\n+/g,' | ').slice(0,250));
    await bekle(800);
    const t=await govde(r.p);
    ok(!yokGordu&&!t.includes(d.yok),ad+': arada "'+d.yok+'" kartı göründü');
    ok(/E322 ·/.test(t),ad+': sonuç yerleştikten sonra E322 yok');
    ok(!/E330 ·/.test(t),ad+': /off\'un içeriği (E330) ekranda kaldı; /urun öncelikli olmalıydı');
    ok(r.w.urunGet.length===1&&r.w.offGet.length===1,ad+': /urun '+r.w.urunGet.length+', /off '+r.w.offGet.length+' istek (her biri 1 bekleniyordu)');
  }finally{await bitir(r,ok,ad)}
}

// f
async function f_gomulu(br,B,opt,ok,k){
  const d=DIL[k],ad=k.toUpperCase()+' f gömülü veri';
  const r=await kur(br,B,opt,d,{urun:{govde:{bulundu:false}},off:{govde:OFF(d)}});
  try{
    await barkodAra(r.p,d,GOMULU);
    ok(await gorunur(r.p.getByText(d.bulundu(GOMULU)),15000),ad+': gömülü veriden ürün bulundu iletisi görünmedi (test önkoşulu). Ekran: '+(await govde(r.p)).replace(/\n+/g,' | ').slice(0,250));
    await bekle(1500);
    const n=await yerles(()=>r.w.offGet.length);
    ok(n===0,ad+': gömülü içerikli barkod için canlı /off\'a '+n+' istek gitti (0 bekleniyordu)');
  }finally{await bitir(r,ok,ad)}
}

module.exports=async({br,B,opt,ok})=>{
  await Promise.all([
    d_sure(br,B,opt,ok,'tr'),d_sure(br,B,opt,ok,'en'),
    e_oncelik(br,B,opt,ok,'tr'),e_oncelik(br,B,opt,ok,'en'),
    f_gomulu(br,B,opt,ok,'tr'),f_gomulu(br,B,opt,ok,'en'),
  ].map((pr,i)=>pr.catch(e=>ok(false,'senaryo '+(i+1)+' beklenmedik hatayla durdu (öğe bulunamadı olabilir): '+String(e.message).split('\n').slice(0,3).join(' ')))));
};
