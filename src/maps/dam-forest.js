// ============================================================
// GREYZONE — 灰沢ダム: the cedar forest (杉の人工林).
//  Every tree exists in three forms that are picked per instance by distance (scaled by the zoom of a scope):
//    near  — trunk with real bark + ~230 needle sprays (alpha-tested cards, atlas baked needle by needle:
//            tools/blender/dam_sugi.py), lit with soft crown normals, wrapped / translucent sunlight, a little wind
//    mid   — the same silhouette from ~35 big branch cards
//    far   — an impostor: one camera-facing quad that shows the near tree photographed from 8 directions × 4 heights
//            (baked once on the GPU when the map is first built), normal-mapped, so it takes the time of day like the rest
//  Between two forms the boughs are exchanged one by one over a few metres (no dithering, no sudden change of the whole tree). The far forest on the mountains is impostors only.
//  Plantation trees have bare, straight stems for the lower half (dead stubs, brown sprays); trees at the edge of a
//  clearing keep their branches almost to the ground.
// ============================================================
import * as THREE from 'three';
import { mulberry32 } from '../noise.js';
import { clamp, lerp } from '../utils.js';
import { GU, loadGround, patchAir } from './dam-ground.js';

const PI = Math.PI, TAU = PI * 2;
const TEX = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'textures/';

// ------------------------------------------------------------ cut-out textures with coverage-preserving mipmaps
const image = (url) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image ' + url)); i.src = url; });
const pixels = (img, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };

/**
 * Colour + alpha images → RGBA DataTexture whose mip levels keep the share of opaque pixels of every atlas cell
 * (plain mipmaps let foliage melt away with distance). Row 0 is the top of the image: use v measured from the top.
 */
export async function cutout(name, { cells = 2, rows = cells, thr = 0.5, half = false } = {}) {
  const [ci, ai] = await Promise.all([image(`${TEX}dam_plants/${name}_color.webp`), image(`${TEX}dam_plants/${name}_alpha.webp`)]);
  const w = ci.width >> (half ? 1 : 0), h = ci.height >> (half ? 1 : 0); return coverMips(pixels(ci, w, h), pixels(ai, w, h), w, h, cells, rows, thr);
}
function coverMips(c, a, w, h, cells, rows, thr) {
  const T = thr * 255, d = new Uint8Array(w * h * 4);
  for (let i = 0; i < d.length; i += 4) { d[i] = c[i]; d[i + 1] = c[i + 1]; d[i + 2] = c[i + 2]; d[i + 3] = a[i]; }
  const cov = (dd, ww, hh, cx, cy, k) => { const x0 = (cx * ww) / cells | 0, x1 = ((cx + 1) * ww) / cells | 0, y0 = (cy * hh) / rows | 0, y1 = ((cy + 1) * hh) / rows | 0; let n = 0; for (let y = y0; y < y1; y++) for (let x = x0, i = (y * ww + x0) * 4 + 3; x < x1; x++, i += 4) if (dd[i] * k > T) n++; return n / Math.max(1, (x1 - x0) * (y1 - y0)); };
  const want = []; for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cells; cx++) want.push(cov(d, w, h, cx, cy, 1));
  const mips = [{ data: d, width: w, height: h }];
  let raw = d;                                                         // unscaled alpha for the next level
  while (w > 1 || h > 1) {
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), n = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = (y * 2 * w + x * 2) * 4, q = p + (w > 1 ? 4 : 0), r = p + (h > 1 ? w * 4 : 0), s = r + (w > 1 ? 4 : 0), o = (y * W + x) * 4;
      for (let k = 0; k < 4; k++) n[o + k] = (raw[p + k] + raw[q + k] + raw[r + k] + raw[s + k] + 2) >> 2;
    }
    raw = n; const out = W >= cells * 4 ? n.slice() : n;
    if (W >= cells * 4) for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cells; cx++) {
      const t = want[cy * cells + cx]; if (t < 0.004) continue;
      let lo = 0.5, hi = 6; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (cov(n, W, H, cx, cy, m) < t) lo = m; else hi = m; }
      const x0 = (cx * W) / cells | 0, x1 = ((cx + 1) * W) / cells | 0, y0 = (cy * H) / rows | 0, y1 = ((cy + 1) * H) / rows | 0;
      for (let y = y0; y < y1; y++) for (let x = x0, i = (y * W + x0) * 4 + 3; x < x1; x++, i += 4) out[i] = Math.min(255, n[i] * hi);
    }
    mips.push({ data: out, width: W, height: H }); w = W; h = H;
  }
  const t = new THREE.DataTexture(d, mips[0].width, mips[0].height, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export function plainTex(url, { srgb = false, repeat = false, flipY = false, aniso = 4 } = {}) {
  return new Promise((res, rej) => new THREE.TextureLoader().load(TEX + url, (t) => { t.flipY = flipY; t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; res(t); }, undefined, () => rej(new Error('texture ' + url))));
}

// ------------------------------------------------------------ tree geometry
const CELL = { a: [0, 0], b: [1, 0], c: [0, 1], d: [1, 1], e: [0, 0], f: [1, 0], g: [0, 1], h: [1, 1] };                    // atlas cells (column, row from the top)
// outline of each cell's picture as rows [y from the base, left, right] (0…1): cards follow it, so little empty area is drawn
const HULL = {
  a: [[0, 0.46, 0.54], [0.2, 0.2, 0.7], [0.52, 0.0, 0.97], [0.8, 0.19, 0.72], [0.95, 0.32, 0.64]],
  b: [[0, 0.45, 0.56], [0.2, 0.28, 0.72], [0.52, 0.06, 0.95], [0.78, 0.16, 0.8], [0.95, 0.28, 0.66]],
  c: [[0, 0.44, 0.58], [0.12, 0.17, 0.75], [0.42, 0.17, 0.81], [0.72, 0.22, 0.72], [1.0, 0.4, 0.62]],
  d: [[0, 0.42, 0.55], [0.3, 0.05, 0.75], [0.6, 0.12, 0.86], [1.0, 0.45, 0.72]],
  e: [[0, 0.4, 0.6], [0.22, 0.04, 0.96], [0.72, 0.02, 0.98], [1.0, 0.28, 0.72]], f: [[0, 0.4, 0.6], [0.22, 0.04, 0.96], [0.72, 0.02, 0.98], [1.0, 0.28, 0.72]], g: [[0, 0.4, 0.6], [0.22, 0.04, 0.96], [0.72, 0.02, 0.98], [1.0, 0.28, 0.72]], h: [[0, 0.4, 0.6], [0.22, 0.04, 0.96], [0.72, 0.02, 0.98], [1.0, 0.28, 0.72]],      // leafy twigs (leafAtlas)
};
/**
 * Twigs of the broadleaved trees along the river and at the edge of the plantation (コナラ, ヤマザクラ, カエデ), drawn leaf by leaf: 2 × 2 pictures of about
 * a metre, dark leaves behind and bright ones in front, each folded along its rib (normal picture), some eaten or turned yellow.
 */
function leafAtlas() {
  const S = 1024, h = S / 2, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true }); }, c = mk(), m = mk(), R = mulberry32(907); m.fillStyle = 'rgb(128,128,255)'; m.fillRect(0, 0, S, S);
  for (let q = 0; q < 4; q++) {
    const ox = (q % 2) * h, oy = (q >> 1) * h, L = [], T = [], sparse = q === 1 || q === 3 ? 0.72 : 1, ll = [0.1, 0.104, 0.082, 0.094][q] * h, wd = [0.4, 0.36, 0.42, 0.5][q];
    const twig = (x, y, a, len, w, dep) => { const n = Math.max(3, Math.round(len / 15)), bend = (R() - 0.5) * 0.9, P = [[x, y]]; for (let i = 1; i <= n; i++) { a += (bend / n) + (R() - 0.5) * 0.08; x += Math.cos(a) * len / n; y += Math.sin(a) * len / n; P.push([x, y, a]); } T.push([P, w]); const sd = R() < 0.5 ? 1 : -1;
      for (let i = 2; i <= n; i++) { const [px, py, pa] = P[i], s = (i % 2 ? 1 : -1) * sd; if (dep < 2 && i > n * 0.12 && i < n * 0.93 && R() < (dep ? 0.3 : 0.74)) twig(px, py, pa + s * (0.6 + R() * 0.5), len * (dep ? 0.42 : 0.56) * (1.2 - 0.6 * i / n) * (0.8 + R() * 0.4), w * 0.55, dep + 1); if ((dep || i > n * 0.35) && R() < 0.74 * sparse) L.push([px, py, pa + s * (0.5 + R() * 0.8), ll * (0.62 + R() * 0.55), R()]); } const e = P[n]; for (let k = -1; k < 2; k++) L.push([e[0], e[1], e[2] + k * 0.6 + (R() - 0.5) * 0.4, ll * (0.7 + R() * 0.5), 0.5 + R() * 0.5]); };
    twig(h * 0.5, h * 0.995, -PI / 2 + (R() - 0.5) * 0.1, h * 0.8, 5, 0); if (q !== 1) { twig(h * 0.5, h * 0.96, -PI / 2 - 0.75, h * 0.5, 3.4, 1); if (q) twig(h * 0.5, h * 0.9, -PI / 2 + 0.7, h * 0.5, 3.4, 1); }
    for (const x of [c, m]) { x.save(); x.beginPath(); x.rect(ox + 1, oy + 1, h - 2, h - 1); x.clip(); x.translate(ox, oy); }
    c.lineCap = 'round'; for (const [P, w] of T) { c.strokeStyle = '#4a4033'; c.lineWidth = w; c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); }
    L.sort((a, b) => a[4] - b[4]); for (const [x, y, a, l, z] of L) {
      const w = l * wd * (0.55 + R() * 0.5), turn = R() < (q === 3 ? 0.12 : 0.03), hu = turn ? 44 + R() * 16 : 78 + R() * 22, sa = turn ? 38 : 30 + R() * 12, li = (turn ? 23 : 14 + R() * 6) + z * 11, tx = (R() - 0.5) * 0.9, ty = (R() - 0.5) * 0.9;
      const half = (g, s) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.22, s * w * 0.62, l * 0.62, s * w * 0.72, l, 0); g.closePath(); g.fill(); };
      for (const s of [-1, 1]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = `hsl(${hu},${sa}%,${li + s * 2.6}%)`; half(c, s); c.restore(); m.save(); m.translate(x, y); m.rotate(a); const nx = tx - Math.sin(a) * s * 0.45, ny = ty + Math.cos(a) * s * 0.45; m.fillStyle = `rgb(${128 + nx * 110 | 0},${128 + ny * 110 | 0},220)`; half(m, s); m.restore(); }
      c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = `hsla(${hu - 8},${sa}%,${li + 13}%,0.6)`; c.lineWidth = Math.max(0.6, l * 0.022); c.beginPath(); c.moveTo(0, 0); c.lineTo(l * 0.94, 0); for (let k = 1; k < 5; k++) for (const s of [-1, 1]) { c.moveTo(l * k * 0.17, 0); c.lineTo(l * (k * 0.17 + 0.13), s * w * 0.42); } c.globalAlpha = 0.5; c.stroke(); c.restore();
    }
    for (const x of [c, m]) x.restore();
  }
  // colour bleeds under the transparent part, so that the mipmaps have no dark rims
  const d = c.getImageData(0, 0, S, S).data, C = new Uint8Array(S * S * 4), A = new Uint8Array(S * S * 4); let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } r /= n; g /= n; b /= n;
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; C[i] = d[i] * a + r * (1 - a); C[i + 1] = d[i + 1] * a + g * (1 - a); C[i + 2] = d[i + 2] * a + b * (1 - a); A[i] = d[i + 3]; }
  const nt = new THREE.CanvasTexture(m.canvas); nt.flipY = false; nt.anisotropy = 4; nt.needsUpdate = true; return { color: coverMips(C, A, S, S, 2, 2, 0.5), normal: nt };
}

