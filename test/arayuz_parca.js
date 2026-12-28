// Arayüz takımının CI parçalaması (22.12.2026, O-16): node test/arayuz_parca.js
// CI arayüz işini parçalara bölerek koşar (test.yml matrisi, ARAYUZ_PARCA=i/n; test/arayuz/parca.js). Parçalama sessizce test düşürürse
// (matristen bir parça silinir, koşucu parçayı uygulamaz, geçersiz yazım "hepsi" sayılır) CI yeşil kalır ve o testler hiç koşmaz.
// Denetlenen: (1) parcaSec parçaları ayrık, birleşimi bütün liste, sıra korunur, dağılım dengeli, geçersiz yazım hata; (2) test.yml'daki
// matris 1/n … n/n, parça ortam değişkeniyle veriliyor, bir parça düşünce ötekiler iptal olmuyor; (3) koşucu (test/arayuz.js) liste kipinde
// matristeki parçalarla çağrılınca diskteki her grup ve kabul dosyası tam bir parçada çıkıyor. Tarayıcı açılmaz, Playwright gerekmez.
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const {parcaSec}=require('./arayuz/parca.js');
const K=path.join(__dirname,'..');
let n=0,fail=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('HATA',m)}};

// 1. Saf seçim
const liste=Array.from({length:81},(_,i)=>'d'+i);
for(const p of [1,2,3,4,7,81,100]){
  const par=Array.from({length:p},(_,i)=>parcaSec(liste,(i+1)+'/'+p)),hepsi=par.flat(),boy=par.map(x=>x.length);
  ok(hepsi.length===liste.length&&new Set(hepsi).size===liste.length,p+' parça: birleşim bütün liste değil ya da yineleme var ('+hepsi.length+')');
  ok(Math.max(...boy)-Math.min(...boy)<=1,p+' parça: dağılım dengesiz ('+boy.join(',')+')');
  ok(par.every(x=>x.every((a,k)=>!k||liste.indexOf(x[k-1])<liste.indexOf(a))),p+' parça: sıra bozuldu');
}
ok(parcaSec(liste,'').length===81&&parcaSec(liste,undefined).length===81&&parcaSec(liste,null).length===81,'parça verilmeyince bütün liste dönmeli');
ok(parcaSec(liste,'1/1').length===81,'1/1 bütün liste olmalı');
for(const k of ['0/3','4/3','1/0','a/b','2','1/3/5','/3','-1/3','1.5/3',' 1/3','1/3 ','hepsi']){
  let hata=false;try{parcaSec(liste,k)}catch(e){hata=true}
  ok(hata,'geçersiz parça hata vermedi: "'+k+'"');
}

// 2. İş akışı
const yml=fs.readFileSync(path.join(K,'.github','workflows','test.yml'),'utf8');
const m=/^\s*parca:\s*\[([^\]]*)\]\s*$/m.exec(yml);
ok(!!m,'test.yml: parca matrisi yok');
const matris=m?m[1].split(',').map(s=>s.trim().replace(/^["']|["']$/g,'')):[];
ok(matris.length>=2&&matris.every((s,i)=>s===(i+1)+'/'+matris.length),'test.yml: matris 1/n … n/n değil: ['+matris.join(', ')+']');
ok(/^\s*ARAYUZ_PARCA:\s*\$\{\{\s*matrix\.parca\s*\}\}\s*$/m.test(yml),'test.yml: ARAYUZ_PARCA matristen verilmiyor');
ok(/^\s*fail-fast:\s*false\s*$/m.test(yml),'test.yml: fail-fast kapalı değil (bir parça düşünce ötekiler iptal olur, onların hatası görülmez)');
ok((yml.match(/node test\/arayuz\.js/g)||[]).length===1,'test.yml: arayüz takımı tam bir adımda koşmalı');
// Süre sınırı (gözlem 0314): zaman aşımının %70'i geçilince iş düşer; düşen denetimin kanıtı eser olarak yüklenir (gözlem 0276)
const is_=yml.slice(yml.indexOf('\n  arayuz:')),asim=+(/timeout-minutes:\s*(\d+)/.exec(is_)||[])[1],sinir=+(/-gt (\d+) \][^\n]*exit 1/.exec(is_)||[])[1];
ok(asim>0&&sinir>0&&sinir<=asim*60*.7,'test.yml: parça, zaman aşımının %70\'ini aşınca düşmeli (sınır '+sinir+' sn, zaman aşımı '+asim+' dk)');
ok(/if: failure\(\)\s+uses: actions\/upload-artifact@v\d+\s+with:\s+name: [^\n]*job-index[^\n]*\s+path: test\/arayuz_kanit\//.test(is_),'test.yml: düşen denetimlerin kanıtı (test/arayuz_kanit/) parça adıyla yüklenmiyor');
ok(/dizin:path\.join\(__dirname,'arayuz_kanit'\)/.test(fs.readFileSync(path.join(__dirname,'arayuz.js'),'utf8')),'koşucu kanıtı test/arayuz_kanit/ altına yazmıyor');

// 3. Koşucu, matristeki parçalarla: diskteki her dosya tam bir parçada
const disk=[
  ...fs.readdirSync(path.join(__dirname,'arayuz')).filter(f=>/^\d+_.*\.js$/.test(f)).map(f=>path.join('arayuz',f)),
  ...fs.readdirSync(path.join(__dirname,'kabul')).filter(f=>/^[^_].*\.js$/.test(f)).map(f=>path.join('kabul',f))].sort();
const kos=parca=>{const env={...process.env,ARAYUZ_LISTE:'1'};delete env.ARAYUZ_PARCA;if(parca)env.ARAYUZ_PARCA=parca;
  return execFileSync('node',[path.join(__dirname,'arayuz.js')],{env,encoding:'utf8'}).split('\n').filter(Boolean)};
ok(disk.length>=60,'ön koşul: diskte beklenen sayıda test dosyası yok ('+disk.length+')');
const tum=kos('');
ok(tum.slice().sort().join('|')===disk.join('|'),'parçasız koşucu diskteki bütün dosyaları listelemiyor ('+tum.length+' / '+disk.length+')');
const say={};for(const p of matris)for(const f of kos(p))say[f]=(say[f]||0)+1;
const eksik=disk.filter(f=>!say[f]),fazla=Object.keys(say).filter(f=>say[f]!==1||!disk.includes(f));
ok(matris.length>0&&!eksik.length,'CI\'da hiç koşmayan dosya: '+eksik.join(', '));
ok(!fazla.length,'birden çok parçada koşan ya da diskte olmayan dosya: '+fazla.join(', '));
let gecersiz=false;try{execFileSync('node',[path.join(__dirname,'arayuz.js')],{env:{...process.env,ARAYUZ_LISTE:'1',ARAYUZ_PARCA:'0/3'},encoding:'utf8',stdio:'pipe'})}catch(e){gecersiz=e.status===1}
ok(gecersiz,'koşucu geçersiz parçada 1 ile çıkmadı');

console.log(n+' parça denetimi, '+fail+' hata');process.exit(fail?1:0);
