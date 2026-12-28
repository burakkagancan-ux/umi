// Besin değeri tablosu (A-02): tutarlılık denetimi, Open Food Facts dönüşümü (uygulama, Worker ve off_al.py aynı sonucu verir),
// etiket metninden tablo ayrıştırma (satır satır, hücre hücre, sütun sütun okunmuş OCR; porsiyon/%RI sütunu; diller; içerik listesiyle aynı metin).
// Çalıştır: node test/besin.js
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
Object.assign(globalThis,require('./yukle.js'));global.B={besinPorNorm,besinPorsiyonPayi,besinDuzey,besinGorunum,besinMetinAnahtar,besinElleEkle,besinElleBul,BESIN_ESIK,besinOff,besinBirim,besinDiziden,besinDenetle,besinAyristir,besinSozluk,besinNorm,besinParcala,barkodOffBul,barkodSec,BESIN_ALAN,besinKayitNorm,besinKayitKopya,besinOzet,besinIstisnaBul,besinIcerikOgeleri,barkodOffKayit};
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('HATA',m)}};
const veri=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','besin.json'),'utf8'));
const S=B.besinSozluk(veri);
const ay=t=>B.besinAyristir(t,S);
const yakin=(a,b)=>a!=null&&Math.abs(a-b)<0.01;
const j=x=>JSON.stringify(x);
(async()=>{
// 1) Tutarlılık denetimi
let d=B.besinDenetle({kcal:505,yag:25.1,doymus:16,karb:68.75,seker:30.5,protein:3.2,tuz:0.1});
ok(d.durum==='tamam'&&!d.sorun.length&&!d.eksik.length,'tutarlı çikolata '+j(d));
d=B.besinDenetle({kcal:132,yag:0,doymus:0,karb:8.1,seker:8.1,lif:0,protein:0,tuz:0});   // gerçek OFF kaydı (ICE tea): kJ değeri kcal yazılmış
ok(d.durum==='suphe'&&d.sorun.includes('kj_kcal'),'kJ yerine kcal '+j(d));
ok(B.besinDenetle({kcal:300,yag:5,doymus:8,karb:50,seker:10,protein:10,tuz:1}).sorun.includes('doymus_yag'),'doymuş yağ > yağ');
ok(B.besinDenetle({kcal:300,yag:5,doymus:1,karb:20,seker:30,protein:10,tuz:1}).sorun.includes('seker_karb'),'şeker > karbonhidrat');
ok(B.besinDenetle({yag:60,karb:50,protein:5,tuz:1}).sorun.includes('toplam'),'toplam 100 g\'ı aşıyor');
ok(B.besinDenetle({kcal:250,yag:25,karb:68,protein:3,doymus:16,seker:30,tuz:0.1}).sorun.includes('enerji'),'enerji makrolarla uyuşmuyor (25 g yağ + 68 g karbonhidrat 250 kcal olamaz)');
ok(B.besinDenetle({tuz:150}).sorun.includes('yuz_asti'),'100 g\'da 150 g tuz');
ok(B.besinDenetle({kcal:3404}).sorun.includes('enerji_ust'),'100 g\'da 900 kcal üstü');
d=B.besinDenetle({kcal:43,yag:0,karb:3.6,seker:0.2,protein:0.4,tuz:0});   // bira: alkol 7 kcal/g, makrolardan hesaplanamaz → sorulur
ok(d.durum==='suphe','alkollü içecekte enerji denetimi geçmez (bilerek: sorulur)');
d=B.besinDenetle({kcal:828,yag:92,doymus:10,karb:0,seker:0,protein:0,tuz:0});
ok(d.durum==='tamam','sıvı yağ (100 ml, 92 g yağ) '+j(d));
d=B.besinDenetle({kcal:40,karb:10});
ok(d.durum==='tamam'&&j(d.eksik)===j(['yag','doymus','seker','tuz']),'eksik ana satırlar listelenir '+j(d));
ok(B.besinDenetle(null).durum==='yok'&&B.besinDenetle({}).durum==='yok','değer yok');
ok(B.besinDenetle({kcal:20,yag:0.1,doymus:0.1,karb:4,seker:4.05,protein:0.5,tuz:0.01}).durum==='tamam','yuvarlama payı (şeker 4,05 > karbonhidrat 4)');

// 2) Open Food Facts → bizim biçim; uygulama, Worker ve off_al.py aynı sonucu verir
const ornekler=[
  [{'energy-kcal_100g':505,fat_100g:25.1,'saturated-fat_100g':16,carbohydrates_100g:68.75,sugars_100g:30.5,proteins_100g:3.2,salt_100g:0.1,sodium_100g:0.04},'100 g'],
  [{'energy-kj_100g':2151.85,fat_100g:'25.1',sodium_100g:0.4},'45cl'],
  [{energy_100g:418.4,fiber_100g:3},'1,5 L'],
  [{fat_100g:-1,proteins_100g:'abc',salt_100g:''},''],
  [{},'250 g'],
  [{'energy-kcal_100g':0,sugars_100g:0},'1 lt'],
];
const W=await import(path.join(__dirname,'..','worker','src','barkod.js'));
const py=JSON.parse(execFileSync('python3',['-I','-c',`
import importlib.util,json,sys
sp=importlib.util.spec_from_file_location('o',sys.argv[1]);o=importlib.util.module_from_spec(sp);sp.loader.exec_module(o)
print(json.dumps([o.besin_al({'nutriments':n,'quantity':q}) for n,q in json.loads(sys.argv[2])]))`,path.join(__dirname,'..','off_al.py'),j(ornekler)]).toString());
ornekler.forEach(([nu,q],i)=>{
  const a=B.besinOff(nu,q),w=W.besinOff(nu,q),p=py[i];
  ok(j(a)===j(w),'Worker farklı #'+i+' '+j(a)+' / '+j(w));
  const norm=x=>x&&Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='number'?Math.round(v*1000)/1000:v]));
  ok(j(norm(a))===j(norm(p)&&Object.fromEntries(Object.keys(a||{}).map(k=>[k,norm(p)[k]]))),'off_al.py farklı #'+i+' '+j(a)+' / '+j(p));
});
let o=B.besinOff(ornekler[1][0],ornekler[1][1]);
ok(yakin(o.kcal,514.3)&&yakin(o.tuz,1)&&o.birim==='ml','kJ → kcal, sodyum → tuz, cl → ml '+j(o));
ok(B.besinOff({},'')===null&&B.besinOff(null)===null,'değersiz kayıt null');
ok(B.besinBirim('1,5 L')==='ml'&&B.besinBirim('45cl')==='ml'&&B.besinBirim('250 g')==='g'&&B.besinBirim('2 kg')==='g'&&B.besinBirim('205')==='','ambalaj birimi');
ok(j(B.besinDiziden([505,25.1,16,null,30.5,null,3.2,0.1,'g']))===j({kcal:505,yag:25.1,doymus:16,karb:null,seker:30.5,lif:null,protein:3.2,tuz:0.1,birim:'g'}),'kısa biçimden');

