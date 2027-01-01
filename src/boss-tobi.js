// ============================================================
// GREYZONE — 回収班長「鳶」 (天ノ岬射場・揚陸岸壁): he fetched what the rockets let fall into the sea. Nothing that fell ever got away from him.
// Fighting style: distance belongs to him.
//  • 鉤縄 — a red line, then a grapnel on a steel rope. Whoever is caught is hauled in to where his shotgun waits. Something solid in
//    between, two rounds into the rope, or a good hit on him while he hauls: it lets go.
//  • 落下傘 — a recovery capsule comes down under a striped canopy, slowly, over the place where somebody hides. The circle shows where.
//    A canopy full of holes drops it at once, there and then: over the heads of his own men if one waits for it.
//  • 鳶口 — whoever hangs on the rope and comes close enough gets the hook of the pole.
//  • Badly hurt he calls two capsules, and the grapnel comes sooner.
// Debug: game.bosses.spawnSquad('tob') on 天ノ岬射場.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp, damp } from './utils.js';
import { PUFF, WISPY, RAGGED } from './fx/puffs.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, slow, ail, wearDown, hdist, mark, unmark, ring, dropRing, aimLine } from './boss-kit.js';

Object.assign(KINDS, {
  b_tobi: {
    name: '回収班長「鳶」', faction: 'scav', hp: 2.55, aim: 0.024, react: [0.22, 0.42], view: 62, color: 0x26364c, pants: 0x20262e, head: 0x8a6044,
    weapons: [['w_usas', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_12slug',
    hat: 'helmet', burst: [2, 4], courage: 1, boss: true,
  },
  e_tobi: {
    name: '鳶の回収員', faction: 'scav', hp: 1.25, aim: 0.030, react: [0.25, 0.5], view: 58, color: 0x2c3c50, pants: 0x262c34, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_vk5', 2], ['w_m1014', 1]], armor: [['ar_plate', 2], ['ar_heavy', 1]], helmet: [['hm_ball', 2], ['hm_heavy', 1]],
    hat: 'helmet', burst: [3, 6], courage: 0.92,
  },
});
BOSS_KINDS.b_tobi = '鳶';
BOSS_BAG.tob = 'bp_tobi';

registerSfx('tb2_aim', { prio: 4, reverb: 0.15, gain: 0.4, vary: 0.03, ref: 10, fn(v, t, p) { for (let i = 0; i < 4; i++) v.nb(t + i * 0.09, { type: 'bandpass', f: (1500 + i * 180) * p, q: 3, a: 0.002, d: 0.04, g: 0.28 }); } });      // the pawl of the winch
registerSfx('tb2_shot', { prio: 5, reverb: 0.25, gain: 0.7, vary: 0.03, ref: 13, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 1100 * p, f2: 300, sweep: 0.15, a: 0.001, d: 0.2, g: 0.6 }); v.nb(t + 0.03, { type: 'bandpass', f: 2600, f2: 1500, sweep: 0.5, q: 1.5, a: 0.02, hold: 0.3, d: 0.2, g: 0.14 }); } });
registerSfx('tb2_bite', { prio: 5, reverb: 0.2, gain: 0.6, vary: 0.04, ref: 9, fn(v, t, p) { v.tone(t, { type: 'triangle', f: 420 * p, f2: 170, a: 0.001, d: 0.16, g: 0.3 }); v.nb(t, { type: 'bandpass', f: 1900, q: 1.2, a: 0.001, d: 0.07, g: 0.4 }); } });
registerSfx('tb2_reel', { prio: 3, reverb: 0.15, gain: 0.4, vary: 0.05, ref: 9, fn(v, t, p) { v.tone(t, { type: 'triangle', f: 108 * p, f2: 150 * p, a: 0.05, hold: 0.2, d: 0.12, g: 0.16 }); v.nb(t, { type: 'bandpass', f: 900, q: 1.4, a: 0.04, hold: 0.2, d: 0.1, g: 0.12 }); } });
registerSfx('tb2_snap', { prio: 5, reverb: 0.3, gain: 0.6, vary: 0.04, ref: 10, fn(v, t, p) { v.nb(t, { type: 'highpass', f: 1600 * p, a: 0.001, d: 0.1, g: 0.4 }); v.tone(t, { type: 'sine', f: 620 * p, f2: 180, a: 0.001, d: 0.28, g: 0.18 }); } });
registerSfx('tb2_open', { prio: 4, reverb: 0.4, gain: 0.6, vary: 0.04, ref: 24, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 700 * p, a: 0.01, d: 0.3, g: 0.5 }); v.nb(t + 0.2, { type: 'bandpass', f: 1300, q: 0.7, a: 0.2, hold: 0.4, d: 0.6, g: 0.08 }); } });
registerSfx('tb2_land', { prio: 6, reverb: 0.35, gain: 0.8, vary: 0.03, ref: 15, fn(v, t, p) { v.tone(t, { type: 'sine', f: 96 * p, f2: 34, a: 0.002, d: 0.5, g: 0.55 }); v.nb(t, { type: 'lowpass', f: 900, f2: 180, sweep: 0.4, a: 0.002, d: 0.5, g: 0.5 }); } });