class TreeB {
  constructor() { this.p = []; this.n = []; this.u = []; this.t = []; }
  v(p, n, u, t) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u[0], u[1]); this.t.push(t[0], t[1], t[2], t[3]); }
  /** Spray card: base at P, growing along D, its face towards N, length L, width factor W, drooping by `bend` (m) at the tip. */
  card(P, D, N, L, cell, { W = 1, bend = 0, rows = null, ao = () => 1, crown, wind = 1, ph = 0, nk = 0.3 } = {}) {
    const H = rows ? HULL[cell].filter((_, i) => rows.includes(i)) : HULL[cell], [cx, cy] = CELL[cell], S = [D[1] * N[2] - D[2] * N[1], D[2] * N[0] - D[0] * N[2], D[0] * N[1] - D[1] * N[0]];
    const pt = ([y, x], ) => { const s = (x - 0.5) * L * W, f = y * L, b = bend * y * y; return [P[0] + D[0] * f + S[0] * s, P[1] + D[1] * f + S[1] * s - b, P[2] + D[2] * f + S[2] * s]; };
    const nr = (q) => { const c = crown(q), x = c[0] + N[0] * nk, y = c[1] + N[1] * nk, z = c[2] + N[2] * nk, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
    const uv = (y, x) => [(cx + 0.004 + x * 0.992) / 2, (cy + 0.996 - y * 0.992) / 2];
    for (let i = 1; i < H.length; i++) {
      const [y0, l0, r0] = H[i - 1], [y1, l1, r1] = H[i];
      const q = [[y0, l0], [y0, r0], [y1, r1], [y1, l1]].map((e) => { const p = pt(e); return { p, n: nr(p), u: uv(e[0], e[1]), t: [L * 0.05, ao(p, e[0]), wind * (0.35 + e[0] * 0.65), ph] }; });
      for (const k of [0, 1, 2, 0, 2, 3]) this.v(q[k].p, q[k].n, q[k].u, q[k].t);
    }
  }
  /** Tapered stem through [x, y, z, r] rings. uv: metres (bark tile set in the shader). */
  stem(R, seg, ao = () => 1) {
    let len = 0;
    for (let i = 1; i < R.length; i++) {
      const a = R[i - 1], b = R[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), circ = Math.max(1, Math.round((a[3] + b[3]) * PI / 0.55)) * 0.55;
      let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]].map((v) => v / (l || 1)); const up = Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0];
      let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const ul = Math.hypot(...u); u = u.map((v) => v / ul); const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      const at = (q, k, s) => { const an = (k / seg) * TAU, cs = Math.cos(an), sn = Math.sin(an), n = [u[0] * cs + w[0] * sn, u[1] * cs + w[1] * sn, u[2] * cs + w[2] * sn]; const p = [q[0] + n[0] * q[3], q[1] + n[1] * q[3], q[2] + n[2] * q[3]]; return { p, n, u: [(k / seg) * circ, len + s], t: [1, ao(p), 0, 0] }; };
      for (let k = 0; k < seg; k++) { const A = at(a, k, 0), B = at(a, k + 1, 0), C = at(b, k + 1, l), D = at(b, k, l); for (const q of [A, B, C, A, C, D]) this.v(q.p, q.n, q.u, q.t); }
      len += l;
    }
  }
  build() {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('aT', F(this.t, 4)); g.computeBoundingSphere();
    return g;
  }
}

