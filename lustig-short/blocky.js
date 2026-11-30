import * as THREE from 'three';
import { RoundedBoxGeometry } from './node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from './node_modules/three/examples/jsm/environments/RoomEnvironment.js';

// ===================================================== blocky-world helpers (own assets, "toy block" look)
export const rr = (a, b) => a + Math.random() * (b - a);
let _seed = 4242; export const rnd = () => (_seed = (_seed * 16807) % 2147483647) / 2147483647; export const rs = (a, b) => a + rnd() * (b - a);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.55, metalness: o.metal ?? 0, ...(o.map ? { map: o.map } : {}) });
export const box = (w, h, d, color, o = {}) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(0.2, Math.min(w, h, d) * 0.28)), mat(color, o)); m.castShadow = m.receiveShadow = true; return m; };
export const cyl = (rt, rb, h, color, seg = 20, o = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, o)); m.castShadow = m.receiveShadow = true; return m; };

export function createStage(w = 1080, h = 1920, opt = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(w, h); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  document.getElementById('c').appendChild(renderer.domElement);
  const scene = new THREE.Scene(); { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.22; } scene.fog = new THREE.Fog(opt.fog ?? 0xcfe8ff, 80, 420);
  const camera = new THREE.PerspectiveCamera(55, w / h, 0.2, 1500); scene.add(camera);
  scene.add(new THREE.HemisphereLight(opt.hemiSky ?? 0xdff0ff, opt.hemiGround ?? 0x9acb6a, opt.hemiI ?? 1.05));
  const sun = new THREE.DirectionalLight(opt.sunColor ?? 0xfff3d6, opt.sunI ?? 2.4); sun.position.set(40, 70, 30); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 220; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target);
  // sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(opt.skyTop ?? 0x2a86f0) }, bot: { value: new THREE.Color(opt.skyBot ?? 0xbfe6ff) } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float h=normalize(vP).y; gl_FragColor=vec4(mix(bot, top, pow(clamp(h*1.5,0.0,1.0),0.7)),1.0);}' })); scene.add(sky);
  // ground with studs
  const gc = cv(128, 128), gx = gc.getContext('2d'); gx.fillStyle = opt.ground ?? '#5fc24a'; gx.fillRect(0, 0, 128, 128); gx.fillStyle = 'rgba(255,255,255,0.12)'; gx.beginPath(); gx.arc(64, 64, 22, 0, 6.3); gx.fill(); gx.fillStyle = 'rgba(0,0,0,0.10)'; gx.beginPath(); gx.arc(64, 70, 22, 0, 6.3); gx.fill();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ map: tex(gc, [260, 260]), roughness: 0.9 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // clouds
  for (let i = 0; i < 26; i++) { const g = new THREE.Group(); const n = 4 + Math.floor(rs(0, 4)); for (let k = 0; k < n; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(rs(10, 20), 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); s.position.set(k * 12 - n * 6 + rs(-3, 3), rs(-2, 4), rs(-4, 4)); s.scale.y = 0.62; g.add(s); } const a = rs(0, 6.28), d = rs(260, 600); g.position.set(Math.cos(a) * d, rs(90, 170), Math.sin(a) * d); scene.add(g); }
  const extras = []; const W = { renderer, scene, camera, sun, extras, w, h };
  return W;
}

export function addRoad(W, x0, z0, w, d, color = '#d9b46a') { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), mat(color, { rough: 0.95 })); m.position.set(x0, 0.075, z0); m.receiveShadow = true; W.scene.add(m); return m; }

