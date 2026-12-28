/* Temizlik ürünleri: H/EUH/P ifadeleri, deterjan içerik grupları, INCI maddeleri, özet. Saf mantık; testler de yükler. */
import {t, veriS} from "./ceviri.js";
import {isProse, kMatch} from "./kozmetik.js";
import {lev, low, norm} from "./ortak.js";
/* ---------- Temizlik ürünleri ---------- */
/* tdb: temizlik.json. Zararlılık ifadeleri hem koddan (H318, EUH208) hem metinden (Türkçe/İngilizce) bulunur. */
export function tVariants(p){var out=[p];if(p.indexOf("yol acabilir")>-1){out.push(p.replace(/yol acabilir/g,"neden olabilir"));out.push(p.replace(/yol acabilir/g,"yol acar"))}if(p.indexOf("yol acar")>-1)out.push(p.replace(/yol acar/g,"neden olur"));return out}
export function buildTIndex(tdb){
  var byCode={},phrases=[],pByCode={},pphrases=[],mphrases=[];
  // Varyant ("yol açar") başka bir ifadenin asıl metnine denk gelirse eklenmez (H371 -> H370 olmasın)
  var prim={};tdb.hazards.concat(tdb.combos||[],tdb.precautions||[]).forEach(function(h){prim[norm(h.tr)]=1});
  function addPh(list,txt,codes){tVariants(norm(txt)).forEach(function(p,i){if(p.length>=8&&!(i&&prim[p]))list.push({p:p,tk:p.split(" "),codes:codes})})}
  tdb.hazards.forEach(function(h){byCode[h.code]=h;addPh(phrases,h.tr,[h.code]);addPh(phrases,h.en,[h.code]);(h.alt||[]).forEach(function(a){addPh(phrases,a,[h.code])})});
  (tdb.combos||[]).forEach(function(c){addPh(phrases,c.tr,c.codes);addPh(phrases,c.en,c.codes)});
  (tdb.precautions||[]).forEach(function(q){pByCode[q.code]=q;addPh(pphrases,q.tr,[q.code]);addPh(pphrases,q.en,[q.code]);(q.alt||[]).forEach(function(a){addPh(pphrases,a,[q.code])});(q.maske||[]).forEach(function(a){addPh(mphrases,a,[q.code])})});
  function rx(a){return a.map(function(s){return new RegExp(s,"g")})}
  var groups=tdb.groups.map(function(g){return {g:g,rx:rx(g.pat)}});
  var subs=tdb.subs.map(function(s){return {s:s,rx:rx(s.pat||[])}});
  var subByInci={};tdb.subs.forEach(function(s){s.inci.forEach(function(a){subByInci[a]=s})});
  var cap=tdb.capsule?{rx:rx(tdb.capsule.pat),d:tdb.capsule}:null;
  return {byCode:byCode,phrases:phrases,pByCode:pByCode,pphrases:pphrases,mphrases:mphrases,cap:cap,uzem:tdb.uzem||"",groups:groups,subs:subs,subByInci:subByInci,meta:tdb.meta,mix:tdb.mix_rule,asit:asitKural(tdb.asit_kural),aliases:tdb.aliases||[],ans:tdb.ans||{},am:null};
}
/* Temizlik eş anlamlıları (kaynak/temizlik_esanlamlilar.tsv) kozmetik dizinindeki INCI kayıtlarına bağlanır; ilk kullanımda kurulur */
export function tAliasMap(T,K){
  if(T.am)return T.am;
  var am=new Map();
  function uniq(a){return a.filter(function(x,i){return a.indexOf(x)===i})}
  T.aliases.forEach(function(a){
    var ts=a[1].map(function(x){return K.map.get(norm(x))}).filter(Boolean);if(!ts.length)return;
    var s=ts.length===1?ts[0]:{name:a[1].join(" / "),funcs:uniq([].concat.apply([],ts.map(function(x){return x.funcs}))),flags:uniq([].concat.apply([],ts.map(function(x){return x.flags}))),reg:[],k3:[]};
    am.set(norm(a[0]),{s:s,kisa:a[2]==="kisa",ad:a[0]});
  });
  return T.am=am;
}
/* Birebir arama: temizlik eş anlamlısı, kozmetik dizini, boşluksuz yazım, "sulph" -> "sulf". Kısaltmalar (LAS, BIT) yalnızca büyük harfle yazılmışsa. */
export function tLook(key,raw,K,T){
  if(!key)return null;
  var a=tAliasMap(T,K).get(key);
  if(a){if(!a.kisa||new RegExp("(^|[^A-Za-z])"+key.toUpperCase()+"([^A-Za-z]|$)").test(raw))return {s:a.s,how:"isim",key:key,alias:true};return null}
  var s=K.map.get(key);if(s)return {s:s,how:"isim",key:key};
  var ns=K.nos.get(key.replace(/ /g,""));if(ns)return {s:K.map.get(ns),how:"isim",key:ns};
  if(key.indexOf("sulph")>-1)return tLook(key.replace(/sulph/g,"sulf"),raw,K,T);
  return null;
}
/* Kodlar: "H318", "EUH 208", "H301+H311", "H360FD". Geçersiz son ek atılır (OCR "H302Yutulması"). */
export function tCodes(text,T){
  var out=[],re=/(^|[^A-Za-z])(EUH|H)\s?(\d{3})([A-Za-z]{0,2})/g,m;
  while((m=re.exec(text))){
    var base=m[2]+m[3],c=base+m[4];
    if(!T.byCode[c]&&m[4].length===2&&T.byCode[base+m[4][0]])c=base+m[4][0];
    if(!T.byCode[c])c=base;
    if(T.byCode[c]&&out.indexOf(c)<0)out.push(c);
  }
  return out;
}
/* Metin eşleşmesi: ifadenin en az 5 harfli bir sözcüğü metinde aynen geçiyorsa çevresindeki pencere benzer yazımla karşılaştırılır. */
/* Önlem kodları: "P305+P351+P338"; birleşik kod listede yoksa tek tek */
export function tPCodes(text,T){
  var out=[],re=/(^|[^A-Za-z])P\s?(\d{3})((?:\s?\+\s?P\s?\d{3})*)/g,m;
  while((m=re.exec(text))){
    var parts=["P"+m[2]].concat((m[3].match(/\d{3}/g)||[]).map(function(d){return "P"+d})),c=parts.join("+");
    if(T.pByCode[c]){if(out.indexOf(c)<0)out.push(c)}
    else parts.forEach(function(x){if(T.pByCode[x]&&out.indexOf(x)<0)out.push(x)});
  }
  return out;
}
/* EUH208 içinde adı geçen madde: "X içerir. Alerjik reaksiyona..." / "Contains X. May produce an allergic reaction" */
/* Tehlike/önlem ifadesinin ekrandaki metni: veride CLP'nin resmi metni var (tr: SEA'ya dayalı, en: CLP Ek III/IV); başka dilde çevirisi yoksa İngilizce.
   hzKisa: kart başlığında ve listelerde "içerir. " öneki (Türkçe birleşik ifadeler) ve sondaki nokta atılır. */