// 3) Barkod: besin OFF kaydından gelir; seçilen kaynak kendi veritabanımızsa OFF'tan eklenir
const off={u:{'8690504025207':['food','Çikolata','X',1700000000,{tr:'Kakao, şeker'},[505,25.1,16,68.75,30.5,null,3.2,0.1,'g']]}};
const r=B.barkodOffBul(off,'8690504025207');
ok(r.besin&&r.besin.kcal===505&&r.besin.birim==='g','uygulamadaki OFF kaydında besin');
const urun={kod:'8690504025207',kaynak:'urun',tur:'gida',ad:'',metin:{tr:'Kakao kitlesi, şeker'},dogrulandi:true};
const sec=B.barkodSec({urun,off:r},['tr']);
ok(sec.kaynak==='urun'&&sec.besin&&sec.besin.yag===25.1&&!urun.besin,'doğrulanmış katkı seçilir, besin OFF\'tan eklenir, asıl kayıt değişmez');
ok(B.barkodSec({off:{...r,metin:{}}},['tr']).besin.kcal===505,'içeriği olmayan üründe de besin taşınır');
ok(!B.barkodSec({urun},['tr']).besin,'OFF yoksa besin yok');
{ // topluluk tablosu (porsiyondan çevrilmiş, O-23) OFF içeriğine eklenince porsiyon aralığı da taşınır
  const top={kod:'8690504025207',kaynak:'urun',tur:'gida',metin:{},besin:{yag:14.5,birim:'g'},besinLt:{},besinPor:{m:55,u:'g',ara:{yag:[13.6,15.5]}},besinKaynak:'topluluk',besinT:9};
  const s2=B.barkodSec({off:{...r,besin:null},urun:top},['tr']);
  ok(s2&&s2.besinKaynak==='topluluk'&&s2.besinPor&&s2.besinPor.m===55,'topluluk tablosunun porsiyon bilgisi taşınır '+j(s2&&s2.besinPor));
  ok(s2.besinDogrulandi===false&&B.barkodSec({off:{...r,besin:null},urun:{...top,besinDogrulandi:true}},['tr']).besinDogrulandi===true,'topluluk tablosunun doğrulanma durumu taşınır (O-26)');
}
const offVeri=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','barkod_off.json'),'utf8'));
const bes=Object.values(offVeri.u).filter(x=>x.length>5&&x[5]!==null);
ok(!bes.length||j(offVeri.meta.besin_alan)===j([...B.BESIN_ALAN,'birim']),'barkod_off.json besin sırası js/besin.js ile aynı');
ok(bes.every(x=>x[5].length===9&&['g','ml',''].includes(x[5][8])),'barkod_off.json besin dizileri 9 öğe');
if(bes.length){
  const say={};bes.forEach(x=>{const dd=B.besinDenetle(B.besinDiziden(x[5]));say[dd.durum]=(say[dd.durum]||0)+1;dd.sorun.forEach(s=>say[s]=(say[s]||0)+1)});
  console.log('BİLGİ barkod_off.json: '+bes.length+' ürünün besin değeri var; denetim: '+j(say));
}

// 4) Sözlük: her ad tek alana gider; uzun ad kısa adı yutar
ok(S.ad['doymus yag']==='doymus'&&S.ad['yag']==='yag'&&S.ad['trans yag']==='_atla','Türkçe adlar');
ok(B.besinNorm('Eiweiß')==='eiweiss'&&B.besinNorm('Protéines')==='proteines'&&B.besinNorm('ŞEKERLER')==='sekerler'&&B.besinNorm('Белки')==='белки','harf/aksan duyarsız, Latin dışı alfabe korunur');

