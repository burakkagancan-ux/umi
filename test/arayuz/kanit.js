// Düşen arayüz denetiminin kanıtı (gözlem 0276, 28.12.2026). CI'da ara sıra düşen denetimin elde kalan tek izi bir satırlık iletiydi;
// neden düştüğü ancak yeniden düşürülerek anlaşılıyordu. Denetim düştüğü anda grubun açık sayfalarından görüntü, DOM dökümü, adres ve
// konsol iletileri alınır: <dizin>/<grup>-<sıra>-<sayfa>.png / .html / .txt. Alma arka planda başlar; sayfa ya da bağlam kapatılırken
// önce bitmesi beklenir (yoksa kapanan sayfanın kanıtı kaybolur). Kanıt alınamaması testin sonucunu değiştirmez.
// Playwright izi (tracing) alınmaz: her denetimde açık kalması gerekir, takımın süresini uzatır. Grup başına en çok ENCOK düşüş kaydedilir.
const fs=require('fs'),path=require('path');
const ENCOK=5,SURE=15000;
function kanit(br,{ad,dizin,encok=ENCOK,sure=SURE}){
  const sayfalar=new Map(),suren=new Set();let sira=0;
  const bekle=()=>Promise.all([...suren]);
  const sinir=(s,p)=>{let z;return Promise.race([p,new Promise((_,r)=>{z=setTimeout(()=>r(new Error('kanıt süresi doldu')),s)})]).finally(()=>clearTimeout(z))};
  const izle=p=>{if(sayfalar.has(p))return p;
    const log=[];sayfalar.set(p,log);const yaz=m=>{log.push(m);if(log.length>200)log.shift()};
    p.on('console',m=>yaz('['+m.type()+'] '+m.text()));p.on('pageerror',e=>yaz('[sayfa hatası] '+e.message));
    p.on('close',()=>sayfalar.delete(p));
    const kapat=p.close.bind(p);p.close=async(...a)=>{await bekle();return kapat(...a)};
    return p};
  const baglam=c=>{c.on('page',izle);const kapat=c.close.bind(c);c.close=async(...a)=>{await bekle();return kapat(...a)};return c};
  const sarili=new Proxy(br,{get(h,k){
    if(k==='newContext')return async(...a)=>baglam(await h.newContext(...a));
    if(k==='newPage')return async(...a)=>izle(await h.newPage(...a));
    const v=h[k];return typeof v==='function'?v.bind(h):v}});
  function dustu(ileti){
    if(++sira>encok)return;
    const no=sira;let i=0;
    for(const [p,log] of sayfalar){
      const kok=path.join(dizin,(ad+'-'+no+'-'+(++i)).replace(/[^\p{L}\p{N}._-]+/gu,'_')),kayit=log.slice();
      const is=(async()=>{
        fs.mkdirSync(dizin,{recursive:true});
        let adres='';try{adres=p.url()}catch(e){}
        fs.writeFileSync(kok+'.txt',ileti+'\n'+adres+'\n\n'+kayit.join('\n')+'\n');
        const r=await Promise.allSettled([sinir(sure,p.screenshot({path:kok+'.png'})),sinir(sure,p.content()).then(h=>fs.writeFileSync(kok+'.html',h))]);
        const kotu=r.filter(x=>x.status==='rejected').map(x=>'kanıt eksik: '+(x.reason&&x.reason.message||x.reason));
        if(kotu.length)fs.appendFileSync(kok+'.txt','\n'+kotu.join('\n')+'\n');
      })().catch(e=>console.log('kanıt alınamadı ['+ad+']: '+e.message));
      suren.add(is);is.finally(()=>suren.delete(is));
    }
  }
  return {br:sarili,dustu,bitir:bekle};
}
module.exports={kanit,ENCOK};
