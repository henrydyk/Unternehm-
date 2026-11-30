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
const BOB = { hat: '#1b1b1b', band: '#444', skin: '#e3a46f', hair: '#2a1a10', shirt: '#d8d2c4', vest: '#2a2a2e', neck: '#8a2a2a', pants: '#2a2a2e', mustache: '#2a1a10', mouth: 'grit', brows: 'angry', hatSize: 1.1, ...RIFLE };
const GRAT = { hat: '#3a2a22', band: '#222', skin: '#e3a46f', hair: '#3a2a1a', shirt: '#a8a090', vest: '#4a3a2a', neck: '#222', pants: '#3a3a40', mustache: '#3a2a1a', mouth: 'grit', brows: 'angry', hatSize: 1.12, ...RIFLE };
const EMMETT = { hat: '#6b4a2a', band: '#222', skin: '#efb88a', hair: '#5a3a1a', shirt: '#f4f0e6', vest: '#5a4a3a', neck: '#2f6fb0', pants: '#4a3b30', mouth: 'grit', brows: 'angry', hatSize: 1.05, ...RIFLE };
const BROADWELL = { hat: '#8a8a90', band: '#333', skin: '#e3a46f', hair: '#6a5a3a', shirt: '#d8c8a8', vest: '#3a3a40', neck: '#6a2a2a', pants: '#2a2a2e', mustache: '#6a5a3a', mouth: 'grit', brows: 'angry', hatSize: 1.08, ...RIFLE };
const POWERS = { hat: '#222', band: '#6a4a22', skin: '#d9936a', hair: '#111', shirt: '#9aa6b5', vest: '#2a2a2e', neck: '#222', pants: '#2a2a2e', bandana: '#6a2a2a', mouth: 'grit', brows: 'angry', hatSize: 1.08, ...RIFLE };
const town = (k, extra = {}) => cowboy(k + 8, { mouth: 'grit', brows: 'angry', bandana: null, hat: ['#2a2a2e', '#4a3a2a', '#6a5a4a', '#222'][k % 4], shirt: ['#f4f0e6', '#d8d2c4', '#c9b48a', '#e8e0d0'][k % 4], vest: ['#5a4a3a', '#3a3a40', '#6a5a4a', '#4a3a2a'][k % 4], ...extra });

function dayCfg(o) {
  return {
    fog: '#e8dcc4', fogNear: 26, fogFar: 170, skyTop: '#6a8ac8', skyMid: '#a8c4e8', skyBot: '#f0e4cc', hemiSky: '#d8e4ff', hemiGround: '#a88a62', hemiI: 1.15,
    dirColor: '#fff0d8', dirI: 3.2, dirPos: [-14, 24, 16], groundA: '#cfb080', groundB: '#bd9a68', rockColor: '#a07a5a', mesa: ['#b88a62', '#c89e70', '#d8b484'],
    sun: { pos: [-60, 130, -300], size: 60, glow: 0xfff0c0 }, charTint: 0xfff4e4, exposure: 1.0, cam: [0, 2, 10], look: [0, 2, 0], fov: 55, ...o,
  };
}
function bank(W, x, z, ry, w, h, d, color, text, seed) {
  const b = makeHut(W, { w, h, d, color, windowGlow: false, seed }); b.position.set(x, 0, z); b.rotation.y = ry; W.scene.add(b);
  const s = makeSign(text, Math.min(w - 0.4, 5.6), 0.95); s.position.set(x + Math.sin(ry) * (d / 2 + 0.15), h + 0.8, z + Math.cos(ry) * (d / 2 + 0.15)); s.rotation.y = ry; W.scene.add(s); return b;
}
function overlayText(W, t0, t1, text, color = '#ffd21f', w = 0.8, y = 0.36) {
  if (t1 === undefined || t1 <= t0) return;
  const c = _canvas(512, 160), x = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  x.font = 'bold 120px Inter, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 20; x.strokeStyle = '#000'; x.strokeText(text, 256, 84); x.fillStyle = color; x.fillText(text, 256, 84); tex.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 160 / 512), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false, fog: false })); m.renderOrder = 998; m.visible = false;
  W.scene.add(W.camera); W.camera.add(m); m.position.set(0, y, -1.4);
  W.extras.push((t) => { const u = (t - t0) / (t1 - t0); m.visible = u >= 0 && u <= 1; if (m.visible) m.scale.setScalar(1 + 0.08 * Math.sin(Math.min(1, u * 6) * Math.PI)); });
}
function street(W, names, zs) {
  const cols = ['#a85a44', '#b8704c', '#9a6a52', '#c08a5c', '#a87a5a'];
  zs.forEach((z, k) => { bank(W, -7.6, z, Math.PI / 2, 6.5, 4 + (k % 3) * .6, 6, cols[k % 5], names[k % names.length], k + 150); bank(W, 7.6, z + 1, -Math.PI / 2, 6.5, 4.2 + ((k + 1) % 3) * .5, 6, cols[(k + 2) % 5], names[(k + 2) % names.length], k + 160); });
}

