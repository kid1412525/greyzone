// ============================================================
// GREYZONE — 灰沢ダム: the parked vehicles (late-eighties kei truck, saloon, station-wagon patrol car, box van).
//  Bodies are lofted: a row of rounded-rectangle sections along the car, whose floor, waist, roof and width follow
//  hand-drawn side profiles. Window panels are faces of the same skin (separate glass material), so pillars and
//  glass sit flush. Everything ends up in the merged meshes of DamKit ('car' = paint, 'cglass', 'solid' = rubber / trim).
//  Local space: +z = front, y 0 = ground, metres. Original designs, no maker's marks.
// ============================================================
import { lerp, clamp } from '../utils.js';
import { shade } from './dam-finish.js';
import { propBox } from '../prop-models.js';

const at = (P, z) => { for (let i = 1; i < P.length; i++) if (z <= P[i][0]) { const a = P[i - 1], b = P[i], t = (z - a[0]) / (b[0] - a[0] || 1); return lerp(a[1], b[1], clamp(t, 0, 1)); } return P[P.length - 1][1]; };
/** Rounded-rectangle section: half width w, from y0 to y1; n = squareness. Points run from the bottom centre up the right side to the top centre. */
const N = 9, section = (w, y0, y1, n, waist = 0) => { const yc = (y0 + y1) / 2, h = (y1 - y0) / 2, out = []; for (let j = 0; j <= N; j++) { const a = -Math.PI / 2 + (j / N) * Math.PI, c = Math.pow(Math.max(0, Math.cos(a)), 2 / n), s = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 2 / n); out.push([w * c * (1 - waist * Math.max(0, s)), yc + h * s]); } return out; };

/** Loft: st = [{ z, w, y0, y1, n, waist }]; glass(i, j) → face between stations i / i+1 and rows j / j+1 is a window. Emits both sides. */
function loft(E, st, col, glass = () => false, caps = true) {
  const S = st.map((s) => section(s.w, s.y0, s.y1, s.n ?? 6, s.waist ?? 0)), nrm = S.map((r) => r.map(() => [0, 0, 0])), P = (i, j) => [S[i][j][0], S[i][j][1], st[i].z];
  const cr = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
  for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j < N; j++) { const n = cr(P(i, j), P(i, j + 1), P(i + 1, j + 1)); const q = cr(P(i, j), P(i + 1, j + 1), P(i + 1, j)); for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]]) for (let k = 0; k < 3; k++) nrm[a][b][k] += n[k] + q[k]; }
  const nn = (i, j, m) => { const v = nrm[i][j], l = Math.hypot(...v) || 1; return [m * v[0] / l, v[1] / l, v[2] / l]; };
  for (const m of [1, -1]) {
    const V = (i, j) => { const p = P(i, j); return [[p[0] * m, p[1], p[2]], nn(i, j, m)]; };
    for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j < N; j++) E.quad([V(i, j), V(i, j + 1), V(i + 1, j + 1), V(i + 1, j)], m > 0, glass(i, j) ? 'cglass' : 'car', glass(i, j) ? '#1a2226' : col);
    if (caps) for (const [i, f] of [[0, -1], [S.length - 1, 1]]) for (let j = 0; j < N; j++) E.quad([[[0, S[i][j][1], st[i].z], [0, 0, f]], [[S[i][j][0] * m, S[i][j][1], st[i].z], [0, 0, f]], [[S[i][j + 1][0] * m, S[i][j + 1][1], st[i].z], [0, 0, f]], [[0, S[i][j + 1][1], st[i].z], [0, 0, f]]], m * f > 0, 'car', col);
  }
}

/** Loft with creases: R[i] = outline of station i at z = Z[i] (bottom centre, up the right side, top centre); hr / hs = rows / stations where the shading breaks. Emits both sides. */
function skin(E, Z, R, col, { hr = [], hs = [], mat = 'car', caps = true } = {}) {
  const I = Z.length - 1, J = R[0].length - 1, P = (i, j) => [R[i][j][0], R[i][j][1], Z[i]], g = (H, k) => H.reduce((t, h) => t + (h <= k ? 1 : 0), 0), F = [];
  for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) {
    const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j), u = c.map((v, k) => v - a[k]), v = d.map((q, k) => q - b[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const s = n[0] * (a[0] + b[0] + c[0] + d[0]) + n[1] * (a[1] + b[1] + c[1] + d[1] - 2 * (R[i][0][1] + R[i][J][1])) < 0 ? -1 : 1; F.push(n.map((q) => q * s));
  }
  const nn = (i, j, a, b) => { const s = [0, 0, 0]; for (const p of [a - 1, a]) for (const q of [b - 1, b]) if (p >= 0 && p < I && q >= 0 && q < J && g(hs, p) === g(hs, i) && g(hr, q) === g(hr, j)) for (let k = 0; k < 3; k++) s[k] += F[p * J + q][k]; const l = Math.hypot(...s) || 1; return s.map((v) => v / l); };
  for (const m of [1, -1]) {
    for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) E.quad([[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => { const p = P(a, b), n = nn(i, j, a, b); return [[p[0] * m, p[1], p[2]], [n[0] * m, n[1], n[2]]]; }), true, mat, col);
    if (caps) for (const [i, f] of [[0, -1], [I, 1]]) for (let j = 0; j < J; j++) E.quad([[0, j], [1, j], [1, j + 1], [0, j + 1]].map(([k, q]) => [[k * m * R[i][q][0], R[i][q][1], Z[i]], [0, 0, f]]), true, mat, col);
  }
}

