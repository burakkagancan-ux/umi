/* Arayüz: besin değeri tablosu (A-02, 3. adım). Saf mantık js/besin.js. Gıda sonucunda özetin altında kart: yağ, doymuş yağ, şekerler, tuz
   100 g (içecekte 100 ml) başına; renk yalnızca değerler tutarlıysa ve birim biliniyorsa (emin olunmayan renk gösterilmez).
   Değerin kaynağı sırayla: kullanıcının düzelttiği değerler (localStorage "besin_elle", metne bağlı) → okunan metindeki tablo
   → barkoddan gelen Open Food Facts değerleri. "Tablonun fotoğrafını ekle": okunan tablo metni içerik metninin sonuna eklenir,
   aynı tarama güncellenir (kayıt ve geçmişle birlikte saklanır). Kayıtlı üründe gösterilen tablo kaynağıyla birlikte saklanır (kayıt.besin). */
var BESIN_SOZ=null;    // besinSozluk(data/besin.json)
/* Besin tablosu fotoğrafının isteği ve bağı: {n: fotoğrafın OKU.n'i (seçilene dek null), t: istek anı, yeniden: okunan değerler metne değil düzeltme formuna gider
   (tablo yeniden çekiliyor ya da kutudaki tablo artık ayrılamıyor: besinEkAyir),
   taban: tablonun eklendiği metin (tablo İLK eklendiği anda kutudan alınır, istek anında değil: besinEkMetin; kutu sonradan elle değiştiyse
   yeniden bulunur: besinEkAyir), tablo: bu fotoğrafın son okumasından eklenen tablo metni, son: eklenmiş son metin,
   not: içeriğin "okuma net değil" notu, onceki: yeni istek beklerken ekrandaki önceki tablo fotoğrafının bağı (besinFotoIste),
   elle: bu okumada taban elle değişmiş kutudan bulundu (besinEkAyir; besinEkUygula kaydı taşımaz)} */
var BESIN_EKLE=null;
var BESIN_EKLE_SURE=5*60000;   // istekten sonra bu süre içinde seçilen fotoğraf tabloya bağlanır; daha geç seçilen yeni tarama sayılır (besinFotoSecildi)
function besinYukle(){
  if(BESIN_SOZ)return Promise.resolve(BESIN_SOZ);
  return getJson("data/besin.json").then(function(j){BESIN_SOZ=besinSozluk(j);return BESIN_SOZ}).catch(function(){return null});
}
function besinElleListe(){return depoDizi("besin_elle")}
function besinElleYaz(a){return depoYaz("besin_elle",a)}
/* Ekrandaki metnin tablosu: {k: besinGorunum girdisi, kaynak: "elle"|"etiket"|"off", t, okunan: metinden ayrıştırılan (düzeltme formu için)} ya da null.
   Sıra: bu cihazda elle düzeltilen → kayıtlı üründe saklanan elle değerler (başka cihaz, yedek) → okunan metindeki tablo → barkoddan OFF
   → kayıtlı üründe saklanan diğer değerler (kayıt barkodsuz açıldığında OFF değerleri). kayitsiz: kayıtta saklananlar sayılmaz (kaydı yenilerken). */
