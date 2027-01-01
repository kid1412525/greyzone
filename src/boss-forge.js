// ============================================================
// GREYZONE — 討伐工房: what a boss raid leaves behind becomes guns, finishes and pieces for the hideout that cannot be had in any other way.
// 討伐章 (l_bossmedal) lies in every reward case; 遺品 are the bosses' own things. Screen: src/ui/boss-forge-ui.js.
// ============================================================
import { ITEMS } from './items.js';
import { newItem } from './inventory.js';
import { ensureDecor, DECOR_BY_ID } from './hideout-decor.js';
import { SKINS } from './skins.js';
import { mailPush } from './base.js';
import { spend } from './econ-funds.js';
import { MASTER } from './master-custom.js';

/** Relics of the bosses (any of them counts as 遺品). */
export const RELICS = ['l_cmdkey', 'l_optic', 'l_kongo', 'l_kuroshio', 'l_yamanari', 'l_suzuran', 'l_orihime', 'l_sekimori', 'l_fuka', 'l_mogura', 'l_tobi', 'l_nowaki', 'l_hakuen', 'l_kumabachi', 'l_shiranui', 'l_tenbin', 'l_rashin', 'l_yako', 'l_raicho'];
/** 羅刹・白虹・宵闇の専用品（決定 B: 1丁ぶんで討伐章6・製作費90万）。銃身=元のボス銃＋その銃の遺品＋章2＋30万、残り4点=章1＋15万＋遺品1（2点はその銃の遺品、2点はどれでも）。
 * 部品がゲームの品一覧に入るまで何も出ない。 */
export function masterForgeRows() {
  return [['w_rasetsu', 'w_kongo', 'l_kongo'], ['w_hakko', 'w_hisame', 'l_optic'], ['w_yoiyami', 'w_oboro', 'l_cmdkey']].flatMap(([gun, from, relic]) => {
    const parts = Object.entries(MASTER[gun].need), rest = parts.filter(([slot]) => slot !== 'barrel');
    if (!parts.every(([, id]) => ITEMS[id])) return [];
    return parts.map(([slot, part]) => (slot === 'barrel' ? { id: `f_${part}`, part, cost: 300000, need: [[from, 1], [relic, 1], ['l_bossmedal', 2]] }
      : { id: `f_${part}`, part, cost: 150000, need: [[rest.findIndex((r) => r[1] === part) < 2 ? relic : 'relic', 1], ['l_bossmedal', 1]] }));
  });
}
/** give: item | part(何度でも作れる) | skin | decor. cost: 製作費. need: [id, n]; id 'relic' = any relic. */
export const FORGE = [
  { id: 'f_rasetsu', item: 'w_rasetsu', need: [['w_kongo', 1], ['l_kongo', 1], ['l_bossmedal', 4]] },
  { id: 'f_hakko', item: 'w_hakko', need: [['w_hisame', 1], ['l_optic', 1], ['l_bossmedal', 4]] },
  { id: 'f_yoiyami', item: 'w_yoiyami', need: [['w_oboro', 1], ['l_cmdkey', 1], ['l_bossmedal', 4]] },
  { id: 'f_kbmag', part: 'md_kb_mag', cost: 150000, need: [['l_kumabachi', 2], ['l_bossmedal', 5]] },
  ...masterForgeRows(),
  { id: 'f_s_rasetsu', skin: 'r_rasetsu', need: [['l_bossmedal', 2], ['relic', 2]] },
  { id: 'f_s_hakko', skin: 'r_hakko', need: [['l_bossmedal', 2], ['relic', 2]] },
  { id: 'f_s_yoiyami', skin: 'r_yoiyami', need: [['l_bossmedal', 2], ['relic', 2]] },
  { id: 'f_s_shuryo', skin: 'r_shuryo', need: [['l_bossmedal', 5], ['relic', 3]] },
  { id: 'f_poster', decor: 'poster_hunt', need: [['l_bossmedal', 1], ['relic', 1]] },
  { id: 'f_flag', decor: 'flag_hunt', need: [['l_bossmedal', 2], ['relic', 1]] },
  { id: 'f_neon', decor: 'neon_hunt', need: [['l_bossmedal', 3], ['relic', 2]] },
];
const fits = (it, id) => (id === 'relic' ? RELICS.includes(it.id) : it.id === id) && !it.fav && !it.locked;
/** Everything that may be used: the stash and its boxes, boxed things first come last. Guns with parts on them are left alone. */
function pool(p, id) { const L = []; for (const G of [p.stash, ...(p.boxes || []).map((b) => b?.grid || b)]) for (const it of G?.items || []) if (fits(it, id) && !Object.values(it.mods || {}).some(Boolean)) L.push([G, it]); return L; }
export const have = (p, id) => pool(p, id).reduce((n, [, it]) => n + (it.count || it.n || 1), 0);
export const owned = (p, r) => (r.skin ? p.skins.includes(r.skin) : r.decor ? ensureDecor(p).owned.includes(r.decor) : false);
export const nameOf = (r) => (r.item || r.part ? ITEMS[r.item || r.part].name : r.skin ? `塗装「${SKINS[r.skin].name}」` : DECOR_BY_ID[r.decor].name);
export const needName = (id) => (id === 'relic' ? 'ボスの遺品（どれでも）' : ITEMS[id].name);
/** The relics that would go for `n` of them: the cheapest first. */
const cheap = (L) => L.sort((a, b) => (ITEMS[a[1].id].price || 0) - (ITEMS[b[1].id].price || 0));
export function forgeState(p, r) { const need = r.need.map(([id, n]) => ({ id, n, have: have(p, id) })), own = owned(p, r); return { need, own, short: Math.max(0, (r.cost || 0) - (p.money || 0)), ok: !own && need.every((x) => x.have >= x.n) && (p.money || 0) >= (r.cost || 0) }; }
export function forge(p, rid) {
  const r = FORGE.find((x) => x.id === rid), st = r && forgeState(p, r); if (!st?.ok) return { ok: false, why: st?.short ? '製作費が足りない' : '素材が足りない' };
  spend(p, r.cost || 0, 'fee');
  const used = [];
  for (const [id, n] of r.need) { let left = n; for (const [G, it] of cheap(pool(p, id))) { if (left <= 0) break; const c = it.count || 1, t = Math.min(c, left); left -= t; if (t < c) it.count = c - t; else G.remove(it); used.push(it.id); } }
  if (r.item) { mailPush(p, Object.assign(newItem(r.item), { skin: ITEMS[r.item].skin }), 'bench'); if (!p.skins.includes(ITEMS[r.item].skin)) p.skins.push(ITEMS[r.item].skin); }   // its finish comes with it
  else if (r.part) mailPush(p, newItem(r.part), 'bench');
  else if (r.skin) p.skins.push(r.skin);
  else { const s = ensureDecor(p); s.owned.push(r.decor); s.on[DECOR_BY_ID[r.decor].slot] = r.decor; }
  return { ok: true, used };
}
