// Kabul testi: katkı gönderimi sürerken ürün değiştirme, gövdesiz 204, geç inen liste, İngilizce üretim satırı (sınayan ajan,
// kod görülmeden, yalnız istenen davranıştan).
//  A. Katkı isteğine Worker gövdesiz 204 dönerse bu başarı değildir: teşekkür kartı yok, "gönderilemedi" iletisi ve
//     "Yeniden dene" var. 200 dönerse teşekkür kartı çıkar.
//  B. 1. ürünün katkısı yoldayken 2. ürün okutulur, sonra 1. istek düşer: 2. ürünün metin sonucunda 1. ürünün adını (yoksa
//     barkodunu) taşıyan, "Önceki ürüne katkınız gönderilemedi" diye başlayan tek not; notta yeniden deneme düğmesi yok, istek
//     kendiliğinden yeniden gitmez. Yalnız barkod kartı ekrandayken not yazılmaz. Kutudaki metin değişince not kalkar. İstek
//     düşmeden aynı barkod yeniden okutulduysa ya da istek başarılıysa not yok. İngilizcede de tek not.
//  C. Sonuç ekrandayken açılan katkı kartı, geç inen eşleşme listesi sonucu yeniden çizdirince açık kalır; odak aynı öğede,
//     öğenin ekrandaki yeri en çok 2 px oynar. Açılmamışsa kendiliğinden açılmaz.
//  D. İngilizce üretim satırı: tek katkıda "1 … additive", birden çoğunda "N … additives"; "additive(s)" yok.
// Ağ: Worker (inapp-ocr-…workers.dev) taklit edilir; süren istek testin tuttuğu sözle bekletilir.
const {ac,gorunur,yerlesince,bolumAc}=require('./_ortak.js');

