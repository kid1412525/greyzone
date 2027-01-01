// ============================================================
// GREYZONE — 灰浦港, front of the second cold store: the sliding doors of the dock (insulated leaves on a rail), the condensing units on the wall with their lagged pipes,
// and what twenty winters of salt wind did to the sheets: rust from every screw, sill and roof edge, the foot eaten away, salt where the spray dried.
//   coldFront(w, K, M, L)   from harborWork: M = its Marks, L = its stencils
// Looks only: the leaves lie flat on the wall, the units hang above head height. Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';
import { lightVolumeShader, fewLights } from '../light-volume.js';
import { townLights } from './town-models.js';
import { pools } from './pools.js';
import { caps, icicles } from './blanket.js';
import { Marks } from './marks.js';
import { propBox } from '../prop-models.js';

const NC = { collide: false }, F = -67.85, SALT = [0.40, 0.395, 0.37];
const RUSTS = [[0.150, 0.062, 0.026], [0.098, 0.040, 0.020], [0.200, 0.092, 0.038], [0.062, 0.030, 0.019]];

export function coldFront(w, K, M, L) {
  const h = (a, b) => w.hash(a * 7.3 + 11, b * 3.1 + 5, 29), T = w.traces, B = (x0, y0, z0, x1, y1, z1, color, m = 'paint') => w.B(x0, y0, z0, x1, y1, z1, m, { ...NC, color, surface: 'metal' });
  const drip = (x, y, len, wd, k, c = 0) => { M.spot('x', F, x, y - len * 0.42, wd, len * 0.62, 1, k, { film: RUSTS[c % 4], rag: 0.7 }); };      // widest at the top, thinning out below: two marks, the upper one short
  const inDoor = (x) => x > 24.2 && x < 32.8;

  // after dark: a lamp on the neighbour's wall across the lane, one on the corner of this one, so that a man there stands against something
  { const N = townLights(w), P = pools(w); N.wall(12.16, 3.3, -67.5, 1, 0, 5.5, 14); N.wall(18.7, 3.6, F, 0, 1, 3.4, 11); P.wall('z', 12.16, -67.5, 2.0, 4.6, 2.6, 1, 1.5, '#ffd6a0', 0.02, 0); P.spot(14.2, -67.0, 3.4, 0.9, '#ffd6a0', 0); }

  // --- two leaves, pushed open: aluminium frame, dented skin, black gasket, kick plate gone brown; rail, hangers, stops
  const zb = F + 0.03, zf = F + 0.145;
  B(24.05, 3.37, F + 0.02, 32.95, 3.46, F + 0.075, '#7c7f7a'); B(24.05, 3.35, F + 0.075, 32.95, 3.385, F + 0.12, '#686b66'); for (const x of [24.05, 32.90]) B(x, 3.32, F, x + 0.05, 3.48, F + 0.15, '#4b4a45');
  for (let x = 24.6; x < 32.9; x += 1.15) B(x - 0.03, 3.36, F, x + 0.03, 3.485, F + 0.03, '#5a5850');
  for (const [a, b, s] of [[24.33, 26.42, 1], [30.58, 32.67, -1]]) {
    B(a, 0.10, zb, b, 3.24, zf - 0.02, '#b9beb9'); for (const [p, q, r, t] of [[a, 0.08, a + 0.07, 3.26], [b - 0.07, 0.08, b, 3.26], [a, 0.08, b, 0.15], [a, 3.18, b, 3.26]]) B(p, q, zb, r, t, zf, '#8b908d');
    B(a + 0.07, 0.15, zf - 0.02, b - 0.07, 0.72, zf - 0.008, '#77756b'); B(s > 0 ? b : a - 0.035, 0.08, zb, s > 0 ? b + 0.035 : a, 3.26, zf - 0.03, '#17191a');
    for (const y of [1.18, 2.22]) B(a + 0.07, y, zf - 0.02, b - 0.07, y + 0.035, zf - 0.010, '#9aa09b');
    for (const x of [a + 0.35, b - 0.35]) { B(x - 0.045, 3.12, zf - 0.02, x + 0.045, 3.36, zf + 0.004, '#5c5b55'); B(x - 0.055, 3.375, F + 0.08, x + 0.055, 3.445, F + 0.125, '#3a3a37'); }
    const hx = s > 0 ? b - 0.24 : a + 0.24; B(hx - 0.05, 1.32, zf - 0.01, hx + 0.05, 1.62, zf + 0.012, '#5f625e'); B(hx - 0.018, 1.36, zf + 0.055, hx + 0.018, 1.58, zf + 0.075, '#2d2f2f'); for (const y of [1.36, 1.55]) B(hx - 0.018, y, zf + 0.01, hx + 0.018, y + 0.03, zf + 0.06, '#2d2f2f');
    B(a, 0.0, F + 0.05, b, 0.035, F + 0.09, '#4e4a42');
    // what runs down it
    const D = (x, y, len, wd, k, c, film) => M.spot('x', zf - 0.030, x, y - len * 0.42, wd, len * 0.62, 1, k, { film: film || RUSTS[c], rag: 0.8 });
    const old = s > 0 ? 1 : 0.55;      // the left one caught the weather, the right one was painted over once
    for (const y of [1.1975, 2.2375]) for (let i = 0; i < 6; i++) { const x = a + 0.16 + (b - a - 0.32) * i / 5; B(x - 0.011, y - 0.011, zf - 0.012, x + 0.011, y + 0.011, zf - 0.004, '#6a5646'); M.spot('x', zf - 0.029, x, y, 0.035, 0.035, 1, 0.8 * old, { film: RUSTS[3], rag: 0.8 }); if (h(i * 5 + y, a + 20) < 0.55 * old + 0.08) D(x, y - 0.01, 0.16 + 0.95 * h(i + y, a + 21) ** 2, 0.016 + 0.035 * h(i, a + 22), 0.95, Math.floor(4 * h(i + y, a + 23))); }
    for (const [k, x] of [[1, a + 0.35], [0.5, b - 0.35]]) { D(x - 0.03, 3.12, (0.5 + 0.9 * k) * old, 0.05, 1, 0); D(x + 0.035, 3.12, 0.35 + 0.5 * k * old, 0.03, 0.9, 3); }
    for (let i = 0, x = a; x < b - 0.02; i++) { const l = 0.05 + 0.16 * h(i, a + 30), q = (x - a) / (b - a), hh = (0.04 + 0.34 * h(i, a + 31) ** 2) * (s > 0 ? 0.5 + 1.1 * q : 1.15 - 0.9 * q); M.spot('x', zf - 0.005, x + l / 2, 0.08 + hh * 0.35, l * 0.85, hh, 1, 0.9, { film: RUSTS[i % 3 ? 3 : 1], rag: 1.0 }); x += l; }      // it eats its way up from the lower edge
    for (let i = 0; i < 6; i++) M.spot('x', zf - 0.018, a + 0.2 + (b - a - 0.4) * h(i, a + 7), 0.26 + 0.26 * h(i, 8), 0.12 + 0.2 * h(i, 9), 0.10 + 0.14 * h(i, 10), 1, 0.8 * old, { film: RUSTS[i % 2 ? 1 : 3], rag: 1.4 });
    M.spot('x', zf - 0.028, s > 0 ? a + 0.55 : b - 0.9, s > 0 ? 0.84 : 0.79, s > 0 ? 0.5 : 0.75, 0.13, 1, s > 0 ? 0.35 : 0.2, { film: SALT, rag: 5 }); M.wall('x', zf - 0.018, a + 0.07, b - 0.07, 0.15, 0.5, 1, 0.55, 0);
    M.spot('x', zf - 0.028, hx - s * 0.05, 1.40, 0.30, 0.34, 1, 0.45, { film: [0.055, 0.050, 0.042], rag: 1 });      // forty hands a day
    if (s > 0) T.wall('rust', 'x', zf - 0.030, a + 0.02, a + 0.62, 1.25, 3.2, 1, 0.9, { tint: [0.80, 0.46, 0.26] }); else T.wall('rust', 'x', zf - 0.030, a + 0.3, a + 0.95, 0.72, 1.2, 1, 0.75, { flip: true, tint: [0.72, 0.42, 0.25] });
  }

  // --- condensing units, on brackets above head height; lagged pipes to the roof and along under the eaves
  for (const [x, s] of [[19.35, 1], [39.0, -1]]) {
    if (w.props.has('aircon')) w.props.add('aircon', x, 2.34, F + 0.34, 0, { s: [1.42, 1.38, 1.5], tint: '#c2beb0' }); for (const d of [-0.5, 0.5]) { B(x + d - 0.025, 2.67, F, x + d + 0.025, 2.72, F + 0.62, '#5b4a3c'); B(x + d - 0.025, 2.36, F, x + d + 0.025, 2.72, F + 0.05, '#5b4a3c'); K.rod([x + d, 2.40, F + 0.05], [x + d, 2.68, F + 0.50], 0.014, 0.014, '#5b4a3c', { seg: 6 }); }
    const px = x + s * 0.86; for (const [o, r, c] of [[0, 0.050, '#8f8c80'], [0.13, 0.034, '#6c6a62']]) { K.rod([px + s * o, 2.88, F + 0.10], [px + s * o, 5.05, F + 0.10], r, r, c, { seg: 8 }); K.rod([px + s * o, 2.88, F + 0.10], [x + s * 0.66, 2.88, F + 0.10 + o], r, r, c, { seg: 8 }); } for (const y of [3.0, 3.9, 4.8]) B(Math.min(px - s * 0.07, px + s * 0.19), y, F, Math.max(px - s * 0.07, px + s * 0.19), y + 0.035, F + 0.16, '#4e4a44');
    B(px - 0.015, 0.30, F + 0.01, px + 0.015, 2.86, F + 0.04, '#7d7b70');      // the drain
    for (const d of [-0.5, 0.5]) for (let i = 0; i < 2; i++) drip(x + d + 0.03 * i, 2.36, 0.7 + 0.9 * h(d, x + i), 0.05 + 0.03 * i, 0.95, i); for (let i = 0; i < 4; i++) drip(x - 0.5 + 0.33 * i, 2.66, 0.5 + 0.8 * h(i, x), 0.05, 0.6, i); M.spot('x', F, px, 0.30, 0.22, 0.34, 1, 0.8, { film: SALT, rag: 5 });
  }
  { const y = 4.98; K.rod([20.22, y, F + 0.10], [24.9, y, F + 0.10], 0.05, 0.05, '#8f8c80', { seg: 8 }); K.rod([33.1, y, F + 0.10], [38.15, y, F + 0.10], 0.05, 0.05, '#8f8c80', { seg: 8 }); for (const x of [21.6, 23.2, 24.8, 33.2, 34.9, 36.6]) { B(x - 0.02, y - 0.09, F, x + 0.02, y + 0.07, F + 0.16, '#4e4a44'); drip(x, y - 0.08, 0.35 + 0.5 * h(x, 2), 0.04, 0.8, 1); } for (const x of [24.9, 33.1]) K.rod([x, y, F + 0.10], [x, y, F - 0.05], 0.05, 0.05, '#8f8c80', { seg: 8 }); }

  // --- rust. From the roof edge: heavy where two sheets meet; from three rows of screws; from sills, sign and canopy; the foot
  for (let i = 0, x = 18.12; x < 39.95; i++, x += 0.32 + 0.62 * h(i, 40)) { const k = h(i, 41), under = x > 24.8 && x < 33.2; drip(x, 5.36, 0.30 + (under ? 0.45 : 1.7) * k * k, 0.035 + 0.075 * h(i, 42), 0.55 + 0.45 * h(i, 43), Math.floor(4 * h(i, 44))); if (k > 0.55 && !under) T.wall('rust', 'x', F, x - 0.22, x + 0.26, 5.36 - 1.1 - 1.1 * h(i, 45), 5.36, 1, 0.95, { flip: i % 2, tint: [0.80, 0.44, 0.24] }); }
  for (const [y, n] of [[4.05, 26], [2.86, 34], [1.52, 34]]) for (let i = 0; i < n; i++) { const x = 18.2 + 21.6 * h(i, y * 10), k = h(i, y * 10 + 1); if (inDoor(x) || x > 24 && x < 33.5 && y > 4) continue; const c = Math.floor(4 * h(i, y + 6)); M.spot('x', F, x, y, 0.028 + 0.02 * k, 0.03 + 0.02 * k, 1, 1, { film: RUSTS[3], rag: 0.8 }); drip(x, y + 0.01, 0.16 + 1.15 * k * k, 0.018 + 0.04 * h(i, y + 7), 0.55 + 0.45 * h(i, y + 8), c); }
  for (const [a, b, y] of [[19.8, 22.2, 3.38], [34.8, 37.2, 3.38]]) for (let i = 0; i < 9; i++) drip(a + (b - a) * (i < 3 ? 0.02 + 0.03 * i : i < 6 ? 0.98 - 0.03 * (i - 3) : h(i, a)), y, 0.4 + 1.1 * h(i, a + 1), 0.03 + 0.04 * h(i, a + 2), 0.8, i % 4);
  for (const [a, b] of [[18.05, 24.3], [32.7, 39.95]]) {
    // eaten away from below: a torn edge that climbs higher where a lap holds the water, almost black at the ground
    const foot = (hy, k, film, sd) => { let x = a, y = hy * (0.5 + h(0, sd)); for (let i = 1; x < b - 0.01; i++) { const x1 = Math.min(b, x + 0.16 + 0.30 * h(i, sd + 1)), y1 = hy * (0.35 + 1.5 * h(i, sd + 2) ** 2), z = F + 0.013; M.quad(M.F, [[x, 0, z], [x1, 0, z], [x1, y1, z], [x, y, z]], [[0, 0, 1.45, k], [0, 0, 1.45, k], [0, 0, 1.45, 0], [0, 0, 1.45, 0]], film, [0, 0, 1]); x = x1; y = y1; } };
    foot(0.95, 0.80, RUSTS[2], a + 50); foot(0.62, 1.05, RUSTS[0], a + 54); foot(0.24, 1.4, RUSTS[3], a + 58);
    for (let i = 0; i < 7; i++) M.spot('x', F, a + 0.3 + (b - a - 0.6) * h(i, a + 53), 0.30 + 0.2 * h(i, a + 55), 0.05 + 0.05 * h(i, 56), 0.35 + 0.3 * h(i, 57), 1, 0.8, { film: RUSTS[i % 3], rag: 1.4 });
    for (let i = 0, x = a + 0.5; x < b - 0.3; i++, x += 0.8 + 0.7 * h(i, a + 60)) { const y = 0.36 + 0.26 * h(i, a + 61); M.spot('x', F, x, y, 0.60 + 0.35 * h(i, a + 62), 0.13 + 0.14 * h(i, a + 63), 1, 0.46, { film: SALT, rag: 2 - 0.02 }); M.spot('x', F, x + 0.3, y + 0.14, 0.40, 0.22 + 0.2 * h(i, a + 64), 1, 0.26, { film: SALT, rag: 1.4 }); if (i % 2) M.spot('x', F, x + 0.2, y + 0.02, 0.62, 0.20, 1, 0.42, { film: SALT, rag: 5 }); }      // the white rim, above what the wet has eaten
    M.wall('x', F, a, b, 0, 0.34, 1, 0.45, 0, [0.030, 0.014, 0.008]);
  }
  // the canopy: its fascia and posts bleed, too
  for (let i = 0; i < 24; i++) { const x = 22.1 + 13.8 * h(i, 70); M.spot('x', -64.4, x, 3.575, 0.05 + 0.09 * h(i, 71), 0.075, 1, 0.9, { film: RUSTS[i % 4], rag: 1 }); }
  for (const x of [22.3, 35.7]) for (const s of [-1, 1]) { M.spot('x', -64.6 + s * 0.10, x, 3.1, 0.09, 0.55, s, 0.85, { film: RUSTS[0], rag: 1.1 }); M.spot('x', -64.6 + s * 0.10, x, 0.16, 0.10, 0.30, s, 1, { film: RUSTS[1], rag: 1.1 }); M.spot('z', x + s * 0.10, -64.6, 0.18, 0.10, 0.34, s, 1, { film: RUSTS[0], rag: 1.1 }); M.spot('z', x + s * 0.10, -64.6, 2.9, 0.09, 0.7, s, 0.8, { film: RUSTS[2], rag: 1.1 }); }
}

