// ============================================================
// GREYZONE — 蜂飼い「熊蜂」 (灰沢ダム・旧宿舎の裏): the beekeeper who came for the lime trees and stayed when everybody left. His bees do not make honey any more.
// Fighting style: he sends something after you that no cover stops.
//  • 巣箱 — hives stand round his camp. From one of them, or from the one on his own back, a swarm comes out and follows his target.
//    Bees hunt what moves: run and they fall behind, crouch without moving and they lose you, smoke drives them home.
//    They sting and spoil the aim; they do not kill.
//  • A hive that is shot to pieces sends nobody any more.
//  • 投げ巣箱 — badly hurt he takes the hives off his pole and throws them.
// Debug: game.bosses.spawnSquad('kmb') on 灰沢ダム.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp, damp } from './utils.js';
import { smokeBlocksLOS } from './throwables.js';
import { PUFF, WISPY } from './fx/puffs.js';
import { kitAdd, BONE as B, S3, piece, build, free, wearProp, ail, wearDown, hdist, mark, unmark, ring, flask, lobVel, spot, layOnce, floorAt } from './boss-kit.js';

Object.assign(KINDS, {
  b_kumabachi: {
    name: '蜂飼い「熊蜂」', faction: 'scav', hp: 2.5, aim: 0.024, react: [0.25, 0.45], view: 54, color: 0xa39a78, pants: 0x8d8465, head: 0x3a342a,
    weapons: [['w_hk416', 1]], armor: [['ar_elite', 1]], helmet: [[null, 1]], ammo: 'a_556ap',
    hat: 'hood', burst: [4, 8], courage: 0.95, boss: true,
  },
  e_kumabachi: {
    name: '熊蜂の採蜜人', faction: 'scav', hp: 1.2, aim: 0.032, react: [0.25, 0.5], view: 50, color: 0x8c8468, pants: 0x6a6450, head: 0x3a342a,
    weapons: [['w_kr556', 3], ['w_vk5', 2], ['w_m1014', 2]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_ball', 1], [null, 1]],
    hat: 'hood', burst: [3, 6], courage: 0.9,
  },
});
BOSS_KINDS.b_kumabachi = '熊蜂';
BOSS_BAG.kmb = 'bp_kumabachi';

// a soft hum: many wings, no tone that sticks out
registerSfx('km_hum', { prio: 3, reverb: 0.05, gain: 0.34, vary: 0.05, ref: 4, fn(v, t, p) { for (const [f, g] of [[172, 0.10], [181, 0.09], [233, 0.05], [356, 0.022]]) v.tone(t, { type: 'triangle', f: f * p, f2: f * p * rand(0.95, 1.06), a: 0.18, hold: 0.35, d: 0.3, g }); v.nb(t, { type: 'bandpass', f: 420 * p, q: 1.2, a: 0.2, d: 0.55, g: 0.05 }); } });
registerSfx('km_open', { prio: 4, reverb: 0.2, gain: 0.55, vary: 0.05, ref: 8, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 800 * p, q: 2, a: 0.001, d: 0.07, g: 0.3 }); v.tone(t + 0.05, { type: 'triangle', f: 150 * p, f2: 240 * p, a: 0.12, hold: 0.2, d: 0.4, g: 0.14 }); } });
registerSfx('km_crack', { prio: 4, reverb: 0.2, gain: 0.6, vary: 0.05, ref: 9, fn(v, t, p) { for (const [q, f] of [[0, 900], [0.05, 600], [0.12, 1100]]) v.nb(t + q, { type: 'bandpass', f: f * p, q: 1.6, a: 0.001, d: 0.08, g: 0.3 }); } });
registerSfx('km_sting', { prio: 3, reverb: 0, gain: 0.3, vary: 0.1, ref: 3, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 2600 * p, q: 2, a: 0.001, d: 0.03, g: 0.2 }); } });

