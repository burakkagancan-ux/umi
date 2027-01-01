// Google Play görselleri (31.12.2026): simge 512, öne çıkan görsel 1024x500 ve dil başına 5 telefon görüntüsü (1080x2160).
//   node uygulama/arac/play_goruntu.mjs            # önce `npm --prefix uygulama run sync:android` (www/ güncel olsun)
//   node uygulama/arac/play_goruntu.mjs --cerceve  # var olan ham ekranları yeniden çerçeveler
// Ham ekran: uygulamanın www/ sayfaları, Android köprüsü tanımlıyken telefon ölçüsünde Chromium'da; akış iOS görüntüleriyle aynı
// goruntu_sahne.js (1 gıda sonucu, 2 açılış, 3 kozmetik, 4 ansiklopedi, 5 Profilim), çerçeve ve 19 dilin başlıkları da aynı
// (goruntu_cerceve.swift, goruntu_basliklar.json). Arayüz tr ve en: öteki dillerin ekranı İngilizcedir. Playwright gerekir
// (npm i --no-save playwright@1.47.2, depo kökünde). Çıktı build/magaza_goruntu/play, git'te değil; play_sayfasi.py yükler.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const U = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WWW = path.join(U, 'www'), CIKTI = path.join(U, 'build/magaza_goruntu/play'), HAM = path.join(U, 'build/magaza_goruntu/ham/play');
const G = 1080, Y = 2160, EKRAN = { width: 412, height: 850 }, UST = 30;   // UST: durum çubuğu payı (CSS px)
const oku = (d) => JSON.parse(fs.readFileSync(path.join(U, 'arac', d), 'utf8'));
const baslik = oku('goruntu_basliklar.json'), sahne = fs.readFileSync(path.join(U, 'arac/goruntu_sahne.js'), 'utf8');
const diller = [...new Set(Object.values(oku('magaza_dilleri.json').play))];
const boy = (d) => { const b = fs.readFileSync(d); return [b.readUInt32BE(16), b.readUInt32BE(20), b[25]]; };

async function hamCek() {
  if (!fs.existsSync(path.join(WWW, 'ocr.html'))) throw new Error('www/ yok: npm --prefix uygulama run sync:android');
  const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const sunucu = http.createServer((q, r) => {
    const d = path.join(WWW, path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
    if (!d.startsWith(WWW) || !fs.existsSync(d) || fs.statSync(d).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TUR[path.extname(d)] || 'application/octet-stream' }); fs.createReadStream(d).pipe(r);
  });
  await new Promise((r) => sunucu.listen(0, '127.0.0.1', r));
  const kok = 'http://127.0.0.1:' + sunucu.address().port + '/';
  const tarayici = await createRequire(import.meta.url)('playwright').chromium.launch();
  try {
    for (const dil of ['en', 'tr']) for (let no = 1; no <= 5; no++) {
      const c = await tarayici.newContext({ viewport: EKRAN, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, locale: dil === 'tr' ? 'tr-TR' : 'en-US', colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block' });
      await c.route((u) => !u.href.startsWith(kok), (r) => r.abort());   // dışarı istek çıkmaz
      const p = await c.newPage();
      // durum çubuğu payı: uygulama bunu env(safe-area-inset-top) ile alır, Chromium benzetemez (tema.css --ust)
      await p.addInitScript((ust) => addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('--ust', ust + 'px')), UST);
      await p.addInitScript(() => {
        const YerelOku = { metinOku: async () => ({ text: '' }), barkodOku: async () => ({ kodlar: [] }) };
        window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { YerelOku } };
      });
      await p.goto(kok + 'ocr.html');
      let s;
      for (let i = 0; i < 90 && !s; i++) {
        try { s = await p.evaluate(`window.__sahne=${JSON.stringify({ no, dil })};\n${sahne}\n;window.__sahneSonuc`); } catch { /* sayfa değişiyor */ }
        if (!s) await new Promise((r) => setTimeout(r, 500));
      }
      s = JSON.parse(s || '{"ok":false,"hata":"zaman aşımı"}');
      if (!s.ok || s.dil_sayfa !== dil) throw new Error(`sahne ${no} ${dil}: ${JSON.stringify(s)}`);
      if (no === 1 || no === 3) { await p.evaluate((ust) => scrollBy(0, -ust), UST); await new Promise((r) => setTimeout(r, 300)); }   // sonuç başlığı payın altında kalmasın
      const d = path.join(HAM, dil); fs.mkdirSync(d, { recursive: true });
      await p.screenshot({ path: path.join(d, `0${no}.png`) });
      await c.close();
    }
  } finally { await tarayici.close(); sunucu.close(); }
}