function signTex(text, bg, fg) { const c = cv(512, 160), x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 512, 160); x.strokeStyle = fg; x.lineWidth = 10; x.strokeRect(8, 8, 496, 144); x.fillStyle = fg; x.font = 'bold 84px Impact, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 84; while (x.measureText(text).width > 450 && fs > 24) { fs -= 4; x.font = `bold ${fs}px Impact, Arial Black, sans-serif`; } x.fillText(text, 256, 86); return tex(c); }
export function makeSign(text, w = 8, h = 2.4, bg = '#7a3a1a', fg = '#ffe9a0') { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), [mat('#5a2a10'), mat('#5a2a10'), mat('#5a2a10'), mat('#5a2a10'), new THREE.MeshStandardMaterial({ map: signTex(text, bg, fg), roughness: 0.6 }), mat('#5a2a10')]); m.castShadow = true; return m; }

export function makeBuilding(W, x, z, o = {}) {
  const { w = 16, h = 9, d = 12, wall = '#d9884a', roof = '#8a3a22', trim = '#ffffff', text = '', ry = 0, signBg = '#7a3a1a' } = o;
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
  const body = box(w, h, d, wall); body.position.y = h / 2; g.add(body);
  const front = box(w + 1, 1.6, d + 1, roof); front.position.y = h + 0.8; g.add(front);
  const ff = box(w, 3.2, 0.6, wall); ff.position.set(0, h + 2.4, d / 2 - 0.2); g.add(ff);
  const door = box(2.8, 5.2, 0.5, '#7a4a22'); door.position.set(-w * 0.22, 2.6, d / 2 + 0.2); g.add(door);
  for (const wx of [w * 0.12, w * 0.34]) { const win = box(3, 3, 0.5, '#9fe0ff', { rough: 0.15 }); win.position.set(wx, 4.6, d / 2 + 0.2); g.add(win); const fr = box(3.5, 3.5, 0.4, trim); fr.position.set(wx, 4.6, d / 2 + 0.05); g.add(fr); }
  const porch = box(w + 2, 0.5, 4, '#a8743a'); porch.position.set(0, 0.25, d / 2 + 2); g.add(porch);
  for (const px of [-w / 2 - 0.5, w / 2 + 0.5]) { const p = box(0.7, h - 1, 0.7, '#8a5a2a'); p.position.set(px, (h - 1) / 2 + 0.5, d / 2 + 3.6); g.add(p); }
  const awn = box(w + 2, 0.5, 4.4, roof); awn.position.set(0, h - 0.5, d / 2 + 2.2); g.add(awn);
  if (text) { const s = makeSign(text, Math.min(w - 2, 10), 2.4, signBg); s.position.set(0, h + 2.6, d / 2 + 0.5); g.add(s); }
  W.scene.add(g); return g;
}
export function makeBarrel(W, x, z, c = '#9a6a3a') { const g = new THREE.Group(); const b = cyl(1.3, 1.3, 2.6, c, 16); b.position.y = 1.3; g.add(b); for (const y of [0.5, 2.1]) { const r = cyl(1.36, 1.36, 0.22, '#3a3a40', 16); r.position.y = y; g.add(r); } g.position.set(x, 0, z); W.scene.add(g); return g; }
export function makeCrate(W, x, z, s = 2.4, c = '#c99a52') { const b = box(s, s, s, c); b.position.set(x, s / 2, z); b.rotation.y = rs(0, 1); W.scene.add(b); return b; }
export function makeCactus(W, x, z, h = 6) { const g = new THREE.Group(); const t = cyl(0.8, 0.9, h, '#2fa24a', 12); t.position.y = h / 2; g.add(t); for (const s of [-1, 1]) { const a = cyl(0.5, 0.5, 2.6, '#2fa24a', 10); a.position.set(s * 1.7, h * 0.55 + 1.2, 0); const e = cyl(0.5, 0.5, 1.8, '#2fa24a', 10); e.rotation.z = Math.PI / 2; e.position.set(s * 0.95, h * 0.55, 0); g.add(a, e); } g.position.set(x, 0, z); W.scene.add(g); return g; }
export function makeHay(W, x, z) { const c = cyl(1.6, 1.6, 2.2, '#f2c84a', 20); c.rotation.z = Math.PI / 2; c.position.set(x, 1.6, z); W.scene.add(c); return c; }
export function makeFence(W, x, z, n = 8, ry = 0) { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const p = box(0.5, 3, 0.5, '#ffffff'); p.position.set(i * 3, 1.5, 0); g.add(p); } for (const y of [1, 2.2]) { const r = box(n * 3, 0.4, 0.3, '#ffffff'); r.position.set((n - 1) * 1.5, y, 0); g.add(r); } g.position.set(x, 0, z); g.rotation.y = ry; W.scene.add(g); return g; }

