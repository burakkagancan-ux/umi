// Çevrimdışı açılış: sayfaların ve arayüz kodunun yüklediği her yerel dosya sw.js CORE listesinde olmalı. Dile ve sayfaya bağlı dosyalar
// (seçili dil, ansiklopedi madde sayfaları) CORE'da olmaz, sayfa açılınca iner (sw.js DINAMIK). Kurulumda inen toplam boyut bütçeyi aşmaz.
// Çalıştır: node test/onbellek.js
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..');
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('HATA',m)}};
const sw=fs.readFileSync(path.join(R,'sw.js'),'utf8'),core=new Set((/const CORE = \[([\s\S]*?)\];/.exec(sw)[1].match(/"([^"]+)"/g)||[]).map(s=>s.slice(1,-1)));
const want=new Set();
['index.html','ocr.html','ansiklopedi.html','yontem.html'].forEach(p=>{
  want.add(p);
  for(const m of fs.readFileSync(path.join(R,p),'utf8').matchAll(/(?:src|href)="((?:js|fonts|data)\/[^"]+|[a-z_]+\.(?:css|webmanifest))"/g))want.add(m[1]);
});
fs.readdirSync(path.join(R,'js')).filter(f=>f.endsWith('.js')).forEach(f=>{
  for(const m of fs.readFileSync(path.join(R,'js',f),'utf8').matchAll(/"(data\/[a-z_]+\.json)"/g))want.add(m[1]);
});
// Kaynak dil (Türkçe, her dilin son yedeği) ve dil listesi kurulumda iner; öteki dillerin dosyaları ve madde sayfaları inmez, DINAMIK'e uyar
['i18n/diller.json','i18n/tr.json','data/ansiklopedi_tr.json'].forEach(f=>want.add(f));
const DIN=eval(/const DINAMIK = (\/.*\/);/.exec(sw)[1]),dinamik=[];
const ls=d=>fs.existsSync(path.join(R,d))?fs.readdirSync(path.join(R,d),{withFileTypes:true}):[];
ls('i18n').forEach(e=>{if(e.isFile()&&e.name.endsWith('.json')&&e.name!=='diller.json'&&e.name!=='tr.json')dinamik.push('i18n/'+e.name)});
ls('i18n/manifest').forEach(e=>{if(e.name.endsWith('.webmanifest'))dinamik.push('i18n/manifest/'+e.name)});
ls('i18n/veri').forEach(e=>{if(e.name.endsWith('.json'))dinamik.push('i18n/veri/'+e.name)});
ls('data').forEach(e=>{if(/^ansiklopedi_[a-z-]+\.json$/.test(e.name)&&e.name!=='ansiklopedi_tr.json')dinamik.push('data/'+e.name)});
(function gez(d){ls(d).forEach(e=>e.isDirectory()?gez(d+'/'+e.name):dinamik.push(d+'/'+e.name))})('data/ansiklopedi');
ok(dinamik.includes('i18n/en.json')&&dinamik.includes('data/ansiklopedi/E322.json')&&dinamik.includes('data/ansiklopedi/tr/E322.json'),'dinamik dosya listesi eksik');
dinamik.forEach(f=>{ok(!core.has(f),'dile ya da sayfaya bağlı dosya kurulumda inmemeli: '+f);ok(DIN.test(f),'sw.js DINAMIK önbelleğe almıyor: '+f)});
// İstek geldikçe önbelleğe alınanlar (kurulumu büyütmesin): barkod verisi (Open Food Facts) ve iOS barkod kütüphanesi
const ISTEKLE=new Set(['data/barkod_off.json']);ISTEKLE.forEach(f=>want.delete(f));
want.forEach(f=>{ok(core.has(f),'sw.js CORE listesinde yok: '+f);ok(fs.existsSync(path.join(R,f)),'dosya yok: '+f)});
core.forEach(f=>{if(f!=='./')ok(fs.existsSync(path.join(R,f)),'CORE listesindeki dosya yok: '+f)});
// Boyut bütçesi: kurulumda inen toplam. Aşılırsa önce dosyayı bölmeyi düşünün (YOL_HARITASI.md O-10); bütçe bilerek artırılır.
// 22.12.2026: 4,5 → 4,6 MB. Altı hattın düzeltmeleri birleşince toplam 4 750 390 bayt oldu (ana dalda 4 693 730; türetildi: sw.js CORE
// listesindeki dosyaların boyu; artışın 48 520 baytı js/). Toplamın %58'i iki kozmetik dosyası (kozmetik_inci.json 1 730 632,
// kozmetik.json 1 014 085; okundu: dosya boyu): asıl çözüm onları kurulumdan çıkarmak (TEKNIK_BORC.md O-10); çevrimdışı davranışı
// değiştirdiği için ayrı iş. Yorum kısaltarak bayt kazanmak (bir hat 452 baytı böyle kapattı) kodu okunmaz kılar, yapılmaz.
// 23.12.2026: 4,6 → 4,7 MB. Zayıf ağ (#256) ve riskli maddeler en üstte (UX-04) birleşince toplam 4 824 854 bayt oldu, 4,6 MB sınırını 1 405
// bayt aştı; UX-04'ün payı 9 256 bayt (türetildi: CORE dosyalarının boyu, origin/main e796971 ile birleşmiş dal). Asıl çözüm yine O-10.
// 23.12.2026, aynı bütçenin içinde: etkin asit kuralı (U-11-asit) 26 283 bayt ekledi, toplam 4 851 137 bayt (4,63 MB; türetildi: CORE
// dosyalarının boyu, fe1ebdd ile birleşmiş dal; çoğu js/temizlik.js 19 134 ve data/temizlik.json 6 078). Güvenlik uyarısı çevrimdışı da çalışmalı, bölünemez.
const BUTCE=4.7*1048576;let top=0;core.forEach(f=>{if(f!=='./'&&fs.existsSync(path.join(R,f)))top+=fs.statSync(path.join(R,f)).size});
ok(top<=BUTCE,'kurulumda inen toplam '+(top/1048576).toFixed(2)+' MB, bütçe '+(BUTCE/1048576)+' MB');
console.log('kurulumda inen: '+(top/1048576).toFixed(2)+' MB / '+(BUTCE/1048576)+' MB');
// ---------- Servis çalışanının davranışı (ONYUZ-02, ONYUZ-05; belgeler/mimari/etiket_oku.md "Zayıf ağ") ----------
// Gerçek sw.js, sahte ağ + önbellek + saatle koşar. Saat sanaldır: bekleme yoktur, süreler kesin ölçülür. Dosyalar depodan okunur:
// OZET'in gerçek içerikle uyuştuğu da böylece sınanır. Sürelerin beklenen değerleri sayıyla yazılır, sw.js sabitlerinden alınmaz.
const vm=require('vm'),crypto=require('crypto'),KOK='https://ornek.test/umi/';
const ozetle=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,8);
function dunya(){
  let simdi=0,no=0;const saat=[],D={ag:{},gunluk:[],onbellek:new Map(),dosya:new Map()};
  const tur=()=>new Promise(r=>setImmediate(r));
  D.saat=()=>simdi;
  // Olaylar bitene (söz çözülene) ya da en çok `ms` sanal süreye kadar ilerletir; döner {deger, sure, bitti, hata}
  D.kos=async(soz,ms)=>{const s0=simdi,o={bitti:false};soz.then(v=>{o.bitti=true;o.deger=v},h=>{o.bitti=true;o.hata=h||new Error('?')});
    for(;;){await tur();await tur();if(o.bitti)break;saat.sort((a,b)=>a.t-b.t||a.no-b.no);if(!saat.length||saat[0].t>s0+ms){simdi=s0+ms;break}const z=saat.shift();simdi=Math.max(simdi,z.t);z.f()}
    o.sure=simdi-s0;return o};
  const kur=(f,ms)=>{saat.push({t:simdi+(ms||0),f,no:++no});return no};
  const url=u=>new URL(typeof u==='string'?u:u.url,KOK).href,yolu=u=>new URL(url(u)).pathname.slice(5);
  class Yanit{static error(){return new Yanit('',{status:599})}
    constructor(g,o){o=o||{};this.g=g;this.status=o.status||200;this.ok=this.status<300;this.h=o.headers||{};this.asili=o.asili;this.headers={get:k=>this.h[k]||null}}
    clone(){return new Yanit(this.g,{status:this.status,headers:this.h,asili:this.asili})}
    arrayBuffer(){return this.asili?new Promise(()=>{}):Promise.resolve(Buffer.from(this.g))}
    async text(){if(this.asili)throw new Error('gövdesi askıda yanıt okundu');return Buffer.from(this.g).toString()}async json(){return JSON.parse(await this.text())}}
  D.oku=p=>{p=p||'index.html';if(D.dosya.has(p))return D.dosya.get(p);const f=path.join(R,p);return fs.existsSync(f)?fs.readFileSync(f):null};
  // Ağ: gecikme (ms), yavas (RegExp: yalnız bu dosyalar `gecikme` kadar gecikir), asili / govdeAsili / hataYol (RegExp), hata (durum kodu), hataKez (kaç yanıt), etag (ek), kapali. D.bozuk: önbellek 'hata' verir ya da 'asili' kalır
  const fetch=(u,o)=>{const p=yolu(u),a=D.ag;D.gunluk.push({p,cache:(o&&o.cache)||u.cache||'',t:simdi});
    if(a.asili&&a.asili.test(p))return new Promise(()=>{});
    return new Promise((r,j)=>kur(()=>{if(a.kapali)return j(new TypeError('ag yok'));
      if(a.hata&&(a.hataYol||/./).test(p||'/')&&(a.hataKez==null||a.hataKez-->0))return r(new Yanit('hata',{status:a.hata}));
      const g=D.oku(p);if(g==null)return r(new Yanit('',{status:404}));
      r(new Yanit(g,{headers:{ETag:'"'+ozetle(g)+(a.etag||'')+'"'},asili:a.govdeAsili&&a.govdeAsili.test(p)}))},!a.yavas||a.yavas.test(p)?a.gecikme||0:0))};
  const kutu=m=>{const bul=(q,o)=>{const h=url(q);if(m.has(h))return m.get(h);if(o&&o.ignoreSearch){const s=x=>x.split('?')[0];for(const[k,v]of m)if(s(k)===s(h))return v}};
    return {match:async(q,o)=>{const v=bul(q,o);return v&&v.clone()},put:async(q,r)=>{m.set(url(q),r.clone())},
      add:async q=>{const r=await fetch(q);if(!r.ok)throw new TypeError('add');m.set(url(q),r)},delete:async q=>m.delete(url(q)),keys:async()=>[...m.keys()].map(x=>({url:x}))}};
  const caches={open:async k=>{if(D.bozuk==='hata')throw new Error('önbellek bozuk');if(D.bozuk)return new Promise(()=>{});if(!D.onbellek.has(k))D.onbellek.set(k,new Map());return kutu(D.onbellek.get(k))},keys:async()=>[...D.onbellek.keys()],delete:async k=>D.onbellek.delete(k),
    match:async(q,o)=>{for(const m of D.onbellek.values()){const v=await kutu(m).match(q,o);if(v)return v}}};
  // Bir sürümün servis çalışanı. olay(): dinleyiciyi çağırır, {yanit, bekleyen}
  D.calisan=metin=>{const din={},self={registration:{scope:KOK},addEventListener:(a,f)=>{din[a]=f},navigator:{languages:D.diller||['tr-TR']},skipWaiting:async()=>{C.gecti=true},clients:{claim:async()=>{C.sahip=true}},crypto:null};
    const C={gecti:false,sahip:false,self};
    const sub={digest:async(_,b)=>new Uint8Array(crypto.createHash('sha256').update(Buffer.from(b)).digest()).buffer};self.crypto={subtle:sub};
    class Istek{constructor(u,o){this.url=url(u);this.method='GET';Object.assign(this,o||{})}}
    vm.runInNewContext(metin,{self,caches,fetch,crypto:self.crypto,location:{origin:'https://ornek.test'},URL,Request:Istek,Response:Yanit,Uint8Array,setTimeout:kur,Date:{now:()=>simdi},console});
    C.olay=(ad,x)=>{const b=[];let y=null;din[ad](Object.assign({waitUntil:p=>b.push(Promise.resolve(p)),respondWith:p=>{y=Promise.resolve(p)}},x));return {yanit:y,bekleyen:Promise.all(b)}};
    C.ac=(p,id)=>C.olay('fetch',{request:{url:KOK+p,method:'GET',mode:'navigate'},clientId:'',resultingClientId:id||'s1'}).yanit;
    C.iste=(p,id)=>C.olay('fetch',{request:{url:KOK+p,method:'GET',mode:'cors'},clientId:id||'s1',resultingClientId:''}).yanit;
    return C};
  D.adlar=()=>[...D.onbellek.keys()];
  D.icerik=async(ad,p)=>{const m=D.onbellek.get(ad),v=m&&m.get(KOK+p);return v?v.text():null};
  return D;
}
// Aynı kodun yeni sürümü: verilen dosyaların içeriği değişir, CACHE ve OZET ona göre
function yeniSurum(D,ad,dosyalar){let m=sw.replace(/const CACHE = "[^"]*"/,'const CACHE = "'+ad+'"');
  for(const[p,g]of Object.entries(dosyalar)){D.dosya.set(p,Buffer.from(g));const k=new RegExp('("'+p.replace(/[.]/g,'\\.')+'": )"[0-9a-f]+"');if(core.has(p)&&!GUN.includes(p)&&!k.test(m))throw new Error('OZET kaydı yok: '+p);m=m.replace(k,'$1"'+ozetle(g)+'"')}
  D.dosya.set('sw.js',Buffer.from(m));return m}
