// Okuma ölçümü kabul testlerinin ortak parçaları (okuma_olcum.js, barkod_paralel.js). Uygulamanın içine bakılmaz:
// öğeler rolüyle ve görünen metniyle bulunur; Worker (inapp-ocr-…workers.dev) dış yüzdür, p.route ile taklit edilir.
// Metinler i18n/tr.json ve i18n/en.json'dan (barkod.*, foto.*, profil.*, olcum.*, nav.*).
const zlib=require('zlib');
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const bekle=ms=>new Promise(r=>setTimeout(r,ms));
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const ean=b=>{let s=0;[...b].forEach((c,i)=>s+=+c*(i%2?3:1));return b+((10-s%10)%10)};

const DIL={
  tr:{loc:'tr-TR',profil:'Profilim',ulke:'Ülke',etiketOku:'Etiket Oku',olcum:'Anonim Kullanım Sayımı',kapali:'Kapalı',
    barkod:'Barkod okut',elle:'Barkod numarası',ara:'Ara',yok:'Bu ürün henüz veritabanında yok',magaza:'Mağaza İçi Barkod',
    foto:'Fotoğraf çek',galeri:'Galeriden',tamam:/Okuma tamamlandı/,
    bulundu:k=>new RegExp('Ürün bulundu \\('+k+'\\)'),
    ulkeAd:{TR:'Türkiye',GB:'Birleşik Krallık',US:'Amerika Birleşik Devletleri',YOK:'Seçilmedi'},
    kesir:'Yalnızca içerik listesini analiz et',tumunu:'Tümünü seç',elimde:'Bu ürün elimde',yokRe:/henüz veritabanında yok/,metinRe:/Okunan metin burada görünür/,
    metinU:'Buğday unu, şeker, E322.',metinOff:'Buğday unu, şeker, E330.',metinFoto:'İçindekiler: Buğday unu, şeker, E322.'},
  en:{loc:'en-US',profil:'My Profile',ulke:'Country',etiketOku:'Read Label',olcum:'Anonymous Usage Count',kapali:'Off',
    barkod:'Scan barcode',elle:'Barcode number',ara:'Search',yok:'This product is not in the database yet',magaza:'In-Store Barcode',
    foto:'Take photo',galeri:'From gallery',tamam:/Reading complete/,
    bulundu:k=>new RegExp('Product found \\('+k+'\\)'),
    ulkeAd:{TR:'Türkiye',GB:'United Kingdom',US:'United States'},
    kesir:'Analyse only the ingredient list',tumunu:'Select all',elimde:'I have this product',yokRe:/not in the database yet/,metinRe:/The text that was read appears here/,
    metinU:'Wheat flour, sugar, E322.',metinOff:'Wheat flour, sugar, E330.',metinFoto:'Ingredients: Wheat flour, sugar, E322.'},
};
const YOK=ean('869999912345');      // gömülü veride yok
const ADLI='0000869379248';          // gömülü veride adı var, içeriği yok
const GOMULU='8699118059905';        // gömülü veride içeriği var (data/barkod_off.json)
const KISITLI='2012345001503';       // mağaza içi (2… öneki): ürünü tanımlamaz

function png(){return Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64')}
// Verilen boyutta beyaz, gri tonlu PNG (gerçekçi boyda fotoğraf; okunan metni köprü ya da Worker taklidi verir)
function pngBoyut(w,h){
  const T=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;T[n]=c>>>0}
  const crc=b=>{let c=0xffffffff;for(const x of b)c=T[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0};
  const parca=(tur,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(tur),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([l,td,c])};
  const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=0;
  const ham=Buffer.alloc((w+1)*h,255);for(let y=0;y<h;y++)ham[y*(w+1)]=0;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),parca('IHDR',ih),parca('IDAT',zlib.deflateSync(ham)),parca('IEND',Buffer.alloc(0))]);
}
const json=(q,o)=>q.fulfill({status:200,contentType:'application/json',headers:CORS,body:JSON.stringify(o)}).catch(()=>{});

