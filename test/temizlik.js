// Temizlik ürünü analizi testleri. Çalıştır: node test/temizlik.js
const fs=require('fs');
const {K}=require('./kozmetik_cases.js');
Object.assign(globalThis,require('./yukle.js'));const L_ASIT=require('./yukle.js');global.TL={buildTIndex,analyzeT,summarizeT,looksCleaning,looksCosmetic};
const tdb=JSON.parse(fs.readFileSync(__dirname+'/../data/temizlik.json'));
const T=TL.buildTIndex(tdb);
let fail=0,n=0;
function ok(c,msg){n++;if(!c){fail++;console.log('HATA',msg)}}
const same=(a,b)=>a.slice().sort().join()===b.slice().sort().join();

// Veri bütünlüğü
ok(tdb.hazards.length>=100,'ifade sayısı');
tdb.hazards.forEach(x=>{ok(['red','yellow','info'].includes(x.level),'seviye '+x.code);ok(x.tr&&x.en,'metin '+x.code);ok(tdb.meta.group_labels[x.group],'grup '+x.code)});
['H314','H318','H304','H334','H350','H360','H300','H301','H330','H331'].forEach(c=>ok(T.byCode[c].level==='red','ciddi tehlike kırmızı '+c));
['H302','H315','H317','H319','H335','H412','EUH208','EUH206'].forEach(c=>ok(T.byCode[c].level==='yellow','uyarı sarı '+c));
tdb.groups.forEach(g=>g.pat.forEach(p=>{ok(!/\(\?<[=!]/.test(p),'lookbehind '+g.id);new RegExp(p)}));
tdb.subs.forEach(s=>s.inci.forEach(a=>ok(K.map.has(a.toLowerCase()),'INCI dizinde yok '+a)));
// Sonuç ekranından ansiklopediye bağlantı: her ad INCI dizininde, her kimlik ansiklopedide bir sayfa; madde notları bağlanır
Object.keys(tdb.ans).forEach(a=>{ok(K.map.has(a.toLowerCase()),'ans: INCI dizinde yok '+a);ok(fs.existsSync(__dirname+'/../data/ansiklopedi/'+tdb.ans[a]+'.json'),'ans: sayfa yok '+tdb.ans[a])});
ok(Object.keys(tdb.ans).length>=29,'ans bağlantı sayısı '+Object.keys(tdb.ans).length);
['hipoklorit','mit','cmit','bit','hcl','amonyak','enzim'].forEach(id=>{const s=tdb.subs.find(x=>x.id===id);ok(s&&s.inci.some(a=>tdb.ans[a]),'madde notu ansiklopediye bağlanmıyor '+id)});

// [metin, beklenen ifadeler, beklenen gruplar {id: bant|null|"neg"}, ek denetim(A,S)]
const cases=[
 ["İçindekiler: %5-15 anyonik yüzey aktif maddeler, %5'ten az noniyonik yüzey aktif maddeler, sabun, fosfonatlar, enzimler, optik parlatıcılar, parfüm (Hexyl Cinnamal, Limonene, Linalool), koruyucu (Benzisothiazolinone, Methylisothiazolinone). TEHLİKE. Ciddi göz hasarına yol açar. Cilt tahrişine yol açar. Çocukların ulaşamayacağı yerde saklayın. Koruyucu eldiven kullanın.",
  ['H318','H315'],{anyonik:'b5_15',noniyonik:'b5',sabun:'b5',fosfonat:'b5',enzim:null,optik:null,parfum:null,koruyucu:null},
  (A,S)=>same(S.fragrance,['HEXYL CINNAMAL','LIMONENE','LINALOOL'])&&S.pres.includes('BENZISOTHIAZOLINONE')&&S.pres.includes('METHYLISOTHIAZOLINONE')&&A.signal==='tehlike'&&S.level==='red'&&S.enzyme&&!S.mix],
 ["Sodyum hipoklorit içerir. %5'ten az klor bazlı ağartıcı, noniyonik yüzey aktif madde, parfüm. DİKKAT. Cilt tahrişine yol açar. Ciddi göz tahrişine yol açar. Sucul ortamda uzun süre kalıcı, zararlı etki. EUH206 Dikkat! Diğer ürünlerle birlikte kullanmayın. Tehlikeli gazlar açığa çıkarabilir (klor). EUH031: Asitlerle temas ettiğinde toksik gaz açığa çıkarır.",
  ['H315','H319','H412','EUH206','EUH031'],{klor:'b5',noniyonik:'b5',parfum:null},
  (A,S)=>S.mix&&A.signal==='dikkat'&&S.level==='yellow'&&A.subs.some(x=>x.s.id==='hipoklorit')],
 ["H314 H290 EUH208 Contains: 1,2-benzisothiazol-3(2H)-one. May produce an allergic reaction.",
  ['H314','H290','EUH208'],{},(A,S)=>A.subs.some(x=>x.s.id==='bit')&&A.hazards.find(x=>x.code==='EUH208').how.includes('metin')],
 ["Ingredients: 5-15% anionic surfactants, <5% non-ionic surfactants, phosphonates, enzymes, perfume, preservatives (Phenoxyethanol). Causes serious eye irritation. Harmful to aquatic life with long lasting effects.",
  ['H319','H412'],{anyonik:'b5_15',noniyonik:'b5',fosfonat:'b5',enzim:null,parfum:null,koruyucu:null},(A,S)=>S.pres.includes('PHENOXYETHANOL')],
 // OCR bozulması: eksik harf, ş->s
 ["Ciddi göz hasarina yol acar. Cilt tahrisine yol açr.",['H318','H315'],{},(A)=>A.hazards.every(x=>x.how.includes('benzer')||x.how.includes('metin'))],
 // Birebir yazım "benzer" sayılmaz: daha uzun bir diğer yazım (EUH206 "(klorür)", P263 2020 metni) çakışınca da (20.10.2026)
 ["EUH206 Dikkat! Diğer ürünlerle birlikte kullanmayın. Tehlikeli gazlar açığa çıkarabilir (klor).",['EUH206'],{},(A)=>A.hazards[0].how.includes('metin')&&!A.hazards[0].how.includes('benzer')],
 ["Su ile şiddetli tepkime verir. Hamilelikte/anne sütü verirken temastan kaçının.",['EUH014'],{},(A)=>{var p=A.prec.find(x=>x.code==='P263');return p&&p.how.join()==='metin'}],
 ["Su ile şiddetli tepkime verir. Hamilelikte ve anne sütü verirken temastan kaçınm.",['EUH014'],{},(A)=>{var p=A.prec.find(x=>x.code==='P263');return p&&p.how.join()==='benzer'}],
 // 2020 metninin Ek-1 tablo yazımı ve "…" yerinin başka doldurulması da metinden tanınır (bozma turu, 20.10.2026)
 ...[["P211","Açık aleve veya diğer tutuşturucu kaynaklara doğru püskürtmeyin."],
     ["P312","Kendinizi iyi hissetmezseniz, ULUSAL ZEHİR DANIŞMA MERKEZİNİN 114 NOLU TELEFONUNU/doktoru/hekimi arayın."],
     ["P301+P312","YUTULDUĞUNDA: Kendinizi iyi hissetmiyorsanız ULUSAL ZEHİR DANIŞMA MERKEZİNİN 114 NOLU TELEFONUNU/doktoru/hekimi arayın."],
     ["P301+P310","YUTULDUĞUNDA: ULUSAL ZEHİR DANIŞMA MERKEZİNİN 114 NOLU TELEFONUNU veya doktoru arayın."],
     ["P302+P352","CİLT İLE TEMAS HALİNDE İSE: Bol su ve sabun ile yıkayın."],
     ["P302+P352","DERİ İLE TEMAS HALİNDE İSE: Bol sabun ve su ile yıkayın."],
     ["P302+P352","İçindekiler: %5'ten az sabun, parfüm. CİLT İLE TEMAS HALİNDE İSE: Bol sabun ve su ile yıkayın.",{sabun:'b5',parfum:null}]].map(([c,m,g])=>["Su ile şiddetli tepkime verir. "+m,['EUH014'],g||{},(A)=>A.prec.some(x=>x.code===c)]),
 // Önlem ifadesindeki "sabun" içerik grubu sayılmaz (20.10.2026); içerik listesindeki sabun kaybolmaz
 // Çakışan H ve P aralıkları (EUH202 P102'yi içerir; H300 ile P301+P310) maskeyi kaydırıp arkadaki içerik listesini yutmaz (bozma turu, 20.10.2026)
 ["Siyanoakrilat. Tehlike. Saniyeler içinde cildi ve gözleri yapıştırır. Çocukların erişemeyeceği yerde saklayın. İçindekiler: %5-15 anyonik yüzey aktif maddeler, sabun, parfüm.",
  ['EUH202'],{anyonik:'b5_15',sabun:'b5_15',parfum:null}],
 ["Fatal if swallowed. Immediately call a POISON CENTER/doctor. 5-15% anionic surfactants, soap, perfume.",
  ['H300'],{anyonik:'b5_15',sabun:'b5_15',parfum:null}],
 // Aynı önlem ifadesi iki kez, CLP'nin 2008 İngilizcesi, başlıksız yıkama talimatı: "sabun" grup değildir; içerik listesindeki kalır (21.10.2026)
 ["Su ile şiddetli tepkime verir. CİLT İLE TEMAS HALİNDE İSE: Bol sabun ve su ile yıkayın. Çocukların erişemeyeceği yerde saklayın. CİLT İLE TEMAS HALİNDE İSE: Bol sabun ve su ile yıkayın.",['EUH014'],{},(A)=>A.prec.some(x=>x.code==='P302+P352')],
 ["Reacts violently with water. IF ON SKIN: Wash with plenty of soap and water.",['EUH014'],{},(A)=>A.prec.some(x=>x.code==='P302+P352')],
 ["Su ile şiddetli tepkime verir. Bol sabun ve su ile yıkayın.",['EUH014'],{}],
 ["Su ile şiddetli tepkime verir. Bol sabun ve suyla yıkayın.",['EUH014'],{}],
 ["Su ile şiddetli tepkime verir. Temas halinde su ve sabun ile yıkayın.",['EUH014'],{sabun:null}],   // bilinen sınır
 ["Reacts violently with water. Ingredients: less than 5% soap, perfume. IF ON SKIN: Wash with plenty of soap and water.",['EUH014'],{sabun:'b5',parfum:null}],
 ["İçindekiler: %5'ten az sabun, parfüm. Bol sabun ve suyla yıkayın.",[],{sabun:'b5',parfum:null}],
 ["İçindekiler: su, sabun, parfüm.",[],{sabun:null,parfum:null}],
 ["Reacts violently with water. Wash with plenty of soap and water.",['EUH014'],{}],
 ["Reacts violently with water. In case of contact, rinse with water and soap.",['EUH014'],{sabun:null}],   // bilinen sınır
 ["Reacts violently with water. Ingredients: soap, perfume.",['EUH014'],{sabun:null,parfum:null}],
 ["Reacts violently with water. Wash with plenty of soap.",['EUH014'],{sabun:null}],   // bilinen sınır
 ["Reacts violently with water. Wash skin with soap and water.",['EUH014'],{sabun:null}],   // bilinen sınır
 ["Su ile şiddetli tepkime verir. Sabun ve su ile yıkayın.",['EUH014'],{sabun:null}],   // bilinen sınır
 ["Su ile şiddetli tepkime verir. Bol sabun ile yıkayın.",['EUH014'],{sabun:null}],   // bilinen sınır
 ["İçindekiler: %5'ten az sabun ve suda çözünen polimer.",[],{sabun:'b5'}],
 // Bant grubun arkasında
 ["Anyonik yüzey aktif maddeler %15-30, noniyonik yüzey aktif maddeler %5'ten az, sabun.",[],{anyonik:'b15_30',noniyonik:'b5',sabun:null}],
 ["Fosfat içermez. %5-15 anyonik yüzey aktif madde.",[],{fosfat:'neg',anyonik:'b5_15'}],
 ["Fosfatsız formül. Zeolit, polikarboksilatlar.",[],{fosfat:'neg',zeolit:null,polikarboksilat:null}],
 ["%30 ve üzeri: zeolit. %5-15: oksijen bazlı ağartıcılar, polikarboksilatlar.",[],{zeolit:'b30',oksijen:'b5_15',polikarboksilat:'b5_15'}],
 // H413 metni H412'yi içerir: yalnızca uzun olan
 ["Sucul ortamda uzun süre kalıcı, zararlı etki yapabilir.",['H413'],{}],
 ["Yutulduğunda veya solunduğunda zararlıdır.",['H302','H332'],{}],
 ["Solunması halinde kansere yol açabilir.",['H350i'],{}],
 ["Soluma ile kansere yol açabilir.",['H350i'],{}],
 ["Hava ile temas ettiğinde ani yangınlara yol açar.",['H250'],{}],
 ["Hava ile temas ettiğinde ani yangınlara yol açabilir.",['H250'],{}],
 ["Koruyucu gözlük kullanın. Göz koruyucu takın.",[],{}],
 ["Sodyum hidroksit içerir. TEHLİKE H314 Ciddi cilt yanıklarına ve göz hasarına yol açar. H290 Metalleri aşındırabilir.",['H314','H290'],{},
  (A,S)=>A.hazards.find(x=>x.code==='H314').how.join()==='kod,metin'&&S.eye.includes('H314')&&S.level==='red'],
 // "Neden olur" biçimi ve kod son eki
 ["H319 Ciddi göz tahrişine neden olur. H360FD",['H319','H360FD'],{}],
 ["Solunması halinde nefes alma zorlukları, astım nöbetleri veya alerjiye yol açabilir. Subtilisin, Protease.",['H334'],{},(A,S)=>S.resp.includes('H334')&&S.enzyme],
 // Asitli ürün: çamaşır suyuyla karıştırma uyarısı
 ["Hidroklorik asit içerir. Çamaşır suyu ile karıştırmayın. H314",['H314'],{},(A,S)=>S.mix],
];
cases.forEach(([t,hz,gr,chk],i)=>{
  const A=TL.analyzeT(t,T,K),S=TL.summarizeT(A);
  ok(same(A.hazards.map(x=>x.code),hz),i+': ifadeler '+JSON.stringify(A.hazards.map(x=>x.code))+' beklenen '+JSON.stringify(hz));
  const got={};A.groups.forEach(g=>got[g.id]=g.neg?'neg':g.band);
  ok(JSON.stringify(Object.keys(got).sort())===JSON.stringify(Object.keys(gr).sort()),i+': gruplar '+JSON.stringify(got));
  Object.keys(gr).forEach(k=>ok(got[k]===gr[k],i+': bant '+k+' '+got[k]+' beklenen '+gr[k]));
  if(chk)ok(chk(A,S),i+': ek denetim '+JSON.stringify({sig:A.signal,mix:S.mix,fr:S.fragrance,pres:S.pres,lvl:S.level,subs:A.subs.map(x=>x.s.id)}));
});

// Eş anlamlılar ve CI renklendiriciler: [metin, tanınması gereken INCI, tanınmaması gereken INCI, ek denetim]
ok(tdb.aliases.length>=90,'eş anlamlı sayısı');
const AL=[
 ["Bileşenler: LAS, SLES, sodyum perkarbonat, STPP, kostik soda, renklendirici: CI 42090, Cl 19140. Koruyucu: BIT, MIT.",
  ['SODIUM DODECYLBENZENESULFONATE','SODIUM LAURETH SULFATE','SODIUM CARBONATE PEROXIDE','PENTASODIUM TRIPHOSPHATE','SODIUM HYDROXIDE','CI 42090','CI 19140','BENZISOTHIAZOLINONE','METHYLISOTHIAZOLINONE'],[],
  (A,S)=>same(S.color,['CI 42090','CI 19140'])&&S.pres.includes('BENZISOTHIAZOLINONE')&&A.groups.some(g=>g.id==='renklendirici')&&A.subs.some(x=>x.s.id==='bit')],
 // Kısaltma küçük harfle düz yazıda eşleşmez ("bit", "las")
 ["Bir bit bile kalmaz, las vegas.",[],['BENZISOTHIAZOLINONE','SODIUM DODECYLBENZENESULFONATE']],
 ["Ingredients: Sodium Dodecylbenzene Sulphonate, Sodium Lauryl Ether Sulphate, Colorant (CI42090).",
  ['SODIUM DODECYLBENZENESULFONATE','SODIUM LAURETH SULFATE','CI 42090'],[],(A,S)=>A.groups.some(g=>g.id==='renklendirici')],
 ["İçerik: lineer alkil benzen sülfonat, alkil poliglukozit, sodyum sitrat, tuz ruhu, butil glikol, izopropil alkol, benzalkonyum klorür, proteaz, amilaz.",
  ['SODIUM DODECYLBENZENESULFONATE','DECYL GLUCOSIDE / LAURYL GLUCOSIDE / COCO-GLUCOSIDE','SODIUM CITRATE','HYDROCHLORIC ACID','BUTOXYETHANOL','ISOPROPYL ALCOHOL','BENZALKONIUM CHLORIDE','PROTEASE','AMYLASE'],[],
  (A,S)=>S.mix&&S.enzyme&&S.pres.includes('BENZALKONIUM CHLORIDE')],
 // Uzun cümle içindeki ad
 ["Ürün 1,2-benzisotiyazol içerir; ayrıca renklendirici CI 42090 ve sodyum perkarbonat vardır.",['CI 42090','SODIUM CARBONATE PEROXIDE'],[]],
];
AL.forEach(([t,yes,no,chk],i)=>{
  const A=TL.analyzeT(t,T,K),S=TL.summarizeT(A),got=A.inci.map(x=>x.name);
  yes.forEach(y=>ok(got.includes(y),'eş '+i+': '+y+' yok; bulunan '+JSON.stringify(got)));
  no.forEach(y=>ok(!got.includes(y),'eş '+i+': '+y+' olmamalı'));
  if(chk)ok(chk(A,S),'eş '+i+': ek denetim '+JSON.stringify({color:S.color,pres:S.pres,groups:A.groups.map(g=>g.id),subs:A.subs.map(x=>x.s.id)}));
});

// Önlem ifadeleri, kapsül, EUH208 içindeki ad, "yol açar" biçimi (H371 metni H370'e kaymamalı)
{
 const t="Sıvı çamaşır deterjanı kapsülü. 1,2-benzisotiyazol-3(2H)-on içerir. Alerjik reaksiyona yol açabilir. P102 Çocukların erişemeyeceği yerde saklayın. P305+P351+P338 GÖZLE TEMASI HALİNDE: Su ile birkaç dakika dikkatlice durulayın. YUTULDUĞUNDA: Hemen ZEHİR DANIŞMA MERKEZİNİ veya doktoru arayın. Talep halinde güvenlik bilgi formu temin edilebilir.";
 const A=TL.analyzeT(t,T,K);
 ok(A.capsule,'kapsül bulunmadı');
 ok(same(A.prec.map(x=>x.code),['P102','P305+P351+P338','P301+P310']),'önlem '+JSON.stringify(A.prec.map(x=>x.code)));
 ok(JSON.stringify(A.euh208)===JSON.stringify(['1,2-benzisotiyazol-3(2H)-on']),'EUH208 adı '+JSON.stringify(A.euh208));
 ok(A.hazards.some(x=>x.code==='EUH210'),'EUH210 eski çeviri');
 ok(!TL.analyzeT("Bulaşık makinesi kapsülü. Ciddi göz hasarına yol açar.",T,K).capsule,'bulaşık kapsülü çamaşır kuralına girmemeli');
 ok(same(TL.analyzeT("Organlarda hasara yol açabilir.",T,K).hazards.map(x=>x.code),['H371']),'H371');
 ok(same(TL.analyzeT("Organlarda hasara yol açar.",T,K).hazards.map(x=>x.code),['H370']),'H370');
 ok(same(TL.analyzeT("Alerjik cilt reaksiyonlarına yol açar.",T,K).hazards.map(x=>x.code),['H317']),'H317 yol açar');
 ok(same(TL.analyzeT("EUH208: Contains Linalool, Limonene. May produce an allergic reaction.",T,K).euh208,['Linalool, Limonene']),'EUH208 İngilizce');
 ok(tdb.precautions.length>=35&&tdb.precautions.every(p=>p.tr&&p.en),'önlem verisi');
 ok(!T.byCode.EUH208.needs_review&&!T.byCode.EUH071.needs_review&&T.byCode.EUH211.needs_review&&T.byCode.EUH380.needs_review,'EUH doğrulama bayrakları (SEA Ek-3)');
ok(tdb.precautions.every(p=>!p.needs_review),'önlem ifadeleri SEA Ek-4 ile karşılaştırıldı');
// Maske ifadenin her geçişini alır (sabun dışlamasından bağımsız: tekrarlanan ifadenin ikinci geçişi de maskelenir)
{const t="CİLT İLE TEMAS HALİNDE İSE: Bol sabun ve su ile yıkayın. Çocukların erişemeyeceği yerde saklayın. CİLT İLE TEMAS HALİNDE İSE: Bol sabun ve su ile yıkayın.";
 const r=tPhrases(t,T,T.pphrases,true),h=r.hepsi.filter(x=>x.codes.join()==='P302+P352');
 ok(r.filter(x=>x.codes.join()==='P302+P352').length===1,'tPhrases: gösterim için ifade başına tek eşleşme');
 ok(h.length===2&&h[0].s!==h[1].s,'tPhrases hepsi: iki geçiş '+JSON.stringify(h));
 ok(!/sabun/.test(tMaske(t,r.hepsi)),'tMaske: iki geçiş de maskelendi');
 ok(tPhrases(t,T,T.pphrases).hepsi===undefined,'tPhrases: hepsi istenmezse alan yok');}
// İçerik listesindeki sabun yıkama talimatı sayılmaz: sözcük sonu, "of", listede "su ve sabun", arkasında başka madde (bozma turu, 21.10.2026; eski kalıpla hepsi düşüyordu)
["İçindekiler: limon kokusu ve sabun, parfüm.","Lavanta kokusu ve sabun içerir.","Ingredients: rosewater and soap, perfume.","Ingredients: seawater and soap.","Waterproof soap.",
 "Contains: 5-15% anionic surfactants; less than 5% of: soap, phosphonates, perfume.","Ingredients: less than 5% of soap, perfume.","Contains: blend of soap, perfume.","Ingredients: mix of soap.",
 "İçindekiler: su ve sabun, parfüm.","İçindekiler: deiyonize su ve sabun, parfüm.","İçindekiler: arıtılmış su ve sabun.","İçindekiler: %5'ten az noniyonik yüzey aktif madde, saf su ve sabun.",
 "Ingredients: water and soap, perfume.","Ingredients: aqua (water) and soap, perfume.","Ingredients: less than 5% soap and water softener, perfume.","İçindekiler: su, sabun ve su yumuşatıcı.",
 "İçindekiler: %5'ten az sabun ve su bazlı polimer.","Composition: <5% soap and water-soluble polymers.","Ingredients: 5-15% anionic surfactants, less than 5% soap and water, perfume.",
 "İÇİNDEKİLER: %5'TEN AZ SABUN VE SU, PARFÜM.","İçindekiler: %5-15 anyonik yüzey aktif madde ve sabun ve su.","Ingredients: 15-30% soap and water.",
 "İçindekiler: %5'ten az anyonik yüzey aktif madde, bol\nsabun, parfüm.",
 "İçindekiler: su ve sabun, parfüm. Göze temasında suyla yıkayın.",
 "Çamaşır yıkama sıvısı. Lavanta kokusu ve sabun içeren yıkama sıvısı.","Çamaşır yıkama deterjanı: %5'ten az sabun ve suda çözünen polimer."
].forEach(t=>{ok(analyzeT(t,T).groups.some(g=>g.id==='sabun'),'içerik listesindeki sabun kayboldu: '+t);ok(analyzeT('Su ile şiddetli tepkime verir. '+t,T).groups.some(g=>g.id==='sabun'),'EUH014 ile sabun kayboldu: '+t)});
// Yıkama sözcüğü ürün adında (yıkama deterjanı, washing, rinse aid) ya da noktasız OCR'da talimat içerik listesine bitişik: sabun kalır (bozma turu 2, 21.10.2026).
// 0: maskelenen başlıksız yazım, sabun sayılmaz. 2 ve "bilinen sınır": veride olmayan talimat yazımında sabun (bilgi düzeyi) grup sayılır. Komşu sözcüğe bakan
// dışlama kuralı üç bozma turunda da gerçek içerik listelerinde sabunu sildi; içerik kaybı yerine zararsız bir bilgi grubu seçildi. Biri genişletirse bu satırlar düşer.
[
 ["Çamaşır yıkama deterjanı. İçindekiler: su ve sabun, parfüm.",1],
 ["Çamaşır yıkama deterjanı içindekiler: su ve sabun, parfüm.",1],
 ["Bulaşık yıkama sıvısı: su ve sabun, parfüm",1],
 ["Dishwashing liquid: water and soap, perfume.",1],
 ["Dishwashing liquid. Ingredients: water and soap, perfume.",1],
 ["For washing: soap and water softener, perfume.",1],
 ["Washing powder. Ingredients: less than 5% soap and water softener.",1],
 ["Ingredients for hand washing: <5% soap and water, perfume.",1],
 ["İçindekiler: %5'ten az sabun ve su Bol su ile yıkayın",1],
 ["İçindekiler: %5'ten az sabun ve su, parfüm Kullanımdan sonra elleri yıkayın",1],
 ["Ingredients: less than 5% soap and water, perfume Wash hands after use",1],
 ["Ingredients: 5% soap and water Rinse thoroughly",1],
 ["ÇAMAŞIR YIKAMA DETERJANI İÇİNDEKİLER: SU VE SABUN, PARFÜM",1],
 ["Çamaşır yıkama\ndeterjanı\nİçindekiler: su ve sabun\nparfüm",1],
 ["Rinse aid. Contains: water and soap.",1],
 ["Rinse aid contains water and soap",1],
 ["Yıkama suyu ve sabun içerir",1],
 ["Elde yıkama için: bol köpüklü sabun ve su yumuşatıcı",1],
 ["Washing-up liquid with plenty of soap",1],
 ["Çamaşır yıkamada: %5'ten az sabun ve suyu yumuşatan fosfonatlar.",1],
 ["Yıkanabilir yüzeyler için. İçindekiler: arıtılmış su ve sabun",1],
 ["Wash & clean: aqua, soap and water softeners (zeolite).",1],
 ["İçindekiler 5-15% anyonik yüzey aktif madde, saf su ve sabun, yıkama sonrası durulayın",1],
 ["Sabun ve bol suyla yıkayınız.",2],
 ["Wash thoroughly with soap and plenty of water.",2],
 ["Elleri sabunla yıkayın.",0],
 ["Elleri sabun ile yıkayın.",2],
 ["Cilde temasında sabunlu suyla yıkayın.",0],
 ["Wash skin with soap.",2],
 ["Rinse with soap and water.",2],
 ["Wash with soap and running water.",2],
 ["Wash with soap and warm water.",2],
 ["Sabun ve ılık su ile yıkayın.",2],
 ["Bol sabunlu su ile yıkayın.",0],
 ["Deriyi su ve sabunla yıkayın.",0],
 ["Cildi bol su ve sabunla yıkayınız.",0],
 ["WASH WITH PLENTY OF SOAP AND WATER",0],
 ["Bol sabun ve su ile\nyıkayın.",0],
 ["Bol sabun ve su ile yı-\nkayın.",0],
 ["Bol sabun ve suyla iyice yıkanmalıdır.",2],
 ["Wash off with soap and water.",2],
 ["Bol su ve sabun ile durulayın.",2],
 ["Cilt ile temas halinde sabun ve su ile temizleyin.",2],
 ["Take off contaminated clothing and wash it before reuse. Wash with soap and water.",2],
 ["Wash the affected area thoroughly with plenty of warm water and soap.",2],
 ["Rinse with running water and soap.",2],
 ["Handwash with soap, aloe vera, perfume.",1],
 ["Sabun ve su ile yıkayınca köpürür.",1],
 // Bozma turu 3 (21.10.2026): beyaz listeli sözcüklerle kurulan içerik listeleri, ürün adında "wash/clean", noktasız OCR
 ["Clean: water, soap, perfume.",1],
 ["Clean water, soap, perfume.",1],
 ["Ingredients: water, soap, perfume.",1],
 ["Rinse aid: water and soap.",1],
 ["Cleaning gel with water and soap.",1],
 ["Hand wash with soap and aloe vera.",1],
 ["Body wash with soap and glycerin.",1],
 ["Hand wash: water, soap, perfume.",1],
 ["Dish wash, water, soap, perfume",1],
 ["Face wash - water, soap.",1],
 ["Wash & Clean. Ingredients: water and soap.",1],
 ["Clean & Fresh: water, soap",1],
 ["Rinse-free formula with soap",1],
 ["Laundry wash with soap flakes",1],
 ["Gentle hand wash with mild soap",1],
 ["Washing liquid. Wash with soap power!",1],
 ["Pre-wash: soap, enzymes.",1],
 ["Clean with soap and water based formula",1],
 ["Ingredients: <5% soap. Wash with water. Rinse.",1],
 ["Rinse with water and soap containing formula",1],
 ["Ingredients: less than 5% soap Rinse with water",1],
 ["İçindekiler: %5'ten az sabun, su Yıkayın",1],
 ["İçindekiler: %5'ten az sabun\nSu ile durulayın",1],
 ["İçindekiler: anyonik yüzey aktif madde, sabun Bol su ile durulayın.",1],
 ["İçindekiler: sabun Temizleyin",1],
 ["İçindekiler: su, sabun Kullandıktan sonra iyice durulayın",1],
 ["İçindekiler: sabun, su Ilık suyla yıkayın",1],
 ["İçindekiler: %5'ten az sabun ve su ile temizleyin",1],
 ["Doğal sabun ile temizleyin, %5'ten az sabun içerir.",1],
 ["İçeriğindeki sabun ile yüzeyleri temizleyin.",1],
 ["Sabun içerir. Sabun ile temizleyin.",1],
 ["%5'ten az sabun içerir ve su ile temizleyin",1],
 ["İçindekiler: sabun ve su Yı-\nkayın",1],
 ["İçindekiler: %5'ten az sabun, ılık su ile iyice durulayın",1],
 ["İçindekiler: %5-15 anyonik, sabun SICAK SU İLE YIKAYIN",1],
].forEach(([t,v])=>ok(analyzeT('Su ile şiddetli tepkime verir. '+t,T).groups.some(g=>g.id==='sabun')===!!v,(v?'sabun kayboldu: ':'talimattaki sabun grup sayıldı: ')+t));
// Maskeye özel yazımlar (veride `maske`) resmi ifade değildir: P302+P352 diye listelenmez, yalnızca grup aramasından çıkar
["Bol sabun ve su ile yıkayın.","Bol sabun ve suyla yıkayın.","Bol su ve sabun ile yıkayın.","Wash with plenty of soap and water."].forEach(t=>{const A=analyzeT('Su ile şiddetli tepkime verir. '+t,T);
 ok(!A.prec.some(x=>x.code==='P302+P352'),'maske yazımı ifade sayıldı: '+t);ok(!A.groups.some(g=>g.id==='sabun'),'maske yazımında sabun: '+t)});
ok(T.mphrases.length>=4&&tdb.precautions.every(p=>!(p.maske||[]).some(m=>(p.alt||[]).indexOf(m)>-1||m===p.tr||m===p.en)),'maske yazımları resmi/diğer yazımlarla aynı değil');
// analyzeT grupları her geçişi maskelenmiş metinde arar: yapay grup "eldiven", P280 iki kez yazılı
{const G={g:{id:'deneme',noband:true},rx:[/(?:^|[^a-z])eldiven(?![a-z])/g]},T2=Object.assign({},T,{groups:[G]});
 const t="Koruyucu eldiven/koruyucu kıyafet/göz koruyucu/yüz koruyucu kullanın. Çocukların erişemeyeceği yerde saklayın. Koruyucu eldiven/koruyucu kıyafet/göz koruyucu/yüz koruyucu kullanın.";
 ok(analyzeT(t,T2).prec.some(x=>x.code==='P280'),'analyzeT: P280 tanındı');
 ok(!analyzeT(t,T2).groups.length,'analyzeT: tekrarlanan ifadenin ikinci geçişi de maskelendi '+JSON.stringify(analyzeT(t,T2).groups.map(x=>x.id)));
 ok(analyzeT("İçindekiler: eldiven.",T2).groups.length===1,'analyzeT: yapay grup ifade dışında bulunur');}
for(const [t,p,h] of [['Su ile şiddetli reaksiyona girer. Gebelik sırasında ve emzirirken temastan kaçının.','P263','EUH014'],
  ['Su ile şiddetli tepkime verir. Hamilelikte/anne sütü verirken temastan kaçının.','P263','EUH014']]){
 const A=TL.analyzeT(t,T,K);
 ok(A.prec.some(x=>x.code===p)&&A.hazards.some(x=>x.code===h),'SEA metni ve eski yazım tanınır: '+t);
}
}

// Yanlış eşleşme olmamalı: gıda ve kozmetik etiketleri
const FOOD="İçindekiler: Şeker, buğday unu, bitkisel yağ (palm), glikoz şurubu, yağsız süt tozu, koruyucu (E 202), aroma verici. Enerji 450 kcal. Fındık içerebilir.";
const COS="Ingredients: Aqua, Sodium Laureth Sulfate, Cocamidopropyl Betaine, Glycerin, Parfum, Citric Acid, Sodium Benzoate, Linalool.";
[FOOD,COS].forEach((t,i)=>{const A=TL.analyzeT(t,T,K);ok(A.hazards.length===0,'yanlış ifade '+i+' '+A.hazards.map(x=>x.code))});
ok(!TL.looksCleaning(FOOD),'looksCleaning gıda');
ok(!TL.looksCleaning(COS),'looksCleaning kozmetik');
ok(TL.looksCleaning(cases[0][0]),'looksCleaning çamaşır');
ok(TL.looksCleaning(cases[1][0]),'looksCleaning çamaşır suyu');

// Etkin asit (U-11-asit): kireç çözücü asitleri yalnız ürünün etkin maddesiyse sayılır. [beklenen ölçüt ("" = sayılmaz), madde, metin, kayıtlı ad]
const ASIT=[
 // ürün türü metinde
 ['tur','sulfamik','KİREÇ ÇÖZÜCÜ\nİçindekiler: Su, noniyonik yüzey aktif madde, sülfamik asit, parfüm.'],
 ['tur','sitrik','Kireç ve pas sökücü. İçerik: Su, tensit, sitrik asit'],
 ['tur','fosforik','Pas çözücü\nBileşenler: su, tensit, fosforik asit'],
 ['tur','laktik','Tuvalet temizleyici\nİçindekiler: su, tensit, laktik asit'],
 ['tur','fosforik','Lavabo açıcı\nİçindekiler: su, tensit, ortofosforik asit'],
 ['tur','formik','LIMESCALE REMOVER\nIngredients: water, surfactant, formic acid'],
 ['tur','fosforik','Toilet bowl cleaner. Ingredients: water, surfactant, phosphoric acid'],
 ['tur','sulfamik','Descaler\nIngredients: water, surfactant, sulphamic acid'],
 ['tur','sulfamik','Drain opener. Ingredients: water, surfactant, amidosulfonic acid'],
 ['tur','laktik','Rust remover. Ingredients: water, surfactant, lactic acid'],
 ['tur','sitrik','Kireç Çözücü. Çamaşır suyu ile karıştırmayınız. İçindekiler: su, tensit, sitrik asit'],
 // ürün türü yalnız kayıtlı adda; adın kendisi asit yerine geçmez
 ['tur','sitrik','İçindekiler: su, tensit, sitrik asit','Marka Kireç Çözücü'],
 ['','sitrik','İçindekiler: su, tensit, sitrik asit','Marka Bulaşık Deterjanı'],
 ['','sitrik','İçindekiler: su, tensit','Sitrik Asit Kireç Çözücü'],
 // ilk sıra: su ve öteki asitler sayılmaz
 ['sira','sitrik','Bileşenler: Aqua, Citric Acid, Parfum'],
 ['sira','sitrik','Limon tuzu'],
 ['sira','laktik','İçindekiler: Deiyonize su, sitrik asit, laktik asit, tensit'],
 ['sira','formik','Aqua, hydrochloric acid, formic acid, parfum'],
 ['sira','sitrik','Yüzey bakım ürünü. İçindekiler: su, sitrik asit, tensit'],
 ['','sitrik','İçindekiler: su, tensit. Diğer bileşenler: sitrik asit'],
 ['','sitrik','Aqua, Sodium Laureth\nSulfate\nCitric Acid'],
 ['','sitrik','Aqua, Sodium Laureth Sulfate, Parfum, Citric Acid'],
 // oran: en az %5
 ['oran','sitrik','İçindekiler: su, tensit, sitrik asit (%5-15), parfüm'],
 ['oran','sitrik','Ingredients: water, surfactant, citric acid 10%, perfume'],
 ['oran','fosforik','İçindekiler: su, tensit, %5-15 fosforik asit, parfüm'],
 ['oran','sitrik','Ingredients: water, surfactant, citric acid (77-92-9) 5%'],
 ['oran','sulfamik',"İçindekiler: su, tensit, sülfamik asit %30 ve üzeri"],
 ['','sitrik',"İçindekiler: su, tensit, sitrik asit (%5'ten az)"],
 ['','sitrik','İçindekiler: su, tensit, <%5 sitrik asit'],
 ['','sitrik','İçindekiler: su, tensit, sitrik asit (<%5)'],
 ['','sitrik','İçindekiler: su, tensit, sitrik asit %1-5'],
 ['','sitrik','İçindekiler: su, tensit, 0,5% citric acid, parfum'],
 ['','sitrik','İçindekiler: su, tensit, 0.5% citric acid, parfum'],
 ['','sitrik','İçindekiler: %15-30 anyonik aktif madde, sitrik asit'],
 // pH ayarlayıcı her ölçütün önüne geçer
 ['','sitrik','KİREÇ ÇÖZÜCÜ\nİçindekiler: su, tensit, sitrik asit (pH ayarlayıcı)'],
 ['','sitrik','Citric Acid (pH adjuster), Aqua, surfactant'],
 ['','sitrik','İçindekiler: su, tensit, pH düzenleyici: sitrik asit %10'],
 // karıştırmayın uyarısı, "içermez", "değildir"
 ['','sitrik','İçindekiler: su, tensit, sitrik asit.\nUyarı: Kireç çözücülerle karıştırmayınız.'],
 ['','sitrik','Kireç çözücüler ve tuvalet temizleyicilerle birlikte kullanmayınız. İçindekiler: su, tensit, sitrik asit'],
 ['','sitrik','Kireç çözücü ile karıştırmayın. İçindekiler: su, tensit, sitrik asit'],
 ['','sitrik','Do not mix with descalers or toilet cleaners. Ingredients: water, surfactant, citric acid'],
 ['','sitrik','Çamaşır suyu, sodyum hipoklorit. Sitrik asit gibi asitlerle karıştırmayınız.'],
 ['','sitrik','Never mix with citric acid, vinegar.'],
 ['','sitrik','KİREÇ ÇÖZÜCÜ\nSu, tensit. Sitrik asit içermez.'],
 ['','sitrik','Descaler. Water, surfactant. Free from citric acid.'],
 ['','sitrik','Kireç çözücü değildir. İçindekiler: su, tensit, sitrik asit'],
 // satır sonu: küçük harfle ya da bağlaçtan sonra süren uyarı tek cümledir; büyük harfle başlayan satır yeni cümledir
 ['','sitrik','Kireç çözücü ile\nkarıştırmayınız. İçindekiler: su, tensit, sitrik asit'],
 ['','sitrik','Kireç çözücü ve\nTuvalet temizleyicilerle karıştırmayınız. İçindekiler: su, tensit, sitrik asit'],
 ['tur','sitrik','Kireç çözücü ve parlatıcı\nÇamaşır suyu ile karıştırmayınız\nİçindekiler: su, tensit, sitrik asit'],
 // başka maddeler
 ['','laktik','Kireç çözücü. Su, polylactic acid, thiolactic acid'],
 ['','laktik','Kireç çözücü. Su, lactic acid bacteria ferment'],
 ['','sitrik','Kireç çözücü. Su, sodium citrate, triethyl citrate, citric acid esters'],
];
// Bozma turu 23.12.2026: [bulgu, asit sayılır mı, metin]. Beklenen, kuralın cümlesinden yazıldı (belgeler/mimari/urun.md), kodun çıktısından değil.
const ASIT_BOZMA=[
 ['B1',1,"KİREÇ ÇÖZÜCÜ\nİçindekiler: su, tensit, sülfamik asit (%5-15), parfüm\n5 litre suya 1 kapak karıştırın"],
 ['B1',1,"KİREÇ ÇÖZÜCÜ\nİçindekiler: su, tensit, sülfamik asit, parfüm\nçamaşır suyu ile birlikte kullanmayınız."],
 ['B1',1,"KİREÇ ÇÖZÜCÜ\nİçindekiler: su, tensit, sülfamik asit, parfüm\nÇamaşır suyu ile birlikte kullanmayınız."],
 ['B1',1,"Kireç Çözücü. Su, tensit, sülfamik asit (tahriş edici, gözle temastan kaçının)"],
 ['B1',1,"KİREÇ ÇÖZÜCÜ İÇİNDEKİLER: SU, SÜLFAMİK ASİT, PARFÜM GÖZLE TEMASINDAN KAÇININ"],
 ['B2',1,"LIMESCALE REMOVER Do not mix with bleach Ingredients: water, surfactant, citric acid"],
 ['B2',1,"Limescale remover: do not mix with bleach, water, surfactant, citric acid 10%"],
 ['B2',1,"Never use this descaler together with bleach. Water, surfactant, citric acid."],
 ['B2',1,"Kireç çözücü, çamaşır suyu ile karıştırılmaz\nSu, tensit, sülfamik asit"],
 ['B2',1,"Descaler Ingredients: water, sulfamic acid, perfume Avoid contact with eyes"],
 ['B2',1,"Limescale remover. For best results, mix with water. Contains: water, surfactant, citric acid"],
 ['B3',0,"Çamaşır suyu. Sodyum hipoklorit. Şunlarla karıştırmayınız:\n- Sitrik asit\n- Kireç çözücü"],
 ['B3',0,"Çamaşır suyu. Sodyum hipoklorit. Şunlarla karıştırmayın: Sitrik asit, kireç çözücü."],
 ['B3',0,"Bleach. Sodium hypochlorite. Do not mix with:\n- Citric acid\n- Phosphoric acid\n- Descalers"],
 ['B3',0,"Bleach. Sodium hypochlorite. Do not mix with:\n1. Citric acid\n2. Phosphoric acid\n3. Descalers"],
 ['B3',0,"Bleach. Water, sodium hypochlorite.\nDo not mix with:\n* Citric acid\n* Descalers"],
 ['B4',0,"Sıvı deterjan. Su, tensit, sitrik asit. Kireç çözücü ürünlerle karıştırmayınız."],
 ['B4',0,"Sıvı deterjan. Su, tensit, sitrik asit. Çamaşır suyu, kireç çözücü vb. ürünlerle karıştırmayın"],
 ['B4',0,"Sıvı deterjan. Su, tensit, sitrik asit. Kireç çözücü kullanmayın."],
 ['B4',0,"Sıvı deterjan. Su, tensit, sitrik asit. Kireç çözücü eklemeyin."],
 ['B4',0,"Detergent. Water, surfactant, citric acid. Do not add toilet cleaner."],
 ['B4',0,"Detergent. Water, surfactant, citric acid. Keep away from toilet cleaners."],
 ['B4',0,"Detergent. Water, surfactant, citric acid. Dangerous gases if combined with toilet cleaners."],
 ['B4',0,"Detergent. Water, surfactant, citric acid.\nDo not mix with:\nToilet cleaners\nDescalers"],
 ['B5',0,"Ingredients: water\nSodium laureth sulfate: 10%\nCitric acid: 1%\nPerfume: 0.5%"],
 ['B5',0,"İçindekiler:\nAnyonik yüzey aktif madde: %5-15\nSitrik asit\nParfüm"],
 ['B5',0,"Detergent\nAnionic surfactants: 5-15%\nCitric acid: <1%"],
 ['B5',1,"İçindekiler: su, tensit, %5-15 sitrik asit"],
 ['B5',1,"İçindekiler: su, tensit, %5-15\nsitrik asit, parfüm"],
 ['B8',0,"Kireç çözücü. Su, tensit, sitrik asit (%5-15, pH ayarlayıcı)"],
 ['B8',0,"Kireç çözücü. Su, tensit, sitrik asit (%5-15) (pH ayarlayıcı)"],
 ['B8',0,"Descaler. Water, surfactant, Citric Acid (used as pH adjuster)"],
 ['B9',0,"Kireç çözücü. Sitrik asit ve fosforik asit içermez."],
 ['B9',0,"Descaler. Free from phosphoric acid, citric acid."],
 ['B9',0,"Descaler. Doesn't contain citric acid."],
 ['B9',0,"Descaler. Doesn’t contain citric acid."],
 ['B9',0,"Kireç çözücü. Sitrik asit bulunmaz."],
 ['B9',0,"Kireç çözücü. Sitrik asit eklenmemiştir."],
 ...["Kireç ve Leke Çözücü","Kireç ve Kir Sökücü","Kireç, Pas ve Kir Çözücü","Kireçsökücü","Klozet İçi Temizleyici","Tuvalet ve Banyo Temizleyici","Limescale & Soap Scum Remover"].map(a=>['B10',1,a+". Su, tensit, sitrik asit, parfüm"]),
 ...["laktik asit %10 (w/w)","citric acid (10% w/w)","laktik asit (%10 a/a)","sitrik asit %10'dan fazla","%5 veya üzeri ancak %15'ten az sitrik asit","5% or over but less than 15% citric acid"].map(a=>['B11',1,"İçindekiler: su, tensit, "+a+", parfüm"]),
 ['B12',1,"Limon tuzu 500 g"],['B12',1,"Sitrik Asit Monohidrat 25 kg"],['B12',1,"Etkin madde: Laktik asit (%10 a/a)"],
 ['B13',0,"İçindekiler: su, tensit, %15-30 sitrik asit tuzları"],['B13',0,"Descaler. Water, surfactant, citric acid trisodium salt"],
 ['8.1',0,"Descaler. Water, surfactant. Do not mix with citric acid."],
 ['8.2',1,"KİREÇ ÇÖZÜCÜ\nSu, tensit, sülfamik asit, parfüm\nÇamaşır suyu ile birlikte kullanmayınız."],
 ['8.3',1,"Kireç çözücü. Su, tensit, 5itrik asit, tuz"],
 ['8.4',1,"Su, %5'ten az sitrik asit, tensit"],
 ['8.5',1,"Temizleyici. Sitrik asit ile temizlik. İçindekiler: su, sitrik asit, tensit"],
 ['8.6',1,"İçindekiler: su, tensit, Citric acid monohydrate 10%, parfüm"],
 ['Y',0,"Sıvı deterjan. Su, tensit, sitrik asit. Kireç çözücülerle birlikte kullanmayınız."],
 ['Y',0,"Sıvı deterjan. Su, tensit, sitrik asit. Asla kireç çözücü ile karıştırmayın."],
 ['Y',0,"Sıvı deterjan. Su, tensit, sitrik asit. Tuz ruhu, kireç çözücü gibi asitli ürünlerle karıştırıldığında zehirli gaz çıkar."],
 ['Y',0,"Sıvı deterjan. Su, tensit, sitrik asit. Kireç çözücü, tuz ruhu ve çamaşır suyu ile karıştırmayınız."],
 ['Y',0,"Sıvı deterjan\nKireç çözücü, tuz ruhu ve çamaşır suyu ile karıştırmayınız\nSu, tensit, sitrik asit"],
 ['Y',0,"Detergent. Water, surfactant, citric acid. Do not use with bleach or limescale remover."],
 ['Y',0,"Detergent. Water, surfactant, citric acid. Do not use together with descalers, bleach or ammonia."],
 ['Y',0,"Detergent. Water, surfactant, citric acid. Not suitable for use with descaler."],
 ['Y',0,"Çamaşır suyu. Sodyum hipoklorit. Sitrik asit, sülfamik asit ve kireç çözücü ürünlerle temas ettirmeyin."],
 ['Y',0,"Çamaşır suyu. Sodyum hipoklorit. Asitlerle (sitrik asit, tuz ruhu) karıştırmayın."],
 ['B2',1,"Kireç çözücü (çamaşır suyu ile karıştırmayınız). Su, tensit, sülfamik asit"],
 ['B4',0,"Sıvı deterjan. Su, tensit, sitrik asit. Asla kireç çözücü ya da tuvalet temizleyici eklemeyin."],
 ['B4',0,"Detergent. Water, surfactant, citric acid. Mixing this product with toilet cleaners is dangerous."],
 ['B4',0,"Detergent. Water, surfactant, citric acid. No need for descaler."],
 ['B4',0,"Kireç çözücü değil, deterjandır. Su, tensit, sitrik asit"],
 ['B4',0,"Tuvalet temizleyici olarak kullanmayınız. Su, tensit, sitrik asit"],
 ['B4',0,"Kireç çözücü yerine geçmez. Su, tensit, sitrik asit"],
 ['B4',0,"Not for use as toilet cleaner. Water, surfactant, citric acid"],
 ['B11',1,"İçindekiler: su, tensit, ≥%5 <%15 sülfamik asit, parfüm"],
 ['B11',1,"İçindekiler: su, tensit, sülfamik asit (yüzde 10), parfüm"],
 ['B11',1,"İçindekiler: su, tensit, sülfamik asit (min. %5), parfüm"],
 ['B11',1,"Water, surfactant, 10% w/w citric acid, perfume"],
 ['B11',1,"Water 80% / Surfactant 5% / Citric acid 10% / Perfume"],
 ['B12',1,"Sitrik asit granül 1 kg"],
];
ASIT_BOZMA.forEach(([b,v,m])=>ok(TL.analyzeT(m,T,K).subs.some(x=>x.s.kosul)===!!v,'asit '+b+', '+(v?'uyarı kaçtı: ':'yanlış uyarı: ')+m));
{ // Bozma turunun ikinci ayağı: sınayanın metinleri ve dizilim matrisi (veri dosyasında)
  const V=require('./veri/temizlik_asit_uyari.js'),say=(m,ad)=>TL.analyzeT(m,T,K,ad).subs.some(x=>x.s.kosul);let ar=0,ek=0;
  // Önce takılma: sonsuz döngü testi asılı bırakmasın, vm süre sınırı keser ve süreç durur
  let son='',st='';try{require('vm').runInNewContext('f()',{f:()=>V.TAKILMA.forEach(m=>{son=m;L_ASIT.tAsitEtkin(m,T)})},{timeout:8000})}catch(e){st=e.code||e.message}
  ok(!st&&V.TAKILMA.length===728,'liste kilitliyor ('+V.TAKILMA.length+' metin): '+st+' '+son);
  if(st){console.log(n+' denetim, '+fail+' hata (takıldı, kalan koşulmadı)');process.exit(1)}
  V.METIN.forEach(([b,v,m,ad])=>ok(say(m,ad)===!!v,'asit metni '+b+', '+(v?'uyarı kaçtı: ':'yanlış uyarı: ')+m));
  for(const l in V.ARTI)for(const d in V.ARTI_DIZ)for(const t of V.ARTI[l].t)for(const w of V.ARTI[l].w)for(const i of V.ARTI[l].i){const m=V.ARTI_DIZ[d](t,w,i,l);ar++;ok(say(m),'asit matrisi '+d+', uyarı kaçtı: '+m)}
  for(const l in V.EKSI)for(const d in V.EKSI_DIZ)for(const u of V.EKSI[l].u)for(const w of V.EKSI[l].w){const m=V.EKSI_DIZ[d](u,w,l);ek++;ok(!say(m),'asit matrisi '+d+', yanlış uyarı: '+m)}
  ok(V.METIN.length>=472&&ar===1458&&ek===432,'asit derlemi eksik: '+V.METIN.length+', '+ar+', '+ek);
}
// Boşluk dizisi kalıpları kilitlemesin: 4000 boşluk birkaç ms sürer, eski kalıplarla dakikalar sürüyordu. Kilitlenirse test asılı kalmasın diye vm süre sınırıyla kesilir.
{let s='';try{require('vm').runInNewContext('f()',{f:()=>L_ASIT.tAsitEtkin('Kireç çözücü sitrik asit'+' '.repeat(4000)+'parfüm',T)},{timeout:5000})}catch(e){s=e.code||e.message}
 ok(!s,'boşluk dizisi kilitliyor: '+s);}
// Aynı kural asit adı çok tekrarlanınca da kilitlenmesin (30.000 karakter 7,6 sn sürüyordu; şimdi 0,2 sn'nin altında)
{let s='';try{require('vm').runInNewContext('f()',{f:()=>L_ASIT.tAsitEtkin('sitrik asit ve '.repeat(2000),T)},{timeout:5000})}catch(e){s=e.code||e.message}
 ok(!s,'asit adı tekrarı kilitliyor: '+s);}
// "Karıştırmayın" cümlesinde anılan madde ürünün içeriği sayılmaz (tYalnizUyari): tuz ruhu, hipoklorit, amonyak, klor grubu. Sınıf ürünün kendi maddesinden gelir; kuşkuda sayılır.
const UYARIDA=[
['klor',"Bleach. Contains sodium hypochlorite. Do not mix with acids or ammonia."],
['klor',"Bleach. Sodium hypochlorite <5%. Never mix with ammonia, hydrochloric acid or toilet cleaners."],
['klor',"Çamaşır suyu. İçindekiler: su, sodyum hipoklorit. Tuz ruhu ile karıştırmayınız."],
['klor',"Çamaşır suyu. Sodyum hipoklorit (%5'ten az). Tuz ruhu, amonyak ve asitlerle karıştırmayınız."],
['klor',"Çamaşır suyu\nİçindekiler: su, sodyum hipoklorit asitli ürünlerle karıştırmayınız"],
['klor',"Çamaşır suyu\nSodyum hipoklorit\nAsitlerle karıştırmayınız"],
['klor',"Sodyum hipoklorit, sitrik asit ile karıştırmayın"],
['asit',"Tuz ruhu. Hidroklorik asit %18. Çamaşır suyu ile karıştırmayınız."],
['asit',"Hidroklorik asit içerir. Çamaşır suyu ile karıştırmayın. H314"],
['asit',"Tuz ruhu çamaşır suyu ile karıştırmayınız"],
['',"Sıvı deterjan. Su, tensit. Sodyum hipoklorit veya amonyak içeren ürünlerle karıştırmayın."],
['',"Detergent. Water, surfactant. Do not mix with chlorine-based bleaching agents."],
['klor',"%5'ten az klor bazlı ağartıcı, parfüm. Asitli ürünlerle karıştırmayınız."],
['amonyak',"Cam temizleyici. Su, amonyak, parfüm. Çamaşır suyu ile karıştırmayın."],
['amonyak',"Glass cleaner. Water, ammonia. Do not mix with bleach."],
['klor',"Do not mix with acids\nSodium hypochlorite <5%"],
['klor',"Do not mix with acids, sodium hypochlorite 4%"],
['klor',"Çamaşır suyu, sodyum hipoklorit. Şunlarla karıştırmayınız:\n- Amonyak\n- Tuz ruhu"],
];
UYARIDA.forEach(([b,m])=>{const s=[].concat(L_ASIT.tSiniflar(TL.analyzeT(m,T,K))).join();ok(s===b,'karıştırma cümlesi: beklenen "'+b+'", çıkan "'+s+'": '+m)});

ASIT.forEach(([olcut,id,m,ad])=>{
  const e=L_ASIT.tAsitEtkin(m,T,ad)[id]||'',A=TL.analyzeT(m,T,K,ad),var_=A.subs.some(x=>x.s.id===id);
  ok(e===olcut,'etkin asit: beklenen "'+olcut+'", çıkan "'+e+'": '+m);
  ok(var_===!!olcut,'etkin asit, analyzeT: '+var_+': '+m);
});
{ // Sülfamik asit INCI dizininde yok: adı, karıştırma uyarısı ve karşılaştırma satırı boş kalmaz
  const A=TL.analyzeT('Kireç çözücü. Su, sülfamik asit',T,K),S=TL.summarizeT(A);
  ok(S.mix&&S.mixWhy.join()==='SULFAMIC ACID','sülfamik asit özette adıyla: '+S.mixWhy);
  ok(L_ASIT.tMaddeAd(A.subs[0].s)==='SULFAMIC ACID','sülfamik asit adı');
  // Karşılaştırma da ürün türünü addan okur (sonuç ekranıyla aynı); satır adı boş değil
  const kars=ad=>L_ASIT.cmpProductT('İçindekiler: su, tensit, sülfamik asit',T,K,{},ad);
  ok(kars('Marka Kireç Çözücü').S.mix&&!kars('Marka Deterjan').S.mix,'karşılaştırma: ürün türü addan');
  ok(kars('Marka Kireç Çözücü').items.some(x=>x.key==='SULFAMIC ACID'&&x.name==='SULFAMIC ACID'),'karşılaştırma: sülfamik asit satırı');
  // Benzer yazım (OCR) eşleşmesi aynı ölçütten geçer
  ok(TL.analyzeT('Aqua, Sodium Laureth Sulfate, Parfum, Citrlc Acid',T,K).subs.length===0,'OCR yazımı da sonda sayılmaz');
  ok(TL.analyzeT('Aqua, Citrlc Acid, Parfum',T,K).subs.some(x=>x.s.id==='sitrik'),'OCR yazımı ilk sırada sayılır');
  ok(TL.analyzeT('Kireç çözücü. Su, tensit, Citrlc Acid',T,K).subs.some(x=>x.s.id==='sitrik'),'OCR yazımı türle sayılır');
  // Koşullu maddelerin hepsi kaynaklı, CAS kimlikli ve "açığa çıkabilir" diyor
  const Q=tdb.subs.filter(s=>s.kosul);ok(Q.length===5,'koşullu asit sayısı '+Q.length);
  Q.forEach(s=>ok(s.kosul==='etkin_asit'&&s.kind==='asit'&&s.mix&&/^\d{2,7}-\d\d-\d$/.test(s.cas)&&s.sources.length>=2&&/çıkabilir/.test(s.text),'asit verisi '+s.id));
}

// Hız: uzun metin
const long=cases.map(c=>c[0]).join(' ').repeat(3);const t0=Date.now();TL.analyzeT(long,T,K);const ms=Date.now()-t0;
ok(ms<1500,'yavaş: '+ms+' ms');
console.log(n+' denetim ('+cases.length+' temizlik durumu, '+AL.length+' eş anlamlı durumu, '+ms+' ms), '+fail+' hata');
process.exit(fail?1:0);
