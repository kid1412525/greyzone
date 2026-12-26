// ============================================================
// GREYZONE — traces: photo decals on walls and floors (雨だれ・苔・ひび・落ち葉・散らばった紙・ガラス・煤・弾痕…).
//
// One atlas (public/textures/traces, made by tools/textures/traces_atlas.py), one lit material, one mesh = one draw call per
// world. Looks only: no colliders, nothing random (callers use World.hash). Off in 画質「低」 and on phones, where the maps
// keep their old canvas stains.
// ============================================================
import * as THREE from 'three';
import { propsWanted } from '../prop-models.js';
import { lightVolumeShader, fewLights } from '../light-volume.js';
import { terrainH } from '../terrain.js';

const ROOT = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'textures/traces/', W = 2048, H = 4096;
const C = (i, j, x = 0, y = 0, w = 512, h = 512) => [i * 512 + x, j * 512 + y, w, h];
const RECT = {
  leak_a: C(0, 0), leak_b: C(1, 0), leak_c: C(2, 0), leak_d: C(3, 0),
  moss_a: C(0, 1, 0, 0, 512, 256), moss_b: C(0, 1, 0, 256, 512, 256), rust: C(1, 1, 0, 0, 128), drip_a: C(1, 1, 128, 0, 128), drip_b: C(1, 1, 256, 0, 128), prints: C(1, 1, 384, 0, 128), manhole: C(2, 1),
  crack_a: C(3, 1, 0, 0, 512, 256), crack_b: C(3, 1, 0, 256, 512, 256), crack_c: C(0, 2, 0, 0, 512, 256), crack_d: C(0, 2, 0, 256, 512, 256),
  hole_a: C(1, 2, 0, 0, 256, 256), hole_b: C(1, 2, 256, 0, 256, 256), hole_c: C(1, 2, 0, 256, 256, 256), hole_d: C(1, 2, 256, 256, 256, 256), leaves: C(2, 2), needles: C(3, 2),
  cards: C(0, 3), papers_a: C(1, 3), papers_b: C(2, 3), glass: C(3, 3), soot: C(0, 4), skid: C(1, 4), bullets: C(2, 4), peel: C(3, 4),
  tracks: C(0, 5, 0, 0, 1024, 512), gravel: C(2, 5), mud: C(3, 5),
  // worn paint: roads and warehouse floors
  tomare: C(0, 6, 0, 0, 384, 512), joko: C(0, 6, 384, 0, 256, 512), kmh20: C(0, 6, 640, 0, 256, 512), arrow: C(0, 6, 896, 0, 128, 512), arrow_l: C(0, 6, 1024, 0, 256, 512),
  no_entry: C(0, 6, 1280, 0, 512, 128), under_hook: C(0, 6, 1280, 128, 512, 128), walkway: C(0, 6, 1280, 256, 512, 128), 
  ...Object.fromEntries(Array.from({ length: 16 }, (_, i) => ['bay_' + 'abcd'[i >> 2] + (i % 4 + 1), C(0, 6, 1792 + (i % 2) * 128, (i >> 1) * 64, 128, 64)])),
  // the hand-out in the warehouse · litter against a wall (its foot = lower edge) · broken edge of a road (outside = lower edge) · dried puddle · shots in steel / wood · ash and needles
  relief: C(0, 7, 0, 0, 1024, 256), drift: C(0, 7, 0, 256, 1024, 256), edge: C(2, 7, 0, 0, 1024, 256), ring: C(2, 7, 0, 256, 256, 256), bullets_m: C(2, 7, 256, 256, 256, 256), bullets_w: C(3, 7, 0, 256, 256, 256), ash: C(3, 7, 256, 256, 256, 256),
};
let mat = null, job = null;

/** Start loading the atlas (idempotent; called with the Blender props). */
const OLD = { papers_a: [[0.50, 0.49, 0.45], 0.72], papers_b: [[0.46, 0.45, 0.42], 0.66] };
export function preloadTraces(q) {
  if (job || !propsWanted(q)) return job;
  const L = new THREE.TextureLoader();
  job = Promise.all([L.loadAsync(ROOT + 'color.webp'), L.loadAsync(ROOT + 'normal.webp')]).then(([map, normalMap]) => {
    map.colorSpace = THREE.SRGBColorSpace; for (const t of [map, normalMap]) t.anisotropy = 4;
    mat = new THREE.MeshStandardMaterial({ map, normalMap, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.86, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, alphaTest: 0.012 }); mat.name = 'traces';      // most of a picture is empty: dropped before it is lit
    mat.onBeforeCompile = (sh) => { lightVolumeShader(sh); fewLights(sh); };
    return mat;
  }).catch((e) => { console.warn('[traces] none:', e?.message || e); return null; });
  return job;
}

