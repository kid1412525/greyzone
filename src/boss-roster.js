// ============================================================
// GREYZONE — more boss squads (one per map), each with its own fighting style.
// Registered into src/bosses.js (BOSSES / KINDS / AI / LOOKS / LOOT) and driven by the same
// Squad / BossCtl / EscortCtl machinery (banner, barks, killcam names, escorts avenging…).
//   kng 重装兵「金剛」 (旧第七物流区画・軍駐屯地) — juggernaut: class-6 suit + face shield, drum-fed auto
//        shotgun; walks straight at you, never takes cover, suppresses where you were, one combat stim.
//   hsm 狙撃手「氷雨」 (北方研究施設・研究棟屋上) — laser sniper: paints the target with a red laser
//        (warning + HUD alert) for ~1.5 s before every shot, then relocates along the roof ring.
//        Two guards hold the roof stair exits, one patrols the building front.
//   obr 狩人「朧」   (霧ヶ崎旧市街・寺／墓地) — stalker: hears far, approaches from behind / the flank,
//        suppressed SMG, smoke to close the distance, flashbang before the rush, knife at contact,
//        smoke-and-fade when badly hurt.
// Also: boss music (drum ostinato while a boss fights the player), laser lock HUD warning, loot.
// Debug: game.bosses.spawnSquad('kng' | 'hsm' | 'obr') on the matching map (see README).
// ============================================================
import * as THREE from 'three';
import { KINDS } from './bots.js';
import { BOSSES, AI, LOOKS, LOOT, BOSS_BAG, steer, atEdge, COMBAT, CALM } from './bosses.js';
import { BOSS_KINDS } from './goals.js';
import { DECK, inShip } from './maps/harbor.js';   // 灰浦港: the stranded freighter's deck
import { ITEMS } from './items.js';
import { newItem } from './inventory.js';
import { resolveHit } from './combat.js';
import { registerSfx } from './audio.js';
import { clamp, damp, rand, pick, glowTexture } from './utils.js';

// ---------------------------------------------------------------- kinds
Object.assign(KINDS, {
  b_kongo: {
    name: '重装兵「金剛」', faction: 'scav', hp: 3.2, aim: 0.032, react: [0.15, 0.3], view: 50, color: 0x3b4030, pants: 0x2c3024, head: 0x7a5e4a,
    weapons: [['w_kongo', 1]], armor: [['ar_fortress', 1]], helmet: [['hm_kongo', 1]], ammo: 'a_12fl',
    hat: 'helmet', burst: [3, 6], courage: 1, boss: true,
  },
  e_kongo: {
    name: '金剛の随伴兵', faction: 'scav', hp: 1.3, aim: 0.028, react: [0.25, 0.5], view: 55, color: 0x434835, pants: 0x31352a, head: 0x8a6c55,
    weapons: [['w_lm556', 2], ['w_br762', 2], ['w_kr556', 2]], armor: [['ar_heavy', 1], ['ar_assault', 2]], helmet: [['hm_heavy', 1], ['hm_ball', 2]],
    hat: 'helmet', burst: [4, 8], courage: 0.95,
  },
  b_hisame: {
    name: '狙撃手「氷雨」', faction: 'scav', hp: 1.5, aim: 0.004, react: [0.3, 0.5], view: 170, color: 0xd6dadb, pants: 0xc2c6c6, head: 0x9a7a62,
    weapons: [['w_hisame', 1]], glass: true, armor: [['ar_elite', 1]], helmet: [['hm_ball', 1]], ammo: 'a_84hyb',
    hat: 'hood', burst: [1, 1], courage: 0.8, boss: true,
  },
  e_hisame: {
    name: '氷雨の護衛', faction: 'scav', hp: 1.2, aim: 0.026, react: [0.3, 0.55], view: 62, color: 0xcfd3d2, pants: 0xb4b8b7, head: 0x8a6c55,
    weapons: [['w_kr556', 3], ['w_mr762', 2], ['w_br762', 1]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_ball', 2], ['hm_heavy', 1]],
    hat: 'helmet', burst: [2, 4], courage: 0.9,
  },
  b_oboro: {
    name: '狩人「朧」', faction: 'scav', hp: 1.6, aim: 0.022, react: [0.12, 0.25], view: 46, color: 0x1c1d22, pants: 0x17181c, head: 0x8a6c55,
    weapons: [['w_oboro', 1]], armor: [['ar_elite', 1]], helmet: [[null, 1]], ammo: 'a_9ss',
    hat: 'hood', burst: [4, 8], courage: 0.9, boss: true,
  },
  e_oboro: {
    name: '朧の影', faction: 'scav', hp: 1.15, aim: 0.03, react: [0.25, 0.45], view: 46, color: 0x25262b, pants: 0x1c1d21, head: 0x8a6c55,
    weapons: [['w_vk5', 3], ['w_rx9', 2]], armor: [['ar_patrol', 1], ['ar_plate', 1]], helmet: [[null, 2], ['hm_bump', 1]], ammo: 'a_9ap',
    hat: 'hood', burst: [3, 6], courage: 0.85,
  },
  b_kuroshio: {
    name: '密輸船長「黒潮」', faction: 'scav', hp: 2.1, aim: 0.02, react: [0.18, 0.35], view: 70, color: 0x1b2433, pants: 0x161b24, head: 0x8f6f58,
    weapons: [['w_mk20', 1]], armor: [['ar_elite', 1]], helmet: [[null, 1]], ammo: 'a_762ap',
    hat: 'cap', burst: [3, 5], courage: 1, boss: true,
  },
  e_kuroshio: {
    name: '黒潮の甲板員', faction: 'scav', hp: 1.25, aim: 0.03, react: [0.25, 0.5], view: 52, color: 0xc9a227, pants: 0x2a2f36, head: 0x8a6c55,
    weapons: [['w_m1014', 2], ['w_vector', 2], ['w_g36c', 2], ['w_br762', 1]], armor: [['ar_plate', 2], ['ar_assault', 1]], helmet: [['hm_bump', 2], [null, 1]],
    hat: 'hood', burst: [3, 6], courage: 0.92,
  },
});
BOSS_KINDS.b_kuroshio = '黒潮';     // goals / achievements / seasons count him as a boss kind
BOSS_BAG.kur = 'bp_kuroshio';       // his own red-tier backpack (items.js)

// ---------------------------------------------------------------- sounds
registerSfx('boss_drum', {   // one bar of a taiko-like ostinato (UI bus) — boss music while a boss fights the player
  prio: 3, ui: true, gain: 0.5, vary: 0,
  fn(v, t, p) {
    const hit = (dt, g, f = 62) => {
      v.tone(t + dt, { f: f * p, f2: f * 0.55 * p, a: 0.003, d: 0.42, g });
      v.nb(t + dt, { type: 'lowpass', f: 380, q: 0.8, a: 0.002, d: 0.16, g: g * 0.55 });
    };
    hit(0, 0.62); hit(0.55, 0.34); hit(0.82, 0.3); hit(1.1, 0.7, 54); hit(1.65, 0.4); hit(1.92, 0.28, 70);
    const lp = v.filter('lowpass', 520, 0.9); lp.connect(v.out);
    for (const [f, det] of [[41.2, 0], [43.65, 6]]) v.tone(t, { type: 'sawtooth', f: f * p, a: 0.5, hold: 0.9, d: 0.8, g: 0.07, detune: det, dest: lp });
  },
});
registerSfx('laser_lock', {   // sniper laser acquisition chirp (UI bus)
  prio: 4, ui: true, gain: 0.35, vary: 0,
  fn(v, t) {
    v.tone(t, { type: 'square', f: 2300, a: 0.002, d: 0.06, g: 0.18 });
    v.tone(t + 0.11, { type: 'square', f: 2900, a: 0.002, d: 0.09, g: 0.2 });
  },
});

registerSfx('hb_horn', {   // 第八灰浦丸's steam whistle: two long blasts that carry over the whole port
  prio: 4, reverb: 0.5, gain: 0.9, vary: 0, ref: 60,
  fn(v, t) {
    const lp = v.filter('lowpass', 900, 0.7); lp.connect(v.out);
    for (const t0 of [0, 1.9]) {
      for (const [f, det, g] of [[146.8, 0, 0.2], [185, 5, 0.16], [220, -6, 0.12], [73.4, 0, 0.14]]) v.tone(t + t0, { type: 'sawtooth', f, f2: f * 0.985, a: 0.12, hold: 1.1, d: 0.5, g, detune: det, dest: lp });
      v.nb(t + t0, { type: 'bandpass', f: 1400, q: 0.6, a: 0.1, d: 1.5, g: 0.05 });
    }
  },
});

// ---------------------------------------------------------------- looks
function lookJuggernaut(b, isBoss, { m, add }) {
  const { torso, head, arms, legs } = b.m;
  const olive = m(0x3e4332, 0.75, 0.25), plate = m(0x2a2d25, 0.5, 0.55), amber = m(0x3a2a08, 0.15, 0.3, 0x8a5a0a);
  if (isBoss) {
    b.m.root.scale.setScalar(1.16);
    add(torso, 'box', plate, 0.5, 0.42, 0.12, 0, 0.36, 0.16);                 // chest slab
    add(torso, 'box', plate, 0.48, 0.44, 0.1, 0, 0.36, -0.17);                // back slab
    add(torso, 'cyl', olive, 0.34, 0.1, 0.3, 0, 0.62, 0);                     // neck collar
    for (const s of [1, -1]) {
      add(torso, 'box', plate, 0.22, 0.12, 0.32, 0.3 * s, 0.58, 0, 0, 0, -0.32 * s);   // huge pauldrons
      add(torso, 'box', olive, 0.2, 0.05, 0.3, 0.31 * s, 0.5, 0, 0, 0, -0.3 * s);
    }
    add(torso, 'box', olive, 0.46, 0.18, 0.1, 0, 0.02, 0.15);                 // groin flap
    add(head, 'sph', plate, 0.31, 0.27, 0.32, 0, 0.06, -0.01);                // bomb-suit helmet dome
    add(head, 'box', amber, 0.25, 0.17, 0.03, 0, 0.0, 0.16);                  // amber face shield
    add(head, 'box', plate, 0.27, 0.05, 0.05, 0, -0.1, 0.14);                 // chin guard
    for (const l of legs) add(l.thigh, 'box', plate, 0.18, 0.28, 0.06, 0, -0.2, 0.09);   // thigh plates
    if (b.m.gun) add(b.m.gun, 'cyl', m(0x23251f, 0.5, 0.6), 0.2, 0.09, 0.2, 0, -0.12, 0.25, Math.PI / 2);   // drum magazine: the round faces look forwards and backwards
  } else {
    add(torso, 'box', olive, 0.42, 0.3, 0.06, 0, 0.38, 0.15);
    add(head, 'box', m(0x1d1f1a, 0.6), 0.22, 0.1, 0.06, 0, -0.06, 0.12);      // respirator
    add(head, 'cyl', m(0x4a4f3a, 0.6, 0.3), 0.06, 0.07, 0.06, 0.06, -0.09, 0.16, 1.2);
  }
  add(arms, 'cyl', m(0xc88a2a, 0.6, 0.1, 0x201000), 0.125, 0.06, 0.125, -0.22, -0.02, 0.06, 1.25);   // amber armband
}

function lookSnow(b, isBoss, { m, add }) {
  const { torso, head } = b.m;
  const white = m(0xdfe3e3, 1), grey = m(0xaab0b2, 1), dark = m(0x2a2e31, 0.5, 0.4);
  if (isBoss) {
    add(head, 'sph', white, 0.3, 0.27, 0.31, 0, 0.04, -0.03);                 // snow hood
    add(head, 'box', m(0x0e1418, 0.15, 0.6), 0.21, 0.07, 0.03, 0, 0.02, 0.13);   // dark goggles
    add(torso, 'box', white, 0.46, 0.62, 0.05, 0, 0.12, -0.17, 0.08);         // snow cape
    for (let i = 0; i < 8; i++) add(torso, 'box', i % 2 ? grey : white, 0.06, rand(0.16, 0.26), 0.02, -0.2 + i * 0.057, -0.17, -0.19, rand(-0.2, 0.2));   // ragged hem
    add(torso, 'box', dark, 0.12, 0.08, 0.06, -0.15, 0.5, 0.16);              // rangefinder pouch
    // laser emitter glow on the rifle (visible while the laser is painting)
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff3020, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, sizeAttenuation: false, opacity: 0 }));
    em.scale.setScalar(0.04); em.position.set(0, 0.03, 0.9); em.renderOrder = 6;
    (b.m.gun || head).add(em); b.laserEmitter = em;
  } else {
    add(torso, 'box', white, 0.42, 0.36, 0.05, 0, 0.34, 0.15);
    add(head, 'box', grey, 0.23, 0.09, 0.05, 0, -0.06, 0.115);                // face cloth
  }
}

