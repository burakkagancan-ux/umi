// Kabul testi: riskli maddeler sonucun en üstünde (sınayan ajan, kod görülmeden, yalnız istenen davranıştan).
// İstenen: sonucun üstündeki "Özet"/"Summary" bölümünde en riskli en çok üç madde dokunulabilir düğme (çip) olarak yazar
// (aria etiketi "Öne çıkan maddeler"/"Key items" olan role=group içinde); fazlaysa "+N daha"/"+N more". Riskli = düzeyi Uyarı ya da
// Dikkat (kozmetik ve temizlikte kartta yazan ağır düzey sözcükleri dahil). Sıra: ağır düzey önce, aynı düzeyde kart sırası.
// Ölçütler:
//  K1  İlk çip kaydırmadan bütünüyle ekranda ve alt gezinme çubuğunun üstünde: 320x568, 390x844, 568x320; gıda/kozmetik/temizlik;
//      açık/koyu. Kullanıcı yolu "Galeriden" fotoğraf (uygulama sonuca kendisi gider). Ayrıca 390x844'te "Metin yapıştır" yolunda.
//      (Yapıştırmada metin kutusu açık durduğu için kısa ekranlarda uygulama kaydırmadan görünürlük olanaksız; orada ölçülmez.)
//  K2  Her çip ve "+N" en az 44x44, yatayda ekrandan taşmaz.
//  K3  >3 riskli: tam üç çip + doğru N; <=3: "+N" yok; riskli yok: grup yok.
//  K4  Çipe dokunma ve klavyede Enter: gıdada iletişim penceresi, kozmetik/temizlikte bilgi düğmesi aria-expanded=true; kart alt
//      çubuğun üstünde; odak o kartın bilgi düğmesinde (ikinci Enter aynı düğmeyi çalıştırır).
//  K5  "+N daha": 4. maddenin kartı ekranda.
//  K6  İlk riskli kart, satır satır "Özet" kutusundan yukarıda; kutunun satırları kaybolmaz.
//  K7  Kozmetik Özet kutusunda her INCI adı en çok bir kez; nitelik etiketleri yazmayı sürdürür.
//  K8  İngilizce (en-US): K1 (390x844, yapıştırma ve fotoğraf) ve K3.
//  K9  Barkodla eklemede kaydetme sorusu ("Kaydet", "Hayır", "hatırla" satırı) kaydırmadan alt çubuğun üstünde (390x844, 375x667,
//      320x568; risksiz ve riskli içerik; riskli içerikte aynı anda ilk çip de); teşekkür kartının başlığı ve Kapat'ı görünür.
//  K10 Çip bölümünde güvenli/uygun/safe/zararlı ve puan yok; sayfa hatası yok; yatay kaydırma yok (tam sayfa görüntüsünün eni).
const {ac,gorunur,yerlesince,panodanYapistir}=require('./_ortak.js');
const O=require('./_okuma_ortak.js');

const TARTI='İçindekiler: buğday unu, şeker, su, ';
const KOZ='Ingredients: Aqua, Butylphenyl Methylpropional, Methylchloroisothiazolinone, Methylisothiazolinone, Triclosan, Propylparaben, BHA, DMDM Hydantoin, Parfum, Glycerin, Talc, PTFE, Coconut Oil.';
const TEM='İçindekiler: sodyum hipoklorit, anyonik yüzey aktif madde, parfüm, benzizothiazolinone, methylisothiazolinone, linalool, limonene. Tehlike. H314 H318 H400 H411 EUH031 EUH206 P102 P301';
const INCI=['BUTYLPHENYL METHYLPROPIONAL','PTFE','METHYLCHLOROISOTHIAZOLINONE','METHYLISOTHIAZOLINONE','TRICLOSAN','PROPYLPARABEN','BHA','DMDM HYDANTOIN','TALC','COCOS NUCIFERA OIL'];

