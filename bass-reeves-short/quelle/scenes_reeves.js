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

// ---- characters
const REEVES = { hat: '#1b1b1b', band: '#3a3a3a', skin: '#7a4a2e', hair: '#111', shirt: '#d8d2c4', vest: '#2f2f36', neck: '#8a2a2a', pants: '#3a3a40', star: true, mustache: '#111', mouth: 'calm', brows: 'calm', hatSize: 1.12 };
const YOUNG = { hat: '#c9a96a', band: '#8a6a3a', skin: '#7a4a2e', hair: '#111', shirt: '#c9b48a', vest: '#7a6a4a', neck: '#b0a080', pants: '#5a4a3a', mouth: 'calm', brows: 'worry', hatSize: 1.05, star: false };
const PARKER = { hat: '#1b1b1b', band: '#444', skin: '#e3b08a', hair: '#ddd', beard: '#eeeeee', shirt: '#f4f0e6', vest: '#1b1b1b', neck: '#111', pants: '#222', mouth: 'calm', brows: 'angry', hatSize: 1.05 };
const BENNIE = { hat: '#5a3a22', band: '#222', skin: '#7a4a2e', hair: '#111', shirt: '#9aa6b5', vest: '#4a3a2a', neck: '#2f6fb0', mouth: 'worry', brows: 'worry', armL: [-25, -170], armR: [25, -170], hatSize: 1.0 };
const MARSHAL = { hat: '#6b4a2a', band: '#222', skin: '#e3a46f', hair: '#3a2a1a', shirt: '#c9b48a', vest: '#4a3a2a', neck: '#b33', mustache: '#3a2a1a', star: true, mouth: 'calm', brows: 'calm', hatSize: 1.05 };
const outlaw = (k, extra = {}) => cowboy(k, { mouth: 'grit', brows: 'angry', ...extra });

