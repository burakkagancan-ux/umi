// Arayüz testi, 18. grup: eklenen besin tablosunun metinle ve katkıyla bağı (22.12.2026, yedinci bağımsız inceleme; R1–R6).
// Beklenen değerler kural cümlelerinden yazıldı (her bölümün başında). Yalnız davranışa bakılır (ekran, kutu, ağ günlüğü); kurulum koken_ortak.js.
// KOKEN_DURUM süzgeci burada da geçerlidir. Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const O=require('./koken_ortak.js');
const {KOD,IC,tablo,oku,SORU,IZIN,ek}=O;
const IC2='İçindekiler: Buğday unu, şeker, palm yağı, emülgatör (E322).';   // R3'ün içeriği: tabloda geçen sözcüklerden yalnız "yağ" var
const EK='Kampanya kodu Zortbulus hediye çekilişi';   // tablo olarak ayrıştırılamayan okuma
const UYGUNSUZ='ABC GIDA SAN. TİC. A.Ş.\nSerin yerde saklayınız\nMüşteri hattı\nParti no\nÜretim yeri\nİçindekiler: palm yağı';   // özeti var, katkıya uygun içerik listesi değil
const TABLOSORU=/Bu ürünün besin tablosunu başka kullanıcılar için kaydedelim mi\?/;
const UYGUNDEGIL=/içerik listesine benzemiyor/,EKLENDI=new RegExp('Besin tablosu barkodla \\('+KOD+'\\) kaydedildi');

