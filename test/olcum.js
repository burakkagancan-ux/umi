// Gizlilik dostu ölçüm (A-03): cihazın açılış olayları, geri dönüş penceresi, Worker'ın kabul ettiği satırlar, yönetim özeti.
// Çalıştır: node test/olcum.js
const {OLCUM_AYAR,olcumGun,olcumGunGecerli,olcumFark,olcumAcilis,olcumTaramaOlay,olcumSorgu,olcumAnahtar,olcumOzet,olcumKova,olcumSureOlay,olcumUlkeOlay,ULKELER}=require('./yukle.js');
let fail=0,n=0;const ok=(c,m,x)=>{n++;if(!c){fail++;console.log('HATA',m,x===undefined?'':JSON.stringify(x))}};
const G=g=>Date.parse(g+'T12:00:00Z');
const adlar=r=>r.olaylar.map(o=>o.o).join();
const q=s=>new URLSearchParams(s);

// 1) Gün hesabı
ok(olcumGun(G('2026-10-16'))==='2026-10-16','UTC günü');
ok(olcumGunGecerli('2026-02-28')&&!olcumGunGecerli('2026-02-30')&&!olcumGunGecerli('2026-1-01')&&!olcumGunGecerli(null)&&!olcumGunGecerli('x'),'gün biçimi denetlenir');
ok(olcumFark('2026-10-09','2026-10-16')===7&&olcumFark('2026-10-16','2026-10-09')===-7,'gün farkı');
ok(olcumFark('2026-03-28','2026-03-30')===2,'yaz saati geçişi gün farkını bozmaz (UTC)');

// 2) Cihaz: ilk açılış, aynı gün, ertesi gün, geri dönüş
let r=olcumAcilis(null,G('2026-10-01'),false);
ok(adlar(r)==='n,a'&&r.durum.ilk==='2026-10-01'&&r.durum.son==='2026-10-01'&&!r.durum.eski,'ilk açılış: yeni + açan',r);
r=olcumAcilis(r.durum,G('2026-10-01')+3600e3,false);ok(adlar(r)==='','aynı gün ikinci açılış sayılmaz',r);
r=olcumAcilis(r.durum,G('2026-10-02'),false);ok(adlar(r)==='a','ertesi gün yalnızca açan',r);
r=olcumAcilis(r.durum,G('2026-10-07'),false);ok(adlar(r)==='a','6. gün geri dönüş sayılmaz',r);
r=olcumAcilis(r.durum,G('2026-10-08'),false);ok(adlar(r)==='a,d7'&&r.olaylar[1].ilk==='2026-10-01'&&r.durum.d7===1,'7. gün: geri dönüş, ilk kullanım günüyle',r);
r=olcumAcilis(r.durum,G('2026-10-09'),false);ok(adlar(r)==='a','7. gün geri dönüşü bir kez sayılır',r);
r=olcumAcilis(r.durum,G('2026-11-15'),false);ok(adlar(r)==='a,d30','30–59. gün: 30. gün geri dönüşü',r);
{const d=olcumAcilis(null,G('2026-10-01'),false).durum;const x=olcumAcilis(d,G('2026-10-14'),false);ok(adlar(x)==='a,d7','13. gün hâlâ 7. gün penceresinde',x);
 const y=olcumAcilis(d,G('2026-10-15'),false);ok(adlar(y)==='a','14. gün pencere dışında',y);}
// Ölçümden önce de kullanılan cihaz: yeni ve geri dönüş sayılmaz, açan sayılır
r=olcumAcilis(null,G('2026-10-01'),true);ok(adlar(r)==='a'&&r.durum.eski===true,'eski cihaz yeni sayılmaz',r);
r=olcumAcilis(r.durum,G('2026-10-09'),false);ok(adlar(r)==='a','eski cihazın geri dönüşü sayılmaz',r);
// Bozuk ya da ileri tarihli durum: eski cihaz sayılır (aynı cihaz ikinci kez yeni olmasın)
ok(adlar(olcumAcilis({ilk:'bozuk'},G('2026-10-01'),false))==='a','bozuk durum eski cihaz');
ok(adlar(olcumAcilis({ilk:'2027-01-01'},G('2026-10-01'),false))==='a','ileri tarihli durum eski cihaz');
ok(adlar(olcumAcilis([],G('2026-10-01'),false))==='n,a','dizi durum yok sayılır');
// Kapalı: hiçbir şey sayılmaz, durum korunur
r=olcumAcilis({ilk:'2026-10-01',son:'2026-10-01',kapali:true},G('2026-10-09'),false);ok(adlar(r)===''&&r.durum.kapali&&!r.durum.d7,'kapalıyken sayılmaz',r);

