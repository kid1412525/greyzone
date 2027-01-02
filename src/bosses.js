// GREYZONE — boss squads (ボスと護衛).
// Original boss characters, each with 2–4 escorts, rolled per raid at fixed areas of 旧第七物流区画.
// Squad AI rides on top of the regular Bot state machine through the `bot.ctl` hook (bots.js):
//   commander 「轟鉄」 — LMG suppression on the last known position, orders escorts to flank (pincer)
//   sniper    「鶚」   — perched on the admin-building roof, relocates along the roof edge after shots, scope glint
//   brute     「鬼熊」 — never hides, charges with a shotgun and bashes at contact range
// Escorts walk in formation around their boss, follow it into investigations, join its fights and avenge it.
// Also: distinct looks on the bot model, voice barks + subtitles, HUD banner, intel hint, boss-only loot.
import { rollMasterDrop } from './master-loot.js';
import { corpseStow, finishCorpse, lootGrids } from './corpse-loot.js';
import * as THREE from 'three';
import { KINDS, upgradeBotAmmo } from './bots.js';
import { ITEMS } from './items.js';
import { Grid, newItem } from './inventory.js';
import { resolveHit, foeHealth } from './combat.js';
import { clamp, damp, rand, pick, shuffle, canvasTexture } from './utils.js';
import { raidTier } from './high-rate.js';
import { bossCollectDrop } from './collectibles.js';   // コレクション品 rare corpse drop
import { collectBossKill } from './collection.js';   // コレクション: kills per boss and difficulty
// 作戦難度: boss / escort HP multipliers (機密 / 極秘 bosses soak noticeably more)
const TIER_HP = { normal: { boss: 1, escort: 1 }, kimitsu: { boss: 1.25, escort: 1.2 }, gokuhi: { boss: 1.5, escort: 1.4 }, zetsumitsu: { boss: 2, escort: 1.7 } };

/** Boss id → its own boss-only red-tier backpack (items.js bp_*), dropped at BOSS_BAG_CHANCE per kill. */
export const BOSS_BAG = { cmd: 'bp_goutetsu', snp: 'bp_misago', brt: 'bp_onikuma', kng: 'bp_kongo', hsm: 'bp_hisame', obr: 'bp_oboro' };
export const BOSS_BAG_CHANCE = 0.1;

/** 討伐 (boss raid, S.br) corpse loot by difficulty — natural boss spawns in normal raids are untouched.
 *  wear = armor / helmet / rig durability range on the corpse (shot-up gear sells for less), misc = share of the
 *  carried ammo / meds / valuables kept, cash = boss cash multiplier, bag = boss-bag chance. Expected corpse value ≈ ×0.6 / ×0.9 / ×1.1 of the old flat loot. */
export const BR_LOOT = {
  normal: { wear: [0.05, 0.3], misc: 0.3, cash: 0.4, bag: 0.05 },
  kimitsu: { wear: [0.4, 0.85], misc: 0.8, cash: 0.9, bag: 0.1 },
  gokuhi: { wear: [0.85, 1], misc: 1, cash: 1, bag: 0.2 },
  zetsumitsu: { wear: [0.9, 1], misc: 1, cash: 1, bag: 0.25 },
};
const WEAR_TYPES = new Set(['armor', 'helmet', 'rig']);
/** Boss-raid corpse: worn gear + thinner pockets at lower difficulty (call before the boss-specific loot is stowed). */
export function brWear(L, S) {
  const P = BR_LOOT[S.tier] || BR_LOOT.normal;
  for (const o of L.grid.items) {
    const d = ITEMS[o.id];
    if (d && WEAR_TYPES.has(d.type) && d.maxDur && o.dur !== undefined) o.dur = Math.min(o.dur, Math.round(d.maxDur * rand(P.wear[0], P.wear[1])));
  }
  if (P.misc >= 1) return;
  for (const { key, grid } of lootGrids(L)) {
    if (key === 'loot') continue;
    for (const it of grid.items.slice()) {
      const d = ITEMS[it.id];
      if (!d || WEAR_TYPES.has(d.type) || d.type === 'backpack' || d.type === 'weapon') continue;
      if (d.type === 'cash') it.count = Math.max(1, Math.round(it.count * P.cash));
      else if (d.stack && it.count > 1) it.count = Math.max(1, Math.round(it.count * P.misc));
      else if (Math.random() > P.misc) grid.remove(it);
    }
  }
}

