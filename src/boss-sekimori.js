// ============================================================
// GREYZONE — 水門番「堰守」 (灰沢ダム・谷底の導水路): the last keeper of the gates, who still opens them by the old rule: siren first, then water.
// Fighting style: he sends water through the place where one stands.
//  • 放水 — water monitors stand round his post. One wakes up: red lamp, siren, its head follows somebody and then stops; wet
//    ground shows the way of the water. Then a wall of water runs along that line.
//    Caught by it one is carried along and slowed; it bruises, it never kills. A step to the side is enough, or a place that is higher.
//  • The lamp of a monitor can be shot: it stays shut for a while.
//  • Badly hurt he opens two at once, from two sides.
// Debug: game.bosses.spawnSquad('skm') on 灰沢ダム.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, slow, ail, wearDown, hdist, mark, unmark } from './boss-kit.js';

Object.assign(KINDS, {
  b_sekimori: {
    name: '水門番「堰守」', faction: 'scav', hp: 2.3, aim: 0.025, react: [0.22, 0.42], view: 62, color: 0x4a5148, pants: 0x32373a, head: 0x8a6650,
    weapons: [['w_br762', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_762ap',
    hat: 'helmet', burst: [2, 4], courage: 0.95, boss: true,
  },
  e_sekimori: {
    name: '堰守の水番', faction: 'scav', hp: 1.2, aim: 0.03, react: [0.25, 0.5], view: 56, color: 0x3a5560, pants: 0x2c3438, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_vk5', 2], ['w_g36c', 2], ['w_m1014', 1]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_bump', 1], [null, 2]],
    hat: 'hood', burst: [2, 5], courage: 0.9,
  },
});
BOSS_KINDS.b_sekimori = '堰守';

registerSfx('sk_siren', { prio: 5, reverb: 0.35, gain: 0.5, vary: 0, ref: 16, fn(v, t) { for (const [f, g] of [[392, 0.26], [588, 0.09]]) { v.tone(t, { type: 'triangle', f: f * 0.6, f2: f, a: 0.25, hold: 0.75, d: 0.5, g }); } v.nb(t, { type: 'bandpass', f: 900, q: 2, a: 0.3, hold: 0.7, d: 0.4, g: 0.03 }); } });      // the hand siren of the dam: one slow swell
registerSfx('sk_valve', { prio: 3, reverb: 0.2, gain: 0.5, vary: 0.05, ref: 8, fn(v, t, p) { v.tone(t, { type: 'triangle', f: 210 * p, f2: 260 * p, a: 0.08, d: 0.35, g: 0.12 }); v.nb(t + 0.1, { type: 'bandpass', f: 700, f2: 1500, sweep: 0.8, q: 1.2, a: 0.3, hold: 0.4, d: 0.5, g: 0.14 }); } });
registerSfx('sk_wave', { prio: 5, reverb: 0.25, gain: 0.75, vary: 0.04, ref: 14, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 900 * p, f2: 420, sweep: 1.4, a: 0.12, hold: 0.9, d: 0.9, g: 0.42 }); v.nb(t + 0.05, { type: 'highpass', f: 2400, a: 0.2, hold: 0.7, d: 0.8, g: 0.09 }); } });
registerSfx('sk_shut', { prio: 3, reverb: 0.2, gain: 0.5, vary: 0.05, ref: 7, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 2600 * p, q: 3, a: 0.001, d: 0.06, g: 0.3 }); v.nb(t + 0.05, { type: 'highpass', f: 3000, f2: 1200, sweep: 0.7, a: 0.02, d: 0.7, g: 0.12 }); } });