const DIL={
  tr:{loc:'tr-TR',barkod:'Barkod okut',elle:'Barkod numarası',ara:'Ara',yukle:'Galeriden ya da dosyadan fotoğraf yükle',
    kaydet:'Kaydet',soru:'Bu ürünün içeriğini başka kullanıcılar için kaydedelim mi?',baslik:'Teşekkürler!',tesekkur:/Teşekkürler/,
    hata:/Katkınız gönderilemedi\./,tekrar:/^(Yeniden dene|Katkıyı yeniden gönder)$/,gonderiliyor:/Gönderiliyor…/,
    bulundu:k=>'Ürün bulundu ('+k+'). İçerik veritabanından alındı.',yok:'Bu ürün henüz veritabanında yok',
    okunan:'Okunan Metin',ph:/Okunan metin burada görünür/,metin:'İçindekiler: buğday unu, şeker, su.',metin2:'İçindekiler: mısır unu, tuz, su.'},
  en:{loc:'en-US',barkod:'Scan barcode',elle:'Barcode number',ara:'Search',yukle:'Upload a photo from gallery or file',
    kaydet:'Save',soru:'Save this product\'s ingredients for other users?',baslik:'Thank you!',tesekkur:/Thank you/,
    hata:/Your contribution couldn[’']t be sent\./,tekrar:/^(Try again|Send (the )?contribution again|Resend .*)$/,gonderiliyor:/Sending…/,
    bulundu:k=>'Product found ('+k+'). Ingredients taken from the database.',yok:'This product is not in the database yet',
    okunan:'Text Read',ph:/text that was read appears here/i,metin:'Ingredients: wheat flour, sugar, water.',metin2:'Ingredients: corn flour, salt, water.'},
};
const NOT=/Önceki ürüne katkınız gönderilemedi/;
const ean=b=>{let s=0;[...b].forEach((c,i)=>s+=+c*(i%2?3:1));return b+((10-s%10)%10)};
const K1=ean('869999912345'),K2=ean('869999954321');
const ADLI='0000869379248',ADLI_AD='Uludağ gazoz 2,5 lt efsane';   // gömülü veride adı var, içeriği yok
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
const soz=()=>{let coz;const p=new Promise(r=>{coz=r});return {p,coz}};
const png=()=>Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
async function yokla(f,ms){const son=Date.now()+(ms||8000);for(;;){if(await f())return true;if(Date.now()>son)return false;await bekle(100)}}
const gorunenSay=async loc=>{let n=0;for(const e of await loc.all())if(await e.isVisible())n++;return n};

// Worker taklidi. kur.yanit: POST /urun yanıtları (sırayla; sonuncusu yinelenir): 200 | 204 | 500 | 'abort', ya da {soz} (söz
// çözülünce o değerle yanıtlanır). kur.urun: {kod: metin} veritabanında bulunan ürünler. r.gonderim: giden POST /urun gövdeleri;
// r.bitti: yanıtlanan ya da kesilen gönderim sayısı
async function sayfa(br,B,opt,d,kur){
  const ctx=await br.newContext({...opt,locale:d.loc,viewport:{width:390,height:844}});
  const {p,errs}=await ac(ctx,B+'ocr.html');
  const r={ctx,p,errs,gonderim:[],bitti:0};
  await p.route(/inapp-ocr-[^/]*\.workers\.dev/,async q=>{
    const rq=q.request(),m=rq.method(),yol=new URL(rq.url()).pathname;
    const ver=(st,o)=>q.fulfill({status:st,contentType:'application/json',headers:CORS,body:st===204?'':JSON.stringify(o)}).catch(()=>{});
    if(m==='OPTIONS')return q.fulfill({status:204,headers:CORS}).catch(()=>{});
    if(m==='POST'&&/"image"/.test(rq.postData()||''))return ver(200,{text:d.metin});
    if(m==='POST'&&/^\/urun(\/|$)/.test(yol)){
      r.gonderim.push(rq.postData()||'');
      let y=kur.yanit[Math.min(r.gonderim.length,kur.yanit.length)-1];
      if(y.soz)y=await y.soz.p;
      if(y==='abort')await q.abort().catch(()=>{});else await ver(y,y===200?{ok:true}:{hata:'x'});
      r.bitti++;return;
    }
    const g=m==='GET'&&yol.match(/^\/(urun|off)\/([^/]+)/);
    if(g){const t=(kur.urun||{})[g[2]];
      return ver(200,g[1]==='urun'&&t?{bulundu:true,dogrulandi:true,tur:'gida',dil:d.loc.slice(0,2),metin:t}:{bulundu:false})}
    if(m==='GET')return ver(200,{});
    return ver(200,{ok:true});
  });
  return r;
}
async function okut(p,d,kod){
  await p.getByRole('button',{name:d.barkod}).click();
  const el=p.getByLabel(d.elle);
  await el.first().fill(kod);
  await p.getByRole('button',{name:d.ara,exact:true}).click();
}
async function fotoVer(p,d){
  const y=p.getByText(d.yukle);
  if(!await gorunur(y,30000))throw new Error('barkod kartında "'+d.yukle+'" yok');
  const fc=p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});
  await y.first().click();
  await (await fc).setFiles({name:'etiket.png',mimeType:'image/png',buffer:png()});
}
// Bulunamayan barkod → fotoğraf → "Kaydet"; istek Worker'a varana dek bekler
async function katki(r,d,kod,ok,ad){
  const p=r.p,once=r.gonderim.length;
  await okut(p,d,kod);
  await fotoVer(p,d);
  if(!await gorunur(p.getByText(d.soru,{exact:true}),15000))throw new Error('kaydetme sorusu çıkmadı');
  await p.getByRole('button',{name:d.kaydet,exact:true}).last().click();
  ok(await yokla(()=>r.gonderim.length===once+1,10000),ad+' (ön koşul): katkı isteği Worker\'a gitmedi');
  ok((r.gonderim[once]||'').includes(kod),ad+' (ön koşul): giden gövdede '+kod+' yok');
}
const teklifMetni=p=>p.getByText(NOT);
// İsteğin yanıtı sayfaya vardıktan sonra işlenmesine pay
async function dustu(r,ok,ad,n){
  ok(await yokla(()=>r.bitti>=(n||1),10000),ad+' (ön koşul): tutulan istek yanıtlanamadı');
  await bekle(1500); // bekleme-bilerek: yanıtın işlenip (yanlışsa) notun ya da yeni isteğin çıkmasına süre tanınır
}
const tekrarSay=(p,d)=>gorunenSay(p.getByRole('button',{name:d.tekrar}));

async function durum(br,B,opt,ok,ad,d,kur,fn){
  let r;
  try{
    r=await sayfa(br,B,opt,d,kur);
    await fn(r);
    const e=r.errs.filter(x=>!/status of (429|500)/.test(x));
    ok(e.length===0,ad+': sayfa hatası: '+e.join(' | '));
  }catch(e){ok(false,ad+': durum çöktü: '+e.message.split('\n')[0])}
  finally{if(r)await r.ctx.close()}
}