/** The strips in the dock door: soft PVC one sees through, yellow with age, scratched milky in the middle, grey with what the wheels threw up at the foot. L = [[x0, x1, how long], …]; one draw call. */
export function plasticStrips(w, top, z, L) {
  if (w._ghost) return; const h = (a, b) => w.hash(a * 5.1 + 3, b * 2.7, 61), P = [], U = [], C = [], I = [], M = 4, N = 9; let n = 0;
  for (const [x0, x1, len] of L) for (let x = x0; x < x1 - 0.06; x += 0.165) { n++; if (h(n, 1) < (len < 2 ? 0.28 : 0.05)) continue; const wd = 0.245, l = len * (len < 2 ? 0.45 + 0.85 * h(n, 2) : h(n, 2) < 0.12 ? 0.62 : 0.95 + 0.05 * h(n, 3)), out = (n % 2 ? 0.024 : -0.024), lean = 0.16 * (h(n, 4) - 0.5), twist = 0.10 * (h(n, 5) - 0.5), o = P.length / 3, sh = 0.80 + 0.30 * h(n, 6), col = Math.floor(h(n, 7) * 4) / 4;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) { const u = i / M, t = j / N, b = Math.sin(u * Math.PI), cut = j === N ? 0.05 * (h(n, 20 + i) - 0.5) : 0; P.push(x + wd * u + lean * t * t * 0.6, top - l * t + cut, z + out + 0.022 * b * (0.4 + t) + twist * (u - 0.5) * t + lean * 0.5 * t * t); U.push(col + u * 0.25, (top - l * t) / 3.4); C.push(sh, sh, sh * 0.96); }
    for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) { const a = o + j * (M + 1) + i, b = a + M + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } }
  // (v = metres above the floor / 3.4: dirt belongs to a height, not to the end of a strip)
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d'), D = g.createImageData(512, 1024), r = (a, b, k) => w.hash(a, b, k), nz = (x, y, s, k) => { const X = x / s, Y = y / s, i = Math.floor(X), j = Math.floor(Y), f = X - i, q = Y - j, u = f * f * (3 - 2 * f), v = q * q * (3 - 2 * q); return (r(i, j, k) * (1 - u) + r(i + 1, j, k) * u) * (1 - v) + (r(i, j + 1, k) * (1 - u) + r(i + 1, j + 1, k) * u) * v; };
  for (let y = 0; y < 1024; y++) for (let x = 0; x < 512; x++) { const t = 1 - y / 1024, u = (x % 128) / 128, k = (x >> 7) + 70, m = 3.4 * t, blot = nz(x, y * 0.5, 34, k), fine = nz(x, y * 0.10, 5, k + 9), foot = Math.max(0, 1 - m / (0.55 + 0.8 * blot)), rub = Math.exp(-(((m - 1.15) / 0.75) ** 2)) * (0.35 + 0.65 * fine), edge = Math.exp(-Math.min(u, 1 - u) * 30), lap = Math.min(u, 1 - u) < 0.16 ? 1 : 0, i = (y * 512 + x) * 4, d = Math.min(1, foot * 1.15 + 0.25 * edge * blot);
    D.data[i] = 158 - 76 * d + 34 * rub; D.data[i + 1] = 162 - 88 * d + 32 * rub; D.data[i + 2] = 143 - 90 * d + 40 * rub; D.data[i + 3] = 255 * Math.min(0.94, 0.13 + 0.10 * blot + 0.18 * rub + 0.62 * d + 0.34 * edge + 0.10 * lap); }
  g.putImageData(D, 0, 0); const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8; T.flipY = true;
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); G.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ map: T, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.28 }); m.onBeforeCompile = (sh) => { lightVolumeShader(sh); fewLights(sh); }; m.customProgramCacheKey = () => 'pvc-strips'; m.name = 'pvc strips';
  const o = new THREE.Mesh(G, m); o.name = 'pvc strips'; o.receiveShadow = true; o.renderOrder = 2.7; w.objects.add(o);
}

