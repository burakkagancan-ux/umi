// A-04 otomatik kırpma önerisi (js/foto.js): sözcük kutularından içerik listesi bölgesi, iz uyarısı ve besin tablosunun korunması, sınır durumlar.
// Gerçek Vision yanıtlarıyla eşik: test/veri/foto_sentetik.json (ölçüm ayrıntısı: node test/olcum_foto.js).
Object.assign(globalThis,require('./yukle.js'));
const {olc}=require('./olcum_foto.js');
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('HATA',m)}};
const SET=require('./veri/foto_sentetik.json').etiketler;

// Eşik (CI): her etikette öneri var; öneriyle hiçbir beklenen alerjen/E kodu kaybolmaz, gürültü bulgusu kalmaz; tüm metin gürültülüdür (set anlamlı)
const o=olc(SET);
ok(o.toplam===16&&o.bulunan===16,'16 etiketin hepsinde öneri: '+o.bulunan+'/'+o.toplam);
ok(o.oneri.eksik===0,'öneri hiçbir beklenen bulguyu kaybetmez: '+JSON.stringify(o.etiket.filter(e=>e.oneri.eksik.length).map(e=>e.ad+' '+e.oneri.eksik)));
ok(o.oneri.fazla===0,'öneride gürültü bulgusu yok: '+JSON.stringify(o.etiket.filter(e=>e.oneri.fazla.length).map(e=>e.ad+' '+e.oneri.fazla)));
ok(o.tam.fazla>=8,'set gürültülü (tüm metinde en az 8 fazla bulgu): '+o.tam.fazla);

// Bölge: oran 0–1 içinde; yan yana ikinci dil sütunu (Ingredients) Türkçe öneriye girmez; İngilizce arayüzde İngilizce liste seçilir
for(const e of SET){const B=icerikBolge(e.vision,'tr');
  ok(B&&B.x>=0&&B.y>=0&&B.w>0&&B.h>0&&B.x+B.w<=1.0001&&B.y+B.h<=1.0001,e.ad+': bölge fotoğraf içinde '+JSON.stringify(B&&[B.x,B.y,B.w,B.h]));
  ok(B&&/^İçindekiler/.test(B.metin)&&!/Ingredients|Zutaten|Enerji|Üretici/.test(B.metin),e.ad+': yalnızca Türkçe liste: '+(B&&B.metin.slice(0,80)));}
const iki=SET.find(e=>e.ad==='iki_dil_yan_yana_tablo__duz'),Ben=icerikBolge(iki.vision,'en');
ok(Ben&&Ben.dil==='en'&&/^Ingredients/.test(Ben.metin)&&!/İçindekiler/.test(Ben.metin),'İngilizce arayüzde İngilizce liste: '+(Ben&&Ben.metin.slice(0,40)));
const tr=icerikBolge(iki.vision,'tr');ok(tr.x+tr.w<=Ben.x+0.01,'Türkçe sütun İngilizcenin solunda');
const de=SET.find(e=>e.ad==='cok_dil_alt_alta__duz');ok(icerikBolge(de.vision,'de').dil==='de','Almanca liste dil=de');
ok(icerikBolge(de.vision,'fr').dil==='de','arayüz dilinde liste yoksa okuma sırasında ilk (Almanca üstte)');

// İz uyarısı ve alerjen bildirimi liste dışındaysa korunur; besin tablosu gıdada korunur, öteki türde eklenmez
const uy=SET.find(e=>e.ad==='uyari_ve_adres_ustte__duz'),Bu=icerikBolge(uy.vision,'tr'),Mu=kirpMetni(uy.vision,Bu,true);
ok(/tesiste üretilmiştir/.test(Mu)&&!/tesiste/.test(Bu.metin),'listenin üstündeki "tesiste üretilmiştir" uyarısı eklenir');
ok(/Besin Değerleri/.test(Mu)&&/Tuz/.test(Mu),'gıdada besin tablosu korunur');
ok(!/Besin Değerleri/.test(kirpMetni(uy.vision,Bu,false)),'gıda dışında besin tablosu eklenmez');
ok(!/Üretici|0850/.test(Mu),'adres ve tüketici hattı çıkar');
ok(!/Ingredients|Water, sugar/.test(besinBolum(iki.vision)),'besin tablosu bölümü öteki dilin içerik listesinde biter: '+besinBolum(iki.vision).slice(0,60));
ok(/Contains milk/.test(kirpMetni(iki.vision,tr,true)),'öteki dildeki "Contains milk" bildirimi korunur');
ok(/Kann Spuren von Milch/.test(kirpMetni(de.vision,icerikBolge(de.vision,'tr'),true)),'öteki dildeki iz uyarısı korunur');
ok(izCumleleri('Saklayınız. Fındık içerebilir. Net 100 g').join('|')==='Fındık içerebilir.','iz cümlesi ayrılır');
ok(izCumleleri('Laktoz içerir. May contain nuts. Peut contenir du lait.').length===3,'içerir / may contain / peut contenir');
ok(izCumleleri('Net: 150 g. Serin yerde saklayınız.').length===0,'iz olmayan cümle alınmaz');