function lookStalker(b, isBoss, { m, add }) {
  const { torso, head, arms } = b.m;
  const coal = m(0x18191d, 0.95), cloth = m(0x2b2c33, 0.95), mask = m(0xd8d2c4, 0.55), red = m(0x5a0c0c, 0.4, 0.1, 0x300404);
  if (isBoss) {
    b.m.root.scale.setScalar(1.04);
    add(head, 'sph', coal, 0.29, 0.29, 0.3, 0, 0.05, -0.03);                  // deep hood
    add(head, 'sph', mask, 0.2, 0.23, 0.1, 0, -0.01, 0.105);                  // pale half-face mask
    for (const s of [1, -1]) add(head, 'box', m(0x050505, 0.4), 0.055, 0.014, 0.02, 0.05 * s, 0.03, 0.155, 0, 0, 0.25 * s);   // eye slits
    add(head, 'box', red, 0.012, 0.09, 0.02, -0.05, -0.04, 0.15, 0, 0, 0.3);  // painted streak
    add(torso, 'box', coal, 0.44, 0.78, 0.04, 0, 0.0, -0.16, 0.06);           // long coat (back)
    for (const s of [1, -1]) add(torso, 'box', coal, 0.2, 0.7, 0.04, 0.12 * s, 0.02, 0.15, -0.04);   // coat front flaps
    add(torso, 'box', cloth, 0.06, 0.22, 0.04, 0.17, 0.36, 0.17, 0, 0, 0.5);  // sheathed blade on the chest
    add(torso, 'box', m(0x9a9ea3, 0.3, 0.8), 0.02, 0.14, 0.01, 0.17, 0.5, 0.19, 0, 0, 0.5);
  } else {
    add(head, 'sph', cloth, 0.27, 0.26, 0.28, 0, 0.05, -0.03);
    add(head, 'box', m(0x3a3b40, 0.9), 0.23, 0.12, 0.05, 0, -0.06, 0.115);   // face cloth
    add(torso, 'box', coal, 0.4, 0.5, 0.035, 0, 0.12, -0.16);
  }
  add(arms, 'cyl', red, 0.125, 0.05, 0.125, -0.22, -0.02, 0.06, 1.25);
}
/** 黒潮: merchant-marine captain — peaked cap, long pea coat with gold braid; his deckhands wear yellow oilskins and life vests. */
function lookCaptain(b, isBoss, { m, add }) {
  const { torso, head, arms } = b.m;
  const navy = m(0x1b2433, 0.9), white = m(0xe6e4dc, 0.7), black = m(0x0d0e10, 0.45, 0.2), gold = m(0xc9a54a, 0.35, 0.7, 0x2a1e00);
  if (isBoss) {
    b.m.root.scale.setScalar(1.08);
    add(head, 'cyl', white, 0.31, 0.07, 0.31, 0, 0.17, -0.01, -0.12);             // cap crown (tilted back)
    add(head, 'cyl', black, 0.26, 0.05, 0.26, 0, 0.12, 0);                         // cap band
    add(head, 'box', black, 0.2, 0.015, 0.1, 0, 0.1, 0.16, 0.25);                  // visor
    add(head, 'box', gold, 0.07, 0.045, 0.02, 0, 0.13, 0.132);                     // cap badge
    add(head, 'box', m(0x8f8f8a, 0.95), 0.2, 0.1, 0.07, 0, -0.1, 0.1);             // grey beard
    add(head, 'box', m(0x8f8f8a, 0.95), 0.24, 0.06, 0.16, 0, -0.07, 0.02);
    add(torso, 'box', navy, 0.46, 0.84, 0.045, 0, -0.02, -0.165, 0.05);            // long coat (back)
    for (const s of [1, -1]) {
      add(torso, 'box', navy, 0.21, 0.76, 0.045, 0.125 * s, 0.0, 0.155, -0.03);    // coat front flaps
      add(torso, 'box', gold, 0.13, 0.025, 0.09, 0.24 * s, 0.6, 0);                // shoulder boards
      for (let i = 0; i < 3; i++) add(torso, 'sph', gold, 0.03, 0.03, 0.02, 0.07 * s, 0.46 - i * 0.14, 0.185);   // double row of brass buttons
    }
    add(torso, 'box', black, 0.16, 0.08, 0.07, 0, 0.3, 0.2);                       // binoculars on the chest
    for (const dx of [-0.045, 0.045]) add(torso, 'cyl', black, 0.07, 0.05, 0.07, dx, 0.3, 0.245, Math.PI / 2);
    for (let i = 0; i < 4; i++) add(arms, 'cyl', gold, 0.128, 0.014, 0.128, -0.22, -0.14 - i * 0.028, 0.06, 1.25);   // four gold cuff rings
  } else {
    const oil = m(0xc9a227, 0.55), vest = m(0xd2581e, 0.8), grey = m(0xb9b7ad, 0.5, 0.2);
    add(head, 'sph', oil, 0.28, 0.27, 0.3, 0, 0.05, -0.03);                        // sou'wester hood
    add(head, 'box', oil, 0.3, 0.02, 0.12, 0, 0.08, 0.14, 0.3);                    // brim
    add(torso, 'box', vest, 0.44, 0.34, 0.07, 0, 0.36, 0.15);                      // life vest (front / back)
    add(torso, 'box', vest, 0.42, 0.34, 0.06, 0, 0.36, -0.16);
    add(torso, 'box', grey, 0.44, 0.03, 0.075, 0, 0.4, 0.152);                     // reflective tape
    add(torso, 'box', vest, 0.12, 0.1, 0.34, 0, 0.56, 0);                          // collar
  }
  add(arms, 'cyl', m(0x1f5a8a, 0.6, 0.1, 0x04101c), 0.125, 0.05, 0.125, -0.22, -0.02, 0.06, 1.25);   // blue armband (the crew's mark)
}
Object.assign(LOOKS, { juggernaut: lookJuggernaut, snow: lookSnow, stalker: lookStalker, captain: lookCaptain });

