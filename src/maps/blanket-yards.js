// ============================================================
// GREYZONE — yards where the snow or the ash has a height of its own (src/maps/blanket.js): 車両整備棟の前庭 (北方研究施設), 中央倉庫の南庭 (旧第七物流区画).
// Each one tells what happened there: who drove in and out, which door was dug free, where the wind heaped it up.
// ============================================================
import * as THREE from 'three';
import { blanket, blanketH, caps, clods, crown, icicles, Field } from './blanket.js';
import { Marks } from './marks.js';
import { stencils } from './lettering.js';

const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 0 in an opening, 1 from `soft` metres beside it. */
const beside = (x, ops, soft) => { let d = 99; for (const [a, b] of ops) d = Math.min(d, Math.max(a - x, x - b)); return sm(-0.05, soft, d); };
const rim = (x, z, R, e) => sm(0, e, Math.min(x - R[0], z - R[1], R[2] - x, R[3] - z));
/** Things of these models inside R that look up: [x0, z0, x1, z1, top] of their boxes (only what stands square to the axes). */
export const lying = (w, R, names) => [...w.props.items, ...w.props.meshes.flatMap((m) => m.items)].filter((it) => { const e = it.m.elements; return names.test(it.model) && e[12] > R[0] && e[12] < R[2] && e[14] > R[1] && e[14] < R[3] && e[13] < 2.4; });
export const tops = (w, R, names) => { const o = []; for (const it of [...w.props.items, ...w.props.meshes.flatMap((m) => m.items)]) { if (!names.test(it.model)) continue; const b = it.q.lods[0].boundingBox.clone().applyMatrix4(it.m); if (b.max.x > R[0] && b.min.x < R[2] && b.max.z > R[1] && b.min.z < R[3] && b.max.y < 2.6) o.push([b.min.x, b.min.z, b.max.x, b.max.z, b.max.y, it.model]); } return o; };

