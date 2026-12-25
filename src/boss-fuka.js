// ============================================================
// GREYZONE — 潜水夫「鱶」 (灰浦港・干潟の浅瀬): the salvage diver who lives where the tide does not run out.
// Fighting style: the water is his cover.
//  • 潜水 — in the shallows he goes down until only the copper dome of his helmet cuts the surface, circles his target and
//    comes up beside or behind it. Bubbles and a wake show the way; the water boils for a moment before he stands up.
//    The dome can be hit while he glides.
//  • 銛 — a harpoon on a rope. He stands still for a second and a half, a line shows where it will go and stops following
//    just before the shot. A hit drags one some metres towards him. A miss: he has to haul the rope in and cannot shoot.
//  • On dry ground he is a man in lead boots: slow, and he shoots worse. Make him leave the water, or fight from the quay.
// Debug: game.bosses.spawnSquad('fka') on 灰浦港.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, steer, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { resolveHit } from './combat.js';
import { harborHeight, WATER } from './maps/harbor.js';
import { rand, pick, clamp } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, wearProp, slow, ail, hdist, aimLine } from './boss-kit.js';

Object.assign(KINDS, {
  b_fuka: {
    name: '潜水夫「鱶」', faction: 'scav', hp: 2.2, aim: 0.024, react: [0.22, 0.42], view: 60, color: 0x6a5436, pants: 0x5a4830, head: 0x8a5a30,
    weapons: [['w_br762', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_762ap',
    hat: 'helmet', burst: [2, 4], courage: 1, boss: true,
  },
  e_fuka: {
    name: '鱶の素潜り衆', faction: 'scav', hp: 1.2, aim: 0.031, react: [0.25, 0.48], view: 56, color: 0x23282c, pants: 0x1d2124, head: 0x8a6c55,
    weapons: [['w_vk5', 3], ['w_kr556', 2], ['w_g36c', 2], ['w_s12', 1]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_bump', 1], [null, 2]],
    hat: 'hood', burst: [2, 5], courage: 0.9,
  },
});
BOSS_KINDS.b_fuka = '鱶';

registerSfx('fk_bubbles', { prio: 3, reverb: 0.1, gain: 0.5, vary: 0.08, ref: 7, fn(v, t, p) { for (let i = 0; i < 9; i++) { const d = i * 0.085 + rand(0, 0.05), f = rand(320, 760) * p; v.tone(t + d, { type: 'sine', f, f2: f * 1.7, a: 0.006, d: 0.07, g: rand(0.08, 0.17) }); } v.nb(t, { type: 'lowpass', f: 700, a: 0.1, hold: 0.4, d: 0.4, g: 0.07 }); } });
registerSfx('fk_splash', { prio: 4, reverb: 0.15, gain: 0.7, vary: 0.05, ref: 9, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 1100 * p, f2: 500, sweep: 0.4, q: 0.7, a: 0.02, d: 0.55, g: 0.5 }); v.nb(t + 0.12, { type: 'highpass', f: 2600, a: 0.05, d: 0.5, g: 0.12 }); } });
registerSfx('fk_wind', { prio: 4, reverb: 0.15, gain: 0.55, vary: 0, ref: 9, fn(v, t) { for (let i = 0; i < 6; i++) v.nb(t + i * 0.13, { type: 'bandpass', f: 1500 + i * 130, q: 6, a: 0.002, d: 0.035, g: 0.3 }); v.tone(t + 0.85, { type: 'triangle', f: 190, f2: 240, a: 0.05, hold: 0.3, d: 0.1, g: 0.12 }); } });      // the rubbers of the harpoon gun are drawn, tooth by tooth
registerSfx('fk_shot', { prio: 5, reverb: 0.2, gain: 0.8, vary: 0.03, ref: 12, fn(v, t, p) { v.tone(t, { type: 'triangle', f: 260 * p, f2: 70, a: 0.001, d: 0.13, g: 0.5 }); v.nb(t, { type: 'bandpass', f: 2300, f2: 900, sweep: 0.3, q: 1.2, a: 0.002, d: 0.32, g: 0.3 }); } });

