// ============================================================
// GREYZONE — 送電技師「雷鳥」 (北方研究施設・変電所): the lineman who never let the last circuit of the site go dead.
// Fighting style: he draws lines one must not cross.
//  • 電極柱 — posts stand round his substation. Two of them wake up: a thin flicker between them and a rising hum, and then an
//    arc stands there for some seconds like a fence. Whoever walks through it is shocked and his legs give way; it never kills.
//  • Where no two posts fit he throws a stake: it bites into the ground beyond his target and closes a line with the nearest post.
//  • A post that is hit goes dead for a while. A stake breaks.
//  • 放電 — whoever comes close: a circle on the ground, his two insulator stacks light up, then everything in the circle is hit.
//  • Badly hurt he closes two lines at once.
// Debug: game.bosses.spawnSquad('rai') on 北方研究施設.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, BOSS_BAG, steer, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick, clamp, glowTexture } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, slow, ail, wearDown, hdist, mark, unmark, ring, flask, lobVel, spot, bolt, sites, floorAt } from './boss-kit.js';

Object.assign(KINDS, {
  b_raicho: {
    name: '送電技師「雷鳥」', faction: 'scav', hp: 2.2, aim: 0.018, react: [0.2, 0.38], view: 60, color: 0x33475a, pants: 0x28343f, head: 0x8a6650,
    weapons: [['w_raitei', 1]], armor: [['ar_elite', 1]], helmet: [[null, 1]], ammo: 'a_11ap',
    hat: 'helmet', burst: [2, 3], courage: 0.95, boss: true,
  },
  e_raicho: {
    name: '雷鳥の架線班', faction: 'scav', hp: 1.2, aim: 0.03, react: [0.25, 0.5], view: 56, color: 0x4a5661, pants: 0x3a434b, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_vk5', 2], ['w_g36c', 2], ['w_m1014', 1]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_bump', 1], ['hm_ball', 1]],
    hat: 'helmet', burst: [3, 6], courage: 0.9,
  },
});
BOSS_KINDS.b_raicho = '雷鳥';     // goals / achievements / seasons count him as a boss kind
BOSS_BAG.rai = 'bp_raicho';

registerSfx('rc_hum', { prio: 4, reverb: 0.15, gain: 0.5, vary: 0.02, ref: 11, fn(v, t, p) { for (const [f, g] of [[100, 0.16], [200, 0.10], [400, 0.035]]) v.tone(t, { type: 'triangle', f: f * p * 0.9, f2: f * p * 1.06, a: 0.5, hold: 0.9, d: 0.35, g }); } });      // a transformer takes the load
registerSfx('rc_arc', { prio: 4, reverb: 0.2, gain: 0.5, vary: 0.06, ref: 10, fn(v, t, p) { for (let i = 0; i < 7; i++) v.nb(t + i * 0.045 + rand(0, 0.03), { type: 'bandpass', f: rand(1800, 3600) * p, q: 1.6, a: 0.001, d: rand(0.02, 0.06), g: rand(0.08, 0.2) }); v.tone(t, { type: 'triangle', f: 120 * p, a: 0.01, hold: 0.25, d: 0.25, g: 0.14 }); } });
registerSfx('rc_shock', { prio: 5, reverb: 0.2, gain: 0.7, vary: 0.04, ref: 10, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 2200 * p, f2: 700, sweep: 0.3, q: 0.9, a: 0.001, d: 0.32, g: 0.36 }); v.tone(t, { type: 'sine', f: 90 * p, f2: 48, a: 0.002, d: 0.3, g: 0.34 }); } });
registerSfx('rc_dead', { prio: 3, reverb: 0.2, gain: 0.55, vary: 0.05, ref: 8, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 3100 * p, q: 3, a: 0.001, d: 0.09, g: 0.3 }); v.tone(t + 0.04, { type: 'triangle', f: 300 * p, f2: 70, a: 0.01, d: 0.55, g: 0.14 }); } });