/** Shape of one tree: shared by its near and mid geometry. H in metres, L = crown radius of the stems (the sprays reach ~0.6 m further). */
function shape(seed, { H = 20, base = 0.55, L = 1.9, r = 0.15, levels = 19, boughs = 5.4, sweep = 0.25, droop = 0.12, open = false, flat = 0.72 }) {
  const R = mulberry32(seed), axis = (y) => { const t = clamp(y / H, 0, 1); return [Math.sin(t * 2.2 + seed) * sweep * t * (1 - t) * 2.2, Math.cos(t * 1.7 + seed * 2) * sweep * t * (1 - t) * 2.2]; };
  const rad = (y) => { const t = clamp(y / H, 0, 1); return r * (Math.pow(1 - t, 0.82) * 0.97 + 0.03) * (1 + 0.55 * Math.exp(-y / (0.45 + r))); };
  // the crown is lumpy: a few bulges and gaps round the stem, different at every height
  const ph = [R() * TAU, R() * TAU, R() * TAU], lump = (az, t) => 1 + 0.2 * Math.sin(az * 2 + ph[0] + t * 9) + 0.16 * Math.sin(az * 3 + ph[1] - t * 13) + 0.12 * Math.sin(t * 31 + ph[2] + az);
  const prof = (t) => (0.16 + 0.84 * Math.pow(1 - t, flat)) * (t < 0.12 ? 0.6 + t * 3.3 : 1);
  const B = [], y0 = H * base;
  let az = R() * TAU;
  for (let i = 0; i < levels; i++) {
    const t = (i + 0.35) / levels, y = lerp(y0, H * 0.975, Math.pow(t, 0.95)), n = Math.max(3, Math.round(boughs * (1 - t * 0.42)));
    for (let k = 0; k < n; k++) {
      az += 2.39996 + (R() - 0.5) * 0.7;
      const l = L * prof(t) * lump(az, t) * (0.72 + R() * 0.5), el = lerp(-droop, 0.85, Math.pow(t, 1.5)) + (R() - 0.5) * 0.3;
      B.push({ y: y + (R() - 0.5) * 1.3 * (H * (1 - base)) / levels, az, l: clamp(l, 0.12, L * (r > 0.3 ? 1.4 : 1.22)), el, t, r: R(), r2: R(), r3: R() });
    }
  }
  return { H, base, L, r, axis, rad, B, R, y0, prof, open };
}
const dirOf = (az, el) => [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)];
/** Card frame: growing along (az, el), face turned by `roll` about that direction (0 = facing up, π/2 = standing on edge). */
const frame = (az, el, roll) => { const D = dirOf(az, el), rgt = [-Math.sin(az), 0, Math.cos(az)], up = [-(D[1] * rgt[2]), D[0] * rgt[2] - D[2] * rgt[0], D[1] * rgt[0]].map((v, i) => (i === 1 ? v : v)), c = Math.cos(roll), s = Math.sin(roll); if (up[1] < 0) for (let i = 0; i < 3; i++) up[i] = -up[i]; return [D, [0, 1, 2].map((i) => up[i] * c + rgt[i] * s)]; };
/** Soft crown normal (outward from the stem + up) and occlusion (dark inside and low in the crown). */
const crownOf = (S) => ({
  n: (p) => { const [ax, az] = S.axis(p[1]), x = p[0] - ax, z = p[2] - az, l = Math.hypot(x, z) || 1, k = Math.min(1, l / 0.7), t = clamp((p[1] - S.y0) / (S.H - S.y0), 0, 1); return [(x / l) * k * 0.9, 0.34 + 0.5 * t * t, (z / l) * k * 0.9]; },
  ao: (p, y = 0) => { const [ax, az] = S.axis(p[1]), d = Math.hypot(p[0] - ax, p[2] - az), t = clamp((p[1] - S.y0) / (S.H - S.y0), 0, 1), R = S.L * S.prof(t) + 0.55; return lerp(0.24, 1.12, Math.pow(clamp(d / R, 0, 1), 1.15)) * lerp(0.62, 1.1, Math.pow(t, 0.8)) * (0.86 + 0.14 * y); },
});

function deadTwigs(T, S, n, cards) {
  const { H, axis, rad, R } = S;
  for (let i = 0; i < n; i++) {
    const y = lerp(H * 0.12, S.y0 * 1.04, Math.pow(R(), 0.7)), a = R() * TAU, l = (0.18 + R() * 0.7) * (S.r > 0.3 ? 2 : 1), [x, z] = axis(y), d = dirOf(a, -0.12 + R() * 0.3), rr = rad(y) * 0.9;
    const p0 = [x + d[0] * rr, y, z + d[2] * rr], p1 = [p0[0] + d[0] * l, y + d[1] * l, p0[2] + d[2] * l]; T.stem([[...p0, 0.013], [...p1, 0.004]], 3, () => 0.75);
    if (cards && y > S.y0 * 0.75 && R() < 0.6) { const [D, N] = frame(a, -0.2 + R() * 0.3, (R() - 0.5) * 2.4); T.card(p1, D, N, 0.55 + R() * 0.35, 'd', { rows: [0, 2, 3], crown: () => [d[0] * 0.5, 0.7, d[2] * 0.5], ao: () => 0.62, bend: 0.14, wind: 0.6 }); }
  }
}

function nearTree(S) {
  const T = new TreeB(), C = crownOf(S), { H, axis, rad, R } = S, big = S.r > 0.3;
  const ys = [-0.6, 0, 0.35, 1, 2.4, 4.5, 7, 9.5, 12, 14.5, 17, 21, 26].filter((y) => y < H * 0.9).concat([H * 0.94, H]);
  T.stem(ys.map((y) => { const [x, z] = axis(Math.max(0, y)); return [x, y, z, rad(Math.max(0, y))]; }), big ? 14 : 9, (p) => lerp(1, 0.42, clamp((p[1] - S.y0) / (H * 0.12), 0, 1)) * lerp(0.72, 1, clamp(p[1] / 0.5, 0, 1)));
  deadTwigs(T, S, Math.round((S.open ? 6 : 20) * (big ? 1.6 : 1)), true);
  for (const b of S.B) {
    const [x, z] = axis(b.y), rr = rad(b.y) * 0.7, hd = dirOf(b.az, b.el), rise = 0.5 * (1 - b.t) + 0.1;            // the bough leaves the stem level or drooping, its end sweeps up
    const at = (f) => { const s = b.l * f; return [x + hd[0] * (rr + s), b.y + hd[1] * s + rise * s * f * 0.55, z + hd[2] * (rr + s)]; };
    if (big ? b.l > 1.2 : b.l > (S.open ? 0.95 : 1.05)) { const p = at(0), m = at(0.45), e = at(0.85), k = big ? 2.4 : 1; T.stem([[...p, 0.02 * (0.5 + b.l * 0.4) * k], [...m, 0.014 * k], [...e, 0.006]], big ? 4 : 3, () => 0.5); }
    // the bough itself (cell c), rolled any way round so that the crown has depth from every side
    const roll = (b.r - 0.5) * 2.7, cl = Math.min(2.5, b.l * 0.95 + 0.62), from = clamp(1 - (cl - 0.45) / (b.l + 0.01), 0.02, 1);
    { const [D, N] = frame(b.az, b.el + rise * 0.32, roll); T.card(at(from), D, N, cl, 'c', { rows: [0, 2, 3, 4], W: 0.74 + b.r2 * 0.2, bend: -rise * 0.14 * cl, ao: C.ao, crown: C.n, ph: b.r2 * 6.28 }); }
    // upturned sprays: one at the tip, more along the longer boughs
    const n = 1 + Math.floor(b.l / 0.72);
    for (let k = 0; k < n; k++) {
      const end = k === n - 1, f = end ? 0.68 + R() * 0.16 : lerp(0.25, 0.68, (k + R() * 0.6) / n), side = end ? (R() - 0.5) * 0.7 : (k % 2 ? 1 : -1) * (0.5 + R() * 0.6);
      const [D, N] = frame(b.az + side, b.el + rise * (0.5 + R() * 0.75) + R() * 0.35, (R() - 0.5) * 2.9);
      T.card(at(f), D, N, (0.7 + R() * 0.42) * (end ? 1 : 0.92) * (b.t > 0.85 ? 0.85 : 1), R() < 0.5 ? 'a' : 'b', { rows: [0, 2, 4], W: 0.6 + R() * 0.22, bend: -0.04, ao: C.ao, crown: C.n, ph: b.r3 * 6.28 });
    }
  }
  // leader: a few upright sprays close the tip
  const [tx, tz] = axis(H); for (let k = 0; k < 4; k++) { const [D, N] = frame(k * 1.57 + 0.4, 1.25, k); T.card([tx, H - 0.8 + k * 0.1, tz], D, N, 0.9, k % 2 ? 'a' : 'b', { rows: [0, 2, 4], W: 0.62, ao: () => 1.05, crown: C.n }); }
  return T.build();
}

