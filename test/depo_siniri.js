// Depo sınırı (kullanıcı kararı 28.12.2026): uygulama yalnız kendi deposundan derlenir ve sınanır. Çalışan kodda başka depoya, kişisel
// klasöre ya da depo kökünün üstüne giden yol bulunmaz. Köken anlatan yorumlar serbesttir. node test/depo_siniri.js [--kok <klasör>]
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const i=process.argv.indexOf('--kok'),K=i>0?process.argv[i+1]:path.join(__dirname,'..');
const UZANTI=/\.(m?js|py|sh|swift|yml|yaml|json|html|css|toml|plist|pbxproj|xcscheme|xcprivacy|storyboard|storekit|rb)$/;
const YASAK=/Claude_Yedek|\/Users\/[a-z]|\bProjects\/|(~|\bHOME\}?|homedir\(\)\s*,?)\s*['"]?\/?(Documents|Desktop|Downloads|Library)\b/;
// Veri: üretilmiş ya da dış kaynaktan metin; yol içermez, taraması uzun
const ATLA=f=>/^(data|kaynak|i18n\/veri|belgeler)\//.test(f)||/^test\/veri\//.test(f)||f==='test/depo_siniri.js';
// Yol değil, kuralın sınandığı örnek adres
const ORNEK={'test/kabuk.js':/file:\/\/\/Users\/x\//};
let n=0,fail=0;const hata=m=>{fail++;console.log('HATA',m)};
// Yorum bölümleri silinmiş satırlar (satır numarası korunur)
function kod(f,s){
  const bos=m=>m.replace(/[^\n]/g,'');
  if(/\.py$/.test(f))return s.replace(/^[ \t]*("""|''')[\s\S]*?\1/gm,bos).replace(/(^|\s)#.*$/gm,'$1');
  if(/\.(sh|yml|yaml|toml|rb)$/.test(f))return s.replace(/(^|\s)#.*$/gm,'$1');
  if(/\.(html|plist|xcprivacy|storyboard|xcscheme)$/.test(f))s=s.replace(/<!--[\s\S]*?-->/g,bos);
  if(/\.(m?js|swift|css|html|pbxproj)$/.test(f))s=s.replace(/^[ \t]*\/\*[\s\S]*?\*\//gm,bos).replace(/(^|\s)\/\/.*$/gm,'$1');
  return s;
}
const dosyalar=execFileSync('git',['-C',K,'ls-files','-z','--cached','--others','--exclude-standard'],{encoding:'utf8',maxBuffer:1<<26}).split('\0')
  .filter(f=>UZANTI.test(f)&&!ATLA(f)&&fs.existsSync(path.join(K,f)));
for(const f of dosyalar){
  n++;
  const derin=f.split('/').length-1;
  kod(f,fs.readFileSync(path.join(K,f),'utf8')).split('\n').forEach((s,k)=>{
    if(YASAK.test(s)&&!(ORNEK[f]&&ORNEK[f].test(s)))hata(f+':'+(k+1)+': depo dışı yol: '+s.trim().slice(0,140));
    // Dosyanın kendi yerine göre çözülen göreli yol (import/require/okuma) kökün üstüne çıkmaz
    for(const m of s.matchAll(/(?:require\(|from\s+|import\s*\(?\s*|new URL\()\s*['"`]((?:\.\.\/)+)/g))
      if(m[1].length/3>derin)hata(f+':'+(k+1)+': depo kökünün üstüne çıkan yol '+m[1]);
    // __dirname / dirname(__file__) üzerinden çıkış
    for(const m of s.matchAll(/__dirname\s*,\s*((?:['"]\.\.['"]\s*,?\s*)+|['"](?:\.\.\/)+)/g))
      if((m[1].match(/\.\./g)||[]).length>derin)hata(f+':'+(k+1)+': depo kökünün üstüne çıkan yol '+m[1].trim());
  });
}
for(const f of ['uygulama/package.json','uygulama/package-lock.json','test/hepsi.js','kaynak/simge'])
  if(!fs.existsSync(path.join(K,f)))hata(f+': depoda yok');
if(i<0&&n<250)hata('yalnız '+n+' dosyaya bakıldı; dosya listesi okunamamış olabilir');
console.log(n+' dosyada depo sınırı, '+fail+' hata');process.exit(fail?1:0);
