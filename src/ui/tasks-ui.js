// ============================================================
// GREYZONE — UI for 依頼 (tasks) and operator progression:
// hideout tab, header level badge, result-screen block and the
// compact active-task list shown on the in-raid tactical map.
// ============================================================
import { purchase, buyRoom, limitText } from '../econ-funds.js';
import { rarityColor } from '../rarity.js';
import { ITEMS } from '../items.js';
import { fmt, esc, toast, uiConfirm, BIG_SPEND, isRare } from './inventory-ui.js';
import { itemIcon } from './icons.js';
import { GOALS_SEL, goalsListHTML, goalsBoardHTML, handleGoalsClick, startCountdown, goalsRaidHTML, resultGoalsHTML, titleChipHTML, updateGoalBadges, goalsReadyCount } from './goals-ui.js';   // daily / weekly + achievements
import { bestOffer, recordTrade, TRADER } from '../traders.js';
import { checkAchievements } from '../achievements.js';
import { goalsChanged } from '../goals.js';
import { ensureProgress, levelInfo, skillInfo, SKILLS, setNotify, MAX_LEVEL, SKILL_MAX_LV } from '../progress.js';
import {
  GIVERS, TASKS, TASK, taskStatus, unmetReq, objLabel, objTag, objN, objProgress, objDone,
  accept, abandon, handOver, turnIn, firCount, activeTasks, newCount, markSeen, inRaid, raidChanged,
} from '../tasks.js';

// level-ups / objective progress are announced through the shared toast
setNotify((msg, kind) => toast(msg, kind));

const STATUS = {
  locked: ['未解放', 'LOCKED'],
  available: ['受注可能', 'AVAILABLE'],
  active: ['進行中', 'ACTIVE'],
  ready: ['報告可能', 'COMPLETE'],
  done: ['完了', 'DONE'],
};

let sel = null;   // selected task id (persists across tab switches)

// ------------------------------------------------------------ header badge
export function levelBadgeHTML(profile) {
  const L = levelInfo(ensureProgress(profile).xp);
  return `<div class="gz-lvbadge" data-lvbadge style="--lv:${Math.round(L.frac * 100)}%" title="レベル ${L.level} · 経験値 ${fmt(L.cur)} / ${fmt(L.need)}">
    <div class="gz-lv-num"><span>LV</span><b>${L.level}</b></div>${titleChipHTML(profile, 'gz-lv-ttl')}
    <div class="gz-lv-bar"><span>レベル LEVEL</span><div class="gz-meter"><i style="width:${Math.round(L.frac * 100)}%"></i></div><small>${L.need ? `${fmt(L.cur)} / ${fmt(L.need)} XP` : 'MAX'}</small></div>
  </div>`;
}

export function updateLevelBadge(root, profile) {
  if (!root || !profile) return;
  checkAchievements(profile);   // base upgrades, level-ups, purchases … (popup on unlock)
  const el = root.querySelector('[data-lvbadge]');
  if (el) el.outerHTML = levelBadgeHTML(profile);
  const tab = root.querySelector('[data-tab="tasks"]');
  if (tab) { const n = newCount(profile) + goalsReadyCount(profile); if (n) tab.dataset.count = n; else delete tab.dataset.count; }
  updateGoalBadges(root, profile);
}

// ------------------------------------------------------------ hideout tab
const rewardChips = (task) => {
  const r = task.reward;
  const chips = [];
  if (r.money) chips.push(`<span class="gz-tk-rw gz-tk-rw-money"><b>₵ ${fmt(r.money)}</b><em>資金</em></span>`);
  if (r.xp) chips.push(`<span class="gz-tk-rw gz-tk-rw-xp"><b>+${fmt(r.xp)}</b><em>XP</em></span>`);
  for (const [id, n] of r.items || []) {
    const d = ITEMS[id]; if (!d) continue;
    chips.push(`<span class="gz-tk-rw gz-tk-rw-item" style="--tint:${rarityColor(d)}" title="${esc(d.name)}"><i>${itemIcon(id)}</i><b>${esc(d.short || d.name)}${n > 1 ? ` ×${n}` : ''}</b></span>`);
  }
  if (r.melee && ITEMS[r.melee]) chips.push(`<span class="gz-tk-rw gz-tk-rw-item" style="--tint:${rarityColor(r.melee)}" title="${esc(ITEMS[r.melee].name)}"><i>${itemIcon(r.melee)}</i><b>${esc(ITEMS[r.melee].short)}<small> 解放</small></b></span>`);
  return chips.join('');
};

