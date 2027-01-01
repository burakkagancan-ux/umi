// Arayüz testi, 14. grup: üst güvenli alan (18.12.2026, kullanıcının iPhone ekran görüntüleri).
// iOS uygulamasında sayfa durum çubuğunun altına kadar uzanır (viewport-fit=cover, contentInset never). Üstteki boşluk
// env(safe-area-inset-top) kadar bırakılmazsa başlık saatin altına girer, iOS'un kenar bulanıklığıyla okunmaz olur
// (Etiket Oku'da böyleydi). Chromium env(safe-area-inset-top) değerini benzetemez (hep 0); bu yüzden
// stiller güvenli alanı tek bir değişkenden okur (tema.css --ust) ve test o değişkeni bir iPhone'un değerine (59 px) çeker.
// Denetlenen, her sayfada ve TR/EN: kaydırma en üstteyken kendi yazısı olan hiçbir görünür öğe 59 px'in üstüne taşmaz (alt menü hariç);
// Etiket Oku sonucunda aşağı kaydırınca üstte kalan Kaydet/Paylaş çubuğunun düğmeleri de 59 px'in altında kalır.
// Ayrıca uygulama paketi Etiket Oku ile açılır (uygulama/capacitor.config.json server.appStartPath): kullanıcı uygulamayı
// 29.12.2026'da kaldırılan listeyle açılıyor görmüştü. Yol "/" ile başlar: Android'de Capacitor adrese olduğu gibi ekler
// (https://localhostocr.html, boş ekran; emülatörde görüldü 31.12.2026), iOS'ta iki yazım aynı adresi verir.
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const fs=require('fs'),path=require('path');
const {R,newPage,watch,sample,scan,pairs,ACILIS,yerlesince}=require('./ortak.js');
const UST=59;   // iPhone 15/16 Pro durum çubuğu yüksekliği (CSS px); Dynamic Island'lı modellerde 59, çentiklilerde 47

// Kendi (boş olmayan) yazısı olan, görünen ve üst sınırın üstüne taşan öğeler; alt menü (sabit, ekranın altında) hariç
const tasanlar=(p,ust)=>p.evaluate(ust=>{
  const out=[];
  for(const e of document.querySelectorAll('body *')){
    if(e.closest('.tabbar,[hidden],[aria-hidden="true"]'))continue;
    const yazi=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
    if(!yazi&&!/^(BUTTON|INPUT|SELECT|SUMMARY|IMG|svg)$/i.test(e.tagName))continue;
    const s=getComputedStyle(e),b=e.getBoundingClientRect();
    if(b.width<1||b.height<1||s.visibility==='hidden'||+s.opacity<.1||b.bottom<=0)continue;
    if(b.top<ust-.5)out.push((e.tagName+' "'+(e.textContent||e.value||'').trim().slice(0,30)+'" üst='+b.top.toFixed(1)));
  }
  return out;
},ust);
const ustAyarla=(p,v)=>p.evaluate(v=>document.documentElement.style.setProperty('--ust',v+'px'),v);

