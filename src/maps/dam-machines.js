// ============================================================
// GREYZONE — 灰沢ダム: machinery drawn part by part.
//  generator() = vertical-shaft generator of the 1960s (barrel, deck with handrail, upper bracket, exciter), turbine() = the case below it,
//  inletValve() = butterfly valve with counterweight and bypass, plus the small parts everything is made of: bolt rings, hand wheels, dials.
//  Looks only: the callers add the collision boxes.
// ============================================================
import { At } from './dam-items.js';

const PI = Math.PI, T = PI * 2;
/** Frame standing on a cylinder: x along the wall, y up, z outwards. */
export const onDrum = (K, x, y, z, a, r) => new At(K, x + Math.cos(a) * r, y, z + Math.sin(a) * r, PI / 2 - a);
/** n bolts on a circle. axis = axis of the circle. */
export function boltRing(B, x, y, z, r, n, { axis = 'y', s = 0.022, h = 0.028, c = '#90958e', a0 = 0 } = {}) {
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * T, p = Math.cos(a) * r, q = Math.sin(a) * r; if (axis === 'y') B.cyl(x + p, y, z + q, s, h, c, { seg: 6 }); else if (axis === 'x') B.cyl(x, y + p, z + q, s, h, c, { seg: 6, axis }); else B.cyl(x + p, y + q, z, s, h, c, { seg: 6, axis }); }
}
/** Hand wheel around the frame's z axis (or lying: flat = true). */
export function wheel(A, x, y, z, r, c = '#a8321f', { flat = false, m = 'steel', t = 0.014 } = {}) {
  const P = (a, q) => (flat ? [x + Math.cos(a) * q, y, z + Math.sin(a) * q] : [x + Math.cos(a) * q, y + Math.sin(a) * q, z]), L = []; for (let i = 0; i <= 18; i++) L.push(P((i / 18) * T, r)); A.tube(m, L, t, c, 6); for (let i = 0; i < 4; i++) A.tube(m, [P((i / 4) * T + 0.3, 0), P((i / 4) * T + 0.3, r)], t * 0.7, c, 5); const hub = flat ? [[x, y - 0.03, z], [x, y + 0.03, z]] : [[x, y, z - 0.03], [x, y, z + 0.03]]; A.tube(m, hub, t * 2.2, '#4a4f4c', 8);
}
/** Dial gauge facing the frame's z. */
export function dial(A, x, y, z, r = 0.055, n = 'gauge1', m = 'steel') { A.tube(m, [[x, y, z], [x, y, z + 0.035]], r, '#30342f', 14); A.print(n, x, y, z + 0.036, r * 1.82, { off: 0.002 }); }
/** Oil on a floor. */
export function oil(A, x, z, w, yaw = 0, y = 0.004) { A.flat('oil', x, y, z, w, yaw, { lift: 0.004 }); }

