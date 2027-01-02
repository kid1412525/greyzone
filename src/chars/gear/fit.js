// How a gear model (art/gear/<id>.glb, modelled on a plain dummy for its icon) sits on the people of the game.
// The surface of what is worn below it is measured, and the model is laid on it: every corner keeps its height over the inner face of the model, so plates, pouches
// and straps keep their thickness and only the shape they lie on changes. Armour lies on the clothes, the rig on the armour, the pack on both.
// Pure functions on the corners, no page and no file. Space: rest pose of src/chars/rig.js in metres (+z front, +x the left hand of the person).
import { pieces } from './weigh.js';
export const HIP = 0.87281, EYES = 1.665;
const PI = Math.PI, OY = 1.30, OZ = -0.015, NX = 46, X0 = -0.23, DX = 0.01, NE = 80, E0 = -1.0, DE = 0.065, NA = 72, NY = 52, Y0 = 0.80, DY = 0.0125;
const sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const LIMB = new Set([7, 8, 9, 11, 12, 13, 22, 23, 24, 25, 15, 16, 17, 19, 20, 21]);

class Field {
  constructor(w, h, wrap) { this.w = w; this.h = h; this.wrap = wrap; this.v = new Float32Array(w * h).fill(NaN); }
  put(x, y, r, most) { const i = Math.round(x), j = Math.round(y); if (j < 0 || j >= this.h || (!this.wrap && (i < 0 || i >= this.w))) return; const k = j * this.w + ((i % this.w) + this.w) % this.w, o = this.v[k]; if (!(most ? o >= r : o <= r)) this.v[k] = r; }
  at(x, y) { const { w, h, v, wrap } = this; y = Math.max(0, Math.min(h - 1.001, y)); x = wrap ? ((x % w) + w) % w : Math.max(0, Math.min(w - 1.001, x)); const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, k = (i + 1) % w; return mix(mix(v[j * w + i], v[j * w + k], a), mix(v[(j + 1) * w + i], v[(j + 1) * w + k], a), b); }
  each(f) { const { w, h, v, wrap } = this, o = v.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const L = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const j = y + b; let i = x + a; if (wrap) i = (i + w) % w; if (i < 0 || i >= w || j < 0 || j >= h) continue; const q = o[j * w + i]; if (!Number.isNaN(q)) L.push(q); } v[y * w + x] = f(o[y * w + x], L); } return this; }
  fill() { for (let n = 0; n < 90 && this.v.some(Number.isNaN); n++) this.each((o, L) => (Number.isNaN(o) && L.length ? L.reduce((a, b) => a + b, 0) / L.length : o)); return this; }
  most() { return this.each((o, L) => (Number.isNaN(o) ? o : Math.max(...L))); } least() { return this.each((o, L) => (Number.isNaN(o) ? o : Math.min(...L))); }
  blur(n) { while (n--) this.each((o, L) => L.reduce((a, b) => a + b, 0) / L.length); return this; }
}
const ring = (x, y, z) => [(Math.atan2(x, z - OZ) / (2 * PI) + 1) * NA, (y - Y0) / DY, Math.hypot(x, z - OZ)];
const over = (x, y, z) => { let e = Math.atan2(y - OY, z - OZ); if (e < E0 - 0.1) e += 2 * PI; return [(x - X0) / DX, (e - E0) / DE, Math.hypot(y - OY, z - OZ)]; };
/** near: what is closer to the line through the shoulders is left out of `over` (side panels below the arm would count as the inner face of the shoulder straps).
 *  Outer (most) or inner face of a set of triangles, seen from the axis of the trunk (ring) and from a line through both shoulders (over). skip(corner) leaves things out. */