function besinKaynak(tx,kayitsiz){
  var K=besinKaynakDeger(tx,kayitsiz);if(!K)return null;
  // A-08: renk gösterilmeyen ürün tipi. Barkodun ekranındaki metinse OFF kategorisi ve ürün adı da kullanılır; bulunamazsa kayıtta saklanan tip
  var bk=typeof barkodBesinBag==="function"?barkodBesinBag(tx):null,r=bk&&bk.r;
  var T=besinIstisnaBul({kat:(r&&r.kat)||(bk&&bk.kat)||[],ad:r?barkodAd(r):(bk&&bk.ad)||"",metin:tx,birim:K.k.birim},BESIN_SOZ);
  if(!T&&K.k.tip)T=besinIstisnaKimlik(K.k.tip);
  if(!T&&!kayitsiz){var kb=besinKayitli(tx);if(kb&&kb.tip)T=besinIstisnaKimlik(kb.tip)}   // elle düzeltilen kayıtlı ürün: tip kayıtta
  var k={};for(var a in K.k)k[a]=K.k[a];
  if(T)k.tip=T.id;else delete k.tip;
  K.k=k;K.istisna=T;return K;
}
function besinIstisnaKimlik(id){
  var I=BESIN_SOZ&&BESIN_SOZ.istisna,x=I&&I.tip.filter(function(y){return y.id===id})[0];
  return x?{id:x.id,not:x.not,kaynak:x.kaynak,madde:x.madde,yol:"kayit"}:null;
}
function besinKaynakDeger(tx,kayitsiz){
  var okunan=BESIN_SOZ?besinAyristir(tx,BESIN_SOZ):null;
  var e=besinElleBul(besinElleListe(),besinMetinAnahtar("gida",tx));
  if(e)return {k:{b:e.b,lt:e.lt||{},birim:e.birim,sorun:[],onay:true},kaynak:"elle",t:e.t,okunan:okunan,temiz:e.temiz===true};   // temiz: doğrulanmış kökende kaydedildi (besinFormTemiz)
  var kb=kayitsiz?null:besinKayitli(tx);
  if(kb&&kb.kaynak==="elle")return besinKayittan(kb,okunan);
  if(okunan)return {k:okunan,kaynak:"etiket",okunan:okunan};
  var r=BARKOD&&BARKOD.r;
  if(r&&r.besin&&BARKOD.metin&&tx.trim()===BARKOD.metin.trim())return {k:{b:r.besin,lt:r.besinLt||{},birim:r.besin.birim,sorun:[],por:r.besinPor||null},kaynak:r.besinKaynak==="topluluk"?"topluluk":"off",t:r.besinT||r.t,dogrulandi:!!r.besinDogrulandi};
  return kb?besinKayittan(kb,okunan):null;
}
function besinKayitli(tx){
  if(typeof kayitFind!=="function")return null;
  var k=kayitFind(kayitLoad(),"gida",tx);return k&&k.besin?besinKayitNorm(k.besin):null;
}
function besinKayittan(bs,okunan){return {k:{b:bs.b,lt:bs.lt,birim:bs.birim,sorun:bs.sorun,onay:bs.onay,por:bs.por||null,tip:bs.tip||""},kaynak:bs.kaynak,t:bs.t,okunan:okunan,kayit:true}}
/* Metin kayıtlı bir gıdaysa saklanan tabloyu ekrandaki kaynakla yeniler (elle düzeltme ya da düzeltmeyi geri alma sonrası) */
function besinKayitYenile(tx){
  if(typeof kayitLoad!=="function")return;
  var a=kayitLoad(),k=kayitFind(a,"gida",tx);if(!k)return;
  var bs=besinKayitKopya(besinKaynak(tx,true));
  if(bs&&!bs.tip&&k.besin&&k.besin.tip)bs.tip=k.besin.tip;   // ürün tipi değerlerden değil üründen gelir: elle düzeltmede kaybolmaz (A-08)
  if(bs)k.besin=bs;else if(k.besin&&k.besin.kaynak==="elle")delete k.besin;else return;
  kayitStore(a);
}
function besinDeger(v,lt){var s=t("birim.g_l",{n:sayi(v)});return lt?t("besin.kucuktur",{d:s}):s}
function besinKart(tx){
  var d=el("div","res u besin");
  if(!BESIN_SOZ){besinYukle().then(function(){if(d.isConnected)d.replaceWith(besinKart(tx))});return d}
  var K=besinKaynak(tx),G=K?besinGorunum(K.k):null,hd=el("div","hd");
  d.appendChild(hd);
  if(!G){
    hd.appendChild(el("div","t",t("besin.baslik")));
    d.appendChild(el("div","ln",t("besin.yok")));
    var fr=besinFotoDugmeler(tx),eb=besinIkonDugme("alt","besin.elle_gir",BESIN_IKON.kalem);
    eb.onclick=function(){besinForm(tx,{k:{b:{},lt:{},birim:""},kaynak:"yok"},eb,d)};
    fr.appendChild(eb);d.appendChild(fr);
    return d;
  }
  hd.appendChild(el("div","t",t(G.birim?"besin.baslik_"+G.birim:"besin.baslik")));
  var ib=el("button","info sm","i");ib.type="button";ib.setAttribute("aria-label",t("besin.esik_aria"));ib.setAttribute("aria-expanded","false");hd.appendChild(ib);
  var tb=el("div","btab");
  G.tum.forEach(function(s){
    var r=el("div","brow");r.appendChild(el("span","bad",t("besin.alan."+s.alan)));
    r.appendChild(el("span","bdeg",s.v==null?"—":besinDeger(s.v,s.lt)));
    if(s.duzey)r.appendChild(el("span","bdz "+s.duzey,t("besin.duzey."+s.duzey)));
    tb.appendChild(r);
  });
  if(G.enerji!=null){var r=el("div","brow");r.appendChild(el("span","bad",t("besin.alan.kcal")));r.appendChild(el("span","bdeg",t("besin.kcal",{n:sayi(Math.round(G.enerji))})));tb.appendChild(r)}
  d.appendChild(tb);
  if(G.neden==="suphe"){
    var w=el("div","ln bsuphe",t("besin.suphe"));d.appendChild(w);
    d.appendChild(el("div","how",t("besin.sorunlar",{l:G.sorun.map(function(s){return t("besin.sorun."+s)}).join("; ")})));
  }else if(G.neden==="birim"){
    d.appendChild(el("div","ln",t("besin.birim_sor")));
    var row=el("div","row");
    ["g","ml"].forEach(function(b){var x=el("button","alt",t("besin.birim_"+b));x.type="button";x.onclick=function(){besinElleKaydet(tx,{b:K.k.b,lt:K.k.lt,birim:b},besinFormTemiz(K,besinKokAn(),tx));d.replaceWith(besinKart(tx))};row.appendChild(x)});   // değerler değişmez, yalnız birim eklenir: açıklık basıldığı andaki kökenden (kapalı kaydedilmiş değer kapalı kalır)
    d.appendChild(row);
  }
  if(K.istisna){   // A-08: renk gösterilmeyen ürün tipi, nedeni ve kaynağı
    var I=K.istisna;
    d.appendChild(el("div","ln bistisna",I.not==="kuru"?t("besin.istisna.kuru"):I.not==="bebek"?t("besin.istisna.bebek"):t("besin.istisna.genel",{tip:t("besin.tip."+I.id)})));
    if(!I.not)d.appendChild(el("div","how",t("besin.istisna.kaynak")));
  }
  var eksik=G.satir.filter(function(s){return s.v==null}).map(function(s){return t("besin.alan."+s.alan)});
  if(eksik.length)d.appendChild(el("div","how",t("besin.eksik",{l:eksik.join(", ")})));
  // ABD/Kanada etiketi: değerler porsiyon başına yazılı, 100 g'a çevrildi (O-23)
  if(G.por)d.appendChild(el("div","how",t(G.birim==="ml"?"besin.porsiyon_cevrildi_ml":"besin.porsiyon_cevrildi_g",{m:t(G.por.u==="ml"?"birim.ml_l":"birim.g_l",{n:sayi(G.por.m)})})));
  d.appendChild(el("div","how",K.kaynak==="elle"?t("besin.kaynak_elle",{tarih:dilTarih(K.t,"gun")}):K.kaynak==="off"?(K.t?t("besin.kaynak_off",{tarih:dilTarih(K.t,"gun")}):t("besin.kaynak_off_tarihsiz")):
    K.kaynak==="topluluk"?t(K.dogrulandi?"besin.kaynak_topluluk_dogrulandi":"besin.kaynak_topluluk",{tarih:dilTarih(K.t,"gun")}):t("besin.kaynak_etiket")));
  var pn=el("div","ipanel");pn.hidden=true;besinEsikPanel(pn);d.appendChild(pn);
  ib.onclick=function(){pn.hidden=!pn.hidden;ib.setAttribute("aria-expanded",pn.hidden?"false":"true");ib.classList.toggle("on",!pn.hidden)};
  var db=besinIkonDugme("alt","besin.duzelt",BESIN_IKON.kalem);db.onclick=function(){besinForm(tx,K,db,d)};
  // Metinde okunmuş bir tablo varsa yeni fotoğraf metne eklenmez (iki tablo karışır); okunan değerler düzeltme formunda onaya gelir
  var fr=besinFotoDugmeler(tx,!(K.kaynak==="off"||K.kaynak==="topluluk"||!K.okunan));
  fr.insertBefore(db,fr.firstChild);d.appendChild(fr);
  return d;
}
/* Eşiklerin kaynağı ve değerleri (BESIN_ESIK'ten; sayılar dilin biçiminde) */
function besinEsikPanel(pn){
  ["g","ml"].forEach(function(b){
    var h=el("div","ln");h.appendChild(el("b",null,t("besin.esik_"+b)));pn.appendChild(h);
    BESIN_AYAR.anaSatir.forEach(function(a){var e=BESIN_ESIK[b][a];pn.appendChild(el("div","how",t("besin.esik_satir",{ad:t("besin.alan."+a),a:sayi(e[0]),b:sayi(e[1])})))});
  });
  pn.appendChild(el("div","how",t("besin.hukum_not")));
  pn.appendChild(el("div","how",t("besin.porsiyon_not")));
  pn.appendChild(el("div","how",t("besin.enerji_not")));
  var s=el("div","how");s.appendChild(document.createTextNode(t("ortak.kaynak")));
  var l=el("a",null,t("besin.esik_kaynak"));l.href=BESIN_ESIK.url;l.target="_blank";l.rel="noopener";s.appendChild(l);pn.appendChild(s);
}
/* "Tablonun fotoğrafını ekle": kamera ya da galeri; okunan metin içerik metninin sonuna eklenir (besinEkMetin; js/arayuz_sayfa.js fotoOku çağırır).
   yeniden: tablo zaten okunmuş; yeni fotoğraf metne eklenmez, değerleri düzeltme formunda gelir (besinYenidenOku) */