// ---------------------------------------------------------------- posts and stakes
const ICE = 0x4f9dff, WARN = 1.7, LIVE = 5.2, LAMP = { ok: 0x46d08a, warn: 0xffb030, live: 0x9fd0ff, off: 0x17120f };
const POT = 0x5a2f1c, STEEL = 0x6f777a, DARK = 0x23282b, YEL = 0xb0861e, COPPER = 0x9a5a34;
let POSTS = [], ARCS = [], PULSE = [], told = false, toldS = false;
/** A stack of porcelain sheds: pts for the lathe, from y 0 up to h. */
function sheds(r, h, n) { const L = [[0, 0], [r * 0.5, 0]]; for (let i = 0; i < n; i++) { const y = (h * (i + 0.2)) / n, d = h / n; L.push([r * 0.5, y], [r, y + d * 0.08], [r * 0.98, y + d * 0.26], [r * 0.55, y + d * 0.62]); } L.push([r * 0.5, h], [0, h]); return S3.lathe(L, 22); }
function postMesh(stake) {
  const L = []; if (stake) L.push(piece(S3.cyl(0.014, 0.022, 0.34, 10), STEEL, 'm', 0, 0.12, 0), piece(S3.cyl(0.10, 0.12, 0.04, 16), YEL, 's', 0, 0.05, 0), piece(sheds(0.062, 0.34, 4), POT, 's', 0, 0.26, 0), piece(S3.cyl(0.012, 0.012, 0.22, 8), COPPER, 'm', 0, 0.70, 0), piece(S3.sph(0.042), COPPER, 'm', 0, 0.83, 0));
  else {
    L.push(piece(S3.cyl(0.25, 0.29, 0.07, 8), DARK, 's', 0, 0.035, 0), piece(S3.box(0.30, 0.26, 0.26, 0.02), 0x4c5a60, 's', 0, 0.20, 0), piece(S3.box(0.306, 0.05, 0.266, 0.006), YEL, 's', 0, 0.27, 0)); for (let i = -2; i <= 2; i++) for (const s of [1, -1]) L.push(piece(S3.box(0.016, 0.18, 0.05, 0.004), 0x3c484d, 's', i * 0.055, 0.17, 0.15 * s));
    L.push(piece(S3.cyl(0.07, 0.09, 0.05, 18), STEEL, 'm', 0, 0.355, 0), piece(sheds(0.098, 0.34, 4), POT, 's', 0, 0.38, 0), piece(S3.cyl(0.055, 0.055, 0.05, 16), STEEL, 'm', 0, 0.735, 0), piece(S3.tor(0.10, 0.013).rotateX(Math.PI / 2), COPPER, 'm', 0, 0.745, 0), piece(sheds(0.086, 0.50, 6), POT, 's', 0, 0.76, 0), piece(S3.cyl(0.05, 0.05, 0.05, 16), STEEL, 'm', 0, 1.28, 0), piece(S3.tor(0.125, 0.017).rotateX(Math.PI / 2), COPPER, 'm', 0, 1.33, 0), piece(S3.sph(0.046), COPPER, 'm', 0, 1.345, 0));
    for (let i = 0; i < 3; i++) { const a = i * 2.094; L.push(piece(S3.cyl(0.006, 0.006, 0.12, 6).rotateZ(Math.PI / 2).translate(0.065, 0, 0).rotateY(a), STEEL, 'm', 0, 1.33, 0)); }
    for (const s of [1, -1]) L.push(piece(S3.box(0.10, 0.12, 0.004, 0.001), 0xc49a22, 's', 0, 0.17, 0.179 * s), piece(new THREE.ExtrudeGeometry(new THREE.Shape([[0.012, 0.045], [-0.022, -0.005], [-0.002, -0.005], [-0.012, -0.045], [0.022, 0.008], [0.002, 0.008]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.002, bevelEnabled: false }), 0x16181a, 's', 0, 0.17, s > 0 ? 0.181 : -0.184));
  } return build(L);
}
function post(g, x, y, z, stake) {
  const G = postMesh(stake), h = stake ? 0.83 : 1.345, bulb = new THREE.Mesh(new THREE.SphereGeometry(stake ? 0.02 : 0.028, 12, 8), new THREE.MeshBasicMaterial({ color: LAMP.ok })), glow = halo(LAMP.ok, 0.26, 0.35); bulb.position.set(0, stake ? 0.09 : 0.345, stake ? 0.10 : 0.135); glow.position.copy(bulb.position); const top = halo(ICE, 0.5, 0); top.position.set(0, h, 0); G.add(bulb, glow, top); G.position.set(x, y, z); G.rotation.y = rand(0, 6.28); g.scene.add(G);
  const q = { x, y, z, h, G, bulb, glow, top, stake, off: 0, arc: null, life: stake ? 24 : Infinity, tag: null }; q.tag = mark({ x, y: y + h * 0.72, z, r: stake ? 0.24 : 0.30, hit: (ammo, by) => shotAt(g, q, by) }); POSTS.push(q); return q;
}
const lamp = (q, c, k = 0.4) => { q.bulb.material.color.set(c); q.glow.material.color.set(c); q.glow.material.opacity = k; };
const tip = (q, y = q.h) => new THREE.Vector3(q.x, q.y + y, q.z);
function crackle(g, p, n = 8, k = 1) { const E = g.effects; for (let i = 0; i < n; i++) E.spark(p, { x: rand(-1, 1), y: rand(-0.3, 1), z: rand(-1, 1) }, rand(1.5, 5) * k, { k: 0.8, g: 11, b: 17, life: rand(0.12, 0.35), s: 0.008 }); }
function shotAt(g, q, by) {
  if (q.off > 0) return; if (q.arc) endArc(q.arc); q.off = 24; lamp(q, LAMP.off, 0); crackle(g, tip(q), 18); g.audio.sfx('rc_dead', { pos: tip(q), volume: 1 }); if (by === g.player) { g.hud.hitMarker?.(true, null); if (!toldS) { toldS = true; g.hud.toast?.('電極柱を黙らせた — しばらくこの線は張れない', 'good'); } } if (q.stake) q.life = Math.min(q.life, 0.6);
}
function remove(q) { if (q.arc) endArc(q.arc); unmark(q.tag); q.bulb.geometry.dispose(); q.bulb.material.dispose(); q.glow.material.dispose(); q.top.material.dispose(); free(q.G); const i = POSTS.indexOf(q); if (i >= 0) POSTS.splice(i, 1); }

// ---------------------------------------------------------------- the arc between two of them
let GLOW = null;
function arc(g, a, b, T) {
  const len = hdist(a, b), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, A = { a, b, dx, dz, len, t: 0, live: LIVE, hitT: 0, snd: 0, T, L: [bolt(g, ICE, { jag: 0.05, w: 0.24 }), bolt(g, ICE, { jag: 0.06, w: 0.18 }), bolt(g, ICE, { jag: 0.10, w: 0.10 })], m: null };
  GLOW ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); const m = (A.m = new THREE.Mesh(GLOW, new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x2f7dff, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }))); m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.07, (a.z + b.z) / 2); m.rotation.y = Math.atan2(dx, dz); m.scale.set(1.9, 1, len * 1.15); m.renderOrder = 2; g.scene.add(m);
  a.arc = b.arc = A; lamp(a, LAMP.warn, 0.7); lamp(b, LAMP.warn, 0.7); ARCS.push(A); g.audio.sfx('rc_hum', { pos: new THREE.Vector3((a.x + b.x) / 2, a.y + 1, (a.z + b.z) / 2), volume: 1 });
  if (!told) { told = true; g.hud.toast?.('電極柱の間に火花が走る — アークが立つ前に線から離れろ。柱は撃てば止まる', 'warn'); } return A;
}
function endArc(A) { const i = ARCS.indexOf(A); if (i < 0) return; ARCS.splice(i, 1); for (const l of A.L) l.free(); A.m.parent?.remove(A.m); A.m.material.dispose(); for (const q of [A.a, A.b]) { q.arc = null; q.top.material.opacity = 0; if (!(q.off > 0)) lamp(q, LAMP.ok, 0.35); } }
/** The shock: legs give way, the picture jumps. It wears down, it does not finish anybody. */
function shock(g, dmg, k = 1) { const P = g.player; wearDown(P, 'thorax', dmg * 0.5); wearDown(P, 'legL', dmg * 0.3); wearDown(P, 'legR', dmg * 0.3); slow(0.62 * k, 1.5); ail('感電', 1.5); g.camShake?.(0.45 * k); g.audio.sfx('rc_shock', { pos: P.pos.clone(), volume: 0.9 }); crackle(g, new THREE.Vector3(P.pos.x, P.pos.y + 0.6, P.pos.z), 12); }
function stepArcs(g, dt) {
  const P = g.player; for (const A of [...ARCS]) {
    A.t += dt; const on = A.t > WARN, k = on ? clamp((A.t - WARN) / 0.1, 0, 1) * clamp((WARN + A.live - A.t) / 0.35, 0, 1) : (Math.random() < 0.28 + A.t * 0.3 ? 0.10 + 0.16 * (A.t / WARN) : 0); if (A.t > WARN + A.live) { endArc(A); continue; }
    if (on && !A.lit) { A.lit = true; lamp(A.a, LAMP.live, 0.9); lamp(A.b, LAMP.live, 0.9); crackle(g, tip(A.a), 14); crackle(g, tip(A.b), 14); A.b.owner?.ctl?.squad?.bark('arc'); }
    A.L[0].set(tip(A.a), tip(A.b), k); A.L[1].set(tip(A.a, A.a.stake ? 0.5 : 0.75), tip(A.b, A.b.stake ? 0.5 : 0.75), k * 0.85); A.L[2].set(tip(A.a), tip(A.b, A.b.stake ? 0.5 : 0.75), on && Math.random() < 0.7 ? k * 0.55 : 0); A.m.material.opacity = on ? 0.62 * k * rand(0.8, 1) : 0.22 + 0.16 * Math.sin(A.t * 16); for (const q of [A.a, A.b]) { q.top.material.opacity = on ? 0.7 * k : 0.2 * k * 4; q.top.scale.setScalar(on ? rand(0.5, 0.7) : 0.3); }
    if (!on) continue; if ((A.snd -= dt) <= 0) { A.snd = rand(0.38, 0.6); g.audio.sfx('rc_arc', { pos: new THREE.Vector3(A.a.x + A.dx * A.len * rand(0.2, 0.8), A.a.y + 1, A.a.z + A.dz * A.len * 0.5), volume: 0.8 }); if (Math.random() < 0.6) crackle(g, tip(Math.random() < 0.5 ? A.a : A.b), 3); }
    A.hitT -= dt; if (!P || P.dead || A.hitT > 0 || k < 0.5) continue; const x = P.pos.x - A.a.x, z = P.pos.z - A.a.z, al = x * A.dx + z * A.dz, off = x * A.dz - z * A.dx, side = Math.sign(off), y = A.a.y + (A.b.y - A.a.y) * clamp(al / A.len, 0, 1);
    if (al > 0 && al < A.len && P.pos.y - y < 1.5 && P.pos.y - y > -1.6 && (Math.abs(off) < 0.42 || (A.side && side !== A.side && Math.abs(off) < 1.2))) { A.hitT = 1.5; shock(g, 30); const q = side || 1; P.vel.x = A.dz * q * 4.2; P.vel.z = -A.dx * q * 4.2; } A.side = side;
  }
  for (const q of [...POSTS]) { if (q.off > 0 && (q.off -= dt) <= 0 && !q.dead) lamp(q, LAMP.ok, 0.35); if (q.stake && !q.arc && (q.life -= dt) <= 0) remove(q); }
}

