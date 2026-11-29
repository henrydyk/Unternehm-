import {
  THREE, createWorld, scatter, makeHut, makeBarrel, makeCrate, makeWagon, makeRail, makeSign, makeCactus,
  addChar, charPoint, addDust, addSmoke, addShooter, addFlame, renderFrame, cowboy, rr, rnd, reseed,
  glowTex, radial, ctex, _canvas, finish, smokeTex,
} from './world.js';

const S = parseInt(new URLSearchParams(location.search).get('s') || '1', 10);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FIRE = (window.FIRE && window.FIRE[S]) || {};
const fireOf = (k, d = []) => (FIRE.shooters && FIRE.shooters[k]) || d;
const path = (keys, f = 6, amp = 0.1, extra = {}) => ({ type: 'path', keys, f, amp, ...extra });
const RIFLE = { rifle: [45, -215, 285, -310], armL: [140, -250], armR: [95, -225] };

// ---- characters
const WYATT = { hat: '#1b1b1b', band: '#555', skin: '#e3a46f', hair: '#c8a060', shirt: '#f4f0e6', vest: '#2a2a2e', neck: '#222', pants: '#2a2a2e', star: true, mustache: '#c8a050', mouth: 'grit', brows: 'angry', hatSize: 1.1, ...RIFLE };
const VIRGIL = { hat: '#3a2a22', band: '#222', skin: '#e3a46f', hair: '#4a3020', shirt: '#d8d2c4', vest: '#3a2f28', neck: '#222', pants: '#3a3a40', star: true, mustache: '#4a3020', mouth: 'grit', brows: 'angry', hatSize: 1.1, ...RIFLE };
const MORGAN = { hat: '#222', band: '#6a4a22', skin: '#efb88a', hair: '#3a2a1a', shirt: '#f4f0e6', vest: '#4a3a2a', neck: '#6a2a2a', pants: '#3a3a40', star: true, mustache: '#3a2a1a', mouth: 'grit', brows: 'angry', hatSize: 1.08, ...RIFLE };
const DOC = { hat: '#8a8a90', band: '#333', skin: '#efd8c0', hair: '#d9c080', shirt: '#f4f0e6', vest: '#555', neck: '#ddd', pants: '#222', mustache: '#d9c080', mouth: 'grit', brows: 'angry', hatSize: 1.08, ...RIFLE };
const cb = (k, extra = {}) => cowboy(k, { mouth: 'grit', brows: 'angry', ...extra });

