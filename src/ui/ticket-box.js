// マップ選択の下の「無料チケット」の欄と、選んだ種類の受け渡し。
import { TICKET, ensureTickets, refreshTickets } from '../tickets.js';
import { RAID_TIERS } from '../high-rate.js';

let pending = null;
export const takeTicketChoice = () => { const v = pending; pending = null; return v; };

export function ticketBoxHTML(game) {
  const p = game?.profile;
  if (!p?.econ) return '';
  if (refreshTickets(p)) p.save();
  const t = ensureTickets(p);
  const btn = Object.entries(TICKET).map(([k, v]) => `<button class="gz-btn" data-ticket="${k}" ${t[k] > 0 ? '' : 'disabled'} title="${v.name}: ${RAID_TIERS[v.tier].jp}まで">${v.name.replace('チケット', '')} ${t[k]}/${v.cap}</button>`).join('');
  const opts = ['normal', 'kimitsu', 'gokuhi'].map((id) => `<option value="${id}">${RAID_TIERS[id].jp}</option>`).join('');
  return `<div class="gz-ms-tk" data-ticket-box><div class="gz-ms-tk-t"><b>無料チケット<em>FREE TICKET</em></b><small>貸し出し装備で出撃。装備は返却、拾った品は自分の物</small></div>
    <div class="gz-ms-tk-b">${btn}<label>難度 <select data-ticket-tier><option value="">上限</option>${opts}</select></label></div></div>`;
}
/** 押されたら種類を覚えて true */
export function ticketClick(target) {
  const b = target.closest('[data-ticket]');
  if (!b || b.disabled) return false;
  pending = { kind: b.dataset.ticket, tier: b.closest('[data-ticket-box]')?.querySelector('[data-ticket-tier]')?.value || null };
  return true;
}
