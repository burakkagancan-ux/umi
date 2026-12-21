// Kabul testi: Etiket Oku ilk ekranında ücretsizlik satırı (kullanıcı isteği; ölçütler I1-I3). Kod görülmeden, yalnız istenen
// davranıştan yazıldı. Her denetim mesajı ölçüt kimliğiyle başlar. Temiz depo (ilk kez açan, ücretsiz kullanıcı).
//  I1: sonuç yokken satır görünür. "İlk ekran": kaydırmadan, alt menünün üstünde (320x568 ve 390x844).
//  I2: bugün kaydırmadan görünen birincil düğmeler (22.12.2026'da ölçüldü: TR ve EN'de üç düğme de iki boyutta da görünür)
//      satır eklendikten sonra da kaydırmadan, alt menünün üstünde kalır. Kaydırma/scrollIntoView çağrılmaz.
//  I3: sonuç çizilince satır gizlenir.
const {ac,gorunur,yerlesince,bolumAc}=require('./_ortak.js');

const D={
  tr:{loc:'tr-TR',vaat:'Tarama ve bütün uyarılar ücretsiz. Reklam yok, hesap gerekmez.',dugme:['Fotoğraf çek','Galeriden','Barkod okut'],
    menu:'Uygulama bölümleri',okunan:'Okunan Metin',ph:/Okunan metin burada görünür/,ozet:'Özet',koz:'Kozmetik'},
  en:{loc:'en-US',vaat:'Scanning and all warnings are free. No ads, no account needed.',dugme:['Take photo','From gallery','Scan barcode'],
    menu:'App sections',okunan:'Text Read',ph:/appears here/,ozet:'Summary',koz:'Cosmetics'},
};
const BOY=[{width:320,height:568},{width:390,height:844}];
const METIN={gida:{tr:'İçindekiler: şeker, E330, su.',en:'Ingredients: sugar, E330, water.'},koz:{tr:'Ingredients: Aqua, Glycerin.',en:'Ingredients: Aqua, Glycerin.'}};

module.exports=async({br,B,opt,ok})=>{
  for(const dil of ['tr','en'])for(const boy of BOY){
    const d=D[dil],ad='['+dil+' '+boy.width+'x'+boy.height+']';
    const ctx=await br.newContext({...opt,viewport:boy,locale:d.loc});
    try{
      const {p,errs}=await ac(ctx,B+'ocr.html');
      const menu=p.getByRole('navigation',{name:d.menu});
      ok(await gorunur(menu,15000),'I2 '+ad+': alt menü görünmüyor');
      ok(await gorunur(p.getByText(d.dugme[0],{exact:true}),15000),'I2 '+ad+': "'+d.dugme[0]+'" görünmüyor');
      const kutu=async loc=>{const b=await loc.first().boundingBox();return b?JSON.stringify(b):''};
      // Ekranda kaydırmadan, alt menünün üstünde mi
      const ilkEkranda=async loc=>{
        await yerlesince(()=>kutu(loc),6000,400);
        const b=await loc.first().boundingBox(),m=await menu.boundingBox();
        return {tamam:!!b&&!!m&&b.x>=0&&b.y>=0&&b.x+b.width<=boy.width+0.5&&b.y+b.height<=m.y+0.5,b:b&&Math.round(b.y+b.height),m:m&&Math.round(m.y)};
      };
      const vaat=p.getByText(d.vaat);
      const vaatVar=await gorunur(vaat,6000);
      ok(vaatVar,'I1 '+ad+': ilk ekranda "'+d.vaat+'" satırı görünmüyor');
      if(vaatVar){const r=await ilkEkranda(vaat);
        ok(r.tamam,'I1 '+ad+': satır kaydırmadan görünmüyor (alt kenar '+r.b+', alt menü '+r.m+')')}
      else ok(false,'I1 '+ad+': satır yok, kaydırmadan görünürlüğü ölçülemedi');
      for(const n of d.dugme){
        const loc=p.getByText(n,{exact:true});
        if(!await gorunur(loc,6000)){ok(false,'I2 '+ad+': "'+n+'" görünmüyor');continue}
        const r=await ilkEkranda(loc);
        ok(r.tamam,'I2 '+ad+': "'+n+'" kaydırmadan görünür alanda değil (alt kenar '+r.b+', alt menü '+r.m+')');
      }
      ok(!errs.length,'I1 '+ad+': sayfa hatası: '+errs.join(' ; '));
    }finally{await ctx.close()}
  }
  // I3: sonuç çizilince gizlenir (gıda ve kozmetik)
  for(const dil of ['tr','en'])for(const tur of ['gida','koz']){
    const d=D[dil],ad='['+dil+' '+tur+']';
    const ctx=await br.newContext({...opt,viewport:BOY[0],locale:d.loc});
    try{
      const {p,errs}=await ac(ctx,B+'ocr.html');
      if(tur==='koz')await p.getByRole('radio',{name:d.koz}).click();
      const vaat=p.getByText(d.vaat);
      const once=await gorunur(vaat,6000);
      ok(once,'I3 '+ad+': sonuçtan önce satır görünmüyor');
      const k=p.getByPlaceholder(d.ph);
      await bolumAc(p.getByText(d.okunan,{exact:true}),k,500);
      await k.first().fill(METIN[tur][dil]);
      ok(await gorunur(p.getByText(d.ozet,{exact:true}),20000),'I3 '+ad+': sonuç çizilmedi');
      await yerlesince(()=>p.locator('body').innerText(),10000,400);
      ok(once&&!await vaat.first().isVisible(),'I3 '+ad+': sonuç çizildikten sonra satır gizlenmeli');
      ok(!errs.length,'I3 '+ad+': sayfa hatası: '+errs.join(' ; '));
    }finally{await ctx.close()}
  }
};