const DIL={
  tr:{loc:'tr-TR',ozet:'Özet',grup:'Öne çıkan maddeler',yapistir:'Metin yapıştır',galeri:'Galeriden',ek:n=>n+' hakkında bilgi',daha:n=>'+'+n+' daha',
    temiz:'Özel uyarısı olan madde yok',
    tur:{gida:'Gıda',koz:'Kozmetik',tem:'Temizlik'},
    tip:{
      gida:{metin:TARTI+'E102, E110, E250, E951, E621, E330.',ad:['E102 · Tartrazin','E110 · Gün batımı sarısı FCF','E250 · Sodyum nitrit'],
        duzey:['Uyarı','Uyarı','Uyarı'],bilgi:['Tartrazin','Gün batımı sarısı FCF','Sodyum nitrit'],dorduncu:'Aspartam',n:2,
        satir:['Şeker','Palm yağı','Ultra işlenmiş gıda','Alerjenler','Üretim yolu','Kanserojen olabilir'],ilkSatir:'Şeker'},
      koz:{metin:KOZ,ad:['BUTYLPHENYL METHYLPROPIONAL','PTFE','METHYLCHLOROISOTHIAZOLINONE'],duzey:["AB'de yasak",'Uyarı','Dikkat'],
        bilgi:['BUTYLPHENYL METHYLPROPIONAL','PTFE','METHYLCHLOROISOTHIAZOLINONE'],dorduncu:'METHYLISOTHIAZOLINONE',n:6,
        satir:['Bileşen',"AB'de yasak",'Uyarı / dikkat','Koku alerjeni','Parfüm / aroma','Koruyucu','Formaldehit salıcı','PFAS','Başka ülkede yasak','Endokrin bozucu şüphesi','Gözenek tıkayıcı olabilir'],ilkSatir:'Bileşen'},
      tem:{metin:TEM,ad:['H314 · Ciddi cilt yanıklarına ve göz hasarına yol açar','H318 · Ciddi göz hasarına yol açar','H400 · Sucul ortamda çok toksiktir'],
        duzey:['Ciddi tehlike','Ciddi tehlike','Dikkat'],dorduncu:'H411 · Sucul ortamda uzun süre kalıcı, toksik etki',n:5,
        satir:['Uyarı kelimesi','İçerik grubu','Koku alerjeni','Koruyucu','Parfüm','Tanınan madde','Karıştırma','Önlem ifadesi'],ilkSatir:'Uyarı kelimesi'}}},
  en:{loc:'en-US',ozet:'Summary',grup:'Key items',yapistir:'Paste text',galeri:'From gallery',ek:n=>'About '+n,daha:n=>'+'+n+' more',
    temiz:'No ingredient with a specific warning',
    tur:{gida:'Food',koz:'Cosmetics',tem:'Cleaning'},
    tip:{
      gida:{metin:'Ingredients: wheat flour, sugar, water, E102, E110, E250, E951, E621, E330.',ad:['E102 · Tartrazine','E110 · Sunset yellow FCF','E250 · Sodium nitrite'],
        duzey:['Warning','Warning','Warning'],bilgi:['Tartrazine','Sunset yellow FCF','Sodium nitrite'],dorduncu:'Aspartame',n:2,
        satir:['Sugar','Palm oil','Ultra-processed food','Allergens','Production method','May be carcinogenic'],ilkSatir:'Sugar'},
      koz:{metin:KOZ,ad:['BUTYLPHENYL METHYLPROPIONAL','PTFE','METHYLCHLOROISOTHIAZOLINONE'],duzey:['Banned in the EU','Warning','Caution'],
        bilgi:['BUTYLPHENYL METHYLPROPIONAL','PTFE','METHYLCHLOROISOTHIAZOLINONE'],dorduncu:'METHYLISOTHIAZOLINONE',n:6,
        satir:['Ingredient','Banned in the EU','Warning / caution','Fragrance allergen','Perfume / aroma','Preservative','Formaldehyde releaser','PFAS','Banned in another country','Suspected endocrine disruptor','May clog pores'],ilkSatir:'Ingredient'},
      tem:{metin:TEM,ad:['H314 · Causes severe skin burns and eye damage','H318 · Causes serious eye damage','H400 · Very toxic to aquatic life'],
        duzey:['Serious hazard','Serious hazard','Caution'],dorduncu:'H411 · Toxic to aquatic life with long lasting effects',n:5,
        satir:['Signal word','Ingredient group','Fragrance allergen','Preservative','Perfume','Recognised substances','Mixing','Precautionary statement'],ilkSatir:'Signal word'}}},
};
// Temizlikte bilgi düğmesi adı kart başlığının tamamını taşır
for(const l of ['tr','en']){const t=DIL[l].tip.tem;t.bilgi=t.ad}

