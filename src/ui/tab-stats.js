// ============================================================
// GREYZONE — Tab の上の帯: 回収総額・保護額・推定純益・移動速度・空きマス・最高額品。項目ごとに消せる。
// 持ち込んだ品は回収総額に入れない。純益の数え方は結果画面の記録(src/raid-ledger.js settle)と同じ。
// 下の式の「内訳」を開くと、脱出した場合と倒れた場合の全部の欄が出る。
// ============================================================
import './tab-stats.css';
import { ITEMS } from '../items.js';
import { def, sellValue } from '../inventory.js';   // 売値の目安
import { sellOffer } from '../traders.js';
import { units, carried, estimate, replaceCost } from '../raid-ledger.js';
import { showBy } from '../sinks.js';
import { ensureIns, insTerms } from '../insurance.js';
import { MASTER_CHANCE } from '../master-loot.js';
import { deserializeItem } from '../inventory.js';
import { usedCells } from '../stash-box.js';
import { prefs, setPref } from '../settings.js';
import { icon, money, moneyShort, signed } from './theme.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const TAB_ITEMS = [['found', '回収総額'], ['safe', '保護額'], ['net', '推定純益'], ['move', '移動速度'], ['free', '空きマス'], ['top', '最高額品']];

/** いま脱出したとしたらの収支。出撃中だけ。 */
export function raidSums(game) {
  const P = game?.profile, start = game?.startUnits; if (game?.state !== 'raid' || game.rangeMode || !P || !start || !game.startUids) return null;
  const now = carried(P), end = units(now), own = game.startUids, issued = !!(game.scavRun || game.ticketRun); let cash = 0, top = null, safe = 0;
  const each = (items, f) => { for (const it of items) if (it) { f(it); if (it.grid) each(it.grid.items, f); } };
  each(now, (it) => { const d = ITEMS[it.id]; if (!d) return; if (d.type === 'cash') { cash += it.count || 0; return; } if (own.has(it.uid) || it.loan || d.loanOnly) return; const x = it.grid ? { ...it, grid: null } : it, v = sellValue(x); if (!top || v > top.v) top = { v, name: def(it).name, it: x }; });
  const left = new Map();   // 弾などは増えた分だけが回収。保護額はそのうち金庫にある数まで
  each(P.secure?.items || [], (it) => { const d = ITEMS[it.id]; if (!d || it.loan || d.loanOnly) return; if (d.type === 'cash') { safe += it.count || 0; return; } if (!d.stack) { if (!own.has(it.uid)) safe += sellValue(it.grid ? { ...it, grid: null } : it); return; }
    if (!left.has(it.id)) left.set(it.id, Math.max(0, (end.get(it.id) || 0) - (start.get(it.id) || 0))); const n = Math.min(left.get(it.id), it.count || 0); left.set(it.id, left.get(it.id) - n); if (n > 0) safe += sellValue({ id: it.id, count: Math.round(n) }); });
  const safeItems = [...P.secure.items, ...(P.keys?.items || [])], show = showBy(game.exitShow), showFee = show && P.money >= show.fee ? show.fee : 0;
  const ins = ensureIns(P), late = replaceCost(ins.claims.filter((c) => (c.left | 0) <= 1).map((c) => deserializeItem(c.item)).filter(Boolean));   // 今回の出撃の終わりに届く保険の品
  const E = estimate({ start, startUids: own, items: now, safeItems, costs: P.econ?.pend || {}, show: showFee, late, lose: !issued }), S = E.out;
  let back = 0;   // 倒れた場合に保険で戻る品の平均額（届くまでは純益に入れない）
  if (ins.policy) { const have = new Set(); each(safeItems, (it) => have.add(it.uid)); const chance = insTerms(P).chance; for (const e of ins.policy.items) if (!have.has(e.uid)) { const it = deserializeItem(e.snap); if (it) back += replaceCost([it]) * (e.master ? MASTER_CHANCE : chance); } }
  let cap = 0, used = 0; for (const g of [P.equip.backpack?.grid, P.equip.rig?.grid, P.pockets, P.secure]) if (g) { const c = g.pockets?.reduce?.((a, q) => a + (q.w * q.h || 0), 0) || g.parts?.reduce?.((a, q) => a + (q.w * q.h || 0), 0) || g.w * g.h; cap += c; used += usedCells(g); }
  const slow = ['armor', 'backpack', 'helmet', 'rig'].reduce((a, s) => { const it = P.equip[s]; if (!it || (s === 'rig' && (!ITEMS[it.id].armorClass || P.equip.armor))) return a; return a + (ITEMS[it.id].speed || 0); }, 0);
  return { ...S, dead: E.dead, back: Math.round(back), total: S.found + S.big + S.cash, safe, cash, top, cap, free: Math.max(0, cap - used), slow };
}
const hidden = (k) => !!prefs.tabHide?.[k];
/** 帯の中身。game が出撃中でなければ空。 */
export function tabStatsHTML(game) {
  let s = null; try { s = raidSums(game); } catch (e) { console.warn('[tab]', e); } if (!s) return '';
  const V = { found: [moneyShort(s.total), money(s.total), ''], safe: [moneyShort(s.safe), `${money(s.safe)}（回収総額の内数。倒れても残る）`, ''], net: [signedShort(s.net), signed(s.net), s.net >= 0 ? 'u-pos' : 'u-neg'],
    move: [s.slow ? `${s.slow > 0 ? '+' : '−'}${Math.round(Math.abs(s.slow) * 100)}%` : '±0%', '防具・ヘルメット・バックパックによる移動速度の変化（訓練や薬の軽減は含まない）', s.slow < -0.08 ? 'ts-w' : ''], free: [`${s.free}<small>/${s.cap}</small>`, `バッグ・リグ・ポケット・金庫の空き ${s.free} / ${s.cap}マス`, s.free < 4 ? 'ts-w' : ''], top: [s.top ? moneyShort(s.top.v) : 'なし', s.top ? `${esc(s.top.name)}　見込み売値 ${money(s.top.v)}（どの商人にも売れる額）・一番高い商人なら ${money(sellOffer(s.top.it, game.profile)?.price || 0)}` : '拾った品はない', ''] };
  const cell = ([k, jp]) => hidden(k) ? '' : `<div class="ts-c ts-${k}" title="${V[k][1]}"><span>${jp}${k === 'top' && s.top ? `<em>${esc(s.top.name)}</em>` : k === 'safe' ? '<em>内数</em>' : ''}</span><b class="u-num ${V[k][2]}">${V[k][0]}</b></div>`;
  const P = [['回収', s.total, '+'], ['保険の後着', s.late, '+'], ['失った装備', s.lost, '-'], ['弾と薬', s.used, '-'], ['修理', s.repair, '-'], ['保険', s.insurance, '-'], ['参加費・護衛など', s.fee, '-']].filter((x, i) => !i || x[1]);
  const more = `<button class="ts-more" data-ts="detail" aria-expanded="${!!game._tsDetail}" title="脱出した場合と倒れた場合の内訳">内訳${game._tsDetail ? ' ▲' : ' ▼'}</button>`;
  const sum = hidden('net') ? '' : `<p class="ts-sum" title="いま脱出した場合の見込み。拾った品は売値で数える">推定純益 <b class="${V.net[2]}">${signed(s.net)}</b>${P.length < 2 && s.net === s.total ? '' :   // 引く額がなく数字が同じなら、式は出さない
     ` ＝ ${P.map(([n, v, g], i) => `${i ? (g === '+' ? ' ＋ ' : ' − ') : ''}${n} <b>${money(v)}</b>`).join('')}`}${more}</p>`;
  const detail = hidden('net') || !game._tsDetail ? '' : detailHTML(s);
  const open = game._tsOpen ? `<div class="ts-menu">${TAB_ITEMS.map(([k, jp]) => `<button data-ts="${k}" role="switch" aria-checked="${!hidden(k)}"><i>${hidden(k) ? '' : icon('check')}</i>${jp}</button>`).join('')}</div>` : '';
  return `<div class="ts"><div class="ts-row">${TAB_ITEMS.map(cell).join('')}<button class="ts-set" data-ts="menu" title="表示する項目を選ぶ" aria-label="表示する項目を選ぶ">${icon('settings')}</button>${open}</div>${sum}${detail}</div>`;
}
/** 内訳の表: 脱出した場合と倒れた場合。数は結果画面と同じ欄。 */
export const DETAIL_ROWS = [['回収総額（拾った品の売値と現金）', (r) => r.found + r.big + r.cash, 1], ['保険の後着', (r) => r.late, 1], ['護衛の分け前', (r) => r.share, 1],
  ['装備損失（買い直し額）', (r) => r.lost, -1], ['弾薬消費', (r) => r.ammo, -1], ['医療品消費', (r) => r.med, -1], ['投げ物消費', (r) => r.throwable, -1], ['修理費', (r) => r.repair, -1], ['保険料', (r) => r.insurance, -1],
  ['護衛費', (r) => r.escort, -1], ['偵察費', (r) => r.intel, -1], ['参加費・入場料', (r) => (r.entry || 0) + (r.admission || 0), -1], ['脱出演出費', (r) => r.show, -1], ['その他の費用', (r) => r.fee - (r.entry || 0) - (r.admission || 0) - (r.escort || 0) - (r.intel || 0) - (r.show || 0), -1]];
