// ============================================================
// GREYZONE — 発破師「山鳴」 (灰沢ダム・資材置き場): the shot-firer who blasted the bed of this dam out of the mountain.
// Fighting style: he owns the ground, not the duel.
//  • 仕掛け発破 — satchel charges lie round his yard before anybody arrives. They beep, blink and go off 0.75 s after
//    somebody hostile hurries past; a crouched walk does not trip them, a bullet sets them off from a distance.
//  • He never holds a position: every few seconds he moves to another spot and leaves a charge where he stood; rush him
//    and he drops one with a short fuse at his own feet and runs.
//  • Whoever hides gets two sticks of dynamite over the wall.
//  • 総発破 — once badly hurt he blows three whistles, and four seconds later everything still lying around goes up.
// Registered like the squads in boss-roster.js; boss-raid.js calls blasterUpdate / blasterReset next to rosterUpdate.
// Debug: game.bosses.spawnSquad('ymn') on 灰沢ダム, game.bossCharges() lists the live charges.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOKS, LOOT, BOSS_BAG, steer, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { ITEMS } from './items.js';
import { registerSfx } from './audio.js';
import { rand, pick, glowTexture } from './utils.js';

Object.assign(KINDS, {
  b_yamanari: {
    name: '発破師「山鳴」', faction: 'scav', hp: 2.3, aim: 0.026, react: [0.2, 0.4], view: 62, color: 0x5c5238, pants: 0x34352e, head: 0x8a6650,
    weapons: [['w_sa12', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_12sabot',
    hat: 'helmet', burst: [2, 4], courage: 0.95, boss: true,
  },
  e_yamanari: {
    name: '山鳴の火薬番', faction: 'scav', hp: 1.2, aim: 0.03, react: [0.25, 0.5], view: 54, color: 0xb5541f, pants: 0x3a3d38, head: 0x8a6c55,
    weapons: [['w_br762', 2], ['w_kr556', 2], ['w_vector', 2], ['w_m1014', 1]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_ball', 2], ['hm_bump', 1]],
    hat: 'helmet', burst: [3, 6], courage: 0.9,
  },
});
BOSS_KINDS.b_yamanari = '山鳴';     // goals / achievements / seasons count him as a boss kind
BOSS_BAG.ymn = 'bp_yamanari';       // his own red-tier backpack (items.js)

// ---------------------------------------------------------------- sounds
registerSfx('bl_beep', { prio: 3, reverb: 0.25, gain: 0.55, vary: 0, ref: 5, fn(v, t) { v.tone(t, { type: 'square', f: 1860, a: 0.002, d: 0.055, g: 0.2 }); } });
registerSfx('bl_trip', { prio: 4, reverb: 0.3, gain: 0.8, vary: 0, ref: 8, fn(v, t) { for (let i = 0; i < 7; i++) v.tone(t + 0.1 * i * (1 - i * 0.05), { type: 'square', f: 2150 + i * 60, a: 0.002, d: 0.05, g: 0.26 }); } });
registerSfx('bl_plant', { prio: 2, reverb: 0.25, gain: 0.6, vary: 0.05, ref: 5, fn(v, t) { v.nb(t, { type: 'lowpass', f: 420, a: 0.004, d: 0.12, g: 0.5 }); v.nb(t + 0.16, { f: 2600, q: 5, a: 0.002, d: 0.05, g: 0.25 }); v.tone(t + 0.3, { type: 'square', f: 1400, a: 0.002, d: 0.07, g: 0.14 }); } });
registerSfx('bl_whistle', {   // the shot-firer's warning: three long blasts on a pea whistle
  prio: 4, reverb: 0.5, gain: 0.95, vary: 0, ref: 45,
  fn(v, t) { for (let k = 0; k < 3; k++) for (const [f, g] of [[2480, 0.2], [2630, 0.13], [4960, 0.04]]) v.tone(t + k * 0.95, { type: 'sine', f, f2: f * 1.02, a: 0.03, hold: 0.55, d: 0.12, g }); v.nb(t, { type: 'bandpass', f: 2600, q: 3, a: 0.05, hold: 2.3, d: 0.3, g: 0.05 }); },
});

// ---------------------------------------------------------------- satchel charges
const CHARGE = { blast: 112, blastR: 6, fragR: 13, fragDmg: 17, fragPen: 14 }, STICK = { blast: 104, blastR: 5.6, fragR: 14, fragDmg: 16, fragPen: 12 };
const TRIP_R = 2.7, HEAR_R = 11, MAX = 16;
let POOL = [], G0 = null, told = false;
const hdist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
let MATS = null;
const mats = () => (MATS ||= { bag: new THREE.MeshStandardMaterial({ color: 0x4a4a34, roughness: 0.95 }), stick: new THREE.MeshStandardMaterial({ color: 0x8a2f22, roughness: 0.8 }), black: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5, metalness: 0.3 }), wire: new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.6 }) });
/** A bundle of sticks tied together (also flies as the thrown bundle). */
function bundle(n = 5) {
  const M = mats(), g = new THREE.Group(), geo = new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8); for (let i = 0; i < n; i++) { const a = (i / Math.max(1, n - 1)) * 6.283, m = new THREE.Mesh(geo, M.stick); m.position.set(i ? Math.cos(a) * 0.036 : 0, 0, i ? Math.sin(a) * 0.036 : 0); m.castShadow = true; g.add(m); }
  for (const y of [-0.05, 0.05]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.016, 10, 1, true), M.black); r.position.y = y; g.add(r); } const f = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 5), M.wire); f.position.y = 0.14; f.rotation.z = 0.4; g.add(f); return g;
}
function chargeMesh() {
  const M = mats(), g = new THREE.Group(), box = (w, h, d, m, x, y, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  box(0.4, 0.2, 0.26, M.bag, 0, 0.1, 0); box(0.42, 0.05, 0.28, M.bag, 0, 0.205, 0); const b = bundle(6); b.rotation.z = Math.PI / 2; b.position.set(-0.04, 0.275, 0.02); g.add(b); box(0.12, 0.07, 0.09, M.black, 0.11, 0.265, -0.05); box(0.006, 0.18, 0.006, M.black, 0.155, 0.35, -0.08);
  for (const z of [-0.09, 0.1]) box(0.035, 0.215, 0.012, M.black, z, 0.11, 0.135);
  const led = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff2a14, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); led.position.set(0.11, 0.33, -0.05); led.scale.setScalar(0.34); g.add(led); g.userData.led = led; return g;
}
function hook(g) {
  if (G0 === g) return; G0 = g; POOL = [];
  const E = g.effects, im = E.impact.bind(E); E.impact = (hit, ...a) => { const c = hit?.box?.charge; if (c?.live) c.shot = true; return im(hit, ...a); };          // a round that strikes a charge
  const T = g.throwables, ex = T.explodeFrag.bind(T); T.explodeFrag = (pos, d, who) => { for (const c of POOL) if (c.live && c.boom < 0 && c.pos.distanceTo(pos) < 5) { c.boom = rand(0.12, 0.3); c.who = who; } return ex(pos, d, who); };   // sympathetic detonation
  g.bossCharges = () => POOL.filter((c) => c.live).map((c) => ({ x: +c.pos.x.toFixed(1), y: +c.pos.y.toFixed(1), z: +c.pos.z.toFixed(1), boom: c.boom }));
}
/** Lay a charge on the ground. fuse > 0: burns down on its own. */
export function layCharge(g, x, z, y, owner, { fuse = 0, arm = 1.1 } = {}) {
  hook(g); let c = POOL.find((q) => !q.live && q.phys === g.phys && g.phys.boxes.includes(q.box));
  if (!c) { if (POOL.filter((q) => q.live).length >= MAX) return null; c = { phys: g.phys, box: g.phys.addBox(x - 0.22, -90, z - 0.16, x + 0.22, -90, z + 0.16, 'wood', { noNav: true }), mesh: chargeMesh(), pos: new THREE.Vector3() }; c.box.charge = c; POOL.push(c); }
  const gy = g.phys.groundAt(x, z, 0.15, y + 0.6), B = c.box; Object.assign(c, { live: true, owner, arm, fuse, boom: -1, shot: false, who: null, t: rand(0, 0.8), blink: 0 }); c.pos.set(x, gy + 0.15, z);
  // the shared box grid only knows the cells the box was created in: a re-used box is registered again where it lies now
  B.x0 = x - 0.23; B.x1 = x + 0.23; B.z0 = z - 0.18; B.z1 = z + 0.18; B.y0 = gy; B.y1 = gy + 0.34; const P = g.phys, cell = P.cells[P.ci(z) * Math.round(Math.sqrt(P.cells.length)) + P.ci(x)]; if (!cell.includes(B)) cell.push(B);
  c.mesh.position.set(x, gy, z); c.mesh.rotation.y = rand(0, 6.28); g.scene.add(c.mesh); g.audio.sfx('bl_plant', { pos: c.pos.clone(), volume: 0.8 }); return c;
}
function drop(c) { c.live = false; c.box.y0 = c.box.y1 = -90; c.mesh.parent?.remove(c.mesh); }
function fire(g, c) { const who = c.who || c.owner, p = c.pos.clone(); drop(c); g.throwables.explodeFrag(p, CHARGE, who); }

