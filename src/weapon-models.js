// Baked Blender weapon models (tools/blender/guns.py -> public/models/weapons/<kind>.glb).
// Preloaded once at startup; weapons.js buildGun() uses them when cached and falls back to the
// procedural primitives otherwise. When the set finishes loading a 'gz-weapon-models' window
// event fires so already-built guns (view model, gunsmith, hideout rack) can rebuild.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const GLB_KINDS = ['pistol', 'smg', 'rifle', 'shotgun', 'dmr', 'revolver', 'pdw', 'sniper', 'lmg', 'autoshot',
  'battle_mk17', 'battle_m7', 'sniper_mk22', 'autoshot_aa12',   // item variants (ITEMS[id].glb) share their base kind's anchors/animations
  'pistol_g17', 'pistol_deagle', 'smg_vector', 'smg_mpx', 'rifle_mini14', 'rifle_g36c', 'rifle_hk416', 'rifle_44carb',
  'shotgun_db', 'shotgun_m1014', 'autoshot_usas', 'sniper_r700', 'sniper_sav110', 'sniper_t5000', 'sniper_trg42', 'sniper_mrad',
  'dmr_m1a', 'dmr_mk20', 'battle_fal', 'revolver_bhawk', 'revolver_raitei', 'smg_kb'];
export const MELEE_GLB_KINDS = ['karambit', 'sledge'];   // tools/blender/melee.py -> public/models/melee/<kind>.glb (named materials, no bake)
// attachment GLBs (tools/blender/mods.py -> public/models/mods/<model>[_<variant>].glb): one node whose origin is the mount point
export const MOD_GLB_NAMES = ['barrel_short', 'barrel_long', 'barrel_match',
  'pg_std', 'pg_ergo', 'pg_cqb', 'pg_rubber', 'pg_heavy', 'pg_thumb',
  'stk_adj', 'stk_adj_skel', 'stk_adj_cqb', 'stk_adj_cheek', 'stk_fixed', 'stk_fixed_pad', 'stk_heavy', 'stk_heavy_mono', 'stk_fold', 'stk_pistol',
  'vgrip', 'vgrip_basic', 'vgrip_heavy', 'vgrip_bipod', 'stubby', 'agrip', 'agrip_half', 'hstop'];
// first-person gloved hands / forearms (public/models/arms/<pose>.glb): mesh node 'hand' at the origin = the gripped axis centre
export const ARM_POSES = ['r_rifle', 'r_pistol', 'r_knife', 'r_karambit', 'r_karambit_spin', 'r_karambit_pinky', 'l_pistol_support', 'l_handguard', 'l_foregrip', 'l_pump', 'l_free', 'l_mag'];
const ALIAS = { battle: 'battle_mk17' };   // kinds without their own file (items always name a variant)
export const WEAPON_MODELS_EVENT = 'gz-weapon-models';

const cache = new Map();   // kind -> loaded glTF scene (never added to a scene; cloned per use)
let pending = null;
let gen = 0;               // bumps every time new models land (cheap "did anything change" signature)

/** Geometry of the loaded GLBs: every gun clone uses the same one, so it is never freed with a single gun (weapons.js disposeModel). */
export const sharedGeometry = new WeakSet();   // not userData: geometry.clone() hands userData on to the copies

function prep(scene) {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false; o.receiveShadow = false;
    sharedGeometry.add(o.geometry);
    const m = o.material;
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m?.[k]) m[k].anisotropy = 8;
  });
  scene.updateMatrixWorld(true);
}

/** Start loading every weapon model (idempotent). Resolves when all settled. */
export function preloadWeaponModels() {
  if (pending) return pending;
  if (typeof window === 'undefined') return (pending = Promise.resolve());
  const loader = new GLTFLoader();
  const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
  const files = [...GLB_KINDS.map((k) => [k, `weapons/${k}`]), ...MELEE_GLB_KINDS.map((k) => ['melee:' + k, `melee/${k}`]),
    ...MOD_GLB_NAMES.map((k) => ['mod:' + k, `mods/${k}`]), ...ARM_POSES.map((k) => ['arm:' + k, `arms/${k}`])];
  pending = Promise.all(files.map(([k, f]) => loader.loadAsync(`${base}models/${f}.glb`)
    .then((g) => { prep(g.scene); cache.set(k, g.scene); })
    .catch((e) => console.warn('[weapon-models] fallback to procedural for', k, e?.message || e))))
    .then(() => {
      gen++;
      window.dispatchEvent(new CustomEvent(WEAPON_MODELS_EVENT, { detail: [...cache.keys()] }));
    });
  return pending;
}

/** Cached glTF scene for a gun kind, or null while loading / on failure (use the procedural model). */
export function getWeaponGLB(kind) { return cache.get(kind) || cache.get(ALIAS[kind]) || null; }

/** Changes whenever models finish loading — mix into rebuild signatures. */
export function weaponModelsGen() { return gen; }

/** Cached glTF scene for a melee kind (null while loading / on failure). */
export function getMeleeGLB(kind) { return cache.get('melee:' + kind) || null; }

preloadWeaponModels();

/** Cached glTF scene for an attachment (item model + '_' + variant), null while loading / on failure. */
export function getModGLB(name) { return cache.get('mod:' + name) || null; }

/** Cached glTF scene for a first-person hand pose (null while loading / on failure → box arms). */
export function getArmGLB(pose) { return cache.get('arm:' + pose) || null; }
