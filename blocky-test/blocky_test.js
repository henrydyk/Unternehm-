import { createStage, addRoad, makeBuilding, makeBarrel, makeCrate, makeCactus, makeHay, makeFence, makeBlocky, muzzleFlash, setCam, box, THREE, rs } from './blocky.js';
const W = createStage(1080, 1920);
addRoad(W, 0, -20, 16, 140, '#e2bd78');
makeBuilding(W, -24, -18, { w: 18, h: 10, d: 14, wall: '#e0884a', roof: '#8a3a22', text: 'SALOON', ry: Math.PI / 2, signBg: '#7a2a1a' });
makeBuilding(W, 24, -22, { w: 18, h: 9, d: 14, wall: '#4aa8e0', roof: '#2a5a8a', text: 'BANK', ry: -Math.PI / 2, signBg: '#1a3a6a' });
makeBuilding(W, -24, -42, { w: 18, h: 11, d: 14, wall: '#f0d060', roof: '#9a5a22', text: 'HOTEL', ry: Math.PI / 2, signBg: '#6a3a1a' });
makeBuilding(W, 24, -44, { w: 18, h: 9, d: 14, wall: '#e05a5a', roof: '#6a2a2a', text: 'STORE', ry: -Math.PI / 2, signBg: '#4a1a1a' });
for (const [x, z] of [[-13, 4], [-13.5, -8], [13.5, -4], [9.5, -30]]) makeBarrel(W, x, z);
for (const [x, z] of [[11, 6], [12, -16]]) makeCrate(W, x, z);
for (const [x, z] of [[-14, 18], [15, 14], [-16, -28]]) makeCactus(W, x, z, rs(5, 8));
makeHay(W, 9, 10); makeHay(W, -11, 12); makeFence(W, -18, 24, 8, 0);
const sheriff = makeBlocky(W, { shirt: '#2f6fe0', pants: '#2a3a8a', hat: true, hatColor: '#c8923a', star: true, vest: '#8a5a2a', face: 'smile', mustache: '#6a3a1a' });
const outlaw = makeBlocky(W, { shirt: '#3a3a3a', pants: '#222', skin: '#e8b070', hat: true, hatColor: '#1a1a1a', bandana: '#d8282b', face: 'angry', star: false, boots: '#111' });
outlaw.root.position.set(6, 0, -16); outlaw.root.rotation.y = 0.35;
const flash = muzzleFlash(W);
const sp = []; for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: i % 3 ? 0xfff1a0 : 0xffffff })); m.position.set(rs(-14, 14), rs(1, 12), rs(-30, 20)); W.scene.add(m); sp.push(m); }
for (const x of [-9.5, 9.5]) { const lamp = box(0.5, 6, 0.5, '#5a3a1a'); lamp.position.set(x, 3, -26); W.scene.add(lamp); const bulb = box(1.2, 1.2, 1.2, '#ffe9a0'); bulb.position.set(x, 6.4, -26); W.scene.add(bulb); }
const shots = [{ t0: 0, t1: 1.6, c: { p0: [3.5, 4.4, 17], l0: [0, 4.2, -5], f0: 58, p1: [2.2, 4.0, 11], l1: [0, 4.4, -2], f1: 52 } }, { t0: 1.6, t1: 3.0, c: { p0: [4, 1.3, 7], l0: [0, 1.6, 0], f0: 64, p1: [2, 1.5, 4], l1: [0, 2.2, 1], f1: 58 } }, { t0: 3.0, t1: 4.4, c: { p0: [0.6, 6.2, 7.2], l0: [0, 5.5, 0], f0: 40, p1: [0.2, 5.8, 5.2], l1: [0, 5.5, 0], f1: 34 } }, { t0: 4.4, t1: 6.0, c: { p0: [-7, 3.4, 7], l0: [5, 4.6, -12], f0: 50, p1: [-5.5, 3.6, 3.5], l1: [5, 4.6, -13], f1: 46 } }];
const shots_t = [4.6, 5.1, 5.6];
window.frame = (t) => {
  sp.forEach((m, i) => { m.position.y += Math.sin(t * 2 + i) * 0.004; m.rotation.x = t * 2 + i; m.rotation.y = t * 1.5 + i; m.position.x += Math.sin(t + i) * 0.003; });
  const z = t < 3.0 ? -22 + 7.4 * t : 0; sheriff.root.position.set(0, 0, z); sheriff.root.rotation.y = 0;
  if (t < 3.0) sheriff.pose('walk', t, { speed: 1.2 }); else if (t < 4.4) { sheriff.pose('wave', t); sheriff.setFace('open'); } else sheriff.pose('handsup', t);
  let rec = 0; for (const s of shots_t) { const d = t - s; if (d >= 0 && d < 0.25) rec = 1 - d / 0.25; }
  if (t < 4.4) outlaw.pose('idle', t); else outlaw.pose('aim', t, { recoil: rec });
  const fl = shots_t.some((s) => t >= s && t < s + 0.1); flash.visible = fl; if (fl) { const wp = new THREE.Vector3(); outlaw.gun.localToWorld(wp.set(0, 0.0, 1.5)); flash.position.copy(wp); flash.scale.setScalar(3.5); }
  const sh = shots.find((s) => t >= s.t0 && t < s.t1) || shots[shots.length - 1]; setCam(W, sh.c, Math.min(1, (t - sh.t0) / (sh.t1 - sh.t0)));
  W.renderer.render(W.scene, W.camera); return W.renderer.domElement.toDataURL('image/jpeg', 0.93);
};
window.__done = true;