// ===================================================== blocky avatar (own design, toy-block proportions)
function faceTex(kind = 'smile') {
  const c = cv(256, 256), x = c.getContext('2d'); x.clearRect(0, 0, 256, 256); x.lineCap = 'round'; x.lineJoin = 'round';
  const eye = (cx, cy, rx, ry) => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, 6.3); x.fill(); x.strokeStyle = '#222'; x.lineWidth = 6; x.stroke(); x.fillStyle = '#1a1a1a'; x.beginPath(); x.ellipse(cx + 2, cy + 3, rx * 0.55, ry * 0.7, 0, 0, 6.3); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + rx * 0.25, cy - ry * 0.15, rx * 0.2, 0, 6.3); x.fill(); };
  const big = kind === 'open' || kind === 'scared';
  eye(84, 112, big ? 24 : 21, big ? 30 : 26); eye(172, 112, big ? 24 : 21, big ? 30 : 26);
  x.strokeStyle = '#3a2412'; x.lineWidth = 11;
  if (kind === 'angry') { x.beginPath(); x.moveTo(52, 62); x.lineTo(108, 84); x.moveTo(204, 62); x.lineTo(148, 84); x.stroke(); }
  else if (kind === 'scared' || kind === 'sad') { x.beginPath(); x.moveTo(56, 80); x.lineTo(108, 62); x.moveTo(200, 80); x.lineTo(148, 62); x.stroke(); }
  else { x.beginPath(); x.moveTo(58, 72); x.quadraticCurveTo(84, 56, 110, 70); x.moveTo(198, 72); x.quadraticCurveTo(172, 56, 146, 70); x.stroke(); }
  x.fillStyle = 'rgba(255,90,90,0.35)'; x.beginPath(); x.ellipse(52, 158, 18, 11, 0, 0, 6.3); x.fill(); x.beginPath(); x.ellipse(204, 158, 18, 11, 0, 0, 6.3); x.fill();
  x.strokeStyle = '#1a1a1a'; x.lineWidth = 9; x.fillStyle = '#7a1c1c';
  if (kind === 'smile') { x.beginPath(); x.moveTo(84, 176); x.quadraticCurveTo(128, 218, 172, 176); x.stroke(); }
  else if (kind === 'open') { x.beginPath(); x.ellipse(128, 196, 26, 30, 0, 0, 6.3); x.fill(); x.stroke(); x.fillStyle = '#e8606a'; x.beginPath(); x.ellipse(128, 210, 14, 10, 0, 0, 6.3); x.fill(); }
  else if (kind === 'scared') { x.beginPath(); x.moveTo(90, 206); x.bezierCurveTo(100, 180, 156, 180, 166, 206); x.stroke(); }
  else if (kind === 'angry') { x.beginPath(); x.moveTo(88, 204); x.quadraticCurveTo(128, 180, 168, 204); x.stroke(); }
  else { x.beginPath(); x.moveTo(90, 200); x.quadraticCurveTo(128, 182, 166, 200); x.stroke(); }
  return tex(c);
}
function emblemTex(kind, color) { const c = cv(128, 128), x = c.getContext('2d'); x.clearRect(0, 0, 128, 128); if (kind === 'star') { x.fillStyle = color; x.strokeStyle = '#7a5a10'; x.lineWidth = 5; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 22 : 50; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); } return tex(c); }

