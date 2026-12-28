// Arayüz testlerinde uygulamanın iç durumunu elle yazma (gözlem 0317): node test/ic_durum_denetle.js
// page.evaluate içinde uygulama küreseline atama (HSCAN=true, BARKOD={…}, barkodAra=…) testi kullanıcının yolundan ayırır: kapının okuduğu
// değişkeni test yazınca kapı bozulsa da test geçer. Yerine kullanıcının eylemi (tıkla, yaz, dosya ver) ya da dış bağımlılığın sahtesi
// (p.route, köprü nesnesi). Var olan örnekler TABAN'da, sayı yalnız azalabilir. Kabul testlerinde (test/kabul/) taban sıfırdır.
const fs=require('fs'),path=require('path');
const K=path.join(__dirname,'..');
const TABAN={
  'test/arayuz/18_butun_bozma.js':1,'test/arayuz/18_katki_gonderim.js':6,'test/arayuz/18_kayit_profil.js':4,'test/arayuz/18_okuma_bozma.js':1,
  'test/arayuz/18_simge_yukleyici.js':2,'test/arayuz/18_sonuca_donus.js':2,'test/arayuz/18_veri_eksik.js':8,'test/arayuz/19_ev_asit.js':3,
  'test/arayuz/1_acilis_barkod_besin.js':26,'test/arayuz/2_analiz_karsilastirma_kayit.js':1,'test/arayuz/8_ulke.js':6,'test/arayuz/ortak.js':2,
};
let hata=0;const ok=(k,m)=>{if(!k){hata++;console.log('HATA: '+m)}};
// Klasik betiklerin üst düzey adları (modüller küresel ad vermez)
function kureseller(s){
  const G=new Set();
  if(/^(import|export) /m.test(s))return G;
  for(const l of s.split('\n')){
    const f=/^(?:async\s+)?function\s+([\w$]+)/.exec(l);if(f)G.add(f[1]);
    const v=/^(?:var|let|const)\s+(.*)$/.exec(l);if(!v)continue;
    let d=0,duz='';for(const c of v[1]){if('([{'.includes(c))d++;else if(')]}'.includes(c))d--;duz+=d>0&&c===','?';':c}
    for(const x of duz.split(',')){const k=/^\s*([A-Za-z_$][\w$]*)\s*(=|;|$)/.exec(x);if(k)G.add(k[1])}
  }
  return G;
}
function say(s,G){
  let n=0;
  for(const m of s.matchAll(/\b(?:evaluate|addInitScript|\$eval|\$\$eval|waitForFunction)\(/g)){
    let i=m.index+m[0].length,d=1;const bas=i;for(;d&&i<s.length;i++){if(s[i]==='(')d++;else if(s[i]===')')d--}
    const g=s.slice(bas,i-1);
    for(const a of g.matchAll(/(?<![\w$.'"-])(?:window\.)?([A-Za-z_$][\w$]*)\s*=(?![=>])/g)){
      if(!G.has(a[1]))continue;
      const ad=a[1].replace(/\$/g,'\\$&');
      if(new RegExp('\\b(?:const|let|var)\\s[^;]*(?<![\\w$.])'+ad+'\\s*=').test(g)&&!/window\.$/.test(g.slice(0,a.index+7)))continue;   // gövdede yerel tanımlı
      n++;
    }
  }
  return n;
}
const D=new Set(['HSCAN','BARKOD','kayitAc']);
ok(say("await p.evaluate(()=>{HSCAN=true;run()});",D)===1,'ölçer: küresele atamayı saymıyor');
ok(say("await p.evaluate(()=>{HSCAN=BARKOD=null});",D)===2,'ölçer: zincirleme atamayı saymıyor');
ok(say("await p.evaluate(()=>{window.kayitAc=()=>1});",D)===1,'ölçer: window üzerinden atamayı saymıyor');
ok(say("await p.addInitScript(()=>{BARKOD={}});",D)===1,'ölçer: açılış betiğindeki atamayı saymıyor');
ok(say("await p.evaluate(()=>HSCAN===true&&BARKOD.x);HSCAN=1;",D)===0,'ölçer: okumayı ya da evaluate dışını sayıyor');
ok(say("await p.evaluate(()=>{const HSCAN=1;o.BARKOD=2;return HSCAN});",D)===0,'ölçer: yerel değişkeni ya da nesne alanını sayıyor');
const k=kureseller("var A=1,B={x:[1,2],y:3},C;\nfunction f(a){\n  var ic=1;\n}\nlet D=2;");
ok([...k].sort().join()==='A,B,C,D,f','ölçer: üst düzey adlar yanlış: '+[...k]);
ok(kureseller("export const X=1;").size===0,'ölçer: modülün adını küresel sayıyor');

const G=new Set();
for(const f of fs.readdirSync(path.join(K,'js')).filter(f=>f.endsWith('.js')))for(const a of kureseller(fs.readFileSync(path.join(K,'js',f),'utf8')))G.add(a);
ok(G.size>400&&G.has('HSCAN')&&G.has('BARKOD'),'ön koşul: uygulamanın küresel adları okunamadı ('+G.size+')');
let toplam=0,dosya=0;
for(const d of ['test/arayuz','test/kabul'])for(const f of fs.readdirSync(path.join(K,d)).filter(f=>f.endsWith('.js'))){
  const ad=d+'/'+f,n=say(fs.readFileSync(path.join(K,ad),'utf8'),G),t=TABAN[ad]||0;toplam+=n;dosya++;
  ok(n<=t,`${ad}: uygulamanın iç değişkenine ${n} atama (taban ${t}). Kullanıcının eylemini ya da dış bağımlılığın sahtesini kullan`);
  ok(n>=t,`${ad}: tabanın altında (${n} < ${t}); TABAN'ı ${n} yap`);
}
ok(dosya>80,'ön koşul: yalnız '+dosya+' test dosyası bulundu');
console.log(hata?hata+' hata':'tamam: iç duruma atama '+toplam+' (taban '+Object.values(TABAN).reduce((a,b)=>a+b,0)+'), '+dosya+' dosya');
process.exit(hata?1:0);
