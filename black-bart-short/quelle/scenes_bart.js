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
const BART = { hat: '#2a2a2a', band: '#444', skin: '#e3a46f', hair: '#8a8a8a', shirt: '#8a7a5a', vest: '#5a4a32', neck: '#6a5a3a', pants: '#4a4034', bandana: '#e8e0c8', mouth: 'calm', brows: 'calm', hatSize: 1.1, ...RIFLE };
const BART_BARE = { ...BART, bandana: null, mustache: '#9a9a9a', mouth: 'tired', brows: 'worry' };
const HUME = { hat: '#2a2a30', band: '#222', skin: '#e3a46f', hair: '#4a3a2a', shirt: '#f4f0e6', vest: '#3a3a40', neck: '#222', pants: '#2a2a30', mustache: '#4a3a2a', mouth: 'calm', brows: 'angry', hatSize: 1.08, star: true };
const DRIVER = { hat: '#6b4a2a', band: '#222', skin: '#d9936a', hair: '#3a2a1a', shirt: '#b0a080', vest: '#5a4a3a', neck: '#b33', pants: '#4a4034', mustache: '#3a2a1a', mouth: 'worry', brows: 'worry', hatSize: 1.05 };
const HANDS_UP = { armL: [-120, -430], armR: [120, -430], rifle: null };
const pax = (k, extra = {}) => cowboy(k + 3, { rifle: null, mouth: 'worry', brows: 'worry', bandana: null, hat: ['#2a2a2e', '#4a3a2a', '#6a5a4a'][k % 3], ...HANDS_UP, ...extra });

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


