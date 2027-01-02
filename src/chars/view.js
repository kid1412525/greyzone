// ============================================================
// GREYZONE — people: one person on the map. Ties a bot (src/bots.js) to a body: outfit, distance levels, pose, death.
// The simple shapes the hit test works with (bot-hit.js) keep their sizes; they follow the bones and are never drawn.
// ============================================================
import * as THREE from 'three';
import { GRIPS } from './grips.js';
import { DATA, CharAtlas, loadMore, mergeParts, mergeSteps } from './assets.js';
import { Rig, B, N, clamp } from './rig.js';
import { Pose, GUN } from './pose.js';
import { Ragdoll } from './ragdoll.js';
import { outfit } from './wardrobe.js';
import { ITEMS } from '../items.js';
import { warmUp } from '../warm.js';

const V3 = THREE.Vector3, _v = new V3(), _w = new V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
let atlas = null;
/** The picture atlas of the page (one renderer draws the maps and the hideout). */
export function charAtlas(renderer, low = false) { const size = low ? 2048 : 4096; if (!low && fine < 0) { fine = 0; loadMore('guns0').then(() => { fine = 1; }).catch(() => { fine = -1; }); } if (!atlas || atlas.r !== renderer) { atlas?.dispose(); atlas = new CharAtlas(renderer, size); for (const f of waiting.splice(0)) f(); } return atlas; }
const waiting = []; let fine = -1;   // weapons for close up come in a file of their own: -1 not asked for (「低」 never does), 0 on the way, 1 there

/** The card's programs for people in the light of this scene, built before anybody is seen (see src/warm.js). Costs nothing when the light is the same as last time. */
let warmKey = '', warming = Promise.resolve(null);
export function warmPeople(game) {
  if (!atlas || !DATA.ready || !game.composer) return warming; const l = []; game.scene.traverseVisible((o) => { if (o.isLight) l.push(o.type[0] + (o.castShadow ? 's' : '')); }); const key = [atlas.size, l.sort().join(''), game.scene.environment?.image?.height, !!game.scene.fog, game.renderer.shadowMap.enabled, game.renderer.shadowMap.type].join('|'); if (key === warmKey) return warming; warmKey = key;
  const g = new THREE.BufferGeometry(), at = (k, A, n, norm) => g.setAttribute(k, new THREE.BufferAttribute(A, n, norm)); at('position', new Float32Array(9), 3); at('normal', new Int8Array([0, 0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0]), 4, true); at('uv', new Float32Array(6), 2); at('tint', new Uint8Array(12).fill(128), 4, true); at('wear', new Uint8Array(12).fill(200), 4, true); at('skinIndex', new Uint8Array(12), 4); at('skinWeight', new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0]), 4, true); g.setIndex([0, 1, 2]);
  const rig = new Rig(), S = (atlas.size > 2048 ? atlas.mats.flat() : atlas.mats[1]).map((m) => { const s = new THREE.SkinnedMesh(g, m); s.bindMode = THREE.DetachedBindMode; s.bind(rig.skeleton, new THREE.Matrix4()); s.frustumCulled = false; s.boundingSphere = new THREE.Sphere(new V3(0, 0.9, 0), 1.9); s.castShadow = s.receiveShadow = true; return s; });
  const t = new THREE.WebGLRenderTarget(8, 8, { type: game.composer.renderTarget1.texture.type, depthTexture: new THREE.DepthTexture(8, 8, THREE.UnsignedIntType) });
  // built on the side first, then a few frames in the real scene: the programs for shadows go by the lamps counted last, so only the real frame asks for the right ones
  const frame = () => new Promise((q) => { let d = false; const f = () => { if (!d) { d = true; q(); } }; requestAnimationFrame(f); setTimeout(f, 200); }), real = async (log) => { try { while (game.settling?.hold) await frame(); for (const s of S) { s.visible = true; game.scene.add(s); await frame(); await frame(); s.removeFromParent(); } } finally { for (const s of S) s.removeFromParent(); } return log; };
  return (warming = warmUp(game.renderer, game.scene, game.camera, S, t).then(real).catch((e) => { console.warn('[warm people]', e?.message || e); return null; }).finally(() => { g.dispose(); rig.skeleton.dispose(); }));
}

