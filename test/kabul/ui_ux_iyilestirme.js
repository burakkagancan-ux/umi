// Kabul testi: UI/UX değerlendirmesinden çıkan düzeltmeler (kullanıcının isteği, 17.12.2026). Kod görülmeden, yalnızca
// istenen davranıştan yazıldı. Her K bir ayrı denetim; her biri kendi bağlamında (temiz depo) koşar ve bir K'nin çökmesi
// ötekileri durdurmaz. Öğeler rolüyle, görünen metniyle, placeholder'ıyla bulunur; "bekle, sonra oku" yok: değer yerleşene
// dek yoklanır (yokla).
//
// K1 küçük ekranda (320x568) sonuç görünür · K2 klavye odağı görünür · K3 durum iletisi status rolünde · K4 geçmişi temizle onayı
// K5 "Okunan metni düzelt" · K6 ana ekran açıklaması · K7 dokunma hedefleri ≥44 px · K8 rozet kartı makaleyi örtmez
// K9 ansiklopedi kategorisinde görünür "Uyarı N" / "Dikkat M" · K10 Son Okutulanlar önizlemesi
//
// Varsayımlar (istekte yazmayanlar): K8'de "ana başlık" madde adını taşıyan başlıktır (düzeyi sınanmaz; sayfanın "Ansiklopedi"
// h1'i değil); yeni rozet kartı hiç görünmezse sıralama koşulu kendiliğinden sağlanmış sayılır, yalnızca başlığın ilk
// ekranda olması aranır. K9 yalnızca kategori başlığı (özet satırı) içindeki görünür metne bakar; üstteki süzgeç düğmeleri sayılmaz.
const {ac,gorunur}=require('./_ortak.js');

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// Koşul doğru olana dek (en çok ms) yoklar; son sonucu döndürür
async function yokla(fn,ms){
  const son=Date.now()+(ms||8000);
  for(;;){let v=false;try{v=await fn()}catch(e){v=false}if(v)return v;if(Date.now()>son)return false;await sleep(150)}
}
const kutuOf=async loc=>{try{return await loc.first().boundingBox()}catch(e){return null}};
// Gerçekten çizilen (ekran okuyucuya özgü 1 px'lik kırpılmış değil) kutu mu
const cizilen=b=>!!b&&b.width>=20&&b.height>=8;

const TR={sample:'Örnek metin dene',kars:'Karşılaştır',sonuc:/maddede uyarı|maddede dikkat|Özel uyarısı olan madde yok/,
  okunan:'Okunan Metin',ph:/Okunan metin burada görünür/,gida:'Gıda',koz:'Kozmetik',tem:'Temizlik',nav:'Uygulama bölümleri',son:'Son Okutulanlar'};
const EN={sample:'Try sample text',kars:'Compare',sonuc:/ingredients? with a warning|with a caution|no specific warning/i,
  okunan:'Text Read',ph:/appears here/,gida:'Food',koz:'Cosmetics',tem:'Cleaning',nav:'App sections',son:'Recently Scanned'};

// Bir bölümü kendi bağlamında koşturur; hata/çökme o K'yi düşürür, ötekileri durdurmaz
async function bolum(ad,br,opt,ok,fn){
  const ctx=await br.newContext(opt);
  try{await fn(ctx)}catch(e){ok(false,ad+': beklenmedik hata: '+String(e.message).split('\n')[0])}
  finally{await ctx.close()}
}
// Okunan Metin kutusunu açar (kapalıysa), metni yazar
async function yaz(p,T,metin){
  const kutu=p.getByPlaceholder(T.ph);
  if(!await gorunur(kutu,400))await p.getByText(T.okunan,{exact:true}).click();
  await kutu.first().fill(metin);
}
async function tara(p,T,tur,metin,desen){
  await p.getByRole('radio',{name:tur}).click();
  await yaz(p,T,metin);
  return gorunur(p.getByText(desen),8000);
}

