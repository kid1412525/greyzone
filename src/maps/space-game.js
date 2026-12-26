// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: items, keycards, loot tables, guard posts, boss 「月蝕」.
// Registered on import (before any profile loads); imported by space.js. Quests: src/tasks.js, extracts: src/extract-rules.js.
// ============================================================
import * as THREE from 'three';
import { ITEMS, LOOT_TABLES } from '../items.js';
import { deriveSafeTable } from '../keys.js';
import { POSTS } from '../guard-posts.js';
import { KINDS } from '../bots.js';
import { BOSSES, AI, LOOKS, LOOT, BOSS_BAG, COMBAT, CALM } from '../bosses.js';
import { BOSS_KINDS } from '../goals.js';
import { newItem } from '../inventory.js';
import { resolveHit } from '../combat.js';
import { registerSfx } from '../audio.js';
import { clamp, rand, pick } from '../utils.js';

// ------------------------------------------------------------------ items
const NEW = {
  l_moonrock: { name: '月の石（玄武岩）', short: '月の石', type: 'loot', w: 1, h: 1, price: 105000, price0: 68000, color: '#8d8a83', desc: '灰ノ海の溶岩が冷えて固まった黒い玄武岩。細かい気泡の跡が残る。地球では研究者も収集家も値を惜しまない。' },
  l_moonice: { name: '月氷の試料筒', short: '月氷', type: 'loot', w: 1, h: 2, price: 290000, price0: 145000, color: '#9fd0e6', desc: '採掘クレーターの永久影から掘り出した氷の柱。断熱筒の中で40億年ぶんの塵ごと凍っている。' },
  l_he3: { name: 'ヘリウム3 セル', short: 'He-3', type: 'loot', w: 1, h: 2, price: 920000, price0: 460000, color: '#d9a441', desc: '月の砂を焼いて集めたヘリウム3の高圧セル。核融合炉の燃料として、この1本で街ひとつが一晩明るくなる。' },
  l_spacefood: { name: '宇宙食パック', short: '宇宙食', type: 'loot', w: 1, h: 1, price: 9000, color: '#c9cdd0', desc: '銀色の袋に入った凍結乾燥の五目ご飯。湯を入れる口が付いている。味は悪くない、と前の持ち主の走り書き。' },
  l_visor: { name: '金蒸着バイザー', short: 'バイザー', type: 'loot', w: 2, h: 1, price: 184000, price0: 92000, color: '#d9a03a', desc: '船外活動ヘルメットの遮光バイザー。薄い金の膜が太陽の熱線を跳ね返す。傷ひとつない品は珍しい。' },
  l_gesshoku: { name: '「月蝕」の黒いバイザー', short: '月蝕', type: 'loot', w: 2, h: 2, price: 1200000, price0: 480000, bossOnly: true, color: '#2a2430', desc: '船外重装兵「月蝕」の遮光バイザー。内側に、地球が太陽を隠した瞬間の赤い輪が焼き付いている。【ボス限定】' },
  bp_gesshoku: { name: '生命維持背嚢「月蝕」', short: '月蝕背嚢', type: 'backpack', gw: 8, gh: 8, w: 3, h: 3, price: 2100000, look: 'carbon', color: '#3a3344', noTrade: true, bossOnly: true, desc: '「月蝕」が背負っていた船外活動用の生命維持装置を、物入れに改造したもの。酸素瓶の跡がそのまま仕切りになっている。【ボス限定】' },
  kc_sp_med: { name: '薬品庫カード〈青〉', short: '青カード', type: 'key', card: true, map: 'space', tier: 1, w: 1, h: 1, uses: 200, price: 190000, buyMul: 2.2, opens: 'sp_drug', opensName: '薬品庫', area: '宇宙基地 医務室', color: '#3f7fc0', desc: '宇宙基地の医務室の奥、薬品庫のカード。放射線障害の治療薬から刺激剤まで、地球から運んだままの箱が並ぶ。' },
  kc_sp_vault: { name: '試料保管庫カード〈黄〉', short: '黄カード', type: 'key', card: true, map: 'space', tier: 2, w: 1, h: 1, uses: 160, price: 560000, buyMul: 2.2, opens: 'sp_vault', opensName: '試料保管庫', area: '宇宙基地 研究棟', color: '#d8b030', desc: '研究棟の試料保管庫のカード。月の石、氷の試料、そしてヘリウム3。研究員は金庫にも何かを隠したらしい。' },
  kc_sp_cmd: { name: '司令官室カード〈赤〉', short: '赤カード', type: 'key', card: true, map: 'space', tier: 3, w: 1, h: 1, uses: 100, price: 1700000, buyMul: 2.2, opens: 'sp_command', opensName: '司令官室', area: '宇宙基地 管制棟2階', color: '#c03030', desc: '管制棟2階、最後の基地司令官の部屋のカード。最高機密金庫と、地球へ送られなかった記録が残っている。' },
};
for (const [id, d] of Object.entries(NEW)) if (!ITEMS[id]) ITEMS[id] = d;

