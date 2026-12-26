// ============================================================
// GREYZONE — 灰浦港: what the sea and the work left there (潮の線・錆・濡れた床の溝・干した網・浮き).
//   fishMarketWork(w, K)   灰浦魚市場: the sample for this map
//   harborWork(w, K)       the same means at the places people pass: cold store, warehouse No. 1, co-op, quay, boat yard, fuel pier
// Looks only, except the tubs and heaps that already stood in the way. Nothing random of the world is used. Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';
import { Marks } from './marks.js';
import { stencils } from './lettering.js';
import { coopWork } from './near-yards.js';
import { quayWork } from './quay-yards.js';

const PI = Math.PI, NC = { collide: false }, STEEL = '#59625f', SALT = [0.36, 0.355, 0.335], RUST = [0.150, 0.066, 0.028], WETD = [0.030, 0.032, 0.030];

let netM = null, grateM = null, ropeM = null, floatM = null;
function mats() {
  if (netM) return; const mk = (n, m, f) => { const c = document.createElement('canvas'); c.width = n; c.height = m; f(c.getContext('2d'), n, m); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  netM = new THREE.MeshStandardMaterial({ map: mk(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.lineWidth = 13; for (const [col, o] of [['rgba(20,16,12,.95)', 3], ['rgba(74,56,36,1)', 0]]) { c.strokeStyle = col; for (let i = -1; i < 3; i++) { c.beginPath(); c.moveTo(i * 64 - 64, o); c.lineTo(i * 64 + 64, 128 + o); c.moveTo(i * 64 + 64, o); c.lineTo(i * 64 - 64, 128 + o); c.stroke(); } c.lineWidth = 9; } c.fillStyle = '#5d4a32'; for (const [x, y] of [[0, 0], [64, 0], [128, 0], [32, 64], [96, 64], [0, 128], [64, 128], [128, 128], [0, 64], [64, 64], [128, 64]]) { c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); } }), transparent: true, side: THREE.DoubleSide, roughness: 0.95, depthWrite: false }); netM.name = 'fishnet';
  grateM = new THREE.MeshStandardMaterial({ map: mk(64, 128, (c) => { c.fillStyle = '#0b0c0b'; c.fillRect(0, 0, 64, 128); c.fillStyle = '#5b5f59'; c.fillRect(0, 0, 64, 9); c.fillRect(0, 119, 64, 9); for (const x of [4, 36]) { const g = c.createLinearGradient(x, 0, x + 13, 0); g.addColorStop(0, '#6e6f66'); g.addColorStop(1, '#3f3a31'); c.fillStyle = g; c.fillRect(x, 0, 13, 128); } c.fillStyle = 'rgba(112,58,26,.45)'; for (let i = 0; i < 26; i++) c.fillRect((i * 37) % 64, (i * 53) % 128, 3 + i % 5, 2 + i % 7); }), roughness: 0.6, metalness: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); grateM.name = 'grating';
  ropeM = new THREE.MeshStandardMaterial({ color: '#6f6a58', roughness: 0.96 }); floatM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62 });
}
/* one mesh per material for each half of the port (what is behind one's back is not drawn): collected here, built by flush() */
const add = (w, g, m, n) => { const L = (w._sea ||= new Map()), half = g.attributes.position.getX(0) < 0 ? 'w' : 'e', q = L.get(n + half) || L.set(n + half, { n, m, g: [] }).get(n + half); q.g.push(g.index ? g.toNonIndexed() : g); };
function flush(w) {
  for (const { n, m, g } of (w._sea || new Map()).values()) { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const L = g.map((q) => q.attributes[k].array), a = new Float32Array(L.reduce((s, q) => s + q.length, 0)); let i = 0; for (const q of L) { a.set(q, i); i += q.length; } o.setAttribute(k, new THREE.BufferAttribute(a, k === 'uv' ? 2 : 3)); } const q = new THREE.Mesh(o, m); q.name = n; q.receiveShadow = true; w.objects.add(q); }
  w._sea = null; const all = w._floats || []; w._floats = null; for (const F of [all.filter((f) => f[0] < 0), all.filter((f) => f[0] >= 0)]) { if (!F.length) continue; const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), floatM, F.length), M = new THREE.Matrix4(), c = new THREE.Color(); F.forEach(([x, y, z, k, col, v], i) => { im.setMatrixAt(i, M.makeScale(k * 1.35, k, k).setPosition(x, y, z)); im.setColorAt(i, c.set(col).multiplyScalar(v)); }); im.name = 'floats'; im.receiveShadow = true; w.objects.add(im); }
}
/** Grated gutter in a floor, from (x0, z0) to (x1, z1). */
export function gutter(w, x0, z0, x1, z1, y, wd = 0.30) {
  mats(); const X = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = X ? x1 - x0 : z1 - z0, g = new THREE.PlaneGeometry(L, wd), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * L / 0.12); g.rotateX(-PI / 2); if (!X) g.rotateY(PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); add(w, g, grateM, 'gutter');
  const h = wd / 2 + 0.035, o = { ...NC, color: '#6c6f69' }; for (const s of [-1, 1]) X ? w.B(x0, y - 0.02, z0 + s * h - 0.02, x1, y + 0.003, z0 + s * h + 0.02, 'metal', o) : w.B(x0 + s * h - 0.02, y - 0.02, z0, x0 + s * h + 0.02, y + 0.003, z1, 'metal', o);
}
/** Nets hung up to dry on a wall: hooks, a head rope with floats, the net falling to a heap on the floor. axis 'x' | 'z', fixed: the wall face, out ±1, y: the hooks, y0: the floor. */
export function netWall(w, axis, fixed, a0, a1, y, out, { y0 = 0.04, foot = 0.5, col = '#8a7a34' } = {}) {
  mats(); const X = axis === 'x', L = a1 - a0, hooks = Math.max(2, Math.round(L / 1.35)), n = hooks * 8, m = 9, P = [], U = [], I = [], F = [], at = (a, h, d) => (X ? [a, h, fixed + out * d] : [fixed + out * d, h, a]), sag = (i) => { const t = (i / 8) % 1; return 0.30 * 4 * t * (1 - t) * (0.7 + 0.6 * w.hash(Math.floor(i / 8), a0, 3)); };
  for (let i = 0; i <= n; i++) { const a = a0 + L * i / n, top = y - sag(i), fold = Math.sin(i * 1.05) * 0.5 + Math.sin(i * 0.43 + a0) * 0.5; for (let j = 0; j <= m; j++) { const t = j / m, h = top + (y0 + 0.02 - top) * Math.min(1, t * 1.16), d = 0.05 + 0.05 * (1 + fold) * t + (t > 0.86 ? (t - 0.86) / 0.14 * foot * (0.6 + 0.5 * w.hash(i, a0, 7)) : 0); P.push(...at(a + 0.05 * Math.sin(j + i), h, d)); U.push(a / 0.19, (y - h + (t > 0.86 ? d : 0)) / 0.19); } if (i % 4 === 1) F.push(at(a, top - 0.02, 0.09)); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = i * (m + 1) + j, q = p + m + 1; I.push(p, q, p + 1, q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); add(w, g, netM, 'net');
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: n / 2 + 1 }, (_, i) => new THREE.Vector3(...at(a0 + L * i * 2 / n, y - sag(i * 2), 0.055)))); add(w, new THREE.TubeGeometry(curve, Math.round(n * 0.75), 0.012, 3), ropeM, 'rope');
  floats(w, F, col); for (let i = 0; i <= hooks; i++) { const a = a0 + L * i / hooks; X ? w.B(a - 0.012, y - 0.03, Math.min(fixed, fixed + out * 0.075), a + 0.012, y + 0.02, Math.max(fixed, fixed + out * 0.075), 'metal', NC) : w.B(Math.min(fixed, fixed + out * 0.075), y - 0.03, a - 0.012, Math.max(fixed, fixed + out * 0.075), y + 0.02, a + 0.012, 'metal', NC); }
}
/** Nets thrown down in a heap: folds over a dark core, the last lengths trailing out flat, the head rope with its floats along the hem and once across. rx, rz half sizes, h height. */
export function netHeap(w, x, z, rx, rz, h, col = '#4a3826') {
  mats(); const n = 34, m = 9, s0 = w.hash(x, z, 5) * 6.28, S = Math.sin, dark = '#' + new THREE.Color(col).multiplyScalar(0.62).getHexString();
  const lobe = (a) => 1 + 0.20 * S(a * 2 + s0) + 0.13 * S(a * 3 + s0 * 2.3) + 0.06 * S(a * 7 + s0), at = (a, t, e = 0) => { const T = Math.min(1, t), r = T * lobe(a) + Math.max(0, t - 1) * (1.0 + 0.8 * S(a * 2 + s0 * 1.7) + 0.5 * S(a * 5 + s0)), X = Math.cos(a) * r * rx, Z = S(a) * r * rz, f = Math.abs(S(X * 5.2 + Z * 3.1 + s0 + 1.3 * S(Z * 4 + s0))), g = Math.abs(S(Z * 6.1 - X * 2.2 + s0 * 2));
    return [x + X, t > 1 ? 0.016 + 0.012 * f : h * (1 - T ** 3.2) * (0.50 + 0.22 * f + 0.20 * g) + e, z + Z]; };
  const turns = Math.round(6.2832 * (rx + rz) / 2 * 0.85 / 0.30), V = (e, M) => { const P = [], U = [], I = [], len = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, p = at(i % n / n * 6.2832, j / m, e), q = j ? P.slice(-3 * (n + 1), -3 * n) : p; P.push(...p); len[i] = (len[i] || 0) + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); U.push(i / n * turns + 0.12 * S(j * 0.9 + s0), len[i] / 0.32); }
    for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i, q = p + n + 1; I.push(p, p + 1, q, p + 1, q + 1, q); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
  add(w, V(0, m), new THREE.MeshStandardMaterial({ color: dark, roughness: 1 }), 'netbody' + dark); add(w, V(0.022, m + 3), netM, 'net');
  const hem = Array.from({ length: n }, (_, i) => at(i / n * 6.2832, 1 + 3 / m)), over = Array.from({ length: 9 }, (_, i) => { const t = i / 4 - 1, a = s0 + 0.5 * S(i * 1.7); return at(t < 0 ? a + Math.PI : a, Math.min(0.999, Math.abs(t)), 0.05); }), tube = (L, closed, k) => add(w, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L.map((p) => new THREE.Vector3(p[0], p[1] + 0.012, p[2])), closed), k, 0.014, 3, closed), ropeM, 'rope');
  tube(hem, true, 54); tube(over, false, 20); floats(w, [...hem.filter((_, i) => i % 2 === 0 && S(i / n * 6.28 + s0) > -0.35).map((p) => [p[0], 0.05, p[2]]), ...over.map((p) => [p[0], p[1] + 0.03, p[2]])], '#a5672f', 0.058);
  w.late(() => w.phys.addBox(x - rx * 0.9, 0, z - rz * 0.9, x + rx * 0.9, h * 0.75, z + rz * 0.9, 'wood', { noNav: true }));
}
/** Cork and plastic floats on a head rope: [x, y, z]. */
export function floats(w, L, col = '#8a7a34', r = 0.052) {
  mats(); L.forEach(([x, y, z], i) => (w._floats ||= []).push([x, y, z, r * (0.9 + 0.25 * w.hash(i, x, 2)), w.hash(i, z, 5) < 0.75 ? col : '#8d8a7c', 0.65 + 0.5 * w.hash(i, 9, 4)]));
}
/** Insulated fish tub over the box that already stands there: walls, rim, feet for the forks, a lid pushed aside. */
export function tub(w, x, z, wd, dp, h, color, y = 0) {
  const o = { ...NC, color, surface: 'metal' }, B = (a, b, c, d, e, f, k = o) => w.B(x + a, y + b, z + c, x + d, y + e, z + f, 'paint', k), X = wd / 2, Z = dp / 2, dk = { ...o, color: '#23282a' };
  for (const s of [-1, 1]) B(-X, 0, s * (Z - 0.10) - 0.08, X, 0.12, s * (Z - 0.10) + 0.08); B(-X + 0.04, 0.02, -Z + 0.18, X - 0.04, 0.11, Z - 0.18, dk); B(-X + 0.03, 0.12, -Z + 0.03, X - 0.03, h - 0.10, Z - 0.03); B(-X, h - 0.13, -Z, X, h - 0.03, Z);
  for (const s of [-1, 1]) for (let i = 0, n = Math.round(dp / 0.4); i <= n; i++) { const c = -Z + 0.10 + (dp - 0.2) * i / n; B(s > 0 ? X - 0.03 : -X, 0.12, c - 0.03, s > 0 ? X : -X + 0.03, h - 0.12, c + 0.03); } for (const s of [-1, 1]) for (const c of [-X * 0.5, X * 0.5]) B(c - 0.03, 0.12, s > 0 ? Z - 0.03 : -Z, c + 0.03, h - 0.12, s > 0 ? Z : -Z + 0.03);
  B(-X + 0.02, h - 0.03, -Z + 0.10, X + 0.04, h + 0.035, Z + 0.02, { ...o, color: '#8f9490' });
}
/** Salt that dried on a wall above the splash, rust and damp below it. */
export function tideLine(M, axis, fixed, a0, a1, out, { y = 0.05, h = 0.75, salt = 0.8, damp = 0.55 } = {}) {
  if (!M.on) return; const X = axis === 'x', f = fixed + out * 0.014, q = (a, b) => (X ? [a, b, f] : [f, b, a]), n = X ? [0, 0, out] : [out, 0, 0], ccw = X ? out > 0 : out < 0, N = Math.max(1, Math.round((a1 - a0) / 2.4));
  M.wall(axis, fixed, a0, a1, y, y + h * 0.75, out, damp, 0); for (let i = 0; i < N; i++) { const l = a0 + (a1 - a0) * i / N, r = a0 + (a1 - a0) * (i + 1) / N, [p, s] = ccw ? [l, r] : [r, l], k = (u) => salt * 0.62 * (0.15 + 0.85 * M.w.hash(Math.round(u * 3), fixed, 5)), H = (u) => h * (0.75 + 0.5 * M.w.hash(Math.round(u * 2), fixed, 8));
    M.quad(M.F, [q(p, y + H(p) * 0.45), q(s, y + H(s) * 0.45), q(s, y + H(s)), q(p, y + H(p))], [[0, 0, 1.45, 0], [0, 0, 1.45, 0], [0, 0, 1.45, k(s)], [0, 0, 1.45, k(p)]], SALT, n); M.quad(M.F, [q(p, y + H(p)), q(s, y + H(s)), q(s, y + H(s) + 0.14), q(p, y + H(p) + 0.14)], [[0, 0, 1.45, k(p)], [0, 0, 1.45, k(s)], [0, 0, 1.45, 0], [0, 0, 1.45, 0]], SALT, n); }
}
/** Foot of a column: damp all round, salt over it, rust at the reinforcement. */
export function columnFoot(M, x, z, r, y = 0.04, h = 0.7) { for (const o of [-1, 1]) { tideLine(M, 'x', z + o * r, x - r, x + r, o, { y, h }); tideLine(M, 'z', x + o * r, z - r, z + r, o, { y, h }); } M.blob(x, y + 0.012, z, r + 0.24, r + 0.24, 0, 0.6, { rag: 0.1 }); }

