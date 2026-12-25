// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: cross-sections of the pressurised rooms.
// K.room({ …, style: { sec: { type, … } } }) lines the walls and the ceiling with one of these instead of the panelled box
// (openings, collision, floor and zone still come from room()):
//   arch   upright to `ys`, then a superellipse (n = 2: ellipse) to the crown h — ys 0: the inside of an inflatable module
//   tube   walls that belly out at 1.35 m and close overhead: long corridors
//   flat   level ceiling — lumi: luminous panels · cove: dropped border that hides the light · else plain
//   truss  no ceiling: dark deck on steel trusses
// sec.bands: linings from the floor up, [[up to height, material, colour]…] · sec.end: the same for the end walls
// sec.rings: [positions along the room] or { every, w, d, col, glow }  ·  sec.cove: { y, col, I } light ledge along the long walls
// Local frame: u along the room, q across it (+q = n / e side), y up; u × q = y.
// ============================================================
import { clamp, lerp } from '../utils.js';
import { mulberry32 } from '../noise.js';
import { TILE } from './space-mat.js';
import { SpaceKit, rgb } from './space-kit.js';

const PI = Math.PI, H2 = PI / 2, KIT = SpaceKit.prototype;
/** v of the bay picture: one bay is 2.4 m tall, higher up it is mirrored so the kick panels never show under the roof. */
const bayV = (s) => { const k = s / 2.4; return k <= 1 ? k : k <= 1.49 ? 2 - k : 0.51 + Math.min(0.48, k - 1.49); };

/** Half profile from the floor to the crown as samples { q, y, nq, ny, s }; breaks: heights that must become a row. */
KIT._half = function _half(C, B, h, breaks, step) {
  const raw = [], n = C.n || 2, M = 260, flat = C.type === 'flat' || C.type === 'truss', arc = (b, ys) => { for (let k = 0; k <= M; k++) { const t = k / M * H2; raw.push([b * Math.pow(Math.max(0, Math.cos(t)), 2 / n), ys + (h - ys) * Math.pow(Math.sin(t), 2 / n)]); } };
  if (flat) for (let k = 0; k <= 40; k++) raw.push([B, h * k / 40]);
  else if (C.type === 'tube') { const yb = C.yb ?? 1.35, o = C.out ?? 0.10, i = C.inn ?? 0.05; for (let k = 0; k < 50; k++) { const a = 1 - k / 50; raw.push([B + o - (o + i) * a * a, yb * k / 50]); } arc(B + o, yb); }
  else { const ys = C.ys || 0; if (ys > 0.01) for (let k = 0; k < 40; k++) raw.push([B, ys * k / 40]); arc(B, ys); }
  const nor = (i) => { const a = raw[Math.max(0, i - 1)], b = raw[Math.min(raw.length - 1, i + 1)], dq = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dq, dy) || 1; return [-dy / l, dq / l]; };
  const out = [], put = (q, y, m, s) => { const p = out[out.length - 1]; if (p && Math.hypot(p.q - q, p.y - y) < 0.004) return; out.push({ q, y, nq: m[0], ny: m[1], s }); }; let s = 0, ls = 0, la = nor(0); put(...raw[0], la, 0);
  const br = [...breaks].sort((a, b) => a - b); for (let i = 1; i < raw.length; i++) {
    const [q0, a0] = raw[i - 1], [q1, a1] = raw[i], dl = Math.hypot(q1 - q0, a1 - a0); for (const b of br) if (b > a0 + 1e-4 && b <= a1 - 1e-4) { const k = (b - a0) / (a1 - a0); put(lerp(q0, q1, k), b, nor(i), s + dl * k); ls = s + dl * k; la = nor(i); }
    s += dl; const m = nor(i), turn = Math.acos(clamp(m[0] * la[0] + m[1] * la[1], -1, 1)); if (i === raw.length - 1 || s - ls >= step || turn > (this.low ? 0.30 : 0.155)) { put(q1, a1, m, s); ls = s; la = m; }
  }
  if (!flat) { const e = out[out.length - 1]; e.nq = 0; e.ny = -1; } return out;
};
/** Shared-vertex patch over rows × columns. at(i, j) → [position, normal, u, v, colour]; keep(i, j): draw this cell. */
KIT._patch2 = function _patch2(mat, nr, nc, at, keep, flip) {
  const g = this._g(mat), V = new Map(), v = (i, j) => { const k = i * 4096 + j; let q = V.get(k); if (q === undefined) { const [p, n, a, b, c] = at(i, j); V.set(k, q = this._v(g, p, n, a, b, c)); } return q; };
  for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { if (!keep(i, j)) continue; const a = v(i, j), b = v(i, j + 1), c = v(i + 1, j + 1), d = v(i + 1, j); if (flip) { g.idx(a, c, b); g.idx(a, d, c); } else { g.idx(a, b, c); g.idx(a, c, d); } }
};
const cuts = (a, b, edges, step) => { const E = [a, b, ...edges].filter((v) => v >= a - 1e-6 && v <= b + 1e-6).sort((p, q) => p - q), R = []; for (let i = 1; i < E.length; i++) { const l = E[i] - E[i - 1]; if (l < 0.004) continue; const n = Math.max(1, Math.ceil(l / step - 0.01)); for (let k = 0; k < n; k++) R.push(E[i - 1] + l * k / n); } R.push(b); return R; };

