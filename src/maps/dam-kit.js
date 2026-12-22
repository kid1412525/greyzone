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

const GO = '"Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic","Meiryo",sans-serif';
const PI = Math.PI;
const ROOT = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'textures/';
const SIGN_COLS = 6, SIGN_ROWS = 28, SIGN_PX = 3072, SIGN_PY = 3584;   // 168 cells of 512 × 128 px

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

/** Tileable ripple normal map (sum of integer-frequency waves). */
function rippleNormal(seed, size = 256, amp = 1) {
  const R = mulberry32(seed), waves = [];
  for (let i = 0; i < 22; i++) { const f = 1 + Math.floor(R() * 9); const a = R() * PI * 2; waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), R() * 6.28, (0.5 + R()) / f]); }
  return canvasTexture(size, (c, W, H) => {
    const img = c.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let dx = 0, dy = 0;
      for (const [kx, ky, ph, am] of waves) { const cs = Math.cos((kx * x / W + ky * y / H) * PI * 2 + ph) * am; dx += cs * kx; dy += cs * ky; }
      const nx = -dx * 0.09 * amp, ny = -dy * 0.09 * amp, l = Math.hypot(nx, ny, 1), i = (y * W + x) * 4;
      img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }, { srgb: false });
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

/** Cedar foliage: dense needles, ragged drooping lower edge (alpha-tested). u wraps around the tier. */
function foliageTex() {
  const R = mulberry32(4471);
  const t = canvasTexture(256, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    // hanging sprays: tall thin wedges from the top, longer/shorter at random
    for (let i = 0; i < 30; i++) {
      const x = (i / 30) * W + (R() - 0.5) * 8, len = H * (0.38 + R() * 0.62), wd = 11 + R() * 13;
      const g = 52 + R() * 34; c.fillStyle = `rgb(${g * 0.55 | 0},${g | 0},${g * 0.5 | 0})`;
      for (const o of [0, -W, W]) { c.beginPath(); c.moveTo(x + o - wd, 0); c.lineTo(x + o + wd, 0); c.lineTo(x + o + wd * 0.35, len * 0.7); c.lineTo(x + o + (R() - 0.5) * 6, len); c.lineTo(x + o - wd * 0.35, len * 0.7); c.closePath(); c.fill(); }
    }
    // needles: short strokes, lighter tips
    for (let i = 0; i < 2600; i++) {
      const x = R() * W, y = R() * H * 0.92, l = 4 + R() * 9, a = PI / 2 + (R() - 0.5) * 1.5;
      const g = 44 + R() * 70; c.strokeStyle = `rgba(${g * 0.6 | 0},${g | 0},${g * 0.5 | 0},${0.5 + R() * 0.5})`; c.lineWidth = 1 + R();
      c.globalCompositeOperation = 'source-atop';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
    }
    c.globalCompositeOperation = 'source-atop';
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(10,20,10,0.35)'); g.addColorStop(0.5, 'rgba(10,20,10,0)'); g.addColorStop(1, 'rgba(120,150,80,0.18)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
  });
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Chain-link mesh (alpha-tested, tiles every 0.5 m). */
function wireTex() {
  return canvasTexture(64, (c, W, H) => {
    c.clearRect(0, 0, W, H); c.strokeStyle = '#c9cdc8'; c.lineWidth = 3.2;
    for (let k = -4; k <= 8; k++) { c.beginPath(); c.moveTo(k * 16, 0); c.lineTo(k * 16 + H, H); c.stroke(); c.beginPath(); c.moveTo(k * 16, 0); c.lineTo(k * 16 - H, H); c.stroke(); }
  });
}

