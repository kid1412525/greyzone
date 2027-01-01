// ============================================================
// GREYZONE — 天ノ岬射場: the long shadows on the ground.
//
// The shadow map of the sun reaches some forty metres round the player; a tower of sixty metres under a low sun throws its shadow three times as far.
// One sheet over the ground darkens what is under it: by day where the great masses of the site stand between the ground and the sun (outside the shadow map
// only: inside it the real thing is drawn), after dark where launcher, its posts and the tower stand in the light of the yard masts.
// It multiplies the finished picture of the ground, so asphalt, concrete, grass and stains all take it alike. Nothing in 画質「低」.
// ============================================================
import * as THREE from 'three';
import { FLOODS } from './launch-flood.js';
import { topH, shoreX, PAD_Y } from './launch-ground.js';

/** x, z and height of the lamps that light the top of the mound (launch-pad.js hangs them there). */
export const YARD = [[27, -50.5, 16.5], [30, -8, 16.5], [31.6, 5, 15.5], [76.4, 5, 15.5], [76.4, -49, 15.5]];
// x0, y0, z0, x1, y1, z1, how much of the light it stops
const MASS = [
  [40, 7.8, -38, 68, 11, -6, 1], [51.8, 12.4, -26.2, 56.2, 56, -21.8, 1], [47.6, 12, -25.2, 60.4, 31, -22.8, 0.8], [50.4, 11, -13.6, 57.6, 59, -7.4, 0.62],
  [-104, 0, -46, -60, 33, 2, 1], [-96, 0, 56, -52, 10.3, 84, 1], [1, 31, -79, 11, 40, -69, 1], [79, 3, -87, 89, 16, -77, 1], [86.5, 3, 45.5, 95.5, 13.5, 54.5, 1],
  [28.2, 5, 4.2, 29.8, 62, 5.8, 0.4], [78.2, 5, 4.2, 79.8, 62, 5.8, 0.4], [78.2, 5, -49.8, 79.8, 62, -48.2, 0.4],
];
const NEAR = [[40, 7.8, -38, 68, 11, -6], ...[43, 65].flatMap((x) => [-35, -22, -9].map((z) => [x - 1.25, 5, z - 1.35, x + 1.25, 7.9, z + 1.35])), [51.8, 12.4, -26.2, 56.2, 56, -21.8], [50.4, 11, -13.6, 57.6, 59, -7.4], [37.8, 5, -20, 39.9, 9.5, -11.5], [74.0, 5, -5.2, 75.0, 6.0, -2.8]];
const v3 = (x, y, z) => `vec3( ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)} )`;

