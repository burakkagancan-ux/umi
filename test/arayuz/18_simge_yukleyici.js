// Arayüz testi, 18. grup: denetimin (22.12.2026) kabul testi olmayan görünür bulgularının gerileme testi.
// S1 (UX-01): düzey simgelerinin (.ic.r/.ic.y/.ic.n/.ic.g) her birinin görseli var, birbirinden farklı; açık ve koyu temada.
//     18.12'de .ic.y ve .ic.r kuralları .ic.g ile aynı satırdan yanlışlıkla silinmişti, hiçbir test düşmemişti.
// S2 (INC-14): barkod okuyucu betiği bir kez inemezse sonraki denemede yeniden istenir (oturum boyunca kilitlenmez).
// S3 (INC-14): rozet tanımları da öyle (js/arayuz_rozet.js rozetDefYukle).
// S4 (INC-13): içeriği katkıdan, adı Open Food Facts'ten gelen üründe kaynak kartı adı yazar ve adın kaynağını OFF bağlantısıyla gösterir.
// S5 (RF-04): ücretsizlik satırı fotoğraf ekrandayken (.fotolu, sonuç daha yokken) de gizlenir, kapanınca geri gelir.
// S6 (RF-05): Özet'te birden çok yasaklı katkı tek satırda, her birinin nerede yasak olduğu madde kartındaki sözlerle.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const {watch:izle,ACILIS}=require('./ortak.js');
const watch=p=>{const e=[];izle(p,e);return e};

module.exports=async({br,B,opt,ok})=>{
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    await p.goto(B+'ocr.html');await p.waitForFunction(ACILIS);
    for(const tema of ['acik','koyu']){
      const g=await p.evaluate(tema=>{
        document.documentElement.setAttribute('data-tema',tema);
        const o={};for(const k of ['r','y','n','g']){const e=document.createElement('span');e.className='ic '+k;document.querySelector('.w').appendChild(e);o[k]=getComputedStyle(e).backgroundImage;e.remove()}
        return o;
      },tema);
      for(const k of ['r','y','n','g'])ok(/^url\(/.test(g[k]),'S1 '+tema+': .ic.'+k+' simgesinin görseli yok: '+g[k]);
      ok(new Set(Object.values(g)).size===4,'S1 '+tema+': dört düzeyin simgesi birbirinden farklı değil');
    }
    ok(!errs.length,'S1: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  for(const [id,desen,cagri] of [
    ['S2 barkod okuyucu','**/js/vendor/zxing-*.js','barkodZxYukle().then(z=>!!(z&&z.MultiFormatReader),()=>false)'],
    ['S3 rozet tanımları','**/data/rozetler.json','rozetDefYukle().then(d=>!!(d&&ROZET_DEF),()=>false)'],
  ]){
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    let istek=0,kes=true;await p.route(desen,r=>{istek++;return kes?r.abort():r.continue()});
    await p.goto(B+'ocr.html');await p.waitForFunction(ACILIS);
    const ilk=await p.evaluate(cagri);
    ok(ilk===false&&istek>0,id+': ilk istek kesilince reddedilmeli (sınama kurulamadı): '+ilk+', istek '+istek);
    kes=false;const once=istek,iki=await p.evaluate(cagri);
    ok(iki===true&&istek===once+1,id+': ikinci denemede yeniden istenip yüklenmedi: '+iki+', yeni istek '+(istek-once));
    const uc=await p.evaluate(cagri);
    ok(uc===true&&istek===once+1,id+': yüklendikten sonra yeniden istenmemeli: yeni istek '+(istek-once));
    ok(!errs.length,id+': sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
  {
    const ctx=await br.newContext(opt),p=await ctx.newPage(),errs=watch(p);
    await p.goto(B+'ocr.html');await p.waitForFunction(ACILIS);
    const k=await p.evaluate(()=>{
      const kart=(off)=>{const r=barkodSec({urun:{kod:'8690000000005',kaynak:'urun',ad:'',marka:'',metin:{tr:'su, tuz'},dogrulandi:true,sayi:2},off},['tr']);
        BARKOD={kod:'8690000000005',r};const d=barkodKaynakKart();BARKOD=null;return {b:d.querySelector('.t').textContent,m:d.textContent,a:(d.querySelector('a')||{}).href||''}};
      return {adli:kart({kaynak:'off',db:'beauty',ad:'Krem',marka:'Marka',metin:{}}),adsiz:kart(null)};
    });
    ok(k.adli.b==='Marka Krem'&&/Ürün adının kaynağı: Open Food Facts/.test(k.adli.m)&&k.adli.a==='https://world.openbeautyfacts.org/product/8690000000005','S4: ad ve kaynağı kartta: '+JSON.stringify(k.adli));
    ok(!/Open Food Facts/.test(k.adsiz.m)&&!k.adsiz.a,'S4: OFF adı yoksa atıf yazılmaz: '+JSON.stringify(k.adsiz));
    const gor=()=>p.isVisible('.sub.vaat');
    ok(await gor(),'S5: satır açılışta görünmeli');
    await p.evaluate(()=>document.body.classList.add('fotolu'));ok(!await gor(),'S5: fotoğraf ekrandayken satır gizlenmeli');
    await p.evaluate(()=>document.body.classList.remove('fotolu'));ok(await gor(),'S5: fotoğraf kapanınca satır geri gelmeli');
    const oz=await p.evaluate(()=>{const S=summarize(analyze('İçindekiler: Şeker, E171, amarant, su',IDX),IDX),d=summaryCard(S,analyze('İçindekiler: Şeker, E171, amarant, su',IDX));
      return {s:d.innerText||d.textContent,ab:t('gida.bolge.ab'),abd:t('gida.bolge.abd')}});
    ok(oz.s.split('Başka ülkede yasak').length===2&&oz.s.includes('('+oz.ab+')')&&oz.s.includes('('+oz.abd+')')&&/E171/.test(oz.s)&&/E123/.test(oz.s),'S6: iki katkı tek satırda, bölgesiyle: '+JSON.stringify(oz));
    ok(!errs.length,'S4-S6: sayfa hatası: '+errs.join(' | '));
    await ctx.close();
  }
};
