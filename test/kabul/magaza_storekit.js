// Kabul testi: Umi Premium satın alma iOS uygulamasında doğrudan StoreKit 2 ile (yerel "UmiMagaza" köprüsü; RevenueCat yok).
// Web sitesinde satın alma yok. Kod görülmeden, yalnızca istenen davranıştan ve köprü sözleşmesinden yazıldı (K1–K11).
// Her denetim mesajı ölçüt kimliğiyle başlar. Öğeler rolüyle, görünen metniyle bulunur; uygulamanın içine bakılmaz.
//
// Dış yüzler: ağ (Worker /kurucu, route ile) ve iOS köprüsü (window.Capacitor, başlangıç betiğiyle). Sahte mağazanın durumu
// test tarafındadır (exposeFunction): her çağrı kaydedilir, her yanıt sayfaya en az bir kare sonra (40 ms) döner;
// "hakDegisti" olayı da test tarafından yayınlanır. Cihaz deposuna elle hiçbir şey yazılmaz.
//
// Varsayımlar (istekte açık yazmayanlar; sınayan olarak seçildi, doğrulanmadı):
//  - Plan seçeneği "radio" rolündedir ve fiyat metni seçeneğin içinde yazar (onyuz_premium.js'teki yapı); varsayılan plan Yıllık.
//  - "satilan" satılmış adet: 99 iken sıradaki alıcı 100'üncüdür (t1), 100 iken t2; 1100 iken t3; 6100 iken t4.
//  - Mağaza fiyatı yokken ekranda para birimli hiçbir tutar yazmaz (uydurma fiyat yok).
//  - Yenilenme/bitiş tarihi yılıyla yazılır (K10 2031 yılını arar).
//  - "K8c": köprü sözleşmesindeki iade olayı (hakDegisti, hak:null) açık Premium'u sayfa yenilenmeden kapatır.
const {gorunur,yerlesince}=require('./_ortak.js');

const dis=u=>!/^http:\/\/localhost:/.test(u);
const KURUCU=/\/kurucu(\?|$)/;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function yokla(fn,ms){const son=Date.now()+(ms||8000);for(;;){let v=false;try{v=await fn()}catch(e){v=false}if(v)return v;if(Date.now()>son)return false;await sleep(150)}}
const duz=t=>String(t).replace(/\s+/g,' ').trim();

const FIYAT={umi_premium_aylik:'₺123,45',umi_premium_yillik:'₺987,65',
  umi_omur_t1:'₺1.111,11',umi_omur_t2:'₺2.222,22',umi_omur_t3:'₺3.333,33',umi_omur_t4:'₺4.444,44'};
const PARA=/[₺$€£]\s?\d|\d\s?(₺|TL\b|€)/;

const TR={kod:'tr',pencere:'Umi Premium',devam:'Devam et',aylik:'Aylık',yillik:'Yıllık',omur:'Ömür boyu',acik:'Premium açık',
  acildi:'Umi Premium açıldı. Teşekkürler!',fiyatYok:/Fiyatlar yüklenemedi/,hata:'Satın alma tamamlanamadı. Lütfen tekrar deneyin.',
  bekliyor:'Satın alma onay bekliyor. Onaylanınca Premium kendiliğinden açılır.',geri:'Satın alımları geri yükle',
  geriYok:'Geri yüklenecek satın alma bulunamadı.',geriHata:'Satın alımlar geri yüklenemedi. Bağlantınızı denetleyip yeniden deneyin.',web:"Satın alma Umi'nin iOS uygulamasında yapılır.",
  yeniler:/Yıllık · yenilenme \S+/,biter:/Yıllık · [^\n]*2031[^\n]* tarihine kadar/};
const EN={kod:'en',pencere:'Umi Premium',devam:'Continue',aylik:'Monthly',yillik:'Yearly',omur:'Lifetime',acik:'Premium active',
  acildi:'Umi Premium is active. Thank you!',fiyatYok:/Prices could not be loaded/,hata:'The purchase could not be completed. Please try again.',
  bekliyor:'Your purchase is waiting for approval. Premium will turn on by itself once it is approved.',geri:'Restore purchases',
  geriYok:'No purchases to restore were found.',geriHata:'Purchases could not be restored. Check your connection and try again.',web:'Purchases are made in the Umi iOS app.',
  yeniler:/Yearly · renews \S+/,biter:/Yearly · until [^\n]*2031/};