/** Everything a section needs to know about its room; also handed to furnish code through K.frames[id]. */
KIT.frame = function frame(d, C) {
  const { x0, z0, x1, z1, h = 3.2, y0 = 0, ops = {} } = d, X = (C.axis || (x1 - x0 >= z1 - z0 ? 'x' : 'z')) === 'x', L = X ? x1 - x0 : z1 - z0, B = (X ? z1 - z0 : x1 - x0) / 2, qc = X ? (z0 + z1) / 2 : (x0 + x1) / 2;
  const F = { X, L, B, h, y0, qc, P: X ? (u, q, y) => [x0 + u, y0 + y, qc - q] : (u, q, y) => [qc + q, y0 + y, z0 + u], N: X ? (u, q, y) => [u, y, -q] : (u, q, y) => [q, y, u], side: X ? { 1: 'n', '-1': 's' } : { 1: 'e', '-1': 'w' }, end: X ? ['w', 'e'] : ['n', 's'], U: (at) => at - (X ? x0 : z0), Q: (at) => (X ? qc - at : at - qc) };
  F.box = (mat, u0, q0, a, u1, q1, b, o) => { const p = F.P(u0, q0, a), r = F.P(u1, q1, b); this.box(mat, p[0], p[1], p[2], r[0], r[1], r[2], o); };
  F.glow = (u0, q0, a, u1, q1, b, col, o) => { const p = F.P(u0, q0, a), r = F.P(u1, q1, b); this.glow(Math.min(p[0], r[0]), Math.min(p[1], r[1]), Math.min(p[2], r[2]), Math.max(p[0], r[0]), Math.max(p[1], r[1]), Math.max(p[2], r[2]), col, o); };
  F.lamp = (u, q, y, I, col, o = {}) => { const p = F.P(u, q, y), e = { ...o }; if (o.dir) e.dir = F.N(...o.dir); if (o.along) e.len = X ? [o.along, 0] : [0, o.along]; else if (o.across) e.len = X ? [0, o.across] : [o.across, 0]; this.lamp(p[0], p[1], p[2], I, col, e); };
  F.tube = (mat, pts, r, o) => this.tube(mat, pts.map((p) => F.P(...p)), r, o); F.bar = (mat, a, b, t, col, t2) => this.bar(mat, F.P(...a), F.P(...b), t, col, t2);
  const conv = (list, f) => (list || []).map((o) => { const c = f(o.at), w = o.w, y = o.y || 0, H = o.h || 2.4; return { ...o, c, a: c - w / 2, b: c + w / 2, y, H, top: y + H }; }); F.O = { 1: conv(ops[F.side[1]], F.U), '-1': conv(ops[F.side[-1]], F.U) }; F.E = [conv(ops[F.end[0]], F.Q), conv(ops[F.end[1]], F.Q)];
  F.free = (sg, y, m = 0) => { let R = [[0, L]]; for (const o of F.O[sg]) if (o.top + m > y && o.y - m < y) { const n = []; for (const [a, b] of R) { if (o.a - m > a) n.push([a, Math.min(b, o.a - m)]); if (o.b + m < b) n.push([Math.max(a, o.b + m), b]); if (o.a - m >= b || o.b + m <= a) { n.length = 0; n.push([a, b]); } } R = n; } return R.filter(([a, b]) => b - a > 0.08); };      // stretches of a long wall without an opening at height y
  return F;
};

