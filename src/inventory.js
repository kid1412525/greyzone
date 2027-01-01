// ============================================================
// Inventory data model: item instances, grids, profile & save.
// Pure logic — no DOM, no three.js. Shared by raid + UI.
// ============================================================
import { roundsOf } from './mag-mix.js';
import { loadKeys, saveKeys } from './key-pouch.js';
import { ITEMS, LOOT_TABLES, def, normId, migrateAmmoIds } from './items.js';
import { cleanGunPresets } from './gun-presets.js';   // gunsmith build presets
import { pouchesOf } from './container-rules.js';
import { refValue, sellAmount, tuneKey } from './economy.js';
import { tableK, redGunK, scaleRolls, PART_ADD, KEY_WEIGHT } from './supply.js';
import { saveKey, newEcon, OLD_KEY_USES } from './econ-save.js';
import { rarityOf } from './rarity.js';
import { rateWeight, raidTier, highRate, raidMap, sawMelee, meleeClaimed, mapRare } from './high-rate.js';   // ハイレートマッチ: rarer loot   // daily market swings for loot sell prices

let _uid = 1;
const nextUid = () => (_uid++).toString(36) + Math.random().toString(36).slice(2, 6);

/**
 * Item instance shape:
 * { uid, id, count, rot:boolean, x, y,      // x,y valid while inside a Grid
 *   dur?, loaded?, ammoType?, uses?, grid? }  // per-type extras
 */
export function newItem(id, opts = {}) {
  id = normId(id);
  if (opts.ammoType) opts = { ...opts, ammoType: normId(opts.ammoType) };
  tuneKey(id);
  const d = ITEMS[id];
  if (!d) throw new Error('unknown item ' + id);
  const it = { uid: nextUid(), id, count: 1, rot: false, x: 0, y: 0 };
  if (d.stack) it.count = Math.max(1, Math.min(d.stack, opts.count ?? 1));
  if (d.type === 'armor' || d.type === 'helmet' || (d.type === 'rig' && d.maxDur)) it.dur = opts.dur ?? d.maxDur;
  if (d.type === 'med' || d.type === 'key' || d.type === 'repairkit' || d.type === 'tool') it.uses = opts.uses ?? d.uses;
  if (d.healPool) it.pool = opts.pool ?? d.healPool;   // m_surg2: HP pool separate from its restore uses
  if (d.type === 'weapon') { it.loaded = opts.loaded ?? 0; it.ammoType = opts.ammoType ?? defaultAmmo(d.caliber); }
  if (d.type === 'backpack' || d.type === 'rig' || d.type === 'case' || d.type === 'box') it.grid = containerGrid(d);   // case = key case (keycase.js), box = stash box (stash-box.js)
  return it;
}

/** Tag a bag / rig grid with its kind + rig compartments (re-derived from the def, never saved). */
export function containerGrid(d, g = new Grid(d.gw, d.gh)) {
  g.kind = d.type;
  if (d.type === 'rig' || d.type === 'case') { g.w = d.gw; g.h = d.gh; }
  if (d.type === 'backpack') { g.w = Math.max(g.w, d.gw); g.h = Math.max(g.h, d.gh); }      // a pack saved when it was smaller grows with its def; what lies in it stays where it is
  if (d.type === 'case') g.unit = true;   // key case: every stored item takes exactly 1 cell
  if (d.type === 'box') { g.w = d.gw; g.h = d.gh; g.kind = `box:${d.accept || 'any'}`; }   // stash box: kind carries what it accepts (stash-box.js)
  g.parts = pouchesOf(d);
  return g;
}

/** `n` units of a stackable item as stacks no bigger than its stack size (newItem clamps one stack, so a 100-round belt needs two). */
export function newStacks(id, n) {
  const max = ITEMS[normId(id)]?.stack || 1, out = [];
  for (let left = Math.floor(n); left > 0; left -= max) out.push(newItem(id, { count: Math.min(max, left) }));
  return out;
}

/** Put every item into `grid`, or none of them: autoAdd tops up existing stacks before it fails, so those counts are put back too. */
export function addAllOrNone(grid, items) {
  const snap = grid.items.map((o) => [o, o.count, o.x, o.y, o.rot]), counts = items.map((it) => it.count);
  for (const it of items) {
    if (grid.autoAdd(it)) continue;
    grid.items.length = 0;
    for (const [o, count, x, y, rot] of snap) { Object.assign(o, { count, x, y, rot }); grid.items.push(o); }
    items.forEach((x, i) => { x.count = counts[i]; });
    return false;
  }
  return true;
}

export function defaultAmmo(caliber) {
  for (const [id, d] of Object.entries(ITEMS)) if (d.type === 'ammo' && d.caliber === caliber) return id;
  return null;
}

export function sizeOf(it) {
  const d = def(it);
  return it.rot ? { w: d.h, h: d.w } : { w: d.w, h: d.h };
}

/** Footprint of `it` inside `grid` (key-case grids store everything as 1×1). */
export function footprint(it, grid) {
  return grid?.unit ? { w: 1, h: 1 } : sizeOf(it);
}

