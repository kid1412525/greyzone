// ============================================================
// GREYZONE — 灰沢ダム: art kit.
//  • Materials: tintable PBR surfaces (dam concrete, mossy wall, rock, painted steel, river gravel, bark)
//    registered into World.M (so World.B / wall() can use them: vertex colour = per-box tint),
//    the blended ground (forest floor + rock + gravel by vertex weights), the dam face with a
//    large "macro" weathering map (lift lines, joints, rain streaks, efflorescence, algae), water.
//  • Geometry: one merged, textured, vertex-coloured mesh per material and region for everything
//    that is not an axis-aligned box (slopes, pipes, rails, gates, lattice…), a sign atlas and
//    instanced vegetation (cedars, ferns, boulders).
// Nothing here adds collision: that stays with World.B() boxes in the map files.
// ============================================================
import * as THREE from 'three';
import { canvasTexture, clamp, lerp, glowTexture } from '../utils.js';
import { createNoise2D, mulberry32 } from '../noise.js';
import { registerSurface, surfacesPBR } from '../surfaces.js';
import { patchRoad } from './dam-road.js';
import { fallMaterial } from './dam-water.js';
import { finishMats, buildBuckets } from './dam-finish.js';
import { rutMaterial } from './dam-ruts.js';
import { groundMat, rockMat, loadGround, setGroundLow, patchAir, GU } from './dam-ground.js';
import { STORY, EMBOSS, patchSilt } from './dam-grime.js';

const GO = '"Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic","Meiryo",sans-serif';
const PI = Math.PI;
const ROOT = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'textures/';
const SIGN_COLS = 7, SIGN_ROWS = 32, SIGN_PX = 3584, SIGN_PY = 4096;   // 224 cells of 512 × 128 px

// ------------------------------------------------------------ canvas textures
function speckle(seed, base, { size = 256, amp = 0.16, streak = 0, tint = null, lines = null } = {}) {
  const R = mulberry32(seed), nz = createNoise2D(seed);
  return canvasTexture(size, (c, W, H) => {
    const img = c.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const a = (x / W) * PI * 2, b = (y / H) * PI * 2;
      let s = nz(Math.cos(a) * 1.3 + Math.sin(b), Math.sin(a) * 1.3 + Math.cos(b)) * 0.6 + nz(Math.cos(a) * 4 + 9, Math.sin(b) * 4) * 0.4;
      let k = 1 + s * amp + (R() - 0.5) * amp * 0.7;
      if (lines) k *= lines(x, y, W, H);
      const i = (y * W + x) * 4;
      img.data[i] = clamp(base[0] * k, 0, 255); img.data[i + 1] = clamp(base[1] * k, 0, 255); img.data[i + 2] = clamp(base[2] * k, 0, 255); img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    for (let i = 0; i < streak; i++) { const x = R() * W, g = c.createLinearGradient(0, 0, 0, H * (0.3 + R() * 0.7)); g.addColorStop(0, `rgba(${tint || '40,36,28'},${0.08 + R() * 0.14})`); g.addColorStop(1, `rgba(${tint || '40,36,28'},0)`); c.fillStyle = g; c.fillRect(x, 0, 2 + R() * 9, H); }
  });
}


/**
 * Weathering atlas multiplied over the dam concrete (neutral = 160 grey).
 *  v 0…0.72: the downstream face (u = along the crest, v up the slope); the middle third is the spillway chute.
 *  v 0.75…1: a generic vertical wall strip (upstream face, piers, towers, training walls).
 */
function damMacro() {
  const R = mulberry32(60311);
  return canvasTexture(2048, (c, W, H) => {
    c.fillStyle = 'rgb(160,160,158)'; c.fillRect(0, 0, W, H);
    const fy0 = H * 0.28, fH = H * 0.72;            // face occupies canvas y fy0…H (canvas y grows downwards = down the slope)
    const mPerPxX = 140 / W, lifts = 28;            // 42 m of slope ÷ 1.5 m lifts
    // lifts: each pour has its own tone
    for (let i = 0; i < lifts; i++) { const y = fy0 + (i / lifts) * fH; const t = 150 + R() * 22; c.fillStyle = `rgba(${t},${t},${t - 3},0.55)`; c.fillRect(0, y, W, fH / lifts + 1); }
    // blocks: contraction joints every 15 m, alternate blocks slightly different
    const joints = []; for (let x = -70; x <= 70; x += 14) joints.push(((x + 70) / 140) * W);
    joints.forEach((x, i) => { if (i % 2) { c.fillStyle = 'rgba(120,116,108,0.10)'; c.fillRect(x, fy0, W / 10, fH); } });
    // broad damp patches + algae towards the toe and the abutments
    for (let i = 0; i < 90; i++) {
      const x = R() * W, y = fy0 + (0.35 + R() * 0.65) * fH, r = 30 + R() * 120;
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${58 + R() * 20},${70 + R() * 20},${48 + R() * 12},${0.1 + R() * 0.16})`); g.addColorStop(1, 'rgba(60,70,50,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const down = c.createLinearGradient(0, fy0, 0, H); down.addColorStop(0, 'rgba(70,74,60,0)'); down.addColorStop(0.55, 'rgba(70,74,60,0.05)'); down.addColorStop(1, 'rgba(46,56,40,0.5)');
    c.fillStyle = down; c.fillRect(0, fy0, W, fH);
    // rain streaks from the crest (drain scuppers every ~4 m bleed dark, the rest is fine streaking)
    const streak = (x, y0, len, wd, rgb, a) => { const g = c.createLinearGradient(0, y0, 0, y0 + len); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.6, `rgba(${rgb},${a * 0.45})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - wd / 2, y0, wd, len); };
    for (let i = 0; i < 520; i++) streak(R() * W, fy0 + R() * fH * 0.5, 30 + R() * 260, 1.5 + R() * 5, '52,50,44', 0.06 + R() * 0.16);
    for (let x = 12; x < W; x += 58) { streak(x + R() * 8, fy0, 220 + R() * 420, 7 + R() * 9, '40,40,34', 0.3 + R() * 0.22); streak(x + 3 + R() * 6, fy0 + 20, 120 + R() * 260, 3, '28,30,24', 0.3); }
    // lift lines (dark seam + white efflorescence weeping below some of them)
    for (let i = 1; i < lifts; i++) {
      const y = fy0 + (i / lifts) * fH;
      c.fillStyle = 'rgba(46,44,40,0.42)'; c.fillRect(0, y - 1, W, 2);
      c.fillStyle = 'rgba(235,235,225,0.10)'; c.fillRect(0, y + 1, W, 1.5);
      for (let k = 0; k < 16; k++) if (R() < 0.5) { const x = R() * W, wd = 6 + R() * 50; for (let s = 0; s < wd; s += 2 + R() * 3) streak(x + s, y, 12 + R() * 70, 1.5 + R() * 2.5, '238,236,224', 0.12 + R() * 0.3); }
    }
    // contraction joints: dark line, leaking white-and-rust curtain
    for (const x of joints) {
      c.fillStyle = 'rgba(36,34,30,0.6)'; c.fillRect(x - 1.2, fy0, 2.4, fH);
      for (let k = 0; k < 9; k++) { const y = fy0 + R() * fH * 0.9; streak(x + (R() - 0.5) * 10, y, 60 + R() * 200, 4 + R() * 12, R() < 0.3 ? '150,96,56' : '236,234,222', 0.14 + R() * 0.24); }
    }
    // spillway chute (x −14…14): scoured, darker, black algae and white scale where the water runs
    const sx0 = ((-14 + 70) / 140) * W, sx1 = ((14 + 70) / 140) * W;
    c.fillStyle = 'rgba(70,74,66,0.38)'; c.fillRect(sx0, fy0, sx1 - sx0, fH);
    for (let i = 0; i < 260; i++) streak(sx0 + R() * (sx1 - sx0), fy0 + R() * fH * 0.3, 200 + R() * 520, 2 + R() * 9, R() < 0.35 ? '232,232,222' : '30,36,30', 0.12 + R() * 0.3);
    // tie-rod holes / form bolt pattern
    c.fillStyle = 'rgba(40,38,34,0.35)';
    for (let i = 0; i < lifts; i++) for (let x = 6; x < W; x += 22) c.fillRect(x + (i % 2) * 11, fy0 + ((i + 0.5) / lifts) * fH, 2, 2);
    // ---- generic wall strip (canvas y 0…0.25 H): top edge = top of wall
    const gH = H * 0.25;
    for (let i = 0; i < 700; i++) streak(R() * W, R() * gH * 0.4, 20 + R() * gH * 0.8, 1.5 + R() * 6, R() < 0.18 ? '236,234,222' : R() < 0.25 ? '140,90,52' : '48,46,40', 0.08 + R() * 0.22);
    for (let y = gH / 6; y < gH; y += gH / 6) { c.fillStyle = 'rgba(46,44,40,0.35)'; c.fillRect(0, y, W, 1.5); }
    const gd = c.createLinearGradient(0, 0, 0, gH); gd.addColorStop(0, 'rgba(40,40,34,0.28)'); gd.addColorStop(0.15, 'rgba(40,40,34,0)'); gd.addColorStop(0.7, 'rgba(50,60,42,0)'); gd.addColorStop(1, 'rgba(44,56,38,0.5)');
    c.fillStyle = gd; c.fillRect(0, 0, W, gH);
    c.fillStyle = 'rgb(160,160,158)'; c.fillRect(0, gH - 2, W, 4 + H * 0.03);   // gutter between the two regions
  }, { w: 2048, h: 1024 });
}

