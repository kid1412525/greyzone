// Gun and attachment models (tools/guns, older ones tools/blender/guns.py -> public/models/weapons/<kind>.glb).
// Remade ones come in two files. The light version (<name>_lo.glb, a few thousand triangles) is loaded at the start and is what icons, racks,
// the ground and other people get. The full one (up to 4 MB, 2048 px) is fetched when somebody asks with near = true: the gun in the hand
// and the one on the bench. Until it is here the light one stands in; then a 'gz-weapon-models' window event (detail: names) fires and
// whoever is waiting for that name builds its gun again. Without any file weapons.js falls back to the procedural primitives.
import './ready.js';      // first: counts the files on their way
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { dressGunScene } from './gun-look.js';
import { TWO_GUNS, TWO_PARTS, TWO_BLADES, PART_FILES, BLADE_FILES } from './gun-files.js';
import { touchMode } from './touch-mode.js';
import { heldModel } from './master-flag.js';
import { TextureLoader } from 'three';

export const GLB_KINDS = ['pistol', 'smg', 'rifle', 'shotgun', 'dmr', 'revolver', 'pdw', 'sniper', 'lmg', 'autoshot',
  'battle_mk17', 'battle_m7', 'sniper_mk22', 'autoshot_aa12',   // item variants (ITEMS[id].glb) share their base kind's anchors/animations
  'pistol_g17', 'pistol_deagle', 'smg_vector', 'smg_mpx', 'rifle_mini14', 'rifle_g36c', 'rifle_hk416', 'rifle_44carb',
  'shotgun_db', 'shotgun_m1014', 'autoshot_usas', 'sniper_r700', 'sniper_sav110', 'sniper_t5000', 'sniper_trg42', 'sniper_mrad', 'sniper_ssg08',
  'dmr_m1a', 'dmr_mk20', 'battle_fal', 'revolver_bhawk', 'revolver_raitei', 'smg_kb', 'smg_sd'];
export const MELEE_GLB_KINDS = BLADE_FILES;   // public/models/melee/<kind>.glb: baked like the guns (tools/guns/blades.py), in two files; older ones (named materials, no bake) come from tools/blender/melee.py
// attachment GLBs (public/models/mods/<model>[_<variant>].glb, x_<gun>_<slot>.glb): origin = the mount point
export const MOD_GLB_NAMES = PART_FILES.filter((n) => !heldModel(n));
// first-person arm (tools/blender/hand.py): one skinned right arm, posed and mirrored by arm-rig.js
const ARM_FILE = 'arms/arm';
const ALIAS = { battle: 'battle_mk17' };   // kinds without their own file (items always name a variant)
export const WEAPON_MODELS_EVENT = 'gz-weapon-models';

const cache = new Map();   // name -> loaded glTF scene (never added to a scene; cloned per use): the light version, or the only one
const whole = new Map();   // name -> { scene, t }: full versions, the ones used last
const asked = new Map();   // name -> promise of a full version on its way
const KEEP = touchMode ? { gun: 2, part: 6, blade: 1 } : { gun: 6, part: 18, blade: 3 };      // full versions kept in memory (a gun is about 60 MB on the graphics card, a part 16)
const sortOf = (name) => (name.startsWith('mod:') ? 'part' : name.startsWith('melee:') ? 'blade' : 'gun'), own = (name) => name.slice(name.indexOf(':') + 1);      // 'rifle' · 'mod:holo' · 'melee:knife'
const TWO = { gun: TWO_GUNS, part: TWO_PARTS, blade: TWO_BLADES }, DIR = { gun: 'weapons/', part: 'mods/', blade: 'melee/' }, two = (name) => TWO[sortOf(name)].has(own(name)), file = (name) => DIR[sortOf(name)] + own(name);
let pending = null;
let gen = 0;               // bumps every time new models land (cheap "did anything change" signature)

/**
 * Neck of the sporting stocks: the models run straight and deep from receiver to butt, no hand can close round that. Behind the
 * receiver the wood dips (a thumb groove on top, the belly drawn up where there is no grip) and is full again where the butt is
 * joined. kind: [z start, deepest, z end, top of the neck, belly of the neck (null: as it is), half width there] in gun space (m).
 */
