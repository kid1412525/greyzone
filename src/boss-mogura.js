// ============================================================
// GREYZONE — 保線班長「土竜」 (霧ヶ崎旧市街・地下駅): he kept the tracks of the closed line, and knows what runs beneath them.
// Fighting style: he is never where he was.
//  • 点検口 — iron hatches in the floor around his place. Hit hard, crowded or out of sight for long he climbs into the
//    nearest one and comes out of another. The hatch he will use rattles and steams for two seconds, its lamp turns red.
//    Whoever stands on it keeps it shut and he has to look for another one.
//  • 鈴つきの針金 — wires at ankle height. Running into one costs a second and a half and tells everybody where one is.
//    Slowly and crouched one steps over them.
// Works on the street as well (hatches are laid on whatever floor he lives on).
// Debug: game.bosses.spawnSquad('mgr') on 霧ヶ崎旧市街, game.moleHatches() lists the hatches.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, steer, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, slow, ail, wearDown, hdist } from './boss-kit.js';

Object.assign(KINDS, {
  b_mogura: {
    name: '保線班長「土竜」', faction: 'scav', hp: 1.9, aim: 0.022, react: [0.25, 0.45], view: 50, color: 0x2c3a44, pants: 0x262d33, head: 0x7a5c48,
    weapons: [['w_44carb', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_11ap',
    hat: 'helmet', burst: [2, 3], courage: 0.9, boss: true,
  },
  e_mogura: {
    name: '土竜の保線夫', faction: 'scav', hp: 1.2, aim: 0.031, react: [0.28, 0.5], view: 48, color: 0x35424a, pants: 0x2b3238, head: 0x8a6c55,
    weapons: [['w_s12', 2], ['w_vk5', 2], ['w_kr556', 2], ['w_m1014', 1]], armor: [['ar_plate', 2], ['ar_patrol', 1]], helmet: [['hm_bump', 3], ['hm_ball', 1]],
    hat: 'helmet', burst: [2, 5], courage: 0.88,
  },
});
BOSS_KINDS.b_mogura = '土竜';

registerSfx('mg_lid', { prio: 4, reverb: 0.35, gain: 0.6, vary: 0.05, ref: 8, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 520 * p, q: 3, a: 0.02, d: 0.35, g: 0.35 }); v.tone(t + 0.3, { type: 'sine', f: 210 * p, f2: 170, a: 0.004, d: 0.22, g: 0.3 }); } });          // a heavy lid is pushed aside
registerSfx('mg_rattle', { prio: 4, reverb: 0.3, gain: 0.55, vary: 0.04, ref: 10, fn(v, t, p) { for (const [d, g] of [[0, 0.22], [0.17, 0.16], [0.52, 0.26]]) { v.tone(t + d, { type: 'triangle', f: 330 * p, f2: 300, a: 0.002, d: 0.09, g }); v.nb(t + d, { type: 'bandpass', f: 1500, q: 4, a: 0.002, d: 0.04, g: g * 0.5 }); } v.nb(t, { type: 'highpass', f: 2800, a: 0.3, hold: 0.7, d: 0.6, g: 0.05 }); } });
registerSfx('mg_bell', { prio: 4, reverb: 0.3, gain: 0.6, vary: 0.03, ref: 12, fn(v, t, p) { for (const [d, f, g] of [[0, 2350, 0.2], [0.09, 2790, 0.14], [0.21, 2350, 0.12], [0.36, 2790, 0.07]]) { v.tone(t + d, { type: 'sine', f: f * p, a: 0.001, d: 0.3, g }); v.tone(t + d, { type: 'sine', f: f * 2.76 * p, a: 0.001, d: 0.1, g: g * 0.3 }); } } });

