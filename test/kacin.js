// Kaçındıklarım eşleştiricisi (js/kacin.js) ve kaydedilen temizlik ürünleriyle karıştırma (js/temizlik.js tSiniflar/evKarisim). Çalıştır: node test/kacin.js
// Kural (js/kacin.js başı): grup yazımları etikette yazıldığı gibi döner; olumsuz ifade, "-süz/-free", yağ alkolleri ve şeker alkolü sayılmaz;
// grup yalnızca kendi türlerinde aranır; seçim yoksa ya da bu türde aranacak grup yoksa sonuç null (kart yok).
const fs=require('fs');
Object.assign(globalThis,require('./yukle.js'));
let fail=0,n=0;
function ok(c,msg){n++;if(!c){fail++;console.log('HATA',msg)}}
const tr=JSON.parse(fs.readFileSync(__dirname+'/../i18n/tr.json','utf8')),en=JSON.parse(fs.readFileSync(__dirname+'/../i18n/en.json','utf8'));

// Her grubun iki dilde adı var; kimlikler tekil
ok(KACIN_GRUP.length===7,'grup sayısı 7: '+KACIN_GRUP.length);
ok(new Set(KACIN_GRUP.map(g=>g.id)).size===KACIN_GRUP.length,'grup kimlikleri tekil');
KACIN_GRUP.forEach(g=>{ok(tr['kacin.grup.'+g.id]&&en['kacin.grup.'+g.id],'çeviri yok: kacin.grup.'+g.id);ok(g.tur.length&&g.tur.every(x=>['gida','koz','tem'].includes(x)),'tür listesi: '+g.id)});

