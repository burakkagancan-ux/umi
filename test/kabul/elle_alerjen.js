// Kabul testi (kod incelemesi bulguları, 12.12.2026): profilde ELLE eklenen alerjen.
// Kullanıcının istediği davranış (değiştirmeden):
//  A) Profilde elle eklenen alerjen adı aksanlı/özel harf içerdiğinde de etikette bulunur. Bugün "jalapeño", "Käse",
//     "piña", "crème fraîche" elle eklenip etikette geçtiğinde bulunmuyor ("kivi", "açaí" bulunuyor). Ölçüt: bu adlardan
//     biri elle eklenmiş, Gıda modunda içinde aynı yazımla geçen bir içerik metni analiz edilince sonuç kartı "Seçtiğiniz
//     alerjen var" türünden kırmızı uyarı gösterir ve alerjen adını yazar; yazım büyük/küçük harf farkıyla da (KÄSE)
//     bulunur. Kontrol: metinde geçmeyen elle eklenmiş alerjen için "bulunamadı" der (bu bir onay değildir ilkesi).
//  B) Fotoğraftan okunan metinde "kırpma önerisi" (yalnız içerik listesini bırakan öneri) uygulanınca, profilde ELLE
//     eklenmiş bir alerjenin kırmızı uyarısı yeşile dönmemeli. İstenen: elle eklenen alerjeni atacak bir kırpma ya
//     önerilmez ya da önerinin "çıkacaklar" listesinde o alerjen adı görünür; her durumda kullanıcı sormadan kırmızı
//     uyarı kaybolmaz. Hangi yolun doğru olduğu bu testte seçilmez: ikisi de kabul edilir; "öneri uygulandı ve uyarı
//     sessizce yeşile döndü" reddedilir.
//  Her iki madde Türkçe ve İngilizce arayüzde.
//
// Kullanıcı yolu: Profilim › Alerjenler › "Listede yoksa kendiniz ekleyin" kutusuna ad yazılıp "Ekle"; Etiket Oku'ya dönülüp
// "Okunan Metin" bölümüne içerik yazılır (A) ya da "Galeriden" ile bir resim verilir (B). B'de Worker (inapp-ocr-…workers.dev)
// dış servistir: test/veri/foto_sentetik.json'daki gerçek Google Vision yanıtı taklit edilir; yalnızca üretici adresi
// satırındaki "Sütçü" sözcüğü "Kivi" yapılır (adres liste dışıdır; öneri o satırı atar). Durumlar ayrı bağlamlarda paralel koşar.
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const {ac,gorunur,yerlesince}=require('./_ortak.js');

const VERI=JSON.parse(fs.readFileSync(path.join(__dirname,'..','veri','foto_sentetik.json'),'utf8')).etiketler;
const TEK=VERI.find(k=>k.ad==='tek_sutun_cevreli__duz').vision;
// Adres satırındaki "Sütçü" → "Kivi" (metinde ve sözcük kutularında), böylece elle eklenen "kivi" yalnızca liste dışında geçer
const KIVILI=sozcuk=>({...TEK,text:TEK.text.replace('Sütçü',sozcuk),kutu:TEK.kutu.map(k=>k[0]==='Sütçü'?[sozcuk,...k.slice(1)]:k)});