function makePaper(text, sub) {
  const c = _canvas(256, 340), x = c.getContext('2d');
  x.fillStyle = '#efe0b8'; x.fillRect(0, 0, 256, 340); x.strokeStyle = '#6a4a22'; x.lineWidth = 8; x.strokeRect(6, 6, 244, 328);
  for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(120,80,30,${rr(.03, .12)})`; x.fillRect(rr(0, 256), rr(0, 340), rr(2, 14), rr(2, 8)); }
  x.fillStyle = '#7a1a1a'; let fz = 54; x.font = `bold ${fz}px Impact, Arial Black, sans-serif`; while (x.measureText(text).width > 215 && fz > 20) { fz -= 3; x.font = `bold ${fz}px Impact, Arial Black, sans-serif`; } x.textAlign = 'center'; x.fillText(text, 128, 100);
  let sz = 34; x.font = `bold ${sz}px Arial Black, sans-serif`; while (x.measureText(sub).width > 215 && sz > 14) { sz -= 2; x.font = `bold ${sz}px Arial Black, sans-serif`; } x.fillStyle = '#2a1a0a'; x.fillText(sub, 128, 160);
  for (let i = 0; i < 6; i++) { x.fillStyle = '#4a3a22'; x.fillRect(34, 200 + i * 20, 188 - (i % 3) * 30, 6); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), new THREE.MeshBasicMaterial({ map: ctex(c), side: THREE.DoubleSide, toneMapped: false })); return m;
}
function tint(W, c) { W.tint.set(c); }
const dawnCfg = (o) => ({
  fog: '#f0a070', fogNear: 22, fogFar: 160, skyTop: '#4a4a9a', skyMid: '#e0709a', skyBot: '#ffc87a', hemiSky: '#e8a0b0', hemiGround: '#a06a48', hemiI: 1.0,
  dirColor: '#ffc88a', dirI: 3.0, dirPos: [-16, 11, 24], groundA: '#d09860', groundB: '#b07a4a', rockColor: '#9a6a52', mesa: ['#8a4a7a', '#c0587a', '#e8885a'],
  sun: { pos: [-30, 20, -300], size: 110, glow: 0xff9a50 }, charTint: 0xffe0c0, exposure: 1.05, cam: [0, 2, 10], look: [0, 2, 0], fov: 55, ...o,
});
const duskCfg = (o) => ({
  fog: '#5a3a6a', fogNear: 18, fogFar: 150, skyTop: '#161a52', skyMid: '#6a3a8a', skyBot: '#ff8a5a', hemiSky: '#8a6ab0', hemiGround: '#5a3a4a', hemiI: 1.0,
  dirColor: '#ffb070', dirI: 2.6, dirPos: [-18, 9, 22], groundA: '#9a6a5a', groundB: '#7a4a52', rockColor: '#6a4a5a', mesa: ['#4a3a7a', '#7a3a7a', '#a04a6a'],
  sun: { pos: [-40, 14, -300], size: 100, glow: 0xff7a40 }, stars: true, charTint: 0xe8c8d0, exposure: 1.05, cam: [0, 2, 10], look: [0, 2, 0], fov: 55, ...o,
});

const scenes = {
  // ---------------------------------------------------- 1: hook (three "sets" in one world)
  1: async () => {
    reseed(101);
    const W = createWorld(dawnCfg({ flat: 80, seed: 12 }));
    scatter(W, { rocks: 60, cacti: 12, bushes: 24, clear: 4, avoid: [[-40, 0, 14], [40, 0, 12]] });
    // set A: farm
    const cab = makeHut(W, { w: 5, h: 2.6, d: 4, color: '#9a6a3c', windowGlow: false, seed: 21 }); cab.position.set(-40, 0, -4); W.scene.add(cab);
    W.scene.add(makeRail(-45, 2.5, 4, 0), makeRail(-39, 2.5, 4, 0), makeRail(-33, 2.5, 4, 0), makeBarrel(-37.4, -2, 1.1), makeCrate(-36.4, -1.8, 1, .4));
    const crop = new THREE.MeshStandardMaterial({ color: '#7aa24a', roughness: 1 });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 16; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.22, .7, 6), crop); c.position.set(-50 + i * 1.3, .35, -9 - r * 1.6); W.scene.add(c); }
    await addChar(W, YOUNG, -41, 3, { s: 1.0, anim: path([{ t: 0, x: -41.2, z: -7 }, { t: 1.5, x: -41, z: 3.6 }], 9, .2) });
    // set B: hero
    const hero = await addChar(W, REEVES, 0, 0, { s: 1.25, anim: { type: 'idle', sway: 1.5, swayAmp: .02 } });
    // set C: father and son
    const cab2 = makeHut(W, { w: 5, h: 2.8, d: 4, color: '#b98258', windowGlow: false, seed: 22 }); cab2.position.set(40, 0, -4); W.scene.add(cab2);
    await addChar(W, REEVES, 39.5, 1.8, { s: 1.1, anim: { type: 'idle', sway: 1.3, swayAmp: .02 } });
    await addChar(W, BENNIE, 40.5, 1.8, { s: 1.0, flip: true, anim: { type: 'idle', sway: 2.2, swayAmp: .03 } });
    for (const cx of [-40, 0, 40]) addDust(W, { n: 260, box: [10, 5, 8], center: [cx, 2.4, 3], color: 0xffe0a0, size: 0.1, opacity: .6 });
    // flying wanted posters + tumbleweeds + star glint
    const posters = []; for (let i = 0; i < 7; i++) { const p = makePaper('WANTED', 'DEAD OR ALIVE'); p.scale.setScalar(1.5); W.scene.add(p); posters.push(p); }
    W.extras.push((t) => posters.forEach((p, i) => { p.position.set(-9 + ((t * 5.5 + i * 2.7) % 18), 1.4 + Math.sin(t * 2 + i) * 0.9 + (i % 3) * 0.5, 2.5 - (i % 4) * 0.9); p.rotation.set(0, 0, Math.sin(t * 3 + i) * 0.6 + t * 1.5); p.visible = t > 2.9 && t < 5.2; }));
    const tws = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.45, 1), new THREE.MeshStandardMaterial({ color: '#a8824a', wireframe: true, roughness: 1 })); W.scene.add(m); return m; });
    W.extras.push((t) => tws.forEach((m, i) => { m.position.set(-12 + ((t * 3.2 + i * 8) % 26), .45 + Math.abs(Math.sin(t * 5 + i)) * .3, 4 + i * 1.4); m.rotation.z = -t * 4; }));
    const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xfff2b0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); W.scene.add(glint);
    W.extras.push((t) => { const u = (t - 1.45) / 0.8; glint.visible = u >= 0 && u <= 1; if (glint.visible) { glint.position.set(0.02 + u * 0.28, 0.98 - u * 0.2, 0.3); glint.scale.setScalar(0.5 + 0.6 * Math.sin(u * Math.PI)); } });
    W.cams = [
      { p0: [-41, 1.5, 9], l0: [-40.8, 1.6, -2], f0: 56, p1: [-41, 1.3, 5.5], l1: [-40.8, 1.6, -1], f1: 48 },
      { p0: [0.22, 1.0, 2.4], l0: [0.14, 0.9, 0], f0: 30, p1: [0.17, 0.9, 1.7], l1: [0.14, 0.88, 0], f1: 22 },
      { p0: [0, 0.8, 8], l0: [0, 2.3, 0], f0: 56, p1: [0, 1.2, 5.8], l1: [0, 2.3, 0], f1: 46 },
      { p0: [-5, 0.9, 6], l0: [0, 2.0, 0], f0: 58, p1: [-3.2, 1.1, 5], l1: [0, 2.0, 0], f1: 52 },
      { p0: [40, 1.7, 9], l0: [40, 2.0, 0], f0: 54, p1: [40.1, 1.8, 7.2], l1: [40, 2.0, 0], f1: 46 },
      { p0: [40, 1.9, 5.2], l0: [40, 1.95, 0], f0: 38, p1: [40.05, 1.9, 4.2], l1: [40, 2.0, 0], f1: 28 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 2: born enslaved, fled, free
  2: async () => {
    reseed(111);
    const W = createWorld(dawnCfg({ flat: 70, seed: 17 }));
    scatter(W, { rocks: 70, cacti: 14, bushes: 30, clear: 5, avoid: [[-7, -22, 10]] });
    const cab = makeHut(W, { w: 5, h: 2.6, d: 4, color: '#9a6a3c', windowGlow: false, seed: 31 }); cab.position.set(-7, 0, -24); cab.rotation.y = 0.5; W.scene.add(cab);
    W.scene.add(makeRail(-3, -20, 5, 0.2), makeRail(1, -19.6, 5, 0.2), makeBarrel(-10, -21, 1.1));
    await addChar(W, YOUNG, 0, 3, { s: 1.0, anim: path([{ t: 0, x: -2, z: -22 }, { t: 12, x: 0.6, z: 3 }], 5.5, .07) });
    W.cams = [
      { p0: [0, 1.6, 9], l0: [0, 2.0, -10], f0: 55, p1: [0, 1.7, 7], l1: [0, 2.0, -9], f1: 48 },
      { p0: [4, 1.0, 5], l0: [0, 1.6, -4], f0: 50, p1: [3, 1.1, 3], l1: [0, 1.7, -2], f1: 46 },
      { p0: [-3, 2.6, 9], l0: [0, 1.8, -8], f0: 56, p1: [-2, 2.0, 6], l1: [0, 1.8, -4], f1: 50 },
      { p0: [0.8, 1.9, 8], l0: [0, 2.0, 0], f0: 40, p1: [0.4, 1.9, 6], l1: [0, 2.0, 1], f1: 32 },
    ];
    addDust(W, { n: 520, box: [12, 6, 14], center: [0, 3, -4], color: 0xffe0a0, size: 0.1, opacity: .6 });
    finish(W);
  },

  // ---------------------------------------------------- 3: Judge Parker, deputy marshal
  3: async () => {
    reseed(121);
    const W = createWorld(dawnCfg({ flat: 60, seed: 23, dirPos: [-14, 12, 22], cam: [0, 2.4, 11] }));
    scatter(W, { rocks: 40, cacti: 8, bushes: 16, clear: 14 });
    const court = makeHut(W, { w: 12, h: 6, d: 7, color: '#e0d0b0', windowGlow: false, seed: 41 }); court.position.set(0, 0, -9); W.scene.add(court);
    const sign = makeSign('FORT SMITH', 6, 1.1); sign.position.set(0, 6.9, -5.4); W.scene.add(sign);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 6, 8), new THREE.MeshStandardMaterial({ color: '#ccc' })); pole.position.set(-7, 3, -4); W.scene.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1, 12, 1), new THREE.MeshBasicMaterial({ color: 0xc83a3a, side: THREE.DoubleSide })); flag.position.set(-6.1, 5.4, -4); W.scene.add(flag);
    W.extras.push((t) => { const p = flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3 - t * 5) * 0.12 * (p.getX(i) + 0.9) / 1.8); p.needsUpdate = true; });
    W.scene.add(makeBarrel(5, -1, 1.1), makeBarrel(-5, -1.5, 1.0), makeCrate(6, -0.4, 1, .3));
    await addChar(W, PARKER, -0.75, 0.4, { s: 1.05, anim: { type: 'idle', sway: 1.6, swayAmp: .02 } });
    const rv = await addChar(W, REEVES, 0.75, 0.4, { s: 1.12, anim: path([{ t: 0, x: 0.75, z: 0.4 }, { t: 5.2, x: 0.75, z: 0.4 }, { t: 12, x: 5, z: -3 }], 5.5, .08) });
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd25a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); star.position.set(0.1, 1.5, 0.9); W.scene.add(star);
    W.extras.push((t) => { star.scale.setScalar(0.5 + 0.2 * Math.sin(t * 6)); star.visible = t < 5.2; });
    for (const [x, z, k] of [[-4.5, 2, 0], [4.2, 2.6, 1], [-6, 4, 2], [6.2, 4.3, 3]]) await addChar(W, cowboy(k, { rifle: null, mouth: 'smile', brows: 'calm', armL: [-110, -160], armR: [110, -160] }), x, z, { s: 1.0, flip: x > 0 });
    addDust(W, { n: 520, box: [12, 6, 12], center: [0, 3, 0], color: 0xffe0a0, size: 0.1, opacity: .6 });
    W.cams = [
      { p0: [0, 2.2, 11], l0: [0, 2.8, -4], f0: 56, p1: [0, 2.0, 8.8], l1: [0, 2.6, -3], f1: 50 },
      { p0: [0.3, 1.6, 5.6], l0: [0, 1.5, 0.4], f0: 46, p1: [0.1, 1.55, 4.6], l1: [0, 1.5, 0.4], f1: 38 },
      { p0: [-3.2, 1.4, 5.4], l0: [-0.2, 2.0, 0.4], f0: 48, p1: [-2, 1.7, 5], l1: [0.4, 2.0, 0.4], f1: 44 },
      { p0: [6, 1.4, 7], l0: [3, 1.8, -2], f0: 50, p1: [3, 1.5, 6], l1: [3, 1.8, -4], f1: 46 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 4: legend: arrests, bullets, never wounded
  4: async () => {
    reseed(131);
    const W = createWorld(dawnCfg({ flat: 40, seed: 29, dirPos: [-10, 14, 22], dirI: 3.2, fog: '#e89a6a' }));
    scatter(W, { rocks: 50, cacti: 10, bushes: 24, clear: 12 });
    // cover for outlaws
    for (const [x, z, s] of [[-7, -8.0, 0.9], [-5, -7.4, 0.7], [-9, -7.2, 0.8]]) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), new THREE.MeshStandardMaterial({ color: '#8a6a5a', roughness: 1, flatShading: true })); r.position.set(x, s * .5, z); r.scale.y = .8; r.castShadow = true; W.scene.add(r); }
    W.scene.add(makeWagon(7, -9, -0.5), makeBarrel(4.6, -7.4, 1.1));
    const hero = await addChar(W, REEVES, 0, 0.5, { s: 1.2, anim: { type: 'idle', sway: 2, swayAmp: .025 } });
    // outlaws shooting at him (5)
    const spots = [[-7, -9.6, 0, false], [-5.2, -8.6, 1, false], [-9, -8.4, 2, false], [6.4, -9.2, 3, true], [8.2, -9.6, 4, true]];
    let si = 0; const tips = [];
    for (const [x, z, k, flip] of spots) {
      const m = await addChar(W, outlaw(k), x, z, { s: 1.0, flip, anim: { type: 'idle', sway: 5, swayAmp: .03 } });
      const times = fireOf(si); addShooter(W, { mesh: m, ux: 285, uy: -310, times, size: 1.0, light: si < 2 ? 1 : 0, dir: flip ? -1 : 1 });
      const tip0 = charPoint(m, 285, -310);
      times.forEach((tk, j) => {
        const P = V(rr(-1.6, 1.6) + (j % 2 ? 1 : -1) * 0.6, 0.05, rr(-1.2, 2.6));
        const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffe08a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); b.visible = false; W.scene.add(b);
        const pf = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex(), color: 0xd8b890, transparent: true, opacity: 0, depthWrite: false })); pf.visible = false; W.scene.add(pf);
        W.extras.push((t) => {
          const u = (t - tk) / 0.45; b.visible = u >= 0 && u <= 1; if (b.visible) { b.position.lerpVectors(tip0, P, u); b.scale.set(0.4, 0.4, 1); }
          const a2 = t - (tk + 0.45); pf.visible = a2 >= 0 && a2 < 1.2; if (pf.visible) { pf.position.set(P.x, P.y + 0.3 + a2 * 0.6, P.z); pf.scale.setScalar(0.8 + a2 * 2.2); pf.material.opacity = 0.5 * (1 - a2 / 1.2); }
        });
      }); si++;
    }
    // prisoners in a line, cuffed, walking behind
    for (let i = 0; i < 7; i++) await addChar(W, { ...outlaw(i + 3), rifle: null, mouth: 'tired', brows: 'worry', armL: [-25, -170], armR: [25, -170] }, 0, -3.2, { s: 1.0, flip: i % 2 === 0, shadowDx: .5, anim: path([{ t: 0, x: -14 - i * 1.9, z: -3.4 }, { t: 20, x: 12 - i * 1.9, z: -3.4 }], 4.5, .05) });
    addDust(W, { n: 600, box: [12, 6, 14], center: [0, 3, -2], color: 0xffd090, size: 0.1, opacity: .6 });
    W.cams = [
      { p0: [0, 1.8, 11], l0: [0, 2.0, -2], f0: 58, p1: [0, 1.7, 9], l1: [0, 2.0, -2], f1: 52 },
      { p0: [2.4, 1.2, 4.6], l0: [0, 1.9, 0.5], f0: 44, p1: [1.5, 1.3, 3.6], l1: [0, 1.9, 0.5], f1: 36 },
      { p0: [-5, 1.0, 3], l0: [-6, 1.8, -9], f0: 50, p1: [-3.5, 1.1, 1], l1: [-6.5, 1.8, -9], f1: 46 },
      { p0: [5.5, 1.6, 6], l0: [-1, 1.8, -6], f0: 55, p1: [3.5, 1.6, 7], l1: [0, 1.8, -5], f1: 55 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 5: warrant for his own son
  5: async () => {
    reseed(141);
    const W = createWorld(duskCfg({ flat: 50, seed: 33 }));
    scatter(W, { rocks: 40, cacti: 8, bushes: 20, clear: 8, avoid: [[13, -17, 8]] });
    const off = makeHut(W, { w: 8, h: 4.4, d: 6, color: '#c8a880', windowGlow: true, glowI: 7, seed: 51 }); off.position.set(0, 0, -7); W.scene.add(off);
    const sg = makeSign('U.S. MARSHAL', 5, 1); sg.position.set(0, 5.5, -3.9); W.scene.add(sg);
    W.scene.add(makeBarrel(-5, 0, 1.1), makeCrate(5, 0.4, 1, .5), makeRail(-3, 4, 3.4, 0));
    await addChar(W, MARSHAL, -1.1, 0.4, { s: 1.05, anim: { type: 'idle', sway: 1.6, swayAmp: .02 } });
    await addChar(W, { ...REEVES, mouth: 'worry', brows: 'worry' }, 1.1, 0.4, { s: 1.12, flip: true, anim: { type: 'idle', sway: 1.4, swayAmp: .02 } });
    const paper = makePaper('WARRANT', 'MURDER'); paper.position.set(0.05, 1.35, 1.0); W.scene.add(paper);
    W.extras.push((t) => { paper.position.y = 1.35 + Math.sin(t * 1.6) * 0.04; paper.rotation.z = Math.sin(t * 1.1) * 0.06; paper.lookAt(W.camera.position.x, paper.position.y, W.camera.position.z); });
    const cab = makeHut(W, { w: 5, h: 2.8, d: 4, color: '#b98258', windowGlow: true, glowI: 5, seed: 52 }); cab.position.set(13, 0, -17); cab.rotation.y = -0.4; W.scene.add(cab);
    await addChar(W, BENNIE, 11, -14, { s: 1.0, anim: path([{ t: 0, x: 11, z: -14 }, { t: 4, x: 13.2, z: -13 }, { t: 8, x: 11, z: -14 }, { t: 12, x: 13.2, z: -13 }], 3, .04) });
    for (const [x, z] of [[-9, 2], [9, 3]]) addTorch(W, x, z);
    addDust(W, { n: 480, box: [12, 6, 12], center: [0, 3, 0], color: 0xffb070, size: 0.1, opacity: .55 });
    W.cams = [
      { p0: [0, 2.0, 9], l0: [0, 2.4, -3], f0: 55, p1: [0, 1.9, 7.2], l1: [0, 2.2, -2], f1: 50 },
      { p0: [0.2, 1.5, 4.0], l0: [0.05, 1.4, 1.0], f0: 34, p1: [0.1, 1.4, 3.2], l1: [0.05, 1.4, 1.0], f1: 26 },
      { p0: [-3, 1.6, 6], l0: [0, 1.9, 0.4], f0: 46, p1: [-1.8, 1.7, 5.2], l1: [0.4, 1.9, 0.4], f1: 40 },
      { p0: [9, 1.8, -2], l0: [13, 1.8, -14], f0: 50, p1: [10, 1.8, -4], l1: [12.5, 1.9, -14], f1: 44 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 6: he brought his son in
  6: async () => {
    reseed(151);
    const W = createWorld(duskCfg({ flat: 70, seed: 37, dirPos: [-16, 9, 22], sun: { pos: [-20, 12, -300], size: 120, glow: 0xff7a40 }, charTint: 0xffd8c0 }));
    scatter(W, { rocks: 50, cacti: 10, bushes: 22, clear: 4, avoid: [[0, -32, 10]] });
    const court = makeHut(W, { w: 12, h: 6, d: 7, color: '#d8c0a0', windowGlow: true, glowI: 6, seed: 61 }); court.position.set(0, 0, -34); W.scene.add(court);
    const sign = makeSign('FORT SMITH', 6, 1.1); sign.position.set(0, 6.9, -30.4); W.scene.add(sign);
    for (const x of [-3, 3]) { for (let z = -24; z < -4; z += 5) { const p = new THREE.Mesh(new THREE.BoxGeometry(.14, 1.1, .14), new THREE.MeshStandardMaterial({ color: '#4a3016', roughness: 1 })); p.position.set(x * 1.5, .55, z); p.castShadow = true; W.scene.add(p); } }
    await addChar(W, BENNIE, 0.9, 0, { s: 1.0, anim: path([{ t: 0, x: 0.9, z: -22 }, { t: 10, x: 0.9, z: 1.2 }], 4.2, .05) });
    await addChar(W, { ...REEVES, mouth: 'calm', brows: 'calm' }, -0.7, 0, { s: 1.15, anim: path([{ t: 0, x: -0.7, z: -24.5 }, { t: 10, x: -0.7, z: -0.4 }], 4.2, .05) });
    addDust(W, { n: 600, box: [12, 6, 16], center: [0, 3, -8], color: 0xffd090, size: 0.1, opacity: .6 });
    W.cams = [
      { p0: [0, 1.7, 8], l0: [0, 2.0, -12], f0: 56, p1: [0, 1.7, 6], l1: [0, 2.0, -10], f1: 50 },
      { p0: [-3.4, 1.0, 5], l0: [0, 1.8, -4], f0: 50, p1: [-2.2, 1.1, 4], l1: [0, 1.8, -2], f1: 44 },
      { p0: [2.8, 2.0, 5], l0: [0, 1.9, -3], f0: 46, p1: [1.8, 1.9, 4.2], l1: [0, 1.9, -1], f1: 40 },
      { p0: [0.4, 1.9, 5.8], l0: [-0.3, 2.1, 0], f0: 36, p1: [0.2, 1.9, 4.4], l1: [-0.5, 2.1, 0], f1: 28 },
    ];
    finish(W);
  },
};

function addTorch(W, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, 2.4, 8), new THREE.MeshStandardMaterial({ color: '#4a2f16', roughness: 1 })); pole.position.y = 1.2; g.add(pole);
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff8a20, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); fl.position.y = 2.6; fl.scale.set(1.3, 1.9, 1); g.add(fl);
  const l = new THREE.PointLight(0xff8a30, 4, 14, 1.5); l.position.y = 2.7; g.add(l); addFlame(W, [fl], l, 4); W.scene.add(g);
}

scenes[S]().then(() => { window.frame = (t, cam) => renderFrame(window.W, t, cam); window.cams = window.W.cams; }).catch((e) => { console.error(e); window.__err = String(e && e.stack || e); });