const scenes = {
  // ---------------------------------------------------- 1: hook (five walk in, four fall)
  1: async () => {
    reseed(301);
    const W = createWorld(dayCfg({ flat: 70, seed: 61, road: 6, roadColor: '#e0c690' }));
    scatter(W, { rocks: 40, cacti: 6, bushes: 14, clear: 14 });
    bank(W, -7.6, -8, Math.PI / 2, 7, 4.6, 6.5, '#a85a44', 'CONDON BANK', 171); bank(W, 7.6, -9, -Math.PI / 2, 7, 4.8, 6.5, '#b8704c', 'FIRST NATIONAL', 172);
    street(W, ['STORE', 'HOTEL', 'SALOON', 'LIVERY'], [-16, -23]);
    W.scene.add(makeBarrel(-5, 0, 1.1), makeCrate(5, -1, 1, .3), makeRail(-5, 5, 3.4, Math.PI / 2), makeRail(5, 6, 3.2, Math.PI / 2));
    const crew = [[POWERS, -2.9, 'p', false], [GRAT, -1.45, 'g', false], [EMMETT, 0, 'e', true], [BOB, 1.45, 'b', false], [BROADWELL, 2.9, 'w', false]];
    const falls = FIRE.falls || []; const fallOrder = { p: 0, g: 1, b: 2, w: 3 };
    let si = 0; const tArr = FIRE.arrive ?? 3.0;
    for (const [o, x, id, survivor] of crew) {
      const anim = path([{ t: 0, x: x * 0.7, z: -17 - (si % 2) }, { t: tArr, x, z: 2.2 - (si % 2) * 0.5 }], 8, .13);
      if (!survivor && falls[fallOrder[id]] !== undefined) { anim.fallAt = falls[fallOrder[id]]; anim.fallDir = si % 2 ? -1 : 1; }
      const m = await addChar(W, o, x, 6, { s: 1.12, shadowDx: .6, anim });
      addShooter(W, { mesh: m, ux: 285, uy: -310, times: fireOf(si), size: 1.2, light: si < 2 ? 1 : 0, dir: 1 }); si++;
    }
    for (let i = 0; i < 6; i++) addSmoke(W, V(rr(-3, 3), rr(.4, 2.4), rr(-2, 5)), rr(3, 5), .28, 0xe0d0c0);
    addDust(W, { n: 480, box: [10, 6, 14], center: [0, 3, -4], color: 0xd8b888, size: 0.1, opacity: .3 });
    W.cams = [
      { p0: [0, 0.9, 9], l0: [0, 2.0, 0], f0: 58, p1: [0, 1.0, 6], l1: [0, 2.0, 0], f1: 48 },
      { p0: [0, 2.6, 4.5], l0: [0, 3.6, -10], f0: 60, p1: [0, 2.8, 2.8], l1: [0, 3.8, -10], f1: 54 },
      { p0: [0, 1.3, 8.2], l0: [0, 2.0, 0.4], f0: 56, p1: [0, 1.5, 6.5], l1: [0, 2.0, 0.4], f1: 50 },
      { p0: [0, 1.9, 6.0], l0: [0, 1.9, 0], f0: 40, p1: [0, 1.9, 5.0], l1: [0, 1.9, 0], f1: 32 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 2: they ride in and split up
  2: async () => {
    reseed(311);
    const W = createWorld(dayCfg({ flat: 60, seed: 63, road: 6, roadColor: '#e0c690' }));
    scatter(W, { rocks: 30, cacti: 6, bushes: 12, clear: 14 });
    bank(W, -7.6, -6, Math.PI / 2, 7, 4.6, 6.5, '#a85a44', 'CONDON BANK', 181); bank(W, 7.6, -7, -Math.PI / 2, 7, 4.8, 6.5, '#b8704c', 'FIRST NATIONAL', 182);
    street(W, ['STORE', 'HOTEL', 'SALOON', 'LIVERY'], [3, -14, -21]);
    W.scene.add(makeBarrel(-5, 2, 1.1), makeCrate(5, 3, 1, .3), makeWagon(-5.2, -11, 0.4), makeRail(5, 6, 3.2, Math.PI / 2));
    const dest = [[POWERS, 4.6, -7.2, 7.6], [GRAT, 3.8, -7.8, 7.6], [BROADWELL, 5.4, -8.4, 7.6]];
    const left = [[BOB, -4.2, -5.4], [EMMETT, -5.0, -6.2]];
    let i = 0;
    for (const [o, x, z] of left) { await addChar(W, o, x, 6, { s: 1.12, shadowDx: .6, anim: path([{ t: 0, x: -1 + i * 1.2, z: -25 }, { t: 4.5, x: -1 + i * 1.2, z: 1.5 }, { t: 7.0, x, z }], 5.5, .08) }); i++; }
    for (const [o, x, z] of dest) { await addChar(W, o, x, 6, { s: 1.12, shadowDx: .6, anim: path([{ t: 0, x: 1 + (i % 3) * 1.1, z: -25.5 - i * 0.4 }, { t: 4.5, x: 1 + (i % 3) * 1.1, z: 1.5 - (i % 3) * .5 }, { t: 7.0, x, z }], 5.5, .08) }); i++; }
    for (const [x, z, k] of [[-4.8, 3, 0], [4.8, 4, 1], [-4.5, -2, 2], [4.4, -3, 3]]) await addChar(W, town(k, { rifle: null, mouth: 'worry', brows: 'worry', armL: [-110, -160], armR: [110, -160] }), x, z, { s: 1.0, flip: x > 0, anim: { type: 'idle', sway: 2, swayAmp: .03 } });
    addDust(W, { n: 480, box: [10, 6, 14], center: [0, 3, -4], color: 0xd8b888, size: 0.1, opacity: .3 });
    W.cams = [
      { p0: [0, 1.5, 10], l0: [0, 2.0, -8], f0: 56, p1: [0, 1.5, 8], l1: [0, 2.0, -6], f1: 50 },
      { p0: [3.4, 0.9, 5], l0: [0, 1.7, -4], f0: 52, p1: [2.6, 1.0, 3.6], l1: [0, 1.7, -2], f1: 46 },
      { p0: [-2.6, 1.7, 6], l0: [-0.4, 2.0, 0.5], f0: 40, p1: [-1.6, 1.7, 5], l1: [-0.4, 2.0, 0.5], f1: 34 },
      { p0: [-3, 3.0, 8], l0: [0, 1.6, -8], f0: 56, p1: [-2, 2.6, 6], l1: [0, 1.6, -6], f1: 52 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 3: townspeople fight back
  3: async () => {
    reseed(321);
    const W = createWorld(dayCfg({ flat: 60, seed: 65, road: 6, roadColor: '#e0c690', dirI: 3.0 }));
    scatter(W, { rocks: 30, cacti: 6, bushes: 12, clear: 14 });
    bank(W, -7.6, -3, Math.PI / 2, 7, 4.6, 6.5, '#a85a44', 'CONDON BANK', 191); bank(W, 7.6, -4, -Math.PI / 2, 7, 4.8, 6.5, '#b8704c', 'FIRST NATIONAL', 192);
    street(W, ['STORE', 'HOTEL', 'SALOON', 'LIVERY'], [5, -11, -18]);
    W.scene.add(makeBarrel(-3.2, 2.4, 1.2), makeBarrel(-2.4, 3.0, 1.0), makeCrate(3.2, 2.2, 1, .3), makeCrate(3.9, 2.6, .9, .6), makeWagon(0.6, -9, 0.1));
    const outl = [[POWERS, -3.6, -0.4], [GRAT, -2.0, 1.0], [EMMETT, -0.4, -1.4], [BOB, 1.4, 0.2], [BROADWELL, 3.0, -1.0]];
    let si = 0;
    for (const [o, x, z] of outl) {
      const m = await addChar(W, o, x, z, { s: 1.12, shadowDx: .5, anim: { type: 'idle', sway: 5, swayAmp: .03 } });
      addShooter(W, { mesh: m, ux: 285, uy: -310, times: fireOf(si), size: 1.15, light: si < 2 ? 1 : 0, dir: 1 }); si++;
    }
    const tp = [[-4.4, 6.4, 0, false], [-2.6, 7.4, 1, false], [3.8, 6.8, 2, true], [2.4, 8.0, 3, true], [0.2, 9.0, 4, true]];
    for (const [x, z, k, flip] of tp) {
      const m = await addChar(W, town(k, { ...RIFLE }), x, z, { s: 1.0, flip, shadowDx: .4, anim: { type: 'idle', sway: 5, swayAmp: .03 } });
      addShooter(W, { mesh: m, ux: 285, uy: -310, times: fireOf(5 + si - 5 + (k)), size: 1.0, light: 0, dir: flip ? -1 : 1 });
    }
    for (let i = 0; i < 8; i++) addSmoke(W, V(rr(-4, 4), rr(.4, 2.6), rr(-3, 8)), rr(3, 5), .3, 0xe0d0c0);
    addDust(W, { n: 520, box: [8, 6, 12], center: [0, 3, 2], color: 0xd8b888, size: 0.1, opacity: .35 });
    W.cams = [
      { p0: [0, 1.7, 13], l0: [0, 2.0, 2], f0: 58, p1: [0, 1.6, 11], l1: [0, 2.0, 1], f1: 52 },
      { p0: [-2.4, 1.1, 5], l0: [-0.4, 1.8, -1], f0: 48, p1: [-1.6, 1.2, 4], l1: [-0.4, 1.8, -1], f1: 42 },
      { p0: [2.4, 1.2, -5], l0: [0, 1.8, 6], f0: 54, p1: [1.6, 1.3, -3.6], l1: [0, 1.8, 6], f1: 48 },
      { p0: [0.4, 1.7, 3.0], l0: [0.4, 1.8, -3], f0: 44, p1: [0.3, 1.7, 1.6], l1: [0.4, 1.8, -3], f1: 36 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 4: eight men dead
  4: async () => {
    reseed(331);
    const W = createWorld(dayCfg({ flat: 60, seed: 67, road: 6, roadColor: '#e0c690', hemiI: 1.0, dirI: 2.6, fog: '#d8ccb8' }));
    scatter(W, { rocks: 30, cacti: 6, bushes: 12, clear: 14 });
    bank(W, -7.6, -3, Math.PI / 2, 7, 4.6, 6.5, '#a85a44', 'CONDON BANK', 201); bank(W, 7.6, -4, -Math.PI / 2, 7, 4.8, 6.5, '#b8704c', 'FIRST NATIONAL', 202);
    street(W, ['STORE', 'HOTEL', 'SALOON', 'LIVERY'], [5, -11, -18]);
    const out = [POWERS, GRAT, BOB, BROADWELL], tw = [0, 1, 2, 3];
    const spots = [[-5.6, 1.2], [-3.2, 2.8], [-0.8, 0.8], [1.6, 2.6], [3.8, 1.0], [-4.4, -2.2], [0.6, -2.4], [4.6, -2.6]];
    let i = 0;
    for (const o of out) { const [x, z] = spots[i]; await addChar(W, { ...o, rifle: null, armL: [-110, -170], armR: [110, -170], mouth: 'tired', brows: 'calm' }, x, z, { s: 1.08, rotZ: (i % 2 ? -1 : 1) * Math.PI / 2 * 0.98, lift: -0.1, shadowW: 1.6, shadowDx: 0, anim: { type: 'idle' } }); i++; }
    for (const k of tw) { const [x, z] = spots[i]; await addChar(W, town(k, { rifle: null, armL: [-110, -170], armR: [110, -170], mouth: 'tired', brows: 'calm' }), x, z, { s: 1.0, rotZ: (i % 2 ? -1 : 1) * Math.PI / 2 * 0.98, lift: -0.1, shadowW: 1.6, shadowDx: 0, anim: { type: 'idle' } }); i++; }
    for (let j = 0; j < 9; j++) addSmoke(W, V(rr(-5, 5), rr(.2, 1.8), rr(-3, 4)), rr(3, 5), .28, 0xe0d8cc);
    addDust(W, { n: 360, box: [8, 4, 10], center: [0, 2, 1], color: 0xd8b888, size: 0.09, opacity: .3 });
    overlayText(W, FIRE.o ? FIRE.o[0] : 0, FIRE.o ? FIRE.o[1] : 0, '8 DEAD', '#ff3a2a', 0.5, 0.36);
    W.cams = [
      { p0: [-7, 2.0, 7], l0: [-2, 0.6, 0.5], f0: 56, p1: [3, 2.0, 7.5], l1: [2, 0.6, 0.5], f1: 56 },
      { p0: [0, 8.5, 6.5], l0: [0, 0, 0.5], f0: 58, p1: [0, 8.0, 5.2], l1: [0, 0, 0.4], f1: 52 },
      { p0: [-1.2, 0.7, 4.2], l0: [-0.6, 0.5, 0.8], f0: 46, p1: [-0.6, 0.7, 3.2], l1: [-0.6, 0.5, 0.8], f1: 40 },
      { p0: [0, 1.6, 9], l0: [0, 1.0, 0], f0: 60, p1: [0, 1.4, 6.8], l1: [0, 0.9, 0.5], f1: 54 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 5/6: only Emmett survives, prison
  5: async () => { await emmett(); },
  6: async () => { await emmett(); },
};

async function emmett() {
    reseed(341);
    const W = createWorld(dayCfg({ flat: 90, seed: 69, hemiI: 1.0, dirI: 2.4, fog: '#d8ccb8' }));
    scatter(W, { rocks: 30, cacti: 6, bushes: 12, clear: 4, avoid: [[0, 0, 12], [40, 0, 12]] });
    // set A: Emmett wounded in the street
    bank(W, -6.5, -6, Math.PI / 2, 7, 4.6, 6.5, '#a85a44', 'CONDON BANK', 211); bank(W, 6.5, -7, -Math.PI / 2, 7, 4.8, 6.5, '#b8704c', 'FIRST NATIONAL', 212);
    await addChar(W, { ...EMMETT, rifle: null, mouth: 'worry', brows: 'worry', armL: [-100, -150], armR: [100, -150], tilt: -8 }, 0, 0.5, { s: 1.12, anim: { type: 'idle', sway: 1.2, swayAmp: .04, bob: 1.4, bobAmp: .03 } });
    for (const [x, z, k] of [[-3.4, 3.4, 0], [3.4, 3.2, 1], [-2.4, 6, 2]]) await addChar(W, town(k, { rifle: null, mouth: 'worry', brows: 'worry', armL: [-110, -160], armR: [110, -160] }), x, z, { s: 1.0, flip: x > 0, anim: { type: 'idle', sway: 2, swayAmp: .03 } });
    // set B (x=40): prison cell
    const cell = new THREE.Group(); cell.position.set(40, 0, 0);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(8, .1, 7), new THREE.MeshStandardMaterial({ color: '#5a5a5e', roughness: 1 })); floor.position.y = .05; floor.receiveShadow = true; cell.add(floor);
    const wallM = new THREE.MeshStandardMaterial({ color: '#7a7a80', roughness: 1 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(8, 4.6, .3), wallM); back.position.set(0, 2.3, -3.4); cell.add(back);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(.3, 4.6, 7), wallM); sideL.position.set(-4, 2.3, 0); cell.add(sideL);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(.3, 4.6, 7), wallM); sideR.position.set(4, 2.3, 0); cell.add(sideR);
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(8, .3, 7), wallM); ceil.position.set(0, 4.6, 0); cell.add(ceil);
    const barM = new THREE.MeshStandardMaterial({ color: '#1a1a1e', roughness: .5, metalness: .6 });
    for (let k = -3.3; k <= 3.31; k += 0.6) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4.4, 8), barM); b.position.set(k, 2.2, 1.6); cell.add(b); }
    for (const y of [.4, 2.2, 4.3]) { const r = new THREE.Mesh(new THREE.BoxGeometry(8, .12, .14), barM); r.position.set(0, y, 1.6); cell.add(r); }
    const winL = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), new THREE.MeshBasicMaterial({ color: 0xcfe4ff, fog: false })); winL.position.set(2.2, 3.1, -3.2); cell.add(winL);
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 4.6), new THREE.MeshBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); shaft.position.set(1.4, 1.6, -2.0); shaft.rotation.z = -0.4; cell.add(shaft);
    const cot = new THREE.Mesh(new THREE.BoxGeometry(2.4, .5, 1.1), new THREE.MeshStandardMaterial({ color: '#6a4a2a', roughness: 1 })); cot.position.set(-2.2, .3, -2.6); cot.castShadow = true; cell.add(cot);
    const lamp = new THREE.PointLight(0xcfe0ff, 10, 14, 1.5); lamp.position.set(0, 3.6, 0); cell.add(lamp);
    W.scene.add(cell);
    await addChar(W, { ...EMMETT, rifle: null, hat: '#4a3a2a', mouth: 'tired', brows: 'worry', armL: [-100, -150], armR: [100, -150] }, 40, 0.0, { s: 1.12, tint: new THREE.Color(0xcad4f0), anim: { type: 'idle', sway: 1.2, swayAmp: .03, bob: 1.2, bobAmp: .025 } });
    addDust(W, { n: 240, box: [6, 4, 6], center: [40, 2.2, 0], color: 0xcfe4ff, size: 0.07, opacity: .4 });
    addDust(W, { n: 360, box: [8, 4, 10], center: [0, 2, 1], color: 0xd8b888, size: 0.09, opacity: .3 });
    if (S === 5) overlayText(W, FIRE.o ? FIRE.o[0] : 0, FIRE.o ? FIRE.o[1] : 0, '23 WOUNDS', '#ff3a2a', 0.6, 0.34);
    if (S === 6) overlayText(W, FIRE.o ? FIRE.o[0] : 0, FIRE.o ? FIRE.o[1] : 0, '14 YEARS', '#ffd21f', 0.55, 0.34);
    W.cams = [
      { p0: [0, 1.6, 9], l0: [0, 1.9, -1], f0: 54, p1: [0, 1.6, 7.2], l1: [0, 1.9, 0], f1: 48 },
      { p0: [0.4, 1.9, 4.8], l0: [0, 2.0, 0.4], f0: 36, p1: [0.2, 1.9, 3.8], l1: [0, 2.0, 0.4], f1: 28 },
      { p0: [40, 1.9, 8.5], l0: [40, 2.2, 0], f0: 52, p1: [40, 1.9, 6.8], l1: [40, 2.2, 0], f1: 46 },
      { p0: [40, 1.9, 4.6], l0: [40, 1.95, 0], f0: 36, p1: [40, 1.9, 3.6], l1: [40, 1.95, 0], f1: 28 },
    ];
    if (S === 6) W.cams = [W.cams[2], W.cams[3], W.cams[2], W.cams[3]];
    finish(W);
}

scenes[S]().then(() => { window.frame = (t, cam) => renderFrame(window.W, t, cam); window.cams = window.W.cams; }).catch((e) => { console.error(e); window.__err = String(e && e.stack || e); });
