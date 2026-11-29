const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const dir = process.argv[2]; const ids = process.argv[3].split(',');
  const imgs = ids.map(i => `<img src="data:image/png;base64,${fs.readFileSync(`${dir}/s${i}.png`).toString('base64')}" style="width:520px;margin:4px">`).join('');
  const b = await chromium.launch(); const q = await b.newPage({ viewport: { width: ids.length * 532, height: 940 } });
  await q.setContent(`<body style="margin:0;background:#222;white-space:nowrap">${imgs}</body>`); await q.screenshot({ path: `${dir}/sheet_${ids.join('')}.png` }); await b.close();
})();