function besinFotoDugmeler(tx,yeniden){
  var row=el("div","row bikon");
  var b=besinIkonDugme(yeniden?"alt":"",yeniden?"besin.foto_yeniden":"besin.foto_ekle",BESIN_IKON.kamera);b.onclick=function(){besinFotoIste(tx,"foto",yeniden)};
  var g=besinIkonDugme("alt","foto.dosya",BESIN_IKON.galeri);g.onclick=function(){besinFotoIste(tx,"dosya",yeniden)};
  row.appendChild(b);row.appendChild(g);return row;
}
/* Kartın üç işlevi yazısız ikon düğmesi; ad aria-label ve title (uzun basma / üzerine gelme ipucu) */
var BESIN_IKON={
  kalem:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  kamera:'<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  galeri:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>'
};
function besinIkonDugme(cls,ad,yol){
  var b=el("button",(cls?cls+" ":"")+"ikb");b.type="button";
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+yol+'</svg>';
  b.setAttribute("aria-label",t(ad));b.title=t(ad);return b;
}
/* Ekrandaki fotoğraf da bir tablo fotoğrafıysa bağı saklanır (onceki): yeni istek beklerken ya da vazgeçilince o fotoğrafın yeniden okuması
   yine tabloya yazılır (yoksa içerik sayılıp içerik metninin yerine geçiyordu). Tablonun ekleneceği metin burada saklanmaz: istek ile fotoğraf
   arasında kutu başka bir okumayla değişebilir (çerçevenin süren okuması, bulunan barkod) ve istek anındaki kopya, eski ürünün metnini yeni
   ürünün kökenine geri taşırdı (bağımsız inceleme 22.12.2026, kural 1). tx kullanılmaz; çağıranların imzası için durur.
   Süren barkod araması bırakılır: istek ekrandaki ürünün tablosu içindir; kamera açıkken sonuçlanan arama ekrana başka ürün koyup bağı
   siliyor, tablo fotoğrafı o ürünün yerine yeni içerik diye yazılıyordu (barkod kartının fotoğraf düğmesi de aynı yarışa karşı bırakır). */
