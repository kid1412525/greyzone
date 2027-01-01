import { FOE_HP, BOSS_HP } from './hp-scale.js';
// Body-part health, armor penetration, hitboxes.
import { rarityOf } from './rarity.js';
import { ITEMS } from './items.js';
import { clamp } from './utils.js';

export const PARTS = ['head', 'thorax', 'stomach', 'armL', 'armR', 'legL', 'legR'];
export const PART_MAX = { head: 42, thorax: 85, stomach: 70, armL: 60, armR: 60, legL: 65, legR: 65 };
export const PART_LABEL = { head: '頭部', thorax: '胸部', stomach: '腹部', armL: '左腕', armR: '右腕', legL: '左脚', legR: '右脚' };
const VITAL = { head: true, thorax: true };

export class Health {
  constructor(mult = 1) {
    this.parts = {};
    for (const p of PARTS) this.parts[p] = { hp: Math.round(PART_MAX[p] * mult), max: Math.round(PART_MAX[p] * mult) };
    this.bleeding = false;
    this.painkiller = 0;
    this.dead = false;
    this.killedPart = null;
    this.bleedAcc = 0;
  }

  get total() { let s = 0; for (const p of PARTS) s += this.parts[p].hp; return s; }
  get max() { let s = 0; for (const p of PARTS) s += this.parts[p].max; return s; }
  blacked(p) { return this.parts[p].hp <= 0; }
  /** Something only a surgical kit can mend. */
  get injured() { return PARTS.some((p) => this.blacked(p)); }

  /** Apply damage to a part with overflow spreading (non-vital blacked parts spread 70% to the rest). */
  damage(part, dmg, soft = false) {
    if (this.dead || dmg <= 0) return;
    const P = this.parts[part];
    if (P.hp > 0) {
      const over = dmg - P.hp;
      P.hp = Math.max(0, P.hp - dmg);
      if (P.hp <= 0 && VITAL[part]) { this.die(part); return; }
      if (over > 0 && !VITAL[part]) this.spread(over * 0.7);
    } else {
      if (VITAL[part]) { this.die(part); return; }
      this.spread(dmg * 0.7);
    }
  }

  spread(amount) {
    const alive = PARTS.filter((p) => this.parts[p].hp > 0);
    if (!alive.length) { this.die('thorax'); return; }
    const each = amount / alive.length;
    for (const p of alive) {
      this.parts[p].hp = Math.max(0, this.parts[p].hp - each);
      if (this.parts[p].hp <= 0 && VITAL[p]) { this.die(p); return; }
    }
  }

  die(part) { if (this.dead) return; this.dead = true; this.killedPart = part; }

  /** Heal up to `amount` across damaged, non-blacked parts. Returns amount used. */
  heal(amount) {
    let used = 0;
    // most damaged first, vital first
    const order = PARTS.filter((p) => this.parts[p].hp > 0 && this.parts[p].hp < this.parts[p].max)
      .sort((a, b) => (VITAL[b] ? 1 : 0) - (VITAL[a] ? 1 : 0) || (this.parts[a].hp / this.parts[a].max) - (this.parts[b].hp / this.parts[b].max));
    for (const p of order) {
      const need = this.parts[p].max - this.parts[p].hp;
      const k = Math.min(need, amount - used);
      this.parts[p].hp += k; used += k;
      if (used >= amount) break;
    }
    return used;
  }

  /** Surgical: restore the first blacked part to 1/3 hp. */
  restoreOne() {
    for (const p of PARTS) if (this.parts[p].hp <= 0) { this.parts[p].hp = Math.round(this.parts[p].max * 0.33); return p; }
    return null;
  }

  update(dt) {
    if (this.dead) return;
    if (this.painkiller > 0) this.painkiller = Math.max(0, this.painkiller - dt);
    if (this.bleeding) {
      this.bleedAcc += dt * 1.1;
      if (this.bleedAcc >= 1) {
        const n = Math.floor(this.bleedAcc); this.bleedAcc -= n;
        const nonVital = ['stomach', 'armL', 'armR', 'legL', 'legR'].filter((p) => this.parts[p].hp > 0);
        if (nonVital.length) this.damage(nonVital[Math.floor(Math.random() * nonVital.length)], n, true);
        else this.damage('thorax', n, true);
      }
    }
  }

  /** Movement & aim penalties. */
  get legPenalty() { if (this.painkiller > 0) return 0; return (this.blacked('legL') ? 0.5 : 0) + (this.blacked('legR') ? 0.5 : 0); }
  get armPenalty() { if (this.painkiller > 0) return 0; return (this.blacked('armL') ? 0.5 : 0) + (this.blacked('armR') ? 0.5 : 0); }

  toUI() {
    const parts = {};
    for (const p of PARTS) parts[p] = { hp: this.parts[p].hp, max: this.parts[p].max, broken: !!this.broken?.[p] };
    return { parts, bleeding: this.bleeding, painkiller: this.painkiller };
  }
}

