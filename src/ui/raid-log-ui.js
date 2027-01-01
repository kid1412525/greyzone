// GREYZONE — 持ち帰り履歴 UI (record tab): the raid list, and the detail sheet that shows the
// loadout exactly as it was brought out (equipment, rig / backpack / pockets / secure pouch grids
// with their item positions). Data: src/raid-log.js (profile.raidLog[i].snap).
import { ledgerHTML } from './ledger-ui.js';
import { statsHTML } from './result-stats.js';
import { ITEMS, def } from '../items.js';
import { Grid, containerGrid, sizeOf, itemValue } from '../inventory.js';
import { rarityColor } from '../rarity.js';
import { mapMeta } from '../maps/index.js';
import { ensureRaidLog } from '../raid-log.js';
import { itemIcon } from './icons.js';
import { fmt, esc, itemInnerHTML, tooltipHTML } from './inventory-ui.js';

const STATUS = { survived: ['生還', 'EXTRACTED', 'gz-rl-ok'], killed: ['死亡', 'KIA', 'gz-rl-ko'], mia: ['MIA', 'MIA', 'gz-rl-mia'] };
const p2 = (n) => String(n).padStart(2, '0');
function when(t, long = false) {
  const d = new Date(t), now = new Date();
  const hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  if (long) return `${d.getFullYear()}/${p2(d.getMonth() + 1)}/${p2(d.getDate())} ${hm}`;
  if (d.toDateString() === now.toDateString()) return `今日 ${hm}`;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `昨日 ${hm}`;
  return `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}
const mmss = (t) => `${p2(Math.floor((t || 0) / 60))}:${p2(Math.floor((t || 0) % 60))}`;
const tierTag = (r) => (r.tier === 'kimitsu' ? ' <i class="gz-rl-tier gz-rl-t-kimitsu">機密</i>' : r.tier === 'gokuhi' ? ' <i class="gz-rl-tier gz-rl-t-gokuhi">極秘</i>' : r.tier === 'zetsumitsu' ? ' <i class="gz-rl-tier gz-rl-t-zetsumitsu">絶密</i>' : '');
const signed = (v) => `${(v || 0) >= 0 ? '+' : '−'}₵ ${fmt(Math.abs(v || 0))}`;
const whereOf = (r) => (r.status === 'survived' ? (r.extract ? `${esc(r.extract)} から脱出` : '脱出') : r.status === 'killed' ? `死因: ${esc(r.killedBy || '不明')}` : '時間切れ');

/** Record-tab section: one clickable row per raid (newest first). */
export function raidLogHTML(p) {
  const log = ensureRaidLog(p);
  const total = log.reduce((s, r) => s + (r.value || 0), 0);
  const rows = log.map((r, i) => {
    const st = STATUS[r.status] || [r.status || '—', '', ''];
    const top = (r.items || []).filter((x) => ITEMS[x.id]).slice(0, 6)
      .map((x) => `<i style="--tint:${rarityColor(ITEMS[x.id])}" title="${esc(ITEMS[x.id].name)}">${itemIcon(x.id)}</i>`).join('');
    return `<button class="gz-rl-row" data-rl="${i}">
      <span class="gz-rl-when">${when(r.at)}</span>
      <span class="gz-rl-st ${st[2]}">${st[0]}</span>
      <span class="gz-rl-map">${esc(mapMeta(r.map).name)}${tierTag(r)}${r.scav ? ' <em>略奪者</em>' : ''}<small>${whereOf(r)}</small></span>
      <span class="gz-rl-top">${top}</span>
      <span class="gz-rl-k">撃破 ${fmt(r.kills || 0)}</span>
      <span class="gz-rl-v">₵ ${fmt(r.value || 0)}</span>
      <span class="gz-rl-p ${(r.net ?? r.profit ?? 0) >= 0 ? 'gz-pos' : 'gz-neg'}" title="${r.net != null ? '純益（売値）' : '旧記録: 評価額の増減'}">${signed(r.net ?? r.profit)}</span>
    </button>`;
  }).join('');
  return `${ledgerHTML(p)}<div class="gz-rlog">
    <h4>持ち帰り履歴<em>EXTRACTION LOG</em><span>${log.length ? `直近 ${log.length} 回 · 合計 ₵ ${fmt(total)} · 行をクリックで詳細` : ''}</span></h4>
    ${rows || '<div class="gz-rl-none">まだ記録がない。出撃して持ち帰った物資がここに残る（直近50回）。</div>'}
  </div>`;
}

// ---------------------------------------------------------------- detail sheet
let firSet = new Set();
const tileStyle = (o, x, y, w, h) => `--x:${x};--y:${y};--w:${w};--h:${h};--iw:${def(o).w};--ih:${def(o).h};--tint:${rarityColor(def(o))}`;
const firTag = (o) => (firSet.has(o.uid) ? '<b class="gz-rd-fir" title="今回の出撃で発見">発見</b>' : '');

/** A saved grid ({ w, h, items } JSON) with its items at their positions; owner = container def (rig pouches). */
function gridHTML(g, owner = null) {
  if (!g) return '';
  let parts = '';
  if (owner) { const tmp = containerGrid(owner, new Grid(g.w, g.h)); if (tmp.parts) parts = tmp.parts.map((q) => `<i class="gz-pouch" style="--x:${q.x};--y:${q.y};--w:${q.w};--h:${q.h}"></i>`).join(''); }
  const items = (g.items || []).filter((o) => o && ITEMS[o.id]).map((o) => {
    const s = sizeOf(o);
    return `<div class="gz-item gz-t-${def(o).type}" data-rd-tip="${esc(o.uid)}" style="${tileStyle(o, o.x || 0, o.y || 0, s.w, s.h)}">${itemInnerHTML(o)}${firTag(o)}</div>`;
  }).join('');
  return `<div class="gz-grid${parts ? ' gz-grid-pouched' : ''}" style="--gw:${g.w};--gh:${g.h}">${parts}${items}</div>`;
}
/** An equipment slot: the item drawn at its own size (or an empty, labelled frame). */
function slotHTML(label, en, o, { lost = false } = {}) {
  const body = o && ITEMS[o.id]
    ? `<div class="gz-grid gz-rd-one" style="--gw:${def(o).w};--gh:${def(o).h}"><div class="gz-item gz-t-${def(o).type}" data-rd-tip="${esc(o.uid)}" style="${tileStyle(o, 0, 0, def(o).w, def(o).h)}">${itemInnerHTML(o, { rot: false })}${firTag(o)}</div></div>`
    : `<div class="gz-rd-empty">${lost ? '喪失' : 'なし'}</div>`;
  return `<div class="gz-rd-slot"><div class="gz-rd-lbl">${label}<em>${en}</em></div>${body}</div>`;
}

function collect(snap) {   // uid → raw item, for tooltips
  const map = new Map();
  const walk = (o) => { if (!o) return; map.set(String(o.uid), o); (o.grid?.items || []).forEach(walk); };
  Object.values(snap.equip || {}).forEach(walk);
  (snap.pockets?.items || []).forEach(walk); (snap.secure?.items || []).forEach(walk);
  return map;
}

function detailHTML(r) {
  const st = STATUS[r.status] || [r.status || '—', '', ''];
  const sn = r.snap;
  const dead = r.status !== 'survived';
  let body;
  if (!sn) {
    body = `<div class="gz-rd-old">この記録は配置データがない（古い記録）。持ち帰った物資:</div>
      <div class="gz-rl-items">${(r.items || []).filter((x) => ITEMS[x.id]).map((x) => `<div class="gz-rl-item" style="--tint:${rarityColor(ITEMS[x.id])}"><i>${itemIcon(x.id)}</i><b>${esc(ITEMS[x.id].short || ITEMS[x.id].name)}</b>${x.n > 1 ? `<small>×${fmt(x.n)}</small>` : ''}<span>₵ ${fmt(x.v)}</span></div>`).join('')}</div>`;
  } else {
    const E = sn.equip || {};
    const rig = E.rig, bp = E.backpack;
    body = `<div class="gz-rd-cols">
      <div class="gz-rd-col">
        ${slotHTML('メイン武器', 'PRIMARY', E.primary, { lost: dead })}
        ${slotHTML('サブ武器', 'SIDEARM', E.secondary, { lost: dead })}
        <div class="gz-rd-pair">${slotHTML('ヘルメット', 'HEAD', E.helmet, { lost: dead })}${slotHTML('アーマー', 'ARMOR', E.armor, { lost: dead })}</div>
        <div class="gz-rd-sec"><div class="gz-rd-lbl">ポケット<em>POCKETS</em></div>${gridHTML(sn.pockets)}</div>
      </div>
      <div class="gz-rd-col">
        ${slotHTML('リグ', 'RIG', rig, { lost: dead })}
        ${rig?.grid ? gridHTML(rig.grid, def(rig)) : ''}
        <div class="gz-rd-sec"><div class="gz-rd-lbl">セキュアポーチ<em>SECURE</em></div>${gridHTML(sn.secure)}</div>
      </div>
      <div class="gz-rd-col">
        ${slotHTML('バックパック', 'BACKPACK', bp, { lost: dead })}
        ${bp?.grid ? gridHTML(bp.grid, def(bp)) : ''}
      </div>
    </div>`;
  }
  return `<div class="gz-rd-card">
    <div class="gz-rd-head">
      <div class="gz-rd-meta"><span>${esc(mapMeta(r.map).name)}${tierTag(r)}${r.scav ? '・略奪者' : ''}</span><span>${when(r.at, true)}</span><span class="gz-rl-st ${st[2]}">${st[0]}</span><span>${whereOf(r)}</span></div>
      <div class="gz-rd-total">未売却評価額<b>₵ ${fmt(r.value || 0)}</b></div>
      <div class="gz-rd-stats">
        <div><span>${r.net != null ? '純益（売値）' : '評価額の増減'}<em>${r.net != null ? 'NET' : 'VALUE'}</em></span><b class="${(r.net ?? r.profit ?? 0) >= 0 ? 'gz-pos' : 'gz-neg'}">${signed(r.net ?? r.profit)}</b></div>
        <div><span>撃破<em>KILLS</em></span><b>${fmt(r.kills || 0)}</b></div>
        <div><span>生存時間<em>TIME</em></span><b>${mmss(r.time)}</b></div>
        <div><span>発見物<em>FOUND</em></span><b>${fmt((r.items || []).reduce((s, x) => s + (ITEMS[x.id]?.stack ? 1 : x.n), 0))} 点</b></div>
      </div>
      <button class="gz-rd-x" data-rd-close title="閉じる (Esc)">✕</button>
    </div>
    <div class="gz-rd-body">${body}${r.rs ? `<section class="rs-sec"><h4>戦闘記録</h4>${statsHTML(r.rs)}</section>` : '<p class="rs-note">戦闘記録は残っていない（古い記録、または直近10回より前）。</p>'}</div>
    <div class="gz-rd-foot"><span><b class="gz-rd-fir">発見</b> = 今回の出撃で手に入れた物</span><button class="gz-btn" data-rd-close>戻る<em>BACK</em></button></div>
  </div>`;
}

/** Open the detail sheet for raidLog[i] over the hideout. */
export function openRaidDetail(root, profile, i) {
  const r = ensureRaidLog(profile)[i];
  if (!r) return;
  firSet = new Set((r.snap?.fir || []).map(String));
  const raw = r.snap ? collect(r.snap) : new Map();
  const el = document.createElement('div');
  el.className = 'gz-rd';
  el.innerHTML = detailHTML(r);
  const tip = document.createElement('div');
  tip.className = 'gz-tt gz-rd-tip'; tip.style.display = 'none';
  el.appendChild(tip);
  const close = () => { el.remove(); window.removeEventListener('keydown', onKey, true); };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
  window.addEventListener('keydown', onKey, true);
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-rd-close]')) close(); });
  el.addEventListener('mousemove', (e) => {
    const t = e.target.closest('[data-rd-tip]');
    const o = t && raw.get(t.dataset.rdTip);
    if (!o) { tip.style.display = 'none'; return; }
    if (tip._uid !== t.dataset.rdTip) { try { tip.innerHTML = tooltipHTML(o); } catch (err) { tip.innerHTML = `<b>${esc(def(o).name)}</b><br>₵ ${fmt(itemValue(o))}`; } tip._uid = t.dataset.rdTip; }
    tip.style.display = 'block';
    const W = tip.offsetWidth, H = tip.offsetHeight;
    tip.style.left = `${Math.min(e.clientX + 16, innerWidth - W - 8)}px`;
    tip.style.top = `${Math.min(e.clientY + 16, innerHeight - H - 8)}px`;
  });
  (root || document.body).appendChild(el);
}
