/* Arayüz: Umi Premium (18.12.2026, kullanıcı isteği). Klasik betik; magaza.js'ten sonra, arayuz_profil.js'ten önce (PROF yüklenirken
   seçili aile üyesi yalnız Premium açıkken geçerli: premiumMi). Kurallar js/premium.js'te (saf mantık).
   - premiumKapi(oz, tur, devam): Premium'da hep devam; değilse o türün günlük hakkı varsa bir hak düşer ve devam(kalan), yoksa satın alma ekranı.
   - premiumAc(neden, ret): satın alma ekranı (alt sayfa, başlık "Umi Premium").
   - premiumKutusu(): Profilim'in üstündeki Premium satırı.
   İlke (CLAUDE.md, D-01): tarama ve bütün uyarılar ücretsiz; bu dosya yalnız karşılaştırma, geçmiş görme ve aile profillerini kilitler. */
function premiumDurum(){return depoJson("premium",null)}
function premiumMi(){return premiumAcik(premiumDurum(),Date.now())}
/* Premium değişince (satın alma, geri yükleme, bitiş) Profilim yeniden çizilir */
function premiumDegisti(){
  var k=document.querySelector(".premkutu");if(k&&k.parentNode)k.parentNode.replaceChild(premiumKutusu(),k);
  if(typeof aileDegisti==="function")aileDegisti();
  premiumIzle();
  // Onay bekleyen alım (Ask to Buy) sonradan onaylanınca hak olayla gelir: açık satın alma ekranı kapanır, teşekkür gösterilir
  var sh=$("sheet");if(premiumMi()&&sh&&!sh.hidden&&sh.querySelector(".prem")){closeSheet();premiumTesekkur()}
  // Açık karşılaştırma da yeni profile göre yeniden çizilir; showCompare hak düşürmez (yeniden sınama N2)
  var ks=$("kars");if(ks&&!ks.hidden&&typeof CMP_IDS!=="undefined"&&CMP_IDS&&CMP_IDS.length===2&&typeof showCompare==="function")showCompare(CMP_IDS[0],CMP_IDS[1]);
  // Profilim yeniden çizilince satın alma ekranının dönüş düğmesi DOM'dan çıkar; odak sayfada kalsın (bozma turu 19.12 D1). Odak bir yerdeyse dokunulmaz
  var a=document.activeElement;if((!a||a===document.body)&&typeof aileOdak==="function")aileOdak();
}
/* Süre dolunca olay yok (premiumMi her çağrıda yeniden hesaplanır): bitiş anına zamanlayıcı kurulur, sekme geri gelince de bakılır.
   Değişince premiumDegisti: kullanılan profil Ben'e döner, Profilim ve sonuç yenilenir (bozma turu 19.12.2026 O1, O2: sayfa açıkken
   biten Premium'da ekran ve karşılaştırma eski üyeye göre kalıyordu). */