const OR = 0xc9541c, WH = 0xa7a293, ST = 0x8d9292, DK = 0x24282b;
let HOOKS = [], CAPS = [], told = [false, false], toldP = false;
const V3 = THREE.Vector3, _a = new V3(), _b = new V3(), _d = new V3(), FWD = new V3(0, 0, 1);

// ---------------------------------------------------------------- the grapnel
function grapnel() {
  const L = [piece(S3.cyl(0.018, 0.022, 0.24, 12), ST, 'm', 0, 0, 0, Math.PI / 2), piece(S3.tor(0.030, 0.008), ST, 'm', 0, 0, -0.145, 0, Math.PI / 2), piece(S3.cyl(0.026, 0.026, 0.05, 12), OR, 's', 0, 0, -0.05, Math.PI / 2)]; for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785, x = Math.cos(a), y = Math.sin(a), q = (r, z) => [x * r, y * r, z]; L.push(piece(S3.tube([q(0.012, 0.10), q(0.055, 0.155), q(0.115, 0.125), q(0.140, 0.045), q(0.128, 0.0)], 0.0095, 18), ST, 'm'), piece(new THREE.ConeGeometry(0.014, 0.05, 8).rotateX(-Math.PI / 2), 0xb9bcbc, 'm', x * 0.126, y * 0.126, -0.02)); } return build(L);
}
const ropeMesh = () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshStandardMaterial({ color: 0x6c7070, roughness: 0.45, metalness: 0.6 })); m.frustumCulled = false; return m; };
/** The mouth of the launcher on his left hip. */
const mouth = (b, o) => { const s = Math.sin(b.yaw), k = Math.cos(b.yaw); return o.set(b.pos.x + k * 0.27 + s * 0.22, b.pos.y + (b.crouch ? 0.72 : 1.02), b.pos.z - s * 0.27 + k * 0.22); };
function throwHook(g, b, c, dir) {
  const G = grapnel(), R = ropeMesh(); g.scene.add(G, R); const o = { g, b, G, R, p: mouth(b, new V3()), v: dir.clone().multiplyScalar(33), st: 'fly', t: 0, far: 0, cuts: 0, tag: null, wob: 1 }; o.tag = mark({ x: 0, y: -99, z: 0, r: 0.24, hit: (am, by) => { if (o.st !== 'pull' || by !== g.player) return; o.cuts++; g.hud.hitMarker?.(o.cuts > 1, null); g.audio.sfx('impact_metal', { pos: new V3(o.tag.x, o.tag.y, o.tag.z), volume: 0.8 }); g.effects.spark(new V3(o.tag.x, o.tag.y, o.tag.z), { x: rand(-1, 1), y: 1, z: rand(-1, 1) }, 4, { k: 0.8 }); if (o.cuts >= 2) letGo(o, true); } });
  HOOKS.push(o); g.audio.sfx('tb2_shot', { pos: o.p.clone(), volume: 1 }); return o;
}
function letGo(o, good) { if (o.st === 'back') return; const g = o.g; o.st = 'back'; o.t = 0; o.tag.y = -99; g.audio.sfx('tb2_snap', { pos: o.p.clone(), volume: 1 }); if (good) { const c = o.b.ctl; if (c && o.b.alive) { c.reel = 0; c.stun = 1.1; c.hookCd = Math.max(c.hookCd || 0, 7); c.squad.bark('slip', true); } if (!toldP) { toldP = true; g.hud.toast?.('鉤が外れた — 鳶は体勢を崩している', 'good'); } } }
function endHook(o) { unmark(o.tag); free(o.G); o.R.parent?.remove(o.R); o.R.geometry.dispose(); o.R.material.dispose(); const i = HOOKS.indexOf(o); if (i >= 0) HOOKS.splice(i, 1); }
function stepHook(g, o, dt) {
  const b = o.b, P = g.player, from = mouth(b, _a), c = b.ctl || {}; o.t += dt; if (!b.alive && o.st !== 'back') letGo(o, false);
  if (o.st === 'fly') {
    const l = o.v.length() * dt, n = _d.copy(o.v).normalize(), h = g.phys.raycast(o.p.x, o.p.y, o.p.z, n.x, n.y, n.z, l + 0.15); if (P && !P.dead && b.hostileTo(P) && !P.vault) { const x = P.pos.x - o.p.x, z = P.pos.z - o.p.z, al = clamp(x * n.x + z * n.z, 0, h ? h.t : l), dx = x - n.x * al, dz = z - n.z * al, y = o.p.y + n.y * al, low = Math.min(1.5, P.hitStance ?? 0); if (Math.hypot(dx, dz) < 0.50 && y > P.pos.y && y < P.pos.y + 1.85 - 0.62 * low) { o.st = 'pull'; o.t = 0; o.snd = 0; o.hp = b.health.total; c.reel = 2.4; wearDown(P, 'stomach', 7); ail('鉤縄', 0.4); g.camShake?.(0.4); g.audio.sfx('tb2_bite', { pos: P.pos.clone(), volume: 1 }); c.squad?.bark('catch', true); if (!told[0]) { told[0] = true; g.hud.toast?.('鉤が掛かった — 綱か鳶を撃て。物陰に回り込んでも外れる', 'warn'); } } }
    if (o.st === 'fly') { o.p.addScaledVector(n, h ? Math.max(0, h.t - 0.05) : l); o.far += l; if (h) { for (let i = 0; i < 9; i++) g.effects.spark(o.p, { x: h.nx + rand(-0.7, 0.7), y: h.ny + rand(-0.2, 0.9), z: h.nz + rand(-0.7, 0.7) }, rand(2, 6), { k: 0.8 }); g.audio.sfx('tb2_bite', { pos: o.p.clone(), volume: 0.8, pitch: 1.3 }); o.st = 'stuck'; o.t = 0; } else if (o.far > 27) letGo(o, false); }
  } else if (o.st === 'stuck') { if (o.t > 0.7) letGo(o, false); }
  else if (o.st === 'pull') {
    const y = P.pos.y + 1.05 - 0.4 * Math.min(1, P.hitStance ?? 0); o.p.set(P.pos.x, y, P.pos.z); const dx = b.pos.x - P.pos.x, dz = b.pos.z - P.pos.z, d = Math.hypot(dx, dz) || 1, hurtK = o.hp - b.health.total; _b.set(from.x + (o.p.x - from.x) * 0.5, from.y + (o.p.y - from.y) * 0.5, from.z + (o.p.z - from.z) * 0.5); o.tag.x = _b.x; o.tag.y = _b.y; o.tag.z = _b.z; o.p.x += (dx / d) * 0.28; o.p.z += (dz / d) * 0.28;
    if (P.dead || P.downed) letGo(o, false); else if (!g.phys.los(from.x, from.y + 0.2, from.z, P.pos.x, y, P.pos.z)) letGo(o, true); else if (hurtK > b.health.max * 0.09) letGo(o, true); else if (o.t > 2.4 || Math.abs(P.pos.y - b.pos.y) > 3.5) letGo(o, false);
    else if (d < 2.5) { letGo(o, false); c.reel = 0; c.swing = 0.62; ring(g, b.pos.x, b.pos.y, b.pos.z, 2.7, 0xff5a30, 0.62); }
    else { const k = clamp(o.t / 0.25, 0, 1); P.vel.x += (dx / d) * 92 * k * dt; P.vel.z += (dz / d) * 92 * k * dt; ail('鉤縄', 0.3); g.camShake?.(0.05); if ((o.snd -= dt) <= 0) { o.snd = 0.3; g.audio.sfx('tb2_reel', { pos: from.clone(), volume: 1, pitch: 1 + 0.06 * o.t }); } }
  } else { _b.subVectors(from, o.p); const l = _b.length(), v = 20 * dt; if (!b.alive) { const gy = g.phys.groundAt(o.p.x, o.p.z, 0.05, o.p.y + 0.1) + 0.05; o.p.y = Math.max(gy, o.p.y - 5 * dt); if (o.t > 1.2) { endHook(o); return; } } else if (l < v + 0.15 || o.t > 3) { endHook(o); return; } else o.p.addScaledVector(_b, v / l); }
  o.wob = damp(o.wob, o.st === 'pull' ? 0 : 1, 6, dt); _b.subVectors(o.p, from); const l = _b.length() || 0.01; _b.divideScalar(l); o.G.position.copy(o.p); o.G.quaternion.setFromUnitVectors(FWD, _b); o.G.rotateZ(o.t * (o.st === 'fly' ? 9 : 0)); o.R.position.copy(from); o.R.quaternion.setFromUnitVectors(FWD, _b); o.R.scale.set(1, 1, Math.max(0.05, l - 0.14));
}

