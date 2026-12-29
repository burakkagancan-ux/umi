/* Arayüz: sonuç ekranı (özet kartı, gıda sonucu, katkı ve birlikte dikkat kartları), run() (moda göre analiz), örnek metin. Klasik betik;
   arayuz_profil.js'ten sonra. Kozmetik ve temizlik sonucu arayuz_kozmetik.js, arayuz_temizlik.js. */
/* Ülke katmanı (B-05): katkının seçili ülkedeki durumu. Kendi notu olan ülkede (oz.katki_not) satır yok; öteki ülkelerde AB'den farklıysa,
   kısıtlı/iptal/belirsizse ya da kaynak notu varsa "<Ülke>: <durum>" + not + kaynak. */
function ulkeKatkiSatir(UK,x,cok){
  var kk=UK.katki(x.id);if(!kk||ulkeOzellik(UK,"katki_not"))return null;
  var not=ulkeNot(kk.not,DIL.kod),abIzinli=x.eu_status==="listed";
  if(kk.d==="izinli"&&abIzinli&&!not)return null;
  var p=el("div","ln ulkekatki");
  p.appendChild(el("b",null,(cok?x.id+" · ":"")+t("ulke.katki.satir",{ulke:t("ulke.ad."+UK.kod.toLowerCase()),durum:t("ulke.durum."+kk.d)})));
  if(not)p.appendChild(document.createTextNode(" "+not+(/[.!?)]$/.test(not)?"":".")));
  if(UK.kaynak){p.appendChild(document.createTextNode(" "+t("ortak.kaynak")));var a=el("a",null,UK.kaynak.kisa);a.href=UK.kaynak.url;a.target="_blank";a.rel="noopener";p.appendChild(a)}
  return p;
}
function ulkeAdDil(UK){return ulkeOzellik(UK,"ad_dil")||""}
function profileCards(S,metin){return profilKartGida(S,metin==null?$("metin").value:metin,PROF,alName).map(kartEl)}
/* Sonucun en üstündeki özet: kaç maddede uyarı/dikkat var, renk şeridi. Puan değil, yalnızca sayılar.
   ranks: her madde için 3 uyarı, 2 dikkat, 1 doğrulanmadı, 0 özel uyarı yok: yeşil değil gri, onay sanılmasın (kullanıcı kararı 28.12.2026) (koz/tem kendi seviyelerini bu ölçeğe çevirir) */
function ozetKart(tur,ranks){
  var c=[0,0,0,0];ranks.forEach(function(k){c[k]++});
  var d=el("section","ozet");d.setAttribute("aria-label",t("ortak.ozet"));
  d.appendChild(el("div","oz-ust",t("ozet.ust."+tur,{n:ranks.length})));
  var tm=tur==="tem",b=c[3]?["r",t(tm?"ozet.uyari_tem":"ozet.uyari",{n:c[3]})]:c[2]?["y",t(tm?"ozet.dikkat_tem":"ozet.dikkat",{n:c[2]})]:ranks.length?["n",t("ozet.temiz")]:["",t("ozet.madde_yok")];
  if(b[0])d.classList.add(b[0]);d.appendChild(el("div","oz-b "+b[0],b[1]));
  var alt=[];if(c[3]&&c[2])alt.push(t("ozet.say.dikkat",{n:c[2]}));if(c[1])alt.push(t("ozet.say.dogrulanmadi",{n:c[1]}));if(c[0]&&(c[3]||c[2]))alt.push(t("ozet.say.yok",{n:c[0]}));
  if(alt.length)d.appendChild(el("div","oz-alt",alt.join(" · ")));
  if(ranks.length){var sr=el("div","oz-serit");sr.setAttribute("aria-hidden","true");ranks.slice().sort(function(x,y){return y-x}).forEach(function(k){sr.appendChild(el("span",k?CLS[k]:"n"))});d.appendChild(sr)}
  if(!YENIDEN&&typeof hareketSay==="function")hareketSay(d);   // sayılar sıfırdan sayar (js/hareket.js); geç inen listenin yeniden çiziminde saymaz: okunan sayı 0 görünüyordu
  return d;
}
/* Kilo girilmemişse günlük sınır notu sayfada bir kez (her kartta tekrar etmez) */
function kiloNotu(){var a=el("a","kilonot",t("gida.adi.kilo_gir"));a.href="#profil";return a}
/* Maddeleri seviyeye göre gruplar: her grubun küçük başlığı "Uyarı · 3"; kart(r) her madde için kartı üretir */
/* Özet kartındaki çipler (UX-04, 23.12.2026): düzeyi uyarı ya da dikkat olan ilk üç maddenin adı ve düzey sözcüğü; özet "3 maddede uyarı" deyip
   hangileri olduğunu söylemiyordu, ilk uyarı kartı 1,4–4,2 ekran aşağıdaydı. L: [{kart, dz: düzey sözcüğü, c: r|y, ad?}], kartların çizim sırasıyla;
   ad kartın başlığından okunur (iki yerde ayrı yazılmaz). Düzey renkte değil yazıda ve simgede. bz: benzer yazımla bulundu, ib: "içerebilir"
   bölümünde; kart gibi çip de bunu söyler, belirsiz eşleşme kesin gösterilmez. */
