// Tarayıcı testleri canlı veri içeriğine bağlanmaz (gözlem 0044): node test/canli_veri_denetle.js
// data/tagsis.json her gün Bakanlıktan yenilenir; testte adı yazan firma ya da ürün listeden çıkınca test, kod değişmeden düşer.
// Yerine: örneği testte veriden seç (ilk kayıt, koşulu sağlayan kayıt) ya da veri isteğinin sahtesini ver (p.route).
// Sayılan: test/arayuz ve test/kabul'de tırnak içinde yazılmış, bugünkü listede bire bir geçen firma, marka ya da ürün adı (en az 12 harf;
// kısa adlar olağan sözcük olabilir). Uygunsuzluk ve ürün grubu adları sayılmaz: bunlar çevirisi yapılan sabit sözlüktür.
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'..'),ALAN=['FirmaAdi','Marka','UrunAdi'];
let hata=0;const ok=(k,m)=>{if(!k){hata++;console.log('HATA: '+m)}};
const duz=s=>s.replace(/\s+/g,' ').trim().toLocaleLowerCase('tr');
function adlar(v){const r=new Set();for(const l of Object.values(v.listeler))for(const x of l)for(const a of ALAN){const s=duz(String(x[a]||''));if(s.length>=12)r.add(s)}return r}
const bul=(metin,A)=>[...metin.matchAll(/(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g)].map(m=>duz(m[2])).filter(s=>A.has(s));
const D=new Set(['örnek gıda sanayi']);
ok(bul("ok(t.includes('ÖRNEK GIDA  SANAYİ'))",D).length===1,'ölçer: testte yazılı firma adını bulmuyor');
ok(bul("// ÖRNEK GIDA SANAYİ\nok('başka')",D).length===0,'ölçer: tırnak dışını sayıyor');
const A=adlar(JSON.parse(fs.readFileSync(path.join(K,'data/tagsis.json'),'utf8')));
ok(A.size>300,'ön koşul: listeden yalnız '+A.size+' ad okundu');
let dosya=0;
for(const d of ['test/arayuz','test/kabul'])for(const f of fs.readdirSync(path.join(K,d)).filter(f=>f.endsWith('.js'))){
  dosya++;const b=bul(fs.readFileSync(path.join(K,d,f),'utf8'),A);
  ok(!b.length,d+'/'+f+': canlı listedeki ada bağlı: '+[...new Set(b)].join(', '));
}
ok(dosya>80,'ön koşul: yalnız '+dosya+' test dosyası bulundu');
console.log(hata?hata+' hata':'tamam: '+dosya+' test dosyasında canlı ad yok ('+A.size+' ad)');process.exit(hata?1:0);