const NECK = {
  shotgun: [0.071, 0.104, 0.1375, 0.055, 0.003, 0.0160], shotgun_db: [0.079, 0.114, 0.1495, 0.049, null, 0.0150], rifle_44carb: [0.057, 0.094, 0.1395, 0.043, -0.010, 0.0160],
  rifle_mini14: [0.057, 0.098, 0.1445, 0.041, null, 0.0160], dmr_m1a: [0.066, 0.104, 0.1495, 0.039, null, 0.0160],
};
function neck(scene, [z0, zc, z1, top, bot, hw]) {
  const body = scene.getObjectByName('body'), p = body?.geometry?.attributes.position; if (!p) return;
  // outline of the wood as built: highest / lowest / widest point per slice
  const N = 14, hi = new Float32Array(N + 1).fill(-1), lo = new Float32Array(N + 1).fill(1), wd = new Float32Array(N + 1).fill(0.001), ix = body.geometry.index, dz = (z1 - z0) / N;
  const hit = (z, y, x) => { const i = Math.round((z - z0) / dz); if (i < 0 || i > N) return; if (y > hi[i]) hi[i] = y; if (y < lo[i]) lo[i] = y; if (Math.abs(x) > wd[i]) wd[i] = Math.abs(x); };
  for (let t = 0, n = ix ? ix.count : p.count; t < n; t += 3) for (let e = 0; e < 3; e++) {      // along the edges: long faces have no vertices in between
    const a = ix ? ix.getX(t + e) : t + e, b = ix ? ix.getX(t + (e + 1) % 3) : t + (e + 1) % 3, za = p.getZ(a), zb = p.getZ(b); if (Math.max(za, zb) < z0 || Math.min(za, zb) > z1) continue;
    for (let k = 0; k <= 8; k++) { const u = k / 8; hit(za + (zb - za) * u, p.getY(a) + (p.getY(b) - p.getY(a)) * u, p.getX(a) + (p.getX(b) - p.getX(a)) * u); }
  }
  const at = (A, z) => { const f = Math.min(N - 1e-4, Math.max(0, (z - z0) / dz)), i = f | 0; return A[i] + (A[i + 1] - A[i]) * (f - i); }, s = (t) => t * t * (3 - 2 * t);
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i); if (z <= z0 || z >= z1) continue;
    const k = s(z < zc ? (z - z0) / (zc - z0) : (z1 - z) / (z1 - zc)), T = at(hi, z), B = at(lo, z), y = p.getY(i), T2 = T + (top - at(hi, zc)) * k, B2 = B + (bot == null ? 0 : bot - at(lo, zc)) * k;
    p.setXYZ(i, p.getX(i) * (1 + (hw / at(wd, zc) - 1) * k), B2 + (y - B) / Math.max(1e-4, T - B) * (T2 - B2), z);
  }
  p.needsUpdate = true; body.geometry.computeBoundingBox(); body.geometry.computeBoundingSphere();
}

/** Geometry of the loaded GLBs: every gun clone uses the same one, so it is never freed with a single gun (weapons.js disposeModel). */
export const sharedGeometry = new WeakSet();   // not userData: geometry.clone() hands userData on to the copies

function prep(scene) {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    sharedGeometry.add(o.geometry);
    o.castShadow = false; o.receiveShadow = false;
    sharedGeometry.add(o.geometry);
    const m = o.material;
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m?.[k]) m[k].anisotropy = 8;
  });
  scene.updateMatrixWorld(true);
}

/**
 * Safari / iOS: GLTFLoader decodes every texture into an ImageBitmap as soon as it is loaded. 36 guns × 3 maps × 2048² stay in
 * memory uncompressed (≈ 1.8 GB) and iOS kills the page. Chrome on iOS already gets <img> textures instead (its user agent has no
 * "Version/"), which stay compressed until a gun is drawn → every Apple WebKit browser (Safari, home-screen app) takes that way.
 */
