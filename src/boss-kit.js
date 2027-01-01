// ============================================================
// GREYZONE — tools shared by the bosses that belong to one map (src/boss-suzuran.js and the ones after it).
//  • Prop       things a boss carries that are not in the wardrobe: merged shapes that follow one bone of the body.
//  • cloud      a low cloud on the floor that does something to whoever stands in it (it never hides anybody from the AI).
//  • ring       a circle on the ground: "something comes down here".
//  • flask      a thrown vessel that breaks where it lands.
//  • bolt       an arc of electricity between two points.    sites: open, flat places for what a boss puts up round his post.
//  • plates     steel in the air that stops the rounds of the player (screen / kitStop).
//  • slow / ail what the player feels: slower legs, a word in the status line of the HUD.
// Modules register with kitAdd({ update(g, dt, dir), reset(g) }); boss-raid.js calls kitUpdate / kitReset in every raid.
// ============================================================
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { B } from './chars/rig.js';
import { clamp, damp, rand, pick, glowTexture } from './utils.js';
import { PUFF, CLOUD, WISPY, RAGGED } from './fx/puffs.js';

export { B as BONE };
const V3 = THREE.Vector3, _m = new THREE.Matrix4(), _c = new THREE.Color(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new V3(), _s = new V3(1, 1, 1);
export const hdist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const MODS = [];
export const kitAdd = (m) => { MODS.push(m); return m; };

// ---------------------------------------------------------------- shapes
export const S3 = {
  box: (w, h, d, r = 0.008) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)),
  cyl: (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n),
  sph: (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 20, 14).scale(sx, sy, sz),
  tor: (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 28, arc),
  lathe: (pts, n = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n),
  tube: (pts, r = 0.012, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new V3(...q))), n, r, 8),
};
/** One shape with its colour. kind: s = cloth, rubber, paint; m = bare metal; g = gives light. */
export function piece(geo, color, kind = 's', x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  let g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s)); _c.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.userData.kind = kind; return g;
}
let MT = null;
const mats = () => (MT ||= { s: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.75 }), g: glowMat() });
/** Something that shines from inside glass: lit like everything else, plus a part of its own colour. */
const glowMat = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * vColor.rgb * (0.10 + 0.55 * pow(max(0.0, dot(normal, normalize(vViewPosition))), 2.0));'); }; return m; };
/** Pieces → a group with one mesh per kind. */
export function build(pieces) {
  const G = new THREE.Group(); for (const k of ['s', 'm', 'g']) { const l = pieces.filter((q) => q.userData.kind === k); if (!l.length) continue; const m = new THREE.Mesh(mergeGeometries(l), mats()[k]); m.castShadow = k !== 'g'; m.receiveShadow = k !== 'g'; G.add(m); } return G;
}
export const free = (G) => { if (!G) return; G.parent?.remove(G); G.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); };

// ---------------------------------------------------------------- things carried on the body
let PROPS = [];
/** Fix a group (modelled around the standing rest pose, metres, +z forward, +x the left hand) to a bone of the body.
 *  fit = what it adds to the hit shapes (chars/hitbox.js): jaw { x, f, b, h } a drum round the head, pack { x, y0, y1, z } a box on the back. Without it rounds pass through what is seen. */
export function wearProp(b, bone, pieces, fit) {
  if (!b.v?.rig) return null; const G = build(pieces), o = { b, G, bone, fit };
  for (const m of G.children) { m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.frustumCulled = false; m.onBeforeRender = m.onBeforeShadow = () => { const v = b.v; if (!v?.rig) return; _m.fromArray(v.rig.m, bone * 16); m.matrixWorld.multiplyMatrices(v.root.matrixWorld, _m); }; }
  b.v.root.add(G); PROPS.push(o); return G;
}

