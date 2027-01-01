// ============================================================
// GREYZONE — 天ノ岬射場: levels of the ground (heights, cuts, slopes) and its look.
//
// One height function for physics, bullets, bots and the drawn ground:
//   BANKS  flat tops with sloping sides (launch mound, powder magazines, antenna hill), mitred like real earthworks
//   CUTS   rooms, passages and the flame trench cut into them; a cut with `lid` has a roof slab whose top continues the ground
//   shore  the east side drops over a revetment into the sea
// Every sheer edge has a retaining wall (boxes) on its high side: terrain alone would lift a body up the cliff.
// All rectangles lie on the 2 m grid of the drawn ground.
// ============================================================
import * as THREE from 'three';
import { createNoise2D } from '../noise.js';
import { clamp } from '../utils.js';
import { registerSurface } from '../surfaces.js';
import { weatherSurface } from '../surface-fx.js';
import { lightVolumeShader } from '../light-volume.js';
import { detail } from './launch-detail.js';

export const LN_HALF = 125;
export const PAD_Y = 5, TRENCH_Y = -3, SEA_Y = -2.0, LID = 0.6;
const R = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
export const inR = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;

export const PAD = R(24, -54, 84, 10);
export const RAMP_W = R(-16, -32, 24, -12);                 // crawlerway up to the mound
export const TRENCH = R(48, -80, 60, -10), TRENCH_RAMP = R(48, -96, 60, -80);
export const STAIR_L = R(48, -58, 52, -46), STAIR_R = R(56, -58, 60, -46);      // from the trench floor up to the rooms beside it
export const LAND_L = R(48, -46, 52, -40), LAND_R = R(56, -46, 60, -40);
export const ROOM_A = R(28, -52, 46, -34), ROOM_B = R(62, -52, 80, -34), ROOM_C = R(28, -32, 46, -20);
export const PASS_W = R(10, -46, 28, -42), PASS_E = R(80, -46, 98, -42), DOOR_A = R(46, -45, 48, -42), DOOR_B = R(60, -45, 62, -42), DOOR_C = R(36, -34, 38, -32);
export const IGLOO_X = [-50, -28, -6];
export const HILL = R(-112, -112, -90, -92);

/** Tops: [rect, height, width of the slope] */
const BANKS = [[PAD, PAD_Y, 12], [HILL, 3, 12], ...IGLOO_X.map((x) => [R(x - 6, -114, x + 6, -98), 4.4, 8])];
/** Level pieces cut out of them: { r, y, lid (top of the roof slab; absent = open to the sky) } */
export const CUTS = [
  ...IGLOO_X.flatMap((x) => [{ r: R(x - 4, -110, x + 4, -98), y: 0, lid: 4.4 }, { r: R(x - 18, -98, x + 18, -84), y: 0 }]),
  { r: PASS_W, y: 0, lid: PAD_Y, from: 24 }, { r: PASS_E, y: 0, lid: PAD_Y, to: 84 },
  { r: ROOM_A, y: 0, lid: PAD_Y }, { r: ROOM_B, y: 0, lid: PAD_Y }, { r: ROOM_C, y: 0, lid: PAD_Y },
  { r: DOOR_A, y: 0, lid: PAD_Y }, { r: DOOR_B, y: 0, lid: PAD_Y }, { r: DOOR_C, y: 0, lid: PAD_Y },
  { r: LAND_L, y: 0 }, { r: LAND_R, y: 0 },
];
/** x of the water's edge along the coast (the quay in the south-east stands straight). */
export const QUAY = R(96, 66, 118, 102);
const nz = createNoise2D(6127), cn = createNoise2D(911);
export const shoreX = (z) => (z > QUAY.z0 && z < QUAY.z1 ? QUAY.x1 : 112 + nz(z * 0.02, 3.3) * 2.2);

