// ============================================================
// GREYZONE — 漏水監視員「木霊」 (灰沢ダム・監査廊の出口): forty years he listened for water behind the concrete. Now he listens for people.
// Fighting style: he does not look for you, he hears you, and he strikes the place where the sound was.
//  • 聴音 — shots, running and walking steps, things that fall: he keeps the last two places. Creeping (crouched or slow) is too quiet for him,
//    and something thrown makes its noise where it lands: that is where he strikes.
//  • 打診 — he kneels, sets his listening rod on the ground, a wave runs along the ground to that place. A circle whose ripples close in shows it
//    2.5 seconds ahead. Cover does not help (it comes through the ground); a few steps do. While he listens he does not shoot.
//  • The two horns on his back can be shot, each on its own: one gone = he hears half as far, and the strike that is on its way is off. Both gone = deaf for a while.
//  • Badly hurt he strikes the last two places, one after the other.
// Everything he hears is also written on the screen (ears): nobody needs the sound of the game to fight him. Nothing here kills by itself (wearDown).
// Debug: game.bosses.spawnSquad('kdm') on 灰沢ダム.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp, damp } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, slow, ail, wearDown, hdist, mark, unmark } from './boss-kit.js';
import { PUFF, DOT, CLOUD, WISPY, RAGGED, BURST } from './fx/puffs.js';

Object.assign(KINDS, {
  b_kodama: {
    name: '漏水監視員「木霊」', faction: 'scav', hp: 2.1, aim: 0.022, react: [0.24, 0.44], view: 44, color: 0x46533a, pants: 0x343b30, head: 0x8a6650,
    weapons: [['w_mpx', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_9ap',
    hat: 'hood', burst: [3, 6], courage: 0.95, boss: true,
  },
  e_kodama: {
    name: '木霊の巡視員', faction: 'scav', hp: 1.2, aim: 0.030, react: [0.25, 0.5], view: 56, color: 0x59614e, pants: 0x343b36, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_vk5', 2], ['w_g36c', 2]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_bump', 2], ['hm_ball', 1]],
    hat: 'helmet', burst: [3, 5], courage: 0.9,
  },
});
BOSS_KINDS.b_kodama = '木霊';
BOSS_BAG.kdm = 'bp_kodama';

// Recordings of these names: audio-defs.js. What is here sounds only until they are loaded. Low and short, never a row of blows.
registerSfx('kd_catch', { prio: 4, reverb: 0.2, gain: 0.4, vary: 0, ref: 11, fn(v, t, p) { v.tone(t, { type: 'sine', f: 300 * p, f2: 420 * p, a: 0.02, hold: 0.06, d: 0.22, g: 0.18 }); } });
registerSfx('kd_rod', { prio: 3, reverb: 0.15, gain: 0.4, vary: 0.04, ref: 7, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 520 * p, q: 1.4, a: 0.001, d: 0.1, g: 0.4 }); } });
registerSfx('kd_thump', { prio: 6, reverb: 0.25, gain: 0.6, vary: 0.04, ref: 11, fn(v, t, p) { v.tone(t, { type: 'sine', f: 74 * p, f2: 34, a: 0.004, d: 0.4, g: 0.5 }); v.nb(t, { type: 'lowpass', f: 420, f2: 120, sweep: 0.3, a: 0.004, d: 0.35, g: 0.35 }); } });
registerSfx('kd_horn', { prio: 4, reverb: 0.2, gain: 0.45, vary: 0.04, ref: 9, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 1500 * p, q: 2, a: 0.001, d: 0.14, g: 0.3 }); v.tone(t, { type: 'sine', f: 410 * p, f2: 300, a: 0.002, d: 0.3, g: 0.1 }); } });

const V3 = THREE.Vector3, _a = new V3(), _m = new THREE.Matrix4();
const RAD = 3.2;                                 // of the place that is struck
const WIND = 0.8, RUN = 1.7, NEXT = 1.1;         // kneel and set the rod · the wave on its way · to the second place
const EAR = 2.2, THING = 4, REACH = 58;          // how much further than others he hears people · and things that fall · but never further than this
const HORN_HP = 3, ONE_DOWN = 24, DEAF = 14;     // rounds a horn takes · seconds until a single horn is up again · both
const PALE = new THREE.Color(0.80, 0.90, 0.74), HOT = new THREE.Color(1.0, 0.34, 0.12), LAMP = new THREE.Color(1.0, 0.66, 0.22), CALM = new THREE.Color(0.36, 0.52, 0.36);
const KIND = { shot: '銃声', step: '足音', thing: '物音' };
let CASTS = [], told = {};
const say = (g, k, s, kind) => { if (told[k]) return; told[k] = true; g.hud.toast?.(s, kind); };

