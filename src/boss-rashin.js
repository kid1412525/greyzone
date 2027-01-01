// ============================================================
// GREYZONE — 磁場技師「羅針」 (宇宙基地・精製プラント): there is no north on the moon, so he made one. Everything of iron turns round him.
// Fighting style: steel plates in the air, shield and weapon in one.
//  • 鉄板 — six plates circle him and stop rounds. Shoot between them, or shoot a plate down: it takes its time to come back.
//  • 射出 — a plate stands still over his shoulder, a red line, then it flies. It sticks where it ends and is called back.
//    Every plate that is away is a hole in the shield.
//  • 急旋回 — whoever comes close: the plates whirl, the circle widens for a moment and throws him back.
//  • Badly hurt he lets three fly as a fan.
// Debug: game.bosses.spawnSquad('rsn') on 宇宙基地.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp, damp } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, wearProp, slow, ail, wearDown, hdist, aimLine, ring, screen, unscreen } from './boss-kit.js';

Object.assign(KINDS, {
  b_rashin: {
    name: '磁場技師「羅針」', faction: 'scav', hp: 2.0, aim: 0.020, react: [0.22, 0.42], view: 60, color: 0x8f2a22, pants: 0x7f261f, head: 0x8a6650,
    weapons: [['w_hk416', 1]], armor: [['ar_elite', 1]], helmet: [[null, 1]], ammo: 'a_556ap',
    hat: 'helmet', burst: [3, 6], courage: 1, boss: true,
  },
  e_rashin: {
    name: '羅針の測量班', faction: 'scav', hp: 1.2, aim: 0.030, react: [0.25, 0.5], view: 56, color: 0x5c5f62, pants: 0x505356, head: 0x8a6c55,
    weapons: [['w_g36c', 3], ['w_kr556', 2], ['w_vk5', 2]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [[null, 1]],
    hat: 'helmet', burst: [3, 6], courage: 0.9,
  },
});
BOSS_KINDS.b_rashin = '羅針';
BOSS_BAG.rsn = 'bp_rashin';

registerSfx('rs_lift', { prio: 4, reverb: 0.15, gain: 0.5, vary: 0.02, ref: 10, fn(v, t, p) { v.tone(t, { type: 'triangle', f: 70 * p, f2: 210 * p, a: 0.15, hold: 0.55, d: 0.2, g: 0.2 }); v.tone(t, { type: 'sine', f: 141 * p, f2: 424 * p, a: 0.3, hold: 0.4, d: 0.2, g: 0.07 }); } });
registerSfx('rs_throw', { prio: 4, reverb: 0.15, gain: 0.6, vary: 0.05, ref: 10, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 500 * p, f2: 1700, sweep: 0.2, q: 1, a: 0.01, d: 0.24, g: 0.36 }); } });
registerSfx('rs_clang', { prio: 4, reverb: 0.25, gain: 0.5, vary: 0.08, ref: 8, fn(v, t, p) { for (const [f, g, d] of [[310, 0.22, 0.28], [742, 0.12, 0.2], [1290, 0.06, 0.13]]) v.tone(t, { type: 'sine', f: f * p, a: 0.001, d, g }); v.nb(t, { type: 'bandpass', f: 1500 * p, q: 1, a: 0.001, d: 0.05, g: 0.22 }); } });
registerSfx('rs_ping', { prio: 3, reverb: 0.15, gain: 0.35, vary: 0.1, ref: 6, fn(v, t, p) { v.tone(t, { type: 'sine', f: 860 * p, a: 0.001, d: 0.1, g: 0.14 }); v.nb(t, { type: 'bandpass', f: 2600 * p, q: 2, a: 0.001, d: 0.03, g: 0.2 }); } });
registerSfx('rs_spin', { prio: 4, reverb: 0.15, gain: 0.5, vary: 0.03, ref: 8, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 260 * p, f2: 900, sweep: 0.7, q: 1.2, a: 0.25, d: 0.8, g: 0.34 }); } });