let MAT = null;
function material() {
  return MAT ||= new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, toneMapped: false,
    uniforms: { uSun: { value: new THREE.Vector3(0, 1, 0) }, uMap: { value: new THREE.Matrix4() }, uFog: { value: 0 }, uDay: { value: 1 }, uK: { value: 0 }, uAdd: { value: 0.0022 }, uDark: { value: new THREE.Color(0.34, 0.42, 0.56) } },
    vertexShader: 'varying vec3 P; varying float D; void main() { P = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vec4 q = viewMatrix * vec4( P, 1.0 ); D = - q.z; gl_Position = projectionMatrix * q; }',
    fragmentShader: `varying vec3 P; varying float D; uniform vec3 uSun, uDark; uniform mat4 uMap; uniform float uFog, uDay, uK, uAdd;
      float h2( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x * 7.13 ); }
      float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
      /* length of the way through a box, softened: a soft edge that widens with the distance from what throws the shadow */
      float box( vec3 p, vec3 d, vec3 a, vec3 b, float w ) { vec3 q = 1.0 / d, s = ( a - p ) * q, t = ( b - p ) * q, l = min( s, t ), h = max( s, t ); float n = max( max( l.x, l.y ), l.z ), f = min( min( h.x, h.y ), h.z ), e = w * ( 0.12 + max( n, 0.0 ) * 0.012 ); return smoothstep( - e, e, f - max( n, 0.0 ) ) * step( 0.0, f ); }
      float box1( vec3 p, vec3 d, vec3 a, vec3 b ) { vec3 q = 1.0 / d, s = ( a - p ) * q, t = ( b - p ) * q, l = min( s, t ), h = max( s, t ); float n = max( max( l.x, l.y ), max( l.z, 0.0 ) ), f = min( min( h.x, h.y ), min( h.z, 0.98 ) ); return smoothstep( 0.0, 0.02, f - n ); }
      void main() {
        float v = 1.0, gain = 0.0; vec3 dark = uDark;
        if ( uDay > 0.5 ) {
          vec3 m = ( uMap * vec4( P, 1.0 ) ).xyz; vec2 e = min( m.xy, 1.0 - m.xy ); float far = 1.0 - smoothstep( 0.0, 0.07, min( e.x, e.y ) );
          if ( far > 0.0 ) { vec3 d = normalize( uSun );
${MASS.map((b) => `            v *= 1.0 - ${b[6].toFixed(2)} * box( P, d, ${v3(b[0], b[1], b[2])}, ${v3(b[3], b[4], b[5])}, 1.0 );`).join('\n')}
            v = mix( 1.0, v, far ); }
        } else {
          float s = 0.0, n = 0.0; vec3 p = P + vec3( 0.0, 0.05, 0.0 );
          ${YARD.map(([x, z, h]) => `{ vec3 d = ${v3(x, PAD_Y + h, z)} - p; float w = 1.0 / ( dot( d, d ) + 40.0 ); w *= w; float o = 1.0; if ( dot( d, d ) < 4900.0 ) { ${NEAR.map((b) => `o *= 1.0 - box1( p, d, ${v3(...b.slice(0, 3))}, ${v3(...b.slice(3))} );`).join(' ')} } s += w * o; n += w; float cs = d.y / sqrt( dot( d, d ) ); float rg = smoothstep( 0.56, 0.68, cs ); gain += o * ( 0.05 * cs * cs + rg * ( 0.34 + 0.9 * smoothstep( 0.66, 1.0, cs ) ) + 0.10 * smoothstep( 0.55, 0.64, cs ) * ( 1.0 - smoothstep( 0.66, 0.76, cs ) ) ) * 470.0 / ( dot( d, d ) + 150.0 ) * smoothstep( 4900.0, 1200.0, dot( d, d ) ); }`).join('\n          ')}
          ${FLOODS.map(([x, z]) => { const f = [54 - x, -20 - z], l = Math.hypot(...f), a = x + f[0] / l * 1.4, b = z + f[1] / l * 1.4; return `{ vec3 d = ${v3(a, PAD_Y + 2.4, b)} - p; float q = dot( d.xz, d.xz ), c = - dot( d.xz, vec2( ${(f[0] / l).toFixed(3)}, ${(f[1] / l).toFixed(3)} ) ) / ( sqrt( q ) + 0.4 ); if ( q < 900.0 && c > - 0.2 ) { float o = 1.0; ${NEAR.map((b) => `o *= 1.0 - box1( p, d, ${v3(...b.slice(0, 3))}, ${v3(...b.slice(3))} );`).join(' ')} gain += o * 2.4 * smoothstep( - 0.2, 0.9, c ) / ( 1.0 + q * 0.018 ) * ( 1.0 - q / 900.0 ); } }`; }).join('\n          ')}
          v = n > 0.0 ? s / n : 1.0; v = mix( mix( 1.0, v, 0.35 ), v, smoothstep( 4.2, 4.9, P.y ) );      /* only the top of the mound lives from the masts: slopes and trench keep the light they have */
        }
        float fog = ( 1.0 - exp( - uFog * uFog * D * D ) );
        if ( uDay > 0.5 ) { gl_FragColor = vec4( mix( vec3( 1.0 ), dark, ( 1.0 - v ) * uK * ( 1.0 - fog ) ), 0.0 ); return; }
        /* after dark the ground under the moon is all but black: the lamps add light of their own on the drawn ground (rgb) and lift what is there (alpha) */
        gain = 1.22 * gain / ( 1.0 + gain * 0.62 );
        float k = uK * ( 1.0 - fog ), m = 0.62 + 0.38 * vn( P.xz * 0.55 ) + 0.26 * ( vn( P.xz * 3.1 ) - 0.5 ) + 0.16 * ( vn( P.xz * 17.0 ) - 0.5 );
        gl_FragColor = vec4( vec3( 1.10, 0.92, 0.66 ) * gain * m * uAdd * k, mix( 1.0, 0.14, ( 1.0 - v ) * k ) * ( 1.0 + gain * 0.4 * k ) );
      }`,
  });
}