async function grafik() {
  const d = path.join(CIKTI, 'grafik'); fs.mkdirSync(d, { recursive: true });
  const kok = path.join(U, '..'), svg = fs.readFileSync(path.join(kok, 'kaynak/simge/umi.svg'), 'utf8');
  const yazi = fs.readFileSync(path.join(kok, 'fonts/manrope-latin-wght-normal.woff2')).toString('base64');
  const tarayici = await createRequire(import.meta.url)('playwright').chromium.launch();
  try {
    const p = await tarayici.newPage({ viewport: { width: 512, height: 512 } });
    await p.setContent(`<style>*{margin:0}svg{display:block;width:512px;height:512px}</style>${svg}`);
    await p.screenshot({ path: path.join(d, 'simge_512.png') });
    // Simgenin çizimi genişletildi: ışın soldan girer, mercekten geçip üçe ayrılır. Yazı yalnız ad (dilden bağımsız).
    await p.setViewportSize({ width: 1024, height: 500 });
    await p.setContent(`<style>@font-face{font-family:M;src:url(data:font/woff2;base64,${yazi});font-weight:200 800}*{margin:0}body{background:#2741C8}
      text{font:800 150px M;fill:#fff;letter-spacing:-4px}</style><svg width="1024" height="500" viewBox="0 0 1024 500" fill="none" stroke-width="26" stroke-linecap="round">
      <path d="M-20 250H452" stroke="#fff"/><circle cx="532" cy="250" r="80" stroke="#fff" stroke-width="26"/>
      <path d="M612 250L1050 30" stroke="#9FE3FF"/><path d="M612 250H1050" stroke="#fff"/><path d="M612 250L1050 470" stroke="#D2C4FF"/>
      <text x="96" y="196" stroke="none">Umi</text></svg>`);
    await p.evaluate(() => document.fonts.load('800 150px M'));
    await p.screenshot({ path: path.join(d, 'one_cikan_1024x500.png') });
  } finally { await tarayici.close(); }
}

function cercevele() {
  const is = fs.mkdtempSync(path.join(os.tmpdir(), 'umi-')), arac = path.join(is, 'cerceve');
  execFileSync('swiftc', ['-O', '-o', arac, path.join(U, 'arac/goruntu_cerceve.swift')]);
  let n = 0;
  for (const dil of diller) {
    const d = path.join(CIKTI, dil); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
    for (let no = 1; no <= 5; no++) {
      const hedef = path.join(d, `0${no}.png`);
      execFileSync(arac, [path.join(HAM, dil === 'tr' ? 'tr' : 'en', `0${no}.png`), hedef, G, Y, baslik[dil][no - 1], dil].map(String));
      const [g, y, tur] = boy(hedef);
      if (g !== G || y !== Y || tur !== 2) throw new Error(`${hedef}: ${g}x${y}, renk türü ${tur}`);
      n++;
    }
  }
  fs.rmSync(is, { recursive: true });
  return n;
}

if (!process.argv.includes('--cerceve')) { await hamCek(); await grafik(); }
console.log(`${cercevele()} telefon görüntüsü (${diller.length} dil), simge ve öne çıkan görsel: ${path.relative(process.cwd(), CIKTI)}`);