KIT.section = function section(d, S, sides) {
  const C = S.sec, F = this.frame(d, C), { L, B, h, P, N } = F, flat = C.type === 'flat' || C.type === 'truss', step = S.step || 1, R = mulberry32((Math.round((d.x0 * 31 + d.z0 * 17 + F.y0 * 7)) >>> 0) + 11), noF = d.noFace || '';
  const bands = C.bands || [[99, 'comp', '#ffffff']], at = (y, list = bands) => list.find((b) => y < b[0]) || list[list.length - 1], br = new Set([2.4]); for (const b of [...bands, ...(C.end || [])]) if (b[0] < h - 0.05) br.add(b[0]); for (const o of [...F.O[1], ...F.O[-1]]) { if (o.kind === 'none') continue; if (o.y > 0.02) br.add(o.y); if (o.top < h - 0.02) br.add(o.top); }
  const prof = this._half(C, B, h, br, step); F.prof = prof; F.C = C; if (d.id) (this.frames ||= {})[d.id] = F;
  const qAt = F.qAt = (y) => { for (let i = 1; i < prof.length; i++) if (prof[i].y >= y) { const a = prof[i - 1], b = prof[i]; return lerp(a.q, b.q, clamp((y - a.y) / Math.max(1e-4, b.y - a.y), 0, 1)); } return 0; };       // half width of the room at a height
  const nAt = F.nAt = (y) => { let b = prof[0]; for (const p of prof) if (Math.abs(p.y - y) < Math.abs(b.y - y)) b = p; return b; }; void nAt;
  const shade = (k) => { const q = Math.sin(k * 12.9898 + d.x0 * 3.1 + d.z0) * 43758.5453; return 0.95 + (q - Math.floor(q)) * 0.07; };
  // ---- the two long walls up to the crown
  for (const sg of [1, -1]) {
    if (noF.includes(F.side[sg])) continue; const O = F.O[sg].filter((o) => o.kind !== 'none'), us = cuts(0, L, O.flatMap((o) => [o.a, o.b]), step * 1.2); let i0 = 0;
    while (i0 < prof.length - 1) { const [, mat, c] = at((prof[i0].y + prof[i0 + 1].y) / 2); let i1 = i0 + 1; while (i1 < prof.length - 1 && at((prof[i1].y + prof[i1 + 1].y) / 2)[1] === mat && at((prof[i1].y + prof[i1 + 1].y) / 2)[2] === c) i1++;
      const col = rgb(c || '#ffffff'), tl = TILE[mat] || 1, a = i0; this._patch2(mat, i1 - i0, us.length - 1, (i, j) => { const p = prof[a + i], u = us[j], k = mat === 'comp' ? shade(Math.floor(u / 2.4 + 0.01)) : 1; return [P(u, sg * p.q, p.y), N(0, sg * p.nq, p.ny), sg * u / tl, mat === 'comp' ? bayV(p.s) : p.s / tl, [col[0] * k, col[1] * k, col[2] * k]]; },
        (i, j) => { const u = (us[j] + us[j + 1]) / 2, y = (prof[a + i].y + prof[a + i + 1].y) / 2; return !O.some((o) => u > o.a && u < o.b && y > o.y - 0.001 && y < o.top + 0.001); }, sg < 0); i0 = i1; }
    // deep collar where the wall leans in over an opening
    if (!flat) for (const o of O) { const e = Math.max(0, B - qAt(Math.min(h - 0.05, o.top + 0.22))) + 0.05, e0 = Math.max(0, B - qAt(o.y + 0.02)) + 0.05; if (e < 0.08) continue; const win = o.kind === 'win', col = o.col || (win ? '#7d848a' : S.collar || '#5c6b7a'), w = win ? 0.09 : 0.17, hd = win ? 0.1 : 0.22, q0 = sg * (B - Math.max(e, e0)), q1 = sg * (B + 0.02);
      for (const s of [-1, 1]) F.box('paint', s < 0 ? o.a - w : o.b, q0, win ? o.y - w : 0, s < 0 ? o.a : o.b + w, q1, o.top + hd, { col, bev: 0.025, step: 1 }); F.box('paint', o.a, q0, o.top, o.b, q1, o.top + hd, { col, bev: 0.025, step: 1 }); if (win) F.box('paint', o.a, q0, o.y - w, o.b, q1, o.y, { col, bev: 0.02, step: 1 });
      if (!win) for (const s of [-1, 1]) F.glow((s < 0 ? o.a : o.b) - 0.004 * s - 0.004, sg * (B - e + 0.10), 0.35, (s < 0 ? o.a : o.b) - 0.004 * s + 0.004, sg * (B - e + 0.13), o.top - 0.2, '#cfe6ff', { k: 1.1 }); }
  }
  // ---- end walls
  const top = (q) => { q = Math.abs(q); if (flat) return h; for (let i = prof.length - 1; i > 0; i--) { const a = prof[i], b = prof[i - 1]; if (b.q >= q) return lerp(a.y, b.y, clamp((q - a.q) / Math.max(1e-4, b.q - a.q), 0, 1)); } return prof[0].y; }; F.top = top;
  const qm = Math.max(...prof.map((p) => p.q)), endB = C.end || bands;
  for (const e of [0, 1]) {
    if (noF.includes(F.end[e])) continue; const sg = e ? -1 : 1, u = e ? L : 0, O = F.E[e].filter((o) => o.kind !== 'none'), pq = flat ? [] : prof.filter((p) => p.y >= (C.type === 'tube' ? (C.yb ?? 1.35) : (C.ys || 0))).flatMap((p) => [p.q, -p.q]), qs = cuts(-qm, qm, [...pq, ...O.flatMap((o) => [o.a, o.b])], step * 1.2), ys = [0, 2.4, ...endB.map((b) => b[0]), ...O.flatMap((o) => [o.y, o.top])].filter((y) => y >= 0 && y < h), rows = cuts(0, h, ys, step);
    for (let j = 0; j < qs.length - 1; j++) { const a = qs[j], b = qs[j + 1], ya = top(a), yb = top(b), mq = (a + b) / 2;
      for (let i = 0; i < rows.length - 1; i++) { const l = rows[i], r = rows[i + 1], m = (l + r) / 2; if (l >= Math.max(ya, yb) - 0.004) break; if (O.some((o) => mq > o.a && mq < o.b && m > o.y && m < o.top)) continue; const [, mat, c] = at(m, endB), tl = TILE[mat] || 1, k = mat === 'comp' ? shade(Math.floor(mq / 2.4) + 40) : 1, cc = rgb(c || '#ffffff').map((v) => v * k), t0 = Math.min(r, ya), t1 = Math.min(r, yb), vv = (y) => (mat === 'comp' ? bayV(y) : y / tl);
        const Z = [[a, Math.min(l, ya)], [b, Math.min(l, yb)], [b, t1], [a, t0]]; if (sg < 0) Z.reverse(); this.quad(mat, ...Z.map(([q, y]) => P(u, q, y)), cc, Z.map(([q, y]) => [sg * q / tl, vv(y)]), N(sg, 0, 0)); } }
  }
  // the end walls reach a hand's breadth behind the long walls: on a curved profile the two only meet to within some millimetres
  if (!this.mute) for (const e of [0, 1]) {
    if (noF.includes(F.end[e])) continue; const sg = e ? -1 : 1, u = (e ? L : 0) - sg * 0.0015, O = F.E[e].filter((o) => o.kind !== 'none');
    for (const s of [1, -1]) for (let i = 1; i < prof.length; i++) { const a = prof[i - 1], b = prof[i], m = (a.y + b.y) / 2, mq = s * (a.q + b.q) / 2; if (O.some((o) => mq > o.a - 0.1 && mq < o.b + 0.1 && m > o.y && m < o.top)) continue;
      const [, mat, c] = at(m, endB), tl = TILE[mat] || 1, cc = rgb(c || '#ffffff').map((v) => v * 0.8), I = (p, k) => [s * (p.q - p.nq * k), p.y - p.ny * k], Z = [I(a, -0.015), I(a, 0.10), I(b, 0.10), I(b, -0.015)]; if (s * sg < 0) Z.reverse(); this.quad(mat, ...Z.map(([q, y]) => P(u, q, y)), cc, Z.map(([q, y]) => [sg * q / tl, mat === 'comp' ? bayV(Math.max(0, y)) : y / tl]), N(sg, 0, 0)); } }
  // where the lining leans in, the collision follows it in steps: nobody standing on a bunk puts his head through the roof
  if (!flat && !this.mute && d.collide !== false) for (const sg of [1, -1]) { if (noF.includes(F.side[sg])) continue; for (let y = 1.6; y < h - 0.05; y += 0.35) { const q = qAt(y) + 0.04; if (B - q < 0.12) continue; for (const [a, b] of F.free(sg, y + 0.175, 0.18)) { const p = P(a, sg * q, y), r = P(b, sg * (B + 0.02), Math.min(h, y + 0.35)); this.w.B(Math.min(p[0], r[0]), Math.min(p[1], r[1]), Math.min(p[2], r[2]), Math.max(p[0], r[0]), Math.max(p[1], r[1]), Math.max(p[2], r[2]), 'metal', { visible: false, noNav: true }); } } }
  // ---- frames of the openings (space-kit.js _opening) and skirting
  for (const s of 'nsew') {
    if (noF.includes(s)) continue; const D = sides[s], dirn = Math.sign(D.a1 - D.a0), len = Math.abs(D.a1 - D.a0), A = (v) => D.a0 + dirn * v, O = (d.ops?.[s] || []).map((o) => { const c = (o.at - D.a0) * dirn; return { ...o, u0: c - o.w / 2, u1: c + o.w / 2, y: o.y || 0, h: o.h || 2.4 }; }).sort((a, b) => a.u0 - b.u0); for (const o of O) this._opening(D, A, o, F.y0, d.t ?? 0.3, s, d);
    if (S.skirt === false) continue; let cur = 0; const lean = C.type === 'tube' && s !== F.end[0] && s !== F.end[1] ? (C.inn ?? 0.05) : 0, sk = (a, b) => { if (b - a < 0.05) return; const q = (v, off, y) => D.p(A(v), F.y0 + y, off + lean), c = S.skirtCol || '#3b4046'; this.quad('paint', q(a, 0.045, 0), q(b, 0.045, 0), q(b, 0.045, 0.12), q(a, 0.045, 0.12), c); this.quad('paint', q(a, 0.045, 0.12), q(b, 0.045, 0.12), q(b, -0.03, 0.17), q(a, -0.03, 0.17), c); }; for (const o of O) if (o.y < 0.05) { sk(cur, o.u0 - 0.16); cur = o.u1 + 0.16; } sk(cur, len);
  }
  if (C.rings) { const r = Array.isArray(C.rings) ? { at: C.rings } : C.rings, n = Math.max(1, Math.round(L / (r.every || 3))); (r.at || Array.from({ length: n - 1 }, (_, i) => L * (i + 1) / n)).forEach((u, i) => this.ring(F, u, { ...r, i })); }
  if (C.cove) for (const sg of [1, -1]) this.ledge(F, sg, C.cove);
  if (C.type === 'flat') { if (C.tiles) this._hung(d, S, F, R); else if (!C.open) this._flat(d, S, F, R); } else if (C.type === 'truss') this._truss(d, S, F, R);
  return F;
};