// ---------------------------------------------------------------- what he hears
/** Every noise that reaches a bot reaches his horns first (Bot.hear of this one man). */
function hark(c, b) {
  const g = b.game, hear = b.hear; c.ears = []; c.horns = [0, 1].map(() => ({ hp: HORN_HP, down: 0, fold: 0 })); c.hark = true;
  b.hear = function kodamaHear(pos, radius, src) { if (!this.alive || src === this || deaf(c)) return; if (src && this.hostileTo(src)) note(g, c, b, pos, radius, src); return hear.call(this, pos, radius, src); };
}
const up = (c) => (c.horns ? c.horns.filter((h) => h.down <= 0).length : 2), deaf = (c) => up(c) === 0;
function note(g, c, b, pos, radius, src) {
  const own = src.pos && hdist(pos, src.pos) < 2.5, k = !own ? 'thing' : radius >= 24 ? 'shot' : 'step', d = hdist(pos, b.pos), far = Math.min(REACH, radius * (own ? EAR : Math.max(1, Math.min(THING, 32 / radius))) * (up(c) < 2 ? 0.55 : 1));
  if (d > far || Math.abs((pos.y ?? b.pos.y) - b.pos.y) > 7) return; const L = c.ears, y = g.phys.groundAt(pos.x, pos.z, 0.1, (pos.y ?? b.pos.y) + 0.6), e = { x: pos.x, y, z: pos.z, t: g.time, k, me: src === g.player || k === 'thing' };
  if (L[0] && hdist(L[0], e) < 4.2) { if (e.k !== 'step' || L[0].k === 'step' || g.time - L[0].t > 1) L[0].k = e.k; Object.assign(L[0], { x: e.x, y: e.y, z: e.z, t: e.t, me: e.me }); } else { L.unshift(e); L.length = Math.min(2, L.length); }
}
/** Things that were thrown: whatever bounces is heard where it bounces (smoke and knives tell nobody else). */
function thrown(g, c, b) { for (const p of g.throwables?.live || []) { if (p.alive && p.bounces > (p._kd || 0)) { p._kd = p.bounces; const s = p.thrower || g.player; if (s && b.hostileTo(s) && !deaf(c)) note(g, c, b, { x: p.pos.x, y: p.pos.y, z: p.pos.z }, 9, { pos: { x: 1e4, z: 1e4 } }); } } }

// ---------------------------------------------------------------- the place that is struck, and the wave on its way to it: both lie on the ground
const LIE = { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }' }, OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
const circleMat = () => new THREE.ShaderMaterial({ ...LIE, uniforms: { uC: { value: PALE.clone() }, uK: { value: 0 }, uF: { value: 0 }, uT: { value: 0 } },
  fragmentShader: `uniform vec3 uC; uniform float uK, uF, uT; varying vec2 vU; void main() {
    float r = length(vU), rim = smoothstep(0.925, 0.945, r) * smoothstep(1.0, 0.99, r), w = fract(r * 3.0 + uT * (0.7 + 1.5 * uF)), wave = smoothstep(0.62, 0.86, w) * smoothstep(1.0, 0.94, w) * smoothstep(0.06, 0.2, r) * step(r, 0.93);      // ripples that run inwards, faster and faster
    float q = 1.0 - uF, disc = smoothstep(q - 0.01, q + 0.01, r) * step(r, 0.93) * 0.30, dot_ = 1.0 - smoothstep(0.045, 0.06, r), k = max(max(rim, wave * mix(0.34, 0.60, uF)), max(disc, dot_ * 0.9)) * uK; gl_FragColor = vec4(uC, k);${OUT}` });      // uF closes from the rim to the middle
const waveMat = () => new THREE.ShaderMaterial({ ...LIE, uniforms: { uC: { value: PALE.clone() }, uK: { value: 0 }, uS: { value: 0 } },
  fragmentShader: `uniform vec3 uC; uniform float uK, uS; varying vec2 vU; void main() {
    float d = uS - vU.y - 0.55 * vU.x * vU.x, c = 0.0; for (int i = 0; i < 4; i++) { float o = float(i) * 0.85, e = abs(d - o); c = max(c, smoothstep(0.17, 0.08, e) * (1.0 - 0.22 * float(i))); }
    float line = smoothstep(0.06, 0.03, abs(vU.x)) * step(vU.y, uS) * 0.35; gl_FragColor = vec4(uC, max(c, line) * (1.0 - smoothstep(0.72, 1.0, abs(vU.x))) * step(0.0, d + 0.2) * uK);${OUT}` });
