// Kabul testi: barkod ARANAMADIĞINDA "veritabanında yok" denmez (sınayan ajan, kod görülmeden, yalnız istenen davranıştan).
// Ağ kaynakları: Worker'da GET /urun/<kod> ve GET /off/<kod>. Kaynak "yanıt veremedi": HTTP hata yanıtı, ağ hatası ya da
// 3,5 sn içinde yanıt yok. Ölçütler (Etiket Oku, TR ve EN):
//  S1. İçerik bulunamadı ve en az bir kaynak yanıt veremedi (a /off 503, b /urun 500, c /off ağ hatası, d /off yanıtsız) →
//      "aranamadı" kartı (başlık, metin, "Barkod: <kod>", üç düğme), durum satırı; "veritabanında yok" / "bulunamadı" /
//      "… kez arandı" yok; POST /aranan hiç gitmez.
//  S2. "Yeniden dene" aynı barkodu yeniden arar: a ürün bulunur; b hiçbiri bulmaz → olağan "yok" kartı, /aranan 1;
//      c yine yanıt yok → "aranamadı", /aranan 0; d arama sürerken ikinci basış yeni istek çıkarmaz.
//  S3. Bir kaynak yanıt veremedi, öteki içerikli ürünü buldu → olağan sonuç.
//  S4. (değişmeyen) Bütün kaynaklar yanıtladı, hiçbiri bulmadı → "yok" kartı, /aranan 1.
//  S5. 390x844 ve 320x568'de "Yeniden dene" kaydırmadan görünür (alt menünün altında da kalmaz).
//  S6. Sayfa hatası yok; sunucunun ham hata metni ekranda görünmez.
const {ac,gorunur,yerlesince,bekle,CORS,DIL:OD,YOK,barkodAra,bekleKosul,yerles}=require('./_okuma_ortak.js');

const KOD=YOK;   // gömülü veride yok
const DIL={
  tr:{...OD.tr,
    baslik:'Şu an aranamadı',
    metin:'Ürün veritabanına ulaşılamadı. Bu, ürünün veritabanında olmadığı anlamına gelmez. Yeniden deneyin ya da içerik listesinin fotoğrafını çekin.',
    kod:'Barkod: '+KOD,tekrar:'Yeniden dene',kamera:'İçerik listesini fotoğrafla',yukle:'Galeriden ya da dosyadan fotoğraf yükle',
    durum:KOD+' şu an aranamadı. Yeniden deneyin ya da içerik listesinin fotoğrafını çekin.',
    bulunamadi:KOD+' bulunamadı.',urunDurum:'Ürün bulundu ('+KOD+'). İçerik veritabanından alındı.',
    icerik:'İçindekiler: Buğday unu, süt tozu, emülgatör (E322).'},
  en:{...OD.en,
    baslik:'Couldn\'t search right now',
    metin:'The product database couldn\'t be reached. This doesn\'t mean the product is missing. Try again, or take a photo of the ingredient list.',
    kod:'Barcode: '+KOD,tekrar:'Try again',kamera:'Photograph the ingredient list',yukle:'Upload a photo from gallery or file',
    durum:'Couldn\'t search for '+KOD+' right now. Try again or take a photo of the ingredient list.',
    bulunamadi:KOD+' not found.',urunDurum:'Product found ('+KOD+'). Ingredients taken from the database.',
    icerik:'Ingredients: wheat flour, milk powder, emulsifier (E322).'},
};
const HAM=['Ürün veritabanına şu an ulaşılamıyor','off_hata','TypeError','Failed to fetch','sunucu_ham_hata'];
const ARANDI=/kez arandı|has been searched|searched \d+ times/i;

// Kaynak yanıtları
const YOKY={govde:{bulundu:false}};
const OFF503={durum:503,govde:{error:'Ürün veritabanına şu an ulaşılamıyor. Biraz sonra yeniden deneyin.',kod:'off_hata'}};
const H500={durum:500,govde:{error:'sunucu_ham_hata'}};
const KOPUK={mod:'abort'};
const ASILI={mod:'asili'};   // hiç yanıt verilmez
const urun=(d,k)=>({govde:{bulundu:true,dogrulandi:true,tur:'gida',dil:k,metin:d.icerik}});
const offUrun=d=>({govde:{bulundu:true,ad:'Ürün',marka:'Marka',t:1700000000,metin:{tr:d.icerik,en:d.icerik}}});