// ---------------------------------------------------------------- hives: two boxes of weathered boards, a tin lid, a stone on it, the slot they fly through
const OCHRE = 0xa8812e, CREAM = 0xa99c78, TIN = 0x80868a, WOODD = 0x59422a;
function hive(k = 1) {
  const L = [], box = (y, h, c) => { L.push(piece(S3.box(0.36, h, 0.30, 0.006), c, 's', 0, y + h / 2, 0), piece(S3.box(0.372, 0.014, 0.312, 0.004), WOODD, 's', 0, y + h, 0)); for (const s of [1, -1]) L.push(piece(S3.box(0.10, 0.022, 0.02, 0.005), 0x2a2018, 's', 0, y + h * 0.62, 0.151 * s), piece(S3.box(0.014, h, 0.312, 0.003), WOODD, 's', 0.176 * s, y + h / 2, 0)); };
  box(0.03, 0.20, OCHRE); box(0.244, 0.17, CREAM); L.push(piece(S3.box(0.40, 0.03, 0.40, 0.006), WOODD, 's', 0, 0.015, 0.03), piece(S3.box(0.24, 0.018, 0.012, 0.002), 0x0c0a08, 's', 0, 0.045, 0.150), piece(S3.box(0.41, 0.035, 0.35, 0.008), TIN, 'm', 0, 0.437, 0)); for (let i = -1; i < 2; i++) L.push(piece(S3.box(0.008, 0.004, 0.35, 0.001), 0x5f6468, 'm', i * 0.11, 0.456, 0));
  if (k) { L.push(piece(new THREE.IcosahedronGeometry(0.075, 1).scale(1.3, 0.6, 1), 0x6a675f, 's', 0.06, 0.495, -0.02)); for (const [x, z] of [[-0.15, -0.11], [0.15, -0.11], [-0.15, 0.13], [0.15, 0.13]]) L.push(piece(S3.cyl(0.018, 0.022, 0.24, 8), WOODD, 's', x, -0.12, z)); } return L;
}
export const hives = () => HIVES;      // for tests
let HIVES = [], SWARMS = [], told = false, toldH = false;
function setHive(g, b, x, y, z, yaw) { const G = build(hive()); G.position.set(x, y + 0.235, z); G.rotation.y = yaw; g.scene.add(G); const h = { G, x, y, z, b, hp: 3, cd: rand(0, 3), tag: null, life: 0, idle: cluster(g, 16, 0.55) }; h.tag = mark({ x, y: y + 0.46, z, r: 0.27, hit: (am, by) => crack(g, h, by) }); HIVES.push(h); return h; }
function crack(g, h, by) {
  if (h.hp <= 0) return; h.hp--; const p = new THREE.Vector3(h.x, h.y + 0.5, h.z); g.audio.sfx('km_crack', { pos: p, volume: h.hp ? 0.5 : 1 }); splinters(g, p, h.hp ? 5 : 16); if (by === g.player) g.hud.hitMarker?.(h.hp <= 0, null); if (h.hp > 0) return;
  unmark(h.tag); free(h.G); const q = build([...hive().filter((e, i) => i % 3 !== 1)]); q.position.set(h.x, h.y + 0.02, h.z); q.rotation.set(0.10, h.G.rotation.y, 1.5); q.position.y += 0.16; g.scene.add(q); h.G = q; if (by === g.player && !toldH) { toldH = true; g.hud.toast?.('巣箱を壊した — ここからはもう飛んでこない', 'good'); }
}
function splinters(g, p, n) { for (let i = 0; i < n; i++) g.effects.puffs.emit({ kind: PUFF, f0: WISPY, f1: rand(0, 16), x: p.x + rand(-0.15, 0.15), y: p.y + rand(-0.2, 0.2), z: p.z + rand(-0.15, 0.15), vx: rand(-1.6, 1.6), vy: rand(0, 1.6), vz: rand(-1.6, 1.6), grav: 2, drag: 1.5, life: rand(0.5, 1), s0: 0.08, s1: 0.36, a: 0.4, r: 0.20, g: 0.15, b: 0.09 }); }
function dropHive(h) { unmark(h.tag); free(h.G); h.idle.free(); const i = HIVES.indexOf(h); if (i >= 0) HIVES.splice(i, 1); }

