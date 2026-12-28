/* Gizlilik dostu ölçüm (A-03, 16.10.2026): saf mantık; cihaz (js/arayuz_olcum.js) ve Worker (POST /olcum, yönetim sayfası) ortak kullanır.
   Yalnızca günlük toplamlar sayılır; cihaz kimliği, ürün, okunan metin, barkod numarası ve IP sunucuya yazılmaz.
   Cihazda tutulan tek şey depo "olcum" nesnesi: {ilk: ilk kullanım günü, son: son "aktif" sayılan gün, d7/d30: geri dönüş bir kez sayıldı,
   eski: ölçümden önce de kullanılan cihaz (yeni ve geri dönüş sayılmaz; yoksa bütün eski kullanıcılar ilk gün "yeni" görünürdü), kapali: kullanıcı kapattı}.
   Günler UTC "YYYY-AA-GG" (cihaz ve Worker aynı takvimi kullansın diye).
   Geri dönüş oranı kimliksiz hesaplanır: X günü ilk kez açan cihaz sayısı (gun X, "n") ile X'te başlayıp 7–13. günde yeniden açan cihaz sayısı
   (gun X, "d7"; cihaz ilk kullanım gününü gönderir) karşılaştırılır. */
import {ULKELER} from "./ceviri.js";
export const OLCUM_AYAR={
  yol:"/olcum",     // OCR Worker adresine eklenir
  d7:[7,13],        // ilk kullanımdan 7–13 gün sonra açan cihaz "7. günde dönen" sayılır (ikinci hafta)
  d30:[30,59],      // 30–59 gün sonra açan "30. günde dönen"
  gunSay:60,        // yönetim sayfasında gösterilen gün sayısı
  // C-21 (okuma.md §4): okutmadan sonuca süre kovası; sınırlar ms, kova i = sureKova[i-1] ≤ süre < sureKova[i] (son kova ≥ 10 sn)
  sureKova:[500,1000,2000,3000,5000,10000],
  sureHedef:{b:1000,c:2000,g:2000},   // b barkod, c cihaz içi okuma, g Google okuması (hedefler seçildi, doğrulanmadı; okuma.md §4)
  // C-20 (okuma.md §3): gıdada barkod-önce eşiği (kullanıcı kararı 17.12.2026); oran ancak en az ulkeEnAz okumayla "geçti" sayılır (seçildi)
  barkodEsik:0.5,
  ulkeEnAz:30,
  hataGunEnCok:200, // ONYUZ-10: bir günde en çok bu kadar farklı hata satırı yazılır (uydurma istek tabloyu şişirmesin; seçildi)
  hataSayfa:5       // bir sayfa açılışında en çok bu kadar farklı hata bildirilir (seçildi)
};
const TURLER=new Set(["gida","koz","tem"]);
const KAYNAKLAR=new Set(["f","b"]);   // f: fotoğraf, b: barkodla bulunan ürün; y (barkodla bulunamayan) türsüz sayılır
const SURE_K=new Set(["b","c","g"]);  // süre olayının kaynağı: barkod, cihaz içi okuma, Google okuması
const ULKE=new Set(ULKELER);
const GUN_RE=/^\d{4}-\d{2}-\d{2}$/;
const GUN_MS=864e5;

export function olcumGun(ms){return new Date(ms).toISOString().slice(0,10)}
function gunMs(g){return Date.parse(g+"T00:00:00Z")}
export function olcumGunGecerli(g){if(typeof g!=="string"||!GUN_RE.test(g))return false;const ms=gunMs(g);return !isNaN(ms)&&olcumGun(ms)===g}
/* a'dan b'ye kaç gün (b önceyse eksi) */
export function olcumFark(a,b){return Math.round((gunMs(b)-gunMs(a))/GUN_MS)}

/* Açılış: cihazın ölçüm durumu ve bugün gönderilecek olaylar. eskiVeri: cihazda ölçümden önceki kullanımın izi var (tarama, kayıt, profil).
   Dönen durum yazılamazsa olaylar gönderilmemeli (her açılış yeniden "yeni" sayılmasın). */
