const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  for (const v of [1, 2, 3]) { await p.goto('http://localhost:8765/avatar2.html?v=' + v); await p.waitForFunction('window.__ready'); await p.waitForTimeout(250); await p.screenshot({ path: `${process.argv[2]}/profilbild-${v}.png` }); }
  await b.close(); })();