const duz=s=>String(s).replace(/\s+/g,' ').trim().toLocaleLowerCase('tr');
const DAHA=/\+\s*\d+\s*(daha|more)/i;
const YASAK=/güvenli|uygun|zararlı|\bsafe\b|\bsuitable\b|\bharmful\b|puan|skor|\bscore\b|\/\s*(10|100)\b/i;

const kutu=async loc=>(await loc.count())===1?loc.boundingBox():null;
const icinde=(b,vw,alt)=>!!b&&b.x>=-0.5&&b.y>=-0.5&&b.x+b.width<=vw+0.5&&b.y+b.height<=alt+0.5;
const yaz=b=>b?'x='+Math.round(b.x)+' y='+Math.round(b.y)+' '+Math.round(b.width)+'x'+Math.round(b.height):'yok';
async function navUst(p){const n=p.getByRole('navigation');const b=await kutu(n);if(!b)throw new Error('alt gezinme çubuğu bulunamadı');return b.y}
// Yumuşak kaydırma ve yeniden çizim bitene dek bekler: verilen öğelerin kutuları art arda aynı
const yerles=locs=>yerlesince(async()=>JSON.stringify(await Promise.all(locs.map(l=>kutu(l)))),6000,300);
// Kutu koşulu sağlanana dek yoklar; son ölçümü döndürür
async function kutuBekle(loc,kosul,ms){const son=Date.now()+(ms||4000);for(;;){const b=await kutu(loc);if(kosul(b)||Date.now()>son)return b;await O.bekle(200)}}

const bilgi=(p,d,ad)=>p.getByRole('button',{name:d.ek(ad),exact:true});
const grupAl=(p,d)=>p.getByRole('group',{name:d.grup,exact:true});
const cipler=(p,d)=>grupAl(p,d).getByRole('button').filter({hasNotText:DAHA});
const dahaD=(p,d)=>grupAl(p,d).getByRole('button').filter({hasText:DAHA});