// merged geometry of an outfit, shared by everybody who wears it
const wear = new Map();
/** Slices of the trunk: bone, from, to (height in the rest pose). */
const SLABS = [[B.spine, 0.99, 1.13], [B.spine1, 1.13, 1.28], [B.spine2, 1.28, 1.42]];
class Wear {
  constructor(list, key, mod) { this.list = list; this.key = key; this.mod = mod; this.g = []; this.refs = 0; this.cells = [...new Set(list.map((o) => o.tex || DATA.J.parts[o.part]?.tex).filter(Boolean))]; }
  level(l) { if (!l && this.g[0] && this.coarse && fine > 0) { this.g[0].dispose(); this.g[0] = null; } if (!this.g[l]) { if (!l) this.coarse = fine < 1; this.g[l] = mergeParts(atlas, this.list, l); this.mod?.(this.g[l]); if (this.refs) this.hold(1); } return this.g[l]; }
  /** The shape for this level if it is there; otherwise it is made bit by bit in the next frames and the best one there is comes back. */
  soon(l) { const old = l ? null : this.g[0], stale = old && this.coarse && fine > 0; if (this.g[l] && !stale) return this.g[l]; if (l === 2) return this.level(2); if (!(this.wait ||= new Set()).has(l)) { this.wait.add(l); const w = this, job = (function* () { const c = fine < 1, g = yield* mergeSteps(atlas, w.list, l); w.wait.delete(l); if (!w.refs) { g.dispose(); return; } w.mod?.(g); if (!l) w.coarse = c; w.g[l]?.dispose(); w.g[l] = g; w.hold(1); })(); job.near = () => (w.at || 60) + (l ? 0 : 0.5); atlas.later(job); } return this.g[l] || (l ? this.g[0] || this.g[2] : this.g[1] || this.g[2]) || this.level(2); }
  /** The shape for afar, joined bit by bit before anything else; then calls f. */
  first(f) { (this.calls ||= []).push(f); if (this.calls.length > 1) return; const w = this, job = (function* () { const g = yield* mergeSteps(atlas, w.list, 2); if (!w.refs || w.g[2]) g.dispose(); else { w.mod?.(g); w.g[2] = g; w.hold(1); } const L = w.calls; w.calls = null; if (w.refs) for (const q of L) { yield; q(); } })(); job.near = () => -2; atlas.later(job); }
  /** Distance of the nearest person who wears it, for the order of the work. */
  seen(d) { const t = performance.now(); if (d < (this.at ?? 1e9) || t - this.seenAt > 400) { this.at = d; this.seenAt = t; } }
  /** All pictures there? */
  ready() { for (const c of this.cells) { const q = atlas.cells.get(c); if (q && !q.ok) return false; } return true; }
  /** How far the clothes stick out in the rest pose: hollow of the right shoulder (where a stock lies), chest and back (pack), and what sits on the head: half width, front, back above the eyes (top) and beside the jaw (jaw), from the head bone. */
  depth(l) {
    if (this.d) return this.d; const g = this.level(l).attributes, p = g.position.array, si = g.skinIndex.array, a = [], b = [], c = [], H = [[], [], [], [], []], T = SLABS.map(() => [[], []]), K = [[], [], []], L = []; for (let i = 0, n = p.length / 3; i < n; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], k = si[i * 4]; if (k === B.head && y > 1.52 && y < 1.90) { H[4].push(y); const o = y > 1.665 ? 0 : y < 1.625 ? 2 : -1; if (o >= 0) { H[o].push(Math.abs(x)); H[o + 1].push(z); } continue; } if (z < -0.08 && y > 1.10 && y < 1.44 && x > -0.13 && x < 0.13 && (k < 4 || k === B.bag)) c.push(-z); if (z < 0.03 || y > 1.45 || y < 1.05 || (k > 11 && k !== B.rUpSw) || k === B.neck || k === B.head) continue; if (x > -0.150 && x < -0.080 && y > 1.340 && y < 1.420) a.push(z); else if (x > -0.13 && x < 0.13 && y < 1.32) b.push(z); } this.hull(p, si, T, K, L);
    const q = (v, k, d) => (v.length ? v.sort((x, y) => x - y)[Math.min(v.length - 1, Math.floor(v.length * k))] : d); const on = (o) => ({ x: q(H[o], 0.94, 0.09), f: q(H[o + 1], 0.95, 0.10), b: q(H[o + 1], 0.04, -0.09) }); return (this.d = { ...this.box, top: { ...on(0), y: q(H[4], 0.997, 1.80) }, jaw: on(2), pocket: q(a, 0.85, 0.095), chest: q(b, 0.97, 0.13), back: q(c, 0.97, 0.14) });
  }
  /** The trunk in slices (half width, front, back), what is carried on the back (a box) and the girth of the thighs with everything that is strapped to them: for the hit test. */
  hull(p, si, T, K, L) {
    const q = (v, k) => v.sort((x, y) => x - y)[Math.min(v.length - 1, Math.floor(v.length * k))]; for (let i = 0, n = p.length / 3; i < n; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], k = si[i * 4]; if (y > 2) continue; if ((k === B.lThigh || k === B.rThigh) && y > 0.56 && y < 0.76) { L.push(Math.hypot(Math.abs(x) - 0.114, z + 0.016)); continue; } if (k > 3 && k !== B.bag) continue; if (k === B.bag || z < -0.165) { K[0].push(Math.abs(x)); K[1].push(y); K[2].push(z); if (k === B.bag) continue; } const s = SLABS.findIndex((e) => y >= e[1] && y < e[2]); if (s >= 0) { T[s][0].push(Math.abs(x)); T[s][1].push(Math.max(-0.165, z)); } }
    this.box = { slabs: T.map(([x, z]) => (x.length > 7 ? [q(x, 0.93), q(z, 0.95), q(z, 0.05)] : null)), pack: K[0].length > 11 && q(K[2], 0.05) < -0.19 ? { x: q(K[0], 0.90), y0: q(K[1], 0.05), y1: q(K[1], 0.95), z: q(K[2], 0.05) } : null, thigh: L.length > 7 ? q(L, 0.55) : 0 };
  }
  hold(n) { for (const c of this.cells) { const q = atlas.cells.get(c); if (q) { q.refs = Math.max(0, q.refs + (n > 0 && !this.held?.has(c) ? 1 : n < 0 && this.held?.has(c) ? -1 : 0)); (this.held ||= new Set())[n > 0 ? 'add' : 'delete'](c); } } }
  use() { this.refs++; return this; }
  drop() { if (--this.refs <= 0) { this.hold(-1); for (const g of this.g) g?.dispose(); wear.delete(this.key); } }
}
const wearOf = (list, tag = '', mod = null) => { const k = tag + JSON.stringify(list); let w = wear.get(k); if (!w) wear.set(k, w = new Wear(list, k, mod)); return w.use(); };
let G3 = null, G3load = null;   // src/chars/gear/wear3d.js, fetched when somebody with gear is first seen
/** The clothes at rest, for the gear to be laid on. */
const bareOf = (list) => { const g = mergeParts(atlas, list, 1), a = g.attributes, q = { p: Float32Array.from(a.position.array), I: Uint32Array.from(g.index.array), si: Uint8Array.from(a.skinIndex.array), sw: Uint8Array.from(a.skinWeight.array) }; g.dispose(); return q; };
/** The list with the weapon in the hands. */
const armed = (list, gun) => (gun ? [...list, { part: gun.part, units: 1, tint: { 8: [0.02, 0.022, 0.025] } }, ...(GRIPS[gun.kind]?.port ? [gun.long ? { part: 'g_shell', tex: 'kit', tint: { 1: [0.105, 0.012, 0.010], 2: [0.30, 0.20, 0.07] } } : { part: 'g_loader', tex: 'kit', tint: { 1: [0.26, 0.15, 0.07], 2: [0.30, 0.20, 0.07], 3: [0.03, 0.03, 0.032] } }] : [])] : list);