// where they turn up: keycards on every map (other maps at a third, high-rate.js); lunar goods only here (space.js swaps the tables)
const DROPS = { jacket: [['kc_sp_med', 0.1]], filing: [['kc_sp_med', 0.26], ['kc_sp_vault', 0.05]], medcase: [['kc_sp_med', 0.08]], computer: [['kc_sp_vault', 0.06], ['kc_sp_cmd', 0.018]], safe: [['kc_sp_vault', 0.18], ['kc_sp_cmd', 0.045]] };
for (const [t, l] of Object.entries(DROPS)) if (LOOT_TABLES[t]) for (const e of l) if (!LOOT_TABLES[t].items.some((x) => x[0] === e[0])) LOOT_TABLES[t].items.push(e);
/** Ordinary table + lunar goods, under a new id (used by the containers of this map). */
const LUNAR = { crate: [['l_spacefood', 4], ['l_moonrock', 1.6], ['l_visor', 0.5]], toolbox: [['l_moonrock', 0.8], ['l_he3', 0.10]], filing: [['l_moonrock', 0.8]], jacket: [['l_spacefood', 3], ['l_moonrock', 0.7]], safe: [['l_he3', 1.2], ['l_moonice', 1.4], ['l_moonrock', 2]], military: [['l_visor', 0.6]], computer: [['l_he3', 0.12]], medcase: [['l_spacefood', 0.8]] };
export function lunarTables() { for (const [t, l] of Object.entries(LUNAR)) { const b = LOOT_TABLES[t], id = 'sp_' + t; if (b && !LOOT_TABLES[id]) LOOT_TABLES[id] = { ...b, items: [...b.items, ...l] }; } deriveSafeTable('sp_safe2', { name: '試料保管庫の金庫', redMul: 1.4, cards: [['kc_sp_cmd', 0.32]] }); const s = LOOT_TABLES.sp_safe2; if (s && !s.items.some((e) => e[0] === 'l_he3')) s.items.push(['l_he3', 5], ['l_moonice', 5]); if (!LOOT_TABLES.sp_sample) LOOT_TABLES.sp_sample = { name: '試料ケース', gw: 3, gh: 3, rolls: [2, 4], items: [['l_moonrock', 8], ['l_moonice', 5], ['l_he3', 1.6], ['l_docs', 2], ['l_hdd', 2], ['l_lens', 2]] }; }

// ------------------------------------------------------------------ guard posts (floors the ground nav can't reach)
{ const N = Math.PI, S = 0, E = Math.PI / 2, W = -Math.PI / 2, F2 = 4.4, RF = 9.2, B1 = -6;
  POSTS.space = [
    { x: -8, y: F2, z: -49.8, yaw: N, to: { x: 6, z: -49.8 }, kind: 'drifter', p: 0.7 }, { x: 12.8, y: F2, z: -52.5, yaw: W, kind: 'guard', p: 0.55, arc: 0.9 }, { x: 10.5, y: F2, z: -41.2, yaw: W, kind: 'drifter', p: 0.45 }, { x: 0, y: RF, z: -55.8, yaw: N, to: { x: 9, z: -55.8 }, kind: 'guard', p: 0.5, arc: 1.2 },
    { x: -9.6, y: 2.35, z: 101, yaw: E, kind: 'drifter', p: 0.5, arc: 1.2 }, { x: 42, y: 3.6, z: 30.4, yaw: S, kind: 'drifter', p: 0.45, arc: 1.2 }, { x: 12, y: B1, z: 48, yaw: W, kind: 'guard', p: 0.4, arc: 0.9 },
  ]; void S; }

