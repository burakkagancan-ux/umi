/* Arayüz: gizlilik dostu ölçüm (A-03). Açılışta günde bir "açan cihaz" (ilk açılışta "yeni", 7–13 ve 30–59. günde bir kez "geri dönen"),
   her yeni taramada tür ve kaynağı (fotoğraf, barkod, barkod bulunamadı) sayılır; paylaşım ayrı sayaçta (js/arayuz_paylas.js payCount).
   Saf mantık js/olcum.js. Gönderilen yalnızca olayın adı, geri dönüşte ilk kullanım günü, beklenmedik hatada türü ve dosya:satır; kimlik, ürün, metin, barkod gitmez.
   Profilim › Ayarlar'dan kapatılır; tarayıcıda Global Privacy Control ya da Do Not Track açıksa hiç gönderilmez ve cihaza da yazılmaz.
   iOS uygulamasında aynı olaylar, kullanıcı ayrıca izin verdiyse Firebase Analytics'e de gider (js/uygulama_olcum.js faOlay; bu ayardan
   bağımsız, kendi izni var: faAyarKutusu). Tarayıcıda yok. */
function faGonder(ad,p){if(typeof faOlay==="function")faOlay(ad,p)}
var FA_KAYNAK={f:"foto",b:"barkod",y:"barkod_yok"},FA_YOL={b:"barkod",c:"cihaz",g:"google"};
function olcumTarayiciKapali(){try{return navigator.globalPrivacyControl===true||navigator.doNotTrack==="1"}catch(e){return false}}
function olcumAcik(){return !!OCR_URL&&!olcumTarayiciKapali()&&!depoJson("olcum",{}).kapali}
function olcumGonder(ol){
  if(!olcumAcik())return;
  var u=OCR_URL.replace(/\/$/,"")+OLCUM_AYAR.yol+"?"+olcumSorgu(ol);
  try{if(navigator.sendBeacon&&navigator.sendBeacon(u))return}catch(e){}
  try{fetch(u,{method:"POST",mode:"no-cors",keepalive:true}).catch(function(){})}catch(e){}
}
/* Açılışta bir kez (js/arayuz_sayfa.js). Durum yazılamazsa (gizli sekme, depo kapalı) hiçbir şey sayılmaz: her açılış "yeni" görünmesin. */
function olcumAc(){
  if(!olcumAcik())return;
  var eski=depoDizi("taramalar").length>0||depoDizi("kayitli").length>0||depoMetin("profil")!=null;
  var r=olcumAcilis(depoJson("olcum",null),Date.now(),eski);
  if(depoYaz("olcum",r.durum))r.olaylar.forEach(olcumGonder);
}
/* Yeni tarama: k "f" fotoğraf, "b" barkodla bulunan, "y" barkodla bulunamayan; m tür (gida/koz/tem) */
function olcumTarama(k,m){olcumGonder(olcumTaramaOlay(k,m));faGonder("tarama",m&&k!=="y"?{tur:m,kaynak:FA_KAYNAK[k]}:{kaynak:FA_KAYNAK[k]})}
/* C-21 okutmadan sonuca süre (okuma.md §4): k "b" barkod, "c" cihaz içi okuma, "g" Google okuması; t0 okutma anı (Date.now). Yalnız kova gider. */
function olcumSure(k,t0){var ol=typeof t0==="number"?olcumSureOlay(k,Date.now()-t0):null;if(ol){olcumGonder(ol);faGonder("okuma_suresi",{yol:FA_YOL[k],kova:ol.z})}}
/* C-20 ülke ayrımlı barkod (okuma.md §3): barkod araması sonuçlandı; ülke uygulamadaki ülke ayarından (IP değil), barkod numarası gitmez */
function olcumBarkodUlke(bulundu){var ol=olcumUlkeOlay(typeof ulke==="function"?ulke():"",bulundu);olcumGonder(ol);faGonder("barkod_sonuc",{ulke:ol.u,bulundu:bulundu?"evet":"hayir"})}
/* Beklenmedik hatalar (ONYUZ-10): yakalanmayan hata ve söz reddi, yalnız türü ve dosya:satır (js/olcum.js olcumHataOlay). Aynı ayara (Anonim
   Kullanım Sayımı) bağlıdır; aynı hata sayfa açılışında bir kez gider. Başka kökenin betiği (tarayıcı eklentisi) sayılmaz. Google'a gitmez.
   Yalnız bu sayfada (ocr.html): Ansiklopedi ve Yöntem ölçüm betiğini yüklemez. */
