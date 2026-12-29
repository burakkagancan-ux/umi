// Arayüz testi grupları için ortak yardımcılar: yerel sunucu, sayfa açma, örnek ve metinle analiz, karşılaştırma çiftleri.
const http=require('http'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..','..');
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css',
  '.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'};
// Her grup kendi sunucusunu açar: 4. grup çevrimdışı denetimde sunucuyu kapatır, diğerleri etkilenmez
function sunucu(){
  return http.createServer((q,s)=>{
    let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';
    const f=path.join(R,p);
    if(!f.startsWith(R)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}
    s.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s);
  });
}
// Dış adresler (Tesseract CDN, OCR Worker, sayaç) testte engellenir; onların yüklenememesi hata sayılmaz
// WebKit sayfanın kendi blob: adresini de buradan geçirir; kesilirse seçilen fotoğraf hiç açılmaz (29.12.2026)
const external=u=>!/^(blob:)?http:\/\/localhost:/.test(u);
// WebKit, sayfadan ayrılınca yarıda kalan indirmeyi "/localhost:… due to access control checks" diye sayfa hatası yazar; aynı kökenli istekte başka anlamı yok
const kesilen=m=>/^\/localhost:\S+ due to access control checks/.test(m);
function watch(page,errs){
  page.on('pageerror',e=>{if(!kesilen(e.message))errs.push(e.message)});
  page.on('console',m=>{if(m.type()==='error'&&!kesilen(m.text())&&!/Failed to load resource|ERR_|net::|Blocked by Web Inspector/.test(m.text()))errs.push(m.text())});
}
async function newPage(ctx){
  const p=await ctx.newPage();
  await p.route('**/*',r=>external(r.request().url())?r.abort():r.continue());
  return p;
}
// Service worker önbelleğinde bulunan dosyalar (verilen listeden)
async function onbellekte(p,list){
  return p.evaluate(async list=>{const out=[];for(const k of await caches.keys()){const c=await caches.open(k);for(const f of list)if(!out.includes(f)&&await c.match(f))out.push(f)}return out.sort()},list);
}
// Örnek metinle analiz: "Örnek metin dene" düğmesi
async function sample(p,mode){
  await p.click('#m-'+mode);
  await p.evaluate(()=>{HSCAN=true});
  await p.click('#ornek');
  await p.waitForFunction(()=>document.querySelectorAll('#sonuc .res').length>0,null,{timeout:15000});
}
async function scan(p,mode,text){
  await p.click('#m-'+mode);
  await p.evaluate(t=>{HSCAN=true;document.getElementById('metin').value=t;run()},text);
  await p.waitForFunction(()=>document.querySelectorAll('#sonuc .res').length>0,null,{timeout:15000});
}
// Etiket Oku açıldı: gıda dizini yüklendi
const ACILIS=()=>typeof IDX!=='undefined'&&IDX;
// Karşılaştırma çiftleri (2. ve 4. grup): ilk ürün risksiz, ikincisi riskli
const pairs={
  gida:['İçindekiler: Şeker, kakao, E322.','İçindekiler: Şeker, kakao, E250.','A'],
  koz:['Ingredients: Aqua, Glycerin, Parfum, Linalool, Phenoxyethanol.','Ingredients: Aqua, Glycerin, Butylphenyl Methylpropional, Phenoxyethanol.','A'],
  tem:['İçindekiler: %5-15 anyonik yüzey aktif maddeler, parfüm. DİKKAT. Cilt tahrişine yol açar.','İçindekiler: %5-15 anyonik yüzey aktif maddeler. TEHLİKE. Ciddi göz hasarına yol açar.','A']};
// Okuyucu art arda iki kez aynı değeri verene dek okur (en çok ms), son değeri döndürür. Tahmini bekleme + tek okuma yerine:
// sayfa yeniden çizerken ya da eşzamansız yazıcısı sürerken tek okuma ara değeri yakalar (testler.md "Bekle, sonra oku yok").
// ör. const t=await yerlesince(()=>p.locator('body').innerText());
// Yükleme yazısı aynı kaldı diye yerleşmiş sayılmaz (02.11.2026: "Kozmetik listeleri yükleniyor…" yavaş CI'da sonuç sanıldı)
const ARA_DURUM=/yükleniyor|loading/i;
async function yerlesince(oku,ms,aralik){
  const son=Date.now()+(ms||8000);let once=await oku();
  for(;;){await new Promise(r=>setTimeout(r,aralik||250));const simdi=await oku();if((simdi===once&&!ARA_DURUM.test(typeof simdi==='string'?simdi:''))||Date.now()>son)return simdi;once=simdi}
}

module.exports={R,sunucu,watch,newPage,onbellekte,sample,scan,ACILIS,pairs,yerlesince};