// ---------------------------------------------------------------- the bees: points that fly their own loops round a middle; the body dark and yellow, the wings a pale blur
function cluster(g, n, r) {
  const geo = new THREE.BufferGeometry(), A = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) A[i] = Math.random(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('aR', new THREE.BufferAttribute(A, 4));
  const m = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: { uT: { value: rand(0, 99) }, uC: { value: new THREE.Vector3() }, uL: { value: new THREE.Vector3() }, uR: { value: r }, uK: { value: 0 }, uH: { value: 800 }, uDim: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT, uR, uK, uH; uniform vec3 uC, uL; attribute vec4 aR; varying float vA, vS; varying vec2 vD;
      vec3 at(float t) { float a = aR.x * 6.283 + t * (1.9 + 2.6 * aR.y), b = aR.z * 6.283 + t * (1.3 + 2.1 * aR.w), q = uR * (0.25 + 0.75 * sqrt(aR.w)); vec3 p = vec3(cos(a) * cos(b * 0.6), 0.75 * sin(b) * 0.8, sin(a) * cos(b * 0.5 + 1.0)) * q; p += 0.16 * uR * vec3(sin(t * 9.0 + aR.x * 40.0), sin(t * 11.0 + aR.y * 40.0), cos(t * 8.0 + aR.z * 40.0)); return uC + p - uL * aR.y * 0.9; }
      void main() { vec3 p = at(uT), q = at(uT + 0.02); vec4 v = viewMatrix * vec4(p, 1.0), w = viewMatrix * vec4(q, 1.0); vec2 d = w.xy / -w.z - v.xy / -v.z; vD = normalize(d + 1e-6); vS = fract(aR.x * 17.0 + uT * 23.0); vA = step(aR.w * 0.98, uK); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uH * 0.046 / -v.z, 2.2, 46.0); }`,
    fragmentShader: `uniform float uDim; varying float vA, vS; varying vec2 vD; void main() { if (vA < 0.5) discard; vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y; vec2 q = vec2(dot(p, vD), dot(p, vec2(-vD.y, vD.x))); float body = smoothstep(1.0, 0.72, length(q / vec2(0.58, 0.27))), st = step(0.5, fract(q.x * 3.6 + 0.2)) * step(q.x, 0.24), wing = smoothstep(1.0, 0.3, length((q - vec2(0.02, 0.0)) / vec2(0.26, 0.86))) * (0.22 + 0.20 * vS);
      vec3 c = mix(vec3(0.020, 0.013, 0.008), vec3(0.62, 0.34, 0.045), st); float a = max(body, wing); if (a < 0.03) discard; gl_FragColor = vec4(mix(vec3(0.62, 0.60, 0.55), c, body) * uDim, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = 7; g.scene.add(m);
  return { m, set(x, y, z, k, dt, lx = 0, lz = 0) { const U = m.material.uniforms; U.uT.value += dt; U.uC.value.set(x, y, z); U.uL.value.set(lx, 0, lz); U.uK.value = k; U.uH.value = g.renderer?.domElement?.height || innerHeight; U.uDim.value = g.night ? 0.28 : 0.9; m.visible = k > 0.01; }, r(v) { m.material.uniforms.uR.value = v; }, free() { m.parent?.remove(m); geo.dispose(); m.material.dispose(); } };
}
function swarm(g, b, from, T) { if (SWARMS.length >= 3) return null; const s = { b, T, p: from.clone(), v: new THREE.Vector3(), c: cluster(g, 190, 0.62), t: 0, life: 15, lost: 0, still: 0, st: 0, hum: 0, path: null, pi: 0, re: 0, home: from.clone() }; SWARMS.push(s); g.audio.sfx('km_open', { pos: from, volume: 1 }); if (!told && T === g.player) { told = true; g.hud.toast?.('蜂の群れが来る — 走って引き離すか、しゃがんで動くな', 'warn'); } return s; }
function endSwarm(s) { s.c.free(); const i = SWARMS.indexOf(s); if (i >= 0) SWARMS.splice(i, 1); }
function stepSwarms(g, dt) {
  const P = g.player; for (const s of [...SWARMS]) {
    s.t += dt; const T = s.T, me = T === P, gone = !T || (me ? P.dead : !T.alive); if (s.t > s.life || gone) s.leave = s.leave || 0.001;
    const ty = me ? P.eye.y - 0.32 : T.pos.y + 1.3, d = Math.hypot(T.pos.x - s.p.x, ty - s.p.y, T.pos.z - s.p.z), smoky = smokeBlocksLOS(s.p.x, s.p.y, s.p.z, T.pos.x, ty, T.pos.z); if (smoky && d < 9 && !s.leave) { s.leave = 0.001; if (me) g.hud.toast?.('煙で蜂が散った', 'good'); }
    // they hunt what moves
    const low = me ? (P.hitStance ?? P.crouchK ?? 0) > 0.7 : false, sp = me ? Math.hypot(P.vel.x, P.vel.z) : Math.hypot(T.vel?.x || 0, T.vel?.z || 0); s.still = low && sp < 0.35 ? s.still + dt : Math.max(0, s.still - dt * 3); if (s.still > 1.5 && !s.leave && !s.lost) { s.lost = 3.5; if (me) g.hud.toast?.('蜂が見失った — まだ動くな', 'good'); } if (s.lost > 0) { s.lost -= dt; if (!low || sp > 1) { if (d < 6) s.lost = 0; } else if (s.lost <= 0) s.leave = 0.001; }
    let gx = T.pos.x, gy = ty, gz = T.pos.z, v = s.T && d > 12 ? 5.2 : 4.3; if (s.leave) { s.leave += dt; gx = s.p.x + Math.sin(s.t) * 2; gz = s.p.z + Math.cos(s.t * 1.3) * 2; gy = s.p.y + 3; v = 1.6; } else if (s.lost > 0) { gx += Math.sin(s.t * 1.7) * 2.6; gz += Math.cos(s.t * 1.3) * 2.6; gy += 0.5; v = 2.4; }
    else if (!g.phys.los(s.p.x, s.p.y, s.p.z, T.pos.x, ty, T.pos.z)) { if ((s.re -= dt) <= 0) { s.re = 0.9; s.path = s.b.mgr.nav.findPath(s.p.x, s.p.z, T.pos.x, T.pos.z, 5000); s.pi = 1; } const q = s.path?.[Math.min(s.pi, s.path.length - 1)]; if (q) { if (hdist(q, s.p) < 0.9 && s.pi < s.path.length - 1) s.pi++; gx = q.x; gz = q.z; gy = (q.y ?? g.phys.groundAt(q.x, q.z, 0.1, s.p.y + 0.8)) + 1.35; } } else s.path = null;
    const l = Math.hypot(gx - s.p.x, gy - s.p.y, gz - s.p.z) || 1, k = l < 0.5 ? l / 0.5 : 1, acc = d < 2 ? 5 : 2.6; s.v.x = damp(s.v.x, ((gx - s.p.x) / l) * v * k, acc, dt); s.v.y = damp(s.v.y, ((gy - s.p.y) / l) * v * k, acc, dt); s.v.z = damp(s.v.z, ((gz - s.p.z) / l) * v * k, acc, dt); s.p.addScaledVector(s.v, dt); const fl = g.phys.groundAt(s.p.x, s.p.z, 0.05, s.p.y + 0.3) + 0.45; if (s.p.y < fl && !s.leave) s.p.y = damp(s.p.y, fl, 6, dt);
    const near = d < 1.25 && !s.leave && !(s.lost > 0); s.c.r(s.leave ? 0.7 + s.leave * 1.1 : near ? 0.85 : 0.62); s.c.set(s.p.x, s.p.y, s.p.z, clamp(s.t / 0.9, 0, 1) * (s.leave ? clamp(1 - s.leave / 2.4, 0, 1) : 1), dt, s.v.x * 0.16, s.v.z * 0.16); if (s.leave > 2.4) { endSwarm(s); continue; }
    if (hdist(s.p, P.pos) < 26 && (s.hum -= dt) <= 0) { s.hum = 0.62; g.audio.sfx('km_hum', { pos: s.p.clone(), volume: s.leave ? 0.35 : near && me ? 1 : 0.8, pitch: near ? 1.12 : 1 }); }
    if (near && (s.st -= dt) <= 0) { s.st = 0.5; wearDown(T, pick(['armL', 'armR', 'thorax', 'legL', 'legR', 'stomach']), 4); if (me) { ail('蜂', 0.9); g.camShake?.(0.13); P.pitch += rand(-0.012, 0.012); P.yaw += rand(-0.016, 0.016); g.audio.sfx('km_sting', { pos: P.pos.clone(), volume: 0.7 }); } }
  }
}

// ---------------------------------------------------------------- how he fights
function throwHive(g, b, c, T) {
  const d = hdist(T.pos, b.pos), p = spot(b, T.pos, Math.atan2(b.pos.x - T.pos.x, b.pos.z - T.pos.z), Math.min(3, d * 0.35), Math.min(5.5, d * 0.6)); if (!p) return false; const to = { x: p.x, y: g.phys.groundAt(p.x, p.z, 0.1, T.pos.y + 1) + 0.03, z: p.z }, from = b.eyePos(new THREE.Vector3()); from.y += 0.25; const L = lobVel(g, from, to, [0.8, 0.95, 0.6, 0.45]); if (!L) return false; const G = b.hung?.[c.thrown | 0]; if (G) G.visible = false; c.thrown = (c.thrown | 0) + 1; b.v?.play('throw', 1.35); ring(g, to.x, to.y - 0.03, to.z, 1.0, 0xe0a830, L.T); g.audio.sfx('grenade_throw', { pos: from.clone(), volume: 0.7 });
  flask(g, { from, v: L.v, mesh: build(hive(0)), spin: 4, land: (at) => { const y = floorAt(g, at.x, at.z, at.y + 0.2), q = new THREE.Vector3(at.x, y + 0.5, at.z); g.audio.sfx('km_crack', { pos: q, volume: 1 }); splinters(g, q, 18); const M = build(hive(0).filter((e, i) => i % 3 !== 1)); M.position.set(at.x, y + 0.19, at.z); M.rotation.set(0.1, rand(0, 6.28), 1.55); g.scene.add(M); HIVES.push({ G: M, x: at.x, y, z: at.z, b, hp: 0, cd: 1e9, tag: null, idle: cluster(g, 1, 0.1) }); if (b.alive) swarm(g, b, q, T); } }); return true;
}
AI.beekeeper = function aiBeekeeper(c, b, dt) {
  const S = c.squad, g = b.game; for (const s of layOnce(c, g, b, dt, 4, { r0: 3.5, r1: 17, gap: 6, open: 2 }) || []) setHive(g, b, s.x, s.y, s.z, rand(0, 6.28)); c.beeCd = (c.beeCd ?? rand(1.5, 2.5)) - dt; if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.beeCd = Math.min(c.beeCd, 0.6); S.bark('angry', true); }
  if (c.open) { c.open -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.2); if (c.open <= 0) { c.open = 0; const p = b.pos.clone(); p.y += 1.3; p.x -= Math.sin(b.yaw) * 0.3; p.z -= Math.cos(b.yaw) * 0.3; if (c.T) swarm(g, b, p, c.T); } return b.lastSeen || undefined; }
  if (!COMBAT.has(b.state) || !b.lastSeen || !b.target || b.target.alive === false || g.time - b.lastSeenT > 10) return undefined; const T = b.target, d = hdist(T.pos, b.pos);
  if (c.beeCd > 0 || SWARMS.filter((s) => !s.leave).length >= (c.angry ? 2 : 1)) return undefined;
  if (c.angry && (c.thrown | 0) < 2 && b.visible && d > 5 && d < 22 && throwHive(g, b, c, T)) { c.beeCd = rand(7, 9); S.bark('toss', true); S.orderFlank(b.lastSeen, 1); return b.lastSeen; }
  const h = HIVES.filter((q) => q.hp > 0 && hdist(q, T.pos) < 30).sort((p, q) => hdist(p, T.pos) - hdist(q, T.pos))[0];
  if (h) { h.shake = 0.9; swarm(g, b, new THREE.Vector3(h.x, h.y + 0.6, h.z), T); S.bark('bees', true); } else if ((c.thrown | 0) < 2) { c.open = 0.9; c.T = T; S.bark('bees', true); } else { c.beeCd = 5; return undefined; } c.beeCd = c.angry ? rand(7, 9) : rand(10, 13); S.orderFlank(b.lastSeen, 1); return undefined;
};

