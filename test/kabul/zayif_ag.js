// Kabul testi: zayıf ağda açılış ve veri yükleme dayanıklılığı. Kod görülmeden, yalnızca istenen davranıştan yazıldı
// (sınayan ajan). Daha önce açmış biri yavaş, yanıtsız ya da 503 veren sunucuda uygulamayı kayıtlı kopyadan açar;
// ilk kez açan biri veri ya da dil dosyası yanıt vermezse sonsuza dek beklemez.
//  Z1  sunucu hiç yanıt vermiyor: 10 sn içinde ekran ve sonuç
//  Z2  her isteğe 503: aynı; sunucunun hata metni görünmez
//  Z3  her yanıt 3 sn gecikmeli: 8 sn içinde ekran ve sonuç
//  Z4  yarım güncelleme (yeni sw.js, öteki dosyalar 503), sonra sunucu kapanır: ocr.html yine Etiket Oku olarak açılır
//  Z5  ilk açılış, data/*.json askıda: 40 sn içinde açıklama ve "Yeniden dene"; dosyalar gelince düğme sonucu getirir
//  Z6  ilk açılış, i18n/diller.json askıda: 15 sn içinde kullanılabilir, ham çeviri anahtarı yok
// Servis çalışanı page.route açıkken devreye girmediği için ağ bozulması rotayla değil, testin kendi sunucusuyla yapılır.
// Dış istekler, hiçbir şeyin dinlemediği bir vekil adresine yönlendirilerek kapatılır (localhost vekilden muaf).
const http=require('http'),fs=require('fs'),path=require('path');
const {gorunur,bolumAc}=require('./_ortak.js');

const KOK=path.join(__dirname,'..','..');
const TUR={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8',
  '.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ico':'image/x-icon','.txt':'text/plain; charset=utf-8'};
const HATA_METNI='SUNUCU-HATASI Service Unavailable';
const bekle=ms=>new Promise(r=>setTimeout(r,ms));

const DIL={
  tr:{locale:'tr-TR',baslik:'Etiket Oku',okunan:'Okunan Metin',ph:/Okunan metin burada görünür/,dene:'Yeniden dene',
    metin:'İçindekiler: su, tuz, sodyum nitrit (E250), sitrik asit',sonuc:/E250\s*·?\s*Sodyum nitrit/i,
    aciklama:/yüklenemedi|yüklenemiyor|alınamadı|indirilemedi|ulaşılamadı|yanıt vermi|kurulamadı|bağlantınızı/i},
  en:{locale:'en-US',baslik:'Read Label',okunan:'Text Read',ph:/text that was read appears here/i,dene:'Try again',
    metin:'Ingredients: water, salt, sodium nitrite (E250), citric acid',sonuc:/E250\s*·?\s*Sodium nitrite/i,
    aciklama:/couldn['’]t|could not|can['’]t|cannot|failed|not responding|your connection/i},
};
// Ham çeviri anahtarı: ad alanı + nokta + küçük harfli anahtar
const HAM_ANAHTAR=/(^|[^\w.\/-])(gida|koz|tem|ortak|sayfa|profil|foto|giris|nav|kars|kayit|ulke|ocr|barkod|besin|pay|ipucu|prem|son|aylik|rozet)\.[a-z][a-z0-9_]*(\.[a-z0-9_]+)*(?![\w\/])/;

