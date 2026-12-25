// ============================================================
// GREYZONE — models of the things that are thrown (破片・発煙・閃光・投げナイフ), seen in the hand from half a metre and in the world.
// Parts called 'pin' and 'lever' come off: the pin goes with the off hand, the lever flies away as the hand opens.
// The models are made by tools/guns/items_throw.py (public/models/mods/t_<kind>.glb and _lo.glb); what is built here out of simple
// shapes only stands in while they are loading or if they are missing.
// ============================================================
import * as THREE from 'three';
import { canvasTexture, rand } from './utils.js';
import { getModGLB, fetchWhole } from './weapon-models.js';

const V2 = THREE.Vector2;
/** [r, y] profile turned round the y axis. */
const lathe = (pts, n = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new V2(Math.max(r, 1e-5), y)), n);

/** Flat strip bent along a line in the XY plane, w wide (along Z; [from, to] tapers), t thick. */
function strip(pts, w, t) {
  const C = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal'), n = pts.length * 4, P = [], I = [], [w0, w1] = Array.isArray(w) ? w : [w, w];
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = C.getPoint(u), d = C.getTangent(u), nx = -d.y * t / 2, ny = d.x * t / 2, h = (w0 + (w1 - w0) * u) / 2 * (i === n ? 0.82 : 1);
    P.push(p.x + nx, p.y + ny, -h, p.x + nx, p.y + ny, h, p.x - nx, p.y - ny, h, p.x - nx, p.y - ny, -h);
    if (i) { const a = (i - 1) * 4, b = i * 4; for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; I.push(a + k, a + k2, b + k, a + k2, b + k2, b + k); } }
  }
  I.push(0, 2, 1, 0, 3, 2, n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}

/** Painted steel seen close: worn along the rims, scuffed, dirty at the bottom. draw(ctx, w, h) adds the markings. → { map, roughnessMap, metalnessMap } */
function paint(base, w, h, draw, { chips = 90, rim = true } = {}) {
  const seed = []; for (let i = 0; i < chips; i++) { const e = rim && Math.random() < 0.75; seed.push([Math.random() * w, e ? (Math.random() < 0.6 ? Math.random() ** 2.2 * h * 0.14 : h - Math.random() ** 2.2 * h * 0.12) : Math.random() * h, 1 + Math.random() ** 3 * 9, 0.4 + Math.random(), Math.random() * 3]); }
  const lines = []; for (let i = 0; i < 46; i++) lines.push([Math.random() * w, Math.random() * h, (Math.random() - 0.5) * w * 0.16, (Math.random() - 0.5) * h * 0.24, 0.05 + Math.random() * 0.16]);
  const bare = (c, col) => { c.fillStyle = col; for (const [x, y, r, k, a] of seed) { c.beginPath(); c.ellipse(x, y, r, r * k, a, 0, 7); c.fill(); } };
  const map = canvasTexture(w, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,240,0.035)'; const r = rand(2, 26); c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, r, r * rand(0.3, 1), rand(0, 3), 0, 7); c.fill(); }
    draw?.(c, w, h);
    for (const [x, y, dx, dy, a] of lines) { c.strokeStyle = `rgba(214,214,200,${a})`; c.lineWidth = rand(0.5, 1.4); c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + dy); c.stroke(); }
    bare(c, 'rgba(28,28,24,0.55)'); c.save(); c.translate(0.6, 0.8); bare(c, '#a7a69c'); c.restore();
    const g = c.createLinearGradient(0, h, 0, h * 0.55); g.addColorStop(0, 'rgba(58,48,34,0.42)'); g.addColorStop(1, 'rgba(58,48,34,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }, { w, h });
  const grey = (bg, on, soft) => canvasTexture(w, (c) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = soft; const r = rand(4, 40); c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, r, r * rand(0.3, 1), rand(0, 3), 0, 7); c.fill(); } bare(c, on); }, { w, h, srgb: false });
  return { map, roughnessMap: grey('#a8a8a8', '#5c5c5c', 'rgba(255,255,255,0.06)'), metalnessMap: grey('#161616', '#e8e8e8', 'rgba(0,0,0,0.05)') };
}

