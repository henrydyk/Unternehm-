const { chromium } = require('playwright');
(async () => {
  const outDir = process.argv[2]; const list = (process.argv[3] || '1,2,3,4,5,6').split(',');
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  for (const s of list) {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    p.on('console', (m) => { if (m.type() === 'error') console.log('console', s, m.text().slice(0, 300)); });
    p.on('pageerror', (e) => console.log('pageerror', s, String(e).slice(0, 400)));
    await p.goto(`http://localhost:8765/index.html?s=${s}`);
    try { await p.waitForFunction('window.__done===true||window.__err', null, { timeout: 120000 }); } catch (e) { console.log('timeout', s); }
    const err = await p.evaluate('window.__err||null'); if (err) console.log('ERR', s, err.slice(0, 600));
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${outDir}/s${s}.png` });
    console.log('shot', s); await p.close();
  }
  await b.close();
})();
