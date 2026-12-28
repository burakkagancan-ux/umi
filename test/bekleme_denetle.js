// Tarayıcı testlerinde "tahmini bekleme, ardından durum okuma" kalıbını sayar (TEKNIK gözlem 0025; testler.md "Test yazma kuralları").
// waitForTimeout(n) ve hemen ardından (aynı satırda ya da sonraki satırda) bir durum okuması, sayfanın eşzamansız işi bitmeden
// okur: yerelde geçer, CI yavaşken ara sıra düşer (22.10.2026'da iki günde dört kez). Yerine: yerlesince(okuyucu) (ortak.js /
// _ortak.js: art arda iki okuma aynı olana dek), sayfanın kendi sözü ya da MutationObserver.
// Var olan örnekler TABAN'da; sayı yalnızca azalabilir. Döngü içindeki yoklama (for/while aynı satırda) sayılmaz.
// Bilerek yapılan bir bekleme satırın sonuna "// bekleme-bilerek: <neden>" yazılarak dışarıda bırakılır.
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'..');
const OKU=/\b(textContent|innerText|inputValue|getAttribute|evaluate|isVisible|isChecked|count)\s*\(|localStorage/;
const TABAN={
  'test/kabul/besin_konum.js':1,'test/kabul/firma_bildirim_turu.js':1,'test/kabul/kirpma_onerisi.js':2,
  'test/kabul/ulke_katmani.js':1,
};
// Aynı kalıbın sayfa içi hâli (gözlem 0044): p.evaluate(()=>new Promise(r=>setTimeout(r,300))) ya da requestAnimationFrame
const ICERIDE=/evaluate\(\s*(?:async\s*)?\(?\w*\)?\s*=>\s*(?:\{.*?\breturn\s+)?new Promise\(.*?\b(?:setTimeout|requestAnimationFrame)\((.*)$/;

function say(metin){
  const L=metin.split('\n');let n=0;
  L.forEach((s,i)=>{
    const m=s.match(/waitForTimeout\(\s*\d+\s*\)\s*;?(.*)$/)||s.match(ICERIDE);
    if(!m||/\b(for|while)\s*\(/.test(s)||/bekleme-bilerek/.test(s))return;
    if(OKU.test(m[1])||OKU.test(L[i+1]||''))n++;
  });
  return n;
}

// Olay beklemesi (waitForEvent) tıklamadan önce başlatılıp değişkende tutulursa, tıklama yükte uzayınca bekleme reddedilir ve ret henüz
// beklenmediği için Node süreci çöker: o testle birlikte bütün takım durur (17.12.2026, yerel_okuma ve besin_tum_satirlar). Kural: aynı
// satırda değişkene .catch(()=>{}) bağlanır (ret sonra "await fc"de test hatası olur) ya da Promise.all([bekleme, tıklama]) kullanılır.
function yakalanmamis(metin){
  let n=0;
  metin.split('\n').forEach(s=>{
    const m=s.match(/(?:const|let|var)\s+(\w+)\s*=\s*[\w.]*waitForEvent\(/);
    if(m&&!s.includes(m[1]+'.catch(')&&!/waitForEvent\(.*\)\.catch\(/.test(s))n++;   // doğrudan .catch zinciri de güvenli
  });
  return n;
}
// Kısa süreli tek sorgu (gözlem 0276): uzun bir beklemeden sonra "görünür mü" diye 200-500 ms'lik ikinci bir soru yükte yanlış "hayır" der.
// 1000 ms'nin altındaki timeout yalnız bir yoklamanın (yokla, olunca) içinde, aynı satırda olabilir.
const KISA_TABAN={'test/kabul/barkod_aranamadi.js':2};   // art arda dokunma (hata bilerek yutuluyor); yalnız sınayan ajan değiştirir
const kisa=metin=>metin.split('\n').filter(s=>/\btimeout\s*:\s*\d{1,3}\b(?![\d_]|e\d)/.test(s)&&!/\b(yokla|olunca)\(/.test(s)&&!/bekleme-bilerek/.test(s)).length;
let hata=0;
const ok=(k,m)=>{if(!k){hata++;console.log('HATA: '+m)}};
// Ölçerin kendisi: bilinen girdilerle
ok(say("await p.waitForTimeout(300);\nconst t=await p.textContent('#x');")===1,'ölçer: sonraki satırdaki okumayı saymıyor');
ok(say("await p.waitForTimeout(300);const n=await p.locator('a').count();")===1,'ölçer: aynı satırdaki okumayı saymıyor');
ok(say("for(let k=0;k<9;k++){if(await p.isVisible('a'))break;await p.waitForTimeout(100)}")===0,'ölçer: döngüdeki yoklamayı sayıyor');
ok(say("await p.waitForTimeout(300); // bekleme-bilerek: animasyon süresi\nconst t=await p.textContent('#x');")===0,'ölçer: bekleme-bilerek işaretini görmüyor');
ok(say("await p.waitForTimeout(300);\nawait p.click('#x');")===0,'ölçer: okuma olmayan satırı sayıyor');

ok(say("await p.evaluate(()=>new Promise(r=>setTimeout(r,300)));\nconst t=await p.textContent('#x');")===1,'ölçer: sayfa içi setTimeout beklemesini saymıyor');
ok(say("await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const n=await p.locator('a').count();")===1,'ölçer: sayfa içi requestAnimationFrame beklemesini saymıyor');
ok(say("await p.evaluate(()=>new Promise(r=>setTimeout(r,300)));\nawait p.click('#x');")===0,'ölçer: okuma olmayan sayfa içi beklemeyi sayıyor');
ok(yakalanmamis("const fc=p.waitForEvent('filechooser',{timeout:5000});\nawait b.click();")===1,'ölçer: yakalanmamış olay beklemesini görmüyor');
ok(yakalanmamis("const fc=r.p.waitForEvent('filechooser',{timeout:15000});fc.catch(()=>{});")===0,'ölçer: yakalanmış beklemeyi sayıyor');
ok(yakalanmamis("const yeni=ctx.waitForEvent('page',{timeout:3000}).catch(()=>null);")===0,'ölçer: doğrudan .catch zincirini sayıyor');
ok(yakalanmamis("const [fc]=await Promise.all([p.waitForEvent('filechooser'),b.click()]);")===0,'ölçer: Promise.all kalıbını sayıyor');

ok(kisa("if(await d.isEnabled({timeout:500}))x();")===1,'ölçer: kısa süreli sorguyu saymıyor');
ok(kisa("await yokla(()=>d.isEnabled({timeout:500}),5000);\nawait d.click({timeout:5000});await d.click({timeout:5e3});")===0,'ölçer: yoklamayı ya da uzun süreyi sayıyor');

let toplam=0;
for(const d of ['test/arayuz','test/kabul'])for(const f of fs.readdirSync(path.join(K,d)).filter(f=>f.endsWith('.js'))){
  const ad=d+'/'+f,n=say(fs.readFileSync(path.join(K,ad),'utf8')),t=TABAN[ad]||0;toplam+=n;
  const ks=kisa(fs.readFileSync(path.join(K,ad),'utf8')),kt=KISA_TABAN[ad]||0;
  ok(ks===kt,`${ad}: ${ks} kısa süreli (<1000 ms) tek sorgu, taban ${kt}. Durumu yokla(...) ya da olunca(...) ile bekle`);
  const y=yakalanmamis(fs.readFileSync(path.join(K,ad),'utf8'));
  ok(y===0,`${ad}: ${y} yakalanmamış waitForEvent (tıklama yükte uzarsa Node çöker); aynı satıra "fc.catch(()=>{})" ekle ya da Promise.all([bekleme,tıklama]) kullan`);
  ok(n<=t,`${ad}: ${n} yeni "bekle, sonra oku" (taban ${t}). waitForTimeout yerine yerlesince(okuyucu) ya da sayfanın sözünü bekle; bilerekse satıra "// bekleme-bilerek: <neden>"`);
  ok(n>=t,`${ad}: tabanın altında (${n} < ${t}); TABAN'ı ${n} yap (yoksa yeni örnek eskisinin yerine sessizce girer)`);
}
console.log(hata?`${hata} hata`:`tamam: bekle-sonra-oku ${toplam} (taban ${Object.values(TABAN).reduce((a,b)=>a+b,0)})`);
process.exit(hata?1:0);
