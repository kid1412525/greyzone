import { Recoil } from './gun-recoil.js';
import { prefs } from './settings.js';
import { sightDots } from './sight-dots.js';
import * as THREE from 'three';
import { clamp, damp, lerp, rand, glowTexture, canvasTexture } from './utils.js';
import { GunFlame } from './fx/gunflame.js';
import { ITEMS } from './items.js';
import { modFits } from './mods.js';
import { meleeItem } from './inventory.js';
import { rarityOf } from './rarity.js';   // glowing melee accents only for epic+
import { fitSuppressor } from './attach-look.js';
import { aimTubes } from './gun-look.js';
import { frameGun, setLens } from './gun-frame.js';      // where the gun stands in the picture
import { applySkin } from './skins.js';
import { inspectPose } from './inspect.js';
import { medCam } from './med-hands.js';
import { MeleeViewFX, meleeFxKey } from './melee-fx.js';
import { PART_FILES } from './gun-files.js';
import { revolverParts, revolverPose, revolverRest, gatePose } from './revolver-motion.js';
import { getWeaponGLB, getMeleeGLB, getModGLB, fetchWhole, loadedModels, sharedGeometry, WEAPON_MODELS_EVENT } from './weapon-models.js';
import { samplesOf, warmUp } from './warm.js';
import { Arm, armReady, armMaterials } from './arm-rig.js';
import { breakPose } from './break-action.js';
import { dressGun, updateGunHands, BOLT_BACK } from './gun-hands.js';
import { MeleeRig } from './melee-motion.js';
import { medOn } from './med-hands.js';
import { buildBlade } from './melee-models.js';
import { runStep, sample, seg, smooth as _sm } from './motion.js';
import { buildSightModel } from './sight-models.js';
import { HandLight } from './hand-light.js';
import { meleeMats } from './melee-mats.js';
import { accent, dress, GLOW } from './blade-finish.js';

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
  MAT.lens = new THREE.MeshStandardMaterial({ color: '#204050', metalness: 1, roughness: 0.05, emissive: '#081820' });
  MAT.dot = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a2a').multiplyScalar(3) });
  MAT.glass = new THREE.MeshStandardMaterial({ color: '#7fb4c8', metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false });
  // smoked translucent polymer (top-mounted magazine shells): rounds stay visible through it
  MAT.tmag = new THREE.MeshStandardMaterial({ color: '#5a2a2e', metalness: 0.1, roughness: 0.18, transparent: true, opacity: 0.42, depthWrite: false, emissive: '#1a0507' });
  MAT.laser = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2020').multiplyScalar(3) });
  MAT.lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4d8').multiplyScalar(2) });
  MAT.lampOff = new THREE.MeshStandardMaterial({ color: '#8d9298', metalness: 0.75, roughness: 0.22 });   // reflector behind its glass, light switched off
  MAT.trit = new THREE.MeshStandardMaterial({ color: '#d3e0c6', metalness: 0, roughness: 0.55, emissive: '#4dff7c', emissiveIntensity: 0.10 });   // luminous point of a sight: pale paint by day, a weak green glow in the dark
  MAT.tritG = MAT.trit.clone(); MAT.tritG.color.set('#4fd06a');      // (金鵄: green by day as well)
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
export const MELEE = new Set(['knife', 'karambit', 'tanto', 'bowie', 'machete', 'tomahawk', 'hotblade', 'balisong']);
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

/** Karambit from tools/blender/melee.py: same envelope as the procedural one (ring pivot (0,-0.004,0.055)). */
function karambitGLB(g, out, src) {
  const K = meleeMats('karambit'), crimson = gm(out, '#ff2a44', 1.5);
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
  const O = meleeMats('oboro'), luna = gm(out, '#a98cff', 1.5);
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

/** 破城槌 from tools/blender/melee.py: same envelope as the procedural sledge (head at z -0.45, face down, spike up). */
function sledgeGLB(g, out, src) {
  const S = meleeMats('sledge'), ember = gm(out, '#ff3a1a', 1.4);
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

// ---- the blades built in code (melee-models.js, materials melee-mats.js): colour of the accent and of the light it throws on the hand
const BLADES = { knife: null, tanto: ['#8a68b8', 0.34], bowie: ['#ffa92c', 0.50], machete: ['#7ab4bc', 0.20], tomahawk: ['#ff6a1a', 1.7], hotblade: ['#ff6a1a', 1.55], tsurara: ['#9fe4ff', 1.4], karambit: ['#e02a3e', 0.80], oboro: ['#a59ac8', 0.70], sledge: ['#ff4a14', 1.35], balisong: null };
/** A baked blade (tools/guns/blades.py): one picture for everything, material 'lamp' is the light laid into it. false: not loaded, build it from code. */
function bakedBlade(kind, g, out) {
  const src = window.__gzProceduralGuns ? null : seen(getMeleeGLB(kind, !!NEAR), 'melee:' + kind); if (!src) return false;
  if (src.userData.baked === undefined) { src.userData.baked = false; src.traverse((n) => { if (n.isMesh && n.material.name === 'gun') src.userData.baked = true; }); } if (!src.userData.baked) return false;      // an older file (tools/blender/melee.py)
  const B = BLADES[kind], glow = B ? out.glow || gm(out, ...B, 0.0006) : null, on = {};
  if (src.getObjectByName('bite')) {      // 揚羽: each part hangs on the pin of the one before it (origins of the nodes); inside a part everything keeps its place in weapon space
    let up = g; const fold = out.fold ||= {}; for (const nm of ['blade', 'bite', 'latch']) { let J = fold[nm]; if (!J) { const I = new THREE.Group(); J = fold[nm] = new THREE.Group(); J.name = nm; src.getObjectByName(nm).getWorldPosition(J.position); I.position.copy(J.position).negate(); J.add(I); up.add(J); } on[nm] = up = J.children[0]; }
  }
  for (const m of out.baked || []) { m.removeFromParent(); m.geometry.dispose(); } out.baked = [];
  src.traverse((n) => { if (n.name === 'tip') out.muzzle.position.setFromMatrixPosition(n.matrixWorld); if (!n.isMesh) return;
    const c = n.clone(false); c.geometry = n.geometry.clone(); n.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.castShadow = false; const edge = kind === 'hotblade' && (n.name === 'edge' || n.parent?.name === 'edge'); if (edge && glow) { heat(c.geometry, n.matrixWorld); c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.set(1, 1, 1); c.material = molten(glow); } else if (n.material.name === 'lamp' && glow) { c.material = glow; if (kind === 'hotblade') { const d = cellLight(c, n.matrixWorld); if (d) { out.baked.push(d); g.add(d); } } } out.baked.push(c); (on[n.name] || on[n.parent?.name] || g).add(c); });
  if (kind === 'tsurara') { const K = meleeMats(kind), P = buildBlade(kind).parts; for (const nm of ['ice', 'glow']) { const c = new THREE.Mesh(P[nm].clone(), nm === 'ice' ? K.ice : glow); if (nm === 'ice') c.renderOrder = 2; out.baked.push(c); g.add(c); } }      // the file holds what the ice grows out of
  return out.glb = true;
}
/** HX-9: the charge lamp in the butt points straight at the eye in a wind-up. It is taken out of the accent (no pulse, no flare) and only smoulders. */
const CELL = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5a18').multiplyScalar(0.34) }); CELL.userData.fin = 'glow';
function cellLight(mesh, M) {
  const G = mesh.geometry, ix = G.index, P = G.attributes.position; if (!ix) return null; const v = new THREE.Vector3(), far = (i) => v.fromBufferAttribute(P, i).applyMatrix4(M).z > 0.060, A = [], B = [];
  for (let i = 0; i < ix.count; i += 3) (far(ix.getX(i)) ? B : A).push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)); if (!B.length || !A.length) return null;
  const c = mesh.clone(false); c.geometry = G.clone(); c.geometry.setIndex(B); G.setIndex(A); c.material = CELL; return c;
}
const CODED = { knife: 1, tanto: 1, bowie: 1, machete: 1, tomahawk: 1, hotblade: 1, balisong: 1 };
function bladeModel(kind, g, out) {
  const B = BLADES[kind], K = meleeMats(kind), glow = B ? gm(out, ...B, kind === 'machete' ? 0.0009 : 0.0006) : K.socket, m = buildBlade(kind); let hot = null;
  const put = (parts, g) => { for (const [nm, geo] of Object.entries(parts)) {
    const mat = nm === 'glow' ? glow : nm === 'molten' ? (hot ||= molten(glow)) : K[nm] || K.flat, o = new THREE.Mesh(geo.clone(), mat);      // own geometry: skins remap its UVs
    if (nm === 'ice') o.renderOrder = 2; g.add(o);
  } };
  put(m.parts, g);
  if (m.sub) {      // 揚羽: each part hangs on the pin of the one before it
    let on = g; out.fold = {}; for (const [nm, s] of Object.entries(m.sub)) { const J = new THREE.Group(), I = new THREE.Group(); J.name = nm; J.position.set(0, s.at[0], s.at[1]); I.position.set(0, -s.at[0], -s.at[1]); J.add(I); on.add(J); put(s.parts, I); out.fold[nm] = J; on = I; }
  }
  out.muzzle.position.set(0, m.tip[1], m.tip[0]);
  out.glb = true;
}
/** Light of the accents on the glove and the fittings: [x, y, z, strength, reach]. Only the hot edge really lights the hand; the others are a paint, not a lamp, and must not dye the glove — an anchor only (weapons.js drives one persistent light from it; a real light per weapon would recompile every view-model material). */
const CAST = { hotblade: [0, -0.030, -0.145, 0.42, 0.30], tanto: [0, 0.012, -0.105, 0.03], machete: [0, 0.010, -0.130, 0.04], tomahawk: [0, -0.02, -0.275, 0.14], karambit: [0, 0.012, -0.080, 0.025], oboro: [0, 0.006, 0.075, 0.035], sledge: [0, -0.01, -0.420, 0.22], tsurara: [0, 0.004, -0.120, 0.07] };
function castLight(kind, g, out) {
  const c = CAST[kind]; if (!c || !out.glow || !MELEE_GLOW) return;
  const L = new THREE.Object3D(); L.intensity = 0.24 * c[3]; L.k = c[3]; L.reach = c[4] || 0.20; L.color = new THREE.Color(out.glowHex); L.position.set(c[0], c[1], c[2]); g.add(L); out.glowLight = L;
}

/** Accent glow material for a melee weapon (MeshBasic → untouched by skins; pulsed by the viewmodel). */
let MELEE_GLOW = true;   // set per item before building: only epic+ melee weapons get glowing accents
const meleeGlowFor = (item) => { try { return rarityOf(item) >= 3; } catch (e) { return true; } };
function gm(out, hex, k, w = 0.0006) {
  if (!MELEE_GLOW) {   // low rarity: plain dark-tinted metal accent, no glow / pulse
    return new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).lerp(new THREE.Color('#2a2b2e'), 0.78), metalness: 0.7, roughness: 0.4 });
  }
  const m = accent(new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) }), 'line', w);
  out.glow = m; out.glowHex = hex; out.glowK = k; GLOW.value.copy(m.color).multiplyScalar(0.5);
  return m;
}
/** Way from the cutting edge, metres, for the heat of HX-9's edge (its outline as in tools/guns/blades.py). */
const HOT = (() => { const L = [[-0.084, -0.015], [-0.226, -0.0195]], a = L[1], c = [-0.264, -0.019], b = [-0.296, 0.006]; for (let i = 1; i < 17; i++) { const t = i / 16, u = 1 - t; L.push([0, 1].map((k) => u * u * a[k] + 2 * u * t * c[k] + t * t * b[k])); } return L; })();
function heat(geo, M) {
  const p = geo.attributes.position, v = new THREE.Vector3(), P = new Float32Array(p.count * 3), W = P.slice(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); W.set([v.x, v.y, v.z], i * 3); let d = 9; for (let k = 1; k < HOT.length; k++) { const [z, y] = HOT[k - 1], [Z, Y] = HOT[k], t = Math.min(1, Math.max(0, ((v.z - z) * (Z - z) + (v.y - y) * (Y - y)) / ((Z - z) ** 2 + (Y - y) ** 2))); d = Math.min(d, Math.hypot(v.z - z - t * (Z - z), v.y - y - t * (Y - y))); } P.set([v.z, d, 0], i * 3); } geo.setAttribute('aP', new THREE.BufferAttribute(P, 3)); geo.setAttribute('position', new THREE.BufferAttribute(W, 3));      // in metres, as the finish counts
}
/** The cutting edge of HX-9: pulses with the accent (same colour object). */
function molten(glow) { if (!glow.isMeshBasicMaterial) return glow; const m = accent(new THREE.MeshBasicMaterial(), 'molten'); m.color = glow.color; return m; }