const depth = (x, z) => WATER - harborHeight(x, z), wet = (x, z) => depth(x, z) > 0.12;

// ---------------------------------------------------------------- the water round him
function ripple(g, x, z, k) { const E = g.effects.norm; for (let i = 0; i < 5; i++) { const a = rand(0, 6.28), r = rand(0.15, 0.55) * k; E?.spawn(x + Math.cos(a) * r, WATER + 0.02, z + Math.sin(a) * r, Math.cos(a) * 0.35, rand(0.1, 0.55) * k, Math.sin(a) * 0.35, 0.72, 0.78, 0.80, 0.50, rand(0.4, 0.9), 0.04, 0.20 * k, 1.5, 1.2); } }
function burst(g, x, z) { const E = g.effects.norm; for (let i = 0; i < 90; i++) { const a = rand(0, 6.28), v = rand(0.5, 2.6); E?.spawn(x + Math.cos(a) * 0.35, WATER + 0.05, z + Math.sin(a) * 0.35, Math.cos(a) * v, rand(1.6, 4.4), Math.sin(a) * v, 0.70, 0.77, 0.80, 0.30, rand(0.4, 0.95), 0.025, 0.11, 7.5, 0.7); } }
/** A wet cell round the target, off to its side or behind it. */
function berth(b, T, r0, r1) {
  const nav = b.mgr.nav, P = b.game.player, fw = b.target === P ? P.yaw + Math.PI : null; let best = null, bs = -1e9; for (let i = 0; i < 30; i++) { const a = rand(0, 6.28), r = rand(r0, r1), k = nav.nearestWalkable(T.x + Math.sin(a) * r, T.z + Math.cos(a) * r, 2); if (k < 0) continue; const p = nav.center(k); if (!wet(p.x, p.z) || (b.leash && hdist(p, b.leash) > b.leash.r)) continue; const d = hdist(p, T); if (d < r0 * 0.7) continue; let s = -Math.abs(d - (r0 + r1) / 2) * 0.4 - hdist(p, b.pos) * 0.12 + rand(0, 2); if (fw !== null) s -= 3 * Math.cos(a - fw); if (s > bs) { bs = s; best = p; } } return best;
}

