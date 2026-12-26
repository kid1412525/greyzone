// ============================================================
// GREYZONE — drifts along everything that stands outside (壁際・柱の根元・荷の風下の吹きだまり), for a whole map.
//
// src/ash.js lays the flat layer, src/maps/blanket.js models single yards. This walks around every wall, container, vehicle and block
// that stands on open ground and lays a wedge against it: high at the wall, a crumbled edge, thick at one place and gone at the next.
//   drifts(w, { kind, h: [least, most], wd: [narrow, wide], wind: [x, z], gaps 0…1, skip: [[x0, z0, x1, z1], …], rings: whether small things standing alone get one too })
// kind: ash · snow · sand (salt and sand off the shore) · silt (what the rain left along the foot of a town)
// Looks only: nobody bumps into it, dropped things lie on it (World.mound). Merged per 110 m tile. Off in 画質「低」 and on phones.
// ============================================================
import { drape } from './blanket.js';
import { terrainH } from '../terrain.js';

const TILE = 110, PROFILE = [0, 0.16, 0.48, 1];
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function drifts(w, { kind = 'ash', h = [0.03, 0.17], wd = [0.45, 1.35], wind = [0.7, 0.7], gaps = 0.42, skip = [], least = 0.9, tall = 0.55, ds = 1.15, rings = true } = {}) {
  if (!w.props?.on || w.ownLight) return 0; const ph = w.phys, R = [], tiles = new Map(), H = w.driftH = new Map(), nz = (x, z, s, k) => { const X = x / s, Z = z / s, i = Math.floor(X), j = Math.floor(Z), f = X - i, g = Z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), q = (a, b) => w.hash(a + 57, b - 91, k); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  const yards = [...skip, ...(w.blankets || []).map((b) => [b.x0, b.z0, b.x1, b.z1])], inR = (x, z) => yards.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]), half = (w.half || 165) + 2;
  const rooms = (w.rooms || []).filter((r) => r.y0 < 1.5 && r.y0 + r.h > 1), indoors = (x, z) => rooms.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1), roofs = w.ash?.roofs || [];
  const doors = (w.doorways || []).filter((d) => d.y0 < 1.2), byDoor = (x, z) => { let q = 9; for (const d of doors) { const a = d.axis === 'x' ? x : z, f = d.axis === 'x' ? z : x; if (Math.abs(f - d.fixed) < 1.6) q = Math.min(q, Math.max(d.a - a, a - d.b, 0)); } return q; };
  const loot = w.loot.filter((l) => (l.y || 0) < 1.2), tmp = [], ringed = new Set();
  /** How much lies at a place in front of a face (0: nothing). */
  const open = (x, z, y, b) => {
    if (Math.abs(x) > half || Math.abs(z) > half || inR(x, z) || indoors(x, z) || roofs.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3])) return 0;
    tmp.length = 0; for (const q of ph.near(x, z, 0.05, tmp)) if (q !== b && !b.includes?.(q) && !q.terrain && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && q.y0 < y + 2.4 && q.y1 > y + 0.06) return 0;
    const up = ph.raycast(x, y + 0.6, z, 0, 1, 0, 14); let k = up ? 0.25 : 1; if (loot.some((l) => Math.abs(l.x - x) < 0.85 && Math.abs(l.z - z) < 0.85)) k *= 0.12; return k * sm(0.1, 0.9, byDoor(x, z));
  };
  // small things (a barrier, a crate, a row of bags) get one ring round the whole of them: groups of boxes that touch, their outline, a wedge along it
  const small = ph.boxes.filter((b) => !b.terrain && !(b.noBullet && b.y1 - b.y0 > 1) && b.x1 - b.x0 < 5 && b.z1 - b.z0 < 5 && b.x1 - b.x0 > 0.1 && b.z1 - b.z0 > 0.1 && !indoors((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) && b.y0 < w.traces.ground((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) + 0.12), seen = new Set();
  for (const b of small) {
    if (seen.has(b)) continue; const C = [b]; seen.add(b); for (let i = 0; i < C.length && C.length < 40; i++) for (const q of small) if (!seen.has(q) && q.x0 < C[i].x1 + 0.12 && q.x1 > C[i].x0 - 0.12 && q.z0 < C[i].z1 + 0.12 && q.z1 > C[i].z0 - 0.12) { seen.add(q); C.push(q); }
    const P = C.flatMap((q) => [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]]), area = C.reduce((a, q) => a + (q.x1 - q.x0) * (q.z1 - q.z0), 0), top = Math.max(...C.map((q) => q.y1)); P.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const half2 = (L) => { const h = []; for (const p of L) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 1e-6) h.pop(); h.push(p); } h.pop(); return h; }, hull = [...half2(P), ...half2([...P].reverse())]; let A2 = 0, per = 0; hull.forEach((p, i) => { const q = hull[(i + 1) % hull.length]; A2 += p[0] * q[1] - q[0] * p[1]; per += Math.hypot(q[0] - p[0], q[1] - p[1]); });
    if (A2 / 2 > area * 1.9 || per > 26) continue; for (const q of C) ringed.add(q); if (!rings) continue; const gy = w.traces.ground((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2); if (top < gy + 0.35 || per < 1.6) continue;
    const run = [], put = (x, z, nx, nv) => { const px = x + nx * 0.2, pz = z + nv * 0.2, y = w.traces.ground(px, pz), k = open(px, pz, y, C), N = nz(px, pz, 4.6, 3), M = nz(px, pz, 0.9, 5), lee = 0.72 + 0.42 * (nx * wind[0] + nv * wind[1]), t = k * lee * (0.45 + 0.8 * M), hh = Math.min((top - gy) * 0.6, (h[0] + (h[1] - h[0]) * N * M * 1.9)) * Math.min(1.1, t + 0.1); run.push([0, y, t < 0.05 ? 0.001 : hh, Math.min(wd[1], per * 0.22, (wd[0] + (wd[1] - wd[0]) * nz(px, pz, 2.1, 9)) * (0.4 + 0.6 * t)), px, pz, x, z, nx, nv]); };
    hull.forEach((p, i) => { const o = hull[(i + hull.length - 1) % hull.length], q = hull[(i + 1) % hull.length], a = Math.atan2(p[1] - o[1], p[0] - o[0]); let d = Math.atan2(q[1] - p[1], q[0] - p[0]) - a; if (d < 0) d += 2 * Math.PI; const n = Math.max(1, Math.ceil(d / 1.1)); for (let j = 0; j <= n; j++) { const t = a + d * j / n; put(p[0], p[1], Math.sin(t), -Math.cos(t)); }
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.round(L / 1.0), t = a + d; for (let j = 1; j < m; j++) put(p[0] + (q[0] - p[0]) * j / m, p[1] + (q[1] - p[1]) * j / m, Math.sin(t), -Math.cos(t)); });
    if (!run.some((r) => r[2] > 0.01)) continue; run.push(run[0]); R.push({ run, ring: 1 });
  }
  for (const b of ph.boxes) {
    if (ringed.has(b) || b.terrain || b.noBullet && b.y1 - b.y0 > 1 || b.y1 - b.y0 < tall || b.x1 - b.x0 > 210 || b.z1 - b.z0 > 210) continue; const L = Math.max(b.x1 - b.x0, b.z1 - b.z0); if (L < least) continue;
    for (const [ax, out] of [['x', -1], ['x', 1], ['z', -1], ['z', 1]]) {
      const X = ax === 'x', a0 = X ? b.x0 : b.z0, a1 = X ? b.x1 : b.z1, f = (X ? (out > 0 ? b.z1 : b.z0) : (out > 0 ? b.x1 : b.x0)); if (a1 - a0 < 0.55) continue;
      const n = Math.max(2, Math.round((a1 - a0) / ds)), lee = 0.72 + 0.42 * out * (X ? wind[1] : wind[0]), face = f * 3.1 + out; let run = [];
      const flush = () => { if (run.length > 2) R.push({ run, X, f, out }); run = []; };
      for (let i = 0; i <= n; i++) {
        const a = a0 + (a1 - a0) * i / n, px = X ? a : f + out * 0.22, pz = X ? f + out * 0.22 : a, y = w.traces.ground(px, pz); if (b.y0 > y + 0.12 || b.y1 < y + tall) { flush(); continue; }
        const k = open(px, pz, y, b), N = nz(px, pz, 4.6, 3), M = nz(px, pz, 1.3, 5), gate = sm(gaps - 0.10, gaps + 0.22, N * 0.7 + M * 0.3), e = Math.min(1, Math.min(a - a0, a1 - a) / 0.5 + 0.35), t = k * gate * lee * e * (0.55 + 0.75 * M);
        if (t < 0.09) { if (run.length) { run.push([a, y, 0.001, wd[0] * 0.5, px, pz]); flush(); } continue; }
        if (!run.length && i) run.push([a - 0.25, y, 0.001, wd[0] * 0.5, px, pz]);
        const hh = (h[0] + (h[1] - h[0]) * N * M * 1.9) * Math.min(1.15, t + 0.15), ww = Math.min(wd[1], (wd[0] + (wd[1] - wd[0]) * nz(px, pz, 2.1, 9)) * (0.45 + 0.6 * t)); run.push([a, y, hh, ww, px, pz]);
      }
      flush();
    }
  }
  let cols = 0; for (const { run, X, f, out, ring } of R) {
    const m = run[run.length >> 1], key = Math.floor(m[4] / TILE) + ',' + Math.floor(m[5] / TILE); let T = tiles.get(key); if (!T) tiles.set(key, T = { P: [], B: [], I: [] });
    const n0 = T.P.length / 3, K = PROFILE.length, ccw = ring ? false : X ? out > 0 : out < 0;
    run.forEach(([a, y, hh, ww, px, pz, bx, bz, nx, nz0], i) => { PROFILE.forEach((t, j) => {
      const d = t * ww * (1 + 0.24 * (nz(ring ? px + pz : a, (ring ? 0 : f) + j, 0.55, 11) - 0.5) * (j ? 1 : 0)) - (j ? 0 : 0.03), slump = ring ? nz(px + j, pz, 0.42, 13) : nz(a, d + f, 0.42, 13), v = hh * (1 - t) ** 1.45 * (j ? 0.78 + 0.5 * slump : 1), x = ring ? bx + nx * d : X ? a : f + out * d, z = ring ? bz + nz0 * d : X ? f + out * d : a, g = j ? w.traces.ground(x, z) : y, q = Math.abs(g - y) > 0.25 ? y : g;
      T.P.push(x, q + 0.012 + v, z); T.B.push(j === K - 1 ? -0.004 : v + 0.004, 0, j === 0 ? -0.32 : j === 1 ? -0.06 : j === 2 ? 0.10 : 0); if (v > 0.012) { const hk = Math.floor(x * 3) * 8192 + Math.floor(z * 3); if ((H.get(hk) || 0) < v) H.set(hk, v); } }); cols++;
      if (i) for (let j = 0; j < K - 1; j++) { const p = n0 + (i - 1) * K + j, q = p + K; if (ccw) T.I.push(p, p + 1, q, q, p + 1, q + 1); else T.I.push(p, q, p + 1, q, q + 1, p + 1); } });
  }
  for (const T of tiles.values()) if (T.I.length) drape(w, kind, T.P, T.B, T.I); return cols;
}
/** Thickness of a drift at (x, z), 0 where none lies. */
export const driftH = (w, x, z) => w.driftH?.get(Math.floor(x * 3) * 8192 + Math.floor(z * 3)) || 0;