export function olcumAcilis(durum,simdi,eskiVeri){
  let d=durum&&typeof durum==="object"&&!Array.isArray(durum)?{...durum}:null;
  const bugun=olcumGun(simdi),olaylar=[];
  if(d&&d.kapali)return {durum:d,olaylar};
  if(!d||!olcumGunGecerli(d.ilk)||olcumFark(d.ilk,bugun)<0){
    // İlk açılış. Bozuk ya da ileri tarihli durum da eski cihaz sayılır: aynı cihaz ikinci kez "yeni" olmasın
    const eski=!!eskiVeri||!!d;
    d={ilk:bugun};
    if(eski)d.eski=true;else olaylar.push({o:"n"});
  }
  if(d.son!==bugun){d.son=bugun;olaylar.push({o:"a"})}
  if(!d.eski){
    const f=olcumFark(d.ilk,bugun);
    for(const o of ["d7","d30"]){const p=OLCUM_AYAR[o];if(!d[o]&&f>=p[0]&&f<=p[1]){d[o]=1;olaylar.push({o,ilk:d.ilk})}}
  }
  return {durum:d,olaylar};
}
/* Yeni tarama olayı. k: "f" fotoğraf, "b" barkodla bulunan, "y" barkodla bulunamayan (tür bilinmez) */
export function olcumTaramaOlay(k,m){return k==="y"?{o:"t",k:"y"}:{o:"t",k,m}}
/* Süre kovası (0–6) ya da geçersiz süreye null */
export function olcumKova(ms){
  if(typeof ms!=="number"||!isFinite(ms)||ms<0)return null;
  const s=OLCUM_AYAR.sureKova;let i=0;while(i<s.length&&ms>=s[i])i++;return i;
}
/* Okutmadan sonuca süre (C-21): k "b" barkod, "c" cihaz içi okuma, "g" Google okuması. Geçersizse null (gönderilmez) */
export function olcumSureOlay(k,ms){const z=olcumKova(ms);return SURE_K.has(k)&&z!=null?{o:"s",k,z}:null}
/* Barkod araması sonuçlandı (C-20): ülke ayarı (B-05; uygulamanın listesinde değilse ya da seçilmemişse "-"), içerik bulundu mu */
export function olcumUlkeOlay(ulke,bulundu){return {o:"u",u:ULKE.has(ulke)?ulke:"-",s:bulundu?"b":"y"}}
/* Beklenmedik hata (ONYUZ-10, kullanıcı kararı 28.12.2026): yalnız hata türü ve dosya:satır; ileti, etiket metni ve kişisel bilgi gitmez.
   Tür sabit listeden (listede olmayan ad "Error" yazılır: özel ada metin karışamaz), dosya bizim adlarımızın biçiminde. Yer yoksa null (gönderilmez). */
const HATA_TUR=new Set(["Error","TypeError","ReferenceError","RangeError","SyntaxError","URIError","EvalError","AggregateError","AbortError","DataCloneError","DataError","EncodingError",
  "InvalidAccessError","InvalidStateError","NetworkError","NotAllowedError","NotFoundError","NotReadableError","NotSupportedError","OperationError","QuotaExceededError","SecurityError","TimeoutError"]);