function besinFotoIste(tx,inp,yeniden){
  if(typeof barkodBirak==="function")barkodBirak();
  var E=BESIN_EKLE,onceki=!E?null:E.n==null?E.onceki||null:typeof OKU!=="undefined"&&E.n===OKU.n?E:null;
  BESIN_EKLE={taban:null,n:null,t:Date.now(),son:null,yeniden:!!yeniden,onceki:onceki};   // köken burada değişmez: önceki tablonun kökeni, yeni tablo eklendiği anda içeriğe katılır (besinEkMetin)
  if(typeof fotoIste==="function")fotoIste(inp,{barkod:false,ipucu:t(yeniden?"besin.foto_yeniden":"besin.foto_ekle")});else $(inp).click()}   // uygulamada yerel tarayıcı/seçici (js/arayuz_sayfa.js)
/* Fotoğraf seçildi (fotoSec, OKU.n arttıktan sonra): bekleyen istek bu fotoğrafa bağlanır; başka bir fotoğraf istek biter. İstek
   BESIN_EKLE_SURE'den eskiyse bağ kurulmaz, fotoğraf yeni tarama sayılır: vazgeçme olayını bildirmeyen eski tarayıcıda asılı kalan istek,
   sonradan ana düğmeyle çekilen içerik fotoğrafını tablo sanmasın. */