// ---------------------------------------------------------------- bot kinds (registered into bots.js KINDS)
const BOSS_KINDS = {
  b_goutetsu: {
    name: '指揮官「轟鉄」', faction: 'scav', hp: 2.0, aim: 0.02, react: [0.2, 0.4], view: 62, color: 0x24272a, pants: 0x1d1f21, head: 0x86644e,
    weapons: [['w_hk416', 1]], armor: [['ar_bastion', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_556ap',
    hat: 'helmet', burst: [6, 12], courage: 1, boss: true,
  },
  e_goutetsu: {
    name: '轟鉄の親衛兵', faction: 'scav', hp: 1.3, aim: 0.027, react: [0.25, 0.5], view: 55, color: 0x2c3032, pants: 0x222527, head: 0x8a6c55,
    weapons: [['w_kr556', 4], ['w_br762', 2], ['w_lm556', 1], ['w_vk5', 1]], armor: [['ar_plate', 3], ['ar_heavy', 1]], helmet: [['hm_ball', 3], ['hm_heavy', 1]],
    hat: 'helmet', burst: [3, 6], courage: 0.95,
  },
  b_misago: {
    name: '狙撃手「鶚」', faction: 'scav', hp: 1.5, aim: 0.005, react: [0.35, 0.6], view: 150, color: 0x4a5236, pants: 0x3a3f2c, head: 0x8a6c55,
    weapons: [['w_ssg08', 1]], glass: true, armor: [['ar_plate', 1]], helmet: [['hm_ball', 1]], ammo: 'a_84hyb',
    hat: 'hood', burst: [1, 1], courage: 0.8, boss: true,
  },
  e_misago: {
    name: '鶚の観測手', faction: 'scav', hp: 1.15, aim: 0.028, react: [0.3, 0.55], view: 60, color: 0x55593e, pants: 0x3e4030, head: 0x8a6c55,
    weapons: [['w_mr762', 2], ['w_kr556', 3], ['w_br762', 1]], armor: [['ar_plate', 1]], helmet: [['hm_ball', 2], ['hm_bump', 1]],
    hat: 'boonie', burst: [2, 4], courage: 0.85,
  },
  b_onikuma: {
    name: '処刑人「鬼熊」', faction: 'scav', hp: 2.4, aim: 0.03, react: [0.15, 0.3], view: 46, color: 0x4a2e22, pants: 0x2b211b, head: 0x7a5a46,
    weapons: [['w_usas', 1]], armor: [['ar_heavy', 1]], helmet: [['hm_heavy', 1]], ammo: 'a_12buck',
    hat: 'helmet', burst: [2, 3], courage: 1, boss: true,
  },
  e_onikuma: {
    name: '鬼熊の手下', faction: 'scav', hp: 1.15, aim: 0.034, react: [0.25, 0.5], view: 48, color: 0x4f3a2c, pants: 0x30261e, head: 0x8a6c55,
    weapons: [['w_s12', 3], ['w_sa12', 1], ['w_vk5', 2], ['w_rx9', 2]], armor: [['ar_soft', 2], ['ar_plate', 2]], helmet: [['hm_bump', 2], ['hm_ball', 2]],
    hat: 'helmet', burst: [2, 4], courage: 0.9,
  },
};
Object.assign(KINDS, BOSS_KINDS);

// ---------------------------------------------------------------- boss definitions
// office (admin building) roof: x 79..105, z -96..-80, top y = 7.2 (fire-escape stairs on the east side, world.js)
const ROOF_Y = 7.2;
const ROOF = { x0: 79.6, x1: 104.4, z0: -95.4, z1: -80.6 };
const ROOF_RING = [   // perch points along the roof edge, in perimeter order
  { x: 80.4, z: -95.0 }, { x: 92, z: -95.1 }, { x: 103.6, z: -95.0 }, { x: 103.6, z: -88 },
  { x: 103.6, z: -81.0 }, { x: 92, z: -80.9 }, { x: 80.4, z: -81.0 }, { x: 80.4, z: -88 },
].map((p) => ({ ...p, look: Math.atan2(p.x - 92, p.z + 88) }));

export const BOSSES = {
  cmd: {
    id: 'cmd', map: 'outskirts', kind: 'b_goutetsu', escortKind: 'e_goutetsu', escorts: [3, 4], chance: 0.5, ai: 'commander', look: 'commander', voice: 0.82,
    title: '物流倉庫の指揮官', en: 'WAREHOUSE COMMANDER', area: '中央物流倉庫',
    spots: [{ x: -4, z: 15 }, { x: 6, z: -4 }, { x: -18, z: 16 }],
    lines: {
      engage: ['侵入者だ！ 全員、構えろ！', '俺の倉庫で好きにはさせん！', '鼠が一匹紛れ込んだぞ！'],
      flank: ['回り込め！ 左右から挟め！', '制圧射撃！ その隙に詰めろ！', '側面を取れ、逃がすな！'],
      loss: ['一人やられた！ 陣形を崩すな！', 'くそっ、補充はいないんだぞ！'],
      hurt: ['この程度で止まるか！', 'その豆鉄砲じゃ抜けんぞ！'],
    },
  },
  snp: {
    id: 'snp', map: 'outskirts', kind: 'b_misago', escortKind: 'e_misago', escorts: [2, 2], chance: 0.4, ai: 'sniper', look: 'sniper', voice: 1.05,
    title: '管理棟屋上の狙撃手', en: 'ROOFTOP MARKSMAN', area: '管理棟',
    perch: true, escortSpots: [{ x: 107.5, z: -98.5 }, { x: 92, z: -74 }],
    lines: {
      engage: ['見えているぞ。', '風、良し……照準に入った。', '屋上から丸見えだ。'],
      relocate: ['位置を変える。', '次の射点へ移る。', '……移動する。'],
      hurt: ['ちっ、撃ち返してくるか。', '射点が割れたか……！'],
      loss: ['観測手が落ちた。', '下が崩れた、警戒しろ。'],
    },
  },
  brt: {
    id: 'brt', map: 'outskirts', kind: 'b_onikuma', escortKind: 'e_onikuma', escorts: [2, 3], chance: 0.45, ai: 'brute', look: 'brute', voice: 0.68,
    title: 'コンテナヤードの処刑人', en: 'YARD BUTCHER', area: 'コンテナヤード',
    spots: [{ x: -104, z: 22 }, { x: -96, z: 8 }, { x: -112, z: 34 }],
    lines: {
      engage: ['見つけたぞォ！', '叩き潰してやる！', '逃げても無駄だ！'],
      charge: ['ウオオオッ！', 'そこを動くなァ！', '捕まえたァ！'],
      hurt: ['痛くも痒くもねぇ！', 'もっと撃ってこい！'],
      loss: ['俺の手下に何しやがる！'],
    },
  },
};

const MAX_BOSSES = { outskirts: 2, facility: 1, metro: 1 };   // per raid and map (defs carry `map`; more bosses: src/boss-roster.js)
// extension registries (filled by src/boss-roster.js): ai → fn(ctl, bot, dt, tgt, face, hurt), look → fn(bot, isBoss, helpers), boss id → fn(ctx)
export const AI = {}, LOOKS = {}, LOOT = {};
const INTEL_CHANCE = 1;       // chance a spawned boss is announced at raid start
// formation slots: a = angle from the squad heading (0 = ahead), r = radius, look = watched sector
const SLOTS = [
  { a: 2.45, r: 2.8, look: 1.1 }, { a: -2.45, r: 2.8, look: -1.1 }, { a: Math.PI, r: 4.6, look: Math.PI }, { a: 0.35, r: 4.0, look: 0.2 },
];
/** Place of the i-th escort: the four of the list (or the boss's own `slots`), further ones in an outer ring between them, never on top of each other. */
const slotOf = (d, i) => { const L = d.slots || SLOTS, s = L[i % L.length], k = Math.floor(i / L.length); return k ? { ...s, a: s.a + 0.6 * k, r: s.r + 2.2 * k, look: s.look + 0.5 * k, kneel: false } : s; };

// ---------------------------------------------------------------- looks
const MATS = new Map();
function m(color, rough = 0.85, metal = 0, emissive = 0) {
  const k = `${color}:${rough}:${metal}:${emissive}`;
  if (!MATS.has(k)) MATS.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive }));
  return MATS.get(k);
}
const G = { box: new THREE.BoxGeometry(1, 1, 1), sph: new THREE.SphereGeometry(0.5, 12, 10), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10) };
function add(parent, geo, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(G[geo], mat);
  o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = true; parent.add(o); return o;
}