// ---------------------------------------------------------------- what he carries: a carrying pole across the shoulders with a hive on either end, straw hat with a black veil, the smoker on the belt
const POLE = { y: 1.545, z: -0.155, x: 0.60 };
function pole() { const L = [], q = [[-0.80, 1.50, POLE.z], [-0.45, 1.545, POLE.z], [0, 1.56, POLE.z], [0.45, 1.545, POLE.z], [0.80, 1.50, POLE.z]]; L.push(piece(S3.tube(q, 0.019, 40), 0x7a5a34, 's'), piece(S3.box(0.20, 0.05, 0.10, 0.02), 0x5a4a34, 's', 0, 1.565, POLE.z)); for (const s of [1, -1]) L.push(piece(S3.cyl(0.024, 0.024, 0.02, 12), 0x3a2a1a, 's', 0.795 * s, 1.50, POLE.z, 0, 0, Math.PI / 2)); return L; }
function hung(s) { const x = POLE.x * s, L = hive(0).map((q) => q.scale(0.80, 0.80, 0.80).rotateY(s * 0.25).translate(x, 0.86, POLE.z)); for (const [u, w] of [[-0.13, -0.11], [0.13, -0.11], [-0.13, 0.11], [0.13, 0.11]]) L.push(piece(S3.tube([[x, 1.52, POLE.z], [x + u * 0.9, 1.33, POLE.z + w * 0.9], [x + u * 1.1, 1.21, POLE.z + w * 1.1], [x + u * 1.1, 0.87, POLE.z + w * 1.1]], 0.006, 14), 0xa08c5c, 's')); L.push(piece(S3.tor(0.030, 0.008), 0xa08c5c, 's', x, 1.525, POLE.z, 0, Math.PI / 2)); return L; }
/** Hat: wide and a little bent; the veil hangs from the brim to the shoulders, gathered at the neck. */
function veil() {
  const L = [piece(S3.lathe([[0.30, -0.012], [0.285, 0.006], [0.20, 0.022], [0.118, 0.030], [0.112, 0.075], [0.098, 0.112], [0.05, 0.126], [0, 0.128]], 36), 0xb09a5c, 's', 0, 1.735, 0.01, 0.05), piece(S3.lathe([[0, 0.02], [0.116, 0.026], [0.28, 0.0], [0.302, -0.014]], 36), 0x8a7642, 's', 0, 1.732, 0.01, 0.05), piece(S3.tor(0.116, 0.012), 0x1b1814, 's', 0, 1.772, 0.012, Math.PI / 2 + 0.05)];
  const n = 48, m = 10, P = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = (i / n) * 6.2832, v = j / m, f = 1 + 0.035 * Math.sin(a * 11) * v, r = (0.235 - 0.045 * v + 0.018 * Math.sin(v * 3.1416) - 0.05 * Math.max(0, v - 0.7)) * f; P.push(Math.sin(a) * r, 1.728 - 0.335 * v, 0.012 + Math.cos(a) * r * 0.94); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); return { hat: L, net: q };
}
const smoker = () => [piece(S3.cyl(0.048, 0.050, 0.15, 20), 0x9a9f9f, 'm', 0.235, 0.86, 0.03), piece(S3.lathe([[0.052, 0], [0.045, 0.03], [0.018, 0.075], [0.014, 0.10]], 20), 0x9a9f9f, 'm', 0.235, 0.935, 0.03, 0.35), piece(S3.box(0.03, 0.14, 0.10, 0.008), 0x6a4526, 's', 0.235, 0.86, -0.045), piece(S3.box(0.034, 0.15, 0.012, 0.003), 0x8a6234, 's', 0.235, 0.86, -0.10), piece(S3.box(0.05, 0.02, 0.10, 0.006), 0x2a1d14, 's', 0.205, 0.925, 0.0)];
let NET = null; const netMat = () => (NET ||= new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 0.95, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }));