function buildMelee(kind, g, out, M) {
  const K = kmats();
  if (bakedBlade(MELEE_VAR || kind, g, out)) { /* a model from tools/guns/blades.py; the ones below stand in while it is not there */ }
  else if (kind in CODED && !MELEE_VAR) bladeModel(kind, g, out);
  else if (kind === 'karambit' && MELEE_VAR === 'oboro') {          // boss 鉤爪「朧月」
    oborozuki(g, out, null);
  } else if (kind === 'tanto' && MELEE_VAR === 'tsurara') {           // boss 刺突刃「氷柱」
    bladeModel('tsurara', g, out);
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
  castLight(MELEE_VAR || kind, g, out); dress(g);
  g.userData.melee = true;   // skins.js: blade-aware skin application
  g.rotation.set(-0.15, 0.35, -0.5);
  if (kind === 'tomahawk') g.rotation.set(0.25, 0.3, -0.2);
  if (kind === 'sledge') g.rotation.set(0.3, 0.28, -0.18);
  if (kind === 'machete') g.rotation.set(-0.05, 0.32, -0.45);
  g.add(out.mag);
  out.sightY = 0.0;
}

const OWN_MATS = new Set(['lens', 'dot', 'glass', 'lamp', 'laser', 'tmag', 'trit']);      // named so in a model file: gets the game's own glowing / clear material (skins skip them)
/**
 * The card's programs for guns, sights and hands are built while a menu is up, the raid begins or a full model is still on its way, not at
 * the moment something is taken up (warm.js). ground: for guns lying about in the light of the map, otherwise for the first-person scene.
 * scene: a model that has just been loaded. Resolves when everything known so far can be drawn; costs next to nothing when nothing is new.
 */
export function warmGuns(g, ground = false, scene = null) {
  const view = g.viewPass, into = ground ? g.scene : g.viewScene, W = WARM[ground ? 1 : 0], all = loadedModels(); if (!all.length || !view || view.renderToScreen) return W.busy;
  const n = ground ? 0 : view.samples(), lights = []; into.traverseVisible((o) => { if (o.isLight) lights.push(o.type[0] + (o.castShadow ? 's' : '')); });
  const key = [n, lights.sort().join(''), into.environment?.image?.height, !!into.fog].join('|'); if (W.key !== key) { W.key = key; W.kinds = new Set(); }
  const M = mats(), roots = scene ? [...all, scene] : all, painted = [], extra = [], once = (k) => !W.kinds.has(k) && W.kinds.add(k);
  if (!ground) for (const k of ['primary', 'secondary', 'melee']) { const it = k !== 'melee' ? g.profile?.equip?.[k] : g.profile?.melee && meleeItem(g.profile), d = ITEMS[it?.id]; if (!it?.skin || !d) continue;      // a painted gun has surfaces of its own
    for (const s of roots.filter((s) => s === (k !== 'melee' ? getWeaponGLB(d.glb || d.model) : getMeleeGLB(d.motion || d.model)) || !s.userData.light)) if (once(`${it.skin} ${s.uuid}`)) { const c = cloneGLBNode(s, M); applySkin(c, it.skin); painted.push(c); } }
  const L = samplesOf([...roots, ...painted], W.kinds, (o) => (OWN_MATS.has(o.material?.name) ? M[o.material.name] : o.material));
  if (!ground && armReady() && once('arm')) { const [R] = g.vm.pair(0); if (g.vm.lit?.key.castShadow) R.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); extra.push(R); }
  if (!ground && once('flash')) extra.push(g.vm.flash);
  if (!L.length && !extra.length) return W.busy;
  const t = new THREE.WebGLRenderTarget(8, 8, { type: g.composer.renderTarget1.texture.type, samples: n, depthTexture: new THREE.DepthTexture(8, 8, THREE.UnsignedIntType) });
  return (W.busy = Promise.all([W.busy, warmUp(g.renderer, into, ground ? g.camera : g.viewCam, [...extra, ...L], t, { shadows: !ground }).finally(() => { for (const p of painted) disposeModel(p); })]).then((r) => r[1]).catch((e) => { console.warn('[warm]', e?.message || e); return null; }));
}
const WARM = [0, 1].map(() => ({ key: '', kinds: new Set(), busy: Promise.resolve(null) }));
/** Clone a node of a cached glTF scene: own geometry (callers may bake transforms into it), shared materials. */
function cloneGLBNode(n, M) {
  const c = n.clone(true);
  c.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry = o.geometry.clone();
    o.castShadow = false;
    const nm = o.material?.name; if (!OWN_MATS.has(nm)) return;
    o.material = M[nm]; if (nm === 'tmag') o.renderOrder = 1;             // translucent magazine shell: after the rounds inside it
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
  const body = take('body'); if (body) { g.add(body); out.body = body; }
  const stock = take('stock'); if (stock) out.stock.add(stock);
  // moving parts: wrap so their pivot (exported node origin) is the group position
  const wrap = (node, grp = new THREE.Group()) => { grp.position.copy(node.position); node.position.set(0, 0, 0); grp.add(node); return grp; };
  const mag = take('mag');
  if (mag) { wrap(mag, out.mag); if (kind === 'revolver') out.cyl = mag; }
  findRounds(out, mag);      // an empty magazine shows its follower instead of the rounds
  g.add(out.mag); if (out.cyl) revolverParts(out, take);
  const pump = take('pump'); if (pump) { out.pump = wrap(pump); g.add(out.pump); }
  const slide = take('slide'); if (slide) { g.add(slide); out.slide = slide; }
  const bolt = take('bolt'); if (bolt) { g.add(bolt); out.bolt = bolt; bolt.userData.z = bolt.position.z; }
  const sight = take('sight'); if (sight) { out.sight = new THREE.Group(); out.sight.add(sight); g.add(out.sight); }
  const down = take('sight_dn'); if (down) { down.visible = false; g.add(down); out.sightDn = down; }      // flip-up sights: `sight` stands up while nothing is mounted, `sight_dn` lies flat under an optic
  // barrel (pivot = exposed root) + muzzle device (pivot = barrel tip): scaled / moved by barrel mods
  const barrel = take('barrel'); if (barrel) { g.add(barrel); out.barrel = barrel; }
  const mdev = take('mdev'); if (mdev) { g.add(mdev); out.mdev = mdev; }
  const chg = take('charge'); if (chg) { g.add(chg); chg.userData.z = chg.position.z; out.chg = chg; }   // charging handle of its own (gun-hands.js pulls it)
  out.covers = []; for (const [n, k] of [['cover_b', 'grip'], ['cover_l', 'tactical'], ['rail_b', 'grip'], ['rail_l', 'tactical']]) { const c = take(n); if (c) { g.add(c); c.visible = n[0] === 'c'; out.covers.push([c, k, c.visible]); } }      // hand guard: panels that make room for an attachment, short rails that come with one
  const pgrip = take('pgrip'); if (pgrip) { g.add(pgrip); out.pgrip = pgrip; }   // pistol grip (pivot = grip top), hidden by pgrip mods
  const e = (name) => src.getObjectByName(name);
  if (e('muzzle')) out.muzzle.position.copy(e('muzzle').position);
  if (e('sight_anchor')) { out.sightY = e('sight_anchor').position.y; out.sightZ = e('sight_anchor').position.z; }
  if (e('eject')) out.eject.copy(e('eject').position);
  // optional per-model anchors (guns whose layout differs from their kind's tables, e.g. the bullpup PDW smg_kb)
  if (e('rail')) { out.railY = e('rail').position.y; out.railZ = e('rail').position.z; }       // optic mount on the top rail
  if (e('lhand')) out.lhand = e('lhand').position.clone();                                    // support-hand rest
  if (e('grip_anchor')) out.gripAt = e('grip_anchor').position.clone();                       // foregrip rail contact
  if (e('riser')) out.riserAt = e('riser').position.clone();                                  // low sights stand on a riser here (fixed front sight)
  if (e('charge_anchor')) out.chargeAt = e('charge_anchor').position.toArray();               // where the off hand takes the charging handle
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

// While a gun for the hand or the bench is put together: names of models that are only here in their light version yet (weapon-models.js). null: light ones will do.
let NEAR = null;
const seen = (src, name) => { if (NEAR && src?.userData.light) NEAR.push(name); return src; };
/** Runs build() with full-size models; returns [result, names still on their way]. */
function closeUp(build) { const old = NEAR, L = NEAR = []; try { return [build(), L]; } finally { NEAR = old; } }
/** Fetch the full models of a weapon and its attachments ahead of time (equipped, about to be picked up). */
export function fetchWeapon(item) {
  const d = ITEMS[item?.id]; if (!d || (d.type !== 'weapon' && d.cls !== 'melee')) return; if (d.cls === 'melee') { fetchWhole('melee:' + (d.motion || d.model)); return; } fetchWhole(d.glb || d.model);
  for (const m of Object.values(item.mods || {})) { const n = m && modName(magOf(ITEMS[m.id], item.id)); if (n) fetchWhole('mod:' + n); }
}

/** Gun models: origin = grip/trigger area, barrel toward -Z. sightY = height of sight line. */
// Older models that still carry a scope in their `sight` node. No gun has glass of its own any more (scopes are attachments), so theirs is taken off
// and flip-up sights are put on the rail: [top of the rail, rear sight, front sight, true: the cheek rest would stand before the eye, so the stock is left out while aiming (gun-frame.js)]. A remade model brings its own (`sight_dn`) and is left alone.
const OLD_SCOPE = { dmr: [0.084, 0.05, -0.56], dmr_mk20: [0.081, 0.05, -0.56, true], sniper: [0.075, 0.03, -0.15], sniper_sav110: [0.075, 0.04, -0.13], sniper_t5000: [0.075, 0.04, -0.52, true], sniper_trg42: [0.075, 0.04, -0.14], sniper_mk22: [0.075, 0.05, -0.55, true], sniper_mrad: [0.075, 0.05, -0.55] };
// the maker's own pattern: 灰沢造兵廠 (plain x_irons; _sp: its special models), 霧ヶ崎銃砲 _ka, 大隅猟銃 _os
const IRONS_OF = { dmr_mk20: '_sp', sniper_trg42: '_ka', sniper_t5000: '_ka', sniper_sav110: '_os' };
function irons(G, [y, zr, zf, comb], kind) {
  const set = modGLB({ model: 'x', mesh: 'x_irons' + (IRONS_OF[kind] || '') }, mats()) || modGLB({ model: 'x', mesh: 'x_irons' }, mats()); if (!set || !G.sight) return;
  G.sight.clear(); const dn = set.getObjectByName('rear_dn') && new THREE.Group(); if (dn) { dn.visible = false; G.group.add(dn); G.sightDn = dn; G.ironsDn = true; }
  for (const [n, z] of [['rear', zr], ['front', zf]]) { const o = set.getObjectByName(n); o.position.set(0, y, z); G.sight.add(o); const f = dn && set.getObjectByName(n + '_dn'); if (f) { f.position.set(0, y, z); dn.add(f); } }
  { const a = set.getObjectByName('sight_anchor')?.position; G.sightY = y + (a?.y ?? 0.036); G.sightZ = zr + (a?.z ?? 0.0066); } G.comb = !!comb;
}

function buildGun(kind, variant) {
  const glb = window.__gzProceduralGuns ? null : ((variant && seen(getWeaponGLB(variant, !!NEAR), variant)) || seen(getWeaponGLB(kind, !!NEAR), kind));   // flag: debug/compare the fallback
  if (glb) { const M0 = mats(), G = buildGunGLB(kind, glb), at = OLD_SCOPE[variant || kind]; G.variant = variant; if (variant === 'sniper_ssg08') G.group.traverse((o) => { if (o.material === M0.trit) o.material = M0.tritG; }); if (at && !G.sightDn) irons(G, at, variant || kind); if (NEAR && kind !== 'revolver') sightDots(G, glb, variant === 'sniper_ssg08' ? M0.tritG : M0.trit, kind === 'pistol', kind === 'pistol' && !variant ? 0.0019 : undefined); return G; }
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

// ---- reload choreography ---------------------------------------------------------------------------
// s.reload = 0..1 of the whole reload (tube shotguns: 0..1 per shell, s.reloadPhase set). Sound cues in
// player.js: mag_out 0.20, mag_in 0.62, reload_end 0.85 (empty / pistols) — the key frames line up with them.
// Moves the gun and the magazine; the hands follow on the same timeline (gun-hands.js).
/** Short spring "jolts" (mag seated, slide dropped, shell pushed in): position y / pitch / roll. */
/** The bolt of a rifle held by its ball, 0 shut … 1 back, over the share b of the work: hauled back in a tenth of a second, still for as long while the hand turns over on the ball, shoved home. */
const stroke = (b) => Math.min(1, Math.max(0, (b - 0.17) / 0.25) ** 1.35) * (1 - Math.min(1, Math.max(0, (b - 0.59) / 0.21) ** 1.5));
function jolt(vm, y, p, r = 0) { vm.jyv = (vm.jyv || 0) + y; vm.jpv = (vm.jpv || 0) + p; vm.jrv = (vm.jrv || 0) + r; }
// magazine offsets from its seat [m, x, y, z, tip, roll] (gun space): stripped out, carried to the belt, a fresh one brought up,
// nose in, rocked straight, slammed home. It is below the screen while old and new change places (0.375-0.39).
const MAG_BOX = [[0.12, 0, 0, 0, 0, 0], [0.15, 0, -0.008, 0.001, 0.02, 0], [0.215, -0.004, -0.095, 0.022, 0.16, 0.03], [0.30, -0.045, -0.165, 0.055, 0.42, 0.2], [0.375, -0.10, -0.36, 0.13, 0.85, 0.35],
  [0.39, -0.10, -0.36, 0.12, 0.70, 0.3], [0.455, -0.045, -0.165, 0.052, 0.42, 0.14], [0.54, -0.003, -0.078, 0.021, 0.22, 0.02], [0.585, 0, -0.030, 0.005, 0.03, 0], [0.604, 0, -0.027, 0.004, 0.02, 0], [0.62, 0, 0, 0, 0, 0]];
// a flush magazine in a long housing (金鵄): the hand is out of the picture for a moment only
const MAG_FLUSH = [[0.12, 0, 0, 0, 0, 0], [0.15, 0, -0.010, 0.001, 0.02, 0], [0.225, -0.004, -0.095, 0.022, 0.16, 0.03], [0.342, -0.045, -0.150, 0.050, 0.40, 0.2], [0.375, -0.10, -0.36, 0.13, 0.85, 0.35],
  [0.389, -0.10, -0.36, 0.12, 0.70, 0.3], [0.418, -0.045, -0.150, 0.048, 0.40, 0.14], [0.530, -0.003, -0.078, 0.021, 0.22, 0.02], [0.576, 0, -0.038, 0.006, 0.04, 0], [0.594, 0, -0.0335, 0.005, 0.03, 0], [0.603, 0, -0.026, 0.004, 0.02, 0], [0.612, 0, -0.012, 0.002, 0.01, 0], [0.619, 0, 0, 0, 0, 0]];
// magazine inside a long grip (kind 'pdw'): no rocking while any of it is still in the well (97 mm deep)
const MAG_GRIP = [[0.12, 0, 0, 0, 0, 0], [0.15, 0, -0.008, 0, 0, 0], [0.225, 0, -0.112, 0, 0, 0], [0.30, -0.045, -0.20, 0.045, 0.34, 0.18], [0.375, -0.10, -0.38, 0.13, 0.85, 0.35],
  [0.39, -0.10, -0.38, 0.12, 0.70, 0.3], [0.455, -0.030, -0.20, 0.030, 0.24, 0.10], [0.515, 0, -0.114, 0, 0, 0], [0.585, 0, -0.030, 0, 0, 0], [0.604, 0, -0.027, 0, 0, 0], [0.62, 0, 0, 0, 0, 0]];
// pistols: the empty one drops free, the new one slides up the (raked) grip
const MAG_PISTOL = [[0.38, -0.09, -0.34, 0.11, 0.55, 0.3], [0.45, -0.035, -0.165, 0.055, 0.30, 0.12], [0.535, -0.002, -0.098, 0.030, 0.05, 0.01], [0.585, 0, -0.034, 0.010, 0, 0], [0.604, 0, -0.031, 0.009, 0, 0], [0.62, 0, 0, 0, 0, 0]];
// top-mounted magazine (bullpup PDW smg_kb, GLB empty 'mag_top'): the rear pops up about its front hook, it is lifted off up and
// back; the fresh one comes in from above, hooks in at the front and is pressed down at the rear
const MAG_TOP = [[0.13, 0, 0, 0, 0, 0], [0.20, 0, 0.004, 0, -0.2, 0], [0.29, -0.05, 0.045, 0.02, -0.30, 0.15], [0.375, -0.24, -0.08, 0.10, -0.5, 0.5],
  [0.39, -0.24, -0.08, 0.10, -0.5, 0.5], [0.48, -0.06, 0.060, 0.03, -0.34, 0.12], [0.54, 0, 0.022, 0.010, -0.25, 0], [0.60, 0, 0, 0, -0.08, 0], [0.62, 0, 0, 0, 0, 0]];
const _mg = [];
const tubePose = (k, pos) => { pos.x -= k * 0.07; pos.y += k * 0.12; pos.z -= k * 0.02; };      // tube shotguns: belly turned to the left and up, so the hand feeding it shows
/** An empty magazine shows its follower, a full one its top rounds. fresh: the new one is already in the hand. */
function magFill(vm, fresh) {
  const G = vm.gun, on = fresh || !vm.item || (vm.item.loaded || 0) > 0, R = G.magRounds; if (R) R.visible = on; if (G.magFollower) G.magFollower.visible = !on;
  const L = R?.userData.rounds; if (!L || !on) return;
  const n = fresh || !vm.item ? L.length - 1 : Math.min(L.length - 1, vm.item.loaded | 0); if (R.userData.n === n) return; R.userData.n = n;
  R.geometry.setDrawRange(0, L[n]); for (const c of R.children) { const { slide, span } = c.userData; if (span) c.position.z = slide * (span[0] - Math.min(span[0], Math.max(span[1], n))); }
}
/** What a magazine shows inside: `mag_rounds` (userData.rounds[n] = how much of its geometry is n rounds, for a see-through one) and `mag_follower`. */
function findRounds(G, mag) {
  G.magFollower = mag?.getObjectByName('mag_follower'); G.magRounds = mag?.getObjectByName('mag_rounds'); if (G.magFollower) G.magFollower.visible = false;
  const R = G.magRounds; if (!R?.userData.rounds || !R.isMesh) return;
  const a = R.geometry, b = new THREE.BufferGeometry(); b.setIndex(a.index); for (const k in a.attributes) b.setAttribute(k, a.attributes[k]); b.boundingBox = a.boundingBox; b.boundingSphere = a.boundingSphere; R.geometry = b;      // same buffers, a draw range of its own
}
function reloadPose(vm, s, pos, rx, ry, rz) {
  const G = vm.gun, dt = s.dt, kind = vm.kind;
  // springs
  for (const [x, v, k, c] of [['jy', 'jyv', 420, 26], ['jp', 'jpv', 380, 22], ['jr', 'jrv', 300, 20]]) {
    vm[v] = (vm[v] || 0) + (-(vm[x] || 0) * k - (vm[v] || 0) * c) * dt; vm[x] = (vm[x] || 0) + vm[v] * dt;
  }
  pos.y += vm.jy; rx += vm.jp; rz += vm.jr;
  // using a med: the gun hangs from its sling while the hands work (med-hands.js)
  vm.medK = damp(vm.medK || 0, medOn(s.med) && s.reload < 0 ? 1 : 0, 9, dt);
  if (vm.medK > 0.001) { const k = vm.medK; rz += k * 0.55; rx -= k * 0.5; pos.y -= k * 0.34; pos.x += k * 0.05; pos.z += k * 0.05; }
  const pm = vm._rlPrev ?? -1, m = s.reload;
  vm._rlPrev = m; vm._rhRel = 0;
  const tube = s.reloadPhase != null;
  vm.tubeK = damp(vm.tubeK || 0, tube && m >= 0 ? 1 : 0, 10, dt);   // tube shotguns hold the loading pose between shells
  if (G.breech) breakPose(vm, vm.tubeK, dt);
  if (m < 0) {
    if (vm.tubeK > 0.001) { const k = vm.tubeK; tubePose(k, pos); rz -= k * 0.66; rx += k * 0.26; ry += k * 0.20; }
    G.mag.position.copy(vm.magBase); G.mag.rotation.set(vm.magRotX, 0, 0); G.mag.visible = true; magFill(vm); revolverRest(vm, dt);
    return [rx, ry, rz];
  }
  const cross = (a) => pm >= 0 && pm < a && m >= a;
  if (tube) {
    // shell by shell: gun rolled to show the loading port, hand dips to the belt, thumbs the shell in
    const k = vm.tubeK;
    tubePose(k, pos); rz -= k * 0.66; rx += k * 0.26; ry += k * 0.20;
    if (m < pm || (pm < 0 && m > 0)) jolt(vm, 0.05, 0.35, -0.25);   // shell went in (also the first frame)
    return [rx, ry, rz];
  }
  if (kind === 'revolver') return (G.rev ? revolverPose : gatePose)(vm, s, m, pos, rx, ry, rz, cross, jolt);      // revolver-motion.js: yoke, rod, speedloader / loading gate
  const pistol = PISTOLS.has(kind), empty = !!s.reloadEmpty || !!vm.hold?.lid, top = !!G.topMag;
  // body of the move: roll the magwell toward the eye, a touch closer and lower
  const ball = vm.hold?.ball && !top, hold = seg(m, 0, 0.14) - (ball ? empty ? seg(m, 0.655, 0.765) : 0.30 * seg(m, 0.640, 0.76) + 0.70 * seg(m, 0.715, 0.960) : seg(m, 0.86, 1));      // (金鵄, empty: rolled back early, the other side has to show when the bolt is worked)
  const look = seg(m, 0.4, 0.52) - seg(m, 0.64, 0.74);   // glance into the magwell for the insert
  // roll clockwise (top to the right) so the magwell turns toward the left hand and the camera, lifted into view
  if (top) { pos.x -= 0.04 * hold; pos.y += 0.01 * hold; pos.z -= 0.08 * hold; rz += 0.3 * hold; rx += 0.18 * hold; ry += 0.08 * hold; }   // top-mounted: rolled the other way, pushed out so it doesn't fill the screen
  else if (pistol) { pos.x -= 0.085 * hold; pos.y += 0.135 * hold; pos.z -= 0.035 * hold; rz -= 0.42 * hold; rx += 0.24 * hold - 0.06 * look; ry += 0.14 * hold; }
  else { const g = kind === 'pdw' ? hold : 0;      // magazine inside the grip: held up higher and further out, or it would leave below the picture. Turned side on: the stock leaves the picture on the right, not across the middle of it
    pos.x -= 0.065 * hold + 0.02 * g; pos.y += 0.115 * hold + 0.09 * g; pos.z += 0.035 * hold - 0.06 * g; rz -= (ball ? 0.26 : 0.62) * hold; rx += (ball ? 0.36 : 0.3) * hold - 0.08 * look; ry += (ball ? 0.30 : 0.16) * hold + 0.45 * g; if (ball) pos.y += 0.012 * hold; }      // (ball: less roll, or the arm at the magazine comes in level from the side)
  // magazine
  const B = vm.magBase;
  if (pistol && m < 0.38) {                                                    // just drops free
    const t = clamp((m - 0.14) / 0.24, 0, 1);
    G.mag.position.set(B.x - 0.01 * t, B.y - 0.45 * t * t - 0.03 * t, B.z + 0.01 * t + 0.10 * t * t); G.mag.rotation.set(vm.magRotX + 0.25 * t, 0, 0); G.mag.visible = t < 0.7;
  } else {
    const P = sample(top ? MAG_TOP : pistol ? MAG_PISTOL : kind === 'pdw' ? MAG_GRIP : ball ? MAG_FLUSH : MAG_BOX, m, _mg);
    G.mag.position.set(B.x + P[0], B.y + P[1], B.z + P[2]); G.mag.rotation.set(vm.magRotX + P[3], 0, P[4]);
    G.mag.visible = m < 0.372 || m > 0.392;
  }
  magFill(vm, m > 0.38);
  if (top) {
    if (cross(0.15)) jolt(vm, 0.01, 0.06, 0.05);     // catch released
    if (cross(0.62)) jolt(vm, -0.035, -0.22, 0.1);   // pressed home: the gun dips under the palm
  } else if (ball) {      // five kilos: it sinks with the pull, hangs heavy on one arm while the other is away, is driven up by the new magazine and comes to rest late
    const tug = seg(m, 0.115, 0.165) - seg(m, 0.175, 0.265), away = seg(m, 0.20, 0.36) - seg(m, 0.40, 0.56), push = seg(m, 0.535, 0.600) - seg(m, 0.622, 0.70), sw = seg(m, 0.10, 0.2) - seg(m, 0.62, 0.72), a = m * 21;
    pos.y += -0.016 * tug - 0.020 * away + 0.012 * push + 0.0030 * sw * Math.sin(a * 0.9); pos.x += 0.0035 * sw * Math.sin(a * 0.55 + 0.7); pos.z += 0.010 * away;
    rx += -0.055 * tug - 0.075 * away + 0.045 * push + 0.012 * sw * Math.sin(a * 0.8 + 0.4); rz += 0.050 * tug + 0.085 * away - 0.035 * push + 0.014 * sw * Math.sin(a * 0.62); ry += 0.030 * away;
    { const meet = seg(m, 0.385, 0.53) - seg(m, 0.55, 0.61), drop = seg(m, 0.25, 0.375) - seg(m, 0.385, 0.50); pos.y += 0.008 * meet - 0.010 * drop; rx += 0.045 * meet - 0.030 * drop; rz -= 0.060 * meet - 0.030 * drop; ry += 0.035 * meet; }      // it never hangs still: the muzzle goes on sinking while one arm holds it, then the well is turned to meet the magazine
    if (cross(0.15)) jolt(vm, 0.10, 0.45, -0.30);      // it lets go: the gun springs up
    if (cross(0.619)) { vm._seatT = 0; jolt(vm, 0.54, 1.75, -1.10); } if (m < 0.55 || m > 0.80) vm._seatT = 9; else vm._seatT = (vm._seatT ?? 9) + s.dt;      // seated: a knock from below that throws the gun up within a twentieth of a second and is gone after a fifth
    { const q = vm._seatT, e = q < 0.050 ? Math.sin(q / 0.050 * 1.5708) : q < 0.30 ? Math.exp(-(q - 0.050) / 0.050) * Math.cos((q - 0.050) * 22) : 0; pos.y += 0.030 * e; rx += 0.074 * e; rz -= 0.048 * e; pos.z += 0.006 * e; }
    { const bk = seg(m, 0.625, 0.70) - (empty ? seg(m, 0.735, 0.84) : seg(m, 0.80, 0.97)); pos.z += (empty ? 0.016 : 0.042) * bk; pos.x += 0.010 * bk; pos.y -= 0.006 * bk; }      // drawn in to the shoulder while the hand goes forward: they meet half way, and the arm never has to stretch
    if (!empty && cross(0.945)) jolt(vm, -0.09, -0.38, 0.30);      // it sinks a little past the hip and comes up into it
    if (cross(0.635)) jolt(vm, -0.27, -1.02, 0.80);      // and falls back into the hand that has gone forward
  } else {
    if (cross(0.15)) jolt(vm, -0.06, -0.22, 0.14);  // mag release: it comes away with a tug
    if (cross(0.60)) jolt(vm, 0.20, 0.55, -0.30);      // seated: the heel of the hand drives it home and the whole gun jumps
    if (cross(0.655)) jolt(vm, 0.05, 0.20, 0.10);
  }
  if (empty && !ball) {                                       // work the action: pulled to the stop at 0.83, released at 0.85 (charge_pull / charge_release in player.js)
    const ch = seg(m, 0.67, 0.76) * (1 - seg(m, 0.9, 0.98)), tug = vm.hold?.tap ? 0 : seg(m, 0.775, 0.83) * (1 - seg(m, 0.85, 0.862));
    if (pistol) { pos.x += 0.012 * ch; pos.y -= 0.050 * ch; pos.z += 0.004 * ch + 0.012 * tug; rz += 0.80 * ch; rx -= 0.06 * ch - 0.06 * tug; ry += 0.70 * ch; }      // drawn in to the chest, top of the slide turned toward the other hand
    else if (top) { pos.z -= 0.02 * ch - 0.012 * tug; rz += 0.2 * ch; rx += 0.05 * ch + 0.04 * tug; ry += 0.05 * ch; }
    else { pos.x += 0.010 * ch; pos.y -= 0.020 * ch; pos.z -= 0.010 * ch - 0.014 * tug; rz += 0.20 * ch; rx += 0.02 * ch + 0.05 * tug; ry += 0.10 * ch; }      // butt under the arm; the yank tips the muzzle up a touch
    if (cross(0.85)) jolt(vm, pistol ? 0.035 : 0.036, pistol ? 0.45 : 0.32, pistol ? 0.05 : -0.34);   // slide drops / bolt slams home
    if (G.slide && pistol) vm.slideHold = 0.035 * (1 - clamp((m - 0.85) / 0.018, 0, 1));      // home in two or three pictures
  } else vm.slideHold = 0;
  vm._rhRel = seg(m, 0.08, 0.14) - seg(m, 0.14, 0.24);   // right thumb nudges the mag release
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
const MUZZLE_GLB = new Set(['comp', 'brake', 'hider']);
const TAC_AT = { pistol: [0, 0.006, -0.1], smg: [-0.03, 0.045, -0.2], rifle: [-0.034, 0.045, -0.36], shotgun: [0, 0.015, -0.47], dmr: [-0.033, 0.045, -0.44],
  revolver: [0, 0.026, -0.17], pdw: [-0.027, 0.045, -0.2], battle: [-0.035, 0.04, -0.4], sniper: [-0.032, 0.02, -0.42], lmg: [-0.037, 0.04, -0.3], autoshot: [-0.033, 0.03, -0.32] };

const _suppMats = new Map();
/** Tinted metal for suppressor variants (cached; built at weapon-mount time, not per frame). */
function suppMat(col, base) {
  let m = _suppMats.get(col);
  if (!m) { m = base.clone(); m.color.set(col); _suppMats.set(col, m); }
  return m;
}

// barrel mods (mods.js slot 'barrel'): length factor of the exposed barrel
const OWN_BARREL = { sniper_ssg08: -0.386 };      // these come in every length with their own finish: black, with the gun's ring behind the brake. Where the tube comes out of the receiver (nothing is modelled behind it, so that end must stay put)
const BARREL_F = { barrel_short: 0.8, barrel_long: 1.3, barrel_match: 1.1 };

/** Radius of the tube at its front end, around the bore (x, y of the muzzle point p). */
function boreRadius(part, g, p) {
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), m = new THREE.Matrix4(), v = new THREE.Vector3(), A = [];
  part.traverse((o) => { if (!o.isMesh) return; m.multiplyMatrices(inv, o.matrixWorld); const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(m); const r = Math.hypot(v.x - p.x, v.y - p.y); if (r < 0.022) A.push([v.z, r]); } });
  if (!A.length) return 0; const z0 = A.reduce((a, q) => Math.min(a, q[0]), 9), R = A.filter((q) => q[0] < z0 + 0.03).map((q) => q[1]); return R.reduce((a, q) => Math.max(a, q), 0);
}

/** Where the rest of the gun (handguard, gas tube, sights) ends around the bore: the lowest z of what is visible within 45 mm of it. */
function bodyFront(g, p) {
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), m = new THREE.Matrix4(), v = new THREE.Vector3(); let z = 9;
  g.traverseVisible((o) => { if (!o.isMesh || o.isSkinnedMesh || /^arm-/.test(o.name) || o.material?.transparent) return; m.multiplyMatrices(inv, o.matrixWorld); const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(m); if (v.z < z && Math.hypot(v.x - p.x, v.y - p.y) < 0.045) z = v.z; } });
  return z;
}