// ---------------------------------------------------------------- what the player feels
const FEEL = { slow: 0, slowT: 0, ail: new Map() };
/** Slower legs (0 … 0.6) for the next `hold` seconds. */
export function slow(k, hold = 0.25) { FEEL.slow = Math.max(FEEL.slowT > 0 ? FEEL.slow : 0, k); FEEL.slowT = Math.max(FEEL.slowT, hold); }
export function ail(name, hold = 0.4) { FEEL.ail.set(name, hold); }
function feel(g, dt) {
  const P = g.player; if (!P) return; FEEL.slowT -= dt; P.slowK = damp(P.slowK || 0, FEEL.slowT > 0 ? FEEL.slow : 0, FEEL.slowT > 0 ? 5 : 2.2, dt); if (P.slowK < 0.005) P.slowK = 0;
  for (const [k, t] of FEEL.ail) if (t - dt <= 0) FEEL.ail.delete(k); else FEEL.ail.set(k, t - dt); P.ail = FEEL.ail.size ? [...FEEL.ail.keys()] : null;
}
/** Damage that wears down but never finishes anybody: no part goes below `floor` hit points. */
export function wearDown(P, part, dmg, floor = 14) { const q = P.health?.parts?.[part]; if (!q || q.hp <= floor) return; q.hp = Math.max(floor, q.hp - dmg); }

// ---------------------------------------------------------------- clouds on the floor
let CLOUDS = [];
/** Heavy cold vapour: flat puffs that creep over the floor, thicker in the middle, with a few wisps standing up. lit = a trace of light of its own, so that the colour can be read in the dark. */
function lowFog(g, n, col, lit = [0, 0, 0]) {
  const L = []; for (let i = 0; i < n; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / n), up = i % 6 === 5, k = rand(0.88, 1.1); L.push({ x: Math.cos(a) * q, z: Math.sin(a) * q, up, ph: rand(0, 6.28), s: up ? rand(0.22, 0.32) : rand(0.32, 0.48) * (1.12 - 0.3 * q), a: (up ? 0.45 : rand(0.62, 0.9)) * (1.05 - 0.45 * q), p: g.effects.puffs.emit({ hold: true, kind: PUFF, f0: up ? pick([WISPY, RAGGED]) : pick([CLOUD, RAGGED, WISPY]), f1: rand(0, 16), fps: rand(3, 6), rot: rand(0, 6.28), rotV: rand(-0.14, 0.14), a: 0, soft: 0.3, near: 1.1, nx: Math.cos(a) * 0.3, ny: 0.8, nz: Math.sin(a) * 0.3, r: col[0] * k, g: col[1] * k, b: col[2] * k, er: lit[0], eg: lit[1], eb: lit[2] }) }); } return L;
}
function moveFog(L, D, T) {
  const c = Math.cos(T * 0.05), s = Math.sin(T * 0.05), S = Math.min(D.r, D.ax, D.az); for (const o of L) { const w = Math.sin(T * 0.5 + o.ph), x = o.x * c - o.z * s, z = o.x * s + o.z * c, p = o.p, d = S * o.s * (1 + 0.08 * w); p.x = D.x + x * D.ax * 0.88; p.z = D.z + z * D.az * 0.88; p.y = D.y0 + (o.up ? Math.min(D.ay, 0.55) * (0.8 + 0.25 * w) : d * 0.32 + 0.05 * w); p.s0 = d; p.a = o.a * D.density; }
}
/** o: { x, y, z, r, dur, col, kind, vs (height : radius), n, on(P, dt, k), follow } */
export function cloud(g, o) {
  if (CLOUDS.length >= 6) CLOUDS[0].t = Math.max(CLOUDS[0].t, CLOUDS[0].dur - 1.6);
  const D = { x: o.x, z: o.z, sx: o.x, sz: o.z, y0: o.y, cy: o.y, r: 0.1, vs: o.vs ?? 0.35, ax: 0.05, ay: 0.05, az: 0.05, density: 0, room: null, look: 0 };
  const c = { D, t: 0, vs: 0.35, grow: 1.7, thick: 0.95, ...o, puffs: lowFog(g, g.effects.low ? 16 : (o.n ?? 42), o.col, o.lit) }; CLOUDS.push(c); return c;
}
export const clouds = (kind) => CLOUDS.filter((c) => !kind || c.kind === kind);
/** The floor under a point: what breaks on a table runs down from it. */
export function floorAt(g, x, z, y) { let m = g.phys.groundAt(x, z, 0.1, y + 0.1); for (let i = 0; i < 8; i++) { const a = i * 0.785, q = g.phys.groundAt(x + Math.sin(a) * 1.5, z + Math.cos(a) * 1.5, 0.1, y + 0.1); if (q < m && q > y - 1.7) m = q; } return m; }
/** How deep somebody stands in the cloud (0 = outside). Walls keep it out. */
export function inCloud(g, c, p) {
  const D = c.D, dy = p.y - D.y0; if (c.t < 0.7 || dy < -0.7 || dy > D.ay + 0.4) return 0; const e = Math.hypot((p.x - D.x) / D.ax, (p.z - D.z) / D.az); if (e > 0.96) return 0;
  if (!g.phys.los(D.sx, D.y0 + 0.75, D.sz, p.x, p.y + 0.75, p.z)) return 0; return clamp((0.96 - e) * 3, 0.25, 1) * clamp(D.density / c.thick, 0, 1);
}
function stepClouds(g, dt) {
  const P = g.player;
  for (const c of [...CLOUDS]) {
    c.t += dt; const D = c.D, k = clamp(c.t / c.grow, 0, 1); if (c.follow && c.t < c.dur - 1.5) { const f = c.follow.pos; D.sx = damp(D.sx, f.x, 2.2, dt); D.sz = damp(D.sz, f.z, 2.2, dt); D.y0 = f.y; }
    D.r = c.r * (0.3 + 0.7 * (1 - (1 - k) ** 2)); D.density = c.thick * clamp(c.t / 0.8, 0, 1) * clamp((c.dur - c.t) / 1.8, 0, 1); g.throwables.shapeSmoke(D, dt); moveFog(c.puffs, D, c.t);
    if (P && !P.dead && c.on) { const q = inCloud(g, c, P.pos); if (q > 0) c.on(P, dt, q); }
    if (c.t >= c.dur) endCloud(g, c);
  }
}
function endCloud(g, c) { g.effects.endCloud(c.puffs); const i = CLOUDS.indexOf(c); if (i >= 0) CLOUDS.splice(i, 1); }

