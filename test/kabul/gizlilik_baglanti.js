// Kabul testi: gizlilik politikası ve destek bağlantıları (sınayan ajan, kod görülmeden, yalnız istenen davranıştan).
// Ölçütler (390x844, TR ve EN):
//  B1. Profilim'deki gizlilik bölümünde "Gizlilik politikası"/"Privacy policy" bağlantısı görünür: href
//      https://littlehazelnut.com/umi/gizlilik/ ile başlar, target _blank, rel noopener içerir. Aynı yerde "Destek"/"Support"
//      bağlantısı: href https://littlehazelnut.com/umi/destek/ ile başlar.
//  B2. Satın alma (Umi Premium) ekranında kullanım koşulları bağlantısının yanında "Gizlilik politikası"/"Privacy policy"
//      bağlantısı görünür; aynı href kuralı.
// Yorum: "gizlilik bölümü" = açılır "Gizlilik: Fotoğrafınıza ne oluyor?" bölümü (başlığının altı, "Yöntem" bağlantısının üstü);
// "yanında" = dikey merkezler arası en çok 80 px; büyük/küçük harf serbest. B1 tarayıcıda ve mağaza uygulamasında (sahte
// Capacitor) sınanır; B2 web ve sahte mağazada (?magaza=sahte, onyuz_premium.js'teki yol).
const {ac,gorunur,bolumAc}=require('./_ortak.js');

const DIL={
  tr:{loc:'tr-TR',bolum:'Gizlilik: Fotoğrafınıza ne oluyor?',gizlilik:/^\s*Gizlilik politikası/i,destek:/^\s*Destek/i,
    yontem:/^\s*Yöntem/,kosul:/Kullanım Koşulları/},
  en:{loc:'en-US',bolum:'Privacy: What happens to your photo?',gizlilik:/^\s*Privacy policy/i,destek:/^\s*Support/i,
    yontem:/^\s*(Method|How it works|Methodology)/i,kosul:/Terms of Use/i},
};
const GIZ='https://littlehazelnut.com/umi/gizlilik/',DES='https://littlehazelnut.com/umi/destek/';

async function baglanti(ok,ad,loc,on){
  const var_=await gorunur(loc,6000);
  ok(var_,ad+': bağlantı görünmüyor');
  const oku=async n=>var_?(await loc.first().getAttribute(n))||'':'';
  const href=await oku('href');
  ok(href.startsWith(on),ad+': href "'+on+'" ile başlamıyor: "'+href+'"');
  return {var_,oku};
}
async function yeniSekme(ok,ad,b){
  const t=await b.oku('target'),r=await b.oku('rel');
  ok(t==='_blank',ad+': target "_blank" değil: "'+t+'"');
  ok(/(^|\s)noopener(\s|$)/.test(r),ad+': rel "noopener" içermiyor: "'+r+'"');
}

async function b1(p,d,ok,ad){
  const bas=p.getByText(d.bolum,{exact:true});
  ok(await gorunur(bas,10000),ad+' (kurulum): "'+d.bolum+'" bölümü görünmüyor');
  ok(await bolumAc(bas,p.getByText(/Google Cloud Vision|Apple Vision/),800),ad+' (kurulum): gizlilik bölümü açılmadı');
  const giz=p.getByRole('link',{name:d.gizlilik});
  const g=await baglanti(ok,ad+': B1 gizlilik politikası',giz,GIZ);
  await yeniSekme(ok,ad+': B1 gizlilik politikası',g);
  const des=p.getByRole('link',{name:d.destek});
  const s=await baglanti(ok,ad+': B1 destek',des,DES);
  // Bölümün içinde: başlığın altında, ardından gelen "Yöntem" bağlantısının üstünde
  const bb=await bas.first().boundingBox();
  const yl=p.getByRole('link',{name:d.yontem});
  const yb=await gorunur(yl,1000)?await yl.first().boundingBox():null;
  for(const [et,b,l] of [['gizlilik politikası',g,giz],['destek',s,des]]){
    const k=b.var_?await l.first().boundingBox():null;
    ok(!!k&&!!bb&&k.y>bb.y&&(!yb||k.y<yb.y),ad+': B1 '+et+' bağlantısı gizlilik bölümünün içinde değil');
  }
}

async function b2(p,d,ok,ad){
  const dg=p.getByRole('button',{name:/Umi Premium/});
  ok(await gorunur(dg,10000),ad+' (kurulum): "Umi Premium" düğmesi görünmüyor');
  await dg.first().click();
  const pen=p.getByRole('dialog',{name:'Umi Premium'});
  ok(await gorunur(pen,8000),ad+' (kurulum): satın alma ekranı açılmadı');
  const kosul=pen.getByRole('link',{name:d.kosul});
  const kv=await gorunur(kosul,6000);
  ok(kv,ad+': B2 kullanım koşulları bağlantısı görünmüyor (bugünkü davranış)');
  const giz=pen.getByRole('link',{name:d.gizlilik});
  const g=await baglanti(ok,ad+': B2 gizlilik politikası',giz,GIZ);
  await yeniSekme(ok,ad+': B2 gizlilik politikası',g);
  if(g.var_)await giz.first().scrollIntoViewIfNeeded();
  const a=kv?await kosul.first().boundingBox():null,b=g.var_?await giz.first().boundingBox():null;
  ok(!!a&&!!b&&Math.abs((a.y+a.height/2)-(b.y+b.height/2))<=80,ad+': B2 gizlilik politikası kullanım koşulları bağlantısının yanında değil ('+JSON.stringify({a,b})+')');
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  const durum=(ad,d,adres,uygulama,fn)=>isler.push(async()=>{
    const ctx=await br.newContext({...opt,locale:d.loc,viewport:{width:390,height:844}});
    try{
      if(uygulama)await ctx.addInitScript(()=>{window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{}}});
      const {p,errs}=await ac(ctx,B+adres);
      await fn(p,d,ok,ad);
      ok(errs.length===0,ad+': sayfa hatası: '+errs.join(' | '));
    }catch(e){ok(false,ad+': durum çöktü: '+e.message.split('\n')[0])}
    finally{await ctx.close()}
  });
  for(const [dil,d] of Object.entries(DIL)){
    const A=dil.toUpperCase();
    durum(A+' web',d,'ocr.html#profil',false,b1);
    durum(A+' uygulama',d,'ocr.html#profil',true,b1);
    durum(A+' premium web',d,'ocr.html#profil',false,b2);
    durum(A+' premium mağaza',d,'ocr.html?magaza=sahte#profil',false,b2);
  }
  let i=0;
  await Promise.all(Array.from({length:3},async()=>{while(i<isler.length)await isler[i++]()}));
};
