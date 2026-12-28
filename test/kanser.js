// Kanserojen uyarısı (gıda, kozmetik, temizlik). Çalıştır: node test/kanser.js
const fs=require('fs');
const {idx,L}=require('./run.js');
const {K,KL}=require('./kozmetik_cases.js');
Object.assign(globalThis,require('./yukle.js'));global.TL={buildTIndex,analyzeT,summarizeT};
const T=TL.buildTIndex(JSON.parse(fs.readFileSync(__dirname+'/../data/temizlik.json')));
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('HATA',m)}};
// RF-05 (22.12.2026): Özet'teki "Başka ülkede yasak" satırının verisi; yalnız AB'de (banned_eu) ya da ABD'de (fda_banned) yasak katkı
const ban=t=>L.summarize(L.analyze(t,idx),idx).ban||[],bk=t=>ban(t).map(x=>x.id+':'+x.f.join('+')).join();
const g=t=>L.summarize(L.analyze(t,idx),idx).cancer.map(c=>typeof c==='string'?c:c.name).join();
const k=t=>KL.summarizeK(KL.analyzeK(t,K,{}),K).cancer.join();
const tm=t=>TL.summarizeT(TL.analyzeT(t,T,K)).cancer.join();
// Gıda: maddenin kendisi IARC 1/2A/2B
ok(/E250/.test(g("İçindekiler: Dana eti, tuz, koruyucu (sodyum nitrit)")),'nitrit');
ok(/E951/.test(g("İçindekiler: Su, tatlandırıcı (aspartam)")),'aspartam');
ok(/E150d/.test(g("İçindekiler: Su, renklendirici (E150d)")),'karamel E150d');
ok(g("İçindekiler: Su, koruyucu (sodyum benzoat), askorbik asit")==='','benzoat kanserojen sayıldı');
ok(g("İçindekiler: Su, tatlandırıcı (sakarin)")==='','sakarin (IARC Grup 3) kanserojen sayıldı');
ok(g("İçindekiler: Pirinç, renklendirici (kurkumin)")==='','kurkumin ("kanser yapıcı bulunmadı") sayıldı');
// Kozmetik: CMR ya da formaldehit salıcı
ok(k("Aqua, Glycerin, DMDM Hydantoin")!=='','formaldehit salıcı');
ok(k("Aqua, Glycerin, Cetearyl Alcohol, Parfum")==='','sıradan liste kanserojen sayıldı');
// Temizlik: yalnızca H350/H350i/H351
ok(/H351/.test(tm("DİKKAT. Kansere yol açma şüphesi var.")),'H351');
ok(/H350/.test(tm("H350 Kansere yol açabilir.")),'H350');
ok(tm("H360 Doğmamış çocukta hasara yol açabilir.")==='','H360 kanser sayıldı');
// Renk kuralı (09.10.2026, kullanıcı kararı): IARC Grup 1/2A/2B olan madde (ya da üretim yan ürünü/ayrışma ürünü) kırmızı.
// İstisna: kanserojenin yalnızca belirli koşullarda oluşabildiği maddeler (benzoat + C vitamini → benzen) sarı kalır.
for(const e of JSON.parse(fs.readFileSync(__dirname+'/../data/e_kodlari.json')).ingredients){
  if(!/Grup (1|2A|2B)\b/.test(e.reason||''))continue;
  const kosullu=/benzen oluşturabilir/.test(e.reason);
  ok(kosullu?e.risk_level==='yellow':e.risk_level==='red',e.id+' IARC rengi '+e.risk_level);
}
// RF-05: Özet satırının verisi
ok(bk('İçindekiler: Şeker, renklendirici (E171)')==='E171:banned_eu','E171 AB: '+bk('İçindekiler: Şeker, renklendirici (E171)'));
ok(bk('İçindekiler: Şeker, renklendirici (E123), titanyum dioksit, E171')==='E123:fda_banned,E171:banned_eu','iki katkı, E171 bir kez: '+bk('İçindekiler: Şeker, renklendirici (E123), titanyum dioksit, E171'));
ok(bk('İçindekiler: Şeker, E102, E250, süt')==='','yasak listesinde olmayan kırmızı/sarı katkı: '+bk('İçindekiler: Şeker, E102, E250, süt'));
ok(bk('İçindekiler: Şeker, su. Titanyum dioksit içermez.')==='','"içermez" sayılmaz: '+bk('İçindekiler: Şeker, su. Titanyum dioksit içermez.'));
// Bozma turu (22.12.2026): etikette yalnız "paraben" yazınca altı paraben de olasıdır (E214, E215, E218, E219 AB'de izinli); hangisi olduğu bilinmeden "yasak" denmez
for(const x of ['İçindekiler: su, koruyucu (paraben)','Ingredients: water, preservative: parabens'])ok(bk(x)==='','belirsiz paraben yasak sayılmaz: '+x+' → '+bk(x));
ok(bk('Ingredients: water, propylparaben')==='E216:banned_eu','adıyla yazılan propilparaben: '+bk('Ingredients: water, propylparaben'));
// Bozma turu: adı ve kodu birlikte yazılan katkının olumsuzluğu ("Titanyum dioksit (E171) içermez") ikisine de geçer
for(const x of ['İçindekiler: şeker, su. Titanyum dioksit (E171) içermez.','İçindekiler: şeker, su. E171 (titanyum dioksit) ilave edilmemiştir.','Ingredients: sugar, water. Free from titanium dioxide (E171).','Ingredients: sugar, water. No titanium dioxide (E171).']){
  ok(bk(x)==='','adı ve kodu birlikte olumsuz: '+x+' → '+bk(x));
  ok(!L.analyze(x,idx).some(r=>r.ids.includes('E171')&&!r.neg),'olumsuz katkı uyarı kartı olmaz: '+x);
}
ok(bk('İçindekiler: şeker, titanyum dioksit (E171), su. Süt içermez.')==='E171:banned_eu','listede gerçekten olan katkı kalır');
ok(bk('İçindekiler: şeker, titanyum dioksit (E171). İçermez: süt')==='E171:banned_eu','cümle sonundan sonraki sözcük olumsuzlamaz');
{ const bay=idx.byId;for(const id in bay){const f=(bay[id].flags||[]).filter(x=>x==='banned_eu'||x==='fda_banned');if(!f.length)continue;
  const b=ban('İçindekiler: Şeker, '+id+', su').filter(x=>x.id===id)[0];ok(b&&b.f.join()===f.join(),id+' veride yasak, Özet satırında yok') } }
{ const yd=k=>L.yasakDurum(idx.byId[k]).map(x=>x.b+':'+x.d).join();   // gerçek durum (28.12.2026)
  for(const [k,d] of [['E171','ab:yasak'],['E128','ab:geri'],['E154','ab:liste'],['E123','abd:yasak'],['E127','abd:geri'],['E330','']])ok(yd(k)===d,k+' durumu '+d+', gelen '+yd(k));
  ok(ban('İçindekiler: Şeker, E128, su')[0].d[0].d==='geri','Özet verisi durumu taşır'); }

console.log(n+' durum, '+fail+' hata');process.exit(fail?1:0);