function decorate(b, look, isBoss) {
  const { torso, head, arms } = b.m;
  if (look === 'commander') {
    const plate = m(0x17191b, 0.45, 0.65), red = m(0x8a1f1a, 0.6, 0.1, 0x200402);
    if (isBoss) {
      add(torso, 'box', plate, 0.43, 0.3, 0.07, 0, 0.41, 0.15);                 // chest plate
      add(torso, 'box', plate, 0.41, 0.32, 0.06, 0, 0.39, -0.15);               // back plate
      for (const s of [1, -1]) add(torso, 'box', plate, 0.17, 0.08, 0.22, 0.25 * s, 0.56, 0, 0, 0, -0.38 * s);   // pauldrons
      add(torso, 'box', red, 0.2, 0.05, 0.075, 0, 0.47, 0.19);                  // rank tab
      add(torso, 'box', m(0x3a1d1b, 0.95), 0.42, 0.64, 0.03, 0, 0.12, -0.2, 0.12);   // half cape
      add(head, 'sph', m(0x10161c, 0.12, 0.9), 0.27, 0.22, 0.2, 0, -0.02, 0.07);     // smoked full face shield
      add(head, 'box', m(0x300604, 0.3, 0.2, 0xb0200c), 0.17, 0.012, 0.02, 0, 0.02, 0.17);   // red visor slit
      add(head, 'box', plate, 0.29, 0.05, 0.3, 0, 0.115, -0.005);              // helmet brim rail
      add(head, 'box', red, 0.03, 0.035, 0.29, 0, 0.175, 0);                    // helmet stripe
    } else {
      add(torso, 'box', plate, 0.4, 0.26, 0.05, 0, 0.4, 0.15);
      add(head, 'box', m(0x15161a, 0.9), 0.23, 0.09, 0.05, 0, -0.07, 0.115);   // balaclava mouth guard
    }
    add(arms, 'cyl', red, 0.125, 0.06, 0.125, -0.22, -0.02, 0.06, 1.25);         // red armband (squad mark)
  } else if (look === 'sniper') {
    const moss = m(0x4d5733, 1), moss2 = m(0x3d4427, 1), moss3 = m(0x666a3f, 1);
    if (isBoss) {
      add(head, 'sph', moss, 0.31, 0.27, 0.32, 0, 0.04, -0.03);                // ghillie hood
      add(torso, 'box', moss2, 0.46, 0.58, 0.06, 0, 0.15, -0.17, 0.08);        // ghillie back
      for (let i = 0; i < 14; i++) {
        const s = i % 2 ? 1 : -1, k = i / 14;
        add(torso, 'box', [moss, moss2, moss3][i % 3], 0.035, rand(0.18, 0.3), 0.025, s * (0.06 + k * 0.17), 0.5 - k * 0.25, -0.2 + (i % 3) * 0.03, rand(-0.3, 0.3), 0, s * rand(0.1, 0.5));
      }
      // scope glint (screen-space sprite, faded by the angle to the player)
      const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTexture(), color: new THREE.Color(0xdff2ff).multiplyScalar(2.6), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, sizeAttenuation: false, opacity: 0 }));
      glint.scale.setScalar(0.014); glint.position.set(-0.06, 0.02, 0.3); glint.renderOrder = 5;
      head.add(glint); b.glint = glint;
    } else {
      const tan = m(0x6b6446, 0.95);
      add(head, 'cyl', tan, 0.44, 0.02, 0.44, 0, 0.1, 0);                      // boonie brim
      add(head, 'cyl', tan, 0.27, 0.11, 0.27, 0, 0.15, -0.01);                 // boonie crown
      add(torso, 'box', moss2, 0.12, 0.07, 0.06, 0.14, 0.48, 0.16);            // binocular pouch
    }
  } else if (look === 'brute') {
    const rubber = m(0x161616, 0.7), leather = m(0x3a2517, 0.9), rust = m(0x5a3622, 0.55, 0.5);
    if (isBoss) {
      b.m.root.scale.setScalar(1.1);
      add(head, 'sph', rubber, 0.2, 0.17, 0.12, 0, -0.04, 0.11);               // gas mask
      for (const s of [1, -1]) {
        add(head, 'cyl', m(0x4a4f3a, 0.6, 0.3), 0.075, 0.085, 0.075, 0.085 * s, -0.11, 0.16, 1.15, 0, 0.35 * s);   // filters
        add(head, 'sph', m(0x2a0604, 0.2, 0.3, 0x5a0e08), 0.055, 0.05, 0.03, 0.055 * s, 0.03, 0.125);           // red goggle lenses
      }
      add(torso, 'box', leather, 0.42, 0.62, 0.04, 0, 0.06, 0.17, -0.05);      // butcher's apron
      add(torso, 'box', rust, 0.21, 0.11, 0.26, 0.27, 0.56, 0, 0, 0, -0.42);   // single heavy pauldron
      for (let i = 0; i < 3; i++) add(torso, 'box', rust, 0.03, 0.06, 0.03, 0.23 + i * 0.045, 0.63 - i * 0.02, 0, 0, 0, -0.4);   // spikes
      add(torso, 'cyl', m(0x5a5a58, 0.4, 0.8), 0.04, 0.5, 0.04, 0.2, 0.32, -0.17, 0, 0, 0.9);   // chain across the back
    } else {
      add(head, 'box', m(0x6a2a1e, 0.95), 0.23, 0.09, 0.05, 0, -0.06, 0.115);  // rust bandana
      add(torso, 'box', leather, 0.38, 0.4, 0.035, 0, 0.18, 0.16);
    }
  } else LOOKS[look]?.(b, isBoss, { m, add });
}

// ---------------------------------------------------------------- movement helper (own path, independent of bot.path)
function steer(b, st, x, z, speed, dt) {
  const nav = b.mgr.nav;
  const dx = x - b.pos.x, dz = z - b.pos.z, d = Math.hypot(dx, dz);
  if (d < 0.5) { st.path = null; return true; }
  if (nav.lineWalkable(b.pos.x, b.pos.z, x, z)) {
    st.path = null;
    b.moveDir = { x: dx / d, z: dz / d, speed };
    return false;
  }
  st.repath = (st.repath || 0) - dt;
  if (!st.path && (st.fail = (st.fail || 0) - dt) > 0) { b.moveDir = null; return false; }   // no way there a moment ago: that search is the dearest of all, not one per frame
  if (!st.path || st.repath <= 0 || Math.hypot((st.goal?.x ?? 1e9) - x, (st.goal?.z ?? 1e9) - z) > 3) {
    st.path = nav.findPath(b.pos.x, b.pos.z, x, z, 4000); st.pathI = 1; st.repath = 1.0; st.goal = { x, z };
  }
  if (!st.path) { st.fail = 0.6; b.moveDir = null; return false; }
  while (st.pathI < st.path.length) {
    const p = st.path[st.pathI];
    const px = p.x - b.pos.x, pz = p.z - b.pos.z, pd = Math.hypot(px, pz);
    if (pd < 0.6) { st.pathI++; continue; }
    b.moveDir = { x: px / pd, z: pz / pd, speed };
    return false;
  }
  st.path = null; b.moveDir = null;
  return true;
}

/** At the edge of his ground with the enemy beyond it: running on the spot helps nobody, the basic fight (strafe, watch from another place: bots.js) takes over. */
export const atEdge = (b, p) => { const L = b.leash; return !!L && Math.hypot(p.x - L.x, p.z - L.z) > L.r - 1 && (!b.visible || Math.hypot(b.pos.x - L.x, b.pos.z - L.z) > L.r - 4); };

const COMBAT = new Set(['combat', 'cover']);
const CALM = new Set(['patrol', 'idle', 'escort', 'alert', 'search']);

// ---------------------------------------------------------------- squad
class Squad {
  constructor(dir, def, boss, escorts) {
    this.dir = dir; this.game = dir.game; this.def = def;
    this.boss = boss; this.escorts = escorts;
    this.heading = boss.yaw;
    this.syncT = 0; this.barkCd = 0; this.suppressT = 0;
    this.bannerT = -999; this.engaged = false; this.dead = false;
    boss.ctl = new BossCtl(this);
    escorts.forEach((e, i) => { e.ctl = new EscortCtl(this, slotOf(def, i)); });
  }

  get members() { return [this.boss, ...this.escorts]; }

  /** More people for the boss while the fight goes on (boss raid: src/boss-raid.js). */
  reinforce(n) {
    const B = this.boss, mgr = B.mgr || this.game.bots; let k = 0;
    for (let i = 0; i < n; i++) {
      const sl = slotOf(this.def, i + this.escorts.filter((q) => q.alive).length - k), a = this.heading + sl.a, e = mgr.spawn(this.def.escortKind, B.pos.x + Math.sin(a) * sl.r, B.pos.z + Math.cos(a) * sl.r, B.home); if (!e) continue;
      e.escortOf = this.def.id; decorate(e, this.def.look, false); e.ctl = new EscortCtl(this, sl); e.leash = { x: this.zone.x, z: this.zone.z, r: this.zone.r + 3 }; this.escorts.push(e); k++;
    } return k;
  }

