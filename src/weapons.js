import * as THREE from 'three';
import { clamp, damp, lerp, rand, glowTexture, canvasTexture } from './utils.js';
import { ITEMS } from './items.js';
import { rarityOf } from './rarity.js';   // glowing melee accents only for epic+
import { applySkin } from './skins.js';
import { inspectPose } from './inspect.js';
import { MeleeViewFX, meleeFxKey } from './melee-fx.js';
import { getWeaponGLB, getMeleeGLB, getModGLB, getArmGLB, sharedGeometry, WEAPON_MODELS_EVENT } from './weapon-models.js';
import { buildSightModel } from './sight-models.js';

// ---------------- materials ----------------
const MAT = {};
function mats() {
  if (MAT.ready) return MAT;
  MAT.ready = true;
  MAT.metal = new THREE.MeshStandardMaterial({ color: '#4a4d52', metalness: 0.75, roughness: 0.4 });
  MAT.metal2 = new THREE.MeshStandardMaterial({ color: '#585c61', metalness: 0.7, roughness: 0.45 });
  MAT.polymer = new THREE.MeshStandardMaterial({ color: '#34363a', metalness: 0.1, roughness: 0.6 });
  MAT.tan = new THREE.MeshStandardMaterial({ color: '#7a6a4e', metalness: 0.1, roughness: 0.75 });
  MAT.olive = new THREE.MeshStandardMaterial({ color: '#4a4f3a', metalness: 0.1, roughness: 0.75 });
  MAT.wood = new THREE.MeshStandardMaterial({ color: '#6b4428', metalness: 0, roughness: 0.6 });
  MAT.glove = new THREE.MeshStandardMaterial({ color: '#2e2f2c', roughness: 0.85 });
  MAT.sleeve = new THREE.MeshStandardMaterial({ color: '#3f4535', roughness: 1, map: canvasTexture(64, (c, w) => { c.fillStyle = '#888'; c.fillRect(0, 0, w, w); for (let i = 0; i < 60; i++) { c.fillStyle = ['#5a5f48', '#6d6a52', '#4a4d3c', '#7a7860'][i % 4]; c.beginPath(); c.arc(Math.random() * w, Math.random() * w, 4 + Math.random() * 8, 0, 7); c.fill(); } }) });
  MAT.lens = new THREE.MeshStandardMaterial({ color: '#204050', metalness: 1, roughness: 0.05, emissive: '#081820' });
  MAT.dot = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a2a').multiplyScalar(3) });
  MAT.glass = new THREE.MeshStandardMaterial({ color: '#7fb4c8', metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false });
  // smoked translucent polymer (top-mounted magazine shells): rounds stay visible through it
  MAT.tmag = new THREE.MeshStandardMaterial({ color: '#5a2a2e', metalness: 0.1, roughness: 0.18, transparent: true, opacity: 0.42, depthWrite: false, emissive: '#1a0507' });
  MAT.laser = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2020').multiplyScalar(3) });
  MAT.lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4d8').multiplyScalar(2) });
  MAT.brass = new THREE.MeshStandardMaterial({ color: '#c8a050', metalness: 0.9, roughness: 0.3 });
  return MAT;
}

const box = (g, w, h, d, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); g.add(mesh); return mesh;
};
const cyl = (g, r, len, m, x, y, z, axis = 'z', seg = 12) => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m);
  mesh.position.set(x, y, z);
  if (axis === 'z') mesh.rotation.x = Math.PI / 2; else if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  g.add(mesh); return mesh;
};

// ---------------- melee weapons ----------------
export const MELEE = new Set(['knife', 'karambit', 'tanto', 'bowie', 'machete', 'tomahawk', 'hotblade']);
MELEE.add('sledge');   // boss trophy 破城槌「鬼砕き」 (src/bosses.js)
const KMAT = {};
function kmats() {
  if (KMAT.ready) return KMAT;
  KMAT.ready = true;
  KMAT.black = new THREE.MeshStandardMaterial({ color: '#1c1d20', metalness: 0.6, roughness: 0.55 });        // blackened steel
  KMAT.satin = new THREE.MeshStandardMaterial({ color: '#9aa0a6', metalness: 0.9, roughness: 0.32 });        // satin steel
  KMAT.edge = new THREE.MeshStandardMaterial({ color: '#d8dde2', metalness: 1, roughness: 0.12 });           // honed edge
  KMAT.dark = new THREE.MeshStandardMaterial({ color: '#3a3d38', metalness: 0.7, roughness: 0.5 });          // dark carbon steel
  KMAT.rubber = new THREE.MeshStandardMaterial({ color: '#1a1a1a', metalness: 0, roughness: 0.9 });
  KMAT.cord = new THREE.MeshStandardMaterial({ color: '#4d5140', metalness: 0, roughness: 1 });
  KMAT.wood = new THREE.MeshStandardMaterial({ color: '#5a3520', metalness: 0, roughness: 0.55 });
  KMAT.brass = new THREE.MeshStandardMaterial({ color: '#b8893c', metalness: 0.9, roughness: 0.3 });
  KMAT.g10 = new THREE.MeshStandardMaterial({ color: '#2c2f33', metalness: 0.15, roughness: 0.7 });
  KMAT.graphite = new THREE.MeshStandardMaterial({ color: '#141416', metalness: 0.8, roughness: 0.35 });
  return KMAT;
}

/** Flat blade/axe-head profile: pts in (along blade → -Z, up → +Y); ['q', cx, cy, x, y] = curve. faces/edge = materials. */
function profile(g, pts, thick, faces, edge, x = 0, y = 0, z = 0) {
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) if (p[0] === 'q') sh.quadraticCurveTo(p[1], p[2], p[3], p[4]); else sh.lineTo(p[0], p[1]);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.45, bevelSize: thick * 0.55, bevelSegments: 1, curveSegments: 10 });
  geo.translate(0, 0, -thick / 2);
  const m = new THREE.Mesh(geo, [faces, edge]);
  m.rotation.y = Math.PI / 2; m.position.set(x, y, z); g.add(m); return m;
}

// karambit GLB materials (by Blender material name). Skins (skins.js applyMeleeSkin) repaint 'blade'/'tang'
// (metal 0.5-0.9) and keep the honed edge (metal 1 / rough 0.12), G10 scales, pins and the glow inlay.
let KGLB = null;
function karambitMats() {
  if (KGLB) return KGLB;
  const noise = (ctx, w, h, base, amp, n, sz) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const v = Math.floor(128 + (Math.random() - 0.5) * amp);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      const r = sz * (0.4 + Math.random());
      ctx.fillRect(Math.random() * w, Math.random() * h, r, r * (0.3 + Math.random()));
    }
  };
  // stonewash: random tumbled scratches in the roughness channel (G)
  const wash = canvasTexture(256, (ctx, w, h) => {
    noise(ctx, w, h, '#7a7a7a', 160, 2600, 3);
    ctx.lineWidth = 0.6;
    for (let i = 0; i < 500; i++) {
      const v = 70 + Math.random() * 120; ctx.strokeStyle = `rgba(${v},${v},${v},0.5)`;
      const x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI, l = 2 + Math.random() * 9;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
  }, { repeat: 6, srgb: false });
  // G10: layered glass-fibre weave bumps (normal-ish via bumpMap)
  const g10 = canvasTexture(128, (ctx, w, h) => {
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
      const v = 90 + ((x / 4 + y / 4) % 2) * 60 + Math.random() * 50;
      ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.beginPath(); ctx.arc(x + 2, y + 2, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  }, { repeat: 14, srgb: false });
  KGLB = {
    blade: new THREE.MeshStandardMaterial({ color: '#202226', metalness: 0.78, roughness: 0.5, roughnessMap: wash }),
    tang: new THREE.MeshStandardMaterial({ color: '#17181b', metalness: 0.7, roughness: 0.55, roughnessMap: wash }),
    edge: new THREE.MeshStandardMaterial({ color: '#e2e6ea', metalness: 1, roughness: 0.12 }),
    scale: new THREE.MeshStandardMaterial({ color: '#2b3029', metalness: 0.12, roughness: 0.78, bumpMap: g10, bumpScale: 1.6 }),
    pin: new THREE.MeshStandardMaterial({ color: '#a6abb0', metalness: 0.95, roughness: 0.3 }),
    socket: new THREE.MeshStandardMaterial({ color: '#0b0b0c', metalness: 0.2, roughness: 0.8 }),
  };
  return KGLB;
}

/** Karambit from tools/blender/melee.py: same envelope as the procedural one (ring pivot (0,-0.004,0.055)). */
function karambitGLB(g, out, src) {
  const K = karambitMats(), crimson = gm(out, '#ff2a44', 1.5);
  src.traverse((n) => {
    if (!n.isMesh) return;
    const c = n.clone();
    c.geometry = n.geometry.clone();
    c.geometry.applyMatrix4(n.matrixWorld);           // bake (nodes are top level; keeps the skin UV remap simple)
    c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.set(1, 1, 1);
    const nm = n.material?.name || n.name;
    c.material = nm === 'glow' ? crimson : (K[nm] || K.blade);
    c.castShadow = false;
    g.add(c);
  });
  out.muzzle.position.set(0, -0.03, -0.17);
  out.glb = true;
}

// ---- boss trophy blades: own look on a shared model kind (item def `motion` → MELEE_VAR while building) ----
let MELEE_VAR = null;   // 'tsurara' (刺突刃「氷柱」, tanto kind) / 'oboro' (鉤爪「朧月」, karambit kind)

/** Crescent plate in the ring (YZ) plane: outer circle R minus a circle r shifted d toward the blade (-Z). */
function crescentGeo(R, r, d, thick, bevel = true) {
  const x = (R * R - r * r + d * d) / (2 * d), y = Math.sqrt(Math.max(0, R * R - x * x));   // horn tips (shape x → -Z, y → +Y)
  const th = Math.atan2(y, x), ph = Math.atan2(y, x - d);
  const sh = new THREE.Shape();
  sh.absarc(0, 0, R, th, Math.PI * 2 - th, false);         // outer rim round the back (+Z)
  sh.absarc(d, 0, r, Math.PI * 2 - ph, ph, true);          // inner hollow back to the top horn
  const geo = new THREE.ExtrudeGeometry(sh, { depth: thick, curveSegments: 28, bevelEnabled: bevel, bevelThickness: thick * 0.4, bevelSize: thick * 0.35, bevelSegments: 2 });
  geo.translate(0, 0, -thick / 2); geo.rotateY(Math.PI / 2);
  geo.userData.arc = th;   // outer rim spans [th, 2π - th]
  return geo;
}

/** 鉤爪「朧月」: the karambit GLB (same ring / grip, so the hand poses still fit) re-dressed in moonlight. */
function oborozuki(g, out, src) {
  const O = oboroMats(), luna = gm(out, '#a98cff', 1.5);
  if (src) {
    src.traverse((n) => {
      if (!n.isMesh) return;
      const c = n.clone();
      c.geometry = n.geometry.clone();
      c.geometry.applyMatrix4(n.matrixWorld);
      c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.set(1, 1, 1);
      const nm = n.material?.name || n.name;
      c.material = nm === 'glow' ? luna : (O[nm] || O.blade);
      c.castShadow = false;
      g.add(c);
    });
    out.glb = true;
  } else {   // procedural fallback (same envelope as the procedural karambit)
    box(g, 0.024, 0.03, 0.085, O.scale, 0, 0, -0.005);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0042, 8, 24), O.tang);
    ring.rotation.y = Math.PI / 2; ring.position.set(0, -0.004, 0.055); g.add(ring);
    box(g, 0.0255, 0.003, 0.07, luna, 0, 0.0155, -0.005);
    profile(g, [[0, 0.012], ['q', 0.075, 0.022, 0.112, -0.046], ['q', 0.07, -0.004, 0.0, -0.012]], 0.0035, O.blade, O.edge, 0, 0.002, -0.045);
  }
  // crescent-moon ring: a silver moon wrapped round the back of the finger ring (never inside the 12.8mm hole)
  const C = new THREE.Vector3(0, -0.004, 0.055);
  const moon = new THREE.Mesh(crescentGeo(0.0272, 0.0235, 0.009, 0.0026), O.moon);
  moon.position.copy(C); g.add(moon);
  const th = moon.geometry.userData.arc;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0283, 0.00085, 6, 48, Math.PI * 2 - th * 2 - 0.16), luna);   // glowing outer rim
  rim.rotation.set(0, Math.PI / 2, th + 0.08, 'YXZ'); rim.position.copy(C); g.add(rim);
  // little crescent moons inlaid on both blade flats near the ricasso
  const emb = crescentGeo(0.0052, 0.0046, 0.0022, 0.0004, false);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(emb, luna);
    m.position.set(s * 0.00225, 0.0045, -0.062); m.rotation.x = -0.9; g.add(m);
  }
  out.muzzle.position.set(0, -0.03, -0.17);
}

/** 刺突刃「氷柱」: long diamond-section needle stiletto in ice-blue steel, frost-lit edges, tsuka-ito wrap, crystal pommel. */
let TMAT = null;
function tsuraraMats() {
  if (TMAT) return TMAT;
  TMAT = {
    blade: new THREE.MeshStandardMaterial({ color: '#86a9c0', metalness: 0.88, roughness: 0.22 }),
    steel: new THREE.MeshStandardMaterial({ color: '#cfdde6', metalness: 0.95, roughness: 0.22 }),
    core: new THREE.MeshStandardMaterial({ color: '#141a24', metalness: 0.55, roughness: 0.55 }),
    wrap: new THREE.MeshStandardMaterial({ color: '#b7c8d6', metalness: 0, roughness: 0.92 }),
    ice: new THREE.MeshStandardMaterial({ color: '#cfeeff', metalness: 0.1, roughness: 0.06, transparent: true, opacity: 0.82, emissive: '#3f8fc0', emissiveIntensity: 0.55 }),
    frost: new THREE.MeshBasicMaterial({ color: '#4fb8ff', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
  return TMAT;
}
function tsurara(g, out) {
  const T = tsuraraMats();
  // grip: dark core under a pale crossed tsuka-ito wrap (diamonds of core showing through)
  box(g, 0.019, 0.025, 0.104, T.core, 0, 0, 0.0);
  for (let i = 0; i < 6; i++) {
    const z = -0.043 + i * 0.0172;
    box(g, 0.0215, 0.0275, 0.0042, T.wrap, 0, 0, z, 0.62);
    box(g, 0.0215, 0.0275, 0.0042, T.wrap, 0, 0, z, -0.62);
  }
  cyl(g, 0.0148, 0.008, T.steel, 0, 0, -0.054, 'z', 6);          // hex ferrule
  cyl(g, 0.0142, 0.007, T.steel, 0, 0, 0.054, 'z', 6);           // hex butt cap
  // small swept guard: quillons reaching forward like icicles
  profile(g, [[0, 0.01], [0.003, 0.019], [0.015, 0.026], [0.007, 0.016], [0.007, -0.016], [0.015, -0.026], [0.003, -0.019], [0, -0.01]], 0.009, T.steel, T.steel, 0, 0, -0.058);
  // crystal pommel: hexagonal icicle pointing back
  const pc = new THREE.Mesh(new THREE.ConeGeometry(0.0095, 0.026, 6), T.ice);
  pc.rotation.x = Math.PI / 2; pc.position.set(0, 0, 0.0705); g.add(pc);
  // needle blade: 4-sided lathe = diamond section (edges at ±Y, centre ridges at ±X), flat-faceted
  const L = 0.25, z0 = -0.066;
  const P = [[0, 0], [0.0102, 0], [0.0102, 0.012], [0.0094, 0.03], [0.0079, 0.1], [0.0058, 0.17], [0.0034, 0.215], [0.0012, 0.242], [0, L]];
  const lathe = (pts, sx, grow = 0) => {
    const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r > 0 ? r + grow : 0, y)), 4).toNonIndexed();
    geo.rotateX(-Math.PI / 2); geo.scale(sx, 1, 1); geo.translate(0, 0, z0); geo.computeVertexNormals();
    return geo;
  };
  g.add(new THREE.Mesh(lathe(P, 0.4), T.blade));
  const ice = gm(out, '#9fe4ff', 1.4);
  const edgeP = P.slice(2).map(([r, y]) => [r, y]); edgeP.unshift([0, 0.012]);
  g.add(new THREE.Mesh(lathe(edgeP, 0.09, 0.0009), ice));       // frost-lit cutting edges (thin sheet proud of both ridges)
  const ridge = new THREE.Mesh(lathe(edgeP.map(([r, y]) => [r * 0.4 + 0.0005, y]), 1, 0), ice);
  ridge.scale.set(1, 0.07, 1); ridge.position.y = 0; g.add(ridge);  // glowing centre ridge line on both flats
  if (MELEE_GLOW) {
    const halo = new THREE.Mesh(lathe(edgeP, 0.55, 0.0022), T.frost);   // frosted translucent shell
    halo.renderOrder = 2; g.add(halo);
  }
  // rime crystals clinging to the ricasso
  for (const [x, y, z, s, r] of [[0.0035, 0.008, -0.07, 0.0034, 0.4], [-0.0035, -0.007, -0.072, 0.003, -0.6], [0.003, -0.009, -0.079, 0.0024, 1.1], [-0.003, 0.0095, -0.081, 0.0022, 2.2]]) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(s), T.ice);
    c.position.set(x, y, z); c.rotation.set(r, r * 0.7, 0.3); c.scale.set(0.7, 1.5, 0.9); g.add(c);
  }
  out.muzzle.position.set(0, 0.0, z0 - L - 0.004);
}

// 鉤爪「朧月」: violet-black stonewashed steel, lavender-silver hone, indigo G10, silver crescent-moon ring.
let OGLB = null;
function oboroMats() {
  if (OGLB) return OGLB;
  const K = karambitMats();
  OGLB = {
    blade: new THREE.MeshStandardMaterial({ color: '#1d1628', metalness: 0.8, roughness: 0.4, roughnessMap: K.blade.roughnessMap }),
    tang: new THREE.MeshStandardMaterial({ color: '#141019', metalness: 0.72, roughness: 0.5, roughnessMap: K.blade.roughnessMap }),
    edge: new THREE.MeshStandardMaterial({ color: '#ece6ff', metalness: 1, roughness: 0.12 }),
    scale: new THREE.MeshStandardMaterial({ color: '#29223f', metalness: 0.14, roughness: 0.74, bumpMap: K.scale.bumpMap, bumpScale: 1.6 }),
    pin: new THREE.MeshStandardMaterial({ color: '#c9c2e6', metalness: 0.95, roughness: 0.28 }),
    socket: new THREE.MeshStandardMaterial({ color: '#0b0a10', metalness: 0.2, roughness: 0.8 }),
    moon: new THREE.MeshStandardMaterial({ color: '#aaa3c6', metalness: 0.92, roughness: 0.32 }),
  };
  return OGLB;
}

