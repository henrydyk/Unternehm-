const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const D = '/home/user/Unternehm-/dalton-short/thumbnail'; const b = await chromium.launch(); const mk = (f) => `data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}`;
  const css = `*{margin:0;box-sizing:border-box}body{background:#000;overflow:hidden}.t{position:absolute;font-family:Inter,'Arial Black',sans-serif;font-weight:900;text-transform:uppercase;line-height:.9;paint-order:stroke fill;-webkit-text-stroke:14px #000;letter-spacing:-1px}.w{color:#fff}.y{color:#ffd21f}.r{color:#ff3a2a}.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(1.2) contrast(1.08)}`;
  let p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.setContent(`<style>${css}</style><img class="bg" src="${mk(D + '/basis-16x9.jpg')}"><div class="t w" style="left:40px;top:24px;font-size:130px">5 outlaws.</div><div class="t r" style="left:44px;top:150px;font-size:170px">4 dead.</div>`); await p.waitForTimeout(400);
  await p.screenshot({ path: D + '/thumbnail-16x9.jpg', type: 'jpeg', quality: 92 }); await p.close();
  p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(`<style>${css}</style><img class="bg" src="${mk(D + '/basis-9x16.jpg')}"><div class="t w" style="left:40px;top:90px;font-size:158px">5 outlaws.</div><div class="t r" style="left:44px;top:250px;font-size:215px">4 dead.</div>`); await p.waitForTimeout(400);
  await p.screenshot({ path: D + '/thumbnail-9x16.jpg', type: 'jpeg', quality: 92 }); await b.close(); console.log('ok');
})();
