// ============================================================
// GREYZONE — リザルトに足す欄: 経路の凡例、戦闘記録、戦利品、次の出撃への導線。Game.endRaid の最後に1回呼ぶ。
// 収支の内訳は ledger-ui.js、死亡記録は killcam.js のまま。ここでは計算し直さない。
// ============================================================
import { ITEMS } from '../items.js';
import { SLOTS, sellValue } from '../inventory.js';
import { rarityColor } from '../rarity.js';
import { mapMeta } from '../maps/index.js';
import { RAID_TIERS } from '../high-rate.js';
import { BIG_LOOT, gaps } from '../raid-track.js';
import { isMasterDone, crownSVG } from './master-ui.js';
import { statsHTML } from './result-stats.js';
import { itemIcon } from './icons.js';
import { uiNew, money } from './theme.js';
import { saveMap, setRaidTier } from './map-select.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id) => { try { return itemIcon(id); } catch (e) { return ''; } };
/** 1点の売値（バッグの中身と部品は含めない） */
export const ownSell = (it) => { const d = ITEMS[it?.id]; return d && d.type !== 'cash' && !d.stack && !it.loan && !d.loanOnly ? sellValue({ ...it, grid: null, mods: undefined, loaded: 0 }) : 0; };
export const gearKey = (p) => SLOTS.map((s) => p.equip[s]?.id || '-').join('|');

const lootRow = (label, id, v, note = '') => `<div class="rs-loot" style="--tint:${rarityColor(ITEMS[id] || {})}"><i>${icon(id)}</i><span><small>${label}</small><b>${esc(ITEMS[id]?.name || id)}</b>${note ? `<em>${note}</em>` : ''}</span><strong>${money(v)}</strong></div>`;

function lootHTML({ kept, stats }) {
  const top = (kept || []).map((it) => ({ it, v: ownSell(it) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v)[0];
  const home = new Set((kept || []).map((it) => it.uid));
  const picked = [...(stats?.loot || [])].sort((a, b) => b.v - a.v);
  const rows = [top ? lootRow('持ち帰った中で最高額', top.it.id, top.v) : '<div class="rs-none">持ち帰った戦利品はない（弾・現金を除く）</div>'];
  for (const it of (kept || []).filter(isMasterDone)) rows.unshift(lootRow(`${crownSVG} MASTER CUSTOM`, it.id, ownSell(it), '専用の完成品を持ち帰った').replace('rs-loot', 'rs-loot gz-mc-panel done'));
  for (const l of picked.slice(0, 6)) rows.push(lootRow('高額品の取得', l.id, l.v, home.has(l.uid) ? '持ち帰った' : '持ち帰れなかった'));
  if (picked.length > 6) rows.push(`<div class="rs-none">ほか ${picked.length - 6} 点</div>`);
  return `<section class="rs-sec u-panel"><h4>戦利品<span>高額品は売値 ${money(BIG_LOOT)} 以上</span></h4>${rows.join('')}</section>`;
}

const causeHTML = ({ status, killedBy }) => (status === 'mia' ? `<section class="rs-sec u-panel rs-cause"><h4>原因</h4><p>${killedBy === '作戦放棄' ? '作戦放棄（自分で出撃を中断した）' : '時間切れ（制限時間内に脱出できなかった）'}</p></section>` : '');

/** 経路の図の下に、図の印の説明と、記録がない区間の断りを足す。 */
function routeNotes(card, { stats, trail, hasRoute, mapId }) {
  let box = card.querySelector('.gz-res-route');
  if (!box) { box = document.createElement('div'); box.className = 'gz-res-route'; box.innerHTML = '<h4>移動経路</h4>'; card.querySelector('.gz-res-found')?.before(box); }
  const n = gaps(trail), notes = [];
  if (!hasRoute) notes.push('この出撃の移動経路は記録がない。');
  else if (!trail?.length) notes.push('移動は記録されていない（降下地点と終了地点の印だけ）。');
  if (hasRoute && n) notes.push(`記録のない区間が ${n} か所ある（位置が一度に大きく動いた所）。その間は線を引いていない。`);
  if (hasRoute) notes.push(`経路は約1秒ごとの点を結んだもの。黄色の◆は売値 ${money(BIG_LOOT)} 以上の品を手にした場所${stats?.loot.length ? `（${stats.loot.length} か所）` : '（今回はなし）'}。`);
  box.querySelector('h4')?.insertAdjacentHTML('beforeend', `<span class="rs-map">${esc(mapMeta(mapId).name)}</span>`);
  box.insertAdjacentHTML('beforeend', notes.map((t) => `<p class="rs-note">${t}</p>`).join(''));
  return box;
}

/** 次の出撃への導線。装備の買い直しは別の欄（.gz-res-foot に足される）。 */
function footButtons(h, card, { status, mode, mapId, tier, startGear }) {
  const foot = card.querySelector('.gz-res-foot');
  if (!foot) return;
  const add = (key, label, cls, run, title = '') => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.rs = key; b.title = title;
    b.className = uiNew() ? `u-btn ${cls}` : `gz-btn${cls === 'pri' ? ' gz-btn-primary' : ''}`;
    b.textContent = label;
    b.addEventListener('click', (e) => { e.stopPropagation(); if (h.mode !== 'result') return; h.sfx('uiClick'); run(); });
    foot.appendChild(b);
    return b;
  };
  const back = foot.querySelector('[data-return]');
  if (back && uiNew()) { back.className = 'u-btn'; back.textContent = '拠点へ戻る'; }
  add('stash', '倉庫を整理する', '', () => { h.tab = uiNew() ? 'loadout' : 'trader'; h.show(); });
  add('prep', '出撃の準備', '', () => { h.tab = uiNew() ? 'prep' : 'loadout'; h.show(); });
  // 同じ装備で再出撃: 生還して身に付けた6点が出撃の時と同じで、自分の装備で出た時だけ（死亡した時は装備がない）
  if (status === 'survived' && mode === 'normal' && startGear === gearKey(h.profile)) {
    const where = `${mapMeta(mapId).name}・${RAID_TIERS[tier]?.jp || ''}`;
    add('again', '同じ装備で再出撃', 'pri', () => { saveMap(mapId); setRaidTier(tier); h.tab = uiNew() ? 'home' : 'loadout'; h.show(); h.deploy(); }, `${where}を選んだ状態で出撃画面を開く。弾・回復・防具の確認と保険はいつもどおり出る`);
    const n = [h.profile.pockets, h.profile.equip.backpack?.grid, h.profile.equip.rig?.grid].reduce((a, g) => a + (g?.items.filter((it) => ownSell(it) >= BIG_LOOT).length || 0), 0);
    if (n) foot.insertAdjacentHTML('afterbegin', `<span class="rs-warn">高額品 ${n} 点を持ったまま。先に倉庫へ移すと失わない</span>`);
  }
}

export function showRaidReport(h, info) {
  const card = h?.root?.querySelector('.gz-res-card');
  if (!card || card.querySelector('.rs-sec')) return;
  const route = routeNotes(card, info);
  const wrap = document.createElement('div');
  wrap.className = 'rs-wrap';
  wrap.innerHTML = `${causeHTML(info)}<section class="rs-sec u-panel"><h4>戦闘記録<span>撃破 ${info.kills || 0}</span></h4>${info.stats ? statsHTML(info.stats) : '<div class="rs-none">この出撃は記録がない</div>'}</section>${lootHTML(info)}`;
  (route || card.querySelector('.gz-res-found'))?.before(wrap);
  footButtons(h, card, info);
}
