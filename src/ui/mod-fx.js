// ============================================================
// GREYZONE — attachment effects as good / bad lists (tooltip + gunsmith chips).
// good: true = buff (green ▲), false = debuff (red ▼), null = neutral info.
// ============================================================
import { ITEMS } from '../items.js';
import { modFits, wstats, isSignature, specialText, signatureSet } from '../mods.js';
import { STATS_ALL as STATS, stats5, weaponId } from '../weapon-stats.js';   // the five player-facing stats
import { partRecoil } from '../recoil-data.js';

const sgn = (n) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)}`;
const REF_WEAPONS = ['w_kr556', 'w_vk5', 'w_px9', 'w_mr762', 'w_s12', 'w_lr84'];
const idOf = (d) => Object.keys(ITEMS).find((k) => ITEMS[k] === d) || Object.keys(ITEMS).find((k) => ITEMS[k].name === d.name && ITEMS[k].slot === d.slot);

/** Reference weapon for a mod shown out of context (tooltips): its own gun for barrels, else a typical fit. */
export function refWeapon(d) {
  if (d.only?.length) return d.only[0];
  return REF_WEAPONS.find((w) => modFits(w, d)) || Object.keys(ITEMS).find((k) => ITEMS[k].type === 'weapon' && modFits(k, d)) || null;
}

/** Five-stat deltas of fitting mod `d` to weapon (instance or id; replaces whatever is in that slot). */
export function modStatDeltas(d, weapon = null) {
  const w = weapon ? (typeof weapon === 'string' ? { id: weapon, mods: {} } : weapon) : (refWeapon(d) && { id: refWeapon(d), mods: {} });
  if (!w || !d.slot) return null;
  const mid = idOf(d);
  const without = { ...w, mods: { ...(w.mods || {}), [d.slot]: null } };
  const withM = { ...w, mods: { ...(w.mods || {}), [d.slot]: { id: mid } } };
  const a = stats5(wstats(without)), b = stats5(wstats(withM));
  if (!a || !b) return null;
  const out = {};
  for (const S of STATS) out[S.k] = b[S.k] - a[S.k];
  return out;
}

/** [{ txt, good }] for a mod def, buffs first. weapon (optional): exact deltas for that gun. */
export function modEffects(d, weapon = null) {
  const out = [];
  const add = (txt, good) => out.push({ txt, good });
  const dl = modStatDeltas(d, weapon);
  if (dl) for (const S of STATS) { const v = dl[S.k]; if (v) add(`${S.jp.replace(' / ', '/')} ${sgn(v)}`, v > 0); }
  const [rv, rh] = partRecoil(Object.keys(ITEMS).find((k) => ITEMS[k] === d), d);   // コントロール split
  if (Math.abs(rv - 1) > 0.004) add(`縦反動 ${sgn(Math.round((rv - 1) * 100))}%`, rv < 1);
  if (Math.abs(rh - 1) > 0.004) add(`横反動 ${sgn(Math.round((rh - 1) * 100))}%`, rh < 1);
  if (d.holdAdd) add(`息止め ${sgn(d.holdAdd)}秒`, d.holdAdd > 0);
  if (d.bipod) add('二脚（しゃがみ・伏せで安定）', true);
  if (d.magAdd) {
    const n = d.magTo && (d.magTo[weaponId(weapon || '')] || [...new Set(Object.values(d.magTo))].join(' / '));   // real capacity per gun (real-attachments.js)
    add(n ? `装弾数 ${n}発` : `装弾数 ${sgn(d.magAdd)}`, d.magAdd > 0);
  }
  if (d.velMul && d.velMul !== 1) add(`弾速 ${sgn(Math.round((d.velMul - 1) * 100))}%`, isSignature(d) ? true : null);
  if (isSignature(d) || d.reloadMul || d.pierce || d.autoZero) for (const t of specialText(d)) add(t, true);
  if (d.zoomRange) add(`倍率 ${d.zoomRange.join('–')}×（可変）`, null);
  else if (d.adsZoom) add(`倍率 ${d.scope ? (d.adsZoom * 1.6).toFixed(1) : d.adsZoom.toFixed(1)}×`, null);
  if (d.thermal) add('サーマル', true);
  if (d.suppressed) add(`消音（音の届く距離 ${Math.round(28 * (d.noiseMul || 1))}m）`, true);   // main.js onPlayerShot: 90 m without
  if (d.laser) add('レーザー', true);
  if (d.light) add('ライト [T]', true);
  const rank = (g) => (g === true ? 0 : g === false ? 1 : 2);
  return out.sort((a, b) => rank(a.good) - rank(b.good));
}

const cls = (g) => (g === true ? 'up' : g === false ? 'down' : '');
const arrow = (g) => (g === true ? '▲' : g === false ? '▼' : '•');

/** Chip row (gunsmith cards / pickers). */
export function modChipsHTML(d, weapon = null) {
  const fx = modEffects(d, weapon);
  return fx.length ? `<span class="gz-mfx">${fx.map((f) => `<span class="gz-mfx-c ${cls(f.good)}"><i>${arrow(f.good)}</i>${f.txt}</span>`).join('')}</span>` : '';
}

/** 専用一式: what mounting several signature parts of this gun together adds. */
function setNote(d) {
  const S = isSignature(d) && signatureSet(d.only[0]);
  if (!S) return '';
  const bolt = !!ITEMS[d.only[0]]?.modes?.includes('bolt');
  return `<div class="gz-set tip"><div class="gz-set-h"><b>専用一式「${S.name}」</b><em>全${S.max}種</em></div>${S.steps.map((s) => `<div class="gz-set-s"><b>${s.n}点</b>${specialText(s, bolt).join('・')}</div>`).join('')}</div>`;
}

/** Tooltip block: buffs and debuffs on separate labelled lines. */
export function modFxRowsHTML(d, weapon = null) {
  const fx = modEffects(d, weapon);
  if (!fx.length) return '';
  const grp = (good, jp, en) => {
    const l = fx.filter((f) => (good === null ? f.good === null : f.good === good));
    return l.length ? `<div class="gz-mfx-row ${cls(good)}"><span>${jp}<em>${en}</em></span><div>${l.map((f) => `<span class="gz-mfx-c ${cls(f.good)}"><i>${arrow(f.good)}</i>${f.txt}</span>`).join('')}</div></div>` : '';
  };
  const rw = !weapon && refWeapon(d), note = rw ? `<div class="gz-mfx-ref">数値は ${ITEMS[rw].short || ITEMS[rw].name} に装着した場合${d.only ? '（専用パーツ）' : ''}</div>` : '';
  return `<div class="gz-mfx-box">${grp(true, '長所', 'BUFF')}${grp(false, '短所', 'DEBUFF')}${grp(null, '性能', 'INFO')}${note}${setNote(d)}</div>`;
}