// Sınır durumlar: başlık yok, metin zaten yalnızca liste, çok kısa, bozuk girdi
const kutu=(s,x,y,b,son)=>[s,x,y,x+10*s.length,y,x+10*s.length,y+20,x,y+20,b,son?1:0];
const V=(sozler,boyut)=>({text:sozler.map(z=>z[0]).join(' '),boyut:boyut||[800,600],kutu:sozler.map(z=>kutu(...z))});
ok(icerikBolge(V([['Su',10,10,0],['şeker',40,10,0],['tuz',100,10,0,1]]),'tr')===null,'içerik başlığı yoksa öneri yok');
const yalniz=V([['İçindekiler:',10,10,0],['su,',140,10,0],['şeker,',180,10,0],['tuz,',250,10,0],['sirke.',300,10,0,1]]);
ok(icerikBolge(yalniz,'tr')===null,'metnin tamamı listeyse öneri gereksiz');
const kisa=V([['İçindekiler:',10,10,0],['su',140,10,0,1],['Üretici:',10,300,1],['Örnek',100,300,1],['A.Ş.',170,300,1],['İstanbul',220,300,1],['Türkiye',300,300,1,1]]);
ok(icerikBolge(kisa,'tr')===null,'listede en az 4 sözcük');
ok(icerikBolge(null,'tr')===null&&icerikBolge({text:'x'},'tr')===null&&icerikBolge({text:'x',kutu:[],boyut:[0,0]},'tr')===null,'bozuk girdi null');
ok(icerikBolge({text:'İçindekiler: a b c d',kutu:[['İçindekiler:',0,0,1,0,1,1,0,1,0,0],'bozuk',[3]],boyut:[10,10]},'tr')===null,'bozuk kutu atlanır, çökme yok');
// Uzak satır bölgeyi bitirir (aynı sütun, büyük boşluk)
const uzak=V([['İçindekiler:',10,10,0],['su,',140,10,0],['şeker,',180,10,0],['tuz,',250,10,0],['sirke.',300,10,0,1],['Kampanya',10,400,1],['kodu',100,400,1],['ambalajın',150,400,1],['içindedir',250,400,1,1]]);
const Bz=icerikBolge(uzak,'tr');ok(Bz&&!/Kampanya/.test(Bz.metin)&&Bz.y+Bz.h<0.2,'uzaktaki satır bölgeye girmez: '+(Bz&&Bz.metin));