// ---------------------------------------------------------------- hatches
let HATCH = [], WIRES = [], told = false, toldW = false;
const IRON = 0x565a5a, RUST = 0x6a4c36, YEL = 0xb08a1e;
function hatchMesh() {
  const G = new THREE.Group(), fr = [], lid = [], s = 0.47; for (const q of [1, -1]) { fr.push(piece(S3.box(1.06, 0.035, 0.07, 0.006), RUST, 's', 0, 0.012, 0.5 * q), piece(S3.box(0.07, 0.035, 0.94, 0.006), RUST, 's', 0.5 * q, 0.012, 0)); }
  fr.push(piece(S3.box(0.95, 0.004, 0.95, 0.001), 0x060606, 's', 0, 0.004, 0)); lid.push(piece(S3.box(s * 2, 0.022, s * 2, 0.005), IRON, 's', 0, 0.018, s)); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) lid.push(piece(S3.box(0.10, 0.006, 0.018, 0.002), 0x7b7f7e, 's', -0.36 + i * 0.18, 0.031, 0.11 + j * 0.18, 0, (i + j) % 2 ? 0.7 : -0.7));
  lid.push(piece(S3.box(0.9, 0.003, 0.05, 0.001), YEL, 's', 0, 0.0305, 0.045), piece(S3.box(0.9, 0.003, 0.05, 0.001), YEL, 's', 0, 0.0305, 0.895), piece(S3.tor(0.045, 0.008, Math.PI), 0x6d7276, 'm', 0, 0.03, 0.76)); const base = build(fr), L = build(lid); L.position.z = -s; G.add(base, L);
  const lamp = build([piece(S3.box(0.10, 0.05, 0.07), 0x1c1e1f, 's', 0.56, 0.03, -0.56), piece(S3.sph(0.026, 1, 0.8, 1), 0xffffff, 'g', 0.56, 0.062, -0.56)]), glow = halo(0x46d08a, 0.28, 0.45); glow.position.set(0.56, 0.08, -0.56); G.add(lamp, glow); G.userData = { lid: L, glow }; return G;
}
function layHatches(g, b, n = 6) {
  const nav = b.mgr.nav, H = b.home || b.pos, base = b.pos.y; const open = (x, z) => { for (const [i, j] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) if (!nav.walkable(x + i, z + j)) return false; return true; };
  for (let i = 0; i < 260 && HATCH.length < n; i++) { const a = rand(0, 6.28), r = i < 20 ? rand(2, 5) : rand(6, 22), k = nav.nearestWalkable(H.x + Math.sin(a) * r, H.z + Math.cos(a) * r, 1.5); if (k < 0) continue; const c = nav.center(k); if (!open(c.x, c.z) || HATCH.some((h) => hdist(h, c) < 7)) continue; if (!nav.findPath(b.pos.x, b.pos.z, c.x, c.z, 3000)) continue; const y = g.phys.groundAt(c.x, c.z, 0.1, base + 0.6); if (Math.abs(y - base) > 1.2) continue; let flat = true; for (const i of [-0.75, 0, 0.75]) for (const j of [-0.75, 0, 0.75]) if (Math.abs(g.phys.groundAt(c.x + i, c.z + j, 0.05, y + 0.4) - y) > 0.03) flat = false; if (!flat) continue;
    const m = hatchMesh(); m.position.set(c.x, y + 0.004, c.z); m.rotation.y = Math.round(rand(0, 3)) * Math.PI / 2; g.scene.add(m); HATCH.push({ x: c.x, y, z: c.z, m, open: 0, want: 0, warn: 0, tick: 0 }); }
  g.moleHatches = () => HATCH.map((h) => ({ x: +h.x.toFixed(1), y: +h.y.toFixed(1), z: +h.z.toFixed(1), warn: h.warn }));
}
const lampCol = (h, c) => { h.m.userData.glow.material.color.set(c); };
function steam(g, h, k = 1) { const E = g.effects.norm; for (let i = 0; i < 2; i++) E?.spawn(h.x + rand(-0.45, 0.45), h.y + 0.05, h.z + rand(-0.45, 0.45), rand(-0.3, 0.3), rand(0.7, 1.7) * k, rand(-0.3, 0.3), 0.62, 0.64, 0.66, 0.30, rand(0.6, 1.2), 0.12, 0.55, -0.2, 1.4); }