function besinFotoSecildi(){
  if(!BESIN_EKLE)return;
  if(BESIN_EKLE.n==null&&Date.now()-BESIN_EKLE.t<BESIN_EKLE_SURE){BESIN_EKLE.n=OKU.n;BESIN_EKLE.onceki=null}else BESIN_EKLE=null;
}
/* n numaralı fotoğrafın tablo bağı: kendisine bağlı istek ya da, yeni bir istek fotoğrafını beklerken, ekrandaki önceki tablo fotoğrafının bağı.
   Bağı olan fotoğrafın metni hiçbir durumda içerik metninin yerine yazılmaz (fotoOku yaz). */
function besinEkBagi(n){
  var E=BESIN_EKLE;if(!E)return null;
  if(E.n===n)return E;
  return E.n==null&&E.onceki&&E.onceki.n===n?E.onceki:null;
}
/* kal (kutuda tabandan sonrası), eski tablonun (bu fotoğrafın eklediği metin) sözcükleriyle (harf dizileri) baş ya da son kısmı mı: tablonun
   sonu ya da başı silinmiş, sayıları ve işaretleri düzeltilmiş olabilir. Araya, yerine ya da yanına sözcük yazılmışsa, tablonun ortası
   silinmişse değil (besinEkAyir). Sözcüklerin yalnız sayımına bakılırken tablo silinip yerine tabloda da geçen bir sözcük ("Süt", "Tuz")
   yazılınca o sözcük tablonun kalanı sanılıp siliniyordu (bağımsız inceleme 22.12.2026). Sınırı: yazılan, tablonun kendi baş ya da son
   sözcükleriyse ayırt edilemez. */
function besinEkTabloParcasi(kal,eski){
  var soz=function(s){return String(s).match(/\p{L}+/gu)||[]},k=soz(kal),e=soz(eski),n=k.length,m=e.length;
  return k.every(function(s,i){return s===e[i]})||k.every(function(s,i){return s===e[m-n+i]});   // kal daha uzunsa ikisi de tutmaz (e[i] yok)
}
/* Tablo eklendikten sonra kutu elle değiştiyse (içerik düzeltildi, kırpma önerisi uygulandı, tablo silindi) aynı fotoğrafın yeni okuması
   (çerçeve) yazılmadan önce taban yeniden bulunur: okuma yalnız bu fotoğrafın eklediği tablonun yerine geçer, kullanıcının içerikteki
   düzeltmesi silinmez (eskiden taban hep ilk eklemedeki metindi: sonradan yazılan "süt" ve uyarısı haber verilmeden kalkıyordu; bağımsız
   inceleme 22.12.2026). Sırayla: (1) son okuma boş dönmüşse kutuda bu fotoğraftan metin yoktur, taban kutunun tamamıdır; (2) eklenen tablo
   sonda olduğu gibi duruyorsa taban ondan öncesidir; (3) taban başta olduğu gibi duruyor ve sonrası, sözcükleriyle, tablonun baş ya da
   son kısmıysa (tablonun sonu ya da başı silinmiş, sayıları ve işaretleri düzeltilmiş: besinEkTabloParcasi) taban aynı kalır, sonrası
   yeni okumayla değişir; (4) geri kalan her durumda (ikisi de değişmiş; tablonun altına, yanına, içine ya da yerine sözcük yazılmış;
   tablonun ortası silinmiş) neyin tablo olduğu bilinemez: metne dokunulmaz, bu fotoğrafın okumaları bundan sonra yeniden çekilen tablo
   gibi formda onaya gelir (E.yeniden; besinYenidenOku). Yeniden okuma böylece kullanıcının tablo kısmına yazdığı sözcüğü silmez
   (tablonun altına yazılan "süt" de haber verilmeden kalkıyordu); tek sınırı besinEkTabloParcasi'nın açıklamasındadır.
   Köken (kural 1): yeni okuma tablonun kökenini kendi kökeniyle değiştirir (okuKokTablo). Elle değişmiş metin tabanda kalıyorsa (ilk iki
   durum) önce tablonun o ana kadarki kökeni içeriğe katılır ve kalıcılaşır (okuKokKat): tabanda, doğrulanmamış okunmuş tablonun elle geri
   yapıştırılmış ya da çoğaltılmış kopyası kalmış olabilir ve doğrulanmış yeni okuma onu aklamamalı. Üçüncü durumda taban eklemenin yazdığı
   metindir, sonrası tümüyle kalkar: köken katılmaz. Dördüncüde metin de köken de değişmez. Bedeli: doğrulanmamış okunan tablodan sonra
   içerik elle düzeltilirse o ürün, tablo doğrulanmış okunsa da katkıya kapalı kalır (yeni içerik okumasına dek).
   Taban boşken (kutuda yalnız tablo vardı) tablo kısmı elle değiştiyse dördüncü durumdur (tablonun üstüne yazılan metin ikinci, boşaltılan
   kutu üçüncü durumdur). E.elle: bu okumada taban elle değişmiş metinden bulundu (besinEkUygula kaydı taşımaz). */
