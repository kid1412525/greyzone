// ============================================================
// GREYZONE — 旧セーブを経済アップデートへ移す。二度実行しても同じ。現金・品・装備・進行は1つも変えない。
// ============================================================
import { Profile, SLOTS } from './inventory.js';
import { ITEMS } from './items.js';
import { roundsOf } from './mag-mix.js';
import { refValue } from './economy.js';
import { TRADERS, ensureTraders, loyalty } from './traders.js';
import { newEcon, OLD_KEY_USES } from './econ-save.js';

/** 値段を見直す前の評価額（表示用の比較にだけ使う） */
export function legacyValue(it) {
  const d = ITEMS[it.id];
  if (!d) return 0;
  let v = d.price * (d.stack ? it.count : 1);
  if (it.dur !== undefined && d.maxDur) v *= 0.35 + 0.65 * (it.dur / d.maxDur);
  const uses = d.type === 'key' ? OLD_KEY_USES[it.id] : d.uses;
  if ((d.type === 'med' || d.type === 'key') && uses > 1) v *= (it.uses ?? uses) / uses;
  if (d.type === 'key') v *= 12.5;
  if (d.type === 'weapon' && it.loaded && it.ammoType) for (const r of roundsOf(it)) v += (ITEMS[r.id]?.price || 0) * r.n;
  if (it.grid) v += it.grid.items.reduce((s, c) => s + legacyValue(c), 0);
  if (it.mods) for (const m of Object.values(it.mods)) if (m) v += legacyValue(m);
  return Math.round(v);
}

export function allItems(p) {
  return [...p.stash.items, ...(p.boxes || []), ...SLOTS.map((s) => p.equip[s]).filter(Boolean), ...p.pockets.items, ...p.secure.items, ...(p.keys?.items || [])];
}

/** → 移した時だけ { oldValue, newValue, money }。控えが書けなかった時は移行しないで 'blocked'。 */
export function migrateEcon(profile, now = Date.now()) {
  if (profile.econ?.v) return null;
  if (Profile.backupFailed) return 'blocked';
  const items = allItems(profile);
  const move = { oldValue: items.reduce((s, it) => s + legacyValue(it), 0), newValue: items.reduce((s, it) => s + refValue(it), 0), money: profile.money };
  ensureTraders(profile);
  for (const t of TRADERS) profile.traders.floor[t.id] = Math.max(profile.traders.floor[t.id] || 1, loyalty(profile, t.id));   // 今の信頼度は下げない
  profile.econ = { ...newEcon(now), move };
  return move;
}