// ---- A: gövdesiz 204 ----
function a(br,B,opt,ok){
  const isler=[];
  for(const [dil,d] of Object.entries(DIL)){
    const ad='A '+dil+' 204';
    isler.push(()=>durum(br,B,opt,ok,ad,d,{yanit:[204,200]},async r=>{
      const p=r.p;
      await katki(r,d,K1,ok,ad);
      ok(await yokla(()=>r.bitti===1,10000),ad+' (ön koşul): 204 yanıtı verilemedi');
      const ileti=await gorunur(p.getByText(d.hata),8000);
      ok(ileti,ad+': gövdesiz 204 sonrası "gönderilemedi" iletisi yok');
      ok(await gorunenSay(p.getByText(d.tesekkur))===0,ad+': gövdesiz 204 başarı sayıldı (teşekkür görünüyor)');
      const dg=p.getByRole('button',{name:d.tekrar});
      const var_=await gorunur(dg,ileti?5000:1000);
      ok(var_,ad+': "Yeniden dene" düğmesi yok');
      if(var_)await dg.first().click();
      ok(var_&&await yokla(()=>r.gonderim.length===2,8000),ad+': "Yeniden dene" isteği yeniden göndermedi ('+r.gonderim.length+')');
      ok(var_&&await gorunur(p.getByRole('heading',{name:d.baslik}),8000),ad+': yeniden denemede 200 gelince teşekkür kartı yok');
    }));
    const ad2='A '+dil+' 200 (karşı durum)';
    isler.push(()=>durum(br,B,opt,ok,ad2,d,{yanit:[200]},async r=>{
      await katki(r,d,K1,ok,ad2);
      ok(await gorunur(r.p.getByRole('heading',{name:d.baslik}),10000),ad2+': teşekkür kartı çıkmadı');
      ok(await gorunenSay(r.p.getByText(d.hata))===0,ad2+': hata iletisi görünüyor');
    }));
  }
  return isler;
}

// ---- B: gönderim sürerken başka ürün ----
async function notDenetle(r,d,ok,ad,kimlik){
  const p=r.p,n=teklifMetni(p);
  const var_=await gorunur(n,8000);
  ok(var_,ad+': "Önceki ürüne katkınız gönderilemedi…" notu yok');
  ok(await gorunenSay(n)===1,ad+': not tek değil ('+await gorunenSay(n)+')');
  if(var_){
    const t=(await n.first().innerText()).replace(/\s+/g,' ').trim();
    ok(t.startsWith('Önceki ürüne katkınız gönderilemedi'),ad+': not bu sözle başlamıyor: "'+t+'"');
    ok(t.includes(kimlik),ad+': notta "'+kimlik+'" yok: "'+t+'"');
  }else ok(false,ad+': notun başı ve ürün kimliği denetlenemedi (not yok)');
  ok(await tekrarSay(p,d)===0,ad+': ikinci ürünün ekranında yeniden deneme düğmesi var');
  return var_;
}
async function yenidenGitmez(r,ok,ad){
  const n=r.gonderim.length;
  await r.ctx.setOffline(true);await r.ctx.setOffline(false);   // "bağlantı geri geldi" olayı
  await bekle(1500); // bekleme-bilerek: kendiliğinden gidecek bir istek sayılsın
  ok(n===1&&r.gonderim.length===1,ad+': eski istek kendiliğinden yeniden gitti ('+r.gonderim.length+' gönderim)');
}
async function kutuyaYaz(p,d,metin){
  const k=p.getByPlaceholder(d.ph);
  await bolumAc(p.getByText(d.okunan,{exact:true}),k,800);
  await k.first().fill(metin);
}