function mesh(g, P, U, I, mat) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); const m = new THREE.Mesh(G, mat); m.frustumCulled = false; m.renderOrder = 4; g.scene.add(m); return m; }
const LIFT = 0.07;      // the roads of the dam lie a little over the walked height
function circle(g, x, y, z) {
  const RR = [0, 0.17, 0.33, 0.5, 0.67, 0.83, 0.94, 1], N = 44, P = [], U = [], I = [], V = [], tri = (a, b, c) => { if (V[a] && V[b] && V[c] && Math.max(P[a * 3 + 1], P[b * 3 + 1], P[c * 3 + 1]) - Math.min(P[a * 3 + 1], P[b * 3 + 1], P[c * 3 + 1]) < 0.6) I.push(a, b, c); };      // nothing hangs over an edge in the air
  for (const r of RR) for (let i = 0; i <= N; i++) { const a = (i / N) * 6.28319, lx = Math.cos(a) * r, lz = Math.sin(a) * r, X = x + lx * RAD, Z = z + lz * RAD, q = g.phys.groundAt(X, Z, 0.05, y + 0.9), ok = Math.abs(q - y) < 1; P.push(X, (ok ? q : y) + LIFT, Z); U.push(lx, lz); V.push(ok); }
  for (let j = 0; j < RR.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; tri(a, a + 1, b); tri(a + 1, b + 1, b); } return mesh(g, P, U, I, circleMat());
}
/** From the rod to the edge of the circle. Where a wall stands in between it goes on behind it: through the ground. */
function path(g, a, e) {
  const D = hdist(a, e), L = D - RAD; if (L < 1) return null; const dx = (e.x - a.x) / D, dz = (e.z - a.z) / D, P = [], U = [], I = [], W = 0.75, n = Math.ceil(L / 0.5); let y = a.y, v = 0, last = false;
  for (let i = 0; i <= n; i++) { const s = (i / n) * L, X = a.x + dx * s, Z = a.z + dz * s, q = g.phys.groundAt(X, Z, 0.05, Math.max(y, a.y + (e.y - a.y) * (s / D)) + 0.8), ok = Math.abs(q - y) < 0.8 || Math.abs(q - (a.y + (e.y - a.y) * (s / D))) < 0.6; if (!ok) { last = false; continue; } y = q;
    for (const k of [-1, 0, 1]) { const x = X + dz * W * k, z = Z - dx * W * k, h = g.phys.groundAt(x, z, 0.05, y + 0.5); P.push(x, (Math.abs(h - y) < 0.4 ? h : y) + LIFT, z); U.push(k, s); } if (last) for (const k of [0, 1]) I.push(v - 3 + k, v - 2 + k, v + k, v - 2 + k, v + 1 + k, v + k); v += 3; last = true; }
  if (!I.length) return null; const m = mesh(g, P, U, I, waveMat()); m.userData.L = L; return m;
}
const drop = (m) => { if (!m) return; m.parent?.remove(m); m.geometry.dispose(); m.material.dispose(); };

