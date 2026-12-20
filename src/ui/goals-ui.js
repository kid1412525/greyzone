// ============================================================
// GREYZONE — UI for 日替わり / 週替わり依頼 (in the 依頼 tab), 実績 / 称号
// (in the 記録 tab), the achievement unlock popup and the title chip
// shown in the hideout header and on the raid result screen.
// ============================================================
import { ITEMS } from '../items.js';
import { fmt, esc, toast } from './inventory-ui.js';
import { itemIcon } from './icons.js';
import { skinDef, skinSwatch } from '../skins.js';
import {
  ensureGoals, periodKeys, goalLabel, goalTag, goalDone, goalIsMoney, resetIn, claimGoal, rerollDaily, rerollCost, goalsReadyCount, goalsGame,
} from '../goals.js';
import {
  ACHIEVEMENTS, ACH_BY, ACH_TRACKS, CATS, TIER, TIER_MAX, trackLevel, achValue, achNeed, achUnlocked, achCount, ownedTitles, currentTitle, equipTitle,
  setAchievementPopup, checkAchievements, achNewCount, markAchSeen,
} from '../achievements.js';

export const GOALS_SEL = '@goals';

const hms = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const p = (n) => String(n).padStart(2, '0');
  return d ? `${d}日 ${p(h)}:${p(m)}:${p(x)}` : `${p(h)}:${p(m)}:${p(x)}`;
};
const amount = (o, v) => (goalIsMoney(o) ? `₵${fmt(v)}` : fmt(v));

// ------------------------------------------------------------ title chip
/** Small 称号 tag (header badge / result screen). */
export function titleChipHTML(profile, cls = '') {
  const t = currentTitle(profile);
  if (!t) return '';
  return `<span class="gz-title-chip gz-tier-${t.tier} ${cls}" title="称号 TITLE — ${esc(t.jp)} / ${esc(t.en)}"><i>称号</i>${esc(t.jp)}</span>`;
}

// ------------------------------------------------------------ unlock popup (works in raid and hideout)
const queue = [];
let showing = false;
function popNext() {
  if (showing || !queue.length) return;
  showing = true;
  const { html, tier } = queue.shift();
  const el = document.createElement('div');
  el.className = `gz-ach-pop gz-tier-${tier}`;
  el.innerHTML = html;
  document.body.appendChild(el);
  try { goalsGame()?.audio?.sfx('achievement'); } catch (e) { /* audio optional */ }
  requestAnimationFrame(() => el.classList.add('gz-in'));
  setTimeout(() => { el.classList.remove('gz-in'); el.classList.add('gz-out'); }, 3600);
  setTimeout(() => { el.remove(); showing = false; popNext(); }, 4100);
}
const rewardText = (a) => {
  const r = a.reward, out = [];
  if (r.title) out.push(`称号「${esc(r.title[0])}」`);
  if (r.skin && skinDef(r.skin)) out.push(`近接スキン「${esc(skinDef(r.skin).name)}」`);
  if (r.money) out.push(`₵ ${fmt(r.money)}`);
  return out.join(' · ');
};
setAchievementPopup((list, { retro }) => {
  if (list.length > 2) {   // many at once (old save, new series added) → one grouped popup instead of a spam
    const top = Math.max(...list.map((a) => a.tier));
    queue.push({ tier: top, html: `<div class="gz-ap-ic">実</div><div class="gz-ap-body"><span>実績解除 <em>ACHIEVEMENTS UNLOCKED</em></span>
      <b>${retro ? '過去の戦績から ' : ''}${list.length} 件の実績を解除</b><small>記録タブの「実績」で確認できる</small></div>` });
  } else {
    for (const a of list) {
      const T = TIER[a.tier];
      queue.push({ tier: a.tier, html: `<div class="gz-ap-ic">${T[0]}</div><div class="gz-ap-body"><span>実績解除 <em>ACHIEVEMENT UNLOCKED · ${T[1]}</em></span>
        <b>${a.lvMax > 1 ? `${esc(ACH_TRACKS.find((t) => t.id === a.series)?.name || '')} <i class="gz-ap-lv">Lv.${a.lv}</i> ` : ''}${esc(a.name)}<small> ${a.en}</small></b><small>${esc(a.desc)}${rewardText(a) ? ` — 報酬：${rewardText(a)}` : ''}</small></div>` });
    }
  }
  popNext();
});

