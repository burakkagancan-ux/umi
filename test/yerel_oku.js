// js/yerel_oku.js birim testi (C-04, C-18): node test/yerel_oku.js
// Okuma kuralının sınırları (okuma.md §1, 21.12.2026): eşik tam 0,80'de cihaz; alt sınır 0,50 ile eşik arası cihaz + "okuma net değil" notu;
// altı, boş ve bozuk yanıt Google. Ayrıca: köprü yalnız uygulamada, dil eşlemesi, barkod seçimi, yetenek, kendini sınama, kırpma, hata kodu.
const {YEREL_AYAR,yerelKopru,yerelDiller,yerelGuvenli,yerelKarar,yerelMetin,yerelBarkod,yerelSureli,yerelIsinma,yerelYetenek,yerelBozuk,yerelSaglam,yerelKirp,ocrHata}=require('./yukle.js');
let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('HATA',m)}else console.log('ok  ',m)};

// Eşik: ölçümdeki değer (okuma.md §5); girdiler sabit sayılarla kurulur, eşiğe ayrıca sınır iddiası
ok(YEREL_AYAR.esik===0.80,'eşik 0,80 (17.12.2026 ölçümü; değişirse C-22 setinde yeniden ölçülür)');
ok(yerelGuvenli({text:'Su, şeker',guven:0.80})===true,'güven tam eşikte: cihaz sonucu kullanılır');
ok(yerelGuvenli({text:'Su, şeker',guven:0.7999})===false,'güven eşiğin hemen altında: "güvenli" değil (notla gösterilir, aşağıda yerelKarar)');
ok(yerelGuvenli({text:'Su, şeker',guven:1})===true,'güven 1: cihaz');
ok(yerelGuvenli({text:'   \n',guven:0.99})===false,'boş metin güvenli sayılmaz (Google denenir)');
for(const [j,ad] of [[null,'null'],[{},'boş nesne'],[{text:'x'},'güven yok'],[{text:'x',guven:'0.9'},'güven metin'],[{text:'x',guven:NaN},'güven NaN'],
  [{text:'x',guven:Infinity},'güven sonsuz'],[{text:5,guven:0.9},'metin sayı']])
  ok(yerelGuvenli(j)===false,'bozuk yanıt güvensiz: '+ad);

// Karar (21.12.2026): "cihaz" doğrudan, "orta" cihaz metni + not (Google'a gidilmez), "zayif" Google
ok(YEREL_AYAR.alt===0.50&&YEREL_AYAR.alt<YEREL_AYAR.esik,'alt sınır 0,50 ve eşiğin altında (seçildi; değişirse okuma.md §5 ile birlikte)');
for(const [g,b] of [[1,'cihaz'],[0.80,'cihaz'],[0.7999,'orta'],[0.65,'orta'],[0.50,'orta'],[0.4999,'zayif'],[0.2,'zayif'],[0,'zayif'],[-0.1,'zayif']])
  ok(yerelKarar({text:'Su, şeker',guven:g})===b,'karar: güven '+g+' → '+b);
ok(yerelKarar({text:'  \n',guven:0.95})==='zayif'&&yerelKarar({text:'',guven:0.65})==='zayif','karar: boş metin her güvende Google\'a gider');
for(const [j,ad] of [[null,'null'],[undefined,'undefined'],[{},'boş nesne'],[{text:'x'},'güven yok'],[{text:'x',guven:'0.9'},'güven metin'],[{text:'x',guven:NaN},'güven NaN'],
  [{text:'x',guven:Infinity},'güven sonsuz'],[{text:5,guven:0.9},'metin sayı'],[{text:'x',guven:1.0001},'güven 1 üstü'],[{text:'x',guven:5},'güven 5']])
  ok(yerelKarar(j)==='zayif','karar: bozuk yanıt Google\'a gider: '+ad);
ok([1,0.9,0.8,0.79,0.5,0.49,0].every(g=>yerelGuvenli({text:'Su',guven:g})===(yerelKarar({text:'Su',guven:g})==='cihaz')),'yerelGuvenli yalnız "cihaz" kararında doğru');

