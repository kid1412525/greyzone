// ============================================================
// GREYZONE — 灰沢ダム: undergrowth and litter.
//  ~50 000 plants are placed once (deterministic) from the same maps the ground is painted with: canopy, slope, roads,
//  cuts, river. Every frame the ones near the camera and inside the view are copied into three instanced meshes
//  (crossed cards / fern crowns of eight arching fronds / flat mats), all using one 2048² atlas that was modelled
//  leaf by leaf (tools/blender/dam_plants.py). Plants shrink into the ground at the end of their range.
// ============================================================
import * as THREE from 'three';
import { mulberry32, createNoise2D } from '../noise.js';
import { clamp, lerp } from '../utils.js';
import { cutout, plainTex, FU } from './dam-forest.js';
import { patchAir } from './dam-ground.js';
import { HALF, LAKE, HWL, DAM, PH, BASIN, PADS, BRIDGE, groundY, slopeAt, roadDist, roadDistG, canopyG, cutG, onStairs, riverX, inDamBody, thick } from './dam-terrain.js';

const PI = Math.PI, TAU = PI * 2;
// atlas cells: [column, row, size of the cell in metres, range (m), rooted in the ground (0) / flat (1)]
export const CELL = {
  fern: [0, 0, 1, 34], fernd: [1, 0, 1, 34], sasa: [2, 0, 1.25, 46], sasa2: [3, 0, 1.3, 46], grass: [0, 1, 0.74, 30], grassd: [1, 1, 0.72, 30], susuki: [2, 1, 2.0, 70], weeds: [3, 1, 0.68, 30],
  aoki: [0, 2, 1.2, 52], shrub: [1, 2, 1.2, 52], ivy: [2, 2, 1, 50], kudzu: [3, 2, 1.6, 64], litter: [0, 3, 1.24, 20], litter2: [1, 3, 1.24, 20], leaves: [2, 3, 1.24, 18], moss: [3, 3, 1.1, 22],
  fuki: [0, 4, 0.86, 38], dokudami: [1, 4, 0.7, 26], yomogi: [2, 4, 1.02, 40], itadori: [3, 4, 1.95, 60], itadorid: [0, 5, 1.95, 60], naegi: [1, 5, 1.2, 56], sugina: [2, 5, 0.46, 22], suge: [3, 5, 1.14, 40],
};

// ------------------------------------------------------------ geometry (unit size; uv = position inside the atlas cell, v up)
function build(list) {
  const g = new THREE.BufferGeometry(), p = [], n = [], u = [];
  for (const [P, N, U] of list) { p.push(...P); n.push(...N); u.push(...U); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g;
}
const quad = (out, a, b, c, d) => { for (const q of [a, b, c, a, c, d]) out.push(q); };
/** Three standing cards, leaning a little, the outer thirds bent back: reads as a clump from above, too. */
function crossG() {
  const o = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * PI + 0.2, c = Math.cos(a), s = Math.sin(a), off = (k - 1) * 0.07, lean = 0.13 * (k - 1);
    const P = (x, y) => { const f = off + lean * y, N = [-s * 0.35 + c * x * 0.5, 0.86, c * 0.35 + s * x * 0.5], l = Math.hypot(...N); return [[c * x - s * f, y, s * x + c * f], N.map((v) => v / l), [x + 0.5, y]]; };
    quad(o, P(-0.5, 0), P(0.5, 0), P(0.5, 1), P(-0.5, 1));
  }
  return build(o);
}
/** Fern crown: eight arching fronds (two old brown ones low down). Radius ~0.8 at scale 1. */
function fernG() {
  const o = [], R = mulberry32(5);
  for (let k = 0; k < 9; k++) {
    const dead = k > 6, az = k * 2.39996 + R() * 0.4, L = (dead ? 0.7 : 0.78 + R() * 0.26), e0 = dead ? 0.35 : 1.12 - R() * 0.35, half = k % 2 ? 0.5 : 0, w = 0.5 * L, tw = (R() - 0.5) * 0.4, c = Math.cos(az), s = Math.sin(az);
    let r = 0.02, y = 0, e = e0, prev = null;
    for (let i = 0; i <= 4; i++) {
      const v = i / 4, N0 = [-c * Math.sin(e), Math.cos(e), -s * Math.sin(e)], sd = [-s * Math.cos(tw), Math.sin(tw), c * Math.cos(tw)];
      const q = [-0.5, 0.5].map((x) => [[c * r + sd[0] * x * w, y + sd[1] * x * w, s * r + sd[2] * x * w], [N0[0] * 0.5 + sd[0] * x * 0.3, Math.max(0.3, N0[1]) + 0.4, N0[2] * 0.5 + sd[2] * x * 0.3].map((t, _, a2) => t / Math.hypot(...a2)), [(dead ? 1 : 0) + half + (x + 0.5) * 0.5, v]]);
      if (prev) quad(o, prev[0], prev[1], q[1], q[0]); prev = q;
      const st = L / 4; r += Math.cos(e) * st; y += Math.sin(e) * st; e -= dead ? 0.22 : 0.3 + v * 0.34;
    }
  }
  return build(o);
}
function flatG() { const o = [], P = (x, z) => [[x, 0, z], [0, 1, 0], [x + 0.5, 0.5 - z]]; quad(o, P(-0.5, 0.5), P(0.5, 0.5), P(0.5, -0.5), P(-0.5, -0.5)); return build(o); }
/** One upright card in the xy plane, facing +z (ivy on walls). */
function wallG() { const o = [], P = (x, y) => [[x, y, 0], [0, 0.45, 0.9], [x + 0.5, y]]; quad(o, P(-0.5, 0), P(0.5, 0), P(0.5, 1), P(-0.5, 1)); return build(o); }

