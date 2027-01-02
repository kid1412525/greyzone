// ============================================================
// GREYZONE — 除雪隊長「雪崩」 (北方研究施設・構内と車両整備棟): he kept the roads open until there was nobody left to drive on them.
// Fighting style: the blower on his back.
//  • 雪の壁 — he heaps snow up between himself and the enemy: an outline on the ground first, then up to three walls, chest high. They stop
//    rounds (his and yours) and bodies. Every stretch of a wall can be shot away on its own, a grenade takes the lot, and each melts after LIFE s.
//    A wall never closes a way: where it would cut anything off (fits) he builds none, and no snow settles where somebody stands.
//  • 吹雪 — he plants his feet, a fan on the ground fills up, then he blows along it. He does not turn while he does it: step out sideways
//    or get behind anything solid, his own walls too. Who stays in it is pushed back, slowed and worn down (wearDown: it never kills).
//  • 発動機 — the engine on his back can be shot: it dies, whatever he was doing stops, he staggers, and there is no snow for STALL s.
//  • Badly hurt he puts up two walls one after the other.
// Debug: game.bosses.spawnSquad('ndr') on 北方研究施設.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG, COMBAT, steer } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { ITEMS } from './items.js';
import { rand, pick, clamp, damp, lerp } from './utils.js';
import { kitAdd, BONE as B, S3, piece, halo, wearProp, slow, ail, wearDown, hdist, mark, unmark } from './boss-kit.js';
import { PUFF, WISPY, RAGGED } from './fx/puffs.js';

Object.assign(KINDS, {
  b_nadare: {
    name: '除雪隊長「雪崩」', faction: 'scav', hp: 2.4, aim: 0.026, react: [0.24, 0.44], view: 58, color: 0x8a4216, pants: 0x25292c, head: 0x8a6a50,
    weapons: [['w_usas', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_12slug',
    hat: 'helmet', burst: [2, 4], courage: 1, boss: true,
  },
  e_nadare: {
    name: '雪崩の除雪隊員', faction: 'scav', hp: 1.25, aim: 0.030, react: [0.25, 0.5], view: 56, color: 0x4a545c, pants: 0x30363b, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_vk5', 2], ['w_m1014', 1]], armor: [['ar_plate', 2], ['ar_heavy', 1]], helmet: [['hm_ball', 2], ['hm_bump', 1]],
    hat: 'helmet', burst: [3, 6], courage: 0.92,
  },
});
BOSS_KINDS.b_nadare = '雪崩';
BOSS_BAG.ndr = 'bp_nadare';

// Recordings of these names: audio-defs.js. What is here sounds only until they are loaded. One sound for one event.
registerSfx('nd_rev', { prio: 4, reverb: 0.15, gain: 0.35, vary: 0.03, ref: 11, fn(v, t, p) { v.tone(t, { type: 'sine', f: 74 * p, f2: 118 * p, a: 0.3, hold: 0.7, d: 0.4, g: 0.16 }); v.nb(t, { type: 'lowpass', f: 380, a: 0.3, hold: 0.7, d: 0.4, g: 0.07 }); } });
registerSfx('nd_blow', { prio: 5, reverb: 0.15, gain: 0.45, vary: 0.03, ref: 11, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 900 * p, a: 0.15, hold: 1.2, d: 0.4, g: 0.26 }); } });
registerSfx('nd_heap', { prio: 4, reverb: 0.1, gain: 0.45, vary: 0.05, ref: 9, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 420 * p, f2: 160, sweep: 0.3, a: 0.02, d: 0.4, g: 0.35 }); } });
registerSfx('nd_crumble', { prio: 4, reverb: 0.1, gain: 0.45, vary: 0.06, ref: 8, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 1100 * p, f2: 300, sweep: 0.2, a: 0.004, d: 0.26, g: 0.34 }); } });
registerSfx('nd_stall', { prio: 6, reverb: 0.2, gain: 0.5, vary: 0.03, ref: 11, fn(v, t, p) { v.tone(t, { type: 'sine', f: 130 * p, f2: 44, a: 0.002, d: 0.5, g: 0.3 }); v.nb(t, { type: 'lowpass', f: 800, a: 0.002, d: 0.18, g: 0.24 }); } });
registerSfx('nd_start', { prio: 3, reverb: 0.15, gain: 0.3, vary: 0.03, ref: 10, fn(v, t, p) { v.tone(t, { type: 'sine', f: 58 * p, f2: 86 * p, a: 0.15, hold: 0.3, d: 0.3, g: 0.15 }); } });

const V3 = THREE.Vector3, _a = new V3(), _m = new THREE.Matrix4();
const SEG = 5, STEP = 0.72, HIGH = 1.34, DEEP = 0.56, LONG = SEG * STEP / 2 + 0.16, HALF = 0.42;      // a wall: stretches, width of one, height, half its depth, half its length, half of the box of a stretch
const MAXW = 3, LIFE = 14, MELT = 1.5, SEG_HP = 150, HEAP_T = 1.5, RISE_T = 0.9;       // seconds: it stands, it goes, the outline, the building
const REACH = 11, NEAR = 0.9, OPEN = 0.42, FAN_T = 2.0, BLOW_T = 1.8;                  // the fan: how far, from where, half its angle · warning · blowing
const STALL = 7, ENGINE_HP = 4;
const ease = (k) => k * k * (3 - 2 * k);
let WALLS = [], FANS = [], told = {};
const say = (g, k, s, kind) => { if (told[k]) return; told[k] = true; g.hud.toast?.(s, kind); };
/** Where a point of his back (rest pose) is now. */
function at(b, p, o = new V3()) { if (!b.v?.rig) return o.set(b.pos.x, b.pos.y + p.y, b.pos.z); b.v.root.updateWorldMatrix(true, false); return o.copy(p).applyMatrix4(_m.fromArray(b.v.rig.m, B.spine2 * 16)).applyMatrix4(b.v.root.matrixWorld); }
const people = (g) => [g.player, ...g.bots.bots].filter((e) => e && !e.dead && e.alive !== false);
const snowPuff = (g, x, y, z, vx, vy, vz, o) => g.effects.puffs?.emit({ kind: PUFF, f0: pick([WISPY, RAGGED]), f1: rand(0, 16), rot: rand(0, 6.28), rotV: rand(-1, 1), x, y, z, vx, vy, vz, drag: 1.2, life: 0.9, s0: 0.14, s1: 0.9, a: 0.42, r: 0.80, g: 0.85, b: 0.92, soft: 0.3, near: 0.8, ...o });