/** Four-door saloon: 4.3 m, three boxes, wing mirrors, four square lamps. */
function saloon(E, color) {
  const W = 0.845, T = '#191b1c', CH = '#a2a6a2', GL = '#1a2226', GY = '#6d7270', L = 2.12, B = 0.765, G = 0.605, ya = 0.905, yg = 1.325, ZA = 0.92, ZR = 0.14, ZB = -0.86, ZC = -1.34;
  const yt = [[-2.16, 0.86], [-2.1, 0.9], [ZC, 0.925], [ZA, 0.912], [1.6, 0.875], [2.04, 0.83], [L, 0.79]], yb = [[-2.16, 0.36], [-1.8, 0.24], [-1.5, 0.2], [1.5, 0.19], [1.85, 0.22], [L, 0.32]], wid = (z) => W * (1 - 0.055 * clamp((Math.abs(z) - 1.55) / 0.6, 0, 1) ** 2);
  const Z = [-2.16, -2.1, -1.9, -1.6, ZC, -0.7, 0, 0.5, ZA, 1.25, 1.6, 1.86, 2.04, L], outl = (z) => { const w = wid(z), a = at(yb, z), b = at(yt, z); return [[0, a], [w * 0.74, a], [w * 0.95, a + 0.04], [w * 0.985, a + 0.15], [w, 0.55], [w * 0.994, 0.7], [w * 0.962, b - 0.035], [w * 0.925, b], [w * 0.5, b + 0.014], [0, b + 0.018]]; };
  skin(E, Z, Z.map(outl), color, { hr: [5, 7], hs: [1, 12] });
  const q4 = (V, n, mat = 'car', c = color) => { const l = Math.hypot(...n); E.quad(V.map((p) => [p, n.map((v) => v / l)]), true, mat, c); }, surf = (x, z, o = 0.003) => { const w = wid(z), b = at(yt, z), k = Math.abs(x) / w; return [x, (k > 0.5 ? lerp(b + 0.014, b, clamp((k - 0.5) / 0.425, 0, 1)) : lerp(b + 0.018, b + 0.014, k * 2)) + o, z]; };
  // greenhouse: a frame round each opening, rubber, see-through panes; behind them seats, dashboard and wheel
  for (const s of [-1, 1]) {
    const n = [s * 0.42, 0.16, 0], S = (z, t, o = 0) => [s * (lerp(B, G, t) + o), lerp(ya, yg, t), z], ln = (a, b, t) => lerp(a, b, t), strip = (F0, F1, t0, t1, o, mat, c) => q4([S(F0(t0), t0, o), S(F1(t0), t0, o), S(F1(t1), t1, o), S(F0(t1), t1, o)], n, mat, c);
    const fr = (t) => ln(ZA, ZR, t), rr = (t) => ln(ZC, ZB, t), a0 = (t) => ln(0.811, 0.035, t), a1 = () => -0.215, b0 = () => -0.285, b1 = (t) => ln(-0.993, -0.783, t), sh = (f, d) => (t) => f(t) + d;
    strip(fr, rr, 0, 0.1, 0); strip(fr, rr, 0.92, 1, 0); strip(fr, a0, 0.1, 0.92, 0); strip(a1, b0, 0.1, 0.92, 0, 'solid', T); strip(b1, rr, 0.1, 0.92, 0);
    for (const [p, q] of [[a0, a1], [b0, b1]]) { strip(p, q, 0.1, 0.92, 0.002, 'cglassT', GL); strip(p, sh(p, -0.028), 0.1, 0.92, 0.005, 'solid', T); strip(sh(q, 0.028), q, 0.1, 0.92, 0.005, 'solid', T); strip(p, q, 0.075, 0.15, 0.005, 'solid', T); strip(p, q, 0.875, 0.945, 0.005, 'solid', T); }
    q4([S(0.52, 0.1, 0.006), S(0.495, 0.1, 0.006), S(0.17, 0.9, 0.006), S(0.195, 0.9, 0.006)], n, 'solid', T);
    E.box(s * B - 0.012, ya - 0.012, ZC + 0.1, s * B + 0.014, ya + 0.008, ZA - 0.04, CH); E.box(s * G - 0.012, yg - 0.004, ZB, s * G + 0.016, yg + 0.012, ZR, CH);
    // front seat with headrest, seen from the shoulders up
    const f = '#4a4640', k = s * 0.33; E.quad([[[k - 0.22, 0.9, -0.36], [0, 0.3, 1]], [[k + 0.22, 0.9, -0.36], [0, 0.3, 1]], [[k + 0.18, 1.1, -0.43], [0, 0.3, 1]], [[k - 0.18, 1.1, -0.43], [0, 0.3, 1]]], true, 'solid', f); E.box(k - 0.2, 0.9, -0.5, k + 0.2, 1.05, -0.38, f); E.box(k - 0.165, 1.05, -0.51, k + 0.165, 1.1, -0.41, f); E.box(k - 0.12, 1.12, -0.51, k + 0.12, 1.23, -0.43, f); for (const d of [-0.05, 0.05]) E.box(k + d - 0.006, 1.09, -0.475, k + d + 0.006, 1.13, -0.463, CH);
  }
  E.box(-0.72, 0.925, -1.2, 0.72, 0.945, 0.86, '#0c0c0d'); E.box(-0.7, 0.93, 0.42, 0.7, 0.985, 0.8, '#17181a'); E.box(0.12, 0.985, 0.42, 0.56, 1.015, 0.6, '#17181a'); E.box(-0.62, 0.93, -1.02, 0.62, 1.07, -0.9, '#45413b'); E.box(-0.6, 0.94, -1.28, 0.6, 0.955, -1.0, '#1d1c1a');
  { const w = (a, r) => E.p([0.33 + Math.cos(a) * r, 0.985 + Math.sin(a) * r * 0.86, 0.3 + Math.sin(a) * r * 0.5]); const L = []; for (let i = 0; i <= 20; i++) L.push(w(i / 20 * 6.2832, 0.185)); E.K.b('solid').tube(L, 0.013, '#0f1011', 6); for (const a of [-0.5, 3.64]) E.K.b('solid').tube([w(a, 0.02), w(a, 0.18)], 0.014, '#17181a', 5); } E.box(-0.09, 1.19, 0.1, 0.09, 1.245, 0.12, '#0f1011');
  // screens: they start on the skin of the bonnet and end under the front edge of the roof, a little bowed
  const RF = [[0, 0.064], [0.5, 0.06], [0.91, 0.05], [0.985, 0.028], [1, 0]], pane = (zf, zt, d) => { const at2 = (k, t) => { const q = Math.abs(k), b = 1 - q * q, hw = lerp(B - 0.004, G - 0.004, t); return [k * hw, lerp(0.908 + 0.02 * b, yg + at(RF, q) - 0.004, t), lerp(zf + d * 0.045 * b, zt + d * 0.014 * b, t)]; }, n0 = [0, Math.abs(zf - zt), d * (yg - ya)], M = 8;
    const patch = (k0, k1, t0, t1, o, mat, c) => { for (let i = 0; i < M; i++) { const a = lerp(k0, k1, i / M), b = lerp(k0, k1, (i + 1) / M), l = Math.hypot(...n0), P2 = (k, t) => at2(k, t).map((v, e) => v + n0[e] / l * o); q4([P2(a, t0), P2(b, t0), P2(b, t1), P2(a, t1)], [(a + b) * 0.16 * l, n0[1], n0[2]], mat, c); } };
    patch(-1, 1, 0, 0.045, 0); patch(-1, 1, 0.94, 1, 0); for (const s of [-1, 1]) patch(s * 0.93, s, 0.04, 0.95, 0); for (const [a, b] of [[0.03, 0.085], [0.905, 0.95]]) patch(-0.95, 0.95, a, b, 0.004, 'solid', T); for (const s of [-1, 1]) patch(s * 0.895, s * 0.95, 0.05, 0.94, 0.004, 'solid', T); patch(-0.92, 0.92, 0.06, 0.93, 0.002, 'cglassT', GL); };
  pane(ZA, ZR, 1); pane(ZC, ZB, -1);
  { const rz = [ZB, -0.72, -0.35, 0.02, ZR], ry = [0, 0.01, 0.018, 0.012, 0]; skin(E, rz, rz.map((z, i) => [[G, yg], [G - 0.01, yg + 0.028], [G - 0.055, yg + 0.05 + ry[i] * 0.5], [G * 0.5, yg + 0.06 + ry[i]], [0, yg + 0.064 + ry[i]]]), color); }
  for (const [x0, x1] of [[-0.6, -0.06], [0.0, 0.54]]) q4([[x0, 0.93, 0.925], [x1, 0.965, 0.865], [x1, 0.978, 0.86], [x0, 0.943, 0.92]], [0, 0.6, 0.5], 'solid', T);
  // shut lines of bonnet and boot, on the skin
  const line = (V, w = 0.007) => { for (let i = 0; i + 1 < V.length; i++) { const [a, b] = [V[i], V[i + 1]], dz = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]); q4([surf(a[0] - (dz ? w / 2 : 0), a[1] - (dz ? 0 : w / 2)), surf(b[0] - (dz ? w / 2 : 0), b[1] - (dz ? 0 : w / 2)), surf(b[0] + (dz ? w / 2 : 0), b[1] + (dz ? 0 : w / 2)), surf(a[0] + (dz ? w / 2 : 0), a[1] + (dz ? 0 : w / 2))], [0, 1, 0], 'solid', '#0c0d0d'); } };
  for (const s of [-1, 1]) { line([[s * 0.7, 0.98], [s * 0.7, 1.3], [s * 0.7, 1.65], [s * 0.69, 2.02]]); line([[s * 0.66, -1.42], [s * 0.66, -1.75], [s * 0.65, -2.09]]); } line([[-0.7, 0.98], [-0.35, 1.0], [0, 1.005], [0.35, 1.0], [0.7, 0.98]]); line([[-0.66, -1.42], [0, -1.42], [0.66, -1.42]]); for (const x of [-0.12, 0.12]) line([[x, 1.05], [x, 1.5], [x, 2.0]], 0.012);
  // nose and tail
  E.box(-0.43, 0.6, 2.08, 0.43, 0.745, L + 0.016, T); for (let k = 0; k < 4; k++) E.box(-0.43, 0.618 + k * 0.033, L + 0.016, 0.43, 0.628 + k * 0.033, L + 0.022, CH); E.box(-0.77, 0.748, 2.08, 0.77, 0.764, L + 0.024, CH); E.box(-0.05, 0.655, L + 0.02, 0.05, 0.705, L + 0.03, CH);
  E.box(-0.42, 0.6, -2.178, 0.42, 0.765, -2.14, '#2a2d2c'); E.box(-0.7, 0.22, 2.0, 0.7, 0.36, 2.1, T); E.box(-0.7, 0.24, -2.14, 0.7, 0.38, -2.05, T); E.box(0.44, 0.2, -2.24, 0.49, 0.25, -1.8, '#4a4d4b');
  for (const [z0, z1, zs, zo] of [[2.06, 2.2, 1.76, 2.2], [-2.25, -2.1, -2.25, -2.25]]) { E.box(-0.81, 0.36, z0, 0.81, 0.505, z1, GY); E.box(-0.812, 0.415, zo > 0 ? z1 : z0 - 0.012, 0.812, 0.455, zo > 0 ? z1 + 0.012 : z0, T); for (const s of [-1, 1]) { E.box(s * 0.825 - 0.03, 0.36, zo > 0 ? zs : z0, s * 0.825 + 0.03, 0.505, zo > 0 ? z1 : -1.78, GY); E.box(s * 0.857 - 0.006, 0.415, zo > 0 ? zs : z0, s * 0.857 + 0.006, 0.455, zo > 0 ? z1 : -1.78, T); } }
  const fx = (y) => W * (y < 0.55 ? lerp(0.985, 1, clamp((y - 0.34) / 0.21, 0, 1)) : y < 0.7 ? lerp(1, 0.994, (y - 0.55) / 0.15) : lerp(0.994, 0.962, clamp((y - 0.7) / 0.175, 0, 1)));
  for (const s of [-1, 1]) {
    for (const k of [0, 1]) { const x = s * (0.525 + k * 0.165); E.box(x - 0.078, 0.6, 2.08, x + 0.078, 0.745, L + 0.018, CH); E.box(x - 0.065, 0.613, L + 0.018, x + 0.065, 0.732, L + 0.024, '#c9cdc6'); E.box(x - 0.035, 0.645, L + 0.024, x + 0.035, 0.7, L + 0.027, '#8f9692'); }
    E.box(s * 0.795 - 0.02, 0.61, 1.96, s * 0.795 + 0.022, 0.735, 2.1, '#b8641c');
    E.box(s * 0.6 - 0.18, 0.6, -2.182, s * 0.6 + 0.19, 0.765, -2.13, '#7a1712'); E.box(s * 0.725 - 0.06, 0.605, -2.186, s * 0.725 + 0.062, 0.68, -2.13, '#b8641c'); E.box(s * 0.47 - 0.045, 0.605, -2.186, s * 0.47 + 0.045, 0.68, -2.13, '#cfd0c6'); for (const y of [0.64, 0.683, 0.724]) E.box(s * 0.6 - 0.18, y - 0.003, -2.188, s * 0.6 + 0.19, y + 0.003, -2.13, '#3a0d0a');
    for (const z of [0.72, -0.25, -1.07]) { const Y = z < -1 ? [0.66, 0.72, 0.885] : [0.24, 0.36, 0.55, 0.7, 0.885]; for (let i = 0; i + 1 < Y.length; i++) q4([[s * (fx(Y[i]) + 0.0025), Y[i], z - 0.004], [s * (fx(Y[i]) + 0.0025), Y[i], z + 0.004], [s * (fx(Y[i + 1]) + 0.0025), Y[i + 1], z + 0.004], [s * (fx(Y[i + 1]) + 0.0025), Y[i + 1], z - 0.004]], [s, 0.05, 0], 'solid', '#0a0b0b'); }
    E.box(s * W - 0.012, 0.535, -0.9, s * W + 0.012, 0.572, 0.97, T); E.box(s * W - 0.012, 0.56, -0.9, s * W + 0.0135, 0.566, 0.97, CH); for (const z of [-0.2, -0.99]) { E.box(s * fx(0.8) - 0.01, 0.782, z, s * fx(0.8) + 0.02, 0.806, z + 0.13, CH); E.box(s * fx(0.8) - 0.01, 0.77, z + 0.015, s * fx(0.8) + 0.004, 0.818, z + 0.115, '#0f1010'); }
    { const M = E, o = s; const X = (a, b) => [Math.min(o * a, o * b), Math.max(o * a, o * b)], [a0, a1] = X(0.73, 0.8), [b0, b1] = X(0.79, 0.985), [c0, c1] = X(0.805, 0.97); M.box(a0, 0.905, 0.6, a1, 0.985, 0.72, T); rloft({ quad: (V, c, m, k) => E.quad(V, c, m, k) }, 'solid', [[0.925, 0.075, 0.035, 0.655, 0.02], [0.945, 0.1, 0.05, 0.655, 0.03], [1.04, 0.1, 0.05, 0.65, 0.03], [1.06, 0.08, 0.035, 0.65, 0.02]].map((r) => r), T, true, o * 0.885); M.box(c0, 0.95, 0.596, c1, 1.038, 0.602, '#8fa0a6'); void b0; void b1; }
    for (const q of [1.33, -1.25]) E.wheel((W + 0.003) * s, q, 0.298, 0.17, s, '#8d918e', color);
  }
}

