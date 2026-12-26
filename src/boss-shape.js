// ============================================================
// GREYZONE — one large shape for every boss that could be mistaken for his escorts at 25 m.
//  轟鉄 the two gas bottles of a welder above the shoulders and a mantle of dark red canvas · 金剛 a riot plate standing up behind head and neck ·
//  山鳴 a carrying frame with a crate of explosives above the shoulders · 月蝕 the black disc of an antenna behind the helmet
//  (朧: the wide hem of the coat is part of the clothes, see chars/wardrobe.js).
// Everything is fixed to a bone (boss-kit.js wearProp) and stops bullets where it is seen (`plate`, chars/hitbox.js).
// ============================================================
import * as THREE from 'three';
import { kitAdd, BONE as B, S3, piece, wearProp } from './boss-kit.js';

/** Canvas laid round back and shoulders, open in front: from the neck down to a torn hem. */
function mantle() {
  const NA = 56, NV = 10, P = [], I = [], at = (i, j) => {
    const t = i / NA * 2 - 1, a = Math.PI + t * 2.15, v = j / NV, sh = 1 - (1 - Math.min(1, v / 0.42)) ** 2, torn = 0.030 * Math.sin(i * 2.7) * Math.sin(i * 0.83 + 1), q = 0.012 * v * Math.cos(i * 1.12) + 0.006 * v * Math.cos(i * 2.3 + 1);
    const rx = 0.125 + 0.310 * sh + 0.030 * v + q, rz = 0.105 + 0.105 * sh + 0.055 * v + q; return [Math.sin(a) * rx, 1.525 - 0.075 * sh - 0.27 * v - (v > 0.85 ? torn : 0) + 0.02 * Math.cos(a), Math.cos(a) * rz - 0.02];
  };
  for (const s of [0, 1]) for (let i = 0; i <= NA; i++) for (let j = 0; j <= NV; j++) { const p = at(i, j), l = Math.hypot(p[0], p[2] + 0.02) || 1; P.push(p[0] - s * 0.008 * p[0] / l, p[1] - s * 0.004, p[2] - s * 0.008 * (p[2] + 0.02) / l); }
  const n = (NA + 1) * (NV + 1); for (const s of [0, 1]) for (let i = 0; i < NA; i++) for (let j = 0; j < NV; j++) { const a = s * n + i * (NV + 1) + j, b = a + NV + 1; s ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1); }
  for (let i = 0; i < NA; i++) { const a = i * (NV + 1) + NV, b = a + NV + 1; I.push(a, a + n, b, b, a + n, b + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const out = [piece(g, 0x35100d)]; for (const x of [-1, 1]) out.push(piece(S3.cyl(0.026, 0.026, 0.012), 0x6b665e, 'm', x * 0.105, 1.462, 0.088, 1.2, 0, 0)); 
  for (const [x, c, h] of [[-0.135, 0x23262a, 0.50], [0.135, 0x5b1a14, 0.44]]) { const y = 1.27; out.push(piece(S3.lathe([[0, 0], [0.060, 0.004], [0.066, 0.016], [0.066, h - 0.06], [0.054, h - 0.022], [0.028, h], [0.022, h + 0.012]], 22), c, 's', x, y, -0.300), piece(S3.cyl(0.020, 0.022, 0.05, 12), 0x8a7440, 'm', x, y + h + 0.030, -0.300), piece(S3.cyl(0.026, 0.026, 0.014, 8), 0x77736a, 'm', x, y + h + 0.062, -0.300), piece(S3.cyl(0.0675, 0.0675, 0.022, 22), 0x8f8a7c, 's', x, y + h - 0.105, -0.300)); }
  for (const y of [1.36, 1.56]) out.push(piece(S3.box(0.41, 0.030, 0.150, 0.010), 0x2a2622, 's', 0, y, -0.295)); out.push(piece(S3.tube([[-0.135, 1.80, -0.300], [-0.05, 1.88, -0.31], [0.05, 1.86, -0.31], [0.135, 1.75, -0.300]], 0.009), 0x17181a)); return out;
}
/** Steel behind the head: a bent plate, dented, with a rolled edge and one ochre bar. */
function shield() {
  const g = new THREE.BoxGeometry(0.60, 0.44, 0.014, 24, 14, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), cut = 1 - Math.sqrt(1 - Math.min(0.96, (Math.max(0, y - 0.02) / 0.215) ** 2) * 0.72); p.setX(i, x * (1 - cut)); p.setZ(i, p.getZ(i) + 1.15 * x * x + 0.010 * Math.sin(x * 23 + 2) * Math.sin(y * 17)); } g.computeVertexNormals();
  const out = [piece(g, 0x4a4e3a, 's', 0, 1.60, -0.290)], bar = new THREE.BoxGeometry(0.50, 0.050, 0.018, 20, 1, 1), q = bar.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) + 1.15 * q.getX(i) ** 2); bar.computeVertexNormals(); out.push(piece(bar, 0xa06c20, 's', 0, 1.655, -0.290));
  for (const x of [-0.17, 0.17]) { out.push(piece(S3.box(0.034, 0.40, 0.020, 0.004), 0x1d1f1a, 's', x, 1.44, -0.275)); for (const y of [1.46, 1.55, 1.71]) out.push(piece(S3.cyl(0.013, 0.013, 0.05, 10), 0x77736a, 'm', x, y, -0.265, Math.PI / 2)); }
  for (const x of [-1, 1]) out.push(piece(S3.box(0.012, 0.22, 0.030, 0.004), 0x5b584f, 'm', x * 0.300, 1.49, -0.290 + 0.110, 0, x * 0.6, 0)); return out;
}
/** Two ash poles, cross bars, a wooden crate with rope handles, a coil of fuse on top. */
function frame() {
  const W = 0x7a5a34, D = 0x5a3f22, R = 0x9c8a5e, out = [], z = -0.335; for (const x of [-0.17, 0.17]) out.push(piece(S3.cyl(0.015, 0.017, 1.02, 10), D, 's', x, 1.40, -0.215)); for (const y of [1.06, 1.38, 1.86]) out.push(piece(S3.cyl(0.012, 0.012, 0.40, 8), D, 's', 0, y, -0.215, 0, 0, Math.PI / 2));
  for (let k = 0; k < 4; k++) { const y = 1.545 + k * 0.078; out.push(piece(S3.box(0.52, 0.074, 0.016, 0.004), k % 2 ? W : 0x84633a, 's', 0, y, z - 0.105), piece(S3.box(0.52, 0.074, 0.016, 0.004), k % 2 ? 0x84633a : W, 's', 0, y, z + 0.105)); for (const x of [-1, 1]) out.push(piece(S3.box(0.016, 0.074, 0.20, 0.004), W, 's', x * 0.250, y, z)); }
  out.push(piece(S3.box(0.54, 0.018, 0.235, 0.004), 0x6d5130, 's', 0, 1.826, z), piece(S3.box(0.52, 0.016, 0.21, 0.004), D, 's', 0, 1.508, z)); for (const x of [-0.215, 0.215]) for (const s of [-1, 1]) out.push(piece(S3.box(0.045, 0.31, 0.014, 0.003), D, 's', x, 1.662, z + s * 0.119)); for (const s of [-1, 1]) out.push(piece(S3.box(0.30, 0.055, 0.004, 0.001), 0x8a2f22, 's', 0, 1.66, z + s * 0.1155));
  for (const x of [-1, 1]) out.push(piece(S3.tor(0.045, 0.007, Math.PI), R, 's', x * 0.262, 1.70, z, 0, Math.PI / 2, Math.PI)); for (let k = 0; k < 3; k++) out.push(piece(S3.tor(0.085 - k * 0.006, 0.010), 0x9a7a24, 's', 0.10, 1.846 + k * 0.017, z, Math.PI / 2)); return out;
}
/** A flat black dish with a thin red rim, on a short mast above the life support pack: the eclipse. */
function disc() {
  const y = 1.70, z = -0.47, out = [piece(S3.lathe([[0, -0.012], [0.20, -0.008], [0.335, 0.012], [0.350, 0.026], [0.342, 0.034], [0.20, 0.012], [0, 0.006]], 48), 0x15141a, 's', 0, y, z, Math.PI / 2), piece(S3.tor(0.347, 0.0075), 0x7a1712, 's', 0, y, z + 0.026), piece(S3.cyl(0.030, 0.042, 0.05), 0x3a393e, 'm', 0, y, z - 0.03, Math.PI / 2), piece(S3.box(0.10, 0.34, 0.05, 0.012), 0x2a2930, 's', 0, 1.50, z - 0.045)];
  for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + k * 2.0944; out.push(piece(S3.cyl(0.005, 0.005, 0.29, 8), 0x4a494f, 'm', Math.cos(a) * 0.145, y + Math.sin(a) * 0.145, z + 0.075, 0, 0, a - Math.PI / 2)); } out.push(piece(S3.cyl(0.026, 0.020, 0.06), 0x3a393e, 'm', 0, y, z + 0.085, Math.PI / 2)); return out;
}
const SHAPE = {
  cmd: [mantle, { plate: { x: 0.20, y0: 1.27, y1: 1.77, z0: -0.366, z1: -0.234 } }], kng: [shield, { plate: { x: 0.275, y0: 1.38, y1: 1.79, z0: -0.295, z1: -0.215 } }],
  ymn: [frame, { plate: { x: 0.262, y0: 1.50, y1: 1.84, z0: -0.455, z1: -0.215 } }], gsk: [disc, { plate: { x: 0.31, y0: 1.39, y1: 2.01, z0: -0.485, z1: -0.435 } }],
};
kitAdd({ update(g, dt, dir) { void g; void dt; for (const S of dir.squads) { const e = SHAPE[S.def.id], b = S.boss; if (!e || !b || b._shape || !b.v?.rig) continue; b._shape = true; wearProp(b, B.spine2, e[0](), e[1]); } } });
