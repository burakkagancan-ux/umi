// C-22 çok dilli okuma ölçümü (belgeler/mimari/okuma.md §5; CI'da değil). Girdi: test/uret_c22.js'in indirdiği set (<set>/<dil>/liste.json:
// referans içerik metni + OFF'un yayınladığı Google Vision metni) ve uygulama/test/olcum_c22.sh'in cihaz içi okuması (<set>/<dil>/cihaz.json).
// Soru: karma yol (cihaz güveni ≥ eşik → cihaz metni, altı → Google; js/yerel_oku.js) her dilde Google'dan fazla bulgu kaçırıyor mu?
// Bulgu (dilden bağımsız, OFF'un referans metni kendi ayrıştırmasından; ne Umi'nin ne ajanların yazdığı bir beklenti):
//   - alerjen: OFF'un ingredients_text_with_allergens_<dil>'de işaretlediği sözcük, etiketteki yazımıyla ("blé", "protéines de lait")
//   - katkı: OFF'un E koduna bağladığı içerik (E330), referans metinde adıyla ("acide citrique") ya da koduyla geçiyorsa;
//     okumada adı ya da kodu geçerse bulunmuş sayılır
//   Eşleşme: küçük harf, aksanlar ve ı/i farkı yok sayılır, boşluk ve satır sonu tek boşluk, satır sonundaki tire birleşir, harf/rakam sınırında.
// Türkçe ve İngilizcede ayrıca Umi'nin kendi analiziyle bulgu (test/olcum_foto.js bulgu: alerjen + dikkat/uyarı katkı; 17.12.2026 ölçümüyle aynı).
// Ek ölçü: referans sözcük kapsaması (referanstaki ≥ 3 harfli sözcüklerin okumada geçme oranı).
// --duzelt: cihaz metni önce test/c22_duzelt.js ile düzeltilir (sözlük uygulamanın verisinden); zarar ölçüsü: aynı düzeltme referans metne
//   uygulanınca değişen sözcük, kaybolan OFF bulgusu, Umi analizinde (tr/en) eklenen ya da kaybolan bulgu (referans doğru kabul edilir).
// Kullanım: node test/olcum_c22.js <set> [--esik 0.80] [--duzelt] [--enkisa 5] [--json çıktı.json]
const fs=require('fs'),path=require('path');
const arg=process.argv.slice(2),sec=(ad,v)=>{const i=arg.indexOf(ad);if(i<0)return v;const x=arg[i+1];arg.splice(i,2);return x};
const DZ=arg.includes('--duzelt');if(DZ)arg.splice(arg.indexOf('--duzelt'),1);
const ENKISA=+sec('--enkisa',5);
const ESIK=+sec('--esik',0.80),JSONC=sec('--json',''),SET=path.resolve(arg[0]||'');
if(!arg[0]){console.error('kullanım: node test/olcum_c22.js <set> [--esik 0.80] [--json çıktı.json]');process.exit(2)}
const ESIKLER=[0.5,0.6,0.7,0.75,0.8,0.85,0.9,0.95,1.01];

