// Indexed triangle soup with the attributes of a character part, and the operations the build needs on it.
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
await MeshoptSimplifier.ready;
export class Part {
  constructor() { this.p = []; this.n = []; this.u = []; this.si = []; this.sw = []; this.z = []; this.i = []; }
  get V() { return this.p.length / 3; } get T() { return this.i.length / 3; }
  vert(p, n, u, si, sw, z = 0) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u[0], u[1]); this.si.push(si[0], si[1] || 0, si[2] || 0, si[3] || 0); this.sw.push(sw[0], sw[1] || 0, sw[2] || 0, sw[3] || 0); this.z.push(z); return this.V - 1; }
  add(o, zone = null) { const b = this.V; for (const k of ['p', 'n', 'u', 'si', 'sw']) for (const v of o[k]) this[k].push(v); for (const v of o.z) this.z.push(zone ?? v); for (const v of o.i) this.i.push(b + v); return this; }
  /** Keep the triangles for which keep(a, b, c) (vertex indices) is true, drop unused vertices. */
  filter(keep) { const o = new Part(), m = new Map(), g = (v) => { let q = m.get(v); if (q === undefined) { q = o.vert(this.p.slice(v * 3, v * 3 + 3), this.n.slice(v * 3, v * 3 + 3), this.u.slice(v * 2, v * 2 + 2), this.si.slice(v * 4, v * 4 + 4), this.sw.slice(v * 4, v * 4 + 4), this.z[v]); m.set(v, q); } return q; }; for (let t = 0; t < this.i.length; t += 3) { const [a, b, c] = [this.i[t], this.i[t + 1], this.i[t + 2]]; if (keep(a, b, c)) o.i.push(g(a), g(b), g(c)); } return o; }
  /** Both windings (hair cards, cloth edges). */
  doubleSided() { const b = this.V, n = this.i.length; for (let v = 0; v < b; v++) this.vert(this.p.slice(v * 3, v * 3 + 3), this.n.slice(v * 3, v * 3 + 3).map((q) => -q), this.u.slice(v * 2, v * 2 + 2), this.si.slice(v * 4, v * 4 + 4), this.sw.slice(v * 4, v * 4 + 4), this.z[v]); for (let t = 0; t < n; t += 3) this.i.push(b + this.i[t], b + this.i[t + 2], b + this.i[t + 1]); return this; }
  /** Rounder: every edge for which sel(x, y, z of its middle, length, cosine between the directions of its ends) is true gets one more corner, which lies on the curve that the normals of its ends describe (PN triangles). Edges are looked at by place, so neighbours always agree and no gaps open. */
  round(sel = () => true) {
    const { p, n } = this, key = (v) => `${Math.round(p[v * 3] * 2e4)},${Math.round(p[v * 3 + 1] * 2e4)},${Math.round(p[v * 3 + 2] * 2e4)}`, K = Array.from({ length: this.V }, (_, v) => key(v)), N = new Map();
    for (let v = 0; v < this.V; v++) { const q = N.get(K[v]) || [0, 0, 0, 0]; for (let k = 0; k < 3; k++) q[k] += n[v * 3 + k]; q[3]++; N.set(K[v], q); } for (const q of N.values()) { const l = Math.hypot(q[0], q[1], q[2]), hard = l < q[3] * 0.80; for (let k = 0; k < 3; k++) q[k] = hard || !l ? 0 : q[k] / l; }   // a hard edge stays where it is
    const M = new Map(), mid = (a, b) => { const x = (p[a * 3] + p[b * 3]) / 2, y = (p[a * 3 + 1] + p[b * 3 + 1]) / 2, z = (p[a * 3 + 2] + p[b * 3 + 2]) / 2; const na = N.get(K[a]), nb = N.get(K[b]); if (!sel(x, y, z, Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]), na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2])) return -1; const k = a < b ? a * 1e6 + b : b * 1e6 + a; let r = M.get(k); if (r !== undefined) return r;
      const A = N.get(K[a]), B = N.get(K[b]), d = [0, 1, 2].map((c) => p[b * 3 + c] - p[a * 3 + c]), wa = d[0] * A[0] + d[1] * A[1] + d[2] * A[2], wb = -(d[0] * B[0] + d[1] * B[1] + d[2] * B[2]), l = Math.hypot(...d), lim = 0.16 * l; let o = [0, 1, 2].map((c) => -(wa * A[c] + wb * B[c]) / 8); const h = Math.hypot(...o); if (h > lim) o = o.map((v) => v * lim / h);
      const nn = [0, 1, 2].map((c) => n[a * 3 + c] + n[b * 3 + c]), nl = Math.hypot(...nn) || 1, W = new Map(); for (const v of [a, b]) for (let c = 0; c < 4; c++) { const w = this.sw[v * 4 + c]; if (w) W.set(this.si[v * 4 + c], (W.get(this.si[v * 4 + c]) || 0) + w / 2); } const E = [...W].sort((s, t) => t[1] - s[1]).slice(0, 4), s = E.reduce((c, e) => c + e[1], 0);
      r = this.vert([x + o[0], y + o[1], z + o[2]], nn.map((v) => v / nl), [(this.u[a * 2] + this.u[b * 2]) / 2, (this.u[a * 2 + 1] + this.u[b * 2 + 1]) / 2], E.map((e) => e[0]), E.map((e) => e[1] / s), this.z[a]); M.set(k, r); return r; };
    const I = this.i, out = []; for (let t = 0; t < I.length; t += 3) { let [a, b, c] = [I[t], I[t + 1], I[t + 2]], [x, y, z] = [mid(a, b), mid(b, c), mid(c, a)]; const m = (x >= 0) + (y >= 0) + (z >= 0); if (!m) { out.push(a, b, c); continue; } if (m === 3) { out.push(a, x, z, x, b, y, z, y, c, x, y, z); continue; } while (m === 1 ? x < 0 : z >= 0) { [a, b, c] = [b, c, a]; [x, y, z] = [y, z, x]; } if (m === 1) out.push(a, x, c, x, b, c); else out.push(x, b, y, a, x, y, a, y, c); }
    this.i = out; return this;
  }
  inflate(d) { for (let k = 0; k < this.p.length; k++) this.p[k] += this.n[k] * d; return this; }
  bounds() { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let k = 0; k < this.p.length; k++) { lo[k % 3] = Math.min(lo[k % 3], this.p[k]); hi[k % 3] = Math.max(hi[k % 3], this.p[k]); } return { lo, hi }; }
  /** Fewer triangles: keeps silhouettes, uv islands and skin weights. */
  simplify(ratio, err = 0.02, lock = null, rough = false) {
    const V = this.V, P = new Float32Array(this.p), A = new Float32Array(V * 9); for (let v = 0; v < V; v++) { A.set([this.n[v * 3], this.n[v * 3 + 1], this.n[v * 3 + 2], this.u[v * 2], this.u[v * 2 + 1]], v * 9); for (let k = 0; k < 4; k++) A[v * 9 + 5 + k] = this.sw[v * 4 + k] * (1 + this.si[v * 4 + k] * 0.01); }
    const target = Math.max(3, Math.floor(this.i.length * ratio / 3) * 3), [idx] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(this.i), P, 3, A, 9, rough ? [0.08, 0.08, 0.08, 0.35, 0.35, 0, 0, 0, 0] : [0.5, 0.5, 0.5, 0.8, 0.8, 0.15, 0.15, 0.15, 0.15], lock, target, err, rough ? ['Prune', 'Permissive'] : ['Prune']);
    const o = new Part(), m = new Map(); for (const v of idx) { let q = m.get(v); if (q === undefined) { q = o.vert(this.p.slice(v * 3, v * 3 + 3), this.n.slice(v * 3, v * 3 + 3), this.u.slice(v * 2, v * 2 + 2), this.si.slice(v * 4, v * 4 + 4), this.sw.slice(v * 4, v * 4 + 4), this.z[v]); m.set(v, q); } o.i.push(q); } return smooth(this, o);
  }
}
/** A corner of a coarse shape stands for a whole patch of the fine one: it gets the mean direction of that patch. With the direction of a single fold every big triangle would catch the light in its own way and look like bent metal. */
function smooth(g, o) {
  if (o.V > g.V * 0.8 || !o.V) return o; const p = g.p, n = g.n, q = o.p, N = o.n, S = new Float64Array(o.V * 3), c = 0.03, K = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512, G = new Map(), F = (v) => Math.floor(v / c);
  for (let v = 0; v < o.V; v++) { const k = K(F(q[v * 3]), F(q[v * 3 + 1]), F(q[v * 3 + 2])), L = G.get(k); if (L) L.push(v); else G.set(k, [v]); }
  for (let v = 0; v < g.V; v++) { const x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2], a = n[v * 3], b = n[v * 3 + 1], d = n[v * 3 + 2], X = F(x), Y = F(y), Z = F(z); let best = 1e9; const hit = []; for (let r = 1; r < 4 && best > 1e8; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) for (const e of G.get(K(X + i, Y + j, Z + k)) || []) { if (a * N[e * 3] + b * N[e * 3 + 1] + d * N[e * 3 + 2] < 0.25) continue; const D = (q[e * 3] - x) ** 2 + (q[e * 3 + 1] - y) ** 2 + (q[e * 3 + 2] - z) ** 2; if (D < best - 1e-10) { best = D; hit.length = 0; hit.push(e); } else if (D < best + 1e-10) hit.push(e); } for (const e of hit) { S[e * 3] += a; S[e * 3 + 1] += b; S[e * 3 + 2] += d; } }
  for (let v = 0; v < o.V; v++) { const l = Math.hypot(S[v * 3], S[v * 3 + 1], S[v * 3 + 2]); if (l > 1e-6) for (let k = 0; k < 3; k++) N[v * 3 + k] = S[v * 3 + k] / l; } return o;
}
/** Simplified cloth with two sides (hoods, capes, coat tails) shares vertices between them, simplified weapons between opposite faces: triangles that look away from their vertex normals get vertices of their own. */
export function facing(g) {
  const S = new Map(), bad = [], p = g.p, n = g.n; for (let t = 0; t < g.i.length; t += 3) { const I = [g.i[t], g.i[t + 1], g.i[t + 2]], [a, b, c] = I.map((v) => v * 3), u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), w = [0, 1, 2].map((k) => p[c + k] - p[a + k]), G = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; let d = 0; for (const v of [a, b, c]) for (let k = 0; k < 3; k++) d += G[k] * n[v + k]; if (d >= 0) continue; bad.push(t); for (const v of I) { const s = S.get(v) || [0, 0, 0, 0]; for (let k = 0; k < 3; k++) s[k] += G[k]; s[3] += Math.hypot(...G); S.set(v, s); } }
  if (!bad.length) return g; const o = new Part().add(g), m = new Map(); for (const t of bad) for (let k = 0; k < 3; k++) { const v = g.i[t + k]; let q = m.get(v); if (q === undefined) { const s = S.get(v), l = Math.hypot(s[0], s[1], s[2]); q = o.vert(p.slice(v * 3, v * 3 + 3), l > s[3] * 0.05 && l > 0 ? [s[0] / l, s[1] / l, s[2] / l] : [0, 1, 2].map((e) => -n[v * 3 + e]), g.u.slice(v * 2, v * 2 + 2), g.si.slice(v * 4, v * 4 + 4), g.sw.slice(v * 4, v * 4 + 4), g.z[v]); m.set(v, q); } o.i[t + k] = q; } return o;
}
/** Writes parts into one binary: pos u16x3, normal i8x3 + zone u8, uv u16x2, skin index u8x4, weight u8x4, index u16. */
export class Pack {
  constructor() { this.b = []; this.n = 0; }
  put(a) { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), o = this.n; this.b.push(Buffer.from(u)); this.n += u.length; const pad = (4 - this.n % 4) % 4; if (pad) { this.b.push(Buffer.alloc(pad)); this.n += pad; } return o; }
  part(g, lit = g.lit) {
    if (!lit) g = facing(g);   // lit: hair and grass, light goes through them
    const V = g.V; if (V > 65535) throw new Error('too many vertices'); const { lo, hi } = g.bounds(), sz = hi.map((v, k) => Math.max(1e-5, v - lo[k])), p = new Uint16Array(V * 3), n = new Int8Array(V * 4), u = new Uint16Array(V * 2), si = new Uint8Array(V * 4), sw = new Uint8Array(V * 4);
    for (let v = 0; v < V; v++) { for (let k = 0; k < 3; k++) { p[v * 3 + k] = Math.round((g.p[v * 3 + k] - lo[k]) / sz[k] * 65535); n[v * 4 + k] = Math.round(Math.max(-1, Math.min(1, g.n[v * 3 + k])) * 127); } n[v * 4 + 3] = g.z[v]; for (let k = 0; k < 2; k++) u[v * 2 + k] = Math.round(Math.max(0, Math.min(1, g.u[v * 2 + k])) * 65535); let s = 0, big = 0; for (let k = 0; k < 4; k++) { si[v * 4 + k] = g.si[v * 4 + k]; const w = Math.round(g.sw[v * 4 + k] * 255); sw[v * 4 + k] = w; s += w; if (sw[v * 4 + k] > sw[v * 4 + big]) big = k; } sw[v * 4 + big] += 255 - s; }
    return { v: V, i: g.i.length, lo: lo.map((x) => +x.toFixed(5)), sz: sz.map((x) => +x.toFixed(5)), o: [this.put(p), this.put(n), this.put(u), this.put(si), this.put(sw), this.put(new Uint16Array(g.i))] };
  }
  buffer() { return Buffer.concat(this.b); }
}