// ---------------------------------------------------------------- what stands round him goes off
function pulse(g, b, r) { const from = b.v?.world(B.head) || b.eyePos(new THREE.Vector3()); from.y += 0.35; const L = []; for (let i = 0; i < 7; i++) { const a = i * 0.898 + rand(-0.3, 0.3), q = r * rand(0.6, 1), x = b.pos.x + Math.sin(a) * q, z = b.pos.z + Math.cos(a) * q; L.push({ l: bolt(g, ICE, { n: 14, jag: 0.09, w: 0.18 }), to: new THREE.Vector3(x, g.phys.groundAt(x, z, 0.1, b.pos.y + 1) + 0.04, z) }); crackle(g, L[i].to, 4); } PULSE.push({ b, from, L, t: 0 }); }
function stepPulse(dt) { for (const Q of [...PULSE]) { Q.t += dt; for (const e of Q.L) e.l.set(Q.from, e.to, clamp(1 - Q.t / 0.38, 0, 1)); if (Q.t > 0.38) { for (const e of Q.L) e.l.free(); PULSE.splice(PULSE.indexOf(Q), 1); } } }

// ---------------------------------------------------------------- how he fights
const clear = (g, a, b) => g.phys.los(a.x, a.y + 0.9, a.z, b.x, b.y + 0.9, b.z);
/** The pairs of posts whose line cuts close to somebody, the best first. */
function pairs(g, T, used) {
  const L = [], P = POSTS.filter((q) => !(q.off > 0) && !q.arc && !used?.has(q)); for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j], l = hdist(a, b); if (l < 4.5 || l > 21 || Math.abs(a.y - b.y) > 1.2) continue; const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, al = (T.pos.x - a.x) * dx + (T.pos.z - a.z) * dz, off = Math.abs((T.pos.x - a.x) * dz - (T.pos.z - a.z) * dx); if (al < -2 || al > l + 2 || off > 6.5) continue; L.push({ a, b, s: Math.abs(off - 1.6) + (al < 0 || al > l ? 2 : 0) }); } return L.sort((p, q) => p.s - q.s).filter((e, i) => i < 8 && clear(g, e.a, e.b));
}
function throwStake(g, b, T) {
  const near = POSTS.filter((q) => !(q.off > 0) && !q.arc && hdist(q, T.pos) < 15).sort((p, q) => hdist(p, T.pos) - hdist(q, T.pos))[0], dir = near ? Math.atan2(T.pos.x - near.x, T.pos.z - near.z) : Math.atan2(T.pos.x - b.pos.x, T.pos.z - b.pos.z) + 1.3; const p = spot(b, T.pos, dir, 3.5, 6); if (!p) return false; const to = { x: p.x, y: g.phys.groundAt(p.x, p.z, 0.1, T.pos.y + 1) + 0.03, z: p.z }, from = b.eyePos(new THREE.Vector3()), L = lobVel(g, from, to); if (!L) return false;
  b.v?.play('throw', 1.35); ring(g, to.x, to.y - 0.03, to.z, 0.7, ICE, L.T); g.audio.sfx('grenade_throw', { pos: from.clone(), volume: 0.6 });
  flask(g, { from, v: L.v, mesh: postMesh(true), spin: 5, land: (at) => { const y = floorAt(g, at.x, at.z, at.y + 0.2), q = post(g, at.x, y, at.z, true); q.owner = b; g.audio.sfx('impact_armor', { pos: tip(q, 0.1), volume: 0.6 }); crackle(g, tip(q, 0.1), 8); const o = POSTS.filter((e) => e !== q && !(e.off > 0) && !e.arc && hdist(e, q) > 3.5 && hdist(e, q) < 21 && clear(g, e, q)).sort((m, n) => { const f = (e) => { const l = hdist(e, q), x = (q.x - e.x) / l, z = (q.z - e.z) / l; return Math.abs((T.pos.x - e.x) * z - (T.pos.z - e.z) * x); }; return f(m) - f(n); })[0]; if (o && b.alive) arc(g, o, q, T); } }); return true;
}
AI.lineman = function aiLineman(c, b, dt) {
  const S = c.squad, g = b.game, P = g.player; if (!c.laid) { c.laid = true; for (const s of sites(g, b, 7, { r0: 6, r1: 20, gap: 6.5, open: 3 })) post(g, s.x, s.y - 0.01, s.z).owner = b; }
  c.arcCd = (c.arcCd ?? 2.5) - dt; c.pulseCd = (c.pulseCd ?? 2) - dt; if (!c.angry && b.health.total < b.health.max * 0.45) { c.angry = true; c.arcCd = Math.min(c.arcCd, 0.5); S.bark('angry', true); }
  // ---- 放電: he stands still, both stacks light up
  if (c.load) { const Q = c.load; Q.t -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.2); c.glow = clamp(1 - Q.t / 1.25, 0, 1); if (Math.random() < dt * 14) { const p = b.v?.world(B.head) || b.eyePos(new THREE.Vector3()); p.y += 0.3; crackle(g, p, 3, 0.6); }
    if (Q.t <= 0) { c.load = null; c.glow = 0; pulse(g, b, 4.8); g.audio.sfx('rc_shock', { pos: b.pos.clone(), volume: 1 }); if (P && !P.dead && hdist(P.pos, b.pos) < 4.8 && Math.abs(P.pos.y - b.pos.y) < 2 && b.hostileTo(P) && g.phys.los(b.pos.x, b.pos.y + 1, b.pos.z, P.pos.x, P.pos.y + 1, P.pos.z)) { shock(g, 40); const d = hdist(P.pos, b.pos) || 1; P.vel.x += ((P.pos.x - b.pos.x) / d) * 5; P.vel.z += ((P.pos.z - b.pos.z) / d) * 5; } const q = spot(b, b.pos, Math.atan2(b.pos.x - P.pos.x, b.pos.z - P.pos.z), 7, 12); if (q) c.back = { x: q.x, z: q.z, t: 3 }; } return b.lastSeen || undefined; }
  if (c.back) { c.back.t -= dt; b.reactT = Math.max(b.reactT, 0.12); if (steer(b, c.st, c.back.x, c.back.z, 4.4, dt) || c.back.t <= 0) c.back = null; return null; }
  if (!COMBAT.has(b.state) || !b.lastSeen || !b.target || b.target.alive === false || g.time - b.lastSeenT > 8) return undefined; const T = b.target, d = hdist(T.pos, b.pos);
  if (d < 4.6 && b.visible && c.pulseCd <= 0) { c.pulseCd = rand(9, 12); c.load = { t: 1.25 }; ring(g, b.pos.x, b.pos.y, b.pos.z, 4.8, ICE, 1.25); g.audio.sfx('rc_hum', { pos: b.pos.clone(), volume: 1, pitch: 1.5 }); S.bark('load', true); return b.lastSeen; }
  if (c.arcCd <= 0) {
    const L = pairs(g, T); if (L.length) { arc(g, L[0].a, L[0].b, T); if (c.angry) { const M = pairs(g, T, new Set([L[0].a, L[0].b])); if (M.length) arc(g, M[0].a, M[0].b, T); } c.arcCd = c.angry ? rand(6.5, 8.5) : rand(8.5, 11); S.bark('line', true); S.orderFlank(b.lastSeen, 1); }
    else if (b.visible && d > 5 && d < 24 && POSTS.filter((q) => q.stake).length < 3 && throwStake(g, b, T)) { c.arcCd = c.angry ? rand(6, 8) : rand(8, 10.5); S.bark('line', true); } else c.arcCd = 1.2;
  } return undefined;
};

