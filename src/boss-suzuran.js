// ============================================================
// GREYZONE — 調合師「鈴蘭」 (北方研究施設・研究棟1階): the last pharmacist of the research site.
// Fighting style: he takes the floor away and puts his people back on their feet.
//  • 毒霧の瓶 (green) — for somebody who hides: a flask over the cover, a low cloud that wears down whoever stays in it.
//    It never finishes anybody by itself; one leaves it, or stands higher than it.
//  • 冷気の瓶 (blue) — for somebody who comes closer: a cloud that makes the legs slow. The assistants use the moment to go round.
//  • 注射 — an assistant who is badly hurt gets an injection (he has to walk up to him and stands still for it). A hit on
//    鈴蘭 while he does it breaks the ampoule. So: him first, or his people away from him.
//  • 薬液漏れ — badly hurt himself, the tanks on his back leak: green mist goes with him. Keep the distance.
// A flask glows in his hand before he throws it, and a circle on the floor shows where it will break.
// Debug: game.bosses.spawnSquad('szr') on 北方研究施設.
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOT, steer, COMBAT } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { registerSfx } from './audio.js';
import { rand, pick } from './utils.js';
import { kitAdd, BONE as B, S3, piece, build, free, halo, wearProp, cloud, ring, flask, lobVel, slow, ail, wearDown, spot, mend, hdist, floorAt } from './boss-kit.js';

