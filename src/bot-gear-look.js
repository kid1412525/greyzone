// GREYZONE — enemy looks follow their real gear (armor / helmet / rig / backpack items they carry and drop).
// Called once per bot after bots.js buildHumanoid (bosses keep their own bespoke looks from bosses.js).
// Torso space: origin at the hips, +Y up, +Z = front (the gun side). Head space: centre of the head.
// Gear meshes are children of torso / head, so the hit test on the visible model (bot-hit.js) covers them.
import * as THREE from 'three';
import { ITEMS } from './items.js';
import { rarityOf } from './rarity.js';
import { dressFaction } from './bot-faction-look.js';   // 傭兵 / 流民 faction looks

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(0.5, 12, 10),
  cap: new THREE.CapsuleGeometry(0.5, 1, 4, 8),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
};
const MATS = new Map();
function mat(color, rough = 0.85, metal = 0) {
  const k = `${color}:${rough}:${metal}`;
  if (!MATS.has(k)) MATS.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  return MATS.get(k);
}
const shade = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return `#${c.getHexString()}`; };
function add(parent, geo, m, sx, sy, sz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(G[geo], m);
  o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = true; parent.add(o);
  return o;
}

// ---------------------------------------------------------------- body armor
function dressArmor(torso, it) {
  const d = it && ITEMS[it.id];
  if (!d) return;
  const cls = d.armorClass || 1, base = d.color || '#3c4a3a';
  const m = mat(base, 0.8), dark = mat(shade(base, 0.7), 0.75), plate = mat(shade(base, 0.85), 0.55, 0.15);
  const id = it.id;
  if (cls <= 2) {   // soft vest: thin, close to the body
    add(torso, 'box', m, 0.375, 0.3, 0.255, 0, 0.37, 0.005);
    add(torso, 'box', dark, 0.39, 0.035, 0.265, 0, 0.24, 0.005);   // waist band
  } else {
    // plate carrier: base + raised front/back plates + cummerbund
    add(torso, 'box', m, 0.38, 0.33, 0.26, 0, 0.36, 0.005);
    add(torso, 'box', plate, 0.3, 0.27, 0.045, 0, 0.38, 0.145);
    add(torso, 'box', plate, 0.3, 0.27, 0.04, 0, 0.38, -0.14);
    add(torso, 'box', dark, 0.4, 0.09, 0.27, 0, 0.24, 0.005);
    for (const s of [1, -1]) add(torso, 'box', dark, 0.06, 0.03, 0.27, 0.12 * s, 0.53, 0.005);   // shoulder straps
    if (id === 'ar_police') add(torso, 'box', mat('#c9c9b8', 0.6), 0.2, 0.045, 0.006, 0, 0.45, 0.17);   // reflective panel
  }
  if (cls >= 5) {   // heavy: collar, groin flap, side plates
    add(torso, 'cyl', dark, 0.3, 0.06, 0.26, 0, 0.6, 0.01);
    add(torso, 'box', plate, 0.22, 0.16, 0.04, 0, 0.12, 0.15, 0.12);
    for (const s of [1, -1]) add(torso, 'box', plate, 0.04, 0.2, 0.18, 0.2 * s, 0.36, 0.0);
  }
  if (id === 'ar_samurai') {   // lamellar 鎧武者: stacked scales on the skirt
    const lac = mat('#7a2a22', 0.7);
    for (let i = 0; i < 3; i++) add(torso, 'box', i % 2 ? lac : plate, 0.42 - i * 0.01, 0.045, 0.29, 0, 0.17 - i * 0.05, 0.0);
  }
  if (rarityOf(d) >= 3) {   // purple+ armor also covers the arms (combat.js armorCoversArms): pauldrons
    for (const s of [1, -1]) add(torso, 'box', plate, 0.15, 0.07, 0.2, 0.25 * s, 0.56, 0.0, 0, 0, -0.42 * s);
  }
}

// ---------------------------------------------------------------- rig
function dressRig(torso, it, heavyArmor) {
  const d = it && ITEMS[it.id];
  if (!d) return;
  const pm = mat(shade(d.color || '#4a4a3a', 0.95), 0.9), strap = mat(shade(d.color || '#4a4a3a', 0.65), 0.9);
  if (it.id === 'rig_belt') {   // belt pouches on the hips
    add(torso, 'box', strap, 0.4, 0.04, 0.28, 0, 0.06, 0.005);
    for (const s of [1, -1]) { add(torso, 'box', pm, 0.08, 0.1, 0.08, 0.17 * s, 0.03, 0.08); add(torso, 'box', pm, 0.06, 0.09, 0.1, 0.2 * s, 0.03, -0.06); }
    return;
  }
  const cols = Math.min(4, Math.max(2, Math.round((d.gw || 4) / 1.6)));
  const rows = (d.gh || 1) >= 4 ? 2 : 1;
  const z = heavyArmor ? 0.19 : 0.165, w = 0.3 / cols;
  if (!heavyArmor) for (const s of [1, -1]) add(torso, 'box', strap, 0.045, 0.03, 0.27, 0.1 * s, 0.52, 0.005);   // harness straps
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    add(torso, 'box', pm, w * 0.9, 0.1, 0.06, -0.15 + w * (c + 0.5), 0.3 - r * 0.11, z);
  }
  if (it.id === 'rig_spider' || it.id === 'rig_assault' || it.id === 'rig_crimson') for (const s of [1, -1]) add(torso, 'box', pm, 0.06, 0.12, 0.12, 0.22 * s, 0.26, 0.02);   // side pouches
}