// ---------------------------------------------------------------- the capsule and its canopy
const CAN = 1.75, GORES = 16; let CM = null;
function canopyGeo(r, n = GORES, deep = 0.62, vent = 0.10) {      // gores that bulge between the lines, a hole in the crown, a skirt that is drawn in
  const P = [], C = [], I = [], a = new THREE.Color(OR), w = new THREE.Color(WH), M = 4, R = 9; for (let i = 0; i < n; i++) for (let j = 0; j <= R; j++) for (let k = 0; k <= M; k++) { const t = vent + (1 - vent) * (j / R), ph = t * 1.72, f = (i + k / M) / n * 6.2832, bulge = 1 + 0.055 * Math.sin((k / M) * Math.PI) * Math.sqrt(t), s = Math.sin(ph) * r * bulge; P.push(Math.cos(f) * s, Math.cos(ph) * r * deep, Math.sin(f) * s); const q = (i % 2 ? w : a), u = 0.80 + 0.20 * Math.sin((k / M) * Math.PI) - (j === R ? 0.15 : 0); C.push(q.r * u, q.g * u, q.b * u); }
  for (let i = 0; i < n; i++) for (let j = 0; j < R; j++) for (let k = 0; k < M; k++) { const o = i * (R + 1) * (M + 1) + j * (M + 1) + k, e = o + M + 1; I.push(o, o + 1, e, o + 1, e + 1, e); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); G.computeVertexNormals(); return G;
}
const canopyMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0, transparent: false });
function lines(r, y0, y1, n = GORES) { const P = []; for (let i = 0; i < n; i++) { const f = (i / n) * 6.2832; P.push(Math.cos(f) * r * 0.99, y0, Math.sin(f) * r * 0.99, Math.cos(f) * 0.10, y1, Math.sin(f) * 0.10); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return new THREE.LineSegments(G, CM ||= new THREE.LineBasicMaterial({ color: 0x55554e })); }
function capsuleMesh() {
  const L = [piece(S3.lathe([[0, -0.36], [0.30, -0.34], [0.40, -0.27], [0.42, -0.20], [0.20, 0.30], [0.15, 0.36], [0, 0.37]], 32), 0x6a5a48, 's'), piece(S3.lathe([[0.421, -0.20], [0.428, -0.17], [0.36, -0.01], [0.352, -0.01]], 32), WH, 's'), piece(S3.tor(0.415, 0.016).rotateX(Math.PI / 2), 0x2a2622, 's', 0, -0.215, 0), piece(S3.tor(0.17, 0.014).rotateX(Math.PI / 2), ST, 'm', 0, 0.33, 0), piece(S3.sph(0.030), 0xff4a28, 'g', 0, 0.40, 0)];
  for (let i = 0; i < 4; i++) L.push(piece(S3.box(0.10, 0.13, 0.02, 0.006).rotateX(-0.41).translate(0, 0.11, 0.285).rotateY(i * 1.5708 + 0.4), i % 2 ? OR : 0x2a2e31, 's')); return build(L);
}
function call(g, b, T, off = 0) {
  const a = rand(0, 6.28), v = T.vel || { x: 0, z: 0 }; let x = T.pos.x + clamp((v.x || 0) * 1.4, -4, 4) + Math.sin(a) * off, z = T.pos.z + clamp((v.z || 0) * 1.4, -4, 4) + Math.cos(a) * off, y = g.phys.groundAt(x, z, 0.2, T.pos.y + 1); const open = (X, Z, Y) => !g.phys.raycast(X, Y + 0.6, Z, 0, 1, 0, 26) && Math.abs(Y - T.pos.y) < 1.5; if (!open(x, z, y)) { let ok = false; for (let i = 0; i < 14 && !ok; i++) { const q = rand(0, 6.28), r = rand(0, 3.6); x = T.pos.x + Math.sin(q) * r; z = T.pos.z + Math.cos(q) * r; y = g.phys.groundAt(x, z, 0.2, T.pos.y + 1); ok = open(x, z, y); } if (!ok) return false; }
  const G = new THREE.Group(), C = new THREE.Mesh(canopyGeo(CAN), canopyMat()), L = lines(CAN * 0.99, CAN * 0.62 * Math.cos(1.72), -2.3), K = capsuleMesh(), h = halo(0xff5a30, 0.7, 0.6); C.castShadow = true; C.add(L); C.position.y = 2.7; K.add(h); h.position.y = 0.42; G.add(C, K); G.position.set(x, y + 22, z); g.scene.add(G);
  const o = { g, b, G, C, L, K, h, T, x, y, z, hgt: 22, v: 4.5, hp: 5, t: rand(0, 6), st: 'sink', open: 0.1, rim: ring(g, x, y, z, 3.3, 0xff7a30, 5.0), tag: null }; o.tag = mark({ x, y: -99, z, r: CAN * 0.86, hit: (am, by) => rip(o, by) }); CAPS.push(o); g.audio.sfx('tb2_open', { pos: new V3(x, y + 14, z), volume: 1 }); if (T === g.player && !told[1]) { told[1] = true; g.hud.toast?.('回収カプセルが降りてくる — 円から出ろ。傘は撃てば破れる', 'warn'); } return true;
}
function rip(o, by) { if (o.st !== 'sink') return; const g = o.g; o.hp--; if (by === g.player) g.hud.hitMarker?.(o.hp <= 0, null); o.kick = 0.25; if (o.hp > 0) return; o.st = 'drop'; o.by = by; o.tag.y = -99; g.audio.sfx('tb2_snap', { pos: o.G.position.clone(), volume: 1, pitch: 0.7 }); if (o.b.alive && by === g.player) o.b.ctl?.squad?.bark('torn', true); }
function touchdown(g, o) {
  const P = g.player, x = o.x, y = o.y, z = o.z, at = new V3(x, y + 0.3, z); o.st = 'down'; o.t = 0; o.tag.y = -99; o.C.position.y = Math.min(o.C.position.y, 2.4); g.audio.sfx('tb2_land', { pos: at, volume: 1 }); if (o.rim) { dropRing(o.rim); o.rim = null; } free(o.K); o.h.material.dispose(); o.K = null;
  for (let i = 0; i < 18; i++) g.effects.spark(at, { x: rand(-1, 1), y: rand(0.1, 1), z: rand(-1, 1) }, rand(3, 10), { k: 0.8 }); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283 + rand(-0.1, 0.1), v = rand(3, 7); g.effects.puffs.emit({ kind: PUFF, f0: pick([WISPY, RAGGED]), f1: rand(0, 16), rot: rand(0, 6.28), x, y: y + 0.15, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(0.2, 1.6), drag: 3, life: rand(0.9, 1.9), s0: 0.25, s1: rand(0.9, 1.7), a: 0.45, r: 0.46, g: 0.43, b: 0.38, soft: 0.3, near: 0.6 }); } for (let i = 0; i < 12; i++) g.effects.puffs.emit({ kind: 3, x, y: y + 0.3, z, vx: rand(-5, 5), vy: rand(2, 6), vz: rand(-5, 5), grav: 9.8, life: rand(0.8, 1.4), s0: rand(0.02, 0.05), s1: 0.02, r: 0.3, g: 0.26, b: 0.2, a: 1, gy: y + 0.03, bounce: 0.3 });
  if (P && !P.dead && o.b.hostileTo(P) && Math.abs(P.pos.y - y) < 2.4) { const d = hdist(P.pos, at); if (d < 3.3 && g.phys.los(x, y + 0.8, z, P.pos.x, P.pos.y + 0.9, P.pos.z)) { const k = d < 1.6 ? 1 : 1 - (d - 1.6) / 2.8; wearDown(P, 'thorax', 24 * k); wearDown(P, 'legL', 16 * k); wearDown(P, 'legR', 16 * k); slow(0.5, 1.2); ail('衝撃', 1.2); g.camShake?.(0.7 * k); P.vel.x += ((P.pos.x - x) / (d || 1)) * 5 * k; P.vel.z += ((P.pos.z - z) / (d || 1)) * 5 * k; } else if (d < 14) g.camShake?.(0.18); }
  if (o.by === P) for (const e of [...g.bots.bots]) if (e.alive && e.hostileTo(P) && hdist(e.pos, at) < 3.3 && Math.abs(e.pos.y - y) < 2) e.hurt('thorax', { dmg: 46 }, at, P);
}
function endCap(o) { if (o.rim) dropRing(o.rim); unmark(o.tag); if (o.K) { free(o.K); o.h.material.dispose(); } o.G.parent?.remove(o.G); o.C.geometry.dispose(); o.C.material.dispose(); o.L.geometry.dispose(); const i = CAPS.indexOf(o); if (i >= 0) CAPS.splice(i, 1); }
function stepCap(g, o, dt) {
  o.t += dt; o.kick = Math.max(0, (o.kick || 0) - dt); const M = o.C.material;
  if (o.st === 'sink') { o.open = damp(o.open, 1, 3, dt); o.hgt -= o.v * dt; const w = 0.07; o.G.rotation.set(w * Math.sin(o.t * 1.1), o.t * 0.12, w * Math.cos(o.t * 0.9)); const k = o.kick ? rand(0.94, 1.06) : 1 + 0.02 * Math.sin(o.t * 5); o.C.scale.set(o.open * k, 0.6 + 0.4 * o.open, o.open * k); o.tag.x = o.x; o.tag.y = o.y + o.hgt + 2.7; o.tag.z = o.z; o.h.material.opacity = Math.sin(o.t * 8) > 0 ? 0.8 : 0.15; if (!o.b.alive && o.hgt > 20.5) o.v = 4.5; }
  else if (o.st === 'drop') { o.v += 13 * dt; o.hgt -= o.v * dt; o.open = damp(o.open, 0.22, 7, dt); o.C.scale.set(o.open * rand(0.9, 1.1), 1.5 - o.open * 0.4, o.open * rand(0.9, 1.1)); }
  else { const y = damp(o.C.position.y, 0.12, 2.2, dt); o.C.position.y = y; const f = clamp(o.t / 1.6, 0, 1); o.C.scale.set(1 + 0.10 * f, Math.max(0.05, 1 - 0.95 * f), 1 + 0.10 * f); o.C.position.x = damp(o.C.position.x, 0.7, 1, dt); o.L.visible = false; o.G.rotation.x = damp(o.G.rotation.x, 0, 5, dt); o.G.rotation.z = damp(o.G.rotation.z, 0, 5, dt); if (o.t > 5) { M.transparent = true; M.opacity = clamp(1 - (o.t - 5) / 1.5, 0, 1); o.C.castShadow = false; } if (o.t > 6.5) { endCap(o); return; } }
  if (o.st !== 'down' && o.hgt <= 0.36) { o.hgt = 0; touchdown(g, o); } o.G.position.set(o.x, o.y + Math.max(0, o.hgt), o.z);
}