// ---------------------------------------------------------------- helpers
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const hdist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const isPlayer = (g, T) => T && T === g.player;

/** Bot lobs a smoke / flash at a ground point (like Throwables.botThrow, any kind). */
function lob(g, b, id, target, fuse) {
  const tw = g.throwables, d = ITEMS[id];
  if (!tw || !d) return false;
  const from = b.eyePos(new THREE.Vector3()); from.y += 0.15;
  const tx = target.x + rand(-0.8, 0.8), tz = target.z + rand(-0.8, 0.8), ty = (target.y ?? b.pos.y) + 0.1;
  const D = Math.max(1.5, Math.hypot(tx - from.x, tz - from.z)), h = ty - from.y;
  const dx = (tx - from.x) / D, dz = (tz - from.z) / D;
  for (const th of [0.6, 0.4, 0.85, 0.25]) {
    const den = 2 * Math.cos(th) ** 2 * (D * Math.tan(th) - h);
    if (den <= 0) continue;
    const v = Math.sqrt(9.8 * D * D / den);
    if (v > 18) continue;
    const vel = new THREE.Vector3(dx * Math.cos(th) * v, Math.sin(th) * v, dz * Math.cos(th) * v);
    const pr = tw.predict(d.kind, from, vel, 3.2);
    if (Math.hypot(pr.end.x - tx, pr.end.z - tz) > 4) continue;
    b.yaw = Math.atan2(dx, dz); b.recoilK = -2.5;
    tw.spawn(id, from, vel, b, fuse);
    g.audio.sfx('grenade_throw', { pos: from.clone(), volume: 0.7 });
    return true;
  }
  return false;
}

/** Wrap a bot: suppressed gunshots (quiet report, small alert radius) and long-range hearing. */
function stealthify(b, hearMul, onHear) {
  const g = b.game, shoot = b.tryShoot.bind(b), hear = b.hear.bind(b);
  b.tryShoot = (dt, tgt) => {
    const A = g.audio, gs = A.gunshot, on = g.onNoise;
    A.gunshot = (k, o) => gs.call(A, k, { ...o, suppressed: true });
    g.onNoise = (p, r, s) => on.call(g, p, s === b ? r * 0.3 : r, s);
    try { shoot(dt, tgt); } finally { A.gunshot = gs; g.onNoise = on; }
  };
  b.hear = (pos, r, src) => {
    if (b.alive && src && src !== b && src.alive !== false && b.hostileTo(src) && Math.hypot(pos.x - b.pos.x, pos.z - b.pos.z) < r * hearMul) onHear?.(pos, src);
    hear(pos, r * hearMul, src);
  };
}

// ---------------------------------------------------------------- 金剛: juggernaut
function aiJuggernaut(c, b, dt, tgt) {
  const S = c.squad, g = b.game;
  b.wantCrouch = false;
  if (b.state === 'cover') b.setState('combat');                     // never hides
  // one combat stim when badly hurt
  if (!c.stimmed && b.health.total < b.health.max * 0.4) {
    c.stimmed = true;
    for (const P of Object.values(b.health.parts)) P.hp = Math.min(P.max, P.hp + P.max * 0.35);
    b.health.bleeding = false;
    g.audio.sfx('injector', { pos: b.chestPos(new THREE.Vector3()), volume: 1 });
    S.bark('stim', true);
  }
  if (!COMBAT.has(b.state) || !b.lastSeen) { c.adv = false; return undefined; }
  const T = b.target, since = g.time - b.lastSeenT;
  if (since > 12) { c.adv = false; return undefined; }
  const tp = b.visible && T && T.alive !== false ? T.pos : b.lastSeen;
  const d = hdist(tp, b.pos);
  // relentless slow advance (a walk, never a run)
  const edge = atEdge(b, tp); if (edge) { /* the basic fight moves him along the edge */ }
  else if (d > 4.5) steer(b, c.st, tp.x, tp.z, b.visible ? 1.6 : 1.9, dt);
  else b.moveDir = null;
  if (!c.adv) { c.adv = true; S.bark('advance', true); c.advT = rand(10, 14); }
  c.advT -= dt;
  if (c.advT <= 0) { c.advT = rand(10, 15); S.bark('advance'); }
  S.suppressT = Math.max(S.suppressT, 1.2);                          // escorts keep the target's head down
  // suppress the last known position while it's hidden
  if (!b.visible && since > 0.3 && since < 6 && b.reloadT <= 0 && b.weapon.loaded > 0 && b.lane(b.lastSeen)) {
    const p = c.supPt;
    p.x = b.lastSeen.x + rand(-1.6, 1.6); p.y = b.lastSeen.y + rand(-0.4, 0.8); p.z = b.lastSeen.z + rand(-1.6, 1.6);
    b.tryShoot(0, p);
  }
  return b.visible && tgt ? tgt : edge ? undefined : b.lastSeen;
}