export function isStackable(it) { return !!def(it).stack; }

/** 基準価値（中身・装着部品・装填弾を含む）。参加条件・保険・総資産・並べ替えに使う。売る額は traders.js。 */
export const itemValue = (it) => refValue(it);
/** 商人を通さない時の売値の目安（得意でない商人の額） */
export function sellValue(it) {
  if (def(it).type === 'cash') return it.count;
  return sellAmount(it, () => 0.9);
}

// ------------------------------------------------------------
/** A pouch that is taller than wide, turned on its side (2×3 → 3×2). Every item is turned with it, so everything still fits. */
export function wideGrid(g) {
  if (g.h <= g.w || g.parts) return g;
  [g.w, g.h] = [g.h, g.w];
  for (const it of g.items) { [it.x, it.y] = [it.y, it.x]; it.rot = !it.rot; }
  return g;
}

/** お気に入り (fav) と売却ロック (locked) の印が同じ山どうしだけをまとめる（まとめると片方の印が消えるため）。 */
export const sameMark = (a, b) => !a.fav === !b.fav && !a.locked === !b.locked;

export class Grid {
  constructor(w, h) { this.w = w; this.h = h; this.items = []; }

  /** Can `it` (with rotation `rot`) be placed at x,y? `ignore` = instance to ignore (when moving inside same grid). */
  fits(it, x, y, rot = it.rot, ignore = null) {
    const d = def(it);
    const w = this.unit ? 1 : rot ? d.h : d.w, h = this.unit ? 1 : rot ? d.w : d.h;
    if (x < 0 || y < 0 || x + w > this.w || y + h > this.h) return false;
    // rig compartments: the item must sit entirely inside ONE pouch
    if (this.parts && !this.parts.some((p) => x >= p.x && y >= p.y && x + w <= p.x + p.w && y + h <= p.y + p.h)) return false;
    if (this.rule && !this.rule(it, x, y)) return false;      // key pouch: a section per map (key-pouch.js)
    for (const o of this.items) {
      if (o === it || o === ignore) continue;
      const s = footprint(o, this);
      if (x < o.x + s.w && x + w > o.x && y < o.y + s.h && y + h > o.y) return false;
    }
    return true;
  }

  /** Item occupying cell (cx,cy) or null. */
  at(cx, cy) {
    for (const o of this.items) {
      const s = footprint(o, this);
      if (cx >= o.x && cx < o.x + s.w && cy >= o.y && cy < o.y + s.h) return o;
    }
    return null;
  }

  place(it, x, y, rot = it.rot) {
    if (!this.fits(it, x, y, rot)) return false;
    it.x = x; it.y = y; it.rot = rot;
    if (!this.items.includes(it)) this.items.push(it);
    return true;
  }

  remove(it) {
    const i = this.items.indexOf(it);
    if (i >= 0) this.items.splice(i, 1);
    return i >= 0;
  }

  has(it) { return this.items.includes(it); }

  findSpot(it) {
    for (const rot of [false, true]) {
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        if (this.fits(it, x, y, rot)) return { x, y, rot };
      }
    }
    return null;
  }

  /** Merge into existing stacks first, then place remainder. Returns true if fully stored. */
  autoAdd(it) {
    const d = def(it);
    if (d.stack) {
      for (const o of this.items) {
        if (o.id !== it.id || o === it || !sameMark(o, it)) continue;
        const room = d.stack - o.count;
        if (room <= 0) continue;
        const n = Math.min(room, it.count);
        o.count += n; it.count -= n;
        if (it.count <= 0) return true;
      }
    }
    const s = this.findSpot(it) || this.repackFor(it);
    if (!s) return false;
    return this.place(it, s.x, s.y, s.rot);
  }

  /** 入らない時は箱を広げて入れる（中身を黙って消さない）。 */
  forceAdd(it) {
    if (this.autoAdd(it)) return true;
    const d = def(it);
    this.w = Math.max(this.w, d.w);
    for (let i = 0; i < 24; i++) { this.h++; if (this.autoAdd(it)) return true; }
    return false;
  }

  /**
   * Enough free cells but no gap big enough → tidy the grid (biggest items first) so `it` fits.
   * Returns the spot for `it` with the other items already moved, or null (grid untouched).
   * Small grids only (rig / pockets / bags / containers): the big stash keeps the player's own layout.
   */
  repackFor(it) {
    const cap = this.parts ? this.parts.reduce((n, q) => n + q.w * q.h, 0) : this.w * this.h;
    if (this.unit || cap > 120 || this.items.includes(it)) return null;
    const area = (o) => { const f = footprint(o, this); return f.w * f.h; };
    if (this.items.reduce((n, o) => n + area(o), 0) + area(it) > cap) return null;
    const saved = this.items.map((o) => [o, o.x, o.y, o.rot]), it0 = [it.x, it.y, it.rot];
    const all = [...this.items, it];
    const dims = (o) => { const d = def(o); return [Math.max(d.w, d.h), Math.min(d.w, d.h)]; };
    const orders = [
      (a, b) => area(b) - area(a) || dims(b)[0] - dims(a)[0],
      (a, b) => dims(b)[0] - dims(a)[0] || area(b) - area(a),
      (a, b) => dims(b)[1] - dims(a)[1] || area(b) - area(a),
    ];
    for (const ord of orders) {
      this.items.length = 0;
      let ok = true;
      for (const o of [...all].sort(ord)) {
        const sp = this.findSpot(o);
        if (!sp) { ok = false; break; }
        o.x = sp.x; o.y = sp.y; o.rot = sp.rot; this.items.push(o);
      }
      if (ok) {
        this.items.splice(this.items.indexOf(it), 1);   // caller places `it`
        return { x: it.x, y: it.y, rot: it.rot };
      }
    }
    for (const [o, x, y, r] of saved) { o.x = x; o.y = y; o.rot = r; }
    this.items.length = 0; this.items.push(...saved.map((q) => q[0]));
    [it.x, it.y, it.rot] = it0;
    return null;
  }

  /** Try to merge `it` onto stack `target` (same id). Returns leftover count. */
  static mergeStack(it, target) {
    const d = def(it);
    if (!d.stack || it.id !== target.id || it === target || !sameMark(it, target)) return it.count;
    const n = Math.min(d.stack - target.count, it.count);
    target.count += n; it.count -= n;
    return it.count;
  }

  value() { return this.items.reduce((s, it) => s + itemValue(it), 0); }

  toJSON() { return { w: this.w, h: this.h, items: this.items.map(serializeItem) }; }
  static fromJSON(o) {
    const g = new Grid(o.w, o.h);
    for (const s of o.items || []) { const it = deserializeItem(s); if (it) g.items.push(it); }
    return g;
  }
}

