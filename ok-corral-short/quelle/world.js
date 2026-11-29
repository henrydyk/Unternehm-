import * as THREE from 'three';
import { charSVG, FEET_OFFSET, ELFEGO, cowboy } from './chars.js';

// ------------------------------------------------------------------ utils
let _seed = 12345;
export const rnd = () => (_seed = (_seed * 16807) % 2147483647) / 2147483647;
export const rr = (a, b) => a + rnd() * (b - a);
export const reseed = (s) => { _seed = s; };

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (t) => t * t * (3 - 2 * t);
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  const u = smooth(xf), v = smooth(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.1, y * 2.1) * 0.28 + vnoise(x * 4.3, y * 4.3) * 0.17;

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function ctex(c, rep) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}

// ------------------------------------------------------------------ textures
export function plasterCanvas(base = '#c08a5a', w = 512, h = 512) {
  const c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = `rgba(${rnd() > .5 ? '255,235,200' : '60,30,10'},${rr(0.03, 0.1)})`;
    x.beginPath(); x.ellipse(rr(0, w), rr(0, h), rr(4, 40), rr(3, 20), rr(0, 3), 0, 6.3); x.fill();
  }
  for (let i = 0; i < 60; i++) { // drip streaks
    const px = rr(0, w); const g = x.createLinearGradient(0, 0, 0, h);
    x.strokeStyle = 'rgba(70,35,10,0.10)'; x.lineWidth = rr(2, 10);
    x.beginPath(); x.moveTo(px, rr(0, h * .4)); x.lineTo(px + rr(-6, 6), rr(h * .5, h)); x.stroke();
  }
  for (let i = 0; i < 14; i++) { // cracks
    x.strokeStyle = 'rgba(40,20,5,0.55)'; x.lineWidth = rr(1.5, 3.5); x.beginPath();
    let px = rr(0, w), py = rr(0, h); x.moveTo(px, py);
    for (let k = 0; k < 6; k++) { px += rr(-30, 30); py += rr(8, 34); x.lineTo(px, py); }
    x.stroke();
  }
  for (let i = 0; i < 40; i++) { // straw bits
    x.strokeStyle = 'rgba(210,170,90,0.55)'; x.lineWidth = 2; x.beginPath();
    const px = rr(0, w), py = rr(0, h); x.moveTo(px, py); x.lineTo(px + rr(-14, 14), py + rr(-6, 6)); x.stroke();
  }
  const g = x.createLinearGradient(0, h * 0.6, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(50,25,10,0.45)');
  x.fillStyle = g; x.fillRect(0, h * 0.6, w, h * 0.4);
  return c;
}
export function planksCanvas(base = '#7a5530', w = 256, h = 512, planks = 4) {
  const c = canvas(w, h), x = c.getContext('2d');
  const pw = w / planks;
  for (let i = 0; i < planks; i++) {
    const sh = rr(-18, 18);
    x.fillStyle = `rgb(${parseInt(base.slice(1, 3), 16) + sh},${parseInt(base.slice(3, 5), 16) + sh * .8},${parseInt(base.slice(5, 7), 16) + sh * .6})`;
    x.fillRect(i * pw, 0, pw, h);
    for (let k = 0; k < 28; k++) { x.strokeStyle = `rgba(30,15,5,${rr(.08, .25)})`; x.lineWidth = rr(1, 2.5); x.beginPath(); const gx = i * pw + rr(3, pw - 3); x.moveTo(gx, 0); x.bezierCurveTo(gx + rr(-5, 5), h / 3, gx + rr(-5, 5), 2 * h / 3, gx + rr(-4, 4), h); x.stroke(); }
    x.fillStyle = 'rgba(20,10,0,0.8)'; x.fillRect(i * pw, 0, 3, h);
    for (const ny of [30, h / 2, h - 30]) { x.fillStyle = '#222'; x.beginPath(); x.arc(i * pw + pw / 2, ny, 3, 0, 6.3); x.fill(); }
  }
  return c;
}
export function sandCanvas() {
  const c = canvas(256, 256), x = c.getContext('2d');
  x.fillStyle = '#bbb'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) { const v = rr(130, 255) | 0; x.fillStyle = `rgba(${v},${v},${v},0.35)`; x.fillRect(rr(0, 256), rr(0, 256), rr(1, 3), rr(1, 3)); }
  return c;
}
function radial(c0 = 'rgba(255,255,255,1)', c1 = 'rgba(255,255,255,0)') {
  const c = canvas(128, 128), x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return ctex(c);
}
let _glow; const glowTex = () => (_glow = _glow || radial());
let _smoke; function smokeTex() {
  if (_smoke) return _smoke;
  const c = canvas(128, 128), x = c.getContext('2d');
  for (let i = 0; i < 18; i++) { const px = rr(30, 98), py = rr(30, 98), r = rr(18, 40); const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  return (_smoke = ctex(c));
}
let _flash; function flashTex() {
  if (_flash) return _flash;
  const c = canvas(256, 256), x = c.getContext('2d');
  let g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.25, 'rgba(255,210,80,0.9)'); g.addColorStop(1, 'rgba(255,120,20,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#fff6b0'; x.strokeStyle = '#ff8a1a'; x.lineWidth = 6; x.beginPath();
  for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, r = i % 2 ? 40 : 118; x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
  x.closePath(); x.fill(); x.stroke();
  return (_flash = ctex(c));
}
let _hole; function holeTex() {
  if (_hole) return _hole;
  const c = canvas(64, 64), x = c.getContext('2d');
  let g = x.createRadialGradient(32, 32, 4, 32, 32, 30); g.addColorStop(0, '#0a0502'); g.addColorStop(0.6, '#1a0d05'); g.addColorStop(0.82, 'rgba(120,70,30,0.8)'); g.addColorStop(1, 'rgba(120,70,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (_hole = ctex(c));
}
function moonCanvasTex() {
  const c = canvas(256, 256), x = c.getContext('2d');
  let g = x.createRadialGradient(128, 128, 60, 128, 128, 128); g.addColorStop(0, 'rgba(255,246,200,0.5)'); g.addColorStop(1, 'rgba(255,246,200,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#fff4c4'; x.beginPath(); x.arc(128, 128, 78, 0, 6.3); x.fill();
  x.strokeStyle = '#111'; x.lineWidth = 5; x.stroke();
  x.fillStyle = '#e6d78c'; for (const [a, b, r] of [[100, 108, 14], [150, 140, 20], [120, 160, 9], [156, 96, 8]]) { x.beginPath(); x.arc(a, b, r, 0, 6.3); x.fill(); }
  return ctex(c);
}
function sunCanvasTex() {
  const c = canvas(256, 256), x = c.getContext('2d');
  let g = x.createRadialGradient(128, 128, 30, 128, 128, 128); g.addColorStop(0, 'rgba(255,240,170,0.9)'); g.addColorStop(1, 'rgba(255,170,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#fff3b0'; x.beginPath(); x.arc(128, 128, 64, 0, 6.3); x.fill(); x.strokeStyle = '#111'; x.lineWidth = 5; x.stroke();
  return ctex(c);
}

// ------------------------------------------------------------------ world
export function createWorld(cfg) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  const _q = new URLSearchParams(location.search); const RW = parseInt(_q.get('w') || '1080', 10), RH = parseInt(_q.get('h') || '1920', 10);
  renderer.setSize(RW, RH); renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = cfg.exposure ?? 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.localClippingEnabled = true;
  document.getElementById('c').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fogc = new THREE.Color(cfg.fog);
  scene.fog = new THREE.Fog(fogc, cfg.fogNear ?? 20, cfg.fogFar ?? 160);
  const camera = new THREE.PerspectiveCamera(cfg.fov ?? 52, RW / RH, 0.1, 1200);
  camera.position.set(...cfg.cam); camera.lookAt(...cfg.look);

  // sky gradient dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(cfg.skyTop) }, mid: { value: new THREE.Color(cfg.skyMid) }, bot: { value: new THREE.Color(cfg.skyBot) } },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c = h>0.0 ? mix(mid, top, pow(clamp(h*1.6,0.0,1.0),0.8)) : mix(mid, bot, clamp(-h*4.0,0.0,1.0)); c = mix(bot, c, smoothstep(-0.02,0.2,h)); gl_FragColor=vec4(c,1.0);}',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMat); sky.renderOrder = -10; scene.add(sky);

  // lights
  scene.add(new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, cfg.hemiI ?? 0.9));
  const dir = new THREE.DirectionalLight(cfg.dirColor, cfg.dirI ?? 1.6);
  dir.position.set(...cfg.dirPos); dir.target.position.set(0, 0, 0);
  dir.castShadow = true; dir.shadow.mapSize.set(2048, 2048);
  const sc = dir.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 140; dir.shadow.bias = -0.0008; dir.shadow.normalBias = 0.05;
  scene.add(dir, dir.target);

  // terrain
  const SEG = 220, SZ = 420;
  const geo = new THREE.PlaneGeometry(SZ, SZ, SEG, SEG); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
  const cA = new THREE.Color(cfg.groundA), cB = new THREE.Color(cfg.groundB), tmp = new THREE.Color();
  const road = cfg.road;
  const hAt = (x, z) => {
    const r = Math.hypot(x, z); const damp = smooth(Math.min(1, Math.max(0, (r - (cfg.flat ?? 16)) / 30)));
    return (fbm(x * 0.03, z * 0.03) - 0.4) * 14 * damp + (fbm(x * 0.2, z * 0.2) - 0.4) * 0.5 * damp;
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, hAt(x, z));
    const n = fbm(x * 0.12 + 3, z * 0.12);
    tmp.copy(cA).lerp(cB, Math.min(1, Math.max(0, n * 1.4 - 0.2)));
    if (road && Math.abs(x) < road) tmp.lerp(new THREE.Color(cfg.roadColor), 0.6 * (1 - Math.abs(x) / road));
    const sh = 0.88 + vnoise(x * 0.9, z * 0.9) * 0.2; tmp.multiplyScalar(sh);
    cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
  const sandT = ctex(sandCanvas(), [140, 140]);
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: sandT }));
  ground.receiveShadow = true; scene.add(ground);

  // mesas / mountains
  const strata = (cfg.mesa || ['#7a4a6a', '#a05a5a', '#c07a5a']).map((c) => new THREE.Color(c));
  reseed(cfg.seed ?? 5);
  const bl = cfg.moon || cfg.sun; const blockAng = bl ? Math.atan2(bl.pos[2], bl.pos[0]) : 99;
  for (let i = 0; i < 20; i++) {
    let ang; do { ang = rr(-2.95, -0.2); } while (Math.abs(ang - blockAng) < 0.42);
    const dist = rr(180, 320); const mx = Math.cos(ang) * dist, mz = Math.sin(ang) * dist - 20;
    const hh = rr(12, 34), rb = rr(26, 52), rt = rb * rr(0.45, 0.8);
    const g2 = new THREE.CylinderGeometry(rt, rb, hh, 14, 9, false);
    const p2 = g2.attributes.position, cc = new Float32Array(p2.count * 3);
    for (let k = 0; k < p2.count; k++) {
      const px = p2.getX(k), py = p2.getY(k), pz = p2.getZ(k);
      const nn = 1 + (vnoise(px * 0.2 + i, pz * 0.2 + py * 0.3) - 0.5) * 0.35;
      p2.setX(k, px * nn); p2.setZ(k, pz * nn);
      const band = Math.max(0, Math.min(8, Math.floor(((py + hh / 2) / hh) * 9))); const col = strata[band % 3].clone().multiplyScalar(0.85 + ((band * 37) % 10) / 40);
      cc[k * 3] = col.r; cc[k * 3 + 1] = col.g; cc[k * 3 + 2] = col.b;
    }
    g2.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g2.computeVertexNormals();
    const mesa = new THREE.Mesh(g2, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
    mesa.position.set(mx, hAt(mx, mz) + hh / 2 - 3, mz); scene.add(mesa);
  }

  // stars / moon / sun
  if (cfg.stars) {
    const sp = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) { const a = rnd() * 6.28, e = rr(0.12, 1.4); sp.set([Math.cos(a) * Math.cos(e) * 500, Math.sin(e) * 500, Math.sin(a) * Math.cos(e) * 500], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 3.2, sizeAttenuation: false, fog: false, map: glowTex(), transparent: true, depthWrite: false })));
  }
  const W = { chars: [], shooters: [], dusts: [], smokes: [], flames: [], extras: [], cams: [], renderer, scene, camera, cfg, dir, hAt, tint: new THREE.Color(cfg.charTint ?? 0xffffff), texCache: new Map() };
  if (cfg.moon) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonCanvasTex(), fog: false, depthWrite: false, toneMapped: false }));
    m.position.set(...cfg.moon.pos); m.scale.setScalar(cfg.moon.size); scene.add(m);
  }
  if (cfg.sun) {
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), fog: false, depthWrite: false, color: cfg.sun.glow ?? 0xffa040, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8 }));
    g.position.set(...cfg.sun.pos); g.scale.setScalar(cfg.sun.size * 3.4); scene.add(g);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunCanvasTex(), fog: false, depthWrite: false, toneMapped: false }));
    s.position.set(...cfg.sun.pos); s.scale.setScalar(cfg.sun.size); scene.add(s);
  }
  return W;
}

