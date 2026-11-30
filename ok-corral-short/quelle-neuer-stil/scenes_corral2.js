import {
  THREE, createWorld, scatter, makeHut, makeBarrel, makeCrate, makeWagon, makeRail, makeSign, makeCactus,
  addChar, charPoint, addDust, addSmoke, addShooter, addFlame, renderFrame, cowboy, rr, rnd, reseed,
  glowTex, radial, ctex, _canvas, finish, smokeTex,
} from './world.js';

const S = parseInt(new URLSearchParams(location.search).get('s') || '1', 10);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FIRE = window.FIRE2 || {};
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

// ===================================================== new-style props
const F = FIRE;
const SETS = [...[-160, -120, -80, -40, 0, 40, 60, 80, 120, 160].map((x) => [x, 0, 18]), [40, -60, 18], [0, -60, 18], [0, -80, 24]];
const fget = (k, d) => (F[k] !== undefined ? F[k] : d);
function paperTex(w, h, drawFn) { const c = _canvas(w, h), x = c.getContext('2d'); x.fillStyle = '#efe0b8'; x.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(120,80,30,${rr(.03, .12)})`; x.fillRect(rr(0, w), rr(0, h), rr(2, 16), rr(2, 8)); } drawFn(x, w, h); return ctex(c); }
function makeMap(W, ox) {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 5, .3), new THREE.MeshStandardMaterial({ color: '#3a2a1a', roughness: 1 })); wall.position.set(ox, 2.5, -0.3); W.scene.add(wall);
  const tex = paperTex(480, 700, (x, w, h) => {
    x.strokeStyle = '#6a4a22'; x.lineWidth = 10; x.strokeRect(8, 8, w - 16, h - 16);
    x.fillStyle = '#d8c490'; x.strokeStyle = '#7a5a2a'; x.lineWidth = 5; x.beginPath(); x.moveTo(90, 150); x.lineTo(390, 150); x.lineTo(390, 230); x.lineTo(420, 290); x.lineTo(390, 560); x.lineTo(250, 600); x.lineTo(100, 560); x.lineTo(90, 150); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#4a2f16'; x.font = 'bold 40px Georgia, serif'; x.textAlign = 'center'; x.fillText('ARIZONA', 240, 70); x.fillText('TERRITORY', 240, 116); x.font = 'italic 34px Georgia, serif'; x.fillText('1881', 240, 660);
    x.setLineDash([10, 12]); x.strokeStyle = '#8a2a1a'; x.lineWidth = 4; x.beginPath(); x.moveTo(150, 230); x.quadraticCurveTo(230, 300, 300, 470); x.stroke();
    x.setLineDash([]); x.fillStyle = '#8a2a1a'; x.font = 'bold 28px Georgia, serif'; x.textAlign = 'left'; x.fillText('TOMBSTONE', 190, 520);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 5.54), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(ox, 2.6, -0.1); W.scene.add(m);
  const pin = new THREE.Group(); const head = new THREE.Mesh(new THREE.SphereGeometry(.22, 16, 12), new THREE.MeshBasicMaterial({ color: 0xd8282b })); const nd = new THREE.Mesh(new THREE.CylinderGeometry(.03, .01, .5, 6), new THREE.MeshBasicMaterial({ color: 0xcccccc })); nd.position.y = -.35; head.position.y = 0; pin.add(head, nd); W.scene.add(pin);
  const tp = fget('pin', 2.4);
  W.extras.push((t) => { const p = Math.min(1, Math.max(0, (t - tp) / 0.35)); pin.position.set(ox - 0.05 + 0.0, 0.6 + 3.6 * (1 - p * p) + 0.0, 0.0); const bx = ox + (0.0); pin.position.set(ox - 1.9 + (300 / 480) * 3.8, 2.6 + 2.77 - (470 / 700) * 5.54 + 0.3 + (1 - p * p) * 3.5, 0.15); if (t > tp + 0.35) pin.position.y += Math.abs(Math.sin((t - tp - 0.35) * 14)) * 0.12 * Math.exp(-(t - tp - 0.35) * 5); });
  const lamp = new THREE.PointLight(0xffe0b0, 10, 12, 1.5); lamp.position.set(ox, 3.5, 3); W.scene.add(lamp);
}
function makeStopwatch(W, ox) {
  const g = new THREE.Group(); g.position.set(ox, 2.0, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, .14, 16, 48), new THREE.MeshStandardMaterial({ color: '#d0a838', metalness: .7, roughness: .3 })); g.add(ring);
  const c = _canvas(512, 512), x = c.getContext('2d'); x.fillStyle = '#f6f0e0'; x.beginPath(); x.arc(256, 256, 250, 0, 6.3); x.fill(); x.strokeStyle = '#111'; x.lineWidth = 8; x.stroke();
  for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30; const r0 = i % 5 === 0 ? 205 : 225; x.lineWidth = i % 5 === 0 ? 8 : 3; x.beginPath(); x.moveTo(256 + Math.sin(a) * r0, 256 - Math.cos(a) * r0); x.lineTo(256 + Math.sin(a) * 240, 256 - Math.cos(a) * 240); x.stroke(); }
  x.fillStyle = '#111'; x.font = 'bold 44px Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [n, a] of [[60, 0], [15, 90], [30, 180], [45, 270]]) { const r = 170, an = a * Math.PI / 180; x.fillText(String(n === 60 ? '60' : n), 256 + Math.sin(an) * r, 256 - Math.cos(an) * r); }
  x.fillStyle = 'rgba(220,40,40,.35)'; x.beginPath(); x.moveTo(256, 256); x.arc(256, 256, 240, -Math.PI / 2, Math.PI / 2); x.closePath(); x.fill();
  const face = new THREE.Mesh(new THREE.CircleGeometry(1.24, 48), new THREE.MeshBasicMaterial({ map: ctex(c), toneMapped: false })); face.position.z = .02; g.add(face);
  const hand = new THREE.Group(); const h = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.1, .05), new THREE.MeshBasicMaterial({ color: 0xc8282b })); h.position.y = .45; hand.add(h); hand.position.z = .06; g.add(hand);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(.18, .22, .4, 16), new THREE.MeshStandardMaterial({ color: '#d0a838', metalness: .7, roughness: .3 })); knob.position.y = 1.5; g.add(knob);
  W.scene.add(g);
  const [t0, t1] = fget('watch', [3.0, 5.0]);
  W.extras.push((t) => { const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))); hand.rotation.z = -Math.PI * u; g.rotation.y = Math.sin(t * 1.3) * 0.12; g.position.y = 2.0 + Math.sin(t * 2.2) * 0.05; });
  const back = new THREE.Mesh(new THREE.BoxGeometry(14, 8, .3), new THREE.MeshStandardMaterial({ color: '#2a2a3a', roughness: 1 })); back.position.set(ox, 3, -1.2); W.scene.add(back);
  const lamp = new THREE.PointLight(0xfff0d0, 14, 12, 1.5); lamp.position.set(ox + 2, 4, 4); W.scene.add(lamp);
}
function makeCalendar(W, ox, month, year, day, shotKey) {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 5, .3), new THREE.MeshStandardMaterial({ color: '#5a4a3a', roughness: 1 })); wall.position.set(ox, 2.5, -0.3); W.scene.add(wall);
  const tex = paperTex(480, 600, (x, w, h) => {
    x.fillStyle = '#a82a22'; x.fillRect(0, 0, w, 120); x.fillStyle = '#fff'; x.font = 'bold 66px Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(month, w / 2, 48); x.font = 'bold 44px Arial Black, sans-serif'; x.fillText(String(year), w / 2, 94);
    x.fillStyle = '#2a1a0a'; x.font = 'bold 30px Arial Black, sans-serif'; ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach((d, i) => x.fillText(d, 44 + i * 65, 150));
    x.font = '34px Georgia, serif'; for (let i = 0; i < 31; i++) { const col = (i + 2) % 7, row = Math.floor((i + 2) / 7); x.fillText(String(i + 1), 44 + col * 65, 205 + row * 72); }
  });
  const cal = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); cal.position.set(ox, 2.5, -0.1); W.scene.add(cal);
  const col = (day + 1) % 7, row = Math.floor((day + 1) / 7);
  const circ = new THREE.Mesh(new THREE.RingGeometry(.2, .26, 32), new THREE.MeshBasicMaterial({ color: 0xe02020, toneMapped: false })); circ.position.set(ox - 1.6 + (44 + col * 65) / 480 * 3.2, 2.5 + 2 - (205 + row * 72) / 600 * 4, -0.05); W.scene.add(circ);
  const at = fget(shotKey, 0);
  W.extras.push((t) => { const p = Math.min(1, Math.max(0, (t - at) / 0.3)); circ.visible = t >= at; circ.scale.setScalar(0.1 + 1.1 * p + 0.15 * Math.sin(Math.max(0, t - at) * 8) * (1 - p * 0.0)); });
  const lamp = new THREE.PointLight(0xffe0b0, 10, 12, 1.5); lamp.position.set(ox, 3.5, 3); W.scene.add(lamp);
}
function overlayTxt(W, t0, t1, text, color, w, y) {
  if (!(t1 > t0)) return;
  const c = _canvas(512, 160), x = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  x.font = 'bold 84px Inter, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 18; x.strokeStyle = '#000'; x.strokeText(text, 256, 84); x.fillStyle = color; x.fillText(text, 256, 84); tex.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 160 / 512), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false, fog: false })); m.renderOrder = 998; m.visible = false;
  W.scene.add(W.camera); W.camera.add(m); m.position.set(0, y, -1.4);
  W.extras.push((t) => { const u = (t - t0) / (t1 - t0); m.visible = u >= 0 && u <= 1; if (m.visible) m.scale.setScalar(1 + 0.1 * Math.sin(Math.min(1, u * 8) * Math.PI)); });
}
function counterOv(W, t0, t1, max, prefix, w = 0.56, y = 0.36) {
  if (!(t1 > t0)) return;
  const c = _canvas(512, 160), x = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 160 / 512), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false, fog: false })); m.renderOrder = 998; m.visible = false;
  W.scene.add(W.camera); W.camera.add(m); m.position.set(0, y, -1.4);
  W.extras.push((t) => { const u = (t - t0) / (t1 - t0); m.visible = u >= 0 && u <= 1.2; if (!m.visible) return; const n = Math.max(1, Math.min(max, Math.round(max * Math.min(1, u)))); x.clearRect(0, 0, 512, 160); x.font = 'bold 68px Inter, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const label = `${prefix} ${n}`; x.lineWidth = 18; x.strokeStyle = '#000'; x.strokeText(label, 256, 84); x.fillStyle = n >= max ? '#ff3a2a' : '#ffd21f'; x.fillText(label, 256, 84); tex.needsUpdate = true; });
}
function nameTag(W, mesh, text, t0, dy = 1.25) {
  const c = _canvas(512, 128), x = c.getContext('2d'); x.fillStyle = 'rgba(20,10,5,.88)'; x.roundRect ? x.roundRect(4, 4, 504, 120, 24) : x.rect(4, 4, 504, 120); x.fill(); x.strokeStyle = '#ffd21f'; x.lineWidth = 6; x.stroke();
  x.fillStyle = '#ffd21f'; x.font = 'bold 54px Inter, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 54; while (x.measureText(text).width > 470 && fs > 20) { fs -= 2; x.font = `bold ${fs}px Inter, Arial Black, sans-serif`; } x.fillText(text, 256, 66);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .55), new THREE.MeshBasicMaterial({ map: ctex(c), transparent: true, toneMapped: false, depthTest: false })); m.renderOrder = 50; m.visible = false; W.scene.add(m);
  W.extras.push((t) => { m.visible = t >= t0; if (!m.visible) return; const p = Math.min(1, (t - t0) / 0.25); m.position.set(mesh.position.x, 0.55 + dy * 0.2 + 0.4 * p, mesh.position.z + 0.4); m.scale.setScalar(0.4 + 0.6 * p); m.lookAt(W.camera.position.x, m.position.y, W.camera.position.z); });
}
function questionMark(W, mesh, t0, t1) {
  const c = _canvas(128, 128), x = c.getContext('2d'); x.font = 'bold 110px Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 14; x.strokeStyle = '#000'; x.strokeText('?', 64, 70); x.fillStyle = '#ffd21f'; x.fillText('?', 64, 70);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex(c), transparent: true, depthTest: false, toneMapped: false })); sp.renderOrder = 60; sp.visible = false; W.scene.add(sp);
  W.extras.push((t) => { sp.visible = t >= t0 && t <= t1; if (sp.visible) { sp.position.set(mesh.position.x, mesh.position.y + 1.55 + Math.sin(t * 6 + mesh.position.x) * 0.08, mesh.position.z); sp.scale.setScalar(0.55 + 0.08 * Math.sin(t * 9)); } });
}
function makeCameraProp(W, ox) {
  const g = new THREE.Group(); g.position.set(ox, 0, 0);
  const wood = new THREE.MeshStandardMaterial({ color: '#6a4a2a', roughness: .8 }), blk = new THREE.MeshStandardMaterial({ color: '#111', roughness: .9 }), brass = new THREE.MeshStandardMaterial({ color: '#c8a030', metalness: .7, roughness: .35 });
  for (const [a, b] of [[-.6, .3], [.6, .3], [0, -.6]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 1.7, 8), wood); l.position.set(a, .85, b); l.rotation.z = a * -0.25; l.rotation.x = b * 0.25; g.add(l); }
  const box = new THREE.Mesh(new THREE.BoxGeometry(.9, .8, 1.1), wood); box.position.set(0, 1.85, 0); g.add(box);
  const bel = new THREE.Mesh(new THREE.BoxGeometry(.7, .6, .6), blk); bel.position.set(0, 1.85, .75); g.add(bel);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(.22, .26, .35, 20), brass); lens.rotation.x = Math.PI / 2; lens.position.set(0, 1.85, 1.2); g.add(lens);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(.18, 20), new THREE.MeshBasicMaterial({ color: 0x5a7aa0 })); glass.position.set(0, 1.85, 1.38); g.add(glass);
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.0, .7, .9), blk); cloth.position.set(0, 2.2, -.7); g.add(cloth);
  W.scene.add(g);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); flash.position.set(ox, 1.9, 1.6); flash.visible = false; W.scene.add(flash);
  const times = fget('camFlash', [2.0, 2.6, 3.2]);
  W.extras.push((t) => { const act = times.some((tt) => t >= tt && t < tt + 0.12); flash.visible = act; flash.scale.setScalar(act ? 3.5 : 0.1); });
  const lamp = new THREE.PointLight(0xffe0b0, 10, 14, 1.5); lamp.position.set(ox + 2, 3, 4); W.scene.add(lamp);
}
function makeGavel(W, x, y, z, times) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .7, 8), new THREE.MeshStandardMaterial({ color: '#6a4a2a', roughness: .8 })); handle.rotation.z = Math.PI / 2; handle.position.x = .35;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .36, 16), new THREE.MeshStandardMaterial({ color: '#4a2f16', roughness: .8 })); head.rotation.x = Math.PI / 2; head.position.x = .72;
  const arm = new THREE.Group(); arm.add(handle, head); g.add(arm); W.scene.add(g);
  const block = new THREE.Mesh(new THREE.BoxGeometry(.5, .12, .5), new THREE.MeshStandardMaterial({ color: '#4a2f16' })); block.position.set(x + 0.7, y - 0.1, z); W.scene.add(block);
  W.extras.push((t) => { let a = 0.9; for (const tt of times) { const d = t - tt; if (d >= -0.25 && d < 0) a = 0.9 - 1.0 * ((d + 0.25) / 0.25) * 0.9 + 0 + 0.0; else if (d >= 0 && d < 0.3) a = -0.1 + 0.9 * (d / 0.3); } arm.rotation.z = a; g.position.set(x, y + 0.15, z); });
}
function makeBilliard(W, ox, oz) {
  const g = new THREE.Group(); g.position.set(ox, 0, oz);
  const felt = new THREE.Mesh(new THREE.BoxGeometry(3.4, .18, 1.8), new THREE.MeshStandardMaterial({ color: '#1f6a3a', roughness: 1 })); felt.position.y = 1.0; g.add(felt);
  const rm = new THREE.MeshStandardMaterial({ color: '#4a2a12', roughness: .8 });
  for (const [bw, bd, px, pz] of [[3.6, .22, 0, .96], [3.6, .22, 0, -.96], [.22, 1.7, 1.76, 0], [.22, 1.7, -1.76, 0]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(bw, .3, bd), rm); r.position.set(px, 1.08, pz); g.add(r); }
  for (const lx of [-1.6, 1.6]) for (const lz of [-.8, .8]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 1.0, 10), rm); l.position.set(lx, .5, lz); g.add(l); }
  const cols = [0xf4f0e6, 0xd8282b, 0xffd21f, 0x2f6fb0, 0x111111, 0xe07a1a, 0x4a9a3a];
  cols.forEach((c, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(.09, 14, 10), new THREE.MeshStandardMaterial({ color: c, roughness: .3 })); b.position.set(-.8 + (i % 4) * .35, 1.18, -.3 + Math.floor(i / 4) * .45); g.add(b); });
  const cue = new THREE.Mesh(new THREE.CylinderGeometry(.025, .04, 1.9, 8), new THREE.MeshStandardMaterial({ color: '#c8a064' })); cue.rotation.z = Math.PI / 2.4; cue.rotation.y = .3; cue.position.set(-1.9, 1.5, .5); g.add(cue);
  const lamp = new THREE.PointLight(0xffd8a0, 16, 12, 1.4); lamp.position.set(0, 3.4, 0); g.add(lamp);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(.9, .5, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#2a5a3a', side: THREE.DoubleSide })); shade.position.set(0, 3.1, 0); g.add(shade);
  W.scene.add(g);
}
function makeNewspaper(W, ox) {
  const tex = paperTex(480, 640, (x, w, h) => {
    x.fillStyle = '#2a1a0a'; x.textAlign = 'center'; x.font = 'bold 44px Georgia, serif'; x.fillText('THE TOMBSTONE', w / 2, 64); x.fillText('EPITAPH', w / 2, 112); x.fillRect(30, 130, w - 60, 4);
    x.font = 'bold 70px Impact, Arial Black, sans-serif'; x.fillStyle = '#8a1a1a'; x.fillText('GUNFIGHT', w / 2, 220); x.font = 'bold 42px Impact, sans-serif'; x.fillText('ON FREMONT STREET', w / 2, 270);
    x.fillStyle = '#4a3a22'; for (let i = 0; i < 14; i++) x.fillRect(40 + (i % 2) * 8, 310 + i * 22, w - 80 - (i % 3) * 40, 8);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 4.0), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false })); m.position.set(ox, 2.2, 0); W.scene.add(m);
  const t0 = fget('news', 0);
  W.extras.push((t) => { const u = Math.min(1, Math.max(0, (t - t0) / 0.6)); const e = 1 - (1 - u) * (1 - u); m.rotation.z = (1 - e) * 5.5; m.rotation.y = Math.sin(t * 1.2) * 0.08; m.scale.setScalar(0.1 + 0.9 * e); m.visible = t >= t0 - 0.05; });
  const back = new THREE.Mesh(new THREE.BoxGeometry(14, 8, .3), new THREE.MeshStandardMaterial({ color: '#3a2a3a', roughness: 1 })); back.position.set(ox, 3, -1.2); W.scene.add(back);
  const lamp = new THREE.PointLight(0xffe0b0, 12, 12, 1.5); lamp.position.set(ox + 2, 4, 4); W.scene.add(lamp);
}
function streetSet(W, ox, oz, names, cols0) {
  const cols = cols0 || ['#c8a070', '#d6b080', '#b8926a', '#d0b890', '#c0a078'];
  [3, -4, -11, -18].forEach((z, k) => { building(W, ox - 7.6, oz + z, Math.PI / 2, 6.5, 4 + (k % 3) * .6, 6, cols[k % 5], names[k % names.length], k + 300 + Math.abs(ox)); building(W, ox + 7.6, oz + z + 1, -Math.PI / 2, 6.5, 4.2 + ((k + 1) % 3) * .5, 6, cols[(k + 2) % 5], names[(k + 2) % names.length], k + 310 + Math.abs(ox)); });
}
const SHOT = (W, id, p0, l0, f0, p1, l1, f1) => { W.shotCams[id] = { p0, l0, f0, p1: p1 || p0, l1: l1 || l0, f1: f1 ?? f0 }; };

// ===================================================== world 1 (day): hook + town + calendar + cowboys
async function world1() {
  reseed(501);
  const W = createWorld(midday({ flat: 230, seed: 41 })); W.shotCams = {};
  scatter(W, { rocks: 30, cacti: 8, bushes: 12, clear: 10, spread: 200, avoid: SETS });
  // D: duel walk (0,0)
  building(W, -7.6, -8, Math.PI / 2, 7, 4.6, 6.5, '#c8a070', 'HOTEL', 401); building(W, 7.6, -9, -Math.PI / 2, 7, 4.8, 6.5, '#d6b080', 'SALOON', 402);
  W.scene.add(makeBarrel(-5, 0, 1.1), makeCrate(5, -1, 1, .3));
  const we = fget('walkEnd', 1.8); const walkers = [[WYATT, -0.2], [VIRGIL, -1.6], [MORGAN, 1.2], [DOC, 2.6]];
  let i = 0; for (const [o, x] of walkers) { await addChar(W, o, x, 6, { s: 1.12, shadowDx: .6, anim: path([{ t: 0, x: x * 0.7, z: -11 - (i % 2) }, { t: we, x, z: 1.5 + (i % 2) * 0.8 }], 6, .1) }); i++; }
  SHOT(W, 'h1', [0, 0.8, 9], [0, 2.0, 0], 58, [0, 1.0, 6.0], [0, 2.0, 0], 48);
  // M: map (40,0)
  makeMap(W, 40); SHOT(W, 'h2', [40, 2.6, 9.2], [40, 2.6, 0], 44, [40.2, 2.3, 6.6], [40.3, 2.3, 0], 38);
  // T: stopwatch (80,0)
  makeStopwatch(W, 80); { const [a, b] = fget('watch', [3.0, 5.0]); stopwatch(W, a, b); } SHOT(W, 'h3', [80, 2.0, 7.4], [80, 2.0, 0], 40, [80, 2.0, 5.4], [80, 2.0, 0], 34);
  // S: corral sign (-40,0)
  { const cc = makeHut(W, { w: 9, h: 4.6, d: 6, color: '#b88a5a', windowGlow: false, seed: 73 }); cc.position.set(-40, 0, -6); W.scene.add(cc);
    const sg = makeSign('O.K. CORRAL', 6.6, 1.3); sg.position.set(-40, 5.9, -2.9); W.scene.add(sg); W.scene.add(makeRail(-44, -1, 3.6, 0), makeBarrel(-37, -1.4, 1.1), makeCrate(-36, -1, 1, .3));
    const xm = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.2), new THREE.MeshBasicMaterial({ map: (() => { const c = _canvas(512, 160), g = c.getContext('2d'); g.strokeStyle = '#ff2a2a'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(40, 20); g.lineTo(472, 140); g.moveTo(472, 20); g.lineTo(40, 140); g.stroke(); return ctex(c); })(), transparent: true, depthTest: false, toneMapped: false })); xm.position.set(-40, 5.9, -2.7); xm.renderOrder = 5; xm.visible = false; W.scene.add(xm);
    const xa = fget('xAt', 5.2); W.extras.push((t) => { xm.visible = t >= xa; }); }
  SHOT(W, 'h4', [-40, 3.6, 12.5], [-40, 4.2, -3], 56, [-40, 3.8, 10.5], [-40, 4.8, -3], 52);
  SHOT(W, 'h5', [-40, 5.2, 7.8], [-40, 5.9, -2.9], 40, [-40, 5.8, 5.6], [-40, 5.9, -2.9], 34);
  // L: the real lot (-80,0)
  { const fly = makeHut(W, { w: 6, h: 4.2, d: 5, color: '#d6c0a0', windowGlow: false, seed: 74 }); fly.position.set(-87.2, 0, -2); fly.rotation.y = Math.PI / 2; W.scene.add(fly);
    const fs = makeSign("FLY'S PHOTO", 4.6, 1.0); fs.position.set(-84.0, 5.2, -2); fs.rotation.y = Math.PI / 2; W.scene.add(fs);
    const wall = makeHut(W, { w: 6, h: 3.8, d: 5, color: '#c8a070', windowGlow: false, seed: 75 }); wall.position.set(-72.8, 0, -2); wall.rotation.y = -Math.PI / 2; W.scene.add(wall);
    const bk = makeHut(W, { w: 9, h: 4.4, d: 5, color: '#b8926a', windowGlow: false, seed: 76 }); bk.position.set(-80, 0, -14); W.scene.add(bk); }
  SHOT(W, 'h6', [-80, 1.6, 17], [-80, 2.4, -6], 56, [-80, 1.6, 12], [-80, 2.4, -6], 52);
  // G: Tombstone arch (-120,0)
  streetSet(W, -120, 0, ['STORE', 'HOTEL', 'SALOON', 'BANK']);
  { const sg = makeSign('TOMBSTONE', 9, 1.6); sg.position.set(-120, 7.4, -6); W.scene.add(sg); for (const px of [-4.6, 4.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.4, 7, .4), new THREE.MeshStandardMaterial({ color: '#4a2f16', roughness: 1 })); p.position.set(-120 + px, 3.5, -6); p.castShadow = true; W.scene.add(p); } }
  SHOT(W, 't1', [-120, 1.2, 12], [-120, 4, -6], 56, [-120, 5.2, 9.5], [-120, 5.2, -6], 52);
  // C: calendar October (120,0)
  makeCalendar(W, 120, 'OCTOBER', 1881, 26, 'calOct'); SHOT(W, 't2', [120, 2.5, 8.6], [120, 2.5, 0], 40, [120, 2.5, 6.6], [120, 2.5, 0], 34);
  // F: Fremont street walk (-160,0)
  streetSet(W, -160, 0, ['HOTEL', 'STORE', 'SALOON', 'LIVERY']);
  { const post = new THREE.Mesh(new THREE.BoxGeometry(.2, 2.4, .2), new THREE.MeshStandardMaterial({ color: '#4a2f16' })); post.position.set(-157, 1.2, -2); W.scene.add(post); const fs2 = makeSign('FREMONT ST', 2.8, .7); fs2.position.set(-157, 2.7, -1.9); W.scene.add(fs2); }
  const [fw0, fw1] = fget('fWalk', [9, 16]); i = 0;
  for (const [o, x] of [[WYATT, -0.4], [VIRGIL, -1.9], [MORGAN, 1.1], [DOC, 2.5]]) { await addChar(W, o, -160 + x, 6, { s: 1.12, shadowDx: .6, anim: path([{ t: fw0, x: -160 + x * 0.6, z: -24 - (i % 2) }, { t: fw1, x: -160 + x, z: 3.5 - (i % 2) * .8 }], 5, .07) }); i++; }
  SHOT(W, 't3', [-160, 1.5, 11], [-160, 2.0, -8], 56, [-160, 1.5, 8.5], [-160, 2.0, -6], 50);
  SHOT(W, 't4', [-156, 0.9, 5], [-160, 1.7, -4], 52, [-157, 1.0, 3.2], [-160, 1.7, -2], 46);
  // K: cowboys on a porch (40,-60)
  { const sal = makeHut(W, { w: 9, h: 4.4, d: 6, color: '#a88a64', windowGlow: false, seed: 77 }); sal.position.set(40, 0, -68); W.scene.add(sal); const ss = makeSign('SALOON', 5, 1); ss.position.set(40, 5.3, -64.9); W.scene.add(ss);
    const porch = new THREE.Mesh(new THREE.BoxGeometry(9, .25, 2.4), new THREE.MeshStandardMaterial({ color: '#6a4a22', roughness: 1 })); porch.position.set(40, .12, -63.4); W.scene.add(porch); W.scene.add(makeBarrel(36.4, -62.4, 1.1), makeBarrel(43.6, -62.6, 1.0), makeRail(40, -60, 7, 0)); }
  for (const [k, x, z, f] of [[0, 38.0, -62.4, false], [1, 39.6, -62.0, false], [2, 41.4, -62.2, true], [3, 43.0, -62.6, true]]) await addChar(W, cb(k, { ...RIFLE }), x, z, { s: 1.0, flip: f, y: 0.25, anim: { type: 'idle', sway: 3, swayAmp: .04 } });
  addSmoke(W, V(40, 1, -60), 5, .2, 0xe0d0b0);
  SHOT(W, 't5', [40, 1.6, -52], [40, 1.8, -64], 52, [38.4, 1.5, -55], [40, 1.8, -64], 46);
  SHOT(W, 't6', [40.4, 1.8, -57.4], [40.4, 1.8, -63], 36, [40.4, 1.8, -58.4], [40.4, 1.8, -63], 28);
  addDust(W, { n: 600, box: [8, 5, 10], center: [0, 2.4, 2], color: 0xd8b888, size: 0.1, opacity: .3 });
  finish(W);
}

// ===================================================== world 2 (day): lot standoff + fight, diagram, studio camera, six doors
async function world2() {
  reseed(511);
  const W = createWorld(midday({ flat: 230, seed: 44, cam: [0, 2, 12] })); W.shotCams = {};
  scatter(W, { rocks: 30, cacti: 8, bushes: 12, clear: 10, spread: 200, avoid: SETS });
  const fly = makeHut(W, { w: 9, h: 4.4, d: 6, color: '#d6c0a0', windowGlow: false, seed: 121 }); fly.position.set(-7.2, 0, 0); fly.rotation.y = Math.PI / 2; W.scene.add(fly);
  const fs = makeSign("FLY'S PHOTO", 4.8, 1.0); fs.position.set(-4.0, 5.2, 0); fs.rotation.y = Math.PI / 2; W.scene.add(fs);
  const other = makeHut(W, { w: 9, h: 4.0, d: 6, color: '#c8a070', windowGlow: false, seed: 122 }); other.position.set(7.2, 0, 0); other.rotation.y = -Math.PI / 2; W.scene.add(other);
  const back = makeHut(W, { w: 9, h: 4.4, d: 5, color: '#b8926a', windowGlow: false, seed: 123 }); back.position.set(0, 0, -14); W.scene.add(back);
  W.scene.add(makeBarrel(-3.2, 2.6, 1.1), makeCrate(3.0, -0.6, 1, .3), makeCrate(3.4, -0.6, .8, .5));
  const falls = F.falls || []; const law = [[WYATT, -1.3, 6.8], [VIRGIL, -0.2, 7.4], [MORGAN, 0.9, 6.7], [DOC, 2.0, 7.2]];
  const cows = [[cb(0, { ...RIFLE }), -1.4, -2.5, 'ike'], [cb(1, { ...RIFLE }), -0.4, -3.2, 'billy'], [cb(2, { ...RIFLE, mustache: '#c43a1a' }), 0.7, -2.6, 'tom'], [cb(3, { ...RIFLE, bandana: '#2f6fb0' }), 1.8, -3.0, 'frank']];
  const [q0, q1] = fget('qm', [0, 0]); const meshes = {}; let si = 0;
  for (const [o, x, z] of law) { const m = await addChar(W, o, x, z, { s: 1.12, shadowDx: .5, anim: { type: 'idle', sway: 5, swayAmp: .03 } }); questionMark(W, m, q0, q1); addShooter(W, { mesh: m, ux: 285, uy: -310, times: (F.shooters && F.shooters[si]) || [], size: 1.1, light: si < 2 ? 1 : 0, dir: 1 }); si++; }
  let ci = 0;
  for (const [o, x, z, nm] of cows) {
    let anim = { type: 'idle', sway: 5, swayAmp: .03 };
    if (nm === 'ike') anim = path([{ t: 0, x, z }, { t: fget('ikeRun', 99), x, z }, { t: fget('ikeRun', 99) + 2.2, x: 5.5, z: -9 }], 9, .2);
    else { const fi = nm === 'billy' ? 0 : nm === 'tom' ? 1 : 2; if (falls[fi] !== undefined) anim = { type: 'idle', sway: 5, swayAmp: .03, fallAt: falls[fi], fallDir: nm === 'frank' ? -1 : 1 }; }
    const m = await addChar(W, o, x, z, { s: 1.0, flip: true, shadowDx: .5, anim }); meshes[nm] = m; questionMark(W, m, q0, q1);
    addShooter(W, { mesh: m, ux: 285, uy: -310, times: (F.shooters && F.shooters[4 + ci]) || [], size: 1.0, light: 0, dir: -1 }); ci++;
  }
  const nm = fget('names', [99, 99, 99]); nameTag(W, meshes.billy, 'BILLY CLANTON', nm[0]); nameTag(W, meshes.tom, 'TOM McLAURY', nm[1]); nameTag(W, meshes.frank, 'FRANK McLAURY', nm[2]);
  const sc = fget('shotCounter', [0, 0]); counterOv(W, sc[0], sc[1], 30, 'SHOT #'); const wd = fget('wounded', [0, 0]); overlayTxt(W, wd[0], wd[1], '3 WOUNDED', '#ff3a2a', 0.5, 0.36);
  for (let k = 0; k < 7; k++) addSmoke(W, V(rr(-3, 3), rr(.4, 2.4), rr(-3, 7)), rr(3, 5), .3, 0xe0d0c0);
  W.extras.push((t) => { fly.position.x = -7.2 + (W.activeFlashes > 0 ? Math.sin(t * 90) * 0.006 : 0); });
  addDust(W, { n: 520, box: [4, 5, 10], center: [0, 2.4, 2], color: 0xd8b888, size: 0.1, opacity: .3 });
  SHOT(W, 'l4', [0.4, 1.7, 2.8], [0.4, 1.8, -4], 44, [0.3, 1.7, 1.4], [0.4, 1.8, -4], 36);
  SHOT(W, 'f1', [0, 1.7, 13.5], [0, 2.0, 0], 56, [0, 1.5, 11], [0, 2.0, 0], 50);
  SHOT(W, 'f2', [0, 1.5, 12], [0, 1.2, 0], 58, [0, 1.2, 6.5], [0, 0.8, 0.5], 48);
  SHOT(W, 'f3', [-1, 1.6, 9], [-0.8, 0.6, -1], 50, [-0.8, 1.3, 6.5], [-0.8, 0.5, -2.2], 44);
  SHOT(W, 'f4', [0.4, 1.6, 10.8], [0.4, 1.8, 7], 46, [0.4, 1.7, 9.6], [0.4, 1.8, 7], 38);
  // D2: diagram from above (60,0)
  { const board = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), new THREE.MeshBasicMaterial({ map: paperTex(768, 576, (x, w, h) => { x.strokeStyle = '#6a4a22'; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16); x.fillStyle = '#b8a888'; x.fillRect(110, 40, 140, 500); x.fillRect(518, 40, 140, 500); x.fillStyle = '#4a3a22'; x.font = 'bold 24px Georgia, serif'; x.textAlign = 'center'; x.fillText("FLY'S STUDIO", 180, 300); x.fillText('BUILDING', 588, 300); x.fillStyle = '#7a6a4a'; x.fillRect(270, 40, 228, 500); x.fillStyle = '#2a1a0a'; x.font = 'bold 22px Georgia, serif'; x.fillText('NARROW LOT', 384, 560); }), toneMapped: false })); board.rotation.x = -Math.PI / 2; board.position.set(60, 0.05, 0); W.scene.add(board);
    const toks = []; for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.33, .33, .2, 20), new THREE.MeshBasicMaterial({ color: 0x2f6fb0 })); b.position.set(59 - 1.5 + k * 1.0, 0.2, 3.4); W.scene.add(b); toks.push([b, 0]); const r = new THREE.Mesh(new THREE.CylinderGeometry(.33, .33, .2, 20), new THREE.MeshBasicMaterial({ color: 0xd8282b })); r.position.set(59 - 1.5 + k * 1.0, 0.2, -3.4); W.scene.add(r); toks.push([r, 1]); }
    const lab = (txt, col, z) => { const c = _canvas(512, 96), g = c.getContext('2d'); g.font = 'bold 54px Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#000'; g.strokeText(txt, 256, 52); g.fillStyle = col; g.fillText(txt, 256, 52); const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, .6), new THREE.MeshBasicMaterial({ map: ctex(c), transparent: true, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.set(60, .3, z); W.scene.add(m); };
    lab('EARPS + DOC', '#7ab8ff', 4.6); lab('COWBOYS', '#ff7a6a', -4.6);
    W.extras.push((t) => { toks.forEach(([m, side], k) => { const p = Math.min(1, Math.max(0, (t - fget('diagT', 0)) / 1.6)); m.position.z = (side ? -1 : 1) * (3.4 - 1.5 * p) + Math.sin(t * 5 + k) * 0.03; }); }); }
  SHOT(W, 'l1', [60, 11, 0.01], [60, 0, 0], 40, [60, 9.5, 0.01], [60, 0, 0], 40);
  // P: studio camera (-60,0)
  { const st = makeHut(W, { w: 8, h: 4.4, d: 5, color: '#d6c0a0', windowGlow: false, seed: 131 }); st.position.set(-60, 0, -5); W.scene.add(st); const s2 = makeSign("FLY'S PHOTO", 5, 1); s2.position.set(-60, 5.3, -2.4); W.scene.add(s2); makeCameraProp(W, -60); }
  SHOT(W, 'l2', [-60.8, 2.1, 7.0], [-60, 1.9, 0], 44, [-60.3, 1.9, 5.0], [-60, 1.9, 0], 38);
  // R: six doors (0,-80)
  { const wall = new THREE.Mesh(new THREE.BoxGeometry(16, 5, .6), new THREE.MeshStandardMaterial({ color: '#b8926a', roughness: 1 })); wall.position.set(0, 2.5, -84); W.scene.add(wall);
    const doors = []; for (let k = 0; k < 6; k++) { const d = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.5, .3), new THREE.MeshStandardMaterial({ color: '#5a3a1c', roughness: 1 })); d.position.set(-6.2 + k * 2.5, 1.25, -83.6); W.scene.add(d); doors.push(d);
      const c = _canvas(128, 128), g = c.getContext('2d'); g.fillStyle = 'rgba(20,10,5,.88)'; g.beginPath(); g.arc(64, 64, 58, 0, 6.3); g.fill(); g.strokeStyle = '#ffd21f'; g.lineWidth = 8; g.stroke(); g.fillStyle = '#ffd21f'; g.font = 'bold 80px Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(k + 1), 64, 70);
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(.8, .8), new THREE.MeshBasicMaterial({ map: ctex(c), transparent: true, toneMapped: false })); sp.position.set(-6.2 + k * 2.5, 3.5, -83.6); W.scene.add(sp); }
    const sg = makeSign('O.K. CORRAL', 3.4, .8); sg.position.set(8.8, 4.2, -83.6); W.scene.add(sg);
    const [d0, d1] = fget('doors', [0, 0]); W.extras.push((t) => { doors.forEach((d, k) => { const on = t >= d0 + (d1 - d0) * k / 6; d.material.color.set(on ? '#ffb040' : '#5a3a1c'); d.material.emissive = new THREE.Color(on ? 0x5a3000 : 0x000000); }); }); overlayTxt(W, d0, d1 + 0.8, '6 DOORS', '#ffd21f', 0.5, 0.36); }
  SHOT(W, 'l3', [-6, 2.2, -71], [-6, 2.4, -84], 54, [6, 2.2, -71], [6, 2.4, -84], 54);
  finish(W);
}

// ===================================================== world 3 (night): courtroom, alley, March calendar, billiards, saloon shot
async function world3() {
  reseed(521);
  const W = createWorld(night({ flat: 230, seed: 47 })); W.shotCams = {};
  scatter(W, { rocks: 30, cacti: 8, bushes: 12, clear: 10, spread: 200, avoid: SETS });
  // courtroom (-80,0)
  { const room = new THREE.Group(); room.position.set(-80, 0, 0);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(10, .1, 8), new THREE.MeshStandardMaterial({ color: '#6a4a2a', roughness: 1 })); floor.position.y = .05; floor.receiveShadow = true; room.add(floor);
    const back = new THREE.Mesh(new THREE.BoxGeometry(10, 5, .3), new THREE.MeshStandardMaterial({ color: '#7a5a36', roughness: 1 })); back.position.set(0, 2.5, -3.6); room.add(back);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 1.2), new THREE.MeshStandardMaterial({ color: '#4a2f16', roughness: 1 })); bench.position.set(0, .6, -2); bench.castShadow = true; room.add(bench);
    const lamp = new THREE.PointLight(0xffc070, 12, 14, 1.5); lamp.position.set(0, 3.8, 1); room.add(lamp);
    const flagp = makeSign('JUSTICE', 3.2, .8); flagp.position.set(0, 4.2, -3.4); room.add(flagp); W.scene.add(room); }
  await addChar(W, { hat: '#1b1b1b', band: '#444', skin: '#e3b08a', hair: '#ddd', beard: '#eee', shirt: '#f4f0e6', vest: '#1b1b1b', neck: '#111', mouth: 'calm', brows: 'angry', hatSize: 1.05 }, -80, -1.6, { s: 1.3, lift: 0.45, anim: { type: 'idle', sway: 1.4, swayAmp: .02 } });
  makeGavel(W, -79.0, 1.4, -1.1, fget('gavel', [1.2, 2.2]));
  for (const [x, k] of [[-82.4, 0], [-77.8, 1]]) await addChar(W, { ...WYATT, rifle: null, armL: [-110, -160], armR: [110, -160], mouth: 'calm', brows: 'calm', hat: k ? '#222' : '#1b1b1b' }, x, 1.8, { s: 1.0, flip: x > -80, anim: { type: 'idle', sway: 2, swayAmp: .02 } });
  SHOT(W, 'c1', [-80, 2.0, 5.5], [-80, 2.2, -2], 50, [-80, 2.0, 4.4], [-80, 2.2, -2], 40);
  // alley (-40,0)
  building(W, -45.5, -4, Math.PI / 2, 8, 4.6, 5, '#7a6a5a', '', 101); building(W, -34.5, -4, -Math.PI / 2, 8, 4.2, 5, '#8a7a6a', '', 102);
  for (const [k, x, z, f] of [[0, -41.2, 2.5, false], [1, -39.6, 1.4, false], [2, -38.1, 2.8, true]]) await addChar(W, cb(k, { bandana: '#222', rifle: null, armL: [-110, -160], armR: [110, -160] }), x, z, { s: 1.0, flip: f, tint: new THREE.Color(0x6068a8), anim: { type: 'idle', sway: 3, swayAmp: .03 } });
  { const l2 = new THREE.PointLight(0xff9a50, 6, 10, 1.6); l2.position.set(-40, 2.6, 4); W.scene.add(l2); }
  SHOT(W, 'c2', [-40, 1.5, 7], [-40, 1.9, 1.5], 52, [-40, 1.5, 5.8], [-40, 1.9, 1.5], 44);
  // calendar March (40,0)
  makeCalendar(W, 40, 'MARCH', 1882, 18, 'calMar'); SHOT(W, 'c3', [40, 2.5, 8.6], [40, 2.5, 0], 40, [40, 2.5, 6.6], [40, 2.5, 0], 34);
  // billiards (0,-60) with Morgan
  makeBilliard(W, 0, -60);
  await addChar(W, { ...MORGAN, rifle: null, mouth: 'calm', brows: 'calm', armL: [-110, -160], armR: [100, -200] }, 0.3, -62.6, { s: 1.05, tint: new THREE.Color(0xffd8a0), anim: { type: 'idle', sway: 2, swayAmp: .02 } });
  SHOT(W, 'c4', [0.2, 1.9, -54], [0, 1.5, -61], 46, [0.2, 1.8, -56.5], [0.2, 1.5, -61], 38);
  // saloon exterior (0,0)
  { const salon = makeHut(W, { w: 8, h: 4.4, d: 6, color: '#a88a64', windowGlow: true, glowI: 9, seed: 103 }); salon.position.set(0, 0, -6); W.scene.add(salon); const ss = makeSign('CAMPBELL & HATCH', 7, 1.0); ss.position.set(0, 5.4, -2.8); W.scene.add(ss); }
  const tAt = fget('morgan', 99);
  await addChar(W, { ...MORGAN, rifle: null, mouth: 'calm', brows: 'calm', armL: [-110, -160], armR: [110, -160] }, 0.4, -2.0, { s: 1.05, tint: new THREE.Color(0xffd8a0), anim: { type: 'idle', sway: 2, swayAmp: .02, fallAt: tAt + 0.05, fallDir: 1 } });
  const killer = await addChar(W, cb(5, { bandana: '#222' }), 3.0, 6.5, { s: 1.0, flip: true, tint: new THREE.Color(0x6068a8), anim: { type: 'idle', sway: 3, swayAmp: .02 } });
  addShooter(W, { mesh: killer, ux: 285, uy: -310, times: [tAt], size: 1.4, light: 1, dir: -1, intensity: 9 });
  { const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: .35, fog: false })); gl.position.set(0.4, 1.5, -2.95); W.scene.add(gl); W.extras.push((t) => { gl.visible = t < tAt + 0.02 || Math.floor(t * 20) % 2 === 0; }); }
  SHOT(W, 'c5', [1.0, 1.7, 10], [0.6, 1.8, 1], 52, [1.0, 1.7, 8.5], [0.6, 1.8, 0], 46);
  addDust(W, { n: 360, box: [10, 5, 8], center: [0, 2.4, 2], color: 0xa0a8ff, size: 0.09, opacity: .5 });
  finish(W);
}

// ===================================================== world 4 (sunset): revenge ride, newspaper, final sign
async function world4() {
  reseed(531);
  const W = createWorld(sunset({ flat: 230, seed: 51 })); W.shotCams = {};
  scatter(W, { rocks: 40, cacti: 14, bushes: 24, clear: 10, spread: 200, avoid: SETS });
  const [r0, r1] = fget('ride', [0, 11]);
  const posse = [[WYATT, 0, 0], [{ ...VIRGIL, mouth: 'grit' }, -1.9, 1.1], [{ ...DOC }, 1.9, 0.9], [{ ...MORGAN, hat: '#4a3a2a' }, 3.6, 2.2], [cb(2, RIFLE), -3.7, 2.4]];
  for (const [o, x, dz] of posse) await addChar(W, { ...o, ...RIFLE }, x, 3, { s: 1.12, shadowDx: .8, anim: path([{ t: r0, x: x * 0.8, z: -30 - dz }, { t: r1, x, z: 2.5 - dz }], 5.2, .1) });
  SHOT(W, 'r1', [0, 1.4, 9], [0, 2.0, -12], 58, [0, 1.5, 7], [0, 2.0, -8], 52);
  makeNewspaper(W, 40); SHOT(W, 'r2', [40, 2.2, 8.4], [40, 2.2, 0], 40, [40, 2.2, 6.4], [40, 2.2, 0], 34);
  { const corral = makeHut(W, { w: 9, h: 4.6, d: 6, color: '#b88a5a', windowGlow: false, seed: 111 }); corral.position.set(80, 0, -6); W.scene.add(corral); const sg = makeSign('O.K. CORRAL', 6.6, 1.3); sg.position.set(80, 5.9, -2.9); W.scene.add(sg); W.scene.add(makeBarrel(77, -1.4, 1.1), makeCrate(76, -1, 1, .3), makeRail(84, -1, 3.6, 0));
    const xm = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.2), new THREE.MeshBasicMaterial({ map: (() => { const c = _canvas(512, 160), g = c.getContext('2d'); g.strokeStyle = '#ff2a2a'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(40, 20); g.lineTo(472, 140); g.moveTo(472, 20); g.lineTo(40, 140); g.stroke(); return ctex(c); })(), transparent: true, depthTest: false, toneMapped: false })); xm.position.set(80, 5.9, -2.7); xm.renderOrder = 5; xm.visible = false; W.scene.add(xm); const xa = fget('xFinal', 99); W.extras.push((t) => { xm.visible = t >= xa; });
    const gl = new THREE.PointLight(0xffa860, 8, 18, 1.5); gl.position.set(80, 3, 3); W.scene.add(gl); }
  SHOT(W, 'r3', [80, 2.6, 10.5], [80, 3.8, -3], 50, [80, 3.0, 8], [80, 4.6, -3], 44);
  addDust(W, { n: 700, box: [12, 6, 16], center: [0, 3, -6], color: 0xffd090, size: 0.11, opacity: .65 });
  finish(W);
}

const worlds = { 1: world1, 2: world2, 3: world3, 4: world4 };
worlds[S]().then(() => { window.frameShot = (id, t, u, extra = {}) => renderFrame(window.W, t, { ...window.W.shotCams[id], u, ...extra }); window.shotIds = Object.keys(window.W.shotCams); }).catch((e) => { console.error(e); window.__err = String(e && e.stack || e); });