/** Every frame: beeps, triggers, fuses (they outlive their maker). */
export function blasterUpdate(dir, dt) {
  const g = dir.game, P = g.player; if (!POOL.length || g.state !== 'raid') return;
  for (const c of POOL) {
    if (!c.live) continue; c.t += dt; c.arm -= dt; const led = c.mesh.userData.led, dp = P ? c.pos.distanceTo(P.pos) : 99;
    if (c.shot && c.boom < 0) { c.shot = false; c.boom = 0.05; c.who = P; }
    if (c.boom >= 0) { c.boom -= dt; led.material.opacity = 1; led.scale.setScalar(0.7); if (c.boom <= 0) fire(g, c); continue; }
    if (c.fuse > 0) { c.fuse -= dt; led.material.opacity = Math.sin(c.t * 30) > 0 ? 1 : 0.1; if (c.fuse <= 0) { c.boom = 0; } else if ((c.blink -= dt) <= 0) { c.blink = Math.max(0.07, c.fuse * 0.16); g.audio.sfx('bl_beep', { pos: c.pos.clone(), pitch: 1.2 }); } continue; }
    const on = c.t % 1.1 < 0.12; led.material.opacity = on ? 1 : 0.06; led.scale.setScalar(on ? 0.42 : 0.2); if (dp < HEAR_R && (c.blink -= dt) <= 0) { c.blink = 1.1; c.t = 0; g.audio.sfx('bl_beep', { pos: c.pos.clone(), volume: 0.55 + 0.45 * (1 - dp / HEAR_R) }); if (!told && dp < 8) { told = true; g.hud.toast?.('仕掛け発破だ — 撃てば離れて処理できる。しゃがみ歩きなら作動しない', 'warn'); } }
    if (c.arm > 0) continue;
    // tripped by anyone its owner would shoot at, unless he creeps past
    const trip = (e, v, low) => { const d = hdist(e.pos, c.pos); return d < TRIP_R && Math.abs(e.pos.y - c.pos.y) < 1.9 && (d < 0.55 || (v > (low ? 2.4 : 1.2))) && g.phys.los(c.pos.x, c.pos.y + 0.35, c.pos.z, e.pos.x, e.pos.y + 0.8, e.pos.z); };
    let hit = P && !P.dead && g.state === 'raid' && trip(P, Math.hypot(P.vel.x, P.vel.z), (P.hitStance ?? P.crouchK ?? 0) > 0.5) ? P : null;
    if (!hit) for (const b of g.bots.bots) if (b.alive && b !== c.owner && !b.escortOf && !b.boss && c.owner?.hostileTo?.(b) && trip(b, Math.hypot(b.vel.x, b.vel.z), b.crouch > 0.5)) { hit = b; break; }
    if (hit) { c.boom = 0.75; g.audio.sfx('bl_trip', { pos: c.pos.clone(), volume: 1 }); if (hit === P) g.onNoise?.(c.pos, 24, null); }
  }
}
/** Raid start / end. */
export function blasterReset() { for (const c of POOL) if (c.live) drop(c); told = false; }