/** Fern / undergrowth card (alpha-tested). */
function fernTex() {
  const R = mulberry32(912);
  const t = canvasTexture(128, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    for (let f = 0; f < 9; f++) {
      const a0 = -PI / 2 + (f - 4) * 0.3 + (R() - 0.5) * 0.15, len = H * (0.55 + R() * 0.4);
      const g = 70 + R() * 50; c.strokeStyle = `rgb(${g * 0.55 | 0},${g | 0},${g * 0.4 | 0})`;
      let x = W / 2, y = H, a = a0;
      for (let s = 0; s < 22; s++) {
        const nx = x + Math.cos(a) * len / 22, ny = y + Math.sin(a) * len / 22; a += (f - 4) * 0.012;
        c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke();
        const l = (1 - s / 22) * 9 + 2; c.lineWidth = 2.2;
        for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(nx, ny); c.lineTo(nx + Math.cos(a + sd * 1.25) * l, ny + Math.sin(a + sd * 1.25) * l); c.stroke(); }
        x = nx; y = ny;
      }
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Streaks of falling / running white water (alpha in the texture, scrolled along v). */
function flowTex() {
  const R = mulberry32(23);
  return canvasTexture(256, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    for (let i = 0; i < 240; i++) {
      const x = R() * W, y = R() * H, len = 40 + R() * 160, wd = 1 + R() * 5, a = 0.15 + R() * 0.55;
      for (const o of [0, -H, H]) { const g = c.createLinearGradient(0, y + o, 0, y + o + len); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x, y + o, wd, len); }
    }
  });
}