/** Chain-link mesh: 5 cm diamonds of 4 mm wire, drawn in the shader and averaged over each pixel (thin wires close by, an even veil far off, no moiré). uv = half metres. */
function wireMat() {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, metalness: 0.35, color: '#b4bab6', transparent: true, depthWrite: false }); m.defines = { USE_UV: '' };
  m.customProgramCacheKey = () => 'dmWire'; m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      float wrI(float t, float d) { return floor(t) * d + min(fract(t), d); }
      float wrP(float x, float d) { float f = max(fwidth(x), 1e-4) * 1.15; return clamp((wrI(x + f * 0.5, d) - wrI(x - f * 0.5, d)) / f, 0.0, 1.0); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p = vUv * 0.5 / 0.0707; float a = wrP(p.x + p.y, 0.085), b = wrP(p.x - p.y, 0.085); diffuseColor.a = 1.0 - (1.0 - a) * (1.0 - b); if (diffuseColor.a < 0.004) discard; }`); };
  return m;
}

// ------------------------------------------------------------ materials (created once, shared by rebuilds)
// 灯りの丸の霞み。M は区域をまたいで残るので、区域 (w) が見える所で関数を作ると古いダムが丸ごと残る: ここに置く。
const poolFog = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', '#ifdef USE_FOG\n gl_FragColor.rgb *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);\n#endif'); }, poolKey = () => 'dm_pool';
let MATS = null;
function loadTex(set, file, srgb) {
  const t = new THREE.TextureLoader().load(ROOT + set + '/' + file + '.jpg');
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function kitMats(w) {
  if (MATS) return MATS;
  const std = (map, o = {}) => new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, ...o });
  const M = {
    conc: std(speckle(11, [168, 166, 158], { streak: 10 })),
    mossy: std(speckle(12, [150, 152, 140], { streak: 26, tint: '52,66,40' })),
    gal: std(speckle(18, [160, 160, 154], { streak: 8 })), galst: std(speckle(14, [200, 200, 200], { amp: 0.08, streak: 14, tint: '110,60,28' }), { roughness: 0.55, metalness: 0.35 }), galso: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05, side: THREE.DoubleSide }),
    stone: std(speckle(13, [128, 124, 116], { amp: 0.34 }), { roughness: 0.95 }),
    siding: std(speckle(31, [104, 82, 66], { amp: 0.2, lines: (x, y, W, H) => ((y % (H / 8)) < 3 ? 0.55 : 1) })),
    cedar: std(speckle(37, [128, 108, 84], { amp: 0.16, lines: (x, y, W) => ((x % (W / 8)) < 2 ? 0.55 : 1) })),
    plank: std(speckle(32, [150, 104, 62], { amp: 0.18, lines: (x, y, W, H) => ((y % (H / 8)) < 2 ? 0.6 : 1) })),
    tatami: std(speckle(33, [160, 148, 104], { amp: 0.12, lines: (x, y) => (y % 4 < 2 ? 0.94 : 1) })),
    slate: std(speckle(34, [140, 134, 128], { amp: 0.12, lines: (x, y, W) => 0.75 + 0.25 * Math.abs(Math.sin((x / W) * PI * 8)) })),
    kawara: std(speckle(35, [92, 94, 98], { amp: 0.14, lines: (x, y, W, H) => ((y % (H / 6)) < 4 ? 0.5 : 1) * (0.8 + 0.2 * Math.abs(Math.sin((x / W) * PI * 10))) })),
    plaster: std(speckle(36, [188, 184, 176], { amp: 0.07, streak: 6 })),
    steel: std(speckle(14, [200, 200, 200], { amp: 0.08, streak: 14, tint: '110,60,28' }), { roughness: 0.55, metalness: 0.45 }),
    gravel: std(speckle(15, [150, 146, 136], { amp: 0.4 })),
    bark: std(speckle(16, [142, 122, 102], { amp: 0.3, lines: (x, y, W) => 0.78 + 0.22 * Math.abs(Math.sin((x / W) * PI * 14)) })),
    face: std(speckle(17, [168, 166, 158], { streak: 0 })),
    roof: std(speckle(19, [205, 205, 205], { amp: 0.1, streak: 8, tint: '96,52,24', lines: (x, y, W) => 0.8 + 0.2 * Math.abs(Math.sin((x / W) * PI * 16)) }), { roughness: 0.6, metalness: 0.3 }),
    wood: std(speckle(20, [150, 118, 82], { amp: 0.22, lines: (x, y, W, H) => ((y % (H / 6)) < 3 ? 0.6 : 1) * (0.9 + 0.1 * Math.sin(x * 0.2)) })),
    road: new THREE.MeshStandardMaterial({ map: speckle(21, [74, 74, 76], { amp: 0.3 }), vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    mark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }),
    far: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), rut: rutMaterial(),
    wire: wireMat(),
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide }),
    card: std(speckle(41, [205, 200, 190], { amp: 0.1, streak: 4 })), cloth: std(speckle(42, [212, 208, 200], { amp: 0.16, lines: (x, y) => ((x + y) % 4 < 2 ? 0.95 : 1) }), { roughness: 1 }),
    car: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12, side: THREE.DoubleSide }),
    carold: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08, side: THREE.DoubleSide }),      // paint of the cars left behind: moss, needles, rust
    puddleIn: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),      // water on a floor under strip lights
    puddle: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, envMapIntensity: 1.1 }),
    skylight: new THREE.MeshBasicMaterial({ vertexColors: true }), cglass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.17, metalness: 0, side: THREE.DoubleSide }),      // cglass = car windows: enough sky in them to read as glass
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.6, side: THREE.DoubleSide, envMapIntensity: 1.6 }),
    // indoor finishes: painted concrete floor (power station), 30 cm vinyl tiles (offices)
    epoxy: std(canvasTexture(512, (c, W, H) => { const R = mulberry32(51); c.fillStyle = 'rgb(206,206,202)'; c.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { const v = 192 + R() * 26; c.fillStyle = `rgba(${v},${v},${v - 3},0.5)`; c.fillRect(R() * W, R() * H, 1 + R() * 1.6, 1 + R() * 1.6); } for (let i = 0; i < 9; i++) { const x = R() * W, y = R() * H, a = (R() - 0.5) * 0.5 + (i % 2) * 1.57, l = 60 + R() * 150, b = (R() - 0.5) * 40; for (let j = 0; j < 5; j++) { c.strokeStyle = `rgba(60,58,50,${0.02 + R() * 0.045})`; c.lineWidth = 1 + R() * 3.5; const o = (R() - 0.5) * 9; c.beginPath(); c.moveTo(x - Math.sin(a) * o, y + Math.cos(a) * o); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 - Math.sin(a) * (o + b), y + Math.sin(a) * l * 0.5 + Math.cos(a) * (o + b), x + Math.cos(a) * l - Math.sin(a) * o, y + Math.sin(a) * l + Math.cos(a) * o); c.stroke(); } } for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(110,106,96,${0.1 + R() * 0.25})`; const s = 0.8 + R() * 2.4; c.fillRect(R() * W, R() * H, s * (1 + R() * 2), s); } for (let i = 0; i < 26; i++) { const x = R() * W, y = R() * H, r = 5 + R() * 20, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(48,44,36,${0.08 + R() * 0.2})`); g.addColorStop(0.7, 'rgba(48,44,36,0.05)'); g.addColorStop(1, 'rgba(48,44,36,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } }), { roughness: 0.36 }),
    ptile: std(canvasTexture(512, (c, W, H) => { const R = mulberry32(77); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const v = 176 + R() * 26 - ((i + j) & 1 ? 16 : 0); c.fillStyle = `rgb(${v},${v - 6},${v - 18})`; c.fillRect(i * 64, j * 64, 64, 64); c.fillStyle = 'rgba(40,36,28,0.5)'; c.fillRect(i * 64, j * 64, 64, 1.2); c.fillRect(i * 64, j * 64, 1.2, 64); } for (let i = 0; i < 260; i++) { c.strokeStyle = `rgba(50,44,34,${R() * 0.16})`; c.lineWidth = 0.6 + R() * 1.6; c.beginPath(); const x = R() * W, y = R() * H; c.moveTo(x, y); c.lineTo(x + (R() - 0.5) * 70, y + (R() - 0.5) * 70); c.stroke(); } for (let i = 0; i < 40; i++) { const x = R() * W, y = R() * H, r = 10 + R() * 60, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(60,52,38,${0.06 + R() * 0.12})`); g.addColorStop(1, 'rgba(60,52,38,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } }), { roughness: 0.6 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  const Rg = registerSurface;
  Rg(M.conc, 'dam_concrete', { tint: 1.25 });
  Rg(M.face, 'dam_concrete', { tint: 1.25 });
  Rg(M.mossy, 'mossy_wall', { tint: 1.15 });
  Rg(M.gal, 'dam_concrete', { tint: 1.2, normal: 0.55 }); Rg(M.galst, 'steel_paint', { tint: 2.9, metal: 0.12, normal: 0.8 });
  Rg(M.stone, 'stone_wall', { tint: 1.7 });
  Rg(M.siding, 'plank_siding', { tint: 2.75 });
  Rg(M.cedar, 'cedar_wall', { tint: 1.9 });
  Rg(M.plank, 'plank_floor', { tint: [1.35, 2.2, 4.0] });
  Rg(M.tatami, 'tatami', { tint: 1.1 });
  Rg(M.slate, 'slate_roof', { tint: 1.15 });
  Rg(M.kawara, 'kawara', { tint: [1.5, 1.6, 2.2] });
  Rg(M.plaster, 'plaster', { tint: [1.45, 1.6, 1.66], normal: 0.25 });
  Rg(M.steel, 'steel_paint', { tint: 2.9, metal: 0.12, normal: 0.8 });
  Rg(M.gravel, 'gravel', { tint: 0.9 });
  Rg(M.bark, 'sugi_bark', { tint: [2.6, 3.0, 3.6] });
  Rg(M.roof, 'metal', { tint: 2.0, metal: 0.3 });
  Rg(M.wood, 'wood', { tint: 1.6 });
  Rg(M.road, 'asphalt', { uvm: 6, tint: [3.2, 3.14, 3.04] });
  patchDirt(M.car); patchDirt(M.carold, 1.5, 1, true); patchDirt(M.glass); patchDirt(M.cglass, 0.3); { const f = M.cglass.onBeforeCompile; M.cglass.onBeforeCompile = (sh, r) => { f(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor = vec3(0.07);').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n { vec3 wR = reflect(-inverseTransformDirection(geometryViewDir, viewMatrix), inverseTransformDirection(normal, viewMatrix)); float az = atan(wR.z, wR.x), ln = 0.34 + 0.08 * sin(az * 5.0 + 0.6) + 0.045 * sin(az * 17.0 + 1.7) + 0.03 * sin(az * 41.0) + 0.02 * sin(az * 97.0); float tr = 0.62 + 0.2 * sin(az * 61.0 + 2.0) * sin(az * 23.0) + 0.18 * sin(wR.y * 26.0 + az * 9.0); vec3 low = (iblIrradiance + irradiance * 0.25) * RECIPROCAL_PI * mix(vec3(1.05, 1.0, 0.9), vec3(0.5, 0.58, 0.46) * tr, smoothstep(-0.2, 0.02, wR.y)); radiance = mix(low * 1.5 + radiance * 0.2, radiance * 1.75, smoothstep(ln - 0.05, ln + 0.05, wR.y)); }'); }; M.cglass.customProgramCacheKey = () => 'dm_cglass'; } patchDirt(M.epoxy, 0.22, 4.3);
  M.cglassT = M.cglass.clone(); M.cglassT.onBeforeCompile = M.cglass.onBeforeCompile; { const k = M.cglass.customProgramCacheKey; M.cglassT.customProgramCacheKey = () => k.call(M.cglass) + 'T'; } Object.assign(M.cglassT, { transparent: true, opacity: 0.6, depthWrite: false });
  patchWeather(M.mossy); patchGallery(M.gal); patchTubes(M.galst); patchTubes(M.galso);
  patchSlab(M.conc); patchRoad(M.road); patchRoad(M.mark, true);
  // dam face: weathering atlas multiplied over the tiling concrete
  M.macroTex = damMacro(); M.macroTex.wrapS = M.macroTex.wrapT = THREE.ClampToEdgeWrapping;
  patchMacro(M.face, M.macroTex);
  for (const m of [M.conc, M.face, M.mossy, M.gal]) {      // the scans are yellow-brown; Japanese dam concrete is grey (rust and moss keep their colour)
    const f = m.onBeforeCompile, key = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : () => 'std';
    m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { vec3 q = diffuseColor.rgb; float hi = max(q.r, max(q.g, q.b)), lo = min(q.r, min(q.g, q.b)), sa = (hi - lo) / max(hi, 1e-4); diffuseColor.rgb = mix(q, dot(q, vec3(0.3, 0.55, 0.15)) * vec3(1.0, 1.0, 0.985), 0.58 * (1.0 - smoothstep(0.45, 0.72, sa))); }'); }; m.customProgramCacheKey = () => key.call(m) + '+grey';
  }
  for (const m of [M.steel, M.solid, M.plaster, M.wood, M.card]) patchSilt(m, GU.tNi, VWP);
  { const out = new Set(['siding', 'cedar', 'tatami', 'slate', 'kawara', 'roof', 'stone', 'far', 'rut', 'bark', 'car', 'carold', 'cglass', 'cglassT', 'puddle'].map((k) => M[k])); for (const m of Object.values(M)) if (m.isMeshStandardMaterial) patchAir(m, !out.has(m)); }
  // ground, boulders: layered texture arrays (dam-ground.js)
  M.ground = groundMat(); M.boulder = rockMat(); M.deadwood = rockMat(true); loadGround(w.quality?.pbr === false);
  Object.assign(M, { fin: finishMats().fin, print: finishMats().print }); patchSilt(M.fin, GU.tNi, VWP);   // indoor finishes and printed matter (dam-finish.js)
  { const m = M.puddleIn; m.customProgramCacheKey = () => 'dmPuddleIn'; m.onBeforeCompile = (sh) => {      // deep in the middle, then a wet rim without a mirror, then nothing; the outline follows the unevenness of the floor
    sh.uniforms.tNz = GU.tNz; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vPd; varying float vPr;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vPd = (modelMatrix * vec4(position, 1.0)).xyz; vPr = uv.x;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vPd; varying float vPr; uniform sampler2D tNz; float pdW;').replace('#include <color_fragment>', '#include <color_fragment>\n { float n = texture2D(tNz, vPd.xz * 0.42).x * 0.62 + texture2D(tNz, vPd.zx * 1.9).y * 0.38, q = vPr + (n - 0.5) * 0.9; pdW = smoothstep(0.8, 0.7, q); diffuseColor.a = mix(0.42 * smoothstep(1.0, 0.8, max(q, vPr)), 0.74, pdW); if (diffuseColor.a < 0.01) discard; }').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.7, roughnessFactor, pdW);'); }; }
  M.flow = fallMaterial();   // small outfalls (dam-water.js)
  MATS = M;
  return M;
}

/** Dust and rain marks on paint / glass: world-space noise, thicker on top faces and near the ground. */
function patchDirt(mat, k = 1, f = 1, old = false) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tNz = GU.tNi;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWn; varying float vHt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * normal); vHt = uv.x;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWn; varying float vHt; uniform sampler2D tNz; float dirtK;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float a = texture2D(tNz, vWp.xz * ${(0.23 * f).toFixed(3)} + vWp.y * 0.31).y, b = texture2D(tNz, vec2((vWp.x + vWp.z) * 0.9, (vWp.y + vWp.x - vWp.z) * ${f > 1 ? '0.9' : '0.0'} + vWp.y * 0.33)).w; dirtK = ${k.toFixed(2)} * ( clamp((a * 0.5 + b * 0.5 - 0.42) * 0.55, 0.0, 0.3) + max(vWn.y, 0.0) * (0.12 + 0.22 * a)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.115, 0.088), dirtK);${old ? `
          float up = smoothstep(0.3, 0.85, vWn.y), n1 = texture2D(tNz, vWp.xz * 0.83 + 0.3).x * 0.6 + texture2D(tNz, vWp.xz * 3.3).z * 0.4, fn = texture2D(tNz, vWp.xz * 9.7).w, ms = smoothstep(0.42, 0.72, n1 + (fn - 0.5) * 0.22) * up, lf = smoothstep(0.73, 0.76, texture2D(tNz, vec2(vWp.x * 3.1 + vWp.z, vWp.z * 4.3 - vWp.x * 0.7) + vWp.y).w) * smoothstep(0.4, 0.62, texture2D(tNz, vWp.xz * 0.6 + 0.7).y) * up, low = smoothstep(0.62, 0.24, vHt), rn = texture2D(tNz, vec2(vWp.x + vWp.z, vWp.y * 1.6) * 0.61).z * 0.62 + texture2D(tNz, vec2(vWp.x - vWp.z, vWp.y) * 2.7).w * 0.38, ru = smoothstep(0.7 - low * 0.2, 0.78 - low * 0.14, rn) * (1.0 - up);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.095, 0.066), smoothstep(0.55, 0.2, vHt + (fn - 0.5) * 0.25) * 0.55 * (1.0 - up)); diffuseColor.rgb *= 0.86 + 0.28 * texture2D(tNz, vec2(vWp.x + vWp.z, vWp.y * 0.12) * 1.9).y * (1.0 - up);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.058, 0.022), ru * 0.72); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.035, 0.05, 0.014), vec3(0.1, 0.105, 0.03), texture2D(tNz, vWp.xz * 6.1).y), ms * 0.92); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.085, 0.045, 0.022), vec3(0.19, 0.105, 0.045), fn), lf * 0.9); dirtK = max(dirtK, max(ms, max(lf, ru)));` : ''} }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.95, dirtK);');
  };
  mat.customProgramCacheKey = () => 'dm_dirt' + k + '_' + f + (old ? 'o' : '');
}