var HATA_GIDEN={};
function hataBildir(tur,adres,satir){
  try{
    var kok=location.protocol+"//"+location.host+"/",ol;
    if(String(adres||"").indexOf(kok)!==0)return;
    ol=olcumHataOlay(tur,adres,satir);if(!ol)return;
    var k=ol.h+":"+ol.y;if(HATA_GIDEN[k]||Object.keys(HATA_GIDEN).length>=OLCUM_AYAR.hataSayfa)return;
    HATA_GIDEN[k]=1;olcumGonder(ol);
  }catch(e){}   // bildirim hiçbir zaman yeni hata doğurmaz
}
window.addEventListener("error",function(e){if(e&&e.filename)hataBildir(e.error&&e.error.name,e.filename,e.lineno)});
window.addEventListener("unhandledrejection",function(e){
  try{var r=e&&e.reason,y=r&&olcumYigin(r.stack,location.protocol+"//"+location.host+"/");if(y)hataBildir(r.name,y[0],y[1])}catch(x){}
});
/* Profilim › Ayarlar: açık/kapalı seçici; açıklama (i) düğmesinin arkasında (barkodAyarKutusu ile aynı görünüm) */
function olcumAyarKutusu(){
  var d=el("div","pbark"),hd=el("div","pt",t("olcum.ayar_baslik"));d.appendChild(hd);
  var ib=el("button","info sm","i");ib.type="button";ib.setAttribute("aria-label",t("ortak.hakkinda",{ad:t("olcum.ayar_baslik")}));
  ib.onclick=function(){openSheet(t("olcum.ayar_baslik"),null,el("p",null,t("olcum.ayar_metin")),ib)};hd.appendChild(ib);
  var s=document.createElement("select");s.id="olcumsec";s.setAttribute("aria-label",t("olcum.ayar_baslik"));
  [["acik",t("olcum.ayar_acik")],["kapali",t("olcum.ayar_kapali")]].forEach(function(o){var op=document.createElement("option");op.value=o[0];op.textContent=o[1];s.appendChild(op)});
  s.value=depoJson("olcum",{}).kapali?"kapali":"acik";
  s.onchange=function(){var dr=depoJson("olcum",{});if(!dr||typeof dr!=="object"||Array.isArray(dr))dr={};if(s.value==="kapali")dr.kapali=true;else delete dr.kapali;depoYaz("olcum",dr)};
  d.appendChild(s);return d;
}
/* iOS uygulamasında Google Analytics izni (js/uygulama_olcum.js): ilk açılışta verilen yanıtı gösterir ve değiştirir. Tarayıcıda yok. */
function faAyarKutusu(){
  var d=el("div","pbark"),ad=t("fa.ayar_baslik"),hd=el("div","pt",ad);d.appendChild(hd);
  var ib=el("button","info sm","i");ib.type="button";ib.setAttribute("aria-label",t("ortak.hakkinda",{ad:ad}));
  ib.onclick=function(){openSheet(ad,null,el("p",null,t("fa.ayar_metin")),ib)};hd.appendChild(ib);
  var s=document.createElement("select");s.id="fasec";s.setAttribute("aria-label",ad);
  [["acik",t("olcum.ayar_acik")],["kapali",t("olcum.ayar_kapali")]].forEach(function(o){var op=document.createElement("option");op.value=o[0];op.textContent=o[1];s.appendChild(op)});
  s.value=faAcik()?"acik":"kapali";
  s.onchange=function(){faYanit(s.value==="acik");s.value=faAcik()?"acik":"kapali"};   // gizlilik sinyali varsa açılmaz, seçici gerçeği gösterir
  d.appendChild(s);return d;
}