const AD=/const CACHE = "([^"]*)"/.exec(sw)[1],GUN=['data/tagsis.json','data/arsiv.json','data/durum.json'];
const metni=async o=>o.deger?o.deger.text():'';
async function kurulu(){const D=dunya(),C=D.calisan(sw);const k=await D.kos(C.olay('install').bekleyen,1e6);ok(k.bitti&&!k.hata,'sağlam ağda kurulum bitmeli: '+(k.hata&&k.hata.message));
  await D.kos(C.olay('activate').bekleyen,1e6);D.gunluk.length=0;return {D,C}}
const HTML=fs.readFileSync(path.join(R,'ocr.html'),'utf8'),JS='js/arayuz_ortak.js',JSM=fs.readFileSync(path.join(R,JS),'utf8');
const SENARYO={
  'kurulum: bütün dosyalar, sunucudan tazesi':async()=>{const D=dunya(),C=D.calisan(sw);await D.kos(C.olay('install').bekleyen,1e6);
    ok(C.gecti,'kurulum bitince skipWaiting');ok(D.onbellek.get(AD).size===core.size,'önbellekte '+D.onbellek.get(AD).size+' dosya, CORE '+core.size);
    ok(D.gunluk.length===core.size&&D.gunluk.every(x=>x.cache==='reload'),'kurulum HTTP önbelleğini atlamalı (reload)')},
  'sağlam ağ: ağdaki sürüm':async()=>{const {D,C}=await kurulu();D.dosya.set('ocr.html',Buffer.from('YENI'));D.dosya.set(JS,Buffer.from('YENIJS'));
    ok(await metni(await D.kos(C.ac('ocr.html'),60000))==='YENI','hızlı ağda sayfa ağdan');ok(await metni(await D.kos(C.iste(JS),60000))==='YENIJS','hızlı ağda kod ağdan');
    await D.kos(new Promise(()=>{}),1000);ok(await D.icerik(AD,JS)===JSM&&await D.icerik(AD,'ocr.html')===HTML,'yeni sürümün dosyası eski sürümün önbelleğine yazılmamalı')},
  'askı: en geç 3 sn, sonrası beklemesiz':async()=>{const {D,C}=await kurulu();D.ag={asili:/./};
    const s=await D.kos(C.ac('ocr.html?q=E250'),60000);ok(s.bitti&&s.sure>=2000&&s.sure<=3000&&await metni(s)===HTML,'askıda sayfa 2-3 sn içinde kopyadan: '+s.sure);
    const j=await D.kos(C.iste(JS),60000);ok(j.bitti&&j.sure===0&&await metni(j)===JSM,'önbellekten açılan sayfanın kodu beklemeden: '+j.sure);
    const g=await D.kos(C.iste('data/tagsis.json'),60000);ok(g.bitti&&g.sure<=3000,'günlük veri askıda kopyadan: '+g.sure);
    ok(D.gunluk.some(x=>x.p==='data/tagsis.json'),'günlük veri ağdan sorulmalı');ok(!D.gunluk.some(x=>x.p===JS),'önbellekten açılan sayfanın kodu ağdan istenmemeli')},
  'gövde askıda':async()=>{const {D,C}=await kurulu();D.ag={govdeAsili:/ocr\.html/};const s=await D.kos(C.ac('ocr.html'),60000);ok(s.bitti&&!s.deger.asili&&s.sure<=3000&&await metni(s)===HTML,'başlık gelip gövde gelmezse kopya: '+s.sure)},
  '503 ve 429':async()=>{for(const hata of [503,429]){const {D,C}=await kurulu();D.ag={hata};const s=await D.kos(C.ac('ocr.html'),60000);
    ok(s.sure<100&&await metni(s)===HTML,hata+': sayfa kopyadan');ok(await metni(await D.kos(C.iste(JS),60000))===JSM,hata+': kod kopyadan')}},
  'yalnız bir dosya 503':async()=>{const {D,C}=await kurulu();D.ag={hata:503,hataYol:/arayuz_ortak/};await D.kos(C.ac('ocr.html'),60000);ok(await metni(await D.kos(C.iste(JS),60000))===JSM,'503 dönen dosya kopyadan')},
  'gecikme 3000':async()=>{const {D,C}=await kurulu();D.ag={gecikme:3000};const s=await D.kos(C.ac('ocr.html'),60000);ok(s.sure<=3000&&await metni(s)===HTML,'3 sn gecikmede kopya: '+s.sure);
    const j=await D.kos(C.iste(JS),60000);ok(j.sure===0,'kalan dosyalar beklemeden: '+j.sure)},
  'gecikme 1000, sayfa değişmemiş':async()=>{const {D,C}=await kurulu();D.ag={gecikme:1000};const s=await D.kos(C.ac('ocr.html'),60000);ok(s.sure===1000,'ağın yanıtı beklenir: '+s.sure);
    const j=await D.kos(C.iste(JS),60000);ok(j.sure===0,'değişmeyen sayfanın kodu beklemeden: '+j.sure)},
  'gecikme 1000, yeni sürüm yayında':async()=>{const {D,C}=await kurulu();D.ag={gecikme:1000};D.dosya.set('ocr.html',Buffer.from('YENI'));D.dosya.set(JS,Buffer.from('YENIJS'));
    ok(await metni(await D.kos(C.ac('ocr.html'),60000))==='YENI','yeni sayfa ağdan');ok(await metni(await D.kos(C.iste(JS),60000))==='YENIJS','yeni sayfaya eski kod verilmemeli')},
  'sürüm karışmaz: iki sayfa':async()=>{const {D,C}=await kurulu();D.ag={asili:/./};await D.kos(C.ac('ocr.html','eski'),60000);D.ag={};D.dosya.set('ocr.html',Buffer.from('YENI'));D.dosya.set(JS,Buffer.from('YENIJS'));
    ok(await metni(await D.kos(C.iste(JS,'eski'),60000))===JSM,'ağ düzelse de önbellekten açılan sayfanın kodu aynı sürüm');
    await D.kos(C.ac('ocr.html','yeni'),60000);ok(await metni(await D.kos(C.iste(JS,'yeni'),60000))==='YENIJS','öteki sayfa ağdaki sürümle')},
  'günlük veri güncellenir':async()=>{const {D,C}=await kurulu();D.dosya.set('data/tagsis.json',Buffer.from('{"yeni":1}'));ok(await metni(await D.kos(C.iste('data/tagsis.json'),60000))==='{"yeni":1}','günlük veri ağdan');
    await D.kos(new Promise(()=>{}),100);ok(await D.icerik(AD,'data/tagsis.json')==='{"yeni":1}','günlük veri önbellekte yenilenir')},
  'internet yok':async()=>{const {D,C}=await kurulu();D.ag={kapali:true};for(const p of ['','ocr.html','index.html','ansiklopedi.html','yontem.html'])ok(await metni(await D.kos(C.ac(p),60000))===fs.readFileSync(path.join(R,p||'index.html'),'utf8'),'internetsiz '+p+' kendisi açılmalı');
    const y=await D.kos(C.ac('baska.html'),60000),m=await metni(y);ok(y.deger&&y.deger.status===503&&m.includes(tr['ortak.cevrimdisi'])&&!m.includes('<script')&&m.length<2000,'kopyası olmayan sayfa yerine başka sayfa açılmamalı')},
  'yalnız günlük veri gecikir: kod ağdan sürer':async()=>{const {D,C}=await kurulu();D.dosya.set('ocr.html',Buffer.from('YENI'));D.dosya.set(JS,Buffer.from('YENIJS'));D.ag={asili:/tagsis\.json/};
    ok(await metni(await D.kos(C.ac('ocr.html'),60000))==='YENI','ön koşul: sayfa ağdan');const g=await D.kos(C.iste('data/tagsis.json'),60000);ok(g.bitti&&g.sure>=2000&&g.sure<=3000,'günlük veri kopyadan: '+g.sure);
    ok(await metni(await D.kos(C.iste(JS),60000))==='YENIJS','ağdan açılan sayfada günlük verinin gecikmesi kodu eski sürüme düşürmemeli')},
  'yarım kurulum':async()=>{const {D,C}=await kurulu();D.ag={hata:503,hataYol:/^(js|css|data|i18n|fonts|ocr)/};const m=yeniSurum(D,'tagsis-yeni1',{[JS]:'YENIJS'}),Y=D.calisan(m);
    const k=await D.kos(Y.olay('install').bekleyen,1e6);ok(k.hata&&!Y.gecti,'yarım kurulum düşmeli, yeni sürüm devreye girmemeli');ok(D.onbellek.get(AD).size===core.size,'eski önbellek eksilmemeli');
    D.ag={kapali:true};ok(await metni(await D.kos(C.ac('ocr.html'),60000))===HTML,'yarım kurulumdan sonra internetsiz Etiket Oku');ok(await metni(await D.kos(C.iste(JS),60000))===JSM,'eski sürümün kodu');
    D.ag={};D.gunluk.length=0;const inen=D.onbellek.get('tagsis-yeni1').size;ok(inen>0,'inen dosyalar kalır');const k2=await D.kos(D.calisan(m).olay('install').bekleyen,1e6);
    ok(!k2.hata&&D.gunluk.length===core.size-inen,'yeniden deneme yalnız eksikleri indirir: '+D.gunluk.length)},
  'yarım kurulumun dosyası çalışan sürüme karışmaz':async()=>{const {D,C}=await kurulu();D.onbellek.get(AD).delete(KOK+JS);D.ag={hata:503,hataYol:/^css/};const Y=D.calisan(yeniSurum(D,'tagsis-yeni1',{[JS]:'YENIJS'}));await D.kos(Y.olay('install').bekleyen,1e6);
    ok(await D.icerik('tagsis-yeni1',JS)==='YENIJS','ön koşul: yeni kod yarım önbellekte');D.ag={kapali:true};const o=await D.kos(C.iste(JS),60000);ok(await metni(o)!=='YENIJS','başka sürümün önbelleğinden dosya verilmemeli')},
  'ara sunucu eski dosyayı verirse':async()=>{const {D}=await kurulu();const m=yeniSurum(D,'tagsis-yeni1',{[JS]:'YENIJS'});D.dosya.set(JS,Buffer.from('BAYAT'));const Y=D.calisan(m),k=await D.kos(Y.olay('install').bekleyen,1e6);
    ok(k.hata&&!Y.gecti&&await D.icerik('tagsis-yeni1',JS)===null,'özeti tutmayan dosya yeni sürüme girmemeli')},
  'görsel inmezse kurulum sürer':async()=>{const D=dunya();D.ag={hata:503,hataYol:/\.(png|woff2)$|tagsis\.json/};const C=D.calisan(sw),k=await D.kos(C.olay('install').bekleyen,1e6);ok(!k.hata&&C.gecti,'simge ya da günlük veri inmedi diye kurulum düşmemeli')},
  'kurulumda askı':async()=>{const {D}=await kurulu();D.ag={asili:/arayuz_ortak/};const Y=D.calisan(yeniSurum(D,'tagsis-yeni1',{}));const k=await D.kos(Y.olay('install').bekleyen,300000);ok(k.bitti&&k.hata,'askıda kalan dosya kurulumu sonsuza dek bekletmemeli')},
  'etkinleşme ağı beklemez':async()=>{const {D,C}=await kurulu();await D.kos(C.iste('i18n/en.json'),1000);await D.kos(C.iste('data/ansiklopedi/E322.json'),1000);await D.kos(new Promise(()=>{}),100);
    ok(await D.icerik(AD,'i18n/en.json'),'ön koşul: dinamik dosya önbellekte');const m=yeniSurum(D,'tagsis-yeni2',{'i18n/en.json':'{"yeni":1}'}),Y=D.calisan(m);D.ag={hata:503,hataYol:/tagsis\.json/};await D.kos(Y.olay('install').bekleyen,1e6);
    D.ag={asili:/./};D.gunluk.length=0;const a=await D.kos(Y.olay('activate').bekleyen,60000);ok(a.bitti&&!a.hata&&a.sure===0&&!D.gunluk.length&&Y.sahip,'etkinleşme ağa gitmeden bitmeli');
    ok(D.adlar().join()==='tagsis-yeni2','eski önbellek silinir: '+D.adlar());ok(await D.icerik('tagsis-yeni2','i18n/en.json')&&await D.icerik('tagsis-yeni2','data/ansiklopedi/E322.json'),'açılmış sayfalar yeni sürüme taşınır');
    ok(await D.icerik('tagsis-yeni2','data/tagsis.json'),'inmeyen günlük verinin eski kopyası taşınır');
    D.ag={};const o=Y.olay('fetch',{request:{url:KOK+'ocr.html',method:'GET',mode:'navigate'},clientId:'',resultingClientId:'s9'});await D.kos(o.bekleyen,1e6);
    ok(await D.icerik('tagsis-yeni2','i18n/en.json')==='{"yeni":1}','taşınan dosya sonraki açılışta tazelenir');D.gunluk.length=0;await D.kos(Y.olay('fetch',{request:{url:KOK+'ocr.html',method:'GET',mode:'navigate'},clientId:'',resultingClientId:'s10'}).bekleyen,1e6);
    ok(!D.gunluk.some(x=>x.p==='i18n/en.json'),'tazeleme bir kez yapılır')},
  // Aşağısı bağımsız bozma turunun bulguları (23.12.2026)
  'yeni sürüm yayında, tek dosya yavaş ya da bir kez 503':async()=>{for(const ag of [{gecikme:2600,yavas:/arayuz_ortak/},{hata:503,hataYol:/arayuz_ortak/,hataKez:1}]){const {D,C}=await kurulu(),H='js/arayuz_sayfa.js';yeniSurum(D,'tagsis-yeni1',{'ocr.html':'YENI',[JS]:'YENIJS',[H]:'YENIH'});
    D.ag=ag;ok(await metni(await D.kos(C.ac('ocr.html'),60000))==='YENI','ön koşul: yeni sayfa ağdan');ok(await metni(await D.kos(C.iste(JS),60000))==='YENIJS','yeni sayfanın geciken dosyası yine yeni sürüm: '+JSON.stringify(ag));
    ok(await metni(await D.kos(C.iste(H),60000))==='YENIH','sonraki dosyalar eski sürüme düşmemeli')}},
  'yeni sürüm yayında, dosya hiç gelmiyor':async()=>{const {D,C}=await kurulu();yeniSurum(D,'tagsis-yeni1',{'ocr.html':'YENI',[JS]:'YENIJS'});D.ag={asili:/arayuz_ortak/};await D.kos(C.ac('ocr.html'),60000);
    const j=await D.kos(C.iste(JS),60000);ok(j.bitti&&j.sure>=6000&&j.sure<8000&&await metni(j)===JSM,'son çare eski kopya; ağ beklenir ama sayfanın 8 sn süresinden önce: '+j.sure)},
  'yayındaki sürüm bilinmiyorsa yalnız o dosya kopyadan':async()=>{const {D,C}=await kurulu(),H='js/arayuz_sayfa.js';D.dosya.set(H,Buffer.from('YENIH'));D.ag={asili:/^sw\.js|arayuz_ortak/};await D.kos(C.ac('ocr.html'),60000);
    const j=await D.kos(C.iste(JS),60000);ok(j.sure<=3000&&await metni(j)===JSM,'geciken dosya kopyadan');ok(await metni(await D.kos(C.iste(H),60000))==='YENIH','öteki dosya ağdan')},
  'aynı sürüm yayında: bir askıdan sonra beklenmez':async()=>{const {D,C}=await kurulu();await D.kos(C.ac('ocr.html'),60000);D.ag={asili:/./};await D.kos(C.iste(JS),60000);const j=await D.kos(C.iste('js/arayuz_sayfa.js'),60000);ok(j.bitti&&j.sure===0,'kalan dosyalar beklemeden: '+j.sure)},
  'önbellek bozuk, ağ sağlam':async()=>{for(const b of ['hata','asili']){const {D,C}=await kurulu();D.bozuk=b;const s=await D.kos(C.ac('ocr.html'),60000);ok(s.bitti&&!s.hata&&s.sure<=3000&&await metni(s)===HTML,b+': sayfa ağdan açılmalı');
    const j=await D.kos(C.iste(JS),60000);ok(j.bitti&&!j.hata&&await metni(j)===JSM,b+': kod ağdan');D.ag={gecikme:1000};const y=await D.kos(C.ac('ocr.html'),60000);ok(y.bitti&&!y.hata&&y.sure<=3000&&await metni(y)===HTML,b+': yavaş ağda da açılmalı: '+y.sure)}},
  'önbellek bozuk, internet yok':async()=>{for(const b of ['hata','asili']){const {D,C}=await kurulu();D.bozuk=b;D.ag={kapali:true};const s=await D.kos(C.ac('ocr.html'),60000);ok(s.bitti&&s.deger&&s.deger.status===599,b+': boş sayfa yerine tarayıcının hata sayfası')}},
  'yarım kurulum günlük veriyi geri götürmez':async()=>{const {D,C}=await kurulu(),G='data/tagsis.json';D.dosya.set(G,Buffer.from('{"gun":1}'));const m=yeniSurum(D,'tagsis-yeni1',{[JS]:'YENIJS'});D.ag={hata:503,hataYol:/^css/};const k=await D.kos(D.calisan(m).olay('install').bekleyen,1e6);ok(k.hata,'ön koşul: ilk kurulum yarım');
    D.ag={};D.dosya.set(G,Buffer.from('{"gun":9}'));await D.kos(C.iste(G),1000);await D.kos(new Promise(()=>{}),100);ok(await D.icerik(AD,G)==='{"gun":9}','ön koşul: çalışan sürümün listesi taze');
    D.ag={hata:503,hataYol:/tagsis\.json/};const Y=D.calisan(m),k2=await D.kos(Y.olay('install').bekleyen,1e6);ok(!k2.hata,'ön koşul: kurulum tamamlandı');await D.kos(Y.olay('activate').bekleyen,1e6);
    ok(await D.icerik('tagsis-yeni1',G)==='{"gun":9}','Bakanlık listesinin yenisi kalmalı: '+await D.icerik('tagsis-yeni1',G))},
  'kök adres de özetle denetlenir':async()=>{const {D}=await kurulu();const m=yeniSurum(D,'tagsis-yeni1',{'index.html':'YENIINDEX'}),oku=D.oku;D.oku=p=>p===''?Buffer.from('BAYAT'):oku(p);const Y=D.calisan(m),k=await D.kos(Y.olay('install').bekleyen,1e6);
    ok(k.hata&&!Y.gecti&&await D.icerik('tagsis-yeni1','')===null,'"./" için eski sayfa yeni sürüme girmemeli')},
  'ETag değişir, içerik aynı':async()=>{const {D,C}=await kurulu();D.ag={gecikme:1000,etag:'-x'};await D.kos(C.ac('ocr.html'),60000);const j=await D.kos(C.iste(JS),60000);ok(j.sure===0,'yayın ETag\'i değiştirse de içerik aynıysa beklenmez: '+j.sure)},
  'güncelleme sonrası yavaş ilk açılış: metin yeni':async()=>{const {D,C}=await kurulu(),E='i18n/en.json';await D.kos(C.iste(E),1000);await D.kos(new Promise(()=>{}),100);const Y=D.calisan(yeniSurum(D,'tagsis-yeni1',{[E]:'{"yeni":1}'}));await D.kos(Y.olay('install').bekleyen,1e6);await D.kos(Y.olay('activate').bekleyen,1e6);
    ok(await D.icerik('tagsis-yeni1',E)!=='{"yeni":1}','ön koşul: eski metin taşındı');D.ag={gecikme:1000};await D.kos(Y.ac('ocr.html'),60000);ok(await metni(await D.kos(Y.iste(E),60000))==='{"yeni":1}','yeni kodla eski metin karışmamalı')},
  'yeni sürümün metni eski önbelleğe yazılmaz':async()=>{const {D,C}=await kurulu(),E='i18n/en.json',eski=D.oku(E).toString();await D.kos(C.ac('ocr.html'),1000);await D.kos(C.iste(E),1000);await D.kos(new Promise(()=>{}),100);ok(await D.icerik(AD,E)===eski,'ön koşul');
    yeniSurum(D,'tagsis-yeni1',{'ocr.html':'YENI',[E]:'{"yeni":1}'});await D.kos(C.ac('ocr.html','s2'),1000);ok(await metni(await D.kos(C.iste(E,'s2'),1000))==='{"yeni":1}','yeni sayfaya yeni metin');await D.kos(new Promise(()=>{}),5000);ok(await D.icerik(AD,E)===eski,'eski sürümün metni kalmalı')},
  'servis çalışanı yeniden başlayınca yayındaki sürüm yeniden sorulur':async()=>{const {D}=await kurulu(),E='i18n/en.json',eski=D.oku(E).toString();let C=D.calisan(sw);await D.kos(C.iste(E),1000);await D.kos(new Promise(()=>{}),5000);ok(await D.icerik(AD,E)===eski,'ön koşul');
    yeniSurum(D,'tagsis-yeni1',{[JS]:'YENIJS',[E]:'{"yeni":1}'});C=D.calisan(sw);await D.kos(C.iste(E),1000);await D.kos(new Promise(()=>{}),5000);ok(await D.icerik(AD,E)===eski,'eski sürümün metninin üstüne yazılmamalı');
    D.ag={gecikme:4000,yavas:/arayuz_ortak/};ok(await metni(await D.kos(C.iste(JS),60000))==='YENIJS','geciken dosya yeni sürümden')},
  'etkinleşmeden kalan kurulumun günlük verisi yenisinin yerine geçmez':async()=>{const {D,C}=await kurulu(),G='data/tagsis.json',Y1='tagsis-yeni1';D.dosya.set(G,Buffer.from('{"gun":1}'));const m=yeniSurum(D,Y1,{[JS]:'YENIJS'});const k=await D.kos(D.calisan(m).olay('install').bekleyen,1e6);
    ok(!k.hata&&await D.icerik(Y1,G)==='{"gun":1}','ön koşul: kurulum bitti, etkinleşmedi');D.dosya.set(G,Buffer.from('{"gun":9}'));await D.kos(C.iste(G),1000);await D.kos(new Promise(()=>{}),100);ok(await D.icerik(AD,G)==='{"gun":9}','ön koşul: çalışan sürümün listesi taze');
    D.ag={hata:503,hataYol:/tagsis\.json/};const Y=D.calisan(m),k2=await D.kos(Y.olay('install').bekleyen,1e6);ok(!k2.hata,'ön koşul: ikinci kurulum tamamlandı');await D.kos(Y.olay('activate').bekleyen,1e6);
    ok(await D.icerik(Y1,G)==='{"gun":9}','Bakanlık listesinin yenisi kalmalı: '+await D.icerik(Y1,G))},
  'sw.js bayatken yeni kod eski sürümün önbelleğine yazılmaz':async()=>{const {D,C}=await kurulu();D.dosya.set(JS,Buffer.from('YENIJS'));ok(await metni(await D.kos(C.ac('ocr.html'),60000))===HTML,'ön koşul: sayfa aynı');
    ok(await metni(await D.kos(C.iste(JS),60000))==='YENIJS','ön koşul: kod ağdan geldi');await D.kos(new Promise(()=>{}),6000);ok(await D.icerik(AD,JS)===JSM,'kurulu sürümün kodu değişmemeli')},
  'aynı adla yeniden kurulumda günlük veri kaybolmaz':async()=>{const G='data/tagsis.json';for(const ag of [{hata:503,hataYol:/^data\/(tagsis|arsiv|durum)/},{asili:/^data\/(tagsis|arsiv|durum)/}]){const {D}=await kurulu();ok(await D.icerik(AD,G),'ön koşul: liste var');
    D.ag=ag;const Y=D.calisan(sw+'\n// mantık değişti'),k=await D.kos(Y.olay('install').bekleyen,1e6);ok(!k.hata&&k.sure<=60000,'günlük veri inmese de kurulum en geç 1 dk: '+k.sure);await D.kos(Y.olay('activate').bekleyen,1e6);
    D.ag={kapali:true};const o=await D.kos(Y.iste(G),60000);ok(o.deger&&!o.hata&&(await metni(o)).length>1000,'Bakanlık listesi internetsiz de açılmalı')}},
  'sw.js bayat gelirse sayfa farkı yeni sürümü gösterir':async()=>{const {D,C}=await kurulu(),H='js/arayuz_sayfa.js',E='i18n/en.json',eski=D.oku(E).toString();await D.kos(C.iste(E),1000);await D.kos(new Promise(()=>{}),6000);
    for(const [p,g] of Object.entries({'ocr.html':'YENI',[JS]:'YENIJS',[H]:'YENIH',[E]:'{"yeni":1}'}))D.dosya.set(p,Buffer.from(g));D.ag={gecikme:2600,yavas:/arayuz_ortak/};await D.kos(C.ac('ocr.html'),60000);
    ok(await metni(await D.kos(C.iste(JS),60000))==='YENIJS','geciken dosya yeni sürümden');ok(await metni(await D.kos(C.iste(H),60000))==='YENIH','sonraki dosya da');await D.kos(C.iste(E),1000);await D.kos(new Promise(()=>{}),6000);ok(await D.icerik(AD,E)===eski,'yeni metin eski önbelleğe yazılmaz')},
  'sayfa açıkken yeni sürüm yayınlanırsa eski metin korunur':async()=>{for(const ag of [{},{hata:503,hataYol:/^sw\.js/}]){const {D,C}=await kurulu(),E='i18n/en.json',eski=D.oku(E).toString();await D.kos(C.ac('ocr.html'),1000);await D.kos(C.iste(E),1000);await D.kos(new Promise(()=>{}),6000);ok(await D.icerik(AD,E)===eski,'ön koşul');
    yeniSurum(D,'tagsis-yeni1',{[E]:'{"yeni":1}'});D.ag=ag;await D.kos(C.iste(E),1000);await D.kos(new Promise(()=>{}),6000);ok(await D.icerik(AD,E)===eski,'eski sürümün metni kalmalı: '+JSON.stringify(ag))}},
  'aynı sürümde metin yenilenir':async()=>{const {D,C}=await kurulu(),E='i18n/en.json';await D.kos(C.iste(E),1000);await D.kos(new Promise(()=>{}),6000);D.dosya.set(E,Buffer.from('{"yeni":1}'));await D.kos(C.ac('ocr.html'),1000);await D.kos(C.iste(E),1000);await D.kos(new Promise(()=>{}),6000);ok(await D.icerik(AD,E)==='{"yeni":1}','yayındaki sürüm aynıysa dil dosyası tazelenir')},
  'tazeleme başka sürümün metnini almaz':async()=>{const {D,C}=await kurulu(),E='i18n/en.json',eski=D.oku(E).toString();await D.kos(C.iste(E),1000);await D.kos(new Promise(()=>{}),6000);const Y=D.calisan(yeniSurum(D,'tagsis-yeni1',{[JS]:'V2'}));await D.kos(Y.olay('install').bekleyen,1e6);await D.kos(Y.olay('activate').bekleyen,1e6);
    ok(await D.icerik('tagsis-yeni1',E)===eski,'ön koşul: metin taşındı');yeniSurum(D,'tagsis-yeni2',{[E]:'{"v":3}'});await D.kos(Y.ac('ocr.html'),1000);await D.kos(new Promise(()=>{}),10000);ok(await D.icerik('tagsis-yeni1',E)===eski,'kurulmamış sürümün metni yazılmamalı')},
  'ilk kurulumda günlük veri yavaş inerse beklenir':async()=>{const D=dunya();D.ag={gecikme:40000,yavas:/tagsis\.json/};const k=await D.kos(D.calisan(sw).olay('install').bekleyen,1e6);ok(!k.hata&&await D.icerik(AD,'data/tagsis.json'),'cihazda başka kopya yokken Bakanlık listesi beklenmeli')},
  'kopyanın gövdesi okunamıyor':async()=>{const {D,C}=await kurulu();D.onbellek.get(AD).set(KOK+'ocr.html',{clone(){return this},arrayBuffer:()=>new Promise(()=>{}),text:async()=>'okunamadı'});D.ag={gecikme:1000};const s=await D.kos(C.ac('ocr.html'),60000);ok(s.bitti&&s.sure<=3000&&await metni(s)===HTML,'sayfa ağdan açılmalı: '+s.sure)},
  'çevrimdışı iletisinin dili':async()=>{const {D}=await kurulu();D.diller=['de-DE'];const C=D.calisan(sw);await D.kos(C.iste('i18n/en.json'),1000);await D.kos(new Promise(()=>{}),100);D.ag={kapali:true};const m=await metni(await D.kos(C.ac('baska.html'),60000));
    ok(m.includes('lang="en"')&&m.includes(JSON.parse(D.oku('i18n/en.json'))['ortak.cevrimdisi'].slice(0,12))&&m.includes('dir="auto"'),'dili inmemişse İngilizce')},
};
const tr=JSON.parse(fs.readFileSync(path.join(R,'i18n/tr.json'),'utf8'));
ok(!!tr['ortak.cevrimdisi'],'ortak.cevrimdisi metni yok');
(async()=>{
  for(const[ad,f]of Object.entries(SENARYO)){const once=n;try{await f()}catch(e){ok(false,ad+': '+e.stack.split('\n').slice(0,2).join(' '))}ok(n>once,ad+': senaryo hiçbir şey denetlemedi')}
  console.log(Object.keys(SENARYO).length+' servis çalışanı senaryosu');
  console.log(n+' önbellek denetimi, '+fail+' hata');process.exit(fail?1:0);
})();
