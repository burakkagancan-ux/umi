// Düşen arayüz denetiminin kanıtı ve takımın kaynak sınırı (gözlem 0276, 0323): node test/arayuz_kanit.js
// test/arayuz/kanit.js ve kaynak.js sahte tarayıcıyla: düşünce açık sayfaların görüntüsü, DOM'u ve konsolu yazılır, sayfa kapatılmadan önce
// biter, kanıt alınamazsa test sürer; eşzamanlılık yüke göre; ikinci takım birinciyi bekler, ölmüş sahibin kilidi devralınır.
const fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');
const {kanit,ENCOK}=require('./arayuz/kanit.js'),{eszaman,kilitAl}=require('./arayuz/kaynak.js');
let n=0,fail=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('HATA',m)}};
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
const T=fs.mkdtempSync(path.join(os.tmpdir(),'umi_kanit_'));
class Sayfa{constructor(ad,bozuk){this.ad=ad;this.d={};this.kapali=false;this.bozuk=bozuk}
  on(o,f){(this.d[o]=this.d[o]||[]).push(f)}yay(o,x){(this.d[o]||[]).forEach(f=>f(x))}url(){return 'http://x/'+this.ad}
  async screenshot({path:y}){await bekle(40);if(this.bozuk||this.kapali)throw new Error('sayfa kapalı');fs.writeFileSync(y,'png')}
  async content(){await bekle(20);if(this.kapali)throw new Error('sayfa kapalı');return '<p>'+this.ad+'</p>'}
  async close(){this.kapali=true;this.yay('close')}}
class Baglam{constructor(b){this.d=[];this.s=[];this.b=b}on(o,f){if(o==='page')this.d.push(f)}
  async newPage(ad){const p=new Sayfa(ad||'s'+this.s.length,this.b);this.s.push(p);this.d.forEach(f=>f(p));return p}
  // Gerçek tarayıcı gibi: bağlam kapanınca sayfalar p.close() çağrılmadan kapanır (sayfanın kendi koruması devreye girmez)
  async close(){for(const p of this.s){p.kapali=true;p.yay('close')}}}