  tick(dt) {
    const B = this.boss, g = this.game;
    this.barkCd -= dt; this.suppressT -= dt;
    const sp = Math.hypot(B.vel.x, B.vel.z);
    if (sp > 0.4) this.heading = dampHeading(this.heading, Math.atan2(B.vel.x, B.vel.z), dt);
    this.syncT -= dt;
    if (this.syncT <= 0) { this.syncT = 0.25; this.sync(); }
    // HUD banner when the boss engages the player or the player gets close
    const P = g.player;
    if (P && P.alive && g.state === 'raid') {
      const d = Math.hypot(P.pos.x - B.pos.x, P.pos.z - B.pos.z);
      const onPlayer = COMBAT.has(B.state) && B.target === P && g.time - B.lastSeenT < 6;
      if ((onPlayer || d < 14) && g.time - this.bannerT > 75) {
        this.bannerT = g.time;
        this.dir.banner(this, onPlayer ? 'engage' : 'near');
      }
    }
  }

  /** Share contact between boss and escorts. */
  sync() {
    const B = this.boss, g = this.game;
    const recent = (b) => b.lastSeen && b.target && b.target.alive !== false && g.time - b.lastSeenT < 5;
    if (COMBAT.has(B.state) && recent(B)) {
      for (const e of this.escorts) if (e.alive && CALM.has(e.state)) pull(e, B);
    } else {
      const src = this.escorts.find((e) => e.alive && COMBAT.has(e.state) && recent(e));
      if (src && CALM.has(B.state)) pull(B, src);
    }
  }

  /** Send up to n escorts around the target's sides. */
  orderFlank(T, n) {
    const B = this.boss, nav = B.mgr.nav;
    const cand = this.escorts.filter((e) => e.alive && e.state !== 'flank' && e.state !== 'cover').sort((a, b) => dist2(a.pos, T) - dist2(b.pos, T));
    const dx = T.x - B.pos.x, dz = T.z - B.pos.z, d = Math.hypot(dx, dz) || 1;
    const ux = dx / d, uz = dz / d, px = uz, pz = -ux;
    let side = Math.random() < 0.5 ? 1 : -1, sent = 0;
    for (const e of cand) {
      if (sent >= n) break;
      const r = rand(9, 13), back = rand(1, 5);
      const k = nav.nearestWalkable(T.x + px * side * r - ux * back, T.z + pz * side * r - uz * back, 6);
      if (k < 0) { side = -side; continue; }
      const c = nav.center(k);
      e.setState('flank');
      e.lastSeen = { x: T.x, y: T.y ?? 1.3, z: T.z }; e.lastSeenT = this.game.time - 1;   // before goTo: without a way he fights from here, and has to know where
      if (!e.goTo(c.x, c.z)) { e.setState('combat'); side = -side; continue; }
      e.ctl.flankT = 16;
      side = -side; sent++;
    }
    return sent;
  }

  bark(type, force = false) {
    if ((this.barkCd > 0 && !force) || !this.boss.alive) return;
    const lines = this.def.lines[type];
    if (!lines) return;
    this.barkCd = rand(6, 9);
    const g = this.game, B = this.boss;
    g.audio.sfx('boss_bark', { pos: B.eyePos(new THREE.Vector3()), pitch: this.def.voice, volume: 1 });
    g.onNoise?.(B.pos, 25, B);
    const P = g.player;
    if (P && Math.hypot(P.pos.x - B.pos.x, P.pos.z - B.pos.z) < 55) this.dir.subtitle(this, pick(lines));
  }
}

const dampHeading = (a, b, dt) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-2.5 * dt));
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
function pull(dst, src) {
  dst.target = src.target;
  dst.lastSeen = { ...src.lastSeen };
  dst.lastSeenT = src.lastSeenT;
  dst.awareness = Math.max(dst.awareness, 0.8);
  dst.setState('combat');
  dst.reactT = rand(0.3, 0.8);
}

// ---------------------------------------------------------------- escort controller
class EscortCtl {
  constructor(squad, slot) { this.squad = squad; this.slot = slot; this.st = {}; this.flankT = 0; this.heardT = -99; this.avenged = false; }

  update(b, dt, tgt) {
    const S = this.squad, B = S.boss, g = b.game;
    if (S.def.escortAi) return S.def.escortAi(this, b, dt, tgt);   // custom escort behaviour (src/boss-roster.js)
    if (!B.alive) {
      // leaderless: avenge once, then fight / patrol the camp as a regular bot
      if (b.state === 'escort' || b.state === 'flank') b.setState('patrol');
      return undefined;
    }
    if (b.state === 'flank') {
      this.flankT -= dt;
      const done = b.followPath(dt, 3.9);
      if (done || this.flankT <= 0 || !b.path) b.setState('combat');
      return null;
    }
    if (S.def.ai === 'sniper') return undefined;   // the marksman's spotters guard the building on their own
    if (b.state === 'patrol' || b.state === 'idle') { b.setState('escort'); this.heardT = b.lastSeenT; }
    if (b.state === 'escort') {
      // heard something on our own → raise the squad (the boss leads the investigation)
      if (b.lastSeen && b.lastSeenT !== this.heardT && g.time - b.lastSeenT < 5) {
        this.heardT = b.lastSeenT;
        b.setState('alert'); b.shout();
        if (B.state === 'patrol' || B.state === 'idle' || B.state === 'search') { B.lastSeen = { ...b.lastSeen }; B.lastSeenT = b.lastSeenT; B.target = b.target; B.setState('alert'); }
        return undefined;
      }
      return this.follow(b, dt);
    }
    // investigating: stick to the formation while the boss checks it out
    if ((b.state === 'alert' || b.state === 'search') && (B.state === 'alert' || B.state === 'search')) return this.follow(b, dt, 3.2);
    if (b.state === 'combat') {
      const since = g.time - b.lastSeenT;
      // suppressive fire on the commander's order
      if (S.suppressT > 0 && !b.visible && b.lastSeen && since < 6 && b.reloadT <= 0 && b.weapon.loaded > 0 && b.lane(b.lastSeen)) {   // (a wall right before him: find another place instead)
        b.moveDir = null;
        const p = this.supPt || (this.supPt = { x: 0, y: 0, z: 0 });
        p.x = b.lastSeen.x + rand(-1.2, 1.2); p.y = b.lastSeen.y + rand(-0.4, 0.6); p.z = b.lastSeen.z + rand(-1.2, 1.2);
        b.tryShoot(0, p);
        return b.lastSeen;
      }
      // stay close to the boss when we have nothing to shoot at
      const dB = Math.hypot(B.pos.x - b.pos.x, B.pos.z - b.pos.z);
      if (!b.visible && since > 2 && dB > 16) { steer(b, this.st, B.pos.x, B.pos.z, 3.6, dt); return null; }
    }
    return undefined;
  }