// ---------------------------------------------------------------- what he carries: two insulator stacks on a transformer, climbing irons, a coil of line wire
function stacks() {
  const L = [], z = -0.300; L.push(piece(S3.box(0.40, 0.30, 0.17, 0.025), 0x46555c, 's', 0, 1.20, z), piece(S3.box(0.408, 0.045, 0.178, 0.008), YEL, 's', 0, 1.29, z), piece(S3.box(0.36, 0.05, 0.03, 0.008), DARK, 's', 0, 1.44, -0.215)); for (let i = -3; i <= 3; i++) L.push(piece(S3.box(0.018, 0.22, 0.045, 0.005), 0x38454b, 's', i * 0.052, 1.17, z - 0.105));
  for (const s of [1, -1]) { const x = 0.135 * s; L.push(piece(S3.cyl(0.060, 0.072, 0.045, 18), STEEL, 'm', x, 1.37, z), piece(sheds(0.088, 0.56, 7), POT, 's', x, 1.39, z), piece(S3.cyl(0.046, 0.046, 0.05, 16), STEEL, 'm', x, 1.975, z), piece(S3.tor(0.108, 0.016).rotateX(Math.PI / 2), COPPER, 'm', x, 2.02, z), piece(S3.sph(0.040), COPPER, 'm', x, 2.045, z), piece(S3.tube([[x, 1.97, z], [x * 1.9, 1.90, z + 0.05], [x * 2.2, 1.62, z + 0.10], [x * 1.9, 1.34, z + 0.09]], 0.010, 26), 0x15171a, 's')); for (let i = 0; i < 3; i++) L.push(piece(S3.cyl(0.005, 0.005, 0.10, 6).rotateZ(Math.PI / 2).translate(0.055, 0, 0).rotateY(i * 2.094), STEEL, 'm', x, 2.02, z)); }
  return L;
}
function belt() { const L = []; for (let i = 0; i < 5; i++) L.push(piece(S3.tor(0.105 - (i % 2) * 0.007, 0.008).rotateY(Math.PI / 2), 0xa06a3c, 'm', 0.215 + i * 0.011, 0.86, -0.02)); L.push(piece(S3.cyl(0.012, 0.012, 0.52, 10), 0xa83c1e, 's', -0.225, 0.84, 0.0, 0.18, 0, 0.05), piece(S3.tor(0.038, 0.009, 4.4), COPPER, 'm', -0.235, 1.12, 0.045, 0.1, 0.4, -0.6)); return L; }

