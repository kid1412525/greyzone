// ============================================================
// GREYZONE — 天ノ岬射場: building kit on top of HarborKit (src/maps/harbor-kit.js): shells with a room style, lattice masts,
// spheres and tanks, pipe runs on racks, steel stairs with rails, big sliding doors. Colliders come with every piece.
// ============================================================
import * as THREE from 'three';
import { makeTools } from './harbor-port.js';
import { townLights } from './town-models.js';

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
    if (floor) for (const q of minus([x0, z0, x1, z1], floorHole)) w.B(q[0], y0 - 0.02, q[1], q[2], y0 + 0.04, q[3], floorMat, { collide: y0 > 0.1 });
    if (slab) for (const q of minus([x0 - over, z0 - over, x1 + over, z1 + over], hole)) w.B(q[0], y0 + h, q[1], q[2], y0 + h + 0.25, q[3], 'concreteDark', { color: slabColor });
    (w.rooms ||= []).push({ x0, z0, x1, z1, y0, h, style, base: y0 > 0.1 ? 0 : 0.04, ...(style && floor && !floorHole ? { sheet: [[x0 + 0.15, z0 + 0.15, x1 - 0.15, z1 - 0.15]] } : {}), ...(dead != null ? { dead } : {}) });
  };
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
  T.sphere = (x, z, r, cy, { text = '', col = '#c9c8c0', face = 's' } = {}) => {
    const g = new THREE.SphereGeometry(r, 48, 32), p = g.attributes.position, nn = g.attributes.normal, I = g.index, F = K.rf['solid#'] ||= { p: [], u: [], c: [], n: [] }, c = new THREE.Color(col), dirt = new THREE.Color('#7f7a6c');
    for (let i = 0; i < I.count; i++) { const k = I.getX(i), px = p.getX(k), py = p.getY(k), pz = p.getZ(k), a = Math.atan2(pz, px), q = c.clone().lerp(dirt, Math.max(0, -py / r) * 0.55); F.p.push(x + px, cy + py, z + pz); F.n.push(nn.getX(k), nn.getY(k), nn.getZ(k)); F.u.push(a * r / 4, py / 4); F.c.push(q.r, q.g, q.b); }
    for (let k = 0; k < 7; k++) { const y0 = cy - r + (k / 7) * 2 * r, y1 = y0 + 2 * r / 7, m = Math.min(Math.abs(y0 - cy), Math.abs(y1 - cy)), rr = Math.sqrt(Math.max(0.1, r * r - (y0 < cy && y1 > cy ? 0 : m * m))) * 0.96; w.disc(x, z, rr, y0, y1 - y0); }
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * PI * 2, b = (i + 1.5) / 8 * PI * 2, R = r * 0.94, P = (q, y) => [x + Math.cos(q) * R, y, z + Math.sin(q) * R]; K.rod(P(a, 0), P(a, cy - r * 0.05), 0.42, 0.42, '#b9b8b0'); w.C(P(a, 0)[0], 0, P(a, 0)[2], 1.3, 0.35, 1.3, 'concrete'); K.rod(P(a, 0.8), P(b, cy - r * 0.35), 0.05, 0.05, '#8e8f8a'); K.rod(P(b, 0.8), P(a, cy - r * 0.35), 0.05, 0.05, '#8e8f8a'); }
    w._free = true;
    for (const dy of [0.05, 1.05]) for (let i = 0; i < 32; i++) { const a = i / 32 * PI * 2, b = (i + 1) / 32 * PI * 2, R = r + 0.9; K.bar([x + Math.cos(a) * R, cy + dy, z + Math.sin(a) * R], [x + Math.cos(b) * R, cy + dy, z + Math.sin(b) * R], 0.05, '#c9a12e'); if (dy < 1) { K.bar([x + Math.cos(a) * R, cy, z + Math.sin(a) * R], [x + Math.cos(a) * R, cy + 1.05, z + Math.sin(a) * R], 0.045, '#c9a12e'); K.quad([x + Math.cos(a) * r, cy, z + Math.sin(a) * r], [x + Math.cos(b) * r, cy, z + Math.sin(b) * r], [x + Math.cos(b) * R, cy, z + Math.sin(b) * R], [x + Math.cos(a) * R, cy, z + Math.sin(a) * R], '#6c6f6c'); } }
    K.rod([x, cy + r - 0.1, z], [x, cy + r + 1.6, z], 0.5, 0.5, '#b9b8b0'); K.rod([x, cy + r + 1.4, z], [x + 2.2, cy + r + 1.4, z], 0.12, 0.12, '#9fa09a'); w._free = false;
    if (text) K.sign(text, x + (face === 'e' ? r * 0.995 : face === 'w' ? -r * 0.995 : 0), cy - r * 0.02, z + (face === 's' ? r * 0.995 : face === 'n' ? -r * 0.995 : 0), face, r * 0.75, r * 0.2, { bg: '#c4c3bb', fg: '#8a2f28' });
  };
  /** Insulated line on trestles between points at the height of the pipe; every bend has a collar. o: { r, col, legs: spacing or 0 } */
  T.pipe = (pts, r = 0.16, col = '#b7b6ae', { legs = 0, ground = 0 } = {}) => {
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); K.rod(a, b, r, r, col);
      if (r > 0.12) for (let s = 3; s < l - 1; s += 6) { const t = s / l, e = 0.06 / l, q = (k) => a.map((v, j) => v + (b[j] - v) * k); w._free = true; K.rod(q(t - e), q(t + e), r * 1.28, r * 1.28, '#8b8c86'); w._free = false; }
      if (i < pts.length - 1) { w._free = true; K.rod([b[0], b[1] - r, b[2]], [b[0], b[1] + r, b[2]], r * 1.15, r * 1.15, col); w._free = false; }
      if (legs && Math.abs(a[1] - b[1]) < 1) for (let s = legs / 2; s < l; s += legs) { const t = s / l, p = a.map((v, j) => v + (b[j] - v) * t), g = typeof ground === 'function' ? ground(p[0], p[2]) : ground; if (p[1] - g < 0.3) continue; K.bar([p[0], g, p[2]], [p[0], p[1] - r, p[2]], 0.14, '#6b6f6c'); w.C(p[0], g - 0.1, p[2], 0.45, 0.22, 0.45, 'concrete', NC); } }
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
  T.minus = minus; return T;
}