function midday(o) {
  return {
    fog: '#ead8b8', fogNear: 26, fogFar: 170, skyTop: '#4a86d8', skyMid: '#9ac4f0', skyBot: '#f2e2c4', hemiSky: '#cfe0ff', hemiGround: '#b08a5a', hemiI: 1.15,
    dirColor: '#fff0d0', dirI: 3.4, dirPos: [14, 24, 16], groundA: '#d8b078', groundB: '#c49858', rockColor: '#a07a5a', mesa: ['#b87a52', '#d09860', '#e0b070'],
    sun: { pos: [60, 130, -300], size: 70, glow: 0xfff0c0 }, charTint: 0xfff4e4, exposure: 1.0, cam: [0, 2, 10], look: [0, 2, 0], fov: 55, ...o,
  };
}
function sunset(o) {
  return {
    fog: '#f0a070', fogNear: 22, fogFar: 160, skyTop: '#4a4a9a', skyMid: '#e0709a', skyBot: '#ffc87a', hemiSky: '#e8a0b0', hemiGround: '#a06a48', hemiI: 1.0,
    dirColor: '#ffc88a', dirI: 3.0, dirPos: [-16, 11, 24], groundA: '#d09860', groundB: '#b07a4a', rockColor: '#9a6a52', mesa: ['#8a4a7a', '#c0587a', '#e8885a'],
    sun: { pos: [-30, 20, -300], size: 110, glow: 0xff9a50 }, charTint: 0xffe0c0, exposure: 1.05, cam: [0, 2, 10], look: [0, 2, 0], fov: 55, ...o,
  };
}
function night(o) {
  return {
    fog: '#1a1a44', fogNear: 14, fogFar: 120, skyTop: '#05061c', skyMid: '#161c5a', skyBot: '#4a3a7a', hemiSky: '#4a5ab0', hemiGround: '#2a2a4a', hemiI: .9,
    dirColor: '#9fb2ff', dirI: 1.4, dirPos: [-14, 22, -10], groundA: '#4a4a6a', groundB: '#5a4a6a', rockColor: '#3a3a5a', mesa: ['#2a2a6a', '#3a2a6a', '#4a2a6a'],
    stars: true, moon: { pos: [40, 80, -300], size: 80 }, charTint: 0xb0b4e8, exposure: 1.1, cam: [0, 2, 10], look: [0, 2, 0], fov: 55, ...o,
  };
}
// town buildings with signs
function building(W, x, z, ry, w, h, d, color, text, seed) {
  const b = makeHut(W, { w, h, d, color, windowGlow: false, seed }); b.position.set(x, 0, z); b.rotation.y = ry; W.scene.add(b);
  const s = makeSign(text, Math.min(w - 0.6, 5), 0.9); s.position.set(x + Math.sin(ry) * (d / 2 + 0.15), h + 0.75, z + Math.cos(ry) * (d / 2 + 0.15)); s.rotation.y = ry; W.scene.add(s); return b;
}
function stopwatch(W, t0, t1) {
  if (!t1) return;
  const c = _canvas(512, 256), x = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false, fog: false })); m.renderOrder = 998; m.visible = false;
  W.scene.add(W.camera); W.camera.add(m); m.position.set(0, 0.36, -1.4);
  W.extras.push((t) => {
    const u = (t - t0) / (t1 - t0); m.visible = u >= 0 && u <= 1.15; if (!m.visible) return;
    const v = Math.min(30, 30 * u); x.clearRect(0, 0, 512, 256); x.font = 'bold 170px Inter, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const label = '0:' + String(Math.floor(v)).padStart(2, '0'); x.lineWidth = 22; x.strokeStyle = '#000'; x.strokeText(label, 256, 120); x.fillStyle = v >= 29.5 ? '#ff3a2a' : '#ffd21f'; x.fillText(label, 256, 120); tex.needsUpdate = true;
  });
}

