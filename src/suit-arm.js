// ============================================================
// GREYZONE — space-suit arms of the player (宇宙基地): the first-person arms wear the suit on maps without air.
// Glove and sleeve come from public/models/arms/suit.glb + suit_*.webp (tools/blender/suit.py): the same skeleton and the same palm
// as the work glove, so every grip of every weapon fits as it is. Loaded only when such a map starts.
// The hard parts are made here: the wrist ring with its locking collar, the buckle on the back of the hand and, on the left
// forearm, the checklist every spacewalker carries.
//   suitArms(on)   weather.js: called whenever a map's look is applied
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { armMats, wear } from './arm-rig.js';
import { finish, dress } from './blade-finish.js';
import { sharedGeometry } from './weapon-models.js';

const RING_T = 0.0545, TAU = Math.PI * 2;      // tools/blender/suit.py
const M = (c, metal, rough, o = {}) => new THREE.MeshStandardMaterial({ color: c, metalness: metal, roughness: rough, ...o });

/** Ring round the forearm (local z): profile [[r, z], …] from the glove side to the elbow side and back along the inside. */
function ring(pr, seg = 72, mod = null) {
  const P = [], n = pr.length, at = (i, j) => { const a = i / seg * TAU, [r, z] = pr[j % n], k = r + (mod ? mod(a, j % n) : 0); return [Math.sin(a) * k, Math.cos(a) * k, z]; };
  for (let i = 0; i < seg; i++) for (let j = 0; j < n; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); P.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return smooth(g);
}
/** Normals of a triangle soup, smoothed over edges flatter than ~35 degrees. */
function smooth(g) {
  const p = g.attributes.position.array, n = p.length / 9, N = new Float32Array(p.length), F = new Float32Array(n * 3), at = new Map(), key = (o) => `${Math.round(p[o] * 2e5)},${Math.round(p[o + 1] * 2e5)},${Math.round(p[o + 2] * 2e5)}`;
  for (let t = 0; t < n; t++) {
    const o = t * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2]; F[t * 3] = ay * bz - az * by; F[t * 3 + 1] = az * bx - ax * bz; F[t * 3 + 2] = ax * by - ay * bx;
    for (let k = 0; k < 3; k++) { const q = key(o + k * 3); let L = at.get(q); if (!L) at.set(q, L = []); L.push(t); }
  }
  const len = (t) => Math.hypot(F[t * 3], F[t * 3 + 1], F[t * 3 + 2]) || 1e-12;
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const o = t * 9 + k * 3; let x = 0, y = 0, z = 0; const l = len(t);
    for (const u of at.get(key(o))) if ((F[u * 3] * F[t * 3] + F[u * 3 + 1] * F[t * 3 + 1] + F[u * 3 + 2] * F[t * 3 + 2]) > 0.82 * l * len(u)) { x += F[u * 3]; y += F[u * 3 + 1]; z += F[u * 3 + 2]; }
    const m = Math.hypot(x, y, z) || 1; N[o] = x / m; N[o + 1] = y / m; N[o + 2] = z / m;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
const box = (w, h, d, r, x = 0, y = 0, z = 0) => { const g = new RoundedBoxGeometry(w, h, d, 2, r).toNonIndexed(); g.deleteAttribute('uv'); g.translate(x, y, z); return g; };
const screw = (r, h, x, y, z) => { const g = new THREE.CylinderGeometry(r, r * 1.04, h, 14).toNonIndexed(); g.deleteAttribute('uv'); g.translate(x, y, z); return g; };
/** Put a part that was built standing on y = 0 onto the ring at angle a (0 = back of the wrist, + = toward the little finger). */
const onRing = (g, r, a, z) => g.applyMatrix4(new THREE.Matrix4().makeRotationZ(-a).multiply(new THREE.Matrix4().makeTranslation(0, r, z)));

/** The page on top of the checklist. */
function page() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 400; const x = c.getContext('2d'), F = '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif';
  x.fillStyle = '#e9e7da'; x.fillRect(0, 0, 512, 400); x.fillStyle = '#2f8f7d'; x.fillRect(0, 34, 512, 52); x.fillStyle = '#f4f3ea'; x.font = `700 34px ${F}`; x.textBaseline = 'middle'; x.fillText('船外活動 点検表', 24, 61); x.font = `600 22px ${F}`; x.textAlign = 'right'; x.fillText('3 / 12', 492, 62); x.textAlign = 'left';
  const L = [['1', '手袋の固定環', '施錠'], ['2', '兜の固定環', '施錠'], ['3', '酸素の残圧', '6割以上'], ['4', '冷却水', '循環'], ['5', '無線', '3番']];
  L.forEach(([n, a, b], i) => {
    const y = 116 + i * 45; x.strokeStyle = 'rgba(40,44,44,.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(20, y + 22); x.lineTo(492, y + 22); x.stroke();
    x.fillStyle = '#23282a'; x.font = `600 26px ${F}`; x.fillText(n, 28, y); x.fillText(a, 66, y); x.textAlign = 'right'; x.fillText(b, 448, y); x.textAlign = 'left'; x.strokeStyle = '#23282a'; x.lineWidth = 2.5; x.strokeRect(464, y - 12, 24, 24);
    if (i < 3) { x.strokeStyle = '#b2432c'; x.lineWidth = 4; x.beginPath(); x.moveTo(468, y - 1); x.lineTo(475, y + 8); x.lineTo(491, y - 16); x.stroke(); }
  });
  x.fillStyle = '#b2432c'; x.fillRect(0, 344, 512, 56); x.fillStyle = '#f4f3ea'; x.font = `700 25px ${F}`; x.fillText('警報が鳴ったら 右胸の赤い弁を開く', 24, 373);
  for (let i = 0; i < 260; i++) { const k = Math.random(); x.fillStyle = `rgba(70,66,60,${0.05 + k * 0.10})`; const r = 1 + k * k * 22; x.beginPath(); x.ellipse(Math.random() * 512, Math.random() * 400, r, r * (0.4 + Math.random() * 0.6), Math.random() * 3, 0, TAU); x.fill(); }      // dust
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