export function serializeItem(it) {
  if (!it) return null;
  const o = { ...it };
  if (it.grid) o.grid = it.grid.toJSON();
  return o;
}
export function deserializeItem(o) {
  if (!o || !ITEMS[o.id]) return null;
  const it = { ...o, uid: nextUid() };
  if (ITEMS[o.id].stack && !((it.count ??= 1) > 0)) return null;                     // an empty stack / a used-up med is not an item any more
  if (ITEMS[o.id].type === 'med' && it.uses !== undefined && !(it.uses > 0)) return null;
  if (o.grid) { it.grid = Grid.fromJSON(o.grid); const d = ITEMS[o.id]; if (d.type === 'backpack' || d.type === 'rig' || d.type === 'case' || d.type === 'box') containerGrid(d, it.grid); }
  if (o.mods) { it.mods = {}; for (const [k, m] of Object.entries(o.mods)) { const x = deserializeItem(m); if (x) it.mods[k] = x; } }
  return it;
}

// ------------------------------------------------------------
// Equipment slots
export const SLOTS = ['primary', 'secondary', 'helmet', 'armor', 'rig', 'backpack'];
export const SLOT_LABEL = { primary: 'メイン武器', secondary: 'サブ武器', melee: '近接武器', helmet: 'ヘルメット', armor: 'ボディアーマー', rig: 'リグ', backpack: 'バックパック' };

/** Can item instance go into equipment slot? */
export const slotRules = { fn: null };   // 特殊作戦 (src/weekly-ops.js): extra raid-time equip restrictions
export function slotAccepts(slot, it) {
  if (slotRules.fn && !slotRules.fn(slot, it)) return false;
  const d = def(it);
  if (slot === 'primary') return d.type === 'weapon';             // any weapon fits primary
  if (slot === 'secondary') return d.type === 'weapon';           // sidearm slot takes long guns too
  return d.type === slot;
}

// ------------------------------------------------------------
// Profile (persistent between raids)
const SAVE_KEY = saveKey('greyzone_profile_v1');
const BROKEN_KEY = saveKey('greyzone_broken_save');   // copy of a save that could not be read (exported with the rest by save-transfer.js)
const ECON_BACKUP = saveKey('greyzone_backup_econ1');   // 経済アップデート前のセーブの控え（一度だけ）
const REV_KEY = saveKey('greyzone_econ_rev');           // 保存の通し番号。別のタブが先に進めたら、このタブは保存しない
let seenRev = null;
const readRev = () => +(localStorage.getItem(REV_KEY) || 0);
let holding = false;   // 射撃場・訓練・対戦の間は本番の保存を書き換えない（ui/range-ui.js holdProfile）

