/* Kaçındıklarım (zenginleştirme 19.12.2026): kullanıcının kendi seçtiği, sağlık uyarısı OLMAYAN madde listesi. Saf mantık (DOM yok).
   Rakiplerde "kaçındığım maddeler" listesi en çok istenen kişiselleştirme; Umi bu maddelere zararlı demez, yalnızca etikette gösterir.
   Grup: {id, tur: hangi ürün türlerinde aranır, k: kalıplar}. Kalıp: sözcük koşulları dizisi; koşul düz metin ("a|b": tam sözcüklerden
   biri, katlanmış: küçük harf, aksansız; ozelNorm) ya da RegExp (sözcüğün tamamına). Uzun kalıp önce denenir; tuttuğu sözcük bir daha
   sayılmaz. Olumsuz ifade sayılmaz ("palm yağı içermez", "contains no palm oil", "alcohol free"); "alkolsüz", "kafeinsiz" ayrı sözcüktür.
   Alkol (etanol): yağ alkolleri ve başka alkoller (cetyl, cetearyl, benzyl, isopropyl…, şeker alkolü) sayılmaz; "alcohol denat." sayılır.
   Grup tanımları adlandırma kuralıdır, değerlendirme değil: INCI adları AB CosIng yazımıyla, gıda adları Türk Gıda Kodeksi etiket
   yazımıyla (palm yağı, folik asit, etil alkol, kafein). Hiçbir eşleşme "yok" demek değildir: kart "bu bir onay değildir" der. */
import {ozelNorm, ozelAraHepsi} from "./ortak.js";

export var KACIN_GRUP=[
  {id:"palm",tur:["gida","koz","tem"],k:[["palm","cekirdek","yagi|yag"],["palm","kernel","oil|acid"],["palm","kernel"],["palm","yagi|yag|oil|stearin|olein|fat|yaglari"],
    ["palmiye","yagi|yag"],["elaeis","guineensis"],["huile","de","palme"],[/^(palm|palme|palmol|palmfett|palmyagi|palmyag|elaeis)$/],[/^(di|tri)?palm(ate|olein|stearin|kernelate|oyl[a-z]*|amide|amido[a-z]*|amine|trimonium)$/]],   // palmitat ve palmatum/palmata (başka bitki) değil
    sonraHaric:/^(sekeri|seker|sugar|kalbi|kalpleri|heart|hearts|nectar|nektari|sap|wine|sirkesi|sirke|vinegar|yapragi|leaf|leaves)$/,onceHaric:/^of$/},
  {id:"silikon",tur:["koz","tem"],k:[[/^[a-z]*(methicone|siloxane|methiconol|siloxysilicate|silsesquioxane)$/],["silikon|silicone|silicones|silikonlar|polysilicone"]]},
  {id:"paraben",tur:["koz","tem"],k:[[/^[a-z]*paraben$/],["parabens|parabenler"]]},
  {id:"sulfat",tur:["koz","tem"],k:[["sodium|sodyum|ammonium|amonyum|magnesium|magnezyum","lauryl|lauril","ether|eter","sulfate|sulphate|sulfat"],
    ["sodium|sodyum|ammonium|amonyum|magnesium|magnezyum|tea","lauryl|laureth|lauril|lauret|coco|myreth|cetearyl|cetyl|myristyl|setearil|setil","sulfate|sulphate|sulfat"],["sls|sles"]]},
  {id:"folik",tur:["gida"],k:[["folik|folic","asit|acid"],["pteroylmonoglutamic","acid"],["folsaure|folsaeure"],["acide","folique"]]},
  {id:"alkol",tur:["gida","koz"],k:[["alcohol|alkol","denat|denatured"],["etil|ethyl","alkol|alkolu|alcohol"],["sd","alcohol"],["alcohol|alkol|alkolu|etanol|ethanol|alkohol|alcool"]],
    onceHaric:/^(.*(yl|il)|lanolin|wool|anise|seker|sugar|polyhydric|polyvinyl)$/,sonraHaric:/^.*(ique|ilico|ilique)$/},
  {id:"kafein",tur:["gida","koz"],k:[["kafein|caffeine|koffein|cafeine"]]}
];
export var KACIN_OZEL_EN_COK=30;
/* Olumsuzluk üç yerde aranır (bozma turu 19.12.2026; ana gıda motorunun meta.negations sözcükleri dahil):
   SONRA: eşleşmeden hemen sonraki 2 sözcükte, aynı liste öğesinde ("palm oil free", "folik asit ilave edilmemiştir");
   FIIL: aynı cümlede, 6 sözcük içinde, iki nokta aşılmadan; virgülle sıralanan olumsuz iddia ("paraben, silikon ve SLS içermez");
   ONCE: aynı cümlede önceki 8 sözcükte, iki nokta aşılmadan ("no parabens, silicones", "free from gluten, palm oil", "%0 alkol").
   "free" önde yalnız "free from/of" iken olumsuzdur ("gluten free, palm oil" palm'ı olumsuzlamaz). */
