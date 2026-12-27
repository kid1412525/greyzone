// ============================================================
// GREYZONE — コレクション品 (red 至宝 trophies for the collection room).
// Registers 8 collectible loot items, their drop-table entries and a boss-corpse hook.
// Imported for side effects (by doors.js / ui/icons.js) before any profile is loaded,
// otherwise saved copies would be dropped by deserializeItem (unknown ids).
// All are price ≥ ₵1M → rarityOf = 5 (red) → isDisplayable (collection.js shelves).
// The first copy of each must be found in raid (it.fir); later copies can be bought from the fence.
// ============================================================
import { ITEMS, LOOT_TABLES } from './items.js';
import './keys.js';   // lk_safe table must exist before the drop entries are added
import { raidTier } from './high-rate.js';

export const COLLECT_ITEMS = {
  col_crow: { name: '黄金の鴉像「金烏」', short: '金烏', type: 'loot', w: 2, h: 2, price: 2400000, rarity: 5, collect: true, look: 'bird', color: '#d8a820',
    desc: '三本足の鴉を象った黄金の像。灰が降る前、屋敷の床の間に鎮座していたという。瞳の紅玉だけが、いまも光を返す。' },
  col_mask: { name: '翡翠の能面「泣女」', short: '泣女', type: 'loot', w: 2, h: 2, price: 1800000, rarity: 5, collect: true, look: 'mask', color: '#4aa88a',
    desc: '一枚の翡翠から彫り出された能面。傾けると泣いているようにも笑っているようにも見える。劇場の地下金庫で見つかった。' },
  col_globe: { name: '真鍮の天球儀', short: '天球儀', type: 'loot', w: 2, h: 2, price: 1500000, rarity: 5, collect: true, look: 'globe', color: '#b8923a',
    desc: '星の運行を刻んだ真鍮の天球儀。観測所の主が最後まで手放さなかった。環はまだ滑らかに回る。' },
  col_katana: { name: '古刀「灰切」', short: '灰切', type: 'loot', w: 4, h: 1, price: 3200000, rarity: 5, collect: true, look: 'sword', color: '#c8ccd2',
    desc: '灰の中でも錆びなかったと伝わる古刀。拵えは朽ちたが、刃文は今も冴えている。刀掛けごと封じられていた。' },
  col_crown: { name: '旧王朝の宝冠', short: '宝冠', type: 'loot', w: 2, h: 2, price: 5000000, rarity: 5, collect: true, look: 'crown', color: '#e0b830',
    desc: '滅んだ王朝の戴冠式で使われた宝冠。大粒の宝石が散りばめられている。軍の保管庫の最奥に、布に包まれて眠っていた。' },
  col_medal: { name: '英雄勲章「白鷹」', short: '白鷹', type: 'loot', w: 1, h: 1, price: 1200000, rarity: 5, collect: true, look: 'medal', color: '#e8e4d4',
    desc: '最高位の武勲に贈られた白鷹の勲章。授かった将校の遺品箱から出てきた。小さいが、重みは別格だ。' },
  col_vase: { name: '青磁の壺「雨過天青」', short: '青磁壺', type: 'loot', w: 2, h: 3, price: 2800000, rarity: 5, collect: true, keepSize: true, bulky: true, look: 'vase', color: '#8cc4b0',
    desc: '雨上がりの空の色と讃えられた青磁の壺。ひび一つなく残っていたのは奇跡に近い。割らずに持ち出せ。' },
  col_musicbox: { name: '宝石箱オルゴール「夜想」', short: '夜想', type: 'loot', w: 2, h: 2, price: 1600000, rarity: 5, collect: true, look: 'musicbox', color: '#7a3a5a',
    desc: '蓋を開くと夜想曲が流れる宝石箱。ゼンマイはまだ生きている。金庫の奥で、止まったはずの旋律を奏でていた。' },
};

const IDS = Object.keys(COLLECT_ITEMS);
export const COLLECT_IDS = IDS;

// Drop weights per table (each id gets w; the 'safe'-type tables have redBox so their red share is renormalised by inventory.js).
// Rarity tier multipliers (high-rate.js) then raise these for 機密 ×3.2 / 極秘 ×10 in tables without redBox.
const DROPS = {
  safe: 0.0035,      // redBox table: ≈ 12% of red finds are collectibles
  lk_safe: 0.008,    // 高級金庫 (locked room): redBox as well
  weaponbox: 0.004,
  military: 0.0025,
  airdrop: 0.02,
};

// ---- registration (idempotent) ----
for (const [id, d] of Object.entries(COLLECT_ITEMS)) if (!ITEMS[id]) ITEMS[id] = d;
for (const [table, w] of Object.entries(DROPS)) {
  const t = LOOT_TABLES[table];
  if (!t) continue;
  for (const id of IDS) if (!t.items.some((x) => x[0] === id)) t.items.push([id, w]);
}
// airdrop / lk_safe tables are created by airdrop.js / keys.js; if they load later, ensure they get entries too.
export function ensureCollectDrops() {
  for (const [table, w] of Object.entries(DROPS)) {
    const t = LOOT_TABLES[table];
    if (t) for (const id of IDS) if (!t.items.some((x) => x[0] === id)) t.items.push([id, w]);
  }
}

const BOSS_CHANCE = { normal: 0.015, kimitsu: 0.05, gokuhi: 0.1, zetsumitsu: 0.15 };
/** Boss corpse hook (bosses.js dropLoot): a small chance of one random collectible. `put(id)` stows it.
 *  tier = the difficulty the boss was spawned at (squad S.tier — boss raids keep the raid tier at 'normal'). */
export function bossCollectDrop(put, tier = raidTier()) {
  if (Math.random() < (BOSS_CHANCE[tier] ?? BOSS_CHANCE.normal)) put(IDS[Math.floor(Math.random() * IDS.length)]);
}