// ---------------------------------------------------------------- 氷雨: laser sniper on the research-building roof
const RF = 8.4;                                                        // roof level (maps/facility.js LV.RF)
const ROOF = { x0: -35.6, x1: 35.6, z0: -51.6, z1: -16.4 };
const FR = [                                                           // roof ring: perches (p) + pass points around the stair houses
  [-34.4, -50.6, 1], [-10, -50.6, 1], [16, -50.6, 1], [34.4, -50.6, 1], [31.2, -45, 0], [31.2, -33, 0], [34.4, -26, 1],
  [34.4, -17.4, 1], [8, -17.4, 1], [-16, -17.4, 1], [-34.4, -17.4, 1], [-34.4, -28, 1], [-31.2, -33, 0], [-31.2, -45, 0],
].map(([x, z, p]) => ({ x, z, p: !!p, look: Math.atan2(x, z + 34) }));
const CHARGE = 1.55;                                                   // laser paint time before a shot (s)
const onRoof = (b) => b.pos.y > RF - 1.5 && b.pos.x > ROOF.x0 - 1 && b.pos.x < ROOF.x1 + 1 && b.pos.z > ROOF.z0 - 1 && b.pos.z < ROOF.z1 + 1;

const LASERS = new Set();
function makeLaser(g) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xff3322, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  line.frustumCulled = false; line.renderOrder = 6;
  const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff2a18, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, sizeAttenuation: false, opacity: 0 }));
  dot.scale.setScalar(0.03); dot.renderOrder = 6;
  const grp = new THREE.Group(); grp.add(line, dot);
  g.scene.add(grp);
  const L = { grp, line, dot, pt: new THREE.Vector3(), on: 0, g };
  LASERS.add(L);
  return L;
}
function dropLaser(L) { if (!L) return; L.g.scene.remove(L.grp); L.line.geometry.dispose(); LASERS.delete(L); }

/** Point the laser from the rifle towards c.aim; `k` = brightness 0..1. */
function drawLaser(c, b, k, dt) {
  const L = c.laser || (c.laser = makeLaser(b.game));
  L.on = damp(L.on, k, 12, dt);
  const vis = L.on > 0.02;
  L.grp.visible = vis;
  if (b.laserEmitter) b.laserEmitter.material.opacity = L.on;
  if (!vis) return;
  const ph = b.game.phys;
  const o = b.eyePos(_a); o.y -= 0.1; o.x += Math.sin(b.yaw) * 0.55; o.z += Math.cos(b.yaw) * 0.55;
  const dx = c.aim.x - o.x, dy = c.aim.y - o.y, dz = c.aim.z - o.z, D = Math.hypot(dx, dy, dz) || 1;
  const hit = ph.raycast(o.x, o.y, o.z, dx / D, dy / D, dz / D, D + 40);
  const T = b.target;
  const tHit = T && T.alive !== false && hdist(T.pos, c.aim) < 1.2 ? D : Infinity;   // stops on the painted body
  const t = Math.min(hit ? hit.t : D + 40, tHit);
  _b.set(o.x + dx / D * t, o.y + dy / D * t, o.z + dz / D * t);
  const arr = L.line.geometry.attributes.position.array;
  arr[0] = o.x; arr[1] = o.y; arr[2] = o.z; arr[3] = _b.x; arr[4] = _b.y; arr[5] = _b.z;
  L.line.geometry.attributes.position.needsUpdate = true;
  L.line.material.opacity = L.on * (0.75 + 0.25 * Math.sin(b.game.time * 31));
  L.dot.position.copy(_b); L.dot.material.opacity = L.on * clamp((_b.distanceTo(b.game.camera.position) - 1) / 2, 0, 1);      // painted on the player himself it would burn right before the eye
  L.pt.copy(_b);
}

function laserStartReloc(c, b, delay, calm = false) {
  const n = FR.length, T = b.target;
  // move away from the threat along the ring
  let dirn = Math.random() < 0.5 ? 1 : -1;
  if (T) {
    const a = FR[(c.pi + 2) % n], z = FR[(c.pi - 2 + n) % n];
    dirn = hdist(a, T.pos) > hdist(z, T.pos) ? 1 : -1;
  }
  const perches = Math.random() < 0.55 ? 1 : 2, way = [];
  let i = c.pi, got = 0;
  for (let guard = 0; guard < n && got < perches; guard++) {
    i = (i + dirn + n) % n;
    way.push({ x: FR[i].x, z: FR[i].z });
    if (FR[i].p) got++;
  }
  c.pi = i;
  c.reloc = { way, delay, calm };
  c.charge = 0;
  if (!calm) c.squad.bark('relocate');
}

function aiLaser(c, b, dt, tgt, face, hurt) {
  const S = c.squad, g = b.game, P = g.player;
  c.aim = c.aim || new THREE.Vector3(b.pos.x + Math.sin(b.yaw) * 20, RF, b.pos.z + Math.cos(b.yaw) * 20);
  if (!onRoof(b)) { drawLaser(c, b, 0, dt); c.lockHud = false; return undefined; }
  if (b.state === 'cover') b.setState('combat');
  const fighting = COMBAT.has(b.state);
  const T = b.target, since = g.time - b.lastSeenT;
  if (hurt && !c.reloc) laserStartReloc(c, b, 0);
  if (!fighting) {
    c.idleT = (c.idleT ?? rand(40, 70)) - dt;
    if (c.idleT <= 0 && !c.reloc) { c.idleT = rand(45, 80); laserStartReloc(c, b, 0, true); }
  }
  let out, laserK = 0;
  c.lockHud = false;
  if (c.reloc) {
    const R = c.reloc;
    R.delay -= dt;
    if (R.delay > 0) { b.moveDir = null; b.reactT = Math.max(b.reactT, 0.2); out = fighting && b.lastSeen ? b.lastSeen : undefined; }
    else {
      const p = R.way[0];
      const dx = p.x - b.pos.x, dz = p.z - b.pos.z, d = Math.hypot(dx, dz);
      // three seconds without getting closer = held up by something: he fights from where he got to
      R.t = (R.t || 0) + dt; if (!(d > (R.near ?? 1e9) - 0.3)) { R.near = d; R.t = 0; }
      if (d < 0.45 || R.t > 3) { if (R.t > 3) R.way.length = 0; else R.way.shift(); R.t = 0; R.near = undefined; if (!R.way.length) c.reloc = null; }
      b.moveDir = d > 0.01 ? { x: dx / d, z: dz / d, speed: R.calm ? 1.6 : 3.6 } : null;
      b.reactT = Math.max(b.reactT, 0.3);
      b.wantCrouch = false;
      out = null;
    }
  } else {
    b.moveDir = null;
    const close = T && T.alive !== false && hdist(T.pos, b.pos) < 14 && T.pos.y > RF - 1.2;
    if (fighting && close) {
      // someone made it onto the roof: plain fight from where he stands (no laser theatre)
      b.wantCrouch = false; c.charge = 0;
      out = undefined;
    } else if (fighting && b.visible && tgt && T && T.alive !== false && g.time < (c.nextShot || 0)) {
      // between rounds: he keeps watching you with the dim laser; no lock, no shot
      b.wantCrouch = false; c.charge = 0;
      b.reactT = Math.max(b.reactT, 0.25);
      const tp = T.chestPos ? T.chestPos(_b) : T.pos;
      c.aim.x = damp(c.aim.x, tp.x + Math.sin(g.time * 1.3) * 2.5, 1.6, dt); c.aim.y = damp(c.aim.y, tp.y, 1.6, dt); c.aim.z = damp(c.aim.z, tp.z + Math.cos(g.time * 1.1) * 2.5, 1.6, dt);
      laserK = 0.45;
      out = c.aim;
    } else if (fighting && b.visible && tgt && T && T.alive !== false) {
      b.wantCrouch = false;                                            // stands up over the parapet to shoot
      const tp = T.chestPos ? T.chestPos(_b) : T.pos;
      if (c.charge <= 0) {
        // fresh lock: laser snaps near the target, chirp + HUD warning for the player
        c.aim.set(tp.x + rand(-1.5, 1.5), tp.y + rand(-0.6, 0.8), tp.z + rand(-1.5, 1.5));
        if (isPlayer(g, T)) g.audio.sfx('laser_lock');
        if (Math.random() < 0.4) S.bark('lock');
      }
      c.charge += dt;
      const lag = 2.4 + c.charge * 2.2;                                // tightens as the paint goes on
      c.aim.x = damp(c.aim.x, tp.x, lag, dt); c.aim.y = damp(c.aim.y, tp.y, lag, dt); c.aim.z = damp(c.aim.z, tp.z, lag, dt);
      laserK = 1;
      c.lockHud = isPlayer(g, T);
      const need = c.recentLock && g.time - c.recentLock < 4 ? CHARGE * 0.7 : CHARGE;
      if (c.charge < need) b.reactT = Math.max(b.reactT, 0.25);       // hold fire while painting
      else if (b.reloadT <= 0 && b.weapon.loaded > 0) {
        b.reactT = 0; b.fireCd = Math.min(b.fireCd, 0); b.burstLeft = 0; b.focus = 1;   // fully settled after the paint
        b.tryShoot(0, c.aim);                                          // shot detection below (lastLoaded)
      }
      out = c.aim;
    } else if (fighting && b.lastSeen && since < 10) {
      // lost the target: duck behind the parapet, laser sweeps where it was
      c.charge = Math.max(0, c.charge - dt * 2);
      b.wantCrouch = since > 2;
      c.aim.x = damp(c.aim.x, b.lastSeen.x, 2, dt); c.aim.y = damp(c.aim.y, b.lastSeen.y, 2, dt); c.aim.z = damp(c.aim.z, b.lastSeen.z, 2, dt);
      laserK = since < 2 ? 0.6 : 0;
      out = c.aim;
      if (since > 6 && !c.reloc) laserStartReloc(c, b, 0);
    } else if ((b.state === 'alert' || b.state === 'search') && b.lastSeen) {
      // heard something: the dim laser sweeps around the noise
      b.wantCrouch = false; c.charge = 0;
      const w = Math.sin(g.time * 0.9) * 4;
      c.aim.x = damp(c.aim.x, b.lastSeen.x + w, 1.6, dt); c.aim.y = damp(c.aim.y, (b.lastSeen.y || 0) + 0.5, 1.6, dt); c.aim.z = damp(c.aim.z, b.lastSeen.z - w * 0.5, 1.6, dt);
      laserK = 0.45;
      out = { x: c.aim.x, y: c.aim.y, z: c.aim.z };
    } else {
      // scanning the yard: a dim laser sweeps the sector (a tell visible from far away)
      b.wantCrouch = false; c.charge = 0;
      c.scanT = (c.scanT || 0) - dt;
      if (c.scanT <= 0) { c.scanT = rand(3, 6); c.scanA = FR[c.pi].look + rand(-0.9, 0.9); }
      const a = c.scanA ?? FR[c.pi].look;
      const sx = b.pos.x + Math.sin(a) * 40, sz = b.pos.z + Math.cos(a) * 40;
      c.aim.x = damp(c.aim.x, sx, 1.2, dt); c.aim.y = damp(c.aim.y, 0.5, 1.2, dt); c.aim.z = damp(c.aim.z, sz, 1.2, dt);
      laserK = 0.35;
      out = { x: c.aim.x, y: c.aim.y, z: c.aim.z };
    }
  }
  // keep him on the roof whatever the base state machine wanted
  if (b.pos.x < ROOF.x0 || b.pos.x > ROOF.x1 || b.pos.z < ROOF.z0 || b.pos.z > ROOF.z1) {
    const cx = clamp(b.pos.x, ROOF.x0 + 0.6, ROOF.x1 - 0.6), cz = clamp(b.pos.z, ROOF.z0 + 0.6, ROOF.z1 - 0.6);
    const dx = cx - b.pos.x, dz = cz - b.pos.z, d = Math.hypot(dx, dz) || 1;
    b.moveDir = { x: dx / d, z: dz / d, speed: 2 };
  }
  // a round left the rifle (ours or the base AI's): log it, flash the laser off and relocate
  const L = b.weapon.loaded;
  if (c.lLoaded != null && L < c.lLoaded) {
    c.recentLock = g.time; c.shots = (c.shots || 0) + 1; c.charge = 0;
    c.nextShot = g.time + rand(14, 18);
    if (!c.reloc && !(T && hdist(T.pos, b.pos) < 14 && T.pos.y > RF - 1.2)) laserStartReloc(c, b, rand(0.5, 0.8));
    laserK = 0;
  }
  c.lLoaded = L;
  drawLaser(c, b, laserK, dt);
  return out;
}