// ---------------------------------------------------------------- harpoon
const ROPE = new THREE.MeshStandardMaterial({ color: 0x9a8a62, roughness: 0.95 });
function spear() { return build([piece(S3.cyl(0.011, 0.011, 1.05, 8).rotateX(Math.PI / 2), 0x8a8f92, 'm', 0, 0, 0), piece(S3.cyl(0.0, 0.026, 0.13, 8).rotateX(Math.PI / 2), 0xb9bec0, 'm', 0, 0, 0.58), piece(S3.box(0.012, 0.07, 0.09, 0.002), 0xb9bec0, 'm', 0, 0, 0.47)]); }
function rope(g) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), ROPE); m.castShadow = true; g.scene.add(m); return m; }
const muzzle = (b) => b.v?.world(B.rHand) || b.chestPos(new THREE.Vector3());
function dropSpear(c) { if (c.line) { c.line.free(); c.line = null; } if (c.sp) { free(c.sp.m); c.sp.rope.geometry.dispose(); c.sp.rope.parent?.remove(c.sp.rope); c.sp = null; } }
function stepSpear(g, b, c, dt) {
  const Q = c.sp, from = muzzle(b), P = g.player; Q.t += dt;
  if (Q.fly) {
    const l = 32 * dt, h = g.phys.raycast(Q.p.x, Q.p.y, Q.p.z, Q.d.x, Q.d.y, Q.d.z, l); const T = b.target && b.target.alive !== false ? b.target : P, c0 = new THREE.Vector3(T.pos.x, T.pos.y + (T === P && (P.hitStance ?? 0) > 0.5 ? 0.6 : 1.1), T.pos.z), s = clamp(c0.clone().sub(Q.p).dot(Q.d), 0, h ? h.t : l), near = c0.distanceTo(Q.p.clone().addScaledVector(Q.d, s)); Q.p.addScaledVector(Q.d, h ? h.t : l);
    if (near < 0.62 && !T.dead) { Q.fly = false; Q.hit = T; Q.t = 0; const r = resolveHit({ dmg: 36, pen: 32, bleed: 0.4 }, 'stomach', T.armor, T.helmet); g.audio.sfx(r.protectedBy && !r.penetrated ? 'impact_armor' : 'knife_hit', { pos: Q.p.clone(), volume: 0.9 }); T.hurt('stomach', r, b.pos, b); if (T === P) { g.camShake?.(0.3); g.hud.toast?.('銛が刺さった — 引き寄せられる', 'warn'); } c.squad.bark('haul', true); }
    else if (h || Q.t > 1.1) { Q.fly = false; Q.t = 0; if (h) g.effects.impact?.(h, Q.p.x, Q.p.y, Q.p.z, Q.d.x, Q.d.y, Q.d.z, h.box?.mat || 'dirt', true, 0.8); }
  } else if (Q.hit) {      // the rope comes in: some metres, then the barb tears loose
    const T = Q.hit, d = hdist(T.pos, b.pos); Q.p.set(T.pos.x, T.pos.y + 1.05, T.pos.z); if (Q.t > 0.75 || d < 3.2 || T.dead || !b.alive) { dropSpear(c); return; } const k = 9.5 * dt / 0.12, ux = (b.pos.x - T.pos.x) / (d || 1), uz = (b.pos.z - T.pos.z) / (d || 1); if (T.vel) { T.vel.x += (ux * 7.2 - T.vel.x) * Math.min(1, k); T.vel.z += (uz * 7.2 - T.vel.z) * Math.min(1, k); } if (T === P) { slow(0.45, 1.1); ail('銛', 0.8); }
  } else if (Q.t > 2.1) { dropSpear(c); return; } else if (Q.t > 0.6) { Q.p.lerp(from, Math.min(1, dt * 2.6)); Q.p.y = Math.max(Q.p.y, g.phys.groundAt(Q.p.x, Q.p.z, 0.1, Q.p.y + 0.8) + 0.05); }
  Q.m.position.copy(Q.p); if (Q.fly) Q.m.lookAt(Q.p.clone().add(Q.d)); const L = Q.p.distanceTo(from); Q.rope.position.copy(from); Q.rope.lookAt(Q.p); Q.rope.scale.set(1, 1, L);
}

