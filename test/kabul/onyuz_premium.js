// Kabul testi: önyüz sadeleştirme + Umi Premium (kullanıcı isteği, 18.12.2026). Kod görülmeden, yalnızca istenen davranıştan
// yazıldı (istek metni: A1–A3 test izleri, B1–B5 sonuç ekranı, C1–C7 Premium; sahte mağaza ve kurucu sayacı).
// Her denetim mesajı ölçüt kimliğiyle başlar ("C1: ..."). Öğeler rolüyle, görünen metniyle, etiketiyle bulunur; "bekle, sonra
// oku" yok: değer yerleşene dek yoklanır. Her bölüm kendi bağlamında (temiz depo) koşar; biri çökerse ötekiler sürer.
//
// Varsayımlar (istekte açık yazmayanlar; sınayan olarak seçildi, doğrulanmadı):
//  - "Tek satırlık çubuk" (B1): Fotoğraf çek, Galeriden, Barkod okut ve Karşılaştır öğelerinin dikey merkezleri 24 px içinde.
//  - Karşılaştırma ve geçmiş yolunda bir tarama bir kez kaydedilir (aynı açılışta düzeltme aynı tarama): her tarama ayrı sayfa
//    açılışıyla yapılır; karşılaştırma ve geçmiş açma her denemede sayfa yeniden yüklenerek başlar (sayaç yeniden yüklemeden kalır).
//  - Karşılaştırma tek bir adımda yapılır: "Karşılaştır" > iki tarama seçilir > penceredeki "Karşılaştır". Hak 6. denemede
//    ya "Karşılaştır" açılırken ya da iki ürün seçilince dolu bulunur; ikisi de kabul (yeter ki sonuç gösterilmesin, satın
//    alma ekranı mesajıyla açılsın).
//  - B4'te "doğal kaynaktan" E322 Lesitinler, doğal olmayan E330 Sitrik asit; satır metni görünen metindeki "E322 · Lesitinler"
//    satırından sonraki ilk "E<sayı> ·" satırına kadar okunur.
//  - Aile üyesi seçici ve alerjen kutuları rolüyle: radio ("Ben", "Ayşe"), checkbox ("Süt"); "Sil" bir düğmedir ve seçili
//    üyeyi siler (onay penceresi kabul edilir).
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const KURUCU=/inapp-ocr-3a8f\.burakkagancan\.workers\.dev\/kurucu/;
const dis=u=>!/^http:\/\/localhost:/.test(u);

const TR={
  kod:'tr',henuz:'Henüz analiz yapılmadı.',ornek:'Örnek metin dene',deneme:'Deneme Sürümü',aciklama:'Etiketteki içerikleri resmi kaynaklarla karşılaştırır; onay vermez.',
  ipucu:'İyi Bir Fotoğraf İçin',foto:'Fotoğraf çek',galeri:'Galeriden',barkod:'Barkod okut',kars:'Karşılaştır',baska:'Başka ürünle karşılaştır',
  sonuc:/maddede uyarı|maddede dikkat|Özel uyarısı olan madde yok/,okunan:'Okunan Metin',ph:/Okunan metin burada görünür/,
  tur:{gida:'Gıda',koz:'Kozmetik',tem:'Temizlik'},profil:'Profilim',nav:'Uygulama bölümleri',ansik:'Ansiklopedi',oku:'Etiket Oku',
  paylas:/Sonucu görsel olarak paylaş/,satir:/^Tarama \d+/,son:'Son Okutulanlar',
  kalan:/Bugün ücretsiz (\d+) karşılaştırma kaldı/,dolduK:'Bugünkü 5 ücretsiz karşılaştırma hakkınız doldu.',
  dolduG:'Bugünkü 5 ücretsiz geçmiş görüntüleme hakkınız doldu.',
  doganKaynak:'Doğal kaynaktan',ozetSayi:/\d+ adet: \d+ uyarı, \d+ dikkat/,ozetBaslik:/\d+ maddede (uyarı|dikkat)/,
  karsala:'Karşılaştır',
  p:{baslik:'Umi Premium',alt:'Tarama, bütün uyarılar ve kaynakları her zaman ücretsiz.',
     oz:['Aile profilleri: 4 kişiye kadar','Sınırsız ürün karşılaştırma','Tarama geçmişini sınırsız görme'],
     planlar:['Aylık','Yıllık','Ömür boyu'],yillik:'Yıllık',kurucu:'Kurucu fiyatı: 63 kişi kaldı',kurucuRe:/Kurucu fiyatı/,devam:'Devam et',
     geri:'Satın alımları geri yükle',web:"Satın alma Umi'nin iOS uygulamasında yapılır.",acik:'Premium açık'},
  aile:{baslik:'Aile',ben:'Ben',ekle:'Aile üyesi ekle',ad:'Ad',ekleDugme:'Ekle',sil:'Sil',alerjen:'Alerjenler',profilSatiri:n=>'Profil: '+n},
  kutucuk:[['Kaydedilen Ürünlerim','Henüz kayıt yok'],['Rozetlerim','Henüz rozet yok'],['Eklediklerim','Henüz ürün eklemediniz']],
  metinler:{gida:['İçindekiler: şeker, E102, E211, su.','İçindekiler: su, E322, E330.'],
    koz:['Ingredients: Aqua, Glycerin, Methylparaben.','Ingredients: Aqua, Parfum, Sodium Lauryl Sulfate.'],
    tem:['İçindekiler: su, sabun.','İçindekiler: su, sodyum hipoklorit.']},
  tartrazin:/Tartrazin/,sutMetni:'İçindekiler: süt tozu, şeker, su.',sutUyari:/Süt: Süt tozu/,
};
const EN={
  kod:'en',henuz:'No analysis yet.',ornek:'Try sample text',deneme:'Trial Version',aciklama:'Checks label ingredients against official sources; it never gives approval.',
  ipucu:'For a Good Photo',foto:'Take photo',galeri:'From gallery',barkod:'Scan barcode',kars:'Compare',baska:'Compare with another product',
  sonuc:/ingredients? with a warning|with a caution|no specific warning/i,okunan:'Text Read',ph:/appears here/,
  tur:{gida:'Food',koz:'Cosmetics',tem:'Cleaning'},profil:'My Profile',nav:'App sections',ansik:'Encyclopedia',oku:'Read Label',
  paylas:/Share the result as an image/,satir:/^Scan \d+/,son:'Recently Scanned',
  kalan:/(\d+) free comparisons? left today/,dolduK:"You have used today's 5 free comparisons.",
  dolduG:"You have used today's 5 free history views.",
  doganKaynak:'From a natural source',ozetSayi:/: \d+ warnings?, \d+ cautions?/i,ozetBaslik:/ingredients? with a (warning|caution)/i,
  karsala:'Compare',
  p:{baslik:'Umi Premium',alt:'Scanning, all warnings and their sources are always free.',
     oz:['Family profiles: up to 4 people','Unlimited product comparison','Unlimited scan history'],
     planlar:['Monthly','Yearly','Lifetime'],yillik:'Yearly',kurucu:'Founder price: 63 seats left',kurucuRe:/Founder price/,devam:'Continue',
     geri:'Restore purchases',web:'Purchases are made in the Umi iOS app.',acik:'Premium active'},
  aile:{baslik:'Family',ben:'Me',ekle:'Add family member',ad:'Name',ekleDugme:'Add',sil:'Delete',alerjen:'Allergens',profilSatiri:n=>'Profile: '+n},
  kutucuk:[['My Saved Products','No saved products yet'],['My Badges','No badges yet'],['Products I Added',"You haven't added any products yet"]],
  metinler:{gida:['Ingredients: sugar, E102, water.','Ingredients: water, E100.'],
    koz:['Ingredients: Aqua, Glycerin, Methylparaben.','Ingredients: Aqua, Parfum, Sodium Lauryl Sulfate.'],
    tem:['Ingredients: water, soap.','Ingredients: water, sodium hypochlorite.']},
};
const OPT_EN=opt=>({...opt,locale:'en-US'});

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function yokla(fn,ms){
  const son=Date.now()+(ms||8000);
  for(;;){let v=false;try{v=await fn()}catch(e){v=false}if(v)return v;if(Date.now()>son)return false;await sleep(150)}
}
const kutu=async loc=>{try{return await loc.first().boundingBox()}catch(e){return null}};