// ---------------------------------------------------------------- 車両整備棟: the last trucks left by the west door; only the small door was still dug out afterwards
export const MOTOR_YARD = [40, 33.4, 85, 53];
export function motorPoolSnow(w) {
  if (!w.props.on) return; const R = MOTOR_YARD, F = new Field(w), z0 = 36.15, doors = [[48.5, 55.5], [64.5, 71.5]], small = [59.35, 60.65];
  F.wheels([[86, 46.6], [66, 46.2], [57, 44.2], [52.8, 40.4], [52, 36], [52, 32]], { k: 1, gauge: 2.0, wd: 0.52, ridge: 0.085, bed: 0.016 });
  F.wheels([[38, 42.6], [58, 43.4], [65.4, 41.8], [68, 38], [68, 32]], { k: 0.62, gauge: 1.9, wd: 0.48, ridge: 0.025, old: 0.85 }).wheels([[38, 49.6], [60, 49.0], [86, 49.8]], { k: 0.66, gauge: 1.9, wd: 0.5, ridge: 0.03, old: 0.8 });
  F.feet([[60, 35.6], [60.1, 38], [58.6, 41], [55, 43.6], [50, 45]], { wd: 0.75, k: 0.9 }); F.things(...R);
  const depth = (x, z) => {
    const dw = z - z0, gate = doors.some(([a, b]) => x > a - 0.02 && x < b + 0.02), man = x > small[0] && x < small[1];
    if (dw < 0) { if (!gate && !(man && dw > -0.5)) return -1; const n = F.n(x, z, 1.1, 1), into = 1 + dw / (gate ? 1.5 + 1.2 * F.n(x, 3, 1.6, 2) : 0.5); return F.driven(x, z, into > 0 ? 0.09 * into * (0.4 + n) * (gate ? 0.4 + 1.1 * F.n(x, z, 0.5, 12) : 1) - 0.016 : -0.02); }      // blown in over the sill
    let d = 0.080 + 0.085 * (F.n(x, z, 3.1) - 0.38) + 0.030 * (F.n(x, z, 0.9, 1) - 0.5); d += 0.030 * (F.n(x, z, 0.42, 9) - 0.5);
    { const u = x * 0.80 + z * 0.60, v = z * 0.80 - x * 0.60, r = F.n(u, v * 0.30, 0.62, 21) * 0.65 + F.n(u, v * 0.42, 1.5, 22) * 0.55; d += 0.075 * (sm(0.42, 0.66, r) - 0.45); }      // what the wind cut: long low steps across its way
    d -= 0.15 * sm(0.50, 0.88, F.n(x + z * 0.4, z - x * 0.25, 5.2, 2) + 0.16 * (F.n(x, z, 0.8, 11) - 0.5));      // … and down to the ground at places
    const cut = sm(0.02, 0.24, Math.max(small[0] - 0.12 - x, x - small[1] - 0.12) + 0.10 * (F.n(x, z, 0.35, 23) - 0.5));                                                      // dug with a shovel: the sides stand
    const free = beside(x, doors, 1.5); d += (0.36 + 0.34 * F.n(x, 1.5, 2.3, 3)) * Math.exp(-((dw / (0.62 + 0.62 * F.n(x, 4.5, 3.1, 4))) ** 1.35)) * free;
    for (const e of [small[0] - 0.75, small[1] + 0.8]) d += 0.16 * Math.exp(-(((x - e) / 0.5) ** 2) - (((dw - 1.6) / 0.8) ** 2)) * (0.4 + 1.2 * F.n(x, z, 0.4, 24));
    if (dw < 2.4) d = d * (1 - (1 - cut) * (1 - sm(1.5, 2.4, dw))) + 0.012 * (1 - cut) * (F.n(x, z, 0.5, 25) - 0.3);
    d += 0.09 * Math.exp(-(((dw - 0.62) / 0.26) ** 2)) * free * sm(0.36, 0.66, F.n(x, 7.5, 1.1, 26)) * (0.4 + 1.2 * F.n(x, z, 0.35, 27));                                         // came down from the roof in slabs
    for (const [a, b] of doors) for (const e of [a - 0.9, b + 0.9]) d += 0.20 * Math.exp(-(((x - e) / 0.8) ** 2) - (((dw - 1.3) / 0.9) ** 2)) * (0.3 + 1.4 * F.n(x, z, 0.5, 7));      // pushed aside when the gates were cleared
    d += (0.10 + 0.34 * F.n(x, 9.5, 2.6, 5)) * Math.exp(-(((z - 51.4 - 0.7 * (F.n(x, 2, 4, 6) - 0.5)) / 0.75) ** 2));                                                    // the bank the plough left along the road
    const q = F.near(x, z); if (q <= 0) return -0.02; if (q < 1.6) d += 0.20 * Math.exp(-q / 0.34) * (0.6 + 0.8 * F.n(x, z, 0.7, 8)); d -= 0.17 * (1 - rim(x, z, R, 3.2));
    return F.driven(x, z, d);
  };
  blanket(w, { x0: R[0], z0: R[1], x1: R[2], z1: R[3], step: 0.22, kind: 'snow', depth });
  const L = [[43.74, 35.3, 80.26, 36.44, 7.41, 0.34]]; for (const [a, b] of doors) L.push([a - 0.19, z0 - 0.01, b + 0.19, z0 + 0.41, 5.64, 0.17]);
  crown(w, 'snow', lying(w, R, /^(pallet|load_|barrier|sandbags|drum|cratestack|planks|board|gascyl)/), { h: (m) => (/drum|gascyl|planks/.test(m) ? 0.06 : 0.095) });
  caps(w, 'snow', L); icicles(w, [[43.8, 36.42, 80.2, 36.42, 7.41, 0.62], ...doors.map(([a, b]) => [a - 0.18, z0 + 0.385, b + 0.18, z0 + 0.385, 5.60, 0.34])]);
  // lumps: along the ruts, where the shovel worked, under the roof edge
  const C = [], h = (i, k) => w.hash(i, k, 41), put = (x, z, s, dirt = 0) => { if (x < R[0] + 1 || x > R[2] - 1 || z > R[3] - 1 || F.near(x, z) < 0.15) return; C.push([x, blanketH(w.blankets, x, z) + w.traces.ground(x, z), z, s, dirt]); };
  { const P = F.paths[0].P; let i = 0; for (let a = 0; a < P.length - 1; a++) for (const s of [-1, 1]) for (let k = 0; k < 2; k++, i++) { if (h(i, 1) < 0.35 || P[a][1] < 36.4) continue; const ex = P[a + 1][0] - P[a][0], ez = P[a + 1][1] - P[a][1], l = Math.hypot(ex, ez) || 1, o = s * (1.0 + (h(i, 2) < 0.75 ? 1 : -1) * (0.34 + 0.26 * h(i, 3) ** 2)), t = h(i, 4); put(P[a][0] + ex * t - ez / l * o, P[a][1] + ez * t + ex / l * o, 0.025 + 0.075 * h(i, 5) ** 2.4, h(i, 6) < 0.6 ? 0.6 : 0); } }
  for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, x = 60 + s * (0.85 + 1.1 * h(i, 11) ** 1.5), z = z0 + 0.5 + 2.3 * h(i, 12); put(x, z, 0.03 + 0.10 * h(i, 13) ** 2.2); }
  for (let i = 0; i < 150; i++) { const x = 44 + 36 * h(i, 21); if (doors.some(([a, b]) => x > a - 0.6 && x < b + 0.6) || Math.abs(x - 60) < 0.9 || F.n(x, 7.5, 1.1, 26) < 0.42) continue; put(x, z0 + 0.40 + 0.75 * h(i, 22) ** 1.6, 0.03 + 0.10 * h(i, 23) ** 2); }
  for (const [a, b] of doors) for (let i = 0; i < 34; i++) { const s = i % 2; put((s ? b + 0.2 : a - 0.2) + (s ? 1 : -1) * 1.4 * h(i + a, 31), z0 + 0.6 + 2.0 * h(i + a, 32), 0.03 + 0.10 * h(i + a, 33) ** 2); }
  clods(w, 'snow', C);

  const M = new Marks(w), Y = (x, z) => w.traces.ground(x, z) + blanketH(w.blankets, x, z) + 0.012;
  // two people walked: out of the small door to where the truck waited, and once round to the other gate
  const walk = (pts, k, seed) => { const P = F.feet(pts, { k: 0 }).paths.pop().P; let i = 0, acc = 0; for (let a = 1; a < P.length; a++) { const ex = P[a][0] - P[a - 1][0], ez = P[a][1] - P[a - 1][1], l = Math.hypot(ex, ez) || 1e-6; acc += l; if (acc < 0.36) continue; acc = 0; i++; const s = i % 2 ? 0.13 : -0.13, x = P[a][0] - ez / l * s + 0.05 * (h(i, seed) - 0.5), z = P[a][1] + ex / l * s, yaw = Math.atan2(ex, ez) + 0.16 * Math.sign(s); M.blob(x, Y, z, 0.075, 0.185, yaw, Math.min(0.85, k * 1.35), { rag: 2.08 }); } };
  walk([[59.95, 36.5], [59.9, 37.6], [59.4, 40.0], [57.6, 42.2], [54.6, 43.4]], 0.62, 51); walk([[60.15, 36.5], [60.2, 37.6], [60.6, 39.6], [62.6, 40.6], [65.8, 40.2], [67.4, 38.0]], 0.55, 52); walk([[60.0, 38.4], [58.8, 41.4], [55.6, 44.6], [50.6, 45.6], [44.4, 46.6], [40.8, 47.4]], 0.5, 53); walk([[46.2, 37.8], [46.6, 40.2], [48.6, 42.0], [51.4, 41.6]], 0.6, 54);
  // eaves, canopies, foot of the wall, soot over the gates
  M.wall('x', z0, 43.85, 80.15, 6.1, 7.36, 1, 0, 0.78);
  for (const [a, b] of [[43.85, 48.5], [55.5, 59.35], [60.65, 64.5], [71.5, 80.15]]) M.wall('x', z0, a, b, 0.05, 1.5, 1, 0.42, 0);
  for (const [a, b] of doors) { for (const [p, q, k0, k1] of [[a - 0.9, a - 0.02, 0, 0.5], [b + 0.02, b + 0.9, 0.5, 0]]) { /* the jambs keep the dirt of the gate */ M.quad(M.S, [[p, 0.05, z0 + 0.012], [q, 0.05, z0 + 0.012], [q, 5.2, z0 + 0.012], [p, 5.2, z0 + 0.012]], [[0, 0, 0, k0], [0, 0, 0, k1], [0, 0, 0, k1], [0, 0, 0, k0]], [0.004, 0.005, 0.006], [0, 0, 1]); } }
  // inside: oil where engines stood, black tracks from the gates, the bays
  const oil = { film: [0.018, 0.016, 0.014], rag: 0.8 }, g = 0.046; for (const [x, z, a, b, r, k] of [[52, 27.6, 1.1, 1.5, 0.2, 0.75], [52.4, 24.2, 0.8, 1.0, 1, 0.6], [58.6, 29, 1.2, 1.7, 0.4, 0.8], [68, 26.5, 1.3, 2.4, 0.05, 0.6], [56.5, 14.6, 2.2, 0.8, 0, 0.6], [65.9, 14.5, 1.2, 1.0, 0, 0.75], [63.4, 31.4, 0.7, 0.9, 2, 0.55], [75.6, 34.4, 1.0, 0.7, 0, 0.5]]) M.blob(x, g, z, a, b, r, k, oil);
  for (const [x, z, a, b, k] of [[52, 26, 1.45, 3.5, 0.75], [68, 25, 1.7, 3.6, 0.8]]) M.blob(x, g + 0.002, z, a, b, 0, k, { rag: 0.05 });
  M.done();
  // after dark: a batten under each canopy, the bulkhead lamp of the small door; the right-hand bay has one batten left on the crane beam
  const lit = w.M.doorLamp || new THREE.MeshStandardMaterial({ color: '#f4e6c8', emissive: new THREE.Color('#ffc987'), emissiveIntensity: 2.6, roughness: 0.4 }), body = new THREE.MeshStandardMaterial({ color: '#4b5153', roughness: 0.7 }), box = (x, y, z, a, b, c, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); q.position.set(x, y, z); q.castShadow = false; q.name = 'batten'; w.objects.add(q); };
  if (!w.M.doorLamp) (w.powerMats ||= []).push(lit); w.lampSpots ||= [];
  for (const [x, p] of [[52, 4.4], [68, 2.6]]) { box(x, 5.36, z0 + 0.26, 1.24, 0.07, 0.16, body); box(x, 5.31, z0 + 0.26, 1.16, 0.035, 0.10, lit); for (const s of [-0.5, 0.5]) box(x + s, 5.42, z0 + 0.26, 0.05, 0.08, 0.05, body); w.lampSpots.push([x, 5.22, z0 + 0.36, p, 11, true, 1, 12, 0, true]); }
  if (!w.lampSpots.some((l) => Math.abs(l[0] - 60) < 0.4 && Math.abs(l[2] - z0) < 0.8)) { box(60, 2.50, z0 + 0.08, 0.11, 0.13, 0.095, lit); w.lampSpots.push([60, 2.45, z0 + 0.34, 1.0, 7, true]); }
  box(71.4, 5.96, 24, 1.24, 0.08, 0.16, body); box(71.4, 5.905, 24, 1.16, 0.035, 0.10, lit); w.lampSpots.push([71.4, 5.8, 24, 3.4, 12, true, 1, 14]);
}