// ---------------------------------------------------------------- a plate: what is left of a pressure door, bolts, a stripe of old paint, one corner torn
const W = 0.50, H = 0.86, N = 6, R0 = 1.18, TOUGH = 4, RED = 0x9a2c22, BONEC = 0xc9c4b4, STEEL = 0x5d6468, RUST = 0x5a3420, DARK = 0x2b2e31;
let PL = [], LINES = [], told = false, toldP = false;
const Shp = () => { const s = new THREE.Shape(); s.moveTo(-W / 2 + 0.05, -H / 2); s.lineTo(W / 2 - 0.11, -H / 2); s.lineTo(W / 2 - 0.05, -H / 2 + 0.07); s.lineTo(W / 2, -H / 2 + 0.10); s.lineTo(W / 2, H / 2 - 0.05); s.lineTo(W / 2 - 0.05, H / 2); s.lineTo(-W / 2 + 0.05, H / 2); s.lineTo(-W / 2, H / 2 - 0.05); s.lineTo(-W / 2, -H / 2 + 0.05); return s; };
function plateMesh(i) {
  const c = i % 2 ? BONEC : RED, L = [piece(new THREE.ExtrudeGeometry(Shp(), { depth: 0.016, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004, bevelSegments: 2 }).translate(0, 0, -0.008), STEEL, 'm'), piece(S3.box(W - 0.10, 0.20, 0.006, 0.002), c, 's', 0, 0.20, 0.014), piece(S3.box(W - 0.10, 0.035, 0.007, 0.002), DARK, 's', 0, 0.07, 0.014)];
  for (const x of [-0.5, 0.5]) L.push(piece(S3.box(0.035, H - 0.14, 0.022, 0.004), DARK, 's', x * (W - 0.10), 0, -0.018)); for (const y of [-0.28, 0, 0.28]) L.push(piece(S3.box(W - 0.10, 0.030, 0.020, 0.004), DARK, 's', 0, y, -0.018)); for (const x of [-1, 1]) for (const y of [-0.38, -0.13, 0.13, 0.38]) L.push(piece(S3.cyl(0.013, 0.013, 0.012, 6), 0xa5aaac, 'm', x * (W / 2 - 0.035), y, 0.016, Math.PI / 2)); for (let k = 0; k < 7; k++) { const u = Math.sin(k * 5.3 + i * 2.1), l = 0.05 + 0.09 * Math.abs(Math.sin(k * 3.1 + i)); L.push(piece(S3.box(0.007 + 0.010 * Math.abs(u), l, 0.003, 0.001), RUST, 's', u * (W / 2 - 0.06), [-0.02, -0.20, -0.33, 0.36][k % 4] - l / 2, 0.0125)); } for (let k = 0; k < 3; k++) L.push(piece(S3.cyl(0.011, 0.013, 0.004, 10), 0x17191b, 's', 0.16 * Math.sin(k * 2.7 + i * 1.3), -0.09 - 0.1 * k, 0.0125, Math.PI / 2)); L.push(piece(S3.box(0.13, 0.008, 0.004, 0.001), 0x1a1b1c, 's', 0.06, -0.16, 0.012, 0, 0, 0.9), piece(S3.box(0.09, 0.006, 0.004, 0.001), 0x1a1b1c, 's', -0.10, -0.27, 0.012, 0, 0, -0.5)); return build(L);
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3(), _d = new THREE.Vector3();
function outfitPlates(g, b) { for (let i = 0; i < N; i++) { const G = plateMesh(i); g.scene.add(G); const p = { b, i, G, p: new THREE.Vector3(b.pos.x, b.pos.y + 0.5, b.pos.z), v: new THREE.Vector3(), st: 'orbit', t: 0, hp: TOUGH, q: new THREE.Quaternion(), shake: 0, s: null }; p.s = screen({ x: 0, y: -99, z: 0, nx: 0, nz: 1, w: W, h: H, hit: (am, by, at) => struck(g, p, by, at) }); PL.push(p); } }
function struck(g, p, by, at) { for (let i = 0; i < 5; i++) g.effects.spark(at, { x: rand(-1, 1), y: rand(-0.2, 1), z: rand(-1, 1) }, rand(2, 6), { k: 0.7 }); g.audio.sfx('rs_ping', { pos: at, volume: 1, pitch: 1 - 0.08 * (TOUGH - p.hp) }); p.shake = 0.25; if (p.st !== 'orbit' && p.st !== 'aim') return; p.hp--; if (p.hp > 0) return; if (p.line) endLine(p); p.st = 'down'; p.t = 0; p.v.set(rand(-0.6, 0.6), 0.4, rand(-0.6, 0.6)); if (by === g.player) { g.hud.hitMarker?.(true, null); if (!toldP) { toldP = true; g.hud.toast?.('鉄板を落とした — 戻るまで、そこが隙になる', 'good'); } } }
function endLine(p) { p.line?.free(); p.line = null; }
const facing = (G, yaw, pitch = 0, roll = 0) => G.quaternion.setFromEuler(_e.set(pitch, yaw, roll));

/** Every plate, every frame: where it should be, what it meets on its way. */
function stepPlates(g, b, dt) {
  const c = b.ctl || {}, P = g.player, mine = PL.filter((p) => p.b === b); c.spin = (c.spin || 0) + dt * (0.85 + 5.5 * (c.whirl || 0)); c.wide = damp(c.wide ?? 0, c.out ? 1 : 0, 9, dt); const grav = g.world?.gravityAt?.(b.pos) ?? 9.8;
  for (const p of mine) {
    p.t += dt; p.shake = Math.max(0, p.shake - dt); const a = c.spin + (p.i * 6.2832) / N;
    if (p.st === 'orbit') {
      if (!b.alive) { p.st = 'dead'; p.v.set(Math.sin(a) * 0.7, 0.2, Math.cos(a) * 0.7); continue; } let r = R0 + 1.5 * c.wide; const y = b.pos.y + (b.crouch ? 0.85 : 1.12) + 0.10 * Math.sin(p.t * 1.3 + p.i * 2), h = g.phys.raycast(b.pos.x, y, b.pos.z, Math.sin(a), 0, Math.cos(a), r + 0.12); if (h) r = Math.max(0.42, h.t - 0.12);
      _v.set(b.pos.x + Math.sin(a) * r, y, b.pos.z + Math.cos(a) * r); const k = p.t < 1 && p.back ? 6 : 16; p.p.x = damp(p.p.x, _v.x, k, dt); p.p.y = damp(p.p.y, _v.y, k, dt); p.p.z = damp(p.p.z, _v.z, k, dt); _e.set(-0.06 + 0.05 * Math.sin(p.t * 1.7 + p.i), a + 0.5 * (c.whirl || 0), 0.07 * Math.sin(p.t * 0.9 + p.i * 1.7) + p.shake * Math.sin(p.t * 60) * 0.4); _q.setFromEuler(_e); p.G.quaternion.slerp(_q, 1 - Math.exp(-14 * dt));
      if (c.out && !c.hitP && P && !P.dead && Math.abs(P.pos.y - b.pos.y) < 1.8 && hdist(P.pos, b.pos) < r + 0.55 && g.phys.los(b.pos.x, b.pos.y + 1.1, b.pos.z, P.pos.x, P.pos.y + 1.1, P.pos.z)) { c.hitP = true; const d = hdist(P.pos, b.pos) || 1; P.vel.x += ((P.pos.x - b.pos.x) / d) * 8; P.vel.z += ((P.pos.z - b.pos.z) / d) * 8; P.vel.y = Math.max(P.vel.y, 1.2); blow(g, 30, P.pos); }
    } else if (p.st === 'aim') {
      if (!b.alive) { endLine(p); p.st = 'dead'; continue; } const A = p.a, T = A.T, lock = p.t > A.warn - 0.38, sx = Math.cos(b.yaw) * A.off * 0.55, sz = -Math.sin(b.yaw) * A.off * 0.55; _v.set(b.pos.x + sx + Math.sin(b.yaw) * 0.35, b.pos.y + 2.10, b.pos.z + sz + Math.cos(b.yaw) * 0.35); const up = g.phys.raycast(b.pos.x, b.pos.y + 1.2, b.pos.z, 0, 1, 0, 1.5); if (up) _v.y = Math.min(_v.y, b.pos.y + 1.2 + up.t - 0.3); p.p.x = damp(p.p.x, _v.x, 7, dt); p.p.y = damp(p.p.y, _v.y, 7, dt); p.p.z = damp(p.p.z, _v.z, 7, dt);
      if (!lock || !A.dir) { const low = T === P ? 0.75 + 0.35 * (1 - Math.min(1, P.hitStance ?? P.crouchK ?? 0)) : 1.1; _d.set(T.pos.x + (T.vel?.x || 0) * 0.18 - p.p.x, T.pos.y + low - p.p.y, T.pos.z + (T.vel?.z || 0) * 0.18 - p.p.z); const l = Math.hypot(_d.x, _d.z), y = Math.atan2(_d.x, _d.z) + A.off * 0.20; A.dir = new THREE.Vector3(Math.sin(y) * l, _d.y, Math.cos(y) * l).normalize(); } p.line.set(p.p, A.dir, 46, lock);
      const yaw = Math.atan2(A.dir.x, A.dir.z), e = clamp(p.t / 0.5, 0, 1); _e.set(1.5708 * e - Math.asin(A.dir.y) * e, yaw, 0); _q.setFromEuler(_e); p.G.quaternion.slerp(_q, 1 - Math.exp(-9 * dt)); if (lock) { p.p.x += rand(-0.004, 0.004); p.p.y += rand(-0.004, 0.004); }
      if (p.t >= A.warn) { endLine(p); p.st = 'fly'; p.t = 0; p.v.copy(A.dir).multiplyScalar(27); g.audio.sfx('rs_throw', { pos: p.p.clone(), volume: 1 }); }
    } else if (p.st === 'fly') {
      const l = p.v.length() * dt, n = _d.copy(p.v).normalize(), h = g.phys.raycast(p.p.x, p.p.y, p.p.z, n.x, n.y, n.z, l + 0.3); if (P && !P.dead && b.hostileTo(P) && !p.hitP) { const tx = P.pos.x - p.p.x, tz = P.pos.z - p.p.z, al = clamp(tx * n.x + tz * n.z, 0, l + 0.2), dx = tx - n.x * al, dz = tz - n.z * al, y = p.p.y + n.y * al; if (Math.hypot(dx, dz) < 0.58 && y > P.pos.y - 0.1 && y < P.pos.y + 1.85 - 0.6 * Math.min(1.5, P.hitStance ?? P.crouchK ?? 0)) { p.hitP = true; P.vel.x += n.x * 6; P.vel.z += n.z * 6; blow(g, 46, P.pos); slow(0.45, 1.2); ail('打撲', 1.2); } } for (const e of g.bots.bots) if (e.alive && e.hostileTo(b) && !p.hitB && hdist(e.pos, p.p) < 0.7 && Math.abs(e.pos.y + 1 - p.p.y) < 1) { p.hitB = true; for (const q of ['thorax', 'stomach']) wearDown(e, q, 24); }
      if (h || p.t > 1.8) { if (h) { p.p.addScaledVector(n, Math.max(0, h.t - 0.14)); for (let i = 0; i < 12; i++) g.effects.spark(p.p, { x: h.nx + rand(-0.8, 0.8), y: h.ny + rand(-0.3, 0.9), z: h.nz + rand(-0.8, 0.8) }, rand(2, 7), { k: 0.8 }); g.audio.sfx('rs_clang', { pos: p.p.clone(), volume: 1 }); } p.st = h ? 'stuck' : 'down'; p.stay = rand(3.5, 5); p.t = 0; p.hitP = p.hitB = false; } else { p.p.addScaledVector(n, l); p.G.rotateY(dt * 16); }
    } else if (p.st === 'stuck') { if (p.t > p.stay || !b.alive) { if (b.alive) { p.st = 'orbit'; p.t = 0; p.back = true; p.hp = Math.max(p.hp, 2); g.audio.sfx('rs_lift', { pos: p.p.clone(), volume: 0.5, pitch: 1.3 }); } else p.st = 'dead'; } }
    else {      // down / dead: it falls and lies on the floor; the living call theirs back
      const y = g.phys.groundAt(p.p.x, p.p.z, 0.05, p.p.y + 0.15) + 0.035; if (p.p.y > y + 0.002) { p.v.y -= Math.max(3.5, grav) * dt; const n = Math.hypot(p.v.x, p.v.z) * dt; if (n > 1e-4 && g.phys.raycast(p.p.x, p.p.y, p.p.z, (p.v.x * dt) / n, 0, (p.v.z * dt) / n, n + 0.25)) p.v.x = p.v.z = 0; p.p.addScaledVector(p.v, dt); facing(p.G, p.i, damp(0, -1.5708, 3, Math.min(1, p.t)), 0); if (p.p.y <= y) { p.p.y = y; facing(p.G, p.i, -1.5708, 0); g.audio.sfx('rs_clang', { pos: p.p.clone(), volume: 0.6, pitch: 0.85 }); } } else { p.p.y = y; facing(p.G, p.i, -1.5708, 0); } if (p.st === 'down' && !b.alive) p.st = 'dead'; if (p.st === 'down' && p.t > (c.angry ? 11 : 15)) { p.st = 'orbit'; p.t = 0; p.back = true; p.hp = TOUGH; g.audio.sfx('rs_lift', { pos: p.p.clone(), volume: 0.6, pitch: 1.2 }); }
    }
    p.G.position.copy(p.p); const s = p.s; if (p.st === 'orbit' || p.st === 'stuck') { _d.set(0, 0, 1).applyQuaternion(p.G.quaternion); const l = Math.hypot(_d.x, _d.z); if (l > 0.3) { s.x = p.p.x; s.y = p.p.y; s.z = p.p.z; s.nx = _d.x / l; s.nz = _d.z / l; } else s.y = -99; } else s.y = -99;
  }
}
/** ボスレイドの登場場面: the world stands still, only the ring turns with the camera, so that it always looks at him through a gap. */
function posePlates(g, b, cam) {
  const c = b.ctl; if (!c) return; c.spin = Math.atan2(cam.x - b.pos.x, cam.z - b.pos.z) + Math.PI / N;
  for (const p of PL) if (p.b === b && p.st === 'orbit') { const a = c.spin + (p.i * 6.2832) / N; p.p.set(b.pos.x + Math.sin(a) * R0, b.pos.y + 1.12 + 0.10 * Math.sin(p.i * 2), b.pos.z + Math.cos(a) * R0); p.G.position.copy(p.p); facing(p.G, a, -0.06, 0.07 * Math.sin(p.i * 1.7)); }
}
function blow(g, dmg, at) { const P = g.player; wearDown(P, 'thorax', dmg * 0.55); wearDown(P, 'stomach', dmg * 0.45); g.camShake?.(0.5); g.audio.sfx('rs_clang', { pos: at.clone(), volume: 0.8, pitch: 0.7 }); g.hud.flash?.('rgba(120,20,10,.35)'); }

// ---------------------------------------------------------------- how he fights
AI.magnet = function aiMagnet(c, b, dt) {
  const S = c.squad, g = b.game, P = g.player; if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.shotCd = Math.min(c.shotCd ?? 0, 0.6); S.bark('angry', true); } c.shotCd = (c.shotCd ?? rand(2.5, 3.5)) - dt; c.whirlCd = (c.whirlCd ?? 2) - dt; const mine = PL.filter((p) => p.b === b), home = mine.filter((p) => p.st === 'orbit');
  if (c.spinT) { c.spinT -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.2); c.whirl = damp(c.whirl || 0, 1, 5, dt); if (c.spinT <= 0.45 && !c.out) { c.out = true; c.hitP = false; g.audio.sfx('rs_throw', { pos: b.pos.clone(), volume: 0.8, pitch: 0.8 }); } if (c.spinT <= 0) { c.spinT = 0; c.out = false; } return b.lastSeen || undefined; } c.whirl = damp(c.whirl || 0, 0, 3, dt);
  if (mine.some((p) => p.st === 'aim')) { b.moveDir = null; b.reactT = Math.max(b.reactT, 0.15); return b.lastSeen || undefined; }
  if (!COMBAT.has(b.state) || !b.lastSeen || !b.target || b.target.alive === false || g.time - b.lastSeenT > 8) return undefined; const T = b.target, d = hdist(T.pos, b.pos);
  if (d < 3.4 && Math.abs(T.pos.y - b.pos.y) < 1.8 && c.whirlCd <= 0 && home.length >= 2) { c.whirlCd = rand(7, 10); c.spinT = 1.25; ring(g, b.pos.x, b.pos.y, b.pos.z, 3.2, 0xe05040, 0.85); g.audio.sfx('rs_spin', { pos: b.pos.clone(), volume: 1 }); S.bark('whirl', true); return b.lastSeen; }
  if (b.visible && d > 5 && d < 34 && c.shotCd <= 0 && home.length >= 2) {
    const n = Math.min(c.angry ? 3 : 1, home.length - 1), L = home.sort((p, q) => q.hp - p.hp).slice(0, n); L.forEach((p, i) => { p.st = 'aim'; p.t = 0; p.a = { T, warn: 1.25 + i * 0.12, off: n > 1 ? i - 1 : 0, dir: null }; p.line = aimLine(g, 0xff3020); LINES.push(p.line); }); g.audio.sfx('rs_lift', { pos: b.pos.clone(), volume: 1 }); S.bark('shot', true); c.shotCd = c.angry ? rand(6, 8) : rand(4.5, 6.5); if (!told && T === P) { told = true; g.hud.toast?.('赤い線の先へ鉄板が飛ぶ — 線が止まったら横へ。回る鉄板の隙間を撃て', 'warn'); } S.orderFlank(b.lastSeen, 1);
  } return undefined;
};