let H = null;
function hard() {
  if (H) return H; const D = Math.PI / 180;
  const alu = finish(M('#c3c6c8', 0.55, 0.40), 'satin', { age: 0.5, wear: 0.0004 }), dark = finish(M('#4a4e52', 0.9, 0.42), 'satin', { age: 0.8, wear: 0.0005 }), rub = finish(M('#17191b', 0, 0.8), 'rubber', {}), mint = finish(M('#6db3a3', 0.30, 0.44), 'coat', { wear: 0.0006 });
  // two flanges with a rubber seal and the turning collar between them
  const flangeA = ring([[0.0392, -0.0130], [0.0452, -0.0130], [0.0464, -0.0118], [0.0464, -0.0074], [0.0454, -0.0064], [0.0392, -0.0064]]), flangeB = ring([[0.0392, 0.0066], [0.0456, 0.0066], [0.0468, 0.0078], [0.0468, 0.0126], [0.0456, 0.0138], [0.0392, 0.0138]]);
  const seal = ring([[0.0392, -0.0064], [0.0428, -0.0064], [0.0432, -0.0046], [0.0428, -0.0028], [0.0392, -0.0028]], 48), seal2 = ring([[0.0392, 0.0048], [0.0432, 0.0048], [0.0432, 0.0066], [0.0392, 0.0066]], 48);
  const grip = (a, j) => (j > 0 && j < 5 ? -0.0014 * Math.max(0, Math.cos(a * 12)) ** 6 : 0), collar = ring([[0.0392, -0.0028], [0.0480, -0.0028], [0.0494, -0.0014], [0.0494, 0.0034], [0.0480, 0.0048], [0.0392, 0.0048]], 144, grip);
  const bolts = [], ticks = [];
  for (let i = 0; i < 12; i++) bolts.push(onRing(screw(0.00125, 0.0009, 0, 0.0002, 0), 0.0468, (i + 0.5) * 30 * D, 0.0102));
  for (let i = 0; i < 25; i++) ticks.push(onRing(box(0.00045, 0.0003, i % 6 ? 0.0016 : 0.0030, 0.0001), 0.0465, (-60 + i * 5) * D, i % 6 ? -0.0084 : -0.0091));
  // the catches: a sprung slider on the back of the wrist, two levers at the sides
  const latch = [onRing(box(0.0150, 0.0050, 0.0135, 0.0012, 0, 0.0020, 0), 0.0470, -22 * D, 0.0012)], lever = [], slide = [];
  for (let i = -2; i <= 2; i++) slide.push(onRing(box(0.0098, 0.0012, 0.0010, 0.0003, 0, 0.0047, i * 0.0019), 0.0470, -22 * D, 0.0012));
  for (const a of [68, -112]) { lever.push(onRing(box(0.0072, 0.0044, 0.0190, 0.0014, 0, 0.0018, 0), 0.0474, a * D, 0.0010)); bolts.push(onRing(screw(0.0021, 0.0012, 0, 0.0044, 0.0058), 0.0474, a * D, 0.0010)); }
  const mg = (L) => { L = L.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute?.('uv'); return q; }); return mergeGeometries(L); };
  // buckle on the back of the hand: a frame and its bar, the strap runs through
  const fr = new THREE.Shape(), rr = (s, w, h, r) => { s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s; };
  rr(fr, 0.0125, 0.0118, 0.0030); for (const s of [-1, 1]) { const h = new THREE.Path(); const w = 0.0042, x0 = s * 0.0056; h.moveTo(x0 - w, -0.0090); h.lineTo(x0 - w, 0.0090); h.lineTo(x0 + w, 0.0090); h.lineTo(x0 + w, -0.0090); h.closePath(); fr.holes.push(h); }
  let buckle = new THREE.ExtrudeGeometry(fr, { depth: 0.0012, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0005, bevelSegments: 2, curveSegments: 5 }).toNonIndexed(); buckle.deleteAttribute('uv'); buckle.rotateX(-Math.PI / 2);
  // checklist: pages on two rings, held by an elastic band round the sleeve
  const w = 0.052, l = 0.066, cv = (g, R) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, Math.sin(x / R) * (R + y), Math.cos(x / R) * (R + y) - R, p.getZ(i)); } g.computeVertexNormals(); return g; };
  const sheet = new THREE.PlaneGeometry(w, l, 10, 8); sheet.rotateX(-Math.PI / 2); { const p = sheet.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.0052 + 0.0022 * Math.max(0, p.getX(i) / w + 0.5) ** 4 * (0.6 + 0.4 * Math.sin(p.getZ(i) * 40))); } cv(sheet, 0.075);
  // the wearer reads it along the arm, elbow → hand, top edge toward the little finger; the left arm is a mirror image, so the print is mirrored back
  { const u = sheet.attributes.uv; for (let i = 0; i < u.count; i++) { const a = u.getX(i), b = u.getY(i); u.setXY(i, b, a); } }
  const pad = cv(new THREE.BoxGeometry(w, 0.0044, l, 10, 1, 1).toNonIndexed().translate(0, 0.0026, 0), 0.075); pad.deleteAttribute('uv'); const back = cv(new THREE.BoxGeometry(w + 0.006, 0.0014, l + 0.006, 10, 1, 1).toNonIndexed().translate(0, -0.0002, 0), 0.075); back.deleteAttribute('uv');
  const loops = [-0.018, 0.018].map((z) => { const g = new THREE.TorusGeometry(0.0052, 0.0007, 8, 20).toNonIndexed(); g.deleteAttribute('uv'); g.translate(w / 2 + 0.0008, 0.0018, z); return g; });
  H = {
    ring: [[mg([flangeA, flangeB]), alu], [collar, mint], [mg([seal, seal2, ...ticks]), rub], [mg([...bolts, ...lever]), dark], [mg(latch), dark], [mg(slide), mint]],
    buckle: [buckle, alu],
    list: [[sheet, M('#ffffff', 0, 0.72, { map: page(), side: THREE.DoubleSide })], [pad, M('#cfccbd', 0, 0.9)], [back, finish(M('#2b2f31', 0, 0.7), 'rubber', {})], [mergeGeometries(loops), alu]], band: finish(M('#4a5254', 0, 0.9), 'rubber', {}),
    bands: [[0.1060, 0.0538, 0.0546], [0.1450, 0.0566, 0.0573]].map(([z, a, b]) => ring([[a - 0.003, z - 0.0040], [a, z - 0.0040], [a + 0.0007, z - 0.0032], [b + 0.0007, z + 0.0032], [b, z + 0.0040], [b - 0.003, z + 0.0040]], 48)),
  };
  const all = new THREE.Group(), bands = H.bands.map((g) => [g, H.band]); for (const [g, m] of [...H.ring, H.buckle, ...H.list, ...bands]) all.add(new THREE.Mesh(g, m)); dress(all); let i = 0; for (const L of [H.ring, [H.buckle], H.list, bands]) for (const e of L) { e[0] = all.children[i++].geometry; sharedGeometry.add(e[0]); } H.bands = bands.map((e) => e[0]);
  return H;
}

