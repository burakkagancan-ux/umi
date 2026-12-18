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
  // 2. Fotoğraf erken seçilir (18.12.2026, kabul/elle_alerjen "B tr" CI'da her koşuda "Worker'a 0 okuma isteği": Profilim'den Etiket Oku'ya
  // dönülünce dosya, change işleyicisi bağlanmadan seçiliyordu; seçim kayboluyor, okuma hiç başlamıyordu). Beklenen: betikler yüklenince
  // girişte bekleyen dosya okunur (Worker'a tam bir istek).
  {const ctx2=await br.newContext({...opt,reducedMotion:'reduce'}),errs2=[],p2=await newPage(ctx2);watch(p2,errs2);
    try{
      let birak;const bekle=new Promise(r=>{birak=r});let istek=0;
      await p2.route(/inapp-ocr-[^/]*\.workers\.dev/,r=>{const q=r.request();
        if(q.method()==='POST'&&/"image"/.test(q.postData()||'')){istek++;return r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({text:'İçindekiler: su, şeker, tuz.'})})}
        return r.abort()});
      await p2.route(/\/js\/arayuz_sayfa\.js$/,async r=>{await bekle;await r.continue()});
      await p2.goto(B+'ocr.html',{waitUntil:'commit'});
      await p2.waitForSelector('#dosya',{state:'attached',timeout:15000});
      ok(await p2.evaluate(()=>typeof fotoSec)==='undefined','2 ön koşul: arayuz_sayfa.js geciktirildiği hâlde fotoSec tanımlı; yarış penceresi kurulamadı');
      const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
      await p2.setInputFiles('#dosya',{name:'e.png',mimeType:'image/png',buffer:png});
      birak();
      await p2.waitForFunction(()=>/şeker/.test((document.getElementById('metin')||{}).value||''),null,{timeout:15000}).catch(()=>{});
      ok(istek===1,'2: işleyiciden önce seçilen fotoğraf okunmadı (Worker\'a '+istek+' istek)');
      ok(errs2.length===0,'2: sayfa hatası: '+errs2.join(' | '));
    }finally{await ctx2.close()}}
};