  follow(b, dt, maxSpeed = 2.9) {
    const S = this.squad, B = S.boss, nav = b.mgr.nav;
    const a = S.heading + this.slot.a;
    let sx = B.pos.x + Math.sin(a) * this.slot.r, sz = B.pos.z + Math.cos(a) * this.slot.r;
    if (!nav.walkable(sx, sz) || !nav.lineWalkable(B.pos.x, B.pos.z, sx, sz)) { sx = B.pos.x - Math.sin(S.heading) * 1.6; sz = B.pos.z - Math.cos(S.heading) * 1.6; }
    const d = Math.hypot(sx - b.pos.x, sz - b.pos.z);
    if (d > 0.9) {
      b.kneel = false;
      const speed = clamp(d * 0.8, 1.1, d > 8 ? 3.9 : maxSpeed);
      steer(b, this.st, sx, sz, speed, dt);
      if (b.moveDir) return null;
    }
    b.moveDir = null; b.kneel = !!this.slot.kneel && d <= 0.9;
    const la = S.heading + this.slot.look;
    return { x: b.pos.x + Math.sin(la) * 6, z: b.pos.z + Math.cos(la) * 6 };
  }

  onDeath(b, attacker) {
    const S = this.squad;
    if (S.br && b.loot) { brWear(b.loot, S); finishCorpse(b.loot); }   // 討伐: difficulty-scaled escort loot
    if (S.boss.alive && attacker && attacker !== S.boss) S.bark('loss');
  }
}

// ---------------------------------------------------------------- boss controller
class BossCtl {
  constructor(squad) {
    this.squad = squad; this.st = {}; this.engaged = false; this.orderT = 0; this.lastHp = Infinity;
    this.bashCd = 0; this.charging = false; this.supPt = { x: 0, y: 0, z: 0 };
    // sniper
    this.perchI = 0; this.reloc = null; this.shots = 0; this.shotsPer = 1; this.lastLoaded = Infinity; this.scanT = 0; this.scanA = 0; this.idleRelocT = rand(40, 70);
  }

  update(b, dt, tgt, face) {
    const S = this.squad, g = b.game;
    S.tick(dt);
    // hurt detection
    const hp = b.health.total, hurt = this.lastHp !== Infinity && hp < this.lastHp - 0.5;   // (no "hurt" on the first frame)
    this.lastHp = hp;
    if (hurt && Math.random() < 0.35) S.bark('hurt');
    const fighting = COMBAT.has(b.state);
    if (fighting && !this.engaged) {
      this.engaged = true; this.orderT = rand(1.2, 2.5);
      S.engaged = true;
      S.bark('engage', true);
    } else if (!fighting && b.state === 'patrol') { this.engaged = false; this.charging = false; }
    switch (S.def.ai) {
      case 'commander': return this.commander(b, dt, tgt, face, hurt);
      case 'sniper': return this.sniper(b, dt, tgt, face, hurt);
      case 'brute': return this.brute(b, dt, tgt, face, hurt);
    }
    const ext = AI[S.def.ai];   // registered fighting styles (src/boss-roster.js)
    if (ext) return ext(this, b, dt, tgt, face, hurt);
    return undefined;
  }

  // ----- 「轟鉄」: hold, hose the last known position with the LMG, order flanks
  commander(b, dt) {
    const S = this.squad, g = b.game;
    if (!COMBAT.has(b.state) || !b.lastSeen) return undefined;
    this.orderT -= dt;
    if (this.orderT <= 0) {
      this.orderT = rand(14, 20);
      if (S.orderFlank(b.lastSeen, 2)) { S.suppressT = 4; S.bark('flank', true); }
    }
    const since = g.time - b.lastSeenT;
    if (b.state === 'combat' && !b.visible && since > 0.4 && since < 6 && b.reloadT <= 0 && b.weapon.loaded > 0 && b.target?.alive !== false && b.lane(b.lastSeen)) {
      b.moveDir = null;   // hold ground (path stays, so the base AI doesn't re-plan every frame)
      const p = this.supPt;
      p.x = b.lastSeen.x + rand(-1.4, 1.4); p.y = b.lastSeen.y + rand(-0.5, 0.7); p.z = b.lastSeen.z + rand(-1.4, 1.4);
      b.tryShoot(0, p);
      S.suppressT = Math.max(S.suppressT, 1.5);
      return b.lastSeen;
    }
    return undefined;
  }

  // ----- 「鶚」: perched on the roof; relocate along the edge after shots or when hit; scope glint
  sniper(b, dt, tgt, face, hurt) {
    const S = this.squad, g = b.game;
    const perched = b.pos.y > ROOF_Y - 1.5 && b.pos.x > ROOF.x0 - 1 && b.pos.x < ROOF.x1 + 1 && b.pos.z > ROOF.z0 - 1 && b.pos.z < ROOF.z1 + 1;
    if (!perched) { if (b.glint) b.glint.material.opacity = 0; return undefined; }
    if (b.state === 'cover') b.setState('combat');            // no cover hopping on the roof: relocate instead
    const fighting = COMBAT.has(b.state);
    // shots fired at this perch
    const L = b.weapon.loaded;
    if (L < this.lastLoaded && fighting) { this.shots++; this.nextShot = g.time + rand(9, 12); if (this.shots >= this.shotsPer && !this.reloc) this.startReloc(b, rand(0.4, 0.9)); }
    this.lastLoaded = L;
    if (hurt && !this.reloc) this.startReloc(b, 0);
    if (!fighting) {
      this.idleRelocT -= dt;
      if (this.idleRelocT <= 0 && !this.reloc) { this.idleRelocT = rand(45, 80); this.startReloc(b, 0, true); }
    }
    let out;
    if (this.reloc) {
      const R = this.reloc;
      R.delay -= dt;
      if (R.delay > 0) { b.moveDir = null; out = fighting && b.lastSeen ? b.lastSeen : undefined; }
      else {
        const p = R.way[0];
        const dx = p.x - b.pos.x, dz = p.z - b.pos.z, d = Math.hypot(dx, dz);
        // three seconds without getting closer = something on the roof in his way: he fights from where he got to (walking he never shoots)
        R.t = (R.t || 0) + dt; if (!(d > (R.near ?? 1e9) - 0.3)) { R.near = d; R.t = 0; }
        if (d < 0.45 || R.t > 3) { if (R.t > 3) R.way.length = 0; else R.way.shift(); R.t = 0; R.near = undefined; if (!R.way.length) { this.reloc = null; this.shots = 0; this.shotsPer = Math.random() < 0.55 ? 1 : 2; } }
        b.moveDir = d > 0.01 ? { x: dx / d, z: dz / d, speed: R.calm ? 1.6 : 3.4 } : null;
        b.reactT = Math.max(b.reactT, 0.3);                    // no shooting on the move
        b.wantCrouch = false;
        out = null;
      }
    } else {
      b.moveDir = null;
      b.wantCrouch = true;
      if (fighting && b.lastSeen) out = b.visible && tgt ? tgt : b.lastSeen;
      else {
        this.scanT -= dt;
        if (this.scanT <= 0) { this.scanT = rand(3, 6); this.scanA = ROOF_RING[this.perchI].look + rand(-1.0, 1.0); }
        out = { x: b.pos.x + Math.sin(this.scanA) * 10, z: b.pos.z + Math.cos(this.scanA) * 10 };
      }
    }
    // keep him on the roof whatever the base state machine wanted
    if (b.pos.x < ROOF.x0 || b.pos.x > ROOF.x1 || b.pos.z < ROOF.z0 || b.pos.z > ROOF.z1) {
      const cx = clamp(b.pos.x, ROOF.x0 + 0.5, ROOF.x1 - 0.5), cz = clamp(b.pos.z, ROOF.z0 + 0.5, ROOF.z1 - 0.5);
      const dx = cx - b.pos.x, dz = cz - b.pos.z, d = Math.hypot(dx, dz) || 1;
      b.moveDir = { x: dx / d, z: dz / d, speed: 2 };
    }
    // a marksman's pace: he takes his time before the next round (someone up on the roof beside him is a plain fight)
    const T = b.target;
    if (g.time < (this.nextShot || 0) && !(T && T.pos.y > ROOF_Y - 1.2 && Math.hypot(T.pos.x - b.pos.x, T.pos.z - b.pos.z) < 14)) b.reactT = Math.max(b.reactT, 0.25);
    this.glint(b, g, fighting, dt);
    return out;
  }

