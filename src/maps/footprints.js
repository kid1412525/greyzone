// ============================================================
// GREYZONE — who walked here: footprints one by one, pressed into the snow of a yard (足跡).
//   footprints(w, [x0, z0, x1, z1], walkers)      before its blanket (src/maps/blanket.js reads the picture made here: depth in metres, once per yard)
//   walker: { pts, sole 0…3, size, stride, wide, deep, old 0…1, drag }       one person, one pair of boots, left and right in turn; who came later treads on what was there
// Soles: 0 work boot with lugs · 1 trainer · 2 rubber boot, almost smooth · 3 narrow shoe with a heel. One R8 texture, 2 cm. Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';
import { smoothPath } from './traces.js';

const LOW = 0.02, SPAN = 0.08;      // −2 cm (thrown up) … +6 cm (pressed in)
const none = () => { const t = new THREE.DataTexture(new Uint8Array([Math.round(LOW / SPAN * 255)]), 1, 1, THREE.RedFormat); t.needsUpdate = true; return t; };
export const PRINTS = { uTread: { value: none() }, uTreadR: { value: new THREE.Vector4(1e6, 1e6, 1, 1) } };
const el = (x, y, cx, cy, a, b) => Math.hypot((x - cx) / a, (y - cy) / b) - 1;
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const um = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };
// outline (< 0 inside, about 1 = 5 cm) and relief of the sole, for a foot 30 cm long: x to the outside, y to the toe
const SOLE = [
  [(x, y) => um(el(x, y, 0.004, 0.055, 0.052, 0.098), el(x, y, 0, -0.095, 0.041, 0.058), 0.42), (x, y) => (Math.abs(((y * 44 + Math.abs(x) * 16) % 1 + 1) % 1 - 0.5) < 0.20 && Math.abs(x) > 0.010 ? -0.45 : 0) + (y > -0.045 && y < -0.020 ? -0.8 : 0)],
  [(x, y) => um(el(x, y, 0.005, 0.058, 0.047, 0.092), el(x, y, 0.004, -0.070, 0.036, 0.082), 0.55), (x, y) => (Math.abs(((y * 74 + Math.abs((x * 60) % 1 - 0.5)) % 1 + 1) % 1 - 0.5) < 0.22 ? -0.25 : 0)],
  [(x, y) => um(el(x, y, 0.002, 0.050, 0.056, 0.104), el(x, y, 0, -0.085, 0.047, 0.070), 0.62), (x, y) => (Math.abs(((y * 30) % 1 + 1) % 1 - 0.5) < 0.12 ? -0.18 : 0)],
  [(x, y) => Math.min(el(x, y, 0.003 - 0.10 * Math.max(0, y - 0.09), 0.050, 0.041, 0.092), el(x, y, 0, -0.098, 0.030, 0.038)), () => 0],
];

