// Umi simgesi her yerde kaynak/simge/umi.svg'den mi (29.12.2026)? 1.0 (6)-(8) derlemeleri Capacitor'ın hazır simgesiyle çıktı, çünkü
// gen_simge.js iOS paketini yazmıyordu ve hiçbir test bakmıyordu. PNG'ler açılır, simgenin ayırt edici noktalarındaki renk SVG'deki
// renkle karşılaştırılır: beyaz ışın, mercek, merceğin içi (zemin), üç renkli ışın, dört köşe. Üretim: node gen_simge.js
const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const K=path.join(__dirname,'..');
const IOS='uygulama/ios/App/App/Assets.xcassets/AppIcon.appiconset';
let denetim=0,hata=0;
function ok(kosul,ileti){denetim++;if(!kosul){hata++;console.log('HATA: '+ileti)}}

/* 8 bit, taramasız PNG'yi açar: {en, boy, kanal, piksel(x,y) → [r,g,b]} */
function pngOku(dosya){
  const b=fs.readFileSync(dosya);let i=8,en,boy,tur,derinlik,taramali;const veri=[];
  while(i<b.length){
    const n=b.readUInt32BE(i),ad=b.toString('latin1',i+4,i+8),g=b.subarray(i+8,i+8+n);
    if(ad==='IHDR'){en=g.readUInt32BE(0);boy=g.readUInt32BE(4);derinlik=g[8];tur=g[9];taramali=g[12]}
    if(ad==='IDAT')veri.push(g);
    i+=12+n;
  }
  const kanal={2:3,6:4}[tur];
  if(derinlik!==8||!kanal||taramali)throw new Error(dosya+': beklenmeyen PNG biçimi (tür '+tur+', '+derinlik+' bit)');
  const ham=zlib.inflateSync(Buffer.concat(veri)),sat=en*kanal,p=Buffer.alloc(sat*boy);
  for(let y=0;y<boy;y++){
    const f=ham[y*(sat+1)];
    for(let x=0;x<sat;x++){
      const sol=x>=kanal?p[y*sat+x-kanal]:0,ust=y?p[(y-1)*sat+x]:0,cap=y&&x>=kanal?p[(y-1)*sat+x-kanal]:0;
      let ek=0;
      if(f===1)ek=sol;else if(f===2)ek=ust;else if(f===3)ek=(sol+ust)>>1;
      else if(f===4){const t=sol+ust-cap,a=Math.abs(t-sol),c=Math.abs(t-ust),d=Math.abs(t-cap);ek=a<=c&&a<=d?sol:c<=d?ust:cap}
      p[y*sat+x]=(ham[y*(sat+1)+1+x]+ek)&255;
    }
  }
  return {en,boy,kanal,piksel:(x,y)=>[...p.subarray((y*en+x)*kanal,(y*en+x)*kanal+3)]};
}