// ---------------------------------------------------------------- how he fights
AI.diver = function aiDiver(c, b, dt, tgt) {
  const S = c.squad, g = b.game, P = g.player, hp = b.health.total, inW = wet(b.pos.x, b.pos.z), dry = depth(b.pos.x, b.pos.z) < 0; b.aimMul = dry ? 1.7 : 1; c.diveCd = (c.diveCd ?? 3.5) - dt; c.spearCd = (c.spearCd ?? 6) - dt; if (!c.angry && hp < b.health.max * 0.45) { c.angry = true; c.diveCd = 0; S.bark('angry', true); }
  if (c.sp) { stepSpear(g, b, c, dt); if (c.sp) { b.reactT = Math.max(b.reactT, 0.2); b.moveDir = null; return b.lastSeen || undefined; } }
  if (c.aim) {      // standing still with the harpoon: the line follows, then stops
    const A = c.aim, T = b.target; A.t -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.2); const m = muzzle(b); if (T && T.alive !== false && A.t > 0.38) A.to.lerp(new THREE.Vector3(T.pos.x, T.pos.y + 1.05, T.pos.z), Math.min(1, dt * 9)); const d = A.to.clone().sub(m).normalize(); if (c.line) c.line.set(m, d, 26, A.t < 0.38);
    if (A.t <= 0) { c.aim = null; c.line?.free(); c.line = null; const sp = spear(); g.scene.add(sp); c.sp = { p: m.clone(), d, m: sp, rope: rope(g), fly: true, t: 0 }; g.audio.sfx('fk_shot', { pos: m, volume: 1 }); b.recoilK = 1.5; } return A.to;
  }
  // ---- under water
  if (c.sub) {
    const U = c.sub; U.t += dt; b.reactT = Math.max(b.reactT, 0.3); if (b.state === 'cover') b.setState('combat'); b.sink = Math.min(1, (b.sink || 0) + dt * 1.8); if ((U.bub -= dt) <= 0) { U.bub = 1.25; g.audio.sfx('fk_bubbles', { pos: new THREE.Vector3(b.pos.x, WATER, b.pos.z), volume: 1 }); } if ((U.rip -= dt) <= 0) { U.rip = 0.07; ripple(g, b.pos.x, b.pos.z, 1); }
    if (U.up) { U.up -= dt; b.moveDir = null; ripple(g, b.pos.x, b.pos.z, 1.7); if (U.up <= 0) { c.sub = null; c.rise = true; burst(g, b.pos.x, b.pos.z); g.audio.sfx('fk_splash', { pos: b.pos.clone(), volume: 1 }); b.reactT = 0.45; c.diveCd = c.angry ? rand(5, 7.5) : rand(8, 12); S.bark('rise'); if (b.target && b.target.alive !== false) { b.lastSeen = { x: b.target.pos.x, y: b.target.pos.y + 1.3, z: b.target.pos.z }; b.lastSeenT = g.time - 0.3; } } return b.lastSeen; }
    const arrived = steer(b, c.st, U.x, U.z, 5.2, dt); if (arrived || U.t > 7 || !inW) { U.up = 0.7; b.moveDir = null; } return null;
  }
  if (b.sink > 0) b.sink = Math.max(0, b.sink - dt * 3.2); if (!COMBAT.has(b.state) || !b.lastSeen) return undefined; const L = b.lastSeen, d = hdist(L, b.pos), since = g.time - b.lastSeenT;
  // ---- back to the water
  if (!inW && c.diveCd < 2) { if (!c.home || g.time - c.homeT > 4) { c.home = berth(b, { x: b.pos.x, z: b.pos.z }, 3, 16); c.homeT = g.time; } if (c.home) { if (b.state === 'cover') b.setState('combat'); steer(b, c.st, c.home.x, c.home.z, 3.3, dt); return b.visible && tgt ? tgt : L; } }
  // ---- harpoon
  if (b.visible && c.spearCd <= 0 && d > 5 && d < 21 && b.target?.alive !== false) { c.spearCd = c.angry ? rand(9, 12) : rand(13, 18); c.aim = { t: 1.5, to: new THREE.Vector3(L.x, L.y - 0.2, L.z) }; c.line = aimLine(g, 0xd8e6ea); g.audio.sfx('fk_wind', { pos: b.chestPos(new THREE.Vector3()), volume: 1 }); S.bark('spear', true); if (!c.toldS && b.target === P) { c.toldS = true; g.hud.toast?.('銛の構えだ — 線が止まった瞬間に横へ跳べ', 'warn'); } return L; }
  // ---- down he goes
  if (inW && c.diveCd <= 0 && since < 14) { const p = berth(b, L, 8, 15); if (p) { c.sub = { x: p.x, z: p.z, t: 0, bub: 0, rip: 0 }; g.audio.sfx('fk_splash', { pos: b.pos.clone(), volume: 0.7 }); S.bark('dive', true); if (Math.random() < 0.6) S.orderFlank(L, 1); return null; } c.diveCd = 3; }
  if (inW && b.state === 'cover') b.setState('combat'); return undefined;
};