// ------------------------------------------------------------------ props
export function scatter(W, { rocks = 120, cacti = 14, bushes = 40, avoid = [], clear = 8, spread = 90 } = {}) {
  const { scene, hAt } = W;
  const ok = (x, z) => Math.hypot(x, z) > clear && !avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar);
  const rg = new THREE.DodecahedronGeometry(1, 0);
  const rm = new THREE.MeshStandardMaterial({ color: W.cfg.rockColor ?? '#7a5a52', roughness: 1, flatShading: true });
  const im = new THREE.InstancedMesh(rg, rm, rocks); im.castShadow = true; im.receiveShadow = true;
  const d = new THREE.Object3D();
  for (let i = 0; i < rocks; i++) {
    let x, z; do { x = rr(-spread, spread); z = rr(-spread * 1.2, spread * 0.6); } while (!ok(x, z));
    const s = rr(0.15, 1.4) * (rnd() > 0.9 ? 2.5 : 1);
    d.position.set(x, hAt(x, z) + s * 0.25, z); d.rotation.set(rr(0, 3), rr(0, 3), rr(0, 3)); d.scale.set(s * rr(.8, 1.4), s * rr(.5, .9), s * rr(.8, 1.3)); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  }
  scene.add(im);
  const cm = new THREE.MeshStandardMaterial({ color: '#3f7a4a', roughness: .9 });
  for (let i = 0; i < cacti; i++) {
    let x, z; do { x = rr(-spread * .8, spread * .8); z = rr(-spread, spread * .3); } while (!ok(x, z));
    scene.add(makeCactus(W, x, z, rr(1.6, 3.6), cm));
  }
  const bm = new THREE.MeshStandardMaterial({ color: W.cfg.bushColor ?? '#8a6a3a', roughness: 1, wireframe: true });
  for (let i = 0; i < bushes; i++) {
    let x, z; do { x = rr(-spread, spread); z = rr(-spread, spread * .4); } while (!ok(x, z));
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(rr(.3, .8), 1), bm); b.position.set(x, hAt(x, z) + .35, z); scene.add(b);
  }
}
export function makeCactus(W, x, z, h, mat) {
  mat = mat || new THREE.MeshStandardMaterial({ color: '#3f7a4a', roughness: .9 });
  const g = new THREE.Group(); g.position.set(x, W.hAt(x, z), z);
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.28 * h / 2.4, h, 6, 12), mat); trunk.position.y = h / 2 + 0.2; trunk.castShadow = true; g.add(trunk);
  for (const side of [-1, 1]) {
    if (rnd() > 0.35) {
      const ah = rr(.5, 1) * h * .45, ay = rr(.35, .6) * h;
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.18 * h / 2.4, ah, 6, 10), mat); arm.position.set(side * 0.5 * h / 2.4, ay + ah / 2, 0); arm.castShadow = true;
      const el = new THREE.Mesh(new THREE.CapsuleGeometry(0.18 * h / 2.4, 0.4 * h / 2.4, 6, 10), mat); el.rotation.z = Math.PI / 2; el.position.set(side * 0.28 * h / 2.4, ay, 0);
      g.add(arm, el);
    }
  }
  return g;
}

