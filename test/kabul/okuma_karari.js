// Kabul testi: fotoğraf okuma kararı ve süresi (kullanıcının isteği: "Uminin fotoğraf okuma süresi çok uzun ve google a gidiyor
// buna native bir çözüm sağlamamız lazım 1 saniyen kısa sürede okuması gerekli minimum maliyetle çalışmalı").
// Ölçütler (TR ve EN arayüzde; aksi yazılmadıkça 390x844):
//  K1. Güven bandı (köprü var): a) >= 0,80 cihaz metni, "telefonda", Worker'a istek yok, not yok. b) 0,50-0,80 cihaz metni
//      HEMEN analiz edilir, Worker'a istek yok, "doğrulanıyor" hiç görünmez, "Okuma net değil" notu özetin üstünde. c) Aynı
//      bantta madde bulunamasa da not görünür. d) < 0,50 ya da boş metin: "doğrulanıyor", tam 1 Worker isteği, yanıta dek sonuç
//      yok, sonra Worker metni ve "Google Vision"; not yok. e) Orta banttan sonra metin elle değişince not kalkar.
//  K2. Okuma sürerken durum iletisi kaydırmadan görünür alandadır (390x844, 320x568; köprü ve web).
//  K3. Okuma bitince özet ve "Sonuç" başlığı kaydırmadan görünür alandadır (3 ekran; ilk ve ikinci okuma; köprü ve web).
//  K4. Web'de okunamayınca anlaşılır ileti ve "Yeniden dene"; tavan/kisi'de düğme yok (390x844, 320x568).
//  K5. Açılamayan dosya: açık ileti, Worker'a/köprüye istek yok; sonra geçerli fotoğraf normal okunur (web ve köprü).
// Dış yüzler taklit edilir: yerel köprü (yalnız metinOku; eski kabuk: durum/tara/sec yok), Worker (p.route). "Kapı": taklit,
// test açana dek yanıt vermez; böylece "okuma sürerken" durumu süreye bağlı kalmadan ölçülür.
const {ac,gorunur,yerlesince,bolumAc}=require('./_ortak.js');
const {bekle,bekleKosul,workerKur,pngBoyut}=require('./_okuma_ortak.js');