export function footprints(w, R, walkers, cell = 0.02) {
  if (!w.props?.on || w._ghost) return; const W = Math.ceil((R[2] - R[0]) / cell), H = Math.ceil((R[3] - R[1]) / cell), D = new Float32Array(W * H); let n = 0; const r = (k) => w.hash(n, k, 91);
  const nz = (x, z, s, k) => { const X = x / s, Z = z / s, i = Math.floor(X), j = Math.floor(Z), f = X - i, g = Z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), q = (a, b) => w.hash(a + 431, b - 97, k); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  for (const { pts, sole = 0, size = 1, stride = 0.66, wide = 0.10, deep = 0.034, old = 0, drag = 0 } of walkers) {
    const P = smoothPath(pts, 0.25), [form, relief] = SOLE[sole]; let left = 0.2, side = 1;
    for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az); if (L < 1e-5) continue; const ex = (bx - ax) / L, ez = (bz - az) / L; let d = left; for (; d < L; d += stride * (0.80 + 0.4 * r(1))) { n++; side = -side;
      const wob = 0.10 * (nz(ax * 0.6 + sole * 9, az * 0.6, 1, 5) - 0.5), o = side * (wide + 0.07 * (r(2) - 0.5)) + wob, x = ax + ex * d - ez * o, z = az + ez * d + ex * o, a = Math.atan2(ex, ez) - side * (0.11 + 0.16 * (r(3) - 0.3)) + 0.34 * (r(8) - 0.5), c = Math.cos(a), s = Math.sin(a), dp = deep * (0.72 + 0.5 * r(4)), pull = r(5) < 0.10 + 0.5 * drag ? 0.02 + 0.05 * r(6) + 0.05 * drag : 0, soft = 0.10 + 0.55 * old, roll = 0.35 * (r(7) - 0.4), ext = 0.24 * size + pull;
      for (let v = Math.max(0, Math.floor((z - ext - R[1]) / cell)), v1 = Math.min(H - 1, Math.ceil((z + ext - R[1]) / cell)); v <= v1; v++) for (let u = Math.max(0, Math.floor((x - ext - R[0]) / cell)), u1 = Math.min(W - 1, Math.ceil((x + ext - R[0]) / cell)); u <= u1; u++) {
        const X = R[0] + (u + 0.5) * cell - x, Z = R[1] + (v + 0.5) * cell - z, fx = -(X * c - Z * s) * side / size; let fy = (X * s + Z * c) / size; const slid = pull && fy < -0.10 ? Math.min(pull, -0.10 - fy) : 0; fy += slid; if (Math.abs(fx) > 0.13 || Math.abs(fy) > 0.24) continue;      // the heel was dragged in
        const e = form(fx, fy) + (nz(X + x, Z + z, 0.035, 7) - 0.5) * (0.16 + 0.3 * old), k = v * W + u, m = 1 - sm(-soft, soft * 0.5 + 0.04, e);
        if (m > 0) { const t = dp * (1 + roll * fy * 6 + 0.16 * (Math.abs(fy) > 0.07 ? 1 : 0) - slid * 5) * (1 + relief(fx, fy) * (1 - old) * 0.5) * (1 - 0.30 * nz(X + x, Z + z, 0.05, 8)); D[k] = D[k] * (1 - m) + Math.max(t, D[k] * 0.45 + t * 0.4) * m; }
        else if (e < 0.62) D[k] -= 0.006 * (1 - old) * Math.exp(-(((e - 0.22) / 0.16) ** 2)) * nz(X + x, Z + z, 0.09, 9) * 1.5 * (fy < 0 ? 1 : 0.5);      // what the edge pushed up, here and there
      } } left = d - L; }
  }
  const T = new Uint8Array(W * H); for (let i = 0; i < T.length; i++) T[i] = Math.max(0, Math.min(255, Math.round((D[i] + LOW) / SPAN * 255)));
  const t = new THREE.DataTexture(T, W, H, THREE.RedFormat); t.unpackAlignment = 1; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  PRINTS.uTread.value.dispose(); PRINTS.uTread.value = t; PRINTS.uTreadR.value.set(R[0], R[1], 1 / (W * cell), 1 / (H * cell));
}
/** For the snow: dig (m) and its slope at the place it is drawn. */
export const PRINTS_GLSL = `uniform sampler2D uTread; uniform vec4 uTreadR; float tDig = 0.0; vec2 tSl = vec2( 0.0 );
float treadAt( vec2 p ) { return texture2D( uTread, p ).r * ${SPAN.toFixed(3)} - ${LOW.toFixed(3)}; }
void treads( vec2 p ) { vec2 u = ( p - uTreadR.xy ) * uTreadR.zw; if ( min( min( u.x, u.y ), min( 1.0 - u.x, 1.0 - u.y ) ) < 0.002 ) return; vec2 d = 0.018 * uTreadR.zw; tDig = treadAt( u ); tSl = vec2( treadAt( u + vec2( d.x, 0.0 ) ) - treadAt( u - vec2( d.x, 0.0 ) ), treadAt( u + vec2( 0.0, d.y ) ) - treadAt( u - vec2( 0.0, d.y ) ) ) / 0.036; }`;