// Sayfayı açar (ağ dışı kapalı); kurucu: undefined (yanıt yok → istek kesilir), sayı (örn. 37) ya da null
async function ac2(ctx,adres,kurucu){
  const p=await ctx.newPage(),errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_|net::/.test(m.text()))errs.push(m.text())});
  await p.route('**/*',r=>dis(r.request().url())?r.abort():r.continue());
  if(typeof kurucu==='number')
    await p.route(KURUCU,r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({satilan:kurucu})}));
  await p.goto(adres);
  await p.waitForLoadState('networkidle');
  return {p,errs};
}
// Bir bölümü kendi bağlamında koşturur
async function bolum(id,br,opt,ok,fn){
  if(process.env.ONYUZ_SADECE&&!new RegExp(process.env.ONYUZ_SADECE).test(id))return;
  const ctx=await br.newContext(opt);
  try{await fn(ctx)}catch(e){ok(false,id+': beklenmedik hata: '+String(e.message).split('\n').slice(0,3).join(' ')+' @'+(e.stack||'').split('\n').filter(l=>/onyuz_premium/.test(l)).slice(0,1).join())}
  finally{await ctx.close()}
}
// Okunan Metin kutusunu açar (kapalıysa), metni yazar
async function yaz(p,D,metin){
  const k=p.getByPlaceholder(D.ph);
  if(!await gorunur(k,400))await p.getByText(D.okunan,{exact:true}).click();
  await k.first().fill(metin);
}
async function tara(p,D,tur,metin){
  await p.getByRole('radio',{name:D.tur[tur]}).click();
  await yaz(p,D,metin);
  return gorunur(p.getByRole('button',{name:D.paylas}),15000);
}
// Tür başına iki tarama; her biri ayrı sayfa açılışıyla
async function tohumla(ctx,B,D,turler,q){
  for(const tur of turler)for(const m of D.metinler[tur]){
    const {p}=await ac2(ctx,B+'ocr.html'+(q||''));
    await tara(p,D,tur,m);
    await p.waitForTimeout(900);
    await p.close();
  }
}
const premiumPencere=(p,D)=>p.getByRole('dialog',{name:D.p.baslik});
// Sonuç gösterildi = Paylaş düğmesi (aria adıyla) görünür; Premium penceresi açıkken arka plan aria-hidden olduğundan görünmez sayılır
const sonucVar=(p,D,ms)=>gorunur(p.getByRole('button',{name:D.paylas}),ms||1500);

// Karşılaştırma denemesi (sayfa yeniden yüklenerek başlar). Döner: {sonuc:bool, kalan:sayı|null, premium:bool}
async function karsDene(ctx,B,D,tur,q){
  const {p}=await ac2(ctx,B+'ocr.html'+q);
  await p.getByRole('radio',{name:D.tur[tur]}).click();
  await p.getByRole('button',{name:D.kars,exact:true}).click();
  const dlg=p.getByRole('dialog',{name:D.kars,exact:true});
  if(await gorunur(dlg,2500)){
    const satir=dlg.getByRole('button',{name:D.satir});
    await satir.first().waitFor({state:'visible',timeout:4000}).catch(()=>{});
    for(let i=0;i<2&&i<await satir.count();i++){
      if(await satir.nth(i).getAttribute('aria-pressed')!=='true')await satir.nth(i).click();
    }
    const git=dlg.getByRole('button',{name:D.kars,exact:true});
    if(await git.isEnabled().catch(()=>false))await git.click().catch(()=>{});
  }
  const sonuc=await gorunur(p.getByRole('button',{name:D.baska}),2500);
  const prem=await gorunur(premiumPencere(p,D),sonuc?500:2500);
  let kalan=null;
  if(sonuc){ // kalan hak satırı sonuçla birlikte gelmeyebilir: Premium açıkken hiç gelmez, bu yüzden kısa yoklanır
    let m=null;await yokla(async()=>{m=(await p.locator('body').innerText()).match(D.kalan);return !!m},2500);
    kalan=m?+m[1]:null}
  return {p,sonuc,kalan,premium:prem};
}
// Geçmişten eski taramayı açma denemesi. Döner: {p, sonuc, premium, satirSay}
async function gecmisDene(ctx,B,D,tur,q,i){
  const {p}=await ac2(ctx,B+'ocr.html'+q);
  await p.getByRole('radio',{name:D.tur[tur]}).click();
  // liste bütün türleri gösterir; yalnız istenen türün satırları (satır metninde tür adı) tıklanır
  const satir=p.getByRole('button',{name:D.satir}).filter({hasText:D.tur[tur]});
  await satir.first().waitFor({state:'visible',timeout:5000}).catch(()=>{});
  const satirSay=await satir.count();
  if(satirSay>0)await satir.nth((i||0)%satirSay).click();
  const sonuc=await sonucVar(p,D,2500);
  const prem=await gorunur(premiumPencere(p,D),sonuc?500:2500);
  return {p,sonuc,premium:prem,satirSay};
}