function besinEkAyir(n){
  var E=besinEkBagi(n);if(!E||E.yeniden||E.son==null)return;
  var kutu=$("metin").value.trim(),t0=String(E.taban||"").trim(),eski=E.tablo||"",i=kutu.length-eski.length,kat=typeof okuKokKat==="function"?okuKokKat:function(){};
  E.elle=false;
  if(kutu===String(E.son).trim())return;
  if(!eski){kat();E.taban=kutu;E.elle=true}
  else if(i>=0&&kutu.slice(i)===eski&&(i===0||kutu.charAt(i-1)==="\n")){kat();E.taban=kutu.slice(0,i).trim();E.elle=true}
  else if((kutu===t0||kutu.slice(0,t0.length+2)===t0+"\n\n")&&besinEkTabloParcasi(kutu.slice(t0.length),eski))E.taban=t0;
  else E.yeniden=true;
}
/* Metin elle değişti: içeriğin "okuma net değil" notu kalkar (js/arayuz_sonuc.js), tablo fotoğrafının bağında saklanan kopyası da (yoksa
   tablo okununca ya da çerçevesi değişince not düzeltilmiş metnin üstüne geri geliyordu) */
function besinEkNotSil(){var E=BESIN_EKLE;if(!E)return;E.not=false;if(E.onceki)E.onceki.not=false}
/* Okunan metin tablo fotoğrafına aitse eklenmiş metin, değilse null. n: okunan fotoğrafın OKU.n'i. Taban, tablo ilk eklendiği anda KUTUDAKİ
   metindir: kutu her zaman ekrandaki ürünün kökenine aittir, istek anındaki kopya olmayabilir. O anda kutuda duran önceki tablonun kökeni
   içeriğe katılır ve kalıcılaşır (okuKokKat; istek anında değil burada: istek beklerken önceki tablo fotoğrafı yeniden okunmuş, istekten
   vazgeçilmiş olabilir). Aynı fotoğraf yeniden okununca (çerçeve) yeni tablo metni eskisinin yerine geçer (taban: besinEkAyir). */
function besinEkMetin(n,tx){
  var E=besinEkBagi(n);if(!E||E.yeniden)return null;
  if(E.son==null){if(typeof okuKokKat==="function")okuKokKat();E.taban=$("metin").value}
  E.tablo=String(tx||"").replace(/\r\n?/g,"\n").trim();   // satır sonu kutudaki gibi (metin kutusu \r\n'i \n yapar): besinEkAyir sondaki tabloyu birebir arar
  var taban=String(E.taban||"").trim();return (taban?taban+"\n\n":"")+E.tablo;
}
/* Tablo metne eklendi (fotoOku yaz, kutu değişmeden önce): ekrandaki metin kayıtlı bir üründeyse kayıt yeni metne taşınır, tablosu
   ve özeti yenilenir (kayıt metne bağlıdır; yoksa "Kaydet" ikinci bir kayıt açardı). Çerçeve değişip tablo yeniden okununca kayıt, o anda
   kutuda duran metinle ya da son eklenmiş metinle bulunur (yalnız tablo kısmı elle değiştiyse de: o değişiklik yeni okumayla kalkar).
   İçerik elle değiştiyse (E.elle) ekrandaki metin artık o kayıt değildir: kayıt, kaydedilmemiş düzeltmeyi kendiliğinden almaz.
   Barkodun ekranındaysa tablo barkoda da bağlanabilir (js/arayuz_barkod.js barkodBesinEk). */