function measure(list, most, near = 0.03) {
  const R = new Field(NA, NY, true), O = new Field(NX, NE, false);
  for (const { P, I, skip } of list) for (let t = 0; t < I.length; t += 3) {
    if (skip?.(I[t])) continue; const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; if (P[a + 1] < 0.76 || P[a + 1] > 1.62) continue; const d = Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2])), n = Math.min(24, Math.ceil(d / 0.006));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v, x = P[a] * w + P[b] * u + P[c] * v, y = P[a + 1] * w + P[b + 1] * u + P[c + 1] * v, z = P[a + 2] * w + P[b + 2] * u + P[c + 2] * v; const r = ring(x, y, z); if (r[2] > 0.05 && y < 1.50) R.put(r[0], r[1], r[2], most); if (Math.abs(x) < 0.24 && y < 1.53) { const o = over(x, y, z); if (o[2] > near) O.put(o[0], o[1], o[2], most); } }
  }
  return { R, O };
}
/** below: [{ P, I, si, sw }] clothes first, then what is worn over them. */
export function surface(below) {
  const S = measure(below.map(({ P, I, si, sw, only }) => ({ P, I, skip: (v) => { let w = 0; for (let k = v * 4; k < v * 4 + 4; k++) if (LIMB.has(si[k])) w += sw[k]; return w > 110 || si[v * 4] === 5 || si[v * 4] > 36 || (only && !only(v)); } })), true); S.R.fill().most().blur(2); S.O.fill().blur(1); const O = S.O; for (let j = 0; j < NE; j++) for (const s of [1, -1]) { const at = (x) => Math.round((s * x - X0) / DX), m = O.v[j * NX + at(0.12)]; for (let x = 0; x < 0.115; x += DX) O.v[j * NX + at(x)] = Math.min(O.v[j * NX + at(x)], m + 0.35 * (0.12 - x)); } return S;   // the neck rises steeply there: straps do not climb it
}
/** What a pack lies on: pouches are not in its way, its straps run in behind them. */
const under = (a, b, most = 0.026) => { for (const k of ['R', 'O']) a[k].v.forEach((q, i) => { a[k].v[i] = Math.min(q, b[k].v[i] + most); }); return a; };
/** Where the surface is looked up across a shoulder: a strap is stiff, it lies flat on the slope between neck and arm instead of following it. */
const flat = (x) => { const a = Math.abs(x), s = Math.sign(x), L = [[0, 0], [0.055, 0.078], [0.12, 0.122], [0.175, 0.158], [0.24, 0.24]]; for (let i = 1; i < L.length; i++) if (a <= L[i][0]) return s * mix(L[i - 1][1], L[i][1], (a - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return x; };
/** Lays corners on the surface: from -> where a corner was on its dummy, aim -> where it is looked for on the person. gap: air below it. */
function lay(P, from, pick, S, I, { gap = 0.004, top = 1, aim = null, only = 'both', hmax = 9 } = {}) {
  const own = measure([{ P: from, I, skip: (v) => !pick[v] }], false, 0.075); own.R.least().fill().blur(2); own.O.least().fill().blur(2);
  for (let i = 0; i < pick.length; i++) {
    if (!pick[i]) continue; const k = i * 3, a = [from[k], from[k + 1], from[k + 2]], b = aim ? aim(a) : a, r0 = ring(...a), o0 = over(...a), r1 = ring(...b), o1 = over(...b), squash = (h) => (h < hmax ? h : hmax + (h - hmax) * 0.7), side = sm((Math.abs(b[0]) / (Math.hypot(b[0], b[2] - OZ) || 1) - 0.62) / 0.26), slim = (h) => (h < FIT.flank.from ? h : mix(h, FIT.flank.from + (h - FIT.flank.from) * FIT.flank.keep, side)), hr = slim(squash(Math.max(0, r0[2] - own.R.at(r0[0], r0[1])))), ho = squash( Math.max(0, o0[2] - own.O.at(o0[0], o0[1])));
    const nr = S.R.at(r1[0], r1[1]) + hr + gap, no = S.O.at((mix(b[0], flat(b[0]), sm((b[1] - 1.30) / 0.10)) - X0) / DX, o1[1]) + ho + gap, fr = nr / (r1[2] || 1), fo = no / (o1[2] || 1), w = only === 'ring' ? 0 : only === 'over' ? 1 : sm((b[1] - 1.25) / 0.10) * top;
    const A = [b[0] * fr, b[1], OZ + (b[2] - OZ) * fr], C = [b[0], OY + (b[1] - OY) * fo, OZ + (b[2] - OZ) * fo]; for (let e = 0; e < 3; e++) P[k + e] = w <= 0 ? A[e] : w >= 1 ? C[e] : mix(A[e], C[e], w);
  }
}
const middles = (P, pc) => { const M = Array.from({ length: pc.n }, () => [9, 9, 9, -9, -9, -9]); for (let i = 0; i < pc.id.length; i++) { const q = M[pc.id[i]]; for (let k = 0; k < 3; k++) { q[k] = Math.min(q[k], P[i * 3 + k]); q[k + 3] = Math.max(q[k + 3], P[i * 3 + k]); } } return M.map((q) => ({ x: (q[0] + q[3]) / 2, y: (q[1] + q[4]) / 2, z: (q[2] + q[5]) / 2, lo: q.slice(0, 3), hi: q.slice(3) })); };
/** Which row of its neck guard a piece of a helmet belongs to (measures of the models: eyes at 0). */
const rows = (y2, y3, y4, low) => (m) => (m.y < -0.190 && m.lo[2] > -0.06 && m.z > 0.0 ? 'throat' : m.z > -0.02 && m.lo[2] > -0.10 ? null : m.hi[1] - m.lo[1] > low && m.lo[1] < y4 ? 'curtain' : m.y < y4 ? 'n4' : m.y < y3 ? 'n3' : m.y < y2 && m.lo[2] < -0.02 ? 'n2' : null);
export const NAPE = { hm_crimson: rows(-0.015, -0.058, -0.103, 0.13), hm_kongo: rows(-0.012, -0.045, -0.078, 0.10), hm_heavy: rows(-0.040, -0.070, -0.100, 0.075), hm_maska: (m) => (m.hi[1] < 0.0 && m.z < 0.03 && m.lo[1] < -0.10 && m.z < -0.02 ? 'curtain' : null) };
const small = (m, d = 0.05) => m.hi[0] - m.lo[0] < d && m.hi[1] - m.lo[1] < d && m.hi[2] - m.lo[2] < d;
/** Shoulder straps of an armour with everything on them: put away while a rig or a pack brings straps of its own. */
const yoke = (m) => { const x = Math.abs(m.x); return (x > 0.075 && x < 0.155 && m.hi[2] - m.lo[2] > 0.13 && m.hi[1] > 1.37 && m.lo[1] > 1.19 && m.hi[0] - m.lo[0] < 0.12) || (x > 0.074 && x < 0.148 && m.lo[1] > 1.247 && m.y < 1.425 && small(m, 0.066) && m.lo[1] < 1.415 && !(x < 0.118 && m.lo[1] > 1.330 && m.z > -0.12 && m.z < 0.10 && m.hi[1] > 1.43)); };
/** The armour of gear_plates.py: sleeves and shoulder plates, collar with its blades or gorget, the rest lies on the trunk. */
const plated = (m) => { const x = Math.abs(m.x); return yoke(m) ? 'yoke' : (x > 0.195 && m.y > 1.12) || (x > 0.15 && m.y > 1.215 && Math.abs(m.z) < 0.18 && small(m)) || (x > 0.165 && m.y > 1.215 && m.lo[1] > 1.11 && Math.abs(m.z) < 0.13) ? 'cap' : x < 0.118 && m.lo[1] > 1.330 && m.hi[1] > 1.392 ? 'collar' : 'vest'; };
/** What a loose piece of a model belongs to. Measures of the models themselves (hips at HIP). */
const packed = (m) => (m.hi[1] < 1.0 && m.lo[1] > 0.86 && Math.abs(m.x) > 0.15 && m.z > 0 && m.hi[2] < 0.095 ? 'tie' : m.z > 0.045 && m.hi[1] < 1.05 && m.y > 0.80 ? 'belt' : m.hi[2] > 0.045 && m.z > 0.020 ? 'strap' : 'sack');      // packs of gear_packs2.py
export const PART = {
  ar_plate: (m) => (yoke(m) ? 'yoke' : 'vest'), ar_assault: plated, ar_elite: plated, ar_bastion: plated, ar_asura: plated, ar_fortress: plated, ar_heavy: plated, ar_scout: plated, ar_samurai: (m) => (Math.abs(m.x) > 0.11 && Math.abs(m.x) < 0.178 && m.lo[1] > 1.390 && small(m, 0.07) ? 'link' : plated(m)),
  ar_crimson: (m) => (yoke(m) ? 'yoke' : m.lo[1] > 1.40 && m.hi[1] < 1.432 && Math.abs(m.x) > 0.125 && Math.abs(m.x) < 0.155 ? 'link' : Math.abs(m.x) > 0.195 && m.y > 1.12 ? 'cap' : Math.abs(m.x) > 0.15 && m.y > 1.215 && Math.abs(m.z) < 0.18 && m.hi[1] - m.lo[1] < 0.05 && m.hi[2] - m.lo[2] < 0.05 && m.hi[0] - m.lo[0] < 0.05 ? 'cap' : Math.abs(m.x) > 0.165 && m.y > 1.215 && m.lo[1] > 1.13 && Math.abs(m.z) < 0.13 ? 'cap' : m.y > 1.392 && Math.abs(m.x) < 0.118 && m.hi[1] > 1.41 && m.lo[1] > 1.33 ? 'collar' : 'vest'),
  ar_inner: (m) => (yoke(m) ? 'yoke' : 'vest'), ar_patrol: (m) => (yoke(m) || (m.lo[1] > 1.34 && Math.abs(m.x) > 0.07) ? 'yoke' : 'vest'), ar_soft: (m) => { const p = plated(m); return p === 'cap' ? 'vest' : p; }, ar_police: plated,
  rig_crimson: () => 'vest',
  bp_waist: (m) => (m.z > 0.03 ? 'belt' : 'sack'), bp_sling: (m) => (m.hi[2] > 0.05 ? 'strap' : 'sack'),
  bp_onikuma: (m) => (m.hi[1] < 1.0 && Math.abs(m.x) > 0.190 && m.z > 0 && m.hi[2] < 0.11 ? 'tie' : m.z > 0.045 && m.hi[1] < 1.05 && m.y > 0.80 ? 'belt' : m.z > 0.032 && m.hi[2] > 0.06 ? 'strap' : 'sack'),
  bp_assault: (m) => (m.hi[2] > 0.045 && m.z > 0.025 ? 'strap' : 'sack'),
};
export const FIT = { flank: { from: 0.018, keep: 0.28 }, cap: { dx: 0.026, dy: 0.076, dz: -0.022, s: 1.10, turn: 0.10 }, strap: { out: 0.043 }, sleeve: 0.013, collar: { dy: 0.058, low: 0.012, dz: -0.018, back: 0.030, s: 0.88, sz: 1.0, flare: 0.08 }, helmet: { s: 0.95, dy: -0.006, dz: 0.0, nape: 0.010, rise: 0.006 } };
/** Long triangles cut in two until no side is longer than `most` (only where a model is bent): { from: pairs of corners for the new ones, I }. A flat strip would cut through the bent one below it. */
export function refine(P, I, most = 0.011, low = 1.02 - HIP) {
  const pts = Array.from(P), pairs = []; let T = Array.from(I); for (let pass = 0; pass < 6; pass++) {
    const mid = new Map(), out = []; let cut = 0; const long = (a, b) => (pts[a * 3 + 1] > low || pts[b * 3 + 1] > low) && Math.hypot(pts[a * 3] - pts[b * 3], pts[a * 3 + 1] - pts[b * 3 + 1], pts[a * 3 + 2] - pts[b * 3 + 2]) > most, half = (a, b) => { const k = a < b ? a * 4194304 + b : b * 4194304 + a; let m = mid.get(k); if (m === undefined) { m = pts.length / 3; for (let e = 0; e < 3; e++) pts.push((pts[a * 3 + e] + pts[b * 3 + e]) / 2); pairs.push(Math.min(a, b), Math.max(a, b)); mid.set(k, m); } return m; };
    for (let t = 0; t < T.length; t += 3) { let [a, b, c] = [T[t], T[t + 1], T[t + 2]], x = long(a, b), y = long(b, c), z = long(c, a); const n = x + y + z; if (!n) { out.push(a, b, c); continue; } cut++; while (!(n === 3 || (n === 1 && x) || (n === 2 && x && y))) { [a, b, c] = [b, c, a]; [x, y, z] = [y, z, x]; } const p = half(a, b); if (n === 1) { out.push(a, p, c, p, b, c); continue; } const q = half(b, c); if (n === 2) { out.push(p, b, q, a, p, q, a, q, c); continue; } const r = half(c, a); out.push(a, p, r, p, b, q, r, q, c, p, q, r); }
    T = out; if (!cut) break; } return { pairs, I: Uint32Array.from(T) };
}
/** Parts that stay off: the hip belt of a pack while the rig brings its own belt and pouches, the straps of the armour under those of a rig or a pack, and a high collar that is buttoned to these straps. */
export const off = (id, part, gear) => ((part === 'belt' || (part === 'tie' && id !== 'bp_onikuma')) && id.startsWith('bp_') && gear.some((g) => (id === 'bp_waist' ? g === 'rig_belt' : g.startsWith('rig_')))) || ((part === 'yoke' || part === 'link') && id.startsWith('ar_') && gear.some(strapped)) || (part === 'collar' && /^ar_(assault|bastion|samurai|asura|fortress|heavy|soft)$/.test(id) && gear.some(strapped));
/** Brings a pair of shoulder straps: everything but a belt, a bag on the hips and a satchel on one strap. */
const strapped = (g) => /^(rig|bp)_/.test(g) && !/^(rig_belt|bp_waist|bp_sling)$/.test(g);
/** Places the corners P (Float32Array, changed) of a model; I: its triangles; below: see surface(). Returns the part of every corner. */
export function place(id, P, I, below, gear = []) {
  const guard = gear.some((g) => NAPE[g]);
  const n = P.length / 3, hm = id.startsWith('hm_'), part = new Array(n).fill('all'); if (hm) { const f = FIT.helmet, pc = pieces(P, I), M = middles(P, pc), rule = NAPE[id]; for (let i = 0; i < n; i++) part[i] = rule?.(M[pc.id[i]]) || 'all'; for (let i = 0; i < n * 3; i += 3) { P[i] *= f.s; P[i + 1] = EYES + f.dy + P[i + 1] * f.s; P[i + 2] = f.dz + P[i + 2] * f.s; const k = sm((1.625 - P[i + 1]) / 0.13) * sm((-0.02 - P[i + 2]) / 0.06); if (part[i / 3] !== 'throat') { P[i + 2] -= f.nape * k; P[i + 1] += f.rise * k; } if (part[i / 3] === 'curtain' && id !== 'hm_maska') { const q = 1 - 0.055 * sm((1.64 - P[i + 1]) / 0.05); P[i] *= q; P[i + 2] *= q; } } if (CHIN.has(id)) chin(P, M, pc, part, below[0]); return part; }   // the neck guard stands off the collar
  for (let i = 1; i < P.length; i += 3) P[i] += HIP; const from = P.slice(), pc = pieces(P, I), M = middles(P, pc), name = M.map((m) => (PART[id] || (id.startsWith('bp_') ? packed : null))?.(m) || 'vest'); for (let i = 0; i < n; i++) part[i] = name[pc.id[i]]; const pick = (k) => part.map((p) => p === k || (k === 'vest' && p === 'yoke')), S = id.startsWith('bp_') && below.length > 2 ? under(surface(below), surface(below.slice(0, -1))) : surface(below);
  if (pick('vest').some(Boolean)) lay(P, from, pick('vest'), S, I, { aim: id.startsWith('rig_') || id.startsWith('ar_') ? (a) => [a[0] * (1 + (id.startsWith('ar_') ? 0.10 : 0.14) * sm((a[1] - 1.22) / 0.12)), a[1], a[2]] : null, gap: id.startsWith('ar_') ? 0.003 : 0.002 });
  if (pick('link').some(Boolean)) { lay(P, from, pick('vest').map((v, i) => v || part[i] === 'link'), S, I, { gap: 0.003, aim: (a) => [a[0] * (1 + 0.10 * sm((a[1] - 1.22) / 0.12)), a[1], a[2]] }); for (const s of [1, -1]) { const d = [0, 0, 0]; let c = 0; for (let i = 0; i < n; i++) if (part[i] === 'link' && from[i * 3] * s > 0 && Math.abs(from[i * 3]) < 0.15) { c++; for (let e = 0; e < 3; e++) d[e] += P[i * 3 + e] - from[i * 3 + e]; } for (let i = 0; i < n; i++) if (part[i] === 'link' && from[i * 3] * s > 0) for (let e = 0; e < 3; e++) P[i * 3 + e] = from[i * 3 + e] + d[e] / (c || 1); } }   // the ring between shoulder strap and shoulder plates keeps its shape
  for (let i = 0; i < n; i++) { const k = i * 3; if (part[i] === 'cap') { const f = FIT.cap, s = Math.sign(from[k]), x = (Math.abs(from[k]) - 0.19) * f.s, y = (from[k + 1] - 1.28) * f.s, c = Math.cos(f.turn), q = Math.sin(f.turn); const low = sm((1.335 - from[k + 1]) / 0.09), X = 0.19 + x * c - y * q + f.dx; P[k] = s * (X + 0.010 * low); P[k + 1] = 1.28 + x * q + y * c + f.dy - 0.016 * sm((0.180 - X) / 0.035); P[k + 2] = from[k + 2] * (f.s + 0.15 * low) + f.dz + 0.006 * low; } else if (part[i] === 'collar') { const f = FIT.collar; const t = sm((from[k + 1] - 1.375) / 0.08), b = sm((0.02 - from[k + 2]) / 0.08); P[k] = from[k] * f.s * (1 + f.flare * (1 - t)); P[k + 1] = from[k + 1] + mix(f.low, f.dy, t); P[k + 2] = from[k + 2] * f.sz + f.dz - f.back * b * (1 - t); if (guard && P[k + 1] > 1.425) { const q = sm((0.03 - from[k + 2]) / 0.08); P[k + 1] = mix(P[k + 1], 1.425 + (P[k + 1] - 1.425) * 0.30, q); P[k] *= 1 - 0.10 * q; P[k + 2] += 0.012 * q; }   /* turned down behind under a helmet with a neck guard */ } }
  if (/^ar_(assault|bastion|samurai|asura|fortress|heavy|scout|soft)$/.test(id)) collar(P, part, below[0]);
  tiers(from, part, pc, M); if (id.startsWith('bp_')) pack(id, P, from, part, pick, S, I, below);
  return part;
}
/** A high collar stands outside the collar of the jacket all the way round: seen from the middle of the neck it is moved out until its inner face is clear of the cloth. */
function collar(P, part, body) {
  const Z = -0.022, Y = 1.34, D = 0.008, cyl = (i, A) => [(Math.atan2(A[i * 3], A[i * 3 + 2] - Z) / (2 * PI) + 1) * NA, (A[i * 3 + 1] - Y) / D, Math.hypot(A[i * 3], A[i * 3 + 2] - Z)], B = new Field(NA, 28, true), own = new Field(NA, 28, true);
  for (let t = 0; t < body.I.length; t += 3) { const v = [0, 1, 2].map((e) => body.I[t + e]); if (v.some((q) => body.P[q * 3 + 1] < 1.33 || body.P[q * 3 + 1] > 1.57 || body.si[q * 4] === 5)) continue; for (let a = 0; a <= 5; a++) for (let b = 0; b <= 5 - a; b++) { const q = [0, 1, 2].map((e) => (body.P[v[0] * 3 + e] * (5 - a - b) + body.P[v[1] * 3 + e] * a + body.P[v[2] * 3 + e] * b) / 5); B.put(...cyl(0, q), true); } }
  B.fill().most().blur(1); for (let i = 0; i < part.length; i++) if (part[i] === 'collar') own.put(...cyl(i, P), false); own.least().fill().blur(1);
  for (let i = 0; i < part.length; i++) if (part[i] === 'collar') { const [a, b, r] = cyl(i, P), d = Math.max(0, Math.min(0.042, B.at(a, b) + 0.004 - own.at(a, b))), k = 1 + d / (r || 1); P[i * 3] *= k; P[i * 3 + 2] = Z + (P[i * 3 + 2] - Z) * k; }
}
const CHIN = new Set(['hm_fast', 'hm_nv2', 'hm_heavy', 'hm_ball', 'hm_bump']);
/** The chin strap is laid round the jaw of the one who wears it: seen from the middle of the head its inner face comes to lie on the skin. */
function chin(P, M, pc, part, body) {
  const C = [0, 1.625, 0.015], dir = (x, y, z) => { const r = Math.hypot(x, y, z); return [(Math.atan2(x, z) / (2 * PI) + 1) * NA, (Math.asin(y / (r || 1)) + PI / 2) / PI * 40, r]; }, put = (F, A, I, ok, most) => { for (let t = 0; t < I.length; t += 3) { if (!ok(I[t])) continue; const q = [0, 1, 2].map((e) => I[t + e] * 3); for (let a = 0; a <= 6; a++) for (let b = 0; b <= 6 - a; b++) { const u = a / 6, v = b / 6, w = 1 - u - v, c = [0, 1, 2].map((e) => A[q[0] + e] * w + A[q[1] + e] * u + A[q[2] + e] * v - C[e]); F.put(...dir(...c), most); } } return F; };
  const on = (i) => part[i] === 'all' && M[pc.id[i]].lo[1] < -0.085 && M[pc.id[i]].y < -0.050 && M[pc.id[i]].hi[2] - M[pc.id[i]].lo[2] < 0.2 && P[i * 3 + 1] < 1.625;
  const skin = put(new Field(NA, 41, true), body.P, body.I, (v) => body.si[v * 4] === 5 && body.P[v * 3 + 1] > 1.50, true).fill().blur(1), own = new Field(NA, 41, true); for (let i = 0; i < part.length; i++) if (on(i)) own.put(...dir(P[i * 3] - C[0], P[i * 3 + 1] - C[1], P[i * 3 + 2] - C[2]), false); own.least().fill().blur(1);
  for (let i = 0; i < part.length; i++) if (on(i)) { const v = [0, 1, 2].map((e) => P[i * 3 + e] - C[e]), [a, b, r] = dir(...v), d = skin.at(a, b) + 0.003 - own.at(a, b), k = 1 + Math.max(-0.006, Math.min(0.025, d)) * sm((1.625 - P[i * 3 + 1]) / 0.03) / r; for (let e = 0; e < 3; e++) P[i * 3 + e] = C[e] + v[e] * k; }
}
/** part.tier: which of the three shoulder bones a corner hangs on (0 upper … 2 lower). Plates are rigid and carry their rivets and laces, the padding bends between them. */
function tiers(from, part, pc, M) {
  const along = (x, y) => (Math.abs(x) - 0.134) * 0.5 + (1.399 - y) * 0.87, n = part.length, lo = new Float32Array(pc.n).fill(9), hi = new Float32Array(pc.n).fill(-9), cap = new Set(); for (let i = 0; i < n; i++) if (part[i] === 'cap') { const u = along(from[i * 3], from[i * 3 + 1]), c = pc.id[i]; cap.add(c); lo[c] = Math.min(lo[c], u); hi[c] = Math.max(hi[c], u); } if (!cap.size) return;
  const t = new Float32Array(n), own = new Map(), L = {}; for (const s of [1, -1]) { const big = [...cap].filter((c) => M[c].x * s > 0 && M[c].hi[2] - M[c].lo[2] > 0.085 && hi[c] - lo[c] < 0.135).sort((a, b) => lo[a] + hi[a] - lo[b] - hi[b]), G = []; for (const c of big) { const u = (lo[c] + hi[c]) / 2, g = G.at(-1); if (g && u - g.u < 0.035) { g.hi = Math.max(g.hi, hi[c]); g.c.push(c); } else G.push({ u, hi: hi[c], c: [c] }); } G.forEach((g, i) => g.c.forEach((c) => own.set(c, G.length > 1 ? i * 2 / (G.length - 1) : 1))); L[s] = G; }
  for (const c of cap) if (!own.has(c)) { const G = L[Math.sign(M[c].x)], u = (lo[c] + hi[c]) / 2; if (hi[c] - lo[c] < 0.06 && G.length) { let i = G.findIndex((g) => u < g.hi + 0.006); if (i < 0) i = G.length - 1; own.set(c, G.length > 1 ? i * 2 / (G.length - 1) : 1); } }
  for (let i = 0; i < n; i++) if (part[i] === 'cap') { const k = own.get(pc.id[i]); t[i] = k ?? 2 * sm((along(from[i * 3], from[i * 3 + 1]) - 0.035) / 0.18); } part.tier = t;
}
/** The sleeve below shoulder plates: drawn in towards the axis of the upper arm, so that no cloth comes out between the plates when the arm is lifted. b: places of the joints at rest, caps: [{ P, part }]. */
export function slim(P, si, sw, b, { up = [7, 11], fore = [8, 12], limb = [[7, 22, 24], [11, 23, 25]] } = {}, caps = []) {
  for (const k of [0, 1]) { const A = b[up[k]], E = b[fore[k]], d = [E.x - A.x, E.y - A.y, E.z - A.z], l = Math.hypot(...d); d.forEach((v, i) => { d[i] = v / l; }); let end = 0; for (const { P: Q, part } of caps) for (let i = 0; i < part.length; i++) if (part[i] === 'cap' && Math.sign(Q[i * 3]) === Math.sign(A.x)) end = Math.max(end, (Q[i * 3] - A.x) * d[0] + (Q[i * 3 + 1] - A.y) * d[1] + (Q[i * 3 + 2] - A.z) * d[2]); if (!end) continue;
    for (let i = 0; i < P.length / 3; i++) { let w = 0; for (let e = 0; e < 4; e++) if (limb[k].includes(si[i * 4 + e])) w += sw[i * 4 + e]; if (!w) continue; w /= sw[i * 4] + sw[i * 4 + 1] + sw[i * 4 + 2] + sw[i * 4 + 3]; const v = [P[i * 3] - A.x, P[i * 3 + 1] - A.y, P[i * 3 + 2] - A.z], t = v[0] * d[0] + v[1] * d[1] + v[2] * d[2], q = v.map((x, e) => x - d[e] * t), r = Math.hypot(...q), m = Math.min(r * 0.4, FIT.sleeve * w * sm((end - 0.004 - t) / 0.030)); for (let e = 0; e < 3; e++) P[i * 3 + e] -= q[e] / (r || 1) * m; } }
}
/** A knot or a tail of hair goes inside a high collar: the head turns and leans against it, hair that hangs over it would sink into it. */
export const HIGH = new Set(['ar_fortress', 'ar_bastion']);
export function tuck(P, si) { for (let i = 0; i < P.length / 3; i++) { if (si[i * 4] !== 5 && si[i * 4] !== 4) continue; const y = P[i * 3 + 1], z = P[i * 3 + 2]; if (y < 1.605 && y > 1.40 && z < -0.070) { P[i * 3] *= 0.35; P[i * 3 + 1] = Math.max(1.55, y); P[i * 3 + 2] = -0.015; } else if (y >= 1.605 && y < 1.655 && z < -0.050) { const k = sm((1.655 - y) / 0.05), x = P[i * 3], r = Math.hypot(x / 0.066, (z + 0.020) / 0.074); if (r > 1) { P[i * 3] = mix(x, x / r, k); P[i * 3 + 2] = mix(z, (z + 0.020) / r - 0.020, k); } } } }
/** Hair at the nape under a helmet: a knot or a tail is put away inside the neck, the rest kept close to it. */
export function nape(P, si) { for (let i = 0; i < P.length / 3; i++) { const b = si[i * 4]; if (b !== 5 && b !== 4) continue; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (b === 5 && y < 1.605 && z < -0.070) { P[i * 3] = x * 0.35; P[i * 3 + 1] = Math.max(1.55, y); P[i * 3 + 2] = -0.015; continue; } if (y > 1.66 || y < 1.47 || z > -0.045) continue; const k = sm((1.66 - y) / 0.05) * sm((-0.045 - z) / 0.02), r = Math.hypot(x / 0.062, (z + 0.020) / 0.072); if (r > 1) { P[i * 3] = mix(x, x / r, k); P[i * 3 + 2] = mix(z, (z + 0.020) / r - 0.020, k); } } }
/** The sack moves as one until its cushions touch the back; straps and hip belt are laid round the person from there. */
function pack(id, P, from, part, pick, S, I, below) {
  const face = 0.020, up = id === 'bp_onikuma' ? 0.025 : id === 'bp_assault' ? 0.062 : id === 'bp_waist' ? 0.004 : 0.040, [y0, y1] = id === 'bp_waist' ? [0.90, 1.03] : [1.02, 1.40], out = id === 'bp_sling' ? 0.014 : FIT.strap.out; let back = 0, c = 0; for (let y = y0; y < y1; y += 0.03) for (let x = -0.08; x < 0.081; x += 0.04) { const q = ring(x, y, -0.14), a = Math.atan2(x, -0.125), r = S.R.at((a / (2 * PI) + 1) * NA, q[1]); back = Math.max(back, -(OZ + Math.cos(a) * r)); c++; }
  const dz = -(back + face - 0.014), n = part.length; for (let i = 0; i < n; i++) if (part[i] === 'sack') { P[i * 3 + 1] += up; P[i * 3 + 2] += dz; }
  if (pick('belt').some(Boolean)) lay(P, from.map((v, i) => (i % 3 === 2 ? v + dz + 0.01 : v)), pick('belt'), S, I, { only: 'ring', gap: 0.003 });
  if (pick('tie').some(Boolean)) lay(P, from.map((v, i) => (i % 3 === 2 ? v + dz * sm((0.05 - v) / 0.06) : v)), pick('tie'), S, I, { only: 'ring', gap: 0.004 });
  const strap = pick('strap'), zs = []; for (let i = 0; i < n; i++) if (strap[i]) zs.push(from[i * 3 + 2]); zs.sort((a, b) => a - b); const z1 = zs[Math.floor(zs.length * 0.97)], z0 = 0.0, front = S.O.at((0.1 - X0) / DX, (0 - E0) / DE) + OZ + 0.01;
  const aim = (a) => [a[0] + Math.sign(a[0]) * out * sm((a[1] - 1.16) / 0.19) * sm((Math.abs(a[0]) - 0.03) / 0.04), a[1] + up * sm((a[1] - 1.0) / 0.3), mix(dz, front, (a[2] - z0) / (z1 - z0))]; lay(P, from, strap, S, I, { aim, gap: 0.007, hmax: 0.018 });
  part.sewn = new Float32Array(n); for (let i = 0; i < n; i++) if (strap[i] || part[i] === 'tie') { const k = i * 3, w = part[i] === 'tie' ? 1 - sm((from[k + 2] - 0.012) / 0.060) : 1 - sm((from[k + 2] - 0.004) / 0.030); if (w > 0) { P[k] = mix(P[k], from[k], w); P[k + 1] = mix(P[k + 1], from[k + 1] + up, w); P[k + 2] = mix(P[k + 2], from[k + 2] + dz, w); part.sewn[i] = w; } }   // where they are sewn to the sack
}