// ------------------------------------------------------------------ boss: 船外重装兵「月蝕」
Object.assign(KINDS, {
  b_gesshoku: { name: '船外重装兵「月蝕」', faction: 'scav', hp: 2.6, aim: 0.024, react: [0.18, 0.34], view: 78, color: 0x2a2731, pants: 0x211f27, head: 0x15131a, weapons: [['w_lm556', 1]], armor: [['ar_elite', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_556ap', hat: 'helmet', burst: [5, 10], courage: 1, boss: true },
  e_gesshoku: { name: '月蝕の船外班', faction: 'scav', hp: 1.3, aim: 0.029, react: [0.25, 0.48], view: 58, color: 0xb9b6ae, pants: 0xa5a29a, head: 0x2a2620, weapons: [['w_kr556', 3], ['w_g36c', 2], ['w_br762', 1], ['w_vector', 1]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_ball', 1], ['hm_heavy', 1]], hat: 'helmet', burst: [2, 5], courage: 0.92 },
});
BOSS_KINDS.b_gesshoku = '月蝕'; BOSS_BAG.gsk = 'bp_gesshoku';
registerSfx('sp_jet', { prio: 4, reverb: 0.1, gain: 1.0, vary: 0.05, ref: 10, fn(v, t, p) { v.nb(t, { type: 'lowpass', f: 1800 * p, f2: 500, sweep: 0.9, a: 0.02, d: 0.95, g: 0.7 }); v.nb(t, { f: 2600 * p, q: 1.2, a: 0.02, d: 0.6, g: 0.22 }); } });
registerSfx('sp_slam', { prio: 4, reverb: 0.2, gain: 1.2, vary: 0.05, ref: 12, fn(v, t, p) { v.tone(t, { f: 74 * p, f2: 32, a: 0.001, d: 0.5, g: 0.9 }); v.nb(t, { type: 'lowpass', f: 700, a: 0.001, d: 0.35, g: 0.7 }); } });

/** EVA suit look: life-support pack, bubble helmet with a visor, hoses. The boss is black with a red corona ring. */
LOOKS.eva = function lookEva(b, isBoss, { m, add }) {
  const { torso, head, arms, legs } = b.m, cloth = m(isBoss ? 0x2a2731 : 0xc2bfb6, 0.85), hard = m(isBoss ? 0x1b1920 : 0xd8d6cf, 0.45, 0.15), dark = m(0x17181b, 0.5, 0.3), gold = m(isBoss ? 0x0d0b10 : 0xc08a2a, 0.12, 0.95), acc = m(isBoss ? 0xb3261e : 0xc8601c, 0.6);
  if (isBoss) b.m.root.scale.setScalar(1.14);
  add(head, 'sph', hard, 0.40, 0.40, 0.42, 0, 0.03, -0.02); add(head, 'sph', gold, 0.33, 0.30, 0.30, 0, 0.03, 0.075); add(head, 'cyl', dark, 0.34, 0.05, 0.34, 0, -0.17, 0);
  if (isBoss) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 36), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.35, 0.12), toneMapped: false })); ring.position.set(0, 0.03, 0.205); head.add(ring); } else add(head, 'box', acc, 0.05, 0.42, 0.05, 0, 0.05, -0.02);
  add(torso, 'box', hard, 0.46, 0.44, 0.34, 0, 0.34, 0.02); add(torso, 'box', dark, 0.24, 0.17, 0.09, 0, 0.32, 0.215); for (let i = 0; i < 3; i++) add(torso, 'cyl', acc, 0.035, 0.03, 0.035, -0.07 + i * 0.07, 0.35, 0.27, Math.PI / 2);
  add(torso, 'box', hard, 0.50, 0.74, 0.27, 0, 0.36, -0.30); add(torso, 'box', dark, 0.34, 0.06, 0.03, 0, 0.62, -0.445); add(torso, 'box', acc, 0.50, 0.05, 0.275, 0, 0.16, -0.30); for (const s of [1, -1]) { add(torso, 'cyl', dark, 0.07, 0.34, 0.07, 0.17 * s, 0.02, 0.18, 0.5); add(torso, 'sph', cloth, 0.22, 0.24, 0.22, 0.26 * s, 0.50, 0.02); if (isBoss) { add(torso, 'cyl', dark, 0.13, 0.22, 0.13, 0.19 * s, -0.08, -0.33); add(torso, 'cyl', acc, 0.10, 0.03, 0.10, 0.19 * s, -0.20, -0.33); } }
  for (const l of legs) { add(l.thigh, 'cyl', cloth, 0.21, 0.40, 0.21, 0, -0.21, 0); add(l.thigh, 'sph', cloth, 0.20, 0.18, 0.21, 0, -0.44, 0.01); add(l.shin, 'cyl', cloth, 0.19, 0.36, 0.19, 0, -0.20, 0); add(l.shin, 'box', dark, 0.17, 0.13, 0.31, 0, -0.41, 0.05); add(l.shin, 'cyl', acc, 0.20, 0.025, 0.20, 0, -0.06, 0); }
  add(arms, 'cyl', cloth, 0.155, 0.44, 0.155, -0.22, -0.05, 0.16, 1.25); add(arms, 'cyl', cloth, 0.15, 0.46, 0.15, 0.12, -0.04, 0.3, 1.35, 0, -0.6); add(arms, 'cyl', acc, 0.165, 0.04, 0.165, -0.22, -0.02, 0.06, 1.25); 
};
/** Everybody else on the site wears a suit too: salvagers in patched orange, mercenaries in dark blue. */
const SUIT = { scav: [0x9a5a2c, 0xc9c5ba, 0x2f5f86], pmc: [0x343d4c, 0x59626e, 0xb3261e], player: [0xcfd2d2, 0xe4e6e6, 0x3f7a4c] };
const GEO = { box: new THREE.BoxGeometry(1, 1, 1), sph: new THREE.SphereGeometry(0.5, 14, 10), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12) }, MM = new Map();
const mm = (c, r = 0.85, t = 0) => { const k = `${c}:${r}:${t}`; if (!MM.has(k)) MM.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: t })); return MM.get(k); };
const part = (p, g, m, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(GEO[g], m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; p.add(o); };
export function suitUp(b) {
  if (b._suit || !b.m?.torso) return; b._suit = true; if (b.K?.boss || b.escortOf || /gesshoku/.test(b.kind)) return; const [c0, c1, c2] = SUIT[b.faction] || SUIT.scav, cloth = mm(c0), hard = mm(c1, 0.5, 0.1), acc = mm(c2, 0.6), dark = mm(0x17181b, 0.5, 0.3), gold = mm(0xb07a24, 0.14, 0.95), { torso, head, arms, legs, hat, skin } = b.m; if (hat) hat.visible = false; if (skin) skin.visible = false;
  part(head, 'sph', hard, 0.37, 0.37, 0.39, 0, 0.03, -0.02); part(head, 'sph', gold, 0.31, 0.27, 0.28, 0, 0.03, 0.07); part(head, 'cyl', dark, 0.32, 0.05, 0.32, 0, -0.16, 0); part(head, 'box', acc, 0.045, 0.39, 0.05, 0, 0.05, -0.02);
  part(torso, 'box', hard, 0.42, 0.62, 0.22, 0, 0.36, -0.27); part(torso, 'box', dark, 0.28, 0.05, 0.03, 0, 0.58, -0.385); part(torso, 'box', acc, 0.42, 0.045, 0.225, 0, 0.18, -0.27); part(torso, 'box', dark, 0.20, 0.13, 0.07, 0, 0.27, 0.19); for (const s of [1, -1]) { part(torso, 'sph', cloth, 0.21, 0.22, 0.21, 0.25 * s, 0.50, 0.02); part(torso, 'cyl', dark, 0.055, 0.32, 0.055, 0.15 * s, 0.05, 0.17, 0.5); }
  for (const l of legs) { part(l.thigh, 'cyl', cloth, 0.20, 0.40, 0.20, 0, -0.21, 0); part(l.thigh, 'sph', cloth, 0.19, 0.17, 0.20, 0, -0.44, 0.01); part(l.shin, 'cyl', cloth, 0.18, 0.36, 0.18, 0, -0.20, 0); part(l.shin, 'box', dark, 0.16, 0.12, 0.30, 0, -0.41, 0.05); part(l.shin, 'cyl', acc, 0.19, 0.022, 0.19, 0, -0.08, 0); }
  part(arms, 'cyl', cloth, 0.145, 0.42, 0.145, -0.22, -0.05, 0.16, 1.25); part(arms, 'cyl', cloth, 0.14, 0.44, 0.14, 0.12, -0.04, 0.3, 1.35, 0, -0.6); part(arms, 'cyl', acc, 0.155, 0.035, 0.155, -0.22, -0.02, 0.06, 1.25);
}
const hd = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** 月蝕: walks in like a tank, and every few seconds fires the pack jets: a long low-gravity leap that ends beside its target with a ground slam. */
AI.eva = function aiEva(c, b, dt, tgt) {
  const S = c.squad, g = b.game, W = g.world; b.wantCrouch = false; if (b.state === 'cover') b.setState('combat'); c.jetCd = (c.jetCd ?? rand(5, 8)) - dt; const T = b.target && b.target.alive !== false ? b.target : null;
  if (!c.angry && b.health.total < b.health.max * 0.42) { c.angry = true; for (const P of Object.values(b.health.parts)) P.hp = Math.min(P.max, P.hp + P.max * 0.22); b.health.bleeding = false; S.bark('retreat', true); for (let i = 0; i < 3; i++) g.throwables?.spawn('t_smoke', b.chestPos(new THREE.Vector3()), new THREE.Vector3(rand(-2, 2), 2, rand(-2, 2)), b, 0.2); c.jetCd = 0.4; }
  // ---- in flight
  if (c.leap) { const L = c.leap; L.t += dt; const dx = L.x - b.pos.x, dz = L.z - b.pos.z, d = Math.hypot(dx, dz), left = Math.max(0.15, L.T - L.t); b.moveDir = d > 0.4 ? { x: dx / d, z: dz / d, speed: Math.min(16, d / left) } : null; if (L.t < 0.5 && g.effects?.norm) for (let i = 0; i < 3; i++) g.effects.norm.spawn(b.pos.x + rand(-0.3, 0.3), b.pos.y + 0.7, b.pos.z + rand(-0.3, 0.3), rand(-0.7, 0.7), rand(-5, -2), rand(-0.7, 0.7), 1, 0.82, 0.6, 0.6, rand(0.15, 0.35), 0.12, 0.4, 0, 1);
    if (L.t > 0.35 && (Math.abs(b.vel.y) < 0.01 || L.t > L.T + 1.2)) { c.leap = null; c.jetCd = c.angry ? rand(5, 8) : rand(9, 14); slam(g, b); } return T ? T.pos : undefined; }
  if (!COMBAT.has(b.state) || !b.lastSeen) return undefined; if (!c.met) { c.met = true; if (T) { let n = 0; for (const o of g.bots.bots) { if (n >= 4) break; if (!o.alive || o === b || o.escortOf || o.K?.faction !== 'scav' || !CALM.has(o.state) || hd(o.pos, b.pos) > 60 || !o.hostileTo(T)) continue; o.hear({ ...b.lastSeen }, 999, T); n++; } } }
  // ---- jets: only where the gravity plates are off and nothing is overhead
  const goal = b.lastSeen, D = hd(goal, b.pos), low = (W.gravityAt?.(b.pos) ?? 13) < 6;
  if (low && c.jetCd <= 0 && D > 9 && D < 46 && !g.phys.raycast(b.pos.x, b.pos.y + 1.2, b.pos.z, 0, 1, 0, 7)) { const a = Math.atan2(b.pos.x - goal.x, b.pos.z - goal.z) + rand(0.7, 1.5) * (Math.random() < 0.5 ? 1 : -1), nav = b.mgr.nav, k = nav.nearestWalkable(goal.x + Math.sin(a) * 4.2, goal.z + Math.cos(a) * 4.2, 4); if (k >= 0) { const p = nav.center(k), G = W.gravityAt(b.pos), vy = clamp(3.4 + D * 0.085, 4.2, 6.8); c.leap = { x: p.x, z: p.z, t: 0, T: 2 * vy / G }; b.vel.y = vy; b.pos.y += 0.06; b.path = null; g.audio.sfx('sp_jet', { pos: b.chestPos(new THREE.Vector3()), volume: 1 }); S.bark('leap', true); return goal; } c.jetCd = 2; }
  // ---- otherwise: keep walking and firing at the last known spot
  const since = g.time - b.lastSeenT; if (b.state === 'combat' && !b.visible && since > 0.3 && since < 4 && b.reloadT <= 0 && b.weapon.loaded > 0 && T) { b.tryShoot(0, { x: goal.x + rand(-1, 1), y: goal.y + rand(-0.3, 0.6), z: goal.z + rand(-1, 1) }); return goal; } void tgt; return undefined;
};
function slam(g, b) { g.audio.sfx('sp_slam', { pos: b.pos.clone(), volume: 1 }); const E = g.effects?.norm; if (E) for (let i = 0; i < 46; i++) { const a = rand(0, 6.28), v = rand(2.5, 6.5); E.spawn(b.pos.x + Math.cos(a) * 0.4, b.pos.y + 0.12, b.pos.z + Math.sin(a) * 0.4, Math.cos(a) * v, rand(0.4, 1.8), Math.sin(a) * v, 0.62, 0.60, 0.56, 0.34, rand(0.7, 1.4), 0.3, 1.1, 1.6, 1.5); } const P = g.player, d = Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z); if (Math.abs(P.pos.y - b.pos.y) < 2.2 && d < 5.2) { g.camShake?.(0.7 * (1 - d / 6)); if (d < 3.4 && b.hostileTo(P) && !P.dead) { P.health.damage(Math.random() < 0.5 ? 'legL' : 'legR', 16 * (1 - d / 4.4)); const k = 5.5 * (1 - d / 4.4) / Math.max(d, 0.4); P.vel.x += (P.pos.x - b.pos.x) * k; P.vel.z += (P.pos.z - b.pos.z) * k; P.vel.y = Math.max(P.vel.y, 2.2); } } void resolveHit; }

