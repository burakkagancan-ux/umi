// iOS kabuğuna (Capacitor) bağlı kapılar: iki klasik betik kapısı ve Swift'teki öz-sınama kapısı. Çalıştır: node test/kabuk.js
//  1. js/magaza.js yerelTest(): test bayrakları (?magaza=sahte, ?ornek=1) yalnız yerel geliştirme sunucusunda (http/https + localhost)
//     geçerli. Uygulamanın adresi de capacitor://localhost'tur; orada kapalı olmalı (denetim IOS-07: mağaza derlemesinde sahte mağaza
//     bayrağıyla ücretsiz Premium açılabiliyordu).
//  2. js/tema.js: elle seçilen tema durum çubuğuna (saat, pil) bildirilir (denetim IOS-06: telefon açık temadayken uygulamada Koyu
//     seçilince koyu zeminde koyu yazı kalıyordu). Capacitor çekirdeğinin SystemBars eklentisi: DARK = koyu zemin/açık yazı,
//     LIGHT = açık zemin/koyu yazı, DEFAULT = telefona göre. Web'de (Capacitor yok ya da yerel değil) çağrı yapılmaz, sayfa kırılmaz.
//  3. Swift (uygulama/ios-kaynak): simülatör öz-sınamasının kapıları (-yerelDeneme, -faIzinDeneme argümanları, köprünün denemeKaynak
//     yöntemi) yalnız Debug derlemede vardır (#if DEBUG); mağaza derlemesine sızarsa sayfadaki herhangi bir betik köprüye görüntü verebilir.
const fs=require('fs'),vm=require('vm'),path=require('path');
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('HATA',m)}};
const J=f=>fs.readFileSync(path.join(__dirname,'..','js',f),'utf8');
const bellek=o=>({v:Object.assign({},o||{}),getItem(k){return k in this.v?this.v[k]:null},setItem(k,s){this.v[k]=String(s)},removeItem(k){delete this.v[k]}});

// ---- 1. yerelTest / magazaSahte
function magaza(adres,capacitor,oturum){
  const u=new URL(adres),ss=bellek(oturum);
  const w={Capacitor:capacitor};
  const c=vm.createContext({window:w,location:{protocol:u.protocol,hostname:u.hostname,search:u.search,href:u.href},sessionStorage:ss,URLSearchParams,
    OCR_URL:'',depoJson:()=>null,depoYaz:()=>true,depoSil:()=>true});
  vm.runInContext(J('magaza.js'),c);
  return vm.runInContext('({yerel:yerelTest(),sahte:magazaSahte(),var_:magazaVar()})',c);
}
const yerelKabuk=()=>({isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{}});
let r=magaza('http://localhost:8080/ocr.html?magaza=sahte');
ok(r.yerel===true&&r.sahte===true&&r.var_===true,'yerel sunucu (http://localhost): test bayrağı geçerli '+JSON.stringify(r));
r=magaza('http://127.0.0.1:4173/ocr.html?magaza=sahte');
ok(r.yerel===true&&r.sahte===true,'yerel sunucu (127.0.0.1): test bayrağı geçerli '+JSON.stringify(r));
r=magaza('https://localhost/ocr.html?magaza=sahte');
ok(r.yerel===true&&r.sahte===true,'yerel sunucu (https://localhost): test bayrağı geçerli '+JSON.stringify(r));
r=magaza('http://localhost:8080/ocr.html');
ok(r.yerel===true&&r.sahte===false&&r.var_===false,'yerel sunucu, bayrak yok: sahte mağaza kapalı '+JSON.stringify(r));
r=magaza('https://burakkagancan-ux.github.io/umi/ocr.html?magaza=sahte');
ok(r.yerel===false&&r.sahte===false&&r.var_===false,'canlı site: test bayrağı etkisiz '+JSON.stringify(r));
r=magaza('capacitor://localhost/ocr.html?magaza=sahte',yerelKabuk());
ok(r.yerel===false&&r.sahte===false&&r.var_===false,'iOS uygulaması (capacitor://localhost): adresteki bayrak etkisiz '+JSON.stringify(r));
r=magaza('capacitor://localhost/ocr.html',yerelKabuk(),{umi_magaza:'sahte',umi_ornek:'1'});
ok(r.yerel===false&&r.sahte===false&&r.var_===false,'iOS uygulaması: oturumda kalmış bayrak da etkisiz '+JSON.stringify(r));
r=magaza('capacitor://localhost/ocr.html?magaza=sahte',undefined);
ok(r.yerel===false&&r.sahte===false,'capacitor:// adresi, köprü nesnesi henüz yokken de etkisiz (yalnız http/https yerel sayılır) '+JSON.stringify(r));
r=magaza('http://localhost:8080/ocr.html?magaza=sahte',yerelKabuk());
ok(r.yerel===false&&r.sahte===false,'köprü yerel platform diyorsa adres ne olursa olsun etkisiz (canlı yeniden yükleme sunucusu) '+JSON.stringify(r));
r=magaza('http://localhost:8080/ocr.html?magaza=sahte',{isNativePlatform:()=>false,Plugins:{}});
ok(r.yerel===true&&r.sahte===true,'Capacitor nesnesi var ama yerel değil (web): yerel sunucuda bayrak geçerli '+JSON.stringify(r));
r=magaza('http://localhost:8080/ocr.html?magaza=sahte',{isNativePlatform(){throw new Error('x')}});
ok(r.yerel===false&&r.sahte===false,'köprü hata verirse kapı kapalı kalır (açık tarafa düşmez) '+JSON.stringify(r));
r=magaza('file:///Users/x/ocr.html?magaza=sahte');
ok(r.yerel===false,'file:// yerel sunucu sayılmaz '+JSON.stringify(r));

