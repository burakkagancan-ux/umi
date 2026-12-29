// C-22 ve W-09 ölçümlerinin ortak sayacı: OFF'un referans metinden kendi ayrıştırdığı bulgular ve bir okumanın kaçırdıkları.
// Tanım ve gerekçe: test/olcum_c22.js başı.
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
module.exports={norm,kac,var_,bulgular,eksikler};
