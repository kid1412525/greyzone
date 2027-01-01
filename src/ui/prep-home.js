// ============================================================
// GREYZONE — new front page of the hideout (出撃準備), on trial: prefs.homeV2 switches between it and the old one.
//  * page 1 出撃準備: what I carry (left) · is anything missing? (middle) · where to, and DEPLOY (right).
//  * page 2 倉庫・整理: equipment · bags · stash as before, without the shopping list, the two pouches behind tabs.
// Every slot, grid and button keeps its data attributes, so dragging, menus and keys work as on the old page (inventory-ui.js).
// ============================================================
import './prep-home.css';
import { ITEMS, def } from '../items.js';
import { wstats } from '../mods.js';
import { rarityColor, rarityOf } from '../rarity.js';
import { capOf } from '../repair.js';
import { mapMeta, MAP_ORDER } from '../maps/index.js';
import { prefs, setPref } from '../settings.js';
import { touchMode } from '../touch-mode.js';
import { traderLocked, bestUnit } from '../traders.js';
import { stashGrids } from '../stash-box.js';
import { loadoutBarHTML } from './loadout-bar.js';
import { uiNew } from './theme.js';
import { lastMap, saveMap, mapPreviewHTML, deployInfoHTML } from './map-select.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;

/** Wide screens with a mouse only: phones keep the layout made for them. */
export const PAGE = { prep: false };   // 新しい外枠では hideout.js の「出撃準備」だけがこの頁を出す
export const homeV2 = () => (uiNew() ? PAGE.prep && !touchMode : !!prefs.homeV2 && !touchMode && innerWidth >= 1180);
/** The way in, on the old page. */
export const tryButtonHTML = () => (uiNew() ? '' : touchMode || innerWidth < 1180 ? '' : '<button class="ph2-try" data-ph2-on><b>新しい画面を試す</b><span>出撃準備を1画面に。いつでも戻せる</span></button>');

const TABS = [['ammo', '弾薬'], ['heal', '回復'], ['treat', '治療'], ['boost', '強化'], ['throw', '投擲']];

/** What a sortie needs, line by line: { k, name, note, n, unit, st: ok|low|none|opt, id (what ＋ adds), step, tab }. */
function checks(ui) {
  const p = ui.profile, use = [p.equip.rig?.grid, p.pockets].filter(Boolean), all = p.carryGrids(), L = [];
  const n = (id) => ui.countIn(use, id), idsOf = (f) => Object.entries(ITEMS).filter(([, d]) => !d.retired && f(d)).map(([id]) => id), stock = (id) => ui.countIn(stashGrids(p), id);
  if (!p.equip.primary) L.push({ k: 'gun', name: 'メイン武器', note: p.equip.secondary ? '持っていない（サブ武器だけ）' : '銃を1つも持っていない', st: p.equip.secondary ? 'low' : 'none' });
  for (const slot of ['primary', 'secondary']) {
    const w = p.equip[slot], d = w && def(w); if (!d?.caliber) continue;
    const mag = wstats(w).mag || d.mag || 1, want = Math.min(slot === 'primary' ? 180 : 60, Math.ceil(mag * (slot === 'primary' ? 4 : 2) / 10) * 10), ids = idsOf((a) => a.type === 'ammo' && a.caliber === d.caliber), have = ids.reduce((a, id) => a + n(id), 0), id = w.ammoType || ids[0], a = ITEMS[id];
    L.push({ k: 'ammo:' + slot, tab: 'ammo', name: `${d.short || d.name} の弾`, note: `<i class="gz-pk-lv" style="--rar:${rarityColor(id)}">Lv${rarityOf(id) + 1}</i>${esc(a?.short || '')} ・ 装填 ${w.loaded || 0}/${mag} ・ 目安 ${want}発`, n: have, unit: '発', st: !have ? 'none' : have < want ? 'low' : 'ok', id, step: 30, load: (w.loaded || 0) < mag ? `${slot}:${id}` : '' });
  }
  const med = (k, name, f, tab, st0 = 'none') => {
    const ids = idsOf((d) => d.type === 'med' && f(d)), have = ids.filter((id) => n(id) > 0), c = have.reduce((a, id) => a + n(id), 0);
    const can = ids.filter((id) => stock(id) || !traderLocked(p, id)).sort((a, b) => (stock(b) > 0) - (stock(a) > 0) || bestUnit(a, p) - bestUnit(b, p)), id = have[0] || can[0];
    L.push({ k, tab, name, note: have.length ? have.map((i) => `${esc(ITEMS[i].short || ITEMS[i].name)}×${n(i)}`).join(' ') : id ? `＋で ${esc(ITEMS[id].short || ITEMS[id].name)}` : '', n: c, unit: '個', st: c ? 'ok' : st0, id, step: 1 });
  };
  med('heal', 'HPの回復', (d) => d.heal > 0 && !d.fx, 'heal'); med('bleed', '出血を止める', (d) => d.stopBleed, 'treat'); med('limb', '手足の治療', (d) => d.restore, 'treat', 'low'); med('pain', '痛み止め', (d) => d.painkiller, 'treat', 'low');
  { const ids = idsOf((d) => d.type === 'throwable' && !d.noTrade), have = ids.filter((id) => n(id) > 0), id = have[0] || ids.find((i) => ITEMS[i].kind === 'frag' && !traderLocked(p, i)) || ids[0];
    L.push({ k: 'throw', tab: 'throw', name: '投擲物', note: have.length ? have.map((i) => `${esc(ITEMS[i].short || ITEMS[i].name)}×${n(i)}`).join(' ') : 'なくても出撃できる', n: have.reduce((a, i) => a + n(i), 0), unit: '個', st: have.length ? 'ok' : 'opt', id, step: 1 }); }
  const worn = ['helmet', 'armor'].map((s) => [s, p.equip[s]]), part = (s, it) => { const nm = s === 'helmet' ? 'ヘルメット' : 'アーマー'; if (!it) return s === 'armor' && p.equip.rig && def(p.equip.rig).armorClass ? null : [`${nm}なし`, 'low']; const cap = capOf(it) || def(it).maxDur, q = it.dur / cap; return q < 0.35 ? [`${nm}の耐久 ${Math.floor(it.dur)}/${Math.round(cap)}`, 'none'] : q < 0.75 ? [`${nm}の耐久 ${Math.floor(it.dur)}/${Math.round(cap)}`, 'low'] : null; };
  const bad = worn.map(([s, it]) => part(s, it)).filter(Boolean); L.push({ k: 'armor', name: '防具', note: bad.length ? bad.map((b) => b[0]).join(' ・ ') : '耐久は十分', st: bad.some((b) => b[1] === 'none') ? 'none' : bad.length ? 'low' : 'ok' });
  const outside = all.filter((g) => !use.includes(g) && g !== p.secure && g !== p.keys).reduce((a, g) => a + g.items.filter((it) => ['ammo', 'med'].includes(def(it).type)).length, 0);
  return { L, outside };
}

