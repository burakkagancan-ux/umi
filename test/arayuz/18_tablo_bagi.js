// Arayüz testi, 18. grup: eklenen besin tablosunun metinle ve katkıyla bağı (22.12.2026, yedinci bağımsız inceleme; R1–R6).
// Beklenen değerler kural cümlelerinden yazıldı (her bölümün başında). Yalnız davranışa bakılır (ekran, kutu, ağ günlüğü); kurulum koken_ortak.js.
// KOKEN_DURUM süzgeci burada da geçerlidir. Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla çalıştırır.
const O=require('./koken_ortak.js');
const {KOD,IC,tablo,oku,SORU,IZIN,ek}=O;
const IC2='İçindekiler: Buğday unu, şeker, palm yağı, emülgatör (E322).';   // R3'ün içeriği: tabloda geçen sözcüklerden yalnız "yağ" var
const EK='Kampanya kodu Zortbulus hediye çekilişi';   // tablo olarak ayrıştırılamayan okuma
const UYGUNSUZ='ABC GIDA SAN. TİC. A.Ş.\nSerin yerde saklayınız\nMüşteri hattı\nParti no\nÜretim yeri\nİçindekiler: palm yağı';   // özeti var, katkıya uygun içerik listesi değil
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

  suzgecDenetle();
};
