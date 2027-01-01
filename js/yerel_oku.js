/* Cihaz içi okuma (C-04) ve okuma kuralı (C-18; belgeler/mimari/okuma.md §1, §4): saf mantık, DOM yok; testler de yükler (test/yerel_oku.js).
   Mağaza uygulamasında (iOS, Capacitor) fotoğraf telefonda Apple Vision ile okunur. Google'a (Worker) yalnız cihaz okuyamadıysa gidilir:
   metin boş ya da güven alt sınırın altında. Web'de köprü yoktur: yerelKopru() null döner, okuma Worker'dan geçer.
   Köprü: window.Capacitor.Plugins.YerelOku (uygulama/ios-kaynak/YerelOkuEklentisi.swift)
     durum() → {tarayici, secici}                          yerel kamera tarayıcısı / galeri seçici var mı (eski kabukta işlev yok)
     isit({diller}) → {saglam, …}                          açılışta bir kez: modeli yükler, kendini sınar (saglam false: o oturumda cihaz okuması yok)
     tara({diller, yazi, barkod}) → {yol, kaynak, boyut, sure} | {barkod} | {iptal}      hata kodu KAMERA_IZIN, TARAYICI_HATA, GECICI
     sec({diller, yazi}) → {yol, kaynak, boyut, sure} | {iptal}                           hata kodu SECICI_HATA, GECICI (bu seferlik: yol kapanmaz)
     metinOku({kaynak, diller, kirp?}) ya da metinOku({image: base64 JPEG, diller}) → {text, guven 0–1, kutu_surum: 1, kutu, boyut}
     barkodOku({image}) → {kodlar: [{deger, tur}]}         ayarlar() → sistem ayarlarında uygulamanın sayfası
   Kural (21.12.2026, kullanıcı: "google a gidiyor buna native bir çözüm sağlamamız lazım 1 saniyen kısa sürede okuması gerekli minimum
   maliyetle çalışmalı"): güven ≥ esik → cihaz metni; alt ≤ güven < esik → cihaz metni + "okuma net değil" notu (Google'a gidilmez);
   güven < alt ya da metin boş → Google doğrular. esik 0,80: 17.12.2026 ölçümü (okuma.md §5). alt 0,50: seçildi; 100 Türkçe etikette
   güveni 0,50'nin altında kalan okuma %0–1 (türetildi: okuma.md §5, 21.12.2026 ölçümü). guven: Apple'ın satır güveni × harf / toplam harf. */
/* sure: köprü bu sürede dönmezse Google yoluna geçilir (bozma turu 17.12.2026 B4: Vision takılınca okuyucu kalıcı kilitleniyordu). 4 sn
   seçildi (doğrulanmadı): eklenti okumayı 0,8 sn bütçeyle keser (YerelOkuma.butceMs), ısınmış okuma Mac'te 0,1–0,9 sn (okuma.md §6).
   googleSure: Worker isteğinin istemci sınırı (denetim ONYUZ-03: yanıtsız istek okuyucuyu kilitliyordu); 25 sn seçildi (doğrulanmadı).
   isinma: model açılışta ısınırken gelen okuma sırada bekler; köprü süresi ısınma bitince, en geç bu kadar sonra başlar (Android bozma turu
   01.01.2027 O1: yavaş telefonda ısınma 5 sn sürünce okuma bitmeden Google'a geçiliyordu); 8 sn seçildi (doğrulanmadı).
   askida: yanıt vermeyen tarayıcı/seçici isteğinden sonra sayfaya bu süre geçince dokunulursa kilit bırakılır; 4 sn seçildi (doğrulanmadı). */
export var YEREL_AYAR={esik:0.80,alt:0.50,sure:4000,isinma:8000,googleSure:25000,askida:4000};

/* p sürede sonuçlanmazsa reddedilir (köprü hiç dönmese de okuyucu kilitlenmez). once verilirse süre o söz bitince başlar; once kendi
   süresini taşımalıdır (yerelIsinma). */
export function yerelSureli(p,ms,once){
  return new Promise(function(ok,no){
    var z=null,bitti=false;
    function kur(){if(!bitti)z=setTimeout(function(){no(new Error("YEREL_SURE"))},ms)}
    if(once)once.then(kur,kur);else kur();
    Promise.resolve(p).then(function(v){bitti=true;clearTimeout(z);ok(v)},function(e){bitti=true;clearTimeout(z);no(e)});
  });
}
/* Isınmanın bitişi: isit yanıtlayınca, reddedince ya da YEREL_AYAR.isinma dolunca (hangisi önceyse) çözülür, hiç reddedilmez */
export function yerelIsinma(p,ms){return yerelSureli(p,ms==null?YEREL_AYAR.isinma:ms).then(function(){},function(){})}

/* Uygulamanın içindeysek köprü nesnesi, değilse null. Hata vermez (köprü yarım yüklenmiş olabilir). */
export function yerelKopru(w){
  try{var C=(w||window).Capacitor;return C&&typeof C.isNativePlatform==="function"&&C.isNativePlatform()&&C.Plugins&&C.Plugins.YerelOku||null}
  catch(e){return null}
}

/* Arayüz dilinden Apple Vision dil kodları: arayüz dili önce (dil düzeltmesi ona göre), sonra Türkçe ve İngilizce.
   Apple'ın desteklemediği dil atlanır (Yunanca, İbranice, Bengalce: okuma.md §5); eklenti de desteklenmeyeni ayıklar. */