// ---------------------------------------------------------------- 中央倉庫: ash swept out of the gate way and never since; it lies along the wall, on the sills, in the lee of what was left standing
export const DEPOT_YARD = [-34, 11, 31, 40];
export function depotAsh(w) {
  if (!w.props.on) return; const R = DEPOT_YARD, F = new Field(w), z0 = 22.21, gate = [[-6.5, 2.5]], small = [[-22.7, -21.3], [19.3, 20.7]];
  F.wheels([[0.4, 42], [-0.2, 36], [-1.6, 29], [-2, 24], [-2, 11]], { gauge: 1.9, wd: 0.55, k: 1, ridge: 0.012, bed: 0.004 }).wheels([[-36, 31.6], [-18, 31], [-8, 28.6], [-3.4, 25], [-2.6, 12]], { gauge: 1.5, wd: 0.42, k: 0.85, ridge: 0.008, bed: 0.005 }).wheels([[33, 33.6], [14, 33.0], [4, 34.4], [-1, 38], [-1.4, 42]], { gauge: 1.8, wd: 0.50, k: 0.8, ridge: 0.008, bed: 0.005 });
  F.feet([[-22, 22], [-21.6, 26], [-14, 28.4], [-6, 25]], { wd: 0.7, k: 0.75, bed: 0.004 }).feet([[20, 22], [19.4, 25.4], [10, 27.4], [2, 25.6]], { wd: 0.7, k: 0.75, bed: 0.004 }); F.things(...R);
  const posts = F.boxes.filter((b) => b.x1 - b.x0 < 0.5 && b.z1 - b.z0 < 0.5); F.boxes = F.boxes.filter((b) => !posts.includes(b));      // ash lies close round a post
  const depth = (x, z) => {
    const dw = z - z0; if (dw < 0) { if (x < -6.4 || x > 2.4) return -1; const into = 1 + dw / (6 + 5 * F.n(x, 2, 1.4, 12)); return into <= 0 ? -1 : F.near(x, z) <= 0 ? -0.02 : F.driven(x, z, 0.016 * into + 0.012 * (F.n(x, z, 0.8, 1) - 0.5) + 0.03 * into * Math.exp(-Math.min(x + 6.5, 2.5 - x) / 0.35) - 0.005); }
    let d = 0.040 + 0.055 * (F.n(x, z, 3.4) - 0.46) + 0.020 * (F.n(x, z, 0.9, 1) - 0.5) - 0.055 * sm(0.50, 0.74, F.n(x, z, 6.0, 2)); const free = beside(x, gate, 0.35) * beside(x, small, 0.5);
    d += (0.10 + 0.26 * F.n(x, 1.5, 2.9, 3) * F.n(x, 5.5, 1.2, 19)) * Math.max(0, 1 - dw / (0.60 + 1.25 * F.n(x, 4.5, 2.7, 4) + 0.35 * (F.n(x, z, 0.45, 20) - 0.5))) ** 1.35 * (0.72 + 0.56 * F.n(x, z, 0.5, 21)) * free + 0.018 * Math.exp(-dw / 2.6) * free;      // a wedge against the wall, thinning out over some metres
    const q = F.near(x, z); if (q <= 0) return -0.02; if (q < 1.4)      /* nothing under what stands there */ d += 0.085 * Math.exp(-q / 0.26) * (0.4 + 1.1 * F.n(x, z, 0.6, 8)); d -= 0.05 * (1 - rim(x, z, [R[0], -9, R[2], R[3]], 3.5));
    return F.driven(x, z, d);
  };
  blanket(w, { x0: R[0], z0: R[1], x1: R[2], z1: R[3], step: 0.2, kind: 'ash', depth });
  const L = [...[-12, 8, 25].map((c) => [c - 1.57, 22.16, c + 1.57, 22.36, 6.602, 0.06]), [-6.75, 22.2, 2.75, 22.42, 4.86, 0.07]];
  for (const [a, b, c, d, y, n] of tops(w, [R[0], 22.3, R[2], R[3]], /^(pallet|load_|crate|drum|boxes)/)) if (y > 0.25) L.push([a + 0.02, b + 0.02, c - 0.02, d - 0.02, y - 0.004, /load|boxes/.test(n) ? 0.022 : 0.012]);
  caps(w, 'ash', L);
  { const C = [], h = (i, k) => w.hash(i, k, 71); for (let i = 0; i < 210; i++) { const x = -33 + 62 * h(i, 1); if (x > -7 && x < 3 || F.n(x, 1.5, 2.9, 3) < 0.36) continue; const z = z0 + 0.35 + 1.3 * h(i, 2) ** 0.8; C.push([x, blanketH(w.blankets, x, z) + w.traces.ground(x, z), z, 0.012 + 0.045 * h(i, 3) ** 2.4, 0]); } clods(w, 'ash', C); }      // what broke off its edge

  const M = new Marks(w), g = (x, z) => w.traces.ground(x, z) + blanketH(w.blankets, x, z) + 0.008;
  M.wall('x', z0, -33.1, 29.1, 7.6, 9.35, 1, 0, 0.72); for (const [a, b] of [[-33.1, -22.7], [-21.3, -6.7], [2.7, 19.3], [20.7, 29.1]]) M.wall('x', z0 + 0.03, a, b, 0.02, 1.1, 1, 0.40, 0);
  for (const [p, q, k0, k1] of [[-7.6, -6.72, 0, 0.45], [2.72, 3.6, 0.45, 0]]) M.quad(M.S, [[p, 0.05, z0 + 0.014], [q, 0.05, z0 + 0.014], [q, 4.7, z0 + 0.014], [p, 4.7, z0 + 0.014]], [[0, 0, 0, k0], [0, 0, 0, k1], [0, 0, 0, k1], [0, 0, 0, k0]], [0.004, 0.005, 0.006], [0, 0, 1]);
  M.floor(-6.4, 17.5, 2.4, 22.0, 0.047, [0.0, 0.0, 0.42, 0.42]);
  for (const b of F.boxes) if (b.z0 > 22.3 && b.x1 - b.x0 < 6 && b.y0 < 0.2) M.blob((b.x0 + b.x1) / 2, g, (b.z0 + b.z1) / 2, (b.x1 - b.x0) / 2 + 0.42, (b.z1 - b.z0) / 2 + 0.42, 0, 0.62, { rag: 0.08 });
  for (const b of posts) M.blob((b.x0 + b.x1) / 2, g, (b.z0 + b.z1) / 2, 0.30, 0.30, 0, 0.55, { rag: 0.1 });
  { let k = 0; for (const p of [[[-21.9, 22.6], [-21.2, 25.6], [-14, 28.0], [-7, 25.4], [-3.4, 22.4], [-3.0, 17]], [[19.9, 22.6], [19.2, 25.0], [10, 27.0], [2.6, 25.0], [0.6, 21], [0.4, 16]], [[-9.6, 25.6], [-8.2, 26.4], [-5.0, 26.0], [-2.6, 30], [-1.4, 38.6]]]) { const P = F.feet(p, { k: 0 }).paths.pop().P; let i = 0, acc = 0; for (let a = 1; a < P.length; a++) { const ex = P[a][0] - P[a - 1][0], ez = P[a][1] - P[a - 1][1], l = Math.hypot(ex, ez) || 1e-6; acc += l; if (acc < 0.36) continue; acc = 0; i++; k++; const s = i % 2 ? 0.13 : -0.13, x = P[a][0] - ez / l * s, z = P[a][1] + ex / l * s; M.blob(x, g, z, 0.072, 0.18, Math.atan2(ex, ez) + 0.14 * Math.sign(s), 0.55 + 0.2 * w.hash(k, 5), { rag: 2.10 }); } } }
  // the light over the gate way inside: what one walks towards
  (w.lampSpots ||= []).push([-2, 7.2, 16.67, 4.2, 14, true, 1.5, 15]);
  const oil = { film: [0.020, 0.018, 0.016], rag: 0.8 }; for (const [x, z, a, b, r, k] of [[-1.6, 27.4, 0.5, 0.8, 0.3, 0.55], [-3.1, 24.6, 0.35, 0.4, 1, 0.5], [0.4, 31.2, 0.4, 0.6, 2, 0.4]]) M.blob(x, g, z, a, b, r, k, oil);
  M.done();
}

