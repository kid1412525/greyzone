// The gear models on the people of the game. Loaded only when somebody is about to be seen with gear (import() in src/chars/view.js):
// the files of the pieces worn are fetched, laid on the clothes in a worker (dress.js) and drawn as skinned meshes with the bones of bones.js.
// Looks only: the hit shapes, rig.worn and the poses of bots stay those of the old outfit.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GEAR_FILES } from './files.js';
import { GearBones } from './bones.js';
import { slim, nape, tuck, HIGH } from './fit.js';
import { LIGHT } from '../assets.js';

const BASE = ((import.meta.env && import.meta.env.BASE_URL) || '/') + 'models/gear/';
/** Tiers: 0 close up (lobby, detail), 1 in a raid near, 2 further off. [file, which copy in it, longest side of a bent triangle] */
const TIER = [['', 0, 0.022], ['_lo', 0, 0.05], ['_lo', 1, 0.1]];
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), files = new Map();

const V = new THREE.Vector3(), N3 = new THREE.Matrix3();
/** Plain arrays of a mesh of the file, its quantization undone. */
function plain(o) {
  const g = o.geometry, n = g.attributes.position.count, p = new Float32Array(n * 3), nn = new Float32Array(n * 3), uv = new Float32Array(n * 2); N3.getNormalMatrix(o.matrixWorld);
  for (let i = 0; i < n; i++) { V.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(p, i * 3); V.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(N3).normalize().toArray(nn, i * 3); uv[i * 2] = g.attributes.uv.getX(i); uv[i * 2 + 1] = g.attributes.uv.getY(i); }
  return { p, n: nn, uv, I: Uint32Array.from(g.index.array) };
}
/** The picture may be stored quantized: its transform is put into the uv (all three pictures of a piece share it). */
function straighten(q, map) { if (!map) return; map.updateMatrix(); const m = map.matrix.elements; for (let i = 0; i < q.uv.length; i += 2) { const u = q.uv[i], v = q.uv[i + 1]; q.uv[i] = m[0] * u + m[3] * v + m[6]; q.uv[i + 1] = m[1] * u + m[4] * v + m[7]; } }
/** The light of rooms on the pieces, as on the clothes (charMaterial in assets.js). */
function lit(m) {
  m.onBeforeCompile = (s) => { LIGHT.patch?.(s); };
  m.customProgramCacheKey = () => 'gz-gear';
  for (const t of [m.map, m.normalMap, m.roughnessMap, m.aoMap]) if (t) { t.offset.set(0, 0); t.repeat.set(1, 1); t.rotation = 0; t.anisotropy = 4; }
  return m;
}
/** One file → its copies [{ p, n, uv, I }] and their material. */
export function gearFile(id, lo) {
  const key = id + lo; let q = files.get(key);
  if (!q) {
    q = loader.loadAsync(`${BASE}${id}${lo}.glb?v=${GEAR_FILES[id][lo ? 1 : 0]}`).then((g) => {
      const meshes = []; let mat = null; g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => { if (!o.isMesh) return; const k = /__(\d)/.exec(o.name) || /__(\d)/.exec(o.parent?.name || ''); const m = plain(o); straighten(m, o.material.map); meshes[k ? +k[1] : 0] = m; mat ||= o.material; });
      return { meshes, mat: lit(mat) };
    });
    files.set(key, q); q.catch(() => files.delete(key));
  }
  return q;
}

// ---------------------------------------------------------------- the worker
let worker = null, jobs = 0; const waiting = new Map();
function ask(msg) {
  if (!worker) {
    worker = new Worker(new URL('./fit.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => { const w = waiting.get(e.data.job); waiting.delete(e.data.job); if (e.data.error) w?.no(new Error(e.data.error)); else w?.ok(e.data.r); };
    worker.onerror = (e) => { for (const w of waiting.values()) w.no(new Error(e.message)); waiting.clear(); worker = null; };
  }
  return new Promise((ok, no) => { const job = ++jobs; waiting.set(job, { ok, no }); worker.postMessage({ ...msg, job }); });
}

// ---------------------------------------------------------------- fitted sets, shared by everybody who wears the same
const sets = new Map(), SPARE = 24;   // unused sets kept for the next one who wears it
export const stats = { fits: 0, ms: 0 };
function trim() { let spare = 0; for (const [k, s] of [...sets].reverse()) if (!s.refs && s.done && ++spare > SPARE) { for (const m of s.meshes) m.geometry.dispose(); sets.delete(k); } }
/** key: clothes + ids. bare(): the clothes at rest { p, I, si, sw }. */
export function gearSet(key, ids, tier, bare) {
  const k = `${tier}|${key}`; let s = sets.get(k);
  if (!s) {
    sets.set(k, (s = { refs: 0, done: false, meshes: [] }));
    const [lo, copy, most] = TIER[tier];
    s.ready = Promise.all(ids.map((id) => gearFile(id, lo))).then(async (F) => {
      const t = performance.now(), r = await ask({ bare: bare(), pieces: ids.map((id, i) => ({ id, ...F[i].meshes[copy] })), most }); stats.fits++; stats.ms += performance.now() - t;
      s.meshes = r.pieces.map((q, i) => {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q.n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(q.uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(q.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(q.sw, 4, true)); g.setIndex(new THREE.BufferAttribute(q.I, 1));
        return { id: q.id, geometry: g, material: F[i].mat };
      });
      s.back = r.back; s.caps = r.caps; s.depth = r.depth; s.done = true; trim(); return s;
    });
    s.ready.catch((e) => { console.warn('[gear]', ids.join('+'), e.message || e); sets.delete(k); });
  }
  sets.delete(k); sets.set(k, s);   // newest last
  return s;
}

/** What the models change on the clothes themselves: sleeves drawn in below shoulder plates, hair put away under a helmet or into a high collar. */
export function clothes(g, ids, caps, b) {
  const p = g.attributes.position.array, si = g.attributes.skinIndex.array;
  if (caps) { const part = caps.part; part.tier = caps.tier; slim(p, si, g.attributes.skinWeight.array, b, {}, [{ P: caps.P, part }]); }
  if (ids.some((i) => i.startsWith('hm_'))) nape(p, si); else if (ids.some((i) => HIGH.has(i))) tuck(p, si);
}

/** The meshes of one person. */
export class Worn {
  constructor(rig, root, set, ids, sphere) {
    this.set = set; set.refs++; this.bones = new GearBones(rig, { pack: ids.find((i) => i.startsWith('bp_')) || '', back: set.back }); this.group = new THREE.Group(); this.group.name = 'gear';
    for (const q of set.meshes) { const m = new THREE.SkinnedMesh(q.geometry, q.material); m.name = q.id; m.bindMode = THREE.DetachedBindMode; m.bind(this.bones.skeleton, new THREE.Matrix4()); m.boundingSphere = sphere; m.receiveShadow = true; m.raycast = () => {}; m.userData.noHit = true; this.group.add(m); }
    root.add(this.group);
  }
  show(on, shadow) { this.group.visible = on; for (const m of this.group.children) m.castShadow = shadow; }
  update() { if (this.group.visible) this.bones.update(); }
  dispose() { this.group.removeFromParent(); this.bones.skeleton.dispose(); this.set.refs--; trim(); }
}
