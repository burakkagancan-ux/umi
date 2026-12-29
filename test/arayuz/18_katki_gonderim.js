// Arayüz testi, 18. grup: katkı gönderimi (denetim INC-4, 22.12.2026). Kabul testi (test/kabul/katki_gonderim.js) yalnız /urun'u sınar; burada
// besin tablosu (/besin), iki isteğin birlikte gidişi ve köşeler: teşekkür yalnız 2xx'ten sonra, hatada tek "Yeniden dene", yalnız gitmeyen
// parça yeniden gider, sonuç yeniden çizilince kendiliğinden gitmez, gövdesiz 204 (Worker'da veritabanı bağlı değil) başarı değildir, ürün değişince de hata söylenir. Doğrulanmamış okuma: 18_kural1_koken.js.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const uyu=ms=>new Promise(r=>setTimeout(r,ms));
async function olunca(f,ms){const son=Date.now()+(ms||6000);for(;;){if(await f())return true;if(Date.now()>son)return false;await uyu(80)}}
const ICERIK='İçindekiler: şeker, buğday unu, bitkisel yağ (palm), kakao, yağsız süt tozu, emülgatör (soya lesitini), tuz, aroma verici.';
const TAB='Besin değerleri 100 g\nEnerji 2151 kJ / 505 kcal\nYağ 25,1 g\nDoymuş yağ 16 g\nKarbonhidrat 68,8 g\nŞekerler 30,5 g\nProtein 3,2 g\nTuz 0,1 g';
const KOD='4006381333931';
const HATA='Katkınız gönderilemedi. Bağlantınızı kontrol edip yeniden deneyin.',BHATA='Besin tablosu gönderilemedi. Bağlantınızı kontrol edip yeniden deneyin.';

