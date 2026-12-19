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
  {id:"palm",tur:["gida","koz","tem"],k:[["palm","cekirdek","yagi|yag"],["palm","kernel","oil"],["palm","yagi|yag|oil|stearin|olein|fat|yaglari"],["palmiye","yagi|yag"],["elaeis","guineensis"]]},
  {id:"silikon",tur:["koz","tem"],k:[[/^[a-z]*(methicone|siloxane|methiconol)$/],["silikon|silicone|silicones|silikonlar"]]},
  {id:"paraben",tur:["koz","tem"],k:[[/^[a-z]*paraben$/],["parabens|parabenler"]]},
  {id:"sulfat",tur:["koz","tem"],k:[["sodium|sodyum|ammonium|amonyum|magnesium|magnezyum","lauryl|lauril","ether|eter","sulfate|sulphate|sulfat"],
    ["sodium|sodyum|ammonium|amonyum|magnesium|magnezyum|tea","lauryl|laureth|lauril|coco|myreth","sulfate|sulphate|sulfat"],["sls|sles"]]},
  {id:"folik",tur:["gida"],k:[["folik|folic","asit|acid"],["pteroylmonoglutamic","acid"]]},
  {id:"alkol",tur:["gida","koz"],k:[["alcohol|alkol","denat|denatured"],["etil|ethyl","alkol|alkolu|alcohol"],["sd","alcohol"],["alcohol|alkol|alkolu|etanol|ethanol"]],
    haric:/^(cetyl|cetearyl|stearyl|behenyl|lanolin|benzyl|isopropyl|myristyl|lauryl|oleyl|arachidyl|phenethyl|isostearyl|polyvinyl|cetil|setil|stearil|benzil|izopropil|seker|sugar|polyhydric|amyl|butyl|propyl|hexyl|octyl|decyl|tetrahydrofurfuryl)$/},
  {id:"kafein",tur:["gida","koz"],k:[["kafein|caffeine"]]}
];
export var KACIN_OZEL_EN_COK=30;
/* Olumsuzluk: eşleşmeden sonraki 2 sözcükte ya da önceki 3 sözcükte */
var SONRA_OLUMSUZ=/^(icermez|icermemektedir|yoktur|bulunmaz|bulunmamaktadir|free|kullanilmamistir|eklenmemistir|ilave|katilmamistir)$/;
var ONCE_OLUMSUZ=/^(no|without|free|not|never|sans|ohne|senza|sin|zero)$/;
function kosul(c){
  if(c instanceof RegExp)return function(n){return c.test(n)};
  var s=c.split("|");return function(n){return s.indexOf(n)>-1};
}
var DERLI=KACIN_GRUP.map(function(g){return {g:g,k:g.k.map(function(w){return w.map(kosul)}).sort(function(a,b){return b.length-a.length})}});
export function kacinGrup(id){return KACIN_GRUP.filter(function(g){return g.id===id})[0]||null}
/* Metinde bir grubun bulunan yazımları (etikette yazıldığı gibi, tekrarsız). Arama liste öğesi içinde (virgül, noktalı virgül, iki nokta,
   parantez, cümle sonu): olumsuzluk ve istisna komşu öğeye taşmaz ("gluten free, palm oil"). tut: öğe başına kullanılmış sözcükler */
function grupAra(metin,d){
  var out=[];
  String(metin||"").normalize("NFC").split(/[.!?\n;,:()\[\]]+/).forEach(function(cu){
    var tk=(cu.match(/[0-9A-Za-zÀ-ɏ]+/g)||[]).map(function(x){return {r:x,n:ozelNorm(x)}}).filter(function(x){return x.n}),tut={};
    d.k.forEach(function(w){
      for(var i=0;i+w.length<=tk.length;i++){
        var j=0;while(j<w.length&&!tut[i+j]&&w[j](tk[i+j].n))j++;
        if(j<w.length)continue;
        var son=i+w.length;
        if(d.g.haric&&w.length===1&&i>0&&d.g.haric.test(tk[i-1].n))continue;   // yağ alkolü, benzil alkol, şeker alkolü
        if(tk.slice(son,son+2).some(function(x){return SONRA_OLUMSUZ.test(x.n)})||tk.slice(Math.max(0,i-3),i).some(function(x){return ONCE_OLUMSUZ.test(x.n)}))continue;
        for(j=i;j<son;j++)tut[j]=1;
        var r=tk.slice(i,son).map(function(x){return x.r}).join(" ");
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
  DERLI.forEach(function(d){if(ids.indexOf(d.g.id)<0)return;var l=grupAra(metin,d);if(l.length)bul.push({id:d.g.id,l:l})});
  oz.forEach(function(ad){var r=ozelAraHepsi(metin,ad),l=r.yes.concat(r.may);if(l.length)bul.push({ad:ad,l:l})});
  return {bulunan:bul,aranan:ids.length+oz.length};
}