// ---------------------------------------------------------------- marks on the ground
let RINGS = [], RG = null;
/** A circle that fills up until the thing arrives (life seconds). */
export function ring(g, x, y, z, r, color, life) {
  RG ||= { rim: new THREE.RingGeometry(0.965, 1, 56).rotateX(-Math.PI / 2), disc: new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2) };
  const mk = (geo, op) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide })); m.renderOrder = 3; return m; };
  const G = new THREE.Group(), rim = mk(RG.rim, 0), disc = mk(RG.disc, 0); rim.scale.setScalar(r); disc.scale.setScalar(0.05); G.add(rim, disc); G.position.set(x, y + 0.035, z); g.scene.add(G); const o = { G, rim, disc, r, t: 0, life }; RINGS.push(o); return o;
}
export function dropRing(o) { const i = RINGS.indexOf(o); if (i < 0) return; RINGS.splice(i, 1); o.G.parent?.remove(o.G); o.rim.material.dispose(); o.disc.material.dispose(); }
function stepRings(dt) { for (const o of [...RINGS]) { o.t += dt; const k = clamp(o.t / o.life, 0, 1), f = clamp(o.t / 0.12, 0, 1) * clamp((o.life + 0.25 - o.t) / 0.25, 0, 1); o.rim.material.opacity = (o.op ?? 0.8) * f; o.disc.material.opacity = 0.16 * f; o.disc.scale.setScalar(Math.max(0.05, o.r * k)); if (o.t > o.life + 0.25) dropRing(o); } }