// ---------------------------------------------------------------- what the walls look like: blown snow, packed, in clods
let SNOW = null;
function snowMat() {
  if (SNOW) return SNOW; const m = SNOW = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vSP; float ndB = 0.0;
float ndH(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ndN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(ndH(i), ndH(i + vec3(1, 0, 0)), f.x), mix(ndH(i + vec3(0, 1, 0)), ndH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(ndH(i + vec3(0, 0, 1)), ndH(i + vec3(1, 0, 1)), f.x), mix(ndH(i + vec3(0, 1, 1)), ndH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { float nr = smoothstep(16.0, 3.0, vViewPosition.z), a = ndN(vSP * 3.1), b = ndN(vSP * 9.0 + 3.0), c = mix(0.5, ndN(vSP * 31.0 + 7.0), nr), d = mix(0.5, ndN(vSP * 90.0), nr * nr);
    ndB = a * 0.016 + b * 0.012 + c * 0.0055 + d * 0.0016; float grit = smoothstep(0.66, 0.80, a * 0.5 + b * 0.3 + c * 0.2);
    diffuseColor.rgb *= (0.84 + 0.14 * b + 0.10 * c) * (1.0 - 0.16 * smoothstep(0.55, 0.25, b)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.185, 0.165), grit * 0.40); diffuseColor.rgb += step(0.93, d) * nr * 0.10; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt) * (dFdx(ndB) * r1 + dFdy(ndB) * r2); normal = normalize(max(abs(dt), 1e-6) * normal - gr * min(1.0, 0.9 * max(abs(dt), 1e-6) / max(length(gr), 1e-9))); }`);
  }; m.customProgramCacheKey = () => 'nadare-snow'; return m;
}
/** The full heap, x along, z across, foot at y 0. Every wall is another one. */
function heapGeo(seed) {
  const P = [], C = [], I = [], NX = 54, NV = 22, h1 = (i, j) => { const q = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5; return q - Math.floor(q); }, n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, u = f * f * (3 - 2 * f), v = k * k * (3 - 2 * k); return lerp(lerp(h1(i, j), h1(i + 1, j), u), lerp(h1(i, j + 1), h1(i + 1, j + 1), u), v); };
  const put = (x, y, z) => { P.push(x, y, z); const low = clamp(1 - y / 0.5, 0, 1), k = 0.50 - 0.13 * low; C.push(k * 0.96, k * 0.99, k * 1.04); };
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NV; j++) {      // a ridge: steep, a rounded top, both ends falling away
    const u = i / NX * 2 - 1, t = j / NV * Math.PI, c = Math.cos(t), s = Math.sin(t), end = (1 - Math.abs(u) ** 5) ** 0.6, top = HIGH * end * (0.95 + 0.13 * (n2(u * 3.2, 4) - 0.35)), x = u * LONG;
    const wide = DEEP * (0.45 + 0.55 * end) * (0.92 + 0.3 * (n2(u * 4 + 9, c * 1.6) - 0.5)), out = 1 + 0.16 * (n2(x * 2.6 + 5, t * 2.4) - 0.5) + 0.10 * (n2(x * 6.5, t * 6 + 3) - 0.5); put(x + 0.05 * (n2(x * 5, t * 5) - 0.5), Math.max(0, top * s ** 0.72 * (0.97 + 0.5 * (out - 1))) - (j % NV ? 0 : 0.06), Math.sign(c) * Math.abs(c) ** 0.72 * wide * out);
  }
  for (let i = 0; i < NX; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  for (let n = 0; n < 46; n++) {      // clods: along the foot, a few stuck in the flanks
    const a = h1(n, 1), foot = n < 32, x = (a * 2 - 1) * LONG * (foot ? 1.02 : 0.85), side = n % 2 ? 1 : -1, r = (foot ? 0.05 : 0.07) + 0.085 * h1(n, 2) ** 2, y = foot ? r * 0.35 : 0.25 + 0.75 * h1(n, 3), z = side * (foot ? DEEP * (0.86 + 0.36 * h1(n, 4)) : DEEP * (1 - (y / HIGH) ** 2.2) ** 0.5 * 0.94), g = new THREE.IcosahedronGeometry(r, 1), q = g.attributes.position, k0 = P.length / 3; g.rotateY(n).rotateX(n * 1.7);
    for (let k = 0; k < q.count; k++) { const w = 0.80 + 0.4 * h1(Math.round(q.getX(k) * 900) + n, Math.round(q.getY(k) * 900) + Math.round(q.getZ(k) * 700)); put(x + q.getX(k) * w * 1.2, Math.max(-0.02, y + q.getY(k) * w * 0.9), z + q.getZ(k) * w); I.push(k0 + k); } g.dispose();
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); G.userData.full = Float32Array.from(P); return G;
}
/** How high the heap is at x along it: between the stretches it runs over. */
const lineOf = (f, x) => { const u = clamp(x / STEP + (SEG - 1) / 2, 0, SEG - 1), i = Math.min(SEG - 2, Math.floor(u)); return lerp(f[i], f[i + 1], ease(u - i)); };
function shape(W) {
  const p = W.mesh.geometry.attributes.position, F = W.mesh.geometry.userData.full; for (let i = 0; i < p.count; i++) { const k = lineOf(W.f, F[i * 3]), w = 0.55 + 0.45 * Math.min(1, k * 1.6); p.setY(i, F[i * 3 + 1] * k - (1 - Math.min(1, k * 6)) * 0.12); p.setZ(i, F[i * 3 + 2] * w * (1 + 0.25 * (1 - k) * (k > 0.05 ? 1 : 0))); }
  p.needsUpdate = true; W.mesh.geometry.computeVertexNormals(); W.mesh.geometry.computeBoundingSphere();
}

// ---------------------------------------------------------------- where a wall may stand
const local = (W, x, z) => { const dx = x - W.x, dz = z - W.z, s = Math.sin(W.a), c = Math.cos(W.a); return [dx * c - dz * s, dx * s + dz * c]; };      // along the wall, across it
const segAt = (W, i, o = {}) => { const u = (i - (SEG - 1) / 2) * STEP; o.x = W.x + Math.cos(W.a) * u; o.z = W.z - Math.sin(W.a) * u; return o; };
/** Does taking these cells away cut any two places apart that were joined? n × n cells, open(i) before, shut(i) what goes, next(a, b) can one step over. Bits of one or two cells do not count. */
export function cuts(n, open, shut, next = () => true) {
  const flood = (ok) => { const L = new Int32Array(n * n).fill(-1), size = []; for (let s = 0; s < n * n; s++) { if (L[s] >= 0 || !ok(s)) continue; const id = size.length, q = [s]; L[s] = id; let c = 0; while (q.length) { const k = q.pop(), i = k % n; c++; for (const [t, in_] of [[k - 1, i > 0], [k + 1, i < n - 1], [k - n, k >= n], [k + n, k < n * (n - 1)]]) if (in_ && L[t] < 0 && ok(t) && next(k, t)) { L[t] = id; q.push(t); } } size.push(c); } return [L, size]; };
  const [A] = flood(open), [Z, size] = flood((k) => open(k) && !shut(k)), to = new Map(); for (let k = 0; k < n * n; k++) { if (Z[k] < 0 || size[Z[k]] < 3) continue; if (!to.has(A[k])) to.set(A[k], Z[k]); else if (to.get(A[k]) !== Z[k]) return true; } return false;
}
/** Can this wall stand there? Level ground free of things, off doors, ways out, boxes and people – and a way round it stays open, for a person (half-metre cells, stairs and ramps too) and for the paths of the others. */
export function fits(g, W) {
  const F = g.phys, nav = g.nav, y = W.y, s = {}; for (let i = -0.5; i <= SEG - 0.5; i += 0.5) { segAt(W, i, s); if (Math.abs(F.groundAt(s.x, s.z, 0.3, y + 0.4) - y) > 0.14 || !F.free(s.x, s.z, 0.52, y + 0.16, y + 1.9)) return false; }
  const near = (x, z) => { const [u, v] = local(W, x, z); return Math.hypot(Math.max(0, Math.abs(u) - LONG), Math.max(0, Math.abs(v) - DEEP)); }, flat = (q) => Math.abs((q.y ?? 0) - y) < 1.6;
  for (const d of g.world.doorways || []) { if (Math.abs(d.y0 - y) > 1.2) continue; for (const t of [d.a, (d.a + d.b) / 2, d.b]) if (near(d.axis === 'x' ? t : d.fixed, d.axis === 'x' ? d.fixed : t) < 2.2) return false; }
  if ((g.extracts || []).some((e) => flat(e) && near(e.x, e.z) < (e.r || 3) + 3) || (g.world.loot || []).some((l) => flat(l) && near(l.x, l.z) < 1.3)) return false;
  if (people(g).some((e) => Math.abs(e.pos.y - y) < 1.6 && near(e.pos.x, e.pos.z) < (e === g.player ? 2 : 0.8)) || WALLS.some((w) => w !== W && Math.abs(w.y - y) < 1.5 && hdist(w, W) < 4.4)) return false;
  { const n = 29, q = 0.5, x0 = W.x - n * q / 2, z0 = W.z - n * q / 2, H = new Float32Array(n * n), ok = new Uint8Array(n * n), no = new Uint8Array(n * n); for (let k = 0; k < n * n; k++) { const x = x0 + (k % n + 0.5) * q, z = z0 + (Math.floor(k / n) + 0.5) * q; H[k] = F.groundAt(x, z, 0.2, y + 0.5); ok[k] = F.free(x, z, 0.32, H[k] + 0.56, H[k] + 1.7) ? 1 : 0; no[k] = near(x, z) < 0.66 ? 1 : 0; } if (cuts(n, (k) => ok[k] === 1, (k) => no[k] === 1, (a, b) => Math.abs(H[a] - H[b]) < 0.56)) return false; }
  if (Math.abs(y) < 1) { const n = 25, c = nav.idx(W.x, W.z); if (c < 0) return false; const i0 = c % nav.n - 12, j0 = Math.floor(c / nav.n) - 12, id = (k) => { const i = i0 + k % n, j = j0 + Math.floor(k / n); return i < 0 || j < 0 || i >= nav.n || j >= nav.n ? -1 : j * nav.n + i; }; if (cuts(n, (k) => { const t = id(k); return t >= 0 && nav.walk[t] === 1; }, (k) => { const p = nav.center(id(k)); return near(p.x, p.z) < 0.5; })) return false; }
  return true;
}

// ---------------------------------------------------------------- a wall
function shutCells(W) {      // the paths of the others go round what still stands
  for (const k of W.cells) W.nav.walk[k] = 1; W.cells.length = 0; if (Math.abs(W.y) > 1) return; const s = {};
  for (let i = 0; i < SEG; i++) { if (!W.box[i]) continue; segAt(W, i, s); for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) { const k = W.nav.idx(s.x + a, s.z + b); if (k < 0 || !W.nav.walk[k]) continue; const c = W.nav.center(k); if (Math.abs(c.x - s.x) < HALF + 0.5 && Math.abs(c.z - s.z) < HALF + 0.5) { W.nav.walk[k] = 0; W.cells.push(k); } } }
}
function wall(g, b, W) {
  const mesh = new THREE.Mesh(heapGeo(rand(0, 99)), snowMat()); mesh.castShadow = mesh.receiveShadow = true; mesh.position.set(W.x, W.y, W.z); mesh.rotation.y = W.a; g.scene.add(mesh);
  Object.assign(W, { g, b, mesh, nav: g.nav, phys: g.phys, t: 0, f: Array(SEG).fill(0), to: Array(SEG).fill(1), hp: Array(SEG).fill(SEG_HP), box: Array(SEG).fill(null), cells: [], st: 'rise' }); shape(W); WALLS.push(W); return W;
}
const boxOff = (W, i) => { if (W.box[i]) { W.phys.drop([W.box[i]]); W.box[i] = null; } };
function endWall(W) { for (let i = 0; i < SEG; i++) boxOff(W, i); shutCells(W); W.mesh.parent?.remove(W.mesh); W.mesh.geometry.dispose(); const k = WALLS.indexOf(W); if (k >= 0) WALLS.splice(k, 1); }
function crumble(W, i, loud = true) {
  if (W.to[i] <= 0) return; W.to[i] = 0; const g = W.g, s = segAt(W, i); if (loud) g.audio.sfx('nd_crumble', { pos: new V3(s.x, W.y + 0.7, s.z), volume: 1 });
  for (let n = 0; n < 9; n++) snowPuff(g, s.x + rand(-0.3, 0.3), W.y + rand(0.2, HIGH * W.f[i]), s.z + rand(-0.3, 0.3), rand(-1.4, 1.4), rand(-0.3, 1.1), rand(-1.4, 1.4), { life: rand(0.7, 1.4), s1: rand(0.6, 1.1), drag: 2.4 });
}
function hitSeg(W, i, dmg) { if (W.st === 'melt' || W.to[i] <= 0) return; W.hp[i] -= dmg; if (W.hp[i] <= 0) crumble(W, i); else W.to[i] = 0.62 + 0.38 * W.hp[i] / SEG_HP; }
function stepWall(g, W, dt) {
  W.t += dt; if (W.st === 'rise' && W.t > RISE_T) W.st = 'stand'; if (W.st !== 'melt' && (W.t > LIFE || !W.b.alive)) { W.st = 'melt'; W.t = 0; }
  const up = W.st === 'rise', P = up ? people(g) : null, s = {}; let moved = false, cells = false;
  for (let i = 0; i < SEG; i++) {
    segAt(W, i, s);
    if (up && W.to[i] > 0) for (const e of P) if (e !== W.b && Math.abs(e.pos.x - s.x) < HALF + 0.42 && Math.abs(e.pos.z - s.z) < HALF + 0.42 && Math.abs(e.pos.y - W.y) < 1.7) { W.to[i] = 0; boxOff(W, i); cells = true; if (e === g.player) { slow(0.4, 0.8); say(g, 'stand', '人が立っている所に、雪の壁はできない', 'info'); } break; }      // it does not settle on anybody
    const to = W.st === 'melt' ? 0 : W.to[i], v = W.st === 'melt' ? 1 / MELT : up ? 1 / RISE_T * (1.15 - 0.1 * Math.abs(i - 2)) : 3.2, f = W.f[i], n = to > f ? Math.min(to, f + v * dt) : Math.max(to, f - v * dt); if (n !== f) { W.f[i] = n; moved = true; }
    if (n > 0.3 && to > 0 && !W.box[i]) { const q = W.box[i] = g.phys.addBox(s.x - HALF, W.y, s.z - HALF, s.x + HALF, W.y + 0.1, s.z + HALF, 'snow', { noNav: true }), k = i; q.shot = (am, by) => hitSeg(W, k, (ITEMS[am]?.dmg || 40) * (by === g.player ? 1 : 0.35)); q.blast = (o) => { if (Math.hypot(o.x - (q.x0 + HALF), o.z - (q.z0 + HALF)) < 3.2) crumble(W, k, k === 2); }; cells = true; }
    if (W.box[i]) { if (n < 0.3) { boxOff(W, i); cells = true; } else W.box[i].y1 = W.y + HIGH * n * 0.97; }
  }
  if (cells) shutCells(W); if (moved) shape(W); if (W.f.every((q) => q <= 0) && !up) endWall(W);
}

// ---------------------------------------------------------------- marks on the ground: dark, a bright edge, and a front that fills them
const MARK_VS = 'attribute vec3 aQ; varying vec3 vQ; void main() { vQ = aQ; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const markMat = (body, hot) => new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 }, uF: { value: 0 }, uT: { value: 0 }, uHot: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: MARK_VS,
  fragmentShader: `uniform float uK, uF, uT, uHot; varying vec3 vQ; void main() { float d, s, v, full; ${body}
    float edge = smoothstep(0.12, 0.08, d), q = fract(s - uT * 0.8), chev = smoothstep(0.02, 0.06, q) * smoothstep(0.34, 0.30, q) * step(0.34, d) * step(v, 0.80); vec3 c = ${hot ? 'mix(vec3(1.0, 0.62, 0.14), vec3(1.0, 0.22, 0.06), uHot)' : 'vec3(0.42, 0.82, 1.0)'};
    float k = clamp(max(edge, max(chev * (0.35 + 0.55 * full), full * 0.26)), 0.0, 1.0), a = max(k, 0.50); gl_FragColor = vec4(mix(vec3(0.012, 0.012, 0.014), c * 1.15, k / a), a * uK);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
function grid(g, y, nu, nv, at2, body, hot) {      // at2(i, j) → [x, z, a, b, c]
  const P = [], Q = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, z, a, b, c] = at2(i, j); P.push(x, Math.max(y - 1, g.phys.groundAt(x, z, 0.05, y + 0.5, 0.1)) + 0.05, z); Q.push(a, b, c); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1, h = [a, a + 1, b, b + 1].map((k) => P[k * 3 + 1]); if (Math.max(...h) - Math.min(...h) < 0.45) I.push(a, a + 1, b, b, a + 1, b + 1); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 3)); G.setIndex(I); const m = new THREE.Mesh(G, markMat(body, hot)); m.frustumCulled = false; m.renderOrder = 4; g.scene.add(m); return m;
}
const markOff = (m) => { if (!m) return; m.parent?.remove(m); m.geometry.dispose(); m.material.dispose(); };
/** The outline of a wall: cool, bars that run up to it. */
const outline = (g, W) => grid(g, W.y, 20, 8, (i, j) => { const u = (i / 20 * 2 - 1) * LONG, v = (j / 8 * 2 - 1) * DEEP, c = Math.cos(W.a), s = Math.sin(W.a); return [W.x + c * u + s * v, W.z - s * u + c * v, u, v, 0]; }, `d = min(${LONG.toFixed(2)} - abs(vQ.x), ${DEEP.toFixed(2)} - abs(vQ.y)); s = vQ.x * 1.3 + vQ.y * 0.9; v = 0.0; full = step(abs(vQ.x), uF * ${LONG.toFixed(2)}); d = max(d, 0.0); d *= 1.3;`, false);
/** Is that point in the fan? F: { x, y, z, dir }. pad: wider by so many metres. */
export const inFan = (F, P, pad = 0) => { const dx = P.x - F.x, dz = P.z - F.z, r = Math.hypot(dx, dz); if (r > REACH + pad || r < NEAR - pad || Math.abs((P.y ?? F.y) - F.y) > 1.8) return false; const a = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - F.dir), Math.cos(Math.atan2(dx, dz) - F.dir))); return (a - OPEN) * r < pad; };
/** In the fan, and nothing solid before him: walls of snow shelter like any other. Crouching behind one counts. */
function exposed(g, F, e) { const y = e === g.player && ((e.crouchK || 0) + (e.proneK || 0) > 0.5) ? 0.6 : 1.1; return inFan(F, e.pos) && g.phys.los(F.x, F.y + 1.15, F.z, e.pos.x, e.pos.y + y, e.pos.z); }
/** How far the snow gets at this angle. */
const clip = (g, F, a) => { const h = g.phys.raycast(F.x, F.y + 0.75, F.z, Math.sin(F.dir + a), 0, Math.cos(F.dir + a), REACH); return h ? Math.max(NEAR, h.t) : REACH; };
function fan(g, b, dir) {
  const F = { g, b, x: b.pos.x, y: b.pos.y, z: b.pos.z, dir, t: 0, st: 'warn', n: 0, sum: 0, hit: 0 }; F.len = Array.from({ length: 37 }, (_, i) => clip(g, F, (i / 36 * 2 - 1) * OPEN));
  F.m = grid(g, F.y, 36, 22, (i, j) => { const a = (i / 36 * 2 - 1) * OPEN, r = lerp(NEAR, F.len[i], j / 22); return [F.x + Math.sin(dir + a) * r, F.z + Math.cos(dir + a) * r, a, r, F.len[i]]; }, `d = min(min(vQ.z - vQ.y, vQ.y - ${NEAR.toFixed(2)}), (${OPEN.toFixed(3)} - abs(vQ.x)) * vQ.y); s = (vQ.y - abs(vQ.x) * 2.4) / 1.5; v = abs(vQ.x) / ${OPEN.toFixed(3)}; full = step(vQ.y, ${NEAR.toFixed(2)} + uF * ${(REACH - NEAR).toFixed(2)});`, true); FANS.push(F); return F;
}
function endFan(F) { markOff(F.m); F.over = true; const i = FANS.indexOf(F); if (i >= 0) FANS.splice(i, 1); }