// 3) Sorgu: yalnızca olay alanları
ok(olcumSorgu({o:'a'})==='o=a','açan sorgusu');
ok(olcumSorgu(olcumTaramaOlay('f','koz'))==='o=t&k=f&m=koz'&&olcumSorgu(olcumTaramaOlay('y','gida'))==='o=t&k=y','tarama sorgusu (bulunamayan türsüz)');
ok(olcumSorgu({o:'d7',ilk:'2026-10-01'})==='o=d7&ilk=2026-10-01','geri dönüş sorgusu');

// 4) Worker: kabul edilen satırlar
const S=G('2026-10-16');
const A=s=>JSON.stringify(olcumAnahtar(q(s),S));
ok(A('o=a')==='{"gun":"2026-10-16","ad":"a"}'&&A('o=n')==='{"gun":"2026-10-16","ad":"n"}','açan ve yeni bugüne');
ok(A('o=t&k=f&m=gida')==='{"gun":"2026-10-16","ad":"t:f:gida"}'&&A('o=t&k=b&m=tem')==='{"gun":"2026-10-16","ad":"t:b:tem"}'&&A('o=t&k=y&m=koz')==='{"gun":"2026-10-16","ad":"t:y"}','tarama satırı');
ok(A('o=d7&ilk=2026-10-09')==='{"gun":"2026-10-09","ad":"d7"}'&&A('o=d30&ilk=2026-09-16')==='{"gun":"2026-09-16","ad":"d30"}','geri dönüş ilk kullanım gününe yazılır');
ok(A('o=d7&ilk=2026-10-02')!=='null','bir gün saat payı (14. gün) kabul');
for(const s of ['','o=x','o=t','o=t&k=f','o=t&k=f&m=x','o=t&k=constructor&m=gida','o=t&k=f&m=__proto__','o=d7','o=d7&ilk=2026-10-10','o=d7&ilk=2026-09-01','o=d30&ilk=2026-10-01','o=d7&ilk=2026-02-30','o=d7&ilk=../x'])
  ok(A(s)==='null','geçersiz ölçüm reddedilir: '+s);

