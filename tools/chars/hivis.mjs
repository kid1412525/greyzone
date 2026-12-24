// High-visibility vest of the site guards. Cut from a smooth hull that is pulled over the clothes (and the armour), not laid on them point by point:
// the edges at the neck and at the arm holes stay clean lines. Every edge is bound with tape. Three levels are built directly, nothing is simplified.
import * as THREE from 'three'; import { Part } from './geo.mjs'; import { ID } from './skel.mjs';
const V3 = THREE.Vector3, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, O = (x = 0, y = 0, z = 0) => new V3(x, y, z);

/** Cloth pulled over a field of radii: get(i, j) on nx × ny points, cells under `bad` are holes and are closed from their rim. Returns a smooth sampler in grid units. */
export function taut(get, nx, ny, { bad, loop = false, n = 8, keep = 0.0012 }) {
  const N = nx * ny, R = new Float64Array(N), ok = new Uint8Array(N), id = (i, j) => (loop ? ((i % nx) + nx) % nx : clamp(i, 0, nx - 1)) + clamp(j, 0, ny - 1) * nx; let m = 0, c = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const r = get(i, j), k = i + j * nx; if (r > bad) { R[k] = r; ok[k] = 1; m += r; c++; } } m /= c || 1; for (let k = 0; k < N; k++) if (!ok[k]) R[k] = m;
  for (let q = 0; q < 500; q++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = i + j * nx; if (!ok[k]) R[k] = (R[id(i - 1, j)] + R[id(i + 1, j)] + R[id(i, j - 1)] + R[id(i, j + 1)]) / 4; }
  let S = R.slice(); const soft = (A) => { const B = new Float64Array(N); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += A[id(i + a, j + b)] * (a ? 1 : 2) * (b ? 1 : 2); B[i + j * nx] = s / 16; } return B; };
  for (let q = 0; q < n; q++) { S = soft(S); for (let k = 0; k < N; k++) if (ok[k]) S[k] = Math.max(S[k], R[k] - keep); } S = soft(S);
  const w = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
  const F = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = w(x - i), b = w(y - j); let s = 0; for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) s += S[id(i - 1 + p, j - 1 + q)] * a[p] * b[q]; return s; };
  for (let q = 0; q < 6; q++) { const E = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) E.push(ok[i + j * nx] ? Math.max(0, R[i + j * nx] - F(i, j)) : 0); for (let k = 0; k < N; k++) S[k] += E[k]; }   // what rounding took off the ridges comes back
  return F;
}