// ---------------------------------------------------------------- the monitors
const HALF = 1.45, LEN = 27, SPEED = 14.5, WARN = 2.5, LOCK = 0.85; let GATE = [], WAVES = [], told = false, toldShot = false;
const WETM = () => new THREE.MeshStandardMaterial({ color: 0x24302f, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
let WM = null; const water = () => (WM ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.02, transparent: true, opacity: 0.86, side: THREE.DoubleSide }));
const YEL = 0xa8892c, PIPE = 0x4c6a70, RED = 0x8e2a1e;
function monitor(g, x, y, z) {
  const base = build([piece(S3.cyl(0.36, 0.40, 0.10, 24), 0x6d6f69, 's', 0, 0.05, 0), piece(S3.cyl(0.125, 0.125, 0.50, 20), PIPE, 's', 0, 0.33, 0), piece(S3.cyl(0.19, 0.19, 0.035, 20), 0x7d8483, 'm', 0, 0.13, 0), piece(S3.cyl(0.19, 0.19, 0.035, 20), 0x7d8483, 'm', 0, 0.56, 0), piece(S3.cyl(0.128, 0.128, 0.09, 20), YEL, 's', 0, 0.36, 0), ...[0, 1, 2, 3, 4, 5].map((i) => piece(S3.cyl(0.016, 0.016, 0.06, 6), 0x9a9f9c, 'm', Math.sin(i * 1.047) * 0.158, 0.15, Math.cos(i * 1.047) * 0.158)), piece(S3.tor(0.14, 0.013).rotateY(Math.PI / 2), RED, 's', 0.27, 0.36, 0), piece(S3.cyl(0.014, 0.014, 0.17, 8).rotateZ(Math.PI / 2), 0x8a8f8c, 'm', 0.19, 0.36, 0), piece(S3.box(0.012, 0.25, 0.018, 0.003), RED, 's', 0.27, 0.36, 0), piece(S3.box(0.012, 0.018, 0.25, 0.003), RED, 's', 0.27, 0.36, 0)]);
  const head = build([piece(S3.cyl(0.15, 0.15, 0.16, 20), PIPE, 's', 0, 0.05, 0), piece(S3.sph(0.155), PIPE, 's', 0, 0.15, 0), piece(S3.cyl(0.095, 0.125, 0.52, 20).rotateX(Math.PI / 2), PIPE, 's', 0, 0.15, 0.34), piece(S3.cyl(0.118, 0.105, 0.10, 20).rotateX(Math.PI / 2), 0x8d9492, 'm', 0, 0.15, 0.63), piece(S3.cyl(0.082, 0.082, 0.104, 18).rotateX(Math.PI / 2), 0x0b0d0e, 's', 0, 0.15, 0.632), piece(S3.tube([[0.10, 0.13, -0.02], [0.13, 0.20, -0.28], [0, 0.23, -0.40], [-0.13, 0.20, -0.28], [-0.10, 0.13, -0.02]], 0.014, 26), 0x2a2c2c, 's'), piece(S3.cyl(0.05, 0.056, 0.05, 14), 0x35393a, 's', 0, 0.32, 0)]);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10).scale(1, 1.25, 1), new THREE.MeshBasicMaterial({ color: 0x3f8f62 })); bulb.position.set(0, 0.385, 0); const glow = halo(0x46d08a, 0.35, 0.35); glow.position.copy(bulb.position); head.add(bulb, glow); head.position.y = 0.62; const G = new THREE.Group(); G.add(base, head); G.position.set(x, y, z); g.scene.add(G);
  const q = { x, y, z, G, head, bulb, glow, yaw: rand(0, 6.28), shut: 0, w: null, tag: null }; head.rotation.y = q.yaw; q.tag = mark({ x, y: y + 0.95, z, r: 0.26, hit: (ammo, by) => shotAt(g, q, by) }); return q;
}
const lamp = (q, c, k) => { q.bulb.material.color.set(c); q.glow.material.color.set(c); q.glow.material.opacity = k; };
/** Somebody shot the lamp: the monitor stays shut for a while. */
function shotAt(g, q, by) { if (q.shut > 0) return; q.shut = 26; if (q.w) endWarn(q); lamp(q, 0x17120f, 0); g.audio.sfx('sk_shut', { pos: new THREE.Vector3(q.x, q.y + 0.9, q.z), volume: 1 }); if (by === g.player && !toldShot) { toldShot = true; g.hud.toast?.('放水銃を黙らせた — しばらく水は来ない', 'good'); } }
function layGates(g, b) {
  const nav = b.mgr.nav, H = b.home || b.pos; GATE = []; for (let i = 0; i < 260 && GATE.length < 6; i++) { const a = rand(0, 6.28), r = rand(7, 24), k = nav.nearestWalkable(H.x + Math.sin(a) * r, H.z + Math.cos(a) * r, 1.5); if (k < 0) continue; const c = nav.center(k); if (hdist(c, H) < 5 || GATE.some((q) => hdist(q, c) < 8) || (g.player && hdist(g.player.pos, c) < 8)) continue; const y = g.phys.groundAt(c.x, c.z, 0.1, b.pos.y + 2); if (Math.abs(y - b.pos.y) > 3) continue; let ok = true; for (const [i2, j] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) if (Math.abs(g.phys.groundAt(c.x + i2, c.z + j, 0.05, y + 0.5) - y) > 0.14) ok = false; let open = 0; for (let n = 0; n < 8; n++) if (!g.phys.raycast(c.x, y + 0.8, c.z, Math.sin(n * 0.785), 0, Math.cos(n * 0.785), 9)) open++; if (ok && open >= 4) GATE.push(monitor(g, c.x, y - 0.02, c.z)); }
}