async function satinAl(p,D){
  await p.getByRole('button',{name:/Umi Premium/}).click();
  const d=premiumPencere(p,D);
  if(!await gorunur(d,4000))return false;
  await d.getByRole('button',{name:D.p.devam}).click();
  return !await gorunur(d,1500)?true:await yokla(async()=>!await d.isVisible(),3000);
}
const profilAc=async(p,D)=>{await p.getByRole('link',{name:D.profil,exact:true}).click();await p.waitForTimeout(500)};

module.exports=async({br,B,opt,ok})=>{
  const K=(id,c,m)=>ok(c,id+': '+m);

  // ================= A1, A2, A3 =================
  for(const D of [TR,EN]){
    const o=D===TR?opt:OPT_EN(opt),dil=D.kod;
    await bolum('A1/A2 '+dil,br,o,ok,async ctx=>{
      const {p,errs}=await ac2(ctx,B+'ocr.html');
      K('A1',await gorunur(p.getByRole('radio',{name:D.tur.gida}),5000),dil+': sayfa açılmadı (tür seçici yok)');
      await yerlesince(()=>p.locator('body').innerText(),3000);
      K('A1',await p.getByRole('button',{name:D.deneme}).count()===0&&await p.getByText(D.deneme,{exact:true}).count()===0,
        dil+': "'+D.deneme+'" düğmesi normal açılışta görünüyor');
      K('A2',await p.getByRole('button',{name:D.ornek}).count()===0&&await p.getByText(D.ornek,{exact:true}).count()===0,
        dil+': "'+D.ornek+'" düğmesi normal açılışta görünüyor');
      // sonuç gösterilirken de Deneme Sürümü yok
      await tara(p,D,'gida',D.metinler.gida[0]);
      K('A1',await p.getByText(D.deneme,{exact:true}).count()===0&&await p.getByRole('button',{name:D.deneme}).count()===0,
        dil+': sonuç ekranında "'+D.deneme+'" görünüyor');
      K('A2',await p.getByText(D.ornek,{exact:true}).count()===0,dil+': sonuç ekranında "'+D.ornek+'" görünüyor');
      K('A1',errs.length===0,dil+': sayfa hatası: '+errs.join(' | '));
      await p.close();
    });
  }
  await bolum('A3',br,opt,ok,async ctx=>{
    const {p,errs}=await ac2(ctx,B+'ocr.html?ornek=1');
    const dugme=p.getByRole('button',{name:TR.ornek});
    K('A3',await gorunur(dugme,5000),'?ornek=1 ile açılınca "'+TR.ornek+'" düğmesi görünmüyor');
    await dugme.click();
    K('A3',await gorunur(p.getByText(TR.sonuc),8000),'?ornek=1: örnek metin düğmesi eskisi gibi çalışmadı (sonuç gelmedi)');
    // Ansiklopedi'ye gidip alt menüyle Etiket Oku'ya dönünce görünür kalır
    await p.getByRole('link',{name:TR.ansik,exact:true}).click();
    await p.waitForLoadState('networkidle');
    K('A3',/ansiklopedi\.html/.test(p.url()),'Ansiklopedi bağlantısı sayfayı değiştirmedi: '+p.url());
    await p.getByRole('link',{name:TR.oku,exact:true}).click();
    await p.waitForLoadState('networkidle');
    K('A3',/ocr\.html/.test(p.url()),'alt menü Etiket Oku\'ya dönmedi: '+p.url());
    K('A3',await gorunur(p.getByRole('button',{name:TR.ornek}),5000),'Ansiklopedi\'ye gidip alt menüyle dönünce "'+TR.ornek+'" düğmesi kayboldu');
    // Yöntem sayfasına gidip Geri ile dönünce
    await p.getByRole('link',{name:TR.profil,exact:true}).click();
    const y=p.getByRole('link',{name:'Yöntem',exact:true});
    if(await gorunur(y,4000)){
      const yeni=ctx.waitForEvent('page',{timeout:3000}).catch(()=>null);
      await y.first().click();
      const q=(await yeni)||p;
      await q.waitForLoadState('networkidle');
      K('A3',/yontem\.html/.test(q.url()),'Yöntem bağlantısı yontem.html açmadı: '+q.url());
      if(q===p){
        await p.goBack();await p.waitForLoadState('networkidle');
        // Geri Profilim görünümüne döner (orada tarama düğmeleri tasarım gereği yok): alt menüden Etiket Oku'ya geç
        await p.getByRole('link',{name:TR.oku,exact:true}).click();await p.waitForLoadState('networkidle');
        K('A3',await gorunur(p.getByRole('button',{name:TR.ornek}),5000),'Yöntem sayfasından Geri ile dönünce "'+TR.ornek+'" düğmesi kayboldu');
      }else{
        await q.getByRole('link',{name:TR.oku,exact:true}).click();
        await q.waitForLoadState('networkidle');
        K('A3',await gorunur(q.getByRole('button',{name:TR.ornek}),5000),'Yöntem sayfasından alt menüyle dönünce "'+TR.ornek+'" düğmesi kayboldu');
        await q.close();
      }
    }else K('A3',false,'Profilim\'de "Yöntem" bağlantısı görünmüyor');
    K('A3',errs.length===0,'sayfa hatası: '+errs.join(' | '));
    await p.close();
  });

  // ================= B1, B2, B3, B4 =================
  for(const D of [TR,EN]){
    const o=D===TR?opt:OPT_EN(opt),dil=D.kod;
    await bolum('B1-B4 '+dil,br,o,ok,async ctx=>{
      const {p,errs}=await ac2(ctx,B+'ocr.html?ornek=1');
      // B1: sonuç yokken açıklama satırı görünür
      K('B1',await gorunur(p.getByText(D.aciklama,{exact:true}),4000),dil+': sonuç yokken açıklama satırı ("'+D.aciklama+'") görünmüyor');
      await p.getByRole('button',{name:D.ornek}).click();
      K('B2',await gorunur(p.getByText(D.sonuc),8000),dil+': örnek metin sonucu gelmedi');
      // B1: sonuç gösterilirken tek satırlık çubuk
      K('B1',!await gorunur(p.getByText(D.ipucu,{exact:true}),800),dil+': sonuç gösterilirken "'+D.ipucu+'" ipuçları görünüyor');
      const ogeler=[['foto',p.getByText(D.foto,{exact:true})],['galeri',p.getByText(D.galeri,{exact:true})],
        ['barkod',p.getByRole('button',{name:D.barkod})],['karşılaştır',p.getByRole('button',{name:D.kars,exact:true})]];
      const merkez=[];
      for(const [ad,loc] of ogeler){
        const g=await gorunur(loc,2000);
        K('B1',g,dil+': sonuç gösterilirken "'+ad+'" öğesi erişilebilir değil');
        const b=g&&await kutu(loc);if(b)merkez.push(b.y+b.height/2);
      }
      K('B1',merkez.length===4&&Math.max(...merkez)-Math.min(...merkez)<=24,
        dil+': Fotoğraf çek / Galeriden / Barkod okut / Karşılaştır tek satırda değil (dikey merkezler: '+merkez.map(Math.round).join(', ')+')');
      // B2: scrollY=0 iken özet başlığı ilk ekranda, alt menünün üstünde
      const h1=await kutu(p.getByRole('heading',{level:1})),ozet=await kutu(p.getByText(D.ozetBaslik)),nav=await kutu(p.getByRole('navigation',{name:D.nav}));
      K('B2',!!h1&&h1.y>=0,dil+': sayfa sonuca kaydırılmış (sayfa başlığı görünür alanın üstünde)');
      K('B2',!!ozet&&!!nav&&ozet.y>=0&&ozet.y+ozet.height<=nav.y,
        dil+': 390x844\'te özet başlığı ilk ekranda ve alt menünün üstünde değil: '+JSON.stringify({ozet,navY:nav&&nav.y}));
      // B3: özet kartında katkı sayısı ikinci kez yazılmaz; sayılar özet başlığında ve grup başlıklarında kalır
      const t=await p.locator('body').innerText();
      K('B3',await gorunur(p.getByText(D.ozetBaslik),2000),dil+': en üstteki özet başlığında sayı görünmüyor');
      K('B3',!D.ozetSayi.test(t),dil+': özet kartında katkı sayısı ikinci kez yazılıyor: '+(t.match(D.ozetSayi)||[''])[0]);
      K('B3',errs.length===0,dil+': sayfa hatası: '+errs.join(' | '));
      await p.close();
    });
    // B4: doğal kaynaktan madde
    await bolum('B4 '+dil,br,o,ok,async ctx=>{
      const {p}=await ac2(ctx,B+'ocr.html');
      const metin=dil==='tr'?'İçindekiler: su, E322, E330.':'Ingredients: water, E322, E330.';
      await tara(p,D,'gida',metin);
      const bol=await yerlesince(()=>p.locator('body').innerText(),6000);
      const satirlar=bol.split('\n').map(s=>s.trim());
      const blok=kod=>{
        const i=satirlar.findIndex(s=>new RegExp('^'+kod+' · ').test(s));
        if(i<0)return null;
        const j=satirlar.findIndex((s,k)=>k>i&&(/^E\d+[a-z]? · /.test(s)||/^(Sonuçlar yalnızca|Results are based)/.test(s)));
        return satirlar.slice(i,j<0?undefined:j).join(' / ');
      };
      const b322=blok('E322'),b330=blok('E330');
      K('B4',b322!==null,dil+': E322 satırı görünmüyor');
      if(b322!==null){
        K('B4',b322.includes(D.doganKaynak),dil+': E322 satırında "'+D.doganKaynak+'" yazmıyor: '+b322);
        K('B4',!/[✓✔☑]/.test(b322),dil+': E322 satırında onay işareti (✓) var: '+b322);
      }
      K('B4',b330!==null,dil+': E330 satırı görünmüyor');
      if(b330!==null){
        K('B4',!b330.includes(D.doganKaynak),dil+': doğal olmayan E330 satırında "'+D.doganKaynak+'" yazıyor: '+b330);
        K('B4',!/[✓✔☑]/.test(b330),dil+': E330 satırında onay işareti (✓) var: '+b330);
      }
      await p.close();
    });
  }

  // ================= B5 =================
  for(const D of [TR,EN]){
    await bolum('B5 '+D.kod,br,D===TR?opt:OPT_EN(opt),ok,async ctx=>{
      const {p}=await ac2(ctx,B+'ocr.html');
      await profilAc(p,D);
      const t=await yerlesince(()=>p.locator('body').innerText(),5000);
      for(const [baslik,durum] of D.kutucuk){
        const i=t.indexOf(baslik),j=t.indexOf(durum);
        K('B5',i>=0&&j>=0,D.kod+': Profilim kutucuğunda "'+baslik+'" ya da "'+durum+'" görünmüyor');
        if(i<0||j<0)continue;
        K('B5',i<j,D.kod+': "'+baslik+'" başlığı durum satırından ("'+durum+'") önce okunmuyor (metin sırası)');
        const bb=await kutu(p.getByText(baslik,{exact:true})),bd=await kutu(p.getByText(durum,{exact:true}));
        K('B5',!!bb&&!!bd&&bb.y<=bd.y,D.kod+': "'+baslik+'" görsel olarak durum satırının altında: '+JSON.stringify({bb,bd}));
      }
      await p.close();
    });
  }

  // ================= C: Premium ekranı (metinler, planlar, kurucu, sahte mağaza, web) =================
  for(const D of [TR,EN]){
    const o=D===TR?opt:OPT_EN(opt),dil=D.kod,P=D.p;
    await bolum('C ekran '+dil,br,o,ok,async ctx=>{
      const {p,errs}=await ac2(ctx,B+'ocr.html?magaza=sahte#profil',37);
      await p.getByRole('button',{name:/Umi Premium/}).click();
      const d=premiumPencere(p,D);
      K('C-ekran',await gorunur(d,5000),dil+': Profilim\'deki "Umi Premium" düğmesi satın alma ekranını (dialog "'+P.baslik+'") açmadı');
      K('C-ekran',await gorunur(d.getByText(P.alt,{exact:true}),2000),dil+': alt yazı "'+P.alt+'" yok');
      for(const oz of P.oz)K('C-ekran',await gorunur(d.getByText(oz,{exact:true}),2000),dil+': özellik "'+oz+'" yok');
      for(const pl of P.planlar){
        const r=d.getByRole('radio',{name:pl});
        K('C-ekran',await gorunur(r,2000),dil+': plan radyo düğmesi "'+pl+'" yok');
        K('C-ekran',/\d/.test(await r.first().innerText().catch(()=>'')),dil+': "'+pl+'" planının fiyatı (sahte mağaza) görünmüyor');
      }
      K('C-ekran',await d.getByRole('radio',{name:P.yillik}).first().isChecked().catch(()=>false),dil+': varsayılan seçili plan "'+P.yillik+'" değil');
      K('C-ekran',await gorunur(d.getByText(P.kurucu,{exact:true}),3000),dil+': kurucu sayacı 37 satıldı iken "'+P.kurucu+'" yazmıyor');
      K('C-ekran',await gorunur(d.getByRole('button',{name:P.geri}),2000),dil+': "'+P.geri+'" düğmesi yok');
      const devam=d.getByRole('button',{name:P.devam});
      K('C-ekran',await gorunur(devam,2000)&&await devam.isEnabled(),dil+': sahte mağazada "'+P.devam+'" etkin değil');
      // Devam et anında satın almayı tamamlar: ekran kapanır, Premium açık
      await devam.click();
      K('C-ekran',await yokla(async()=>!await d.isVisible(),4000),dil+': "'+P.devam+'" sonrası satın alma ekranı kapanmadı');
      K('C-ekran',await gorunur(p.getByText(P.acik),4000),dil+': satın alımdan sonra Profilim\'de "'+P.acik+'" yok');
      // parametre sayfalar arası gezinmede korunur: Ansiklopedi'ye gidip Profilim'e dönünce Premium açık
      await p.getByRole('link',{name:D.ansik,exact:true}).click();
      await p.waitForLoadState('networkidle');
      await p.getByRole('link',{name:D.profil,exact:true}).click();
      await p.waitForLoadState('networkidle');
      K('C-ekran',await gorunur(p.getByText(P.acik),4000),dil+': sayfalar arası gezinmeden sonra "'+P.acik+'" kayboldu');
      K('C-ekran',errs.length===0,dil+': sayfa hatası: '+errs.join(' | '));
      await p.close();
    });
    // Kurucu sayacı yanıt vermezse satır hiç yazmaz
    await bolum('C kurucu yok '+dil,br,o,ok,async ctx=>{
      const {p}=await ac2(ctx,B+'ocr.html?magaza=sahte#profil');
      await p.getByRole('button',{name:/Umi Premium/}).click();
      const d=premiumPencere(p,D);
      K('C-ekran',await gorunur(d,5000),dil+': satın alma ekranı açılmadı (kurucu yanıtsız)');
      await yerlesince(()=>p.locator('body').innerText(),3000);
      K('C-ekran',await p.getByText(P.kurucuRe).count()===0,dil+': kurucu sayacı yanıt vermezken kurucu satırı yazılıyor (uydurma sayı)');
      await p.close();
    });
    // Web (mağaza yok)
    await bolum('C web '+dil,br,o,ok,async ctx=>{
      const {p}=await ac2(ctx,B+'ocr.html#profil');
      await p.getByRole('button',{name:/Umi Premium/}).click();
      const d=premiumPencere(p,D);
      K('C-ekran',await gorunur(d,5000),dil+': webde satın alma ekranı açılmadı');
      K('C-ekran',await gorunur(d.getByText(P.web,{exact:true}),2000),dil+': webde "'+P.web+'" yazmıyor');
      K('C-ekran',await d.getByRole('button',{name:P.devam}).first().isDisabled().catch(()=>false),dil+': webde "'+P.devam+'" devre dışı değil');
      await p.close();
    });
  }
  // Geri yükleme: satın alım yok iken tıklamak hata vermez, Premium açılmaz; satın alınmışsa başka sayfada Premium açık görünür
  await bolum('C geri yükle',br,opt,ok,async ctx=>{
    const {p,errs}=await ac2(ctx,B+'ocr.html?magaza=sahte#profil');
    await p.getByRole('button',{name:/Umi Premium/}).click();
    const d=premiumPencere(p,TR);
    await d.getByRole('button',{name:TR.p.geri}).click();
    await yerlesince(()=>p.locator('body').innerText(),3000);
    K('C-ekran',await p.getByText(TR.p.acik).count()===0,'satın alım yokken "Satın alımları geri yükle" Premium\'u açtı');
    K('C-ekran',errs.length===0,'geri yükleme: sayfa hatası: '+errs.join(' | '));
    await d.getByRole('button',{name:TR.p.devam}).click();
    await p.waitForTimeout(800);
    await p.close();
    const q=await ac2(ctx,B+'ocr.html?magaza=sahte#profil');
    K('C-ekran',await gorunur(q.p.getByText(TR.p.acik),5000),'satın alınmış Premium yeni sayfa açılışında ("geri yükle" ya da kalıcı) görünmüyor');
    await q.p.close();
  });

  // ================= C1, C2, C7: sınırlar (tr tam davranış, en metin) =================
  for(const D of [TR,EN]){
    const o=D===TR?opt:OPT_EN(opt),dil=D.kod,q='?ornek=1&magaza=sahte';
    await bolum('C1 '+dil,br,o,ok,async ctx=>{
      await tohumla(ctx,B,D,['gida','koz'],q);
      let son=null;
      for(let n=1;n<=5;n++){
        const r=await karsDene(ctx,B,D,'gida',q);
        K('C1',r.sonuc,dil+': '+n+'. karşılaştırma sonucu gösterilmedi (5 ücretsiz)');
        K('C1',r.kalan===5-n,dil+': '+n+'. karşılaştırmadan sonra kalan hak '+(5-n)+' yazılmalıydı, yazan: '+r.kalan);
        K('C1',!r.premium,dil+': '+n+'. karşılaştırmada satın alma ekranı açıldı');
        await r.p.close();
      }
      const r6=await karsDene(ctx,B,D,'gida',q);
      K('C1',!r6.sonuc,dil+': 6. karşılaştırmada sonuç gösterildi');
      K('C1',r6.premium,dil+': 6. karşılaştırmada satın alma ekranı açılmadı');
      K('C1',await gorunur(r6.p.getByText(D.dolduK,{exact:true}),2000),dil+': "'+D.dolduK+'" yazmıyor');
      await r6.p.close();
      // başka türde hak ayrı sayılır
      const rk=await karsDene(ctx,B,D,'koz',q);
      K('C1',rk.sonuc&&rk.kalan===4,dil+': gıdada 5 dolunca kozmetikte hak ayrı sayılmadı (sonuç '+rk.sonuc+', kalan '+rk.kalan+'; 4 bekleniyordu)');
      await rk.p.close();
      // C7: hak dolduktan sonra yeni tarama bütün uyarılarıyla gösterilir
      const {p,errs}=await ac2(ctx,B+'ocr.html'+q);
      await p.getByRole('radio',{name:D.tur.gida}).click();
      await p.getByRole('button',{name:D.ornek}).click();
      K('C7',await sonucVar(p,D,15000),dil+': karşılaştırma hakkı dolduktan sonra örnek metin sonucu gösterilmedi');
      K('C7',!await gorunur(premiumPencere(p,D),600),dil+': örnek tarama satın alma ekranı açtı (güvenlik bilgisi kilitlendi)');
      await p.close();
      const e2=await ac2(ctx,B+'ocr.html'+q);
      const m=D.metinler.gida[0];
      K('C7',await tara(e2.p,D,'gida',m),dil+': elle yazılan metin sonuç vermedi (hak dolu)');
      K('C7',/Tartrazin|E102/i.test(await yerlesince(()=>e2.p.locator('body').innerText(),6000)),dil+': hak doluyken elle yazılan metinde uyarılı madde (E102) gösterilmedi');
      K('C7',!await gorunur(premiumPencere(e2.p,D),600),dil+': elle yazılan tarama satın alma ekranı açtı');
      K('C1',errs.length===0&&e2.errs.length===0,dil+': sayfa hatası: '+errs.concat(e2.errs).join(' | '));
      await e2.p.close();
    });
    await bolum('C2 '+dil,br,o,ok,async ctx=>{
      await tohumla(ctx,B,D,['gida','koz'],q);
      for(let n=1;n<=5;n++){
        const r=await gecmisDene(ctx,B,D,'gida',q,n);
        K('C2',r.satirSay>=2,dil+': '+n+'. açışta Son Okutulanlar listesi (adlar) görünmüyor (satır: '+r.satirSay+')');
        K('C2',r.sonuc,dil+': '+n+'. geçmiş açışta eski taramanın sonucu gösterilmedi (5 ücretsiz)');
        K('C2',!r.premium,dil+': '+n+'. geçmiş açışta satın alma ekranı açıldı');
        await r.p.close();
      }
      const r6=await gecmisDene(ctx,B,D,'gida',q,6);
      K('C2',r6.satirSay>=2,dil+': hak dolduktan sonra liste (adlar) görünmüyor (satır: '+r6.satirSay+')');
      K('C2',!r6.sonuc,dil+': 6. geçmiş açışta sonuç gösterildi');
      K('C2',r6.premium,dil+': 6. geçmiş açışta satın alma ekranı açılmadı');
      K('C2',await gorunur(r6.p.getByText(D.dolduG,{exact:true}),2000),dil+': "'+D.dolduG+'" yazmıyor');
      await r6.p.close();
      const rk=await gecmisDene(ctx,B,D,'koz',q,0);
      K('C2',rk.sonuc&&!rk.premium,dil+': gıdada 5 dolunca kozmetik geçmişi açılamadı (hak ayrı sayılmalı)');
      await rk.p.close();
      // yeni tarama her zaman sınırsız (C7)
      const {p}=await ac2(ctx,B+'ocr.html'+q);
      await p.getByRole('radio',{name:D.tur.gida}).click();
      await p.getByRole('button',{name:D.ornek}).click();
      K('C7',await sonucVar(p,D,15000),dil+': geçmiş hakkı dolduktan sonra yeni (örnek) tarama gösterilmedi');
      K('C2',!await gorunur(premiumPencere(p,D),600),dil+': yeni tarama geçmiş hakkı dolu diye satın alma ekranı açtı');
      await p.close();
    });
  }

  // ================= C3: gün değişince haklar yeniden 5 olur =================
  await bolum('C3',br,{...opt,timezoneId:'Europe/Istanbul'},ok,async ctx=>{
    const D=TR,q='?ornek=1&magaza=sahte';
    await ctx.clock.install({time:new Date('2026-12-18T21:00:00+03:00')});
    await tohumla(ctx,B,D,['gida'],q);
    for(let n=1;n<=5;n++){const r=await karsDene(ctx,B,D,'gida',q);await r.p.close()}
    for(let n=1;n<=5;n++){const r=await gecmisDene(ctx,B,D,'gida',q,n);await r.p.close()}
    const a=await karsDene(ctx,B,D,'gida',q);
    K('C3',!a.sonuc&&a.premium,'ön koşul: aynı gün 6. karşılaştırma engellenmedi (sonuç '+a.sonuc+', premium '+a.premium+')');
    await a.p.close();
    const ag=await gecmisDene(ctx,B,D,'gida',q,6);
    K('C3',!ag.sonuc&&ag.premium,'ön koşul: aynı gün 6. geçmiş açış engellenmedi');
    await ag.p.close();
    // gece yarısından önce hâlâ dolu
    await ctx.clock.setSystemTime(new Date('2026-12-18T23:55:00+03:00'));
    const b=await karsDene(ctx,B,D,'gida',q);
    K('C3',!b.sonuc&&b.premium,'gece yarısından önce (23:55) hak yeniden açıldı');
    await b.p.close();
    // yerel gece yarısı geçti
    await ctx.clock.setSystemTime(new Date('2026-12-19T00:05:00+03:00'));
    const c=await karsDene(ctx,B,D,'gida',q);
    K('C3',c.sonuc&&!c.premium,'gün değişince (00:05) karşılaştırma yeniden açılmadı (sonuç '+c.sonuc+', premium '+c.premium+')');
    K('C3',c.kalan===4,'gün değişince karşılaştırma hakkı yeniden 5 olmalıydı (ilkten sonra kalan 4), yazan: '+c.kalan);
    await c.p.close();
    const g=await gecmisDene(ctx,B,D,'gida',q,0);
    K('C3',g.sonuc&&!g.premium,'gün değişince geçmiş görüntüleme hakkı yeniden açılmadı (sonuç '+g.sonuc+', premium '+g.premium+')');
    await g.p.close();
  });

  // ================= C6: Premium açıkken sınır yok =================
  await bolum('C6',br,opt,ok,async ctx=>{
    const D=TR,q='?ornek=1&magaza=sahte';
    const {p:p0}=await ac2(ctx,B+'ocr.html'+q+'#profil');
    K('C6',await satinAl(p0,D),'sahte mağazada Premium satın alınamadı (ön koşul)');
    await p0.close();
    await tohumla(ctx,B,D,['gida'],q);
    for(let n=1;n<=7;n++){
      const r=await karsDene(ctx,B,D,'gida',q);
      K('C6',r.sonuc&&!r.premium,'Premium açıkken '+n+'. karşılaştırma çalışmadı (sonuç '+r.sonuc+', satın alma ekranı '+r.premium+')');
      K('C6',r.kalan===null,'Premium açıkken kalan hak satırı yazılıyor ('+r.kalan+')');
      await r.p.close();
    }
    for(let n=1;n<=7;n++){
      const r=await gecmisDene(ctx,B,D,'gida',q,n);
      K('C6',r.sonuc&&!r.premium,'Premium açıkken '+n+'. geçmiş açış çalışmadı (sonuç '+r.sonuc+', satın alma ekranı '+r.premium+')');
      await r.p.close();
    }
  });

  // ================= C4, C5: aile =================
  for(const D of [TR,EN]){
    await bolum('C4 '+D.kod,br,D===TR?opt:OPT_EN(opt),ok,async ctx=>{
      const A=D.aile,dil=D.kod;
      const {p,errs}=await ac2(ctx,B+'ocr.html?magaza=sahte#profil');
      p.on('dialog',d=>d.accept());
      K('C4',await gorunur(p.getByText(A.baslik,{exact:true}),5000),dil+': Profilim\'de "'+A.baslik+'" bölümü yok');
      const ben=p.getByRole('radio',{name:A.ben,exact:true});
      K('C4',await gorunur(ben,3000)&&await ben.isChecked().catch(()=>false),dil+': "'+A.ben+'" seçili profil olarak görünmüyor');
      const ekle=p.getByRole('button',{name:A.ekle});
      K('C4',await gorunur(ekle,3000),dil+': "'+A.ekle+'" düğmesi yok');
      // Premium değilken düğme satın alma ekranını açar
      await ekle.first().click();
      K('C4',await gorunur(premiumPencere(p,D),4000),dil+': Premium değilken "'+A.ekle+'" satın alma ekranını açmadı');
      K('C4',await p.getByLabel(A.ad,{exact:true}).count()===0,dil+': Premium değilken ad sorusu açıldı');
      if(dil==='tr'){
        // Premium'a geç, üyeleri ekle
        await premiumPencere(p,D).getByRole('button',{name:D.p.devam}).click();
        await p.waitForTimeout(900);
        // Ben'in seçimi: Yumurta
        const alerjen=async ad=>{
          const c=p.getByRole('checkbox',{name:ad,exact:true});
          if(!await gorunur(c,1200))await p.getByText(new RegExp('^'+A.alerjen)).first().click();
          return c;
        };
        await (await alerjen('Yumurta')).check();
        const uyeEkle=async ad=>{
          await p.getByRole('button',{name:A.ekle}).first().click();
          const k=p.getByLabel(A.ad,{exact:true});
          K('C4',await gorunur(k,3000),dil+': Premium\'da ad sorulmadı ("'+A.ad+'" kutusu yok)');
          await k.fill(ad);
          await p.getByRole('button',{name:A.ekleDugme,exact:true}).click();
          await p.waitForTimeout(500);
        };
        await uyeEkle('Ayşe');
        const ayse=p.getByRole('radio',{name:'Ayşe',exact:true});
        K('C4',await gorunur(ayse,3000),dil+': eklenen üye seçilebilir profil olarak görünmüyor');
        await ayse.click();
        await (await alerjen('Süt')).check();
        K('C4',!await (await alerjen('Yumurta')).isChecked(),dil+': Ben\'in "Yumurta" seçimi Ayşe profiline sızdı');
        await ben.click();
        K('C4',await (await alerjen('Yumurta')).isChecked(),dil+': Ayşe için seçim yapınca Ben\'in "Yumurta" seçimi değişti');
        K('C4',!await (await alerjen('Süt')).isChecked(),dil+': Ayşe\'nin "Süt" seçimi Ben\'e sızdı');
        await ayse.click();
        K('C4',await (await alerjen('Süt')).isChecked(),dil+': Ayşe\'nin "Süt" seçimi ayrı saklanmadı');
        // 4 üyeye kadar
        for(const ad of ['Can','Elif','Deniz'])await uyeEkle(ad);
        for(const ad of ['Ayşe','Can','Elif','Deniz'])
          K('C4',await gorunur(p.getByRole('radio',{name:ad,exact:true}),2000),dil+': "'+ad+'" üyesi görünmüyor');
        const e5=p.getByRole('button',{name:A.ekle});
        K('C4',await e5.count()===0||!await e5.first().isVisible()||await e5.first().isDisabled(),dil+': 4 üyeden sonra "'+A.ekle+'" görünür ve etkin');
        // Silme
        await p.getByRole('radio',{name:'Deniz',exact:true}).click();
        await p.getByRole('button',{name:A.sil,exact:true}).click();
        K('C4',await yokla(async()=>await p.getByRole('radio',{name:'Deniz',exact:true}).count()===0,3000),dil+': silinen üye ("Deniz") hâlâ listede');
        K('C4',await gorunur(p.getByRole('button',{name:A.ekle}),3000),dil+': üye silinince "'+A.ekle+'" yeniden görünmedi');
        // Kalıcılık: sayfa yeniden yüklenince üyeler ve seçimler duruyor
        await p.goto(B+'ocr.html?magaza=sahte#profil');await p.waitForLoadState('networkidle');
        K('C4',await gorunur(p.getByRole('radio',{name:'Ayşe',exact:true}),4000),dil+': yeniden yüklemede aile üyeleri kayboldu');
      }
      K('C4',errs.length===0,dil+': sayfa hatası: '+errs.join(' | '));
      await p.close();
    });
  }
  await bolum('C5',br,opt,ok,async ctx=>{
    const D=TR,A=D.aile,q='?magaza=sahte';
    const {p,errs}=await ac2(ctx,B+'ocr.html'+q+'#profil');
    K('C5',await satinAl(p,D),'Premium satın alınamadı (ön koşul)');
    await p.getByRole('button',{name:A.ekle}).first().click();
    await p.getByLabel(A.ad,{exact:true}).fill('Ayşe');
    await p.getByRole('button',{name:A.ekleDugme,exact:true}).click();
    await p.waitForTimeout(500);
    await p.getByRole('radio',{name:'Ayşe',exact:true}).click();
    const sut=p.getByRole('checkbox',{name:'Süt',exact:true});
    if(!await gorunur(sut,300))await p.getByText(new RegExp('^'+A.alerjen)).first().click();
    await sut.check();
    await p.waitForTimeout(400);
    // Ayşe profilinde süt içeren gıda
    await p.getByRole('link',{name:D.oku,exact:true}).click();
    await p.waitForLoadState('networkidle');
    await tara(p,D,'gida',D.sutMetni);
    K('C5',await gorunur(p.getByText(A.profilSatiri('Ayşe'),{exact:true}),5000),'seçili profil Ayşe iken sonuçta "Profil: Ayşe" yazmıyor');
    K('C5',await gorunur(p.getByText(D.sutUyari),3000),'Ayşe profilinde süt içeren gıdada Süt uyarısı çıkmadı');
    await p.close();
    // Ben profili: aynı metin, süt uyarısı yok, "Profil: ..." satırı yok
    const q2=await ac2(ctx,B+'ocr.html'+q+'#profil');
    await q2.p.getByRole('radio',{name:A.ben,exact:true}).click();
    await q2.p.getByRole('link',{name:D.oku,exact:true}).click();
    await q2.p.waitForLoadState('networkidle');
    await tara(q2.p,D,'gida',D.sutMetni);
    await q2.p.waitForTimeout(800);
    K('C5',!await gorunur(q2.p.getByText(D.sutUyari),1200),'Ben profilinde Ayşe\'nin süt uyarısı çıktı');
    K('C5',await q2.p.getByText(/^Profil: /).count()===0,'Ben seçiliyken sonuçta "Profil: ..." satırı yazıyor');
    K('C5',errs.length===0&&q2.errs.length===0,'sayfa hatası: '+errs.concat(q2.errs).join(' | '));
    await q2.p.close();
  });

  // ================= C5b: Premium bitince var olan üyeler kalır (yalnız YENİ üye eklemek Premium ister) =================
  await bolum('C5b',br,opt,ok,async ctx=>{
    const D=TR,A=D.aile,q='?magaza=sahte';
    const alerjen=async(p,ad)=>{
      const c=p.getByRole('checkbox',{name:ad,exact:true});
      if(!await gorunur(c,1200))await p.getByText(new RegExp('^'+A.alerjen)).first().click();
      return c;
    };
    const {p,errs}=await ac2(ctx,B+'ocr.html'+q+'#profil');
    K('C5b',await satinAl(p,D),'Premium satın alınamadı (ön koşul)');
    await (await alerjen(p,'Gluten içeren tahıllar')).check();
    await p.getByRole('button',{name:A.ekle}).first().click();
    await p.getByLabel(A.ad,{exact:true}).fill('Ayşe');
    await p.getByRole('button',{name:A.ekleDugme,exact:true}).click();
    const ayse=p.getByRole('radio',{name:'Ayşe',exact:true});
    K('C5b',await gorunur(ayse,3000),'Ayşe eklenemedi (ön koşul)');
    await ayse.click();
    await (await alerjen(p,'Süt')).check();
    await p.close();
    // Premium kaydı geçmiş bitişli aylık yapılır (bütün sonraki açılışlarda)
    await ctx.addInitScript(()=>{localStorage.setItem('premium',JSON.stringify({plan:'aylik',bitis:Date.now()-86400000}))});
    const r=await ac2(ctx,B+'ocr.html'+q+'#profil');
    K('C5b',await gorunur(r.p.getByRole('radio',{name:'Ayşe',exact:true}),5000),'Premium bitince Ayşe Profilim\'de görünmüyor');
    K('C5b',await r.p.getByText(D.p.acik).count()===0,'ön koşul: Premium hâlâ açık görünüyor (bitiş geçmişe alınamadı)');
    K('C5b',await r.p.getByRole('radio',{name:'Ayşe',exact:true}).isChecked().catch(()=>false),'Premium bitince Ayşe seçili kalmadı');
    K('C5b',await (await alerjen(r.p,'Süt')).isChecked(),'Premium bitince Ayşe\'nin Süt seçimi (düzenlenebilir) görünmüyor');
    // Ayşe profiliyle tarama
    await r.p.getByRole('link',{name:D.oku,exact:true}).click();
    await r.p.waitForLoadState('networkidle');
    await tara(r.p,D,'gida',D.sutMetni);
    K('C5b',await gorunur(r.p.getByText(A.profilSatiri('Ayşe'),{exact:true}),5000),'Premium bitince sonuçta "Profil: Ayşe" yazmıyor');
    K('C5b',await gorunur(r.p.getByText(D.sutUyari),3000),'Premium bitince Ayşe için kişisel süt uyarısı çıkmıyor');
    // Ben'e geç: Ben'in gluten seçimi duruyor, Ayşe'nin sütü Ben'e geçmemiş
    await r.p.getByRole('link',{name:D.profil,exact:true}).click();
    await r.p.getByRole('radio',{name:A.ben,exact:true}).click();
    K('C5b',await (await alerjen(r.p,'Gluten içeren tahıllar')).isChecked(),'Ben\'in gluten seçimi kayboldu');
    K('C5b',!await (await alerjen(r.p,'Süt')).isChecked(),'Ayşe\'nin Süt seçimi Ben\'e geçmiş');
    // (b) Premium yokken yeni üye eklemek satın alma ekranını açar
    await r.p.getByRole('button',{name:A.ekle}).first().click();
    K('C5b',await gorunur(premiumPencere(r.p,D),4000),'Premium yokken "'+A.ekle+'" satın alma ekranını açmadı');
    K('C5b',errs.length===0&&r.errs.length===0,'sayfa hatası: '+errs.concat(r.errs).join(' | '));
    await r.p.close();
  });
};
