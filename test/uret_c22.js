// C-22 çok dilli okuma ölçüm setini indirir (belgeler/mimari/okuma.md §5; CI'da değil, dış servise istek atar: uret_ öneki).
// Kaynak: Open Food Facts. OFF her ham fotoğrafı Google Cloud Vision'dan geçirip yanıtı fotoğrafın yanında <imgid>.json olarak yayınlar:
// aynı fotoğrafta Google ile cihaz içi okuma Google'a para ödenmeden karşılaştırılır. Referans: OFF'un ingredients_text_<dil> alanı.
// Seçim (elle değil): dilin ülkesindeki OFF aramasının ilk SAYFA×100 ürünü (OFF'un varsayılan sırası: en çok taranan, yani kullanıcının
// gerçekten okutacağı ürünler); o dilde seçilmiş içerik fotoğrafı ve ≥ 60 harflik referans metni olanlar barkodun SHA-1 özetine göre
// sıralanır (yinelenebilir), ilk ADET tanesi alınır. --haric ile verilen listelerdeki barkodlar (eşiğin seçildiği 17.12.2026 seti) dışarıda.
// Fotoğraf en uzun kenarı 1800 px'e küçültülerek saklanır (uygulama da okumadan önce 1800 px'e küçültür; sips, yalnız macOS).
// Kullanım: node test/uret_c22.js <hedef_klasör> [dil,dil,…] [--adet 100] [--sayfa 5] [--haric liste.json,…]
// Yeniden çalıştırılınca inmiş fotoğraflar yeniden indirilmez; her dilin listesi <hedef>/<dil>/liste.json.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),zlib=require('zlib'),{execFileSync}=require('child_process');
const ULKE={tr:'turkey',en:'united-kingdom',fr:'france',de:'germany',es:'spain',it:'italy',nl:'netherlands',pt:'portugal',pl:'poland',
  sv:'sweden',ro:'romania',cs:'czech-republic',ru:'russia',el:'greece',hu:'hungary',bg:'bulgaria'};
const UA={'User-Agent':'label-ocr-eval/0.2'};
const arg=process.argv.slice(2),sec=(ad,v)=>{const i=arg.indexOf(ad);if(i<0)return v;const x=arg[i+1];arg.splice(i,2);return x};
const ADET=+sec('--adet',100),SAYFA=+sec('--sayfa',5),HARIC=new Set();
for(const f of String(sec('--haric','')).split(',').filter(Boolean))for(const e of JSON.parse(fs.readFileSync(f,'utf8')).etiketler)HARIC.add(e.kod);
const HEDEF=path.resolve(arg[0]||''),DILLER=(arg[1]||Object.keys(ULKE).join(',')).split(',');
if(!arg[0]){console.error('kullanım: node test/uret_c22.js <hedef> [diller] [--adet N] [--sayfa N] [--haric a.json,b.json]');process.exit(2)}
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
async function al(url,deneme=4){
  let son;
  for(let i=0,sinir=0;i<deneme;i++){
    try{
      const r=await fetch(url,{headers:UA,signal:AbortSignal.timeout(60000)});
      if(r.status===404)return null;
      if((r.status===429||r.status===503)&&sinir++<12){i--;await bekle(30000+30000*Math.min(sinir,4));continue}   // hız sınırı ya da arama ucu yoğun (17.12.2026'da sık 503): bekle, deneme hakkı gitmez
      if(!r.ok)throw new Error('HTTP '+r.status);
      return Buffer.from(await r.arrayBuffer());
    }catch(e){son=e;await bekle(3000+5000*i)}
  }
  throw son;
}
const yol=k=>k.length>8?`${k.slice(0,3)}/${k.slice(3,6)}/${k.slice(6,9)}/${k.slice(9)}`:k;
const sha=k=>crypto.createHash('sha1').update(k).digest('hex');

async function taksonomi(){
  const d=path.join(HEDEF,'taksonomi');fs.mkdirSync(d,{recursive:true});
  for(const ad of ['allergens','additives']){
    const f=path.join(d,ad+'.json');if(fs.existsSync(f))continue;
    const b=await al(`https://static.openfoodfacts.org/data/taxonomies/${ad}.json`);if(!b)throw new Error(ad+' taksonomisi yok');
    JSON.parse(b);fs.writeFileSync(f,b);
  }
}