/** Emits into the kit's builders, transformed to the world. */
export class Emit {
  constructor(K, x, y, z, yaw, pitch = 0, k = 1) { this.K = K; this.o = [x, y, z]; this.c = Math.cos(yaw); this.s = Math.sin(yaw); this.pt = pitch; this.k = k; this.body = 'car'; this.g = 0; }      // body: paint material, g: height the ground reaches into the tyres (flat ones)
  p(v) { const k = this.k, y = v[1] * k + v[2] * k * this.pt, X = v[0] * k, Z = v[2] * k; return [this.o[0] + X * this.c + Z * this.s, this.o[1] + y, this.o[2] - X * this.s + Z * this.c]; }
  d(v) { return [v[0] * this.c + v[2] * this.s, v[1], -v[0] * this.s + v[2] * this.c]; }
  quad(V, ccw, mat, color) { const B = this.K.b(mat === 'car' ? this.body : mat), W = V.map(([p, n]) => [this.p(p), this.d(n), p[1]]); void ccw;
    // wind the face the way its normals point: double-sided paint turns the normal of a back face round, which lit it from below
    const s = (i, j) => [0, 1, 2].map((k) => W[i][0][k] - W[j][0][k]), u = s(2, 0), v = s(3, 1), g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], up = W.reduce((t, w) => t + g[0] * w[1][0] + g[1] * w[1][1] + g[2] * w[1][2], 0) >= 0, q = up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (let t = 0; t < 6; t += 3) { const [a, b, c] = [W[q[t]], W[q[t + 1]], W[q[t + 2]]]; B.tri(a[0], b[0], c[0], color, mat === 'car' ? [[a[2], 0], [b[2], 0], [c[2], 0]] : null, null, null); const n = B.n.length; for (let k = 0; k < 3; k++) { const m = [a, b, c][k][1]; B.n[n - 9 + k * 3] = m[0]; B.n[n - 8 + k * 3] = m[1]; B.n[n - 7 + k * 3] = m[2]; } } }
  box(x0, y0, z0, x1, y1, z1, color, mat = 'solid') { const B = this.K.b(mat === 'car' ? this.body : mat), v = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].map((q) => this.p(q)); for (const f of [[3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4], [7, 6, 5, 4], [0, 1, 2, 3]]) B.quad(v[f[0]], v[f[1]], v[f[2]], v[f[3]], color, mat === 'car' ? f.map((i) => [i < 4 ? y0 : y1, 0]) : undefined); }
  /** Wheel on the side m at (x, z): tyre with a rounded shoulder, steel rim, hub. */
  wheel(x, z, r, w, m, rim = '#8d918e', lip = null) {
    const T = 18, G = this.g, prof = [[0, r * 0.62], [0.12, r * 0.9], [0.3, r], [0.7, r], [0.88, r * 0.9], [1, r * 0.62]], P = (k, i) => { const a = (i / T) * Math.PI * 2, y = r + Math.sin(a) * prof[k][1], b = G ? clamp((G * 2.2 - y) / (G * 2.2), 0, 1) : 0; return [[x + m * ((prof[k][0] - 1) * w + b * 0.04 * (k > 2 ? 1 : -1)), Math.max(G, y), z + Math.cos(a) * prof[k][1] * (1 + b * 0.12)], [m * (prof[k][0] - 0.5) * 1.2, Math.sin(a), Math.cos(a)]]; };
    for (let i = 0; i < T; i++) { for (let k = 0; k + 1 < prof.length; k++) this.quad([P(k, i), P(k + 1, i), P(k + 1, i + 1), P(k, i + 1)], m < 0, 'solid', '#171819'); const a = (i / T) * Math.PI * 2, b = ((i + 1) / T) * Math.PI * 2, R = r * 0.62, q = (t, k, dx) => [[x + m * dx, r + Math.sin(t) * k, z + Math.cos(t) * k], [m, 0, 0]]; this.quad([q(a, R, -0.005), q(a, r * 0.5, -0.035), q(b, r * 0.5, -0.035), q(b, R, -0.005)], m > 0, 'steel', rim); for (const [k0, k1, d0, d1, c] of [[0.5, 0.45, -0.035, -0.045, '#5d615f'], [0.45, 0.35, -0.045, -0.036, i % 2 ? rim : '#101112'], [0.35, 0.2, -0.036, -0.026, rim], [0.2, 0.19, -0.026, 0.004, '#8b8f8b'], [0.19, 0.001, 0.004, 0.012, '#b4b8b3']]) this.quad([q(a, r * k0, d0), q(a, r * k1, d1), q(b, r * k1, d1), q(b, r * k0, d0)], m > 0, 'steel', c); }
    // wheel arch: a dark crescent on the flank behind the tyre
    for (let i = 0; i < T; i++) { const a = -0.25 + (i / T) * (Math.PI + 0.5), b = -0.25 + ((i + 1) / T) * (Math.PI + 0.5), q = (t, k) => [[x + m * 0.006, r + Math.sin(t) * k, z + Math.cos(t) * k], [m, 0, 0]]; this.quad([q(a, r * 1.17), q(a, r * 0.6), q(b, r * 0.6), q(b, r * 1.17)], m > 0, 'solid', '#0c0d0d'); }
    // rolled lip round the arch
    if (lip) for (let i = 0; i < T; i++) { const a = -0.12 + (i / T) * (Math.PI + 0.24), b = -0.12 + ((i + 1) / T) * (Math.PI + 0.24), q = (t, k, dx, n) => [[x + m * dx, r + Math.sin(t) * k, z + Math.cos(t) * k], [m * n, Math.sin(t) * (1 - n), Math.cos(t) * (1 - n)]]; this.quad([q(a, r * 1.15, 0.0, -0.6), q(b, r * 1.15, 0.0, -0.6), q(b, r * 1.17, 0.028, 0.6), q(a, r * 1.17, 0.028, 0.6)], m < 0, 'car', lip); this.quad([q(a, r * 1.17, 0.028, 0.8), q(b, r * 1.17, 0.028, 0.8), q(b, r * 1.32, 0.002, 0.7), q(a, r * 1.32, 0.002, 0.7)], m < 0, 'car', lip); }
  }
}

