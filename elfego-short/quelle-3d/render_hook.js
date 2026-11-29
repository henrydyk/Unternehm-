const { chromium } = require('playwright'); const fs = require('fs');
const D = process.argv[2]; const FPS = 24; const CONC = 3;
const tl = JSON.parse(fs.readFileSync(`${D}/timeline.json`)); const shots = JSON.parse(fs.readFileSync(`${D}/shots_hook.json`)); const fa = JSON.parse(fs.readFileSync(`${D}/fire_all.json`));
fs.mkdirSync(`${D}/frames_hook`, { recursive: true });
const lastFrame = Math.round(tl.durs[0] * FPS) - 1;
const jobs = shots.map((s, i) => ({ ...s, a: Math.round(s.t0 * FPS), b: i === shots.length - 1 ? lastFrame : Math.round(s.t1 * FPS) - 1 }));
let next = 0, finished = 0; const total = jobs.reduce((n, j) => n + j.b - j.a + 1, 0);
async function runJob(browser, j) {
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  const fire = j.fire === 'hook' ? { 3: fa.hook } : fa.main;
  await p.addInitScript(`window.FIRE=${JSON.stringify(fire)}`);
  p.on('pageerror', (e) => console.log('pageerror', j.scene, String(e).slice(0, 300)));
  await p.goto(`http://localhost:8765/index.html?s=${j.scene}`, { timeout: 600000, waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__done===true&&window.frame', null, { timeout: 900000 });
  const cams = await p.evaluate('window.cams'); const c = cams[j.cam % cams.length];
  for (let f = j.a; f <= j.b; f++) {
    const Tg = f / FPS; const u = Math.min(1, Math.max(0, (Tg - j.t0) / (j.t1 - j.t0)));
    const data = await p.evaluate(([t, cam]) => window.frame(t, cam), [Tg, { ...c, u }]);
    fs.writeFileSync(`${D}/frames_hook/f${String(f).padStart(5, '0')}.jpg`, Buffer.from(data.split(',')[1], 'base64')); finished++;
    if (finished % 25 === 0) console.log(`progress ${finished}/${total}`);
  }
  await p.close();
}
async function worker(b) { while (next < jobs.length) { const j = jobs[next++]; for (let k = 0; k < 3; k++) { try { await runJob(b, j); break; } catch (e) { console.log('retry', String(e).slice(0, 120)); } } } }
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await Promise.all(Array.from({ length: CONC }, () => worker(b))); await b.close(); console.log('ALL DONE', finished, total);
})();