// ---- 2. tema → durum çubuğu
function tema(depo,capacitor,telefonKoyu){
  const cagri=[],dinleyici={},ms=[];
  const mq={matches:!!telefonKoyu,addEventListener(ad,f){dinleyici.mq=f}};
  const w={Capacitor:typeof capacitor==='function'?capacitor(cagri):capacitor,matchMedia:()=>mq,addEventListener(ad,f){dinleyici[ad]=f}};
  const kok={oz:{},setAttribute(k,v){this.oz[k]=v}};
  const c=vm.createContext({window:w,document:{documentElement:kok,querySelectorAll:()=>ms}});
  vm.runInContext(J('depo.js'),c);
  c.__arka=bellek(depo);vm.runInContext('DEPO_ARKA=__arka',c);
  let hata=null;
  try{vm.runInContext(J('tema.js'),c)}catch(e){hata=e}
  return {cagri,kok,mq,dinleyici,hata,sec:s=>vm.runInContext('temaSec('+JSON.stringify(s)+')',c),uygula:()=>vm.runInContext('temaUygula()',c)};
}
const cubuklu=cagri=>({isNativePlatform:()=>true,Plugins:{SystemBars:{setStyle(o){cagri.push(o&&o.style);return Promise.resolve()}}}});
const son=t=>t.cagri[t.cagri.length-1];
let t=tema({},undefined,false);
ok(!t.hata&&t.kok.oz['data-tema']==='acik'&&t.cagri.length===0,'web (Capacitor yok): tema uygulanır, durum çubuğu çağrısı yok, hata yok: '+(t.hata&&t.hata.message));
t=tema({tema:'koyu'},cagri=>({isNativePlatform:()=>false,Plugins:{SystemBars:{setStyle(o){cagri.push(o.style)}}}}),false);
ok(!t.hata&&t.kok.oz['data-tema']==='koyu'&&t.cagri.length===0,'Capacitor var ama yerel değil: durum çubuğu çağrısı yok');
t=tema({},cubuklu,false);
ok(!t.hata&&son(t)==='DEFAULT','uygulama, seçim yok (telefona göre): açılışta DEFAULT gider ('+t.cagri.join(',')+')');
t.sec('koyu');ok(son(t)==='DARK'&&t.kok.oz['data-tema']==='koyu','Koyu seçilince durum çubuğu DARK (koyu zemin, açık yazı): '+son(t));
t.sec('acik');ok(son(t)==='LIGHT'&&t.kok.oz['data-tema']==='acik','Açık seçilince durum çubuğu LIGHT (açık zemin, koyu yazı): '+son(t));
t.sec('');ok(son(t)==='DEFAULT','Telefona göre seçilince durum çubuğu DEFAULT: '+son(t));
t=tema({tema:'koyu'},cubuklu,false);
ok(son(t)==='DARK','kayıtlı seçim Koyu, telefon açık temada: açılışta DARK ('+t.cagri.join(',')+')');
t=tema({tema:'acik'},cubuklu,true);
ok(son(t)==='LIGHT'&&t.kok.oz['data-tema']==='acik','kayıtlı seçim Açık, telefon koyu temada: açılışta LIGHT ('+t.cagri.join(',')+')');
t=tema({tema:'koyu'},cubuklu,false);const once=t.cagri.length;
t.mq.matches=true;if(t.dinleyici.mq)t.dinleyici.mq();
ok(son(t)==='DARK'&&t.cagri.length>=once,'telefonun teması değişince elle seçim korunur (DARK): '+son(t));
t=tema({},cubuklu,true);
ok(son(t)==='DEFAULT'&&t.kok.oz['data-tema']==='koyu','telefona göre + telefon koyu: sayfa koyu, durum çubuğu sisteme bırakılır (DEFAULT)');
// Başka sekmede/sayfada seçim değişince (storage olayı) bu sayfa da durum çubuğunu günceller
t=tema({},cubuklu,false);t.sec('koyu');const k0=t.cagri.length;
ok(typeof t.dinleyici.storage==='function','storage dinleyicisi kayıtlı');
if(t.dinleyici.storage)t.dinleyici.storage({key:'tema'});
ok(t.cagri.length>k0&&son(t)==='DARK','storage olayı durum çubuğunu yeniden bildirir: '+son(t));
// Eklenti hata verirse sayfa kırılmaz, tema yine uygulanır
t=tema({tema:'koyu'},()=>({isNativePlatform:()=>true,Plugins:{SystemBars:{setStyle(){throw new Error('köprü yok')}}}}),false);
ok(!t.hata&&t.kok.oz['data-tema']==='koyu','setStyle hata fırlatırsa tema yine uygulanır: '+(t.hata&&t.hata.message));
let yakalanmayan=0;const say=()=>{yakalanmayan++};process.on('unhandledRejection',say);
t=tema({tema:'koyu'},()=>({isNativePlatform:()=>true,Plugins:{SystemBars:{setStyle(){return Promise.reject(new Error('reddedildi'))}}}}),false);
ok(!t.hata&&t.kok.oz['data-tema']==='koyu','setStyle reddederse tema yine uygulanır');
t=tema({tema:'koyu'},()=>({isNativePlatform:()=>true,Plugins:{}}),false);
ok(!t.hata&&t.kok.oz['data-tema']==='koyu','eklenti kayıtlı değilse (eski kabuk) tema yine uygulanır');
t=tema({tema:'koyu'},()=>({isNativePlatform(){throw new Error('x')}}),false);
ok(!t.hata&&t.kok.oz['data-tema']==='koyu','köprü hata verirse tema yine uygulanır');