export function hzMetin(h){return veriS(h.tr,null,{en:h.en})}
export function hzKisa(h){return hzMetin(h).replace(/^içerir\. /,"").replace(/\.$/,"")}
/* İçerik grubu adı (AB 648/2004 Ek VII) */
export function tGrupAd(g){return veriS(g.tr,"t.grup."+g.id)}
export function tEuh208(text){
  var out=[],tx=String(text||"").replace(/\s+/g," "),m;
  var re1=/(?:^|[.:;!]\s*|EUH\s?208\s*:?\s*)([^.:;!]{3,140}?)\s+i[cç]erir\.?\s*Alerjik reaksiyon/gi;
  var re2=/Contains:?\s*([^.;!]{3,140}?)\.?\s*May produce an allergic reaction/gi;
  [re1,re2].forEach(function(r){while((m=r.exec(tx))){var n=m[1].replace(/^(EUH\s?208\s*:?\s*)/i,"").trim();if(n&&out.indexOf(n)<0)out.push(n)}});
  return out;
}
/* hepsi: dönen dizinin .hepsi alanında ifadenin etiketteki her geçişi (maske için; aynı ifade ön ve arka yüzde iki kez yazılabilir) */
export function tPhrases(text,T,list,hepsi){
  var tk=norm(text).split(" ").filter(Boolean),pos={},cands=[],candsH=[];
  tk.forEach(function(w,i){(pos[w]=pos[w]||[]).push(i)});
  (list||T.phrases).forEach(function(ph){
    var m=ph.tk.length,max=ph.p.length>=30?3:ph.p.length>=16?2:ph.p.length>=10?1:0,best=null,tried={},all=[];
    ph.tk.forEach(function(w,j){
      if(w.length<5||!pos[w])return;
      pos[w].forEach(function(i){
        for(var s=i-j-1;s<=i-j+1;s++)for(var L=m-1;L<=m+1;L++){
          if(s<0||L<1||s+L>tk.length||tried[s+":"+L])continue;tried[s+":"+L]=1;
          var d=lev(tk.slice(s,s+L).join(" "),ph.p,max);
          if(d<=max){if(!best||d<best.d||(d===best.d&&L===m))best={s:s,e:s+L,d:d};if(hepsi)all.push({s:s,e:s+L,d:d})}
        }
      });
    });
    if(best)cands.push({codes:ph.codes,s:best.s,e:best.e,d:best.d,len:ph.p.length});
    // Her geçiş aday olur; birbirine binenlerden en yakın yazımlı olanı birles bırakır
    all.forEach(function(x){candsH.push({codes:ph.codes,s:x.s,e:x.e,d:x.d,len:ph.p.length})});
  });
  function birles(cs){
    cs.sort(function(a,b){return b.len-a.len||a.d-b.d});
    var acc=[];
    // Uzun ifade önce kazanır; aynı kodun daha yakın yazımı (ör. eski resmi yazım birebir) çakışıyorsa benzerlik ondan alınır
    cs.forEach(function(c){var o=acc.filter(function(a){return c.s<a.e&&a.s<c.e});if(o.length){o.forEach(function(a){if(c.d<a.d&&c.codes.join()===a.codes.join())a.d=c.d});return}acc.push(c)});
    return acc;
  }
  var acc=birles(cands);
  if(hepsi)acc.hepsi=birles(candsH);
  return acc;
}
/* Gruplar ve bantlar için sadeleştirilmiş metin: Türkçe harfler eşlenir, nokta cümle sonu "|" olur, %<>- korunur */
export function tPrep(text){return low(String(text||"")).replace(/\.(?=\s|$)/g," | ").replace(/[^a-z0-9%<>≤≥|\-–]+/g," ")}
export var TBANDS=[
  ["b15_30",/%\s?15\s?[-–]\s?%?\s?30|(?:^|[^0-9])15\s?[-–]\s?30\s?%/g],
  ["b5_15",/%\s?5\s?[-–]\s?%?\s?15|(?:^|[^0-9])5\s?[-–]\s?15\s?%/g],
  ["b30",/%\s?30\s(?:ve\s|veya\s)?(?:uzeri|ustu|fazla)|(?:>|≥)\s?%?\s?30|30\s?%\s(?:and|or)\s(?:over|more|above)|%\s?30\s?\+/g],
  ["b5",/%\s?5\s(?:ten\s|den\s|in\s)?(?:az|asagi|altinda|dusuk)|(?:<|≤)\s?%?\s?5(?![0-9])|less than 5\s?%|(?:^|[^0-9])5\s?%\s(?:ten\s|den\s)?az/g]
];
export function tGroups(N,T){
  var bands=[],hits=[],m;
  TBANDS.forEach(function(b){b[1].lastIndex=0;while((m=b[1].exec(N))){var s=m.index+(/^[^%<>≤≥0-9l]/.test(m[0])?1:0);if(!bands.some(function(x){return s<x.e&&x.s<m.index+m[0].length}))bands.push({b:b[0],s:s,e:m.index+m[0].length})}});
  bands.sort(function(a,b){return a.s-b.s});
  T.groups.forEach(function(G){G.rx.forEach(function(r){r.lastIndex=0;while((m=r.exec(N))){
    var s=m.index+(/^[^a-z]/.test(m[0])?1:0),e=m.index+m[0].length,x=/^\s(?:madde(?:ler|leri|si)?|surfactants?)(?![a-z])/.exec(N.slice(e));
    if(x)e+=x[0].length;
    if(G.g.id==="koruyucu"&&/(?:goz|yuz)\s$/.test(N.slice(Math.max(0,s-5),s)))continue;
    hits.push({id:G.g.id,g:G.g,s:s,e:e})}})});
  hits.sort(function(a,b){return a.s-b.s});
  hits=hits.filter(function(h,i){return !hits.some(function(o,j){return j!==i&&o.s<=h.s&&o.e>=h.e&&(o.e-o.s)>(h.e-h.s)})});
  // Bant grubun hemen arkasında mı ("anyonik ... %5-15") yoksa önünde mi ("%5-15: anyonik ...")?
  hits.forEach(function(h){var bb=bands.filter(function(b){return b.s>=h.e&&b.s<=h.e+3})[0];h.trail=bb?bb.b:null});
  var trailMode=hits.some(function(h){return h.trail})&&bands.length&&hits.length&&bands[0].s>hits[0].s;
  var out={};
  hits.forEach(function(h){
    var after=N.slice(h.e,h.e+18),neg=/^\s?(?:icermez|icermemek|yoktur|yok|free|siz)/.test(after),band=null;
    if(trailMode)band=h.trail;
    else{
      var lb=null;bands.forEach(function(b){if(b.e<=h.s)lb=b});
      if(lb){var mid=N.slice(lb.e,h.s);if(!/\||(?:^|\s)(?:ayrica|also|diger)(?:\s|$)/.test(mid))band=lb.b}
    }
    if(h.g.noband)band=null;   // enzim, parfüm, koruyucu vb. her oranda yazılır; bandı yoktur
    var o=out[h.id];
    if(!o)out[h.id]={id:h.id,g:h.g,band:band,neg:neg};
    else{if(!neg)o.neg=false;if(!o.band&&band)o.band=band}
  });
  if(/fosfat\s?siz|phosphate\s?free/.test(N)&&!out.fosfat)out.fosfat={id:"fosfat",g:T.groups.filter(function(G){return G.g.id==="fosfat"})[0].g,band:null,neg:true};
  return Object.keys(out).map(function(k){return out[k]});
}
/* INCI ile yazılmış maddeler (parfüm alerjenleri, koruyucular): parantez, virgül, iki nokta ile bölünen kısa parçalar kozmetik dizininde aranır */
export function tInci(text,K,T){
  var out=[],seen={};
  function take(h,raw){
    var s=h.s;if(seen[s.name])return;
    var fl={};(s.reg||[]).forEach(function(e){e.flags.forEach(function(f){fl[f]=1})});(s.flags||[]).forEach(function(f){fl[f]=1});
    var pres=s.funcs.indexOf("Koruyucu")>-1||(s.reg||[]).some(function(e){return e.annex==="V"});
    var color=/^CI \d{5}/.test(s.name)||s.funcs.indexOf("Renklendirici")>-1&&(s.reg||[]).some(function(e){return e.annex==="IV"});
    seen[s.name]=1;out.push({name:s.name,raw:raw,how:h.how,alias:!!h.alias,fragrance:!!fl.allergen_fragrance,pres:pres,color:color,fl:fl,funcs:s.funcs});
  }
  String(text||"").split(/[,;:()\[\]\n•·]|\.(?=\s|$)/).forEach(function(p){
    p=p.replace(/\s+/g," ").trim();if(p.length<3)return;
    var w=p.split(" ").length,h;
    if(w<=4){
      h=tLook(norm(p),p,K,T);
      // Benzer yazım (OCR hatası) yalnızca düz yazı olmayan, en az 8 harfli kısa parçada
      if(!h&&p.length>=4){h=kMatch(p,K);if(h&&h.how!=="isim"&&(norm(p).length<8||isProse(p)))h=null}
      if(h){take(h,p);return}
    }
    // Uzun parçada (ör. "Benzisothiazolinone içerir", "renklendirici CI 42090") yalnızca birebir ad aranır: en uzun eşleşme önce
    var tk=norm(p).split(" ").filter(Boolean);
    for(var i=0;i<tk.length;i++)for(var L=Math.min(6,tk.length-i);L>=1;L--){
      var key=tk.slice(i,i+L).join(" "),hh=tLook(key,p,K,T);
      if(hh&&(key.length>=6||hh.alias)){take(hh,hh.alias&&tAliasMap(T,K).get(key).kisa||!hh.alias?key.toUpperCase():key);i+=L-1;break}
    }
  });
  return out;
}
/* Bulunan ifadelerin (tPhrases: norm sözcük sırası s..e) metindeki yeri cümle sınırıyla değiştirilir; norm'un sözcükleri low metnindeki [a-z0-9]+ dizileridir.
   H ve P aralıkları çakışabilir (EUH202 P102'yi içerir): sözcükler işaretlenir, ardışık örtülü sözcükler tek geçişte tek sınıra döner */