const P=(kacin,kacinOzel)=>({kacin:kacin||[],kacinOzel:kacinOzel||[]});
// Bulunan yazımlar: [grup, tür, metin, beklenen yazımlar]
const VAR=[
  ['palm','gida','İçindekiler: su, şeker, palm yağı, tuz.',['palm yağı']],
  ['palm','gida','Bitkisel yağlar (palm çekirdek yağı, ayçiçek yağı).',['palm çekirdek yağı']],
  ['palm','gida','Ingredients: sugar, palm oil, cocoa.',['palm oil']],
  ['palm','koz','Ingredients: Aqua, Elaeis Guineensis Oil, Glycerin.',['Elaeis Guineensis Oil']],
  ['silikon','koz','Ingredients: Aqua, Dimethicone, Cyclopentasiloxane, Amodimethicone.',['Dimethicone','Cyclopentasiloxane','Amodimethicone']],
  ['silikon','tem','Su, silikon, parfüm.',['silikon']],
  ['paraben','koz','Aqua, Methylparaben, Propylparaben.',['Methylparaben','Propylparaben']],
  ['sulfat','koz','Aqua, Sodium Laureth Sulfate, Cocamidopropyl Betaine.',['Sodium Laureth Sulfate']],
  ['sulfat','koz','Aqua, Sodium Lauryl Ether Sulphate.',['Sodium Lauryl Ether Sulphate']],
  ['sulfat','tem','Su, sodyum lauril eter sülfat, tuz.',['sodyum lauril eter sülfat']],
  ['sulfat','koz','Aqua, SLES, Parfum.',['SLES']],
  ['palm','gida','Gluten free, palm oil, sugar.',['palm oil']],
  ['alkol','gida','Su, şeker, etil alkol.',['etil alkol']],
  ['alkol','gida','Su şeker etil alkol aroma',['etil alkol']],   // virgülsüz okuma: "şeker" (şeker alkolü istisnası) etil alkolün önünde kalır; istisna yalnız tek sözcüklü kalıba
  ['folik','gida','Un, vitaminler (folik asit, demir).',['folik asit']],
  ['folik','gida','Flour, folic acid, iron.',['folic acid']],
  ['alkol','gida','İçindekiler: su, şeker, etil alkol, aroma.',['etil alkol']],
  ['alkol','gida','Ingredients: water, ethyl alcohol.',['ethyl alcohol']],
  ['alkol','koz','Ingredients: Aqua, Alcohol Denat., Glycerin.',['Alcohol Denat']],
  ['alkol','koz','Aqua, Alcohol, Parfum.',['Alcohol']],
  ['alkol','koz','Aqua, Ethanol.',['Ethanol']],
  ['kafein','gida','Su, şeker, kafein, aroma.',['kafein']],
  ['kafein','koz','Aqua, Caffeine.',['Caffeine']],
  // Bozma turu (Reality Checker, 19.12.2026). Y1: "ilave edilmiştir" olumlu
  ['folik','gida','Un, vitamin. Folik asit ilave edilmiştir.',['Folik asit']],
  ['kafein','gida','Su, aroma. Kafein ilave edilmiştir.',['Kafein']],
  // Y2: palm yazımları (karışık bitkisel yağ beyanı, OCR satır kırılması, bitişik okuma, kozmetik türevleri, öteki diller)
  ['palm','gida','İçindekiler: şeker, bitkisel yağ (palm), kakao.',['palm']],
  ['palm','gida','Bitkisel yağlar (palm, ayçiçek), şeker.',['palm']],
  ['palm','gida','Ingredients: sugar, vegetable oils (palm, rapeseed).',['palm']],
  ['palm','gida','Vegetable fats (palm kernel, coconut).',['palm kernel']],
  ['palm','gida','Şeker, palm\nyağı, kakao.',['palm yağı']],
  ['palm','gida','Şeker, palm-\nyağı, kakao.',['palm yağı']],
  ['palm','gida','Şeker, palmyağı, kakao.',['palmyağı']],
  ['palm','koz','Sodium Palmate, Sodium Palm Kernelate, Aqua.',['Sodium Palmate','Sodium Palm Kernelate']],
  ['palm','koz','Aqua, Palm Kernel Acid, Hydrogenated Palm Glycerides.',['Palm Kernel Acid','Hydrogenated Palm Glycerides']],
  ['palm','gida','Zucker, Palmöl, Kakao.',['Palmöl']],
  ['palm','koz','Aqua, Elaeis Oleifera Kernel Oil, Palmamidopropyl Betaine, Dipalmoylethyl Hydroxyethylmonium Methosulfate.',['Elaeis Oleifera Kernel Oil','Palmamidopropyl Betaine','Dipalmoylethyl Hydroxyethylmonium Methosulfate']],
  ['palm','gida','Sucre, huile de palme, cacao.',['huile de palme']],
  // O2/O3/O4/D4
  ['sulfat','tem','Su, sodyum lauret sülfat, tuz.',['sodyum lauret sülfat']],
  ['sulfat','koz','Aqua, Sodium Lauryl\nSulfate, Parfum.',['Sodium Lauryl Sulfate']],
  ['sulfat','koz','Aqua, Sodium Cetearyl Sulfate.',['Sodium Cetearyl Sulfate']],
  ['silikon','koz','Aqua, Trimethylsiloxysilicate, Polymethylsilsesquioxane, Polysilicone-11.',['Trimethylsiloxysilicate','Polymethylsilsesquioxane','Polysilicone-11']],
  ['alkol','gida','Wasser, Zucker, Alkohol.',['Alkohol']],
  ['kafein','gida','Wasser, Koffein.',['Koffein']],
  ['folik','gida','Mehl, Folsäure.',['Folsäure']],
];
VAR.forEach(([g,mod,metin,bek])=>{
  const r=kacinAra(metin,P([g]),mod),b=r&&r.bulunan.filter(x=>x.id===g)[0];
  ok(b&&bek.every(s=>b.l.includes(s))&&b.l.length===bek.length,g+'/'+mod+': "'+metin+'" → '+JSON.stringify(b&&b.l)+', beklenen '+JSON.stringify(bek));
});
// Sayılmayanlar: olumsuz ifade, -süz/-free, yağ alkolleri, başka alkoller, şeker alkolü, benzer ad
const YOK=[
  ['palm','gida','İçindekiler: su, şeker, tuz. Palm yağı içermez.'],
  ['palm','gida','Ingredients: water, sugar, salt. Contains no palm oil.'],
  ['palm','gida','Palm oil free. Ingredients: sugar.'],
  ['palm','gida','Free from palm oil.'],
  ['palm','gida','Palm yağı yoktur.'],
  ['alkol','gida','Alkolsüz içecek. İçindekiler: su, şeker, aroma.'],
  ['alkol','gida','Alcohol free. Ingredients: water.'],
  ['alkol','gida','Tatlandırıcı (şeker alkolü), su.'],
  ['alkol','koz','Ingredients: Aqua, Cetyl Alcohol, Cetearyl Alcohol, Glycerin.'],
  ['alkol','koz','Aqua, Benzyl Alcohol, Stearyl Alcohol, Isopropyl Alcohol.'],
  ['kafein','gida','Kafeinsiz kahve.'],
  ['paraben','koz','Paraben free. Aqua, Parfum.'],
  ['silikon','koz','Aqua, Glycerin, Silica.'],
  ['sulfat','koz','Aqua, Sodium Chloride, Magnesium Sulfate.'],
  ['folik','gida','Un, folat, demir.'],
  // Bozma turu. O1: ana motordaki olumsuzluklar; virgülle sıralanan olumsuz iddia
  ['palm','gida','Su, şeker. Palm yağı yok.'],
  ['palm','gida','Palm yağı içermiyor. Su, şeker.'],
  ['alkol','gida','Alkol kullanılmamaktadır. Su, şeker.'],
  ['paraben','koz','Paraben/Alkol içermeyen formül. Aqua.'],
  ['paraben','koz','%0 paraben. Aqua, Glycerin.'],
  ['alkol','koz','%0 alkol. Aqua, Glycerin.'],
  ['paraben','koz','Paraben, silikon ve SLS içermez. Aqua.'],
  ['silikon','koz','Paraben, silikon ve SLS içermez. Aqua.'],
  ['silikon','koz','No parabens, silicones or sulfates. Aqua.'],
  ['palm','gida','Free from gluten, palm oil and preservatives. Sugar.'],
  ['folik','gida','Folik asit eklenmemiştir. Un.'],
  ['folik','gida','Folik asit ilave edilmemiştir. Un.'],
  // O2: alkol olmayan "alcohol" adları (koku alerjenleri, yün, kaprilil)
  ['alkol','koz','Aqua, Cinnamyl Alcohol, Anise Alcohol, Caprylyl Alcohol.'],
  ['alkol','koz','Aqua, Dichlorobenzyl Alcohol, Wool Alcohol.'],
  ['alkol','koz','Su, setostearil alkol, setearil alkol.'],
  ['alkol','koz','Eau, alcool cétylique, glycérine.'],
  // palm şekeri / palm kalbi palm yağı değildir; palmitat kaynağı belirsiz (sayılmaz)
  ['palm','gida','Hindistan cevizi, palm şekeri, palm kalbi.'],
  ['palm','gida','Palm sugar, hearts of palm.'],
  ['palm','koz','Aqua, Ascorbyl Palmitate, Isopropyl Palmitate.'],
  ['palm','koz','Aqua, Acer Palmatum Leaf Extract, Palmaria Palmata Extract, Euterpe Oleracea Palm Heart Extract.'],
];
YOK.forEach(([g,mod,metin])=>{
  const r=kacinAra(metin,P([g]),mod);
  ok(r&&r.aranan===1&&!r.bulunan.length,g+'/'+mod+': "'+metin+'" bulundu sayıldı: '+JSON.stringify(r&&r.bulunan));
});
// Tür: grup yalnız kendi türünde aranır; seçim yoksa null
ok(kacinAra('Su, methylparaben, dimethicone.',P(['paraben','silikon']),'gida')===null,'gıdada paraben/silikon aranmaz (null)');
ok(kacinAra('Aqua, Methylparaben.',P(['paraben']),'koz').bulunan.length===1,'kozmetikte paraben aranır');
ok(kacinAra('Un, folik asit.',P(['folik']),'koz')===null,'kozmetikte folik asit aranmaz');
ok(kacinAra('Palm yağı.',P(),'gida')===null,'seçim yok: null');
ok(kacinAra('Palm yağı.',null,'gida')===null,'profil yok: null');
ok(kacinAra('Palm yağı.',P(['yok_boyle'],[]),'gida')===null,'bilinmeyen grup kimliği sayılmaz');
// Kendi eklenen ad üç türde aranır, bulunanlar ad ile döner
['gida','koz','tem'].forEach(mod=>{
  const r=kacinAra('İçindekiler: su, zeytinoloz.',P([],['Zeytinoloz']),mod);
  ok(r&&r.bulunan.length===1&&r.bulunan[0].ad==='Zeytinoloz'&&r.bulunan[0].l[0]==='zeytinoloz',mod+': kendi eklenen ad bulunmadı: '+JSON.stringify(r));
});
// Kart verisi: bulundu sarı + "siz seçtiniz"; bulunamadı yeşil + onay değil; aranacak yok → null
{
  const v=kacinKartVeri('Su, palm yağı.',P(['palm']),'gida');
  ok(v&&v.cls==='y'&&v.title===t('kacin.var')&&v.lines[0]===t('kacin.grup.palm')+': palm yağı'&&v.lines.includes(t('kacin.siz')),'bulundu kartı: '+JSON.stringify(v));
  const y=kacinKartVeri('Su, tuz.',P(['palm']),'gida');
  ok(y&&y.cls==='g'&&y.title===t('kacin.yok')&&/onay değildir/.test(y.lines[0]),'bulunamadı kartı: '+JSON.stringify(y));
  ok(kacinKartVeri('Su.',P(['silikon']),'gida')===null,'aranacak yok: kart yok');
  ok(!/güvenli|uygun/i.test(t('kacin.yok')+t('kacin.yok_not')+t('kacin.siz')),'"güvenli/uygun" denmez');
}

