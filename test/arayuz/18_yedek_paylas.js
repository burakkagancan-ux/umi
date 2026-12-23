// Arayüz testi, 18. grup: uygulamada yedek dosyasının paylaşılması (22.12.2026, denetim IOS-03). Ana davranış test/kabul/yedek_uygulama.js'te
// (kör kabul); burada onun görmediği köşeler: share ya da canShare söz döndürmeden hata fırlatırsa, File yoksa (eski web görünümü) düğme
// kilitli kalmaz ve "paylaşılamadı" yazar; yeni basış eski iletiyi hemen siler; ileti ekran okuyucuya duyurulur (role=status).
// Tek başına çalışmaz; test/arayuz.js bütün grupları kendi sunucularıyla paralel çalıştırır.
const {yerlesince,newPage,ACILIS}=require('./ortak.js');
const OLMADI='Yedek dosyası bu cihazda paylaşılamadı.',OLDU='Yedek dosyası paylaşıldı.',INDIR='Yedek dosyası indir';
const KAYIT=[{id:'k1',t:1,u:1,mode:'gida',name:'Gofret',note:'',text:'İçindekiler: su, E100, tuz.',oz:{u:0,d:0,top:[]}}];

module.exports=async({br,B,opt,ok})=>{
  // mod: sayfa yüklenmeden önce kurulan paylaşım taklidi. share çağrıları sayılır (PAY.n); söz testin eliyle çözülür (PAY.birak)
  async function kur(mod){
    const ctx=await br.newContext({...opt,locale:'tr-TR'}),p=await newPage(ctx),errs=[];
    p.on('pageerror',e=>errs.push(e.message));
    await p.addInitScript(([K,mod])=>{
      window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{}};
      if(!localStorage.getItem('kayitli'))localStorage.setItem('kayitli',JSON.stringify(K));
      window.PAY={n:0,birak:null};
      const tanim=(ad,value)=>Object.defineProperty(Navigator.prototype,ad,{value,configurable:true,writable:true});
      tanim('canShare',function(){if(mod==='canshare_firlatir')throw new TypeError('x');return true});
      tanim('share',function(){
        window.PAY.n++;
        if(mod==='share_firlatir'&&window.PAY.n===1)throw new TypeError('x');
        return new Promise((coz,red)=>{window.PAY.birak=h=>h?red(new DOMException(h,h)):coz()});
      });
      if(mod==='file_yok')window.File=undefined;
    },[KAYIT,mod]);
    await p.goto(B+'ocr.html');await p.waitForFunction(ACILIS);
    await p.evaluate(()=>kayitAc());
    const d=p.getByRole('button',{name:INDIR,exact:true});await d.waitFor({state:'visible',timeout:8000});
    const s={ctx,p,errs,d,
      oku:()=>p.evaluate(()=>{const y=document.querySelector('#kayit .kyedek .how:last-child'),b=[...document.querySelectorAll('#kayit .kyedek button')][0];
        return JSON.stringify([y.textContent,b.disabled,PAY.n])}),
      birak:h=>p.evaluate(h=>PAY.birak(h),h||null)};
    s.yerles=()=>yerlesince(s.oku,4000,300);
    return s;
  }
  const durum=async(ad,mod,f)=>{
    let s=null;
    try{s=await kur(mod);await f(s,m=>'yedek '+ad+': '+m);ok(s.errs.length===0,'yedek '+ad+': sayfa hatası '+s.errs.join(' | '))}
    catch(e){ok(false,'yedek '+ad+' durdu: '+String(e.message).split('\n')[0])}
    finally{if(s)await s.ctx.close().catch(()=>{})}
  };

  // 1. share söz döndürmeden fırlatır (eski web görünümü): ileti çıkar, düğme açık kalır; ikinci basış paylaşır
  await durum('1 share fırlatır','share_firlatir',async(s,m)=>{
    await s.d.click();
    ok(await s.yerles()===JSON.stringify([OLMADI,false,1]),m('ilk basış: ileti, açık düğme ve tek çağrı bekleniyordu '+await s.oku()));
    await s.d.click();
    // Yeni basış eski iletiyi hemen siler: paylaşım sürerken "paylaşılamadı" ekranda kalmaz, düğme kapalıdır
    ok(await s.yerles()===JSON.stringify(['',true,2]),m('paylaşım sürerken eski ileti kaldı ya da düğme açık '+await s.oku()));
    await s.birak();
    ok(await s.yerles()===JSON.stringify([OLDU,false,2]),m('paylaşım bitince '+await s.oku()));
  });

  // 2. canShare fırlatır: share çağrılmaz, ileti çıkar, düğme açık
  await durum('2 canShare fırlatır','canshare_firlatir',async(s,m)=>{
    await s.d.click();
    ok(await s.yerles()===JSON.stringify([OLMADI,false,0]),m(await s.oku()));
  });

  // 3. File yok: sayfa hatası olmadan ileti
  await durum('3 File yok','file_yok',async(s,m)=>{
    await s.d.click();
    ok(await s.yerles()===JSON.stringify([OLMADI,false,0]),m(await s.oku()));
  });

  // 4. İleti ekran okuyucuya duyurulur; pencere kapatılınca (AbortError) ileti yok, düğme yeniden açık
  await durum('4 duyuru ve vazgeçme','',async(s,m)=>{
    ok(await s.p.evaluate(()=>document.querySelector('#kayit .kyedek .how:last-child').getAttribute('role'))==='status',m('ileti satırında role=status yok'));
    await s.d.click();
    ok(await s.yerles()===JSON.stringify(['',true,1]),m('paylaşım sürerken '+await s.oku()));
    await s.birak('AbortError');
    ok(await s.yerles()===JSON.stringify(['',false,1]),m('pencere kapatılınca '+await s.oku()));
  });
};