const SLID = new WeakMap();      // geometry of a sight → its copies with the front half moved back (by distance)
/** A front sight that stands on the barrel comes back with a shorter barrel. front: end of the handguard, dz: how much shorter. */
function slideSight(G, front, dz) {
  if (dz < 0.001) return; const g = G.group; g.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const part of [G.sight, G.sightDn]) part?.traverse((o) => {
    if (!o.isMesh) return; m.multiplyMatrices(inv, o.matrixWorld); const src = o.geometry, key = Math.round(dz * 1e4), had = SLID.get(src) || {}; SLID.set(src, had);
    if (!had[key]) { const q = src.attributes.position, back = m.clone().invert(); let geo = null; for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(m); if (v.z > front - 0.005) continue; geo ||= src.clone(); v.z += dz; v.applyMatrix4(back); geo.attributes.position.setXYZ(i, v.x, v.y, v.z); } if (geo) { geo.computeBoundingSphere(); geo.boundingBox = null; } had[key] = geo || src; }
    o.geometry = had[key];
  });
}

/** Barrel mod visuals: GLB guns scale their 'barrel' part about its root and move the muzzle device;
 *  procedural guns get a barrel extension. The muzzle anchor (and m0) follow the new tip. */
function mountBarrel(G, k, mods, M, m0) {
  const bar = mods.barrel && ITEMS[mods.barrel.id];
  const whole = G.barrel && ownFile(bar) ? modGLB(bar, M, G.skinId) : null, tip = whole?.getObjectByName('muzzle');
  if (tip) {      // 専用の銃身（mods/x_<銃>_barrel.glb）: 伸び縮みさせず、銃の銃身と制退器にそっくり入れ替わる。原点 = 銃身の付け根
    G.barrel.visible = false; if (G.mdev) G.mdev.visible = false;
    whole.position.copy(G.barrel.position); G.group.add(whole); G.barrelMod = whole; G.mdev = whole.getObjectByName('mdev') || null;
    G.muzzle.position.copy(G.barrel.position).add(tip.position); m0.copy(G.muzzle.position);
    return;
  }
  const f = bar && BARREL_F[bar.model];
  if (!f) return;                                   // no / unknown barrel model: leave the gun as built
  const p = G.muzzle.position, g = G.group;
  const match = bar.model === 'barrel_match';
  const own = G.barrel && G.mdev && OWN_BARREL[G.variant], glb = own ? null : modGLB(bar, M, G.skinId);                       // mods/barrel_*.glb: node 'barrel' (origin = mount, extends -Z) + 'muzzle' empty
  const bn = glb?.getObjectByName('barrel'), mz = glb?.getObjectByName('muzzle');
  const nat = bn ? Math.abs(mz?.position.z || 0.3) : 0;   // native length of the mod barrel
  G.barrelMod = null;
  if (G.barrel) {
    const root = G.barrel.position.z;
    const dz = (p.z - root) * (f - 1);              // p.z < root: negative dz = longer
    if (glb && nat > 0) {                            // replace the built-in barrel + muzzle device with the mod barrel
      const L0 = Math.abs(p.z - root); let L = L0 * f;
      // run the mod barrel over the built-in barrel's full length (its mesh reaches back into the handguard /
      // receiver past the pivot) so nothing vanishes behind the handguard and its vents don't turn see-through;
      // match the built-in barrel's thickness (mod GLB radius ≈ 0.0135) so thin / thick guns keep their look
      g.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(G.barrel).applyMatrix4(new THREE.Matrix4().copy(g.matrixWorld).invert());
      const rear = Math.max(root + 0.02, Math.min(bb.max.z, root + 0.5));
      const r0 = boreRadius(G.barrel, g, p) || Math.min(bb.max.y - bb.min.y, bb.max.x - bb.min.x) / 2;      // the tube itself: the box of the part also holds the gas block and the front sight
      const rs = r0 > 0.003 ? THREE.MathUtils.clamp(r0 / 0.0135 * (match ? 1.08 : 1), 0.5, 1.4) : 1;
      G.barrel.visible = false; if (G.mdev) G.mdev.visible = false;
if (f < 1) {      // a short barrel still comes out of the handguard, or what is screwed on it sits inside
        const S = [G.sight, G.sightDn].filter(Boolean), on = S.map((o) => o.visible); for (const o of S) o.visible = false;
        const front = bodyFront(g, p); S.forEach((o, i) => { o.visible = on[i]; });
        L = Math.min(L0, Math.max(L, root - front + 0.062)); slideSight(G, Math.min(front, root), L0 - L);
      }
      glb.position.set(p.x, p.y, rear);      // on the bore, where the round leaves and a muzzle device sits
      const T = L + rear - root, md = glb.getObjectByName('mdev'), tl = md ? Math.abs(md.position.z) : nat, sz = md ? Math.max(T * 0.5, T - rs * (nat - tl)) / tl : T / nat;
      glb.scale.set(rs, rs, sz); if (md) md.scale.z = (T - sz * tl) / (nat - tl) / sz;      // the tube is stretched to the length, its muzzle device keeps its proportions
      g.add(glb);
      if (md) G.mdev = md;                             // a muzzle attachment takes its place, as it does with the gun's own
      p.z = root - L;
      G.barrelMod = glb;
      m0.copy(p);
      return;
    }
    if (own) {
      const T = own - G.mdev.position.z, w = bar.model === 'barrel_long' ? 1.14 : match ? 1.05 : 1, sz = (T - dz) / T;
      G.barrel.scale.set(w, w, sz); G.barrel.position.z = own - (own - root) * sz;
    }      // up to its muzzle device, the heavy one thicker
    else G.barrel.scale.z = f;
    if (G.mdev) G.mdev.position.z += dz;
    p.z += dz;
    if (match && !own) {                                     // fluted match barrel: dark flutes around the exposed length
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
  }                                                  // a short barrel on a gun without a barrel part (it is inside the slide): the front stays, so the muzzle stays with it
  m0.copy(p);
}

/** Clone of an attachment GLB (items.js: mesh = a file of its own, else model + '_' + variant) with the item's skin applied; null → use the procedural mesh. */
const PARTS = new Set(PART_FILES), ownFile = (it) => !!it?.mesh && PARTS.has(it.mesh);
const magOf = (m, id) => (m?.meshFor?.[id] ? { ...m, mesh: m.meshFor[id] } : m);      // the same magazine in another length for some guns
const modName = (it) => (ownFile(it) ? it.mesh : it?.model ? it.model + (it.variant ? '_' + it.variant : '') : '');
function modGLB(it, M, skin) {
  const name = modName(it), src = name && seen(getModGLB(name, !!NEAR), 'mod:' + name);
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
// and a thick polymer drum hanging under it, its flat faces to the front and the rear: the rounds lie
// along the barrel and wind round an axis parallel to it. With its own file (mods/drum*.glb, origin = top round) that is used. The tower follows
// the footprint / forward cant of the stock magazine's top, so it fits every rifle's well.
// Returns the drum centre in the magazine group's space (null = no stick magazine to measure: keep the old disc).
/** A longer foot (mods/mag9p.glb: origin = its upper face) under the magazine a pistol already has; false = nothing to measure. */
function magFoot(G, foot) {
  if (!foot || !G.mag.children.length) return false;
  G.mag.updateWorldMatrix(true, true);
  const inv = G.mag.matrixWorld.clone().invert(), v = new THREE.Vector3(), m = new THREE.Matrix4(), pts = [];
  G.mag.traverse((o) => { const a = o.isMesh && o.geometry?.attributes?.position; if (!a) return; m.copy(inv).multiply(o.matrixWorld); for (let i = 0; i < a.count; i++) pts.push(v.fromBufferAttribute(a, i).applyMatrix4(m).clone()); });
  // the longest straight stretch along the bottom of the side view is the foot plate; it may lean
  const h = []; for (const p of pts.sort((a, b) => a.z - b.z || a.y - b.y)) { while (h.length > 1 && (h.at(-1).z - h.at(-2).z) * (p.y - h.at(-2).y) - (h.at(-1).y - h.at(-2).y) * (p.z - h.at(-2).z) <= 1e-9) h.pop(); h.push(p); }
  let A = null, B = null, L = 0;
  for (let i = 0; i < h.length; i++) for (let j = h.length - 1; j > i; j--) {      // edges are rounded: 1 mm of bulge still counts as straight
    const dz = h[j].z - h[i].z, dy = h[j].y - h[i].y, l = Math.hypot(dz, dy); if (l <= L) break; if (Math.abs(dy) > 0.5 * dz) continue;
    let d = 0; for (let k = i + 1; k < j; k++) d = Math.max(d, Math.abs((h[k].z - h[i].z) * dy - (h[k].y - h[i].y) * dz) / l); if (d < 0.001) { L = l; A = h[i]; B = h[j]; }
  }
  if (!A || L < 0.015) return false;
  const nz = -(B.y - A.y) / L, ny = (B.z - A.z) / L; let x0 = Infinity, x1 = -Infinity; for (const p of pts) if ((p.z - A.z) * nz + (p.y - A.y) * ny < 0.006) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); }
  foot.rotation.x = -Math.atan2(B.y - A.y, B.z - A.z); foot.scale.set(Math.min(1.3, Math.max(0.9, (x1 - x0) / 0.025)), 1, Math.min(1.12, Math.max(0.88, (L + 0.003) / 0.050)));
  foot.position.set((x0 + x1) / 2, (A.y + B.y) / 2 + ny * 0.0055, (A.z + B.z) / 2 + nz * 0.0055); G.mag.add(foot); return true;
}
const DRUM_MAT = {};
const RAISE = { autoshot_aa12: 0.014, smg: 0.010, smg_sd: 0.010, pdw: 0.010 };      // [m] optics on these stand on a riser: their iron sights do not fold (the MP5's drum, the Uzi's ears) and would stand in the window or in front of the box
const WELL_LEAN = { smg_vector: -0.30, smg: 0.10, smg_sd: 0.10, smg_mpx: 0.14 };      // magazine wells that lean (foot of the magazine to the rear: negative); all others are square to the bore
function drumMag(G, file = null, kind = '') {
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
  if (file) {
    const cx = (a.x0 + a.x1) / 2, m = slab(top - 0.02, top - 0.034) || a, cant = WELL_LEAN[kind] || 0, za = (m.z0 + m.z1) / 2 - Math.tan(cant) * 0.027;
    file.position.set(cx, top, za); file.rotation.x = cant; G.mag.add(file); findRounds(G, file);
    const n = file.getObjectByName('drum'); return (n ? n.position.clone() : new THREE.Vector3(0, -0.13, 0)).applyEuler(file.rotation).add(file.position);
  }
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
  // drum: flat faces front / rear (modelled along X, turned), the tower runs into its upper rim
  const R = 0.054, T = 0.068;
  const dc = new THREE.Vector3(cx, bot.y - R * 0.78, bot.z + 0.004);
  const dr = new THREE.Group(); dr.position.copy(dc); dr.rotation.y = Math.PI / 2; grp.add(dr);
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
  box(dr, 0.004, 0.006, 0.03, D.metal, -(T / 2 + 0.008), 0, 0);                     // winding key on the rear face
  G.mag.add(grp);
  return dc;
}