// ---------------------------------------------------------------- what he wears: the copper helmet, collar, weights, the harpoon gun
function dome() {
  const L = [], Cu = 0x84502e, Br = 0x8f7238, dk = 0x141210, y = 1.655, z = 0.02; L.push(piece(S3.sph(0.178, 1, 1.05, 1.03), Cu, 'm', 0, y, z), piece(S3.tor(0.176, 0.006).rotateX(Math.PI / 2), 0x5f7a62, 's', 0, y - 0.075, z), piece(S3.cyl(0.150, 0.165, 0.05), Br, 'm', 0, y - 0.165, z));
  const port = (r, x, py, pz, ry, rx = 0) => { const q = new THREE.Euler(rx, ry, 0), at = (o) => new THREE.Vector3(0, 0, o).applyEuler(q); const f = (geo, c, k, o) => { const v = at(o); L.push(piece(geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(q)), c, k, x + v.x, py + v.y, pz + v.z)); }; f(S3.cyl(r * 1.22, r * 1.28, 0.05).rotateX(Math.PI / 2), Br, 'm', 0.165); f(S3.cyl(r, r, 0.052).rotateX(Math.PI / 2), dk, 's', 0.168); f(S3.tor(r * 1.1, 0.010), Br, 'm', 0.192); for (let i = 0; i < 8; i++) f(S3.cyl(0.007, 0.007, 0.012, 6).rotateX(Math.PI / 2).translate(Math.cos(i * 0.785) * r * 1.16, Math.sin(i * 0.785) * r * 1.16, 0), 0xa88a4c, 'm', 0.196); if (r > 0.05) for (const o of [-0.4, 0, 0.4]) f(S3.cyl(0.005, 0.005, r * 1.9, 6).translate(o * r, 0, 0), Br, 'm', 0.2); };
  port(0.068, 0, y, z, 0); port(0.052, 0, y, z, 1.35); port(0.052, 0, y, z, -1.35); port(0.045, 0, y, z, 0, -0.95); L.push(piece(S3.cyl(0.028, 0.034, 0.06), Br, 'm', 0.10, y + 0.02, z - 0.165, -1.2, 0.5, 0), piece(S3.cyl(0.022, 0.022, 0.05), Br, 'm', -0.11, y - 0.05, z - 0.15, -1.3, -0.6, 0), piece(S3.tor(0.05, 0.008, Math.PI), Br, 'm', 0, y + 0.185, z, 0, 0, 0)); return L;
}
function trunk() {
  const L = [], Cu = 0x7a4a2c, Br = 0x8f7238, lead = 0x4a4d50, rp = 0x8a7a52, hose = 0x2a2420; L.push(piece(S3.lathe([[0.15, 0.115], [0.165, 0.10], [0.20, 0.05], [0.265, -0.01], [0.275, -0.05], [0.262, -0.055], [0.15, 0.03]], 30).scale(1.0, 1, 0.72), Cu, 'm', 0, 1.425, 0.0));
  for (let i = 0; i < 12; i++) { const a = i * 0.5236; L.push(piece(S3.cyl(0.013, 0.013, 0.03, 6), Br, 'm', Math.sin(a) * 0.25, 1.40, Math.cos(a) * 0.18)); } for (const s of [1, -1]) L.push(piece(S3.box(0.13, 0.17, 0.045, 0.012), lead, 'm', 0.085 * s, 1.20, 0.165), piece(S3.tube([[0.085 * s, 1.28, 0.17], [0.11 * s, 1.40, 0.15], [0.13 * s, 1.47, 0.05]], 0.009, 14), rp, 's'));
  L.push(piece(S3.box(0.30, 0.20, 0.06, 0.014), lead, 'm', 0, 1.22, -0.185), piece(S3.tube([[0.10, 1.68, -0.18], [0.16, 1.62, -0.32], [0.10, 1.40, -0.36], [-0.12, 1.18, -0.30], [-0.24, 1.02, -0.12], [-0.23, 0.98, 0.06]], 0.017, 40), hose, 's')); for (let i = 0; i < 4; i++) L.push(piece(S3.tor(0.12 - i * 0.004, 0.012), rp, 's', 0.03, 1.20, -0.235 - i * 0.018));
  const a = -0.55, ax = (t, o = 0) => [Math.sin(a) * t + Math.cos(a) * o, 1.24 + Math.cos(a) * t - Math.sin(a) * o], bar = (geo, c, k, t, o = 0) => { const [x, y] = ax(t, o); L.push(piece(geo, c, k, x, y, -0.33, 0, 0, -a)); }; bar(S3.cyl(0.013, 0.013, 1.3, 10), 0x8a8f92, 'm', 0.1); bar(S3.cyl(0.0, 0.03, 0.14, 8), 0xb9bec0, 'm', 0.82); bar(S3.box(0.05, 0.55, 0.05, 0.01), 0x4a3420, 's', -0.18); bar(S3.box(0.16, 0.05, 0.03, 0.008), 0x4a3420, 's', 0.24); return L;
}