// ------------------------------------------------------------ 依頼 tab: list entry + board
export function goalsListHTML(profile, active) {
  const g = ensureGoals(profile), t = resetIn();
  const row = (kind, jp, en, list, ms) => {
    const done = list.filter(goalDone).length, ready = list.filter((o) => goalDone(o) && !o.claimed).length;
    return `<button class="gz-tk-row gz-gl-row${active ? ' gz-active' : ''}${ready ? ' gz-st-ready' : ' gz-st-active'}" data-tk-sel="${GOALS_SEL}">
      <span class="gz-tk-dot"></span>
      <span class="gz-tk-name"><b>${jp}</b><em>${en} · 残り <i data-gl-cd="${kind}">${hms(ms)}</i></em></span>
      ${ready ? '<span class="gz-tk-new">報酬</span>' : ''}
      <span class="gz-tk-st">${done} / ${list.length}</span>
    </button>`;
  };
  return `<div class="gz-tk-giver gz-gl-giver">
    <div class="gz-tk-gh"><div class="gz-trader-avatar">替</div><div><b>定期依頼</b><em>ROTATING CONTRACTS</em><span>毎日・毎週月曜に更新</span></div></div>
    ${row('daily', '日替わり依頼', 'DAILY', g.daily.list, t.daily)}
    ${row('weekly', '週替わり依頼', 'WEEKLY', g.weekly.list, t.weekly)}
  </div>`;
}

function rewardChipsHTML(o) {
  const r = o.rw || {};
  let h = '';
  if (r.money) h += `<span class="gz-tk-rw gz-tk-rw-money"><b>₵ ${fmt(r.money)}</b></span>`;
  if (r.xp) h += `<span class="gz-tk-rw gz-tk-rw-xp"><b>+${fmt(r.xp)}</b><em>XP</em></span>`;
  for (const [id, n] of r.items || []) {
    const d = ITEMS[id]; if (!d) continue;
    h += `<span class="gz-tk-rw gz-tk-rw-item" style="--tint:${d.color || '#555'}" title="${esc(d.name)}"><i>${itemIcon(id)}</i><b>${esc(d.short || d.name)}${n > 1 ? ` ×${n}` : ''}</b></span>`;
  }
  return h;
}

function cardHTML(o, kind, profile) {
  const ok = goalDone(o);
  const st = o.claimed ? 'done' : ok ? 'ready' : 'active';
  const frac = Math.min(1, o.p / o.n);
  let act = '';
  if (st === 'ready') act = `<button class="gz-btn gz-btn-primary gz-tk-pulse" data-gl-claim="${kind}:${o.id}">報酬を受け取る / CLAIM</button>`;
  else if (st === 'done') act = '<span class="gz-gl-claimed">受領済み ✓</span>';
  else if (kind === 'daily') act = `<button class="gz-btn gz-gl-reroll" data-gl-reroll="${o.id}" title="別の依頼に交換する（交換するたびに費用が上がる）" ${profile.money < rerollCost(profile) ? 'disabled' : ''}>交換 ₵${fmt(rerollCost(profile))}</button>`;
  return `<div class="gz-gl-card gz-st-${st}">
    <div class="gz-gl-top"><span class="gz-tk-otag">${goalTag(o)}</span><b>${esc(goalLabel(o))}</b><i>${st === 'active' ? `${amount(o, o.p)} / ${amount(o, o.n)}` : '✓'}</i></div>
    <div class="gz-tk-obar"><i style="width:${(frac * 100).toFixed(1)}%"></i></div>
    <div class="gz-gl-bot"><div class="gz-tk-rws">${rewardChipsHTML(o)}</div>${act}</div>
  </div>`;
}

