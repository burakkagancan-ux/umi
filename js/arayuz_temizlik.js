/* Arayüz: temizlik sonuç ekranı. */
/* ---------- Temizlik modu ---------- */
var TDB=null,TIDX=null,TLOAD=null;
/* Zehir danışma hattı: Türkiye seçiliyse UZEM 114; ülke seçilmediyse genel acil durum notu (başka ülkenin numarası gösterilmez) */
function zehirHatti(){return ulkeOz("zehir_hatti")&&TIDX.uzem?veriS(TIDX.uzem,"t.uzem"):t("ulke.yok.zehir")}   // zehir danışma hattı verisi bugün yalnızca bir ülke için (temizlik.json uzem)
function loadT(){
  if(TIDX&&KIDX)return Promise.resolve(TIDX);
  if(TLOAD)return TLOAD;
  setSt("tem",t("tem.yukleniyor"));
  // Koku alerjenleri ve koruyucular kozmetik INCI listesinden tanınır
  TLOAD=Promise.all([getJsonDene("data/temizlik.json"),loadK()]).then(function(a){
    TDB=a[0];TIDX=buildTIndex(TDB);if(typeof izleCiz==="function")setTimeout(izleCiz,0);   // kayıtlı temizlik ürünleri de denetlenir (js/arayuz_kayit.js)
    setSt("tem",t("tem.yuklendi",{n:TDB.hazards.length,g:TDB.groups.length}),true);
    return TIDX;
  }).catch(function(e){TLOAD=null;setSt("tem",t("tem.yuklenemedi_st"));throw e});
  return TLOAD;
}
function suggestCardT(){
  var d=el("div","res suggest");d.appendChild(el("div","t",t("tem.oneri.baslik")));
  d.appendChild(el("div","ln",t("tem.oneri.metin")));
  var b=el("button",null,t("tem.oneri.dugme"));b.type="button";b.onclick=function(){setMode("tem",true,true);window.scrollTo(0,0)};d.appendChild(b);
  return d;
}
/* Kozmetiğe özgü CosIng işlevleri (veri değerleri, kozmetik_inci.json "functions"; arayüz metni değil) */
var TFUNC_SKIP=["Saç boyası","Deodorant","Saç bakımı","Cilt bakımı","Ağız bakımı","Tırnak bakımı","Keratolitik","Bronzlaştırıcı","Cilt koruyucu","Kepek önleyici"];
var TCLS={red:"r",yellow:"y",info:"g n"},TLBL={red:"tem.seviye.red",yellow:"risk.dikkat",info:"tem.seviye.info"};   // çeviri anahtarları
function srcLinks(urls){
  var ps=el("div","how",t("ortak.kaynak"));
  (urls||[]).forEach(function(u,i){var a=el("a",null,u.replace(/^https?:\/\/(www\.)?/,"").split("/")[0]);a.href=u;a.target="_blank";a.rel="noopener";if(i)ps.appendChild(document.createTextNode(" · "));ps.appendChild(a)});
  return ps;
}
/* Temizlik ansiklopedisine bağlantı: INCI adı ansiklopedide varsa (TIDX.ans, kimlik CAS) bağlantı, yoksa null */
function tAnsBag(name,cls,txt){
  var id=TIDX.ans[name];if(!id)return null;
  var a=el("a",cls,txt);a.href="ansiklopedi.html?id="+encodeURIComponent(id);return a;
}
function infoCard(cls,title,how,body){
  var d=el("div","res "+cls),top=el("div","hd");
  top.appendChild(el("div","t",title));
  var b=el("button","info","i");b.type="button";b.setAttribute("aria-label",t("ortak.hakkinda",{ad:title}));b.setAttribute("aria-expanded","false");
  top.appendChild(b);d.appendChild(top);
  if(how)d.appendChild(el("div","how",how));
  var pn=el("div","ipanel");pn.hidden=true;body(pn,d);d.appendChild(pn);
  b.onclick=function(){pn.hidden=!pn.hidden;b.setAttribute("aria-expanded",pn.hidden?"false":"true");b.classList.toggle("on",!pn.hidden)};
  return d;
}
function hzCard(x){
  var h=x.h,M=TIDX.meta,how=t(x.how.indexOf("benzer")>-1&&x.how.indexOf("kod")<0?"tem.how.benzer":x.how.indexOf("kod")>-1&&x.how.indexOf("metin")>-1?"tem.how.kod_metin":x.how.indexOf("kod")>-1?"tem.how.kod":"tem.how.metin");
  return infoCard(TCLS[h.level],h.code+" · "+hzKisa(h),t(TLBL[h.level])+" · "+veriS(M.group_labels[h.group]||h.group,"t.grup_etiket."+h.group)+" · "+how,function(pn,d){
    if(h.note)d.appendChild(vEl("div","ln",h.note,"t.ifade."+h.code+".not"));
    if(h.code==="EUH208"&&x.names&&x.names.length)d.appendChild(el("div","ln",t("tem.hz.adi_gecen",{l:x.names.join("; ")})));
    pn.appendChild(el("div","ln",t("tem.hz.zorunlu")));
    var eu=h.code.indexOf("EUH")===0;
    pn.appendChild(el("div","how",t("tem.hz.mevzuat")+t(!eu?"tem.hz.metin_h":h.needs_review?"tem.hz.metin_euh_ceviri":"tem.hz.metin_euh_sea")));
    pn.appendChild(srcLinks([M.sources.clp,!eu?M.sources.h_tr:h.needs_review?M.sources.euh:M.sources.sea]));
  });
}
function tSummaryCard(S,A){
  var d=el("div","res sumbox");d.appendChild(el("div","t",t("ortak.ozet")));
  function row(label,val,cls){ozetSatir(d,label,val,cls)}
  function lst(a){return a.length?t("ortak.say_liste",{n:a.length,l:a.join(", ")}):t("ortak.bulunamadi")}
  var n=A.hazards.length;
  // Uyarı/dikkat sayısı en üstteki özet kartında; yalnız bilgi ifadesi varsa (sayısı orada yok) burada yazılır (18.12.2026, tasarım)
  if(!n)row(t("tem.ozet.ifade"),t("ortak.bulunamadi"));else if(S.info.length)row(t("tem.ozet.ifade"),t("tem.ozet.ifade_say_bilgi",{n:n,r:S.red.length,y:S.yellow.length,i:S.info.length}),S.red.length?"r":S.yellow.length?"y":"");
  row(t("tem.ozet.kelime"),A.signal==="tehlike"?t("tem.ozet.tehlike"):A.signal==="dikkat"?t("tem.ozet.dikkat_kelime"):t("tem.ozet.okunmadi"),A.signal==="tehlike"?"r":A.signal==="dikkat"?"y":"");
  var g=A.groups.filter(function(x){return !x.neg});
  row(t("tem.ozet.grup"),g.length?t("ortak.say_liste",{n:g.length,l:g.map(function(x){return tGrupAd(x.g)}).join(", ")}):t("ortak.bulunamadi"));
  row(t("koz.ozet.koku"),lst(S.fragrance));
  row(t("koz.ozet.koruyucu"),lst(S.pres));
  if(S.color.length)row(t("tem.ozet.renk"),lst(S.color));
  row(t("tem.ozet.parfum"),S.parfum?t("ortak.var"):t("koz.ozet.yazmiyor"));
  if(A.inci.length)row(t("tem.ozet.taninan"),t("tem.ozet.adet_asagida",{n:A.inci.length}));
  if(S.mix)row(t("tem.ozet.karistirma"),t("tem.ozet.karistirma_l"),"y");
  if(A.capsule)row(t("tem.ozet.kapsul"),t("tem.ozet.kapsul_l"),"y");
  if(A.prec&&A.prec.length)row(t("tem.ozet.onlem"),t("tem.ozet.adet_asagida",{n:A.prec.length}));
  if(!n)d.appendChild(el("div","how",t("tem.ozet.ifade_yok")));
  if(A.hazards.some(function(x){return x.how.indexOf("benzer")>-1&&x.how.indexOf("kod")<0}))d.appendChild(el("div","how",t("tem.ozet.benzer")));
  return d;
}
function tProfileCards(S,A,metin){return profilKartTem(S,A,metin==null?$("metin").value:metin,PROF,TIDX).map(kartEl)}
/* Kaydettiğiniz temizlik ürünleriyle karıştırma kartı (js/temizlik.js evKarisim). Ücretsiz: güvenlik uyarısıdır. Ekrandaki ürünün
   kendisi (aynı metin) sayılmaz; kayıtların sınıfları metinleri değişmedikçe bir kez hesaplanır. */