function mountModMeshes(G, k, item) {
  const mods = item?.mods || {};
  const M = mats(), g = G.group;
  const up = mods.sight && !G.riserAt && G.railY ? RAISE[ITEMS[item.id]?.glb || k] : 0; if (up) { G.riserAt = new THREE.Vector3(0, G.railY, G.railZ); G.railY += up; }      // its tall fixed front post would stand in the window of a low sight: on the riser (14 mm) one looks over it
  // GLB anchors (rail / grip_anchor / tac_anchor empties) override the per-kind tables
  const rail = G.railY ?? { pistol: 0.075, smg: 0.088, rifle: 0.094, shotgun: 0.078, dmr: 0.084, revolver: 0.08, pdw: 0.087, battle: 0.094, sniper: 0.075, lmg: 0.12, autoshot: 0.09 }[k] ?? 0.09;
  const sz = (mods.sight?.id === 'md_mrad_optic' || (mods.sight?.id === 'md_8x' && k === 'sniper' && G.railZ != null) ? -0.065 : 0) + (G.railZ ?? { pistol: -0.06, smg: -0.08, rifle: -0.06, shotgun: -0.02, dmr: -0.08, pdw: -0.06, battle: -0.08, sniper: -0.06, lmg: -0.02, autoshot: -0.07 }[k] ?? -0.06);      // the long scopes sit further out, clear of the corner of the screen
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
  // weapon-specific parts: a file of their own (mod.mesh, mods/x_<gun>_<slot>.glb) or modelled into the gun GLB (mod.glbPart = 'x_supp' / 'x_stock' / 'x_mag' / 'x_tac'): origin = mount point
  const own = (it) => {
    if (ownFile(it)) return modGLB(it, M, item?.skin);
    const n = it?.glbPart && G.src?.getObjectByName(it.glbPart);
    if (!n) return null;
    const c = cloneGLBNode(n, M); c.position.set(0, 0, 0);
    if (item?.skin) applySkin(c, item.skin);
    return c;
  };
  const sight = mods.sight && ITEMS[mods.sight.id]; for (const [c, k, cover] of G.covers || []) c.visible = cover !== !!mods[k]; if (sight && G.sightDn) G.sightDn.visible = true;
  if (sight) g.traverse((o) => { if (o.name === 'sight_dot') o.visible = false; });      // the luminous points belong to the iron sights: under an optic they would be a second dot in its window
  const rise = sight && G.riserAt && modGLB({ model: 'riser' }, M, item?.skin); if (rise) { rise.position.copy(G.riserAt); g.add(rise); }
  if (sight && (sight.model === 'prism' || sight.model === 'prism_slim')) {
    if (G.sight) G.sight.visible = false;
    const s = new THREE.Group(); s.position.set(0, rail, sz); g.add(s);
    const baked = modGLB(sight, M, item?.skin); if (baked) s.add(baked); else buildSightModel(s, sight, mods.sight.id);                          // sight-models.js: housing below / around the 0.054 eye line
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 6, 4), M.dot); dot.position.set(0, 0.054, -0.02); if (!baked) s.add(dot);
    G.sightY = rail + 0.054;
    anchors.sight.set(0, G.sightY, sz);
  } else if (sight) {
    if (G.sight) G.sight.visible = false;
    const s = new THREE.Group(); s.position.set(0, rail, sz); g.add(s);
    const baked = modGLB(sight, M, item?.skin); if (baked) s.add(baked); else      // mods/<model>.glb: brings its own reticle
    buildSightModel(s, sight, mods.sight.id);                          // sight-models.js: detailed housings (eye lines unchanged)
    if (sight.model === 'reddot' || sight.model === 'holo' || sight.model === 'opendot') {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 6, 4), M.dot); dot.position.set(0, 0.032, -0.02); if (!baked) s.add(dot);
      G.sightY = rail + 0.032;
    } else {
      G.sightY = rail + 0.045;
    }
    anchors.sight.set(0, G.sightY, sz);
  }
  mountBarrel(G, k, mods, M, m0); anchors.muzzle.copy(m0);
  anchors.barrel = G.barrelMod ? new THREE.Vector3(m0.x, m0.y, (Math.min(G.barrelMod.position.z, G.barrel ? G.barrel.position.z : G.barrelMod.position.z) + m0.z) / 2) : G.barrel ? new THREE.Vector3(m0.x, m0.y, (G.barrel.position.z + (G.mdev ? G.mdev.position.z : m0.z)) / 2) : m0.clone().add(new THREE.Vector3(0, 0, 0.08));
  const muz = mods.muzzle && ITEMS[mods.muzzle.id];
  if (muz && (ownFile(muz) || !(muz.model === 'supp' && G.src?.getObjectByName('supp_built')))) {      // MP5SD: the suppressor is part of the barrel (its own sleeve 衣擦れ goes over it)
    const p = G.muzzle.position;
    const xs = own(muz);
    if (xs) {                                        // integral suppressor: slides over the muzzle device, muzzle moves to its cap
      xs.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(xs);
      xs.position.copy(p); g.add(xs);
      p.z += isFinite(bb.min.z) ? bb.min.z : -0.15;
    } else if (muz.model === 'supp') {
      const mm = (pistol && muz.suppMMp) || muz.suppMM;   // real outside [length, diameter] in mm (real-attachments.js)
      const len = mm ? mm[0] / 1000 : (pistol ? 0.13 : k === 'sniper' ? 0.22 : 0.17) * (muz.suppLen || 1);   // suppLen / suppR / suppFins / suppCol: suppressor variants (attach-extra.js)
      const sr = mm ? mm[1] / 2000 : (pistol ? 0.017 : k === 'sniper' ? 0.025 : 0.021) * (muz.suppR || 1);
      const can = modGLB(muz, M, item?.skin); if (can) { fitSuppressor(can, G, p, len, sr, muz, pistol); can.position.copy(p); g.add(can); } else {      // attach-look.js
      const sm = muz.suppCol ? suppMat(muz.suppCol, M.metal2) : M.metal2;
      cyl(g, sr, len, sm, p.x, p.y, p.z - len / 2 + 0.01, 'z', 14);
      for (let i = 0; i < (muz.suppFins || 0); i++) cyl(g, sr * 1.06, 0.006, M.metal, p.x, p.y, p.z + 0.01 - len * (i + 1) / ((muz.suppFins || 0) + 1), 'z', 14);   // baffle-stack rings
      if (muz.suppFins) cyl(g, sr * 0.55, 0.004, M.polymer, p.x, p.y, p.z + 0.01 - len - 0.001, 'z', 10); }   // muzzle cap
      p.z -= len;
    } else if (MUZZLE_GLB.has(muz.model) && modGLB(muz, M, item?.skin)) {      // comp / brake / hider: origin = back face, takes the place of the gun's own muzzle device
      const c = modGLB(muz, M, item?.skin); let z = p.z + 0.01;
      if (G.mdev?.visible) { g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(G.mdev).applyMatrix4(g.matrixWorld.clone().invert()); if (isFinite(b.max.z)) z = b.max.z; G.mdev.visible = false; }
      c.position.set(p.x, p.y, z); g.add(c); p.z = z + c.getObjectByName('muzzle').position.z;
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
      const hn = gg.getObjectByName('hand'); if (hn) { G.gripHand = gg.position.clone().add(hn.position); G.gripModel = modName(grip); }   // where the left hand grips (gun-hands.js), action closed
      if (G.pump) { gg.position.sub(G.pump.position); G.pump.add(gg); }      // screwed to the fore-end: slides with it
    } else foregripMesh(g, grip, M, gz);
    anchors.grip.set(0, -0.03, gz);
  }
  // pistol grip: GLB guns hide their own grip part and mount the new one at its pivot
  const pg = mods.pgrip && ITEMS[mods.pgrip.id];
  const pgTop = G.pgrip ? G.pgrip.position.clone() : new THREE.Vector3(0, PGRIP_AT[k]?.[0] ?? 0.01, PGRIP_AT[k]?.[1] ?? 0.035);
  G.pgTop = pgTop;
  anchors.pgrip = pgTop.clone().add(new THREE.Vector3(0, -0.05, 0.015));
  if (pg && (G.pgrip || !G.glb)) {                   // GLB guns with the grip moulded into the frame (pistol/revolver/pdw) keep it
    if (G.pgrip) G.pgrip.visible = false;
    const pn = modGLB(pg, M, item?.skin);            // mods/pg_*.glb: origin = grip top, rake baked in
    if (pn) { pn.position.copy(pgTop); g.add(pn); G.pgModel = modName(pg); } else pgripMesh(g, pg, M, pgTop);
  }
  const mag = magOf(mods.mag && ITEMS[mods.mag.id], item?.id);
  const drum = mag?.model === 'drum', boxed = mag?.fit && ownFile(mag) ? modGLB(mag, M, item?.skin) : null, xmag = mag && !drum && !mag.fit && own(mag);
  G.magMod = mag || null;
  if (xmag) { for (const c of [...G.mag.children]) G.mag.remove(c); G.mag.add(xmag); findRounds(G, xmag); }   // dedicated magazine replaces the stock one in the moving group
  else if (mag) {
    if (drum || boxed) { const c = drumMag(G, boxed || modGLB(mag, M, item?.skin), ITEMS[item?.id]?.glb || k); if (c) anchors.mag.copy(G.mag.position).add(c); else { cyl(G.mag, 0.052, 0.066, M.metal2, 0, -0.13, 0, 'z', 18); anchors.mag.y -= 0.07; } }
    else if (mag.model === 'tube') {      // screwed to the end of the magazine tube; a gun without one, or whose tube already reaches the muzzle, shows nothing
      const te = G.src?.getObjectByName('tube_end'), mz = G.src?.getObjectByName('muzzle'), tf = PARTS.has('tube') ? te && mz && te.position.z - mz.position.z > 0.12 && modGLB(mag, M, item?.skin) : null;
      if (tf) { tf.position.copy(te.position); g.add(tf); anchors.mag.copy(te.position); }
      else if (!PARTS.has('tube')) { cyl(g, 0.012, 0.14, M.metal2, 0, 0.03, -0.64); anchors.mag.set(0, 0.03, -0.64); }
    }
    else if (mag.model === 'mag9p' && magFoot(G, modGLB(mag, M, item?.skin))) anchors.mag.y -= 0.03;
    else { const f = mag.magAdd >= 20 || pistol ? 1.45 : 1.25; for (const c of G.mag.children) { c.scale.y *= f; c.position.y *= f; } anchors.mag.y -= 0.03; }
  }
  const stock = mods.stock && ITEMS[mods.stock.id];
  const xstock = stock && G.stockAt && own(stock);
  if (xstock) {
    G.stock.visible = false;
    xstock.position.copy(G.stockAt); g.add(xstock);
  } else if (stock) {
    G.stock.visible = false;
    let [y, z0] = G.stockAt?.y > 0.01 ? [G.stockAt.y, G.stockAt.z] : STOCK_AT[k] || [0.04, 0.07];   // the remade guns carry the axis of their buffer tube as the pivot of the stock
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
    const xt = own(tac) || (x <= 0 && modGLB(tac, M, item?.skin));      // mods/<model>.glb is made for the left rail
    if (xt) { s.add(xt); if (x === 0) xt.rotation.z = Math.PI / 2; }      // made for the left rail; under a pistol it is turned to hang from the dust cover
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
    // where light and laser leave the part (tactical.js); the lens of the light is dark until it is switched on
    s.updateMatrixWorld(true); G.lamps = []; G.lampM = [M.lampOff, M.lamp]; G.lampOn = false; const inv = g.matrixWorld.clone().invert();
    s.traverse((o) => { if (!o.isMesh || (o.material !== M.lamp && o.material !== M.laser)) return; const b = new THREE.Box3().setFromObject(o).applyMatrix4(inv), c = b.getCenter(new THREE.Vector3()); c.z = b.min.z;
      if (o.material === M.lamp) { G.lamps.push(o); G.lampAt = c; } else G.laserAt = c; });
    for (const o of G.lamps) o.material = M.lampOff;
  }
  return anchors;
}