export function goalsBoardHTML(profile) {
  const g = ensureGoals(profile), t = resetIn();
  const sec = (kind, jp, en, list, ms, note) => `<div class="gz-gl-sec">
    <h5 class="gz-tk-h5">${jp}<em>${en}</em><small>更新まで <b data-gl-cd="${kind}">${hms(ms)}</b></small></h5>
    <div class="gz-gl-cards">${list.map((o) => cardHTML(o, kind, profile)).join('')}</div>
    <div class="gz-tk-hint">${note}</div>
  </div>`;
  return `<div class="gz-tk-detail gz-gl-board">
    <div class="gz-tk-dh"><div class="gz-trader-avatar">替</div><div><span>補給屋「灰鷺」 · 定期依頼</span><b>日替わり・週替わり依頼</b><em>ROTATING</em></div>
      <i class="gz-tk-badge">達成 ${fmt(g.s.daily)}<small>DAILIES</small></i></div>
    <p class="gz-tk-desc">「毎日、拠点の手が回らない仕事を回す。受注は要らない — 出撃中に勝手に記録される。片付けたら報酬を取りに来い。」</p>
    ${sec('daily', '日替わり依頼', 'DAILY', g.daily.list, t.daily, '毎日 0:00（端末の現地時刻）に更新。未達成の日替わりは資金を払って別の依頼に交換できる。')}
    ${sec('weekly', '週替わり依頼', 'WEEKLY', g.weekly.list, t.weekly, '毎週月曜 0:00 に更新。達成済みで未受領の報酬は更新時に自動で受け取る（倉庫に空きがあればアイテムも）。')}
  </div>`;
}

/** Click handling inside the 依頼 tab. Returns true if handled. */
export function handleGoalsClick(e, profile, hideout, changed) {
  const c = e.target.closest('[data-gl-claim]');
  if (c) {
    const [kind, id] = c.dataset.glClaim.split(':');
    const r = claimGoal(profile, kind, id);
    if (!r.ok) { hideout.sfx('uiClick'); toast(r.reason || '受け取れない', 'warn'); return true; }
    hideout.sfx('buy');
    toast(`${kind === 'daily' ? '日替わり' : '週替わり'}依頼 達成報酬  +₵ ${fmt(r.obj.rw.money)} · +${fmt(r.obj.rw.xp)} XP`, 'good');
    checkAchievements(profile);
    changed();
    hideout.invLoadout?.refresh?.();
    return true;
  }
  const rr = e.target.closest('[data-gl-reroll]');
  if (rr) {
    const r = rerollDaily(profile, rr.dataset.glReroll);
    if (!r.ok) { hideout.sfx('uiClick'); toast(r.reason, 'warn'); return true; }
    hideout.sfx('sell');
    toast(`日替わり依頼を交換した：${goalLabel(r.obj)}  −₵ ${fmt(r.cost)}`, 'task');
    changed();
    return true;
  }
  return false;
}

/** Live countdowns (stops when the elements leave the DOM). Re-renders on period rollover. */
export function startCountdown(root, onRollover) {
  let k0 = JSON.stringify(periodKeys());
  const id = setInterval(() => {
    if (!root.isConnected) { clearInterval(id); return; }
    const t = resetIn();
    for (const el of root.querySelectorAll('[data-gl-cd]')) el.textContent = hms(t[el.dataset.glCd]);
    const k = JSON.stringify(periodKeys());
    if (k !== k0) { k0 = k; onRollover?.(); }
  }, 1000);
}

// ------------------------------------------------------------ in-raid tactical map section
export function goalsRaidHTML(profile) {
  const g = ensureGoals(profile);
  const rows = (list) => list.map((o) => { const ok = goalDone(o); return `<div class="rt-obj${ok ? ' rt-ok' : ''}"><span>${esc(goalLabel(o))}</span><b>${ok ? '✓' : `${amount(o, o.p)}/${amount(o, o.n)}`}</b></div>`; }).join('');
  return `<div class="rt-task rt-goals"><div class="rt-title">日替わり依頼<small>DAILY</small></div>${rows(g.daily.list)}</div>
    <div class="rt-task rt-goals"><div class="rt-title">週替わり依頼<small>WEEKLY</small></div>${rows(g.weekly.list)}</div>`;
}

