// ============================================================
// GREYZONE — 重力技師「天秤」 (宇宙基地・居住棟の外): he was to give the base the weight of home. Two masses float over his shoulders; he sends them out.
// Fighting style: the ground is no longer something to rely on.
//  • 白い球 — flies over a place and pulls upwards. A pale circle shows where; whoever is still in it floats up, out of his cover, and comes down hard.
//  • 黒い球 — sinks to the floor and makes everything heavy round it: slow legs, no jumping. It stays for a while and closes a way.
//  • A sphere that is out can be shot: it falls, its field ends, and he is off balance for a moment.
//  • Badly hurt he lays both on the same scale: first heavy, then up.
// Debug: game.bosses.spawnSquad('tnb') on 宇宙基地.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG, steer, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp, damp } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, wearProp, slow, ail, wearDown, hdist, mark, unmark, ring, dropRing, spot } from './boss-kit.js';

Object.assign(KINDS, {
  b_tenbin: {
    name: '重力技師「天秤」', faction: 'scav', hp: 2.3, aim: 0.018, react: [0.2, 0.4], view: 60, color: 0x2c2a44, pants: 0x26243a, head: 0x8a6650,
    weapons: [['w_mpx', 1]], armor: [['ar_elite', 1]], helmet: [[null, 1]], ammo: 'a_9ap',
    hat: 'helmet', burst: [4, 8], courage: 0.95, boss: true,
  },
  e_tenbin: {
    name: '天秤の計量班', faction: 'scav', hp: 1.2, aim: 0.030, react: [0.25, 0.5], view: 56, color: 0x4a4860, pants: 0x424056, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_g36c', 2], ['w_m1014', 1]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [[null, 1]],
    hat: 'helmet', burst: [3, 6], courage: 0.9,
  },
});
BOSS_KINDS.b_tenbin = '天秤';
BOSS_BAG.tnb = 'bp_tenbin';

registerSfx('tb_send', { prio: 4, reverb: 0.3, gain: 0.5, vary: 0.02, ref: 11, fn(v, t, p) { v.tone(t, { type: 'sine', f: 96 * p, f2: 190 * p, a: 0.2, hold: 0.5, d: 0.5, g: 0.24 }); v.tone(t, { type: 'sine', f: 144 * p, f2: 286 * p, a: 0.35, hold: 0.35, d: 0.5, g: 0.09 }); } });
registerSfx('tb_field', { prio: 3, reverb: 0.2, gain: 0.4, vary: 0.03, ref: 9, fn(v, t, p) { v.tone(t, { type: 'sine', f: 62 * p, f2: 70 * p, a: 0.3, hold: 0.4, d: 0.5, g: 0.28 }); v.tone(t, { type: 'triangle', f: 124 * p, f2: 131 * p, a: 0.3, hold: 0.3, d: 0.5, g: 0.06 }); } });
registerSfx('tb_slam', { prio: 5, reverb: 0.25, gain: 0.6, vary: 0.04, ref: 10, fn(v, t, p) { v.tone(t, { type: 'sine', f: 110 * p, f2: 38, a: 0.002, d: 0.4, g: 0.5 }); v.nb(t, { type: 'lowpass', f: 420, a: 0.002, d: 0.2, g: 0.3 }); } });
registerSfx('tb_drop', { prio: 4, reverb: 0.25, gain: 0.55, vary: 0.03, ref: 9, fn(v, t, p) { v.tone(t, { type: 'sine', f: 420 * p, f2: 90, a: 0.002, d: 0.35, g: 0.2 }); v.tone(t + 0.4, { type: 'sine', f: 84 * p, f2: 50, a: 0.002, d: 0.3, g: 0.4 }); } });