function skillsHTML(profile) {
  return Object.keys(SKILLS).map((k) => {
    const s = skillInfo(profile, k);
    return `<div class="gz-sk" title="${esc(s.train)}">
      <div class="gz-sk-ic">${s.icon}</div>
      <div class="gz-sk-main">
        <div class="gz-sk-top"><b>${s.jp}</b><em>${s.en}</em><span>Lv.${s.level}${s.level >= SKILL_MAX_LV ? ' MAX' : ''}</span></div>
        <div class="gz-sk-bar"><i style="width:${(s.frac * 100).toFixed(1)}%"></i><u style="width:${(s.sub * 100).toFixed(1)}%"></u></div>
        <div class="gz-sk-eff"><span>${s.effect(s.frac)}</span><small>${s.train}</small></div>
      </div>
    </div>`;
  }).join('');
}

function operatorHTML(profile) {
  const pr = ensureProgress(profile);
  const L = levelInfo(pr.xp);
  const done = pr.tasks.done.length;
  return `<section class="gz-panel gz-tk-op">
    <header class="gz-ph"><span class="gz-ph-jp">オペレーター</span><span class="gz-ph-en">OPERATOR</span></header>
    <div class="gz-pb">
      <div class="gz-tk-lv">
        <div class="gz-tk-lvnum"><span>LEVEL</span><b>${L.level}</b></div>
        <div class="gz-tk-lvinfo">
          <div class="gz-tk-lvrow"><span>経験値 EXPERIENCE</span><b>${fmt(L.cur)} <small>/ ${L.need ? fmt(L.need) : 'MAX'}</small></b></div>
          <div class="gz-meter gz-tk-xpbar"><i style="width:${(L.frac * 100).toFixed(1)}%"></i></div>
          <div class="gz-tk-lvrow gz-dimrow"><span>累計 ${fmt(pr.xp)} XP</span><span>${L.level < MAX_LEVEL ? `次のレベルまで ${fmt(L.need - L.cur)}` : '最大レベル'}</span></div>
        </div>
      </div>
      <div class="gz-tk-opstats"><span>完了した依頼<b>${done} / ${TASKS.length}</b></span><span>進行中<b>${Object.keys(pr.tasks.active).length}</b></span></div>
      <h5 class="gz-tk-h5">スキル<em>SKILLS</em><small>使うほど少しずつ成長する</small></h5>
      <div class="gz-sk-list">${skillsHTML(profile)}</div>
    </div>
  </section>`;
}

function listHTML(profile) {
  return Object.entries(GIVERS).map(([gk, g]) => {
    const tasks = TASKS.filter((t) => t.giver === gk);
    const doneN = tasks.filter((t) => taskStatus(profile, t) === 'done').length;
    const rows = tasks.map((t) => {
      const st = taskStatus(profile, t);
      const isNew = st === 'available' && !ensureProgress(profile).tasks.seen.includes(t.id);
      return `<button class="gz-tk-row gz-st-${st}${sel === t.id ? ' gz-active' : ''}" data-tk-sel="${t.id}">
        <span class="gz-tk-dot"></span>
        <span class="gz-tk-name"><b>${st === 'locked' ? '？？？' : esc(t.title)}</b><em>${st === 'locked' ? 'LOCKED' : t.en}</em></span>
        ${isNew ? '<span class="gz-tk-new">NEW</span>' : ''}
        <span class="gz-tk-st">${STATUS[st][0]}</span>
      </button>`;
    }).join('');
    return `<div class="gz-tk-giver">
      <div class="gz-tk-gh"><div class="gz-trader-avatar">${g.mark}</div><div><b>${g.name}</b><em>${g.en}</em><span>${doneN} / ${tasks.length} 完了</span></div></div>
      ${rows}
    </div>`;
  }).join('');
}

