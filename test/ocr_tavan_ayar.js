// C-19: üretim yapılandırmasında aylık Google tavanı ve ağ başına günlük sınır tanımlı mı (worker/wrangler.toml [vars] OCR_AY_TAVAN, OCR_AG_GUN).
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
// Ağ başına günlük sınır (C-19 ek, kullanıcı kararı 17.12.2026): tanımlı, tam sayı ve tek ağ bir ayda aylık tavanı dolduramaz
const g=m&&m[1].match(/^OCR_AG_GUN\s*=\s*"(\d+)"\s*$/m);
ok(!!g,'[vars] içinde OCR_AG_GUN = "<tam sayı>"');
const ag=g?Number(g[1]):NaN;
ok(Number.isInteger(ag)&&ag>=1,'ağ sınırı en az 1: '+ag);
ok(ag*31<n,'tek ağ bir ayda aylık tavanı dolduramaz: '+ag+' × 31 = '+(ag*31)+' < '+n);
ok((s.match(/^OCR_AG_GUN\s*=/mg)||[]).length===1,'OCR_AG_GUN tek kez tanımlı');
// W-05 (kullanıcı kararı 28.12.2026): IPv6 /48 başına ve bütün kullanıcılar için günlük sınır; ağ ≤ blok ≤ günlük tavan ≤ aylık tavan
const say=ad=>{const x=m&&m[1].match(new RegExp('^'+ad+'\\s*=\\s*"(\\d+)"\\s*$','m'));return x?Number(x[1]):NaN};
const blok=say('OCR_BLOK_GUN'),gun=say('OCR_GUN_TAVAN');
ok(ag<=blok&&blok<=gun&&gun<=n,'sınırlar sıralı: ağ '+ag+' <= /48 '+blok+' <= gün '+gun+' <= ay '+n);
for(const ad of ['OCR_BLOK_GUN','OCR_GUN_TAVAN'])ok((s.match(new RegExp('^'+ad+'\\s*=','mg'))||[]).length===1,ad+' tek kez tanımlı');
// Dal önizlemesi (O-3): üst düzeyde (ilk tablo başlığından önce) preview_urls = false; tablonun içine düşerse Cloudflare onu okumaz
const ust=s.split(/^\[/m)[0];
ok(/^preview_urls\s*=\s*false\s*$/m.test(ust),'dal önizlemeleri kapalı: üst düzeyde preview_urls = false');
console.log(fail?`\n${fail} HATA`:'\ntüm testler geçti');
process.exit(fail?1:0);