// 破城槌「鬼砕き」 GLB materials (by Blender material name, tools/blender/melee.py sledge). Skins repaint the forged
// iron / horns / haft / lacquered straps (metal 0.5-0.8) and keep the polished face, rivets, leather wrap, grooves and glow.
let SGLB = null;
function sledgeMats() {
  if (SGLB) return SGLB;
  const wash = karambitMats().blade.roughnessMap;
  const leather = canvasTexture(128, (ctx, w, h) => {
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const v = 60 + Math.random() * 140; ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
  }, { repeat: 10, srgb: false });
  SGLB = {
    head: new THREE.MeshStandardMaterial({ color: '#1b1b1e', metalness: 0.78, roughness: 0.52, roughnessMap: wash }),
    horn: new THREE.MeshStandardMaterial({ color: '#211f1e', metalness: 0.7, roughness: 0.42, roughnessMap: wash }),
    haft: new THREE.MeshStandardMaterial({ color: '#17181b', metalness: 0.66, roughness: 0.5, roughnessMap: wash }),
    strap: new THREE.MeshStandardMaterial({ color: '#5c1a10', metalness: 0.55, roughness: 0.5, roughnessMap: wash }),
    face: new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 1, roughness: 0.16 }),
    rivet: new THREE.MeshStandardMaterial({ color: '#9a9ca0', metalness: 0.92, roughness: 0.3 }),
    wrap: new THREE.MeshStandardMaterial({ color: '#3a2418', metalness: 0.05, roughness: 0.82, bumpMap: leather, bumpScale: 1.2 }),
    groove: new THREE.MeshStandardMaterial({ color: '#060606', metalness: 0.2, roughness: 0.9 }),
  };
  return SGLB;
}

/** 破城槌 from tools/blender/melee.py: same envelope as the procedural sledge (head at z -0.45, face down, spike up). */
function sledgeGLB(g, out, src) {
  const S = sledgeMats(), ember = gm(out, '#ff3a1a', 1.4);
  src.updateMatrixWorld(true);
  src.traverse((n) => {
    if (!n.isMesh) return;
    const c = n.clone();
    c.geometry = n.geometry.clone();
    c.geometry.applyMatrix4(n.matrixWorld);
    c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.set(1, 1, 1);
    const nm = n.material?.name || n.name;
    c.material = nm === 'glow' ? ember : (S[nm] || S.head);
    c.castShadow = false;
    g.add(c);
  });
  out.muzzle.position.set(0, -0.12, -0.45);
  out.glb = true;
}

/** Accent glow material for a melee weapon (MeshBasic → untouched by skins; pulsed by the viewmodel). */
let MELEE_GLOW = true;   // set per item before building: only epic+ melee weapons get glowing accents
const meleeGlowFor = (item) => { try { return rarityOf(item) >= 3; } catch (e) { return true; } };
function gm(out, hex, k) {
  if (!MELEE_GLOW) {   // low rarity: plain dark-tinted metal accent, no glow / pulse
    return new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).lerp(new THREE.Color('#2a2b2e'), 0.78), metalness: 0.7, roughness: 0.4 });
  }
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
  out.glow = m; out.glowHex = hex; out.glowK = k;
  return m;
}

function buildMelee(kind, g, out, M) {
  const K = kmats();
  if (kind === 'knife') {
    box(g, 0.026, 0.03, 0.11, M.polymer, 0, 0, 0.0);                 // handle
    box(g, 0.05, 0.012, 0.014, M.metal, 0, 0.0, -0.058);              // guard
    const blade = new THREE.Group(); blade.position.set(0, 0.004, -0.065); g.add(blade);
    box(blade, 0.004, 0.03, 0.15, M.metal2, 0, 0, -0.075);           // blade
    box(blade, 0.0045, 0.008, 0.15, M.metal, 0, 0.014, -0.075);      // spine
    box(blade, 0.004, 0.021, 0.03, M.metal2, 0, -0.004, -0.158, 0.5);
    box(g, 0.03, 0.034, 0.012, M.metal, 0, 0, 0.058);                 // pommel
    out.muzzle.position.set(0, 0.02, -0.26);
  } else if (kind === 'karambit' && MELEE_VAR === 'oboro') {          // boss 鉤爪「朧月」
    oborozuki(g, out, window.__gzProceduralGuns ? null : getMeleeGLB('karambit'));
  } else if (kind === 'tanto' && MELEE_VAR === 'tsurara') {           // boss 刺突刃「氷柱」
    tsurara(g, out);
  } else if (kind === 'karambit' && getMeleeGLB('karambit') && !window.__gzProceduralGuns) {
    karambitGLB(g, out, getMeleeGLB('karambit'));
  } else if (kind === 'karambit') {
    // short grip, finger ring at the butt, claw blade curving down
    box(g, 0.024, 0.03, 0.085, K.g10, 0, 0, -0.005);
    for (let i = 0; i < 3; i++) box(g, 0.026, 0.004, 0.006, K.black, 0, -0.016, -0.03 + i * 0.022);   // finger grooves
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0055, 8, 20), K.black);
    ring.rotation.y = Math.PI / 2; ring.position.set(0, -0.004, 0.055); g.add(ring);
    const crimson = gm(out, '#ff2a44', 1.5);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(0.0135, 0.0016, 6, 24), crimson);   // glowing inner ring
    inner.rotation.y = Math.PI / 2; inner.position.copy(ring.position); g.add(inner);
    box(g, 0.0255, 0.003, 0.07, crimson, 0, 0.0155, -0.005);          // spine inlay
    profile(g, [[0, 0.012], ['q', 0.075, 0.022, 0.112, -0.046], ['q', 0.07, -0.004, 0.0, -0.012]], 0.0035, K.black, crimson, 0, 0.002, -0.045);
    out.muzzle.position.set(0, -0.03, -0.17);
  } else if (kind === 'tanto') {
    // paracord-wrapped skeleton handle, chisel tanto point
    box(g, 0.022, 0.03, 0.11, K.cord, 0, 0, 0.0);
    for (let i = 0; i < 6; i++) box(g, 0.024, 0.032, 0.004, K.black, 0, 0, -0.045 + i * 0.018, 0.5);   // wrap ridges
    box(g, 0.03, 0.044, 0.008, K.black, 0, -0.002, -0.058);           // guard
    box(g, 0.026, 0.026, 0.014, K.black, 0, 0, 0.061);                // pommel / glass breaker
    const violet = gm(out, '#9b5cff', 1.6);
    profile(g, [[0, 0.015], [0.162, 0.015], [0.178, 0.011], [0.152, -0.015], [0, -0.015]], 0.0045, K.black, violet, 0, 0.002, -0.062);
    box(g, 0.0062, 0.002, 0.12, violet, 0, 0.009, -0.13);             // glowing swedge line
    box(g, 0.0245, 0.004, 0.004, violet, 0, 0.02, -0.058);           // guard accent
    out.muzzle.position.set(0, 0.0, -0.25);
  } else if (kind === 'bowie') {
    // wood + brass, big clip-point blade
    box(g, 0.026, 0.034, 0.12, K.wood, 0, 0, 0.0);
    for (const z of [-0.03, 0.0, 0.03]) cyl(g, 0.004, 0.028, K.brass, 0, 0.002, z, 'x', 8);         // pins
    box(g, 0.014, 0.078, 0.012, K.brass, 0, 0.0, -0.064);             // crossguard
    box(g, 0.03, 0.038, 0.016, K.brass, 0, 0, 0.066);                 // pommel cap
    profile(g, [[0, 0.019], [0.13, 0.019], ['q', 0.172, 0.006, 0.212, -0.002], ['q', 0.17, -0.03, 0.105, -0.026], [0, -0.022]], 0.005, K.satin, K.edge, 0, 0.002, -0.07);
    const gold = gm(out, '#ffbe40', 1.5);
    box(g, 0.0068, 0.004, 0.12, gold, 0, 0.011, -0.13);               // glowing gold fuller
    for (const z of [-0.03, 0.0, 0.03]) cyl(g, 0.0022, 0.0285, gold, 0, 0.002, z, 'x', 8);         // lit pin cores
    out.muzzle.position.set(0, 0.0, -0.29);
  } else if (kind === 'machete') {
    box(g, 0.026, 0.034, 0.13, K.rubber, 0, 0, 0.01);
    for (let i = 0; i < 5; i++) box(g, 0.028, 0.036, 0.005, K.g10, 0, 0, -0.035 + i * 0.022);
    box(g, 0.03, 0.05, 0.012, K.rubber, 0, -0.004, 0.078);            // flared butt
    box(g, 0.02, 0.046, 0.008, K.black, 0, 0, -0.058);
    profile(g, [[0, 0.016], [0.29, 0.024], ['q', 0.355, 0.026, 0.375, 0.0], ['q', 0.345, -0.032, 0.27, -0.032], [0, -0.018]], 0.0045, K.dark, K.edge, 0, 0.0, -0.062);
    const wind = gm(out, '#7ff0ff', 1.35);
    box(g, 0.0078, 0.0032, 0.24, wind, 0, 0.012, -0.19, -0.03);       // wind-etched lines
    box(g, 0.0078, 0.0026, 0.17, wind, 0, 0.002, -0.17, -0.02);
    box(g, 0.0078, 0.0024, 0.09, wind, 0, -0.008, -0.13, -0.01);
    out.muzzle.position.set(0, 0.0, -0.44);
  } else if (kind === 'tomahawk') {
    // haft along -Z, bearded axe head (edge down), back spike
    box(g, 0.024, 0.03, 0.34, K.g10, 0, 0, -0.11);
    for (let i = 0; i < 7; i++) box(g, 0.026, 0.032, 0.006, K.cord, 0, 0, 0.04 - i * 0.016);   // cord wrap
    box(g, 0.03, 0.036, 0.016, K.black, 0, 0, 0.064);                 // butt cap
    const head = new THREE.Group(); g.add(head);
    const fire = gm(out, '#ff6a1a', 1.7);
    profile(head, [[0.24, 0.018], [0.305, 0.018], [0.312, -0.03], [0.34, -0.1], ['q', 0.29, -0.118, 0.235, -0.104], ['q', 0.262, -0.06, 0.25, -0.016]], 0.006, K.black, fire);
    for (const [y, z, r] of [[-0.03, -0.285, 0.5], [-0.055, -0.3, -0.4], [-0.075, -0.275, 0.9]]) box(head, 0.0095, 0.022, 0.0025, fire, 0, y, z, r);   // glowing cracks
    profile(head, [[0.25, 0.016], [0.292, 0.016], [0.276, 0.075]], 0.005, K.black, K.black);   // spike
    box(head, 0.03, 0.04, 0.07, K.black, 0, 0, -0.27);                // eye / socket
    out.muzzle.position.set(0, -0.06, -0.32);
  } else if (kind === 'hotblade') {
    // graphite blade with a molten edge, segmented grip with heat rings
    const glow = gm(out, '#ff6a1a', 2.2);
    box(g, 0.024, 0.03, 0.11, K.graphite, 0, 0, 0.0);
    for (let i = 0; i < 3; i++) cyl(g, 0.0175, 0.004, glow, 0, 0, -0.03 + i * 0.03, 'z', 12);    // heat rings
    profile(g, [[0, 0.022], [0.035, 0.026], [0.04, -0.026], [0, -0.022]], 0.012, K.graphite, K.black, 0, 0, -0.054);   // angular guard
    box(g, 0.028, 0.03, 0.02, K.graphite, 0, 0.0, 0.062, 0, 0, 0.785);   // pommel
    profile(g, [[0, 0.018], [0.095, 0.021], [0.198, 0.003], [0.206, 0.0], [0.135, -0.019], [0.03, -0.02], [0, -0.013]], 0.0045, K.graphite, glow, 0, 0.002, -0.088);
    box(g, 0.0068, 0.003, 0.13, glow, 0, 0.003, -0.15);               // glowing core channel
    // glow light anchor only: the view model drives one persistent light from it (adding a real light to the
    // view scene on weapon switch would recompile every view-model material)
    const L = new THREE.Object3D(); L.intensity = MELEE_GLOW ? 0.5 : 0; L.position.set(0, 0.02, -0.16); g.add(L);
    out.glowLight = L;
    out.muzzle.position.set(0, 0.0, -0.3);
  } else if (kind === 'sledge' && getMeleeGLB('sledge') && !window.__gzProceduralGuns) {
    sledgeGLB(g, out, getMeleeGLB('sledge'));
  } else if (kind === 'sledge') {
    // boss trophy: long steel haft, blocky breaching head (striking face down, spike up), rust-red bands
    const rust = new THREE.MeshStandardMaterial({ color: '#6a2a1a', metalness: 0.35, roughness: 0.7 });
    box(g, 0.026, 0.032, 0.5, K.dark, 0, 0, -0.18);                     // haft
    for (let i = 0; i < 6; i++) box(g, 0.029, 0.035, 0.007, K.cord, 0, 0, 0.05 - i * 0.017);   // grip wrap
    box(g, 0.032, 0.04, 0.02, K.black, 0, 0, 0.075);                    // butt cap
    for (const z of [-0.2, -0.3]) box(g, 0.03, 0.036, 0.018, rust, 0, 0, z);   // painted bands
    const head = new THREE.Group(); head.position.set(0, 0, -0.45); head.scale.setScalar(0.85); g.add(head);
    box(head, 0.07, 0.13, 0.09, K.dark, 0, -0.015, 0);                  // head block
    box(head, 0.074, 0.03, 0.094, rust, 0, 0.02, 0);                    // rust collar
    cyl(head, 0.052, 0.05, K.satin, 0, -0.1, 0, 'y', 14);               // striking face (down)
    cyl(head, 0.056, 0.008, K.edge, 0, -0.127, 0, 'y', 14);
    profile(head, [[-0.035, 0.05], [0.035, 0.05], [0.0, 0.14]], 0.03, K.black, K.edge);   // breaching spike (up)
    out.muzzle.position.set(0, -0.12, -0.45);
  }
  g.userData.melee = true;   // skins.js: blade-aware skin application
  g.rotation.set(-0.15, 0.35, -0.5);
  if (kind === 'tomahawk') g.rotation.set(0.25, 0.3, -0.2);
  if (kind === 'sledge') g.rotation.set(0.3, 0.28, -0.18);
  if (kind === 'machete') g.rotation.set(-0.05, 0.32, -0.45);
  g.add(out.mag);
  out.sightY = 0.0;
}

/** Clone a node of a cached glTF scene: own geometry (callers may bake transforms into it), shared materials. */
function cloneGLBNode(n, M) {
  const c = n.clone(true);
  c.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry = o.geometry.clone();
    const nm = o.material?.name;
    if (nm === 'lens') o.material = M.lens;           // keep the procedural FX materials (skins skip them)
    else if (nm === 'dot') o.material = M.dot;
    else if (nm === 'glass') o.material = M.glass;
    else if (nm === 'tmag') { o.material = M.tmag; o.renderOrder = 1; }   // translucent magazine shell: after the rounds inside it
    o.castShadow = false;
  });
  return c;
}

/** Gun built from a baked Blender model (tools/blender/guns.py). Same `out` contract as the procedural path. */
function buildGunGLB(kind, src) {
  const M = mats();
  const g = new THREE.Group();
  const out = { group: g, muzzle: new THREE.Object3D(), mag: new THREE.Group(), stock: new THREE.Group(), pump: null, sightY: 0.07, sightZ: -0.1, eject: new THREE.Vector3(0.03, 0.05, -0.05), glb: true };
  g.add(out.stock);
  const take = (name) => { const n = src.getObjectByName(name); return n ? cloneGLBNode(n, M) : null; };
  const body = take('body'); if (body) g.add(body);
  const stock = take('stock'); if (stock) out.stock.add(stock);
  // moving parts: wrap so their pivot (exported node origin) is the group position
  const wrap = (node, grp = new THREE.Group()) => { grp.position.copy(node.position); node.position.set(0, 0, 0); grp.add(node); return grp; };
  const mag = take('mag');
  if (mag) { wrap(mag, out.mag); if (kind === 'revolver') out.cyl = mag; }
  g.add(out.mag);
  const pump = take('pump'); if (pump) { out.pump = wrap(pump); g.add(out.pump); }
  const slide = take('slide'); if (slide) { g.add(slide); out.slide = slide; }
  const bolt = take('bolt'); if (bolt) { g.add(bolt); out.bolt = bolt; }
  const sight = take('sight'); if (sight) { out.sight = new THREE.Group(); out.sight.add(sight); g.add(out.sight); }
  // barrel (pivot = exposed root) + muzzle device (pivot = barrel tip): scaled / moved by barrel mods
  const barrel = take('barrel'); if (barrel) { g.add(barrel); out.barrel = barrel; }
  const mdev = take('mdev'); if (mdev) { g.add(mdev); out.mdev = mdev; }
  const pgrip = take('pgrip'); if (pgrip) { g.add(pgrip); out.pgrip = pgrip; }   // pistol grip (pivot = grip top), hidden by pgrip mods
  const e = (name) => src.getObjectByName(name);
  if (e('muzzle')) out.muzzle.position.copy(e('muzzle').position);
  if (e('sight_anchor')) { out.sightY = e('sight_anchor').position.y; out.sightZ = e('sight_anchor').position.z; }
  if (e('eject')) out.eject.copy(e('eject').position);
  // optional per-model anchors (guns whose layout differs from their kind's tables, e.g. the bullpup PDW smg_kb)
  if (e('rail')) { out.railY = e('rail').position.y; out.railZ = e('rail').position.z; }       // optic mount on the top rail
  if (e('lhand')) out.lhand = e('lhand').position.clone();                                    // support-hand rest
  if (e('grip_anchor')) out.gripAt = e('grip_anchor').position.clone();                       // foregrip rail contact
  if (e('tac_anchor')) out.tacAt = e('tac_anchor').position.clone();                          // tactical device centre
  if (e('mag_top')) out.topMag = true;                                                        // magazine rides on top (reload goes up)
  if (e('eye')) out.eyeZ = e('eye').position.z;                                               // ADS eye distance behind the grip (default 0.24)
  if (stock) out.stockAt = stock.position.clone();
  // weapon-specific attachment meshes ship inside the gun GLB as x_<slot> nodes (origin = mount point);
  // mountModMeshes clones them on demand (mods with glbPart), so they never sit hidden in the gun group
  out.src = src;
  g.add(out.muzzle);
  return out;
}