/** Frame around the room at u: w wide, standing d into it. glow: colour of a light line let into it (+ lamps). skipLow: only above the openings. */
KIT.ring = function ring(F, u, { w = 0.16, d = 0.10, col = '#8f959b', glow = null, I = 2.0, k = 2.2, em = false, mat = 'paint', y0 = 0 } = {}) {
  const { P, N, prof } = F; col = rgb(col); const hit = { 1: 0, '-1': 0 }; for (const sg of [1, -1]) for (const o of F.O[sg]) if (o.kind !== 'none' && u + w / 2 > o.a - 0.1 && u - w / 2 < o.b + 0.1) hit[sg] = Math.max(hit[sg], o.top + 0.22);
  for (const sg of [1, -1]) for (let i = 0; i < prof.length - 1; i++) {
    const a = prof[i], b = prof[i + 1]; if (b.y <= Math.max(y0, hit[sg]) + 0.01 && hit[sg] + y0 > 0) continue; const p = (r, e, v) => P(u + v, sg * (r.q + r.nq * e), r.y + r.ny * e), nn = (r) => N(0, sg * r.nq, r.ny), bv = Math.min(0.025, w * 0.2), W = w / 2, f = (q, n) => { if (sg < 0) { q.reverse(); if (Array.isArray(n[0])) n.reverse(); } this.quad(mat, ...q, col, null, n); };
    f([p(a, d, -W + bv), p(a, d, W - bv), p(b, d, W - bv), p(b, d, -W + bv)], [nn(a), nn(a), nn(b), nn(b)]);
    f([p(a, d, W - bv), p(a, d - bv, W), p(b, d - bv, W), p(b, d, W - bv)], N(0.7, sg * a.nq * 0.7, a.ny * 0.7)); f([p(a, d - bv, -W), p(a, d, -W + bv), p(b, d, -W + bv), p(b, d - bv, -W)], N(-0.7, sg * a.nq * 0.7, a.ny * 0.7));
    f([p(a, d - bv, W), p(a, -0.03, W), p(b, -0.03, W), p(b, d - bv, W)], N(1, 0, 0)); f([p(a, -0.03, -W), p(a, d - bv, -W), p(b, d - bv, -W), p(b, -0.03, -W)], N(-1, 0, 0));
    if (glow && a.y >= 0.3) { const c = rgb(glow).map((v) => v * k), q = [p(a, d + 0.004, -0.024), p(a, d + 0.004, 0.024), p(b, d + 0.004, 0.024), p(b, d + 0.004, -0.024)]; if (sg < 0) q.reverse(); this.quad(em ? 'glowE' : 'glow', ...q, c, null, nn(a)); }
  }
  if (glow) { const c = prof[prof.length - 1], m = prof[Math.max(1, Math.floor(prof.length * 0.62))]; F.lamp(u, 0, c.y - d - 0.1, I, glow, { dir: [0, 0, -1], across: F.B * 0.6 }); for (const sg of [1, -1]) F.lamp(u, sg * (m.q + m.nq * (d + 0.1)), m.y + m.ny * (d + 0.1), I * 0.7, glow, { dir: [0, sg * m.nq, m.ny] }); }
};