export function makeHut(W, o = {}) {
  const { w = 5, h = 3.2, d = 4.5, color = '#c08a5a', holes = 0, doorOpen = false, windowGlow = true, glowI = 6, seed = 1, doorHoles = 0 } = o;
  reseed(seed * 77);
  const g = new THREE.Group();
  const pc = plasterCanvas(color);
  const mk = (rx, ry) => { const t = ctex(pc, [rx, ry]); return new THREE.MeshStandardMaterial({ map: t, roughness: 1, bumpMap: t, bumpScale: 1.2 }); };
  const mats = [mk(d / 3, h / 3), mk(d / 3, h / 3), mk(w / 3, d / 3), mk(w / 3, d / 3), mk(w / 3, h / 3), mk(w / 3, h / 3)];
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats); body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
  // rounded corners
  const cm = mk(1, h / 3);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, h, 12), cm); c.position.set(sx * w / 2, h / 2, sz * d / 2); c.castShadow = true; g.add(c); }
  // parapet
  const par = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3), new THREE.MeshStandardMaterial({ map: ctex(plasterCanvas('#d3a272'), [w / 3, 1]), roughness: 1 }));
  par.position.y = h + 0.12; par.castShadow = true; g.add(par);
  // vigas (log ends)
  const vm = new THREE.MeshStandardMaterial({ color: '#6b4528', roughness: 1 });
  const nV = Math.max(4, Math.round(w / 0.7));
  for (let i = 0; i < nV; i++) { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.8, 8), vm); v.rotation.x = Math.PI / 2; v.position.set(-w / 2 + 0.35 + i * (w - 0.7) / (nV - 1), h - 0.35, d / 2 + 0.05); v.castShadow = true; g.add(v); }
  // base skirt
  const sk = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.3, d + 0.2), new THREE.MeshStandardMaterial({ color: '#7a5030', roughness: 1 })); sk.position.y = 0.15; g.add(sk);
  // door
  const dw = 1.0, dh = 2.1, dx = -w * 0.22, fz = d / 2 + 0.02;
  const frame = new THREE.MeshStandardMaterial({ color: '#3a2412', roughness: 1 });
  for (const [bx, by, bw, bh] of [[dx - dw / 2 - 0.08, dh / 2, 0.16, dh + 0.1], [dx + dw / 2 + 0.08, dh / 2, 0.16, dh + 0.1], [dx, dh + 0.08, dw + 0.4, 0.18]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.22), frame); b.position.set(bx, by, fz); b.castShadow = true; g.add(b); }
  if (doorOpen) {
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(dw, dh), new THREE.MeshBasicMaterial({ color: 0x1a0d06 })); dark.position.set(dx, dh / 2, fz); g.add(dark);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(dw * .6, dh * .7), new THREE.MeshBasicMaterial({ color: 0x7a3a12, transparent: true, opacity: .45 })); glow.position.set(dx, dh / 2, fz + 0.003); g.add(glow);
    const door = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, 0.07), new THREE.MeshStandardMaterial({ map: ctex(planksCanvas('#7a5530'), [1, 1]), roughness: 1 }));
    door.position.set(dx - dw / 2 - 0.35, dh / 2, fz + 0.5); door.rotation.y = -1.2; door.castShadow = true; g.add(door);
  } else {
    const door = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, 0.08), new THREE.MeshStandardMaterial({ map: ctex(planksCanvas('#7a5530'), [1, 1]), roughness: 1 })); door.position.set(dx, dh / 2, fz); door.castShadow = true; g.add(door);
    for (let i = 0; i < doorHoles; i++) { const hs = rr(0.07, 0.16); const hm = new THREE.Mesh(new THREE.PlaneGeometry(hs * 2, hs * 2), new THREE.MeshBasicMaterial({ map: holeTex(), transparent: true, depthWrite: false })); hm.position.set(dx + rr(-dw / 2 + .08, dw / 2 - .08), rr(.15, dh - .15), fz + 0.05); g.add(hm); }
  }
  // window
  const wx = w * 0.22, wy = h * 0.58, ws = 0.8;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(ws, ws), new THREE.MeshBasicMaterial({ color: windowGlow ? 0xffb347 : 0x151a30, fog: false, toneMapped: false })); glass.position.set(wx, wy, fz + 0.01); g.add(glass);
  for (const [bx, by, bw, bh] of [[wx, wy + ws / 2 + .05, ws + .24, .12], [wx, wy - ws / 2 - .05, ws + .24, .12], [wx - ws / 2 - .05, wy, .12, ws + .2], [wx + ws / 2 + .05, wy, .12, ws + .2], [wx, wy, .06, ws], [wx, wy, ws, .06]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.14), frame); b.position.set(bx, by, fz + .03); g.add(b); }
  g.userData.window = { x: wx, y: wy, s: ws };
  if (windowGlow) {
    const pl = new THREE.PointLight(0xff9a3a, glowI, 18, 1.6); pl.position.set(wx, wy, fz + 1.2); g.add(pl);
    const gs = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff9a3a, blending: THREE.AdditiveBlending, transparent: true, opacity: .55, depthWrite: false })); gs.scale.setScalar(3.2); gs.position.set(wx, wy, fz + 0.3); g.add(gs);
  }
  // bullet holes on walls
  for (let i = 0; i < holes; i++) {
    const hs = rr(0.05, 0.14);
    const hm = new THREE.Mesh(new THREE.PlaneGeometry(hs * 2, hs * 2), new THREE.MeshBasicMaterial({ map: holeTex(), transparent: true, depthWrite: false }));
    let hx, hy; do { hx = rr(-w / 2 + .2, w / 2 - .2); hy = rr(.25, h - .25); } while (Math.abs(hx - dx) < dw / 2 + .2 && hy < dh + .2);
    hm.position.set(hx, hy, d / 2 + 0.015); g.add(hm);
  }
  return g;
}