module.exports=async({br,B,opt,ok})=>{
  // y: {urun:[…], besin:[…]} sıradaki yanıtlar (sonuncusu yinelenir): durum kodu | 'yeter' (429 kod:yeterli) | 'kesik' | 'asla' | {kapi: söz}; izin: katkı tercihi
  async function kur(y,izin){
    const ctx=await br.newContext({...opt,viewport:{width:390,height:844},locale:'tr-TR'});
    if(izin)await ctx.addInitScript(v=>localStorage.setItem('barkod_katki',v),izin);
    const log={urun:[],besin:[],errs:[]},p=await ctx.newPage();
    p.on('pageerror',e=>log.errs.push(e.message));
    await p.route('**/*',async r=>{
      const rq=r.request(),u=rq.url();
      if(/^(blob:)?http:\/\/localhost:/.test(u))return r.continue();
      const m=/workers\.dev\/(urun|besin)$/.exec(u);
      if(rq.method()==='OPTIONS')return r.fulfill({status:204,headers:CORS}).catch(()=>{});
      if(!m||rq.method()!=='POST')return r.abort().catch(()=>{});
      const s=y[m[1]]||[201];let c=s[Math.min(log[m[1]].length,s.length-1)];log[m[1]].push(rq.postDataJSON());
      if(c==='asla')return;
      if(c&&c.kapi){await c.kapi;c=c.sonra||201}
      if(c==='kesik')return r.abort().catch(()=>{});
      if(c==='yeter')return r.fulfill({status:429,contentType:'application/json',headers:CORS,body:'{"error":"x","kod":"yeterli"}'}).catch(()=>{});
      return r.fulfill(c===204?{status:204,headers:CORS}:{status:c,contentType:'application/json',headers:CORS,body:'{"tamam":true}'}).catch(()=>{});
    });
    await p.goto(B+'ocr.html');await p.waitForLoadState('networkidle');
    const oku=(tx,kod)=>p.evaluate(([k,m])=>{barkodYok(k,null);document.getElementById('metin').value=m;HSCAN=HOCR=true;barkodFoto();run()},[kod||KOD,tx]);
    const metin=()=>p.evaluate(()=>document.getElementById('sonuc').innerText);
    const tekrar=()=>p.getByRole('button',{name:'Yeniden dene',exact:true});
    const kaydet=async()=>{const b=p.locator('#sonuc .bkaynak').getByRole('button',{name:'Kaydet',exact:true});await b.waitFor({timeout:10000});await b.click()};
    return {ctx,p,log,oku,metin,tekrar,kaydet,var_:s=>olunca(async()=>(await metin()).includes(s))};
  }
  const tesekkur=m=>/Teşekkürler/.test(m);
  const bitir=async(r,ad)=>{ok(!r.log.errs.length,ad+': sayfa hatası yok '+r.log.errs);await r.ctx.close()};

  // K1: içerik gitti, tablo gidemedi: teşekkür yalnız içerik için; hata tablonun; düğme yalnız tabloyu yollar
  {const r=await kur({urun:[201],besin:[429,201]});
    await r.oku(ICERIK+'\n'+TAB);await r.kaydet();
    ok(await r.var_(BHATA),'K1: tablonun gidemediği yazılır');
    let m=await r.metin();
    ok(/Teşekkürler/.test(m)&&/İçerik barkodla kaydedildi/.test(m)&&!/besin tablosu barkodla/i.test(m)&&!m.includes(HATA),'K1: teşekkür yalnız kaydedilen içerik için: '+m.slice(0,300));
    ok(await r.tekrar().count()===1,'K1: tek "Yeniden dene"');
    await r.tekrar().click();
    ok(await r.var_('Besin tablosu barkodla ('+KOD+') kaydedildi.'),'K1: yeniden denemede tablo kaydedildi notu');
    m=await r.metin();
    ok(r.log.urun.length===1&&r.log.besin.length===2&&JSON.stringify(r.log.besin[0])===JSON.stringify(r.log.besin[1]),'K1: yalnız tablo, aynı gövdeyle yeniden gitti: '+r.log.urun.length+'/'+r.log.besin.length);
    ok(tesekkur(m)&&!m.includes(BHATA)&&await r.tekrar().count()===0,'K1: hata kalktı, teşekkür duruyor');
    await bitir(r,'K1');}

  // K2: tablo gitti, içerik gidemedi: teşekkür yok; düğme yalnız içeriği yollar; sonra ikisi için teşekkür. Başarısız gönderim aylık sayıya girmez
  {const r=await kur({urun:['kesik',201],besin:[201]});
    await r.oku(ICERIK+'\n'+TAB);await r.kaydet();
    ok(await r.var_(HATA),'K2: katkının gidemediği yazılır');
    ok(!tesekkur(await r.metin())&&await r.tekrar().count()===1,'K2: teşekkür yok, tek düğme');
    const ay=()=>r.p.evaluate(k=>{const a=aylikLoad().ay[ayAnahtar(Date.now())];return !!(a&&a.e&&a.e[k])},KOD);
    ok(!await ay(),'K2: gidemeyen katkı Aylık Özetim\'e yazılmaz');
    await r.tekrar().focus();await r.p.keyboard.press('Enter');
    ok(await r.var_('İçerik ve besin tablosu barkodla kaydedildi'),'K2: sonunda ikisi için teşekkür');
    ok(r.log.urun.length===2&&r.log.besin.length===1,'K2: yalnız içerik yeniden gitti: '+r.log.urun.length+'/'+r.log.besin.length);
    ok(await ay(),'K2: kaydedilince Aylık Özetim\'e yazılır');
    ok(await r.p.evaluate(()=>!!document.activeElement.closest('.tesekkur')),'K2: basılan düğme kalkınca odak kartta kalır');
    await bitir(r,'K2');}

  // K3: ikisi de gidemedi: tek kart, tek düğme, düğme her birini bir kez yollar; sonuç yeniden çizilince kendiliğinden gitmez, kart kalır
  {const r=await kur({urun:[500,201],besin:[500,201]},'evet');
    await r.oku(ICERIK+'\n'+TAB);
    ok(await r.var_(HATA),'K3: sormadan kaydet: katkının gidemediği yazılır');
    let m=await r.metin();
    ok(!m.includes(BHATA)&&!tesekkur(m)&&await r.tekrar().count()===1,'K3: iki hata tek kartta, tek düğme');
    await r.p.evaluate(()=>run());await uyu(500);   // bekleme-bilerek: kendiliğinden gidecek istek sayılsın
    ok(r.log.urun.length===1&&r.log.besin.length===1,'K3: yeniden çizimde kendiliğinden gönderilmez: '+r.log.urun.length+'/'+r.log.besin.length);
    ok((await r.metin()).includes(HATA)&&await r.tekrar().count()===1,'K3: yeniden çizimde hata kartı yerinde');
    await r.tekrar().click();
    ok(await r.var_('İçerik ve besin tablosu barkodla kaydedildi'),'K3: ikisi için teşekkür');
    ok(r.log.urun.length===2&&r.log.besin.length===2,'K3: her istek bir kez yinelendi');
    ok(/Bu tercihi Profilim'den/.test(await r.metin()),'K3: tercih notu yeniden denemeden sonra da var');
    await bitir(r,'K3');}

  // K4: yalnız besin tablosu sorusu (içeriği veritabanında bulunan ürün)
  {let ac;const kapi=new Promise(c=>{ac=c});
    const r=await kur({besin:[{kapi},429]});
    const bul=()=>r.p.evaluate(([k,m,tab])=>{
      BARKOD={kod:k,r:{kod:k,kaynak:'urun',tur:'gida',ad:'Deneme',marka:'',t:0,metin:{tr:m},dogrulandi:false,sayi:1},ad:'Deneme',kat:[],metin:m,dil:'tr',t:Date.now(),foto:false,katki:false};
      document.getElementById('metin').value=m;run();
      barkodBesinEk([m],m+'\n'+tab);document.getElementById('metin').value=m+'\n'+tab;run()},[KOD,ICERIK,TAB]);
    await bul();
    ok(await r.var_('besin tablosunu başka kullanıcılar için kaydedelim'),'K4 ön koşul: tablo sorusu');
    await r.kaydet();
    ok(await r.var_('Gönderiliyor…'),'K4: tablo beklerken "Gönderiliyor…"');
    await r.p.evaluate(()=>run());
    let m=await r.metin();
    ok(m.includes('Gönderiliyor…')&&!/kaydedildi/.test(m)&&r.log.besin.length===1,'K4: yanıttan önce "kaydedildi" yok; yeniden çizimde bekleyen kart kalır, ikinci istek yok');
    ac();
    ok(await r.var_('Besin tablosu barkodla ('+KOD+') kaydedildi.')&&!(await r.metin()).includes('Gönderiliyor…'),'K4: 2xx sonrası kaydedildi notu');
    await r.p.evaluate(()=>run());await uyu(400);   // bekleme-bilerek: fazladan gidecek istek sayılsın
    ok(r.log.besin.length===1,'K4: kaydedilen tablo yeniden gitmez');
    await bul();await r.kaydet();
    ok(await r.var_(BHATA)&&await r.tekrar().count()===1&&!/kaydedildi/.test(await r.metin()),'K4: 429: tablo gidemedi iletisi ve düğme');
    ok(await r.p.evaluate(()=>BARKOD.gonderim.besin.durum==='hata'),'K4: gidemeyen tablo "gitti" sayılmaz');
    await bitir(r,'K4');}

  // K5: gövdesiz 204 başarı değildir (Worker onu yalnız D1 bağlı değilken döner: hiçbir şey kaydedilmedi); yanıtsız istek süre dolunca hatadır
  {const r=await kur({urun:[204]});
    await r.oku(ICERIK);await r.kaydet();
    ok(await r.var_(HATA)&&!tesekkur(await r.metin()),'K5: 204 kaydedildi sayılmaz: hata iletisi, teşekkür yok');
    ok(await r.tekrar().count()===1,'K5: 204 sonrası "Yeniden dene" var');
    await bitir(r,'K5');}
  {const r=await kur({urun:['asla']});
    await r.p.evaluate(()=>{BARKOD_AYAR.gonderAsimi=600});
    await r.oku(ICERIK);await r.kaydet();
    ok(await r.var_(HATA)&&!tesekkur(await r.metin()),'K5: yanıtsız istek süre dolunca "gönderilemedi"');
    await bitir(r,'K5 süre');}

  // K5b: ürünün yeterli kaydı var (429, kod "yeterli"): teşekkür ve açıklama; hata iletisi ve düğme yok, yeniden gitmez
  {const r=await kur({urun:['yeter'],besin:['yeter']});
    await r.oku(ICERIK+'\n'+TAB);await r.kaydet();
    ok(await r.var_('Bu ürün için yeterli kayıt zaten var')&&await r.var_('yeterli besin tablosu zaten var'),'K5b: iki parça için açıklama');
    const m=await r.metin();
    ok(!m.includes(HATA)&&!m.includes(BHATA)&&await r.tekrar().count()===0,'K5b: hata iletisi ve düğme yok');
    await r.p.evaluate(()=>run());await uyu(400);   // bekleme-bilerek: fazladan gidecek istek sayılsın
    ok(r.log.urun.length===1&&r.log.besin.length===1,'K5b: yeniden gönderilmez '+r.log.urun.length+'/'+r.log.besin.length);
    await bitir(r,'K5b');}

  // K6: yanıt beklerken yeni ürün okundu: eski yanıt yeni ürünün ekranına kart basmaz
  {let ac;const kapi=new Promise(c=>{ac=c});
    const r=await kur({urun:[{kapi}]});
    await r.oku(ICERIK);await r.kaydet();
    ok(await olunca(()=>r.log.urun.length===1),'K6 ön koşul: istek yolda');
    await r.p.evaluate(m=>{BARKOD=null;document.getElementById('metin').value=m;run()},'İçindekiler: su, şeker, tuz, fındık.');
    ac();await uyu(500);   // bekleme-bilerek: geç yanıtın basacağı kart görünsün
    const m=await r.metin();
    ok(!tesekkur(m)&&!m.includes('Gönderiliyor…')&&!m.includes(HATA),'K6: eski gönderimin kartı yeni üründe yok');
    await bitir(r,'K6');}
  // K6b: yanıt beklerken aynı barkodun etiketi yeniden okundu: eski yanıt yeni sorunun yerine teşekkür koymaz, hata vermez
  {let ac;const kapi=new Promise(c=>{ac=c});
    const r=await kur({urun:[{kapi}]});
    await r.oku(ICERIK);await r.kaydet();
    ok(await olunca(()=>r.log.urun.length===1),'K6b ön koşul: istek yolda');
    await r.p.evaluate(m=>{document.getElementById('metin').value=m;HSCAN=HOCR=true;barkodFoto();run()},ICERIK);
    ok(await r.var_('içeriğini başka kullanıcılar için kaydedelim'),'K6b ön koşul: yeni okumada yeniden soru');
    ac();await uyu(500);   // bekleme-bilerek: geç yanıtın basacağı kart görünsün
    const m=await r.metin();
    ok(!tesekkur(m)&&/kaydedelim/.test(m),'K6b: eski yanıt yeni soruyu değiştirmez');
    await bitir(r,'K6b');}

  // K7 (doğrulanmamış okuma ekrandayken ne soru ne "Yeniden dene"; aynı tablo doğrulanınca geri gelir) gerçek okuma yoluyla
  // 18_kural1_koken.js K15 ve K16'dadır

  // K8 (bozma turu): gidemeyen düzeltme geri alınınca eski, artık ekranda olmayan tablo "Yeniden dene" ile gitmez; son giden tablo ekrandakidir
  for(const yol of ['elle','etiket']){const r=await kur({urun:[201],besin:[201,'kesik',201]});
    await r.oku(ICERIK+'\n'+TAB);await r.kaydet();
    ok(await olunca(async()=>tesekkur(await r.metin())),'K8 '+yol+' ön koşul: içerik ve tablo gitti');
    const form=async v=>{await r.p.locator('#sonuc .res.besin .ikb').first().click();
      if(v){await r.p.locator('.bform [data-alan=yag]').fill(v);await r.p.locator('.bform').getByRole('button',{name:'Kaydet',exact:true}).click()}
      else await r.p.locator('.bform button.alt').last().click()};
    await form('26');
    ok(await r.var_(BHATA),'K8 '+yol+' ön koşul: düzeltilen tablo gidemedi');
    await form(yol==='elle'?'25,1':null);
    ok(await olunca(()=>r.log.besin.length===3),'K8 '+yol+': geri alınan değer gönderildi: '+r.log.besin.length);
    ok(r.log.besin[r.log.besin.length-1].besin.b.yag===25.1,'K8 '+yol+': son giden tablo ekrandaki: '+r.log.besin.map(x=>x.besin.b.yag));
    ok(await olunca(async()=>await r.tekrar().count()===0)&&!(await r.metin()).includes(BHATA),'K8 '+yol+': eski tablonun "Yeniden dene"si kalktı');
    await bitir(r,'K8 '+yol);}

  // K9 (bozma turu): katkı hatası ekrandayken tablo fotoğrafı da okunamazsa iki düğmenin adı ayrıdır; sıra tersse de
  {const r=await kur({urun:['kesik','kesik',201]});
    const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
    const gonder=()=>r.p.getByRole('button',{name:'Katkıyı yeniden gönder',exact:true});
    await r.oku(ICERIK);await r.kaydet();
    ok(await r.var_(HATA)&&await r.tekrar().count()===1&&await gonder().count()===0,'K9 ön koşul: katkı gidemedi, tek "Yeniden dene"');
    const fc=r.p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});await r.p.locator('#sonuc').getByRole('button',{name:/Galeriden ya da dosyadan/}).click();
    await (await fc).setFiles({name:'t.png',mimeType:'image/png',buffer:png});
    ok(await olunca(()=>r.p.evaluate(()=>!!ST_EYLEM)),'K9 ön koşul: tablo fotoğrafı okunamadı');
    ok(await r.tekrar().count()===1&&await gonder().count()===1,'K9: aynı adda tek düğme: '+await r.tekrar().count()+'/'+await gonder().count());
    await gonder().click();
    ok(await olunca(()=>r.log.urun.length===2)&&await r.var_(HATA)&&await r.tekrar().count()===1&&await gonder().count()===1,'K9: okuma hatası sürerken çizilen katkı düğmesinin adı da ayrı');
    await r.p.evaluate(()=>{ST.textContent='x'});
    ok(await olunca(async()=>await gonder().count()===0&&await r.tekrar().count()===1),'K9: okuma düğmesi kalkınca katkı düğmesi yine "Yeniden dene"');
    await r.tekrar().click();
    ok(await olunca(async()=>tesekkur(await r.metin()))&&r.log.urun.length===3,'K9: katkı gitti');
    await bitir(r,'K9');}

  // K10 (bozma turu): Worker'ın sınırından uzun metin (4000) hiç kabul edilmez: gönderilip "bağlantınızı kontrol edin" denmez, çerçeveyi daraltması söylenir
  {const r=await kur({urun:[400]});
    const liste=n=>{let m='İçindekiler: şeker';for(const e of require('../../data/e_kodlari.json').ingredients){if((m+', '+e.id).length>n)break;m+=', '+e.id+(m.length<n-60?' ('+e.primary_name.replace(/[(),]/g,'')+')':'')}return m};
    const uzun=liste(4300),kisa=liste(3990);
    ok(uzun.length>4000&&kisa.length>3800&&kisa.length<=4000&&await r.p.evaluate(m=>barkodUygun(m),uzun),'K10 ön koşul: uzun metin içerik listesine benziyor: '+uzun.length+'/'+kisa.length);
    await r.oku(uzun);
    ok(await r.var_('Çerçeveyi yalnızca İçindekiler kısmını alacak biçimde daraltın'),'K10: uzun metinde çare söylenir');
    ok(!/kaydedelim/.test(await r.metin())&&r.log.urun.length===0,'K10: uzun metin için soru ve istek yok');
    await r.oku(kisa);
    ok(await r.var_('içeriğini başka kullanıcılar için kaydedelim'),'K10: sınırın altında soru çıkar');
    await bitir(r,'K10');}

  // K11: gönderim sürerken başka ürüne geçildi, sonra istek düştü: yeni ürünün sonucunda tek not (içerik ve tablo birlikte düşse de), düğme yok.
  // Not yeniden çizimde durur, metin değişince kalkar. Ekranda sonuç yoksa (barkod kartı) ilk sonuçta çıkar.
  const NOT='Önceki ürüne katkınız gönderilemedi',KOD2='5000112637922',ICERIK2='İçindekiler: su, şeker, karbondioksit, sitrik asit, aroma verici, kafein.';
  for(const kartta of [false,true]){
    let ac;const kapi=new Promise(c=>{ac=c}),ad='K11'+(kartta?' kartta':'');
    const r=await kur({urun:[{kapi,sonra:'kesik'}],besin:[{kapi,sonra:500}]});
    await r.oku(ICERIK+'\n'+TAB);await r.kaydet();
    ok(await r.var_('Gönderiliyor…')&&await olunca(()=>r.log.urun.length===1&&r.log.besin.length===1),ad+' ön koşul: iki istek yolda');
    const oku2=()=>r.oku(ICERIK2,KOD2);
    await r.p.evaluate(k=>barkodYok(k,null),KOD2);
    if(!kartta){await oku2();ok(await r.p.evaluate(()=>!!document.querySelector('#sonuc .resbar')),ad+' ön koşul: yeni ürünün sonucu ekranda')}
    ok(!(await r.metin()).includes(NOT),ad+': yanıttan önce not yok');
    ac();
    if(kartta){await olunca(()=>r.p.evaluate(()=>BARKOD_GITMEYEN.length>0));ok(!(await r.metin()).includes(NOT),ad+': barkod kartının üstüne yazılmaz');await oku2()}
    ok(await r.var_(NOT),ad+': gidemediği yeni ürünün sonucunda yazılır');
    await uyu(300);   // bekleme-bilerek: ikinci parçanın hatası da işlensin
    const say=()=>r.p.locator('#sonuc .gitmedi').count();
    ok(await say()===1&&(await r.metin()).includes(KOD)&&await r.tekrar().count()===0,ad+': tek not, önceki barkodla, düğmesiz: '+await say());
    await r.p.evaluate(()=>run());ok(await say()===1,ad+': yeniden çizimde not durur');
    await r.p.evaluate(m=>{document.getElementById('metin').value=m;run()},ICERIK2+' malik asit');
    ok(await say()===0,ad+': metin değişince not kalkar');
    ok(r.log.urun.length===1&&r.log.besin.length===1,ad+': eski katkı kendiliğinden yeniden gitmez');
    await bitir(r,ad);}

  // K12: istek düşmeden önce aynı ürün yeniden okutulup okundu: katkı zaten yeniden sorulur, "önceki ürün" notu çıkmaz
  {let ac;const kapi=new Promise(c=>{ac=c});
    const r=await kur({urun:[{kapi,sonra:'kesik'}]});
    await r.oku(ICERIK);await r.kaydet();ok(await olunca(()=>r.log.urun.length===1),'K12 ön koşul: istek yolda');
    await r.oku(ICERIK);ac();
    ok(await olunca(()=>r.p.evaluate(()=>!BARKOD_GITMEYEN.length)),'K12: not bırakılmaz');await uyu(300);   // bekleme-bilerek: hatanın işlendiği an sayfada iz bırakmıyor
    const m=await r.metin();ok(!m.includes(NOT)&&/içeriğini başka kullanıcılar için kaydedelim/.test(m),'K12: not yok, soru var: '+m.slice(0,200));
    await bitir(r,'K12');}

  // K13 (bozma turu 29.12.2026): istek, yeni fotoğraf okunurken düşer. Not ekrandaki eski metne bağlanıp okunan metin gelince kayboluyordu.
  // foto: fotoğraf geldi, okunmadı; kırpma: okunmuş fotoğrafın çerçevesi yeniden okunuyor; düşerse: o okuma da başarısız, eski sonuç kalır
  const png13=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
  for(const hal of ['foto','kırpma','kırpma düşerse']){
    const ad='K13 '+hal;let ac,oc;const kapi=new Promise(c=>{ac=c});let okuma=new Promise(c=>{oc=c});let yanit=ICERIK2,istek=0;
    const r=await kur({urun:[{kapi,sonra:'kesik'}]});
    await r.p.route(u=>/workers\.dev$/.test(u.host)&&u.pathname==='/',async q=>{
      if(q.request().method()==='OPTIONS')return q.fulfill({status:204,headers:CORS}).catch(()=>{});
      istek++;await okuma;
      return q.fulfill(yanit?{status:200,headers:CORS,contentType:'application/json',body:JSON.stringify({text:yanit})}:{status:500,headers:CORS,contentType:'application/json',body:'{"error":"x"}'}).catch(()=>{})});
    await r.oku(ICERIK);await r.kaydet();ok(await olunca(()=>r.log.urun.length===1),ad+' ön koşul: istek yolda');
    const kutu=()=>r.p.evaluate(()=>document.getElementById('metin').value.trim()),not=()=>r.p.locator('#sonuc .gitmedi').count();
    // Fotoğrafın geldiği an ile okumanın başlaması arasında durulur: önizlemenin yüklendi olayı tutulur (yavaş açılan fotoğraf)
    if(hal==='foto')await r.p.evaluate(()=>{const im=document.getElementById('pre'),tut=e=>{e.stopImmediatePropagation();im.removeEventListener('load',tut,true);
      window.BASLAT=()=>im.dispatchEvent(new Event('load'))};im.addEventListener('load',tut,true)});
    await r.p.setInputFiles('#dosya',{name:'t.png',mimeType:'image/png',buffer:png13});
    if(hal==='foto')ok(await olunca(()=>r.p.evaluate(()=>!!window.BASLAT)),ad+' ön koşul: fotoğraf geldi');
    else{
      oc();ok(await olunca(async()=>await kutu()===ICERIK2&&!await r.p.evaluate(()=>okuSuruyor())),ad+' ön koşul: yeni ürün okundu');
      okuma=new Promise(c=>{oc=c});yanit=hal==='kırpma'?ICERIK2+' malik asit':null;istek=0;
      await r.p.evaluate(()=>okuIste(0));ok(await olunca(()=>istek===1),ad+' ön koşul: çerçeve yeniden okunuyor')}
    ac();ok(await olunca(()=>r.p.evaluate(()=>BARKOD_GITMEYEN.length===1)),ad+' ön koşul: istek düştü');
    ok(await not()===0&&await r.p.evaluate(()=>!!document.querySelector('#sonuc .resbar')),ad+': okunurken eski sonuca yazılmaz');
    if(hal==='foto')await r.p.evaluate(()=>BASLAT());
    oc();const bek=hal==='kırpma'?ICERIK2+' malik asit':ICERIK2;
    ok(await olunca(async()=>await kutu()===bek&&!await r.p.evaluate(()=>okuSuruyor()),15000),ad+': okuma bitti: '+(await kutu()).slice(-30));
    ok(await olunca(async()=>await not()===1),ad+': not okuma bitince çıkar: '+await not());
    await bitir(r,ad);}

  // K14 (bozma turunun ikinci bakışı, 29.12.2026): fotoğraf, okuması hiç başlamadan kalkar (bozuk tablo fotoğrafı; çerçeve bırakıldıktan sonraki
  // bekleme sırasında kaldırma). Bekleyen not başka bir eylem beklemeden ekrandaki sonuca yerleşir
  for(const hal of ['bozuk dosya','okuma başlamadan kaldırıldı']){
    const ad='K14 '+hal;let ac;const kapi=new Promise(c=>{ac=c});
    const r=await kur({urun:[{kapi,sonra:'kesik'}]}),not=()=>r.p.locator('#sonuc .gitmedi').count();
    await r.oku(ICERIK);await r.kaydet();ok(await olunca(()=>r.log.urun.length===1),ad+' ön koşul: istek yolda');
    await r.p.evaluate(m=>{barkodUnut();document.getElementById('metin').value=m;run()},ICERIK2);
    if(hal==='bozuk dosya'){
      await r.p.evaluate(()=>{const im=document.getElementById('pre'),tut=e=>{e.stopImmediatePropagation();im.removeEventListener('error',tut,true);
        window.BASLAT=()=>im.dispatchEvent(new Event('error'))};im.addEventListener('error',tut,true);
        document.getElementById('dosya').addEventListener('click',e=>e.preventDefault(),{once:true});besinFotoIste(document.getElementById('metin').value,'dosya')});
      await r.p.setInputFiles('#dosya',{name:'t.png',mimeType:'image/png',buffer:Buffer.from('bozuk')});
      ok(await olunca(()=>r.p.evaluate(()=>!!window.BASLAT)),ad+' ön koşul: dosya geldi');
    }else{
      await r.p.setInputFiles('#dosya',{name:'t.png',mimeType:'image/png',buffer:png13});
      ok(await olunca(()=>r.p.evaluate(()=>!okuSuruyor()),15000),ad+' ön koşul: ilk okuma bitti');
      await r.p.evaluate(m=>{document.getElementById('metin').value=m;run();okuIste(60000)},ICERIK2)}
    ok(await r.p.evaluate(()=>okuSuruyor()&&!!document.querySelector('#sonuc .resbar')),ad+' ön koşul: okuma bekliyor, sonuç ekranda');
    ac();ok(await olunca(()=>r.p.evaluate(()=>BARKOD_GITMEYEN.length===1)),ad+' ön koşul: istek düştü');
    ok(await not()===0,ad+': okuma beklerken yazılmaz');
    await r.p.evaluate(b=>b?BASLAT():fotoTemizle(),hal==='bozuk dosya');
    ok(await olunca(async()=>await not()===1),ad+': not ekrana gelir: '+await not());
    ok(await r.p.evaluate(m=>document.getElementById('metin').value.trim()===m&&!okuSuruyor(),ICERIK2),ad+': ekrandaki ürün aynı');
    await bitir(r,ad);}
};