const OPTIONAL = new Set(['保険の後着', '護衛の分け前', '投げ物消費', 'その他の費用']);   // 0なら行を出さない
function detailHTML(s) {
  const cell = (v, k) => (v ? `${k > 0 ? '+' : '−'}${money(v)}` : money(0));
  const rows = DETAIL_ROWS.map(([n, f, k]) => { const a = f(s) || 0, b = f(s.dead) || 0; return OPTIONAL.has(n) && !a && !b ? '' : `<tr><th>${n}</th><td>${cell(a, k)}</td><td>${cell(b, k)}</td></tr>`; }).join('');
  const tone = (v) => (v >= 0 ? 'u-pos' : 'u-neg');
  return `<div class="ts-detail"><table><tr><th></th><td>脱出した場合</td><td>倒れた場合</td></tr><tr><th>保護額（倒れても残る・回収の内数）</th><td>${money(s.safe)}</td><td>${money(s.safe)}</td></tr>${rows}
    <tr class="ts-net"><th>推定純益（損益）</th><td class="${tone(s.net)}">${signed(s.net)}</td><td class="${tone(s.dead.net)}">${signed(s.dead.net)}</td></tr></table>
    ${s.back ? `<p>保険で戻る品の平均見込み ${money(s.back)}（届いた時の出撃に数える。上の損益には入れていない）</p>` : ''}</div>`;
}
const signedShort = (n) => (n > 0 ? '+' : '') + moneyShort(n);
if (typeof document !== 'undefined') document.addEventListener('click', (e) => {
  const g = window.game, b = e.target.closest?.('[data-ts]'); if (!g) return;
  if (!b) { if (g._tsOpen) { g._tsOpen = false; if (g.inv?.isOpen) g.inv.render(); } return; }
  const k = b.dataset.ts; if (k === 'menu') g._tsOpen = !g._tsOpen; else if (k === 'detail') g._tsDetail = !g._tsDetail; else setPref('tabHide', { ...prefs.tabHide, [k]: !hidden(k) }); g.inv?.render();
});