async function dil(d){
  const klasor=path.join(HEDEF,d);fs.mkdirSync(klasor,{recursive:true});
  const lf=path.join(klasor,'liste.json');
  const eski=fs.existsSync(lf)?JSON.parse(fs.readFileSync(lf,'utf8')):null;
  let aday=eski&&eski.adaylar&&eski.adaylar.every(a=>Array.isArray(a.alerjen))?eski.adaylar:null;
  if(!aday){
    aday=[];const gorulen=new Set();
    for(let s=1;s<=SAYFA;s++){
      const u=`https://world.openfoodfacts.org/api/v2/search?countries_tags_en=${ULKE[d]}&fields=code,images,ingredients_text_${d},ingredients_text_with_allergens_${d},ingredients&page_size=100&page=${s}`;
      const j=JSON.parse(String(await al(u)));
      for(const p of j.products||[]){
        const im=(p.images||{})['ingredients_'+d],ref=String(p['ingredients_text_'+d]||'').trim();
        if(!p.code||gorulen.has(p.code)||HARIC.has(p.code)||!im||!im.imgid||ref.length<60)continue;
        gorulen.add(p.code);
        // OFF'un kendi ayrıştırması (referans metinden): alerjen sözcükleri etiketteki yazımıyla (<span class="allergen">), katkılar E koduyla.
        // Bulgu tanımı test/olcum_c22.js'te; katkı yazımı referans metinde geçmiyorsa (ürünün ana dili başka) orada elenir.
        const alerjen=[...String(p['ingredients_text_with_allergens_'+d]||'').matchAll(/<span class="allergen">([^<]+)<\/span>/g)].map(m=>m[1].trim());
        const katki=[],gez=l=>{for(const x of l||[]){if(/^en:e\d{3}/.test(x.id||'')&&x.text)katki.push({id:x.id.slice(3),text:String(x.text).trim()});gez(x.ingredients)}};
        gez(p.ingredients);
        aday.push({kod:p.code,imgid:String(im.imgid),aci:im.angle||0,ref,alerjen,katki});
      }
      if(!(j.products||[]).length)break;
      await bekle(6500);   // arama uç noktası sınırı dakikada 10
    }
    aday.sort((a,b)=>sha(a.kod)<sha(b.kod)?-1:1);
    // Aday listesi hemen yazılır: indirme yarıda kalırsa yeniden çalıştırma arama ucuna (yavaş, sık 503) yeniden gitmez
    fs.writeFileSync(lf,JSON.stringify({dil:d,adaylar:aday,etiketler:[]}));
  }
  const etiketler=[],atlanan=[];
  for(const a of aday){
    if(etiketler.length>=ADET)break;
    const ad=`${a.kod}_${a.imgid}`,jpg=path.join(klasor,ad+'.jpg'),gj=path.join(klasor,ad+'.google.json');
    try{
      const taban=`https://images.openfoodfacts.org/images/products/${yol(a.kod)}/${a.imgid}`;
      if(!fs.existsSync(gj)){
        let j=await al(taban+'.json');if(!j){atlanan.push(ad+': Google yanıtı yok');continue}
        if(j[0]===0x1f&&j[1]===0x8b)j=zlib.gunzipSync(j);
        const r=((JSON.parse(String(j)).responses)||[{}])[0]||{},fta=r.fullTextAnnotation||{},sf=(fta.pages||[{}])[0]||{};
        fs.writeFileSync(gj,JSON.stringify({text:fta.text||'',boyut:[sf.width||null,sf.height||null]}));
        await bekle(300);
      }
      if(!fs.existsSync(jpg)){
        const b=await al(taban+'.jpg');if(!b){atlanan.push(ad+': fotoğraf yok');continue}
        const gec=jpg+'.indiriliyor';fs.writeFileSync(gec,b);
        execFileSync('sips',['-Z','1800',gec],{stdio:'ignore'});fs.renameSync(gec,jpg);
        await bekle(300);
      }
      const g=JSON.parse(fs.readFileSync(gj,'utf8'));
      if(!g.text.trim()){atlanan.push(ad+': Google metni boş');continue}
      etiketler.push({ad,kod:a.kod,imgid:a.imgid,dil:d,aci:a.aci,ref:a.ref,alerjen:a.alerjen,katki:a.katki,google:g.text,boyut:g.boyut});
    }catch(e){atlanan.push(ad+': '+e.message)}
  }
  fs.writeFileSync(lf,JSON.stringify({dil:d,ulke:ULKE[d],secim:`OFF araması ${ULKE[d]}, ilk ${SAYFA}×100, SHA-1 sırası`,istenen:ADET,
    aday:aday.length,haric:HARIC.size,tarih:new Date().toISOString().slice(0,10),adaylar:aday,atlanan,etiketler},null,0));
  console.log(`${d}: aday ${aday.length}, alınan ${etiketler.length}, atlanan ${atlanan.length}`);
}

(async()=>{
  await taksonomi();
  // Bir dil düşerse (arama ucu yanıt vermedi) ötekiler sürer; çıkış kodu 1 olur, yeniden çalıştırma eksikleri tamamlar
  for(const d of DILLER){if(!ULKE[d]){console.error('bilinmeyen dil '+d);process.exitCode=1;continue}try{await dil(d)}catch(e){console.error(d+': '+e.message);process.exitCode=1}}
})().catch(e=>{console.error(e);process.exit(1)});