var CIP_EN_COK=3;
function ozetCipler(box,L){
  var oz=box.querySelector(".ozet");if(!oz||!L.length)return;
  var g=el("div","oz-cipler");g.setAttribute("role","group");g.setAttribute("aria-label",t("ozet.one_cikan"));
  L.slice(0,CIP_EN_COK).forEach(function(x){
    var b=el("button","oz-cip "+x.c),dz=el("span","oz-dz"),ic=el("span","ic "+x.c);b.type="button";ic.setAttribute("aria-hidden","true");
    b.appendChild(el("span","oz-ad",x.kart.querySelector(".t").textContent));b.appendChild(document.createTextNode(" "));
    dz.appendChild(ic);dz.appendChild(document.createTextNode(x.dz+(x.bz?" · "+t("ozet.cip_benzer"):"")+(x.ib?" · "+t("ozet.cip_icerebilir"):"")));b.appendChild(dz);
    b.onclick=function(){kartaGit(x.kart,true)};g.appendChild(b);
  });
  if(L.length>CIP_EN_COK){var f=el("button","oz-cip oz-fazla",t("ozet.daha",{n:L.length-CIP_EN_COK}));f.type="button";f.onclick=function(){kartaGit(L[CIP_EN_COK].kart,false)};g.appendChild(f)}
  oz.classList.add("cipli");oz.appendChild(g);
}
/* Maddenin kartına gider: kart yapışkan düğme satırının altına gelir (css .res scroll-margin-top), ac ise ayrıntısı açılır (gıdada alt sayfa,
   kozmetik ve temizlikte kartın içi), odak kartın bilgi düğmesine geçer (alt sayfa kapanınca da oraya döner). */
