// ============================================================
// GREYZONE — 装備画面: 左に部位の枠と3Dの自分、右に倉庫・持ち物。掴んで置く・押して選ぶ、の両方で装備できる。
// 枠・マスの data 属性は従来の画面と同じなので、掴む・右クリック・F・ダブルクリックはそのまま動く(inventory-ui.js)。
// 人物は src/ui/home-actor.js が [data-stage] の枠に合わせて描く。
// ============================================================
import './gear-screen.css';
import './restock.css';
import { def } from '../items.js';
import { SLOT_LABEL, slotAccepts, itemValue, meleeItem } from '../inventory.js';
import { rarityColor, rarityOf } from '../rarity.js';
import { wstats } from '../mods.js';
import { capOf } from '../repair.js';
import { itemIcon, slotGlyph } from './icons.js';
import { loadoutBarHTML } from './loadout-bar.js';
import { lostKit } from '../restock.js';
import { icon, moneyShort, money, lockHTML } from './theme.js';
import { sellOffer, tradersFor } from '../traders.js';
import { unsellable } from '../keycase.js';
import { itemInnerHTML, esc, toast } from './inventory-ui.js';
import { stageToolsHTML } from './home.js';

const SLOTS = ['primary', 'secondary', 'helmet', 'armor', 'rig', 'backpack'];
const WANT = { primary: '武器', secondary: '武器', helmet: 'ヘルメット', armor: 'アーマー', rig: 'リグ', backpack: 'バッグ' };
const HOW = { ammo: '弾は銃の枠へドラッグすると装填できる', mod: '部品は対応する銃の枠へドラッグして取り付ける', med: '回復品はリグかポケットへ入れると戦闘中に使える', throwable: '投擲物はリグかポケットへ入れると使える', key: '鍵は鍵ポーチへ入れて持っていく', case: 'ケースは倉庫かセキュアポーチに入れて使う', box: '収納箱は倉庫の左の空きへ置くと設置できる', melee: '近接武器は「近接」の枠から選ぶ', repairkit: '修理キットは傷んだ防具へ使う' };

/** この部位に入らない理由。入るなら空。 */
export function slotReason(slot, it) {
  if (slotAccepts(slot, it)) return ''; const d = def(it);
  return d.type === slot || (d.type === 'weapon' && WANT[slot] === '武器') ? 'いまの作戦の条件で装備できない' : `ここは${WANT[slot] || ''}の枠`;
}
/** 品が入る部位。 */
const fits = (it) => SLOTS.filter((s) => slotAccepts(s, it));
const isWide = (ui) => (ui.root.clientWidth || 1196) >= 1640;
/** マスの大きさ。右の板の幅から決める。 */
export function gearCell(ui) {
  const W = ui.root.clientWidth || 1196, w = isWide(ui) ? (W - 610 - 400 - 60) / (ui.profile.stash.w + 1.5) : (W - Math.max(300, Math.min(610, W < 1000 ? 300 : W * 0.505)) - 52) / (ui.profile.stash.w + (W < 1000 ? 2.4 : 1.5)); return Math.round(Math.max(34, Math.min(54, w)));
}

function slotHTML(ui, s) {
  const p = ui.profile, it = s === 'melee' ? meleeItem(p) : p.equip[s], d = it && def(it); let body, note = '';
  if (s !== 'melee' && it) ui.uidMap.set(it.uid, { item: it, slot: s, grid: null, hidden: false });
  if (it) {
    body = s === 'melee' ? `<div class="gs-pic">${itemIcon(d)}</div>` : `<div class="gz-item gz-in-slot gz-t-${d.type}" data-uid="${it.uid}" style="--tint:${rarityColor(it)}">${itemInnerHTML(it, { rot: false })}</div>`;
    if (d.type === 'weapon') { const w = wstats(it); note = `<span>装填 <b>${it.loaded || 0}/${w.mag}</b></span>`; }
    else if (d.maxDur) { const cap = capOf(it), r = it.dur / cap; note = `<span class="${r < 0.4 ? 'bad' : ''}">Lv${rarityOf(d) + 1}・耐久 <b>${Math.round(it.dur)}/${Math.round(cap)}</b></span>`; }
    else if (it.grid) note = `<span>${it.grid.items.length}点</span>`;
  } else body = `<div class="gs-none">${`<div class="gs-gl">${slotGlyph(s)}</div>`}<span>${s === 'armor' && p.equip.rig && def(p.equip.rig).armorClass ? '防弾リグが守る' : '未装備'}</span></div>`;
  return `<div class="gs-slot gs-${s}${it ? ' gz-filled' : ''}" ${s === 'melee' ? 'data-melee-open="1"' : `data-slot="${s}"`} style="--tint:${it ? rarityColor(s === 'melee' ? d : it) : 'transparent'}" title="押すと、倉庫や店から選べる">
    <div class="gs-lb"><b>${SLOT_LABEL[s]}</b>${note}</div>${body}<div class="gs-nm">${it ? esc(d.short || d.name) : ''}</div></div>`;
}