/** Broadleaved tree: a short trunk that forks into a few limbs, those into boughs, leafy twigs at their ends in a loose dome. lv 0 near, 1 mid, 2 shadow. */
function broadTree(K, lv) {
  const T = new TreeB(), R = mulberry32(K.seed), { H, L, r } = K, c0 = [0, H * 0.6, 0], cards = [], limb = (P, az, el, len, rr, dep) => {
    const n = dep ? 3 : 4, Q = [[...P, rr]]; let [x, y, z] = P, e = el, a = az; for (let i = 1; i <= n; i++) { e += (dep ? 0.1 : 0.06) * (1 - e) + (R() - 0.5) * 0.24; a += (R() - 0.5) * 0.36; const d = dirOf(a, e), s = len / n; x += d[0] * s; y += d[1] * s; z += d[2] * s; Q.push([x, y, z, rr * (1 - 0.72 * i / n)]); }
    if (lv === 0 || dep === 0) T.stem(Q, lv ? 3 : dep ? 4 : 6, (p) => lerp(1, 0.6, clamp((p[1] - H * K.base) / (H * 0.22), 0, 1)));
    for (let i = 1; i <= n; i++) { const q = Q[i]; if (dep < 1) { const k = i === 1 ? 1 : 2; for (let j = 0; j < k; j++) limb(q.slice(0, 3), a + (j % 2 ? 1 : -1) * (0.7 + R() * 0.8), e * 0.55 + R() * 0.25, len * (0.52 - i * 0.05), q[3] * 0.6, 1); } if (dep || i >= n - 1) for (let j = 0; j < (i === n ? 5 : 3); j++) cards.push([q.slice(0, 3).map((v) => v + (R() - 0.5) * 0.3), a + (R() - 0.5) * 3.6, e * 0.4 + (R() - 0.4) * 1.5, R(), R()]); }
  };
  const fork = H * K.base, x1 = (R() - 0.5) * 0.5, z1 = (R() - 0.5) * 0.5; T.stem([[0, -0.6, 0, r * 1.5], [0, 0.25, 0, r * 1.18], [x1 * 0.5, fork * 0.5, z1 * 0.5, r], [x1, fork, z1, r * 0.86]], lv ? 5 : 9, (p) => lerp(0.72, 1, clamp(p[1], 0, 1)));
  for (let i = 0; i < K.limbs; i++) limb([x1, fork - 0.05, z1], i * TAU / K.limbs + R() * 0.7, i ? 0.72 + R() * 0.42 : 1.35, (H - fork) * (i ? 0.72 : 0.86) * (0.85 + R() * 0.25), r * 0.62, 0);
  const n = (p) => { const x = p[0] - c0[0], y = (p[1] - c0[1]) * 0.9 + H * 0.1, z = p[2] - c0[2], l = Math.hypot(x, y, z) || 1; return [x / l, y / l + 0.25, z / l]; }, ao = (p) => lerp(0.34, 1.12, Math.pow(clamp(Math.hypot(p[0] / L, (p[1] - c0[1]) / (H * 0.42), p[2] / L), 0, 1), 1.3)) * lerp(0.78, 1.08, clamp(p[1] / H, 0, 1)), step = [1, 2.8, 3.6][lv], big = [1, 1.45, 1.7][lv];
  for (let i = 0; i < cards.length; i += step) { const [P, az, el, a, b] = cards[Math.floor(i)], [D, N] = frame(az, el, (a - 0.5) * 3.0); T.card(P, D, N, K.leaf * (0.8 + b * 0.5) * big, 'efgh'[(a * 4) | 0], { W: 1, rows: lv ? [0, 1, 3] : [0, 1, 2, 3], bend: 0.12 * b * K.leaf, ao, crown: n, wind: 1.5, ph: b * 6.28, nk: 0.45 }); }
  return T.build();
}

/** thin = the caster of the shadow: half the boughs, wider. */
function midTree(S, thin = false) {
  const T = new TreeB(), C = crownOf(S), { H, axis, rad } = S, R = mulberry32(S.B.length * 7 + 5), big = S.r > 0.3;
  T.stem([-0.6, 1.2, H * 0.3, S.y0 + 1, H * 0.86].map((y) => { const [x, z] = axis(Math.max(0, y)); return [x, y, z, rad(Math.max(0, y)) * 1.05]; }), 5, (p) => lerp(1, 0.45, clamp((p[1] - S.y0) / 2, 0, 1)));
  const L = [...S.B].sort((a, b) => a.y - b.y), step = L.length / ((big ? 104 : S.open ? 60 : 46) * (thin ? 0.5 : 1));
  for (let i = 0; i < L.length; i += step) {
    const b = L[Math.floor(i)], [x, z] = axis(b.y), rise = 0.5 * (1 - b.t) + 0.1, len = (b.l * 1.0 + 0.95) * (big ? 0.72 : 1), o = big ? Math.max(0, b.l + 0.7 - len) : -0.1 * len, hd = dirOf(b.az, b.el), [D, N] = frame(b.az, b.el + rise * 0.45, (R() - 0.5) * 2.9);
    T.card([x + hd[0] * o, b.y + hd[1] * o, z + hd[2] * o], D, N, len, 'c', { rows: [0, 2, 4], W: thin ? 1.5 : 1.12, bend: -rise * 0.1, ao: C.ao, crown: C.n, ph: b.r2 * 6.28 });
  }
  const [tx, tz] = axis(H); for (let k = 0; k < 2; k++) { const a = k * 1.57 + R(), N = [Math.cos(a), 0.15, Math.sin(a)]; T.card([tx, H - 1.7, tz], [0, 1, 0], N, 1.85, 'c', { rows: [0, 2, 4], W: 0.75, ao: () => 1.03, crown: C.n }); }
  return T.build();
}

// ------------------------------------------------------------ materials
export const FU = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uLod: { value: new THREE.Vector4(24, 30, 74, 86) }, uBark: { value: null }, uBarkN: { value: null }, tTf: { value: null }, uTfM: { value: 0.3 } };   // uLod: near→mid band, mid→far band (metres / zoom)
const VHEAD = `attribute vec4 aT; varying vec4 vT; varying vec2 vBk; uniform float uTime; uniform vec3 uCam; uniform vec4 uLod;`;
const VBODY = (form) => `
  { vec3 ip = instanceMatrix[3].xyz; float cd = distance(ip, uCam); vT = aT; vBk = uv;
    float rnd = fract(sin(aT.w * 91.7 + ip.x * 3.1 + ip.z * 1.7) * 4375.85), a = smoothstep(uLod.x, uLod.y, cd), b = smoothstep(uLod.z, uLod.w, cd);      // every bough has its own moment to change over; stems change half way
    if (aT.x > 0.5) rnd = 0.5; bool keep = ${form === 'near' ? 'rnd >= a' : 'rnd < a && rnd >= b'};
    float sway = aT.z * (sin(uTime * 1.1 + ip.x * 0.31 + ip.z * 0.23 + aT.w) + 0.5 * sin(uTime * 2.7 + aT.w * 1.7)) * 0.022; transformed.x += sway; transformed.z += sway * 0.6; transformed.y -= abs(sway) * 0.3;
    if (!keep) transformed = vec3(0.0); }`;