// ---------------------------------------------------------------- one strike
/** The listening rod: a steel bar with a beech ear piece. Model: foot at 0, 1.22 m. */
const rod = () => [piece(S3.cyl(0.0115, 0.0115, 1.10, 12), 0xa4a9a4, 'm', 0, 0.60, 0), piece(S3.cyl(0.0115, 0.002, 0.08, 12), 0x6f7674, 'm', 0, 0.04, 0), piece(S3.cyl(0.019, 0.019, 0.17, 14), 0x6b3f20, 's', 0, 0.86, 0), piece(S3.lathe([[0.012, 0], [0.020, 0.02], [0.050, 0.052], [0.056, 0.066], [0.050, 0.074], [0.0, 0.066]], 22), 0xa8763c, 's', 0, 1.13, 0), piece(S3.tor(0.0195, 0.004).rotateX(Math.PI / 2), 0xb08a3c, 'm', 0, 0.95, 0), piece(S3.tor(0.0195, 0.004).rotateX(Math.PI / 2), 0xb08a3c, 'm', 0, 0.77, 0)];
function begin(g, b, c, L) {
  const s = Math.sin(b.yaw), k = Math.cos(b.yaw), x = b.pos.x + s * 0.62 + k * 0.12, z = b.pos.z + k * 0.62 - s * 0.12, y = g.phys.groundAt(x, z, 0.05, b.pos.y + 0.5), at = { x, y: Math.abs(y - b.pos.y) < 0.6 ? y : b.pos.y, z };
  const o = { g, b, c, t: 0, at, over: 0, set: false, R: null, list: L.map((e, i) => ({ x: e.x, y: e.y, z: e.z, k: e.k, me: e.me, at: WIND + RUN + NEXT * i, st: 'wait', a: 0, dust: 0, m: circle(g, e.x, e.y, e.z), w: path(g, at, e) })) };
  CASTS.push(o); g.audio.sfx('kd_catch', { pos: b.pos.clone().setY(b.pos.y + 1.7), volume: 1 }); return o;
}
const live = (o) => o.list.filter((q) => q.st === 'wait');
function callOff(o) { for (const q of live(o)) { q.st = 'off'; q.a = 0; } }
function endCast(o) { for (const q of o.list) { drop(q.m); drop(q.w); q.m = q.w = null; } free(o.R); o.R = null; const i = CASTS.indexOf(o); if (i >= 0) CASTS.splice(i, 1); if (o.c.cast === o) o.c.cast = null; }
const inside = (P, q) => P && hdist(P.pos, q) < RAD && Math.abs(P.pos.y - q.y) < 2;
const EARTH = { r: 0.40, g: 0.37, b: 0.31 };
/** The ground jumps: clods straight up, a low bank of dust outwards. No fire, no smoke. */
function heave(g, q) {
  const E = g.effects.puffs; if (!E) return; const low = g.effects.low ? 0.5 : 1, dirt = (k) => ({ r: EARTH.r * k, g: EARTH.g * k, b: EARTH.b * k }), y0 = (x, z) => { const h = g.phys.groundAt(x, z, 0.05, q.y + 0.7); return Math.abs(h - q.y) < 0.9 ? h : q.y; };
  for (let i = 0; i < 70 * low; i++) { const a = rand(0, 6.28), r = RAD * Math.sqrt(Math.random()), x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r, k = 1 - 0.55 * (r / RAD); E.emit({ ...dirt(rand(0.55, 0.95)), kind: PUFF, f0: pick([RAGGED, RAGGED, WISPY]), f1: rand(0, 9), fps: 14, rot: rand(0, 6.28), rotV: rand(-0.8, 0.8), x, y: y0(x, z) + 0.1, z, vx: Math.cos(a) * 0.6, vy: rand(2.4, 7.2) * k, vz: Math.sin(a) * 0.6, grav: 6.5, drag: 1.3, a: rand(0.6, 0.9), life: rand(0.6, 1.15), s0: rand(0.2, 0.36), s1: rand(0.8, 1.5), ease: 1.7, soft: 0.3, near: 0.9, fin: 0.03, fout: 0.45 }); }
  for (let i = 0; i < 170 * low; i++) { const a = rand(0, 6.28), r = RAD * Math.sqrt(Math.random()), x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r, y = y0(x, z); E.emit({ ...dirt(rand(0.45, 1.0)), kind: DOT, x, y: y + 0.05, z, vx: rand(-0.8, 0.8), vy: rand(2.0, 6.2) * (1 - 0.4 * (r / RAD)), vz: rand(-0.8, 0.8), grav: 9.8, gy: y + 0.02, bounce: 0.25, a: 0.95, life: rand(0.7, 1.4), s0: rand(0.025, 0.085), s1: 0.03, soft: 0.02, near: 0.2, fin: 0, fout: 0.2 }); }
  for (let i = 0; i < 34 * low; i++) { const a = (i / (34 * low)) * 6.28 + rand(-0.1, 0.1), x = q.x + Math.cos(a) * RAD * 0.8, z = q.z + Math.sin(a) * RAD * 0.8, v = rand(2.2, 4.2); E.emit({ ...dirt(rand(0.95, 1.2)), kind: PUFF, f0: pick([CLOUD, WISPY]), f1: rand(0, 16), fps: 8, rot: rand(0, 6.28), rotV: rand(-0.4, 0.4), x, y: y0(x, z) + 0.15, z, vx: Math.cos(a) * v, vy: rand(0.1, 0.5), vz: Math.sin(a) * v, drag: 2.4, a: rand(0.35, 0.6), life: rand(0.9, 1.6), s0: 0.3, s1: rand(1.0, 1.7), ease: 1.8, soft: 0.5, near: 1.2, fin: 0.05, fout: 0.3 }); }
}
function strike(o, q) {
  const g = o.g, P = g.player; q.st = 'done'; q.a = 0; heave(g, q); g.audio.sfx('kd_thump', { pos: new V3(q.x, q.y + 0.2, q.z), volume: 1 }); if (!P || P.dead || !o.b.hostileTo(P)) return; const d = hdist(P.pos, q);
  if (inside(P, q)) { const k = d < 1.6 ? 1 : 1 - (d - 1.6) / 4; wearDown(P, 'legL', 18 * k); wearDown(P, 'legR', 18 * k); wearDown(P, 'stomach', 12 * k); wearDown(P, 'thorax', 14 * k); slow(0.45, 1.3); ail('衝撃', 1.3); g.camShake?.(0.55 * k); g.audio.sfx('hit_player', { volume: 0.5 }); o.c.squad.bark('hit', true); }
  else { if (d < 14) g.camShake?.(0.12); if (q.k === 'thing') say(g, 'lure', '音でおびき寄せた — 木霊は物が落ちた場所を叩く', 'good'); }
}
/** Small stones start to hop long before it comes: to be seen in high grass too. */
function tremble(g, q, f, dt) { const E = g.effects.puffs; if (!E) return; q.dust += dt * (18 + 90 * f) * (g.effects.low ? 0.5 : 1); while (q.dust > 1) { q.dust--; const a = rand(0, 6.28), r = RAD * Math.sqrt(Math.random()), x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r, h = g.phys.groundAt(x, z, 0.05, q.y + 0.7), y = Math.abs(h - q.y) < 0.9 ? h : q.y; if (Math.random() < 0.75) E.emit({ r: 0.50, g: 0.47, b: 0.40, kind: DOT, x, y: y + 0.03, z, vy: rand(0.7, 1.4) + 1.5 * f, grav: 9.8, gy: y + 0.02, bounce: 0.3, a: 0.9, life: rand(0.3, 0.55), s0: rand(0.016, 0.034), s1: 0.016, soft: 0.02, near: 0.2, fin: 0, fout: 0.2 }); else E.emit({ r: 0.48, g: 0.45, b: 0.39, kind: PUFF, f0: WISPY, f1: rand(0, 16), fps: 8, rot: rand(0, 6.28), x, y: y + 0.08, z, vy: 0.3 + 0.4 * f, drag: 1, a: 0.12 + 0.16 * f, life: rand(0.5, 0.8), s0: 0.1, s1: rand(0.35, 0.6), soft: 0.2, near: 0.7, fin: 0.1, fout: 0.4 }); } }
function stepCast(g, o, dt) {
  const b = o.b; o.t += dt; if (!b.alive && live(o).length) callOff(o);
  if (!o.set && o.t >= WIND * 0.7 && live(o).length) { o.set = true; o.R = build(rod()); o.R.position.set(o.at.x, o.at.y - 0.03, o.at.z); o.R.rotation.set(0.05, 0, -0.04); g.scene.add(o.R); g.audio.sfx('kd_rod', { pos: new V3(o.at.x, o.at.y + 0.1, o.at.z), volume: 1 }); }
  for (const q of o.list) {
    q.a += dt; const U = q.m.material.uniforms, W = q.w?.material.uniforms; U.uT.value += dt;
    if (q.st === 'wait') { const f = clamp(o.t / q.at, 0, 1), last = q.at - o.t < 0.7; U.uF.value = f; U.uC.value.copy(PALE).lerp(HOT, clamp((f - 0.35) * 2.2, 0, 1)); U.uK.value = clamp(q.a / 0.15, 0, 1) * (last ? 0.78 + 0.22 * Math.sin(o.t * 30) : 0.92); tremble(g, q, f, dt); if (W) { const s = clamp((o.t - (q.at - RUN)) / RUN, 0, 1); W.uS.value = s * (q.w.userData.L + 0.3); W.uC.value.copy(U.uC.value); W.uK.value = o.set && s > 0 ? 0.85 : 0; } if (o.t >= q.at) strike(o, q); }
    else { U.uK.value = damp(U.uK.value, 0, q.st === 'off' ? 9 : 5, dt); if (W) W.uK.value = damp(W.uK.value, 0, 9, dt); }
  }
  if (!live(o).length && (o.over += dt) > 0.8) endCast(o);
}

