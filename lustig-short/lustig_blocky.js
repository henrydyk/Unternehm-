import { createStage, addRoad, makeBuilding, makeBarrel, makeCrate, makeBlocky, setCam, box, cyl, makeSign, nameTag, addHair, addGlasses, makeBoard, makeRing, makeConfetti, stepConfetti, makeGold, makeBubble, THREE, rs } from './blocky.js';

const T = window.FIRE3 || { t0: {}, t1: {} };
const t0 = (id, d = 0) => (T.t0[id] !== undefined ? T.t0[id] : d); const t1 = (id, d = 3) => (T.t1[id] !== undefined ? T.t1[id] : d);
const W = createStage(1080, 1920, { sunI: 2.6 });
const ex = []; const cams = {};
const SHOT = (id, p0, l0, f0, p1, l1, f1) => { cams[id] = { p0, l0, f0, p1: p1 || p0, l1: l1 || l0, f1: f1 ?? f0 }; };
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)); const sm = (x) => x * x * (3 - 2 * x);
const at = (r, x, y, z, ry = 0) => { r.root.position.set(x, y, z); r.root.rotation.y = ry; return r; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const card = (w, h, draw, pw = 512, ph = 512) => { const c = cv(pw, ph); const g = c.getContext('2d'); draw(g, pw, ph); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); return m; };
const lines = (arr, bg, fg, border) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); if (border) { g.strokeStyle = border; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; arr.forEach((l, i) => { g.font = `bold ${l[1]}px Arial Black, Impact, sans-serif`; g.fillText(l[0], w / 2, h * (i + 1) / (arr.length + 1)); }); };

// ---------- avatars
const lustig = () => { const r = makeBlocky(W, { shirt: '#1a1a22', pants: '#1a1a22', hat: true, hatColor: '#111', star: false, face: 'smile', vest: '#8a2a2a', mustache: '#2a1a0a', boots: '#111' }); return r; };
const dealer = (i) => { const r = makeBlocky(W, { shirt: ['#7a5a3a', '#4a6a8a', '#8a4a4a', '#5a7a4a', '#8a7a3a', '#6a4a7a'][i], pants: '#3a3a3a', hat: i % 2 === 0, hatColor: ['#3a2a1a', '#5a5a5a'][i % 2], star: false, face: 'smile', skin: ['#f2c07a', '#e8b070', '#d9a066'][i % 3] }); addHair(r, ['#4a3a2a', '#222', '#8a6a3a'][i % 3]); return r; };
const poisson = () => { const r = makeBlocky(W, { shirt: '#f0f0f0', pants: '#4a5a8a', hat: false, star: false, face: 'smile', vest: '#2a4a8a', mustache: '#6a4a2a' }); addHair(r, '#6a4a2a'); addGlasses(r); return r; };
const cop = () => makeBlocky(W, { shirt: '#2a3a6a', pants: '#1a2a4a', hat: true, hatColor: '#1a2a4a', star: true, face: 'angry', boots: '#111' });

// ---------- Eiffel tower
const eiffel = (x, z, s = 1) => { const g = new THREE.Group(); const iron = '#7a5a3a', dk = '#5a3e26';
  const strut = (p, q, th = 0.9) => { const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const m = box(th, th, d.length(), iron); m.position.set((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); m.lookAt(new THREE.Vector3(q[0], q[1], q[2])); g.add(m); };
  const tier = (rb, rt, y0, y1, th) => { for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) strut([sx * rb, y0, sz * rb], [sx * rt, y1, sz * rt], th);
    for (const [y, r] of [[y0, rb], [y1, rt]]) { for (const sg of [-1, 1]) { const bx = box(2 * r, th * 0.7, th * 0.7, dk); bx.position.set(0, y, sg * r); const bz = box(th * 0.7, th * 0.7, 2 * r, dk); bz.position.set(sg * r, y, 0); g.add(bx, bz); } }
    const ym = (y0 + y1) / 2, rm = (rb + rt) / 2; for (const [sx, sz] of [[-1, -1], [1, 1]]) { strut([sx * rb, y0, sz * rb], [-sx * rm * 0.2 + sx * rt * 0.2, y1, sz * rt], th * 0.4); } };
  tier(12, 6, 0, 26, 2.2);
  for (const sg of [-1, 1]) { const arc = box(18, 2.2, 1.6, iron); arc.position.set(0, 9, sg * 11); const arc2 = box(1.6, 2.2, 18, iron); arc2.position.set(sg * 11, 9, 0); g.add(arc, arc2); }
  const p1 = box(14, 1.6, 14, dk); p1.position.y = 26; g.add(p1); tier(5, 2.4, 27, 48, 1.4); const p2 = box(7, 1.2, 7, dk); p2.position.y = 48; g.add(p2); tier(2, 0.7, 49, 72, 0.9);
  const sp = cyl(0.15, 0.5, 12, dk, 6); sp.position.y = 78; g.add(sp);
  g.position.set(x, 0, z); g.scale.setScalar(s); W.scene.add(g); return g; };
