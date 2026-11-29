import {
  THREE, createWorld, scatter, makeHut, makeBarrel, makeCrate, makeWagon, makeRail, makeSign, makeCactus,
  addChar, charPoint, addFlash, addSmoke, addDust, addSplinters, addBullet, cowboy, ELFEGO, rr, rnd, reseed, addShooter, addFlame, animateWorld, renderFrame,
  glowTex, radial, ctex, _pc, _canvas, finish, smokeTex,
} from './world.js';

const S = parseInt(new URLSearchParams(location.search).get('s') || '1', 10);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FIRE = (window.FIRE && window.FIRE[S]) || {};
const fireOf = (k, dflt = []) => (FIRE.shooters && FIRE.shooters[k]) || dflt;
const path = (keys, f = 7, amp = 0.12, extra = {}) => ({ type: 'path', keys, f, amp, ...extra });

function addTorch(W, x, z, intensity = 7) {
  const g = new THREE.Group(); g.position.set(x, W.hAt(x, z), z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, 2.4, 8), new THREE.MeshStandardMaterial({ color: '#4a2f16', roughness: 1 })); pole.position.y = 1.2; pole.castShadow = true; g.add(pole);
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff8a20, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); fl.position.y = 2.6; fl.scale.set(1.3, 1.9, 1); g.add(fl);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffe08a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); core.position.y = 2.55; core.scale.set(.5, .9, 1); g.add(core);
  const l = new THREE.PointLight(0xff8a30, intensity, 16, 1.5); l.position.y = 2.7; g.add(l);
  addFlame(W, [fl, core], l, intensity);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff7a20, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .35, fog: false })); halo.position.y = 2.7; halo.scale.setScalar(5); g.add(halo);
  W.scene.add(g);
}
function addCampfire(W, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1, 6), new THREE.MeshStandardMaterial({ color: '#3a2412' })); l.position.y = .12; l.rotation.set(Math.PI / 2 - .3, i * 1.05, 0); g.add(l); }
  const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff8a20, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); f.position.y = .8; f.scale.set(1.6, 2.2, 1); g.add(f);
  const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xfff0a0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); c.position.y = .6; c.scale.set(.7, 1.1, 1); g.add(c);
  const l = new THREE.PointLight(0xff8a30, 9, 18, 1.5); l.position.y = 1; g.add(l);
  addFlame(W, [f, c], l, 9);
  W.scene.add(g);
}
function addTumbleweed(W, x, z, s = .5) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), new THREE.MeshStandardMaterial({ color: '#a8824a', wireframe: true, roughness: 1 })); m.position.set(x, s, z); m.rotation.set(rr(0, 3), rr(0, 3), 0); W.scene.add(m); return m;
}

const ring = (n, r, jitter = 1.2) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + rr(-.1, .1); return [Math.cos(a) * (r + rr(-jitter, jitter)), Math.sin(a) * (r + rr(-jitter, jitter)) * 0.95]; });