export function makeBarrel(x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.42 * s, .38 * s, .95 * s, 16), new THREE.MeshStandardMaterial({ map: ctex(planksCanvas('#8a5a2a'), [3, 1]), roughness: 1 })); b.position.y = .48 * s; b.castShadow = true; g.add(b);
  for (const y of [.18, .78]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.41 * s, .03 * s, 6, 20), new THREE.MeshStandardMaterial({ color: '#2a2a2a' })); r.rotation.x = Math.PI / 2; r.position.y = y * s; g.add(r); }
  return g;
}
export function makeCrate(x, z, s = 1, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(.8 * s, .8 * s, .8 * s), new THREE.MeshStandardMaterial({ map: ctex(planksCanvas('#9a6a38', 256, 256, 3), [1, 1]), roughness: 1 }));
  m.position.set(x, .4 * s, z); m.rotation.y = ry; m.castShadow = true; return m;
}
export function makeWagon(x, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
  const wood = new THREE.MeshStandardMaterial({ map: ctex(planksCanvas('#8a5a2a', 256, 256, 6), [2, 1]), roughness: 1 });
  const bed = new THREE.Mesh(new THREE.BoxGeometry(3.2, .12, 1.5), wood); bed.position.y = 1.0; bed.castShadow = true; g.add(bed);
  for (const sz of [-1, 1]) { const s = new THREE.Mesh(new THREE.BoxGeometry(3.2, .6, .1), wood); s.position.set(0, 1.35, sz * .72); s.castShadow = true; g.add(s); }
  const f = new THREE.Mesh(new THREE.BoxGeometry(.1, .6, 1.5), wood); f.position.set(-1.55, 1.35, 0); g.add(f);
  const dm = new THREE.MeshStandardMaterial({ color: '#4a2f16', roughness: 1 });
  for (const [wx, wz] of [[-.9, -.85], [-.9, .85], [1.0, -.85], [1.0, .85]]) {
    const wh = new THREE.Mesh(new THREE.TorusGeometry(.55, .07, 8, 20), dm); wh.position.set(wx, .6, wz); wh.castShadow = true; g.add(wh);
    for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.0, .05), dm); sp.position.set(wx, .6, wz); sp.rotation.z = k * Math.PI / 6; g.add(sp); }
  }
  const hay = new THREE.Mesh(new THREE.SphereGeometry(.7, 10, 8), new THREE.MeshStandardMaterial({ color: '#d9b35a', roughness: 1, flatShading: true })); hay.scale.set(1.6, .6, .9); hay.position.set(.2, 1.3, 0); g.add(hay);
  return g;
}
export function makeRail(x, z, len = 4, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
  const m = new THREE.MeshStandardMaterial({ color: '#5a3a1c', roughness: 1 });
  for (const px of [-len / 2, len / 2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.14, 1.2, .14), m); p.position.set(px, .6, 0); p.castShadow = true; g.add(p); }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(len, .12, .12), m); bar.position.y = 1.0; bar.castShadow = true; g.add(bar);
  return g;
}
export function makeSign(text, w = 3, h = .8) {
  const c = canvas(512, 140), x = c.getContext('2d'); x.fillStyle = '#6a4220'; x.fillRect(0, 0, 512, 140);
  x.strokeStyle = '#2a1608'; x.lineWidth = 10; x.strokeRect(5, 5, 502, 130);
  let fsz = 88; x.font = `bold ${fsz}px Impact, Arial Black, sans-serif`; while (x.measureText(text).width > 450 && fsz > 30) { fsz -= 4; x.font = `bold ${fsz}px Impact, Arial Black, sans-serif`; }
  x.fillStyle = '#f2d98a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 74);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .1), [0, 0, 0, 0, new THREE.MeshStandardMaterial({ map: ctex(c), roughness: 1 }), new THREE.MeshStandardMaterial({ color: '#4a2f16' })].map((x2) => x2 || new THREE.MeshStandardMaterial({ color: '#4a2f16' })));
  m.castShadow = true; return m;
}