function spawnRoofSniper(dir, d, at) {
  const mgr = dir.game.bots;
  const i = at ? FR.reduce((bi, p, k) => (hdist(p, at) < hdist(FR[bi], at) ? k : bi), 0) : pick(FR.map((p, k) => (p.p ? k : -1)).filter((k) => k >= 0));
  const p = FR[i];
  const boss = mgr.spawn(d.kind, p.x, p.z, { x: 0, z: -12, camp: true });
  if (!boss) return null;
  boss.pos.set(p.x, RF + 0.05, p.z); boss.vel.set(0, 0, 0);
  boss.m.root.position.copy(boss.pos);
  boss.yaw = p.look;
  boss.roofPost = true;
  boss._spawnPi = i;
  return boss;
}
// roof stair exits (guards watch the doors) + one at the building front on the ground nav
const ROOF_GUARDS = [{ x: -29.6, z: -31, look: Math.atan2(-34.3 + 29.6, -36 + 31) }, { x: 29.6, z: -31, look: Math.atan2(34.3 - 29.6, -36 + 31) }];
function spawnRoofEscort(dir, d, i, boss) {
  const mgr = dir.game.bots;
  if (i < ROOF_GUARDS.length) {
    const s = ROOF_GUARDS[i];
    const e = mgr.spawn(d.escortKind, s.x, s.z, { x: s.x, z: s.z, camp: true });
    if (!e) return null;
    e.pos.set(s.x, RF + 0.05, s.z); e.vel.set(0, 0, 0); e.m.root.position.copy(e.pos);
    e.yaw = s.look; e.roofPost = s;
    return e;
  }
  const x = rand(-12, 12), z = -12 + rand(-2, 2);
  return mgr.spawn(d.escortKind, x, z, { x: 0, z: -12, camp: true });
}
/** Roof guards hold their post (scan the stair door, fight from there); the ground guard is a regular camp bot. */
function escortHoldRoof(ctl, b, dt) {
  const P = b.roofPost;
  if (!P || typeof P !== 'object') return undefined;
  b.moveDir = null;
  if (CALM.has(b.state)) {
    if (b.lookAt) return undefined;
    ctl.ph = (ctl.ph ?? rand(0, 6)) + dt * 0.4;
    const a = P.look + Math.sin(ctl.ph) * 0.9;
    return { x: b.pos.x + Math.sin(a) * 6, z: b.pos.z + Math.cos(a) * 6 };
  }
  if ((b.state === 'alert' || b.state === 'search') && b.lastSeen) return { x: b.lastSeen.x, z: b.lastSeen.z };
  if (b.state === 'cover') b.setState('combat');
  return undefined;
}

