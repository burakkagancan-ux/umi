// Kabul testi: mağaza uygulamasının yeni kabuğunda yerel kamera tarayıcısı ve yerel galeri seçici (kullanıcının isteği: "Uminin
// fotoğraf okuma süresi çok uzun ve google a gidiyor buna native bir çözüm sağlamamız lazım 1 saniyen kısa sürede okuması gerekli
// minimum maliyetle çalışmalı"). Fotoğraf telefonda, köprüden base64 geçirmeden okunur; eski kabukta ve web'de her şey bugünkü gibi.
// Ölçütler (TR ve EN; aksi yazılmadıkça 390x844):
//  T1 "Fotoğraf çek" → tara (diller, yazi, barkod:true), dosya seçici yok.   T2 fotoğraf → metinOku {kaynak, diller}, image yok.
//  T3 orta güven → sonuç + not.   T4 zayıf güven → doğrulanıyor, 1 Worker isteği.   T5 barkod → barkod sorgusu.
//  T6 vazgeç → hiçbir şey.   T7 kamera izni kapalı.   T8 tarayıcı hatası → sonraki dokunuş dosya seçici.
//  T9 web / eski kabuk / durum yok-false-hata / karma.   T10 galeri (sec).   T11 kırpma → metinOku {kaynak, kirp}.
//  T12 barkod kartından tarayıcı (barkod:false).   T13 isit; saglam:false → cihaz okuması yok.
//  T14 sonuç kaydırmadan görünür.   T15 okuma sürerken durum ve önizleme görünür.
// Dış yüzler taklit edilir: yerel köprü (exposeBinding; her çağrı ve argümanı Node tarafında kaydedilir, yanıt en az 50 ms
// gecikir), convertFileSrc'nin verdiği adres (sayfanın kendi kökeninde p.route ile 1200x1600 PNG), Worker (p.route).
const {ac,gorunur,yerlesince}=require('./_ortak.js');
const {bekle,bekleKosul,workerKur,pngBoyut,barkodAra,DIL:ORTAK,YOK}=require('./_okuma_ortak.js');