export function tMaske(text,spans){
  var L=low(String(text||"")),tk=[],re=/[a-z0-9]+/g,m,ort=[],out="",son=0;
  while((m=re.exec(L)))tk.push([m.index,m.index+m[0].length]);
  spans.forEach(function(p){for(var i=p.s;i<p.e;i++)ort[i]=1});
  for(var i=0;i<tk.length;i++){if(!ort[i])continue;var j=i;while(ort[j+1])j++;out+=L.slice(son,tk[i][0])+" . ";son=tk[j][1];i=j}
  return out+L.slice(son);
}
/* Asit ürünün etkin maddesi mi, yoksa yalnız pH ayarlayıcı mı? (U-11-asit; veride kosul "etkin_asit" taşıyan sitrik, sülfamik, fosforik, laktik ve formik
   asit; tuz ruhu koşulsuzdur.) Sitrik asit çoğu deterjanda ve şampuanda sonda, pH için yazılır; hepsi asit sayılsa kart her üründe çıkar, değerini yitirirdi.
   Üç ölçütten biri yeter: "oran" yanında yazan oran en az asit_kural.yuzde, "sira" içerik listesinde su sayılmadan ilk sırada, "tur" ürün türü asitli
   temizleyici (kireç çözücü, tuvalet temizleyici…; metinde ya da ürünün adında). "pH ayarlayıcı", "içermez" ve karıştırmayın uyarısında geçen ad sayılmaz.
   Sözcükler veridedir (kaynak/temizlik_gruplar.json asit_kural); gerekçe ve kaynaklar: belgeler/mimari/urun.md. */
function asitKural(a){
  if(!a)return null;
  var W="(?:^|[^a-z])",S="(?![a-z])",SAYI="\\d+(?:[.,]\\d+)?",AZ="['’]?\\s?(?:ten|den|tan|dan)\\s(?:az|dusuk)";
  // Bant: "%5-15", "<5%", "%5 veya üzeri ancak %15'ten az", "5% or over but less than 15%" (648/2004 Ek VII'nin yazımı)
  var ORAN="([<>≤≥=]*) ?%? ?("+SAYI+") ?%?(?: ?(?:[-–]|ile|to|(?=[<≤])) ?[<>≤≥=]* ?%? ?"+SAYI+" ?%?)?"+
    "(?:\\s(?:ve|veya|or|and)\\s(?:daha\\s)?(?:uzeri|ustu|fazla|over|more|above)[a-z]*(?:\\s(?:ancak|fakat|ama|but)\\s(?:less\\sthan\\s)?%?\\s?"+SAYI+"\\s?%?(?:"+AZ+")?)?)?";
  function v(k){return "(?:"+a[k].join("|")+")"}
  return {yuzde:a.yuzde,su:a.su,tur:a.tur.map(function(x){return new RegExp(W+x,"g")}),
    // Aynı kalıplar "g"siz: tAsitTur "g"li kalıpla metni gezerken tSonda onu sıfırlarsa gezinti başa döner ve hiç bitmez
    tur1:a.tur.map(function(x){return new RegExp(W+x)}),
    yok:new RegExp("^[\\s:)\\-–]*"+v("yok")+S),yokOn:new RegExp(W+v("yok_on")+"\\s$"),ekDegil:new RegExp("^\\s?"+v("ek_degil")),
    // Araya oran, CAS numarası ya da "used as" girebilir: "sitrik asit (%5-15, pH ayarlayıcı)"
    ph:new RegExp("^(?:\\s?[(\\[]?(?:cas\\s?(?:no)?\\s?:?)?[<>≤≥=%\\s.,–-]*\\d[\\d\\s%.,–-]*\\)?)?[\\s:(\\]\\-–]*(?:(?:used\\s)?(?:as|for|to)\\s(?:an?\\s)?)?"+v("ph")),phOn:new RegExp(W+v("ph")+"[\\s:(\\-–]*$"),
    baslik:new RegExp(W+"("+v("baslik_degil")+"\\s)?"+v("baslik")+S+"(?:\\s?:)?","g"),
    suOge:new RegExp("(?:^|[,;:.\\n])\\s?(?:"+a.su.join("|")+")(?:\\s(?:"+a.su.join("|")+"))*\\s?[,;\\n]"),
    // Oran adın hemen ardında ("sitrik asit (%5-15)", "citric acid 10%"; CAS numarası atlanır) ya da listede tek başına önünde ("%5-15 sitrik asit")
    oranArd:new RegExp("^\\s?(?:\\(?(?:cas\\s?(?:no)?\\s?:?\\s?)?\\d{2,7}-\\d{2}-\\d\\)?[\\s,]*)?[:(\\[–-]?\\s?(?:(?:min\\.?|en az|yaklasik|yuzde|approx\\.?)\\s?)?"+ORAN+"(?:['’]?\\s?(?:ten|den|tan|dan|in|un)\\s(?:fazla|cok|uzeri)[a-z]*)?(?:\\s?\\(?(?:w\\/w|a\\/a|m\\/m|w\\/v)\\)?)?\\s?(?:[)\\],;.\\n•\\/]|(?:ve|and)(?![a-z])|$)"),
    // Önceki satırın sonundaki oran o satırındır; satır kırılmasıysa ad küçük harfle sürer ve oranın önünde virgül vardır (tAsitYeri)
    oranOn:new RegExp("(?:^|[^0-9][,.]|[;:(\\n•]|(?:^|[^a-z])(?:ve|and|contains|more\\sthan)\\s) ?"+ORAN+" ?(?:w\\/w|a\\/a|m\\/m)? ?:? ?$"),
    oranOnIcerir:new RegExp("(?:^|[^0-9.,])"+ORAN+" ?$"),   // "bu ürün %10 sitrik asit içerir"
    oranOnSatir:new RegExp("[^0-9],\\s?"+ORAN+"\\n$")};
}
/* Cümle sınırları, metin başına bir kez (asit başına baştan aranınca uzun metinde süre karesel büyüyordu). Satır sonu, yeni satır büyük harfle başlıyor ve önceki
   satır bağlaçla ya da virgülle bitmiyorsa cümle sonudur (etiketin başlık satırında nokta olmaz). low() uzunluğu değiştirdiyse (nadir karakter) satır sonuna bakılmaz. */