/** Gun models: origin = grip/trigger area, barrel toward -Z. sightY = height of sight line. */
function buildGun(kind, variant) {
  const glb = window.__gzProceduralGuns ? null : ((variant && getWeaponGLB(variant)) || getWeaponGLB(kind));   // flag: debug/compare the fallback
  if (glb) return buildGunGLB(kind, glb);
  const M = mats();
  const g = new THREE.Group();
  const out = { group: g, muzzle: new THREE.Object3D(), mag: new THREE.Group(), stock: new THREE.Group(), pump: null, sightY: 0.07, sightZ: -0.1, eject: new THREE.Vector3(0.03, 0.05, -0.05) };
  g.add(out.stock);
  const st = out.stock;
  if (kind === 'pistol') {
    box(g, 0.032, 0.034, 0.19, M.metal2, 0, 0.055, -0.07);       // slide
    box(g, 0.03, 0.022, 0.16, M.polymer, 0, 0.028, -0.06);       // frame
    box(g, 0.03, 0.1, 0.045, M.polymer, 0, -0.02, 0.01, 0.25);   // grip
    box(g, 0.004, 0.012, 0.008, M.metal, 0, 0.077, -0.155);       // front sight
    box(g, 0.022, 0.01, 0.008, M.metal, 0, 0.077, 0.015);         // rear sight
    box(g, 0.006, 0.02, 0.025, M.polymer, 0, 0.008, -0.03);       // trigger guard
    const mag = box(out.mag, 0.025, 0.095, 0.036, M.metal, 0, 0, 0, 0.25); mag.position.set(0, -0.035, 0.012);
    g.add(out.mag);
    out.muzzle.position.set(0, 0.055, -0.17);
    out.sightY = 0.08; out.eject.set(0.02, 0.06, -0.06);
    out.slide = g.children[0];
  } else if (kind === 'smg') {
    box(g, 0.045, 0.065, 0.3, M.metal, 0, 0.04, -0.1);
    cyl(g, 0.012, 0.12, M.metal, 0, 0.045, -0.31);
    box(g, 0.035, 0.09, 0.04, M.polymer, 0, -0.03, 0.03, 0.2);
    box(g, 0.012, 0.012, 0.22, M.metal2, 0.0, 0.08, -0.1);              // rail
    box(g, 0.008, 0.02, 0.01, M.metal, 0, 0.095, -0.22);                  // front sight
    box(g, 0.02, 0.016, 0.01, M.metal, 0, 0.094, 0.02);
    box(st, 0.012, 0.012, 0.2, M.metal2, 0, 0.04, 0.12);                  // stock rods
    box(st, 0.012, 0.07, 0.03, M.polymer, 0, 0.01, 0.23);
    const mag = box(out.mag, 0.03, 0.16, 0.035, M.metal2, 0, -0.07, 0); mag.rotation.x = 0.08;
    out.mag.position.set(0, -0.0, -0.12); g.add(out.mag);
    out.muzzle.position.set(0, 0.045, -0.38);
    out.sightY = 0.097; out.eject.set(0.03, 0.06, -0.08);
  } else if (kind === 'rifle') {
    box(g, 0.05, 0.07, 0.26, M.tan, 0, 0.045, -0.06);                     // receiver
    box(g, 0.055, 0.06, 0.24, M.tan, 0, 0.045, -0.31);                    // handguard
    cyl(g, 0.011, 0.2, M.metal, 0, 0.05, -0.52);
    cyl(g, 0.016, 0.05, M.metal, 0, 0.05, -0.63);                          // flash hider
    box(g, 0.014, 0.012, 0.42, M.metal2, 0, 0.087, -0.17);                 // top rail
    box(g, 0.035, 0.085, 0.04, M.polymer, 0, -0.03, 0.04, 0.3);           // grip
    box(st, 0.04, 0.06, 0.2, M.polymer, 0, 0.035, 0.2);                    // stock
    box(st, 0.045, 0.09, 0.05, M.polymer, 0, 0.02, 0.3);
    box(g, 0.025, 0.06, 0.03, M.polymer, 0, -0.01, -0.3);                 // foregrip
    // red dot (built-in, replaced by a sight attachment)
    out.sight = new THREE.Group(); g.add(out.sight);
    box(out.sight, 0.03, 0.02, 0.06, M.metal, 0, 0.097, -0.06);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.004, 6, 16), M.metal); ring.position.set(0, 0.125, -0.085); out.sight.add(ring);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0015, 6, 4), M.dot); dot.position.set(0, 0.125, -0.084); out.sight.add(dot);
    const mag = box(out.mag, 0.03, 0.14, 0.06, M.metal2, 0, -0.06, 0); mag.rotation.x = 0.2;
    out.mag.position.set(0, -0.0, -0.13); g.add(out.mag);
    out.muzzle.position.set(0, 0.05, -0.67);
    out.sightY = 0.125; out.eject.set(0.03, 0.06, -0.05);
  } else if (kind === 'shotgun') {
    box(g, 0.045, 0.06, 0.22, M.metal, 0, 0.045, -0.05);
    cyl(g, 0.014, 0.5, M.metal, 0, 0.06, -0.4);
    cyl(g, 0.012, 0.42, M.metal2, 0, 0.03, -0.36);                        // mag tube
    box(g, 0.035, 0.08, 0.04, M.wood, 0, -0.02, 0.06, 0.35);
    box(st, 0.04, 0.07, 0.26, M.wood, 0, 0.02, 0.22, -0.08);
    box(g, 0.006, 0.01, 0.01, M.metal, 0, 0.078, -0.63);                  // bead
    box(g, 0.02, 0.012, 0.012, M.metal, 0, 0.081, 0.04);
    out.pump = new THREE.Group();
    box(out.pump, 0.05, 0.05, 0.14, M.wood, 0, 0, 0);
    out.pump.position.set(0, 0.035, -0.3); g.add(out.pump);
    g.add(out.mag);
    out.muzzle.position.set(0, 0.06, -0.66);
    out.sightY = 0.082; out.eject.set(0.03, 0.06, -0.06);
  } else if (kind === 'dmr') {
    box(g, 0.05, 0.075, 0.34, M.olive, 0, 0.045, -0.08);
    box(g, 0.05, 0.06, 0.26, M.olive, 0, 0.045, -0.38);
    cyl(g, 0.013, 0.3, M.metal, 0, 0.05, -0.64);
    box(g, 0.025, 0.022, 0.08, M.metal, 0, 0.05, -0.8);                    // muzzle brake
    box(g, 0.035, 0.085, 0.04, M.polymer, 0, -0.03, 0.06, 0.3);
    box(st, 0.04, 0.07, 0.24, M.olive, 0, 0.03, 0.24);
    box(st, 0.035, 0.04, 0.08, M.polymer, 0, 0.085, 0.27);                 // cheek rest
    // scope (built-in, replaced by a sight attachment)
    out.sight = new THREE.Group(); g.add(out.sight);
    cyl(out.sight, 0.022, 0.24, M.metal, 0, 0.13, -0.07, 'z', 16);
    cyl(out.sight, 0.03, 0.06, M.metal, 0, 0.13, -0.21, 'z', 16);
    cyl(out.sight, 0.027, 0.05, M.metal, 0, 0.13, 0.06, 'z', 16);
    cyl(out.sight, 0.026, 0.002, M.lens, 0, 0.13, -0.24, 'z', 16);
    box(out.sight, 0.01, 0.04, 0.02, M.metal, 0, 0.1, -0.1); box(out.sight, 0.01, 0.04, 0.02, M.metal, 0, 0.1, 0.0);
    const mag = box(out.mag, 0.03, 0.1, 0.07, M.metal2, 0, -0.04, 0);
    out.mag.position.set(0, 0, -0.14); g.add(out.mag);
    out.muzzle.position.set(0, 0.05, -0.85);
    out.sightY = 0.13; out.eject.set(0.03, 0.06, -0.06);
  }
  else if (kind === 'revolver') {
    box(g, 0.03, 0.05, 0.075, M.metal, 0, 0.048, -0.025);              // frame around the cylinder
    box(g, 0.022, 0.01, 0.1, M.metal, 0, 0.074, -0.04);                // top strap
    cyl(g, 0.011, 0.17, M.metal, 0, 0.058, -0.15);                     // barrel
    box(g, 0.016, 0.018, 0.15, M.metal, 0, 0.043, -0.15);              // under-lug
    box(g, 0.026, 0.05, 0.045, M.metal, 0, 0.04, 0.012);              // frame rear (hammer seat)
    box(g, 0.03, 0.1, 0.04, M.wood, 0, -0.025, 0.03, 0.32);            // wooden grip
    box(g, 0.008, 0.016, 0.014, M.metal2, 0, 0.064, 0.03, -0.4);       // hammer (kept below the sight line)
    box(g, 0.004, 0.014, 0.01, M.metal, 0, 0.075, -0.225);             // front sight
    box(g, 0.006, 0.01, 0.008, M.metal, -0.007, 0.077, 0.008); box(g, 0.006, 0.01, 0.008, M.metal, 0.007, 0.077, 0.008); // rear notch
    box(g, 0.006, 0.02, 0.025, M.metal, 0, 0.008, -0.015);             // trigger guard
    // cylinder = the "magazine" (swings out on reload), spins one chamber per shot
    out.cyl = new THREE.Group(); out.mag.add(out.cyl);
    cyl(out.cyl, 0.023, 0.045, M.metal2, 0, 0, 0, 'z', 12);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; box(out.cyl, 0.006, 0.006, 0.046, M.polymer, Math.cos(a) * 0.021, Math.sin(a) * 0.021, 0); }
    out.mag.position.set(0, 0.048, -0.025); g.add(out.mag);
    out.muzzle.position.set(0, 0.058, -0.24);
    out.sightY = 0.08; out.eject.set(0.02, 0.06, -0.03);
  } else if (kind === 'pdw') {
    box(g, 0.045, 0.06, 0.22, M.polymer, 0, 0.045, -0.06);             // receiver
    box(g, 0.038, 0.045, 0.09, M.metal, 0, 0.045, -0.21);              // barrel shroud
    cyl(g, 0.01, 0.05, M.metal, 0, 0.05, -0.27);
    box(g, 0.012, 0.012, 0.16, M.metal2, 0, 0.081, -0.07);             // rail
    box(g, 0.034, 0.1, 0.042, M.polymer, 0, -0.03, 0.02, 0.15);        // grip (holds the mag)
    box(g, 0.006, 0.018, 0.008, M.metal, 0, 0.094, -0.14);             // front sight
    box(g, 0.005, 0.016, 0.008, M.metal, -0.007, 0.095, 0.0); box(g, 0.005, 0.016, 0.008, M.metal, 0.007, 0.095, 0.0);
    box(g, 0.006, 0.02, 0.025, M.polymer, 0, 0.0, -0.04);              // trigger guard
    box(st, 0.008, 0.008, 0.18, M.metal2, 0.016, 0.045, 0.13); box(st, 0.008, 0.008, 0.18, M.metal2, -0.016, 0.045, 0.13);
    box(st, 0.042, 0.06, 0.012, M.polymer, 0, 0.03, 0.22);             // folding wire stock
    const mag = box(out.mag, 0.026, 0.17, 0.03, M.metal2, 0, -0.07, 0); mag.rotation.x = 0.15;
    out.mag.position.set(0, -0.01, 0.025); g.add(out.mag);
    out.muzzle.position.set(0, 0.05, -0.3);
    out.sightY = 0.1; out.eject.set(0.03, 0.06, -0.06);
  } else if (kind === 'battle') {
    box(g, 0.052, 0.075, 0.3, M.metal, 0, 0.045, -0.06);               // receiver
    box(g, 0.058, 0.065, 0.28, M.olive, 0, 0.04, -0.35);               // handguard
    cyl(g, 0.012, 0.24, M.metal, 0, 0.05, -0.6);
    cyl(g, 0.019, 0.06, M.metal2, 0, 0.05, -0.75, 'z', 8);             // muzzle brake
    box(g, 0.014, 0.012, 0.3, M.metal2, 0, 0.088, -0.12);              // top rail
    box(g, 0.035, 0.085, 0.04, M.polymer, 0, -0.03, 0.04, 0.3);        // grip
    box(st, 0.045, 0.07, 0.24, M.olive, 0, 0.03, 0.21);                // stock
    box(st, 0.048, 0.1, 0.04, M.polymer, 0, 0.015, 0.33);
    box(g, 0.02, 0.05, 0.02, M.metal, 0, 0.075, -0.64);                // front sight tower
    // iron sights (replaced by a sight attachment)
    out.sight = new THREE.Group(); g.add(out.sight);
    box(out.sight, 0.005, 0.022, 0.008, M.metal, 0, 0.11, -0.64);      // front post
    box(out.sight, 0.022, 0.012, 0.03, M.metal, 0, 0.1, 0.0);          // rear base
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0115, 0.0025, 6, 16), M.metal); ring.position.set(0, 0.12, 0.0); out.sight.add(ring);
    const mag = box(out.mag, 0.032, 0.12, 0.07, M.metal2, 0, -0.055, 0); mag.rotation.x = 0.12;
    out.mag.position.set(0, 0, -0.15); g.add(out.mag);
    out.muzzle.position.set(0, 0.05, -0.78);
    out.sightY = 0.12; out.eject.set(0.03, 0.06, -0.05);
  } else if (kind === 'sniper') {
    box(g, 0.045, 0.06, 0.26, M.metal, 0, 0.045, -0.05);               // receiver
    box(g, 0.052, 0.055, 0.34, M.tan, 0, 0.02, -0.33);                 // forend
    box(g, 0.05, 0.05, 0.2, M.tan, 0, 0.012, -0.05);                   // stock body under the action
    cyl(g, 0.012, 0.46, M.metal, 0, 0.05, -0.57);                      // heavy barrel
    box(g, 0.03, 0.028, 0.07, M.metal2, 0, 0.05, -0.83);               // muzzle brake
    box(g, 0.036, 0.09, 0.04, M.tan, 0, -0.035, 0.06, 0.35);           // grip
    box(st, 0.045, 0.075, 0.26, M.tan, 0, 0.02, 0.22);                 // butt stock
    box(st, 0.035, 0.03, 0.12, M.tan, 0, 0.07, 0.24);                  // cheek riser
    box(st, 0.048, 0.11, 0.03, M.polymer, 0, 0.005, 0.36);             // butt pad
    // built-in long scope (replaced by a sight attachment)
    out.sight = new THREE.Group(); g.add(out.sight);
    cyl(out.sight, 0.021, 0.27, M.metal, 0, 0.135, -0.075, 'z', 16);
    cyl(out.sight, 0.033, 0.07, M.metal, 0, 0.135, -0.24, 'z', 16);
    cyl(out.sight, 0.027, 0.055, M.metal, 0, 0.135, 0.08, 'z', 16);
    cyl(out.sight, 0.031, 0.002, M.lens, 0, 0.135, -0.276, 'z', 16);
    cyl(out.sight, 0.011, 0.03, M.metal2, 0, 0.165, -0.06, 'y', 10);   // turrets
    cyl(out.sight, 0.011, 0.03, M.metal2, 0.03, 0.135, -0.06, 'x', 10);
    box(out.sight, 0.012, 0.05, 0.02, M.metal, 0, 0.1, -0.13); box(out.sight, 0.012, 0.05, 0.02, M.metal, 0, 0.1, 0.02);
    // bolt handle (cycles after each shot)
    out.bolt = new THREE.Group(); out.bolt.position.set(0.024, 0.06, 0.03); g.add(out.bolt);
    cyl(out.bolt, 0.005, 0.05, M.metal2, 0.022, 0, 0, 'x', 8);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), M.metal); knob.position.set(0.05, 0, 0); out.bolt.add(knob);
    const mag = box(out.mag, 0.03, 0.045, 0.07, M.metal2, 0, -0.01, 0);
    out.mag.position.set(0, 0, -0.1); g.add(out.mag);
    out.muzzle.position.set(0, 0.05, -0.865);
    out.sightY = 0.135; out.eject.set(0.03, 0.06, 0.0);
  } else if (kind === 'lmg') {
    box(g, 0.06, 0.08, 0.3, M.metal, 0, 0.045, -0.06);                 // receiver
    box(g, 0.055, 0.025, 0.16, M.metal2, 0, 0.097, -0.02);             // feed cover
    box(g, 0.014, 0.01, 0.14, M.metal2, 0, 0.115, -0.02);              // rail on feed cover
    box(g, 0.062, 0.06, 0.22, M.polymer, 0, 0.04, -0.32);              // handguard
    cyl(g, 0.014, 0.34, M.metal, 0, 0.05, -0.59);                      // barrel
    cyl(g, 0.018, 0.05, M.metal2, 0, 0.05, -0.77, 'z', 6);             // flash hider
    box(g, 0.01, 0.035, 0.11, M.metal2, 0.034, 0.08, -0.36);           // carry handle
    box(g, 0.008, 0.008, 0.22, M.metal2, 0.016, 0.022, -0.55); box(g, 0.008, 0.008, 0.22, M.metal2, -0.016, 0.022, -0.55); // folded bipod
    box(g, 0.016, 0.08, 0.016, M.metal, 0, 0.09, -0.64);               // front sight tower
    box(g, 0.035, 0.085, 0.04, M.polymer, 0, -0.03, 0.05, 0.3);        // grip
    box(st, 0.05, 0.08, 0.24, M.polymer, 0, 0.03, 0.22);               // stock
    box(st, 0.052, 0.11, 0.04, M.polymer, 0, 0.02, 0.34);
    out.sight = new THREE.Group(); g.add(out.sight);
    box(out.sight, 0.005, 0.012, 0.006, M.metal, 0, 0.134, -0.64);     // front post
    box(out.sight, 0.005, 0.018, 0.008, M.metal, -0.007, 0.13, 0.03); box(out.sight, 0.005, 0.018, 0.008, M.metal, 0.007, 0.13, 0.03);
    // 100-round box magazine hanging on the left
    box(out.mag, 0.07, 0.11, 0.13, M.olive, -0.035, -0.07, 0);
    box(out.mag, 0.072, 0.012, 0.132, M.polymer, -0.035, -0.02, 0);
    out.mag.position.set(0, 0, -0.1); g.add(out.mag);
    out.muzzle.position.set(0, 0.05, -0.795);
    out.sightY = 0.138; out.eject.set(0.03, 0.06, -0.05);
  } else if (kind === 'autoshot') {
    box(g, 0.05, 0.07, 0.26, M.polymer, 0, 0.045, -0.06);              // receiver
    cyl(g, 0.015, 0.4, M.metal, 0, 0.06, -0.38);                       // barrel
    box(g, 0.055, 0.055, 0.2, M.polymer, 0, 0.03, -0.3);               // handguard
    box(g, 0.014, 0.01, 0.24, M.metal2, 0, 0.085, -0.1);               // top rail
    box(g, 0.012, 0.02, 0.012, M.metal, 0, 0.085, -0.56);              // front sight base
    box(g, 0.035, 0.085, 0.04, M.polymer, 0, -0.03, 0.04, 0.3);        // grip
    box(st, 0.042, 0.065, 0.22, M.polymer, 0, 0.03, 0.2);              // stock
    box(st, 0.045, 0.1, 0.04, M.polymer, 0, 0.015, 0.31);
    out.sight = new THREE.Group(); g.add(out.sight);
    box(out.sight, 0.004, 0.012, 0.006, M.metal, 0, 0.1, -0.56);       // front post
    box(out.sight, 0.018, 0.008, 0.02, M.metal, 0, 0.09, 0.0);         // ghost ring base (kept below the aperture)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0105, 0.003, 6, 16), M.metal); ring.position.set(0, 0.104, 0.0); out.sight.add(ring);
    const mag = box(out.mag, 0.035, 0.13, 0.07, M.metal2, 0, -0.055, 0); mag.rotation.x = 0.15;
    out.mag.position.set(0, 0, -0.13); g.add(out.mag);
    out.muzzle.position.set(0, 0.06, -0.58);
    out.sightY = 0.104; out.eject.set(0.03, 0.06, -0.06);
  }
  else if (MELEE.has(kind)) buildMelee(kind, g, out, M);
  g.add(out.muzzle);
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return out;
}

const PISTOLS = new Set(['pistol', 'revolver']);