function b(br,B,opt,ok){
  const d=DIL.tr,isler=[];
  // B1/B2: 2. ürün veritabanında (metin sonucu ekrandayken istek düşer); 500 ve ağ hatası; 1. ürün adsız / adlı
  for(const [ad,yanit,kod,kimlik] of [['B1 500',500,K1,K1],['B2 ağ hatası, adlı ürün','abort',ADLI,ADLI_AD]]){
    const tut=soz();
    isler.push(()=>durum(br,B,opt,ok,ad,d,{yanit:[{soz:tut},200],urun:{[K2]:d.metin2}},async r=>{
      const p=r.p;
      await katki(r,d,kod,ok,ad);
      await okut(p,d,K2);
      ok(await gorunur(p.getByText(d.bulundu(K2)),15000),ad+' (ön koşul): 2. ürünün sonucu gelmedi');
      ok(await gorunenSay(teklifMetni(p))===0,ad+': istek düşmeden not var');
      tut.coz(yanit);
      await dustu(r,ok,ad);
      const var_=await notDenetle(r,d,ok,ad,kimlik);
      await yenidenGitmez(r,ok,ad);
      await kutuyaYaz(p,d,'İçindekiler: pirinç unu, süt tozu, tuz.');
      ok(var_&&await yokla(async()=>await gorunenSay(teklifMetni(p))===0,8000),ad+': kutudaki metin değişince not kalkmadı'+(var_?'':' (not hiç çıkmadı)'));
    }).finally(()=>tut.coz(yanit)));
  }
  // B3: 2. üründe yalnız barkod kartı var; not o anda yazılmaz, ilk metin sonucunda çıkar
  {const tut=soz(),ad='B3 yalnız barkod kartı';
    isler.push(()=>durum(br,B,opt,ok,ad,d,{yanit:[{soz:tut},200]},async r=>{
      const p=r.p;
      await katki(r,d,K1,ok,ad);
      await okut(p,d,K2);
      ok(await gorunur(p.getByText(d.yok,{exact:true}),20000)&&await gorunur(p.getByText(d.yukle),20000),ad+' (ön koşul): 2. ürünün barkod kartı gelmedi');
      tut.coz(500);
      await dustu(r,ok,ad);
      ok(await gorunur(p.getByText(d.yok,{exact:true}),1000),ad+' (ön koşul): barkod kartı ekranda değil');
      ok(await gorunenSay(teklifMetni(p))===0,ad+': yalnız barkod kartı varken not yazıldı');
      await fotoVer(p,d);
      ok(await gorunur(p.getByText(d.soru,{exact:true}),15000),ad+' (ön koşul): 2. ürünün metin sonucu gelmedi');
      await notDenetle(r,d,ok,ad,K1);
      await yenidenGitmez(r,ok,ad);
    }).finally(()=>tut.coz(500)));
  }
  // B4: istek düşmeden aynı barkod yeniden okutuldu → not yok
  {const tut=soz(),ad='B4 aynı barkod yeniden';
    isler.push(()=>durum(br,B,opt,ok,ad,d,{yanit:[{soz:tut},200]},async r=>{
      const p=r.p;
      await katki(r,d,K1,ok,ad);
      await okut(p,d,K1);
      ok(await gorunur(p.getByText(d.yok,{exact:true}),20000),ad+' (ön koşul): yeniden okutmada barkod kartı gelmedi');
      tut.coz(500);
      await dustu(r,ok,ad);
      ok(await gorunenSay(teklifMetni(p))===0,ad+': aynı barkod okutulduğu hâlde "önceki ürün" notu var (kartta)');
      await fotoVer(p,d);
      ok(await yerlesince(()=>p.getByPlaceholder(d.ph).first().inputValue(),8000)===d.metin,ad+' (ön koşul): metin sonucu gelmedi');
      await bekle(1000); // bekleme-bilerek: sonuçla birlikte (yanlışsa) çıkacak not beklenir
      ok(await gorunenSay(teklifMetni(p))===0,ad+': aynı barkod okutulduğu hâlde "önceki ürün" notu var (metin sonucunda)');
    }).finally(()=>tut.coz(500)));
  }
  // B5: istek başarılı → not yok
  {const tut=soz(),ad='B5 istek başarılı';
    isler.push(()=>durum(br,B,opt,ok,ad,d,{yanit:[{soz:tut}],urun:{[K2]:d.metin2}},async r=>{
      const p=r.p;
      await katki(r,d,K1,ok,ad);
      await okut(p,d,K2);
      ok(await gorunur(p.getByText(d.bulundu(K2)),15000),ad+' (ön koşul): 2. ürünün sonucu gelmedi');
      tut.coz(200);
      await dustu(r,ok,ad);
      ok(await gorunenSay(teklifMetni(p))===0,ad+': istek başarılıyken not var');
      ok(await tekrarSay(p,d)===0,ad+': istek başarılıyken yeniden deneme düğmesi var');
    }).finally(()=>tut.coz(200)));
  }
  // B6: İngilizce; not metni bilinmiyor: 1. ürünün barkodunu taşıyan tek satır, Türkçe değil
  {const tut=soz(),ad='B6 İngilizce',e=DIL.en;
    isler.push(()=>durum(br,B,opt,ok,ad,e,{yanit:[{soz:tut},200],urun:{[K2]:e.metin2}},async r=>{
      const p=r.p;
      const satirlar=async()=>(await p.locator('body').innerText()).split('\n').filter(x=>x.includes(K1));
      await katki(r,e,K1,ok,ad);
      await okut(p,e,K2);
      ok(await gorunur(p.getByText(e.bulundu(K2)),15000),ad+' (ön koşul): 2. ürünün sonucu gelmedi');
      ok((await satirlar()).length===0,ad+' (ön koşul): istek düşmeden 1. barkod ekranda: '+(await satirlar()).join(' | '));
      tut.coz(500);
      await dustu(r,ok,ad);
      await yokla(async()=>(await satirlar()).length>0,6000);
      const s=await satirlar();
      ok(s.length===1,ad+': 1. ürünün barkodunu taşıyan tek not olmalı, '+s.length+' satır: '+s.join(' | '));
      ok(s.length===1&&!/[çğışöüİĞŞÇÖÜ]|katk|Önceki|gönder/i.test(s[0]),ad+': not Türkçe kalmış ya da yok: '+(s[0]||'(yok)'));
      ok(await gorunenSay(teklifMetni(p))===0,ad+': İngilizce arayüzde Türkçe not var');
      ok(await tekrarSay(p,e)===0,ad+': ikinci ürünün ekranında yeniden deneme düğmesi var');
      await yenidenGitmez(r,ok,ad);
    }).finally(()=>tut.coz(500)));
  }
  return isler;
}