const planAdi=id=>id==='umi_premium_aylik'?'aylik':id==='umi_premium_yillik'?'yillik':'omur';
function hakYap(urun,ek){
  const plan=planAdi(urun);
  return Object.assign({urun,plan,bitis:plan==='omur'?null:Date.now()+(plan==='aylik'?30:365)*86400000,yenile:plan!=='omur'},ek||{});
}

// Sayfaya enjekte edilen sahte köprü (dış sınır)
function KOPRU(){
  const gecik=()=>new Promise(r=>setTimeout(r,40));
  const cagir=async(ad,arg)=>{
    let y,h;try{y=await window.__umiMagaza(ad,arg||null)}catch(e){h=e}
    await gecik();
    if(h)throw new Error('sahte magaza: '+ad+' basarisiz');
    return y;
  };
  const UmiMagaza={
    urunler:a=>cagir('urunler',a),satinAl:a=>cagir('satinAl',a),geriYukle:()=>cagir('geriYukle'),hak:()=>cagir('hak'),
    addListener:(olay,cb)=>{
      let acik=true;
      if(olay==='hakDegisti')(async()=>{while(acik){const e=await window.__umiOlay();await gecik();if(acik)cb(e)}})();
      return gecik().then(()=>({remove:()=>{acik=false;return Promise.resolve()}}));
    }
  };
  window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{UmiMagaza}};
}

// Bağlama sahte mağazayı ve ağ yanıtlarını kurar. m üzerindeki alanlar çağrılar arasında değiştirilebilir.
async function kur(ctx,ayar){
  const m=Object.assign({
    satilan:37,           // sayı; null: /kurucu 500 döner
    urunler:'tamam',      // 'tamam' | 'bos' | 'red'
    satinAl:'tamam',      // 'tamam' | 'iptal' | 'bekliyor' | 'red'
    geri:'bulunamadi',    // 'tamam' | 'bulunamadi' | 'iptal' | 'hata'
    geriHak:null,
    hak:null,             // güncel hak
    hakDurum:'tamam',     // 'tamam' | 'red' | 'asili'
    cagri:[],bekleyen:[],yerli:true},ayar||{});
  m.say=ad=>m.cagri.filter(c=>c.ad===ad).length;
  m.son=ad=>{const l=m.cagri.filter(c=>c.ad===ad);return l.length?l[l.length-1].arg:null};
  m.yayinla=hak=>{m.hak=hak;const l=m.bekleyen.splice(0);l.forEach(r=>r({hak}));return l.length};
  await ctx.route('**/*',r=>dis(r.request().url())?r.abort():r.continue());
  await ctx.route(KURUCU,r=>r.fulfill(m.satilan===null
    ?{status:500,headers:{'access-control-allow-origin':'*'},body:''}
    :{status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({satilan:m.satilan})}));
  if(!m.yerli)return m;
  await ctx.exposeFunction('__umiMagaza',(ad,arg)=>{
    m.cagri.push({ad,arg});
    if(ad==='urunler'){
      if(m.urunler==='red')throw new Error('ag yok');
      const k=m.urunler==='bos'?[]:((arg&&arg.kimlikler)||[]).filter(x=>FIYAT[x]);
      return {urunler:k.map(x=>({kimlik:x,fiyat:FIYAT[x]}))};
    }
    if(ad==='satinAl'){
      if(m.satinAl==='red')throw new Error('satin alma hatasi');
      if(m.satinAl!=='tamam')return {sonuc:m.satinAl,hak:null};
      m.hak=hakYap(arg.kimlik);
      return {sonuc:'tamam',hak:m.hak};
    }
    if(ad==='geriYukle'){
      if(m.geri!=='tamam')return {sonuc:m.geri,hak:null};
      m.hak=m.geriHak;
      return {sonuc:'tamam',hak:m.hak};
    }
    if(ad==='hak'){
      if(m.hakDurum==='asili')return new Promise(()=>{});
      if(m.hakDurum==='red')throw new Error('StoreKit okunamadi');
      return {hak:m.hak};
    }
    throw new Error('bilinmeyen cagri');
  });
  await ctx.exposeFunction('__umiOlay',()=>new Promise(r=>m.bekleyen.push(r)));
  await ctx.addInitScript(KOPRU);
  return m;
}