const DIL={
  tr:{loc:'tr-TR',cek:'Fotoğraf çek',galeri:'Galeriden',ozet:'Özet',sonuc:'Sonuç',secilen:'Seçilen fotoğraf',
    tamam:/Okuma tamamlandı/,telefonda:/Okuma tamamlandı \(\d+(?:[.,]\d+)? sn, telefonda\)\./,
    vision:/Okuma tamamlandı \(\d+(?:[.,]\d+)? sn, Google Vision\)\./,
    okuCihaz:'Telefonda okunuyor…',okuWeb:'Google Vision ile okunuyor…',dogrulaniyor:'Okuma doğrulanıyor…',
    not:/^\s*Okuma net değil; sonuç eksik olabilir\./,notGovde:/Okuma net değil/,alerjen:/Alerjenler[\s\S]*Süt/,
    izin:/Kamera izni kapalı\. Ayarlar[’']dan Umi için kamerayı açın ya da fotoğrafı galeriden seçin\./,ayarAc:'Ayarları aç',
    kamera:'Kamera açılamadı. Yeniden deneyin ya da fotoğrafı galeriden seçin.',secici:'Fotoğraf açılamadı. Yeniden deneyin.',
    kartFoto:'İçerik listesini fotoğrafla',yok:'Bu ürün henüz veritabanında yok',bulundu:k=>'Ürün bulundu ('+k+')',
    metin:'İçindekiler: Buğday unu, süt tozu, E322.',yeni:'İçindekiler: Buğday unu, süt tozu, E330.'},
  en:{loc:'en-US',cek:'Take photo',galeri:'From gallery',ozet:'Summary',sonuc:'Result',secilen:'Selected photo',
    tamam:/Reading complete/,telefonda:/Reading complete \(\d+(?:[.,]\d+)? s, on your phone\)\./,
    vision:/Reading complete \(\d+(?:[.,]\d+)? s, Google Vision\)\./,
    okuCihaz:'Reading on your phone…',okuWeb:'Reading with Google Vision…',dogrulaniyor:'Verifying the reading…',
    not:/^\s*The reading isn[’']t clear, so the result may be incomplete\./,notGovde:/The reading isn[’']t clear/,alerjen:/Allergens[\s\S]*Milk/i,
    izin:/Camera access is off\. Turn on the camera for Umi in Settings, or choose a photo from your gallery\./,ayarAc:'Open Settings',
    kamera:/The camera couldn[’']t be opened\. Try again or choose a photo from your gallery\./,secici:/The photo couldn[’']t be opened\. Try again\./,
    kartFoto:'Photograph the ingredient list',yok:'This product is not in the database yet',bulundu:k=>'Product found ('+k+')',
    metin:'Ingredients: Wheat flour, milk powder, E322.',yeni:'Ingredients: Wheat flour, milk powder, E330.'},
};
const KOD='8690504429210';
const FOTO=pngBoyut(1200,1600);
const E390={width:390,height:844},E320={width:320,height:568};
const boy=e=>e.width+'x'+e.height;
const kapiYap=()=>{let ac_;const p=new Promise(r=>{ac_=r});return {p,ac:ac_}};
const govde=p=>p.locator('body').innerText();
const duz=t=>t.replace(/\n+/g,' | ').slice(0,300);
const YENI_KABUK=['durum','tara','sec','metinOku','isit','ayarlar'];
const foto=kaynak=>({yol:'/tmp/umi/'+kaynak+'.jpg',kaynak,boyut:[1200,1600]});

// Bağlam + sayfa. o.web: Capacitor yok. o.islev: köprüde bulunan işlevler. Yanıtlar s.yanit'tan (çağrılar arasında değiştirilebilir);
// {red:'KOD'} → işlev o code ile reddeder. s.oku: metinOku'nun döndürdüğü {text,guven,kapi}.
async function kur(br,B,opt,d,o){
  o=o||{};
  const ekran=o.ekran||E390,ctx=await br.newContext({...opt,locale:d.loc,viewport:ekran});
  const s={ctx,d,ekran,cagri:[],secici:[],adres:[],gorsel:[],urun:[],durumYanit:false,isitYanit:false,islev:o.web?[]:(o.islev||YENI_KABUK),
    yanit:Object.assign({durum:{tarayici:true,secici:true},tara:foto('k1'),sec:foto('k2'),isit:{saglam:true},ayarlar:{}},o.yanit),
    oku:Object.assign({text:d.metin,guven:0.95},o.oku),cfg:Object.assign({ocr:{govde:{text:d.yeni}}},o.cfg)};
  if(!o.web){
    await ctx.exposeBinding('kopruCagri',async(src,ad,arg)=>{
      s.cagri.push({ad,arg:arg||{}});
      await bekle(50); // bekleme-bilerek: gerçek köprü yanıtı en az bir kare gecikir
      if(ad==='metinOku'){
        const k=s.oku;if(k.kapi)await k.kapi;
        return {deger:{text:k.text,guven:k.guven,kutu_surum:1,kutu:[],boyut:[1200,1600]}};
      }
      const y=s.yanit[ad];
      if(ad==='durum')s.durumYanit=true;
      if(ad==='isit')s.isitYanit=true;
      return y&&y.red?{red:y.red}:{deger:y};
    });
    await ctx.addInitScript(islevler=>{
      const P={};
      for(const ad of islevler)P[ad]=async arg=>{
        const c=await window.kopruCagri(ad,arg);
        if(c.red)throw Object.assign(new Error(c.red),{code:c.red});
        return c.deger;
      };
      window.Capacitor={isNativePlatform:()=>true,convertFileSrc:yol=>location.origin+'/__yerel__'+yol,Plugins:{YerelOku:P}};
    },s.islev);
  }
  const r=await ac(ctx,B+'ocr.html');
  s.p=r.p;s.errs=r.errs;
  s.p.on('filechooser',fc=>s.secici.push(fc));
  s.p.on('request',q=>{
    const u=q.url();
    if(!/workers\.dev/.test(u))return;
    if(q.method()==='GET'&&u.includes('/urun/'))s.urun.push(u);
    if(q.method()==='POST'){try{const g=JSON.parse(q.postData()||'');if('image' in g)s.gorsel.push(g.image)}catch(e){}}
  });
  await s.p.route(/\/__yerel__\//,q=>{s.adres.push(q.request().url());return q.fulfill({status:200,contentType:'image/png',body:FOTO}).catch(()=>{})});
  s.w=await workerKur(s.p,s.cfg);
  // köprünün açılış soruları yanıtlandıktan sonra dokunulur
  const acilis=['durum','isit'].filter(a=>s.islev.includes(a));
  if(acilis.length){
    await bekleKosul(()=>(!acilis.includes('durum')||s.durumYanit)&&(!acilis.includes('isit')||s.isitYanit),3000);
    await bekle(300); // bekleme-bilerek: sayfanın yanıtı işlemesi
  }
  return s;
}
const sayi=(s,ad)=>s.cagri.filter(c=>c.ad===ad).length;
const arg=(s,ad,i)=>((s.cagri.filter(c=>c.ad===ad)[i||0])||{arg:{}}).arg;
const dokun=(s,ad)=>s.p.getByText(ad,{exact:true}).first().click();
const cagrildi=(s,ad,n)=>bekleKosul(()=>sayi(s,ad)>=(n||1),6000);
const seciciAcildi=(s,n)=>bekleKosul(()=>s.secici.length>=n,6000);
const dosyaSec=(s,n)=>s.secici[n-1].setFiles({name:'etiket.png',mimeType:'image/png',buffer:FOTO});
const metinVar=(s,re,ms)=>bekleKosul(async()=>re.test(await govde(s.p)),ms||12000);
const gecici=ms=>bekle(ms||1200); // bekleme-bilerek: "olmamalı" iddiası için geç gelecek çağrılara gözlem penceresi

async function kutuOf(loc){
  const n=await loc.count();
  for(let i=0;i<n;i++){const e=loc.nth(i);if(await e.isVisible()){const b=await e.boundingBox();if(b)return b}}
  return null;
}
async function altSinir(s){const n=await kutuOf(s.p.getByRole('navigation'));return n?n.y:null}
async function alanda(s,loc){
  const b=await kutuOf(loc),alt=await altSinir(s);
  return {tamam:!!b&&alt!==null&&b.y>=0&&b.y+b.height<=alt+0.5,not:JSON.stringify({oge:b&&{ust:Math.round(b.y),alt:Math.round(b.y+b.height)},menuUst:alt&&Math.round(alt)})};
}
async function alandaBekle(s,loc,ms){let son={tamam:false,not:'-'};await bekleKosul(async()=>(son=await alanda(s,loc)).tamam,ms||4000);return son}
const ozetBolge=s=>s.p.getByRole('region',{name:s.d.ozet,exact:true});
const onizleme=s=>s.p.getByRole('img',{name:s.d.secilen,exact:true});
async function ozetOlc(s){
  const o=await kutuOf(ozetBolge(s)),h=await kutuOf(s.p.getByRole('heading',{name:s.d.sonuc,exact:true})),alt=await altSinir(s);
  return {ozet:o&&{ust:Math.round(o.y),boy:Math.round(o.height)},baslik:h&&{ust:Math.round(h.y),alt:Math.round(h.y+h.height)},menuUst:alt&&Math.round(alt)};
}
const ozetTamam=m=>!!m.ozet&&!!m.baslik&&m.menuUst!==null&&m.ozet.ust>=0&&m.ozet.ust+Math.min(m.ozet.boy,90)<=m.menuUst&&m.baslik.ust>=0&&m.baslik.alt<=m.menuUst;

// Yerel fotoğrafın (tara/sec) cihazda okunup sonucun çizilmesi
async function yerelSonuc(s,ok,ad,kaynak){
  const d=s.d;
  const geldi=await cagrildi(s,'metinOku');
  ok(geldi,ad+': metinOku çağrılmadı');
  if(!geldi)return false;
  ok(await metinVar(s,d.telefonda),ad+': "telefonda" tamamlandı durumu yok. Ekran: '+duz(await govde(s.p)));
  ok(await gorunur(ozetBolge(s),8000),ad+': özet bölgesi yok');
  const t=await govde(s.p);
  ok(/E322/.test(t)&&d.alerjen.test(t),ad+': cihaz metninin analizi yok (E322 ve süt alerjeni beklenir)');
  await gecici();
  const a=arg(s,'metinOku');
  ok(sayi(s,'metinOku')===1,ad+': metinOku '+sayi(s,'metinOku')+' kez çağrıldı (1 bekleniyordu)');
  ok(a.kaynak===kaynak,ad+': metinOku kaynak '+JSON.stringify(a.kaynak)+' ('+kaynak+' bekleniyordu)');
  ok(!a.image,ad+': metinOku\'ya image (base64) geçirildi');
  ok(Array.isArray(a.diller)&&a.diller[0]===d.loc,ad+': metinOku diller '+JSON.stringify(a.diller));
  ok(s.w.ocr===0,ad+': Worker\'a '+s.w.ocr+' OCR isteği gitti (0 bekleniyordu)');
  ok(await gorunur(onizleme(s),5000),ad+': "'+d.secilen+'" görseli görünmüyor');
  ok(s.adres.some(u=>u.includes('/tmp/umi/'+kaynak+'.jpg')),ad+': önizleme convertFileSrc adresinden istenmedi ('+s.adres.join(',')+')');
  return true;
}
// Dosya seçiciden gelen fotoğraf (bugünkü yol): dokunuş seçiciyi açar, seçilen dosya okunur
async function seciciyleOku(s,ok,ad,dugme,n,yol){
  await dokun(s,dugme);
  const acildi=await seciciAcildi(s,n);
  ok(acildi,ad+': "'+dugme+'" dosya seçiciyi açmadı');
  if(!acildi)return;
  if(yol==='cihaz'){
    const once=sayi(s,'metinOku');
    await dosyaSec(s,n);
    ok(await cagrildi(s,'metinOku',once+1),ad+': "'+dugme+'" dosyası için metinOku çağrılmadı');
    const a=arg(s,'metinOku',once);
    ok(typeof a.image==='string'&&a.image.length>100&&!a.kaynak,ad+': "'+dugme+'" dosyası için metinOku image ile çağrılmadı');
    ok(await metinVar(s,s.d.telefonda)&&await metinVar(s,/E322/),ad+': "'+dugme+'" dosyasının sonucu cihazdan gelmedi');
    ok(s.w.ocr===0,ad+': Worker\'a '+s.w.ocr+' OCR isteği gitti (0 bekleniyordu)');
  }else{
    const once=s.w.ocr;
    await dosyaSec(s,n);
    ok(await bekleKosul(()=>s.w.ocr===once+1,8000),ad+': "'+dugme+'" dosyası Worker\'a gitmedi');
    ok(await metinVar(s,s.d.vision)&&await metinVar(s,/E330/),ad+': "'+dugme+'" dosyasının sonucu Worker\'dan gelmedi');
  }
}
// Vazgeç: köprü çağrıldıktan sonra ekran dokunuştan önceki gibi kalır
async function vazgec(s,ok,ad,dugme,islev){
  const once=await yerlesince(()=>govde(s.p),5000,400);
  await dokun(s,dugme);
  const geldi=await cagrildi(s,islev);
  ok(geldi,ad+': '+islev+' çağrılmadı');
  if(!geldi)return;
  await gecici(1500);
  ok(sayi(s,islev)===1,ad+': '+islev+' '+sayi(s,islev)+' kez çağrıldı');
  ok(sayi(s,'metinOku')===0,ad+': vazgeçince metinOku çağrıldı');
  ok(s.w.ocr===0&&s.urun.length===0,ad+': vazgeçince Worker\'a istek gitti (ocr '+s.w.ocr+', urun '+s.urun.length+')');
  ok(s.secici.length===0,ad+': vazgeçince dosya seçici açıldı');
  const simdi=await govde(s.p);
  ok(simdi===once,ad+': vazgeçince ekran değişti: '+duz(simdi.split('\n').filter(x=>!once.includes(x)).join('\n')));
  ok(!await kutuOf(ozetBolge(s))&&!await kutuOf(onizleme(s)),ad+': vazgeçince sonuç ya da önizleme belirdi');
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  const durum=(ad,d,o,fn)=>isler.push(async()=>{
    let s;
    try{
      s=await kur(br,B,opt,d,o);
      await fn(s,ad);
      ok(s.errs.length===0,ad+': sayfa hatası: '+s.errs.join(' | '));
    }catch(e){ok(false,ad+': durum çöktü: '+e.message.split('\n')[0])}
    finally{if(s)await s.ctx.close()}
  });
  for(const [dil,d] of Object.entries(DIL)){
    const A=dil.toUpperCase();

    durum('T1 '+A,d,{yanit:{tara:{iptal:true}}},async(s,ad)=>{
      ok(sayi(s,'durum')===1,ad+': açılışta durum '+sayi(s,'durum')+' kez soruldu (1 bekleniyordu)');
      await dokun(s,d.cek);
      const geldi=await cagrildi(s,'tara');
      ok(geldi,ad+': tara çağrılmadı');
      await gecici();
      ok(s.secici.length===0,ad+': dosya seçici açıldı');
      if(!geldi)return;
      const a=arg(s,'tara');
      ok(sayi(s,'tara')===1,ad+': tara '+sayi(s,'tara')+' kez çağrıldı');
      ok(Array.isArray(a.diller)&&a.diller[0]===d.loc,ad+': tara diller '+JSON.stringify(a.diller)+' (ilk öğe '+d.loc+')');
      ok(a.barkod===true,ad+': tara barkod '+JSON.stringify(a.barkod)+' (true bekleniyordu)');
      ok(!!a.yazi&&typeof a.yazi==='object'&&!Array.isArray(a.yazi),ad+': tara yazi nesne değil: '+JSON.stringify(a.yazi));
    });

    durum('T2 '+A,d,{},async(s,ad)=>{await dokun(s,d.cek);await yerelSonuc(s,ok,ad,'k1')});

    durum('T3 '+A,d,{oku:{guven:0.65}},async(s,ad)=>{
      await dokun(s,d.cek);
      const geldi=await cagrildi(s,'metinOku');
      ok(geldi,ad+': metinOku çağrılmadı');
      if(!geldi)return;
      ok(await metinVar(s,d.telefonda)&&await metinVar(s,/E322/),ad+': sonuç telefondan çizilmedi');
      ok(await gorunur(s.p.getByText(d.not),8000),ad+': "Okuma net değil" notu görünmüyor');
      await gecici();
      ok(s.w.ocr===0,ad+': Worker\'a '+s.w.ocr+' OCR isteği gitti');
    });

    {const kapi=kapiYap();
    durum('T4 '+A,d,{oku:{guven:0.30},cfg:{ocr:{kapi:kapi.p,govde:{text:d.yeni}}}},async(s,ad)=>{
      try{
        await dokun(s,d.cek);
        const geldi=await cagrildi(s,'metinOku');
        ok(geldi,ad+': metinOku çağrılmadı');
        if(!geldi)return;
        const loc=s.p.getByText(d.dogrulaniyor);
        ok(await gorunur(loc,10000),ad+': "'+d.dogrulaniyor+'" görünmedi. Ekran: '+duz(await govde(s.p)));
        const m=await alandaBekle(s,loc);
        ok(m.tamam,ad+': "'+d.dogrulaniyor+'" kaydırmadan görünür alanda değil '+m.not);
        ok(await bekleKosul(()=>s.w.ocr>=1,8000),ad+': Worker\'a istek gitmedi');
        kapi.ac();
        ok(await metinVar(s,d.vision),ad+': "Google Vision" tamamlandı durumu yok');
        ok(await metinVar(s,/E330/),ad+': Worker metni analiz edilmedi');
        await gecici(800);
        ok(!/E322/.test(await govde(s.p)),ad+': cihaz metninin maddesi (E322) sonuçta');
        ok(s.w.ocr===1,ad+': Worker\'a '+s.w.ocr+' OCR isteği gitti (1 bekleniyordu)');
        ok(s.gorsel.length===1&&typeof s.gorsel[0]==='string'&&s.gorsel[0].length>100,ad+': Worker isteğinin image alanı boş ('+String(s.gorsel[0]).slice(0,40)+')');
      }finally{kapi.ac()}
    })}

    durum('T5 '+A,d,{yanit:{tara:{barkod:KOD}},cfg:{urun:{govde:{bulundu:true,dogrulandi:true,metin:d.yeni}}}},async(s,ad)=>{
      await dokun(s,d.cek);
      const geldi=await cagrildi(s,'tara');
      ok(geldi,ad+': tara çağrılmadı');
      if(!geldi)return;
      ok(await gorunur(s.p.getByText(d.bulundu(KOD)),10000),ad+': "'+d.bulundu(KOD)+'" görünmüyor. Ekran: '+duz(await govde(s.p)));
      ok(await metinVar(s,/E330/),ad+': taklit ürünün içeriği (E330) ekranda değil');
      await gecici();
      const u=s.urun.filter(x=>x.includes(KOD));
      ok(u.length===1,ad+': '+KOD+' için /urun isteği '+u.length+' (1 bekleniyordu)');
      ok(sayi(s,'metinOku')===0,ad+': barkod sonucunda metinOku çağrıldı');
      ok(s.w.ocr===0,ad+': Worker\'a OCR isteği gitti');
      ok(s.secici.length===0,ad+': dosya seçici açıldı');
    });

    durum('T6 '+A,d,{yanit:{tara:{iptal:true}}},(s,ad)=>vazgec(s,ok,ad,d.cek,'tara'));

    durum('T7 '+A,d,{yanit:{tara:{red:'KAMERA_IZIN'}}},async(s,ad)=>{
      await dokun(s,d.cek);
      const geldi=await cagrildi(s,'tara');
      ok(geldi,ad+': tara çağrılmadı');
      if(!geldi)return;
      const msg=s.p.getByText(d.izin);
      ok(await gorunur(msg,8000),ad+': kamera izni iletisi yok. Ekran: '+duz(await govde(s.p)));
      const m=await alandaBekle(s,msg);
      ok(m.tamam,ad+': ileti kaydırmadan görünür alanda değil '+m.not);
      ok(!/KAMERA_IZIN/.test(await govde(s.p)),ad+': ham hata kodu ekranda');
      const dg=s.p.getByRole('button',{name:d.ayarAc,exact:true});
      const var_=await gorunur(dg,5000);
      ok(var_,ad+': "'+d.ayarAc+'" düğmesi yok');
      if(var_){
        const b=await alandaBekle(s,dg);
        ok(b.tamam,ad+': "'+d.ayarAc+'" düğmesi kaydırmadan görünür alanda değil '+b.not);
        await dg.first().click();
        ok(await cagrildi(s,'ayarlar'),ad+': ayarlar çağrılmadı');
        await gecici(600);
        ok(sayi(s,'ayarlar')===1,ad+': ayarlar '+sayi(s,'ayarlar')+' kez çağrıldı');
      }
      ok(s.secici.length===0,ad+': dosya seçici açıldı');
      await dokun(s,d.cek);
      ok(await cagrildi(s,'tara',2),ad+': ikinci dokunuşta tara yeniden denenmedi');
      await gecici(600);
      ok(sayi(s,'tara')===2&&s.secici.length===0,ad+': ikinci dokunuş sonrası tara '+sayi(s,'tara')+', dosya seçici '+s.secici.length+' (2 ve 0 bekleniyordu)');
    });

    durum('T8 '+A,d,{yanit:{tara:{red:'TARAYICI_HATA'}}},async(s,ad)=>{
      await dokun(s,d.cek);
      const geldi=await cagrildi(s,'tara');
      ok(geldi,ad+': tara çağrılmadı');
      if(!geldi)return;
      ok(await gorunur(s.p.getByText(d.kamera),8000),ad+': "kamera açılamadı" iletisi yok. Ekran: '+duz(await govde(s.p)));
      ok(!/TARAYICI_HATA/.test(await govde(s.p)),ad+': ham hata kodu ekranda');
      ok(s.secici.length===0,ad+': hata anında dosya seçici kendiliğinden açıldı');
      await seciciyleOku(s,ok,ad,d.cek,1,'cihaz');
      ok(sayi(s,'tara')===1,ad+': tara yeniden çağrıldı ('+sayi(s,'tara')+')');
    });

    // T9 yedek: iki düğme de dosya seçiciyi açar
    for(const [et,o,yol] of [
      ['a web',{web:true},'worker'],
      ['b eski kabuk',{islev:['metinOku']},'cihaz'],
      ['c durum false',{yanit:{durum:{tarayici:false,secici:false}}},'cihaz'],
      ['d durum reddeder',{yanit:{durum:{red:'HATA'}}},'cihaz'],
    ])durum('T9'+et+' '+A,d,o,async(s,ad)=>{
      await seciciyleOku(s,ok,ad,d.cek,1,yol);
      await seciciyleOku(s,ok,ad,d.galeri,2,yol);
      ok(sayi(s,'tara')===0&&sayi(s,'sec')===0,ad+': tara '+sayi(s,'tara')+', sec '+sayi(s,'sec')+' çağrıldı');
    });
    durum('T9e yalnız tarayıcı '+A,d,{yanit:{durum:{tarayici:true,secici:false},tara:{iptal:true}}},async(s,ad)=>{
      await dokun(s,d.cek);
      ok(await cagrildi(s,'tara'),ad+': "'+d.cek+'" tara\'yı çağırmadı');
      await gecici(600);
      ok(s.secici.length===0,ad+': "'+d.cek+'" dosya seçiciyi açtı');
      const n=s.secici.length+1;
      await dokun(s,d.galeri);
      ok(await seciciAcildi(s,n),ad+': "'+d.galeri+'" dosya seçiciyi açmadı');
      await gecici(600);
      ok(sayi(s,'sec')===0,ad+': sec çağrıldı');
    });
    durum('T9f yalnız seçici '+A,d,{yanit:{durum:{tarayici:false,secici:true},sec:{iptal:true}}},async(s,ad)=>{
      await dokun(s,d.cek);
      ok(await seciciAcildi(s,1),ad+': "'+d.cek+'" dosya seçiciyi açmadı');
      await gecici(600);
      ok(sayi(s,'tara')===0,ad+': tara çağrıldı');
      await dokun(s,d.galeri);
      ok(await cagrildi(s,'sec'),ad+': "'+d.galeri+'" sec\'i çağırmadı');
      await gecici(600);
      ok(s.secici.length===1,ad+': "'+d.galeri+'" dosya seçiciyi açtı');
    });

    durum('T10 sec fotoğraf '+A,d,{},async(s,ad)=>{
      await dokun(s,d.galeri);
      const geldi=await cagrildi(s,'sec');
      ok(geldi,ad+': sec çağrılmadı');
      await gecici(600);
      ok(s.secici.length===0,ad+': dosya seçici açıldı');
      if(!geldi)return;
      await yerelSonuc(s,ok,ad,'k2');
      ok(sayi(s,'sec')===1&&sayi(s,'tara')===0,ad+': sec '+sayi(s,'sec')+', tara '+sayi(s,'tara'));
      const a=arg(s,'sec');
      ok(Array.isArray(a.diller)&&a.diller[0]===d.loc,ad+': sec diller '+JSON.stringify(a.diller));
    });
    durum('T10 sec vazgeç '+A,d,{yanit:{sec:{iptal:true}}},(s,ad)=>vazgec(s,ok,ad,d.galeri,'sec'));
    durum('T10 sec hata '+A,d,{yanit:{sec:{red:'SECICI_HATA'}}},async(s,ad)=>{
      await dokun(s,d.galeri);
      const geldi=await cagrildi(s,'sec');
      ok(geldi,ad+': sec çağrılmadı');
      if(!geldi)return;
      ok(await gorunur(s.p.getByText(d.secici),8000),ad+': "fotoğraf açılamadı" iletisi yok. Ekran: '+duz(await govde(s.p)));
      ok(!/SECICI_HATA/.test(await govde(s.p)),ad+': ham hata kodu ekranda');
      ok(s.secici.length===0,ad+': hata anında dosya seçici kendiliğinden açıldı');
      await seciciyleOku(s,ok,ad,d.galeri,1,'cihaz');
      ok(sayi(s,'sec')===1,ad+': sec yeniden çağrıldı ('+sayi(s,'sec')+')');
    });

    durum('T11 kırpma '+A,d,{},async(s,ad)=>{
      await dokun(s,d.cek);
      const geldi=await cagrildi(s,'metinOku');
      ok(geldi,ad+': metinOku çağrılmadı');
      if(!geldi)return;
      ok(await metinVar(s,d.tamam)&&await metinVar(s,/E322/),ad+': ilk okuma tamamlanmadı');
      const img=onizleme(s);
      const var_=await gorunur(img,5000);
      ok(var_,ad+': önizleme görünmüyor');
      if(!var_)return;
      await img.first().scrollIntoViewIfNeeded();
      const bb=JSON.parse(await yerlesince(async()=>JSON.stringify(await img.first().boundingBox()),5000,400));
      s.oku={text:d.yeni,guven:0.95};
      await s.p.mouse.move(bb.x+3,bb.y+3);await s.p.mouse.down();
      await s.p.mouse.move(bb.x+bb.width*0.1,bb.y+bb.height*0.1,{steps:5});
      await s.p.mouse.move(bb.x+bb.width*0.15,bb.y+bb.height*0.15,{steps:5});
      await s.p.mouse.up();
      ok(await cagrildi(s,'metinOku',2),ad+': kırpma sonrası metinOku yeniden çağrılmadı');
      ok(await metinVar(s,/E330/),ad+': sonuç yeni metinle güncellenmedi (E330 yok)');
      await gecici();
      const a=arg(s,'metinOku',1),k=a.kirp;
      ok(sayi(s,'metinOku')===2,ad+': metinOku '+sayi(s,'metinOku')+' kez çağrıldı (2 bekleniyordu)');
      ok(a.kaynak==='k1'&&!a.image,ad+': kırpmada kaynak '+JSON.stringify(a.kaynak)+', image '+(a.image?'dolu':'yok'));
      ok(Array.isArray(k)&&k.length===4&&k.every(x=>typeof x==='number'&&x>=0&&x<=1)&&k[0]<k[2]&&k[1]<k[3],ad+': kirp [x0,y0,x1,y1] oranı değil: '+JSON.stringify(k));
      ok(Array.isArray(k)&&k[0]>0.05&&k[1]>0.05,ad+': kirp sürüklenen sol üst köşeyi yansıtmıyor: '+JSON.stringify(k));
      ok(!/E322/.test(await govde(s.p)),ad+': eski sonuç (E322) duruyor');
      ok(s.w.ocr===0,ad+': Worker\'a OCR isteği gitti');
    });

    durum('T12 barkod kartı '+A,d,{},async(s,ad)=>{
      await barkodAra(s.p,ORTAK[dil],YOK);
      const dg=s.p.getByRole('button',{name:d.kartFoto});
      const var_=await gorunur(dg,10000);
      ok(var_,ad+': "'+d.kartFoto+'" düğmesi yok (ön koşul). Ekran: '+duz(await govde(s.p)));
      if(!var_)return;
      await dg.first().click();
      const geldi=await cagrildi(s,'tara');
      ok(geldi,ad+': tara çağrılmadı');
      await gecici(600);
      ok(s.secici.length===0,ad+': dosya seçici açıldı');
      if(!geldi)return;
      ok(arg(s,'tara').barkod===false,ad+': tara barkod '+JSON.stringify(arg(s,'tara').barkod)+' (false bekleniyordu)');
      await yerelSonuc(s,ok,ad,'k1');
    });

    durum('T13 isit '+A,d,{},async(s,ad)=>{
      await bekleKosul(()=>sayi(s,'isit')>=1,5000);
      const a=arg(s,'isit');
      ok(sayi(s,'isit')===1,ad+': açılışta isit '+sayi(s,'isit')+' kez çağrıldı (1 bekleniyordu)');
      ok(Array.isArray(a.diller)&&a.diller[0]===d.loc,ad+': isit diller '+JSON.stringify(a.diller));
      await dokun(s,d.cek);
      await gecici(2000);
      ok(sayi(s,'isit')===1,ad+': okumadan sonra isit '+sayi(s,'isit')+' kez çağrılmış');
    });
    durum('T13 isit yok '+A,d,{islev:['durum','tara','sec','metinOku','ayarlar']},async(s,ad)=>{
      await dokun(s,d.cek);
      ok(await cagrildi(s,'tara'),ad+': tara çağrılmadı');
      ok(await metinVar(s,d.telefonda),ad+': okuma tamamlanmadı');
    });
    {const kapi=kapiYap();
    durum('T13 sağlam değil '+A,d,{yanit:{isit:{saglam:false}},cfg:{ocr:{kapi:kapi.p,govde:{text:d.yeni}}}},async(s,ad)=>{
      try{
        ok(sayi(s,'isit')===1,ad+': isit '+sayi(s,'isit')+' kez çağrıldı (ön koşul)');
        await dokun(s,d.cek);
        const acildi=await seciciAcildi(s,1);
        ok(acildi,ad+': "'+d.cek+'" dosya seçiciyi açmadı');
        if(!acildi)return;
        await dosyaSec(s,1);
        ok(await gorunur(s.p.getByText(d.okuWeb),10000),ad+': "'+d.okuWeb+'" görünmedi. Ekran: '+duz(await govde(s.p)));
        kapi.ac();
        ok(await metinVar(s,d.vision)&&await metinVar(s,/E330/),ad+': Worker sonucu gelmedi');
        await dokun(s,d.galeri);
        ok(await seciciAcildi(s,2),ad+': "'+d.galeri+'" dosya seçiciyi açmadı');
        await gecici(600);
        ok(sayi(s,'metinOku')===0,ad+': metinOku '+sayi(s,'metinOku')+' kez çağrıldı');
        ok(sayi(s,'tara')===0&&sayi(s,'sec')===0,ad+': tara '+sayi(s,'tara')+', sec '+sayi(s,'sec')+' çağrıldı');
        ok(s.w.ocr===1,ad+': Worker\'a '+s.w.ocr+' OCR isteği gitti (1 bekleniyordu)');
      }finally{kapi.ac()}
    })}

    for(const ekran of [E390,E320]){
      durum('T14 '+A+' '+boy(ekran),d,{ekran},async(s,ad)=>{
        await dokun(s,d.cek);
        const geldi=await cagrildi(s,'metinOku');
        ok(geldi,ad+': metinOku çağrılmadı');
        if(!geldi)return;
        ok(await metinVar(s,d.tamam)&&await metinVar(s,/E322/),ad+': sonuç gelmedi');
        await bekleKosul(async()=>ozetTamam(await ozetOlc(s)),6000);
        const m=JSON.parse(await yerlesince(async()=>JSON.stringify(await ozetOlc(s)),8000,700));
        ok(ozetTamam(m),ad+': özet/"'+d.sonuc+'" kaydırmadan görünür alanda değil '+JSON.stringify(m));
      });
      const kapi=kapiYap();
      durum('T15 '+A+' '+boy(ekran),d,{ekran,oku:{kapi:kapi.p}},async(s,ad)=>{
        try{
          await dokun(s,d.cek);
          const geldi=await cagrildi(s,'tara')&&await cagrildi(s,'metinOku');
          ok(geldi,ad+': tara → metinOku zinciri yok');
          if(!geldi)return;
          const loc=s.p.getByText(d.okuCihaz);
          ok(await gorunur(loc,10000),ad+': "'+d.okuCihaz+'" görünmedi. Ekran: '+duz(await govde(s.p)));
          await bekle(1500); // bekleme-bilerek: okuma sürerken yumuşak kaydırma ve geç yerleşim bitsin
          const m=await alandaBekle(s,loc,3000);
          ok(m.tamam,ad+': "'+d.okuCihaz+'" kaydırmadan görünür alanda değil '+m.not);
          ok(await gorunur(onizleme(s),5000),ad+': okuma sürerken "'+d.secilen+'" önizlemesi görünmüyor');
          kapi.ac();
          ok(await metinVar(s,d.tamam),ad+': okuma tamamlanmadı');
        }finally{kapi.ac()}
      });
    }
  }
  // aynı anda en çok 5 bağlam (yüklü makinede zaman aşımı olmasın)
  let i=0;
  await Promise.all(Array.from({length:5},async()=>{while(i<isler.length)await isler[i++]()}));
};