// ---------------------------------------------------------------- the way of the water: a strip that lies on the ground
/** Ground points along the line until a wall, a step up or the end. */
function track(g, q, yaw) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw), h = g.phys.raycast(q.x + dx * 0.7, q.y + 0.8, q.z + dz * 0.7, dx, 0, dz, LEN), max = Math.min(LEN, h ? h.t + 0.4 : LEN), P = []; let y = q.y; for (let s = 0.7; s <= max; s += 0.6) { const n = g.phys.groundAt(q.x + dx * s, q.z + dz * s, 0.1, y + 0.7); if (n > y + 0.62) break; y = n; P.push({ s, x: q.x + dx * s, y, z: q.z + dz * s }); } return { P, dx, dz, len: P.length ? P[P.length - 1].s : 0 };
}
function strip(g, T, half, mat) {
  const n = T.P.length, a = new Float32Array(n * 9), u = new Float32Array(n * 9).fill(1), I = []; T.P.forEach((p, i) => { for (let j = 0; j < 3; j++) { const o = (j - 1) * half * (0.86 + 0.14 * Math.sin(i * 1.7 + j)), x = p.x + T.dz * o, z = p.z - T.dx * o; a[i * 9 + j * 3] = x; a[i * 9 + j * 3 + 1] = Math.max(p.y - 0.4, Math.min(p.y + 0.3, g.phys.groundAt(x, z, 0.05, p.y + 0.35))) + 0.028; a[i * 9 + j * 3 + 2] = z; } if (i) for (const j of [0, 1]) { const k = i * 3 + j; I.push(k - 3, k, k - 2, k - 2, k, k + 1); } });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(a, 3)); G.setIndex(I); G.computeVertexNormals(); const N = G.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); void u; const m = new THREE.Mesh(G, mat); m.material.side = THREE.DoubleSide; m.renderOrder = 2; m.receiveShadow = true; g.scene.add(m); return m;
}
const drop = (m) => { if (!m) return; m.parent?.remove(m); m.geometry.dispose(); m.material.dispose(); };
const edgeMat = () => new THREE.MeshBasicMaterial({ color: 0x9fd4e4, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
function endWarn(q) { drop(q.w?.m); q.w = null; }
function arm(g, q, T) { q.w = { t: WARN, T, m: null, yaw: q.yaw, say: 0, drip: 0 }; lamp(q, 0xff3a20, 0.8); const p = new THREE.Vector3(q.x, q.y + 1, q.z); g.audio.sfx('sk_siren', { pos: p, volume: 1 }); g.audio.sfx('sk_valve', { pos: p, volume: 0.9 }); if (!told) { told = true; g.hud.toast?.('放水の合図だ — 赤い灯の向く先から、横へ外れろ。灯は撃てば消える', 'warn'); } }

// ---------------------------------------------------------------- the water itself: a rolling front, foam on top, a sheet behind it
function front() {
  const nx = 26, prof = [[-1.7, 0.02], [-1.1, 0.16], [-0.55, 0.42], [-0.16, 0.72], [0.12, 0.86], [0.36, 0.78], [0.46, 0.58], [0.38, 0.36], [0.44, 0.14], [0.62, 0.0]], np = prof.length, a = new Float32Array((nx + 1) * np * 3), c = new Float32Array((nx + 1) * np * 3), I = []; for (let i = 0; i <= nx; i++) for (let j = 0; j < np; j++) if (i < nx && j < np - 1) { const k = i * np + j; I.push(k, k + 1, k + np, k + np, k + 1, k + np + 1); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(a, 3)); G.setAttribute('color', new THREE.BufferAttribute(c, 3)); G.setIndex(I); G.userData = { nx, prof }; const m = new THREE.Mesh(G, water()); m.frustumCulled = false; m.castShadow = true; return m;
}
function shapeFront(m, k, T) {
  const { nx, prof } = m.geometry.userData, P = m.geometry.attributes.position, C = m.geometry.attributes.color, np = prof.length; for (let i = 0; i <= nx; i++) { const u = (i / nx) * 2 - 1, e = Math.sqrt(Math.max(0, 1 - u ** 4)), h = k * e * (0.80 + 0.13 * Math.sin(u * 5.3 + T * 7) + 0.10 * Math.sin(u * 11.7 - T * 11)), lag = -0.55 * u * u + 0.12 * Math.sin(u * 7 + T * 9); for (let j = 0; j < np; j++) { const [z, y] = prof[j], n = 0.045 * Math.sin(i * 2.1 + j * 1.9 + T * 13), q = i * np + j, f = clamp((y - 0.34) * 2.1 + 0.35 * Math.sin(i * 1.7 + j * 2.3 + T * 10), 0, 1) * (j > 2 ? 1 : 0.6); P.setXYZ(q, u * HALF * (1 + 0.03 * n), Math.max(0, y * h + n * y), z * (0.6 + 0.4 * h) + lag + n); C.setXYZ(q, 0.075 + 0.55 * f, 0.125 + 0.53 * f, 0.13 + 0.52 * f); } } P.needsUpdate = C.needsUpdate = true; m.geometry.computeVertexNormals();
}
function release(g, q) {
  const T = q.w.track; endWarn(q); lamp(q, 0xff3a20, 0.5); if (!T || T.len < 3) return; const m = front(); g.scene.add(m); const sm = WETM(), s = strip(g, T, HALF * 1.12, sm); s.geometry.setDrawRange(0, 0); WAVES.push({ q, T, s: 0.8, t: 0, m, wet: s, out: 0, hit: new Set(), fx: 0 }); g.audio.sfx('sk_wave', { pos: new THREE.Vector3(q.x, q.y + 0.6, q.z), volume: 1 });
}
const at = (T, s) => { const i = clamp((s - 0.7) / 0.6, 0, T.P.length - 1), a = T.P[Math.floor(i)], b = T.P[Math.min(T.P.length - 1, Math.ceil(i))], k = i % 1; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }; };
let SWEPT = null;
function stepWaves(g, dt) {
  const E = g.effects.norm, P = g.player;
  for (const W of [...WAVES]) {
    W.t += dt; const T = W.T, s0 = W.s; if (!W.out) { W.s = Math.min(T.len, W.s + SPEED * dt); if (W.s >= T.len) W.out = 0.001; } else W.out += dt;
    const p = at(T, W.s), n = at(T, Math.min(T.len, W.s + 0.8)), k = clamp(W.t / 0.18, 0, 1) * (W.out ? clamp(1 - W.out / 0.45, 0, 1) : 1) * (1 - 0.25 * (W.s / LEN)); W.m.visible = k > 0.02; W.m.position.set(p.x, p.y, p.z); W.m.rotation.set(-Math.atan2(n.y - p.y, 0.8) * 0.8, Math.atan2(T.dx, T.dz), 0, 'YXZ'); shapeFront(W.m, k, W.t); W.wet.geometry.setDrawRange(0, Math.max(0, Math.floor((W.s - 0.7) / 0.6)) * 12); W.wet.material.opacity = 0.72 * clamp((5.5 - W.out) / 4, 0, 1);
    if (!W.out && E) for (let i = 0; i < 5; i++) { const o = rand(-HALF, HALF), v = rand(0.5, 1); E.spawn(p.x + T.dz * o + T.dx * 0.3, p.y + rand(0.3, 0.85) * k, p.z - T.dx * o + T.dz * 0.3, T.dx * SPEED * 0.62 * v + rand(-0.7, 0.7), rand(0.8, 3.0), T.dz * SPEED * 0.62 * v + rand(-0.7, 0.7), 0.60, 0.66, 0.68, 0.34, rand(0.3, 0.6), 0.10, 0.42, 7, 0.9); } if (W.out && W.out < 0.05 && E) for (let i = 0; i < 26; i++) { const o = rand(-HALF, HALF); E.spawn(p.x + T.dz * o, p.y + 0.3, p.z - T.dx * o, rand(-1.4, 1.4) - T.dx * 1.5, rand(1.5, 4.2), rand(-1.4, 1.4) - T.dz * 1.5, 0.60, 0.66, 0.68, 0.36, rand(0.4, 0.8), 0.10, 0.46, 7, 0.8); }
    if (!W.out && P && !P.dead && !W.hit.has(P)) { const x = P.pos.x - W.q.x, z = P.pos.z - W.q.z, al = x * T.dx + z * T.dz, off = Math.abs(x * T.dz - z * T.dx); if (al > s0 - 0.5 && al < W.s + 0.7 && off < HALF + 0.2) { const y = at(T, al).y; if (P.pos.y - y < 0.62 && P.pos.y - y > -1) { W.hit.add(P); SWEPT = { t: 0.95, W, side: x * T.dz - z * T.dx }; for (const [q, d] of [['legL', 9], ['legR', 9], ['stomach', 9]]) wearDown(P, q, d); g.camShake?.(0.4); g.audio.sfx('water_splash', { pos: P.pos.clone(), volume: 0.8 }); g.hud.toast?.('水に押し流された！', 'warn'); W.q.owner?.ctl?.squad?.bark('hit', true); } } }
    if (W.out > 5.6) { WAVES.splice(WAVES.indexOf(W), 1); W.m.parent?.remove(W.m); W.m.geometry.dispose(); drop(W.wet); }
  }
  if (SWEPT) { const S = SWEPT, T = S.W.T; S.t -= dt; if (S.t <= 0 || !P || P.dead) SWEPT = null; else { const v = 8.5 * Math.min(1, S.t / 0.5), k = Math.min(1, dt * 14); P.vel.x += (T.dx * v - P.vel.x) * k; P.vel.z += (T.dz * v - P.vel.z) * k; slow(0.5, 0.9); ail('水流', 0.6); } }
}
function stepGates(g, dt) {
  const E = g.effects.norm;
  for (const q of GATE) {
    if (q.shut > 0) { q.shut -= dt; if (q.shut <= 0) lamp(q, 0x3f8f62, 0.35); continue; } const w = q.w; if (!w) { if (q.cool > 0 && (q.cool -= dt) <= 0) lamp(q, 0x3f8f62, 0.35); continue; }
    w.t -= dt; const T = w.T, live = T && T.alive !== false; if (live && w.t > LOCK) { const a = Math.atan2(T.pos.x - q.x, T.pos.z - q.z); let d = a - q.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); q.yaw += clamp(d, -3.4 * dt, 3.4 * dt); if ((w.say -= dt) <= 0) { w.say = 0.12; drop(w.m); w.track = track(g, q, q.yaw); w.m = w.track.P.length > 2 ? strip(g, w.track, HALF, edgeMat()) : null; } } else if (!w.lock) { w.lock = true; drop(w.m); w.track = track(g, q, q.yaw); w.m = w.track.P.length > 2 ? strip(g, w.track, HALF, edgeMat()) : null; }
    q.head.rotation.y = q.yaw; const f = w.lock ? 0.34 : 0.15 + 0.05 * Math.sin(w.t * 9); if (w.m) w.m.material.opacity = f; q.glow.material.opacity = 0.55 + 0.35 * Math.sin(w.t * (w.lock ? 26 : 11)); q.bulb.material.color.setScalar(1).multiply(new THREE.Color(0xff3a20)).multiplyScalar(0.75 + 0.35 * Math.sin(w.t * (w.lock ? 26 : 11)));
    if ((w.drip -= dt) <= 0) { w.drip = 0.05; const dx = Math.sin(q.yaw), dz = Math.cos(q.yaw); E?.spawn(q.x + dx * 0.72, q.y + 0.77, q.z + dz * 0.72, dx * rand(0.6, 2.4), rand(-0.2, 0.5), dz * rand(0.6, 2.4), 0.6, 0.66, 0.68, 0.4, rand(0.25, 0.45), 0.04, 0.14, 8, 0.6); }
    if (w.t <= 0) { q.cool = 7; release(g, q); }
  }
}
export const gates = () => GATE;

