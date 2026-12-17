// C-19: üretim yapılandırmasında aylık Google tavanı tanımlı mı (worker/wrangler.toml [vars] OCR_AY_TAVAN).
// Worker tavan tanımlı değilse eski davranışa döner (sınırsız); bu test o satırın silinmesini ya da bozulmasını CI'da yakalar.
const fs=require('fs'),path=require('path');
const s=fs.readFileSync(path.join(__dirname,'..','worker','wrangler.toml'),'utf8');
let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('HATA',m)}else console.log('ok  ',m)};
// [vars] bölümü: başlıktan bir sonraki tablo başlığına kadar
const m=s.match(/^\[vars\]\s*$([\s\S]*?)(?=^\[)/m);
ok(!!m,'wrangler.toml\'da [vars] bölümü var');
const v=m&&m[1].match(/^OCR_AY_TAVAN\s*=\s*"(\d+)"\s*$/m);
ok(!!v,'[vars] içinde OCR_AY_TAVAN = "<tam sayı>"');
const n=v?Number(v[1]):NaN;
ok(Number.isInteger(n)&&n>=1&&n<=100000,'tavan 1 ile 100.000 arasında (yazım hatasıyla sıfır ya da sınırsıza yakın değer değil): '+n);
ok((s.match(/^OCR_AY_TAVAN\s*=/mg)||[]).length===1,'OCR_AY_TAVAN tek kez tanımlı');
// Dal önizlemesi (O-3): üst düzeyde (ilk tablo başlığından önce) preview_urls = false; tablonun içine düşerse Cloudflare onu okumaz
const ust=s.split(/^\[/m)[0];
ok(/^preview_urls\s*=\s*false\s*$/m.test(ust),'dal önizlemeleri kapalı: üst düzeyde preview_urls = false');
console.log(fail?`\n${fail} HATA`:'\ntüm testler geçti');
process.exit(fail?1:0);