// ---------------------------------------------------------------- thrown vessels
/** Speed that carries something from a to b in an arc without hitting anything on the way; null = no way. */
export function lobVel(g, a, b, angles = [0.7, 0.5, 0.95, 0.3], vmax = 17) {
  const D = Math.max(1, Math.hypot(b.x - a.x, b.z - a.z)), h = b.y - a.y, dx = (b.x - a.x) / D, dz = (b.z - a.z) / D;
  for (const th of angles) {
    const den = 2 * Math.cos(th) ** 2 * (D * Math.tan(th) - h); if (den <= 0) continue; const v = Math.sqrt((9.8 * D * D) / den); if (v > vmax) continue; const vx = dx * Math.cos(th) * v, vy = Math.sin(th) * v, vz = dz * Math.cos(th) * v, T = D / (Math.cos(th) * v); let ok = true, x = a.x, y = a.y, z = a.z;
    for (let i = 1, n = Math.ceil(T / 0.06); i <= n && ok; i++) { const t = (i / n) * T, X = a.x + vx * t, Y = a.y + vy * t - 4.9 * t * t, Z = a.z + vz * t, l = Math.hypot(X - x, Y - y, Z - z) || 1; if (g.phys.raycast(x, y, z, (X - x) / l, (Y - y) / l, (Z - z) / l, l) && Math.hypot(X - b.x, Z - b.z) > 1.4) ok = false; x = X; y = Y; z = Z; }
    if (ok) return { v: new V3(vx, vy, vz), T };
  } return null;
}
let FLASKS = [];
/** o: { from, v, mesh, land(pos, hit), spin } */
export function flask(g, o) { const f = { p: o.from.clone(), t: 0, spin: rand(7, 11), ...o, v: o.v.clone() }; f.mesh.position.copy(f.p); g.scene.add(f.mesh); FLASKS.push(f); return f; }
function stepFlasks(g, dt) {
  for (const f of [...FLASKS]) {
    f.t += dt; f.v.y -= 9.8 * dt; const l = f.v.length() * dt || 1e-6, dx = (f.v.x * dt) / l, dy = (f.v.y * dt) / l, dz = (f.v.z * dt) / l, h = f.t > 0.08 ? g.phys.raycast(f.p.x, f.p.y, f.p.z, dx, dy, dz, l + 0.05) : null;
    if (h || f.t > 5) { f.p.addScaledVector(_p.set(dx, dy, dz), Math.max(0, (h ? h.t : 0) - 0.05)); FLASKS.splice(FLASKS.indexOf(f), 1); free(f.mesh); f.land(f.p, h); continue; }
    f.p.x += dx * l; f.p.y += dy * l; f.p.z += dz * l; f.mesh.position.copy(f.p); f.mesh.rotation.x += f.spin * dt; f.mesh.rotation.z += f.spin * 0.6 * dt;
  }
}
/** A thin line that shows where something will go: set(from, dir, max, still), free(). */
export function aimLine(g, color) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false })); m.frustumCulled = false; g.scene.add(m); const e = new V3();
  return { m, set(from, d, max, still) { const h = g.phys.raycast(from.x, from.y, from.z, d.x, d.y, d.z, max), l = h ? h.t : max, r = still ? 0.013 : 0.0065; m.position.copy(from); m.lookAt(e.copy(from).add(d)); m.scale.set(r, r, l); m.material.opacity = still ? 0.95 : 0.5; return l; }, free() { m.parent?.remove(m); m.geometry.dispose(); m.material.dispose(); } };
}
/** Soft light around a small thing. */
export function halo(color, size, op = 0.7) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: op })); s.scale.setScalar(size); return s; }

/** Walkable point r0…r1 metres from `from`, roughly in direction `a` (radians). */
export function spot(b, from, a, r0, r1) { const nav = b.mgr.nav; for (let i = 0; i < 9; i++) { const q = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35, r = rand(r0, r1), k = nav.nearestWalkable(from.x + Math.sin(q) * r, from.z + Math.cos(q) * r, 3); if (k < 0) continue; const p = nav.center(k); if (hdist(p, from) > r0 * 0.6) return p; } return null; }
export const mend = (b, k) => { for (const P of Object.values(b.health.parts)) P.hp = Math.min(P.max, P.hp + P.max * k); b.health.bleeding = false; };

