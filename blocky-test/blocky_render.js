const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const out = process.argv[2]; const dur = parseFloat(process.argv[3] || '6'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
  await p.goto('http://localhost:8765/index_blocky.html', { waitUntil: 'domcontentloaded', timeout: 300000 });
  await p.waitForFunction('window.__done===true', null, { timeout: 300000 });
  const n = Math.round(dur * 24); const t0 = Date.now();
  for (let f = 0; f < n; f++) { const d = await p.evaluate((t) => window.frame(t), f / 24); fs.writeFileSync(`${out}/f${String(f).padStart(5, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64')); if (f % 24 === 0) console.log('frame', f, Math.round((Date.now() - t0) / 1000) + 's'); }
  await b.close(); console.log('done');
})();