const street = (ox, len = 120) => { addRoad(W, ox, -20, 22, len, '#bfb8a8'); for (const sx of [-1, 1]) { const w = box(8, 0.5, len, '#e8e0d0'); w.position.set(ox + sx * 15, 0.25, -20); W.scene.add(w); } };
const lamp = (x, z) => { const p = box(0.5, 7, 0.5, '#222'); p.position.set(x, 3.5, z); const b = box(1.3, 1.3, 1.3, '#ffe9a0', { emissive: '#ffe9a0' }); b.position.set(x, 7.4, z); W.scene.add(p, b); };
const sp = []; for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: i % 3 ? 0xfff1a0 : 0xffffff, fog: false })); m.userData = { x: rs(-1.1, 1.1), y: rs(-1.4, 1.4), z: rs(-3, -12), v: rs(0.2, 0.7), ph: rs(0, 6) }; W.camera.add(m); sp.push(m); }

// ===================================================== E (0): hook set - Eiffel + Lustig + Poisson
{ const ox = 0; street(ox); eiffel(ox, -48, 1); lamp(ox - 11, 6); lamp(ox + 11, -10);
  makeBuilding(W, ox - 34, -26, { w: 20, h: 12, d: 14, wall: '#e8dcc0', roof: '#4a5a6a', text: 'PARIS', ry: Math.PI / 2, signBg: '#2a3a6a' }); makeBuilding(W, ox + 34, -30, { w: 20, h: 11, d: 14, wall: '#d8c0a0', roof: '#6a4a4a', text: 'CAFE', ry: -Math.PI / 2, signBg: '#7a2a2a' });
  const L = at(lustig(), ox - 1.5, 0, 6, 0.15); nameTag(W, L, 'HELLO MY NAME IS', 'VICTOR LUSTIG', { bg: '#1a1a22' });
  const P = at(poisson(), ox + 6, 0, 0, -0.3); const C = at(cop(), ox - 7, 0, -4, 0.5);
  const drops = []; for (let i = 0; i < 6; i++) { const d = box(0.22, 0.4, 0.1, '#4ac8ff'); d.visible = false; W.scene.add(d); drops.push(d); }
  const bub = makeBubble(W, 'TOO EMBARRASSED!', ox + 6, 11.5, 0); bub.scale.setScalar(1.6); bub.visible = false; const sg = makeSign('POLICE', 6, 1.6, '#1a2a6a', '#fff'); sg.position.set(ox - 7, 8.5, -4); sg.scale.setScalar(1.0); W.scene.add(sg); sg.visible = false;
  const tw = new THREE.Group(); const tf = card(7, 1.6, lines([['EIFFEL TOWER', 90]], '#ffd21f', '#111'), 1024, 230); tw.add(tf); tw.position.set(ox, 22, -30); W.scene.add(tw); tw.visible = false;
  ex.push((t) => { L.pose(t < t0('e2') ? 'wave' : 'idle', t); P.pose('idle', t); C.pose('idle', t); const emb = t >= t0('e2');
    P.setFace && 0; for (let i = 0; i < 6; i++) { const d = drops[i]; d.visible = emb; const ph = ((t * 1.6 + i * 0.37) % 1); d.position.set(ox + 6 + Math.sin(i * 2.1) * 1.3, 8.5 - ph * 4, 1 + Math.cos(i) * 0.8); }
    P.body.rotation.x = emb ? 0.25 : 0; P.root.position.x = ox + 6 + (emb ? Math.sin(t * 40) * 0.06 : 0); bub.visible = emb; sg.visible = emb; tw.visible = t < t0('e2'); tw.position.y = 22 + Math.sin(t * 2) * 0.4; });
  SHOT('e1', [ox - 8, 2.6, 22], [ox, 24, -48], 72, [ox - 3, 5.2, 14], [ox, 18, -48], 66);
  SHOT('e2', [ox + 1, 5.6, 14], [ox + 6, 5.8, 0], 58, [ox + 4, 5.8, 10.5], [ox + 6, 6, 0], 52);
  SHOT('e3', [ox - 14, 4, 12], [ox + 1, 4.6, 0], 76, [ox - 6, 4.2, 9], [ox, 5, 0], 62);
}
// ===================================================== P (100): Paris 1925
{ const ox = 100; street(ox); eiffel(ox + 4, -70, 1.2); lamp(ox - 11, 4); lamp(ox + 11, -14);
  makeBuilding(W, ox - 36, -22, { w: 22, h: 13, d: 14, wall: '#e0d0b0', roof: '#5a6a7a', text: 'GRAND CAFE', ry: Math.PI / 2, signBg: '#7a2a2a' }); makeBuilding(W, ox + 36, -24, { w: 22, h: 12, d: 14, wall: '#d8c8b0', roof: '#6a5a5a', text: 'BOULANGERIE', ry: -Math.PI / 2, signBg: '#8a5a1a' });
  const s1 = makeSign('PARIS 1925', 20, 4.6, '#2a3a6a', '#ffe9a0'); s1.position.set(ox, 14, -8); W.scene.add(s1); const p1 = box(1, 14, 1, '#4a3a2a'); p1.position.set(ox - 9, 7, -8); const p2 = p1.clone(); p2.position.x = ox + 9; W.scene.add(p1, p2);
  const L = at(lustig(), ox, 0, 7, 0); const paper = card(5.2, 3.8, lines([['PARIS NEWS', 70], ['EIFFEL TOWER', 64], ['COSTS RISE!', 70]], '#f2ecd8', '#222', '#444'), 640, 470); paper.position.set(ox, 3.6, 8.2); W.scene.add(paper);
  const bd = makeBoard(W, ox, 12.5, -14, 'REPAIR BILL', { value: 0, w: 14, h: 6.4 }); bd.g.visible = false; const gm = makeConfetti(W, 70, ox, 12, 4, 6); const coin = gm; let lastN = -1;
  ex.push((t) => { L.pose('idle', t); L.headG.rotation.x = 0.35; L.armL.rotation.x = -1.2; L.armR.rotation.x = -1.2; paper.rotation.z = Math.sin(t * 2) * 0.03;
    const on = t >= t0('p3') && t < t1('p3') + 0.2; bd.g.visible = on; s1.visible = t < t0('p3'); const u = cl((t - t0('p3')) / Math.max(0.2, t1('p3') - t0('p3'))); const n = Math.round(u * 98 + 1) * 1000; if (n !== lastN) { bd.draw('$' + n.toLocaleString('en-US')); lastN = n; } coin.forEach((m) => { m.visible = on; }); stepConfetti(coin, t); paper.visible = t < t0('p3'); });
  SHOT('p1', [ox - 6, 3.4, 20], [ox, 12, -8], 78, [ox - 2, 6, 14], [ox, 12, -8], 68);
  SHOT('p2', [ox - 4, 5.8, 19], [ox, 5.2, 7.5], 52, [ox - 2, 5.8, 15.5], [ox, 5.2, 7.5], 46);
  SHOT('p3', [ox, 9, 22], [ox, 10, -14], 68, [ox, 10, 12], [ox, 11, -14], 58);
}
// ===================================================== C (200): official + dealers + hotel
{ const ox = 200; street(ox); eiffel(ox + 30, -90, 1.4); lamp(ox - 12, 4);
  const hot = makeBuilding(W, ox, -22, { w: 34, h: 16, d: 16, wall: '#efe4c8', roof: '#8a6a3a', text: 'HOTEL DE CRILLON', ry: 0, signBg: '#4a2a1a' }); hot.rotation.y = 0;
  const L = at(lustig(), ox - 1, 0, 4, 0); const badge = nameTag(W, L, 'MINISTRY OF POSTS', 'OFFICIAL', { bg: '#1a3a8a' });
  const ds = []; for (let i = 0; i < 6; i++) { const d = at(dealer(i), ox - 12.5 + i * 5, 0, 12, Math.PI); ds.push(d); } const tg = nameTag(W, ds[2], 'HELLO MY NAME IS', 'SCRAP DEALER', { bg: '#7a5a1a' });
  const stamp = card(9, 4.2, lines([['TOP', 150], ['SECRET', 150]], '#ffffff', '#c82020', '#c82020'), 640, 300); stamp.position.set(ox, 8, 7); stamp.visible = false; W.scene.add(stamp);
  const sc = []; for (let i = 0; i < 6; i++) { const r = makeRing(W, 0xffd21f); sc.push(r); }
  const tw = eiffel(ox, -40, 0.42); const bub = makeBubble(W, 'SCRAPPED!', ox, 40, -30, '#ff7a7a'); bub.scale.setScalar(2.4); bub.visible = false; const fin = makeSign('FINGER', 0.1, 0.1, '#000'); fin.visible = false;
  ex.push((t) => { const a = t0('c2'); L.pose(t >= t0('c1') && t < a ? 'wave' : (t >= t0('c5') ? 'point' : 'idle'), t); L.root.position.z = t >= t0('c3') ? 4 : 4; L.root.rotation.y = t >= t0('c2') && t < t0('c4') ? 0.0 : 0;
    ds.forEach((d, i) => { d.root.visible = t >= a - 0.05; d.pose(t >= a ? 'idle' : 'idle', t); d.root.position.y = t >= a && t < a + 1.6 ? Math.abs(Math.sin((t - a) * 9 + i)) * 0.4 : 0; }); sc.forEach((r, i) => { const k = (t - a - i * 0.18); r.visible = k >= 0 && k < 0.7; r.rotation.x = Math.PI / 2; r.position.set(ox - 12.5 + i * 5, 6.8, 12); r.scale.setScalar(0.8 + k * 3); r.material.opacity = 0.9 - k * 1.2; });
    const k4 = t - t0('c4'); tw.rotation.z = k4 > 0 ? Math.sin(k4 * 30) * 0.05 * Math.max(0, 1 - k4 / 1.4) : 0; tw.scale.setScalar(0.42 * (1 - (k4 > 0.6 ? cl((k4 - 0.6) / 0.5) * 0.5 : 0))); bub.visible = k4 > 0.5 && k4 < t1('c4') - t0('c4') + 0.4;
    const k5 = t - t0('c5'); stamp.visible = k5 >= 0; const s = k5 < 0 ? 3 : 1 + Math.max(0, 1 - k5 * 6) * 2; stamp.scale.setScalar(s); stamp.rotation.z = -0.12; });
  SHOT('c1', [ox - 4, 5.4, 15], [ox - 1, 4.8, 4], 56, [ox - 2, 5.4, 12], [ox - 1, 5, 4], 48);
  SHOT('c2', [ox - 8, 5.4, 32], [ox, 5, 12], 70, [ox - 3, 6, 27], [ox, 5.5, 12], 64);
  SHOT('c3', [ox - 22, 6, 34], [ox, 8, -22], 74, [ox - 12, 6, 24], [ox, 9, -22], 66);
  SHOT('c4', [ox, 14, 28], [ox, 18, -34], 74, [ox, 20, 14], [ox, 20, -34], 64);
  SHOT('c5', [ox + 4, 6, 18], [ox, 6.4, 6], 56, [ox + 2, 6.2, 14], [ox, 6.4, 6], 46);
}
// ===================================================== D (300): Poisson pays
{ const ox = 300; street(ox); lamp(ox - 12, 4); makeBuilding(W, ox - 36, -22, { w: 22, h: 12, d: 14, wall: '#e0d0b0', roof: '#5a6a7a', text: 'HOTEL', ry: Math.PI / 2, signBg: '#4a2a1a' });
  const P = at(poisson(), ox + 3, 0, 4, -Math.PI / 2 + 0.5); const tg = nameTag(W, P, 'HELLO MY NAME IS', 'ANDRE POISSON', { bg: '#2a4a8a' }); const L = at(lustig(), ox - 3, 0, 4, Math.PI / 2 - 0.5);
  const stacks = []; for (let i = 0; i < 5; i++) { const g = makeGold(W, ox - 1 + (i - 2) * 3, 4.2); g.scale.setScalar(0.7); g.visible = false; stacks.push(g); const gg = g; gg.position.y = 0; }
  const bills = makeConfetti(W, 90, ox, 12, 4, 8); const env = box(3.6, 0.3, 2.4, '#c82a2a'); const flap = box(3.6, 0.12, 1.2, '#a01818'); flap.position.set(0, 0.2, 0.6); env.add(flap); env.visible = false; W.scene.add(env); const ring = makeRing(W, 0x7aff7a); const bub = makeBubble(W, 'A LITTLE EXTRA!', ox - 3, 11, 4); bub.scale.setScalar(1.6); bub.visible = false;
  ex.push((t) => { const k2 = t - t0('d2'), k3 = t - t0('d3'); P.pose(k2 > 0 ? 'wave' : 'idle', t); L.pose(k3 > 0 ? 'laugh' : 'idle', t); P.headG.rotation.x = k2 < 0 ? Math.sin(t * 6) * 0.2 : 0;
    stacks.forEach((g, i) => { g.visible = k2 > i * 0.18; g.position.y = 5 + (k2 > i * 0.18 ? Math.max(0, 0.6 - (k2 - i * 0.18) * 3) * 3 : 5); g.position.y = 5.2; g.position.z = 4 + 1.6; g.scale.setScalar(0.5); }); bills.forEach((m) => { m.visible = k2 > 0.2 && k3 < 0; }); stepConfetti(bills, t);
    env.visible = k3 > 0; env.position.set(ox + 0.5 - k3 * 0.3, 6.4 + Math.sin(t * 5) * 0.1, 5.4); env.rotation.set(-0.9, 0.2, 0.2); const r = k3 % 1; ring.visible = k3 > 0; ring.position.set(ox + 0.4, 6.6, 5.8); ring.scale.setScalar(1.5 + r * 3.5); ring.material.opacity = 0.9 - r * 0.9; bub.visible = k3 > 0.1; });
  SHOT('d1', [ox - 4, 5.2, 14], [ox, 5, 4], 60, [ox - 1, 5.2, 11.2], [ox, 5, 4], 50);
  SHOT('d2', [ox, 8, 16], [ox, 5.4, 4.5], 72, [ox, 7, 11], [ox, 5.6, 4.5], 62);
  SHOT('d3', [ox + 3, 7.4, 12], [ox + 0.4, 6.4, 5.4], 54, [ox + 2, 7, 9.4], [ox + 0.4, 6.4, 5.4], 40);
}
// ===================================================== F (400): ending
{ const ox = 400; street(ox, 200); lamp(ox - 12, 4); eiffel(ox - 30, -60, 1);
  const P = at(poisson(), ox, 0, 6, 0); const sw = []; for (let i = 0; i < 8; i++) { const d = box(0.24, 0.44, 0.1, '#4ac8ff'); W.scene.add(d); sw.push(d); } const bub = makeBubble(W, 'POLICE? NO WAY!', ox, 11.5, 6); bub.scale.setScalar(1.7);
  const L = at(lustig(), ox + 4, 0, 4, -Math.PI / 2); const bag = box(1.6, 1.2, 0.6, '#5a3a1a'); const sg = makeSign('VIENNA', 10, 2.4, '#c82a2a', '#fff'); sg.position.set(ox + 30, 8, 2); W.scene.add(sg);
  const trn = new THREE.Group(); const tb = box(14, 5, 5, '#2a6a3a'); tb.position.y = 3.5; trn.add(tb); for (let i = 0; i < 4; i++) { const w = box(2.2, 2, 0.2, '#bfe6ff'); w.position.set(-5 + i * 3.3, 4.2, 2.6); trn.add(w); } trn.position.set(ox + 38, 0, 2); W.scene.add(trn); W.scene.add(bag);
  const wink = makeBubble(W, 'ONE MORE TIME?', ox, 11, 6, '#ffd21f'); wink.scale.setScalar(1.7); wink.visible = false; const rq = makeRing(W, 0xffd21f);
  ex.push((t) => { const a = t0('f2'), c = t0('f3'); const run = t >= a && t < c; P.pose('idle', t); P.body.rotation.x = 0.22; P.root.position.x = ox + Math.sin(t * 38) * 0.05; sw.forEach((d, i) => { const ph = (t * 1.5 + i * 0.29) % 1; d.position.set(ox + Math.sin(i * 2.3) * 1.5, 8.6 - ph * 4.2, 6.9 + Math.cos(i) * 0.5); d.visible = t < a; }); bub.visible = t < a;
    if (t < a) { L.root.visible = false; bag.visible = false; } else if (run) { L.root.visible = true; const k = t - a; L.pose('run', t); L.root.position.set(ox + 4 + k * 8, 0, 3); L.root.rotation.y = Math.PI / 2; bag.visible = true; bag.position.set(L.root.position.x + 0.4, 2.6, 3.8); P.root.visible = false; }
    else { L.root.visible = true; L.pose('wave', t); L.root.position.set(ox, 0, 6); L.root.rotation.y = 0; L.headG.rotation.z = 0.15; bag.visible = false; P.root.visible = true; P.root.position.x = ox + 8; wink.visible = true; const r = (t - c) % 1; rq.visible = true; rq.position.set(ox, 5, 7); rq.scale.setScalar(1.5 + r * 3); rq.material.opacity = 0.9 - r * 0.9; wink.position.set(ox, 11, 6); }
    trn.position.x = ox + 38 + (t >= a ? Math.max(0, (t - a - 1.0)) * 7 : 0); });
  SHOT('f1', [ox + 4, 5.8, 18], [ox, 5.8, 6], 58, [ox + 2, 5.8, 15], [ox, 5.8, 6], 52);
  SHOT('f2', [ox + 2, 3.8, 14], [ox + 9, 4.2, 3], 80, [ox + 10, 3.8, 14], [ox + 20, 4.4, 3], 72);
  SHOT('f3', [ox - 5, 5.8, 20], [ox, 5.8, 6], 60, [ox - 2, 5.8, 16], [ox, 6, 6], 52);
}

window.shotIds = Object.keys(cams);
window.frameShot = (id, t, u, extra = {}) => {
  ex.forEach((f) => f(t)); sp.forEach((m, i) => { const d = m.userData; m.position.set(d.x * -d.z * 0.5, d.y * -d.z * 0.5 + Math.sin(t * d.v + d.ph) * 0.4, d.z); m.rotation.x = t * 2 + i; m.rotation.y = t + i; });
  const c = cams[id]; setCam(W, c, u); if (extra.punch) { W.camera.fov *= 1 - 0.1 * extra.punch; W.camera.updateProjectionMatrix(); }
  W.renderer.render(W.scene, W.camera); return W.renderer.domElement.toDataURL('image/jpeg', 0.93);
};
window.__done = true;
