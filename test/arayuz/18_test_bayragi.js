// Arayüz testi, 18. grup: test bayrakları uygulamada kapalı (22.12.2026, denetim IOS-07; js/magaza.js yerelTest). İşlev düzeyi test/kabuk.js'te;
// burada sayfa düzeyi: uygulamada (Capacitor.isNativePlatform doğru) ?ornek=1&magaza=sahte ile açılan Etiket Oku'da "Örnek metin dene" düğmesi
// DOM'da yoktur ve sahte mağaza kurulmaz (adres çubuğundan ya da oturumda kalan bayrakla ücretsiz Premium açılamaz, mağaza derlemesinde test
// izi kalmaz). Kontrol: aynı adres tarayıcıda (yerel sunucu) düğmeyi gösterir ve sahte mağazayı kurar; taklit ve bayrak yolu çalışıyor.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const {newPage,ACILIS}=require('./ortak.js');
const ORNEK=/Örnek metin dene/;
module.exports=async({br,B,opt,ok})=>{
  for(const uyg of [false,true]){
    const ctx=await br.newContext({...opt,locale:'tr-TR'}),p=await newPage(ctx),errs=[],m=x=>(uyg?'uygulama':'tarayıcı')+': '+x;
    p.on('pageerror',e=>errs.push(e.message));
    if(uyg)await p.addInitScript(()=>{window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{}}});
    await p.goto(B+'ocr.html?ornek=1&magaza=sahte');await p.waitForFunction(ACILIS);
    const d=await p.evaluate(()=>({kimlik:!!document.getElementById('ornek'),yazi:[...document.querySelectorAll('button')].filter(b=>/Örnek metin dene/.test(b.textContent)).length,
      sahte:magazaSahte(),yerel:yerelTest(),adres:location.search}));
    const gorunen=await p.getByRole('button',{name:ORNEK}).count();
    ok(/ornek=1/.test(d.adres)&&/magaza=sahte/.test(d.adres),m('ön koşul: sayfa iki bayrakla açıldı: '+JSON.stringify(d)));
    if(uyg){
      ok(!d.kimlik&&d.yazi===0&&gorunen===0,m('"Örnek metin dene" düğmesi DOM\'da yok: '+JSON.stringify(d)+' görünen '+gorunen));
      ok(!d.yerel&&!d.sahte,m('test kapısı kapalı, sahte mağaza kurulmaz: '+JSON.stringify(d)));
    }else{
      ok(d.kimlik&&d.yazi===1&&gorunen===1,m('kontrol: düğme var ve görünür: '+JSON.stringify(d)+' görünen '+gorunen));
      ok(d.yerel&&d.sahte,m('kontrol: yerel sunucuda bayrak çalışır: '+JSON.stringify(d)));
    }
    ok(!errs.length,m('sayfa hatası yok: '+errs.join(' | ')));
    await ctx.close();
  }
};