// ------------------------------------------------------------ result screen block
export function resultGoalsHTML(pr) {
  if (!pr) return '';
  const achs = (pr.achs || []).map((id) => ACH_BY[id]).filter(Boolean);
  const goals = (pr.goals || []).filter((o) => o.p > 0 || goalDone(o));
  if (!achs.length && !goals.length && !pr.title) return '';
  return `<div class="gz-res-goals">
    ${pr.title ? `<div class="gz-rg-title"><span>称号<em>TITLE</em></span><b class="gz-tier-${pr.title.tier}">${esc(pr.title.jp)}</b></div>` : ''}
    ${goals.length ? `<div class="gz-rg-list"><span>定期依頼<em>DAILY / WEEKLY</em></span>${goals.map((o) => `<div class="${goalDone(o) ? 'gz-ok' : ''}"><i>${o.kind === 'daily' ? '日' : '週'}</i>${esc(goalLabel(o))}<b>${goalDone(o) ? '達成 ✓' : `${amount(o, o.p)} / ${amount(o, o.n)}`}</b></div>`).join('')}</div>` : ''}
    ${achs.length ? `<div class="gz-rg-ach"><span>実績解除<em>ACHIEVEMENTS</em></span>${achs.map((a) => `<b class="gz-tier-${a.tier}">${TIER[a.tier][0]} ${esc(a.name)}${a.lvMax > 1 ? ` Lv.${a.lv}` : ''}</b>`).join('')}</div>` : ''}
  </div>`;
}

// ------------------------------------------------------------ 記録 tab: achievements + titles
let achCat = 'all';
const rewardChips = (a) => {
  const r = a.reward, chips = [];
  if (r.title) chips.push(`<span class="gz-ac-rw gz-ac-rw-title">称号「${esc(r.title[0])}」</span>`);
  if (r.skin && skinDef(r.skin)) chips.push(`<span class="gz-ac-rw gz-ac-rw-skin"><i style="background-image:url(${skinSwatch(r.skin)})"></i>スキン「${esc(skinDef(r.skin).name)}」</span>`);
  if (r.money) chips.push(`<span class="gz-ac-rw">₵ ${fmt(r.money)}</span>`);
  return chips.join('');
};
/** One track: a series with Lv.1…N (or a single achievement). Shows the next level to reach. */
function achCardHTML(profile, t) {
  const g = ensureGoals(profile), lvl = trackLevel(profile, t), done = lvl >= t.levels.length;
  const next = t.levels[Math.min(lvl, t.levels.length - 1)], cur = lvl ? t.levels[lvl - 1] : null;
  const need = achNeed(next, profile), v = Math.min(need, achValue(profile, next));
  const nfmt = (x) => (need >= 100000 && (next.v === 'haul') ? `₵${fmt(x)}` : fmt(x));
  const multi = t.levels.length > 1;
  const isNew = t.levels.some((a) => achUnlocked(profile, a.id) && !g.seen.includes(a.id));
  const pips = multi ? `<div class="gz-ac-pips">${t.levels.map((a, i) => `<i class="gz-tier-${a.tier}${i < lvl ? ' gz-on' : ''}" title="Lv.${i + 1} ${esc(a.name)} — ${esc(a.desc)}"></i>`).join('')}</div>` : '';
  const tierCls = (cur || next).tier;
  return `<div class="gz-ac gz-tier-${tierCls}${lvl ? ' gz-un' : ''}${done ? ' gz-done' : ''}">
    <div class="gz-ac-ic">${multi ? `<b>${lvl}</b><small>Lv</small>` : `<b>${TIER[next.tier][0]}</b>`}</div>
    <div class="gz-ac-main">
      <div class="gz-ac-top"><b>${esc(multi ? t.name : next.name)}</b><em>${multi ? t.en : next.en}</em>${isNew ? '<span class="gz-tk-new">NEW</span>' : ''}${multi ? `<span class="gz-ac-lvtag">Lv.${lvl} / ${t.levels.length}</span>` : ''}</div>
      <div class="gz-ac-desc">${done ? (multi ? `最高レベル到達 — ${esc(cur.name)}` : esc(next.desc)) : `${multi ? `<i class="gz-ac-nx">NEXT Lv.${next.lv}</i> ${esc(next.name)} — ` : ''}${esc(next.desc)}`}</div>
      <div class="gz-ac-prog"><div class="gz-meter"><i style="width:${((done ? 1 : v / need) * 100).toFixed(1)}%"></i></div><small>${done ? `達成 ${new Date(g.ach[next.id]).toLocaleDateString('ja-JP')}` : `${nfmt(v)} / ${nfmt(need)}`}</small></div>
      ${pips}
      ${done ? '' : `<div class="gz-ac-rws">${rewardChips(next)}</div>`}
    </div>
  </div>`;
}