/** Limbs can break; nothing else on the body can. */
export const LIMBS = ['armL', 'armR', 'legL', 'legR'];
/** What a hit costs the player by where it lands (the enemy keeps its own rule: head or chest at zero = dead). */
export const PLAYER_HIT = { head: 2.5, thorax: 1.4 };

/**
 * The player: one body of 100 HP (hp-scale.js), dead only when all of it is gone. A hit always costs what it is worth: what its part cannot take, the rest of the body does.
 * Injuries are two: bleeding, and a broken arm or leg (a hit that empties the limb). A fracture slows and shakes, it costs no HP and kills nobody; kits fill the HP up again, the bone waits for the surgical kit.
 */
export class PlayerHealth extends Health {
  constructor() { super(); this.broken = {}; }
  blacked(p) { return !!this.broken[p]; }
  damage(part, dmg, soft = false) {
    if (this.dead || !(dmg > 0)) return;
    const P = this.parts[part], k = Math.min(P.hp, dmg); P.hp -= k; let left = dmg - k;
    if (P.hp <= 0 && !soft && LIMBS.includes(part)) this.broken[part] = true;
    for (let n = 0; left > 1e-4 && n < 8; n++) {
      const L = PARTS.filter((p) => this.parts[p].hp > 0); if (!L.length) break;
      const each = left / L.length; for (const p of L) { const q = this.parts[p], t = Math.min(q.hp, each); q.hp -= t; left -= t; }
    }
    if (this.total <= 1e-3) this.die(part);
  }
  heal(amount) {
    let used = 0; const L = PARTS.filter((p) => this.parts[p].hp < this.parts[p].max).sort((a, b) => this.parts[a].hp / this.parts[a].max - this.parts[b].hp / this.parts[b].max);
    for (const p of L) { const q = this.parts[p], k = Math.min(q.max - q.hp, amount - used); q.hp += k; used += k; if (used >= amount) break; }
    return used;
  }
  restoreOne() { const p = LIMBS.find((q) => this.broken[q]); if (!p) return null; this.broken[p] = false; const q = this.parts[p]; q.hp = Math.max(q.hp, Math.round(q.max * 0.33)); return p; }
}

/** Body of an enemy (or of a mate who came along): m = its kind's share. */
export const foeHealth = (m, boss) => new Health(m * FOE_HP * (boss ? BOSS_HP : 1));

const _lv = {};
/** Ammo level 1–5 (rarity tier + 1); cached per id. */
export function ammoLv(id) { return _lv[id] ??= rarityOf(id) + 1; }
/** Armor / helmet / armored-rig level 1–6 (rarity tier + 1); cached per id. */
export function armorLv(id) { return _lv['a' + id] ??= rarityOf(id) + 1; }
/** Level of an inline melee/explosive profile {dmg, pen, lv?}. */
export function profileLv(a) { return a.lv ?? (a.pen < 20 ? 1 : a.pen < 30 ? 2 : a.pen < 40 ? 3 : a.pen < 55 ? 4 : 5); }

/**
 * Level-based armor model. ammo Lv > armor Lv → full damage; equal → 25–50% (rises as the armor wears);
 * lower → fully blocked until the armor breaks (dur 0 = no protection).
 * Armor wear = ammo dmg × 0.35 × M (M by level gap d = armorLv − ammoLv: ≤1 → 1, 2 → 0.55, ≥3 → 0.15).
 * ammoId = ammo item id, or an inline { dmg, pen, lv?, bleed? } profile (melee / explosives).
 * pierce = extra share that gets through armor of the same level (signature barrels, mods.js).
 * Returns { dmg, protectedBy: 'armor'|'helmet'|null, penetrated, blocked, partial, bleed }
 */
export function resolveHit(ammoId, part, armor, helmet, dmgScale = 1, pierce = 0) {
  const isId = typeof ammoId === 'string';
  const a = isId ? ITEMS[ammoId] : ammoId;
  let base = a?.dmg * dmgScale;
  if (!Number.isFinite(base)) { console.warn('resolveHit: ダメージが数値でない', ammoId, dmgScale); base = 0; }   // NaN は視点と防具の耐久を壊す
  let prot = null;
  if ((part === 'thorax' || part === 'stomach') && armor && armor.dur > 0) prot = armor;
  else if ((part === 'armL' || part === 'armR') && armor && armor.dur > 0 && armorCoversArms(armor) && Math.random() < 0.85) prot = armor;   // purple+ armor: arm plates / sleeves (85% coverage)
  // helmet coverage: class 1 85% … class 4 100%
  else if (part === 'head' && helmet && helmet.dur > 0 && Math.random() < Math.min(1, 0.8 + ITEMS[helmet.id].armorClass * 0.05)) prot = helmet;
  let mul = 1, blocked = false, partial = false;
  if (prot) {
    const d = ITEMS[prot.id];
    const al = isId ? ammoLv(ammoId) : profileLv(a), rl = armorLv(prot.id);
    if (al > rl) mul = 1;
    else if (al === rl) { mul = Math.min(0.9, 0.25 + 0.25 * (1 - prot.dur / d.maxDur) + pierce); partial = true; }
    else { mul = 0; blocked = true; }
    const gap = rl - al, M = gap <= 1 ? 1 : gap === 2 ? 0.55 : 0.15;
    prot.dur = Math.max(0, prot.dur - base * 0.35 * M);
  }
  const dmg = base * mul;
  const bleed = dmg > 0 && dmg > 18 && Math.random() < (a?.bleed ?? 0.32);
  return { dmg, protectedBy: prot ? (part === 'head' ? 'helmet' : 'armor') : null, penetrated: mul > 0, blocked, partial, bleed };
}

