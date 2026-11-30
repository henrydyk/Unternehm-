const { chromium } = require('playwright'); const fs = require('fs');
const D = process.argv[2]; const FPS = 24; const CONC = parseInt(process.argv[3] || '4', 10);
const tl = JSON.parse(fs.readFileSync(`${D}/timeline.json`)); const shots = JSON.parse(fs.readFileSync(`${D}/shots.json`)); const fire = fs.readFileSync(`${D}/fire.json`, 'utf8');
fs.mkdirSync(`${D}/frames`, { recursive: true });
const jobs = [];
for (let i = 0; i < 6; i++) {
  const f0 = Math.round(tl.starts[i] * FPS), f1 = Math.round((tl.starts[i] + tl.durs[i]) * FPS) - (i === 5 ? 0 : 1);
  const mid = Math.round((f0 + f1) / 2);
  jobs.push({ scene: i + 1, a: f0, b: mid }, { scene: i + 1, a: mid + 1, b: f1 });
}
let next = 0, done = 0, total = jobs.reduce((s, j) => s + j.b - j.a + 1, 0), finished = 0;
async function worker(browser) {
  while (next < jobs.length) {
    const j = jobs[next++]; for (let attempt = 0; attempt < 3; attempt++) { try { await runJob(browser, j); break; } catch (e) { console.log('retry', j.scene, String(e).slice(0, 120)); } }
  }
}
async function runJob(browser, j) {
  {
    const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await p.addInitScript(`window.FIRE=${fire}`);
    p.on('pageerror', (e) => console.log('pageerror', j.scene, String(e).slice(0, 300)));
    await p.goto(`http://localhost:8765/index_dalton.html?s=${j.scene}`, { timeout: 600000, waitUntil: 'domcontentloaded' });
    await p.waitForFunction('window.__done===true&&window.frame', null, { timeout: 900000 });
    const cams = await p.evaluate('window.cams'); const st = tl.starts[j.scene - 1];
    const sh = shots.filter((s) => s.scene === j.scene);
    for (let f = j.a; f <= j.b; f++) {
      const out = `${D}/frames/f${String(f).padStart(5, '0')}.jpg`; if (fs.existsSync(out)) { finished++; continue; }
      const Tg = f / FPS; let s = sh.find((x) => Tg >= x.t0 && Tg < x.t1) || sh[sh.length - 1];
      const c = cams[s.cam % cams.length]; const u = Math.min(1, Math.max(0, (Tg - s.t0) / (s.t1 - s.t0)));
      const since = Tg - s.t0; const isH = !!s.hook; const hidx = isH ? sh.filter((q) => q.hook).indexOf(s) : -1; const punch = isH && hidx > 0 ? Math.max(0, 1 - since / 0.22) : 0; const flash = isH && hidx > 0 ? Math.max(0, 0.85 - since / 0.12) : 0;
      const data = await p.evaluate(([t, cam]) => window.frame(t, cam), [Tg - st, { ...c, u, punch, flash }]);
      fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64')); finished++;
      if (finished % 50 === 0) console.log(`progress ${finished}/${total}`);
    }
    await p.close();
  }
}
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await Promise.all(Array.from({ length: CONC }, () => worker(b)));
  await b.close(); console.log('ALL DONE', finished, total);
})();