/** Height of the drawn ground of the outskirts (2 m triangles, world.js): ribbons lie on it exactly. Other maps: the height function itself. */
export function drawnH(w, x, z) {
  if (w.mapId !== 'outskirts') return terrainH(x, z);
  const i = Math.floor(x / 2) * 2, j = Math.floor(z / 2) * 2, f = (x - i) / 2, g = (z - j) / 2, b = terrainH(i, j + 2), d = terrainH(i + 2, j);
  if (f + g < 1) { const a = terrainH(i, j); return a + (d - a) * f + (b - a) * g; }
  const c = terrainH(i + 2, j + 2); return c + (b - c) * (1 - f) + (d - c) * (1 - g);
}

/** A path [[x, z], …] as points every half metre, corners rounded by a sliding mean (wheel tracks, and the grass that keeps off them). */
export function smoothPath(path, D = 0.5) {
  const P = [];
  for (let i = 1; i < path.length; i++) { const [x0, z0] = path[i - 1], [x1, z1] = path[i], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / D); for (let k = i > 1 ? 1 : 0; k <= n; k++) P.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n]); }
  for (let it = 0; it < 26; it++) for (let i = 1; i < P.length - 1; i++) { P[i][0] = (P[i - 1][0] + P[i + 1][0]) / 2; P[i][1] = (P[i - 1][1] + P[i + 1][1]) / 2; }
  return P;
}

export class Traces {
  constructor(w) { this.w = w; this.on = propsWanted(w.quality); this.P = []; this.N = []; this.U = []; this.C = []; if (this.on) preloadTraces(w.quality); }