async function ac(ctx,adres){
  const p=await ctx.newPage(),errs=[],uyari=[];
  p.on('pageerror',e=>errs.push(e.message));
  p.on('console',x=>{if(x.type()==='error'&&!/Failed to load resource|ERR_|net::/.test(x.text()))errs.push(x.text())});
  p.on('dialog',d=>{uyari.push(d.message());d.dismiss().catch(()=>{})});
  await p.goto(adres);await p.waitForLoadState('networkidle');
  return {p,errs,uyari};
}
const yenile=async p=>{await p.reload();await p.waitForLoadState('networkidle')};

const pencere=(p,D)=>p.getByRole('dialog',{name:D.pencere});
const dugme=(d,D)=>d.getByRole('button',{name:new RegExp('^\\s*'+D.devam)}).first();
const planSecenek=(d,ad)=>d.getByRole('radio',{name:ad}).first();
const metinVar=(p,t,ms)=>gorunur(p.getByText(t),ms||5000);
const acikSay=(p,D)=>p.getByText(D.acik).count();
const premiumAcik=(p,D,ms)=>metinVar(p,D.acik,ms);
// "kapalı": açık yazısı yok ve satın alma düğmesi Profilim'de
const premiumKapali=(p,D,ms)=>yokla(async()=>await acikSay(p,D)===0&&await p.getByRole('button',{name:/Umi Premium/}).first().isVisible(),ms||5000);

async function ekranAc(p,D){
  const b=p.getByRole('button',{name:/Umi Premium/}).first();
  if(!await gorunur(b,5000))return null;
  await b.click();
  const d=pencere(p,D);
  return await gorunur(d,4000)?d:null;
}
// Fiyatlar gelip birincil düğme etkinleşince basılabilir
const hazir=(d,D,ms)=>yokla(async()=>await dugme(d,D).isEnabled({timeout:500}),ms||5000);
async function bas(d,D){
  if(!await hazir(d,D))return false;
  await dugme(d,D).click({timeout:3000});
  return true;
}
// Varsayılan (yıllık) planı satın alır; ekran kapanıp "Premium açık" yazana dek bekler
async function satinAl(p,D){
  const d=await ekranAc(p,D);
  if(!d||!await bas(d,D))return false;
  if(!await yokla(async()=>!await d.isVisible(),5000))return false;
  return premiumAcik(p,D);
}

async function bolum(id,br,opt,ok,fn){
  if(process.env.MAGAZA_SADECE&&!new RegExp(process.env.MAGAZA_SADECE).test(id))return;
  const ctx=await br.newContext(opt);
  try{await fn(ctx)}catch(e){ok(false,id+': beklenmedik hata: '+String(e.message).split('\n').slice(0,3).join(' '))}
  finally{await ctx.close()}
}

