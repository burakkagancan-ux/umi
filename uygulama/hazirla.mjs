// www/ klasörünü depo kökündeki web sürümünden türetir (Capacitor bunu uygulamanın içine koyar). Elle düzenlenmez: `npm run www`.
// Kopyalanan: kökteki .html/.png, manifest, tema.css ve css/ js/ data/ fonts/ i18n/ (.json ve dil manifestleri). Belge, betik, test, worker kopyalanmaz.
// Denetim: sw.js'deki çevrimdışı listenin (CORE, gen_sw.py) her dosyası www'de olmalı; yoksa durur (web'de açılan her şey uygulamada da açılsın).
// sw.js kopyalanmaz: WKWebView capacitor:// şemasında service worker çalışmaz, uygulama zaten dosyaları paketin içinde taşır.
import fs from 'fs';
import path from 'path';
const kok = path.resolve(new URL('..', import.meta.url).pathname), www = path.resolve(new URL('www', import.meta.url).pathname);
fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });
let say = 0;
const kopya = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); say++; };
for (const f of fs.readdirSync(kok)) {
  if (/\.(html|png)$/.test(f) || f === 'manifest.webmanifest' || f === 'tema.css') kopya(path.join(kok, f), path.join(www, f));
}
function agac(d, suz) {
  for (const e of fs.readdirSync(path.join(kok, d), { withFileTypes: true })) {
    const g = path.join(d, e.name);
    if (e.isDirectory()) agac(g, suz);
    else if (suz(g)) kopya(path.join(kok, g), path.join(www, g));
  }
}
for (const d of ['css', 'js', 'data', 'fonts']) agac(d, (g) => !/\.(md|py|pyc)$/.test(g));
agac('i18n', (g) => g.endsWith('.json') || g.endsWith('.webmanifest'));   // dil manifesti: js/dil.js İngilizcede i18n/manifest/en.webmanifest'e çevirir (B10)
const sw = fs.readFileSync(path.join(kok, 'sw.js'), 'utf8');
const core = JSON.parse(sw.match(/const CORE = (\[[\s\S]*?\]);/)[1].replace(/,\s*\]$/, ']'));   // gen_sw.py son öğeden sonra virgül bırakır
const eksik = core.filter((f) => f !== './' && f !== 'sw.js' && !fs.existsSync(path.join(www, f)));
if (core.length < 20 || eksik.length) throw new Error('www eksik (sw.js CORE ' + core.length + ' dosya): ' + eksik.join(', '));
if (!fs.existsSync(path.join(www, 'index.html')) || !fs.existsSync(path.join(www, 'ocr.html'))) throw new Error('index.html ya da ocr.html yok');
console.log('www hazır: ' + say + ' dosya, CORE ' + core.length + ' dosyanın hepsi var');