// ---- Bozma turu (21.10.2026) gerileme testleri: kırpma hiçbir gerçek alerjeni/maddeyi düşürmez ----
// Satır satır sentetik kutular: L(metin, x, y, blok); her sözcük 10 px/harf, satır sonu işaretli. don: 90 → kutular saat yönünde döner
const {idx}=require('./run.js');
const bulP=tx=>kirpBulgu(degerlendir('gida',tx,{idx},null,''));
function sahne(satirlar,don){
  let text='',kutu=[];
  for(const [m,x0,y0,b] of satirlar){let x=x0;const ws=m.split(' ');ws.forEach((w,i)=>{const g=10*w.length;let k=[w,x,y0,x+g,y0,x+g,y0+20,x,y0+20,b,i===ws.length-1?1:0];
    if(don===90)k=[w,1000-y0,x,1000-y0,x+g,980-y0,x+g,980-y0,x,b,k[10]];kutu.push(k);x+=g+8});text+=(text?'\n':'')+m}
  return {text,boyut:[1000,1000],kutu};
}
// Ana kural: öneri gösterilecekse (plan + güvenli) uygulanan metnin bulguları, adres dışındaki tam metnin bulgularını kapsar
function guvenli(V,ad,adres,seviyeli){
  const pl=kirpPlan(V,'tr',true);if(!pl)return true;const G=kirpGuvenli(pl,bulP);if(!G.ok)return true;   // öneri yok: güvenli
  const tam=bulP(V.text.split('\n').filter(l=>!(adres||[]).some(a=>l.startsWith(a))).join('\n')),k=bulP(pl.metin);
  const kayip=[...tam].filter(x=>!(seviyeli&&x.startsWith('m0:'))&&!k.has(x)&&!(x.endsWith('?')&&k.has(x.slice(0,-1)))&&!(x.startsWith('m0:')&&k.has('m:'+x.slice(3))));
  ok(!kayip.length,ad+': öneri gerçek bulgu kaybettirmez: '+kayip+' | '+pl.metin.replace(/\n/g,' / '));
  return !kayip.length;
}
const ADR=['Üretici: Sütçü Gıda A.Ş. Sütlüce Mah. İstanbul',10,400,9];
// K1 büyük harfli uyarı ayrı satırda
let V1=sahne([['İçindekiler: Buğday unu, şeker, kakao.',10,10,0],['Serin yerde saklayınız.',10,60,1],['ALERJEN UYARISI: FINDIK VE SÜT İÇEREBİLİR.',10,110,2],['GLUTEN İÇERİR.',10,160,3],ADR]);
ok(izCumleleri('FINDIK VE SÜT İÇEREBİLİR. GLUTEN İÇERİR. ESER MİKTARDA YER FISTIĞI BULUNABİLİR.').length===3,'K1: büyük harfli iz cümleleri');
guvenli(V1,'K1',['Üretici']);ok(/FINDIK/.test((kirpPlan(V1,'tr',true)||{metin:''}).metin),'K1: büyük harfli uyarı metinde kalır');
// K2 fiilsiz alerjen bildirimi
guvenli(sahne([['İçindekiler: Buğday unu, şeker, kakao.',10,10,0],['Alerjen bilgisi: süt, yumurta, fındık',10,80,1],ADR]),'K2',['Üretici']);
// K3 listenin ortasında bölüm başı sözcüğüyle başlayan satır
for(const w of ['serin','net','Store','Origin']){
  const V=sahne([['İçindekiler: Buğday unu, şeker, kuru',10,10,0],[w+' kurutulmuş üzüm, süt tozu, yumurta tozu, fındık,',10,32,0],['tuz.',10,54,0],ADR]);
  guvenli(V,'K3 '+w,['Üretici']);const pl=kirpPlan(V,'tr',true);ok(pl&&/süt tozu/.test(pl.metin),'K3 '+w+': sarılan satır listede kalır');}