/** Free the geometry a discarded gun / hand model built for itself (sights, box parts…). GLB geometry is shared and stays. */
export function disposeModel(root) { root?.traverse((o) => { if (o.isMesh && !sharedGeometry.has(o.geometry)) o.geometry.dispose(); }); }

function buildArms(kind) {
  const M = mats();
  const g = new THREE.Group();
  // right hand on grip
  const rh = new THREE.Group();
  box(rh, 0.05, 0.08, 0.09, M.glove, 0, -0.02, 0.03);
  const rf = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.45, 10), M.sleeve);
  rf.rotation.x = Math.PI / 2 - 0.35; rf.position.set(0.02, -0.1, 0.25); rh.add(rf);
  rh.position.set(0.0, -0.01, 0.04); g.add(rh);
  // left hand on handguard
  const lh = new THREE.Group();
  box(lh, 0.06, 0.05, 0.1, M.glove, 0, -0.015, 0);
  const lf = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.5, 10), M.sleeve);
  lf.rotation.set(Math.PI / 2 - 0.4, 0, -0.5); lf.position.set(-0.13, -0.1, 0.2); lh.add(lf);
  if (MELEE.has(kind)) { lh.visible = false; rh.position.set(0, -0.01, 0.0); }
  if (kind === 'karambit') { rh.children[0].scale.set(0.85, 0.7, 0.8); rh.children[0].position.set(0, -0.018, 0.03); }   // slimmer fist so the ring / handle stay readable
  const lz = { pistol: -0.01, revolver: -0.01, smg: -0.24, pdw: -0.17, rifle: -0.3, battle: -0.34, lmg: -0.32, shotgun: -0.3, autoshot: -0.3, dmr: -0.36, sniper: -0.36 }[kind] ?? (MELEE.has(kind) ? 0 : -0.3);
  const hand = PISTOLS.has(kind);
  lh.position.set(hand ? -0.01 : -0.005, hand ? -0.03 : 0.0, lz);
  if (hand) lh.rotation.z = 0.4;
  g.add(lh);
  return { group: g, left: lh, right: rh, leftBase: lh.position.clone() };
}

// ---------------- GLB gloved hands (public/models/arms) — replace the box arms when loaded ----------------
let ARM_MAT = null;
function armMats() {
  if (ARM_MAT) return ARM_MAT;
  const st = (c, r, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  return (ARM_MAT = { glove: st('#33353a', 0.82), glove_pad: st('#1b1c1f', 0.9), sleeve: st('#4c5240', 0.95), strap: st('#0e0e10', 0.7) });
}
/** Clone of a hand pose (mesh at the grip centre) with the shared arm materials (never skinned / glowing). */
function armHand(pose) {
  const n = getArmGLB(pose)?.getObjectByName('hand');
  if (!n) return null;
  const M = armMats(), c = n.clone(true);
  c.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map((m) => M[m.name] || M.glove) : (M[o.material?.name] || M.glove);
    o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
  });
  return c;
}
// left-hand rest [x, y, z] on the handguard per kind (gun space)
const LHAND_AT = { smg: [0, 0.05, -0.27], pdw: [0, 0.05, -0.2], rifle: [0, 0.05, -0.33], battle: [0, 0.052, -0.38], lmg: [0, 0.05, -0.36],
  shotgun: [0, 0.035, -0.33], autoshot: [0, 0.05, -0.34], dmr: [0, 0.05, -0.4], sniper: [0, 0.045, -0.4] };
const LFREE_AT = [-0.36, -0.03, 0.0];   // relaxed left fist for melee: low at the left screen edge (holder space)
/** Swap the box arms for GLB hands on the current gun (call after applyMods). Falls back silently if the GLBs are missing. */
function dressArms(vm) {
  const A = vm.arms, G = vm.gun, k = vm.kind;
  if (!A || !G || !getArmGLB('r_rifle')) return;
  const melee = MELEE.has(k), kar = k === 'karambit', pistol = PISTOLS.has(k);
  const rh = armHand(kar ? 'r_karambit' : melee ? 'r_knife' : pistol ? 'r_pistol' : 'r_rifle');
  let lpose = pistol ? 'l_pistol_support' : melee ? 'l_free' : G.pump ? 'l_pump' : G.gripHand ? 'l_foregrip' : 'l_handguard';
  const lh = armHand(lpose);
  if (!rh || !lh) return;
  for (const c of [...A.right.children, ...A.left.children]) c.visible = false;
  A.glb = true;
  A.right.position.set(0, 0, 0); A.rightBase = new THREE.Vector3();
  if (kar) {            // stays outside the gun group (the ring spins under it); sits on the handle at the gun's base pose
    G.group.updateMatrix();
    rh.position.set(0, -0.004, 0.03).applyMatrix4(G.group.matrix); rh.quaternion.copy(G.group.quaternion);
    A.right.add(rh);
    const sh = armHand('r_karambit_spin');   // spins: index finger pointed through the ring, fist clear of the blade's plane
    if (sh) { sh.position.copy(KR.pivot).applyMatrix4(G.group.matrix); sh.quaternion.copy(G.group.quaternion); sh.visible = false; A.right.add(sh); A.spinHand = sh; }
    const ph = armHand('r_karambit_pinky');   // inspect: the ring on the little finger, spun under the fist
    if (ph) { ph.position.copy(KR.pivot).applyMatrix4(G.group.matrix); ph.quaternion.copy(G.group.quaternion); ph.visible = false; A.right.add(ph); A.pinkyHand = ph; }
    A.spinQ = G.group.quaternion.clone();
  } else if (melee) {   // handle axis, follows the (tilted) blade
    rh.position.set(0, 0, k === 'sledge' ? 0.02 : 0); rh.rotation.z = 1.4; G.group.add(rh);   // roll: back of the hand up-right, forearm to the lower right
  } else {
    const pg = G.pgrip ? G.pgrip.position : new THREE.Vector3(0, PGRIP_AT[k]?.[0] ?? 0.012, PGRIP_AT[k]?.[1] ?? 0.035);
    if (pistol) rh.position.set(0, -0.028, k === 'revolver' ? 0.04 : 0.03); else rh.position.set(pg.x, pg.y - 0.0325, pg.z + 0.01);
    G.group.add(rh);
    rh.userData.base = rh.position.clone();   // reload / bolt animation offsets from here
  }
  A.rightHand = rh;
  lh.position.set(0, 0, 0); A.left.add(lh); A.leftHand = lh;
  if (melee) {
    A.left.visible = false; A.leftBase.set(...LFREE_AT); A.left.position.copy(A.leftBase);   // melee: knife hand only (the free fist swung along with the blade)
    return;
  }
  G.group.add(A.left);   // follows the gun (inspect, reload offsets are in gun space)
  const b = pistol ? [0, -0.036, 0.022] : G.pump ? [0, G.pump.position.y, G.pump.position.z] : G.gripHand ? G.gripHand.toArray()
    : G.lhand ? G.lhand.toArray() : (LHAND_AT[k] || [0, 0.05, -0.33]);
  if (k === 'battle' && ITEMS[vm.item?.id]?.glb !== 'battle_m7') b[2] = -0.34;
  A.leftBase.set(b[0], b[1], b[2]); A.left.position.copy(A.leftBase);
  // reload: left hand takes the magazine
  {
    const mh = armHand('l_mag');
    if (mh && G.mag?.children.length && k !== 'shotgun') {
      vm.root.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(G.mag);
      if (isFinite(bb.min.x)) {
        const c = G.group.worldToLocal(bb.getCenter(new THREE.Vector3()));
        A.magCenter = c; A.magHand = mh; mh.visible = false; G.group.add(mh);
      }
    }
  }
}

// ---- reload choreography ---------------------------------------------------------------------------
// s.reload = 0..1 of the whole reload (tube shotguns: 0..1 per shell, s.reloadPhase set). Sound cues in
// player.js: mag_out 0.20, mag_in 0.62, reload_end 0.85 (empty / pistols) — the key frames line up with them.
const _sm = (t) => t * t * (3 - 2 * t);
const seg = (m, a, b) => _sm(clamp((m - a) / (b - a), 0, 1));
const outQ = (t) => 1 - (1 - t) * (1 - t);
const _v3 = new THREE.Vector3();
/** Short spring "jolts" (mag seated, slide dropped, shell pushed in): position y / pitch / roll. */
function jolt(vm, y, p, r = 0) { vm.jyv = (vm.jyv || 0) + y; vm.jpv = (vm.jpv || 0) + p; vm.jrv = (vm.jrv || 0) + r; }
function reloadPose(vm, s, pos, rx, ry, rz) {
  const G = vm.gun, A = vm.arms, dt = s.dt, kind = vm.kind;
  // springs
  for (const [x, v, k, c] of [['jy', 'jyv', 420, 26], ['jp', 'jpv', 380, 22], ['jr', 'jrv', 300, 20]]) {
    vm[v] = (vm[v] || 0) + (-(vm[x] || 0) * k - (vm[v] || 0) * c) * dt; vm[x] = (vm[x] || 0) + vm[v] * dt;
  }
  pos.y += vm.jy; rx += vm.jp; rz += vm.jr;
  // using a med: gun lowered and rolled away (no magazine games)
  vm.medK = damp(vm.medK || 0, s.med && s.reload < 0 ? 1 : 0, 9, dt);
  if (vm.medK > 0.001) { const k = vm.medK; rz += k * 0.55; rx += k * 0.3; pos.y -= k * 0.09; pos.x -= k * 0.02; pos.z += k * 0.03; }
  const pm = vm._rlPrev ?? -1, m = s.reload;
  vm._rlPrev = m;
  const tube = s.reloadPhase != null;
  vm.tubeK = damp(vm.tubeK || 0, tube && m >= 0 ? 1 : 0, 10, dt);   // tube shotguns hold the loading pose between shells
  if (m < 0) {
    if (vm.tubeK > 0.001) { rz += vm.tubeK * 0.7; rx += vm.tubeK * 0.12; pos.x -= vm.tubeK * 0.05; pos.y += vm.tubeK * 0.01; }
    G.mag.position.copy(vm.magBase); G.mag.rotation.x = vm.magRotX; G.mag.visible = true;
    if (A.magHand) { A.magHand.visible = false; A.leftHand.visible = true; }
    A.left.position.lerp(A.leftBase, 1 - Math.exp(-(s.med ? 6 : 20) * dt));
    { const f = Math.exp(-14 * dt); A.left.rotation.set(A.left.rotation.x * f, A.left.rotation.y * f, A.left.rotation.z * f); }
    vm._rhRel = 0; vm._rhRack = 0;
    if (vm.medK > 0.01) A.left.position.y = A.leftBase.y - vm.medK * 0.18;
    return [rx, ry, rz];
  }
  const cross = (a) => pm >= 0 && pm < a && m >= a;
  const lh = _v3.set(0, 0, 0);   // left-arm offset from its rest
  if (tube) {
    // shell by shell: gun rolled to show the loading port, hand dips to the belt, thumbs the shell in
    const k = vm.tubeK;
    rz += k * 0.7; rx += k * 0.12; pos.x -= k * 0.05; pos.y += k * 0.01;
    if (m < pm || (pm < 0 && m > 0)) jolt(vm, 0.05, 0.35, -0.25);   // shell went in (also the first frame)
    const down = seg(m, 0, 0.35) - seg(m, 0.4, 0.75);
    const push = seg(m, 0.78, 0.95);
    lh.set(0.02 - 0.04 * down, -0.13 * down - 0.02 * (1 - down), 0.24 * seg(m, 0.0, 0.3) * (1 - seg(m, 0.95, 1)) + 0.05 - 0.06 * push);
    A.left.position.copy(A.leftBase).addScaledVector(lh, k);
    // wrist: palm turns up to take a shell from the belt, then rolls over to thumb it into the port
    A.left.rotation.set(-0.35 * down * k + 0.25 * push * k, 0, (-0.5 * down + 0.3 * push) * k);
    return [rx, ry, rz];
  }
  if (kind === 'revolver') {
    // swing the cylinder out, muzzle up to dump the brass, muzzle down + speedloader, flick it shut
    const swing = seg(m, 0.06, 0.16) - seg(m, 0.76, 0.8);
    const up = seg(m, 0.16, 0.26) - seg(m, 0.32, 0.42);
    const dn = seg(m, 0.34, 0.44) - seg(m, 0.78, 0.9);
    const hold = seg(m, 0, 0.12) - seg(m, 0.86, 1);
    const lift = seg(m, 0.08, 0.2) - seg(m, 0.8, 0.92);   // keep the cylinder + loading hand up in view
    pos.y += 0.06 * lift; pos.x -= 0.03 * lift; pos.z += 0.02 * lift;
    pos.x -= 0.06 * hold; pos.y += 0.02 * hold + 0.05 * up; pos.z += 0.03 * hold;
    rx += 1.0 * up - 0.45 * dn; rz += 0.35 * hold - 0.25 * swing; ry += 0.25 * hold;
    G.mag.position.set(vm.magBase.x - 0.03 * swing, vm.magBase.y - 0.008 * swing, vm.magBase.z);
    if (cross(0.2)) jolt(vm, 0.03, 0.5);       // ejector slap
    if (cross(0.78)) jolt(vm, 0.02, 0.1, -0.6);   // flicked shut
    if (A.magHand) { A.magHand.visible = false; A.leftHand.visible = true; }
    const load = seg(m, 0.42, 0.55) - seg(m, 0.7, 0.82);
    lh.set(-0.04 * load, -0.05 * load + 0.03 * up, -0.06 * load);
    A.left.position.copy(A.leftBase).add(lh);
    A.left.rotation.set(-0.4 * load + 0.5 * up, 0, -0.45 * load * (1 - seg(m, 0.6, 0.7)));   // speed-loader grip: wrist cocked, then rocked over the cylinder
    vm._rhRel = seg(m, 0.04, 0.1) - seg(m, 0.1, 0.18); vm._rhRack = 0;
    return [rx, ry, rz];
  }
  if (G.topMag) return topMagReload(vm, s, pos, rx, ry, rz, m, pm);
  const pistol = PISTOLS.has(kind), empty = !!s.reloadEmpty;
  // body of the move: roll the magwell toward the eye, a touch closer and lower
  const hold = seg(m, 0, 0.14) - seg(m, 0.86, 1);
  const look = seg(m, 0.4, 0.52) - seg(m, 0.64, 0.74);   // glance into the magwell for the insert
  // roll clockwise (top to the right) so the magwell turns toward the left hand and the camera, lifted into view
  if (pistol) { pos.x -= 0.07 * hold; pos.y += 0.07 * hold; pos.z += 0.035 * hold; rz -= 0.5 * hold; rx += 0.2 * hold - 0.06 * look; ry += 0.12 * hold; }
  else { pos.x -= 0.065 * hold; pos.y += 0.115 * hold; pos.z += 0.035 * hold; rz -= 0.62 * hold; rx += 0.3 * hold - 0.08 * look; ry += 0.16 * hold; }
  // magazine path (gun space offsets from its seat)
  let my = 0, mz = 0, mx = 0, mr = 0, vis = true;
  if (m < 0.14) { /* seated */ }
  else if (m < 0.22) { const t = outQ((m - 0.14) / 0.08); my = -0.09 * t; mz = 0.02 * t; }   // stripped out
  else if (m < 0.38) {                                                                       // discarded: falls / carried away
    const t = (m - 0.22) / 0.16;
    my = -0.09 - 0.14 * t * t; mz = 0.02 + 0.04 * t; mx = -0.05 * t; mr = 0.7 * t;
    vis = t < 0.85;
  } else if (m < 0.4) vis = false;
  else if (m < 0.54) {                                                                       // fresh one rises from the pouch
    const t = _sm((m - 0.4) / 0.14);
    my = -0.2 + 0.13 * t; mz = 0.06 - 0.04 * t; mx = -0.05 * (1 - t); mr = 0.5 * (1 - t) + 0.22 * t;
  } else if (m < 0.6) { const t = _sm((m - 0.54) / 0.06); my = -0.07 + 0.05 * t; mz = 0.02 - 0.015 * t; mr = 0.22 * (1 - t); }   // nose in, rock it straight
  else if (m < 0.62) { const t = (m - 0.6) / 0.02; my = -0.02 * (1 - t); mz = 0.005 * (1 - t); }   // slam
  if (pistol && m >= 0.14 && m < 0.38) { const t = (m - 0.14) / 0.24; my = -0.45 * t * t - 0.03 * t; mx = -0.01 * t; mr = 0.25 * t; vis = t < 0.7; mz = 0.01 * t; }   // pistol mag just drops free
  G.mag.position.set(vm.magBase.x + mx, vm.magBase.y + my, vm.magBase.z + mz);
  G.mag.rotation.x = vm.magRotX + mr;
  G.mag.visible = vis;
  if (cross(0.15)) jolt(vm, -0.012, -0.08, 0.06);                   // mag release
  if (cross(0.62)) jolt(vm, 0.045, 0.32, -0.12);                    // seated: palm slap
  // left hand: grabs the mag, follows it, then back to the handguard (or the charging handle on an empty gun)
  const handOn = pistol ? (m > 0.36 && m < 0.64) : (m > 0.1 && m < 0.64);
  if (A.magHand) {
    A.magHand.visible = handOn && vis; A.leftHand.visible = !A.magHand.visible;
    A.magHand.position.copy(A.magCenter).add(G.mag.position).sub(vm.magBase);
    A.magHand.rotation.x = mr;
  }
  let wx = 0, wz = 0;   // left wrist rotation (gun space)
  if (handOn) {
    const ref = A.magCenter || vm.magBase;
    lh.set(ref.x - A.leftBase.x + mx, ref.y - A.leftBase.y + my - 0.03, ref.z - A.leftBase.z + mz);
    if (!A.magHand && !vis) lh.y -= 0.2;
    const rise = clamp((m - 0.4) / 0.14, 0, 1), arc = Math.sin(Math.PI * rise);
    lh.x -= 0.035 * arc; lh.z += 0.02 * arc;                    // the fresh mag comes up on an arc from the pouch, not a straight line
    const slap = clamp((m - 0.58) / 0.06, 0, 1); lh.y += 0.014 * Math.sin(Math.PI * slap) * (1 - slap);   // palm slap overshoot
    const grab = clamp((m - 0.1) / 0.1, 0, 1), pull = clamp((m - 0.14) / 0.08, 0, 1);
    wx = -0.4 * Math.sin(Math.PI * grab) * (1 - pull) + mr * 0.6 - 0.3 * Math.sin(Math.PI * slap);   // reach down + grab, tip with the mag, rock in
    wz = 0.3 * pull * (1 - rise) - 0.4 * arc + 0.12 * Math.sin(Math.PI * slap);
  } else if (pistol && m >= 0.14 && m <= 0.36) {
    const d = seg(m, 0.14, 0.3);
    lh.set(-0.03 * Math.sin(Math.PI * d * 0.5), -0.12 * d, 0.03);   // support hand drops to the belt for a fresh one
    wx = -0.35 * d; wz = 0.3 * d;
  } else if (m >= 0.64) {
    const back = seg(m, 0.64, 0.74);
    if (empty && !pistol) {                       // コッキング: reach the charging handle, yank it fully back, hold, let it fly, then home
      const ch = seg(m, 0.67, 0.76) * (1 - seg(m, 0.9, 0.98));
      const ref = A.magCenter || vm.magBase;
      const tug = seg(m, 0.775, 0.83) * (1 - seg(m, 0.85, 0.862));   // pulled to the stop at 0.83, released at 0.85 (charge_pull / charge_release in player.js)
      const hx = -0.045, hy = ref.y - A.leftBase.y + 0.07 + 0.012 * Math.sin(Math.PI * seg(m, 0.67, 0.76)), hz = ref.z - A.leftBase.z + 0.02 + 0.09 * tug;
      const ox = 0, oy = -0.06 * (1 - back), oz = 0.08 * (1 - back);   // on the way back to the handguard
      lh.set(ox + (hx - ox) * ch, oy + (hy - oy) * ch, oz + (hz - oz) * ch);   // blended, so the hand never jumps between the two
      rz += 0.42 * ch; rx += 0.05 * ch + 0.04 * tug; ry += 0.05 * ch;   // roll the charging side toward the eye; the yank tips the muzzle up a touch
      pos.z += 0.012 * tug;
      wx = -0.3 * ch - 0.24 * tug; wz = 0.3 * ch;   // forearm stays low (a raised wrist swung the sleeve into the camera)
    } else if (empty && pistol) {                 // rack the slide: support hand pinches the rear of the slide, pulls, lets go
      const to = seg(m, 0.64, 0.74) * (1 - seg(m, 0.88, 0.95)), tug = seg(m, 0.765, 0.83) * (1 - seg(m, 0.85, 0.862));
      lh.set(-0.02 * to, 0.05 * to - 0.06 * (1 - back) * (1 - to), (-0.02 + 0.05 * tug) * to + 0.08 * (1 - back) * (1 - to));
      wx = -0.3 * to; wz = 0.3 * to;
    } else { lh.set(0, -0.06 * (1 - back), 0.08 * (1 - back)); wx = -0.2 * (1 - back); }
  }
  {
    if (!pistol) wz += 0.55 * hold;   // the rolled gun would lay the forearm flat across the screen: keep the elbow down
    const f = 1 - Math.exp(-26 * dt);   // smooth the wrist so it never snaps between phases
    A.left.rotation.x += (wx - A.left.rotation.x) * f; A.left.rotation.z += (wz - A.left.rotation.z) * f; A.left.rotation.y *= 1 - f;
  }
  vm._rhRel = seg(m, 0.08, 0.14) - seg(m, 0.14, 0.24);   // right thumb / hand nudges the mag release
  vm._rhRack = pistol && empty ? seg(m, 0.72, 0.78) - seg(m, 0.84, 0.9) : 0;
  A.left.position.copy(A.leftBase).add(lh);
  if (empty) {
    if (cross(0.85)) jolt(vm, pistol ? 0.035 : 0.036, pistol ? 0.45 : 0.32, pistol ? 0.05 : -0.34);   // slide drops / bolt slams home
    if (G.slide && pistol) vm.slideHold = m < 0.85 ? 0.035 : 0;
  } else vm.slideHold = 0;
  return [rx, ry, rz];
}