export function makeBlocky(W, o = {}) {
  const { skin = '#f2c07a', shirt = '#2f6fe0', pants = '#2a3a8a', hat = null, hatColor = '#6b3a1a', bandana = null, face = 'smile', star = true, vest = null, mustache = null, scale = 1, boots = '#3a2a1a' } = o;
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body); body.scale.setScalar(scale);
  const torso = box(2, 2, 1, shirt); torso.position.y = 3; body.add(torso);
  if (vest) { const v = box(2.06, 1.7, 1.08, vest); v.position.y = 3.05; body.add(v); const split = box(0.12, 1.7, 1.12, shirt); split.position.y = 3.05; body.add(split); }
  if (star) { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: emblemTex('star', '#ffd21f'), transparent: true })); e.position.set(0.5, 3.4, 0.56); body.add(e); }
  const belt = box(2.08, 0.35, 1.08, '#3a2a1a'); belt.position.y = 2.15; body.add(belt); const buckle = box(0.45, 0.3, 0.12, '#e8c04a'); buckle.position.set(0, 2.15, 0.58); body.add(buckle);
  const headG = new THREE.Group(); headG.position.y = 4.55; body.add(headG);
  const head = cyl(0.62, 0.66, 1.2, skin, 24); head.position.y = 0.2; headG.add(head);
  const fc = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: faceTex(face), transparent: true })); fc.position.set(0, 0.2, 0.67); headG.add(fc);
  if (bandana) { const b = box(1.3, 0.62, 1.34, bandana); b.position.set(0, -0.12, 0); headG.add(b); }
  if (mustache) { const m = box(0.62, 0.12, 0.1, mustache); m.position.set(0, 0.02, 0.7); headG.add(m); }
  if (hat) { const brim = cyl(1.55, 1.55, 0.14, hatColor, 28); brim.position.y = 0.88; const crown = cyl(0.78, 0.86, 0.9, hatColor, 24); crown.position.y = 1.35; const band = cyl(0.88, 0.88, 0.16, '#2a1a0a', 24); band.position.y = 1.0; headG.add(brim, crown, band); }
  const mkArm = (sx) => { const g = new THREE.Group(); g.position.set(sx * 1.5, 3.95, 0); const a = box(1, 2, 1, shirt); a.position.y = -0.55; const h = box(0.95, 0.9, 0.95, skin); h.position.y = -1.4; g.add(a, h); body.add(g); return g; };
  const armL = mkArm(-1), armR = mkArm(1);
  const mkLeg = (sx) => { const g = new THREE.Group(); g.position.set(sx * 0.5, 2.0, 0); const l = box(1, 2, 1, pants); l.position.y = -1; const b = box(1.04, 0.6, 1.1, boots); b.position.set(0, -1.7, 0.05); g.add(l, b); body.add(g); return g; };
  const legL = mkLeg(-1), legR = mkLeg(1);
  const gun = new THREE.Group(); const gb = box(0.3, 0.45, 1.3, '#333'); gb.position.set(0, 0, 0.55); const gh = box(0.3, 0.8, 0.35, '#5a3a1a'); gh.position.set(0, -0.4, 0.1); gun.add(gb, gh); gun.visible = false; armR.add(gun); gun.position.set(0, -1.4, 0);
  const R = { root, body, torso, headG, armL, armR, legL, legR, gun, flash: null };
  R.setFace = (k) => { fc.material.map = faceTex(k); fc.material.needsUpdate = true; };
  // procedural animation
  R.pose = (mode, t, e = {}) => {
    const s = Math.sin, k = e.speed ?? 1;
    armL.rotation.set(0, 0, 0); armR.rotation.set(0, 0, 0); legL.rotation.set(0, 0, 0); legR.rotation.set(0, 0, 0); body.rotation.set(0, 0, 0); body.position.y = 0; headG.rotation.set(0, 0, 0); gun.visible = false;
    if (mode === 'idle') { body.position.y = s(t * 2.2) * 0.05; armL.rotation.z = 0.05 + s(t * 2.2) * 0.03; armR.rotation.z = -0.05 - s(t * 2.2) * 0.03; headG.rotation.y = s(t * 0.9) * 0.2; }
    else if (mode === 'walk' || mode === 'run') { const f = (mode === 'run' ? 11 : 7) * k, a = mode === 'run' ? 1.0 : 0.7; legL.rotation.x = s(t * f) * a; legR.rotation.x = -s(t * f) * a; armL.rotation.x = -s(t * f) * a; armR.rotation.x = s(t * f) * a; body.position.y = Math.abs(s(t * f)) * (mode === 'run' ? 0.3 : 0.15); body.rotation.z = s(t * f) * 0.04; }
    else if (mode === 'wave') { armR.rotation.z = -2.5; armR.rotation.x = 0; armR.rotation.z = -2.6 + s(t * 9) * 0.4; armL.rotation.z = 0.05; body.position.y = s(t * 2) * 0.04; headG.rotation.z = s(t * 3) * 0.06; }
    else if (mode === 'handsup') { armL.rotation.z = 2.6 + s(t * 7) * 0.08; armR.rotation.z = -2.6 - s(t * 7) * 0.08; body.position.y = s(t * 9) * 0.03; }
    else if (mode === 'aim') { armR.rotation.x = -1.57 + (e.recoil ?? 0) * 0.5; armR.rotation.z = -0.05; armL.rotation.z = 0.2; gun.visible = true; body.rotation.y = -0.15; body.position.y = (e.recoil ?? 0) * 0.04; headG.rotation.y = 0.15; }
    else if (mode === 'fall') { const p = Math.min(1, Math.max(0, (t - (e.at ?? 0)) / 0.6)); const q = p * p; body.rotation.x = -1.45 * q; body.position.y = -1.9 * q; body.position.z = -1.8 * q; armL.rotation.z = 0.6 * q; armR.rotation.z = -0.6 * q; legL.rotation.x = -0.2 * q; legR.rotation.x = 0.15 * q; }
    else if (mode === 'point') { armR.rotation.x = -1.57; armL.rotation.z = 0.1; body.position.y = s(t * 2) * 0.04; }
    else if (mode === 'laugh') { body.position.y = Math.abs(s(t * 14)) * 0.25; headG.rotation.x = -0.4; armL.rotation.z = 0.4; armR.rotation.z = -0.4; }
  };
  W.scene.add(root); return R;
}
export function muzzleFlash(W) { const c = cv(256, 256), x = c.getContext('2d'); let g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.3, 'rgba(255,200,60,.9)'); g.addColorStop(1, 'rgba(255,120,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff2a0'; x.strokeStyle = '#ff8a1a'; x.lineWidth = 6; x.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 40 : 118; x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke(); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); sp.visible = false; W.scene.add(sp); return sp; }
export function lerp3(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
export function setCam(W, c, u) { const p = lerp3(c.p0, c.p1 || c.p0, u), l = lerp3(c.l0, c.l1 || c.l0, u); W.camera.position.set(...p); W.camera.fov = c.f0 + ((c.f1 ?? c.f0) - c.f0) * u; W.camera.updateProjectionMatrix(); W.camera.lookAt(...l); }
export { THREE };

// ===================================================== v2 additions: accessories, horse, coach, boards, effects
export function nameTag(W, rig, top, bottom, o = {}) {
  const c = cv(512, 300), x = c.getContext('2d'); x.fillStyle = o.bg ?? '#d8282b'; x.beginPath(); x.roundRect ? x.roundRect(6, 6, 500, 288, 28) : x.rect(6, 6, 500, 288); x.fill(); x.fillStyle = '#fff'; x.fillRect(22, 90, 468, 188);
  x.fillStyle = '#fff'; { let f2 = 56; x.font = `bold ${f2}px Arial Black, sans-serif`; while (x.measureText(top).width > 470 && f2 > 20) { f2 -= 3; x.font = `bold ${f2}px Arial Black, sans-serif`; } } x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(top, 256, 50);
  x.fillStyle = '#111'; let fs = 90; x.font = `bold ${fs}px Arial Black, sans-serif`; while (x.measureText(bottom).width > 440 && fs > 24) { fs -= 4; x.font = `bold ${fs}px Arial Black, sans-serif`; } x.fillText(bottom, 256, 186);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.64), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true })); m.position.set(o.x ?? -0.45, o.y ?? 3.5, 0.57); rig.body.add(m); return m;
}
export function youTag(W, rig, text = 'YOU', y = 7.4) {
  const c = cv(256, 96), x = c.getContext('2d'); x.fillStyle = '#ffd21f'; x.beginPath(); x.roundRect ? x.roundRect(4, 4, 248, 88, 22) : x.rect(4, 4, 248, 88); x.fill(); x.fillStyle = '#111'; x.font = 'bold 54px Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 52);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c), transparent: true, depthTest: false })); s.scale.set(2.6, 0.98, 1); s.position.set(0, y, 0); s.renderOrder = 20; rig.root.add(s); return s;
}
export function addHair(rig, color = '#5a3a1a', style = 'short') { const g = rig.headG; const top = box(1.34, 0.32, 1.34, color); top.position.y = 0.88; g.add(top); if (style === 'long') { const b = box(1.36, 1.1, 0.3, color); b.position.set(0, 0.25, -0.62); g.add(b); } }
export function addGlasses(rig) { const g = rig.headG; for (const sx of [-0.28, 0.28]) { const f = box(0.42, 0.34, 0.08, '#111'); f.position.set(sx, 0.28, 0.69); const l = box(0.32, 0.24, 0.1, '#bfe6ff', { rough: 0.1 }); l.position.set(sx, 0.28, 0.72); g.add(f, l); } }
export function addBeard(rig, color = '#6a4a22') { const b = box(1.28, 0.55, 0.3, color); b.position.set(0, -0.28, 0.58); rig.headG.add(b); }
export function addHood(rig, color = '#efe6d0') { const g = rig.headG; const h = box(1.4, 1.5, 1.42, color); h.position.y = 0.35; g.add(h); for (const sx of [-0.28, 0.28]) { const e = box(0.22, 0.28, 0.08, '#111'); e.position.set(sx, 0.4, 0.72); g.add(e); } }
export function addShotgun(rig, color = '#3a3a3a') { const g = new THREE.Group(); const bar = box(0.22, 0.22, 2.4, color); bar.position.z = 1.1; const st = box(0.3, 0.5, 0.9, '#7a4a22'); st.position.set(0, -0.15, -0.2); g.add(bar, st); g.visible = false; rig.armR.add(g); g.position.set(0, -1.35, 0); rig.shotgun = g; return g; }
export function makeHorse(W, o = {}) {
  const { body = '#8a5a2a', mane = '#2a1a0a' } = o; const root = new THREE.Group(); const hb = new THREE.Group(); root.add(hb);
  const torso = box(1.6, 1.8, 4, body); torso.position.y = 3.1; hb.add(torso);
  const neck = box(0.9, 1.6, 0.9, body); neck.position.set(0, 4.1, 2.2); neck.rotation.x = -0.35; hb.add(neck);
  const head = box(0.9, 1, 1.7, body); head.position.set(0, 4.7, 3.1); head.rotation.x = 0.2; hb.add(head);
  for (const sx of [-0.28, 0.28]) { const e = box(0.18, 0.5, 0.18, body); e.position.set(sx, 5.4, 2.75); hb.add(e); const eye = box(0.12, 0.12, 0.1, '#111'); eye.position.set(sx * 1.55, 4.9, 3.5); hb.add(eye); }
  const mn = box(0.2, 1.4, 0.6, mane); mn.position.set(0, 4.3, 1.8); mn.rotation.x = -0.35; hb.add(mn); const tail = box(0.4, 1.8, 0.4, mane); tail.position.set(0, 2.9, -2.2); tail.rotation.x = 0.35; hb.add(tail);
  const legs = []; for (const [lx, lz] of [[-0.55, 1.5], [0.55, 1.5], [-0.55, -1.5], [0.55, -1.5]]) { const g = new THREE.Group(); g.position.set(lx, 2.2, lz); const l = box(0.55, 2.2, 0.55, body); l.position.y = -1.1; const h = box(0.6, 0.35, 0.6, '#2a1a0a'); h.position.y = -2.1; g.add(l, h); hb.add(g); legs.push(g); }
  const R = { root, hb, legs, pose: (mode, t, k = 1) => { const f = (mode === 'gallop' ? 12 : 8) * k; legs.forEach((l, i) => { l.rotation.x = mode === 'idle' ? 0 : Math.sin(t * f + (i % 2 ? 1 : 0) * Math.PI + (i > 1 ? 1.2 : 0)) * 0.8; }); hb.position.y = mode === 'idle' ? 0 : Math.abs(Math.sin(t * f)) * 0.25; } };
  W.scene.add(root); return R;
}
export function makeCoach(W, o = {}) {
  const root = new THREE.Group(); const hb = new THREE.Group(); root.add(hb);
  const b = box(4.4, 3.2, 6.4, o.color ?? '#c82a2a'); b.position.y = 3.5; hb.add(b); const tr = box(4.7, 0.6, 6.7, '#f2d27a'); tr.position.y = 2.2; hb.add(tr); const roof = box(4.9, 0.5, 6.9, '#3a2a1a'); roof.position.y = 5.3; hb.add(roof);
  for (const sx of [-2.25, 2.25]) for (const wz of [-1.4, 1.4]) { const w = box(0.2, 1.4, 1.4, '#bfe6ff', { rough: 0.1 }); w.position.set(sx, 3.9, wz); hb.add(w); }
  const seat = box(3.8, 0.4, 1.8, '#5a3a1a'); seat.position.set(0, 5.9, 2.4); hb.add(seat); const sback = box(3.8, 1.2, 0.3, '#5a3a1a'); sback.position.set(0, 6.5, 1.6); hb.add(sback);
  const luggage = box(2.4, 0.9, 2.2, '#a8743a'); luggage.position.set(0, 5.95, -1.6); hb.add(luggage);
  const chest = box(1.4, 1.0, 1.2, '#4a2a10'); chest.position.set(0, 6.5, -1.6); hb.add(chest); const band = box(1.46, 0.2, 1.26, '#e8c04a'); band.position.set(0, 6.5, -1.6); hb.add(band);
  const wheels = []; for (const [wx, wz, r] of [[-2.4, -2, 1.6], [2.4, -2, 1.6], [-2.4, 2, 1.2], [2.4, 2, 1.2]]) { const g = new THREE.Group(); g.position.set(wx, r, wz); const rim = cyl(r, r, 0.4, '#3a2410', 24); rim.rotation.z = Math.PI / 2; const hub = cyl(0.35, 0.35, 0.5, '#e8c04a', 12); hub.rotation.z = Math.PI / 2; g.add(rim, hub); for (let k = 0; k < 4; k++) { const sp = box(0.12, r * 1.9, 0.5, '#e8c04a'); sp.rotation.x = k * Math.PI / 4; sp.position.x = 0.25 * (wx > 0 ? 1 : -1); g.add(sp); } hb.add(g); wheels.push(g); }
  const sg = makeSign('WELLS FARGO', 4.2, 1.0, '#c82a2a', '#ffe9a0'); sg.position.set(0, 4.6, 3.3); hb.add(sg);
  const R = { root, hb, wheels, roll: (d) => wheels.forEach((w) => { w.rotation.x = d / 1.4; }) };
  W.scene.add(root); return R;
}
export function makeBoard(W, x, y, z, title, o = {}) {
  const c = cv(1024, 512), ctx = c.getContext('2d'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const g = new THREE.Group(); g.position.set(x, y, z);
  const frame = box(o.w ?? 14, o.h ?? 7.4, 0.8, '#1d6a6a'); g.add(frame); const gold = box((o.w ?? 14) + 0.8, (o.h ?? 7.4) + 0.8, 0.5, '#e8c04a'); gold.position.z = -0.2; g.add(gold);
  const face = new THREE.Mesh(new THREE.PlaneGeometry((o.w ?? 14) - 0.6, (o.h ?? 7.4) - 0.6), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); face.position.z = 0.42; g.add(face);
  const draw = (val) => { ctx.fillStyle = '#103a3a'; ctx.fillRect(0, 0, 1024, 512); ctx.fillStyle = '#ffe9a0'; ctx.font = 'bold 90px Arial Black, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(title, 512, 90); const s = String(val); const n = s.length, w = 150; for (let i = 0; i < n; i++) { const cx = 512 + (i - (n - 1) / 2) * (w + 24); ctx.fillStyle = '#0a1f1f'; ctx.fillRect(cx - w / 2, 170, w, 250); ctx.strokeStyle = '#e8c04a'; ctx.lineWidth = 6; ctx.strokeRect(cx - w / 2, 170, w, 250); ctx.fillStyle = '#fff'; ctx.font = 'bold 210px Arial Black, sans-serif'; ctx.fillText(s[i], cx, 300); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(cx - w / 2, 294, w, 6); } t.needsUpdate = true; };
  draw(o.value ?? 0); W.scene.add(g); return { g, draw };
}
export function makeRing(W, color = 0xffffff) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 10, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false })); r.visible = false; W.scene.add(r); return r; }
export function makeConfetti(W, n = 120, cx = 0, cy = 8, cz = 0, spread = 12) { const arr = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.04), new THREE.MeshBasicMaterial({ color: [0xff5a5a, 0xffd21f, 0x4ac8ff, 0x7aff7a, 0xff7ae0][i % 5] })); m.position.set(cx + rs(-spread, spread), cy + rs(-4, 6), cz + rs(-spread, spread)); m.userData = { v: rs(0.6, 1.6), ph: rs(0, 6), cy }; W.scene.add(m); arr.push(m); } return arr; }
export function stepConfetti(arr, t) { arr.forEach((m, i) => { m.position.y = m.userData.cy + 6 - ((t * m.userData.v * 3 + i * 0.7) % 12); m.rotation.x = t * 3 + i; m.rotation.z = t * 2 + i; m.position.x += Math.sin(t * 2 + m.userData.ph) * 0.01; }); }
export function makeGold(W, x, z) { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const b = box(1.4, 0.6, 0.7, '#ffd21f', { metal: 0.6, rough: 0.25 }); b.position.set((i % 3 - 1) * 1.5, 0.3 + Math.floor(i / 3) * 0.62, 0); g.add(b); } g.position.set(x, 0, z); W.scene.add(g); return g; }
export function makeBubble(W, text, x, y, z, color = '#ffffff') { const c = cv(512, 160), ctx = c.getContext('2d'); ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(6, 6, 500, 130, 30) : ctx.rect(6, 6, 500, 130); ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 8; ctx.stroke(); ctx.fillStyle = '#111'; let fs = 70; ctx.font = `bold ${fs}px Arial Black, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; while (ctx.measureText(text).width > 450 && fs > 24) { fs -= 4; ctx.font = `bold ${fs}px Arial Black, sans-serif`; } ctx.fillText(text, 256, 72); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c), transparent: true, depthTest: false })); s.scale.set(5, 1.56, 1); s.position.set(x, y, z); s.renderOrder = 30; W.scene.add(s); return s; }
