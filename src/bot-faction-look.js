// GREYZONE — faction looks: 傭兵 (mercenary, faction 'pmc') vs 流民 (drifter) must read apart at a glance,
// at 20–60 m, at night, and when both carry the same armor / helmet (bot-gear-look.js shows the real gear).
//  - 傭兵: one uniform for all — dark charcoal-olive combat uniform, black balaclava (eye slot), comtac-style
//    headset cups, knee pads, gloves, and ONE faction marker on every mercenary: blaze orange (PMC_MARK) on both
//    shoulders and around the helmet, faintly glowing like reflective tape so it still reads at night. Orange is
//    not used by allies (teal, squad.js), boss squads (dark red armband / gold), rarity tiers or the HUD.
//  - 流民: ragged civilians, varied per bot (seeded, stable across refreshLook): hoodie (hood up) / long coat /
//    jacket (+ neck scarf, sometimes a gilet over a different sleeve colour), faded mismatched colours,
//    beanie / civilian cap / bare head, often a cloth over the face. No faction marker.
// Called from bot-gear-look.js dressBot for KINDS with `look` ('pmc' | 'drifter'); bosses / escorts / guards / allies
// have no `look` and keep their bespoke models. Everything here is cloth: `userData.noHit` keeps it out of the
// hit test (bot-hit.js), so the hit box stays the body + real gear.
// Torso space: origin at the hips, +Y up, +Z = front. Head space: centre of the head. Shin space: origin at the knee.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEMS } from './items.js';