export function generator(K, x, z, no, R) {
  const C = K.b('conc'), S = K.b('steel'), So = K.b('solid'), G = '#93a897', G2 = '#7b9080', D = '#46524c', Y = '#c39a1e', was = K.region, base = new At(K, x, 0, z, 0);
  C.cyl(x, 0, z, 3.0, 0.22, '#b5b2a6', { seg: 44 }); S.cyl(x, 0.22, z, 2.7, 0.07, D, { seg: 48 }); S.cyl(x, 0.29, z, 2.5, 1.42, G, { seg: 48, caps: false }); S.cyl(x, 0.29, z, 2.53, 0.16, G2, { seg: 48 }); S.cyl(x, 1.58, z, 2.53, 0.13, G2, { seg: 48 });
  S.cyl(x, 1.71, z, 2.68, 0.13, '#6f7f74', { seg: 48 }); S.cyl(x, 1.84, z, 1.32, 0.12, G2, { seg: 36 }); S.cyl(x, 1.96, z, 1.12, 0.36, G, { seg: 36 }); S.cyl(x, 2.32, z, 1.18, 0.05, G2, { seg: 36 });
  S.cyl(x, 2.37, z, 0.74, 0.86, '#b9bba6', { seg: 32 }); S.cyl(x, 3.23, z, 0.79, 0.06, D, { seg: 32 }); S.cyl(x, 3.29, z, 0.74, 0.12, '#b9bba6', { seg: 32, rTop: 0.4 }); S.cyl(x, 3.41, z, 0.27, 0.3, G2, { seg: 20 }); S.cyl(x, 3.71, z, 0.27, 0.05, D, { seg: 20, rTop: 0.2 });
  K.region = 'in:gen' + no;
  boltRing(S, x, 0.29, z, 2.62, 40, { s: 0.026, h: 0.034 }); boltRing(S, x, 1.96, z, 1.24, 24); boltRing(S, x, 2.37, z, 1.1, 20); boltRing(S, x, 3.29, z, 0.765, 16, { s: 0.016 });
  for (let k = 0; k < 12; k++) {                                   // twelve bolted segments
    const a = (k / 12) * T, J = onDrum(K, x, 0, z, a + PI / 12, 2.5), A = onDrum(K, x, 0, z, a, 2.5);
    J.box('steel', -0.055, 0.45, -0.03, 0.055, 1.58, 0.024, G2); for (let i = 0; i < 6; i++) for (const s of [-0.032, 0.032]) J.box('steel', s - 0.012, 0.54 + i * 0.19, 0.024, s + 0.012, 0.564 + i * 0.19, 0.04, '#90958e');
    if (k === 0 || k === 2 || k === 6 || k === 8 || k === 10) { A.box('steel', -0.42, 0.62, -0.05, 0.42, 1.42, 0.03, D); A.box('solid', -0.37, 0.67, 0.0, 0.37, 1.37, 0.034, '#0c0f0d'); for (let i = 0; i < 9; i++) A.bar('steel', [-0.37, 0.71 + i * 0.077, 0.034], [0.37, 0.71 + i * 0.077, 0.034], 0.012, G, 0.055); }     // louvres of the cooling air
    else if (k === 1 || k === 5 || k === 11) { const L = []; for (let i = 0; i <= 20; i++) L.push([Math.cos((i / 20) * T) * 0.2, 1.05 + Math.sin((i / 20) * T) * 0.2, 0.035]); A.tube('steel', L, 0.03, G2, 6); A.tube('glass', [[0, 1.05, -0.02], [0, 1.05, 0.03]], 0.19, '#141c1a', 20); for (let i = 0; i < 8; i++) { const q = (i / 8) * T; A.box('steel', Math.cos(q) * 0.2 - 0.012, 1.038 + Math.sin(q) * 0.2, 0.06, Math.cos(q) * 0.2 + 0.012, 1.062 + Math.sin(q) * 0.2, 0.076, '#90958e'); } }      // inspection window
    else if (k === 4) { A.box('steel', -0.36, 0.5, 0, 0.36, 1.54, 0.03, G2); A.box('steel', -0.32, 0.54, 0.03, 0.32, 1.5, 0.05, G); for (const y of [0.68, 1.32]) A.box('steel', -0.36, y, 0.03, -0.28, y + 0.1, 0.07, D); A.box('steel', 0.2, 0.98, 0.05, 0.28, 1.1, 0.1, '#b8bab0'); }      // man door
    else if (k === 7) { A.box('steel', -0.5, 0.12, -0.05, 0.5, 1.5, 0.46, '#7d8a80'); A.box('steel', -0.44, 0.3, 0.46, 0.44, 1.42, 0.475, '#8d998e'); for (const [u, v] of [[-0.4, 0.36], [0.4, 0.36], [-0.4, 0.86], [0.4, 0.86], [-0.4, 1.36], [0.4, 1.36]]) A.box('steel', u - 0.014, v - 0.014, 0.475, u + 0.014, v + 0.014, 0.49, '#c0c2b8'); for (const u of [-0.3, -0.1, 0.1, 0.3]) A.tube('solid', [[u, 0.14, 0.3], [u, -0.01, 0.3]], 0.045, '#1b1c1a', 8); const p = A.p(0, 1.0, 0.48); K.sign('高電圧', p[0], p[1], p[2], A.yaw, 0.5, 0.26, { bg: '#f1eee2', fg: '#1a1a1a', style: 'danger', off: 0.004 }); A.shade(0, 0.2, 1.1, 0.7, 0.6); }      // cable box
    else if (k === 9) { A.box('steel', -0.46, 0.72, 0, 0.46, 1.34, 0.07, '#6f7c72'); [-0.3, 0, 0.3].forEach((u, i) => dial(A, u, 1.14, 0.07, 0.09, i === 1 ? 'gauge1' : 'gauge2')); for (const u of [-0.3, -0.1, 0.1, 0.3]) A.tube('steel', [[u, 0.74, 0.03], [u, 0.5, 0.05], [u, 0.24, 0.12]], 0.011, '#a9793f', 6); for (let i = 0; i < 4; i++) A.box('solid', -0.36 + i * 0.2, 0.84, 0.07, -0.24 + i * 0.2, 0.89, 0.074, '#ded8be'); }      // thermometers of the bearings
    else if (k === 3) { A.box('steel', -0.3, 0.5, 0, 0.3, 0.82, 0.012, '#b99a5a'); for (let i = 0; i < 5; i++) A.box('solid', -0.25, 0.55 + i * 0.05, 0.012, -0.25 + 0.3 + R() * 0.2, 0.568 + i * 0.05, 0.0135, '#3a2c14'); }      // maker's plate under the number
  }
  // deck: eight chequer plates, handrail with a gap and a ladder on the west side
  for (let k = 0; k < 8; k++) { const a = (k / 8) * T, A = onDrum(K, x, 1.84, z, a, 1.32); A.box('solid', -0.006, 0, 0.02, 0.006, 0.004, 1.3, '#1c211e'); const B = onDrum(K, x, 1.84, z, a + PI / 8, 1.1); B.box('steel', -0.07, 0, 0, 0.07, 0.02, 1.32, G2); B.box('steel', -0.014, 0.02, 0, 0.014, 0.24, 1.3, G); B.box('steel', -0.08, 0.24, 0, 0.08, 0.26, 1.28, G2); for (const q of [1.02, 1.2]) for (const s of [-0.045, 0.045]) B.box('steel', s - 0.014, 0.02, q - 0.014, s + 0.014, 0.05, q + 0.014, '#90958e'); }
  const ring = []; for (let i = 0; i <= 30; i++) { const a = PI + 0.16 + (i / 30) * (T - 0.32); ring.push([Math.cos(a) * 2.56, 0, Math.sin(a) * 2.56]); } for (const h of [0.5, 0.95]) base.tube('steel', ring.map((p) => [p[0], 1.84 + h, p[2]]), 0.019, Y, 6); for (let i = 0; i <= 30; i += 3) base.tube('steel', [[ring[i][0], 1.8, ring[i][2]], [ring[i][0], 2.79, ring[i][2]]], 0.019, Y, 6);
  { const A = onDrum(K, x, 0, z, PI, 2.7); for (const s of [-0.24, 0.24]) A.tube('steel', [[s, 0, 0.12], [s, 1.95, 0.12], [s, 2.6, 0.04], [s, 2.79, -0.12]], 0.018, Y, 6); for (let i = 0; i < 6; i++) A.tube('steel', [[-0.24, 0.3 + i * 0.3, 0.12], [0.24, 0.3 + i * 0.3, 0.12]], 0.013, Y, 5); }
  // exciter: brush windows with wire mesh, lifting eyes; thermometer on the bearing
  for (let k = 0; k < 6; k++) { const A = onDrum(K, x, 2.37, z, (k / 6) * T + 0.26, 0.74); A.box('steel', -0.19, 0.22, -0.02, 0.19, 0.66, 0.012, D); A.box('solid', -0.155, 0.255, 0, 0.155, 0.625, 0.014, '#15110c'); for (let i = 0; i < 6; i++) A.box('steel', -0.14 + i * 0.053, 0.255, 0.014, -0.134 + i * 0.053, 0.625, 0.019, '#8f8a76'); for (let i = 0; i < 6; i++) A.box('steel', -0.155, 0.29 + i * 0.06, 0.014, 0.155, 0.296 + i * 0.06, 0.018, '#8f8a76'); }
  for (const a of [0.8, 0.8 + PI]) { const A = onDrum(K, x, 3.29, z, a, 0.62), L = []; for (let i = 0; i <= 10; i++) L.push([Math.cos((i / 10) * T) * 0.05, 0.1 + Math.sin((i / 10) * T) * 0.05, 0]); A.tube('steel', L, 0.014, '#8a8f88', 5); }
  // cooling water (blue) and lubricating oil (dark yellow) come out of the floor
  for (const [a, c] of [[-0.62, '#4a7390'], [-0.8, '#4a7390'], [3.52, '#a5832c']]) { const A = onDrum(K, x, 0, z, a, 2.5); A.tube('steel', [[0, 0.52, -0.05], [0, 0.52, 0.5], [0, 0.46, 0.58], [0, -0.02, 0.6]], 0.05, c, 10); A.tube('steel', [[0, 0.52, 0.02], [0, 0.52, 0.05]], 0.095, D, 12); A.tube('steel', [[0, 0.52, 0.2], [0, 0.52, 0.34]], 0.075, '#5a655e', 10); A.tube('steel', [[0, 0.52, 0.27], [0, 0.76, 0.27]], 0.014, '#8a8f88', 6); wheel(A.sub(0, 0.76, 0.27, 0), 0, 0, 0, 0.09, '#a8321f', { flat: true, t: 0.009 }); A.box('conc', -0.1, 0, 0.5, 0.1, 0.05, 0.7, '#a9a69a'); A.shade(0, 0.6, 0.3, 0.3, 0.6); }
  base.shade(0, 0, 7.0, 7.0, 0, 0.06); oil(base, 2.2, -4.0, 1.5, 0.6); oil(base, 1.7, -4.9, 0.9, 2.4); oil(base, -3.1, 1.6, 0.8, 1.1); oil(base, 2.9, 2.1, 0.6, 0.2);
  K.region = was; void So;
}