const HATA_YER=/^[a-z0-9_]{1,40}\.(js|html):\d{1,5}$/;
export function olcumHataOlay(tur,adres,satir){
  const d=String(adres||"").split(/[?#]/)[0],ad=d?(d.split("/").pop()||"index.html"):"",y=ad+":"+satir;
  return HATA_YER.test(y)?{o:"h",h:HATA_TUR.has(tur)?tur:"Error",y}:null;
}
/* Yakalanmamış söz reddinin yeri: yığındaki ilk bizim dosyamız ("…/js/x.js:12:34"; Chromium ve WebKit yazımı) → [adres, satır] ya da null */
export function olcumYigin(yigin,kok){
  const re=/([a-z][a-z0-9+.-]*:\/\/[^\s()@]+?):(\d+):\d+/gi;let m;
  while((m=re.exec(String(yigin||""))))if(kok&&m[1].startsWith(kok))return [m[1],+m[2]];
  return null;
}
/* Olayın sorgu metni (gövdesiz istek; sendBeacon) */
export function olcumSorgu(ol){return ["o","k","m","u","s","z","h","y","ilk"].filter(a=>ol[a]!=null).map(a=>a+"="+encodeURIComponent(ol[a])).join("&")}

/* Worker: sorgudan sayılacak satır {gun, ad} ya da null (geçersiz). q: URLSearchParams gibi get(ad) olan nesne.
   Bilinmeyen değer hiçbir satıra yazılmaz: toplam tablosu küçük ve tahmin edilebilir kalır. */
export function olcumAnahtar(q,simdi){
  const o=q.get("o"),bugun=olcumGun(simdi);
  if(o==="a"||o==="n")return {gun:bugun,ad:o};
  if(o==="t"){
    const k=q.get("k"),m=q.get("m");
    if(k==="y")return {gun:bugun,ad:"t:y"};
    return KAYNAKLAR.has(k)&&TURLER.has(m)?{gun:bugun,ad:"t:"+k+":"+m}:null;
  }
  if(o==="u"){
    const u=q.get("u"),s=q.get("s");
    return (u==="-"||ULKE.has(u))&&(s==="b"||s==="y")?{gun:bugun,ad:"u:"+u+":"+s}:null;
  }
  if(o==="s"){
    const k=q.get("k"),z=q.get("z");
    return SURE_K.has(k)&&/^[0-6]$/.test(z||"")&&+z<=OLCUM_AYAR.sureKova.length?{gun:bugun,ad:"s:"+k+":"+z}:null;
  }
  if(o==="h"){
    const h=q.get("h"),y=q.get("y");
    return HATA_TUR.has(h)&&HATA_YER.test(y||"")?{gun:bugun,ad:"h:"+h+":"+y}:null;
  }
  if(o==="d7"||o==="d30"){
    const ilk=q.get("ilk");if(!olcumGunGecerli(ilk))return null;
    const f=olcumFark(ilk,bugun),p=OLCUM_AYAR[o];
    return f>=p[0]&&f<=p[1]+1?{gun:ilk,ad:o}:null;   // +1: cihaz saati bir gün geride olabilir
  }
  return null;
}

/* Yönetim sayfası: satırlar [{gun, ad, n}] ve paylaşım sayacı {gun: {s, d}} → gün gün tablo ve son 7 günün özeti.
   Geri dönüş oranı yalnızca penceresi kapanmış günler için kesindir (acik7/acik30: pencere sürüyor, sayı artabilir). */
export function olcumOzet(satirlar,paylasim,simdi,gunSay){
  const bugun=olcumGun(simdi),n=gunSay||OLCUM_AYAR.gunSay,S={};
  for(const r of satirlar||[]){(S[r.gun]=S[r.gun]||{})[r.ad]=(Number(r.n)||0)}
  const gunler=[];
  for(let i=0;i<n;i++){
    const gun=olcumGun(gunMs(bugun)-i*GUN_MS),s=S[gun]||{},p=(paylasim&&paylasim[gun])||{};
    const tur={gida:0,koz:0,tem:0},kaynak={f:0,b:0,y:s["t:y"]||0};
    for(const m of TURLER)for(const k of KAYNAKLAR){const v=s["t:"+k+":"+m]||0;tur[m]+=v;kaynak[k]+=v}
    const f=olcumFark(gun,bugun);
    // C-20 ülke başına barkod (u:<ülke>:b|y), C-21 süre kovaları (s:<k>:<z>)
    const ulke={},sure={};for(const k of SURE_K)sure[k]=OLCUM_AYAR.sureKova.map(()=>0).concat([0]);
    for(const ad in s){
      const x=ad.split(":");
      if(x[0]==="u"&&x.length===3&&(x[2]==="b"||x[2]==="y")){(ulke[x[1]]=ulke[x[1]]||{b:0,y:0})[x[2]]+=s[ad]}
      else if(x[0]==="s"&&x.length===3&&SURE_K.has(x[1])&&/^[0-6]$/.test(x[2]))sure[x[1]][+x[2]]+=s[ad];
    }
    gunler.push({gun,aktif:s.a||0,yeni:s.n||0,tarama:kaynak.f+kaynak.b+kaynak.y,tur,kaynak,
      paylasim:(Number(p.s)||0)+(Number(p.d)||0),d7:s.d7||0,d30:s.d30||0,acik7:f<=OLCUM_AYAR.d7[1],acik30:f<=OLCUM_AYAR.d30[1],ulke,sure});
  }
  const son7=gunler.slice(0,7),top=(l,a)=>l.reduce((x,g)=>x+g[a],0);
  // Kesinleşmiş geri dönüş: penceresi kapanmış günlerin toplamı (yeni cihazı olmayan gün oranı etkilemez)
  const oran=(a,acik)=>{const l=gunler.filter(g=>!g[acik]&&g.yeni);const y=top(l,"yeni");return y?{oran:top(l,a)/y,yeni:y,gun:l.length}:null};
  const ozet={aktif:top(son7,"aktif"),yeni:top(son7,"yeni"),tarama:top(son7,"tarama"),paylasim:top(son7,"paylasim"),
    tur:{gida:0,koz:0,tem:0},kaynak:{f:0,b:0,y:0},d7:oran("d7","acik7"),d30:oran("d30","acik30")};
  for(const g of son7){for(const m in ozet.tur)ozet.tur[m]+=g.tur[m];for(const k in ozet.kaynak)ozet.kaynak[k]+=g.kaynak[k]}
  // Ülke başına barkod bulunma oranı: penceredeki bütün günler (oran için hacim gerekir). "-" (ülke seçilmemiş) hiçbir zaman geçmez.
  const U={};
  for(const g of gunler)for(const u in g.ulke){const x=U[u]=U[u]||{u,b:0,y:0};x.b+=g.ulke[u].b;x.y+=g.ulke[u].y}
  ozet.ulke=Object.values(U).map(x=>{const n=x.b+x.y,oran=n?x.b/n:null,yeterli=n>=OLCUM_AYAR.ulkeEnAz;
    return {...x,n,oran,yeterli,gecti:yeterli&&x.u!=="-"&&oran>=OLCUM_AYAR.barkodEsik}}).sort((a,b)=>b.n-a.n||(a.u<b.u?-1:1));
  // Süre: son 7 gün (yavaşlayan değişiklik çabuk görünsün); hedefAlti = üst sınırı hedefi aşmayan kovalar
  ozet.sure={};
  for(const k of SURE_K){
    const kova=OLCUM_AYAR.sureKova.map(()=>0).concat([0]);for(const g of son7)g.sure[k].forEach((v,i)=>{kova[i]+=v});
    const n=kova.reduce((a,b)=>a+b,0),hedefAlti=kova.reduce((a,v,i)=>a+(i<OLCUM_AYAR.sureKova.length&&OLCUM_AYAR.sureKova[i]<=OLCUM_AYAR.sureHedef[k]?v:0),0);
    ozet.sure[k]={kova,n,hedefAlti,oran:n?hedefAlti/n:null,hedef:OLCUM_AYAR.sureHedef[k]};
  }
  // ONYUZ-10: son 7 günün hataları, çoktan aza (en çok 30 satır)
  const H={},bas=gunler[Math.min(6,gunler.length-1)].gun;
  for(const r of satirlar||[])if(String(r.ad).startsWith("h:")&&r.gun>=bas)H[r.ad.slice(2)]=(H[r.ad.slice(2)]||0)+(Number(r.n)||0);
  ozet.hata=Object.keys(H).map(k=>{const i=k.indexOf(":");return {tur:k.slice(0,i),yer:k.slice(i+1),n:H[k]}}).sort((a,b)=>b.n-a.n||(a.yer<b.yer?-1:1)).slice(0,30);
  return {bugun,gunler,ozet};
}