// ------------------------------------------------------------ material
let TEX = null, texP = null, MAT = null;
export const underReady = () => !!TEX;
export function loadUnder(half = false) { texP ||= Promise.all([cutout('plants', { cells: 4, rows: 6, half, thr: 0.45 }), plainTex('dam_plants/plants_normal.webp')]).then(([map, normal]) => (TEX = { map, normal })); return texP; }
function material() {
  if (MAT) return MAT;
  const m = MAT = new THREE.MeshStandardMaterial({ map: TEX.map, normalMap: TEX.normal, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.45 }); m.normalScale.set(0.6, -0.6);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, FU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCell; uniform float uTime; uniform vec3 uCam; varying float vH; varying float vFlat;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n { vec2 q = vec2((aCell.x + uv.x) * 0.25, (aCell.y + 1.0 - uv.y) / 6.0); vMapUv = q; vNormalMapUv = q; }')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 ip = instanceMatrix[3].xyz; float cd = distance(ip, uCam), k = 1.0 - smoothstep(aCell.z * 0.72, aCell.z, cd); transformed *= k; vH = uv.y; vFlat = step(1.5, aCell.w);
          float sw = (1.0 - vFlat) * uv.y * uv.y * 0.035 * (sin(uTime * 1.6 + ip.x * 0.7 + ip.z * 0.9) + 0.4 * sin(uTime * 4.1 + ip.x * 2.3 + uv.x * 3.0)); transformed.x += sw; transformed.z += sw * 0.7; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying float vFlat;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(mix(0.45, 1.12, smoothstep(0.0, 0.55, vH)), 1.25, vFlat) * vec3(1.12, 1.02, 0.95);')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal); tbn = getTangentFrame(-vViewPosition, normal, vNormalMapUv);')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        void RE_Direct_Leaf( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          float nl = dot(geometryNormal, directLight.direction), w = saturate((nl + 0.3) / 1.3), t = (1.0 - vFlat) * 0.55 * pow(saturate(dot(geometryViewDir, -directLight.direction)), 3.0);
          reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * material.diffuseColor * (w + t * vec3(1.5, 1.6, 0.7));
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Leaf`);
  };
  m.customProgramCacheKey = () => 'dm_under';
  return patchAir(m, false);
}

// ------------------------------------------------------------ placement
/** Decide every plant of the map. Returns { cross, fern, flat, wall }: flat arrays of [x, y, z, scaleX, scaleY, yaw, col, row, range, r, g, b, nx, nz]. */
export function plantUnder(w, K) {
  const R = mulberry32(771), n1 = createNoise2D(61), n2 = createNoise2D(62), n3 = createNoise2D(63), out = { cross: [], fern: [], flat: [], wall: [] }, S = { x: 0, z: 0, s: 0 }, tmp = [];
  const phys = w.phys, E = HALF + 4;
  const busy = (x, z, r, y0, y1) => { for (const b of phys.near(x, z, r, tmp)) if (b.y1 > y0 && b.y0 < y1 && !b.noBullet) return true; return false; };   // noBullet = rails and fences: grass grows through them
  const out0 = (x, z) => (x < -130.6 && x > -134.6 && Math.abs(z - 40) < 4.6) || (x > DAM.x0 - 1 && x < DAM.x1 + 1 && z > DAM.z0 - 0.5 && z < DAM.z1 + 1) || (z > DAM.toeZ - 0.6 && z < DAM.z0 && inDamBody(x, z)) || (x > PH.x0 - 0.4 && x < PH.x1 + 0.4 && z > PH.z0 - 0.4 && z < PH.z1 + 0.4) || (x > BASIN.x0 - 1.4 && x < BASIN.x1 + 1.4 && z > BASIN.z0 - 1.8 && z < BASIN.z1 + 1) || (x > BRIDGE.x0 - 0.5 && x < BRIDGE.x1 + 0.5 && z > BRIDGE.z0 - 0.5 && z < BRIDGE.z1 + 0.5) || onStairs(x, z, 0.15);
  const put = (kind, cell, x, y, z, s, { sy = s, tint = 1, warm = 0, slope = false, yaw = R() * TAU } = {}) => {
    const C = CELL[cell], k = tint * (0.8 + R() * 0.4), m = C[2]; let nx = 0, nz = 0; if (slope) { slopeAt(x, z, S); nx = S.x; nz = S.z; }
    out[kind].push([x, y, z, s * m, sy * m, yaw, C[0], C[1], C[3], k * (1 + warm * R()), k, k * (1 - warm * 0.4 * R()), nx, nz]);
  };
  const lattice = (step, fn) => { for (let gz = -E; gz < E; gz += step) for (let gx = -E; gx < E; gx += step) { const x = gx + (R() * 2.2 - 0.6) * step, z = gz + (R() * 2.2 - 0.6) * step, u = R(); if (out0(x, z)) continue; const h = groundY(x, z); if (z > DAM.z1 && h < HWL - 0.4) continue; if (z < BASIN.z0 && h < -0.75) continue; fn(x, z, h, u, canopyG(x, z), roadDistG(x, z)); } };
  const pad = (x, z, k, m = 0) => { const p = PADS[k]; return x > p[0] - m && x < p[2] + m && z > p[1] - m && z < p[3] + m; };
  const gravelPad = (x, z) => pad(x, z, 'admin') || pad(x, z, 'plazaE') || pad(x, z, 'valve') || pad(x, z, 'power') || pad(x, z, 'switchyard') || pad(x, z, 'yardW') || pad(x, z, 'toeW') || pad(x, z, 'toeE') || pad(x, z, 'boat');
  /** Under a roof, floor slab or canopy? */
  const covered = (x, z, h) => { for (const b of phys.near(x, z, 0.05, tmp)) if (b.y0 > h + 1.6 && b.y0 < h + 14 && (b.x1 - b.x0) * (b.z1 - b.z0) > 2.5) return true; return false; };
  const free = (x, z, h, r = 0.22) => !(z > -21 && z < -15.4 && Math.abs(x) < 15) && !(z > 6.4 && z < 13.6 && Math.abs(Math.abs(x) - 20) < 1.75) && !busy(x, z, r, h - 0.3, h + 0.6) && !covered(x, z, h);

  // Nothing in a real slope repeats: every pass draws its positions at random (no lattice step shows), sizes run from 0.6 to 1.4 with
  // few big ones, and `thick` decides where growth closes up and where the soil shows. Foundations and road edges are always thicker.
  const big = () => 0.6 + 0.8 * R() ** 1.5;
  /** Foot of a wall, plinth, kerb or boulder within r? (height of what stands there > 0.25 m) */
  const footing = (x, z, h, r = 0.7) => { for (const b of phys.near(x, z, r, tmp)) if (b.y0 < h + 0.3 && b.y1 > h + 0.25 && b.y1 - b.y0 > 0.3) return true; return false; };
  // ---- mats: shed cedar sprays, a few broad leaves, moss (also drifted over the edges of the roads)
  lattice(1.3, (x, z, h, u, c, rd) => {
    const near = c > 0.3 || (c > 0.05 && u < 0.35); if (rd < 0.1 || !near || u > 0.35 + thick(x + 50, z) * 0.8) return; slopeAt(x, z, S); if (S.s > 1.15 || busy(x, z, 0.35, h - 0.1, h + 0.4) || covered(x, z, h)) return;
    const y = h + 0.03, v = R(), k = 0.7 + R() ** 1.4 * 0.8;
    if (v < 0.42) put('flat', 'litter', x, y, z, k, { slope: true }); else if (v < 0.75) put('flat', 'litter2', x, y, z, k, { slope: true });
    else if (v < 0.87) put('flat', 'leaves', x, y, z, k * 0.85, { slope: true }); else if (n2(x * 0.07, z * 0.07) > -0.2) put('flat', 'moss', x, y, z, 0.3 + R() * 0.45, { slope: true, tint: 0.66 });
  });
  // drifts of leaves and needles against both edges of a road (they thin out towards the wheel tracks), some moss
  lattice(0.8, (x, z, h, u, c, rd) => {
    if (rd > 0.35 || rd < -1.5) return; const by = Math.max(canopyG(x + 5, z), canopyG(x - 5, z), canopyG(x, z + 5), canopyG(x, z - 5)), p = (rd > -0.75 ? 0.75 : 0.22) * clamp(by * 1.6, 0.12, 1) * (0.3 + thick(x, z)); if (u > p || busy(x, z, 0.3, h - 0.1, h + 0.4) || covered(x, z, h)) return;
    const v = R(), k = 0.4 + R() ** 1.5 * 0.65; put('flat', v < 0.46 ? 'leaves' : v < 0.68 ? 'litter2' : v < 0.9 ? 'litter' : 'moss', x, h + 0.072, z, k, { slope: true, warm: 0.2 });
  });
  // ---- ferns: loose colonies in the shade, damp gullies, foot of cut slopes; old plants tower over young ones
  lattice(1.05, (x, z, h, u, c, rd) => {
    if (rd < 0.3 || gravelPad(x, z)) return; const col = n1(x * 0.055, z * 0.055) + n1(x * 0.17 + 9, z * 0.17) * 0.45, damp = Math.abs(x - riverX(z)) < 24 && z < 10 ? 0.25 : 0;
    const p = clamp((col + damp + 0.06) * 1.6, 0, 0.8) * clamp(c * 1.6 + (cutG(x, z) < -1.5 ? 0.5 : 0), 0, 1) * (0.35 + thick(x, z)); if (u > p) return; slopeAt(x, z, S); if (S.s > 1.35 || !free(x, z, h)) return;
    put('fern', 'fern', x, h - 0.03, z, big() * (0.62 + 0.42 * clamp(col + 0.4, 0, 1)), { warm: 0.3, slope: true });
  });
  // ---- dwarf bamboo: dense patches that take over whole flanks, ragged at their rims
  lattice(0.8, (x, z, h, u, c, rd) => {
    if (rd < 0.5 || gravelPad(x, z) || h < 3) return; const q = n2(x * 0.021 + 3, z * 0.021) + n2(x * 0.09, z * 0.09) * 0.3 + n3(x * 0.4, z * 0.4) * 0.1; if (q < 0.27 || u > clamp((q - 0.2) * 4, 0.12, 0.86)) return; slopeAt(x, z, S); if (S.s > 1.3 || !free(x, z, h)) return;
    const k = clamp((q - 0.27) * 5, 0.35, 1); put('cross', u < 0.45 ? 'sasa' : 'sasa2', x, h - 0.05, z, big() * lerp(0.72, 1.02, k), { warm: 0.2, slope: true });
  });
  // ---- grass and weeds: verges, clearings, terraces; along every plinth, wall and kerb, gravel yards included
  const ease = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  lattice(0.44, (x, z, h, u, c, rd) => {
    const verge = rd < 1.7; if (rd < 0.04 || (c > 0.6 && !verge)) return; slopeAt(x, z, S); if (S.s > 1.5) return; const yard = gravelPad(x, z), t = thick(x, z), dens = ease((t + n3(x * 0.9, z * 0.9 + 17) * 0.12 - 0.49) / 0.11);
    const seam = yard && Math.abs(n2(x * 0.11 + 50, z * 0.11)) < 0.035; let p = yard ? (t > 0.76 ? 0.42 : seam ? 0.34 : t > 0.7 ? 0.05 : 0.0008) : lerp(0.17, 0.96, dens) * (1 - c); if (verge && !yard) p = Math.max(p, (rd < 0.8 ? 0.95 : 0.62) * (1 - 0.45 * c) * (0.45 + 0.75 * t)); else if (verge) p = Math.max(p, t > 0.5 ? 0.16 : 0.03); if (!yard && S.s > 0.5) p = Math.max(p, 0.5 * ease((S.s - 0.5) / 0.35) * (1 - c)); if (z > 44 && h < HWL + 0.6) p *= 0.4;
    const wall = u < 0.86 && footing(x, z, h); if (wall) p = Math.max(p, (yard ? 0.42 : 0.86) * (0.4 + t)); const cl = ease((n1(x * 0.62 + 31, z * 0.62) + n3(x * 1.7, z * 1.7 + 8) * 0.45 + 0.2) / 0.42); p *= wall ? 0.55 + 0.6 * cl : 0.1 + 1.2 * cl; if (u > p || !free(x, z, h, 0.12)) return;
    const v = R(), dry = n2(x * 0.03 + 40, z * 0.03) * 0.5 + 0.5, wet = Math.abs(x - riverX(z)) < 26 || (wall && c > 0.15), k = big() * lerp(0.6, 1.12, wall || verge ? Math.max(0.55, dens) : dens), low = !wall && !yard && R() < (verge ? 0.35 : lerp(0.8, 0.42, dens));
    let what = v < 0.1 ? 'weeds' : R() < dry * 0.8 ? 'grassd' : 'grass';
    if (yard && !wall) what = v < 0.5 ? 'weeds' : v < 0.68 ? 'sugina' : what;
    else if (n3(x * 0.11 + 9, z * 0.11) > 0.3 && v < 0.6) what = wet || c > 0.12 ? 'dokudami' : 'sugina';
    else if (v > 0.88 && rd > 0.35) what = 'yomogi'; else if (c > 0.35 && v > 0.55) what = 'suge';
    put('cross', what, x, h - 0.04, z, k * (what === 'yomogi' ? 0.85 : what === 'suge' ? 0.6 : 0.88) + (wall && !yard ? 0.12 : 0), { sy: low && (what === 'grass' || what === 'grassd') ? k * (0.32 + R() * 0.2) : undefined, warm: 0.25, slope: true });
    if (cl > 0.55 && !low && R() < 0.45) { const a = R() * TAU, q = 0.16 + R() * 0.3, x2 = x + Math.cos(a) * q, z2 = z + Math.sin(a) * q; if (free(x2, z2, h, 0.12)) put('cross', what, x2, groundY(x2, z2) - 0.05, z2, k * (0.3 + R() * 0.35), { warm: 0.3, slope: true }); }
  });
  // ---- sedge under the trees where nothing else closes the ground; butterbur in damp hollows and ditches
  lattice(1.5, (x, z, h, u, c, rd) => {
    if (rd < 0.35 || gravelPad(x, z)) return; const t = thick(x + 90, z + 30), ditch = rd < 1.8 && c > 0.08, damp = Math.abs(x - riverX(z)) < 28 && z < BASIN.z0 + 6; slopeAt(x, z, S); if (S.s > 1.2) return;
    if (c > 0.18 && t > 0.52 && u < (t - 0.45) * 0.9) { if (free(x, z, h)) put('cross', 'suge', x, h - 0.05, z, big() * 0.82, { warm: 0.15, slope: true }); }
    else if ((damp || ditch) && n1(x * 0.06 + 33, z * 0.06) > 0.05 && u < 0.5 && c < 0.75 && free(x, z, h)) put('cross', 'fuki', x, h - 0.04, z, big() * 0.74, { warm: 0.15, slope: true, tint: 0.74 });
  });
  // ---- susuki, knotweed, kudzu on cuts, river bars and forest rims
  lattice(1.9, (x, z, h, u, c, rd) => {
    if (rd < 0.9 || c > 0.6 || gravelPad(x, z) || pad(x, z, 'housing') || pad(x, z, 'shrine', 1)) return; slopeAt(x, z, S); if (S.s > 1.6 || !free(x, z, h, 0.8)) return; const cut = Math.abs(cutG(x, z)) > 1.5, riv = z < BASIN.z0 && Math.abs(x - riverX(z)) < 17, q = n1(x * 0.04 + 70, z * 0.04), t = thick(x + 7, z - 9);
    if (q > 0.18 && (cut || c > 0.05) && u < 0.62) put('cross', 'kudzu', x, h - 0.25, z, 0.65 + R() * 0.8, { sy: 0.4 + R() * 0.45, slope: true });
    else if (q < -0.12 && (riv || cut || (c > 0.04 && c < 0.4)) && u < t * 0.55) { const d = R() > 0.72; put('cross', d ? 'itadorid' : 'itadori', x, h - 0.05, z, big() * 0.85, { warm: d ? -0.62 : 0.2, tint: d ? 0.86 : 1, slope: true }); }
    else if (q < 0.08 && (riv || cut || c < 0.1) && u < (riv ? 0.42 : 0.34) * (0.3 + t)) put('cross', 'susuki', x, h - 0.05, z, big() * 0.8, { warm: 0.2, slope: true });
  });
  // ---- evergreen shrubs and self-sown cedars under and beside the trees
  lattice(2.6, (x, z, h, u, c, rd) => {
    if (rd < 1.4 || c < 0.1 || gravelPad(x, z) || pad(x, z, 'housing')) return; slopeAt(x, z, S); if (S.s > 1.2 || u > (c < 0.6 ? 0.5 : 0.24) * (0.35 + thick(x - 40, z)) * 1.2 || !free(x, z, h, 0.55)) return;
    const v = R(); put('cross', v < 0.2 && c < 0.75 ? 'naegi' : v < 0.4 && c > 0.35 ? 'aoki' : 'shrub', x, h - 0.08 - Math.min(0.16, S.s * 0.16), z, big() * (v < 0.2 ? 0.8 : 0.95), { slope: v >= 0.2 });
  });
  // ---- ivy on retaining walls and old concrete: the builders leave [x0, z0, x1, z1, foot y, height, nx, nz] strips in K.ivy
  for (const [x0, z0, x1, z1, y, h, nx, nz, dens = 1] of K.ivy || []) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 0.75); for (let i = 0; i < n; i++) { const f = (i + R()) / n, q = n1((x0 + f * (x1 - x0)) * 0.13, (z0 + f * (z1 - z0)) * 0.13 + 30); if (q * 0.6 + 0.45 > dens || R() > 0.8) continue; const s = 0.8 + R() * 0.7, sy = Math.min(h, (0.7 + R() * 1.3)); out.wall.push([lerp(x0, x1, f) + nx * (0.03 + R() * 0.05), y - 0.05, lerp(z0, z1, f) + nz * (0.03 + R() * 0.05), s, sy, Math.atan2(nx, nz), 2, 2, 50, 0.9, 0.9 + R() * 0.2, 0.85, 0, 0]); } }
  return out;
}

// ------------------------------------------------------------ runtime
const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _p = new THREE.Matrix4(), _s = new THREE.Sphere(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _t = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const CAPS = { cross: 6200, fern: 1500, flat: 2400, wall: 900 }, TILE = 9;

export class Under {
  constructor(plan, { quality = 'medium' } = {}) {
    this.group = new THREE.Group(); this.k = quality === 'high' ? 1.3 : quality === 'low' ? 0.5 : 1; this.sets = [];
    const G = { cross: crossG(), fern: fernG(), flat: flatG(), wall: wallG() }, mat = material(), keep = quality === 'low' ? 0.55 : 1;
    for (const kind of Object.keys(G)) {
      const L = plan[kind].filter((_, i) => keep === 1 || (i * 0.618) % 1 < keep); if (!L.length) continue; const cap = Math.min(CAPS[kind], L.length);
      const M = new Float32Array(L.length * 16), C = new Float32Array(L.length * 3), D = new Float32Array(L.length * 4), P = new Float32Array(L.length * 4), map = new Map();
      L.forEach((e, i) => {
        const [x, y, z, sx, sy, yaw, cx, cy, range, r, g, b, nx, nz] = e; _q.setFromAxisAngle(Y, yaw); if (nx || nz) { _t.set(-nx, 1, -nz).normalize(); if (kind !== 'flat') _t.lerp(Y, kind === 'fern' ? 0.45 : 0.5).normalize(); _q.premultiply(_q2.setFromUnitVectors(Y, _t)); }
        _m.compose(_v.set(x, y, z), _q, _t.set(sx, sy, kind === 'wall' ? 1 : sx)).toArray(M, i * 16); C.set([r, g, b], i * 3); D.set([cx, cy, range * this.k, kind === 'flat' ? 2 : 1], i * 4); P.set([x, y + sy * 0.4, z, Math.max(sx, sy) * 0.9], i * 4);
        const key = Math.floor((x + 400) / TILE) * 1000 + Math.floor((z + 400) / TILE); (map.get(key) || map.set(key, []).get(key)).push(i);
      });
      const m = new THREE.InstancedMesh(G[kind], mat, cap), cell = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.geometry.setAttribute('aCell', cell);
      for (const a of [m.instanceMatrix, m.instanceColor, cell]) a.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; if (kind === 'flat') m.renderOrder = 1; this.group.add(m);
      const chunks = [...map.values()].map((l) => { const c = { x: 0, y: 0, z: 0, r: 0, d: 0, l: Uint32Array.from(l) }; for (const i of l) { c.x += P[i * 4] / l.length; c.y += P[i * 4 + 1] / l.length; c.z += P[i * 4 + 2] / l.length; } for (const i of l) c.r = Math.max(c.r, Math.hypot(P[i * 4] - c.x, P[i * 4 + 1] - c.y, P[i * 4 + 2] - c.z) + P[i * 4 + 3]); return c; });
      this.sets.push({ m, M, C, D, P, cell, chunks, far: 0 }); let far = 0; for (let i = 0; i < L.length; i++) far = Math.max(far, D[i * 4 + 2]); this.sets[this.sets.length - 1].far = far;
    }
    this.last = new THREE.Matrix4(); this.last.elements[0] = NaN;
  }

  update(camera, V = null) {
    camera.updateMatrixWorld(); _p.copy(camera.projectionMatrix); _p.elements[0] *= 0.9; _p.elements[5] *= 0.9; _m.multiplyMatrices(_p, camera.matrixWorldInverse); if (_m.equals(this.last) && this.free === V?.free) return; this.last.copy(_m); this.free = V?.free; _f.setFromProjectionMatrix(_m);
    const cam = camera.position, zoom = 1; void zoom;
    for (const s of this.sets) {
      let n = 0; const cap = s.m.instanceMatrix.count, { M, C, D, P, chunks } = s, mA = s.m.instanceMatrix.array, cA = s.m.instanceColor.array, dA = s.cell.array;
      for (const c of chunks) c.d = Math.hypot(cam.x - c.x, cam.y - c.y, cam.z - c.z); const list = chunks.filter((c) => c.d - c.r < s.far).sort((a, b) => a.d - b.d);
      for (const c of list) {
        _s.center.set(c.x, c.y, c.z); _s.radius = c.r; if (!_f.intersectsSphere(_s) || (V && !V.sees(c.x, c.y, c.z, c.r))) continue;
        for (const i of c.l) {
          if (n >= cap) break; const o = i * 4, d = Math.hypot(cam.x - P[o], cam.y - P[o + 1], cam.z - P[o + 2]); if (d > D[o + 2]) continue; _s.center.set(P[o], P[o + 1], P[o + 2]); _s.radius = P[o + 3]; if (!_f.intersectsSphere(_s)) continue;
          mA.set(M.subarray(i * 16, i * 16 + 16), n * 16); cA.set(C.subarray(i * 3, i * 3 + 3), n * 3); dA.set(D.subarray(o, o + 4), n * 4); n++;
        }
      }
      s.m.count = n; if (n) for (const [at, k] of [[s.m.instanceMatrix, 16], [s.m.instanceColor, 3], [s.cell, 4]]) { at.clearUpdateRanges(); at.addUpdateRange(0, n * k); at.needsUpdate = true; }
    }
  }
}
void roadDist; void LAKE;