/** Standalone weapon model with its attachments. near: full-size models (the gunsmith screen); `wait` then names the ones still on their way. */
export function buildWeaponModel(item, near = false) {
  if (near) { const [m, wait] = closeUp(() => buildWeaponModel(item)); m.wait = wait; return m; }
  const d = ITEMS[item.id];
  MELEE_GLOW = meleeGlowFor(item); MELEE_VAR = d.motion || null;
  const G = buildGun(d.model, d.glb);
  MELEE_GLOW = true; MELEE_VAR = null;   // d.glb: optional per-item model variant (e.g. AA-12 on the autoshot kind)
  applySkin(G.group, item.skin);
  const anchors = mountModMeshes(G, d.model, item);
  G.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
  return { group: G.group, anchors };
}

// the gun a part is measured on when it is shown by itself: its own one, else a common one it fits
const HOST = new Map(), HOSTS = ['w_kr556', 'w_g17', 'w_vk5', 'w_mr762', 'w_lr84', 'w_s12', 'w_br762'];
const hostOf = (id) => { let h = HOST.get(id); if (!h) HOST.set(id, h = (ITEMS[id].only || HOSTS).find((w) => modFits(w, id)) || HOSTS[0]); return h; };
/** One attachment by itself (icons, the ground), put on an empty gun by the code that puts it on a real one. */
export function buildPartModel(id) {
  const d = ITEMS[id]; if (d?.type !== 'mod') return null;
  const M = mats(), host = hostOf(id), h = ITEMS[host], src = getWeaponGLB(h.glb) || getWeaponGLB(h.model), g = new THREE.Group();
  if (d.slot === 'barrel') { const b = modGLB(d, M); if (b) { g.add(b); return { group: g }; } }
  const G = { group: g, muzzle: new THREE.Object3D(), mag: new THREE.Group(), stock: new THREE.Group(), pump: null, sightY: 0, sightZ: 0, glb: true, src, stockAt: new THREE.Vector3(0, 0.05, 0), tacAt: new THREE.Vector3(-0.03, 0, 0) };
  if (d.slot === 'pgrip') G.pgrip = new THREE.Object3D();
  if (d.slot === 'mag') { const m = d.model !== 'tube' && src?.getObjectByName('mag'); if (m) { const c = cloneGLBNode(m, M); c.position.set(0, 0, 0); G.mag.add(c); } g.add(G.mag); }
  mountModMeshes(G, h.model, { id: host, mods: { [d.slot]: { id } } });
  return { group: g };
}

