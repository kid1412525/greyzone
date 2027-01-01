// ============================================================
// GREYZONE — 推進薬技師「白炎」 (天ノ岬射場・射点): the propellant engineer who stopped the count and never left the pad.
// Fighting style: he burns the cover and walks through the smoke.
//  • 発炎筒 (orange) — for somebody who hides: a flare over the cover burns on the floor for ten seconds. Whoever stays in it is worn
//    down (it never finishes anybody by itself); one steps out of the circle.
//  • 白煙 — for somebody who looks at him from far off: a bank of white vapour in between, and he comes on behind it while
//    his ground crew goes round.
//  • 背中の液体酸素 — the silver flask on his back can be shot: four hits and it bursts. He stands blinded for a moment, and
//    has nothing left to throw.
// Debug: game.bosses.spawnSquad('hkn') on 天ノ岬射場.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, steer, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, cloud, ring, flask, lobVel, ail, wearDown, mark, unmark, hdist, floorAt } from './boss-kit.js';

Object.assign(KINDS, {
  b_hakuen: {
    name: '推進薬技師「白炎」', faction: 'scav', hp: 2.4, aim: 0.027, react: [0.2, 0.4], view: 64, color: 0xb4b8b6, pants: 0xa8acaa, head: 0x9a9c98,
    weapons: [['w_lm556', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_556ap',
    hat: 'helmet', burst: [5, 9], courage: 1, boss: true,
  },
  e_hakuen: {
    name: '白炎の整備員', faction: 'scav', hp: 1.25, aim: 0.029, react: [0.25, 0.48], view: 60, color: 0x7d3f22, pants: 0x3a3d3e, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_br762', 2], ['w_g36c', 2], ['w_vk5', 1]], armor: [['ar_plate', 2], ['ar_heavy', 1]], helmet: [['hm_ball', 2], ['hm_heavy', 1]],
    hat: 'helmet', burst: [3, 6], courage: 0.92,
  },
});
BOSS_KINDS.b_hakuen = '白炎';

registerSfx('hk_strike', { prio: 4, reverb: 0.2, gain: 0.55, vary: 0.04, ref: 8, fn(v, t, p) { v.nb(t, { type: 'bandpass', f: 3400 * p, q: 1.2, a: 0.004, d: 0.12, g: 0.35 }); v.nb(t + 0.14, { type: 'highpass', f: 1900, a: 0.05, hold: 0.35, d: 0.5, g: 0.16 }); } });      // cap over the head of the flare, then it hisses
registerSfx('hk_burst', { prio: 6, reverb: 0.3, gain: 0.9, vary: 0.02, ref: 16, fn(v, t) { v.nb(t, { type: 'lowpass', f: 1500, f2: 260, sweep: 0.6, a: 0.002, d: 0.7, g: 0.7 }); v.nb(t + 0.05, { type: 'highpass', f: 2600, a: 0.02, hold: 0.9, d: 1.2, g: 0.18 }); } });

const HOT = 0xff8a3a, WHITE = 0xe6eef2;
const FLARE = {
  fire: { glow: HOT, col: [0.36, 0.30, 0.26], lit: [0.10, 0.034, 0.006], r: 2.7, dur: 10, vs: 0.5, n: 26, on: (P, dt, k) => { ail('炎'); for (const q of ['thorax', 'stomach']) wearDown(P, q, 2.6 * k * dt); } },
  veil: { glow: WHITE, col: [0.74, 0.78, 0.80], lit: [0.016, 0.018, 0.020], r: 4.6, dur: 11, vs: 0.52, n: 54, on: null },
};
const FIRES = []; let told = false;
function vessel(kind) {
  const c = FLARE[kind].glow, G = build([piece(S3.cyl(0.017, 0.017, 0.24, 12), kind === 'fire' ? 0x9a2a1c : 0xb9bec0, 's', 0, 0, 0), piece(S3.cyl(0.020, 0.020, 0.04, 12), 0x1c1d1e, 's', 0, -0.11, 0), piece(S3.sph(0.022), c, 'g', 0, 0.135, 0)]); const h = halo(c, kind === 'fire' ? 0.7 : 0.4, 0.8); h.position.y = 0.14; G.add(h); return G;
}
function land(g, kind, pos) {
  const Q = FLARE[kind], y = floorAt(g, pos.x, pos.z, pos.y); g.audio.sfx('smoke_hiss', { pos: pos.clone(), volume: 0.6 }); cloud(g, { ...Q, kind, x: pos.x, y, z: pos.z }); if (kind !== 'fire') return;
  const h = halo(HOT, 3.4, 0.5); h.position.set(pos.x, y + 0.5, pos.z); g.scene.add(h); FIRES.push({ x: pos.x, y, z: pos.z, t: 0, h }); if (!told && g.player && hdist(g.player.pos, pos) < 9) { told = true; g.hud.toast?.('発炎筒だ — 燃えている間は、円の外へ出ろ', 'warn'); }
}
function endFire(f) { f.h.parent?.remove(f.h); f.h.material.dispose(); }
function windUp(g, b, c, kind, T) {
  const to = { x: T.x, y: g.phys.groundAt(T.x, T.z, 0.2, (T.y ?? b.pos.y + 1.3) - 0.9) + 0.05, z: T.z }, from = b.eyePos(new THREE.Vector3()); if (!lobVel(g, from, to)) return false;
  c.wind = { t: 0.75, kind, to, mesh: vessel(kind) }; g.scene.add(c.wind.mesh); b.v?.play('throw', 1.3); g.audio.sfx('hk_strike', { pos: from, volume: 0.9 }); return true;
}
function release(g, b, c) {
  const W = c.wind; c.wind = null; free(W.mesh); const from = b.eyePos(new THREE.Vector3()), L = lobVel(g, from, W.to); if (!L) return; from.addScaledVector(L.v, 0.02); g.audio.sfx('grenade_throw', { pos: from.clone(), volume: 0.6 });
  if (W.kind === 'fire') ring(g, W.to.x, W.to.y - 0.05, W.to.z, FLARE.fire.r, HOT, L.T); flask(g, { from, v: L.v, mesh: vessel(W.kind), land: (p) => land(g, W.kind, p) });
}
function dropTank(c) { if (c.tank) { unmark(c.tank); c.tank = null; } }

AI.igniter = function aiIgniter(c, b, dt, tgt) {
  const S = c.squad, g = b.game, hp = b.health.total; c.fireCd = (c.fireCd ?? rand(3, 5)) - dt; c.veilCd = (c.veilCd ?? rand(2, 4)) - dt;
  // the flask on his back: it moves with him
  if (!c.burst) { c.tank ||= mark({ x: 0, y: -99, z: 0, r: 0.17, hit: () => { c.dents = (c.dents || 0) + 1; g.audio.sfx('impact_metal', { pos: b.chestPos(new THREE.Vector3()), volume: 0.9 }); if (c.dents >= 4) c.pop = true; } }); const s = Math.sin(b.yaw), k = Math.cos(b.yaw); c.tank.x = b.pos.x - s * 0.33; c.tank.z = b.pos.z - k * 0.33; c.tank.y = b.pos.y + 1.28; }
  if (c.pop) { c.pop = false; c.burst = true; dropTank(c); c.stun = 2.6; if (c.wind) { free(c.wind.mesh); c.wind = null; } const p = b.chestPos(new THREE.Vector3()); g.audio.sfx('hk_burst', { pos: p, volume: 1 }); cloud(g, { ...FLARE.veil, kind: 'veil', x: b.pos.x, y: b.pos.y, z: b.pos.z, r: 3, dur: 6 }); S.bark('burst', true); if (hdist(b.pos, g.player.pos) < 45) g.hud.toast?.('背中のボンベが破裂した — 今なら撃ち放題だ', 'warn'); }
  if (c.stun > 0) { c.stun -= dt; b.moveDir = null; b.reactT = Math.max(b.reactT, 0.3); return null; }
  if (c.wind) { c.wind.t -= dt; const h = b.v?.world(B.lHand) || b.eyePos(new THREE.Vector3()); c.wind.mesh.position.copy(h); b.reactT = Math.max(b.reactT, 0.2); b.moveDir = null; if (c.wind.t <= 0) release(g, b, c); return c.wind ? c.wind.to : tgt || undefined; }
  if (!c.angry && hp < b.health.max * 0.45) { c.angry = true; c.fireCd = 0; S.bark('angry', true); }
  if (c.push) { c.push.t -= dt; if (b.state === 'cover') b.setState('combat'); if (steer(b, c.st, c.push.x, c.push.z, 3.4, dt) || c.push.t <= 0) c.push = null; return b.visible && tgt ? tgt : b.lastSeen; }
  if (!COMBAT.has(b.state) || !b.lastSeen || c.burst) return undefined; const L = b.lastSeen, d = hdist(L, b.pos), since = g.time - b.lastSeenT; if (!b.target || b.target.alive === false) return undefined;
  if (!b.visible && since > 0.9 && since < 12 && c.fireCd <= 0 && d > 5 && d < 26) { c.fireCd = c.angry ? rand(6, 9) : rand(9, 13); if (windUp(g, b, c, 'fire', L)) { S.bark('fire', true); return L; } c.fireCd = 2.5; }
  if (b.visible && d > 13 && d < 48 && c.veilCd <= 0) {
    const k = Math.min(0.5, 11 / d), q = { x: b.pos.x + (L.x - b.pos.x) * k, y: L.y, z: b.pos.z + (L.z - b.pos.z) * k }; c.veilCd = rand(17, 23);
    if (windUp(g, b, c, 'veil', q)) { S.bark('veil', true); S.orderFlank(L, 1); const m = b.mgr.nav.nearestWalkable(q.x, q.z, 3); if (m >= 0) { const p = b.mgr.nav.center(m); if (!b.leash || hdist(p, b.leash) < b.leash.r) c.push = { x: p.x, z: p.z, t: 5 }; } return L; } c.veilCd = 4;
  }
  return undefined;
};

// ---------------------------------------------------------------- what he wears: the aluminised hood with its gold window, the flask of liquid oxygen, the launch key
function hood() {
  const L = [], Al = 0xb9bdbd, z = 0.015, y = 1.655; L.push(piece(S3.lathe([[0.0, 0.205], [0.075, 0.198], [0.135, 0.165], [0.160, 0.105], [0.166, 0.0], [0.168, -0.09], [0.185, -0.135], [0.235, -0.175], [0.245, -0.215], [0.20, -0.225]], 28).scale(1, 1, 1.04), Al, 'm', 0, y, z));
  for (const [r, dy] of [[0.167, -0.055], [0.243, -0.212]]) L.push(piece(S3.tor(r, 0.006).rotateX(Math.PI / 2), 0x6d7170, 's', 0, y + dy, z)); const w = new THREE.CylinderGeometry(0.176, 0.176, 0.112, 22, 1, true, -0.62, 1.24); L.push(piece(w, 0x9a6a1c, 'g', 0, y + 0.018, z + 0.006));
  for (const s of [1, -1]) L.push(piece(new THREE.CylinderGeometry(0.180, 0.180, 0.016, 22, 1, true, -0.68, 1.36), 0x23262a, 's', 0, y + 0.018 + s * 0.062, z + 0.006), piece(S3.box(0.02, 0.135, 0.018, 0.004), 0x23262a, 's', Math.sin(0.65) * 0.180 * s, y + 0.018, z + Math.cos(0.65) * 0.180, 0, 0.65 * s, 0)); L.push(piece(S3.cyl(0.020, 0.020, 0.04), 0x3a3d3f, 'm', 0.13, y - 0.11, z + 0.12, 1.2, 0.8, 0)); return L;
}
function pack() {
  const L = [], St = 0xaeb4b6, dk = 0x202325, z = -0.315; L.push(piece(S3.box(0.30, 0.42, 0.04, 0.015), dk, 's', 0, 1.25, -0.20), piece(S3.lathe([[0, -0.24], [0.07, -0.235], [0.115, -0.19], [0.125, -0.12], [0.125, 0.12], [0.115, 0.17], [0.07, 0.215], [0.03, 0.225], [0.03, 0.27], [0, 0.27]], 26), St, 'm', 0, 1.27, z));
  for (const y of [1.14, 1.38]) L.push(piece(S3.tor(0.128, 0.008).rotateX(Math.PI / 2), 0x5a5f61, 's', 0, y, z)); L.push(piece(new THREE.CylinderGeometry(0.1262, 0.1262, 0.06, 26, 1, true), 0x2f6f9a, 's', 0, 1.26, z), piece(S3.tor(0.036, 0.007).rotateX(Math.PI / 2), 0x8a1f16, 's', 0, 1.555, z), piece(S3.tube([[0.02, 1.52, z], [0.13, 1.56, -0.26], [0.20, 1.50, -0.10], [0.19, 1.40, 0.07], [0.12, 1.28, 0.16]], 0.013, 34), 0x8d9294, 'm'));
  for (let i = 0; i < 4; i++) L.push(piece(S3.cyl(0.017, 0.017, 0.21, 10), 0x9a2a1c, 's', 0.185 + (i % 2) * 0.038, 0.98, -0.02 + (i >> 1) * 0.04), piece(S3.cyl(0.019, 0.019, 0.03, 10), 0x1a1b1c, 's', 0.185 + (i % 2) * 0.038, 1.09, -0.02 + (i >> 1) * 0.04)); L.push(piece(S3.tor(0.095, 0.004).scale(1, 1.5, 0.6), 0x8a7a42, 'm', 0, 1.36, 0.15, 0.1), piece(S3.box(0.028, 0.075, 0.008, 0.002), 0xc09a3c, 'm', 0, 1.19, 0.185), piece(S3.tor(0.018, 0.006), 0xc09a3c, 'm', 0, 1.235, 0.185)); return L;
}
kitAdd({
  update(g, dt, dir) {
    for (const S of dir.squads) if (S.def.id === 'hkn' && !S.boss._gear && S.boss.v?.rig) { S.boss._gear = true; wearProp(S.boss, B.head, hood(), { jaw: { x: 0.166, f: 0.185, b: -0.155, h: 0.36 } }); wearProp(S.boss, B.spine2, pack(), { pack: { x: 0.13, y0: 1.04, y1: 1.52, z: -0.44 } }); }
    const E = g.effects.norm; for (const f of [...FIRES]) { f.t += dt; const k = Math.min(1, f.t * 2, (10 - f.t) / 1.5); if (k <= 0) { endFire(f); FIRES.splice(FIRES.indexOf(f), 1); continue; } f.h.material.opacity = (0.38 + 0.1 * Math.sin(f.t * 21) + 0.06 * Math.sin(f.t * 37)) * k; f.em = (f.em || 0) + dt * 34 * k; while (f.em > 1) { f.em--; const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * 1.7; E?.spawn(f.x + Math.cos(a) * r, f.y + 0.05, f.z + Math.sin(a) * r, rand(-0.2, 0.2), rand(0.9, 2.2), rand(-0.2, 0.2), 2.4, rand(0.75, 1.25), 0.22, 0.75, rand(0.3, 0.65), rand(0.10, 0.2), 0.03, -0.6, 1.2); } }
  },
  reset() { told = false; for (const f of FIRES) endFire(f); FIRES.length = 0; },
});

BOSSES.hkn = {
  id: 'hkn', map: 'launch', kind: 'b_hakuen', escortKind: 'e_hakuen', escorts: [2, 4], chance: 0.34, ai: 'igniter', look: 'igniter', voice: 0.8,
  title: '秒読みを止めた技師', en: 'THE MAN WHO STOPPED THE COUNT', area: '射点', music: 0.92, leash: 34,
  slots: [{ a: 2.0, r: 3.4, look: 1.5 }, { a: -2.6, r: 5.2, look: -2.2, kneel: true }, { a: -0.9, r: 4.4, look: -0.9 }, { a: 0.7, r: 6.2, look: 0.5, kneel: true }],   // a loose diamond, two of them down on a knee
  spots: [{ x: 36, z: -4 }, { x: 74, z: -8 }, { x: 32, z: 3 }, { x: 74, z: 4 }],
  onDeath(c) { if (c.wind) { free(c.wind.mesh); c.wind = null; } dropTank(c); },
  lines: {
    engage: ['射点は立入禁止だ。……誰の許可で来た。', '秒読みは私が止めた。もう一度動かす気はない。', '火気厳禁だ。私以外はな。'],
    fire: ['隠れていろ。床ごと焼く。', '点火。', '三千度だ。長居はするな。'],
    veil: ['白煙の中で会おう。', '視界を切る。回り込め。', '気化が始まったぞ。前へ出ろ。'],
    burst: ['ボンベを……！　目が……！', '圧が抜ける……下がれ、下がれ！'],
    angry: ['残り九秒だ。数えてやろう。', '……もういい。全部、燃やす。'],
    hurt: ['この服は、噴射の横でも立っていられる。', '熱くもない。'],
    loss: ['一人減った。手順は変えない。', '名簿から消しておく。……次。'],
  },
};
LOOT.hkn = ({ put }) => {
  put('l_hakuen'); put('a_556ap', { count: Math.round(rand(50, 70)) }); put('cash', { count: Math.round(rand(50000, 100000)) }); put('m_surg'); put(pick(['l_watch', 'l_chain', 'l_whiskey'])); if (Math.random() < 0.3) put('kc_ln_dir'); if (Math.random() < 0.07) put('kc_ln_bunker');
};