// ---------------------------------------------------------------- dynamite over the wall
function throwStick(g, b, target, fuse) {
  const tw = g.throwables, from = b.eyePos(new THREE.Vector3()); from.y += 0.15; const tx = target.x + rand(-0.9, 0.9), tz = target.z + rand(-0.9, 0.9), ty = (target.y ?? b.pos.y) + 0.1, D = Math.max(1.5, Math.hypot(tx - from.x, tz - from.z)), h = ty - from.y, dx = (tx - from.x) / D, dz = (tz - from.z) / D;
  for (const th of [0.75, 0.55, 0.95, 0.35]) {
    const den = 2 * Math.cos(th) ** 2 * (D * Math.tan(th) - h); if (den <= 0) continue; const v = Math.sqrt((9.8 * D * D) / den); if (v > 18) continue;
    const vel = new THREE.Vector3(dx * Math.cos(th) * v, Math.sin(th) * v, dz * Math.cos(th) * v), pr = tw.predict('frag', from, vel, 3.2); if (Math.hypot(pr.end.x - tx, pr.end.z - tz) > 4.5) continue;
    b.yaw = Math.atan2(dx, dz); b.recoilK = -2.5; tw.spawn('t_frag', from, vel, b, fuse); const p = tw.live?.[tw.live.length - 1];
    if (p?.mesh) { p.d = { ...ITEMS.t_frag, ...STICK }; p.mesh.traverse((o) => { if (o.isMesh) o.visible = false; }); const s = bundle(3); s.visible = true; p.mesh.add(s); }
    g.audio.sfx('grenade_throw', { pos: from.clone(), volume: 0.8 }); return true;
  }
  return false;
}