kitAdd({
  update(g, dt, dir) {
    for (const S of dir.squads) if (S.def.id === 'rai') { const b = S.boss; if (!b._gear && b.v?.rig) { b._gear = true; wearProp(b, B.spine2, stacks(), { pack: { x: 0.20, y0: 1.05, y1: 1.36, z: -0.40 }, plate: { x: 0.20, y0: 1.36, y1: 2.04, z0: -0.37, z1: -0.23 } }); wearProp(b, B.pelvis, belt()); b.tips = [1, -1].map(() => { const h = halo(ICE, 0.3, 0); g.scene.add(h); return h; }); b.tipArc = bolt(g, ICE, { n: 10, jag: 0.25, w: 0.07 }); }
      if (b.tips) { const R = b.v?.rig, k = b.alive ? 0.35 + 0.65 * (b.ctl?.glow || 0) : 0; if (R) { b.tips.forEach((h, i) => { h.position.set(0.135 * (i ? -1 : 1), 2.05 - R.b[B.spine2].y, -0.300 - R.b[B.spine2].z).applyQuaternion(R.D[B.spine2]).add(R.P[B.spine2]).applyMatrix4(b.v.root.matrixWorld); h.material.opacity = k * rand(0.55, 0.9); h.scale.setScalar(0.22 + 0.4 * (b.ctl?.glow || 0)); }); b.tipArc.set(b.tips[0].position, b.tips[1].position, k > 0 && Math.random() < 0.3 + (b.ctl?.glow || 0) ? 0.35 + 0.5 * (b.ctl?.glow || 0) : 0); } } }
    if (POSTS.length) stepArcs(g, dt); if (PULSE.length) stepPulse(dt);
  },
  reset(g) { for (const A of [...ARCS]) endArc(A); for (const q of [...POSTS]) remove(q); for (const Q of PULSE) for (const e of Q.L) e.l.free(); PULSE = []; told = toldS = false; for (const S of g?.bosses?.squads || []) if (S.boss?.tips) { for (const h of S.boss.tips) { h.parent?.remove(h); h.material.dispose(); } S.boss.tipArc.free(); S.boss.tips = null; } },
});

