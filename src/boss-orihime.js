// ============================================================
// GREYZONE — 整備主任「織女」 (宇宙基地・格納庫): the last engineer of the base, who mends everything with three small work drones, herself included.
// Fighting style: her drones do the work.
//  • 繕い (white lamp) — one drone comes to her when she is hurt and closes her suit again. It hangs still for that: shoot it first.
//  • 縫い針 (amber lamp) — the others float to a place from where they see somebody. A thin line follows him, then stops;
//    a moment later the welding beam burns along that line. A step out of the line, or a wall between, and it misses.
//  • A drone falls after a few hits. She sends the spare ones once, when she is badly hurt; after that she has none.
//  She herself shoots carefully and stays behind her people.
// Debug: game.bosses.spawnSquad('ori') on 宇宙基地.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { ITEMS } from './items.js';
import { rand, pick, clamp, damp } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, ail, wearDown, mend, hdist, aimLine, mark, unmark } from './boss-kit.js';

Object.assign(KINDS, {
  b_orihime: {
    name: '整備主任「織女」', faction: 'scav', hp: 2.2, aim: 0.025, react: [0.2, 0.38], view: 70, color: 0xc9c5ba, pants: 0xb9b5aa, head: 0x2a2620,
    weapons: [['w_kr556', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_556ap',
    hat: 'helmet', burst: [3, 6], courage: 0.85, boss: true,
  },
  e_orihime: {
    name: '織女の整備班', faction: 'scav', hp: 1.25, aim: 0.03, react: [0.25, 0.48], view: 58, color: 0xb0682c, pants: 0x9a5a28, head: 0x2a2620,
    weapons: [['w_vk5', 2], ['w_kr556', 2], ['w_g36c', 2], ['w_vector', 1]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_ball', 1]],
    hat: 'helmet', burst: [3, 6], courage: 0.9,
  },
});
BOSS_KINDS.b_orihime = '織女';

registerSfx('or_chirp', { prio: 3, reverb: 0.1, gain: 0.4, vary: 0.05, ref: 7, fn(v, t, p) { v.tone(t, { type: 'sine', f: 980 * p, f2: 1320 * p, a: 0.01, d: 0.10, g: 0.16 }); v.tone(t + 0.13, { type: 'sine', f: 1320 * p, a: 0.01, d: 0.12, g: 0.13 }); } });
registerSfx('or_charge', { prio: 4, reverb: 0.1, gain: 0.5, vary: 0.02, ref: 9, fn(v, t, p) { v.tone(t, { type: 'triangle', f: 240 * p, f2: 760 * p, a: 0.5, hold: 0.7, d: 0.25, g: 0.11 }); v.nb(t + 0.4, { type: 'bandpass', f: 1800, f2: 3400, sweep: 1, q: 4, a: 0.4, hold: 0.4, d: 0.2, g: 0.06 }); } });
registerSfx('or_beam', { prio: 5, reverb: 0.15, gain: 0.55, vary: 0.04, ref: 11, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 2500 * p, f2: 1500, sweep: 0.5, q: 1.4, a: 0.01, hold: 0.28, d: 0.25, g: 0.26 }); v.tone(t, { type: 'sawtooth', f: 118 * p, f2: 96, a: 0.01, hold: 0.28, d: 0.2, g: 0.07 }); } });
registerSfx('or_mend', { prio: 3, reverb: 0.1, gain: 0.4, vary: 0.06, ref: 7, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 3000 * p, q: 2, a: 0.06, hold: 0.35, d: 0.25, g: 0.10 }); v.tone(t, { type: 'sine', f: 520 * p, a: 0.08, hold: 0.3, d: 0.3, g: 0.06 }); } });
registerSfx('or_down', { prio: 4, reverb: 0.15, gain: 0.6, vary: 0.04, ref: 9, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 1600, f2: 300, sweep: 0.3, a: 0.002, d: 0.35, g: 0.3 }); v.tone(t + 0.03, { type: 'triangle', f: 620 * p, f2: 130, a: 0.01, d: 0.5, g: 0.12 }); } });