// Depo kökünden dosya veren, davranışı ayarlanabilen sunucu. durum(yol) → 'ok' | 'aski' | '503' | {gecikme} | {govde}
async function sunucum(){
  const s={durum:()=>'ok',gunluk:[],son:Date.now()};
  const srv=http.createServer(async(q,y)=>{
    let yol;try{yol=decodeURIComponent(q.url.split('?')[0])}catch(e){y.writeHead(400);return y.end()}
    if(yol.endsWith('/'))yol+='index.html';
    s.gunluk.push(yol);s.son=Date.now();
    const d=s.durum(yol);
    if(d==='aski')return;
    if(d==='503'){y.writeHead(503,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return y.end('<h1>'+HATA_METNI+'</h1>')}
    if(d&&d.gecikme)await bekle(d.gecikme);
    if(y.destroyed)return;
    const dosya=path.join(KOK,yol);
    if(!dosya.startsWith(KOK+path.sep)){y.writeHead(403);return y.end()}
    fs.readFile(dosya,(e,veri)=>{
      if(e){y.writeHead(404);return y.end()}
      if(d&&d.govde)veri=d.govde(veri);
      y.writeHead(200,{'Content-Type':TUR[path.extname(dosya)]||'application/octet-stream','Cache-Control':'no-store'});y.end(veri);
    });
  });
  await new Promise(r=>srv.listen(0,r));
  s.adres='http://localhost:'+srv.address().port+'/ocr.html';
  let kapali=false;
  s.kapat=async()=>{if(kapali)return;kapali=true;await new Promise(r=>{srv.close(r);srv.closeAllConnections()})};
  return s;
}

// Asılı isteği olan bir bağlamın kapanışı koşuyu kilitlemesin
const sinirli=(is,ad)=>{let z;return Promise.race([is,new Promise(r=>z=setTimeout(()=>{console.log('  uyarı: kapanış 5 sn içinde bitmedi: '+ad);r()},5000))]).finally(()=>clearTimeout(z))};

async function ortam(br,opt,dil,f){
  const s=await sunucum();
  const ctx=await br.newContext({...opt,locale:DIL[dil].locale,serviceWorkers:'allow',proxy:{server:'http://127.0.0.1:9',bypass:'localhost'}});
  const errs=[];
  ctx.on('page',p=>p.on('pageerror',e=>errs.push(e.message)));
  try{await f(s,ctx,errs)}
  finally{await sinirli(s.kapat(),'sunucu '+dil);await sinirli(ctx.close(),'bağlam '+dil)}
}

// Gezinme hiç tamamlanmayan sayfada Playwright okuması süresiz bekler; 3 sn ile sınırlanır
async function gorunenVar(loc){
  const oku=async()=>{try{for(const e of await loc.all())if(await e.isVisible())return true}catch(e){}return false};
  let z;return Promise.race([oku(),new Promise(r=>z=setTimeout(()=>r(false),3000))]).finally(()=>clearTimeout(z));
}
async function sureli(f,son,aralik){
  for(;;){if(await f())return true;if(Date.now()>son)return false;await bekle(aralik||150)}
}
// Ekrandaki metin (kullanıcının gördüğü)
const ekranMetni=async p=>{try{return await p.getByText(/\S/).locator('visible=true').allInnerTexts().then(a=>a.join('\n'))}catch(e){return ''}};

// Sayfayı açar, metni yazar, sonucu bekler; hepsi "son" anından önce. Betikler hazır olmadan yazılan metin fark edilmeyebilir;
// kullanıcı gibi yeniden yazılır. Döner: {ekran, sonuc, hata}
async function incele(p,adres,d,son){
  const kalan=()=>Math.max(200,son-Date.now());
  const r={ekran:false,sonuc:false,hata:''};
  try{
    await p.goto(adres,{waitUntil:'commit',timeout:kalan()});
    r.ekran=await gorunur(p.getByRole('heading',{name:d.baslik,level:1}),kalan());
    if(!r.ekran)return r;
    const kutu=p.getByPlaceholder(d.ph);
    let ek='';
    while(!r.sonuc&&Date.now()<son){
      if(!await kutu.first().isVisible())await p.getByText(d.okunan,{exact:true}).first().click({timeout:kalan()});
      await kutu.first().fill(d.metin+ek,{timeout:Math.min(2000,kalan())}).catch(()=>{});
      ek=ek?'':' ';
      r.sonuc=await sureli(()=>gorunenVar(p.getByText(d.sonuc)),Math.min(son,Date.now()+2500));
    }
  }catch(e){r.hata=e.message.split('\n')[0]}
  return r;
}

// Sağlıklı ağda bir kez açar, sonucu görür ve indirme bitene dek (istekler durana dek) bekler
async function indir(ctx,s,d,ok,et){
  const p=await ctx.newPage();
  const r=await incele(p,s.adres,d,Date.now()+20000);
  ok(r.ekran&&r.sonuc,et+' ön koşul: ağ sağlıklıyken ekran/sonuç gelmedi '+JSON.stringify(r));
  const indi=await sureli(()=>s.gunluk.includes('/sw.js')&&s.gunluk.includes('/data/bilesenler.json')&&Date.now()-s.son>2500,Date.now()+30000,250);
  ok(indi,et+' ön koşul: uygulama cihaza inmedi (istekler durmadı ya da sw.js istenmedi)');
  await p.close();
}

// Z1, Z2, Z3: indirildikten sonra ağ bozulur
async function acilis(br,opt,ok,et,bozuk,sinir){
  const d=DIL.tr;
  await ortam(br,opt,'tr',async(s,ctx,errs)=>{
    await indir(ctx,s,d,ok,et);
    s.durum=()=>bozuk;
    const p=await ctx.newPage(),bas=Date.now();
    const r=await incele(p,s.adres,d,bas+sinir);
    const sn=((Date.now()-bas)/1000).toFixed(1);
    console.log('  '+et+': ekran='+r.ekran+' sonuç='+r.sonuc+' geçen '+sn+' sn');
    ok(r.ekran,et+': '+sinir/1000+' sn içinde Etiket Oku ekranı gelmedi '+r.hata);
    ok(r.sonuc,et+': '+sinir/1000+' sn içinde yazılan metin sonuç vermedi (geçen '+sn+' sn) '+r.hata);
    ok(!await gorunenVar(p.getByText(/SUNUCU-HATASI|Service Unavailable/)),et+': ekranda sunucunun hata metni görünüyor');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  });
}

async function z4(br,opt,ok){
  const d=DIL.tr,et='Z4';
  await ortam(br,opt,'tr',async(s,ctx)=>{
    await indir(ctx,s,d,ok,et);
    let degisti=false;
    s.durum=yol=>yol!=='/sw.js'?'503':{govde:v=>Buffer.from(String(v).replace(/(const CACHE\s*=\s*["'])(tagsis-[^"']*)/,(m,a,b)=>{degisti=true;return a+b+'-yeni'}))};
    const p=await ctx.newPage();
    await p.goto(s.adres,{waitUntil:'commit',timeout:15000}).catch(()=>{});
    await bekle(6000);
    ok(degisti,et+' ön koşul: yeni sürüm (değişmiş sw.js) tarayıcıya verilmedi');
    await p.close();
    await s.kapat();
    const q=await ctx.newPage();
    const r=await incele(q,s.adres,d,Date.now()+10000);
    console.log('  '+et+': ekran='+r.ekran+' sonuç='+r.sonuc);
    ok(r.ekran,et+': sunucu kapalıyken ocr.html Etiket Oku olarak açılmadı '+r.hata);
    ok(r.sonuc,et+': sunucu kapalıyken yazılan metin sonuç vermedi '+r.hata);
  });
}

const veriAskida=yol=>/^\/data\/.*\.json$/.test(yol)?'aski':'ok';

async function z5(br,opt,ok,dil){
  const d=DIL[dil],et='Z5 '+dil;
  // Kontrol: aynı adımlar sağlıklı ağda geçiyor mu
  await ortam(br,opt,dil,async(s,ctx)=>{
    const r=await incele(await ctx.newPage(),s.adres,d,Date.now()+20000);
    ok(r.ekran&&r.sonuc,et+' ön koşul: ağ sağlıklıyken ekran/sonuç gelmedi '+JSON.stringify(r));
  });
  await ortam(br,opt,dil,async(s,ctx,errs)=>{
    s.durum=veriAskida;
    const p=await ctx.newPage();
    await p.goto(s.adres,{waitUntil:'domcontentloaded',timeout:20000});
    const kutu=p.getByPlaceholder(d.ph);
    await bolumAc(p.getByText(d.okunan,{exact:true}),kutu,800);
    const bas=Date.now();
    await kutu.first().fill(d.metin,{timeout:5000});
    const dugme=p.getByRole('button',{name:d.dene,exact:true});
    const var_=await sureli(()=>gorunenVar(dugme),bas+40000,300);
    const metin=await ekranMetni(p);
    console.log('  '+et+': düğme='+var_+' geçen '+((Date.now()-bas)/1000).toFixed(1)+' sn; yükleniyor yazısı='+/yükleniyor|loading/i.test(metin));
    ok(s.gunluk.some(y=>veriAskida(y)==='aski'),et+' ön koşul: veri dosyası hiç istenmedi (askı devreye girmedi)');
    ok(var_,et+': 40 sn içinde "'+d.dene+'" düğmesi görünmedi');
    ok(d.aciklama.test(metin),et+': kullanıcı dilinde "yüklenemedi" türü açıklama görünmüyor');
    ok(!/\.json|data\//i.test(metin),et+': ekranda dosya adı görünüyor');
    ok(!HAM_ANAHTAR.test(metin),et+': ekranda ham çeviri anahtarı: '+(metin.match(HAM_ANAHTAR)||[''])[0].trim());
    s.durum=()=>'ok';
    if(var_)await dugme.first().click();
    ok(var_&&await sureli(()=>gorunenVar(p.getByText(d.sonuc)),Date.now()+15000),et+': sunucu düzelip "'+d.dene+'" basılınca sonuç gelmedi');
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  });
}

async function z6(br,opt,ok,dil){
  const d=DIL[dil],et='Z6 '+dil;
  // Kontrol (sağlıklı ağ) Z5'te aynı adımlarla yapılır
  await ortam(br,opt,dil,async(s,ctx,errs)=>{
    s.durum=yol=>yol==='/i18n/diller.json'?'aski':'ok';
    const p=await ctx.newPage(),bas=Date.now();
    // Dil listesi gelmeyince arayüz dili değişebilir; iki dilin ekranı da kabul edilir, yazılan metin kullanıcının dilinde
    const esnek={...d,baslik:/^(Etiket Oku|Read Label)$/,okunan:/^(Okunan Metin|Text Read)$/,ph:/Okunan metin burada görünür|text that was read appears here/i,
      sonuc:/E250\s*·?\s*(Sodyum nitrit|Sodium nitrite)/i};
    const r=await incele(p,s.adres,esnek,bas+15000);
    console.log('  '+et+': ekran='+r.ekran+' sonuç='+r.sonuc+' geçen '+((Date.now()-bas)/1000).toFixed(1)+' sn');
    ok(s.gunluk.includes('/i18n/diller.json'),et+' ön koşul: i18n/diller.json hiç istenmedi (askı devreye girmedi)');
    ok(r.ekran&&r.sonuc,et+': 15 sn içinde sayfa kullanılabilir olmadı (ekran='+r.ekran+', sonuç='+r.sonuc+') '+r.hata);
    const metin=await ekranMetni(p);
    ok(!HAM_ANAHTAR.test(metin),et+': ekranda ham çeviri anahtarı: '+(metin.match(HAM_ANAHTAR)||[''])[0].trim());
    ok(errs.length===0,et+': sayfa hatası: '+errs.join(' | '));
  });
}

module.exports=async({br,opt,ok})=>{
  // Bir senaryo yarıda kalırsa ötekiler yine koşsun
  const kos=(ad,f)=>f().catch(e=>ok(false,ad+' durdu: '+e.message.split('\n')[0]));
  await Promise.all([
    kos('Z1',()=>acilis(br,opt,ok,'Z1 (askı)','aski',10000)),
    kos('Z2',()=>acilis(br,opt,ok,'Z2 (503)','503',10000)),
    kos('Z3',()=>acilis(br,opt,ok,'Z3 (3 sn gecikme)',{gecikme:3000},8000)),
    kos('Z4',()=>z4(br,opt,ok)),
    kos('Z5 tr',()=>z5(br,opt,ok,'tr')),
    kos('Z5 en',()=>z5(br,opt,ok,'en')),
    kos('Z6 tr',()=>z6(br,opt,ok,'tr')),
    kos('Z6 en',()=>z6(br,opt,ok,'en')),
  ]);
};