// Umi'nin analizi (yalnız tr/en anlamlı); yükleyici konsola yazar, susturulur
const sus=console.log;console.log=()=>{};
Object.assign(globalThis,require('./yukle.js'));
const {bulgu:umiBulgu}=require('./olcum_foto.js');
console.log=sus;
const DZM=require('./c22_duzelt.js');
const DZS=DZ?DZM.duzeltSozluk(DZM.duzeltAdlar(JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','e_kodlari.json'),'utf8')),
  JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','bilesenler.json'),'utf8'))),{enKisa:ENKISA}):null;
const ZARAR={ref:0,refSoz:0,refKayip:0,umiFazla:0,umiEksik:0,cihazSoz:0,ornek:[],dil:{},umiOrnek:[]};

function norm(s){
  return String(s||'').replace(/-\s*\n\s*/g,'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/ı/g,'i')
    .replace(/\be[\s-]+(\d{3})/g,'e$1').replace(/\s+/g,' ').trim();
}
const kac=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function var_(metinN,terim){const t=norm(terim);if(!t)return false;return new RegExp('(?<![\\p{L}\\p{N}])'+kac(t)+'(?![\\p{L}\\p{N}])','u').test(metinN)}
/* Etiketin bulguları: [{ad, yazimlar}] — okumada yazımlardan biri geçerse bulunmuş */
function bulgular(e){
  const refN=norm(e.ref),o=[],gorulen=new Set();
  for(const a of e.alerjen||[]){const n=norm(a);if(!n||gorulen.has('a:'+n)||!var_(refN,a))continue;gorulen.add('a:'+n);o.push({ad:'alerjen:'+n,yazimlar:[a]})}
  const K={};
  for(const k of e.katki||[]){(K[k.id]=K[k.id]||new Set()).add(k.text)}
  for(const id of Object.keys(K)){
    const yaz=[...K[id]].filter(t=>var_(refN,t));
    const kod=id.replace(/^e/,'E');
    if(var_(refN,kod))yaz.push(kod);
    if(yaz.length)o.push({ad:'katki:'+id,yazimlar:[...new Set(yaz.concat([kod]))]});
  }
  return o;
}
const eksikler=(B,metin)=>{const n=norm(metin);return B.filter(b=>!b.yazimlar.some(y=>var_(n,y))).map(b=>b.ad)};
const umiEksik=(ref,metin)=>{const r=umiBulgu(ref),a=umiBulgu(metin);return {n:r.size,eksik:[...r].filter(x=>!a.has(x)&&!(/\?$/.test(x)&&a.has(x.slice(0,-1))))}};
function kapsama(ref,metin){
  const rs=[...new Set(norm(ref).split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>=3))];if(!rs.length)return null;
  const ms=new Set(norm(metin).split(/[^\p{L}\p{N}]+/u));return rs.filter(w=>ms.has(w)).length/rs.length;
}

const diller=fs.readdirSync(SET).filter(d=>fs.existsSync(path.join(SET,d,'liste.json'))).sort();
const S={esik:ESIK,set:SET,tarih:new Date().toISOString().slice(0,10),diller:{}},TUM=[];
for(const d of diller){
  const L=JSON.parse(fs.readFileSync(path.join(SET,d,'liste.json'),'utf8')),cf=path.join(SET,d,'cihaz.json');
  if(!fs.existsSync(cf)){console.log(`${d}: cihaz.json yok (uygulama/test/olcum_c22.sh), atlandı`);continue}
  const C=JSON.parse(fs.readFileSync(cf,'utf8')),F=[];
  for(const e of L.etiketler){
    let c=C[e.ad+'.jpg'];if(!c||c.hata)continue;
    if(DZ){const dc=DZM.duzelt(c.text,DZS);ZARAR.cihazSoz+=dc.degisen.length;c={...c,text:dc.metin};
      const dr=DZM.duzelt(e.ref,DZS);ZARAR.ref++;ZARAR.refSoz+=dr.degisen.length;
      if(dr.degisen.length&&ZARAR.ornek.length<40)ZARAR.ornek.push(d+' '+e.ad+': '+dr.degisen.map(x=>x.join('→')).join(', '));
      ZARAR.refKayip+=eksikler(bulgular(e),dr.metin).length;
      {const z=ZARAR.dil[d]=ZARAR.dil[d]||{soz:0,kayip:0};z.soz+=dr.degisen.length;z.kayip+=eksikler(bulgular(e),dr.metin).length}
      if(d==='tr'||d==='en'){const a=umiBulgu(e.ref),b=umiBulgu(dr.metin),fz=[...b].filter(x=>!a.has(x)),ek=[...a].filter(x=>!b.has(x));ZARAR.umiFazla+=fz.length;ZARAR.umiEksik+=ek.length;
        if(fz.length||ek.length)ZARAR.umiOrnek.push(d+' '+e.ad+': eklenen ['+fz+'] kaybolan ['+ek+'] düzeltme: '+dr.degisen.map(x=>x.join('→')).join(', '))}}
    const B=bulgular(e),umi=d==='tr'||d==='en';
    // Ölçerin kendini sınaması: referans metin kendi bulgularının hiçbirini kaçırmaz; bir bulgunun yazımları silinmiş metin onu kaçırır
    if(eksikler(B,e.ref).length){console.error('ÖLÇER BOZUK: '+e.ad+' referans kendi bulgusunu kaçırıyor: '+eksikler(B,e.ref));process.exit(3)}
    if(B.length){const sil=B[0].yazimlar.reduce((m,y)=>m.replace(new RegExp(kac(y),'gi'),' '),e.ref);
      if(!eksikler(B,sil).includes(B[0].ad)&&B[0].yazimlar.every(y=>!var_(norm(sil),y))){console.error('ÖLÇER BOZUK: '+e.ad+' silinen bulgu bulunmuş sayıldı: '+B[0].ad);process.exit(3)}}
    const f={ad:e.ad,dil:d,n:B.length,g:eksikler(B,e.google),c:eksikler(B,c.text),guven:+c.guven||0,bos:!String(c.text).trim(),ms:c.ms,
      kapG:kapsama(e.ref,e.google),kapC:kapsama(e.ref,c.text),diller:c.diller};
    if(umi){const ug=umiEksik(e.ref,e.google),uc=umiEksik(e.ref,c.text);f.umi={n:ug.n,g:ug.eksik,c:uc.eksik}}
    F.push(f);TUM.push(f);
  }
  S.diller[d]={etiket:F.length,istenen:L.istenen,aday:L.aday,atlanan:(L.atlanan||[]).length,cihazDiller:(F[0]||{}).diller,F};
}

const karma=(F,T)=>F.reduce((n,f)=>n+(f.bos||f.guven<T?f.g.length:f.c.length),0);   // js/yerel_oku.js yerelGuvenli: boş ya da eşik altı → Google
const karmaU=(F,T)=>F.reduce((n,f)=>n+(f.bos||f.guven<T?f.umi.g.length:f.umi.c.length),0);
const giden=(F,T)=>F.filter(f=>f.bos||f.guven<T).length;
const top=(F,k)=>F.reduce((n,f)=>n+(typeof f[k]==='number'?f[k]:f[k].length),0);
const ort=(F,k)=>{const l=F.map(f=>f[k]).filter(x=>x!=null);return l.length?l.reduce((a,b)=>a+b,0)/l.length:null};
const yz=(x,y)=>y?Math.round(100*x/y)+'%':'-';
const ortanca=l=>{l=l.filter(x=>x!=null).sort((a,b)=>a-b);return l.length?l[l.length>>1]:null};

console.log(`C-22 ölçümü (${S.tarih}), set ${SET}; karma eşik ${ESIK}`+(DZ?`; cihaz metni düzeltildi (test/c22_duzelt.js, en kısa ${ENKISA} harf, sözlük ${DZS.bicim.size} sözcük)`:''));
console.log('Bulgu: OFF\'un referans metinde işaretlediği alerjen sözcükleri + E koduna bağlı katkılar. Kaçırılan = referansta var, okumada yok.\n');
console.log('dil  etiket  bulgu  Google  cihaz  karma  Google\'a giden  kapsama G/C   cihaz dilleri');
const satir=[];
for(const d of Object.keys(S.diller)){
  const F=S.diller[d].F;if(!F.length)continue;
  const r={dil:d,etiket:F.length,bulgu:top(F,'n'),g:top(F,'g'),c:top(F,'c'),k:karma(F,ESIK),giden:giden(F,ESIK),kapG:ort(F,'kapG'),kapC:ort(F,'kapC'),diller:(S.diller[d].cihazDiller||[]).join(',')};
  satir.push(r);
  console.log(`${d.padEnd(5)}${String(r.etiket).padStart(6)}${String(r.bulgu).padStart(7)}${String(r.g).padStart(8)}${String(r.c).padStart(7)}${String(r.k).padStart(7)}${(r.giden+' ('+yz(r.giden,r.etiket)+')').padStart(16)}   ${(r.kapG*100).toFixed(0)}/${(r.kapC*100).toFixed(0)}%`.padEnd(70)+r.diller+(r.k>r.g?'   ← karma Google\'dan fazla kaçırıyor':''));
}
const T={etiket:TUM.length,bulgu:top(TUM,'n'),g:top(TUM,'g'),c:top(TUM,'c'),k:karma(TUM,ESIK),giden:giden(TUM,ESIK)};
console.log(`HEPSİ${String(T.etiket).padStart(6)}${String(T.bulgu).padStart(7)}${String(T.g).padStart(8)}${String(T.c).padStart(7)}${String(T.k).padStart(7)}${(T.giden+' ('+yz(T.giden,T.etiket)+')').padStart(16)}`);
const kotu=satir.filter(r=>r.k>r.g).map(r=>`${r.dil} (+${r.k-r.g})`);
console.log(`\nKarma (${ESIK}) Google'dan fazla kaçıran dil: ${kotu.length?kotu.join(', '):'yok'}`);

console.log('\nEşik taraması (bütün diller): eşik  Google\'a giden  karma kaçırılan  (yalnız Google '+T.g+', yalnız cihaz '+T.c+')');
for(const e of ESIKLER)console.log(`  ${e.toFixed(2)}  ${String(giden(TUM,e)).padStart(5)} (${yz(giden(TUM,e),TUM.length)})`.padEnd(30)+karma(TUM,e)+(e===ESIK?'   ← uygulamadaki':''));

const UF=TUM.filter(f=>f.umi);
if(UF.length){
  console.log('\nUmi\'nin kendi analiziyle (yalnız tr, en): dil  etiket  bulgu  Google  cihaz  karma');
  for(const d of ['tr','en']){const F=UF.filter(f=>f.dil===d);if(!F.length)continue;
    console.log(`  ${d}  ${F.length}  ${F.reduce((n,f)=>n+f.umi.n,0)}  ${F.reduce((n,f)=>n+f.umi.g.length,0)}  ${F.reduce((n,f)=>n+f.umi.c.length,0)}  ${karmaU(F,ESIK)}`)}
}
console.log(`\nCihaz süresi (bu Mac, fotoğraf başına, parçalı okuma dahil): ortanca ${ortanca(TUM.map(f=>f.ms))} ms, en uzun ${Math.max(...TUM.map(f=>f.ms||0))} ms`);
console.log('\nCihazın Google\'dan fazla kaçırdığı ve güveni eşiğin üstünde olan (karma yolun kaçırdıkları) etiketler:');
for(const f of TUM.filter(f=>!f.bos&&f.guven>=ESIK&&f.c.length>f.g.length))
  console.log(`  ${f.dil} ${f.ad} güven ${f.guven.toFixed(2)}: cihaz eksik [${f.c}] Google eksik [${f.g}]`);
if(DZ){
  console.log(`\nDüzeltme: cihaz metninde ${ZARAR.cihazSoz} sözcük değişti. Zarar (aynı düzeltme ${ZARAR.ref} referans metne): ${ZARAR.refSoz} sözcük değişti, `+
    `${ZARAR.refKayip} OFF bulgusu kayboldu; Umi analizinde (tr/en) ${ZARAR.umiFazla} bulgu eklendi, ${ZARAR.umiEksik} kayboldu`);
  console.log('  dil başına (referansta değişen sözcük / kaybolan OFF bulgusu): '+Object.entries(ZARAR.dil).map(([d,z])=>d+' '+z.soz+'/'+z.kayip).join(', '));
  for(const o of ZARAR.umiOrnek)console.log('  Umi: '+o);
  for(const o of ZARAR.ornek.slice(0,8))console.log('  '+o);
}
if(JSONC)fs.writeFileSync(JSONC,JSON.stringify({...S,ozet:{satir,hepsi:T}},null,1));