kitAdd({
  update(g, dt, dir) {
    for (const S of dir.squads) if (S.def.id === 'kmb') { const b = S.boss; if (!b._gear && b.v?.rig) { b._gear = true; wearProp(b, B.spine2, pole()); b.hung = [1, -1].map((s) => wearProp(b, B.spine2, hung(s))); const V = veil(); wearProp(b, B.head, V.hat); const G = wearProp(b, B.head, [piece(V.net, 0xffffff)]); if (G) { G.children[0].material = netMat(); G.children[0].castShadow = false; G.children[0].renderOrder = 2; } wearProp(b, B.pelvis, smoker()); b.bees = cluster(g, 34, 0.75); } if (b.bees) { const p = b.pos; b.bees.set(p.x, p.y + 1.45, p.z, b.alive ? 1 : Math.max(0, (b.bk = (b.bk ?? 1) - dt * 0.4)), dt); if (b.alive && hdist(p, g.player.pos) < 9 && (b.hum = (b.hum || 0) - dt) <= 0) { b.hum = 0.66; g.audio.sfx('km_hum', { pos: p.clone(), volume: 0.35 }); } } }
    for (const h of HIVES) { const near = hdist(h, g.player.pos) < 45; h.idle.set(h.x, h.y + 0.75, h.z, near ? (h.hp > 0 ? 1 : h.cd > 1e8 ? 0 : 0.5) : 0, dt); if (h.shake > 0) { h.shake -= dt; h.G.position.x = h.x + Math.sin(h.shake * 70) * 0.008; h.G.rotation.z = Math.sin(h.shake * 55) * 0.02; } } if (SWARMS.length) stepSwarms(g, dt);
  },
  reset(g) { for (const h of [...HIVES]) dropHive(h); for (const s of [...SWARMS]) endSwarm(s); told = toldH = false; for (const S of g?.bosses?.squads || []) if (S.boss?.bees) { S.boss.bees.free(); S.boss.bees = null; } },
});