module.exports=async a=>{
  const {ok}=a,{suzgecDenetle,durum,kutu,gorulur,nodeda,yazili,giden,dilim,kcal,kart,cizim,gir,duzelt,icerik,okunan,sonuc,tabloDugme,tabloEkle,formKaydet,acik}=O.kur(a);
  const asili=x=>({...x,asili:true}),bekliyor=(p,ad)=>p.waitForFunction(ad=>!!window.__birak[ad],ad),birak=(p,ad)=>p.evaluate(ad=>window.__birak[ad](),ad);
  const cevir=async(p,f)=>{const o=await kutu(p),k=f(o);if(k===o)throw new Error('ön koşul: metin değişmedi');await cizim(p,()=>gir(p,k));return k};
  const formda=(p,k)=>gorulur(p,x=>{const i=document.querySelector('.bform input[data-alan=kcal]');return !!i&&i.value===x},String(k),4000);
  // Donuk saat: yazma beklemesinin ne zaman dolduğu testin elinde. Donukken waitForFunction ilerlemez, yokla kullanılır
  const dondur=async p=>{const t0=await p.evaluate(()=>Date.now());await p.clock.install({time:t0});await p.clock.pauseAt(t0+60000)};
  const doldur=async p=>{await p.clock.runFor(700);await p.clock.resume()};
  const yokla=async(p,f,a,ms)=>{const son=Date.now()+(ms||8000);do{if(await p.evaluate(f,a))return true;await new Promise(r=>setTimeout(r,40))}while(Date.now()<son);return false};
  const yaz=(p,x,y)=>p.evaluate(([x,y])=>{const e=document.getElementById('metin');if(!e.value.includes(x))throw new Error('ön koşul: '+x+' kutuda yok');e.value=e.value.replace(x,y);e.dispatchEvent(new InputEvent('input',{inputType:'insertText'}))},[x,y]);
  const tekrarVar=()=>[...document.querySelectorAll('#sonuc .bkaynak button')].some(b=>b.textContent==='Yeniden dene');
  const yazan=([s,f])=>new RegExp(s,f).test(document.getElementById('sonuc').textContent),R=re=>[re.source,re.flags];

  // R1. İçerik katkısının metni, tablo kısmının harfleri tablonunkiyle aynı kaldıkça tablosuzdur (rakam, noktalama, boşluk değişebilir); düzeltme
  // sırasında araya giren çizimler bunu bozmaz. d ikizi: tablo kısmına yazılmış harf kaldıysa metin kutunun tamamıdır, yazılan katkıdan düşmez
  for(const [ad,adimlar,tam] of [['a duraksayarak düzeltme',[k=>k.replace(/0,5 g$/,''),k=>k+'0,7 g']],['b harf yazılıp geri silindi',[k=>k.replace('Yağ 20 g','Yağx 20 g'),k=>k.replace('Yağx 20 g','Yağ 20 g')]],
    ['c küçüktür işareti',[k=>k.replace('Tuz 0,5 g','Tuz <0,5 g')]],['c yüzde işareti',[k=>k.replace('Tuz 0,5 g','Tuz %0,5 g')]],['d ikiz harf kaldı',[k=>k.replace('Yağ 20 g','Yağx 20 g')],true]])
    await durum('R1'+ad,{kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
      await icerik(p,'palm',w);await tabloEkle(p,450);const ilk=await kutu(p);let k=ilk;for(const f of adimlar)k=await cevir(p,f);
      if(/^b/.test(ad))ok(k===ilk,m('ön koşul: kutu ilk haline dönmedi'));
      if(!await acik(p,m,w,''))return;const g=giden(w,'/urun')[0].govde.metin.trim();
      ok(g===(tam?k.trim():IC),m('/urun metni '+(tam?'kutunun tamamı':'yalnız içerik')+' değil: '+g.slice(0,160)));
    });

  // R2. İçerik katkısının metni tablo fotoğraflarının metnini taşımaz: ikinci tablonun sonu silinip aynı fotoğraf yeniden okununca da
  for(const izin of IZIN)await durum('R2 iki tablo, ikincisi kısmen silindi'+ek(izin),{izin,kopru:{metinOku:[oku(IC,.95),oku(EK,.95),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloDugme(p,'Tablonun fotoğrafını çek');await okunan(p,'Zortbulus');await tabloEkle(p,450);
    ok(await kutu(p)===[IC,EK,tablo(450)].join('\n\n'),m('ön koşul: kutu içerik + ek + tablo değil'));
    await cevir(p,k=>k.replace(', Protein 6 g, Tuz 0,5 g',''));await cizim(p,()=>p.click('#cropreset'));await okunan(p,'451 kcal');
    if(!await acik(p,m,w,izin))return;ok(await nodeda(()=>giden(w,'/besin').some(x=>kcal(x)===451)),m('tablo (451) gitmedi'));
    const g=giden(w,'/urun').map(x=>x.govde.metin);ok(g.every(x=>x===IC),m('/urun metni yalnız içerik değil: '+JSON.stringify(g).slice(0,200)));
  });

  // R3. Tablo kısmı yalnız, sözcükleriyle o tablonun baş ya da son kısmıysa (sonu ya da başı silinmiş, sayıları düzeltilmiş) yeni okumayla
  // değişir. Geri kalan her durumda kutu değişmez, okunan değerler formda gelir
  for(const [ad,yap,form] of [['a yerine "Yağ" yazıldı',k=>k.replace(tablo(450),'Yağ'),true],['b yerine "Tuz" yazıldı',k=>k.replace(tablo(450),'Tuz'),true],
    ['c ikiz tablonun başı silindi',k=>k.replace('Besin değerleri 100 g için: Enerji 450 kcal, ',''),false],['d tablonun ortası silindi',k=>k.replace('Doymuş yağ 8 g, ',''),true]])
    await durum('R3'+ad,{kopru:{metinOku:[oku(IC2,.95),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
      await icerik(p,'palm',w);await tabloEkle(p,450);const k=await cevir(p,yap);
      if(form){await p.click('#cropreset');ok(await formda(p,451),m('okunan değerler formda gelmedi'));const y=await kutu(p);return ok(y===k,m('kutu değişti: '+JSON.stringify(y.slice(IC2.length,IC2.length+140))))}
      await cizim(p,()=>p.click('#cropreset'));const y=await kutu(p);ok(y===IC2+'\n\n'+tablo(451),m('kutu içerik + yeni tablo değil: '+y.slice(0,200)));
      ok(await p.evaluate(()=>document.getElementById('sheet').hidden),m('form açıldı'));
    });

  // R4. Yazma beklemesi dolunca sonuç yeniden çizilmez, yalnız ertelenen katkı sorusu kurulur: o arada gelen kart, not ve formun döneceği düğme yerinde kalır
  // Ortak adım: tablo fotoğrafı istendi, okuması asılı; kutuda tek harf değişti, 600 ms dolmadan okuma bitti
  const yazarkenTablo=async(p,x,y,dugme)=>{await tabloDugme(p,dugme||'Tablonun fotoğrafını çek');await bekliyor(p,'metinOku');await dondur(p);await yaz(p,x,y);await birak(p,'metinOku')};
  await durum('R4a gidemeyen tablonun kartı',{izin:'evet',besin:[503],kopru:{metinOku:[oku(UYGUNSUZ,.95),asili(oku(tablo(450),.95))]}},async(p,m,w)=>{
    await icerik(p,'palm',w);ok(await yazili(p,UYGUNDEGIL)&&!giden(w).length,m('ön koşul: içerik "uygun değil" sayılmadı'));
    await yazarkenTablo(p,'hattı','hatti');ok(await yokla(p,tekrarVar),m('ön koşul: "Yeniden dene" kartı çıkmadı'));
    await doldur(p);ok(!await gorulur(p,()=>![...document.querySelectorAll('#sonuc .bkaynak button')].some(b=>b.textContent==='Yeniden dene'),null,800),m('bekleme dolunca "Yeniden dene" kartı kayboldu'));
  });
  await durum('R4b tablo eklendi notu',{kopru:{metinOku:[oku(IC,.95),asili(oku(tablo(450),.95))]}},async(p,m,w)=>{
    await icerik(p,'palm',w);if(!await acik(p,m,w,''))return;await p.waitForSelector('#sonuc .tesekkur');
    await yazarkenTablo(p,'palm','palmm');ok(await yokla(p,yazan,R(EKLENDI)),m('ön koşul: tablo kaydedildi notu çıkmadı'));
    await doldur(p);ok(!await gorulur(p,([s,f])=>!new RegExp(s,f).test(document.getElementById('sonuc').textContent),R(EKLENDI),800),m('bekleme dolunca "tablo kaydedildi" notu kayboldu'));
  });
  for(const yol of ['×','Escape'])await durum('R4c odak, '+yol,{kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95),asili(oku(tablo(451),.95))]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);await yazarkenTablo(p,'palm','palmm','Tablonun fotoğrafını yeniden çek');
    ok(await yokla(p,()=>{const i=document.querySelector('.bform input[data-alan=kcal]');return !!i&&i.value==='451'}),m('ön koşul: değerler formda gelmedi'));
    await doldur(p);if(yol==='×')await p.click('#sheet-x');else await p.keyboard.press('Escape');await p.waitForFunction(()=>document.getElementById('sheet').hidden);
    const o=await p.evaluate(()=>{const e=document.activeElement;return {kartta:!!e.closest('#sonuc .res.besin')&&e.tagName==='BUTTON',ne:e.tagName+' '+(e.textContent||'').slice(0,40)}});ok(o.kartta,m('odak besin kartındaki düğmede değil: '+(/^BODY/.test(o.ne)?'BODY':o.ne)));
  });
  // e: bekleme sürerken hem tablo okundu hem ad araması yanıtlandı: bekleme dolunca "eşleştirildi" notu sonuçta, içerik sorusu tek
  {let b;const s=new Promise(r=>{b=r});await durum('R4e ikiz yazarken tablo ve eşleştirme yanıtı',{urunBekle:s,kopru:{metinOku:[oku(IC,.95),asili(oku(tablo(450),.95))]}},async(p,m,w)=>{
    await p.evaluate(()=>fotoIste('foto'));await okunan(p,'palm');await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'metinOku');
    await p.click('#sonuc .beslestir button');await p.locator('form.belle input').fill(KOD);await Promise.all([p.waitForRequest(r=>/\/urun\//.test(r.url())),p.locator('form.belle button').click()]);
    await dondur(p);await yaz(p,'palm','palmm');await birak(p,'metinOku');ok(await yokla(p,()=>/450 kcal/.test(document.getElementById('metin').value)),m('ön koşul: tablo kutuya eklenmedi'));
    await Promise.all([p.waitForResponse(r=>/\/urun\//.test(r.url())),b()]);ok(await yokla(p,()=>/eşleştirildi/.test(ST.textContent)),m('ön koşul: eşleştirme yanıtı işlenmedi'));await doldur(p);
    ok(await yazili(p,/barkoduyla eşleştirildi/),m('"eşleştirildi" notu sonuçta yok'));ok(await yazili(p,SORU),m('içerik sorusu kurulmadı'));
    const n=await p.evaluate(([s,f])=>[...document.querySelectorAll('#sonuc .bkaynak')].filter(e=>new RegExp(s,f).test(e.textContent)).length,R(SORU));ok(n===1,m('katkı sorusu '+n+' tane'));
  })}

  // R5. "Yeniden dene" ekranda olmayan tabloyu yollamaz: ekrandaki tablo gidemeyen gövdedeki değilse istek gitmez, kart kalkar. Tercih Profilim'deki
  // seçimden değiştirilir. b ikizi: tablo aynıysa aynı gövde yeniden gider
  for(const degisti of [true,false])await durum('R5'+(degisti?'a tablo değişti':'b ikiz tablo aynı'),{izin:'evet',besin:[503,200],urun:{bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin:IC},kopru:{metinOku:[oku(tablo(450),.95)]}},async(p,m,w)=>{
    w.okuma++;await p.evaluate(k=>barkodIsle(k),KOD);await okunan(p,'palm');await tabloEkle(p,450);
    ok(await gorulur(p,tekrarVar),m('ön koşul: "Yeniden dene" kartı çıkmadı'));ok(giden(w,'/besin').length===1&&kcal(giden(w,'/besin')[0])===450,m('ön koşul: tablo bir kez gitmedi'));const ilk=JSON.stringify(giden(w,'/besin')[0].govde);dilim(w);
    if(degisti){
      await p.evaluate(()=>{location.hash='#profil'});await p.getByRole('combobox',{name:'Barkodlu Ürün Katkısı',exact:true}).selectOption({label:'Kaydetme'});
      await p.goBack();await sonuc(p);
      await tabloDugme(p,'Değerleri kontrol et ve düzelt');await p.locator('.bform input[data-alan=kcal]').fill('460');await formKaydet(p,460);
    }
    const y=kart(p,'Yeniden dene');if(!degisti||await y.count())await y.first().click();
    if(degisti){ok(!await nodeda(()=>giden(w).length>0,1200),m('ekranda olmayan tablo gitti: '+JSON.stringify(giden(w).map(x=>[x.yol,kcal(x)]))));ok(!await p.locator('#sonuc .gonder').count(),m('kart kalkmadı'));return}
    ok(await nodeda(()=>giden(w,'/besin').length===1),m('tablo yeniden gitmedi'));ok(giden(w).every(x=>JSON.stringify(x.govde)===ilk),m('aynı gövde gitmedi'));
  });

  // R6. Gidemeyen tablonun kartı, içeriği "uygun değil" olan üründe metin yeniden düzeltilince de yerinde kalır
  await durum('R6 uygun olmayan içerik düzeltildi',{izin:'evet',besin:[503],kopru:{metinOku:[oku(UYGUNSUZ,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);ok(await yazili(p,UYGUNDEGIL)&&!giden(w).length,m('ön koşul: içerik "uygun değil" sayılmadı'));await tabloEkle(p,450);
    ok(await gorulur(p,tekrarVar),m('ön koşul: "Yeniden dene" kartı çıkmadı'));await duzelt(p,'hattı','hatti');
    ok(await gorulur(p,tekrarVar,null,1000),m('düzeltmeden sonra "Yeniden dene" kartı kayboldu'));ok(giden(w,'/besin').length===1,m('tablo kendiliğinden yeniden gitti'));
  });

  // E1. İlk tablo fotoğrafının metni kutudan silinince de içerik katkısının metni tablosuzdur. İkiz: o metinden yalnız bir sözcük silindiyse
  // (harfleri değişti) kalanı içerik sayılır, sondaki tablo yine girmez
  for(const [ad,yap,bekle] of [['silindi',k=>k.replace('\n\n'+EK,''),IC],['ikiz bir sözcüğü silindi',k=>k.replace(' hediye',''),IC+'\n\n'+EK.replace(' hediye','')]])
    await durum('E1 ilk tablonun metni, '+ad,{kopru:{metinOku:[oku(IC,.95),oku(EK,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
      await icerik(p,'palm',w);await tabloDugme(p,'Tablonun fotoğrafını çek');await okunan(p,'Zortbulus');await tabloEkle(p,450);
      const k=await cevir(p,yap);ok(k===bekle+'\n\n'+tablo(450),m('ön koşul: kutu beklenen değil: '+k.slice(0,160)));
      if(await acik(p,m,w,'')){const g=giden(w,'/urun')[0].govde.metin;ok(g===bekle,m('/urun metni beklenen değil: '+g.slice(0,200)))}
    });

  // E2. Barkodla bulunan üründe yazarken okunan tablonun sorusu bekleme dolunca kurulur; kaynak kartı ikinci kez eklenmez, sonuç yeniden çizilmez
  await durum('E2 bulunan üründe yazarken tablo',{urun:{bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin:IC},kopru:{metinOku:[asili(oku(tablo(450),.95))]}},async(p,m,w)=>{
    w.okuma++;await p.evaluate(k=>barkodIsle(k),KOD);await okunan(p,'palm');
    await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'metinOku');await dondur(p);await yaz(p,'palm','palmm');await yaz(p,'palmm','palm');await birak(p,'metinOku');
    ok(await yokla(p,()=>/450 kcal/.test(document.getElementById('metin').value)&&!!document.querySelector('#sonuc .res.besin')),m('ön koşul: tablo kutuya eklenmedi'));
    ok(!await yokla(p,yazan,R(SORU),800),m('bekleme dolmadan soru çizildi'));await p.evaluate(()=>{window.__bk=document.querySelector('#sonuc .res.besin')});await doldur(p);
    ok(await yazili(p,TABLOSORU),m('bekleme dolunca tablo sorusu kurulmadı'));
    const s=await p.evaluate(([s,f])=>({soru:[...document.querySelectorAll('#sonuc .bkaynak')].filter(e=>new RegExp(s,f).test(e.textContent)).length,kaynak:[...document.querySelectorAll('#sonuc .bkaynak button')].filter(b=>b.textContent==='Etiketin fotoğrafıyla doğrula').length,ayni:document.querySelector('#sonuc .res.besin')===window.__bk}),R(SORU));
    ok(s.soru===1,m('katkı sorusu '+s.soru+' tane'));ok(s.kaynak===1,m('kaynak kartı '+s.kaynak+' tane'));ok(s.ayni,m('besin kartı yeniden çizildi'));
  });

  // E3. Yazma beklemesi sürerken dönen eşleştirme yanıtının ürün adı, bekleme dolunca Son Okutulanlar'daki taramaya yazılır; içerik sorusu bir tane
  {let b;const s=new Promise(r=>{b=r});await durum('E3 yazarken gelen ürün adı',{urunBekle:s,off:{bulundu:true,db:'food',ad:'Zortbulus Gofret',marka:'',metin:{}},kopru:{metinOku:[oku(IC,.95),asili(oku(tablo(450),.95))]}},async(p,m,w,hazir)=>{
    await p.evaluate(()=>fotoIste('foto'));await okunan(p,'palm');await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'metinOku');
    await p.click('#sonuc .beslestir button');await p.locator('form.belle input').fill(KOD);await Promise.all([p.waitForRequest(r=>/\/urun\//.test(r.url())),p.locator('form.belle button').click()]);
    await dondur(p);await yaz(p,'palm','palmm');await birak(p,'metinOku');ok(await yokla(p,()=>/450 kcal/.test(document.getElementById('metin').value)),m('ön koşul: tablo kutuya eklenmedi'));
    await Promise.all([p.waitForResponse(r=>/\/urun\//.test(r.url())),b()]);ok(await yokla(p,()=>/eşleştirildi/.test(ST.textContent)),m('ön koşul: eşleştirme yanıtı işlenmedi'));await doldur(p);
    ok(await yazili(p,SORU),m('içerik sorusu kurulmadı'));const n=await p.evaluate(([s,f])=>[...document.querySelectorAll('#sonuc .bkaynak')].filter(e=>new RegExp(s,f).test(e.textContent)).length,R(SORU));ok(n===1,m('katkı sorusu '+n+' tane'));
    await p.reload();await hazir();
    // liste görünürlüğü aranmaz: donuk saat gezinme kaydını boşaltır, uygulama yenilemeyi adrese gidiş sayıp sonucu geri getirir (liste çizili ama gizli)
    const l=p.locator('#son .kkayit .kin').first();await l.waitFor({state:'attached',timeout:8000});const ad=await l.textContent();ok(ad==='Zortbulus Gofret',m('Son Okutulanlar\'da ürün adı yok: '+ad));
  })}

  // E5. Tablo metni harfsiz satırla (yalnız sayı) başlıyorsa o satır da tablonundur, içerik katkısına girmez
  await durum('E5 tablo sayı satırıyla başlıyor',{kopru:{metinOku:[oku(IC2,.95),oku('100\n'+tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);ok(/\n100\n/.test(await kutu(p)),m('ön koşul: sayı satırı kutuda yok'));await duzelt(p,'palm','palmm');
    if(await acik(p,m,w,'')){const g=giden(w,'/urun')[0].govde.metin;ok(g===IC2.replace('palm','palmm'),m('/urun metni düzeltilmiş içerik değil: '+g.slice(0,200)))}
  });

  // E6. Tablo satır başında başlamıyorsa ayrılmaz: metin kutunun tamamıdır, içeriğin son satırı düşmez
  await durum('E6 tablo son satıra bitişik',{kopru:{metinOku:[oku(IC.replace('şeker, ','şeker,\n'),.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);const k=await cevir(p,k=>k.replace('\n\nBesin',' Besin'));ok(k.split('\n').length===2,m('ön koşul: kutu iki satır değil'));
    if(await acik(p,m,w,'')){const g=giden(w,'/urun')[0].govde.metin;ok(g===k.trim(),m('/urun metni kutunun tamamı değil: '+g.slice(0,200)));ok(/palm/.test(g),m('içeriğin son satırı düştü'))}
  });

  // E7. Başka türe geçilmişse gidemeyen tablo "Yeniden dene" ile ilk gönderimdeki gövdesiyle gider
  await durum('E7 Kozmetik\'te yeniden dene',{izin:'evet',besin:[503,200],urun:{bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin:IC},kopru:{metinOku:[oku(tablo(450),.95)]}},async(p,m,w)=>{
    w.okuma++;await p.evaluate(k=>barkodIsle(k),KOD);await okunan(p,'palm');await tabloEkle(p,450);ok(await gorulur(p,tekrarVar),m('ön koşul: "Yeniden dene" kartı çıkmadı'));const ilk=JSON.stringify(giden(w,'/besin')[0].govde);dilim(w);
    await cizim(p,async()=>{await p.click('#m-koz');await p.waitForFunction(()=>document.getElementById('m-koz').getAttribute('aria-checked')==='true')});
    const y=kart(p,'Yeniden dene');ok(await y.count()===1,m('Kozmetik\'te "Yeniden dene" kartı '+await y.count()+' tane'));if(!await y.count())return;await y.first().click();
    ok(await nodeda(()=>giden(w,'/besin').length>0),m('tablo yeniden gitmedi'));ok(!await nodeda(()=>giden(w).length>1,500)&&giden(w).every(x=>JSON.stringify(x.govde)===ilk),m('aynı gövde bir kez gitmedi: '+JSON.stringify(giden(w).map(x=>[x.yol,kcal(x)]))));
  });

  // E8. Hiçbir madde tanınmayan metinde, yazarken yeniden okunan tablodan sonra "uygun değil" notu bir kez yazılır
  await durum('E8 tanınmayan metinde uygun değil notu',{kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95),oku(tablo(451),.95)]}},async(p,m,w)=>{
    const say=()=>p.evaluate(([s,f])=>({not:[...document.querySelectorAll('#sonuc .bkaynak')].filter(e=>new RegExp(s,f).test(e.textContent)).length,ozet:!!document.querySelector('#sonuc .resbar'),besin:!!document.querySelector('#sonuc .res.besin')}),R(UYGUNDEGIL));
    await icerik(p,'palm',w);await tabloEkle(p,450);await gir(p,(await kutu(p)).replace(IC,'Zortbulus kampanya'));ok(await yazili(p,UYGUNDEGIL),m('ön koşul: "uygun değil" notu çıkmadı'));
    const o=await say();ok(o.not===1&&!o.ozet,m('ön koşul: tanınmayan metin kurulmadı: '+JSON.stringify(o)));
    await dondur(p);await yaz(p,'kampanya','kampanyaa');await p.click('#cropreset');
    let geldi=false;for(let i=0;i<11&&!geldi;i++){await p.clock.runFor(50);geldi=await yokla(p,()=>/451 kcal/.test(document.getElementById('metin').value),null,120)}   // en çok 550 ms: bekleme dolmaz
    ok(geldi,m('ön koşul: tablo bekleme dolmadan yeniden okunmadı'));ok((await kutu(p)).startsWith('Zortbulus kampanyaa'),m('ön koşul: yazılan metin kutuda değil'));
    await doldur(p);ok(!await gorulur(p,([s,f])=>[...document.querySelectorAll('#sonuc .bkaynak')].filter(e=>new RegExp(s,f).test(e.textContent)).length!==1,R(UYGUNDEGIL),800),m('"uygun değil" notu bir tane değil: '+JSON.stringify(await say())));
  });

  suzgecDenetle();
};