// ---------------------------------------------------------------- the horns
function hornHit(g, c, b, i) {
  const h = c.horns[i], K = h.mark, at = new V3(K.x, K.y, K.z); if (h.down > 0 || !b.alive) return; h.hp--; g.audio.sfx('impact_metal', { pos: at, volume: 0.8 }); for (let n = 0; n < 5; n++) g.effects.spark(at, { x: rand(-1, 1), y: rand(0, 1), z: rand(-1, 1) }, rand(2, 5), { k: 0.8 }); g.hud.hitMarker?.(h.hp <= 0, null); if (h.hp > 0) return;
  h.down = ONE_DOWN; g.audio.sfx('kd_horn', { pos: at, volume: 1 }); for (let n = 0; n < 14; n++) g.effects.spark(at, { x: rand(-1, 1), y: rand(0, 1), z: rand(-1, 1) }, rand(3, 7), { k: 0.9 }); const o = c.cast, cut = o && live(o).length; if (cut) callOff(o);
  if (deaf(c)) { for (const q of c.horns) q.down = DEAF; c.ears.length = 0; c.stun = 1.6; c.squad.bark('deaf', true); say(g, 'deaf', `ラッパを両方壊した — ${DEAF}秒間、木霊は音を拾えない`, 'good'); } else { c.stun = Math.max(c.stun || 0, 0.7); c.squad.bark('horn', true); say(g, 'horn', cut ? 'ラッパを壊した — 衝撃が止まった。残る片方も壊せば聞こえなくなる' : 'ラッパを片方壊した — 聞こえる距離が半分になった', 'good'); }
}
function mendHorns(c, dt) { let n = 0; for (const h of c.horns) if (h.down > 0 && (h.down -= dt) <= 0) { h.hp = HORN_HP; n++; } if (n === 2) c.squad.bark('mend', true); }

// ---------------------------------------------------------------- how he fights
AI.listen = function aiListen(c, b, dt) {
  const S = c.squad, g = b.game; if (!c.hark) hark(c, b); mendHorns(c, dt); thrown(g, c, b);
  if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.cd = Math.min(c.cd ?? 1, 0.5); S.bark('angry', true); }
  if (c.stun > 0) { c.stun -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.3); return b.lastSeen || undefined; }
  const o = c.cast; if (o) { const q = live(o)[0]; if (q) { b.moveDir = null; b.wantCrouch = true; if (b.state !== 'combat' && b.state !== 'cover') b.crouch = Math.min(1, (b.crouch || 0) + dt * 10); b.reactT = Math.max(b.reactT, 0.35); return { x: q.x, y: q.y + 1.2, z: q.z }; } return undefined; }
  c.cd = (c.cd ?? rand(1.5, 2.5)) - dt; if (c.cd > 0 || deaf(c) || b.state === 'patrol' || b.state === 'idle') return undefined;
  const ok = (e, age) => e && g.time - e.t < age && hdist(e, b.pos) > RAD + 1.6 && hdist(e, b.pos) < REACH && Math.abs(e.y - b.pos.y) < 7, [n, p] = c.ears; if (!ok(n, 2.5)) return undefined;
  c.cast = begin(g, b, c, c.angry && ok(p, 9) ? [n, p] : [n]); c.cd = c.angry ? rand(5, 6.5) : rand(6.5, 8.5); S.bark(n.k === 'thing' ? 'thing' : 'cast', true); say(g, 'rule', '音のした場所を叩いてくる — 円から出ろ。しゃがみ歩きは聞こえない', 'warn'); if (Math.random() < 0.5) S.orderFlank(n, 1); return n;
};