export class Profile {
  constructor() {
    this.money = 0;
    this.stash = new Grid(10, 18);
    this.equip = { primary: null, secondary: null, helmet: null, armor: null, rig: null, backpack: null };
    this.pockets = new Grid(5, 1);
    this.secure = new Grid(2, 2);
    this.keys = loadKeys(null);   // 鍵ポーチ: keys / keycards only, never lost on death (key-pouch.js)
    this.stats = { raids: 0, survived: 0, kills: 0, deaths: 0, bestHaul: 0 };
    this.skins = [];   // unlocked weapon skins (cosmetic)
    this.kit = null;   // quick-resupply preferences (ammo choice, spare mags, meds)
    this.melee = { owned: ['w_knife'], sel: 'w_knife', skins: {} };   // melee weapons are unlocks, not items; skins: { meleeId: skinId }
    this.base = null;        // hideout facilities (src/base.js, plain JSON; normalised lazily)
    this.insurance = null;   // gear insurance (src/insurance.js, plain JSON)
    this.progress = null;    // XP / skills / tasks (src/progress.js, plain JSON; normalised lazily)
    this.goals = null;       // daily / weekly objectives, achievements, title (src/goals.js ensureGoals; plain JSON)
    this.raidLog = [];       // 持ち帰り履歴 (src/raid-log.js; plain JSON)
    this.bossRaid = null;    // boss raid records: best clear times per map (src/boss-raid.js; plain JSON)
    this.scav = null;        // scavenger raid mode: cooldown / 略奪者評価 (src/scav.js, plain JSON)
    this.season = null;      // season stats / history / rewards (src/seasons.js ensureSeason; plain JSON)
    this.mastery = null;     // weapon mastery XP per model (src/mastery.js ensureMastery; plain JSON)
    this.traders = null;     // trader loyalty: money traded / LL floors (src/traders.js ensureTraders; plain JSON)
    this.loadouts = [];      // saved loadout presets 装備セット (src/loadouts.js, plain JSON)
    this.gunPresets = [];    // gunsmith build presets 銃のカスタム構成 (src/gun-presets.js)
    this.boxes = [];         // installed stash boxes 設置スロット (src/stash-box.js; items with grids)
    this.decor = null;       // 拠点の模様替え { owned: [id], on: { slot: id } } (src/hideout-decor.js ensureDecor; plain JSON)
    this.coll = null;        // コレクション: 図鑑・展示棚・ボス討伐帳・記録 (src/collection.js ensureCollection; plain JSON)
    this.econ = null;        // 経済 (src/econ-save.js; plain JSON)
    this.master = null;      // MASTER CUSTOM の完成履歴と初回の記録 (src/master-record.js)
  }

  static starter() {
    const p = new Profile();
    p.money = 300000;
    p.econ = newEcon();
    const vk = newItem('w_vk5', { loaded: 30, ammoType: 'a_9fmj' });
    p.equip.primary = vk;
    p.equip.secondary = newItem('w_px9', { loaded: 15, ammoType: 'a_9fmj' });
    p.equip.armor = newItem('ar_soft');
    p.equip.helmet = newItem('hm_bump');
    p.equip.backpack = newItem('bp_sling');
    p.equip.rig = newItem('rig_belt');
    // in raid, ammo & meds are only usable from the rig → starter supplies go there
    for (const it of [newItem('a_9fmj', { count: 60 }), newItem('m_band'), newItem('m_kit')]) if (!p.equip.rig.grid.autoAdd(it)) p.pockets.autoAdd(it);
    p.equip.backpack.grid.autoAdd(newItem('a_9fmj', { count: 60 }));
    p.secure.autoAdd(newItem('m_band'));
    // stash starter goods
    for (const [id, n] of [['w_s12', 1], ['a_12buck', 20], ['a_12slug', 10], ['a_9fmj', 60], ['m_band', 1], ['m_pain', 1], ['bp_tac', 1], ['l_bolts', 1], ['l_wire', 1]]) {
      const it = newItem(id, { count: n });
      if (def(it).type === 'weapon') it.loaded = 0;
      p.stash.autoAdd(it);
    }
    return p;
  }

  toJSON() {
    const eq = {};
    for (const s of SLOTS) eq[s] = serializeItem(this.equip[s]);
    return { money: this.money, stash: this.stash.toJSON(), equip: eq, pockets: this.pockets.toJSON(), secure: this.secure.toJSON(), keys: saveKeys(this.keys), boxes: (this.boxes || []).map(serializeItem), stats: this.stats, skins: this.skins, kit: this.kit, melee: this.melee, base: this.base, insurance: this.insurance, progress: this.progress, scav: this.scav, traders: this.traders, goals: this.goals, loadouts: this.loadouts, lastLoadout: this.lastLoadout, gunPresets: this.gunPresets, season: this.season, mastery: this.mastery, bossRaid: this.bossRaid, raidLog: this.raidLog, decor: this.decor, coll: this.coll, econ: this.econ, master: this.master, kit900: true, ironSights: true, key10: true };
  }

