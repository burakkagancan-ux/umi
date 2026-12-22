// Kabul testi: yatay telefonda Etiket Oku giriş eylemleri kaydırmadan görünür (sınayan ajan, kod görülmeden, yalnız istenen
// davranıştan). Birincil eylemler kaydırmadan görünür ve dokunulabilir olmalı. TR ve EN. Her mesaj ölçüt kimliğiyle başlar.
//  Y1. Yatay (568x320, 667x375, 844x390): beş giriş eylemi (Fotoğraf çek, Galeriden, Barkod okut, Karşılaştır, Metin yapıştır)
//      tamamen görünür alanda ve alt gezinme çubuğunun üstünde; dokunma alanı en az 44x44; birbirinin üstüne binmez.
//  Y2. Aynı ekranlarda ürün türü seçimi (üç seçenek) ve açıklama cümlesi de kaydırmadan, çubuğun üstünde.
//  Y3. Yatayda eylemler kaydırmadan dokunulabilir (örtülü değil); Fotoğraf çek / Galeriden dosya seçiciyi açar,
//      Metin yapıştır metin kutusunu gösterir.
//  Y4. Dikey (320x568, 375x667, 390x844) korunur: beş eylem görünür; "Fotoğraf çek" en az 100 px yüksek kart;
//      "Galeriden" ile "Barkod okut" onun altında yan yana.
//  Y5. Sayfa yenilenmeden 390x844 -> 844x390 (Y1) -> 390x844 (Y4).
//  Y6. Sayfa hatası yok.
// Kaydırma yapılmaz: dikdörtgenler sayfanın açıldığı konumda okunur (boundingBox görünüm alanına göredir).
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const DIL={
  tr:{loc:'tr-TR',menu:'Uygulama bölümleri',grup:'Yeni Tarama',eylem:['Fotoğraf çek','Galeriden','Barkod okut','Karşılaştır','Metin yapıştır'],
    turAdi:'Ürün türü',tur:['Gıda','Kozmetik','Temizlik'],aciklama:'Etiketteki içerikleri resmi kaynaklarla karşılaştırır; onay vermez.',
    ph:/Okunan metin burada görünür/},
  en:{loc:'en-US',menu:'App sections',grup:'New Scan',eylem:['Take photo','From gallery','Scan barcode','Compare','Paste text'],
    turAdi:'Product type',tur:['Food','Cosmetics','Cleaning'],aciklama:'Checks label ingredients against official sources; it never gives approval.',
    ph:/text that was read appears here/i},
};
const YATAY=[{width:568,height:320},{width:667,height:375},{width:844,height:390}];
const DIKEY=[{width:320,height:568},{width:375,height:667},{width:390,height:844}];
const PAY=1; // yuvarlama payı (px)

// Eylemin dokunma alanı: grubun içindeki düğme ya da dosya etiketi (yalnız yazının değil, basılan alanın dikdörtgeni)
const alan=(p,d,ad)=>p.getByRole('group',{name:d.grup,exact:true}).locator('button, label, [role="button"]').filter({hasText:ad}).first();
const kutu=async loc=>await loc.isVisible()?await loc.boundingBox():null;
const menuKutu=(p,d)=>kutu(p.getByRole('navigation',{name:d.menu,exact:true}).first());
const yaz=b=>b?'sol '+Math.round(b.x)+' üst '+Math.round(b.y)+' sağ '+Math.round(b.x+b.width)+' alt '+Math.round(b.y+b.height)+' ('+Math.round(b.width)+'x'+Math.round(b.height)+')':'yok';
const icinde=(b,m,ekran)=>!!b&&!!m&&b.x>=-PAY&&b.y>=-PAY&&b.x+b.width<=ekran.width+PAY&&b.y+b.height<=m.y+PAY;
const biner=(a,b)=>Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>PAY&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>PAY;