/** kind: 'car' (saloon), 'kei' (kei truck), 'patrol' (4WD wagon), 'van'. flat = number of a flat tyre side (settled body). */
export function vehicleMesh(K, x, y, z, yaw, kind, color, { pitch = 0, plate = '灰沢 40 せ 12-08', old = false, flat = false } = {}) {
  const big = kind === 'truck', E = new Emit(K, x, y - (flat ? 0.05 : 0), z, yaw, pitch, big ? 1.5 : 1), trim = '#1c1f20', lamp = '#d9d8cc', amber = '#b8641c', red = '#7a1712'; if (old) E.body = 'carold'; if (flat) E.g = 0.05;
  const plates = (zf, zr, yp, yr = yp) => { for (const [zz, f] of [[zf, 0], [zr, Math.PI]]) { const p = E.p([0, f ? yr : yp, zz]); K.sign(plate, p[0], p[1], p[2], yaw + f, 0.33 * (big ? 1.2 : 1), 0.165 * (big ? 1.2 : 1), { bg: '#e8e6da', fg: '#1d5a34', off: 0.012 }); } };
  if (kind === 'kei' || big) {
    // cab-over: nearly flat face, steep screen; drop-side bed on a ladder frame
    const zf = 1.62, c = [[0.62, 0.36], [0.68, 0.34], [1.25, 0.33], [1.5, 0.34], [zf, 0.42]], top = [[0.62, 1.7], [0.74, 1.76], [1.08, 1.77], [1.2, 1.7], [1.42, 1.18], [1.5, 1.0], [zf, 0.86]];
    const Z = [0.62, 0.7, 0.82, 1.04, 1.12, 1.2, 1.3, 1.42, 1.5, 1.58, zf];
    loft(E, Z.map((q) => ({ z: q, w: q > 1.55 ? 0.665 : 0.7, y0: at(c, q), y1: at(top, q), n: 9, waist: q < 1.3 ? 0.05 : 0.03 })), color, () => false);
    for (const s of [-1, 1]) { E.quad([[[0.02 * s, 1.24, 1.415], [0, 0.5, 0.86]], [[0.6 * s, 1.24, 1.4], [0.1 * s, 0.5, 0.86]], [[0.57 * s, 1.66, 1.225], [0.1 * s, 0.5, 0.86]], [[0.02 * s, 1.67, 1.235], [0, 0.5, 0.86]]], s > 0, 'cglass', '#1a2226'); }
    for (const s of [-1, 1]) { const q = (z, y, x) => [[s * x, y, z], [s, 0.05, 0]]; E.quad([q(0.76, 1.14, 0.702), q(1.36, 1.14, 0.7), q(1.19, 1.6, 0.683), q(0.76, 1.62, 0.684)], s < 0, 'cglass', '#1a2226'); E.box(s * 0.7 - 0.012, 1.1, 0.72, s * 0.7 + 0.008, 1.13, 1.42, trim); E.box(s * 0.7 - 0.01, 0.4, 0.715, s * 0.7 + 0.006, 1.66, 0.727, '#0d0e0e'); }
    E.box(-0.62, 1.17, 1.43, 0.62, 1.2, 1.46, trim); for (const s of [-0.28, 0.24]) E.box(s, 1.2, 1.42, s + 0.36, 1.215, 1.435, trim);
    E.box(-0.7, 0.36, zf - 0.02, 0.7, 0.52, zf + 0.07, '#5d605e'); for (const s of [-1, 1]) { E.box(s * 0.62 - 0.1, 0.62, zf - 0.03, s * 0.62 + 0.1 - 0.04 * s, 0.8, zf + 0.012, lamp); E.box(s * 0.66 - 0.05, 0.54, zf - 0.03, s * 0.66 + 0.03, 0.6, zf + 0.015, amber); E.box(s * 0.7, 1.3, 1.24, s * 0.88, 1.52, 1.29, trim); E.box(s * 0.705 - 0.004, 0.98, 0.82, s * 0.705 + 0.012, 1.01, 0.96, trim); }
    E.box(-0.36, 0.64, zf - 0.02, 0.36, 0.74, zf + 0.01, trim);
    for (const s of [-1, 1]) E.box(s * 0.38 - 0.04, 0.36, -1.6, s * 0.38 + 0.04, 0.48, 1.4, trim); E.box(-0.7, 0.6, -1.68, 0.7, 0.66, 0.56, '#7d827e');
    const bed = '#c9ccc6'; for (const s of [-1, 1]) { E.box(s * 0.7 - 0.02, 0.62, -1.68, s * 0.7 + 0.02, 0.93, 0.56, color, 'car'); for (let q = -1.5; q < 0.5; q += 0.34) E.box(s * 0.722 - 0.006, 0.66, q, s * 0.722 + 0.006, 0.9, q + 0.03, bed, 'car'); }
    E.box(-0.7, 0.62, -1.71, 0.7, 0.93, -1.67, color, 'car'); E.box(-0.7, 0.62, 0.53, 0.7, 1.02, 0.57, color, 'car'); for (const q of [-0.66, -0.22, 0.22, 0.66]) E.box(q - 0.018, 1.02, 0.53, q + 0.018, 1.72, 0.57, trim); E.box(-0.68, 1.7, 0.53, 0.68, 1.74, 0.57, trim); E.box(-0.68, 1.36, 0.53, 0.68, 1.39, 0.57, trim);
    for (const s of [-1, 1]) { E.box(s * 0.56 - 0.1, 0.5, -1.72, s * 0.56 + 0.1, 0.59, -1.68, red); E.wheel(0.69 * s, 1.02, 0.285, 0.16, s, undefined, color); E.wheel(0.69 * s, -0.94, 0.285, 0.16, s); E.box(s * 0.62 - 0.02, 0.14, -1.34, s * 0.62 + 0.1 * s * -1, 0.5, -1.33, '#101111'); }
    if (big) {      // tilt cover over hoops
      const Z = [-1.69, -1.66, -1.2, -0.75, -0.3, 0.15, 0.5, 0.53]; loft(E, Z.map((q, i) => ({ z: q, w: 0.715 - (i % 2 ? 0.006 : 0), y0: 0.8, y1: 1.98 - (i % 2 ? 0.02 : 0), n: 7 })), '#4c5540'); for (const q of [-1.2, -0.3]) E.box(-0.722, 0.9, q - 0.012, 0.722, 0.925, q + 0.012, '#2a2e24');
    }
    plates(zf + 0.09, -1.74, 0.46); return big ? { w: 1.12, l: 2.58, h: 2.97 } : { w: 0.75, l: 1.72, h: 1.76 };
  }
  if (kind === 'car') { saloon(E, color); plates(2.216, -2.18, 0.435, 0.68); return { w: 0.895, l: 2.24, h: 1.41 }; }
  // three-box and two-box bodies: lower body + greenhouse
  const van = kind === 'van', pat = kind === 'patrol', L = van ? 2.25 : pat ? 2.3 : 2.2, W = van ? 0.84 : pat ? 0.86 : 0.83, r = pat ? 0.385 : van ? 0.325 : 0.318, lift = pat ? 0.14 : 0;
  const bot = [[-L, 0.42 + lift], [-L + 0.35, 0.27 + lift], [L - 0.35, 0.25 + lift], [L, 0.4 + lift]], waist = van ? 1.02 : (pat ? 1.02 : 0.86);
  const topL = van ? [[-L, 1.0], [L - 0.5, 1.02], [L - 0.12, 0.92], [L, 0.74]] : pat ? [[-L, 0.98], [-L + 0.1, 1.03], [L - 1.35, 1.04], [L - 0.2, 0.96], [L, 0.8]] : [[-L, 0.74], [-L + 0.08, 0.88], [-L + 0.95, 0.9], [L - 1.35, 0.9], [L - 0.25, 0.79], [L, 0.62]];
  const wid = (q) => W * (1 - 0.19 * Math.pow(clamp((Math.abs(q) - L + 0.6) / 0.6, 0, 1), 2.4)), st = []; for (let i = 0; i <= 18; i++) { const q = -L + (i / 18) * 2 * L, e = Math.sign(q) * Math.min(L, Math.abs(q)); st.push({ z: e, w: wid(e), y0: at(bot, e), y1: at(topL, e), n: van ? 5.2 : 4.3 }); }
  loft(E, st, color);
  // greenhouse: tapering box with window faces between the pillars
  const g = van ? [[-L + 0.04, 1.86], [-L + 0.16, 1.93], [L - 1.05, 1.95], [L - 0.86, 1.9], [L - 0.34, 1.05]] : pat ? [[-L + 0.06, 1.05], [-L + 0.16, 1.74], [-L + 0.4, 1.82], [0.42, 1.84], [0.62, 1.78], [1.12, 1.04]] : [[-1.38, 0.9], [-0.86, 1.3], [-0.62, 1.38], [0.12, 1.41], [0.36, 1.37], [1.02, 0.9]];
  const zs = van ? [-L + 0.04, -L + 0.12, -L + 0.24, -1.2, -1.12, -0.1, -0.02, 0.88, 0.98, L - 1.05, L - 0.86, L - 0.6, L - 0.34] : pat ? [-L + 0.06, -L + 0.14, -L + 0.3, -1.16, -1.06, -0.32, -0.24, 0.42, 0.54, 0.62, 0.86, 1.12] : [-1.38, -1.1, -0.88, -0.78, -0.62, -0.2, -0.12, 0.12, 0.3, 0.42, 0.7, 1.02];
  const pill = van ? [0, 1, 3, 5, 7] : pat ? [0, 1, 3, 5, 7] : [2, 5, 7, 8], top = (q) => at(g, q), y0 = waist - 0.14;
  loft(E, zs.map((q) => { const y1 = Math.max(top(q), y0 + 0.16); return { z: q, w: wid(q) * 0.985, y0, y1, n: 7, waist: van ? 0.07 : 0.15 }; }), color, (i, j) => j === 4 && !pill.includes(i), true);
  const glassQ = (za, ya, zb, yb, hwA, hwB) => { const n = [0, Math.abs(zb - za), Math.sign(za) * Math.abs(yb - ya)], l = Math.hypot(...n), nn = n.map((v) => v / l); E.quad([[[-hwA, ya, za], nn], [[hwA, ya, za], nn], [[hwB, yb, zb], nn], [[-hwB, yb, zb], nn]], za > 0, 'cglass', '#1a2226'); };
  if (van) { glassQ(L - 0.35, 1.1, L - 0.84, 1.82, 0.7, 0.62); glassQ(-L + 0.02, 1.15, -L + 0.06, 1.75, 0.62, 0.58); } else if (pat) { glassQ(1.12, 1.1, 0.68, 1.72, 0.7, 0.6); glassQ(-L + 0.05, 1.14, -L + 0.13, 1.66, 0.62, 0.56); } else { glassQ(1.0, 0.96, 0.44, 1.33, 0.7, 0.58); glassQ(-1.36, 0.95, -0.93, 1.27, 0.66, 0.56); }
  // bumpers, grille, lamps, mirrors, mouldings, handles
  const by = 0.42 + lift, fr = at(topL, L); E.box(-W * 0.92, by - 0.1, L - 0.06, W * 0.92, by + 0.08, L + 0.08, pat || van ? '#3a3d3c' : '#8a8d8a', 'car'); E.box(-W * 0.92, by - 0.1, -L - 0.08, W * 0.92, by + 0.08, -L + 0.06, pat || van ? '#3a3d3c' : '#8a8d8a', 'car');
  E.box(-W * 0.45, by + 0.12, L - 0.05, W * 0.45, fr - 0.04, L + 0.012, trim); for (const s of [-1, 1]) {
    E.box(s * W * 0.68 - 0.17, by + 0.13, L - 0.09, s * W * 0.68 + 0.15, fr - 0.03, L + 0.004, lamp); E.box(s * (W * 0.88) - 0.03, by + 0.14, L - 0.24, s * (W * 0.88) + 0.03, fr - 0.05, L - 0.06, amber); const ry = van ? 0.75 : 0.62 + lift; E.box(s * W * 0.72 - 0.13, ry - 0.06, -L - 0.012, s * W * 0.72 + 0.12, ry + (van || pat ? 0.2 : 0.1), -L + 0.08, red); E.box(s * W * 0.72 - 0.13, ry - 0.06, -L - 0.014, s * W * 0.72 - 0.05, ry + 0.02, -L + 0.08, amber);
    const mz = van ? L - 0.75 : pat ? 0.78 : 0.62; E.box(s * (W + 0.02), waist + 0.04, mz, s * (W + 0.2), waist + 0.2, mz + 0.09, trim); E.box(s * W * 0.99 - 0.012, 0.52 + lift, -L + 0.5, s * W * 0.99 + 0.014, 0.57 + lift, L - 0.55, trim); for (const q of van ? [0.3, -0.75] : [-0.28, -1.06]) E.box(s * W - 0.004, waist - 0.12, q, s * W + 0.02, waist - 0.085, q + 0.16, trim);
    for (const q of van ? [1.0, 0.0] : pat ? [0.62, -0.28, -1.1] : [0.62, -0.16, -0.92]) E.box(s * W * 0.996 - 0.01, 0.32 + lift, q - 0.006, s * W * 0.996 + 0.006, waist - 0.03, q + 0.006, '#0d0e0e');
    const wf = van ? 1.42 : pat ? 1.42 : 1.33, wr = van ? -1.3 : pat ? -1.4 : -1.3; for (const q of [wf, wr]) E.wheel((W + 0.004) * s, q, r, 0.2, s, pat ? '#d8d8d0' : '#8d918e', color);
  }
  plates(L + 0.09, -L - 0.09, by); if (pat) { E.box(-0.42, 1.86, -0.05, 0.42, 1.98, 0.12, '#c8871c', 'car'); E.box(-0.5, 1.84, -0.02, 0.5, 1.87, 0.09, trim); for (const s of [-1, 1]) E.box(s * W * 0.992 - 0.012, 0.74 + lift, -L + 0.5, s * W * 0.992 + 0.01, 0.83 + lift, L - 0.62, '#1f4a86', 'car'); for (const q of [-1.7, -1.1, -0.5]) E.box(-0.62, 1.87, q, 0.62, 1.9, q + 0.04, trim); }
  return { w: W + 0.05, l: L + 0.05, h: van ? 1.95 : pat ? 1.98 : 1.41 };
}