// ---------------------------------------------------------------- things that can be shot although they are neither a wall nor a person
let MARKS = [];
/** o: { x, y, z, r, hit(ammoId, shooter) } – a ball in the world; the player's rounds call hit(). */
export function mark(o) { MARKS.push(o); return o; }
export function unmark(o) { const i = MARKS.indexOf(o); if (i >= 0) MARKS.splice(i, 1); }
/** A round of the player flew from `a` along `d` for `len` metres (main.js fireBullet). */
export function kitShot(a, d, len, ammo, by) {
  let best = null, bt = len; for (const o of MARKS) { const x = o.x - a.x, y = o.y - a.y, z = o.z - a.z, t = x * d.x + y * d.y + z * d.z; if (t < 0 || t > bt) continue; if (x * x + y * y + z * z - t * t < o.r * o.r) { best = o; bt = t; } } best?.hit(ammo, by); return !!best;
}

/** Steel that stands in the way: o: { x, y, z, nx, nz (which way it faces), w, h, hit(ammoId, shooter) }. The first one on the way of a round takes it. */
let SCREENS = [];
export function screen(o) { SCREENS.push(o); return o; }
export function unscreen(o) { const i = SCREENS.indexOf(o); if (i >= 0) SCREENS.splice(i, 1); }
/** main.js stepBullet: does a round of the player that flies from `a` along `d` for `len` metres end on a plate? */
export function kitStop(a, d, len, ammo, by) {
  let best = null, bt = len; for (const o of SCREENS) { const q = d.x * o.nx + d.z * o.nz; if (Math.abs(q) < 0.05) continue; const t = ((o.x - a.x) * o.nx + (o.z - a.z) * o.nz) / q; if (t < 0 || t > bt) continue; const u = (a.x + d.x * t - o.x) * o.nz - (a.z + d.z * t - o.z) * o.nx, v = a.y + d.y * t - o.y; if (Math.abs(u) < o.w / 2 && Math.abs(v) < o.h / 2) { best = o; bt = t; } }
  best?.hit(ammo, by, new V3(a.x + d.x * bt, a.y + d.y * bt, a.z + d.z * bt)); return !!best;
}

// ---------------------------------------------------------------- electricity
/** An arc: a hot core in a wide soft light, thrown anew twenty times a second. set(a, b, k) every frame (k = strength 0 … 1), free(). jag: how far it strays (share of its length), w: width of the light. */
export function bolt(g, color, { n = 22, jag = 0.045, w = 0.16 } = {}) {
  const N = n + 1, P = new Float32Array(N * 5 * 3), C = new Float32Array(N * 5 * 4), I = []; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const k = i * 5 + j; I.push(k, k + 1, k + 5, k + 1, k + 6, k + 5); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 4)); geo.setIndex(I);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 4; g.scene.add(m);
  const col = new THREE.Color(color), off = new Float32Array(N * 2), d = new V3(), u = new V3(), v = new V3(), s = new V3(), q = new V3(), e = new V3(); let t = 0;
  const roll = () => { const f = (c) => { const a = [0, 0]; for (let h = n, k = 1; h >= 2; h = Math.floor(h / 2), k *= 0.55) for (let i = Math.floor(h / 2); i < n; i += h) if (!a[i + 2]) a[i + 2] = rand(-1, 1) * k; let l = 0; for (let i = 0; i <= n; i++) { const x = a[i + 2] ?? null; l = x === null ? l * 0.6 + rand(-0.25, 0.25) : x; off[i * 2 + c] = l * Math.sin((i / n) * Math.PI) ** 0.5; } }; f(0); f(1); };
  roll(); return { m, set(a, b, k = 1) {
    m.visible = k > 0.01; if (!m.visible) return; const now = performance.now(); if (now - t > 48) { t = now; roll(); } d.subVectors(b, a); const L = d.length() || 1; d.divideScalar(L); u.set(d.z, 0, -d.x); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); v.crossVectors(d, u); const J = Math.min(0.55, L * jag), cam = g.camera.position, fl = 0.75 + 0.25 * Math.random();
    for (let i = 0; i < N; i++) { q.copy(a).addScaledVector(d, (L * i) / n).addScaledVector(u, off[i * 2] * J).addScaledVector(v, off[i * 2 + 1] * J); e.subVectors(cam, q); const far = e.length(); s.crossVectors(d, e).normalize(); const core = Math.max(0.012, far * 0.0019);
      [-w, -core, 0, core, w].forEach((o, j) => { const p = (i * 5 + j) * 3, e4 = (i * 5 + j) * 4, z = (j === 0 || j === 4 ? 0 : j === 2 ? 3.4 : 0.9) * k * fl; P[p] = q.x + s.x * o; P[p + 1] = q.y + s.y * o; P[p + 2] = q.z + s.z * o; const white = j === 2 ? 0.55 : 0; C[e4] = (col.r + (1 - col.r) * white) * z; C[e4 + 1] = (col.g + (1 - col.g) * white) * z; C[e4 + 2] = (col.b + (1 - col.b) * white) * z; C[e4 + 3] = (j === 0 || j === 4 ? 0 : j === 2 ? 1 : 0.62) * Math.min(1, k * 1.2); }); }
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; }, free() { m.parent?.remove(m); geo.dispose(); m.material.dispose(); } };
}

