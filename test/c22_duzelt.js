/* Cihaz okumasının tek harflik düzeltmesi: YALNIZ ÖLÇÜM ARACI, uygulamada kullanılmıyor (C-22 sonraki adım, 18.12.2026; test/olcum_c22.js --duzelt).
   Ölçüm sonucu (belgeler/mimari/okuma.md §5): Umi'nin kendi analizinde kazanç 0, doğru metinde 2 yanlış süt uyarısı; öteki dillerde ağır zarar.
   Telefonun yüksek güvenle yanlış okuduğu sözcük ("kantan gam", "benzoa!") uygulamanın bildiği bir adın tek harf uzağındaysa o ada çevrilir.
   Sözlük YALNIZ uygulamanın kendi verisinden (data/e_kodlari.json, data/bilesenler.json adları ve eş anlamlıları) kurulur; ölçüm setinin
   referans metninden değil. Bilinen sözcüğe ve kısa sözcüğe dokunulmaz; adaylar farklı maddelere çıkıyorsa düzeltilmez (tahmin yok);
   hepsi aynı maddenin adıysa ("kantan" → ksantan / xantan, ikisi de E415) alfabe sırasındaki ilki yazılır.
   Karşılaştırma katlanmış biçimde (küçük harf, aksansız, ı=i): analiz de aksanı yok sayıyor, aksan farkı düzeltme sayılmaz. */

export const DUZELT_AYAR={enKisa:5};   // seçildi (doğrulanmadı); ölçümde --enkisa ile değiştirilir

export function duzKatla(s){return String(s||"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/ı/g,"i")}

/* ad listesi → sözlük. adlar: [ad, madde kimliği] dizisi (ad bir ya da birkaç sözcük) */
export function duzeltSozluk(adlar,ayar){
  var A=ayar||DUZELT_AYAR,bilinen=new Set(),sil=new Map(),bicim=new Map(),madde=new Map();
  (adlar||[]).forEach(function(x){
    var ad=Array.isArray(x)?x[0]:x,id=Array.isArray(x)?x[1]:ad;
    String(ad||"").split(/[^\p{L}]+/u).forEach(function(w){
      if(!w)return;var k=duzKatla(w);bilinen.add(k);
      if(k.length<A.enKisa)return;
      if(!madde.has(k))madde.set(k,new Set());madde.get(k).add(id);
      if(bicim.has(k))return;
      bicim.set(k,w.toLowerCase());
      for(var i=-1;i<k.length;i++){var a=i<0?k:k.slice(0,i)+k.slice(i+1);if(!sil.has(a))sil.set(a,new Set());sil.get(a).add(k)}
    });
  });
  return {bilinen:bilinen,sil:sil,bicim:bicim,madde:madde,enKisa:A.enKisa};
}

/* Veri dosyalarından [ad, kimlik] listesi: e_kodlari (ingredients[].primary_name/name_en/aliases), bilesenler (items[].name/aliases/aliases_en) */
export function duzeltAdlar(DB,BDB){
  var o=[];
  function ekle(x,id){if(typeof x==="string")o.push([x,id]);else if(Array.isArray(x))x.forEach(function(y){ekle(y,id)})}
  ((DB&&DB.ingredients)||[]).forEach(function(r){ekle(r.primary_name,r.id);ekle(r.name_en,r.id);ekle(r.aliases,r.id)});
  ((BDB&&BDB.items)||[]).forEach(function(r){ekle(r.name,"b:"+r.id);ekle(r.aliases,"b:"+r.id);ekle(r.aliases_en,"b:"+r.id)});
  return o;
}

function lev1(a,b){   // en çok bir ekleme, silme ya da değiştirme mi
  if(a===b)return true;var la=a.length,lb=b.length;if(Math.abs(la-lb)>1)return false;
  var i=0;while(i<la&&i<lb&&a[i]===b[i])i++;
  if(la===lb)return a.slice(i+1)===b.slice(i+1);
  return la<lb?a.slice(i)===b.slice(i+1):a.slice(i+1)===b.slice(i);
}

function adaylar(k,S){
  var c=new Set();
  for(var i=-1;i<k.length;i++){var a=i<0?k:k.slice(0,i)+k.slice(i+1),s=S.sil.get(a);if(s)s.forEach(function(v){if(lev1(k,v))c.add(v)})}
  return c;
}

function bicimle(orj,yeni){   // büyük/küçük harf yapısı korunur
  if(orj===orj.toUpperCase()&&orj!==orj.toLowerCase())return yeni.toLocaleUpperCase("tr");
  if(orj[0]===orj[0].toUpperCase()&&orj[0]!==orj[0].toLowerCase())return yeni[0].toLocaleUpperCase("tr")+yeni.slice(1);
  return yeni;
}

/* metin → {metin, degisen:[[eski,yeni]]} */
export function duzelt(metin,S){
  var degisen=[];
  if(!S)return {metin:String(metin||""),degisen:degisen};
  var m=String(metin||"").replace(/\p{L}+/gu,function(w){
    var k=duzKatla(w);
    if(k.length<S.enKisa||S.bilinen.has(k))return w;
    var c=[...adaylar(k,S)].sort();if(!c.length)return w;
    if(c.length>1){var ids=new Set();c.forEach(function(v){S.madde.get(v).forEach(function(i){ids.add(i)})});if(ids.size!==1)return w}
    var v=c[0],y=bicimle(w,S.bicim.get(v));
    degisen.push([w,y]);return y;
  });
  return {metin:m,degisen:degisen};
}