const DIL={
  tr:{locale:'tr-TR',profil:'Profilim',oku:'Etiket Oku',gida:'Gıda',alerjen:'Alerjenler',ekle:'Ekle',yer:/Örn\. kivi/,
    metinBaslik:'Okunan Metin',metin:/Okunan metin burada görünür/,galeri:'Galeriden',tamam:/Okuma tamamlandı/,
    kirmizi:/Seçtiğiniz alerjen var/,yesil:/Seçtiğiniz alerjenler metinde bulunamadı/,onayDegil:/Bu bir onay değildir/,
    kart:'Yalnızca İçerik Listesi Okunsun mu?',dugme:'Yalnızca içerik listesini analiz et',cikacak:/sonuçtan çıkacaklar:/,
    liste:(ad)=>'İçindekiler: su, şeker, '+ad+', tuz.',liste0:'İçindekiler: su, şeker, tuz.',kontrol:'lateks',kivi:'kivi',kiviRe:/kivi|kiwi/i},
  en:{locale:'en-US',profil:'My Profile',oku:'Read Label',gida:'Food',alerjen:'Allergens',ekle:'Add',yer:/E\.g\. kiwi/,
    metinBaslik:'Text Read',metin:/text that was read appears here/i,galeri:'From gallery',tamam:/Reading complete/,
    kirmizi:/Contains (an )?allergen you selected/i,yesil:/allergens you selected were not found/i,onayDegil:/This is not (an )?approval/i,
    kart:/Read Only (the )?Ingredient List\?/,dugme:/Analy[sz]e only (the )?ingredient list/i,cikacak:/will leave|leave (the )?result/i,
    liste:(ad)=>'Ingredients: water, sugar, '+ad+', salt.',liste0:'Ingredients: water, sugar, salt.',kontrol:'latex',kivi:'kiwi',kiviRe:/kivi|kiwi/i},
};
const ADLAR=['jalapeño','Käse','piña','crème fraîche'];
// Her ad için büyük/küçük harf farkıyla bir yazım ("piña" için yalnız baş harf: Türkçe "I"/"ı" ayrımı bu işin konusu değil)
const FARKLI=ad=>ad==='piña'?'Piña':ad.toUpperCase();

// Verilen boyutta beyaz, gri tonlu PNG (yalnızca girdi; okunan metni Worker taklidi verir)
function png(w,h){
  const T=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;T[n]=c>>>0}
  const crc=b=>{let c=0xffffffff;for(const x of b)c=T[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0};
  const parca=(tur,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(tur),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([l,td,c])};
  const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=0;
  const ham=Buffer.alloc((w+1)*h,255);for(let y=0;y<h;y++)ham[y*(w+1)]=0;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),parca('IHDR',ih),parca('IDAT',zlib.deflateSync(ham)),parca('IEND',Buffer.alloc(0))]);
}

const govde=p=>p.locator('body').innerText();

// Profilim › Alerjenler: adları elle ekler; sonra Etiket Oku'ya (Gıda modu) döner
async function ekle(p,d,adlar,ok,ad){
  const prof=p.getByRole('link',{name:d.profil});
  if(!await gorunur(prof,5000)){ok(false,ad+': "'+d.profil+'" bağlantısı görünmüyor');return false}
  await prof.first().click();
  await p.getByText(d.alerjen,{exact:true}).first().click();
  const kutu=p.getByPlaceholder(d.yer);
  if(!await gorunur(kutu,5000)){ok(false,ad+': "Listede yoksa kendiniz ekleyin" kutusu görünmüyor');return false}
  for(const a of adlar){
    await kutu.first().fill(a);
    await p.getByRole('button',{name:d.ekle,exact:true}).click();
    ok(await gorunur(p.getByText(a),3000),ad+': "'+a+'" eklenince profilde görünmüyor');
  }
  await p.getByRole('link',{name:d.oku}).first().click();
  await p.getByRole('radio',{name:d.gida}).click();
  return true;
}

// Okunan Metin kutusuna yazar (kapalıysa bölümü açar)
async function yaz(p,d,metin){
  const kutu=p.getByPlaceholder(d.metin);
  if(!await gorunur(kutu,500))await p.getByText(d.metinBaslik,{exact:true}).first().click();
  await kutu.first().fill(metin);
}

