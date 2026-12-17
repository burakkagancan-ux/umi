/* Cihaz içi okuma (C-04) ve karma kural (C-18; belgeler/mimari/okuma.md §1, §4): saf mantık, DOM yok; testler de yükler (test/yerel_oku.js).
   Mağaza uygulamasında (iOS, Capacitor) fotoğraf önce telefonda Apple Vision ile okunur; Google'a (Worker) yalnız cihazın güveni eşiğin
   altındaysa gidilir. Web'de köprü yoktur: yerelKopru() null döner, akış bugünkü gibidir.
   Köprü: window.Capacitor.Plugins.YerelOku (uygulama/ios-kaynak/YerelOkuEklentisi.swift)
     metinOku({image: base64 JPEG, diller}) → {text, guven 0–1, kutu_surum: 1, kutu, boyut}   (Worker'ın yanıt biçimi + guven)
     barkodOku({image}) → {kodlar: [{deger, tur}]}
   Eşik 0,80: 17.12.2026 ölçümünde (100 gerçek etiket) karma yol Google kadar bulgu kaçırdı (15), fotoğrafların %14'ü Google'a gitti; eşik
   aynı sette seçildi, ayrı sette doğrulanacak (C-22). guven: Apple'ın satır güveni × harf / toplam harf. */
/* sure: köprü bu sürede dönmezse Google yoluna geçilir (bozma turu 17.12.2026 B4: Vision takılınca okuyucu kalıcı kilitleniyordu).
   10 sn seçildi (doğrulanmadı): Mac'te ısınmış okuma 0,1–1,2 sn, simülatörde soğuk açılışta fotoğraftan sonuca 5,3 sn (okuma.md §6). */
export var YEREL_AYAR={esik:0.80,sure:10000};

/* p sürede sonuçlanmazsa reddedilir (köprü hiç dönmese de okuyucu kilitlenmez) */
export function yerelSureli(p,ms){
  return new Promise(function(ok,no){
    var z=setTimeout(function(){no(new Error("YEREL_SURE"))},ms);
    Promise.resolve(p).then(function(v){clearTimeout(z);ok(v)},function(e){clearTimeout(z);no(e)});
  });
}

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

/* Cihaz sonucu tek başına kullanılabilir mi: metin var ve güven eşikte ya da üstünde (en çok 1). Biçimi bozuk yanıt güvensiz sayılır. */
export function yerelGuvenli(j){
  return !!j&&typeof j.text==="string"&&j.text.trim().length>0&&typeof j.guven==="number"&&isFinite(j.guven)&&j.guven>=YEREL_AYAR.esik&&j.guven<=1;
}

/* Google yedeği olmadan kullanılabilecek cihaz metni (doğrulanamadı uyarısıyla gösterilir): boşsa null */
export function yerelMetin(j){return j&&typeof j.text==="string"&&j.text.trim()?j.text:null}

/* barkodOku yanıtından ilk geçerli kod (yalnız rakam, 8–14 hane) ya da null */
export function yerelBarkod(j){
  var l=j&&Array.isArray(j.kodlar)?j.kodlar:[];
  for(var i=0;i<l.length;i++){var d=l[i]&&String(l[i].deger||"");if(/^\d{8,14}$/.test(d))return d}
  return null;
}