// ---------------------------------------------------------------- how he fights
AI.recovery = function aiRecovery(c, b, dt) {
  const S = c.squad, g = b.game, P = g.player; c.hookCd = (c.hookCd ?? rand(2, 3.2)) - dt; c.capCd = (c.capCd ?? rand(4.5, 6)) - dt; if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.capCd = Math.min(c.capCd, 0.4); S.bark('angry', true); }
  if (c.stun > 0) { c.stun -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.25); return b.lastSeen || undefined; }
  if (c.swing > 0) { c.swing -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.3); if (c.swing <= 0.25 && !c.cut) { c.cut = true; b.v?.play('throw', 1.6); g.audio.sfx('tb2_snap', { pos: b.pos.clone(), volume: 0.5, pitch: 0.6 }); } if (c.swing <= 0) { c.cut = false; if (P && !P.dead && b.hostileTo(P) && hdist(P.pos, b.pos) < 2.7 && Math.abs(P.pos.y - b.pos.y) < 1.6 && g.phys.los(b.pos.x, b.pos.y + 1.1, b.pos.z, P.pos.x, P.pos.y + 0.9, P.pos.z)) { wearDown(P, 'thorax', 22); wearDown(P, 'stomach', 12); slow(0.45, 0.9); ail('打撲', 1); g.camShake?.(0.55); g.audio.sfx('tb2_bite', { pos: P.pos.clone(), volume: 1, pitch: 0.8 }); } } return P.pos ? { x: P.pos.x, y: P.pos.y + 1.2, z: P.pos.z } : undefined; }
  if (c.reel > 0) { c.reel -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.5); if (!HOOKS.some((o) => o.b === b && o.st === 'pull')) c.reel = 0; return P ? { x: P.pos.x, y: P.pos.y + 1.2, z: P.pos.z } : undefined; }
  if (c.aim) { const A = c.aim, T = A.T; A.t += dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.3); const from = mouth(b, _a), lock = A.t > 0.82, low = Math.min(1, T.hitStance ?? 0); if (!lock || !A.dir) { const d = hdist(T.pos, from), q = d / 33 * 0.55; A.dir = (A.dir || new V3()).set(T.pos.x + (T.vel?.x || 0) * q - from.x, T.pos.y + 1.0 - 0.4 * low - from.y, T.pos.z + (T.vel?.z || 0) * q - from.z).normalize(); } A.line.set(from, A.dir, 27, lock); if (A.t >= 1.15) { A.line.free(); c.aim = null; throwHook(g, b, c, A.dir); return b.lastSeen || undefined; } if (A.t > 0.3 && !b.visible && !lock) { A.line.free(); c.aim = null; c.hookCd = 2.5; } return { x: T.pos.x, y: T.pos.y + 1.2, z: T.pos.z }; }
  if (!COMBAT.has(b.state) || !b.lastSeen || !b.target || b.target.alive === false || g.time - b.lastSeenT > 9) return undefined; const T = b.target, d = hdist(T.pos, b.pos);
  if (T === P && b.visible && c.hookCd <= 0 && d > 6 && d < 24 && Math.abs(T.pos.y - b.pos.y) < 2.5 && !HOOKS.length) { c.hookCd = c.angry ? rand(6, 8) : rand(8.5, 11); c.aim = { T, t: 0, line: aimLine(g, 0xff3020), dir: null }; g.audio.sfx('tb2_aim', { pos: b.pos.clone(), volume: 1 }); S.bark('hook', true); return b.lastSeen; }
  if (c.capCd <= 0 && d > 7 && d < 42) { if (call(g, b, T)) { if (c.angry) call(g, b, T, 4.6); c.capCd = c.angry ? rand(8, 10) : rand(10, 13); S.bark('call', true); S.orderFlank(b.lastSeen, 1); } else c.capCd = 2.5; } return undefined;
};