var EV_ONB={},EV_EN_COK=5;
function evKayitSinif(k){var a=k.id+"|"+k.name+"|"+k.text;if(!EV_ONB[a])EV_ONB[a]=tSiniflar(analyzeT(k.text,TIDX,KIDX,k.name));return EV_ONB[a]}
/* Ekrandaki metnin bilinen ürün adları: aynı metinle kayıtlı ürünler ve barkodla bulunan ürün. Ürün türü ("kireç çözücü") yalnız adda yazabilir;
   ad buradan verildiği için kart, ürün taranınca da kaydı açılınca da aynı çıkar (analyzeT'nin ad bağımsız değişkeni). */
function temUrunAdi(tx){
  var m=tx.trim(),a=kayitLoad().filter(function(k){return k.mode==="tem"&&(k.text||"").trim()===m}).map(function(k){return k.name||""});
  if(typeof barkodUrunAdi==="function")a.push(barkodUrunAdi(m));
  if(HCUR)histLoad().forEach(function(x){if(x.id===HCUR&&x.mode==="tem"&&(x.text||"").trim()===m)a.push(x.name||"")});   // Son Taramalar'dan açılan barkodlu ürün: barkod bağı yok, ad kayıtta
  return a.filter(Boolean).join("\n");
}
function evKarisimKart(A){
  var bu=tSiniflar(A);if(!bu.length)return null;
  var m=$("metin").value.trim(),L=evKarisim(bu,kayitLoad().filter(function(k){return k.mode==="tem"&&(k.text||"").trim()&&(k.text||"").trim()!==m}).map(function(k){return {ad:k.name,siniflar:evKayitSinif(k)}}));
  if(!L.length)return null;
  var kn=el("div","ln"),src=TIDX.mix&&TIDX.mix.sources&&TIDX.mix.sources[0];kn.appendChild(document.createTextNode(t("tem.ev.kaynak")+" "));
  if(src){var a=document.createElement("a");a.href=src;a.target="_blank";a.rel="noopener";a.textContent=t("tem.ev.kaynak_ad");kn.appendChild(a)}else kn.appendChild(document.createTextNode(t("tem.ev.kaynak_ad")));
  var ad={};L.forEach(function(x){ad[x.ad]=1});var fazla=Object.keys(ad).length-EV_EN_COK;   // çok kayıtta kart uzamasın (bozma turu D3): ilk 5 ürün + "ve N ürün daha"
  if(fazla>0){var tut={};L=L.filter(function(x){if(!tut[x.ad]&&Object.keys(tut).length>=EV_EN_COK)return false;tut[x.ad]=1;return true})}
  return card("r",t("tem.ev.baslik"),L.map(function(x){return t("tem.ev.satir",{ad:x.ad,bu:t("tem.ev.sinif."+x.bu),o:t("tem.ev.sinif."+x.o),gaz:t("tem.ev.gaz."+x.gaz)})}).concat(fazla>0?[t("tem.ev.daha",{n:fazla})]:[],[kn]));
}
function renderT(A){
  var box=$("sonuc");box.textContent="";
  if(!A.hazards.length&&!A.groups.length&&!A.inci.length&&!A.subs.length){ortakBosSonuc(box,t("tem.bos"),"tem");return}
  var S=summarizeT(A),M=TIDX.meta;
  if(S.cancer.length){
    var cd=el("div","res prof r"),hd=el("div","hd"),b=el("button","info sm","i");b.type="button";b.setAttribute("aria-label",t("kanser.tem_hakkinda"));b.setAttribute("aria-expanded","false");
    hd.appendChild(el("div","t",t("kanser.tem_baslik")));hd.appendChild(b);cd.appendChild(hd);
    cd.appendChild(el("div","ln",S.cancer.map(function(c){return c+" "+hzMetin(TIDX.byCode[c])}).join(" ")));
    var ipan=el("div","ipanel");ipan.hidden=true;
    ipan.appendChild(el("div","how",t("kanser.tem_not")));
    cd.appendChild(ipan);b.onclick=function(){ipan.hidden=!ipan.hidden;b.setAttribute("aria-expanded",ipan.hidden?"false":"true");b.classList.toggle("on",!ipan.hidden)};
    box.appendChild(cd);
  }
  box.insertBefore(ozetKart("tem",A.hazards.map(function(x){return CMP_TRANK[x.h.level]||0}).concat(A.subs.filter(function(x){return !x.s.mix}).map(function(x){return CMP_TRANK[x.s.level]||0}))),box.firstChild);
  var ev=evKarisimKart(A);if(ev)box.appendChild(ev);   // kaydedilen ürünlerle karıştırma: kişisel kartlardan önce
  tProfileCards(S,A).forEach(function(c){box.appendChild(c)});
  // Kozmetik ve gıda ekranlarındaki düzen: dikkat gerektirenler kart olarak, listeler kapalı açılır bölümlerde
  var notes=A.subs.filter(function(x){return !x.s.mix});
  if(S.mix||(A.capsule&&TIDX.cap)||A.hazards.length||notes.length)box.appendChild(el("h2",null,t("tem.dikkat_baslik")));
  if(S.mix){
    var R=TIDX.mix;
    box.appendChild(infoCard("y",veriS(R.title,"t.karistirma.baslik"),null,function(pn,d){
      var p=el("div","ln");p.appendChild(el("b",null,t("eslesme.bu_urunde")));p.appendChild(document.createTextNode(S.mixWhy.join(", ")));d.appendChild(p);
      pn.appendChild(vEl("div","ln",R.text,"t.karistirma.metin"));pn.appendChild(srcLinks(R.sources));
    }));
  }
  if(A.capsule&&TIDX.cap){
    var C=TIDX.cap.d;
    box.appendChild(infoCard("y",veriS(C.title,"t.kapsul.baslik"),t("tem.cocuk_guvenligi"),function(pn){pn.appendChild(vEl("div","ln",C.text,"t.kapsul.metin"));pn.appendChild(srcLinks(C.sources))}));
  }
  var cip=[];
  A.hazards.slice().sort(function(a,b){return TRANK[b.h.level]-TRANK[a.h.level]}).forEach(function(x){var k=hzCard(x);box.appendChild(k);cip.push({kart:k,lv:x.h.level,bz:x.how.indexOf("benzer")>-1&&x.how.indexOf("kod")<0})});
  notes.forEach(function(x){
    var s=x.s,sm=veriMetin(s.text,"t.madde."+s.id+".metin"),m=/^(.+?\.\s.+?\.)(\s[A-ZÇĞİÖŞÜ].*)?$/.exec(sm.s),vis=m?m[1]:sm.s,rest=m&&m[2]?m[2].trim():"";   // ilk iki cümle görünür, kalanı (i) arkasında
    var k=infoCard(TCLS[s.level],tMaddeAd(s),t(TLBL[s.level])+" · "+(s.kind==="koruyucu"?t("koz.ozet.koruyucu"):s.kind==="enzim"?t("tem.enzim"):s.kind),function(pn,d){
      d.appendChild(vIsaret(el("div","ln",vis),sm));if(rest)pn.appendChild(vIsaret(el("div","ln",rest),sm));pn.appendChild(srcLinks(s.sources));
      s.inci.forEach(function(n){var a=tAnsBag(n,"ans",(s.inci.length>1?n+" · ":"")+t("tem.ansiklopedi"));if(a)pn.appendChild(a)});
    });
    box.appendChild(k);cip.push({kart:k,lv:s.level});
  });
  ozetCipler(box,cip.map(function(x){return {kart:x.kart,dz:t(TLBL[x.lv]),c:CLS[CMP_TRANK[x.lv]||0],k:CMP_TRANK[x.lv]||0,bz:x.bz}}).filter(function(x){return x.k>1}).sort(function(a,b){return b.k-a.k}));
  box.appendChild(tSummaryCard(S,A));   // satır satır özet riskli maddelerin arkasında (UX-04)
  if(A.prec&&A.prec.length){
    var P=A.prec.slice().sort(function(a,b){return (b.p.aid?1:0)-(a.p.aid?1:0)});
    var pb=secBox(box,t("tem.onlemler"),P.length),pu=el("ul","klist");
    P.forEach(function(x){var li=el("li");li.appendChild(el("b",null,x.code+" "));li.appendChild(document.createTextNode(veriS(x.p.tr,null,{en:x.p.en})));if(x.p.aid)li.appendChild(el("span","chip",t("tem.ilk_yardim")));if(x.how.indexOf("benzer")>-1&&x.how.indexOf("kod")<0)li.appendChild(el("span","fn"," · "+t("tem.how.benzer")));pu.appendChild(li)});
    pb.appendChild(pu);
    if(P.some(function(x){return x.p.aid}))pb.appendChild(el("div","ln",zehirHatti()));
    if(P.some(function(x){return x.p.needs_review}))pb.appendChild(el("div","how",t("tem.onlem_ceviri")));
  }
  var G=A.groups.slice();
  if(G.length){
    var ib=secBox(box,t("tem.gruplar"),G.length);
    var ol=el("ul","klist");
    G.forEach(function(x){
      var li=el("li");li.appendChild(el("b",null,tGrupAd(x.g)));
      if(x.neg)li.appendChild(el("span","fn",t("tem.icermez_beyan")));
      else if(x.band)li.appendChild(el("span","chip",veriS(M.bands[x.band],"t.bant."+x.band)));
      li.appendChild(vEl("div","fn",x.g.about,"t.grup."+x.g.id+".about"));ol.appendChild(li);
    });
    ib.appendChild(ol);
    ib.appendChild(el("div","how it",t("tem.bant_not")));
  }
  var named=A.inci.slice().sort(function(a,b){return (b.fragrance||b.pres?1:0)-(a.fragrance||a.pres?1:0)});
  if(named.length){
    var nb=secBox(box,t("tem.taninan_baslik"),named.length),ul=el("ul","klist");
    named.forEach(function(x){
      var li=el("li");li.appendChild(el("b",null,x.name));
      var fs=x.funcs.filter(function(f){return TFUNC_SKIP.indexOf(f)<0&&norm(f)!==norm(x.name)&&!(x.pres&&f==="Koruyucu")});   // kozmetiğe özgü işlevler ve adın tekrarı gösterilmez
      if(fs.length)li.appendChild(el("span","fn"," · "+fs.map(kIslevAd).join(", ")));
      if(x.how==="benzer")li.appendChild(el("span","fn",t("koz.okunan",{l:x.raw})));
      else if(norm(x.raw)!==norm(x.name))li.appendChild(el("span","fn",t("koz.etikette",{l:x.raw})));
      var al=tAnsBag(x.name,"ansl",t("tem.ansiklopedi_kisa"));if(al){li.appendChild(el("span","fn"," · "));li.appendChild(al)}
      if(x.fragrance)li.appendChild(el("span","chip",t("koz.ozet.koku")));if(x.pres)li.appendChild(el("span","chip",t("koz.ozet.koruyucu")));if(x.color)li.appendChild(el("span","chip",t("tem.ozet.renk")));
      ul.appendChild(li);
    });
    nb.appendChild(ul);
    nb.appendChild(el("div","how it",t("tem.islev_not")));
  }
  box.appendChild(el("div","how it",t("tem.alt_not")));
  box.appendChild(yontemBag());
  payBar(box,{mode:"tem",A:A,S:S});
}