// ------------------------------------------------------------------ characters
async function svgTex(W, svg) {
  if (W.texCache.has(svg)) return W.texCache.get(svg);
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await img.decode();
  const c = canvas(800, 975), x = c.getContext('2d'); x.drawImage(img, 0, 0, 800, 975);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
  W.texCache.set(svg, t); return t;
}
let _blob;
export async function addChar(W, opts, x, z, o = {}) {
  const tex = await svgTex(W, charSVG(opts));
  const s = o.s ?? 1, h = 2.1 * s, w = h * 640 / 780, y0 = o.y ?? W.hAt(x, z);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, toneMapped: false, color: o.tint ?? W.tint });
  if (o.clip) mat.clippingPlanes = o.clip;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y0 + h / 2 - FEET_OFFSET * h + (o.lift ?? 0), z);
  m.lookAt(W.camera.position.x, m.position.y, W.camera.position.z);
  if (o.flip) m.scale.x = -1;
  if (o.rotZ) m.rotateZ(o.rotZ);
  W.scene.add(m);
  if (o.shadow !== false) {
    _blob = _blob || radial('rgba(0,0,0,0.75)', 'rgba(0,0,0,0)');
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.5 * s * (o.shadowW ?? 1), 0.7 * s), new THREE.MeshBasicMaterial({ map: _blob, transparent: true, depthWrite: false, opacity: o.shadowOpacity ?? 0.6 }));
    sh.rotation.x = -Math.PI / 2; sh.rotation.z = o.shadowRot ?? 0; sh.position.set(x + (o.shadowDx ?? 0.25), y0 + 0.03, z + (o.shadowDz ?? 0.05)); W.scene.add(sh);
  }
  m.userData = { s, h, w, x, y0, z, flip: !!o.flip, bx: x, bz: z, by: m.position.y, ph: rr(0, 6.28), anim: o.anim || { type: 'idle' }, rotZ0: o.rotZ || 0, shadow: o.shadow !== false ? W.scene.children[W.scene.children.length - 1] : null, sdx: o.shadowDx ?? 0.25, sdz: o.shadowDz ?? 0.05, recoil: 0 };
  W.chars.push(m);
  return m;
}
// world position of a point (in character svg units, feet origin) on a placed char
export function charPoint(m, ux, uy) {
  const { s, flip, h } = m.userData; const u = 2.1 * s / 780;
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(m.quaternion).setY(0).normalize();
  const feet = m.position.y - h / 2 + FEET_OFFSET * h;
  return new THREE.Vector3(m.position.x, feet - uy * u, m.position.z).add(right.multiplyScalar((flip ? -1 : 1) * ux * u));
}