const svg=fs.readFileSync(path.join(K,'kaynak/simge/umi.svg'),'utf8');
const renk=r=>{const h=r.length===4?[...r.slice(1)].map(c=>c+c).join(''):r.slice(1);return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const al=(re,ad)=>{const m=svg.match(re);if(!m)throw new Error('umi.svg değişmiş, '+ad+' bulunamadı: bu testin noktaları da yenilenir');return renk(m[1])};
const ZEMIN=al(/<rect [^>]*fill="(#\w+)"/,'zemin'),MERCEK=al(/<circle cx="232" cy="256" r="80"[^>]*stroke="(#\w+)"/,'mercek');
const GELEN=al(/<path d="M80 256 H152" stroke="(#\w+)"/,'gelen ışın'),UST=al(/<path d="M312 256 L432 168" stroke="(#\w+)"/,'üst ışın');
const ORTA=al(/<path d="M312 256 H440" stroke="(#\w+)"/,'orta ışın'),ALT=al(/<path d="M312 256 L432 344" stroke="(#\w+)"/,'alt ışın');
const NOKTA=[   // [ad, x, y (512'lik SVG'de), renk]
  ['sol üst köşe',4,4,ZEMIN],['sağ üst köşe',507,4,ZEMIN],['sol alt köşe',4,507,ZEMIN],['sağ alt köşe',507,507,ZEMIN],
  ['gelen ışın',110,256,GELEN],['mercek üstü',232,176,MERCEK],['mercek altı',232,336,MERCEK],['merceğin içi',232,256,ZEMIN],
  ['üst ışın',402,190,UST],['orta ışın',410,256,ORTA],['alt ışın',402,322,ALT],['ışınların arası',430,212,ZEMIN],
];
function simge(dosya,boyut,saydamsiz,kare){   // kare: simge görüntünün [x, y, kenar] karesindeyse (açılış logosu); köşeler orada yuvarlak
  let r;try{r=pngOku(path.join(K,dosya))}catch(e){ok(false,String(e.message));return}
  ok(r.en===boyut&&r.boy===boyut,`${dosya}: ${r.en}x${r.boy}, beklenen ${boyut}x${boyut}`);
  if(saydamsiz)ok(r.kanal===3,`${dosya}: saydamlık kanalı var; App Store kabul etmez`);
  const [kx,ky,kk]=kare||[0,0,r.en];
  for(const [ad,x,y,b] of NOKTA){
    if(kare&&ad.endsWith('köşe'))continue;
    const g=r.piksel(kx+Math.floor(x*kk/512),ky+Math.floor(y*kk/512));
    ok(g.every((v,i)=>Math.abs(v-b[i])<=3),`${dosya}: ${ad} rgb(${g}), umi.svg'de rgb(${b}). Umi simgesi değil ya da eski: node gen_simge.js`);
  }
}
simge('icon-512.png',512);simge('icon-192.png',192);simge('apple-touch-icon.png',180);
// iOS kümesindeki her görüntü denetlenir (koyu/renkli biçim eklenirse o da buraya yazılmadan geçmez)
const gorseller=JSON.parse(fs.readFileSync(path.join(K,IOS,'Contents.json'),'utf8')).images.map(g=>g.filename).filter(Boolean);
ok(gorseller.length===1,'AppIcon kümesinde '+gorseller.length+' görüntü var, beklenen 1');
for(const g of gorseller)simge(IOS+'/'+g,1024,true);
// Açılış ekranı logosu: kaynak ve paketteki kopyası, açık ve koyu (kopyaların aynılığı ve boy ölçümü test/acilis_imza.py'de)
for(const k of ['uygulama/ios-kaynak/acilis','uygulama/ios/App/App/Assets.xcassets'])
  for(const f of ['acilis_logo.png','acilis_logo_koyu.png'])simge(k+'/AcilisLogo.imageset/'+f,1024,false,[262,193,500]);
// Noktalar biçim değişikliğini (ör. çizgi kalınlığı) görmez: SVG'lerin ve PNG'lerin özeti gen_simge.js'in yazdığıyla aynı olmalı
const o=JSON.parse(fs.readFileSync(path.join(K,'kaynak/simge/ozet.json'),'utf8')),oz=d=>crypto.createHash('sha256').update(fs.readFileSync(path.join(K,d))).digest('hex');
const svgler=fs.readdirSync(path.join(K,'kaynak/simge')).filter(f=>f.endsWith('.svg')).map(f=>'kaynak/simge/'+f).sort();
ok(JSON.stringify(Object.keys(o.kaynak).sort())===JSON.stringify(svgler),'ozet.json kaynakları '+Object.keys(o.kaynak)+', klasörde '+svgler);
ok(Object.keys(o.uretilen).length===11,'ozet.json üretilen sayısı '+Object.keys(o.uretilen).length+', beklenen 11');
for(const [d,h] of Object.entries({...o.kaynak,...o.uretilen}))ok(oz(d)===h,d+': son üretimden beri değişmiş. node gen_simge.js');
// Maskelenebilir simge ayrı SVG: biçimi umi.svg ile aynı kalmalı (yalnız %80 küçültme farkı)
const sekil=s=>s.replace(/<!--.*?-->/gs,'').match(/<(rect|path|circle) [^>]*>/g).join('\n');
ok(sekil(fs.readFileSync(path.join(K,'kaynak/simge/umi-maskable.svg'),'utf8'))===sekil(svg),'umi-maskable.svg biçimi ya da rengi umi.svg ile aynı değil');
console.log(`uygulama_simgesi: ${denetim} denetim, ${hata} hata`);
process.exit(hata?1:0);
