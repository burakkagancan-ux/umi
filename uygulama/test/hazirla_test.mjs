// Uygulama paketinin hazırlık testi (C-03): node uygulama/test/hazirla_test.mjs
// - hazirla.mjs www/'yi depo kökünden üretir: web'in çevrimdışı listesindeki (sw.js CORE) her dosya var, kopyalar kaynakla bayt bayt aynı,
//   belge/betik/test/worker/sw.js kopyalanmaz
// - arac/xcode_ekle.py --denetim: Swift kaynakları, ilk ekran (SceneDelegate + storyboard) ve kamera izni bağlı (ios/ varsa)
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
const U = path.resolve(new URL('..', import.meta.url).pathname), K = path.resolve(U, '..'), W = path.join(U, 'www');
let hata = 0;
const ok = (c, m) => { if (c) console.log('ok   ' + m); else { hata++; console.log('HATA ' + m); } };

execFileSync('node', [path.join(U, 'hazirla.mjs')], { stdio: 'pipe' });
const sw = fs.readFileSync(path.join(K, 'sw.js'), 'utf8');
const core = JSON.parse(sw.match(/const CORE = (\[[\s\S]*?\]);/)[1].replace(/,\s*\]$/, ']')).filter((f) => f !== './');
ok(core.length >= 20, 'sw.js CORE okundu: ' + core.length + ' dosya');
const eksik = core.filter((f) => !fs.existsSync(path.join(W, f)));
ok(!eksik.length, 'CORE dosyalarının hepsi www içinde' + (eksik.length ? ': eksik ' + eksik.join(', ') : ''));
const farkli = core.filter((f) => fs.existsSync(path.join(W, f)) && !fs.readFileSync(path.join(W, f)).equals(fs.readFileSync(path.join(K, f))));
ok(!farkli.length, 'kopyalar kaynakla bayt bayt aynı' + (farkli.length ? ': ' + farkli.join(', ') : ''));
for (const f of ['ocr.html', 'index.html', 'ansiklopedi.html', 'js/yerel_oku.js', 'js/arayuz_sayfa.js', 'data/barkod_off.json', 'i18n/en.json', 'i18n/manifest/en.webmanifest'])
  ok(fs.existsSync(path.join(W, f)), 'www içinde: ' + f);
const hepsi = [];
(function gez(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) gez(p); else hepsi.push(path.relative(W, p)); } })(W);
const fazla = hepsi.filter((f) => /\.(md|py|pyc|mjs|sh)$/.test(f) || /^(worker|test|belgeler|kaynak|uygulama)\//.test(f) || f === 'sw.js');
ok(!fazla.length, 'belge, betik, test, worker, sw.js pakete girmez' + (fazla.length ? ': ' + fazla.slice(0, 5).join(', ') : ''));

if (fs.existsSync(path.join(U, 'ios', 'App'))) {
  let cikis = 0;
  try { execFileSync('python3', [path.join(U, 'arac', 'xcode_ekle.py'), '--denetim'], { stdio: 'pipe' }); } catch (e) { cikis = e.status; }
  ok(cikis === 0, 'Xcode projesinde yerel parçalar bağlı (xcode_ekle.py --denetim)');
} else console.log('ATLANDI ios/ yok (npx cap add ios + python3 arac/xcode_ekle.py)');

console.log(hata ? '\n' + hata + ' HATA' : '\ntüm testler geçti');
process.exit(hata ? 1 : 0);
