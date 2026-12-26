// ============================================================
// GREYZONE — 発破師「山鳴」 (灰沢ダム・資材置き場): the shot-firer who blasted the bed of this dam out of the mountain.
// Fighting style: he never holds a position and digs people out of theirs.
//  • Every few seconds he moves to another spot on an arc round his target; rush him and he throws a stick and falls back.
//  • Whoever hides gets two sticks of dynamite over the wall.
//  • 総発破 — once badly hurt he blows three whistles, and four seconds later three sticks follow each other.
// Nothing lies in wait on the ground: his mines were taken out (2026-12-26, asked for by the player).
// Registered like the squads in boss-roster.js; all of it runs from his AI.
// Debug: game.bosses.spawnSquad('ymn') on 灰沢ダム.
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
registerSfx('bl_whistle', {   // the shot-firer's warning: three long blasts on a pea whistle
  prio: 4, reverb: 0.5, gain: 0.95, vary: 0, ref: 45,
  fn(v, t) { for (let k = 0; k < 3; k++) for (const [f, g] of [[2480, 0.2], [2630, 0.13], [4960, 0.04]]) v.tone(t + k * 0.95, { type: 'sine', f, f2: f * 1.02, a: 0.03, hold: 0.55, d: 0.12, g }); v.nb(t, { type: 'bandpass', f: 2600, q: 3, a: 0.05, hold: 2.3, d: 0.3, g: 0.05 }); },
});

// ---------------------------------------------------------------- dynamite
const STICK = { blast: 104, blastR: 5.6, fragR: 14, fragDmg: 16, fragPen: 12 };
const hdist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
let MATS = null;
const mats = () => (MATS ||= { bag: new THREE.MeshStandardMaterial({ color: 0x4a4a34, roughness: 0.95 }), stick: new THREE.MeshStandardMaterial({ color: 0x8a2f22, roughness: 0.8 }), black: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5, metalness: 0.3 }), wire: new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.6 }) });
/** A bundle of sticks tied together: what flies. */
function bundle(n = 5) {
  const M = mats(), g = new THREE.Group(), geo = new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8); for (let i = 0; i < n; i++) { const a = (i / Math.max(1, n - 1)) * 6.283, m = new THREE.Mesh(geo, M.stick); m.position.set(i ? Math.cos(a) * 0.036 : 0, 0, i ? Math.sin(a) * 0.036 : 0); m.castShadow = true; g.add(m); }
  for (const y of [-0.05, 0.05]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.016, 10, 1, true), M.black); r.position.y = y; g.add(r); } const f = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 5), M.wire); f.position.y = 0.14; f.rotation.z = 0.4; g.add(f); return g;
}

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
  c.stickCd = (c.stickCd ?? rand(5, 8)) - dt; c.dropCd = (c.dropCd ?? 4) - dt; c.moveCd = (c.moveCd ?? rand(6, 9)) - dt; c.sticks = c.sticks ?? 8;
  // ---- 総発破
  if (!c.all && b.health.total < b.health.max * 0.45) {
    c.all = true; c.allT = 4; c.run = null; g.audio.sfx('bl_whistle', { pos: new THREE.Vector3(b.pos.x, b.pos.y + 1.7, b.pos.z), volume: 1 }); S.bark('fire', true);
    if (b.target === g.player || hdist(b.pos, g.player.pos) < 60) g.hud.toast?.('笛が三度鳴った — 総発破だ。じっとしているな、動け', 'warn');
    for (const P of Object.values(b.health.parts)) P.hp = Math.min(P.max, P.hp + P.max * 0.18); b.health.bleeding = false; const p = spot(b, b.pos, Math.atan2(b.pos.x - g.player.pos.x, b.pos.z - g.player.pos.z), 9, 15); if (p) c.run = { x: p.x, z: p.z, t: 4 };
  }
  if (c.allT > 0 && (c.allT -= dt) <= 0) { c.volley = 3; c.volleyT = 0; c.moveCd = 0; }
  if (c.volley > 0 && (c.volleyT -= dt) <= 0) { c.volley--; c.volleyT = 0.85; if (b.lastSeen && g.time - b.lastSeenT < 15) throwStick(g, b, { x: b.lastSeen.x + rand(-2, 2), y: b.lastSeen.y, z: b.lastSeen.z + rand(-2, 2) }, 2.6); }
  if (c.run) {        // falling back: no shooting over the shoulder
    c.run.t -= dt; b.reactT = Math.max(b.reactT, 0.15); if (steer(b, c.st, c.run.x, c.run.z, 5.0, dt) || c.run.t <= 0) c.run = null; return null;
  }
  if (!COMBAT.has(b.state) || !b.lastSeen) return undefined;
  const T = b.target && b.target.alive !== false ? b.target : null, since = g.time - b.lastSeenT, d = hdist(b.lastSeen, b.pos), away = Math.atan2(b.pos.x - b.lastSeen.x, b.pos.z - b.lastSeen.z);
  // ---- too close: a stick between him and the other, and gone
  if (d < 9.5 && since < 1.5 && c.dropCd <= 0) {
    if (c.sticks > 0 && throwStick(g, b, b.lastSeen, 2.4)) { c.sticks--; S.bark('drop', true); } c.dropCd = rand(8, 11); const p = spot(b, b.pos, away, 10, 17) || spot(b, b.pos, away + 1.6, 9, 14); if (p) c.run = { x: p.x, z: p.z, t: 4.6 }; c.moveCd = rand(7, 10); return null;
  }
  // ---- somebody hides: two sticks, one after the other
  if (c.second && (c.second.t -= dt) <= 0) { throwStick(g, b, c.second, 2.5); c.second = null; }
  if (!b.visible && since > 1.1 && since < 12 && c.stickCd <= 0 && c.sticks > 0 && d > 6.5 && d < 32) {
    if (throwStick(g, b, b.lastSeen, 2.7)) { c.sticks--; c.stickCd = rand(11, 16); S.bark('stick', true); c.second = { x: b.lastSeen.x + rand(-2.5, 2.5), y: b.lastSeen.y, z: b.lastSeen.z + rand(-2.5, 2.5), t: 0.9 }; S.suppressT = Math.max(S.suppressT, 2.5); return null; } c.stickCd = 2.5;
  }
  // ---- never twice from the same place: take the next position on an arc round the target
  if (c.moveCd <= 0 && d > 8) {
    const side = Math.random() < 0.5 ? 1 : -1, p = spot(b, b.lastSeen, away + side * rand(0.6, 1.2), Math.max(11, d * 0.75), Math.max(15, Math.min(26, d * 1.05)));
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
    engage: ['誰の現場に入ったと思っとる。', '発破場に見学者はいらん。……伏せてろ。', '頭の上に気を付けな。……もう遅いか。'],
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