// ---------------------------------------------------------------- wires with bells
function layWire(g, b, x, z, y, a) {
  const W = 1.25, dx = Math.cos(a), dz = -Math.sin(a), at = (s) => { let r = W; const h = g.phys.raycast(x, y + 0.25, z, dx * s, 0, dz * s, W + 0.3); if (h) r = Math.max(0.35, h.t - 0.05); return r; }, r1 = at(1), r0 = at(-1); if (r0 + r1 < 1.1) return null;
  const L = [], P = [[-r0, 0], [r1, 0]]; for (const [q] of P) L.push(piece(S3.cyl(0.011, 0.014, 0.34, 8), 0x6b6f70, 'm', q, 0.15, 0), piece(S3.cyl(0.024, 0.024, 0.035, 8), 0xb03020, 's', q, 0.33, 0)); L.push(piece(S3.cyl(0.0035, 0.0035, r0 + r1, 6), 0xc9c4b4, 'm', (r1 - r0) / 2, 0.24, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 3; i++) { const q = -r0 + (r0 + r1) * (0.25 + i * 0.25); L.push(piece(S3.lathe([[0, 0.034], [0.012, 0.032], [0.016, 0.012], [0.024, 0], [0, 0]], 12), 0xb8923c, 'm', q, 0.20, 0), piece(S3.box(0.05, 0.035, 0.003, 0.001), 0xb03020, 's', q + 0.09, 0.22, 0, 0, 0, 0.1)); }
  const m = build(L); m.position.set(x, y, z); m.rotation.y = a; g.scene.add(m); const w = { x, y, z, dx, dz, r0, r1, m, owner: b, t: 0, side: 0 }; WIRES.push(w); return w;
}
function cutWire(w) { const i = WIRES.indexOf(w); if (i >= 0) WIRES.splice(i, 1); free(w.m); }
function wiresAround(g, b, n) { const nav = b.mgr.nav, H = b.home || b.pos, start = WIRES.length; for (let i = 0; i < 120 && WIRES.length - start < n; i++) { const a = rand(0, 6.28), r = rand(6, 17), k = nav.nearestWalkable(H.x + Math.sin(a) * r, H.z + Math.cos(a) * r, 1.5); if (k < 0) continue; const c = nav.center(k); if (WIRES.some((w) => hdist(w, c) < 5) || HATCH.some((h) => hdist(h, c) < 1.8) || (g.player && hdist(g.player.pos, c) < 8)) continue; const y = g.phys.groundAt(c.x, c.z, 0.3, b.pos.y + 0.6); if (Math.abs(y - b.pos.y) > 1.2) continue; layWire(g, b, c.x, c.z, y, Math.atan2(c.x - H.x, c.z - H.z) + rand(-0.4, 0.4)); } }
function stepWires(g, dt) {
  const P = g.player; if (!P || P.dead) return;
  for (const w of [...WIRES]) {
    w.t += dt; const x = P.pos.x - w.x, z = P.pos.z - w.z, along = x * w.dx + z * w.dz, off = x * w.dz - z * w.dx, d = Math.hypot(x, z), dy = P.pos.y - w.y; if (d < 5 && Math.abs(dy) < 1.5 && !toldW) { toldW = true; g.hud.toast?.('鈴つきの針金だ — しゃがんでゆっくり歩けば、またいで越えられる', 'warn'); }
    const s = Math.sign(off), over = along > -w.r0 - 0.15 && along < w.r1 + 0.15 && dy > -0.4 && dy < 0.30; if (over && w.side && s !== w.side && Math.abs(off) < 1.2 && w.t > 1) { const low = (P.hitStance ?? P.crouchK ?? 0) > 0.5, v = Math.hypot(P.vel.x, P.vel.z); if (v > (low ? 2.4 : 1.2) && w.owner?.alive) trip(g, w); } w.side = s;
  }
}
function trip(g, w) {
  const P = g.player; slow(0.72, 1.5); ail('針金', 1.5); wearDown(P, 'legL', 6); wearDown(P, 'legR', 6); P.vel.x *= 0.15; P.vel.z *= 0.15; g.camShake?.(0.18); g.audio.sfx('mg_bell', { pos: new THREE.Vector3(w.x, w.y + 0.3, w.z), volume: 1 }); g.onNoise?.(new THREE.Vector3(w.x, w.y, w.z), 30, null);
  const S = w.owner.ctl?.squad; if (S) for (const b of S.members) if (b.alive && hdist(b.pos, P.pos) < 42 && b.hostileTo(P)) { b.target = P; b.lastSeen = { x: P.pos.x, y: P.pos.y + 1.2, z: P.pos.z }; b.lastSeenT = g.time - 0.6; if (!COMBAT.has(b.state) && b.state !== 'flank') { b.setState('combat'); b.reactT = rand(0.5, 0.9); } } S?.bark('wire', true); cutWire(w);
}

// ---------------------------------------------------------------- how he fights
/** Under the floor: no body, no shots; his voice and his squad go on. */
function under(g, b, c) { const S = c.squad; b.v && (b.v.root.visible = false); b.m.root.visible = false; b.moveDir = null; b.vel.set(0, 0, 0); b.visible = false; b.pos.y = -70; c.dig = { t: 0, exit: null, warnT: 0 }; b.update = (dt) => { b.health.update(dt); S.tick(dt); digStep(g, b, c, dt); }; }
function chooseExit(g, b, c, not) {
  const T = b.target && b.target.alive !== false ? b.target.pos : b.lastSeen || b.home, L = HATCH.filter((h) => h !== not); let best = null, bs = -1e9; for (const h of L) { const d = hdist(h, T); let s = -Math.abs(d - 12) + rand(0, 5); if (d < 5) s -= 40; if (g.phys.los(T.x, (T.y ?? h.y) + 1.4, T.z, h.x, h.y + 1.2, h.z)) s += 2; const back = T === g.player?.pos ? Math.cos(Math.atan2(-(h.x - T.x), -(h.z - T.z)) - g.player.yaw) : 0; s -= back * 5; if (s > bs) { bs = s; best = h; } } return best;
}
function digStep(g, b, c, dt) {
  const D = c.dig, P = g.player; D.t += dt; b.pos.y = -70; b.vel.set(0, 0, 0); b.m.root.visible = false; if (b.v) b.v.root.visible = false; if (!D.exit) { if (D.t < c.away) return; D.exit = chooseExit(g, b, c, c.from) || c.from; D.warnT = 2.0; D.exit.warn = 1; lampCol(D.exit, 0xff3a20); D.say = 0; }
  const h = D.exit; if (P && !P.dead && hdist(P.pos, h) < 1.15 && Math.abs(P.pos.y - h.y) < 1.2) { h.warn = 0; lampCol(h, 0x46d08a); g.audio.sfx('mg_lid', { pos: new THREE.Vector3(h.x, h.y, h.z), volume: 0.7, pitch: 0.8 }); if (!D.blocked) { D.blocked = 1; g.hud.toast?.('点検口を踏んで塞いだ — 別の口から出てくるぞ', 'good'); } c.from = h; D.exit = null; D.t = c.away - 1.6; return; }
  if ((D.say -= dt) <= 0) { D.say = 0.95; g.audio.sfx('mg_rattle', { pos: new THREE.Vector3(h.x, h.y + 0.2, h.z), volume: 1 }); } steam(g, h, 1); h.want = 0.05 + 0.05 * Math.abs(Math.sin(D.warnT * 17)); D.warnT -= dt; if (D.warnT > 0) return;
  // out again
  delete b.update; b.pos.set(h.x, h.y + 0.05, h.z); b.m.root.visible = true; if (b.v) b.v.root.visible = true; b.m.root.position.copy(b.pos); h.want = 1; h.warn = 0; c.dig = null; c.rise = { t: 0, h }; b.setState('combat'); const T = b.target?.alive !== false ? b.target?.pos : null; if (T) { b.lastSeen = { x: T.x, y: T.y + 1.3, z: T.z }; b.lastSeenT = g.time - 0.5; b.yaw = Math.atan2(T.x - b.pos.x, T.z - b.pos.z); } else if (!b.lastSeen) { b.lastSeen = { x: b.home.x, y: h.y + 1.3, z: b.home.z }; b.lastSeenT = g.time - 1; } b.reactT = 0.75; g.audio.sfx('mg_lid', { pos: b.pos.clone(), volume: 1 }); c.squad.bark('out', true); if (c.angry) layNear(g, b);
}
function layNear(g, b) { if (WIRES.length > 9) return; const nav = b.mgr.nav, a = rand(0, 6.28), k = nav.nearestWalkable(b.pos.x + Math.sin(a) * 3.5, b.pos.z + Math.cos(a) * 3.5, 1.5); if (k < 0) return; const p = nav.center(k); if (g.player && hdist(p, g.player.pos) < 4) return; layWire(g, b, p.x, p.z, g.phys.groundAt(p.x, p.z, 0.3, b.pos.y + 0.6), a); }

/** The hatch he reaches soonest on foot (the tracks and the platforms are not one floor). */
function nearHatch(g, b) { let best = null, bl = 24; for (const h of [...HATCH].sort((p, q) => hdist(p, b.pos) - hdist(q, b.pos)).slice(0, 4)) { if (h.warn || hdist(h, b.pos) > bl || (g.player && hdist(h, g.player.pos) < 2.5)) continue; const w = b.mgr.nav.findPath(b.pos.x, b.pos.z, h.x, h.z, 3000); if (!w) continue; let l = 0, p = b.pos; for (const q of w) { l += hdist(p, q); p = q; } if (l < bl) { bl = l; best = h; } } return best; }

AI.burrow = function aiBurrow(c, b, dt, tgt) {
  const S = c.squad, g = b.game; if (!c.laid) { c.laid = true; layHatches(g, b); wiresAround(g, b, S.tier === 'zetsumitsu' ? 9 : S.tier === 'gokuhi' ? 8 : S.tier === 'kimitsu' ? 7 : 5); c.mark = b.health.total; }
  c.digCd = (c.digCd ?? 5) - dt; const hp = b.health.total, max = b.health.max; if (!c.angry && hp < max * 0.45) { c.angry = true; c.digCd = Math.min(c.digCd, 1); S.bark('angry', true); }
  if (c.rise) { c.rise.t += dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.25); if (c.rise.t > 0.55) { c.rise.h.want = 0; lampCol(c.rise.h, 0x46d08a); c.rise = null; } return b.lastSeen || tgt || undefined; }
  if (c.go) {      // on the way to a hatch, then half a second to lift it: the moment to hit him
    const G = c.go; G.t += dt; b.reactT = Math.max(b.reactT, 0.15); if (b.state === 'cover') b.setState('combat'); if (hdist(G.h, b.pos) > 0.7 && !G.in) { steer(b, c.st, G.h.x, G.h.z, 4.7, dt); if (G.t > 6) { c.go = null; c.digCd = 5; } return null; }
    if (!G.in) { G.in = 0.0001; G.h.want = 1; g.audio.sfx('mg_lid', { pos: b.pos.clone(), volume: 1 }); S.bark('dig', true); if (!told) { told = true; g.hud.toast?.('「土竜」が点検口へもぐった — 蓋が鳴り、湯気が上がる口から出てくる', 'warn'); } }
    G.in += dt; b.moveDir = null; b.wantCrouch = true; if (G.in > 0.75) { G.h.want = 0; c.from = G.h; c.go = null; c.away = rand(1.2, 2.4); c.mark = hp; c.digCd = c.angry ? rand(7, 10) : rand(12, 16); b.wantCrouch = false; S.orderFlank(b.lastSeen || b.pos, 2); under(g, b, c); } return null;
  }
  if (!COMBAT.has(b.state) || !b.lastSeen || HATCH.length < 2) return undefined; const d = hdist(b.lastSeen, b.pos), since = g.time - b.lastSeenT;
  if (c.digCd <= 0 && (c.mark - hp > max * 0.13 || (d < 6.5 && since < 1.5) || (c.angry && since < 6) || since > 7)) { const h = nearHatch(g, b); if (h) { c.go = { h, t: 0, in: 0 }; return null; } c.digCd = 3; }
  return undefined;
};

