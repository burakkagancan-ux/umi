// Arayüz takımının makineyi kullanma sınırı (gözlem 0323, 28.12.2026): kaç grup aynı anda koşar ve ikinci takım koşusu ne yapar.
// İki ağaçta aynı anda koşan iki takım (ya da derleme sürerken koşan takım) zaman aşımlarıyla düşüyordu; düşen denetim uygulamanın değil
// makinenin durumunu gösteriyordu.
const fs=require('fs'),os=require('os'),path=require('path');
const KILIT=path.join(os.tmpdir(),'umi_arayuz_takimi.kilit');
// ARAYUZ_ESZAMAN verilmişse o; yoksa boştaki işlemci: işlemci sayısı − son bir dakikanın yükü, en az 2, en çok işlemci sayısı.
// (Boş bellek ölçüt değil: macOS önbelleği dolu sayar, os.freemem hep düşük çıkar.)
function eszaman({env=process.env,islemci=os.cpus().length,yuk=os.loadavg()[0]}={}){
  const v=parseInt(env.ARAYUZ_ESZAMAN,10);
  if(v>=1)return v;
  return Math.max(2,Math.min(islemci,islemci-Math.floor(yuk)));
}
const yasiyor=pid=>{try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}};
// Makinede tek takım: kilit dosyasında koşan sürecin numarası durur. Sahibi ölmüş kilit devralınır; enCok ms sonunda beklemeden vazgeçilir
// (kilit takımı sonsuza dek durdurmasın) ve uyarıyla koşulur. Döner: kilidi bırakan işlev; süreç çıkarken kendiliğinden bırakılır.
async function kilitAl({dosya=KILIT,enCok=20*60e3,aralik=1000,pid=process.pid,yaz=m=>console.log(m)}={}){
  const son=Date.now()+enCok;let soylendi=false;
  const oku=()=>{try{return parseInt(fs.readFileSync(dosya,'utf8'),10)}catch(e){return NaN}};
  for(;;){
    try{fs.writeFileSync(dosya,String(pid),{flag:'wx'});
      const birak=()=>{if(oku()===pid)try{fs.unlinkSync(dosya)}catch(e){}};
      process.once('exit',birak);return birak}
    catch(e){if(e.code!=='EEXIST'){yaz('not: takım kilidi kurulamadı ('+e.code+'), kilitsiz koşuluyor');return()=>{}}}
    const s=oku();
    if(!yasiyor(s)&&oku()===s||Number.isNaN(s)&&bayat(dosya)){try{fs.unlinkSync(dosya)}catch(e){}continue}
    if(Date.now()>=son){yaz('not: başka bir arayüz takımı hâlâ koşuyor (süreç '+s+'); beklemeden vazgeçildi');return()=>{}}
    if(!soylendi){soylendi=true;yaz('başka bir arayüz takımı koşuyor (süreç '+s+'), bitmesi bekleniyor')}
    await new Promise(r=>setTimeout(r,aralik));
  }
}
// İçi henüz yazılmamış kilit (oluşturma ile yazma arası) bayat sayılmaz; 5 sn'den eskiyse yarım kalmıştır
const bayat=f=>{try{return Date.now()-fs.statSync(f).mtimeMs>5000}catch(e){return false}};
module.exports={eszaman,kilitAl,KILIT};