// ---------------------------------------------------------------- 灰浦魚市場
export function fishMarketWork(w, K) {
  if (!w.props.on) return; const x0 = -70, z0 = -28, x1 = -28, z1 = 2, H = 5.5, P = (n, x, y, z, a = 0, o) => w.props.has(n) && w.props.add(n, x, y, z, a, o), g = 0.04, S = { ...NC, color: STEEL };
  // steel under the roof: girders on the columns, joists, the purlins show as ribs of the sheeting
  for (const z of [-16, -7]) { w.B(-59.8, H - 0.44, z - 0.10, x1, H - 0.40, z + 0.10, 'metal', S); w.B(-59.8, H - 0.40, z - 0.018, x1, H - 0.06, z + 0.018, 'metal', S); w.B(-59.8, H - 0.06, z - 0.10, x1, H - 0.02, z + 0.10, 'metal', S); }
  for (let x = -67; x < x1 - 1; x += 3) { const a = x < -59.5 ? -11.8 : z0 + 0.15; w.B(x - 0.055, H - 0.24, a, x + 0.055, H - 0.215, z1 - 0.15, 'metal', S); w.B(x - 0.012, H - 0.22, a, x + 0.012, H, z1 - 0.15, 'metal', S); }
  for (const x of [-52, -40]) for (const z of [-16, -7]) for (const s of [-1, 1]) K.bar([x + s * 0.2, H - 1.15, z], [x + s * 1.15, H - 0.42, z], 0.06, STEEL);
  // gutters the floor falls to, the ways between the lots
  gutter(w, -57.4, -17.75, x1 - 0.3, -17.75, g + 0.004); gutter(w, -57.4, -8.65, x1 - 0.3, -8.65, g + 0.004); gutter(w, x0 + 0.4, 1.35, x1 - 0.4, 1.35, g + 0.004, 0.36);
  for (const z of [-18.5, -9.4]) for (let x = -57; x < -29; x += 1.4) { if (w.hash(x, z, 3) < 0.22) continue; w.B(x, g, z - 0.05, x + 1.4, g + 0.002, z + 0.05, 'paint', { ...NC, color: w.hash(x, z) < 0.5 ? '#8a7a3c' : '#6f673f' }); }
  [[-52, -14.6, 'bay_a1'], [-44, -14.6, 'bay_a2'], [-36, -14.6, 'bay_a3'], [-52, -5.7, 'bay_b1'], [-44, -5.7, 'bay_b2'], [-36, -5.7, 'bay_b3']].forEach(([x, z, k]) => w.traces.floor(k, x, z, 1.5, 0.75, 0, { y: g, a: 0.7 }));
  // nets along the back wall and beside the platform, heaps, floats
  netWall(w, 'x', z0 + 0.15, -44.2, -42.1, 2.7, 1); netWall(w, 'x', z0 + 0.15, -38.4, -33.0, 2.9, 1, { foot: 0.62, col: '#8c5a2a' }); netWall(w, 'z', x1 - 0.15, -16.4, -9.8, 2.7, -1, { col: '#8a7a34' });
  netHeap(w, -29.15, -23.4, 0.72, 0.95, 0.62, '#4a3826'); netHeap(w, -58.9, -10.6, 0.68, 0.95, 0.60, '#2b2a27'); P('buoy', -57.4, g, -27.0, 0.6, { s: [0.55, 0.55, 0.55] });
  P('hose', -59.86, 1.2, -13.0, PI / 2, {}); P('brooms', -59.78, g, -12.6, PI / 2); P('platscale', -44.0, g, -26.6, 0); P('stripcurtain', -28.0, 0, -19.5, PI / 2, { s: [1, 1, 1] });
  // the auction: board of prices, clock, boards over the lots
  P('clock', -47.5, 3.35, z0 + 0.17, 0); w.B(-49.6, 1.75, z0 + 0.15, -45.4, 2.95, z0 + 0.19, 'paint', { ...NC, color: '#1d2a25' }); w.B(-49.66, 1.69, z0 + 0.15, -45.34, 1.75, z0 + 0.22, 'wood', NC); w.B(-49.66, 2.95, z0 + 0.15, -45.34, 3.01, z0 + 0.21, 'wood', NC);
  const T = (t, x, y, z, f, h, o) => ({ t, at: [x, y, z], f, h, rib: 0, wear: 0.5, ...o }), chalk = { col: '#c9ccc0', wear: 0.35 };
  const L = [T('本日の相場', -47.5, 2.74, z0 + 0.196, 's', 0.22, chalk), T('まだい  一、四八〇', -48.5, 2.44, z0 + 0.196, 's', 0.15, chalk), T('するめ    六二〇', -48.5, 2.21, z0 + 0.196, 's', 0.15, chalk), T('さば      三一〇', -48.5, 1.98, z0 + 0.196, 's', 0.15, chalk), T('入船  なし', -46.4, 2.38, z0 + 0.196, 's', 0.19, chalk), T('次回せり  未定', -46.4, 2.06, z0 + 0.196, 's', 0.19, chalk),
    T('床面注意  すべります', -41.6, 2.55, z0 + 0.156, 's', 0.16, { board: ['#c9b54a', '#1c1b18', '#1c1b18'] }), T('場内禁煙', -31.0, 2.5, z0 + 0.156, 's', 0.17, { board: ['#d9d6c8', '#a3261c', '#a3261c'] }), T('製氷室', -59.84, 2.62, -14.5, 'e', 0.20, { board: ['#d9d6c8', '#1f3b57', '#1f3b57'] })];
  [['一番', -52], ['二番', -44], ['三番', -36]].forEach(([t, x]) => { for (const z of [-15.98, -6.98]) { const y = 3.55; for (const s of [-0.42, 0.42]) K.bar([x + s, y + 0.18, z], [x + s, H - 0.42, z], 0.014, '#3c4143'); L.push(T(t + 'せり場', x, y, z + 0.012, 's', 0.26, { board: ['#d9d6c8', '#1d4a7a', '#1d4a7a'], wear: 0.6 }), T(t + 'せり場', x, y, z - 0.012, 'n', 0.26, { board: ['#d9d6c8', '#1d4a7a', '#1d4a7a'], wear: 0.6 })); } });
  stencils(w, L, 2048, 1024);
  // damp, salt, rust
  const M = new Marks(w), y = g + 0.008, salt = (x, z, a, b, r, k) => M.blob(x, y, z, a, b, r, k, { film: SALT, rag: 5 }), oil = (x, z, a, b, r, k) => M.blob(x, y, z, a, b, r, k, { film: WETD, rag: 6.8 });
  for (const z of [-16, -7]) for (let x = -52; x < x1; x += 12) columnFoot(M, x, z, 0.2); for (let x = x0 + 6; x < x1; x += 6) columnFoot(M, x, z1, 0.2);
  tideLine(M, 'x', z0 + 0.15, -59.8, -57, 1); tideLine(M, 'x', z0 + 0.15, -54, -50, 1); tideLine(M, 'x', z0 + 0.15, -45, -42, 1); tideLine(M, 'x', z0 + 0.15, -39, x1, 1); tideLine(M, 'z', x1 - 0.15, z0, -22, -1); tideLine(M, 'z', x1 - 0.15, -17, -9, -1); tideLine(M, 'z', -59.87, -27.8, -15.6, 1, { h: 0.6 }); tideLine(M, 'z', x0 + 0.15, -11.8, -5.6, 1);
  for (const z of [-17.75, -8.65]) for (let x = -55; x < -30; x += 6.2) salt(x + 2 * w.hash(x, z), z + (w.hash(z, x) < 0.5 ? 0.75 : -0.75), 1.9, 0.42, 0.05, 0.42);
  for (const [x, z, a, b, r] of [[-49.5, -21, 1.8, 1.0, 0.3], [-41.5, -12.2, 2.4, 0.9, 0.1], [-35, -21.6, 1.6, 0.8, 0.7], [-54.5, -4.6, 1.5, 1.1, 1.0]]) salt(x, z, a, b, r, 0.40);
  for (const [x, z, a, b, r, k] of [[-55, -9.8, 1.4, 0.7, 0.2, 0.6], [-46.8, -3.2, 1.8, 0.8, 0, 0.55], [-38.6, -14.4, 1.7, 0.7, 0.1, 0.6], [-33, -5.2, 1.2, 0.8, 0.8, 0.5], [-52.4, -25.4, 1.3, 0.6, 0, 0.5]]) oil(x, z, a, b, r, k);
  for (const z of [-22, -13, -4]) for (const x of [-55, -47, -39, -33.5]) if (z !== -22 || x !== -55) M.blob(x, g + 0.006, z, 1.95, 0.85, 0, 0.55, { rag: 0.05 });      // under the tables
  M.wall('x', z1 - 0.15, x0, x1, H - 1.2, H - 0.7, -1, 0.5, 0); M.done();
}