module.exports=async({br,B,opt,ok})=>{
  const K=(id,c,m)=>ok(c,id+': '+m);
  const ADRES=B+'ocr.html#profil';

  for(const D of [TR,EN]){
    const o=D===TR?opt:{...opt,locale:'en-US'},dil=D.kod;
    const temiz=(id,r)=>K(id,r.errs.length===0,dil+': sayfa hatası: '+r.errs.join(' | '));

    // ---------- K1: fiyat mağazadan ----------
    for(const [satilan,omur] of [[37,'umi_omur_t1'],[150,'umi_omur_t2']]){
      await bolum('K1 '+dil+' '+satilan,br,o,ok,async ctx=>{
        const m=await kur(ctx,{satilan,satinAl:'iptal'});
        const r=await ac(ctx,ADRES),p=r.p;
        const d=await ekranAc(p,D);
        K('K1',!!d,dil+': Profilim\'deki "Umi Premium" düğmesi satın alma ekranını açmadı');
        if(!d)return;
        for(const [ad,id] of [[D.aylik,'umi_premium_aylik'],[D.yillik,'umi_premium_yillik'],[D.omur,omur]]){
          const s=planSecenek(d,ad);
          let t='';
          const var_=await yokla(async()=>{t=duz(await s.innerText({timeout:500}));return t.includes(FIYAT[id])},5000);
          K('K1',var_,dil+' satılan='+satilan+': "'+ad+'" planında mağaza fiyatı "'+FIYAT[id]+'" görünmüyor (okunan: "'+t+'")');
          if(!var_)continue;
          await s.click();
          const bek=D.devam+' · '+FIYAT[id];
          let bt='';
          K('K1',await yokla(async()=>{bt=duz(await dugme(d,D).innerText({timeout:500}));return bt.includes(bek)},4000),
            dil+' satılan='+satilan+': "'+ad+'" seçiliyken birincil düğme "'+bek+'" değil (okunan: "'+bt+'")');
          const once=m.say('satinAl');
          const basildi=await bas(d,D);
          const gitti=basildi&&await yokla(()=>m.say('satinAl')>once,3000);
          K('K1',gitti&&m.son('satinAl').kimlik===id,dil+' satılan='+satilan+': "'+ad+'" için satinAl "'+id+'" ile çağrılmalıydı, çağrılan: '+(gitti?m.son('satinAl').kimlik:'yok'));
          await hazir(d,D,3000);
        }
        temiz('K1',r);
      });
    }

    // ---------- K2: mağaza ürün vermiyor ----------
    for(const durum of ['bos','red']){
      await bolum('K2 '+dil+' '+durum,br,o,ok,async ctx=>{
        const m=await kur(ctx,{urunler:durum});
        const r=await ac(ctx,ADRES),p=r.p;
        const d=await ekranAc(p,D);
        K('K2',!!d,dil+': satın alma ekranı açılmadı');
        if(!d)return;
        K('K2',await yokla(()=>m.say('urunler')>0,4000),dil+' '+durum+': mağazadan ürün hiç istenmedi (urunler çağrılmadı)');
        K('K2',await metinVar(p,D.fiyatYok,5000),dil+' '+durum+': "Fiyatlar yüklenemedi…" görünmüyor');
        K('K2',await dugme(d,D).isDisabled({timeout:2000}).catch(()=>false),dil+' '+durum+': birincil düğme etkin (devre dışı olmalı)');
        const t=duz(await d.innerText());
        K('K2',!PARA.test(t),dil+' '+durum+': mağaza fiyatı yokken ekranda tutar yazıyor: "'+(t.match(PARA)||[''])[0]+'…"');
        temiz('K2',r);
      });
    }

    // ---------- K3: başarılı satın alma ve kalıcılık ----------
    await bolum('K3 '+dil,br,o,ok,async ctx=>{
      const m=await kur(ctx);
      const r=await ac(ctx,ADRES),p=r.p;
      K('K3',await yokla(()=>m.say('hak')>0,4000),dil+': açılışta hak() çağrılmadı');
      const d=await ekranAc(p,D);
      K('K3',!!d,dil+': satın alma ekranı açılmadı');
      if(!d)return;
      const basildi=await bas(d,D);
      K('K3',basildi,dil+': birincil düğme etkinleşmedi');
      if(!basildi)return;
      K('K3',await metinVar(p,D.acildi,5000),dil+': "'+D.acildi+'" görünmüyor');
      K('K3',m.say('satinAl')===1&&m.son('satinAl').kimlik==='umi_premium_yillik',dil+': satinAl bir kez umi_premium_yillik ile çağrılmalıydı: '+JSON.stringify(m.cagri.filter(c=>c.ad==='satinAl').map(c=>c.arg)));
      K('K3',await yokla(async()=>!await d.isVisible(),4000),dil+': satın alma ekranı kapanmadı');
      K('K3',await premiumAcik(p,D),dil+': Profilim\'de "'+D.acik+'" yok');
      K('K3',await metinVar(p,D.yeniler,4000),dil+': Profilim\'de plan ve yenilenme satırı yok ('+D.yeniler+')');
      m.hakDurum='asili';
      const once=m.say('hak');
      await yenile(p);
      K('K3',await yokla(()=>m.say('hak')>once,4000),dil+': yeniden yüklemede hak() çağrılmadı');
      K('K3',await premiumAcik(p,D,4000),dil+': hak() yanıt vermezken yeniden açılışta Premium kapandı');
      K('K3',await metinVar(p,D.yeniler,3000),dil+': yeniden açılışta plan satırı yok');
      temiz('K3',r);
    });

    // ---------- K4: vazgeçme ----------
    await bolum('K4 '+dil,br,o,ok,async ctx=>{
      const m=await kur(ctx,{satinAl:'iptal'});
      const r=await ac(ctx,ADRES),p=r.p;
      const d=await ekranAc(p,D);
      const basildi=!!d&&await bas(d,D);
      K('K4',basildi&&await yokla(()=>m.say('satinAl')===1,3000),dil+': ön koşul: satinAl çağrılamadı');
      if(!basildi)return;
      await sleep(600);
      K('K4',await d.isVisible(),dil+': vazgeçince satın alma ekranı kapandı');
      K('K4',await p.getByText(D.hata).count()===0,dil+': vazgeçince hata metni çıktı');
      K('K4',await p.getByText(D.bekliyor).count()===0,dil+': vazgeçince onay bekliyor metni çıktı');
      K('K4',await acikSay(p,D)===0,dil+': vazgeçince Premium açık görünüyor');
      K('K4',r.uyari.length===0,dil+': vazgeçince uyarı penceresi: '+r.uyari.join(' | '));
      K('K4',await hazir(d,D,3000),dil+': vazgeçtikten sonra birincil düğme etkin değil');
      m.satinAl='tamam';
      K('K4',await bas(d,D)&&await yokla(()=>m.say('satinAl')===2,3000)&&await premiumAcik(p,D),dil+': ikinci denemede satın alma yapılamadı');
      temiz('K4',r);
    });

    // ---------- K5: hata ----------
    await bolum('K5 '+dil,br,o,ok,async ctx=>{
      const m=await kur(ctx,{satinAl:'red'});
      const r=await ac(ctx,ADRES),p=r.p;
      const d=await ekranAc(p,D);
      const basildi=!!d&&await bas(d,D);
      K('K5',basildi,dil+': ön koşul: birincil düğmeye basılamadı');
      if(!basildi)return;
      K('K5',await metinVar(p,D.hata,5000),dil+': "'+D.hata+'" görünmüyor');
      K('K5',await acikSay(p,D)===0,dil+': hatada Premium açık görünüyor');
      K('K5',m.say('satinAl')===1,dil+': satinAl bir kez çağrılmalıydı: '+m.say('satinAl'));
      temiz('K5',r);
    });

    // ---------- K6: onay bekliyor, sonra hakDegisti ----------
    await bolum('K6 '+dil,br,o,ok,async ctx=>{
      const m=await kur(ctx,{satinAl:'bekliyor'});
      const r=await ac(ctx,ADRES),p=r.p;
      let yukleme=0;p.on('load',()=>yukleme++);
      const d=await ekranAc(p,D);
      const basildi=!!d&&await bas(d,D);
      K('K6',basildi,dil+': ön koşul: birincil düğmeye basılamadı');
      if(!basildi)return;
      K('K6',await metinVar(p,D.bekliyor,5000),dil+': "'+D.bekliyor+'" görünmüyor');
      K('K6',await acikSay(p,D)===0,dil+': onay beklerken Premium açık görünüyor');
      K('K6',await p.getByText(D.hata).count()===0,dil+': onay beklerken hata metni çıktı');
      const dinliyor=await yokla(()=>m.bekleyen.length>0,4000);
      K('K6',!!dinliyor,dil+': sayfa "hakDegisti" olayını dinlemiyor (addListener yok)');
      if(!dinliyor)return;
      m.yayinla(hakYap('umi_premium_yillik'));
      K('K6',await premiumAcik(p,D,5000),dil+': hakDegisti sonrası "'+D.acik+'" yok');
      K('K6',yukleme===0,dil+': Premium sayfa yeniden yüklenerek açıldı');
      temiz('K6',r);
    });

    // ---------- K7: geri yükleme ----------
    for(const geri of ['tamam','bulunamadi','iptal','hata']){
      await bolum('K7 '+dil+' '+geri,br,o,ok,async ctx=>{
        const m=await kur(ctx,{geri,geriHak:hakYap('umi_premium_yillik')});
        const r=await ac(ctx,ADRES),p=r.p;
        const d=await ekranAc(p,D);
        const b=d&&d.getByRole('button',{name:D.geri});
        const var_=!!b&&await gorunur(b,3000)&&await yokla(()=>b.isEnabled({timeout:500}),3000);
        K('K7',var_,dil+': "'+D.geri+'" düğmesi yok ya da etkin değil');
        if(!var_)return;
        await b.click();
        K('K7',await yokla(()=>m.say('geriYukle')===1,3000),dil+' '+geri+': geriYukle çağrılmadı');
        if(geri==='tamam'){
          K('K7',await yokla(async()=>!await d.isVisible(),5000),dil+': geri yükleme başarılıyken ekran kapanmadı');
          K('K7',await premiumAcik(p,D),dil+': geri yükleme başarılıyken "'+D.acik+'" yok');
        }else{
          if(geri==='bulunamadi')K('K7',await metinVar(p,D.geriYok,5000),dil+': "'+D.geriYok+'" görünmüyor');
          if(geri==='hata'){
            K('K7',await metinVar(p,D.geriHata,5000),dil+': geri yükleme hatasında "'+D.geriHata+'" görünmüyor');
            K('K7',await p.getByText(D.hata).count()===0,dil+': geri yükleme hatasında satın alma hatası "'+D.hata+'" çıktı');
          }
          await sleep(700);
          if(geri==='iptal'){
            for(const t of [D.hata,D.geriYok,D.geriHata,D.bekliyor])K('K7',await p.getByText(t).count()===0,dil+': vazgeçince metin çıktı: "'+t+'"');
            K('K7',await p.getByText(D.fiyatYok).count()===0,dil+': vazgeçince "fiyatlar yüklenemedi" çıktı');
            K('K7',await p.getByRole('alert').filter({hasText:/\S/}).count()===0,dil+': vazgeçince uyarı (alert) bölgesi dolu');
            K('K7',r.uyari.length===0,dil+': vazgeçince uyarı penceresi: '+r.uyari.join(' | '));
          }
          K('K7',await acikSay(p,D)===0,dil+' '+geri+': Premium açık görünüyor');
          K('K7',await d.isVisible(),dil+' '+geri+': satın alma ekranı kapandı');
        }
        temiz('K7',r);
      });
    }

    // ---------- K8: süresi dolmuş / kalkmış hak ----------
    for(const [ad,yeni] of [['null',()=>null],['bitmiş',()=>hakYap('umi_premium_yillik',{bitis:Date.now()-86400000})]]){
      await bolum('K8 '+dil+' '+ad,br,o,ok,async ctx=>{
        const m=await kur(ctx);
        const r=await ac(ctx,ADRES),p=r.p;
        const alindi=await satinAl(p,D);
        K('K8',alindi,dil+': ön koşul: Premium satın alınamadı');
        if(!alindi)return;
        m.hak=yeni();
        const once=m.say('hak');
        await yenile(p);
        K('K8',await yokla(()=>m.say('hak')>once,4000),dil+': açılışta hak() çağrılmadı');
        K('K8',await premiumKapali(p,D),dil+': hak() '+ad+' döndüğü halde Premium kapanmadı / satın alma düğmesi gelmedi');
        await sleep(500);
        K('K8',await acikSay(p,D)===0,dil+': hak() '+ad+': Premium sonradan yeniden açık göründü');
        temiz('K8',r);
      });
    }
    await bolum('K8c '+dil,br,o,ok,async ctx=>{
      const m=await kur(ctx);
      const r=await ac(ctx,ADRES),p=r.p;
      const alindi=await satinAl(p,D);
      K('K8c',alindi,dil+': ön koşul: Premium satın alınamadı');
      if(!alindi)return;
      const dinliyor=await yokla(()=>m.bekleyen.length>0,4000);
      K('K8c',!!dinliyor,dil+': sayfa "hakDegisti" olayını dinlemiyor');
      if(!dinliyor)return;
      m.yayinla(null);
      K('K8c',await premiumKapali(p,D),dil+': iade olayında (hak:null) Premium kapanmadı');
      temiz('K8c',r);
    });

    // ---------- K9: StoreKit okunamıyor ----------
    await bolum('K9 '+dil,br,o,ok,async ctx=>{
      const m=await kur(ctx);
      const r=await ac(ctx,ADRES),p=r.p;
      const alindi=await satinAl(p,D);
      K('K9',alindi,dil+': ön koşul: Premium satın alınamadı');
      if(!alindi)return;
      m.hakDurum='red';m.urunler='red';m.satilan=null;
      const once=m.say('hak');
      await yenile(p);
      K('K9',await yokla(()=>m.say('hak')>once,4000),dil+': açılışta hak() çağrılmadı');
      await sleep(600);
      K('K9',await premiumAcik(p,D,4000),dil+': hak() reddedince Premium kapandı');
      temiz('K9',r);
    });

    // ---------- K10: iptal edilmiş, süresi sürüyor ----------
    await bolum('K10 '+dil,br,o,ok,async ctx=>{
      await kur(ctx,{hak:hakYap('umi_premium_yillik',{yenile:false,bitis:Date.UTC(2031,4,17,12)})});
      const r=await ac(ctx,ADRES),p=r.p;
      K('K10',await premiumAcik(p,D),dil+': cihazda geçerli hak varken açılışta "'+D.acik+'" yok');
      K('K10',await metinVar(p,D.biter,4000),dil+': "… tarihine kadar" satırı yok ('+D.biter+')');
      K('K10',await p.getByText(D.yeniler).count()===0,dil+': iptal edilmiş abonelikte yenilenme tarihi yazıyor');
      temiz('K10',r);
    });

    // ---------- K11: web ----------
    await bolum('K11 '+dil,br,o,ok,async ctx=>{
      await kur(ctx,{yerli:false});
      const r=await ac(ctx,ADRES),p=r.p;
      const d=await ekranAc(p,D);
      K('K11',!!d,dil+': webde satın alma ekranı açılmadı');
      if(!d)return;
      K('K11',await gorunur(d.getByText(D.web,{exact:true}),3000),dil+': webde "'+D.web+'" yazmıyor');
      K('K11',await dugme(d,D).isDisabled({timeout:2000}).catch(()=>false),dil+': webde birincil düğme etkin');
      K('K11',await acikSay(p,D)===0,dil+': webde Premium açık görünüyor');
      temiz('K11',r);
    });
  }

  // ---------- K1: kademe sınırları ve okunamayan sayaç ----------
  for(const [satilan,kademe] of [[99,'t1'],[100,'t2'],[1099,'t2'],[1100,'t3'],[6099,'t3'],[6100,'t4'],[null,'t4']]){
    await bolum('K1 kademe '+satilan,br,opt,ok,async ctx=>{
      await kur(ctx,{satilan});
      const r=await ac(ctx,ADRES),d=await ekranAc(r.p,TR);
      K('K1',!!d,'kademe '+satilan+': satın alma ekranı açılmadı');
      if(!d)return;
      const bek=FIYAT['umi_omur_'+kademe];
      let t='';
      await yerlesince(async()=>{t=duz(await planSecenek(d,TR.omur).innerText({timeout:2000}).catch(()=>''));return t},5000);
      K('K1',t.includes(bek),'satılan='+(satilan===null?'okunamadı':satilan)+': ömür boyu fiyatı '+kademe+' ("'+bek+'") olmalıydı, okunan: "'+t+'"');
    });
  }
};