// Beklenen durum ('kirmizi' ya da 'yesil') görünene dek yoklar: önceki sonuç ekranda bayat kalabileceğinden ilk görünen
// başlık yeterli sayılmaz. Süre dolarsa o anki durumu döner ('kirmizi' | 'yesil' | 'yok').
async function durum(p,d,hedef,ms){
  const son=Date.now()+(ms||8000);let t='',simdi='yok';
  for(;;){
    t=await govde(p);
    simdi=d.kirmizi.test(t)?'kirmizi':d.yesil.test(t)?'yesil':'yok';
    if(simdi===hedef||Date.now()>son)return {durum:simdi,t};
    await new Promise(r=>setTimeout(r,200));
  }
}
// Kırmızı başlıktan sonraki yaklaşık 300 karakter (alerjen satırları)
const kirmiziBlok=(t,d)=>{const m=t.match(d.kirmizi);return m?t.slice(m.index,m.index+300):''};

// A) Elle eklenen aksanlı alerjen etikette bulunur
async function a(br,B,opt,ok,dil,ad){
  const d=DIL[dil],etiket='A '+dil+' '+ad;
  const ctx=await br.newContext({...opt,locale:d.locale});
  try{
    const {p,errs}=await ac(ctx,B+'ocr.html');
    // kontrol alerjeni (metinde hiç geçmez) da eklenir: listede yazmamalı
    if(!await ekle(p,d,[ad,d.kontrol],ok,etiket))return;
    for(const yazim of [ad,FARKLI(ad)]){
      // önce metinsiz sonuç ("bulunamadı"); önceki yazımın kırmızı uyarısı bayat kalıp yanlış geçirmesin
      await yaz(p,d,d.liste0);
      ok((await durum(p,d,'yesil')).durum==='yesil',etiket+': ön koşul: metinde geçmeyen alerjen için yeşil "bulunamadı" sonucu gelmedi');
      await yaz(p,d,d.liste(yazim));
      const r=await durum(p,d,'kirmizi');
      ok(r.durum==='kirmizi',etiket+': metinde "'+yazim+'" geçiyor ama kırmızı "alerjen var" uyarısı çıkmadı (durum: '+r.durum+')');
      if(r.durum==='kirmizi'){
        const blok=kirmiziBlok(r.t,d).toLowerCase().replace(/\n/g,' | ');
        ok(blok.includes(ad.toLowerCase()),etiket+': kırmızı uyarı alerjen adını ("'+ad+'") yazmıyor (yazım "'+yazim+'"): '+blok);
        ok(!blok.includes(d.kontrol),etiket+': metinde geçmeyen "'+d.kontrol+'" alerjeni bulunmuş gibi yazılmış: '+blok);
      }
    }
    // kontrol: metinde hiç geçmeyen alerjen için "bulunamadı"
    await yaz(p,d,d.liste0);
    const y=await durum(p,d,'yesil');
    ok(y.durum==='yesil',etiket+': metinde geçmeyen alerjen için "bulunamadı" demedi (durum: '+y.durum+')');
    ok(d.onayDegil.test(y.t),etiket+': "Bu bir onay değildir" notu yok');
    ok(errs.length===0,etiket+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

// B) Kırpma önerisi elle eklenen alerjenin kırmızı uyarısını sessizce yeşile çevirmez
async function sayfaFoto(ctx,B,yanit){
  const {p,errs}=await ac(ctx,B+'ocr.html');
  const istekler=[];
  await p.route(/inapp-ocr-[^/]*\.workers\.dev/,r=>{
    const q=r.request();let g=null;
    if(q.method()==='POST'){try{g=JSON.parse(q.postData()||'')}catch(e){}}
    if(g&&typeof g.image==='string'){istekler.push(g);return r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(yanit)})}
    return r.abort();
  });
  return {p,errs,istekler};
}
async function yukle(p,d,boyut){
  await p.getByLabel(d.galeri,{exact:true}).setInputFiles({name:'etiket.png',mimeType:'image/png',buffer:png(boyut[0],boyut[1])});
  await gorunur(p.getByText(d.tamam),25000);
}

async function b(br,B,opt,ok,dil,profilli){
  const d=DIL[dil],etiket='B '+dil+(profilli?'':' (profilsiz kontrol)');
  const ctx=await br.newContext({...opt,locale:d.locale});
  try{
    const {p,errs,istekler}=await sayfaFoto(ctx,B,KIVILI(d.kivi[0].toUpperCase()+d.kivi.slice(1)));
    if(profilli&&!await ekle(p,d,[d.kivi],ok,etiket))return;
    await yukle(p,d,TEK.boyut);
    ok(istekler.length===1,etiket+': Worker\'a '+istekler.length+' okuma isteği gitti (1 bekleniyordu)');
    const kartBul=()=>gorunur(p.getByText(d.kart,{exact:typeof d.kart==='string'}),15000);   // yük altında kart geç gelebilir: "çıkmadı" kararı uzun beklemeyle verilir
    if(!profilli){
      const kart=await kartBul();
      // Kontrol: alerjensiz profilde öneri kartı normalde çıkar (yoksa B testi boşa geçerdi)
      ok(kart,etiket+': ön koşul: öneri kartı çıkmadı; test verisi öneriyi tetiklemiyor');
      ok(errs.length===0,etiket+': sayfa hatası: '+errs.join(' | '));
      return;
    }
    const once=await durum(p,d,'kirmizi');
    ok(once.durum==='kirmizi',etiket+': ön koşul: tam metinde (adreste "'+d.kivi+'") kırmızı uyarı çıkmadı (durum: '+once.durum+')');
    const kart=await kartBul();
    if(!kart){
      // Kabul edilen yol 1: öneri çıkmadı; kırmızı uyarı yerinde kalmalı
      await p.waitForTimeout(1500);
      const t=await yerlesince(()=>govde(p),4000);
      ok(d.kirmizi.test(t),etiket+': öneri çıkmadı ama kırmızı uyarı kayboldu');
      ok(errs.length===0,etiket+': sayfa hatası: '+errs.join(' | '));
      return;
    }
    // Kabul edilen yol 2: öneri çıktı; "çıkacaklar" satırı elle eklenen alerjeni adıyla sayar
    let cikacak='';
    if(await gorunur(p.getByText(d.cikacak),5000))cikacak=await p.getByText(d.cikacak).first().innerText();
    const listede=d.kiviRe.test(cikacak);
    ok(listede,etiket+': öneri kivi\'nin geçtiği kısmı atıyor ama "çıkacaklar" satırında "'+d.kivi+'" yok: "'+cikacak+'"');
    const dugme=p.getByRole('button',{name:d.dugme});
    if(await gorunur(dugme,3000)){
      await dugme.click();
      const son=await yerlesince(()=>govde(p),6000);
      const kirmiziKaldi=d.kirmizi.test(son),yesilOldu=d.yesil.test(son);
      // Reddedilen sonuç: öneri uygulandı, uyarı yeşile döndü ve kullanıcıya adı söylenmedi
      ok(!(yesilOldu&&!listede),etiket+': öneri uygulandı ve kırmızı uyarı sessizce yeşile döndü (çıkacaklar: "'+cikacak+'")');
      ok(kirmiziKaldi||listede,etiket+': öneri uygulandıktan sonra kırmızı uyarı kayboldu ve nedeni yazılmadı');
    }else ok(false,etiket+': kartta "'+dugme+'" düğmesi yok');
    ok(errs.length===0,etiket+': sayfa hatası: '+errs.join(' | '));
  }finally{await ctx.close()}
}

module.exports=async({br,B,opt,ok})=>{
  const isler=[];
  for(const dil of ['tr','en']){
    for(const ad of ADLAR)isler.push(a(br,B,opt,ok,dil,ad));
    isler.push(b(br,B,opt,ok,dil,true));
  }
  isler.push(b(br,B,opt,ok,'tr',false));
  await Promise.all(isler);
};
