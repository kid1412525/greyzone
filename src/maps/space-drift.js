// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: where buildings meet the ground — soil thrown against the walls by twenty years of wheels and boots,
// and where people walk most (boot prints of the ground shader: w._foot).
// ============================================================
import * as THREE from 'three';
import { clamp, lerp } from '../utils.js';
import { createNoise2D } from '../noise.js';
import { groundH, meshH, groundTone, gradedAt } from './space-terrain.js';

const nz = createNoise2D(777), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, PI = Math.PI;
/** Doors, stations and places of work: [x, z, radius of the trodden ground]. Drifts keep away from the first group (doors). */
export const DOORS = [[0, -65.5, 6.5], [-73.4, 0, 6], [0, 73.6, 6], [66, 0.5, 5], [43.2, -80, 9], [66.4, 5, 4], [42.6, 20, 4]];
const WORK = [[4.4, -65, 3.5], [-73, 4, 3.5], [4.4, 72.8, 3], [66.4, -5.2, 3], [-34, -75.6, 4], [-86, 20, 4], [60, 76, 4], [84, -52, 4], [55.6, 22.4, 3.5], [0, 84.5, 6], [-103, 11, 8], [94, -66, 7], [101, -60, 6], [92, 52, 7], [-58, 81, 7], [31, -74, 4], [-7.4, -71, 3], [9, -78, 4], [70, 2, 5], [-90, -80, 5]];
const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
/** How trodden the ground is, 0 … 1. */
export function footField(paths) {
  const L = paths.map((P) => ({ P, x0: Math.min(...P.map((p) => p[0])) - 3, x1: Math.max(...P.map((p) => p[0])) + 3, z0: Math.min(...P.map((p) => p[1])) - 3, z1: Math.max(...P.map((p) => p[1])) + 3 }));
  return (x, z) => { let k = 0; for (const [a, b, r] of [...DOORS, ...WORK]) { const d = Math.hypot(x - a, z - b) / r; if (d < 1.5) k = Math.max(k, 1 - smooth((d - 0.35) / 1.1)); }
    for (const q of L) if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) for (let i = 1; i < q.P.length; i++) k = Math.max(k, 0.9 * (1 - smooth((seg(x, z, q.P[i - 1], q.P[i]) - 0.5) / 1.7)));
    return k <= 0 ? 0 : clamp(k * (0.80 + 0.5 * nz(x * 0.23, z * 0.23)), 0, 1); };
}