// ---------------------------------------------------------------- every frame
function stepFan(g, F, dt) {
  const b = F.b, c = b.ctl, u = F.m.material.uniforms, P = g.player; F.t += dt; u.uT.value += dt * (F.st === 'blow' ? 3 : 1); u.uK.value = Math.min(1, u.uK.value + dt * 6);
  if (!b.alive || c?.stall > 0) { endFan(F); return; }
  if (F.st === 'warn') { u.uF.value = clamp(F.t / FAN_T, 0, 1); u.uHot.value = clamp((F.t / FAN_T - 0.5) * 2.4, 0, 1); if (F.t >= FAN_T) { F.st = 'blow'; F.t = 0; g.audio.sfx('nd_blow', { pos: new V3(F.x + Math.sin(F.dir) * 3, F.y + 1.2, F.z + Math.cos(F.dir) * 3), volume: 1 }); } return; }
  u.uF.value = u.uHot.value = 1; u.uK.value = 0.75; if (F.t > BLOW_T) { endFan(F); return; }
  F.sum += dt * (g.effects.low ? 60 : 130); const o = at(b, MOUTH); for (; F.sum > 1; F.sum--) {      // the stream: from the chute down into the fan, never through a wall
    const k = rand(-1, 1), a = k * OPEN * 0.96, L = F.len[Math.round((k * 0.96 + 1) * 18)], v = rand(13, 17), y = F.y + rand(0.15, 1.3), tx = F.x + Math.sin(F.dir + a) * REACH - o.x, tz = F.z + Math.cos(F.dir + a) * REACH - o.z, l = Math.hypot(tx, tz) || 1; snowPuff(g, o.x, o.y, o.z, tx / l * v, (y - o.y) / (REACH / v) * 1.5, tz / l * v, { drag: 0.55, life: Math.min(0.95, Math.max(0.08, (L - 0.5) / v * 1.15)), s0: 0.10, s1: rand(0.6, 1.3) * clamp(L / REACH, 0.35, 1), a: 0.34, grav: 1.2, fin: 0.05 });
  }
  for (const e of people(g)) {
    if (e === b || !(e === P ? b.hostileTo(P) && !P.vault : true) || !exposed(g, F, e)) continue; const d = clamp(1.25 - hdist(e.pos, F) / REACH * 0.55, 0.5, 1); e.vel.x += Math.sin(F.dir) * 17 * d * dt; e.vel.z += Math.cos(F.dir) * 17 * d * dt;
    if (e !== P) { if (e.hostileTo(b) && (e._ndT = (e._ndT || 0) + dt) > 0.5) { e._ndT = 0; e.hurt('thorax', { dmg: 12 }, b.pos, b); } continue; }
    wearDown(P, 'thorax', 10 * dt); wearDown(P, 'stomach', 6 * dt); for (const q of ['legL', 'legR']) wearDown(P, q, 8 * dt); for (const q of ['armL', 'armR']) wearDown(P, q, 5 * dt); slow(0.5, 0.5); ail('凍え', 1.2); F.in = g.time; if (!F.hit) { F.hit = 1; c?.squad.bark('hit', true); g.camShake?.(0.25); }
  }
}
function stepHeap(g, b, H, dt) {      // the outline, the snow that flies there
  H.t += dt; const u = H.m.material.uniforms; u.uT.value += dt; u.uK.value = Math.min(1, u.uK.value + dt * 6); u.uF.value = clamp(H.t / HEAP_T, 0, 1); H.sum += dt * (g.effects.low ? 26 : 60); const o = at(b, MOUTH);
  if (H.t > HEAP_T * 0.35) for (; H.sum > 1; H.sum--) { const s = segAt(H.W, rand(-0.4, SEG - 0.6)), T = 0.5, y = H.W.y + rand(0.1, 0.5) + (H.W.f ? HIGH * 0.5 * H.W.f[2] : 0); snowPuff(g, o.x, o.y, o.z, (s.x - o.x) / T, (y - o.y) / T + 0.5 * 9 * T, (s.z - o.z) / T, { drag: 0, grav: 9, life: T, s0: 0.08, s1: rand(0.35, 0.6), a: 0.5, fin: 0.05, fout: 0.7 }); } else H.sum = 0;
  if (H.t >= HEAP_T && !H.W.mesh) { if (!fits(g, H.W) && !people(g).some((e) => hdist(e.pos, H.W) < LONG + 2.2)) { H.over = true; return; } wall(g, b, H.W); g.audio.sfx('nd_heap', { pos: new V3(H.W.x, H.W.y + 0.5, H.W.z), volume: 1 }); }
  if (H.t >= HEAP_T + RISE_T) H.over = true;
}