// 4a) Beklenmedik hata (ONYUZ-10): yalnız tür ve dosya:satır; ileti ve başka metin sorguya giremez
{const {olcumHataOlay,olcumYigin}=require('./yukle.js'),H=(...a)=>{const o=olcumHataOlay(...a);return o&&olcumSorgu(o)};
 ok(H('TypeError','https://x.io/umi/js/arayuz_sonuc.js?v=3',12)==='o=h&h=TypeError&y=arayuz_sonuc.js%3A12','hata sorgusu',H('TypeError','https://x.io/umi/js/arayuz_sonuc.js?v=3',12));
 ok(H('Süt alerjim var','https://x.io/js/a.js',1)==='o=h&h=Error&y=a.js%3A1','listede olmayan tür Error olur');
 ok(H('Error','https://x.io/umi/',4)==='o=h&h=Error&y=index.html%3A4','klasör adresi index.html');
 for(const a of [['Error','',1],['Error','https://x.io/js/a.js',undefined],['Error','https://x.io/js/Ayşe adı.js',1],['Error','https://x.io/a.json',1]])ok(olcumHataOlay(...a)===null,'yeri belirsiz hata gönderilmez: '+a);
 ok(A('o=h&h=TypeError&y=arayuz_sonuc.js:12')==='{"gun":"2026-10-16","ad":"h:TypeError:arayuz_sonuc.js:12"}','hata satırı');
 for(const s of ['o=h','o=h&h=X&y=a.js:1','o=h&h=Error&y=a.js','o=h&h=Error&y=../a.js:1','o=h&h=Error&y=a.js:123456'])ok(A(s)==='null','geçersiz hata reddedilir: '+s);
 const K='https://x.io/';
 ok(JSON.stringify(olcumYigin('TypeError: x\n    at f (https://baska.io/b.js:3:4)\n    at g (https://x.io/js/a.js?v=1:7:9)',K))==='["https://x.io/js/a.js?v=1",7]','Chromium yığını, başka köken atlanır');
 ok(JSON.stringify(olcumYigin('g@capacitor://localhost/js/a.js:7:9\nh@capacitor://localhost/js/b.js:1:1','capacitor://localhost/'))==='["capacitor://localhost/js/a.js",7]','WebKit yığını, uygulama kökeni');
 ok(olcumYigin('',K)===null&&olcumYigin(null,K)===null,'yığın yoksa yer yok');
 const z=olcumOzet([{gun:'2026-10-16',ad:'h:Error:a.js:1',n:2},{gun:'2026-10-12',ad:'h:Error:a.js:1',n:1},{gun:'2026-10-16',ad:'h:TypeError:b.js:9',n:5},{gun:'2026-10-01',ad:'h:Error:c.js:1',n:9}],{},S).ozet.hata;
 ok(JSON.stringify(z)==='[{"tur":"TypeError","yer":"b.js:9","n":5},{"tur":"Error","yer":"a.js:1","n":3}]','yönetim: son 7 günün hataları',z);}

// 4b) C-20 ülke ayrımlı barkod, C-21 süre kovası (okuma.md §3, §4)
ok(OLCUM_AYAR.sureKova.join()==='500,1000,2000,3000,5000,10000','kova sınırları (ms)',OLCUM_AYAR.sureKova);
{const K=[[0,0],[499,0],[500,1],[999,1],[1000,2],[1999,2],[2000,3],[2999,3],[3000,4],[4999,4],[5000,5],[9999,5],[10000,6],[3600e3,6]];
 for(const [ms,z] of K)ok(olcumKova(ms)===z,'kova '+ms+' ms → '+z,olcumKova(ms));
 for(const ms of [-1,NaN,Infinity,'500',null,undefined])ok(olcumKova(ms)===null,'geçersiz süre kovasız: '+String(ms));}
ok(olcumSorgu(olcumSureOlay('b',1500))==='o=s&k=b&z=2'&&olcumSorgu(olcumSureOlay('c',300))==='o=s&k=c&z=0'&&olcumSorgu(olcumSureOlay('g',12000))==='o=s&k=g&z=6','süre sorgusu yalnız o, k, z');
ok(olcumSureOlay('x',100)===null&&olcumSureOlay('b',-5)===null&&olcumSureOlay('f',100)===null,'geçersiz süre olayı gönderilmez');
ok(olcumSorgu(olcumUlkeOlay('TR',true))==='o=u&u=TR&s=b'&&olcumSorgu(olcumUlkeOlay('GB',false))==='o=u&u=GB&s=y','ülke sorgusu yalnız o, u, s');
ok(olcumSorgu(olcumUlkeOlay('',true))==='o=u&u=-&s=b'&&olcumSorgu(olcumUlkeOlay(null,false))==='o=u&u=-&s=y','ülke seçilmemiş: -');
ok(olcumSorgu(olcumUlkeOlay('ZZ',true))==='o=u&u=-&s=b','listede olmayan ülke - sayılır (cihaz)');
ok(A('o=u&u=TR&s=b')==='{"gun":"2026-10-16","ad":"u:TR:b"}'&&A('o=u&u=-&s=y')==='{"gun":"2026-10-16","ad":"u:-:y"}'&&A('o=u&u=GB&s=y')==='{"gun":"2026-10-16","ad":"u:GB:y"}','ülke satırı bugüne');
ok(A('o=s&k=b&z=0')==='{"gun":"2026-10-16","ad":"s:b:0"}'&&A('o=s&k=c&z=6')==='{"gun":"2026-10-16","ad":"s:c:6"}'&&A('o=s&k=g&z=3')==='{"gun":"2026-10-16","ad":"s:g:3"}','süre satırı bugüne');
for(const s of ['o=u','o=u&u=TR','o=u&u=TR&s=x','o=u&u=ZZ&s=b','o=u&u=tr&s=b','o=u&u=__proto__&s=b','o=u&u=TR%00&s=b','o=u&u=TRR&s=b',
  'o=s','o=s&k=b','o=s&k=x&z=1','o=s&k=f&z=1','o=s&k=b&z=7','o=s&k=b&z=-1','o=s&k=b&z=01','o=s&k=b&z=1.0','o=s&k=b&z= 1','o=s&k=constructor&z=1'])
  ok(A(s)==='null','geçersiz ölçüm reddedilir: '+s);