// 5) Etiket metninden tablo
const T1=`BESİN DEĞERLERİ   100 g'da   Porsiyon (30 g)   %BRD*
Enerji  2151 kJ / 505 kcal   645 kJ / 152 kcal   8%
Yağ  25,1 g   7,5 g   11%
Doymuş Yağ  16 g   4,8 g   24%
Karbonhidrat  68,8 g   20,6 g   8%
Şekerler  30,5 g   9,2 g   10%
Lif  1,2 g  0,4 g
Protein  3,2 g   1,0 g   2%
Tuz  0,1 g   0,03 g   2%
*Referans alım: ortalama bir yetişkin (8400 kJ/2000 kcal)`;
let a=ay(T1);
ok(a&&a.durum==='tamam'&&a.b.kcal===505&&a.b.yag===25.1&&a.b.doymus===16&&a.b.karb===68.8&&a.b.seker===30.5&&a.b.lif===1.2&&a.b.protein===3.2&&a.b.tuz===0.1&&a.birim==='g'&&a.sutun===0,'Türkçe tablo, 100 g ilk sütun '+j(a));
// porsiyon sütunu önde
a=ay(`Besin değerleri | Porsiyon (25 g) | 100 g
Enerji | 126 kcal | 505 kcal
Yağ | 6,3 g | 25,1 g
Doymuş yağ | 4 g | 16 g
Karbonhidrat | 17,2 g | 68,8 g
Şekerler | 7,6 g | 30,5 g
Protein | 0,8 g | 3,2 g
Tuz | 0,03 g | 0,1 g`);
ok(a&&a.sutun===1&&a.b.kcal===505&&a.b.yag===25.1&&a.b.tuz===0.1&&a.durum==='tamam','porsiyon sütunu önce: 100 g sütunu seçilir '+j(a));
// hücre hücre (OCR her hücreyi ayrı satıra yazmış)
a=ay(`Besin Öğeleri\n100 g\nEnerji\n2151 kJ\n505 kcal\nYağ\n25,1 g\nDoymuş yağ\n16 g\nKarbonhidrat\n68,8 g\nŞekerler\n30,5 g\nProtein\n3,2 g\nTuz\n0,1 g`);
ok(a&&a.durum==='tamam'&&a.b.kcal===505&&a.b.seker===30.5&&a.yontem==='satir','hücre hücre okunmuş tablo '+j(a));
// sütun sütun (önce bütün adlar, sonra bütün değerler): sıra tahmin, hep sorulur
a=ay(`100 g\nEnerji\nYağ\nDoymuş yağ\nKarbonhidrat\nŞekerler\nProtein\nTuz\n2151 kJ / 505 kcal\n25,1 g\n16 g\n68,8 g\n30,5 g\n3,2 g\n0,1 g`);
ok(a&&a.yontem==='sutun'&&a.durum==='suphe'&&a.sorun.includes('sutun_sira')&&a.b.kcal===505&&a.b.yag===25.1&&a.b.tuz===0.1,'sütun sütun okunmuş tablo: değerler doğru, durum şüpheli '+j(a));
// İngilizce, tek satıra akmış
a=ay('Nutrition: Typical values per 100g: Energy 1046kJ/250kcal, Fat 9.5g, of which saturates 4.1g, Carbohydrate 31g, of which sugars 2.3g, Fibre 2.0g, Protein 9.8g, Salt 1.2g');
ok(a&&a.durum==='tamam'&&a.b.kcal===250&&a.b.doymus===4.1&&a.b.seker===2.3&&a.b.tuz===1.2,'İngilizce tek satır '+j(a));
// Almanca: binlik ayırıcılı kJ
a=ay('Nährwerte pro 100 g: Brennwert 2.151 kJ / 505 kcal; Fett 25,1 g; davon gesättigte Fettsäuren 16 g; Kohlenhydrate 68,8 g; davon Zucker 30,5 g; Eiweiß 3,2 g; Salz 0,1 g');
ok(a&&a.durum==='tamam'&&a.b.kcal===505&&a.b.doymus===16&&a.b.protein===3.2,'Almanca '+j(a));
// Fransızca, doymamış yağlar atlanır
a=ay(`Valeurs nutritionnelles pour 100 g
Énergie 1580 kJ / 377 kcal
Matières grasses 12 g
dont acides gras saturés 5,2 g
Acides gras monoinsaturés 4 g
Glucides 58 g
dont sucres 20 g
Protéines 7 g
Sel 0,6 g`);
ok(a&&a.durum==='tamam'&&a.b.yag===12&&a.b.doymus===5.2&&a.b.karb===58,'Fransızca, tekli doymamış yağ yağa karışmaz '+j(a));
// Çok dilli satır (aynı değer iki dilde) sorun değil
a=ay(`100 g / 100 g\nEnerji / Energy 505 kcal\nYağ / Fat 25,1 g\nDoymuş yağ / Saturates 16 g\nKarbonhidrat / Carbohydrate 68,8 g\nŞekerler / Sugars 30,5 g\nProtein 3,2 g\nTuz / Salt 0,1 g`);
ok(a&&a.durum==='tamam'&&a.b.doymus===16,'çok dilli satır '+j(a));
// İçecek: 100 ml
a=ay('Besin değerleri (100 ml): Enerji 180 kJ / 42 kcal, Yağ 0 g, Doymuş yağ 0 g, Karbonhidrat 10,6 g, Şekerler 10,6 g, Protein 0 g, Tuz 0 g');
ok(a&&a.birim==='ml'&&a.b.seker===10.6&&a.durum==='tamam','içecek 100 ml '+j(a));
// Sıvı yağ: "Yağ 100 g" değerdir, başlık değil
a=ay('Besin değerleri 100 ml: Enerji 3404 kJ / 828 kcal, Yağ 92 g, Doymuş yağ 10 g, Karbonhidrat 0 g, Şekerler 0 g, Protein 0 g, Tuz 0 g');
ok(a&&a.b.yag===92&&a.durum==='tamam','sıvı yağ '+j(a));
a=ay('100 g: Enerji 900 kcal, Yağ 100 g, Doymuş yağ 50 g, Karbonhidrat 0 g, Protein 0 g, Tuz 0 g');
ok(a&&a.b.yag===100&&a.durum==='tamam','adın hemen ardındaki "100 g" değer '+j(a));
// Virgülü kaybolmuş sayı
a=ay(`100 g\nEnerji 505 kcal\nYağ 25,1 g\nDoymuş yağ 16 g\nKarbonhidrat 68,8 g\nŞekerler 30,5 g\nProtein 3,2 g\nTuz 01 g`);
ok(a&&a.durum==='suphe'&&a.sorun.includes('ondalik'),'"01 g" virgülü kaybolmuş olabilir '+j(a));
// Ondalık kaybı enerji denetimine takılır (25,1 → 251)
a=ay(`100 g\nEnerji 505 kcal\nYağ 251 g\nDoymuş yağ 16 g\nKarbonhidrat 68,8 g\nŞekerler 30,5 g\nProtein 3,2 g\nTuz 0,1 g`);
ok(a&&a.durum==='suphe','"25,1" "251" okunmuş '+j(a&&a.sorun));
// 100 g başlığı yok: ilk sütun alınır ama sorulur
a=ay(`Enerji 505 kcal\nYağ 25,1 g\nDoymuş yağ 16 g\nKarbonhidrat 68,8 g\nŞekerler 30,5 g\nProtein 3,2 g\nTuz 0,1 g`);
ok(a&&a.durum==='suphe'&&a.sorun.includes('yuz_yok')&&a.b.yag===25.1,'100 g başlığı yok '+j(a));
// "<0,5 g", sodyum (mg) → tuz
a=ay(`100 g\nEnerji 52 kcal\nYağ <0,5 g\nDoymuş yağ <0,1 g\nKarbonhidrat 12 g\nŞekerler 10 g\nProtein 0,3 g\nSodyum 400 mg`);
ok(a&&a.lt.yag&&a.lt.doymus&&a.b.yag===0.5&&yakin(a.b.tuz,1)&&a.durum==='tamam','"<" ve sodyum → tuz '+j(a));
// Enerjinin birimi adın yanında
a=ay(`100 g\nEnerji (kJ/kcal) 2151/505\nYağ (g) 25,1\nDoymuş yağ (g) 16\nKarbonhidrat (g) 68,8\nŞekerler (g) 30,5\nProtein (g) 3,2\nTuz (g) 0,1`);
ok(a&&a.b.kcal===505&&a.b.yag===25.1&&a.durum==='tamam','birim sütun başlığında "(kJ/kcal)", "(g)" '+j(a));
a=ay(`100 g\nEnerji 505\nYağ 25,1 g\nDoymuş yağ 16 g\nKarbonhidrat 68,8 g\nProtein 3,2 g\nTuz 0,1 g`);
ok(a&&a.sorun.includes('birim_yok')&&a.durum==='suphe','enerjinin birimi yok '+j(a));
// Aynı satır iki dilde farklı değerle
a=ay(`100 g\nEnerji 505 kcal\nYağ 25,1 g\nFat 52,1 g\nKarbonhidrat 68,8 g\nProtein 3,2 g\nTuz 0,1 g`);
ok(a&&a.sorun.includes('cok_satir')&&a.durum==='suphe','aynı satır farklı değer '+j(a));
// Trans yağ, nişasta yağa/karbonhidrata karışmaz
a=ay(`100 g\nEnerji 505 kcal\nYağ 25,1 g\nDoymuş yağ 16 g\nTrans yağ 0,2 g\nKarbonhidrat 68,8 g\nNişasta 30 g\nŞekerler 30,5 g\nProtein 3,2 g\nTuz 0,1 g`);
ok(a&&a.b.yag===25.1&&a.b.karb===68.8&&a.durum==='tamam','trans yağ ve nişasta atlanır '+j(a));
// İçerik listesi tek başına tablo değildir
ok(ay('İçindekiler: Şeker, kakao yağı (%20), fındık (%13), yağsız süt tozu, peynir altı suyu tozu, emülgatör (soya lesitini), tuz, aroma.')===null,'içerik listesi tablo sayılmaz');
ok(ay('Su, şeker, tuz')===null&&ay('')===null&&ay(null)===null,'boş ve kısa metin');
// İçerik listesi + tablo aynı fotoğrafta: listedeki "yağ", "tuz" tabloyu bozmaz, "100 g" başlık olarak bulunur
a=ay(`İçindekiler: şeker, bitkisel yağ (palm, %25), kakao, süt tozu, tuz. Besin değerleri 100 g: Enerji 2151 kJ / 505 kcal, Yağ 25,1 g, Doymuş yağ 16 g, Karbonhidrat 68,8 g, Şekerler 30,5 g, Protein 3,2 g, Tuz 0,1 g`);
ok(a&&a.durum==='tamam'&&a.b.yag===25.1&&a.b.tuz===0.1&&a.birim==='g','içerik listesi + tablo '+j(a));
a=ay(`İçindekiler: şeker, bitkisel yağ, tuz\nBesin değerleri 100 g\nEnerji 505 kcal\nYağ 25,1 g\nDoymuş yağ 16 g\nKarbonhidrat 68,8 g\nŞekerler 30,5 g\nProtein 3,2 g\nTuz 0,1 g`);
ok(a&&a.durum==='tamam'&&a.b.tuz===0.1&&a.birim==='g','içerik listesi satırı + tablo (satır sonuyla) '+j(a));
// E kodu sayı değildir: içerik listesinde satır adının ardından gelen E kodu değer sanılmaz
a=ay('Şeker, E330\nBesin değerleri 100 g\nEnerji 505 kcal\nYağ 25,1 g\nDoymuş yağ 16 g\nKarbonhidrat 68,8 g\nŞekerler 30,5 g\nProtein 3,2 g\nTuz 0,1 g');
ok(a&&a.b.seker===30.5&&!a.sorun.includes('cok_satir')&&a.durum==='tamam','"Şeker, E330" şekerler 330 g olmaz '+j(a));
ok(ay('Şeker, E 150c, tuz, E1422')===null,'yalnızca E kodlu içerik listesi tablo değil');
// Gerçek OFF kaydındaki tutarsızlık metinden de yakalanır
a=ay('100 ml: Enerji 132 kcal, Yağ 0 g, Doymuş yağ 0 g, Karbonhidrat 8,1 g, Şekerler 8,1 g, Protein 0 g, Tuz 0 g');
ok(a&&a.sorun.includes('kj_kcal'),'kJ yerine kcal (metin) '+j(a&&a.sorun));
// Hız: uzun metin
const uzun=(T1+'\n').repeat(40);const t0=process.cpuUsage().user;for(let i=0;i<20;i++)ay(uzun);
// İşlemci süresi, duvar saati değil: makine yüklüyken (paralel derleme) kod aynıyken düşüyordu (gözlem 0127, 0323)
const cpu=(process.cpuUsage().user-t0)/1000;ok(cpu<2000,'hız: 20 uzun metin '+cpu.toFixed(0)+' ms işlemci');
// 4) Renkli gösterim (3. adım): eşikler (Birleşik Krallık FoP 2016, Ek 3), sınırlar, "<" değer, birim ve şüphede renk yok
const dz=B.besinDuzey;
ok(dz('yag',3,false,'g')==='dusuk'&&dz('yag',3.01,false,'g')==='orta'&&dz('yag',17.5,false,'g')==='orta'&&dz('yag',17.51,false,'g')==='yuksek','yağ sınırları (≤3 düşük, >17,5 yüksek)');
ok(dz('doymus',1.5,false,'g')==='dusuk'&&dz('doymus',5.1,false,'g')==='yuksek'&&dz('seker',22.5,false,'g')==='orta'&&dz('seker',22.6,false,'g')==='yuksek','doymuş yağ ve şeker sınırları');
ok(dz('tuz',0.3,false,'g')==='dusuk'&&dz('tuz',1.5,false,'g')==='orta'&&dz('tuz',1.51,false,'g')==='yuksek','tuz sınırları (gıda)');
ok(dz('seker',4,false,'ml')==='orta'&&dz('seker',4,false,'g')==='dusuk'&&dz('tuz',0.8,false,'ml')==='yuksek'&&dz('yag',1.5,false,'ml')==='dusuk','içecek eşikleri ayrı (100 ml)');
ok(dz('tuz',0.5,true,'g')===null&&dz('tuz',0.25,true,'g')==='dusuk','"<" değer: eşiğin altında kalıyorsa düşük, değilse bilinmiyor');
ok(dz('yag',10,false,'')===null&&dz('kcal',500,false,'g')===null&&dz('karb',50,false,'g')===null,'birim yoksa ya da renklenmeyen satırda düzey yok');
const cik={kcal:505,yag:25.1,doymus:16,karb:68.75,seker:30.5,protein:3.2,tuz:0.1};
let g=B.besinGorunum({b:cik,birim:'g',sorun:[]});
ok(g.renk&&j(g.satir.map(s=>s.duzey))===j(['yuksek','yuksek','yuksek','dusuk'])&&g.enerji===505,'tutarlı çikolata renkli '+j(g));
g=B.besinGorunum({b:cik,birim:'',sorun:[]});
ok(!g.renk&&g.neden==='birim'&&g.satir.every(s=>s.duzey===null),'birim bilinmiyorsa renk yok, sorulur');
g=B.besinGorunum({b:cik,birim:'g',sorun:['yuz_yok']});
ok(!g.renk&&g.neden==='suphe'&&g.satir.every(s=>s.duzey===null)&&g.sorun.includes('yuz_yok'),'ayrıştırma şüphesinde renk yok');
g=B.besinGorunum({b:cik,birim:'g',sorun:['yuz_yok'],onay:true});
ok(g.renk,'kullanıcı onaylayınca ayrıştırma şüphesi kalkar');
const bira={kcal:43,yag:0,doymus:0,karb:3.6,seker:0.2,protein:0.4,tuz:0};
ok(!B.besinGorunum({b:bira,birim:'ml'}).renk&&B.besinGorunum({b:bira,birim:'ml',onay:true}).renk,'alkollü içecek: enerji tutmaz, onayla renk');
const ters={kcal:300,yag:5,doymus:8,karb:50,seker:10,protein:10,tuz:1};
ok(!B.besinGorunum({b:ters,birim:'g',onay:true}).renk,'çelişkili değer (doymuş > yağ) onayla da renklenmez');
ok(B.besinGorunum(null)===null&&B.besinGorunum({b:{}})===null,'değer yok');
g=B.besinGorunum({b:{kcal:40,karb:10,seker:4},birim:'g'});
ok(g.renk&&g.satir.filter(s=>s.v==null).length===3&&g.satir[2].duzey==='dusuk','eksik satır boş, olan renkli');
// Kartta bütün satırlar (02.11.2026): etiket sırası, karbonhidrat/lif/protein düzeysiz, okunmayanı yok; renkli dördü her zaman (boş da olsa)
ok(g.tum.map(s=>s.alan+':'+s.v+':'+s.duzey).join()==='yag:null:null,doymus:null:null,karb:10:null,seker:4:dusuk,tuz:null:null'&&g.tum[3]===g.satir[2],'tum: okunmayan karb/lif/protein yok, renkli dört aynı nesne '+j(g.tum));
g=B.besinGorunum({b:{yag:3,doymus:1,karb:70,seker:4,lif:0,protein:9,tuz:0.9},lt:{lif:true},birim:'g'});
ok(g.tum.map(s=>s.alan).join()==='yag,doymus,karb,seker,lif,protein,tuz'&&g.tum[4].v===0&&g.tum[4].lt&&g.tum.filter(s=>s.duzey).length===4,'tum: etiket sırası, lif 0 ve "<" korunur, yalnızca dört satır düzeyli '+j(g.tum));
// Metinden uçtan uca: tablo + renk
g=B.besinGorunum(ay(T1));
ok(g&&g.renk&&g.satir[0].duzey==='yuksek','etiket metninden renk '+j(g&&g.satir));
// Eşikler kaynakla aynı (kılavuz Tablo 2 ve 3)
ok(j(B.BESIN_ESIK.g)===j({yag:[3,17.5],doymus:[1.5,5],seker:[5,22.5],tuz:[0.3,1.5]})&&j(B.BESIN_ESIK.ml)===j({yag:[1.5,8.75],doymus:[0.75,2.5],seker:[2.5,11.25],tuz:[0.3,0.75]}),'eşik değerleri');
// Elle düzeltme kaydı: metne bağlı, en yeni önde, sınırlı
const k1=B.besinMetinAnahtar('gida','Şeker, tuz'),k2=B.besinMetinAnahtar('gida',' Şeker, tuz \n');
ok(k1===k2&&k1!==B.besinMetinAnahtar('gida','Şeker, tuzu')&&k1!==B.besinMetinAnahtar('koz','Şeker, tuz'),'anahtar metne ve türe bağlı (kenar boşluğu sayılmaz)');
let L=B.besinElleEkle([],k1,{b:cik,birim:'g',t:1});L=B.besinElleEkle(L,'x',{b:bira,birim:'ml',t:2});L=B.besinElleEkle(L,k1,{b:bira,birim:'ml',t:3});
ok(L.length===2&&L[0].k===k1&&L[0].t===3&&B.besinElleBul(L,k1).birim==='ml'&&B.besinElleBul(L,'yok')===null,'aynı metin tek kayıt, en yeni önde');
for(let i=0;i<150;i++)L=B.besinElleEkle(L,'k'+i,{b:cik,birim:'g'});
ok(L.length===100&&L[0].k==='k149','en çok 100 kayıt');
ok(B.besinElleBul('bozuk',k1)===null&&B.besinElleEkle(null,k1,{b:cik}).length===1,'bozuk depo');
// temiz: değerler doğrulanmış okuma kökeninde kaydedildi (katkıya yalnız o gidebilir). Yalnız açık true taşınır; yeniden kayıt bayraksızsa bayrak düşer
{let T=B.besinElleEkle([],k1,{b:cik,birim:'g',t:1,temiz:true});
 ok(B.besinElleBul(T,k1).temiz===true,'temiz:true saklanır');
 ok(['temiz' in B.besinElleEkle([],k1,{b:cik,birim:'g',t:1})[0],'temiz' in B.besinElleEkle([],k1,{b:cik,temiz:false})[0],'temiz' in B.besinElleEkle([],k1,{b:cik,temiz:1})[0],'temiz' in B.besinElleEkle([],k1,{b:cik,temiz:'true'})[0]].every(x=>x===false),'temiz: true dışındaki değer saklanmaz');
 T=B.besinElleEkle(T,k1,{b:bira,birim:'ml',t:2});
 ok(T.length===1&&B.besinElleBul(T,k1).temiz===undefined,'aynı metne bayraksız yeniden kayıt: temiz düşer');
 ok(B.besinKayitNorm({b:cik,birim:'g',kaynak:'elle',temiz:true}).temiz===undefined&&B.besinKayitKopya({k:{b:cik,lt:{},birim:'g',sorun:[],onay:true},kaynak:'elle',temiz:true}).temiz===undefined,'kayıt kopyası temiz taşımaz (kayıttan gelen elle değer katkıya gitmez)');}