/** River surface tint: mid grey with lighter foam flecks stretched along the flow. */
function riverTex() {
  const R = mulberry32(77);
  return canvasTexture(256, (c, W, H) => {
    c.fillStyle = 'rgb(150,150,150)'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) { const x = R() * W, y = R() * H, len = 14 + R() * 60; for (const o of [0, -H, H]) { c.fillStyle = `rgba(255,255,255,${0.05 + R() * 0.2})`; c.fillRect(x, y + o, 1 + R() * 3, len); } }
    for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(60,70,66,${R() * 0.25})`; c.beginPath(); c.ellipse(R() * W, R() * H, 6 + R() * 22, 10 + R() * 40, 0, 0, 7); c.fill(); }
  });
}

// ------------------------------------------------------------ materials (created once, shared by rebuilds)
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
    rock: std(speckle(13, [128, 124, 116], { amp: 0.34 }), { roughness: 0.95 }),
    steel: std(speckle(14, [200, 200, 200], { amp: 0.08, streak: 14, tint: '110,60,28' }), { roughness: 0.55, metalness: 0.45 }),
    gravel: std(speckle(15, [150, 146, 136], { amp: 0.4 })),
    bark: std(speckle(16, [92, 66, 48], { amp: 0.3, lines: (x, y, W) => 0.78 + 0.22 * Math.abs(Math.sin((x / W) * PI * 14)) })),
    face: std(speckle(17, [168, 166, 158], { streak: 0 })),
    ground: std(speckle(18, [118, 108, 84], { amp: 0.4, size: 512 }), { roughness: 1 }),
    roof: std(speckle(19, [205, 205, 205], { amp: 0.1, streak: 8, tint: '96,52,24', lines: (x, y, W) => 0.8 + 0.2 * Math.abs(Math.sin((x / W) * PI * 16)) }), { roughness: 0.6, metalness: 0.3 }),
    wood: std(speckle(20, [150, 118, 82], { amp: 0.22, lines: (x, y, W, H) => ((y % (H / 6)) < 3 ? 0.6 : 1) * (0.9 + 0.1 * Math.sin(x * 0.2)) })),
    road: new THREE.MeshStandardMaterial({ map: speckle(21, [74, 74, 76], { amp: 0.3 }), vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    mark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }),
    far: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    wire: new THREE.MeshStandardMaterial({ map: wireTex(), alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4, color: '#aab0ac' }),
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  const Rg = registerSurface;
  Rg(M.conc, 'dam_concrete', { tint: 1.25 });
  Rg(M.face, 'dam_concrete', { tint: 1.25 });
  Rg(M.mossy, 'mossy_wall', { tint: 1.15 });
  Rg(M.rock, 'rock', { tint: 1.35 });
  Rg(M.steel, 'steel_paint', { tint: 1.0, metal: 0.35, normal: 0.8 });
  Rg(M.gravel, 'riverbed', { tint: 1.35 });
  Rg(M.bark, 'bark', { tint: 1.5 });
  Rg(M.ground, 'forest', { uvm: 8, tint: 1.9 });
  Rg(M.roof, 'metal', { tint: 2.0, metal: 0.3 });
  Rg(M.wood, 'wood', { tint: 1.6 });
  Rg(M.road, 'asphalt', { uvm: 6, tint: 0.8 });
  // dam face: weathering atlas multiplied over the tiling concrete
  M.macroTex = damMacro(); M.macroTex.wrapS = M.macroTex.wrapT = THREE.ClampToEdgeWrapping;
  patchMacro(M.face, M.macroTex);
  // ground: rock + gravel layers blended by vertex weights
  const pbr = w.quality?.pbr !== false;
  const flatN = canvasTexture(4, (c) => { c.fillStyle = 'rgb(128,128,255)'; c.fillRect(0, 0, 4, 4); }, { srgb: false });
  M.layers = {
    rock: pbr ? loadTex('rock', 'color', true) : M.rock.map, rockN: pbr ? loadTex('rock', 'normal', false) : flatN,
    grav: pbr ? loadTex('riverbed', 'color', true) : M.gravel.map, gravN: pbr ? loadTex('riverbed', 'normal', false) : flatN,
  };
  patchGround(M.ground, M.layers);
  M.groundFar = M.ground;
  // vegetation
  M.foliage = new THREE.MeshStandardMaterial({ map: foliageTex(), vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9 });
  M.fern = new THREE.MeshStandardMaterial({ map: fernTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9, color: '#e4f4c4', emissive: '#16240e', emissiveIntensity: 0.5 });
  // water
  M.ripple = rippleNormal(5, 256, 1); M.ripple.repeat.set(60, 30);
  M.lake = new THREE.MeshStandardMaterial({ color: '#23352f', roughness: 0.1, metalness: 0.7, normalMap: M.ripple, normalScale: new THREE.Vector2(0.55, 0.55), transparent: true, opacity: 0.93, depthWrite: false });
  M.riverMap = riverTex(); M.riverN = rippleNormal(9, 256, 1.6);
  M.riverN.offset = M.riverMap.offset; M.riverN.repeat = M.riverMap.repeat; M.riverMap.repeat.set(2, 1);
  M.river = new THREE.MeshStandardMaterial({ color: '#5b7068', map: M.riverMap, roughness: 0.16, metalness: 0.5, normalMap: M.riverN, normalScale: new THREE.Vector2(0.9, 0.9), transparent: true, opacity: 0.86, depthWrite: false });
  M.flowMap = flowTex();
  M.flow = new THREE.MeshStandardMaterial({ color: '#e8f0f0', map: M.flowMap, roughness: 0.5, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, emissive: '#8a9494', emissiveIntensity: 0.25 });
  M.mist = new THREE.SpriteMaterial({ color: '#dfe6e6', transparent: true, opacity: 0.16, depthWrite: false, fog: true });
  MATS = M;
  return M;
}

/** Multiply a large weathering map (second UV set `aMacro`) over a tiling MeshStandardMaterial. */
function patchMacro(mat, tex) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uMacro = { value: tex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aMacro;\nvarying vec2 vMacro;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMacro = aMacro;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMacro;\nvarying vec2 vMacro;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 mk = texture2D(uMacro, vMacro).rgb; diffuseColor.rgb *= mk * 2.9; }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float mw = texture2D(uMacro, vMacro).g; roughnessFactor *= mix(0.72, 1.0, smoothstep(0.12, 0.3, mw)); }');
  };
  mat.customProgramCacheKey = () => 'dm_macro';
}

/** Ground: base map (forest floor) + rock + gravel, weights in attribute aMix (x = rock, y = gravel). */
function patchGround(mat, L) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uRock: { value: L.rock }, uRockN: { value: L.rockN }, uGrav: { value: L.grav }, uGravN: { value: L.gravN } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aMix;\nvarying vec2 vMix;\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix = aMix; vWp = (modelMatrix * vec4(position, 1.0)).xyz;');
    const nm = THREE.ShaderChunk.normal_fragment_maps, key = 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;';
    if (!nm.includes(key)) console.warn('[dam-kit] normal chunk changed: ground layers keep the base normal map');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRock, uRockN, uGrav, uGravN;\nvarying vec2 vMix;\nvarying vec3 vWp;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 rk = texture2D(uRock, vWp.xz / 6.0).rgb * 0.55 + texture2D(uRock, vWp.xz / 23.0 + 0.37).rgb * 0.45;
          vec3 gv = texture2D(uGrav, vWp.xz / 2.6).rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, gv * 1.45, vMix.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, rk * 1.35, vMix.x); }`)
      .replace('#include <normal_fragment_maps>', nm.replace(key, key + '\n mapN = mix(mapN, texture2D(uGravN, vWp.xz / 2.6).xyz * 2.0 - 1.0, vMix.y); mapN = normalize(mix(mapN, (texture2D(uRockN, vWp.xz / 6.0).xyz * 2.0 - 1.0) * vec3(1.6, 1.6, 1.0), vMix.x));'));
  };
  mat.customProgramCacheKey = () => 'dm_ground';
}