// ---------------------------------------------------------------- the drones
const HP = 95, FOLLOW = 1.35, HOLD = 0.4, BURN = 0.32; let FLY = [], told = false, toldM = false; const AMBER = 0xffa030, WHITE = 0xbfe6ff;
const HULL = 0xc4c0b4, ORG = 0xb5561c, BLK = 0x232527, STL = 0x7d8386;
function body() {
  const L = [piece(S3.box(0.30, 0.19, 0.38, 0.045), HULL, 's'), piece(S3.box(0.306, 0.045, 0.386, 0.016), ORG, 's', 0, -0.035, 0), piece(S3.box(0.20, 0.06, 0.24, 0.02), BLK, 's', 0, 0.105, -0.03), piece(S3.cyl(0.075, 0.085, 0.08, 20).rotateX(Math.PI / 2), BLK, 's', 0, 0.015, 0.205), piece(S3.tor(0.075, 0.010), STL, 'm', 0, 0.015, 0.245), piece(S3.cyl(0.005, 0.005, 0.20, 6), STL, 'm', -0.11, 0.19, -0.13), piece(S3.sph(0.013), ORG, 's', -0.11, 0.29, -0.13)];
  for (const x of [1, -1]) for (const z of [1, -1]) L.push(piece(S3.tube([[0.12 * x, 0.02, 0.12 * z], [0.21 * x, 0.045, 0.17 * z], [0.27 * x, 0.02, 0.20 * z]], 0.016, 10), STL, 'm'), piece(S3.lathe([[0.062, -0.045], [0.085, -0.03], [0.088, 0.035], [0.074, 0.045], [0.066, 0.03], [0.062, -0.045]], 22), BLK, 's', 0.32 * x, 0.02, 0.23 * z), piece(S3.cyl(0.063, 0.063, 0.01, 18), 0x4a4f52, 'm', 0.32 * x, -0.01, 0.23 * z), piece(S3.tor(0.082, 0.006).rotateX(Math.PI / 2), ORG, 's', 0.32 * x, 0.043, 0.23 * z));
  L.push(piece(S3.cyl(0.03, 0.03, 0.05, 12), STL, 'm', 0, -0.115, 0.06), piece(S3.tube([[0, -0.13, 0.06], [0, -0.20, 0.12], [0, -0.17, 0.24]], 0.014, 14), STL, 'm'), piece(S3.cyl(0.010, 0.020, 0.13, 12).rotateX(Math.PI / 2), 0xa9824a, 'm', 0, -0.165, 0.30), piece(S3.tube([[0.09, -0.08, -0.08], [0.11, -0.20, 0.04], [0.02, -0.19, 0.22]], 0.007, 16), ORG, 's')); return build(L);
}
function launch(g, b, i) {
  const m = body(), eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), new THREE.MeshBasicMaterial({ color: WHITE })), glow = halo(WHITE, 0.5, 0.55); eye.position.set(0, 0.015, 0.215); glow.position.set(0, 0.015, 0.27); m.add(eye, glow); m.scale.setScalar(1.2); g.scene.add(m); const p = b.chestPos(new THREE.Vector3()); p.y += 0.9; m.position.copy(p);
  const D = { b, i, m, eye, glow, p, v: new THREE.Vector3(rand(-1, 1), 1.2, rand(-1, 1)), hp: HP, ph: rand(0, 6.28), yaw: b.yaw, role: i === 0 ? 'mend' : 'weld', st: 'idle', t: rand(0, 1), cd: i === 0 ? 5 : 3.5 + i * 1.6, line: null, goal: null, gT: 0, tag: null, flash: 0 }; D.tag = mark({ x: p.x, y: p.y, z: p.z, r: 0.38, hit: (ammo, by) => shotAt(g, D, ammo, by) }); FLY.push(D); g.audio.sfx('or_chirp', { pos: p, volume: 0.8 }); return D;
}
const sparks = (g, p, n, k = 1) => { const E = g.effects.norm; for (let i = 0; i < n; i++) E?.spawn(p.x, p.y, p.z, rand(-2.4, 2.4) * k, rand(-0.6, 2.8) * k, rand(-2.4, 2.4) * k, 1, 0.72, 0.32, 0.9, rand(0.2, 0.5), 0.022, 0.008, 5, 0.6); };
function shotAt(g, D, ammo, by) { D.hp -= ITEMS[ammo]?.dmg ?? 40; D.flash = 0.15; sparks(g, D.p, 7); g.audio.sfx('impact_armor', { pos: D.p.clone(), volume: 0.6 }); if (by === g.player) g.hud.hitMarker?.(true, null); if (D.hp <= 0) kill(g, D); }
function idle(D) { D.line?.free(); D.line = null; if (D.beam) { D.beam.parent?.remove(D.beam); D.beam.geometry.dispose(); D.beam.material.dispose(); D.beam = null; } D.st = 'idle'; D.goal = null; }
function kill(g, D, quiet) { if (D.dead) return; idle(D); D.dead = 1; unmark(D.tag); D.v.y += 0.6; D.t = 0; D.eye.material.color.set(0x181818); D.glow.visible = false; if (quiet) return; g.audio.sfx('or_down', { pos: D.p.clone(), volume: 1 }); sparks(g, D.p, 26, 1.4); D.b.ctl?.squad?.bark('drone', true); }
function remove(D) { idle(D); unmark(D.tag); D.eye.geometry.dispose(); D.eye.material.dispose(); D.glow.material.dispose(); free(D.m); const i = FLY.indexOf(D); if (i >= 0) FLY.splice(i, 1); }
const colour = (D, c, k) => { D.eye.material.color.set(c); D.glow.material.color.set(c); D.glow.material.opacity = k; };
/** Free sight from a point to somebody (chest). */
const sees = (g, p, T) => g.phys.los(p.x, p.y, p.z, T.pos.x, T.pos.y + 1.15, T.pos.z);
/** A place in the air from where a drone sees its target: 6 … 10 m away, above head height, under the ceiling. */
function perch(g, D, T) { for (let i = 0; i < 14; i++) { const a = rand(0, 6.28), r = rand(6, 10.5), x = T.pos.x + Math.sin(a) * r, z = T.pos.z + Math.cos(a) * r, y = T.pos.y + rand(2.0, 2.9); if (FLY.some((o) => o !== D && o.goal && Math.hypot(o.goal.x - x, o.goal.z - z) < 3)) continue; const h = g.phys.raycast(x, T.pos.y + 0.9, z, 0, 1, 0, y - T.pos.y); if (h || !g.phys.los(D.p.x, D.p.y, D.p.z, x, y, z) || !g.phys.los(x, y, z, T.pos.x, T.pos.y + 1.15, T.pos.z)) continue; return new THREE.Vector3(x, y, z); } return null; }
function beamMesh(g, a, dir, l) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.66, 0.30), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.copy(a); m.lookAt(a.x + dir.x, a.y + dir.y, a.z + dir.z); m.scale.set(0.028, 0.028, l); m.frustumCulled = false; g.scene.add(m); return m; }
const _n = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3();
const nozzle = (D) => _n.set(0, -0.198, 0.444).applyQuaternion(D.m.quaternion).add(D.p);
function stepDrone(g, D, dt) {
  const b = D.b, P = g.player, c = b.ctl;
  if (D.dead) { D.dead += dt; const G = g.world?.gravityAt?.(D.p) ?? 9.8, y = g.phys.groundAt(D.p.x, D.p.z, 0.05, D.p.y + 0.1) + 0.12; if (D.p.y > y) { D.v.y -= G * dt; D.p.addScaledVector(D.v, dt); D.m.rotation.x += dt * 2.6; D.m.rotation.z += dt * 1.7; if (D.p.y <= y) { D.p.y = y; g.audio.sfx('impact_armor', { pos: D.p.clone(), volume: 0.4 }); sparks(g, D.p, 6); } } D.m.position.copy(D.p); if (D.dead < 3 && Math.random() < dt * 5) sparks(g, D.p, 2, 0.6); if (D.dead > 14) remove(D); return; }
  D.t += dt; D.cd -= dt; D.flash = Math.max(0, D.flash - dt); const T = b.target && b.target.alive !== false && !b.target.dead ? b.target : null, war = b.alive && COMBAT.has(b.state) && T; let home = true, look = null;
  // ---- mending her
  if (D.role === 'mend') {
    const hurt = b.health.total < b.health.max * 0.86; colour(D, WHITE, 0.45 + 0.15 * Math.sin(D.t * 3)); if (D.st === 'idle' && hurt && D.cd <= 0 && c.mended < 0.5) { D.st = 'go'; D.s = 0; g.audio.sfx('or_chirp', { pos: D.p.clone(), volume: 0.8 }); if (!toldM && P && hdist(P.pos, D.p) < 45) { toldM = true; g.hud.toast?.('白い灯のドローンが「織女」を修理する — 先に撃ち落とせ', 'warn'); } b.ctl.squad.bark('mend'); }
    if (D.st === 'go') { home = false; const a = b.yaw + 2.6; D.goal = _t.set(b.pos.x + Math.sin(a) * 0.75, b.pos.y + 1.75, b.pos.z + Math.cos(a) * 0.75).clone(); look = b.pos; if (D.p.distanceTo(D.goal) < 0.7) { D.s += dt; mend(b, 0.045 * dt); c.mended += 0.045 * dt; colour(D, 0xe8f6ff, 0.9); if (Math.random() < dt * 26) { const n = nozzle(D); sparks(g, n, 2, 0.45); } if (Math.floor(D.s / 0.8) !== Math.floor((D.s - dt) / 0.8)) g.audio.sfx('or_mend', { pos: D.p.clone(), volume: 0.9 }); if (D.s > 4) { idle(D); D.cd = rand(8, 11); } } else if ((D.gT += dt) > 6) { idle(D); D.gT = 0; D.cd = 4; } }
  } else {
    // ---- the welding beam
    if (D.st === 'idle') { colour(D, AMBER, 0.45); if (war && D.cd <= 0 && g.time - b.lastSeenT < 6 && hdist(T.pos, b.pos) < 44 && Math.abs(T.pos.y - b.pos.y) < 6) { const q = perch(g, D, T); if (q) { D.st = 'fly'; D.goal = q; D.gT = 0; } else D.cd = 0.7; } }
    else if (!war) { idle(D); D.cd = 3; }
    else if (D.st === 'fly') { home = false; look = T.pos; D.gT += dt; if (D.p.distanceTo(D.goal) < 0.8) { if (sees(g, D.p, T) && !FLY.some((o) => o !== D && !o.dead && o.st === 'aim')) { D.st = 'aim'; D.s = 0; D.to = new THREE.Vector3(T.pos.x, T.pos.y + 1.05, T.pos.z); D.line = aimLine(g, 0xffb060); g.audio.sfx('or_charge', { pos: D.p.clone(), volume: 1 }); if (!told && T === P) { told = true; g.hud.toast?.('溶接ドローンだ — 線が止まったら横へ外れろ。撃てば落ちる', 'warn'); } } else if (D.gT > 5) { idle(D); D.cd = 1.5; } } else if (D.gT > 7) { idle(D); D.cd = 2; } }
    else if (D.st === 'aim') { home = false; look = D.to; D.s += dt; const low = T === P ? 0.72 + 0.4 * (1 - (P.hitStance ?? P.crouchK ?? 0)) : 1.1; if (D.s < FOLLOW) D.to.lerp(_t.set(T.pos.x, T.pos.y + low, T.pos.z), Math.min(1, dt * 7)); const n = nozzle(D), d = _d.copy(D.to).sub(n).normalize(), still = D.s >= FOLLOW; D.len = D.line.set(n, d, 24, still); colour(D, still ? 0xffe0b0 : AMBER, 0.6 + 0.35 * Math.sin(D.s * (still ? 40 : 14)));
      if (D.s >= FOLLOW + HOLD) { D.line.free(); D.line = null; D.st = 'burn'; D.s = 0; D.from = n.clone(); D.dir = d.clone(); D.hit = false; D.beam = beamMesh(g, n, D.dir, D.len); g.audio.sfx('or_beam', { pos: D.p.clone(), volume: 1 }); } }
    else if (D.st === 'burn') { home = false; look = D.to; D.s += dt; D.beam.material.opacity = 0.95 * clamp((BURN - D.s) / 0.12, 0, 1); D.beam.scale.x = D.beam.scale.y = 0.024 + 0.010 * Math.sin(D.s * 90); const e = _t.copy(D.from).addScaledVector(D.dir, D.len - 0.03); if (Math.random() < dt * 60) sparks(g, e, 3, 0.8); if (!D.hit && P && !P.dead && b.hostileTo(P)) { const st = P.hitStance ?? P.crouchK ?? 0; for (const y of [0.35, 0.8, 1.15, 1.5]) { const q = new THREE.Vector3(P.pos.x, P.pos.y + y * (1 - 0.35 * st), P.pos.z), s = clamp(q.clone().sub(D.from).dot(D.dir), 0, D.len + 0.2); if (q.distanceTo(D.from.clone().addScaledVector(D.dir, s)) < 0.33) { D.hit = true; wearDown(P, 'thorax', 11); wearDown(P, 'stomach', 11); ail('火傷', 1.5); g.camShake?.(0.22); break; } } } if (D.s >= BURN) { idle(D); D.cd = c.angry ? rand(4, 6) : rand(6, 9); } }
  }
  // ---- flight: soft, always a little in motion
  if (home || !D.goal) { const a = D.ph + D.t * 0.35 + D.i * 2.09, k = 1.5 + 0.2 * D.i; D.home = _t.set(b.pos.x + Math.sin(a) * k, b.pos.y + 2.25 + 0.22 * D.i, b.pos.z + Math.cos(a) * k); look = war ? T.pos : null; } const G = home || !D.goal ? D.home : D.goal; _d.copy(G).sub(D.p); const l = _d.length(), v = Math.min(l * 2.4, D.st === 'go' ? 5.5 : 6.8); if (l > 0.001) _d.multiplyScalar(v / l); _d.y += 0.14 * Math.sin(D.t * 2.1 + D.ph); D.v.lerp(_d, 1 - Math.exp(-3.4 * dt)); D.p.addScaledVector(D.v, dt); if (home && l > 24) D.p.copy(G); const fy = g.phys.groundAt(D.p.x, D.p.z, 0.1, D.p.y + 0.2) + 0.7; if (D.p.y < fy) D.p.y = fy;
  if (look) { const a = Math.atan2(look.x - D.p.x, look.z - D.p.z), q = Math.atan2(Math.sin(a - D.yaw), Math.cos(a - D.yaw)); D.yaw += q * (1 - Math.exp(-9 * dt)); } const fx = D.v.x * Math.sin(D.yaw) + D.v.z * Math.cos(D.yaw), sx = D.v.x * Math.cos(D.yaw) - D.v.z * Math.sin(D.yaw), aimP = D.to && (D.st === 'aim' || D.st === 'burn') ? Math.atan2(D.p.y - D.to.y, Math.hypot(D.to.x - D.p.x, D.to.z - D.p.z)) : 0; D.pit = damp(D.pit ?? 0, aimP + fx * 0.05, 7, dt); D.rol = damp(D.rol ?? 0, -sx * 0.06, 6, dt);
  D.m.position.copy(D.p); D.m.rotation.set(D.pit, D.yaw, D.rol, 'YXZ'); D.eye.scale.setScalar(D.flash > 0 ? 1.6 : 1); D.tag.x = D.p.x; D.tag.y = D.p.y; D.tag.z = D.p.z;
}
export const drones = () => FLY;