/** Banks along every outside wall: the wall is found with a ray against the finished collision boxes, so gates and recesses stay free. */
export function buildDrifts(w, M, foot, circles) {
  const ph = w.phys, inF = (x, z, m = 0) => foot.some((r) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m), chunks = new Map(), STEP = 0.55, U = [-0.05, 0.10, 0.24, 0.40, 0.58, 0.78, 1.0], col = new THREE.Color();
  const wall = (x, z, dx, dz, max) => { const y = groundH(x, z), h = ph.raycast(x, y + 0.42, z, dx, 0, dz, max); if (!h || !h.box || h.box.terrain || h.t < 0.25) return null; const b = h.box; if (b.y1 - y < 1.35) return null; return h.t; };
  const row = (pts) => {   // pts: { x, z, nx, nz } on the wall, out of the wall
    let run = []; const flush = () => { if (run.length > 3) emit(run); run = []; };
    for (const p of pts) { const q = run[run.length - 1]; if (!p || (q && Math.hypot(p.x - q.x, p.z - q.z) > STEP * 1.75)) flush(); if (p) run.push(p); } flush();
  };
  const emit = (R) => {
    const N = R.length, c = R[N >> 1], key = Math.floor(c.x / 40) + '|' + Math.floor(c.z / 40); let G = chunks.get(key); if (!G) chunks.set(key, G = { pos: [], col: [], mix: [], idx: [] }); const base = G.pos.length / 3;
    R.forEach((p, i) => {
      const s = p.x * 0.31 + p.z * 0.27, door = Math.min(...DOORS.map(([a, b, r]) => Math.hypot(p.x - a, p.z - b) / r)), end = smooth(Math.min(i, N - 1 - i) / 3), n1 = 0.5 + 0.5 * nz(p.x * 0.11, p.z * 0.11), n2 = 0.5 + 0.5 * nz(p.x * 0.55 + 9, p.z * 0.55);
      const h = end * smooth((door - 0.45) / 0.45) * (0.10 + 0.52 * smooth(n1 * 1.3 - 0.05) * (0.55 + 0.6 * n2)), W = 0.28 + h * (2.5 + 1.1 * n2) + 0.12 * nz(s * 3.1, 4);
      U.forEach((u, j) => { const x = p.x + p.nx * W * u, z = p.z + p.nz * W * u, t = clamp(u, 0, 1), y = meshH(x, z) + (j === U.length - 1 ? -0.012 : h * Math.pow(1 - t, 1.9) * (1 + 0.14 * nz(x * 1.7, z * 1.7)) + 0.010 * (1 - t)); G.pos.push(x, y, z); const gr = gradedAt(x, z), a = groundTone(x, z, gr) * (1 + 0.09 * (1 - t)); G.col.push(a, a * 0.972, a * 0.915); G.mix.push(w._foot ? w._foot(x, z) * t : 0, gr * lerp(0.25, 1, t), 0); });
      if (i) for (let j = 0; j + 1 < U.length; j++) { const a = base + (i - 1) * U.length + j, b = a + U.length; if (R.flip) G.idx.push(a, a + 1, b, b, a + 1, b + 1); else G.idx.push(a, b, a + 1, b, b + 1, a + 1); }
    });
  };
  const side = (ax, az, bx, bz, nx, nz_) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / STEP)), P = []; for (let i = 0; i <= n; i++) { const x = lerp(ax, bx, i / n) + nx * 1.7, z = lerp(az, bz, i / n) + nz_ * 1.7; if (inF(x, z, -0.05)) { P.push(null); continue; } const t = wall(x, z, -nx, -nz_, 3.6); P.push(t == null ? null : { x: x - nx * t, z: z - nz_ * t, nx, nz: nz_ }); } row(P); };
  for (const r of foot) { side(r.x0, r.z0, r.x1, r.z0, 0, -1); side(r.x1, r.z0, r.x1, r.z1, 1, 0); side(r.x1, r.z1, r.x0, r.z1, 0, 1); side(r.x0, r.z1, r.x0, r.z0, -1, 0); }
  for (const [cx, cz, r0, max, rw = 0] of circles) { const n = Math.round(r0 * 2 * PI / STEP), P = []; for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, c = Math.cos(a), s = Math.sin(a), x = cx + c * r0, z = cz + s * r0; if (inF(x, z)) { P.push(null); continue; } let t = wall(x, z, -c, -s, max); if (rw && t != null && Math.abs(r0 - t - rw) < 1.3) t = r0 - rw;   /* the boxes of a round wall are steps, the wall is not */ P.push(t == null ? null : { x: x - c * t, z: z - s * t, nx: c, nz: s }); } row(P); }
  let tris = 0; void col; void lerp;
  for (const G of chunks.values()) {
    const n = G.pos.length / 3, l1 = new Uint8Array(n * 4); for (let i = 0; i < n; i++) l1[i * 4 + 3] = 255; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(G.col, 3)); g.setAttribute('aMix', new THREE.Float32BufferAttribute(G.mix, 3)); g.setAttribute('aL0', new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true)); g.setAttribute('aL1', new THREE.BufferAttribute(l1, 4, true));
    // every strip has to face up, whichever way it runs round its building
    const P = G.pos, I = G.idx; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], ny = (P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]); if (ny < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } }
    g.setIndex(I); g.computeVertexNormals(); const nr = g.attributes.normal; for (let i = U.length - 1; i < n; i += U.length) { const x = P[i * 3], z = P[i * 3 + 2], gx = groundH(x + 0.6, z) - groundH(x - 0.6, z), gz = groundH(x, z + 0.6) - groundH(x, z - 0.6), l = Math.hypot(gx, 1.2, gz); nr.setXYZ(i, -gx / l, 1.2 / l, -gz / l); }
    const m = new THREE.Mesh(g, M.ground); m.name = 'sp-ground'; m.receiveShadow = true; m.castShadow = false; w.objects.add(m); tris += I.length / 3;
  }
  return tris;
}