// ---------------------------------------------------------------- the two masses
const PALE = 0xb9b2ff, DEEP = 0x8a2cff, R = 4.3, TOUGH = 4, SZ = 0.205;
let BALLS = [], told = [false, false], toldD = false;
/** What light does close to something heavy: a dark middle, a thin bright edge, the colours pulled along it. */
const ballMat = (c, dark) => new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(c) }, uT: { value: 0 }, uK: { value: 1 }, uD: { value: dark } },
  vertexShader: 'varying vec3 vN, vW, vP; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform vec3 uC; uniform float uT, uK, uD; varying vec3 vN, vW, vP; void main() { vec3 V = normalize(cameraPosition - vW), N = normalize(vN); float e = 1.0 - max(0.0, dot(N, V)), a = atan(vP.z, vP.x), b = vP.y * 26.0; float band = 0.5 + 0.5 * sin(b + 2.4 * sin(a * 2.0 + uT * 1.1) + uT * 1.7), fine = 0.5 + 0.5 * sin(b * 2.7 - a * 3.0 - uT * 2.3);
    vec3 base = mix(vec3(0.24, 0.23, 0.30), vec3(0.008, 0.006, 0.016), uD), c = base * (0.35 + 0.65 * max(0.0, N.y * 0.6 + 0.4)) * (0.55 + 0.45 * band); c += uC * (pow(e, 3.2) * (1.3 + 1.1 * uK) + 0.22 * uK * band * fine * (0.3 + e)); float s = pow(max(0.0, dot(reflect(-V, N), normalize(vec3(0.4, 0.8, 0.3)))), 50.0); gl_FragColor = vec4(c + s * 0.9, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
/** The field: a wall of light standing on the circle, threads in it that run up or down. */
const fieldMat = (c, up) => new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(c) }, uT: { value: 0 }, uK: { value: 0 }, uUp: { value: up } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vU; void main() { vU = vec2(atan(position.z, position.x), position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 uC; uniform float uT, uK, uUp; varying vec2 vU; float h(float n) { return fract(sin(n * 91.345) * 47453.5453); } void main() { float s = 0.0; for (int i = 0; i < 2; i++) { float n = i == 0 ? 46.0 : 79.0, q = vU.x / 6.28318 * n, c = floor(q), x = abs(fract(q) - 0.5), v = (0.35 + 0.55 * h(c + n)), y = fract(vU.y * (0.32 + 0.2 * h(c * 1.7)) - uUp * uT * v + h(c * 3.1)); s += smoothstep(0.16, 0.0, x) * smoothstep(0.0, 0.5, uUp > 0.0 ? 1.0 - y : y) * smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.92, y) * step(0.35, h(c * 5.3 + n)); }
    float top = smoothstep(1.0, 0.1, vU.y), a = (0.55 * s + 0.20 * pow(1.0 - vU.y, 6.0) + 0.05) * top * uK; gl_FragColor = vec4(uC * (1.0 + 0.8 * s), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
function ball(g, b, i) { const G = new THREE.Group(), c = i ? DEEP : PALE, m = new THREE.Mesh(new THREE.SphereGeometry(SZ, 40, 28), ballMat(c, i ? 1 : 0)), t = build([piece(S3.tor(SZ * 1.42, 0.0085), i ? 0x3a3348 : 0xa9a6b8, 'm', 0, 0, 0, Math.PI / 2), ...[0, 1, 2].map((k) => piece(S3.box(0.03, 0.02, 0.05, 0.005), 0x6b6878, 'm', Math.sin(k * 2.094) * SZ * 1.42, 0, Math.cos(k * 2.094) * SZ * 1.42, 0, k * 2.094))]); m.castShadow = true; G.add(m, t); g.scene.add(G); const o = { g, b, i, G, m, tor: t, p: b.pos.clone(), st: 'home', t: 0, hp: TOUGH, tag: null, z: null, c }; o.p.y += 1.7; o.tag = mark({ x: 0, y: -99, z: 0, r: SZ + 0.09, hit: (am, by) => shot(o, by) }); BALLS.push(o); return o; }
function endField(o) { const z = o.z; if (!z) return; z.m.parent?.remove(z.m); z.m.geometry.dispose(); z.m.material.dispose(); if (z.rim) dropRing(z.rim); o.z = null; }
function shot(o, by) { if (o.st === 'home' || o.st === 'off' || o.st === 'back') return; const g = o.g; o.hp--; o.kick = 0.25; for (let i = 0; i < 5; i++) g.effects.spark(o.p, { x: rand(-1, 1), y: rand(-1, 1), z: rand(-1, 1) }, rand(1, 4), { k: 0.5, g: 6, b: 16 }); g.audio.sfx('tb_field', { pos: o.p.clone(), volume: 0.6, pitch: 2.2 }); if (by === g.player) g.hud.hitMarker?.(o.hp <= 0, null); if (o.hp > 0) return; endField(o); o.st = 'off'; o.t = 0; o.vy = 0; g.audio.sfx('tb_drop', { pos: o.p.clone(), volume: 1 }); const c = o.b.ctl; if (c && o.b.alive) { c.stun = 2; c.squad.bark('tilt', true); } if (by === g.player && !toldD) { toldD = true; g.hud.toast?.('質量球を撃ち落とした — 天秤が傾いている', 'good'); } }

function send(o, T) { const g = o.g, v = T.vel || { x: 0, z: 0 }; let x = T.pos.x + clamp(v.x * 0.5, -2.5, 2.5), z = T.pos.z + clamp(v.z * 0.5, -2.5, 2.5); if (!g.phys.los(T.pos.x, T.pos.y + 0.9, T.pos.z, x, T.pos.y + 0.9, z)) { x = T.pos.x; z = T.pos.z; } const y = g.phys.groundAt(x, z, 0.1, T.pos.y + 0.8); if (Math.abs(y - T.pos.y) > 2.5) return false; const up = g.phys.raycast(x, y + 0.5, z, 0, 1, 0, 6), roof = up ? up.t + 0.5 : 6.5; if (!o.i && roof < 2.9) return false;
  o.to = { x, y, z, roof, top: Math.min(roof - 0.4, 5.1) }; o.st = 'go'; o.t = 0; o.hp = TOUGH; o.T = T; const h = o.i ? Math.min(roof - 0.1, 1.7) : Math.min(roof - 0.1, 5.2), m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1, 72, 1, true).translate(0, 0.5, 0), fieldMat(o.c, o.i ? -1 : 1)); m.position.set(x, y + 0.02, z); m.scale.y = h; m.frustumCulled = false; m.renderOrder = 5; g.scene.add(m); o.z = { m, rim: ring(g, x, y, z, R, o.i ? 0x7a3cff : 0xc8c2ff, 1.75), h, dust: 0 }; g.audio.sfx('tb_send', { pos: o.p.clone(), volume: 1, pitch: o.i ? 0.8 : 1.2 }); if (T === g.player && !told[o.i]) { told[o.i] = true; g.hud.toast?.(o.i ? '黒い球の周りは体が重くなる — 円に入るな' : '白い球の下は体が浮く — 円から出ろ。球は撃ち落とせる', 'warn'); } return true; }
const inside = (o, p) => hdist(p, o.to) < R && p.y > o.to.y - 1 && p.y < o.to.y + (o.i ? 1.6 : 4.6);

function stepBall(g, o, dt) {
  const b = o.b, c = b.ctl || {}, P = g.player; o.t += dt; o.kick = Math.max(0, (o.kick || 0) - dt); const s = o.i ? 1 : -1, U = o.m.material.uniforms; U.uT.value += dt * (o.st === 'on' ? 3 : 1); U.uK.value = damp(U.uK.value, o.st === 'home' ? 0.35 : o.st === 'off' ? 0 : 1.4, 4, dt); o.tor.rotation.set(0.35 * Math.sin(o.t * 0.9 + o.i), o.t * (o.st === 'home' ? 0.8 : 3), 0.35 * Math.cos(o.t * 0.7));
  if (!b.alive && o.st !== 'off') { endField(o); o.st = 'off'; o.t = 0; o.vy = 0; }
  if (o.st === 'home' || o.st === 'back') { const q = b.yaw, x = b.pos.x + Math.cos(q) * s * 0.50 - Math.sin(q) * 0.06, z = b.pos.z - Math.sin(q) * s * 0.50 - Math.cos(q) * 0.06, y = b.pos.y + (b.crouch ? 1.38 : 1.80) + 0.045 * Math.sin(o.t * 1.5 + o.i * 2.6) + (c.tip || 0) * s * 0.16, k = o.st === 'back' ? 3.2 : 15; o.p.x = damp(o.p.x, x, k, dt); o.p.y = damp(o.p.y, y, k, dt); o.p.z = damp(o.p.z, z, k, dt); if (o.st === 'back' && Math.hypot(o.p.x - x, o.p.y - y, o.p.z - z) < 0.25) { o.st = 'home'; o.hp = TOUGH; } }
  else if (o.st === 'go' || o.st === 'on') {
    const W = 1.75, D = o.i ? (c.angry ? 9 : 8) : 2.5, hy = o.to.y + (o.i ? 0.42 + 0.05 * Math.sin(o.t * 3) : o.to.top); o.p.x = damp(o.p.x, o.to.x, 4.2, dt); o.p.z = damp(o.p.z, o.to.z, 4.2, dt); o.p.y = damp(o.p.y, o.st === 'go' && o.t < 0.5 ? Math.max(hy, b.pos.y + 2.5) : hy, 4.2, dt); const M = o.z.m.material.uniforms; M.uT.value += dt * (o.st === 'on' ? 1.6 : 0.5); M.uK.value = damp(M.uK.value, o.st === 'on' ? 1 : 0.28, 6, dt);
    if (o.st === 'go' && o.t > W) { o.st = 'on'; o.t = 0; o.snd = 0; c.squad?.bark(o.i ? 'heavy' : 'lift', true); if (o.i) { dropRing(o.z.rim); o.z.rim = ring(g, o.to.x, o.to.y, o.to.z, R, 0x7a3cff, D); } }
    if (o.st === 'on') {
      if ((o.snd -= dt) <= 0) { o.snd = 0.8; g.audio.sfx('tb_field', { pos: o.p.clone(), volume: 0.9, pitch: o.i ? 0.85 : 1.35 }); } if ((o.z.dust -= dt) <= 0) { o.z.dust = 0.035; const a = rand(0, 6.28), r = R * Math.sqrt(Math.random()), x = o.to.x + Math.sin(a) * r, z = o.to.z + Math.cos(a) * r; g.effects.puffs.emit({ kind: 3, x, y: o.to.y + (o.i ? rand(0.8, 1.5) : 0.05), z, vy: o.i ? -1.6 : rand(1.2, 2.6), life: o.i ? 0.7 : 1.5, s0: rand(0.012, 0.03), s1: 0.01, a: 0.8, r: 0.35, g: 0.33, b: 0.36 }); }
      if (P && !P.dead && b.hostileTo(P) && !P.vault && inside(o, P.pos)) { if (o.i) { slow(0.58, 0.3); ail('過重', 0.3); if (P.vel.y > 0.5) P.vel.y = 0.5; if (P.stamina) P.stamina = Math.max(0, P.stamina - 9 * dt); } else { const lim = o.to.y + Math.min(2.0, o.to.roof - 2.1), want = P.pos.y < lim ? 2.3 : 0.25 * Math.sin(o.t * 4); P.vel.y = damp(P.vel.y, want, 7, dt) + (g.world.gravityAt?.(P.pos) ?? 13) * dt * 0.92; P.fallV = 0; o.held = true; ail('浮遊', 0.3); slow(0.35, 0.2); } }
      if (o.t > D) { if (!o.i && o.held && P && !P.dead && P.pos.y > o.to.y + 0.7 && hdist(P.pos, o.to) < R + 1.5) { o.slam = { P, t: 0 }; P.vel.y = -8.2; } else if (!o.i) g.audio.sfx('tb_slam', { pos: new THREE.Vector3(o.to.x, o.to.y, o.to.z), volume: 0.5 }); o.held = false; endField(o); o.st = 'back'; o.t = 0; }
    }
  } else if (o.st === 'off') { const y = g.phys.groundAt(o.p.x, o.p.z, 0.05, o.p.y + 0.1) + SZ; if (o.p.y > y) { o.vy -= 7 * dt; o.p.y = Math.max(y, o.p.y + o.vy * dt); } else o.p.y = y; o.tor.rotation.set(0.2, 0, 0.1); if (b.alive && o.t > (c.angry ? 9 : 12)) { o.st = 'back'; o.t = 0; g.audio.sfx('tb_send', { pos: o.p.clone(), volume: 0.5 }); } }
  if (o.slam) { const S = o.slam; S.t += dt; const Q = S.P; if (Q.fallV < -8.6) Q.fallV = -8.6; if (Q.grounded || S.t > 1.2) { if (Q.grounded) { wearDown(Q, 'legL', 20); wearDown(Q, 'legR', 20); wearDown(Q, 'stomach', 10); slow(0.5, 1.4); ail('打撲', 1.4); g.camShake?.(0.55); g.audio.sfx('tb_slam', { pos: Q.pos.clone(), volume: 1 }); } o.slam = null; } }
  o.G.position.copy(o.p); if (o.kick) { o.G.position.x += rand(-0.03, 0.03); o.G.position.y += rand(-0.03, 0.03); } const out = o.st === 'go' || o.st === 'on'; o.tag.x = o.p.x; o.tag.y = out ? o.p.y : -99; o.tag.z = o.p.z;
}

// ---------------------------------------------------------------- how he fights
AI.balance = function aiBalance(c, b, dt) {
  const S = c.squad, g = b.game, mine = BALLS.filter((o) => o.b === b); if (mine.length < 2) return undefined; c.cd = (c.cd ?? rand(2, 3)) - dt; if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.cd = Math.min(c.cd, 0.6); S.bark('angry', true); }
  c.tip = damp(c.tip || 0, mine[0].st === 'home' && mine[1].st !== 'home' ? 1 : mine[1].st === 'home' && mine[0].st !== 'home' ? -1 : 0, 3, dt); if (c.stun > 0) { c.stun -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.25); return null; }
  if (c.wave > 0) { c.wave -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.15); return b.lastSeen || undefined; }
  if (!COMBAT.has(b.state) || !b.lastSeen || !b.target || b.target.alive === false || g.time - b.lastSeenT > 10) return undefined; const T = b.target, d = hdist(T.pos, b.pos);
  if (c.second && (c.second -= dt) <= 0) { c.second = 0; if (mine[0].st === 'home') send(mine[0], T); }
  if (c.back) { c.back.t -= dt; b.reactT = Math.max(b.reactT, 0.1); if (steer(b, c.st, c.back.x, c.back.z, 4.3, dt) || c.back.t <= 0) c.back = null; return null; }
  if (d < 6 && !(c.backCd > g.time)) { c.backCd = g.time + rand(7, 10); const p = spot(b, b.pos, Math.atan2(b.pos.x - T.pos.x, b.pos.z - T.pos.z), 7, 12); if (p) { c.back = { x: p.x, z: p.z, t: 3 }; if (mine[1].st === 'home' && send(mine[1], T)) c.cd = Math.max(c.cd, 4); return null; } }
  if (c.cd <= 0 && d < 36) {
    const hid = !b.visible && g.time - b.lastSeenT > 0.6, home = mine.filter((o) => o.st === 'home'); if (!home.length) { c.cd = 1; return undefined; } let o = c.angry && home.length > 1 ? mine[1] : hid ? mine[0] : home.find((q) => q.i !== c.last) || home[0]; if (o.st !== 'home') o = home[0];
    if (send(o, T)) { c.last = o.i; c.wave = 0.7; b.v?.play('throw', 1.2); c.cd = c.angry ? rand(7, 9) : rand(7.5, 10); if (c.angry && o.i && mine[0].st === 'home') c.second = 2.4; S.orderFlank(b.lastSeen, 1); } else { const q = home.find((e) => e !== o); if (q && send(q, T)) { c.last = q.i; c.cd = rand(7, 9); } else c.cd = 1.5; }
  } return undefined;
};