export const PMC_MARK = '#ff6a1a';   // faction colour (blaze orange) — keep unique: not teal (allies), not dark red (轟鉄 squad)

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(0.5, 10, 8),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  skirt: new THREE.CylinderGeometry(0.4, 0.5, 1, 10, 1, true),   // coat tails (open frustum)
  ring: new THREE.CylinderGeometry(0.5, 0.5, 1, 14, 1, true),     // helmet band
};
const MATS = new Map();
function mat(color, rough = 0.9, glow = 0, side = THREE.FrontSide) {
  const k = `${color}:${rough}:${glow}:${side}`;
  if (!MATS.has(k)) {
    MATS.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, emissive: glow ? color : 0x000000, emissiveIntensity: glow, side }));
  }
  return MATS.get(k);
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const xf = (sx, sy, sz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
function deco(parent, geo, m, matrix, shadow = false) {
  const o = new THREE.Mesh(geo, m);
  if (matrix) matrix.decompose(o.position, o.quaternion, o.scale);
  o.castShadow = shadow;
  o.userData.noHit = true;   // cloth / decoration: not part of the hit box (bot-hit.js)
  parent.add(o);
  return o;
}
const add = (parent, geo, m, sx, sy, sz, x, y, z, rx, ry, rz, shadow) => deco(parent, G[geo], m, xf(sx, sy, sz, x, y, z, rx, ry, rz), shadow);
// several identical-material parts → one mesh; geometry cached per key (shared by every bot, never disposed)
const MERGED = new Map();
function merged(key, parts) {
  if (!MERGED.has(key)) MERGED.set(key, mergeGeometries(parts.map(([g, mx]) => G[g].clone().applyMatrix4(mx))));
  return MERGED.get(key);
}
// small deterministic RNG so a bot keeps its look when the model is rebuilt (Bot.refreshLook)
function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pickR = (r, a) => a[Math.floor(r() * a.length)];
const recolor = (list, m) => { for (const o of list || []) if (o) o.material = m; };
const FACE_COVER = new Set(['hm_heavy', 'hm_maska', 'hm_kongo', 'hm_crimson']);

// ---------------------------------------------------------------- 傭兵
const PMC = { top: '#30352e', pants: '#2a2e28', mask: '#1a1b1a', eyes: '#94755e', kit: '#4a4d43', glove: '#161715', knee: '#1e201d' };
/** Hands in arms space: the end of each arm capsule nearer the gun. */
function hands(m) {
  const grip = m.gun ? m.gun.position : new THREE.Vector3(-0.1, -0.02, 0.28), out = [];
  for (const a of [m.armR, m.armL]) {
    if (!a) continue;
    a.updateMatrix();
    const e1 = new THREE.Vector3(0, 1.05, 0).applyMatrix4(a.matrix), e2 = new THREE.Vector3(0, -1.05, 0).applyMatrix4(a.matrix);
    out.push(e1.distanceTo(grip) < e2.distanceTo(grip) ? e1 : e2);
  }
  return out;
}
/** The helmet / cap shell built by bot-gear-look.js dressHead: the widest sphere on the head (not the face). */
function helmetShell(m) {
  let best = null;
  for (const o of m.head.children) {
    if (o === m.skin || !o.isMesh || o.geometry?.type !== 'SphereGeometry' || o.userData.noHit) continue;
    if (!best || o.scale.x * o.scale.z > best.scale.x * best.scale.z) best = o;
  }
  return best && { rx: best.scale.x / 2, rz: best.scale.z / 2, y: best.position.y, z: best.position.z };
}
function dressPMC(m, helmet) {
  recolor(m.cloth, mat(PMC.top, 0.85));
  recolor(m.pantsM, mat(PMC.pants, 0.9));
  if (m.skin) m.skin.material = mat(PMC.mask, 0.95);   // balaclava
  const face = FACE_COVER.has(helmet?.id);
  if (!face) add(m.head, 'sph', mat(PMC.eyes, 0.7), 0.17, 0.05, 0.1, 0, 0.02, 0.08);   // eye slot
  // comtac-style headset: ear cups under the helmet rim
  deco(m.head, merged('pmc-cups', [1, -1].map((s) => ['cyl', xf(0.095, 0.045, 0.105, 0.125 * s, -0.01, 0, 0, 0, Math.PI / 2)])), mat(PMC.kit, 0.6));
  // faction marker (blaze orange, faintly glowing like reflective tape): shoulder bands on both sides + a band
  // around the helmet — readable from the front, back, sides and above, also by night
  const mark = mat(PMC_MARK, 0.55, 0.32);
  deco(m.torso, merged('pmc-band', [1, -1].map((s) => ['box', xf(0.085, 0.15, 0.3, 0.207 * s, 0.49, 0)])), mark);
  const shell = helmetShell(m);
  if (shell) add(m.head, 'ring', mark, shell.rx * 2.06, 0.05, shell.rz * 2.06, 0, shell.y, shell.z);
  // gloves — arms space, one mesh (the arm layout is the same for every bot: cached)
  const hs = m.arms ? hands(m) : [];
  if (hs.length) deco(m.arms, merged('pmc-gloves', hs.map((h) => ['box', xf(0.075, 0.075, 0.085, h.x, h.y, h.z)])), mat(PMC.glove, 0.8));
  // knee pads
  for (const L of m.legs || []) add(L.shin, 'box', mat(PMC.knee, 0.6), 0.125, 0.11, 0.06, 0, -0.04, 0.07);
}

// ---------------------------------------------------------------- 流民
const DR = {
  // civilian palette: faded, lighter than the 傭兵 uniform; no olive / military greens, no orange, no teal
  tops: ['#6b5340', '#7a7770', '#566b82', '#8a7f5c', '#6f4a3a', '#6e4a4a', '#857348', '#6a5f66', '#8d8b82', '#4f5d6e', '#8a8f96'],
  pants: ['#3e4c62', '#4a4d55', '#565349', '#4b3e31', '#6c6650', '#4a4440', '#5b5a52'],
  hats: ['#2b2b2b', '#5a2c2a', '#3c4a5e', '#5d5f52', '#7a6e5a', '#8a8a82', '#4a3a2c'],
  scarf: ['#5c3a33', '#4f5a6a', '#6a6d5e', '#8a8578', '#3f3a34', '#2f3640', '#6b2f2a'],   // contrast with the skin tones
  skin: ['#8a6c55', '#9a7a62', '#6f523f', '#a5836a', '#7d5e48'],
  hair: ['#231c17', '#3a2c22', '#4a4540', '#16130f', '#5a4632'],
};
function dressDrifter(m, helmet, seed) {
  const r = rng(seed);
  const style = pickR(r, ['hoodie', 'hoodie', 'coat', 'coat', 'jacket', 'jacket', 'jacket']);
  const top = pickR(r, DR.tops);
  const sleeve = style === 'jacket' && r() < 0.45 ? pickR(r, DR.tops) : top;   // gilet / vest over a different sweater
  const pants = pickR(r, DR.pants), scarf = pickR(r, DR.scarf), hatC = pickR(r, DR.hats);
  const topM = mat(top, 0.95), dark = mat(`#${new THREE.Color(top).multiplyScalar(0.6).getHexString()}`, 0.95);
  if (m.cloth?.[0]) m.cloth[0].material = topM;
  recolor(m.cloth?.slice(1), mat(sleeve, 0.95));
  recolor(m.pantsM, mat(pants, 0.95));
  if (m.skin) m.skin.material = mat(pickR(r, DR.skin), 0.7);
  const hasHelmet = !!(helmet && ITEMS[helmet.id]);
  const face = FACE_COVER.has(helmet?.id);
  let hood = false;
  // body
  if (style === 'coat') {
    add(m.torso, 'skirt', mat(top, 0.95, 0, THREE.DoubleSide), 0.52, 0.44, 0.38, 0, -0.13, -0.005, 0, 0, 0, true);   // long coat tails
    add(m.torso, 'cyl', dark, 0.27, 0.08, 0.22, 0, 0.6, -0.005);                                                  // turned-up collar
  } else if (style === 'hoodie') {
    if (!hasHelmet && r() < 0.8) {
      add(m.head, 'sph', dark, 0.26, 0.28, 0.27, 0, 0.025, -0.03, 0, 0, 0, true);   // hood up (shaded: reads apart from the face)
      hood = true;
      add(m.torso, 'box', dark, 0.22, 0.1, 0.12, 0, 0.62, -0.07);                    // hood drape over the neck
    } else add(m.torso, 'sph', dark, 0.25, 0.1, 0.14, 0, 0.6, -0.1);                 // hood down
  } else if (r() < 0.6) add(m.torso, 'cyl', mat(scarf, 0.95), 0.28, 0.08, 0.23, 0, 0.6, 0);   // neck scarf
  // head (a helmet item is shown by bot-gear-look.js)
  if (!hasHelmet && !hood) {
    const h = r();
    if (h < 0.45) add(m.head, 'sph', mat(hatC, 0.98), 0.24, 0.17, 0.25, 0, 0.065, -0.01, 0, 0, 0, true);   // beanie
    else if (h < 0.7) {   // civilian cap
      add(m.head, 'sph', mat(hatC, 0.9), 0.235, 0.14, 0.245, 0, 0.07, -0.01, 0, 0, 0, true);
      add(m.head, 'box', mat(hatC, 0.9), 0.16, 0.012, 0.1, 0, 0.06, 0.13, -0.12);
    } else add(m.head, 'sph', mat(pickR(r, DR.hair), 0.95), 0.23, 0.15, 0.245, 0, 0.055, -0.015);   // bare head (hair)
  }
  // cloth over the face (scarf / shemagh)
  if (!face && r() < 0.55) add(m.head, 'sph', mat(scarf, 0.98), 0.235, 0.15, 0.215, 0, -0.065, 0.03);
}

/** Faction look for KINDS with `look` (after bot-gear-look.js has dressed the real gear). */
export function dressFaction(m, look, { helmet } = {}, seed = 1) {
  if (!m?.torso || !m.head) return;
  if (look === 'pmc') dressPMC(m, helmet);
  else if (look === 'drifter') dressDrifter(m, helmet, seed);
}
