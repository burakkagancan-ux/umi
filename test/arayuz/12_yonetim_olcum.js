// Arayüz testi, 12. grup: /yonetim › Ölçüm sayfasının tarayıcıda çizilmesi (C-20/C-21 bozma turu B2, 17.12.2026).
// Worker'ın sayfa betiği (YONETIM_JS) bir şablon dizgisi içinde durur: kaynaktaki \" çıktıda " olur ve metin birleştirmesi çıkarmaya
// dönüşüp sayfaya "NaN" yazdı. worker/test_*.mjs yalnız JSON API'yi sınadığı için görmedi; burada gerçek Worker (node, SQLite) sayfayı
// verir, tarayıcı çizer, görünen metin denetlenir.
// Tek başına çalışmaz; test/arayuz.js grupları paralel çalıştırır.
const path=require('path'),{pathToFileURL}=require('url');
const {R}=require('./ortak.js');
const {DatabaseSync}=require('node:sqlite');
function d1(){
  const db=new DatabaseSync(':memory:');
  const st=sql=>({args:[],bind(...a){this.args=a;return this},
    async all(){return {results:db.prepare(sql).all(...this.args)}},
    async first(){return db.prepare(sql).get(...this.args)??null},
    async run(){const r=db.prepare(sql).run(...this.args);return {meta:{changes:Number(r.changes)}}}});
  return {db,prepare:st,batch:async l=>{for(const s of l)await s.run();return []}};
}
module.exports=async({br,opt,ok})=>{
  const w=(await import(pathToFileURL(path.join(R,'worker/src/index.js')).href)).default;
  const {olcumGun}=await import(pathToFileURL(path.join(R,'js/olcum.js')).href);
  const H='https://yonetim.test',K='k'.repeat(40),DB=d1(),env={ALLOWED_ORIGIN:H,URUNLER:DB,YONETIM_ANAHTARI:K};
  // Tablolar Worker'ın ilk isteğinde kurulur; sonra satırlar doğrudan yazılır (bugün UTC)
  await w.fetch(new Request(H+'/olcum?o=a&ilk=1',{method:'POST',headers:{Origin:H,'CF-Connecting-IP':'1.2.3.4'}}),env);
  const gun=olcumGun(Date.now()),ekle=(ad,n)=>DB.db.prepare('INSERT INTO olcum (gun, ad, n) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET n = excluded.n').run(gun,ad,n);
  ekle('u:TR:b',20);ekle('u:TR:y',10);ekle('u:-:b',3);ekle('s:b:1',5);ekle('s:g:2',4);
  const c=await br.newContext(opt),p=await c.newPage(),errs=[];
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.route(/^https:\/\/yonetim\.test\//,async q=>{
    const rq=q.request(),r=await w.fetch(new Request(rq.url(),{method:rq.method(),headers:rq.headers(),body:rq.postData()||undefined}),env);
    q.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())}).catch(()=>{});
  });
  await p.route(/^(?!https:\/\/yonetim\.test\/)/,q=>q.abort());
  await p.goto(H+'/yonetim');
  await p.fill('#anahtar',K);await p.click('#gir');
  await p.click('button[data-gor="olcum"]');
  // Locator beklemesi: waitForFunction yoklamada sayfada metinden işlev kurar, yönetim sayfasının CSP'si (script-src 'self') bunu reddeder
  // (CI'da yavaş açılışta görüldü; yerelde ilk denemede geçtiği için görünmedi)
  const gor=await Promise.all(['Ülkeye Göre Barkod','Okutmadan Sonuca Süre'].map(x=>p.getByText(x).first().waitFor({timeout:10000}))).then(()=>true,()=>false);
  ok(gor,'Y-ölçüm ön koşul: Ölçüm sekmesi ülke ve süre tablolarıyla çizildi');
  const tx=await p.locator('body').innerText();
  ok(!/NaN|undefined|\[object/.test(tx),'Y-ölçüm: sayfada NaN/undefined yok: '+((tx.match(/.{0,60}(NaN|undefined|\[object).{0,30}/)||[''])[0]));
  ok(/barkod-önce eşiği 50 %/.test(tx)&&/en az 30 okumayla/.test(tx)&&/“-”: ülke seçilmemiş/.test(tx),'Y-ölçüm: eşik, en az okuma ve "-" açıklaması görünür');
  ok(/TR\s+20\s+10\s+66,7 %\s+eşiği geçti/.test(tx),'Y-ölçüm: TR satırı 20/10, %66,7, eşiği geçti');
  ok(/-\s+3\s+0\s+100 %\s+ülke seçilmemiş/.test(tx),'Y-ölçüm: "-" satırı geçti sayılmaz');
  ok(!errs.length,'Y-ölçüm: sayfa hatası yok: '+errs.join(' | '));
  await c.close();
};
