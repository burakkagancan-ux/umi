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
  // 3. İşleyici hiç bağlanmadan "Örnek metin dene" (18.12.2026, kabul/firebase_analitik A4 CI'da "Özet görünmedi": Profilim'den Etiket Oku'ya
  // dönülüp hemen dokunuldu; arayuz_sonuc.js henüz çalışmamıştı, dokunma kayboldu). Beklenen: düğme işleyici bağlanana dek kullanılamaz,
  // kullanıcının (Playwright'ın) dokunması bağlanınca işler ve sonuç çıkar.
  {const ctx3=await br.newContext({...opt,reducedMotion:'reduce'}),errs3=[],p3=await newPage(ctx3);watch(p3,errs3);
    try{
      let birak;const bekle=new Promise(r=>{birak=r});
      await p3.route(/\/js\/arayuz_sonuc\.js$/,async r=>{await bekle;await r.continue()});
      await p3.goto(B+'ocr.html',{waitUntil:'commit'});
      await p3.waitForSelector('#ornek',{state:'attached',timeout:15000});
      ok(await p3.evaluate(()=>typeof document.getElementById('ornek').onclick!=='function'),'3 ön koşul: arayuz_sonuc.js geciktirildiği hâlde işleyici bağlı');
      const tik=p3.click('#ornek',{timeout:15000}).catch(e=>e);
      await p3.waitForTimeout(300);birak();await tik;
      await p3.waitForFunction(()=>document.querySelectorAll('#sonuc .res').length>0,null,{timeout:15000}).catch(()=>{});
      ok(await p3.evaluate(()=>document.querySelectorAll('#sonuc .res').length>0),'3: işleyiciden önce dokunulan "Örnek metin dene" sonuç vermedi');
      ok(errs3.length===0,'3: sayfa hatası: '+errs3.join(' | '));
    }finally{await ctx3.close()}}
  // 4. Sonuç alanı arayuz_sayfa.js'teki gözlemciyle görünür olur (body.sonuclu). "Örnek metin dene" ondan önce açılırsa sonuç çizilir ama gizli
  // kalır (18.12.2026, kabul/firebase_analitik A4 CI'da "Özet görünmedi"). Beklenen: erken dokunulan örneğin sonucu görünür.
  {const c=await br.newContext({...opt,reducedMotion:'reduce'}),e=[],p4=await newPage(c);watch(p4,e);
    try{
      let birak;const bekle=new Promise(r=>{birak=r});
      await p4.route(/\/js\/arayuz_sayfa\.js$/,async r=>{await bekle;await r.continue()});
      await p4.goto(B+'ocr.html',{waitUntil:'commit'});
      // Temizlik türü: listesi arayuz_sayfa.js'i beklemeden yüklenir, sonuç gözlemciden önce çizilebilir (CI'daki A4 "açık" yolu)
      await p4.waitForFunction(()=>{const b=document.getElementById('m-tem');return b&&typeof b.onclick==='function'},null,{timeout:15000});
      await p4.evaluate(()=>document.getElementById('m-tem').click());
      const tik=p4.click('#ornek',{timeout:15000}).catch(x=>x);
      await p4.waitForFunction(()=>!!document.querySelector('#sonuc .res'),null,{timeout:4000}).catch(()=>{});
      // Sonuç çizildiyse görünür olmalı: gizli çizilip sonraki bir yeniden çizimle görünmesi şansa kalır (CI'da kalmadı)
      ok(await p4.evaluate(()=>{const r=document.querySelector('#sonuc .res');return !r||r.offsetParent!==null}),'4: sonuç çizildi ama gizli (body.sonuclu yok)');
      birak();await tik;
      await p4.waitForFunction(()=>{const r=document.querySelector('#sonuc .res');return r&&r.offsetParent!==null},null,{timeout:15000}).catch(()=>{});
      ok(await p4.evaluate(()=>{const r=document.querySelector('#sonuc .res');return !!r&&r.offsetParent!==null}),'4: erken dokunulan örneğin sonucu görünmüyor (body.sonuclu: '+await p4.evaluate(()=>document.body.classList.contains('sonuclu'))+')');
      ok(e.length===0,'4: sayfa hatası: '+e.join(' | '));
    }finally{await c.close()}}
  // 5. Tür düğmesi işleyicisi (arayuz_kozmetik.js) bağlanmadan dokunulan tür kaybolmaz.
  {const c=await br.newContext({...opt,reducedMotion:'reduce'}),e=[],p5=await newPage(c);watch(p5,e);
    try{
      let birak;const bekle=new Promise(r=>{birak=r});
      await p5.route(/\/js\/arayuz_kozmetik\.js$/,async r=>{await bekle;await r.continue()});
      await p5.goto(B+'ocr.html',{waitUntil:'commit'});
      await p5.waitForSelector('#m-tem',{state:'attached',timeout:15000});
      const tik=p5.click('#m-tem',{timeout:15000}).catch(x=>x);
      await p5.waitForTimeout(500);birak();await tik;
      await p5.waitForFunction(()=>typeof MODE!=='undefined'&&MODE==='tem',null,{timeout:15000}).catch(()=>{});
      ok(await p5.evaluate(()=>typeof MODE!=='undefined'&&MODE==='tem'&&document.getElementById('m-tem').getAttribute('aria-checked')==='true'),'5: erken dokunulan tür (temizlik) seçilmedi');
      ok(e.length===0,'5: sayfa hatası: '+e.join(' | '));
    }finally{await c.close()}}

  // 6. Dil dosyası gecikirken dokunulan tür ve Karşılaştır: ekrana ham çeviri anahtarı ("koz.yukleniyor") yazılmaz; dil inince tür seçili, metin çevrili.
  {const c=await br.newContext({...opt,reducedMotion:'reduce'}),e=[],p6=await newPage(c);watch(p6,e);
    try{
      let birak;const bekle=new Promise(r=>{birak=r});
      await p6.route(/\/i18n\/(tr|en)\.json$/,async r=>{await bekle;await r.continue()});
      await p6.goto(B+'ocr.html',{waitUntil:'commit'});
      await p6.waitForFunction(()=>typeof tabSync==='function',null,{timeout:15000});   // son betik (arayuz_sayfa.js) çalıştı
      await p6.click('#m-koz');await p6.click('#karsla');
      const ham=()=>p6.evaluate(()=>['st','sonuc','camtxt','karsla'].map(i=>document.getElementById(i).textContent).filter(x=>/^[a-z]+(\.[a-z0-9_]+)+$/.test(x.trim())));
      ok(await p6.evaluate(()=>!DIL_KURULDU),'6 ön koşul: dil dosyası geciktirildiği hâlde kurulmuş');
      ok((await ham()).length===0,'6: dil inmeden ham anahtar yazıldı: '+await ham());
      birak();
      await p6.waitForFunction(()=>DIL_KURULDU&&MODE==='koz'&&document.getElementById('st').textContent!=='',null,{timeout:15000}).catch(()=>{});
      ok(await p6.evaluate(()=>MODE==='koz'&&document.getElementById('m-koz').getAttribute('aria-checked')==='true'),'6: dil inmeden dokunulan tür kayboldu');
      ok((await ham()).length===0,'6: dil indikten sonra ham anahtar kaldı: '+await ham());
      ok(e.length===0,'6: sayfa hatası: '+e.join(' | '));
    }finally{await c.close()}}

};
