// ============================================================
// GREYZONE — 部隊編成 panel inside the deploy dialog (src/ui/map-select.js).
// Pick up to 2 contractors (src/squad.js ROSTER); they are paid when the raid starts.
// ============================================================
import { ROSTER, ROSTER_ORDER, TIER_LABEL, MAX_HIRE, hiredList, setHired, hireCost } from '../squad.js';
import { KINDS } from '../bots.js';
import { ITEMS } from '../items.js';
import { rarityOf } from '../rarity.js';
import { playerLevel } from '../progress.js';

const fmt = (n) => Math.round(n).toLocaleString('ja-JP');
const gearLine = (id) => {
  const K = KINDS['ally_' + id];
  const w = K.weapons.map(([w]) => ITEMS[w]?.short).filter(Boolean).slice(0, 2).join(' / ');
  const a = ITEMS[K.armor[0][0]], h = ITEMS[K.helmet[0][0]];
  return `${w}${a ? ` ・ 防弾Lv${rarityOf(a) + 1}` : ''}${h ? ` ・ 頭Lv${rarityOf(h) + 1}` : ''}`;
};

function html(game) {
  const P = game.profile, lv = playerLevel(P), hired = hiredList(), cost = hireCost(hired);
  const cards = ROSTER_ORDER.map((id) => {
    const r = ROSTER[id], on = hired.includes(id), locked = lv < r.lv, full = !on && hired.length >= MAX_HIRE;
    const poor = !on && P.money < cost + r.price;
    return `<button class="sq-card${on ? ' on' : ''}${locked ? ' locked' : ''}${poor ? ' poor' : ''}" data-sq="${id}" ${locked || (full && !on) ? 'disabled' : ''} title="${r.desc}\n装備：${gearLine(id)}">
      <div class="sq-c-top"><span class="sq-tier">${TIER_LABEL[r.tier]}</span><b>${r.callsign}</b><em>${r.en}</em></div>
      <div class="sq-c-role">${r.role}<em>${r.roleEn}</em></div>
      <div class="sq-c-foot">${locked ? `<s>Lv.${r.lv} で解放</s>` : `<span>₵ ${fmt(r.price)}</span>`}<i>${on ? '雇用中' : '雇う'}</i></div>
    </button>`;
  }).join('');
  const short = cost > P.money;
  return `<div class="sq-head"><b>部隊編成<em>SQUAD</em></b><span>雇用 ${hired.length}/${MAX_HIRE}</span>
    <span class="sq-cost${short ? ' warn' : ''}">契約料 ₵ ${fmt(cost)}${short ? '（資金不足）' : ''}</span>
    <small title="出撃時に支払い・戦死しても返金なし">支払いは出撃時</small></div><div class="sq-cards">${cards}</div>`;
}

/** Mount the panel in the deploy dialog `wrap` (between the map list and the footer). */
export function mountSquadPanel(wrap, game, { signal, sfx } = {}) {
  if (!game?.profile) return;
  const slot = wrap.querySelector('[data-sq-slot]');
  const host = wrap.querySelector('.gz-ms');
  const foot = wrap.querySelector('.gz-ms-foot');
  if (!slot && (!host || !foot)) return;
  const el = document.createElement('div');
  el.className = 'sq-panel';
  const render = () => { el.innerHTML = html(game); };
  render();
  if (slot) slot.replaceWith(el); else host.insertBefore(el, foot);
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    const c = e.target.closest('[data-sq]');
    if (!c || c.disabled) return;
    const id = c.dataset.sq;
    const list = hiredList();
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else if (list.length < MAX_HIRE) list.push(id);
    setHired(list);
    sfx?.('uiClick');
    render();
  }, { signal });
}