// ---------------------------------------------------------------- how he fights
/** Walkable point r0…r1 metres from `from`, roughly in direction `a` (radians). */
function spot(b, from, a, r0, r1) { const nav = b.mgr.nav; for (let i = 0; i < 9; i++) { const q = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35, r = rand(r0, r1), k = nav.nearestWalkable(from.x + Math.sin(q) * r, from.z + Math.cos(q) * r, 3); if (k < 0) continue; const p = nav.center(k); if (hdist(p, from) > r0 * 0.6) return p; } return null; }

function aiBlaster(c, b, dt, tgt) {
  const S = c.squad, g = b.game;
  if (!c.laid) {      // the yard was mined long ago
    c.laid = true; const n = S.tier === 'gokuhi' ? 9 : S.tier === 'kimitsu' ? 7 : 6, a0 = rand(0, 6.28), done = [];
    for (let i = 0; i < n * 2 && done.length < n; i++) { const p = spot(b, b.home || b.pos, a0 + i * 2.4, 8 + (i % 3) * 3.5, 12 + (i % 3) * 4.5); if (!p || done.some((q) => hdist(p, q) < 5.5) || hdist(p, b.pos) < 5 || (g.player && hdist(p, g.player.pos) < 12)) continue; if (layCharge(g, p.x + rand(-0.25, 0.25), p.z + rand(-0.25, 0.25), b.pos.y, b, { arm: 2 })) done.push(p); }
  }
  c.stickCd = (c.stickCd ?? rand(5, 8)) - dt; c.layCd = (c.layCd ?? 4) - dt; c.moveCd = (c.moveCd ?? rand(6, 9)) - dt; c.sticks = c.sticks ?? 8;
  // ---- 総発破
  if (!c.all && b.health.total < b.health.max * 0.45) {
    c.all = true; c.allT = 4; c.run = null; g.audio.sfx('bl_whistle', { pos: new THREE.Vector3(b.pos.x, b.pos.y + 1.7, b.pos.z), volume: 1 }); S.bark('fire', true);
    if (b.target === g.player || hdist(b.pos, g.player.pos) < 60) g.hud.toast?.('笛が三度鳴った — 総発破だ。仕掛けから離れろ', 'warn');
    for (const P of Object.values(b.health.parts)) P.hp = Math.min(P.max, P.hp + P.max * 0.18); b.health.bleeding = false; const p = spot(b, b.pos, Math.atan2(b.pos.x - g.player.pos.x, b.pos.z - g.player.pos.z), 9, 15); if (p) c.run = { x: p.x, z: p.z, t: 4 };
  }
  if (c.allT > 0) { c.allT -= dt; if (c.allT <= 0) { let k = 0; const L = POOL.filter((q) => q.live).sort((p, q) => p.pos.distanceTo(g.player.pos) - q.pos.distanceTo(g.player.pos)); for (const q of L) { q.boom = 0.05 + k * 0.28; q.who = b; k++; } c.moveCd = 0; } }
  if (c.run) {        // falling back: no shooting over the shoulder
    c.run.t -= dt; b.reactT = Math.max(b.reactT, 0.15); if (steer(b, c.st, c.run.x, c.run.z, 5.0, dt) || c.run.t <= 0) c.run = null; return null;
  }
  if (!COMBAT.has(b.state) || !b.lastSeen) return undefined;
  const T = b.target && b.target.alive !== false ? b.target : null, since = g.time - b.lastSeenT, d = hdist(b.lastSeen, b.pos), away = Math.atan2(b.pos.x - b.lastSeen.x, b.pos.z - b.lastSeen.z);
  // ---- too close: a short fuse at his own feet, and gone
  if (d < 9.5 && since < 1.5 && c.layCd <= 0) {
    layCharge(g, b.pos.x, b.pos.z, b.pos.y, b, { fuse: 2.3, arm: 9 }); c.layCd = rand(8, 11); S.bark('drop', true); const p = spot(b, b.pos, away, 10, 17) || spot(b, b.pos, away + 1.6, 9, 14); if (p) c.run = { x: p.x, z: p.z, t: 4.6 }; c.moveCd = rand(7, 10); return null;
  }
  // ---- somebody hides: two sticks, one after the other
  if (c.second && (c.second.t -= dt) <= 0) { throwStick(g, b, c.second, 2.5); c.second = null; }
  if (!b.visible && since > 1.1 && since < 12 && c.stickCd <= 0 && c.sticks > 0 && d > 6.5 && d < 32) {
    if (throwStick(g, b, b.lastSeen, 2.7)) { c.sticks--; c.stickCd = rand(11, 16); S.bark('stick', true); c.second = { x: b.lastSeen.x + rand(-2.5, 2.5), y: b.lastSeen.y, z: b.lastSeen.z + rand(-2.5, 2.5), t: 0.9 }; S.suppressT = Math.max(S.suppressT, 2.5); return null; } c.stickCd = 2.5;
  }
  // ---- never twice from the same place: leave a charge, take the next position on an arc round the target
  if (c.moveCd <= 0 && d > 8) {
    const side = Math.random() < 0.5 ? 1 : -1, p = spot(b, b.lastSeen, away + side * rand(0.6, 1.2), Math.max(11, d * 0.75), Math.max(15, Math.min(26, d * 1.05)));
    if (c.layCd <= 0 && POOL.filter((q) => q.live && q.owner === b).length < 12) { layCharge(g, b.pos.x + rand(-0.4, 0.4), b.pos.z + rand(-0.4, 0.4), b.pos.y, b, { arm: 1.8 }); c.layCd = rand(6, 9); if (Math.random() < 0.6) S.bark('lay'); }
    if (p) c.step = { x: p.x, z: p.z, t: 5 }; c.moveCd = rand(8, 13); if (Math.random() < 0.5) S.orderFlank(b.lastSeen, 1);
  }
  if (c.step) { c.step.t -= dt; if (b.state === 'cover') b.setState('combat'); if (steer(b, c.st, c.step.x, c.step.z, 3.9, dt) || c.step.t <= 0) c.step = null; return b.visible && tgt && T ? tgt : b.lastSeen; }
  return undefined;
}
AI.blaster = aiBlaster;