/** Oil pressure unit of the governor: tank with sight glass, pump and motor on a drip tray. */
export function oilUnit(K, x, z) {
  const S = K.b('steel'), C = '#a5832c', A = new At(K, x, 0, z, 0); S.cyl(x, 0.12, z, 0.42, 1.22, C, { seg: 28 }); S.cyl(x, 1.34, z, 0.42, 0.16, C, { seg: 28, rTop: 0.16 }); S.cyl(x, 0.02, z, 0.47, 0.1, '#4b524d', { seg: 28 });
  A.box('steel', -0.56, 0, -0.5, 0.56, 0.03, 0.62, '#59625c'); for (const y of [0.42, 1.06]) S.cyl(x, y, z, 0.428, 0.03, '#8c6e22', { seg: 28 }); A.tube('steel', [[0.2, 0.42, 0.42], [0.2, 0.42, 0.46], [0.2, 1.1, 0.46], [0.2, 1.1, 0.42]], 0.014, '#9a9c94', 6); A.tube('glass', [[0.2, 0.5, 0.46], [0.2, 1.02, 0.46]], 0.018, '#6b5a22', 8); dial(A, -0.12, 1.12, 0.4, 0.08); A.tube('steel', [[0, 1.5, 0], [0, 1.62, 0], [0.12, 1.66, 0]], 0.022, '#9a9c94', 8);
  A.tube('steel', [[-0.3, 0.2, 0.5], [0.0, 0.2, 0.5]], 0.09, '#41607a', 14); A.tube('steel', [[0.03, 0.2, 0.5], [0.16, 0.2, 0.5]], 0.065, '#6a4a30', 12); A.shade(0, 0.05, 1.2, 1.2, 0.6); oil(A, 0.5, 0.75, 0.9, 1.3);
}

/** Turbine case in the basement: spiral casing, bolted head cover, servo motors that move the guide vanes. */
export function turbine(K, x, y, z, no) {
  const S = K.b('steel'), P = '#6b776f', D = '#414b46', B = '#3d5a7a', was = K.region, base = new At(K, x, y, z, 0);
  { const L = []; for (let i = 0; i <= 22; i++) { const a = -0.35 + (i / 22) * 5.4, r = 1.95 - (i / 22) * 0.35; L.push([x + Math.cos(a) * r, y + 0.62, z + Math.sin(a) * r]); } for (let i = 0; i < 22; i++) for (let j = 0; j < 20; j++) { const V = (a, b) => { const f = a / 22, c = -0.35 + f * 5.4, r = 0.62 - f * 0.32, t = b / 20 * T, o = Math.cos(t) * r, h = Math.sin(t) * r, q = L[a]; return [[q[0] + Math.cos(c) * o, q[1] + h, q[2] + Math.sin(c) * o], [Math.cos(t) * Math.cos(c), Math.sin(t), Math.cos(t) * Math.sin(c)], [f * 9, b / 20 * 1.6]]; }, a = V(i, j), b = V(i, j + 1), c = V(i + 1, j + 1), d = V(i + 1, j), g = 0.09 + 0.03 * Math.sin(i * 2.7 + j * 1.3), u = j / 20, low = u > 0.5 ? 0.62 : 1, k = [g * 1.0 * low, g * 1.14 * low, g * 1.02 * low]; for (const [p, q, e] of [[a, b, c], [a, c, d]]) for (const w of [p, q, e]) S._v(w[0], ...w[1], k, w[2]); } for (let i = 0; i <= 22; i += 4) { const a = L[Math.max(0, Math.min(21, i))], c = -0.35 + (i / 22) * 5.4, r = 0.62 - (i / 22) * 0.32, P2 = []; for (let j = 0; j <= 20; j++) { const t = j / 20 * T; P2.push([L[i][0] + Math.cos(c) * Math.cos(t) * (r + 0.02), L[i][1] + Math.sin(t) * (r + 0.02), L[i][2] + Math.sin(c) * Math.cos(t) * (r + 0.02)]); } S.tube(P2, 0.035, i % 8 ? '#525d55' : '#6d5a48', 6); void a; } for (let i = 2; i < 22; i += 5) { const c = -0.35 + (i / 22) * 5.4; S.obox(L[i][0], y - 0.02, L[i][2], 0.5, 0.16, 0.3, -c, '#8a887c'); } }      // spiral casing
  S.cyl(x, y, z, 1.6, 1.2, P, { seg: 40 }); S.cyl(x, y + 1.2, z, 1.72, 0.1, D, { seg: 40 }); S.cyl(x, y + 1.3, z, 1.3, 0.14, P, { seg: 36 }); S.cyl(x, y + 1.44, z, 0.62, 0.6, P, { seg: 28, rTop: 0.5 }); S.cyl(x, y + 2.04, z, 0.56, 0.06, D, { seg: 28 }); S.cyl(x, y + 2.1, z, 0.21, -y - 2.45, '#a9ada4', { seg: 20 });
  K.region = 'in:tur' + no; boltRing(S, x, y + 1.3, z, 1.62, 32); boltRing(S, x, y + 1.44, z, 1.18, 18); boltRing(S, x, y + 2.1, z, 0.49, 12);
  for (let i = 0; i < 16; i++) { const A = onDrum(K, x, y + 1.44, z, (i / 16) * T, 0.95); A.cyl('steel', 0, 0, 0, 0.055, 0.12, '#8d9189', { seg: 10 }); A.bar('steel', [0, 0.1, 0], [0.17, 0.1, -0.1], 0.03, '#7c8279', 0.06); }      // guide-vane levers
  for (const s of [-1, 1]) { const A = base.sub(0, 1.62, s * 1.05, 0); A.tube('steel', [[-0.9 * s, 0, 0], [-0.25 * s, 0, 0]], 0.11, B, 14); A.tube('steel', [[-0.25 * s, 0, 0], [0.45 * s, 0, 0]], 0.03, '#c0c3ba', 8); A.box('steel', -1.0, -0.2, -0.12, 1.0, -0.14, 0.12, D); for (const q of [-0.9 * s, -0.28 * s]) A.tube('steel', [[q - 0.03, 0, 0], [q + 0.03, 0, 0]], 0.14, D, 14); }
  oil(base, -2.2, 0.6, 1.1, 0.4, 0.03); oil(base, 0.4, -2.4, 0.9, 2, 0.03); K.region = was;
}