/** Board-marked concrete on walls, trowelled and stained on everything that is walked on. */
function patchSlab(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tNz = GU.tNi; sh.uniforms.uWet = GU.uWet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWn; uniform sampler2D tNz; uniform float uWet; float slabK, slabN, slabF = 0.0;' + STORY)
      .replace('#include <map_fragment>', `vec3 wBase = diffuseColor.rgb;\n#include <map_fragment>
        { slabK = smoothstep(0.7, 0.85, vWn.y); vec4 a = texture2D(tNz, vWp.xz / 11.0), b = texture2D(tNz, vWp.xz / 3.1 + 0.37), c = texture2D(tNz, vWp.xz / 0.62); slabN = a.y * 0.3 + b.z * 0.35 + c.w * 0.35;
          float damp = smoothstep(0.52, 0.8, a.x * 0.55 + b.y * 0.45), spot = smoothstep(0.7, 0.84, b.x * 0.5 + b.z * 0.5); vec3 sl = diffuse * vec3(0.268, 0.254, 0.232) * (0.74 + 0.52 * slabN) * mix(1.0, 0.72, damp) * mix(1.0, 0.7, spot); diffuseColor.rgb = mix(diffuseColor.rgb, sl, slabK) * mix(1.0, 0.62, uWet * step(0.0, vWn.y) * slabK);
          float ol = oldLine(vWp);
          if (vWn.y < 0.72) { vec3 N = normalize(vWn); vec3 lo = wBase * texture2D(map, vMapUv, 7.0).rgb; diffuseColor.rgb = story(mix(lo, diffuseColor.rgb, ol < -50.0 ? 0.62 : 0.4), onWall(vWp, N), ol < -50.0 ? -99.0 : vWp.y - ol, wallSeed(vWp, N), smoothstep(0.7, 0.85, -N.y), ol < -50.0 ? 0.8 : 1.0); }
          else if (ol > -50.0 && vWp.y < ol) {      // a floor that was under water: silt, thick where nobody walks, scraped off along the ways, and it never dries
            vec4 q = texture2D(tNz, vWp.xz / 6.7 + 0.19), r = texture2D(tNz, vWp.xz / 1.9 + 0.53), z = texture2D(tNz, vWp.xz / vec2(0.34, 0.41)); float th = q.x * 0.5 + r.y * 0.32 + z.z * 0.18, silt = smoothstep(0.18, 0.86, th), wt = smoothstep(0.6, 0.4, q.y * 0.55 + r.x * 0.3 + z.y * 0.15); float rim = exp(-abs(th - 0.42) * 30.0) * 0.12;
            vec3 mud = mix(vec3(0.105, 0.095, 0.076), vec3(0.185, 0.168, 0.135), smoothstep(0.3, 0.8, r.w * 0.4 + z.w * 0.3 + q.w * 0.3)); diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.86, 0.83, 0.76), mud, silt * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.148, 0.108), rim * 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.07, 0.024), smoothstep(0.58, 0.86, q.z * 0.6 + r.z * 0.4) * 0.3); diffuseColor.rgb *= mix(1.0, 0.84, wt);
            slabF = smoothstep(0.3, 0.8, wt); sHgt = (th * 0.006 + z.w * 0.0007) * (1.0 - wt); } }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, nonPerturbedNormal, slabK * 0.93)); ' + EMBOSS)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(roughnessFactor, mix(0.86, 0.35, uWet * smoothstep(0.45, 0.6, slabN)), slabK), 0.42, sWet * 0.7); if (slabF > 0.0 || (vWn.y > 0.72 && oldLine(vWp) > -50.0 && vWp.y < oldLine(vWp))) roughnessFactor = mix(max(roughnessFactor, 0.62), 0.5, slabF);')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n if (oldLine(vWp) > -50.0 && !(abs(vWp.x) < 15.4 && vWp.z < 11.0)) { radiance = vec3(dot(radiance, vec3(0.33))) * 0.3; iblIrradiance *= 0.3; }\n if (vWp.z > 12.0 && vWp.z < 15.85 && vWp.y > 3.9 && vWp.y < 6.45 && abs(abs(vWp.x) - 20.0) < 1.02) { float enc = mix(0.42, 0.06, smoothstep(12.0, 15.5, vWp.z)); irradiance *= enc; iblIrradiance *= enc; radiance *= enc; }');
  };
  mat.customProgramCacheKey = () => 'dm_slab2';
}

const VWP = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * normal);'); };
/**
 * Old exposed concrete (parapets, piers, plinths): the scanned moss is only a tone; what one sees are the pour joints every 2.5 m, the lift line
 * at half height, thin rust runs under the rail posts and dark rain marks from the top edge. All in world metres, so it stays sharp close up.
 */
function patchWeather(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tNz = GU.tNi; sh.uniforms.uWet = GU.uWet; VWP(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWn; uniform sampler2D tNz; uniform float uWet; float wthR = 0.0;' + STORY)
      .replace('#include <map_fragment>', `vec3 wBase = diffuseColor.rgb;\n#include <map_fragment>
        float ol = vWn.y > 0.72 ? -99.0 : oldLine(vWp); if (ol > -50.0) { vec3 N = normalize(vWn), lo = wBase * texture2D(map, vMapUv, 7.0).rgb; lo = mix(vec3(dot(lo, vec3(0.3, 0.55, 0.15))) * vec3(1.02, 1.0, 0.95), lo, 0.35); diffuseColor.rgb = story(lo * 1.12, onWall(vWp, N), vWp.y - ol, wallSeed(vWp, N), smoothstep(0.7, 0.85, -N.y), 1.0); }
        else { vec3 lo = wBase * texture2D(map, vMapUv, 7.0).rgb; float top = smoothstep(0.6, 0.85, vWn.y), side = 1.0 - smoothstep(0.35, 0.7, abs(vWn.y)); diffuseColor.rgb = mix(lo, diffuseColor.rgb, 0.36);
          vec2 p = vec2(abs(vWn.x) > abs(vWn.z) ? vWp.z : vWp.x, vWp.y), fw = fwidth(p); vec4 a = texture2D(tNz, p / vec2(9.0, 7.0)), b = texture2D(tNz, vec2(p.x / 1.7, p.y / 11.0) + 0.17), c = texture2D(tNz, p / 0.9);
          float t = a.x * 0.5 + texture2D(tNz, vWp.xz / 4.1).y * 0.5; diffuseColor.rgb *= 0.9 + 0.34 * (t - 0.5) + 0.12 * (c.z - 0.5);
          float near = 1.0 - smoothstep(0.03, 0.12, max(fw.x, fw.y)), jx = abs(fract(p.x / 2.5 + 0.5) - 0.5) * 2.5, jy = abs(fract(p.y / 0.45 + 0.5) - 0.5) * 0.45, ln = max(1.0 - smoothstep(0.004, 0.011 + fw.x, jx), (1.0 - smoothstep(0.002, 0.006 + fw.y, jy)) * 0.55 * step(0.3, a.w)) * near * side;
          float run = smoothstep(0.55, 0.74, b.z * 0.6 + b.w * 0.4) * side, rx = abs(fract((p.x - 0.35) / 2.5 + 0.5) - 0.5) * 2.5, rust = side * smoothstep(0.05 + 0.05 * b.w, 0.0, rx + (c.y - 0.5) * 0.03) * smoothstep(0.35, 0.6, a.z + 0.12);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.42, 0.37), run * 0.62); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.085, 0.035), rust * 0.6); diffuseColor.rgb *= 1.0 - 0.62 * ln;
          float ms = smoothstep(0.56, 0.72, a.y * 0.55 + c.y * 0.45) * (0.35 + 0.5 * top); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.085, 0.035), ms * 0.7);
          wthR = uWet * (0.5 + 0.5 * top); diffuseColor.rgb *= 1.0 - 0.4 * wthR; }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (vWn.y < 0.72 && oldLine(vWp) > -50.0) { normal = normalize(mix(normal, nonPerturbedNormal, 0.55)); ' + EMBOSS + ' }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.3, max(wthR, sWet) * 0.7);');
  };
  mat.customProgramCacheKey = () => 'dm_weather2';
}