// Kabuğun yetenekleri: yalnız tam true sayılır (eski kabuk durum() bilmez ya da alanı döndürmez → dosya girdisi)
const yet=d=>JSON.stringify(yerelYetenek(d));
ok(yet({tarayici:true,secici:true})==='{"tarayici":true,"secici":true}','yetenek: ikisi de var');
ok(yet({tarayici:true})==='{"tarayici":true,"secici":false}'&&yet({secici:true})==='{"tarayici":false,"secici":true}','yetenek: biri var');
ok(yet({tarayici:'true',secici:1})==='{"tarayici":false,"secici":false}'&&yet({})==='{"tarayici":false,"secici":false}','yetenek: true dışı değer yok sayılır');
ok(yet(null)==='{"tarayici":false,"secici":false}'&&yet(undefined)==='{"tarayici":false,"secici":false}'&&yet('x')==='{"tarayici":false,"secici":false}','yetenek: bozuk yanıt → ikisi de yok');

// Modelin kendini sınaması: yalnız açık saglam:false cihaz okumasını kapatır (yanıtsız ya da eski kabuk kapatmaz)
ok(yerelBozuk({saglam:false})===true,'isit saglam:false → bu oturumda cihaz okuması yok');
ok(!yerelBozuk({saglam:true})&&!yerelBozuk({})&&!yerelBozuk(null)&&!yerelBozuk(undefined)&&!yerelBozuk({saglam:0})&&!yerelBozuk({saglam:'false'}),'isit: saglam:false dışındaki yanıt kapatmaz');
// Katkı ise tersine işler: cihaz okuması yalnız açık saglam:true yanıtından sonra topluluk veritabanına gidebilir (yanıtsız, bozuk, eski kabuk: kapalı)
ok(yerelSaglam({saglam:true})===true&&yerelSaglam({saglam:true,bulunan:6,beklenen:6,ms:40})===true,'isit saglam:true → cihaz okuması katkıya açılır');
ok(!yerelSaglam({saglam:false})&&!yerelSaglam({})&&!yerelSaglam(null)&&!yerelSaglam(undefined)&&!yerelSaglam({saglam:1})&&!yerelSaglam({saglam:'true'})&&!yerelSaglam('x')&&!yerelSaglam(true),'isit: saglam:true dışındaki yanıt katkıyı açmaz');
ok([{saglam:true},{saglam:false},{},null,{saglam:1}].every(r=>!(yerelSaglam(r)&&yerelBozuk(r))),'isit: bir yanıt hem sağlam hem bozuk sayılmaz');
// Sınama görüntüsü çizilemeyince kabuk "hüküm yok" anlamında saglam:true, beklenen:0 döner (YerelOkuma.swift): sınanmamış model katkıyı açmaz
ok(!yerelSaglam({saglam:true,bulunan:0,beklenen:0,ms:0})&&!yerelSaglam({saglam:true,bulunan:4,beklenen:6})&&!yerelSaglam({saglam:true,beklenen:6})&&!yerelSaglam({saglam:true,bulunan:0,beklenen:-1}),'isit: sayılar verildiyse tutmalı (beklenen > 0 ve bulunan = beklenen); tutmuyorsa katkı açılmaz');
ok(!yerelBozuk({saglam:true,bulunan:0,beklenen:0}),'isit: hüküm yok yanıtı cihaz okumasını kapatmaz (yalnız katkıyı açmaz)');

// Kırpma çerçevesi → [x0,y0,x1,y1] (0–1); tam çerçeve ve bozuk değer null (kirp gönderilmez, fotoğrafın tamamı okunur)
const yakin=(a,b)=>!!a&&a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-9);
ok(yerelKirp({x:0,y:0,w:1,h:1})===null,'kırp: tam çerçeve → null');
ok(yakin(yerelKirp({x:0.1,y:0.2,w:0.5,h:0.5}),[0.1,0.2,0.6,0.7]),'kırp: x,y,w,h → x0,y0,x1,y1');
ok(yakin(yerelKirp({x:-0.2,y:0.5,w:0.6,h:0.9}),[0,0.5,0.4,1]),'kırp: taşan çerçeve 0–1 içine alınır');
ok(yakin(yerelKirp({x:0,y:0,w:1,h:0.999}),[0,0,1,0.999]),'kırp: tama çok yakın ama tam olmayan çerçeve gönderilir');
ok(yerelKirp({x:0.5,y:0.5,w:0,h:0.2})===null&&yerelKirp({x:0.5,y:0.5,w:-0.1,h:0.2})===null&&yerelKirp({x:1.2,y:0,w:0.3,h:1})===null,'kırp: alanı olmayan çerçeve → null');
ok(yerelKirp(null)===null&&yerelKirp({})===null&&yerelKirp({x:'0',y:0,w:1,h:1})===null&&yerelKirp({x:NaN,y:0,w:1,h:1})===null&&yerelKirp({x:0,y:0,w:Infinity,h:1})===null,'kırp: bozuk değer → null');