/** Bark: weathered grey-brown, mossy towards the butt (uv.y = metres up the stem). */
const BARK = 'vec3 barkC(vec3 b, vec2 u, float n) { float l = dot(b, vec3(0.34, 0.4, 0.26)); vec3 c = mix(b * vec3(1.95, 2.1, 2.35), vec3(l) * vec3(2.75, 2.5, 2.2), 0.6); float m = smoothstep(2.6, 0.1, u.y) * smoothstep(0.35, 0.6, n) * 0.75; return mix(c * 1.34, vec3(0.55, 0.72, 0.22) * (l * 1.9 + 0.014), m); }';
/**
 * Tufts (房): a cedar crown is a heap of rounded bunches of shoots, a hand or two wide, bright on top and dark in between. Close by the
 * needles of the picture carry the look; further off, where they blur, every card is redrawn as tufts: a tile of 8 × 8 of them gives the
 * offset from the middle of the nearest tuft (→ a domed normal, so the sun models each one), its shoots drawn one by one and a number of its own.
 * A tuft is kept whole or dropped whole, by the picture at its middle: the outline of the tree is bunches of shoots, not a smooth blob.
 */
const TUFT_M = 1.5;               // the tile in metres
function tuftTex() {
  const S = 512, P = 10, C = S / P, R = mulberry32(415), px = [], py = [], id = [], d = new Uint8Array(S * S * 4), H = new Float32Array(S * S); for (let i = 0; i < P * P; i++) { px.push(0.5 + (R() - 0.5) * 0.86); py.push(0.5 + (R() - 0.5) * 0.86); id.push(R()); }
  // shoots: thin tapering strokes from the middle of every tuft outwards, dark ones behind, bright tips in front; what stays 0 is sky
  for (let lay = 0; lay < 3; lay++) for (let k = 0; k < P * P; k++) {
    const x0 = (k % P + px[k]) * C, y0 = ((k / P | 0) + py[k]) * C + C * 0.3, n = 8 - lay, ph = -PI / 2 + (R() - 0.5) * 0.7;      // the picture grows upwards (v from the top)
    for (let q = 0; q < n; q++) {
      const sp = (q / (n - 1) - 0.5) * 2, a = ph + sp * 1.15 + (R() - 0.5) * 0.3, L = C * (0.62 + R() * 0.5) * (1.1 - 0.45 * sp * sp) * (1.06 - lay * 0.12), bend = -sp * 0.85 + (R() - 0.5) * 0.3, w0 = C * (0.021 + R() * 0.014), tone = 0.42 + lay * 0.2 + R() * 0.18;
      for (let t = C * 0.05; t < L; t += 0.7) { const f = t / L, an = a + bend * f * f, cx = x0 + Math.cos(an) * t, cy = y0 + Math.sin(an) * t, w = w0 * (1.15 - f * f * 0.75) * (1 + 0.6 * Math.sin(t * 2.3 + q)), v = tone * (0.66 + 0.5 * f), r = Math.ceil(w); for (let v1 = -r; v1 <= r; v1++) for (let u1 = -r; u1 <= r; u1++) { if (u1 * u1 + v1 * v1 > w * w) continue; H[(((cy + v1) & (S - 1)) * S) + ((cx + u1) & (S - 1))] = v; } }
    }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = (x / S) * P, Y = (y / S) * P, i = X | 0, j = Y | 0; let f1 = 9, bx = 0, by = 0, b = 0;
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const k = ((j + v + P) % P) * P + ((i + u + P) % P), dx = X - (i + u + px[k]), dy = Y - (j + v + py[k]), l = dx * dx + dy * dy; if (l < f1) { f1 = l; bx = dx; by = dy; b = id[k]; } }
    const o = (y * S + x) * 4; d[o] = 128 + clamp(bx, -1, 1) * 127; d[o + 1] = 128 + clamp(by, -1, 1) * 127; d[o + 2] = Math.min(1, H[y * S + x]) * 255; d[o + 3] = b * 255;
  }
  let m = 0; for (const v of H) m += Math.min(1, v); FU.uTfM.value = m / (S * S);
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const TUFT = `uniform sampler2D tTf; uniform float uTfM; vec4 tf; float tfK, tfS;
  void tuft(sampler2D pic, vec2 uv, float L, float ph, inout vec4 lf) {      // uv in the atlas, L = length of the card in metres
    vec2 q = uv * 2.0 * L / ${TUFT_M.toFixed(1)} + ph * vec2(0.37, 0.73), g = vec2(length(dFdx(uv)), length(dFdy(uv))) * 2048.0; tf = texture2D(tTf, q); tf.xy = tf.xy * 2.0 - 1.0; float lv = log2(max(min(g.x, g.y) * 0.75 + max(g.x, g.y) * 0.25, 0.001)); tfK = smoothstep(1.2, 3.0, lv);
    vec2 c0 = floor(uv * 2.0) * 0.5, cu = clamp(uv - tf.xy * ${(TUFT_M / 20).toFixed(5)} / L, c0 + 0.012, c0 + 0.488); float keep = smoothstep(0.34, 0.56, textureLod(pic, cu, 4.6).a), r = length(tf.xy * vec2(2.3, 0.72)), far = smoothstep(4.9, 7.0, lv);
    // the shoots thin out towards the rim of a bough; where the picture has blurred away completely only the round of the tuft is left
    float hole = mix(smoothstep(uTfM - 0.1, uTfM + 0.05, tf.z), smoothstep(1.12, 0.8, r), far * 0.7); lf.a = mix(lf.a, min(keep, hole), tfK);
    tfS = clamp((tf.z - uTfM) * 1.5 + 0.5, 0.0, 1.3); lf.rgb *= mix(1.0, mix(0.4, 1.4, tfS) * (0.84 + 0.34 * tf.w), 0.3 + 0.7 * tfK);
  }
  vec3 tuftN(vec3 N, vec3 P, vec2 uv) {
    vec3 q0 = dFdx(P), q1 = dFdy(P); vec2 s0 = dFdx(uv), s1 = dFdy(uv); float k = s0.x * s1.y - s1.x * s0.y < 0.0 ? -1.0 : 1.0; vec3 T = (q0 * s1.y - q1 * s0.y) * k, B = (q1 * s0.x - q0 * s1.x) * k; float l = max(max(dot(T, T), dot(B, B)), 1e-20);
    return normalize(N + (T * tf.x + B * tf.y) * inversesqrt(l) * (0.35 + 0.75 * tfK));
  }`;

