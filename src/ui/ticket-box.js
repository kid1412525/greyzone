// マップ選択の下の「無料チケット」の欄と、選んだ種類の受け渡し。
import { TICKET, ensureTickets, refreshTickets } from '../tickets.js';

let pending = null;
export const takeTicketChoice = () => { const v = pending; pending = null; return v; };

export function ticketBoxHTML(game) {
  const p = game?.profile;
  if (!p?.econ) return '';
  if (refreshTickets(p)) p.save();
  const t = ensureTickets(p);
  const btn = Object.entries(TICKET).map(([k, v]) => `<button class="gz-btn" data-ticket="${k}" ${t[k] > 0 ? '' : 'disabled'}>${v.name} ${t[k]}/${v.cap}</button>`).join(' ');
  return `<div class="gz-scav-box" data-ticket-box><div class="gz-scav-info"><b>無料出撃チケット<em>FREE TICKET</em></b>
    <span>貸し出し装備で出撃（初級=ノーマル・中級=機密・上級=極秘）。装備は返却、拾った品は自分の物。</span></div><div>${btn}</div></div>`;
}
/** 押されたら種類を覚えて true */
export function ticketClick(target) {
  const b = target.closest('[data-ticket]');
  if (!b || b.disabled) return false;
  pending = b.dataset.ticket;
  return true;
}
