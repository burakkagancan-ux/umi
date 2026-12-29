// Kabul testlerinin ortak yardımcısı. Kabul testi uygulamanın içine bakmaz (kabul_denetle.py 4. kural): öğeleri rolüyle,
// görünen metniyle, aria etiketiyle bulur; sayfayı kullanıcı gibi açar. Dış servisler (OCR Worker, barkod, sayaç) testte
// kapalıdır; bir test onların yanıtını taklit etmek isterse p.route ile kendi yanıtını verir (ağ sınırı dış yüzdür).
const external=u=>!/^http:\/\/localhost:/.test(u);

// Sayfayı açar; sayfa hatalarını ve konsol hatalarını errs dizisine toplar. Döner: {p, errs}
async function ac(ctx,adres){
  const p=await ctx.newPage(),errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_|net::/.test(m.text()))errs.push(m.text())});
  await p.route('**/*',r=>external(r.request().url())?r.abort():r.continue());
  await p.goto(adres);
  await p.waitForLoadState('networkidle');
  return {p,errs};
}

// Görünür mü (bekleyerek); bulunamazsa false döner, testi durdurmaz
async function gorunur(loc,ms){
  try{await loc.first().waitFor({state:'visible',timeout:ms||5000});return true}catch(e){return false}
}

// Okuyucu art arda iki kez aynı değeri verene dek okur (en çok ms), son değeri döndürür. Tahmini bekleme + tek okuma yerine:
// sayfa yeniden çizerken ya da eşzamansız yazıcısı sürerken tek okuma ara değeri yakalar (testler.md "Bekle, sonra oku yok").
// ör. const t=await yerlesince(()=>p.locator('body').innerText());
// Yükleme yazısı aynı kaldı diye yerleşmiş sayılmaz (02.11.2026: "Kozmetik listeleri yükleniyor…" yavaş CI'da sonuç sanıldı)
const ARA_DURUM=/yükleniyor|loading/i;
async function yerlesince(oku,ms,aralik){
  const son=Date.now()+(ms||8000);let once=await oku();
  for(;;){await new Promise(r=>setTimeout(r,aralik||250));const simdi=await oku();if((simdi===once&&!ARA_DURUM.test(typeof simdi==='string'?simdi:''))||Date.now()>son)return simdi;once=simdi}
}

// Açılır bölümü (details) açık bırakır: içerik görünmüyorsa başlığa tıklar. Başlığa tıklamak bölümü aç/kapa yapar; yük altında
// açık bölümün içeriği kısa beklemede "görünür" çıkmayabilir ve tıklama bölümü KAPATIR (19.12.2026 CI, PR #251: metin kutusu
// 358x140 görünürken 500 ms'lik bekleme doldu, sonraki fill 30 sn bekleyip düştü). Tıklamadan sonra içerik görünmezse bir kez daha tıklanır.
async function bolumAc(baslik,icerik,ms){
  if(await gorunur(icerik,ms||500))return true;
  await baslik.first().click();
  if(await gorunur(icerik,8000))return true;
  await baslik.first().click();
  return gorunur(icerik,8000);
}
// Ülkesini seçmemiş kullanıcıya dil değişince bir kez ülke sorulur (kullanıcı kararı 28.12.2026). Dil seçildikten sonra çağrılır: soru açılınca
// Escape ile kapatılır; kapatılmadan geçilirse sonraki sayfada açılır ve arkasındaki düğmeler erişilemez olur. Soru hiç gelmezse false.
async function ulkeSorusuKapat(p,ms){
  const soru=p.getByRole('dialog',{name:/Hangi Ülkedesin\?|Which Country Are You In\?/});
  if(!await gorunur(soru,ms||8000))return false;
  await p.keyboard.press('Escape');
  await soru.first().waitFor({state:'hidden',timeout:3000}).catch(()=>{});
  return true;
}

// Gerçek yapıştırma: metin ayrı bir boş sayfada Ctrl/Cmd+C ile panoya alınır, p sayfasında odaktaki öğeye Ctrl/Cmd+V
// (tarayıcı "paste" olayını ve insertFromPaste girdisini üretir; keyboard.insertText bunları üretmez). Pano tarayıcıda
// ortak olduğundan kopyala+yapıştır sıraya sokulur. Sıra bu modüldedir: koşucu bütün dosyaları tek süreçte ve tek
// tarayıcıda koştuğu için panoyu kullanan her kabul testi bunu çağırırsa dosyalar arasında da geçerlidir.
let panoSirasi=Promise.resolve();
function panodanYapistir(ctx,p,metin,once){
  const is=panoSirasi.then(async()=>{
    const k=await ctx.newPage();
    try{
      await k.setContent('<textarea aria-label="kaynak"></textarea>');
      const t=k.getByLabel('kaynak');
      await t.fill(metin);
      await t.press('ControlOrMeta+A');
      await k.keyboard.press('ControlOrMeta+C');
    }finally{await k.close()}
    await p.bringToFront();
    if(once)await once();
    await p.keyboard.press('ControlOrMeta+V');
  });
  panoSirasi=is.catch(()=>{});
  return is;
}

module.exports={ac,gorunur,yerlesince,bolumAc,ulkeSorusuKapat,panodanYapistir};