// ---- C: geç inen eşleşme listesi ----
const GEC='**/data/eslesmeler.json*';
const ESLESME=/Birlikte Dikkat/;
const C_TUR={
  gida:{radyo:null,metin:'İçindekiler: buğday unu, şeker, palm yağı, tuz, su, E102, E211, E300, E330, E621, E951.',ad:/^Tartrazin hakkında bilgi$/i,pencere:/Tartrazin/i},
  koz:{radyo:'Kozmetik',metin:'Ingredients: Aqua, Glycerin, Talc, BHA, Triclosan, Methylparaben, Propylparaben, DMDM Hydantoin, Parfum.',ad:/^Propylparaben hakkında bilgi$/i},
};
async function gecDurum(br,B,opt,ok,tip,acilacak){
  const t=C_TUR[tip],ad='C '+tip+(acilacak?' açılmış':' açılmamış'),tut=soz();
  const ctx=await br.newContext({...opt,locale:'tr-TR',viewport:{width:390,height:844}});
  try{
    // _ortak.ac networkidle bekler; tutulan dosya yüzünden sayfa burada elle açılır
    const p=await ctx.newPage(),errs=[];
    p.on('pageerror',e=>errs.push(e.message));
    await p.route('**/*',q=>/^http:\/\/localhost:/.test(q.request().url())?q.continue():q.abort());
    let istek=0;
    await p.route(GEC,async q=>{istek++;await tut.p;await q.continue().catch(()=>{})});
    await p.goto(B+'ocr.html');
    if(t.radyo)await p.getByRole('radio',{name:t.radyo,exact:true}).click();
    await p.getByRole('button',{name:'Metin yapıştır',exact:true}).click();
    await p.keyboard.insertText(t.metin);
    const dugme=p.getByRole('button',{name:t.ad,includeHidden:true});   // pencere açıkken arka sayfa gizli sayılır
    const eslesme=p.getByText(ESLESME),pencere=p.getByRole('dialog');
    ok(await gorunur(dugme,15000),ad+' (ön koşul): katkı kartının bilgi düğmesi yok');
    const yer=()=>yerlesince(async()=>JSON.stringify(await dugme.first().boundingBox()),6000,300).then(JSON.parse);
    await yer();
    const odakta=async()=>await dugme.and(p.locator(':focus')).count()===1;
    let y0=null;
    if(acilacak){
      // kartı ekranın ortasına getir, klavyeyle aç
      await dugme.first().focus();
      let k=await yer();
      await p.mouse.move(195,400);await p.mouse.wheel(0,k.y-320);
      await yer();
      await p.keyboard.press('Enter');
      if(tip==='gida')ok(await gorunur(pencere,8000),ad+' (ön koşul): bilgi penceresi açılmadı');
      else ok(await yokla(async()=>await dugme.first().getAttribute('aria-expanded')==='true',8000),ad+' (ön koşul): kart açılmadı');
      k=await yer();y0=k&&k.y;
      ok(y0!==null&&y0>=0&&y0<844,ad+' (ön koşul): kart ekranda değil (y='+y0+')');
      if(tip!=='gida')ok(await odakta(),ad+' (ön koşul): odak bilgi düğmesinde değil');
    }
    ok(istek>0,ad+' (ön koşul): eşleşme listesi istenmedi');
    ok(await gorunenSay(eslesme)===0,ad+' (ön koşul): liste tutulurken "Birlikte Dikkat" var');
    tut.coz();
    ok(await yokla(async()=>await gorunenSay(eslesme)>0,12000),ad+' (ön koşul): liste inince "Birlikte Dikkat" çıkmadı');
    const k=await yer();
    if(!acilacak){
      ok(await dugme.count()===1&&await dugme.first().getAttribute('aria-expanded')!=='true',ad+': kart kendiliğinden açıldı');
      ok(await gorunenSay(pencere)===0,ad+': pencere kendiliğinden açıldı');
    }else{
      if(tip==='gida'){
        const acik=await gorunenSay(pencere)===1;
        ok(acik&&t.pencere.test(await pencere.innerText()),ad+': geç liste inince açık pencere kapandı ya da değişti');
        if(acik){await p.keyboard.press('Escape');ok(await yokla(async()=>await gorunenSay(pencere)===0,5000),ad+': Escape pencereyi kapatmadı')}
      }else ok(await dugme.first().getAttribute('aria-expanded')==='true',ad+': geç liste inince açılan kart kapandı');
      ok(await yokla(odakta,3000),ad+': klavye odağı aynı öğede kalmadı');
      const son=await yer(),y1=son&&son.y;
      ok(y1!==null&&Math.abs(y1-y0)<=2,ad+': bakılan yer kaydı (y '+y0+' → '+y1+')');
    }
    ok(!!k,ad+': bilgi düğmesi kayboldu');
    ok(errs.length===0,ad+': sayfa hatası: '+errs.join(' | '));
  }catch(e){ok(false,ad+': durum çöktü: '+e.message.split('\n')[0])}
  finally{tut.coz();await ctx.close()}
}