// ------------------------------------------------------------ merged geometry builder
const _c = new THREE.Color();
const rgb = (color) => (Array.isArray(color) ? color : (_c.set(color), [_c.r, _c.g, _c.b]));

export class Builder {
  constructor(macro) { this.p = []; this.n = []; this.u = []; this.c = []; this.m = macro ? [] : null; this.uvs = 0.25; }
  _v(v, nx, ny, nz, col, uv, mu) { this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); this.u.push(uv[0], uv[1]); if (this.m) this.m.push(mu ? mu[0] : 0.5, mu ? mu[1] : 0.99); }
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
        const q = [[A, [ua, len * s]], [D, [ua, (len + l) * s]], [C2, [ub, (len + l) * s]], [A, [ua, len * s]], [C2, [ub, (len + l) * s]], [B, [ub, len * s]]];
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
    if (this.m) g.setAttribute('aMacro', new THREE.Float32BufferAttribute(this.m, 2));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true;
    return m;
  }
}

export class DamKit {
  constructor(w) {
    this.w = w;
    const M = kitMats(w);
    Object.assign(w.M, { dm_conc: M.conc, dm_mossy: M.mossy, dm_rock: M.rock, dm_steel: M.steel, dm_gravel: M.gravel, dm_bark: M.bark });
    this.M = M;
    this.region = 'dam';
    this.builders = new Map();
    this.gp = []; this.gc = [];                 // self-lit boxes
    this.lp = []; this.lc = []; this.pp = []; this.pu = [];   // outdoor lamp lenses + light pools
    this.sp = []; this.su = []; this.sn = [];   // sign quads
    this.signs = [];
    this.inst = { cedar: [], fern: [], rock: [], lod: [] };
  }

  /** Builder for a material ('conc','mossy','rock','steel','gravel','bark','face','solid', or a World.M key such as 'asphalt'). */
  b(mat) {
    const key = mat + '|' + this.region;
    let b = this.builders.get(key);
    if (!b) { b = new Builder(mat === 'face'); b.matKey = mat; if (mat === 'solid') b.uvs = 0.25; this.builders.set(key, b); }
    return b;
  }

  /** Self-lit box (lamp lens, indicator). k = brightness. */
  glow(x0, y0, z0, x1, y1, z1, color, k = 2.2) {
    const col = rgb(color).map((v) => v * k);
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    for (const f of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) for (const k2 of [0, 1, 2, 0, 2, 3]) { const p = v[f[k2]]; this.gp.push(p[0], p[1], p[2]); this.gc.push(col[0], col[1], col[2]); }
  }