const DIL={
  tr:{loc:'tr-TR',galeri:'Galeriden',ozet:'Özet',sonuc:'Sonuç',metinBaslik:'Okunan Metin',ph:/Okunan metin burada görünür/,
    tamam:/Okuma tamamlandı/,telefonda:/Okuma tamamlandı \(\d+(?:[.,]\d+)? sn, telefonda\)\./,
    vision:/Okuma tamamlandı \(\d+(?:[.,]\d+)? sn, Google Vision\)\./,
    okuCihaz:'Telefonda okunuyor…',okuWeb:'Google Vision ile okunuyor…',dogrulaniyor:/Okuma doğrulanıyor…/,
    not:/^\s*Okuma net değil; sonuç eksik olabilir\./,notGovde:/Okuma net değil/,analiz:/Alerjenler/,alerjen:/Alerjenler[\s\S]*Süt/,
    baglanti:'Okunamadı: bağlantı kurulamadı. Yeniden deneyin ya da metni yapıştırın.',tekrar:'Yeniden dene',
    gecici:'Fotoğraf okuma şu an kullanılamıyor',tavan:'Bu ayın fotoğraf okuma kapasitesi doldu',
    kisi:'Bugün bu bağlantıdan yapılabilecek fotoğraf okuma sayısı doldu',acilamadi:'Bu dosya açılamadı. Başka bir fotoğraf seçin.',
    cihaz:'İçindekiler: Buğday unu, süt tozu, E322.',ikinci:'İçindekiler: Buğday unu, süt tozu, E330.',
    worker:'İçindekiler: Buğday unu, süt tozu, E330.',bos:'İçindekiler: su, tuz.',elle:'İçindekiler: Buğday unu, süt tozu, E322, E330.'},
  en:{loc:'en-US',galeri:'From gallery',ozet:'Summary',sonuc:'Result',metinBaslik:'Text Read',ph:/text that was read appears here/i,
    tamam:/Reading complete/,telefonda:/Reading complete \(\d+(?:[.,]\d+)? s, on your phone\)\./,
    vision:/Reading complete \(\d+(?:[.,]\d+)? s, Google Vision\)\./,
    okuCihaz:'Reading on your phone…',okuWeb:'Reading with Google Vision…',dogrulaniyor:/Verifying the reading…/,
    not:/^\s*The reading isn[’']t clear, so the result may be incomplete\./,notGovde:/The reading isn[’']t clear/,
    analiz:/Allergens/,alerjen:/Allergens[\s\S]*Milk/i,
    baglanti:/Couldn[’']t read: no connection\. Try again or paste the text\./,tekrar:'Try again',
    gecici:'Photo reading is unavailable right now',tavan:'This month\'s photo reading capacity is full',
    kisi:'Today\'s photo reading limit for this connection has been reached',acilamadi:/This file couldn[’']t be opened\. Choose another photo\./,
    cihaz:'Ingredients: Wheat flour, milk powder, E322.',ikinci:'Ingredients: Wheat flour, milk powder, E330.',
    worker:'Ingredients: Wheat flour, milk powder, E330.',bos:'Ingredients: water, salt.',elle:'Ingredients: Wheat flour, milk powder, E322, E330.'},
};
const HAM=/Failed to fetch|TypeError|NetworkError|Load failed|AbortError/i;
const FOTO=pngBoyut(1200,1600);
const E390={width:390,height:844},E375={width:375,height:667},E320={width:320,height:568};
const boy=e=>e.width+'x'+e.height;
const kapiYap=()=>{let ac_;const p=new Promise(r=>{ac_=r});return {p,ac:ac_}};
const govde=p=>p.locator('body').innerText();
const duz=t=>t.replace(/\n+/g,' | ').slice(0,300);

// Bağlam + sayfa. kopru: null (web) ya da {text,guven,kapi,ms} (çağrılar arasında değiştirilebilir); worker: workerKur cfg.ocr
async function kur(br,B,opt,d,{kopru,worker,ekran}){
  const ctx=await br.newContext({...opt,locale:d.loc,viewport:ekran||E390});
  const s={ctx,d,ekran:ekran||E390,kopru,kopruSayisi:0,cfg:{ocr:worker||{mod:'abort'}}};
  if(kopru){
    await ctx.exposeBinding('kopruOku',async()=>{s.kopruSayisi++;const k=s.kopru;if(k.kapi)await k.kapi;if(k.ms)await bekle(k.ms);return {text:k.text,guven:k.guven}});
    await ctx.addInitScript(()=>{window.Capacitor={isNativePlatform:()=>true,Plugins:{YerelOku:{
      metinOku:async()=>{const c=await window.kopruOku();return {text:c.text,guven:c.guven,kutu_surum:1,kutu:[],boyut:[1200,1600]}}}}}});
  }
  const r=await ac(ctx,B+'ocr.html');
  s.p=r.p;s.errs=r.errs;
  s.w=await workerKur(s.p,s.cfg);
  return s;
}
const foto=(s,ad,buffer)=>s.p.getByLabel(s.d.galeri,{exact:true}).setInputFiles({name:ad||'etiket.png',mimeType:'image/png',buffer:buffer||FOTO});

// Görünen metinde ifade belirene dek yoklar
const metinVar=(s,re,ms)=>bekleKosul(async()=>re.test(await govde(s.p)),ms||15000);
// Eşleşen öğelerden ilk görünenin kutusu (kaydırmaz)
async function kutuOf(loc){
  const n=await loc.count();
  for(let i=0;i<n;i++){const e=loc.nth(i);if(await e.isVisible()){const b=await e.boundingBox();if(b)return b}}
  return null;
}
// Görünür alanın alt sınırı: alt menünün üst kenarı
async function altSinir(s){const n=await kutuOf(s.p.getByRole('navigation'));return n?n.y:null}
async function alanda(s,loc){
  const b=await kutuOf(loc),alt=await altSinir(s);
  return {tamam:!!b&&alt!==null&&b.y>=0&&b.y+b.height<=alt+0.5,not:JSON.stringify({oge:b&&{ust:Math.round(b.y),alt:Math.round(b.y+b.height)},menuUst:alt&&Math.round(alt)})};
}
async function ozetOlc(s){
  const o=await kutuOf(s.p.getByRole('region',{name:s.d.ozet,exact:true}));
  const h=await kutuOf(s.p.getByRole('heading',{name:s.d.sonuc,exact:true}));
  const alt=await altSinir(s);
  return {ozet:o&&{ust:Math.round(o.y),boy:Math.round(o.height)},baslik:h&&{ust:Math.round(h.y),alt:Math.round(h.y+h.height)},menuUst:alt&&Math.round(alt)};
}
const ozetTamam=m=>!!m.ozet&&!!m.baslik&&m.menuUst!==null&&m.ozet.ust>=0&&m.ozet.ust+Math.min(m.ozet.boy,90)<=m.menuUst&&m.baslik.ust>=0&&m.baslik.alt<=m.menuUst;

// ---- K1 ----
async function k1a(s,ok,ad,guven){
  const d=s.d;await foto(s);
  ok(await metinVar(s,d.telefonda),ad+': "'+d.telefonda.source+'" durumu görünmedi. Ekran: '+duz(await govde(s.p)));
  ok(await metinVar(s,/E322/),ad+': cihaz metni analiz edilmedi (E322 yok)');
  await bekle(1500); // bekleme-bilerek: geç gelecek bir Worker isteği ya da not için gözlem penceresi
  const t=await govde(s.p);
  ok(s.w.ocr===0,ad+': Worker\'a '+s.w.ocr+' OCR isteği gitti (0 bekleniyordu)');
  ok(s.kopruSayisi===1,ad+': köprü '+s.kopruSayisi+' kez çağrıldı (1 bekleniyordu)');
  ok(!d.notGovde.test(t),ad+': yüksek güvende "Okuma net değil" notu görünüyor');
}
async function k1b(s,ok,ad){
  const d=s.d;let dogrulama=false,bitti=0;const son=Date.now()+20000;
  await foto(s);
  // yükleme anından sonuçtan 2,5 sn sonrasına dek sürekli yoklanır ("hiçbir an görünmez")
  while(Date.now()<son){
    const t=await govde(s.p);
    if(d.dogrulaniyor.test(t))dogrulama=true;
    if(!bitti&&d.tamam.test(t)&&/E3[23][02]/.test(t))bitti=Date.now();
    if(bitti&&Date.now()-bitti>2500)break;
    await bekle(60);
  }
  const t=await govde(s.p);
  ok(!dogrulama,ad+': "Okuma doğrulanıyor…" göründü');
  ok(d.telefonda.test(t),ad+': durum "telefonda" biçiminde değil. Ekran: '+duz(t));
  ok(/E322/.test(t)&&!/E330/.test(t)&&d.alerjen.test(t),ad+': sonuç cihaz metninin analizi değil (E322 ve süt alerjeni beklenir, Worker\'ın E330\'u beklenmez)');
  ok(s.w.ocr===0,ad+': Worker\'a '+s.w.ocr+' OCR isteği gitti (0 bekleniyordu)');
  const n=s.p.getByText(d.not);
  ok(await gorunur(n,5000),ad+': "Okuma net değil" notu görünmüyor');
  const nb=await kutuOf(n),ob=await kutuOf(s.p.getByRole('region',{name:d.ozet,exact:true})),hb=await kutuOf(s.p.getByRole('heading',{name:d.sonuc,exact:true}));
  ok(!!nb&&!!ob&&nb.y<ob.y,ad+': not özet bölgesinden önce değil (not '+(nb&&Math.round(nb.y))+', özet '+(ob&&Math.round(ob.y))+')');
  ok(!!nb&&!!hb&&nb.y>hb.y,ad+': not sonuç bölümünde ("'+d.sonuc+'" başlığının altında) değil (not '+(nb&&Math.round(nb.y))+', başlık '+(hb&&Math.round(hb.y))+')');
}
async function k1c(s,ok,ad){
  await foto(s);
  ok(await gorunur(s.p.getByText(s.d.not),15000),ad+': madde bulunamayan okumada "Okuma net değil" notu görünmüyor. Ekran: '+duz(await govde(s.p)));
  ok(s.w.ocr===0,ad+': Worker\'a '+s.w.ocr+' OCR isteği gitti (0 bekleniyordu)');
}
async function k1d(s,ok,ad,kapi){
  const d=s.d;await foto(s);
  ok(await gorunur(s.p.getByText(d.dogrulaniyor),15000),ad+': "Okuma doğrulanıyor…" görünmedi. Ekran: '+duz(await govde(s.p)));
  const yasak=new Set(),son=Date.now()+1500;
  while(Date.now()<son){
    const t=await govde(s.p);
    if(d.tamam.test(t))yasak.add('Okuma tamamlandı');
    if(d.analiz.test(t)||/E3[23][02]/.test(t)||await kutuOf(s.p.getByRole('region',{name:d.ozet,exact:true})))yasak.add('analiz sonucu');
    await bekle(100);
  }
  ok(yasak.size===0,ad+': Worker yanıtlamadan görünmemesi gerekenler göründü: '+[...yasak].join(', '));
  kapi.ac();
  ok(await metinVar(s,d.vision),ad+': yanıttan sonra "Google Vision" tamamlandı durumu yok. Ekran: '+duz(await govde(s.p)));
  ok(await metinVar(s,/E330/),ad+': Worker metni analiz edilmedi (E330 yok)');
  await bekle(800); // bekleme-bilerek: ikinci bir istek ya da geç not için gözlem penceresi
  const t=await govde(s.p);
  ok(!/E322/.test(t),ad+': cihaz metninin maddesi (E322) sonuçta');
  ok(!d.notGovde.test(t),ad+': Worker okumasından sonra "Okuma net değil" notu görünüyor');
  ok(s.w.ocr===1,ad+': Worker\'a '+s.w.ocr+' OCR isteği gitti (1 bekleniyordu)');
}
async function k1e(s,ok,ad){
  const d=s.d;await foto(s);
  ok(await metinVar(s,d.tamam),ad+': okuma tamamlanmadı');
  ok(await gorunur(s.p.getByText(d.not),8000),ad+': orta bantta "Okuma net değil" notu görünmüyor (ön koşul)');
  const kutu=s.p.getByPlaceholder(d.ph);
  ok(await bolumAc(s.p.getByText(d.metinBaslik,{exact:true}),kutu,1000),ad+': okunan metin kutusu açılamadı');
  await kutu.fill(d.elle);
  ok(await metinVar(s,/E330/),ad+': elle eklenen madde (E330) sonuçta görünmedi');
  ok(await bekleKosul(async()=>!d.notGovde.test(await govde(s.p)),6000),ad+': metin elle değişince "Okuma net değil" notu kalkmadı');
}

// ---- K2 ----
async function k2(s,ok,ad,kapi,ileti){
  await foto(s);
  const loc=s.p.getByText(ileti);
  ok(await gorunur(loc,15000),ad+': "'+ileti+'" görünmedi. Ekran: '+duz(await govde(s.p)));
  let son={tamam:false,not:'-'};
  await bekle(1500); // bekleme-bilerek: ölçüt "köprü/Worker 1,5 sn gecikmeli"; okuma bu süre boyunca sürer
  await bekleKosul(async()=>(son=await alanda(s,loc)).tamam,3000);
  ok(son.tamam,ad+': okuma sürerken "'+ileti+'" kaydırmadan görünür alanda değil '+son.not);
  kapi.ac();
  ok(await metinVar(s,s.d.tamam),ad+': okuma tamamlanmadı');
}

// ---- K3 ----
async function sonucOlc(s,ok,ad,kod){
  ok(await metinVar(s,new RegExp(kod))&&await metinVar(s,s.d.tamam),ad+': okuma sonucu gelmedi ('+kod+'). Ekran: '+duz(await govde(s.p)));
  await bekleKosul(async()=>ozetTamam(await ozetOlc(s)),6000);
  // rozet kartı gibi ek kartlar sonradan yerleşebilir: ölçüm, yer değişmez olunca yapılır
  const m=JSON.parse(await yerlesince(async()=>JSON.stringify(await ozetOlc(s)),8000,700));
  ok(ozetTamam(m),ad+': özet/"'+s.d.sonuc+'" kaydırmadan görünür alanda değil '+JSON.stringify(m));
}
async function k3(s,ok,ad,web){
  await foto(s);
  await sonucOlc(s,ok,ad+' ilk okuma','E322');
  // Kullanıcı ikinci fotoğraf için yukarı, "Galeriden"e döner (ölçümden önceki kullanıcı hareketi); sonra yine kaydırma yok
  await s.p.mouse.move(s.ekran.width/2,s.ekran.height/2);
  await s.p.mouse.wheel(0,-20000);
  ok(await bekleKosul(async()=>{const b=await kutuOf(s.p.getByText(s.d.galeri,{exact:true}));return !!b&&b.y>=0},6000),ad+': sayfanın başına dönülemedi');
  await yerlesince(async()=>JSON.stringify(await kutuOf(s.p.getByText(s.d.galeri,{exact:true}))),5000,300);
  if(web)s.cfg.ocr={govde:{text:s.d.ikinci}};else s.kopru.text=s.d.ikinci;
  await foto(s,'ikinci.png');
  await sonucOlc(s,ok,ad+' ikinci okuma','E330');
}

// ---- K4 ----
async function iletiAlanda(s,ok,ad,ileti){
  const loc=s.p.getByText(ileti);
  const var_=await gorunur(loc,15000);
  ok(var_,ad+': ileti "'+(ileti.source||ileti)+'" görünmedi. Ekran: '+duz(await govde(s.p)));
  let son={tamam:false,not:'-'};
  if(var_)await bekleKosul(async()=>(son=await alanda(s,loc)).tamam,4000);
  ok(son.tamam,ad+': ileti kaydırmadan görünür alanda değil '+son.not);
}
async function dugmeAlanda(s,ok,ad){
  const dg=s.p.getByRole('button',{name:s.d.tekrar,exact:true});
  const var_=await gorunur(dg,5000);
  ok(var_,ad+': "'+s.d.tekrar+'" düğmesi görünmüyor');
  let son={tamam:false,not:'-'};
  if(var_)await bekleKosul(async()=>(son=await alanda(s,dg)).tamam,4000);
  ok(son.tamam,ad+': "'+s.d.tekrar+'" düğmesi kaydırmadan görünür alanda değil '+son.not);
  return var_?dg:null;
}
async function k4ab(s,ok,ad){
  const d=s.d;await foto(s);
  await iletiAlanda(s,ok,ad,d.baglanti);
  const t=await govde(s.p);
  ok(!HAM.test(t),ad+': ham hata metni ekranda: '+((t.match(new RegExp('.{0,60}(?:'+HAM.source+').{0,40}','i'))||[''])[0]));
  const dg=await dugmeAlanda(s,ok,ad);
  if(!dg)return;
  const once=s.w.ocr;
  s.cfg.ocr={govde:{text:d.worker}};
  await dg.first().click();
  ok(await metinVar(s,/E330/),ad+': yeniden denemede sonuç çizilmedi');
  ok(await metinVar(s,d.tamam),ad+': yeniden denemede okuma tamamlandı durumu yok');
  await bekle(800); // bekleme-bilerek: fazladan bir istek gelirse sayılsın
  ok(s.w.ocr===once+1,ad+': "'+d.tekrar+'" ile Worker\'a '+(s.w.ocr-once)+' istek gitti (1 bekleniyordu)');
  ok(await s.p.getByText(d.baglanti).count()===0||!await kutuOf(s.p.getByText(d.baglanti)),ad+': başarıdan sonra hata iletisi duruyor');
  ok(!await kutuOf(s.p.getByRole('button',{name:d.tekrar,exact:true})),ad+': başarıdan sonra "'+d.tekrar+'" düğmesi duruyor');
}
async function k4c(s,ok,ad){
  await foto(s);
  ok(await gorunur(s.p.getByText(s.d.gecici),15000),ad+': "kullanılamıyor" iletisi görünmedi. Ekran: '+duz(await govde(s.p)));
  await dugmeAlanda(s,ok,ad);
}
async function k4d(s,ok,ad,ileti){
  await foto(s);
  ok(await gorunur(s.p.getByText(ileti),15000),ad+': "'+ileti+'" iletisi görünmedi. Ekran: '+duz(await govde(s.p)));
  await yerlesince(()=>govde(s.p),6000,500);
  ok(!await kutuOf(s.p.getByRole('button',{name:s.d.tekrar,exact:true})),ad+': "'+s.d.tekrar+'" düğmesi görünüyor (yeniden denemek işe yaramaz)');
}

// ---- K5 ----
async function k5(s,ok,ad,web){
  const d=s.d;
  await foto(s,'bozuk.png',Buffer.from('bu bir resim değil, düz yazı'));
  ok(await gorunur(s.p.getByText(d.acilamadi),10000),ad+': "bu dosya açılamadı" iletisi görünmedi. Ekran: '+duz(await govde(s.p)));
  await bekle(1000); // bekleme-bilerek: geç gidecek bir okuma isteği sayılsın
  ok(s.w.ocr===0,ad+': açılamayan dosya Worker\'a gönderildi ('+s.w.ocr+' istek)');
  ok(s.kopruSayisi===0,ad+': açılamayan dosya köprüye gönderildi ('+s.kopruSayisi+' çağrı)');
  await foto(s);
  ok(await metinVar(s,web?/E330/:/E322/),ad+': sonraki geçerli fotoğrafın sonucu gelmedi. Ekran: '+duz(await govde(s.p)));
  ok(await metinVar(s,d.tamam),ad+': sonraki geçerli fotoğrafta okuma tamamlanmadı');
  ok(await bekleKosul(async()=>!await kutuOf(s.p.getByText(d.acilamadi)),5000),ad+': geçerli okumadan sonra "açılamadı" iletisi duruyor');
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  // her durum kendi bağlamında; biri çökerse ötekiler sürer
  const durum=(ad,d,ayar,fn)=>isler.push(async()=>{
    let s;
    try{
      s=await kur(br,B,opt,d,ayar);
      await fn(s,ad);
      ok(s.errs.length===0,ad+': sayfa hatası: '+s.errs.join(' | '));
    }catch(e){ok(false,ad+': durum çöktü: '+e.message.split('\n')[0])}
    finally{if(s)await s.ctx.close()}
  });
  for(const [dil,d] of Object.entries(DIL)){
    const A=dil.toUpperCase();
    const wk=()=>({ms:2000,govde:{text:d.worker}});
    for(const g of [0.80,0.95])durum('K1a '+A+' güven '+g,d,{kopru:{text:d.cihaz,guven:g},worker:wk()},(s,ad)=>k1a(s,ok,ad,g));
    for(const g of [0.50,0.65,0.79])durum('K1b '+A+' güven '+g,d,{kopru:{text:d.cihaz,guven:g},worker:wk()},(s,ad)=>k1b(s,ok,ad));
    for(const [et,metin] of [['eşleşmesiz',d.bos],['anlamsız','xqzv prrt lmn']])durum('K1c '+A+' '+et,d,{kopru:{text:metin,guven:0.65},worker:wk()},(s,ad)=>k1c(s,ok,ad));
    for(const [et,metin,g] of [['güven 0.49',d.cihaz,0.49],['güven 0.30',d.cihaz,0.30],['boş metin','',0.95]]){
      const kapi=kapiYap();
      durum('K1d '+A+' '+et,d,{kopru:{text:metin,guven:g},worker:{kapi:kapi.p,govde:{text:d.worker}}},(s,ad)=>k1d(s,ok,ad,kapi).finally(kapi.ac));
    }
    durum('K1e '+A,d,{kopru:{text:d.cihaz,guven:0.65},worker:{govde:{text:d.cihaz}}},(s,ad)=>k1e(s,ok,ad));
    for(const ekran of [E390,E320]){
      const k=kapiYap(),w=kapiYap();
      durum('K2 '+A+' köprü '+boy(ekran),d,{ekran,kopru:{text:d.cihaz,guven:0.95,kapi:k.p}},(s,ad)=>k2(s,ok,ad,k,d.okuCihaz).finally(k.ac));
      durum('K2 '+A+' web '+boy(ekran),d,{ekran,worker:{kapi:w.p,govde:{text:d.cihaz}}},(s,ad)=>k2(s,ok,ad,w,d.okuWeb).finally(w.ac));
      durum('K4ab '+A+' '+boy(ekran),d,{ekran,worker:{mod:'abort'}},(s,ad)=>k4ab(s,ok,ad));
      durum('K4c '+A+' '+boy(ekran),d,{ekran,worker:{durum:503,hataGovde:{error:'x',kod:'gecici'}}},(s,ad)=>k4c(s,ok,ad));
      for(const [kod,st,ileti] of [['tavan',503,d.tavan],['kisi',429,d.kisi]])
        durum('K4d '+A+' '+kod+' '+boy(ekran),d,{ekran,worker:{durum:st,hataGovde:{error:'x',kod}}},(s,ad)=>k4d(s,ok,ad,ileti));
    }
    // kisi 503 ile de gelse düğme çıkmamalı (ölçüt "503 + kod tavan ya da kisi")
    durum('K4d '+A+' kisi 503',d,{worker:{durum:503,hataGovde:{error:'x',kod:'kisi'}}},(s,ad)=>k4d(s,ok,ad,d.kisi));
    for(const ekran of [E390,E375,E320]){
      durum('K3 '+A+' köprü '+boy(ekran),d,{ekran,kopru:{text:d.cihaz,guven:0.95}},(s,ad)=>k3(s,ok,ad,false));
      durum('K3 '+A+' web '+boy(ekran),d,{ekran,worker:{govde:{text:d.cihaz}}},(s,ad)=>k3(s,ok,ad,true));
    }
    durum('K5 '+A+' web',d,{worker:{govde:{text:d.worker}}},(s,ad)=>k5(s,ok,ad,true));
    durum('K5 '+A+' köprü',d,{kopru:{text:d.cihaz,guven:0.95},worker:{govde:{text:d.worker}}},(s,ad)=>k5(s,ok,ad,false));
  }
  // aynı anda en çok 5 bağlam (yüklü makinede zaman aşımı olmasın)
  let i=0;
  await Promise.all(Array.from({length:5},async()=>{while(i<isler.length)await isler[i++]()}));
};