/** The sheet itself: the drawn ground once more, two metres a cell round the mound, eight elsewhere. */
export function groundShade(w) {
  if (!w.props.on) return; const p = [], E = 124;
  const cell = (x, z, s) => { if (x + s / 2 > shoreX(z + s / 2)) return; const c = [x + s / 2, z + s / 2], q = [[x, z], [x, z + s], [x + s, z], [x + s, z + s]].map(([a, b]) => [a, topH(a + Math.sign(c[0] - a) * 1e-3, b + Math.sign(c[1] - b) * 1e-3) + (x >= -62 && x < 24 && z >= -32 && z < -12 ? 0.045 : 0.012), b]); p.push(...q[0], ...q[1], ...q[2], ...q[2], ...q[1], ...q[3]); };
  const fine = (x, z) => x >= -20 && x < 100 && z >= -100 && z < 28; for (let z = -E; z < E; z += 8) for (let x = -E; x < E; x += 8) if (fine(x, z) || z < -80) { for (let j = 0; j < 8; j += 2) for (let i = 0; i < 8; i += 2) cell(x + i, z + j, 2); } else cell(x, z, 8);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.Mesh(g, material()); m.renderOrder = 3; m.name = 'ground shade'; m.userData.noLV = true; m.visible = false; m.castShadow = m.receiveShadow = false; w.objects.add(m); w._shade = m;
}
/** Per frame: which light is on. */
export function shadeUpdate(g) {
  const w = g.world, m = w?._shade; if (!m) return; const o = g.weather?.opts || {}, u = m.material.uniforms, clear = o.weather === 'clear', night = o.time === 'night', q = g.quality?.pbr !== false;
  m.visible = q && (night || clear); if (!m.visible) return; u.uDay.value = night ? 0 : 1; u.uFog.value = g.scene.fog?.density || 0; u.uSun.value.copy(w.sunDir); if (w.sun?.shadow) u.uMap.value.copy(w.sun.shadow.matrix);
  m.material.blendSrc = night ? THREE.OneFactor : THREE.DstColorFactor; m.material.blendDst = night ? THREE.SrcAlphaFactor : THREE.ZeroFactor;
  u.uK.value = night ? 0.86 * (g.lightVol?.on ?? 0) : 1; if (night) u.uDark.value.setRGB(0.10, 0.12, 0.17); else if (o.time === 'dusk') u.uDark.value.setRGB(0.36, 0.38, 0.50); else u.uDark.value.setRGB(0.24, 0.30, 0.42);
}

/** Lamps the hands and the gun take light from after dark (src/hand-light.js): yard masts, flood stands, street lamps. */
export function handLamps(w) {
  const c = new THREE.Color('#ffe6c4'), L = YARD.map(([x, z, h]) => ({ x: x + (x < 54 ? 1.2 : -1.2), y: PAD_Y + h - 0.6, z, k: 1100, c })); for (const [x, z] of FLOODS) { const l = Math.hypot(54 - x, -20 - z); L.push({ x: x + (54 - x) / l * 1.9, y: PAD_Y + 2.6, z: z + (-20 - z) / l * 1.9, k: 200, c }); }
  for (const l of w.lampSpots || []) if (l[9] && l[1] < PAD_Y + 14) L.push({ x: l[0], y: l[1] - 0.3, z: l[2], k: l[3] * 5, c }); const near = []; let t = 0;
  w.handLamps = () => { const g = w.rt?.game; if (!g?.night) return []; if (!(t-- > 0)) { t = 12; const p = g.camera.position; near.length = 0; for (const l of L) if (Math.hypot(l.x - p.x, l.z - p.z) < 34) { l.now = l.k; near.push(l); } } return near; };
}