export function hivis({ saveL, sheet, on, over, wear, skins, kuv, hit, trunk, ZC }) {
  /** Weights: the clothes underneath, evened out over some centimetres, arms count as collar bones, neck as chest: the vest never follows an arm. */
  const B = skins('guard'), pick = []; for (let v = 0; v < B.V; v++) if (B.p[v * 3 + 1] > 0.86 && Math.abs(B.p[v * 3]) < 0.23) pick.push(v);
  const TO = { [ID.neck]: ID.spine2, [ID.head]: ID.spine2 }; for (const [s, c] of [['l', ID.lClav], ['r', ID.rClav]]) for (const k of Object.keys(ID)) if (k[0] === s && /^.(Up|Fore|Hand|UpSw|UpTw|ForeTw|Pec)/.test(k)) TO[ID[k]] = c;
  const W = (p) => { let best = 9; const D = pick.map((v) => { const d = (B.p[v * 3] - p.x) ** 2 + (B.p[v * 3 + 1] - p.y) ** 2 + (B.p[v * 3 + 2] - p.z) ** 2; if (d < best) best = d; return d; }), m = new Map(); pick.forEach((v, i) => { const d = D[i] - best; if (d > 0.007) return; const w = Math.exp(-d / 0.0016); for (let k = 0; k < 4; k++) { const q = B.sw[v * 4 + k]; if (q) { const b = TO[B.si[v * 4 + k]] ?? B.si[v * 4 + k]; m.set(b, (m.get(b) || 0) + q * w); } } }); const E = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), t = E.reduce((c, e) => c + e[1], 0); return [E.map((e) => e[0]), E.map((e) => e[1] / t)]; };
  const HEM = 1.005, PIT = 1.196, TOP = [1.402, 1.414], NA = 100, Y0 = 0.955, DY = 0.0125, NY = 44, X0 = 0.040, DX = 0.010, F0 = -0.66, DF = 0.06;
  for (const arm of ['', '1', '2']) {
    const up = wear('guard', arm) + (arm === '1' ? 0.0140 : arm === '2' ? 0.0060 : 0.0060);
    const R = taut((i, j) => { const p = on(i / NA * 2 * PI, Y0 + j * DY, 0); return Math.hypot(p.x, p.z - ZC); }, NA, NY, { bad: 0.080, loop: true }), rad = (a, y) => R(((a / (2 * PI)) % 1 + 1) % 1 * NA, (y - Y0) / DY);
    const H = taut((i, j) => { const f = F0 + j * DF, p = over(X0 + i * DX, f, 0); return f < 0 ? p.z - ZC : f > PI ? ZC - p.z : Math.hypot(p.y - 1.30, p.z - ZC); }, 13, 75, { bad: 0.045, n: 10 });
    const fold = (a, y) => (0.0042 * Math.sin(a * 5 + y * 21) + 0.0028 * Math.sin(y * 37 + a * 2.3)) * (1 - sm((y - 1.20) / 0.12)) + 0.011 * sm((1.07 - y) / 0.09), lay = (a, y, off = 0) => { const m = rad(a, y) + up + fold(a, y) + off; return O(Math.sin(a) * m, y, ZC + Math.cos(a) * m); }, ang = (p) => Math.atan2(p.x, p.z - ZC);
    /** Shoulder piece of the side s, u across (neck .. arm), f around the shoulder. */
    const hang = (x, f) => { const r = H((x - X0) / DX, (f - F0) / DF) + up + 0.0015; return f < 0 ? O(x, 1.30 + 0.35 * f, ZC + r) : f > PI ? O(x, 1.30 - 0.35 * (f - PI), ZC - r) : O(x, 1.30 + Math.sin(f) * r, ZC + Math.cos(f) * r); }, X = (u) => lerp(0.060, 0.127, u);
    const meet = (u, b) => { let a = b ? PI + 0.35 : -0.35, c = PI / 2; for (let i = 0; i < 30; i++) { const m = (a + c) / 2; if (hang(X(u), m).y < TOP[b]) a = m; else c = m; } return (a + c) / 2; }, piece = (u, v) => { const p = hang(X(u), lerp(meet(u, 0), meet(u, 1), v)), k = sm(1 - Math.min(v, 1 - v) / 0.24); return k > 0 ? p.lerp(lay(ang(p), p.y), k) : p; };
    const A = [0, 1].map((b) => [0, 0.5, 1].map((u) => { const a = ang(piece(u, b)); return b ? PI - a : a; })), aw = (y, b) => { if (y <= PIT) return PI / 2; const t = clamp((y - PIT) / (TOP[b] - PIT), 0, 1); return A[b][2] + (PI / 2 - A[b][2]) * (1 - Math.sqrt(1 - (1 - t) ** 2)); };
    if (!arm) console.log('vest angles', A.flat().map((v) => v.toFixed(2)).join(' '));
    const neck = (b, a) => { const n = Math.max(0, 1 - a / A[b][0]); return TOP[b] - (b ? 0.034 * sm(n * 1.5) : 0.176 * n ** 0.9); }, ink = (a, b) => { const k = 0.895 / A[b][1], e = A[b][2], q = a < e ? a * k : e * k + (a - e) * (PI / 2 - e * k) / (PI / 2 - e); return q / PI; };
    const build = (n1, n2, rows, np, tape) => {
      const g = new Part(), spot = (b, c, k) => { const e = Math.abs(c), top = neck(b, e * A[b][2]), y = lerp(HEM, top, k), a = Math.sign(c) * e * aw(y, b); return [a, y]; }, col = [0, 1].map((b) => { const h = []; for (let i = 0; i < n1; i++) h.push(i / n1 * A[b][0] / A[b][2]); for (let i = 0; i <= n2; i++) h.push(lerp(A[b][0], A[b][2], i / n2) / A[b][2]); return h; });
      // the shoulder piece meets the panel in the same points: angles of its end row
      for (const b of [0, 1]) for (let i = 0; i <= n2; i++) { const a = ang(piece(i / n2, b)); col[b][n1 + i] = (b ? PI - a : a) / A[b][2]; }
      for (const b of [0, 1]) { const h = col[b], C = [...h.slice(1).reverse().map((v) => -v), ...h], nu = C.length - 1, nv = rows.length - 1, at = (u, v) => spot(b, C[Math.round(u * nu)], rows[Math.round(v * nv)]); sheet(g, nu, nv, (u, v) => { const [a, y] = at(u, v); return lay(b ? PI - a : a, y); }, { uv: (u, v) => { const [a, y] = at(u, v); return kuv(b ? 'hvB' : 'hvF', 0.5 + (b ? -1 : 1) * Math.sign(a) * ink(Math.abs(a), b), 1 - (y - HEM) / (b ? 0.445 : 0.425)); }, zone: 0, two: true, w: W, flip: b === 1 }); }
      for (const s of [1, -1]) sheet(g, n2, np, (u, v) => { const p = piece(u, v); p.x *= s; return p; }, { w: W, two: true, uv: (u, v) => { const q = [0, 1].map((b) => { const a = ang(piece(u, b)); return ink(b ? PI - a : a, b); }); return kuv('hvF', 0.5 + lerp(q[0], q[1], v), 0.03 + 0.20 * Math.abs(v - 0.5)); }, zone: 0, flip: s < 0 });
      if (!tape) return g;
      // binding: a flat tube along every edge; `side` points from the edge into the cloth
      const bind = (Q, closed) => { const n = Q.length - 1, T = (i) => (closed ? Q[(i + 1) % n][0].clone().sub(Q[(i - 1 + n) % n][0]) : Q[Math.min(n, i + 1)][0].clone().sub(Q[Math.max(0, i - 1)][0])).normalize(), L = [0]; for (let i = 1; i <= n; i++) L.push(L[i - 1] + Q[i][0].distanceTo(Q[i - 1][0])); const m = n >> 1, wm = new V3().crossVectors(Q[m][1], T(m)).normalize(); if (wm.dot(Q[m][2]) < 0) wm.negate(); const back = new V3().crossVectors(T(m), wm).dot(Q[m][1]) < 0;   // which way round the ring runs
        sheet(g, tape, n, (u, v) => { const i = Math.round(v * n), [p, N, into] = Q[i], t = T(i), w = new V3().crossVectors(N, t).normalize(); if (w.dot(into) < 0) w.negate(); const a = (u + 0.5 / tape) * 2 * PI, nn = new V3().crossVectors(t, w).normalize(); if (nn.dot(N) < 0) nn.negate(); return p.clone().addScaledVector(w, 0.0034 + Math.cos(a) * 0.0050).addScaledVector(nn, Math.sin(a) * 0.0034); }, { closed: true, w: W, zone: 1, flip: back, uv: (u, v) => kuv('web', (L[Math.round(v * n)] * 22) % 1 * 0.98 + 0.01, 0.5 + 0.45 * Math.cos(u * 2 * PI)) }); };
      const skin = (a, y) => { const e = 0.02, n = lay(a + e, y).sub(lay(a - e, y)).cross(lay(a, y + 0.004).sub(lay(a, y - 0.004))).normalize(); if (n.x * Math.sin(a) + n.z * Math.cos(a) < 0) n.negate(); return n; }, Nof = (u, v) => { const e = 0.01, a = piece(clamp(u + 0.1, 0, 1), v).sub(piece(clamp(u - 0.1, 0, 1), v)), b = piece(u, Math.min(1, v + e)).sub(piece(u, Math.max(0, v - e))), n = a.cross(b).normalize(), c = piece(u, v).sub(O(0.09, 1.30, ZC)); if (n.dot(c) < 0) n.negate(); return n; }, mir = (q, s) => (s > 0 ? q : q.map((e) => O(-e.x, e.y, e.z)));
      const K = rows.filter((k) => lerp(HEM, TOP[0], k) > PIT + 0.001), edge = (b, k) => { const y = lerp(HEM, TOP[b], k), a = aw(y, b), p = lay(b ? PI - a : a, y); return [p, skin(b ? PI - a : a, y), O(-Math.cos(b ? PI - a : a), 0, Math.sin(b ? PI - a : a)).multiplyScalar(b ? -1 : 1).add(O(0, -0.6, 0))]; }, pit = lay(PI / 2, PIT);
      for (const s of [1, -1]) {
        const loop = [[pit, skin(PI / 2, PIT), O(0, -1)], ...K.slice(0, -1).map((k) => edge(0, k))]; for (let i = 0; i <= np; i++) loop.push([piece(1, i / np), Nof(1, i / np), O(-1)]); loop.push(...K.slice(0, -1).reverse().map((k) => edge(1, k)), [pit, skin(PI / 2, PIT), O(0, -1)]); bind(loop.map((q) => mir(q, s)), true);
      }
      const half = (b) => { const h = col[b].slice(0, n1 + 1).map((c) => { const [a, y] = spot(b, c, 1), p = lay(b ? PI - a : a, y); return [p, skin(b ? PI - a : a, y), O(0, -1)]; }); return h; }, f = half(0), k = half(1), ring = [...f.slice(0, -1)]; for (let i = 0; i <= np; i++) ring.push([piece(0, i / np), Nof(0, i / np), O(1)]); ring.push(...k.slice(0, -1).reverse()); const all = [...ring, ...ring.slice(1, -1).reverse().map((q) => mir(q, -1)), ring[0]]; bind(all, true);
      const hem = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * 2 * PI, p = lay(a, HEM + 0.003); hem.push([p, skin(a, HEM + 0.003), O(0, 1)]); } bind(hem, true);
      return g;
    };
    const L = [build(8, 4, [0, 0.10, 0.20, 0.30, 0.39, 0.468, 0.478, 0.492, 0.515, 0.55, 0.60, 0.67, 0.75, 0.84, 0.93, 1], 18, 6), build(4, 2, [0, 0.17, 0.34, 0.468, 0.50, 0.58, 0.72, 0.87, 1], 8, 4), build(2, 1, [0, 0.25, 0.468, 0.55, 0.75, 1], 4, 0)];
    // how far the shirt still sticks out (mm): must stay below zero
    let worst = -1, where = null; const T = trunk('guard'); for (let v = 0; v < L[0].V; v += 3) { const x = L[0].p[v * 3], y = L[0].p[v * 3 + 1], z = L[0].p[v * 3 + 2] - ZC, r = Math.hypot(x, z), q = y < 1.37 ? hit(T, [0, y, ZC], [x / r, 0, z / r]) : 0; if (q > 0 && q - r > worst) { worst = q - r; where = [Math.atan2(x, z).toFixed(2), y.toFixed(3)]; } } console.log('vest', arm || 0, 'shirt under it by', (-worst * 1000).toFixed(1), 'mm at', ...where);
    saveL('hv' + (arm || 0), 'kit', L);
  }
}