/** Bolt the hard parts onto one arm; returns what has to come off again. */
function fit(arm) {
  const K = hard(), out = [], put = (bone, [g, m], f) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; f?.(o); bone.add(o); out.push(o); return o; };
  for (const e of K.ring) put(arm.bone.forearm, e, (o) => o.position.set(0, 0, RING_T));
  put(arm.bone.hand, K.buckle, (o) => { o.position.set(-0.002, 0.0226, -0.0565); o.rotation.y = -0.10; });
  if (arm.left) {      // on the inside of the forearm: the side the wearer looks at with the hand at the gun
    const a = -2.62, r = 0.0552, q = new THREE.Group(); q.position.set(Math.sin(a) * r, Math.cos(a) * r, 0.126); q.rotation.z = -a; for (const e of K.list) q.add(new THREE.Mesh(...e));
    for (const o of q.children) o.frustumCulled = false; arm.bone.forearm.add(q); out.push(q); for (const g of K.bands) put(arm.bone.forearm, [g, K.band]);
  }
  return out;
}

let load = null, want = false;
/** The arms wear the space suit (true) or the work clothes (false). */
export function suitArms(on) {
  if (want === on) return; want = on;
  if (!on) { wear(null); return; }
  const base = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'models/arms/';
  load ||= new GLTFLoader().loadAsync(base + 'suit.glb').then((g) => { const o = { mats: armMats('suit_'), fit }; g.scene.traverse((m) => { if (m.isSkinnedMesh) { o[m.name] = m.geometry; sharedGeometry.add(m.geometry); } }); return o; });
  load.then((o) => { if (want) wear(o); }).catch((e) => { load = null; console.warn('[suit-arm]', e?.message || e); });
}
