// ============================================================
// GREYZONE — 天ノ岬射場: what keeps large surfaces from being empty, and what ties things to the ground they stand on.
//   detail()    more in the materials themselves: rain that ran down the slopes from the joints, skin worn down to the gravel, moss at the foot, lime; gravel and
//               sod mixed in the soil; floors walked dull in the lanes and still shining beside them. World coordinates, so nothing repeats.
//   contact()   the dark at the foot of everything that stands on a floor: taken from the colliders, so it is where the thing is.
//   slabs()     settled slabs of the mound: one edge of a joint stands a few centimetres proud, corners have broken away.
// ============================================================
import * as THREE from 'three';
import { registerSurface } from '../surfaces.js';
import { weatherSurface } from '../surface-fx.js';
import { dull } from './launch-ground.js';

const N = (uv) => `texture2D( uPropNoise, ${uv} )`, near = 'float lnNear = 1.0 - smoothstep( 14.0, 46.0, vViewPosition.z ), lnMid = 1.0 - smoothstep( 18.0, 60.0, vViewPosition.z ); const mat2 lnA = mat2( 0.809, 0.588, -0.588, 0.809 ), lnB = mat2( 0.438, -0.899, 0.899, 0.438 );';
const CODE = {
  hard: `{ ${near} vec2 q = fxP.xz; float sl = 1.0 - smoothstep( 0.930, 0.985, fxN.y ); float al = abs( fxN.x ) > abs( fxN.z ) ? fxP.z : fxP.x, dn = - fxP.y * 2.6;
    vec4 a = ${N('vec2( al * 0.190, dn * 0.0105 + 0.2 )')}, b = ${N('vec2( al * 0.77 + 0.3, dn * 0.026 )')}, m = ${N('q * 0.037 + 0.11')}, f = ${N('lnA * q * 0.43')} * 0.62 + ${N('lnB * q * 1.27 + 0.3')} * 0.38, g = mix( vec4( 0.5 ), ${N('lnB * q * 2.3')} * 0.55 + ${N('lnA * q * 6.1')} * 0.45, lnMid );
    float lift = smoothstep( 0.46, 0.60, m.r * 0.6 + f.r * 0.4 ); diffuseColor.rgb *= mix( vec3( 0.80, 0.79, 0.76 ), vec3( 1.10, 1.08, 1.04 ), lift );
    float run = smoothstep( 0.50, 0.62, a.r * 0.55 + b.g * 0.45 ) * sl; diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.47, 0.44, 0.38 ), run * 0.78 );
    float lime = smoothstep( 0.56, 0.64, b.r * 0.6 + a.g * 0.4 ) * sl * ( 1.0 - run ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.6 + vec3( 0.20, 0.195, 0.175 ), lime * 0.55 );
    float worn = smoothstep( 0.49, 0.62, m.g * 0.42 + f.g * 0.40 + g.g * 0.18 ), st = smoothstep( 0.45, 0.57, g.r ); diffuseColor.rgb *= mix( 1.0, mix( 0.66, 1.16, st ), worn * ( 0.35 + 0.65 * lnNear ) );
    float moss = sl * smoothstep( 2.6, 0.2, fxP.y ) * smoothstep( 0.46, 0.60, f.g * 0.42 + b.r * 0.40 + g.r * 0.18 ) * step( -0.5, fxP.y ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.055, 0.066, 0.028 ), moss * 0.62 );
    float oil = ( 1.0 - sl ) * smoothstep( 0.575, 0.625, m.r * 0.5 + f.g * 0.5 ); diffuseColor.rgb *= 1.0 - 0.42 * oil;
    lnH = ( worn * ( st * 0.010 - 0.010 ) + f.r * 0.010 + g.g * 0.0022 ) * lnNear; fxDull = max( fxDull, worn * 0.7 ); lnR = - oil * 0.30;
    float lnC = 1.0 - smoothstep( 5.0, 15.0, vViewPosition.z );
    if ( lnC > 0.0 ) { vec4 p1 = ${N('lnA * q * 13.0')}, p2 = ${N('lnB * q * 29.0')}; float pit = smoothstep( 0.60, 0.70, p1.g * 0.5 + p2.r * 0.5 ), agg = smoothstep( 0.52, 0.66, p2.g ) * worn; diffuseColor.rgb *= 1.0 + lnC * ( ( p2.r - 0.5 ) * 0.34 + agg * 0.26 - pit * 0.42 ); lnH += lnC * ( ( p1.r - 0.5 ) * 0.0035 + p2.g * 0.0022 - pit * 0.0045 + agg * 0.0020 ); }
    if ( fxP.y > -0.6 && lnMid > 0.0 && ( sl > 0.5 || fxP.y > 4.9 ) ) {      /* joints every six metres: a groove with broken lips, packed with dirt */
      float j1 = abs( fract( al / 6.0 + 0.5 ) - 0.5 ) * 6.0, j2 = sl > 0.5 ? 9.0 : abs( fract( fxP.x / 6.0 + 0.5 ) - 0.5 ) * 6.0; if ( sl < 0.5 ) j1 = abs( fract( fxP.z / 6.0 + 0.5 ) - 0.5 ) * 6.0; float j = min( j1, j2 ) - 0.022 - 0.085 * smoothstep( 0.54, 0.66, g.r * 0.6 + f.r * 0.4 ) - 0.016 * g.g, gv = smoothstep( 0.012, -0.012, j ), lip = smoothstep( 0.16, 0.0, j );
      diffuseColor.rgb *= 1.0 - lip * 0.20 * lnMid; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.030, 0.026, 0.020 ) * ( 0.6 + g.b ), gv * 0.92 * lnMid ); lnH -= smoothstep( 0.045, -0.02, j ) * 0.030 * lnNear; } }`,
  ceil: `{ vec2 q = fxP.xz; float a = ${N('q * 0.043 + 0.2')}.r, b = ${N('q * 0.9')}.g; diffuseColor.rgb *= mix( vec3( 0.90, 0.88, 0.84 ), vec3( 1.05 ), smoothstep( 0.40, 0.60, a * 0.7 + b * 0.3 ) ); }`,
  soil: `{ ${near} vec2 q = fxP.xz; vec4 m = ${N('q * 0.031 + 0.07')}, f = ${N('lnA * q * 0.27 + 0.4')} * 0.6 + ${N('lnB * q * 0.83')} * 0.4, g = mix( vec4( 0.5 ), ${N('lnB * q * 1.7')} * 0.6 + ${N('lnA * q * 3.9')} * 0.4, lnMid ), h = mix( vec4( 0.5 ), ${N('lnA * q * 4.7')} * 0.5 + ${N('lnB * q * 7.9')} * 0.5, lnNear );
    float sod = smoothstep( 0.44, 0.53, m.r * 0.55 + f.r * 0.45 ), gr = smoothstep( 0.51, 0.57, m.g * 0.5 + f.g * 0.5 ) * ( 1.0 - sod * 0.75 );
    vec3 turf = mix( vec3( 0.050, 0.068, 0.022 ), vec3( 0.135, 0.140, 0.058 ), smoothstep( 0.42, 0.58, g.r * 0.45 + h.g * 0.25 + f.g * 0.30 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, turf * ( 0.70 + 0.6 * f.g ), sod * 0.86 );
    float st = smoothstep( 0.50, 0.58, h.r ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.085, 0.078, 0.066 ), vec3( 0.30, 0.285, 0.255 ), st * ( 0.5 + 0.5 * g.g ) ), gr * 0.80 );
    lnH = ( gr * st * 0.016 + sod * ( g.r * 0.05 + h.g * 0.014 ) + f.r * 0.02 ) * lnNear; fxDull = max( fxDull, 0.9 ); }`,
  floor: `{ vec2 q = fxP.xz; vec4 m = ${N('q * 0.060 + 0.31')}, f = ${N('q * 0.36')}, s = ${N('vec2( q.x * 1.7 + q.y * 0.3, q.y * 0.21 )')};
    float lane = smoothstep( 0.47, 0.57, m.r * 0.62 + f.r * 0.38 ), wax = smoothstep( 0.50, 0.57, m.g * 0.6 + f.g * 0.4 ) * ( 1.0 - lane * 0.8 ), sc = smoothstep( 0.60, 0.68, s.r ) * lane;
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.70, 0.67, 0.61 ), lane * 0.75 ); diffuseColor.rgb *= 1.0 - 0.22 * sc; diffuseColor.rgb *= mix( 1.0, 0.86, wax );
    float ring = smoothstep( 0.560, 0.572, f.r ) * ( 1.0 - smoothstep( 0.580, 0.606, f.r ) ); diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.62, 0.52, 0.38 ), ring * 0.55 );
    lnR = lane * 0.24 - wax * 0.44; lnH = f.g * 0.0035 * ( 1.0 - wax ); }`,
};
/** Adds the code of a kind to a material that already went through weatherSurface(). */
export function detail(m, kind) {
  if (m.userData.lnDetail) return m; m.userData.lnDetail = kind; const old = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (sh, r) {
    old?.call(this, sh, r); if (!sh.fragmentShader.includes('fxP = cameraPosition')) return;
    if (kind === 'ceil') sh.fragmentShader = sh.fragmentShader.replace('float wv = fx1.r', 'float wv = -1.0 + fx1.r');      // no rings at random: stains() puts them where water came through
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nfloat lnH = 0.0, lnR = 0.0;').replace('#include <roughnessmap_fragment>', `if ( uFX > 0.5 ) ${CODE[kind]}\n#include <roughnessmap_fragment>`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  roughnessFactor = clamp( roughnessFactor + lnR, 0.16, 1.0 );
  { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float dt = dot( sx, r1 ) * faceDirection; vec3 gr = sign( dt ) * ( dFdx( lnH ) * r1 + dFdy( lnH ) * r2 ); normal = normalize( max( abs( dt ), 1e-6 ) * normal - gr * min( 1.0, 0.75 * max( abs( dt ), 1e-6 ) / max( length( gr ), 1e-9 ) ) ); }`);
  };
  m.customProgramCacheKey = function () { return (key ? key.call(this) : '') + 'lnd-' + kind; }; return m;
}

let FL = null;
/** Floors of the rooms: the sheet goods of the other maps with lanes, wax and stains of their own. */
export function floors(w) {
  if (!FL) { FL = {}; for (const [k, of, n] of [['ln_vinyl', 'vinyl', 0.35], ['ln_webs', 'webs', 0.2]]) { const s = w.M[of], m = new THREE.MeshStandardMaterial({ vertexColors: true, map: s.map.clone(), roughness: 0.60 }); registerSurface(m, 'paint', { normal: n }); weatherSurface(m, of); FL[k] = detail(m, 'floor'); } }
  if (!FL.ln_ceil && w.M.ceil) { const s = w.M.ceil, m = s.clone(); m.userData = {}; m.onBeforeCompile = THREE.MeshStandardMaterial.prototype.onBeforeCompile; registerSurface(m, 'ceil'); weatherSurface(m, 'ceil'); FL.ln_ceil = detail(m, 'ceil'); }
  if (!FL.asphalt) { const s = w.M.asphalt, m = s.clone(); m.userData = {}; m.onBeforeCompile = THREE.MeshStandardMaterial.prototype.onBeforeCompile; registerSurface(m, 'asphalt', { uvm: 6, tint: 0.75 }); weatherSurface(m, 'asphalt'); FL.asphalt = dull(m, 0.14); }      // old, grey, rough: against the low sun it is no mirror
  w.M = { ...w.M, ...FL };      // a list of its own: the other maps keep their asphalt
}

/** Small things without a collider: where chairs and bags stand. Returns the function that ends the listening. */
export function footprints(w) {
  const P = w.props, add = P.add, L = w._feet = []; P.add = function (n, x, y, z, yaw, o) { if (/chair|stool|cone|suitcase|files|pbox|deadplant|cooler|trashcan|tv$/.test(n) && !o?.rx) L.push([x, y, z, /chair/.test(n) ? 0.40 : 0.30]); return add.call(this, n, x, y, z, yaw, o); }; return () => { delete P.add; };
}
export function contact(w, T) {
  if (!w.props.on) return; const C = '#070605', rooms = (w.rooms || []).filter((r) => !r.shell).concat([[28, -52, 46, -34], [62, -52, 80, -34], [28, -32, 46, -20]].map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1, y0: 0, h: 4.4, base: 0 })));
  const at = (x, y, z) => rooms.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && y > r.y0 - 0.1 && y < r.y0 + 1.0), seen = new Set(); let n = 0;
  const mat = (x0, z0, x1, z1, y, h, k) => {
    const d = Math.min(0.55, 0.16 + h * 0.24), i = Math.min(0.12, (x1 - x0) * 0.3, (z1 - z0) * 0.3), a = [x0 + i, z0 + i, x1 - i, z1 - i], b = [x0 - d, z0 - d, x1 + d, z1 + d], Q = (p, q, r, s, al) => T.film([[p[0], y, p[1]], [q[0], y, q[1]], [r[0], y, r[1]], [s[0], y, s[1]]], C, al);
    const A = [[a[0], a[1]], [a[2], a[1]], [a[2], a[3]], [a[0], a[3]]], B = [[b[0] + d * 0.5, b[1] + d * 0.5], [b[2] - d * 0.5, b[1] + d * 0.5], [b[2] - d * 0.5, b[3] - d * 0.5], [b[0] + d * 0.5, b[3] - d * 0.5]];
    Q(A[0], A[1], A[2], A[3], k); for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, m = [(A[e][0] + A[f][0]) / 2, (A[e][1] + A[f][1]) / 2], o = e === 0 ? [m[0], b[1]] : e === 1 ? [b[2], m[1]] : e === 2 ? [m[0], b[3]] : [b[0], m[1]], along = (p) => (e % 2 ? [o[0], p[1]] : [p[0], o[1]]); Q(A[e], A[f], along(A[f]), along(A[e]), [k, k, 0, 0]); Q(A[f], along(A[f]), B[f], e === 0 ? [b[2], A[f][1]] : e === 1 ? [A[f][0], b[3]] : e === 2 ? [b[0], A[f][1]] : [A[f][0], b[1]], [k, 0, 0, 0]); } n++;
  };
  const under = (x0, z0, x1, z1, y) => { const X = [x0 - 0.34, x0 + 0.16, x1 - 0.16, x1 + 0.34], Z = [z0 - 0.34, z0 + 0.16, z1 - 0.16, z1 + 0.34]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const k = (a, b) => (a > 0 && a < 3 && b > 0 && b < 3 ? 0.66 : 0), V = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; if (i !== 1 && j !== 1 && (i + j) % 4 !== 0) V.push(V.shift()); T.film(V.map(([a, b]) => [X[a], y, Z[b]]), C, V.map(([a, b]) => k(a, b))); } n++; };
  for (const b of w.phys.boxes) {
    const sx = b.x1 - b.x0, sz = b.z1 - b.z0, h = b.y1 - b.y0; if (b.terrain || sx < 0.22 || sz < 0.22 || sx > 9 || sz > 9 || h < 0.3) continue; const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, key = [x, z, b.y0].map((v) => v.toFixed(1)).join(); if (seen.has(key)) continue;
    { const t = rooms.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && b.y0 > r.y0 + 0.35 && b.y1 < r.y0 + 1.25); if (t && h < 0.7) { seen.add(key); under(b.x0, b.z0, b.x1, b.z1, t.y0 + (t.base ?? 0.04) + 0.0055); continue; } }      // a table top: the whole floor below lies in its shade
    const r = at(x, b.y0 + 0.02, z); if (r) { const base = r.y0 + (r.base ?? 0.04); if (b.y0 > r.y0 + 0.75 || b.y0 < r.y0 - 0.1) continue; seen.add(key); mat(b.x0, b.z0, b.x1, b.z1, Math.max(b.y0, base) + 0.006, Math.min(h, 2), 0.78); }
    else if (h < 4 && (Math.abs(b.y0) < 0.08 || Math.abs(b.y0 - 5) < 0.08) && Math.min(sx, sz) > 0.4) { seen.add(key); mat(b.x0, b.z0, b.x1, b.z1, b.y0 + 0.026, Math.min(h, 2), 0.62); }
  }
  for (const [x, y, z, R] of w._feet || []) { const r = at(x, y + 0.02, z), Y = Math.max(y, r ? r.y0 + (r.base ?? 0.04) : y) + 0.007; for (let i = 0; i < 8; i++) { const p = (k, q) => [x + Math.cos(k * Math.PI / 4) * R * q, Y, z + Math.sin(k * Math.PI / 4) * R * q]; T.film([p(i, 0), p(i, 0.55), p(i + 1, 0.55), p(i + 1, 0)], C, [0.66, 0.5, 0.5, 0.66]); T.film([p(i, 0.55), p(i, 1.25), p(i + 1, 1.25), p(i + 1, 0.55)], C, [0.5, 0, 0, 0.5]); } n++; }
  return n;
}

/** Ceilings: water came through where a fitting was screwed in, along the wall with the windows and under the joints of the slab; faint, with a soft rim. */
export function stains(w, T) {
  if (!w.props.on) return; const h = (a, b, c = 0) => w.hash(a, b, c), hang = w._hang || [];
  const blot = (r, x, z, R, k, ex = 1, ez = 1) => {
    const y = r.ceilY - 0.004, N = 18, cl = (v, a, b) => Math.max(a, Math.min(b, v)), P = (i, q) => { const a = (i % N) / N * Math.PI * 2, e = R * q * (0.72 + 0.34 * h(i % N, x, z) + 0.22 * Math.sin(a * 2 + x) + 0.12 * Math.sin(a * 3 + z)); return [cl(x + Math.cos(a) * e * ex, r.x0 + 0.03, r.x1 - 0.03), y, cl(z + Math.sin(a) * e * ez, r.z0 + 0.03, r.z1 - 0.03)]; };
    for (const [q0, q1, a0, a1, c] of [[0, 0.5, 0.36, 0.30, '#3a2a18'], [0.5, 0.82, 0.30, 0.46, '#38270f'], [0.82, 1.04, 0.46, 0, '#33220f'], [0.6, 1.45, 0.16, 0, '#4a3a24']]) for (let i = 0; i < N; i++) T.film([P(i, q0), P(i + 1, q0), P(i + 1, q1), P(i, q1)], c, [a0 * k, a0 * k, a1 * k, a1 * k], true);
  };
  for (const r of w.rooms || []) {
    if (!r.ceilY || r.x1 - r.x0 < 2.5) continue; const mine = hang.filter((l) => l[0] > r.x0 && l[0] < r.x1 && l[2] > r.z0 && l[2] < r.z1 && Math.abs(l[1] - r.ceilY) < 0.8);
    for (const [x, , z, ax, on] of mine) for (const s of [-0.5, 0.5]) { const k = h(x + s, z, 71); if (k > (on ? 0.62 : 0.25)) blot(r, x + (ax === 'x' ? s : 0), z + (ax === 'x' ? 0 : s), 0.32 + k * 0.62, on ? 0.75 : 1); }      // round the rods the fittings hang from
    // … and under the joint of two slabs: a row of spots that thins out
    { const X = r.x1 - r.x0 > r.z1 - r.z0, a0 = X ? r.x0 : r.z0, a1 = X ? r.x1 : r.z1, b0 = X ? r.z0 : r.x0, b1 = X ? r.z1 : r.x1, c = a0 + (a1 - a0) * (0.35 + h(r.x0, r.z0, 78) * 0.35); for (let b = b0 + 0.8; b < b1 - 0.6; b += 1.1 + h(b, c, 79) * 1.6) { const k = h(c, b, 80) * (1 - (b - b0) / (b1 - b0) * 0.6); if (k > 0.3) blot(r, X ? c : b, X ? b : c, 0.25 + k * 0.75, 0.8, X ? 0.7 : 1.4, X ? 1.4 : 0.7); } }
    for (const q of w.windows || []) { const m = (q.a + q.b) / 2, X = q.axis === 'x', f = q.fixed; if (q.y0 < r.y0 || q.y1 > r.y0 + r.h || (X ? m < r.x0 || m > r.x1 || Math.min(Math.abs(f - r.z0), Math.abs(f - r.z1)) > 0.5 : m < r.z0 || m > r.z1 || Math.min(Math.abs(f - r.x0), Math.abs(f - r.x1)) > 0.5) || h(m, f, 76) < 0.55) continue; const s = X ? (Math.abs(f - r.z0) < 0.5 ? 1 : -1) : Math.abs(f - r.x0) < 0.5 ? 1 : -1, o = f + s * 0.25; blot(r, X ? m + 0.5 : o, X ? o : m + 0.5, 0.7 + h(m, f, 77) * 0.5, 0.8, X ? 1.5 : 0.7, X ? 0.7 : 1.5); }
  }
}

/** SIDE: the four slopes of launch-pad.js. Each joint gets a step, the corners of some slabs are gone, grass has taken root in the seams. */
export function slabs(w, K, T, SIDE) {
  if (!w.props.on) return;
  for (const [id, S] of Object.entries(SIDE)) {
    const c = id.charCodeAt(0), rows = id === 's' ? [[0, 2], [2, 8], [8, 12]] : [[0, 6], [6, 12]], lo = Math.ceil((S.a0 - 12) / 6) * 6, hi = S.a1 + 12, tone = (h) => ['#d9d1bf', '#cbc3b2', '#e2dac8', '#bfb7a7'][Math.floor(h * 97) % 4], sheet = (q, col) => { const u = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], v = [q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]], up = u[2] * v[0] - u[0] * v[2] > 0; K.sheet('ln_hard', up ? q : [...q].reverse(), col, 1, 0); };
    for (let a = lo; a <= hi; a += 6) for (const [d0, d1] of rows) {
      const h = w.hash(a, d0, c + 40), g = w.hash(d1, a, c + 41), e0 = Math.max(0, S.a0 - a, a - S.a1); if (S.in(a + 1) || S.in(a - 1)) continue;
      if (h > 0.30 && e0 <= d0) {      // the joint down the slope: one slab has sunk against the other
        const s = g > 0.5 ? 1 : -1, t = 0.022 + h * 0.040, t2 = t * (0.3 + g * 0.6), wd = 1.5; if (!S.in(a + s * wd)) { sheet([S.P(a, d0 + 0.04, t), S.P(a, d1 - 0.04, t2), S.P(a + s * wd, d1 - 0.04, 0.004), S.P(a + s * wd, d0 + 0.04, 0.004)], tone(h)); for (const q of [0, 1]) { const A = [S.P(a, d0 + 0.04, -0.01), S.P(a, d1 - 0.04, -0.01), S.P(a, d1 - 0.04, t2), S.P(a, d0 + 0.04, t)]; K.quad(...(q ? A : A.reverse()), '#4d483e'); } }
        T.film([S.P(a - s * 0.02, d0, 0.018), S.P(a - s * 0.02, d1, 0.018), S.P(a - s * 0.34, d1, 0.018), S.P(a - s * 0.34, d0, 0.018)], '#1b1712', [0.55, 0.62, 0, 0]);
      }
      const mid = a + 3; if (d0 > 0 && g > 0.34 && !S.in(mid) && a >= S.a0 - d0 && a + 6 <= S.a1 + d0) { const t = 0.02 + g * 0.035; sheet([S.P(a + 0.04, d0 - 0.02, t), S.P(a + 5.96, d0 - 0.02, t * 0.6), S.P(a + 5.96, d0 - 1.1, 0.004), S.P(a + 0.04, d0 - 1.1, 0.004)], tone(g)); K.quad(S.P(a + 0.04, d0 - 0.02, -0.01), S.P(a + 5.96, d0 - 0.02, -0.01), S.P(a + 5.96, d0 - 0.02, t * 0.6), S.P(a + 0.04, d0 - 0.02, t), '#4d483e'); K.quad(S.P(a + 0.04, d0 - 0.02, t), S.P(a + 5.96, d0 - 0.02, t * 0.6), S.P(a + 5.96, d0 - 0.02, -0.01), S.P(a + 0.04, d0 - 0.02, -0.01), '#4d483e');
        for (let q = 0; q < 6; q++) { const k = w.hash(a, q, c + 42), x = a + q + k * 0.9, l = 0.7 + k * 2.6, wd = 0.10 + k * 0.28; T.film([S.P(x - wd, d0 + 0.05, 0.021), S.P(x + wd, d0 + 0.05, 0.021), S.P(x + wd * 1.7, Math.min(12, d0 + l), 0.021), S.P(x - wd * 1.5, Math.min(12, d0 + l), 0.021)], k > 0.6 ? '#3b2c1a' : '#231f18', [0.5, 0.5, 0, 0]); } }
      // a corner knocked off: the broken face, crumbs below it
      if (w.hash(a, d0, c + 43) > 0.52 && e0 < d1 && d1 < 12) { const s = g > 0.5 ? 1 : -1, R = 0.22 + h * 0.5, P = (i) => { const k = i / 6, r = R * (0.65 + w.hash(a, i, c + 44) * 0.6), an = k * Math.PI / 2; return S.P(a + s * Math.cos(an) * r, d1 - 0.03 - Math.sin(an) * r, 0.05); }; if (!S.in(a + s)) { for (let i = 0; i < 6; i++) T.film([S.P(a, d1 - 0.03, 0.05), P(i), P(i + 1), S.P(a, d1 - 0.03, 0.05)], '#2f2a22', [0.95, 0.7, 0.7, 0.95]);
        const f = w._free; w._free = true; for (let i = 0; i < 9; i++) { const q = w.hash(i, a, c + 45), r = w.hash(a, i, c + 46), b = 0.025 + q * 0.06, o = S.P(a + (r - 0.5) * 1.6, d1 + 0.1 + q * 1.5, 0.0); w.B(o[0] - b, o[1] - 0.03, o[2] - b * 0.8, o[0] + b, o[1] + b * 1.1, o[2] + b * 0.8, 'ln_hard', { collide: false, color: tone(r) }); } w._free = f; } }
      for (let q = 0; q < 3; q++) { const k = w.hash(a, d0 * 7 + q, c + 47), d = d0 + k * (d1 - d0); if (k > 0.42 && d > e0 + 0.4 && d > 2.5) { const p = S.P(a + 0.02, d); (w.tufts ||= []).push([p[0], p[1], p[2], 0.34 + k * 0.5]); } }
    }
  }
}