const scenes = {
  // ---------------------------------------------------- 1: hook (O.K. Corral sign vs. the real lot)
  1: async () => {
    reseed(201);
    const W = createWorld(midday({ flat: 90, seed: 41 }));
    scatter(W, { rocks: 50, cacti: 12, bushes: 24, clear: 4, avoid: [[-40, 0, 16], [40, 0, 16]] });
    // set A (x=0): lawmen walking toward camera
    for (const x of [-30]) { }
    building(W, -9, -14, Math.PI / 2, 8, 4.2, 6, '#c8a070', 'HOTEL', 71); building(W, 9, -14, -Math.PI / 2, 8, 4.6, 6, '#d6b080', 'SALOON', 72);
    const walkers = [[WYATT, -0.2], [VIRGIL, -1.6], [MORGAN, 1.2], [DOC, 2.6]];
    let i = 0; for (const [o, x] of walkers) { await addChar(W, o, x, 6, { s: 1.12, anim: path([{ t: 0, x: x * 0.7, z: -18 + (i % 2) * 1.2 }, { t: 3.2, x, z: 1.5 + (i % 2) * 0.8 }], 5, .08), shadowDx: .6 }); i++; }
    // set B (x=-40): the famous O.K. CORRAL sign
    const corral = makeHut(W, { w: 9, h: 4.6, d: 6, color: '#b88a5a', windowGlow: false, seed: 73 }); corral.position.set(-40, 0, -6); W.scene.add(corral);
    const sg = makeSign('O.K. CORRAL', 6.6, 1.3); sg.position.set(-40, 5.9, -2.9); W.scene.add(sg);
    W.scene.add(makeRail(-44, -1, 3.6, 0), makeBarrel(-37, -1.4, 1.1), makeCrate(-36, -1, 1, .3));
    // set C (x=+40): the real lot beside Fly's studio
    const fly = makeHut(W, { w: 6, h: 4.2, d: 5, color: '#d6c0a0', windowGlow: false, seed: 74 }); fly.position.set(32, 0, -4); fly.rotation.y = Math.PI / 2; W.scene.add(fly);
    const fs = makeSign("FLY'S PHOTO", 4.6, 1.0); fs.position.set(33.2, 5.2, -4); fs.rotation.y = Math.PI / 2; W.scene.add(fs);
    const wall = makeHut(W, { w: 6, h: 3.8, d: 5, color: '#c8a070', windowGlow: false, seed: 75 }); wall.position.set(48, 0, -4); wall.rotation.y = -Math.PI / 2; W.scene.add(wall);
    for (const [k, x, z, f] of [[0, 38.4, 1.4, false], [1, 40, 0.8, false], [2, 41.6, 1.4, true], [3, 43.0, 0.9, true]]) await addChar(W, cb(k, RIFLE), x, z, { s: 1.0, flip: f, anim: { type: 'idle', sway: 4, swayAmp: .03 } });
    for (const [k, x, z, f] of [[4, 38.8, -9, false], [5, 40.6, -9.5, false], [6, 42.6, -9, true]]) await addChar(W, cb(k, RIFLE), x, z, { s: 1.0, flip: f, anim: { type: 'idle', sway: 4, swayAmp: .03 } });
    // X over the corral sign flash (the "not here" beat)
    const xm = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.2), new THREE.MeshBasicMaterial({ map: (() => { const c = _canvas(512, 160), g = c.getContext('2d'); g.strokeStyle = '#ff2a2a'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(40, 20); g.lineTo(472, 140); g.moveTo(472, 20); g.lineTo(40, 140); g.stroke(); return ctex(c); })(), transparent: true, depthTest: false, toneMapped: false })); xm.position.set(-40, 5.9, -2.7); xm.renderOrder = 5; xm.visible = false; W.scene.add(xm);
    W.extras.push((t) => { xm.visible = t >= (FIRE.xAt ?? 99); });
    stopwatch(W, FIRE.counter ? FIRE.counter[0] : 0, FIRE.counter ? FIRE.counter[1] : 0);
    for (const cx of [0, -40, 40]) addDust(W, { n: 260, box: [10, 5, 8], center: [cx, 2.4, 2], color: 0xd8b888, size: 0.1, opacity: .3 });
    const tw = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.45, 1), new THREE.MeshStandardMaterial({ color: '#a8824a', wireframe: true, roughness: 1 })); W.scene.add(m); return m; });
    W.extras.push((t) => tw.forEach((m, i) => { m.position.set(-12 + ((t * 3.4 + i * 8) % 26), .45 + Math.abs(Math.sin(t * 5 + i)) * .3, 5 + i * 1.3); m.rotation.z = -t * 4; }));
    W.cams = [
      { p0: [0, 0.8, 9], l0: [0, 2.0, 0], f0: 58, p1: [0, 1.0, 5.2], l1: [0, 2.0, 0], f1: 48 },
      { p0: [0.4, 1.7, 7.5], l0: [0.4, 2.2, 0], f0: 50, p1: [0.4, 1.7, 5.5], l1: [0.4, 2.1, 0], f1: 42 },
      { p0: [-40, 2.4, 9], l0: [-40, 3.4, -3], f0: 54, p1: [-40, 2.6, 7], l1: [-40, 3.8, -3], f1: 46 },
      { p0: [40, 1.7, 9], l0: [40, 2.2, -2], f0: 54, p1: [40.2, 1.7, 6.8], l1: [40, 2.1, -2], f1: 46 },
      { p0: [40, 1.5, 4.5], l0: [40.2, 1.9, -3], f0: 50, p1: [40.4, 1.5, 3.2], l1: [40.2, 1.9, -3], f1: 40 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 2: Tombstone street, the walk
  2: async () => {
    reseed(211);
    const W = createWorld(midday({ flat: 60, seed: 43, road: 6, roadColor: '#e8c890' }));
    scatter(W, { rocks: 40, cacti: 8, bushes: 16, clear: 14 });
    const names = ['HOTEL', 'SALOON', 'BANK', 'STORE', 'LIVERY'], cols = ['#c8a070', '#d6b080', '#b8926a', '#d0b890', '#c0a078'];
    [3, -4, -11, -18, -25].forEach((z, k) => { building(W, -7.6, z, Math.PI / 2, 6.5, 4 + (k % 3) * .6, 6, cols[k % 5], names[k % 5], k + 80); building(W, 7.6, z + 1, -Math.PI / 2, 6.5, 4.2 + ((k + 1) % 3) * .5, 6, cols[(k + 2) % 5], names[(k + 2) % 5], k + 90); });
    W.scene.add(makeBarrel(-5, 0, 1.1), makeCrate(5, -1.6, 1, .3), makeRail(-5, 6, 3.4, Math.PI / 2), makeRail(5, 8, 3.2, Math.PI / 2), makeWagon(5.4, -8, 1.3));
    let i = 0; const walk = [[WYATT, -0.4, 0], [VIRGIL, -1.9, 0.9], [MORGAN, 1.1, 0.4], [DOC, 2.5, 1.2]];
    for (const [o, x, dz] of walk) { await addChar(W, o, x, 6, { s: 1.12, shadowDx: .6, anim: path([{ t: 0, x: x * 0.6, z: -26 - dz }, { t: 7.2, x, z: 3.5 - dz }], 4.8, .07) }); i++; }
    for (const [x, z, k] of [[-5, 1.5, 0], [4.8, 3, 1], [-4.4, -5, 2], [5, -4.5, 3], [-5.6, -10, 4]]) await addChar(W, cowboy(k, { rifle: null, mouth: 'worry', brows: 'worry', armL: [-110, -160], armR: [110, -160] }), x, z, { s: 1.0, flip: x > 0, anim: { type: 'idle', sway: 2, swayAmp: .03 } });
    const tw = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 1), new THREE.MeshStandardMaterial({ color: '#a8824a', wireframe: true })); W.scene.add(m); return m; });
    W.extras.push((t) => tw.forEach((m, i) => { m.position.set(-6 + ((t * 2.5 + i * 7) % 14), .5 + Math.abs(Math.sin(t * 5 + i)) * .3, -8 + i * 6); m.rotation.z = -t * 3; }));
    addDust(W, { n: 600, box: [10, 6, 16], center: [0, 3, -4], color: 0xd8b888, size: 0.11, opacity: .3 });
    W.cams = [
      { p0: [0, 1.5, 11], l0: [0, 2.0, -8], f0: 56, p1: [0, 1.5, 9], l1: [0, 2.0, -7], f1: 50 },
      { p0: [3.5, 0.9, 6], l0: [-0.5, 1.7, -4], f0: 52, p1: [2.6, 1.0, 4.6], l1: [-0.5, 1.7, -2], f1: 46 },
      { p0: [-3, 2.8, 9], l0: [0, 1.8, -6], f0: 56, p1: [-2, 2.2, 7], l1: [0, 1.8, -3], f1: 50 },
      { p0: [0.6, 1.8, 5.8], l0: [0, 2.0, 1], f0: 42, p1: [0.4, 1.8, 4.6], l1: [0, 2.0, 1], f1: 34 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 3: the narrow lot (standoff)
  3: async () => { await lot(false); },
  // ---------------------------------------------------- 4: the 30 seconds
  4: async () => { await lot(true); },

  // ---------------------------------------------------- 5: judge, revenge, Morgan shot
  5: async () => {
    reseed(231);
    const W = createWorld(night({ flat: 90, seed: 47 }));
    scatter(W, { rocks: 40, cacti: 8, bushes: 16, clear: 4, avoid: [[-40, 0, 12], [0, 0, 16], [40, 0, 12]] });
    // set A (x=-40): courtroom
    const room = new THREE.Group(); room.position.set(-40, 0, 0);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(10, .1, 8), new THREE.MeshStandardMaterial({ color: '#6a4a2a', roughness: 1 })); floor.position.y = .05; floor.receiveShadow = true; room.add(floor);
    const back = new THREE.Mesh(new THREE.BoxGeometry(10, 5, .3), new THREE.MeshStandardMaterial({ map: ctex((() => { const c = _canvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#7a5a36'; g.fillRect(0, 0, 256, 256); for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#6a4c2c' : '#86643c'; g.fillRect(k * 32, 0, 30, 256); } return c; })()), roughness: 1 })); back.position.set(0, 2.5, -3.6); room.add(back);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 1.2), new THREE.MeshStandardMaterial({ color: '#4a2f16', roughness: 1 })); bench.position.set(0, .6, -2); bench.castShadow = true; room.add(bench);
    const lamp = new THREE.PointLight(0xffc070, 12, 14, 1.5); lamp.position.set(0, 3.8, 1); room.add(lamp);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2), new THREE.MeshBasicMaterial({ color: 0x2a3a7a })); win.position.set(-3.4, 2.6, -3.4); room.add(win);
    W.scene.add(room);
    await addChar(W, { hat: '#1b1b1b', band: '#444', skin: '#e3b08a', hair: '#ddd', beard: '#eee', shirt: '#f4f0e6', vest: '#1b1b1b', neck: '#111', mouth: 'calm', brows: 'angry', hatSize: 1.05 }, -40, -1.6, { s: 1.3, lift: 0.45, anim: { type: 'idle', sway: 1.4, swayAmp: .02 } });
    for (const [x, k] of [[-42.4, 0], [-37.8, 1]]) await addChar(W, { ...WYATT, rifle: null, armL: [-110, -160], armR: [110, -160], mouth: 'calm', brows: 'calm', hat: k ? '#222' : '#1b1b1b' }, x, 1.8, { s: 1.0, flip: x > -40, anim: { type: 'idle', sway: 2, swayAmp: .02 } });
    // set B (x=0): dark alley with the cowboys scheming
    building(W, -5.5, -4, Math.PI / 2, 8, 4.6, 5, '#7a6a5a', '', 101); building(W, 5.5, -4, -Math.PI / 2, 8, 4.2, 5, '#8a7a6a', '', 102);
    for (const [k, x, z, f] of [[0, -1.2, 2.5, false], [1, 0.4, 1.4, false], [2, 1.9, 2.8, true]]) await addChar(W, cb(k, { bandana: '#222', rifle: null, armL: [-110, -160], armR: [110, -160] }), x, z, { s: 1.0, flip: f, tint: new THREE.Color(0x6068a8), anim: { type: 'idle', sway: 3, swayAmp: .03 } });
    const lamp2 = new THREE.PointLight(0xff9a50, 6, 10, 1.6); lamp2.position.set(0, 2.6, 4); W.scene.add(lamp2);
    // set C (x=40): saloon with Morgan at the glass door
    const salon = makeHut(W, { w: 8, h: 4.4, d: 6, color: '#a88a64', windowGlow: true, glowI: 9, seed: 103 }); salon.position.set(40, 0, -6); W.scene.add(salon);
    const ss = makeSign("CAMPBELL & HATCH", 7, 1.0); ss.position.set(40, 5.4, -2.8); W.scene.add(ss);
    const tAt = FIRE.morgan ?? 6.5;
    const morgan = await addChar(W, { ...MORGAN, rifle: null, mouth: 'calm', brows: 'calm', armL: [-110, -160], armR: [110, -160] }, 40.4, -2.0, { s: 1.05, tint: new THREE.Color(0xffd8a0), anim: { type: 'idle', sway: 2, swayAmp: .02, fallAt: tAt + 0.05, fallDir: 1 } });
    const killer = await addChar(W, cb(5, { bandana: '#222' }), 43.0, 6.5, { s: 1.0, flip: true, tint: new THREE.Color(0x6068a8), anim: { type: 'idle', sway: 3, swayAmp: .02 } });
    addShooter(W, { mesh: killer, ux: 285, uy: -310, times: [tAt], size: 1.4, light: 1, dir: -1, intensity: 9 });
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: .35, fog: false })); gl.position.set(40.4, 1.5, -2.95); W.scene.add(gl);
    W.extras.push((t) => { gl.visible = t < tAt + 0.02 || Math.floor(t * 20) % 2 === 0; });
    addDust(W, { n: 380, box: [10, 5, 8], center: [0, 2.4, 2], color: 0xa0a8ff, size: 0.09, opacity: .5 });
    for (const cx of [-40, 40]) addDust(W, { n: 200, box: [8, 4, 6], center: [cx, 2.4, 2], color: 0xffd090, size: 0.09, opacity: .5 });
    W.cams = [
      { p0: [-40, 2.0, 5.5], l0: [-40, 2.2, -2], f0: 50, p1: [-40, 2.0, 4.4], l1: [-40, 2.2, -2], f1: 40 },
      { p0: [-42, 1.6, 6], l0: [-40, 2.0, -1], f0: 56, p1: [-38.5, 1.6, 6.5], l1: [-40, 2.0, -1], f1: 54 },
      { p0: [0, 1.5, 7], l0: [0, 1.9, 1.5], f0: 52, p1: [0, 1.5, 5.8], l1: [0, 1.9, 1.5], f1: 44 },
      { p0: [41, 1.7, 10], l0: [40.6, 1.8, 1], f0: 52, p1: [41, 1.7, 8.5], l1: [40.6, 1.8, 0], f1: 46 },
      { p0: [40.6, 1.6, 4.5], l0: [40.4, 1.6, -2], f0: 40, p1: [40.5, 1.6, 3.6], l1: [40.4, 1.6, -2], f1: 34 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 6: Wyatt's revenge ride, the name stuck
  6: async () => {
    reseed(241);
    const W = createWorld(sunset({ flat: 80, seed: 51 }));
    scatter(W, { rocks: 60, cacti: 16, bushes: 30, clear: 4, avoid: [[40, 0, 14]] });
    const posse = [[WYATT, 0, 0], [{ ...VIRGIL, mouth: 'grit' }, -1.9, 1.1], [{ ...DOC }, 1.9, 0.9], [{ ...MORGAN, hat: '#4a3a2a' }, 3.6, 2.2], [cb(2, RIFLE), -3.7, 2.4]];
    for (const [o, x, dz] of posse) await addChar(W, { ...o, ...RIFLE }, x, 3, { s: 1.12, shadowDx: .8, anim: path([{ t: 0, x: x * 0.8, z: -30 - dz }, { t: 11, x, z: 2.5 - dz }], 5.2, .1) });
    const corral = makeHut(W, { w: 9, h: 4.6, d: 6, color: '#b88a5a', windowGlow: false, seed: 111 }); corral.position.set(40, 0, -6); W.scene.add(corral);
    const sg = makeSign('O.K. CORRAL', 6.6, 1.3); sg.position.set(40, 5.9, -2.9); W.scene.add(sg);
    W.scene.add(makeBarrel(37, -1.4, 1.1), makeCrate(36, -1, 1, .3), makeRail(44, -1, 3.6, 0));
    const glow = new THREE.PointLight(0xffa860, 8, 18, 1.5); glow.position.set(40, 3, 3); W.scene.add(glow);
    addDust(W, { n: 700, box: [12, 6, 16], center: [0, 3, -6], color: 0xffd090, size: 0.11, opacity: .65 });
    addDust(W, { n: 240, box: [8, 4, 6], center: [40, 2.4, 2], color: 0xffd090, size: 0.09, opacity: .5 });
    W.cams = [
      { p0: [0, 1.4, 9], l0: [0, 2.0, -12], f0: 58, p1: [0, 1.5, 7], l1: [0, 2.0, -8], f1: 52 },
      { p0: [-3.4, 0.9, 5], l0: [0, 1.8, -4], f0: 52, p1: [-2.4, 1.0, 4], l1: [0, 1.8, -2], f1: 46 },
      { p0: [0.4, 1.9, 5.5], l0: [0, 2.0, 0], f0: 38, p1: [0.2, 1.9, 4.4], l1: [0, 2.0, 0], f1: 30 },
      { p0: [40, 2.0, 11], l0: [40, 3.2, -3], f0: 54, p1: [40, 2.8, 8], l1: [40, 4.0, -3], f1: 46 },
    ];
    finish(W);
  },
};

async function lot(fight) {
  reseed(fight ? 222 : 221);
  const W = createWorld(midday({ flat: 60, seed: fight ? 45 : 44, cam: [0, 2, 12] }));
  scatter(W, { rocks: 30, cacti: 6, bushes: 12, clear: 12 });
  const fly = makeHut(W, { w: 9, h: 4.4, d: 6, color: '#d6c0a0', windowGlow: false, seed: 121 }); fly.position.set(-7.2, 0, 0); fly.rotation.y = Math.PI / 2; W.scene.add(fly);
  const fs = makeSign("FLY'S PHOTO", 4.8, 1.0); fs.position.set(-4.0, 5.2, 0); fs.rotation.y = Math.PI / 2; W.scene.add(fs);
  const other = makeHut(W, { w: 9, h: 4.0, d: 6, color: '#c8a070', windowGlow: false, seed: 122 }); other.position.set(7.2, 0, 0); other.rotation.y = -Math.PI / 2; W.scene.add(other);
  const back = makeHut(W, { w: 9, h: 4.4, d: 5, color: '#b8926a', windowGlow: false, seed: 123 }); back.position.set(0, 0, -14); W.scene.add(back);
  W.scene.add(makeBarrel(-3.2, 2.6, 1.1), makeCrate(3.0, -0.6, 1, .3), makeCrate(3.4, -0.6, .8, .5));
  const F = fight ? FIRE : {};
  const fall = F.falls || [];   // local times for the three cowboys falling
  const law = [[WYATT, -1.3, 6.8], [VIRGIL, -0.2, 7.4], [MORGAN, 0.9, 6.7], [DOC, 2.0, 7.2]];
  const cows = [[cb(0, { ...RIFLE }), -1.4, -2.5, 'ike'], [cb(1, { ...RIFLE }), -0.4, -3.2, 'billy'], [cb(2, { ...RIFLE, mustache: '#c43a1a' }), 0.7, -2.6, 'tom'], [cb(3, { ...RIFLE, bandana: '#2f6fb0' }), 1.8, -3.0, 'frank']];
  let si = 0; const lawMeshes = [];
  for (const [o, x, z] of law) {
    const m = await addChar(W, o, x, z, { s: 1.12, shadowDx: .5, anim: { type: 'idle', sway: 5, swayAmp: .03 } }); lawMeshes.push(m);
    if (fight) addShooter(W, { mesh: m, ux: 285, uy: -310, times: fireOf(si), size: 1.1, light: si < 2 ? 1 : 0, dir: 1 }); si++;
  }
  let ci = 0;
  for (const [o, x, z, nm] of cows) {
    let anim = { type: 'idle', sway: 5, swayAmp: .03 };
    if (fight && nm === 'ike') anim = path([{ t: 0, x, z }, { t: 1.0, x, z }, { t: 3.2, x: 5.5, z: -9 }], 9, .2);
    else if (fight) { const fi = nm === 'billy' ? 0 : nm === 'tom' ? 1 : 2; if (F.falls && F.falls[fi] !== undefined) anim = { type: 'idle', sway: 5, swayAmp: .03, fallAt: F.falls[fi], fallDir: nm === 'frank' ? -1 : 1 }; }
    const m = await addChar(W, o, x, z, { s: 1.0, flip: true, shadowDx: .5, anim });
    if (fight) addShooter(W, { mesh: m, ux: 285, uy: -310, times: fireOf(4 + ci), size: 1.0, light: 0, dir: -1 }); ci++;
  }
  if (fight) {
    W.extras.push((t) => { fly.position.x = -7.2 + (W.activeFlashes > 0 ? Math.sin(t * 90) * 0.006 : 0); });
    for (let i = 0; i < 7; i++) addSmoke(W, V(rr(-3, 3), rr(.4, 2.4), rr(-3, 7)), rr(3, 5), .3, 0xe0d0c0);
    addDust(W, { n: 520, box: [4, 5, 10], center: [0, 2.4, 2], color: 0xd8b888, size: 0.1, opacity: .3 });
  } else {
    addDust(W, { n: 420, box: [4, 5, 10], center: [0, 2.4, 2], color: 0xd8b888, size: 0.09, opacity: .3 });
  }
  W.cams = [
    { p0: [0, 1.7, 13.5], l0: [0, 2.0, 0], f0: 56, p1: [0, 1.5, 11], l1: [0, 2.0, 0], f1: 50 },
    { p0: [-3, 1.1, 8.6], l0: [0, 1.7, -2], f0: 52, p1: [-2.4, 1.2, 7.6], l1: [0, 1.7, -2], f1: 46 },
    { p0: [2.6, 1.3, -9], l0: [0, 1.8, 5], f0: 54, p1: [1.6, 1.4, -7], l1: [0, 1.8, 5], f1: 48 },
    { p0: [0.4, 1.7, 2.6], l0: [0.4, 1.8, -4], f0: 44, p1: [0.3, 1.7, 1.2], l1: [0.4, 1.8, -4], f1: 36 },
  ];
  finish(W);
}

scenes[S]().then(() => { window.frame = (t, cam) => renderFrame(window.W, t, cam); window.cams = window.W.cams; }).catch((e) => { console.error(e); window.__err = String(e && e.stack || e); });