  static fromJSON(o) {
    migrateAmmoIds(o);   // retired ammo ids -> kept ids (stash, nested grids, weapons, loadouts, kits)
    if (!o.kit900) {   // 応急キット 220 → 900: scale saved charges once
      const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { if (v.id === 'm_kit' && typeof v.uses === 'number') v.uses = Math.min(900, Math.round(v.uses * 900 / 220)); for (const k in v) if (v[k] && typeof v[k] === 'object') walk(v[k]); } };
      walk(o); o.kit900 = true;
    }
    if (!o.key10) {   // 鍵・カードの使用回数を10倍にした: 持っている分の残り回数も一度だけ10倍
      const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { const max = OLD_KEY_USES[v.id]; if (max && typeof v.uses === 'number') v.uses = Math.min(max, v.uses * 10); for (const k in v) if (v[k] && typeof v[k] === 'object') walk(v[k]); } };
      walk(o); o.key10 = true;
    }
    if (!o.ironSights) {   // marksman rifles used to have a scope built in; it is a part now, and whoever owned such a rifle keeps one of the same power
      const was = { w_mr762: 'md_6x', w_mk20: 'md_6x', w_sav110: 'md_6x', w_lr84: 'md_8x', w_t5000: 'md_8x', w_trg42: 'md_8x', w_mrad: 'md_8x', w_hisame: 'md_8x' };
      const walk = (v) => { if (Array.isArray(v)) return v.forEach(walk); if (!v || typeof v !== 'object') return; if (was[v.id] && !v.mods?.sight) (v.mods ||= {}).sight = { id: was[v.id], count: 1 }; if (v.grid) walk(v.grid.items); };
      walk([...(o.stash?.items || []), ...Object.values(o.equip || {}), ...(o.pockets?.items || []), ...(o.secure?.items || []), ...(Array.isArray(o.boxes) ? o.boxes : [])]); o.ironSights = true;
    }
    const p = new Profile();
    p.money = Number.isFinite(+o.money) ? +o.money : 0;
    p.skins = Array.isArray(o.skins) ? o.skins : [];
    p.master = o.master && typeof o.master === 'object' ? o.master : null;   // 公開前でも残す
    p.econ = o.econ && typeof o.econ === 'object' && !Array.isArray(o.econ) ? o.econ : null;
    p.kit = o.kit && typeof o.kit === 'object' ? o.kit : null;
    if (o.stash?.w) p.stash = Grid.fromJSON(o.stash);   // a part that is missing from the save starts empty; the rest is kept
    for (const s of SLOTS) p.equip[s] = deserializeItem(o.equip?.[s]);
    if (o.pockets?.w) p.pockets = Grid.fromJSON(o.pockets);
    if (p.pockets.h === 1 && p.pockets.w < 5) p.pockets.w = 5;   // pockets grew to 5 cells (old saves: widen, items stay)
    if (o.secure?.w) p.secure = wideGrid(Grid.fromJSON(o.secure));
    p.keys = loadKeys(o.keys); for (const it of p.keys.left || []) if (!p.stash.autoAdd(it)) p.keys.items.push(it); delete p.keys.left;      // (never seen: the sections are larger than the old pouch)
    p.boxes = Array.isArray(o.boxes) ? o.boxes.map((b) => deserializeItem(b)).filter(Boolean) : [];
    p.lastLoadout = o.lastLoadout && o.lastLoadout.equip ? o.lastLoadout : null;
    p.stats = { ...p.stats, ...(o.stats || {}) };
    // melee unlocks (+ migrate saves where knives were items in a slot or a grid)
    const owned = new Set(['w_knife', ...(Array.isArray(o.melee?.owned) ? o.melee.owned : [])]);
    if (o.equip?.melee?.id) owned.add(o.equip.melee.id);
    const sweep = (g) => { if (!g) return; for (const it of [...g.items]) { if (def(it).type === 'melee') { owned.add(it.id); g.remove(it); } else sweep(it.grid); } };
    for (const g of [p.stash, p.pockets, p.secure]) sweep(g);
    for (const s of SLOTS) sweep(p.equip[s]?.grid);
    p.melee = { owned: [...owned].filter((id) => ITEMS[id]?.type === 'melee'), sel: o.melee?.sel || o.equip?.melee?.id || 'w_knife' };
    if (!p.melee.owned.includes(p.melee.sel)) p.melee.sel = 'w_knife';
    p.melee.skins = o.melee?.skins && typeof o.melee.skins === 'object' ? { ...o.melee.skins } : {};
    p.base = o.base && typeof o.base === 'object' ? o.base : null;
    p.insurance = o.insurance && typeof o.insurance === 'object' ? o.insurance : null;
    p.progress = o.progress && typeof o.progress === 'object' ? o.progress : null;
    p.goals = o.goals && typeof o.goals === 'object' ? o.goals : null;   // normalised by ensureGoals (src/goals.js)
    p.scav = o.scav && typeof o.scav === 'object' ? o.scav : null;
    p.season = o.season && typeof o.season === 'object' ? o.season : null;     // normalised by ensureSeason (src/seasons.js)
    p.mastery = o.mastery && typeof o.mastery === 'object' ? o.mastery : null;  // normalised by ensureMastery (src/mastery.js)
    p.bossRaid = o.bossRaid && typeof o.bossRaid === 'object' ? o.bossRaid : null;
    p.coll = o.coll && typeof o.coll === 'object' && !Array.isArray(o.coll) ? o.coll : null;   // was never written before: every reload emptied the 図鑑 and the display shelves
    p.raidLog = Array.isArray(o.raidLog) ? o.raidLog : [];   // 持ち帰り履歴 (src/raid-log.js)   // boss raid records (src/boss-raid.js ensureBossRaid)
    p.traders = o.traders === undefined ? { legacy: true } : o.traders && typeof o.traders === 'object' ? o.traders : null;   // trader loyalty (src/traders.js; legacy → level-based grant)
    p.gunPresets = cleanGunPresets(o.gunPresets);   // gunsmith build presets (gun-presets.js)
    p.loadouts = Array.isArray(o.loadouts) ? o.loadouts.filter((l) => l && typeof l === 'object' && l.equip).slice(0, 8) : [];   // loadouts.js
    if (o.decor && typeof o.decor === 'object') {   // 模様替え (hideout-decor.js): keep string ids only (unknown ids stay owned but are never shown)
      const on = o.decor.on && typeof o.decor.on === 'object' && !Array.isArray(o.decor.on) ? o.decor.on : {};
      p.decor = { owned: Array.isArray(o.decor.owned) ? [...new Set(o.decor.owned.filter((x) => typeof x === 'string'))] : [], on: Object.fromEntries(Object.entries(on).filter(([k, v]) => typeof k === 'string' && typeof v === 'string')) };
    }
    return p;
  }

  /** 出撃中の記録用。保存済みのセーブの一部だけを書き換える。持ち物は書かない（書くと、途中で閉じれば拾った品を持ち帰れてしまう）。 */
  patchSave(fn) {
    try {
      if (seenRev != null && readRev() !== seenRev) { Profile.onStale?.(); return false; }
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const o = JSON.parse(raw);
      fn(o);
      localStorage.setItem(SAVE_KEY, JSON.stringify(o));
      const next = readRev() + 1;
      localStorage.setItem(REV_KEY, String(next));
      if (seenRev != null) seenRev = next;
      return true;
    }
    catch (e) { console.warn('save failed', e); try { Profile.onSaveFail?.(e); } catch (e2) { /* ui optional */ } return false; }
  }

  /** Returns false when the browser refused to store it (Profile.onSaveFail tells the player, main.js). */
  save() {
    try {
      if (seenRev != null && readRev() !== seenRev) { Profile.onStale?.(); return false; }   // 別のタブで進んでいる
      if (holding) return true;
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.toJSON()));
      const next = readRev() + 1;
      localStorage.setItem(REV_KEY, String(next));
      if (seenRev != null) seenRev = next;
      return true;
    }
    catch (e) { console.warn('save failed', e); try { Profile.onSaveFail?.(e); } catch (e2) { /* ui optional */ } return false; }
  }

  static hold(on) { holding = !!on; }
  /** 別のタブがこのタブより先に保存を進めた。 */
  static isStale() { return seenRev != null && readRev() !== seenRev; }
  static rev() { return readRev(); }

  static load() {
    let s = null;
    Profile.backupFailed = false;
    try {
      seenRev = readRev();
      s = localStorage.getItem(SAVE_KEY);
      if (s) {
        const o = JSON.parse(s);
        if (!o?.stash && !o?.equip) throw new Error('not a profile');
        if (!o.econ && localStorage.getItem(ECON_BACKUP) == null) {
          try { localStorage.setItem(ECON_BACKUP, s); } catch (e2) { Profile.backupFailed = true; }   // 控えが書けない時は移行しない
        }
        return Profile.fromJSON(o);
      }
    } catch (e) {   // unreadable save → start fresh, but keep the original: the next save overwrites the slot
      console.warn('save could not be read', e);
      try { if (s) localStorage.setItem(BROKEN_KEY, s); } catch (e2) { /* storage unavailable */ }
    }
    return Profile.starter();
  }

  static reset() { localStorage.removeItem(SAVE_KEY); seenRev = null; return Profile.starter(); }

  /** Grids carried into raid (searched in this order for ammo/meds). */
  carryGrids() {
    const g = [];
    if (this.equip.rig) g.push(this.equip.rig.grid);
    g.push(this.pockets);
    if (this.equip.backpack) g.push(this.equip.backpack.grid);
    g.push(this.secure);
    if (this.keys) g.push(this.keys);
    return g;
  }

  /** Value of everything carried (equipment + containers). */
  carriedValue() {
    let v = 0;
    for (const s of SLOTS) if (this.equip[s]) v += itemValue(this.equip[s]);
    v += this.pockets.value() + this.secure.value() + (this.keys?.value() || 0);
    return v;
  }

  /** Value of what is at risk in a raid (equipment + pockets); the secure pouch and key pouch are never lost, so they don't count. */
  /** What the entry requirement of a raid tier counts: the six worn things only, without what the rig and bag hold or what is in the pockets. */
  entryValue() {
    let v = 0;
    for (const s of SLOTS) { const it = this.equip[s]; if (it) v += itemValue({ ...it, grid: null, loaded: 0 }); }   // 着ている本体と部品だけ（装填弾・中身は数えない）
    return v;
  }

  gearValue() {
    let v = 0;
    for (const s of SLOTS) if (this.equip[s]) v += itemValue(this.equip[s]);
    return v + this.pockets.value();
  }

  /** Death: lose everything except secure container (melee weapons are unlocks and never lost). */
  loseGear() {
    for (const s of SLOTS) this.equip[s] = null;
    this.pockets = new Grid(5, 1);
  }
}