// ---------------------------------------------------------------- what he hears, for whoever plays without sound
let el = null; const CONE = (s, h) => `<svg width="26" height="22" viewBox="0 0 26 22" style="transform:scaleX(${s})"><path d="M25 9 L25 13 L16 14 Q9 15 3 21 L1 21 L1 1 L3 1 Q9 7 16 8 Z" fill="${h ? 'none' : '#d9cfa6'}" stroke="${h ? '#9aa09a' : '#f4eed2'}" stroke-width="1.6" ${h ? 'stroke-dasharray="3 2"' : ''}/>${h ? '<path d="M5 3 L21 19 M21 3 L5 19" stroke="#ff8a5a" stroke-width="2.6"/>' : ''}</svg>`;
function ears(g, dir) {
  const P = g.player, S = dir.squads.find((q) => q.def.id === 'kdm' && q.boss.alive && q.boss.ctl?.horns && P && !P.dead && q.boss.hostileTo(P) && (q.boss.ctl.engaged || q.boss.ctl.cast) && hdist(q.boss.pos, P.pos) < REACH + 4); if (!S || g.state !== 'raid') { el?.remove(); el = null; return; }
  if (!el) { el = document.createElement('div'); el.className = 'h-ears'; el.style.cssText = 'position:absolute;left:50%;top:27%;transform:translateX(-50%);display:flex;flex-direction:column;gap:4px;align-items:center;font:800 15px/1 "Helvetica Neue","Hiragino Sans","Noto Sans JP",sans-serif;color:#f2efe6;text-shadow:0 1px 3px #000;pointer-events:none;white-space:nowrap'; (document.getElementById('hud') || document.body).appendChild(el); }
  const c = S.boss.ctl, o = c.cast, L = o ? live(o) : [], e = c.ears[0], fresh = e?.me && g.time - e.t < 1.1, D = deaf(c), hit = L.find((q) => inside(P, q)), q = hit || L[0], left = Math.max(...c.horns.map((h) => h.down));
  const word = D ? `聞こえていない — あと ${Math.ceil(left)} 秒` : fresh ? `${KIND[e.k]}を聞かれた` : '聞かれていない', hot = fresh && !D, act = !q ? '' : hit ? `足元に衝撃が来る — 円から出ろ  ${Math.max(0, q.at - o.t).toFixed(1)}` : `${KIND[q.k]}の場所を叩く — 円に入るな  ${Math.max(0, q.at - o.t).toFixed(1)}`;
  const h = `<div style="display:flex;gap:8px;align-items:center;padding:5px 10px;background:rgba(10,11,13,.62);border:1px ${hot ? 'solid #ffb24a' : 'dashed #8f9a86'}">${CONE(1, c.horns[1].down > 0)}<span style="min-width:132px;text-align:center;color:${hot ? '#ffc871' : '#dfe6d6'}">${word}</span>${CONE(-1, c.horns[0].down > 0)}</div>${act ? `<div style="padding:6px 12px;font-size:16px;background:${hit ? 'rgba(150,26,12,.78)' : 'rgba(10,11,13,.66)'};border:${hit ? 2 : 1}px solid ${hit ? '#ff7a50' : '#c9b26a'}">${act}</div>` : ''}`; if (el._v !== h) { el.innerHTML = h; el._v = h; }
}