// ---------------------------------------------------------------- what he carries: the yoke the two masses hang from when they are at rest
function yoke() {
  const z = -0.44, L = [piece(S3.box(0.30, 0.40, 0.09, 0.02), 0x35334a, 's', 0, 1.34, z), piece(S3.box(0.10, 0.10, 0.03, 0.01), 0xa9a6b8, 'm', 0, 1.42, z - 0.055), piece(S3.cyl(0.030, 0.030, 0.03, 20), 0x8a7ad8, 'g', 0, 1.42, z - 0.075, Math.PI / 2), piece(S3.cyl(0.020, 0.026, 0.40, 14), 0x8d8a9c, 'm', 0, 1.70, z), piece(S3.cyl(0.034, 0.034, 0.05, 16), 0xa9a6b8, 'm', 0, 1.90, z, Math.PI / 2)];
  L.push(piece(S3.tube([[-0.50, 1.99, z + 0.18], [-0.36, 2.03, z + 0.08], [-0.16, 1.96, z], [0, 1.90, z], [0.16, 1.96, z], [0.36, 2.03, z + 0.08], [0.50, 1.99, z + 0.18]], 0.014, 50), 0xa9a6b8, 'm')); for (const s of [1, -1]) L.push(piece(S3.sph(0.024), 0x8d8a9c, 'm', 0.50 * s, 1.99, z + 0.18), piece(S3.tube([[0.10 * s, 1.20, z], [0.21 * s, 1.13, z + 0.07], [0.22 * s, 1.03, z + 0.18], [0.17 * s, 0.97, -0.14]], 0.013, 22), 0x15171a, 's')); return L;
}

