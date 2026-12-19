// Arayüz testi: sayfalar gerçek bir tarayıcıda (Chromium, telefon genişliği) açılır ve tıklanır.
// Gerekli: npm i --no-save playwright@1.47.2 && npx playwright install chromium. Çalıştır: node test/arayuz.js [grup numarası … | kabul]
// Gruplar test/arayuz/<n>_*.js ve test/kabul/*.js (kabul testleri; belgeler/mimari/testler.md); her biri kendi tarayıcı bağlamı ve sunucusuyla, birbirinden bağımsız ve paralel çalışır
// (aynı anda en çok ARAYUZ_ESZAMAN grup; varsayılan işlemci sayısı).
// Bir grup önceki bir grubun bıraktığı duruma dayanmaz; gerekiyorsa başında o durumu kendisi kurar.
// Denetlenen: konsol hatası yok; üç modda örnek analiz; üç modda karşılaştırma; ansiklopedi renkleri ve arama;
// İngilizce tur (dil seçimi, üç modda analiz, paylaşım kartı, karşılaştırma, çevrilmemiş veri işareti, sağdan sola kart çizimi);
// çevrimdışı açılış (service worker önbelleğinden kozmetik ve temizlik analizi).
// Tarayıcının dili: Türkçe bölümler tr-TR ile açılır (Playwright varsayılanı en-US; o zaman sayfa İngilizce açılırdı).
const fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const {sunucu}=require('./arayuz/ortak.js');
const D=path.join(__dirname,'arayuz'),KD=path.join(__dirname,'kabul');
const secili=process.argv.slice(2);
// Kabul testleri (test/kabul/*.js, _ ile başlayan yardımcılar hariç) de birer grup: "kabul" seçimiyle yalnızca onlar, "kabul:<ad>" ile tek dosya çalışır
const gruplar=[
  ...fs.readdirSync(D).filter(f=>/^\d+_.*\.js$/.test(f)&&(!secili.length||secili.includes(f.split('_')[0]))).sort().map(f=>path.join(D,f)),
  ...(fs.existsSync(KD)?fs.readdirSync(KD):[]).filter(f=>/^[^_].*\.js$/.test(f)&&(!secili.length||secili.includes('kabul')||secili.includes('kabul:'+f.replace(/\.js$/,'')))).sort().map(f=>path.join(KD,f))];
if(!gruplar.length){console.log('HATA: seçimle eşleşen grup yok: '+secili.join(' '));process.exit(1)}

(async()=>{
  const br=await chromium.launch();
  const opt={viewport:{width:390,height:844},serviceWorkers:'block',locale:'tr-TR'};
  // Arayüz grupları (test/arayuz/; kabul testleri değil): "Örnek metin dene" kullanıcıdan gizli, testte ?ornek=1 bayrağıyla görünür
  // (js/magaza.js testBayrak; 18.12.2026). Gruplar Premium açık koşar: günde 5 ücretsiz karşılaştırma/geçmiş sınırı eski grupların
  // akışlarını keserdi; ücretsiz yol test/premium.js (birim) ve test/kabul/onyuz_premium.js'te sınanır. Grup kendi premium kaydını yazarsa o geçerli.
  const TEST_INIT=()=>{try{sessionStorage.setItem('umi_ornek','1');if(!localStorage.getItem('premium'))localStorage.setItem('premium',JSON.stringify({plan:'omur',kaynak:'test'}))}catch(e){}};
  const arayuzBr=new Proxy(br,{get(h,k){
    if(k==='newContext')return async(...a)=>{const c=await h.newContext(...a);await c.addInitScript(TEST_INIT);return c};
    if(k==='newPage')return async(...a)=>{const p=await h.newPage(...a);await p.addInitScript(TEST_INIT);return p};
    const v=h[k];return typeof v==='function'?v.bind(h):v}});
  let n=0,fail=0;
  // Aynı anda en çok ESZAMAN grup koşar (varsayılan: işlemci sayısı, en az 2; ARAYUZ_ESZAMAN ile değişir).
  // Sınırsız koşuda 48 grup tek tarayıcıda birlikte açılıyor, 4 çekirdekli CI'da her koşuda başka bir zaman aşımı düşüyordu (gözlem 0276).
  const ESZAMAN=Math.max(1,parseInt(process.env.ARAYUZ_ESZAMAN,10)||Math.max(2,require('os').cpus().length));
  const havuz=f=>{const s=[];let i=0;const isci=async()=>{while(i<gruplar.length){const k=i++;s[k]=await f(gruplar[k])}};
    return Promise.all(Array.from({length:Math.min(ESZAMAN,gruplar.length)},isci)).then(()=>s)};
  const sonuc=await havuz(async g=>{
    const ad=path.relative(__dirname,g).replace(/^arayuz[\\/]/,'').replace(/\.js$/,''),bas=Date.now(),server=sunucu();
    await new Promise(r=>server.listen(0,r));
    const B='http://localhost:'+server.address().port+'/';
    const ok=(c,m)=>{n++;if(!c){fail++;console.log('HATA ['+ad+']',m)}};
    try{await require(g)({br:g.startsWith(D)?arayuzBr:br,B,opt,ok,server})}
    catch(e){fail++;console.log('HATA ['+ad+'] durdu:',e.message,(e.stack||'').split('\n').filter(l=>/\/test\/(arayuz|kabul)\//.test(l)).join(' | '))}
    await new Promise(r=>{server.close(r);server.closeAllConnections()});
    return ad+' '+((Date.now()-bas)/1000).toFixed(1)+' sn';
  });
  await br.close();
  console.log(sonuc.join(' · '));
  console.log(n+' arayüz denetimi, '+fail+' hata');process.exit(fail?1:0);
})().catch(e=>{console.log('HATA',e.message);process.exit(1)});
