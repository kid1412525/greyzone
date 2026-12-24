// ============================================================
// GREYZONE — what each part of a melee weapon is made of (近接武器の素材). Surfaces: blade-finish.js, shapes: melee-models.js / GLBs.
// The material's own colour, metalness and roughness are what weapon skins go by (skins.js applyMeleeSkin): metal 0.5-0.9 is
// repainted, honed edges (1 / ≤0.16) and bright fittings (≥0.9 / ≤0.35) stay, so do leather, cord, wood and lit parts.
// ============================================================
import * as THREE from 'three';
import { finish } from './blade-finish.js';

const M = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o });
const wood = (f) => { const t = new THREE.TextureLoader().load(((import.meta.env && import.meta.env.BASE_URL) || '/') + `models/melee/${f}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t; };      // photographed veneers (CC0, models/melee/CREDITS.txt)
// finishes with the properties skins look for
const coat = (c, o) => finish(M(c, 0.74, 0.55), 'coat', o), steel = (c, o) => finish(M(c, 0.84, 0.42), 'satin', o), bright = (c, o) => finish(M(c, 0.95, 0.30), 'satin', o), hone = (c) => finish(M(c, 1, 0.12), 'hone'), ground = (c, o) => finish(M(c, 0.86, 0.36), 'ground', o);
const iron = (c, o) => finish(M(c, 0.70, 0.62), 'iron', o), scale = (c, o) => finish(M(c, 0.60, 0.70), 'scale', o), brass = (c, o) => finish(M(c, 0.94, 0.32), 'brass', o), soft = (n, c, r, o) => finish(M(c, 0, r), n, o);

let SHARED = null;
const shared = () => (SHARED ||= { pin: bright('#9ea2a6', { age: 0.6 }), socket: M('#0b0b0c', 0.2, 0.85), edge: hone('#d3d7da'), brass: brass('#b5863a'), scale: soft('g10', '#2c3129', 0.72), rubber: soft('rubber', '#17181a', 0.80) });
const SETS = {
  knife: () => ({ flat: coat('#494b4f', { wear: 0.00075 }), body: ground('#b4b8bb'), fit: coat('#3f4145', { wear: 0.00095 }), leather: soft('leather', '#402b1d', 0.55), spacer: soft('rubber', '#121213', 0.7) }),
  tanto: () => ({ flat: scale('#33343a', { wear: 0.00055 }), body: finish(M('#cfd2d6', 0.88, 0.25), 'hamon'), edge: finish(M('#cfd2d6', 1, 0.15), 'hamon'), iron: iron('#3a322c', { wear: 0.00060 }), copper: brass('#7f4e38', { age: 1.0 }), gold: brass('#c79a45', { age: 0.5 }), ray: soft('ray', '#cfc5ab', 0.6), cord: soft('cord', '#1b1c22', 0.9) }),
  bowie: () => ({ flat: steel('#b2b5b8', { age: 0.7 }), body: steel('#bfc2c5', { age: 0.5 }), mark: M('#101010', 0.2, 0.8), tang: bright('#8f9296'), wood: finish(M('#ffffff', 0, 0.38, { map: wood('wood_rose') }), 'wood', { wear: 0.0006 }) }),
  machete: () => ({ flat: scale('#2c2e31', { wear: 0.00060 }), body: steel('#9b9ea0', { age: 1.0 }), tang: coat('#2a2b2d', { wear: 0.00070 }), wood: finish(M('#86684e', 0, 0.58, { map: wood('wood_walnut') }), 'wood', { wear: 0.0006 }), cord: soft('cord', '#8a7752', 0.95) }),
  tomahawk: () => ({ head: iron('#2b2c30', { wear: 0.00075 }), bevel: steel('#8b8f92', { age: 0.9 }), tang: coat('#242528', { wear: 0.00070 }), cord: soft('cord', '#4a4a3a', 0.95) }),
  hotblade: () => ({ flat: finish(M('#1e2023', 0.6, 0.55), 'ceramic', { wear: 0.00035 }), body: finish(M('#1b1d20', 0.6, 0.55), 'ceramic', { wear: 0.00035 }), tang: coat('#2d2f34', { wear: 0.00055 }) }),
  tsurara: () => ({ ice: finish(M('#bfe4fb', 0, 0.10, { transparent: true }), 'ice'), steel: bright('#bccad4', { age: 0.25 }), ray: soft('ray', '#263445', 0.6), cord: soft('cord', '#b4c4d3', 0.9) }),
  balisong: () => ({ ti: finish(M('#666773', 0.88, 0.38), 'tint', { wear: 0.00042, age: 0.7 }), flat: steel('#9a9ea2', { age: 0.35 }), body: ground('#c3c7ca'), fit: steel('#84888c', { age: 0.5 }), screw: bright('#a4a8ac', { age: 0.5 }), washer: brass('#a5763c', { age: 0.8 }) }),
  // the two from files, by Blender material name (tools/blender/melee.py)
  karambit: () => ({ blade: coat('#26282c', { wear: 0.00055 }), tang: coat('#1f2023', { wear: 0.00070 }) }),
  oboro: () => ({ blade: finish(M('#221a2f', 0.8, 0.4), 'damask', { wear: 0.00050 }), tang: coat('#1c1723', { wear: 0.00060 }), edge: hone('#e2dcfa'), scale: soft('g10', '#2c2445', 0.74), moon: bright('#aea7ca', { age: 0.6 }), pin: bright('#b9b2d4', { age: 0.4 }) }),
  sledge: () => ({ head: iron('#2a2a2e', { wear: 0.0011 }), horn: iron('#2e2926', { wear: 0.0009 }), haft: coat('#222327', { wear: 0.0009 }), strap: finish(M('#6e1a11', 0.55, 0.5), 'lacquer', { wear: 0.0010 }), face: bright('#b9bcc0', { age: 1, wear: 0.0012 }), rivet: bright('#8d9094'), wrap: soft('hide', '#2f1d13', 0.8), groove: M('#060606', 0.2, 0.9) }),
};
const CACHE = {};
/** Materials of one weapon by part name (knife, tanto, … and the variants tsurara, oboro). */
export const meleeMats = (kind) => (CACHE[kind] ||= { ...shared(), ...SETS[kind]() });