// ------------------------------------------------------------
// Melee (owned unlocks; one is selected and always carried)
const MELEE_INST = {};
/** Stable pseudo-item for the selected melee weapon (not stored in any grid). */
export function meleeItem(profile) {
  const id = profile.melee?.sel && ITEMS[profile.melee.sel] ? profile.melee.sel : 'w_knife';
  const inst = MELEE_INST[id] || (MELEE_INST[id] = { uid: 'melee-' + id, id, count: 1, loaded: 0, ammoType: null });
  const sk = profile.melee?.skins?.[id];   // cosmetic finish chosen per melee weapon
  if (sk) inst.skin = sk; else delete inst.skin;
  return inst;
}
export const ownsMelee = (profile, id) => !!profile.melee?.owned.includes(id);

// ------------------------------------------------------------
// Ammo / meds helpers (raid)
export function countAmmo(profile, ammoId) {
  let n = 0;
  for (const g of profile.carryGrids()) for (const it of g.items) if (it.id === ammoId) n += it.count;
  return n;
}

/** Ammo ids of a caliber the player is carrying, ordered by count desc. */
export function carriedAmmoTypes(profile, caliber) {
  const m = new Map();
  for (const g of profile.carryGrids()) for (const it of g.items) {
    const d = def(it);
    if (d.type === 'ammo' && d.caliber === caliber) m.set(it.id, (m.get(it.id) || 0) + it.count);
  }
  return [...m.entries()].sort((a, b) => rarityOf(a[0]) - rarityOf(b[0]) || b[1] - a[1]).map((e) => e[0]);   // by level: Lv1 (white) first = top of the R wheel
}

