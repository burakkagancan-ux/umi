// Ekranda görünen rengi AB kayıtlarının renginden farklı olan INCI adları: {ad: renk} (JSON, stdout). degisiklik_kaydi.py okur (INC-11).
// Rengi uygulamanın kendi işlevi hesaplar (js/kozmetik.js kResult: AB kaydı + INCI bayrağı + K3 listeleri); ürün tipi seçilmemiş hâli.
const fs=require('fs'),path=require('path');
const L=require('./js/kozmetik.js');
const oku=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'data',f),'utf8'));
const K=L.buildKIndex(oku('kozmetik.json'),oku('kozmetik_inci.json')),sonuc={};
for(const s of new Set(K.map.values())){
  const renk=L.kResult(s.name,{s:s,how:'isim'},false,0,K,{}).level;
  const kayit=s.reg.reduce((a,e)=>L.KRANK[e.level]>L.KRANK[a]?e.level:a,'info');
  if(renk!==kayit)sonuc[s.name]=renk;
}
process.stdout.write(JSON.stringify(sonuc)+'\n');