// ---------------------------------------------------------------- how he fights
AI.sluice = function aiSluice(c, b, dt) {
  const S = c.squad, g = b.game, hp = b.health.total; if (!c.laid) { c.laid = true; layGates(g, b); for (const q of GATE) q.owner = b; }
  c.gateCd = (c.gateCd ?? 4) - dt; if (!c.angry && hp < b.health.max * 0.45) { c.angry = true; c.gateCd = Math.min(c.gateCd, 0.5); S.bark('angry', true); }
  if (c.gateCd > 0 || !COMBAT.has(b.state) || !b.target || b.target.alive === false || g.time - b.lastSeenT > 7) return undefined; const T = b.target;
  const L = GATE.filter((q) => !q.w && q.shut <= 0 && !(q.cool > 0)).map((q) => { const d = hdist(q, T.pos), tr = d > 4.5 && d < LEN - 2 && Math.abs(q.y - T.pos.y) < 4 ? track(g, q, Math.atan2(T.pos.x - q.x, T.pos.z - q.z)) : null; return { q, d, ok: tr && tr.len > d - 0.6 }; }).filter((o) => o.ok).sort((p, q) => Math.abs(p.d - 11) - Math.abs(q.d - 11));
  if (!L.length) { c.gateCd = 1.5; return undefined; } arm(g, L[0].q, T); if (c.angry) { const a0 = Math.atan2(T.pos.x - L[0].q.x, T.pos.z - L[0].q.z), two = L.slice(1).find((o) => Math.abs(Math.sin(Math.atan2(T.pos.x - o.q.x, T.pos.z - o.q.z) - a0)) > 0.5); if (two) arm(g, two.q, T); }
  c.gateCd = c.angry ? rand(8, 11) : rand(11, 15); S.bark('gate', true); if (Math.random() < 0.5) S.orderFlank(b.lastSeen || b.pos, 1); return undefined;
};