// ---- D: İngilizce üretim satırı ----
async function dDurum(br,B,opt,ok,ad,metin,beklenen){
  const ctx=await br.newContext({...opt,locale:'en-US',viewport:{width:390,height:844}});
  try{
    const {p,errs}=await ac(ctx,B+'ocr.html');
    await p.getByRole('button',{name:'Paste text',exact:true}).click();
    await p.keyboard.insertText(metin);
    const ozet=p.getByRole('region',{name:'Summary',exact:true});
    ok(await gorunur(ozet,15000),ad+' (ön koşul): "Summary" bölümü yok');
    await yerlesince(()=>p.locator('body').innerText(),8000,400);
    const s=(await p.locator('body').innerText()).split('\n').map(x=>x.trim()).filter(Boolean);
    const i=s.findIndex(x=>/^Production (method|route)\b/i.test(x));
    const satir=i<0?'':/additive/i.test(s[i])?s[i]:s[i]+' '+(s[i+1]||'');
    ok(/additive/i.test(satir),ad+' (ön koşul): üretim satırı bulunamadı: '+s.join(' | ').slice(0,400));
    ok(beklenen.test(satir),ad+': üretim satırında '+beklenen+' yok: "'+satir+'"');
    ok(!s.join(' ').includes('additive(s)'),ad+': "additive(s)" görünüyor');
    ok(errs.length===0,ad+': sayfa hatası: '+errs.join(' | '));
  }catch(e){ok(false,ad+': durum çöktü: '+e.message.split('\n')[0])}
  finally{await ctx.close()}
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[...a(br,B,opt,ok),...b(br,B,opt,ok)];
  for(const tip of ['gida','koz'])for(const acilacak of [true,false])isler.push(()=>gecDurum(br,B,opt,ok,tip,acilacak));
  isler.push(()=>dDurum(br,B,opt,ok,'D tek katkı','Ingredients: water, E102.',/\b1 (?:[a-z-]+ )*additive(?![a-z(])/i));
  isler.push(()=>dDurum(br,B,opt,ok,'D iki katkı','Ingredients: water, E102, E110.',/\b2 (?:[a-z-]+ )*additives(?![a-z(])/i));
  let i=0;
  await Promise.all(Array.from({length:2},async()=>{while(i<isler.length)await isler[i++]()}));
};