// ---------------------------------------------------------------- what he carries: rail wrench and signal flags on the back, a signal lantern on the hip, a coil of wire
function backGear() {
  const L = [], a = 0.62, at = (t, o = 0) => [Math.sin(a) * t + Math.cos(a) * o, 1.22 + Math.cos(a) * t - Math.sin(a) * o]; const bar = (t, h, r, c, k, o = 0, z = -0.235) => { const [x, y] = at(t, o); L.push(piece(S3.cyl(r, r, h, 12), c, k, x, y, z, 0, 0, -a)); };
  bar(0, 1.28, 0.0165, 0x565b5e, 'm'); { const [x, y] = at(0.66); L.push(piece(S3.box(0.13, 0.05, 0.04, 0.008), 0x565b5e, 'm', x, y, -0.235, 0, 0, -a), piece(S3.box(0.035, 0.11, 0.04, 0.008), 0x565b5e, 'm', at(0.72, 0.05)[0], at(0.72, 0.05)[1], -0.235, 0, 0, -a), piece(S3.box(0.035, 0.11, 0.04, 0.008), 0x565b5e, 'm', at(0.72, -0.05)[0], at(0.72, -0.05)[1], -0.235, 0, 0, -a)); }
  for (const [s, c] of [[1, 0x6e2a22], [-1, 0x33604a]]) { const b = -0.5, X = (t, o = 0) => [-(Math.sin(-b) * t) * 1 + o * 0.05, 1.24 + Math.cos(b) * t]; const [x0, y0] = X(-0.02, s), [x1, y1] = X(0.36, s); L.push(piece(S3.cyl(0.010, 0.010, 0.98, 10), 0x9a7a4c, 's', x0, y0, -0.275, 0, 0, -b), piece(S3.lathe([[0, 0], [0.020, 0.0], [0.034, 0.08], [0.030, 0.24], [0.022, 0.32], [0, 0.32]], 14), c, 's', x1 - Math.sin(-b) * -0.16, y1 - 0.16, -0.275, 0, 0, -b)); }
  for (let i = 0; i < 5; i++) L.push(piece(S3.tor(0.115 - (i % 2) * 0.008, 0.007), 0x8f948f, 'm', -0.02, 1.13, -0.205 - i * 0.012)); return L;
}
function lantern() { const L = [], x = 0.225, y = 0.80, z = 0.07; L.push(piece(S3.cyl(0.056, 0.062, 0.022), 0x23272a, 'm', x, y - 0.07, z), piece(S3.cyl(0.044, 0.044, 0.105), 0xffb648, 'g', x, y - 0.005, z), piece(S3.lathe([[0, 0.075], [0.018, 0.075], [0.024, 0.045], [0.058, 0.012], [0.058, 0], [0, 0]]), 0x23272a, 'm', x, y + 0.05, z), piece(S3.tor(0.052, 0.0045, Math.PI), 0x6d7276, 'm', x, y + 0.115, z)); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; L.push(piece(S3.cyl(0.0045, 0.0045, 0.12, 6), 0x23272a, 'm', x + Math.cos(a) * 0.054, y, z + Math.sin(a) * 0.054)); } return L; }