/**
 * Small open boats, 4.4–5 m, bow towards +z, y 0 = keel. kind: 'patrol' (glass-fibre, console, windscreen, outboard),
 * 'work' (aluminium, thwarts, outboard), 'skiff' (old wooden punt with oars). K may be { b: () => builder } for a moving group.
 */
/** Closed body from rounded rectangles [y, half width, half length, z of its middle, corner]. */
function rloft(E, M, rings, col, top = true, dx = 0) {
  const R = rings.map(([y, hx, hz, cz, b]) => [[-hx + b, -hz], [hx - b, -hz], [hx, -hz + b], [hx, hz - b], [hx - b, hz], [-hx + b, hz], [-hx, hz - b], [-hx, -hz + b]].map(([x, z]) => [x + dx, y, z + cz]));
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < 8; j++) { const k = (j + 1) % 8, q = [R[i][j], R[i][k], R[i + 1][k], R[i + 1][j]], cz = rings[i][3], nn = (p, m) => { const c = rings[m], dy = rings[i][1] - rings[i + 1][1], l = Math.hypot((p[0] - dx) / c[1], (p[2] - c[3]) / c[2]) || 1, v = [(p[0] - dx) / c[1] / l, dy * 2.2, (p[2] - cz) / c[2] / l], n = Math.hypot(...v); return v.map((e) => e / n); }; E.quad([[q[0], nn(q[0], i)], [q[1], nn(q[1], i)], [q[2], nn(q[2], i + 1)], [q[3], nn(q[3], i + 1)]], true, M, col); }
  if (top) { const T = R[R.length - 1], u = [0, 1, 0]; for (const f of [[0, 1, 2, 7], [7, 2, 3, 6], [6, 3, 4, 5]]) E.quad(f.map((j) => [T[j], u]), true, M, col); }
}
/** Outboard motor hanging on the transom at z = −L, its cowl top about H + 0.6. */
function outboard(E, K, L, H, cowl) {
  const q = -L - 0.17, D = '#24292c'; rloft(E, 'car', [[H + 0.12, 0.13, 0.19, q, 0.04], [H + 0.2, 0.165, 0.25, q - 0.01, 0.06], [H + 0.42, 0.17, 0.255, q - 0.01, 0.07], [H + 0.54, 0.145, 0.21, q + 0.005, 0.07], [H + 0.585, 0.09, 0.14, q + 0.02, 0.05]], cowl); rloft(E, 'car', [[H + 0.19, 0.17, 0.256, q - 0.01, 0.06], [H + 0.215, 0.17, 0.256, q - 0.01, 0.06]], D, false);
  rloft(E, 'car', [[-0.02, 0.05, 0.12, q - 0.02, 0.03], [H * 0.6, 0.075, 0.12, q, 0.03], [H + 0.13, 0.12, 0.17, q, 0.04]], D); rloft(E, 'car', [[-0.3, 0.022, 0.1, q - 0.05, 0.015], [0.0, 0.04, 0.11, q - 0.02, 0.02]], D); E.box(-0.12, 0.0, q - 0.2, 0.12, 0.014, q + 0.12, D);
  E.box(-0.12, H - 0.18, -L - 0.07, 0.12, H + 0.1, -L + 0.07, '#4b5356', 'steel'); for (const m of [-0.07, 0.07]) K.b('steel').bar(E.p([m, H - 0.06, -L + 0.06]), E.p([m, H - 0.06, -L + 0.14]), 0.018, '#9aa19c'); E.box(-0.171, H + 0.3, q - 0.14, 0.171, H + 0.35, q + 0.1, '#8a2f22');
  K.b('steel').tube([E.p([0, H + 0.26, -L + 0.06]), E.p([0.03, H + 0.3, -L + 0.3]), E.p([0.05, H + 0.32, -L + 0.5])], 0.017, D, 7); K.b('steel').tube([E.p([0.05, H + 0.32, -L + 0.5]), E.p([0.065, H + 0.335, -L + 0.66])], 0.024, '#15171a', 8); K.b('steel').cyl(...E.p([0, H + 0.4, -L + 0.09]), 0.022, 0.03, '#15171a', { seg: 8 });
}
export function boat(K, x, y, z, yaw, kind = 'patrol', name = '') {
  const E = new Emit(K, x, y, z, yaw), wood = kind === 'skiff', L = kind === 'work' ? 2.6 : 2.4, W = wood ? 0.68 : kind === 'work' ? 0.92 : 0.86, H = wood ? 0.44 : 0.62, mat = wood ? 'plank' : kind === 'work' ? 'steel' : 'car';
  const hull = wood ? '#8d7657' : kind === 'work' ? '#b9bdb8' : '#dcdcd2', inn = wood ? '#a58c69' : kind === 'work' ? '#9da29c' : '#c2c4ba', N2 = 14, st = [];
  for (let i = 0; i <= N2; i++) { const t = i / N2, q = -L + t * 2 * L, b = W * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.42) / 0.58), 2.3)), 0.72) * (0.94 + 0.06 * Math.min(1, t * 4)), k = H * 0.92 * Math.pow(Math.max(0, (t - 0.52) / 0.48), 2.2), g = H * (1 + 0.3 * t * t); st.push({ q, b: Math.max(0.012, b), k, g }); }
  // outer skin: keel → chine → flare → gunwale; inner skin: floor and sides
  const out = (s) => [[0, s.k], [s.b * 0.62, s.k + (s.g - s.k) * (wood ? 0.02 : 0.1)], [s.b * 0.84, s.k + (s.g - s.k) * 0.34], [s.b * 0.95, s.k + (s.g - s.k) * 0.68], [s.b, s.g]], fl = (s) => Math.min(s.g - 0.02, Math.max(s.k + 0.03, H * (kind === 'work' ? 0.5 : 0.3))), ins = (s) => [[0, fl(s)], [s.b * 0.78, fl(s)], [Math.max(0.004, s.b - 0.045), s.g - 0.004]];
  const skin = (f, flip, col, M) => { for (const m of [1, -1]) for (let i = 0; i < N2; i++) { const A = f(st[i]), B = f(st[i + 1]); for (let j = 0; j + 1 < A.length; j++) { const P = [[A[j], st[i].q], [A[j + 1], st[i].q], [B[j + 1], st[i + 1].q], [B[j], st[i + 1].q]].map(([p, q]) => [p[0] * m, p[1], q]), u = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], v = [P[3][0] - P[0][0], P[3][1] - P[0][1], P[3][2] - P[0][2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1, sg = m * (flip ? -1 : 1); n = n.map((e) => (e / l) * sg); E.quad(P.map((p) => [p, n]), sg > 0, M, col); } } };
  skin(out, false, hull, mat); skin(ins, true, inn, wood ? 'plank' : mat);
  const s0 = st[0]; for (const [q, n] of [[-L, -1], [-L + 0.05, 1]]) E.quad([[[-s0.b, s0.g - 0.02, q], [0, 0, n]], [[s0.b, s0.g - 0.02, q], [0, 0, n]], [[s0.b * 0.62, s0.k + 0.02, q], [0, 0, n]], [[-s0.b * 0.62, s0.k + 0.02, q], [0, 0, n]]], n > 0, mat, hull);
  // rubbing strake along the gunwale
  for (const m of [1, -1]) for (let i = 0; i < N2; i++) { const a = st[i], b = st[i + 1]; K.b('solid').bar(E.p([m * (a.b + 0.012), a.g, a.q]), E.p([m * (b.b + 0.012), b.g, b.q]), 0.045, wood ? '#6d5a40' : kind === 'work' ? '#8b4a1c' : '#23303c', 0.05); }
  E.box(-s0.b, s0.g - 0.03, -L - 0.02, s0.b, s0.g + 0.02, -L + 0.07, wood ? '#6d5a40' : '#6f7570'); const y0 = fl(st[4]);
  for (const q of kind === 'patrol' ? [-1.55, 1.25] : [-1.5, -0.25, 1.0]) { const s = st[Math.round(((q + L) / (2 * L)) * N2)]; E.box(-s.b + 0.05, H * 0.62, q - 0.14, s.b - 0.05, H * 0.62 + 0.035, q + 0.14, wood ? '#8d7657' : '#8a6a4a', 'plank'); }
  if (kind === 'patrol') {
    E.box(-0.34, y0, 0.18, 0.34, y0 + 0.62, 0.62, '#d2d3c8', 'car'); E.box(-0.36, y0 + 0.6, 0.14, 0.36, y0 + 0.66, 0.66, '#2a3238'); E.quad([[[-0.36, y0 + 0.66, 0.6], [0, 0.4, 0.9]], [[0.36, y0 + 0.66, 0.6], [0, 0.4, 0.9]], [[0.32, y0 + 1.02, 0.44], [0, 0.4, 0.9]], [[-0.32, y0 + 1.02, 0.44], [0, 0.4, 0.9]]], true, 'cglass', '#33444a'); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, b = ((i + 1) / 14) * 6.283; K.b('solid').bar(E.p([Math.cos(a) * 0.15, y0 + 0.62 + Math.sin(a) * 0.13, 0.1 - Math.sin(a) * 0.06]), E.p([Math.cos(b) * 0.15, y0 + 0.62 + Math.sin(b) * 0.13, 0.1 - Math.sin(b) * 0.06]), 0.022, '#15171a'); } E.box(-0.24, y0, -0.62, 0.24, y0 + 0.36, -0.24, '#c9cbc0', 'car'); E.box(-0.24, y0 + 0.36, -0.64, 0.24, y0 + 0.43, -0.22, '#2f4a63'); K.b('steel').bar(E.p([0.3, y0 + 0.6, 0.5]), E.p([0.3, y0 + 1.7, 0.5]), 0.02, '#c9cdc6'); E.box(0.24, y0 + 1.66, 0.44, 0.36, y0 + 1.76, 0.56, '#c8871c');
    for (const m of [1, -1]) { let p = null; for (let i = 8; i <= N2 - 1; i++) { const s = st[i], q = E.p([m * (s.b - 0.06), s.g + 0.24, s.q]); K.b('steel').bar(E.p([m * (s.b - 0.04), s.g, s.q]), q, 0.02, '#c9cdc6'); if (p) K.b('steel').bar(p, q, 0.024, '#c9cdc6'); p = q; } }
    if (name) for (const m of [1, -1]) { const p = E.p([m * (st[9].b * 0.985), H * 0.82, st[9].q - 0.2]); K.sign?.(name, p[0], p[1], p[2], yaw + (m * Math.PI) / 2 + m * -0.14, 1.0, 0.17, { bg: '#dcdcd2', fg: '#1d2a3a', off: 0.03 }); }
  }
  if (kind === 'work') {      // slatted floor, portable tank with its hose, oars, a coil of rope, a bailer, a life jacket
    for (let i = -3; i <= 3; i++) E.box(i * 0.17 - 0.07, y0, -L + 0.25, i * 0.17 + 0.07, y0 + 0.018, 0.9, i % 2 ? '#8f7a5a' : '#9b8664', 'plank'); for (const q of [-1.9, -0.8, 0.4]) E.box(-0.62, y0 + 0.018, q - 0.03, 0.62, y0 + 0.032, q + 0.03, '#7d6a4c', 'plank');
    rloft(E, 'car', [[y0 + 0.02, 0.2, 0.13, -2.02, 0.04], [y0 + 0.06, 0.225, 0.155, -2.02, 0.05], [y0 + 0.2, 0.225, 0.155, -2.02, 0.05], [y0 + 0.25, 0.19, 0.12, -2.02, 0.05]], '#a8321f'); K.b('steel').cyl(...E.p([0.1, y0 + 0.25, -2.02]), 0.035, 0.03, '#1b1d1e', { seg: 10 }); K.b('steel').tube([E.p([-0.1, y0 + 0.25, -2.06]), E.p([-0.1, y0 + 0.3, -2.02]), E.p([0.0, y0 + 0.3, -2.02]), E.p([0.0, y0 + 0.25, -2.02])], 0.011, '#1b1d1e', 6);
    K.b('steel').tube([E.p([-0.14, y0 + 0.26, -2.06]), E.p([-0.3, y0 + 0.05, -2.2]), E.p([-0.2, y0 + 0.12, -2.42]), E.p([-0.1, H + 0.22, -L - 0.02])], 0.008, '#15171a', 5);
    for (const m of [1, -1]) { K.b('wood').tube([E.p([m * 0.5, H * 0.7, -1.7]), E.p([m * 0.42, H * 0.7 + 0.03, 0.75])], 0.019, '#cbb48a', 7); K.b('wood').bar(E.p([m * 0.42, H * 0.7 + 0.03, 0.75]), E.p([m * 0.4, H * 0.7 + 0.04, 1.35]), 0.13, '#c23a2c', 0.02); }
    for (let k = 0; k < 4; k++) { const L2 = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * 6.283 + k; L2.push(E.p([-0.18 + Math.cos(a) * (0.2 - k * 0.025), y0 + 0.03 + k * 0.022, 0.62 + Math.sin(a) * (0.17 - k * 0.02)])); } K.b('steel').tube(L2, 0.012, k % 2 ? '#c8bfa4' : '#d4ccb2', 5); } K.b('steel').tube([E.p([-0.05, y0 + 0.1, 0.7]), E.p([0.1, y0 + 0.12, 1.4]), E.p([0.0, st[N2].g + 0.03, L - 0.12])], 0.012, '#d4ccb2', 5);
    rloft(E, 'solid', [[H * 0.62 + 0.035, 0.24, 0.16, -0.25, 0.05], [H * 0.62 + 0.1, 0.25, 0.17, -0.25, 0.07], [H * 0.62 + 0.14, 0.18, 0.11, -0.24, 0.06]], '#c8641e'); E.box(-0.18, H * 0.62 + 0.1, -0.33, 0.18, H * 0.62 + 0.143, -0.29, '#e4e0d0'); K.b('steel').cyl(...E.p([0.4, y0 + 0.03, 0.25]), 0.1, 0.15, '#4d7f9c', { seg: 12, rTop: 0.125, caps: false });
  }
  if (!wood) outboard(E, K, L, H, kind === 'work' ? '#dcdcd2' : '#e4e4da');
  else for (const m of [1, -1]) { K.b('plank').bar(E.p([m * 0.2, H * 0.66, -1.6]), E.p([m * 0.32, H * 0.72, 1.2]), 0.04, '#b39c78'); K.b('plank').bar(E.p([m * 0.32, H * 0.72, 1.2]), E.p([m * 0.34, H * 0.73, 1.75]), 0.12, '#b39c78', 0.02); }
}
/** Boat trailer under a boat whose keel is at y + 0.42. */
export function boatTrailer(K, x, y, z, yaw) {
  const E = new Emit(K, x, y, z, yaw), S = K.b('steel'), c = '#7d8480'; for (const m of [1, -1]) { S.bar(E.p([m * 0.5, 0.36, -2.0]), E.p([m * 0.32, 0.36, 1.9]), 0.07, c); S.bar(E.p([m * 0.32, 0.36, 1.9]), E.p([0, 0.36, 2.9]), 0.07, c); E.wheel(0.86 * m, -0.5, 0.26, 0.15, m); E.box(m * 0.42 - 0.06, 0.4, -1.8, m * 0.42 + 0.06, 0.5, 0.9, '#3a3228'); } S.bar(E.p([-0.8, 0.27, -0.5]), E.p([0.8, 0.27, -0.5]), 0.07, c); for (const q of [-1.7, 0.2, 1.6]) S.bar(E.p([-0.45, 0.36, q]), E.p([0.45, 0.36, q]), 0.06, c); S.cyl(...E.p([0, 0.0, 2.8]), 0.05, 0.4, c, { seg: 8 });
}