BOSSES.gsk = {
  id: 'gsk', map: 'space', kind: 'b_gesshoku', escortKind: 'e_gesshoku', escorts: [2, 3], chance: 0.32, ai: 'eva', look: 'eva', voice: 0.62, title: '月面の船外重装兵', en: 'LUNAR EVA JUGGERNAUT', area: '格納庫と着陸場', music: 0.8, leash: 46,
  spots: [{ x: 43, z: -52 }, { x: 30, z: -74 }, { x: 14, z: -84 }, { x: 78, z: 30 }],
  lines: { engage: ['空気の無い場所で、叫んでも届かんぞ。', '影に入れ。……そこが、お前の墓だ。', '侵入者。酸素の無駄だ。'], leap: ['跳ぶぞ。', '上を見ろ。', '逃げ場は無い。'], hurt: ['気密、保持。', '擦り傷だ。塞がる。'], retreat: ['予備の酸素に切り替える。……まだ動ける。', '蝕は、まだ終わらん。'], loss: ['船外班、一名消失。', '……呼吸が一つ減ったか。'] },
};
LOOT.gsk = function lootGesshoku({ put }) { put('l_gesshoku'); put('a_556ap', { count: Math.round(rand(50, 80)) }); put('cash', { count: Math.round(rand(50000, 110000)) }); put('l_he3'); put('m_surg'); put(pick(['l_moonice', 'l_visor', 'l_moonrock'])); if (Math.random() < 0.32) put('kc_sp_vault'); if (Math.random() < 0.12) put('kc_sp_cmd'); void newItem; };
export const SPACE_BOSS = 'gsk';