ok(ULKELER.every(u=>A('o=u&u='+u+'&s=b')!=='null'),'uygulamadaki her ülke kabul edilir (elle liste yok: ULKELER)');

// 5) Yönetim özeti
{
  const sat=[{gun:'2026-10-16',ad:'a',n:10},{gun:'2026-10-16',ad:'n',n:3},{gun:'2026-10-16',ad:'t:f:gida',n:5},{gun:'2026-10-16',ad:'t:b:koz',n:2},{gun:'2026-10-16',ad:'t:y',n:1},
    {gun:'2026-10-01',ad:'n',n:20},{gun:'2026-10-01',ad:'d7',n:5},{gun:'2026-10-05',ad:'n',n:10},{gun:'2026-10-05',ad:'d7',n:1},{gun:'2026-08-20',ad:'n',n:99}];
  const o=olcumOzet(sat,{'2026-10-16':{s:2,d:1}},S);
  const g0=o.gunler[0];
  ok(o.gunler.length===OLCUM_AYAR.gunSay&&g0.gun==='2026-10-16'&&o.gunler[59].gun==='2026-08-18','60 gün, en yeni önce');
  ok(g0.aktif===10&&g0.yeni===3&&g0.tarama===8&&g0.tur.gida===5&&g0.tur.koz===2&&g0.kaynak.y===1&&g0.paylasim===3,'günün toplamları',g0);
  ok(o.ozet.tarama===8&&o.ozet.paylasim===3&&o.ozet.aktif===10,'son 7 gün özeti',o.ozet);
  // 01.10 penceresi kapandı (15 gün), 05.10 sürüyor (11 gün): oran yalnızca kapanmışlardan
  // 20.08: hiç dönen yok ama yeni cihazı var, paydaya girer
  ok(o.ozet.d7&&o.ozet.d7.yeni===119&&o.ozet.d7.gun===2&&Math.abs(o.ozet.d7.oran-5/119)<1e-9,'7. gün oranı yalnızca penceresi kapanmış günlerden',o.ozet.d7);
  ok(o.gunler.find(g=>g.gun==='2026-10-05').acik7&&!o.gunler.find(g=>g.gun==='2026-10-01').acik7,'pencere sürüyor işareti');
  ok(o.ozet.d30===null,'30. gün penceresi kapanmış yeni cihazlı gün yoksa oran yok');
  ok(olcumOzet([],{},S).ozet.d7===null,'boş tablo');
}
// 5b) Yönetim: ülke başına barkod bulunma oranı (C-20; pencerenin bütün günleri) ve süre kovaları (C-21; son 7 gün)
{
  ok(OLCUM_AYAR.barkodEsik===0.5&&OLCUM_AYAR.ulkeEnAz===30,'eşik %50 (kullanıcı kararı), en az 30 okuma',OLCUM_AYAR);
  ok(OLCUM_AYAR.sureHedef.b===1000&&OLCUM_AYAR.sureHedef.c===2000&&OLCUM_AYAR.sureHedef.g===2000,'süre hedefi: barkod 1 sn, etiket 2 sn',OLCUM_AYAR.sureHedef);
  const sat=[{gun:'2026-10-16',ad:'u:TR:b',n:20},{gun:'2026-10-16',ad:'u:TR:y',n:5},{gun:'2026-09-01',ad:'u:TR:b',n:10},
    {gun:'2026-10-15',ad:'u:GB:b',n:14},{gun:'2026-10-15',ad:'u:GB:y',n:16},{gun:'2026-10-16',ad:'u:-:y',n:3},{gun:'2026-10-16',ad:'u:-:b',n:1},
    {gun:'2026-10-16',ad:'u:US:b',n:29},{gun:'2026-08-01',ad:'u:US:b',n:500},
    {gun:'2026-10-16',ad:'s:b:0',n:4},{gun:'2026-10-16',ad:'s:b:1',n:3},{gun:'2026-10-16',ad:'s:b:2',n:2},{gun:'2026-10-12',ad:'s:b:6',n:1},{gun:'2026-10-01',ad:'s:b:0',n:50},
    {gun:'2026-10-16',ad:'s:g:2',n:5},{gun:'2026-10-16',ad:'s:g:3',n:5},{gun:'2026-10-16',ad:'s:c:1',n:2}];
  const o=olcumOzet(sat,{},S),U={};for(const x of o.ozet.ulke)U[x.u]=x;
  ok(o.ozet.ulke.map(x=>x.u).join()==='TR,GB,US,-','ülkeler okuma sayısına göre (çoktan aza); pencere dışı gün sayılmaz',o.ozet.ulke.map(x=>x.u+':'+x.n));
  ok(U.TR.b===30&&U.TR.y===5&&U.TR.n===35&&Math.abs(U.TR.oran-30/35)<1e-9&&U.TR.yeterli&&U.TR.gecti,'TR: 60 gün içindeki bütün günler, eşiği geçti',U.TR);
  ok(U.GB.n===30&&Math.abs(U.GB.oran-14/30)<1e-9&&U.GB.yeterli&&!U.GB.gecti,'GB: tam 30 okuma yeterli, oran %47 eşiğin altında',U.GB);
  ok(U.US.n===29&&U.US.oran===1&&!U.US.yeterli&&!U.US.gecti,'US: 29 okuma yetersiz (oran %100 olsa da geçmedi); 76 gün önceki 500 sayılmaz',U.US);
  ok(U['-'].n===4&&!U['-'].gecti,'ülke seçilmemiş ayrı satır ve hiçbir zaman "geçti" değil',U['-']);
  {const x=olcumOzet([{gun:'2026-10-16',ad:'u:-:b',n:40}],{},S).ozet.ulke[0];
   ok(x.u==='-'&&x.yeterli&&x.oran===1&&!x.gecti,'ülke seçilmemiş: 40 okuma, oran %100 olsa da "geçti" değil (ülkesi bilinmeyen için geçiş yazılamaz)',x);}
  const g0=o.gunler[0];ok(g0.ulke.TR.b===20&&g0.ulke.TR.y===5&&g0.sure.b.join()==='4,3,2,0,0,0,0','günlük satırda ülke ve süre',g0);
  const B=o.ozet.sure.b,G=o.ozet.sure.g,C=o.ozet.sure.c;
  ok(B.n===10&&B.kova.join()==='4,3,2,0,0,0,1'&&B.hedefAlti===7&&Math.abs(B.oran-0.7)<1e-9,'barkod süresi: son 7 gün, 1 sn altı 7/10 (15 gün önceki 50 sayılmaz)',B);
  ok(G.n===10&&G.hedefAlti===5&&C.n===2&&C.hedefAlti===2,'etiket süresi: 2 sn altı (kova 0–2)',{G,C});
  ok(olcumOzet([],{},S).ozet.sure.b.oran===null&&olcumOzet([],{},S).ozet.ulke.length===0,'boş tabloda oran yok');
}

console.log(fail?fail+' hata / '+n:'tamam: '+n+' denetim');
process.exit(fail?1:0);
