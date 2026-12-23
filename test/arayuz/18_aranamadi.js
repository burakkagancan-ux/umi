// Arayüz testi, 18. grup: barkod aranamadığında (22.12.2026). Ana davranış test/kabul/barkod_aranamadi.js'te (kör kabul); burada onun
// görmediği köşeler: "yok" kartının ilk düğmesi küçük ekranda kaydırmadan görünür, yeniden deneme sürerken istenen fotoğraf geç gelen
// yanıtla silinmez, sayfa yeniden yüklenince "aranamadı" kartı "yok" kartına dönüşmez, aranamayan barkod "bulunamadı" diye sayılmaz.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const {yerlesince}=require('./ortak.js');
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const uyu=ms=>new Promise(r=>setTimeout(r,ms));
async function olunca(f,ms){const son=Date.now()+(ms||8000);for(;;){if(await f())return true;if(Date.now()>son)return false;await uyu(60)}}
// Olumsuz denetimler tahmini beklemeyle değil, sayaçlar yerleşince okunur (testler.md: bekle, sonra oku yok)
const yerles=oku=>yerlesince(async()=>JSON.stringify(await oku()),4000,400);
const KOD='8699999123450';   // gömülü veride yok
const YOK={govde:{bulundu:false}},H503={durum:503,govde:{error:'x',kod:'off_hata'}};
const URUN={govde:{bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin:'İçindekiler: Buğday unu, süt tozu, emülgatör (E322).'}};
const BASLIK='Şu an aranamadı',YOKB='Bu ürün henüz veritabanında yok',TEKRAR='Yeniden dene',KAMERA='İçerik listesini fotoğrafla',YUKLE='Galeriden ya da dosyadan fotoğraf yükle';