var GIDILEN=null;   // son gidilen kart, okuma numarası ve kaydırma yeri (geç önizleme kartı aşağı itince yerine almak için)
function kartaGit(k,ac){
  var b=k.querySelector("button.info");
  KULLANICI_KAYDI=OKU.n;   // geç yüklenen fotoğraf önizlemesi kullanıcıyı gittiği karttan sonucun başına çekmez (js/arayuz_sayfa.js)
  k.scrollIntoView({block:"start",behavior:"instant"});GIDILEN={k:k,n:OKU.n,y:scrollY};
  if(b)b.focus({preventScroll:true});
  if(!ac)return;
  if(k._open)k._open();else if(b&&b.getAttribute("aria-expanded")!=="true")b.click();
}
function gruplu(box,list,rank,kart){
  var g={};list.forEach(function(r){var k=rank(r);(g[k]=g[k]||[]).push(r)});
  Object.keys(g).sort(function(a,b){return b-a}).forEach(function(k){
    box.appendChild(el("h3","grp",LBL(+k)+" · "+dilSayi(g[k].length)));
    g[k].forEach(function(r){box.appendChild(kart(r))});
  });
}
function summaryCard(S,res){
  var d=el("div","res sumbox");d.appendChild(el("div","t",t("ortak.ozet")));
  function row(label,val,cls){ozetSatir(d,label,val,cls)}
  var E=res.filter(function(r){return !r.isB&&!r.neg}),cnt=[0,0,0,0];E.forEach(function(r){cnt[r.rank]++});
  // Katkı sayısı ve uyarı/dikkat dağılımı en üstteki özet kartında ve grup başlıklarında; burada ikinci kez yazılmaz (18.12.2026, tasarım)
  if(!E.length)row(t("gida.ozet.katki"),t("ortak.bulunamadi"));
  if(S.sugar.length){
    var f=document.createDocumentFragment();
    f.appendChild(document.createTextNode(t("gida.ozet.kaynak_say",{n:S.sugar.length})));
    S.sugar.forEach(function(s,i){if(i)f.appendChild(document.createTextNode(", "));f.appendChild(document.createTextNode(s.name));if(s.hidden){f.appendChild(document.createTextNode(" "));f.appendChild(el("span","chip",t("gida.ozet.gizli")))}});
    row(t("gida.ozet.seker"),f,S.sugar.some(function(s){return s.hidden})?"y":"");
  }else row(t("gida.ozet.seker"),t("gida.ozet.kaynak_yok"));
  row(t("gida.ozet.palm"),S.palm.length?t("ortak.var_l",{l:S.palm.join(", ")}):t("ortak.bulunamadi"),S.palm.length?"y":"");
  var u=Object.keys(S.upf).map(function(k){return veriS(capFirst(k),null)});
  row(t("gida.ozet.upf"),u.length?t("gida.ozet.upf_say",{n:u.length,l:u.join(", ")}):t("gida.ozet.upf_yok"),u.length>=2?"y":"");
  var ay=[],am=[];Object.keys(S.allergen).forEach(function(f){var a=S.allergen[f];if(a.yes.length)ay.push(alName(f));else if(a.may.length)am.push(alName(f))});
  row(t("profil.alerjenler"),ay.length||am.length?((ay.length?t("ortak.icerir_l",{l:ay.join(", ")}):"")+(ay.length&&am.length?" · ":"")+(am.length?t("ortak.icerebilir_l",{l:am.join(", ")}):"")):t("ortak.bulunamadi"));
  var UO=uretimOzet(res,IDX),um=uretimMetin(UO);
  if(um)row(t("gida.ozet.uretim"),t("gida.ozet.uretim_l",{l:um,n:UO.sentetik.length+UO.islenmis.length+UO.fermente.length}));
  if(S.claims.length)row(t("gida.ozet.beyan"),S.claims.join(", "));
  // Durum ayrı yazılır: yasak, izni geri çekildi, izin listesinde yok (kullanıcı kararı 28.12.2026); seçili ülkedeki durum "başka ülke" değildir
  var BD={};S.ban.forEach(function(b){b.d.forEach(function(x){var k=(BAN_ULKE[x.b].indexOf(ulke())>-1?"burada_":"")+x.d;(BD[k]=BD[k]||[]).push(b.name+" ("+t("gida.bolge."+x.b)+")")})});
  ["burada_yasak","burada_geri","burada_liste","yasak","geri","liste"].forEach(function(k){if(BD[k])row(t(k==="yasak"?"koz.ozet.baska_ulke":"gida.ozet.ban."+k),BD[k].join(", "),"r")});
  if(S.cancer.length)row(t("gida.ozet.kanser"),S.cancer.map(function(c){return typeof c==="string"?c:c.name}).join(", "),"r");
  if(u.length)d.appendChild(el("div","how upfnote",t("gida.ozet.upf_not")));
  return d;
}
// Günlük kabul edilebilir alım (ADI) satırı; değer mg/kg vücut ağırlığı (per=hafta: haftalık)
function sayi(x){return dilSayi(Math.round(x*100)/100)}
function yuv(x){return x>=100?Math.round(x):x>=10?Math.round(x*10)/10:x}
function mgTxt(x){return x>=1000?t("birim.g_l",{n:sayi(yuv(x/1000))}):t("birim.mg_l",{n:sayi(yuv(x))})}
function adiBlock(a,pre){
  var w=a.per==="hafta",kg=PROF.kilo,box=el("div","adi"),row=el("div","adr"),m;
  var lb=t("gida.adi."+(w?"haftalik":"gunluk")+(a.st==="set"&&kg?"_kisi":""));
  if(a.st==="set")m=kg?t(a.as?"gida.adi.yaklasik_as":"gida.adi.yaklasik",{mg:mgTxt(a.v*kg),kg:sayi(kg),as:veriS(a.as,null)}):t(a.as?"gida.adi.kilo_basina_as":"gida.adi.kilo_basina",{n:sayi(a.v),as:veriS(a.as,null)});
  else m=a.st==="ns"?t("gida.adi.ns"):t("gida.adi.yok");
  var lx=el("div","ln");lx.appendChild(el("b",null,(pre?pre+" · ":"")+t("ortak.etiket_iki_nokta",{ad:lb})));lx.appendChild(document.createTextNode(m));row.appendChild(lx);
  var bt=el("button","info sm","i");bt.type="button";bt.setAttribute("aria-label",t("gida.adi.kaynagi",{ad:lb}));bt.setAttribute("aria-expanded","false");row.appendChild(bt);
  box.appendChild(row);
  var pn=el("div","ipanel");pn.hidden=true;
  var p=el("div","ln");
  if(a.st==="set")p.appendChild(document.createTextNode(t(a.as?"gida.adi.tanim_as":"gida.adi.tanim",{ad:t(w?"gida.adi.twi":"gida.adi.adi"),n:sayi(a.v),as:veriS(a.as,null),src:a.src})+(kg?t("gida.adi.hesap",{n:sayi(a.v),kg:sayi(kg),mg:mgTxt(a.v*kg)}):"")));
  else p.appendChild(document.createTextNode(a.st==="ns"?t("gida.adi.ns_src",{src:a.src}):a.src+"."));
  if(a.note){var rn=veriMetin(a.note,null);p.appendChild(document.createTextNode(" "+rn.s));vIsaret(p,rn)}
  pn.appendChild(p);
  var ps=el("div","how");
  if(a.url){ps.appendChild(document.createTextNode(t("ortak.kaynak")));var l=el("a",null,a.url.replace(/^https?:\/\/(www\.)?/,"").split("/")[0]);l.href=a.url;l.target="_blank";l.rel="noopener";ps.appendChild(l)}
  if(!a.ok)ps.appendChild(document.createTextNode((a.url?" · ":"")+t("gida.adi.dogrulanmadi")));
  if(ps.childNodes.length)pn.appendChild(ps);
  if(a.st==="set"){
    if(PROF.yas===0)pn.appendChild(el("div","how",t("gida.adi.bebek16")));
    pn.appendChild(el("div","how",t("gida.adi.aciklama")));
  }
  box.appendChild(pn);
  bt.onclick=function(){pn.hidden=!pn.hidden;bt.setAttribute("aria-expanded",pn.hidden?"false":"true");bt.classList.toggle("on",!pn.hidden)};
  return box;
}
function additiveCard(r){
  var items=r.ids.map(function(id){return IDX.byId[id]});
  var notr=r.rank===0&&!uretimDogal(r.ids,IDX);   // yeşil tik yalnızca "doğal" üretim yolunda; diğer uyarısız maddeler nötr (gri)
  var d=el("div","res "+CLS[r.rank]+(notr?" n":""));
  var it=items.slice().sort(function(a,b){return RANK[b.risk_level]-RANK[a.risk_level]})[0];
  var top=el("div","hd");
  var grp=items.every(function(i){return i.category===items[0].category})?veriS(items[0].category,null):t("gida.ozet.katki");
  top.appendChild(el("div","t",items.length===1?(items[0].id+" · "+itAd(items[0])):t("gida.kart.olasi_grup",{l:items.map(function(i){return i.id}).join(", "),grp:grp})));
  var b=el("button","info","i");b.type="button";b.setAttribute("aria-label",t("ortak.hakkinda",{ad:itAd(it)}));b.setAttribute("aria-expanded","false");
  top.appendChild(b);d.appendChild(top);
  // U6 (18.12.2026): doğal üretim yolu yalnız simgeyle (yeşil onay) söyleniyordu, onay "güvenli" diye okunuyordu: yaprak simgesi + yazı
  d.appendChild(el("div","how",LBL(r.rank)+(r.rank===0&&!notr?" · "+t("ans.uretim.dogal"):"")+" · "+(r.how==="kod"?t(r.fixed?"gida.kart.kodla_duzeltildi":"gida.kart.kodla"):r.how==="isim"?t("ortak.isimle"):t("ortak.benzer",{l:r.text}))+(r.may?t("ortak.icerebilir_bolum"):"")));
  // Kartın yüzünde yalnızca ad, durum ve bayraklar (tek satır); etiketler ve günlük sınır dokununca açılan ayrıntı sayfasında
  var pn=el("div","ipanel");pn.hidden=true;
  var bay=[];
  it.flags.forEach(function(f){if((f==="sodium"&&!PROF.salt)||f==="aluminium"||f==="gmo_suspect")return;/* sodyum etiketi yalnızca tuz kısıtlaması seçiliyse */var yd=yasakDurum(it).filter(function(x){return x.f===f})[0],a=yd?t("gida.yasak."+yd.b+"_"+yd.d):veriS(FLAGS[f]||f,"e.bayrak."+f);bay.push(a);pn.appendChild(el("span","chip",a))});
  if(bay.length)d.appendChild(el("div","ln neden",bay.join(" · ")));
  var us=uretimSinif(r.ids,IDX);   // üretim yolu: gri bilgi etiketi, risk rengini değiştirmez
  if(us){var uc=el("span","chip uret");var ui=el("span","uic");ui.setAttribute("aria-hidden","true");uc.appendChild(ui);uc.appendChild(document.createTextNode(t(URETIM_AD[us])));pn.appendChild(uc)}
  var seenA={};items.forEach(function(x){if(!x.adi)return;var k=JSON.stringify(x.adi);if(seenA[k])return;seenA[k]=1});
  var nA=Object.keys(seenA).length,doneA={};
  items.forEach(function(x){if(!x.adi)return;var k=JSON.stringify(x.adi);if(doneA[k])return;doneA[k]=1;pn.appendChild(adiBlock(x.adi,nA>1||items.length>1&&items.some(function(y){return !y.adi})?x.id:""))});
  var UK=ulkeK();   // seçili ülkenin katmanı (B-05): katkının o ülkedeki durumu öne çıkar; ülke adı kodda yok
  if(UK)items.forEach(function(x){var s=ulkeKatkiSatir(UK,x,items.length>1);if(s)pn.appendChild(s)});
  var same=items.length>1&&items.every(function(x){var kk=UK&&UK.katki(x.id);return ABOUT[x.id]===ABOUT[items[0].id]&&!(kk&&kk.not&&ulkeOzellik(UK,"katki_not"))});
  if(same){var r4=veriMetin(ABOUT[items[0].id]||"","e."+items[0].id+".about"),p4=el("div","ln");p4.appendChild(el("b",null,t("gida.kart.nedir")));p4.appendChild(document.createTextNode(r4.s));pn.appendChild(vIsaret(p4,r4))}
  else items.forEach(function(x){
    var ab=ABOUT[x.id];
    if(items.length>1)pn.appendChild(el("div","ih",x.id+" · "+itAd(x)));
    if(ab){var r1=veriMetin(ab,"e."+x.id+".about"),p1=el("div","ln");p1.appendChild(el("b",null,t("gida.kart.nedir")));p1.appendChild(document.createTextNode(r1.s));pn.appendChild(vIsaret(p1,r1))}
    var kk=UK&&UK.katki(x.id);   // ülkenin resmi listesindeki ad (çevrilmez) ve ülke notu; etiketleri ülkenin özellik anahtarından
    if(kk&&kk.ad&&items.length===1&&ulkeOzellik(UK,"katki_ad")){var p0=el("div","ln");p0.appendChild(el("b",null,t(ulkeOzellik(UK,"katki_ad"))));var tn=el("span",null,kk.ad);tn.lang=ulkeAdDil(UK);p0.appendChild(tn);pn.appendChild(p0)}
    if(kk&&typeof kk.not==="string"&&kk.not&&ulkeOzellik(UK,"katki_not")){var r3=veriMetin(kk.not,"e."+x.id+".tgk_not"),p3=el("div","ln");p3.appendChild(el("b",null,t(ulkeOzellik(UK,"katki_not"))));p3.appendChild(document.createTextNode(r3.s));pn.appendChild(vIsaret(p3,r3))}
  });
  items.forEach(function(x){   // üretim yolu notu
    var u=x.uretim;if(!u)return;
    var ru=veriMetin(u.n,"e."+x.id+".uretim"),pu=el("div","ln");pu.appendChild(el("b",null,(items.length>1?x.id+" · ":"")+t("gida.kart.nasil_uretilir")));pu.appendChild(document.createTextNode(ru.s));vIsaret(pu,ru);
    if(u.u){pu.appendChild(document.createTextNode(" "+t("ortak.kaynak")));var a=el("a",null,u.u.replace(/^https?:\/\/(www\.)?/,"").split("/")[0]);a.href=u.u;a.target="_blank";a.rel="noopener";pu.appendChild(a)}
    if(!u.ok)pu.appendChild(document.createTextNode(" "+t("gida.kart.uretim_dogrulanmadi")));
    pn.appendChild(pu);
  });
  if(uretimSinif(r.ids,IDX))pn.appendChild(el("div","how",t("gida.kart.uretim_not")));
  var p2=el("div","ln");p2.appendChild(el("b",null,t("gida.kart.degerlendirme")));
  var r2=it.verification==="inventory_only"?{s:t("gida.kart.olcut_yok")}:veriMetin(it.reason,"e."+it.id+".reason");
  p2.appendChild(document.createTextNode(r2.s));
  pn.appendChild(vIsaret(p2,r2));
  if(it.sources&&it.sources.length){   // doğrulama kaynakları: bağlantı metni alan adı
    var ps=el("div","how",t("ortak.kaynak"));
    it.sources.forEach(function(u,i){var a=el("a",null,u.replace(/^https?:\/\/(www\.)?/,"").split("/")[0]);a.href=u;a.target="_blank";a.rel="noopener";if(i)ps.appendChild(document.createTextNode(" · "));ps.appendChild(a)});
    pn.appendChild(ps);
  }
  var dn=!it.needs_review?null:it.sources&&it.verification!=="partially_checked"?(ulkeOz("izin_dogrulanmadi")||null):it.sources?"gida.kart.kismen_dogrulanmadi":"gida.kart.dogrulanmadi";   // TR izin durumu notu yalnızca Türkiye seçiliyse
  if(dn)pn.appendChild(el("div","how",t(dn)));
  // Ayrıntı alt sayfada açılır: (i) düğmesi ya da kartın kendisine dokunma; her madde için "Ansiklopedide oku"
  pn.hidden=false;pn.className="";
  items.forEach(function(x){var a=el("a","ans",(items.length>1?x.id+" · ":"")+t("gida.kart.ansiklopedi"));a.href="ansiklopedi.html?id="+encodeURIComponent(x.id);pn.appendChild(a)});
  var ttl=items.length===1?items[0].id+" · "+itAd(items[0]):t("gida.kart.olasi",{l:items.map(function(i){return i.id}).join(", ")});
  b.removeAttribute("aria-expanded");b.setAttribute("aria-haspopup","dialog");
  b.onclick=function(e){e.stopPropagation();openSheet(ttl,LBL(r.rank),pn,b)};
  d.classList.add("tap");
  d.addEventListener("click",function(e){if(e.target.closest("button,a"))return;openSheet(ttl,LBL(r.rank),pn,b)});
  d._open=function(ret){openSheet(ttl,LBL(r.rank),pn,ret||b)};   // karşılaştırma ekranından açmak için
  return d;
}
function comboCard(c){
  var R=c.rule,d=el("div","res "+(R.level==="yellow"?"y":"g")),top=el("div","hd"),ttl=veriS(R.title,"eslesme."+R.id+".baslik");
  top.appendChild(el("div","t",ttl));
  var b=el("button","info","i");b.type="button";b.setAttribute("aria-label",t("ortak.hakkinda",{ad:ttl}));b.setAttribute("aria-expanded","false");
  top.appendChild(b);d.appendChild(top);
  var p=el("div","ln");p.appendChild(el("b",null,t("eslesme.bu_urunde")));
  p.appendChild(document.createTextNode(c.hits.map(function(h,i){return (R.type==="cift"?veriS(R.groups[i].label,"eslesme."+R.id+".grup."+i)+": ":"")+h.join(", ")}).join(" · ")));d.appendChild(p);
  // Ayrıntı (açıklama, kaynak, not) yalnızca (i) düğmesine basınca görünür
  var pn=el("div","ipanel");pn.hidden=true;
  pn.appendChild(vEl("div","ln",R.text,"eslesme."+R.id+".metin"));
  var ps=el("div","how",t("ortak.kaynak"));
  (R.sources||[]).forEach(function(u,i){var a=el("a",null,u.replace(/^https?:\/\/(www\.)?/,"").split("/")[0]);a.href=u;a.target="_blank";a.rel="noopener";if(i)ps.appendChild(document.createTextNode(" · "));ps.appendChild(a)});
  pn.appendChild(ps);
  pn.appendChild(el("div","how",t("eslesme.not")));
  d.appendChild(pn);
  b.onclick=function(){pn.hidden=!pn.hidden;b.setAttribute("aria-expanded",pn.hidden?"false":"true");b.classList.toggle("on",!pn.hidden)};
  return d;
}
var COMBO_ODAK=false;   // "Yeniden dene"ye basıldı: yine inmezse odak yeni düğmede kalır
function comboSection(box,list){
  if(COMBO&&COMBO_ODAK)COMBO_ODAK=false;
  if(!list.length&&!COMBO_YOK)return;
  box.appendChild(el("h2",null,t("eslesme.baslik")));
  if(COMBO_YOK){   // kurallar indirilemedi: sessizce eksik kalmaz
    var d=el("div","res u"),b=el("button",null,t("ocr.tekrar"));d.appendChild(el("div","ln",t("eslesme.yuklenemedi")));b.type="button";
    b.onclick=function(){COMBO_ODAK=true;b.disabled=true;b.textContent=t("gida.yukleniyor");comboYukle()};d.appendChild(b);box.appendChild(d);
    if(COMBO_ODAK){COMBO_ODAK=false;setTimeout(function(){if(b.isConnected&&document.activeElement===document.body)b.focus({preventScroll:true})},0)}
    return;
  }
  list.forEach(function(c){box.appendChild(comboCard(c))});
}
function render(res){
  var box=$("sonuc");box.textContent="";LAST=res;
  var S=summarize(res,IDX);LASTSUM=S;
  if(!res.length){
    ortakBosSonuc(box,t("gida.eslesme_yok"),"gida");
    // Yalnızca besin değeri tablosu okunmuşsa (içerik listesi yok) tablo yine gösterilir
    var tx=$("metin").value;if(BESIN_SOZ&&besinKaynak(tx)){box.textContent="";box.appendChild(el("div","how",t("gida.eslesme_yok")));box.appendChild(ortakOkunanDugme());box.appendChild(besinKart(tx))}
    return;
  }
  if(S.cancer.length){
    var canc={yes:[],may:[]};S.cancer.forEach(function(c){(c.may?canc.may:canc.yes).push(typeof c==="string"?c:c.name)});
    var cd=el("div","res prof r"),hd=el("div","hd"),b=el("button","info sm","i");b.type="button";b.setAttribute("aria-label",t("kanser.hakkinda"));b.setAttribute("aria-expanded","false");
    hd.appendChild(el("div","t",t("kanser.baslik")));hd.appendChild(b);cd.appendChild(hd);
    if(canc.yes.length)cd.appendChild(el("div","ln",canc.yes.join(", ")));
    if(canc.may.length){var d=el("div","ln");d.appendChild(el("b",null,t("ortak.icerebilir_iki")));d.appendChild(document.createTextNode(canc.may.join(", ")));cd.appendChild(d)}
    var ipan=el("div","ipanel");ipan.hidden=true;
    ipan.appendChild(el("div","how",t("kanser.gida_not")));
    cd.appendChild(ipan);b.onclick=function(){ipan.hidden=!ipan.hidden;b.setAttribute("aria-expanded",ipan.hidden?"false":"true");b.classList.toggle("on",!ipan.hidden)};
    box.appendChild(cd);
  }
  var E=res.filter(function(r){return !r.isB&&!r.neg});
  box.insertBefore(ozetKart("gida",E.map(function(r){return r.rank})),box.firstChild);
  profileCards(S).forEach(function(c){box.appendChild(c)});
  if(PROF.kilo==null&&E.some(function(r){return r.ids.some(function(id){var a=IDX.byId[id].adi;return a&&a.st==="set"})}))box.appendChild(kiloNotu());
  box.appendChild(besinKart($("metin").value));   // besin değeri tablosu (js/arayuz_besin.js)
  comboSection(box,findCombos(COMBO,"gida",comboItemsFood(res,IDX)));
  if(E.length){box.appendChild(el("h2",null,t("gida.katkilar")));var cip=[];gruplu(box,E,function(r){return r.rank},function(r){var k=additiveCard(r);if(r.rank>1)cip.push({kart:k,dz:LBL(r.rank),c:CLS[r.rank],bz:r.how!=="kod"&&r.how!=="isim",ib:r.may});return k});ozetCipler(box,cip)}
  box.appendChild(summaryCard(S,res));   // satır satır özet riskli maddelerin arkasında (UX-04)
  var B=res.filter(function(r){return r.isB&&!r.neg}),notes=B.map(function(r){return IDX.byId[r.ids[0]]}).filter(function(it){return it.note});
  if(B.length){
    var bd=secBox(box,t("gida.diger_icerik"),B.length);
    var seen={};B.forEach(function(r){var it=IDX.byId[r.ids[0]];if(seen[it.id])return;seen[it.id]=1;var l=el("div","ln");l.appendChild(el("b",null,itAd(it)));if(it.note){var rn=veriMetin(it.note,"b."+it.id+".not");l.appendChild(document.createTextNode(": "+rn.s));vIsaret(l,rn)}bd.appendChild(l)});
  }
  box.appendChild(el("div","how it",t("gida.alt_not")));
  box.appendChild(yontemBag());
  payBar(box,{mode:"gida",text:$("metin").value});
}
/* Analiz; ardından barkod kaynağı/katkı kartı (js/arayuz_barkod.js). Dil dosyası inmeden çizilmez: açılıştaki setMode kutudaki metni analiz eder */
function run(){if(!DIL_KURULDU)return;if(typeof aileGecerli==="function")aileGecerli();runIc();if(typeof barkodSonra==="function")barkodSonra();if(typeof kokOzet==="function")kokOzet();if(typeof rozetSonra==="function")rozetSonra();if(typeof okuNot==="function")okuNot()}   // okuNot: "okuma net değil" notu (js/arayuz_sayfa.js)
function runIc(){
  var tx=$("metin").value;
  if(MODE==="koz"){
    if(!tx.trim()){$("sonuc").textContent=t("ortak.once_metin");return}
    if(!KIDX){$("sonuc").textContent=t("koz.yukleniyor");loadK().then(listeIndi,function(){if(metinSonucu())veriEksik("koz")});return}
    try{renderK(analyzeK(tx,KIDX,{ptype:PTYPE}));histSave(tx,"koz")}catch(e){$("sonuc").textContent=t("ortak.analiz_hatasi",{m:e.message})}
    if(looksCleaning(tx))sonucUst(suggestCardT());
    return;
  }
  if(MODE==="tem"){
    if(!tx.trim()){$("sonuc").textContent=t("ortak.once_metin");return}
    if(!TIDX){$("sonuc").textContent=t("tem.yukleniyor");loadT().then(listeIndi,function(){if(metinSonucu())veriEksik("tem")});return}
    try{renderT(analyzeT(tx,TIDX,KIDX,temUrunAdi(tx)));histSave(tx,"tem")}catch(e){$("sonuc").textContent=t("ortak.analiz_hatasi",{m:e.message})}
    return;
  }
  if(!tx.trim()){$("sonuc").textContent=t("ortak.once_metin");return}
  if(!IDX&&BILESEN_YOK){veriEksik("gida");return}   // yanlış "bulunamadı" ve geçmiş kaydı yok (ONYUZ-01)
  if(!IDX){$("sonuc").textContent=t("gida.yuklenmedi");return}
  try{render(analyze(tx,IDX));histSave(tx)}catch(e){$("sonuc").textContent=t("ortak.analiz_hatasi",{m:e.message})}
  if(looksCleaning(tx))sonucUst(suggestCardT());
  else if(looksCosmetic(tx))sonucUst(suggestCard());
}
// Metin elle düzeltildiğinde sonuç kendiliğinden güncellenir (yazmayı bitirmesi beklenir)
// Elle düzeltilen metin artık cihazın okuması değildir: "okuma net değil" notu kalkar (OKU js/arayuz_sayfa.js'te, sonraki betikte);
// okuma kökeni ise kalır: düzeltme doğrulanmamış okumayı katkıya açmaz (OKU.kok)
// Yapıştırınca (UX-06) sonuç hemen çizilir, odak kutudan çıkar, sonuç görünür alana gelir; elle yazarken bekleyen kaydırma iptal olur
var RUN_T=null,YAPISTI=false;
$("metin").addEventListener("paste",function(){YAPISTI=true;setTimeout(function(){YAPISTI=false},0)});
$("metin").addEventListener("input",function(e){
  var yap=(e.inputType==="insertFromPaste"||YAPISTI)&&!!this.value.trim();YAPISTI=false;
  HMOD=null;HGOR=null;if(typeof OKU==="object"&&OKU)OKU.not=false;if(typeof besinEkNotSil==="function")besinEkNotSil();clearTimeout(RUN_T);if(typeof barkodBirak==="function")barkodBirak();
  SONUC_KAYDIR=yap?Date.now():0;
  if(!yap){RUN_T=setTimeout(function(){RUN_T=null;run()},600);return}
  // Fotoğraf okunurken yapıştırıldı: yapıştırılan kalır, okuma iptal olur. Başka bir ürün yapıştırıldı: geçmişte yeni kayıt açılır, eski ürünün
  // fotoğrafı kalkar (çerçevesi değişince yeni ürünün metnini ezmesin); küçük düzeltme aynı kaydı günceller (kullanıcı kararı 28.12.2026)
  if(typeof okuSuruyor==="function"&&okuSuruyor())fotoTemizle();
  var e0=HCUR?histLoad().filter(function(x){return x.id===HCUR})[0]:null;
  if(e0&&histFarkliUrun(e0.text,this.value,KARS_AYAR.farkliUrun)){HSCAN=true;if(typeof fotoTemizle==="function")fotoTemizle()}
  RUN_T=null;this.blur();ST.textContent="";run();
});
/* Yazma beklemesindeki analiz hemen yapılır: ardından gelen iş (okunan tablo fotoğrafının metne eklenmesi, js/arayuz_sayfa.js fotoOku)
   ekrandaki metnin sonucuyla, kaydıyla ve barkod bağıyla çalışsın. Kullanıcı yazmayı sürdürüyor olabilir: bekleme baştan başlar, erken
   çizilen bu sonuçta ve bekleme dolana dek çizilen sonuçlarda katkı önerisi kurulmaz (runBekliyor). Süre yeni tuş gelmeden dolarsa sonuç
   yeniden çizilmez (ekrandaki sonuç kutudaki metnin sonucudur; yeni tuş kendi beklemesini kurar ve o dolunca çizilir): yalnız ertelenen
   katkı işleri yapılır (js/arayuz_barkod.js barkodErtelenen). Yeniden çizim gidemeyen tablonun "Yeniden dene" kartını, "tablo kaydedildi"
   notunu ve açık düzeltme formunun döneceği düğmeyi koparıyordu (bağımsız inceleme 22.12.2026). */