// ---------------------------------------------------------------- places round his post
/** sites(), once he stands on his floor (somebody who has just come into the world still falls to it); null = not yet. c.laid remembers it. */
export function layOnce(c, g, b, dt, n, o) { if (c.laid) return null; c.layT = (c.layT ?? 0.6) - dt; if (c.layT > 0) return null; c.layT = 1; const L = sites(g, b, n, o); if (L.length < Math.min(2, n) && (c.layN = (c.layN || 0) + 1) < 5) return null; c.laid = true; return L; }
/** Up to n open, flat places r0 … r1 metres from where he lives, `gap` metres apart and not beside the player. open: how many of 8 directions have to be free for 8 m. */
export function sites(g, b, n, { r0 = 6, r1 = 22, gap = 7, open = 4, dy = 2.5, tries = 320 } = {}) {
  const nav = b.mgr.nav, H = b.home || b.pos, L = []; for (let i = 0; i < tries && L.length < n; i++) {
    const a = rand(0, 6.28), r = rand(r0, r1), k = nav.nearestWalkable(H.x + Math.sin(a) * r, H.z + Math.cos(a) * r, 1.5); if (k < 0) continue; const c = nav.center(k); if (hdist(c, H) < r0 * 0.7 || L.some((q) => hdist(q, c) < gap) || (g.player && hdist(g.player.pos, c) < 6)) continue;
    const y = g.phys.groundAt(c.x, c.z, 0.1, b.pos.y + 1.2); if (Math.abs(y - b.pos.y) > dy) continue; let ok = true; for (const [x, z] of [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) if (Math.abs(g.phys.groundAt(c.x + x, c.z + z, 0.05, y + 0.5) - y) > 0.12) ok = false; if (!ok || !nav.findPath(b.pos.x, b.pos.z, c.x, c.z, 4000)) continue;
    let f = 0; for (let j = 0; j < 8; j++) if (!g.phys.raycast(c.x, y + 0.9, c.z, Math.sin(j * 0.785), 0, Math.cos(j * 0.785), 8)) f++; if (f >= open) L.push({ x: c.x, y, z: c.z });
  } return L;
}

// ---------------------------------------------------------------- every frame, start and end of a raid
export function kitUpdate(dir, dt) {
  const g = dir.game; if (g.state !== 'raid' && g.state !== 'dying') return; feel(g, dt); for (const o of PROPS) if (o.fit) { const R = o.b.v?.rig; if (R?.worn && !R.worn[o.bone + 'kit']) R.worn = { ...R.worn, ...o.fit, [o.bone + 'kit']: 1 }; } for (const m of MODS) m.update?.(g, dt, dir); if (FLASKS.length) stepFlasks(g, dt); if (CLOUDS.length) stepClouds(g, dt); if (RINGS.length) stepRings(dt);
}
export function kitReset(g) {
  for (const c of [...CLOUDS]) endCloud(g, c); for (const r of [...RINGS]) dropRing(r); for (const f of FLASKS) free(f.mesh); for (const o of PROPS) free(o.G); FLASKS = []; PROPS = []; MARKS = []; SCREENS = []; FEEL.slow = FEEL.slowT = 0; FEEL.ail.clear(); if (g?.player) { g.player.slowK = 0; g.player.ail = null; } for (const m of MODS) m.reset?.(g);
}