// Sayfa: dil, ekran, tema; tür seçilir
async function sayfa(br,B,opt,d,tip,vp,tema){
  const ctx=await br.newContext({...opt,locale:d.loc,viewport:{width:vp[0],height:vp[1]},colorScheme:tema||'light'});
  const {p,errs}=await ac(ctx,B+'ocr.html');
  if(tip){
    const r=p.getByRole('radio',{name:d.tur[tip],exact:true});
    if(!await gorunur(r,8000))throw new Error('tür düğmesi "'+d.tur[tip]+'" yok');
    await r.click();
  }
  return {ctx,p,errs};
}
async function yapistir(p,d,metin){
  const dg=p.getByRole('button',{name:d.yapistir,exact:true});
  if(!await gorunur(dg,8000))throw new Error('"'+d.yapistir+'" düğmesi yok');
  await dg.click();
  await panodanYapistir(p.context(),p,metin);
  const reg=p.getByRole('region',{name:d.ozet,exact:true});
  if(!await gorunur(reg,10000))throw new Error('sonucun "'+d.ozet+'" bölümü gelmedi');
  await yerles([reg]);
  return reg;
}
// K1 + K2: kaydırmadan ilk çip; bütün çip ve "+N" boyutları
async function cipOlc(p,d,t,vp,ok,ad){
  const [vw]=vp,alt=await navUst(p),g=grupAl(p,d);
  if(!await gorunur(g,1000)){ok(false,ad+': K1 "'+d.grup+'" grubu yok');return false}
  await yerles([g]);
  ok(await g.count()===1,ad+': "'+d.grup+'" grubu bir tane değil ('+await g.count()+')');
  const c=cipler(p,d),say=await c.count();
  if(!say){ok(false,ad+': K1 grupta çip düğmesi yok');return false}
  const ilk=await c.first().boundingBox();
  ok(icinde(ilk,vw,alt),ad+': K1 ilk çip kaydırmadan görünmüyor ('+yaz(ilk)+', alt çubuk y='+Math.round(alt)+')');
  ok(duz(await c.first().innerText()).includes(duz(t.ad[0])),ad+': K1 ilk çip "'+t.ad[0]+'" değil: "'+duz(await c.first().innerText())+'"');
  const hepsi=g.getByRole('button'),n=await hepsi.count();
  ok(n>=1,ad+': K2 grupta düğme yok');
  for(let i=0;i<n;i++){
    const b=await hepsi.nth(i).boundingBox();
    ok(!!b&&b.width>=43.5&&b.height>=43.5,ad+': K2 '+(i+1)+'. düğme 44x44 px değil ('+yaz(b)+')');
    ok(!!b&&b.x>=-0.5&&b.x+b.width<=vw+0.5,ad+': K2 '+(i+1)+'. düğme yatayda taşıyor ('+yaz(b)+', ekran '+vw+')');
  }
  return true;
}
// K3: tam olarak beklenen çipler, sıraları, düzey sözcükleri ve "+N"
async function k3(p,d,adlar,duzeyler,n,ok,ad){
  const g=grupAl(p,d);
  if(!await gorunur(g,1000)){ok(false,ad+': K3 "'+d.grup+'" grubu yok');return}
  await yerles([g]);
  const c=cipler(p,d),metin=(await c.allInnerTexts()).map(duz);
  ok(metin.length===adlar.length,ad+': K3 çip sayısı '+adlar.length+' olmalı, '+metin.length+': '+metin.join(' | '));
  adlar.forEach((a,i)=>ok(!!metin[i]&&metin[i].includes(duz(a))&&metin[i].includes(duz(duzeyler[i])),
    ad+': K3 '+(i+1)+'. çip "'+a+'" + "'+duzeyler[i]+'" olmalı: "'+(metin[i]||'yok')+'"'));
  const e=dahaD(p,d),es=await e.count();
  if(n>0)ok(es===1&&duz(await e.first().innerText())===duz(d.daha(n)),ad+': K3 "'+d.daha(n)+'" düğmesi olmalı: '+(es?(await e.allInnerTexts()).join('|'):'yok'));
  else ok(es===0&&!DAHA.test(await g.innerText()),ad+': K3 "+N" olmamalı: '+await g.innerText());
  const tum=await g.innerText();
  ok(!YASAK.test(tum),ad+': K10 çip bölümünde yasak sözcük/puan: '+duz(tum));
}
async function sonDenetim(p,errs,vw,ok,ad){
  const png=await p.screenshot({fullPage:true,scale:'css'});
  ok(png.readUInt32BE(16)<=vw,ad+': K10 yatay kaydırma var (sayfa eni '+png.readUInt32BE(16)+' > '+vw+')');
  ok(errs.length===0,ad+': K10 sayfa/konsol hatası: '+errs.join(' | '));
}
// Satır satır Özet kutusunun metni: "Özet" başlık satırından sonraki bölüm başlığına dek (kutu nereye taşınırsa taşınsın)
const SON=/\n(Gözenek Tıkayıcı Olabilecek|Substance That May Clog|Kanserojen Olabilecek|Substance That May Be Carcinogenic|Dikkat Gerektiren|Ingredients Needing|Needing Attention|Tüm Bileşenler|All Ingredients|“Parfum”|"Parfum"|Sonuçlar yalnızca|Results are based|Besin Değerleri\n|Nutrition\n|Katkı Maddeleri\n|Additives\n|Önlem İfadeleri|Precautionary Statements)/i;
async function ozetKutusu(p,d){
  const t=await p.locator('body').innerText(),i=t.indexOf('\n'+d.ozet+'\n');
  if(i<0)return '';
  const k=t.slice(i+d.ozet.length+2),m=SON.exec(k);
  return m?k.slice(0,m.index):k;
}