// ---------------------------------------------------------------- look
/** 山鳴: miner's helmet with a lamp, goggles, grey beard, orange vest, a bandolier of sticks, the blasting machine on his hip. */
function lookBlaster(b, isBoss, { m, add }) {
  const { torso, head, arms, legs } = b.m, vest = m(isBoss ? 0xb8501c : 0x9a4a1e, 0.85), tape = m(0xd8dcc8, 0.35, 0.3, 0x2a2c22), black = m(0x131517, 0.5, 0.3), stick = m(0x8a2f22, 0.8), wire = m(0xc9a227, 0.6);
  for (const z of [0.152, -0.162]) { add(torso, 'box', vest, 0.44, 0.44, 0.05, 0, 0.33, z); add(torso, 'box', tape, 0.45, 0.035, 0.055, 0, 0.22, z); for (const s of [1, -1]) add(torso, 'box', tape, 0.035, 0.4, 0.055, 0.12 * s, 0.35, z); }
  if (isBoss) {
    b.m.root.scale.setScalar(1.1); const yellow = m(0xc99a1e, 0.45, 0.15), wood = m(0x6a4526, 0.7), brass = m(0xb08a3a, 0.35, 0.75);
    add(head, 'sph', yellow, 0.33, 0.25, 0.35, 0, 0.12, -0.01); add(head, 'cyl', yellow, 0.37, 0.02, 0.4, 0, 0.09, 0.02); add(head, 'box', yellow, 0.04, 0.03, 0.34, 0, 0.245, -0.01);                       // hard hat, brim, ridge
    add(head, 'cyl', black, 0.09, 0.05, 0.09, 0, 0.175, 0.17, Math.PI / 2); add(head, 'cyl', m(0xfff2cc, 0.2, 0, 0xffe2a0), 0.07, 0.012, 0.07, 0, 0.175, 0.2, Math.PI / 2);                                             // cap lamp
    for (const s of [1, -1]) add(head, 'cyl', black, 0.085, 0.04, 0.085, 0.05 * s, 0.035, 0.125, Math.PI / 2); add(head, 'box', black, 0.25, 0.03, 0.2, 0, 0.035, 0.02);                                                                                     // round goggles
    const beard = m(0x77736a, 1); add(head, 'box', beard, 0.2, 0.13, 0.09, 0, -0.11, 0.09); add(head, 'box', beard, 0.14, 0.08, 0.07, 0, -0.2, 0.09); add(head, 'box', beard, 0.245, 0.09, 0.15, 0, -0.05, 0.03);                                             // full beard
    for (let i = 0; i < 9; i++) { const f = i / 8 - 0.5; add(torso, 'cyl', stick, 0.036, 0.17, 0.036, f * 0.42, 0.35 - f * 0.42, 0.205, 0, 0, 0.78); } add(torso, 'box', black, 0.62, 0.035, 0.02, 0, 0.35, 0.19, 0, 0, -0.78);                                   // bandolier
    add(torso, 'box', wood, 0.2, 0.24, 0.15, -0.28, -0.02, -0.03); add(torso, 'box', brass, 0.205, 0.03, 0.155, -0.28, 0.09, -0.03); add(torso, 'cyl', brass, 0.02, 0.2, 0.02, -0.28, 0.2, -0.03); add(torso, 'cyl', wood, 0.028, 0.16, 0.028, -0.28, 0.3, -0.03, 0, 0, Math.PI / 2);   // blasting machine with its T-handle
    for (let i = 0; i < 3; i++) add(torso, 'cyl', wire, 0.24 - i * 0.02, 0.03, 0.24 - i * 0.02, 0.27, -0.02 + i * 0.032, -0.05, 0, 0, Math.PI / 2 - 0.15); for (const l of legs) add(l.thigh, 'box', m(0x2a2b26, 0.95), 0.16, 0.12, 0.06, 0, -0.3, 0.08);       // coil of shot-firing cable, knee pads
  } else {
    const cap = m(0xd0d3cc, 0.5, 0.1); add(head, 'sph', cap, 0.31, 0.23, 0.33, 0, 0.12, -0.01); add(head, 'cyl', cap, 0.34, 0.016, 0.37, 0, 0.09, 0.02); add(head, 'box', m(0x9aa09a, 0.9), 0.17, 0.1, 0.07, 0, -0.07, 0.11);                          // helmet, dust mask
    add(torso, 'box', m(0x4a4a34, 0.95), 0.16, 0.2, 0.12, 0.26, 0.02, -0.04); for (let i = 0; i < 3; i++) add(torso, 'cyl', stick, 0.03, 0.14, 0.03, 0.22 + i * 0.035, 0.14, -0.04);                                                                      // powder satchel
  }
  add(arms, 'cyl', m(0xc9a227, 0.6, 0.1, 0x1c1402), 0.125, 0.05, 0.125, -0.22, -0.02, 0.06, 1.25);     // yellow armband (the powder crew's mark)
}
LOOKS.blaster = lookBlaster;