// ---------------------------------------------------------------- the rest of the port
/** Insulated ice house over the box that already stands there (centre x, z): panels, cover strips, feet, a hatch on the front (+z). */
function iceHouse(w, x, z, wd, dp, h, L) {
  const o = { ...NC, color: '#b9bfba', surface: 'metal' }, fr = { ...o, color: '#7e8682' }, dk = { ...o, color: '#2b302f' }, X = wd / 2, Z = dp / 2, B = (a, b, c, d, e, f, k = o) => w.B(x + a, b, z + c, x + d, e, z + f, 'paint', k);
  for (const a of [-X + 0.18, 0, X - 0.18]) B(a - 0.09, 0, -Z + 0.03, a + 0.09, 0.13, Z - 0.03, dk); B(-X + 0.02, 0.13, -Z + 0.02, X - 0.02, h - 0.05, Z - 0.02); B(-X - 0.03, h - 0.07, -Z - 0.03, X + 0.03, h, Z + 0.05, fr);
  for (const a of [-X, -X / 3, X / 3, X]) for (const s of [-1, 1]) B(Math.max(-X, a - 0.035), 0.13, s > 0 ? Z - 0.03 : -Z, Math.min(X, a + 0.035), h - 0.07, s > 0 ? Z : -Z + 0.03, fr); for (const s of [-1, 1]) { B(s > 0 ? X - 0.03 : -X, 0.13, -0.035, s > 0 ? X : -X + 0.03, h - 0.07, 0.035, fr); B(s > 0 ? X - 0.03 : -X, 0.13, -Z, s > 0 ? X : -X + 0.03, 0.22, Z, fr); }
  B(-X / 3 + 0.06, 0.62, Z - 0.02, X / 3 - 0.06, 1.38, Z + 0.035, { ...o, color: '#a9aea6' }); B(-X / 3 + 0.06, 0.56, Z - 0.02, X / 3 - 0.06, 0.60, Z + 0.12, fr); for (const b of [0.78, 1.18]) B(-X / 3 + 0.02, b, Z + 0.03, -X / 3 + 0.20, b + 0.05, Z + 0.055, dk); B(X / 3 - 0.18, 0.92, Z + 0.03, X / 3 - 0.13, 1.12, Z + 0.075, dk);
  L.push({ t: '氷', at: [x + X * 0.66, 1.18, z + Z - 0.019], f: 's', h: 0.42, col: '#1f4a78', wear: 0.6 }, { t: '灰浦漁協', at: [x - X * 0.66, 1.30, z + Z - 0.019], f: 's', h: 0.13, col: '#1f4a78', wear: 0.6 });
}
/** Coil of mooring rope lying on the ground: turns on turns, the end trailing off. */
function coil(w, x, z, r = 0.42, y = 0, seed = 0) {
  mats(); const p = []; let a = seed; for (let i = 0; i < 74; i++) { const t = i / 73, lay = Math.floor(t * 3.99), k = r * (1 - 0.13 * lay - 0.05 * ((t * 4) % 1)); a += 0.36; if (i < 62) p.push(new THREE.Vector3(x + Math.cos(a) * k, y + 0.035 + lay * 0.055, z + Math.sin(a) * k)); }
  const q = p[0]; for (let i = 1; i < 9; i++) p.unshift(new THREE.Vector3(q.x + Math.cos(seed + 1.2) * i * 0.17 + 0.05 * Math.sin(i * 1.7), y + 0.035, q.z + Math.sin(seed + 1.2) * i * 0.17 + 0.07 * Math.sin(i))); add(w, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 110, 0.03, 4), ropeM, 'rope');
}
/** Painted line on the ground, worn away in places. */
export function line(w, x0, z0, x1, z1, wd = 0.12, c = ['#8f8042', '#6d6644'], gone = 0.25, y = 0.006) {
  const X = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = X ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 1.1)), h = wd / 2;
  for (let i = 0; i < n; i++) { const q = w.hash(i, x0, z0); if (q < gone) continue; const a = L * i / n + (q > 0.8 ? 0.2 : 0), b = L * (i + 1) / n - (q < gone + 0.15 ? 0.35 : 0), o = { ...NC, color: c[q * 8 & 1] }; X ? w.B(x0 + a, 0, z0 - h, x0 + b, y, z0 + h, 'paint', o) : w.B(x0 - h, 0, z0 + a, x0 + h, y, z0 + b, 'paint', o); }
}
export function harborWork(w, K) {
  if (!w.props.on) return; const M = new Marks(w), L = [], P = (n, x, z, a = 0, o, y = 0) => w.props.has(n) && w.props.add(n, x, y, z, a, o), S = (n, x, z, a = 0) => w.props.has(n) && w.solid(n, x, 0, z, a, {}, true), G = (x, z) => w.traces.ground(x, z) + 0.012;
  const salt = (x, z, a, b, r = 0, k = 0.4) => M.blob(x, G, z, a, b, r, k, { film: SALT, rag: 5 }), wet = (x, z, a, b, r = 0, k = 0.55) => M.blob(x, G, z, a, b, r, k * 0.45, { film: WETD, rag: 6.8 }), rust = (x, z, a, b, r = 0, k = 0.5) => M.blob(x, G, z, a, b, r, k, { film: RUST, rag: 0.9 });
  const T = (t, x, y, z, f, h, o) => L.push({ t, at: [x, y, z], f, h, rib: 0, wear: 0.55, ...o }), Y = ['#c9b54a', '#1c1b18', '#1c1b18'], R = ['#d9d6c8', '#a3261c', '#a3261c'], N = ['#d9d6c8', '#1f3b57', '#1f3b57'];
  // foam boxes that have stood here since the last catch: grime from below, brown where the ice melted
  for (const [x, z, n, y0] of w.fishStacks || []) { const h = w.hash(x, z), top = y0 + n * 0.26, B = [0.040, 0.030, 0.014]; M.blob(x + 0.1 * h, top + 0.012, z, 0.40, 0.24, 0, 0.30 + 0.3 * h, { film: [0.115, 0.092, 0.055], rag: 1 });
    for (const s of [-1, 1]) { M.wall('x', z + s * 0.30, x - 0.44, x + 0.44, y0, y0 + Math.min(1.1, n * 0.26), s, 0.62, 0.10 + 0.12 * h, B); M.wall('z', x + s * 0.475, z - 0.27, z + 0.27, y0, y0 + Math.min(1.1, n * 0.26), s, 0.62, 0.10 + 0.12 * h, B); } }
  // the cranes: rust runs out of every joint and stands at the foot
  if (w.traces.on) for (const cx of [27, 47]) for (const lx of [cx - 6.4, cx + 6.4]) for (const lz of [-4, 7.4]) for (const [ax, f, m, o] of [['x', lz - 0.51, lx, -1], ['x', lz + 0.51, lx, 1], ['z', lx - 0.51, lz, -1], ['z', lx + 0.51, lz, 1]]) for (const [y, hy] of [[1.9, 1.35], [5.9, 2.2], [10.4, 2.0]]) for (let i = 0; i < 2; i++) { const h = w.hash(m * 3 + y, f * 7, 5 + i), a = m - 0.46 + 0.5 * i, b = a + 0.26 + 0.2 * h; if (h > 0.3) w.traces.wall('rust', ax, f, a, b, y - hy * (0.45 + 0.55 * h), y, o, 0.95, { flip: h > 0.6, tint: [0.78, 0.42, 0.22] }); }
  // 海岸道路の西口: the sand the last storm threw up, thin, in tongues along the line of weed
  for (const [x, z, a, b, r, k] of [[-91.4, -29.9, 1.9, 0.55, 0.18, 0.62], [-88.3, -30.35, 2.6, 0.70, 0.16, 0.74], [-85.0, -31.2, 2.1, 0.60, 0.20, 0.66], [-81.9, -32.0, 1.6, 0.50, 0.25, 0.55], [-93.8, -29.0, 1.0, 0.40, 0.3, 0.45]]) M.blob(x, 0.013, z, a, b, r, k, { film: [0.210, 0.192, 0.150], rag: 1.4 });
  for (const [x, z, a, b] of [[-93.6, -28.6, 0.42, 0.17], [-91.9, -29.3, 0.62, 0.22], [-90.4, -29.5, 0.44, 0.18], [-88.6, -29.7, 0.70, 0.24], [-86.6, -30.3, 0.50, 0.19], [-85.2, -30.6, 0.62, 0.22], [-83.0, -30.9, 0.46, 0.18], [-81.4, -31.6, 0.55, 0.20]]) M.blob(x, 0.014, z, a, b, 0.2, 0.9, { film: [0.020, 0.021, 0.013], rag: 1.8 });      // the weed itself, matted
  // salt and damp along the foot of the long walls people walk beside
  for (const [ax, f, a, b, o] of [['x', -63.85, -10, -1.5, 1], ['x', -63.85, 2.5, 12, 1], ['z', -10.15, -88, -64, -1], ['z', 12.15, -78, -64, 1], ['x', -67.85, 18, 26.5, 1], ['x', -67.85, 30.5, 40, 1], ['z', 17.85, -79, -68, -1], ['x', -61.85, -46, -38.5, 1], ['x', -61.85, -36.5, -30, 1], ['z', -46.15, -80, -62, -1], ['z', -29.85, -69.5, -62, 1], ['x', -28.15, -70, -57, -1], ['x', -28.15, -54, -42, -1], ['x', -28.15, -39, -28, -1], ['z', -70.15, -28, -5.5, -1], ['z', -27.85, -17, -9, 1]]) tideLine(M, ax, f, a, b, o, { h: 0.85, salt: 0.7 });

  // --- 第二冷蔵庫: melt water from the bay runs to a gutter, lanes for the lorries, what was being loaded
  gutter(w, 20.6, -63.7, 38.6, -63.7, 0.008, 0.34); for (const x of [26.4, 30.6]) { line(w, x, -63.2, x, -52.5, 0.12); } line(w, 22.4, -52.4, 34.6, -52.4, 0.12); w.traces.floor('bay_a1', 24.3, -55.2, 1.7, 0.85, 0, { a: 0.6 }); w.traces.floor('bay_a2', 28.5, -55.2, 1.7, 0.85, 0, { a: 0.6 }); w.traces.floor('bay_a3', 32.7, -55.2, 1.7, 0.85, 0, { a: 0.6 });
  wet(28.4, -65.6, 2.6, 1.5, 0.1, 0.75); wet(27.6, -61.4, 1.5, 2.6, 0.2, 0.6); wet(33.6, -61.8, 2.2, 1.0, -0.2, 0.5); wet(24.2, -58.6, 1.3, 2.3, 0.1, 0.5); salt(31.2, -58.6, 1.7, 0.9, 0.4, 0.42); salt(26.2, -56.2, 1.9, 0.7, 0.1, 0.36); salt(23.6, -62.4, 1.4, 0.45, 0, 0.45); rust(35.6, -64.0, 0.7, 0.6, 0, 0.5); rust(22.4, -64.0, 0.6, 0.5, 0, 0.5);
  for (const [a, y, ha, hy, k] of [[19.4, 1.5, 0.16, 1.1, 0.7], [20.9, 1.0, 0.22, 0.9, 0.8], [24.9, 2.3, 0.10, 1.0, 0.6], [25.9, 1.1, 0.20, 0.8, 0.8], [31.3, 1.9, 0.12, 1.2, 0.65], [34.4, 1.0, 0.24, 0.9, 0.8], [35.1, 2.6, 0.09, 0.8, 0.55], [37.6, 1.4, 0.18, 1.1, 0.7], [39.0, 0.9, 0.2, 0.8, 0.75]]) M.spot('x', -67.85, a, y, ha, hy, 1, k, { film: [0.105, 0.046, 0.022], rag: 1.2 });      // from the screws down, sheet by sheet
  for (const x of [22.3, 35.7]) for (const s of [-1, 1]) { L.push({ stripes: 0.2, h: 0.9, at: [x, 0.75, -64.6 + s * 0.104], f: s > 0 ? 's' : 'n', wear: 0.6 }); }
  { const s = [['#3f5a70', 34.2, -66.9], ['#8b7a42', 23.6, -66.9]]; for (const [c, x, z] of s) { w.C(x, 0, z, 1.6, 0.95, 1.1, 'paint', { visible: false, noNav: true }); tub(w, x, z, 1.6, 1.1, 0.95, c); } P('hose', 25.6, -67.84, 0, {}, 1.2); P('brooms', 31.0, -67.8, 0); netHeap(w, 38.4, -66.75, 0.95, 0.70, 0.60, '#6e4a26'); }
  T('車両停止位置', 24.4, 2.35, -67.84, 's', 0.16, { board: Y }); T('庫内 −25℃  扉はすぐ閉める', 32.9, 2.45, -67.84, 's', 0.15, { board: N }); T('立入禁止', 32.9, 2.1, -67.84, 's', 0.15, { board: R });

  // --- 第一倉庫 and the port gate
  line(w, -1.6, -63.4, -1.6, -58.6, 0.12); line(w, 2.6, -63.4, 2.6, -48.6, 0.12); wet(0.5, -61.2, 1.6, 2.4, 0.1, 0.5); wet(-5.2, -51.8, 3.2, 1.2, 0.1, 0.5); wet(4.6, -52.2, 2.4, 1.3, -0.3, 0.5); salt(-1.2, -50.4, 2.6, 1.0, 0.2, 0.40); salt(9.8, -53.4, 2.2, 0.8, 0, 0.38); salt(-8.6, -60.4, 1.6, 1.0, 0.8, 0.38);
  rust(7.5, -54.0, 2.8, 0.55, 0, 0.45); for (const s of [-1.55, 2.55]) L.push({ stripes: 0.3, h: 1.0, at: [s, 0.65, -63.838], f: 's', wear: 0.5 }); T('構内徐行 8km/h', -5.6, 2.2, -63.838, 's', 0.2, { board: Y }); T('火気厳禁', 6.4, 2.3, -63.838, 's', 0.26, { board: R }); coil(w, -8.4, -62.9, 0.42, 0, 0.6); S('tarpheap', -7.0, -62.6, 0.1); P('brooms', 4.4, -63.78, 0);

  // --- 漁協の庭: nets out to dry, floats, the ice house, the washing place
  iceHouse(w, -49.5, -56, 2.4, 1.4, 1.9, L); netWall(w, 'x', -61.85, -35.8, -31.0, 2.55, 1, { foot: 0.6, col: '#8c5a2a' }); netWall(w, 'z', -46.15, -72.8, -66.4, 2.6, -1, { foot: 0.6 }); S('buoy', -31.2, -60.9, 0.5); P('buoy', -32.4, -60.8, 2.1, { s: [0.62, 0.62, 0.62] }); coil(w, -33.6, -60.6, 0.4, 0, 2.4);
  floats(w, [0, 1, 2, 3, 4, 5, 6].map((i) => [-39.9 - 0.21 * (i % 4) - (i > 3 ? 0.1 : 0), 0.11 + (i > 3 ? 0.17 : 0), -61.62 + 0.03 * (i % 2)]), '#8c5a2a', 0.11); gutter(w, -46, -60.0, -30.4, -60.0, 0.008, 0.26);
  coopWork(w); quayWork(w, K);
  T('網干場  通り抜け注意', -34.0, 2.95, -61.83, 's', 0.17, { board: Y }); T('氷  貝  網  持込は受付へ', -43.9, 2.45, -61.83, 's', 0.13, { board: N });

  // --- クレーン下の岸壁: what the sea does to the feet of steel, the rails, the ropes
  for (const cx of [27, 47]) for (const x of [cx - 6.4, cx + 6.4]) for (const z of [-4, 7.4]) { rust(x, z, 1.25, 1.75, 0, 0.62); for (const [f, ax, az] of [['s', 0, 0.504], ['n', 0, -0.504], ['e', 0.504, 0], ['w', -0.504, 0]]) L.push({ stripes: 0.98, h: 0.62, at: [x + ax, 1.36, z + az], f, wear: 0.65 }); for (const s of [-1, 1]) { M.wall('x', z + s * 0.5, x - 0.5, x + 0.5, 0.5, 1.9, s, 0.7, 0); M.wall('z', x + s * 0.5, z - 0.5, z + 0.5, 0.5, 1.9, s, 0.7, 0); for (const d of [-0.78, 0.78]) K.rod([x + s * 0.76, 0.24, z + d], [x + s * 0.80, 0.24, z + d], 0.23, 0.23, '#4b3a30'); } }
  for (const z of [-4, 7.4]) { for (let x = -2; x < 72; x += 7.4) rust(x + 3 * w.hash(x, z), z, 3.0, 0.24, 0, 0.5); for (const s of [-1, 1]) line(w, 14, z + s * 1.7, 60, z + s * 1.7, 0.12, ['#8f8042', '#6d6644'], 0.35); }
  for (const [x, z, a, b, r] of [[20, 1.2, 3.4, 1.4, 0.1], [33.5, 3.0, 2.8, 1.2, -0.2], [40.4, -1.0, 2.4, 1.6, 0.4], [52, 0.6, 3.0, 1.1, 0.1], [12, -1.6, 2.4, 1.3, 0]]) wet(x, z, a, b, r, 0.55); for (const [x, z, a, b, r] of [[24, -1.4, 2.4, 0.8, 0.2], [36.4, 0.4, 2.0, 0.9, 0.6], [16, 5.4, 2.8, 0.7, 0], [46.6, 4.2, 2.2, 0.8, 0.1], [56.4, -2.2, 2.0, 1.0, 0.4]]) salt(x, z, a, b, r, 0.42);
  coil(w, 17.6, 8.9, 0.5, 0, 0.4); coil(w, 41.6, 6.2, 0.46, 0, 2.2); coil(w, 9.4, 8.6, 0.44, 0, 4.0); T('クレーン下  立入禁止', 20.6, 2.35, -3.494, 's', 0.13, { board: Y }); T('頭上注意', 33.4, 2.35, -3.494, 's', 0.17, { board: Y });

  // --- 船揚場: weed and rust under the hulls, bottom paint, ropes, nets
  for (const dz of [-4, 0, 4]) rust(-108, 30 + dz, 2.0, 0.7, 0, 0.45); M.blob(-105.6, G, 28.4, 1.5, 0.7, 0.3, 0.5, { film: [0.16, 0.035, 0.022], rag: 1 }); M.blob(-105.2, G, 32.6, 1.0, 0.5, 0.9, 0.45, { film: [0.16, 0.035, 0.022], rag: 1 });
  coil(w, -104.2, 26.6, 0.46, 0, 1.0); coil(w, -86.0, 8.4, 0.44, 0, 3.0); netHeap(w, -103.9, 36.4, 1.15, 0.80, 0.78, '#4a3826'); netHeap(w, -102.5, 37.7, 0.80, 1.05, 0.56, '#6e4a26'); S('buoy', -104.4, 38.4, 1.0); P('buoy', -103.2, 39.2, 2.8, { s: [0.6, 0.6, 0.6] }); netWall(w, 'x', 41.85, -118.2, -112.6, 2.7, -1, { foot: 0.6 });
  for (const [x, z, a, b, r] of [[-96, 20, 2.2, 1.6, 0], [-98, 38, 3.0, 1.2, 0.2], [-92, 10, 2.4, 1.2, 0.3], [-104, 47.6, 2.4, 1.5, 0]]) wet(x, z, a, b, r, 0.5); for (const [x, z, a, b, r] of [[-99.6, 32.6, 2.2, 1.0, 0.6], [-94.6, 15.4, 1.8, 0.9, 0.2], [-101.6, 44.6, 1.6, 0.8, 0.1], [-88, 9.8, 2.0, 0.8, 0]]) salt(x, z, a, b, r, 0.42);
  T('上架中  下に入るな', -88, 1.75, 6.714, 's', 0.17, { board: Y });

  S('tarpheap', -47.1, -78.2, PI / 2); P('buoy', -46.75, -65.7, 0.7, { s: [0.55, 0.55, 0.55] }); gutter(w, -46.75, -79.6, -46.75, -61.9, 0.008, 0.26); wet(-48.6, -70, 1.5, 3.2, 0.1, 0.5); wet(-50.2, -64.2, 1.3, 2.4, 0.3, 0.45); salt(-47.8, -74.6, 0.7, 1.6, 0.1, 0.42);

  // --- 海岸道路の西口: where people arrive
  netHeap(w, -80.2, -24.5, 1.10, 0.80, 0.70, '#2b2a27'); netHeap(w, -88.8, -19.8, 0.80, 1.05, 0.62, '#6e4a26'); S('buoy', -79.4, -26.2, 0.6); P('buoy', -79.0, -27.4, 2.2, { s: [0.6, 0.6, 0.6] }); coil(w, -87.6, -25.0, 0.45, 0, 1.4); coil(w, -96.0, -20.6, 0.42, 0, 3.6); wet(-84, -25.2, 3.4, 1.2, 0, 0.5); rust(-84, -27, 2.6, 0.6, 0, 0.4); salt(-90.4, -26.6, 2.0, 1.0, 0.4, 0.42);
  T('船揚場  関係者以外立入禁止', -70.156, 2.3, -20, 'w', 0.18, { board: Y }); netWall(w, 'z', -70.15, -18.0, -9.0, 2.7, -1, { foot: 0.6, col: '#8c5a2a' });
  for (const [x, z, a, b, r] of [[-97, -33.6, 3.4, 0.7, 0], [-84, -33.4, 2.8, 0.6, 0], [-76, -46.8, 3.0, 0.7, 0], [-92, -46.9, 2.6, 0.6, 0]]) salt(x, z, a, b, r, 0.42); for (const [x, z, a, b, r] of [[-90, -32.2, 2.8, 1.2, 0.2], [-78, -31.6, 3.0, 1.3, 0], [-66, -31.8, 2.4, 1.0, 0.1]]) wet(x, z, a, b, r, 0.5);
  M.done(); stencils(w, L, 2048, 1024); flush(w);
}