var FIIL=/^(icermez|icermiyor|icermeyen|icermemektedir|yok|yoktur|bulunmaz|bulunmamaktadir|kullanilmamistir|kullanilmamaktadir|kullanilmaz|eklenmemistir|eklenmemektedir|edilmemistir|edilmemektedir|katilmamistir|katilmamaktadir)$/;
var SONRA_OLUMSUZ=/^(free|frei|libre)$/;
var ONCE_OLUMSUZ=/^(no|without|not|never|sans|ohne|senza|sin|zero|sifiryuzde|non)$/;
function kosul(c){
  if(c instanceof RegExp)return function(n){return c.test(n)};
  var s=c.split("|");return function(n){return s.indexOf(n)>-1};
}
var DERLI=KACIN_GRUP.map(function(g){return {g:g,k:g.k.map(function(w){return w.map(kosul)}).sort(function(a,b){return b.length-a.length})}});
export function kacinGrup(id){return KACIN_GRUP.filter(function(g){return g.id===id})[0]||null}
/* Cümle → sözcükler: {r: etikette yazıldığı gibi, n: katlanmış, s: liste öğesi sırası, b/e: ham metindeki yeri, ik: önünde iki nokta}.
   Satır kırılması boşluk sayılır (OCR: "palm\nyağı", "Sodium Lauryl\nSulfate"); cümle sonu . ! ? ; (ondalık nokta değil). "%0" → sifiryuzde */
function cumleler(metin){
  var M=String(metin||"").normalize("NFC").replace(/%\s*0(?![.,]?\d)/g," sifiryuzde ");
  return M.split(/[.!?;](?!\d)/).map(function(cu){
    var tk=[],s=0,ik=false,re=/[0-9A-Za-zÀ-ɏ]+|[,:()\[\]]/g,m;
    while((m=re.exec(cu))){
      var x=m[0];
      if(/^[,:()\[\]]$/.test(x)){s++;if(x===":")ik=true;continue}
      var n=ozelNorm(x);if(!n)continue;
      tk.push({r:x,n:n,s:s,b:m.index,e:m.index+x.length,ik:ik});ik=false;
    }
    return {cu:cu,tk:tk};
  });
}
function olumsuz(tk,i,son){
  var j;
  for(j=son;j<Math.min(tk.length,son+2)&&tk[j].s===tk[son-1].s;j++)if(SONRA_OLUMSUZ.test(tk[j].n)||FIIL.test(tk[j].n))return true;
  for(j=son;j<Math.min(tk.length,son+6);j++){if(tk[j].ik)break;if(FIIL.test(tk[j].n))return true}
  for(j=i-1;j>=Math.max(0,i-8);j--){
    if(ONCE_OLUMSUZ.test(tk[j].n)||(tk[j].n==="free"&&tk[j+1]&&/^(from|of)$/.test(tk[j+1].n)))return true;
    if(tk[j].ik)break;
  }
  return false;
}
/* Yazım: eşleşen sözcükler (ham metinden; satır kırılması ve heceleme tiresi tek boşluk). Kozmetik ve temizlikte liste öğesinin
   tamamı (INCI adı: "Sodium Palm Kernelate", "Polysilicone-11"), öğe 6 sözcükten kısaysa */
function yazim(C,i,son,tam){
  var tk=C.tk,b=i,e=son-1;
  if(tam){var o=tk.filter(function(x){return x.s===tk[i].s});if(o.length<=6){b=tk.indexOf(o[0]);e=tk.indexOf(o[o.length-1])}}
  return C.cu.slice(tk[b].b,tk[e].e).replace(/-?\s+/g," ");
}
/* Metinde bir grubun bulunan yazımları (tekrarsız). Kalıbın sözcükleri aynı liste öğesinde olmalı; tuttuğu sözcük bir daha sayılmaz */
function grupAra(metin,d,tam){
  var out=[];
  cumleler(metin).forEach(function(C){
    var tk=C.tk,tut={};
    d.k.forEach(function(w){
      for(var i=0;i+w.length<=tk.length;i++){
        var j=0;while(j<w.length&&!tut[i+j]&&tk[i+j].s===tk[i].s&&w[j](tk[i+j].n))j++;
        if(j<w.length)continue;
        var son=i+w.length;
        if(w.length===1&&d.g.onceHaric&&i>0&&tk[i-1].s===tk[i].s&&d.g.onceHaric.test(tk[i-1].n))continue;   // yağ alkolü, hearts of palm
        if(w.length===1&&d.g.sonraHaric&&tk[son]&&tk[son].s===tk[i].s&&d.g.sonraHaric.test(tk[son].n))continue;   // palm şekeri, alcool cétylique
        if(olumsuz(tk,i,son))continue;
        for(j=i;j<son;j++)tut[j]=1;
        var r=yazim(C,i,son,tam);
        if(out.indexOf(r)<0)out.push(r);
      }
    });
  });
  return out;
}
/* prof.kacin: seçili grup kimlikleri; prof.kacinOzel: kendi yazdığı adlar. mod: gida | koz | tem.
   Döner: null (bu türde aranacak bir şey yok) ya da {bulunan:[{id?, ad?, l:[yazım]}], aranan: sayı} */
export function kacinAra(metin,prof,mod){
  var ids=((prof&&prof.kacin)||[]).filter(function(id){var g=kacinGrup(id);return g&&g.tur.indexOf(mod)>-1}),oz=(prof&&prof.kacinOzel)||[];
  if(!ids.length&&!oz.length)return null;
  var bul=[];
  DERLI.forEach(function(d){if(ids.indexOf(d.g.id)<0)return;var l=grupAra(metin,d,mod!=="gida");if(l.length)bul.push({id:d.g.id,l:l})});
  oz.forEach(function(ad){var r=ozelAraHepsi(metin,ad),l=r.yes.concat(r.may);if(l.length)bul.push({ad:ad,l:l})});
  return {bulunan:bul,aranan:ids.length+oz.length};
}
