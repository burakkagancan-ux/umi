// js/yerel_oku.js birim testi (C-04, C-18): node test/yerel_oku.js
// Karma kuralın sınırları: eşik tam 0,80'de cihaz, altında Google; bozuk yanıt güvensiz; köprü yalnız uygulamada; dil eşlemesi; barkod seçimi.
const {YEREL_AYAR,yerelKopru,yerelDiller,yerelGuvenli,yerelMetin,yerelBarkod}=require('./yukle.js');
let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('HATA',m)}else console.log('ok  ',m)};

// Eşik: ölçümdeki değer (okuma.md §5); girdiler sabit sayılarla kurulur, eşiğe ayrıca sınır iddiası
ok(YEREL_AYAR.esik===0.80,'eşik 0,80 (17.12.2026 ölçümü; değişirse C-22 setinde yeniden ölçülür)');
ok(yerelGuvenli({text:'Su, şeker',guven:0.80})===true,'güven tam eşikte: cihaz sonucu kullanılır');
ok(yerelGuvenli({text:'Su, şeker',guven:0.7999})===false,'güven eşiğin hemen altında: Google');
ok(yerelGuvenli({text:'Su, şeker',guven:1})===true,'güven 1: cihaz');
ok(yerelGuvenli({text:'   \n',guven:0.99})===false,'boş metin güvenli sayılmaz (Google denenir)');
for(const [j,ad] of [[null,'null'],[{},'boş nesne'],[{text:'x'},'güven yok'],[{text:'x',guven:'0.9'},'güven metin'],[{text:'x',guven:NaN},'güven NaN'],
  [{text:'x',guven:Infinity},'güven sonsuz'],[{text:5,guven:0.9},'metin sayı']])
  ok(yerelGuvenli(j)===false,'bozuk yanıt güvensiz: '+ad);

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

console.log(fail?`\n${fail} HATA`:'\ntüm testler geçti');
process.exit(fail?1:0);