// Kayıtlı ürünle saklanan tablo (besinKayitNorm, besinKayitKopya) ve karşılaştırma/paylaşım özeti (besinOzet)
{
  const bb={kcal:250,yag:12,doymus:6,karb:30,seker:20,lif:1,protein:4,tuz:0.2};
  const kop=B.besinKayitKopya({k:{b:bb,lt:{tuz:true},birim:'g',sorun:[]},kaynak:'off',t:5});
  ok(kop&&kop.kaynak==='off'&&kop.t===5&&kop.birim==='g'&&kop.lt.tuz===true&&kop.b.yag===12&&kop.onay===false,'kopya kaynağıyla: '+j(kop));
  ok(B.besinKayitKopya(null)===null,'kaynak yoksa kopya yok');
  ok(B.besinKayitNorm(null)===null&&B.besinKayitNorm({b:{}})===null&&B.besinKayitNorm({b:{yag:'x'}})===null,'değersiz ya da bozuk tablo atılır');
  const nr=B.besinKayitNorm({b:{yag:3,tuz:1e9,zehir:5},lt:{yag:true,tuz:true,kcal:true},birim:'kg',sorun:['enerji','<script>',5],onay:'evet',kaynak:'baska',t:-1});
  ok(nr&&nr.b.yag===3&&nr.b.tuz===null&&!('zehir' in nr.b)&&j(nr.lt)==='{"yag":true}'&&nr.birim===''&&j(nr.sorun)==='["enerji"]'&&nr.onay===false&&nr.kaynak==='etiket'&&!('t' in nr),'yedekten gelen tablo temizlenir: '+j(nr));
  ok(B.besinKayitNorm({b:{yag:-1},birim:'g'}).b.yag===-1,'eksi değer korunur (denetim şüpheli yapsın)');
  const oz=B.besinOzet({b:bb,lt:{},birim:'g',sorun:[]});
  ok(oz&&oz.birim==='g'&&oz.satir.map(s=>s.alan+':'+s.duzey).join()==='yag:orta,doymus:yuksek,seker:orta,tuz:dusuk','özet düzeyleri: '+j(oz));
  ok(B.besinOzet({b:bb,lt:{},birim:'',sorun:[]})===null,'birim bilinmiyorsa özet yok');
  ok(B.besinOzet({b:Object.assign({},bb,{doymus:20}),lt:{},birim:'g',sorun:[]})===null,'şüpheli tabloda özet yok');
  ok(B.besinOzet({b:{yag:12,tuz:0.2},lt:{},birim:'g',sorun:[]}).satir.length===2,'okunmayan satır özete girmez');
}
// 7) Porsiyon başına etiket (O-23): ABD ve Kanada; porsiyon büyüklüğüyle 100 g'a çevrilir, yuvarlama aralığı düzeyi belirsiz yapabilir
{
  const US=`Nutrition Facts
8 servings per container
Serving size 2/3 cup (55g)
Amount per serving
Calories 230
% Daily Value*
Total Fat 8g 10%
Saturated Fat 1g 5%
Trans Fat 0g
Cholesterol 0mg 0%
Sodium 160mg 7%
Total Carbohydrate 37g 13%
Dietary Fiber 4g 14%
Total Sugars 12g
Includes 10g Added Sugars 20%
Protein 3g
Vitamin D 2mcg 10%
* The % Daily Value (DV) tells you how much a nutrient in a serving of food contributes to a daily diet. 2,000 calories a day is used for general nutrition advice.`;
  let r=ay(US);
  ok(r&&r.por&&r.por.m===55&&r.por.u==='g'&&r.birim==='g'&&!r.sorun.includes('yuz_yok'),'ABD etiketi: porsiyon 55 g okunur, 100 g başlığı sorunu yok '+j(r));
  ok(r&&yakin(r.b.kcal,418.18)&&yakin(r.b.yag,14.55)&&yakin(r.b.doymus,1.82)&&yakin(r.b.karb,67.27)&&yakin(r.b.seker,21.82)&&yakin(r.b.lif,7.27)&&yakin(r.b.protein,5.45)&&yakin(r.b.tuz,0.73),'ABD: Calories kcal, eklenmiş şeker değil toplam şeker, sodyum mg → tuz, 100 g\'a çevrilir '+j(r&&r.b));
  ok(r&&r.durum==='tamam','ABD: tutarlı '+j(r&&r.sorun));
  // yağ 8 g (±0,25) → 14,1–15,0 g: orta; doymuş 1 g (±0,25) → 1,36–2,27: eşik 1,5 içinde → düzey yok; şeker 12 g (±0,5) → 20,9–22,7: eşik 22,5 içinde → yok
  let g=B.besinGorunum(r);
  ok(g&&g.renk&&g.por&&g.por.m===55&&g.satir.map(s=>s.alan+':'+s.duzey).join()==='yag:orta,doymus:null,seker:null,tuz:orta','ABD: yuvarlama aralığı eşiği kesen satır renksiz '+j(g&&g.satir));
  ok(yakin(r.por.ara.tuz[0],0.705)&&yakin(r.por.ara.tuz[1],0.75),'sodyum 160 mg ±5 mg → tuz aralığı '+j(r.por.ara.tuz));
  const CA=`Nutrition Facts
Valeur nutritive
Per 1 cup (250 mL) / pour 1 tasse (250 mL)
Calories 110
% Daily Value* / % valeur quotidienne*
Fat / Lipides 0 g 0 %
Saturated / saturés 0 g
+ Trans / trans 0 g 0 %
Carbohydrate / Glucides 26 g
Fibre / Fibres 0 g 0 %
Sugars / Sucres 22 g 22 %
Protein / Protéines 2 g
Cholesterol / Cholestérol 0 mg
Sodium 0 mg 0 %
Potassium 450 mg 10 %`;
  r=ay(CA);
  ok(r&&r.por&&r.por.m===250&&r.birim==='ml'&&yakin(r.b.kcal,44)&&r.b.yag===0&&yakin(r.b.seker,8.8)&&r.b.tuz===0&&r.durum==='tamam','Kanada (iki dilli, mL): 100 ml\'ye çevrilir '+j(r));
  g=B.besinGorunum(r);
  ok(g&&g.satir.map(s=>s.alan+':'+s.duzey).join()==='yag:dusuk,doymus:dusuk,seker:orta,tuz:dusuk','Kanada: 0 g (0–0,5 g/porsiyon) düşük kalır '+j(g&&g.satir));
  // 100 g sütunu olan etiket değişmez: "Per 100g" başlığı porsiyon sanılmaz
  r=ay('Nutrition information\nTypical values Per 100g Per 30g serving\nEnergy 1615kJ/383kcal 485kJ/115kcal\nFat 2.0g 0.6g\nof which saturates 0.4g 0.1g\nCarbohydrate 84g 25g\nof which sugars 37g 11g\nFibre 2.5g 0.8g\nProtein 4.5g 1.4g\nSalt 0.75g 0.23g');
  ok(r&&!r.por&&r.b.kcal===383&&r.b.yag===2&&r.b.tuz===0.75&&r.durum==='tamam','100 g sütunlu etikette porsiyon çevrilmez '+j(r));
  // Porsiyon büyüklüğü okunamayan porsiyon etiketi eskisi gibi şüpheli
  r=ay('Amount per serving\nCalories 230\nTotal Fat 8g\nSodium 160mg\nTotal Sugars 12g');
  ok(r&&!r.por&&r.sorun.includes('yuz_yok')&&r.b.kcal===230,'porsiyon gramı yoksa çevrilmez, şüpheli '+j(r));
  // "%" yalnızca aynı satırdaki sayıya bağlanır
  ok(B.besinParcala('Calories 230\n% Daily Value')[1].u==='','satır sonundaki % sayıya bağlanmaz');
  // Yuvarlama payı (FDA 21 CFR 101.9(c))
  ok(j(B.besinPorsiyonPayi('yag',0,false))==='[0,0.5]'&&j(B.besinPorsiyonPayi('yag',3,false))==='[2.75,3.25]'&&j(B.besinPorsiyonPayi('yag',8,false))==='[7.5,8.5]','yağ yuvarlaması');
  ok(j(B.besinPorsiyonPayi('seker',1,true))==='[0,1]'&&j(B.besinPorsiyonPayi('seker',12,false))==='[11.5,12.5]','şeker yuvarlaması ve "<1 g"');
  // besinDuzey: aralığın iki ucu aynı düzeyde değilse bilinmiyor
  ok(B.besinDuzey('seker',4,false,'g',[3,4.5])==='dusuk'&&B.besinDuzey('seker',4.9,false,'g',[4,6])===null,'aralıkla düzey');
  // Kayıt, Worker ve uygulama aynı süzgeç
  const W=await import(path.join(__dirname,'..','worker','src','barkod.js'));
  const pors=[{m:55,u:'g',ara:{yag:[13.6,15.5],tuz:[0.7,0.75]}},{m:0,u:'g'},{m:55,u:'kg'},{m:5000,u:'g'},{m:30,u:'ml',ara:{yag:[2,1],seker:'x',tuz:[0,1],zehir:[0,1]}},null,'x'];
  pors.forEach(x=>ok(j(B.besinPorNorm(x))===j(W.besinPorNorm(x)),'porsiyon süzgeci Worker ile aynı: '+j(x)));
  ok(j(B.besinPorNorm(pors[4]))==='{"m":30,"u":"ml","ara":{"tuz":[0,1]}}','bozuk aralık atılır');
  const kk=B.besinKayitKopya({k:ay(US),kaynak:'etiket'});
  ok(kk&&kk.por&&kk.por.m===55&&j(B.besinGorunum(kk).satir.map(s=>s.duzey))==='["orta",null,null,"orta"]','kayıtlı üründe porsiyon aralığı korunur '+j(kk&&kk.por));
  const wk=W.besinKatki({b:ay(US).b,lt:{},birim:'g',por:ay(US).por});
  ok(wk&&wk.por&&wk.por.m===55&&!('por' in W.besinKatki({b:{yag:1,tuz:1},birim:'g'})),'Worker porsiyon bilgisini saklar '+j(wk&&wk.por));
}
// 6) Gerçek etiket seti (A-02 4. adım, test/veri/besin_etiketler.json; ölçüm: node test/olcum_besin.js): emin olunmayan renk gösterilmez.
// Renk gösterilen her satırın düzeyi, fotoğraftan elle okunan değerin düzeyiyle aynı olmalı.
{
  const E=JSON.parse(fs.readFileSync(path.join(__dirname,'veri','besin_etiketler.json'),'utf8')).etiketler;
  for(const e of E){
    const r=ay(e.metin);if(!r)continue;
    const g=B.besinGorunum({b:r.b,lt:r.lt,birim:r.birim,sorun:r.sorun,por:r.por});if(!g||!g.renk)continue;
    const c=e.porsiyon?100/e.porsiyon:1;
    for(const s of g.satir){if(!s.duzey)continue;const v=e.d[B.BESIN_ALAN.indexOf(s.alan)];
      ok(v!=null&&B.besinDuzey(s.alan,v*c,false,e.birim||'g')===s.duzey,`gerçek etiket ${e.id} (${e.ad}): ${s.alan} ${s.v} → ${s.duzey}, etikette ${v}`)}
  }
  // Düzeltmeler: başlık sırası karışık (porsiyon sütunu 100 g sanılıyordu), kayık satır (kJ/kcal tutmuyor), "Tuz/Sodyum" tek satır, alt alta adlar
  const bul=id=>ay(E.find(e=>e.id===id).metin);
  let r=bul('IMG_3955');ok(r&&r.b.yag===17.2&&r.b.tuz===1.6&&r.durum==='tamam','başlıkta porsiyon önce okunmuş: 100 g sütunu değerlerden bulunur '+j(r&&r.b));
  r=bul('IMG_3952');ok(r&&r.b.seker===9.1&&r.durum==='tamam','porsiyon (50g) sütunu 100 g sanılmaz '+j(r&&r.b));
  r=bul('IMG_3951');ok(r&&r.sorun.includes('enerji_cift')&&r.durum==='suphe','kJ/kcal tutmayan enerji hücresi (satırlar kaymış) şüpheli '+j(r&&r.sorun));
  r=bul('IMG_3935');ok(r&&r.b.tuz===0.78,'"Tuz/Sodyum 0.78/0.31": tuz 0,78 '+j(r&&r.b));
  r=bul('IMG_3954');ok(r&&r.sorun.includes('sutun_sira'),'adlar alt alta, değerler son satırda: şüpheli '+j(r&&r.sorun));
  r=ay('Enerji ve Besin Öğeleri 1 porsiyon için 100 g için\nYağ 4,3 g 17,2 g\nDoymuş yağ 0,4 g 1,7 g\nŞekerler 2,0 g 7,8 g\nTuz 0,4 g 1,6 g');
  ok(r&&r.sorun.includes('sutun_belirsiz')&&r.durum==='suphe','porsiyon gramı yoksa 100 g sütunu doğrulanamaz: şüpheli '+j(r&&r.sorun));
}
// 7) Renk gösterilmeyen ürün tipleri (A-08; kaynak/besin_istisna.json, AB 1169/2011 Ek V = TGK Etiketleme Ek-14, bebek AB 609/2013)
{
  const S=B.besinSozluk(JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','besin.json'),'utf8')));
  const tip=(g)=>{const r=B.besinIstisnaBul(g,S);return r?r.id:null};
  ok(S.istisna&&S.istisna.tip.length>=7,'data/besin.json istisna tipleri yüklü');
  // İçerik listesinden: bütün öğeler o tipin adları (dolgu sözcükleri ve yüzdeler atılır)
  [['İçindekiler: Kimyon, karabiber, pul biber.','baharat'],['İÇİNDEKİLER: KİMYON','baharat'],['Ingredients: ground cinnamon.','baharat'],
   ['Ingredients: Cumin, black pepper, chilli flakes.','baharat'],['İçindekiler: Öğütülmüş karabiber (%100).','baharat'],
   ['İÇİNDEKİLER: İyotlu tuz (potasyum iyodat).','tuz'],['İçindekiler: Tuz, topaklanmayı önleyici (E535).','tuz'],
   ['İçindekiler: Üzüm sirkesi (asitlik %4).','sirke'],['İçindekiler: Elma sirkesi, su.','sirke'],
   ['İçindekiler: Siyah çay.','cay'],['İçindekiler: Siyah çay, bergamot aroması.','cay'],['İçindekiler: %100 Arabica kahve.','kahve'],
   ['İçindekiler: Tatlandırıcılar (sorbitol, ksilitol), sakız mayası, aroma.','sakiz'],['Ingredients: sweeteners, gum base, flavourings.','sakiz'],
   ['6. aydan itibaren. İçindekiler: pirinç unu.','bebek'],['From 6 months. Ingredients: rice.','bebek'],['Devam formülü. İçindekiler: süt.','bebek'],
   ['paprika','baharat'],['Siyah çay','cay'],   // barkoddaki içerik metni (başlıksız)
   ['İçerik: Pul biber.','baharat'],['Malzemeler: kimyon, kekik.','baharat'],['İçindekiler: Kim-\nyon, karabiber.','baharat'],['İçindekiler: Sodyum klorür.','tuz'],
   ['İçindekiler: Tuz, topaklanmayı önleyici (E 535).','tuz'],['İçindekiler: %100 Arabica kahve çekirdekleri.','kahve'],['İçindekiler: Yeşil çay, limon aroması.','cay']
  ].forEach(([m,b])=>ok(tip({metin:m,birim:'g'})===b,'tip '+b+': '+m+' → '+tip({metin:m,birim:'g'})));
  // Olumsuz: tip sayılmaz, bugünkü davranış (karışık içerik, başka bileşen, bal uyarısı, boş)
  ['İçindekiler: Domates, şeker, sirke, tuz, baharat.','İçindekiler: Yer fıstığı, tuz.','İçindekiler: Su, kahve, şeker, süt tozu.',
   'İçindekiler: Kahve, şeker.','Çiçek balı. 1 yaşından küçük bebeklere verilmemelidir.','Ingredients: Black pepper, salt.','İçindekiler: Soğan.',
   'İçindekiler: Kimyon, 50 g','','İçindekiler: Su.','Ingredients: water, flavouring.','İçindekiler: Bebek bisküvisi değildir, buğday unu, şeker.','İçindekiler: Sakız tadında şeker, glikoz şurubu.',
   // bozma turu (21.10.2026): sucuğun başlıksız metni ilk cümlesiyle baharat sayılıyordu; olumsuz bebek cümleleri; tuzda çeşni E kodu; oyuncak/bal ayı
   'Baharat karışımı. Dana eti ve yağı.','Bebek maması olarak kullanılmaz. İçindekiler: peynir altı suyu tozu.','Not to be used as infant formula. Ingredients: whey.',
   'Bebek maması yerine kullanılmaz.','36 aydan itibaren. Küçük parçalar içerir.','Bal 12 aydan itibaren tüketilebilir.','İçindekiler: Tuz, E621.'
  ].forEach(m=>ok(tip({metin:m,birim:'g'})===null,'tip yok: '+m+' → '+tip({metin:m,birim:'g'})));
  // Kategori (OFF): gerçek barkod kayıtları (data/barkod_off.json) ve hariç etiket / adda hariç sözcük / sıvı
  const U=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','barkod_off.json'),'utf8')).u;
  const kayit=k=>{const r=B.barkodOffKayit(k,U[k]);const b=r&&r.besin;return {kat:r?r.kat:[],ad:r?r.ad:'',metin:r?Object.values(r.metin)[0]||'':'',birim:b?b.birim:''}};
  [['8699118059905','baharat'],['8697447040519','kahve'],['8682287820094','kahve'],['8690105000436','cay'],['4009900531221','sakiz'],['8690770322215','maya']]
    .forEach(([k,b])=>ok(U[k]&&tip(kayit(k))===b,'gerçek barkod '+k+' ('+(U[k]&&U[k][1])+') → '+b+': '+tip(kayit(k))));
  [['8680181084857','sucuk (içerik metni "Baharat karışımı. Dana eti ve yağı.")'],['8691573007194','salça (OFF\'ta baharat kategorisinde, adda "salçası")'],['8693440010849','soğuk kahve (adda "soğuk")'],['8690508601841','ketçap']]
    .forEach(([k,n])=>ok(U[k]&&tip(kayit(k))===null,'gerçek barkod '+k+' '+n+': tip yok → '+tip(kayit(k))));
  ok(tip({kat:['en:coffees','en:coffee-drinks'],ad:'Kahve'})===null,'hariç etiket (kahve içeceği) tipi kaldırır');
  ok(tip({kat:['en:teas'],ad:'Çay',birim:'ml'})===null&&tip({kat:['en:teas'],ad:'Çay',birim:'g'})==='cay','100 ml değerinde (içecek) kuru çay notu yok');
  ok(tip({kat:['en:teas'],ad:'Çay',birim:''})===null&&tip({metin:'İçindekiler: Siyah çay.'})===null,'birim bilinmiyorsa kuru çay/kahve tipi yok: önce birim sorulur (bozma turu)');
  [['en:spices','Baharatlı Ketçap'],['en:spices','Domates Çorbası'],['en:spices','Tavuk Bulyon'],['en:spices','Baharatlı Cips'],['en:coffees','Ice Coffee'],['en:coffees','Coffee Creamer'],
   ['en:teas','Peach Tea Drink'],['en:teas','Granül Çay Limonlu']].forEach(([k,a])=>ok(tip({kat:[k],ad:a,birim:'g'})===null,'kategoride hariç ad: '+a+' → '+tip({kat:[k],ad:a,birim:'g'})));
  ok(tip({kat:['en:coffees'],metin:'Kahve, şeker'})===null,'kategori kahve ama içerikte şeker: tip yok (Ek V 7-8: başka bileşen yok)');
  ok(tip({kat:['en:herbal-teas'],ad:'Bebek Rezene Çayı',metin:'4. aydan itibaren'})==='bebek','bebek işareti çay kategorisinden önce gelir');
  // Gösterim: tip varsa düzey yok, renk yok, birim sorulmaz; özet (karşılaştırma, paylaşım kartı) yok; kayıtla taşınır
  const k={b:{kcal:330,yag:15,doymus:2,karb:40,seker:8,lif:10,protein:12,tuz:0.1},lt:{},birim:'g',sorun:[]};
  let G=B.besinGorunum({...k,tip:'baharat'});
  ok(G.renk===false&&G.tip==='baharat'&&G.satir.every(s=>s.duzey===null)&&G.satir.find(s=>s.alan==='yag').v===15,'tip: değerler kalır, düzey yok '+j(G.satir));
  ok(B.besinGorunum(k).renk===true&&!('tip' in B.besinGorunum(k)),'tip yoksa bugünkü davranış');
  ok(B.besinGorunum({...k,birim:'',tip:'tuz'}).neden==='','tip varken birim sorulmaz');
  ok(B.besinOzet({...k,tip:'baharat'})===null&&B.besinOzet(k)!==null,'tipte karşılaştırma ve paylaşım özeti yok');
  const kk=B.besinKayitNorm({...k,kaynak:'etiket',tip:'cay'});ok(kk&&kk.tip==='cay','kayıt tipi taşır');
  ok(!('tip' in B.besinKayitNorm({...k,tip:'<script>'}))&&!('tip' in B.besinKayitNorm({...k,tip:7})),'kayıtta geçersiz tip atılır');
  ok(B.besinKayitKopya({k:{...k,tip:'sirke'},kaynak:'etiket',t:1}).tip==='sirke','ekrandaki tip kayda kopyalanır');
  // Gerçek etiket seti (34 Türk etiketi): hiçbiri istisna tipi değil, renkler değişmez
  const E=JSON.parse(fs.readFileSync(path.join(__dirname,'veri','besin_etiketler.json'),'utf8')).etiketler;
  ok(E.every(e=>tip({metin:e.metin})===null),'gerçek etiket setinde istisna tipi yok: '+E.filter(e=>tip({metin:e.metin})).map(e=>e.id));
}
// Konumdan tablo (A-02 / O-27): Vision metni tabloyu sütun sütun verse de sözcük kutularının konumundan satırlar kurulur
{
  // Yapay Vision yanıtı: satırlar (sözcükler soldan sağa, x konumlarıyla) çizilir; metin ve kutu sırası "sira"daki satır parçalarına göre
  // (Vision'ın okuma sırası). aci: derece (eğik fotoğraf). Döner {text, boyut, kutu}
  function vision(satirlar,sira,aci){
    const a=(aci||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),dn=(x,y)=>[Math.round(x*c-y*s+200),Math.round(x*s+y*c+50)];
    const parca=[];
    satirlar.forEach((sat,i)=>{const y=40+i*36;parca[i]=sat.map(([x,ws])=>ws.split(' ').map((w,k)=>{const x0=x+k*70,x1=x0+w.length*11;return {w,k:[w,...dn(x0,y),...dn(x1,y),...dn(x1,y+24),...dn(x0,y+24)]}}))});
    const kutu=[],txt=[];
    for(const [i,h] of sira){const ws=parca[i][h];ws.forEach((p,k)=>kutu.push([...p.k,0,k===ws.length-1?1:0]));txt.push(ws.map(p=>p.w).join(' '))}
    return {text:txt.join('\n'),boyut:[1400,1000],kutu_surum:1,kutu};
  }
  const T=[[[0,'İçindekiler: Buğday unu, şeker, palm yağı, tuz.']],[[0,'Besin değerleri'],[520,'100 g']],[[0,'Enerji'],[520,'2100 kJ / 502 kcal']],[[0,'Yağ'],[520,'24 g']],
    [[0,'Doymuş yağ'],[520,'11 g']],[[0,'Karbonhidrat'],[520,'63 g']],[[0,'Şekerler'],[520,'30 g']],[[0,'Protein'],[520,'6,5 g']],[[0,'Tuz'],[520,'0,6 g']]];
  // Vision önce bütün adları, sonra bütün değerleri okumuş (gerçek etiketlerdeki "değerler tablonun sonunda toplu" düzeni)
  const sira=[[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],[1,1],[2,1],[3,1],[4,1],[5,1],[6,1],[7,1],[8,1]];
  const dogru={kcal:502,yag:24,doymus:11,karb:63,seker:30,protein:6.5,tuz:0.6},es=(b)=>Object.keys(dogru).every(k=>yakin(b[k],dogru[k]));
  for(const aci of [0,7,-5]){
    const V=vision(T,sira,aci),eski=ay(V.text),sec=besinKonumSec(V.text,V,S),yeni=ay(sec);
    ok(!eski||eski.durum!=='tamam','konum '+aci+'°: sütun sütun metin bugün temiz okunmuyor '+j(eski&&eski.sorun));
    ok(sec!==V.text&&yeni&&yeni.durum==='tamam'&&es(yeni.b),'konum '+aci+'°: satırlar kutulardan kurulur '+j(yeni&&yeni.b)+'\n'+sec);
    ok(/Yağ 24 g/.test(sec)&&sec.includes('İçindekiler: Buğday unu, şeker, palm yağı, tuz.'),'konum '+aci+'°: tablo satır satır, içerik listesi aynen '+sec);
  }
  const V=vision(T,sira,0);
  ok(besinKonumSec(V.text,{text:V.text},S)===V.text,'kutu yoksa okunan metin kalır');
  ok(besinKonumSec(V.text,{...V,kutu_kesik:true},S)===V.text,'kutular kesikse okunan metin kalır');
  ok(besinKonumSec(V.text+' ',V,S)===V.text+' ','metin Vision metni değilse (elle düzeltilmiş) dokunulmaz');
  ok(besinKonumMetni({...V,kutu:V.kutu.map((k,i)=>i===3?[k[0],NaN,...k.slice(2)]:k)},S)===null,'bozuk kutu: konum kullanılmaz');
  ok(besinKonumMetni({...V,kutu:[...V.kutu,['yokboylesozcuk',1,1,2,1,2,2,1,2,0,1]]},S)===null,'metinde olmayan sözcük: konum kullanılmaz');
  ok(besinKonumSec(V.text,V,null)===V.text&&besinKonumSec(V.text,null,S)===V.text,'sözlük ya da yanıt yoksa okunan metin');
  // Vision metni zaten satır satırsa (temiz): konum hiçbir şeyi değiştirmez
  const Vs=vision(T,T.map((_,i)=>T[i].map((x,h)=>[i,h])).flat(),0);
  ok(ay(Vs.text).durum==='tamam'&&besinKonumSec(Vs.text,Vs,S)===Vs.text,'temiz okunan tablo değişmez');
  // Kurulan tablo da tutarsızsa (değer yanlış satırda: yağ 63, karbonhidrat 24) okunan metin kalır, renk gösterilmez
  const Tk=T.map(r=>r.map(x=>x.slice()));Tk[3][1][1]='63 g';Tk[5][1][1]='24 g';Tk[2][1][1]='2100 kJ / 900 kcal';
  const Vk=vision(Tk,sira,0);ok(besinKonumSec(Vk.text,Vk,S)===Vk.text,'kurulan tablo denetimi geçmezse okunan metin kalır');
  // Yan yana: solda içerik listesi, sağda tablo; listenin satırları tabloya karışmaz
  const Ty=T.slice(1).map((r,i)=>[[0,['Buğday unu, şeker,','palm yağı, tuz,','kakao, süt tozu,','emülgatör soya','lesitini, aroma.','Fındık içerebilir.','','',''][i]],...r.map(([x,w])=>[x+600,w])]).map(r=>r.filter(x=>x[1]));
  const siray=[];Ty.forEach((r,i)=>siray.push([i,0]));Ty.forEach((r,i)=>{for(let h=1;h<r.length;h++)siray.push([i,h])});
  const Vy=vision(Ty,siray,0),Ky=besinKonumSec(Vy.text,Vy,S),ry=ay(Ky);
  ok(Ky!==Vy.text&&ry&&ry.durum==='tamam'&&es(ry.b)&&Ky.includes('Fındık içerebilir.'),'yan yana içerik listesi ve tablo '+j(ry&&ry.b)+'\n'+Ky);
  // Yapay etiket seti (gerçek Vision yanıtları): yanlış renk yok; bugün renk gösterilen her etiket aynı değerlerle kalır; okuma artar
  const {olc}=require('./olcum_besin_konum.js');
  const SET=JSON.parse(fs.readFileSync(path.join(__dirname,'veri','besin_sentetik.json'),'utf8')).etiketler,M=olc(SET);
  // 22.10.2026 ölçümü (bozma turu düzeltmelerinden sonra): renk gösterilen 4 → 13, doğru satır 63 → 115. Eski yolun 4 yanlış rengi: ikisi çelişkiyle şüpheliye döndü, ikisi
  // (enerjisiz 1 satırlık tablo: iki_dil_ml__kavis, yatay_tablo__egik) eski yolda kalıyor, konum bunları kurmuyor (TEKNIK_BORC)
  const KONUM_ESIK=12;
  ok(M.satir.every(s=>!s.degisti||!s.b.yanlisRenk.length),'konumdan kurulan tabloda yanlış renk yok '+M.satir.filter(s=>s.degisti&&s.b.yanlisRenk.length).map(s=>s.e.ad));
  ok(M.yeni.yanlisRenk<=M.eski.yanlisRenk,'yanlış renk artmaz '+M.eski.yanlisRenk+' → '+M.yeni.yanlisRenk);
  ok(M.satir.every(s=>!s.a.renk||s.a.yanlisRenk.length||s.b.renk&&!s.degisti),'eski yolda doğru renkli olanlar değişmez');
  ok(M.yeni.renk>=KONUM_ESIK,`yapay sette renk gösterilen ${M.eski.renk} → ${M.yeni.renk} (eşik ${KONUM_ESIK})`);
  // Çelişki: iki okuma da temiz ama değerler ayrışıyor → şüpheli (iki_dil_ml__egik: Vision değerleri adlardan önce okudu, eski yol kaymış renk gösteriyordu)
  const C=M.satir.find(s=>s.e.ad==='iki_dil_ml__egik');ok(C&&C.a.renk&&!C.b.renk&&C.b.sorun.includes('cok_satir'),'çelişen okumalar şüpheli '+j(C&&C.b));
  // "Og" (OCR'da 0 g) yalnızca kurulan tablo satırında 0 g sayılır; okunan metinde dokunulmaz ("og": İskandinav dillerinde "ve")
  {const o=ay('Yağ 3 g\nKarbonhidrat og 5 g\nProtein 2 g\nTuz 0,1 g');ok(o&&o.b.karb===5,'okunan metinde og sözcük kalır '+j(o&&o.b))}
  // Gerçek etiket seti (34 Türk etiketi, kutusuz): konum devreye girmez, CI'daki yanlış renk denetimi aynen geçerli
  for(const e of JSON.parse(fs.readFileSync(path.join(__dirname,'veri','besin_etiketler.json'),'utf8')).etiketler)
    if(besinKonumSec(e.metin,{text:e.metin},S)!==e.metin){ok(false,'kutusuz gerçek etiket değişti '+e.id);break}
}
console.log(n+' besin denetimi, '+fail+' hata');process.exit(fail?1:0);
})();
