// 拠点の「名品」の下の欄（武器の装い・撃破数カウンター・撃破演出・ネームプレート）と、記録の外観の図鑑。
import './cosme.css';
import { FX, PLATES, ownedCosme, killCount, useCosme, plateHTML } from '../cosme.js';
import { exclusiveSkins, counterItem, cosmeItem, buyCosme } from '../cosme-shop.js';
import { ITEMS } from '../items.js';
import { eachOwned } from '../master-loot.js';
import { skinSwatch } from '../skins.js';
import { currentTitle } from '../achievements.js';
import { fundsWarning, warningText } from '../sinks.js';
import { uiConfirm, toast, esc, BIG_SPEND } from './inventory-ui.js';

const yen = (v) => `₵ ${v.toLocaleString('ja-JP')}`;
const gun = (id) => ITEMS[id]?.short || ITEMS[id]?.name || id;
/** 持っている銃の型 ＋ カウンターを買った銃の型 */
function counterGuns(p) {
  const ids = new Set();
  eachOwned(p, (it) => { if (ITEMS[it.id]?.type === 'weapon' && !it.loan) ids.add(it.id); });
  for (const id of ownedCosme(p)) if (id.startsWith('kc_') && ITEMS[id.slice(3)]) ids.add(id.slice(3));
  return [...ids];
}

export function mountCosme(host, hideout) {
  if (!host) return;
  const p = hideout.profile;
  const render = () => {
    const own = ownedCosme(p), c = p.econ?.cosme || {};
    const buy = (x) => `<div class="gz-cs-price">${yen(x.price)}</div><button class="gz-btn gz-btn-primary" data-cbuy="${x.id}" ${p.money >= x.price ? '' : 'disabled'}>購入</button>`;
    const use = (x, key) => `<button class="gz-btn" data-cuse="${c[key] === x.id ? '' : x.id}" data-key="${key}">${c[key] === x.id ? '外す' : '使う'}</button>`;
    const card = (head, body) => `<article class="gz-panel gz-cs-card">${head}${body}</article>`;
    const grid = (h) => `<div class="gz-cs-grid">${h}</div>`;
    const guns = counterGuns(p);
    host.innerHTML = `<h4>武器専用の装い <small>その銃だけ・買ったら武器の改造画面の「スキン」で適用（見た目だけ）</small></h4>
      ${grid(exclusiveSkins().map((x) => card(`<i class="gz-cs-sw" style="background-image:url(${skinSwatch(x.id)})"></i><b>${x.name}</b><small>${esc(gun(x.weapon))} 専用</small>`, own.includes(x.id) ? '<button class="gz-btn" disabled>所持</button>' : buy(x))).join(''))}
      <h4>撃破数カウンター <small>持っている銃の型ごと・買った後の撃破を数えて出撃中に表示</small></h4>
      ${grid(guns.map((id) => { const x = counterItem(id); return card(`<b>${esc(gun(id))}</b>`, own.includes(x.id) ? `<div class="gz-cs-price">撃破 ${killCount(p, id)}</div><button class="gz-btn" disabled>取付済み</button>` : buy(x)); }).join('') || '<small>銃を持っていない</small>')}
      <h4>撃破演出 <small>敵を倒した時の見た目（音は変わらない）</small></h4>
      ${grid(FX.map((x) => card(`<i class="gz-cs-bar" style="background:${x.color}"></i><b>${x.name}</b><small>${x.desc}</small>`, own.includes(x.id) ? use(x, 'fx') : buy(x))).join(''))}
      <h4>ネームプレート <small>出撃中の画面の下に、装着中の称号と一緒に表示</small></h4>
      ${grid(PLATES.map((x) => card(plateHTML(x, currentTitle(p)?.jp), own.includes(x.id) ? use(x, 'plate') : buy(x))).join(''))}`;
  };
  host.addEventListener('click', async (e) => {
    const u = e.target.closest('[data-cuse]'), b = e.target.closest('[data-cbuy]');
    if (u) { useCosme(p, u.dataset.key, u.dataset.cuse || null); p.save(); render(); }
    if (!b) return;
    const x = cosmeItem(b.dataset.cbuy);
    if (!x) return;
    const w = fundsWarning(p, x.price);
    if (!(await uiConfirm(`${x.name}を ${yen(x.price)} で購入しますか？`, { title: '購入確認', titleEn: 'PURCHASE', ok: '購入 / BUY', sub: w ? warningText(w) : '', danger: !!w, safe: !!w || x.price >= BIG_SPEND }))) return;
    if (buyCosme(p, x.id)) { toast(`${x.name}を購入した`, 'good'); hideout.onInvChange(); } else toast('購入できなかった（お金は減っていない）', 'warn');
    if (host.isConnected) render();
  });
  render();
}

/** 記録 > コレクション。品ぞろえの表から作るので、品が増えれば自動で載る */
export function cosmeRecordHTML(p) {
  const own = ownedCosme(p), list = [
    ...exclusiveSkins().map((x) => [x, `装い・${gun(x.weapon)}`]), ...FX.map((x) => [x, '撃破演出']), ...PLATES.map((x) => [x, 'ネームプレート']),
    ...own.filter((id) => id.startsWith('kc_') && ITEMS[id.slice(3)]).map((id) => [cosmeItem(id), `撃破 ${killCount(p, id.slice(3))}`]),
  ];
  return `<section class="gz-rc-sec"><h4>外観の図鑑<em>${list.filter(([x]) => own.includes(x.id)).length} / ${list.length}</em></h4><div class="gz-cs-rec">${list.map(([x, kind]) => `<div class="${own.includes(x.id) ? 'done' : ''}"><b>${esc(x.name)}</b><span>${esc(kind)} ・ ${own.includes(x.id) ? '所持' : yen(x.price)}</span></div>`).join('')}</div></section>`;
}
