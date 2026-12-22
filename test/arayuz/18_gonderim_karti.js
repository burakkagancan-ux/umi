// Arayüz testi, 18. grup: gönderim kartı ("Yeniden dene") ve kapanan alt sayfanın odağı (22.12.2026, sekizinci bağımsız inceleme; F1–F5).
// Beklenen değerler kural cümlelerinden yazıldı (her bölümün başında). Yalnız davranışa bakılır (ekran, kutu, odak, ağ günlüğü); kurulum koken_ortak.js.
// KOKEN_DURUM süzgeci burada da geçerlidir. Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const O=require('./koken_ortak.js'),EN=require('../../i18n/en.json');
const {KOD,IC,BASKA,tablo,oku,SORU}=O,{pngBoyut}=require('../kabul/_okuma_ortak.js');
const KOD2='8699999123467';   // F4c, F4d: ikinci ürünün barkodu
const UYGUNSUZ='ABC GIDA SAN. TİC. A.Ş.\nSerin yerde saklayınız\nMüşteri hattı\nParti no\nÜretim yeri\nİçindekiler: palm yağı';   // özeti var, katkıya uygun içerik listesi değil
const NITRIT='İçindekiler: Buğday unu, şeker, koruyucu sodyum nitrit (E250).';   // F5b, F5d, F5e: bilgi düğmesi olan madde
const ICSORU='Bu ürünün içeriğini başka kullanıcılar için kaydedelim mi?',TABLOSORU='Bu ürünün besin tablosunu başka kullanıcılar için kaydedelim mi?';
const NOT='Yeniden gönderilmedi: ekrandaki bilgi değişti.',NOT_EN='Not sent again: the information on screen has changed.';
const FORM='Değerleri kontrol et ve düzelt';
const KAMP='Kampanya kodu Zortbulus hediye çekilişi';   // G1: tablo fotoğrafından okunan, tablo olmayan metin
const BULUNAN={bulundu:true,dogrulandi:true,tur:'gida',dil:'tr',metin:IC};