function achPanelHTML(profile) {
  const n = achCount(profile), total = ACHIEVEMENTS.length;
  const titles = ownedTitles(profile), cur = currentTitle(profile);
  const isDone = (t) => trackLevel(profile, t) >= t.levels.length;
  const list = ACH_TRACKS.filter((t) => achCat === 'all' || t.cat === achCat).sort((x, y) => isDone(x) - isDone(y));   // finished tracks sink
  const catBtn = (k, jp) => {
    const all = ACHIEVEMENTS.filter((a) => k === 'all' || a.cat === k);
    return `<button class="${achCat === k ? 'gz-active' : ''}" data-ac-cat="${k}">${jp}<em>${all.filter((a) => achUnlocked(profile, a.id)).length}/${all.length}</em></button>`;
  };
  const tiers = Array.from({ length: TIER_MAX }, (_, i) => i + 1);
  return `<section class="gz-panel gz-ach-panel" data-ach>
    <header class="gz-ph"><span class="gz-ph-jp">実績</span><span class="gz-ph-en">ACHIEVEMENTS</span><span class="gz-ph-extra">${n} / ${total} 解除</span></header>
    <div class="gz-pb">
      <div class="gz-ac-head">
        <div class="gz-ac-sum"><b>${n}<small>/${total}</small></b><div class="gz-meter"><i style="width:${(n / total * 100).toFixed(1)}%"></i></div>
          <span>${tiers.map((t) => `<i class="gz-tier-${t}">${TIER[t][0]} ${ACHIEVEMENTS.filter((a) => a.tier === t && achUnlocked(profile, a.id)).length}/${ACHIEVEMENTS.filter((a) => a.tier === t).length}</i>`).join('')}</span></div>
        <div class="gz-ac-titles">
          <h5 class="gz-tk-h5">称号<em>TITLE</em><small>選んだ称号は拠点のレベル表示と作戦結果に表示される</small></h5>
          <div class="gz-ac-tlist">
            <button class="gz-ac-t${!cur ? ' gz-active' : ''}" data-ac-title="">なし</button>
            ${titles.length ? titles.map((t) => `<button class="gz-ac-t gz-tier-${t.tier}${cur?.id === t.id ? ' gz-active' : ''}" data-ac-title="${t.id}" title="${esc(t.en)}">${esc(t.jp)}</button>`).join('') : '<span class="gz-ac-tnone">実績を解除すると称号を獲得できる</span>'}
          </div>
        </div>
      </div>
      <div class="gz-seg gz-ac-cats">${catBtn('all', 'すべて')}${Object.entries(CATS).map(([k, [jp]]) => catBtn(k, jp)).join('')}</div>
      <div class="gz-ac-grid">${list.map((t) => achCardHTML(profile, t)).join('')}</div>
    </div>
  </section>`;
}

/** Append the achievements / titles panel to the 記録 tab (called from Hideout.setTab). */
export function mountAchievements(body, hideout) {
  const profile = hideout.profile;
  checkAchievements(profile);
  const host = body.querySelector('[data-rec-ach]') || body.querySelector('.gz-record') || body;
  const wrap = document.createElement('div');
  wrap.className = 'gz-ach-wrap';
  host.appendChild(wrap);
  const render = () => { wrap.innerHTML = achPanelHTML(profile); };
  render();
  // mark as seen after this view (NEW tags show once)
  setTimeout(() => { markAchSeen(profile); try { hideout.game.saveProfile?.(); } catch (e) { /* */ } hideout.updateHeader?.(); }, 50);
  wrap.addEventListener('click', (e) => {
    const c = e.target.closest('[data-ac-cat]');
    if (c) { achCat = c.dataset.acCat; hideout.sfx('uiClick'); render(); return; }
    const t = e.target.closest('[data-ac-title]');
    if (t) {
      if (equipTitle(profile, t.dataset.acTitle || null)) {
        hideout.sfx('uiClick');
        const cur = currentTitle(profile);
        toast(cur ? `称号「${cur.jp}」を設定した` : '称号を外した', 'info');
        try { hideout.game.saveProfile?.(); } catch (err) { console.error(err); }
        hideout.updateHeader?.();
        render();
      }
    }
  });
}

/** Badge count for the 記録 tab (new achievements) and 依頼 tab (claimable goals). */
export function updateGoalBadges(root, profile) {
  const rec = root.querySelector('[data-tab="record"]');
  if (rec) { const n = achNewCount(profile); if (n) rec.dataset.count = n; else delete rec.dataset.count; }
}
export { goalsReadyCount };
