// Uygulama simgeleri: kaynak/simge/*.svg → kökteki PNG'ler (manifest, sayfaların sekme simgesi, Apple, paylaşım kartı logosu).
// Simge değişince yalnızca SVG düzenlenir, sonra: node gen_simge.js && python3 uret.py (sw.js önbellek adı yenilensin).
// iOS uygulama simgesi de buradan çıkar (29.12.2026; o güne dek pakette Capacitor'ın hazır simgesi duruyordu): 1024 px, saydamlıksız
// (App Store saydam simge kabul etmez). Yerel açılış ekranının logosu da (açık ve koyu: yuvarlatılmış simge + "Umi") burada çizilir ve
// iki yerine yazılır: uygulama/ios-kaynak/acilis (kaynak) ve ios/App (xcode_ekle.py'nin kopyası). Denetim: test/uygulama_simgesi.js.
// Tarayıcıyla çizer (Playwright 1.47.2, arayüz testiyle aynı kurulum); CI'da çalışmaz, PNG'ler depoya eklenir.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {chromium}=require('playwright');
const K=path.join(__dirname,'kaynak','simge');
const CIKTI=[  // [svg, png, boyut, saydamlıksız]
  ['umi.svg','icon-512.png',512],
  ['umi.svg','icon-192.png',192],
  ['umi.svg','apple-touch-icon.png',180],
  ['umi-maskable.svg','icon-maskable-512.png',512],
  ['umi-32.svg','favicon-32.png',32],
  ['umi-16.svg','favicon-16.png',16],
  ['umi.svg','uygulama/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',1024,true],
];

const ACILIS=['uygulama/ios-kaynak/acilis/AcilisLogo.imageset','uygulama/ios/App/App/Assets.xcassets/AcilisLogo.imageset'];
const LOGOLAR=[['acilis_logo.png','#1B2A6B'],['acilis_logo_koyu.png','#E8EEF9']];   // [dosya, yazı rengi]; renkler seçildi

// Hangi SVG'den hangi PNG çıktı: test/uygulama_simgesi.js özetleri karşılaştırır, SVG değişip PNG eski kalırsa düşer (29.12.2026).
const ozet=d=>crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,d))).digest('hex');
function ozetYaz(){
  const kaynak=[...new Set(CIKTI.map(c=>c[0]))].map(s=>'kaynak/simge/'+s),uretilen=[...CIKTI.map(c=>c[1]),...ACILIS.flatMap(y=>LOGOLAR.map(l=>y+'/'+l[0]))];
  const al=l=>Object.fromEntries(l.map(d=>[d,ozet(d)]));
  fs.writeFileSync(path.join(K,'ozet.json'),JSON.stringify({kaynak:al(kaynak),uretilen:al(uretilen)},null,1)+'\n');
}

(async()=>{
  const br=await chromium.launch();
  for(const [svg,png,n,dolu] of CIKTI){
    const p=await br.newPage({viewport:{width:n,height:n},deviceScaleFactor:1});
    const s=fs.readFileSync(path.join(K,svg),'utf8').replace('<svg ','<svg width="'+n+'" height="'+n+'" ');
    await p.setContent('<html><body style="margin:0;background:transparent">'+s+'</body></html>');
    await p.screenshot({path:path.join(__dirname,png),omitBackground:!dolu,clip:{x:0,y:0,width:n,height:n}});
    await p.close();
    console.log(png,n+'x'+n);
  }
  // Açılış logosu: 1024'lük saydam kare, simge 500 px (köşe %22,4: seçildi, iOS simge köşesine yakın), altında uygulamanın başlık yazı tipi
  const yazi=fs.readFileSync(path.join(__dirname,'fonts','manrope-latin-wght-normal.woff2')).toString('base64');
  const simge=fs.readFileSync(path.join(K,'umi.svg'),'utf8').replace('<svg ','<svg width="500" height="500" ');
  for(const [ad,renk] of LOGOLAR){
    const p=await br.newPage({viewport:{width:1024,height:1024},deviceScaleFactor:1});
    await p.setContent('<html><style>@font-face{font-family:M;src:url(data:font/woff2;base64,'+yazi+');font-weight:200 800}body{margin:0;background:transparent}'
      +'.s{position:absolute;left:262px;top:193px;width:500px;height:500px;border-radius:112px;overflow:hidden}.s svg{display:block}'
      +'.y{position:absolute;left:0;width:1024px;top:712px;text-align:center;font:800 112px/132px M;letter-spacing:-2px;color:'+renk+'}</style>'
      +'<body><div class="s">'+simge+'</div><div class="y">Umi</div></body></html>');
    if(!await p.evaluate(async()=>{await document.fonts.load('800 112px M');return document.fonts.check('800 112px M')&&document.fonts.size===1}))throw new Error('Manrope yüklenmedi');
    const png=await p.screenshot({omitBackground:true,clip:{x:0,y:0,width:1024,height:1024}});
    for(const y of ACILIS)fs.writeFileSync(path.join(__dirname,y,ad),png);
    await p.close();
    console.log(ad,'1024x1024');
  }
  await br.close();
  ozetYaz();
})();