// ---------------------------------------------------------------- what was done there (called while the map is built: these stand in the way like everything else)
/** 車両整備棟: the wall side is where the work was done; the lorry was still being looked at. */
export function motorPoolWork(w) {
  if (!w.props.on) return; const P = (n, x, y, z, a = 0, o) => w.props.has(n) && w.props.add(n, x, y, z, a, o), g = 0.042, H = Math.PI / 2;
  w.solid('toolcart', 54.55, g, 26.2, H); w.solid('compressor', 79.32, g, 23.6, 0); w.solid('welder', 79.30, g, 18.6, -H); w.solid('gascyl', 79.50, g, 17.55, 0); w.solid('gascyl', 79.50, g, 17.15, 1.57);
  w.solid('drillpress', 68.3, g, 12.74, 0); w.solid('axle', 62.0, g, 12.98, 0); w.solid('toolchest', 44.62, g, 21.6, H);
  for (let i = 0; i < 3; i++) P('tyre', 44.82 + (i % 2) * 0.03, g + i * 0.2, 28.4 + (i % 2) * 0.04, i * 1.3); w.late(() => w.phys.addBox(44.45, 0, 28.03, 45.22, g + 0.6, 28.80, 'rubber', {}));
  P('tyre', 54.5, g, 24.6, 0.4); P('rim', 54.35, g, 28.0, 0.2, {}); P('jerrycan', 62.95, g, 35.52, 0.1); P('jerrycan_red', 62.95, g, 35.26, -0.1); w.solid('drum', 62.45, g, 35.36, 0.4, { tint: '#6a4a34' });
  P('toolspread', 55.0, g, 27.4, 0.5); P('cone', 50.2, g, 32.2, 0.3); P('cone', 53.9, g, 32.3, 1.1);
  for (const x of [49.9, 54.1, 65.9, 70.1]) for (const [a, b] of [[19.6, 23.4], [23.6, 27.0], [27.3, 29.2], [29.5, 33.4]]) w.B(x - 0.05, g, a, x + 0.05, g + 0.003, b, 'paint', { collide: false, color: '#8c7a3a' });      // the bays, worn through at places
  for (let i = 0; i <= 6; i++) w.B(79.74, 4.6, 22 + i * 4 / 6 - 0.022, 79.80, 6.0, 22 + i * 4 / 6 + 0.022, 'metal', { collide: false }); for (const y of [4.6, 5.28, 5.96]) w.B(79.735, y, 22, 79.805, y + 0.045, 26, 'metal', { collide: false });      // the panes of the east window
  const S = (t, x, y, z, f, h, o) => ({ t, at: [x, y, z], f, h, rib: 0.19, wear: 0.75, ...o });
  stencils(w, [S('1', 46.3, 3.3, 36.155, 's', 1.5), S('2', 73.6, 3.3, 36.155, 's', 1.5), S('1', 53.6, 4.0, 12.155, 's', 1.1), S('2', 68.2, 4.0, 12.155, 's', 1.1), S('頭上注意', 61, 6.25, 23.69, 'n', 0.22, { rib: 0, col: '#1c1b18' }), S('高さ制限 4.8m', 52, 5.42, 36.155, 's', 0.3, { wear: 0.8 }), S('火気厳禁', 65.9, 1.75, 12.155, 's', 0.2, { rib: 0, board: ['#d9d6c8', '#a3261c', '#a3261c'] }), S('工具は元の場所へ', 56.5, 2.35, 12.155, 's', 0.17, { rib: 0, board: ['#d9d6c8', '#1f3b57', '#1f3b57'] })], 1024, 1024);
}
/** 中央倉庫: the southern gate was closed off, then somebody pushed the barrier over. The way in stays free. */
export function depotClosed(w) {
  if (!w.props.on) return; const P = (n, x, y, z, a = 0, o) => w.props.has(n) && w.props.add(n, x, y, z, a, o), H = Math.PI / 2;
  w.solid('sawhorse', 4.35, 0.03, 23.95, 0.0); P('sawhorse', -8.75, 0.29, 24.25, 0.35, { rx: 1.804 }); w.late(() => w.phys.addBox(-9.45, 0, 23.75, -8.05, 0.5, 24.75, 'wood', { noNav: true }));
  w.solid('handtruck', 5.75, 0.03, 22.80, 0); P('boxes_open', 7.0, 0.03, 22.95, 0.05); P('cone', 3.55, 0.03, 24.7, 0.4); P('cone_b', -7.7, 0.03, 25.5, 1.2);
}