// ---- 3. Swift: öz-sınama kapıları yalnız #if DEBUG içinde
// Sözün, yorum olmayan satırlarda #if DEBUG ... (#else | #endif) dışında geçtiği satır numaraları; ic: içeride geçtiği satır sayısı
function debugDisi(kaynak,soz){
  const yigin=[],dis=[];let ic=0;
  kaynak.split('\n').forEach((l,i)=>{
    const s=l.trim();
    if(/^#if\b/.test(s)){yigin.push(/^#if\s+DEBUG\s*(\/\/.*)?$/.test(s));return}
    if(/^#(else|elseif)\b/.test(s)){if(yigin.length)yigin[yigin.length-1]=false;return}
    if(/^#endif\b/.test(s)){yigin.pop();return}
    if(s.startsWith('//')||!l.includes(soz))return;
    if(yigin.some(Boolean))ic++;else dis.push(i+1);
  });
  return {dis,ic};
}
const SW=f=>fs.readFileSync(path.join(__dirname,'..','uygulama','ios-kaynak',f),'utf8');
let d=debugDisi('a\n#if DEBUG\nlet x = "-deneme"\n#endif\nb','-deneme');
ok(d.dis.length===0&&d.ic===1,'denetim: #if DEBUG içindeki söz içeride sayılır '+JSON.stringify(d));
d=debugDisi('#if DEBUG\nx\n#else\nlet x = "-deneme"\n#endif','-deneme');
ok(d.dis.length===1&&d.dis[0]===4,'denetim: #else kolundaki söz dışarıda sayılır '+JSON.stringify(d));
d=debugDisi('#if DEBUG\n#if os(iOS)\nx\n#endif\nlet x = "-deneme"\n#endif\nlet y = "-deneme"\n// "-deneme"','-deneme');
ok(d.ic===1&&d.dis.length===1&&d.dis[0]===7,'denetim: iç içe #if, dışarıdaki söz ve yorum satırı ayrılır '+JSON.stringify(d));
[['UmiViewController.swift','-yerelDeneme',1],['UmiViewController.swift','-faIzinDeneme',1],['UmiViewController.swift','static let deneme',1],
 ['YerelOkuEklentisi.swift','denemeKaynak',2]].forEach(([dosya,soz,enAz])=>{
  const r=debugDisi(SW(dosya),soz);
  ok(r.dis.length===0,dosya+': "'+soz+'" #if DEBUG dışında (satır '+r.dis.join(', ')+'): mağaza derlemesine girer');
  ok(r.ic>=enAz,dosya+': "'+soz+'" #if DEBUG içinde en az '+enAz+' kez bekleniyordu, bulunan '+r.ic+' (denetim boşa dönmesin)');
});

setTimeout(()=>{
  ok(yakalanmayan===0,'reddeden setStyle yakalanmamış söz bırakmaz ('+yakalanmayan+')');
  process.removeListener('unhandledRejection',say);
  console.log(n+' kabuk denetimi, '+fail+' hata');process.exit(fail?1:0);
},30);