// ---------------------------------------------------------------- 朧: stalker
function aiStalker(c, b, dt, tgt, face, hurt) {
  const S = c.squad, g = b.game, T0 = b.target;
  c.smokeCd = (c.smokeCd ?? rand(4, 10)) - dt; c.flashCd = (c.flashCd ?? rand(6, 12)) - dt; c.knifeCd = (c.knifeCd || 0) - dt;
  c.nades = c.nades ?? { smoke: 3, flash: 2 };
  b.wantCrouch = false;
  if (b.state === 'cover') b.setState('combat');
  // fade: smoke at his feet and break away when badly hurt (twice per raid)
  if (!c.fade && (c.fades || 0) < 2 && b.health.total < b.health.max * (c.fades ? 0.25 : 0.45)) {
    c.fades = (c.fades || 0) + 1;
    const away = T0 ? Math.atan2(b.pos.x - T0.pos.x, b.pos.z - T0.pos.z) : b.yaw + Math.PI;
    const nav = b.mgr.nav, k = nav.nearestWalkable(b.pos.x + Math.sin(away + rand(-0.6, 0.6)) * 24, b.pos.z + Math.cos(away + rand(-0.6, 0.6)) * 24, 8);
    if (k >= 0) {
      const p = nav.center(k);
      c.fade = { x: p.x, z: p.z, t: 6 };
      if (c.nades.smoke > 0) { c.nades.smoke--; g.throwables?.spawn('t_smoke', b.chestPos(new THREE.Vector3()), new THREE.Vector3(0, 1, 0), b, 0.2); }
      S.bark('retreat', true);
    }
  }
  if (c.fade) {
    c.fade.t -= dt;
    b.reactT = Math.max(b.reactT, 0.2);
    if (steer(b, c.st, c.fade.x, c.fade.z, 5.0, dt) || c.fade.t <= 0) { c.fade = null; c.stalk = null; }
    return null;
  }
  const T = T0 && T0.alive !== false ? T0 : null;
  const since = g.time - b.lastSeenT;
  // ---- contact
  if (COMBAT.has(b.state) && T && b.visible && tgt) {
    c.stalk = null;
    const d = hdist(T.pos, b.pos);
    // flashbang thrown: look away until it pops, then rush in
    if (c.turnT > 0) {
      c.turnT -= dt;
      b.reactT = Math.max(b.reactT, 0.1);
      b.moveDir = null;
      if (c.turnT <= 0) { c.rushT = 3.2; }
      const a = Math.atan2(T.pos.x - b.pos.x, T.pos.z - b.pos.z) + Math.PI;
      return { x: b.pos.x + Math.sin(a) * 5, z: b.pos.z + Math.cos(a) * 5 };
    }
    if (d < 2.6) b.reactT = Math.max(b.reactT, 0.2);                 // at arm's length it's the blade, not the gun
    if (d < 2.4 && c.knifeCd <= 0 && since < 0.5) knife(c, b, T);
    if (c.flashCd <= 0 && c.nades.flash > 0 && d > 5 && d < 18) {
      if (lob(g, b, 't_flash', T.pos, 1.25)) { c.nades.flash--; c.flashCd = rand(22, 32); c.turnT = 1.35; S.bark('flash', true); return null; }
      c.flashCd = 3;
    }
    if (c.smokeCd <= 0 && c.nades.smoke > 0 && d > 14 && d < 40) {
      // screen the approach: smoke 40% of the way, then close in through it from the side
      const m = { x: b.pos.x + (T.pos.x - b.pos.x) * 0.4, y: b.pos.y, z: b.pos.z + (T.pos.z - b.pos.z) * 0.4 };
      if (lob(g, b, 't_smoke', m)) {
        c.nades.smoke--; c.smokeCd = rand(25, 35); S.bark('smoke', true);
        const side = Math.random() < 0.5 ? 1 : -1, a = Math.atan2(T.pos.x - b.pos.x, T.pos.z - b.pos.z) + side * 0.9;
        c.dash = { x: T.pos.x - Math.sin(a) * 7, z: T.pos.z - Math.cos(a) * 7, t: 5 };
        S.orderFlank(T.pos, 1);
        return null;
      }
      c.smokeCd = 3;
    }
    if (c.dash) {
      c.dash.t -= dt;
      if (steer(b, c.st, c.dash.x, c.dash.z, 4.6, dt) || c.dash.t <= 0) c.dash = null;
      return tgt;
    }
    c.rushT = (c.rushT || 0) - dt;
    if (d > 1.6 && (d < 10 || c.rushT > 0)) {
      // close the distance, weaving a little
      const w = Math.sin(g.time * 3.1 + b.id) * 1.6, a = Math.atan2(T.pos.x - b.pos.x, T.pos.z - b.pos.z) + Math.PI / 2;
      steer(b, c.st, T.pos.x + Math.sin(a) * w, T.pos.z + Math.cos(a) * w, c.rushT > 0 ? 5.3 : 4.4, dt);
    }
    return tgt;
  }
  // ---- hunting by sound / last contact: approach from behind or the flank
  const N = c.heard && g.time - c.heard.t < 25 ? c.heard : b.lastSeen && since < 25 ? { x: b.lastSeen.x, y: b.lastSeen.y, z: b.lastSeen.z, t: b.lastSeenT, src: T } : null;
  if (N && (CALM.has(b.state) || COMBAT.has(b.state))) {
    if (!c.stalk || hdist(c.stalk.n, N) > 6) {
      const prey = N.src && N.src.alive !== false ? N.src : null;
      const f = prey === g.player && g.player.forward ? g.player.forward : prey?.yaw != null ? { x: Math.sin(prey.yaw), z: Math.cos(prey.yaw) } : null;
      const behind = f ? Math.atan2(-f.x, -f.z) : Math.atan2(b.pos.x - N.x, b.pos.z - N.z) + (Math.random() < 0.5 ? 1.2 : -1.2);
      const nav = b.mgr.nav;
      let k = -1;
      for (const off of [rand(-0.5, 0.5), 0.9, -0.9, 1.6, -1.6]) {
        k = nav.nearestWalkable(N.x + Math.sin(behind + off) * 9, N.z + Math.cos(behind + off) * 9, 4);
        if (k >= 0) break;
      }
      const p = k >= 0 ? nav.center(k) : { x: N.x, z: N.z };
      c.stalk = { n: { x: N.x, z: N.z }, f: { x: p.x, z: p.z }, phase: 0, t: 0 };
      if (!c.stalkBark || g.time - c.stalkBark > 30) { c.stalkBark = g.time; S.bark('stalk'); }
      if (S.escorts.some((e) => e.alive)) S.orderFlank(N, 1);
    }
    const st = c.stalk;
    st.t += dt;
    if (b.state === 'idle' || b.state === 'patrol' || b.state === 'search') b.setState('alert');
    b.reactT = Math.max(b.reactT, 0);
    if (st.phase === 0) { if (steer(b, c.st, st.f.x, st.f.z, 3.0, dt) || st.t > 28) { st.phase = 1; st.t = 0; } }
    else if (steer(b, c.st, st.n.x, st.n.z, 2.2, dt) || st.t > 14) { c.heard = null; c.stalk = null; b.lastSeen = { x: st.n.x, y: 1, z: st.n.z }; b.setState('search'); }
    return { x: st.n.x, z: st.n.z };
  }
  // ---- prowling: wanders the old town (wider than a camp patrol)
  if (CALM.has(b.state) && b.state !== 'alert') {
    if (!c.roam || hdist(c.roam, b.pos) < 1.5) {
      c.roamWait = (c.roamWait ?? 0) - dt;
      if (c.roam && c.roamWait > 0) { b.moveDir = null; return undefined; }
      const pois = (g.world.pois || []).filter((p) => hdist(p, b.home) < 70 && hdist(p, b.pos) > 10);
      const p = pick(pois.length ? pois : [b.home]);
      c.roam = { x: p.x + rand(-3, 3), z: p.z + rand(-3, 3) }; c.roamWait = rand(4, 9);
    }
    if (steer(b, c.st, c.roam.x, c.roam.z, 1.7, dt)) c.roam = { x: b.pos.x, z: b.pos.z };
    return null;
  }
  return undefined;
}

function knife(c, b, T) {
  const g = b.game, P = g.player;
  c.knifeCd = 0.9;
  b.recoilK = 3;
  const part = Math.random() < 0.15 ? 'head' : Math.random() < 0.65 ? 'thorax' : 'stomach';
  const res = resolveHit({ dmg: 64, pen: 30, bleed: 0.85 }, part, T.armor, T.helmet);
  const p = T === P ? P.eye.clone() : T.chestPos(new THREE.Vector3());
  g.audio.sfx('knife_swing', { pos: p, pitch: 0.9 });
  g.audio.sfx('knife_hit', { pos: p, pitch: 1.05, volume: 1 });
  T.hurt(part, res, b.pos, b);
  if (T === P) g.camShake?.(0.25);
}