var PREM_SON=null,PREM_ZAM=null;
function premiumIzle(){
  PREM_SON=premiumMi();clearTimeout(PREM_ZAM);
  var d=premiumDurum();
  if(PREM_SON&&d&&typeof d.bitis==="number"&&d.plan!=="omur")PREM_ZAM=setTimeout(premiumBak,Math.min(2147483647,Math.max(0,d.bitis-Date.now()+50)));
}
function premiumBak(){if(premiumMi()!==PREM_SON)premiumDegisti();else premiumIzle()}
document.addEventListener("visibilitychange",function(){if(!document.hidden)premiumBak()});
window.addEventListener("focus",premiumBak);
premiumIzle();
function premiumKapi(oz,tur,devam,ret){
  if(premiumMi()){devam(null);return}
  var r=hakKullan(depoJson("hak",null),oz,tur,Date.now());
  if(!r.izin){premiumAc(oz,ret);return}
  depoYaz("hak",r.kayit);devam(r.kalan);
}
var PREM_IC={
  aile:'<circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9.5" r="2.4"/><path d="M3 20c0-3.6 2.8-5.6 6-5.6s6 2 6 5.6M15 14.8c3 0 5.5 1.6 5.5 4.6"/>',
  kars:'<path d="M7 4 3 8l4 4M3 8h13M17 12l4 4-4 4M21 16H8"/>',
  gecmis:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  kalkan:'<path d="M12 3l7 3v5c0 4.5-3 8.3-7 9.5C8 19.3 5 15.5 5 11V6z"/>'
};
function premIc(k){var s=el("span","premic");s.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+PREM_IC[k]+'</svg>';return s}
/* Satın alma ekranı. neden: "kars" | "gecmis" | "aile" | null (hak dolduğunda hangi hakkın dolduğu yazılır) */
function premiumAc(neden,ret){
  var b=el("div","prem");
  b.appendChild(el("p","premalt",t("prem.alt")));
  if(neden==="kars"||neden==="gecmis"){var n=el("p","premneden",t("prem.doldu_"+neden,{n:PREMIUM_AYAR.gunlukHak}));b.appendChild(n)}
  var ul=el("ul","premlist");
  [["aile","prem.oz.aile"],["kars","prem.oz.kars"],["gecmis","prem.oz.gecmis"]].forEach(function(x){
    var li=el("li");li.appendChild(premIc(x[0]));li.appendChild(el("span",null,t(x[1],{n:PREMIUM_AYAR.aileEnFazla})));ul.appendChild(li)});
  b.appendChild(ul);
  var hep=el("p","premhep");hep.appendChild(premIc("kalkan"));hep.appendChild(el("span",null,t("prem.hep_ucretsiz")));b.appendChild(hep);
  // Planlar: radyo grubu; varsayılan Yıllık
  var grp=el("div","premplan");grp.setAttribute("role","radiogroup");grp.setAttribute("aria-label",t("prem.plan_aria"));b.appendChild(grp);
  var secili="yillik",teklif=null,kurucu=el("p","premkurucu");kurucu.hidden=true;
  var btns={};
  ["aylik","yillik","omur"].forEach(function(p){
    var r=el("button","premp");r.type="button";r.setAttribute("role","radio");r.setAttribute("data-plan",p);
    var ad=el("span","premad",t("prem.plan."+p)),fy=el("span","premfy"),ek=el("span","premek",p==="yillik"?t("prem.plan.yillik_ek"):p==="omur"?t("prem.plan.omur_ek"):t("prem.plan.aylik_ek"));
    r.appendChild(ad);r.appendChild(ek);r.appendChild(fy);r._fy=fy;
    r.onclick=function(){secili=p;ciz()};
    r.onkeydown=function(e){var s=["aylik","yillik","omur"],i=s.indexOf(secili);if(e.key==="ArrowRight"||e.key==="ArrowDown"){i=(i+1)%3}else if(e.key==="ArrowLeft"||e.key==="ArrowUp"){i=(i+2)%3}else return;e.preventDefault();secili=s[i];ciz();btns[secili].focus()};
    btns[p]=r;grp.appendChild(r);
  });
  b.appendChild(kurucu);
  var magazaYok=!magazaVar();
  var not=el("p","premnot",magazaYok?t("prem.web"):"");not.hidden=!magazaYok;b.appendChild(not);
  /* Birincil düğme, seçili planın fiyatı ve hata satırı alt sayfanın altına yapışık: küçük ekranda ve büyük yazıda da kaydırmadan görünür
     (bozma turu Y2, gözlem 0071/0089). Fiyatlar gelene kadar düğme kapalı (bozma turu O3). */
  var cta=el("div","premcta");b.appendChild(cta);
  var dur=el("p","premdur");dur.setAttribute("role","status");cta.appendChild(dur);
  var dv=el("button","premal",t("prem.devam"));dv.type="button";dv.disabled=true;cta.appendChild(dv);
  var gy=el("button","alt premgy",t("prem.geri_yukle"));gy.type="button";gy.disabled=magazaYok;b.appendChild(gy);
  b.appendChild(el("p","premkos",t(androidUygulama()?"prem.kosul_android":"prem.kosul")));
  var yb=el("div","premyasal");yb.appendChild(androidUygulama()?disBag("premlink","prem.eula_android","https://play.google.com/about/play-terms/"):disBag("premlink","prem.eula","https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"));
  yb.appendChild(disBag("premlink","gizlilik.politika",UMI_SAYFA.gizlilik));b.appendChild(yb);   // abonelik satan ekranda koşullar ve gizlilik birlikte (denetim IOS-02)
  function ciz(){
    Object.keys(btns).forEach(function(p){var r=btns[p],on=p===secili;r.setAttribute("aria-checked",on?"true":"false");r.tabIndex=on?0:-1;r.classList.toggle("on",on);
      var o=teklif&&teklif[p];r._fy.textContent=o&&o.fiyat?o.fiyat:""});
    var s=teklif&&teklif[secili];dv.textContent=t("prem.devam")+(s&&s.fiyat?" · "+s.fiyat:"");
    dv.disabled=magazaYok||!s||isl||bekle;gy.disabled=magazaYok||isl;
  }
  /* Bir mağaza işlemi sürerken ikincisi başlamaz (satın alma ile geri yükleme aynı anda koşmaz); onay bekleyen alımdan sonra Devam et
     kapalı kalır, ikinci dokunuş ebeveyne ikinci istek göndermez (bozma turu 25.12 B2) */
  var isl=false,bekle=false;
  function kurucuCiz(n){
    var kal=n==null?null:kurucuKalan(n);
    kurucu.hidden=kal==null;kurucu.textContent=kal==null?"":t("prem.kurucu",{n:kal});
    return n==null?PREMIUM_AYAR.kurucuKademe.length+1:kurucuKademe(n);
  }
  ciz();
  if(!magazaYok)kurucuYenile().then(function(n){var kd=kurucuCiz(n);return magazaTeklifler(kd)}).then(function(o){teklif=o;ciz();if(!o)dur.textContent=t("prem.fiyat_yok")})
    .catch(function(){dur.textContent=t("prem.fiyat_yok")});
  dv.onclick=function(){
    if(dv.disabled||isl)return;var o=teklif&&teklif[secili];isl=true;ciz();dur.textContent="";
    // "bekliyor": Ebeveyn onayı; onay gelince mağaza olayı Premium'u kendiliğinden açar (js/magaza.js magazaDinle). "iptal": mesaj yok
    magazaAl(secili,o).then(function(s){isl=false;if(s==="bekliyor")bekle=true;ciz();
      if(s==="tamam"){closeSheet();premiumTesekkur()}else if(s==="bekliyor")dur.textContent=t("prem.bekliyor");else if(s==="saat")dur.textContent=t("prem.saat")})
      .catch(function(){isl=false;ciz();dur.textContent=t("prem.hata")});
  };
  gy.onclick=function(){
    if(gy.disabled||isl)return;isl=true;ciz();dur.textContent="";
    magazaGeriYukle().then(function(s){isl=false;ciz();if(s==="tamam"){closeSheet();premiumTesekkur()}else if(s==="bulunamadi")dur.textContent=t("prem.geri_yok")})
      .catch(function(){isl=false;ciz();dur.textContent=t("prem.geri_hata")});
  };
  openSheet("Umi Premium",null,b,ret||document.activeElement,"premsheet");
}
/* Teşekkür Profilim'deki Premium kutusuna da yazılır: Profilim açıkken #st gizlidir (css/ocr.css mode-profil), ileti görünmüyordu
   (kabul testi magaza_storekit K3, 25.12.2026). Boş canlı bölge önce eklenir, metin sonraki karede: ekran okuyucu duyar. */