module.exports=async a=>{
  const {ok}=a,{suzgecDenetle,durum,kutu,gorulur,nodeda,yazili,giden,dilim,kcal,cizim,gir,duzelt,bosalt,icerik,okunan,sonuc,tabloDugme,tabloEkle,formKaydet}=O.kur(a);
  const asili=x=>({...x,asili:true}),bekliyor=(p,ad)=>p.waitForFunction(ad=>!!window.__birak[ad],ad),birak=(p,ad)=>p.evaluate(ad=>window.__birak[ad](),ad);
  const soz=()=>{let b;const s=new Promise(r=>{b=r});return {s,b}};
  const gonderKart=p=>p.locator('#sonuc .gonder');
  const tekrar=p=>p.locator('#sonuc').getByRole('button',{name:'Yeniden dene',exact:true});
  const tekrarBekle=async p=>{if(!await tekrar(p).first().waitFor({timeout:8000}).then(()=>true,()=>false))throw new Error('ön koşul: "Yeniden dene" kartı çıkmadı')};
  // Sorusu s olan karttaki "Kaydet"
  const soruKaydet=(p,s)=>p.locator('#sonuc .bkaynak',{hasText:s}).getByRole('button',{name:'Kaydet',exact:true}).click({timeout:8000});
  const adet=(p,s)=>p.evaluate(s=>document.getElementById('sonuc').textContent.split(s).length-1,s);
  const istekler=w=>JSON.stringify(giden(w).map(x=>[x.yol,kcal(x)]));
  const odak=p=>p.evaluate(()=>{const e=document.activeElement;return e?e.tagName+(e.id?'#'+e.id:'')+' '+(e===document.body?'':(e.getAttribute('aria-label')||e.textContent).slice(0,60)):'yok'});
  const kozmetik=p=>cizim(p,async()=>{await p.click('#m-koz');await p.waitForFunction(()=>document.getElementById('m-koz').getAttribute('aria-checked')==='true')});
  const tercihHayir=async(p,ad='Barkodlu Ürün Katkısı')=>{await p.evaluate(()=>{location.hash='#profil'});await p.getByRole('combobox',{name:ad,exact:true}).selectOption('hayir');await p.goBack();await sonuc(p)};
  // Tercih Profilim'de "Kaydetme"ye çevrilir, tablo formda 460 yapılıp kaydedilir: ekrandaki tablo artık gidemeyen gövdedeki değildir. t: arayüz dilinin yazıları
  const tercihVeTablo=async(p,t=['Barkodlu Ürün Katkısı',FORM,'Kaydet'])=>{
    await tercihHayir(p,t[0]);
    await tabloDugme(p,t[1]);await p.locator('.bform input[data-alan=kcal]').fill('460');await p.locator('.bform').getByRole('button',{name:t[2],exact:true}).click();
    await p.waitForFunction(()=>document.getElementById('sheet').hidden&&/460/.test(document.querySelector('#sonuc .res.besin').textContent))};
  // Bulunan ürün, "her zaman kaydet", tablo(450) gidemedi: kart ekranda
  const bulunanGitmedi=async(p,w)=>{w.okuma++;await p.evaluate(k=>barkodIsle(k),KOD);await okunan(p,'palm');await tabloEkle(p,450);await tekrarBekle(p)};
  // Basıştan sonra tablo ilk gövdesiyle bir kez gitti, kaydedildiği yazıldı, not yok
  const ilkGitti=async(p,m,w,ilk)=>{ok(await nodeda(()=>giden(w,'/besin').length>0,3000)&&!await nodeda(()=>giden(w).length>1,500)&&JSON.stringify(giden(w)[0].govde)===ilk,m('tablo ilk gövdesiyle bir kez gitmedi: '+istekler(w)));
    ok(await yazili(p,/Besin tablosu barkodla \(\d+\) kaydedildi/,3000),m('tablonun kaydedildiği yazılmadı'));ok(!await adet(p,NOT),m('"yeniden gönderilmedi" yazıldı'))};
  // Kartın yeri işaretlenir; basıştan sonra not aynı yerde, odakta, durum satırı dokunulmamış mı
  const yerTut=p=>p.evaluate(()=>{const g=document.querySelector('#sonuc .gonder');window.__yer={o:g.previousElementSibling,s:g.nextElementSibling,st:document.getElementById('st').textContent}});
  const notDenetle=async(p,m,metin)=>{
    ok(await gorulur(p,x=>[...document.querySelectorAll('#sonuc [role=status]')].some(e=>e.textContent.trim()===x),metin,3000),m('"'+metin+'" notu yok'));
    ok(!await gonderKart(p).count(),m('gönderim kartı kalkmadı'));
    const o=await p.evaluate(x=>{const e=[...document.querySelectorAll('#sonuc [role=status]')].find(e=>e.textContent.trim()===x),y=window.__yer;
      return {yer:!!e&&e.previousElementSibling===y.o&&e.nextElementSibling===y.s,odak:!!e&&document.activeElement===e,st:document.getElementById('st').textContent===y.st}},metin);
    ok(o.yer,m('not kartın yerinde değil'));ok(o.odak,m('odak notta değil: '+await odak(p)));ok(o.st,m('durum satırı değişti'));
  };

  // F1. Ekranda en çok bir gönderim kartı ("Yeniden dene") olur: gidemeyen tablonun kartı dururken içerik gönderilince de. İkiz: tercih "her zaman kaydet"
  for(const izin of ['','evet'])await durum('F1 tek gönderim kartı'+(izin?', ikiz her zaman kaydet':''),{izin,besin:[503,201],post:[201],kopru:{metinOku:[oku(UYGUNSUZ,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);ok(await yazili(p,/içerik listesine benzemiyor/)&&!await adet(p,ICSORU),m('ön koşul: içerik "uygun değil" sayılmadı'));
    await tabloEkle(p,450);if(!izin)await soruKaydet(p,TABLOSORU);await tekrarBekle(p);ok(await yazili(p,/Besin tablosu gönderilemedi/),m('ön koşul: tablonun hata kartı yok'));
    await cizim(p,async()=>gir(p,(await kutu(p)).replace(UYGUNSUZ,IC)));
    if(!izin){ok(await yazili(p,SORU)&&await tekrar(p).count()===1,m('ön koşul: içerik sorusu ve tablonun kartı yan yana değil'));await soruKaydet(p,ICSORU)}
    ok(await nodeda(()=>giden(w,'/urun').some(x=>x.kod===201)),m('ön koşul: içerik gitmedi'));ok(await yazili(p,/Teşekkürler!/),m('ön koşul: teşekkür kartı çıkmadı'));
    ok(giden(w,'/besin').length===1,m('tablo kendiliğinden yeniden gitti'));
    const t=await tekrar(p).count(),g=await gonderKart(p).count();ok(t===1,m('"Yeniden dene" düğmesi '+t+' tane'));ok(g===1,m('gönderim kartı '+g+' tane'));
    dilim(w);await tekrar(p).first().click();ok(await nodeda(()=>giden(w,'/besin').some(x=>x.kod===201))&&!await nodeda(()=>giden(w).length>1,500),m('tablo bir kez yeniden gitmedi: '+istekler(w)));
    ok(await gorulur(p,()=>!/Gönderiliyor…/.test(document.getElementById('sonuc').textContent)),m('"Gönderiliyor…" kaldı'));
    ok(!await adet(p,'Besin tablosu gönderilemedi'),m('tablo gittikten sonra "gönderilemedi" yazısı kaldı'));
    const n=await adet(p,'Besin tablosu barkodla ('+KOD+') kaydedildi')+await adet(p,'İçerik ve besin tablosu barkodla kaydedildi');ok(n===1,m('tablonun kaydedildiği '+n+' kez yazıyor'));
  });

  // F2. Tablo fotoğrafı okunurken kutu boşaltılmışsa da tablo barkoda bağlanır: üstüne sonradan yazılan içerik katkıya tablosuz gider. İkiz: kutu boşaltılmadan
  for(const bos of [true,false])await durum('F2 '+(bos?'okuma sürerken kutu boşaldı':'ikiz kutu boşalmadı'),{kopru:{metinOku:[oku(IC,.95),asili(oku(tablo(450),.95))]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'metinOku');if(bos)await bosalt(p);await birak(p,'metinOku');
    await p.waitForFunction(()=>document.getElementById('metin').value.includes('450 kcal')&&!!document.querySelector('#sonuc .res.besin'),null,{timeout:15000});   // yalnız tabloda özet satırı yok: besin kartı beklenir
    if(bos){ok((await kutu(p)).trim()===tablo(450),m('ön koşul: kutuda yalnız tablo yok: '+(await kutu(p)).slice(0,120)));
      ok(!await gorulur(p,s=>document.getElementById('sonuc').textContent.includes(s),ICSORU,1200),m('kutuda içerik yokken içerik sorusu çıktı'));
      await cizim(p,async()=>gir(p,IC+'\n\n'+(await kutu(p)).trim()))}
    ok(await kutu(p)===IC+'\n\n'+tablo(450),m('ön koşul: kutu içerik + tablo değil'));
    await soruKaydet(p,ICSORU);ok(await nodeda(()=>giden(w,'/urun').length>0),m('içerik gitmedi'));
    const g=giden(w,'/urun').map(x=>x.govde.metin);ok(g.length===1&&g[0]===IC,m('/urun metni yalnız içerik değil: '+JSON.stringify(g).slice(0,220)));
    ok(await nodeda(()=>giden(w,'/besin').length>0)&&!await nodeda(()=>giden(w,'/besin').length>1,500)&&kcal(giden(w,'/besin')[0])===450,m('tablo (450) bir kez gitmedi: '+istekler(w)));
  });

  // F3. "Yeniden dene", başka türdeyken kutudaki metin gönderimden beri değiştiyse tabloyu yollamaz; kart kalkar, yerine not yazılır. İkiz: metin aynı, ilk gövde gider
  for(const degisti of [true,false])await durum('F3 Kozmetik\'te '+(degisti?'metin değişti':'ikiz metin aynı'),{izin:'evet',besin:[503,200],kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);ok(await nodeda(()=>giden(w,'/urun').length===1),m('ön koşul: içerik gitmedi'));await tabloEkle(p,450);await tekrarBekle(p);const ilk=JSON.stringify(giden(w,'/besin')[0].govde);
    await kozmetik(p);if(degisti)await duzelt(p,'450','460');
    ok(await tekrar(p).count()===1,m('ön koşul: Kozmetik\'te "Yeniden dene" '+await tekrar(p).count()+' tane'));dilim(w);await yerTut(p);await tekrar(p).first().click();
    if(!degisti)return ok(await nodeda(()=>giden(w,'/besin').length===1)&&!await nodeda(()=>giden(w).length>1,500)&&JSON.stringify(giden(w)[0].govde)===ilk,m('ilk gövde bir kez gitmedi: '+istekler(w)));
    ok(!await nodeda(()=>giden(w).length>0,1200),m('değişen metnin eski tablosu gitti: '+istekler(w)));await notDenetle(p,m,NOT);
  });

  // F3b (koruyucu). Gıda'da yalnız içerik kısmı düzeltilip tablo aynı kaldıysa, başka türde "Yeniden dene" tabloyu ilk gövdesiyle yollar
  await durum('F3b yalnız içerik düzeltildi',{izin:'evet',besin:[503,200],kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);ok(await nodeda(()=>giden(w,'/urun').length===1),m('ön koşul: içerik gitmedi'));await tabloEkle(p,450);await tekrarBekle(p);const ilk=JSON.stringify(giden(w,'/besin')[0].govde);
    await duzelt(p,'(E322).','(E322), tuz.');ok(await kutu(p)===IC.replace('(E322).','(E322), tuz.')+'\n\n'+tablo(450),m('ön koşul: kutu düzeltilmiş içerik + aynı tablo değil'));
    ok(!await nodeda(()=>giden(w,'/besin').length>1,800),m('içerik düzeltilince tablo kendiliğinden yeniden gitti'));ok(await tekrar(p).count()===1,m('içerik düzeltilince "Yeniden dene" '+await tekrar(p).count()+' tane'));
    await kozmetik(p);ok(await tekrar(p).count()===1,m('ön koşul: Kozmetik\'te "Yeniden dene" '+await tekrar(p).count()+' tane'));dilim(w);await tekrar(p).first().click();
    ok(await nodeda(()=>giden(w,'/besin').length>0)&&!await nodeda(()=>giden(w,'/besin').length>1,500)&&kcal(giden(w,'/besin')[0])===450&&JSON.stringify(giden(w,'/besin')[0].govde)===ilk,m('tablo ilk gövdesiyle bir kez gitmedi: '+istekler(w)));
    ok(!await adet(p,NOT),m('tablo gittiği halde "yeniden gönderilmedi" yazıldı'));
  });

  // F4. "Yeniden dene" hiçbir şey yollamadan kartı kaldırınca nedeni kartın yerine yazılır, odak nottadır, durum satırına dokunulmaz; not sonraki çizimde kalkar
  await durum('F4 yollanmayan tablonun notu',{izin:'evet',besin:[503,200],urun:BULUNAN,kopru:{metinOku:[oku(tablo(450),.95)]}},async(p,m,w)=>{
    await bulunanGitmedi(p,w);await tercihVeTablo(p);await tekrarBekle(p);dilim(w);await yerTut(p);
    await tekrar(p).first().focus();ok(/Yeniden dene/.test(await odak(p)),m('ön koşul: odak düğmede değil'));await p.keyboard.press('Enter');
    ok(!await nodeda(()=>giden(w).length>0,1200),m('ekranda olmayan tablo gitti: '+istekler(w)));await notDenetle(p,m,NOT);
    await duzelt(p,'Protein 6','Protein 7');ok(!await adet(p,NOT),m('not sonraki çizimde kalkmadı'));
  });
  await durum('F4 İngilizce arayüz',{ilk:{dil:'en'},izin:'evet',besin:[503,200],urun:BULUNAN,kopru:{metinOku:[oku(tablo(450),.95)]}},async(p,m,w)=>{
    w.okuma++;await p.evaluate(k=>barkodIsle(k),KOD);await okunan(p,'palm');await tabloDugme(p,EN['besin.foto_ekle']);await okunan(p,'450 kcal');
    const b=gonderKart(p).getByRole('button',{name:EN['ocr.tekrar'],exact:true});await b.waitFor({timeout:8000});await tercihVeTablo(p,[EN['barkod.ayar_baslik'],EN['besin.duzelt'],EN['besin.form.kaydet']]);
    dilim(w);await yerTut(p);await b.click();ok(!await nodeda(()=>giden(w).length>0,1200),m('ekranda olmayan tablo gitti: '+istekler(w)));await notDenetle(p,m,NOT_EN);
  });
  // Durum satırında okuma hatasının düğmesi varken: o düğme ve ileti yerinde kalır
  await durum('F4 okuma hatası ekrandayken',{izin:'evet',besin:[503,200],google:[500],urun:BULUNAN,kopru:{metinOku:[oku(tablo(450),.95),{red:'okunamadi'}]}},async(p,m,w)=>{
    await bulunanGitmedi(p,w);await tercihVeTablo(p);await tabloDugme(p,'Tablonun fotoğrafını yeniden çek');const hata=p.locator('.steylem button');await hata.waitFor({timeout:15000});await p.evaluate(()=>{window.__hata=document.querySelector('.steylem button')});
    ok(await gonderKart(p).count()===1,m('ön koşul: okuma hatasından sonra gönderim kartı yok'));dilim(w);await yerTut(p);await gonderKart(p).getByRole('button').click({timeout:8000});
    ok(!await nodeda(()=>giden(w).length>0,1200),m('ekranda olmayan tablo gitti: '+istekler(w)));await notDenetle(p,m,NOT);ok(await hata.isVisible()&&await p.evaluate(()=>window.__hata.isConnected),m('okuma hatasının düğmesi kalktı'));
  });

  // F4b. Parçalardan biri yeniden gönderilirken "yeniden gönderilmedi" denmez
  await durum('F4b içerik yeniden gidiyor, tablo gitmiyor',{izin:'evet',post:[503,201],besin:[503,200],kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);ok(await nodeda(()=>giden(w,'/urun').length===1&&giden(w,'/besin').length===1),m('ön koşul: iki parça da denenmedi: '+istekler(w)));await tekrarBekle(p);
    await tercihVeTablo(p);await tekrarBekle(p);ok(await gonderKart(p).count()===1,m('ön koşul: gönderim kartı bir tane değil'));dilim(w);
    // Not bir an bile görünmemeli: basıştan önce izlenmeye başlanır
    await p.evaluate(x=>{window.__not=window.__bekle=false;const s=document.getElementById('sonuc'),bak=()=>{if(s.textContent.includes(x))window.__not=true;if(/Gönderiliyor…/.test(s.textContent))window.__bekle=true};new MutationObserver(bak).observe(s,{childList:true,subtree:true,characterData:true})},NOT);
    await tekrar(p).first().click();ok(await yazili(p,/Teşekkürler!/),m('teşekkür kartı çıkmadı'));
    ok(giden(w,'/urun').length===1&&!await nodeda(()=>giden(w).length>1,800),m('yalnız içerik bir kez gitmedi: '+istekler(w)));
    const o=await p.evaluate(()=>[window.__not,window.__bekle]);ok(!o[0],m('içerik giderken "yeniden gönderilmedi" yazıldı'));ok(o[1],m('"Gönderiliyor…" yazılmadı'));
  });

  // F4c (koruyucu). Yeni barkod aranırken (yanıt gelmeden) ekranda hâlâ eski ürün durur: "Yeniden dene" onun katkısını KENDİ barkoduna, ilk gövdesiyle yollar; not yazılmaz.
  // (22.12.2026'da düzeltildi: önceki kural "yollamaz" diyordu; ürün değişmemişken katkıyı engellemek onu geri getirilemeden kaybettirirdi.) Gidemeyen parça tablo
  const yeniAra=async(p,m,w,yol,bitti)=>{const s=soz(),ilk=JSON.stringify(giden(w,yol)[0].govde);
    await p.route('**/urun/'+KOD2,async r=>{await s.s;return r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"bulundu":false}'}).catch(()=>{})});
    await p.click('#barkodb');await p.locator('form.belle input').fill(KOD2);await Promise.all([p.waitForRequest(r=>r.url().endsWith('/urun/'+KOD2)),p.locator('form.belle button').click()]);
    ok(await tekrar(p).count()===1&&await p.evaluate(()=>!!document.querySelector('#sonuc .resbar')),m('ön koşul: arama sürerken eski sonuç ve kart ekranda değil'));
    dilim(w);await tekrar(p).first().click({timeout:8000});ok(await gorulur(p,bitti[0],bitti[1],8000),m('katkının kaydedildiği yazılmadı'));
    ok(giden(w,yol).length===1&&!await nodeda(()=>giden(w).length>1,800),m('eski ürünün katkısı tam bir kez gitmedi: '+istekler(w)));
    const g=giden(w).map(x=>x.govde);ok(g.length>0&&g.every(x=>x.kod===KOD)&&JSON.stringify(g[0])===ilk,m('katkı eski barkoda ilk gövdesiyle gitmedi: '+JSON.stringify(g).slice(0,300)));
    ok(!await adet(p,NOT),m('ürün değişmediği halde "yeniden gönderilmedi" yazıldı'));ok(!await adet(p,'gönderilemedi'),m('katkı gittikten sonra "gönderilemedi" yazısı kaldı'));
    dilim(w);s.b();ok(await gorulur(p,k=>{const e=document.getElementById('sonuc').textContent;return /henüz veritabanında yok/.test(e)&&e.includes(k)},KOD2,8000),m('ön koşul: ekran yeni barkodun "veritabanında yok" kartına geçmedi'));
    ok(!await nodeda(()=>giden(w).length>0,1200),m('yeni ürün çizilince katkı gitti: '+JSON.stringify(giden(w).map(x=>[x.yol,x.govde.kod]))));return g[0]};
  await durum('F4c yeni barkod aranıyor, tablo',{izin:'evet',besin:[503,200],kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);ok(await nodeda(()=>giden(w,'/urun').length===1),m('ön koşul: içerik gitmedi'));await tabloEkle(p,450);await tekrarBekle(p);
    const g=await yeniAra(p,m,w,'/besin',[k=>document.getElementById('sonuc').textContent.includes('Besin tablosu barkodla ('+k+') kaydedildi'),KOD]);ok(!!g&&kcal({govde:g})===450,m('giden tablo 450 değil'));
  });

  // F4d (koruyucu). Aynısı, gidemeyen parça içerik
  await durum('F4d yeni barkod aranıyor, içerik',{izin:'evet',post:[503,201],kopru:{metinOku:[oku(IC,.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tekrarBekle(p);ok(giden(w,'/urun').length===1&&!giden(w,'/besin').length,m('ön koşul: yalnız içerik denenmedi: '+istekler(w)));
    const g=await yeniAra(p,m,w,'/urun',[()=>/Teşekkürler!/.test(document.getElementById('sonuc').textContent),null]);ok(!!g&&g.metin===IC,m('giden metin içerik değil'));
  });

  // F5. Alt sayfayı açan düğme sayfa açıkken yeniden çizilmişse, sayfa kapanınca odak aynı yazılı yeni düğmeye döner
  const formKapat=async(ad,yol,gizli)=>{const s=soz();
    await durum(ad,{urunBekle:s.s,off:{bulundu:true,db:'food',ad:'Zortbulus',marka:'',metin:{},kat:['en:coffees']},kopru:{metinOku:[oku(IC+'\n\n'+tablo(450),.95)]}},async(p,m)=>{
      await p.evaluate(()=>fotoIste('foto'));await okunan(p,'450 kcal');await p.click('#sonuc .beslestir button');await p.locator('form.belle input').fill(KOD);
      await Promise.all([p.waitForResponse(r=>r.url().endsWith('/off/'+KOD)),p.locator('form.belle button').click()]);
      const b=p.locator('#sonuc .res.besin').getByRole('button',{name:FORM,exact:true});await b.evaluate(e=>{window.__acan=e});await b.click();await p.waitForSelector('.bform');
      if(gizli)await p.evaluate(()=>{const g=window.__acan.cloneNode(true);g.hidden=true;g.style.display='none';g.id='gizlies';document.body.prepend(g)});
      s.b();ok(await gorulur(p,()=>!window.__acan.isConnected&&/eşleştirildi/.test(document.getElementById('sonuc').textContent)),m('ön koşul: açan düğme yeniden çizilmedi'));ok(await p.isVisible('.bform'),m('ön koşul: form açık kalmadı'));
      if(yol==='×')await p.click('#sheet-x');else await p.keyboard.press('Escape');await p.waitForFunction(()=>document.getElementById('sheet').hidden);
      if(gizli)ok(await p.evaluate(()=>{const g=document.getElementById('gizlies');return document.activeElement!==g&&!g.getClientRects().length}),m('odak gizli düğmede ya da düğme gizli değil'));
      ok(await p.evaluate(f=>{const e=document.activeElement;return e.isConnected&&e.tagName==='BUTTON'&&(e.getAttribute('aria-label')||e.textContent).trim()===f&&!!e.closest('#sonuc .res.besin')},FORM),m('odak besin kartındaki yeni düğmede değil: '+await odak(p)));
    })};
  for(const yol of ['Escape','×'])await formKapat('F5 form kapandı, '+yol,yol);

  // F5b. Açan öğenin eşi yoksa odak "Sonuç" başlığına gider
  const bilgi=p=>p.locator('#sonuc').getByRole('button',{name:'Sodyum nitrit hakkında bilgi',exact:true});
  const bilgiAc=async(p,m)=>{await bilgi(p).evaluate(e=>{window.__acan=e});await bilgi(p).click();ok(await p.isVisible('#sheet .sheet-pn'),m('ön koşul: alt sayfa açılmadı'))};
  const basligaGitti=async(p,m)=>{await p.keyboard.press('Escape');await p.waitForFunction(()=>document.getElementById('sheet').hidden);const o=await odak(p);ok(/^H2#sonuch /.test(o),m('odak "Sonuç" başlığında değil: '+o))};
  // Yeni sonuç, sayfa açıkken yanıtlanan barkod aramasıyla çizilir (fotoğraf istenince eski sonuç hemen kalkar, o yolla kurulamaz)
  {const s=soz();await durum('F5b açan öğenin eşi yok',{urun:BULUNAN,urunBekle:s.s},async(p,m)=>{
    await cizim(p,()=>gir(p,NITRIT));await p.click('#barkodb');await p.locator('form.belle input').fill(KOD);await Promise.all([p.waitForRequest(r=>r.url().endsWith('/urun/'+KOD)),p.locator('form.belle button').click()]);
    await bilgiAc(p,m);s.b();ok(await gorulur(p,()=>/palm/.test(document.getElementById('metin').value)&&!window.__acan.isConnected&&!!document.querySelector('#sonuc .resbar')),m('ön koşul: sayfa açıkken yeni sonuç çizilmedi'));
    ok(await p.isVisible('#sheet .sheet-pn')&&await p.evaluate(()=>![...document.querySelectorAll('button')].some(b=>b.getAttribute('aria-label')===window.__acan.getAttribute('aria-label'))),m('ön koşul: alt sayfa kapandı ya da aynı yazılı düğme var'));
    await basligaGitti(p,m);
  })}

  // `hidden` tek başına yetmez: düğmenin CSS'i display verir (o yüzden display:none da yazılır).
  // F5c. Belgede önce gelen, aynı yazılı gizli bir düğme odak almaz
  await formKapat('F5c gizli eş','Escape',true);

  // F5d. Açan öğe belgede ama artık görünmüyorsa odak başlığa gider (es: eklenen aynı yazılı görünür düğme sayısı)
  const gizlendi=(ad,es)=>durum(ad,{},async(p,m)=>{
    await cizim(p,()=>gir(p,NITRIT));await bilgiAc(p,m);
    const o=await p.evaluate(n=>{const a=window.__acan,s=document.getElementById('sonuc'),l=[];for(let i=0;i<n;i++)l.push(s.appendChild(a.cloneNode(true)));a.hidden=true;a.style.display='none';return {gizli:a.isConnected&&!a.getClientRects().length,es:l.filter(k=>k.getClientRects().length).length}},es);
    ok(o.gizli&&o.es===es,m('ön koşul: açan öğe gizli, '+es+' eş görünür değil: '+JSON.stringify(o)));await basligaGitti(p,m);
  });
  await gizlendi('F5d açan öğe gizlendi',0);

  // F5e. Aynı yazılı birden çok görünür eş varsa hiçbirine gidilmez, başlığa gidilir
  await gizlendi('F5e iki görünür eş',2);

  // F5f. Eş öğe adıyla aranır: aynı sınıflı, aynı yazılı ("i") ama erişilebilir adı başka tek görünür düğme eş değildir; odak başlığa gider
  await durum('F5f öteki maddenin bilgi düğmesi',{},async(p,m)=>{
    await cizim(p,()=>gir(p,'İçindekiler: Buğday unu, şeker, emülgatör lesitin (E322), asitlik düzenleyici sitrik asit (E330).'));
    // Görünür bilgi düğmeleri: [ad, sınıf, yazı]
    const l=()=>p.evaluate(()=>[...document.querySelectorAll('#sonuc button.info')].filter(e=>e.getClientRects().length).map(e=>[e.getAttribute('aria-label'),e.className,e.textContent]));
    const once=await l();
    ok(once.length===2&&once[0][0]!==once[1][0]&&once[0][1]===once[1][1]&&once[0][2]===once[1][2],m('ön koşul: adları farklı, sınıfı ve yazısı aynı tam iki bilgi düğmesi yok: '+JSON.stringify(once)));
    const b=p.locator('#sonuc').getByRole('button',{name:once[0][0],exact:true});await b.evaluate(e=>{window.__acan=e});await b.click();ok(await p.isVisible('#sheet .sheet-pn'),m('ön koşul: alt sayfa açılmadı'));
    await p.evaluate(()=>{const a=window.__acan;a.hidden=true;a.style.display='none'});
    const son=await l();ok(son.length===1&&son[0][0]===once[1][0],m('ön koşul: görünür tek bilgi düğmesi öteki maddenin değil: '+JSON.stringify(son)));
    await basligaGitti(p,m);ok(await p.evaluate(()=>!document.activeElement.matches('button.info')),m('odak öteki maddenin bilgi düğmesinde'));
  });

  // Asılı tablo okuması boş bırakılır; bittiği son durum iletisinden okunur ("Okuma doğrulanıyor…" ara yazısı Google yedeği yanıtlanmadan da çıkar)
  const bosBirak=async(p,m)=>{const son=()=>/besin değeri tablosu okunamadı/.test(document.getElementById('st').textContent);ok(!await p.evaluate(son),m('ön koşul: "okunamadı" iletisi okumadan önce de ekranda'));
    await birak(p,'metinOku');ok(await gorulur(p,son,null,15000),m('ön koşul: boş okuma bitmedi'))};
  // G1. Boş dönen tablo okuması hiçbir bağı değiştirmez: kutu boşken dönse de sonradan yazılan içerik katkısı tablo fotoğrafının metnini taşımaz. İkiz: kutu boşaltılmadan
  for(const bos of [true,false])await durum('G1 '+(bos?'kutu boşken boş okuma':'ikiz kutu boşalmadı'),{google:[''],kopru:{metinOku:[oku(IC,.95),oku(KAMP,.95),asili(oku('',.95))]}},async(p,m,w)=>{
    const dolu=IC+'\n\n'+KAMP;await icerik(p,'palm',w);ok(await yazili(p,SORU),m('ön koşul: içerik sorusu yok'));await tabloDugme(p,'Tablonun fotoğrafını çek');await okunan(p,'Kampanya');
    ok(await kutu(p)===dolu&&await yazili(p,SORU),m('ön koşul: kutu içerik + kampanya değil ya da soru yok'));await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'metinOku');if(bos)await bosalt(p);
    await bosBirak(p,m);
    ok((await kutu(p)).trim()===(bos?'':dolu),m('ön koşul: boş okuma kutudaki metni değiştirdi'));if(bos)await cizim(p,()=>gir(p,dolu));
    const s=await yazili(p,SORU);ok(s,m('içerik sorusu ekranda değil'));if(s)await soruKaydet(p,ICSORU);
    const git=await nodeda(()=>giden(w,'/urun').length>0,3000);if(git)await nodeda(()=>giden(w,'/urun').length>1,500);const g=giden(w,'/urun').map(x=>x.govde.metin);ok(g.length===1&&g[0]===IC,m('içerik yalnız kendi metniyle bir kez gitmedi: '+JSON.stringify(g)));
  });

  // G2. Gıda'da yalnız içerik düzeltildiyse, içerik sorusu beklerken ya da "Hayır" denmişken de başka türde "Yeniden dene" gidemeyen tabloyu ilk gövdesiyle yollar
  for(const [ad,bicim] of [['a soruya Hayır','hayir'],['b soru yanıtsız',''],['c önce Gıda\'da yeniden denendi','gida']])await durum('G2'+ad,{besin:bicim==='gida'?[503,503,200]:[503,200],kopru:{metinOku:[oku(UYGUNSUZ,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);await soruKaydet(p,TABLOSORU);await tekrarBekle(p);const ilk=JSON.stringify(giden(w,'/besin')[0].govde);
    await cizim(p,async()=>gir(p,(await kutu(p)).replace(UYGUNSUZ,IC)));ok(await kutu(p)===IC+'\n\n'+tablo(450)&&await yazili(p,SORU)&&await adet(p,ICSORU)===1&&await tekrar(p).count()===1,m('ön koşul: içerik sorusu ve tablonun kartı yan yana değil'));
    if(bicim==='hayir'){await p.locator('#sonuc .bkaynak',{hasText:ICSORU}).getByRole('button',{name:'Hayır',exact:true}).click({timeout:8000});ok(await gorulur(p,s=>!document.getElementById('sonuc').textContent.includes(s),ICSORU),m('ön koşul: soru "Hayır"la kalkmadı'))}
    if(bicim==='gida'){dilim(w);await tekrar(p).first().click();ok(await nodeda(()=>giden(w,'/besin').some(x=>x.kod===503))&&giden(w).length===1,m('ön koşul: Gıda\'da tablo yeniden denenmedi: '+istekler(w)));await tekrarBekle(p)}
    await kozmetik(p);ok(await tekrar(p).count()===1,m('ön koşul: Kozmetik\'te "Yeniden dene" '+await tekrar(p).count()+' tane'));dilim(w);await tekrar(p).first().click();await ilkGitti(p,m,w,ilk);
  });

  // G3. Tablo formda düzeltildiyse başka türde "Yeniden dene" düzeltilmeden önceki tabloyu yollamaz. İkiz: düzeltilmediyse ilk gövde gider
  for(const degisti of [true,false])await durum('G3 '+(degisti?'tablo formda düzeltildi':'ikiz tablo düzeltilmedi'),{izin:'evet',besin:[503,200],urun:BULUNAN,kopru:{metinOku:[oku(tablo(450),.95)]}},async(p,m,w)=>{
    await bulunanGitmedi(p,w);const ilk=JSON.stringify(giden(w,'/besin')[0].govde),once=await kutu(p);if(degisti)await tercihVeTablo(p);else await tercihHayir(p);await tekrarBekle(p);await kozmetik(p);
    ok(await tekrar(p).count()===1&&await kutu(p)===once,m('ön koşul: Kozmetik\'te kart yok ya da kutu değişti'));dilim(w);await yerTut(p);await tekrar(p).first().click();
    if(!degisti)return ilkGitti(p,m,w,ilk);
    ok(!await nodeda(()=>giden(w).length>0,1200),m('düzeltilmeden önceki tablo gitti: '+istekler(w)));await notDenetle(p,m,NOT);
  });

  // G4. "Yeniden gönderilmedi" notu, o ürün için yeni bir gönderim başlayınca kalkar
  // Bulunan üründe tablo(450) giderken (yanıt asılı) formda doymuş yağ 30 yapılır (yağ 20: tablo gönderilemez olur), sonra istek 503 ile düşer
  const doymusYaz=async(p,v)=>{await tabloDugme(p,FORM);await p.locator('.bform input[data-alan=doymus]').fill(v);await p.locator('.bform').getByRole('button',{name:'Kaydet',exact:true}).click();
    await p.waitForFunction(v=>document.getElementById('sheet').hidden&&new RegExp('Doymuş yağ\\s*'+v+' g').test(document.querySelector('#sonuc .res.besin').textContent),v)};
  const supheliDustu=async(p,m,w,s)=>{w.okuma++;await p.evaluate(k=>barkodIsle(k),KOD);await okunan(p,'palm');await tabloEkle(p,450);await soruKaydet(p,TABLOSORU);
    ok(await yazili(p,/Gönderiliyor…/)&&await nodeda(()=>giden(w,'/besin').length===1),m('ön koşul: tablo gönderilmiyor'));await doymusYaz(p,'30');ok(await yazili(p,/tutarlı görünmüyor/),m('ön koşul: tablo şüpheli değil'));s.b(503);await tekrarBekle(p);ok(giden(w).length===1,m('ön koşul: tek istek değil: '+istekler(w)))};
  {const s=soz(),s2=soz();await durum('G4 yeni gönderim notu kaldırır',{besin:[s.s,s2.s],urun:BULUNAN,kopru:{metinOku:[oku(tablo(450),.95)]}},async(p,m,w)=>{
    await supheliDustu(p,m,w,s);dilim(w);await yerTut(p);await tekrar(p).first().click();ok(!await nodeda(()=>giden(w).length>0,1200),m('ön koşul: şüpheli tablo gitti: '+istekler(w)));await notDenetle(p,m,NOT);
    await doymusYaz(p,'7');const git=()=>giden(w,'/besin').length>0;if(!await nodeda(git,1500)&&await adet(p,TABLOSORU))await soruKaydet(p,TABLOSORU);
    ok(await nodeda(git)&&giden(w,'/besin')[0].govde.besin.b.doymus===7,m('düzeltilmiş tablo gitmedi: '+istekler(w)));ok(await yazili(p,/Gönderiliyor…/),m('ön koşul: "Gönderiliyor…" yazılmadı'));
    ok(!await adet(p,NOT),m('not "Gönderiliyor…" ile yan yana'));s2.b(201);ok(await yazili(p,/Besin tablosu barkodla \(\d+\) kaydedildi/),m('tablonun kaydedildiği yazılmadı'));ok(!await adet(p,NOT),m('not "kaydedildi" ile yan yana'));
    ok(!await nodeda(()=>giden(w).length>1,500),m('düzeltilmiş tablo bir kez gitmedi: '+istekler(w)));
  })}

  // G4b. Ekrandaki tablo gönderilemez olmuşsa (şüpheli değer) başka türde "Yeniden dene" eski gövdeyi yollamaz
  {const s=soz();await durum('G4b şüpheli tablo, Kozmetik',{besin:[s.s,200],urun:BULUNAN,kopru:{metinOku:[oku(tablo(450),.95)]}},async(p,m,w)=>{
    await supheliDustu(p,m,w,s);await kozmetik(p);ok(await tekrar(p).count()===1,m('ön koşul: Kozmetik\'te kart yok'));dilim(w);await yerTut(p);await tekrar(p).first().click();
    ok(!await nodeda(()=>giden(w).length>0,1200),m('gönderilemez tablonun eski gövdesi gitti: '+istekler(w)));await notDenetle(p,m,NOT);
  })}

  // T1 (koruyucu). Tablo okunurken kutuda hiçbir maddesi tanınmayan bir metin varsa da tablo bağlanır
  await durum('T1 okuma sürerken kutu maddesiz metin',{kopru:{metinOku:[oku(IC,.95),asili(oku(tablo(450),.95))]}},async(p,m,w)=>{
    const Z='Zortbulus kampanya';await icerik(p,'palm',w);await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'metinOku');await gir(p,Z);await p.waitForFunction(()=>!document.querySelector('#sonuc .resbar'));await birak(p,'metinOku');
    await p.waitForFunction(()=>document.getElementById('metin').value.includes('450 kcal')&&!!document.querySelector('#sonuc .res.besin'),null,{timeout:15000});ok(await kutu(p)===Z+'\n\n'+tablo(450),m('ön koşul: kutu maddesiz metin + tablo değil: '+(await kutu(p)).slice(0,120)));
    await cizim(p,async()=>gir(p,(await kutu(p)).replace(Z,IC)));await soruKaydet(p,ICSORU);ok(await nodeda(()=>giden(w,'/urun').length>0),m('içerik gitmedi'));
    ok(await nodeda(()=>giden(w,'/besin').length>0)&&!await nodeda(()=>giden(w,'/besin').length>1,500)&&kcal(giden(w,'/besin')[0])===450,m('tablo (450) bir kez gitmedi: '+istekler(w)));
    const g=giden(w,'/urun').map(x=>x.govde.metin);ok(g.length===1&&g[0]===IC,m('/urun metni yalnız içerik değil: '+JSON.stringify(g).slice(0,220)));
  });

  // T2 (koruyucu). Eş öğe aynı sınıflı olmalıdır: aynı adlı, başka sınıflı tek görünür düğme odak almaz
  const gorunurEs=(p,f)=>p.evaluate(f=>{const a=window.__acan;return [...document.querySelectorAll('button')].filter(e=>e!==a&&e.getClientRects().length&&(f==='ad'?e.getAttribute('aria-label')===a.getAttribute('aria-label')&&e.textContent===a.textContent:e.className===a.className&&e.getAttribute('aria-label')===a.getAttribute('aria-label'))).map(e=>e.className+'|'+e.textContent)},f);
  const gizle=p=>p.evaluate(()=>{const a=window.__acan;a.hidden=true;a.style.display='none';return a.isConnected&&!a.getClientRects().length});
  await durum('T2 başka sınıflı eş',{},async(p,m)=>{
    await cizim(p,()=>gir(p,NITRIT));await bilgiAc(p,m);await p.evaluate(()=>{const k=window.__acan.cloneNode(true);k.className+=' sm';document.getElementById('sonuc').append(k)});
    ok(await gizle(p),m('ön koşul: açan öğe gizlenmedi'));const e=await gorunurEs(p,'ad');ok(e.length===1&&e[0]==='info sm|i',m('ön koşul: aynı adlı, başka sınıflı tek görünür düğme yok: '+JSON.stringify(e)));await basligaGitti(p,m);
  });

  // T3 (koruyucu). Eşin adı yazısını da kapsar: aria-label'sız, yazısı farklı tek görünür düğme odak almaz. Açan: "Barkod okut"
  await durum('T3 yazısı farklı eş',{},async(p,m)=>{
    await cizim(p,()=>gir(p,NITRIT));const b=p.locator('#barkodb');await b.evaluate(e=>{window.__acan=e});await b.click();ok(await p.isVisible('#sheet .sheet-pn')&&await b.getAttribute('aria-label')===null,m('ön koşul: alt sayfa açılmadı ya da açanın aria-label\'ı var'));
    await p.evaluate(()=>{const k=window.__acan.cloneNode(true);k.id='baskayazi';k.textContent='Zortbulus';document.getElementById('sonuc').append(k)});
    ok(await gizle(p),m('ön koşul: açan öğe gizlenmedi'));const e=await gorunurEs(p,'sinif');ok(e.length===1&&/\|Zortbulus$/.test(e[0]),m('ön koşul: aynı sınıflı, yazısı farklı tek görünür düğme yok: '+JSON.stringify(e)));await basligaGitti(p,m);
  });

  // T4 (koruyucu). Başlığa odak verilirken sayfa kaymaz
  await durum('T4 sayfa kaymaz',{},async(p,m)=>{
    await p.setViewportSize({width:375,height:500});await cizim(p,()=>gir(p,NITRIT));await bilgi(p).evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await bilgiAc(p,m);ok(await gizle(p),m('ön koşul: açan öğe gizlenmedi'));
    const y=await p.evaluate(()=>[window.scrollY,document.getElementById('sonuch').getBoundingClientRect().bottom]);ok(y[0]>0&&y[1]<0,m('ön koşul: başlık ekranın üstünde değil: '+y));
    await basligaGitti(p,m);ok(!await gorulur(p,y=>Math.abs(window.scrollY-y)>1,y[0],600),m('sayfa kaydı: '+y[0]+' → '+await p.evaluate(()=>window.scrollY)));
  });

  // T5 (koruyucu). "Sonuç" başlığı görünmüyorsa odak sayfa başlığına (h1) gider
  await durum('T5 sonuç yokken',{},async(p,m)=>{
    ok(await p.evaluate(()=>!document.getElementById('sonuch').getClientRects().length),m('ön koşul: "Sonuç" başlığı görünüyor'));const b=p.locator('#barkodb');await b.evaluate(e=>{window.__acan=e});await b.click();ok(await p.isVisible('#sheet .sheet-pn'),m('ön koşul: alt sayfa açılmadı'));
    ok(await gizle(p),m('ön koşul: açan öğe gizlenmedi'));await p.keyboard.press('Escape');await p.waitForFunction(()=>document.getElementById('sheet').hidden);const o=await odak(p);ok(/^H1\b/.test(o),m('odak sayfa başlığında değil: '+o));
  });

  // T6 (koruyucu). Açan öğe görünüyorsa odak ona döner, aynı sınıflı ve adlı görünür eşleri olsa da (biri önünde, biri ardında)
  await durum('T6 açan görünüyor, eşi var',{},async(p,m)=>{
    await cizim(p,()=>gir(p,NITRIT));await bilgiAc(p,m);ok(await p.evaluate(()=>{const a=window.__acan,s=document.getElementById('sonuc'),l=[a.cloneNode(true),a.cloneNode(true)];s.prepend(l[0]);s.append(l[1]);return [a,...l].every(e=>e.getClientRects().length)}),m('ön koşul: açan ve kopyaları görünür değil'));
    await p.keyboard.press('Escape');await p.waitForFunction(()=>document.getElementById('sheet').hidden);ok(await p.evaluate(()=>document.activeElement===window.__acan),m('odak açanın kendisinde değil: '+await odak(p)));
  });

  // T7 (koruyucu). Not, odağı yalnız odak kartın içindeyse alır
  await durum('T7 odak metin kutusunda',{izin:'evet',besin:[503,200],urun:BULUNAN,kopru:{metinOku:[oku(tablo(450),.95)]}},async(p,m,w)=>{
    await bulunanGitmedi(p,w);await tercihVeTablo(p);await tekrarBekle(p);dilim(w);
    ok(await p.evaluate(()=>{const e=document.getElementById('metin');e.closest('details').open=true;e.focus();return document.activeElement===e}),m('ön koşul: odak metin kutusunda değil'));await tekrar(p).first().evaluate(e=>e.click());
    ok(await gorulur(p,x=>document.getElementById('sonuc').textContent.includes(x),NOT,3000),m('not yazılmadı'));ok(!await nodeda(()=>giden(w).length>0,1200),m('ekranda olmayan tablo gitti: '+istekler(w)));
    ok(await p.evaluate(()=>document.activeElement.id==='metin'),m('not odağı metin kutusundan aldı: '+await odak(p)));
  });

  // T8 (koruyucu). Başka türde kutu metni, sonundaki satır sonu sayılmadan karşılaştırılır
  await durum('T8 sona satır sonu eklendi',{izin:'evet',besin:[503,200],kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);await tekrarBekle(p);const ilk=JSON.stringify(giden(w,'/besin')[0].govde);await kozmetik(p);const k=await kutu(p);await cizim(p,()=>gir(p,k+'\n','insertLineBreak'));
    ok(await kutu(p)===k+'\n'&&await tekrar(p).count()===1,m('ön koşul: satır sonu eklenmedi ya da kart yok'));dilim(w);await tekrar(p).first().click();await ilkGitti(p,m,w,ilk);
  });

  // K4. Yeni fotoğraf seçildiği anda (önizlemesi yüklenmeden) eski ürünün "Yeniden dene"si istek yollamaz: seçim ve basış aynı görevde
  // K4b: gidemeyen parça içerik (tablo yok)
  for(const ic of [false,true])await durum((ic?'K4b içerik gidemedi, ':'K4 ')+'fotoğraf seçilir seçilmez basış',{izin:'evet',post:ic?[503,201]:[201],besin:[503,200],kopru:{metinOku:[oku(IC,.95),...(ic?[]:[oku(tablo(450),.95)]),oku(BASKA,.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);ok(await nodeda(()=>giden(w,'/urun').length===1),m('ön koşul: içerik gitmedi'));if(!ic)await tabloEkle(p,450);await tekrarBekle(p);dilim(w);
    const png=pngBoyut(1200,1600).toString('base64');ok(await tekrar(p).first().evaluate((d,b)=>{const g=document.getElementById('dosya'),t=new DataTransfer();t.items.add(new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'a.png',{type:'image/png'}));g.files=t.files;const n=g.files.length;
      g.dispatchEvent(new Event('change',{bubbles:true}));const e=d.isConnected;d.click();return n===1&&e},png),m('ön koşul: dosya verilmedi ya da düğme basıştan önce kalktı'));
    ok(!await nodeda(()=>giden(w).some(x=>x.govde.kod===KOD),1500),m('eski ürünün katkısı gitti: '+istekler(w)));ok(await gorulur(p,()=>/fındık/.test(document.getElementById('metin').value)),m('ön koşul: yeni fotoğraf okunmadı'));
  });

  // H1, H2. Ürün katkıya kapalıyken (tablo model sınaması dönmeden cihazda yeniden okundu) Gıda'da yapılan değişiklik, ürün başka türde yeniden açılınca da sayılır.
  // Kurulum: içerik ve tablo(450) Google yedeğinden gelir, içerik kaydedilir, tablo 503 alır; aynı tablo cihazda yeniden okunur (ürün kapanır); degis: kapalıyken yapılan; Kozmetik; model sınaması olumlu döner
  const kapaliyken=(ad,degis,sonra)=>durum(ad,{izin:'evet',besin:[503,200],google:[IC,tablo(450)],kopru:{isit:[{asili:true,ver:{saglam:true}}],metinOku:[oku('x',.2),oku('x',.2),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);ok(await nodeda(()=>giden(w,'/urun').some(x=>x.kod===200||x.kod===201)),m('ön koşul: içerik kaydedilmedi'));await tabloEkle(p,450);await tekrarBekle(p);const ilk=JSON.stringify(giden(w,'/besin')[0].govde),k=await kutu(p);
    await bekliyor(p,'isit');await p.click('#cropreset');ok(await gorulur(p,()=>!document.querySelector('#sonuc .gonder')&&!!document.querySelector('#sonuc .res.besin')),m('ön koşul: yeniden okuma kartı kaldırmadı (ürün kapanmadı)'));
    ok(await kutu(p)===k,m('ön koşul: yeniden okuma kutuyu değiştirdi'));dilim(w);if(degis)await degis(p);await kozmetik(p);ok(!await gonderKart(p).count(),m('ön koşul: sınama dönmeden kart geri geldi'));
    await birak(p,'isit');await tekrarBekle(p);ok(!giden(w,'/besin').length,m('ön koşul: basılmadan tablo gitti: '+istekler(w)));dilim(w);await sonra(p,m,w,ilk)});
  // H1. Kapalıyken formda düzeltilen tablonun eski gövdesi "Yeniden dene" ile gitmez; kartın yerine not yazılır
  await kapaliyken('H1 kapalıyken form düzeltmesi',async p=>{await tabloDugme(p,FORM);await p.locator('.bform input[data-alan=kcal]').fill('460');await formKaydet(p,460)},async(p,m,w)=>{
    await yerTut(p);await tekrar(p).first().focus();await p.keyboard.press('Enter');ok(!await nodeda(()=>giden(w,'/besin').length>0,1200),m('düzeltilmeden önceki tablo gitti: '+istekler(w)));await notDenetle(p,m,NOT)});

  // H2. Kapalıyken yalnız içerik düzeltildiyse (tablo aynı) "Yeniden dene" tabloyu ilk gövdesiyle bir kez yollar (yalnız /besin sayılır)
  const tabloIlk=async(p,m,w,ilk)=>{await tekrar(p).first().click();ok(await nodeda(()=>giden(w,'/besin').length>0,3000)&&!await nodeda(()=>giden(w,'/besin').length>1,500)&&JSON.stringify(giden(w,'/besin')[0].govde)===ilk,m('tablo ilk gövdesiyle bir kez gitmedi: '+istekler(w)));
    ok(await yazili(p,/esin tablosu barkodla (\(\d+\) )?kaydedildi/,3000),m('tablonun kaydedildiği yazılmadı'));ok(!await adet(p,NOT),m('"yeniden gönderilmedi" yazıldı'))};
  await kapaliyken('H2 kapalıyken içerik düzeltmesi',p=>duzelt(p,'(E322).','(E322), tuz.'),tabloIlk);

  // H1 ikizi (koruyucu). Kapalıyken hiçbir şey değişmediyse ilk gövde gider
  await kapaliyken('H1 ikiz değişiklik yok',null,tabloIlk);

  // G1c (koruyucu). Kutuda içerik dururken (yalnız ilk tablo fotoğrafının metni silinmişken) dönen boş okuma da bağı değiştirmez
  await durum('G1c içerik dururken boş okuma',{google:[''],kopru:{metinOku:[oku(IC,.95),oku(KAMP,.95),asili(oku('',.95))]}},async(p,m,w)=>{
    const dolu=IC+'\n\n'+KAMP;await icerik(p,'palm',w);await tabloDugme(p,'Tablonun fotoğrafını çek');await okunan(p,'Kampanya');ok(await kutu(p)===dolu&&await yazili(p,SORU),m('ön koşul: kutu içerik + kampanya değil ya da soru yok'));
    await tabloDugme(p,'Tablonun fotoğrafını çek');await bekliyor(p,'metinOku');await cizim(p,()=>gir(p,IC,'deleteContentBackward'));await bosBirak(p,m);ok((await kutu(p)).trim()===IC,m('ön koşul: kutuda yalnız içerik yok: '+await kutu(p)));
    await cizim(p,()=>gir(p,dolu));const s=await yazili(p,SORU);ok(s,m('içerik sorusu ekranda değil'));if(s)await soruKaydet(p,ICSORU);
    const git=await nodeda(()=>giden(w,'/urun').length>0,3000);if(git)await nodeda(()=>giden(w,'/urun').length>1,500);const g=giden(w,'/urun').map(x=>x.govde.metin);ok(g.length===1&&g[0]===IC,m('içerik yalnız kendi metniyle bir kez gitmedi: '+JSON.stringify(g)));
  });

  // G2d, G2e (koruyucu). İçerik sorusuna "Hayır" dendikten SONRA: yalnız içerik düzeltildiyse tablo ilk gövdesiyle gider; tablo formda düzeltildiyse gitmez, not yazılır
  for(const form of [false,true])await durum(form?'G2e Hayır, sonra form düzeltmesi':'G2d Hayır, sonra içerik düzeltmesi',{besin:[503,200],kopru:{metinOku:[oku(UYGUNSUZ,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    await icerik(p,'palm',w);await tabloEkle(p,450);await soruKaydet(p,TABLOSORU);await tekrarBekle(p);const ilk=JSON.stringify(giden(w,'/besin')[0].govde);await cizim(p,async()=>gir(p,(await kutu(p)).replace(UYGUNSUZ,IC)));
    ok(await yazili(p,SORU)&&await adet(p,ICSORU)===1,m('ön koşul: içerik sorusu yok'));await p.locator('#sonuc .bkaynak',{hasText:ICSORU}).getByRole('button',{name:'Hayır',exact:true}).click({timeout:8000});ok(await gorulur(p,s=>!document.getElementById('sonuc').textContent.includes(s),ICSORU),m('ön koşul: soru "Hayır"la kalkmadı'));
    if(form){await tabloDugme(p,FORM);await p.locator('.bform input[data-alan=kcal]').fill('460');await formKaydet(p,460)}else await duzelt(p,'(E322).','(E322), tuz.');
    await kozmetik(p);ok(await tekrar(p).count()===1,m('ön koşul: Kozmetik\'te "Yeniden dene" '+await tekrar(p).count()+' tane'));dilim(w);await yerTut(p);await tekrar(p).first().click();
    if(!form)return ilkGitti(p,m,w,ilk);ok(!await nodeda(()=>giden(w).length>0,1200),m('düzeltilmeden önceki tablo gitti: '+istekler(w)));await notDenetle(p,m,NOT);
  });

  // T8b, T8c (koruyucu). Kutunun sonundaki satır sonu Gıda'dayken eklendiyse (kart ekrandayken) ya da tablo gönderilmeden önce vardıysa da metin değişmiş sayılmaz
  for(const once of [false,true])await durum(once?'T8c satır sonu gönderimden önce':'T8b satır sonu Gıda\'da eklendi',{izin:once?'':'evet',besin:[503,200],kopru:{metinOku:[oku(IC,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    const ekle=async()=>{const k=await kutu(p);await cizim(p,()=>gir(p,k+'\n','insertLineBreak'));ok(await kutu(p)===k+'\n',m('ön koşul: satır sonu eklenmedi'))};
    await icerik(p,'palm',w);await tabloEkle(p,450);if(once){await ekle();ok(await yazili(p,SORU)&&await p.locator('#sonuc .res.besin').count()===1&&!giden(w).length,m('ön koşul: satır sonundan sonra soru ya da tablo yok'));await soruKaydet(p,ICSORU)}
    await tekrarBekle(p);ok(giden(w,'/besin').length===1,m('ön koşul: tablo bir kez denenmedi: '+istekler(w)));const ilk=JSON.stringify(giden(w,'/besin')[0].govde);if(!once)await ekle();await kozmetik(p);
    ok(/\n$/.test(await kutu(p))&&await tekrar(p).count()===1,m('ön koşul: satır sonu ya da kart yok'));dilim(w);await tekrar(p).first().click();await ilkGitti(p,m,w,ilk);
  });

  // F7 (koruyucu). Barkodla BULUNAN üründe tablo(450) gidemedi; aynı fotoğraf net olmayan okumayla yeniden okununca (ürün katkıya kapanır) kart yerine konmaz, istek gitmez.
  // İkizi (devamı): üçüncü okuma net, ürün açılır: kart geri gelir, "Yeniden dene" tabloyu ilk gövdesiyle bir kez yollar
  await durum('F7 bulunan ürün kapandı, açıldı',{izin:'evet',besin:[503,200],urun:BULUNAN,kopru:{metinOku:[oku(tablo(450),.95),oku(tablo(450),.65),oku(tablo(450),.95)]}},async(p,m,w)=>{
    const net=()=>!/Okuma net değil/.test(document.body.innerText),netDegil=()=>/Okuma net değil/.test(document.body.innerText);
    await bulunanGitmedi(p,w);const ilk=JSON.stringify(giden(w,'/besin')[0].govde),k=await kutu(p);ok(giden(w).length===1&&await p.evaluate(net),m('ön koşul: tek istek değil ya da "Okuma net değil" baştan ekranda: '+istekler(w)));dilim(w);
    await cizim(p,()=>p.click('#cropreset'));ok(await gorulur(p,netDegil),m('ön koşul: net olmayan okuma bitmedi'));ok(await kutu(p)===k&&await p.locator('#sonuc .res.besin').count()===1,m('ön koşul: kutu değişti ya da tablo ekranda değil'));
    ok(!await gorulur(p,()=>!!document.querySelector('#sonuc .gonder'),null,1200)&&!await tekrar(p).count(),m('kapalı üründe gönderim kartı ekranda'));ok(!await yazili(p,SORU,300),m('kapalı üründe katkı sorusu ekranda'));ok(!giden(w).length,m('kapalı üründe istek gitti: '+istekler(w)));
    await cizim(p,()=>p.click('#cropreset'));ok(await gorulur(p,net),m('ön koşul: net okuma bitmedi'));await tekrarBekle(p);ok(await kutu(p)===k&&!giden(w).length,m('ön koşul: kutu değişti ya da basılmadan istek gitti: '+istekler(w)));
    await tekrar(p).first().click();await ilkGitti(p,m,w,ilk);
  });

  // G2f (koruyucu). "Hayır"dan sonra formda düzeltilen tablo "Okunan değerlere dön" ile geri alındıysa ekrandaki tablo yine ilk gövdedir: başka türde ilk gövdesiyle gider
  await durum('G2f Hayır, form düzeltmesi geri alındı',{besin:[503,200],kopru:{metinOku:[oku(UYGUNSUZ,.95),oku(tablo(450),.95)]}},async(p,m,w)=>{
    const kart=()=>p.locator('#sonuc .res.besin').textContent();
    await icerik(p,'palm',w);await tabloEkle(p,450);await soruKaydet(p,TABLOSORU);await tekrarBekle(p);const ilk=JSON.stringify(giden(w,'/besin')[0].govde);await cizim(p,async()=>gir(p,(await kutu(p)).replace(UYGUNSUZ,IC)));
    ok(await yazili(p,SORU)&&await adet(p,ICSORU)===1,m('ön koşul: içerik sorusu yok'));await p.locator('#sonuc .bkaynak',{hasText:ICSORU}).getByRole('button',{name:'Hayır',exact:true}).click({timeout:8000});ok(await gorulur(p,s=>!document.getElementById('sonuc').textContent.includes(s),ICSORU),m('ön koşul: soru "Hayır"la kalkmadı'));
    await tabloDugme(p,FORM);await p.locator('.bform input[data-alan=kcal]').fill('460');await formKaydet(p,460);const d=await kart();ok(/460/.test(d)&&!/450/.test(d),m('ön koşul: kartta düzeltilmiş değer yok'));
    await tabloDugme(p,FORM);await p.locator('.bform').getByRole('button',{name:'Okunan değerlere dön',exact:true}).click();await p.waitForFunction(()=>document.getElementById('sheet').hidden);
    ok(await gorulur(p,()=>{const t=document.querySelector('#sonuc .res.besin').textContent;return /450/.test(t)&&!/460/.test(t)}),m('ön koşul: geri dönüşten sonra kartta okunan değer yok'));
    await kozmetik(p);ok(await tekrar(p).count()===1,m('ön koşul: Kozmetik\'te "Yeniden dene" '+await tekrar(p).count()+' tane'));ok(giden(w).length===1,m('ön koşul: basılmadan istek gitti: '+istekler(w)));dilim(w);await tekrar(p).first().click();await ilkGitti(p,m,w,ilk);
  });
  suzgecDenetle();
};
