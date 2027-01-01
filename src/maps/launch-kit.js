// ============================================================
// GREYZONE — 天ノ岬射場: building kit on top of HarborKit (src/maps/harbor-kit.js): shells with a room style, lattice masts,
// spheres and tanks, pipe runs on racks, steel stairs with rails, big sliding doors. Colliders come with every piece.
// ============================================================
import * as THREE from 'three';
import { makeTools } from './harbor-port.js';
import { townLights } from './town-models.js';
import { canvasTexture } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { lightVolumeShader, fewLights } from '../light-volume.js';

const PI = Math.PI, NC = { collide: false };
const minus = (r, h) => (!h ? [r] : [[r[0], r[1], r[2], h[1]], [r[0], h[3], r[2], r[3]], [r[0], h[1], h[0], h[3]], [h[2], h[1], r[2], h[3]]].filter((q) => q[2] - q[0] > 0.01 && q[3] - q[1] > 0.01));

export function launchTools(w, K) {
  const T = makeTools(w, K), L = townLights(w); T.L = L;
  /** Room: walls with doors {side: [{at, w, h}]} and windows {side: [{at, w, y0, y1}]}, floor, slab (hole = stairwell [x0,z0,x1,z1]), style of src/maps/interior.js. */
  T.room = (d) => {
    const { x0, z0, x1, z1, y0 = 0, h = 3.4, mat = 'hb_wall', color = '#c4c2b8', t = 0.3, doors = {}, wins = {}, walls = 'nswe', slab = true, hole = null, floorHole = null, slabColor = '#6e6d68', style = null, floor = true, floorMat = 'floor', over = 0.3, dead } = d;
    const ops = (s) => [...(doors[s] || []).map((p) => ({ at: p.at, w: p.w || 2, y0: 0, y1: p.h || 2.3 })), ...(wins[s] || []).map((p) => ({ at: p.at, w: p.w || 1.6, y0: p.y0 ?? 1.0, y1: p.y1 ?? 2.3 }))], o = { color };
    if (walls.includes('n')) w.wall('x', z0, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops('n'), o);
    if (walls.includes('s')) w.wall('x', z1, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops('s'), o);
    if (walls.includes('w')) w.wall('z', x0, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops('w'), o);
    if (walls.includes('e')) w.wall('z', x1, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops('e'), o);
    if (floor) for (const q of minus([x0, z0, x1, z1], floorHole)) w.B(q[0], y0 - 0.02, q[1], q[2], y0 + (y0 > 0.1 ? 0.002 : 0.04), q[3], floorMat, { collide: y0 > 0.1 });
    if (slab) for (const q of minus([x0 - over, z0 - over, x1 + over, z1 + over], hole)) w.B(q[0], y0 + h, q[1], q[2], y0 + h + 0.25, q[3], 'concreteDark', { color: slabColor });
    (w.rooms ||= []).push({ x0, z0, x1, z1, y0, h, style, base: y0 > 0.1 ? 0 : 0.04, ...(style && floor ? { sheet: minus([x0 + 0.15, z0 + 0.15, x1 - 0.15, z1 - 0.15], floorHole) } : {}), ...(dead != null ? { dead } : {}) });
  };
  // the harbour's posts are lit by a list of its own places; here two in three still burn
  { const post = T.lampPost; T.lampPost = (x, z, h = 7, y = 0, on = false) => { post(x + 0.001, z, h, y); if (w.props.on && (on || w.hash(x, z, 7) < 0.66)) L.head(x + 1.05, y + h - 0.02, z, 0.46, 0.22, 19, 27); }; }
  /** Box edges as rolled sections: flanges and web read at a few metres, a plain bar further up. */
  T.beam = (a, b, s, color) => K.bar(a, b, s, color);
  /** Square lattice mast: legs taper from r0 to r1 (half widths), n bays with crossed braces, painted red and white in bands. Solid at the foot, looks only above. */
  T.mast = (x, y, z, h, r0, r1, n, { leg = 0.16, brace = 0.08, bands = ['#a8443a', '#c9c6bc'], per = 2 } = {}) => {
    w._free = true;
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], P = (k, c) => { const t = k / n, r = r0 + (r1 - r0) * t; return [x + c[0] * r, y + h * t, z + c[1] * r]; };
    for (let k = 0; k < n; k++) { const col = bands[Math.floor(k / per) % bands.length]; for (let i = 0; i < 4; i++) { const c = C[i], d = C[(i + 1) % 4]; K.bar(P(k, c), P(k + 1, c), leg, col); K.bar(P(k + 1, c), P(k + 1, d), brace, col); if (k % 2) K.bar(P(k, c), P(k + 1, d), brace, col); else K.bar(P(k, d), P(k + 1, c), brace, col); } }
    w._free = false;
    for (const c of C) { w.C(x + c[0] * r0, y - 0.3, z + c[1] * r0, 1.0, 0.75, 1.0, 'concrete'); for (let k = 0; k < Math.min(n, 3); k++) { const a = P(k, c), b = P(k + 1, c); w.B(Math.min(a[0], b[0]) - leg / 2, a[1], Math.min(a[2], b[2]) - leg / 2, Math.max(a[0], b[0]) + leg / 2, b[1], Math.max(a[2], b[2]) + leg / 2, 'metal', { visible: false }); } }
  };
  /** White sphere on eight legs with crossed ties, a belt walk, a stair up its side: liquid hydrogen or oxygen. */
  T.sphere = (x, z, r, cy, { text = '', col = '#9d9b92', face = 's' } = {}) => {
    const g = new THREE.SphereGeometry(r, 48, 32), p = g.attributes.position, nn = g.attributes.normal, I = g.index, F = K.rf['solid#'] ||= { p: [], u: [], c: [], n: [] }, c = new THREE.Color(col), dirt = new THREE.Color('#7f7a6c');
    for (let i = 0; i < I.count; i++) { const k = I.getX(i), px = p.getX(k), py = p.getY(k), pz = p.getZ(k), a = Math.atan2(pz, px), q = c.clone().lerp(dirt, Math.max(0, -py / r) * 0.55); F.p.push(x + px, cy + py, z + pz); F.n.push(nn.getX(k), nn.getY(k), nn.getZ(k)); F.u.push(a * r / 4, py / 4); F.c.push(q.r, q.g, q.b); }
    for (let k = 0; k < 7; k++) { const y0 = cy - r + (k / 7) * 2 * r, y1 = y0 + 2 * r / 7, m = Math.min(Math.abs(y0 - cy), Math.abs(y1 - cy)), rr = Math.sqrt(Math.max(0.1, r * r - (y0 < cy && y1 > cy ? 0 : m * m))) * 0.96; w.disc(x, z, rr, y0, y1 - y0); }
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * PI * 2, b = (i + 1.5) / 8 * PI * 2, R = r * 0.94, P = (q, y) => [x + Math.cos(q) * R, y, z + Math.sin(q) * R]; K.rod(P(a, 0), P(a, cy - r * 0.05), 0.42, 0.42, '#b9b8b0'); w.C(P(a, 0)[0], 0, P(a, 0)[2], 1.3, 0.35, 1.3, 'concrete'); K.rod(P(a, 0.8), P(b, cy - r * 0.35), 0.05, 0.05, '#8e8f8a'); K.rod(P(b, 0.8), P(a, cy - r * 0.35), 0.05, 0.05, '#8e8f8a'); }
    w._free = true;
    for (const dy of [0.05, 1.05]) for (let i = 0; i < 32; i++) { const a = i / 32 * PI * 2, b = (i + 1) / 32 * PI * 2, R = r + 0.9; K.bar([x + Math.cos(a) * R, cy + dy, z + Math.sin(a) * R], [x + Math.cos(b) * R, cy + dy, z + Math.sin(b) * R], 0.05, '#c9a12e'); if (dy < 1) { K.bar([x + Math.cos(a) * R, cy, z + Math.sin(a) * R], [x + Math.cos(a) * R, cy + 1.05, z + Math.sin(a) * R], 0.045, '#c9a12e'); K.quad([x + Math.cos(a) * r, cy, z + Math.sin(a) * r], [x + Math.cos(b) * r, cy, z + Math.sin(b) * r], [x + Math.cos(b) * R, cy, z + Math.sin(b) * R], [x + Math.cos(a) * R, cy, z + Math.sin(a) * R], '#6c6f6c'); } }
    K.rod([x, cy + r - 0.1, z], [x, cy + r + 1.6, z], 0.5, 0.5, '#b9b8b0'); K.rod([x, cy + r + 1.4, z], [x + 2.2, cy + r + 1.4, z], 0.12, 0.12, '#9fa09a'); w._free = false;
    if (text) for (const k of [0, 1]) { const a0 = { e: 0, s: PI / 2, w: PI, n: -PI / 2 }[face] + k * PI; T.stencil(text, (u, v) => { const a = a0 - (u - 0.5) * 2.1, e = 0.22 + (v - 0.5) * 0.42, c = Math.cos(e), N = [Math.cos(a) * c, Math.sin(e), Math.sin(a) * c]; return [x + N[0] * (r + 0.02), cy + r * 0.02 + N[1] * (r + 0.02), z + N[2] * (r + 0.02), ...N]; }, '#a3281e', 18, 4); }
  };
  /** Insulated line on trestles between points at the height of the pipe; every bend has a collar. o: { r, col, legs: spacing or 0 } */
  T.pipe = (pts, r = 0.16, col = '#b7b6ae', { legs = 0, ground = 0 } = {}) => {
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), cut = (j) => (j > 0 && j < pts.length - 1 ? Math.min(r * 2.4, 0.42 * Math.min(...[-1, 0].map((e) => Math.hypot(...pts[j + e].map((v, q) => v - pts[j + e + 1][q]))))) : 0), on = (k) => a.map((v, j) => v + (b[j] - v) * k / l), sg = { seg: r >= 0.4 ? 40 : r > 0.19 ? 28 : r > 0.1 ? 18 : 10 }; w._free = true; K.rod(on(cut(i - 1)), on(l - cut(i)), r, r, col, sg);
      if (i < pts.length - 1) { const d = pts[i + 1], m = Math.hypot(...d.map((v, j) => v - b[j])), c = cut(i), p0 = on(l - c), p2 = b.map((v, j) => v + (d[j] - v) * c / m), q = (t) => b.map((v, j) => p0[j] * (1 - t) ** 2 + 2 * v * t * (1 - t) + p2[j] * t * t), n = r > 0.1 ? 9 : 5; T.tube(Array.from({ length: n + 1 }, (_, k) => q(k / n)), r * 1.004, col, r >= 0.4 ? 36 : r > 0.19 ? 26 : r > 0.1 ? 16 : 10); if (r > 0.12) for (const [e, g] of [[p0, a], [p2, d]]) { const L = Math.hypot(...g.map((v, j) => v - e[j])), h = (t) => e.map((v, j) => v + (g[j] - v) * t / L); K.rod(h(0), h(0.05), r * 1.3, r * 1.3, '#8b8c86', sg); K.rod(h(0.055), h(0.105), r * 1.3, r * 1.3, '#8b8c86', sg); } } w._free = false;
      // a slanting line gets short boxes, so that nothing is hit in the empty corner of one long box
      { const slant = [0, 1, 2].filter((j) => Math.abs(b[j] - a[j]) > 0.5).length > 1, n = slant ? Math.ceil(l / 1.0) : 1, at = (k) => a.map((v, j) => v + (b[j] - v) * k / n); for (let k = 0; k < n; k++) { const p = at(k), q = at(k + 1); w.B(Math.min(p[0], q[0]) - r * 0.85, Math.min(p[1], q[1]) - r * 0.85, Math.min(p[2], q[2]) - r * 0.85, Math.max(p[0], q[0]) + r * 0.85, Math.max(p[1], q[1]) + r * 0.85, Math.max(p[2], q[2]) + r * 0.85, 'metal', { visible: false }); } }
      if (r > 0.12) for (let s = 3; s < l - 1; s += 6) { const t = s / l, e = 0.06 / l, q = (k) => a.map((v, j) => v + (b[j] - v) * k); w._free = true; K.rod(q(t - e), q(t + e), r * 1.28, r * 1.28, '#8b8c86', { seg: r > 0.19 ? 28 : 14 }); w._free = false; }
      if (legs && Math.abs(a[1] - b[1]) < 1) for (let s = legs / 2; s < l; s += legs) { const t = s / l, p = a.map((v, j) => v + (b[j] - v) * t), g = typeof ground === 'function' ? ground(p[0], p[2]) : ground; if (p[1] - g < 0.3) continue; K.bar([p[0], g, p[2]], [p[0], p[1] - r, p[2]], 0.14, '#6b6f6c'); w.C(p[0], g - 0.1, p[2], 0.45, 0.22, 0.45, 'concrete', NC); } }
  };
  /** One smooth tube through a row of points (bends, hoses): rings that turn with the line, no gaps at the joints. */
  T.tube = (pts, r, col, seg = 14) => {
    if (w._ghost) return; const C = K._rgb(col).slice(), V = pts.map((p) => new THREE.Vector3(...p)), n = V.length, tan = V.map((_, i) => V[Math.min(n - 1, i + 1)].clone().sub(V[Math.max(0, i - 1)]).normalize()), u = new THREE.Vector3(Math.abs(tan[0].y) < 0.9 ? 0 : 1, Math.abs(tan[0].y) < 0.9 ? 1 : 0, 0), rings = [];
    for (let i = 0; i < n; i++) { u.addScaledVector(tan[i], -u.dot(tan[i])).normalize(); const v = new THREE.Vector3().crossVectors(tan[i], u); rings.push(Array.from({ length: seg + 1 }, (_, k) => { const a = k / seg * PI * 2, N = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); return [V[i].clone().addScaledVector(N, r), N]; })); }
    for (let i = 1; i < n; i++) for (let k = 0; k < seg; k++) for (const [a, b] of [[i - 1, k], [i - 1, k + 1], [i, k + 1], [i - 1, k], [i, k + 1], [i, k]]) { const [q, N] = rings[a][b]; K.p.push(q.x, q.y, q.z); K.n.push(N.x, N.y, N.z); K.c.push(...C); }
  };
  /** Heavy hose hanging between two points, a clamp at both ends. */
  T.hose = (a, b, sag, r = 0.13, col = '#1f2121', n = 10) => {
    const P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], f = w._free; w._free = true;
    T.tube(Array.from({ length: n + 3 }, (_, i) => P(i / (n + 2))), r, col, 12); for (const [t, u] of [[0, 0.03], [0.97, 1]]) K.rod(P(t), P(u), r * 1.45, r * 1.45, '#8b8c86', { seg: 12 }); w._free = f;
  };
  /** Rack for several lines: portals every `step` m along x or z, beam at y. */
  T.rack2 = (axis, fixed, a0, a1, wd, y, step = 7, ground = () => 0) => {
    for (let a = a0; a <= a1 + 0.01; a += step) { const P = (s, h) => (axis === 'x' ? [a, h, fixed + s * wd / 2] : [fixed + s * wd / 2, h, a]); for (const s of [-1, 1]) { const g = ground(P(s, 0)[0], P(s, 0)[2]); K.bar(P(s, g), P(s, y), 0.2, '#6f7470'); w.C(P(s, 0)[0], g - 0.2, P(s, 0)[2], 0.6, 0.35, 0.6, 'concrete', NC); } K.bar(P(-1.15, y), P(1.15, y), 0.18, '#6f7470'); K.bar(P(-1, y - 0.9), P(-0.45, y - 0.05), 0.09, '#6f7470'); K.bar(P(1, y - 0.9), P(0.45, y - 0.05), 0.09, '#6f7470'); }
  };
  /** Open steel stair with strings and handrails; dir n/s/e/w as World.stairs. */
  T.steel = (x, z, dir, wd, rise, y0, o = {}) => {
    const len = w.stairs(x, z, dir, wd, rise, y0, 'hb_deck', o.run || 0.32, { visible: false, color: '#5e625e' }), n = Math.ceil(rise / 0.24), run = len / n, sr = rise / n, D = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[dir], X = D[0] !== 0;
    const P = (d, s, y) => [x + D[0] * d + (X ? 0 : s), y, z + D[1] * d + (X ? s : 0)];
    for (let i = 0; i < n; i++) { const t = y0 + (i + 1) * sr, a = P(i * run - 0.02, -wd / 2, 0), b = P((i + 1) * run, wd / 2, 0); w.B(a[0], t - 0.045, a[2], b[0], t, b[2], 'hb_deck', { collide: false, color: '#6d716c' }); const c = P(i * run - 0.03, -wd / 2, 0), e = P(i * run + 0.03, wd / 2, 0); w.B(c[0], t - 0.05, c[2], e[0], t + 0.003, e[2], 'paint', { collide: false, color: '#a88a34' }); }
    w._free = true;
    for (const s of [-wd / 2, wd / 2]) { K.bar(P(0, s, y0 + 0.02), P(len, s, y0 + rise - 0.1), 0.16, o.col || '#565b58'); if (o.rails === false) continue; for (const h of [1.0, 0.55]) K.bar(P(0, s, y0 + h + 0.1), P(len, s, y0 + rise + h), 0.045, '#a88a34'); for (let i = 0; i <= 4; i++) K.bar(P(len * i / 4, s, y0 + rise * i / 4), P(len * i / 4, s, y0 + rise * i / 4 + 1.05), 0.045, '#a88a34'); }
    w._free = false;
    if (o.rails !== false) for (const s of [-wd / 2, wd / 2]) for (let i = 0; i < n; i += 2) { const a = P(i * run, s - 0.03, 0), b = P(Math.min(n, i + 2) * run, s + 0.03, 0); w.B(a[0], y0 + (i + 1) * sr, a[2], b[0], y0 + (i + 2) * sr + 1.0, b[2], 'metal', { visible: false, noBullet: true, noNav: y0 > 0.5 }); }
    return len;
  };
  /** Handrail in safety yellow. */
  T.rail2 = (x0, z0, x1, z1, y, col = '#a88a34') => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.8)), ax = Math.abs(x1 - x0) > Math.abs(z1 - z0); w._free = true;
    for (const k of [1.08, 0.58]) K.bar([x0, y + k, z0], [x1, y + k, z1], 0.05, col); for (let i = 0; i <= n; i++) { const t = i / n, px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t; K.bar([px, y, pz], [px, y + 1.08, pz], 0.055, col); }
    K.bar([x0, y + 0.06, z0], [x1, y + 0.06, z1], 0.1, col); w._free = false;
    if (ax) w.B(Math.min(x0, x1), y, z0 - 0.04, Math.max(x0, x1), y + 1.1, z0 + 0.04, 'metal', { visible: false, noBullet: true }); else w.B(x0 - 0.04, y, Math.min(z0, z1), x0 + 0.04, y + 1.1, Math.max(z0, z1), 'metal', { visible: false, noBullet: true });
  };
  /** Handrail along z (or x) that follows the ground: H(along) = height of its foot. */
  T.railG = (axis, fixed, a0, a1, H, col = '#a88a34') => {
    const X = axis === 'x', P = (a, y) => (X ? [a, y, fixed] : [fixed, y, a]), n = Math.max(1, Math.round((a1 - a0) / 2)); w._free = true;
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, h = H(a); K.bar(P(a, h - 0.05), P(a, h + 1.08), 0.06, col); if (i < n) { const b = a0 + (a1 - a0) * (i + 1) / n, g = H(b); for (const k of [1.08, 0.58, 0.08]) K.bar(P(a, h + k), P(b, g + k), 0.05, col); w._free = true; const lo = Math.min(h, g), hi = Math.max(h, g) + 1.1; if (X) w.B(a, lo, fixed - 0.04, b, hi, fixed + 0.04, 'metal', { visible: false, noBullet: true }); else w.B(fixed - 0.04, lo, a, fixed + 0.04, hi, b, 'metal', { visible: false, noBullet: true }); } }
    w._free = false;
  };
  /** Steel floor on beams: rect with an optional hole, its underside dark. */
  T.deck = (x0, z0, x1, z1, y, { hole = null, t = 0.22, col = '#70746e' } = {}) => { for (const q of minus([x0, z0, x1, z1], hole)) w.B(q[0], y - t, q[1], q[2], y, q[3], 'hb_deck', { color: col }); };
  /** Black and yellow edge along the floor. */
  T.hazard = (x0, z0, x1, z1, y, wd = 0.3) => {
    if (!w.props.on) { w.B(x0, y, z0, x1, y + 0.006, z1, 'paint', { ...NC, color: '#a88f36' }); return; }
    const X = x1 - x0 > z1 - z0, L = X ? x1 - x0 : z1 - z0; w.B(x0, y, z0, x1, y + 0.006, z1, 'paint', { ...NC, color: '#9c8434' });
    for (let a = 0; a < L - 0.3; a += 0.9) { const e = Math.min(L, a + 0.45), k = wd * 0.8, P = X ? [[x0 + a, z1], [x0 + e, z1], [Math.min(x1, x0 + e + k), z0], [Math.min(x1, x0 + a + k), z0]] : [[x0, z0 + a], [x0, z0 + e], [x1, Math.min(z1, z0 + e + k)], [x1, Math.min(z1, z0 + a + k)]]; if (w.hash(x0 + a, z0) < 0.12) continue; K.quad(...P.map(([a_, b_]) => [a_, y + 0.009, b_]), '#26251f'); }
  };
  /** Worn stencil paint: letters straight on a wall, or bent over anything: at(u, v) → [x, y, z, nx, ny, nz], u to the right, v up. All of them share one picture. */
  const ST = { list: [], p: [], n: [], u: [], c: [] }; T.st = ST;
  T.stencil = (text, at, col = '#d8d4c6', nu = 1, nv = 1) => {
    let q = ST.list.indexOf(text); if (q < 0) { q = ST.list.length; ST.list.push(text); } const C = new THREE.Color(col), u0 = (q % 4) / 4, v0 = 1 - (Math.floor(q / 4) + 1) / 26, P = (i, j) => { const a = at(i / nu, j / nv); return { a, t: [u0 + (0.004 + 0.992 * i / nu) / 4, v0 + (0.02 + 0.96 * j / nv) / 26] }; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const V = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; for (const k of [0, 1, 2, 0, 2, 3]) { const { a, t } = V[k]; ST.p.push(a[0], a[1], a[2]); ST.n.push(a[3], a[4], a[5]); ST.u.push(...t); ST.c.push(C.r, C.g, C.b); } }
  };
  /** The same on a flat wall that looks n / s / e / w; (x, y, z) = middle, wd = width of the whole field (letters fill its height). */
  T.mark = (text, x, y, z, face, h, col, wd = h * 5) => { const N = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[face], r = { s: [1, 0], n: [-1, 0], e: [0, -1], w: [0, 1] }[face]; T.stencil(text, (u, v) => [x + r[0] * (u - 0.5) * wd + N[0] * 0.016, y + (v - 0.5) * h, z + r[1] * (u - 0.5) * wd + N[1] * 0.016, N[0], 0, N[1]], col); };
  /** … and on a floor, read by somebody who looks along (dx, dz). */
  T.markF = (text, x, y, z, dx, dz, h, col, wd = h * 5) => T.stencil(text, (u, v) => [x - dz * (u - 0.5) * wd + dx * (v - 0.5) * h, y + 0.012, z + dx * (u - 0.5) * wd + dz * (v - 0.5) * h, 0, 1, 0], col);
  /** Film of colour over a surface: four corners with a colour and an opacity each (pour joints, slabs of another shade, dirt at a foot). One mesh. */
  const FM = { p: [], n: [], c: [], i: [] };
  T.film = (P, col, al, down = false) => {
    if (!w.props.on) return; const n = new THREE.Vector3(...P[2]).sub(new THREE.Vector3(...P[0])).cross(new THREE.Vector3(...P[3]).sub(new THREE.Vector3(...P[1])));   // from the diagonals: right for a corner piece with two equal points too
    if (n.lengthSq() < 1e-8) return; n.normalize(); const c = new THREE.Color(col), b = FM.p.length / 3, f = (n.y < -0.001) !== down ? -1 : 1;
    P.forEach((q, k) => { FM.p.push(...q); FM.n.push(n.x * f, n.y * f, n.z * f); FM.c.push(c.r, c.g, c.b, Array.isArray(al) ? al[k] : al); }); FM.i.push(...(f > 0 ? [b, b + 1, b + 2, b, b + 2, b + 3] : [b, b + 2, b + 1, b, b + 3, b + 2]));
  };
  T.finish = () => {
    if (FM.i.length) { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', FM.p, 3], ['normal', FM.n, 3], ['color', FM.c, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(FM.i); const mt = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.92 }); mt.onBeforeCompile = (sh) => { lightVolumeShader(sh); fewLights(sh); sh.fragmentShader = sh.fragmentShader.replace('vec3 totalSpecular = reflectedLight.directSpecular', 'vec3 totalSpecular = 0.2 * reflectedLight.directSpecular'); }; mt.customProgramCacheKey = () => 'ln-film'; const m = new THREE.Mesh(g, mt); m.receiveShadow = true; m.renderOrder = 0.8; m.name = 'film'; w.objects.add(m); }
    if (!ST.p.length) return; const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', ST.p, 3], ['normal', ST.n, 3], ['uv', ST.u, 2], ['color', ST.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    if (ST.list.length > 104) console.warn('[launch] stencil sheet full');
    const map = canvasTexture(2048, (c, W, H) => {
      const cw = W / 4, ch = H / 26, R = mulberry32(77); c.clearRect(0, 0, W, H); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      ST.list.forEach((s, i) => { const x = (i % 4) * cw, y = Math.floor(i / 4) * ch; c.font = `900 ${Math.round(ch * 0.80)}px "Bahnschrift","DIN Condensed","Hiragino Kaku Gothic StdN","Hiragino Kaku Gothic ProN","Noto Sans JP",sans-serif`; c.fillText(s, x + cw / 2, y + ch * 0.54, cw - 10); });
      c.globalCompositeOperation = 'destination-out';      // paint that has flaked: many small chips, some long scratches, a few bare patches
      for (let i = 0; i < 39000; i++) { const r = 0.6 + R() * R() * R() * R() * 11; c.fillStyle = `rgba(0,0,0,${0.35 + R() * 0.65})`; c.beginPath(); const px = R() * W, py = R() * H, n = 5 + Math.floor(R() * 4), t = R() * 3, e = 0.35 + R() * 0.8; for (let k = 0; k < n; k++) { const a = k / n * 6.28, q = r * (0.45 + R() * 0.9), X = Math.cos(a) * q, Z = Math.sin(a) * q * e; c.lineTo(px + X * Math.cos(t) - Z * Math.sin(t), py + X * Math.sin(t) + Z * Math.cos(t)); } c.fill(); }
      for (let i = 0; i < 1350; i++) { c.fillStyle = `rgba(0,0,0,${0.2 + R() * 0.5})`; c.fillRect(R() * W, R() * H, 1 + R() * 2.5, 8 + R() * 70); }
    }, { w: 2048, h: 4096 }); map.anisotropy = 8;
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, roughness: 0.9 })); m.receiveShadow = true; m.renderOrder = 1.5; m.name = 'stencils'; w.objects.add(m);
  };
  /** Wall whose top runs in a straight line from h0 (at a0) to h1 (at a1): drawn as one piece, solid in steps of a metre. */
  T.slopeWall = (axis, f0, f1, a0, a1, yb, h0, h1) => {
    const X = axis === 'x', P = (a, y, f) => (X ? [a, y, f] : [f, y, a]), n = Math.max(1, Math.round(Math.abs(a1 - a0))), lo = Math.min(a0, a1), S = (q) => { K.sheet('concrete', q, '#ffffff', X ? 1 : 0, X ? 0 : 1); K.sheet('concrete', [...q].reverse(), '#ffffff', X ? 1 : 0, X ? 0 : 1); };
    for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n, y = Math.min(h0 + (h1 - h0) * i / n, h0 + (h1 - h0) * (i + 1) / n); const A = P(Math.min(p, q), yb, f0), D = P(Math.max(p, q), y, f1); w.B(A[0], yb, A[2], D[0], Math.max(yb + 0.05, y), D[2], 'concrete', { visible: false }); }
    void lo; for (const f of [f0, f1]) S([P(a0, yb, f), P(a1, yb, f), P(a1, h1, f), P(a0, h0, f)]); K.sheet('concrete', [P(a0, h0, f0), P(a0, h0, f1), P(a1, h1, f1), P(a1, h1, f0)], '#ffffff', X ? 1 : 0, X ? 0 : 1); K.sheet('concrete', [P(a1, h1, f0), P(a1, h1, f1), P(a0, h0, f1), P(a0, h0, f0)], '#ffffff', X ? 1 : 0, X ? 0 : 1); K.sheet('concrete', [P(a1, yb, f0), P(a1, yb, f1), P(a1, h1, f1), P(a1, h1, f0)], '#ffffff', X ? 0 : 1, X ? 1 : 0); K.sheet('concrete', [P(a1, h1, f0), P(a1, h1, f1), P(a1, yb, f1), P(a1, yb, f0)], '#ffffff', X ? 0 : 1, X ? 1 : 0);
  };
  T.minus = minus; return T;
}