// Worker taklidi. plan.urun / plan.off: yanıt dizisi (n. isteğe n. yanıt; sonrakiler son yanıt). r.urun / r.off: istenen
// yollar; r.biten: yanıtı verilen (ya da kesilen) istek sayısı; r.aranan: POST /aranan sayısı
async function taklit(p,plan){
  const r={urun:[],off:[],aranan:0,biten:0};
  await p.route(/inapp-ocr-[^/]*\.workers\.dev/,async q=>{
    const rq=q.request(),m=rq.method(),yol=new URL(rq.url()).pathname;
    const ver=(st,o)=>q.fulfill({status:st,contentType:'application/json',headers:CORS,body:JSON.stringify(o)}).catch(()=>{});
    if(m==='OPTIONS')return q.fulfill({status:204,headers:CORS}).catch(()=>{});
    const k=m==='GET'&&(yol.match(/^\/(urun|off)\//)||[])[1];
    if(k){
      r[k].push(yol);
      const c=plan[k][Math.min(r[k].length,plan[k].length)-1];
      if(c.mod==='asili')return;
      if(c.ms)await bekle(c.ms);
      if(c.mod==='abort')await q.abort().catch(()=>{});else await ver(c.durum||200,c.govde);
      r.biten++;return;
    }
    if(m==='POST'&&/^\/aranan\/?$/.test(yol)){r.aranan++;return ver(200,{ok:true,sayi:7})}
    if(m==='GET')return ver(200,{});
    return ver(200,{ok:true});
  });
  return r;
}

const govde=p=>p.locator('body').innerText();
const ozet=async p=>(await govde(p)).replace(/\n+/g,' | ').slice(0,300);
const baslik=(p,d)=>p.getByText(d.baslik,{exact:true});
const tekrarDg=(p,d)=>p.getByRole('button',{name:d.tekrar,exact:true});
const durumSatiri=(p,metin)=>p.getByRole('status').filter({hasText:metin});
const gorunurMu=async loc=>{for(let i=0,n=await loc.count();i<n;i++)if(await loc.nth(i).isVisible())return true;return false};
// Arama bir sonuca varana dek bekler: "aranamadı" kartı, "yok" kartı ya da ürün durum satırı. Döner: 'aranamadi'|'yok'|'urun'|''
async function sonuc(p,d,ms){
  let s='';
  await bekleKosul(async()=>{
    if(await gorunurMu(baslik(p,d)))s='aranamadi';
    else if(await gorunurMu(p.getByText(d.yok,{exact:true})))s='yok';
    else if(await gorunurMu(p.getByText(d.urunDurum)))s='urun';
    return !!s;
  },ms||12000);
  return s;
}
const sayi=(oku)=>yerles(oku,3000);

async function ac_(br,B,opt,k,plan,boyut){
  const d=DIL[k],ctx=await br.newContext({...opt,locale:d.loc,...(boyut?{viewport:boyut}:{})});
  const {p,errs}=await ac(ctx,B+'ocr.html');
  const w=await taklit(p,plan);
  return {ctx,p,errs,w,d};
}

// "aranamadı" kartının bütün parçaları (S1, S2c). Başlık yoksa parça denetimleri de düşer (kart yok demektir)
async function kartDenetle(r,ok,ad,ms){
  const {p,d}=r;
  const var_=await gorunur(baslik(p,d),ms||8000);
  ok(var_,ad+': "'+d.baslik+'" kartı çıkmadı. Ekran: '+await ozet(p));
  const parca=async(loc,ne)=>ok(var_&&await gorunur(loc,3000),ad+': aranamadı kartında '+ne+' yok'+(var_?'':' (kart hiç çıkmadı)'));
  await parca(p.getByText(d.metin,{exact:true}),'açıklama metni');
  await parca(p.getByText(d.kod,{exact:true}),'"'+d.kod+'" satırı');
  await parca(tekrarDg(p,d),'"'+d.tekrar+'" düğmesi');
  await parca(p.getByRole('button',{name:d.kamera}),'"'+d.kamera+'" düğmesi');
  await parca(p.getByText(d.yukle,{exact:true}),'"'+d.yukle+'" düğmesi');
  ok(await gorunur(durumSatiri(p,d.durum),var_?5000:1000),ad+': durum satırı (role=status) "'+d.durum+'" yok');
}
// Olumsuz denetimler: arama bitmiş ekranda
async function yokDenetle(r,ok,ad){
  const {p,d,w}=r;
  const t=await yerlesince(()=>govde(p),6000);
  ok(!t.includes(d.yok),ad+': aranamayan ürüne "'+d.yok+'" deniyor');
  ok(!t.includes(d.bulunamadi),ad+': "'+d.bulunamadi+'" görünüyor');
  ok(!ARANDI.test(t),ad+': "… kez arandı" satırı görünüyor');
  const n=await sayi(()=>w.aranan);
  ok(n===0,ad+': POST /aranan '+n+' kez gitti (0 bekleniyordu: ürün aranamadı, eksik diye bildirilemez)');
}
async function hamDenetle(r,ok,ad){
  const t=await govde(r.p);
  const g=HAM.filter(x=>t.includes(x));
  ok(!g.length,ad+': S6 sunucunun ham hata metni ekranda: '+g.join(', '));
}

// S1
async function s1(r,ok,ad){
  const {p,d,w}=r;
  await barkodAra(p,d,KOD);
  const bas=Date.now();
  const s=await sonuc(p,d,8000);
  ok(!!s,ad+': aramadan 8 sn sonra hiçbir sonuç kartı yok (geçen '+(Date.now()-bas)+' ms). Ekran: '+await ozet(p));
  await kartDenetle(r,ok,ad,500);
  await yokDenetle(r,ok,ad);
  ok(w.urun.length>=1&&w.off.length>=1,ad+' (kurulum): kaynaklar sorulmadı (/urun '+w.urun.length+', /off '+w.off.length+')');
  await hamDenetle(r,ok,ad);
}

// S2 ortak başlangıcı: ilk arama yanıt alamaz, "Yeniden dene" görünür
async function ilkArama(r,ok,ad){
  const {p,d}=r;
  await barkodAra(p,d,KOD);
  const s=await sonuc(p,d);
  const var_=s==='aranamadi'&&await gorunur(tekrarDg(p,d),3000);
  ok(var_,ad+': ilk arama sonrası "'+d.baslik+'" kartında "'+d.tekrar+'" düğmesi yok (yeniden deneme sınanamadı). Ekran: '+await ozet(p));
  return var_;
}
// Yeniden denemeden sonra iki kaynağa da yeni GET gitti, yanıtlandı; aynı barkod soruldu
async function yenidenBekle(r,ok,ad){
  const {w}=r;
  ok(await bekleKosul(()=>w.urun.length>=2&&w.off.length>=2,8000),ad+': "Yeniden dene" sonrası kaynaklara yeni istek gitmedi (/urun '+w.urun.length+', /off '+w.off.length+'; her biri 2 bekleniyordu)');
  ok(await bekleKosul(()=>w.biten>=4,8000),ad+' (kurulum): yeniden deneme yanıtları tamamlanmadı ('+w.biten+'/4)');
  ok(w.urun.concat(w.off).every(y=>y.endsWith('/'+KOD)),ad+': yeniden denemede başka barkod soruldu: '+w.urun.concat(w.off).join(', '));
}
// Ürün sonucu görünür, "aranamadı" kartı yok
async function urunDenetle(r,ok,ad){
  const {p,d,w}=r;
  ok(await gorunur(durumSatiri(p,d.urunDurum),10000),ad+': durum satırında "'+d.urunDurum+'" yok. Ekran: '+await ozet(p));
  ok(await gorunur(p.getByText(/E322 ·/),8000),ad+': ürünün içeriği (E322) sonuçta görünmüyor');
  const t=await yerlesince(()=>govde(p),6000);
  ok(!t.includes(d.baslik)&&!t.includes(d.metin),ad+': ürün bulunduğu hâlde "aranamadı" kartı ekranda');
  ok(!t.includes(d.yok),ad+': ürün bulunduğu hâlde "'+d.yok+'" kartı ekranda');
  const n=await sayi(()=>w.aranan);
  ok(n===0,ad+': ürün bulunduğu hâlde POST /aranan '+n+' kez gitti');
}

async function s2a(r,ok,ad){
  if(!await ilkArama(r,ok,ad))return;
  await tekrarDg(r.p,r.d).first().click();
  await yenidenBekle(r,ok,ad);
  await urunDenetle(r,ok,ad);
}
async function s2b(r,ok,ad){
  const {p,d,w}=r;
  if(!await ilkArama(r,ok,ad))return;
  await tekrarDg(p,d).first().click();
  await yenidenBekle(r,ok,ad);
  ok(await gorunur(p.getByText(d.yok,{exact:true}),8000),ad+': kaynaklar "bulunamadı" dedi ama "'+d.yok+'" kartı çıkmadı. Ekran: '+await ozet(p));
  const t=await yerlesince(()=>govde(p),6000);
  ok(!t.includes(d.baslik),ad+': "yok" kartının yanında "aranamadı" yazısı duruyor');
  ok(await bekleKosul(()=>w.aranan>=1,8000),ad+': POST /aranan gitmedi (1 bekleniyordu)');
  const n=await sayi(()=>w.aranan);
  ok(n===1,ad+': POST /aranan '+n+' kez gitti (tam 1 bekleniyordu)');
}
async function s2c(r,ok,ad){
  if(!await ilkArama(r,ok,ad))return;
  await tekrarDg(r.p,r.d).first().click();
  await yenidenBekle(r,ok,ad);
  await yerlesince(()=>govde(r.p),6000);
  await kartDenetle(r,ok,ad);
  await yokDenetle(r,ok,ad);
  await hamDenetle(r,ok,ad);
}
async function s2d(r,ok,ad){
  const {p,d,w}=r;
  if(!await ilkArama(r,ok,ad))return;
  const dg=tekrarDg(p,d).first();
  await dg.click();
  // Hemen ardından ve istekler yoldayken ikinci basış; düğme devre dışı ya da kaybolmuş olabilir (ikisi de kabul)
  await dg.click({timeout:200}).catch(()=>{});
  await bekleKosul(()=>w.urun.length>=2&&w.off.length>=2,5000);
  await dg.click({timeout:200}).catch(()=>{});
  ok(w.biten===2,ad+' (kurulum): ikinci basışlar arama sürerken yapılamadı ('+w.biten+' yanıt tamamlanmış)');
  ok(await gorunur(durumSatiri(p,d.urunDurum),10000),ad+': yeniden denemenin ürün sonucu görünmedi');
  const u=await sayi(()=>w.urun.length),o=await sayi(()=>w.off.length);
  ok(u===2,ad+': yeniden denemede /urun\'a '+(u-1)+' GET gitti (tam 1 bekleniyordu)');
  ok(o===2,ad+': yeniden denemede /off\'a '+(o-1)+' GET gitti (tam 1 bekleniyordu)');
}
async function s3(r,ok,ad){
  await barkodAra(r.p,r.d,KOD);
  await urunDenetle(r,ok,ad);
  await hamDenetle(r,ok,ad);
}
async function s4(r,ok,ad){
  const {p,d,w}=r;
  await barkodAra(p,d,KOD);
  ok(await gorunur(p.getByText(d.yok,{exact:true}),12000),ad+': "'+d.yok+'" kartı çıkmadı. Ekran: '+await ozet(p));
  ok(await bekleKosul(()=>w.aranan>=1,8000),ad+': POST /aranan gitmedi');
  const n=await sayi(()=>w.aranan);
  ok(n===1,ad+': POST /aranan '+n+' kez gitti (tam 1 bekleniyordu)');
  const t=await yerlesince(()=>govde(p),6000);
  ok(!t.includes(d.baslik)&&!t.includes(d.metin),ad+': bütün kaynaklar yanıtladığı hâlde "aranamadı" yazısı görünüyor');
}
// S5: hiçbir kaydırma yaptırmadan düğmenin dikdörtgeni
async function s5(r,ok,ad){
  const {p,d}=r;
  await barkodAra(p,d,KOD);
  await sonuc(p,d);
  const dg=tekrarDg(p,d);
  if(!await gorunur(baslik(p,d),500)||!await gorunur(dg,3000)){ok(false,ad+': "aranamadı" kartı / "'+d.tekrar+'" düğmesi yok, konum ölçülemedi');return}
  const olc=async()=>JSON.stringify(await dg.first().boundingBox());
  const b=JSON.parse(await yerlesince(olc,6000,400)),v=p.viewportSize();
  ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=v.width+0.5&&b.y+b.height<=v.height+0.5,ad+': "'+d.tekrar+'" kaydırmadan görünmüyor: '+JSON.stringify(b)+', ekran '+v.width+'x'+v.height);
  const menu=p.getByRole('navigation');
  let m=null;
  for(let i=0,n=await menu.count();i<n;i++){const k=await menu.nth(i).boundingBox();if(k&&k.y>v.height/2)m=k}
  if(m&&b)ok(b.y+b.height<=m.y+0.5,ad+': "'+d.tekrar+'" alt menünün altında kalıyor (düğme altı '+Math.round(b.y+b.height)+', menü üstü '+Math.round(m.y)+')');
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  const ekle=(ad,k,plan,fn,boyut)=>isler.push(async()=>{
    const et=k.toUpperCase()+' '+ad;let r;
    try{
      r=await ac_(br,B,opt,k,plan(DIL[k],k),boyut);
      await fn(r,ok,et);
      ok(r.errs.length===0,et+': S6 sayfa hatası: '+r.errs.join(' | '));
    }catch(e){ok(false,et+': durdu: '+String(e.message).split('\n').slice(0,3).join(' '))}
    finally{if(r)await r.ctx.close()}
  });
  for(const k of ['tr','en']){
    ekle('S1a /off 503',k,()=>({urun:[YOKY],off:[OFF503]}),s1);
    ekle('S1b /urun 500',k,()=>({urun:[H500],off:[YOKY]}),s1);
    ekle('S1c /off ağ hatası',k,()=>({urun:[YOKY],off:[KOPUK]}),s1);
    ekle('S1d /off yanıtsız',k,()=>({urun:[YOKY],off:[ASILI]}),s1);
    ekle('S2a yeniden, bulunur',k,(d,k)=>({urun:[YOKY,urun(d,k)],off:[OFF503,YOKY]}),s2a);
    ekle('S2b yeniden, yok',k,()=>({urun:[YOKY],off:[OFF503,YOKY]}),s2b);
    ekle('S2c yeniden, yine yanıtsız',k,()=>({urun:[YOKY,{...YOKY,ms:600}],off:[OFF503,{...OFF503,ms:600}]}),s2c);
    ekle('S2d çift basış',k,(d,k)=>({urun:[YOKY,{...urun(d,k),ms:2500}],off:[OFF503,{...YOKY,ms:2500}]}),s2d);
    ekle('S3 /off 503, /urun içerikli',k,(d,k)=>({urun:[urun(d,k)],off:[OFF503]}),s3);
    ekle('S3 /urun 500, /off içerikli',k,d=>({urun:[H500],off:[offUrun(d)]}),s3);
    ekle('S4 hiçbirinde yok',k,()=>({urun:[YOKY],off:[YOKY]}),s4);
    for(const [w,h] of [[390,844],[320,568]])ekle('S5 '+w+'x'+h,k,()=>({urun:[YOKY],off:[OFF503]}),s5,{width:w,height:h});
  }
  await Promise.all(Array.from({length:4},async()=>{while(isler.length)await isler.shift()()}));
};