function besinEkUygula(ek,n){
  var E=besinEkBagi(n);if(!E)return;
  var eski=[E.taban,$("metin").value].concat(E.elle?[]:[E.son]).filter(function(x){return x!=null});E.son=ek;
  if(typeof barkodBesinEk==="function")barkodBesinEk(eski,ek,E.taban);
  if(typeof kayitLoad!=="function"||MODE!=="gida")return;
  var a=kayitLoad(),k=null;
  eski.forEach(function(x){k=k||kayitFind(a,"gida",x)});
  if(!k||kayitFind(a,"gida",ek))return;
  k.text=ek.trim();k.u=Date.now();
  var bs=besinKayitKopya(besinKaynak(ek,true));if(bs)k.besin=bs;
  var oz=kayitSimdi("gida",ek);if(oz)k.oz=oz;
  kayitStore(a);
}
/* Tablonun yeniden çekilen fotoğrafı okundu: metin değişmez, okunan değerler düzeltme formunda onaya gelir (kaydedilince elle değer
   sayılır; barkoda ancak okuma doğrulanmışsa bağlanabilir: kok bu okumanın kökeni {s, c}, formla taşınır, besinFormTemiz).
   Döner: null (bu fotoğraf tablo için değil) ya da durum mesajı. Çerçeve değişip yeniden okununca form yenilenir. Değerler o anda kutudaki
   metne bağlanır (okuma sürerken metin düzeltildiyse düzeltilmiş metne); tabloya bağlanmış fotoğrafın (besinFotoSecildi) metni hiçbir durumda
   içeriğin yerine yazılmaz: ekranda besin kartı yoksa (kutu boşaltıldı) okuma düşer. */
function besinYenidenOku(n,tx,kok){
  var E=besinEkBagi(n);if(!E||!E.yeniden)return null;
  var metin=$("metin").value,kart=$("sonuc").querySelector(".res.besin");
  var k=kart&&metin.trim()&&BESIN_SOZ?besinAyristir(tx,BESIN_SOZ):null;
  if(!k)return t("besin.foto_okunamadi");
  closeSheet();besinForm(metin,{k:k,kaynak:"etiket",kok:kok||{s:true,c:true}},kart.querySelector("button"),kart,t("besin.yeniden_not"));
  return t("besin.yeniden_okundu");
}
function besinEkMesaj(metin,msj){return BESIN_SOZ&&!besinAyristir(metin,BESIN_SOZ)?t("besin.foto_okunamadi"):msj}
function besinElleKaydet(tx,k,temiz){
  var a=besinElleEkle(besinElleListe(),besinMetinAnahtar("gida",tx),{b:k.b,birim:k.birim,t:Date.now(),temiz:temiz===true});
  if(k.lt&&Object.keys(k.lt).length)a[0].lt=k.lt;
  if(!besinElleYaz(a))return false;
  besinKayitYenile(tx);
  if(typeof barkodBesinKatki==="function"&&barkodEkranda(tx))barkodBesinKatki();   // düzeltilen tablo barkoda bağlanabilir
  return true;
}
/* Formdan (ya da kartın birim düğmesinden) kaydedilen değerler topluluk veritabanına katkıya açık mı (kural 1; okuma.md §6): ürünün okuma
   kökeni değerler ekrana geldiğinde de (an.acik) kaydedilirken de açık olmalı; arada köken yenilendiyse (an.no) ekranda yine formun açıldığı
   metin durmalı (aynı fotoğrafın form açıkken biten doğrulanmış yeniden okuması değeri kapatmaz; ekrana başka ürün geldiyse kapalı); form
   yeniden çekilen tablodan açıldıysa o okuma doğrulanmış olmalı (K.kok); önceden kapalı kaydedilmiş değerler yeniden kaydedilince açılmaz
   (yalnız doğrulanmış yeni okuma ya da "okunan değerlere dön" açar). Kayıt bu bilgiyle saklanır (besin_elle temiz): tür değişimi, ürün
   kaydı, sonuca dönüş ya da aynı metnin sonradan başka yoldan ekrana gelmesi kapalı kaydedilmiş değeri açmaz. */