// ---------------------------------------------------------------- the engine
function engineHit(g, c, b) {
  if (!b.alive || c.stall > 0) return; const p = new V3(c.tag.x, c.tag.y, c.tag.z); c.dents = (c.dents || 0) + 1; g.audio.sfx('impact_metal', { pos: p, volume: 0.7 }); for (let i = 0; i < 5; i++) g.effects.spark(p, { x: rand(-1, 1), y: rand(0, 1), z: rand(-1, 1) }, rand(2, 5), { k: 0.8 }); g.hud.hitMarker?.(c.dents >= ENGINE_HP, null); if (c.dents < ENGINE_HP) return;
  c.dents = 0; c.stall = STALL; c.stun = 1.7; c.again = false; if (c.heap) dropHeap(c); g.audio.sfx('nd_stall', { pos: p, volume: 1 }); c.squad.bark('stall', true); say(g, 'stall', `発動機を止めた — ${STALL}秒間、雪を吹けない`, 'good');
}
const dropHeap = (c) => { markOff(c.heap?.m); c.heap = null; };

// ---------------------------------------------------------------- how he fights
/** A place for a wall between him and T, across the line of sight; null = nowhere. */
function site(g, b, T) {
  const dx = T.x - b.pos.x, dz = T.z - b.pos.z, D = Math.hypot(dx, dz), a = Math.atan2(dx, dz); if (D < 6.5) return null;
  for (let i = 0; i < 12; i++) { const r = rand(2.6, Math.min(8, D - 3.6)), o = i < 2 ? 0 : rand(-2.4, 2.4), W = { x: b.pos.x + Math.sin(a) * r + Math.cos(a) * o, z: b.pos.z + Math.cos(a) * r - Math.sin(a) * o, a: a + rand(-0.22, 0.22) }; W.y = g.phys.groundAt(W.x, W.z, 0.2, b.pos.y + 0.5); if (Math.abs(W.y - b.pos.y) < 0.5 && fits(g, W)) return W; } return null;
}
AI.plough = function aiPlough(c, b, dt) {
  const Q = c.squad, g = b.game, F = c.fan; c.st ||= {};
  if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.cd = Math.min(c.cd ?? 1, 0.8); c.next = 'heap'; Q.bark('angry', true); }
  if (c.stall > 0) { c.stall -= dt; if (c.stall <= 0) { Q.bark('mend', true); g.audio.sfx('nd_start', { pos: at(b, ENGINE), volume: 1 }); c.cd = 1.2; } }
  if (c.stun > 0) { c.stun -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.3); return b.lastSeen || undefined; }
  if (F) { if (F.over) { c.fan = null; c.cd = c.angry ? rand(3, 4.2) : rand(4.5, 6); } else { b.moveDir = null; b.reactT = Math.max(b.reactT, 0.35); b.yaw = F.dir; return { x: F.x + Math.sin(F.dir) * 8, y: F.y + 1.2, z: F.z + Math.cos(F.dir) * 8 }; } }      // he does not turn
  if (c.heap) {
    const H = c.heap; stepHeap(g, b, H, dt); if (!H.over) { b.moveDir = null; b.reactT = Math.max(b.reactT, 0.3); return { x: H.W.x, y: H.W.y + 1, z: H.W.z }; }
    const W = H.W; dropHeap(c); if (W.mesh) { c.go = { x: W.x - Math.sin(W.a) * 1.35, z: W.z - Math.cos(W.a) * 1.35, t: 4.5 }; if (c.angry && !c.again) { c.again = true; c.cd = 0.4; c.next = 'heap'; } else { c.again = false; c.cd = c.angry ? rand(2.2, 3.2) : rand(3, 4.5); } } else c.cd = 0.8;
  }
  c.cd = (c.cd ?? rand(1, 1.8)) - dt; const fight = COMBAT.has(b.state) && b.lastSeen && b.target && b.target.alive !== false && g.time - b.lastSeenT < 4; if (!fight) { c.go = null; return undefined; }
  if (c.cd <= 0 && !(c.stall > 0)) {
    const T = b.target.pos, D = hdist(T, b.pos), level = Math.abs(T.y - b.pos.y) < 1.5, live = WALLS.filter((w) => w.b === b && w.st !== 'melt').length, blow = () => {
      if (!level || D > REACH - 0.8 || D < 1.2 || !b.visible || !g.phys.los(b.pos.x, b.pos.y + 1.15, b.pos.z, T.x, T.y + 1.1, T.z)) return false; c.go = null; c.fan = fan(g, b, Math.atan2(T.x - b.pos.x, T.z - b.pos.z)); Q.bark('blow', true); g.audio.sfx('nd_rev', { pos: at(b, ENGINE), volume: 1 }); say(g, 'fan', '雪が吹き出す — 地面の扇から横へ出ろ。物陰に入っても防げる', 'warn'); return true; };
    const heap = () => { if (live >= MAXW || !level) return false; const W = site(g, b, T); if (!W) return false; c.heap = { W, m: outline(g, W), t: 0, sum: 0 }; Q.bark('heap', true); g.audio.sfx('nd_rev', { pos: at(b, ENGINE), volume: 0.7, pitch: 1.15 }); say(g, 'wall', '雪の壁ができる — 撃てば崩れ、放っておいても消える', 'info'); Q.orderFlank(b.lastSeen, 2); return true; };
    const order = c.next === 'heap' ? [heap, blow] : [blow, heap]; if (order[0]() || order[1]()) { c.next = c.fan ? 'heap' : 'blow'; return b.lastSeen; } c.again = false; c.cd = 0.7;
  }
  if (c.go) { c.go.t -= dt; if (c.go.t <= 0 || steer(b, c.st, c.go.x, c.go.z, 3.7, dt)) c.go = null; else return b.visible ? b.lastSeen : null; }      // up to his wall
  return undefined;
};

