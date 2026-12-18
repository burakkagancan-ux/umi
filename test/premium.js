// js/premium.js: kurucu kademeleri, günlük haklar (gün değişimi, tür ayrımı), Premium durumu, aile kaydı.
const L=require('./yukle.js');
let hata=0;const ok=(c,m)=>{if(!c){hata++;console.log('HATA: '+m)}};
const {kurucuKademe,kurucuKalan,omurUrun,kurucuOku,gunAnahtar,hakKalan,hakKullan,hakTemiz,premiumAcik,aileTemiz,aileEkleHata,PREMIUM_AYAR}=L;
// Kurucu kademeleri: ilk 100, sonraki 1000, sonraki 5000, sonra normal (4)
ok(kurucuKademe(0)===1&&kurucuKademe(99)===1&&kurucuKademe(100)===2,'kademe 1→2 sınırı 100');
ok(kurucuKademe(1099)===2&&kurucuKademe(1100)===3,'kademe 2→3 sınırı 1100');
ok(kurucuKademe(6099)===3&&kurucuKademe(6100)===4&&kurucuKademe(1e6)===4,'kademe 3→4 sınırı 6100');
ok(kurucuKalan(37)===63&&kurucuKalan(0)===100&&kurucuKalan(99)===1,'kalan koltuk 1. kademe');
ok(kurucuKalan(100)===1000&&kurucuKalan(1099)===1&&kurucuKalan(6099)===1,'kalan koltuk 2-3. kademe');
ok(kurucuKalan(6100)===null&&kurucuKalan(null)===null&&kurucuKalan(-1)===null&&kurucuKalan(NaN)===null,'son kademe ya da bilinmeyen: null');
ok(omurUrun(1)==='umi_omur_t1'&&omurUrun(4)==='umi_omur_t4','ömür boyu ürün kimliği');
ok(kurucuOku({satilan:37})===37&&kurucuOku({satilan:0})===0,'sayaç okunur');
ok(kurucuOku({satilan:-1})===null&&kurucuOku({satilan:'5'})===null&&kurucuOku({satilan:1.5})===null&&kurucuOku(null)===null&&kurucuOku({})===null,'geçersiz sayaç null');
// Günlük haklar
const g1=new Date(2026,11,18,10,0).getTime(),g1gec=new Date(2026,11,18,23,59).getTime(),g2=new Date(2026,11,19,0,1).getTime();
ok(gunAnahtar(g1)==='2026-12-18'&&gunAnahtar(g2)==='2026-12-19','gün anahtarı yerel');
let k=null;
for(let i=0;i<5;i++){const r=hakKullan(k,'kars','gida',g1);ok(r.izin&&r.kalan===4-i,'gıda karşılaştırma '+(i+1)+'. hak, kalan '+(4-i));k=r.kayit}
let r6=hakKullan(k,'kars','gida',g1gec);ok(!r6.izin&&r6.kalan===0,'6. karşılaştırma reddedilir');
ok(hakKalan(k,'kars','gida',g1)===0&&hakKalan(k,'kars','koz',g1)===5&&hakKalan(k,'gecmis','gida',g1)===5,'tür ve özellik ayrı sayılır');
ok(hakKalan(k,'kars','gida',g2)===5&&hakKullan(k,'kars','gida',g2).izin,'ertesi gün hak yenilenir');
ok(hakKalan(null,'yok','gida',g1)===0&&!hakKullan(null,'yok','gida',g1).izin,'bilinmeyen özellik izin vermez');
ok(hakKalan({g:'2026-12-18',kars:{gida:'x'}},'kars','gida',g1)===5,'bozuk sayı 0 sayılır');
ok(hakKalan({g:'2026-12-18',kars:{gida:99}},'kars','gida',g1)===0,'taşan sayı sınırda kalır');
ok(hakTemiz({g:'2026-12-18',kars:{gida:2}},g1).kars.gida===2,'aynı gün kayıt korunur');
// Premium durumu
const now=g1;
ok(premiumAcik({plan:'omur'},now),'ömür boyu açık');
ok(premiumAcik({plan:'yillik',bitis:now+1},now)&&!premiumAcik({plan:'yillik',bitis:now},now)&&!premiumAcik({plan:'aylik',bitis:now-1},now),'abonelik bitişte kapanır');
ok(!premiumAcik(null,now)&&!premiumAcik({plan:'x',bitis:now+1e9},now)&&!premiumAcik({plan:'aylik'},now)&&!premiumAcik('omur',now),'geçersiz durum kapalı');
// Aile
let a=aileTemiz({secili:'u2',uyeler:[{id:'u1',ad:' Ayşe ',p:{al:['sut']}},{id:'u1',ad:'Kopya'},{id:'ben',ad:'X'},{id:'u3',ad:''},{id:'u2',ad:'Mehmet'},{id:'u4',ad:'C'},{id:'u5',ad:'D'},{id:'u6',ad:'E'}]});
ok(a.uyeler.length===PREMIUM_AYAR.aileEnFazla&&a.uyeler[0].ad==='Ayşe'&&a.uyeler[0].p.al[0]==='sut','aile temizlenir, en çok 4, ad kırpılır');
ok(a.secili==='u2','geçerli seçim korunur');
ok(aileTemiz({secili:'yok',uyeler:[]}).secili==='ben'&&aileTemiz(null).secili==='ben'&&aileTemiz({uyeler:'x'}).uyeler.length===0,'geçersiz seçim Ben');
ok(aileEkleHata(a,'Zeynep')==='dolu','4 üyeden sonra eklenmez');
const b=aileTemiz({uyeler:[{id:'u1',ad:'Ayşe'}]});
ok(aileEkleHata(b,'  ')==='bos'&&aileEkleHata(b,'ayşe')==='ayni'&&aileEkleHata(b,'Ali')===null,'boş, aynı ad, geçerli ad');
// Sınırlar (mutasyon ölçümü 18.12.2026: bu denetimler olmadan kaçan değişiklikler)
ok(kurucuKademe(99)===1&&kurucuKademe(100)===2&&kurucuKademe(1099)===2&&kurucuKademe(1100)===3&&kurucuKademe(6099)===3&&kurucuKademe(6100)===4,'kademe sınırları 100/1100/6100');
ok(gunAnahtar(new Date(2026,8,9,12).getTime())==='2026-09-09'&&gunAnahtar(new Date(2026,9,10,12).getTime())==='2026-10-10','gün anahtarı iki haneli (9 → 09, 10 → 10)');
{const N=Date.now(),g=gunAnahtar(N);
 ok(hakKalan({g,kars:{gida:0}},'kars','gida',N)===5&&hakKalan({g,kars:{gida:-2}},'kars','gida',N)===5&&hakKalan({g,kars:{gida:'3'}},'kars','gida',N)===5,'0, negatif ve metin kullanım 0 sayılır');
 ok(hakKalan({g,kars:{gida:1}},'kars','gida',N)===4,'1 kullanım 4 bırakır');
 ok(hakKullan(null,'kars','gida',Date.now()).kayit.kars.gida===1&&hakKullan(null,'kars','xx',Date.now()).kayit.kars.gida===1,'tanımsız tür gıda sayılır');
 ok(hakKullan(null,'kars','gida',Date.now()).kayit.kars.koz===0,'gıda hakkı kozmetiği düşürmez');}
{const c=aileTemiz({secili:'u2',uyeler:[{id:'u1',ad:'A',p:{al:['x']}},{id:'u2',ad:'B',p:'bozuk'},{ad:'Kimliksiz'},{id:5,ad:'Sayı'}]});
 ok(c.uyeler.map(u=>u.id).join()==='u1,u2','kimliksiz ve sayı kimlikli üye atılır: '+c.uyeler.map(u=>u.id).join());
 ok(JSON.stringify(c.uyeler[0].p)==='{"al":["x"]}'&&JSON.stringify(c.uyeler[1].p)==='{}','profil nesne değilse boş');
 ok(c.secili==='u2'&&aileTemiz({secili:'u9',uyeler:[{id:'u1',ad:'A'}]}).secili==='ben','seçili yalnız var olan üye');
 ok(aileTemiz({uyeler:[null,{id:'u1',ad:'A'}]}).uyeler.length===1,'boş üye atılır');}
console.log(hata?hata+' hata':'premium: tamam');process.exit(hata?1:0);