// ---------------------------------------------------------------- what he wears: the sedge hat, a straw rain cape, the key of the gates, a hand siren
function tier(L, pts, n, a0, a1, col, seed) {      // one row of straw: ragged at the bottom, outside and inside
  for (const side of [1, -1]) { const Q = (side > 0 ? [...pts].reverse() : pts).map(([x, y]) => new THREE.Vector2(x - (side > 0 ? 0 : 0.012), y)), g = new THREE.LatheGeometry(Q, n, a0, a1 - a0), P = g.attributes.position, m = Q.length; for (let i = 0; i < P.count; i++) { const c = Math.floor(i / m), r = i % m, k = side > 0 ? 1 - r / (m - 1) : r / (m - 1), s = Math.sin(c * 12.9898 + seed) * 43758.5453, h = s - Math.floor(s), f = 1 + (c % 2 ? 0.045 : -0.025) * k; P.setXYZ(i, P.getX(i) * f, P.getY(i) - 0.09 * h * k * k, P.getZ(i) * f); } g.computeVertexNormals(); L.push(piece(g, side > 0 ? col : 0x3a2f1b, 's')); }
}
function hat() {
  const L = [], y = 1.70, S1 = 0x9a8454; L.push(piece(S3.lathe([[0.0, 0.165], [0.05, 0.150], [0.19, 0.065], [0.345, -0.045], [0.352, -0.055], [0.335, -0.052], [0.18, 0.045], [0.0, 0.12]], 40), S1, 's', 0, y, 0.0)); for (const [r, h] of [[0.09, 0.128], [0.16, 0.085], [0.23, 0.040], [0.30, -0.010], [0.345, -0.048]]) L.push(piece(S3.tor(r, 0.0052).rotateX(Math.PI / 2), 0x5f4c2a, 's', 0, y + h, 0)); for (let i = 0; i < 20; i++) { const a = i * 0.31416; L.push(piece(S3.box(0.006, 0.004, 0.37, 0.001), 0x7c6840, 's', Math.sin(a) * 0.19, y + 0.066, Math.cos(a) * 0.19, 0.60, 0, 0)); const q = L[L.length - 1]; void q; L.pop(); const g = S3.box(0.007, 0.004, 0.36, 0.001).rotateX(0.565).translate(0, 0.068, 0.19).rotateY(a); L.push(piece(g, 0x7c6840, 's', 0, y, 0)); }
  L.push(piece(S3.tube([[0.10, y + 0.03, 0.02], [0.095, y - 0.10, 0.06], [0, y - 0.20, 0.10], [-0.095, y - 0.10, 0.06], [-0.10, y + 0.03, 0.02]], 0.006, 24), 0x6a2a22, 's')); return L;
}
function cape() {
  const L = [], a0 = Math.PI * 0.42, a1 = Math.PI * 1.58; tier(L, [[0.225, 1.16], [0.265, 1.02], [0.31, 0.84], [0.33, 0.74]], 54, a0, a1, 0x6d5c36, 1); tier(L, [[0.205, 1.34], [0.262, 1.24], [0.30, 1.10], [0.318, 1.00]], 54, a0, a1, 0x7d6a40, 2); tier(L, [[0.10, 1.50], [0.19, 1.455], [0.262, 1.36], [0.292, 1.22]], 54, a0 - 0.2, a1 + 0.2, 0x8d784a, 3); for (const g of L) g.scale(1, 1, 0.86);
  const a = -0.5, ax = (t, o = 0) => [Math.sin(a) * t + Math.cos(a) * o, 1.22 + Math.cos(a) * t - Math.sin(a) * o], bar = (geo, c, k, t, o = 0) => { const [x, y] = ax(t, o); L.push(piece(geo, c, k, x, y, -0.325, 0, 0, -a)); }; bar(S3.cyl(0.0155, 0.0155, 1.25, 12), 0x5a5f5e, 'm', 0.08); bar(S3.cyl(0.017, 0.017, 0.46, 12).rotateZ(Math.PI / 2), 0x5a5f5e, 'm', 0.70); for (const s of [1, -1]) bar(S3.cyl(0.022, 0.022, 0.10, 12).rotateZ(Math.PI / 2), RED, 's', 0.70, 0.20 * s); bar(S3.box(0.062, 0.10, 0.062, 0.006), 0x6b706e, 'm', -0.57); return L;
}
function siren() { return [piece(S3.cyl(0.075, 0.075, 0.09, 20).rotateZ(Math.PI / 2), 0x8e2a1e, 's', -0.235, 0.98, 0.02), piece(S3.lathe([[0.03, 0], [0.036, 0.03], [0.075, 0.085], [0.07, 0.085], [0.028, 0.02]], 20).rotateZ(Math.PI / 2), 0x8d9492, 'm', -0.28, 0.98, 0.02), piece(S3.cyl(0.008, 0.008, 0.09, 8), 0x8d9492, 'm', -0.20, 1.03, 0.09), piece(S3.sph(0.016), 0x1c1c1a, 's', -0.20, 1.08, 0.09)]; }