// ---------------------------------------------------------------- what is going on, in words; snow before the eyes
let el = null, white = null; const ICON = '<svg width="30" height="26" viewBox="0 0 30 26"><path d="M3 13 L27 3 Q30 13 27 23z" fill="rgba(255,190,90,.28)" stroke="#ffd27a" stroke-width="1.7"/><g fill="#fff"><circle cx="12" cy="13" r="1.5"/><circle cx="18" cy="9" r="1.6"/><circle cx="19" cy="16" r="1.6"/><circle cx="24" cy="12" r="1.7"/></g></svg>';
function panel(g, dt) {
  const P = g.player, F = g.state === 'raid' && P && !P.dead ? FANS.find((f) => f.b.hostileTo(P) && hdist(f, P.pos) < 30) : null, wet = F && g.time - (F.in ?? -9) < 0.15 ? 1 : 0;
  if (wet || white) { if (!white) { white = document.createElement('div'); white.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 50%,rgba(232,240,248,.10) 0%,rgba(232,240,248,.45) 60%,rgba(238,245,251,.9) 100%)'; white._k = 0; (document.getElementById('hud') || document.body).prepend(white); } white._k = damp(white._k, wet * 0.62, wet ? 7 : 2.5, dt); white.style.opacity = white._k.toFixed(3); if (!wet && white._k < 0.01) { white.remove(); white = null; } }
  if (!F) { el?.remove(); el = null; return; }
  if (!el) { el = document.createElement('div'); el.className = 'h-nadare'; el.style.cssText = 'position:absolute;left:50%;top:27%;transform:translateX(-50%);display:flex;flex-direction:column;gap:4px;align-items:center;font:800 15px/1 "Helvetica Neue","Hiragino Sans","Noto Sans JP",sans-serif;color:#f2efe6;text-shadow:0 1px 3px #000;pointer-events:none;white-space:nowrap'; (document.getElementById('hud') || document.body).appendChild(el); }
  const blow = F.st === 'blow', In = inFan(F, P.pos, 0.2), safe = In && !exposed(g, F, P) && inFan(F, P.pos), rel = Math.sin(Math.atan2(P.pos.x - F.x, P.pos.z - F.z) - F.dir), ex = Math.cos(F.dir) * Math.sign(rel || 1), ez = -Math.sin(F.dir) * Math.sign(rel || 1), right = ex * Math.cos(P.yaw) - ez * Math.sin(P.yaw);      // the nearer edge, seen from where the player looks
  const act = safe ? '物陰 — そのまま動くな' : In ? `扇の中 — ${right > 0 ? '右' : '左'}へ出ろ` : hdist(P.pos, F) < REACH + 3 ? '扇に入るな — 背中の発動機が狙える' : '', bad = In && !safe;
  const h = `<div style="display:flex;gap:9px;align-items:center;padding:4px 11px;background:rgba(10,11,13,.62);border:1px solid #d9a24a">${ICON}<span style="color:#ffdf9a">${blow ? '吹雪' : `雪が吹き出す  ${Math.max(0, FAN_T - F.t).toFixed(1)}`}</span></div>${act ? `<div style="padding:6px 12px;font-size:16px;background:${bad ? 'rgba(150,26,12,.78)' : 'rgba(10,11,13,.66)'};border:${bad ? 2 : 1}px solid ${bad ? '#ff7a50' : '#c9b26a'}">${act}</div>` : ''}`; if (el._v !== h) { el.innerHTML = h; el._v = h; }
}

// ---------------------------------------------------------------- what he carries: the blower of a snow plough on his back, its chute over the right shoulder, a turning lamp on the left, a plough blade before the face
const YEL = 0xa8700f, RED = 0x8a2a16, BLK = 0x1b1d1e, IRN = 0x54585a, PALE = 0x8f9494, ICE = 0xc9d3da;
const MOUTH = new V3(-0.265, 1.93, 0.26), ENGINE = new V3(0.045, 1.27, -0.45), LAMP = new V3(0.235, 1.655, -0.035);
/** A duct of oblong section along a path of [x, y, z, width, depth]; open at both ends, with a lining. Its width stays across (x). */
function duct(path, color, lining) {
  const n = 30, C = new THREE.CatmullRomCurve3(path.map((q) => new V3(q[0], q[1], q[2]))), K = 20, L = []; for (const inner of [0, 1]) {
    const P = [], I = []; for (let i = 0; i <= n; i++) { const t = i / n, p = C.getPoint(t), T = C.getTangent(t), u = t * (path.length - 1), a = Math.min(path.length - 2, Math.floor(u)), w = lerp(path[a][3], path[a + 1][3], u - a) - inner * 0.006, d = lerp(path[a][4], path[a + 1][4], u - a) - inner * 0.006, N = new V3(1, 0, 0).cross(T).normalize(); for (let j = 0; j < K; j++) { const e = j / K * Math.PI * 2, c = Math.cos(e), s = Math.sin(e), x = Math.sign(c) * Math.abs(c) ** 0.45 * w, y = Math.sign(s) * Math.abs(s) ** 0.45 * d; P.push(p.x + x, p.y + N.y * y, p.z + N.z * y); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < K; j++) { const a = i * K + j, b = i * K + (j + 1) % K; inner ? I.push(a, b, a + K, b, b + K, a + K) : I.push(a, a + K, b, b, a + K, b + K); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); L.push(piece(g, inner ? lining : color));
  } return L;
}
function blower() {
  const L = [], z = -0.33, A = (g, c, k, ...p) => L.push(piece(g, c, k, ...p));
  // frame and straps
  for (const x of [-0.155, 0.155]) A(S3.cyl(0.013, 0.013, 0.60, 10), BLK, 's', x, 1.29, -0.215); for (const y of [1.02, 1.30, 1.56]) A(S3.cyl(0.011, 0.011, 0.31, 10), BLK, 's', 0, y, -0.215, 0, 0, Math.PI / 2); A(S3.box(0.27, 0.40, 0.035, 0.014), 0x2a2c2d, 's', 0, 1.29, -0.195);
  for (const s of [-1, 1]) A(S3.tube([[s * 0.105, 1.46, -0.19], [s * 0.130, 1.535, -0.07], [s * 0.128, 1.520, 0.06], [s * 0.112, 1.42, 0.150], [s * 0.100, 1.30, 0.178]], 0.0165, 24), BLK);
  // the engine: shroud with a pull starter facing back, cylinder with fins, tank above, silencer on the left
  A(S3.box(0.255, 0.250, 0.150, 0.030), RED, 's', 0.045, 1.265, z); A(S3.cyl(0.098, 0.106, 0.030, 36), RED, 's', 0.045, 1.270, z - 0.085, Math.PI / 2); A(S3.tor(0.098, 0.006), PALE, 'm', 0.045, 1.270, z - 0.100); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; A(S3.box(0.011, 0.040, 0.006, 0.002), BLK, 's', 0.045 + Math.sin(a) * 0.068, 1.270 + Math.cos(a) * 0.068, z - 0.101, 0, 0, -a); } A(S3.cyl(0.033, 0.036, 0.018, 24), BLK, 's', 0.045, 1.270, z - 0.106, Math.PI / 2); A(S3.cyl(0.010, 0.010, 0.022, 12), PALE, 'm', 0.045, 1.270, z - 0.108, Math.PI / 2); A(S3.box(0.060, 0.016, 0.020, 0.007), BLK, 's', 0.135, 1.365, z - 0.085, 0, 0, 0.5);
  for (let i = 0; i < 6; i++) A(S3.box(0.120, 0.006, 0.120, 0.003), IRN, 'm', 0.075, 1.405 + i * 0.013, z + 0.005); A(S3.box(0.080, 0.080, 0.080, 0.010), IRN, 's', 0.075, 1.430, z + 0.005); A(S3.cyl(0.013, 0.013, 0.045, 12), ICE, 's', 0.075, 1.505, z + 0.005); A(S3.sph(0.016), BLK, 's', 0.075, 1.530, z + 0.005);
  A(S3.box(0.110, 0.095, 0.115, 0.024), 0xa8641a, 's', -0.040, 1.440, z); A(S3.cyl(0.023, 0.023, 0.018, 20), BLK, 's', -0.040, 1.497, z); A(S3.cyl(0.044, 0.044, 0.155, 22), IRN, 'm', 0.205, 1.220, z + 0.010); for (let i = 0; i < 5; i++) A(S3.tor(0.045, 0.004), BLK, 's', 0.205, 1.165 + i * 0.028, z + 0.010, Math.PI / 2); A(S3.tube([[0.205, 1.295, z + 0.010], [0.212, 1.335, z], [0.235, 1.345, z - 0.020]], 0.013, 12), IRN, 'm');
  // the blower: a drum with a steel rim at the lower right, six vanes seen through its mouth, from which the chute goes up
  const bx = -0.140, by = 1.060; A(S3.cyl(0.138, 0.138, 0.120, 40), YEL, 's', bx, by, z, Math.PI / 2); for (const q of [-0.062, 0.062]) A(S3.tor(0.138, 0.0085), BLK, 's', bx, by, z + q); A(S3.cyl(0.100, 0.100, 0.008, 36), BLK, 's', bx, by, z - 0.062, Math.PI / 2); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; A(S3.box(0.022, 0.084, 0.014, 0.004), PALE, 'm', bx + Math.sin(a) * 0.050, by + Math.cos(a) * 0.050, z - 0.068, 0, 0.35, -a); } A(S3.cyl(0.024, 0.027, 0.030, 18), PALE, 'm', bx, by, z - 0.072, Math.PI / 2); A(S3.tor(0.101, 0.006), PALE, 'm', bx, by, z - 0.066); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.2; A(S3.cyl(0.0075, 0.0075, 0.010, 8), PALE, 'm', bx + Math.sin(a) * 0.121, by + Math.cos(a) * 0.121, z - 0.064, Math.PI / 2); }
  L.push(...duct([[-0.225, 1.070, z, 0.052, 0.058], [-0.258, 1.260, z, 0.060, 0.064], [-0.268, 1.500, z, 0.066, 0.070], [-0.268, 1.740, -0.290, 0.070, 0.074], [-0.267, 1.900, -0.140, 0.074, 0.076], [-0.266, 1.945, 0.060, 0.082, 0.074], [-0.265, 1.930, 0.235, 0.100, 0.068]], YEL, 0x0d0e0f));
  for (const [y, zz, w, d, rx] of [[1.330, z, 0.066, 0.070, 0], [1.560, z, 0.071, 0.075, 0.02]]) A(S3.box(w * 2 + 0.006, 0.026, d * 2 + 0.006, 0.010), BLK, 's', -0.265, y, zz, rx, 0, 0); A(S3.tor(0.084, 0.010), BLK, 's', -0.268, 1.655, -0.326, Math.PI / 2 - 0.15, 0, 0); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; A(S3.box(0.010, 0.018, 0.014, 0.003), PALE, 'm', -0.268 + Math.sin(a) * 0.093, 1.655, -0.326 + Math.cos(a) * 0.093, 0, a, 0); }
  A(S3.box(0.215, 0.016, 0.150, 0.006), YEL, 's', -0.265, 2.005, 0.270, 0.30, 0, 0); for (const s of [-1, 1]) { A(S3.box(0.008, 0.120, 0.110, 0.003), YEL, 's', -0.265 + s * 0.105, 1.945, 0.265, 0.12, 0, 0); A(S3.cyl(0.011, 0.011, 0.012, 10), PALE, 'm', -0.265 + s * 0.111, 1.985, 0.225, 0, 0, Math.PI / 2); } for (let i = 0; i < 4; i++) A(S3.box(0.026, 0.0035, 0.155, 0.001), BLK, 's', -0.265 - 0.078 + i * 0.052, 2.0135, 0.270, 0.30, 0.5, 0);      // the flap at its mouth, striped
  for (const [x, y, zz, r] of [[-0.300, 2.008, 0.02, 0.040], [-0.240, 2.010, -0.03, 0.034], [-0.275, 1.985, -0.085, 0.034], [0.00, 1.402, z - 0.055, 0.036], [0.110, 1.398, z - 0.062, 0.026], [-0.170, 1.200, z + 0.01, 0.045]]) A(S3.sph(r, 1.5, 0.42, 1.2), ICE, 's', x, y, zz);      // snow that stayed on it
  for (let i = 0; i < 7; i++) A(new THREE.ConeGeometry(0.0055 + (i % 3) * 0.0015, 0.05 + (i * 7 % 4) * 0.016, 7), ICE, 's', -0.335 + i * 0.0235, 1.862 - 0.018 - (i * 7 % 4) * 0.008, 0.245, Math.PI, 0, 0);
  // lamp on the left shoulder
  const l = LAMP; A(S3.cyl(0.050, 0.058, 0.030, 26), BLK, 's', l.x, l.y - 0.060, l.z); A(S3.cyl(0.042, 0.042, 0.016, 26), PALE, 'm', l.x, l.y - 0.040, l.z); A(S3.lathe([[0.040, 0], [0.040, 0.050], [0.034, 0.072], [0.018, 0.085], [0, 0.088]], 28), 0xe08a1c, 'g', l.x, l.y - 0.034, l.z); A(S3.box(0.020, 0.110, 0.030, 0.006), BLK, 's', l.x - 0.030, l.y - 0.100, l.z - 0.075, 0.7, 0, 0.1); return L;
}
/** Two bent plates that meet in an edge before the mouth, as the blade of a plough does; scraped steel along the lower lip. */
function blade() {
  const L = [], NA = 16, NV = 12; for (const s of [-1, 1]) {
    const P = [], I = []; for (const q of [0, 1]) for (let i = 0; i <= NA; i++) for (let j = 0; j <= NV; j++) { const u = i / NA, v = j / NV, k = q * 0.006, curl = 0.026 * (2 * v - 0.9) ** 2, x = s * (u * 0.128 - k * 0.5), y = 1.645 - 0.018 * u * u - v * (0.150 - 0.042 * u), zz = 0.196 - 0.148 * u ** 1.5 + curl * (1 - 0.5 * u) + 0.010 * v - k; P.push(x, y, zz); }
    const n = (NA + 1) * (NV + 1); for (const q of [0, 1]) for (let i = 0; i < NA; i++) for (let j = 0; j < NV; j++) { const a = q * n + i * (NV + 1) + j, b = a + NV + 1; (q === 1) === (s > 0) ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); L.push(piece(g, YEL));
    const lip = (v, r, c, k, n2 = 12) => L.push(piece(S3.tube(Array.from({ length: n2 }, (_, i) => { const u = i / (n2 - 1), curl = 0.026 * (2 * v - 0.9) ** 2; return [s * u * 0.126, 1.645 - 0.018 * u * u - v * (0.150 - 0.042 * u), 0.199 - 0.148 * u ** 1.5 + curl * (1 - 0.5 * u) + 0.010 * v]; }), r, 26), c, k)); lip(1, 0.0068, PALE, 'm'); lip(0, 0.0052, BLK, 's'); for (const v of [0.36, 0.62]) lip(v, 0.0028, BLK, 's');
    for (const [u, v] of [[0.30, 0.18], [0.62, 0.18], [0.88, 0.20], [0.30, 0.82], [0.62, 0.80]]) { const curl = 0.026 * (2 * v - 0.9) ** 2; L.push(piece(S3.sph(0.0062), PALE, 'm', s * u * 0.128, 1.645 - 0.018 * u * u - v * (0.150 - 0.042 * u), 0.199 - 0.148 * u ** 1.5 + curl * (1 - 0.5 * u) + 0.010 * v)); }
    L.push(piece(S3.box(0.012, 0.030, 0.085, 0.005), BLK, 's', s * 0.128, 1.600, 0.010)); for (let i = 0; i < 3; i++) L.push(piece(S3.box(0.030, 0.0055, 0.006, 0.002), BLK, 's', s * 0.040, 1.598 - i * 0.017, 0.188 - i * 0.0005, 0, s * 0.42, 0));
  } L.push(piece(S3.cyl(0.0068, 0.0085, 0.150, 10), PALE, 'm', 0, 1.572, 0.208, -0.06, 0, 0)); return L;
}
function belt() { const L = []; for (const a of [-2.3, 2.3]) L.push(piece(S3.box(0.105, 0.120, 0.060, 0.016), 0x2c3032, 's', Math.sin(a) * 0.205, 0.965, Math.cos(a) * 0.180, 0, a, 0)); L.push(piece(S3.cyl(0.012, 0.012, 0.30, 12), 0x7a5a34, 's', 0.245, 0.86, -0.085, 0.12), piece(S3.box(0.030, 0.150, 0.110, 0.008), PALE, 'm', 0.247, 0.665, -0.110, 0.12), piece(S3.tor(0.026, 0.008), BLK, 's', 0.245, 1.025, -0.066, 0.12)); return L; }      // a short shovel on the left hip
/** Paint of a machine that has been out every winter: chipped to primer and rust at random, oil in the low places, rime on whatever looks up. */
let PAINT = null;
function paint() {
  if (PAINT) return PAINT; const m = PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }); m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPP; varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPP = position; vUp = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vPP; varying float vUp; float ndW = 0.0, ndI = 0.0;