// Okuma hatası → çeviri anahtarı ve "Yeniden dene" (sunucunun metni ve tarayıcının ham hatası ekrana yazılmaz)
const TRJ=require('../i18n/tr.json'),ENJ=require('../i18n/en.json');
const hk=(kod,srv)=>{const e=new Error('Failed to fetch');if(srv!==false)e.srv=true;if(kod!==undefined)e.kod=kod;return ocrHata(e)};
for(const [kod,anahtar,tekrar] of [['tavan','ocr.tavan',false],['gun','ocr.gun',false],['kisi','ocr.kisi',false],['gecici','ocr.gecici',true],['yogun','ocr.gecici',true],['sik','ocr.sik',true],
  ['buyuk','ocr.buyuk',false],['bicim','ocr.bicim',false]]){
  const h=hk(kod);ok(h.anahtar===anahtar&&h.tekrar===tekrar,'hata kodu '+kod+' → '+anahtar+(tekrar?' + yeniden dene':' (yeniden dene yok)'));
}
for(const kod of ['sure','koken','off_hata','xyz','',undefined,null,5,'constructor','toString','__proto__','hasOwnProperty']){
  const h=hk(kod);ok(h.anahtar==='ocr.hata_genel'&&h.tekrar===true,'bilinmeyen sunucu hatası genel iletiye gider: '+String(kod));}
