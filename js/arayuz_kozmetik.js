/* Arayüz: kozmetik sonuç ekranı. */
/* ---------- Kozmetik modu ---------- */
var MODE="gida",PTYPE="",KDB=null,KINCI=null,KIDX=null,KLOAD=null;
(function(){var tu=depoMetin("tur");MODE=tu==="koz"||tu==="tem"?tu:"gida";PTYPE=depoMetin("ktip")||""})();
function loadK(){
  if(KIDX)return Promise.resolve(KIDX);
  if(KLOAD)return KLOAD;
  setSt("koz",t("koz.yukleniyor"));
  // INCI ad listesi de zorunlu: o olmadan koruyucular tanınmıyor, "bulunamadı" yanlış güvence veriyordu
  KLOAD=Promise.all([getJsonDene("data/kozmetik.json"),getJsonDene("data/kozmetik_inci.json"),sozlukYukle()]).then(function(a){
    KDB=a[0];KINCI=a[1];KIDX=buildKIndex(KDB,KINCI);if(typeof izleCiz==="function")setTimeout(izleCiz,0);   // kayıtlı kozmetik ürünler de denetlenir (js/arayuz_kayit.js)
    setSt("koz",t("koz.yuklendi",{n:KDB.entries.length,i:KINCI.items.length}),true);
    return KIDX;
  }).catch(function(e){KLOAD=null;setSt("koz",t("koz.yuklenemedi_st"));throw e});
  return KLOAD;
}
function setMode(m,save,tasi){
  if(m!==MODE&&$("metin").value.trim()&&typeof HMOD!=="undefined")HMOD=tasi?"tasi":"gor";   // yeniden analiz geçmişi bozmasın
  if(m!==MODE&&!tasi&&typeof fotoTemizle==="function"){var net=OKU.not;fotoTemizle();OKU.not=net&&!!$("metin").value.trim()}   // öneri kartıyla taşınan tarama aynı ürün, fotoğrafı kalır
  MODE=m;
  ["gida","koz","tem"].forEach(function(x){$("m-"+x).setAttribute("aria-checked",String(m===x))});
  $("ptype").hidden=m!=="koz";
  $("karsla").hidden=!KARS_AYAR.acik;
  if(save)depoYazMetin("tur",m);
  if(!DIL_KURULDU)return;   // dil dosyası inmedi: ham anahtar yazılmaz; açılış (js/arayuz_sayfa.js DIL_HAZIR) seçili türle yeniden çağırır
  $("camtxt").textContent=t("foto.kamera_"+(m==="koz"?"koz":m==="tem"?"tem":"gida"));
  if(typeof barkodBekleTur==="function")barkodBekleTur();   // bekleyen barkod kartı yenilemede seçilen türle gelir
  ST.textContent=STMSG[m]||t((m==="koz"?"koz":m==="tem"?"tem":"gida")+".yukleniyor");
  if($("metin").value.trim())run();   // liste yoksa kendisi ister; önceki türün sonucu yükleme boyunca kalmaz
  else if(m!=="gida")(m==="koz"?loadK():loadT()).catch(function(){});
}
$("m-gida").onclick=function(){setMode("gida",true)};
$("m-koz").onclick=function(){setMode("koz",true)};
$("m-tem").onclick=function(){setMode("tem",true)};
["gida","koz","tem"].forEach(function(x){$("m-"+x).disabled=false});   // ocr.html'de disabled: işleyici bağlanmadan dokunulan tür kaybolmasın (15_erken_tiklama 5)
document.querySelectorAll("#ptype button").forEach(function(b){
  b.onclick=function(){
    PTYPE=PTYPE===b.getAttribute("data-p")?"":b.getAttribute("data-p");
    document.querySelectorAll("#ptype button").forEach(function(x){x.setAttribute("aria-pressed",String(x.getAttribute("data-p")===PTYPE))});
    depoYazMetin("ktip",PTYPE);
    if(MODE==="koz"&&$("metin").value.trim())run();
  };
  b.setAttribute("aria-pressed",String(b.getAttribute("data-p")===PTYPE));
});
function suggestCard(){
  var d=el("div","res suggest");d.appendChild(el("div","t",t("koz.oneri.baslik")));
  d.appendChild(el("div","ln",t("koz.oneri.metin")));
  var b=el("button",null,t("koz.oneri.dugme"));b.type="button";b.onclick=function(){setMode("koz",true,true);window.scrollTo(0,0)};d.appendChild(b);
  return d;
}
var KCLS={red:"r",orange:"o",yellow:"y",info:"g n"},KLBL={red:"koz.seviye.red",orange:"risk.uyari",yellow:"risk.dikkat",info:"risk.yok"};   // çeviri anahtarları
function kChips(r){
  var out=[],seen={},F=KIDX.flags;
  r.reg.forEach(function(e){e.flags.forEach(function(f){if(!seen[f]&&f!=="cmr_ban"){seen[f]=1;out.push(veriS(F[f]||f,"k.bayrak."+f))}})});
  r.iflags.forEach(function(f){if(!seen[f]){seen[f]=1;out.push(veriS(F[f]||f,"k.bayrak."+f))}});
  if(r.nano&&!seen.nano)out.push(t("koz.nano"));
  (r.k3||[]).forEach(function(w){var L=KIDX.watchLists[w.list],c=L?L.chip:w.list;if(L&&L.kind==="comedo"&&PTYPE==="rinse")return;if(!seen["k3:"+c]){seen["k3:"+c]=1;out.push(veriS(c,"k.liste."+w.list+".cip"))}});
  return out;
}
/* K3 tarih ifadesi: "2027-01-01" -> "1 Ocak 2027 tarihinden itibaren yasak" / "...beri yasak"; "2019" -> "Listeye giriş: 2019" (tarih dile göre Intl ile) */
function k3When(w,kind){
  var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(w.date||"");
  var ym=/^(\d{4})-(\d{2})$/.exec(w.date||"");
  if(ym)return t("koz.k3.tarih",{d:dilTarih(new Date(+ym[1],+ym[2]-1,1).getTime(),"ayyil")});
  if(!m)return w.date?t("koz.k3.giris",{d:w.date}):"";
  var d=dilTarih(new Date(+m[1],+m[2]-1,+m[3]).getTime(),"gun"),today=new Date().toISOString().slice(0,10);
  if(kind!=="ban")return t("koz.k3.tarih",{d:d});
  return w.date>today?t("koz.k3.yasak_olacak",{d:d}):t("koz.k3.yasak_beri",{d:d});
}
/* Kozmetik ansiklopedisine bağlantı: INCI adı ansiklopedide varsa (KIDX.ans, kimlik INCI) bağlantı, yoksa null. Metin temizliktekiyle aynı. */
function kAnsBag(name,cls,txt){
  var id=KIDX.ans[name];if(!id)return null;
  var a=el("a",cls,txt);a.href="ansiklopedi.html?id="+encodeURIComponent(id);return a;
}
function kDuzey(r){return t(r.level==="red"&&!r.reg.some(function(e){return e.annex==="II"})?"koz.seviye.kanserojen":KLBL[r.level])}   // kartta ve özet çipinde aynı düzey sözcüğü
function kCard(r){
  var d=el("div","res "+KCLS[r.level]),top=el("div","hd");
  top.appendChild(el("div","t",r.name));
  var b=el("button","info","i");b.type="button";b.setAttribute("aria-label",t("ortak.hakkinda",{ad:r.name}));b.setAttribute("aria-expanded","false");
  top.appendChild(b);d.appendChild(top);
  d.appendChild(el("div","how",kDuzey(r)+" · "+(r.how==="benzer"?t("ortak.benzer",{l:r.raw}):t("ortak.isimle"))+(r.may?t("ortak.icerebilir_bolum"):"")));
  kChips(r).forEach(function(c){d.appendChild(el("span","chip",c))});
  r.notes.forEach(function(n){d.appendChild(el("div","ln",kNot(n)))});
  var pn=el("div","ipanel");pn.hidden=true;
  // txt: düz metin ya da veriMetin sonucu ({s, cevrilmedi}); çevrilmemiş veri metnine işaret eklenir
  function line(lbl,txt){if(!txt||typeof txt==="object"&&!txt.s)return;var p=el("div","ln");p.appendChild(el("b",null,lbl+" "));p.appendChild(document.createTextNode(typeof txt==="object"?txt.s:txt));pn.appendChild(typeof txt==="object"?vIsaret(p,txt):p)}
  line(t("koz.kart.islevi"),r.funcs.map(kIslevAd).join(", "));
  var seen={};
  r.reg.forEach(function(e){
    if(seen[e.id])return;seen[e.id]=1;
    if(r.reg.length>1)pn.appendChild(el("div","ih",t("koz.kart.ek",{ek:e.annex})+(e.ref&&e.ref!=="?"?t("koz.kart.giris",{n:e.ref}):"")));
    line(t("koz.kart.degerlendirme"),kGerekceMetin(e));
    line(t("koz.kart.not"),veriMetin(e.note_tr,"k."+e.id+".not"));
    (e.updates||[]).forEach(function(u,i){line(t("koz.kart.degisiklik",{r:u.regulation+(u.applies_from?", "+u.applies_from:"")}),veriMetin(u.note_tr,"k."+e.id+".degisiklik."+i))});
    var cond=[e.product_type&&t("koz.kart.urun_tipi",{l:e.product_type}),e.max&&t("koz.kart.ust_sinir",{l:e.max}),e.conditions_en].filter(Boolean).join(" · ");
    if(cond)pn.appendChild(el("div","how",t("koz.kart.ab_kosulu",{l:cond})));
    pn.appendChild(el("div","how",t("koz.kart.kaynak",{r:e.regulation||"(EC) 1223/2009"})+(e.applies_from?t("koz.kart.uygulama",{d:e.applies_from}):"")));
    var trs=[e.tr].concat((e.updates||[]).map(function(u){return u.tr})).filter(Boolean)[0];   // AB değişikliğinin Türkiye'deki durumu
    if(trs&&KIDX.trText[trs]&&ulkeOz("kozmetik_durum"))pn.appendChild(vEl("div","how",KIDX.trText[trs],"k.tr_durum."+trs));   // Türkiye'deki durum (ülke katmanı)
    if(e.needs_review)pn.appendChild(el("div","how",t("koz.kart.kayit_dogrulanmadi")));
  });
  r.iflags.forEach(function(f){line(t("koz.kart.degerlendirme"),veriMetin(KIDX.flagReasons[f],"k.bayrak_neden."+f))});
  if(r.k3&&r.k3.length){
    pn.appendChild(el("div","ih",t("koz.kart.diger_listeler")));
    r.k3.forEach(function(w){
      var L=KIDX.watchLists[w.list]||{label:w.list,text:""},lt=veriMetin(L.text,"k.liste."+w.list+".metin"),wn=w.note_tr?veriMetin(w.note_tr,"k.izle."+w.list+"."+(w.inci||[])[0]):null;
      line(veriS(L.label,"k.liste."+w.list+".ad")+":",{s:lt.s+(wn?" "+wn.s:""),cevrilmedi:lt.cevrilmedi||!!(wn&&wn.cevrilmedi),kod:DIL_KAYNAK});
      var src=el("div","how",[k3When(w,L.kind),veriS(w.basis||"",null)].filter(Boolean).join(" · ")+" · ");
      if(w.source){var a=el("a",null,t("ortak.kaynak_bag"));a.href=w.source;a.target="_blank";a.rel="noopener";src.appendChild(a)}
      pn.appendChild(src);
      if(w.needs_review)pn.appendChild(el("div","how",t("koz.kart.bilgi_dogrulanmadi")));
    });
  }
  var ab=kAnsBag(r.name,"ans",t("tem.ansiklopedi"));if(ab)pn.appendChild(ab);
  d.appendChild(pn);
  b.onclick=function(){pn.hidden=!pn.hidden;b.setAttribute("aria-expanded",pn.hidden?"false":"true");b.classList.toggle("on",!pn.hidden)};
  return d;
}
function kSummaryCard(S){
  var d=el("div","res sumbox");d.appendChild(el("div","t",t("ortak.ozet")));
  function row(label,val,cls){ozetSatir(d,label,val,cls)}
  function lst(a){return a.length?t("ortak.say_liste",{n:a.length,l:a.join(", ")}):t("ortak.bulunamadi")}
  row(t("koz.ozet.bilesen"),t("koz.ozet.tanindi",{f:S.found,n:S.total})+(S.unknown.length?t("koz.ozet.taninmadi",{n:S.unknown.length}):""));
  // Nitelikler: [ad, maddeler, düzey, boşken de yazılır mı]. Aynı madde birden çok nitelikteyse adı bir kez yazılır, nitelikleri tek satırda birleşir
  // (UX-04, 23.12.2026: BUTYLPHENYL METHYLPROPIONAL üç satırda yineleniyordu); satırın düzeyi niteliklerinin en ağırı,
  // düzeyi farklı maddeler ayrı satırdadır. Sayı yalnız niteliğin bütün maddeleri o satırdaysa yazılır ("Koruyucu 1" toplam sanılmasın).
  var N=[["koz.seviye.red",S.euBan,"r",1],["koz.ozet.kanserojen",S.carc,"r"],["koz.ozet.uyari_dikkat",S.orange.concat(S.yellow),function(ad){return S.orange.indexOf(ad)>-1?"o":"y"},1],["koz.ozet.koku",S.fragrance,"",1],["koz.ozet.koruyucu",S.preservative,"",1],
    ["koz.ozet.formaldehit",S.formaldehyde,"y"],["koz.ozet.pfas",S.pfas,"o"],["koz.ozet.baska_ulke",S.ban,"o"],["koz.ozet.endokrin",S.ed,"y"],["koz.ozet.komedo",PTYPE!=="rinse"?S.comedo:[],""]];
  var AG=["","y","o","r"],G={},sira=[];
  N.forEach(function(x){x[1].forEach(function(ad){if(sira.indexOf(ad)<0)sira.push(ad)})});
  sira.forEach(function(ad){
    var ix=[],ag=0;N.forEach(function(x,i){if(x[1].indexOf(ad)>-1){ix.push(i);ag=Math.max(ag,AG.indexOf(typeof x[2]==="function"?x[2](ad):x[2]))}});
    var k="n"+ix.join(",")+"|"+ag,g=G[k]=G[k]||{ix:ix,ag:ag,l:[]};g.l.push(ad);
  });
  N.forEach(function(x,i){
    if(!x[1].length&&x[3])row(t(x[0]),lst([]),"");
    Object.keys(G).map(function(k){return G[k]}).filter(function(g){return g.ix[0]===i}).sort(function(a,b){return b.ag-a.ag}).forEach(function(g){
      var tam=g.ix.every(function(j){return N[j][1].every(function(ad){return g.l.indexOf(ad)>-1})});
      row(g.ix.map(function(j){return t(N[j][0])}).join(" · "),tam?lst(g.l):g.l.join(", "),AG[g.ag])});
    if(x[0]==="koz.ozet.koku")row(t("koz.ozet.parfum"),S.parfum?t("koz.ozet.parfum_var"):t("koz.ozet.yazmiyor"));
  });
  if(S.fuzzy.length)d.appendChild(el("div","how",t("koz.ozet.benzer")));
  return d;
}
function kProfileCards(S,res,metin){return profilKartKoz(S,res,metin==null?$("metin").value:metin,PROF,PTYPE).map(kartEl)}
/* Gözenek tıkayıcılık (komedojenite) bilgi notu: skor yok, renk yok; ayrıntı (i) düğmesinde. Durulanan üründe gösterilmez. */
function comedoCard(res){
  var L=KIDX.watchLists.komedo||{text:""},hits=[];
  res.forEach(function(r){if(!r.found||r.may)return;(r.k3||[]).forEach(function(w){if(w.list==="komedo")hits.push({r:r,w:w})})});
  var d=el("div","res u"),top=el("div","hd");
  top.appendChild(el("div","t",t("koz.komedo.baslik")));
  var b=el("button","info","i");b.type="button";b.setAttribute("aria-label",t("koz.komedo.hakkinda"));b.setAttribute("aria-expanded","false");
  top.appendChild(b);d.appendChild(top);
  d.appendChild(el("div","ln",hits.map(function(h){return h.r.name}).filter(function(x,i,a){return a.indexOf(x)===i}).join(", ")));
  d.appendChild(el("div","how",t("koz.komedo.bilgi")));
  var pn=el("div","ipanel");pn.hidden=true;
  pn.appendChild(vEl("div","ln",L.text,"k.liste.komedo.metin"));
  hits.forEach(function(h){var rn=veriMetin(h.w.note_tr||"","k.izle.komedo."+(h.w.inci||[])[0]),p=el("div","ln");p.appendChild(el("b",null,h.r.name+": "));p.appendChild(document.createTextNode(rn.s));pn.appendChild(vIsaret(p,rn))});
  pn.appendChild(el("div","how",t("koz.komedo.not")));
  var src=el("div","how",t("koz.komedo.kaynak"));
  var a=el("a",null,t("koz.komedo.makale"));a.href="https://library.scconline.org/v040n06/13";a.target="_blank";a.rel="noopener";src.appendChild(a);pn.appendChild(src);
  d.appendChild(pn);
  b.onclick=function(){pn.hidden=!pn.hidden;b.setAttribute("aria-expanded",pn.hidden?"false":"true");b.classList.toggle("on",!pn.hidden)};
  return d;
}
function renderK(res){
  var box=$("sonuc");box.textContent="";
  if(!res.length){ortakBosSonuc(box,t("koz.liste_yok"),"koz");return}
  var S=summarizeK(res,KIDX);
  if(S.cancer.length){
    var cd=el("div","res prof r"),hd=el("div","hd"),b=el("button","info sm","i");b.type="button";b.setAttribute("aria-label",t("kanser.hakkinda"));b.setAttribute("aria-expanded","false");
    hd.appendChild(el("div","t",t("kanser.baslik")));hd.appendChild(b);cd.appendChild(hd);
    cd.appendChild(el("div","ln",S.cancer.join(", ")));
    var ipan=el("div","ipanel");ipan.hidden=true;
    ipan.appendChild(el("div","how",t("kanser.koz_not")));
    cd.appendChild(ipan);b.onclick=function(){ipan.hidden=!ipan.hidden;b.setAttribute("aria-expanded",ipan.hidden?"false":"true");b.classList.toggle("on",!ipan.hidden)};
    box.appendChild(cd);
  }
  box.insertBefore(ozetKart("koz",res.filter(function(r){return r.found}).map(function(r){return CMP_KRANK[r.level]||0})),box.firstChild);
  kProfileCards(S,res).forEach(function(c){box.appendChild(c)});
  if(S.comedo.length&&PTYPE!=="rinse")box.appendChild(comedoCard(res));
  comboSection(box,findCombos(COMBO,"koz",comboItemsK(res)));
  var W=res.filter(function(r){return r.found&&r.rank>0}).sort(function(a,b){return b.rank-a.rank||a.pos-b.pos});
  if(W.length){box.appendChild(el("h2",null,t("koz.dikkat_baslik")));ozetCipler(box,W.map(function(r){var k=kCard(r);box.appendChild(k);return {kart:k,dz:kDuzey(r),c:CLS[CMP_KRANK[r.level]||0],k:CMP_KRANK[r.level]||0,bz:r.how==="benzer",ib:r.may}}).filter(function(x){return x.k>1}))}   // seviye adı her kartın durum satırında (AB'de yasak / Uyarı / Dikkat)
  box.appendChild(kSummaryCard(S));   // satır satır özet riskli maddelerin arkasında (UX-04)
  var tb=secBox(box,t("koz.tum"),res.length);
  var ol=el("ol","klist");
  res.forEach(function(r){
    var li=el("li");
    if(!r.found){li.appendChild(document.createTextNode(r.raw+" "));li.appendChild(el("span","fn",t("koz.taninmadi")));ol.appendChild(li);return}
    var b=el("b",null,r.name);li.appendChild(b);
    if(r.funcs.length)li.appendChild(el("span","fn"," · "+r.funcs.map(kIslevAd).join(", ")));
    if(r.how==="benzer")li.appendChild(el("span","fn",t("koz.okunan",{l:r.raw})));
    else if(norm(r.raw).indexOf(norm(r.name))<0)li.appendChild(el("span","fn",t("koz.etikette",{l:r.raw})));
    if(r.may)li.appendChild(el("span","fn",t("koz.icerebilir")));
    var al=kAnsBag(r.name,"ansl",t("tem.ansiklopedi_kisa"));if(al){li.appendChild(el("span","fn"," · "));li.appendChild(al)}
    kChips(r).forEach(function(c){li.appendChild(el("span","chip",c))});
    ol.appendChild(li);
  });
  tb.appendChild(ol);
  if(res.extra&&res.extra.length){
    var dx=el("details","gz");dx.appendChild(el("summary",null,t("koz.disinda",{n:res.extra.length})));
    var ul=el("ul");res.extra.forEach(function(x){ul.appendChild(el("li",null,x))});dx.appendChild(ul);
    dx.appendChild(el("div","how",t("koz.disinda_not")));
    tb.appendChild(dx);
  }
  if(S.parfum)box.appendChild(el("div","ln nt",t("koz.parfum_not")));
  box.appendChild(el("div","how it",t("koz.alt_not",{tr:ulkeOz("kozmetik_uyum")?t(ulkeOz("kozmetik_uyum")):""})));
  box.appendChild(yontemBag());
  payBar(box,{mode:"koz",res:res,S:S});
  if(!S.found){var rb=box.querySelector(".resbar");box.insertBefore(ortakOkunanDugme(),rb?rb.nextSibling:box.firstChild)}   // hiçbir bileşen tanınmadı (bozma turu B3)
}