function runBekleyen(){if(RUN_T==null)return;clearTimeout(RUN_T);RUN_T=setTimeout(function(){RUN_T=null;if(typeof barkodErtelenen==="function")barkodErtelenen()},600);run()}
/* Yazma sürüyor (analiz yazmanın bitmesini bekliyor): o sırada gelen yanıt (js/arayuz_barkod.js barkodEslestir) ve çizilen sonuç (barkodKatki,
   barkodBesinKatki) katkı önerisini yarım metinle kurmaz; yazma bitince çizilen sonuca ya da, sonuç zaten çizilmişse, bekleme dolunca
   barkodErtelenen'e bırakır */
function runBekliyor(){return RUN_T!=null}
/* "Örnek metin dene": etiket metni örnekleri dil dosyasında (ornek.gida/koz/tem); her dil kendi pazarındaki gibi bir etiket yazabilir */
/* Küçük ekranda sonuç giriş bölümünün altında, ekran dışında kalıyordu (UI/UX değerlendirmesi U1, 17.12.2026): ilk sonuç değişikliğinde
   "Sonuç" başlığına kaydırılır (js/arayuz_sayfa.js gözlemcisi; sonuç başlığı body.sonuclu olmadan görünmez). Eski durum iletisi silinir (U17). */
/* Veri geç yüklenirken önce "yükleniyor" yazılır: bayrak o ara yazıda inmez, gerçek sonuç çizilince iner (bozma turu B1); takılı kalmasın diye 20 sn sınırı. */
var SONUC_KAYDIR=0;
function sonucAraMesaj(s){return s===t("koz.yukleniyor")||s===t("tem.yukleniyor")||s===t("gida.yuklenmedi")||s===t("gida.yukleniyor")}
/* Sonuca dönüş (UX-02; belgeler/mimari/etiket_oku.md): çıkarken ekrandaki sonucun girdisi oturum deposuna yazılır, dönünce yeniden analiz edilir;
   HGOR: geçmiş, sayımlar ve hak değişmez; henüz işlenmemiş metin (yaz) dönünce geçmişe yazılır. Tek yazma yeri çıkıştır. Bağlantı: js/sonuca_don.js.
   SONUC_GERI: geri yükleme adımı bitmeden çıkılırsa saklanan silinmesin. */