// ---------------------------------------------------------------- how she fights
AI.weaver = function aiWeaver(c, b) {
  const S = c.squad, g = b.game; if (!c.fleet) { c.fleet = true; c.mended = 0; for (let i = 0; i < 3; i++) launch(g, b, i); }
  if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; S.bark('angry', true); const have = new Set(FLY.filter((D) => D.b === b && !D.dead).map((D) => D.i)); let n = 0; for (const i of [1, 0, 2]) if (!have.has(i) && n < 2) { launch(g, b, i); n++; } for (const D of FLY) if (D.b === b) D.cd = Math.min(D.cd, 1.5 + D.i); }
  return undefined;
};

// ---------------------------------------------------------------- what she wears over the suit: the drone rack, tool arms, a reel of wire
function pack() {
  const L = [], y = 1.34, z = -0.36; L.push(piece(S3.box(0.44, 0.09, 0.10, 0.02), ORG, 's', 0, y + 0.30, z), piece(S3.box(0.10, 0.10, 0.16, 0.02), BLK, 's', 0, y + 0.30, z + 0.05)); for (const s of [1, -1]) {
    L.push(piece(S3.tube([[0.20 * s, y + 0.30, z], [0.42 * s, y + 0.46, z - 0.04], [0.52 * s, y + 0.70, z + 0.06]], 0.036, 22), HULL, 's'), piece(S3.sph(0.058), ORG, 's', 0.42 * s, y + 0.46, z - 0.04), piece(S3.tube([[0.52 * s, y + 0.70, z + 0.06], [0.50 * s, y + 0.80, z + 0.22], [0.40 * s, y + 0.78, z + 0.36]], 0.028, 18), HULL, 's'), piece(S3.sph(0.050), ORG, 's', 0.52 * s, y + 0.70, z + 0.06)); for (const q of [0.03, -0.03]) L.push(piece(S3.box(0.022, 0.06, 0.13, 0.006), BLK, 's', 0.40 * s + q, y + 0.775, z + 0.41, 0, 0, 0)); }
  L.push(piece(S3.cyl(0.13, 0.13, 0.012, 26).rotateZ(Math.PI / 2), STL, 'm', 0.052, y - 0.12, z - 0.09), piece(S3.cyl(0.13, 0.13, 0.012, 26).rotateZ(Math.PI / 2), STL, 'm', -0.052, y - 0.12, z - 0.09), piece(S3.cyl(0.095, 0.095, 0.10, 26).rotateZ(Math.PI / 2), 0xa9824a, 'm', 0, y - 0.12, z - 0.09)); return L;
}