// Sayfanın yerleşmesini bekler: menü ve eylemler görünür, dikdörtgenleri art arda aynı
async function yerles(p,d,ok,ad){
  ok(await gorunur(p.getByRole('navigation',{name:d.menu,exact:true}),15000),ad+' (kurulum): "'+d.menu+'" gezinme çubuğu görünmüyor');
  ok(await gorunur(p.getByRole('group',{name:d.grup,exact:true}),15000),ad+' (kurulum): "'+d.grup+'" grubu görünmüyor');
  ok(await gorunur(alan(p,d,d.eylem[0]),10000),ad+' (kurulum): "'+d.eylem[0]+'" görünmüyor');
  await yerlesince(async()=>{
    const s=[await menuKutu(p,d)];
    for(const n of d.eylem)s.push(await kutu(alan(p,d,n)));
    return JSON.stringify(s);
  },8000,400);
}
async function eylemKutulari(p,d){
  const s=[];for(const n of d.eylem)s.push([n,await kutu(alan(p,d,n))]);return s;
}

// Y1: beş eylem görünür alanda, menünün üstünde, >=44 px, üst üste binmez
async function y1Denetle(p,d,ok,ad,ekran){
  const m=await menuKutu(p,d),s=await eylemKutulari(p,d);
  for(const [n,b] of s){
    ok(icinde(b,m,ekran),ad+': "'+n+'" kaydırmadan tamamen görünmüyor: '+yaz(b)+'; görünüm '+ekran.width+'x'+ekran.height+', alt menünün üstü '+(m?Math.round(m.y):'yok'));
    ok(!!b&&b.width>=44-PAY/2&&b.height>=44-PAY/2,ad+': "'+n+'" dokunma alanı 44x44 altında: '+yaz(b));
  }
  for(let i=0;i<s.length;i++)for(let j=i+1;j<s.length;j++){
    const [n1,a]=s[i],[n2,b]=s[j];
    ok(!!a&&!!b&&!biner(a,b),ad+': "'+n1+'" ile "'+n2+'" üst üste biniyor ya da biri yok: '+yaz(a)+' / '+yaz(b));
  }
}

// Y2: ürün türü seçimi ve açıklama cümlesi
async function y2Denetle(p,d,ok,ad,ekran){
  const m=await menuKutu(p,d),grup=p.getByRole('radiogroup',{name:d.turAdi,exact:true}).first();
  const gb=await kutu(grup),ust=m?Math.round(m.y):'yok';
  ok(icinde(gb,m,ekran),ad+': "'+d.turAdi+'" seçimi kaydırmadan tamamen görünmüyor: '+yaz(gb)+'; alt menünün üstü '+ust);
  for(const t of d.tur){
    const b=await kutu(grup.getByText(t,{exact:true}).first());
    ok(icinde(b,m,ekran),ad+': ürün türü "'+t+'" kaydırmadan tamamen görünmüyor: '+yaz(b)+'; alt menünün üstü '+ust);
  }
  const a=await kutu(p.getByText(d.aciklama,{exact:true}).first());
  ok(icinde(a,m,ekran),ad+': açıklama cümlesi kaydırmadan tamamen görünmüyor: '+yaz(a)+'; alt menünün üstü '+ust);
}

// Y3: kaydırmadan dokunulabilir. Deneme tıklaması örtülü öğede kaydırarak yeniden dener; bu yüzden yerin değişmediği de okunur.
async function y3Denetle(p,d,ok,ad,ekran){
  for(const n of d.eylem){
    const loc=alan(p,d,n),m=await menuKutu(p,d),once=await kutu(loc);
    if(!icinde(once,m,ekran)){ok(false,ad+': "'+n+'" kaydırmadan dokunulamaz: '+yaz(once)+'; alt menünün üstü '+(m?Math.round(m.y):'yok'));continue}
    let hata='';
    try{await loc.click({trial:true,timeout:3000})}catch(e){hata=e.message.split('\n')[0]}
    const sonra=await kutu(loc);
    ok(!hata&&!!sonra&&Math.abs(sonra.y-once.y)<=PAY&&Math.abs(sonra.x-once.x)<=PAY,
      ad+': "'+n+'" örtülü ya da ancak kaydırınca dokunuluyor: önce '+yaz(once)+', sonra '+yaz(sonra)+(hata?'; '+hata:''));
  }
  // Gerçek dokunuş (koordinata): dosya girişleri seçiciyi açar, Metin yapıştır kutuyu gösterir
  const dokun=async n=>{
    const b=await kutu(alan(p,d,n)),m=await menuKutu(p,d);
    if(!icinde(b,m,ekran))return false;
    await p.mouse.click(b.x+b.width/2,b.y+b.height/2);return true;
  };
  for(const n of d.eylem.slice(0,2)){
    const secici=p.waitForEvent('filechooser',{timeout:4000}).then(()=>true).catch(()=>false);
    const basildi=await dokun(n);
    ok(basildi&&await secici,ad+': "'+n+'" ortasına dokununca dosya seçici açılmadı'+(basildi?'':' (kaydırmadan basılacak yerde değil)'));
  }
  const n=d.eylem[4],basildi=await dokun(n);
  ok(basildi&&await gorunur(p.getByPlaceholder(d.ph),5000),ad+': "'+n+'" dokunuşundan sonra metin kutusu görünmedi'+(basildi?'':' (kaydırmadan basılacak yerde değil)'));
}