export function addFlash(W, p, size = 1.4, lightI = 8) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  sp.position.copy(p); sp.scale.setScalar(size); sp.material.rotation = rr(0, 6); W.scene.add(sp);
  if (lightI) { const l = new THREE.PointLight(0xff9a30, lightI, 14, 1.5); l.position.copy(p); W.scene.add(l); }
}
export function addSmoke(W, p, size, opacity = 0.35, color = 0xd8c8b0) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex(), color, transparent: true, opacity, depthWrite: false })); sp.position.copy(p); sp.scale.setScalar(size); sp.material.rotation = rr(0, 6); W.scene.add(sp); W.smokes.push({ sp, p: p.clone(), size, op: opacity, ph: rnd() }); return sp;
}
export function addDust(W, { n = 300, box = [14, 7, 20], center = [0, 3, 0], color = 0xffe0a0, size = 0.09, opacity = 0.55 } = {}) {
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([center[0] + rr(-box[0], box[0]), center[1] + rr(-box[1] / 2, box[1] / 2), center[2] + rr(-box[2], box[2])], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex(), color, size, sizeAttenuation: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  W.scene.add(pts); W.dusts.push({ pts, base: arr.slice(), box, center });
}
export function addSplinters(W, c, n = 40, r = 3, col = '#d9a572') {
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 1 });
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(rr(.05, .22), .03, .03), m);
    b.position.set(c.x + rr(-r, r), c.y + rr(-r * .6, r * .8), c.z + rr(-r * .4, r)); b.rotation.set(rr(0, 6), rr(0, 6), rr(0, 6)); W.scene.add(b);
  }
}
export function addBullet(W, a, b, color = 0xffd25a) {
  const dir = b.clone().sub(a), len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, fog: false }));
  m.position.copy(a).addScaledVector(dir, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); W.scene.add(m);
}
export { cowboy, ELFEGO, THREE, glowTex, radial, ctex, plasterCanvas as _pc, canvas as _canvas, smokeTex };