/** Which lamps of the two inspection galleries still burn (12 pours of 4.83 m each). Few: bright pools with the dark between them. */
export const GAL_ON = { up: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1], lo: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0] };
/** Daylight stays outside: past the first metres of an adit the sky no longer reaches anything. */
const tubeLit = (sh) => {
  sh.uniforms.uEnc = GU.uEnc; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uEnc;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n { float enc = mix(0.2, uEnc, smoothstep(12.2, 15.5, vWp.z)); irradiance *= enc; iblIrradiance *= enc; radiance *= enc * 0.5; }');
};
/** Pipes, cabinets and cable of the galleries: below the old water line they are coated with silt. */
function patchTubes(mat) { mat.onBeforeCompile = (sh) => { VWP(sh); sh.uniforms.tNz = GU.tNi; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWn; uniform sampler2D tNz; float siltK;').replace('#include <color_fragment>', `#include <color_fragment>
    { float d = vWp.y - 4.94, n = texture2D(tNz, vec2(vWp.x + vWp.z, vWp.y) * 0.9).z, m = texture2D(tNz, vWp.xz * 2.1 + vWp.y).y; siltK = vWp.y > 12.0 ? 0.0 : smoothstep(0.03, -0.05, d + (n - 0.5) * 0.09) * (0.62 + 0.3 * m + 0.2 * max(vWn.y, 0.0)); float ru = vWp.y > 12.0 ? 0.0 : smoothstep(0.5, 0.0, d) * smoothstep(0.3, 0.85, n * 0.75 + m * 0.25) * step(0.0, d);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.7, 0.4, 0.2), ru * 0.7); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.046, 0.041, 0.03), vec3(0.066, 0.057, 0.041), m), min(siltK, 1.0)); }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.88, siltK);'); tubeLit(sh); }; mat.customProgramCacheKey = () => 'dm_tubes2'; }
/**
 * Concrete of the galleries. The section is unrolled (up the wall, over the vault), every pour has its own seed; at the joints between the pours lime has
 * grown into flowstone, stained by iron. Upper gallery: only the foot of the wall is dark. Lower gallery and adits: the old water line (dam-grime.js).
 */
