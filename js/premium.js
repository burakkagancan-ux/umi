/* Umi Premium: saf mantık (DOM yok; testli: test/premium.js). Arayüz js/arayuz_premium.js, mağaza köprüsü js/magaza.js.
   Kullanıcı kararları (18.12.2026): tarama ve bütün uyarılar/kaynaklar her zaman ücretsiz ve sınırsız (CLAUDE.md değişmez ilke, D-01);
   Premium = aile profilleri (Ben + en çok 4 üye), sınırsız ürün karşılaştırma, sınırsız tarama geçmişi görme. Premium değilken
   karşılaştırma ve geçmiş açma her ürün türü için günde 5 kez ücretsiz. Fiyat yapısı Intona'daki gibi: aylık + yıllık abonelik ve
   ömür boyu satın alma; ömür boyu fiyatı kurucu kademeleriyle (ilk 100, sonraki 1000, sonraki 5000 alıcı, sonra normal fiyat).
   Fiyatların kendisi mağazada (bölgeye göre); uygulama mağazanın yerel fiyat metnini gösterir. Burada yalnız ürün kimlikleri. */
export var PREMIUM_AYAR={
  gunlukHak:5,                    // Premium değilken her tür için günde ücretsiz kullanım (karşılaştırma ve geçmiş ayrı sayılır)
  hakOzellik:["kars","gecmis"],   // günlük hakkı olan özellikler
  turler:["gida","koz","tem"],
  aileEnFazla:4,                  // "Ben" dışında en çok aile üyesi
  aileAdEnUzun:30,
  kurucuKademe:[100,1000,5000],   // ömür boyu kurucu kademelerinin koltuk sayısı; sonrası normal fiyat (4. kademe)
  urun:{aylik:"umi_premium_aylik",yillik:"umi_premium_yillik",omur:"umi_omur_t"}   // ömür boyu: umi_omur_t1..t4
};

/* Ömür boyu satışı sayısına göre sıradaki alıcının kademesi (1–4) */
export function kurucuKademe(satilan){
  var son=0,k=PREMIUM_AYAR.kurucuKademe;
  for(var i=0;i<k.length;i++){son+=k[i];if(satilan<son)return i+1}
  return k.length+1;
}
/* Bu kademede kalan koltuk; normal fiyatta (son kademe) ya da sayı bilinmiyorsa null */
export function kurucuKalan(satilan){
  if(typeof satilan!=="number"||!isFinite(satilan)||satilan<0)return null;
  var kd=kurucuKademe(satilan),k=PREMIUM_AYAR.kurucuKademe;
  if(kd>k.length)return null;
  var son=0;for(var i=0;i<kd;i++)son+=k[i];
  return son-satilan;
}
/* Kademenin ömür boyu ürün kimliği */
export function omurUrun(kademe){return PREMIUM_AYAR.urun.omur+kademe}
/* Sunucu yanıtı {"satilan":N} → N; geçersizse null (uydurma sayı yok) */
export function kurucuOku(j){
  var n=j&&j.satilan;
  return typeof n==="number"&&isFinite(n)&&n>=0&&Math.floor(n)===n?n:null;
}

/* Yerel takvim günü "YYYY-AA-GG" (gün yerel gece yarısında değişir) */
export function gunAnahtar(ms){
  var d=new Date(ms),p=function(n){return (n<10?"0":"")+n};
  return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate());
}
/* Cihazdaki hak kaydı {g:"YYYY-AA-GG", kars:{gida:n,…}, gecmis:{…}}; başka günün kaydı sıfırdan başlar */
export function hakTemiz(kayit,ms){
  var g=gunAnahtar(ms),o={g:g};
  PREMIUM_AYAR.hakOzellik.forEach(function(oz){
    o[oz]={};
    PREMIUM_AYAR.turler.forEach(function(tr){
      var v=kayit&&kayit.g===g&&kayit[oz]&&kayit[oz][tr];
      o[oz][tr]=typeof v==="number"&&v>0?Math.min(Math.floor(v),PREMIUM_AYAR.gunlukHak):0;
    });
  });
  return o;
}
function turGecerli(tur){return PREMIUM_AYAR.turler.indexOf(tur)>-1?tur:"gida"}
/* Bugün kalan ücretsiz hak */
export function hakKalan(kayit,oz,tur,ms){
  var h=hakTemiz(kayit,ms);
  if(!h[oz])return 0;
  return Math.max(0,PREMIUM_AYAR.gunlukHak-h[oz][turGecerli(tur)]);
}
/* Bir hak kullanır. Döner: {izin, kalan (kullanımdan sonra), kayit (yazılacak)}. Hak yoksa izin false, kayıt değişmez */
export function hakKullan(kayit,oz,tur,ms){
  var h=hakTemiz(kayit,ms),tr=turGecerli(tur);
  if(!h[oz])return {izin:false,kalan:0,kayit:h};
  if(h[oz][tr]>=PREMIUM_AYAR.gunlukHak)return {izin:false,kalan:0,kayit:h};
  h[oz][tr]++;
  return {izin:true,kalan:PREMIUM_AYAR.gunlukHak-h[oz][tr],kayit:h};
}

/* Premium durumu {plan:"aylik"|"yillik"|"omur", bitis: ms ya da null (ömür boyu), kaynak}. Bitişi geçmiş abonelik açık sayılmaz. */
export function premiumAcik(d,ms){
  if(!d||typeof d!=="object")return false;
  if(d.plan==="omur")return true;
  if(d.plan!=="aylik"&&d.plan!=="yillik")return false;
  return typeof d.bitis==="number"&&d.bitis>ms;
}

/* Aile kaydı {secili:"ben"|üye kimliği, uyeler:[{id, ad, p:{profil alanları}}]}: biçimi bozuk üyeler atılır, en çok aileEnFazla */
export function aileTemiz(a){
  var o={secili:"ben",uyeler:[]};
  if(!a||typeof a!=="object")return o;
  var gorulen={};
  (Array.isArray(a.uyeler)?a.uyeler:[]).forEach(function(u){
    if(o.uyeler.length>=PREMIUM_AYAR.aileEnFazla)return;
    if(!u||typeof u.id!=="string"||!u.id||gorulen[u.id]||u.id==="ben")return;
    var ad=typeof u.ad==="string"?u.ad.replace(/\s+/g," ").trim().slice(0,PREMIUM_AYAR.aileAdEnUzun):"";
    if(!ad)return;
    gorulen[u.id]=1;
    o.uyeler.push({id:u.id,ad:ad,p:u.p&&typeof u.p==="object"?u.p:{}});
  });
  if(typeof a.secili==="string"&&o.uyeler.some(function(u){return u.id===a.secili}))o.secili=a.secili;
  return o;
}
/* Üye eklenebilir mi: ad boş değil, sınır dolmamış, aynı ad yok (harf büyüklüğü ve boşluk farkı sayılmaz) */
export function aileEkleHata(a,ad){
  var s=String(ad||"").replace(/\s+/g," ").trim();
  if(!s)return "bos";
  if(a.uyeler.length>=PREMIUM_AYAR.aileEnFazla)return "dolu";
  var k=s.toLocaleLowerCase();
  if(a.uyeler.some(function(u){return u.ad.toLocaleLowerCase()===k}))return "ayni";
  return null;
}
