// ============================================================
// GREYZONE — stat bars that can go past 100. Ordinary parts end at 100; what 至宝の専用パーツ add beyond it is drawn
// as a second, glowing layer that starts again at the left (100 → 0 %, 200 → 100 %).
// ============================================================
import { signatureSet, specialText } from '../mods.js';
import { ITEMS } from '../items.js';

const pct = (v) => Math.max(0, Math.min(100, v));
/** Layers of a bar showing v (n = the value before the change that is previewed): [{ c: 'fill'|'over'|'gain'|'loss', l, w }] in %. */
export function barLayers(n, v = n) {
  const lo = Math.min(n, v), hi = Math.max(n, v), out = [{ c: 'fill', l: 0, w: pct(lo) }];
  if (lo > 100) out.push({ c: 'over', l: 0, w: pct(lo - 100) });
  if (v !== n) {
    const c = v > n ? 'gain' : 'loss';
    if (lo < 100) out.push({ c, l: pct(lo), w: pct(hi) - pct(lo) });
    if (hi > 100) { const a = pct(lo - 100); out.push({ c: `${c} top`, l: a, w: pct(hi - 100) - a }); }
  }
  return out;
}
/** <i> elements of the layers; names maps the class names used by the screen. */
export const barHTML = (n, v, names = {}) => barLayers(n, v).map((L) => `<i class="${L.c.split(' ').map((c) => names[c] ?? c).join(' ')}" style="left:${L.l.toFixed(1)}%;width:${L.w.toFixed(1)}%"></i>`).join('');

/** 専用一式 panel of a weapon instance: parts mounted so far and the bonuses at 3 / 5 parts. '' when the gun has no set. pv = weapon with the previewed part. */
export function setHTML(w, pv = null) {
  const S = signatureSet(pv || w), S0 = pv ? signatureSet(w) : S;
  if (!S) return '';
  const bolt = !!ITEMS[w.id]?.modes?.includes('bolt'), dots = Array.from({ length: S.max }, (_, i) => `<i class="${i < Math.min(S.n, S0.n) ? 'on' : i < S.n ? 'gain' : i < S0.n ? 'loss' : ''}"></i>`).join('');
  return `<div class="gz-set${S.n ? ' has' : ''}"><div class="gz-set-h"><b>専用一式「${S.name}」</b><span>${dots}</span><em>${S.n}/${S.max}</em></div>${S.steps.map((s) => `<div class="gz-set-s${s.on ? ' on' : ''}"><b>${s.n}点${s.orMaster ? '/完成' : ''}</b>${specialText(s, bolt).join('・')}</div>`).join('')}</div>`;
}