// ---------------------------------------------------------------- what he carries: a great compass needle, red and white, upright on a coil
function needle() {
  const z = -0.46, y = 1.60, L = [piece(S3.box(0.34, 0.20, 0.10, 0.02), DARK, 's', 0, 1.30, z + 0.01), piece(S3.cyl(0.030, 0.030, 0.12, 16), 0x9a7a34, 'm', 0, y, z - 0.01, Math.PI / 2), piece(S3.cyl(0.062, 0.062, 0.03, 24), 0x9a7a34, 'm', 0, y, z - 0.05, Math.PI / 2)], dia = (s, c) => { const q = new THREE.Shape(); q.moveTo(0, 0.60 * s); q.lineTo(0.105, 0); q.lineTo(-0.105, 0); q.closePath(); return piece(new THREE.ExtrudeGeometry(q, { depth: 0.018, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 2 }).translate(0, 0, -0.009), c, 's', 0, y, z - 0.065, 0, 0, -0.42); }; L.push(dia(1, 0xa82a1e), dia(-1, 0xd2cdbe));
  for (let i = 0; i < 7; i++) L.push(piece(S3.tor(0.20, 0.011), i % 2 ? 0xa0602c : 0x8a4c20, 'm', 0, y, z + 0.055 - i * 0.012)); for (const s of [1, -1]) L.push(piece(S3.box(0.035, 0.34, 0.05, 0.008), STEEL, 'm', 0.17 * s, 1.44, z + 0.01, 0, 0, 0.12 * s), piece(S3.tube([[0.14 * s, 1.24, z], [0.22 * s, 1.16, z + 0.06], [0.23 * s, 1.05, z + 0.16], [0.18 * s, 0.98, -0.14]], 0.014, 22), 0x15171a, 's')); return L;
}

