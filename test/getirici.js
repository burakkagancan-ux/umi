// Veri ve dil dosyalarının ortak getiricisi (js/dil.js jsonGetir, yenidenDene, metinGetir; js/arayuz_ortak.js getJson, getJsonDene).
// ONYUZ-04, belgeler/mimari/etiket_oku.md "Zayıf ağ". Sahte ağ + sanal saat: bekleme yok. Beklenen süreler sayıyla yazılır, koddan alınmaz.
const fs=require('fs'),path=require('path'),vm=require('vm'),R=path.join(__dirname,'..');
let n=0,fail=0;const ok=(k,m)=>{n++;if(!k){fail++;console.log('HATA '+m)}};
const D=fs.readFileSync(path.join(R,'js/dil.js'),'utf8'),A=fs.readFileSync(path.join(R,'js/arayuz_ortak.js'),'utf8');
const kes=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);if(i<0||j<0)throw new Error('bölüm yok: '+a+' … '+b);return s.slice(i,j)};
const KOD=kes(D,'var GETIR_SURE','/* Dile ve sayfaya bağlı')+kes(A,'var VERI_BEKLE',';')+';'+kes(A,'function getJson(','/* Geçici ağ')+kes(A,'function getJsonDene(','\n');

// ag(p, sıra) → {ms, durum, veri, asili, govdeAsili, kapali}
function dunya(ag,kopya){
  let simdi=0,no=0;const saat=[],istek=[],olay={},tur=()=>new Promise(r=>setImmediate(r)),govde=[];
  const kur=(f,ms)=>{saat.push({t:simdi+(ms||0),f,no:++no});return no},sil=z=>{const i=saat.findIndex(x=>x.no===z);if(i>=0)saat.splice(i,1)};
  const oge=()=>{const o={style:{},cocuk:[],setAttribute(a,v){o[a]=v},appendChild(c){o.cocuk.push(c)},remove(){const i=govde.indexOf(o);if(i>=0)govde.splice(i,1)}};return o};
  const x={console,Promise,Error,AbortController,setTimeout:kur,clearTimeout:sil,t:k=>k,
    window:{addEventListener:(a,f)=>{(olay[a]=olay[a]||[]).push(f)}},
    document:{getElementById:i=>govde.find(o=>o.id===i)||null,createElement:oge,body:{appendChild:o=>govde.push(o)}},
    fetch:(p,o)=>{const k={p,t:simdi,cache:o.cache||'',birakildi:false};istek.push(k);o.signal.addEventListener('abort',()=>{k.birakildi=true});
      const c=ag(p,istek.filter(z=>z.p===p).length,simdi)||{};if(c.asili)return new Promise(()=>{});
      return new Promise((r,j)=>kur(()=>c.kapali?j(new TypeError('ağ yok')):r({ok:!c.durum||c.durum<300,json:()=>c.govdeAsili?new Promise(()=>{}):Promise.resolve(c.veri||{ag:p})}),c.ms||1))}};
  if(kopya)x.caches={match:async p=>kopya[p]&&{json:async()=>kopya[p]}};
  vm.createContext(x);vm.runInContext(KOD,x);
  const kos=async(soz,ms)=>{const s=simdi,o={bitti:false};soz.then(v=>{o.bitti=true;o.deger=v},h=>{o.bitti=true;o.hata=h});
    for(;;){await tur();await tur();if(o.bitti)break;saat.sort((a,b)=>a.t-b.t||a.no-b.no);if(!saat.length||saat[0].t>s+ms){simdi=s+ms;break}const z=saat.shift();simdi=Math.max(simdi,z.t);z.f()}
    o.sure=simdi-s;return o};
  return {x,kos,istek,govde,olay};
}
const S={
  'sağlam ağ: tek istek':async()=>{const d=dunya(()=>({}),{a:{eski:1}}),o=await d.kos(d.x.getJsonDene('a'),1e6);ok(o.deger&&o.deger.ag==='a'&&d.istek.length===1,'ağdaki dosya, tek istek');ok(d.istek[0].cache==='no-store','veri HTTP önbelleğinden gelmemeli');
    const z=await d.kos(new Promise(()=>{}),60000);ok(!d.istek[0].birakildi,'biten istek sonradan bırakılmamalı: '+z.sure)},
  'askı: bırakılır, sınır büyür, biter':async()=>{const d=dunya(()=>({asili:true})),o=await d.kos(d.x.getJsonDene('a'),1e6);ok(o.hata&&o.hata.sure===true,'süre hatası bildirilmeli');ok(d.istek.length===3,'askıda üç istek: '+d.istek.length);
    ok(o.sure>=25000&&o.sure<=35000,'askı 25-35 sn içinde sonuçlanmalı: '+o.sure);ok(d.istek.every(k=>k.birakildi),'askıdaki istekler bırakılmalı (abort)');
    const b=d.istek.map((k,i)=>(i<2?d.istek[i+1].t:o.sure)-k.t);ok(b[1]>b[0]&&b[2]>b[1],'her denemede daha uzun beklenmeli: '+b)},
  '503: dört istek, hata metni':async()=>{const d=dunya(()=>({durum:503})),o=await d.kos(d.x.getJsonDene('a'),1e6);ok(o.hata&&!o.hata.sure&&o.hata.message==='ortak.dosya_yok','503 süre hatası değildir');ok(d.istek.length===4&&o.sure<5000,'503: dört istek, 5 sn içinde: '+d.istek.length+' '+o.sure)},
  'geçici hata düzelir':async()=>{const d=dunya((p,i)=>i<3?{durum:503}:{}),o=await d.kos(d.x.getJsonDene('a'),1e6);ok(o.deger&&d.istek.length===3,'üçüncü istekte gelir')},
  'geç ama gelen ağ':async()=>{const d=dunya(()=>({ms:11000})),o=await d.kos(d.x.getJsonDene('a'),1e6);ok(o.deger,'yanıtı 11 sn süren ağda veri sonunda gelmeli')},
  'gövde askıda':async()=>{const d=dunya((p,i)=>i<2?{govdeAsili:true}:{}),o=await d.kos(d.x.getJsonDene('a'),1e6);ok(o.deger&&o.sure<=40000,'gövdesi yarıda kalan istek bırakılıp yenilenmeli: '+o.sure)},
  'kayıtlı kopya':async()=>{for(const c of [{asili:true},{durum:503},{kapali:true}]){const d=dunya(()=>c,{a:{eski:1}}),o=await d.kos(d.x.getJsonDene('a'),1e6);ok(o.deger&&o.deger.eski===1&&d.istek.length===1,'kopya verilmeli: '+JSON.stringify(c))}
    const d=dunya(()=>({durum:503}),{}),o=await d.kos(d.x.getJsonDene('a'),1e6);ok(o.hata,'kopya yoksa hata')},
  'dil dosyaları: biri yeter':async()=>{const d=dunya(p=>p==='en'?{durum:503}:{}),o=await d.kos(d.x.metinGetir(['tr','en']),1e6);ok(o.deger&&o.deger[0].ag==='tr'&&JSON.stringify(o.deger[1])==='{}','gelen dil kullanılır, gelmeyen boş');ok(!d.govde.length,'ileti çıkmamalı')},
  'hiçbir dil dosyası gelmezse':async()=>{let acik=false;const d=dunya(()=>acik?{}:{durum:503}),soz=d.x.metinGetir(['tr','en']);let o=await d.kos(soz,5000);
    ok(!o.bitti,'metin yokken açılış sürmemeli (ham anahtar)');ok(d.govde.length===1&&d.govde[0].role==='alert'&&/yüklenemedi/.test(d.govde[0].textContent)&&/could not be loaded/.test(d.govde[0].textContent),'iki dilli ileti');
    acik=true;const b=d.govde[0].cocuk[0];ok(b&&/Yeniden dene/.test(b.textContent)&&/Try again/.test(b.textContent),'düğme iki dilli');b.onclick();o=await d.kos(soz,3000);ok(o.deger&&o.deger[0].ag==='tr'&&!d.govde.length,'düğme: metin gelir, ileti kalkar')},
  'bağlantı gelince ve kendiliğinden':async()=>{for(const yol of ['online','kendi']){let acik=false;const d=dunya(()=>acik?{}:{kapali:true}),soz=d.x.metinGetir(['tr']);await d.kos(soz,5000);ok(d.govde.length===1,yol+': ileti');acik=true;
    if(yol==='online')d.olay.online.forEach(f=>f());const o=await d.kos(soz,yol==='online'?1000:16000);ok(o.deger&&!d.govde.length,yol+': metin kendiliğinden gelmeli')}},
  'ileti yinelenmez':async()=>{const d=dunya(()=>({durum:503}));await d.kos(d.x.metinGetir(['tr']),60000);ok(d.istek.length>=6,'ön koşul: birkaç tur denendi: '+d.istek.length);ok(d.govde.length===1,'ekranda tek ileti: '+d.govde.length)},
};
(async()=>{
  for(const[ad,f]of Object.entries(S)){const once=n;try{await f()}catch(e){ok(false,ad+': '+e.stack.split('\n').slice(0,2).join(' '))}ok(n>once,ad+': hiçbir şey denetlenmedi')}
  // Ayarlar ilk çağrıdan önce tanımlı: klasik betikte sonra tanımlanan dizi ilk çağrıda undefined'dır, veri hiç istenmez
  ok(A.indexOf('var VERI_BEKLE')<A.search(/^(?!function ).*getJsonDene\("/m)&&/^(?!function ).*getJsonDene\("/m.test(A),'VERI_BEKLE ilk getJsonDene çağrısından önce tanımlı olmalı');
  // Veri ve dil dosyası ortak getiriciden geçer: süre sınırsız çıplak fetch yok (Worker istekleri ve ONYUZ-12 kapsamındaki Liste hariç)
  for(const f of ['js/dil.js','js/arayuz_ortak.js','js/arayuz_ansiklopedi.js','js/arayuz_rozet.js']){const s=fs.readFileSync(path.join(R,f),'utf8'),c=[...s.matchAll(/[^.\w]fetch\(([^,)]*)/g)].map(m=>m[1]).filter(x=>!/OCR_URL|url/i.test(x));ok(c.length===(f==='js/dil.js'?1:0),f+': ortak getirici dışında fetch: '+c)}
  console.log(n+' getirici denetimi, '+fail+' hata');process.exit(fail?1:0);
})();