// ---------------------------------------------------------------- definitions
// ---------------------------------------------------------------- 黒潮: the smuggler captain of the stranded freighter (maps/harbor.js)
// Holds the weather deck with his deckhands. First contact → the ship's horn brings every scav in
// earshot running to the ship; he orders flanks like 轟鉄, flushes a hidden target with flashbangs
// ("信号弾") and, once badly hurt, pops smoke and falls back to the deckhouse door to make a last stand.
const DECK_SPOTS = [{ x: 27, z: 12.1, look: Math.PI }, { x: 37, z: 13.3, look: Math.PI }, { x: 17, z: 13.6, look: Math.PI / 2 }];
const DECK_HANDS = [{ x: 24, z: 12.1 }, { x: 30, z: 21.9 }, { x: 43, z: 12.3 }, { x: 37, z: 20.3 }, { x: 16.8, z: 18.6 }, { x: 50, z: 22 }, { x: 58, z: 21.6 }];
const QUAY_HANDS = [{ x: 17.5, z: 4.5 }, { x: 36.5, z: 4.5 }, { x: 27, z: 2.5 }];
const CAPT_FALLBACK = { x: 17, z: 16.5 };                               // in front of the deckhouse's forward door
const onShipMap = (g) => g.world?.mapId === 'harbor';
function putOnDeck(b, p) {
  b.pos.set(p.x, DECK + 0.05, p.z); b.vel.set(0, 0, 0); b.m.root.position.copy(b.pos);
  if (p.look != null) b.yaw = p.look;
  b.onDeck = true;
  return b;
}
function spawnCaptain(dir, d, at) {
  const g = dir.game, mgr = g.bots;
  if (!onShipMap(g) || (at && !inShip(at.x, at.z))) {                   // guest appearance elsewhere: a plain ground squad
    const p = at || { x: 0, z: 0 };
    return mgr.spawn(d.kind, p.x, p.z, { x: p.x, z: p.z, camp: true });
  }
  const p = at ? { x: at.x, z: at.z } : pick(DECK_SPOTS);
  const boss = mgr.spawn(d.kind, p.x, p.z, { x: 30, z: 12.2, camp: true });
  return boss ? putOnDeck(boss, p) : null;
}
function spawnDeckhand(dir, d, i, boss) {
  const mgr = dir.game.bots;
  if (!boss.onDeck) return mgr.spawn(d.escortKind, boss.pos.x + rand(-3, 3), boss.pos.z + rand(-3, 3), boss.home);
  if (i >= 2 && i - 2 < QUAY_HANDS.length && i % 2 === 0) {             // every other extra hand watches the gangways from the quay
    const q = QUAY_HANDS[(i - 2) >> 1];
    return mgr.spawn(d.escortKind, q.x, q.z, { x: q.x, z: q.z, camp: true });
  }
  const free = DECK_HANDS.filter((s) => hdist(s, boss.pos) > 2.5 && !s._used);
  const s = free.length ? pick(free) : pick(DECK_HANDS);
  s._used = true;
  const e = mgr.spawn(d.escortKind, s.x, s.z, { x: boss.pos.x, z: boss.pos.z, camp: true });
  return e ? putOnDeck(e, s) : null;
}
function aiCaptain(c, b, dt, tgt, face, hurt) {
  const S = c.squad, g = b.game;
  c.flareCd = (c.flareCd ?? rand(7, 12)) - dt; c.flares = c.flares ?? 3;
  if (!COMBAT.has(b.state) || !b.lastSeen) return undefined;
  const T = b.target && b.target.alive !== false ? b.target : null, since = g.time - b.lastSeenT;
  // ---- 汽笛: the first contact wakes the whole port
  if (!c.horn) {
    c.horn = true;
    g.audio.sfx('hb_horn', { pos: new THREE.Vector3(b.pos.x, b.pos.y + 9, b.pos.z), volume: 1 });
    S.bark('horn', true);
    if (T) {
      let n = 0;
      for (const o of g.bots.bots) {
        if (n >= 6) break;
        if (!o.alive || o === b || o.boss || o.escortOf || o.bounty || o.K?.faction !== 'scav' || !CALM.has(o.state)) continue;
        if (hdist(o.pos, b.pos) > 85 || !o.hostileTo(T)) continue;
        o.hear({ x: b.lastSeen.x, y: b.lastSeen.y, z: b.lastSeen.z }, 999, T); n++;
      }
      if (isPlayer(g, T)) g.hud.toast?.('汽笛が鳴った — まわりの敵がこちらへ向かってくる', 'warn');
    }
    c.orderT = rand(2, 3.5);
  }
  // ---- 退き際: smoke at his feet, then back to the deckhouse door (once)
  if (!c.fellBack && b.health.total < b.health.max * 0.45) {
    c.fellBack = true;
    const nav = b.mgr.nav, k = b.onDeck ? nav.nearestWalkable(CAPT_FALLBACK.x, CAPT_FALLBACK.z, 4) : -1;
    if (k >= 0) { const p = nav.center(k); c.fall = { x: p.x, z: p.z, t: 7 }; }
    g.throwables?.spawn('t_smoke', b.chestPos(new THREE.Vector3()), new THREE.Vector3(0, 1, 0), b, 0.2);
    for (const P of Object.values(b.health.parts)) P.hp = Math.min(P.max, P.hp + P.max * 0.2);   // a swig from the hip flask
    b.health.bleeding = false;
    for (const e of S.escorts) if (e.alive) e.K = { ...e.K, courage: 1 };
    S.bark('retreat', true);
  }
  if (c.fall) {
    c.fall.t -= dt;
    b.reactT = Math.max(b.reactT, 0.2);
    if (steer(b, c.st, c.fall.x, c.fall.z, 4.6, dt) || c.fall.t <= 0) c.fall = null;
    return null;
  }
  // ---- orders: flank every so often (like 轟鉄), a little faster once he is cornered
  c.orderT -= dt;
  if (c.orderT <= 0) {
    c.orderT = c.fellBack ? rand(9, 13) : rand(13, 18);
    if (S.orderFlank(b.lastSeen, 2)) { S.suppressT = 4; S.bark('flank', true); }
  }
  // ---- 信号弾: flush a target that went to ground
  if (!b.visible && since > 1.6 && since < 9 && c.flareCd <= 0 && c.flares > 0) {
    const d = hdist(b.lastSeen, b.pos);
    if (d > 6 && d < 26 && lob(g, b, 't_flash', b.lastSeen, 1.5)) { c.flares--; c.flareCd = rand(18, 26); S.bark('flare', true); S.suppressT = Math.max(S.suppressT, 3); return null; }
    c.flareCd = 3;
  }
  // ---- hold the deck: aimed bursts at the last known position while the target hides
  if (b.state === 'cover' && c.fellBack) b.setState('combat');          // last stand: no more hiding
  if (b.state === 'combat' && !b.visible && since > 0.4 && since < 5 && b.reloadT <= 0 && b.weapon.loaded > 0 && T && b.lane(b.lastSeen)) {
    b.moveDir = null;
    const p = c.supPt;
    p.x = b.lastSeen.x + rand(-1.1, 1.1); p.y = b.lastSeen.y + rand(-0.4, 0.6); p.z = b.lastSeen.z + rand(-1.1, 1.1);
    b.tryShoot(0, p);
    S.suppressT = Math.max(S.suppressT, 1.5);
    return b.lastSeen;
  }
  return undefined;
}

Object.assign(AI, { juggernaut: aiJuggernaut, laser: aiLaser, stalker: aiStalker, captain: aiCaptain });