const LAZY_IMAGES = typeof navigator !== 'undefined' && /AppleWebKit/i.test(navigator.userAgent) && !/Chrome|Chromium|Android/i.test(navigator.userAgent);
function lazyImages(parser) {
  const o = parser.options;
  parser.textureLoader = new TextureLoader(o.manager).setCrossOrigin(o.crossOrigin).setRequestHeader(o.requestHeader);
  return { name: 'GZ_lazy_images' };
}
const ready = (scene, k) => { prep(scene); dressGunScene(scene, k); if (NECK[k] && !two(k)) neck(scene, NECK[k]); };
/** Set by main.js, so that taking up a gun never stalls the picture. texture(t): puts one texture on the graphics card (called between two frames) · ready(scene): resolves when the card can draw everything in it without stopping to think (warm.js). */
export const uploader = { texture: null, ready: null };
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'], frame = () => new Promise((r) => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
function texturesOf(scene) { const T = new Set(); scene.traverse((o) => { for (const m of o.isMesh ? [].concat(o.material) : []) for (const k of MAPS) if (m?.[k]) T.add(m[k]); }); return [...T]; }
/** Phones: a quarter of the memory, the difference cannot be seen on a hand-sized screen. */
async function halve(T) {
  for (const t of T) { const i = t.image, w = i?.width; if (!(w > 1024) || !self.createImageBitmap) continue;
    try { t.image = await createImageBitmap(i, { resizeWidth: w >> 1, resizeHeight: i.height >> 1, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); i.close?.(); t.needsUpdate = true; } catch { return; } }
}
function forget() {      // the longest unused ones go; a gun still in somebody's hand is simply sent to the card again
  for (const [kind, max] of Object.entries(KEEP)) {
    const L = [...whole].filter(([n]) => sortOf(n) === kind).sort((a, b) => a[1].t - b[1].t);
    for (const [n, w] of L.slice(0, Math.max(0, L.length - max))) { whole.delete(n); w.scene.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); for (const t of texturesOf(w.scene)) t.dispose(); }
  }
}
let loader = null; const gltf = () => { if (!loader) { loader = new GLTFLoader(); if (LAZY_IMAGES) loader.register(lazyImages); } return loader; }, base = () => (import.meta.env && import.meta.env.BASE_URL) || '/';
/** Fetch the full version of a gun ('rifle'), part ('mod:holo') or blade ('melee:knife'). Resolves when it can be used; nothing to do for models with one file. */
export function fetchWhole(name) {
  if (typeof window === 'undefined' || !two(name)) return Promise.resolve();
  const w = whole.get(name); if (w) { w.t = performance.now(); return Promise.resolve(); } if (asked.has(name)) return asked.get(name);
  const p = gltf().loadAsync(`${base()}models/${file(name)}.glb`).then(async (g) => {
    ready(g.scene, name); const T = texturesOf(g.scene); if (touchMode) await halve(T);
    if (uploader.texture) for (const t of T) { await frame(); uploader.texture(t); } await uploader.ready?.(g.scene);
    whole.set(name, { scene: g.scene, t: performance.now() }); forget(); window.dispatchEvent(new CustomEvent(WEAPON_MODELS_EVENT, { detail: [name] }));
  }).catch((e) => { console.warn('[weapon-models] full version of', name, e?.message || e); setTimeout(() => asked.delete(name), 20000); return null; }).then((r) => { if (r !== null) asked.delete(name); });
  asked.set(name, p); return p;
}
const pick = (name, near) => { if (near && name && two(name)) { const w = whole.get(name); if (w) { w.t = performance.now(); return w.scene; } fetchWhole(name); } return cache.get(name) || null; };

/** Resolves when every full version asked for so far is in the hand (or has failed). */
export const wholeReady = () => Promise.all([...asked.values()]);

/** Start loading every weapon model (idempotent). Resolves when all settled. */
export function preloadWeaponModels() {
  if (pending) return pending;
  if (typeof window === 'undefined') return (pending = Promise.resolve());
  gltf();
  const files = [...[...GLB_KINDS, ...MOD_GLB_NAMES.map((k) => 'mod:' + k), ...MELEE_GLB_KINDS.map((k) => 'melee:' + k)].map((k) => [k, file(k) + (two(k) ? '_lo' : '')]), ['arm', ARM_FILE]];
  pending = Promise.all(files.filter(([k]) => !cache.has(k)).map(([k, f]) => loader.loadAsync(`${base()}models/${f}.glb`)
    .then((g) => { ready(g.scene, k); g.scene.userData.light = two(k); cache.set(k, g.scene); })
    .catch((e) => console.warn('[weapon-models] fallback to procedural for', k, e?.message || e))))
    .then(() => {
      gen++;
      missing = files.filter(([k]) => !cache.has(k)).length;
      window.dispatchEvent(new CustomEvent(WEAPON_MODELS_EVENT, { detail: [...cache.keys()] }));
    });
  return pending;
}
let missing = 0;
/** 取れなかったモデルの数と、その分だけの取り直し。 */
export const weaponModelsMissing = () => missing;
export function retryWeaponModels() { if (missing) { pending = null; missing = 0; } return preloadWeaponModels(); }

/** Cached glTF scene for a gun kind, or null while loading / on failure (use the procedural model). near: the full version, if it is here (otherwise it is fetched and the light one returned: scene.userData.light). */
export function getWeaponGLB(kind, near = false) { return pick(kind, near) || pick(ALIAS[kind], near); }

/** Changes whenever models finish loading — mix into rebuild signatures. */
export function weaponModelsGen() { return gen; }

/** Cached glTF scene for a melee kind (null while loading / on failure). near: as for the guns. */
export function getMeleeGLB(kind, near = false) { return pick('melee:' + kind, near); }

preloadWeaponModels();

/** Cached glTF scene for an attachment (item model + '_' + variant), null while loading / on failure. */
export function getModGLB(name, near = false) { return pick('mod:' + name, near); }

/** Every loaded gun and part as it lies in memory (warm.js looks for the kinds of surface in them). */
export const loadedModels = () => [...[...cache].filter(([k]) => k !== 'arm' && (!k.startsWith('melee:') || two(k))).map(([, s]) => s), ...[...whole.values()].map((w) => w.scene)];

/** Cached first-person arm (glTF scene with the skeleton), null while loading / on failure → no arms are drawn. */
export function getArmRig() { return cache.get('arm') || null; }