function patchGallery(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tNz = GU.tNi; VWP(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWn; uniform sampler2D tNz; float galR, galF;' + STORY)
      .replace('#include <map_fragment>', `vec3 wBase = diffuseColor.rgb;\n#include <map_fragment>
        { vec3 lo = wBase * texture2D(map, vMapUv, 7.0).rgb; bool up = vWp.y > 12.0, adit = vWp.z < 31.985 && abs(vWp.x) > 18.8; float y0 = up ? 20.0 : 4.0, h = vWp.y - y0, fl = smoothstep(0.7, 0.9, vWn.y), v = smoothstep(0.35, 0.85, -vWn.y), ys = 1.78; diffuseColor.rgb = mix(lo, diffuseColor.rgb, h < -0.004 ? 0.0 : 0.4);
          float far = 0.0, hy = h < ys ? h : ys + 0.92 * acos(clamp(abs(vWp.z - 33.0), 0.0, 1.0)), sx = (vWp.x + 29.0) / 4.83333, bay, jx; vec2 p;
          if (adit) { p = vec2(vWp.z, abs(vWn.x) > 0.9 ? h : 3.4 - abs(abs(vWp.x) - 20.0)); hy = p.y; bay = floor((vWp.z - 13.0) / 4.6); jx = abs(fract((vWp.z - 13.0) / 4.6 + 0.5) - 0.5) * 4.6; bool wl = abs(vWn.x) > 0.9; float cx = abs(vWp.x) - 20.0; far = (vWp.x > 0.0 ? 2.0 : 5.0) + (wl ? sign(cx) * 0.7 : 0.0); if (!wl) p.y = 3.4 + cx; }
          else { float ar = 0.92 * acos(clamp(33.0 - vWp.z, -1.0, 1.0)); p = vec2(vWp.x + (h < ys && vWp.z > 33.0 ? 31.7 : 0.0), h < ys ? h : ys + ar); bay = floor(sx); jx = abs(fract(sx + 0.5) - 0.5) * 4.83333; }
          float s = sh1(bay + far * 13.0 + (up ? 3.0 : 40.0)) * 11.0, d = up ? h - 0.2 : vWp.y - 4.94; vec2 f2 = fwidth(p); float fw = max(f2.x, f2.y), near = 1.0 - smoothstep(0.02, 0.09, fw);
          sTone = adit ? far * 0.37 : up ? 0.13 : 0.57; vec3 c = story(diffuseColor.rgb * (0.96 + 0.08 * sh1(s)), p, d, s, v, 1.0);
          // flowstone: how much came out of this joint, how far it spread on the way down
          float am = sh1(bay + far * 5.0 + step(0.5, fract(sx)) + (up ? 11.0 : 71.0)), src = up ? 2.1 + am : 2.6; am = smoothstep(up ? 0.45 : 0.25, 1.0, am); vec4 W = mix(texture2D(tNz, vec2(p.x / 0.9, p.y / 5.6) + s), texture2D(tNz, p / 1.7 + s), smoothstep(0.0, 0.5, v)), Q = texture2D(tNz, p / 0.55 + s * 0.3), G2 = texture2D(tNz, p / vec2(1.9, 1.3) + s * 0.77);
          vec4 Q2 = texture2D(tNz, p / vec2(0.21, 0.3) + s * 0.9); 
          float spread = am * (0.05 + 0.2 * clamp((src - hy) / 2.0, 0.0, 1.0)), fs = smoothstep(-0.03, 0.2, spread - jx + (W.y - 0.5) * 0.4 * am + (Q.y - 0.5) * 0.34 * am + (Q2.x - 0.5) * 0.1) * step(0.02, am) * (1.0 - fl) * smoothstep(-0.05, 0.12, h); fs *= mix(1.0, 0.3, v);
          float rip = sin((p.y + (Q.x - 0.5) * 0.12 + (Q2.y - 0.5) * 0.02) * 82.0) * 0.5 + 0.5, cr2 = smoothstep(0.2, 0.75, Q.z * 0.5 + Q2.w * 0.5); vec3 lm = mix(vec3(0.27, 0.258, 0.222), vec3(0.17, 0.098, 0.048), smoothstep(0.5, 0.72, G2.y * 0.6 + W.x * 0.4)); lm = mix(lm, vec3(0.36, 0.35, 0.31), smoothstep(0.55, 0.75, Q.y * 0.6 + W.z * 0.4)) * (0.66 + 0.16 * rip * near + 0.36 * cr2); if (!up || adit) lm = mix(lm, lm * vec3(0.3, 0.27, 0.21), smoothstep(0.05, -0.08, d + (Q.z - 0.5) * 0.08)); fs *= 0.7 + 0.3 * cr2;
          c = mix(c, lm, fs * 0.86); sHgt = mix(sHgt, 0.004 + 0.0006 * rip + cr2 * 0.0011, fs); sWet = mix(sWet, 0.35 + 0.6 * smoothstep(0.5, 0.65, W.w), fs);
          c *= 1.0 - 0.45 * (1.0 - smoothstep(0.003, 0.009 + f2.x, jx)) * (1.0 - fs) * (1.0 - fl);
          // crown: a seep line along the middle of the vault
          if (!adit) { float cr = abs(vWp.z - 33.0 + (texture2D(tNz, vec2(vWp.x / 9.0, 0.3)).y - 0.5) * 0.22), ck = smoothstep(0.52, 0.66, texture2D(tNz, vec2(vWp.x / 7.0, 0.7)).x) * v; c = mix(c, vec3(0.5, 0.485, 0.42), ck * smoothstep(0.1, 0.015, cr) * 0.75); }
          // floor: one trodden grey, dirt in the corners where nobody steps, ochre slime by the gutter. How wet it is comes from the sheet of water on it (dam-wet.js)
          vec2 al = adit ? vWp.zx : vWp.xz; vec4 e = texture2D(tNz, al / vec2(7.3, 2.3) + 0.21), z = texture2D(tNz, vWp.xz / 0.7), z2 = texture2D(tNz, vWp.xz / 0.19); float ac = adit ? abs(abs(vWp.x) - 20.0) : abs(vWp.z - 33.1), ed = smoothstep(0.5, 0.98, ac + (e.w - 0.5) * 0.4 + (z.x - 0.5) * 0.16), pud = 0.6;
          vec3 f = diffuseColor.rgb * (up ? 0.74 : 0.62) * (0.88 + 0.24 * e.y) * (0.9 + 0.1 * z.w + 0.1 * z2.y); if (!up) f = mix(f, vec3(0.12, 0.108, 0.085), 0.4); f = mix(f, vec3(0.082, 0.072, 0.054) * (0.8 + 0.4 * z2.w), ed * 0.62); f = mix(f, vec3(0.13, 0.062, 0.024), smoothstep(32.6, 32.28, vWp.z + (z.x - 0.5) * 0.24) * smoothstep(0.45, 0.72, e.w * 0.5 + e.y * 0.5) * (adit ? 0.0 : 0.6)); f *= 1.0 - 0.4 * (1.0 - smoothstep(0.003, 0.009 + f2.x, jx));
          { vec3 q = mix(c, f, fl); float hi = max(q.r, max(q.g, q.b)), lo2 = min(q.r, min(q.g, q.b)), sa = (hi - lo2) / max(hi, 1e-4); diffuseColor.rgb = mix(q, dot(q, vec3(0.3, 0.55, 0.15)) * vec3(0.99, 1.0, 0.96), 0.62 * (1.0 - 0.7 * smoothstep(0.3, 0.7, sa))); } galF = pud * fl; galR = mix(mix(0.93, 0.4, sWet * 0.8), mix(0.72, 0.5, pud), fl); sHgt = mix(sHgt, z.w * 0.0016 * near * (1.0 - pud), fl); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, nonPerturbedNormal, max(sWet * 0.4, smoothstep(0.7, 0.9, vWn.y) * mix(0.75, 1.0, galF)))); ' + EMBOSS)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = galR;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vWp.y < (vWp.y > 12.0 ? 19.996 : 3.996) ? vec3(vColor) : vec3(0.7, 0.7, 0.675);');      // wall boxes and vault share one tone, the pours differ in the shader
    tubeLit(sh);
  };
  mat.customProgramCacheKey = () => 'dm_gallery3';
}

/** Multiply a large weathering map (second UV set `aMacro`) over a tiling MeshStandardMaterial. */
function patchMacro(mat, tex) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uMacro = { value: tex }; sh.uniforms.tNz = GU.tNi;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aMacro;\nvarying vec2 vMacro;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMacro = aMacro;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMacro, tNz;\nvarying vec2 vMacro; float fh(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 mk = texture2D(uMacro, vMacro).rgb; diffuseColor.rgb *= mk * 2.9;
          if (vMacro.y < 0.7205) {      // the face itself: fp = metres along the crest, metres down the slope. Pours of 1.5 m, blocks of 14 m, drain holes, lime under the joints
            vec2 fp = vec2(vMacro.x * 140.0, (0.72 - vMacro.y) / 0.72 * 45.0), fw = fwidth(fp); float li = floor(fp.y / 1.5), bl = floor(fp.x / 14.0), d = fract(fp.y / 1.5) * 1.5, fine = 1.0 - smoothstep(0.08, 0.4, fw.y);
            diffuseColor.rgb *= 1.0 + (fh(vec2(li, 3.0)) - 0.5) * 0.14 + (fh(vec2(li, bl + 9.0)) - 0.5) * 0.13;
            vec4 a = texture2D(tNz, vec2(fp.x / 1.9, li * 0.317 + fp.y / 40.0)), b = texture2D(tNz, vec2(fp.x / 7.7, li * 0.173)), c = texture2D(tNz, fp / 2.3);
            float len = 0.15 + 1.25 * smoothstep(0.4, 0.8, a.y), lime = smoothstep(0.5, 0.66, b.y * 0.55 + b.x * 0.45) * smoothstep(0.42, 0.7, a.z * 0.5 + a.w * 0.5) * smoothstep(len, len * 0.2, d) * smoothstep(0.0, 0.03, d);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.59, 0.53), lime * 0.68);
            float seam = 1.0 - smoothstep(0.012, 0.03 + fw.y, min(d, 1.5 - d)), jv = abs(fract(fp.x / 14.0 + 0.5) - 0.5) * 14.0, joint = 1.0 - smoothstep(0.02, 0.045 + fw.x, jv); diffuseColor.rgb *= 1.0 - 0.6 * max(seam * (0.55 + 0.45 * c.y), joint) * mix(0.45, 1.0, fine);
            // drain holes every fourth pour, staggered: a dark mouth, a wet run that widens, rust in some
            float rw = floor((fp.y - 0.9) / 6.0), ry = fp.y - 0.9 - rw * 6.0, gx = fp.x / 3.5 + 0.5 * mod(rw, 2.0), id = fh(vec2(floor(gx), rw + 20.0)), dx = (fract(gx) - 0.5) * 3.5 + (id - 0.5) * 0.4, wob = (texture2D(tNz, vec2(ry / 2.6, id * 7.0)).y - 0.5) * 0.22, wd = 0.07 + ry * 0.055, L = 1.6 + 3.8 * id;
            float run = smoothstep(wd, wd * 0.35, abs(dx + wob * min(ry, 1.0))) * smoothstep(L, L * 0.25, ry) * step(0.25, id); diffuseColor.rgb *= mix(vec3(1.0), id > 0.78 ? vec3(0.62, 0.4, 0.27) : vec3(0.34, 0.35, 0.29), run * 0.85); float hole = length(vec2(dx, ry - 0.08)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32), (1.0 - smoothstep(0.1, 0.12 + fw.x, hole)) * 0.8 * fine); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.008), 1.0 - smoothstep(0.06, 0.075 + fw.x, hole));
            // form ties, honeycombing of the old mix close up
            vec2 q = (fract(fp / vec2(0.9, 0.75)) - 0.5) * vec2(0.9, 0.75); diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(0.03, 0.02, length(q)) * fine; diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.62, 0.74, c.w * 0.6 + a.w * 0.4) * fine;
          } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float mw = texture2D(uMacro, vMacro).g; roughnessFactor *= mix(0.72, 1.0, smoothstep(0.12, 0.3, mw)); }');
  };
  mat.customProgramCacheKey = () => 'dm_macro';
}

// ------------------------------------------------------------ merged geometry builder
const _c = new THREE.Color();
const rgb = (color) => (Array.isArray(color) ? color : (_c.set(color), [_c.r, _c.g, _c.b]));

/** What a wet floor mirrors inside a building: rows of strip lights in a dim room (equirectangular). */
function lampSky() {
  const c = document.createElement('canvas'), W = c.width = 512, H = c.height = 256, x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#26292a'); g.addColorStop(0.44, '#1a1c1c'); g.addColorStop(0.5, '#141615'); g.addColorStop(1, '#0b0c0c'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#ffffff';
  for (const px of [-9, -3.2, 2.6, 8.4]) for (const pz of [-13, -7, -1.4, 4.6, 10.6]) { x.beginPath(); for (const [a, b, m] of [[-0.6, -0.1, 'moveTo'], [0.6, -0.1, 'lineTo'], [0.6, 0.1, 'lineTo'], [-0.6, 0.1, 'lineTo']]) { const X = px + a, Z = pz + b, d = Math.hypot(X, Z), u = (Math.atan2(Z, X) / (2 * PI) + 0.5) * W, v = (0.5 - Math.atan2(3.4, d) / PI) * H; x[m](u, v); } x.lineWidth = 1; x.strokeStyle = '#ffffff'; x.closePath(); const q = px * pz; if (Math.abs(Math.atan2(pz, px)) < 3.0 || q) { x.fill(); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Builder {
  constructor(macro) { this.p = []; this.n = []; this.u = []; this.c = []; this.m = macro ? [] : null; this.mk = macro || 0; this.uvs = 0.25; }   // macro = numbers per vertex in aMacro: 2 (atlas UV of the dam face), 4 (roads: across, half width, along, open sky)
  _v(v, nx, ny, nz, col, uv, mu) { this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); this.u.push(uv[0], uv[1]); if (this.mk === 2) this.m.push(mu ? mu[0] : 0.5, mu ? mu[1] : 0.99); else if (this.mk) this.m.push(...(mu || [0, 99, 0, 1])); }
  /** Triangle, flat normal, world-projected UVs (unless uv = [[u,v]×3]). mu = macro UVs. */
  tri(a, b, c, color, uv = null, mu = null, nrm = null) {
    const col = rgb(color);
    let nx, ny, nz;
    if (nrm) [nx, ny, nz] = nrm;
    else { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
    const s = this.uvs, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    const P = [a, b, c];
    for (let i = 0; i < 3; i++) {
      const v = P[i];
      const t = uv ? uv[i] : ay >= ax && ay >= az ? [v[0] * s, -v[2] * s] : ax >= az ? [-v[2] * s * Math.sign(nx || 1), v[1] * s] : [v[0] * s * Math.sign(nz || 1), v[1] * s];
      const nn = Array.isArray(nrm?.[0]) ? nrm[i] : null;
      this._v(v, nn ? nn[0] : nx, nn ? nn[1] : ny, nn ? nn[2] : nz, col, t, mu ? mu[i] : null);
    }
  }
  /** Quad a→b→c→d (counter-clockwise seen from the front). */
  quad(a, b, c, d, color, uv = null, mu = null) {
    const col = rgb(color);
    this.tri(a, b, c, col, uv && [uv[0], uv[1], uv[2]], mu && [mu[0], mu[1], mu[2]]);
    this.tri(a, c, d, col, uv && [uv[0], uv[2], uv[3]], mu && [mu[0], mu[2], mu[3]]);
  }
  /** Axis-aligned box. skip: string of faces to leave out ('b' bottom, 't' top, 'n','s','e','w'). */
  box(x0, y0, z0, x1, y1, z1, color, skip = '') {
    const col = rgb(color);
    if (!skip.includes('e')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col);
    if (!skip.includes('w')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);
    if (!skip.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col);
    if (!skip.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col);
    if (!skip.includes('s')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);
    if (!skip.includes('n')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);
  }
  /** Box rotated about the vertical axis (yaw) around its centre; y0 = base. */
  obox(cx, y0, cz, wd, h, dp, yaw, color) {
    const col = rgb(color), cs = Math.cos(yaw), sn = Math.sin(yaw), hx = wd / 2, hz = dp / 2;
    const P = (lx, y, lz) => [cx + lx * cs + lz * sn, y, cz - lx * sn + lz * cs];
    const v = [P(-hx, y0, -hz), P(hx, y0, -hz), P(hx, y0, hz), P(-hx, y0, hz), P(-hx, y0 + h, -hz), P(hx, y0 + h, -hz), P(hx, y0 + h, hz), P(-hx, y0 + h, hz)];
    for (const f of [[3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4], [7, 6, 5, 4], [0, 1, 2, 3]]) this.quad(v[f[0]], v[f[1]], v[f[2]], v[f[3]], col);
  }
  /** Bar with a rectangular section between two points (tw × th; th defaults to tw). */
  bar(a, b, tw, color, th = tw) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (d.lengthSq() < 1e-8) return; d.normalize();
    const up = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(d, up).normalize().multiplyScalar(tw / 2), v = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(th / 2);
    const cn = (p, su, sv) => [p[0] + u.x * su + v.x * sv, p[1] + u.y * su + v.y * sv, p[2] + u.z * su + v.z * sv];
    const col = rgb(color), S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [s0, t0] = S[i], [s1, t1] = S[(i + 1) % 4]; this.quad(cn(a, s0, t0), cn(b, s0, t0), cn(b, s1, t1), cn(a, s1, t1), col); }
  }
  /** Cylinder / cone along `axis` from base centre (x, y, z), smooth-shaded. */
  cyl(x, y, z, r, h, color, { rTop = r, seg = 12, axis = 'y', caps = true, a0 = 0, a1 = PI * 2 } = {}) {
    const col = rgb(color), s = this.uvs;
    const P = (a, rr, t) => { const cs = Math.cos(a) * rr, sn = Math.sin(a) * rr; return axis === 'y' ? [x + cs, y + t, z + sn] : axis === 'x' ? [x + t, y + cs, z + sn] : [x + cs, y + sn, z + t]; };
    const Nn = (a) => { const cs = Math.cos(a), sn = Math.sin(a); return axis === 'y' ? [cs, 0, sn] : axis === 'x' ? [0, cs, sn] : [cs, sn, 0]; };
    const flip = axis === 'y' ? false : true;
    for (let i = 0; i < seg; i++) {
      const A = a0 + (i / seg) * (a1 - a0), B = a0 + ((i + 1) / seg) * (a1 - a0);
      const b0 = P(A, r, 0), b1 = P(B, r, 0), t0 = P(A, rTop, h), t1 = P(B, rTop, h), nA = Nn(A), nB = Nn(B);
      const uA = A * r * s, uB = B * r * s, vT = h * s;
      const T = (p0, p1, p2, n0, n1, n2, u0, u1, u2) => { const q = flip ? [p0, p2, p1] : [p0, p1, p2], nn = flip ? [n0, n2, n1] : [n0, n1, n2], uu = flip ? [u0, u2, u1] : [u0, u1, u2]; for (let k = 0; k < 3; k++) this._v(q[k], nn[k][0], nn[k][1], nn[k][2], col, uu[k]); };
      T(b0, t0, t1, nA, nA, nB, [uA, 0], [uA, vT], [uB, vT]);
      T(b0, t1, b1, nA, nB, nB, [uA, 0], [uB, vT], [uB, 0]);
      if (caps && a1 - a0 > 6.2) {
        const cT = P(0, 0, h), cB = P(0, 0, 0);
        if (rTop > 0.001) { if (flip) this.tri(cT, t0, t1, col); else this.tri(cT, t1, t0, col); }
        if (flip) this.tri(cB, b1, b0, col); else this.tri(cB, b0, b1, col);
      }
    }
  }
  /** Round pipe through a list of points (mitred, smooth-shaded). */
  tube(pts, r, color, seg = 6) {
    const col = rgb(color), s = this.uvs, rings = [];
    const d = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3();
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      up.set(0, 1, 0); if (Math.abs(d.y) > 0.95) up.set(1, 0, 0);
      u.crossVectors(d, up).normalize(); v.crossVectors(d, u).normalize();
      const ring = [];
      for (let k = 0; k <= seg; k++) { const an = (k / seg) * PI * 2, cs = Math.cos(an), sn = Math.sin(an); const nx = u.x * cs + v.x * sn, ny = u.y * cs + v.y * sn, nz = u.z * cs + v.z * sn; ring.push([[pts[i][0] + nx * r, pts[i][1] + ny * r, pts[i][2] + nz * r], [nx, ny, nz]]); }
      rings.push(ring);
    }
    let len = 0;
    for (let i = 1; i < rings.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
      for (let k = 0; k < seg; k++) {
        const A = rings[i - 1][k], B = rings[i - 1][k + 1], C2 = rings[i][k + 1], D = rings[i][k];
        const ua = (k / seg) * 6.28 * r * s, ub = ((k + 1) / seg) * 6.28 * r * s;
        const q = [[A, [ua, len * s]], [C2, [ub, (len + l) * s]], [D, [ua, (len + l) * s]], [A, [ua, len * s]], [B, [ub, len * s]], [C2, [ub, (len + l) * s]]];      // outward faces (double-sided materials turn the normal of a back face round)
        for (const [vv, tt] of q) this._v(vv[0], vv[1][0], vv[1][1], vv[1][2], col, tt);
      }
      len += l;
    }
  }
  build(mat, cast = true) {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.m) g.setAttribute('aMacro', new THREE.Float32BufferAttribute(this.m, this.mk));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true;
    return m;
  }
}

/** Cut a merged (non-indexed) mesh into spatial cells that share its buffers: only the cells in view are drawn. */
function splitMesh(m, cell = 80, min = 2400) {
  const g = m.geometry, P = g.attributes.position.array, n = P.length / 9; if (g.index || n < min) return [m];
  const key = new Int32Array(n), cells = new Map(); for (let i = 0, o = 0; i < n; i++, o += 9) { const k = Math.floor((P[o] + P[o + 3] + P[o + 6]) / 3 / cell + 40) * 256 + Math.floor((P[o + 2] + P[o + 5] + P[o + 8]) / 3 / cell + 40); key[i] = k; cells.set(k, (cells.get(k) || 0) + 1); }
  if (cells.size < 2) return [m]; const at = new Map(), start = new Map(); let s = 0; for (const [k, c] of cells) { at.set(k, s); start.set(k, s); s += c; }
  const to = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = key[i]; to[i] = at.get(k); at.set(k, to[i] + 1); }
  for (const a of Object.values(g.attributes)) { const w = a.itemSize * 3, A = a.array, B = new A.constructor(A.length); for (let i = 0; i < n; i++) B.set(A.subarray(i * w, i * w + w), to[i] * w); a.array.set(B); }
  const v = new THREE.Vector3(), out = []; for (const [k, c] of cells) {
    const q = new THREE.BufferGeometry(), b = new THREE.Box3(), i0 = start.get(k) * 3; for (const [name, a] of Object.entries(g.attributes)) q.setAttribute(name, a); q.setDrawRange(i0, c * 3);
    for (let i = i0; i < i0 + c * 3; i++) b.expandByPoint(v.fromArray(P, i * 3)); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
    const o = new THREE.Mesh(q, m.material); o.castShadow = m.castShadow; o.receiveShadow = m.receiveShadow; o.renderOrder = m.renderOrder; Object.assign(o.userData, m.userData); out.push(o);
  }
  return out;
}

export class DamKit {
  constructor(w) {
    this.w = w; this.props = [];
    const M = kitMats(w);
    Object.assign(w.M, { dm_conc: M.conc, dm_mossy: M.mossy, dm_gal: M.gal, dm_stone: M.stone, dm_siding: M.siding, dm_cedar: M.cedar, dm_plank: M.plank, dm_tatami: M.tatami, dm_slate: M.slate, dm_kawara: M.kawara, dm_plaster: M.plaster, dm_steel: M.steel, dm_gravel: M.gravel, dm_bark: M.bark });
    this.M = M; setGroundLow([M.ground, M.boulder, M.deadwood], !surfacesPBR());
    this.region = 'dam';
    this.builders = new Map();
    this.gp = []; this.gc = [];                 // self-lit boxes
    this.lp = []; this.lc = []; this.pp = []; this.pu = [];   // outdoor lamp lenses + light pools
    this.sp = []; this.su = []; this.sn = [];   // sign quads
    this.signs = [];
    this.inst = { cedar: [], rock: [], lod: [], stump: [], log: [] };   // cedar / lod: { x, y, z, h, w, yaw, kind } → dam-forest.js
  }

  /** Builder for a material ('conc','mossy','rock','steel','gravel','bark','face','solid', or a World.M key such as 'asphalt'). */
  b(mat) {
    const key = mat + '|' + this.region;
    let b = this.builders.get(key);
    if (!b) { b = new Builder(mat === 'face' ? 2 : mat === 'road' || mat === 'mark' || mat === 'rut' ? 4 : 0); b.matKey = mat; b.region = this.region; if (mat === 'solid') b.uvs = 0.25; this.builders.set(key, b); }
    return b;
  }

  /** Quads of contact shadow / light spill, one list per region (dam-finish.js). */
  bucket(kind) { const k = kind + '|' + this.region, L = (this.buckets ||= new Map()); let q = L.get(k); if (!q) L.set(k, (q = { p: [], u: [], c: [] })); return q; }

  /** Self-lit box (lamp lens, indicator). k = brightness. */
  glow(x0, y0, z0, x1, y1, z1, color, k = 2.2) {
    const col = rgb(color).map((v) => v * k);
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    for (const f of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) for (const k2 of [0, 1, 2, 0, 2, 3]) { const p = v[f[k2]]; this.gp.push(p[0], p[1], p[2]); this.gc.push(col[0], col[1], col[2]); }
  }

  /** Lettered board. face: 'n','s','e','w' or a yaw angle (direction it looks: 0 = +z). (x, y, z) = centre. */
  sign(text, x, y, z, face, wd, h, { bg = '#1d2a3a', fg = '#e8e4d6', sub = '', off = 0.046, style = '' } = {}) {      // off: the board stands clear of a 7 cm post
    // the cell is 4 : 1; the lettering is drawn pre-squeezed for the board's own proportions (tall boards: written top to bottom)
    const vert = wd / h < 0.6, asp = Math.round((vert ? h / wd : wd / h) * 4) / 4;
    const key = `${text}|${bg}|${fg}|${sub}|${style}|${vert ? 'v' : ''}${asp}`;
    let cell = this.signs.findIndex((s) => s.key === key);
    if (cell < 0) { cell = this.signs.length; this.signs.push({ key, text, bg, fg, sub, style, vert, asp }); if (cell >= SIGN_COLS * SIGN_ROWS) console.warn('[dam-kit] sign atlas full:', text); }
    const col = cell % SIGN_COLS, row = Math.floor(cell / SIGN_COLS), u0 = col / SIGN_COLS, u1 = u0 + 1 / SIGN_COLS, v1 = 1 - row / SIGN_ROWS, v0 = v1 - 1 / SIGN_ROWS;
    const yaw = typeof face === 'number' ? face : { s: 0, e: PI / 2, n: PI, w: -PI / 2 }[face];
    const nx = Math.sin(yaw), nz = Math.cos(yaw), rx = nz, rz = -nx;
    const px = x + nx * off, pz = z + nz * off, hw = wd / 2, hh = h / 2;
    const uv = vert ? [[u1, v0], [u1, v1], [u0, v1], [u0, v0]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const V = [[px - rx * hw, y - hh, pz - rz * hw, ...uv[0]], [px + rx * hw, y - hh, pz + rz * hw, ...uv[1]], [px + rx * hw, y + hh, pz + rz * hw, ...uv[2]], [px - rx * hw, y + hh, pz - rz * hw, ...uv[3]]];
    for (const k of [0, 1, 2, 0, 2, 3]) { const q = V[k]; this.sp.push(q[0], q[1], q[2]); this.su.push(q[3], q[4]); this.sn.push(nx, 0, nz); }
    const bk = V.map((q) => [q[0] - nx * 0.012, q[1], q[2] - nz * 0.012]); this.b('steel').quad(bk[1], bk[0], bk[3], bk[2], '#858b88');      // the back is bare steel
  }

  /**
   * Handrail / fence along a polyline of [x, y, z] points: posts every `step`, rails at the given heights.
   * collide: add thin collision boxes (axis-aligned segments only).
   */
  rail(pts, { h = 1.1, rails = [1.1, 0.6], step = 2, t = 0.05, mat = 'steel', color = '#8a8f8c', collide = true, post = 0.06, mesh = false } = {}) {
    const B = this.b(mat), w = this.w;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(len / step));
      for (let k = 0; k <= n; k++) { if (k === 0 && i > 1) continue; const f = k / n, x = lerp(a[0], b[0], f), y = lerp(a[1], b[1], f), z = lerp(a[2], b[2], f); B.bar([x, y, z], [x, y + h, z], post, color); }
      for (const rh of rails) B.bar([a[0], a[1] + rh, a[2]], [b[0], b[1] + rh, b[2]], t, color);
      if (mesh) this.b('wire').quad([a[0], a[1] + 0.08, a[2]], [b[0], b[1] + 0.08, b[2]], [b[0], b[1] + h - 0.05, b[2]], [a[0], a[1] + h - 0.05, a[2]], [1, 1, 1], [[0, 0], [len * 2, 0], [len * 2, h * 2], [0, h * 2]]);
      if (collide && Math.abs(a[1] - b[1]) < 0.3 && (Math.abs(a[0] - b[0]) < 0.02 || Math.abs(a[2] - b[2]) < 0.02)) {
        const y = Math.min(a[1], b[1]);
        w.B(Math.min(a[0], b[0]) - 0.04, y, Math.min(a[2], b[2]) - 0.04, Math.max(a[0], b[0]) + 0.04, y + h, Math.max(a[2], b[2]) + 0.04, 'metal', { visible: false, noBullet: true });
      }
    }
  }

  /** Remember a cover footprint for the bots (handed to world.cover when the raid starts: World resets that list after the build). */
  cov(xa, za, xb, zb, low = true) { const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), z0 = Math.min(za, zb), z1 = Math.max(za, zb); (this.w.dmCover ||= []).push({ kind: 'dam', x: (x0 + x1) / 2, z: (z0 + z1) / 2, x0, z0, x1, z1, h: low ? 1.1 : 2.2, low }); }

  /** Self-lit lens of an outdoor lamp (its brightness follows the daylight: DamRuntime) + a soft pool of light on the ground below. */
  lamp(x, y, z, r = 0.16, color = '#ffe2b0', ground = null, out = null) {      // out = [dx, dz]: a bracket lamp, the wall is behind it
    if (out) { const St = this.b('steel'), [ox, oz] = out; St.bar([x - ox * 0.5, y + 0.2, z - oz * 0.5], [x, y + 0.2, z], 0.028, '#5a625e'); St.box(x - ox * 0.5 - 0.07, y + 0.08, z - oz * 0.5 - 0.07, x - ox * 0.5 + 0.07, y + 0.34, z - oz * 0.5 + 0.07, '#5a625e'); St.cyl(x, y - 0.01, z, r * 1.7, 0.16, '#6d7a72', { rTop: r * 0.5, seg: 12 }); }
    const col = rgb(color).map((v) => v * 2.4);
    const v = [[x - r, y - 0.05, z - r], [x + r, y - 0.05, z - r], [x + r, y, z - r], [x - r, y, z - r], [x - r, y - 0.05, z + r], [x + r, y - 0.05, z + r], [x + r, y, z + r], [x - r, y, z + r]];
    for (const f of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) for (const k2 of [0, 1, 2, 0, 2, 3]) { const q = v[f[k2]]; this.lp.push(q[0], q[1], q[2]); this.lc.push(col[0], col[1], col[2]); }
    (this.w.dmLamps ||= []).push([x, y, z, 0, color, null, out]);
    if (ground != null) { const R = 5.5, g = ground + 0.05; for (const [dx, dz, u, t] of [[-R, R, 0, 0], [R, R, 1, 0], [R, -R, 1, 1], [-R, R, 0, 0], [R, -R, 1, 1], [-R, -R, 0, 1]]) { this.pp.push(x + dx, g, z + dz); this.pu.push(u, t); } }
  }

  /** Finish of a room: thin floor covering + ceiling lining (both cosmetic, inside the walls). holes: stair wells left open in both. */
  finish1(x0, z0, x1, z1, y0, h, { floor = null, fcol = '#ffffff', uvs = 0.42, ceil = 'plaster', ccol = '#e4e0d4', holes = [], e = 0.046 } = {}) {
    const xs = [...new Set([x0, x1, ...holes.flatMap((q) => [q.x0, q.x1])])].filter((v) => v >= x0 && v <= x1).sort((a, b) => a - b), zs = [...new Set([z0, z1, ...holes.flatMap((q) => [q.z0, q.z1])])].filter((v) => v >= z0 && v <= z1).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) { const a = xs[i - 1], b = xs[i], c = zs[j - 1], d = zs[j], mx = (a + b) / 2, mz = (c + d) / 2; if (holes.some((q) => mx > q.x0 && mx < q.x1 && mz > q.z0 && mz < q.z1)) continue; if (floor) { const F = this.b(floor); F.uvs = uvs; F.quad([a, y0 + e, d], [b, y0 + e, d], [b, y0 + e, c], [a, y0 + e, c], fcol); } if (ceil) this.b(ceil).quad([a, y0 + h - 0.012, c], [b, y0 + h - 0.012, c], [b, y0 + h - 0.012, d], [a, y0 + h - 0.012, d], ccol); }
  }

  /** Inner face of a wall built with World.wall: boarded dado + plaster, around the same openings (cosmetic). n = ±1: side of `fixed` the room is on. */
  lining(axis, fixed, a0, a1, y0, h, ops, n, { dado = 0.9, low = 'plank', lowC = '#a88a66', high = 'plaster', highC = '#ded6c0', off = 0.115 } = {}) {
    const f = fixed + n * off, put = (B, c, u0, v0, u1, v1) => { if (u1 - u0 < 0.02 || v1 - v0 < 0.02) return; const Q = axis === 'x' ? [[u0, v0, f], [u1, v0, f], [u1, v1, f], [u0, v1, f]] : [[f, v0, u1], [f, v0, u0], [f, v1, u0], [f, v1, u1]]; if (n > 0) B.quad(...Q, c); else B.quad(Q[1], Q[0], Q[3], Q[2], c); }, L = this.b(low), H = this.b(high); L.uvs = 0.5;
    const cut = ops.map((p) => [p.at - p.w / 2, p.at + p.w / 2, y0 + (p.y0 ?? 0), y0 + (p.y1 ?? 2.2)]).sort((p, q) => p[0] - q[0]), band = (B, c, v0, v1) => { let u = a0; for (const [p, q, r, t] of cut) { put(B, c, u, v0, p, v1); if (r > v0) put(B, c, p, v0, q, Math.min(v1, r)); if (t < v1) put(B, c, p, Math.max(v0, t), q, v1); u = q; } put(B, c, u, v0, a1, v1); };
    band(L, lowC, y0 + 0.04, y0 + dado); band(H, highC, y0 + dado, y0 + h);
  }

  /** Lamp that burns whatever the daylight (halls, basement, galleries): the runtime gives the nearest ones a real light, but only while the camera is inside `zone` [x0, z0, x1, z1, y0, y1] (point lights shine through walls). */
  ilamp(x, y, z, power = 60, color = '#ffe6c4', zone = null, drop = 0.3) { const l = [x, y, z, power, color, zone]; l[9] = drop; (this.w.dmLamps ||= []).push(l); }

  /** Street lamp: tapered pole, arm towards (dx, dz), lens + light pool. */
  streetLamp(x, y, z, dx, dz, h = 6.2) {
    const St = this.b('steel');
    St.cyl(x, y, z, 0.09, h, '#7a807c', { rTop: 0.06, seg: 8 });
    St.bar([x, y + h + 0.1, z], [x + dx * 1.5, y + h + 0.3, z + dz * 1.5], 0.07, '#7a807c');
    St.box(x + dx * 1.6 - 0.2, y + h + 0.2, z + dz * 1.6 - 0.2, x + dx * 1.6 + 0.2, y + h + 0.32, z + dz * 1.6 + 0.2, '#5c625e');
    this.lamp(x + dx * 1.6, y + h + 0.2, z + dz * 1.6, 0.16, '#ffe2b0', y);
    this.w.B(x - 0.1, y, z - 0.1, x + 0.1, y + 3, z + 0.1, 'metal', { visible: false, noNav: true });
  }

  /** Gable roof (ridge along `axis`) with eaves; mat = builder key. */
  gable(x0, z0, x1, z1, y, rise, axis, color, endColor = '#b9b3a4', over = 0.5, mat = 'roof') {
    const B = this.b(mat), E = this.b('conc'), X0 = x0 - over, X1 = x1 + over, Z0 = z0 - over, Z1 = z1 + over, e = 0.12;
    if (axis === 'x') {
      const zm = (z0 + z1) / 2, yo = y - (over / ((z1 - z0) / 2)) * rise;
      B.quad([X0, yo, Z0], [X0, y + rise, zm], [X1, y + rise, zm], [X1, yo, Z0], color); B.quad([X0, y + rise, zm], [X0, yo, Z1], [X1, yo, Z1], [X1, y + rise, zm], color);
      B.quad([X1, yo - e, Z0], [X1, y + rise - e, zm], [X0, y + rise - e, zm], [X0, yo - e, Z0], color); B.quad([X1, y + rise - e, zm], [X1, yo - e, Z1], [X0, yo - e, Z1], [X0, y + rise - e, zm], color);
      E.tri([x0, y, z0], [x0, y, z1], [x0, y + rise, zm], endColor); E.tri([x1, y, z0], [x1, y + rise, zm], [x1, y, z1], endColor);
      for (let i = 0; i < 4; i++) for (const x of [x0, x1]) this.w.B(x - 0.08, y + rise * i / 4, z0 + (zm - z0) * (i + 0.5) / 4, x + 0.08, y + rise * (i + 1) / 4, z1 - (zm - z0) * (i + 0.5) / 4, 'wood', { visible: false, noNav: true });
    } else {
      const xm = (x0 + x1) / 2, yo = y - (over / ((x1 - x0) / 2)) * rise;
      B.quad([X0, yo, Z0], [xm, y + rise, Z0], [xm, y + rise, Z1], [X0, yo, Z1], color); B.quad([xm, y + rise, Z0], [X1, yo, Z0], [X1, yo, Z1], [xm, y + rise, Z1], color);
      B.quad([X0, yo - e, Z1], [xm, y + rise - e, Z1], [xm, y + rise - e, Z0], [X0, yo - e, Z0], color); B.quad([xm, y + rise - e, Z1], [X1, yo - e, Z1], [X1, yo - e, Z0], [xm, y + rise - e, Z0], color);
      E.tri([x0, y, z0], [xm, y + rise, z0], [x1, y, z0], endColor); E.tri([x0, y, z1], [x1, y, z1], [xm, y + rise, z1], endColor);
      for (let i = 0; i < 4; i++) for (const z of [z0, z1]) this.w.B(x0 + (xm - x0) * (i + 0.5) / 4, y + rise * i / 4, z - 0.08, x1 - (xm - x0) * (i + 0.5) / 4, y + rise * (i + 1) / 4, z + 0.08, 'wood', { visible: false, noNav: true });
    }
  }

  /**
   * Enterable box building: walls with door / window openings, floor, roof slab (flat) or gable.
   * doors / wins: { n, s, e, w: [{ at, w, h | y0, y1 }] }; hole = { x0, z0, x1, z1 } stair opening in the roof slab.
   */
  bld(d) {
    const w = this.w;
    const { x0, z0, x1, z1, y0 = 0, h = 3.2, mat = 'dm_conc', color = '#c4c1b6', t = 0.3, doors = {}, wins = {}, roof = 'flat', ridge = 'x', roofColor = '#6b6f6c', rise = 1.5, floorMat = 'floor', lamps = true, slab = true, hole = null, slabMat = 'dm_conc', floor = true, roofMat = 'roof', over = 0.5, ground = true, finish = 'conc', finishColor = '#a9a79c' } = d;
    const ops = (s) => [...(doors[s] || []).map((p) => ({ at: p.at, w: p.w || 2, y0: 0, y1: p.h || 2.2 })), ...(wins[s] || []).map((p) => ({ at: p.at, w: p.w || 1.4, y0: p.y0 ?? 1.0, y1: p.y1 ?? 2.1 }))];
    const o = { color };
    w.wall('x', z0, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops('n'), o);
    w.wall('x', z1, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops('s'), o);
    w.wall('z', x0, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops('w'), o);
    w.wall('z', x1, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops('e'), o);
    if (floor) { w.B(x0, y0 - 0.3, z0, x1, y0 + 0.04, z1, floorMat, { collide: !ground }); if (finish) this.finish1(x0 + t / 2, z0 + t / 2, x1 - t / 2, z1 - t / 2, y0, h, { floor: finish, fcol: finishColor, uvs: finish === 'conc' ? 0.25 : 0.42, ceil: slab && !hole ? 'plaster' : null }); }
    if (slab) {
      const R = { x0: x0 - 0.3, z0: z0 - 0.3, x1: x1 + 0.3, z1: z1 + 0.3 };
      const parts = hole ? [{ ...R, x1: hole.x0 }, { ...R, x0: hole.x1 }, { x0: hole.x0, x1: hole.x1, z0: R.z0, z1: hole.z0 }, { x0: hole.x0, x1: hole.x1, z0: hole.z1, z1: R.z1 }] : [R];
      for (const q of parts) if (q.x1 - q.x0 > 0.02 && q.z1 - q.z0 > 0.02) w.B(q.x0, y0 + h, q.z0, q.x1, y0 + h + 0.25, q.z1, slabMat, { color: roof === 'flat' ? roofColor : color });
    }
    if (roof === 'gable') this.gable(x0, z0, x1, z1, y0 + h + 0.25, rise, ridge, roofColor, color, over, roofMat);
    if (lamps && slab) (w.rooms ||= []).push({ x0, z0, x1, z1, y0, h });
  }

  /**
   * Stains on a wall between two points a, b ([x, z]): scanned water marks hanging from yTop, h metres down
   * (kinds 0-3: heavy grey-green, green, black, faint; 4-6 grime creeping up from the foot; 7 a rust run, 0.2-0.4 m wide).
   * n = [nx, nz] outward normal; lean = metres the wall comes forward per metre down (battered faces); col = colour, k = opacity. Long walls get several patches with random size and flip.
   */
  stain(kind, a, b, yTop, h, n, { col = '#1b1b17', k = 0.75, off = 0.012, gap = 0, lean = 0 } = {}) {
    const UV = [[0, 1 / 3 * 2, 0.5, 1], [0.5, 2 / 3, 1, 1], [0, 1 / 3, 0.5, 2 / 3], [0.5, 1 / 3, 1, 2 / 3], [0, 1 / 6, 0.5, 1 / 3], [0.5, 1 / 6, 1, 1 / 3], [0, 0, 0.5, 1 / 6], [0.5, 0, 1, 1 / 6]][kind], R = this.sr ||= mulberry32(88), c = rgb(col), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, asp = kind === 7 ? 0.25 : kind < 4 ? 2 : 4, wd = kind === 7 ? L : Math.min(L, h * asp * 0.8); let t = 0;
    while (t < L - 0.04) {
      const w = Math.min(L - t, wd * (0.8 + R() * 0.4)), hh = h * (0.75 + R() * 0.5) * (kind === 7 ? 1 : 1), f = R() < 0.5; if (R() < gap) { t += w; continue; }
      const y1 = kind >= 4 && kind < 7 ? yTop + hh : yTop, y0 = y1 - hh, u0 = UV[0] + 0.004, u1 = UV[2] - 0.004, v0 = UV[1] + 0.003, v1 = UV[3] - 0.003, cut = Math.min(1, w / (hh * asp)), us = kind === 7 ? 0 : R() * (1 - cut) * (u1 - u0), ua = u0 + us, ub = ua + (u1 - u0) * cut;
      const up = kind >= 4 && kind < 7, away = (y) => off + (up ? yTop - y : y1 - y) * lean, P = (s, y) => [a[0] + ux * s + n[0] * away(y), y, a[1] + uz * s + n[1] * away(y)], q = [P(t, y0), P(t + w, y0), P(t + w, y1), P(t, y1)], uv = kind === 7 ? [[u1, v0], [u1, v1], [u0, v1], [u0, v0]] : f ? [[ub, v0], [ua, v0], [ua, v1], [ub, v1]] : [[ua, v0], [ub, v0], [ub, v1], [ua, v1]];
      const front = ux * n[1] - uz * n[0] > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], al = k * (0.8 + R() * 0.35); for (const i of front) { (this.dp ||= []).push(...q[i]); (this.dn ||= []).push(n[0], 0, n[1]); (this.du ||= []).push(...uv[i]); (this.dc ||= []).push(c[0], c[1], c[2], al); }
      t += w;
    }
  }

  /** Note a scanned prop (dam-props.js). fit: [w, h, d] → stretched to this box; else s = uniform scale. (x, y, z) = middle of its foot. */
  prop(n, x, y, z, yaw = 0, o = {}) { this.props.push({ n, x, y, z, yaw, ...o }); }

  /** Oil drum (scanned), tinted roughly like the colour asked for. */
  drum(x, y, z, c = '#ffffff') { this.props.push({ n: /7a3d32|b02a1e/i.test(c) ? 'Barrel_01' : 'barrel_03', x, y, z, yaw: x * 7.3 + z, tint: '#ffffff' }); }

  // ---------------- instanced vegetation
  boulder(x, y, z, sx, sy = sx, sz = sx, rot = Math.random() * 6.28) { this.inst.rock.push([x, y, z, sx, sy, sz, rot]); }

  /** Fluorescent battens for the ceiling lamps of indoor-lights.js (same spacing): they hang a hand below the ceiling, hangLamps() moves the light there. */
  battens() {
    const St = this.b('steel'); for (const r of this.w.rooms || []) {
      const W = r.x1 - r.x0, D = r.z1 - r.z0; if (r.lamps || W * D < 6 || r.h < 2) continue; if (r.lantern) { const x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, y = r.y0 + r.h - 0.72; St.cyl(x, y - 0.18, z, 0.09, 0.03, '#2a2521', { seg: 12 }); St.cyl(x, y + 0.2, z, 0.09, 0.03, '#2a2521', { seg: 12 }); St.bar([x, y + 0.2, z], [x, r.y0 + r.h, z], 0.012, '#3a342c'); continue; } const nx = Math.max(1, Math.round(W / 7)), nz = Math.max(1, Math.round(D / 7)), a = W >= D, hang = Math.min(0.42, 0.12 + (r.h - 2) * 0.27); let k = 0;
      for (let i = 0; i < nx && k < 6; i++) for (let j = 0; j < nz && k < 6; j++, k++) { const x = r.x0 + (i + 0.5) * (W / nx), z = r.z0 + (j + 0.5) * (D / nz), y = r.y0 + r.h - 0.1 - hang, u = a ? 0.66 : 0.1, v = a ? 0.1 : 0.66; St.box(x - u, y + 0.055, z - v, x + u, y + 0.12, z + v, '#d6d8d0'); for (const s of [-0.45, 0.45]) St.box(x + (a ? s : 0) - 0.012, y + 0.12, z + (a ? 0 : s) - 0.012, x + (a ? s : 0) + 0.012, r.y0 + r.h, z + (a ? 0 : s) + 0.012, '#8a8f8c'); }
    }
  }
  /** Once per visit, after World made its indoor lights: hang the lamps on the battens. */
  hangLamps() {
    const I = this.w.indoorLights; if (!I?.mesh) return; for (const l of I.lamps) if (l.out) { l.x += l.out[0]; l.z += l.out[1]; l.out = null; }      // wall lamps: the light stands clear of the wall, or it burns a white hole into it
    const m = new THREE.Matrix4(); let k = 0;
    for (const r of this.w.rooms || []) { if (r.lamps) { k += r.lamps.length; continue; } const W = r.x1 - r.x0, D = r.z1 - r.z0; if (W * D < 6 || r.h < 2) continue; const n = Math.min(6, Math.max(1, Math.round(W / 7)) * Math.max(1, Math.round(D / 7))), a = W >= D, hang = Math.min(0.42, 0.12 + (r.h - 2) * 0.27); for (let i = 0; i < n; i++, k++) { const l = I.lamps[k]; if (!l) return; l.y -= hang; m.makeScale(a ? 2.2 : 0.24, 0.9, a ? 0.24 : 2.2).setPosition(l.x, l.y + 0.03, l.z); if (r.lantern) { l.x = (r.x0 + r.x1) / 2; l.z = (r.z0 + r.z1) / 2; l.y = r.y0 + r.h - 0.71; m.makeScale(0.28, 6.5, 0.28).setPosition(l.x, l.y, l.z); l.col = '#ffbf78'; } I.mesh.setMatrixAt(k, m); } }
    I.mesh.instanceMatrix.needsUpdate = true;
  }

  finish() {
    const w = this.w, M = this.M;
    this.battens();
    const matOf = (k) => M[k] || w.M[k] || M.solid;
    // regions "in:…" = furniture and finishes inside the buildings (drawn within 44 m), "mid:…" = small parts of a facade (120 m), "vol:…" = drawn only while the camera is inside K.vols[region]: no cast shadows (DamRuntime switches them)
    this.thin = []; this.near = []; const add = (m, region) => { w.objects.add(m); if (/^(in|mid|vol):/.test(region || '')) { m.castShadow = false; m.userData.far = region[0] === 'i' ? 44 : region[0] === 'm' ? 120 : 300; m.geometry.computeBoundingBox(); if (region[0] === 'v') m.userData.vol = this.vols?.[region]; this.near.push(m); } };
    for (const b of this.builders.values()) { const m = b.build(matOf(b.matKey)); if (m) { if (b.matKey === 'print' || b.matKey === 'rut') { m.renderOrder = 1; m.castShadow = false; } if (b.matKey === 'wire') { m.renderOrder = 2; m.castShadow = false; } for (const q of /^(in|mid|vol):/.test(b.region || '') ? [m] : splitMesh(m)) { add(q, b.region); if (q.castShadow && (b.matKey === 'steel' || b.matKey === 'solid')) this.thin.push(q); } } }
    for (const m of buildBuckets(this)) add(m, m.userData.region);
    if (this.rgp) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.rgp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.rgc, 3)); M.roomGlow ||= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); w.objects.add(new THREE.Mesh(g, M.roomGlow)); }
    if (this.gp.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.gp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.gc, 3));
      w.objects.add(new THREE.Mesh(g, M.glow));
    }
    if (this.lp.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.lp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.lc, 3));
      M.lampGlow = M.lampGlow || new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      w.objects.add(new THREE.Mesh(g, M.lampGlow));
      // the lens itself is smaller than a pixel from 80 m on: one soft point per lamp keeps it the brightest thing at night, wider and paler in thick air
      const L = (w.dmLamps || []).filter((l) => !l[3]); if (L.length) {
        const p = new THREE.BufferGeometry(); p.setAttribute('position', new THREE.Float32BufferAttribute(L.flatMap((l) => [l[0], l[1] - 0.03, l[2]]), 3)); p.setAttribute('color', new THREE.Float32BufferAttribute(L.flatMap((l) => rgb(l[4] || '#ffe2b0')), 3));
        const m = new THREE.Points(p, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uK: { value: new THREE.Color(0) }, uD: { value: 0.007 }, uH: { value: 720 } },
          vertexShader: `uniform float uD, uH; attribute vec3 color; varying vec4 vC;
            void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); float d = length(v.xyz), f = 1.0 - exp(-uD * uD * d * d); v.xyz *= 1.0 - min(0.3 / d, 0.5); gl_Position = projectionMatrix * v;
              gl_PointSize = clamp((1.3 + 2.6 * f) * projectionMatrix[1][1] * uH * 0.5 / d, uH / 110.0, uH * 0.4); vC = vec4(color, (1.0 - 0.8 * f) * smoothstep(1.5, 7.0, d) * mix(1.0, 0.62, f)); }`,
          fragmentShader: `uniform vec3 uK; varying vec4 vC;
            void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float e = 1.0 - r; gl_FragColor = vec4(vC.rgb * uK.r * vC.a * (exp(-r * r * 60.0) * 1.8 + e * e * e * 0.3), 1.0); }` }));
        const sz = new THREE.Vector2(); m.onBeforeRender = (r, sc) => { const u = m.material.uniforms, t = r.getRenderTarget(); u.uK.value.copy(M.lampGlow.color); u.uD.value = sc.fog?.density ?? 0.007; u.uH.value = t ? t.height : r.getDrawingBufferSize(sz).y; m.material.uniformsNeedUpdate = true; };
        m.renderOrder = 3; w.objects.add(m);
      }
    }
    if (this.dp) {
      const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.dp, 3], ['normal', this.dn, 3], ['uv', this.du, 2], ['color', this.dc, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
      if (!M.stain) { const t = new THREE.TextureLoader().load(ROOT + 'dam_plants/stains.webp'); t.anisotropy = 8; M.stain = new THREE.MeshStandardMaterial({ alphaMap: t, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); }
      const m = new THREE.Mesh(g, M.stain); m.receiveShadow = true; m.renderOrder = 1; w.objects.add(m);
    }
    if (this.pp.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.pp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.pu, 2));
      M.pool = M.pool || new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#ffd9a0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 });
      M.pool.onBeforeCompile = poolFog; M.pool.customProgramCacheKey = poolKey;      // light that is added fades out in the haze (the stock fog would add its own colour: white discs without a lamp)
      const m = new THREE.Mesh(g, M.pool); m.renderOrder = 2; w.objects.add(m);
    }
    if (this.sp.length) {
      const list = this.signs;
      const ems = (t) => [...t].reduce((n, ch) => n + (ch.charCodeAt(0) < 256 ? 0.58 : 1), 0) || 1;
      const tex = canvasTexture(SIGN_PX, (c, W, H) => {
        c.fillStyle = '#222'; c.fillRect(0, 0, W, H);
        const cw = W / SIGN_COLS, ch = H / SIGN_ROWS, R = mulberry32(31);
        list.forEach((s, i) => {
          const x = (i % SIGN_COLS) * cw, y = Math.floor(i / SIGN_COLS) * ch;
          c.fillStyle = s.bg; c.fillRect(x, y, cw, ch);
          const sx = (cw / ch) / s.asp, Wd = cw / sx;      // drawing space after the squeeze: Wd × ch, proportions of the real board
          c.save(); c.beginPath(); c.rect(x, y, cw, ch); c.clip(); c.translate(x, y); c.scale(sx, 1);
          c.textAlign = 'center'; c.textBaseline = 'middle';
          let top = 0;
          if (s.style === 'danger' && !s.vert) { top = 0.3; c.fillStyle = '#c8281e'; c.fillRect(0, 0, Wd, ch * 0.3); c.fillStyle = '#fff'; c.font = `bold ${Math.round(Math.min(ch * 0.22, Wd * 0.3))}px ${GO}`; c.fillText('危 険', Wd / 2, ch * 0.16); }
          else if (s.style === 'stripe') { c.fillStyle = '#1a1a1a'; for (let k = -2; k * 28 < Wd; k++) { c.beginPath(); c.moveTo(k * 28, ch); c.lineTo(k * 28 + 14, ch); c.lineTo(k * 28 + 34, ch * 0.86); c.lineTo(k * 28 + 20, ch * 0.86); c.fill(); } }
          else { c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 3; c.strokeRect(4, 4, Wd - 8, ch - 8); }
          c.fillStyle = s.fg;
          if (s.vert) {
            const chars = [...s.text], n = chars.length, g = Math.min(ch * 0.8, (Wd * 0.9) / n);
            chars.forEach((t, k) => { c.save(); c.translate(Wd / 2 + (k - (n - 1) / 2) * g * 1.04, ch / 2); c.rotate(-PI / 2); c.font = `bold ${Math.round(g * 0.92)}px ${GO}`; c.fillText(t, 0, 0); c.restore(); });
          } else {
            const fs = Math.min(ch * (s.sub ? 0.4 : 0.52) * (1 - top * 0.6), (Wd * 0.9) / ems(s.text));
            c.font = `bold ${Math.round(fs)}px ${GO}`; c.fillText(s.text, Wd / 2, ch * (top + (1 - top) * (s.sub ? 0.38 : 0.52)));
            if (s.sub) { c.font = `600 ${Math.round(Math.min(ch * 0.2, (Wd * 0.94) / ems(s.sub)))}px ${GO}`; c.fillText(s.sub, Wd / 2, ch * 0.8); }
          }
          c.restore();
          for (let k = 0; k < 9; k++) { const q = c.createLinearGradient(0, y, 0, y + ch); q.addColorStop(0, `rgba(84,58,34,${0.08 + R() * 0.2})`); q.addColorStop(0.3 + R() * 0.7, 'rgba(84,58,34,0)'); c.fillStyle = q; c.fillRect(x + R() * cw, y, 2 + R() * 14, ch); } { const q = c.createLinearGradient(0, y + ch * 0.45, 0, y + ch); q.addColorStop(0, 'rgba(70,60,42,0)'); q.addColorStop(1, 'rgba(70,60,42,0.34)'); c.fillStyle = q; c.fillRect(x, y, cw, ch); } for (const [a, b] of [[0.03, 0.12], [0.97, 0.12], [0.03, 0.88], [0.97, 0.88]]) { const px = x + a * cw, py = y + b * ch; c.fillStyle = 'rgba(88,44,20,0.7)'; c.beginPath(); c.arc(px, py, 3.2, 0, 7); c.fill(); c.fillStyle = 'rgba(110,60,28,0.3)'; c.fillRect(px - 1.5, py, 3, ch * (0.06 + R() * 0.2)); }
        });
      }, { w: SIGN_PX, h: SIGN_PY });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.sp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.sn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.su, 2));
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissiveMap: tex, color: '#cbc6b8', emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.012 }));
      m.receiveShadow = true; w.objects.add(m);
    }
    this.drop();
  }

  /** Everything is in typed arrays of its own now: the lists of plain numbers it was collected in (well over 100 MB) would stay with the map for nothing. */
  drop() {
    for (const b of this.builders.values()) { b.p = []; b.n = []; b.u = []; b.c = []; if (b.m) b.m = []; }
    for (const s of this.buckets?.values?.() || []) for (const k in s) if (Array.isArray(s[k])) s[k] = [];
    for (const k of ['gp', 'gc', 'lp', 'lc', 'dp', 'dn', 'du', 'dc', 'pp', 'pu', 'sp', 'su', 'sn', 'rgp', 'rgc']) if (Array.isArray(this[k])) this[k] = [];
  }
}

export { surfacesPBR };