// 「購入して納品」: buy the missing units from the best unlocked trader (same price as the trader UI) and hand over in one go
function buyHandInfo(profile, o, prog, have) {
  const remaining = Math.max(0, o.n - prog), missing = Math.max(0, remaining - have);
  const off = bestOffer(o.item, profile);
  const cost = off && !off.locked ? off.unit * missing : 0;
  return { remaining, missing, off, cost, sold: !!off && !off.locked };
}
function buyHandHTML(profile, o, prog, i, have) {
  const b = buyHandInfo(profile, o, prog, have);
  if (!b.remaining) return '';
  if (!b.sold) return `<button class="gz-btn gz-tk-buyhand" disabled title="${esc(b.off?.label ? b.off.label + ' で解放' : '非売品')}">購入して納品 · ${b.off ? esc(b.off.label + ' で解放') : '商人が扱っていない'}</button>`;
  const poor = (profile.money || 0) < b.cost;
  return `<button class="gz-btn gz-tk-buyhand" data-tk-buyhand="${i}" ${poor ? 'disabled' : ''} title="${poor ? '資金が足りない' : ''}">購入して納品 ₵${fmt(b.cost)}</button>`;
}

function detailHTML(profile, task) {
  if (!task) return '<div class="gz-tk-empty">左の一覧から依頼を選択してください。<small>SELECT A TASK</small></div>';
  const st = taskStatus(profile, task);
  const g = GIVERS[task.giver];
  if (st === 'locked') {
    return `<div class="gz-tk-detail gz-st-locked">
      <div class="gz-tk-dh"><div class="gz-trader-avatar">${g.mark}</div><div><span>${esc(g.name)}</span><b>？？？</b><em>LOCKED</em></div><i class="gz-tk-badge">${STATUS[st][0]}</i></div>
      <div class="gz-tk-req"><b>解放条件 REQUIREMENTS</b>${unmetReq(profile, task).map((r) => `<span>・${esc(r)}</span>`).join('')}</div>
    </div>`;
  }
  const showProg = st === 'active' || st === 'ready' || st === 'done';
  const objs = task.obj.map((o, i) => {
    const n = objN(o), c = showProg ? objProgress(profile, task, i) : (o.type === 'level' ? objProgress(profile, task, i) : 0);
    const ok = showProg && objDone(profile, task, i);
    let extra = '';
    if (o.type === 'hand' && st === 'active' && !ok) {
      const have = firCount(profile, o.item);
      extra = `<div class="gz-tk-hand"><i style="--tint:${ITEMS[o.item] ? rarityColor(o.item) : '#555'}">${itemIcon(o.item)}</i>
        <span>倉庫内の所持数 <b class="${have ? 'gz-pos' : ''}">${have}</b> 点</span>
        <button class="gz-btn" data-tk-hand="${i}" ${have ? '' : 'disabled'}>納品 / HAND OVER</button>${buyHandHTML(profile, o, c, i, have)}</div>`;
    }
    return `<li class="${ok ? 'gz-ok' : ''}">
      <span class="gz-tk-otag">${objTag(o)}</span>
      <div class="gz-tk-obody"><span>${esc(objLabel(o))}</span>
        ${n > 1 || o.type === 'level' ? `<div class="gz-tk-obar"><i style="width:${(Math.min(1, c / n) * 100).toFixed(0)}%"></i></div>` : ''}
        ${extra}</div>
      <b class="gz-tk-ocount">${ok ? '✓' : `${c} / ${n}`}</b>
    </li>`;
  }).join('');
  let actions = '';
  if (st === 'available') actions = '<button class="gz-btn gz-btn-primary" data-tk-accept>依頼を受ける / ACCEPT</button>';
  else if (st === 'active') actions = '<button class="gz-btn" data-tk-abandon>破棄 / ABANDON</button><span class="gz-tk-hint">目標は出撃中に自動で記録される。納品は購入品でもOK。</span>';
  else if (st === 'ready') actions = '<button class="gz-btn gz-btn-primary gz-tk-pulse" data-tk-turnin>報告して報酬を受け取る / COMPLETE</button>';
  else if (st === 'done') actions = '<span class="gz-tk-hint">この依頼は完了済み。</span>';
  return `<div class="gz-tk-detail gz-st-${st}">
    <div class="gz-tk-dh"><div class="gz-trader-avatar">${g.mark}</div><div><span>${esc(g.name)} · ${g.en}</span><b>${esc(task.title)}</b><em>${task.en}</em></div><i class="gz-tk-badge">${STATUS[st][0]}<small>${STATUS[st][1]}</small></i></div>
    <p class="gz-tk-desc">「${esc(task.desc)}」</p>
    <h5 class="gz-tk-h5">目標<em>OBJECTIVES</em></h5>
    <ul class="gz-tk-objs">${objs}</ul>
    <h5 class="gz-tk-h5">報酬<em>REWARDS</em></h5>
    <div class="gz-tk-rws">${rewardChips(task)}</div>
    <div class="gz-tk-actions">${actions}</div>
  </div>`;
}