kitAdd({
  update(g, dt, dir) { for (const S of dir.squads) if (S.def.id === 'ori') { const b = S.boss; if (!b._gear && b.v?.rig) { b._gear = true; wearProp(b, B.spine2, pack(), { pack: { x: 0.24, y0: 1.00, y1: 1.70, z: -0.50 } }); } } for (const D of [...FLY]) stepDrone(g, D, dt); },
  reset() { for (const D of [...FLY]) remove(D); told = toldM = false; },
});

// ---------------------------------------------------------------- the squad
BOSSES.ori = {
  id: 'ori', map: 'space', kind: 'b_orihime', escortKind: 'e_orihime', escorts: [2, 2], chance: 0.32, ai: 'weaver', look: 'weaver', voice: 1.18,
  title: '宇宙基地の整備主任', en: 'THE LAST ENGINEER', area: '格納庫', music: 0.84, leash: 40,
  spots: [{ x: 43, z: -52 }, { x: 30, z: -74 }],
  onDeath(c, b) { for (const D of FLY) if (D.b === b) kill(b.game, D, true); },
  lines: {
    engage: ['作業区画に部外者。……追い出して。', 'その靴、せっかく磨いた床が台無しね。', '壊れた物は直す。壊す人は、直らないようにする。'],
    mend: ['縫い目が開いた。塞いで。', '一番機、こっち。修理をお願い。', '大丈夫、まだ直せる。'],
    drone: ['あの子を落としたの。……許さない。', '一機失った。部品は後で拾うわ。'],
    angry: ['予備機、全部出して。', 'この基地は、私が最後まで直すの。'],
    hurt: ['気密漏れ。……小さい、まだ動ける。', '縫えば済む傷よ。'],
    loss: ['整備班、一人応答なし。', '……工具箱が、また一つ空いた。'],
  },
};
LOOT.ori = ({ put }) => {
  put('l_orihime'); put('a_556ap', { count: Math.round(rand(50, 80)) }); put('cash', { count: Math.round(rand(50000, 100000)) }); put('m_surg'); put(pick(['l_moonice', 'l_visor', 'l_moonrock'])); if (Math.random() < 0.3) put('kc_sp_vault'); if (Math.random() < 0.08) put('kc_sp_cmd');
};
