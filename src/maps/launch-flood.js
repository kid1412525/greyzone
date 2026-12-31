// ============================================================
// GREYZONE — 天ノ岬射場: the floodlights of the launch mound. Five stands of lamps at the edge of the top throw white light on rocket,
// tower and launcher after dark. They are worked out in the materials of those pieces themselves (no lamps of the renderer, nothing for the rest of the map);
// tower and vehicle stand in each other's light. By day `emissive` is black and the sum is skipped.
// ============================================================
import * as THREE from 'three';
import { registerSurface } from '../surfaces.js';
import { weatherSurface } from '../surface-fx.js';

const Y = 5;      // top of the mound
/** x, z of the stands, power, height the beam is aimed at. */
export const FLOODS = [[27, -36, 1.0, 40], [35, 7, 1.25, 38], [75, 7.4, 1.0, 34], [81.4, -20, 0.9, 40], [66, -51.4, 1.15, 36]];
const AIM = [54, -20];
const vec = (a) => `vec3( ${a.map((v) => v.toFixed(2)).join(', ')} )`;

const HEAD = `
float lnBox( vec3 p, vec3 d, vec3 a, vec3 b ) { vec3 q = 1.0 / d, s = ( a - p ) * q, t = ( b - p ) * q, l = min( s, t ), h = max( s, t ); return step( max( max( l.x, l.y ), max( l.z, 0.02 ) ), min( min( h.x, h.y ), min( h.z, 0.98 ) ) ); }
vec3 lnFlood( vec3 P, vec3 N ) {
  vec3 S = vec3( 0.0 );
${FLOODS.map(([x, z, p, y]) => { const o = [x, Y + 2.2, z], v = [AIM[0] - x, y - o[1], AIM[1] - z], l = Math.hypot(...v); return `  { vec3 d = ${vec(o)} - P; float q = dot( d, d ), n = dot( N, d ) / sqrt( q );
    if ( n > 0.0 ) { float c = max( 0.0, - dot( d, ${vec(v.map((k) => k / l))} ) / sqrt( q ) ), b = ${(p * 620).toFixed(1)} * n * ( 0.12 + 0.88 * smoothstep( 0.42, 0.97, c ) ) / ( q + 260.0 );
      if ( b > 0.02 ) { #ifndef LN_TOWER
        b *= 1.0 - 0.55 * lnBox( P, d, vec3( 50.2, 11.0, -13.8 ), vec3( 57.8, 59.0, -7.2 ) );
        #endif
        #ifndef LN_ROCKET
        b *= 1.0 - 0.92 * lnBox( P, d, vec3( 51.7, 12.0, -26.3 ), vec3( 56.3, 58.0, -21.7 ) );
        #endif
        S += b * vec3( 1.0, 0.95, 0.86 ); } } }`; }).join('\n').replace(/\{ #ifndef/g, '{\n#ifndef')}
  return S + vec3( 0.030, 0.032, 0.036 ) * ( 0.7 - 0.3 * N.y );
}
`;
/** Let a material take the floodlights. part: 'TOWER' or 'ROCKET' = does not stand in its own light. */
export function floodLit(m, part = '') {
  m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = 1; const old = m.onBeforeCompile, key = m.customProgramCacheKey?.() || '';
  m.onBeforeCompile = function (sh, r) {
    old?.call(this, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLnP;').replace('#include <project_vertex>', '#include <project_vertex>\nvLnP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `${part ? `#define LN_${part}\n` : ''}#include <common>\nvarying vec3 vLnP;\n${HEAD}`)
      .replace('#include <emissivemap_fragment>', 'if ( emissive.r > 0.001 ) totalEmissiveRadiance = emissive * diffuseColor.rgb * lnFlood( vLnP, inverseTransformDirection( normal, viewMatrix ) ); else totalEmissiveRadiance = vec3( 0.0 );');
  };
  m.customProgramCacheKey = () => key + '-lnflood' + part; return m;
}

let SET = null;
/** Steel of tower and launcher: the kit's materials once more, lit by the floods. Listed in every new world. */
export function floodMats(w, K) {
  if (!SET) {
    const mk = (s, set, opts, kind, part) => { const m = new THREE.MeshStandardMaterial({ map: s.map, vertexColors: true, roughness: s.roughness, metalness: s.metalness, side: s.side }); if (set) registerSurface(m, set, opts); weatherSurface(m, kind); return floodLit(m, part); };
    SET = {
      ln_steel: mk(K.M.solid, null, null, 'prim', 'TOWER'), ln_hull: mk(K.M.hull, 'steel_paint', { tint: 1.5, metal: 0.25 }, 'sheet'), ln_deck: mk(K.M.deck, 'steel_paint', { tint: 1.35, metal: 0.25 }, 'paint', 'TOWER'), ln_corr: mk(K.M.corr, 'container', { tint: 1.0, metal: 0.2 }, 'siding', 'TOWER'),
    };
  }
  Object.assign(w.M, SET); list(w, ...Object.values(SET));
}
export function list(w, ...mats) { w.nightMats ||= []; for (const m of mats) if (!w.nightMats.includes(m)) w.nightMats.push(m); }

/** Round and slanted steel drawn between now and the return of f goes into the flood-lit mesh. */
export function lit(K, f) {
  const old = [K.p, K.n, K.c, K.rf['solid#t'], K.rf['solid#']], F = (k) => (K.rf[k] ||= { p: [], n: [], c: [] }), a = F('ln_steel#');
  K.p = a.p; K.n = a.n; K.c = a.c; K.rf['solid#t'] = F('ln_steel#t'); K.rf['solid#'] = a; f();
  [K.p, K.n, K.c] = old; for (const [k, v] of [['solid#t', old[3]], ['solid#', old[4]]]) if (v) K.rf[k] = v; else delete K.rf[k];
}

let BEAM = null;
/** The stands: a frame of six lamps each on a concrete foot, and the shaft of light over it in the damp air. */
export function floodStands(w, K, T) {
  const NC = { collide: false };
  for (const [x, z, p, ty] of FLOODS) {
    const d = [AIM[0] - x, ty - Y - 2.2, AIM[1] - z], h = Math.hypot(d[0], d[2]), l = Math.hypot(...d), f = [d[0] / h, d[2] / h], r = [-f[1], f[0]], u = d.map((v) => v / l), up = [-u[0] * u[1] / Math.hypot(u[0], u[2]), Math.hypot(u[0], u[2]), -u[2] * u[1] / Math.hypot(u[0], u[2])];
    const P = (a, b, c) => [x + r[0] * a + up[0] * b + u[0] * c, Y + 2.0 + up[1] * b + u[1] * c, z + r[1] * a + up[2] * b + u[2] * c];
    w.C(x, Y - 0.1, z, 2.6, 0.4, 1.6, 'concrete'); w._free = true;
    for (const s of [-1.15, 1.15]) { const e = [x + r[0] * s, z + r[1] * s]; K.bar([e[0] + f[0] * 0.45, Y + 0.3, e[1] + f[1] * 0.45], [e[0], Y + 2.0, e[1]], 0.09, '#5c625e'); K.bar([e[0] - f[0] * 0.6, Y + 0.3, e[1] - f[1] * 0.6], [e[0], Y + 2.0, e[1]], 0.09, '#5c625e'); }
    for (const b of [-0.52, 0.52]) K.bar(P(-1.25, b, -0.12), P(1.25, b, -0.12), 0.08, '#5c625e');
    for (const a of [-0.8, 0, 0.8]) for (const b of [-0.42, 0.42]) {      // round heads: a finned back, a bezel, the glass
      K.rod(P(a, b, -0.30), P(a, b, 0.0), 0.16, 0.33, '#8b908a', { seg: 16 }); K.rod(P(a, b, 0.0), P(a, b, 0.10), 0.35, 0.35, '#a7aba4', { seg: 16 });
      if (w.props.on) K.rod(P(a, b, 0.09), P(a, b, 0.112), 0.29, 0.29, '#ffffff', { seg: 16, mat: 'tlampN#t' });
    }
    w._free = false; w.B(x - 1.1, Y + 0.3, z - 1.1, x + 1.1, Y + 2.9, z + 1.1, 'metal', { visible: false, noNav: false });
    T.L.halo(...P(0, 0, 0.5), 5.2, '#f4f1e6', 1.5 * p); T.L.spot(x + f[0] * 1.6, Y + 2.0, z + f[1] * 1.6, 7, 15, false, true);
    if (w.props.on) {      // the shaft: an open cone, brightest at the lamps and along its middle
      BEAM ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, uniforms: { k: { value: 0.075 } }, vertexShader: 'varying vec3 n, v; varying float t; void main() { t = uv.y; n = normalMatrix * normal; vec4 q = modelViewMatrix * vec4( position, 1.0 ); v = q.xyz; gl_Position = projectionMatrix * q; }', fragmentShader: 'varying vec3 n, v; varying float t; uniform float k; void main() { float e = abs( dot( normalize( n ), normalize( v ) ) ); gl_FragColor = vec4( vec3( 1.0, 0.97, 0.9 ) * k * e * e * pow( 1.0 - t, 1.6 ) * smoothstep( 1.0, 5.0, - v.z ), 1.0 ); }' });
      const L = 34, g = new THREE.CylinderGeometry(6.2, 0.9, L, 28, 1, true); g.translate(0, L / 2, 0); const m = new THREE.Mesh(g, BEAM); m.position.set(...P(0, 0, 0.2)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...u)); m.visible = false; m.renderOrder = 4; m.name = 'beam'; m.userData.noLV = true; w.objects.add(m); (w.nightGlows ||= []).push(m);
    }
  }
}
