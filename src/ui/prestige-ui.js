// 拠点の「名品」の欄。
import { PRESTIGE, LIMITED, OUTFITS, HALL, ownedPrestige, buyPrestige, useLook, outfitColor, weeklyGoods, ownedWeekly, buyWeekly, DONATE_UNIT, DONATE_STAGES, donated, donate } from '../prestige.js';
import { fundsWarning, warningText } from '../sinks.js';
import { tintArms } from '../arm-rig.js';
import { equipTitle, currentTitle } from '../achievements.js';
import { uiConfirm, toast, BIG_SPEND } from './inventory-ui.js';
import { openPrestige3D } from './prestige-3d.js';
import { mountCosme } from './cosme-ui.js';

const yen = (v) => `₵ ${v.toLocaleString('ja-JP')}`;
export function mountPrestige(host, hideout) {
  const p = hideout.profile;
  const card = (x, body) => `<article class="gz-panel" style="padding:14px"><b>${x.name}</b>${body}<div style="margin:6px 0">${yen(x.price)}</div>`;
  const buyBtn = (x) => `<button class="gz-btn gz-btn-primary" data-buy="${x.id}" ${p.money >= x.price ? '' : 'disabled'}>購入</button>`;
  const grid = (html) => `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;padding:6px 0 14px">${html}</div>`;
  const looks = (list, key) => list.map((x) => {
    const has = ownedPrestige(p).includes(x.id), on = p.econ?.[key] === x.id;
    return `${card(x, `<i style="display:block;width:100%;height:8px;margin:8px 0 0;background:${x.color}"></i>`)}${has ? `<button class="gz-btn" data-use="${on ? '' : x.id}" data-key="${key}">${on ? '外す' : '使う'}</button>` : buyBtn(x)}</article>`;
  }).join('');
  const render = () => {
    const have = ownedPrestige(p), cur = currentTitle(p)?.id;
    host.innerHTML = `<h4>超高額コレクション <small>${PRESTIGE.filter((x) => have.includes(x.id)).length} / ${PRESTIGE.length}</small></h4>
      ${grid(PRESTIGE.map((x) => `${card(x, `<div style="opacity:.7;margin-top:4px">称号「${x.title}」</div><button class="gz-btn" data-view3d="${x.id}" style="margin-top:8px">3Dで見る</button>`)}${have.includes(x.id) ? `<button class="gz-btn" data-title="${x.id}" ${cur === x.id ? 'disabled' : ''}>${cur === x.id ? '装着中' : '称号を付ける'}</button>` : buyBtn(x)}</article>`).join(''))}
      <h4>週替わりの限定品 <small>通し番号つきの記念銘板（性能なし・各段週に1点・月曜に入れ替わる）・所持 ${ownedWeekly(p).length}</small></h4>
      ${grid(weeklyGoods().map((x) => { const got = ownedWeekly(p).find((w) => w.id === x.id), t = got && `wk_${x.week}_${x.tier}`; return `${card(x, got ? `<div style="opacity:.7;margin-top:4px">第${got.serial}号</div>` : '')}${got ? `<button class="gz-btn" data-title="${t}" ${cur === t ? 'disabled' : ''}>${cur === t ? '装着中' : '称号を付ける'}</button>` : buyBtn(x)}</article>`; }).join(''))}
      <h4>復興事業への出資 <small>見返りの金品はない・出資 ${donated(p)} 口</small></h4>
      ${grid(DONATE_STAGES.map((s) => `<article class="gz-panel" style="padding:14px;opacity:${donated(p) >= s.n ? 1 : 0.6}"><b>${s.n}口: ${s.town}</b><div style="margin-top:4px">称号「${s.title}」</div>${donated(p) >= s.n ? `<button class="gz-btn" data-title="dn_${s.n}" ${cur === `dn_${s.n}` ? 'disabled' : ''}>${cur === `dn_${s.n}` ? '装着中' : '称号を付ける'}</button>` : ''}</article>`).join('') + `<article class="gz-panel" style="padding:14px"><b>1口出資する</b><div style="margin:6px 0">${yen(DONATE_UNIT)}</div><button class="gz-btn gz-btn-primary" data-donate ${p.money >= DONATE_UNIT ? '' : 'disabled'}>出資</button></article>`)}
      <h4>限定塗装 <small>武器の改造画面で適用</small></h4>
      ${grid(LIMITED.map((x) => `${card(x, '')}${have.includes(x.id) ? '<button class="gz-btn" disabled>所持</button>' : buyBtn(x)}</article>`).join(''))}
      <h4>衣装 <small>手袋と袖の色（見た目だけ）</small></h4>${grid(looks(OUTFITS, 'outfit'))}
      <h4>展示室の内装 <small>コレクションルームの敷物・腰壁・台座の布（次に読み込んだ時から）</small></h4>${grid(looks(HALL, 'hall'))}<div data-cosme></div>`;
    mountCosme(host.querySelector('[data-cosme]'), hideout);
  };
  host.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-title]'), b = e.target.closest('[data-buy]'), u = e.target.closest('[data-use]');
    if (t) { equipTitle(p, t.dataset.title); p.save(); hideout.updateHeader?.(); render(); }
    if (u) { useLook(p, u.dataset.key, u.dataset.use || null); tintArms(outfitColor(p)); p.save(); render(); }
    const v3 = e.target.closest('[data-view3d]');
    if (v3) { openPrestige3D(v3.dataset.view3d, PRESTIGE.find((x) => x.id === v3.dataset.view3d).name); return; }
    const ask = (msg, price) => { const w = fundsWarning(p, price); return uiConfirm(msg, { title: '購入確認', titleEn: 'PURCHASE', ok: '購入 / BUY', sub: w ? warningText(w) : '', danger: !!w, safe: !!w || price >= BIG_SPEND }); };
    if (e.target.closest('[data-donate]')) {
      if (!(await ask(`復興事業に ${yen(DONATE_UNIT)} を出資しますか？（戻らない）`, DONATE_UNIT))) return;
      if (donate(p)) { p.save(); toast('復興事業に出資した', 'good'); hideout.onInvChange(); render(); }
      return;
    }
    if (!b) return;
    const x = [...PRESTIGE, ...LIMITED, ...OUTFITS, ...HALL, ...weeklyGoods()].find((v) => v.id === b.dataset.buy);
    if (!x || !(await ask(`${x.name}を ${yen(x.price)} で購入しますか？`, x.price))) return;
    if (x.week !== undefined ? buyWeekly(p, x.id) : buyPrestige(p, x.id)) { tintArms(outfitColor(p)); p.save(); toast(`${x.name}を購入した`, 'good'); hideout.onInvChange(); render(); }
  });
  render();
}