const scenes = {
  // ------------------------------------------------ 1: hook
  1: async () => {
    reseed(11);
    const W = createWorld({
      fog: '#38306c', fogNear: 20, fogFar: 190, skyTop: '#04061f', skyMid: '#1b2266', skyBot: '#6a4a94', hemiSky: '#5a6ad0', hemiGround: '#3a2a5a', hemiI: 1.1,
      dirColor: '#a8bcff', dirI: 2.1, dirPos: [-18, 30, -24], groundA: '#6a5a8a', groundB: '#9a6a7a', rockColor: '#4a4468', mesa: ['#3a3a7a', '#4a3a80', '#5a4a8a'],
      stars: true, moon: { pos: [34, 70, -300], size: 100 }, cam: [0, 6.4, 18.5], look: [0, 2.6, 0], fov: 62, charTint: 0x9aa6ec, exposure: 1.1, seed: 9,
    });
    scatter(W, { rocks: 140, cacti: 18, bushes: 50, clear: 11 });
    const hut = makeHut(W, { w: 5, h: 3.2, d: 4.5, color: '#c58f60', windowGlow: true, glowI: 9, seed: 3 }); W.scene.add(hut);
    // Elfego peeking from the window
    const win = hut.userData.window, fz = 4.5 / 2;
    const clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -(win.y - win.s / 2 + 0.04)), new THREE.Plane(new THREE.Vector3(0, -1, 0), win.y + win.s / 2 - 0.04)];
    await addChar(W, { ...ELFEGO, mouth: 'worry', brows: 'worry', armL: [-90, -140], armR: [90, -140], sweat: true }, win.x, fz + 0.12, { s: 0.55, y: win.y - 0.95, clip, shadow: false, tint: new THREE.Color(0xffd8a0), anim: { type: 'idle', sway: 7, swayAmp: .04 } });
    // torches + campfire around
    for (const [x, z] of [[-5.6, 3], [5.6, 3.5], [-6.5, -3], [6.5, -3]]) addTorch(W, x, z, 7);
    addCampfire(W, -2.8, 11);
    // ring of cowboys
    const pts = Array.from({ length: 18 }, (_, k) => { const a = (k / 18) * 6.283 + rr(-.08, .08); return [Math.cos(a) * 4.3 + rr(-.5, .5), Math.sin(a) * 7.6 + rr(-.5, .5)]; }).sort((a, b) => a[1] - b[1]);
    let i = 0;
    for (const [x, z] of pts) {
      await addChar(W, cowboy(i), x, z, { s: rr(0.95, 1.1), flip: x > 0.5 || (Math.abs(x) <= 0.5 && i % 2) , tint: new THREE.Color(i % 3 === 0 ? 0xc0a8a0 : 0x9aa6ec), anim: path([{ t: 0, x, z }, { t: 14, x: x * 0.8, z: z * 0.86 }], 3.5, 0.05) }); i++;
    }
    // a few at the back, bigger crowd on the sides
    for (const [x, z] of [[-9, -1], [-8.5, 4], [9, 0], [8.5, 5], [-11, -8], [11, -7]]) { await addChar(W, cowboy(i++), x, z, { s: 1.0, flip: x > 0 }); }
    for (const [x, z] of [[-3, 13], [3.5, 12], [-6, 8]]) addTumbleweed(W, x, z, .5);
    addDust(W, { n: 500, box: [16, 8, 14], center: [0, 4, 5], color: 0x9aa8ff, size: 0.1, opacity: .5 });
    addSmoke(W, V(-5.5, 2.4, 9.5), 4, .22, 0x9a90c0);
    W.cams = [
      { p0: [0, 6.4, 18.5], l0: [0, 2.6, 0], f0: 62, p1: [0, 5.0, 14.5], l1: [0, 2.6, 0], f1: 58 },
      { p0: [-5, 1.3, 12.5], l0: [0, 1.8, 4], f0: 60, p1: [3, 1.4, 11], l1: [0, 1.9, 4], f1: 58 },
      { p0: [1.8, 2.2, 6.8], l0: [1.1, 1.9, 2.3], f0: 42, p1: [1.4, 2.0, 5.4], l1: [1.1, 1.9, 2.3], f1: 30 },
      { p0: [0, 1.6, 15], l0: [0, 3.2, 0], f0: 62, p1: [0, 9, 17], l1: [0, 2, 0], f1: 62 },
    ];
    finish(W);
  },

  // ------------------------------------------------ 2: setup
  2: async () => {
    reseed(21);
    const W = createWorld({
      fog: '#f2b46a', fogNear: 25, fogFar: 150, skyTop: '#e8793a', skyMid: '#ffbe6a', skyBot: '#ffe0a0', hemiSky: '#ffd8a0', hemiGround: '#a06a3c', hemiI: 1.0,
      dirColor: '#ffc27a', dirI: 3.0, dirPos: [-26, 12, 8], groundA: '#d9a066', groundB: '#c88a50', rockColor: '#a06a48', mesa: ['#c06a4a', '#d8905a', '#e8b070'],
      sun: { pos: [-40, 26, -300], size: 90, glow: 0xffa040 }, cam: [0, 1.9, 13], look: [0, 2.3, -5], fov: 56, charTint: 0xffe6c0, road: 5, roadColor: '#e8c08a', exposure: 1.0, seed: 21,
    });
    scatter(W, { rocks: 60, cacti: 10, bushes: 30, clear: 12, avoid: [[0, 0, 12]] });
    const cols = ['#c58f60', '#d6a070', '#b98258', '#caa070'];
    const zs = [3, -4, -11, -18, -25];
    zs.forEach((z, k) => {
      const hl = makeHut(W, { w: 5.5, h: 3.2 + (k % 3) * .6, d: 5, color: cols[k % 4], windowGlow: false, seed: k + 1 }); hl.position.set(-7.6, 0, z); hl.rotation.y = Math.PI / 2; W.scene.add(hl);
      const hr = makeHut(W, { w: 5.5, h: 3.4 + ((k + 1) % 3) * .5, d: 5, color: cols[(k + 2) % 4], windowGlow: false, seed: k + 9 }); hr.position.set(7.6, 0, z + 1); hr.rotation.y = -Math.PI / 2; W.scene.add(hr);
    });
    const church = makeHut(W, { w: 8, h: 7, d: 6, color: '#e0b88a', windowGlow: false, seed: 4 }); church.position.set(0, 0, -38); W.scene.add(church);
    const tower = makeHut(W, { w: 3, h: 4, d: 3, color: '#e8c498', windowGlow: false, seed: 5 }); tower.position.set(0, 7.4, -38); W.scene.add(tower);
    const sg = makeSign('SALOON', 3.2, .9); sg.position.set(-5.0, 3.9, 3.0); sg.rotation.y = Math.PI / 2 + 0.1; W.scene.add(sg);
    // porch on right
    const porch = new THREE.Mesh(new THREE.BoxGeometry(2.4, .18, 5.6), new THREE.MeshStandardMaterial({ color: '#7a4a22', roughness: 1 })); porch.position.set(4.3, 2.6, 4); porch.castShadow = true; W.scene.add(porch);
    for (const pz of [1.4, 6.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.2, 2.6, .2), new THREE.MeshStandardMaterial({ color: '#5a3a1c', roughness: 1 })); p.position.set(3.2, 1.3, pz); p.castShadow = true; W.scene.add(p); }
    W.scene.add(makeRail(-4.6, 6, 3.6, Math.PI / 2), makeRail(4.2, 8.5, 3.2, Math.PI / 2));
    W.scene.add(makeBarrel(-5, 1.4, 1.1), makeBarrel(-5.3, 2.6, 1), makeBarrel(5.2, -1.5, 1.1), makeCrate(5.0, -2.4, 1, .3), makeCrate(5.2, -2.4, .8, .5));
    W.scene.add(makeWagon(5.2, -8.5, 1.3));
    const tw = [[-3, -14], [2, -20]].map(([x, z]) => addTumbleweed(W, x, z, .6));
    W.extras.push((t) => tw.forEach((m, j) => { m.position.x = -12 + ((t * 2.2 + j * 9) % 24); m.rotation.z = -t * 3 - j; m.rotation.x = t * 0.7; m.position.y = .6 + Math.abs(Math.sin(t * 5 + j)) * .25; }));
    W.extras.push((t) => { sg.rotation.y = Math.PI / 2 + 0.1 + Math.sin(t * 1.6) * 0.07; });
    // mob
    const mob = [[-3.6, -2.8, 0], [-1.8, -4.5, 1], [2.0, -4.0, 2], [3.6, -2.4, 3], [0.2, -6.5, 4], [-4, -7, 5], [4, -7.5, 6], [-2.4, -9.5, 7], [2.8, -10, 8]];
    for (const [x, z, k] of mob) await addChar(W, cowboy(k, { armL: [-155, -430], armR: [155, -430], rifle: null, mouth: 'shout', brows: 'angry' }), x, z, { s: 1.0, flip: k % 2 === 1, shadowDx: .5, anim: path([{ t: 0, x: x * 1.3, z: z - 9 }, { t: 3 + (k % 3) * 0.4, x, z }], 7, .22, { bob: 8, bobAmp: .06 }) });
    await addChar(W, cowboy(2, { hat: '#8a6a3a', mustache: '#c43a1a', shirt: '#7aa0c8', armL: [-170, -440], armR: [170, -440], rifle: null, mouth: 'shout', brows: 'angry', bandana: null }), 0.3, -1.2, { s: 1.12, shadowDx: .5, anim: path([{ t: 0, x: 0.3, z: -8 }, { t: 2.6, x: 0.3, z: -1.2 }], 6, .25, { bob: 8, bobAmp: .06 }) });
    // drunk cowboy and Elfego
    await addChar(W, cowboy(5, { skin: '#e8a080', mouth: 'drunk', brows: 'none', rifle: null, armL: [-90, -150], armR: [-20, -300], bandana: null, hat: '#7a4a2a', tilt: 12, hatTilt: 18 }), 1.05, 6.2, { s: 1.05, flip: true, shadowDx: .5, anim: path([{ t: 0, x: 1.25, z: 2.6 }, { t: 9, x: 1.05, z: 7.2 }], 4.5, .05, { sway: 3.2, swayAmp: .12 }) });
    await addChar(W, { ...ELFEGO, mouth: 'grit', brows: 'angry', armL: [-120, -170], armR: [225, -330] }, -0.75, 7.6, { s: 1.12, shadowDx: .5, anim: path([{ t: 0, x: -0.4, z: 2.8 }, { t: 9, x: -0.75, z: 7.6 }], 5, .07) });
    addDust(W, { n: 600, box: [10, 6, 16], center: [0, 3, 0], color: 0xffd890, size: 0.11, opacity: .6 });
    for (const [x, y, z, sz] of [[-3, .8, 2, 6], [4, .8, -3, 7], [0, .6, -8, 9], [-1, .8, 8, 5]]) addSmoke(W, V(x, y, z), sz, .25, 0xf0c890);
    W.cams = [
      { p0: [0, 1.9, 13.5], l0: [0, 2.3, -5], f0: 56, p1: [0, 1.9, 10.5], l1: [0, 2.3, -4], f1: 52 },
      { p0: [3.8, 1.6, 3], l0: [-0.5, 2.1, -7], f0: 55, p1: [1.8, 1.6, 3], l1: [0, 2.1, -7], f1: 55 },
      { p0: [-2.4, 1.3, 12], l0: [0.2, 1.8, 6], f0: 46, p1: [1.6, 1.4, 11], l1: [0, 1.8, 6.5], f1: 42 },
      { p0: [-5.5, 4.2, 8], l0: [0, 1.8, -4], f0: 58, p1: [-3, 3, 11], l1: [0, 1.8, -2], f1: 56 },
    ];
    finish(W);
  },

  // ------------------------------------------------ 3: escalation
  3: async () => {
    reseed(31);
    const W = createWorld({
      fog: '#3a2a50', fogNear: 14, fogFar: 120, skyTop: '#060a28', skyMid: '#232064', skyBot: '#7a4a7a', hemiSky: '#4a56b0', hemiGround: '#3a2a4a', hemiI: .8,
      dirColor: '#9fb2ff', dirI: 1.3, dirPos: [-14, 22, -10], groundA: '#6a5070', groundB: '#8a6068', rockColor: '#4a3a5a', mesa: ['#3a3070', '#50306a', '#603a70'],
      stars: true, moon: { pos: [-60, 60, -300], size: 80 }, cam: [0, 2.6, 15.5], look: [0, 2.8, 0], fov: 76, charTint: 0xb0a4d8, exposure: 1.1, seed: 31,
    });
    scatter(W, { rocks: 80, cacti: 8, bushes: 30, clear: 12 });
    const hut = makeHut(W, { w: 5.6, h: 3.6, d: 4.6, color: '#c58f60', holes: 90, doorHoles: 26, windowGlow: true, glowI: 5, seed: 6 }); W.scene.add(hut);
    const shooters = [[-3.9, 3.4, 0, false, 1.0], [3.9, 3.0, 4, true, 1.0], [-2.3, 6.2, 1, false, 1.0], [2.5, 6.0, 5, true, 1.0], [-3.6, 8.8, 2, false, 1.05], [3.6, 9.0, 6, true, 1.05], [-1.0, 10.4, 3, false, 1.1], [1.2, 10.8, 7, true, 1.1], [-6.0, 1.5, 8, false, 1.0], [6.0, 1.2, 9, true, 1.0]];
    let si = 0;
    for (const [x, z, k, flip, s] of shooters) {
      const m = await addChar(W, cowboy(k, { mouth: 'grit', brows: 'angry' }), x, z, { s, flip, shadowDx: .4, anim: { type: 'idle', sway: 5, swayAmp: .03 } });
      addShooter(W, { mesh: m, ux: 285, uy: -310, times: fireOf(si), size: 1.05 * s, light: si < 3 ? 1 : 0, dir: flip ? -1 : 1 }); si++;
    }
    W.extras.push((t) => { hut.position.x = (W.activeFlashes > 0 ? Math.sin(t * 90) * 0.012 : 0); });
    addSplinters(W, V(0, 2.2, 3.2), 70, 3.4);
    for (let i = 0; i < 7; i++) addSmoke(W, V(rr(-6, 6), rr(.4, 3), rr(3, 8)), rr(3, 6), .3, 0xcfb89a);
    addDust(W, { n: 700, box: [10, 6, 8], center: [0, 3, 5], color: 0xffcf8a, size: 0.12, opacity: .7 });
    W.cams = [
      { p0: [0, 2.6, 15.5], l0: [0, 2.8, 0], f0: 76, p1: [0, 2.4, 12.5], l1: [0, 2.8, 0], f1: 70 },
      { p0: [-2.2, 1.2, 11], l0: [-3.6, 1.7, 3.4], f0: 48, p1: [-1.6, 1.4, 10], l1: [-3.4, 1.8, 3.4], f1: 46 },
      { p0: [5.5, 2.0, 10], l0: [0.5, 2.0, 3], f0: 55, p1: [3.5, 2.0, 9], l1: [-0.5, 2.0, 3], f1: 52 },
      { p0: [0, 1.8, 8], l0: [-1.2, 1.5, 2.3], f0: 50, p1: [0.6, 2, 7], l1: [-1.2, 1.8, 2.3], f1: 44 },
    ];
    finish(W);
  },

  // ------------------------------------------------ 4: hidden physics (cutaway)
  4: async () => {
    reseed(41);
    const W = createWorld({
      fog: '#2a2a70', fogNear: 18, fogFar: 140, skyTop: '#060a2c', skyMid: '#1f2a74', skyBot: '#5a4a90', hemiSky: '#6a78e0', hemiGround: '#3a2a5a', hemiI: 1.2,
      dirColor: '#c0ccff', dirI: 1.8, dirPos: [-10, 18, 16], groundA: '#7a5a58', groundB: '#946a5e', rockColor: '#4a4468', mesa: ['#3a3a7a', '#4a3a80', '#5a4a8a'],
      stars: true, moon: { pos: [50, 70, -300], size: 80 }, cam: [0, 3.6, 13.5], look: [0.3, 3.1, 0], fov: 62, charTint: 0xb0b8f0, exposure: 1.15, seed: 41,
    });
    scatter(W, { rocks: 50, cacti: 6, bushes: 20, clear: 9 });
    // cut-away wall
    const WW = 1.8, HH = 6, DD = 3.2, pw = 540, ph = 1800;
    const c = _canvas(pw, ph), x = c.getContext('2d');
    let g = x.createLinearGradient(0, 0, pw, 0); g.addColorStop(0, '#8a5a34'); g.addColorStop(1, '#a8703c'); x.fillStyle = g; x.fillRect(0, 0, pw, ph);
    for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${rnd() > .5 ? '60,30,10' : '230,190,130'},${rr(.05, .22)})`; x.beginPath(); x.ellipse(rr(0, pw), rr(0, ph), rr(3, 14), rr(2, 9), rr(0, 3), 0, 6.3); x.fill(); }
    for (let i = 0; i < 160; i++) { x.strokeStyle = 'rgba(230,190,90,.75)'; x.lineWidth = rr(2, 4); x.beginPath(); const px = rr(0, pw), py = rr(0, ph); x.moveTo(px, py); x.lineTo(px + rr(-30, 30), py + rr(-10, 10)); x.stroke(); }
    for (let i = 0; i < 80; i++) { x.fillStyle = rnd() > .5 ? '#6a4a34' : '#b08a5c'; x.strokeStyle = '#2a1608'; x.lineWidth = 3; x.beginPath(); x.ellipse(rr(10, pw - 10), rr(10, ph - 10), rr(6, 18), rr(5, 12), rr(0, 3), 0, 6.3); x.fill(); x.stroke(); }
    // bullet path with compressed-dirt halo
    const by = (HH - 3.4) / HH * ph, bx = pw * 0.56;
    g = x.createRadialGradient(bx, by, 4, bx, by, 150); g.addColorStop(0, 'rgba(255,190,80,.85)'); g.addColorStop(1, 'rgba(255,190,80,0)'); x.fillStyle = g; x.fillRect(0, 0, pw, ph);
    x.strokeStyle = 'rgba(255,210,120,.55)'; x.lineWidth = 34; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, by); x.lineTo(bx, by); x.stroke();
    x.strokeStyle = '#2a1608'; x.lineWidth = 6;
    for (let k = 0; k < 8; k++) { const a = -1.2 + k * .34; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + Math.cos(a) * rr(60, 130), by + Math.sin(a) * rr(60, 130)); x.stroke(); }
    x.fillStyle = '#e8a83a'; x.strokeStyle = '#111'; x.lineWidth = 7; x.beginPath(); x.ellipse(bx, by, 30, 20, 0, 0, 6.3); x.fill(); x.stroke();
    x.fillStyle = '#fff2b0'; x.beginPath(); x.arc(bx + 6, by - 5, 6, 0, 6.3); x.fill();
    const faceMat = new THREE.MeshStandardMaterial({ map: ctex(c), roughness: 1 });
    const sideMat = new THREE.MeshStandardMaterial({ map: ctex(_pc('#a06a3c'), [1, 3]), roughness: 1 });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(WW, HH, DD), [sideMat, sideMat, sideMat, sideMat, faceMat, sideMat]);
    wall.position.set(0, HH / 2, 0); wall.castShadow = wall.receiveShadow = true; W.scene.add(wall);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(WW + .3, .4, DD + .3), new THREE.MeshStandardMaterial({ map: ctex(_pc('#d3a272'), [1, 1]), roughness: 1 })); cap.position.set(0, HH + .15, 0); cap.castShadow = true; W.scene.add(cap);
    // interior floor (right) and outside ground marks
    const floor = new THREE.Mesh(new THREE.BoxGeometry(8, .12, 4.4), new THREE.MeshStandardMaterial({ color: '#8a5a34', roughness: 1 })); floor.position.set(5.1, .06, 0); floor.receiveShadow = true; W.scene.add(floor);
    // mesh glow where the bullet stopped
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffa83a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); gl.position.set(-WW / 2 + bx / pw * WW, HH - 3.4, DD / 2 + .05); gl.scale.setScalar(2.4); W.scene.add(gl);
    // Elfego lying inside
    await addChar(W, { ...ELFEGO, mouth: 'smile', brows: 'calm', armL: [-110, -170], armR: [110, -170] }, 2.9, 1.2, { s: 1.0, rotZ: Math.PI / 2 * 0.98, lift: -0.1, shadowW: 1.6, shadowDx: 0 });
    // shooters outside
    const shooters = [[-2.6, 0.6, 0], [-4.0, 1.3, 1], [-3.2, -0.8, 2], [-5.2, 0.2, 3]];
    const dots = []; let si = 0;
    for (const [x2, z, k] of shooters) {
      const m = await addChar(W, cowboy(k, { mouth: 'grit', brows: 'angry', rifle: [45, -215, 285, -330], armL: [140, -270], armR: [95, -235] }), x2, z, { s: 1.0, shadowDx: .4, anim: { type: 'idle', sway: 4, swayAmp: .02 } });
      const times = fireOf(si);
      addShooter(W, { mesh: m, ux: 285, uy: -330, times, size: 1.0, light: si < 2 ? 1 : 0, dir: 1 });
      const tip0 = charPoint(m, 285, -330);
      times.forEach((tk, j) => {
        const P = V(-WW / 2 - 0.02, 2.0 + ((si * 5 + j * 3) % 7) * 0.45, Math.max(-1.3, Math.min(1.3, z)));
        const bullet = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffe08a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); bullet.visible = false; W.scene.add(bullet);
        const imp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffb040, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); imp.visible = false; W.scene.add(imp);
        const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex(), color: 0xd8b890, transparent: true, opacity: 0, depthWrite: false })); puff.visible = false; W.scene.add(puff);
        W.extras.push((t) => {
          const u = (t - tk) / 0.38; bullet.visible = u >= 0 && u <= 1;
          if (bullet.visible) { bullet.position.lerpVectors(tip0, P, u); bullet.scale.set(0.5, 0.5, 1); }
          const a2 = t - (tk + 0.38); imp.visible = a2 >= 0 && a2 < 0.2; if (imp.visible) { imp.position.copy(P); imp.scale.setScalar(1.3 + a2 * 6); }
          puff.visible = a2 >= 0 && a2 < 1.5; if (puff.visible) { puff.position.set(P.x - a2 * 0.3, P.y + a2 * 0.5, P.z + 0.3); puff.scale.setScalar(0.6 + a2 * 1.6); puff.material.opacity = 0.45 * (1 - a2 / 1.5); }
        });
      });
      // dotted red aim lines passing high above Elfego (shots that miss)
      if (k < 2) {
        const end = V(9.5, 5.4 + rr(-.2, .6), z - 1);
        for (let tt = 0; tt <= 1; tt += .045) {
          const p = tip0.clone().lerp(end, tt); p.y += Math.sin(tt * Math.PI) * .6;
          const d = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff4a4a, fog: false })); d.position.copy(p); W.scene.add(d); dots.push(d);
        }
      }
      si++;
    }
    W.extras.push((t) => { dots.forEach((d, i) => { d.visible = ((i + Math.floor(t * 9)) % 3) !== 0; }); gl.scale.setScalar(2.4 + Math.sin(t * 4) * 0.25); });
    // inside: little hut interior hint (back wall) for depth
    const hut = makeHut(W, { w: 6, h: 3.6, d: 4, color: '#a87a54', windowGlow: true, glowI: 4, seed: 8 }); hut.position.set(7.0, 0, -6.5); hut.rotation.y = -0.2; W.scene.add(hut);
    addDust(W, { n: 400, box: [14, 7, 8], center: [0, 3, 3], color: 0xffb860, size: 0.1, opacity: .5 });
    addSmoke(W, V(-WW / 2 - .2, 3.2, 1.8), 2.6, .35, 0xe6c8a0);
    W.cams = [
      { p0: [0, 3.6, 13.5], l0: [0.3, 3.1, 0], f0: 62, p1: [0, 3.4, 11.5], l1: [0.2, 3.0, 0], f1: 58 },
      { p0: [-1.8, 3.4, 6.5], l0: [-0.2, 3.0, 1.6], f0: 42, p1: [-1.3, 3.0, 4.5], l1: [-0.2, 2.6, 1.6], f1: 34 },
      { p0: [4.2, 1.4, 7.5], l0: [2.9, 0.8, 1.2], f0: 48, p1: [3.4, 1.2, 6], l1: [2.9, 0.8, 1.2], f1: 40 },
      { p0: [-5.5, 2.0, 9], l0: [-3.4, 1.9, 0.5], f0: 52, p1: [-4, 2.2, 8], l1: [-2, 2.0, 0.5], f1: 48 },
    ];
    finish(W);
  },

  // ------------------------------------------------ 5: counterattack at dawn
  5: async () => {
    reseed(51);
    const W = createWorld({
      fog: '#d88a7a', fogNear: 18, fogFar: 130, skyTop: '#3a3f8f', skyMid: '#c0538f', skyBot: '#ffb06a', hemiSky: '#c07ab0', hemiGround: '#8a5a4a', hemiI: .9,
      dirColor: '#ffb36a', dirI: 3.2, dirPos: [-22, 8, -26], groundA: '#c08a5a', groundB: '#a8704a', rockColor: '#8a5a52', mesa: ['#7a4a7a', '#b0587a', '#d8785a'],
      sun: { pos: [-70, 18, -300], size: 80, glow: 0xff8a50 }, cam: [0, 2.6, 10], look: [0, 2.2, 0], fov: 60, charTint: 0xffd0b0, exposure: 1.05, seed: 51,
    });
    scatter(W, { rocks: 80, cacti: 10, bushes: 30, clear: 10 });
    const hut = makeHut(W, { w: 6, h: 3.6, d: 4.5, color: '#c58f60', holes: 70, doorHoles: 20, windowGlow: false, seed: 5 }); hut.position.set(1.5, 0, -13); W.scene.add(hut);
    // foreground mud wall with a hole
    const wmat = new THREE.MeshStandardMaterial({ map: ctex(_pc('#a8703c'), [3, 1]), roughness: 1, bumpMap: ctex(_pc('#a8703c'), [3, 1]), bumpScale: 1.4 });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(9, 1.0, 1), wmat); wall.position.set(0, .5, 3.3); wall.castShadow = wall.receiveShadow = true; W.scene.add(wall);
    const capw = new THREE.Mesh(new THREE.BoxGeometry(9.3, .25, 1.3), new THREE.MeshStandardMaterial({ map: ctex(_pc('#d3a272'), [3, 1]), roughness: 1 })); capw.position.set(0, 1.12, 3.3); capw.castShadow = true; W.scene.add(capw);
    const holeM = new THREE.Mesh(new THREE.CircleGeometry(.22, 20), new THREE.MeshBasicMaterial({ color: 0x120904 })); holeM.position.set(1.1, .55, 3.81); W.scene.add(holeM);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(.09, .09, .9), new THREE.MeshStandardMaterial({ color: '#555', roughness: .5, metalness: .6 })); barrel.position.set(1.2, .58, 4.25); barrel.rotation.y = -.35; W.scene.add(barrel);
    // Elfego behind wall
    const elf = await addChar(W, { ...ELFEGO, mouth: 'grit', brows: 'angry', armL: [-60, -230], armR: [130, -190], eyeShift: 10, sweat: true }, 0.1, 2.5, { s: 1.55, shadowDx: .9, shadowDz: .2, anim: { type: 'idle', bob: 3, bobAmp: .03 } });
    addShooter(W, { mesh: elf, tipFn: () => V(1.6, .62, 4.8), times: fireOf(0), size: 1.3, light: 1, dir: 1 });
    // tired cowboys around barrels & wagon in the background
    const bg = [[-5, -3, 0, false], [-3.2, -5.5, 1, false], [4.2, -4, 2, true], [6, -6.5, 3, true], [-7, -7, 4, false], [2, -8, 5, true], [-1.2, -7.4, 6, false], [8, -2.2, 7, true]];
    for (const [x, z, k, flip] of bg) await addChar(W, cowboy(k, { mouth: 'tired', brows: 'worry', rifle: null, armL: [-110, -160], armR: [110, -160], sweat: k % 2 === 0, tilt: k % 2 ? 6 : -6 }), x, z, { s: 1.0, flip, shadowDx: 1, shadowDz: .3, anim: k === 0 ? path([{ t: 0, x: -5, z: -3 }, { t: 3, x: -4.2, z: 1.6 }, { t: 4.6, x: -4.2, z: 1.6 }, { t: 6.2, x: -6, z: -4 }], 6, .12) : k === 2 ? path([{ t: 1, x: 4.2, z: -4 }, { t: 4.2, x: 3.4, z: 0.6 }, { t: 5.4, x: 3.4, z: 0.6 }, { t: 7, x: 5.4, z: -5 }], 6, .12) : { type: 'idle', bob: 2 + k * 0.3, bobAmp: .03 } });
    W.scene.add(makeBarrel(-5.8, -2.2, 1.2), makeBarrel(-3.9, -3.6, 1), makeBarrel(5.2, -3, 1.1), makeCrate(3.6, -3.4, 1.1, .4), makeWagon(-2, -11, .3), makeCrate(-8, -3, 1.2, .6));
    for (const [x, z] of [[-9, 0], [9, 1]]) addTorch(W, x, z, 3);
    addSplinters(W, V(1.4, 1.5, 3), 24, 1.6);
    for (let i = 0; i < 6; i++) addSmoke(W, V(rr(-7, 7), rr(.4, 2), rr(-6, 4)), rr(3, 6), .22, 0xf0c8a0);
    addDust(W, { n: 600, box: [12, 6, 14], center: [0, 3, 0], color: 0xffc890, size: 0.1, opacity: .65 });
    W.cams = [
      { p0: [0, 2.6, 10], l0: [0, 2.2, 0], f0: 60, p1: [0.4, 2.4, 8.2], l1: [0.2, 2.1, 0], f1: 54 },
      { p0: [0.6, 2.0, 6.6], l0: [0.1, 1.9, 2.5], f0: 42, p1: [0.2, 1.9, 5.4], l1: [0.1, 1.9, 2.5], f1: 34 },
      { p0: [3.4, 1.0, 7.8], l0: [1.3, 0.6, 4], f0: 42, p1: [2.6, 0.9, 6.6], l1: [1.4, 0.6, 4], f1: 36 },
      { p0: [-3.2, 1.6, 2.5], l0: [1, 1.6, -8], f0: 52, p1: [-1.5, 1.7, 3], l1: [1.5, 1.6, -8], f1: 50 },
    ];
    finish(W);
  },

  // ------------------------------------------------ 6: twist / outro
  6: async () => {
    reseed(61);
    const W = createWorld({
      fog: '#f0a070', fogNear: 20, fogFar: 150, skyTop: '#4a4a9a', skyMid: '#e0709a', skyBot: '#ffc87a', hemiSky: '#e8a0b0', hemiGround: '#a06a48', hemiI: 1.0,
      dirColor: '#ffc88a', dirI: 3.0, dirPos: [-16, 11, 24], groundA: '#d09860', groundB: '#b07a4a', rockColor: '#9a6a52', mesa: ['#8a4a7a', '#c0587a', '#e8885a'],
      sun: { pos: [-16, 24, -300], size: 120, glow: 0xff9a50 }, cam: [0, 2.8, 11.5], look: [0, 2.7, 0], fov: 62, charTint: 0xffe0c0, exposure: 1.05, seed: 61,
    });
    scatter(W, { rocks: 80, cacti: 12, bushes: 30, clear: 10 });
    const hut = makeHut(W, { w: 6, h: 3.8, d: 5, color: '#c58f60', holes: 110, doorOpen: true, windowGlow: false, seed: 7 }); W.scene.add(hut);
    // god rays
    const rays = [];
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial('rgba(255,220,150,0.55)', 'rgba(255,220,150,0)'), color: 0xffd090, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .35, fog: false }));
      s.position.set(-16 + i * 1.2, 24 - i * 2.4, -280); s.scale.set(26, 160, 1); s.material.rotation = -0.8 + i * 0.16; W.scene.add(s); rays.push(s);
    }
    W.extras.push((t) => rays.forEach((s, i) => { s.material.opacity = .3 + .12 * Math.sin(t * 1.5 + i); }));
    // Elfego stepping out, hands up
    await addChar(W, { ...ELFEGO, mouth: 'smile', brows: 'calm', armL: [-125, -520], armR: [125, -520] }, 0.2, 5.8, { s: 1.5, shadowDx: .9, shadowDz: .1, anim: path([{ t: 0, x: -1.3, z: 2.8 }, { t: 3.6, x: 0.2, z: 5.8 }], 6, .1) });
    // dropped rifles pile
    const rm = new THREE.MeshStandardMaterial({ color: '#5a3a1c', roughness: 1 }), rmm = new THREE.MeshStandardMaterial({ color: '#555', metalness: .6, roughness: .5 });
    for (let i = 0; i < 9; i++) {
      const gr = new THREE.Group(); const st = new THREE.Mesh(new THREE.BoxGeometry(.7, .08, .1), rm); st.position.x = -.35; const br = new THREE.Mesh(new THREE.BoxGeometry(.8, .05, .05), rmm); br.position.x = .4; gr.add(st, br);
      gr.position.set(rr(-3.2, 3.2), .06 + (i % 3) * .06, rr(7.6, 9.4)); gr.rotation.set(0, rr(0, 6.3), rr(-.2, .2)); gr.children.forEach((c2) => c2.castShadow = true); W.scene.add(gr);
    }
    for (const [x, y, z] of [[-2.5, .3, 8.6], [1.8, .35, 8.8]]) { const hat = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, .22, 14), new THREE.MeshStandardMaterial({ color: '#3a2a22', roughness: 1 })); hat.position.set(x, y, z); hat.castShadow = true; W.scene.add(hat); }
    // defeated cowboys walking away + onlookers
    const crowd = [[-7.5, 1.2, 0, false], [-9.5, 4, 1, false], [7.8, 2, 2, true], [9.6, -1, 3, true], [-6, -5, 4, false], [6.5, -6, 5, true], [-11, -2, 6, false], [11, 4, 7, true]];
    for (const [x, z, k, flip] of crowd) await addChar(W, cowboy(k, { mouth: 'tired', brows: 'worry', rifle: null, armL: [-110, -160], armR: [110, -160], tilt: k % 2 ? 5 : -5 }), x, z, { s: 1.0, flip, shadowDx: 1, shadowDz: .2, anim: path([{ t: 0, x, z }, { t: 14, x: x * 1.25, z: z - 1.5 }], 4, .05, { sway: 2.5, swayAmp: .03 }) });
    W.scene.add(makeBarrel(-3.6, 4, 1.1), makeBarrel(3.8, 4.2, 1), makeCrate(-4.4, 3.2, 1, .4));
    for (let i = 0; i < 8; i++) addSmoke(W, V(rr(-8, 8), rr(.4, 2.6), rr(-3, 6)), rr(3, 6), .25, 0xffe0b8);
    addDust(W, { n: 700, box: [12, 6, 14], center: [0, 3, 0], color: 0xffe0a0, size: 0.1, opacity: .7 });
    W.cams = [
      { p0: [0, 2.8, 11.5], l0: [0, 2.7, 0], f0: 62, p1: [0, 2.6, 9], l1: [0, 2.6, 2], f1: 56 },
      { p0: [0.4, 0.6, 9.8], l0: [0.2, 1.3, 4.5], f0: 60, p1: [0.6, 0.7, 8.4], l1: [0.2, 1.5, 5], f1: 54 },
      { p0: [-5.8, 2.4, 10], l0: [0.2, 2.3, 5.8], f0: 46, p1: [5.8, 2.4, 10], l1: [0.2, 2.3, 5.8], f1: 46 },
      { p0: [0, 1.2, 13], l0: [0, 3.2, 0], f0: 62, p1: [0, 7.0, 15], l1: [0, 3, 0], f1: 62 },
    ];
    finish(W);
  },
};

scenes[S]().then(() => { window.frame = (t, cam) => renderFrame(window.W, t, cam); window.cams = window.W.cams; }).catch((e) => { console.error(e); document.title = 'ERR ' + e.message; window.__err = String(e && e.stack || e); });