var APPLE_DIL={en:"en-US",fr:"fr-FR",it:"it-IT",de:"de-DE",es:"es-ES",pt:"pt-BR",zh:"zh-Hans",ko:"ko-KR",ja:"ja-JP",ru:"ru-RU",uk:"uk-UA",th:"th-TH",
  vi:"vi-VT",ar:"ar-SA",tr:"tr-TR",id:"id-ID",cs:"cs-CZ",da:"da-DK",nl:"nl-NL",no:"no-NO",nb:"nb-NO",nn:"nn-NO",ms:"ms-MY",pl:"pl-PL",ro:"ro-RO",
  sv:"sv-SE",fi:"fi-FI",hi:"hi-IN",mr:"mr-IN"};
export function yerelDiller(kod){
  var k=String(kod||"").toLowerCase(),a=k==="zh-tw"||k==="zh-hant"?"zh-Hant":APPLE_DIL[k.split("-")[0]];
  return [a,"tr-TR","en-US"].filter(function(x,i,l){return x&&l.indexOf(x)===i});
}

/* Cihaz okumasının yolu: "cihaz" (güven eşikte ya da üstünde: tek başına yeter), "orta" (alt sınır ile eşik arası: gösterilir, "okuma net
   değil" notu düşülür, Google'a gidilmez), "zayif" (boş metin, alt sınırın altı ya da biçimi bozuk yanıt: Google doğrular). Güven en çok 1. */
export function yerelKarar(j){
  if(!j||typeof j.text!=="string"||!j.text.trim()||typeof j.guven!=="number"||!isFinite(j.guven)||j.guven>1||j.guven<YEREL_AYAR.alt)return "zayif";
  return j.guven>=YEREL_AYAR.esik?"cihaz":"orta";
}
/* Cihaz sonucu notsuz, tek başına kullanılabilir mi (ölçüm betikleri de okur: test/olcum_c22.js) */
export function yerelGuvenli(j){return yerelKarar(j)==="cihaz"}

/* Google yedeği olmadan kullanılabilecek cihaz metni (doğrulanamadı uyarısıyla gösterilir): boşsa null */
export function yerelMetin(j){return j&&typeof j.text==="string"&&j.text.trim()?j.text:null}

/* barkodOku yanıtından ilk geçerli kod (yalnız rakam, 8–14 hane) ya da null */
export function yerelBarkod(j){
  var l=j&&Array.isArray(j.kodlar)?j.kodlar:[];
  for(var i=0;i<l.length;i++){var d=l[i]&&String(l[i].deger||"");if(/^\d{8,14}$/.test(d))return d}
  return null;
}

/* durum() yanıtı → {tarayici, secici}: yalnız açıkça true olan yetenek var sayılır (eski kabuk, bozuk yanıt: ikisi de yok) */
export function yerelYetenek(d){return {tarayici:!!d&&d.tarayici===true,secici:!!d&&d.secici===true}}

/* isit() yanıtı: yalnız açıkça saglam:false gelirse cihaz okuması o oturumda kapatılır (yanıt yok, hata, eski kabuk: açık kalır) */
export function yerelBozuk(r){return !!r&&r.saglam===false}
/* isit() yanıtı: model kendini sınadı ve sağlam. Cihaz okuması ancak bu açık yanıttan sonra topluluk veritabanına katkıya açılır (yanıt yok,
   hata, eski kabuk, bozuk yanıt: kapalı; okuma yine çalışır). okuma.md §6 */
export function yerelSaglam(r){
  if(!r||r.saglam!==true)return false;
  // Sayılar verildiyse onlar da tutmalı: sınama görüntüsü çizilemeyince kabuk "hüküm yok" anlamında saglam:true, beklenen:0 döner
  // (uygulama/ios-kaynak/YerelOkuma.swift); sınanmamış model katkıyı açmaz
  if(typeof r.beklenen==="number"&&(r.beklenen<=0||r.bulunan!==r.beklenen))return false;
  return true;
}

/* Kırpma çerçevesi (x, y, w, h; görüntüye oranla 0–1) → eklentinin beklediği [x0, y0, x1, y1]; çerçeve bütün görüntüyse null (kirp gönderilmez) */
export function yerelKirp(c){
  if(!c||![c.x,c.y,c.w,c.h].every(function(v){return typeof v==="number"&&isFinite(v)}))return null;
  var sn=function(v){return Math.max(0,Math.min(1,v))},x0=sn(c.x),y0=sn(c.y),x1=sn(c.x+c.w),y1=sn(c.y+c.h);
  if(!(x1>x0&&y1>y0)||(x0===0&&y0===0&&x1===1&&y1===1))return null;
  return [x0,y0,x1,y1];
}

/* Okuma hatası → {anahtar: çeviri anahtarı, tekrar: "Yeniden dene" işe yarar mı}. Sunucunun metni ekrana yazılmaz (denetim W-12: Google'ın
   ham İngilizce iletisi ve Türkçe metin her dilde görünüyordu); yalnız kod çevrilir. e.srv: yanıt sunucudan geldi; yoksa bağlantı kurulamadı
   ya da süre doldu. tavan/gun/kisi: yeniden denemek sonucu değiştirmez (C-19); buyuk/bicim: aynı fotoğraf yine reddedilir. */
var OCR_HATA={tavan:["ocr.tavan",false],gun:["ocr.gun",false],kisi:["ocr.kisi",false],gecici:["ocr.gecici",true],yogun:["ocr.gecici",true],sik:["ocr.sik",true],
  buyuk:["ocr.buyuk",false],bicim:["ocr.bicim",false]};
export function ocrHata(e){
  var k=e&&e.srv&&typeof e.kod==="string"&&Object.prototype.hasOwnProperty.call(OCR_HATA,e.kod)?OCR_HATA[e.kod]:null;
  if(k)return {anahtar:k[0],tekrar:k[1]};
  return {anahtar:e&&e.srv?"ocr.hata_genel":"ocr.hata_internet",tekrar:true};
}
