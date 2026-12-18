// Arayüz testi, 15. grup: sayfa betikleri yüklenirken erken dokunma (18.12.2026).
// Klasik betikler defer ile sırayla çalışır; ikisinin arasında tarayıcı dokunmayı işleyebilir. "Örnek metin dene" işleyicisi
// js/arayuz_sonuc.js'te bağlanıyor, çağırdığı fotoTemizle js/arayuz_sayfa.js'te tanımlı: arada dokunulursa "fotoTemizle is not defined"
// ve hiçbir sonuç yok (kabul/firebase_analitik CI'da ve yük altında yerelde bu yüzden düştü: "Özet görünmedi"). Yavaş telefonda kullanıcı da yaşar.
// Yeniden üretme: arayuz_sayfa.js yanıtı geciktirilir, işleyici bağlanınca hemen tıklanır. Beklenen: sayfa hatası yok, betikler yüklenince sonuç çıkar.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const {newPage,watch}=require('./ortak.js');

module.exports=async({br,B,opt,ok})=>{
  const ctx=await br.newContext({...opt,reducedMotion:'reduce'}),errs=[],p=await newPage(ctx);watch(p,errs);
  try{
    let birak;const bekle=new Promise(r=>{birak=r});
    await p.route(/\/js\/arayuz_sayfa\.js$/,async r=>{await bekle;await r.continue()});
    await p.goto(B+'ocr.html',{waitUntil:'commit'});
    // İşleyici bağlandı (arayuz_sonuc.js çalıştı), arayuz_sayfa.js henüz çalışmadı: yarış penceresi
    await p.waitForFunction(()=>{const b=document.getElementById('ornek');return b&&typeof b.onclick==='function'},null,{timeout:15000});
    const pencere=await p.evaluate(()=>typeof fotoTemizle);
    ok(pencere==='undefined','ön koşul: arayuz_sayfa.js geciktirildiği hâlde fotoTemizle tanımlı ('+pencere+'); yarış penceresi kurulamadı');
    await p.evaluate(()=>document.getElementById('ornek').click());
    birak();
    await p.waitForLoadState('networkidle');
    // Erken dokunma ya kendiliğinden sonuç verir ya da sessizce hiçbir şey yapmaz; hata vermez. Sonra ikinci dokunma her durumda çalışır.
    ok(errs.length===0,'erken dokunmada sayfa hatası: '+errs.join(' | '));
    await p.click('#ornek');
    await p.waitForFunction(()=>document.querySelectorAll('#sonuc .res').length>0,null,{timeout:15000}).catch(()=>{});
    ok(await p.evaluate(()=>document.querySelectorAll('#sonuc .res').length>0),'betikler yüklenince örnek tarama sonuç vermedi');
    ok(errs.length===0,'sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
};
