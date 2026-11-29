const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const out = process.argv[2]; const w = parseInt(process.argv[3]), h = parseInt(process.argv[4]); const cam = JSON.parse(process.argv[5]); const t = parseFloat(process.argv[6] || '8');
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.addInitScript('window.FIRE={}');
  p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
  await p.goto(`http://localhost:8765/index.html?s=1&w=${w}&h=${h}`, { timeout: 600000, waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__done===true&&window.frame', null, { timeout: 600000 });
  const data = await p.evaluate(([tt, c]) => window.frame(tt, c), [t, cam]);
  fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64')); await b.close(); console.log('ok');
})();