function makeStagecoach(W, x, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
  const red = new THREE.MeshStandardMaterial({ color: '#8a2a22', roughness: 0.9 }), dark = new THREE.MeshStandardMaterial({ color: '#2a1a10', roughness: 1 }), tan = new THREE.MeshStandardMaterial({ color: '#c8a064', roughness: 1 }), glass = new THREE.MeshBasicMaterial({ color: 0x1a2a3a });
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.7, 1.9), red); body.position.y = 1.55; body.castShadow = true; g.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, .18, 2.1), dark); roof.position.y = 2.5; roof.castShadow = true; g.add(roof);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(3.45, .22, 1.95), tan); trim.position.y = 1.0; g.add(trim);
  for (const sz of [-1, 1]) for (const wx of [-0.9, 0.9]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(.9, .8), glass); w.position.set(wx, 1.7, sz * 0.96); if (sz < 0) w.rotation.y = Math.PI; g.add(w); }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.2, .25, 1.6), dark); seat.position.set(1.0, 2.7, 0); seat.castShadow = true; g.add(seat);
  const box = new THREE.Mesh(new THREE.BoxGeometry(.9, .5, .6), new THREE.MeshStandardMaterial({ color: '#3a2a1a', roughness: .8 })); box.position.set(-1.0, 2.85, 0); g.add(box);
  const bands = new THREE.Mesh(new THREE.BoxGeometry(.95, .08, .65), new THREE.MeshStandardMaterial({ color: '#c8a030', metalness: .5, roughness: .4 })); bands.position.set(-1.0, 2.9, 0); g.add(bands);
  const wm = new THREE.MeshStandardMaterial({ color: '#4a2f16', roughness: 1 });
  for (const [wx, r] of [[-1.1, .78], [1.2, .58]]) for (const wz of [-1.05, 1.05]) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(r, .08, 8, 24), wm); w.position.set(wx, r, wz); w.castShadow = true; g.add(w);
    for (let k = 0; k < 8; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.05, r * 2, .05), wm); sp.position.set(wx, r, wz); sp.rotation.z = k * Math.PI / 8; g.add(sp); }
  }
  W.scene.add(g); return g;
}
function makeNote(lines, sig, w = 0.7) {
  const c = _canvas(300, 380), x = c.getContext('2d');
  x.fillStyle = '#efe0b8'; x.fillRect(0, 0, 300, 380); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(120,80,30,${rr(.03, .12)})`; x.fillRect(rr(0, 300), rr(0, 380), rr(2, 14), rr(2, 8)); }
  x.strokeStyle = '#6a4a22'; x.lineWidth = 6; x.strokeRect(6, 6, 288, 368);
  x.fillStyle = '#2a1a0a'; x.textAlign = 'left'; let fz = 24; x.font = `italic ${fz}px Georgia, serif`;
  lines.forEach((ln, i) => { let f = fz; x.font = `italic ${f}px Georgia, serif`; while (x.measureText(ln).width > 262 && f > 12) { f -= 1; x.font = `italic ${f}px Georgia, serif`; } x.fillText(ln, 20, 70 + i * 52); });
  x.font = 'bold 28px Impact, Arial Black, sans-serif'; x.fillStyle = '#7a1a1a'; x.textAlign = 'center'; x.fillText(sig, 150, 300);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w * 380 / 300), new THREE.MeshBasicMaterial({ map: ctex(c), side: THREE.DoubleSide, toneMapped: false }));
}
function makeHandkerchief(size = 0.5) {
  const c = _canvas(256, 256), x = c.getContext('2d'); x.fillStyle = '#f4f0e6'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 180; i++) { x.fillStyle = `rgba(150,130,100,${rr(.03, .1)})`; x.fillRect(rr(0, 256), rr(0, 256), rr(1, 10), rr(1, 4)); }
  x.strokeStyle = '#2f6fb0'; x.lineWidth = 6; x.strokeRect(14, 14, 228, 228);
  x.strokeStyle = '#c8282b'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.moveTo(150, 170); x.lineTo(210, 220); x.moveTo(210, 170); x.lineTo(150, 220); x.moveTo(110, 170); x.lineTo(110, 220); x.moveTo(60, 170); x.lineTo(100, 170); x.lineTo(60, 220); x.stroke();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 8, 8), new THREE.MeshBasicMaterial({ map: ctex(c), side: THREE.DoubleSide, toneMapped: false })); return m;
}
const dusk = (o) => dayCfg({ fog: '#f0a070', skyTop: '#4a4a9a', skyMid: '#e0709a', skyBot: '#ffc87a', hemiSky: '#e8a0b0', hemiGround: '#a06a48', dirColor: '#ffc88a', dirPos: [-16, 11, 24], dirI: 3.0, sun: { pos: [-30, 20, -300], size: 110, glow: 0xff9a50 }, charTint: 0xffe0c0, ...o });
const roadWorld = (cfg) => createWorld(dayCfg({ flat: 70, road: 5, roadColor: '#d8b880', ...cfg }));
function counter(W, t0, t1, max, prefix) {
  if (!t1 || t1 <= t0) return;
  const c = _canvas(512, 160), x = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62 * 160 / 512), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false, fog: false })); m.renderOrder = 998; m.visible = false;
  W.scene.add(W.camera); W.camera.add(m); m.position.set(0, 0.36, -1.4);
  W.extras.push((t) => {
    const u = (t - t0) / (t1 - t0); m.visible = u >= 0 && u <= 1.25; if (!m.visible) return;
    const n = Math.max(1, Math.min(max, Math.round(max * Math.min(1, u)))); x.clearRect(0, 0, 512, 160); x.font = 'bold 68px Inter, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const label = `${prefix} ${n}`; x.lineWidth = 18; x.strokeStyle = '#000'; x.strokeText(label, 256, 84); x.fillStyle = n >= max ? '#ff3a2a' : '#ffd21f'; x.fillText(label, 256, 84); tex.needsUpdate = true;
  });
}
function cell(W, ox) {
  const g = new THREE.Group(); g.position.set(ox, 0, 0);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(8, .1, 7), new THREE.MeshStandardMaterial({ color: '#5a5a5e', roughness: 1 })); floor.position.y = .05; floor.receiveShadow = true; g.add(floor);
  const wallM = new THREE.MeshStandardMaterial({ color: '#7a7a80', roughness: 1 });
  for (const [bw, bh, bd, px, py, pz] of [[8, 4.6, .3, 0, 2.3, -3.4], [.3, 4.6, 7, -4, 2.3, 0], [.3, 4.6, 7, 4, 2.3, 0], [8, .3, 7, 0, 4.6, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), wallM); m.position.set(px, py, pz); g.add(m); }
  const barM = new THREE.MeshStandardMaterial({ color: '#1a1a1e', roughness: .5, metalness: .6 });
  for (let k = -3.3; k <= 3.31; k += 0.6) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4.4, 8), barM); b.position.set(k, 2.2, 1.6); g.add(b); }
  for (const y of [.4, 2.2, 4.3]) { const r = new THREE.Mesh(new THREE.BoxGeometry(8, .12, .14), barM); r.position.set(0, y, 1.6); g.add(r); }
  const winL = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), new THREE.MeshBasicMaterial({ color: 0xcfe4ff, fog: false })); winL.position.set(2.2, 3.1, -3.2); g.add(winL);
  const cot = new THREE.Mesh(new THREE.BoxGeometry(2.4, .5, 1.1), new THREE.MeshStandardMaterial({ color: '#6a4a2a', roughness: 1 })); cot.position.set(-2.2, .3, -2.6); g.add(cot);
  const sg = makeSign('SAN QUENTIN', 4.2, .8); sg.position.set(0, 4.0, -3.2); g.add(sg);
  const lamp = new THREE.PointLight(0xcfe0ff, 10, 14, 1.5); lamp.position.set(0, 3.6, 0); g.add(lamp);
  W.scene.add(g);
}

const scenes = {
  // ---------------------------------------------------- 1: hook
  1: async () => {
    reseed(401);
    const W = roadWorld({ seed: 71 });
    scatter(W, { rocks: 50, cacti: 10, bushes: 20, clear: 6 });
    const coach = makeStagecoach(W, 0, -26, -Math.PI / 2); const zc = (t) => -26 + 20 * Math.min(1, t / 2.8) * (2 - Math.min(1, t / 2.8));
    W.extras.push((t) => { coach.position.z = zc(t); });
    await addChar(W, DRIVER, 0, -25, { s: 1.1, y: 2.7, shadow: false, anim: path([{ t: 0, x: 0, z: -25 }, { t: 2.8, x: 0, z: -5 }], 1, 0) });
    await addChar(W, BART, 1.0, -3.2, { s: 1.15, shadowDx: .5, anim: { type: 'idle', sway: 1.6, swayAmp: .02 } });
    const post = new THREE.Mesh(new THREE.BoxGeometry(.2, 1.6, .2), new THREE.MeshStandardMaterial({ color: '#5a3a1c', roughness: 1 })); post.position.set(-1.7, .8, -4.6); W.scene.add(post);
    const note = makeNote(["I've labored long and hard for bread,", 'For honor and for riches,'], 'BLACK BART, THE PO8', 0.75); note.position.set(-1.7, 1.45, -4.35); W.scene.add(note);
    W.extras.push((t) => { note.rotation.z = Math.sin(t * 2.2) * 0.04; });
    const hk = makeHandkerchief(0.7); hk.position.set(1.0, 0.03, -2.0); hk.rotation.x = -Math.PI / 2; hk.rotation.z = 0.4; W.scene.add(hk);
    addDust(W, { n: 460, box: [8, 5, 12], center: [0, 2.4, -2], color: 0xd8b888, size: 0.1, opacity: .3 });
    W.cams = [
      { p0: [3.5, 1.0, 6], l0: [0, 1.6, -8], f0: 56, p1: [2.5, 1.1, 3.5], l1: [0, 1.6, -6], f1: 50 },
      { p0: [-1.3, 1.5, -1.8], l0: [-1.7, 1.5, -4.35], f0: 36, p1: [-1.5, 1.5, -2.6], l1: [-1.7, 1.5, -4.35], f1: 28 },
      { p0: [0.8, 1.9, -0.6], l0: [1.0, 1.95, -3.2], f0: 40, p1: [0.9, 1.9, -1.4], l1: [1.0, 1.95, -3.2], f1: 32 },
      { p0: [1.0, 0.9, -0.4], l0: [1.0, 0.05, -2.0], f0: 44, p1: [1.0, 0.7, -0.8], l1: [1.0, 0.05, -2.0], f1: 34 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 2: the polite masked outlaw stops the coach
  2: async () => {
    reseed(411);
    const W = roadWorld({ seed: 73 });
    scatter(W, { rocks: 40, cacti: 10, bushes: 20, clear: 6 });
    const coach = makeStagecoach(W, 0, -28, -Math.PI / 2); const zc = (t) => -28 + 22 * Math.min(1, t / 3.6) * (2 - Math.min(1, t / 3.6));
    W.extras.push((t) => { coach.position.z = zc(t); });
    await addChar(W, DRIVER, 0, -27, { s: 1.1, y: 2.7, shadow: false, anim: path([{ t: 0, x: 0, z: -27 }, { t: 3.6, x: 0, z: -5 }], 1, 0) });
    for (const [x, z, k] of [[-2.4, -3.8, 0], [2.4, -4.4, 1]]) await addChar(W, pax(k), x, z, { s: 1.0, flip: x > 0, anim: { type: 'idle', sway: 3, swayAmp: .04 } });
    await addChar(W, BART, 3.2, -1.0, { s: 1.15, shadowDx: .5, anim: path([{ t: 3.4, x: 3.2, z: -1.0 }, { t: 4.8, x: 0.2, z: -2.2 }], 5, .06) });
    addDust(W, { n: 460, box: [8, 5, 12], center: [0, 2.4, -2], color: 0xd8b888, size: 0.1, opacity: .3 });
    W.cams = [
      { p0: [0, 1.4, 8], l0: [0, 1.8, -8], f0: 56, p1: [0, 1.4, 6], l1: [0, 1.8, -5], f1: 50 },
      { p0: [5.5, 1.1, -2], l0: [0, 1.6, -4], f0: 52, p1: [4.4, 1.2, -1], l1: [0, 1.6, -3], f1: 48 },
      { p0: [0.3, 1.9, 1.2], l0: [0.2, 1.95, -2.2], f0: 40, p1: [0.3, 1.9, 0.2], l1: [0.2, 1.95, -2.2], f1: 32 },
      { p0: [-3, 3.4, 5], l0: [0, 1.5, -5], f0: 56, p1: [-2, 3.0, 3.6], l1: [0, 1.5, -4], f1: 52 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 3: 28 robberies and a poem
  3: async () => {
    reseed(421);
    const W = roadWorld({ seed: 75 });
    scatter(W, { rocks: 40, cacti: 10, bushes: 20, clear: 6 });
    const coach = makeStagecoach(W, 0, -8, -Math.PI / 2); coach.position.z = -8;
    await addChar(W, DRIVER, 0, -7, { s: 1.1, y: 2.7, shadow: false, anim: { type: 'idle', sway: 3, swayAmp: .04 } });
    for (const [x, z, k] of [[-2.6, -5.4, 0], [2.6, -6, 1]]) await addChar(W, pax(k), x, z, { s: 1.0, flip: x > 0, anim: { type: 'idle', sway: 3, swayAmp: .04 } });
    await addChar(W, BART, 0.2, -2.6, { s: 1.15, shadowDx: .5, anim: path([{ t: 0, x: 0.2, z: -2.6 }, { t: 4.2, x: 0.2, z: -2.6 }, { t: 7.5, x: 4.5, z: -9 }], 5, .06) });
    const boxM = new THREE.Mesh(new THREE.BoxGeometry(.6, .4, .4), new THREE.MeshStandardMaterial({ color: '#3a2a1a', roughness: .8 })); W.scene.add(boxM);
    W.extras.push((t) => { const ph = Math.min(1, Math.max(0, (t - 4.2) / 3.3)); boxM.position.set(0.5 + 4.3 * ph, 1.2 - 0.4 * (1 - Math.min(1, ph * 6)), -2.4 - 6.6 * ph); boxM.visible = t > 1.4; });
    const post = new THREE.Mesh(new THREE.BoxGeometry(.2, 1.6, .2), new THREE.MeshStandardMaterial({ color: '#5a3a1c', roughness: 1 })); post.position.set(-1.7, .8, -1.2); W.scene.add(post);
    const note = makeNote(["I've labored long and hard for bread,", 'For honor and for riches,'], 'BLACK BART, THE PO8', 0.75); note.position.set(-1.7, 1.45, -0.95); W.scene.add(note);
    W.extras.push((t) => { note.rotation.z = Math.sin(t * 2.2) * 0.04; });
    counter(W, FIRE.o ? FIRE.o[0] : 0, FIRE.o ? FIRE.o[1] : 0, 28, 'ROBBERY #');
    addDust(W, { n: 460, box: [8, 5, 12], center: [0, 2.4, -2], color: 0xd8b888, size: 0.1, opacity: .3 });
    W.cams = [
      { p0: [3.4, 1.0, 5], l0: [0, 1.6, -6], f0: 56, p1: [2.6, 1.1, 3.6], l1: [0, 1.6, -5], f1: 50 },
      { p0: [-1.4, 1.5, 0.6], l0: [-1.7, 1.5, -1.1], f0: 34, p1: [-1.55, 1.5, -0.1], l1: [-1.7, 1.5, -1.1], f1: 28 },
      { p0: [0.6, 1.8, 1.6], l0: [0.2, 1.9, -3.0], f0: 44, p1: [0.5, 1.8, 0.4], l1: [0.2, 1.9, -3.0], f1: 36 },
      { p0: [-3.4, 1.2, 4], l0: [0, 1.6, -7], f0: 54, p1: [-2.4, 1.3, 2.4], l1: [1.5, 1.6, -7], f1: 50 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 4: the shot, the run, the handkerchief
  4: async () => {
    reseed(431);
    const W = createWorld(dusk({ flat: 70, road: 5, roadColor: '#c8a070', seed: 77 }));
    scatter(W, { rocks: 40, cacti: 10, bushes: 20, clear: 6 });
    const coach = makeStagecoach(W, 0, -8, -Math.PI / 2);
    const driver = await addChar(W, { ...DRIVER, ...RIFLE, mouth: 'grit', brows: 'angry' }, 0, -7, { s: 1.1, y: 2.7, shadow: false, anim: { type: 'idle', sway: 3, swayAmp: .03 } });
    const tShot = FIRE.shot ?? 1.2, tRan = FIRE.ran ?? 2.4, tDrop = FIRE.drop ?? 3.2;
    addShooter(W, { mesh: driver, ux: 285, uy: -310, times: [tShot], size: 1.4, light: 1, dir: 1, intensity: 9 });
    for (const [x, z, k] of [[-2.6, -5.4, 0], [2.6, -6, 1]]) await addChar(W, pax(k), x, z, { s: 1.0, flip: x > 0, anim: { type: 'idle', sway: 3, swayAmp: .04 } });
    await addChar(W, BART, 0.4, -2.6, { s: 1.15, shadowDx: .5, anim: path([{ t: 0, x: 0.4, z: -2.6 }, { t: tRan, x: 0.4, z: -2.6 }, { t: tRan + 2.2, x: 2.2, z: -30 }], 9, .2) });
    const hk = makeHandkerchief(0.7); hk.rotation.x = -Math.PI / 2; hk.rotation.z = 0.4; hk.visible = false; W.scene.add(hk);
    W.extras.push((t) => { hk.visible = t >= tDrop; const p = Math.min(1, Math.max(0, (t - tDrop) / 0.7)); hk.position.set(0.9 + 0.2 * p, 1.4 - 1.37 * p * p, -4.2 - 0.8 * p); hk.rotation.z = 0.4 + Math.sin(t * 9) * 0.5 * (1 - p); });
    for (let i = 0; i < 4; i++) addSmoke(W, V(rr(-2, 2), rr(.4, 2), rr(-8, -2)), rr(3, 5), .25, 0xe0d0c0);
    addDust(W, { n: 460, box: [8, 5, 12], center: [0, 2.4, -4], color: 0xffd090, size: 0.1, opacity: .4 });
    W.cams = [
      { p0: [4, 1.2, 5], l0: [0, 1.8, -6], f0: 56, p1: [3, 1.3, 3.4], l1: [0, 1.8, -5], f1: 50 },
      { p0: [2.6, 2.9, -1.6], l0: [0, 3.2, -7], f0: 42, p1: [2.0, 3.0, -2.4], l1: [0, 3.2, -7], f1: 34 },
      { p0: [0.2, 1.4, 4.4], l0: [0.8, 1.8, -12], f0: 50, p1: [0.2, 1.4, 3.2], l1: [0.8, 1.8, -14], f1: 44 },
      { p0: [1.0, 0.8, -1.6], l0: [1.1, 0.05, -5.0], f0: 42, p1: [1.0, 0.7, -2.4], l1: [1.1, 0.05, -5.0], f1: 34 },
    ];
    finish(W);
  },

  // ---------------------------------------------------- 5: the clue, the arrest
  5: async () => {
    reseed(441);
    const W = createWorld(dayCfg({ flat: 90, seed: 79, hemiI: 1.0, dirI: 2.4, fog: '#d8ccb8' }));
    scatter(W, { rocks: 20, cacti: 4, bushes: 8, clear: 4, avoid: [[0, 0, 12], [40, 0, 12]] });
    // office (x=0)
    const room = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.BoxGeometry(10, .1, 8), new THREE.MeshStandardMaterial({ color: '#6a4a2a', roughness: 1 })); floor.position.y = .05; room.add(floor);
    const back = new THREE.Mesh(new THREE.BoxGeometry(10, 5, .3), new THREE.MeshStandardMaterial({ color: '#7a5a36', roughness: 1 })); back.position.set(0, 2.5, -3.6); room.add(back);
    const sideM = new THREE.MeshStandardMaterial({ color: '#6a4c2c', roughness: 1 });
    for (const sx of [-5, 5]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.3, 5, 8), sideM); m.position.set(sx, 2.5, 0); room.add(m); }
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 1.4), new THREE.MeshStandardMaterial({ color: '#4a2f16', roughness: 1 })); desk.position.set(0, .5, -1.0); desk.castShadow = true; room.add(desk);
    const lamp = new THREE.PointLight(0xffc070, 14, 14, 1.5); lamp.position.set(0, 3.6, 1); room.add(lamp);
    const swg = makeSign('WELLS FARGO', 4.4, .8); swg.position.set(0, 4.0, -3.4); room.add(swg);
    W.scene.add(room);
    const hume = await addChar(W, HUME, 0, -2.0, { s: 1.25, lift: 0.0, anim: { type: 'idle', sway: 1.4, swayAmp: .02 } });
    const hk = makeHandkerchief(0.8); hk.position.set(0.2, 1.03, -0.5); hk.rotation.x = -Math.PI / 2; hk.rotation.z = 0.2; W.scene.add(hk);
    const mag = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(.22, .035, 10, 24), new THREE.MeshStandardMaterial({ color: '#c8a030', metalness: .6, roughness: .4 })); ring.rotation.x = Math.PI / 2; const hdl = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .5, 8), new THREE.MeshStandardMaterial({ color: '#4a2f16' })); hdl.position.set(.3, 0, .2); hdl.rotation.z = Math.PI / 2; hdl.rotation.y = .6; mag.add(ring, hdl); W.scene.add(mag);
    W.extras.push((t) => { mag.position.set(0.2 + Math.sin(t * 1.3) * 0.12, 1.3, -0.4); });
    // cell (x=40)
    cell(W, 40);
    await addChar(W, { ...BART_BARE, rifle: null, armL: [-100, -150], armR: [100, -150] }, 40, 0.0, { s: 1.12, tint: new THREE.Color(0xcad4f0), anim: { type: 'idle', sway: 1.2, swayAmp: .03, bob: 1.2, bobAmp: .025 } });
    addDust(W, { n: 260, box: [6, 4, 6], center: [0, 2.2, 0], color: 0xffd8a0, size: 0.07, opacity: .4 });
    addDust(W, { n: 260, box: [6, 4, 6], center: [40, 2.2, 0], color: 0xcfe4ff, size: 0.07, opacity: .4 });
    W.cams = [
      { p0: [0, 1.9, 5.2], l0: [0, 2.0, -1.5], f0: 52, p1: [0, 1.9, 4.2], l1: [0, 2.0, -1.5], f1: 44 },
      { p0: [0.2, 1.9, 1.5], l0: [0.2, 1.0, -0.5], f0: 40, p1: [0.2, 1.7, 0.9], l1: [0.2, 1.0, -0.5], f1: 30 },
      { p0: [40, 1.9, 8.5], l0: [40, 2.2, 0], f0: 52, p1: [40, 1.9, 6.8], l1: [40, 2.2, 0], f1: 46 },
      { p0: [40.2, 1.9, 4.8], l0: [40, 1.95, 0], f0: 36, p1: [40.2, 1.9, 3.8], l1: [40, 1.95, 0], f1: 28 },
    ];
    finish(W);
  },
};

scenes[S]().then(() => { window.frame = (t, cam) => renderFrame(window.W, t, cam); window.cams = window.W.cams; }).catch((e) => { console.error(e); window.__err = String(e && e.stack || e); });