module.exports=async({br,B,opt,ok})=>{
  const OPT_EN={...opt,locale:'en-US'};
  const K=(n,c,m)=>ok(c,n+': '+m);

  // ---------------- K1: küçük ekranda sonuç görünür ----------------
  for(const [etiket,ek] of [['',{}],[' (hareketi azalt)',{reducedMotion:'reduce'}]]){
    await bolum('K1'+etiket,br,{...opt,viewport:{width:320,height:568},...ek},ok,async ctx=>{
      for(const tur of [TR.gida,TR.koz]){
        const {p}=await ac(ctx,B+'ocr.html?ornek=1');
        await p.getByRole('radio',{name:tur}).click();
        await p.getByRole('button',{name:TR.sample}).click();
        let son=null;
        const gorundu=await yokla(async()=>{
          const s=await kutuOf(p.getByText(TR.sonuc)),n=await kutuOf(p.getByRole('navigation'));
          son={s,n};
          return s&&n&&s.y>=0&&s.y+s.height<=n.y+0.5&&s.x>=0&&s.x+s.width<=320;
        },3000);
        K('K1'+etiket,!!gorundu,tur+': "Örnek metin dene"den sonra 3 sn içinde sonucun ilk özet satırı ekranda ve alt gezinmenin üstünde değil: '+JSON.stringify(son));
        await p.close();
      }
    });
  }

  // ---------------- K2: klavye odağı görünür ----------------
  await bolum('K2',br,opt,ok,async ctx=>{
    const {p}=await ac(ctx,B+'ocr.html?ornek=1');
    const kart=ad=>p.getByText(ad,{exact:true}).locator('xpath=..');
    // Kart kutusu çevresine pay: komşu kartların (kart arası 8-10 px) kendi odak halkası bu kırpmaya sızmasın diye komşuya bakan
    // kenarda 2 px, öbür kenarlarda 6 px (halka dışarı taşabilir). [sol,üst,sağ,alt]
    const PAY={'Fotoğraf çek':[6,6,6,2],'Galeriden':[6,2,2,2]};
    const goruntu=async ad=>{
      const b=await kutuOf(kart(ad));
      if(!b)return null;
      const [l,t,r,a]=PAY[ad];
      return p.screenshot({clip:{x:Math.max(0,b.x-l),y:Math.max(0,b.y-t),width:b.width+l+r,height:b.height+t+a}});
    };
    const ayni=(a,b)=>!!a&&!!b&&a.equals(b);
    const f0=await goruntu('Fotoğraf çek'),g0=await goruntu('Galeriden');
    K('K2',!!f0&&!!g0,'"Fotoğraf çek" ya da "Galeriden" kartı görünmüyor');
    if(!f0||!g0)return;
    const dF=[],dG=[];
    for(let i=0;i<16;i++){
      await p.keyboard.press('Tab');
      // odak halkasının çizilmesi için kısa yoklama: görüntü iki okumada aynı kalana dek
      let f=await goruntu('Fotoğraf çek'),g=await goruntu('Galeriden');
      for(let k=0;k<6;k++){const f2=await goruntu('Fotoğraf çek'),g2=await goruntu('Galeriden');if(ayni(f,f2)&&ayni(g,g2))break;f=f2;g=g2}
      dF.push(!ayni(f,f0));dG.push(!ayni(g,g0));
    }
    const iF=dF.indexOf(true),iG=dG.indexOf(true);
    K('K2',iF>=0,'Tab ile "Fotoğraf çek" dosya seçicisine gelince kartın görüntüsü odaksız hâlinden farklı değil (odak halkası yok)');
    K('K2',iG>=0,'Tab ile "Galeriden" dosya seçicisine gelince görüntü odaksız hâlinden farklı değil (odak halkası yok)');
    if(iF>=0&&iG>=0){
      K('K2',!dF[iG],'odak "Galeriden"e geçince "Fotoğraf çek" kartı eski (odaksız) görüntüsüne dönmedi');
      K('K2',!dG[iG+1],'odak "Galeriden"den sonraki öğeye geçince "Galeriden" eski (odaksız) görüntüsüne dönmedi');
    }
    await p.close();
  });

  // ---------------- K3 + K6: durum duyurusu ve ana ekran açıklaması ----------------
  for(const [dil,T,CT,AZ,ACIK] of [
    ['tr',TR,opt,/en az iki/,'Etiketteki içerikleri resmi kaynaklarla karşılaştırır; onay vermez.'],
    ['en',EN,OPT_EN,/at least two/,'Checks label ingredients against official sources; it never gives approval.']]){
    await bolum('K3/K6 '+dil,br,CT,ok,async ctx=>{
      const {p}=await ac(ctx,B+'ocr.html?ornek=1');
      // K6: başlığın hemen altında açıklama satırı
      const acik=p.getByText(ACIK,{exact:true});
      K('K6 '+dil,await gorunur(acik,4000),'Etiket Oku açılışında "'+ACIK+'" satırı görünmüyor');
      const h=await kutuOf(p.getByRole('heading',{level:1})),a=await kutuOf(acik),r=await kutuOf(p.getByRole('radio'));
      if(h&&a&&r)K('K6 '+dil,a.y>=h.y+h.height-1&&a.y<r.y&&a.y+a.height<=844,'açıklama satırı başlığın altında, tür seçicinin üstünde ve ilk ekranda değil: '+JSON.stringify({h,a,r}));
      // K3: boş geçmişte Karşılaştır → ileti status rolünde
      await p.getByRole('button',{name:T.kars}).click();
      const durum=p.getByRole('status').filter({hasText:AZ});
      K('K3 '+dil,await gorunur(durum,3000),'boş geçmişte "'+T.kars+'"a basınca "en az iki" iletisi getByRole(\'status\') içinde görünmüyor');
      // K6 (ikinci yarı): yeni analizden sonra ileti görünmez
      await p.getByRole('button',{name:T.sample}).click();
      K('K6 '+dil,await gorunur(p.getByText(T.sonuc),8000),'örnek metin sonucu gelmedi');
      K('K6 '+dil,!await gorunur(p.getByText(AZ),600),'yeni analizden sonra eski "en az iki" iletisi hâlâ görünüyor');
      await p.close();
    });
  }

  // ---------------- K4: geçmişi temizle onayı ----------------
  for(const [dil,T,CT,METIN,TEMIZLE,MESAJ,M1,D1,M2,D2] of [
    ['tr',TR,opt,'Tarama geçmişi silinsin mi? Bu işlem geri alınamaz.',null,null,'İçindekiler: şeker, E102, su.',/Tartrazin/,'İçindekiler: su, E100.',/E100/],
    ['en',EN,OPT_EN,'Delete scan history? This cannot be undone.',null,null,'Ingredients: sugar, E102, water.',/Tartrazine/,'Ingredients: water, E100.',/E100/]]){
    await bolum('K4 '+dil,br,CT,ok,async ctx=>{
      const AD=dil==='tr'?'Geçmişi temizle':'Clear history';
      const KAPAT=dil==='tr'?'Kapat':'Close';
      let {p}=await ac(ctx,B+'ocr.html?ornek=1');
      K('K4 '+dil,await tara(p,T,T.gida,M1,D1),'1. tarama sonuç vermedi');
      await p.reload();await p.waitForLoadState('networkidle');
      K('K4 '+dil,await tara(p,T,T.gida,M2,D2),'2. tarama sonuç vermedi');
      await p.reload();await p.waitForLoadState('networkidle');
      const satir=p.getByRole('button',{name:dil==='tr'?/Tarama \d+/:/Scan \d+/});
      K('K4 '+dil,!!await yokla(async()=>await satir.count()===2,6000),'iki taramadan sonra "'+T.son+'" listesinde 2 satır yok');
      const mesajlar=[];let karar='dismiss';
      p.on('dialog',async d=>{mesajlar.push(d.type()+':'+d.message());if(karar==='accept')await d.accept();else await d.dismiss()});
      const ac_=async()=>{
        await p.getByRole('button',{name:T.kars}).click();
        const b=p.getByRole('button',{name:AD});
        K('K4 '+dil,await gorunur(b,4000),'Karşılaştır alt sayfasında "'+AD+'" düğmesi görünmüyor');
        await b.first().click();
      };
      // Vazgeç
      await ac_();
      const ac1=await yokla(async()=>mesajlar.length>0,3000);
      K('K4 '+dil,ac1,'"'+AD+'"e basınca onay penceresi (dialog) açılmadı');
      K('K4 '+dil,mesajlar[0]==='confirm:'+METIN,'onay metni beklenen değil: '+JSON.stringify(mesajlar[0])+' (beklenen "'+METIN+'")');
      const kapat=p.getByRole('button',{name:KAPAT});
      if(await gorunur(kapat,800))await kapat.first().click();
      K('K4 '+dil,await gorunur(p.getByText(T.son,{exact:true}),4000)&&await satir.count()===2,'onay reddedilince "'+T.son+'" listesi aynı kalmadı (satır: '+await satir.count()+')');
      // Kabul et
      karar='accept';mesajlar.length=0;
      await ac_();
      await yokla(async()=>mesajlar.length>0,3000);
      await p.reload();await p.waitForLoadState('networkidle');
      K('K4 '+dil,!!await yokla(async()=>await satir.count()===0,5000)&&!await gorunur(p.getByText(T.son,{exact:true}),500),'onay kabul edilince "'+T.son+'" listesi kaybolmadı');
      await p.close();
    });
  }

  // ---------------- K5: okunan metni düzelt ----------------
  for(const [dil,T,CT,DUZ] of [['tr',TR,opt,'Okunan metni düzelt'],['en',EN,OPT_EN,'Edit the recognized text']]){
    await bolum('K5 '+dil,br,CT,ok,async ctx=>{
      const {p}=await ac(ctx,B+'ocr.html?ornek=1');
      await p.getByRole('radio',{name:T.gida}).click();
      await yaz(p,T,'qwzx plorb vintak');
      const duz=p.getByRole('button',{name:DUZ});
      K('K5 '+dil,await gorunur(duz,8000),'hiçbir şeyin eşleşmediği metinde "'+DUZ+'" düğmesi görünmüyor');
      // Okunan Metin başlığı en az 44 px
      const ozet=await kutuOf(p.getByText(T.okunan,{exact:true}));
      K('K5 '+dil,!!ozet&&ozet.height>=44,'"'+T.okunan+'" bölüm başlığının yüksekliği 44 px altında: '+(ozet&&ozet.height));
      // Bölümü kapat, düğme açıp odaklasın
      const kutu=p.getByPlaceholder(T.ph);
      if(await gorunur(kutu,300)){await p.getByText(T.okunan,{exact:true}).click();await yokla(async()=>!await kutu.first().isVisible(),2000)}
      if(await gorunur(duz,2000)){
        await duz.first().click();
        K('K5 '+dil,await gorunur(kutu,3000),'"'+DUZ+'"e basınca etiket metni kutusu görünür olmadı');
        const b=await kutuOf(kutu);
        K('K5 '+dil,!!b&&b.y>=0&&b.y<844,'metin kutusu ilk ekranda değil: '+JSON.stringify(b));
        // Odak: klavyeyle yazılan karakter kutuya düşmeli
        await p.keyboard.type('Zq');
        K('K5 '+dil,!!await yokla(async()=>/Zq/.test(await kutu.first().inputValue()),2000),'metin kutusu odaklanmadı (klavyeyle yazılan "Zq" kutuya düşmedi)');
      }
      await p.close();
    });
  }

  // ---------------- K7: dokunma hedefleri ≥44 px (390x844) ----------------
  await bolum('K7',br,opt,ok,async ctx=>{
    const {p}=await ac(ctx,B+'ocr.html?ornek=1');
    const yuk=async(ad,loc)=>{const b=await kutuOf(loc);K('K7',!!b&&b.height>=44,ad+' yüksekliği 44 px altında: '+(b&&b.height))};
    for(const t of [TR.gida,TR.koz,TR.tem])await yuk('tür seçici "'+t+'"',p.getByRole('radio',{name:t}));
    await p.getByRole('button',{name:TR.sample}).click();
    K('K7',await gorunur(p.getByText(TR.sonuc),8000),'örnek metin sonucu gelmedi');
    const kaydet=p.getByRole('button',{name:'Bu ürünü kaydet'}),paylas=p.getByRole('button',{name:'Sonucu görsel olarak paylaş'});
    K('K7',await gorunur(kaydet,3000)&&await gorunur(paylas,3000),'sonuçta Kaydet ya da Paylaş düğmesi görünmüyor');
    await yuk('Kaydet düğmesi',kaydet);await yuk('Paylaş düğmesi',paylas);
    // Sayfa aşağı kaydırılmışken alt gezinme bağlantıları
    await p.mouse.move(195,400);
    for(let i=0;i<8;i++)await p.mouse.wheel(0,3000);
    const nav=p.getByRole('navigation').first().getByRole('link');
    let bag=[];
    await yokla(async()=>{bag=[];const n=await nav.count();for(let i=0;i<n;i++)bag.push(await kutuOf(nav.nth(i)));return n>=3&&bag.every(Boolean)},3000);
    K('K7',bag.length>=3,'alt gezinmede bağlantı bulunamadı');
    bag.forEach((b,i)=>K('K7',!!b&&b.height>=44,'kaydırılmış sayfada alt gezinme bağlantısı #'+(i+1)+' yüksekliği 44 px altında: '+(b&&b.height)));
    await p.close();
  });

  // ---------------- K8: rozet kartı makaleyi örtmez ----------------
  await bolum('K8',br,opt,ok,async ctx=>{
    const {p}=await ac(ctx,B+'ansiklopedi.html');
    const kat=p.locator('summary').filter({hasText:'Renklendirici'});
    K('K8',await gorunur(kat,8000),'ansiklopedi gıda listesinde "Renklendirici" kategorisi görünmüyor');
    await kat.first().click();
    const madde=p.getByRole('link',{name:/Kurkumin/});
    K('K8',await gorunur(madde,5000),'Kurkumin maddesi listede görünmüyor');
    await madde.first().click();
    const baslik=p.getByRole('heading',{name:'Kurkumin'});
    K('K8',await gorunur(baslik,5000),'madde sayfasında "Kurkumin" başlığı görünmüyor');
    // Yeni rozet kartı (geç gelebilir): geldikten sonra sıralamaya bak
    const rozet=p.getByText(/yeni rozet/i);
    const var_=await gorunur(rozet,4000);
    const h=await kutuOf(baslik),r=var_?await kutuOf(rozet):null;
    if(h){
      K('K8',h.y>=0&&h.y+h.height<=844,'madde başlığı ilk ekranda (390x844) görünmüyor: '+JSON.stringify(h));
      if(r)K('K8',h.y<r.y,'"Yeni rozet" kartı madde başlığından önce (daha yukarıda) geliyor: başlık y='+h.y+', kart y='+r.y);
    }
    await p.close();
  });

  // ---------------- K9: renk tek başına değil (ansiklopedi kategori başlıkları) ----------------
  for(const [dil,CT,UY,DK,ADLAR] of [['tr',opt,/Uyarı \d+/,/Dikkat \d+/,{u:'Renklendirici',ud:'Koruyucu'}],['en',OPT_EN,/Warning \d+/,/Caution \d+/,null]]){
    await bolum('K9 '+dil,br,CT,ok,async ctx=>{
      const {p}=await ac(ctx,B+'ansiklopedi.html');
      const ozetler=p.locator('summary');
      K('K9 '+dil,await gorunur(ozetler,8000),'kategori başlıkları görünmüyor');
      const cizilenVar=async(loc,desen)=>{
        const n=await loc.getByText(desen).count();
        for(let i=0;i<n;i++)if(cizilen(await kutuOf(loc.getByText(desen).nth(i))))return true;
        return false;
      };
      if(ADLAR){
        K('K9 '+dil,!!await yokla(()=>cizilenVar(ozetler.filter({hasText:ADLAR.u}),UY),4000),'"'+ADLAR.u+'" kategori başlığında görünür "Uyarı N" metni yok (yalnız ekran okuyucuya gidiyor olabilir)');
        K('K9 '+dil,!!await yokla(()=>cizilenVar(ozetler.filter({hasText:ADLAR.ud}),DK),4000),'"'+ADLAR.ud+'" kategori başlığında görünür "Dikkat M" metni yok');
      }else{
        K('K9 '+dil,!!await yokla(()=>cizilenVar(ozetler,UY),4000),'hiçbir kategori başlığında görünür "Warning N" metni yok');
      }
      await p.close();
    });
  }

  // ---------------- K10: Son Okutulanlar önizlemesi ----------------
  await bolum('K10',br,opt,ok,async ctx=>{
    const {p}=await ac(ctx,B+'ocr.html?ornek=1');
    await p.getByRole('button',{name:TR.sample}).click();
    K('K10',await gorunur(p.getByText(TR.sonuc),8000),'örnek metin sonucu gelmedi');
    await p.getByText(TR.okunan,{exact:true}).click();
    const kutu=p.getByPlaceholder(TR.ph);
    let metin='';
    await yokla(async()=>{metin=await kutu.first().inputValue();return metin.length>10},4000);
    // taranan metnin başındaki sözcükler ("İçindekiler" etiketi hariç)
    const sozcukler=(metin.replace(/^\s*İçindekiler\s*:?/i,'').match(/\p{L}{4,}/gu)||[]).slice(0,3);
    K('K10',sozcukler.length>0,'örnek metinden sözcük okunamadı');
    await p.reload();await p.waitForLoadState('networkidle');
    K('K10',await gorunur(p.getByText(TR.son,{exact:true}),5000),'yeniden yüklemede "'+TR.son+'" görünmüyor');
    const satir=p.getByRole('button',{name:/Tarama \d+/}).first();
    let bulundu=false;
    for(const s of sozcukler){
      const loc=satir.getByText(new RegExp(s,'i'));
      if(await yokla(async()=>cizilen(await kutuOf(loc)),1500)){bulundu=true;break}
    }
    K('K10',bulundu,'Son Okutulanlar satırında taranan metnin ilk sözcüklerinden biri ('+sozcukler.join(', ')+') görünür değil');
    await p.close();
  });
};