// Top-mounted magazine (bullpup PDW smg_kb, GLB empty 'mag_top'): the gun rolls its top toward the support hand,
// the magazine's rear pops up about its front hook and is lifted off up and back; the fresh one comes in from
// above, hooks in at the front and is pressed down at the rear. Same key frames / sound cues as the box-mag path.
const _ax = new THREE.Vector3(1, 0, 0), _v4 = new THREE.Vector3(), _qx = new THREE.Quaternion();
let TOPMAG_Q = null;
function topMagQ() {   // l_mag hand (built for a vertical magazine) turned to hold a flat magazine from above
  if (TOPMAG_Q) return TOPMAG_Q;
  const fr = (a, d) => { const A = a.normalize(), N = d.clone().sub(A.clone().multiplyScalar(d.dot(A))).normalize(); return new THREE.Matrix4().makeBasis(A, N, A.clone().cross(N)); };
  const m0 = fr(new THREE.Vector3(0, 1, 0.05), new THREE.Vector3(-0.5, -0.45, 0.8));   // arms.py POSES.l_mag: grip axis, forearm direction
  const m1 = fr(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-0.85, -0.35, 0.35));   // grip axis along the magazine, forearm out to the lower left
  TOPMAG_Q = new THREE.Quaternion().setFromRotationMatrix(m1.multiply(m0.transpose()));
  return TOPMAG_Q;
}
function topMagReload(vm, s, pos, rx, ry, rz, m, pm) {
  const G = vm.gun, A = vm.arms, dt = s.dt, empty = !!s.reloadEmpty;
  const cross = (a) => pm >= 0 && pm < a && m >= a;
  const hold = seg(m, 0, 0.14) - seg(m, 0.86, 1);
  // push the gun out a little, roll its top toward the left hand (counter-clockwise) and tip the muzzle up so the
  // magazine on top faces the camera (it sits high and far back: left where it is, it fills the screen)
  pos.x -= 0.04 * hold; pos.y += 0.01 * hold; pos.z -= 0.08 * hold; rz += 0.3 * hold; rx += 0.18 * hold; ry += 0.08 * hold;
  let my = 0, mz = 0, mx = 0, mr = 0, vis = true;
  if (m < 0.14) { /* seated */ }
  else if (m < 0.22) { const t = outQ((m - 0.14) / 0.08); mr = -0.2 * t; my = 0.004 * t; }                                   // catch: the rear pops up
  else if (m < 0.38) { const t = (m - 0.22) / 0.16; my = 0.004 + 0.05 * t; mz = 0.02 * t; mx = -0.09 * t * t; mr = -0.2 - 0.15 * t; vis = t < 0.85; }   // lifted off, carried away
  else if (m < 0.4) vis = false;
  else if (m < 0.54) { const t = _sm((m - 0.4) / 0.14); my = 0.06 - 0.04 * t; mz = 0.02 - 0.01 * t; mx = -0.09 * (1 - t); mr = -0.3 + 0.05 * t; }   // fresh one from above
  else if (m < 0.6) { const t = _sm((m - 0.54) / 0.06); my = 0.02 * (1 - t); mz = 0.01 * (1 - t); mr = -0.25 + 0.17 * t; }   // front hooked in
  else if (m < 0.62) { const t = (m - 0.6) / 0.02; mr = -0.08 * (1 - t); }                                                     // rear pressed down
  G.mag.position.set(vm.magBase.x + mx, vm.magBase.y + my, vm.magBase.z + mz);
  G.mag.rotation.x = vm.magRotX + mr;
  G.mag.visible = vis;
  if (cross(0.15)) jolt(vm, 0.01, 0.06, 0.05);     // catch released
  if (cross(0.62)) jolt(vm, -0.035, -0.22, 0.1);   // pressed home: the gun dips under the palm
  const handOn = m > 0.1 && m < 0.64;
  const lh = _v3.set(0, 0, 0);
  const ref = A.magCenter || vm.magBase;
  // the palm sits on the rear half of the shell (the front runs under the sight bridge)
  const off = _v4.copy(ref).sub(vm.magBase); off.y += 0.008; off.z += 0.02; off.applyAxisAngle(_ax, mr);
  if (A.magHand) {
    A.magHand.visible = handOn && vis; A.leftHand.visible = !A.magHand.visible;
    A.magHand.position.copy(G.mag.position).add(off);
    A.magHand.quaternion.copy(_qx.setFromAxisAngle(_ax, mr)).multiply(topMagQ());
  }
  let wx = 0, wz = 0;
  if (handOn) {
    lh.copy(G.mag.position).add(off).sub(A.leftBase);
    if (!vis) { lh.x -= 0.07; lh.y -= 0.1; lh.z += 0.03; }   // between magazines: the hand dips out to the pouch
  } else if (m >= 0.64) {
    const back = seg(m, 0.64, 0.74);
    if (empty) {                                   // ambidextrous charging knob above the support hand: hook it, yank back, release
      const ch = seg(m, 0.67, 0.76) * (1 - seg(m, 0.9, 0.98)), tug = seg(m, 0.775, 0.83) * (1 - seg(m, 0.85, 0.862));   // same beats as reloadPose (charge_pull / charge_release)
      lh.set(-0.03 * ch, 0.018 * ch + 0.05 * (1 - back) * (1 - ch), 0.012 * ch + 0.06 * tug + 0.06 * (1 - back) * (1 - ch));
      rz += 0.2 * ch; rx += 0.04 * tug; pos.z += 0.01 * tug;
      wx = -0.15 * ch - 0.12 * tug; wz = 0.2 * ch;
    } else lh.set(0, 0.05 * (1 - back), 0.06 * (1 - back));
  }
  {
    const f = 1 - Math.exp(-26 * dt);
    A.left.rotation.x += (wx - A.left.rotation.x) * f; A.left.rotation.z += (wz - A.left.rotation.z) * f; A.left.rotation.y *= 1 - f;
  }
  vm._rhRel = 0; vm._rhRack = 0; vm.slideHold = 0;
  A.left.position.copy(A.leftBase).add(lh);
  if (empty && cross(0.85)) jolt(vm, 0.036, 0.32, -0.34);   // bolt slams home
  return [rx, ry, rz];
}

const RELOAD_TIME = { pistol: 1.9, smg: 2.4, rifle: 2.7, dmr: 2.9, shotgun: 0.55 };
export { RELOAD_TIME };

/**
 * Add attachment meshes (sight / muzzle / grip / magazine) to a gun built by buildGun.
 * Returns local-space anchor points of each mod slot (for the gunsmith call-outs).
 */
// where a replacement stock attaches [y, z of receiver rear] and the tactical rail point [x, y, z]
const STOCK_AT = { pistol: [0.05, 0.02], smg: [0.05, 0.05], rifle: [0.055, 0.07], shotgun: [0.05, 0.08], dmr: [0.06, 0.09],
  revolver: [0.05, 0.03], pdw: [0.05, 0.05], battle: [0.055, 0.09], sniper: [0.05, 0.09], lmg: [0.055, 0.09], autoshot: [0.05, 0.08] };
const TAC_AT = { pistol: [0, 0.006, -0.1], smg: [-0.03, 0.045, -0.2], rifle: [-0.034, 0.045, -0.36], shotgun: [0, 0.006, -0.47], dmr: [-0.033, 0.045, -0.44],
  revolver: [0, 0.026, -0.17], pdw: [-0.027, 0.045, -0.2], battle: [-0.035, 0.04, -0.4], sniper: [-0.032, 0.02, -0.42], lmg: [-0.037, 0.04, -0.3], autoshot: [-0.033, 0.03, -0.32] };

const _suppMats = new Map();
/** Tinted metal for suppressor variants (cached; built at weapon-mount time, not per frame). */
function suppMat(col, base) {
  let m = _suppMats.get(col);
  if (!m) { m = base.clone(); m.color.set(col); _suppMats.set(col, m); }
  return m;
}

// barrel mods (mods.js slot 'barrel'): length factor of the exposed barrel
const BARREL_F = { barrel_short: 0.8, barrel_long: 1.3, barrel_match: 1.1 };

/** Barrel mod visuals: GLB guns scale their 'barrel' part about its root and move the muzzle device;
 *  procedural guns get a barrel extension. The muzzle anchor (and m0) follow the new tip. */
function mountBarrel(G, k, mods, M, m0) {
  const bar = mods.barrel && ITEMS[mods.barrel.id];
  const f = bar && BARREL_F[bar.model];
  if (!f) return;                                   // no / unknown barrel model: leave the gun as built
  const p = G.muzzle.position, g = G.group;
  const match = bar.model === 'barrel_match';
  const glb = modGLB(bar, M, G.skinId);                       // mods/barrel_*.glb: node 'barrel' (origin = mount, extends -Z) + 'muzzle' empty
  const bn = glb?.getObjectByName('barrel'), mz = glb?.getObjectByName('muzzle');
  const nat = bn ? Math.abs(mz?.position.z || 0.3) : 0;   // native length of the mod barrel
  G.barrelMod = null;
  if (G.barrel) {
    const root = G.barrel.position.z;
    const dz = (p.z - root) * (f - 1);              // p.z < root: negative dz = longer
    if (glb && nat > 0) {                            // replace the built-in barrel + muzzle device with the mod barrel
      const L = Math.abs(p.z - root) * f;
      // run the mod barrel over the built-in barrel's full length (its mesh reaches back into the handguard /
      // receiver past the pivot) so nothing vanishes behind the handguard and its vents don't turn see-through;
      // match the built-in barrel's thickness (mod GLB radius ≈ 0.0135) so thin / thick guns keep their look
      g.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(G.barrel).applyMatrix4(new THREE.Matrix4().copy(g.matrixWorld).invert());
      const rear = Math.max(root + 0.02, Math.min(bb.max.z, root + 0.5));
      const r0 = Math.min(bb.max.y - bb.min.y, bb.max.x - bb.min.x) / 2;
      const rs = r0 > 0.003 ? THREE.MathUtils.clamp(r0 / 0.0135 * (match ? 1.08 : 1), 0.5, 1.4) : 1;
      glb.position.set(G.barrel.position.x, (bb.max.y + bb.min.y) / 2, rear);
      glb.scale.set(rs, rs, (L + rear - root) / nat);
      g.add(glb);
      G.barrel.visible = false; if (G.mdev) G.mdev.visible = false;
      p.set(G.barrel.position.x, G.barrel.position.y, root - L);
      G.barrelMod = glb;
      m0.copy(p);
      return;
    }
    G.barrel.scale.z = f;
    if (G.mdev) G.mdev.position.z += dz;
    p.z += dz;
    if (match) {                                     // fluted match barrel: dark flutes around the exposed length
      const bb = new THREE.Box3().setFromObject(G.barrel);
      const r = Math.min(bb.max.x - bb.min.x, bb.max.y - bb.min.y) / 2;
      const L = Math.abs((G.mdev ? G.mdev.position.z : p.z) - root) - 0.02, zc = root - 0.01 - L / 2;
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; box(g, 0.0022, 0.0022, L, M.polymer, p.x + Math.cos(a) * r * 0.93, p.y + Math.sin(a) * r * 0.93, zc, 0, 0, a); }
    }
  } else if (f > 1) {                                // procedural: extend the barrel past the old muzzle
    const L = (PISTOLS.has(k) ? 0.12 : 0.24) * (f - 1), r = PISTOLS.has(k) ? 0.008 : 0.011;
    if (glb && nat > 0) {
      glb.position.set(p.x, p.y, p.z + 0.01); glb.scale.set(r / 0.0135, r / 0.0135, (L + 0.01) / nat);
      g.add(glb); G.barrelMod = glb;
    } else {
      cyl(g, r, L, M.metal, p.x, p.y, p.z - L / 2, 'z', 14);
      if (match) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; box(g, 0.002, 0.002, L * 0.8, M.polymer, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, p.z - L / 2, 0, 0, a); }
    }
    p.z -= L;
  } else {                                           // procedural short barrel: pull the muzzle back a little
    p.z += 0.04;
  }
  m0.copy(p);
}

/** Clone of an attachment GLB (items.js model + '_' + variant) with the item's skin applied; null → use the procedural mesh. */
function modGLB(it, M, skin) {
  const name = it?.model ? it.model + (it.variant ? '_' + it.variant : '') : '';
  const src = name && getModGLB(name);
  if (!src) return null;
  const c = cloneGLBNode(src, M);
  if (skin) applySkin(c, skin);
  return c;
}

// pistol-grip top (procedural guns, or GLB guns whose grip is part of the body) [y, z]
const PGRIP_AT = { pistol: [0.0, 0.03], revolver: [0.0, 0.04], smg: [0.01, 0.035], rifle: [0.012, 0.035], shotgun: [0.012, 0.03], dmr: [0.012, 0.04],
  pdw: [0.0, 0.02], battle: [0.012, 0.04], sniper: [0.01, 0.06], lmg: [0.012, 0.04], autoshot: [0.012, 0.035] };