const MARK = { ok: '✓', low: '！', none: '！', opt: '–' };
function checkHTML(ui, C) {
  const p = ui.profile;
  return C.L.map((c) => {
    const lock = c.id && !ui.countIn(stashGrids(p), c.id) && (traderLocked(p, c.id) || p.money < bestUnit(c.id, p));
    return `<div class="ph2-ck ph2-${c.st}" ${c.tab ? `data-ph2-tab="${c.tab}"` : ''}><i class="ph2-mk">${MARK[c.st]}</i><div class="ph2-ck-m"><b>${esc(c.name)}</b><span>${c.note}</span></div>
      ${c.load ? `<button class="ph2-load" data-pk-load="${c.load}" title="銃に弾を込める">装填する</button>` : ''}${c.n != null ? `<b class="ph2-n">${c.n}<small>${c.unit}</small></b><span class="ph2-pm"><button data-pk-sub="${c.id}" data-n="${c.step}" ${c.id && ui.countIn(p.carryGrids(), c.id) ? '' : 'disabled'} title="倉庫へ戻す">−</button><button class="ph2-add" data-pk-add="${c.id}" data-n="${c.step}" ${!c.id || lock ? 'disabled' : ''} title="倉庫から出す。なければ買う">＋${c.step > 1 ? c.step : ''}</button></span>` : ''}</div>`;
  }).join('');
}

function deployHTML(ui, C) {
  const id = lastMap(), m = mapMeta(id), bad = C.L.filter((c) => c.st === 'none'), low = C.L.filter((c) => c.st === 'low'), i = MAP_ORDER.indexOf(id);
  const say = bad.length ? `<div class="ph2-say bad"><b>足りない物がある</b>${bad.map((c) => esc(c.name)).join('・')}</div>` : low.length ? `<div class="ph2-say low"><b>少なめの物がある</b>${low.map((c) => esc(c.name)).join('・')}</div>` : '<div class="ph2-say ok"><b>準備できている</b></div>';
  return `<section class="ph2-box ph2-go"><h3>次の出撃</h3>
    <div class="ph2-map"><button data-ph2-map="${MAP_ORDER[(i + MAP_ORDER.length - 1) % MAP_ORDER.length]}" aria-label="前のマップ">‹</button><div class="ph2-prev">${mapPreviewHTML(id)}</div><button data-ph2-map="${MAP_ORDER[(i + 1) % MAP_ORDER.length]}" aria-label="次のマップ">›</button></div>
    <div class="ph2-mname"><b>${esc(m.name)}</b><span>制限時間 ${mmss(m.time)} ・ 推奨 Lv.${m.level}</span></div>
    ${say}
    <button class="ph2-deploy" data-deploy><b>${uiNew() ? 'マップ・難度を選ぶ' : '出撃'}</b><span>難度・天候・部隊は次の画面で選ぶ</span></button></section>`;
}