const holds = new Map();
/** Where the hands and the shoulder go on a weapon (guns.mjs), plus its light model. */
export function gunOf(item) {
  const d = ITEMS[item?.id] || item || {}, H = DATA.J.holds; let k = d.glb && H[d.glb] ? d.glb : d.model; if (k === 'battle') k = 'battle_mk17'; if (!H[k]) k = { pistol: 'pistol', revolver: 'revolver' }[d.model] || 'rifle';
  let h = holds.get(k); if (!h) { const o = H[k], v = (a) => (a ? new V3(...a) : null); holds.set(k, h = { ...GUN, ...o, grip: v(o.grip), fore: v(o.fore) || GUN.fore, butt: v(o.butt), sight: v(o.sight), muzzle: v(o.muzzle), mag: v(o.mag), kind: k, part: 'g_' + k }); } return h;
}

export class CharView {
  /** o: { root, list (outfit without the weapon), gun (weapon item or null), bind, shape (build, see Rig.broad), style (habits, see pose.js), soft (may come into view a few frames later: joining the clothes takes up to 10 ms) } */
  constructor(o) {
    this.root = o.root; this.rig = new Rig(DATA.J['bind_' + o.bind] || undefined, o.shape); this.pose = new Pose(this.rig, o.style); this.pose.bulk = o.bind === 'eva' ? 1 : 0; this.lod = -1; this.soft = !!o.soft; this.spots = []; this.own = []; this.act = null; this.skip = Math.random() * 4 | 0; this.showcase = !!o.showcase; this.tier = -1;
    const m = this.mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), atlas.mat); m.name = 'char'; m.bindMode = THREE.DetachedBindMode; m.bind(this.rig.skeleton, new THREE.Matrix4()); m.boundingSphere = new THREE.Sphere(new V3(0, 0.9, 0), 1.9); m.castShadow = m.receiveShadow = true; this.root.add(m); this.dress(o.list, o.gun, o.gear);
  }
  dress(list, gun, gear = null) { this.gun = gun ? gunOf(gun) : null; const w = wearOf(armed(list, this.gun)); this.dropGear(); this.wear?.drop(); this.wear = this.full = w; this.gear = gear; this.freeOwn(); const l = this.lod < 0 ? 2 : this.lod; this.lod = -1;
    if (this.soft && !w.g[2]) { this.late = true; this.mesh.visible = false; w.first(() => { if (this.wear === w) this.fit(l); }); } else this.fit(l); }
  /** Puts the finished shape on. */
  fit(l) { this.late = false; this.mesh.visible = true; this.level(l); const w = this.wear, d = this.rig.worn = w.depth(2), S = this.rig.shape, k = S ? S.chest[1] : 1; this.pose.pocket.set(-0.112 * (S ? (1 + S.wide) / 2 : 1), 1.378, d.pocket * k); this.pose.press = Math.max(0, d.chest * k - 0.145); this.pose.packT = Math.max(0, d.back * k - 0.150); }
  level(l, dim = this.dim) { if (this.late) return; const g = this.wear.soon(l); if (l === this.lod && g === this.base && dim === this.dim) return; this.lod = l; this.dim = dim; this.base = g; if (this.own[l] && this.own[l].from !== g) { this.own[l].dispose(); this.own[l] = null; } this.mesh.geometry = this.spots.length ? (this.own[l] ||= this.stain(g)) : g; const m = atlas.mats[g.lod > 1 || this.dim || atlas.size <= 2048 ? 1 : 0]; this.mesh.material = g.groups.length ? m : m[0]; }
  freeOwn() { for (const g of this.own) g?.dispose(); this.own = []; }
  /** Copy of a geometry with its own colours (blood); everything else stays shared. */
  stain(g) { const n = new THREE.BufferGeometry(); n.from = g; for (const k in g.attributes) n.setAttribute(k, k === 'tint' ? g.attributes.tint.clone() : g.attributes[k]); n.setIndex(g.index); n.boundingSphere = g.boundingSphere; n.groups = g.groups; n.lod = g.lod; for (const s of this.spots) paint(n, s); return n; }
  /** Bullet wound: p in the world, next to the body. */
  wound(p, r = 0.085) {
    const { P, D, b } = this.rig; this.root.updateWorldMatrix(true, false); _v.copy(p).applyMatrix4(_m.copy(this.root.matrixWorld).invert()); let best = 0, bd = 9; for (const [i, j] of [[0, 3], [3, 4], [4, 5], [5, 5], [7, 8], [8, 9], [11, 12], [12, 13], [14, 15], [15, 16], [18, 19], [19, 20]]) { _w.copy(P[j]).sub(P[i]); const l = _w.lengthSq() || 1, t = clamp(_v.clone().sub(P[i]).dot(_w) / l, 0, 1), d = _w.multiplyScalar(t).add(P[i]).distanceTo(_v) - (i === 0 ? 0.07 : i === 5 ? 0.06 : 0); if (d < bd) { bd = d; best = i === 0 ? (t < 0.3 ? 0 : t < 0.6 ? 1 : t < 0.85 ? 2 : 3) : i; } }
    const s = { p: _v.sub(P[best]).applyQuaternion(_q.copy(D[best]).invert()).add(b[best]).toArray(), r: r * (0.8 + Math.random() * 0.5) }; this.spots.push(s); if (this.spots.length > 24) return; if (this.spots.length === 1) { const l = this.lod; this.lod = -1; this.level(l); } else for (const g of this.own) if (g) { paint(g, s); g.attributes.tint.needsUpdate = true; }
  }
  /** Level for this distance. Bodies on the ground need it too: they are walked up to and searched. */
  /** The finest shape within 13 m, the coarsest never within 40 m, threads and folds (dim: without) within 17 m, where they are a pixel wide; a little slack on the way out so nobody flickers between two. The finer one is made ready before it is needed. */
  detail(dist, low, rank = 0) { if (this.late) return; const l = this.lod, W = this.wear; W.seen(dist); if (dist < 60) W.soon(1); if (!low && dist < 30 && rank < 20) W.soon(0);
    this.level(low ? (dist < 15 && rank < 12 ? 1 : 2) : dist < (l === 0 ? 15 : 13) && rank < (l === 0 ? 16 : 14) ? 0 : dist < 15 || (dist < (l === 1 ? 44 : 40) && rank < 26) ? 1 : 2, dist > (this.dim ? 15.5 : 17)); this.mesh.castShadow = dist < 60; if (this.gear) this.gearStep(dist, low, rank); }
  /** The models of the gear (src/chars/gear): in full on the lobby figure, lighter ones near by in a raid, none further off — there the old merged shapes are drawn with the body, in one call.
   *  rig.worn (hit shapes) and the poses of bots are not touched. */
  gearStep(dist, low, rank) {
    const was = this.tier, tier = this.showcase ? 0 : low ? (dist < (was > 0 ? 13 : 11) && rank < 6 ? 2 : -1) : dist < (was === 1 ? 13 : 11) && rank < 6 ? 1 : dist < (was > 0 ? 28 : 25) && rank < 12 ? 2 : -1;
    this.gearPending = false; if (tier < 0) { this.gearOff(); return; }
    if (!G3) { this.gearPending = true; G3load ||= import('./gear/wear3d.js').then((m) => { G3 = m; }).catch((e) => { G3load = null; console.warn('[gear]', e); }); return; }
    // the names under which the fitted set and the clothes are kept are written once per outfit, not in every frame
    let g = this.names; if (g?.of !== this.gear) { const tag = `${this.gear.ids}|${this.rig.b[B.lUp].toArray().map((x) => x.toFixed(3))}|`; g = this.names = { of: this.gear, tag, key: tag + JSON.stringify(this.gear.list) }; }
    const { ids, list } = this.gear, { tag } = g, set = G3.gearSet(g.key, ids, tier, () => bareOf(list));
    if (!set.done) { this.gearPending = true; return; }
    const l = this.lod; if (this.lean?.tag !== tag) { const b = this.rig.b, caps = set.caps; this.lean?.w.drop(); this.lean = { tag, w: wearOf(armed(list, this.gun), tag, (g) => G3.clothes(g, ids, caps, b)) }; }
    const w = this.lean.w; w.seen(dist); w.soon(l); if (!w.g[l]) { this.gearPending = true; return; }
    if (this.worn?.set !== set) { this.worn?.dispose(); this.worn = new G3.Worn(this.rig, this.root, set, ids, this.mesh.boundingSphere); this.wear = null; }
    const on = this.wear === w; this.tier = tier; this.worn.show(true, this.showcase || (tier < 2 && dist < 10));
    if (!on) { this.wear = w; this.freeOwn(); this.lod = -1; this.level(l); this.worn.update(); if (this.showcase) { const [a, b, c] = set.depth; this.pose.pocket.z = Math.max(this.pose.pocket.z, a * 1.01); this.pose.press = Math.max(this.pose.press, b - 0.145, Math.min(0.075, c - 0.160)); } }
  }
  gearOff() { this.tier = -1; if (this.wear === this.full || !this.worn) return; this.worn.show(false, false); const l = this.lod; this.wear = this.full; this.freeOwn(); this.lod = -1; this.level(l); }
  dropGear() { this.tier = -1; this.worn?.dispose(); this.worn = null; this.lean?.w.drop(); this.lean = null; if (this.full) this.wear = this.full; }
  /** s: see Pose.step. dist: metres to the camera, already corrected for the zoom. rank: place in the order of distance (only the nearest few get the full figure). */
  step(dt, s, dist, low = false, rank = 0) {
    this.detail(dist, low, rank); if (this.rag) { this.rag.step(dt); this.worn?.update(); return; } s.gun = this.gun; if (!this.gun) s.free = true;
    // far away people are posed every second or third frame
    this.acc = (this.acc || 0) + dt; const every = dist > 80 ? 3 : dist > 45 ? 2 : 1; if (++this.skip % every) return; const h = Math.min(0.1, this.acc); this.acc = 0; if (this.act) { this.act.t += h; if (this.act.t >= this.act.dur) this.act = null; } s.act = this.act; const n = h > 0.034 ? Math.ceil(h / 0.034) : 1; for (let i = 0; i < n; i++) this.pose.step(h / n, s);
    if (this.rise) { const r = this.rise, k = (r.t += h) / 0.9; if (k >= 1) this.rise = null; else { const e = k * k * (3 - 2 * k), R = this.rig; for (let i = 0; i < N; i++) { R.P[i].lerpVectors(r.P[i], _v.copy(R.P[i]), e); R.D[i].copy(_q.copy(r.D[i]).slerp(R.D[i], e)); } R.matrices(); } }
    this.worn?.update();
  }
  /** Falls down. world as in Ragdoll; push / vel in the world. */
  fall(world, push, part, vel = { x: 0, y: 0, z: 0 }) { if (this.rag) return; const cy = Math.cos(world.yaw), sy = Math.sin(world.yaw), k = 1 / (world.scale || 1), L = (v) => ({ x: (v.x * cy - v.z * sy) * k, y: v.y * k, z: (v.x * sy + v.z * cy) * k }); if (this.pose.fresh) this.pose.step(1 / 60, { ...world, vx: 0, vz: 0, gun: this.gun, free: !this.gun }); this.pose.gun = this.gun; this.rag = new Ragdoll(this.pose, world, L(push), part, L(vel)); this.mesh.boundingSphere.radius = 2.6; }
  /** Back on the feet: from where the body lies to the standing pose. dx, dz, dyaw: how far the root moved (model space of the old root). */
  getUp(old, now) { const R = this.rig; if (!this.rag) return; const q = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), old.yaw - now.yaw), d = new V3(old.x - now.x, old.y - now.y, old.z - now.z).applyAxisAngle(new V3(0, 1, 0), -now.yaw); this.rise = { t: 0, P: R.P.map((p) => p.clone().applyQuaternion(q).add(d)), D: R.D.map((e) => q.clone().multiply(e)) }; this.rag = null; this.pose.fresh = true; this.pose.foreZ = null; }
  /** World position of a bone. */
  world(b, o = new V3()) { this.root.updateWorldMatrix(true, false); return o.copy(this.rig.P[b]).applyMatrix4(this.root.matrixWorld); }
  /** World position of a point of the weapon that is drawn: muzzle | eject. null without a weapon. */
  gunPoint(k, o = new V3()) { const G = this.gun; if (!G) return null; if (k === 'eject') o.set(0.022, (G.grip?.y ?? 0) + 0.075, (G.grip?.z ?? 0) - (G.long ? 0.085 : 0.03)); else if (G.muzzle) o.copy(G.muzzle); else return null; this.root.updateWorldMatrix(true, false); return o.applyQuaternion(this.rig.D[B.gun]).add(this.rig.P[B.gun]).applyMatrix4(this.root.matrixWorld); }
  play(type, dur) { this.act = { type, t: 0, dur }; }
  dispose() { this.dropGear(); this.wear?.drop(); this.wear = null; this.freeOwn(); this.rig.skeleton.dispose(); this.mesh.removeFromParent(); }
}
/** A figure that does not move (things of the map: empty suits). points: joints as in ragdoll.js, model space. Returns a THREE.LOD that fills itself once the atlas exists; dispose() gives the pictures back. */
export function stillFigure({ list, bind, points, far = [5, 16] }) {
  const L = new THREE.LOD(); let w = null, gone = false; L.dispose = () => { gone = true; w?.drop(); for (const e of L.levels) e.object.geometry.dispose(); L.removeFromParent(); };
  const make = () => {
    if (gone) return; const rig = new Rig(DATA.J['bind_' + bind] || undefined), pose = new Pose(rig); pose.bulk = bind === 'eva' ? 1 : 0; pose.step(1 / 60, { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, free: true }); const r = new Ragdoll(pose, { x: 0, y: 0, z: 0, yaw: 0, ground: () => 0 }, { x: 0, y: 0, z: 0 }, 'thorax', { x: 0, y: 0, z: 0 }); r.put(points.p, points.hang ? -0.5 : 0, points.feet);
    w = wearOf(list); const m = rig.m; for (let l = 0; l < 3; l++) { const g = w.level(l), n = g.attributes.position.count, P = g.attributes.position.array, N = g.attributes.normal, I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array, p = new Float32Array(n * 3), q = new Int8Array(n * 4); for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N.getX(i), b = N.getY(i), c = N.getZ(i); let u = 0, v = 0, t = 0, d = 0, e = 0, f = 0; for (let j = 0; j < 4; j++) { const k = W[i * 4 + j] / 255, o = I[i * 4 + j] * 16; if (!k) continue; u += k * (m[o] * x + m[o + 4] * y + m[o + 8] * z + m[o + 12]); v += k * (m[o + 1] * x + m[o + 5] * y + m[o + 9] * z + m[o + 13]); t += k * (m[o + 2] * x + m[o + 6] * y + m[o + 10] * z + m[o + 14]); d += k * (m[o] * a + m[o + 4] * b + m[o + 8] * c); e += k * (m[o + 1] * a + m[o + 5] * b + m[o + 9] * c); f += k * (m[o + 2] * a + m[o + 6] * b + m[o + 10] * c); } p[i * 3] = u; p[i * 3 + 1] = v; p[i * 3 + 2] = t; const h = 127 / (Math.hypot(d, e, f) || 1); q[i * 4] = d * h; q[i * 4 + 1] = e * h; q[i * 4 + 2] = f * h; }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(q, 4, true)); G.setAttribute('uv', g.attributes.uv.clone()); G.setAttribute('tint', g.attributes.tint.clone()); const life = g.attributes.wear.clone(); for (let i = 1; i < life.array.length; i += 4) life.array[i] = 0; G.setAttribute('wear', life); G.setIndex(g.index.clone()); G.groups = g.groups; G.computeBoundingSphere(); const mt = atlas.mats[l > 1 || atlas.size <= 2048 ? 1 : 0], M = new THREE.Mesh(G, g.groups.length ? mt : mt[0]); M.name = 'suit'; M.castShadow = l < 2; M.receiveShadow = true; L.addLevel(M, l ? far[l - 1] : 0); } rig.skeleton.dispose();
  }; if (atlas) make(); else waiting.push(make); return L;
}
/** Blood on the vertices around a point of the rest pose. */
function paint(g, s) { const p = g.attributes.position.array, t = g.attributes.tint.array, [x, y, z] = s.p, R = s.r * 1.5; for (let i = 0, n = p.length / 3; i < n; i++) { const a = p[i * 3] - x, b = p[i * 3 + 1] - y, c = p[i * 3 + 2] - z, d = Math.sqrt(a * a + b * b * 0.7 + c * c); if (d < R) t[i * 4 + 3] = Math.max(t[i * 4 + 3], 255 * (1 - d / R)); } }
export const makeOutfit = outfit;
