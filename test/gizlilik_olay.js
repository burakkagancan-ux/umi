// Gizlilik sayfası ile gönderilen ölçüm olayları (gözlem 0215): node test/gizlilik_olay.js
// Google Analytics'e giden her olay ve her parametresi koddan okunur; test/veri/gizlilik_olay.json'da karşılığı olan söz sayfanın
// kayıtlı metninde geçmelidir. Yeni olay ya da parametre eklenip gizlilik sayfası unutulursa burada düşer. Ağa çıkmaz; yayındaki sayfa
// değişince kayıt elle yenilenir (JSON'daki "okundu").
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'..'),V=JSON.parse(fs.readFileSync(path.join(__dirname,'veri/gizlilik_olay.json'),'utf8'));
let n=0,fail=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('HATA',m)}};
const js=fs.readdirSync(path.join(K,'js')).filter(f=>f.endsWith('.js')).map(f=>[f,fs.readFileSync(path.join(K,'js',f),'utf8')]);
const kaynak=js.find(x=>x[0]==='uygulama_olcum.js')[1];

// Çağrının ikinci bağımsız değişkeni (iç içe parantez/süslü sayılarak)
function cagrilar(s){
  const r=[];
  for(const m of s.matchAll(/\bfa(?:Gonder|Olay)\(\s*(?:"([a-z_]+)"|(\w+))/g)){
    if(/function\s+$/.test(s.slice(Math.max(0,m.index-10),m.index)))continue;
    let i=m.index+m[0].length,d=1;const bas=i;for(;d&&i<s.length;i++){if('([{'.includes(s[i]))d++;else if(')]}'.includes(s[i]))d--}
    r.push({ad:m[1]||null,degisken:m[2]||null,p:s.slice(bas,i-1)});
  }
  return r;
}
const alanlar=p=>[...new Set([...p.matchAll(/[{,]\s*([a-z_]+)\s*:/g)].map(m=>m[1]))].sort();
ok(JSON.stringify(cagrilar('faGonder("x",a?{b:1,c:f(2,{d:3})}:{b:2});').map(x=>[x.ad,alanlar(x.p)]))==='[["x",["b","c","d"]]]','ölçer: çağrının alanları okunamadı');

const L=/var FA_OLAYLAR=\[([^\]]*)\]/.exec(kaynak),izinli=L?[...L[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]):[];
ok(izinli.length>0,'FA_OLAYLAR okunamadı');
const gonderilen={};
for(const [f,s] of js)for(const c of cagrilar(s)){
  // Adı değişken olan tek çağrı, sarmalayıcının kendisi (faGonder → faOlay)
  if(!c.ad){ok(f==='arayuz_olcum.js'&&c.degisken==='ad',f+': olay adı sabit yazılmalı, koddan okunamıyor ('+c.degisken+')');continue}
  if(!izinli.includes(c.ad))continue;   // listede olmayan olay gönderilmez (faOlay süzer)
  (gonderilen[c.ad]=gonderilen[c.ad]||new Set());alanlar(c.p).forEach(a=>gonderilen[c.ad].add(a));
}
ok(izinli.slice().sort().join()===Object.keys(gonderilen).sort().join(),'FA_OLAYLAR ile gönderilen olaylar aynı değil: '+izinli+' / '+Object.keys(gonderilen));
ok(izinli.slice().sort().join()===Object.keys(V.olaylar).sort().join(),'gizlilik kaydındaki olaylar kodla aynı değil: '+Object.keys(V.olaylar));
// SDK'ya başka yoldan olay gitmez: logEvent ve ekran adı yalnız bu dosyada, birer yerde
for(const c of ['logEvent','setCurrentScreen'])ok(js.reduce((a,[,s])=>a+(s.match(new RegExp('faCagir\\("'+c+'"|\\.'+c+'\\(','g'))||[]).length,0)===1,c+' tam bir yerden çağrılmalı');
const dogrula=(yer,k)=>['en','tr'].forEach(d=>ok(typeof k[d]==='string'&&k[d].length>5&&V.metin[d].includes(k[d]),yer+' ('+d+'): sayfa metninde geçmiyor: '+k[d]));
dogrula('ekran adı',V.ekran);
const yok=[];
for(const [ad,p] of Object.entries(V.olaylar)){
  ok(Object.keys(p).sort().join()===[...(gonderilen[ad]||[])].sort().join(),ad+': parametreler kodla aynı değil: kayıt '+Object.keys(p)+', kod '+[...(gonderilen[ad]||[])]);
  for(const [a,k] of Object.entries(p))if(k==='sayfada_yok')yok.push(ad+'.'+a);else dogrula(ad+'.'+a,k);
}
// Sayfanın söylemediği bilgi: yalnız açık borç olarak yazılmış olan (TEKNIK_BORC.md); yenisi eklenemez
const borc=fs.readFileSync(path.join(K,'TEKNIK_BORC.md'),'utf8');
ok(yok.every(x=>x==='barkod_sonuc.ulke'),'gizlilik sayfasında anlatılmayan yeni bilgi: '+yok);
yok.forEach(x=>ok(borc.includes('`'+x+'`'),x+': sayfada yok ama TEKNIK_BORC.md\'de de yazmıyor'));
console.log(n+' gizlilik/olay denetimi (sayfada olmayan '+yok.length+'), '+fail+' hata');process.exit(fail?1:0);
