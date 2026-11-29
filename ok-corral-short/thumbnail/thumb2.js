const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [page, scene, w, h, camJ, t, fireJ, out] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  await p.addInitScript(`window.FIRE=${fireJ}`);
  p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
  await p.goto(`http://localhost:8765/${page}?s=${scene}&w=${w}&h=${h}`, { timeout: 600000, waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__done===true&&window.frame', null, { timeout: 600000 });
  const data = await p.evaluate(([tt, c]) => window.frame(tt, c), [parseFloat(t), JSON.parse(camJ)]);
  fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64')); await b.close(); console.log('ok', out);
})();