/** Light ledge along a long wall: a shelf with a lip; what glows behind it washes the vault. */
KIT.ledge = function ledge(F, sg, { y = 1.9, depth = 0.16, hgt = 0.11, col = '#c3c8cb', glow = '#ffe6c4', I = 1.5, every = 1.7, k = 1.9, em = false, rail = false } = {}) {
  const q0 = F.qAt(y - hgt), at = (e) => sg * (q0 - e); for (const [a, b] of F.free(sg, y, 0.2)) {
    F.box('paint', a, at(-0.05), y - hgt, b, at(depth), y - 0.03, { col, bev: 0.02, step: 1.2 }); F.box('paint', a, at(depth), y - hgt + 0.02, b, at(depth - 0.025), y + 0.035, { col, bev: 0.008, step: 1.2 }); F.glow(a + 0.04, at(depth - 0.045), y - 0.03, b - 0.04, at(depth - 0.10), y - 0.012, glow, { k, em });
    if (rail) F.tube('paint', [[a + 0.1, at(depth + 0.05), y - 0.22], [b - 0.1, at(depth + 0.05), y - 0.22]], 0.017, { col: '#27507e', seg: 8 }); const n = Math.max(1, Math.round((b - a) / every)); for (let i = 0; i < n; i++) F.lamp(a + (b - a) * (i + 0.5) / n, at(depth * 0.55), y + 0.10, I, glow, { dir: [0, -sg * 0.35, 0.94], along: (b - a) / n * 0.8, r: 9, em });
  }
};

// ------------------------------------------------------------ level ceilings
KIT._flat = function _flat(d, S, F, R) {
  const C = S.sec, { L, B, h } = F, bd = C.border ?? 0.55, mat = C.ceilMat || 'paint', col = C.ceilCol || '#d3d6d7', down = (u0, q0, u1, q1, y, m, c, st = 1) => { const p = F.P(u0, q0, y), r = F.P(u1, q1, y), x0 = Math.min(p[0], r[0]), x1 = Math.max(p[0], r[0]), z0 = Math.min(p[2], r[2]), z1 = Math.max(p[2], r[2]); this.face(m, [x0, p[1], z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], { col: c, step: st }); };
  const drop = C.cove ? 0 : C.drop ?? 0.16, yb = h - drop; // border
  for (const [a, b, c, e] of [[0, -B, L, -B + bd], [0, B - bd, L, B], [0, -B + bd, bd, B - bd], [L - bd, -B + bd, L, B - bd]]) down(a, b, c, e, yb, mat, col);
  if (drop > 0) { const c = C.lipCol || '#aeb4b8'; for (const sg of [1, -1]) F.box('paint', bd - 0.02, sg * (B - bd), yb - 0.015, L - bd + 0.02, sg * (B - bd + 0.03), h + 0.02, { col: c, bev: 0.006, step: 1.2 }); for (const u of [bd, L - bd]) F.box('paint', u - 0.015, -B + bd, yb - 0.015, u + 0.015, B - bd, h + 0.02, { col: c, bev: 0.006, step: 1.2 }); }
  if (C.lumi) {       // a field of light panels in a thin grid; some are dead
    const nu = Math.max(1, Math.round((L - 2 * bd) / (C.cell || 1.2))), nq = Math.max(1, Math.round((2 * B - 2 * bd) / (C.cell || 1.2))), du = (L - 2 * bd) / nu, dq = (2 * B - 2 * bd) / nq, c = C.lumi, on = C.on || (() => true); for (let i = 0; i < nu; i++) for (let j = 0; j < nq; j++) { const u = bd + i * du, q = -B + bd + j * dq, st = on(i, j, nu, nq); if (st === null) { down(u, q, u + du, q + dq, h, mat, col); continue; } const lit = st && R() > (C.dead ?? 0.08), kk = lit ? (C.k || 1.15) * (0.94 + R() * 0.1) : 0.10; F.glow(u + 0.025, q + 0.025, h - 0.012, u + du - 0.025, q + dq - 0.025, h, lit ? c : '#a9adb0', { k: kk }); if (lit) F.lamp(u + du / 2, q + dq / 2, h - 0.06, (C.I || 1.0), c, { dir: [0, 0, -1], along: du * 0.7, r: 9 }); }
    for (let i = 0; i <= nu; i++) F.box('paint', bd + i * du - 0.026, -B + bd, h - 0.03, bd + i * du + 0.026, B - bd, h + 0.01, { col: C.gridCol || '#e3e5e5', bev: 0, step: 1.4 }); for (let j = 0; j <= nq; j++) F.box('paint', bd, -B + bd + j * dq - 0.026, h - 0.03, L - bd, -B + bd + j * dq + 0.026, h + 0.01, { col: C.gridCol || '#e3e5e5', bev: 0, step: 1.4 });
  } else { down(bd, -B + bd, L - bd, B - bd, h, C.fieldMat || mat, C.fieldCol || col); if (C.hid) { const g = C.hid, k = g.k || 1.9, n = Math.max(1, Math.round((L - 2 * bd) / 2)), m = Math.max(1, Math.round((2 * B - 2 * bd) / 2)); for (const sg of [1, -1]) { F.glow(bd + 0.05, sg * (B - bd - 0.02), yb + 0.02, L - bd - 0.05, sg * (B - bd - 0.055), yb + 0.05, g.col, { k }); for (let i = 0; i < n; i++) F.lamp(bd + (L - 2 * bd) * (i + 0.5) / n, sg * (B - bd - 0.12), yb + 0.03, g.I || 1.2, g.col, { dir: [0, -sg * 0.75, -0.2], along: (L - 2 * bd) / n * 0.8, r: 9 }); } for (const [u, s] of [[bd, 1], [L - bd, -1]]) { F.glow(u + s * 0.02, -B + bd + 0.05, yb + 0.02, u + s * 0.055, B - bd - 0.05, yb + 0.05, g.col, { k }); for (let i = 0; i < m; i++) F.lamp(u + s * 0.12, -B + bd + (2 * B - 2 * bd) * (i + 0.5) / m, yb + 0.03, g.I || 1.2, g.col, { dir: [s * 0.75, 0, -0.2], across: (2 * B - 2 * bd) / m * 0.8, r: 9 }); } } }
};