module.exports=async({br,B,opt,ok})=>{
  // Açılış sayfası: Capacitor ayarı Etiket Oku'yu gösterir ve dosya paketin kaynağında vardır
  const cfg=JSON.parse(fs.readFileSync(path.join(R,'uygulama','capacitor.config.json'),'utf8'));
  ok(cfg.server&&cfg.server.appStartPath==='/ocr.html','uygulama Etiket Oku ile açılmıyor: capacitor.config.json server.appStartPath='+JSON.stringify(cfg.server&&cfg.server.appStartPath));
  ok(fs.existsSync(path.join(R,'ocr.html')),'ocr.html yok');
  // Değişken gerçek güvenli alandan okunur (aşağıdaki ölçüm onu 59'a çektiği için sabit bir değeri göremez; bozma turunda kaçtı)
  ok(/:root\{--ust:env\(safe-area-inset-top,0px\)\}/.test(fs.readFileSync(path.join(R,'tema.css'),'utf8')),'tema.css: --ust env(safe-area-inset-top) değil');
  // Stiller güvenli alanı yalnız değişkenden okur: doğrudan env(safe-area-inset-top) yazılan yer test edilemez
  for(const f of ['tema.css',...fs.readdirSync(path.join(R,'css')).filter(x=>x.endsWith('.css')).map(x=>'css/'+x)]){
    const s=fs.readFileSync(path.join(R,f),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(':root{--ust:env(safe-area-inset-top,0px)}','');
    ok(!/safe-area-inset-top/.test(s),f+': env(safe-area-inset-top) doğrudan kullanılmış; var(--ust) kullanın');
  }

  for(const [loc,dil] of [['tr-TR','TR'],['en-US','EN']]){
    const ctx=await br.newContext({...opt,locale:loc,reducedMotion:'reduce'}),errs=[],p=await newPage(ctx);watch(p,errs);
    try{
      for(const s of ['ocr.html','ansiklopedi.html','yontem.html']){
        await p.goto(B+s);await p.waitForLoadState('networkidle');
        if(s==='ocr.html')await p.waitForFunction(ACILIS,null,{timeout:15000});
        // Ölçerin kendisi: değişken yokken (0) de sayfa en üstten başlar, 59'da başlık ve düğmeler aşağı iner
        await ustAyarla(p,UST);await p.evaluate(()=>window.scrollTo(0,0));
        const t=await tasanlar(p,UST);
        ok(t.length===0,dil+' '+s+': durum çubuğunun altına giren öğe: '+t.slice(0,4).join(' | '));
        // Başlık gerçekten görünür: en az bir h1 ve üstü sınırın altında
        const h1=await p.evaluate(()=>{const h=document.querySelector('h1');return h?h.getBoundingClientRect().top:null});
        ok(h1!==null&&h1>=UST-.5,dil+' '+s+': başlık üstü '+h1+' (en az '+UST+')');
      }
      // Etiket Oku sonucu: aşağı kayınca üstte kalan Kaydet/Paylaş çubuğu
      await p.goto(B+'ocr.html');await p.waitForLoadState('networkidle');await p.waitForFunction(ACILIS,null,{timeout:15000});
      await ustAyarla(p,UST);
      await sample(p,'gida');
      await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
      const bar=await p.evaluate(()=>{const b=document.querySelector('.resbar');if(!b)return null;
        const r=b.getBoundingClientRect(),d=[...b.querySelectorAll('button,a')].filter(x=>x.getBoundingClientRect().height>0).map(x=>x.getBoundingClientRect().top);
        return {ust:r.top,dugme:d.length?Math.min(...d):null}});
      ok(bar&&bar.dugme!==null,dil+' sonuç: Kaydet/Paylaş çubuğu ya da düğmesi yok');
      if(bar&&bar.dugme!==null){
        ok(Math.abs(bar.ust-UST)<1,dil+' sonuç: çubuk aşağı kayınca durum çubuğunun hemen altına yapışmıyor (üst='+bar.ust.toFixed(1)+', beklenen '+UST+')');
        ok(bar.dugme>=UST-.5,dil+' sonuç: Kaydet/Paylaş düğmesi durum çubuğunun altında (üst='+bar.dugme.toFixed(1)+')');
      }
      // Kaydet/Paylaş çubuğu akıştayken (yapışmamış) üstünde durum çubuğu kadar boş bant kalmaz (bozma turu 18.12.2026, bulgu 2)
      await p.evaluate(()=>window.scrollTo(0,0));
      const akis=await p.evaluate(()=>{const b=document.querySelector('.resbar'),d=[...b.querySelectorAll('button,a')].find(x=>x.getBoundingClientRect().height>0);
        return d?d.getBoundingClientRect().top-b.getBoundingClientRect().top:null});
      ok(akis!==null&&akis<20,dil+' sonuç: çubuk akıştayken düğmenin üstünde '+akis+' px boşluk (en çok 20)');
      // Karşılaştırma tablosunun yapışkan başlığı kaydırınca durum çubuğunun altında kalır (bozma turu 18.12.2026, bulgu 1)
      await p.evaluate(()=>window.scrollTo(0,0));
      await scan(p,'gida',pairs.gida[0]);await scan(p,'gida',pairs.gida[1]);
      await p.click('#karsla');
      for(const it of await p.$$('#sheet .kpick button.kitem'))if(await it.getAttribute('aria-pressed')!=='true')await it.click();
      await p.click('#sheet .kpick button:not(.kitem):not(.kclr)');
      await p.waitForSelector('#kars:not([hidden]) .kth');
      await p.evaluate(()=>{const t=document.querySelector('#kars .ktab');window.scrollTo(0,t.getBoundingClientRect().top+scrollY+120)});
      const kth=JSON.parse(await yerlesince(()=>p.evaluate(()=>{const h=document.querySelector('#kars .kth'),t=document.querySelector('#kars .ktab').getBoundingClientRect();
        const y=[...h.querySelectorAll('*')].filter(x=>[...x.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).map(x=>x.getBoundingClientRect().top);
        return JSON.stringify({ust:h.getBoundingClientRect().top,yazi:y.length?Math.min(...y):null,tabloUst:t.top})}),3000,100));
      ok(kth.tabloUst<0,dil+' karşılaştırma: tablo kaydırılamadı (ölçer boş): '+JSON.stringify(kth));
      ok(kth.yazi!==null&&kth.yazi>=UST-.5,dil+' karşılaştırma: kaydırınca tablo başlığı durum çubuğunun altına giriyor: '+JSON.stringify(kth));
      // Sayfanın üstünde durum çubuğu kadar sabit zemin: kaydırılan içerik saatin arkasında okunmaz biçimde görünmez
      const zemin=await p.evaluate(()=>{const s=getComputedStyle(document.body,'::before');return {pos:s.position,h:parseFloat(s.height),top:s.top,bg:s.backgroundColor}});
      ok(zemin.pos==='fixed'&&Math.abs(zemin.h-UST)<1&&zemin.top==='0px'&&!/rgba\(0, 0, 0, 0\)|transparent/.test(zemin.bg),dil+' durum çubuğu zemini yok: '+JSON.stringify(zemin));
      ok(errs.length===0,dil+' sayfa hatası: '+errs.join(' | '));
    }finally{await ctx.close()}
  }
};