function premiumTesekkur(){
  if(typeof ST!=="undefined"&&ST)ST.textContent=t("prem.acildi");
  var k=document.querySelector(".premkutu.acik .premkt");if(!k)return;
  var s=k.querySelector(".premtes");if(!s){s=el("span","premtes");s.setAttribute("role","status");k.appendChild(s)}
  setTimeout(function(){s.textContent=t("prem.acildi")},30);
}
/* Profilim'in üstündeki satır: Premium değilken "Umi Premium" düğmesi (satın alma ekranı), açıkken "Premium açık" + plan */
function premiumKutusu(){
  var k=el("div","premkutu");
  if(premiumMi()){
    var d=premiumDurum()||{};k.classList.add("acik");k.appendChild(premIc("kalkan"));
    var tx=el("div","premkt");tx.appendChild(el("b",null,t("prem.acik")));
    tx.appendChild(el("span","mut",d.plan==="omur"?t("prem.plan.omur"):t(d.yenile===false?"prem.bitis_son":"prem.bitis",{plan:t("prem.plan."+(d.plan||"yillik")),tarih:dilTarih(d.bitis,"gun")})));
    k.appendChild(tx);
  }else{
    var b=el("button","premac");b.type="button";b.appendChild(premIc("kalkan"));
    var tb=el("span","premkt");tb.appendChild(el("b",null,"Umi Premium"));tb.appendChild(el("span",null,t("prem.kisa")));b.appendChild(tb);
    var ok=el("span","ok","›");ok.setAttribute("aria-hidden","true");b.appendChild(ok);
    b.onclick=function(){premiumAc(null,b)};k.appendChild(b);
  }
  return k;
}
/* Karşılaştırma ve geçmiş ekranında kalan ücretsiz hak satırı (Premium'da yazılmaz) */
function premiumKalanSatir(oz,kalan){
  if(kalan==null)return null;
  var p=el("p","premkalan");p.appendChild(el("span",null,t("prem.kalan_"+oz,{n:kalan})+" "));
  var a=el("button","alt premkalanb",t("prem.kisa_dugme"));a.type="button";a.onclick=function(){premiumAc(null,a)};p.appendChild(a);
  return p;
}
/* Açılışta: uygulamada mağazadan yenile */
if(typeof DIL_HAZIR!=="undefined")DIL_HAZIR.then(function(){magazaYenile()});