/** Suspended ceiling: sec.tiles { y, cell, st(i, j, nu, nq) → 'p' plain | 'l' lamp | 'd' dead lamp | 'g' gone, I, k, col }. Through the gaps: deck, pipes, cable ladder. */
KIT._hung = function _hung(d, S, F, R) {
  const C = S.sec, T = C.tiles, { L, B, h, P } = F, y = T.y ?? h - 0.4, nu = Math.max(1, Math.round(L / (T.cell || 1.2))), nq = Math.max(1, Math.round(2 * B / (T.cell || 1.2))), du = L / nu, dq = 2 * B / nq, down = (u0, q0, u1, q1, yy, m, c, st = 1.4) => { const p = P(u0, q0, yy), r = P(u1, q1, yy), x0 = Math.min(p[0], r[0]), x1 = Math.max(p[0], r[0]), z0 = Math.min(p[2], r[2]), z1 = Math.max(p[2], r[2]); this.face(m, [x0, p[1], z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], { col: c, step: st }); }; let gone = 0;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nq; j++) { const st = T.st ? T.st(i, j, nu, nq) : 'p', u0 = i * du + 0.012, u1 = (i + 1) * du - 0.012, q0 = -B + j * dq + 0.012, q1 = -B + (j + 1) * dq - 0.012; if (st === 'g') { gone++; continue; } const sag = R() < 0.06 ? -0.012 : 0; if (st === 'p') { const k = (0.94 + R() * 0.08) * ((T.mat || 'perf') === 'perf' ? 1.72 : 1), c = rgb(T.tile || '#dfe2e0').map((v) => Math.min(1.95, v * k)); down(u0, q0, u1, q1, y + 0.008 + sag, T.mat || 'perf', c, 1.4); continue; } const e = 0.05; down(u0, q0, u1, q0 + e, y + 0.004, 'paint', '#e6e8e6'); down(u0, q1 - e, u1, q1, y + 0.004, 'paint', '#e6e8e6'); down(u0, q0 + e, u0 + e, q1 - e, y + 0.004, 'paint', '#e6e8e6'); down(u1 - e, q0 + e, u1, q1 - e, y + 0.004, 'paint', '#e6e8e6'); F.glow(u0 + e, q0 + e, y + 0.004, u1 - e, q1 - e, y + 0.016, st === 'l' ? T.col || '#f3f7ff' : '#9da1a3', { k: st === 'l' ? T.k || 1.7 : 0.10 }); if (st === 'l') F.lamp((u0 + u1) / 2, (q0 + q1) / 2, y - 0.05, T.I || 3, T.col || '#f3f7ff', { dir: [0, 0, -1], along: du * 0.7 }); }
  for (let i = 0; i <= nu; i++) F.box('paint', i * du - 0.013, -B, y - 0.002, i * du + 0.013, B, y + 0.03, { col: '#cdd1cf', bev: 0, step: 1.6 }); for (let j = 0; j <= nq; j++) F.box('paint', 0, -B + j * dq - 0.013, y - 0.002, L, -B + j * dq + 0.013, y + 0.03, { col: '#cdd1cf', bev: 0, step: 1.6 });
  if (!gone) return; down(0, -B, L, B, h, 'deck', '#4a5054', 2.4); for (const [q, r, c] of [[-B * 0.62, 0.10, '#8b949a'], [-B * 0.30, 0.03, '#c3a24a'], [-B * 0.18, 0.03, '#7d9fb8'], [B * 0.55, 0.045, '#c8601c']]) F.tube('paint', [[0.02, q, h - 0.03 - r], [L - 0.02, q, h - 0.03 - r]], r, { col: c, seg: r > 0.05 ? 12 : 8 }); for (const q of [B * 0.12, B * 0.36]) F.box('steel', 0.02, q - 0.012, h - 0.17, L - 0.02, q + 0.012, h - 0.10, { col: '#7d8389', bev: 0, step: 2 }); for (let u = 0.3; u < L; u += 0.45) F.box('steel', u - 0.012, B * 0.12, h - 0.17, u + 0.012, B * 0.36, h - 0.15, { col: '#7d8389', bev: 0 }); ['#1d2023', '#2b5a8a', '#c8601c', '#1d2023', '#33383d'].forEach((c, k) => F.tube('dark', [[0.02, B * 0.15 + k * 0.035, h - 0.135], [L - 0.02, B * 0.15 + k * 0.035, h - 0.135]], 0.013, { col: c, seg: 5, caps: false }));
};