/** Render the 依頼 tab into `body` (called from Hideout.setTab). */
export function renderTasksTab(hideout, body) {
  const profile = hideout.profile;
  ensureProgress(profile);
  if (goalsReadyCount(profile) && !TASKS.some((t) => taskStatus(profile, t) === 'ready')) sel = GOALS_SEL;
  if (!sel || (!TASK[sel] && sel !== GOALS_SEL)) {
    sel = (TASKS.find((t) => taskStatus(profile, t) === 'ready') || TASKS.find((t) => taskStatus(profile, t) === 'active') || TASKS.find((t) => taskStatus(profile, t) === 'available') || TASKS[0]).id;
  }
  body.innerHTML = `<div class="gz-tasks">
    ${operatorHTML(profile)}
    <section class="gz-panel gz-tk-list">
      <header class="gz-ph"><span class="gz-ph-jp">依頼一覧</span><span class="gz-ph-en">CONTACTS</span><span class="gz-ph-extra" data-tk-count></span></header>
      <div class="gz-pb" data-tk-list>${listHTML(profile)}</div>
    </section>
    <section class="gz-panel gz-tk-main">
      <header class="gz-ph"><span class="gz-ph-jp">依頼内容</span><span class="gz-ph-en">TASK BRIEFING</span></header>
      <div class="gz-pb" data-tk-detail>${sel === GOALS_SEL ? goalsBoardHTML(profile) : detailHTML(profile, TASK[sel])}</div>
    </section>
  </div>`;
  const root = body.querySelector('.gz-tasks');
  const refresh = () => {
    const ls = root.querySelector('[data-tk-list]');
    const sc = ls.scrollTop;
    ls.innerHTML = goalsListHTML(profile, sel === GOALS_SEL) + listHTML(profile);
    ls.scrollTop = sc;
    root.querySelector('[data-tk-detail]').innerHTML = sel === GOALS_SEL ? goalsBoardHTML(profile) : detailHTML(profile, TASK[sel]);
    const op = root.querySelector('.gz-tk-op');
    if (op) op.outerHTML = operatorHTML(profile);
    root.querySelector('[data-tk-count]').textContent = `進行中 ${activeTasks(profile).length} · 完了 ${ensureProgress(profile).tasks.done.length}/${TASKS.length}`;
  };
  const changed = () => {
    try { hideout.game.saveProfile?.(); } catch (e) { console.error(e); }
    hideout.updateHeader(true);
    refresh();
  };
  root.addEventListener('click', async (e) => {
    const t = e.target;
    const s = t.closest('[data-tk-sel]');
    if (s) {
      sel = s.dataset.tkSel; hideout.sfx('uiClick');
      if (sel === GOALS_SEL) { refresh(); return; }
      if (taskStatus(profile, TASK[sel]) === 'available') { markSeen(profile); changed(); } else refresh();
      return;
    }
    if (handleGoalsClick(e, profile, hideout, changed)) return;   // daily / weekly claim + reroll
    const task = TASK[sel];
    if (!task) return;
    if (t.closest('[data-tk-accept]')) {
      if (accept(profile, sel)) { hideout.sfx('buy'); toast(`依頼「${task.title}」を受けた`, 'task'); changed(); }
      return;
    }
    const h = t.closest('[data-tk-hand]');
    if (h) {
      const i0 = +h.dataset.tkHand, o0 = task.obj[i0], id0 = sel;
      if (o0?.type === 'hand' && isRare(o0.item)) {   // 希少な品（金・赤）は渡す前に確かめる
        const count = Math.min(firCount(profile, o0.item), o0.n - (ensureProgress(profile).tasks.active[id0]?.p[i0] || 0));
        if (count > 0 && !await uiConfirm(`${ITEMS[o0.item].name} ×${count} を納品しますか？`, { title: '希少品の納品', titleEn: 'HAND OVER', ok: '納品する', safe: true, sub: `依頼「${task.title}」に渡す。渡した品は戻らない。` })) return;
        if (sel !== id0 || !root.isConnected) return;
      }
      const n = handOver(profile, sel, +h.dataset.tkHand);
      if (n) { hideout.sfx('buy'); toast(`${ITEMS[task.obj[+h.dataset.tkHand].item].name} ×${n} を納品した`, 'good'); changed(); }
      else { hideout.sfx('uiClick'); toast('納品できるアイテムがない', 'warn'); }
      return;
    }
    const bh = t.closest('[data-tk-buyhand]');
    if (bh && !bh.disabled) {
      const i = +bh.dataset.tkBuyhand, o = task.obj[i], st = ensureProgress(profile).tasks.active[sel];
      if (!st || !o || o.type !== 'hand') return;
      const b = buyHandInfo(profile, o, st.p[i] || 0, firCount(profile, o.item));
      if (!b.remaining) return;
      if (!b.sold) { toast('商人が扱っていない', 'warn'); return; }
      if ((profile.money || 0) < b.cost) { hideout.sfx('uiClick'); toast('資金が足りない', 'warn'); return; }
      hideout.sfx('uiClick');
      const name = ITEMS[o.item].name;
      const ok = await uiConfirm(`${name} ×${b.remaining} を納品しますか？`, { title: '購入して納品', titleEn: 'BUY & HAND OVER', ok: '購入して納品', safe: b.cost >= BIG_SPEND || isRare(o.item), sub: `不足分 ${b.missing} 点を ${TRADER[b.off.tid].name} から購入（₵ ${fmt(b.cost)}）。所持品 ${b.remaining - b.missing} 点を納品に使う。` });
      if (!ok) return;
      if (buyRoom(profile, o.item) < b.missing) { toast(limitText(o.item), 'warn'); return; }
      // re-evaluate: state may have changed while the dialog was open
      const b2 = buyHandInfo(profile, o, st.p[i] || 0, firCount(profile, o.item));
      if (!b2.sold || (profile.money || 0) < b2.cost) { toast('資金が足りない', 'warn'); changed(); return; }
      const given = handOver(profile, sel, i);
      const bought = Math.max(0, Math.min(b2.missing, o.n - (st.p[i] || 0)));
      if (bought > 0) {
        const cost = b2.off.unit * bought;
        purchase(profile, { id: o.item, n: bought, cost, tid: b2.off.tid });
        st.p[i] = (st.p[i] || 0) + bought;
      }
      hideout.sfx('buy');
      toast(`${name} ×${given + bought} を納品した（購入 ${bought} 点  −₵ ${fmt(b2.off.unit * bought)}）`, 'good');
      changed();
      return;
    }
    if (t.closest('[data-tk-turnin]')) {
      const r = turnIn(profile, sel);
      if (!r.ok) { hideout.sfx('uiClick'); toast(r.reason || '報告できない', 'warn'); return; }
      hideout.sfx('buy');
      toast(`依頼「${task.title}」完了  +₵ ${fmt(task.reward.money || 0)} · +${fmt(task.reward.xp || 0)} XP`, 'good');
      if (r.unlocked.length) setTimeout(() => toast(`新しい依頼：${r.unlocked.map((x) => `「${x.title}」`).join('')}`, 'task'), 700);
      changed();
      hideout.invLoadout?.refresh?.();
      return;
    }
    if (t.closest('[data-tk-abandon]')) {
      hideout.sfx('uiClick');
      const ok = await uiConfirm(`依頼「${task.title}」を破棄しますか？`, { title: '依頼の破棄', titleEn: 'ABANDON TASK', ok: '破棄 / ABANDON', danger: true, sub: '進捗はリセットされる。あとで受け直すことはできる。' });
      if (ok && abandon(profile, sel)) { toast(`依頼「${task.title}」を破棄した`, 'info'); changed(); }
    }
  });
  root.addEventListener('pointerover', (e) => {
    const el = e.target.closest?.('.gz-tk-row');
    if (el && !el.contains(e.relatedTarget)) hideout.sfx('uiHover');
  });
  refresh();
  startCountdown(root, () => { try { hideout.game.saveProfile?.(); } catch (e) { /* */ } refresh(); hideout.updateHeader(); });
}