/** 別の基準の額は名前を分けて出す: 売値(倉庫の値札と同じ・一番高い商人) と 購入額(店の値段の基準。耐久で割り引く)。 */
function pricesHTML(ui, it) {
  const n = (label, v) => `${label} <span class="u-num" title="${money(v)}">${moneyShort(v)}</span>`, out = [];
  if (!unsellable(it) && def(it).type !== 'cash') out.push(n('売値', sellOffer(it.loaded ? { ...it, loaded: 0 } : it, ui.profile, ui.sellTo)?.price || 0));
  if (tradersFor(it.id).length) out.push(n('購入額', itemValue(it)));
  return out.join('　') || n('評価額', itemValue(it));
}
const lvOf = (d) => (d.maxDur || d.armorClass ? rarityOf(d) + 1 : 0), cellsOf = (d) => (d.pouches ? d.pouches.reduce((a, q) => a + q[2] * q[3], 0) : (d.gw || 0) * (d.gh || 0));
/** いまの装備と比べた差(Lv・耐久・入るマス数)。 */
function diffHTML(ui, it, slot) {
  const cur = ui.profile.equip[slot]; if (!cur || cur.uid === it.uid) return '';
  const a = def(cur), b = def(it), row = (n, x, y) => `<span class="gs-d ${y > x ? 'up' : y < x ? 'down' : ''}">${n} ${x}→<b>${y}</b>${y > x ? '▲' : y < x ? '▼' : ''}</span>`, out = [];
  if (lvOf(a) && lvOf(b)) out.push(row('Lv', lvOf(a), lvOf(b)));
  if (a.maxDur && b.maxDur) out.push(row('耐久', Math.round(cur.dur), Math.round(it.dur)));
  if ((slot === 'rig' || slot === 'backpack') && cellsOf(a) && cellsOf(b)) out.push(row('マス', cellsOf(a), cellsOf(b)));
  if (a.type === 'weapon' && b.type === 'weapon') out.push(row('装弾', wstats(cur).mag, wstats(it).mag));
  return out.length ? `<div class="gs-diff"><small>今の装備と比べて</small>${out.join('')}</div>` : '';
}
/** 選んだ品の帯: 装備する・できない理由・そのほかの操作。 */
export function stripHTML(ui) {
  const it = ui._gsSel && ui.uidMap.get(ui._gsSel)?.item; if (!it || !def(it)) return `<div class="gs-strip none">${icon('turn')}<span>品を押して選ぶ。掴んで部位へ置いても装備できる。</span></div>`;
  const d = def(it), f = fits(it), p = ui.profile;
  const act = f.length ? f.map((s) => `<button class="u-btn sm pri" data-gs-eq="${s}">${f.length > 1 ? `${SLOT_LABEL[s]}に装備` : p.equip[s] ? '交換する' : '装備する'}</button>`).join('') : lockHTML('この品は身に付けられない', HOW[d.type] || '素材・貴重品は持ち運びと売却用');
  return `<div class="gs-strip" style="--tint:${rarityColor(it)}"><i class="gs-si">${itemIcon(it)}</i><div class="gs-sn"><b>${esc(d.name)}</b><small>${pricesHTML(ui, it)}　${d.w}×${d.h}マス</small>${f.length ? diffHTML(ui, it, f[0]) : ''}</div><div class="gs-sa">${act}<button class="u-btn sm" data-gs-more>操作…</button></div></div>`;
}

