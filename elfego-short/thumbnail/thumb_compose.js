const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const D = '/home/user/Unternehm-/elfego-short/thumbnail'; const b = await chromium.launch();
  const mk = (file) => `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}`;
  const css = `*{margin:0;box-sizing:border-box}body{background:#000;overflow:hidden}.t{position:absolute;font-family:Inter,'Arial Black',sans-serif;font-weight:900;text-transform:uppercase;line-height:.9;-webkit-text-stroke:0;text-shadow:0 0 0 #000;paint-order:stroke fill;-webkit-text-stroke:14px #000;letter-spacing:-1px}
  .w{color:#fff}.y{color:#ffd21f}.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(1.2) contrast(1.08)}`;
  // landscape 1280x720
  let p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.setContent(`<style>${css}</style><img class="bg" src="${mk(D + '/basis-16x9.jpg')}">
   <div class="t w" style="left:36px;top:28px;font-size:150px">One Teen</div>
   <div class="t y" style="left:40px;top:170px;font-size:128px">vs. a Mob</div>
   <svg style="position:absolute;left:0;top:0" width="1280" height="720"><circle cx="700" cy="392" r="78" fill="none" stroke="#ff2a2a" stroke-width="10"/>
   <path d="M470 330 Q560 250 612 345" fill="none" stroke="#ff2a2a" stroke-width="12" stroke-linecap="round"/><polygon points="626,360 590,350 622,320" fill="#ff2a2a"/></svg>`);
  await p.waitForTimeout(400); await p.screenshot({ path: D + '/thumbnail-16x9.jpg', type: 'jpeg', quality: 92 }); await p.close();
  // portrait 1080x1920
  p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(`<style>${css}</style><img class="bg" src="${mk(D + '/basis-9x16.jpg')}">
   <div class="t w" style="left:50px;top:90px;font-size:230px">One<br>Teen</div>
   <div class="t y" style="left:54px;top:520px;font-size:165px">vs. a Mob</div>`);
  await p.waitForTimeout(400); await p.screenshot({ path: D + '/thumbnail-9x16.jpg', type: 'jpeg', quality: 92 }); await b.close(); console.log('ok');
})();