let M = null;
function mats() {
  if (M) return M;
  const S = (o) => new THREE.MeshStandardMaterial(o), bare = (color, rough = 0.42) => S({ color, roughness: rough, metalness: 0.9 });
  const txt = (c, s, x, y, px, col, font = '600') => { c.fillStyle = col; c.font = `${font} ${px}px "Helvetica Neue", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); };
  M = {
    frag: S({ color: '#ffffff', roughness: 1, metalness: 1, ...paint('#4c5535', 512, 256, (c, w, h) => {      // (sphere: v runs from the bottom to the top)
      c.fillStyle = '#c2a63c'; c.fillRect(0, h * 0.235, w, h * 0.030);
      for (const x of [0.25, 0.75]) { txt(c, '破片 FRAG', w * x, h * 0.385, 20, '#c9b04c'); txt(c, '遅延 4–5 SEC', w * x, h * 0.475, 13, '#c9b04c'); txt(c, 'LOT 07-214', w * x, h * 0.545, 12, '#c9b04c'); }
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, h * 0.627, w, 2);
    }, { rim: false, chips: 60 }) }),
    smoke: S({ color: '#ffffff', roughness: 1, metalness: 1, ...paint('#69725f', 512, 284, (c, w, h) => {
      c.fillStyle = '#b4b2a6'; c.fillRect(0, h * 0.10, w, h * 0.115);
      for (const x of [0.25, 0.75]) { txt(c, '発煙', w * x, h * 0.36, 40, '#c4c2b6', '700'); txt(c, 'SMOKE  WHITE', w * x, h * 0.50, 19, '#c4c2b6'); txt(c, '点火後 50–90 SEC', w * x, h * 0.59, 13, '#b9b7ab'); txt(c, 'LOT 11-032', w * x, h * 0.66, 13, '#b9b7ab'); c.strokeStyle = 'rgba(196,194,182,0.7)'; c.lineWidth = 1.5; c.strokeRect(w * x - 82, h * 0.27, 164, h * 0.45); }
    }) }),
    flash: S({ color: '#ffffff', roughness: 1, metalness: 1, ...paint('#8d8f8c', 512, 284, (c, w, h) => {
      c.fillStyle = '#3d6f9a'; c.fillRect(0, h * 0.46, w, h * 0.08); for (const x of [0.17, 0.5, 0.83]) txt(c, '閃光 FLASH', w * x, h * 0.502, 15, '#e8eef2');
      for (const y of [0.17, 0.33, 0.67, 0.83]) for (let i = 0; i < 12; i++) { const x = (i + (y === 0.33 || y === 0.67 ? 0.5 : 0)) * w / 12; c.fillStyle = '#c9cbc6'; c.beginPath(); c.arc(x + 1, y * h + 1.5, 14.5, 0, 7); c.fill(); c.fillStyle = '#0a0b0c'; c.beginPath(); c.arc(x, y * h, 13.5, 0, 7); c.fill(); }
    }, { chips: 60 }) }),
    rim: S({ color: '#5d6554', roughness: 0.58, metalness: 0.45 }), cap: S({ color: '#7d7f7c', roughness: 0.48, metalness: 0.8 }), hole: S({ color: '#0c0c0c', roughness: 0.9, metalness: 0 }),
    zinc: bare('#9a9c97', 0.44), brass: bare('#a88c52', 0.40), lever: S({ color: '#5f684a', roughness: 0.52, metalness: 0.55 }), steel: bare('#b4b7b8', 0.30), blade: bare('#7f858a', 0.40), dark: S({ color: '#24272a', roughness: 0.62, metalness: 0.55 }), cord: S({ color: '#3b3a31', roughness: 0.95, metalness: 0 }),
  };
  return M;
}

/** Striker head, lever down one side, ring and split pin on the other. y0 = where it is screwed in, side = the lever's line down the body. */
function fuze(g, add, m, y0, side) {
  add(lathe([[0.0165, y0 - 0.004], [0.0168, y0 + 0.004], [0.0150, y0 + 0.0055], [0.0128, y0 + 0.0065], [0.0128, y0 + 0.0135], [0.0140, y0 + 0.0145], [0.0140, y0 + 0.0215], [0.0128, y0 + 0.0230], [0, y0 + 0.0232]], 24), m.zinc);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(new THREE.BoxGeometry(0.0016, 0.0062, 0.0022), m.zinc, Math.cos(a) * 0.0142, y0 + 0.0180, Math.sin(a) * 0.0142, 0, -a, 0); }      // knurling
  for (const z of [-0.0072, 0.0072]) add(new THREE.BoxGeometry(0.013, 0.0105, 0.0017), m.zinc, 0.0035, y0 + 0.0270, z);      // ears the lever hooks under
  add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.0180, 12), m.steel, 0.0075, y0 + 0.0285, 0, Math.PI / 2, 0, 0);
  const lev = new THREE.Group(); lev.name = 'lever'; g.add(lev);
  const top = y0 + 0.0325, L = new THREE.Mesh(strip([[-0.0105, top - 0.0055], [-0.0085, top - 0.0008], [0.004, top], [0.0150, top - 0.0035], ...side], [0.0122, 0.0098], 0.0011), m.lever); lev.add(L);
  const rib = new THREE.Mesh(strip([[0.0150, top - 0.0028], ...side.slice(0, -1).map(([x, y]) => [x + 0.0007, y])], 0.0030, 0.0011), m.lever); lev.add(rib);
  const pin = new THREE.Group(); pin.name = 'pin'; g.add(pin);
  const put = (geo, mt, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); pin.add(o); return o; };
  const py = y0 + 0.0262, px = -0.0022;
  put(new THREE.CylinderGeometry(0.00085, 0.00085, 0.0250, 8), m.steel, px, py, 0, Math.PI / 2, 0, 0);
  put(new THREE.CylinderGeometry(0.0007, 0.0007, 0.0060, 6), m.steel, px, py + 0.0022, -0.0138, 0.75, 0, 0); put(new THREE.CylinderGeometry(0.0007, 0.0007, 0.0060, 6), m.steel, px, py - 0.0022, -0.0138, 2.4, 0, 0);
  put(new THREE.TorusGeometry(0.0030, 0.00085, 8, 16), m.steel, px, py, 0.0150, 0, Math.PI / 2, 0);
  put(new THREE.TorusGeometry(0.0132, 0.00105, 8, 36), m.steel, px - 0.0020, py - 0.0118, 0.0166, 0.10, 0.42, 0);
}

/** How a thing lies on the ground: r = from its middle to the ground (m), tip = how far the fuze hangs down towards the ground (rad), flats = sides it can rest on, ring = where the off hand takes the ring. */
export const LIE = { frag: { r: 0.034, tip: 0.30, ring: [0.0112, 0.0435, 0.0360] }, smoke: { r: 0.0325, tip: 0, ring: [0.0112, 0.0800, 0.0370] }, flash: { r: 0.0268, tip: 0, flats: 6, ring: [0.0112, 0.0715, 0.0370] } };
/** Have the full version ready before it is taken in the hand. */
export const wantThrowable = (kind) => fetchWhole('mod:t_' + kind);

/** Model of one kind; origin in the middle of the body, +Y towards the fuze (knife: +Z the point). Copies share geometry and materials. userData.light: the full version is still on its way. */
export function buildThrowable(kind) {
  const glb = getModGLB('t_' + kind, true); if (!glb) return simple(kind).clone();
  const g = glb.clone(); g.userData = { light: !!glb.userData.light }; g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}

const SIMPLE = new Map();
const simple = (kind) => { if (!SIMPLE.has(kind)) SIMPLE.set(kind, buildSimple(kind)); return SIMPLE.get(kind); };
function buildSimple(kind) {
  const m = mats(), g = new THREE.Group();
  const add = (geo, mt, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  if (kind === 'frag') {
    add(new THREE.SphereGeometry(0.042, 36, 24), m.frag).scale.set(1, 1.10, 1);
    add(new THREE.TorusGeometry(0.0420, 0.0010, 8, 48), m.rim, 0, 0.0028, 0, Math.PI / 2, 0, 0);
    fuze(g, add, m, 0.0455, [[0.0285, 0.0660], [0.0395, 0.0440], [0.0462, 0.0180], [0.0468, -0.0060], [0.0432, -0.0240]]);
  } else if (kind === 'smoke') {
    add(lathe([[0.0312, -0.0565], [0.0312, 0.0525]], 40), m.smoke);
    add(lathe([[0, -0.0615], [0.0270, -0.0615], [0.0288, -0.0648], [0.0312, -0.0652], [0.0326, -0.0635], [0.0326, -0.0605], [0.0312, -0.0580], [0.0311, -0.0560]], 40), m.rim);
    add(lathe([[0.0311, 0.0520], [0.0312, 0.0540], [0.0326, 0.0565], [0.0326, 0.0595], [0.0312, 0.0612], [0.0288, 0.0608], [0.0272, 0.0578], [0, 0.0578]], 40), m.rim);
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.78; add(new THREE.CylinderGeometry(0.0032, 0.0032, 0.0008, 16), m.hole, Math.cos(a) * 0.0208, 0.0582, Math.sin(a) * 0.0208); }
    fuze(g, add, m, 0.0610, [[0.0275, 0.0850], [0.0345, 0.0690], [0.0352, 0.0400], [0.0352, 0.0000], [0.0358, -0.0260], [0.0385, -0.0400]]);
  } else if (kind === 'flash') {
    add(lathe([[0.0246, -0.0470], [0.0246, 0.0410]], 36), m.flash);
    for (const [y, s] of [[-0.0530, 1], [0.0470, -1]]) { add(new THREE.CylinderGeometry(0.0296, 0.0312, 0.0030, 6), m.cap, 0, y - 0.0065 * s, 0, s > 0 ? Math.PI : 0, 0, 0); add(new THREE.CylinderGeometry(0.0312, 0.0312, 0.0100, 6), m.cap, 0, y, 0); add(new THREE.CylinderGeometry(0.0312, 0.0296, 0.0030, 6), m.cap, 0, y + 0.0065 * s, 0, s > 0 ? Math.PI : 0, 0, 0); }
    fuze(g, add, m, 0.0540, [[0.0275, 0.0780], [0.0338, 0.0600], [0.0340, 0.0300], [0.0325, 0.0000], [0.0325, -0.0260], [0.0350, -0.0370]]);
  } else {
    // throwing knife: one piece of steel, ground on both sides, cord round the handle. Long axis = +Z (tip forward)
    const s = new THREE.Shape(); s.moveTo(-0.0075, -0.090); s.lineTo(0.0075, -0.090); s.quadraticCurveTo(0.0095, -0.060, 0.0070, -0.012); s.lineTo(0.0130, -0.004); s.quadraticCurveTo(0.0150, 0.050, 0.0090, 0.098); s.lineTo(0, 0.138); s.lineTo(-0.0090, 0.098); s.quadraticCurveTo(-0.0150, 0.050, -0.0130, -0.004); s.lineTo(-0.0070, -0.012); s.quadraticCurveTo(-0.0095, -0.060, -0.0075, -0.090);
    const h = new THREE.Path(); h.absarc(0, -0.080, 0.0036, 0, Math.PI * 2); s.holes.push(h);
    const e = new THREE.ExtrudeGeometry(s, { depth: 0.0016, bevelEnabled: true, bevelThickness: 0.0011, bevelSize: 0.0026, bevelOffset: -0.0026, bevelSegments: 1, curveSegments: 10 }); e.translate(0, 0, -0.0008); e.rotateX(Math.PI / 2);
    add(e, m.blade);
    for (let i = 0; i < 13; i++) add(new THREE.TorusGeometry(0.0062, 0.0019, 6, 18), m.cord, 0, 0, -0.066 + i * 0.0037, 0, 0, 0.12).scale.set(1.45, 0.62, 1);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