export function finish(W) {
  window.W = W;
  W.renderer.render(W.scene, W.camera);
  window.__done = true;
}


// ------------------------------------------------------------------ animation
const hh = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const sstep = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export function addFlame(W, sprites, light, baseI) { W.flames.push({ sprites: sprites.map((s) => ({ s, sx: s.scale.x, sy: s.scale.y })), light, baseI, ph: rnd() * 6 }); }

export function addShooter(W, { mesh, ux = 285, uy = -310, tipFn = null, times = [], size = 1.2, light = 0, dir = 1, smoke = true, intensity = 7 }) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  sp.visible = false; W.scene.add(sp);
  let pl = null; if (light) { pl = new THREE.PointLight(0xff9a30, 0, 14, 1.5); W.scene.add(pl); }
  const puffs = smoke ? times.map((tk) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex(), color: 0xe0d0c0, transparent: true, opacity: 0, depthWrite: false })); p.visible = false; W.scene.add(p); return { tk, p, pos: null, rot: rr(0, 6) }; }) : [];
  W.shooters.push({ mesh, ux, uy, tipFn, times, size, sp, pl, puffs, dir, intensity });
}

export function animateWorld(W, t) {
  const cam = W.camera;
  // characters
  for (const m of W.chars) {
    const u = m.userData, a = u.anim, s = u.s;
    let x = u.bx, z = u.bz, dy = 0, rz = u.rotZ0, sy = 1;
    if (a.type === 'idle') { const w = Math.sin(t * 2.6 + u.ph); dy = w * 0.018 * s; rz += Math.sin(t * 1.9 + u.ph) * 0.02; sy = 1 + w * 0.012; }
    else if (a.type === 'hop') { const f = a.f || 6, k = Math.abs(Math.sin(t * f + u.ph)); dy = k * (a.amp ?? 0.2) * s; rz += Math.sin(t * f + u.ph) * 0.07; }
    else if (a.type === 'wobble') { rz += Math.sin(t * 3.2 + u.ph) * 0.13; x += Math.sin(t * 1.6 + u.ph) * 0.1; dy = Math.abs(Math.sin(t * 3.2 + u.ph)) * 0.04 * s; }
    else if (a.type === 'path') {
      const ks = a.keys; let i = 0; while (i < ks.length - 1 && t > ks[i + 1].t) i++;
      const k0 = ks[i], k1 = ks[Math.min(i + 1, ks.length - 1)];
      const p = k1.t === k0.t ? 1 : sstep((t - k0.t) / (k1.t - k0.t));
      x = k0.x + (k1.x - k0.x) * p; z = k0.z + (k1.z - k0.z) * p;
      const moving = t > ks[0].t && t < ks[ks.length - 1].t && (k0.x !== k1.x || k0.z !== k1.z) && p > 0 && p < 1;
      const f = a.f || 7;
      if (moving) { dy = Math.abs(Math.sin(t * f + u.ph)) * (a.amp ?? 0.12) * s; rz += Math.sin(t * f + u.ph) * 0.06; }
      else { dy = Math.sin(t * 2.6 + u.ph) * 0.018 * s; rz += Math.sin(t * 1.9 + u.ph) * 0.02; }
    }
    if (a.fallAt !== undefined && t > a.fallAt) { const pf = sstep((t - a.fallAt) / 0.45); rz += (a.fallDir || 1) * pf * 1.5; dy -= pf * 0.75 * s; }
    if (a.bob) dy += Math.sin(t * a.bob + u.ph) * (a.bobAmp ?? 0.1) * s;
    if (a.sway) rz += Math.sin(t * a.sway + u.ph) * (a.swayAmp ?? 0.08);
    const rc = u.recoil || 0; rz += -rc * 0.05 * (u.flip ? -1 : 1); dy += rc * 0.04;
    m.position.set(x, u.by + dy, z);
    m.lookAt(cam.position.x, m.position.y, cam.position.z);
    m.scale.set(u.flip ? -1 : 1, sy, 1); m.rotateZ(rz);
    if (u.shadow) u.shadow.position.set(x + u.sdx, 0.03, z + u.sdz);
  }
  // shooters / muzzle flashes
  W.activeFlashes = 0;
  for (const sh of W.shooters) {
    const tip = sh.tipFn ? sh.tipFn() : charPoint(sh.mesh, sh.ux, sh.uy);
    let idx = -1, last = -1;
    sh.times.forEach((tk, i) => { if (t >= tk && t < tk + 0.14) idx = i; if (t >= tk) last = i; });
    if (sh.mesh) sh.mesh.userData.recoil = last >= 0 ? Math.exp(-(t - sh.times[last]) * 16) : 0;
    if (idx >= 0) {
      W.activeFlashes++;
      sh.sp.visible = true; sh.sp.position.copy(tip); sh.sp.scale.setScalar(sh.size * (0.8 + 0.5 * hh(Math.floor(t * 24) + idx * 7)));
      sh.sp.material.rotation = hh(Math.floor(t * 24) * 3 + idx) * 6;
      if (sh.pl) { sh.pl.intensity = sh.intensity; sh.pl.position.copy(tip); }
    } else { sh.sp.visible = false; if (sh.pl) sh.pl.intensity = 0; }
    sh.puffs.forEach((pf) => {
      const age = t - pf.tk;
      if (age < 0 || age > 1.9) { pf.p.visible = false; return; }
      if (!pf.pos) pf.pos = tip.clone();
      pf.p.visible = true; pf.p.position.set(pf.pos.x + sh.dir * age * 0.5, pf.pos.y + age * 0.55, pf.pos.z);
      pf.p.scale.setScalar(0.5 + age * 1.5); pf.p.material.opacity = 0.5 * (1 - age / 1.9); pf.p.material.rotation = pf.rot + age * 0.3;
    });
  }
  // dust
  for (const d of W.dusts) {
    const pa = d.pts.geometry.attributes.position, n = pa.count, bx = d.box[0] * 2;
    for (let i = 0; i < n; i++) {
      const b0 = d.base[i * 3] - d.center[0] + d.box[0];
      const xx = ((b0 + t * 0.55) % bx + bx) % bx - d.box[0] + d.center[0];
      pa.setXYZ(i, xx, d.base[i * 3 + 1] + Math.sin(t * 0.9 + i * 1.7) * 0.25, d.base[i * 3 + 2] + Math.cos(t * 0.6 + i) * 0.18);
    }
    pa.needsUpdate = true;
  }
  // ambient smoke
  for (const sm of W.smokes) {
    const age = ((t * 0.09 + sm.ph) % 1);
    sm.sp.position.set(sm.p.x + age * 0.8, sm.p.y + age * 1.2, sm.p.z); sm.sp.scale.setScalar(sm.size * (1 + age * 0.5));
    sm.sp.material.opacity = sm.op * Math.sin(age * Math.PI); sm.sp.material.rotation += 0.002;
  }
  // flames
  for (const f of W.flames) {
    const k = 1 + 0.12 * Math.sin(t * 23 + f.ph) + 0.08 * Math.sin(t * 37 + f.ph * 2) + 0.05 * hh(Math.floor(t * 24) + f.ph);
    f.sprites.forEach((o) => o.s.scale.set(o.sx * (0.92 + 0.1 * k), o.sy * k, 1));
    if (f.light) f.light.intensity = f.baseI * (0.85 + 0.3 * hh(Math.floor(t * 20) + f.ph * 3));
  }
  for (const fn of W.extras) fn(t);
}