// ------------------------------------------------------------ open roof: deck, purlins, trusses
KIT._truss = function _truss(d, S, F, R) {
  const C = S.sec, { L, B, h, P } = F, col = C.deckCol || [1.02, 1.05, 1.08], st = C.steel || '#6b737b', n = Math.max(1, Math.round(L / (C.every || 3.2))), dp = C.depth || 0.48, p = P(0, -B, h), r = P(L, B, h), x0 = Math.min(p[0], r[0]), x1 = Math.max(p[0], r[0]), z0 = Math.min(p[2], r[2]), z1 = Math.max(p[2], r[2]); void R;
  if (d.ceiling !== false) this.face('deck', [x0, p[1], z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], { col, step: S.step || 1 });
  for (let i = 0; i <= n; i++) { const u = i === 0 ? 0.10 : i === n ? L - 0.10 : L * i / n, m = Math.max(3, Math.round(2 * B / 1.1)); F.box('paint', u - 0.05, -B, h - 0.10, u + 0.05, B, h - 0.012, { col: st, bev: 0.008, step: 1.4 }); if (i === 0 || i === n) continue; F.box('paint', u - 0.045, -B, h - dp, u + 0.045, B, h - dp + 0.075, { col: st, bev: 0.008, step: 1.4 });
    for (let k = 0; k < m; k++) { const a = -B + 2 * B * k / m, b = -B + 2 * B * (k + 1) / m, c = (a + b) / 2; F.bar('paint', [u, a, h - dp + 0.05], [u, c, h - 0.08], 0.036, st); F.bar('paint', [u, c, h - 0.08], [u, b, h - dp + 0.05], 0.036, st); }
    for (const s of [-1, 1]) { F.box('steel', u - 0.09, s * B, h - dp - 0.06, u + 0.09, s * (B - 0.035), h - 0.02, { col: '#8a9095', bev: 0.006 }); } }
  const np = Math.max(2, Math.round(2 * B / 1.9)); for (let j = 1; j < np; j++) { const q = -B + 2 * B * j / np; F.box('paint', 0, q - 0.03, h - 0.055, L, q + 0.03, h - 0.008, { col: st, bev: 0, step: 1.6 }); }
};

