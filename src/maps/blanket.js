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
import { ASH, NEAR_GLSL } from '../ash.js';
import { PRINTS, PRINTS_GLSL } from './footprints.js';

const KIND = {      // clean colour · where it is thin, old, driven over · grain (relief) · sparkle
  snow: { top: [0.415, 0.440, 0.476], low: [0.135, 0.132, 0.128], grain: 2.1, spark: 1, mix: 0.030 },
  ash: { top: [0.136, 0.128, 0.112], low: [0.064, 0.060, 0.052], film: 1, grain: 0.8, spark: 0, mix: 0.016, rim: 0.012 },
  sand: { top: [0.365, 0.338, 0.278], low: [0.190, 0.170, 0.136], film: 1, grain: 1.2, spark: 0, mix: 0.012, rim: 0.022 },      // salt and sand off the shore
  silt: { top: [0.098, 0.082, 0.060], low: [0.050, 0.043, 0.034], film: 1, grain: 2.0, spark: 0, mix: 0.014, rim: 0.020 },      // leaves and mud the rain left
};
const mats = new Map();
function material(kind) {
  if (mats.has(kind)) return mats.get(kind); const K = KIND[kind], v = (c) => `vec3( ${c.map((x) => x.toFixed(4)).join(', ')} )`;
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, ...(K.film ? { transparent: true, depthWrite: false } : {}) });      // (the damp along the foot of a wall is drawn before it, the marks on the ground after: marks.js)
  m.name = 'blanket-' + kind;
  m.onBeforeCompile = (sh) => {
    lightVolumeShader(sh); fewLights(sh); propNoise(); sh.uniforms.uPropNoise = PROP_UNIFORMS.uPropNoise; sh.uniforms.uPropWet = PROP_UNIFORMS.uPropWet; sh.uniforms.uEave = ASH.uEave; sh.uniforms.uAshA = ASH.uAshA; if (K.spark) Object.assign(sh.uniforms, PRINTS);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aB; attribute vec3 aT; varying vec3 vB, vT, vBp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = aB; vT = aT; vBp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vB, vT, vBp; uniform sampler2D uPropNoise; uniform float uPropWet; uniform sampler2D uEave; uniform vec4 uAshA; float bH = 0.0, bThin = 0.0;${NEAR_GLSL}
${K.spark ? PRINTS_GLSL : ''}`)
      .replace('#include <color_fragment>', `
      { vec3 a = texture2D( uPropNoise, vBp.xz * 0.23 + vBp.y * 0.05 ).rgb, b = texture2D( uPropNoise, ${K.spark ? 'vBp.zx * 1.17 + 0.4' : 'mat2( 0.79, 0.61, - 0.61, 0.79 ) * vBp.xz * 0.93 + a.rg * 0.55'} ).rgb, c = texture2D( uPropNoise, ${K.spark ? 'vBp.xz * 5.3 + 0.2' : 'mat2( 0.42, 0.91, - 0.91, 0.42 ) * vBp.xz * 3.9 + a.gb * 1.3'} ).rgb, d = c.gbr;      /* ash lies in the open for yards: turned and shifted by the broad patches, or one sees the picture repeat */
        float near = smoothstep( 18.0, 5.0, vViewPosition.z ); if ( near > 0.0 ) d = texture2D( uPropNoise, vBp.zx * 19.0 ).rgb;
        float fine = ( c.r - 0.5 ) * 0.6 + ( d.g - 0.5 ) * 0.4 * near, th = vB.x + ( ( a.g - 0.5 ) * 1.5 + ( b.r - 0.5 ) * 1.3 + fine * ${K.spark ? '1.0' : '1.6'} ) * ${K.mix.toFixed(3)};
        ${K.spark ? 'treads( vBp.xz ); th -= max( 0.0, tDig ) * 0.55;' : ''}      // a boot goes through thin snow
        diffuseColor.a = smoothstep( 0.0, ${(K.rim || 0.009).toFixed(4)}, th ); ${K.spark ? 'if ( diffuseColor.a < 0.36 + 0.28 * c.b ) discard; diffuseColor.a = 1.0;' : 'diffuseColor.a *= 0.94; if ( diffuseColor.a < 0.05 ) discard;'}      // its rim breaks up along the noise, crumb by crumb
        bThin = 1.0 - smoothstep( ${K.spark ? '0.004' : '0.008'}, ${K.spark ? (K.mix * 1.5).toFixed(3) : '0.075'}, th ); float dirt = clamp( vB.y + ( a.r - 0.5 ) * 0.7 * step( 0.02, vB.y ) + ( b.g - 0.5 ) * 0.5 * step( 0.02, vB.y ), 0.0, 1.0 );
        vec3 top = ${v(K.top)} * ( 0.90 + 0.22 * ( b.b * 0.4 + c.b * 0.6 ) ) * ( 0.80 + 0.40 * a.r );
        float rip = ${K.spark ? 'sin( ( vBp.x * 0.83 + vBp.z * 0.55 ) * 21.0 + ( a.r + b.g ) * 9.0 ) * smoothstep( 0.40, 0.62, a.b )' : 'mix( sin( ( vBp.x * 0.83 + vBp.z * 0.55 ) * 17.0 + ( a.r * 2.0 + b.g ) * 8.0 ), sin( ( vBp.x * 0.24 - vBp.z * 0.97 ) * 27.0 + ( a.g * 2.0 + b.r ) * 7.0 ), smoothstep( 0.42, 0.56, a.r ) ) * smoothstep( 0.36, 0.58, a.b * 0.6 + a.g * 0.4 )'};      // what the wind drew into the crust
        diffuseColor.rgb = mix( mix( top, ${v(K.low)} * ( 0.7 + 0.8 * c.r ), dirt * 0.80 ), ${v(K.low)} * ( 0.75 + 0.6 * c.g ), bThin * ${K.spark ? '0.72' : '0.60'} ) * clamp( 1.0 + vB.z, 0.45, 1.25 ) * ( 1.0 - 0.45 * uPropWet );
        { float nr = nearAt( vBp ); diffuseColor.rgb *= 1.0 - ${K.spark ? '0.40' : '0.46'} * exp( - nr * 2.0 ) * step( nr, 2.5 ); }      // at the foot of walls and crates half the sky is hidden
        ${K.spark ? '' : `diffuseColor.rgb *= 1.0 + 0.10 * rip * near; { float cin = step( 0.80, texture2D( uPropNoise, vBp.xz * 9.7 + 0.31 ).r * 0.55 + d.b * 0.45 + 0.10 * b.r ) * near; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.030, 0.028, 0.026 ), cin * 0.75 ); }`}      // ash: ripples across the wind, cinders in it
        float tread = 0.0; if ( vT.z > 0.01 && vViewPosition.z < 34.0 ) { float worn = smoothstep( 0.30, 0.55, a.g * 0.5 + b.b * 0.5 ), bar = abs( fract( vT.x / 0.17 + abs( vT.y ) * 2.4 * sign( vT.y ) + 0.25 * step( 0.0, vT.y ) ) - 0.5 ) * 2.0; tread = ( smoothstep( 0.30, 0.55, bar ) - 0.5 ) * ( 1.0 - smoothstep( 0.17, 0.23, abs( vT.y ) ) ) * smoothstep( 0.35, 0.8, vT.z ) * ${K.spark ? '1.0' : '0.0'} * worn * smoothstep( 34.0, 14.0, vViewPosition.z ); diffuseColor.rgb *= 1.0 - 0.42 * tread; }      // the lugs of a tyre, broken off where the snow fell in again
        float shoe = 0.0; ${K.spark ? `if ( uTreadR.x > 1e5 && vT.z < - 0.25 && vViewPosition.z < 26.0 ) { float l = vT.y / 0.46 + 0.5 + ( a.g - 0.5 ) * 0.5, li = floor( l ), ly = ( l - li - 0.5 ) * 0.46, st = vT.x / 0.70 + 0.37 * li, sk = floor( st ), sd2 = mod( sk, 2.0 ) * 2.0 - 1.0; vec4 q4 = fract( sin( vec4( 12.99, 39.35, 73.16, 27.17 ) * sk + li * vec4( 78.23, 11.14, 52.24, 94.67 ) ) * 43758.5 );      /* one after the other: left, right, 70 cm apart; no two alike: how the foot was set, how deep, which boot, how much fell in again */
          float go = fract( li * 0.618 + 0.2 ) > 0.5 ? 1.0 : - 1.0, sa = ( ( st - sk - 0.5 ) * 0.70 + ( q4.x - 0.5 ) * 0.14 ) * go, sx = ly - sd2 * go * 0.095 + ( q4.y - 0.5 ) * 0.06, tn = sd2 * 0.13 + ( q4.z - 0.5 ) * 0.5, big = 0.92 + 0.20 * q4.y, deep = mix( 0.62, 1.0, smoothstep( 0.05, 0.60, q4.w ) ), drag = 1.0 + 0.7 * step( 0.72, q4.x ); { float x_ = sx; sx = ( x_ + sa * tn ) / big; sa = ( sa - x_ * tn ) / big; sa = sa > 0.0 ? sa / drag : sa; }
          float sd = - log( exp( - 7.0 * length( vec2( ( sx - 0.010 * sd2 ) / 0.050, ( sa - 0.052 ) / 0.098 ) ) ) + exp( - 7.0 * length( vec2( sx / 0.042, ( sa + 0.078 + 0.016 * q4.z ) / 0.060 ) ) ) ) / 7.0 + 0.04 + ( c.r - 0.5 ) * 0.20 + ( b.g - 0.5 ) * 0.4 * ( 1.2 - deep ); sd += 9.0 * step( 2.2 * ( fwidth( vBp.x ) + fwidth( vBp.z ) ), fwidth( vT.x ) ); float mush = smoothstep( 0.16, 0.0, abs( vT.y ) ) * smoothstep( 0.56, 0.70, a.r * 0.6 + b.b * 0.4 ), nearS = smoothstep( 26.0, 14.0, vViewPosition.z ) * smoothstep( - 0.25, - 0.6, vT.z ); shoe = nearS * deep * ( 1.0 - 0.85 * mush ); float lip = shoe * smoothstep( 0.95, 1.15, sd ) * smoothstep( 1.6, 1.2, sd ); shoe *= 1.0 - smoothstep( 0.86 - 0.35 * ( 1.0 - deep ), 1.06, sd ); shoe *= 1.0 - 0.16 * step( 0.5, q4.z ) * smoothstep( 0.2, 0.6, abs( fract( sa * 38.0 ) - 0.5 ) * 2.0 ); shoe = max( shoe, nearS * mush * smoothstep( 0.40, 0.66, c.g * 0.6 + b.r * 0.4 ) * 0.7 ); diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.60, 0.63, 0.68 ), shoe ); shoe -= 0.2 * lip; }
          { float deep = smoothstep( 0.002, 0.036, tDig ); diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.63, 0.655, 0.69 ), deep ) * ( 1.0 + clamp( dot( tSl, vec2( 0.45, 0.32 ) ), - 0.30, 0.16 ) ); }      /* the bottom of a print sees less of the sky, one wall of it more than the other: the colour stays that of the snow */`      /* and where most of them went, only trampled snow */ : ''}
        ${K.spark ? 'dirt = max( dirt, 0.10 * smoothstep( 0.004, 0.03, tDig ) );' : ''} bH = tread * 0.009 - shoe * 0.030 + ( ( b.r - 0.5 ) * 0.020 + ( c.r - 0.5 ) * 0.010 + ( d.r - 0.5 ) * 0.0035 * near + rip * ${K.spark ? '0.0022' : '0.0050'} * near * ( 1.0 - dirt ) ) * ${K.grain.toFixed(2)} * ( 0.45 + 0.8 * dirt + 0.4 * bThin ); ${K.spark ? `
        float sp = step( 0.985, texture2D( uPropNoise, floor( vBp.xz * 260.0 ) / 128.0 + 0.004 ).b ) * smoothstep( 9.0, 2.5, vViewPosition.z ) * ( 1.0 - dirt ); diffuseColor.rgb += sp * 0.22;` : ''} }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( roughness, 0.40, bThin * ' + (kind === 'snow' ? '0.8' : '0.15') + ' );')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float dt = dot( sx, r1 ); vec3 gr = sign( dt ) * ( dFdx( bH ) * r1 + dFdy( bH ) * r2 );
        normal = normalize( max( abs( dt ), 1e-6 ) * normal - gr * min( 1.0, 0.8 * max( abs( dt ), 1e-6 ) / max( length( gr ), 1e-9 ) ) ); ${K.spark ? 'normal = normalize( normal + ( viewMatrix * vec4( clamp( tSl, - 0.9, 0.9 ).x, 0.0, clamp( tSl, - 0.9, 0.9 ).y, 0.0 ) ).xyz * 0.8 );' : ''} }`);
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
  const soft = kind === 'snow' ? (h) => (h > 0 ? h * h / (h + 0.012) : h) : (h) => h;      // it runs out thin at its edge instead of ending in a step
  const D = new Float32Array(nx * nz), TT = new Float32Array(nx * nz * 3), Q = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const r = depth(x0 + i * step, z0 + j * step), k = j * nx + i; if (typeof r === 'number') H[k] = soft(r); else { H[k] = r[4] ? r[0] : soft(r[0]); D[k] = r[1]; if (r[4]) { TT[k * 3] = r[2]; TT[k * 3 + 1] = r[3]; TT[k * 3 + 2] = r[4]; } } }
  const hAt = (i, j) => Math.max(0, H[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))]), cav = (i, j) => { const h = hAt(i, j); let s = 0; for (const r of [1, 3]) s += (h - (hAt(i - r, j) + hAt(i + r, j) + hAt(i, j - r) + hAt(i, j + r)) / 4) * (r === 1 ? 6 : 3.2); return Math.max(-0.5, Math.min(0.22, s * (kind === 'snow' ? 1 : 2.7))); };      // hollows are duller than crests, also under a grey sky
  const least = KIND[kind].film ? -0.019 : -0.030, lies = (i, j) => H[j * nx + i] > least, v = (i, j) => { const k = j * nx + i; if (at[k] < 0) { const x = x0 + i * step, z = z0 + j * step, h = H[k]; at[k] = P.length / 3; P.push(x, floorAt(w, x, z) + Math.max(0.010, h + 0.006), z); B.push(h, D[k], cav(i, j)); Q.push(TT[k * 3], TT[k * 3 + 1], TT[k * 3 + 2]); } return at[k]; };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { if (!(lies(i, j) || lies(i + 1, j) || lies(i, j + 1) || lies(i + 1, j + 1))) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1), q = Math.abs(H[j * nx + i] - H[(j + 1) * nx + i + 1]) < Math.abs(H[j * nx + i + 1] - H[(j + 1) * nx + i]); if (q) I.push(a, c, d, a, d, b); else I.push(a, c, b, b, c, d); }
  if (!I.length) return null; (w.blankets ||= []).push({ x0, z0, x1, z1, step, nx, nz, H, snow: kind === 'snow' }); return mesh(w, kind, P, B, I, null, Q);
}
/** Thickness at (x, z), 0 where nothing lies (World.mound). */
export function blanketH(L, x, z) { for (const b of L) { if (x < b.x0 || x >= b.x1 || z < b.z0 || z >= b.z1) continue; const u = (x - b.x0) / b.step, v = (z - b.z0) / b.step, i = Math.min(b.nx - 2, Math.floor(u)), j = Math.min(b.nz - 2, Math.floor(v)), f = u - i, g = v - j, k = j * b.nx + i, h = (b.H[k] * (1 - f) + b.H[k + 1] * f) * (1 - g) + (b.H[k + b.nx] * (1 - f) + b.H[k + b.nx + 1] * f) * g; if (h > 0.012) return h; } return 0; }

/** What lies on things of any shape (barriers, rows of bags, loads): it follows the top it lies on, a little inside its outline, its rim rolled and uneven. Nothing can hang over or stand clear.
 *  items: of world.props · h: how thick, or (model) → thickness · drop: how far below its top it still collects (a car: roof, bonnet and boot) · high: nothing stays on what stands higher (pipes) */
export function crown(w, kind, items, { h = 0.09, cell = 0.075, drop = 0.16, high = 9 } = {}) {
  if (!w.props?.on || !items.length) return; const P = [], B = [], I = [], v = new THREE.Vector3(), nz = (x, z, s, k) => { const X = x / s, Z = z / s, i = Math.floor(X), j = Math.floor(Z), f = X - i, g = Z - j, u = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g), q = (a, b) => w.hash(a + 31, b - 17, k); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - t) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * t; };
  for (const it of items) {
    const g = it.q.lods[Math.min(1, it.q.lods.length - 1)], A = g.attributes.position, X = g.index, e = it.m.elements, l = Math.hypot(e[0], e[2]) || 1, c = e[0] / l, s = e[2] / l, V = new Float32Array(A.count * 3); let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9;
    for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i).applyMatrix4(it.m); const dx = v.x - e[12], dz = v.z - e[14], a = dx * c + dz * s, b = dz * c - dx * s; V[i * 3] = a; V[i * 3 + 1] = v.y; V[i * 3 + 2] = b; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const nx = Math.min(70, Math.ceil((a1 - a0) / cell)) + 1, nb = Math.min(70, Math.ceil((b1 - b0) / cell)) + 1, da = (a1 - a0) / (nx - 1), db = (b1 - b0) / (nb - 1); let T = new Float32Array(nx * nb).fill(-99), top = -99; const n = X ? X.count : A.count;
    for (let t = 0; t < n; t += 3) { const [i, j, k] = [0, 1, 2].map((q) => (X ? X.getX(t + q) : t + q) * 3), ax = V[i], az = V[i + 2], bx = V[j], bz = V[j + 2], cx = V[k], cz = V[k + 2], D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(D) < 1e-7) continue;
      const ux = bx - ax, uy = V[j + 1] - V[i + 1], uz = bz - az, wx = cx - ax, wy = V[k + 1] - V[i + 1], wz = cz - az, n0 = uy * wz - uz * wy, n1 = uz * wx - ux * wz, n2 = ux * wy - uy * wx; if (Math.abs(n1) < (kind === 'ash' && drop !== 0.16 && /^(car|pickup|van)/.test(it.model) ? 0.86 : 0.55) * Math.hypot(n0, n1, n2)) continue;
      const p0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - a0) / da)), p1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - a0) / da)), r0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - b0) / db)), r1 = Math.min(nb - 1, Math.floor((Math.max(az, bz, cz) - b0) / db));
      for (let r = r0; r <= r1; r++) for (let p = p0; p <= p1; p++) { const x = a0 + p * da, z = b0 + r * db, L = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D, M = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D; if (L < -0.01 || M < -0.01 || L + M > 1.01) continue; const y = L * V[i + 1] + M * V[j + 1] + (1 - L - M) * V[k + 1]; if (y > e[13] + high) continue; if (y > T[r * nx + p]) T[r * nx + p] = y; if (y > top) top = y; } }
    if (top < w.traces.ground(e[12], e[14]) + 0.25) continue; const on = new Uint8Array(nx * nb); for (let k = 0; k < on.length; k++) on[k] = T[k] > top - (typeof drop === 'function' ? drop(it.model) : drop) ? 1 : 0;
    if (kind === 'snow' && /^pallet/.test(it.model)) { if (items.some((o) => o !== it && /^pallet/.test(o.model) && o.m.elements[13] > e[13] + 0.05 && Math.hypot(o.m.elements[12] - e[12], o.m.elements[14] - e[14]) < 0.4)) continue; on.fill(1); T.fill(top); }
    const near = (p, r) => { let k = 0, m = 0; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const q = p + i, o = r + j; if (q >= 0 && o >= 0 && q < nx && o < nb && on[o * nx + q]) { k++; m += T[o * nx + q]; } } return [k, m]; };
    for (let q = 0; q < 2; q++) { const add = []; for (let r = 0; r < nb; r++) for (let p = 0; p < nx; p++) if (!on[r * nx + p]) { const [k, m] = near(p, r); if (k > 2) add.push([r * nx + p, m / k]); } for (const [k, y] of add) { on[k] = 1; T[k] = y; } }      // the joints between two bags
    if (kind === 'snow' && /^(genset|tarpheap)/.test(it.model)) {      // only where there is room for it to lie: no shreds on pipes and folds
      const R0 = Math.round(0.13 / Math.min(da, db)), core = new Uint8Array(nx * nb), keep = new Uint8Array(nx * nb), sq = (f) => { for (let r = 0; r < nb; r++) for (let p = 0; p < nx; p++) f(p, r); }, disc = []; for (let j = -R0; j <= R0; j++) for (let i = -R0; i <= R0; i++) if (i * i + j * j <= R0 * R0 + 1) disc.push([i, j]);
      sq((p, r) => { const y = T[r * nx + p]; if (on[r * nx + p] && disc.every(([i, j]) => { const a = p + i, b = r + j; return a >= 0 && b >= 0 && a < nx && b < nb && on[b * nx + a] && Math.abs(T[b * nx + a] - y) < 0.12; })) core[r * nx + p] = 1; }); sq((p, r) => { if (core[r * nx + p]) for (const [i, j] of disc) keep[(r + j) * nx + p + i] = 1; }); for (let k = 0; k < on.length; k++) on[k] &= keep[k];
      for (let q = 0; q < 5; q++) { const U = T.slice(); sq((p, r) => { if (on[r * nx + p]) { const [k, m] = near(p, r); if (k) U[r * nx + p] = Math.max(T[r * nx + p], m / k); } }); T = U; } }
    const E = new Float32Array(nx * nb), at = (p, r) => (p < 0 || r < 0 || p >= nx || r >= nb ? 0 : E[r * nx + p]); for (let k = 0; k < E.length; k++) E[k] = on[k] ? 99 : 0; const st = Math.min(da, db), dg = st * 1.414;
    for (let r = 0; r < nb; r++) for (let p = 0; p < nx; p++) { const k = r * nx + p; if (E[k]) E[k] = Math.min(E[k], at(p - 1, r) + st, at(p, r - 1) + st, at(p - 1, r - 1) + dg, at(p + 1, r - 1) + dg); } for (let r = nb - 1; r >= 0; r--) for (let p = nx - 1; p >= 0; p--) { const k = r * nx + p; if (E[k]) E[k] = Math.min(E[k], at(p + 1, r) + st, at(p, r + 1) + st, at(p + 1, r + 1) + dg, at(p - 1, r + 1) + dg); }
    for (let q = 0; q < 2; q++) { const U = T.slice(); for (let r = 0; r < nb; r++) for (let p = 0; p < nx; p++) if (on[r * nx + p]) { const [k, m] = near(p, r); if (k) U[r * nx + p] = Math.max(T[r * nx + p] - 0.012, T[r * nx + p] * 0.4 + m / k * 0.6); } T = U; }
    const H = typeof h === 'function' ? h(it.model) : h, id = new Int32Array(nx * nb).fill(-1), V2 = (p, r) => { const k = r * nx + p; if (id[k] < 0) { const a = a0 + p * da, b = b0 + r * db, x = e[12] + a * c - b * s, z = e[14] + a * s + b * c, d = Math.max(0, E[k] - st), wear = Math.max(0, d + (nz(x, z, 0.34, 5) - 0.62) * 0.10), t = Math.min(1, wear / Math.max(0.03, H * 1.25)), q = H * (0.55 + 0.75 * nz(x, z, 0.7, 6)) * Math.sqrt(1 - (1 - t) * (1 - t)); id[k] = P.length / 3; P.push(x, T[k] + (q > 0.002 ? q : -0.02), z); B.push(q > 0.002 ? 0.05 + q : 0.012, 0, -0.22 * (1 - t)); } return id[k]; };
    for (let r = 0; r < nb - 1; r++) for (let p = 0; p < nx - 1; p++) { const f = [on[r * nx + p], on[r * nx + p + 1], on[(r + 1) * nx + p], on[(r + 1) * nx + p + 1]], m = f[0] + f[1] + f[2] + f[3]; if (m < 3) continue; const Q = [[p, r], [p, r + 1], [p + 1, r], [p + 1, r + 1]].map(([i, j], n) => ([f[0], f[2], f[1], f[3]][n] ? V2(i, j) : -1)); if (m === 4) I.push(Q[0], Q[1], Q[2], Q[2], Q[1], Q[3]); else if (Q[0] < 0) I.push(Q[2], Q[1], Q[3]); else if (Q[3] < 0) I.push(Q[0], Q[1], Q[2]); else if (Q[1] < 0) I.push(Q[0], Q[3], Q[2]); else I.push(Q[0], Q[1], Q[3]); }
  }
  if (I.length) mesh(w, kind, P, B, I);
}

/** Pads on things that look up: [x0, z0, x1, z1, height of the thing, thickness, dirt]. Rolled edges, a lumpy top, worn away at places. */
export function caps(w, kind, list) {
  if (!w.props?.on || !list.length) return; const P = [], B = [], I = [], N = (x, z) => (w.hash(Math.round(x * 3), Math.round(z * 3), 7) - 0.5), sm = (x, z) => { const X = x * 1.4, Z = z * 1.4, i = Math.floor(X), j = Math.floor(Z), f = X - i, g = Z - j, h = (a, b) => w.hash(a, b, 3), u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  for (const [x0, z0, x1, z1, y, h, dirt = 0] of list) {
    const L = x1 - x0, W = z1 - z0, s = Math.min(0.22, Math.max(0.05, Math.min(L, W) / 3)), r = Math.min(h * (kind === 'snow' ? 2.2 : 1.1), Math.min(L, W) * 0.48), n0 = P.length / 3;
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