Object.assign(KINDS, {
  b_suzuran: {
    name: '調合師「鈴蘭」', faction: 'scav', hp: 2.1, aim: 0.026, react: [0.22, 0.42], view: 56, color: 0x8a8050, pants: 0x6d663f, head: 0x20231f,
    weapons: [['w_vector', 1]], armor: [['ar_elite', 1]], helmet: [[null, 1]], ammo: 'a_9ap',
    hat: 'hood', burst: [4, 8], courage: 0.9, boss: true,
  },
  e_suzuran: {
    name: '鈴蘭の助手', faction: 'scav', hp: 1.2, aim: 0.031, react: [0.28, 0.52], view: 52, color: 0x9a9478, pants: 0x6d6a58, head: 0x20231f,
    weapons: [['w_vk5', 2], ['w_kr556', 3], ['w_g36c', 2], ['w_m1014', 1]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_ball', 1], [null, 2]],
    hat: 'hood', burst: [2, 5], courage: 0.88,
  },
});
BOSS_KINDS.b_suzuran = '鈴蘭';     // goals / achievements / seasons count him as a boss kind

registerSfx('sz_glass', { prio: 3, reverb: 0.2, gain: 0.5, vary: 0.04, ref: 6, fn(v, t, p) { for (const [d, f] of [[0, 3150], [0.11, 3720]]) { v.tone(t + d, { type: 'sine', f: f * p, a: 0.001, d: 0.14, g: 0.16 }); v.tone(t + d, { type: 'sine', f: f * 1.51 * p, a: 0.001, d: 0.07, g: 0.06 }); } } });      // two flasks touch: he is taking one out
registerSfx('sz_ampoule', { prio: 3, reverb: 0.15, gain: 0.5, vary: 0.04, ref: 5, fn(v, t, p) { v.nb(t, { f: 4200 * p, q: 4, a: 0.001, d: 0.03, g: 0.3 }); v.tone(t + 0.35, { type: 'sine', f: 2600 * p, a: 0.002, d: 0.09, g: 0.12 }); v.nb(t + 0.7, { type: 'bandpass', f: 1900, q: 2, a: 0.1, d: 0.35, g: 0.07 }); } });

// ---------------------------------------------------------------- flasks and what is in them
const GREEN = 0x7fc23a, BLUE = 0x7cc8ec;
const BREW = {
  gas: { glow: GREEN, col: [0.34, 0.42, 0.13], lit: [0.010, 0.020, 0.002], r: 3.3, dur: 12, vs: 0.36, on: (P, dt, k) => { ail('毒霧'); for (const q of ['thorax', 'stomach']) wearDown(P, q, 2.1 * k * dt); } },
  cold: { glow: BLUE, col: [0.50, 0.68, 0.90], lit: [0.010, 0.022, 0.036], r: 3.6, dur: 10, vs: 0.24, on: (P, dt, k) => { ail('冷気'); slow(0.25 + 0.2 * k); } },
};
function vessel(kind) {
  const c = BREW[kind].glow, G = build([piece(S3.lathe([[0, 0], [0.052, 0], [0.056, 0.012], [0.020, 0.088], [0.0, 0.088]]), c, 'g', 0, -0.06, 0), piece(S3.cyl(0.018, 0.020, 0.05), 0x9fb0ac, 'm', 0, 0.05, 0), piece(S3.cyl(0.021, 0.021, 0.022), 0x2a1d14, 's', 0, 0.082, 0)]);
  G.add(halo(c, 0.42, 0.55)); return G;
}
let told = false;
function burst(g, kind, pos, hit) {
  const Q = BREW[kind]; g.audio.sfx('glass_break', { pos: pos.clone(), volume: 0.6, size: 0.3 }); g.audio.sfx('smoke_hiss', { pos: pos.clone(), volume: 0.45 });
  if (hit) g.effects.impact?.(hit, pos.x, pos.y + 0.2, pos.z, 0, -1, 0, 'glass', false, 0.6); const y = floorAt(g, pos.x, pos.z, pos.y); cloud(g, { ...Q, kind, x: pos.x, y, z: pos.z });
  if (!told && g.player && hdist(g.player.pos, pos) < 9) { told = true; g.hud.toast?.(kind === 'gas' ? '毒の霧だ — 中に留まらず、外へ出ろ' : '冷気だ — 中では足が重くなる。回り込め', 'warn'); }
}
/** Takes a flask out and lifts it (0.7 s), then it flies. */
function windUp(g, b, c, kind, T) {
  const to = { x: T.x, y: g.phys.groundAt(T.x, T.z, 0.2, (T.y ?? b.pos.y + 1.3) - 0.9) + 0.05, z: T.z }, from = b.eyePos(new THREE.Vector3()); if (!lobVel(g, from, to)) return false;
  c.wind = { t: 0.7, kind, to, mesh: vessel(kind) }; g.scene.add(c.wind.mesh); b.v?.play('throw', 1.35); g.audio.sfx('sz_glass', { pos: from, volume: 0.9 }); return true;
}
function release(g, b, c) {
  const W = c.wind; c.wind = null; free(W.mesh); const from = b.eyePos(new THREE.Vector3()), L = lobVel(g, from, W.to); if (!L) return; from.addScaledVector(L.v, 0.02); g.audio.sfx('grenade_throw', { pos: from.clone(), volume: 0.6 });
  ring(g, W.to.x, W.to.y - 0.05, W.to.z, BREW[W.kind].r * 0.8, BREW[W.kind].glow, L.T); flask(g, { from, v: L.v, mesh: vessel(W.kind), land: (p, h) => burst(g, W.kind, p, h) });
}

// ---------------------------------------------------------------- how he fights
AI.brewer = function aiBrewer(c, b, dt, tgt) {
  const S = c.squad, g = b.game, P = g.player, hp = b.health.total, struck = c.hp0 !== undefined && hp < c.hp0 - 0.5; c.hp0 = hp;
  c.flaskCd = (c.flaskCd ?? rand(2.5, 4)) - dt; c.coldCd = (c.coldCd ?? 2) - dt; c.careCd = (c.careCd ?? 5) - dt; c.vials = c.vials ?? (S.tier === 'zetsumitsu' ? 7 : S.tier === 'gokuhi' ? 6 : S.tier === 'kimitsu' ? 5 : 4);
  if (c.wind) {       // the arm is up: no shooting, slow steps
    c.wind.t -= dt; const h = b.v?.world(B.lHand) || b.eyePos(new THREE.Vector3()); c.wind.mesh.position.copy(h); b.reactT = Math.max(b.reactT, 0.2); b.moveDir = null; if (c.wind.t <= 0) release(g, b, c); return c.wind ? c.wind.to : tgt || undefined;
  }
  // ---- 薬液漏れ
  if (!c.leak && hp < b.health.max * 0.42) { c.leak = true; mend(b, 0.16); S.bark('leak', true); g.audio.sfx('smoke_hiss', { pos: b.chestPos(new THREE.Vector3()), volume: 0.7 }); cloud(g, { ...BREW.gas, kind: 'gas', x: b.pos.x, y: b.pos.y, z: b.pos.z, r: 3.0, dur: 26, follow: b, thick: 0.7, n: 28 }); if (hdist(b.pos, P.pos) < 40) g.hud.toast?.('背中の薬液が漏れている — 近づくな、離れて撃て', 'warn'); }
  // ---- 注射
  if (c.care) {
    const e = c.care.e; c.care.t += dt; if (!e.alive || c.care.t > 7 || (struck && c.care.on)) { if (struck && c.care.on && e.alive) { g.audio.sfx('glass_break', { pos: b.chestPos(new THREE.Vector3()), volume: 0.4, pitch: 1.4, size: 0.2 }); S.bark('spoiled', true); } stopCare(c); return undefined; }
    if (hdist(e.pos, b.pos) > 1.7) { c.care.on = 0; b.reactT = Math.max(b.reactT, 0.15); if (b.state === 'cover') b.setState('combat'); steer(b, c.st, e.pos.x, e.pos.z, 4.3, dt); return null; }
    if (!c.care.on) { c.care.on = 0.001; c.healing = true; c.care.light = halo(0xd8f0a0, 0.5, 0.6); g.scene.add(c.care.light); g.audio.sfx('sz_ampoule', { pos: b.chestPos(new THREE.Vector3()), volume: 0.9 }); }
    c.care.on += dt; b.moveDir = null; e.moveDir = null; b.reactT = Math.max(b.reactT, 0.2); c.care.light.position.copy(e.chestPos(new THREE.Vector3()));
    if (c.care.on > 1.7) { mend(e, 0.5); c.vials--; g.audio.sfx('injector', { pos: b.chestPos(new THREE.Vector3()), volume: 0.8 }); S.bark('care', true); stopCare(c); c.careCd = rand(11, 15); } return e.pos;
  }
  if (c.careCd <= 0 && c.vials > 0 && (COMBAT.has(b.state) || b.state === 'search' || b.state === 'alert')) {
    const near = P && b.visible && hdist(P.pos, b.pos) < 7, e = near ? null : S.escorts.filter((q) => q.alive && q.health.total < q.health.max * 0.6 && hdist(q.pos, b.pos) < 16 && Math.abs(q.pos.y - b.pos.y) < 2).sort((p, q) => p.health.total - q.health.total)[0]; if (e) { c.care = { e, t: 0, on: 0 }; return null; } c.careCd = 1;
  }
  if (c.back) { c.back.t -= dt; b.reactT = Math.max(b.reactT, 0.12); if (steer(b, c.st, c.back.x, c.back.z, 4.4, dt) || c.back.t <= 0) c.back = null; return null; }
  if (!COMBAT.has(b.state) || !b.lastSeen) return undefined;
  const L = b.lastSeen, d = hdist(L, b.pos), since = g.time - b.lastSeenT, live = b.target && b.target.alive !== false; if (!live) return undefined;
  // ---- somebody hides: green over the cover
  if (!b.visible && since > 1.0 && since < 11 && c.flaskCd <= 0 && d > 5 && d < 26) { c.flaskCd = rand(9, 13); if (windUp(g, b, c, 'gas', L)) { S.bark('gas', true); return L; } c.flaskCd = 2.5; }
  // ---- somebody comes: cold on the floor between the two, a few steps back, the others go round
  if (b.visible && d < 15 && d > 3.5 && c.coldCd <= 0) { const k = 0.72; c.coldCd = rand(12, 16); if (windUp(g, b, c, 'cold', { x: b.pos.x + (L.x - b.pos.x) * k, y: L.y, z: b.pos.z + (L.z - b.pos.z) * k })) { S.bark('cold', true); S.orderFlank(L, 1); return L; } c.coldCd = 3; }
  if (d < 7.5 && since < 1.5 && !(c.backCd > g.time)) { c.backCd = g.time + rand(7, 10); const p = spot(b, b.pos, Math.atan2(b.pos.x - L.x, b.pos.z - L.z), 7, 13); if (p) { c.back = { x: p.x, z: p.z, t: 3 }; return null; } }
  return undefined;
};
function stopCare(c) { if (c.care?.light) { c.care.light.parent?.remove(c.care.light); c.care.light.material.dispose(); } c.care = null; c.healing = false; }

// ---------------------------------------------------------------- what he carries: two tanks of brew with their hoses, flasks on the belt
function gear() {
  const L = [], dark = 0x1d1f1e, steel = 0x8f9692, brass = 0x9a7a34;
  L.push(piece(S3.box(0.34, 0.44, 0.05, 0.02), dark, 's', 0, 1.24, -0.205), piece(S3.box(0.38, 0.045, 0.06), 0x6d7370, 'm', 0, 1.06, -0.235), piece(S3.box(0.38, 0.045, 0.06), 0x6d7370, 'm', 0, 1.40, -0.235));
  for (const s of [1, -1]) {
    const x = 0.108 * s, z = -0.315, c = s > 0 ? GREEN : BLUE; L.push(piece(S3.cyl(0.072, 0.072, 0.36), c, 'g', x, 1.28, z), piece(S3.lathe([[0, 0], [0.084, 0], [0.088, 0.02], [0.088, 0.085], [0.078, 0.10], [0, 0.10]]), steel, 'm', x, 1.02, z), piece(S3.lathe([[0, 0.13], [0.022, 0.13], [0.026, 0.10], [0.070, 0.075], [0.088, 0.045], [0.088, 0], [0, 0]]), steel, 'm', x, 1.455, z));
    for (const y of [1.17, 1.29, 1.41]) L.push(piece(S3.tor(0.081, 0.0075), steel, 'm', x, y, z, Math.PI / 2)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; L.push(piece(S3.cyl(0.006, 0.006, 0.36, 8), steel, 'm', x + Math.cos(a) * 0.084, 1.28, z + Math.sin(a) * 0.084)); }
    L.push(piece(S3.cyl(0.018, 0.018, 0.045), brass, 'm', x, 1.605, z), piece(S3.tor(0.030, 0.006), 0x8a1f16, 's', x, 1.64, z, Math.PI / 2), piece(S3.tube([[x, 1.59, z], [x * 1.25, 1.625, z + 0.06], [x * 1.55, 1.565, -0.14], [x * 1.45, 1.49, 0.01], [x * 1.2, 1.36, 0.150], [x * 1.0, 1.22, 0.180]], 0.0125, 34), dark, 's'));
  } return L;
}
function belt() { const L = []; for (const [i, a] of [-0.95, -0.62, 0.62, 0.95].entries()) { const x = Math.sin(a) * 0.205, z = Math.cos(a) * 0.185, c = i % 2 ? BLUE : GREEN; L.push(piece(S3.lathe([[0, 0], [0.030, 0], [0.033, 0.01], [0.013, 0.062], [0, 0.062]]), c, 'g', x, 0.905, z), piece(S3.cyl(0.0125, 0.0125, 0.03), 0x9fb0ac, 'm', x, 0.98, z), piece(S3.cyl(0.015, 0.015, 0.016), 0x2a1d14, 's', x, 1.0, z), piece(S3.tor(0.031, 0.006), 0x3a2718, 's', x, 0.925, z, Math.PI / 2)); } return L; }

kitAdd({
  update(g, dt, dir) { void dt; for (const S of dir.squads) if (S.def.id === 'szr' && !S.boss._gear && S.boss.v?.rig) { S.boss._gear = true; wearProp(S.boss, B.spine2, gear(), { pack: { x: 0.19, y0: 1.02, y1: 1.60, z: -0.40 } }); wearProp(S.boss, B.pelvis, belt()); } },
  reset() { told = false; },
});

// ---------------------------------------------------------------- the squad
BOSSES.szr = {
  id: 'szr', map: 'facility', kind: 'b_suzuran', escortKind: 'e_suzuran', escorts: [2, 3], chance: 0.32, ai: 'brewer', look: 'brewer', voice: 0.92,
  title: '研究棟に残った薬剤師', en: 'THE LAST PHARMACIST', area: '研究棟1階', music: 0.96, leash: 30,
  spots: [{ x: 0, z: -34 }, { x: -13, z: -24 }, { x: 13, z: -24 }],
  onDeath(c) { if (c.wind) { free(c.wind.mesh); c.wind = null; } stopCare(c); },
  lines: {
    engage: ['面会の予約は……入っていませんね。', '検体が自分から歩いてきた。珍しい。', '深く吸って。……すぐ楽になります。'],
    gas: ['隠れても、空気は届きますよ。', '一瓶、処方しておきましょう。', '息を止めていられるのは、何秒ですか。'],
    cold: ['熱がありますね。冷やしましょう。', '足元にお気をつけて。零下百九十度です。', '動かないで。採血がしにくい。'],
    care: ['ほら、もう痛くない。立って。', '強心剤です。あと十分は動ける。', '私の許しなく死なないでください。'],
    spoiled: ['……貴重な一本を。', '処置中ですよ、行儀の悪い。'],
    leak: ['ああ、漏れてしまった。……吸わない方がいい。', '背中のものは、混ぜてはいけなかったのに。'],
    hurt: ['痛みは、ただの信号です。', '縫えば済む傷です。'],
    loss: ['助手が一人。……カルテは閉じておきます。', '間に合わなかったか。次の者、前へ。'],
  },
};
LOOT.szr = ({ put }) => {
  put('l_suzuran'); put('a_9ap', { count: Math.round(rand(40, 60)) }); put('cash', { count: Math.round(rand(40000, 90000)) }); put('m_surg2'); put(pick(['m_stim2', 'm_clear2', 'm_pain3'])); if (Math.random() < 0.5) put('m_kit');
  if (Math.random() < 0.3) put('kc_fac_bio'); if (Math.random() < 0.06) put('kc_fac_dir');   // 検体保管庫カード〈紫〉 / 所長室カード〈黒〉
};