// ---------------------------------------------------------------- the squad
BOSSES.rai = {
  id: 'rai', map: 'facility', kind: 'b_raicho', escortKind: 'e_raicho', escorts: [2, 3], chance: 0.3, ai: 'lineman', look: 'lineman', voice: 0.86,
  title: '変電所に残った送電技師', en: 'THE LAST LINEMAN', area: '変電所', music: 1.02, leash: 30,
  spots: [{ x: 79.5, z: -53.5 }, { x: 43, z: -85 }, { x: 76, z: 82 }],   // 変電所 · 揚水設備の前庭 · 北西の資材置き場
  onDeath(c, b) { c.load = c.back = null; for (const A of [...ARCS]) endArc(A); for (const q of POSTS) if (q.owner === b) { q.dead = true; q.off = 1e9; lamp(q, LAMP.off, 0); } },
  lines: {
    engage: ['活線だ。……触るなと、看板に書いてあったろう。', '停電は一度もない。今日も、出さん。', '絶縁靴は履いてきたか。そうか、残念だ。'],
    line: ['一番、二番、投入。', '線を張るぞ。……跨ぐなよ。', '回路を閉じる。どっちに立つか、選べ。'],
    arc: ['六千ボルト。見えている分だけ、親切だ。', '通電。'],
    load: ['そこは帯電区域だ。', '近い。……放電する。'],
    angry: ['遮断器は外した。もう落ちんぞ。', '過負荷で構わん、全部流せ！'],
    hurt: ['静電気か？', '碍子に傷が入った。……まだ保つ。'],
    loss: ['架線班、一人感電。……いや、撃たれたか。', '班員が落ちた。命綱を確認しろ。'],
  },
};
LOOT.rai = ({ put }) => {
  put('l_raicho'); put('a_11ap', { count: Math.round(rand(24, 40)) }); put('cash', { count: Math.round(rand(40000, 90000)) }); put('m_surg'); put(pick(['l_gpu', 'l_wire', 'l_hdd'])); if (Math.random() < 0.3) put('kc_fac_bio'); if (Math.random() < 0.06) put('kc_fac_dir');
};