Object.assign(BOSSES, {
  kng: {
    id: 'kng', map: 'outskirts', kind: 'b_kongo', escortKind: 'e_kongo', escorts: [2, 3], chance: 0.35, ai: 'juggernaut', look: 'juggernaut', voice: 0.6,
    title: '駐屯地の重装兵', en: 'GARRISON JUGGERNAUT', area: '軍駐屯地', music: 0.85,
    spots: [{ x: -104, z: -104 }, { x: -118, z: -98 }, { x: -98, z: -120 }],
    lines: {
      engage: ['動くな。……どうせ逃げられん。', '撃て、撃ってみろ。', '標的確認。前進する。'],
      advance: ['前進。', '止まらんぞ。', 'その壁ごと吹き飛ばす。'],
      hurt: ['効かん。', '装甲は無事だ。'],
      stim: ['まだだ……！', '薬が切れるまでは倒れん。'],
      loss: ['随伴兵、一名喪失。', '構わん、前進を続けろ。'],
    },
  },
  hsm: {
    id: 'hsm', map: 'facility', kind: 'b_hisame', escortKind: 'e_hisame', escorts: [2, 3], chance: 0.32, ai: 'laser', look: 'snow', voice: 0.95,
    title: '研究棟屋上の狙撃手', en: 'SNOWFIELD LASER SNIPER', area: '研究棟屋上', music: 1.12,
    spawn: spawnRoofSniper, escortSpawn: spawnRoofEscort, escortAi: escortHoldRoof,
    onSpawn(S) { const c = S.boss.ctl; c.pi = S.boss._spawnPi ?? 0; },
    onDeath(c) { dropLaser(c.laser); c.laser = null; c.lockHud = false; },
    lines: {
      engage: ['……捉えた。', '赤い点が見えるか。それが最期だ。', '雪の上では隠れられん。'],
      lock: ['照準、固定。', '動くな……。', '息を止めろ。'],
      relocate: ['射点を変える。', '次へ。', '……移動。'],
      hurt: ['……撃ち返してきたか。', '射点が割れた。'],
      loss: ['護衛が落ちた。', '階段を見張れ。'],
    },
  },
  obr: {
    id: 'obr', map: 'metro', kind: 'b_oboro', escortKind: 'e_oboro', escorts: [2, 2], chance: 0.3, ai: 'stalker', look: 'stalker', voice: 1.18,
    title: '霧ヶ崎の狩人', en: 'OLD TOWN STALKER', area: '寺・墓地', music: 1.3,
    spots: [{ x: -74, z: -44 }, { x: -70, z: -36 }, { x: -78, z: 31 }],
    onSpawn(S) {
      const c = S.boss.ctl;
      stealthify(S.boss, 2.4, (pos, src) => { c.heard = { x: pos.x, y: pos.y ?? 0, z: pos.z, t: S.game.time, src }; });
      for (const e of S.escorts) stealthify(e, 1.5);
    },
    lines: {
      engage: ['見つけた……。', '足音が煩いな。', '狩りの時間だ。'],
      stalk: ['……音がしたな。', 'どこへ行く？', '背中が見えるぞ。'],
      smoke: ['霧に紛れろ。', '煙だ、回り込め。'],
      flash: ['目を閉じておけ。', '眩しいぞ。'],
      retreat: ['……一度退く。', 'まだ終わらんぞ。'],
      hurt: ['……やるな。', '浅い。'],
      loss: ['影が一つ消えたか。', '……そうか。'],
    },
  },
  kur: {
    id: 'kur', map: 'harbor', kind: 'b_kuroshio', escortKind: 'e_kuroshio', escorts: [3, 4], chance: 0.3, ai: 'captain', look: 'captain', voice: 0.74,
    title: '座礁船の密輸船長', en: 'STRANDED SMUGGLER CAPTAIN', area: '貨物船「第八灰浦丸」', music: 0.94, leash: 26,
    spawn: spawnCaptain, escortSpawn: spawnDeckhand,
    onSpawn(S) {
      for (const s of DECK_HANDS) s._used = false;
      if (!S.boss.onDeck) return;
      // territory = the weather deck (and the gangway heads), not a circle around wherever he happened to stand
      S.zone.x = 30; S.zone.z = 17; S.zone.r = 24;
      S.boss.leash = { x: 30, z: 23, r: 20 };
      for (const e of S.escorts) e.leash = { x: 30, z: 21, r: 24 };
    },
    lines: {
      engage: ['俺の船に土足で上がるな。', '密航者か。……海に叩き込め！', '積荷に触れた奴は生かして帰さん。'],
      horn: ['汽笛を鳴らせ！ 港じゅうの連中を呼べ！', '総員、甲板へ！ 汽笛だ！'],
      flank: ['舷側から回れ！ 挟み撃ちだ！', '船首と船尾から詰めろ、逃がすな！', '甲板員、両舷に散れ！'],
      flare: ['信号弾だ、目を焼け！', '隠れても無駄だ、炙り出せ！'],
      retreat: ['……船橋まで下がる。持ち場を守れ！', '船は沈んでも、俺は沈まんぞ。'],
      hurt: ['時化に比べりゃ、そよ風だ。', 'かすり傷だ。舵は離さん。'],
      loss: ['甲板員が一人やられた！ 穴を埋めろ！', '海の男を舐めるなよ……！'],
    },
  },
});

// ---------------------------------------------------------------- loot
Object.assign(LOOT, {
  kng({ put, b }) {
    // signature gear is already on the corpse (AA-12 + 金剛面 + suit) → trophy + ammo
    put('l_kongo');
    put('a_12fl', { count: Math.round(rand(14, 20)) }); put('a_12sabot', { count: Math.round(rand(8, 14)) });
    put('m_surg'); if (Math.random() < 0.5) put('m_stim2');
    if (Math.random() < 0.175) put('l_gpu');
  },
  hsm({ put, owned }) {
    if (!owned('w_tsurara')) put('w_tsurara');
    else { put('l_optic'); put('cash', { count: Math.round(rand(60000, 100000)) }); }
    put('a_84hyb', { count: Math.round(rand(10, 18)) }); put('a_84tr', { count: Math.round(rand(6, 12)) });
    put(Math.random() < 0.5 ? 'md_12x' : 'md_supp84');
    put('m_kit');
  },
  obr({ put, owned, grid, b }) {
    // the corpse's MP5SD keeps its suppressor
    for (const it of grid.items) if (it.id === 'w_oboro' && !it.mods?.muzzle) it.mods = { ...(it.mods || {}), muzzle: newItem('md_supp9') };
    if (!owned('w_oborozuki')) put('w_oborozuki');
    else { put('l_watch'); put('cash', { count: Math.round(rand(60000, 100000)) }); }
    put('a_9ss', { count: Math.round(rand(30, 50)) });
    put('t_smoke'); put('t_flash');
    put('m_gel'); if (Math.random() < 0.4) put('l_docs');
  },
  kur({ put }) {
    // his FAL and plate carrier are on the corpse → trophy sextant, AP rounds, the smuggler's takings
    put('l_kuroshio');
    put('a_762ap', { count: Math.round(rand(40, 60)) });
    put('cash', { count: Math.round(rand(40000, 90000)) });
    put('t_flash'); put('m_surg');
    put(pick(['l_whiskey', 'l_watch', 'l_ledger']));
    if (Math.random() < 0.3) put('kc_hb_bond');                          // 保税庫カード〈黄〉
    if (Math.random() < 0.12) put('kc_hb_capt');                         // 船長室カード〈赤〉 — his own cabin
  },
});

// ---------------------------------------------------------------- per-frame: boss music + laser HUD (called by src/boss-raid.js ext.update)
let musicT = 0, hudEl = null;
export function rosterUpdate(dir, dt) {
  const g = dir.game, P = g.player;
  if (g.state !== 'raid' || !P) { musicT = 0; laserHud(false); return; }
  // boss music: a drum bar every 2.2 s while a boss fights the player
  let fight = null, lock = false;
  for (const S of dir.squads) {
    const B = S.boss;
    if (B.ctl?.lockHud && B.alive) lock = true;
    if (!B.alive || B.target !== P || !COMBAT.has(B.state) || g.time - B.lastSeenT > 12) continue;
    if (hdist(B.pos, P.pos) > 140) continue;
    fight = S;
  }
  musicT -= dt;
  if (fight && musicT <= 0) { musicT = 2.2; g.audio.sfx('boss_drum', { pitch: fight.def.music || 1 }); }
  if (!fight) musicT = Math.min(musicT, 0.6);
  laserHud(lock);
}
function laserHud(on) {
  if (!on && !hudEl) return;
  if (!hudEl) {
    hudEl = document.createElement('div');
    hudEl.className = 'h-laser';
    hudEl.innerHTML = '<b>レーザー照準</b><em>LASER LOCK</em><span>狙撃手に捕捉されている — 射線を切れ</span>';
    (document.getElementById('hud') || document.body).appendChild(hudEl);
  }
  hudEl.classList.toggle('show', !!on);
}

/** Raid start / end: remove lasers and HUD left over. */
export function rosterReset() {
  for (const L of [...LASERS]) dropLaser(L);
  laserHud(false);
  musicT = 0;
}

export const NEW_BOSSES = ['kng', 'hsm', 'obr', 'kur'];