float pH(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float pN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(pH(i), pH(i + vec3(1, 0, 0)), f.x), mix(pH(i + vec3(0, 1, 0)), pH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(pH(i + vec3(0, 0, 1)), pH(i + vec3(1, 0, 1)), f.x), mix(pH(i + vec3(0, 1, 1)), pH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { float a = pN(vPP * 9.0), b = pN(vPP * 27.0 + 3.0), c = pN(vPP * 95.0), run = pN(vec3(vPP.x * 60.0, vPP.y * 7.0, vPP.z * 60.0)); ndW = smoothstep(0.64, 0.70, a * 0.40 + b * 0.36 + c * 0.24); ndI = smoothstep(0.45, 0.95, vUp) * smoothstep(0.34, 0.56, a * 0.5 + b * 0.5);
    diffuseColor.rgb *= (0.62 + 0.42 * a + 0.16 * b) * (0.80 + 0.28 * run); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.060, 0.030, 0.016), vec3(0.17, 0.16, 0.15), step(0.62, c)), ndW * 0.9); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.54, 0.59), ndI * 0.72); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(mix(roughnessFactor, 0.80, ndW), 0.95, ndI);'); }; m.customProgramCacheKey = () => 'nadare-paint'; return m;
}
const worn = (G) => { const m = G?.children[0]; if (m && !m.material.metalness) m.material = paint(); return G; };
function gear(g, b) {
  b._gear = true; worn(wearProp(b, B.spine2, blower(), { pack: { x: 0.175, y0: 0.96, y1: 1.50, z: -0.43 } })); worn(wearProp(b, B.head, blade())); wearProp(b, B.pelvis, belt()); b._lamp = halo(0xffa028, 0.5, 0); g.scene.add(b._lamp);
}
function stepGear(g, b, dt) {
  const c = b.ctl, D = !b.alive || c?.stall > 0, busy = !!(c?.fan || c?.heap); b._spin = (b._spin || 0) + dt * (busy ? 13 : 4.2); const h = b._lamp; if (h) { const k = D ? 0 : Math.max(0, Math.cos(b._spin)) ** 3; h.position.copy(at(b, LAMP, _a)); h.material.opacity = D ? 0 : 0.16 + 0.8 * k; h.visible = !D; h.scale.setScalar(0.28 + (busy ? 0.75 : 0.45) * k); }
  if (c && b.alive) { const t = (c.tag ||= mark({ x: 0, y: -99, z: 0, r: 0.185, hit: (am, by) => { if (by === g.player) engineHit(g, c, b); } })); at(b, ENGINE, _a); t.x = _a.x; t.y = c.stall > 0 ? -99 : _a.y; t.z = _a.z; }
  if (b.alive && c?.stall > 0 && Math.random() < dt * 9) { const p = at(b, ENGINE, _a); snowPuff(g, p.x, p.y + 0.15, p.z, rand(-0.2, 0.2), rand(0.6, 1.1), rand(-0.2, 0.2), { r: 0.09, g: 0.09, b: 0.10, a: 0.5, life: rand(1, 1.7), s0: 0.10, s1: rand(0.4, 0.7) }); }
}
const quiet = (c) => { if (!c) return; if (c.tag) unmark(c.tag); c.tag = null; if (c.heap) dropHeap(c); };
let MINE = [];
kitAdd({
  update(g, dt, dir) { for (const Q of dir.squads) if (Q.def.id === 'ndr') { const b = Q.boss; if (!b._gear && b.v?.rig) { gear(g, b); MINE.push(b); } if (b._gear && b.v?.rig) stepGear(g, b, dt); } for (const F of [...FANS]) stepFan(g, F, dt); for (const W of [...WALLS]) stepWall(g, W, dt); panel(g, dt); },
  reset() { el?.remove(); white?.remove(); el = white = null; for (const F of [...FANS]) endFan(F); for (const W of [...WALLS]) endWall(W); for (const b of MINE) { quiet(b.ctl); b._lamp?.parent?.remove(b._lamp); b._lamp?.material.dispose(); b._lamp = null; } MINE = []; WALLS = []; FANS = []; told = {}; },
});
/** For tests: what stands, what blows. */
export const walls = () => WALLS, fans = () => FANS;