// ---------------------------------------------------------------- helmet / hat
function dressHead(head, it, K) {
  const d = it && ITEMS[it.id];
  if (!d) {
    if (K.hat === 'helmet') add(head, 'sph', mat('#3a3c34', 0.8), 0.25, 0.16, 0.26, 0, 0.07, -0.01);   // patrol cap / bandana fallback
    else add(head, 'sph', mat('#3a2f2a'), 0.24, 0.16, 0.25, 0, 0.07, -0.01);                       // beanie
    return;
  }
  const id = it.id, c = d.color || '#3d4637', m = mat(c, 0.7, 0.05), dark = mat(shade(c, 0.6), 0.6);
  if (id === 'hm_cap') {   // soft cap with a brim
    add(head, 'sph', m, 0.245, 0.15, 0.255, 0, 0.08, -0.01);
    add(head, 'box', m, 0.17, 0.012, 0.11, 0, 0.065, 0.14, -0.15);
    return;
  }
  if (id === 'hm_fast') {   // high-cut: shorter sides, rails, NVG shroud
    add(head, 'sph', m, 0.27, 0.19, 0.28, 0, 0.08, -0.01);
    for (const s of [1, -1]) add(head, 'box', dark, 0.02, 0.03, 0.14, 0.135 * s, 0.05, 0.0);
    add(head, 'box', dark, 0.06, 0.04, 0.03, 0, 0.12, 0.135);
    return;
  }
  // full helmets
  add(head, 'sph', m, 0.28, 0.21, 0.29, 0, 0.07, -0.01);
  if (id === 'hm_bump') return;
  if (id === 'hm_ball') { add(head, 'box', dark, 0.29, 0.025, 0.3, 0, 0.0, -0.01); return; }   // rim
  // face protection: heavy visor / 鉄面 mask / 金剛面
  const fm = id === 'hm_heavy' ? mat('#141a1e', 0.15, 0.6) : mat(shade(c, 0.8), 0.45, 0.3);
  add(head, 'sph', fm, 0.25, 0.2, 0.17, 0, -0.03, 0.065);
  if (id === 'hm_maska' || id === 'hm_kongo' || id === 'hm_crimson') {
    add(head, 'box', mat('#0b0b0b', 0.6), 0.16, 0.014, 0.02, 0, 0.0, 0.15);   // eye slit
    if (id === 'hm_kongo') add(head, 'box', mat('#8a6a2a', 0.4, 0.6), 0.03, 0.08, 0.04, 0, 0.2, 0.0);   // crest
    if (id === 'hm_crimson') add(head, 'box', mat('#ff4a30', 0.4, 0.3), 0.025, 0.09, 0.05, 0, 0.2, 0.0);   // 紅蓮 crest
  }
}

// ---------------------------------------------------------------- backpack
function dressBag(torso, it) {
  const d = it && ITEMS[it.id];
  if (!d) return;
  const cells = (d.gw || 3) * (d.gh || 3), c = d.color || '#4c533d';
  const m = mat(c, 0.9), dark = mat(shade(c, 0.7), 0.9);
  if (d.look === 'waist') { add(torso, 'box', m, 0.26, 0.1, 0.1, 0, 0.07, -0.18); return; }
  const h = Math.min(0.62, 0.26 + cells * 0.0065), w = Math.min(0.36, 0.24 + cells * 0.0025), dep = Math.min(0.22, 0.1 + cells * 0.0022);
  const y = 0.52 - h / 2 + 0.04, z = -0.13 - dep / 2;
  add(torso, 'box', m, w, h, dep, 0, y, z);
  add(torso, 'box', dark, w * 0.8, h * 0.35, 0.03, 0, y - h * 0.2, z - dep / 2 - 0.012);   // front pocket
  if (d.look === 'frame') for (const s of [1, -1]) add(torso, 'box', mat('#2a2a28', 0.5, 0.4), 0.02, h + 0.1, 0.02, (w / 2 + 0.01) * s, y + 0.02, z);
  if (d.look === 'carbon') add(torso, 'box', mat('#1d1c22', 0.3, 0.4), w * 0.95, 0.025, dep * 1.02, 0, y + h * 0.15, z);
  if (cells >= 30) add(torso, 'cyl', dark, 0.08, w * 0.9, 0.08, 0, y + h / 2 + 0.04, z, 0, 0, Math.PI / 2);   // bedroll
}

/**
 * Replace the generic vest / hat built by buildHumanoid with meshes for the bot's actual gear.
 * K.look ('pmc' | 'drifter') adds the faction look on top (bot-faction-look.js); `seed` keeps a drifter's
 * random outfit stable when the model is rebuilt.
 */
export function dressBot(m, { armor, helmet, rig, bag }, K, seed = 1) {
  if (m.vest) { m.vest.parent?.remove(m.vest); m.vest = null; }
  if (m.hat) { m.hat.parent?.remove(m.hat); m.hat = null; }
  const ad = armor && ITEMS[armor.id];
  dressArmor(m.torso, armor);
  dressRig(m.torso, rig, (ad?.armorClass || 0) >= 3);
  if (!(K?.look === 'drifter' && !(helmet && ITEMS[helmet.id]))) dressHead(m.head, helmet, K);   // bare-headed drifters: own hats (faction look)
  dressBag(m.torso, bag);
  if (K?.look) dressFaction(m, K.look, { helmet }, seed);
}