kitAdd({
  update(g, dt, dir) { for (const S of dir.squads) if (S.def.id === 'skm') { const b = S.boss; if (!b._gear && b.v?.rig) { b._gear = true; wearProp(b, B.head, hat()); wearProp(b, B.spine2, cape()); wearProp(b, B.pelvis, siren()); } } if (GATE.length) stepGates(g, dt); if (WAVES.length || SWEPT) stepWaves(g, dt); },
  reset() { for (const q of GATE) { drop(q.w?.m); unmark(q.tag); q.bulb.geometry.dispose(); q.bulb.material.dispose(); q.glow.material.dispose(); free(q.G); } for (const W of WAVES) { W.m.parent?.remove(W.m); W.m.geometry.dispose(); drop(W.wet); } GATE = []; WAVES = []; SWEPT = null; told = toldShot = false; },
});

// ---------------------------------------------------------------- the squad
BOSSES.skm = {
  id: 'skm', map: 'dam', kind: 'b_sekimori', escortKind: 'e_sekimori', escorts: [2, 3], chance: 0.3, ai: 'sluice', look: 'sluice', voice: 0.70,
  title: '灰沢ダムの水門番', en: 'KEEPER OF THE GATES', area: '谷底の導水路', music: 0.88, leash: 32,
  spots: [{ x: 14, z: -60 }, { x: 46, z: -100 }],
  onDeath() { for (const q of GATE) { if (q.w) endWarn(q); q.shut = 1e9; lamp(q, 0x17120f, 0); } },
  lines: {
    engage: ['川筋に立つな。……そこは水の通り道だ。', '四十年、一度も刻限を違えたことはない。', '水番の許しなく、谷へ下りたか。'],
    gate: ['放水、始め。', '合図は鳴らした。あとは知らん。', '一番、開け。……逃げるなら今だぞ。', '水が行くぞ。'],
    hit: ['言わんことではない。', '流木と同じだ、ただ流れていけ。', '水に逆らうな。'],
    angry: ['全門、開放だ。', '堰が切れる。……もう誰にも止められん。'],
    hurt: ['まだ、閉めるわけにはいかん。', '笠に穴が開いた。雨が漏る。'],
    loss: ['水番が一人、流された。', '持ち場を離れるな、水位を見ろ。'],
  },
};
LOOT.skm = ({ put }) => {
  put('l_sekimori'); put('a_762ap', { count: Math.round(rand(40, 60)) }); put('cash', { count: Math.round(rand(40000, 90000)) }); put('m_surg'); put(pick(['l_watch', 'l_chain', 'l_whiskey']));
};