// ---------------------------------------------------------------- the squad
BOSSES.ymn = {
  id: 'ymn', map: 'dam', kind: 'b_yamanari', escortKind: 'e_yamanari', escorts: [2, 3], chance: 0.3, ai: 'blaster', look: 'blaster', voice: 0.66,
  title: '灰沢ダムの発破師', en: 'DAM SITE SHOT-FIRER', area: '資材置き場', music: 0.9, leash: 34,
  spots: [{ x: -42, z: -58 }, { x: -36, z: -30 }, { x: -46, z: -40 }],
  lines: {
    engage: ['誰の現場に入ったと思っとる。', '発破場に見学者はいらん。……伏せてろ。', '足元を見て歩けよ。……もう遅いか。'],
    lay: ['ここにも一つ、置いとくか。', '踏むなよ。踏んだら山が鳴るぞ。', '仕掛け良し。'],
    drop: ['点火！　退避、退避！', '近い近い、そこは切羽だ！', '離れろ、三つ数えたら飛ぶぞ。'],
    stick: ['隠れても無駄だ、岩ごと割ってやる！', '発破ァ！', 'そら、もう一本。'],
    fire: ['総発破だ！　全員、退避ィ！', '笛が聞こえたか。……山が鳴るぞ！'],
    hurt: ['岩盤に比べりゃ、柔いもんだ。', '落石に当たった方が痛いわ。'],
    loss: ['火薬番がやられた。……安全第一と言っただろうが。', '一人減ったぞ、持ち場を詰めろ！'],
  },
};
LOOT.ymn = ({ put }) => {
  // his Saiga and plate carrier are on the corpse → the blasting machine, slugs, explosives, wages of thirty years
  put('l_yamanari'); put('a_12sabot', { count: Math.round(rand(16, 26)) }); put('a_12fl', { count: Math.round(rand(10, 18)) }); put('t_frag'); if (Math.random() < 0.6) put('t_frag');
  put('cash', { count: Math.round(rand(45000, 95000)) }); put('m_surg'); put(pick(['l_whiskey', 'l_watch', 'l_docs'])); if (Math.random() < 0.3) put('kc_dm_ops'); if (Math.random() < 0.12) put('kc_dm_gauge');   // 操作室カード〈黄〉 / 計測室カード〈赤〉
};