var SONUC_SAKLI="umi_son_sonuc",SONUC_GERI=false;
function sonucSakla(){
  if(!SONUC_GERI)return;
  try{
    var tx=$("metin").value,x=tx.trim();
    sessionStorage.removeItem(SONUC_SAKLI);   // depo doluysa önceki ürün kalmasın
    var eski=!HSCAN&&HMOD==="gor"||HYAZ===MODE+"\n"+x||HGOR&&HGOR.mode===MODE&&HGOR.text===x;
    if(x)sessionStorage.setItem(SONUC_SAKLI,JSON.stringify({mode:MODE,text:tx,id:HCUR,yaz:eski?null:{scan:HSCAN,mod:HMOD},barkod:typeof barkodSakla==="function"?barkodSakla(tx):null}));
  }catch(e){}
}
window.addEventListener("pagehide",sonucSakla);
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")sonucSakla()});   // arka plandaki sayfa olaysız kapatılabilir
/* Açılışta setMode'dan önce (js/arayuz_sayfa.js). Yalnız bağlantıyla gelince: yenileme ve tarayıcının Geri'si Son Okutulanlar'ı gösterir
   (test/kabul/son_okutulanlar.js ölçüt 6) */
function sonucGeriAl(){
  SONUC_GERI=true;
  var g=performance.getEntriesByType("navigation")[0];if(g&&g.type!=="navigate")return;
  var o=null;try{o=JSON.parse(sessionStorage.getItem(SONUC_SAKLI)||"null")}catch(e){}
  if(!o||["gida","koz","tem"].indexOf(o.mode)<0||typeof o.text!=="string"||!o.text.trim())return;
  if($("metin").value.trim()||document.body.classList.contains("fotolu"))return;   // betikler yüklenirken yeni bir tarama başladı
  MODE=o.mode;$("metin").value=o.text;
  HCUR=typeof o.id==="string"?o.id:null;
  if(o.yaz){HSCAN=!!o.yaz.scan;HMOD=o.yaz.mod==="tasi"?"tasi":null}
  else{HSCAN=false;HMOD="gor";HGOR={mode:o.mode,text:o.text.trim()}}
  if(o.barkod&&typeof barkodGeriYukle==="function")barkodGeriYukle(o.barkod);
  if(!location.hash)SONUC_KAYDIR=Date.now();
}
/* fotoTemizle sonraki betikte (arayuz_sayfa.js) tanımlı: defer betikleri arasında dokunulursa henüz yoktur, o anda temizlenecek fotoğraf da
   yoktur (18.12.2026: "fotoTemizle is not defined", örnek tarama hiç çalışmıyordu; test/arayuz/15_erken_tiklama.js) */
/* "Örnek metin dene" kullanıcıya hiç gösterilmez (18.12.2026, kullanıcı isteği: test izleri kaldırıldı): bayrak yoksa düğme DOM'dan kaldırılır
   (gizli öğe de metin aramasında bulunuyordu); testler ?ornek=1 ile açar (js/magaza.js testBayrak). Uygulamada bayrak kapalıdır (yerelTest,
   denetim IOS-07): düğme orada hiç yoktur, bu yüzden Firebase'e "örnek" taraması da gitmez (22.12.2026: ulaşılamayan olay silindi;
   sayfa düzeyi test/arayuz/18_test_bayragi.js) */
var ORNEK_B=$("ornek");
if(yerelTest()&&testBayrak("ornek")==="1")ORNEK_B.hidden=false;else ORNEK_B.remove();
ORNEK_B.onclick=function(){HSCAN=HOCR=true;if(typeof fotoTemizle==="function")fotoTemizle();ST.textContent="";SONUC_KAYDIR=Date.now();$("metin").value=t("ornek."+(MODE==="koz"?"koz":MODE==="tem"?"tem":"gida"));run()};