function tKesim(M,ham){
  var out=[],re=/[.!?](?=\s|$)|\n/g,m;
  while((m=re.exec(M))){
    if(m[0]==="."&&/(?:^|[^a-z])(?:vb|vs|orn|no|max|min|e\.g|i\.e)$|\n\s*\d{1,2}$/.test(tYakin(M,m.index)))continue;   // kısaltma ve madde numarası ("1. Sitrik asit")
    if(m[0]==="\n"&&!(ham.length===M.length&&/^\s*[A-ZÇĞİÖŞÜ•*\d\-]/.test(ham.slice(m.index+1,m.index+41))&&!/(?:,|(?:^|\s)(?:ve|veya|ile|gibi|ya da|and|or|with|[a-z]+l[ae]rl[ae]))\s*$/.test(tYakin(M,m.index))))continue;
    out.push(m.index);
  }
  return out;
}
/* s'den önceki kısa parça: "$" ile biten kalıplar bütün metni taramasın */
function tYakin(M,s){return M.slice(Math.max(0,s-T_YAKIN),s)}
var T_YAKIN=80,T_CUMLE=400;
/* [s,e) aralığını içeren cümle: [baş, son); noktasız uzun metinde iki yanda en çok T_CUMLE karakter */
function tCumle(M,C,s,e){
  var a=0,b=M.length,l=0,r=C.length;
  while(l<r){var o=(l+r)>>1;if(C[o]<s)l=o+1;else r=o}
  if(l)a=C[l-1]+1;
  while(l<C.length&&C[l]<e)l++;
  if(l<C.length)b=C[l];
  return [Math.max(a,s-T_CUMLE),Math.min(b,e+T_CUMLE)];
}
/* Bir metin parçasında boşluk dizilerini kısaltır (kalıpların geri izlemesi uzamasın); satır sonu ve boş satır kalır */
function tSik(x){return x.replace(/[^\S\n]+/g," ").replace(/ ?\n ?/g,"\n").replace(/\n{2,}/g,"\n\n")}
/* Ad yalnız bir "karıştırmayın" uyarısında mı geçiyor? Sözcüğün yakında geçmesi yetmez (bozma turu 23.12.2026): ürünün kendi türü ya da içerik listesi, başka
   maddeyle ilgili uyarı yüzünden silinmemelidir. Ad ancak fiile kesintisiz bir nesne zinciriyle bağlıysa uyarınındır; zinciri bozan her sözcük, sayı ya da satır
   sonu adı ürüne bırakır (kuşkuda kart çıkar: eksik uyarı, fazla uyarıdan kötüdür).
   - tSonda, fiil sonda (Türkçe): ad + (virgül/ve/veya + madde)* + "ile, -le, gibi, içeren" + fiil.
   - tBasta, fiil başta (İngilizce; "şunlarla karıştırmayın: …"): fiil + madde (virgül/or/and + madde)* + ad. */
