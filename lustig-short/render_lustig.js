const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const D = process.argv[2], mode = process.argv[3] || 'sheet', part = process.argv[4] || '0/1';
  const fire = JSON.parse(fs.readFileSync(`${D}/fire3.json`)), shots = JSON.parse(fs.readFileSync(`${D}/shots.json`));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 200)); });
  await p.addInitScript((f) => { window.FIRE3 = f; }, fire);
  await p.goto('http://localhost:8765/index_lustig.html', { waitUntil: 'domcontentloaded', timeout: 300000 });
  await p.waitForFunction('window.__done===true', null, { timeout: 300000 });
  if (mode === 'sheet') { fs.mkdirSync(`${D}/cams`, { recursive: true });
    for (const s of shots) for (const u of [0.15, 0.85]) { const t = s.t0 + (s.t1 - s.t0) * u; const d = await p.evaluate(([id, t, u]) => window.frameShot(id, t, u), [s.id, t, u]); fs.writeFileSync(`${D}/cams/${s.id}_${u}.jpg`, Buffer.from(d.split(',')[1], 'base64')); }
    console.log('sheet done'); }
  else { fs.mkdirSync(`${D}/frames`, { recursive: true }); const [pi, pn] = part.split('/').map(Number); const total = shots[shots.length - 1].t1; const n = Math.ceil(total * 24);
    for (let f = pi; f < n; f += pn) { const t = f / 24; const s = shots.find((s) => t >= s.t0 && t < s.t1) || shots[shots.length - 1]; const u = Math.min(1, (t - s.t0) / (s.t1 - s.t0)); const punch = Math.max(0, 1 - (t - s.t0) / 0.18);
      const d = await p.evaluate(([id, t, u, pu]) => window.frameShot(id, t, u, { punch: pu }), [s.id, t, u, punch]); fs.writeFileSync(`${D}/frames/f${String(f).padStart(5, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64')); if (f % 48 === pi) console.log('frame', f, '/', n); }
    console.log('done'); }
  await b.close();
})();