// K4 tek dilli liste iki sütunda
guvenli(sahne([['İçindekiler: Buğday unu, şeker, bitkisel yağ,',10,10,0],['kakao, glukoz şurubu, tuz,',10,32,0],['yumurta tozu, fındık ezmesi,',520,10,0],['susam, süt tozu.',520,32,0],ADR]),'K4',['Üretici']);
// K5 90° dönük fotoğraf
guvenli(sahne([['İçindekiler: Buğday unu, şeker,',10,10,0],['süt tozu, yumurta, fındık.',10,32,0],ADR],90),'K5',['Üretici']);
// K6 cümle içindeki "ingredients"/"bileşenler" başlık değildir
const V6=sahne([['Allergy advice: for allergens see ingredients in bold below please',10,10,0],['Ingredients: Wheat flour, sugar, MILK powder, EGG, hazelnuts.',10,60,1],['Manufacturer: Example Ltd, London',10,300,2]]);
const p6=kirpPlan(V6,'en',true);ok(p6&&/^Ingredients/.test(p6.B.metin),'K6: cümle içindeki "ingredients" başlık sayılmaz, gerçek liste seçilir: '+(p6&&p6.B.metin));
const V6b=sahne([['Alerjiniz varsa bileşenler listesini okuyunuz ve dikkat ediniz',10,10,0],['İçindekiler: Buğday unu, süt tozu, yumurta, fındık.',10,60,1],ADR]);
const p6b=kirpPlan(V6b,'tr',true);ok(p6b&&/^İçindekiler/.test(p6b.B.metin),'K6: Türkçe cümle içindeki "bileşenler" başlık sayılmaz');guvenli(V6b,'K6b',['Üretici']);
// K7 kesik kutular
const V7=sahne([['İçindekiler: Buğday unu, şeker, bitkisel yağ,',10,10,0],['süt tozu, fındık.',10,32,0],ADR]);V7.kutu=V7.kutu.slice(0,6);V7.kutu_kesik=true;
ok(icerikBolge(V7,'tr')===null&&kirpPlan(V7,'tr',true)===null,'K7: kutu_kesik ise öneri yok');
// Kozmetik: liste dışındaki koku alerjeni satırı (cümle değil) atılmaz
const VK=sahne([['Ingredients: Aqua, Glycerin, Phenoxyethanol, Parfum.',10,10,0],['Contains Methylisothiazolinone. Hydroxyisohexyl 3-Cyclohexene Carboxaldehyde, Limonene',10,80,1],['Manufacturer: Example Ltd, London',10,300,2]]);
const K_=require('./run.js');const pk=kirpPlan(VK,'en',false);
if(pk&&K_.K){const bk=tx=>kirpBulgu(degerlendir('koz',tx,{idx,K:K_.K},null,''));const G=kirpGuvenli(pk,bk);ok(!G.ok||/Limonene/.test(pk.metin),'kozmetik: liste dışındaki koku alerjeni düşmez')}
// Mutasyon ölçümünün kaçırdıkları (güvenlik yolunda)
const fb=(o)=>({bul:tx=>new Set(o[tx]||[])});
ok(kirpGuvenli(null,()=>new Set()).ok===false,'plan yoksa güvenli değil (öneri yok)');
{const pl={metin:'T',dil2:[],diger:['D'],adres:[]};
  ok(kirpGuvenli(pl,tx=>new Set(tx==='T'?['a:allergen_milk']:['a:allergen_milk?'])).ok,'atılan "içerebilir", tutulan "içerir"le karşılanır');
  ok(!kirpGuvenli(pl,tx=>new Set(tx==='T'?['a:allergen_milk?']:['a:allergen_milk'])).ok,'atılan "içerir", tutulan "içerebilir"le karşılanmaz');
  ok(kirpGuvenli(pl,tx=>new Set(tx==='T'?['m:E250']:['m0:E250'])).ok,'seviyesiz madde seviyelisiyle karşılanır');
  ok(!kirpGuvenli(pl,tx=>new Set(tx==='T'?[]:['m0:B:sut'])).ok,'diğer satırlarda seviyesiz madde de aranır');
  ok(kirpGuvenli({metin:'T',dil2:['D'],diger:[],adres:[]},tx=>new Set(tx==='T'?[]:['m0:B:su'])).ok,'başka dilin listesinde seviyesiz madde aranmaz');
  ok(!kirpGuvenli({metin:'T',dil2:['D'],diger:[],adres:[]},tx=>new Set(tx==='T'?[]:['a:allergen_egg'])).ok,'başka dilin listesinde alerjen aranır');}
// Adres bölümü blok değişince biter: sonraki bloktaki içerik atılabilir gürültü sayılmaz
{const Vb=sahne([['İçindekiler: Buğday unu, şeker, kakao.',10,10,0],['Üretici: Örnek Gıda A.Ş. İstanbul',10,300,5],['Süt tozu ve yumurta tozu ile yapılmıştır',10,340,6]]);
  const pl=kirpPlan(Vb,'tr',true);ok(pl&&pl.adres.length===1&&pl.diger.length===1,'adres bölümü blok değişince biter: '+JSON.stringify(pl&&{a:pl.adres,d:pl.diger}));
  ok(pl&&!kirpGuvenli(pl,bulP).ok,'adres sonrası bloktaki süt/yumurta öneriyi engeller');
  const Vt=sahne([['İçindekiler: Buğday unu, şeker, kakao.',10,10,0],['Besin Değerleri (100 g)',10,80,1],['Enerji 2100 kJ',10,104,1],['Saklama: serin yerde',10,200,2]]);
  const pt=kirpPlan(Vt,'tr',true);ok(pt&&pt.diger.join('|')==='Saklama: serin yerde'&&/Enerji/.test(pt.metin),'besin tablosu atılmaz, sonraki bölüm diğer sayılır: '+JSON.stringify(pt&&pt.diger));}
