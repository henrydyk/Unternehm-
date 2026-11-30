const { chromium } = require('playwright'); const fs = require('fs');
const D = process.argv[2]; const FPS = 24; const CONC = parseInt(process.argv[3] || '3', 10);
const tl = JSON.parse(fs.readFileSync(`${D}/timeline.json`)); const shots = JSON.parse(fs.readFileSync(`${D}/shots.json`)); const fire2 = fs.readFileSync(`${D}/fire2.json`, 'utf8');
fs.mkdirSync(`${D}/frames`, { recursive: true });
const lastFrame = Math.round(tl.total * FPS) - 1;
shots.forEach((s, i) => { s.a = Math.round(s.t0 * FPS); s.b = i === shots.length - 1 ? lastFrame : Math.round(s.t1 * FPS) - 1; s.idx = i; });
const groups = [['h1', 'h2', 'h3', 'h4', 'h5', 'h6'], ['t1', 't2', 't3', 't4', 't5', 't6'], ['l1', 'l2', 'l3', 'l4'], ['f1', 'f2', 'f3', 'f4'], ['c1', 'c2', 'c3', 'c4', 'c5'], ['r1', 'r2', 'r3']];
const jobs = groups.map((g) => { const ss = shots.filter((s) => g.includes(s.id)); return { world: ss[0].world, shots: ss }; });
let next = 0, finished = 0;
async function runJob(browser, j) {
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.addInitScript(`window.FIRE2=${fire2}`);
  p.on('pageerror', (e) => console.log('pageerror', j.world, String(e).slice(0, 300)));
  await p.goto(`http://localhost:8765/index_corral2.html?s=${j.world}`, { timeout: 900000, waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__done===true&&window.frameShot', null, { timeout: 900000 });
  for (const s of j.shots) {
    for (let f = s.a; f <= s.b; f++) {
      const out = `${D}/frames/f${String(f).padStart(5, '0')}.jpg`; if (fs.existsSync(out)) { finished++; continue; }
      const Tg = f / FPS; const u = Math.min(1, Math.max(0, (Tg - s.t0) / (s.t1 - s.t0))); const since = Tg - s.t0;
      const hookIdx = s.hook ? s.idx : -1; const punch = s.idx > 0 ? Math.max(0, 1 - since / 0.2) * (s.hook ? 1 : 0.6) : 0; const flash = s.hook && s.idx > 0 ? Math.max(0, 0.7 - since / 0.1) : 0;
      const data = await p.evaluate(([id, t, uu, ex]) => window.frameShot(id, t, uu, ex), [s.id, Tg, u, { punch, flash }]);
      fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64')); finished++;
      if (finished % 50 === 0) console.log(`progress ${finished}`);
    }
  }
  await p.close();
}
async function worker(b) { while (next < jobs.length) { const j = jobs[next++]; for (let k = 0; k < 3; k++) { try { await runJob(b, j); break; } catch (e) { console.log('retry', String(e).slice(0, 160)); } } } }
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await Promise.all(Array.from({ length: CONC }, () => worker(b))); await b.close(); console.log('ALL DONE', finished);
})();