const tarayici={surum:7,version(){return this.surum},async newContext(o){return new Baglam(o&&o.bozuk)},async newPage(){return new Sayfa('tek')}};
const dosyalar=d=>fs.existsSync(d)?fs.readdirSync(d).sort():[];
(async()=>{
  // Düşmeyen grup hiçbir şey yazmaz
  let d=path.join(T,'a'),k=kanit(tarayici,{ad:'1_x',dizin:d});
  ok(k.br.version()===7,'sarmalayıcı tarayıcının öteki işlevlerini bozuyor');
  let c=await k.br.newContext(),p=await c.newPage('acilis');await p.close();await k.bitir();
  ok(!dosyalar(d).length,'düşmeyen grupta kanıt yazıldı: '+dosyalar(d));
  // Düşünce açık iki sayfa, kapanmadan önce; kapanmış sayfa yok
  p=await c.newPage('bir');const q=await c.newPage('iki');
  p.yay('console',{type:()=>'error',text:()=>'ağ koptu'});p.yay('pageerror',new Error('x tanımsız'));
  k.dustu('sonuç çizilmedi');p.yay('console',{type:()=>'log',text:()=>'sonraki'});await c.close();
  ok(dosyalar(d).join()==='1_x-1-1.html,1_x-1-1.png,1_x-1-1.txt,1_x-1-2.html,1_x-1-2.png,1_x-1-2.txt','düşüşün kanıtı eksik: '+dosyalar(d));
  const t=fs.readFileSync(path.join(d,'1_x-1-1.txt'),'utf8');
  ok(/sonuç çizilmedi/.test(t)&&/http:\/\/x\/bir/.test(t)&&/\[error\] ağ koptu/.test(t)&&/x tanımsız/.test(t)&&!/sonraki/.test(t)&&!/eksik/.test(t),'kanıt metni: '+t);
  ok(fs.readFileSync(path.join(d,'1_x-1-2.html'),'utf8')==='<p>iki</p>','DOM dökümü yanlış sayfadan');
  ok(p.kapali&&q.kapali,'bağlam kapanmalı');
  // Bağlamsız açılan sayfa da izlenir; üst sınırdan sonra kanıt birikmez
  d=path.join(T,'b');k=kanit(tarayici,{ad:'kabul/y',dizin:d});p=await k.br.newPage();
  for(let i=0;i<ENCOK+3;i++)k.dustu('d'+i);await p.close();
  ok(ENCOK>=1&&ENCOK<=20&&dosyalar(d).filter(f=>/png$/.test(f)).length===ENCOK,'grup başına kanıt sınırı: '+dosyalar(d).length);
  ok(dosyalar(d).every(f=>f.startsWith('kabul_y-')),'dosya adında klasör ayracı kalmamalı: '+dosyalar(d)[0]);
  // Görüntü alınamazsa hata fırlamaz, metin ve DOM kalır, neden yazılır
  d=path.join(T,'c');k=kanit(tarayici,{ad:'z',dizin:d});c=await k.br.newContext({bozuk:true});await c.newPage('u');
  k.dustu('m');await c.close();
  ok(dosyalar(d).join()==='z-1-1.html,z-1-1.txt'&&/kanıt eksik: sayfa kapalı/.test(fs.readFileSync(path.join(d,'z-1-1.txt'),'utf8')),'alınamayan görüntü: '+dosyalar(d));
  // Donmuş sayfa takımı durdurmaz
  d=path.join(T,'d');k=kanit(tarayici,{ad:'z',dizin:d,sure:60});c=await k.br.newContext();p=await c.newPage('don');p.screenshot=()=>new Promise(()=>{});
  k.dustu('m');const bitti=await Promise.race([c.close().then(()=>true),bekle(5000).then(()=>false)]);
  ok(bitti&&/süresi doldu/.test(fs.readFileSync(path.join(d,'z-1-1.txt'),'utf8')),'donan görüntü süre sınırıyla kesilmeli');

  // Eşzamanlılık
  ok(eszaman({env:{ARAYUZ_ESZAMAN:'3'},islemci:8,yuk:50})===3,'ARAYUZ_ESZAMAN geçerli olmalı');
  ok(eszaman({env:{},islemci:8,yuk:0.4})===8,'boş makinede işlemci sayısı');
  ok(eszaman({env:{},islemci:8,yuk:5.2})===3,'yüklü makinede boştaki işlemci sayısı');
  ok(eszaman({env:{},islemci:8,yuk:90})===2,'aşırı yükte en az 2');
  ok(eszaman({env:{ARAYUZ_ESZAMAN:'0'},islemci:4,yuk:0})===4,'geçersiz değer yok sayılmalı');

  // Kilit
  const kl=path.join(T,'takim.kilit'),ileti=[],o={dosya:kl,aralik:10,yaz:m=>ileti.push(m)};
  const birak=await kilitAl({...o});
  ok(fs.readFileSync(kl,'utf8')===String(process.pid)&&!ileti.length,'boş kilit hemen alınmalı');
  let alindi=false;const cocuk=spawn(process.execPath,['-e','setInterval(()=>{},1000)']);
  const ikinci=kilitAl({...o,pid:cocuk.pid}).then(b=>{alindi=true;return b});
  await bekle(120);ok(!alindi&&ileti.length===1&&/bekleniyor/.test(ileti[0]),'ikinci takım beklemeli ve bir kez söylemeli: '+ileti);
  birak();const b2=await ikinci;ok(alindi&&fs.readFileSync(kl,'utf8')===String(cocuk.pid),'bırakılan kilit ikinciye geçmeli');
  birak();ok(fs.existsSync(kl),'eski sahip başkasının kilidini silmemeli');
  const alma=x=>Promise.race([kilitAl({...o,...x}),bekle(3000)]);   // bitmeyen bekleme testi asmaz, düşürür
  const t0=Date.now(),v=await alma({enCok:80});if(v)v();
  ok(typeof v==='function'&&Date.now()-t0>=80&&/vazgeçildi/.test(ileti[ileti.length-1])&&fs.readFileSync(kl,'utf8')===String(cocuk.pid),'süre dolunca kilitsiz koşmalı, kilide dokunmamalı');
  cocuk.kill('SIGKILL');await new Promise(r=>cocuk.on('exit',r));
  const b3=await alma();
  ok(typeof b3==='function'&&fs.readFileSync(kl,'utf8')===String(process.pid),'ölmüş sahibin kilidi devralınmalı');if(b3)b3();
  fs.writeFileSync(kl,'');const taze=await alma({enCok:60});ok(typeof taze==='function'&&fs.existsSync(kl),'yeni oluşan boş kilit silinmemeli');
  const eski=new Date(Date.now()-60e3);fs.utimesSync(kl,eski,eski);const b4=await alma({enCok:1000});
  ok(typeof b4==='function'&&fs.readFileSync(kl,'utf8')===String(process.pid),'yarım kalmış boş kilit devralınmalı');if(b4)b4();
  b2&&b2();fs.rmSync(T,{recursive:true,force:true});
  console.log(n+' kanıt/kaynak denetimi, '+fail+' hata');process.exit(fail?1:0);
})().catch(e=>{console.log('HATA durdu:',e.stack);process.exit(1)});