/** Remove up to n rounds of ammoId from carried grids. Returns number taken. */
export function takeAmmo(profile, ammoId, n) {
  let taken = 0;
  for (const g of profile.carryGrids()) {
    for (const it of [...g.items]) {
      if (it.id !== ammoId || taken >= n) continue;
      const k = Math.min(it.count, n - taken);
      it.count -= k; taken += k;
      if (it.count <= 0) g.remove(it);
    }
  }
  return taken;
}

/** Find first carried med matching predicate. Returns {item, grid}. */
export function findMed(profile, pred) {
  for (const g of profile.carryGrids()) for (const it of g.items) {
    const d = def(it);
    if (d.type === 'med' && pred(d, it)) return { item: it, grid: g };
  }
  return null;
}

// ------------------------------------------------------------
// Loot generation
/** Red (至宝) prize for the redBox target: red tier, but not keys / keycards (their own drop rates stay). */
const isRedPrize = (id) => rarityOf(id) === 5 && ITEMS[id]?.type !== 'key';
function weightedPick(list, rnd, redK = 1) {
  const W = (e) => rateWeight(e[0], e[1]) * mapRare(e[0]) * (redK !== 1 && isRedPrize(e[0]) ? redK : 1);
  const total = list.reduce((s, e) => s + W(e), 0);
  let r = rnd() * total;
  for (const e of list) { r -= W(e); if (r <= 0) return e; }
  return list[list.length - 1];
}

/**
 * 赤（至宝）の目標確率 (keycards excluded): a table may set redBox = { kimitsu: 0.13, gokuhi: 0.19 } — the chance that ONE opened
 * container holds at least one red item in that raid tier. The red entries' weight is scaled to hit it
 * (solved from the table itself, so it stays right when entries change). Cached per table + tier.
 */
const _redK = new Map();
function redBoost(tableName, t) {
  const target = raidTier() === 'zetsumitsu' ? t.redBox?.gokuhi && Math.min(0.75, t.redBox.gokuhi * 1.3) : t.redBox?.[raidTier()];
  if (!target) return 1;
  const key = tableName + ':' + raidTier() + (highRate() ? ':hr' : '') + ':' + (raidMap() || '');   // per map: other maps' keys weigh 1/3 (high-rate.js)
  if (_redK.has(key)) return _redK.get(key);
  let R = 0, N = 0;
  for (const e of t.items) { const w = rateWeight(e[0], e[1]) * mapRare(e[0]); if (isRedPrize(e[0])) R += w; else N += w; }
  for (const e of t.ghost || []) R += rateWeight(e[0], e[1]) * mapRare(e[0]);   // 表から外した赤（ダイヤ）の分
  let k = 1;
  if (R > 0 && N > 0) {
    const [a, b] = t.rolls;
    const box = (q) => { let s = 0; for (let n = a; n <= b; n++) s += 1 - Math.pow(1 - q, n); return s / (b - a + 1); };
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (box(m) < target) lo = m; else hi = m; }
    const q = (lo + hi) / 2;   // per-pick red share
    k = (q * N) / ((1 - q) * R);
  }
  _redK.set(key, k);
  return k;
}

