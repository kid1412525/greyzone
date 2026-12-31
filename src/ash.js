// ============================================================
// GREYZONE — ash and eleven years of dust (上を向いた面に積もった灰).
//
// One layer for everything that looks up: floors, roads, roofs, window sills (src/surface-fx.js) and props, vehicles, shelves
// (src/prop-models.js). How much lies on the ground comes from a picture of the whole map, half a metre per texel:
//   R  how much  — thick along walls, kerbs and behind things, thin where people and wheels went (doorways, lanes, aisles)
//   B  indoors: things carry less there, and dust instead of what fell from the sky      A  height of the roof over it
//   G  height of the ground there, so the shader knows a floor from the top of a crate
// Tops of things take an even layer: more under the open sky, more on the upper shelves.
// Snow is the same thing in another colour: { color, dust, base, tops, at(x, z) } (src/maps/facility-dress.js).
// A map asks for it:  world.ash = { color, lanes: [{ pts: [[x, z], …], w, k }], roads: [[x0, z0, x1, z1], …] }
// Off in 画質「低」 and on phones (the shaders that read it are not used there).
// ============================================================
import * as THREE from 'three';
import { terrainH } from './terrain.js';

const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
const open_ = new THREE.DataTexture(new Uint8Array([0, 255, 0, 255]), 1, 1); open_.needsUpdate = true;      // no eaves, nothing near
export const ASH = { uAsh: { value: none }, uAshA: { value: new THREE.Vector4(0, 0, 1, 0) }, uAshC: { value: new THREE.Color() }, uAshI: { value: new THREE.Color() }, uAshT: { value: 0.66 }, uAshS: { value: 0 }, uEave: { value: open_ } };   // uAshS: 1 = snow (thickness one sees, a wet rim) · uEave (25 cm, read r unfiltered): r = height of the eaves / 25.5 (what runs down a wall starts there) · g = metres to the nearest thing that stands on the ground / 2.55 · b = ( height of that ground + 6 ) / 25.5   // origin x, z · 1 / size · strength (0 = off)

/** ashAt → x: covered, y: thin film. Needs uPropNoise; uses the light volume when the shader has it. */
export const ASH_GLSL = `
uniform sampler2D uAsh; uniform vec4 uAshA; uniform vec3 uAshC, uAshI; uniform float uAshT, uAshS; float ashIn = 0.0, ashV = 0.0;      // ashIn: 1 = under a roof
vec3 ashColor() { return mix( uAshC, uAshI, ashIn ); }
vec2 ashAt( vec3 p, float ny, out float grain ) {
  grain = 0.5; if ( uAshA.w <= 0.0 || ny < 0.42 ) return vec2( 0.0 );
  vec4 m = texture2D( uAsh, ( p.xz - uAshA.xy ) * uAshA.z ); float up = p.y - ( m.g * 25.5 - 6.0 ), lvl = 1.0 - smoothstep( 0.16, 0.36, abs( up ) );
  vec3 a = texture2D( uPropNoise, p.xz * 0.17 + p.y * 0.031 ).rgb, b = texture2D( uPropNoise, p.xz * 1.31 + 0.4 ).rgb, c = vec3( 0.5 ); if ( vViewPosition.z < 30.0 ) c = texture2D( uPropNoise, p.xz * 7.3 ).rgb; grain = c.r * 0.6 + b.b * 0.4;
  ashIn = max( m.b * ( 1.0 - step( m.a * 25.5 - 5.9, p.y ) ), step( up, -1.2 ) ); float hi = mix( uAshT, 0.66, ashIn ) + 0.05 * clamp( up, 0.0, 4.0 ); hi *= 1.0 - ( 0.26 + 0.18 * smoothstep( 1.8, 2.8, up ) ) * ashIn; hi = mix( hi, m.r, lvl );
  float sn = 1.0 - 0.62 * uAshS * ( 1.0 - ashIn ), v = hi + ( a.r - 0.5 ) * mix( 0.62, 0.72, ashIn ) + ( ( b.g - 0.5 ) * 0.34 + ( c.g - 0.5 ) * 0.16 ) * sn, s = smoothstep( 0.44, 0.86, ny ) * uAshA.w;
  ashV = v * step( 0.001, s ); return vec2( smoothstep( 0.48, 0.70, v ) * 0.90, clamp( hi * ( 0.62 - 0.18 * ashIn ) + ( a.g - 0.5 ) * 0.6, 0.0, 0.62 ) ) * s;
}
`;