/** Body armor of purple (極希少) rarity or better also protects the arms. */
export function armorCoversArms(x) {
  const d = typeof x === 'string' ? ITEMS[x] : ITEMS[x?.id] || x;
  return !!d && d.type === 'armor' && rarityOf(d) >= 3;
}

// ---------------- hitboxes ----------------
// local (x right, y up, z forward) spheres for a standing humanoid; crouch scales y
const HB = [
  ['head', 0, 1.63, 0.02, 0.13],
  ['thorax', 0, 1.40, 0, 0.2], ['thorax', 0, 1.24, 0, 0.2],
  ['stomach', 0, 1.04, 0, 0.19],
  ['armL', 0.30, 1.30, 0.12, 0.09], ['armL', 0.24, 1.18, 0.34, 0.08],
  ['armR', -0.30, 1.30, 0.12, 0.09], ['armR', -0.18, 1.22, 0.38, 0.08],
  ['legL', 0.12, 0.72, 0, 0.13], ['legL', 0.12, 0.30, 0, 0.11],
  ['legR', -0.12, 0.72, 0, 0.13], ['legR', -0.12, 0.30, 0, 0.11],
];

/**
 * Ray vs humanoid hitboxes. pos = feet, yaw (facing, +Z forward rotated by yaw), crouch 0..1, lying (dead) skip.
 * Returns { t, part } or null.
 */
export function rayHumanoid(ox, oy, oz, dx, dy, dz, maxT, pos, yaw, crouch = 0) {
  if (crouch > 1.001) return rayHumanoidProne(ox, oy, oz, dx, dy, dz, maxT, pos, yaw, Math.min(1, crouch - 1));
  const cy = 1 - crouch * 0.32;
  // quick bounding check
  const bx = pos.x - ox, by = pos.y + 0.9 * cy - oy, bz = pos.z - oz;
  const tc = bx * dx + by * dy + bz * dz;
  if (tc < -1 || tc > maxT + 1) return null;
  const d2 = bx * bx + by * by + bz * bz - tc * tc;
  if (d2 > 1.3 * 1.3) return null;
  const s = Math.sin(yaw), c = Math.cos(yaw);
  let best = null;
  for (const [part, lx, ly, lz, r] of HB) {
    const wx = pos.x + lx * c + lz * s, wz = pos.z - lx * s + lz * c, wy = pos.y + ly * cy;
    const ex = wx - ox, ey = wy - oy, ez = wz - oz;
    const t = ex * dx + ey * dy + ez * dz;
    if (t < 0 || t > maxT) continue;
    const q = ex * ex + ey * ey + ez * ez - t * t;
    if (q > r * r) continue;
    const th = t - Math.sqrt(r * r - q);
    if (!best || th < best.t) best = { t: th, part };
  }
  return best;
}

// prone layout (stance.js): same sphere order as HB, body lying along the facing axis, head just ahead of pos
const HB_PRONE = [
  [0, 0.30, 0.22],
  [0, 0.25, -0.08], [0, 0.24, -0.32],
  [0, 0.22, -0.58],
  [0.26, 0.2, 0.05], [0.2, 0.2, 0.35],
  [-0.26, 0.2, 0.05], [-0.14, 0.22, 0.38],
  [0.13, 0.15, -0.95], [0.17, 0.11, -1.35],
  [-0.13, 0.15, -0.95], [-0.17, 0.11, -1.35],
];
/** rayHumanoid for crouch 1..2: pk 0 = fully crouched, 1 = flat prone. */
export function rayHumanoidProne(ox, oy, oz, dx, dy, dz, maxT, pos, yaw, pk = 1) {
  const s = Math.sin(yaw), c = Math.cos(yaw), cy = 0.68;
  let best = null;
  for (let i = 0; i < HB.length; i++) {
    const [part, hx, hy, hz, r] = HB[i], P = HB_PRONE[i];
    const lx = hx + (P[0] - hx) * pk, ly = hy * cy + (P[1] - hy * cy) * pk, lz = hz + (P[2] - hz) * pk;
    const wx = pos.x + lx * c + lz * s, wz = pos.z - lx * s + lz * c, wy = pos.y + ly;
    const ex = wx - ox, ey = wy - oy, ez = wz - oz;
    const t = ex * dx + ey * dy + ez * dz;
    if (t < 0 || t > maxT) continue;
    const q = ex * ex + ey * ey + ez * ez - t * t;
    if (q > r * r) continue;
    const th = t - Math.sqrt(r * r - q);
    if (!best || th < best.t) best = { t: th, part };
  }
  return best;
}