function treeMat(tex, nrm, form, leaf = false) {
  const m = new THREE.MeshStandardMaterial({ map: tex, normalMap: nrm, roughness: 0.86, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.5, color: '#ffffff' });
  m.normalScale.set(0.7, -0.7);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, FU, { tNz: GU.tNz });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VHEAD).replace('#include <begin_vertex>', '#include <begin_vertex>' + VBODY(form));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vT; varying vec2 vBk; uniform sampler2D uBark, uBarkN, tNz; ${BARK} ${TUFT}`)
      .replace('#include <map_fragment>', `
        if (vT.x > 0.5) { vec3 bk = texture2D(uBark, vBk / vec2(1.1, 1.6)).rgb; diffuseColor.rgb = barkC(bk, vBk, texture2D(tNz, vBk * vec2(0.5, 0.21)).z) * vT.y; }
        else { vec4 lf = texture2D(map, vMapUv); ${leaf ? 'tf = vec4(0.0); tfK = 0.0; diffuseColor *= vec4(lf.rgb * vec3(1.12, 1.1, 0.9) * vT.y, lf.a);' : 'tuft(map, vMapUv, vT.x * 20.0, vT.w, lf); diffuseColor *= vec4(lf.rgb * vec3(1.32, 1.14, 0.98) * vT.y, lf.a);'} }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n if (vT.x > 0.5) diffuseColor.rgb /= max(vColor.rgb, vec3(0.05));')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if (vT.x < 0.5) { normal = normalize(vNormal); tbn = getTangentFrame(-vViewPosition, normal, vNormalMapUv); }')
      .replace('#include <normal_fragment_maps>', `vec3 mapN = (vT.x > 0.5 ? texture2D(uBarkN, vBk / vec2(1.1, 1.6)).xyz : texture2D(normalMap, vNormalMapUv).xyz) * 2.0 - 1.0; mapN.xy *= normalScale; normal = normalize(tbn * mapN); if (vT.x < 0.5) normal = tuftN(normal, -vViewPosition, vMapUv);`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        void RE_Direct_Sugi( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          float nl = dot(geometryNormal, directLight.direction), leaf = 1.0 - step(0.5, vT.x);
          float w = mix(saturate(nl), saturate((nl + 0.35) / 1.35), leaf);
          float thr = leaf * (0.18 * saturate(-nl + 0.2) + 0.75 * pow(saturate(dot(geometryViewDir, -directLight.direction)), 4.0) * saturate(0.6 - nl * 0.5)) * vT.y;
          vec3 c = material.diffuseColor;
          reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * (w * c + thr * c * vec3(1.55, 1.7, 0.7));
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Sugi`);
  };
  m.customProgramCacheKey = () => (leaf ? 'dm_leaf_' : 'dm_sugi_') + form;
  return patchAir(m, false);
}
function treeDepth(tex) {   // shadows: every caster uses the mid geometry, no fading
  const m = new THREE.MeshDepthMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aT; varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vK = aT.x;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK;').replace('#include <map_fragment>', 'if (vK < 0.5) diffuseColor.a = texture2D(map, vMapUv).a;');
  };
  m.customProgramCacheKey = () => 'dm_sugiD';
  return m;
}

// ------------------------------------------------------------ impostors
const AZ = 8, EL = 4, FW = 128, FH = 256, ELEV = [0, 0.34, 0.75, 1.2];           // frames: azimuth × elevation (radians)
const BOXW = 0.36, BOXH = 1.1, LEAFW = 2.6;                                                    // capture box, × tree height

const BAKE_V = `attribute vec4 aT; varying vec4 vT; varying vec2 vU; varying vec3 vN, vP; void main(){ vT = aT; vU = uv; vN = normal; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BAKE_F = `uniform sampler2D map, uBark, tNz; uniform int uMode; uniform bool uLeaf; varying vec4 vT; varying vec2 vU; varying vec3 vN, vP; ${BARK} ${TUFT}
  void main(){ vec4 c; vec3 N = normalize(vN); if (vT.x > 0.5) c = vec4(barkC(texture2D(uBark, vU / vec2(1.1, 1.6)).rgb, vU, 0.5) * vT.y, 1.0); else { vec4 lf = texture2D(map, vU); if (uLeaf) { tf = vec4(0.0); tfK = 0.0; } else { tuft(map, vU, vT.x * 20.0, vT.w, lf); N = tuftN(N, vP, vU); } c = lf; if (c.a < 0.5) discard; c.rgb *= vec3(1.32, 1.14, 0.98) * vT.y; }
    if (uMode == 0) gl_FragColor = vec4(pow(clamp(c.rgb, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0); else gl_FragColor = vec4(N * 0.5 + 0.5, 1.0); }`;

/** Photograph the near trees from every frame direction into a colour + normal atlas (once). */
function bakeImpostors(renderer, geos, heights, tex, bark) {
  const V = geos.length, W = AZ * FW, H = EL * FH * V, SS = 3;
  const mk = () => { const t = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); return t; };
  const big = new THREE.WebGLRenderTarget(FW * SS, FH * SS, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const color = mk(), normal = mk(), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera();
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, uBark: { value: bark }, tNz: GU.tNz, tTf: FU.tTf, uTfM: FU.uTfM, uMode: { value: 0 }, uLeaf: { value: false } }, vertexShader: BAKE_V, fragmentShader: BAKE_F, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geos[0], mat); mesh.frustumCulled = false; scene.add(mesh);
  const down = new THREE.ShaderMaterial({ uniforms: { t: { value: big.texture }, px: { value: new THREE.Vector2(1 / (FW * SS), 1 / (FH * SS)) }, bg: { value: new THREE.Vector3() } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D t; uniform vec2 px; uniform vec3 bg; varying vec2 vU; void main(){ vec4 s = vec4(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec4 c = texture2D(t, vU + vec2(float(x), float(y)) * px); s += vec4(c.rgb * c.a, c.a); } gl_FragColor = vec4(s.a > 0.0 ? s.rgb / s.a : bg, s.a / 9.0); }` });
  const qs = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), down), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  const keep = { rt: renderer.getRenderTarget(), ac: renderer.autoClear, cc: renderer.getClearColor(new THREE.Color()), ca: renderer.getClearAlpha(), sh: renderer.shadowMap.enabled, tm: renderer.toneMapping };
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = false; renderer.setClearColor(0x000000, 0);
  for (const rt of [color, normal]) { renderer.setRenderTarget(rt); renderer.clear(); }
  for (let v = 0; v < V; v++) {
    mesh.geometry = geos[v]; const wide = v > 3 ? LEAFW : 1; mat.uniforms.uLeaf.value = v > 3; mat.uniforms.map.value = v > 3 ? ASSET.leaf.color : tex; const h = heights[v], hw = h * BOXW * wide / 2, hh = h * BOXH / 2;
    Object.assign(cam, { left: -hw, right: hw, top: hh, bottom: -hh, near: 0.1, far: h * 4 }); cam.updateProjectionMatrix();
    for (let e = 0; e < EL; e++) for (let a = 0; a < AZ; a++) {
      const an = (a / AZ) * TAU, ce = Math.cos(ELEV[e]), D = h * 2; cam.position.set(Math.sin(an) * ce * D, h / 2 + Math.sin(ELEV[e]) * D, Math.cos(an) * ce * D); cam.up.set(0, 1, 0); cam.lookAt(0, h / 2, 0);
      for (const [mode, rt] of [[0, color], [1, normal]]) {
        mat.uniforms.uMode.value = mode; renderer.autoClear = true; renderer.setRenderTarget(big); renderer.render(scene, cam);
        down.uniforms.bg.value.set(...(mode ? [0.5, 0.75, 0.5] : [0.2, 0.26, 0.14])); renderer.autoClear = false;
        rt.viewport.set(a * FW, (v * EL + e) * FH, FW, FH); rt.scissor.copy(rt.viewport); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(qs, qc);
      }
    }
  }
  for (const rt of [color, normal]) { rt.viewport.set(0, 0, W, H); rt.scissor.copy(rt.viewport); rt.scissorTest = false; renderer.setRenderTarget(rt); renderer.setRenderTarget(null); }
  renderer.setRenderTarget(keep.rt); renderer.autoClear = keep.ac; renderer.setClearColor(keep.cc, keep.ca); renderer.shadowMap.enabled = keep.sh; renderer.toneMapping = keep.tm;
  big.dispose(); mat.dispose(); down.dispose(); quad.geometry.dispose();
  return { color, normal, V };
}

function impostorMat(at) {
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, FU, { tC: { value: at.color.texture }, tN: { value: at.normal.texture } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 iPos; attribute vec4 iPar; uniform vec3 uCam; uniform vec4 uLod;
      varying vec2 vQ; varying vec4 vF; varying float vFx; varying float vIn; varying vec2 vYaw; varying float vTint;
      const float EL[4] = float[4](${ELEV.map((e) => e.toFixed(3)).join(',')});`)
      .replace('#include <begin_vertex>', `
        float H = iPos.w; vec3 ctr = vec3(iPos.x, iPos.y + H * 0.5, iPos.z), toC = uCam - ctr; float cd = distance(iPos.xyz, uCam); vIn = iPar.w < 0.0 ? 1.0 : smoothstep(uLod.z, uLod.w, cd);
        vec3 f = normalize(toC), r = normalize(vec3(f.z, 0.0, -f.x)), u = cross(f, r);
        vec3 transformed = ctr + (r * position.x * ${(BOXW / 2).toFixed(4)} * (iPar.z > 3.5 ? ${LEAFW.toFixed(1)} : 1.0) * iPar.y + u * position.y * ${(BOXH / 2).toFixed(4)}) * H; if (vIn <= 0.0) transformed = vec3(0.0);
        float el = clamp(asin(clamp(f.y, -1.0, 1.0)), 0.0, EL[3]), k = el < EL[1] ? el / EL[1] : el < EL[2] ? 1.0 + (el - EL[1]) / (EL[2] - EL[1]) : 2.0 + (el - EL[2]) / (EL[3] - EL[2]);
        float a = atan(f.x, f.z) - iPar.x, az = mod(floor(a / ${(TAU / AZ).toFixed(6)} + 0.5), ${AZ}.0);
        vQ = position.xy * 0.5 + 0.5; float e0 = min(floor(k), ${EL - 1}.0), e1 = min(e0 + 1.0, ${EL - 1}.0); vF = vec4(az, iPar.z * ${EL}.0 + e0, az, iPar.z * ${EL}.0 + e1); vFx = k - e0; vYaw = vec2(cos(iPar.x), sin(iPar.x)); vTint = abs(iPar.w);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tC, tN; varying vec2 vQ; varying vec4 vF; varying float vFx; varying float vIn; varying vec2 vYaw; varying float vTint;
      vec2 cellUv(vec2 c){ return (c + clamp(vQ, 0.004, 0.996)) / vec2(${AZ}.0, ${(EL * at.V).toFixed(1)}); }`)
      .replace('#include <map_fragment>', `        vec2 dq = fwidth(vQ) * vec2(${FW}.0, ${FH}.0); float lod = clamp(log2(max(dq.x, dq.y)) - 0.35, 0.0, 4.0);
        vec2 uA = cellUv(vF.xy), uB = cellUv(vF.zw); vec4 cA = textureLod(tC, uA, lod), cB = textureLod(tC, uB, lod), c = mix(cA, cB, vFx);
        if (c.a < mix(0.97, mix(0.46, 0.2, lod * 0.25), smoothstep(0.0, 1.0, vIn))) discard;
        if (vTint > 1.5) { float b = fract(vTint); diffuseColor.rgb = pow(c.rgb, vec3(2.2)) * (b < 0.62 ? vec3(0.95 + b * 0.4, 1.0, 0.85) : b < 0.88 ? vec3(1.75, 1.2, 0.5) : vec3(2.1, 0.86, 0.5)) * (0.75 + 0.45 * fract(b * 7.0)); } else
        diffuseColor.rgb = pow(c.rgb, vec3(2.2)) * vec3(0.92 + 0.3 * fract(vTint * 7.0), 1.0, 0.86 + 0.2 * fract(vTint * 13.0)) * (0.78 + 0.4 * fract(vTint * 3.0));`)
      .replace('#include <normal_fragment_begin>', `float faceDirection = 1.0; vec3 nO = mix(textureLod(tN, uA, lod).xyz, textureLod(tN, uB, lod).xyz, vFx) * 2.0 - 1.0;
        vec3 normal = normalize((viewMatrix * vec4(vYaw.x * nO.x + vYaw.y * nO.z, nO.y, -vYaw.y * nO.x + vYaw.x * nO.z, 0.0)).xyz); vec3 nonPerturbedNormal = normal;`)
      .replace('#include <normal_fragment_maps>', '');
  };
  m.customProgramCacheKey = () => 'dm_impostor' + at.V;
  return patchAir(m, false);
}

// ------------------------------------------------------------ the forest
const KINDS = [
  { H: 21, base: 0.56, L: 1.55, r: 0.15, seed: 3, levels: 17 }, { H: 19, base: 0.48, L: 1.7, r: 0.145, seed: 8, sweep: 0.4, levels: 17 },          // plantation
  { H: 17, base: 0.13, L: 2.35, r: 0.17, seed: 21, levels: 25, boughs: 5.6, droop: 0.16, open: true, flat: 0.8 },            // edge of the forest / open ground
  { H: 34, base: 0.32, L: 4.6, r: 0.62, seed: 33, levels: 27, boughs: 7.5, sweep: 0.6, droop: 0.2, open: true, flat: 0.55 },  // the shrine's sacred cedar
  { H: 11, base: 0.24, L: 4.1, r: 0.17, seed: 51, limbs: 5, leaf: 1.25, broad: true }, { H: 7.5, base: 0.16, L: 2.9, r: 0.1, seed: 64, limbs: 6, leaf: 0.95, broad: true },      // oaks and cherries, maples
];
let ASSET = null, assetP = null, SHARED = null;

/** Textures of the forest (idempotent). */
export function loadForest(half = false) {
  loadGround(half); FU.tTf.value ||= tuftTex();      // the shared noise texture lives there
  assetP ||= Promise.all([cutout('sugi', { half }), plainTex('dam_plants/sugi_normal.webp'), plainTex('sugi_bark/color.jpg', { srgb: true, repeat: true, aniso: 8 }), plainTex('sugi_bark/normal.jpg', { repeat: true, aniso: 8 })])
    .then(([color, normal, bark, barkN]) => { FU.uBark.value = bark; FU.uBarkN.value = barkN; return (ASSET = { color, normal, bark, barkN, leaf: leafAtlas() }); });
  return assetP;
}

export const forestReady = () => !!ASSET;

const CAP = { near: [700, 700, 500, 6, 160, 160], mid: [2600, 2600, 1600, 8, 500, 500], shadow: [900, 900, 700, 6, 300, 300] };   // instance buffers per kind
const _f = new THREE.Frustum(), _fs = new THREE.Frustum(), _m = new THREE.Matrix4(), _p = new THREE.Matrix4(), _s = new THREE.Sphere();

/**
 * Trees: [{ x, y, z, h, w (crown width factor), yaw, kind (0/1 plantation, 2 edge, 3 giant) }], far: the same, impostors only.
 * update() picks, tree by tree, what is inside the view and which form it takes; only those instances reach the GPU.
 */
export class Forest {
  constructor(renderer, trees, far, { quality = 'medium' } = {}) {
    this.group = new THREE.Group(); this.chunks = []; this.q = quality;
    if (!SHARED) {
      const S = KINDS.map((k) => (k.broad ? k : shape(k.seed, k))), near = S.map((s) => (s.broad ? broadTree(s, 0) : nearTree(s))), mid = S.map((s) => (s.broad ? broadTree(s, 1) : midTree(s))), thin = S.map((s) => (s.broad ? broadTree(s, 2) : midTree(s, true))), lf = ASSET.leaf;
      SHARED = { S, near, mid, thin, nearM: treeMat(ASSET.color, ASSET.normal, 'near'), midM: treeMat(ASSET.color, ASSET.normal, 'mid'), depth: treeDepth(ASSET.color), nearL: treeMat(lf.color, lf.normal, 'near', true), midL: treeMat(lf.color, lf.normal, 'mid', true), depthL: treeDepth(lf.color) };
      SHARED.at = bakeImpostors(renderer, near, KINDS.map((k) => k.H), ASSET.color, ASSET.bark); SHARED.impM = impostorMat(SHARED.at);
    }
    const G = SHARED, SIZE = 20, map = new Map(), O = new THREE.Object3D(), R = mulberry32(17), N = trees.length;
    // per tree: matrix, tint, centre + radius of its bounds
    const M = this.M = new Float32Array(N * 16), C = this.C = new Float32Array(N * 3), B = this.B = new Float32Array(N * 4), kind = this.kind = new Uint8Array(N);
    trees.forEach((t, i) => {
      const s = t.h / KINDS[t.kind].H, b = t.tint ?? (t.tint = R()), g = 0.78 + 0.4 * ((b * 3) % 1); kind[i] = t.kind;
      O.position.set(t.x, t.y, t.z); { const q = ((b * 17) % 1) * TAU, e = (t.kind < 3 ? 0.035 : t.kind === 3 ? 0 : 0.09) * ((b * 29) % 1); O.rotation.set(Math.sin(q) * e, t.yaw, Math.cos(q) * e); }      // nothing in a wood stands quite upright
       O.scale.set(s * t.w, s, s * t.w); O.updateMatrix(); O.matrix.toArray(M, i * 16);
      if (t.kind > 3) { const k = 0.75 + 0.45 * ((b * 7) % 1), q = b < 0.62 ? [0.95 + b * 0.4, 1, 0.85] : b < 0.88 ? [1.75, 1.2, 0.5] : [2.1, 0.86, 0.5]; C.set(q.map((v) => v * k), i * 3); } else C.set([(0.92 + 0.3 * ((b * 7) % 1)) * g, g, (0.86 + 0.2 * ((b * 13) % 1)) * g], i * 3); B.set([t.x, t.y + t.h * 0.5, t.z, t.h * 0.5 + (t.kind >= 3 ? 4 : 1.6)], i * 4);
      const k = Math.floor((t.x + 400) / SIZE) + ':' + Math.floor((t.z + 400) / SIZE); (map.get(k) || map.set(k, []).get(k)).push(i);
    });
    for (const l of map.values()) { const c = { x: 0, y: 0, z: 0, r: 0, d: 0, l: Uint32Array.from(l) }; for (const i of l) { c.x += B[i * 4] / l.length; c.y += B[i * 4 + 1] / l.length; c.z += B[i * 4 + 2] / l.length; } for (const i of l) c.r = Math.max(c.r, Math.hypot(B[i * 4] - c.x, B[i * 4 + 1] - c.y, B[i * 4 + 2] - c.z) + B[i * 4 + 3]); this.chunks.push(c); }
    const mk = (geo, mat, cap, shadow) => {
      const m = new THREE.InstancedMesh(geo, mat, cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = shadow; m.n = 0; this.group.add(m);
      if (shadow) { m.customDepthMaterial = mat === G.midL ? G.depthL : G.depth; m.onBeforeShadow = () => { m.count = m.n; }; m.onAfterShadow = () => { m.count = 0; }; }   // drawn in the shadow pass only
      return m;
    };
    this.near = G.near.map((g, k) => mk(g, k > 3 ? G.nearL : G.nearM, CAP.near[k], false)); this.mid = G.mid.map((g, k) => mk(g, k > 3 ? G.midL : G.midM, CAP.mid[k], false)); this.shadow = G.thin.map((g, k) => mk(g, k > 3 ? G.midL : G.midM, CAP.shadow[k], true));
    // impostors: one instanced quad for everything (near trees collapse in the vertex shader until they are far enough)
    const all = [...trees.map((t) => [t, 1]), ...far.map((t) => [t, -1])], g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('normal', q.attributes.normal); g.setAttribute('uv', q.attributes.uv);
    const iPos = new Float32Array(all.length * 4), iPar = new Float32Array(all.length * 4);
    all.forEach(([t, s], i) => { iPos.set([t.x, t.y, t.z, t.h], i * 4); iPar.set([t.yaw, t.w, t.kind, s * (0.001 + (t.tint ?? R()) * 0.998 + (t.kind > 3 ? 2 : 0))], i * 4); });
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(iPos, 4)); g.setAttribute('iPar', new THREE.InstancedBufferAttribute(iPar, 4)); g.instanceCount = all.length;
    const im = new THREE.Mesh(g, G.impM); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; this.group.add(im); this.imp = im;
    this.count = all.length;
  }

  _put(m, i) { const n = m.n; if (n >= m.instanceMatrix.count) return; m.instanceMatrix.array.set(this.M.subarray(i * 16, i * 16 + 16), n * 16); m.instanceColor.array.set(this.C.subarray(i * 3, i * 3 + 3), n * 3); m.n = n + 1; }

  update(dt, camera, sun = null, V = null) {
    const cam = camera.position, L = FU.uLod.value, zoom = clamp(0.7265 / Math.tan((camera.fov * PI) / 360), 1, 4.5), k = zoom * (this.q === 'high' ? 1.3 : this.q === 'low' ? 0.55 : 1);
    FU.uTime.value += dt; FU.uCam.value.copy(cam); L.set(19 * k, 24 * k, 46 * k, 56 * k);
    camera.updateMatrixWorld(); _p.copy(camera.projectionMatrix); _p.elements[0] *= 0.9; _p.elements[5] *= 0.9; _f.setFromProjectionMatrix(_m.multiplyMatrices(_p, camera.matrixWorldInverse));   // 10 % wider than the view
    const sh = sun?.castShadow && sun.shadow.camera; if (sh) _fs.setFromProjectionMatrix(_m.multiplyMatrices(sh.projectionMatrix, sh.matrixWorldInverse));
    for (const a of [this.near, this.mid, this.shadow]) for (const m of a) m.n = 0;
    const B = this.B, K = this.kind, far = L.w; for (const c of this.chunks) c.d = Math.hypot(cam.x - c.x, cam.y - c.y, cam.z - c.z); this.chunks.sort((a, b) => a.d - b.d);
    for (const c of this.chunks) {
      const reach = c.d - c.r < far; _s.center.set(c.x, c.y, c.z); _s.radius = c.r + 1;
      const v = reach && _f.intersectsSphere(_s) && (!V || V.sees(c.x, c.y, c.z, c.r + 1)), s = sh && c.d - c.r < 130 && _fs.intersectsSphere(_s); if (!v && !s) continue;
      for (const i of c.l) {
        const o = i * 4; _s.center.set(B[o], B[o + 1], B[o + 2]); _s.radius = B[o + 3];
        if (v && _f.intersectsSphere(_s) && (!V || V.sees(_s.center.x, _s.center.y, _s.center.z, _s.radius))) { const e = this.M, d = Math.hypot(cam.x - e[i * 16 + 12], cam.y - e[i * 16 + 13], cam.z - e[i * 16 + 14]); if (d < L.y) this._put(this.near[K[i]], i); if (d > L.x && d < far) this._put(this.mid[K[i]], i); }
        if (s && _fs.intersectsSphere(_s)) this._put(this.shadow[K[i]], i);
      }
    }
    for (const [a, sm] of [[this.near, 0], [this.mid, 0], [this.shadow, 1]]) for (const m of a) { if (!sm) m.count = m.n; m.visible = m.n > 0; if (m.n) for (const [at, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { at.clearUpdateRanges(); at.addUpdateRange(0, m.n * w); at.needsUpdate = true; } }
  }
}