export function gearHTML(ui, api) {
  const p = ui.profile, wide = isWide(ui), tab = ui._gsTab || 'stash', B = api.carry(), v = p.entryValue();
  const carry = `<div class="gs-carry" data-scroll="gsc"><div>${B.rig}${B.secure}</div><div>${B.bag}${B.keys}</div></div>`, sets = `<div class="gs-sets u-scroll" data-scroll="gss">${loadoutBarHTML(ui)}${ui.resupplyHTML()}</div>`;
  const TABS = [['stash', '倉庫'], ...(wide ? [] : [['carry', '持ち物']]), ['sets', '装備セット']], cur = TABS.some(([k]) => k === tab) ? tab : 'stash';
  return `<div class="gz-inv gs${wide ? ' wide' : ''}" style="--cell:${ui.cell}px">
    <section class="gs-doll">
      <header class="gs-h"><h2 class="u-h1">装備</h2><span class="u-sub">装備価値 <b class="u-num" title="${money(v)}（出撃の条件に使う額）">${moneyShort(v)}</b></span><button class="u-btn sm" data-ph2-on>${icon('prep')}出撃準備・不足品</button></header>
      <div class="gs-l">${slotHTML(ui, 'primary')}${slotHTML(ui, 'secondary')}${slotHTML(ui, 'melee')}</div>
      <div class="gs-stage" data-stage><div class="gs-rs"><button class="u-btn sm" data-rs="supply" title="足りない弾と医療品を補充">補充</button><button class="u-btn sm" data-rs="repair" title="防具をまとめて修理">修理</button>${lostKit(p) ? '<button class="u-btn sm" data-rs="last" title="死亡前（前回の出撃時）の装備を買い直す">前回の装備</button>' : ''}</div><div class="gs-tools">${stageToolsHTML()}</div></div>
      <div class="gs-r">${slotHTML(ui, 'helmet')}${slotHTML(ui, 'armor')}${slotHTML(ui, 'rig')}${slotHTML(ui, 'backpack')}</div>
    </section>
    ${wide ? `<section class="gs-mid"><header class="gs-h"><h2 class="u-h2">持ち物</h2></header>${carry}</section>` : ''}
    <section class="gs-side">
      <header class="gs-h"><div class="u-seg">${TABS.map(([k, n]) => `<button class="${k === cur ? 'on' : ''}" data-gs-tab="${k}">${n}</button>`).join('')}</div><span class="u-sub gs-keys">F 倉庫⇄装備 ・ R 回転 ・ 右クリック 操作</span></header>
      <div class="gs-body ${cur}">${cur === 'carry' ? carry : cur === 'sets' ? sets : api.stash()}</div>
      <div data-gs-strip>${stripHTML(ui)}</div>
    </section>
  </div>`;
}

function equip(ui, it, slot) {
  const occ = ui.profile.equip[slot], from = ui.locate(it); if (!from) return; ui._gsSel = null; if (!occ) { ui.equipItem(it, slot); return; }
  if (!ui.swapInto(it, from, slot)) { toast('交換できない。外した装備を戻す空きが倉庫にない', 'warn'); ui.render(); return; } ui.sfx(slot === 'backpack' || slot === 'rig' ? 'zip' : 'itemDrop'); ui.changed();
}

/** この画面のボタン。処理したら true。 */
export function handleGearClick(e, ui) {
  if (ui.layout !== 'gear') return false; const t = e.target.closest('[data-gs-tab], [data-gs-eq], [data-gs-more]'); if (!t) return false; const it = ui._gsSel && ui.uidMap.get(ui._gsSel)?.item;
  if (t.dataset.gsTab) { ui._gsTab = t.dataset.gsTab; ui.sfx('uiClick'); ui.render(); } else if (it && t.dataset.gsEq) { equip(ui, it, t.dataset.gsEq); } else if (it) ui.showMenu(it, e.clientX, e.clientY);
  return true;
}
/** 品を押した: 選んで帯に出す。 */
export function pickGear(ui, it) { ui._gsSel = ui._gsSel === it.uid ? null : it.uid; ui.sfx('uiClick'); markGear(ui); const s = ui.root.querySelector('[data-gs-strip]'); if (s) s.innerHTML = stripHTML(ui); }
/** 選んだ品と、それ(または掴んだ品)が入る部位に印を付ける。 */
export function markGear(ui, held = null) {
  if (ui.layout !== 'gear') return; const sel = ui._gsSel && ui.uidMap.get(ui._gsSel)?.item, it = held || sel; ui.root.querySelectorAll('.gz-item.gs-on').forEach((x) => x.classList.remove('gs-on')); if (sel) ui.root.querySelector(`[data-uid="${sel.uid}"]`)?.classList.add('gs-on');
  for (const el of ui.root.querySelectorAll('.gs-slot[data-slot]')) { const occ = ui.profile.equip[el.dataset.slot], d = it && def(it), ok = it && (slotAccepts(el.dataset.slot, it) || (occ && def(occ).type === 'weapon' && ((d.type === 'ammo' && d.caliber === def(occ).caliber) || (held && d.type === 'mod')))); el.classList.toggle('u-fit', !!ok); el.classList.toggle('u-nofit', !!held && !ok); }
}