// ---------------------------------------------------------------- the squad
BOSSES.kmb = {
  id: 'kmb', map: 'dam', kind: 'b_kumabachi', escortKind: 'e_kumabachi', escorts: [2, 3], chance: 0.3, ai: 'beekeeper', look: 'keeperbee', voice: 0.74,
  title: '廃村に残った蜂飼い', en: 'THE BEEKEEPER', area: '旧宿舎の裏', music: 0.92, leash: 30,
  spots: [{ x: -99.5, z: -85.5 }, { x: -79.5, z: 94.5 }, { x: -75.5, z: -53.5 }],      // 旧宿舎の裏手 · 船着き場 · 小学校の校庭
  onDeath(c) { c.open = 0; for (const s of SWARMS) s.leave = s.leave || 0.001; },
  lines: {
    engage: ['静かに歩け。……巣が騒ぐ。', '蜜はもう採れん。こいつらが覚えたのは、別の味だ。', '黒い服で来たか。蜂は、黒を狙うぞ。'],
    bees: ['行け。匂いは覚えたろう。', '走ると追うぞ。止まると刺すぞ。好きにしろ。', '蓋を開けた。……もう閉まらん。'],
    toss: ['巣ごとくれてやる！', '女王も一緒だ。大事にしろ。'],
    angry: ['巣を突いたのは、お前だ。', 'もう燻煙は要らん。全部出ろ！'],
    hurt: ['刺された方が、まだ痛い。', '脂が厚いんでな。'],
    loss: ['採蜜人が一人。……蜂には、関係のない話だ。', '巣箱のそばに埋めてやる。花が咲く。'],
  },
};
LOOT.kmb = ({ put }) => {
  put('l_kumabachi'); put('a_556ap', { count: Math.round(rand(50, 80)) }); put('cash', { count: Math.round(rand(40000, 90000)) }); put('m_surg2'); put(pick(['m_stim2', 'm_pain3', 'l_whiskey'])); if (Math.random() < 0.5) put('m_kit');
};