/** Inside, as one sees it through the door: a rack of boxes nobody came for, white on top; frost under the coolers and along the sill; the cold that creeps out over the threshold. h = height of the ceiling */
export function coldStock(w, h) {
  const X0 = 27.5, X1 = 29.6, Z0 = -85.80, Z1 = -85.16, on = w.props.on; w.C((X0 + X1) / 2, 0, (Z0 + Z1) / 2, X1 - X0, 1.92, Z1 - Z0, 'metal', on ? { visible: false, noNav: true } : { noNav: true, color: '#8f9694' }); if (!on) return;
  const r = (a, b) => w.hash(a * 5.3, b * 3.7, 67), B = (a, b, c, d, e, f, color) => w.B(a, b, c, d, e, f, 'paint', { ...NC, color, surface: 'metal' }), D = [0.22, 0.92, 1.62], pads = [];
  for (const x of [X0, (X0 + X1) / 2 - 0.02, X1 - 0.045]) for (const z of [Z0, Z1 - 0.045]) B(x, 0, z, x + 0.045, 1.92, z + 0.045, '#5d6a70'); for (const y of D) { B(X0, y - 0.06, Z1 - 0.04, X1, y, Z1, '#8d6a3c'); B(X0, y - 0.06, Z0, X1, y, Z0 + 0.04, '#8d6a3c'); B(X0 + 0.02, y - 0.012, Z0 + 0.02, X1 - 0.02, y, Z1 - 0.02, '#7c8484'); pads.push([X0, Z1 - 0.045, X1, Z1 + 0.004, y, 0.010]); }
  D.forEach((y, k) => { for (const [i, cx] of [X0 + 0.55, X1 - 0.53].entries()) { const n = k === 2 ? 1 : r(k, i) < 0.35 ? 1 : 2; if (k === 1 && i === 1) { for (const [q, dx] of [-0.24, 0.24].entries()) { const hh = 0.34 + 0.08 * r(q, 3); B(cx + dx - 0.20, y, -85.72, cx + dx + 0.20, y + hh, -85.26, q ? '#8f7c5e' : '#9a8868'); pads.push([cx + dx - 0.20, -85.72, cx + dx + 0.20, -85.26, y + hh, 0.030]); } continue; }
    for (let q = 0; q < n; q++) w.props.has('fishbox') && w.props.add('fishbox', cx + 0.05 * (r(k + q, i) - 0.5), y + q * 0.262, -85.48 + 0.02 * (r(i, k + q) - 0.5), 0.07 * (r(q, k) - 0.5), { tint: [0.84, 0.92, 0.97] }); pads.push([cx - 0.42, -85.73, cx + 0.42, -85.23, y + n * 0.262 - 0.004, 0.032]); } });
  if (w._ghost) return; caps(w, 'snow', pads);
  const M = new Marks(w), F = [0.44, 0.49, 0.53], y = 0.056, ice = []; for (const x of [22, 30, 36.4]) { M.blob(x, y, -84.5, 1.5, 0.75, 0, 0.75, { film: F, rag: 2.2 }); M.blob(x + 0.5, y, -83.7, 0.9, 0.5, 0.4, 0.5, { film: F, rag: 1.4 }); M.spot('x', -85.85, x, h - 0.95, 1.3, 0.75, 1, 0.8, { film: F, rag: 2.4 }); M.spot('x', -85.85, x, 0.35, 1.5, 0.45, 1, 0.55, { film: F, rag: 1.6 });
    if (w.props.has('evaporator')) { const b = propBox('evaporator'); ice.push([x + b.min.x + 0.1, -85.35 + b.max.z - 0.06, x + b.max.x - 0.1, -85.35 + b.max.z - 0.06, h - 0.02 + b.min.y + 0.01, 0.36]); } } ice.push([X0, Z1 - 0.01, X1, Z1 - 0.01, 1.56, 0.11], [X0, Z1 - 0.01, X1, Z1 - 0.01, 0.86, 0.10]); icicles(w, ice);
  M.blob(28.5, y, -69.1, 2.2, 0.55, 0, 0.7, { film: F, rag: 2.6 }); for (const s of [0, 1]) M.blob(s ? 30.3 : 26.7, y, -68.6, 0.6, 0.35, 0, 0.9, { film: F, rag: 1.6 }); for (const x of [26.53, 30.47]) M.spot('z', x, -68.05, 0.45, 0.16, 0.45, x < 28 ? 1 : -1, 0.22, { film: F, rag: 1.5 }); M.done();
  // the cold, a hand high, over the sill and out on to the dock
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), I = g.createImageData(256, 256), nz = (x, y, s, k) => { const n = 256 / s, X = x / s, Y = y / s, i = Math.floor(X), j = Math.floor(Y), f = X - i, q = Y - j, u = f * f * (3 - 2 * f), v = q * q * (3 - 2 * q), a = (p, o) => w.hash(p % n, o % n, k); return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v; };
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const k = (j * 256 + i) * 4, n = nz(i, j, 64, 1) * 0.5 + nz(i, j, 32, 2) * 0.3 + nz(i, j, 16, 3) * 0.2, a = Math.max(0, Math.min(1, (n - 0.34) * 2.6)); I.data[k] = I.data[k + 1] = I.data[k + 2] = 255; I.data[k + 3] = 255 * a; } g.putImageData(I, 0, 0); const T = new THREE.CanvasTexture(c); T.wrapS = T.wrapT = THREE.RepeatWrapping;
  const P = [], U = [], C = [], J = [], N = 8; for (let l = 0; l < 6; l++) { const y0 = 0.07 + l * 0.055, a = 2.1 - 0.08 * l, z0 = -69.3, z1 = -66.1 - 0.22 * l, o = P.length / 3; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = i / N, v = j / N, f = Math.sin(u * Math.PI) ** 0.7 * Math.min(1, v * 5) * (1 - v) ** 1.1; P.push(28.5 + (u * 2 - 1) * a * (0.85 + 0.35 * v), y0 + 0.02 * Math.sin(i * 1.3 + j + l) - 0.05 * l * v * 0.6, z0 + (z1 - z0) * v); U.push(u * 1.3 + l * 0.37, v * 1.1 + l * 0.61); C.push(1, 1, 1, Math.max(0, f) * (1 - l * 0.10)); } for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = o + j * (N + 1) + i, b = a + N + 1; J.push(a, b, a + 1, a + 1, b, b + 1); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); G.setIndex(J); G.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ map: T, color: '#c3ccd0', vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, roughness: 1 }); m.onBeforeCompile = (sh) => { lightVolumeShader(sh); fewLights(sh); }; m.customProgramCacheKey = () => 'cold-mist'; m.name = 'cold mist'; const q = new THREE.Mesh(G, m); q.name = 'cold mist'; q.renderOrder = 2.8; w.objects.add(q);
}
