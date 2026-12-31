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
  console.log(n+' yerel yetenek denetimi, '+hata+' hata');process.exit(hata?1:0);
})();