/** The game's common vehicles (Blender, public/models/props/cars.glb) where they are loaded; the lofted ones above stay for phones and for the box truck. → half sizes, or null */
const COMMON = { car: 'car', kei: 'keitruck', van: 'van', patrol: 'van' };
function commonVehicle(w, K, x, y, z, yaw, kind, color, { old = false, flat = false, wreck = false } = {}) {
  const B = w.dmCars, m = wreck ? 'car_wreck' : COMMON[kind]; if (!m || !B?.has(m)) return null; const V = kind === 'van' || kind === 'patrol', SZ = V ? 0.87 : 1, b = propBox(m), c = [1, 3, 5].map((i) => (parseInt(color.slice(i, i + 2), 16) / 255) ** 2.2), g = (c[0] + c[1] + c[2]) / 3, k = old ? 0.72 : 1, h = Math.abs(Math.sin(x * 12.9 + z * 78.2));
  B.add(m, x, y - (flat ? 0.045 : 0.01), z, yaw, { s: SZ, tint: wreck ? undefined : c.map((v, i) => (old ? (v * 0.8 + g * 0.2) * [1, 0.97, 0.88][i] : v) * k), rz: flat ? (h - 0.5) * 0.03 : 0, rx: flat ? (h - 0.4) * 0.012 : 0 });
  const d = kind === 'car' ? { w: 0.895, l: 2.24, h: wreck ? 1.36 : 1.5 } : kind === 'kei' ? { w: 0.75, l: 1.72, h: 1.76 } : { w: 0.89, l: 2.3, h: 1.93 };      // what stops people stays as it was: the van beside the hall leaves the way to its door
  if (kind === 'patrol') { const E = new Emit(K, x, y, z, yaw), t = b.max.y * SZ; E.box(-0.5, t - 0.015, 0.1, 0.5, t + 0.02, 0.22, '#1b1d1e'); E.box(-0.42, t + 0.02, 0.09, 0.42, t + 0.13, 0.23, '#c8871c', 'car'); for (const s of [-1, 1]) { E.box(s < 0 ? -0.861 : 0.83, 0.655, -1.86, s < 0 ? -0.83 : 0.861, 0.79, 1.86, '#1f3f78', 'car'); E.box(s < 0 ? -0.8605 : 0.83, 0.625, -1.86, s < 0 ? -0.83 : 0.8605, 0.642, 1.86, '#1f3f78', 'car'); } }      // beacon and the blue band of the prefecture
  return d;
}
/** Vehicle + its collision and cover. q = quarter turns (0 = front towards −z, like World.vehicle) + free yaw offset `turn`. */
export function parkVehicle(w, K, x, y, z, q, kind = 'car', color = kind === 'patrol' ? '#e6e8e6' : '#d8d8d0', { turn = 0, ...o } = {}) {
  if (o.old === undefined && kind !== 'patrol' && kind !== 'truck') { o.old = true; o.flat ??= Math.abs(Math.round(x * 3 + z)) % 3 !== 0; }
  const yaw = Math.PI + (q * Math.PI) / 2 + turn, d = commonVehicle(w, K, x, y, z, yaw, kind, color, o) || vehicleMesh(K, x, y, z, yaw, kind === 'patrol' ? 'van' : kind, color, o), was = K.region; K.region = 'mid:cars'; shade(K, x, y + 0.03, z, d.w * 2 * 0.94, d.l * 2 * 0.93, yaw, 0.8, 0.34); shade(K, x, y + 0.035, z, d.w * 2 * 0.86, d.l * 2 * 0.82, yaw, 0.85, 0.06); K.region = was; const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hx = d.w * c + d.l * s, hz = d.w * s + d.l * c, u = [Math.sin(yaw), Math.cos(yaw)];
  const low = { car: 0.9, kei: 0.93, truck: 1.4 }[kind] || 1.05, f = kind === 'car' ? [-1.3, 0.95] : kind === 'kei' ? [0.6, 1.5] : kind === 'truck' ? [-d.l, d.l * 0.92] : [-d.l, d.l * 0.42], m = (f[0] + f[1]) / 2, r = (f[1] - f[0]) / 2, ax = Math.abs(u[0]) * r + c * d.w * 0.9, az = Math.abs(u[1]) * r + s * d.w * 0.9;
  w.B(x - hx, y, z - hz, x + hx, y + low, z + hz, 'metal', { visible: false }); w.B(x + u[0] * m - ax, y + low, z + u[1] * m - az, x + u[0] * m + ax, y + d.h, z + u[1] * m + az, 'metal', { visible: false }); K.cov(x - hx, z - hz, x + hx, z + hz, kind === 'car' || kind === 'kei');
}