// Worker taklidi. cfg: {urun:{ms,govde}, off:{ms,govde}, ocr:{ms,govde}}; verilmeyen yol "bulunamadı" döner.
// Döner kayıt: olcum [{t,q,url,govde}], urunGet [t], offGet [t], ocr sayısı
async function workerKur(p,cfg){
  cfg=cfg||{};
  const r={olcum:[],urunGet:[],offGet:[],ocr:0};
  await p.route(/inapp-ocr-[^/]*\.workers\.dev/,async q=>{
    const rq=q.request(),m=rq.method(),u=new URL(rq.url()),yol=u.pathname;
    if(m==='OPTIONS')return q.fulfill({status:204,headers:CORS}).catch(()=>{});
    if(yol==='/olcum'){r.olcum.push({t:Date.now(),q:u.searchParams,url:rq.url(),govde:rq.postData()||''});return q.fulfill({status:204,headers:CORS}).catch(()=>{})}
    // c.mod==='abort': ağ hatası; c.durum: HTTP durumu (ör. 500); aksi halde c.govde (yoksa {bulundu:false}) 200 ile
    const kur=(a,dizi)=>{dizi.push(Date.now());return (async()=>{const c=a||{};if(c.ms)await bekle(c.ms);
      if(c.mod==='abort')return q.abort().catch(()=>{});
      if(c.durum)return q.fulfill({status:c.durum,contentType:'application/json',headers:CORS,body:'{"hata":"x"}'}).catch(()=>{});
      return json(q,c.govde||{bulundu:false})})()};
    if(m==='GET'&&/^\/urun\//.test(yol))return kur(cfg.urun,r.urunGet);
    if(m==='GET'&&/^\/off\//.test(yol))return kur(cfg.off,r.offGet);
    if(m==='POST'&&/"image"/.test(rq.postData()||'')){r.ocr++;let c=cfg.ocr||{};
      if(c.sira)c=c.sira[Math.min(r.ocr,c.sira.length)-1];   // sıralı yanıtlar: [{durum:500},{govde:…}]
      if(c.ms)await bekle(c.ms);
      if(c.kapi)await c.kapi;   // yanıt, test kapıyı açana dek bekler (okuma_karari.js)
      if(c.mod==='abort')return q.abort().catch(()=>{});
      if(c.durum)return q.fulfill({status:c.durum,contentType:'application/json',headers:CORS,body:JSON.stringify(c.hataGovde||{error:'x'})}).catch(()=>{});
      return json(q,c.govde||{text:''})}
    if(m==='GET'&&/^\/topluluk/.test(yol)&&cfg.topluluk)return json(q,cfg.topluluk);
    if(m==='GET')return json(q,{});
    return json(q,{ok:true});
  });
  return r;
}
// Ölçüm olayları: o=u (ülke ayrımlı barkod), o=s (süre)
const olayU=r=>(r.w||r).olcum.filter(x=>x.q.get('o')==='u');
const olayS=r=>(r.w||r).olcum.filter(x=>x.q.get('o')==='s');
const anahtar=x=>[...x.q.keys()].sort().join(',');
// z kovası (ms sınırları [500,1000,2000,3000,5000,10000])
const kova=ms=>[500,1000,2000,3000,5000,10000].filter(s=>ms>=s).length;

// Profilim › Ayarlar: ülke (ISO kodu; null = seçilmedi) ve ölçüm kapatma; sonra Etiket Oku'ya dönülür
async function ayarla(p,d,ok,ad,{ulke,olcumKapali}){
  if(!ulke&&!olcumKapali)return;
  const prof=p.getByRole('link',{name:d.profil});
  ok(await gorunur(prof),ad+': "'+d.profil+'" bağlantısı görünmüyor');
  await prof.first().click();
  if(ulke){
    const sec=p.getByRole('combobox',{name:d.ulke});
    ok(await gorunur(sec),ad+': "'+d.ulke+'" seçimi görünmüyor');
    await sec.first().selectOption({label:d.ulkeAd[ulke]});
  }
  if(olcumKapali){
    const sec=p.getByRole('combobox',{name:d.olcum});
    ok(await gorunur(sec),ad+': "'+d.olcum+'" seçimi görünmüyor');
    await sec.first().selectOption({label:d.kapali});
  }
  await p.waitForTimeout(300);
  await p.getByRole('link',{name:d.etiketOku}).first().click();
}
async function barkodAra(p,d,kod){
  const dg=p.getByRole('button',{name:d.barkod});
  // Görünüm değişirken düğme bir an eski görünümde kalıp tıklama boşa gidebilir: kutu açılana dek yeniden dener.
  // Karar, uzun beklemeyle bulunan sonuçtan verilir; kısa (500 ms) yeniden denetim yük altında görünür kutuya hata fırlatıyordu
  let acik=await gorunur(kutu0(p,d),500);   // yalnız "zaten açık mı" sorusu; false tıklamaya yol açmaz
  for(let i=0;i<2&&!acik;i++){
    if(await gorunur(dg,10000))await dg.first().click();
    acik=await gorunur(kutu0(p,d),25000);
  }
  if(!acik)throw new Error('barkod kutusu açılmadı. Ekran: '+(await p.locator('body').innerText()).replace(/\n+/g,' | ').slice(0,1200));
  await kutu0(p,d).fill(kod);
  await p.getByRole('button',{name:d.ara,exact:true}).click();
}
const kutu0=(p,d)=>p.getByLabel(d.elle).first();
async function dosyaVerGaleri(p,d,ad){
  await p.getByLabel(d.galeri,{exact:true}).setInputFiles({name:ad||'etiket.png',mimeType:'image/png',buffer:png()});
}
async function dosyaVerKamera(p,loc){
  const fc=p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});
  await loc.click();
  await (await fc).setFiles({name:'etiket.png',mimeType:'image/png',buffer:png()});
}
// Koşul sağlanana dek yoklar (en çok ms); sağlandıysa true
async function bekleKosul(f,ms){const son=Date.now()+(ms||8000);while(Date.now()<son){if(await f())return true;await bekle(100)}return false}
// Sayı yerleşene dek (art arda iki okuma aynı) okur: "yok" iddiaları için
const yerles=(oku,ms)=>yerlesince(oku,ms||4000,500);

module.exports={ac,gorunur,yerlesince,bekle,CORS,ean,DIL,YOK,ADLI,GOMULU,KISITLI,png,json,workerKur,olayU,olayS,anahtar,kova,
  pngBoyut,ayarla,barkodAra,dosyaVerGaleri,dosyaVerKamera,bekleKosul,yerles};