// K11 (iOS bozma turu 17.12.2026, B1): cihaz okumasının kutusuz ek satırları (parça okuması text'e ekler, kutu'ya eklemez). Kutusuz satırdaki
// alerjen ya kırpma önerisini engeller ya da uygulanan metinde kalır; yalnız liste olan fotoğrafta kutusuz kırıntılar öneri çıkarmaz.
{ const liste=[['İçindekiler: Buğday unu, şeker, kakao yağı,',10,10,0],['süt tozu, emülgatör (soya lesitini).',10,40,0],['Serin yerde saklayınız.',10,200,1],ADR];
  const Vk=sahne(liste);Vk.text+='\nYumurta tozu, peynir altı suyu.';   // parça okumasının bulduğu, tam okumada olmayan satır
  ok(kutusuzParcalar(fotoSatirlar(Vk),Vk.text).join('|')==='Yumurta tozu, peynir altı suyu.','K11: kutusuz parça bulunur');
  const pl=kirpPlan(Vk,'tr',true);ok(pl&&pl.diger.includes('Yumurta tozu, peynir altı suyu.'),'K11: kutusuz satır atılacaklar arasında (diger)');
  const G=kirpGuvenli(pl,bulP);ok(!G.ok&&G.eksik.includes('a:allergen_egg'),'K11: kutusuz alerjen satırı öneriyi engeller: '+JSON.stringify(G));
  guvenli(Vk,'K11',['Üretici']);
  const Vg=sahne(liste.concat([['Yumurta tozu, süt tozu.',10,250,2]]));   // Google biçimi: aynı satır kutulu
  ok(kutusuzParcalar(fotoSatirlar(Vg),Vg.text).length===0,'K11: Google biçiminde kutusuz parça yok');
  const Vs=sahne([['İçindekiler: Su, şeker, buğday unu, süt tozu, fındık,',10,10,0],['soya lesitini, tuz.',10,40,0]]);
  Vs.text+='\nİçindekiler: Su, şeker, b\neker, bugday unu,\nsüt tozu, fındık, soya lesitir\nlesitini.';
  ok(icerikBolge(Vs,'tr')===null,'K11: yalnız liste olan fotoğrafta kutusuz kırıntılar öneri çıkarmaz (oran kutulu sözcüklere göre)'); }
// Elle eklenen alerjen (12.12.2026 kod incelemesi bulgu 3): adres dışında atılacak bir satırda geçip tutulan metinde geçmiyorsa öneri yok
{ const pr={al:[],alOzel:['kivi']},bulO=tx=>kirpBulgu(degerlendir('gida',tx,{idx},pr,''));
  const Vk=sahne([['İçindekiler: Su, şeker, buğday unu, tuz.',10,10,0],['Serin yerde saklayınız. Kivi ile servis ediniz.',10,60,1],ADR]);
  const pk=kirpPlan(Vk,'tr',true);
  ok(pk&&kirpGuvenli(pk,bulP).ok,'EA0: ön koşul: profilsiz öneri güvenli (sahne öneriyi tetikler)');
  const G=pk&&kirpGuvenli(pk,bulO);
  ok(G&&!G.ok&&G.eksik.includes('o:kivi'),'EA1: atılacak satırdaki elle alerjen öneriyi engeller: '+JSON.stringify(G));
  const Vl=sahne([['İçindekiler: Su, şeker, kivi, tuz.',10,10,0],['Serin yerde saklayınız. Kivi ile servis ediniz.',10,60,1],ADR]),pl=kirpPlan(Vl,'tr',true);
  ok(pl&&kirpGuvenli(pl,bulO).ok,'EA2: elle alerjen tutulan listede de varsa öneri engellenmez');
  ok(!bulO('İçindekiler: su.').size||![...bulO('İçindekiler: su.')].some(x=>x.startsWith('o:')),'EA3: metinde yoksa elle alerjen bulgusu yok');
  ok(![...bulP('Kivi içerir.')].some(x=>x.startsWith('o:')),'EA4: profilsiz değerlendirmede elle alerjen bulgusu yok'); }
// Ana kural setin tamamında da
for(const e of SET)guvenli(e.vision,e.ad,['Üretici','Sütlüce','Tüketici','0850'],true);   // başka dilin listesinde seviyesiz bileşen farkı (Water/Su) uyarı kaybı değil
console.log(n+' test, '+fail+' hata');process.exit(fail?1:0);