  /** Lettered board. face: 'n','s','e','w' or a yaw angle (direction it looks: 0 = +z). (x, y, z) = centre. */
  sign(text, x, y, z, face, wd, h, { bg = '#1d2a3a', fg = '#e8e4d6', sub = '', off = 0.03, style = '' } = {}) {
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
  lamp(x, y, z, r = 0.16, color = '#ffe2b0', ground = null) {
    const col = rgb(color).map((v) => v * 2.4);
    const v = [[x - r, y - 0.05, z - r], [x + r, y - 0.05, z - r], [x + r, y, z - r], [x - r, y, z - r], [x - r, y - 0.05, z + r], [x + r, y - 0.05, z + r], [x + r, y, z + r], [x - r, y, z + r]];
    for (const f of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) for (const k2 of [0, 1, 2, 0, 2, 3]) { const q = v[f[k2]]; this.lp.push(q[0], q[1], q[2]); this.lc.push(col[0], col[1], col[2]); }
    (this.w.dmLamps ||= []).push([x, y, z]);
    if (ground != null) { const R = 5.5, g = ground + 0.05; for (const [dx, dz, u, t] of [[-R, R, 0, 0], [R, R, 1, 0], [R, -R, 1, 1], [-R, R, 0, 0], [R, -R, 1, 1], [-R, -R, 0, 1]]) { this.pp.push(x + dx, g, z + dz); this.pu.push(u, t); } }
  }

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
    } else {
      const xm = (x0 + x1) / 2, yo = y - (over / ((x1 - x0) / 2)) * rise;
      B.quad([X0, yo, Z0], [xm, y + rise, Z0], [xm, y + rise, Z1], [X0, yo, Z1], color); B.quad([xm, y + rise, Z0], [X1, yo, Z0], [X1, yo, Z1], [xm, y + rise, Z1], color);
      B.quad([X0, yo - e, Z1], [xm, y + rise - e, Z1], [xm, y + rise - e, Z0], [X0, yo - e, Z0], color); B.quad([xm, y + rise - e, Z1], [X1, yo - e, Z1], [X1, yo - e, Z0], [xm, y + rise - e, Z0], color);
      E.tri([x0, y, z0], [xm, y + rise, z0], [x1, y, z0], endColor); E.tri([x0, y, z1], [x1, y, z1], [xm, y + rise, z1], endColor);
    }
  }

  /**
   * Enterable box building: walls with door / window openings, floor, roof slab (flat) or gable.
   * doors / wins: { n, s, e, w: [{ at, w, h | y0, y1 }] }; hole = { x0, z0, x1, z1 } stair opening in the roof slab.
   */
  bld(d) {
    const w = this.w;
    const { x0, z0, x1, z1, y0 = 0, h = 3.2, mat = 'dm_conc', color = '#c4c1b6', t = 0.3, doors = {}, wins = {}, roof = 'flat', ridge = 'x', roofColor = '#6b6f6c', rise = 1.5, floorMat = 'floor', lamps = true, slab = true, hole = null, slabMat = 'dm_conc', floor = true, roofMat = 'roof', over = 0.5, ground = true } = d;
    const ops = (s) => [...(doors[s] || []).map((p) => ({ at: p.at, w: p.w || 2, y0: 0, y1: p.h || 2.2 })), ...(wins[s] || []).map((p) => ({ at: p.at, w: p.w || 1.4, y0: p.y0 ?? 1.0, y1: p.y1 ?? 2.1 }))];
    const o = { color };
    w.wall('x', z0, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops('n'), o);
    w.wall('x', z1, x0 - t / 2, x1 + t / 2, y0, h, t, mat, ops('s'), o);
    w.wall('z', x0, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops('w'), o);
    w.wall('z', x1, z0 + t / 2, z1 - t / 2, y0, h, t, mat, ops('e'), o);
    if (floor) w.B(x0, y0 - 0.3, z0, x1, y0 + 0.04, z1, floorMat, { collide: !ground });
    if (slab) {
      const R = { x0: x0 - 0.3, z0: z0 - 0.3, x1: x1 + 0.3, z1: z1 + 0.3 };
      const parts = hole ? [{ ...R, x1: hole.x0 }, { ...R, x0: hole.x1 }, { x0: hole.x0, x1: hole.x1, z0: R.z0, z1: hole.z0 }, { x0: hole.x0, x1: hole.x1, z0: hole.z1, z1: R.z1 }] : [R];
      for (const q of parts) if (q.x1 - q.x0 > 0.02 && q.z1 - q.z0 > 0.02) w.B(q.x0, y0 + h, q.z0, q.x1, y0 + h + 0.25, q.z1, slabMat, { color: roof === 'flat' ? roofColor : color });
    }
    if (roof === 'gable') this.gable(x0, z0, x1, z1, y0 + h + 0.25, rise, ridge, roofColor, color, over, roofMat);
    if (lamps && slab) (w.rooms ||= []).push({ x0, z0, x1, z1, y0, h });
  }

  // ---------------- instanced vegetation
  cedar(x, y, z, h = 18, s = 1) { this.inst.cedar.push([x, y, z, h, s, Math.random() * 6.28]); }
  fern(x, y, z, s = 1) { this.inst.fern.push([x, y, z, s, Math.random() * 6.28]); }
  boulder(x, y, z, sx, sy = sx, sz = sx, rot = Math.random() * 6.28) { this.inst.rock.push([x, y, z, sx, sy, sz, rot]); }

  _vegetation() {
    const w = this.w, M = this.M, R = mulberry32(991);
    const dummy = new THREE.Object3D();
    const chunked = (list, size) => { const m = new Map(); for (const t of list) { const k = Math.floor((t[0] + 600) / size) + ':' + Math.floor((t[2] + 600) / size); (m.get(k) || m.set(k, []).get(k)).push(t); } return [...m.values()]; };
    // ---- cedar: tapered trunk + stacked drooping cone shells (unit height 1, radius scaled by height)
    if (this.inst.cedar.length) {
      const tb = new Builder(false); tb.uvs = 1.2;
      tb.cyl(0, 0, 0, 0.022, 0.97, [1, 1, 1], { rTop: 0.004, seg: 6, caps: false });
      for (let k = 0; k < 5; k++) { const a = k * 1.9, y = 0.2 + k * 0.045; tb.bar([0, y, 0], [Math.cos(a) * 0.07, y - 0.012, Math.sin(a) * 0.07], 0.006, [0.8, 0.75, 0.7]); }   // dead lower branches
      const trunkG = tb.build(M.bark).geometry;
      const fp = [], fn = [], fu = [], fc = [];
      const tiers = 11, seg = 8;
      for (let t = 0; t < tiers; t++) {
        const f = t / (tiers - 1), yTop = lerp(0.4, 1.0, f) + (t < tiers - 1 ? (R() - 0.5) * 0.02 : 0), drop = lerp(0.2, 0.1, f), rot = t * 0.83 + R();
        const prof = Math.pow(1 - f, 0.8) * (f < 0.12 ? 0.72 + f * 2.3 : 1), rad = 0.02 + 0.1 * prof, shade = lerp(0.55, 1.0, f);
        const ax = (R() - 0.5) * 0.014, az = (R() - 0.5) * 0.014, ring = [];
        for (let i = 0; i < seg; i++) { const a = rot + (i / seg) * PI * 2, j = 0.7 + R() * 0.55; ring.push([Math.cos(a) * rad * j + ax, yTop - drop * (0.8 + R() * 0.4), Math.sin(a) * rad * j + az, a]); }
        for (let i = 0; i < seg; i++) {
          const q0 = ring[i], q1 = ring[(i + 1) % seg], a0 = q0[3], a1 = a0 + (PI * 2) / seg, am = (a0 + a1) / 2;
          const n0 = [Math.cos(a0) * 0.8, 0.6, Math.sin(a0) * 0.8], n1 = [Math.cos(a1) * 0.8, 0.6, Math.sin(a1) * 0.8], nt = [Math.cos(am) * 0.5, 0.86, Math.sin(am) * 0.5];
          fp.push(ax, yTop, az, q1[0], q1[1], q1[2], q0[0], q0[1], q0[2]); fn.push(...nt, ...n1, ...n0);
          const u0 = (i / seg) * 3 + t * 0.37, u1 = ((i + 1) / seg) * 3 + t * 0.37;
          fu.push((u0 + u1) / 2, 1, u1, 0, u0, 0);
          const cT = shade * 0.62, cB = shade;
          fc.push(cT * 0.8, cT, cT * 0.8, cB * 0.9, cB, cB * 0.85, cB * 0.9, cB, cB * 0.85);
        }
      }
      const folG = new THREE.BufferGeometry();
      folG.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); folG.setAttribute('normal', new THREE.Float32BufferAttribute(fn, 3));
      folG.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2)); folG.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
      const col = new THREE.Color();
      for (const list of chunked(this.inst.cedar, 70)) {
        const tm = new THREE.InstancedMesh(trunkG, M.bark, list.length), fm = new THREE.InstancedMesh(folG, M.foliage, list.length);
        list.forEach(([x, y, z, h, s, rot], i) => {
          dummy.position.set(x, y - 0.3, z); dummy.rotation.set((R() - 0.5) * 0.05, rot, (R() - 0.5) * 0.05); dummy.scale.set(h * s, h, h * s); dummy.updateMatrix();
          tm.setMatrixAt(i, dummy.matrix); fm.setMatrixAt(i, dummy.matrix);
          const g = 0.78 + R() * 0.34; col.setRGB(g * (0.86 + R() * 0.2), g, g * (0.8 + R() * 0.2)); fm.setColorAt(i, col);
        });
        for (const m of [tm, fm]) { m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); w.objects.add(m); }
      }
    }
    // ---- far trees: two stacked cones, no trunk (the forested mountains round the valley)
    if (this.inst.lod.length) {
      const fb = new Builder(false);
      fb.cyl(0, 0, 0, 0.02, 0.4, [0.2, 0.16, 0.12], { rTop: 0.015, seg: 4, caps: false }); fb.cyl(0, 0.34, 0, 0.115, 0.36, [0.09, 0.15, 0.08], { rTop: 0.055, seg: 6, caps: false }); fb.cyl(0, 0.62, 0, 0.075, 0.38, [0.13, 0.2, 0.11], { rTop: 0, seg: 6, caps: false });
      const g = fb.build(M.far).geometry, col = new THREE.Color();
      for (const list of chunked(this.inst.lod, 240)) {
        const m = new THREE.InstancedMesh(g, M.far, list.length);
        list.forEach(([x, y, z, h, s], i) => { dummy.position.set(x, y - 0.5, z); dummy.rotation.set(0, R() * 6.3, 0); dummy.scale.set(h * s, h, h * s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); const k = 0.8 + R() * 0.4; col.setRGB(k * (0.86 + R() * 0.2), k, k * 0.82); m.setColorAt(i, col); });
        m.castShadow = false; m.receiveShadow = false; m.computeBoundingSphere(); w.objects.add(m);
      }
    }
    // ---- ferns / undergrowth: three crossed cards
    if (this.inst.fern.length) {
      const g = new THREE.BufferGeometry(), p = [], u = [], n = [];
      for (let k = 0; k < 3; k++) { const a = (k / 3) * PI, cs = Math.cos(a) * 0.5, sn = Math.sin(a) * 0.5; p.push(-cs, 0, -sn, cs, 0, sn, cs, 0.8, sn, -cs, 0, -sn, cs, 0.8, sn, -cs, 0.8, -sn); u.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); for (let i = 0; i < 6; i++) n.push(0, 1, 0); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      for (const list of chunked(this.inst.fern, 70)) {
        const m = new THREE.InstancedMesh(g, M.fern, list.length);
        const fc2 = new THREE.Color();
        list.forEach(([x, y, z, s, rot], i) => { dummy.position.set(x, y - 0.05, z); dummy.rotation.set(0, rot, 0); dummy.scale.set(s, s * (0.8 + R() * 0.5), s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); const k = 0.75 + R() * 0.5; fc2.setRGB(k * (0.8 + R() * 0.45), k, k * (0.6 + R() * 0.3)); m.setColorAt(i, fc2); });
        m.receiveShadow = true; m.computeBoundingSphere(); w.objects.add(m);
      }
    }
    // ---- boulders: a lumpy icosphere, stretched per instance
    if (this.inst.rock.length) {
      const g = new THREE.IcosahedronGeometry(1, 1), nz = createNoise2D(31), pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = 1 + nz(x * 1.7 + y, z * 1.7 - y) * 0.28; pos.setXYZ(i, x * k, Math.max(-0.45, y * k * 0.8), z * k); }
      g.computeVertexNormals();
      const uv = new Float32Array(pos.count * 2); for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) * 0.4 + pos.getZ(i) * 0.2; uv[i * 2 + 1] = pos.getY(i) * 0.4 + pos.getZ(i) * 0.2; }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const cl = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { const k = 0.75 + (pos.getY(i) + 0.5) * 0.3; cl[i * 3] = k; cl[i * 3 + 1] = k; cl[i * 3 + 2] = k * 0.98; }
      g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
      for (const list of chunked(this.inst.rock, 90)) {
        const m = new THREE.InstancedMesh(g, M.rock, list.length);
        list.forEach(([x, y, z, sx, sy, sz, rot], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, rot, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
        m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); w.objects.add(m);
      }
    }
  }

  finish() {
    const w = this.w, M = this.M;
    const matOf = (k) => M[k] || w.M[k] || M.solid;
    for (const b of this.builders.values()) { const m = b.build(matOf(b.matKey)); if (m) w.objects.add(m); }
    this._vegetation();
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
    }
    if (this.pp.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.pp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.pu, 2));
      M.pool = M.pool || new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#ffd9a0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 });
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
          for (let k = 0; k < 6; k++) { c.fillStyle = `rgba(96,52,24,${R() * 0.2})`; c.fillRect(x + R() * cw, y, 2 + R() * 10, ch * (0.3 + R() * 0.7)); }
        });
      }, { w: SIGN_PX, h: SIGN_PY });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.sp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.sn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.su, 2));
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissiveMap: tex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.1, side: THREE.DoubleSide }));
      m.receiveShadow = true; w.objects.add(m);
    }
  }
}

export { surfacesPBR };