// mod tint: warm/light item colours use the tan polymer, everything else black polymer
function modMat(it, M) {
  const c = /^#?([0-9a-f]{6})$/i.exec(it?.color || '');
  if (!c) return M.polymer;
  const n = parseInt(c[1], 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  return r - b > 14 && r + gg > 130 ? M.tan : M.polymer;
}
const has = (m, ...keys) => keys.some((x) => m.includes(x));

/** Foregrip under the handguard (model names matched by substring, unknown = vertical grip). */
function foregripMesh(g, it, M, gz) {
  const m = `${it.model || ''} ${it.variant || ''}`.toLowerCase(), c = modMat(it, M);
  const s = new THREE.Group(); s.position.set(0, 0, gz); g.add(s);
  box(s, 0.024, 0.008, 0.045, M.metal2, 0, 0.008, 0);                                    // rail clamp
  if (has(m, 'half')) {                                                                  // half-angle: short ramp
    box(s, 0.024, 0.026, 0.05, c, 0, -0.008, -0.005, -0.35);
  } else if (has(m, 'agrip', 'ang')) {                                                   // angled grip: long sloped ramp
    box(s, 0.026, 0.035, 0.07, c, 0, -0.005, 0, -0.5);
    box(s, 0.027, 0.012, 0.02, c, 0, -0.02, 0.03);
  } else if (has(m, 'stub')) {                                                           // stubby: short vertical
    box(s, 0.026, 0.045, 0.03, c, 0, -0.012, 0);
    for (let i = 0; i < 3; i++) box(s, 0.028, 0.003, 0.031, M.polymer, 0, -0.004 - i * 0.01, 0);
  } else if (has(m, 'stop')) {                                                           // handstop: small forward lip
    box(s, 0.024, 0.022, 0.035, c, 0, 0.0, 0.02, -0.3);
  } else if (has(m, 'bipod')) {                                                          // bipod grip: fat grip with leg seam + feet
    box(s, 0.03, 0.11, 0.034, c, 0, -0.05, 0);
    box(s, 0.001, 0.1, 0.03, M.metal2, 0, -0.05, 0);
    box(s, 0.034, 0.008, 0.038, M.metal2, 0, -0.105, 0);
    cyl(s, 0.006, 0.02, M.metal2, 0, -0.006, 0, 'x', 10);
  } else if (has(m, 'heavy', 'hvy')) {                                                   // heavy: thick vertical with flared base
    box(s, 0.032, 0.095, 0.038, c, 0, -0.04, 0);
    box(s, 0.038, 0.014, 0.046, c, 0, -0.09, 0);
    for (let i = 0; i < 4; i++) box(s, 0.034, 0.004, 0.039, M.polymer, 0, -0.012 - i * 0.017, 0);
  } else if (has(m, 'basic')) {                                                          // basic: plain post
    box(s, 0.024, 0.075, 0.028, c, 0, -0.03, 0);
  } else {                                                                               // vertical (vgrip / unknown): ribbed with cap
    box(s, 0.026, 0.085, 0.03, c, 0, -0.035, 0);
    box(s, 0.03, 0.008, 0.034, c, 0, -0.08, 0);
    for (let i = 0; i < 4; i++) box(s, 0.0275, 0.003, 0.018, M.polymer, 0, -0.012 - i * 0.016, -0.007);
  }
  return s;
}

/** Replacement stock behind the receiver (model names matched by substring, unknown = fixed stock). */
function stockMesh(s, it, M, k) {
  const m = `${it.model || ''} ${it.variant || ''}`.toLowerCase(), c = modMat(it, M);
  if (has(m, 'pistol')) {                                                                // pistol carbine stock: wire frame
    box(s, 0.008, 0.008, 0.2, M.metal2, 0.012, 0, 0.1); box(s, 0.008, 0.008, 0.2, M.metal2, -0.012, 0, 0.1);
    box(s, 0.008, 0.008, 0.2, M.metal2, 0, -0.05, 0.1, 0.25);
    box(s, 0.035, 0.08, 0.015, c, 0, -0.03, 0.2);
  } else if (has(m, 'fold', 'none', 'stockless', 'brace')) {                             // folded: stub + stock folded along the left side
    box(s, 0.03, 0.03, 0.03, M.metal2, 0, -0.01, 0.015);
    cyl(s, 0.006, 0.04, M.metal, 0.02, -0.01, 0.02, 'y', 10);
    const f = new THREE.Group(); f.position.set(-0.028, -0.012, 0.03); s.add(f);
    box(f, 0.012, 0.045, 0.2, c, 0, 0, -0.1);
    box(f, 0.014, 0.075, 0.02, c, 0, -0.012, -0.2);
  } else if (has(m, 'skel')) {                                                           // skeleton: open frame
    box(s, 0.016, 0.012, 0.24, c, 0, 0.0, 0.12);
    box(s, 0.016, 0.012, 0.25, c, 0, -0.065, 0.12, 0.2);
    box(s, 0.016, 0.06, 0.012, c, 0, -0.03, 0.03);
    box(s, 0.03, 0.115, 0.022, c, 0, -0.04, 0.245);
    box(s, 0.032, 0.11, 0.008, M.polymer, 0, -0.04, 0.26);
  } else if (has(m, 'sniper', 'mono')) {                                                 // precision stock with monopod
    box(s, 0.044, 0.07, 0.26, c, 0, -0.035, 0.13);
    box(s, 0.03, 0.025, 0.12, M.metal2, 0, 0.012, 0.15);                                 // cheek piece
    box(s, 0.05, 0.13, 0.03, M.polymer, 0, -0.05, 0.275);
    cyl(s, 0.008, 0.09, M.metal, 0, -0.11, 0.2, 'y', 10);                                 // monopod leg
    cyl(s, 0.013, 0.008, M.metal2, 0, -0.158, 0.2, 'y', 12);
  } else if (has(m, 'heavy', 'prec')) {                                                  // heavy precision
    box(s, 0.046, 0.075, 0.26, c, 0, -0.035, 0.13);
    box(s, 0.038, 0.03, 0.12, M.metal2, 0, 0.018, 0.14);
    box(s, 0.05, 0.12, 0.045, M.polymer, 0, -0.045, 0.27);
  } else if (has(m, 'pad')) {                                                            // adjustable with thick recoil pad
    cyl(s, 0.014, 0.2, M.metal, 0, 0, 0.1, 'z', 12);
    box(s, 0.04, 0.07, 0.1, c, 0, -0.022, 0.165);
    box(s, 0.048, 0.115, 0.035, M.polymer, 0, -0.035, 0.235);
    for (let i = 0; i < 4; i++) box(s, 0.05, 0.003, 0.036, M.polymer, 0, -0.08 + i * 0.03, 0.235);
  } else if (has(m, 'cheek', 'riser')) {                                                 // adjustable + cheek riser
    cyl(s, 0.014, 0.2, M.metal, 0, 0, 0.1, 'z', 12);
    box(s, 0.042, 0.075, 0.11, c, 0, -0.022, 0.17);
    box(s, 0.034, 0.022, 0.1, M.metal2, 0, 0.028, 0.165);
    box(s, 0.046, 0.105, 0.02, M.polymer, 0, -0.035, 0.228);
  } else if (has(m, 'cqb')) {                                                            // CQB: short minimal stock
    cyl(s, 0.014, 0.12, M.metal, 0, 0, 0.06, 'z', 12);
    box(s, 0.036, 0.06, 0.07, c, 0, -0.018, 0.1);
    box(s, 0.04, 0.09, 0.016, M.polymer, 0, -0.03, 0.138);
  } else if (has(m, 'adj')) {                                                            // adjustable (M4 style)
    cyl(s, 0.014, 0.2, M.metal, 0, 0, 0.1, 'z', 12);
    box(s, 0.04, 0.07, 0.1, c, 0, -0.022, 0.17);
    box(s, 0.044, 0.1, 0.02, M.polymer, 0, -0.035, 0.225);
  } else {                                                                               // fixed (stk_fixed / unknown)
    box(s, 0.04, 0.06, 0.22, c, 0, -0.03, 0.11);
    box(s, 0.046, 0.11, 0.04, M.polymer, 0, -0.045, 0.23);
  }
}

/** Pistol grip replacement at the grip top (model names matched by substring, unknown = ergonomic grip). */
function pgripMesh(g, it, M, pos) {
  const m = `${it.model || ''} ${it.variant || ''}`.toLowerCase(), c = modMat(it, M);
  const s = new THREE.Group(); s.position.copy(pos); g.add(s);
  const t = has(m, 'vert', 'target', '90', 'cqb') ? -0.1 : -0.32;                      // bottom swept back
  const p = new THREE.Group(); p.rotation.x = t; s.add(p);
  if (has(m, 'skel')) {
    box(p, 0.03, 0.012, 0.045, c, 0, -0.006, 0);
    box(p, 0.03, 0.09, 0.01, c, 0, -0.05, -0.017); box(p, 0.03, 0.09, 0.01, c, 0, -0.05, 0.017);
    box(p, 0.031, 0.012, 0.045, c, 0, -0.095, 0);
  } else if (has(m, 'rubber', 'hogue', 'over')) {                                          // overmolded with finger grooves
    box(p, 0.034, 0.1, 0.044, c, 0, -0.05, 0);
    for (let i = 0; i < 3; i++) box(p, 0.036, 0.008, 0.012, M.polymer, 0, -0.025 - i * 0.025, -0.021);
  } else if (has(m, 'slim', 'thin')) {
    box(p, 0.027, 0.095, 0.038, c, 0, -0.048, 0);
  } else if (has(m, 'cqb')) {                                                              // CQB: short near-vertical grip
    box(p, 0.03, 0.082, 0.038, c, 0, -0.041, 0);
    box(p, 0.033, 0.01, 0.042, M.polymer, 0, -0.084, 0);
  } else if (has(m, 'heavy')) {                                                            // heavy: fat grip with storage cap
    box(p, 0.037, 0.105, 0.048, c, 0, -0.052, 0);
    box(p, 0.04, 0.014, 0.05, M.metal2, 0, -0.107, 0.002);
  } else if (has(m, 'thumb')) {                                                            // thumb-rest shelf on the left
    box(p, 0.032, 0.1, 0.042, c, 0, -0.05, 0);
    box(p, 0.016, 0.008, 0.04, c, -0.022, -0.012, 0.004);
    box(p, 0.035, 0.01, 0.046, M.polymer, 0, -0.1, 0.002);
  } else {                                                                                 // ergonomic: palm swell + beavertail + base cap
    box(p, 0.032, 0.1, 0.042, c, 0, -0.05, 0);
    box(p, 0.035, 0.05, 0.03, c, 0, -0.055, 0.008);
    box(p, 0.03, 0.014, 0.02, c, 0, -0.004, 0.03);
    box(p, 0.035, 0.01, 0.046, M.polymer, 0, -0.1, 0.002);
    for (let i = 0; i < 4; i++) box(p, 0.0005, 0.06, 0.03, M.polymer, i < 2 ? -0.0165 : 0.0165, -0.05, (i % 2 ? 0.004 : -0.012));
  }
  return s;
}

// 60-round drum (md_drum556): replaces the stick magazine with a short feed tower that sits in the magazine well
// and a thick polymer drum hanging under it, its flat faces to the sides like a real AR drum. The tower follows
// the footprint / forward cant of the stock magazine's top, so it fits every rifle's well.
// Returns the drum centre in the magazine group's space (null = no stick magazine to measure: keep the old disc).
const DRUM_MAT = {};
function drumMag(G) {
  if (G.topMag || !G.mag.children.length) return null;
  G.mag.updateMatrixWorld(true);
  const inv = G.mag.matrixWorld.clone().invert(), v = new THREE.Vector3(), pts = [];
  G.mag.traverse((o) => {
    const pa = o.isMesh && o.geometry?.attributes?.position;
    if (!pa) return;
    const m = inv.clone().multiply(o.matrixWorld), step = Math.max(1, Math.floor(pa.count / 4000));
    for (let i = 0; i < pa.count; i += step) pts.push(v.fromBufferAttribute(pa, i).applyMatrix4(m).clone());
  });
  if (pts.length < 4) return null;
  const top = Math.max(...pts.map((p) => p.y));
  const slab = (y0, y1) => { const q = pts.filter((p) => p.y <= y0 && p.y >= y1); return q.length ? { x0: Math.min(...q.map((p) => p.x)), x1: Math.max(...q.map((p) => p.x)), z0: Math.min(...q.map((p) => p.z)), z1: Math.max(...q.map((p) => p.z)) } : null; };
  const a = slab(top, top - 0.025), b = slab(top - 0.045, top - 0.07) || a;
  if (!a) return null;
  for (const c of [...G.mag.children]) G.mag.remove(c);
  if (!DRUM_MAT.body) {
    DRUM_MAT.body = new THREE.MeshStandardMaterial({ color: '#2a2c2f', metalness: 0.08, roughness: 0.62 });
    DRUM_MAT.face = new THREE.MeshStandardMaterial({ color: '#323539', metalness: 0.08, roughness: 0.5 });
    DRUM_MAT.metal = new THREE.MeshStandardMaterial({ color: '#5c6066', metalness: 0.75, roughness: 0.38 });
  }
  const D = DRUM_MAT, grp = new THREE.Group();
  const w = Math.min(0.03, Math.max(0.02, a.x1 - a.x0)), cx = (a.x0 + a.x1) / 2;
  const d = Math.min(0.07, Math.max(0.05, a.z1 - a.z0)), za = (a.z0 + a.z1) / 2, zb = (b.z0 + b.z1) / 2;
  const TH = 0.07, cant = Math.atan2(zb - za, 0.045);           // tower height; cant of the stock magazine (z shift per unit drop)
  // feed tower: the part that goes into the well, then a wider collar where it meets the drum
  const tw = new THREE.Group(); tw.position.set(cx, top, za); tw.rotation.x = -cant; grp.add(tw);
  box(tw, w, TH, d, D.body, 0, -TH / 2, 0);
  for (const y of [-0.028, -0.04]) box(tw, w + 0.002, 0.003, d + 0.002, D.face, 0, y, 0);   // grip ribs
  box(tw, w + 0.012, 0.016, d + 0.012, D.body, 0, -TH + 0.004, 0);
  const bot = new THREE.Vector3(0, -TH, 0).applyEuler(tw.rotation).add(tw.position);
  // drum: flat faces left / right (axis along X), the tower runs into its upper rim
  const R = 0.064, T = 0.066;
  const dc = new THREE.Vector3(cx, bot.y - R * 0.78, bot.z + 0.004);
  const dr = new THREE.Group(); dr.position.copy(dc); grp.add(dr);
  cyl(dr, R, T, D.body, 0, 0, 0, 'x', 40);
  for (const sx of [-1, 1]) {
    cyl(dr, R + 0.0015, 0.008, D.face, sx * (T / 2 - 0.0032), 0, 0, 'x', 40);      // rim lip (face sits just proud of the body: no z-fighting)
    cyl(dr, R * 0.62, 0.004, D.face, sx * (T / 2 + 0.0018), 0, 0, 'x', 32);        // raised centre panel
    cyl(dr, 0.017, 0.006, D.metal, sx * (T / 2 + 0.004), 0, 0, 'x', 20);           // spring hub
    for (let i = 0; i < 6; i++) {                                                   // radial stiffening ribs
      const t = (i / 6) * Math.PI * 2, rr = R * 0.8;
      box(dr, 0.0034, 0.004, R * 0.3, D.face, sx * (T / 2 + 0.0019), Math.sin(t) * rr, Math.cos(t) * rr, -t, 0, 0);
    }
  }
  box(dr, 0.004, 0.006, 0.03, D.metal, -(T / 2 + 0.008), 0, 0);                     // winding key on the left face
  G.mag.add(grp);
  return dc;
}

function mountModMeshes(G, k, item) {
  const mods = item?.mods || {};
  const M = mats(), g = G.group;
  // GLB anchors (rail / grip_anchor / tac_anchor empties) override the per-kind tables
  const rail = G.railY ?? { pistol: 0.075, smg: 0.088, rifle: 0.094, shotgun: 0.078, dmr: 0.084, revolver: 0.08, pdw: 0.087, battle: 0.094, sniper: 0.075, lmg: 0.12, autoshot: 0.09 }[k] ?? 0.09;
  const sz = G.railZ ?? { pistol: -0.06, smg: -0.08, rifle: -0.06, shotgun: -0.02, dmr: -0.08, pdw: -0.06, battle: -0.08, sniper: -0.06, lmg: -0.02, autoshot: -0.07 }[k] ?? -0.06;
  const gz = G.gripAt ? G.gripAt.z : { smg: -0.2, rifle: -0.27, shotgun: -0.42, dmr: -0.36, pdw: -0.17, battle: -0.33, sniper: -0.38, lmg: -0.3, autoshot: -0.33 }[k] ?? -0.25;
  const pistol = PISTOLS.has(k);
  const m0 = G.muzzle.position.clone();
  G.skinId = item?.skin;
  const anchors = {
    sight: new THREE.Vector3(0, G.sight ? G.sightY : rail + 0.004, G.sight ? (G.railZ != null ? G.sightZ : -0.07) : sz),
    muzzle: m0.clone(),
    grip: new THREE.Vector3(0, G.gripAt ? G.gripAt.y - 0.012 : { smg: 0.01, rifle: 0.015, shotgun: 0.01, dmr: 0.015, sniper: -0.005 }[k] ?? 0.01, gz),
    mag: G.mag.position.clone().add(G.topMag ? new THREE.Vector3(0, 0.03, 0.13) : new THREE.Vector3(0, k === 'shotgun' ? 0.03 : -0.06, k === 'shotgun' ? -0.6 : 0)),
    stock: G.stockAt ? G.stockAt.clone().add(new THREE.Vector3(0, -0.03, 0.05)) : new THREE.Vector3(0, STOCK_AT[k]?.[0] ?? 0.04, (STOCK_AT[k]?.[1] ?? 0.07) + 0.14),
    tactical: G.tacAt ? G.tacAt.clone() : new THREE.Vector3(...(TAC_AT[k] || [0.03, 0.045, -0.3])),
  };
  // weapon-specific parts modelled into the gun GLB (mod.glbPart = 'x_supp' / 'x_stock' / 'x_mag' / 'x_tac'): origin = mount point
  const own = (it) => {
    const n = it?.glbPart && G.src?.getObjectByName(it.glbPart);
    if (!n) return null;
    const c = cloneGLBNode(n, M); c.position.set(0, 0, 0);
    if (item?.skin) applySkin(c, item.skin);
    return c;
  };
  const sight = mods.sight && ITEMS[mods.sight.id];
  if (sight && (sight.model === 'prism' || sight.model === 'prism_slim')) {
    if (G.sight) G.sight.visible = false;
    const s = new THREE.Group(); s.position.set(0, rail, sz); g.add(s);
    buildSightModel(s, sight, mods.sight.id);                          // sight-models.js: housing below / around the 0.054 eye line
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 6, 4), M.dot); dot.position.set(0, 0.054, -0.02); s.add(dot);
    G.sightY = rail + 0.054;
    anchors.sight.set(0, G.sightY, sz);
  } else if (sight) {
    if (G.sight) G.sight.visible = false;
    const s = new THREE.Group(); s.position.set(0, rail, sz); g.add(s);
    buildSightModel(s, sight, mods.sight.id);                          // sight-models.js: detailed housings (eye lines unchanged)
    if (sight.model === 'reddot' || sight.model === 'holo' || sight.model === 'opendot') {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 6, 4), M.dot); dot.position.set(0, 0.032, -0.02); s.add(dot);
      G.sightY = rail + 0.032;
    } else {
      G.sightY = rail + 0.045;
    }
    anchors.sight.set(0, G.sightY, sz);
  }
  mountBarrel(G, k, mods, M, m0); anchors.muzzle.copy(m0);
  anchors.barrel = G.barrelMod ? new THREE.Vector3(m0.x, m0.y, (Math.min(G.barrelMod.position.z, G.barrel ? G.barrel.position.z : G.barrelMod.position.z) + m0.z) / 2) : G.barrel ? new THREE.Vector3(m0.x, m0.y, (G.barrel.position.z + (G.mdev ? G.mdev.position.z : m0.z)) / 2) : m0.clone().add(new THREE.Vector3(0, 0, 0.08));
  const muz = mods.muzzle && ITEMS[mods.muzzle.id];
  if (muz) {
    const p = G.muzzle.position;
    const xs = own(muz);
    if (xs) {                                        // integral suppressor: slides over the muzzle device, muzzle moves to its cap
      xs.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(xs);
      xs.position.copy(p); g.add(xs);
      p.z += isFinite(bb.min.z) ? bb.min.z : -0.15;
    } else if (muz.model === 'supp') {
      const len = (pistol ? 0.13 : k === 'sniper' ? 0.22 : 0.17) * (muz.suppLen || 1);   // suppLen / suppR / suppFins / suppCol: suppressor variants (attach-extra.js)
      const sr = (pistol ? 0.017 : k === 'sniper' ? 0.025 : 0.021) * (muz.suppR || 1);
      const sm = muz.suppCol ? suppMat(muz.suppCol, M.metal2) : M.metal2;
      cyl(g, sr, len, sm, p.x, p.y, p.z - len / 2 + 0.01, 'z', 14);
      for (let i = 0; i < (muz.suppFins || 0); i++) cyl(g, sr * 1.06, 0.006, M.metal, p.x, p.y, p.z + 0.01 - len * (i + 1) / ((muz.suppFins || 0) + 1), 'z', 14);   // baffle-stack rings
      if (muz.suppFins) cyl(g, sr * 0.55, 0.004, M.polymer, p.x, p.y, p.z + 0.01 - len - 0.001, 'z', 10);   // muzzle cap
      p.z -= len;
    } else if (muz.model === 'comp') {
      box(g, 0.03, 0.03, 0.07, M.metal2, p.x, p.y, p.z - 0.035);
      for (let i = 0; i < 3; i++) box(g, 0.032, 0.006, 0.008, M.polymer, p.x, p.y + 0.013, p.z - 0.015 - i * 0.02);
      p.z -= 0.07;
    } else if (muz.model === 'hider') {
      cyl(g, 0.016, 0.055, M.metal, p.x, p.y, p.z - 0.0275, 'z', 6);
      p.z -= 0.055;
    } else {
      box(g, 0.028, 0.026, 0.06, M.metal, p.x, p.y, p.z - 0.03);
      p.z -= 0.06;
    }
    anchors.muzzle.set(p.x, p.y, (p.z + m0.z) / 2);
  }
  const grip = mods.grip && ITEMS[mods.grip.id];
  if (grip && !pistol) {
    const gg = modGLB(grip, M, item?.skin);          // mods/vgrip*.glb etc: origin = rail contact, hangs -Y
    if (gg) {
      gg.position.set(0, G.gripAt ? G.gripAt.y : anchors.grip.y + (G.glb ? 0.012 : 0), gz); g.add(gg);
      const hn = gg.getObjectByName('hand'); if (hn) G.gripHand = gg.position.clone().add(hn.position);   // where the left hand grips (viewmodel arms)
    } else foregripMesh(g, grip, M, gz);
    anchors.grip.set(0, -0.03, gz);
  }
  // pistol grip: GLB guns hide their own grip part and mount the new one at its pivot
  const pg = mods.pgrip && ITEMS[mods.pgrip.id];
  const pgTop = G.pgrip ? G.pgrip.position.clone() : new THREE.Vector3(0, PGRIP_AT[k]?.[0] ?? 0.01, PGRIP_AT[k]?.[1] ?? 0.035);
  anchors.pgrip = pgTop.clone().add(new THREE.Vector3(0, -0.05, 0.015));
  if (pg && (G.pgrip || !G.glb)) {                   // GLB guns with the grip moulded into the frame (pistol/revolver/pdw) keep it
    if (G.pgrip) G.pgrip.visible = false;
    const pn = modGLB(pg, M, item?.skin);            // mods/pg_*.glb: origin = grip top, rake baked in
    if (pn) { pn.position.copy(pgTop); g.add(pn); } else pgripMesh(g, pg, M, pgTop);
  }
  const mag = mods.mag && ITEMS[mods.mag.id];
  const xmag = mag && own(mag);
  if (xmag) { for (const c of [...G.mag.children]) G.mag.remove(c); G.mag.add(xmag); }   // dedicated magazine replaces the stock one in the moving group
  else if (mag) {
    if (mag.model === 'drum') { const c = drumMag(G); if (c) anchors.mag.copy(G.mag.position).add(c); else { cyl(G.mag, 0.055, 0.05, M.metal2, 0, -0.13, 0, 'x', 18); anchors.mag.y -= 0.07; } }
    else if (mag.model === 'tube') { cyl(g, 0.012, 0.14, M.metal2, 0, 0.03, -0.64); anchors.mag.set(0, 0.03, -0.64); }
    else { const f = mag.magAdd >= 20 || pistol ? 1.45 : 1.25; for (const c of G.mag.children) { c.scale.y *= f; c.position.y *= f; } anchors.mag.y -= 0.03; }
  }
  const stock = mods.stock && ITEMS[mods.stock.id];
  const xstock = stock && G.stockAt && own(stock);
  if (xstock) {
    G.stock.visible = false;
    xstock.position.copy(G.stockAt); g.add(xstock);
  } else if (stock) {
    G.stock.visible = false;
    let [y, z0] = STOCK_AT[k] || [0.04, 0.07];
    const sn = modGLB(stock, M, item?.skin);         // mods/stk_*.glb: origin on the buffer-tube axis at the receiver rear, extends +Z
    if (sn && G.glb && G.stock.children.length) { const bb = new THREE.Box3().setFromObject(G.stock); if (isFinite(bb.min.z)) z0 = bb.min.z; }
    const s = new THREE.Group(); s.position.set(0, y, z0); g.add(s);
    if (sn) s.add(sn); else stockMesh(s, stock, M, k);
    anchors.stock.set(0, y - 0.02, z0 + 0.15);
  }
  const tac = mods.tactical && ITEMS[mods.tactical.id];
  if (tac) {
    const [x, y, z] = G.tacAt ? G.tacAt.toArray() : TAC_AT[k] || [0.03, 0.045, -0.3];
    const s = new THREE.Group(); s.position.set(x, y, z); g.add(s);
    const xt = own(tac);
    if (xt) s.add(xt);
    else if (tac.model === 'laser') {
      box(s, 0.018, 0.022, 0.05, M.polymer, 0, 0, 0);
      cyl(s, 0.004, 0.002, M.laser, 0, 0.004, -0.026, 'z', 8);
    } else if (tac.model === 'light') {
      cyl(s, 0.012, 0.075, M.metal, 0, 0, 0, 'z', 12);
      cyl(s, 0.015, 0.02, M.metal, 0, 0, -0.035, 'z', 12);
      cyl(s, 0.013, 0.002, M.lamp, 0, 0, -0.046, 'z', 12);
    } else {
      box(s, 0.022, 0.03, 0.07, M.polymer, 0, 0, 0);
      cyl(s, 0.009, 0.002, M.lamp, 0, -0.004, -0.036, 'z', 10);
      cyl(s, 0.004, 0.002, M.laser, 0, 0.009, -0.036, 'z', 8);
    }
    anchors.tactical.set(x, y, z);
    G.tacFront = new THREE.Vector3(x, y, z - 0.04);
  }
  return anchors;
}