function besinKokAn(){var v=typeof OKU!=="undefined"&&OKU&&OKU.kok&&typeof okuDogrulanmadi==="function";return {no:v?OKU.kok.no:null,acik:v&&!okuDogrulanmadi()}}
function besinFormTemiz(K,an,tx){
  if(!an||an.acik!==true||typeof okuDogrulanmadi!=="function"||okuDogrulanmadi())return false;   // an: değerlerin ekrana geldiği andaki köken (o sırada kapalıysa kapalı)
  if(an.no!==OKU.kok.no&&$("metin").value.trim()!==String(tx||"").trim())return false;   // köken yenilendi ve ekrandaki metin formun metni değil: ürün değişti
  if(K.kaynak==="elle"&&!K.temiz)return false;
  return !K.kok||okuKokAcik(K.kok.s,K.kok.c);
}
/* Düzeltme formu: sekiz satır (boş = okunmadı; "<0,5" yazılabilir) ve birim. Kaydedilen değerler kullanıcı onayı sayılır (görünüm için;
   katkı için ayrıca besinFormTemiz). */
function besinForm(tx,K,ret,kart,not){
  // Form açıkken sonuç yeniden çizilmiş olabilir (geç inen liste, bağlantı gelmesi): değer o anda ekrandaki kartta yenilenir
  function kartYenile(){var k=kart.isConnected?kart:$("metin").value.trim()===tx.trim()&&$("sonuc").querySelector(".res.besin");if(k)k.replaceWith(besinKart(tx))}
  var body=el("div","kform bform"),b=K.k.b,lt=K.k.lt||{},inp={},an=besinKokAn();
  if(not)body.appendChild(el("div","ln",not));
  body.appendChild(el("div","how",t("besin.form.not")));
  var bs=el("div","row brad"),birim=K.k.birim==="ml"?"ml":K.k.birim==="g"?"g":"";
  var bb={};["g","ml"].forEach(function(x){var q=el("button","alt"+(birim===x?" on":""),t("besin.birim_"+x));q.type="button";q.setAttribute("aria-pressed",birim===x?"true":"false");
    q.onclick=function(){birim=x;Object.keys(bb).forEach(function(y){bb[y].classList.toggle("on",y===x);bb[y].setAttribute("aria-pressed",y===x?"true":"false")})};bb[x]=q;bs.appendChild(q)});
  var bl=el("div","ln",t("besin.form.birim"));body.appendChild(bl);body.appendChild(bs);
  BESIN_ALAN.forEach(function(a){
    var l=el("label","kname");l.appendChild(el("span",null,t("besin.alan."+a)+" ("+(a==="kcal"?"kcal":"g")+")"));
    var i=document.createElement("input");i.type="text";i.inputMode="decimal";i.autocomplete="off";i.setAttribute("data-alan",a);
    i.value=b[a]==null?"":(lt[a]?"<":"")+dilSayi(a==="kcal"?Math.round(b[a]):Math.round(b[a]*100)/100);
    l.appendChild(i);body.appendChild(l);inp[a]=i;
  });
  var msg=el("div","how");
  var go=el("button",null,t("besin.form.kaydet"));go.type="button";
  go.onclick=function(){
    var nb={},nlt={},hata=null;
    BESIN_ALAN.forEach(function(a){
      var s=inp[a].value.trim().replace(/\s+/g,"");if(!s){nb[a]=null;return}
      var m=/^([<≤])?(\d+(?:[.,]\d+)?)$/.exec(s);
      if(!m){if(!hata)hata=a;return}
      nb[a]=Number(m[2].replace(",","."));if(m[1])nlt[a]=true;
    });
    if(hata){msg.textContent=t("besin.form.gecersiz",{ad:t("besin.alan."+hata)});inp[hata].focus();return}
    if(!birim){msg.textContent=t("besin.form.birim_sec");return}
    if(BESIN_ALAN.every(function(a){return nb[a]==null})){msg.textContent=t("besin.form.bos");return}
    if(!besinElleKaydet(tx,{b:nb,lt:nlt,birim:birim},besinFormTemiz(K,an,tx))){msg.textContent=t("kayit.form.yer_yok");return}
    closeSheet();kartYenile();
  };
  body.appendChild(go);body.appendChild(msg);
  if(K.kaynak==="elle"){
    var geri=el("button","alt",t("besin.form.geri"));geri.type="button";
    geri.onclick=function(){var k=besinMetinAnahtar("gida",tx);besinElleYaz(besinElleListe().filter(function(x){return x&&x.k!==k}));besinKayitYenile(tx);if(barkodEkranda(tx))barkodBesinKatki();closeSheet();kartYenile()};
    body.appendChild(geri);
  }
  openSheet(t("besin.form.baslik"),null,body,ret);
}