// Yapıştırma yolu, 390x844: K1, K2, K3, K6, K7, K10; Türkçede ayrıca K4, K5
async function yapistirIsi({br,B,opt,ok},dil,tip){
  const d=DIL[dil],t=d.tip[tip],vp=[390,844],ad='yapıştır '+dil+' '+tip;
  const {ctx,p,errs}=await sayfa(br,B,opt,d,tip,vp);
  try{
    const reg=await yapistir(p,d,t.metin);
    const alt=await navUst(p);
    const kart=bilgi(p,d,t.bilgi[0]),baslik=p.getByText(d.ozet,{exact:true}),satir=p.getByText(t.ilkSatir,{exact:true});
    await yerles([reg,kart,baslik]);
    ok(await reg.count()===1,ad+' (kurulum): "'+d.ozet+'" bölümü bir tane değil');
    ok(await kart.count()===1,ad+' (kurulum): "'+d.ek(t.bilgi[0])+'" düğmesi bir tane değil ('+await kart.count()+')');
    ok(await baslik.count()===1,ad+' (kurulum): "'+d.ozet+'" kutu başlığı bir tane değil ('+await baslik.count()+')');
    const cipVar=await cipOlc(p,d,t,vp,ok,ad);
    await k3(p,d,t.ad,t.duzey,t.n,ok,ad);
    // K6
    const kk=await kutu(kart),bk=await kutu(baslik),sk=(await satir.count())>=1?await satir.first().boundingBox():null;
    ok(!!kk&&!!bk&&kk.y<bk.y,ad+': K6 ilk riskli kart ('+yaz(kk)+') "'+d.ozet+'" kutusunun ('+yaz(bk)+') üstünde değil');
    ok(!!kk&&!!sk&&kk.y<sk.y,ad+': K6 ilk riskli kart ('+yaz(kk)+') "'+t.ilkSatir+'" satırının ('+yaz(sk)+') üstünde değil');
    const icerik=await ozetKutusu(p,d);
    for(const s of t.satir)ok(duz(icerik).includes(duz(s)),ad+': K6/K7 Özet kutusunda "'+s+'" yok');
    // K7
    if(tip==='koz'){
      const u=icerik.toUpperCase();
      for(const a of INCI){const say=u.split(a).length-1;ok(say<=1,ad+': K7 Özet kutusunda "'+a+'" '+say+' kez yazıyor')}
      ok(u.includes('BUTYLPHENYL METHYLPROPIONAL'),ad+': K7 Özet kutusunda "BUTYLPHENYL METHYLPROPIONAL" hiç yok');
    }
    await sonDenetim(p,errs,vp[0],ok,ad);
    if(dil!=='tr')return;
    if(!cipVar){ok(false,ad+': K4/K5 sınanamadı (çip yok)');return}
    const c=cipler(p,d),dialog=p.getByRole('dialog');
    const kartGorunur=async(i,nasil)=>{
      const b=bilgi(p,d,t.bilgi[i]);await yerles([b]);
      const k=await kutuBekle(b,x=>icinde(x,vp[0],alt));
      ok(icinde(k,vp[0],alt),ad+': K4 '+nasil+' sonrası "'+t.bilgi[i]+'" kartı ekranda değil ('+yaz(k)+', alt çubuk y='+Math.round(alt)+')');
      return b;
    };
    const acildi=async(i,nasil)=>{
      const b=bilgi(p,d,t.bilgi[i]);
      if(tip==='gida'){
        ok(await gorunur(dialog,4000),ad+': K4 '+nasil+' sonrası iletişim penceresi açılmadı');
        ok(await dialog.count()===1&&duz(await dialog.innerText()).includes(duz(t.ad[i])),ad+': K4 '+nasil+' penceresinde "'+t.ad[i]+'" yok');
        await p.keyboard.press('Escape');
        ok(await yerlesince(async()=>await dialog.count()===1&&await dialog.isVisible(),4000)===false,ad+': K4 Escape pencereyi kapatmadı');
      }else ok(await yerlesince(()=>b.getAttribute('aria-expanded',{timeout:3000}),4000)==='true',ad+': K4 '+nasil+' sonrası "'+t.bilgi[i]+'" aria-expanded=true değil');
    };
    for(const [i,nasil] of [[0,'dokunma'],[1,'Enter']]){
      if(await c.count()<=i){ok(false,ad+': K4 '+(i+1)+'. çip yok');continue}
      if(nasil==='Enter'){await c.nth(i).focus();await p.keyboard.press('Enter')}else await c.nth(i).click();
      await acildi(i,nasil);
      const b=await kartGorunur(i,nasil);
      if(nasil==='Enter'){
        // odak kartın bilgi düğmesinde mi: ikinci Enter o düğmeyi çalıştırır
        await p.keyboard.press('Enter');
        if(tip==='gida'){
          ok(await gorunur(dialog,4000)&&duz(await dialog.innerText()).includes(duz(t.ad[i])),ad+': K4 odak "'+t.bilgi[i]+'" bilgi düğmesinde değil (ikinci Enter pencereyi açmadı)');
          await p.keyboard.press('Escape');
        }else ok(await yerlesince(()=>b.getAttribute('aria-expanded',{timeout:3000}),4000)==='false',ad+': K4 odak "'+t.bilgi[i]+'" bilgi düğmesinde değil (ikinci Enter kapatmadı)');
      }
    }
    // K5
    const e=dahaD(p,d);
    if(await e.count()!==1){ok(false,ad+': K5 "+N daha" düğmesi yok');return}
    await e.click();
    const dort=bilgi(p,d,t.dorduncu);
    ok(await dort.count()===1,ad+': K5 (kurulum) "'+t.dorduncu+'" bilgi düğmesi bir tane değil');
    await yerles([dort]);
    const k=await kutuBekle(dort,x=>icinde(x,vp[0],alt));
    ok(icinde(k,vp[0],alt),ad+': K5 4. maddenin ("'+t.dorduncu+'") kartı ekranda değil ('+yaz(k)+')');
  }finally{await ctx.close()}
}