// Y4: dikey düzen
async function y4Denetle(p,d,ok,ad,ekran){
  const m=await menuKutu(p,d),s=await eylemKutulari(p,d);
  for(const [n,b] of s)ok(icinde(b,m,ekran),ad+': "'+n+'" kaydırmadan tamamen görünmüyor: '+yaz(b)+'; görünüm '+ekran.width+'x'+ekran.height+', alt menünün üstü '+(m?Math.round(m.y):'yok'));
  const foto=s[0][1],galeri=s[1][1],barkod=s[2][1];
  ok(!!foto&&foto.height>=100,ad+': "'+d.eylem[0]+'" büyük kart değil (yükseklik en az 100): '+yaz(foto));
  for(const [n,b] of [s[1],s[2]])
    ok(!!foto&&!!b&&b.y>=foto.y+foto.height-PAY,ad+': "'+n+'" fotoğraf kartının altında değil: '+yaz(b)+'; kart '+yaz(foto));
  ok(!!galeri&&!!barkod&&!biner(galeri,barkod)&&Math.min(galeri.y+galeri.height,barkod.y+barkod.height)-Math.max(galeri.y,barkod.y)>PAY,
    ad+': "'+d.eylem[1]+'" ile "'+d.eylem[2]+'" yan yana değil: '+yaz(galeri)+' / '+yaz(barkod));
}

module.exports=async({br,B,opt,ok})=>{
  const durum=async(ad,d,ekran,fn)=>{
    const ctx=await br.newContext({...opt,locale:d.loc,viewport:ekran});
    try{
      const {p,errs}=await ac(ctx,B+'ocr.html');
      await yerles(p,d,ok,ad);
      await fn(p);
      ok(!errs.length,'Y6 '+ad+': sayfa hatası: '+errs.join(' | '));
    }catch(e){ok(false,ad+': durum çöktü: '+e.message.split('\n')[0])}
    finally{await ctx.close()}
  };
  for(const [dil,d] of Object.entries(DIL)){
    for(const e of YATAY){
      const ad=e.width+'x'+e.height+' '+dil;
      await durum(ad,d,e,async p=>{
        await y1Denetle(p,d,ok,'Y1 '+ad,e);
        await y2Denetle(p,d,ok,'Y2 '+ad,e);
        await y3Denetle(p,d,ok,'Y3 '+ad,e); // son: dokunuşlar sayfayı değiştirir
      });
    }
    for(const e of DIKEY){
      const ad=e.width+'x'+e.height+' '+dil;
      await durum(ad,d,e,p=>y4Denetle(p,d,ok,'Y4 '+ad,e));
    }
    const dik=DIKEY[2],yan=YATAY[2];
    await durum('Y5 '+dil,d,dik,async p=>{
      await y4Denetle(p,d,ok,'Y5 '+dil+' açılış '+dik.width+'x'+dik.height,dik);
      await p.setViewportSize(yan);await yerles(p,d,ok,'Y5 '+dil+' yataya');
      await y1Denetle(p,d,ok,'Y5 '+dil+' çevrildi '+yan.width+'x'+yan.height,yan);
      await p.setViewportSize(dik);await yerles(p,d,ok,'Y5 '+dil+' dikeye');
      await y4Denetle(p,d,ok,'Y5 '+dil+' geri '+dik.width+'x'+dik.height,dik);
    });
  }
};