/** The page inside the hideout shell. api: pieces of InventoryUI (panel, equip, carry parts, stash, supply parts). */
export function prepHomeHTML(ui, api) {
  const p = ui.profile, page = ui._ph2 || 'prep';
  const top = `<div class="ph2-top"><div class="ph2-seg"><button data-ph2-page="prep" class="${page === 'prep' ? 'on' : ''}">出撃準備</button><button data-ph2-page="stash" class="${page === 'stash' ? 'on' : ''}">倉庫・整理</button></div><button class="ph2-back" data-ph2-off>${uiNew() ? '装備へ戻る' : '元の画面に戻す'}</button></div>`;
  if (page === 'stash') {
    const B = api.carry(), which = ui._ph2pouch === 'secure' ? 'secure' : 'keys';
    return `<div class="gz-inv gz-inv-stash ph2 ph2-stash" style="--cell:${ui.cell}px">${top}<div class="gz-inv-cols">
      <div class="gz-col gz-col-a" data-scroll="cola">${api.panel('装備', 'EQUIPMENT', api.equip())}</div>
      <div class="gz-col gz-col-b" data-scroll="colb">${B.rig}${B.bag}<div class="ph2-pouch"><div class="ph2-ptabs">${p.keys ? `<button data-ph2-pouch="keys" class="${which === 'keys' ? 'on' : ''}">鍵ポーチ</button>` : ''}<button data-ph2-pouch="secure" class="${which === 'secure' || !p.keys ? 'on' : ''}">セキュアポーチ（死んでも残る）</button></div>${which === 'keys' && p.keys ? B.keys : B.secure}</div></div>
      <div class="gz-col gz-col-c">${api.stash()}</div></div></div>`;
  }
  const C = checks(ui), S = api.supply(), tab = ui._ph2tab || 'ammo', B = api.carry(), rows = S[tab] || '<div class="gz-pk-none">ここに出す物はない</div>';
  return `<div class="gz-inv gz-inv-stash ph2 ph2-prep" style="--cell:${ui.cell}px">${top}<div class="ph2-cols">
    <div class="ph2-c1" data-scroll="ph2a"><section class="ph2-box"><h3>装備<small>枠を押すと変えられる</small></h3>${api.equip()}</section>${B.rig}</div>
    <div class="ph2-c2"><section class="ph2-box ph2-cks"><h3>持ち込み準備<small>倉庫から出し、ない分は買う</small></h3>${checkHTML(ui, C)}${C.outside ? `<p class="ph2-warn">バックパックの弾・薬 ${C.outside}点は、そのままでは戦闘中に使えない。リグかポケットへ移す。</p>` : ''}</section>
      <section class="ph2-box ph2-more"><div class="ph2-tabs">${TABS.map(([k, jp]) => `<button data-ph2-tab="${k}" class="${tab === k ? 'on' : ''}">${jp}</button>`).join('')}</div><div class="ph2-rows" data-scroll="ph2r">${rows}</div></section></div>
    <div class="ph2-c3" data-scroll="ph2c">${deployHTML(ui, C)}<section class="ph2-box ph2-sets"><h3>まとめて装備</h3>${loadoutBarHTML(ui)}</section></div>
  </div></div>`;
}

/** Clicks of this page. True when handled. */
export function handlePrepHomeClick(e, ui) {
  const t = e.target.closest('[data-ph2-on], [data-ph2-off], [data-ph2-page], [data-ph2-pouch], [data-ph2-map], [data-ph2-tab]'); if (!t || !ui.root.contains(t)) return false;
  if (e.target.closest('[data-pk-add], [data-pk-sub], [data-pk-load]')) return false;      // the buttons inside a line of the check list
  const d = t.dataset;
  if (uiNew() && ('ph2On' in d || 'ph2Off' in d)) { ui.sfx('uiClick'); ui.opts.goTab?.('ph2On' in d ? 'prep' : 'gear'); return true; }
  if ('ph2On' in d) { setPref('homeV2', true); ui._ph2 = 'prep'; } else if ('ph2Off' in d) setPref('homeV2', false);
  else if (d.ph2Page) ui._ph2 = d.ph2Page; else if (d.ph2Pouch) ui._ph2pouch = d.ph2Pouch; else if (d.ph2Map) { saveMap(d.ph2Map); const h = document.querySelector('.gz-hd-right .gz-deploy-info'); if (h) h.innerHTML = deployInfoHTML(); } else if (d.ph2Tab) ui._ph2tab = d.ph2Tab;
  ui.sfx('uiClick'); ui.render(); document.body.classList.toggle('ph2-on', homeV2() && ui._ph2 !== 'stash'); return true;
}