kitAdd({
  update(g, dt, dir) {
    for (const S of dir.squads) if (S.def.id === 'mgr' && !S.boss._gear && S.boss.v?.rig) { S.boss._gear = true; wearProp(S.boss, B.spine2, backGear()); const G = wearProp(S.boss, B.pelvis, lantern()); void G; }
    for (const h of HATCH) { h.open += (h.want - h.open) * Math.min(1, dt * 9); h.m.userData.lid.rotation.x = -clamp(h.open, 0, 1) * 1.75; if (h.warn) { h.tick += dt; h.m.userData.glow.material.opacity = 0.5 + 0.5 * Math.sin(h.tick * 14); h.m.userData.glow.scale.setScalar(0.6); } else { h.m.userData.glow.material.opacity = 0.4; h.m.userData.glow.scale.setScalar(0.24); if (h.want < 0.2) h.want = 0; } }
    if (WIRES.length) stepWires(g, dt);
  },
  reset() { for (const h of HATCH) free(h.m); HATCH = []; for (const w of [...WIRES]) cutWire(w); told = toldW = false; },
});

// ---------------------------------------------------------------- the squad (underground: the runtime of the map lends its own walking grid)
function spawnUnder(dir, d, at, spawn) {
  const g = dir.game, rt = g.world?.rt, mgr = g.bots; if (!rt?.ugNav) return null; const s = at || pick(d.spots.filter((q) => !spawn || Math.hypot(q.x - spawn.x, q.z - spawn.z) > 40)) || pick(d.spots); const sub = Object.create(mgr); sub.nav = rt.ugNav; sub.patrolPoints = (bot) => [bot.home, ...rt.ugPois.filter((p) => Math.hypot(p.x - bot.home.x, p.z - bot.home.z) < 18)];
  sub.spawn = function (kind, x, z, home) { const b = Object.getPrototypeOf(this).spawn.call(this, kind, x, z, home); if (b) { b.pos.y = g.phys.groundAt(b.pos.x, b.pos.z, 0.3, -4.4) + 0.05; b.m.root.position.copy(b.pos); b.underground = true; } return b; }; return sub.spawn(d.kind, s.x, s.z, { x: s.x, z: s.z, camp: true });
}
BOSSES.mgr = {
  id: 'mgr', map: 'metro', kind: 'b_mogura', escortKind: 'e_mogura', escorts: [2, 2], chance: 0.3, ai: 'burrow', look: 'burrow', voice: 0.72, spawn: spawnUnder,
  title: '廃線の保線班長', en: 'KEEPER OF THE DEAD LINE', area: '地下駅のホーム', music: 0.9, leash: 30,
  spots: [{ x: -10, z: -7 }, { x: 24, z: 7 }, { x: 10, z: -7 }, { x: -22, z: 7 }],
  onDeath(c, b) { delete b.update; for (const h of HATCH) { h.warn = 0; h.want = 0; lampCol(h, 0x46d08a); } c.dig = c.go = c.rise = null; },
  lines: {
    engage: ['終電はとっくに出たぞ。……どこから入った。', '線路内に人が立ち入っている。片付けろ。', 'ここは関係者以外、立入禁止だ。'],
    dig: ['下から回る。上は頼んだ。', '土の下じゃ、俺の方が速い。', '点検口、開放。'],
    out: ['後ろだ。', 'どこを見てる。', '足元の音を、聞いてなかったな。'],
    wire: ['鈴が鳴った。そこだ、撃て。', '掛かったな。線路は走るもんじゃない。'],
    angry: ['四十年、一度も事故は出してない。……今日が初めてだ。', '潰れるときは、駅ごとだ。'],
    hurt: ['枕木が落ちてきたときの方が、痛かった。', 'かすり傷だ。作業を続ける。'],
    loss: ['班員一名、応答なし。……線路を閉鎖しろ。', '若いのがやられた。鈴を増やせ。'],
  },
};
LOOT.mgr = ({ put }) => {
  put('l_mogura'); put('a_11ap', { count: Math.round(rand(24, 40)) }); put('cash', { count: Math.round(rand(40000, 90000)) }); put('m_kit'); put(pick(['m_surg', 'm_pain3', 'l_watch'])); if (Math.random() < 0.5) put('t_smoke');
};