let PARTS = null;
const partPool = () => (PARTS ||= Object.keys(ITEMS).filter((id) => ITEMS[id].type === 'mod' && !ITEMS[id].noTrade && !ITEMS[id].bossOnly && !ITEMS[id].retired && (rarityOf(id) === 2 || rarityOf(id) === 3)));
/** 難度で重みを直した表の中身 */
const weightedItems = (t, tableName, tier) => t.items.map((e) => { const k = redGunK(e[0], tableName, tier) * (ITEMS[e[0]]?.type === 'key' ? KEY_WEIGHT[tier] || 1 : 1); return k === 1 ? e : [e[0], e[1] * k, ...e.slice(2)]; });
/** 表から1品引く */
function drawItem(list, rnd, redK) {
  const [id, , range] = weightedPick(list, rnd, redK);
  const d = ITEMS[id];
  if (d.type === 'melee') sawMelee(id);
  const opts = {};
  if (range) opts.count = range[0] + Math.floor(rnd() * (range[1] - range[0] + 1));
  // armor / helmets found in containers are brand new (full durability)
  if (d.type === 'weapon') { opts.loaded = Math.floor(rnd() * d.mag); }
  return newItem(id, opts);
}

/**
 * 下読みした箱（偵察情報）を開ける時: 隠し刃をここで「出た」と記録する。
 * 先に別の所で出ていた分は、下読みしていなければそうなったように、同じ表から引き直す。
 */
export function claimPreview(grid, tableName, rnd = Math.random) {
  const t = LOOT_TABLES[tableName];
  for (const it of [...grid.items]) {
    if (ITEMS[it.id]?.type !== 'melee') continue;
    if (!meleeClaimed(it.id)) { sawMelee(it.id); continue; }
    grid.remove(it);
    grid.forceAdd(drawItem(weightedItems(t, tableName, raidTier()), rnd, redBoost(tableName, t)));
  }
}

export function generateLoot(tableName, rnd = Math.random, bonus = 0, roomK = 1) {
  const t = LOOT_TABLES[tableName];
  const grid = new Grid(t.gw, t.gh), tier = raidTier();
  const base = t.rolls[0] + Math.floor(rnd() * (t.rolls[1] - t.rolls[0] + 1)) + bonus;
  const rolls = scaleRolls(base, tableK(tableName, tier) * roomK, rnd) + (tier === 'zetsumitsu' ? 2 : 0);   // 絶密: 追加の2抽選
  const redK = redBoost(tableName, t);
  const list = weightedItems(t, tableName, tier);
  const picked = [];
  for (let i = 0; i < rolls; i++) picked.push(drawItem(list, rnd, redK));
  if (PART_ADD[tableName]) for (let i = scaleRolls(1, PART_ADD[tableName], rnd); i > 0; i--) { const pool = partPool(); picked.push(newItem(pool[Math.floor(rnd() * pool.length)])); }   // 工具箱・武器ケースの青・紫の部品
  // red prizes go in first so a bulky one is never squeezed out by the rest of the roll
  const area = (it) => def(it).w * def(it).h;
  picked.sort((a, b) => isRedPrize(b.id) - isRedPrize(a.id) || area(b) - area(a));
  for (const it of picked) grid.forceAdd(it);
  return grid;
}

/** 鍵の部屋の上乗せ（supply.js の roomBonusOf）。q 個（端数は確率）。入れ物が足りなければ下へ伸びる。 */
export function roomBonus(grid, bonus, rnd = Math.random) {
  if (!bonus) return 0;
  const n = Math.floor(bonus.q) + (rnd() < bonus.q % 1 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const [id, , range] = weightedPick(bonus.items, rnd);
    grid.forceAdd(newItem(id, range ? { count: range[0] + Math.floor(rnd() * (range[1] - range[0] + 1)) } : {}));
  }
  return n;
}

/** 上着のポケット: keys and keycards turn up here more than anywhere else (containers only; what enemies carry is rolled without it). */
export const POCKET_KEY = 0.125, CARD_SHARE = 0.5;
export function pocketKey(grid, rnd = Math.random) {
  if (rnd() >= POCKET_KEY) return null; const W = new Map();
  for (const t of Object.values(LOOT_TABLES)) for (const [id, w] of t.items || []) if (ITEMS[id]?.type === 'key' && !ITEMS[id].retired) W.set(id, Math.max(W.get(id) || 0, rateWeight(id, w)));
  const card = rnd() < CARD_SHARE, L = [...W].filter(([id]) => !!ITEMS[id].card === card), pool = L.length ? L : [...W]; let r = rnd() * pool.reduce((s, e) => s + e[1], 0);
  for (const [id, w] of pool) if ((r -= w) <= 0) { const it = newItem(id); if (!grid.autoAdd(it)) { const x = grid.items.find((q) => ITEMS[q.id]?.type !== 'key'); if (!x) return null; grid.remove(x); if (!grid.autoAdd(it)) return null; } return id; }
  return null;
}

export { ITEMS, def };