  startReloc(b, delay, calm = false) {
    const n = ROOF_RING.length, dirn = Math.random() < 0.5 ? 1 : -1, steps = Math.random() < 0.6 ? 1 : 2;
    const way = [];
    for (let i = 1; i <= steps; i++) way.push(ROOF_RING[(this.perchI + dirn * i + n * 4) % n]);
    this.perchI = (this.perchI + dirn * steps + n * 4) % n;
    this.reloc = { way: way.map((p) => ({ x: p.x, z: p.z })), delay, calm };
    if (!calm) this.squad.bark('relocate');
  }

  glint(b, g, fighting, dt) {
    const gl = b.glint; if (!gl) return;
    const P = g.player;
    let o = 0;
    if (P && !this.reloc) {
      const dx = P.pos.x - b.pos.x, dz = P.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
      const dot = (dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)) / d;
      gl.scale.setScalar(0.013 + 0.010 * clamp((d - 12) / 60, 0, 1));   // a lens of 5 cm, not a ball around the head: small near by, from far as large as it takes to be noticed
      o = clamp((dot - 0.94) / 0.06, 0, 1) * (fighting ? 1 : 0.45) * (0.75 + 0.25 * Math.sin(g.time * 7.3 + Math.sin(g.time * 2.1) * 3)) * (d > 12 ? 1 : 0.3);
    }
    gl.material.opacity = damp(gl.material.opacity, o, 10, dt);
  }

  // ----- 「鬼熊」: charge straight in, bash at contact range, never hides for long
  brute(b, dt, tgt) {
    const S = this.squad, g = b.game;
    this.bashCd -= dt;
    if (!COMBAT.has(b.state) || !b.lastSeen) { this.charging = false; return undefined; }
    if (b.state === 'cover' && b.health.total > b.health.max * 0.25) b.setState('combat');
    if (b.state !== 'combat') return undefined;
    this.orderT -= dt;
    if (this.orderT <= 0) { this.orderT = rand(12, 18); S.orderFlank(b.lastSeen, 3); }
    const T = b.target, since = g.time - b.lastSeenT;
    if (since > 9) { this.charging = false; return undefined; }
    const tp = T && T.alive !== false && since < 1.5 ? T.pos : b.lastSeen;   // he tracks you by smell for a moment
    const d = Math.hypot(tp.x - b.pos.x, tp.z - b.pos.z);
    if (d < 32 && !atEdge(b, tp)) {
      if (!this.charging) { this.charging = true; S.bark('charge', true); }
      if (d > 1.4) steer(b, this.st, tp.x, tp.z, b.visible ? 4.4 : 4.9, dt);
      else b.moveDir = null;
      if (d < 2.1 && this.bashCd <= 0 && T && T.alive !== false && since < 0.6) this.bash(b, T);
      return b.visible && tgt ? tgt : null;
    }
    return undefined;
  }

  bash(b, T) {
    const g = b.game, P = g.player;
    this.bashCd = 1.5;
    b.recoilK = 3;
    const part = Math.random() < 0.18 ? 'head' : Math.random() < 0.7 ? 'thorax' : 'stomach';
    const res = resolveHit({ dmg: 58, pen: 30, bleed: 0.35 }, part, T.armor, T.helmet);
    const p = T === P ? P.eye.clone() : T.chestPos(new THREE.Vector3());
    if (res.protectedBy && !res.penetrated) g.audio.sfx('impact_armor', { pos: p });
    g.audio.sfx('knife_hit', { pos: p, pitch: 0.55, volume: 1 });
    T.hurt(part, res, b.pos, b);
    if (T === P) { g.camShake?.(0.45); P.vel && (P.vel.x += Math.sin(b.yaw) * 5, P.vel.z += Math.cos(b.yaw) * 5); }
  }

  onDeath(b, attacker) {
    const S = this.squad, g = b.game, P = g.player;
    S.dead = true;
    if (b.glint) b.glint.visible = false;
    S.def.onDeath?.(this, b, attacker);   // custom cleanup (laser, smoke…) (src/boss-roster.js)
    this.dropLoot(b);
    // escorts: avenge the boss
    for (const e of S.escorts) {
      if (!e.alive) continue;
      e.K = { ...e.K, courage: 1 };
      if (attacker && attacker.alive !== false && e.hostileTo(attacker)) {
        e.target = attacker; e.lastSeen = { x: attacker.pos.x, y: attacker.pos.y + 1.3, z: attacker.pos.z }; e.lastSeenT = g.time - 1;
        if (!COMBAT.has(e.state)) { e.setState('combat'); e.reactT = rand(0.2, 0.5); }
      }
    }
    if (attacker === P) {
      const st = g.profile.stats;
      st.bossKills = (st.bossKills || 0) + 1;
      st.bossKillsBy = { ...(st.bossKillsBy || {}) };
      st.bossKillsBy[S.def.id] = (st.bossKillsBy[S.def.id] || 0) + 1;
      try { collectBossKill(g.profile, S.def.id, S.tier, g.raidT || 0); } catch (e) { console.error('[collection]', e); }
      g.hud.toast(`ボス撃破 — ${S.def.title} ${b.name}`, 'good');
      g.audio.sfx('boss_down');
      this.squad.dir.banner(S, 'down');
    }
    BossDirector.ext?.onBossDown?.(S.dir, S, attacker);   // boss raid bookkeeping (src/boss-raid.js)
  }

  /** Boss corpse: roomier grid + boss-only and rare loot. */
  dropLoot(b) {
    if (!b.loot) return;
    const S = this.squad, g = b.game;
    const grid = b.loot.grid;   // gear grid (corpse-loot.js): weapons / armor show at once, the rest goes to rig / bag / pockets
    if (S.br) brWear(b.loot, S);
    const cashK = S.br ? (BR_LOOT[S.tier] || BR_LOOT.normal).cash : 1;
    const put = (id, o) => { if (ITEMS[id]) corpseStow(b.loot, newItem(id, id === 'cash' && o?.count ? { ...o, count: Math.round(o.count * cashK) } : o)); };
    const id = S.def.id;
    if (id === 'cmd') {
      put('l_cmdkey');
      put('a_556ap', { count: Math.round(rand(40, 60)) });
      put(pick(['md_drum556', 'md_supp556', 'md_mag556_40']));
      if (Math.random() < 0.5) put('m_surg');
      if (Math.random() < 0.15) put('l_gpu');
    } else if (id === 'snp') {
      put('l_optic');
      put('a_84hyb', { count: Math.round(rand(10, 20)) });
      put(Math.random() < 0.5 ? 'md_8x' : 'md_supp84');
      if (Math.random() < 0.4) put('l_lens');
      put('m_kit');
    } else if (id === 'brt') {
      if (!g.profile.melee?.owned?.includes('w_onikudaki')) put('w_onikudaki');
      else { put('l_watch'); put('cash', { count: Math.round(rand(60000, 110000)) }); }
      put('a_12slug', { count: Math.round(rand(10, 20)) });
      put('l_chain'); if (Math.random() < 0.5) put('l_whiskey');
      put('m_pain');
    } else LOOT[id]?.({ put, grid, g, b, S, owned: (mid) => !!g.profile.melee?.owned?.includes(mid) });
    if (BOSS_BAG[id] && Math.random() < (S.br ? (BR_LOOT[S.tier] || BR_LOOT.normal).bag : BOSS_BAG_CHANCE)) put(BOSS_BAG[id]);   // rare drop: this boss's own red-tier backpack
    const mc = rollMasterDrop({ boss: id, tier: S.tier, profile: g.profile, raid: S.dir });   // MASTER CUSTOM の完成品（絶密 0.5%・公開まで出ない）
    if (mc) corpseStow(b.loot, mc);
    bossCollectDrop((cid) => put(cid), S.tier);   // rare: one collection trophy (by the squad's difficulty — 討伐 keeps raidTier normal)
    finishCorpse(b.loot);
    b.loot.name = `${b.name}の死体`;
    b.loot.boss = id;
  }
}