/** Free the geometry a discarded gun / hand model built for itself (sights, box parts…). GLB geometry is shared and stays. */
export function disposeModel(root) { root?.traverse((o) => { if (o.isMesh && !sharedGeometry.has(o.geometry)) o.geometry.dispose(); }); }

const _hold = new THREE.Vector3();
export class ViewModel {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.kind = null;
    this.ads = 0; this.sprint = 0;
    this.swayX = 0; this.swayY = 0;
    this.kickZ = 0; this.recoil = new Recoil(); this.camB = new THREE.Vector3(); this.flashT = 0; this.flashI = 0;
    this.trigK = 0;
    this.bob = 0;
    this.drop = 1; // weapon switch
    armMaterials(); meleeMats('bowie'); meleeMats('machete');   // start loading the glove, sleeve and handle textures now
    this.cam = new THREE.Vector3();   // small camera turn (pitch, yaw, roll) of melee swings: added to the picture only, never to the aim (main.js)
    // baked models finished loading after this gun was built procedurally -> rebuild it once
    window.addEventListener(WEAPON_MODELS_EVENT, (e) => {
      if (this.wait?.some((n) => e.detail?.includes(n))) this.wait = this.wait.filter((n) => !e.detail.includes(n)), this.sharp = !this.wait.length;      // the full models are here: changed over in update()
      if (this.gun && this.mdef && (!this.armR || (!this.gun.glb && (getWeaponGLB(this.kind) || getMeleeGLB(this.kind))))) this.setWeapon(this.item, this.mdef);
    });
    // muzzle flash
    this.flame = new GunFlame(); this.flash = this.flame.group;   // src/fx/gunflame.js
    this.light = new THREE.PointLight('#ffb060', 0, 0.36, 2);      // burning powder AHEAD of the muzzle: it touches the front of the gun and never reaches the grip
    scene.add(this.light);
    this.glowL = new THREE.PointLight('#ff6a1a', 0, 0.45, 2);   // melee blade glow (follows gun.glowLight)
    scene.add(this.glowL);
    // lights for view scene
    this.lit = new HandLight(scene, this.root);   // sun / sky / lamp measured around the player (hand-light.js)
  }

  /** The two arms, handed from weapon to weapon (two pairs: a blade being put away keeps its own for a moment). */
  _takeArms() {
    if (!armReady()) { this.armR = this.armL = null; return; }
    this.pairI = ((this.pairI ?? -1) + 1) % 2;
    [this.armR, this.armL] = this.pair(this.pairI);
  }
  pair(i) { return (this.pairs ||= [])[i] || (this.pairs[i] = [new Arm('r'), new Arm('l')]); }

  _dropGhost() { if (this.ghost) { this.root.remove(this.ghost.holder); disposeModel(this.ghost.holder); this.ghost = null; } }

  setWeapon(item, def) {
    this.flash.removeFromParent();   // kept: moves on to the next gun
    this._dropGhost();
    if (this.melee && this.gun && def && this.armR) this.ghost = this.melee.stow();   // put away while the next one is drawn
    else if (this.gun) { this.root.remove(this.holder); disposeModel(this.holder); }
    this.melee = null; this.hold = null;
    this.kind = def ? def.model : null; this._rlOff = null;
    this.mdef = def;
    this.item = item;
    if (!this.mfx) this.mfx = new MeleeViewFX(this.scene);
    if (!def) { this.gun = null; this.mfx.setWeapon(null); return; }
    this.holder = new THREE.Group();
    MELEE_GLOW = item ? meleeGlowFor(item) : true; MELEE_VAR = def.motion || null;   // boss blades: own model variant
    [, this.wait] = closeUp(() => {
      this.gun = buildGun(def.model, ITEMS[item?.id]?.glb);
      MELEE_GLOW = true; MELEE_VAR = null;
      applySkin(this.gun.group, item?.skin);
      this.holder.add(this.gun.group);
      this.gun.muzzle.add(this.flash);
      this.root.add(this.holder);
      this.applyMods(item);
    }); this.sharp = false;
    this._takeArms(); this.recoil.reset(); this.camB.copy(this.cam); this.flashT = 0;
    this.magBase = this.gun.mag.position.clone(); this.magRotX = this.gun.mag.rotation.x;
    this._rlPrev = -1; this.slideHold = 0; this.inspMag = 0;
    this.pumpBase = this.gun.pump ? this.gun.pump.position.clone() : null;
    this.drop = 1;
    const melee = MELEE.has(this.kind);
    if (melee) this.melee = new MeleeRig(this, def);
    else if (this.armR) dressGun(this);
    this.mfx.setWeapon(melee ? this.gun : null, !item || meleeGlowFor(item) ? meleeFxKey(def) : null);   // signature melee FX (melee-fx.js) — epic+ only, the others just cut the air; boss blades key by motion
  }

  /** The full models have landed while the light ones were in hand: change them over without drawing the gun again. */
  sharpen() { if (this.melee) { this.sharpenBlade(); return; } const k = { drop: this.drop, ads: this.ads, sprint: this.sprint, bob: this.bob, slideHold: this.slideHold }; this.setWeapon(this.item, this.mdef); Object.assign(this, k); }

  /** The same for a blade: only its surfaces are changed, whatever the hand is doing goes on. */
  sharpenBlade() {
    this.sharp = false; const G = this.gun, d = this.mdef; if (!G.baked) return; const [ok, wait] = closeUp(() => bakedBlade(d.motion || d.model, G.group, G)); this.wait = wait; if (!ok) return;
    for (const m of G.baked) applySkin({ userData: { melee: true }, traverse: (f) => f(m) }, this.item?.skin); this.melee.dressed(G.baked);
  }

  /** Add attachment meshes (sight / muzzle / grip / magazine) to the current gun model. */
  applyMods(item) { mountModMeshes(this.gun, this.kind, item); }

  /** The melee swing just struck something ('flesh' | 'armor' | 'wall'): the blade bites, the arm feels it. */
  meleeContact(what, heavy) { this.melee?.contact(what, heavy); }

  kick(strength = 1, noFlash = false) {
    if (this.melee) return;                             // blades answer through meleeContact()
    this.recoil.fire(this.kind, this.mdef?.recoil || 1, strength);
    this.trigK = 1;
    if (this.gun?.cyl) this.gun.cyl.rotation.z += Math.PI / 3;   // revolver: advance one chamber
    if (noFlash || MELEE.has(this.kind)) { this.flashI = noFlash ? 0.03 : 0; this.flashT = 0.03; return; }
    // fast-firing guns strobe: smaller, dimmer, shorter flashes (MP5 860 rpm ≈ 14 flashes a second)
    const rpm = this.mdef?.rpm || 600, mz = this.item?.mods?.muzzle?.id, f = (rpm >= 750 ? 0.55 : rpm >= 600 ? 0.75 : 1) * (mz === 'md_flash' ? 0.5 : mz === 'md_brake' || mz === 'md_comp' ? 1.2 : 1);   // 銃口の部品: フラッシュハイダーは小さく、ブレーキ・コンペは大きく
    const dark = 1 - Math.min(1, (this.root.parent?.environmentIntensity ?? 0.5) / 0.36);   // 暗い場所ほど手元が強く照らされる
    this.flame.fire(this.mdef?.cls, f);
    this.flashI = 0.20 * f * (1 + 0.5 * dark); this.flashT = 0.034;
  }

  muzzleWorld(cam) {
    // returns muzzle position in view space for casing direction (approx)
    return this.gun ? this.gun.muzzle.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
  }

  /** s: { dt, t, ads, sprint, move (0..1), mdx, mdy, reload(0..1|-1), reloadKind, pump(0..1|-1), switching(0..1), crouch, lean, grounded, inspect } */
  update(s) {
    if (this.ghost && !this.ghost.away(s)) this._dropGhost();
    if (this.sharp && !(s.reload >= 0) && this.flashT <= 0 && !(this.medK > 0.02) && !this.ghost) this.sharpen();
    if (!this.gun) return;
    const dt = s.dt;
    this.ads = damp(this.ads, s.ads, 14, dt); if (this.gun) aimTubes(this.gun, this.ads);      // gun-look.js: wider view through a tube sight
    this.sprint = damp(this.sprint, s.sprint, 8, dt);
    const ine = s.inertia || { k: 1, back: 8 };   // 重心安定性 (weapon-stats.js): low balance = bigger, slower-settling look lag
    this.swayX = damp(this.swayX, clamp(-s.mdx * 0.0006 * ine.k, -0.04 * ine.k, 0.04 * ine.k), ine.back, dt);
    this.swayY = damp(this.swayY, clamp(s.mdy * 0.0006 * ine.k, -0.04 * ine.k, 0.04 * ine.k), ine.back, dt);
    if (s.move > 0.05) this.bob += dt * (6 + this.sprint * 5) * Math.min(1, s.move);
    if (this.melee) {
      setLens(this.lens, null, dt); this.melee.update(s);
      this.mfx?.update(dt, s, this.melee.trail, this.melee.path);
      const gl = this.gun.glowLight;
      const dk = 1 - Math.min(1, (this.root.parent?.environmentIntensity ?? 0.5) / 0.36);      // a dark place: the muzzle light, idle with a blade in hand, stands in for the sky behind the arm so that its upper edge still reads
      this.light.color.set('#4a6cb4'); this.light.distance = 1.5; this.light.position.set(0.04, 0.32, -0.82); this.light.intensity = 2.1 * dk; this.glowL.intensity = gl ? gl.intensity : 0;
      if (gl) { this.glowL.distance = gl.reach; gl.getWorldPosition(this.glowL.position); this.glowL.color.copy(gl.color); }
      return;
    }
    const cb = this.camB, rc = this.recoil; cb.multiplyScalar(Math.exp(-14 * dt));
    const shake = prefs.fxShake, zoomK = 1 / (1 + (Math.max(1, this.mdef?.adsZoom || 1) - 1) * this.ads), sw = prefs.fxSway, free = 1 - this.ads;   // free: 覗くほど、照準の向きを変える動きを消す
    if (this.medK > 0.02 && this._med) { const c = medCam(this._med, this._mc ||= [0, 0, 0]), k = 1 - Math.exp(-14 * dt), w = this.medK; cb.x += c[0] * w * k; cb.y += c[1] * w * k; cb.z += c[2] * w * k; }
    rc.step(dt); this.kickZ = rc.k; this.cam.set(cb.x + rc.viewP * shake * free, cb.y, cb.z + rc.viewR * shake * zoomK);      // recoil: gun-recoil.js（覗いている間は画面の中心を動かさない）
    this.trigK = Math.max(0, this.trigK - dt / 0.09);
    const bobA = s.move * (1 - this.ads * 0.85) * (s.grounded ? 1 : 0.2);
    const bx = Math.sin(this.bob) * 0.012 * bobA * (1 + this.sprint);
    const stp = runStep(this.bob), by = (-Math.abs(Math.cos(this.bob)) * 0.01 * (1 - this.sprint) + (0.013 * stp.arc - 0.021 * stp.land) * this.sprint) * bobA;      // running: up through the stride, a short hard sink as the foot lands
    const breathe = Math.sin(s.t * 1.6) * 0.002 * (1 - this.ads * 0.7);

    const F = frameGun(this, s, PISTOLS.has(this.kind)), pos = _hold.copy(F.p); setLens(this.lens, F, dt);      // gun-frame.js: at the hip, aiming, at work
    pos.x += (bx + this.swayX * (1 - 0.85 * this.ads)) * sw; pos.y += (by + this.swayY * (1 - 0.85 * this.ads) + breathe * free) * sw;
    // 反動の銃の動き: 腰だめは跳ね上がりと左右、覗くほど後ろへの押し込みと傾きだけにする（レティクル・照門と照星が弾の向きからずれない）
    const rk = (1.12 - 0.12 * this.ads) * prefs.fxKick, [py, pz] = rc.R.pivot, rise = rc.rise * rk * free, kickYaw = rc.yaw * rk * free, kickRoll = rc.roll * rk;
    let rx = F.rx + rise, ry = F.ry + this.swayX * 1.5 * sw * free + kickYaw, rz = F.rz - this.swayX * 2 * sw * free + Math.sin(this.bob) * 0.02 * bobA * sw * free + kickRoll;
    pos.z += rc.back * rk * (1 + 0.2 * this.ads) - py * rise; pos.y += pz * rise; pos.x += pz * kickYaw;      // turned about the shoulder (long guns) or the wrist, not about the grip
    { const h = (this.gun.sightY || 0) * this.ads; pos.x += h * Math.sin(kickRoll); pos.y += h * (1 - Math.cos(kickRoll)); }      // 覗いている時の傾きは、照準線を軸にする
    // sprint pose
    const sp = this.sprint * (1 - this.ads);
    pos.x += sp * -0.02; pos.y += sp * (this.mdef?.slot === 'secondary' ? 0.02 : -0.005); pos.z += sp * -0.01;      // low ready across the body: both hands and the receiver stay in the picture
    rx += sp * -0.36; ry += sp * 0.78; rz += sp * 0.30;
    { const r = sp * Math.min(1, s.move) * (s.grounded ? 1 : 0.2); rz += Math.sin(this.bob + 0.35) * 0.066 * r; ry += Math.sin(this.bob + 0.1) * 0.045 * r; rx += (0.020 * stp.arc - 0.050 * stp.land) * r; pos.x += Math.sin(this.bob) * 0.006 * r; }      // a figure of eight, the gun rolling 3-5 degrees with the shoulders
    { const e = this.root.parent?.environmentIntensity ?? 0.5; if (MAT?.trit) { const k = clamp((0.20 - e) / 0.14, 0, 1); MAT.trit.emissiveIntensity = damp(MAT.trit.emissiveIntensity, 0.10 + 0.50 * k, 6, s.dt); MAT.tritG.emissiveIntensity = damp(MAT.tritG.emissiveIntensity, 0.22 + 0.55 * k, 6, s.dt); } }      // the luminous points of the sights: paint by day, a small green light where it is dark
    // reload pose (reloadPose below): staged mag swap / shell loading / revolver dump, with impact jolts
    const o0 = [pos.x, pos.y, pos.z, rx, ry, rz], R = reloadPose(this, s, pos, rx, ry, rz); rx = R[0]; ry = R[1]; rz = R[2];
    if (s.reloadPhase != null) this._rlOff = null;      // tube guns ease out by themselves (tubeK)
    else if (s.reload >= 0) this._rlOff = [pos.x - o0[0], pos.y - o0[1] - this.jy, pos.z - o0[2], rx - o0[3] - this.jp, ry - o0[4], rz - o0[5] - this.jr];
    else if (this._rlOff) {      // broken off half way: the gun swings back down instead of snapping
      const O = this._rlOff, f = Math.exp(-11 * s.dt); let big = 0; for (let i = 0; i < 6; i++) { O[i] *= f; big = Math.max(big, Math.abs(O[i])); }
      pos.x += O[0]; pos.y += O[1]; pos.z += O[2]; rx += O[3]; ry += O[4]; rz += O[5]; if (big < 0.001) this._rlOff = null;
    }
    if (this.gun.pump) {
      const pk = s.pump >= 0 ? Math.sin(Math.min(s.pump, 1) * Math.PI) : 0;
      this.gun.pump.position.z = this.pumpBase.z + pk * 0.09;      // the support hand rides on it
      rx += pk * 0.06;
    }
    if (this.gun.bolt) {
      // bolt action: lift the handle, pull it back, push it forward, lock it down
      const ball = this.hold?.ball, w = !ball ? 0 : s.pump >= 0 ? clamp(s.pump, 0, 1) : s.reload >= 0 && s.reloadEmpty ? (s.reload > 0.715 ? 0.13 + 0.87 * clamp((s.reload - 0.715) / 0.245, 0, 1) : 0) : 1;      // (hand on a ball: the first sixth of the time belongs to the recoil, then the hand goes over, takes hold, works the bolt and leaves)
      const b = ball ? clamp((w - 0.30) / 0.545, 0, 1) || (w > 0.5 ? 1 : 0) : s.pump >= 0 ? clamp(s.pump, 0, 1) : s.reload >= 0 && s.reloadEmpty && s.reloadPhase == null ? clamp((s.reload - 0.7) / 0.2, 0, 1) || 1 : 1;   // empty mag reload: work the bolt at the end
      const lift = ball ? _sm(clamp(b / 0.2, 0, 1)) * (1 - clamp((b - 0.81) / 0.19, 0, 1) ** 2.3) : b < 0.2 ? b / 0.2 : b < 0.8 ? 1 : 1 - (b - 0.8) / 0.2;
      const pull = ball ? stroke(b) : b < 0.2 ? 0 : b < 0.5 ? (b - 0.2) / 0.3 : b < 0.8 ? 1 - (b - 0.5) / 0.3 : 0;
      this.gun.bolt.rotation.z = lift * 1.2;
      this.gun.bolt.position.z = (this.gun.bolt.userData.z ?? 0.03) + pull * (this.gun.sightDn && !this.gun.ironsDn ? 0.105 : 0.07);      // the remade rifles have the travel of a long cartridge
      if (this.item && !ITEMS[this.item.id].modes?.includes('bolt')) { this.gun.bolt.rotation.z = Math.max(this.gun.bolt.rotation.z, 1.2 * clamp(rc.slide * 3, 0, 1)); this.gun.bolt.position.z += clamp((rc.slide - 0.33) / 0.67, 0, 1) * 0.09; }      // 氷雨: self-loading, the bolt runs back with every shot
      this._boltReach = _sm(clamp(b / 0.15, 0, 1)) * (1 - _sm(clamp((b - 0.82) / 0.16, 0, 1))); this._boltPull = pull;
      if (ball) {      // turned to the left, so the hand on the ball stays in the picture from the first touch to the last; the stroke jerks the gun back, the lock-up throws it forward
        const k = this._boltReach = _sm(clamp((w - 0.135) / 0.125, 0, 1)) * (1 - _sm(clamp((w - 0.898) / 0.102, 0, 1))), a = k * (1 - 0.45 * this.ads), pb = this._bPrev ?? 1; this._bPrev = b; this._boltW = w;
        // the gun answers a moment after the hand: the weight coming onto the ball dips the right side, then the action is laid over to the left and held out in front, low, so that ball, handle and port stay in the picture and the fist stays small;
        // the end of the stroke hauls five kilos back and the muzzle up, closing shoves them forward
        const bl = clamp((w - 0.030 - 0.30) / 0.545, 0, 1), pl = stroke(bl), tail = this._boltTail = w < 1 ? 0 : Math.min(1, (this._boltTail || 0) + s.dt), w2 = w + tail / 0.88, want = _sm(clamp((w - 0.13) / 0.22, 0, 1)) * (1 - _sm(clamp((w2 - 0.885) / 0.19, 0, 1))), oq = this._boltOut = w < 1 || this._boltOut > 0.001 ? Math.max(want, (this._boltOut || 0) - s.dt / 0.12) : 0, out = oq * (1 - this.ads), dn = clamp((w - 0.814) / 0.030, 0, 1), bk = clamp((w2 - 0.852) / 0.16, 0, 1), down = dn * dn * (3 - 2 * dn) * (bk > 0 ? Math.exp(-2.2 * bk) * Math.cos(bk * 3.7) * (1 - bk) : 1), late = this._downL = damp(this._downL || 0, down, 34, dt);      // down: the handle against its stop. The gun is thrown over to the right in one picture, swings back past the middle within a twelfth of a second and settles; the fore-end hand follows a picture or two behind (gun-hands.js)
        const touch = _sm(clamp((w - 0.22) / 0.07, 0, 1)) * (1 - _sm(clamp((w - 0.31) / 0.10, 0, 1))), up = Math.sin(Math.PI * clamp((w - 0.30) / 0.17, 0, 1)), stop = pl ** 3, shut = _sm(clamp((w - 0.645) / 0.12, 0, 1)) * (1 - _sm(clamp((w - 0.80) / 0.14, 0, 1)));
        rz += out * 0.21 + a * 0.048 * up - a * 0.060 * touch - 0.030 * a * shut - 0.175 * down * (1 - this.ads); ry += out * 0.10; rx += out * 0.045 + a * (0.034 * stop - 0.016 * shut) - 0.021 * down; pos.x -= out * 0.070; pos.y -= out * 0.012 + a * (0.006 * touch + 0.004 * stop) + 0.012 * down * (1 - 0.6 * this.ads); pos.x += 0.004 * down * (1 - this.ads); pos.z += -out * (0.132 + 0.034 * pl) + a * (0.021 * stop - 0.010 * shut);
        if (this.ads > 0.001) { const t = clamp((w - 0.80) / 0.20, 0, 1) - 1, o = this.ads * _sm(clamp((w - 0.16) / 0.20, 0, 1)) * -(2.1 * t * t * t + 1.1 * t * t), q = pl * pl * (3 - 2 * pl), up2 = _sm(clamp((w - 0.30) / 0.09, 0, 1)) * (1 - _sm(clamp((w - 0.40) / 0.12, 0, 1))), push = shut * (1 - q), D = down * this.ads;
          rz += o * (-0.17 + 0.105 * up2) - 0.080 * D; rx += o * (0.040 * q - 0.022 * push) - 0.004 * D; pos.y -= o * (0.026 - 0.005 * up2 + 0.002 * q) + 0.004 * D; pos.x += o * (0.010 - 0.010 * up2 + 0.003 * q) + 0.005 * D; pos.z += o * (-0.105 + 0.040 * q - 0.030 * push); }      // aiming: the eye stays on the target. The gun sinks a finger's breadth, far enough for the hand to work below the line of sight, near enough for the ring to stay in the picture; it rolls to the left as the handle comes up, jumps back and noses up with the haul, runs forward and dips with the shove, is thrown to the right as the handle goes down; then one small swing past the middle and still
        const jk = 1 - 0.55 * this.ads; if (pb < 0.42 && b >= 0.42 && b < 0.8) jolt(this, 0.110 * jk, 1.60 * jk, 0.70 * jk); if (pb < 0.80 && b >= 0.80 && b < 1) jolt(this, -0.100 * jk, -1.45 * jk, -0.55 * jk); if (pb < 0.985 && b >= 0.985 && w < 0.95) jolt(this, -0.050 * jk, -0.30 * jk, -0.45 * jk);      // against the stop · home · the handle thrown down: each a hard knock of a twentieth of a second that swings out
      } else if (s.pump >= 0) { const k = Math.sin(clamp(s.pump, 0, 1) * Math.PI); rz -= k * 0.3; rx += k * 0.09; pos.y += k * 0.03; pos.x -= k * 0.035; }   // roll the action toward the eye so the hand working the bolt shows
    }
    if (this.gun.slide) this.gun.slide.position.z = -0.07 + rc.slide * 0.036 * (s.magEmpty ? 0 : 1) + (s.reload >= 0 ? (this.slideHold || 0) + (this.slideTug || 0) : s.magEmpty ? (PISTOLS.has(this.kind) ? 0.035 : this.hold?.tap ? BOLT_BACK : 0) : 0);   // slide locks back on the last round and stays there through an empty reload
    [rx, ry, rz] = inspectPose(this, s, pos, rx, ry, rz);   // weapon inspect (inspect.js)
    // weapon switch
    this.drop = damp(this.drop, s.switching, 12, dt);
    pos.y -= this.drop * 0.35; rx -= this.drop * 0.6;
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
    // タクティカルスタンス: brought in toward the middle and rolled so the sights lie over to the left
    { const k = this.tac = damp(this.tac || 0, s.tac || 0, 16, s.dt); if (k > 0.001) { pos.x -= k * 0.035; pos.y += k * 0.018; pos.z -= k * 0.085; rz += k * 0.74; ry += k * 0.045; } }
    this.holder.position.copy(pos);
    this.holder.rotation.set(rx, ry, rz);
    if (this.armR) updateGunHands(this, s);
    // flash
    this.flame.update(dt);
    this.flashT -= dt; if (this.light.distance !== 0.36) { this.light.distance = 0.36; this.light.color.set('#ffb060'); } this.light.intensity = this.flashT > 0 ? this.flashI : 0; this.lit?.burst(this.light.intensity);
    this.gun.muzzle.updateWorldMatrix(true, false); this.light.position.set(0, 0, -0.12).applyMatrix4(this.gun.muzzle.matrixWorld);
    this.glowL.intensity = 0;
  }
}
