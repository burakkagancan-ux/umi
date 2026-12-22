// Arayüz testi, 18. grup: besin tablosu fotoğrafı ile elle düzeltmenin ve süren barkod aramasının etkileşimi (22.12.2026, beşinci bağımsız inceleme).
// Beklenen değerler kural cümlelerinden yazıldı (her bölümün başında). Yalnız davranışa bakılır (ekran, kutu, ağ günlüğü); kurulum koken_ortak.js.
// KOKEN_DURUM süzgeci burada da geçerlidir. Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const O=require('./koken_ortak.js');
const {KOD,IC,BASKA,COK,tablo,oku,FOTOLAR,SORU,IZIN,ek}=O;
const URUNSORU=/Bu ürünün içeriğini başka kullanıcılar için kaydedelim mi\?/,TABLOSORU=/Bu ürünün besin tablosunu başka kullanıcılar için kaydedelim mi\?/;
const OKUNAMADI=/okunamadı/i,IPUCU=/tablonun fotoğrafını da ekleyin/;

module.exports=async a=>{
  const {ok}=a,{suzgecDenetle,durum,kutu,gorulur,nodeda,yazili,giden,dilim,kcal,kart,cizim,gir,duzelt,okunan,icerik,tabloDugme,tabloEkle,formKaydet,kaydet,kayitAcUI,kapali,acik}=O.kur(a);
  const asili=x=>({...x,asili:true}),bekliyor=(p,ad)=>p.waitForFunction(ad=>!!window.__birak[ad],ad),birak=(p,ad)=>p.evaluate(ad=>window.__birak[ad](),ad);
  const bekleten=()=>{let b;const s=new Promise(r=>{b=r});return [s,b]};
  const fotoIlk=async(p,m)=>{await p.evaluate(()=>fotoIste('foto'));await okunan(p,m||'palm')};   // barkodsuz içerik fotoğrafı
  const kez=(s,x)=>s.split(x).length-1;
  // Eşleştirme adımları; barkod araması o.urunBekle ile asılı kalır
  const eslestirBasla=async p=>{await p.click('#sonuc .beslestir button');await p.locator('form.belle input').fill(KOD);
    await Promise.all([p.waitForRequest(r=>/\/urun\//.test(r.url())),p.locator('form.belle button').click()])};
  const yanitla=(p,b)=>Promise.all([p.waitForResponse(r=>/\/urun\//.test(r.url())),b()]);
  // İçerik gövdeleri tablosuz (soru varsa önce "Kaydet"); tablo ayrı gider
  const tablosuz=(w,m)=>{const g=w.gov.filter(x=>x.yol==='/urun'&&/kcal|Besin değerleri/i.test(x.govde.metin||''));ok(!g.length,m('içerik katkısının metni tabloyu da taşıyor: '+(g[0]?g[0].govde.metin.slice(0,160):'')))};
  const tabloGitti=async(w,m,k)=>ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===k)),m('tablo ('+k+') katkıya gitmedi: '+JSON.stringify(giden(w).map(x=>[x.yol,kcal(x)]))));
  // Doğrulanmış içerik okundu; tercih "her zaman"sa o anda kendisi gider: sonrası ayrı izlenir
  const ilkIcerik=async(p,m,w,izin)=>{await icerik(p,'palm',w);if(izin){ok(await nodeda(()=>giden(w,'/urun').length===1),m('ön koşul: doğrulanmış içerik gitmedi'));dilim(w)}};
  // Katkı açık: tercih yoksa içerik (tablosuz) ve tablo soruyla, "her zaman"sa (içerik gitmişti) tablo kendiliğinden gider
  const acikTablo=async(p,m,w,izin,k)=>{if(!izin&&!await acik(p,m,w,izin))return;await tabloGitti(w,m,k);tablosuz(w,m)};
  const formda=(p,k)=>gorulur(p,x=>{const i=document.querySelector('.bform input[data-alan=kcal]');return !!i&&i.value===x},String(k),4000);

  // T1. Tablo fotoğrafı ekrandaki ürün için istenir: istek sürerken sonuçlanan barkod araması ekrandaki ürünü değiştirmez. İkiz: istek yokken değiştirir
  for(const istek of [true,false]){const [s,b]=bekleten();await durum('T1 süren arama'+(istek?'':', istek yok'),{urun:{bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin:BASKA},urunBekle:s,kopru:{tara:[FOTOLAR[0],asili(FOTOLAR[1])],metinOku:[oku(IC,.95),oku(tablo(450),.95)]}},async(p,m)=>{
    await fotoIlk(p);await Promise.all([p.waitForRequest(r=>/\/urun\//.test(r.url())),p.evaluate(k=>{barkodIsle(k)},KOD)]);
    ok(await gorulur(p,()=>/aranıyor/.test(ST.textContent)),m('ön koşul: "aranıyor" yazısı yok'));ok(/palm/.test(await kutu(p)),m('ön koşul: ekrandaki ürün aramada kalktı'));
    if(istek){await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'tara')}
    await yanitla(p,b);
    const geldi=await gorulur(p,()=>/fındık/.test(document.getElementById('metin').value),null,istek?1500:8000);
    if(!istek)return ok(geldi,m('bulunan ürün gösterilmedi'));
    ok(!geldi,m('arama sonucu ekrandaki ürünün yerine geçti'));await birak(p,'tara');ok(await gorulur(p,()=>/450 kcal/.test(document.getElementById('metin').value)),m('tablo eklenmedi'));
    const k=await kutu(p);ok(k===IC+'\n\n'+tablo(450),m('kutu ürünün içeriği + tablo değil: '+k.slice(0,90)));
    ok(!/fındık/i.test(await p.textContent('#sonuc'))&&!await p.locator('#sonuc .bkaynak .t').count(),m('öteki ürünün kartı ekranda'));
    ok(!/aranıyor/.test(await p.evaluate(()=>ST.textContent)),m('durum satırında "aranıyor" kaldı'));
  })}
  // T2. Aynı tablo fotoğrafının yeniden okuması (çerçeve) yalnız o fotoğrafın eklediği tablonun yerine geçer; içerikteki elle düzeltme silinmez
  await durum('T2a düzeltme silinmez',{kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);await duzelt(p,'palm yağı','palmm yağı, badem');ok(await yazili(p,/badem/i),m('ön koşul: eklenen badem sonuçta yok'));
    await p.click('#cropreset');await okunan(p,'451 kcal');const k=await kutu(p);
    ok(/palmm/.test(k),m('elle düzeltme silindi'));ok(!/450 kcal/.test(k)&&kez(k,'451 kcal')===1,m('eski tablo kaldı ya da yeni tablo bir kez değil: '+k.slice(-200)));
    ok(await yazili(p,/badem/i,1500),m('elle eklenen bademin uyarısı kalktı'));
  });
  await durum('T2b ilk okuma boş',{google:[''],kopru:{metinOku:[oku(IC,.95),oku('',0),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloDugme(p,'Tablonun fotoğrafını çek');ok(await gorulur(p,([s,f])=>new RegExp(s,f).test(ST.textContent),[OKUNAMADI.source,OKUNAMADI.flags]),m('ön koşul: boş okuma bildirilmedi'));
    await duzelt(p,'palm','palmm');await p.click('#cropreset');await okunan(p,'451 kcal');const k=await kutu(p);ok(/palmm/.test(k),m('elle düzeltme silindi'));ok(kez(k,'451 kcal')===1,m('tablo bir kez eklenmedi'));
  });
  // İçerik katkısının metni tablosuzdur: tablo eklendikten sonra içerik düzeltilince de, tablo yeniden okununca da (d3: hepsi doğrulanmış, açık)
  for(const yeniden of [false,true])for(const izin of IZIN)await durum((yeniden?'T2d3 düzeltme ve yeniden okuma':'T2c düzeltme')+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);await duzelt(p,'palm','palmm');
    if(yeniden){await p.click('#cropreset');await okunan(p,'451 kcal');ok(/palmm/.test(await kutu(p)),m('elle düzeltme silindi'))}
    if(!await acik(p,m,w,izin))return;tablosuz(w,m);
    if(!izin)ok(/palmm/.test(giden(w,'/urun')[0].govde.metin),m('giden içerik düzeltilmiş metin değil'));   // "her zaman kaydet": içerik düzeltmeden önce gitti
    await tabloGitti(w,m,yeniden?451:450);
  });

  suzgecDenetle();
};
