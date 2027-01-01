// js/yerel_yetenek.js: uygulamada titreşim ve paylaşım eklentisi, tarayıcıda web yedeği (28.12.2026).
const fs=require('fs'),path=require('path'),vm=require('vm');
const KOD=fs.readFileSync(path.join(__dirname,'..','js','yerel_yetenek.js'),'utf8');
let hata=0,n=0;const ok=(k,ad)=>{n++;if(!k){hata++;console.log('HATA '+ad)}};
function kur(Capacitor,vibrate){const w={Capacitor},c={window:w,navigator:vibrate?{vibrate}:{}};vm.createContext(c);vm.runInContext(KOD,c);return c}
const yerel=P=>({isNativePlatform:()=>true,Plugins:P});
(async()=>{
  let t=[],c=kur(undefined,s=>t.push(s));
  c.yerelTitret();ok(t.join()==='60','tarayıcıda navigator.vibrate(60)');
  ok(c.yerelMetinPaylas('m','b',()=>{},()=>{})===false,'tarayıcıda paylaşım çağırana kalır');
  c=kur({isNativePlatform:()=>false,Plugins:{Haptics:{notification(){t.push('H')}},Share:{share(){t.push('S')}}}},s=>t.push(s));t=[];
  c.yerelTitret();ok(t.join()==='60'&&!c.yerelMetinPaylas('m','b'),'web derlemesinde eklenti çağrılmaz');
  t=[];c=kur(yerel({Haptics:{notification(o){t.push(o.type);return Promise.reject(new Error('x'))}}}),s=>t.push(s));
  c.yerelTitret();ok(t.join()==='SUCCESS','uygulamada Haptics, vibrate değil');
  c=kur(yerel({}),null);c.yerelTitret();ok(c.yerelMetinPaylas('m','b')===false,'eski derlemede (eklenti yok) hata yok, web yedeği');
  for(const [ad,sonuc,bek] of [['paylaşıldı',()=>Promise.resolve({}),'oldu'],['vazgeçildi',()=>Promise.reject(new Error('Share canceled')),''],['hata',()=>Promise.reject(new Error('Error sharing item')),'olmadi']]){
    const o=[];let g=null;c=kur(yerel({Share:{share(x){g=x;return sonuc()}}}));
    const r=c.yerelMetinPaylas('metin','baslik',()=>o.push('oldu'),()=>o.push('olmadi'));
    await new Promise(s=>setTimeout(s,5));
    ok(r===true&&g.text==='metin'&&g.title==='baslik'&&o.join()===bek,'paylaşım: '+ad+' → '+o.join());
  }
  c=kur(yerel({Share:{share(){throw new Error('x')}}}));ok(c.yerelMetinPaylas('m','b')===false,'share fırlatırsa web yedeği');
  // Android'in geri tuşu: en üstteki katman tek basışta kapanır, kapanacak bir şey yoksa kabuğa bırakılır
  const geri=(sinif,sayfa)=>{const o=[],g=kur(yerel({}));
    g.document={getElementById:k=>k==='sheet'&&sayfa!==undefined?{hidden:!sayfa}:null,body:{classList:{contains:x=>sinif.split(' ').includes(x)}}};
    g.closeSheet=()=>o.push('sayfa');g.closeCompare=()=>o.push('kars');g.kayitKapat=()=>o.push('kayit');return g.uygulamaGeri()+':'+o.join()};
  ok(geri('mode-kars mode-kayit',true)==='true:sayfa','geri: önce alt sayfa');
  ok(geri('mode-kars mode-kayit',false)==='true:kars','geri: sonra karşılaştırma');
  ok(geri('mode-kayit',false)==='true:kayit','geri: Kaydedilen Ürünlerim');
  ok(geri('mode-profil',false)==='false:'&&geri('')==='false:','geri: kapanacak bir şey yoksa kabuğa bırakılır (ansiklopedide alt sayfa yok)');
  // Android web görünümünde navigator.share yok: dosya yerel eklentiyle yazılıp Share menüsüyle verilir (01.01.2027)
  const pay=(P,nav)=>{const w={Capacitor:yerel(P)},g={window:w,navigator:nav||{},setTimeout,
    FileReader:class{readAsDataURL(f){this.result='data:x;base64,'+Buffer.from(f.icerik).toString('base64');setTimeout(()=>this.onload(),0)}}};
    vm.createContext(g);vm.runInContext(KOD,g);return g.navigator};
  const dosya={name:'yedek.json',icerik:'{"a":"ğ"}'},iz=[];let share=()=>Promise.resolve({});
  const P={UmiDosya:{yaz(x){iz.push(x);return Promise.resolve({yol:'file:///onbellek/yedek.json'})}},Share:{share(x){iz.push(x);return share()}}};
  let nv=pay(P);
  ok(nv.canShare({files:[dosya]})===true&&nv.canShare({files:[dosya,dosya]})===false,'Android: tek dosya paylaşılabilir');
  await nv.share({files:[dosya],text:'m',title:'b'});
  ok(iz.length===2&&iz[0].ad==='yedek.json'&&Buffer.from(iz[0].veri,'base64').toString()==='{"a":"ğ"}','Android: dosya içeriğiyle yazılır');
  ok(iz[1]&&iz[1].files.join()==='file:///onbellek/yedek.json'&&iz[1].text==='m'&&iz[1].title==='b','Android: menü yazılan dosyayla açılır');
  const sonuc=async()=>{try{await nv.share({files:[dosya]});return 'oldu'}catch(e){return e.name}};
  share=()=>Promise.reject(new Error('Share canceled'));ok(await sonuc()==='AbortError','Android: vazgeçme AbortError');
  share=()=>Promise.reject(new Error('bozuk'));ok(await sonuc()==='Error','Android: hata vazgeçme sayılmaz');
  const kendi=()=>{};ok(pay(P,{share:kendi}).share===kendi,'navigator.share varsa (iPhone) değişmez');
  ok(pay({Share:P.Share}).share===undefined,'eski kabukta (UmiDosya yok) tanım eklenmez');
  console.log(n+' yerel yetenek denetimi, '+hata+' hata');process.exit(hata?1:0);
})();