// ---------------------------------------------------------------- director (spawning, HUD)
/** Roll which bosses spawn on a map (chance each, capped by MAX_BOSSES). Also used by the pre-raid briefing (ui/raid-briefing.js). */
export function rollBossIds(mapId) {
  const pool = Object.values(BOSSES).filter((d) => (d.map || 'outskirts') === mapId);
  return shuffle(pool.filter((d) => Math.random() < d.chance)).slice(0, MAX_BOSSES[mapId] ?? 1).map((d) => d.id);
}

let _flare = null;
/** Sun or lamp in the front lens of a scope: a hard point, four thin rays. */
function flareTexture() {
  return (_flare ||= canvasTexture(128, (c, w) => {
    const h = w / 2; c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(h, h, 0, h, h, h * 0.42); g.addColorStop(0, '#fff'); g.addColorStop(0.24, '#fff'); g.addColorStop(0.42, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w);
    for (const [a, l, b] of [[0.12, 1, 2.2], [0.12 + Math.PI / 2, 0.62, 1.8]]) for (const s of [1, -1]) { c.save(); c.translate(h, h); c.rotate(a); c.scale(s, 1); const k = c.createLinearGradient(0, 0, h * l, 0); k.addColorStop(0, 'rgba(255,255,255,0.9)'); k.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = k; c.beginPath(); c.moveTo(0, -b); c.lineTo(h * l, 0); c.lineTo(0, b); c.fill(); c.restore(); }
  }));
}

export class BossDirector {
  constructor(game) {
    this.game = game;
    this.squads = [];
    this.el = null;
    this.subEl = null;
  }

  /** Roll the boss squads for a new raid. ?boss=all|none|cmd,snp,… forces the roll (testing). Each def lives on one map (`map`). */
  onRaidStart(spawn) {
    this.squads = [];
    this.hideBanner();
    const mapId = this.game.world?.mapId || 'outskirts';
    if (BossDirector.ext?.start?.(this, spawn)) return this.squads;   // boss raid: its own roster (src/boss-raid.js)
    const q = new URLSearchParams(location.search).get('boss');
    const pool = Object.values(BOSSES).filter((d) => (d.map || 'outskirts') === mapId);
    let list;
    if (q === 'none') list = [];
    else if (q) list = q === 'all' ? pool : q.split(',').map((k) => BOSSES[k]).filter((d) => d && pool.includes(d));
    else { const planned = this.game.raidPlan?.bosses?.[mapId]?.ids;   // pre-rolled in the deploy briefing (ui/raid-briefing.js)
      list = (planned || rollBossIds(mapId)).map((k) => BOSSES[k]).filter((d) => d && pool.includes(d)); }
    for (const d of list) this.spawnSquad(d.id, spawn);
    // intel hint
    const known = this.squads.filter(() => Math.random() < INTEL_CHANCE);
    known.forEach((S, i) => setTimeout(() => {
      if (this.game.state === 'raid' && S.boss.alive) this.game.hud.toast(`情報：${S.def.area}付近で${S.boss.name}の目撃情報あり — マップ[M]とコンパスに赤で表示`, 'warn');
    }, 5200 + i * 2600));
    return this.squads;
  }

  /**
   * Spawn one squad (`id` = a BOSSES key). Optional `at` {x,z} overrides the spot.
   * opts: { escortAdd, hpMul, tier } (boss raid: stronger escorts; tier = 討伐 difficulty → TIER_HP).
   */
  spawnSquad(id, spawn = null, at = null, opts = {}) {
    const d = BOSSES[id], mgr = this.game.bots;
    if (!d) return null;
    let boss;
    if (d.spawn) {
      boss = d.spawn(this, d, at, spawn);   // custom placement (roofs, separate nav layers…)
      if (!boss) return null;
    } else if (d.perch) {
      const p = at || pick(ROOF_RING);
      boss = mgr.spawn(d.kind, p.x, p.z, { x: 92, z: -74, camp: true });
      if (!boss) return null;
      boss.pos.set(p.x, ROOF_Y + 0.05, p.z); boss.vel.set(0, 0, 0);
      boss.m.root.position.copy(boss.pos);
      boss.yaw = p.look ?? 0;
    } else {
      const sp = at || (spawn ? pick(d.spots.filter((s) => Math.hypot(s.x - spawn.x, s.z - spawn.z) > 50)) || d.spots[0] : pick(d.spots));
      boss = mgr.spawn(d.kind, sp.x, sp.z, { x: sp.x, z: sp.z, camp: true });
      if (!boss) return null;
    }
    boss.boss = d.id;
    const TH = TIER_HP[opts.tier || raidTier()] || TIER_HP.normal;   // opts.tier: boss raid difficulty   // 機密 / 極秘: tougher bosses (and escorts)
    if (TH.boss !== 1) boss.health = foeHealth(boss.K.hp * TH.boss * (boss.game?.wopsHpMul || 1), true);
    if (opts.tier) upgradeBotAmmo(boss, opts.tier);   // boss-raid difficulty: +1 enemy ammo level (bots.js)
    decorate(boss, d.look, true);
    const n = d.escorts[0] + Math.floor(Math.random() * (d.escorts[1] - d.escorts[0] + 1)) + (opts.escortAdd || 0);
    const escorts = [];
    for (let i = 0; i < n; i++) {
      let e;
      if (d.escortSpawn) e = d.escortSpawn(this, d, i, boss);
      else if (d.escortSpots) {
        const s = d.escortSpots[i % d.escortSpots.length];
        e = mgr.spawn(d.escortKind, s.x + rand(-1, 1), s.z + rand(-1, 1), { x: s.x, z: s.z, camp: true });
      } else {
        const sl = slotOf(d, i), a = boss.yaw + sl.a;
        e = (boss.mgr || mgr).spawn(d.escortKind, boss.pos.x + Math.sin(a) * sl.r, boss.pos.z + Math.cos(a) * sl.r, boss.home);
      }
      if (!e) continue;
      e.escortOf = d.id;
      if (opts.hpMul || TH.escort !== 1) e.health = foeHealth(e.K.hp * (opts.hpMul || 1) * TH.escort * (e.game?.wopsHpMul || 1));
      if (opts.tier) upgradeBotAmmo(e, opts.tier);
      decorate(e, d.look, false);
      escorts.push(e);
    }
    const S = new Squad(this, d, boss, escorts);
    S.br = !!opts.tier;   // spawned by a boss raid (src/boss-raid.js): difficulty-scaled loot (BR_LOOT)
    S.tier = opts.tier || raidTier();   // difficulty it was spawned at (コレクション: src/collection.js)
    const R = opts.leash ?? d.leash ?? 18;   // territory radius (m) — kept tight so bosses stay in their area
    S.zone = { x: boss.pos.x, z: boss.pos.z, y: boss.pos.y, r: R };   // territory shown on the map / compass
    boss.leash = { x: S.zone.x, z: S.zone.z, r: R };                    // bots.js: never leave the territory
    for (const e of escorts) { const own = Math.hypot(e.pos.x - S.zone.x, e.pos.z - S.zone.z) > R + 3; e.leash = { x: own ? e.home.x : S.zone.x, z: own ? e.home.z : S.zone.z, r: R + 3 }; }   // those who stand guard below a marksman far off on the roof keep to their own post
    this.squads.push(S);
    d.onSpawn?.(S);
    return S;
  }