// ---------------------------------------------------------------- what he wears: two listening horns that open to the sides, as wide as he is tall to the shoulder; an amplifier on back and chest; the rod
const HX = 0.125, HY = 1.60, HZ = -0.235, LEN = 0.50, MOUTH = 0.235; const DIR = (s) => new V3(s * 0.80, 0.40, 0.46).normalize();
const bell = (t) => 0.026 + 0.050 * t + (MOUTH - 0.076) * t ** 3.1;
function flare(out) {      // twelve soft petals towards the mouth; out: the metal side, else the pale inside
  const L = []; for (let i = 0; i <= 18; i++) { const t = i / 18; L.push([bell(t) - (out ? 0 : 0.008), t * LEN]); } if (out) L.push([MOUTH + 0.010, LEN + 0.006], [MOUTH + 0.006, LEN + 0.016], [MOUTH - 0.006, LEN + 0.010]); else L.reverse(); if (!out) L.push([0, 0.02]);
  return ripple(S3.lathe(L, 72));
}
/** The petals: everything that lies on the horn follows them. */
function ripple(g) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), t = clamp(p.getY(i) / LEN, 0, 1), k = 1 + 0.055 * t ** 4 * Math.cos(Math.atan2(z, x) * 12); p.setX(i, x * k); p.setZ(i, z * k); } g.computeVertexNormals(); return g; }
const hoop = (r, t, y) => ripple(new THREE.TorusGeometry(r, t, 8, 96).rotateX(Math.PI / 2).translate(0, y, 0));
function horn(b, i) {
  const s = i ? -1 : 1, u = DIR(s), Q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), u), turn = (g) => g.applyQuaternion(Q), BR = 0x8c7238, VD = 0x4d6a58, L = [piece(turn(flare(true)), VD, 'm')];
  for (const t of [0.30, 0.62, 0.86]) L.push(piece(turn(hoop(bell(t) + 0.004, 0.0052, t * LEN)), BR, 'm')); L.push(piece(turn(S3.cyl(0.036, 0.040, 0.06, 20)), BR, 'm'), piece(turn(hoop(MOUTH + 0.003, 0.0085, LEN + 0.006)), BR, 'm'));
  const G = build(L), mat = new THREE.MeshStandardMaterial({ color: 0xc9bd94, roughness: 0.62, side: THREE.DoubleSide, emissive: LAMP.clone(), emissiveIntensity: 0.03 }), lin = new THREE.Mesh(turn(flare(false)), mat); lin.receiveShadow = true; G.add(lin);
  const o = { G, mat, s, H: new V3(s * HX, HY, HZ), M: new THREE.Matrix4(), W: new THREE.Matrix4(), u, h: halo(0xffb050, 1.0, 0) }; b.game.scene.add(o.h);
  for (const m of G.children) { m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.frustumCulled = false; m.onBeforeRender = m.onBeforeShadow = () => { const v = b.v; if (!v?.rig) return; _m.fromArray(v.rig.m, B.spine2 * 16); m.matrixWorld.multiplyMatrices(v.root.matrixWorld, _m).multiply(o.M); }; }
  b.v.root.add(G); return o;
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(1, 1, 1);
/** Every frame: fold, listen, glow, and where the ball to be shot at is. */
function stepHorns(g, b, dt) {
  const c = b.ctl, v = b.v; if (!b._horns || !v?.rig) return; const o = c?.cast, hot = b.alive && o && live(o).length, t = g.time;
  for (const [i, H] of b._horns.entries()) {
    const h = c?.horns?.[i], dn = !b.alive || h?.down > 0; H.f = damp(H.f || 0, dn ? 1 : 0, dn ? 9 : 4, dt); H.w = damp(H.w || 0, hot ? 1 : 0, 9, dt); const k = 1 + 0.10 * H.w + 0.02 * H.w * Math.sin(t * 22), idle = (1 - H.f) * (1 - H.w) * 0.12 * Math.sin(t * 0.9 + i * 2);
    _q.setFromEuler(_e.set(-0.30 * H.f, H.s * (0.55 * H.f) + idle, -H.s * 1.25 * H.f)); H.M.compose(H.H, _q, _s.setScalar(k)); H.mat.emissiveIntensity = dn ? 0 : 0.03 + H.w * (0.42 + 0.22 * Math.sin(t * 15)); H.mat.color.setHex(dn ? 0x5d594a : 0xc9bd94);
    _m.fromArray(v.rig.m, B.spine2 * 16); H.W.multiplyMatrices(v.root.matrixWorld, _m).multiply(H.M); _a.copy(H.u).multiplyScalar(LEN * 0.92).applyMatrix4(H.W); H.h.position.copy(_a); H.h.material.opacity = dn ? 0 : 0.20 * H.w; H.h.material.color.copy(CALM).lerp(LAMP, H.w); H.h.visible = H.h.material.opacity > 0.01;
    if (h && b.alive) { h.mark ||= mark({ x: 0, y: -99, z: 0, r: 0.235, hit: (am, by) => { if (by === g.player) hornHit(g, c, b, i); } }); _a.copy(H.u).multiplyScalar(LEN * 0.80).applyMatrix4(H.W); h.mark.x = _a.x; h.mark.y = h.down > 0 ? -99 : _a.y; h.mark.z = _a.z; }
  }
}
function pack() {
  const M = 0x3f4b34, D = 0x20231f, St = 0x9aa09a, BR = 0x8c7238, z = -0.235, L = [piece(S3.box(0.28, 0.40, 0.11, 0.03), D, 's', 0, 1.27, -0.145), piece(S3.box(0.32, 0.40, 0.135, 0.020), M, 's', 0, 1.25, z), piece(S3.box(0.34, 0.030, 0.150, 0.010), D, 's', 0, 1.44, z), piece(S3.box(0.34, 0.030, 0.150, 0.010), D, 's', 0, 1.06, z)];
  for (let i = 0; i < 5; i++) L.push(piece(S3.cyl(0.0125, 0.0125, 0.028, 12), i % 2 ? BR : St, 'm', -0.10 + i * 0.05, 1.395, z - 0.072, Math.PI / 2)); L.push(piece(S3.cyl(0.076, 0.082, 0.020, 30), D, 's', 0, 1.27, z - 0.072, Math.PI / 2), piece(S3.tor(0.074, 0.006), BR, 'm', 0, 1.27, z - 0.083)); for (let i = -3; i <= 3; i++) L.push(piece(S3.box(0.13 * Math.sqrt(1 - (i / 4.2) ** 2), 0.007, 0.006, 0.002), 0x6f776c, 'm', 0, 1.27 + i * 0.018, z - 0.083));
  for (let k = 0; k < 3; k++) L.push(piece(S3.tor(0.068 - k * 0.005, 0.011), 0x17191a, 's', 0.02, 1.125, z - 0.085 - k * 0.012));      // a coil of rubber hose
  // the yoke that carries the horns, and the hoses from them to his ears
  L.push(piece(S3.cyl(0.020, 0.020, 0.30, 16).rotateZ(Math.PI / 2), St, 'm', 0, HY, HZ), piece(S3.box(0.050, 0.17, 0.040, 0.008), D, 's', 0, 1.52, HZ)); for (const s of [-1, 1]) L.push(piece(S3.cyl(0.040, 0.040, 0.030, 20).rotateZ(Math.PI / 2), BR, 'm', s * 0.088, HY, HZ), piece(S3.tube([[s * 0.088, HY - 0.02, HZ + 0.02], [s * 0.125, HY - 0.11, HZ + 0.07], [s * 0.140, 1.49, -0.06], [s * 0.120, 1.475, 0.06], [s * 0.085, 1.42, 0.150]], 0.0105, 26), 0x17191a));
  // the rod, upright beside the case
  return L;
}
const slung = () => rod().map((g) => g.applyMatrix4(new THREE.Matrix4().compose(new V3(-0.205, 0.66, -0.275), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.03, 0, 0.05)), new V3(1, 1, 1))));
function meter() {      // on the chest: the needle of the amplifier
  const y = 1.325, z = 0.200, L = [piece(S3.box(0.190, 0.125, 0.060, 0.012), 0x3f4b34, 's', 0, y, z - 0.012), piece(S3.box(0.112, 0.078, 0.008, 0.004), 0x8c7238, 'm', -0.026, y + 0.008, z + 0.019), piece(S3.box(0.100, 0.066, 0.006, 0.003), 0xd8d2b6, 's', -0.026, y + 0.008, z + 0.022)];
  for (let i = 0; i < 9; i++) { const a = -0.85 + i * 0.2125; L.push(piece(S3.box(i % 4 ? 0.0022 : 0.0036, 0.010, 0.002, 0.0008), i > 6 ? 0xa83220 : 0x1d1f1c, 's', -0.026 + Math.sin(a) * 0.046, y - 0.018 + Math.cos(a) * 0.046, z + 0.026, 0, 0, -a)); } L.push(piece(S3.box(0.0026, 0.044, 0.002, 0.0008), 0xa83220, 's', -0.026 + Math.sin(0.5) * 0.020, y - 0.018 + Math.cos(0.5) * 0.020, z + 0.027, 0, 0, -0.5));
  for (const dy of [0.026, -0.022]) L.push(piece(S3.cyl(0.0155, 0.017, 0.020, 16), 0x17191a, 's', 0.062, y + dy, z + 0.026, Math.PI / 2)); for (const s of [-1, 1]) L.push(piece(S3.tube([[s * 0.088, y + 0.055, z - 0.010], [s * 0.110, 1.44, 0.150], [s * 0.120, 1.50, 0.05]], 0.0075, 14), 0x2a2620)); return L;
}
function gear(b) {
  b._gear = true; wearProp(b, B.spine2, [...pack(), ...meter()], { pack: { x: 0.165, y0: 1.04, y1: 1.46, z: -0.315 } }); b._rod = wearProp(b, B.spine2, slung()); b._horns = [0, 1].map((i) => horn(b, i));
}
function strip(b) { if (!b?._horns) return; for (const H of b._horns) { free(H.G); H.mat.dispose(); H.h.parent?.remove(H.h); H.h.material.dispose(); } b._horns = null; }