function bank(x, z) {
  let h = 0;
  for (const [r, y, s] of BANKS) { const d = Math.max(r.x0 - x, x - r.x1, r.z0 - z, z - r.z1, 0); if (d < s) h = Math.max(h, y * (1 - d / s)); }
  if (x > RAMP_W.x0 && x <= RAMP_W.x1) { const d = Math.max(RAMP_W.z0 - z, z - RAMP_W.z1, 0), t = PAD_Y * (x - RAMP_W.x0) / (RAMP_W.x1 - RAMP_W.x0) - d * 0.42; h = Math.max(h, t); }
  return h;
}
const roll = (x, z) => {      // gentle ground where nothing was levelled: the meadow in the north-west, the dunes behind the beach
  const e = Math.max(Math.abs(x), Math.abs(z)); return e > 126 ? clamp((e - 126) / 40, 0, 1) * (3 + nz(x * 0.02, z * 0.02) * 4) : 0;
};
/** Ground height of this map (registered with terrain.js). */
export function launchHeight(x, z) {
  for (const c of CUTS) if (inR(c.r, x, z)) return c.y;
  if (inR(STAIR_L, x, z) || inR(STAIR_R, x, z)) return TRENCH_Y * (STAIR_L.z1 - z) / (STAIR_L.z1 - STAIR_L.z0);
  if (inR(TRENCH, x, z)) return TRENCH_Y;
  if (inR(TRENCH_RAMP, x, z)) return TRENCH_Y * (z - TRENCH_RAMP.z0) / (TRENCH_RAMP.z1 - TRENCH_RAMP.z0);
  const s = shoreX(z); if (x > s) return inQ(z) || x > s + 7.2 ? -3 : -(x - s) * 0.42;      // the sea bed: a metre of water at most, so that whoever wades in can always wade out again
  return bank(x, z) || (x > 100 ? 0 : roll(x, z));
}
const inQ = (z) => z > QUAY.z0 && z < QUAY.z1;
/** Top of the ground one stands on out of doors (the roof slabs included): what the map and the drawn ground use. */
export function topH(x, z) {
  for (const c of CUTS) if (inR(c.r, x, z)) return c.lid && !(c.from != null && x < c.from) && !(c.to != null && x > c.to) ? c.lid : c.y;
  return launchHeight(x, z);
}

// ------------------------------------------------------------ what lies on the ground
/** Cast concrete aprons (the rest of the paving is asphalt laid by launch-base.js). */
export const HARD = [R(-104, -46, -60, 2), R(-119, 22, -112, 28), R(-60, -46, -48, 2), R(-110, 2, -56, 26), R(-100, 48, -46, 90), R(-68, -98, 12, -84), QUAY, R(-8, 38, 34, 64), R(-46, 40, -8, 64), R(84, 40, 112, 60)];
const slopeOf = (x, z) => { const d = Math.max(PAD.x0 - x, x - PAD.x1, PAD.z0 - z, z - PAD.z1); return d < 12.1; };
export const isHard = (x, z) => slopeOf(x, z) || (x > RAMP_W.x0 - 44 && x < RAMP_W.x1 && z > RAMP_W.z0 && z < RAMP_W.z1) || x > shoreX(z) - 5 || HARD.some((r) => inR(r, x, z)) || inR(TRENCH_RAMP, x, z) || inR(TRENCH, x, z) || CUTS.some((c) => inR(c.r, x, z));

/** Rough mineral ground under a low sun: at a grazing angle the plain model turns it into a mirror. */
export function dull(m, k) { const f = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = function (sh, r) { f?.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('vec3 totalSpecular = reflectedLight.directSpecular', `vec3 totalSpecular = ${k.toFixed(2)} * reflectedLight.directSpecular`); }; m.customProgramCacheKey = function () { return key.call(this) + 'dull' + k; }; return m; }
let MATS = null;
function mats(w) {
  if (!MATS) {
    MATS = {
      hard: new THREE.MeshStandardMaterial({ vertexColors: true, map: w.M.slab.map.clone(), roughness: 0.95 }),
      soil: new THREE.MeshStandardMaterial({ vertexColors: true, map: w.M.ground.map.clone(), roughness: 1 }),
      grit: new THREE.MeshStandardMaterial({ vertexColors: true, map: w.M.asphalt.map.clone(), roughness: 1 }),
    };
    registerSurface(MATS.hard, 'slab', { uvm: 6, rough: 1.75, tint: [4.5, 4.4, 4.2] }); weatherSurface(MATS.hard, 'slab'); detail(MATS.hard, 'hard'); dull(MATS.hard, 0.3);
    registerSurface(MATS.soil, 'ground', { uvm: 8, tint: [1.32, 1.36, 1.40] }); weatherSurface(MATS.soil, 'ground'); detail(MATS.soil, 'soil');
    registerSurface(MATS.grit, 'gravel', { uvm: 4, tint: [1.9, 1.85, 1.75] }); weatherSurface(MATS.grit, 'ground'); dull(MATS.grit, 0.12);
  }
  w.M.ln_hard = MATS.hard; w.M.ln_grit = MATS.grit; return MATS;
}

