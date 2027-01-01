// 拠点の「名品」の欄。
import { PRESTIGE, ownedPrestige, buyPrestige } from '../prestige.js';
import { equipTitle, currentTitle } from '../achievements.js';
import { uiConfirm, toast } from './inventory-ui.js';

const yen = (v) => `₵ ${v.toLocaleString('ja-JP')}`;
export function mountPrestige(host, hideout) {
  const p = hideout.profile;
  const render = () => {
    const have = ownedPrestige(p), cur = currentTitle(p)?.id;
    host.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;padding:10px 0">${PRESTIGE.map((x) => `<article class="gz-panel" style="padding:14px">
      <b>${x.name}</b><div style="opacity:.7;margin:4px 0 10px">称号「${x.title}」</div><div style="margin-bottom:8px">${yen(x.price)}</div>
      ${have.includes(x.id) ? `<button class="gz-btn" data-title="${x.id}" ${cur === x.id ? 'disabled' : ''}>${cur === x.id ? '装着中' : '称号を付ける'}</button>` : `<button class="gz-btn gz-btn-primary" data-buy="${x.id}" ${p.money >= x.price ? '' : 'disabled'}>購入</button>`}</article>`).join('')}</div>`;
  };
  host.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-title]'), b = e.target.closest('[data-buy]');
    if (t) { equipTitle(p, t.dataset.title); p.save(); hideout.updateHeader?.(); render(); }
    if (!b) return;
    const x = PRESTIGE.find((v) => v.id === b.dataset.buy);
    if (!(await uiConfirm(`${x.name}を ${yen(x.price)} で購入しますか？`, { title: '購入確認', titleEn: 'PURCHASE', ok: '購入 / BUY' }))) return;
    if (buyPrestige(p, x.id)) { p.save(); toast(`${x.name}を購入した。称号「${x.title}」が使える`, 'good'); hideout.onInvChange(); render(); }
  });
  render();
}