// ------------------------------------------------------------ pieces that go with the sections
/** Hanging bar light. a, b: ends in room coordinates [u, q]; y: underside. */
KIT.barLight = function barLight(F, a, b, y, { I = 2.4, col = '#f3f6ff', k = 2.4, on = true, body = '#3f454b', w = 0.10, drop = 0.5 } = {}) {
  const A = F.P(a[0], a[1], y), D = F.P(b[0], b[1], y), dx = D[0] - A[0], dz = D[2] - A[2], l = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx); this.at((A[0] + D[0]) / 2, A[1], (A[2] + D[2]) / 2, yaw, () => { this.box('paint', -l / 2, 0.012, -w / 2, l / 2, 0.075, w / 2, { col: body, bev: 0.012, step: 1.4 }); this.glow(-l / 2 + 0.04, 0, -w / 2 + 0.015, l / 2 - 0.04, 0.013, w / 2 - 0.015, on ? col : '#8f9499', { k: on ? k : 0.12 }); for (const s of [-0.38, 0.38]) this.tube('steel', [[s * l, 0.07, 0], [s * l, drop, 0]], 0.005, { col: '#7d8389', seg: 5, caps: false }); if (on) { const m = Math.max(1, Math.round(l / 2.2)); for (let i = 0; i < m; i++) { const u = -l / 2 + l * (i + 0.5) / m, len = Math.abs(dx) > Math.abs(dz) ? [l / m * 0.8, 0] : [0, l / m * 0.8]; this.lamp(u, -0.04, 0, I, col, { dir: [0, -1, 0], len }); if (drop > 0.2) this.lamp(u, 0.10, 0, I * 0.30, col, { dir: [0, 1, 0], len, r: 5 }); } } });
};
/** Pendant: a shade on a cord over a table. */
KIT.pendant = function pendant(x, y, z, { r = 0.24, I = 2.6, col = '#ffd9a8', shade = '#2c3136', drop = 1.0, on = true, k = 2.6 } = {}) {
  this.tube('dark', [[x, y + 0.2, z], [x, y + drop, z]], 0.006, { col: '#1b1e21', seg: 5, caps: false }); this.lathe('paint', [[r, 0], [r * 0.98, 0.03], [r * 0.66, 0.15], [0.05, 0.2], [0.03, 0.24], [0, 0.24]], x, y, z, { seg: 28, col: shade, crease: 0.9 }); this.lathe('paint', [[r * 0.965, 0.004], [r * 0.64, 0.135], [0.05, 0.18]], x, y, z, { seg: 28, col: '#eae6dc', flip: true, crease: 1.2 }); this.sphere(on ? 'glow' : 'paint', x, y + 0.085, z, 0.055, { seg: 12, rings: 8, col: on ? rgb(col).map((v) => v * k * 1.6) : [0.6, 0.6, 0.58] }); if (on) this.lamp(x, y + 0.03, z, I, col, { dir: [0, -1, 0], r: 6 });
};
/** Industrial high-bay lamp under a roof. */
KIT.highbay = function highbay(x, y, z, { I = 6, col = '#fff0da', drop = 0.5, on = true } = {}) {
  this.tube('steel', [[x, y + 0.34, z], [x, y + 0.34 + drop, z]], 0.01, { col: '#7d8389', seg: 6, caps: false }); this.cyl('paint', x, y + 0.2, z, 0.09, 0.15, { col: '#4a5057', seg: 14 }); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; this.box('paint', x + Math.cos(a) * 0.09 - 0.012, y + 0.2, z + Math.sin(a) * 0.09 - 0.012, x + Math.cos(a) * 0.09 + 0.012, y + 0.33, z + Math.sin(a) * 0.09 + 0.012, { col: '#3b4046', bev: 0 }); } this.lathe('steel', [[0.24, 0], [0.235, 0.02], [0.17, 0.16], [0.10, 0.22]], x, y, z, { seg: 24, col: '#b9bec2', crease: 1 }); this.lathe('steel', [[0.23, 0.003], [0.16, 0.15], [0.09, 0.21]], x, y, z, { seg: 24, col: '#e4e6e6', flip: true, crease: 1 }); this.cyl(on ? 'glow' : 'paint', x, y + 0.055, z, 0.13, 0.02, { col: on ? rgb(col).map((v) => v * 3) : [0.55, 0.55, 0.53], seg: 20, bev: 0 }); if (on) this.lamp(x, y - 0.03, z, I, col, { dir: [0, -1, 0], r: 11 });
};
/** Round duct with spiral seams, flanges and hangers. pts: world points (horizontal runs). */
KIT.duct = function duct(pts, r, { col = '#a9afb3', hang = 0.35, every = 1.2, out = [] } = {}) {
  this.tube('steel', pts, r, { col, seg: 20 }); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / every)); for (let k = 0; k <= n; k++) { const t = k / n, p = [0, 1, 2].map((q) => lerp(a[q], b[q], t)), e = [0, 1, 2].map((q) => (b[q] - a[q]) / l * 0.018), o = [0, 1, 2].map((q) => p[q] - e[q]), f = [0, 1, 2].map((q) => p[q] + e[q]); this.tube('steel', [o, f], r + 0.018, { col: '#8a9095', seg: 20, caps: true }); if (k % 2 === 1 && Math.abs(b[1] - a[1]) < 0.05) this.bar('steel', [p[0], p[1] + r, p[2]], [p[0], p[1] + r + hang, p[2]], 0.012, '#6b7076'); } }
  if (typeof out === 'number') { const n = out, [a, b] = pts, along = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]) ? 1 : 0; out = Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), 0.5, along]; }); }
  for (const [x, y, z, w = 0.5, dx = 1] of out) { const sx = dx ? w / 2 : 0.13, sz = dx ? 0.13 : w / 2; this.box('paint', x - sx, y - r - 0.05, z - sz, x + sx, y - r + 0.05, z + sz, { col: '#8b9197', bev: 0.008 }); for (let k = -2; k <= 2; k++) this.box('dark', x + (dx ? -sx + 0.03 : k * 0.045 - 0.012), y - r - 0.054, z + (dx ? k * 0.045 - 0.012 : -sz + 0.03), x + (dx ? sx - 0.03 : k * 0.045 + 0.012), y - r - 0.048, z + (dx ? k * 0.045 + 0.012 : sz - 0.03), { col: '#15181a', bev: 0 }); }
};
/** Rail with sockets at working height: real relief where the old walls had a picture. */
KIT.service = function service(F, sg, a, b, { y = 1.10, col = '#aeb4b8', seed = 1, skip = 0 } = {}) {
  const g = mulberry32(seed * 97 + 5), q = F.qAt(y), at = (e) => sg * (q - e); F.box('paint', a, at(-0.02), y - 0.055, b, at(0.035), y + 0.055, { col, bev: 0.012, step: 1.2 }); F.box('dark', a + 0.02, at(0.035), y - 0.018, b - 0.02, at(0.0365), y + 0.018, { col: '#22262a', bev: 0, step: 1.2 });
  for (let u = a + 0.25 + g() * 0.3; u < b - 0.25; u += 0.55 + g() * 0.9) { const t = g(); if (t < skip) continue; if (t < 0.42) { F.box('paint', u - 0.06, at(0.035), y - 0.045, u + 0.06, at(0.06), y + 0.045, { col: '#e3e5e5', bev: 0.008 }); F.box('dark', u - 0.035, at(0.06), y - 0.02, u - 0.008, at(0.0615), y + 0.02, { col: '#15181a', bev: 0 }); F.box('dark', u + 0.008, at(0.06), y - 0.02, u + 0.035, at(0.0615), y + 0.02, { col: '#15181a', bev: 0 }); } else if (t < 0.62) { F.box('steel', u - 0.03, at(0.035), y - 0.03, u + 0.03, at(0.075), y + 0.03, { col: '#c9a14a', bev: 0.01 }); } else if (t < 0.8) { F.box('paint', u - 0.10, at(0.035), y - 0.04, u + 0.10, at(0.052), y + 0.04, { col: ['#c8601c', '#27507e', '#a8322a'][Math.floor(g() * 3)], bev: 0.006 }); } else { F.tube('paint', [[u - 0.12, at(0.035), y - 0.0], [u - 0.12, at(0.085), y], [u + 0.12, at(0.085), y], [u + 0.12, at(0.035), y]], 0.011, { col: '#27507e', seg: 7 }); } }
};
