const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const mk = (f) => `data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}`;
  const css = `*{margin:0;box-sizing:border-box}body{background:#000;overflow:hidden}.t{position:absolute;font-family:Inter,'Arial Black',sans-serif;font-weight:900;text-transform:uppercase;line-height:.9;paint-order:stroke fill;-webkit-text-stroke:14px #000;letter-spacing:-1px}.w{color:#fff}.y{color:#ffd21f}.r{color:#ff3a2a}.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(1.2) contrast(1.08)}`;
  const jobs = [
    { dir: '/home/user/Unternehm-/bass-reeves-short/thumbnail', land: `<div class="t w" style="left:40px;top:24px;font-size:132px">He arrested</div><div class="t y" style="left:44px;top:156px;font-size:150px">his own son</div>`, port: `<div class="t w" style="left:50px;top:90px;font-size:205px">He<br>arrested</div><div class="t y" style="left:54px;top:520px;font-size:170px">his own<br>son</div>` },
    { dir: '/home/user/Unternehm-/ok-corral-short/thumbnail', land: `<div class="t w" style="left:40px;top:400px;font-size:130px">Not at the</div><div class="t y" style="left:44px;top:530px;font-size:150px">O.K. Corral</div>`, port: `<div class="t w" style="left:50px;top:90px;font-size:210px">Not at<br>the</div><div class="t y" style="left:54px;top:520px;font-size:165px">O.K. Corral</div>` },
  ];
  for (const j of jobs) {
    let p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    await p.setContent(`<style>${css}</style><img class="bg" src="${mk(j.dir + '/basis-16x9.jpg')}">${j.land}`); await p.waitForTimeout(400);
    await p.screenshot({ path: j.dir + '/thumbnail-16x9.jpg', type: 'jpeg', quality: 92 }); await p.close();
    p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    await p.setContent(`<style>${css}</style><img class="bg" src="${mk(j.dir + '/basis-9x16.jpg')}">${j.port}`); await p.waitForTimeout(400);
    await p.screenshot({ path: j.dir + '/thumbnail-9x16.jpg', type: 'jpeg', quality: 92 }); await p.close();
  }
  await b.close(); console.log('ok');
})();