// ---------------------------------------------------------------- what he carries: a drogue that never quite lies down, the packed canopy, the pole with its hook, the winch on his hip
function pack() {
  const z = -0.30, L = [piece(S3.box(0.34, 0.46, 0.05, 0.02), DK, 's', 0, 1.26, -0.20), piece(S3.sph(0.19, 1.0, 1.18, 0.74), OR, 's', 0, 1.27, z), piece(S3.cyl(0.05, 0.07, 0.10, 16), ST, 'm', 0, 1.51, z)]; for (const x of [-0.095, 0.095]) L.push(piece(S3.tor(0.20, 0.016).scale(0.20, 1.14, 0.80), WH, 's', x, 1.27, z)); for (const y of [1.16, 1.38]) L.push(piece(S3.tor(0.185, 0.011).rotateX(Math.PI / 2).scale(1.02, 1, 0.78), DK, 's', 0, y, z));
  const H = [0.30, 2.13, -0.37], F = [-0.27, 0.62, -0.37]; L.push(piece(S3.tube([F, [0.0, 1.37, -0.47], H], 0.016, 20), 0x7a5a36, 's'), piece(S3.tube([H, [0.318, 2.19, -0.37], [0.37, 2.245, -0.37], [0.46, 2.23, -0.37], [0.525, 2.145, -0.37]], 0.017, 20), ST, 'm'), piece(new THREE.ConeGeometry(0.018, 0.10, 10).rotateZ(-2.55), 0xc0c4c4, 'm', 0.548, 2.092, -0.37), piece(new THREE.ConeGeometry(0.018, 0.13, 10), 0xc0c4c4, 'm', 0.338, 2.265, -0.37, 0, 0, -0.35), piece(S3.tube([[0.262, 2.02, -0.378], [0.298, 2.12, -0.37]], 0.022, 6), DK, 's')); return L;
}
function winch() {      // on the pelvis, left side
  const x = 0.255, L = [piece(S3.cyl(0.088, 0.088, 0.085, 24), 0x54595a, 'm', x, 1.0, 0, 0, 0, Math.PI / 2), piece(S3.cyl(0.068, 0.068, 0.10, 24), 0x8f9494, 'm', x, 1.0, 0, 0, 0, Math.PI / 2), piece(S3.cyl(0.034, 0.038, 0.28, 16), DK, 's', x, 1.045, 0.10, Math.PI / 2), piece(S3.tor(0.040, 0.009), OR, 's', x, 1.045, 0.235), piece(S3.box(0.03, 0.16, 0.10, 0.008), DK, 's', x - 0.055, 1.01, 0)]; for (let i = 0; i < 6; i++) L.push(piece(S3.tor(0.075, 0.006).rotateY(Math.PI / 2), 0x6c7070, 'm', x - 0.03 + i * 0.012, 1.0, 0)); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785, px = Math.cos(a), py = Math.sin(a); L.push(piece(S3.tube([[x, 1.045, 0.25], [x + px * 0.045, 1.045 + py * 0.045, 0.325], [x + px * 0.085, 1.045 + py * 0.085, 0.295], [x + px * 0.095, 1.045 + py * 0.095, 0.24]], 0.008, 14), ST, 'm')); } return L;
}
let DROG = [];
function drogue(g, b) { const C = new THREE.Mesh(canopyGeo(0.50, 10, 0.80, 0.14), canopyMat()), L = lines(0.48, 0.50 * 0.8 * Math.cos(1.72), -0.72, 10); C.castShadow = true; C.add(L); g.scene.add(C); DROG.push({ b, C, L, p: new V3(b.pos.x, b.pos.y + 2, b.pos.z), t: 0, k: 1 }); }
function stepDrogue(g, o, dt) {      // half full of the sea wind, it stands off his shoulders like the tail of the bird he is named after
  const b = o.b; o.t += dt; if (!b.alive) { const y = g.phys.groundAt(o.p.x, o.p.z, 0.1, o.p.y + 0.1) + 0.06; o.p.y = Math.max(y, o.p.y - 1.1 * dt); o.k = damp(o.k, 0.12, 1.6, dt); o.L.visible = false; o.C.position.copy(o.p); o.C.scale.set(1.15 - 0.15 * o.k, o.k, 1.15 - 0.15 * o.k); o.C.quaternion.slerp(_q0, Math.min(1, dt * 2)); return; }
  const s = Math.sin(b.yaw), k = Math.cos(b.yaw), ax = b.pos.x - s * 0.30, ay = b.pos.y + (b.crouch ? 1.12 : 1.54), az = b.pos.z - k * 0.30, up = g.phys.raycast(ax, ay, az, 0, 1, 0, 1.6), v = Math.hypot(b.vel?.x || 0, b.vel?.z || 0), tilt = 0.55 + 0.14 * v + 0.07 * Math.sin(o.t * 1.7), side = 0.12 * Math.sin(o.t * 1.1), len = up ? Math.max(0.35, up.t - 0.42) : 0.86; _d.set(-s * Math.sin(tilt) + k * side, Math.cos(tilt), -k * Math.sin(tilt) - s * side).normalize(); _b.set(ax, ay, az).addScaledVector(_d, len); const q = 8; o.p.x = damp(o.p.x, _b.x, q, dt); o.p.y = damp(o.p.y, _b.y, q, dt); o.p.z = damp(o.p.z, _b.z, q, dt); _d.set(o.p.x - ax, o.p.y - ay, o.p.z - az).normalize(); const br = 1 + 0.05 * Math.sin(o.t * 4.3) + 0.03 * Math.sin(o.t * 9.1); o.C.position.copy(o.p); o.C.quaternion.setFromUnitVectors(UPV, _d); o.C.scale.set(br, 1 + (1 - br) * 0.6, br);
}
const _q0 = new THREE.Quaternion(), UPV = new V3(0, 1, 0);