module.exports=async({br,B,opt,ok})=>{
  // plan.urun / plan.off: sıradaki yanıtlar (sonuncusu yinelenir); {kapi: söz} söz çözülene dek bekletir
  async function kur(plan,boyut){
    const ctx=await br.newContext({...opt,viewport:boyut||{width:390,height:844},locale:'tr-TR',reducedMotion:'reduce'});
    const w={urun:0,off:0,aranan:0,biten:0,olcum:[],errs:[]},p=await ctx.newPage();
    p.on('pageerror',e=>w.errs.push(e.message));
    await p.route('**/*',async r=>{
      const rq=r.request(),u=rq.url();
      if(/^http:\/\/localhost:/.test(u))return r.continue();
      if(!/workers\.dev/.test(u))return r.abort().catch(()=>{});
      const yol=new URL(u).pathname,m=rq.method();
      if(m==='OPTIONS')return r.fulfill({status:204,headers:CORS}).catch(()=>{});
      if(yol==='/olcum'){w.olcum.push(new URL(u).search);return r.fulfill({status:204,headers:CORS}).catch(()=>{})}
      const k=m==='GET'&&(yol.match(/^\/(urun|off)\//)||[])[1];
      if(k){
        const s=plan[k],c=s[Math.min(w[k],s.length-1)];w[k]++;
        if(c.kapi)await c.kapi;
        await r.fulfill({status:c.durum||200,contentType:'application/json',headers:CORS,body:JSON.stringify(c.govde)}).catch(()=>{});
        w.biten++;return;
      }
      if(m==='POST'&&yol==='/aranan'){w.aranan++;return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:'{"ok":true,"sayi":3}'}).catch(()=>{})}
      return r.fulfill({status:200,contentType:'application/json',headers:CORS,body:'{}'}).catch(()=>{});
    });
    await p.goto(B+'ocr.html');await p.waitForLoadState('networkidle');
    return {ctx,p,w};
  }
  const ara=p=>p.evaluate(k=>barkodIsle(k),KOD);
  const kart=(p,baslik)=>olunca(()=>p.getByText(baslik,{exact:true}).first().isVisible().catch(()=>false));
  const govde=p=>p.locator('body').innerText();
  // Düğmenin dikdörtgeni, test hiç kaydırmadan: ekranın içinde ve alt menünün üstünde
  async function gorunurde(p,ad){
    const d=p.getByRole('button',{name:ad}).first();
    const b=JSON.parse(await yerlesince(async()=>JSON.stringify(await d.boundingBox()),6000,300));
    const v=p.viewportSize(),m=await p.locator('.tabbar').boundingBox();
    return {b,tamam:!!b&&b.y>=0&&b.y+b.height<=Math.min(v.height,m?m.y:v.height)+0.5&&b.x>=0&&b.x+b.width<=v.width+0.5,menu:m&&Math.round(m.y)};
  }
  const durum=async(ad,plan,boyut,fn)=>{let r;
    try{r=await kur(plan,boyut);await fn(r,m=>ad+': '+m);ok(!r.w.errs.length,ad+': sayfa hatası: '+r.w.errs.join(' | '))}
    catch(e){ok(false,ad+' durdu: '+e.message.split('\n')[0])}finally{if(r)await r.ctx.close()}};

  // A1. "Yok" kartı (bütün kaynaklar yanıtladı): ilk düğme 320x568'de kaydırmadan görünür; "aranamadı" kartında da "Yeniden dene"
  await durum('A1 yok kartı 320x568',{urun:[YOK],off:[YOK]},{width:320,height:568},async({p,w},m)=>{
    await ara(p);ok(await kart(p,YOKB),m('"yok" kartı çıkmadı'));
    const g=await gorunurde(p,KAMERA);
    ok(g.tamam,m('"'+KAMERA+'" kaydırmadan görünmüyor: '+JSON.stringify(g)));
    ok(await olunca(()=>w.aranan===1,5000),m('eksik ürün bildirimi gitmedi (/aranan '+w.aranan+')'));
    ok(await olunca(()=>w.olcum.some(q=>/[?&]k=y(&|$)/.test(q)),5000),m('"bulunamadı" taraması sayılmadı: '+w.olcum.join(' ')));
  });
  await durum('A1 aranamadı kartı 320x568',{urun:[YOK],off:[H503]},{width:320,height:568},async({p,w},m)=>{
    await ara(p);ok(await kart(p,BASLIK),m('"aranamadı" kartı çıkmadı'));
    const g=await gorunurde(p,TEKRAR);
    ok(g.tamam,m('"'+TEKRAR+'" kaydırmadan görünmüyor: '+JSON.stringify(g)));
    // Aranamayan barkod "bulunamadı" taraması değildir: sayılmaz, eksik diye bildirilmez
    const s=await yerles(()=>[w.olcum.filter(q=>/[?&]k=y(&|$)/.test(q)).length,w.aranan]);
    ok(s==='[0,0]',m('aranamayan barkod "bulunamadı" diye sayıldı ya da eksik diye bildirildi [sayım, /aranan]: '+s+' '+w.olcum.join(' ')));
  });

  // A2. Yeniden deneme sürerken karttan fotoğraf istenir: bekleyen arama bırakılır, geç gelen "ürün bulundu" yanıtı ekranı ezmez
  {
    let birak;const kapi=new Promise(r=>{birak=r});
    await durum('A2',{urun:[YOK,{...URUN,kapi}],off:[H503,{...YOK,kapi}]},null,async({p,w},m)=>{
      await ara(p);ok(await kart(p,BASLIK),m('ön koşul: "aranamadı" kartı çıkmadı'));
      const tk=p.getByRole('button',{name:TEKRAR,exact:true}).first();
      await tk.click();
      ok(await olunca(()=>w.urun===2&&w.off===2),m('ön koşul: yeniden deneme istekleri gitmedi'));
      ok(await tk.isDisabled(),m('arama sürerken "'+TEKRAR+'" yeniden basılabiliyor'));
      const [sec]=await Promise.all([p.waitForEvent('filechooser',{timeout:5000}),p.getByText(YUKLE,{exact:true}).first().click()]);
      ok(!!sec,m('ön koşul: dosya seçici açılmadı'));
      ok(await olunca(async()=>!(await tk.isDisabled())),m('fotoğraf istenince "'+TEKRAR+'" yeniden açılmadı'));
      ok(/şu an aranamadı/.test(await p.locator('#st').innerText()),m('durum satırı "aranıyor"da kaldı: '+await p.locator('#st').innerText()));
      birak();   // geç yanıtlar şimdi gelir
      ok(await olunca(()=>w.biten===4),m('ön koşul: geç yanıtlar tamamlanmadı ('+w.biten+'/4)'));
      const t=await yerlesince(()=>govde(p),5000,400);
      ok(t.includes(BASLIK)&&!/Ürün bulundu/.test(t)&&!/E322/.test(t),m('bırakılan aramanın yanıtı ekranı değiştirdi: '+t.replace(/\n+/g,' | ').slice(0,200)));
    });
  }

  // A3. Sayfa yeniden yüklenince (kamera açılırken olur) "aranamadı" kartı geri gelir, "yok" kartına dönüşmez; kendiliğinden arama ve bildirim
  // yok; karttaki "Yeniden dene" çalışır
  await durum('A3 yeniden yükleme',{urun:[YOK,URUN],off:[H503,YOK]},null,async({p,w},m)=>{
    await ara(p);ok(await kart(p,BASLIK),m('ön koşul: "aranamadı" kartı çıkmadı'));
    await p.reload();await p.waitForLoadState('networkidle');
    ok(await kart(p,BASLIK),m('yeniden yüklemede "aranamadı" kartı gelmedi: '+(await govde(p)).replace(/\n+/g,' | ').slice(0,200)));
    const t=await govde(p);
    ok(!t.includes(YOKB),m('yeniden yüklemede aranamayan ürüne "'+YOKB+'" dendi'));
    const s=await yerles(()=>[w.urun,w.off,w.aranan]);
    ok(s==='[1,1,0]',m('yeniden yükleme kendiliğinden istek çıkardı [/urun, /off, /aranan]: '+s));
    await p.getByRole('button',{name:TEKRAR,exact:true}).first().click();
    ok(await olunca(async()=>/Ürün bulundu/.test(await p.locator('#st').innerText())),m('geri gelen karttaki "'+TEKRAR+'" ürünü getirmedi'));
  });
};