var U_VUCUT=/(?:^|\s)(?:goz|cilt|deri|agiz|giysi|kiyafet|gida|besin|eldiven|el)[a-z]{0,6}$/;
var U_FIIL=/^(?!(?:kullan|karistir|uygula|ekle|kat)m[ae]y[aei]$)(?:karis(?:tir(?:il)?)?ma(?:y|m|z|d)[a-z]*|karistiril(?:ma|ama)[a-z]*|karistirmak[a-z]*|karis(?:tir(?:il)?)?(?:tig|dig|irsa|irken)[a-z]*|karismasi[a-z]*|kullan(?:il)?ma(?:y|m[ae]|z)[a-z]*|kullanil(?:dig|irsa|irken)[a-z]*|uygula(?:n)?ma(?:y|m[ae]|z)[a-z]*|(?:ekle(?:n)?|et(?:tir)?(?:il)?|getir(?:il)?|gel)me(?:y|m[ae]|z)[a-z]*|kat(?:il)?ma(?:y|m[ae]|z)[a-z]*|dok(?:ul)?me(?:y|m[ae]|z)[a-z]*|temas[a-z]*|tepkime[a-z]*|reaksiyon[a-z]*|uzak)$/;
var U_KAT=/^(?:dok|kullan|ekle|kat|et|karis)/;   // bağ sözcüğü olmadan nesne alan fiil: "kireç çözücü kullanmayın"
var U_BAG=/^(?:ile|iceren|(?!(?:asla|fazla|ozellikle|kesinlikle|boyle|soyle|hala|formula)$)[a-z]{2,}l[ae])$/,U_DEN=/[dt][ae]n$/;
var U_GENEL=/^(?:tur[iu]?|tipi|urun[a-z]*|madde[a-z]*|iceren|benzeri|gibi|vb|vs|asitli|klorlu|temizlik|temizleyici[a-z]*|kimyasal[a-z]*|diger|baska|bu)$/;
var U_DOLGU=/^(?:kovaya|kaba|kapta|asla|kesinlikle|sakin|birlikte|beraber|bir|arada|araya|ayni|anda|yerde|gozde|zaman|hicbir|dogrudan|ilave|ozellikle|bu|urun[a-z]*)$/;
var U_KLOR=/^(?:camasir|suyu[a-z]*|klor[a-z]*|agartici[a-z]*|(?:sodyum)?hipoklorit[a-z]*|sodyum|amonyak[a-z]*|bleach[a-z]*|chlorine|ammonia|hypochlorite)$/;
var U_ONCE=/(?:^|[^a-z])(?:(?:(?:not|never|avoid|n.?t)\s(?:be\s)?(?:mix|us|combin|add)[a-z]*(?:\s(?!with|and|together)[a-z]+){0,4}?(?:\stogether)?\swith|not\s(?:(?:intended|suitable)\s)?(?:for|to)\s(?:be\s)?used?\swith|(?:mixed|mixing|combined|combining|contact|reacts?|reaction|incompatible)\s(?:together\s)?(?:with|by)|(?:mixing|combining)(?:\s[a-z]+){1,3}?\swith|incompatible\s(?:materials?|products?|substances?)|away\sfrom|(?:not|never|n.?t)\s(?:mix|use|add|combine)(?!\s(?:this|the|our|on|in|near|if|for|as|by|when|after|before|with)(?![a-z])))(?![a-z])|(?:karistirma(?:y|m)[a-z]*|karistiril(?:ma|ama)[a-z]*|(?:birlikte|beraber|arada|anda|[a-z]+l[ae])\skullan(?:il)?ma(?:y|m|z)[a-z]*)(?:\s[a-z]+){0,4}?(?=\s?:|\n[-•*]))/g;
var U_ONSOZ=/(?:^|[,:/]|(?:^|[^a-z])(?:or|and|any|other|all|strong|acidic|household|contain(?:s|ing)?|with|as|like|including|a|an|the|e\.g\.|ve|veya|ya da|diger|guclu|asitli|iceren|ozellikle|ile))\s?$/;
var U_ACIK=/(?:[,:/]|(?:^|[^a-z])(?:or|and|with|as|including|containing|ve|veya|ile|ya da))\s?$/;
var ORAN_IM=/%|yuzde/;
function tListe(x,R){R.baslik.lastIndex=0;return R.baslik.test(x)||R.suOge.test(x)}
function tBasta(ad,on,ard,R){
  var m,x=null,mm,alt;U_ONCE.lastIndex=0;
  while((m=U_ONCE.exec(on))){x=on.slice(m.index+m[0].length);mm=m[0]}
  // Başlık biçimi: "Do not mix with:" ve her satırda bir ad; asit adı ya da çoğul tür listededir, tekil tür ("DESCALER") sonraki ürünün adıdır
  alt=/^\s?:\n/.test(x||"")&&/(?:s|l[ae]r[a-z]*|asi[td]|acid|tuzu|ruhu|amonyak|ammonia|hipoklorit|hypochlorite)$/.test(ad+/^[a-z]{0,12}/.exec(ard)[0]);
  // "Descaler (do not mix with bleach), surfactant, …": uyarının ayracı kapanınca ya da noktalı virgülde liste biter
  // "bleach; ammonia; descaler": noktalı virgül ya da çizgiden sonra doğrudan ad geliyorsa liste sürer
  if(x!==null){x=x.replace(/\[/g,"(").replace(/\]/g,")").replace(/(?:e\.g|i\.e)\./g,",").replace(/\s[-–—]\s/g,";");
    if(/;[^;]*[a-z][^;]*,|;\s?(?:contains|ingredients)/.test(x)||x.split(")").length>x.split("(").length)return false;
    x=x.replace(/;/g,",")}
  if(x===null||/[0-9%]|[.!?](?:\s|$)|\n\n/.test(x=x.replace(/\n[-•*] ?/g," , ").replace(/\(/g,",").replace(/^\s?:?\s?/,":")))return false;
  if(/^:(?:the\s|your\s)?(?:eyes?|skin|cloth|food|child|mouth|heat|sun|water)/.test(x)||tListe(x,R)||new RegExp("(?:^|[^a-z])(?:"+R.su.join("|")+")(?![a-z])").test(x))return false;
  // Satır sonu listeyi bitirir; bağlaçla, virgülle ya da iki noktayla biten satır sürer
  if(alt)x=x.replace(/\n/g," , ");
  if(x.split("\n").slice(0,-1).some(function(y){return !U_ACIK.test(y)}))return false;
  if(!U_ONSOZ.test(x.replace(/\n/g," ")))return false;   // "do not mix with bleach DESCALER": araya ayraç girmeyen ad ürünündür
  return !/(?:not|never|n.?t)\s(?:mix|use|add|combine)$/.test(mm)||/^\s?(?:[.,;!\n]|$|(?:or|and|together|with)(?![a-z]))/.test(ard);
}
function tSonda(ad,ard,liste,R,asit,nesne){
  var kok=(ad+/^['’]?[a-z]{0,12}/.exec(ard)[0].replace(/['’]/,"")).split(/[^a-z]/).pop(),w=ard.replace(/^['’]?[a-z]{0,12}/,"").replace(/\n\n[^]*/," . ").replace(/[()[\]\n]/g," ").match(/[a-z]+|[^a-z\s]/g)||[],v=-1,i,G=[[]],conj=false,comma=false,son,b=-1,ilk,bas,cogul,ara;
  for(i=0;i<w.length&&i<30;i++)if(U_FIIL.test(w[i])&&!(w[i]==="uzak"&&!/^tut|^dur/.test(w[i+1]||""))||/^kullanimi$/.test(w[i])&&/^(?:tehlike|sakinca|zarar|yasak)/.test(w[i+1]||"")){v=i;break}
  if(v<0||/[dt][iu]r$/.test(kok)||w[v]==="temas"&&/^(?:halinde|durumunda|sure)/.test(w[v+1]||"")&&!w.slice(v+2,v+8).some(function(x){return /^(?:zehir|gaz|klor|tehlike|reaksiyon|tepkime)/.test(x)}))return false;   // "kireç çözücü ile temas halinde yıkayın": ilk yardım, ürünün kendisi
  if(w[0]===":")return w.slice(1,v).every(function(x){return U_DOLGU.test(x)})&&/^(?:birlikte|beraber|bir|ayni)$/.test(w[1]);   // "kireç çözücü: birlikte kullanmayın"
  for(i=0;i<v;i++){
    if(w[i]===","||w[i]==="/"){if(G.length===1)comma=w[i]===",";G.push([])}
    else if(/^(?:ve|veya|yada)$/.test(w[i])||w[i]==="ya"&&w[i+1]==="da"){
      if(w[i]==="ya")i++;
      if(/^(?:benzeri|diger|baska)$/.test(w[i+1]||"")){if(G.length===1&&!G[0].length)nesne=true;continue}   // "kireç çözücü ve diğer temizlik ürünleriyle": ad nesne listesindedir
      conj=true;if(G[G.length-1].length||G.length===1)G.push([]);
    }else if(!/^[a-z]/.test(w[i])){if(w[i]==="."&&/^v[bs]$/.test(w[i-1]||""))continue;return false}
    else G[G.length-1].push(w[i]);
  }
  son=G[G.length-1];ilk=G[0];
  if(G.length===1&&!U_BAG.test(kok)&&ilk[0]==="bu"&&/^(?:urun|deterjan|temizleyici|yumusatici|madde)[a-z]*l[ae]$/.test(ilk[1]||""))return true;   // "kireç çözücü bu deterjanla kullanılmaz": anılan başka ürün
  if(w[v]==="uzak"){if(!U_DEN.test(son.length?son[son.length-1]:kok))return false;if(G.length===1&&!son.length)return true;b=son.length-1}
  else for(i=0;i<son.length;i++)if(U_BAG.test(son[i]))b=i;
  ara=son.slice(b+1);
  if((b>-1||G.length===1)&&!ara.every(function(x){return U_DOLGU.test(x)||U_KLOR.test(x)||U_GENEL.test(x)}))return false;
  if(U_VUCUT.test(son.slice(0,b+1).filter(function(x){return x!=="ile"}).join(" ")))return false;
  if(!ilk.every(function(x,k){return U_GENEL.test(x)||x==="ile"||(G.length===1&&(U_DOLGU.test(x)||U_KLOR.test(x)&&k>b&&(b>-1||U_BAG.test(kok))))}))return false;
  // "Kireç çözücüyü klorlu ürünlerle", "tuvalet temizleyici diğer ürünlerle": "-le" yeni başlayan tamlamanındır, ad ürünün kendisidir
  bas=ilk.filter(function(x){return !/^(?:asla|kesinlikle|sakin|ozellikle|urunu)$/.test(x)})[0]||"";
  if(!nesne&&!U_BAG.test(kok)&&(/^(?:diger|baska|temizlik|kimyasal[a-z]*)$/.test(bas)||U_KLOR.test(bas)||/^(?:klor|amonyak)$/.test(asit)&&/^asit/.test(bas)))return false;   // "hipoklorit asitli ürünlerle": klor ve amonyakta "asitli" ötekidir
  if(G.length===1)return b>-1||U_BAG.test(kok)||U_KAT.test(w[v])&&!/^karis/.test(w[v]);
  if(liste||G.some(function(g){return g.length>6}))return false;
  if(b<0&&!U_BAG.test(kok)&&!U_KAT.test(w[v]))return false;
  if(!comma)return true;
  // "sitrik asit, parfüm çamaşır suyu veya amonyakla": içerik listesinin sonuna yapışan uyarı "çamaşır suyu"yla başlar, asit listede kalır
  if(asit&&G.slice(1).some(function(g){return g.length>1&&!U_KLOR.test(g[0])&&!U_GENEL.test(g[0])&&!U_DOLGU.test(g[0])&&g.slice(1).some(function(x){return U_KLOR.test(x)})}))return false;
  // "Kireç çözücü, çamaşır suyu ile karıştırmayın": tekil ad ve ardında yalnız klorlu ya da genel madde varsa ad ürünün kendisidir
  // "Tuz ruhu, amonyak ve asitlerle": adın kendi sınıfı da listedeyse ad ürünün değil listenindir
  if(asit==="asit"&&G.slice(1).some(function(g){return g.some(function(x){return /^asit(?!li)/.test(x)})}))return true;
  cogul=/l[ae]r[a-z]*$/.test(ilk.length?ilk[ilk.length-1]:kok);
  if(cogul||U_BAG.test(kok))return true;
  if(G.slice(1).every(function(g){return g.every(function(x){return U_KLOR.test(x)||U_GENEL.test(x)||U_DOLGU.test(x)||U_BAG.test(x)})}))return false;
  return conj||son.indexOf("gibi")>-1||/(?:^|\s)v[bs](?:\s|$)/.test(son.join(" "))||R.tur1.some(function(r){return r.test(" "+G.slice(1).map(function(g){return g.join(" ")}).join(" , "))});
}
/* "Bu kireç çözücü ve çamaşır suyu birlikte kullanılmaz": "bu" ürünün kendisini gösterir. asit: ad bir asit adıysa içerik listesinde olabilir; ürün türü içerik listesinde geçmez.
   Klorlu maddede, amonyakta ve tuz ruhunda sınıf adı ("klor", "amonyak", "asit"), koşullu asitlerde true gelir. Önceden yalnız yeni asitlerde çağrılırdı; 29.12.2026'dan beri bütün karıştırma maddelerinde (tYalnizUyari). */
function tUyarida(M,C,s,e,R,asit){
  var c=tCumle(M,C,s,e),bas=0,i;
  // Nokta ile ayrılmış parçanın başı: madde imli liste satırları da içinde
  for(i=C.length-1;i>=0;i--)if(C[i]<s&&M[C[i]]!=="\n"){bas=C[i]+1;break}
  var on=tSik(M.slice(Math.max(bas,s-T_CUMLE),s)).replace(/\n\d{1,2}[.)] ?/g,"\n- "),ard=tSik(M.slice(e,c[1]));
  return tBasta(M.slice(s,e),on,ard,R)||!/(?:^|[^a-z])bu\s$/.test(on)&&tSonda(M.slice(s,e),ard,!!asit&&tListe(tSik(M.slice(c[0],s)),R),R,asit,/(?:^|[^a-z])(?:bu )?urunu\s$/.test(on));
}
/* Yalnız virgül ya da bağlaçla ayrılmış asit adları bir öbektir: "sitrik asit ve fosforik asit içermez"de olumsuzluk hepsinindir */
function tObek(M,hepsi){
  var a=hepsi.slice().sort(function(x,y){return x[0]-y[0]}),i,j,k;
  for(i=0;i<a.length;i=j){
    for(j=i+1;j<a.length&&a[j][0]>=a[j-1][1]&&a[j][0]-a[j-1][1]<12&&/^\s*(?:,|,?\s*(?:ve|veya|ya da|&|\/|and|or))\s*$/.test(M.slice(a[j-1][1],a[j][0]));)j++;
    for(k=i;k<j;k++)a[k].obek=[a[i][0],a[j-1][1]];
  }
}
function tYok(M,s,e,R){return R.yok.test(tSik(M.slice(e,e+T_YAKIN)))||R.yokOn.test(tSik(tYakin(M,s)))}
function tAsitTur(ham,R){
  var M=low(ham),C=tKesim(M,ham);
  return R.tur.some(function(r){var m;r.lastIndex=0;while((m=r.exec(M))){var e=m.index+m[0].length,s=m.index+(/^[^a-z]/.test(m[0])?1:0);if(!tYok(M,s,e,R)&&!tUyarida(M,C,s,e,R))return true}return false});
}
/* yer: asit adının metindeki aralığı; C: cümle sınırları; B: içerik başlıklarının sonu; hepsi: metindeki bütün asit adları (ilk sıra hesabında asitler birbirini geriye itmez). Döner: "oran", "sira", "var" ya da "" (sayılmaz) */
function tAsitYeri(M,ham,C,B,yer,R,hepsi){
  var s=yer[0],e=yer[1],on=tSik(tYakin(M,s)),ard=tSik(M.slice(e,e+T_CUMLE)),oran=false,m;
  if(tYok(M,yer.obek[0],yer.obek[1],R)||tUyarida(M,C,s,e,R,true)||R.ph.test(ard)||R.phOn.test(on))return "";
  ard=ard.replace(/^\s\(?(?:monohydrate|monohidrat|anhydrous|susuz|cozeltisi|solution|toz|granul|kristal|powder)(?![a-z])\)?/,"");
  // Asidin kendi oranı (ardında) varsa önündeki okunmaz
  m=R.oranArd.exec(ard);if(!m||!ORAN_IM.test(m[0]))m=R.oranOn.exec(on);
  if(!m&&/^\s?icer(?!m)/.test(ard))m=R.oranOnIcerir.exec(on);
  if(!m&&ham.length===M.length&&/[a-zçğıöşü]/.test(ham.charAt(s)))m=R.oranOnSatir.exec(on);
  if(m&&ORAN_IM.test(m[0])&&!/[<≤]/.test(m[1])&&parseFloat(m[2].replace(",","."))>=R.yuzde)oran=true;
  if(oran)return "oran";
  if(!/^\s*(?:\([^)]*\)\s*)?(?:[,;.•\n%<>≤≥\d]|$|icerir)/.test(ard))return "var";
  var bas=0,kotu=false;
  B.forEach(function(b){if(b.e<=s){bas=b.e;kotu=b.kotu}});
  if(kotu||s-bas>4*T_CUMLE)return "var";
  var once=M.slice(bas,s);
  hepsi.forEach(function(y){if(y[0]>=bas&&y[1]<=s)once=once.slice(0,y[0]-bas)+new Array(y[1]-y[0]+1).join(" ")+once.slice(y[1]-bas)});
  once=once.replace(/\d+(?:[.,]\d+)?\s?%?['’]?\s?(?:ten|den)\s(?:az|fazla)|less than/g," ");
  return (once.match(/[a-z]+/g)||[]).every(function(x){return R.su.indexOf(x)>-1})?"sira":"var";
}
/* Metindeki etkin asitler: {madde kimliği: "tur" | "oran" | "sira"}. ad: ürünün kayıtlı adı (yalnız tür için); ekler: {kimlik: etiketteki yazım} (INCI ve benzer yazım eşleşmesi) */
export function tAsitEtkin(text,T,ad,ekler){
  var R=T.asit,out={},ham=String(text||""),M=low(ham),yer={},hepsi=[],B=[],C,tur,m;
  if(!R)return out;
  T.subs.forEach(function(S){
    if(S.s.kind!=="asit")return;
    var L=yer[S.s.id]=[],x=low(ekler&&ekler[S.s.id]||""),i=-1;
    S.rx.forEach(function(r){var m;r.lastIndex=0;while((m=r.exec(M)))L.push([m.index+(/^[^a-z]/.test(m[0])?1:0),m.index+m[0].length])});
    while(x&&(i=M.indexOf(x,i+1))>-1)if(!L.some(function(y){return y[0]<i+x.length&&i<y[1]}))L.push([i,i+x.length]);
    L=yer[S.s.id]=L.filter(function(y){return !R.ekDegil.test(M.slice(y[1]))});   // "citric acid ester", "lactic acid bacteria": asidin kendisi değil
    hepsi=hepsi.concat(L);
  });
  if(!hepsi.length)return out;
  tObek(M,hepsi);
  C=tKesim(M,ham);R.baslik.lastIndex=0;
  while((m=R.baslik.exec(M)))B.push({e:m.index+m[0].length,kotu:!!m[1]});
  T.subs.forEach(function(S){
    if(S.s.kosul!=="etkin_asit")return;
    yer[S.s.id].forEach(function(y){
      if(out[S.s.id])return;
      var o=tAsitYeri(M,ham,C,B,y,R,hepsi);if(!o)return;
      if(o==="var"){if(tur===undefined)tur=tAsitTur(ham,R)||!!ad&&tAsitTur(String(ad),R);if(tur)o="tur"}
      if(o!=="var")out[S.s.id]=o;
    });
  });
  return out;
}
/* Karıştırma maddesi (tuz ruhu, hipoklorit, amonyak; içerik grubunda klor bazlı ağartıcı) metinde yalnız "karıştırmayın" uyarısında mı anılıyor? Bütün
   geçişleri uyarınınsa madde ürünün içeriği sayılmaz. Kuşkuda sayılır: oranı yazıyorsa, ham metinde yeri bulunamıyorsa ya da tek geçişi bile listedeyse. */
function tYalnizUyari(M,C,N,rx,ek,R,sinif){
  var yer=[],n=0,i=-1,x=low(ek||"");
  rx.forEach(function(r){var m;
    r.lastIndex=0;while((m=r.exec(M)))yer.push([m.index+(/^[^a-z]/.test(m[0])?1:0),m.index+m[0].length]);
    r.lastIndex=0;while(r.exec(N))n++;r.lastIndex=0});
  if(n>yer.length)return false;   // ham metinde başka yazımla ("sodyum-hipoklorit") geçen ad
  while(x&&(i=M.indexOf(x,i+1))>-1)if(!yer.some(function(y){return y[0]<i+x.length&&i<y[1]}))yer.push([i,i+x.length]);
  return yer.length>0&&yer.every(function(y){return !R.oranArd.test(tSik(M.slice(y[1],y[1]+T_YAKIN)))&&tUyarida(M,C,y[0],y[1],R,sinif)});
}
/* ad: ürünün kayıtlı adı (varsa); yalnız etkin asit ölçütünde ürün türü için okunur */
export function analyzeT(text,T,K,ad){
  var ham=String(text||""),M=low(ham),C=null,uy={};
  function uyarida(id,rx,ek,sinif){if(!T.asit)return false;if(uy[id]===undefined)uy[id]=tYalnizUyari(M,C=C||tKesim(M,ham),N,rx,ek,T.asit,sinif);return uy[id]}
  var N=tPrep(text),hz={},order=[];
  function add(code,how){var h=T.byCode[code];if(!h)return;if(!hz[code]){hz[code]={code:code,h:h,how:[]};order.push(code)}if(hz[code].how.indexOf(how)<0)hz[code].how.push(how)}
  tCodes(text,T).forEach(function(c){add(c,"kod")});
  var hzP=tPhrases(text,T,null,true),pP=tPhrases(text,T,T.pphrases,true);
  hzP.forEach(function(p){p.codes.forEach(function(c){add(c,p.d?"benzer":"metin")})});
  var hazards=order.map(function(c){return hz[c]});
  // İçerik grupları tanınan tehlike/önlem ifadelerinin metninde aranmaz: P302+P352'nin 2013 yazımı "Bol sabun ve su ile yıkayın" sabun grubu değildir
  // Resmi olmayan başlıksız yazımlar ("Bol sabun ve su ile yıkayın.", veride `maske`) yalnızca maskelenir, ifade olarak listelenmez
  var groups=tGroups(tPrep(tMaske(text,hzP.hepsi.concat(pP.hepsi,tPhrases(text,T,T.mphrases,true).hepsi))),T).filter(function(g){
    return !g.g.mix||g.neg||!uyarida("g:"+g.id,T.groups.filter(function(G){return G.g===g.g})[0].rx,"","klor")});
  var subs=[],seenS={};
  function addSub(s,how){if(seenS[s.id])return;seenS[s.id]=1;subs.push({s:s,how:how})}
  var inci=K?tInci(text,K,T):[],ek={};
  inci.forEach(function(x){var s=T.subByInci[x.name];if(s&&(s.kosul||s.mix))ek[s.id]=x.raw});
  function anilan(s){if(s.kosul||!s.mix)return false;return uyarida(s.id,T.subs.filter(function(S){return S.s===s})[0].rx,ek[s.id],s.kind)}
  inci=inci.filter(function(x){var s=T.subByInci[x.name];return !s||!anilan(s)});   // uyarıda anılan madde "tanınan maddeler"de de yazılmaz
  var etkin=tAsitEtkin(text,T,ad,ek);   // koşullu asitler: pH ayarlayıcı olarak yazılan sitrik asit madde notu ve uyarı üretmez
  T.subs.forEach(function(S){(S.s.kosul?etkin[S.s.id]:S.rx.some(function(r){r.lastIndex=0;return r.test(N)})&&!anilan(S.s))&&addSub(S.s,"isim")});
  inci.forEach(function(x){var s=T.subByInci[x.name];if(s&&!s.kosul)addSub(s,"isim")});
  var pr={},po=[];
  function addP(c,how){if(!T.pByCode[c])return;if(!pr[c]){pr[c]={code:c,p:T.pByCode[c],how:[]};po.push(c)}if(pr[c].how.indexOf(how)<0)pr[c].how.push(how)}
  tPCodes(text,T).forEach(function(c){addP(c,"kod")});
  pP.forEach(function(p){p.codes.forEach(function(c){addP(c,p.d?"benzer":"metin")})});
  // Birleşik ifade bulunduysa parçaları ayrıca gösterilmez (P305+P351+P338 varsa P338 yok)
  var prec=po.map(function(c){return pr[c]}).filter(function(x){return !po.some(function(o){return o!==x.code&&o.indexOf("+")>-1&&o.split("+").indexOf(x.code)>-1})});
  var capsule=!!(T.cap&&T.cap.rx.some(function(r){r.lastIndex=0;return r.test(N)})&&/camasir|laundry/.test(N));
  var sig=/(^|[^A-Za-zÇĞİÖŞÜçğıöşü])(TEHL[İI]KE|DANGER)(?![A-Za-zÇĞİÖŞÜçğıöşü])/.test(text)?"tehlike":/(^|[^A-Za-zÇĞİÖŞÜçğıöşü])(D[İI]KKAT|WARNING)(?![A-Za-zÇĞİÖŞÜçğıöşü])/.test(text)?"dikkat":"";
  var e208=tEuh208(text);if(hz.EUH208)hz.EUH208.names=e208;
  return {hazards:hazards,groups:groups,subs:subs,inci:inci,signal:sig,prec:prec,capsule:capsule,euh208:e208};
}
export var TRANK={info:0,yellow:1,red:2};
export function summarizeT(A){
  var o={red:[],yellow:[],info:[],byGroup:{},cmr:[],cancer:[],ed:[],resp:[],swallow:[],eye:[],mix:false,mixWhy:[],fragrance:[],pres:[],color:[],parfum:false,enzyme:false,level:"info"};
  function push(a,v){if(a.indexOf(v)<0)a.push(v)}
  A.hazards.forEach(function(x){
    var h=x.h;push(o[h.level],h.code);(o.byGroup[h.group]=o.byGroup[h.group]||[]).push(h.code);
    if(TRANK[h.level]>TRANK[o.level])o.level=h.level;
    if(h.group==="cmr")push(o.cmr,h.code);
    if(/^H35[01]/.test(h.code))push(o.cancer,h.code);
    if(h.group==="endokrin")push(o.ed,h.code);
    if(/^(H33[0-6]|EUH071|EUH211|EUH212)$/.test(h.code))push(o.resp,h.code);
    if(/^(H30[0-4])$/.test(h.code))push(o.swallow,h.code);
    if(/^(H314|H318|H319|EUH070)$/.test(h.code))push(o.eye,h.code);
    if(/^(EUH206|EUH031|EUH032|EUH029)$/.test(h.code)){o.mix=true;push(o.mixWhy,h.code)}
  });
  A.groups.forEach(function(g){if(g.neg)return;if(g.g.mix){o.mix=true;push(o.mixWhy,tGrupAd(g.g))}if(g.id==="parfum")o.parfum=true;if(g.g.resp)o.enzyme=true});
  A.subs.forEach(function(x){if(x.s.mix){o.mix=true;push(o.mixWhy,tMaddeKod(x.s))}if(x.s.resp)o.enzyme=true});
  A.inci.forEach(function(x){if(x.fragrance)push(o.fragrance,x.name);if(x.pres)push(o.pres,x.name);if(x.color)push(o.color,x.name)});
  A.subs.forEach(function(x){if(x.s.kind==="koruyucu")push(o.pres,x.s.inci[0])});
  return o;
}
/* Madde notunun ekrandaki adı (sonuç, karşılaştırma, paylaşım kartı ortak; cok-dil-2, cok-dil-4): "Enzim: …" yalnız enzim grubunda; başka çok adlı
   grupta (amonyak) adlar eğik çizgiyle: hangisinin yazdığı değil, grubun adları */
export function tMaddeAd(s){return s.kind==="enzim"?t("tem.enzim_l",{l:s.inci.join(", ").toLowerCase()}):s.inci.join(" / ")||s.ad}
/* Maddenin tek adı: ilk INCI adı; INCI dizininde yoksa (sülfamik asit) verideki uluslararası adı */
export function tMaddeKod(s){return s.inci[0]||s.ad}
/* INCI adları, bulunan madde notlarının grubundaki adlar çıkarılmış: aynı madde listede iki kez yazılmasın */
export function tInciEk(A){var g={};A.subs.forEach(function(x){x.s.inci.forEach(function(n){g[n]=1})});return A.inci.filter(function(x){return !g[x.name]})}
/* Metin temizlik ürünü etiketine benziyor mu? */
export function looksCleaning(text){
  var N=" "+tPrep(text)+" ",n=0;
  [/yuzey\s(?:aktif|etken)/,/surfactant/,/(?:^|[^a-z])euh\s?\d{3}/,/(?:^|[^a-z])h\s?3[0-9]{2}(?![0-9])/,/deterjan/,/agartici/,/zeolit/,/fosfonat/,/polikarboksilat/,/optik\s(?:parlatici|beyazlatici|agartici)/,/camasir/,/bulasik/,/yumusatici/,/tehlike/,/cocuklarin\sulasamayacagi/].forEach(function(r){if(r.test(N))n++});
  return n>=2;
}
/* Evdeki ürünler arası karıştırma (zenginleştirme 19.12.2026): kaydedilen temizlik ürünleriyle birlikte tehlikeli gaz çıkaran sınıflar.
   Sınıf yalnızca veriden okunur (kaynak/temizlik_gruplar.json madde kind: klor/asit/amonyak; grup "klor"); kural Sağlık Bakanlığı
   Sağlıklı Temizlik Rehberi'nden (data/temizlik.json mix_rule): klor + asit → klor gazı, klor + amonyak → zehirli gaz.
   Sitrik, sülfamik, fosforik, laktik ve formik asit yalnız ürünün etkin maddesiyse sınıf sayılır (tAsitEtkin). Veride bulunmayan asit (oksalik, asetik…)
   sınıf sayılmaz: kart yoksa "karıştırılabilir" anlamına gelmez, çamaşır suyunda genel kural kartı yine çıkar. */
export var EV_KARISIM=[["klor","asit","klor"],["klor","amonyak","zehir"]];   // [sınıf, sınıf, gaz anahtarı]
export function tSiniflar(A){
  var o={};
  (A.subs||[]).forEach(function(x){var k=x.s&&x.s.kind;if(k==="klor"||k==="asit"||k==="amonyak")o[k]=1});
  (A.groups||[]).forEach(function(g){if(!g.neg&&g.id==="klor")o.klor=1});
  return Object.keys(o).sort();
}
/* bu: taranan ürünün sınıfları; kayitlar: [{ad, siniflar}]. Döner: [{ad, bu, o, gaz}] (ürün başına tehlikeli her çift bir kez) */
export function evKarisim(bu,kayitlar){
  var out=[];
  (kayitlar||[]).forEach(function(k){
    EV_KARISIM.forEach(function(r){
      [[r[0],r[1]],[r[1],r[0]]].forEach(function(p){
        if(bu.indexOf(p[0])>-1&&k.siniflar.indexOf(p[1])>-1&&!out.some(function(x){return x.ad===k.ad&&x.gaz===r[2]}))out.push({ad:k.ad,bu:p[0],o:p[1],gaz:r[2]});
      });
    });
  });
  return out;
}