/** Standalone weapon model with its attachments (for the gunsmith screen). */
export function buildWeaponModel(item) {
  const d = ITEMS[item.id];
  MELEE_GLOW = meleeGlowFor(item); MELEE_VAR = d.motion || null;
  const G = buildGun(d.model, d.glb);
  MELEE_GLOW = true; MELEE_VAR = null;   // d.glb: optional per-item model variant (e.g. AA-12 on the autoshot kind)
  applySkin(G.group, item.skin);
  const anchors = mountModMeshes(G, d.model, item);
  G.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
  return { group: G.group, anchors };
}

// ---------------- karambit first-person motion profile (other blades keep the generic swings) ----------------
// Keyframes in holder space + `spin` = local rotation about the finger ring (the hand stays on the handle).
// Swing progress k = swing.t / swing.dur: light hits at 0.17/0.5 = 0.34, heavy at 0.5/0.95 = 0.526 (player.js).
const KR = {
  pivot: new THREE.Vector3(0, -0.004, 0.055),
  light: [[0, {}], [0.14, { x: 0.07, y: 0.05, z: 0.03, rx: 0.25, ry: -0.6, rz: -0.5, spin: 0.35 }],
    [0.34, { x: -0.12, y: 0.02, z: -0.12, rx: 0.05, ry: 0.7, rz: -1.0, spin: -0.5 }],
    [0.5, { x: -0.2, y: -0.03, z: -0.06, rx: -0.1, ry: 1.1, rz: -0.7, spin: -0.75 }],
    [0.76, { x: -0.06, y: 0, z: 0, ry: 0.3, rz: -0.15, spin: -0.1 }], [1, {}]],
  heavy: [[0, {}], [0.36, { x: 0.08, y: 0.08, z: 0.1, rx: 0.7, ry: -0.45, rz: 0.3, spin: 0.55 }],
    [0.45, { x: 0.075, y: 0.085, z: 0.11, rx: 0.78, ry: -0.5, rz: 0.36, spin: 0.6 }],
    [0.526, { x: -0.05, y: -0.01, z: -0.26, rx: -0.55, ry: 0.2, rz: -0.2, spin: -0.2 }],
    [0.7, { x: -0.12, y: -0.09, z: -0.2, rx: -0.9, ry: 0.45, rz: -0.8, spin: -1.15 }],
    [0.86, { x: -0.05, y: -0.03, z: -0.05, rx: -0.3, ry: 0.15, rz: -0.3, spin: -0.3 }], [1, {}]],
};
// combo: 2nd = mirrored backhand rip, 3rd = rising stab with a ring spin
KR.light2 = KR.light.map(([t, o]) => [t, { ...o, x: o.x != null ? -o.x * 0.9 : undefined, ry: o.ry != null ? -o.ry : undefined, rz: o.rz != null ? -o.rz * 0.7 : undefined }]);
KR.light3 = [[0, {}], [0.16, { x: 0.05, y: 0.04, z: 0.08, rx: 0.4, rz: 0.1, spin: 0.3 }], [0.34, { x: -0.03, y: 0.01, z: -0.24, rx: -0.4, spin: -0.2 }],
  [0.55, { x: -0.06, y: -0.04, z: -0.14, rx: -0.6, rz: -0.4, spin: -0.9 }], [0.8, { x: -0.02, z: -0.03, rx: -0.15, spin: -0.2 }], [1, {}]];
// 鉤爪「朧月」 (boss karambit, item motion 'oboro'): every cut follows through with full ring spins
const TAU = Math.PI * 2;
const KO = {
  light: [[0, {}], [0.12, { x: 0.09, y: 0.06, z: 0.02, rx: 0.3, ry: -0.75, rz: -0.6, spin: 0.5 }],
    [0.34, { x: -0.15, y: 0.01, z: -0.14, rx: 0.05, ry: 0.85, rz: -1.1, spin: -0.6 }],
    [0.55, { x: -0.11, y: 0.03, z: -0.06, ry: 0.55, rz: -0.4, spin: -2.6 }],
    [0.82, { x: -0.04, y: 0.02, z: -0.02, ry: 0.15, rz: -0.1, spin: -5.9 }], [1, { spin: -TAU }]],
  light3: [[0, {}], [0.14, { x: 0.03, y: -0.06, z: 0.02, rx: -0.5, rz: 0.2, spin: 0.4 }],
    [0.34, { x: -0.05, y: 0.08, z: -0.2, rx: 0.7, rz: -0.3, spin: -1.2 }],
    [0.6, { x: -0.07, y: 0.06, z: -0.1, rx: 0.4, rz: -0.5, spin: -7.5 }],
    [0.85, { x: -0.02, y: 0, z: -0.02, rx: 0.1, spin: -12.2 }], [1, { spin: -2 * TAU }]],
  heavy: [[0, {}], [0.3, { x: 0.0, y: 0.06, z: 0.0, rx: 0.3, ry: -0.3, rz: 0.3, spin: TAU }],
    [0.45, { x: 0.02, y: 0.07, z: 0.02, rx: 0.4, ry: -0.4, rz: 0.4, spin: 2 * TAU + 0.5 }],
    [0.526, { x: -0.1, y: 0, z: -0.24, rx: -0.3, ry: 0.6, rz: -0.6, spin: 2 * TAU - 0.4 }],
    [0.72, { x: -0.2, y: -0.06, z: -0.12, rx: -0.6, ry: 1.0, rz: -0.9, spin: 2 * TAU - 1.4 }],
    [0.88, { x: -0.06, y: -0.02, z: -0.03, rx: -0.2, ry: 0.2, rz: -0.3, spin: 2 * TAU - 0.4 }], [1, { spin: 2 * TAU }]],
};
KO.light2 = KO.light.map(([t, o]) => [t, { ...o, x: o.x != null ? -o.x * 0.9 : undefined, ry: o.ry != null ? -o.ry : undefined, rz: o.rz != null ? -o.rz * 0.7 : undefined }]);
// 4th light (karambit only): dip low with the claw pointing down, then drive it up and forward under the chin
KR.upper = [[0, {}], [0.16, { x: 0.0, y: -0.045, z: 0.02, rx: -0.45, ry: 0.1, rz: 0.15, spin: 0.3 }],
  [0.36, { x: -0.05, y: 0.05, z: -0.2, rx: 0.42, ry: -0.15, rz: -0.2, spin: -0.7 }],
  [0.55, { x: -0.06, y: 0.07, z: -0.12, rx: 0.5, rz: -0.3, spin: -1.0 }],
  [0.8, { x: -0.02, y: 0.03, z: -0.03, rx: 0.25, spin: -0.2 }], [1, {}]];
KO.upper = [[0, {}], [0.16, { x: 0.0, y: -0.045, z: 0.02, rx: -0.45, ry: 0.1, rz: 0.15, spin: 0.4 }],
  [0.36, { x: -0.05, y: 0.05, z: -0.2, rx: 0.42, ry: -0.15, rz: -0.2, spin: -0.8 }],
  [0.58, { x: -0.06, y: 0.06, z: -0.1, rx: 0.45, rz: -0.3, spin: -3.2 }],
  [0.84, { x: -0.02, y: 0.03, z: -0.02, rx: 0.2, spin: -5.9 }], [1, { spin: -TAU }]];
const _kss = (t) => t * t * (3 - 2 * t);
const _kq = new THREE.Quaternion(), _kx = new THREE.Vector3(1, 0, 0);
const _kseg = (k, a, b) => _kss(clamp((k - a) / (b - a), 0, 1));
function _ktrack(keys, k) {
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, A] = keys[i], [tb, B] = keys[i + 1];
    if (k <= tb) {
      const u = _kss(clamp((k - ta) / (tb - ta), 0, 1)), o = {};
      for (const f of ['x', 'y', 'z', 'rx', 'ry', 'rz', 'spin']) o[f] = (A[f] || 0) + ((B[f] || 0) - (A[f] || 0)) * u;
      return o;
    }
  }
  return { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, spin: 0 };
}
/** Rotate a weapon group about a local pivot (local X), starting from a base transform. */
function _kspin(grp, baseP, baseQ, angle, twist = 0) {
  grp.position.copy(baseP); grp.quaternion.copy(baseQ);
  if (!angle && !twist) return;
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
  if (twist) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), twist));
  const before = KR.pivot.clone().applyQuaternion(baseQ);
  grp.quaternion.multiply(q);
  const after = KR.pivot.clone().applyQuaternion(grp.quaternion);
  grp.position.add(before).sub(after);
}

/** Karambit holder offsets for this frame (draw twirl, idle sway + ring flick, hooking light / heavy).
 *  Mutates pos, returns { rx, ry, rz, spin }. */
function karambitMotion(vm, s, pos) {
  const dt = s.dt, o = { rx: 0, ry: 0, rz: 0, spin: 0 };
  // draw: two turns around the ring finger that settle into the reverse-grip guard (0.7 s)
  if (vm.kDraw < 1) {
    vm.kDraw = Math.min(1, vm.kDraw + dt / 0.7);
    const k = vm.kDraw, e = 1 - Math.pow(1 - k, 3), up = _kseg(k, 0, 0.45);
    pos.y -= 0.2 * (1 - up); pos.x += 0.06 * (1 - up); pos.z += 0.05 * (1 - up);
    o.rx -= 0.7 * (1 - up); o.rz += 0.5 * (1 - _kseg(k, 0, 0.6));
    o.spin += -Math.PI * (vm.mdef?.motion === 'oboro' ? 6 : 4) * (1 - e) + 0.2 * Math.sin(_kseg(k, 0.78, 1) * Math.PI);
  }
  // idle: slow breathing sway + an occasional ring flick
  pos.y += Math.sin(s.t * 1.3) * 0.003; o.rz += Math.sin(s.t * 0.9) * 0.02; o.rx += Math.sin(s.t * 1.3 + 1) * 0.015;
  const calm = vm.kDraw >= 1 && s.swing < 0 && !(s.inspect >= 0) && s.move < 0.3 && s.switching <= 0;
  if (vm.kFlick >= 0) {
    if (!calm) vm.kFlick = -1;
    else {
      vm.kFlick += dt / 0.55;
      const f = Math.min(vm.kFlick, 1);
      o.spin += -Math.PI * 2 * _kseg(f, 0.05, 0.8); o.rz += 0.15 * Math.sin(f * Math.PI); pos.y += 0.01 * Math.sin(f * Math.PI);
      if (vm.kFlick >= 1) vm.kFlick = -1;
    }
  } else if (calm) {
    vm.kFlickNext -= dt;
    if (vm.kFlickNext <= 0) { vm.kFlick = 0; vm.kFlickNext = 7 + Math.random() * 5; }
  }
  // attacks: hooking reverse-grip slash / wind-up, stab and rip
  if (s.swing >= 0) {
    const S = vm.mdef?.motion === 'oboro' ? KO : KR;
    const P = _ktrack(s.heavy ? S.heavy : s.combo === 1 ? S.light2 : s.combo === 2 ? S.light3 : s.combo === 3 ? S.upper : S.light, clamp(s.swing, 0, 1));
    pos.x += P.x; pos.y += P.y; pos.z += P.z;
    o.rx += P.rx; o.ry += P.ry; o.rz += P.rz; o.spin += P.spin;
  }
  return o;
}

export class ViewModel {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.kind = null;
    this.ads = 0; this.sprint = 0;
    this.swayX = 0; this.swayY = 0;
    this.kickZ = 0; this.kickX = 0; this.kickV = 0; this.kickRotV = 0;
    this.bob = 0;
    this.drop = 1; // weapon switch
    // baked models finished loading after this gun was built procedurally -> rebuild it once
    window.addEventListener(WEAPON_MODELS_EVENT, () => {
      if (this.gun && (!this.gun.glb || !this.arms?.glb) && this.mdef && (getWeaponGLB(this.kind) || getMeleeGLB(this.kind) || getArmGLB('r_rifle'))) this.setWeapon(this.item, this.mdef);
    });
    // muzzle flash
    const ft = glowTexture();
    this.flash = new THREE.Group();
    const fm = new THREE.SpriteMaterial({ map: ft, color: '#ffcf80', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    const s1 = new THREE.Sprite(fm); s1.scale.set(0.16, 0.16, 1); this.flash.add(s1);
    const starMat = new THREE.MeshBasicMaterial({ map: ft, color: new THREE.Color('#ffb050').multiplyScalar(2), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.32), starMat); p.rotation.set(Math.PI / 2, (i / 3) * Math.PI, 0); p.position.z = -0.12; this.flash.add(p); }
    this.flash.visible = false;
    this.flashT = 0;
    this.light = new THREE.PointLight('#ffb060', 0, 3, 2);
    scene.add(this.light);
    this.glowL = new THREE.PointLight('#ff6a1a', 0, 0.6, 2);   // melee blade glow (follows gun.glowLight)
    scene.add(this.glowL);
    // lights for view scene
    scene.add(new THREE.HemisphereLight('#c9d2d8', '#4a4640', 2.4));
    const d = new THREE.DirectionalLight('#ffe4c4', 2.6); d.position.set(0.5, 1, 0.3); scene.add(d);
  }

  setWeapon(item, def) {
    this.flash.removeFromParent();   // kept: moves on to the next gun
    if (this.ghost) { this.root.remove(this.ghost.holder); disposeModel(this.ghost.holder); this.ghost = null; }
    if (this.gun && this.kind === 'karambit' && def?.model !== 'karambit') {   // holster: quick spin back while dropping out
      this.ghost = { holder: this.holder, grp: this.gun.group, t: 0, p0: this.holder.position.clone(), r0: this.holder.rotation.clone(),
        gp: this.kBaseP.clone(), gq: this.kBaseQ.clone() };
    } else if (this.gun) { this.root.remove(this.holder); disposeModel(this.holder); }
    this.kind = def ? def.model : null;
    this.mdef = def;
    this.item = item;
    if (!this.mfx) this.mfx = new MeleeViewFX(this.scene);
    if (!def) { this.gun = null; this.mfx.setWeapon(null); return; }
    this.holder = new THREE.Group();
    MELEE_GLOW = item ? meleeGlowFor(item) : true; MELEE_VAR = def.motion || null;   // boss blades: own model variant
    this.gun = buildGun(def.model, ITEMS[item?.id]?.glb);
    MELEE_GLOW = true; MELEE_VAR = null;
    applySkin(this.gun.group, item?.skin);
    this.arms = buildArms(def.model);
    this.holder.add(this.gun.group, this.arms.group);
    this.gun.muzzle.add(this.flash);
    this.root.add(this.holder);
    this.applyMods(item);
    dressArms(this);
    this.magBase = this.gun.mag.position.clone(); this.magRotX = this.gun.mag.rotation.x;
    this._rlPrev = -1; this.slideHold = 0;
    this.pumpBase = this.gun.pump ? this.gun.pump.position.clone() : null;
    this.drop = 1;
    if (this.kind === 'karambit') {   // karambitMotion(): draw twirl, idle ring flicks
      this.kDraw = 0; this.kFlick = -1; this.kFlickNext = 5 + Math.random() * 4;
      this.kBaseP = this.gun.group.position.clone(); this.kBaseQ = this.gun.group.quaternion.clone();
    }
    this.mfx.setWeapon(MELEE.has(this.kind) && (!item || meleeGlowFor(item)) ? this.gun : null, meleeFxKey(def));   // signature melee FX (melee-fx.js) — epic+ only; boss blades key by motion
  }