  quad(kind, p, n, a, tint, flip) {
    const [x, y, w, h] = RECT[kind], u0 = (x + 1) / W, u1 = (x + w - 1) / W, v0 = 1 - (y + h - 1) / H, v1 = 1 - (y + 1) / H, U = flip ? [u1, u0] : [u0, u1], uv = [[U[0], v0], [U[1], v0], [U[1], v1], [U[0], v1]], c = tint || [1, 1, 1];
    for (const i of [0, 1, 2, 0, 2, 3]) { this.P.push(...p[i]); this.N.push(...n); this.U.push(...uv[i]); this.C.push(c[0], c[1], c[2], a); }
  }
  /** Height of the visible floor: terrain, road surface or room floor. */
  ground(x, z) {
    let y = terrainH(x, z);
    for (const r of this.w.slabs || []) if (x > r[0] && x < r[2] && z > r[1] && z < r[3] && r[4] < 0.2) y = Math.max(y, r[4]);
    for (const r of this.w.rooms || []) if (!r.tent && r.y0 < 0.3 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) y = Math.max(y, r.y0 + 0.042);
    return y;
  }
  /** Flat on the floor, sx × sz metres, turned by rot. o: { y (floor height), a (opacity), tint, flip } */
  floor(kind, x, z, sx, sz = sx, rot = 0, o = {}) {
    if (kind === 'cards') return;      // torn cardboard: read as things to pick up
    if (OLD[kind] && !o.tint) o = { ...o, a: (o.a ?? 1) * OLD[kind][1], tint: OLD[kind][0] };   // nothing on a floor may look like something to pick up
    if (!this.on) return;
    const y = (o.y ?? this.ground(x, z)) + 0.010, c = Math.cos(rot), s = Math.sin(rot), q = (a, b) => [x + a * c + b * s, y, z - a * s + b * c], hx = sx / 2, hz = sz / 2;
    this.quad(kind, [q(-hx, hz), q(hx, hz), q(hx, -hz), q(-hx, -hz)], [0, 1, 0], o.a ?? 1, o.tint, o.flip);
  }
  /** Laid over uneven ground: a patch of small squares that follows the drawn terrain and any slab on it (hides the line where a slab dips under the earth). */
  drape(kind, x, z, sx, sz = sx, rot = 0, { a = 1, tint = [1, 1, 1], n = 8, lift = 0.014 } = {}) {
    if (!this.on) return;
    const [rx, ry, rw, rh] = RECT[kind], c = Math.cos(rot), s = Math.sin(rot), top = (px, pz) => { let y = drawnH(this.w, px, pz); for (const r of this.w.slabs || []) if (px > r[0] && px < r[2] && pz > r[1] && pz < r[3] && r[4] < 0.2) y = Math.max(y, r[4]); return y + lift; };
    const at = (i, j) => { const u = i / n, v = j / n, lx = (u - 0.5) * sx, lz = (0.5 - v) * sz, px = x + lx * c + lz * s, pz = z - lx * s + lz * c; return [[px, top(px, pz), pz], [(rx + 1 + u * (rw - 2)) / W, 1 - (ry + rh - 1 - v * (rh - 2)) / H]]; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; for (const k of [0, 1, 2, 0, 2, 3]) { this.P.push(...q[k][0]); this.N.push(0, 1, 0); this.U.push(...q[k][1]); this.C.push(...tint, a); } }
  }
  /** Ribbon over open ground along a path [[x, z], …], width wd: wheel tracks. The picture repeats every `rep` metres and fades at both ends. */
  strip(kind, path, wd, { rep = 4, a = 1, lift = 0.022, fade = 3, tint = [1, 1, 1] } = {}) {
    if (!this.on) return;
    const P = smoothPath(path), [rx, ry, rw, rh] = RECT[kind];
    let run = 0; const S = P.map((p, i) => (i ? (run += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1])) : 0)), rows = P.map((p, i) => { const q = P[Math.max(0, i - 1)], r = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1, nx = -(r[1] - q[1]) / l, nz = (r[0] - q[0]) / l; return [0, 1, 2, 3, 4].map((k) => { const t = (k / 4 - 0.5) * wd, x = p[0] + nx * t, z = p[1] + nz * t; return [x, drawnH(this.w, x, z) + lift, z]; }); });
    const al = (s) => a * Math.min(1, s / fade, (run - s) / fade);
    for (let i = 1; i < P.length; i++) {
      const u0 = S[i - 1] / rep % 1, u1 = u0 + (S[i] - S[i - 1]) / rep, U = (u) => (rx + 0.5 + Math.min(1, u) * (rw - 1)) / W, A0 = al(S[i - 1]), A1 = al(S[i]);
      for (let k = 0; k < 4; k++) {
        const V = (t) => 1 - (ry + 3 + t / 4 * (rh - 6)) / H, q = [[rows[i - 1][k], u0, k, A0], [rows[i][k], u1, k, A1], [rows[i][k + 1], u1, k + 1, A1], [rows[i - 1][k + 1], u0, k + 1, A0]];
        for (const m of [0, 2, 1, 0, 3, 2]) { const [p, u, t, o] = q[m]; this.P.push(...p); this.N.push(0, 1, 0); this.U.push(U(u), V(t)); this.C.push(...tint, Math.max(0, o)); }
      }
    }
  }
  /** On a wall face: axis / fixed = the face itself, out = ±1 side it looks to. */
  wall(kind, axis, fixed, a0, a1, y0, y1, out, a = 1, o = {}) {
    if (!this.on || a1 - a0 < 0.02 || y1 - y0 < 0.02) return;
    const f = fixed + out * 0.012, X = axis === 'x', q = (al, y) => (X ? [al, y, f] : [f, y, al]), ccw = X ? out > 0 : out < 0;
    this.quad(kind, ccw ? [q(a0, y0), q(a1, y0), q(a1, y1), q(a0, y1)] : [q(a1, y0), q(a0, y0), q(a0, y1), q(a1, y1)], X ? [0, 0, out] : [out, 0, 0], a, o.tint, o.flip);
  }
  /** Rain streaks over a stretch of wall (photo about 3 m wide, repeated with different pieces). */
  leak(axis, fixed, a0, a1, y0, y1, out, a = 1) {
    if (!this.on) return;
    const L = a1 - a0, n = Math.max(1, Math.round(L / 3)), h = this.w.hash;
    for (let i = 0; i < n; i++) { const k = h(a0 + i * 1.7, fixed), t = h(fixed, a0 + i), e = h(a0 + i, fixed + 3.1); if (e < 0.42) continue; const wd = L / n * (0.35 + 0.65 * k), s = a0 + L * i / n + (L / n - wd) * t; this.wall('leak_' + 'abcd'[Math.floor(k * 4)], axis, fixed, s, s + wd, y0 + (y1 - y0) * 0.6 * t * e, y1, out, a * (0.45 + 0.55 * e), { flip: t < 0.5 }); }   // it runs where the gutter leaks, not everywhere
  }

  build(parent) {
    if (!this.P.length) return;
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.P, 3)); g.setAttribute('normal', f(this.N, 3)); g.setAttribute('uv', f(this.U, 2)); g.setAttribute('color', f(this.C, 4)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat || new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); m.receiveShadow = true; m.renderOrder = 1; m.name = 'traces'; m.visible = !!mat;
    if (!mat) job?.then((q) => { if (q) { m.material = q; m.visible = true; } });
    this.P = this.N = this.U = this.C = []; parent.add(m);
  }
}