// ------------------------------------------------------------ result screen
export function resultProgressHTML(pr) {
  if (!pr) return '';
  const L = pr.level;
  const up = L.level > pr.levelBefore;
  const PART = { kill: '撃破', survive: '生還', time: '生存時間', loot: '捜索', meds: '治療' };
  const parts = Object.entries(pr.parts || {}).filter(([, v]) => v > 0).map(([k, v]) => `<span>${PART[k] || k}<b>+${fmt(v)}</b></span>`).join('');
  return `<div class="gz-res-prog">
    <div class="gz-res-lv${up ? ' gz-up' : ''}"><span>LV</span><b>${L.level}</b>${up ? '<em>LEVEL UP!</em>' : ''}</div>
    <div class="gz-res-xp">
      <div class="gz-res-xprow"><span>経験値 EXPERIENCE <b>+${fmt(pr.xp)}</b></span><small>${L.need ? `${fmt(L.cur)} / ${fmt(L.need)}` : 'MAX'}</small></div>
      <div class="gz-meter"><i style="width:${(L.frac * 100).toFixed(1)}%"></i></div>
      <div class="gz-res-xpparts">${parts}</div>
    </div>
    ${pr.ready?.length ? `<div class="gz-res-tasks"><span>報告可能な依頼<em>TASKS COMPLETE</em></span>${pr.ready.map((t) => `<b>「${esc(t)}」</b>`).join('')}</div>` : ''}
  </div>${resultGoalsHTML(pr)}`;
}