// K3 sınır durumları: tam 3, 4, ağır düzey önce, riskli madde yok
async function sinirIsi({br,B,opt,ok},durum){
  const d=DIL.tr,[ad,tip,metin,adlar,duzeyler,n,ilkBilgi]=durum;
  const {ctx,p,errs}=await sayfa(br,B,opt,d,tip,[390,844]);
  try{
    await yapistir(p,d,metin);
    const b=bilgi(p,d,ilkBilgi);
    if(ilkBilgi)ok(await gorunur(b,5000)&&await b.count()===1,ad+' (kurulum): "'+ilkBilgi+'" kartı yok');
    if(adlar.length)await k3(p,d,adlar,duzeyler,n,ok,ad);
    else{
      ok(await gorunur(p.getByText(d.temiz),5000),ad+' (kurulum): "'+d.temiz+'" yazmıyor');
      await O.bekle(500);
      ok(await grupAl(p,d).count()===0,ad+': K3 riskli madde yokken "'+d.grup+'" grubu var');
    }
    ok(errs.length===0,ad+': sayfa/konsol hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}
const SINIR=[
  ['tam üç','gida',TARTI+'E102, E110, E250.',['E102 · Tartrazin','E110 · Gün batımı sarısı FCF','E250 · Sodyum nitrit'],['Uyarı','Uyarı','Uyarı'],0,'Tartrazin'],
  ['dört','gida',TARTI+'E102, E110, E250, E951.',['E102 · Tartrazin','E110 · Gün batımı sarısı FCF','E250 · Sodyum nitrit'],['Uyarı','Uyarı','Uyarı'],1,'Tartrazin'],
  ['ağır düzey önce','gida',TARTI+'E621, E330, E102.',['E102 · Tartrazin','E621 · Monosodyum glutamat'],['Uyarı','Dikkat'],0,'Tartrazin'],
  ['risksiz gıda','gida',TARTI+'E330.',[],[],0,'Sitrik asit'],
  ['risksiz kozmetik','koz','Ingredients: Aqua, Glycerin.',[],[],0,null],
];

// Fotoğraf (Galeriden) yolu: K1, K2, K8, K10
async function fotoIsi({br,B,opt,ok},dil,tip,vp,tema){
  const d=DIL[dil],t=d.tip[tip],ad='foto '+dil+' '+tip+' '+vp.join('x')+' '+tema;
  const {ctx,p,errs}=await sayfa(br,B,opt,d,tip,vp,tema);
  try{
    await O.workerKur(p,{ocr:{govde:{text:t.metin}}});
    await O.dosyaVerGaleri(p,O.DIL[dil]);
    const reg=p.getByRole('region',{name:d.ozet,exact:true}),kart=bilgi(p,d,t.bilgi[0]);
    if(!await gorunur(reg,15000))throw new Error('sonuç gelmedi');
    ok(await reg.count()===1&&await gorunur(kart,5000),ad+' (kurulum): sonuç bölümü ya da "'+t.bilgi[0]+'" kartı yok');
    await yerles([reg,kart]);
    await cipOlc(p,d,t,vp,ok,ad);
    if(vp[0]===320)await sonDenetim(p,errs,vp[0],ok,ad);
    else ok(errs.length===0,ad+': K10 sayfa/konsol hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

// K9: barkod bulunamaz > içerik fotoğrafı > kaydetme sorusu kaydırmadan; "Kaydet" > teşekkür kartı
async function barkodIsi({br,B,opt,ok},vp,riskli){
  const d=DIL.tr,[vw]=vp,ad='katkı '+vp.join('x')+(riskli?' riskli':' risksiz');
  const metin=TARTI.replace(/, $/,riskli?', E102, E110, E250.':'.');
  const {ctx,p,errs}=await sayfa(br,B,opt,d,null,vp);
  try{
    await O.workerKur(p,{ocr:{govde:{text:metin}}});
    await O.barkodAra(p,O.DIL.tr,O.YOK);
    const yukle=p.getByText('Galeriden ya da dosyadan fotoğraf yükle');
    if(!await gorunur(yukle,20000))throw new Error('bulunamadı kartının fotoğraf düğmesi yok');
    await O.dosyaVerKamera(p,yukle.first());
    const kaydet=p.getByRole('button',{name:'Kaydet',exact:true}),hayir=p.getByRole('button',{name:'Hayır',exact:true}),
      onay=p.getByRole('checkbox',{name:'Bundan sonra sormadan aynısını yap'}),satir=p.getByText('Bundan sonra sormadan aynısını yap',{exact:true}),
      soru=p.getByText('Bu ürünün içeriğini başka kullanıcılar için kaydedelim mi?');
    if(!await gorunur(soru,15000))throw new Error('kaydetme sorusu gelmedi');
    await yerles([soru,hayir,satir]);
    const alt=await navUst(p);
    // Aynı adlı ikinci bir "Kaydet" (sonucu kaydet) olabilir: soru kartınınki "Hayır" ile aynı satırdaki
    const hk=await kutu(hayir);
    ok(!!hk,ad+' (kurulum): "Hayır" düğmesi bir tane değil');
    let kd=null,kk=null;
    for(let i=0,n=await kaydet.count();i<n;i++){const b=await kaydet.nth(i).boundingBox();if(b&&hk&&Math.abs(b.y-hk.y)<=60){kd=kaydet.nth(i);kk=b}}
    ok(!!kk,ad+' (kurulum): sorunun "Kaydet" düğmesi bulunamadı');
    ok(await onay.count()===1,ad+' (kurulum): "hatırla" onay kutusu bir tane değil');
    const ok_=await kutu(onay),sk=await kutu(satir);
    for(const [ne,b] of [['Kaydet',kk],['Hayır',hk],['hatırla onay kutusu',ok_],['hatırla satırı',sk]])
      ok(icinde(b,vw,alt),ad+': K9 '+ne+' kaydırmadan tam görünmüyor ('+yaz(b)+', alt çubuk y='+Math.round(alt)+')');
    ok(await gorunur(p.getByText(/ve okunan içerik metni kaydedilir/),2000),ad+': K9 "neyin kaydedildiği" metni yok');
    ok(await gorunur(p.getByText(/Fotoğraf, konum ya da kişisel bilgi gönderilmez/),2000),ad+': K9 gizlilik cümlesi yok');
    if(riskli){
      const c=cipler(p,d);
      if(!await gorunur(c,2000))ok(false,ad+': K9 özetle aynı ekranda çip yok ("'+d.grup+'" grubu yok)');
      else{const b=await c.first().boundingBox();ok(icinde(b,vw,alt),ad+': K9 ilk çip soruyla aynı ekranda değil ('+yaz(b)+', alt çubuk y='+Math.round(alt)+')')}
    }else ok(await grupAl(p,d).count()===0,ad+': K3 risksiz içerikte çip grubu var');
    if(kd){
      await kd.click();
      const durum=p.getByRole('status').filter({hasText:'Teşekkürler!'});
      if(!await gorunur(durum,8000))ok(false,ad+': K9 teşekkür kartı gelmedi');
      else{
        const baslik=durum.getByText('Teşekkürler!',{exact:true}),kapat=durum.getByRole('button',{name:'Kapat',exact:true});
        await yerles([baslik,kapat]);
        for(const [ne,l] of [['başlığı',baslik],['Kapat düğmesi',kapat]]){
          const b=await kutu(l);ok(icinde(b,vw,alt),ad+': K9 teşekkür kartının '+ne+' görünmüyor ('+yaz(b)+', alt çubuk y='+Math.round(alt)+')');
        }
      }
    }
    await sonDenetim(p,errs,vw,ok,ad);
  }finally{await ctx.close()}
}

module.exports=async ortam=>{
  const {ok}=ortam,isler=[];
  const is=(ad,f)=>isler.push([ad,f]);
  for(const dil of ['tr','en'])for(const tip of ['gida','koz','tem'])is('yapıştır '+dil+' '+tip,()=>yapistirIsi(ortam,dil,tip));
  for(const s of SINIR)is('sınır '+s[0],()=>sinirIsi(ortam,s));
  for(const vp of [[320,568],[390,844],[568,320]])for(const tip of ['gida','koz','tem'])for(const tema of ['light','dark'])
    is('foto '+tip+' '+vp.join('x')+' '+tema,()=>fotoIsi(ortam,'tr',tip,vp,tema));
  for(const tip of ['gida','koz','tem'])is('foto en '+tip,()=>fotoIsi(ortam,'en',tip,[390,844],'light'));
  for(const vp of [[390,844],[375,667],[320,568]])for(const riskli of [false,true])
    is('katkı '+vp.join('x')+(riskli?' riskli':' risksiz'),()=>barkodIsi(ortam,vp,riskli));
  let i=0;
  const isci=async()=>{while(i<isler.length){const [ad,f]=isler[i++];try{await f()}catch(e){ok(false,ad+': bölüm çöktü: '+e.message.split('\n')[0])}}};
  await Promise.all([isci(),isci(),isci(),isci()]);
};