ok(hk('tavan',false).anahtar==='ocr.hata_internet'&&hk(undefined,false).tekrar===true,'sunucudan gelmeyen hata (ağ, süre) bağlantı iletisi + yeniden dene');
ok(ocrHata(null).anahtar==='ocr.hata_internet'&&ocrHata(undefined).anahtar==='ocr.hata_internet'&&ocrHata('x').anahtar==='ocr.hata_internet','hata nesnesi yoksa bağlantı iletisi');
for(const a of ['ocr.tavan','ocr.gun','ocr.kisi','ocr.gecici','ocr.sik','ocr.buyuk','ocr.bicim','ocr.hata_genel','ocr.hata_internet','ocr.tekrar','ocr.not_net'])
  ok(typeof TRJ[a]==='string'&&TRJ[a]&&typeof ENJ[a]==='string'&&ENJ[a]&&!/\{/.test(TRJ[a]+ENJ[a]),'çeviri var ve yer tutucusuz: '+a);
ok(!/Failed to fetch|TypeError|HTTP \d/.test(TRJ['ocr.hata_internet']+ENJ['ocr.hata_internet']+TRJ['ocr.hata_genel']+ENJ['ocr.hata_genel']),'hata iletilerinde ham hata metni yok');

// Doğrulanamadı yolunda kullanılacak cihaz metni
ok(yerelMetin({text:'Su',guven:0.1})==='Su','düşük güvenli metin yedek olarak alınır');
ok(yerelMetin({text:'  ',guven:0.1})===null&&yerelMetin(null)===null&&yerelMetin({text:3})===null,'boş/bozuk metin yedek olmaz');

// Köprü yalnız uygulamada
const P={metinOku(){},barkodOku(){}};
ok(yerelKopru({Capacitor:{isNativePlatform:()=>true,Plugins:{YerelOku:P}}})===P,'uygulamada köprü bulunur');
ok(yerelKopru({Capacitor:{isNativePlatform:()=>false,Plugins:{YerelOku:P}}})===null,'Capacitor var ama yerel değil (web): köprü yok');
ok(yerelKopru({})===null,'web: Capacitor yok');
ok(yerelKopru({Capacitor:{isNativePlatform:()=>true,Plugins:{}}})===null,'eklenti kayıtlı değil: köprü yok');
ok(yerelKopru({Capacitor:{isNativePlatform(){throw new Error('x')}}})===null,'köprü hata verirse null (sayfa çökmez)');
ok(yerelKopru({get Capacitor(){throw new Error('x')}})===null,'Capacitor okunurken hata: null');

// Dil eşlemesi: arayüz dili önce, sonra tr-TR ve en-US, tekrar yok
ok(JSON.stringify(yerelDiller('tr'))==='["tr-TR","en-US"]','tr → tr-TR, en-US');
ok(JSON.stringify(yerelDiller('en'))==='["en-US","tr-TR"]','en → en-US önce');
ok(JSON.stringify(yerelDiller('de'))==='["de-DE","tr-TR","en-US"]','de → de-DE, tr-TR, en-US');
ok(JSON.stringify(yerelDiller('pt-BR'))==='["pt-BR","tr-TR","en-US"]','bölgeli kod ana dile eşlenir');
ok(yerelDiller('zh-TW')[0]==='zh-Hant'&&yerelDiller('zh')[0]==='zh-Hans','Çince: geleneksel/basitleştirilmiş');
ok(JSON.stringify(yerelDiller('el'))==='["tr-TR","en-US"]','Apple desteklemiyor (Yunanca): yalnız tr, en');
ok(JSON.stringify(yerelDiller(undefined))==='["tr-TR","en-US"]','dil yok: tr, en');

// Barkod yanıtı
ok(yerelBarkod({kodlar:[{deger:'8690504025207',tur:'ean13'}]})==='8690504025207','ilk geçerli kod');
ok(yerelBarkod({kodlar:[{deger:'abc'},{deger:'96385074',tur:'ean8'}]})==='96385074','geçersiz atlanır, sonraki alınır');
ok(yerelBarkod({kodlar:[{deger:'1234567'}]})===null&&yerelBarkod({kodlar:[{deger:'123456789012345'}]})===null,'8–14 hane dışı kod yok sayılır');
ok(yerelBarkod({kodlar:[]})===null&&yerelBarkod(null)===null&&yerelBarkod({kodlar:'x'})===null,'boş/bozuk yanıt: null');

// Güven 1'i aşamaz (bozma turu 17.12.2026 B10): bozuk yanıt güvenli sayılmaz
ok(!yerelGuvenli({text:'Su, şeker',guven:5})&&!yerelGuvenli({text:'Su',guven:1.0001})&&yerelGuvenli({text:'Su',guven:1}),'güven 1 üstü güvensiz, tam 1 güvenli');

// Köprü süresi (B4): dönmeyen köprü süre dolunca reddedilir, zamanında dönen geçer, hata aynen geçer
ok(YEREL_AYAR.sure>=3000&&YEREL_AYAR.sure<=20000,'köprü süresi 3–20 sn: '+YEREL_AYAR.sure);
ok(YEREL_AYAR.googleSure>=10000&&YEREL_AYAR.googleSure<=60000&&YEREL_AYAR.googleSure>YEREL_AYAR.sure,'Google isteği süresi 10–60 sn ve köprü süresinden uzun: '+YEREL_AYAR.googleSure);
(async()=>{
  const t0=Date.now();let e1=null;await yerelSureli(new Promise(()=>{}),50).catch(e=>{e1=e});
  ok(e1&&e1.message==='YEREL_SURE'&&Date.now()-t0<1000,'hiç dönmeyen köprü süre dolunca reddedilir');
  ok(await yerelSureli(new Promise(r=>setTimeout(()=>r(7),10)),200)===7,'zamanında dönen sonuç geçer');
  let e2=null;await yerelSureli(Promise.reject(new Error('x')),200).catch(e=>{e2=e});ok(e2&&e2.message==='x','köprü hatası aynen geçer');
  // Isınma (Android bozma turu 01.01.2027 O1): okuma süresi ısınma bitince başlar, ısınma beklemesi sınırlıdır ve hiç reddedilmez
  ok(YEREL_AYAR.isinma>=5000&&YEREL_AYAR.isinma<=15000,'ısınma bekleme sınırı 5–15 sn: '+YEREL_AYAR.isinma);
  const bek=ms=>new Promise(r=>setTimeout(r,ms));
  ok(await yerelSureli(bek(250).then(()=>9),60,bek(230))===9,'süre ısınma bitince başlar');
  const t1=Date.now();let e3=null;await yerelSureli(new Promise(()=>{}),60,bek(120)).catch(e=>{e3=e});
  ok(e3&&e3.message==='YEREL_SURE'&&Date.now()-t1>=170,'ısınma bittikten sonra süre yine dolar');
  let red=0;for(const p of [Promise.reject(new Error('x')),new Promise(()=>{}),bek(5)])await yerelIsinma(p,60).catch(()=>{red++});
  ok(red===0,'ısınma beklemesi hata, askıda ve başarıda çözülür: '+red);
  console.log(fail?`\n${fail} HATA`:'\ntüm testler geçti');
  process.exit(fail?1:0);
})();