// ------------------------------------------------------------ in-raid list (shown on the tactical map)
function raidPanelHTML(profile) {
  const act = activeTasks(profile);
  if (!act.length) return `<div class="rt-head"><b>依頼</b><em>TASKS</em></div><div class="rt-none">受注中の依頼はない</div>${goalsRaidHTML(profile)}`;
  return `<div class="rt-head"><b>依頼</b><em>ACTIVE TASKS</em></div>${act.map((t) => `<div class="rt-task">
    <div class="rt-title">${esc(t.title)}<small>${GIVERS[t.giver].name}</small></div>
    ${t.obj.map((o, i) => { const n = objN(o), c = objProgress(profile, t, i), ok = c >= n; return `<div class="rt-obj${ok ? ' rt-ok' : ''}"><span>${esc(objLabel(o))}</span><b>${ok ? '✓' : `${c}/${n}`}</b></div>`; }).join('')}
  </div>`).join('')}${goalsRaidHTML(profile)}`;
}

/** Keep the map's task list in sync (cheap: only re-renders when progress changed or the map opens). */
export function updateRaidTasks(game) {
  const map = game.map;
  if (!map?.el) return;
  let el = map.el.querySelector('.gz-raid-tasks');
  if (!el) {
    el = document.createElement('div');
    el.className = 'gz-raid-tasks';
    map.el.appendChild(el);
  }
  const opened = map.open && !el._open;
  el._open = map.open;
  const ch = raidChanged(), gch = goalsChanged();   // tasks / daily-weekly progress
  if (opened || ch || gch || !el.childElementCount) el.innerHTML = inRaid() ? raidPanelHTML(game.profile) : '';
}