export function renderFrame(W, t, cam) {
  const c = W.camera;
  const [p0, l0, f0, p1, l1, f1, u] = [cam.p0, cam.l0, cam.f0, cam.p1, cam.l1, cam.f1, cam.u];
  const lerp = (a, b) => a + (b - a) * u;
  let px = lerp(p0[0], p1[0]), py = lerp(p0[1], p1[1]), pz = lerp(p0[2], p1[2]);
  const shake = Math.min(1, (W.activeFlashes || 0) / 3) * (cam.shake ?? 1) * 0.035 + (cam.hand ?? 0.006);
  px += (hh(Math.floor(t * 24) * 1.3) - 0.5) * shake * 2; py += (hh(Math.floor(t * 24) * 2.7) - 0.5) * shake * 2;
  c.position.set(px, py, pz);
  c.fov = lerp(f0, f1) * (1 - 0.16 * (cam.punch || 0)); c.updateProjectionMatrix();
  if (!W.flashMesh) { W.flashMesh = new THREE.Mesh(new THREE.PlaneGeometry(4, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); W.flashMesh.position.set(0, 0, -0.3); W.flashMesh.renderOrder = 999; c.add(W.flashMesh); W.scene.add(c); }
  W.flashMesh.material.opacity = cam.flash || 0; W.flashMesh.visible = (cam.flash || 0) > 0.001;
  c.lookAt(lerp(l0[0], l1[0]), lerp(l0[1], l1[1]), lerp(l0[2], l1[2]));
  animateWorld(W, t);   // chars face camera, animations at time t
  W.renderer.render(W.scene, c);
  return W.renderer.domElement.toDataURL('image/jpeg', 0.93);
}