/** Butterfly valve in a pipe along x (r = pipe radius, y = pipe axis above the frame origin). */
export function inletValve(K, x, y, z, { h = 1.25, r = 1.0, c = '#3f6286' } = {}) {
  const S = K.b('steel'), D = '#3a4149', was = K.region, ay = y + h, A = new At(K, x, y, z, 0);
  S.cyl(x - 0.32, ay, z, r + 0.14, 0.64, c, { seg: 40, axis: 'x' }); for (const q of [-0.4, 0.32]) S.cyl(x + q, ay, z, r + 0.27, 0.08, '#55707f', { seg: 40, axis: 'x' }); for (const q of [-0.5, 0.42]) S.cyl(x + q, ay, z, r + 0.27, 0.08, '#8f8475', { seg: 40, axis: 'x' });
  K.region = 'in:valve'; for (const q of [-0.53, 0.5]) boltRing(S, x + q, ay, z, r + 0.2, 28, { axis: 'x', s: 0.028, h: 0.03 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * T + 0.5; S.bar([x - 0.3, ay + Math.cos(a) * (r + 0.17), z + Math.sin(a) * (r + 0.17)], [x + 0.3, ay + Math.cos(a) * (r + 0.17), z + Math.sin(a) * (r + 0.17)], 0.035, c, 0.12); }      // ribs
  for (const s of [-1, 1]) { S.cyl(x, ay, z + (s > 0 ? r + 0.1 : -r - 0.34), 0.24, 0.24, c, { seg: 20, axis: 'z' }); boltRing(S, x, ay, z + s * (r + 0.35), 0.19, 8, { axis: 'z', s: 0.018 }); A.box('conc', -0.5, 0, s * 0.72 - 0.16, 0.5, h - r * 0.72, s * 0.72 + 0.16, '#a7a499'); }
  // crank with the counterweight that shuts the valve when the oil pressure is gone; servo cylinder; bypass
  const f = z + r + 0.44; S.bar([x, ay, f], [x + 0.95, ay + 0.34, f], 0.09, D, 0.2); S.cyl(x + 1.08, ay + 0.38, f - 0.16, 0.36, 0.32, '#6a4a30', { seg: 26, axis: 'z' }); boltRing(S, x + 1.08, ay + 0.38, f + 0.16, 0.24, 6, { axis: 'z' }); S.cyl(x, ay, f - 0.12, 0.17, 0.24, D, { seg: 18, axis: 'z' }); S.tube([[x + 0.45, y + 0.12, f], [x + 0.45, y + 0.82, f]], 0.1, '#7e8a80', 14); S.tube([[x + 0.45, y + 0.82, f], [x + 0.45, ay + 0.14, f]], 0.032, '#c0c3ba', 8); S.box(x + 0.28, y, f - 0.15, x + 0.62, y + 0.12, f + 0.15, D);
  A.tube('steel', [[-0.72, h + 0.7, 0.62], [-0.72, h + 0.92, 0.84], [-0.5, h + 1.0, 0.9], [0.5, h + 1.0, 0.9], [0.72, h + 0.92, 0.84], [0.72, h + 0.7, 0.62]], 0.07, c, 12); A.tube('steel', [[-0.12, h + 1.0, 0.9], [0.12, h + 1.0, 0.9]], 0.12, '#4c6a80', 12); A.tube('steel', [[0, h + 1.0, 0.9], [0, h + 1.3, 0.9]], 0.018, '#9a9c94', 6); wheel(A, 0, h + 1.3, 0.9, 0.16, '#a8321f', { flat: true, t: 0.012 });
  // gearbox with the hand wheel on top, opening dial
  S.box(x - 0.24, ay + r + 0.12, z - 0.24, x + 0.24, ay + r + 0.5, z + 0.24, '#55707f'); S.cyl(x, ay + r + 0.5, z, 0.09, 0.42, D, { seg: 12 }); wheel(A, 0, h + r + 0.95, 0, 0.38, '#a8321f', { flat: true, t: 0.02 }); const F = new At(K, x, y, z, PI / 2); dial(F, 0, h + r + 0.32, 0.24, 0.11, 'gauge1');
  A.shade(0, 0, 2.0, 2.8, 0.62); oil(A, 0.8, 1.7, 0.9, 1.2, 0.05); K.region = was;
}

// ------------------------------------------------------------ things standing about in the halls (local frame, middle of the footprint)
/** Body of revolution about the frame's y axis from [radius, y] points; rough = 1 flat faces. */
export function lathe(A, m, prof, c, n = 32) { for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < n; i++) { const a = (i / n) * T, b = ((i + 1) / n) * T, q = (r, y, t) => [Math.cos(t) * r, y, Math.sin(t) * r], [r0, y0] = prof[k], [r1, y1] = prof[k + 1]; A.quad(m, [q(r0, y0, b), q(r0, y0, a), q(r1, y1, a), q(r1, y1, b)], c, [[(b * r0), y0], [(a * r0), y0], [(a * r1), y1 + Math.abs(r0 - r1)], [(b * r1), y1 + Math.abs(r0 - r1)]]); } }
/** Closed drum lying along the frame's x axis. */
function drum(A, m, x0, x1, y, z, r, c, n = 20, cap = c) { A.tube(m, [[x0, y, z], [x1, y, z]], r, c, n); for (const [x, s] of [[x0, -1], [x1, 1]]) for (let i = 0; i < n; i += 2) { const p = (k) => { const a = (k / n) * T; return [x, y + Math.sin(a) * r, z + Math.cos(a) * r]; }, q = [[x, y, z], p(i), p(i + 1), p(i + 2)]; A.quad(m, s < 0 ? q.reverse() : q, cap); } }
/** Spare Francis runner on timbers: crown, thirteen twisted blades, band. */
export function runner(A) {
  const c = '#a9aa9c', N = 13; for (const z of [-0.62, 0.62]) A.box('wood', -1.25, 0, z - 0.11, 1.25, 0.2, z + 0.11, '#8f7a5c'); for (const x of [-0.8, 0.8]) A.box('wood', x - 0.1, 0.2, -0.95, x + 0.1, 0.3, 0.95, '#9b8664');
  lathe(A, 'steel', [[0.99, 0.3], [1.06, 0.3], [1.08, 0.36], [1.06, 0.58], [0.99, 0.6]], c, 40); lathe(A, 'steel', [[0.99, 0.6], [0.985, 0.45], [0.99, 0.3]], '#7b7c70', 40);
  lathe(A, 'steel', [[0.3, 1.02], [0.7, 1.06], [1.0, 1.1], [1.02, 1.17], [0.98, 1.22], [0.66, 1.3], [0.42, 1.42], [0.4, 1.56], [0.24, 1.56], [0.23, 1.2]], c, 40); lathe(A, 'solid', [[0.23, 1.24], [0.001, 1.24]], '#141513', 24); boltRing(A.b('steel'), ...A.p(0, 1.56, 0), 0.32, 12, { s: 0.024, h: 0.03 });
  const P = (k, u, v) => { const r = (1 - u) * 1.0 + u * (0.4 + 0.46 * v), a = (k / N) * T + u ** 1.7 * 0.62 + v * 0.16 + u * v * 0.24, y = 1.12 - v * 0.7 - u * 0.09 * (1 - v) + u * v * 0.03; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let k = 0; k < N; k++) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const Q = [P(k, i / 4, (j + 1) / 3), P(k, (i + 1) / 4, (j + 1) / 3), P(k, (i + 1) / 4, j / 3), P(k, i / 4, j / 3)], d = i === 3 ? '#b8a88a' : k % 4 ? '#9c9d90' : '#93897a'; A.quad('steel', Q, d); A.quad('steel', [...Q].reverse(), d); }
  for (let k = 0; k < N; k++) A.tube('steel', [P(k, 0, 0), P(k, 0, 0.5), P(k, 0, 1)], 0.017, '#b3b3a5', 6);
  A.K.sign('予備ランナー', ...A.p(0, 0.45, 1.12), A.yaw, 0.62, 0.24, { bg: '#e8e2cc', fg: '#8a2f22', sub: '２号機用　持出禁止' }); A.shade(0, 0, 2.3, 2.1, 0.72, 0.24);
}
/** Horizontal pump with its motor on a common bed; x along the shaft, delivery pipe going up to height h. */
export function pumpSet(A, no = '1', c = '#4a7a92', h = 2.6) {
  const G = '#7f8e88', D = '#24282a'; A.box('conc', -1.0, 0, -0.34, 1.0, 0.16, 0.34, '#b3b0a3'); for (const z of [-0.24, 0.2]) A.box('steel', -0.92, 0.16, z, 0.72, 0.24, z + 0.04, D); for (const x of [-0.86, -0.2, 0.34]) A.box('steel', x - 0.03, 0.16, -0.24, x + 0.03, 0.235, 0.24, D);
  drum(A, 'steel', -0.82, -0.18, 0.55, 0, 0.235, G, 20); for (let i = 0; i < 18; i++) { const a = (i / 18) * T, y = 0.55 + Math.sin(a) * 0.245, z = Math.cos(a) * 0.245; if (Math.sin(a) < -0.75) continue; A.bar('steel', [-0.76, y, z], [-0.24, y, z], 0.013, G, 0.026); }
  drum(A, 'steel', -0.96, -0.8, 0.55, 0, 0.255, '#6d7b76', 20, '#48534f'); for (let i = 0; i < 6; i++) A.tube('steel', [[-0.963, 0.55 + (i - 2.5) * 0.075, -Math.sqrt(0.058 - ((i - 2.5) * 0.075) ** 2)], [-0.963, 0.55 + (i - 2.5) * 0.075, Math.sqrt(0.058 - ((i - 2.5) * 0.075) ** 2)]], 0.006, '#9aa5a0', 4); drum(A, 'steel', -0.2, -0.13, 0.55, 0, 0.2, '#6d7b76', 18); for (const x of [-0.7, -0.32]) A.box('steel', x - 0.06, 0.24, -0.2, x + 0.06, 0.36, 0.2, '#6d7b76'); A.box('steel', -0.6, 0.76, -0.1, -0.36, 0.92, 0.12, '#6d7b76'); A.tube('steel', [[-0.48, 0.84, 0.12], [-0.48, 0.84, 0.3], [-0.48, 0.02, 0.33]], 0.018, D, 6);
  drum(A, 'steel', -0.13, 0.12, 0.55, 0, 0.12, '#c8a81e', 14); A.box('steel', -0.12, 0.24, -0.12, 0.1, 0.5, 0.12, '#c8a81e'); A.tube('steel', [[0.12, 0.55, 0], [0.34, 0.55, 0]], 0.1, c, 14); A.box('steel', 0.18, 0.24, -0.1, 0.3, 0.48, 0.1, c);
  drum(A, 'steel', 0.34, 0.56, 0.55, 0, 0.32, c, 26); drum(A, 'steel', 0.4, 0.5, 0.55, 0, 0.365, c, 26); A.box('steel', 0.36, 0.24, -0.2, 0.54, 0.36, 0.2, c); A.tube('steel', [[0.56, 0.55, 0], [0.86, 0.55, 0]], 0.13, c, 16); drum(A, 'steel', 0.82, 0.87, 0.55, 0, 0.2, '#5d6b70', 18);
  { const [x, y, z] = A.p(0.84, 0.55, 0); void y; boltRing(A.b('steel'), x, A.y + 0.55, z, 0.17, 8, { axis: Math.abs(A.s) > 0.7 ? 'z' : 'x', s: 0.014, h: 0.06 }); } A.tube('steel', [[0.45, 0.6, -0.24], [0.45, h, -0.24]], 0.085, c, 14); for (const y of [0.98, 1.06, 1.5]) A.cyl('steel', 0.45, y, -0.24, 0.15, 0.035, '#5d6b70', { seg: 18 }); A.cyl('steel', 0.45, 1.12, -0.24, 0.13, 0.36, '#a83a24', { seg: 18 }); A.tube('steel', [[0.45, 1.3, -0.24], [0.45, 1.3, 0.02]], 0.03, '#5d6b70', 8); wheel(A, 0.45, 1.3, 0.03, 0.13, '#a83a24', { t: 0.011 });
  A.tube('steel', [[0.45, 0.9, 0], [0.45, 1.02, 0]], 0.012, '#b08a3a', 6); dial(A, 0.45, 1.06, 0.0, 0.055, 'gauge2'); A.K.sign(`No.${no}`, ...A.p(-0.5, 0.56, 0.262), A.yaw, 0.2, 0.12, { bg: '#e8e2cc', fg: '#1d2a3a', off: 0.004 }); A.shade(0, 0, 2.0, 0.7, 0.68, 0.2);
}
/** Pressure-oil set of the governors: two air-oil bottles and a sump tank with two pumps on it. 4.2 × 1.2 m. */
export function oilTanks(A) {
  const c = '#8d9c93', D = '#2a2f30'; for (const [x, n] of [[-1.45, '1'], [-0.3, '2']]) {
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; A.bar('steel', [x + Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [x + Math.cos(a) * 0.4, 0.4, Math.sin(a) * 0.4], 0.07, D); }
    lathe(A.sub(x, 0, 0), 'steel', [[0.02, 0.24], [0.3, 0.28], [0.46, 0.4], [0.5, 0.52], [0.5, 2.0], [0.46, 2.12], [0.3, 2.24], [0.02, 2.29]], c, 30); for (const y of [0.92, 1.56]) A.cyl('steel', x, y, 0, 0.504, 0.02, '#7b8a81', { seg: 30, caps: false }); A.tube('solid', [[x + 0.16, 0.7, 0.505], [x + 0.16, 1.75, 0.505]], 0.017, '#d8dfd2', 8); for (const y of [0.7, 1.75]) A.box('steel', x + 0.13, y - 0.04, 0.44, x + 0.19, y + 0.04, 0.54, '#b08a3a'); A.box('solid', x + 0.185, 0.72, 0.5, x + 0.21, 1.73, 0.504, '#e8e4d4'); for (let k = 0; k < 9; k++) A.box('solid', x + 0.187, 0.78 + k * 0.11, 0.504, x + 0.208, 0.786 + k * 0.11, 0.506, '#1d2a3a');
    dial(A, x - 0.12, 1.62, 0.5, 0.085, 'gauge1'); A.cyl('steel', x, 2.29, 0, 0.05, 0.16, '#b08a3a', { seg: 10 }); A.tube('steel', [[x, 2.4, 0], [x, 2.62, 0], [x, 2.62, -0.5], [x, 3.6, -0.5]], 0.03, '#8a6a3a', 8); A.K.sign(`圧油タンク ${n}`, ...A.p(x - 0.08, 1.14, 0.505), A.yaw, 0.46, 0.13, { bg: '#1d2a3a', off: 0.006 });
  }
  A.box('steel', 0.45, 0.1, -0.5, 2.1, 0.85, 0.5, c); A.box('steel', 0.42, 0.85, -0.53, 2.13, 0.89, 0.53, '#7b8a81'); for (const x of [0.6, 1.95]) A.box('steel', x - 0.06, 0, -0.45, x + 0.06, 0.1, 0.45, D); for (const x of [0.86, 1.28, 1.7]) A.box('steel', x - 0.006, 0.14, 0.5, x + 0.006, 0.82, 0.512, '#7b8a81'); A.cyl('steel', 1.28, 0.48, 0.5, 0.17, 0.03, '#7b8a81', { axis: 'z', seg: 18 }); { const q = A.p(1.28, 0.48, 0.53); boltRing(A.b('steel'), ...q, 0.14, 8, { axis: Math.abs(A.s) > 0.7 ? 'x' : 'z', s: 0.012, h: 0.02 }); }
  for (const [x, col] of [[0.86, '#4a7a92'], [1.62, '#4a7a92']]) { A.cyl('steel', x, 0.89, -0.05, 0.19, 0.05, D, { seg: 18 }); A.cyl('steel', x, 0.94, -0.05, 0.15, 0.2, '#6d7b76', { seg: 18 }); A.cyl('steel', x, 1.14, -0.05, 0.17, 0.42, col, { seg: 20 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * T; A.box('steel', x + Math.cos(a) * 0.178 - 0.008, 1.18, -0.05 + Math.sin(a) * 0.178 - 0.008, x + Math.cos(a) * 0.178 + 0.008, 1.5, -0.05 + Math.sin(a) * 0.178 + 0.008, col); } A.cyl('steel', x, 1.56, -0.05, 0.18, 0.09, D, { seg: 18, rTop: 0.14 }); A.tube('steel', [[x + 0.15, 1.02, -0.05], [x + 0.28, 1.02, -0.05], [x + 0.28, 1.02, -0.38], [-0.3, 1.02, -0.38], [-0.3, 0.32, -0.3]], 0.03, '#8a6a3a', 8); }
  A.flat('oil', 1.2, 0.004, 0.95, 1.5, 0.4, { lift: 0.004 }); A.shade(0.3, 0, 4.2, 1.1, 0.7, 0.22);
}
/** Generator shaft on two cradles, half of it still in its greased wrapping. x along the shaft, L long. */
export function shaft(A, L = 3.4) {
  const y = 0.62, S = '#c3c7c2'; for (const x of [-L * 0.3, L * 0.3]) { A.box('plank', x - 0.13, 0, -0.5, x + 0.13, 0.16, 0.5, '#8f7a5c'); A.box('plank', x - 0.11, 0.16, -0.36, x + 0.11, 0.32, 0.36, '#9b8664'); for (const s of [-1, 1]) A.quad('plank', s > 0 ? [[x + 0.11, 0.32, 0.36], [x + 0.11, 0.32, 0.02], [x + 0.11, 0.4, 0.14], [x + 0.11, 0.56, 0.34]] : [[x + 0.11, 0.32, -0.02], [x + 0.11, 0.32, -0.36], [x + 0.11, 0.56, -0.34], [x + 0.11, 0.4, -0.14]], '#9b8664'); A.box('plank', x - 0.11, 0.32, 0.17, x + 0.11, 0.52, 0.36, '#9b8664'); A.box('plank', x - 0.11, 0.32, -0.36, x + 0.11, 0.52, -0.17, '#9b8664'); }
  A.tube('steel', [[-L / 2 + 0.1, y, 0], [L / 2 - 0.1, y, 0]], 0.185, S, 24); for (const [a, b, r, c] of [[-L / 2, -L / 2 + 0.13, 0.4, '#aeb2ab'], [L / 2 - 0.13, L / 2, 0.4, '#aeb2ab'], [-L * 0.12, -L * 0.02, 0.23, '#d0d3cd'], [L * 0.34, L * 0.38, 0.22, '#d0d3cd']]) drum(A, 'steel', a, b, y, 0, r, c, 28);
  for (const x of [-L / 2 + 0.13, L / 2 - 0.16]) { const q = A.p(x, y, 0); boltRing(A.b('steel'), ...q, 0.31, 12, { axis: Math.abs(A.s) > 0.7 ? 'z' : 'x', s: 0.028, h: 0.03, c: '#23282a' }); } A.tube('cloth', [[L * 0.03, y, 0], [L * 0.32, y, 0]], 0.2, '#a08c5c', 18); for (const x of [0.06, 0.17, 0.29]) A.tube('cloth', [[L * x - 0.012, y, 0], [L * x + 0.012, y, 0]], 0.208, '#d8d0b4', 16); A.shade(0, 0, L, 0.7, 0.66, 0.24);
}
/** Taped stator coils on a pallet, waiting to be fitted. */
export function coils(A) {
  for (const z of [-0.4, 0, 0.4]) A.box('plank', -0.95, 0, z - 0.05, 0.95, 0.09, z + 0.05, '#8f7a5c'); for (let i = 0; i < 7; i++) A.box('plank', -0.93 + i * 0.29, 0.09, -0.5, -0.81 + i * 0.29, 0.112, 0.5, '#a08a66');
  for (let i = 0; i < 11; i++) { const y = 0.15 + (i >> 1) * 0.085, o = (i % 2 ? 0.24 : -0.24) + Math.sin(i * 7.1) * 0.018, e = Math.sin(i * 3.7) * 0.03, c = i % 3 ? '#6f5236' : '#63492f', L = [[-0.86 + e, 0], [-0.58 + e, 0.19], [0.58 + e, 0.19], [0.86 + e, 0], [0.58 + e, -0.19], [-0.58 + e, -0.19]]; for (let k = 0; k < 6; k++) { const [x0, z0] = L[k], [x1, z1] = L[(k + 1) % 6]; A.bar('solid', [x0, y, z0 + o], [x1, y, z1 + o], 0.05, c, 0.075); } for (const s of [-1, 1]) A.bar('steel', [s * 0.86 + e, y, o], [s * 0.97 + e, y + 0.01, o + 0.03], 0.024, '#b8683a', 0.03); }
  A.shade(0, 0, 1.9, 1.05, 0.7, 0.2);
}

/**
 * Main transformer 6.6 / 66 kV on its plinth: ribbed tank on skids, four radiator banks with headers and valves, conservator with level gauge and
 * breather, gooseneck vent, porcelain bushings, cabinet. A = middle of the plinth top; the high-voltage terminals end at (±1.0 / 0, 4.45, −0.8).
 */
export function mainTransformer(A) {
  const M = 'steel', G = '#8a958f', G2 = '#7a857f', DK = '#4b534f', PC = '#6b4232', PD = '#54321f', B = A.b(M);
  for (const z of [-0.8, 0.8]) { A.box(M, -1.95, 0, z - 0.08, 1.95, 0.04, z + 0.08, DK); A.box(M, -1.95, 0.04, z - 0.02, 1.95, 0.17, z + 0.02, DK); A.box(M, -1.95, 0.17, z - 0.08, 1.95, 0.21, z + 0.08, DK); }
  // tank: stiffeners, bolted flange, cover; paint worn at the corners
  A.box(M, -1.7, 0.21, -1.1, 1.7, 2.7, 1.1, G); for (const s of [-1, 1]) { const q = (a, b) => (s > 0 ? [a, b] : [-b, -a]); for (const x of [-1.5, -0.12, 0.12, 1.5]) { const [z0, z1] = q(1.1, 1.18); A.box(M, x - 0.045, 0.24, z0, x + 0.045, 2.66, z1, G2); } for (const z of [-0.72, 0, 0.72]) { const [x0, x1] = q(1.7, 1.78); A.box(M, x0, 0.24, z - 0.045, x1, 2.66, z + 0.045, G2); } { const [z0, z1] = q(1.1, 1.15); A.box(M, -1.7, 0.92, z0, 1.7, 0.98, z1, G2); } }
  A.box(M, -1.83, 2.7, -1.23, 1.83, 2.74, 1.23, G2); A.box(M, -1.8, 2.745, -1.2, 1.8, 2.785, 1.2, G); for (let i = 0; i < 13; i++) for (const z of [-1.17, 1.17]) A.cyl(M, -1.7 + i * 0.283, 2.785, z, 0.017, 0.03, '#a3a79c', { seg: 6 }); for (let i = 0; i < 8; i++) for (const x of [-1.77, 1.77]) A.cyl(M, x, 2.785, -1.0 + i * 0.286, 0.017, 0.03, '#a3a79c', { seg: 6 }); for (const x of [-1.45, 1.45]) for (const z of [-0.95, 0.95]) { A.box(M, x - 0.015, 2.785, z - 0.09, x + 0.015, 2.98, z + 0.09, G2); }
  // radiators: ten pressed panels a bank, headers above and below, a valve at each neck
  for (const s of [-1, 1]) for (const cx of [-0.82, 0.82]) {
    for (let i = 0; i < 10; i++) { const x = cx - 0.585 + i * 0.13, z0 = s > 0 ? 1.4 : -1.98, z1 = z0 + 0.58; A.box(M, x - 0.011, 0.5, z0, x + 0.011, 2.4, z1, i % 3 ? G : G2); for (const z of [z0 + 0.1, z0 + 0.29, z0 + 0.48]) A.box(M, x - 0.02, 0.56, z - 0.045, x + 0.02, 2.34, z + 0.045, G); }
    for (const y of [0.6, 2.3]) { A.tube(M, [[cx - 0.66, y, s * 1.69], [cx + 0.66, y, s * 1.69]], 0.062, G2, 12); for (const e of [-0.665, 0.665]) A.tube(M, [[cx + e - 0.006, y, s * 1.69], [cx + e + 0.006, y, s * 1.69]], 0.085, DK, 14); A.tube(M, [[cx, y, s * 1.7], [cx, y, s * 1.08]], 0.055, G2, 12); for (const z of [1.17, 1.3]) A.tube(M, [[cx, y, s * z], [cx, y, s * (z + 0.022)]], 0.1, DK, 16); A.tube(M, [[cx, y, s * 1.245], [cx, y + 0.13, s * 1.245]], 0.014, '#9a9c94', 6); A.bar(M, [cx - 0.09, y + 0.13, s * 1.245], [cx + 0.09, y + 0.13, s * 1.245], 0.022, '#a8321f', 0.012); }
    A.bar(M, [cx - 0.6, 1.45, s * 2.0], [cx + 0.6, 1.45, s * 2.0], 0.04, DK, 0.012);
  }
  // conservator on two trestles, its pipe with the gas relay, breather, level gauge
  drum(A, M, -1.55, 1.2, 3.72, 0.18, 0.35, G, 26); for (const [a, b] of [[-1.61, -1.55], [1.2, 1.26]]) drum(A, M, a, b, 3.72, 0.18, 0.29, G2, 22); for (const x of [-1.5, -0.2, 1.15]) A.tube(M, [[x - 0.012, 3.72, 0.18], [x + 0.012, 3.72, 0.18]], 0.362, G2, 26); for (const x of [-1.2, 0.85]) { for (const z of [-0.1, 0.46]) A.bar(M, [x, 2.78, z], [x, 3.5, z], 0.08, DK, 0.05); A.bar(M, [x, 3.42, -0.16], [x, 3.42, 0.52], 0.08, DK, 0.06); A.bar(M, [x, 2.86, -0.1], [x, 3.38, 0.46], 0.03, DK); } A.cyl(M, -0.9, 4.05, 0.18, 0.06, 0.09, DK, { seg: 12 });
  A.tube(M, [[0.3, 3.45, 0.18], [0.3, 3.2, 0.18], [0.24, 3.1, 0.18], [-0.3, 3.0, 0.18], [-0.36, 2.94, 0.18], [-0.36, 2.78, 0.18]], 0.035, G2, 10); A.box(M, -0.12, 2.97, 0.08, 0.12, 3.14, 0.28, '#6a4a34'); dial(A, 0.6, 3.72, 0.51, 0.1, 'gauge2');
  A.tube(M, [[1.12, 3.8, 0.4], [1.12, 3.8, 0.62], [1.12, 3.7, 0.66], [1.12, 2.9, 1.0], [1.12, 2.84, 1.22], [1.5, 1.9, 1.26], [1.5, 1.72, 1.26]], 0.016, G2, 7); A.cyl(M, 1.5, 1.66, 1.26, 0.06, 0.03, DK, { seg: 12 }); A.cyl('solid', 1.5, 1.46, 1.26, 0.05, 0.2, '#b98a86', { seg: 14 }); A.cyl(M, 1.5, 1.4, 1.26, 0.062, 0.06, DK, { seg: 12 });
  // gooseneck vent, cabinet, conduits, drain valve with its drip
  A.tube(M, [[1.55, 2.78, -0.35], [1.55, 4.0, -0.35], [1.58, 4.16, -0.35], [1.7, 4.27, -0.35], [1.86, 4.24, -0.35], [1.96, 4.1, -0.35]], 0.075, G2, 14); A.tube(M, [[1.955, 4.105, -0.35], [1.98, 4.065, -0.35]], 0.12, DK, 16); A.cyl(M, 1.55, 2.785, -0.35, 0.13, 0.025, DK, { seg: 16 });
  A.box(M, 1.79, 0.8, -0.5, 2.05, 1.95, 0.42, '#97a19b'); A.box(M, 2.05, 0.84, -0.46, 2.062, 1.91, 0.38, '#a3aca6'); A.box(M, 1.76, 1.95, -0.54, 2.09, 1.985, 0.46, G2); A.box(M, 2.062, 1.3, 0.28, 2.085, 1.42, 0.31, '#2c302e'); for (const z of [-0.3, 0.0, 0.22]) A.tube(M, [[1.92, 0.8, z], [1.92, 0.0, z]], 0.02, DK, 7); for (const x of [-0.42, 0.42]) { A.tube(M, [[x * 0.6, 2.0, 1.16], [x * 0.6, 2.0, 1.22]], 0.075, '#2f3431', 16); }
  A.tube(M, [[-1.7, 0.42, -0.3], [-1.92, 0.42, -0.3]], 0.04, G2, 10); wheel(A, -1.92, 0.55, -0.3, 0.09, '#a8321f', { flat: true, t: 0.01 }); A.tube(M, [[-1.92, 0.42, -0.3], [-1.92, 0.55, -0.3]], 0.014, '#9a9c94', 6); oil(A, -2.1, -0.3, 0.9, 0.4); oil(A, 1.3, 1.9, 0.8, 1.7); A.bar(M, [-1.78, 0.02, 0.9], [-1.78, 1.1, 0.9], 0.03, '#8a5a34', 0.006);
  // bushings: turret, porcelain with sheds, cap; low-voltage side with cables down between the radiators
  for (const x of [-1, 0, 1]) { A.cyl(M, x, 2.785, -0.8, 0.2, 0.3, G, { seg: 18 }); A.cyl(M, x, 3.085, -0.8, 0.235, 0.035, DK, { seg: 18 }); boltRing(B, ...A.p(x, 3.12, -0.8), 0.2, 8, { s: 0.013, h: 0.03 }); A.cyl('solid', x, 3.12, -0.8, 0.11, 1.18, PD, { seg: 12, rTop: 0.075 }); for (let r = 0; r < 11; r++) { const w = (r % 2 ? 0.165 : 0.2) - r * 0.004; A.cyl('solid', x, 3.18 + r * 0.1, -0.8, w, 0.035, PC, { seg: 16, rTop: w * 0.55 }); } A.cyl(M, x, 4.28, -0.8, 0.085, 0.09, '#9da19a', { seg: 14 }); A.cyl(M, x, 4.37, -0.8, 0.022, 0.1, '#b8a070', { seg: 8 }); }
  for (const x of [-0.5, 0, 0.5]) { A.cyl(M, x, 2.785, 0.82, 0.09, 0.05, DK, { seg: 14 }); A.cyl('solid', x, 2.83, 0.82, 0.05, 0.34, PD, { seg: 10 }); for (let r = 0; r < 4; r++) A.cyl('solid', x, 2.87 + r * 0.075, 0.82, 0.085, 0.03, PC, { seg: 14, rTop: 0.05 }); A.tube('solid', [[x, 3.17, 0.82], [x, 3.27, 0.86], [x * 0.7, 3.3, 1.0], [x * 0.25, 3.1, 1.24], [x * 0.14, 2.6, 1.3], [x * 0.14, 0.0, 1.3]], 0.026, '#1d1f1e', 7); }
  A.shade(0, 0, 2.1, 1.7, 0.75, 0.3);
}

/** Post insulator: glazed core with n sheds, flanges below and above. */
export function insulator(A, x, y, z, h, r = 0.1, n = 10, c = '#6b4232') {
  A.cyl('steel', x, y, z, r * 1.25, 0.05, '#7d8480', { seg: 14 }); A.cyl('solid', x, y + 0.05, z, r * 0.72, h - 0.1, '#54321f', { seg: 12 }); for (let i = 0; i < n; i++) { const w = r * (i % 2 ? 1.32 : 1.62); A.cyl('solid', x, y + 0.09 + (i * (h - 0.2)) / n, z, w, 0.032, c, { seg: 14, rTop: w * 0.6 }); } A.cyl('steel', x, y + h - 0.05, z, r * 1.15, 0.05, '#8d948f', { seg: 14 });
}
/** One 66 kV bay, three phases 1.6 m apart: breakers on trestles (z 0), their common drive cabinet, disconnectors on a beam (z 3.4). Terminals of the breakers at y 4.72. */
export function switchBay(A, no) {
  const M = 'steel', G = '#98a09b', DK = '#565e5a';
  for (const x of [-1.6, 0, 1.6]) {
    A.box('conc', x - 0.42, 0, -0.42, x + 0.42, 0.14, 0.42, '#b3b0a3'); for (const a of [-1, 1]) for (const b of [-1, 1]) { A.bar(M, [x + a * 0.3, 0.14, b * 0.3], [x + a * 0.2, 2.0, b * 0.2], 0.055, G); A.box(M, x + a * 0.3 - 0.07, 0.14, b * 0.3 - 0.07, x + a * 0.3 + 0.07, 0.16, b * 0.3 + 0.07, DK); }
    for (const b of [-1, 1]) for (const [y0, y1] of [[0.25, 1.05], [1.05, 1.9]]) { const w = (y) => 0.3 - 0.1 * (y / 2); A.bar(M, [x - w(y0), y0, b * w(y0)], [x + w(y1), y1, b * w(y1)], 0.028, G); A.bar(M, [x + w(y0), y0, b * w(y0)], [x - w(y1), y1, b * w(y1)], 0.028, G); }
    A.box(M, x - 0.27, 2.0, -0.27, x + 0.27, 2.03, 0.27, DK); A.box(M, x - 0.17, 2.03, -0.17, x + 0.17, 2.22, 0.17, G); insulator(A, x, 2.22, 0, 1.25, 0.105, 11); A.cyl(M, x, 3.47, 0, 0.15, 0.16, '#a9afa9', { seg: 16 }); A.box(M, x - 0.05, 3.5, 0.12, x + 0.05, 3.52, 0.3, '#b8bdb6'); insulator(A, x, 3.63, 0, 0.98, 0.12, 9); A.cyl(M, x, 4.61, 0, 0.13, 0.07, '#a9afa9', { seg: 16 }); A.cyl(M, x, 4.68, 0, 0.03, 0.06, '#b8bdb6', { seg: 8 });
    // disconnector: two posts and the blade between their jaws
    for (const z of [3.0, 3.8]) { insulator(A, x, 2.54, z, 0.86, 0.085, 8); A.box(M, x - 0.05, 3.4, z - 0.07, x + 0.05, 3.5, z + 0.07, '#a9afa9'); } A.tube(M, [[x, 3.47, 2.98], [x, 3.47, 3.82]], 0.022, '#c2a476', 8); A.box(M, x - 0.09, 2.5, 3.32, x + 0.09, 2.58, 3.48, DK); A.tube(M, [[x, 2.56, 3.4], [x, 3.44, 3.4]], 0.02, '#8d6a50', 6);
    A.tube('solid', [[x, 3.51, 0.28], [x, 3.3, 1.2], [x, 3.28, 2.1], [x, 3.47, 2.94]], 0.016, '#2a2c2b', 6);
  }
  A.tube(M, [[-1.6, 1.86, 0.22], [1.6, 1.86, 0.22]], 0.035, '#7d8480', 9); A.box(M, -0.42, 0.62, 0.36, 0.42, 1.78, 0.78, '#a3aca6'); A.box(M, -0.45, 1.78, 0.33, 0.45, 1.815, 0.82, G); for (const s of [-1, 1]) { A.box(M, s > 0 ? 0.008 : -0.39, 0.66, 0.78, s > 0 ? 0.39 : -0.008, 1.74, 0.792, '#adb5af'); A.box(M, s * 0.05 - 0.012, 1.12, 0.792, s * 0.05 + 0.012, 1.26, 0.815, '#2c302e'); } A.box(M, 0.1, 1.44, 0.79, 0.32, 1.6, 0.797, '#22282a'); A.box('solid', 0.14, 1.47, 0.797, 0.28, 1.57, 0.8, '#b3271d'); for (const x of [-0.3, -0.16, 0.3]) A.tube(M, [[x, 0.62, 0.56], [x, 0, 0.56]], 0.022, DK, 7); A.tube(M, [[0, 1.86, 0.22], [0, 1.86, 0.5], [0, 1.8, 0.56]], 0.03, '#7d8480', 8);
  A.K.sign(`遮断器 ${no}`, ...A.p(-0.2, 1.52, 0.793), A.yaw, 0.3, 0.12, { bg: '#e8e2cc', fg: '#1d2a3a', off: 0.003 });
  for (const z of [3.0, 3.8]) { A.box(M, -2.35, 2.4, z - 0.06, 2.35, 2.42, z + 0.06, G); A.box(M, -2.35, 2.42, z - 0.012, 2.35, 2.52, z + 0.012, G); A.box(M, -2.35, 2.52, z - 0.06, 2.35, 2.54, z + 0.06, G); }
  for (const x of [-2.1, 2.1]) { A.box('conc', x - 0.32, 0, 3.08, x + 0.32, 0.12, 3.72, '#b3b0a3'); for (const [a, b] of [[-0.09, -0.07], [0.07, 0.09]]) A.box(M, x + a, 0.12, 3.3, x + b, 2.3, 3.5, G); A.box(M, x - 0.07, 0.12, 3.39, x + 0.07, 2.3, 3.41, G); A.box(M, x - 0.1, 2.3, 2.92, x + 0.1, 2.4, 3.88, G); for (const s of [-1, 1]) A.bar(M, [x, 1.75, 3.4 + s * 0.05], [x, 2.32, 3.4 + s * 0.4], 0.045, G); }
  A.tube(M, [[2.1, 0.95, 3.56], [2.1, 2.46, 3.56]], 0.02, '#8d6a50', 8); A.tube(M, [[-1.6, 2.6, 3.4], [2.1, 2.6, 3.4], [2.1, 2.46, 3.56]], 0.018, '#8d6a50', 7); A.box(M, 2.02, 0.82, 3.5, 2.18, 1.1, 3.62, '#7d8480'); A.bar(M, [2.1, 0.95, 3.62], [2.1, 0.95, 3.72], 0.03, '#2c302e'); A.bar(M, [2.1, 0.95, 3.7], [2.38, 1.12, 3.7], 0.03, '#a8321f', 0.014);
  A.shade(0, 0, 2.3, 0.6, 0.5, 0.3);
}