const CELL = 0.5;
/** How high the building over each half metre reaches: whatever is big enough to have a wall. */
function eaves(w) {
  const h = (w.half || 165) + 6, n = Math.ceil(2 * h / CELL), E = new Uint8Array(n * n), c = (v) => Math.max(0, Math.min(n, Math.round((v + h) / CELL)));
  const put = (x0, z0, x1, z1, y) => { const v = Math.max(0, Math.min(255, y * 10)); for (let j = c(z0); j < c(z1); j++) for (let i = c(x0); i < c(x1); i++) if (E[j * n + i] < v) E[j * n + i] = v; };
  for (const b of w.phys.boxes) if (!b.terrain && b.y1 > 2.2 && b.y1 < 25 && b.x1 - b.x0 > 2 && b.z1 - b.z0 > 2 && b.x1 - b.x0 < 200 && b.z1 - b.z0 < 200) put(b.x0, b.z0, b.x1, b.z1, b.y1);
  for (const r of w.rooms || []) put(r.x0, r.z0, r.x1, r.z1, r.y0 + r.h);
  const t = new THREE.DataTexture(nearby(w, h, n, E), n * 2, n * 2); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; ASH.uEave.value = t; ASH.uAshA.value.set(-h, -h, 1 / (n * CELL), 0);
}
/** Next to that: how far it is to the nearest wall, crate, car. Dirt gathers there and less of the sky gets in (NEAR_GLSL: floors in src/surface-fx.js, snow and ash in src/maps/blanket.js). */
function nearby(w, h, n0, E) {
  const s = CELL / 2, n = n0 * 2, N = n * n, D = new Float32Array(N).fill(9), Y = new Float32Array(N), O = new Uint8Array(N * 4), c = (v) => Math.max(0, Math.min(n - 1, Math.floor((v + h) / s)));
  for (let j = 0; j < n; j += 4) for (let i = 0; i < n; i += 4) { const y = terrainH((i + 2) * s - h, (j + 2) * s - h); for (let b = j; b < j + 4 && b < n; b++) for (let a = i; a < i + 4 && a < n; a++) Y[b * n + a] = y; }
  const fill = (x0, z0, x1, z1, f) => { for (let j = c(z0), J = c(z1 - 0.01); j <= J; j++) for (let i = c(x0), I = c(x1 - 0.01); i <= I; i++) f(j * n + i); };
  for (const q of w.slabs || []) if (q[4] < 1.6) fill(q[0], q[1], q[2], q[3], (k) => { if (q[4] > Y[k]) Y[k] = q[4]; });
  for (const r of w.rooms || []) if (r.y0 < 1.6 && r.y0 > -1) fill(r.x0, r.z0, r.x1, r.z1, (k) => { Y[k] = Math.max(Y[k], r.y0 + 0.04); });
  for (const b of w.phys.boxes) if (!b.terrain && b.y1 - b.y0 > 0.25 && b.x1 - b.x0 < 200 && b.z1 - b.z0 < 200) fill(b.x0, b.z0, b.x1, b.z1, (k) => { if (b.y0 < Y[k] + 0.35 && b.y1 > Y[k] + 0.30) D[k] = 0; });
  const g = s * 1.414, at = (i, j) => (i < 0 || j < 0 || i >= n || j >= n ? 9 : D[j * n + i]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (D[k]) D[k] = Math.min(D[k], at(i - 1, j) + s, at(i, j - 1) + s, at(i - 1, j - 1) + g, at(i + 1, j - 1) + g); }
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; if (D[k]) D[k] = Math.min(D[k], at(i + 1, j) + s, at(i, j + 1) + s, at(i + 1, j + 1) + g, at(i - 1, j + 1) + g); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, o = k * 4; O[o] = E[(j >> 1) * n0 + (i >> 1)]; O[o + 1] = Math.min(255, D[k] * 100); O[o + 2] = Math.max(0, Math.min(255, (Y[k] + 6) * 10)); O[o + 3] = 255; }
  return O;
}
/** nearAt( p ) → metres to the nearest thing on this floor (2.55: none, or another storey) */
export const NEAR_GLSL = `
float nearAt( vec3 p ) { vec3 e = texture2D( uEave, ( p.xz - uAshA.xy ) * uAshA.z ).rgb; return mix( 2.55, e.g * 2.55, 1.0 - smoothstep( 0.45, 0.75, abs( p.y - e.b * 25.5 + 6.0 ) ) ); }`;
/** Work out the picture for a finished world (about 0.1 s). */
export function buildAsh(w) {
  ASH.uAshA.value.w = 0; ASH.uAshS.value = 0; if (ASH.uEave.value !== open_) ASH.uEave.value.dispose(); ASH.uEave.value = open_; if (!w.props?.on || w.ownLight || w.mapId === 'space') return; eaves(w); const o = w.ash; if (!o) return;
  const h = (w.half || 165) + 6, n = Math.ceil(2 * h / CELL), N = n * n, D = new Float32Array(N).fill(99), Y = new Float32Array(N), I = new Uint8Array(N), H = new Float32Array(N), W = new Float32Array(N).fill(1);
  const c = (v) => Math.max(0, Math.min(n - 1, Math.floor((v + h) / CELL)));
  for (let j = 0; j < n; j += 2) for (let i = 0; i < n; i += 2) { const y = terrainH((i + 1) * CELL - h, (j + 1) * CELL - h); for (const k of [j * n + i, j * n + i + 1, (j + 1) * n + i, (j + 1) * n + i + 1]) if (k < N) Y[k] = y; }
  const fill = (x0, z0, x1, z1, f) => { for (let j = c(z0); j <= c(z1); j++) for (let i = c(x0); i <= c(x1); i++) f(j * n + i, (i + 0.5) * CELL - h, (j + 0.5) * CELL - h); };
  for (const s of w.slabs || []) if (s[4] < 1.6) fill(s[0], s[1], s[2], s[3], (k) => { if (s[4] > Y[k] - 0.05) Y[k] = Math.max(Y[k], s[4]); });
  for (const r of w.rooms || []) fill(r.x0, r.z0, r.x1, r.z1, (k) => { H[k] = Math.max(H[k], r.y0 + r.h); if (r.y0 > 1.6 || r.y0 < -1) return; I[k] = 1; Y[k] = Math.max(Y[k], r.y0 + 0.04); });
  for (const [x0, z0, x1, z1, top] of o.roofs || []) fill(x0, z0, x1, z1, (k) => { I[k] = 1; H[k] = Math.max(H[k], top); });   // tunnels, carports: no room, but nothing falls in
  for (const b of w.phys.boxes) if (!b.terrain && b.y1 < 1.6 && b.y1 > 0.3 && b.y0 < 0.3 && b.x1 - b.x0 > 3.2 && b.z1 - b.z0 > 3.2 && b.x1 - b.x0 < 200 && b.z1 - b.z0 < 200) fill(b.x0, b.z0, b.x1, b.z1, (k) => { Y[k] = Math.max(Y[k], b.y1); });   // platforms are ground too
  for (const b of w.phys.boxes) if (!b.terrain && b.x1 - b.x0 < 200 && b.z1 - b.z0 < 200) fill(b.x0, b.z0, b.x1, b.z1, (k) => { if (b.y0 < Y[k] + 0.5 && b.y1 > Y[k] + 0.18) D[k] = 0; });
  // distance to the nearest thing, in metres (two sweeps)
  const q = CELL, g = CELL * 1.414, at = (i, j) => (i < 0 || j < 0 || i >= n || j >= n ? 99 : D[j * n + i]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (D[k]) D[k] = Math.min(D[k], at(i - 1, j) + q, at(i, j - 1) + q, at(i - 1, j - 1) + g, at(i + 1, j - 1) + g); }
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; if (D[k]) D[k] = Math.min(D[k], at(i + 1, j) + q, at(i, j + 1) + q, at(i + 1, j + 1) + g, at(i - 1, j + 1) + g); }
  // where feet and wheels went
  const line = (pts, wd, s) => { for (let m = 1; m < pts.length; m++) { const [ax, az] = pts[m - 1], [bx, bz] = pts[m], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, e = wd * 1.6;
    fill(Math.min(ax, bx) - e, Math.min(az, bz) - e, Math.max(ax, bx) + e, Math.max(az, bz) + e, (k, x, z) => { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t) / e; if (d < 1) W[k] = Math.min(W[k], 1 - s * (1 - d * d) * (1 - d * d)); }); } };
  for (const l of o.lanes || []) line(l.pts, l.w, l.k);
  for (const d of w.doorways || []) if (d.y0 < 1.6) { const m = (d.a + d.b) / 2, X = d.axis === 'x', r = 3.2; line(X ? [[m, d.fixed - r], [m, d.fixed + r]] : [[d.fixed - r, m], [d.fixed + r, m]], Math.min(1.4, (d.b - d.a) * 0.6), 0.62); }
  const E = new Float32Array(N);
  for (const [x0, z0, x1, z1] of o.roads || []) { const X = x1 - x0 > z1 - z0, m = X ? (z0 + z1) / 2 : (x0 + x1) / 2, hw = (X ? z1 - z0 : x1 - x0) / 2;
    fill(x0, z0, x1, z1, (k, x, z) => { const a = Math.abs((X ? z : x) - m), u = a / hw; E[k] = 0.50 * Math.exp(-(hw - a) / 0.45) - 0.26 * Math.exp(-(((u - 0.26) / 0.09) ** 2)) - 0.26 * Math.exp(-(((u - 0.66) / 0.09) ** 2)); }); }
  const P = new Uint8Array(N * 4), base = o.base ?? 0.46;
  for (let k = 0; k < N; k++) { const d = D[k], a = ((I[k] ? 0.31 + 0.40 * Math.exp(-d / 0.45) : base + 0.46 * Math.exp(-d / 0.9) + (o.at ? o.at((k % n + 0.5) * CELL - h, (Math.floor(k / n) + 0.5) * CELL - h) : 0)) + E[k]) * W[k]; P[k * 4] = Math.max(0, Math.min(255, a * 255)); P[k * 4 + 1] = Math.max(0, Math.min(255, (Y[k] + 6) * 10)); P[k * 4 + 2] = I[k] * 255; P[k * 4 + 3] = Math.max(0, Math.min(255, (H[k] + 6) * 10)); }
  const t = new THREE.DataTexture(P, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  if (ASH.uAsh.value !== none) ASH.uAsh.value.dispose(); ASH.uAsh.value = t; ASH.uAshA.value.set(-h, -h, 1 / (n * CELL), o.k ?? 1); ASH.uAshT.value = o.tops ?? 0.66; ASH.uAshS.value = o.snow ? 1 : 0; ASH.uAshI.value.setRGB(...(o.dust || o.color || [0.205, 0.195, 0.178])); ASH.uAshC.value.setRGB(...(o.color || [0.205, 0.195, 0.178]));
}
