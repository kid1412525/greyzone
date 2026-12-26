// ============================================================
// GREYZONE — what lies thick: snow and ash with a height of its own (吹きだまり・わだち・庇や窓台に積もった分).
//
// The painted layer (src/ash.js) covers a whole map but is flat. Where one stands close and looks along the ground this adds a real surface:
//   blanket(w, { x0, z0, x1, z1, step, kind, depth(x, z) → metres })   heights on a grid over the visible ground; ≤ 0 = nothing lies there
//   caps(w, kind, [[x0, z0, x1, z1, y, h], …])                          what gathered on canopies, sills, signs, crates: a pad with rolled edges
//   icicles(w, [[x0, z0, x1, z1, y, longest], …])                       along an edge
//   Field: helpers to describe a yard — wall drifts, wheel tracks with their ridges, trodden paths, heaps in the lee of things
// Soft: nobody bumps into it, shots and dropped things rest on it (World.mound). Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';
import { terrainH } from '../terrain.js';
import { lightVolumeShader, fewLights } from '../light-volume.js';
import { PROP_UNIFORMS, propNoise } from '../prop-models.js';
import { smoothPath } from './traces.js';

const KIND = {      // clean colour · where it is thin, old, driven over · grain (relief) · sparkle
  snow: { top: [0.435, 0.470, 0.520], low: [0.135, 0.132, 0.128], grain: 2.1, spark: 1, mix: 0.030 },
  ash: { top: [0.152, 0.150, 0.139], low: [0.092, 0.090, 0.083], film: 1, grain: 0.8, spark: 0, mix: 0.016, rim: 0.012 },
  sand: { top: [0.365, 0.338, 0.278], low: [0.190, 0.170, 0.136], film: 1, grain: 1.2, spark: 0, mix: 0.012, rim: 0.022 },      // salt and sand off the shore
  silt: { top: [0.098, 0.082, 0.060], low: [0.050, 0.043, 0.034], film: 1, grain: 2.0, spark: 0, mix: 0.014, rim: 0.020 },      // leaves and mud the rain left
};
const mats = new Map();
function material(kind) {
  if (mats.has(kind)) return mats.get(kind); const K = KIND[kind], v = (c) => `vec3( ${c.map((x) => x.toFixed(4)).join(', ')} )`;
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, ...(K.film ? { transparent: true, depthWrite: false } : {}) }); m.name = 'blanket-' + kind;
  m.onBeforeCompile = (sh) => {
    lightVolumeShader(sh); fewLights(sh); propNoise(); sh.uniforms.uPropNoise = PROP_UNIFORMS.uPropNoise; sh.uniforms.uPropWet = PROP_UNIFORMS.uPropWet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aB; attribute vec3 aT; varying vec3 vB, vT, vBp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = aB; vT = aT; vBp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vB, vT, vBp; uniform sampler2D uPropNoise; uniform float uPropWet; float bH = 0.0, bThin = 0.0;`)
      .replace('#include <color_fragment>', `
      { vec3 a = texture2D( uPropNoise, vBp.xz * 0.23 + vBp.y * 0.05 ).rgb, b = texture2D( uPropNoise, ${K.spark ? 'vBp.zx * 1.17 + 0.4' : 'mat2( 0.79, 0.61, - 0.61, 0.79 ) * vBp.xz * 0.93 + a.rg * 0.55'} ).rgb, c = texture2D( uPropNoise, ${K.spark ? 'vBp.xz * 5.3 + 0.2' : 'mat2( 0.42, 0.91, - 0.91, 0.42 ) * vBp.xz * 3.9 + a.gb * 1.3'} ).rgb, d = c.gbr;      /* ash lies in the open for yards: turned and shifted by the broad patches, or one sees the picture repeat */
        float near = smoothstep( 18.0, 5.0, vViewPosition.z ); if ( near > 0.0 ) d = texture2D( uPropNoise, vBp.zx * 19.0 ).rgb;
        float fine = ( c.r - 0.5 ) * 0.6 + ( d.g - 0.5 ) * 0.4 * near, th = vB.x + ( ( a.g - 0.5 ) * 1.5 + ( b.r - 0.5 ) * 1.3 + fine * ${K.spark ? '1.0' : '1.6'} ) * ${K.mix.toFixed(3)};
        diffuseColor.a = smoothstep( 0.0, ${(K.rim || 0.009).toFixed(4)}, th ); ${K.spark ? 'if ( diffuseColor.a < 0.36 + 0.28 * c.b ) discard; diffuseColor.a = 1.0;' : 'diffuseColor.a *= 0.94; if ( diffuseColor.a < 0.05 ) discard;'}      // its rim breaks up along the noise, crumb by crumb
        bThin = 1.0 - smoothstep( ${K.spark ? '0.004' : '0.008'}, ${K.spark ? (K.mix * 1.5).toFixed(3) : '0.075'}, th ); float dirt = clamp( vB.y + ( a.r - 0.5 ) * 0.7 * step( 0.02, vB.y ) + ( b.g - 0.5 ) * 0.5 * step( 0.02, vB.y ), 0.0, 1.0 );
        vec3 top = ${v(K.top)} * ( 0.90 + 0.22 * ( b.b * 0.4 + c.b * 0.6 ) ) * ( 0.80 + 0.40 * a.r );
        float rip = ${K.spark ? 'sin( ( vBp.x * 0.83 + vBp.z * 0.55 ) * 21.0 + ( a.r + b.g ) * 9.0 ) * smoothstep( 0.40, 0.62, a.b )' : 'mix( sin( ( vBp.x * 0.83 + vBp.z * 0.55 ) * 17.0 + ( a.r * 2.0 + b.g ) * 8.0 ), sin( ( vBp.x * 0.24 - vBp.z * 0.97 ) * 27.0 + ( a.g * 2.0 + b.r ) * 7.0 ), smoothstep( 0.42, 0.56, a.r ) ) * smoothstep( 0.50, 0.68, a.b )'};      // what the wind drew into the crust
        diffuseColor.rgb = mix( mix( top, ${v(K.low)} * ( 0.7 + 0.8 * c.r ), dirt * 0.80 ), ${v(K.low)} * ( 0.75 + 0.6 * c.g ), bThin * ${K.spark ? '0.72' : '0.60'} ) * clamp( 1.0 + vB.z, 0.45, 1.25 ) * ( 1.0 - 0.45 * uPropWet );
        float tread = 0.0; if ( vT.z > 0.01 && vViewPosition.z < 34.0 ) { float worn = smoothstep( 0.30, 0.55, a.g * 0.5 + b.b * 0.5 ), bar = abs( fract( vT.x / 0.17 + abs( vT.y ) * 2.4 * sign( vT.y ) + 0.25 * step( 0.0, vT.y ) ) - 0.5 ) * 2.0; tread = ( smoothstep( 0.30, 0.55, bar ) - 0.5 ) * ( 1.0 - smoothstep( 0.17, 0.23, abs( vT.y ) ) ) * smoothstep( 0.35, 0.8, vT.z ) * ${K.spark ? '1.0' : '0.0'} * worn * smoothstep( 34.0, 14.0, vViewPosition.z ); diffuseColor.rgb *= 1.0 - 0.42 * tread; }      // the lugs of a tyre, broken off where the snow fell in again
        float shoe = 0.0; ${K.spark ? `if ( vT.z < - 0.25 && vViewPosition.z < 18.0 ) { float l = vT.y / 0.44 + 0.5, li = floor( l ), ly = ( l - li - 0.5 ) * 0.44, si = step( 0.0, ly ), st = vT.x / 0.74 + 0.5 * si + 0.37 * li, sk = floor( st ), h1 = fract( sin( sk * 12.99 + li * 78.23 + si * 37.7 ) * 43758.5 ), sa = ( st - sk - 0.5 ) * 0.74 + ( h1 - 0.5 ) * 0.10, sx = abs( ly ) - 0.105 + ( h1 - 0.5 ) * 0.05;      /* people went here one behind the other: soles, pressed in, with a lip */
          float sd = - log( exp( - 7.0 * length( vec2( sx / 0.050, ( sa - 0.050 ) / 0.100 ) ) ) + exp( - 7.0 * length( vec2( sx / 0.040, ( sa + 0.085 ) / 0.062 ) ) ) ) / 7.0 + 0.04 + ( c.r - 0.5 ) * 0.22; sd += 9.0 * step( 2.2 * ( fwidth( vBp.x ) + fwidth( vBp.z ) ), fwidth( vT.x ) ); shoe = step( h1, 0.72 ) * smoothstep( - 0.25, - 0.6, vT.z ) * smoothstep( 18.0, 9.0, vViewPosition.z ); float lip = shoe * smoothstep( 0.95, 1.15, sd ) * smoothstep( 1.6, 1.2, sd ); shoe *= 1.0 - smoothstep( 0.82, 1.06, sd ); diffuseColor.rgb *= 1.0 - 0.34 * shoe + 0.10 * lip; shoe -= 0.35 * lip; }` : ''}
        bH = tread * 0.009 - shoe * 0.016 + ( ( b.r - 0.5 ) * 0.020 + ( c.r - 0.5 ) * 0.010 + ( d.r - 0.5 ) * 0.0035 * near + rip * ${K.spark ? '0.0022' : '0.0030'} * near * ( 1.0 - dirt ) ) * ${K.grain.toFixed(2)} * ( 0.45 + 0.8 * dirt + 0.4 * bThin ); ${K.spark ? `
        float sp = step( 0.985, texture2D( uPropNoise, floor( vBp.xz * 260.0 ) / 128.0 + 0.004 ).b ) * smoothstep( 9.0, 2.5, vViewPosition.z ) * ( 1.0 - dirt ); diffuseColor.rgb += sp * 0.22;` : ''} }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( roughness, 0.40, bThin * ' + (kind === 'snow' ? '0.8' : '0.15') + ' );')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float dt = dot( sx, r1 ); vec3 gr = sign( dt ) * ( dFdx( bH ) * r1 + dFdy( bH ) * r2 );
        normal = normalize( max( abs( dt ), 1e-6 ) * normal - gr * min( 1.0, 0.8 * max( abs( dt ), 1e-6 ) / max( length( gr ), 1e-9 ) ) ); }`);
  };
  m.customProgramCacheKey = () => 'blanket-' + kind; mats.set(kind, m); return m;
}
const mesh = (w, kind, P, B, I, N, Q) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(Q || new Float32Array(P.length), 3)); g.setIndex(I); if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); else g.computeVertexNormals();
  const o = new THREE.Mesh(g, material(kind)); o.name = 'blanket'; o.receiveShadow = true; o.castShadow = false; o.renderOrder = KIND[kind].film ? 0.5 : -1; w.objects.add(o); return o;      // before the ground: what lies under it is not shaded at all
};
/** A surface worked out elsewhere (src/maps/drifts.js): positions, aB, indices. */
export const drape = (w, kind, P, B, I) => mesh(w, kind, P, B, I);
/** Height of the floor one sees at (x, z). */
const floorAt = (w, x, z) => { let y = terrainH(x, z); for (const r of w.slabs || []) if (r[4] < 0.5 && r[4] > y && x > r[0] && x < r[2] && z > r[1] && z < r[3]) y = r[4]; for (const r of w.rooms || []) if (!r.tent && r.y0 < 0.3 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) y = Math.max(y, r.y0 + 0.042); return y; };

/** Snow or ash with a height of its own. depth(x, z) → metres, or [metres, dirt 0…1, along the wheel track, across it, how clear the tread is]. */
export function blanket(w, { x0, z0, x1, z1, step = 0.2, kind = 'snow', depth }) {
  if (!w.props?.on) return null; const nx = Math.round((x1 - x0) / step) + 1, nz = Math.round((z1 - z0) / step) + 1, H = new Float32Array(nx * nz), P = [], B = [], I = [], at = new Int32Array(nx * nz).fill(-1);
  const D = new Float32Array(nx * nz), TT = new Float32Array(nx * nz * 3), Q = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const r = depth(x0 + i * step, z0 + j * step), k = j * nx + i; if (typeof r === 'number') H[k] = r; else { H[k] = r[0]; D[k] = r[1]; if (r[4]) { TT[k * 3] = r[2]; TT[k * 3 + 1] = r[3]; TT[k * 3 + 2] = r[4]; } } }
  const hAt = (i, j) => Math.max(0, H[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))]), cav = (i, j) => { const h = hAt(i, j); let s = 0; for (const r of [1, 3]) s += (h - (hAt(i - r, j) + hAt(i + r, j) + hAt(i, j - r) + hAt(i, j + r)) / 4) * (r === 1 ? 6 : 3.2); return Math.max(-0.5, Math.min(0.22, s * (kind === 'snow' ? 1 : 1.5))); };      // hollows are duller than crests, also under a grey sky
  const least = KIND[kind].film ? -0.003 : -0.012, lies = (i, j) => H[j * nx + i] > least, v = (i, j) => { const k = j * nx + i; if (at[k] < 0) { const x = x0 + i * step, z = z0 + j * step, h = H[k]; at[k] = P.length / 3; P.push(x, floorAt(w, x, z) + Math.max(0.010, h + 0.006), z); B.push(h, D[k], cav(i, j)); Q.push(TT[k * 3], TT[k * 3 + 1], TT[k * 3 + 2]); } return at[k]; };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { if (!(lies(i, j) || lies(i + 1, j) || lies(i, j + 1) || lies(i + 1, j + 1))) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1), q = Math.abs(H[j * nx + i] - H[(j + 1) * nx + i + 1]) < Math.abs(H[j * nx + i + 1] - H[(j + 1) * nx + i]); if (q) I.push(a, c, d, a, d, b); else I.push(a, c, b, b, c, d); }
  if (!I.length) return null; (w.blankets ||= []).push({ x0, z0, x1, z1, step, nx, nz, H, snow: kind === 'snow' }); return mesh(w, kind, P, B, I, null, Q);
}
/** Thickness at (x, z), 0 where nothing lies (World.mound). */
export function blanketH(L, x, z) { for (const b of L) { if (x < b.x0 || x >= b.x1 || z < b.z0 || z >= b.z1) continue; const u = (x - b.x0) / b.step, v = (z - b.z0) / b.step, i = Math.min(b.nx - 2, Math.floor(u)), j = Math.min(b.nz - 2, Math.floor(v)), f = u - i, g = v - j, k = j * b.nx + i, h = (b.H[k] * (1 - f) + b.H[k + 1] * f) * (1 - g) + (b.H[k + b.nx] * (1 - f) + b.H[k + b.nx + 1] * f) * g; if (h > 0.012) return h; } return 0; }

/** Pads on things that look up: [x0, z0, x1, z1, height of the thing, thickness, dirt]. Rolled edges, a lumpy top, worn away at places. */
export function caps(w, kind, list) {
  if (!w.props?.on || !list.length) return; const P = [], B = [], I = [], N = (x, z) => (w.hash(Math.round(x * 3), Math.round(z * 3), 7) - 0.5), sm = (x, z) => { const X = x * 1.4, Z = z * 1.4, i = Math.floor(X), j = Math.floor(Z), f = X - i, g = Z - j, h = (a, b) => w.hash(a, b, 3), u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  for (const [x0, z0, x1, z1, y, h, dirt = 0] of list) {
    const L = x1 - x0, W = z1 - z0, s = Math.min(0.22, Math.max(0.05, Math.min(L, W) / 3)), r = Math.min(h * 1.1, Math.min(L, W) * 0.45), n0 = P.length / 3;
    const line = (a, b) => { const o = [a, a + r * 0.3, a + r], n = Math.max(1, Math.round((b - a - 2 * r) / s)); for (let i = 1; i < n; i++) o.push(a + r + (b - a - 2 * r) * i / n); o.push(b - r, b - r * 0.3, b); return o; }, X = line(x0, x1), Z = line(z0, z1);
    for (const z of Z) for (const x of X) { const e = Math.min(x - x0, x1 - x, z - z0, z1 - z), t = Math.min(1, e / r), k = Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))), q = h * (0.55 + 0.8 * sm(x, z)) * k + N(x, z) * h * 0.12 * t; P.push(x, y + Math.max(-0.002, q), z); B.push(0.05 + q, dirt, -0.25 * (1 - t)); }
    for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const a = n0 + j * X.length + i, c = a + X.length; I.push(a, c, a + 1, a + 1, c, c + 1); }
  }
  return mesh(w, kind, P, B, I);
}

/** Lumps: thrown up by wheels, broken off a roof edge, left by a shovel. [x, y, z, size, dirt] */
export function clods(w, kind, list) {
  if (!w.props?.on || !list.length) return; const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, seen = new Map(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = v.toArray().map((q) => Math.round(q * 50)).join(); if (!seen.has(k)) seen.set(k, 0.74 + 0.5 * w.hash(seen.size, 5, 1)); v.multiplyScalar(seen.get(k)); p.setXYZ(i, v.x, Math.max(-0.5, v.y * 0.74), v.z); }
  g.computeVertexNormals(); const n = p.count, nn = g.attributes.normal; for (let i = 0; i < n; i++) { v.fromBufferAttribute(nn, i); v.y += 0.75; v.normalize(); nn.setXYZ(i, v.x, v.y, v.z); }      // snow lets light through: its shaded side is not dark
  for (const dirty of [0, 1]) { const L = list.filter((c) => (c[4] || 0) > 0.4 === !!dirty); if (!L.length) continue; const G = g.clone(), B = new Float32Array(n * 3); for (let i = 0; i < n; i++) { B[i * 3] = 0.09; B[i * 3 + 1] = 0; B[i * 3 + 2] = (p.getY(i) < -0.1 ? -0.25 : 0.22) - (dirty ? 0.22 : 0); }
    G.setAttribute('aB', new THREE.BufferAttribute(B, 3)); G.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const im = new THREE.InstancedMesh(G, material(kind), L.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); L.forEach(([x, y, z, s], i) => im.setMatrixAt(i, m.compose(v.set(x, y + s * 0.16, z), q.setFromEuler(e.set(0.5 * (w.hash(i, 1) - 0.5), w.hash(i, 2) * 6.28, 0.5 * (w.hash(i, 3) - 0.5))), new THREE.Vector3(s * (0.7 + 0.7 * w.hash(i, 4)), s * (0.6 + 0.5 * w.hash(i, 5)), s))));
    im.name = 'clods'; im.receiveShadow = true; im.castShadow = false; im.renderOrder = -1; w.objects.add(im); }
}

let iceM = null;
/** Rows of icicles hanging from edges: [x0, z0, x1, z1, y, longest]. */
export function icicles(w, rows) {
  if (!w.props?.on) return; iceM ||= new THREE.MeshStandardMaterial({ color: '#b9c9d2', roughness: 0.12, metalness: 0, transparent: true, opacity: 0.62, depthWrite: false }); const L = [];
  for (const [x0, z0, x1, z1, y, m] of rows) { const len = Math.hypot(x1 - x0, z1 - z0); for (let a = 0.03, i = 0; a < len; i++) { const h = w.hash(x0 * 7 + i, z0 * 3, 5), g = w.hash(Math.floor((x0 + a) * 0.9), z0, 9), l = m * (0.10 + 0.9 * h * h) * (0.25 + 0.9 * g); if (l > 0.03) L.push([x0 + (x1 - x0) * a / len, y, z0 + (z1 - z0) * a / len, 0.006 + l * 0.045, l]); a += 0.05 + 0.13 * w.hash(i, x0, 2) * (1.6 - g); } }
  if (!L.length) return; const g = new THREE.LatheGeometry([[1, 0.02], [0.9, -0.02], [0.72, -0.25], [0.46, -0.6], [0.22, -0.88], [0, -1]].map(([x, y]) => new THREE.Vector2(x, y)), 6), im = new THREE.InstancedMesh(g, iceM, L.length), q = new THREE.Matrix4();
  L.forEach(([x, y, z, r, l], i) => im.setMatrixAt(i, q.makeScale(r, l, r).setPosition(x, y, z))); im.receiveShadow = true; im.castShadow = false; im.name = 'icicles'; w.objects.add(im); return im;
}

/** Describes a yard. add functions, then use field.depth. */
export class Field {
  constructor(w) { this.w = w; this.paths = []; this.boxes = []; this.fs = []; }
  /** Smooth noise 0…1 with features of about s metres. */
  n(x, z, s, k = 0) { const X = x / s, Z = z / s, i = Math.floor(X), j = Math.floor(Z), f = X - i, g = Z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => this.w.hash(a + 311, b - 173, k); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }
  /** Wheels went here: two ruts, a dirty ridge between and beside them. gauge = distance of the wheels, wd = width of a rut, k = how bare. */
  wheels(pts, { gauge = 1.8, wd = 0.46, k = 1, ridge = 0.05, old = 0, bed = 0.012 } = {}) { this.paths.push({ P: smoothPath(pts, 0.4), gauge, wd, k, ridge, old, bed }); return this; }
  /** Feet went here. */
  feet(pts, { wd = 0.5, k = 0.8, bed = 0.012 } = {}) { this.paths.push({ P: smoothPath(pts, 0.4), gauge: 0, wd, k, bed, ridge: 0.02, feet: 1 }); return this; }
  /** Things that stand in it (colliders of the region that begin at the ground): heaps in their lee, nothing under them. */
  things(x0, z0, x1, z1) { for (const b of this.w.phys.boxes) if (!b.terrain && !b.pile && b.x1 > x0 && b.x0 < x1 && b.z1 > z0 && b.z0 < z1 && b.y0 < 0.35 && b.y1 > 0.3 && b.x1 - b.x0 < 14 && b.z1 - b.z0 < 14) this.boxes.push(b); return this; }
  /** Metres to the nearest of them. */
  near(x, z) { let d = 9; for (const b of this.boxes) d = Math.min(d, Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1))); return d; }
  /** What the tracks leave of a depth d: [depth, dirt, along, across, tread]. old: it snowed again afterwards. bed: what the wheels pressed flat instead of throwing it out. */
  driven(x, z, d) {
    let dirt = 0, T = null, S = null; for (const p of this.paths) {
      let m = 1e9, side = 0, s = 0, along = 0; const P = p.P, hw = p.gauge / 2 + p.wd + 0.6;
      for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], ex = P[i + 1][0] - ax, ez = P[i + 1][1] - az, L = ex * ex + ez * ez || 1e-6, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L)), qx = x - ax - ex * t, qz = z - az - ez * t, q = qx * qx + qz * qz, l = Math.sqrt(L); if (q < m) { m = q; side = Math.sign(ex * qz - ez * qx); along = s + t * l; } s += l; }
      m = Math.sqrt(m); if (m > hw) continue; const wob = (this.n(x, z, 1.7, 4) - 0.5) * 0.16, u = m + wob * 0.5 - p.gauge / 2 - (side > 0 ? 0.03 : 0), c = Math.abs(u), rut = Math.max(0, 1 - (c / (p.wd / 2 + 0.05)) ** 4), rg = Math.exp(-(((c - p.wd / 2 - 0.10) / 0.10) ** 2)), mid = m < p.gauge / 2 ? 1 : 0;
      if (p.feet) { const f = rut * p.k * (0.55 + 0.9 * this.n(x, z, 0.33, 6)); d = d * (1 - Math.min(1, f)) + p.bed * f * this.n(x, z, 0.8, 13); dirt = Math.max(dirt, 0.30 * rut); if (!S || S[2] > -rut) S = [along, side * m, -1e-6 - rut]; continue; }
      const K = p.k * (1 - p.old), patch = p.bed * (1.9 * this.n(x, z, 1.3, 14) - 0.55 + 0.7 * (this.n(x, z, 0.4, 15) - 0.5)) + p.old * 0.05, crumb = this.n(x, z, 0.45, 5);
      d = d * (1 - (mid ? 0.62 * (0.6 + 0.8 * this.n(x, z, 0.9, 16)) : 0) * K); d = d * (1 - rut * p.k) + patch * rut * p.k + p.ridge * rg * (0.15 + 1.7 * crumb * crumb) * p.k; dirt = Math.max(dirt, (0.62 + 0.3 * this.n(x, z, 0.7, 17)) * rut * (1 - p.old), 0.50 * rg * (1 - p.old) * (0.5 + crumb), mid * 0.50 * K);
      if (p === this.paths[0]) T = [along, u, 1e-6 + p.k * Math.min(1, rut * 1.6)];      // (one set of wheels only: two of them would tear the pattern where they cross)
    }
    return T || S ? [d, dirt, ...(T || S)] : [d, dirt];
  }
}
