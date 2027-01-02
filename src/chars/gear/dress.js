// The gear models put on one person: pure functions on plain arrays (runs in fit.worker.js; no page, no three.js).
// The steps are those of tools/gear/wear.js: cut long triangles, lay the piece on what is below it, leave out what is covered, turn the normals, weigh.
import { place, off, refine, NAPE } from './fit.js';
import { weigh } from './weigh.js';
/** bare: { p, I, si, sw } the clothes at rest. pieces: [{ id, p, n, uv, I }]. most: longest side of a triangle of a bent model (metres). */
export function dress(bare, pieces, most = 0.011) {
  const gear = pieces.map((q) => q.id), below = [{ P: bare.p, I: bare.I, si: bare.si, sw: bare.sw }], out = [], depth = [[], [], []]; let back = -0.15, caps = null;
  for (const q of pieces) {
    const id = q.id, hm = id.startsWith('hm_'), m = !hm || NAPE[id] ? finer(q, hm ? Math.max(0.014, most) : most, hm ? -9 : undefined) : { p: q.p.slice(), n: q.n.slice(), uv: q.uv.slice(), I: q.I };
    const P = m.p, before = P.slice(), part = place(id, P, m.I, below, gear), I = m.I.filter((_, i) => !off(id, part[m.I[i - (i % 3)]], gear));
    if (!same(before, P)) bend(m.I, before, P, m.n);
    if (part.tier) caps = { P, part: [...part], tier: part.tier };
    if (id.startsWith('bp_')) { let z = -9; for (let i = 0; i < part.length; i++) if (part[i] === 'sack' && Math.abs(P[i * 3]) < 0.1 && P[i * 3 + 1] > 1.05 && P[i * 3 + 1] < 1.35) z = Math.max(z, P[i * 3 + 2]); if (z > -0.3) back = z; }
    const w = weigh(id, P, m.I, bare, part); if (!hm) below.push({ P, I: m.I, ...w, only: (v) => part[v] !== 'cap' && part[v] !== 'collar' && part[v] !== 'eave' });
    out.push({ id, p: P, n: m.n, uv: m.uv, I, si: w.si, sw: w.sw });
  }
  // how thick it is where the stock, the free hand and the forearms come (tools/gear/wear.js)
  for (const { P } of below) for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < -0.085 && x > -0.14 && y > 1.34 && y < 1.41 && z > 0.03) depth[0].push(z); if (Math.abs(x) < 0.12 && y > 1.15 && y < 1.36 && z > 0) depth[1].push(z); if (Math.abs(x) < 0.15 && y > 0.98 && y <= 1.15 && z > 0) depth[2].push(z); }
  const at = (v, k) => v.sort((a, b) => a - b)[Math.floor(v.length * k)] || 0;
  return { pieces: out, back, caps, depth: [at(depth[0], 0.85), at(depth[1], 0.97), at(depth[2], 0.97)] };
}
/** The model with its long triangles cut (refine in fit.js). */
function finer(q, ...o) {
  const { pairs, I } = refine(q.p, q.I, ...o), n0 = q.p.length / 3, n = n0 + pairs.length / 2, M = { I };
  for (const [k, s] of [['p', 3], ['n', 3], ['uv', 2]]) { const a = q[k], A = new Float32Array(n * s); A.set(a); for (let i = n0; i < n; i++) { const u = pairs[(i - n0) * 2], v = pairs[(i - n0) * 2 + 1]; for (let e = 0; e < s; e++) A[i * s + e] = (A[u * s + e] + A[v * s + e]) / 2; } M[k] = A; }
  return M;
}
const same = (a, b) => { const d = b[1] - a[1]; for (let i = 0; i < a.length; i++) if (Math.abs(b[i] - a[i] - (i % 3 === 1 ? d : 0)) > 1e-6) return false; return true; };
/** Normals of the drawn shape: turned by as much as the face around the corner turned (N is changed). */
function bend(I, A, C, N) {
  const n = A.length / 3, fa = new Float32Array(n * 3), fc = new Float32Array(n * 3), key = new Map(), id = new Uint32Array(n);
  for (let i = 0; i < n; i++) { const k = `${Math.round(A[i * 3] * 1e5)},${Math.round(A[i * 3 + 1] * 1e5)},${Math.round(A[i * 3 + 2] * 1e5)},${Math.round(N[i * 3] * 20)},${Math.round(N[i * 3 + 1] * 20)},${Math.round(N[i * 3 + 2] * 20)}`; let q = key.get(k); if (q === undefined) key.set(k, (q = i)); id[i] = q; }
  const face = (P, F, a, b, c) => { const x1 = P[b * 3] - P[a * 3], y1 = P[b * 3 + 1] - P[a * 3 + 1], z1 = P[b * 3 + 2] - P[a * 3 + 2], x2 = P[c * 3] - P[a * 3], y2 = P[c * 3 + 1] - P[a * 3 + 1], z2 = P[c * 3 + 2] - P[a * 3 + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const v of [id[a], id[b], id[c]]) { F[v * 3] += x; F[v * 3 + 1] += y; F[v * 3 + 2] += z; } };
  for (let t = 0; t < I.length; t += 3) { face(A, fa, I[t], I[t + 1], I[t + 2]); face(C, fc, I[t], I[t + 1], I[t + 2]); }
  for (let i = 0; i < n; i++) {
    const k = id[i] * 3, la = Math.hypot(fa[k], fa[k + 1], fa[k + 2]), lc = Math.hypot(fc[k], fc[k + 1], fc[k + 2]); if (!la || !lc) continue;
    const ux = fa[k] / la, uy = fa[k + 1] / la, uz = fa[k + 2] / la, vx = fc[k] / lc, vy = fc[k + 1] / lc, vz = fc[k + 2] / lc, c = ux * vx + uy * vy + uz * vz; if (c < -0.999) continue;
    const ax = uy * vz - uz * vy, ay = uz * vx - ux * vz, az = ux * vy - uy * vx, x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], d = (ax * x + ay * y + az * z) / (1 + c);   // Rodrigues: the turn that takes u to v
    N[i * 3] = x * c + ay * z - az * y + ax * d; N[i * 3 + 1] = y * c + az * x - ax * z + ay * d; N[i * 3 + 2] = z * c + ax * y - ay * x + az * d;
  }
}