const dropMarks = (c) => { for (const h of c?.horns || []) if (h.mark) { unmark(h.mark); h.mark = null; } };
let MINE = [];
kitAdd({
  update(g, dt, dir) {
    for (const S of dir.squads) if (S.def.id === 'kdm') { const b = S.boss; if (!b._gear && b.v?.rig) { gear(b); MINE.push(b); } stepHorns(g, b, dt); if (b._rod) b._rod.visible = !b.ctl?.cast?.R; }
    for (const o of [...CASTS]) stepCast(g, o, dt); ears(g, dir);
  },
  reset() { el?.remove(); el = null; for (const o of [...CASTS]) endCast(o); for (const b of MINE) { strip(b); dropMarks(b.ctl); } MINE = []; CASTS = []; told = {}; },
});
/** For tests: the strikes that are on their way. */
export const casts = () => CASTS;

// ---------------------------------------------------------------- the squad
BOSSES.kdm = {
  id: 'kdm', map: 'dam', kind: 'b_kodama', escortKind: 'e_kodama', escorts: [2, 3], chance: 0.3, ai: 'listen', look: 'listener', voice: 0.76,
  title: '水音を聴き続ける監視員', en: 'THE LEAK LISTENER', area: '監査廊の出口', music: 0.92, leash: 30,
  spots: [{ x: 20.5, z: -19.5 }, { x: 24.5, z: -14.5 }, { x: -24.5, z: -24.5 }],
  onDeath(c) { c.stun = 0; dropMarks(c); },
  lines: {
    engage: ['……足音。壁の向こうの水より、よく響く。', '静かにしろ。堤体の声が聞こえん。', '四十年、この耳で漏れを探してきた。お前も漏れの一つだ。'],
    cast: ['そこだ。', '聞こえたぞ。……今の場所だな。', '打診する。動くなよ。'],
    thing: ['何か落ちたな。そこか。', '……物音。そこにいる。'],
    hit: ['手応えあり。空洞はそこだ。', 'よく響いた。'],
    horn: ['片耳が……！　まだ、もう片方がある。', 'ラッパを撃つな。水が聞こえなくなる。'],
    deaf: ['聞こえん……何も聞こえん！', '静かすぎる。……どこだ、どこにいる！'],
    mend: ['……戻った。聞こえるぞ。'],
    angry: ['二か所とも聞こえている。', '水音が大きくなった。……もう堰は持たん。'],
    hurt: ['軋んだだけだ。まだ割れてはいない。', '滲みたな。……大した量ではない。'],
    loss: ['足音が一つ減った。', '巡視が途切れた。続けろ。'],
  },
};
LOOT.kdm = ({ put }) => {
  put('l_kodama'); put('a_9ap', { count: Math.round(rand(50, 80)) }); put('cash', { count: Math.round(rand(50000, 100000)) }); put('m_surg'); put(pick(['l_watch', 'l_chain', 'l_whiskey'])); if (Math.random() < 0.3) put('kc_dm_ops'); if (Math.random() < 0.07) put('kc_dm_gauge');   // 操作室カード / 計測室カード
};