  /** Add attachment meshes (sight / muzzle / grip / magazine) to the current gun model. */
  applyMods(item) { mountModMeshes(this.gun, this.kind, item); }

  kick(strength = 1, noFlash = false) {
    this.kickV += 0.9 * strength;
    this.kickRotV += 6 * strength;
    if (this.gun?.cyl) this.gun.cyl.rotation.z += Math.PI / 3;   // revolver: advance one chamber
    if (noFlash) { this.light.intensity = 0.6; return; }
    // fast-firing guns strobe: smaller, dimmer, shorter flashes (MP5 860 rpm ≈ 14 flashes a second)
    const rpm = this.mdef?.rpm || 600, f = rpm >= 750 ? 0.55 : rpm >= 600 ? 0.75 : 1;
    this.flash.visible = true; this.flashT = f < 1 ? 0.03 : 0.045;
    this.flash.rotation.z = Math.random() * Math.PI;
    this.flash.scale.setScalar(rand(0.8, 1.3) * (0.55 + 0.45 * f));
    this.light.intensity = 6 * f * f;
  }

  muzzleWorld(cam) {
    // returns muzzle position in view space for casing direction (approx)
    return this.gun ? this.gun.muzzle.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
  }

  /** s: { dt, t, ads, sprint, move (0..1), mdx, mdy, reload(0..1|-1), reloadKind, pump(0..1|-1), switching(0..1), crouch, lean, grounded, inspect } */
  /** Right hand: leaves the grip for the bolt handle on bolt actions, thumbs the mag release, cups the pistol on a rack. */
  _rightHand(s) {
    const A = this.arms, h = A?.rightHand, b = h?.userData.base;
    if (!A.glb || !h || !b || this.kind === 'karambit') return;
    const nud = this._rhRel || 0, rack = this._rhRack || 0;
    const br = this.gun.bolt ? this._boltReach || 0 : 0, bp = this._boltPull || 0;
    h.position.set(b.x + 0.035 * br, b.y + 0.004 * nud + 0.1 * br, b.z + (0.07 * bp - 0.025) * br);
    h.rotation.set(-0.12 * nud + 0.1 * rack - 0.35 * br, 0, -0.3 * br + 0.04 * nud);
  }
  update(s) {
    if (this.ghost) {   // karambit holster (0.28 s): spin back around the ring, drop out of view
      const G = this.ghost;
      G.t += s.dt / 0.28;
      if (G.t >= 1) { this.root.remove(G.holder); disposeModel(G.holder); this.ghost = null; }
      else {
        const k = _kss(G.t);
        G.holder.position.set(G.p0.x + 0.04 * k, G.p0.y - 0.32 * k, G.p0.z + 0.06 * k);
        G.holder.rotation.set(G.r0.x - 0.5 * k, G.r0.y, G.r0.z + 0.6 * k);
        _kspin(G.grp, G.gp, G.gq, Math.PI * 2 * k);
      }
    }
    if (!this.gun) return;
    const dt = s.dt;
    this.ads = damp(this.ads, s.ads, 14, dt);
    this.sprint = damp(this.sprint, s.sprint, 8, dt);
    const ine = s.inertia || { k: 1, back: 8 };   // 重心安定性 (weapon-stats.js): low balance = bigger, slower-settling look lag
    this.swayX = damp(this.swayX, clamp(-s.mdx * 0.0006 * ine.k, -0.04 * ine.k, 0.04 * ine.k), ine.back, dt);
    this.swayY = damp(this.swayY, clamp(s.mdy * 0.0006 * ine.k, -0.04 * ine.k, 0.04 * ine.k), ine.back, dt);
    // spring recoil
    this.kickV += (-this.kickZ * 220 - this.kickV * 22) * dt;
    this.kickZ += this.kickV * dt;
    this.kickRotV += (-this.kickX * 260 - this.kickRotV * 24) * dt;
    this.kickX += this.kickRotV * dt;
    if (s.move > 0.05) this.bob += dt * (6 + this.sprint * 5) * Math.min(1, s.move);
    const bobA = s.move * (1 - this.ads * 0.85) * (s.grounded ? 1 : 0.2);
    const bx = Math.sin(this.bob) * 0.012 * bobA * (1 + this.sprint);
    const by = -Math.abs(Math.cos(this.bob)) * 0.01 * bobA * (1 + this.sprint);
    const breathe = Math.sin(s.t * 1.6) * 0.002 * (1 - this.ads * 0.7);

    const hip = new THREE.Vector3(0.15, -0.16, -0.34);
    const ads = new THREE.Vector3(0, -this.gun.sightY, -(this.gun.eyeZ ?? 0.24 + (this.kind === 'dmr' || this.kind === 'sniper' ? 0.02 : 0)));
    const pos = hip.clone().lerp(ads, this.ads);
    pos.x += bx + this.swayX; pos.y += by + this.swayY + breathe;
    pos.z += this.kickZ * 0.06 * (1 - this.ads * 0.4);
    let rx = this.kickX * 0.05, ry = this.swayX * 1.5, rz = -this.swayX * 2 + Math.sin(this.bob) * 0.02 * bobA;
    // sprint pose
    const sp = this.sprint * (1 - this.ads);
    pos.x += sp * -0.02; pos.y += sp * -0.06; pos.z += sp * 0.04;
    rx += sp * -0.5; ry += sp * 0.75; rz += sp * 0.25;
    // reload pose (reloadPose below): staged mag swap / shell loading / revolver dump, with impact jolts
    const R = reloadPose(this, s, pos, rx, ry, rz); rx = R[0]; ry = R[1]; rz = R[2];
    if (this.gun.pump) {
      const pk = s.pump >= 0 ? Math.sin(Math.min(s.pump, 1) * Math.PI) : 0;
      this.gun.pump.position.z = this.pumpBase.z + pk * 0.09;
      if (s.reload < 0 && !s.med) this.arms.left.position.z = this.arms.leftBase.z + pk * 0.09;
      rx += pk * 0.06;
    }
    // melee swing: light = right-to-left slash, heavy = wind-up + thrust (axes: overhead chop)
    if (MELEE.has(this.kind)) {
      // raised idle guard so the blade reads clearly in the lower right
      pos.x += 0.02; pos.y += 0.035; rx += 0.3; rz -= 0.05;
      if (this.kind === 'karambit') { pos.y += 0.015; pos.z += 0.03; }
      if (this.kind === 'machete') { pos.y -= 0.01; pos.z += 0.02; rx -= 0.05; }
      if (this.kind === 'tomahawk') { pos.y -= 0.02; pos.z += 0.05; rx -= 0.15; }
      if (this.kind === 'sledge') { pos.x += 0.05; pos.y -= 0.07; pos.z += 0.1; rx -= 0.24; }
      if (this.kind === 'karambit') {
        const o = karambitMotion(this, s, pos);
        rx += o.rx; ry += o.ry; rz += o.rz; this.kSpin = o.spin;
        _kspin(this.gun.group, this.kBaseP, this.kBaseQ, 0);   // base transform for inspect; spin applied after it
      } else if (s.swing >= 0 && this.mdef?.motion === 'tsurara') {   // 刺突刃「氷柱」 (boss): fencing jabs, corkscrew lunge
        const k = clamp(s.swing, 0, 1);
        if (!s.heavy) {   // chamber, snap out to full reach at the hit (k 0.34), recover; the combo changes the line
          const ch = Math.sin(clamp(k / 0.12, 0, 1) * Math.PI / 2) * (1 - _kss(clamp((k - 0.12) / 0.1, 0, 1)));
          const th = k < 0.12 ? 0 : k < 0.36 ? _kss((k - 0.12) / 0.24) : 1 - _kss((k - 0.36) / 0.64);
          const c = s.combo || 0;
          pos.z += 0.05 * ch - 0.36 * th; pos.y += 0.02 * ch + (c === 2 ? 0.05 : c === 1 ? -0.03 : 0.01) * th;
          pos.x += 0.02 * ch - (c === 1 ? 0.11 : 0.05) * th;
          rx += 0.25 * ch - (c === 2 ? -0.25 : 0.32) * th; ry += (c === 1 ? -0.15 : 0.12) * th; rz += (c === 2 ? -0.7 : c === 1 ? -0.35 : 0.3) * th;   // 3rd: rising thrust with a wrist turn
        } else {          // drawn back to the shoulder, then a deep lunge that twists into the target (hit k 0.526)
          const wind = k < 0.4 ? Math.sin((k / 0.4) * Math.PI / 2) : 1 - _kss(clamp((k - 0.4) / 0.1, 0, 1));
          const th = k < 0.4 ? 0 : k < 0.54 ? _kss((k - 0.4) / 0.14) : 1 - _kss((k - 0.54) / 0.46);
          pos.z += 0.05 * wind - 0.44 * th; pos.x += 0.06 * wind - 0.09 * th; pos.y += 0.06 * wind + 0.01 * th;
          rx += 0.35 * wind - 0.35 * th; ry += -0.25 * wind + 0.2 * th; rz += -0.45 * wind + 0.9 * th;   // screws the blade in as it lands
        }
      } else if (s.swing >= 0) {
        const k = clamp(s.swing, 0, 1);
        if (!s.heavy && s.combo === 1) {          // 2nd: backhand slash, left → right
          const a = Math.sin(k * Math.PI);
          const p = k * k * (3 - 2 * k);
          pos.x += (-0.22 + 0.4 * p) * a; pos.y += 0.04 * a; pos.z -= 0.07 * a;
          ry += (0.95 - 1.9 * p) * a; rz += 0.75 * a; rx += 0.1 * a;
        } else if (!s.heavy && s.combo === 2) {   // 3rd: short wind-up and a straight thrust
          const wind = k < 0.3 ? Math.sin((k / 0.3) * Math.PI / 2) : 1 - clamp((k - 0.3) / 0.12, 0, 1);
          const thrust = k < 0.3 ? 0 : Math.sin(clamp((k - 0.3) / 0.7, 0, 1) * Math.PI);
          pos.z += 0.07 * wind - 0.28 * thrust; pos.x += 0.03 * wind - 0.06 * thrust; pos.y += 0.03 * wind + 0.01 * thrust;
          rx += 0.3 * wind - 0.2 * thrust; ry += 0.18 * thrust; rz -= 0.25 * wind;
        } else if (!s.heavy) {
          const a = Math.sin(k * Math.PI);
          const p = k * k * (3 - 2 * k);
          pos.x += (0.1 - 0.42 * p) * a; pos.y += 0.06 * a; pos.z -= 0.08 * a;
          ry += (-0.7 + 1.9 * p) * a; rz += -0.9 * a; rx += 0.15 * a;
        } else if (this.mdef?.chop) {
          const wind = k < 0.45 ? Math.sin((k / 0.45) * Math.PI / 2) : 1 - clamp((k - 0.45) / 0.14, 0, 1);
          const hit = k < 0.45 ? 0 : Math.sin(clamp((k - 0.45) / 0.55, 0, 1) * Math.PI);
          pos.y += 0.07 * wind - 0.02 * hit; pos.z += 0.02 * wind - 0.16 * hit; pos.x += 0.03 * wind - 0.08 * hit;
          rx += 0.55 * wind - 0.75 * hit; rz += 0.2 * wind - 0.15 * hit; ry += 0.2 * hit;
        } else {
          const wind = k < 0.4 ? Math.sin((k / 0.4) * Math.PI / 2) : 1 - clamp((k - 0.4) / 0.15, 0, 1);
          const thrust = k < 0.4 ? 0 : Math.sin(clamp((k - 0.4) / 0.6, 0, 1) * Math.PI);
          pos.z += 0.1 * wind - 0.3 * thrust; pos.x -= 0.08 * thrust; pos.y += 0.04 * wind;
          rx += 0.35 * wind - 0.15 * thrust; ry += 0.25 * thrust;
        }
      }
      if (this.gun.glow) {   // accent / molten edge breathes, flares on the swing
        const k0 = this.gun.glowK || 1.9;
        const f = k0 + 0.3 * k0 * Math.sin(s.t * 3.1) + (s.swing >= 0 ? 0.45 * k0 : 0);
        this.gun.glow.color.set(this.gun.glowHex || '#ff6a1a').multiplyScalar(f);
        if (this.gun.glowLight) this.gun.glowLight.intensity = 0.35 + 0.15 * f;
      }
    }
    if (this.gun.bolt) {
      // bolt action: lift the handle, pull it back, push it forward, lock it down
      const b = s.pump >= 0 ? clamp(s.pump, 0, 1) : s.reload >= 0 && s.reloadEmpty && s.reloadPhase == null ? clamp((s.reload - 0.7) / 0.2, 0, 1) || 1 : 1;   // empty mag reload: work the bolt at the end
      const lift = b < 0.2 ? b / 0.2 : b < 0.8 ? 1 : 1 - (b - 0.8) / 0.2;
      const pull = b < 0.2 ? 0 : b < 0.5 ? (b - 0.2) / 0.3 : b < 0.8 ? 1 - (b - 0.5) / 0.3 : 0;
      this.gun.bolt.rotation.z = lift * 1.2;
      this.gun.bolt.position.z = 0.03 + pull * 0.07;
      this._boltReach = _sm(clamp(b / 0.15, 0, 1)) * (1 - _sm(clamp((b - 0.82) / 0.16, 0, 1))); this._boltPull = pull;
      if (s.pump >= 0) { const k = Math.sin(clamp(s.pump, 0, 1) * Math.PI); rz -= k * 0.3; rx += k * 0.09; pos.y += k * 0.03; pos.x -= k * 0.035; }   // roll the action toward the eye so the hand working the bolt shows
    }
    this._rightHand(s);
    if (this.gun.slide) this.gun.slide.position.z = -0.07 + Math.max(0, this.kickZ) * 0.6 + (s.reload >= 0 ? (this.slideHold || 0) : s.magEmpty && PISTOLS.has(this.kind) ? 0.035 : 0);   // slide locks back on the last round and stays there through an empty reload
    [rx, ry, rz] = inspectPose(this, s, pos, rx, ry, rz);   // weapon inspect (inspect.js)
    if (this.kind === 'karambit' && this.kSpin && !(s.inspect >= 0)) {   // ring spin on top of the base (inspect has its own)
      const g = this.gun.group, bp = g.position.clone(), bq = g.quaternion.clone();
      _kspin(g, bp, bq, this.kSpin);
    }
    if (this.kind === 'karambit') {   // full ring spins: the fingers stay in the ring (hand moves behind it) instead of the blade cutting through the fist
      const sa = Math.max(Math.abs(this.kSpin || 0), Math.abs(this._ispin || 0));
      const A = this.arms;
      if (A.spinHand) {   // swap to the finger-through-the-ring hand while the blade goes round (hysteresis so it doesn't flicker)
        const wasOn = A.spinHand.visible || !!A.pinkyHand?.visible;
        const on = wasOn ? sa > 0.8 : sa > 1.3;   // swings (≤ 1.15 rad) keep the grip
        const insp = s.inspect >= 0 && !!A.pinkyHand;   // inspect: little finger in the ring; attacks / flicks: index finger
        A.spinHand.visible = on && !insp; if (A.pinkyHand) A.pinkyHand.visible = on && insp; if (A.rightHand) A.rightHand.visible = !on;
        this.kHand = 0;
        // the hand drives the spin: the wrist rocks about the ring axis (the finger stays on it) and the hand + blade
        // trace a small circle in step with the blade
        const ang = Math.abs(this._ispin || 0) > Math.abs(this.kSpin || 0) ? this._ispin : this.kSpin;
        this.kRock = damp(this.kRock || 0, on ? 1 : 0, 10, dt);
        const w = this.kRock;
        if (A.spinQ) {
          const rock = (0.32 * Math.sin(ang + 0.7) + 0.08 * Math.sin(s.t * 2.3)) * w;
          _kq.setFromAxisAngle(_kx, rock);
          for (const h of [A.spinHand, A.pinkyHand]) if (h) h.quaternion.copy(A.spinQ).multiply(_kq);
        }
        pos.x += 0.006 * Math.cos(ang) * w; pos.y += 0.009 * Math.sin(ang) * w + 0.004 * w;
      } else this.kHand = damp(this.kHand || 0, clamp((sa - 1.3) / 0.6, 0, 1), 18, dt);
      const rb = this.arms.rightBase;
      this.arms.right.position.set(rb ? rb.x : 0, (rb ? rb.y : -0.01) + 0.012 * this.kHand, (rb ? rb.z : 0) + 0.095 * this.kHand);
    }
    // weapon switch (the karambit draws with its own twirl)
    this.drop = damp(this.drop, s.switching, 12, dt);
    const dropK = this.kind === 'karambit' && this.kDraw < 1 ? 0 : this.drop;
    pos.y -= dropK * 0.35; rx -= dropK * 0.6;
    // lean: the gun cants INTO the lean with the head/body (it used to roll the other way and looked left behind);
    // none while aiming so the sights stay on the screen centre
    rz -= s.lean * 0.1 * (1 - this.ads);
    pos.x += s.lean * 0.012 * (1 - this.ads);
    // prone (stance.js): crawling lowers + cants the weapon, dip while going down / getting up, calmer breathing
    if (s.stance && (s.stance.prone > 0.01 || s.stance.dip > 0)) {
      const c = s.stance.crawl * (1 - this.ads), dp = s.stance.dip;
      pos.y -= c * 0.05 + dp * 0.1 + breathe * s.stance.prone * 0.6; pos.x += c * 0.03; pos.z += c * 0.04;
      rx -= c * 0.12 + dp * 0.25; ry += c * 0.22; rz += c * 0.38 + dp * 0.15;
    }
    this.holder.position.copy(pos);
    this.holder.rotation.set(rx, ry, rz);
    this.mfx?.update(dt, s);
    // flash
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.flash.visible = false; }
    this.light.intensity = damp(this.light.intensity, 0, 30, dt);
    if (this.gun) this.gun.muzzle.getWorldPosition(this.light.position);
    const gl = this.gun?.glowLight;
    this.glowL.intensity = gl ? gl.intensity : 0;
    if (gl) gl.getWorldPosition(this.glowL.position);
  }
}