// ---------------------------------------------------------------- the squad
BOSSES.ndr = {
  id: 'ndr', map: 'facility', kind: 'b_nadare', escortKind: 'e_nadare', escorts: [2, 3], chance: 0.3, ai: 'plough', look: 'plowman', voice: 0.8,
  title: '道を空け続けた除雪隊長', en: 'THE SNOW PLOUGH CAPTAIN', area: '構内道路・車両整備棟', music: 0.94, leash: 28,
  spots: [{ x: -28, z: 13 }, { x: 61, z: 27 }, { x: 0, z: 78 }],      // 地下駐車場の出入口 · 車両整備棟の中 · 正門前の道路
  onDeath(c) { c.stun = c.stall = 0; c.go = null; quiet(c); },
  lines: {
    engage: ['道の真ん中に立つな。……掻き出すぞ。', '除雪中だ。通り抜けはできん。', 'この雪の下に、何人いると思う。'],
    heap: ['壁を積む！　陰に入れ！', '雪はいくらでもある。', '吹き溜まりを作るぞ。'],
    blow: ['吹くぞ、前を空けろ！', '排雪、始め！', '埋まってろ。春まで。'],
    hit: ['ほら、足が動かんだろう。', '冷えるのは、指の先からだ。'],
    stall: ['発動機が……！　掛かれ、掛かれ！', '背中を撃ったな。……高くつくぞ。'],
    mend: ['掛かった。続けるぞ。', '……よし、回った。'],
    angry: ['二枚積む。もう通さん。', '根雪になるまで、やめん。'],
    hurt: ['凍傷より軽い。', '……雪の方が、よほど重い。'],
    loss: ['一人、埋まったか。……後で掘り出す。', '隊員が減った。道幅を詰めろ。'],
  },
};
LOOT.ndr = ({ put }) => {
  put('l_nadare'); put('a_12slug', { count: Math.round(rand(30, 50)) }); put('cash', { count: Math.round(rand(50000, 100000)) }); put('m_surg'); put(pick(['l_watch', 'l_chain', 'l_whiskey'])); if (Math.random() < 0.3) put('kc_fac_bio'); if (Math.random() < 0.06) put('kc_fac_dir');   // 検体保管庫カード〈紫〉 / 所長室カード〈黒〉
};