kitAdd({
  update(g, dt, dir) { for (const S of dir.squads) if (S.def.id === 'rsn') { const b = S.boss; if (!b._gear && b.v?.rig) { b._gear = true; wearProp(b, B.spine2, needle(), { plate: { x: 0.20, y0: 1.20, y1: 1.80, z0: -0.54, z1: -0.40 } }); outfitPlates(g, b); } stepPlates(g, b, dt); } },
  reset() { for (const p of PL) { unscreen(p.s); endLine(p); free(p.G); } for (const l of LINES) l.m.parent && l.free(); PL = []; LINES = []; told = toldP = false; },
});

// ---------------------------------------------------------------- the squad
BOSSES.rsn = {
  id: 'rsn', map: 'space', kind: 'b_rashin', escortKind: 'e_rashin', escorts: [2, 3], chance: 0.3, ai: 'magnet', look: 'magnet', voice: 0.88,
  title: '北のない星の磁場技師', en: 'THE MAGNETICIAN', area: '精製プラント', music: 1.0, leash: 30,
  spots: [{ x: 40.5, z: 50.5 }, { x: 55.5, z: 34.5 }, { x: 79.5, z: 20 }],      // 精製プラントの前庭 · 東側 · 射出機のたもと
  onDeath(c) { c.spinT = 0; c.out = false; },
  pose: posePlates,
  lines: {
    engage: ['方位、確定。……お前のいる方が、北だ。', '鉄を持ってきたな。銃も、弾も、血も鉄だ。', 'この星に磁場はない。だから、私が作った。'],
    shot: ['一枚、送る。', '針の指す先に立つな。', '座標固定。射出。'],
    whirl: ['近い。……回すぞ。', '圏内だ。弾け。'],
    angry: ['針が振り切れた。……全部、くれてやる。', '三枚まとめて北へ送る！'],
    hurt: ['外れたな。弾の方が、私を避ける。', '鉄分が足りん。'],
    loss: ['測量班、一名の信号が消えた。', '基準点が一つ減った。測り直しだ。'],
  },
};
LOOT.rsn = ({ put }) => {
  put('l_rashin'); put('a_556ap', { count: Math.round(rand(50, 80)) }); put('cash', { count: Math.round(rand(50000, 100000)) }); put('m_surg'); put(pick(['l_moonice', 'l_visor', 'l_moonrock'])); if (Math.random() < 0.3) put('kc_sp_vault'); if (Math.random() < 0.08) put('kc_sp_cmd');
};