kitAdd({
  update(g, dt, dir) {
    void dt; for (const S of dir.squads) if (S.def.id === 'fka') { const b = S.boss; if (!b._gear && b.v?.rig) { b._gear = true; wearProp(b, B.head, dome(), { jaw: { x: 0.166, f: 0.188, b: -0.148, h: 0.31 } }); wearProp(b, B.spine2, trunk(), { pack: { x: 0.155, y0: 1.10, y1: 1.33, z: -0.30 } }); } if (b.alive && b.sink > 0.001) { const y = WATER + 0.27 - 1.86 * b.m.root.scale.x; b.m.root.position.y = b.pos.y + Math.min(0, y - b.pos.y) * (b.sink * b.sink * (3 - 2 * b.sink)); } }
  },
});

// ---------------------------------------------------------------- the squad
BOSSES.fka = {
  id: 'fka', map: 'harbor', kind: 'b_fuka', escortKind: 'e_fuka', escorts: [2, 3], chance: 0.3, ai: 'diver', look: 'diver', voice: 0.64,
  title: '干潟に潜む潜水夫', en: 'DIVER OF THE FLATS', area: '干潟の浅瀬', music: 0.88, leash: 34,
  spots: [{ x: 68, z: 70 }, { x: 56, z: 78 }, { x: 42, z: 80 }, { x: 76, z: 58 }],
  onDeath(c, b) { dropSpear(c); c.sub = c.aim = null; b.sink = 0; },
  lines: {
    engage: ['……引き潮に、余計なものが残ったな。', '沈んだ船は俺のものだ。お前も、すぐそうなる。', '足が濡れたら、もう俺の庭だ。'],
    dive: ['潜る。', '泡を数えてろ。', '水の中じゃ、弾は曲がるぞ。'],
    rise: ['後ろだ。', '息継ぎの時間だ。', '……浮いたぞ。'],
    spear: ['動くな。綱が絡む。', '大物だ。', '一本、撃つぞ。'],
    haul: ['掛かった。引け。', '暴れるな、身が傷む。'],
    angry: ['潮が満ちるまで、付き合ってもらう。', '兜にひびが入った。……高いんだぞ、これは。'],
    hurt: ['水圧に比べれば、軽い。', '三十尋の底を知らん奴の弾だ。'],
    loss: ['一人、流された。', '綱を切れ。……もう上がってこん。'],
  },
};
LOOT.fka = ({ put }) => {
  put('l_fuka'); put('a_762ap', { count: Math.round(rand(40, 60)) }); put('cash', { count: Math.round(rand(40000, 90000)) }); put('m_surg'); put(pick(['l_watch', 'l_chain', 'l_whiskey'])); if (Math.random() < 0.3) put('kc_hb_bond'); if (Math.random() < 0.08) put('kc_hb_capt');
};