const SEA_T = { value: 0 };
export const seaTime = (t) => { SEA_T.value = t; };
/** Open sea behind the reef: three sets of swell in the normals, foam where it runs up the stones. */
function seaMat() {
  const m = new THREE.MeshStandardMaterial({ color: '#1d3138', roughness: 0.17, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    lightVolumeShader(sh); sh.uniforms.uSeaT = SEA_T;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSeaT; varying vec3 vSea;\nfloat sh2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }\nfloat sn2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( sh2( i ), sh2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( sh2( i + vec2( 0.0, 1.0 ) ), sh2( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }')
      .replace('#include <normal_fragment_maps>', `
      { vec2 P = vSea.xz, Q = P + vec2( sn2( P * 0.11 ), sn2( P * 0.13 + 7.0 ) ) * 5.0; float pw = max( length( dFdx( P ) ), length( dFdy( P ) ) ), k = 0.34, A = 0.075; vec2 s = vec2( 0.0 );
        for ( int i = 0; i < 10; i ++ ) { float a = 3.05 + 1.70 * sin( float( i ) * 2.4 + 0.7 ), f = 1.0 - smoothstep( 0.5, 1.8, pw * k ); vec2 d = vec2( cos( a ), sin( a ) ); if ( f > 0.01 ) s += d * cos( dot( d, Q ) * k - sqrt( 9.8 * k ) * uSeaT * 0.8 + float( i ) * 1.9 ) * A * f * ( 0.25 + 1.5 * sn2( P * k * 0.42 + float( i ) * 7.3 - d * uSeaT * 0.25 ) ); k *= 1.62; A *= 0.99; }
        float gust = sn2( P * 0.021 + vec2( uSeaT * 0.05, 3.0 ) ) * 0.6 + sn2( P * 0.07 - uSeaT * 0.04 ) * 0.4; s *= mix( 0.45, 1.25, gust );
        /* white horses: short torn crests that come and go, only where the wind lies; shallow water is green */
        vec2 W = vec2( sn2( P * 0.045 + 3.0 ), sn2( P * 0.045 + 11.0 ) ) * 9.0, C = mat2( 0.94, -0.34, 0.34, 0.94 ) * ( P + W ) * vec2( 0.17, 0.105 ) + vec2( uSeaT * 0.20, 0.0 );
        float cr = sn2( C ) * 0.55 + sn2( C * 2.3 + 5.0 ) * 0.30 + sn2( C * 5.1 ) * 0.15, lace = sn2( P * 1.3 + W + uSeaT * 0.15 ) * 0.6 + sn2( P * 3.1 - uSeaT * 0.2 ) * 0.4, fo = smoothstep( 0.70 - 0.08 * gust, 0.80 - 0.06 * gust, cr ) * smoothstep( 0.42, 0.62, lace ) * ( 1.0 - smoothstep( 60.0, 320.0, vViewPosition.z ) );
        /* the swell breaks on the armour and runs back in threads */
        float q0 = P.x - ( P.y > 66.0 && P.y < 102.0 ? 118.0 : 114.6 ), br = 0.5 + 0.5 * sin( uSeaT * 0.62 + sn2( vec2( P.y * 0.07, 1.0 ) ) * 9.0 ), reach = 4.0 + 5.5 * br + 3.0 * sn2( vec2( P.y * 0.23, uSeaT * 0.1 ) ), th = abs( sn2( P * 0.85 + W * 0.4 ) - 0.5 ) + abs( sn2( P * 2.1 + 4.0 ) - 0.5 ) * 0.5;
        float shore = q0 < 16.0 ? smoothstep( 0.24, 0.07, th ) * smoothstep( reach + 5.0, reach - 3.0, q0 ) + smoothstep( 3.4, 0.6, q0 ) * smoothstep( 0.30, 0.58, lace ) : 0.0; fo = max( fo, clamp( shore, 0.0, 1.0 ) * 0.9 );
        float deep = smoothstep( 116.0, 150.0, P.x + 9.0 * gust ), sw = sn2( P * vec2( 0.055, 0.021 ) + W * 0.02 - vec2( uSeaT * 0.045, 0.0 ) );
        diffuseColor.rgb = mix( mix( vec3( 0.040, 0.092, 0.086 ), diffuseColor.rgb, deep ) * ( 0.78 + 0.44 * sw ), vec3( 0.58, 0.62, 0.62 ), fo * 0.85 ); roughnessFactor = mix( roughnessFactor, 0.85, fo );
        normal = normalize( ( viewMatrix * vec4( normalize( vec3( - s.x, 1.0, - s.y ) ), 0.0 ) ).xyz ); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 0.34, clamp( vViewPosition.z / 220.0, 0.0, 1.0 ) );')
      .replace('vec3 totalSpecular = reflectedLight.directSpecular', 'reflectedLight.directSpecular *= 1.15 / ( 1.0 + 0.55 * max( reflectedLight.directSpecular.g, 0.0 ) );      /* the path of the sun glitters, it does not burn */\n vec3 totalSpecular = reflectedLight.directSpecular')
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\n gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, 0.88 * smoothstep( 160.0, 1100.0, length( vSea - cameraPosition ) ) );      /* the far water dissolves into the sky */\n#endif');
  };
  m.name = 'puddle: sea'; m.customProgramCacheKey = () => 'gz-launch-sea4'; return m;
}

/** Where the swell runs up the revetment: a ribbon of torn foam along the water's edge that breathes with the waves. */
function surf(w) {
  if (!w.props.on) return; const p = [], u = [], idx = []; let k = 0;
  for (let z = -186; z <= 186; z += 2) { const s = shoreX(z), q = inQ(z); for (const [d, v] of [[2.9, 0], [5.4, 0.5], [9.5, 1]]) { p.push(q ? s + 0.05 + v * 3 : s + d, q ? SEA_Y + 0.03 : Math.max(SEA_Y + 0.03, -d * 0.42 + 0.05), z); u.push(z, v); } if (k) { const b = k * 3; for (const j of [0, 1]) idx.push(b - 3 + j, b + j, b - 2 + j, b - 2 + j, b + j, b + 1 + j); } k++; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.setIndex(idx.slice().reverse()); g.computeVertexNormals(); }
  SURF ||= (() => { const m = new THREE.MeshStandardMaterial({ color: '#c9d0cf', roughness: 0.9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.onBeforeCompile = (sh) => { lightVolumeShader(sh); sh.uniforms.uSeaT = SEA_T; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSf = uv;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSeaT; varying vec2 vSf; float h2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); } float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h2( i + vec2( 0.0, 1.0 ) ), h2( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }').replace('#include <map_fragment>', `{ float z = vSf.x, v = vSf.y, w = 0.5 + 0.5 * sin( uSeaT * 0.62 + n2( vec2( z * 0.07, 1.0 ) ) * 9.0 ), lip = 0.12 + 0.30 * ( 1.0 - w ) + 0.10 * n2( vec2( z * 0.6, uSeaT * 0.15 ) ); vec2 q = vec2( z * 1.6, v * 9.0 - uSeaT * 0.25 ); float net = abs( n2( q ) - 0.5 ) + abs( n2( q * 2.3 + 3.0 ) - 0.5 ) * 0.6; float a = smoothstep( lip - 0.03, lip + 0.02, v ) * ( smoothstep( lip + 0.16, lip, v ) * 0.75 + smoothstep( 0.20, 0.05, net ) * ( 1.0 - smoothstep( 0.35, 1.0, v ) ) * 0.8 ); diffuseColor.a *= clamp( a, 0.0, 0.92 ); }`); }; m.customProgramCacheKey = () => 'gz-launch-surf'; return m; })();
  const m = new THREE.Mesh(g, SURF); m.receiveShadow = true; m.renderOrder = 1.2; m.name = 'surf'; w.objects.add(m);
}
let SURF = null;

/** The drawn ground: concrete, soil and beach as three meshes on a 2 m grid, the sea, and what stands on the horizon. */
export function ground(w, K) {
  const M = mats(w), E = LN_HALF + 65, S = 2, n = (E * 2) / S, hexc = (c) => new THREE.Color(c);
  const at = (i) => -E + i * S;
  // a corner belongs to the cells round it: heights are asked a hair inside the cell, so that sheer edges stay sheer
  const layer = (ok, H, tint, mat, uvs) => {
    const pos = [], col = [], uv = [], idx = [], id = new Map(), c = new THREE.Color();
    const V = (i, j, cx, cz) => { const x = at(i), z = at(j), y = H(x + Math.sign(cx - x) * 1e-3, z + Math.sign(cz - z) * 1e-3), k = `${i},${j},${Math.round(y * 50)}`; let q = id.get(k); if (q === undefined) { q = pos.length / 3; id.set(k, q); pos.push(x, y, z); uv.push(x / uvs, -z / uvs); tint(c, x, z, y); col.push(c.r, c.g, c.b); } return q; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const cx = at(i) + 1, cz = at(j) + 1; if (!ok(cx, cz)) continue; const a = V(i, j, cx, cz), b = V(i + 1, j, cx, cz), d = V(i, j + 1, cx, cz), e = V(i + 1, j + 1, cx, cz), Y = (q) => pos[q * 3 + 1]; if (slopeOf(cx, cz) && Y(a) + Y(e) > Y(b) + Y(d) + 0.01)      /* the ridges of the mound run from corner to corner */
        idx.push(a, d, e, a, e, b); else idx.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; w.objects.add(m); return m;
  };
  const gA = hexc('#5f6146'), gB = hexc('#4f5a38'), gC = hexc('#776f5c');
  const cPad = hexc('#979590'), cSlope = hexc('#a29c91'), cYard = hexc('#7d7b74'), cBurn = hexc('#4a443d'), cOld = hexc('#66645e'), low = (x, z) => CUTS.some((q) => inR(q.r, x, z) && q.lid && topH(x, z) !== q.y);
  const hardTint = (c, x, z, y) => {
    const k = cn(x * 0.05, z * 0.05) * 0.5 + 0.5; c.copy(cYard).lerp(cOld, k * 0.8);
    if (slopeOf(x, z)) { c.copy(y > PAD_Y - 0.1 ? cPad : cSlope).lerp(cOld, k * 0.45); const b = clamp(1 - Math.hypot((x - 54) / 20, (z + 34) / 34), 0, 1); c.lerp(cBurn, Math.min(0.8, b * 1.5)); }
    if (y < -0.2 && x < 70) c.copy(cBurn).lerp(cOld, k * 0.6);
    c.multiplyScalar((0.92 + cn(x * 0.31 + 9, z * 0.31) * 0.08) * 2.2);
  };
  layer((x, z) => isHard(x, z) && !low(x, z) && x < shoreX(z), launchHeight, hardTint, M.hard, 6);
  layer(low, topH, (c, x, z, y) => (z < -80 ? soilTint(c, x, z, y) : hardTint(c, x, z, y)), M.hard, 6);      // roof slabs of the cut rooms: the ground goes on over them
  layer(low, launchHeight, (c) => c.set('#8a867c').multiplyScalar(1.6), M.hard, 6);                                  // … and their floors
  function soilTint(c, x, z, y) { const a = nz(x * 0.021, z * 0.021) * 0.5 + 0.5, b = nz(x * 0.09 + 40, z * 0.09) * 0.5 + 0.5; c.copy(gA).lerp(gB, a * 0.9).lerp(gC, b * 0.35 + clamp((x - 96) / 14, 0, 1) * 0.6); c.multiplyScalar((0.9 + cn(x * 0.3, z * 0.3) * 0.12) * 1.0); }
  layer((x, z) => !isHard(x, z) && x < shoreX(z), launchHeight, soilTint, M.soil, 8);
  layer((x, z) => x >= shoreX(z) && x < shoreX(z) + 60 && !inQ(z), launchHeight, (c, x, z, y) => c.set(y < SEA_Y + 0.5 ? '#3d3c34' : '#777264').multiplyScalar(1.5), M.grit, 4);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1500, 2000, 1, 1).rotateX(-Math.PI / 2), seaMat()); sea.position.set(LN_HALF - 20 + 750, SEA_Y, 0); sea.receiveShadow = true; w.objects.add(sea); sea.userData.noLV = true;
  surf(w); hills(w, K);
  w.grassAt = (x, z, out) => { if (isHard(x, z) || Math.abs(x) > 150 || Math.abs(z) > 150 || x > shoreX(z) - 5) return false; const a = nz(x * 0.021, z * 0.021) * 0.5 + 0.5, b = nz(x * 0.11 + 7, z * 0.11) * 0.5 + 0.5, e = nz(x * 0.33, z * 0.33 + 9) * 0.5 + 0.5, near = isHard(x + 1.6, z) || isHard(x - 1.6, z) || isHard(x, z + 1.6) || isHard(x, z - 1.6), tall = clamp((nz(x * 0.043 + 90, z * 0.043) + nz(x * 0.15, z * 0.15 + 60) * 0.5) * 2.6 - 0.1, 0, 1), q = a * 0.55 + b * 0.75 + e * 0.35 - 0.34 + (near ? 0.12 + e * 0.35 : 0) + clamp((x - 88) / 20, 0, 1) * 0.16; out.d = clamp(q * 3.2, 0, 1); out.dry = clamp(1.15 - b * 1.1 - q * 0.35, 0.05, 1); out.s = Math.min(1.55, (0.62 + clamp(q, 0, 0.8) * 0.8) * (0.74 + tall * 0.75)); out.d = clamp(out.d * 1.25 + 0.28 * (1 - tall), 0, 1); return out; };      // mats that thin out to bare sand: thick and green in their middle, low and dry at the rim
}

/** Wooded ridge on the landward sides (west, north, south): one continuous line each, foot to shoulder to crest. */
function hills(w, K) {
  const P = [], C = [], I = [], c = new THREE.Color(), lerp = (a, b, t) => a + (b - a) * t, near = ['#2f3a2a', '#3d4a33', '#4c553c', '#5a5f45'].map((q) => new THREE.Color(q)), haze = new THREE.Color('#7d8f9b');
  /* a ridge: pt(t, d) → x, z; rows from the foot to behind the crest; canopy = how rough the crowns make it; far = how much air lies before it */
  const ridge = (pt, t0, t1, st, d0, d1, H, seed, canopy, far, rows = 11) => {
    const n = Math.round((t1 - t0) / st), base = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= rows; j++) {
      const t = t0 + i * st, k = j / rows, d = lerp(d0, d1, k), top = H * (0.62 + cn(t * 0.0065, seed) * 0.36 + cn(t * 0.019, seed + 5) * 0.17), prof = Math.sin(Math.min(1, k * 1.18) * Math.PI * 0.5) ** 0.85, spur = cn(t * 0.024, seed + 9 + k * 0.7) * 0.22 * Math.sin(k * Math.PI), [x, z] = pt(t + cn(j * 3.1, i * 0.7) * st * 0.35, d);
      const y = -1.5 + top * Math.max(0, prof + spur) + (j ? cn(i * 1.7, j * 2.3 + seed) * canopy * (0.5 + k) : 0); P.push(x, y, z);
      const g = clamp(0.5 + cn(t * 0.03, k * 4 + seed) * 0.4 + cn(i * 0.9, j * 1.3) * 0.35, 0, 0.999) * 3, q = Math.floor(g); c.copy(near[q]).lerp(near[Math.min(3, q + 1)], g - q).multiplyScalar(0.72 + 0.4 * k + spur * 0.8).lerp(haze, far * (1 - 0.35 * k)); C.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const q = base + i * (rows + 1) + j; I.push(q, q + 1, q + rows + 1, q + 1, q + rows + 2, q + rows + 1); }
  };
  // wooded foothills on the three landward sides, then the mountains behind them, one paler than the other
  const W = (t, d) => [-d, -t], N = (t, d) => [t, -d], S2 = (t, d) => [-t, d];
  ridge(W, -270, 270, 5, 170, 268, 26, 3.1, 2.6, 0.10); ridge(N, -270, 108, 5, 170, 268, 24, 8.7, 2.6, 0.10); ridge(S2, -100, 270, 5, 170, 268, 24, 14.2, 2.6, 0.10);
  ridge(W, -560, 560, 14, 360, 520, 74, 21.3, 5, 0.52, 7); ridge(N, -560, 150, 14, 360, 520, 62, 27.9, 5, 0.52, 7); ridge(S2, -140, 560, 14, 360, 520, 58, 33.4, 5, 0.52, 7);
  ridge(W, -420, 420, 9, 262, 372, 46, 41.7, 4, 0.30, 8); ridge(N, -420, 126, 9, 262, 372, 40, 47.1, 4, 0.30, 8); ridge(S2, -124, 420, 9, 262, 372, 38, 53.9, 4, 0.30, 8);
  ridge(W, -820, 820, 22, 600, 800, 128, 61.3, 7, 0.74, 6); ridge(N, -820, 210, 22, 600, 800, 112, 67.7, 7, 0.74, 6); ridge(S2, -190, 820, 22, 600, 800, 98, 73.1, 7, 0.74, 6);
  // headlands that run out into the sea on both sides, two islands on the horizon: tapered to nothing at their ends
  const isle = (t0, t1, d0, d1, H, seed, far) => { const b = P.length / 3; ridge((t, d) => [d, t], t0, t1, 9, d0, d1, H, seed, 2.2, far, 6); for (let q = b; q < P.length / 3; q++) { const k = (P[q * 3 + 2] - t0) / (t1 - t0); P[q * 3 + 1] = SEA_Y - 2 + (P[q * 3 + 1] - SEA_Y + 2) * Math.sin(Math.PI * clamp(k, 0, 1)) ** 0.7; } };
  isle(-560, -250, 240, 420, 34, 81.9, 0.46); isle(300, 620, 300, 480, 30, 87.3, 0.50); isle(-330, -120, 760, 850, 36, 93.1, 0.76); isle(-60, 40, 860, 930, 22, 97.7, 0.82);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, HILLS ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })); m.name = 'ridges'; m.castShadow = m.receiveShadow = false; w.objects.add(m);
  // a bulk carrier waiting in the roads
  { const x = 560, z = 120, f = w._free; w._free = true; const B = (a0, y0, a1, y1, wd, col) => w.B(x - wd / 2, SEA_Y + y0, z + a0, x + wd / 2, SEA_Y + y1, z + a1, 'paint', { collide: false, color: col }); B(-62, -1, 60, 8, 20, '#4a3a38'); B(-62, 8, 60, 9.2, 20.4, '#6f6a62'); B(-58, 9, -46, 24, 18, '#a8a89f'); B(-54, 24, -48, 30, 5, '#8a5a48'); for (let i = 0; i < 4; i++) B(-34 + i * 23, 9, -32.6 + i * 23, 24, 1.4, '#8d8f86'); B(56, 8, 64, 12, 12, '#4a3a38'); w._free = f; }
}
let HILLS = null;

/** Retaining walls: a box on the high side of every sheer edge of a rectangle, as high as the ground beside it. skip: [[side, from, to, y0 of the opening's top], …] */
export function retain(w, r, y0, mat = 'concrete', o = {}, skip = [], t = 0.6) {
  const side = (s) => {
    const X = s === 'n' || s === 's', a0 = X ? r.x0 : r.z0, a1 = X ? r.x1 : r.z1, f = { n: r.z0, s: r.z1, w: r.x0, e: r.x1 }[s], d = s === 'n' || s === 'w' ? -1 : 1;
    let run = null; const put = () => { if (!run) return; const [p, q, ya, yb] = run; const A = Math.min(f, f + d * t), B = Math.max(f, f + d * t); if (yb - ya > 0.05) { if (X) w.B(p, ya, A, q, yb, B, mat, o); else w.B(A, ya, p, B, yb, q, mat, o); } run = null; };
    for (let a = a0; a < a1; a += 1) {
      const h = Math.min(...[0.05, 0.95].flatMap((k) => [0.1, t].map((e) => (X ? topH(a + k, f + d * e) : topH(f + d * e, a + k))))), op = skip.find((q) => q[0] === s && a + 0.5 > q[1] && a + 0.5 < q[2]), ya = op ? op[3] ?? 99 : y0;
      if (h - y0 < 0.3 || ya >= h) { put(); continue; }
      if (run && Math.abs(run[3] - h) < 0.01 && run[2] === ya) run[1] = a + 1; else { put(); run = [a, a + 1, ya, h]; }
    }
    put();
  };
  for (const s of ['n', 's', 'w', 'e']) side(s);
}
/** Roof slabs of the cuts: what one walks on above, the ceiling below. */
export function lids(w) {
  for (const c of CUTS) if (c.lid) { const x0 = c.from ?? c.r.x0, x1 = c.to ?? c.r.x1; w.B(x0 - 0.3, c.lid - LID, c.r.z0 - 0.3, x1 + 0.3, c.lid - 0.012, c.r.z1 + 0.3, 'concrete', {}); }
}