  /** Per-frame (main.js updateRaid): registered extensions (boss raid HUD, boss music). */
  update(dt) {
    BossDirector.ext?.update?.(this, dt);
  }

  /** Tactical map overlay (map.js). */
  drawMap(c, mv) {
    // boss territories: red zone + name while alive, grey cross once killed
    const t = performance.now() / 1000;
    for (const S of this.squads) {
      const Z = S.zone; if (!Z) continue;
      const alive = S.boss?.alive;
      // killed: the cross goes where the body really lies (bosses move inside their zone — the roof sniper walks the whole roof ring)
      const at = !alive && S.boss?.pos ? S.boss.pos : Z;
      const x = mv.wx(at.x), y = mv.wz(at.z), r = Math.max(14, mv.wx(Z.r || 30) - mv.wx(0));
      c.save();
      if (alive) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 3);
        c.fillStyle = `rgba(220,40,30,${0.10 + 0.08 * pulse})`;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
        c.setLineDash([5, 4]); c.strokeStyle = 'rgba(255,70,55,0.9)'; c.lineWidth = 2;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
        // skull-ish marker
        c.fillStyle = '#ff4a3a'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(x, y - 2, 6.5, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillRect(x - 4, y + 2, 8, 5); c.strokeRect(x - 4, y + 2, 8, 5);
        c.fillStyle = '#000'; c.beginPath(); c.arc(x - 2.4, y - 2.5, 1.6, 0, Math.PI * 2); c.arc(x + 2.4, y - 2.5, 1.6, 0, Math.PI * 2); c.fill();
        mv.label(c, `ボス ${S.boss.name}（${S.def.area}）`, x + r * 0.7 + 4, y - r * 0.7, '#ff6a5a');
      } else {
        c.strokeStyle = 'rgba(160,155,140,0.8)'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(x - 6, y - 6); c.lineTo(x + 6, y + 6); c.moveTo(x + 6, y - 6); c.lineTo(x - 6, y + 6); c.stroke();
        mv.label(c, `${S.boss?.name || 'ボス'} 撃破${S.boss?.pos ? '（死体）' : ''}`, x + 9, y + 4, '#a8a496');
      }
      c.restore();
    }
    BossDirector.ext?.drawMap?.(this, c, mv);
  }

  /** Raid over: boss trophies the player carried out become permanent melee unlocks. */
  onRaidEnd(status) {
    this.hideBanner();
    BossDirector.ext?.end?.(this, status);   // boss raid result / cleanup (src/boss-raid.js)
    const g = this.game, P = g.profile;
    const unlocked = [];
    const sweep = (grid) => {
      if (!grid) return;
      for (const it of [...grid.items]) {
        const dd = ITEMS[it.id];
        if (dd?.type === 'melee') {      // boss trophies, and the one blade that turns up in drawers and pockets (揚羽)
          grid.remove(it);
          if (!P.melee.owned.includes(it.id)) { P.melee.owned.push(it.id); unlocked.push(dd); }
        } else if (it.grid) sweep(it.grid);
      }
    };
    for (const k of Object.keys(P.equip || {})) if (P.equip[k]?.grid) sweep(P.equip[k].grid);
    sweep(P.pockets); sweep(P.secure); sweep(P.stash);
    for (const dd of unlocked) setTimeout(() => g.hud.toast(`${dd.bossOnly ? 'ボス戦利品' : '持ち帰り'}：近接武器「${dd.name}」が解放された`, 'good'), 1200);
    this.squads = [];
    return unlocked;
  }

  // ----- HUD -----
  ensureEl() {
    if (this.el) return;
    const root = document.getElementById('hud') || document.body;
    const el = document.createElement('div');
    el.className = 'h-boss';
    el.innerHTML = '<div class="h-boss-tag"></div><div class="h-boss-name"></div><div class="h-boss-sub"></div>';
    root.appendChild(el);
    const sub = document.createElement('div');
    sub.className = 'h-boss-line';
    root.appendChild(sub);
    this.el = el; this.subEl = sub;
  }

  banner(S, kind) {
    this.ensureEl();
    const el = this.el, B = S.boss;
    el.classList.remove('show', 'down');
    void el.offsetWidth;
    el.querySelector('.h-boss-tag').innerHTML = kind === 'down' ? 'ボス撃破<em>BOSS ELIMINATED</em>' : kind === 'near' ? '危険 — ボスの気配<em>BOSS NEARBY</em>' : 'ボス交戦<em>BOSS ENGAGED</em>';
    el.querySelector('.h-boss-name').textContent = B.name;
    el.querySelector('.h-boss-sub').innerHTML = `${S.def.title}<em>${S.def.en}</em>`;
    el.classList.add('show');
    if (kind === 'down') el.classList.add('down');
    else if (kind === 'engage') this.game.audio.sfx('boss_sting');
    clearTimeout(this.bannerTO);
    this.bannerTO = setTimeout(() => el.classList.remove('show'), kind === 'down' ? 5200 : 4600);
  }

  subtitle(S, text) {
    this.ensureEl();
    const s = this.subEl;
    s.innerHTML = `<b>${S.boss.name}</b>「${text}」`;
    s.classList.remove('show'); void s.offsetWidth; s.classList.add('show');
    clearTimeout(this.subTO);
    this.subTO = setTimeout(() => s.classList.remove('show'), 3200);
  }

  hideBanner() {
    this.el?.classList.remove('show', 'down');
    this.subEl?.classList.remove('show');
  }
}

// building blocks for more boss squads (src/boss-roster.js) and the boss raid mode (src/boss-raid.js)
export { Squad, BossCtl, EscortCtl, steer, decorate, pull, COMBAT, CALM, SLOTS };