kitAdd({
  update(g, dt, dir) { for (const S of dir.squads) if (S.def.id === 'tob' && !S.boss._gear && S.boss.v?.rig) { const b = S.boss; b._gear = true; wearProp(b, B.spine2, pack(), { pack: { x: 0.18, y0: 1.04, y1: 1.52, z: -0.45 } }); wearProp(b, B.pelvis, winch()); drogue(g, b); } for (const o of DROG) stepDrogue(g, o, dt); for (const o of [...HOOKS]) stepHook(g, o, dt); for (const o of [...CAPS]) stepCap(g, o, dt); },
  reset(g) { for (const o of [...HOOKS]) endHook(o); for (const o of [...CAPS]) endCap(o); for (const o of DROG) { o.C.parent?.remove(o.C); o.C.geometry.dispose(); o.C.material.dispose(); o.L.geometry.dispose(); } for (const S of g?.bosses?.squads || []) { const c = S.boss?.ctl; if (c?.aim?.line) { c.aim.line.free(); c.aim = null; } } HOOKS = []; CAPS = []; DROG = []; told = [false, false]; toldP = false; },
});

// ---------------------------------------------------------------- the squad
BOSSES.tob = {
  id: 'tob', map: 'launch', kind: 'b_tobi', escortKind: 'e_tobi', escorts: [2, 3], chance: 0.3, ai: 'recovery', look: 'recovery', voice: 0.84,
  title: '落ちた物を必ず拾う男', en: 'THE RECOVERY CHIEF', area: '揚陸岸壁', music: 0.94, leash: 30,
  spots: [{ x: 104, z: 84 }, { x: -24, z: 35.5 }, { x: 60, z: 70 }],      // 揚陸岸壁 · 消防車庫の前の道 · 岸壁へ下る道の脇
  onDeath(c) { c.aim?.line?.free(); c.aim = null; c.reel = c.swing = c.stun = 0; },
  lines: {
    engage: ['落ちた物は、俺が拾う。……お前もな。', '海に落ちた段は十七。全部、引き上げた。', '逃げるなよ。綱は二十七メートルある。'],
    hook: ['掛けるぞ。動くな。', 'そこだ。……上げる。', '鉤を投げる。頭を下げとけ、お前ら。'],
    catch: ['掛かった。巻け！', '大物だ。寄せろ。'],
    slip: ['ちっ、外れたか……！', '綱が……！　手を切るな、手を。'],
    call: ['傘が開いた。下を空けろ。', '一つ降ろす。回収点は、お前の頭だ。'],
    torn: ['傘が破れたぞ！　下から離れろ！', '馬鹿野郎、落ちるぞ！'],
    angry: ['二つ降ろせ。……まとめて拾ってやる。', '拾うのは、やめだ。沈める。'],
    hurt: ['潮水の方が、よっぽど沁みる。', '穴が空いた。……浮かべばいい。'],
    loss: ['一人落ちた。……後で拾ってやる。', '班員一名、回収待ち。'],
  },
};
LOOT.tob = ({ put }) => {
  put('l_tobi'); put('a_12slug', { count: Math.round(rand(30, 50)) }); put('cash', { count: Math.round(rand(50000, 100000)) }); put('m_surg'); put(pick(['l_watch', 'l_chain', 'l_whiskey'])); if (Math.random() < 0.3) put('kc_ln_dir'); if (Math.random() < 0.07) put('kc_ln_bunker');
};