// Karıştırma: sınıflar veriden, çiftler iki yönde, aynı sınıf ve amonyak+asit yok
{
  const tdb=JSON.parse(fs.readFileSync(__dirname+'/../data/temizlik.json')),T=buildTIndex(tdb);
  const sin=x=>tSiniflar(analyzeT(x,T,null));
  const KL="Su, sodyum hipoklorit (%5'ten az), sodyum hidroksit.",AS='Su, hidroklorik asit (%5-15).',AM='Su, amonyak, parfüm.';
  ok(sin(KL).join()==='klor','klorlu: '+sin(KL));ok(sin(AS).join()==='asit','asitli: '+sin(AS));ok(sin(AM).join()==='amonyak','amonyaklı: '+sin(AM));
  ok(sin('Ingredients: water, sodium hypochlorite.').join()==='klor','EN klorlu');ok(sin('Ingredients: water, hydrochloric acid.').join()==='asit','EN asitli');
  ok(sin('Su, sabun, parfüm.').length===0,'sınıfsız ürün');
  ok(sin('İçindekiler: %5\'ten az klor bazlı ağartıcılar, sabun.').join()==='klor','klor grubu (madde adı yazmadan): '+sin('İçindekiler: %5\'ten az klor bazlı ağartıcılar, sabun.'));
  ok(sin('Su, aktif klor.').join()==='klor','aktif klor: '+sin('Su, aktif klor.'));
  const k=(ad,s)=>({ad:ad,siniflar:s});
  const r1=evKarisim(['asit'],[k('Klor A',['klor'])]);
  ok(r1.length===1&&r1[0].ad==='Klor A'&&r1[0].bu==='asit'&&r1[0].o==='klor'&&r1[0].gaz==='klor','asit taranan, klor kayıtlı: '+JSON.stringify(r1));
  const r2=evKarisim(['klor'],[k('Asit A',['asit']),k('Amonyak A',['amonyak'])]);
  ok(r2.length===2&&r2[0].gaz==='klor'&&r2[1].gaz==='zehir'&&r2[1].o==='amonyak','klor taranan, iki kayıt: '+JSON.stringify(r2));
  ok(evKarisim(['klor'],[k('Klor B',['klor'])]).length===0,'aynı sınıf: yok');
  ok(evKarisim(['amonyak'],[k('Asit A',['asit'])]).length===0,'amonyak + asit: kuralda yok');
  ok(evKarisim([],[k('Klor B',['klor'])]).length===0,'taranan sınıfsız: yok');
  ok(evKarisim(['klor','asit'],[k('X',['klor','asit'])]).length===1,'iki sınıflı iki ürün: tek satır (gaz başına)');
}

console.log(n+' kaçındıklarım/karışım denetimi, '+fail+' hata');
process.exit(fail?1:0);