kitAdd({
  update(g, dt, dir) { for (const S of dir.squads) if (S.def.id === 'tnb' && !S.boss._gear && S.boss.v?.rig) { S.boss._gear = true; wearProp(S.boss, B.spine2, yoke(), { pack: { x: 0.16, y0: 1.14, y1: 1.54, z: -0.49 } }); ball(g, S.boss, 0); ball(g, S.boss, 1); } for (const o of BALLS) stepBall(g, o, dt); },
  reset() { for (const o of BALLS) { endField(o); unmark(o.tag); o.m.material.dispose(); free(o.G); } BALLS = []; told = [false, false]; toldD = false; },
});

// ---------------------------------------------------------------- the squad
BOSSES.tnb = {
  id: 'tnb', map: 'space', kind: 'b_tenbin', escortKind: 'e_tenbin', escorts: [2, 3], chance: 0.3, ai: 'balance', look: 'balance', voice: 0.94,
  title: '重さを配る重力技師', en: 'THE GRAVITY ENGINEER', area: '居住棟の外', music: 0.96, leash: 30,
  spots: [{ x: -54.5, z: 16.5 }, { x: -15.5, z: 81.5 }, { x: -50, z: -88 }],      // 居住棟の北側 · 温室ドームの前 · 第一着陸場
  onDeath(c) { c.second = c.wave = 0; c.back = null; },
  lines: {
    engage: ['君の体重は、私が決める。', '釣り合っていないな。……片方、減らそう。', '地面があるのは、当たり前だと思っていたか。'],
    lift: ['軽くしてやった。', '浮け。隠れる所は、地面の上だけだ。'],
    heavy: ['六倍だ。心臓も、六倍で働け。', 'そこは重い。歩くな。'],
    tilt: ['球が……傾く。釣り合いが……！', '片方では、量れん。'],
    angry: ['両方載せる。……どちらへ傾くか、見ものだ。', '重さも軽さも、同じ目盛りの上だ。'],
    hurt: ['誤差の範囲だ。', '傷の重さは、ゼロに等しい。'],
    loss: ['計量班、一名。……質量は変わらんよ。', '片側が軽くなった。補正する。'],
  },
};
LOOT.tnb = ({ put }) => {
  put('l_tenbin'); put('a_9ap', { count: Math.round(rand(50, 80)) }); put('cash', { count: Math.round(rand(50000, 100000)) }); put('m_surg2'); put(pick(['l_moonice', 'l_visor', 'l_moonrock'])); if (Math.random() < 0.3) put('kc_sp_vault'); if (Math.random() < 0.08) put('kc_sp_cmd');
};
