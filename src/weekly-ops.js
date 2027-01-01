// ============================================================
// GREYZONE — 特殊ルール作戦 (weekly special operations).
// Three operations per week (Monday 00:00 JST rollover, deterministic from the date): each is 1-2 restriction rules
// + a target map (fixed / any) + a reward multiplier (x1.5 - x2.5). Reward is based on what was FOUND in the raid
// (found-in-raid value + kills), never on what was brought in. Each operation also pays a one-time first-clear
// reward per week.
//
// Hooks in shared files (all tiny):
//   inventory.js  slotAccepts() -> slotRules.fn(slot, item)          (block equipping banned gear)
//   player.js     useMed() -> game.wops.blockMed(item); fire mode -> game.wops.fireMode(mode) / clampMode(item)
//   bots.js       Bot ctor: health * (game.wopsHpMul || 1)
//   main.js       startRaid: game.wops / weeklyRaidStart + weather override; endRaid: weeklyRaidSettle + showWeeklyResult
//   hideout.js    deploy(): weeklyDeployGate()
//   map-select.js 特殊作戦 section (weeklyOpsHTML / bindWeeklyOps)
// Save: profile.stats.wops = { week, done:[idx...], clears, firsts }  (stats is merged on load, so old saves are fine)
// ============================================================
import { earn } from './econ-funds.js';
import './ui/weekly-ops.css';
import { ITEMS } from './items.js';
import { BOSSES } from './bosses.js';
import { MAPS, MAP_ORDER } from './maps/index.js';
import { newItem, SLOT_LABEL, SLOTS, slotRules } from './inventory.js';
import { mailPush, MAIL_SRC } from './base.js';
import { addXP, playerLevel } from './progress.js';
import { checkAchievements } from './achievements.js';

MAIL_SRC.wops ??= ['特殊作戦', 'SPECIAL OPS'];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');

// ------------------------------------------------------------ rules
// group: rules of the same group are never combined. score: difficulty weight (drives the multiplier).
export const RULES = {
  knife:   { id: 'knife', icon: '刃', name: 'ナイフのみ', short: 'ナイフのみ', desc: '銃は持ち込めず、拾った銃も装備できない。近接武器だけで戦う。', score: 1.0, group: 'weapon' },
  pistol:  { id: 'pistol', icon: '拳', name: 'ハンドガンのみ', short: 'ハンドガンのみ', desc: '拳銃以外の銃は持ち込めず、拾っても装備できない。', score: 0.6, group: 'weapon' },
  bolt:    { id: 'bolt', icon: '狙', name: 'ボルトアクション狙撃銃のみ', short: 'ボルトのみ', desc: 'ボルトアクション式の狙撃銃以外の銃は装備できない。', score: 0.6, group: 'weapon' },
  semi:    { id: 'semi', icon: '単', name: '単発のみ', short: '単発のみ', desc: 'フルオート射撃は禁止。常に単発で撃つ（フルオート専用銃は持ち込めない）。', score: 0.25, group: 'weapon' },
  nightfog:{ id: 'nightfog', icon: '霧', name: '夜＋濃霧', short: '夜霧', desc: '時間帯が夜、天候が濃霧に固定される。', score: 0.5, group: 'env' },
  nomed:   { id: 'nomed', icon: '薬', name: '回復禁止', short: '回復禁止', desc: '包帯・止血帯以外の医薬品は使えない。', score: 0.4, group: 'med' },
  noarmor: { id: 'noarmor', icon: '甲', name: 'アーマー禁止', short: 'アーマー禁止', desc: 'ボディアーマーと防弾リグは装備できない。', score: 0.4, group: 'armor' },
  heavy:   { id: 'heavy', icon: '重', name: '敵が重装', short: '敵重装', desc: '出現する敵の体力が 1.6 倍になる。', score: 0.5, group: 'enemy' },
  nopack:  { id: 'nopack', icon: '軽', name: '手ぶら出撃', short: '手ぶら', desc: 'バックパックは装備できない。ポケットとリグだけで運ぶ。', score: 0.25, group: 'pack' },
  boss:    { id: 'boss', icon: '首', name: '首領確定出現', short: '首領確定', desc: '区域の首領が必ず出現する。', score: 0.35, group: 'boss' },
};
const RULE_IDS = Object.keys(RULES);
const HEAVY_HP = 1.6;

const defOf = (it) => ITEMS[it?.id] || {};
/** Is this item allowed in this slot under one rule? */
function ruleAllows(rule, slot, it) {
  const d = defOf(it);
  const gun = (slot === 'primary' || slot === 'secondary') && d.type === 'weapon';
  switch (rule) {
    case 'knife': return !gun;
    case 'pistol': return !gun || d.cls === 'pistol';
    case 'bolt': return !gun || (d.modes || []).includes('bolt');
    case 'semi': return !gun || !(d.modes || []).length || (d.modes || []).some((m) => m !== 'auto');
    case 'noarmor': return !(slot === 'armor' || (slot === 'rig' && d.armorClass));
    case 'nopack': return slot !== 'backpack';
    default: return true;
  }
}
const DENY = {
  knife: '銃は装備できない', pistol: '拳銃しか装備できない', bolt: 'ボルトアクション狙撃銃しか装備できない', semi: 'フルオート専用銃は使えない',
  noarmor: 'アーマーは装備できない', nopack: 'バックパックは装備できない',
};

// ------------------------------------------------------------ week / rotation (JST, Monday 00:00)
const DAY = 86400000, JST = 9 * 3600000;
export const dbg = { weekShift: 0, nowMs: null };
const nowMs = () => (dbg.nowMs ?? Date.now()) + dbg.weekShift * 7 * DAY;
/** Monday (JST) day number since the epoch for the week containing ms */
export function weekKey(ms = nowMs()) {
  const day = Math.floor((ms + JST) / DAY);
  const dow = (day + 4) % 7;   // 0 = Sunday (1970-01-01 was a Thursday)
  return day - ((dow + 6) % 7);
}
export const nextResetMs = (ms = nowMs()) => (weekKey(ms) + 7) * DAY - JST;
const mulberry = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const BOX_ROT = ['sbox_med', 'sbox_ammo', 'sbox_parts', 'sbox_throw'];

/** The three operations of a week: [{ id, idx, week, rules:[id], map:'any'|mapId, mult, reward:{cash,box} }] */
export function opsForWeek(wk = weekKey()) {
  const rnd = mulberry((wk * 2654435761) >>> 0 ^ 0x5bd1e995);
  const used = new Set(), ops = [];
  const pickRule = (taken) => {
    const ok = RULE_IDS.filter((r) => !taken.some((t) => RULES[t].group === RULES[r].group) && !used.has(r));
    const pool = ok.length ? ok : RULE_IDS.filter((r) => !taken.some((t) => RULES[t].group === RULES[r].group));
    return pool[Math.floor(rnd() * pool.length)];
  };
  for (let i = 0; i < 3; i++) {
    const rules = [pickRule([])];
    if (i > 0 && (i === 2 || rnd() < 0.5)) rules.push(pickRule(rules));
    rules.forEach((r) => used.add(r));
    const map = i === 0 || rnd() < 0.35 ? 'any' : MAP_ORDER[Math.floor(rnd() * MAP_ORDER.length)];
    const sum = rules.reduce((s, r) => s + RULES[r].score, 0);
    const mult = Math.min(2.5, Math.max(1.5, Math.round((1.35 + sum * 0.6) * 20) / 20));
    const cash = Math.round((mult * 80000) / 5000) * 5000;   // 初回 12〜20万
    const box = mult >= 2.4 ? 'sbox_valu' : BOX_ROT[(wk + i) % BOX_ROT.length];
    ops.push({ id: `${wk}-${i}`, idx: i, week: wk, rules, map, mult, reward: { cash, box } });
  }
  return ops;
}
export const currentOps = () => opsForWeek(weekKey());
export const opName = (op) => `${op.rules.map((r) => RULES[r].short).join('＋')}作戦`;
const mapLabel = (m) => (m === 'any' ? '全区域' : MAPS[m]?.name || m);

// ------------------------------------------------------------ profile record
export function wopsRec(P) {
  const s = (P.stats ||= {});
  const w = s.wops && typeof s.wops === 'object' ? s.wops : (s.wops = {});
  if (!Number.isFinite(w.clears)) w.clears = 0;
  if (!Number.isFinite(w.firsts)) w.firsts = 0;
  if (!Array.isArray(w.done)) w.done = [];
  const wk = weekKey();
  if (w.week !== wk) { w.week = wk; w.done = []; }
  return w;
}
export const wopsClears = (P) => (P?.stats?.wops?.clears | 0);
export const doneThisWeek = (P, op) => wopsRec(P).done.includes(op.idx);

// ------------------------------------------------------------ deploy check
/** Equipped gear that breaks the operation's rules: [{ slot, item, rule, text }] */
export function violations(P, op) {
  const out = [];
  if (!P || !op) return out;
  for (const slot of SLOTS) {
    const it = P.equip[slot];
    if (!it) continue;
    for (const r of op.rules) {
      if (!ruleAllows(r, slot, it)) { out.push({ slot, item: it, rule: r, text: `${SLOT_LABEL[slot]}「${ITEMS[it.id]?.name || it.id}」は${RULES[r].name}作戦では持ち込めません` }); break; }
    }
  }
  return out;
}
/** Move the violating gear to the stash (mailbox when full). Returns the number moved. */
export function stripViolations(P, op) {
  let n = 0;
  for (const v of violations(P, op)) {
    P.equip[v.slot] = null;
    if (!P.stash.autoAdd(v.item)) mailPush(P, v.item, 'wops');
    n++;
  }
  return n;
}

/** Called by hideout.deploy before the insurance dialog. Resolves true when the raid may start. */
export async function weeklyDeployGate(game, mapId) {
  const op = pendingOp(game);
  if (!op) return true;
  const P = game.profile;
  for (let guard = 0; guard < 4; guard++) {
    const vs = violations(P, op);
    if (!vs.length) return true;
    const act = await violationDialog(op, vs);
    if (act !== 'strip') return false;
    const n = stripViolations(P, op);
    try { game.saveProfile?.(); } catch (e) { /* */ }
    try { game.hideout?.refreshInventories?.(); } catch (e) { /* */ }
    if (n) game.hud?.toast?.(`違反装備 ${n} 点を倉庫へ戻した`, 'info');
  }
  return false;
}
function violationDialog(op, vs) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'gz-modal-wrap gz-wops-wrap';
    wrap.innerHTML = `<div class="gz-modal gz-danger gz-wops-modal" role="dialog">
      <div class="gz-modal-title">出撃できません<em>RULE VIOLATION</em></div>
      <div class="gz-modal-msg">特殊作戦「${esc(opName(op))}」の縛りに合わない装備があります。</div>
      <ul class="gz-wops-viol">${vs.map((v) => `<li>${esc(v.text)}</li>`).join('')}</ul>
      <div class="gz-modal-btns"><button class="gz-btn" data-a="cancel">戻る / BACK</button><button class="gz-btn gz-btn-primary" data-a="strip">違反装備を外して倉庫へ戻す</button></div></div>`;
    const done = (v) => { window.removeEventListener('keydown', onKey, true); wrap.remove(); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done('cancel'); } else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); done('strip'); } };
    wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    wrap.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) done(a); else if (e.target === wrap) done('cancel'); });
    window.addEventListener('keydown', onKey, true);
    document.body.appendChild(wrap);
    wrap.querySelector('[data-a="strip"]').focus();
  });
}
const pendingOp = (game) => (game?.weeklyOpChoice ? currentOps().find((o) => o.id === game.weeklyOpChoice) || null : null);

// ------------------------------------------------------------ raid state
let ACTIVE = null;   // { op, game, hud, lastToast }
export const activeOp = () => ACTIVE?.op || null;
const has = (r) => !!ACTIVE && ACTIVE.op.rules.includes(r);
function say(msg, kind = 'warn') {
  if (!ACTIVE) return;
  const t = performance.now();
  if (ACTIVE.last?.msg === msg && t - ACTIVE.last.t < 1800) return;
  ACTIVE.last = { msg, t };
  try { ACTIVE.game.hud?.toast?.(msg, kind); } catch (e) { /* */ }
}

// inventory.js slotAccepts hook: banned gear can't be equipped mid-raid
slotRules.fn = (slot, it) => {
  if (!ACTIVE) return true;
  for (const r of ACTIVE.op.rules) {
    if (!ruleAllows(r, slot, it)) { say(`特殊作戦「${RULES[r].short}」— ${DENY[r]}`); return false; }
  }
  return true;
};

const API = {
  blockMed(item) {
    if (!has('nomed') || /^m_band/.test(item?.id || '')) return false;
    say('特殊作戦「回復禁止」— 包帯・止血帯以外の医薬品は使えない');
    return true;
  },
  fireMode(mode) { return has('semi') && mode === 'auto' ? 'semi' : mode; },
  clampMode(it) { if (has('semi') && it?.mode === 'auto') { it.mode = 'semi'; say('特殊作戦「単発のみ」— フルオートは使えない'); return true; } return false; },
};

/** Weather override (main.js startRaid): night + fog when the operation says so. */
export function weeklyWeather(opts) { return has('nightfog') ? { time: 'night', weather: 'fog' } : opts; }

/** startRaid hook (after bosses.onRaidStart). Activates the chosen operation, or clears any stale one. */
export function weeklyRaidStart(game, mapId) {
  weeklyRaidEnd();
  game.wops = API; game.wopsHpMul = 1;
  const op = pendingOp(game);
  game.weeklyOpChoice = null;
  if (!op) return null;
  if (game.scavRun || game.rangeMode || game.bossRaidPending || (op.map !== 'any' && op.map !== mapId)) return null;
  if (violations(game.profile, op).length) { setTimeout(() => game.hud?.toast?.('縛りに合わない装備のため、特殊作戦は無効になった', 'warn'), 1500); return null; }
  ACTIVE = { op, game, last: null, hud: null };
  if (has('heavy')) game.wopsHpMul = HEAVY_HP;
  if (has('boss')) queueMicrotask(() => ACTIVE && ACTIVE.game === game && game.state === 'raid' && ensureBoss(game, mapId));   // after bosses.onRaidStart
  mountHud(op);
  setTimeout(() => ACTIVE && game.state === 'raid' && game.hud?.toast?.(`特殊作戦「${opName(op)}」— 脱出で報酬 ×${op.mult.toFixed(2).replace(/0$/, '')}`, 'warn'), 2000);
  return op;
}
export function ensureBoss(game, mapId) {
  try {
    const dir = game.bosses;
    if (dir?.squads?.some((S) => S.boss?.alive)) return;
    const pool = Object.values(BOSSES);
    const ids = pool.filter((d) => (d.map || 'outskirts') === mapId).map((d) => d.id);
    if (ids.length) dir.spawnSquad(ids[Math.floor(Math.random() * ids.length)], game.spawnPoint);
  } catch (e) { console.warn('[weekly-ops] boss', e); }
}

export function weeklyRaidEnd() {
  if (ACTIVE) ACTIVE.game.wopsHpMul = 1;
  ACTIVE?.hud?.remove();
  ACTIVE = null;
}

// ------------------------------------------------------------ in-raid HUD tag (hidden by body.gz-photo-mode)
function mountHud(op) {
  const el = document.createElement('div');
  el.className = 'gz-wops-hud';
  el.innerHTML = `<b>特殊作戦 ×${op.mult.toFixed(2).replace(/0$/, '')}</b><span>${op.rules.map((r) => `<i title="${esc(RULES[r].desc)}">${RULES[r].icon}</i>${esc(RULES[r].short)}`).join('　')}</span>`;
  document.body.appendChild(el);
  ACTIVE.hud = el;
}

// ------------------------------------------------------------ settlement (main.js endRaid)
/**
 * foundValue: value of items found in the raid and carried out; kills: player kills; xp: raid XP earned.
 * Returns the result card data, or null when no operation was active.
 */
export function weeklyRaidSettle(game, status, { foundValue = 0, kills = 0, xp = 0 } = {}) {
  const A = ACTIVE;
  if (!A) return null;
  weeklyRaidEnd();   // first: whatever happens below, the restrictions must not follow the player into the lobby
  const P = game.profile, op = A.op, m = op.mult;
  const res = { op, status, mult: m, ok: status === 'survived', rows: [], total: 0, xp: 0, first: null };
  if (res.ok) {
    const rec = wopsRec(P);
    const findBonus = Math.min(200000, Math.round(foundValue * (m - 1) * 0.5));
    const killBonus = Math.round(kills * 2500 * (m - 1));
    const xpBonus = Math.round(xp * (m - 1));
    res.rows.push({ jp: '持ち帰り品の査定', en: 'FOUND IN RAID', note: `₵${fmt(foundValue)} × ${(m - 1).toFixed(2).replace(/0$/, '')}`, cash: findBonus });
    if (killBonus) res.rows.push({ jp: '撃破ボーナス', en: 'KILLS', note: `${kills} 人`, cash: killBonus });
    res.cash = findBonus + killBonus;
    if (xpBonus > 0) res.xp = addXP(P, xpBonus, 'wops');
    if (!rec.done.includes(op.idx)) {
      rec.done.push(op.idx); rec.firsts++;
      const box = newItem(op.reward.box);
      let where = '倉庫';
      if (!P.stash.autoAdd(box)) { mailPush(P, box, 'wops'); where = '郵便受け'; }
      res.first = { cash: op.reward.cash, item: ITEMS[op.reward.box]?.name || op.reward.box, where };
      res.cash += op.reward.cash;
    }
    rec.clears++;
    earn(P, res.cash, 'reward');
    try { checkAchievements(P); } catch (e) { console.warn(e); }
  }
  return res;
}

/** Result screen card (inserted below the found-items list). */
export function showWeeklyResult(root, res) {
  if (!res || !root) return;
  const host = root.querySelector('.gz-res-found');
  if (!host) return;
  const rows = res.ok
    ? [...res.rows.map((r) => `<div class="gz-wops-row"><span>${r.jp}<em>${r.en}</em></span><small>${esc(r.note)}</small><b>+₵${fmt(r.cash)}</b></div>`),
      res.xp ? `<div class="gz-wops-row"><span>経験値ボーナス<em>XP</em></span><small>×${res.mult.toFixed(2).replace(/0$/, '')}</small><b>+${fmt(res.xp)} XP</b></div>` : '',
      res.first ? `<div class="gz-wops-row gz-wops-first"><span>今週の初回クリア報酬<em>FIRST CLEAR</em></span><small>${esc(res.first.item)}（${esc(res.first.where)}）</small><b>+₵${fmt(res.first.cash)}</b></div>` : '<div class="gz-wops-row gz-wops-dim"><span>初回クリア報酬<em>FIRST CLEAR</em></span><small>この作戦は今週すでに受け取り済み</small><b>—</b></div>',
      `<div class="gz-wops-row gz-wops-total"><span>特殊作戦ボーナス 合計<em>TOTAL</em></span><small></small><b>+₵${fmt(res.cash)}</b></div>`].join('')
    : '<div class="gz-wops-row gz-wops-dim"><span>作戦失敗<em>FAILED</em></span><small>脱出に成功すると報酬が出る</small><b>—</b></div>';
  host.insertAdjacentHTML('afterend', `<div class="gz-wops-res"><h4>特殊作戦ボーナス<em>SPECIAL OPS</em><span>${esc(opName(res.op))} ・ ×${res.mult.toFixed(2).replace(/0$/, '')}</span></h4>${rows}</div>`);
}

// ------------------------------------------------------------ deploy dialog section
let selOp = null;
const timeLeftText = () => {
  const ms = Math.max(0, nextResetMs() - nowMs()), d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / 3600000), mi = Math.floor((ms % 3600000) / 60000);
  return `${d ? `${d}日 ` : ''}${h}時間 ${String(mi).padStart(2, '0')}分`;
};
function opCard(op, P, lv, sel) {
  const mp = op.map !== 'any' ? MAPS[op.map] : null, low = mp && lv != null && lv < mp.level, done = P && doneThisWeek(P, op);
  return `<button class="gz-wops-card${op.id === sel ? ' sel' : ''}${done ? ' done' : ''}" data-wop="${op.id}" title="${esc(op.rules.map((r) => `${RULES[r].name}：${RULES[r].desc}`).join('\n'))}">
    <div class="gz-wops-ic">${op.rules.map((r) => `<i>${RULES[r].icon}</i>`).join('')}</div>
    <div class="gz-wops-bd">
      <div class="gz-wops-nm"><b>${esc(opName(op))}</b><span class="gz-wops-mult">×${op.mult.toFixed(2).replace(/0$/, '')}</span></div>
      <p>${op.rules.map((r) => esc(RULES[r].desc)).join(' ')}</p>
      <div class="gz-wops-meta"><span class="${low ? 'warn' : ''}">${esc(mapLabel(op.map))}${low ? `（Lv.${mp.level}+）` : ''}</span><span class="${done ? 'ok' : ''}">${done ? '今週クリア済み' : `初回 ₵${fmt(op.reward.cash)}＋箱`}</span></div>
    </div></button>`;
}
export function weeklyOpsHTML(game, lv) {
  const P = game?.profile;
  if (!P) return '';
  const ops = currentOps();
  if (selOp && !ops.some((o) => o.id === selOp)) selOp = null;
  return `<div class="gz-wops" data-wops><div class="gz-wops-h"><b>特殊作戦<em>SPECIAL OPS</em></b><span class="gz-wops-note">縛りを守って脱出すると、持ち帰り品の査定額・撃破数・経験値に倍率ボーナス</span><span class="gz-wops-time" data-wops-time>切り替えまで ${timeLeftText()}</span></div>
    <div class="gz-wops-list">${ops.map((o) => opCard(o, P, lv, selOp)).join('')}</div>
    <div class="gz-wops-sel" data-wops-sel></div></div>`;
}
/** Wire the section. hooks: { pick(mapId), getMap() } from map-select.js. Returns { choice(), clear(), onMapChange(id) }. */
export function bindWeeklyOps(wrap, game, { pick, getMap, signal, sfx } = {}) {
  selOp = null; game && (game.weeklyOpChoice = null);
  const P = game?.profile;
  let lv = null; try { lv = P ? playerLevel(P) : null; } catch (e) { lv = null; }
  const render = () => {
    const box = wrap.querySelector('[data-wops]'); if (!box) return;
    box.querySelectorAll('.gz-wops-card').forEach((c) => c.classList.toggle('sel', c.dataset.wop === selOp));
    const ops = currentOps(), op = ops.find((o) => o.id === selOp);
    const s = box.querySelector('[data-wops-sel]');
    if (s) s.textContent = op ? `選択中：${opName(op)}（×${op.mult.toFixed(2).replace(/0$/, '')}）— このまま「出撃」で開始。縛りに合わない装備は出撃時に確認される。` : '';
  };
  wrap.addEventListener('click', (e) => {
    const c = e.target.closest('[data-wop]');
    if (!c) return;
    const op = currentOps().find((o) => o.id === c.dataset.wop);
    if (!op) return;
    sfx?.('uiClick');
    if (selOp === op.id) selOp = null;
    else { selOp = op.id; if (op.map !== 'any' && getMap?.() !== op.map) pick?.(op.map); }
    render();
  }, { signal });
  const tick = setInterval(() => { const t = wrap.querySelector('[data-wops-time]'); if (t) t.textContent = `切り替えまで ${timeLeftText()}`; }, 30000);
  signal?.addEventListener('abort', () => clearInterval(tick));
  return {
    choice() { return selOp; },
    clear() { selOp = null; render(); },
    onMapChange(id) { const op = currentOps().find((o) => o.id === selOp); if (op && op.map !== 'any' && op.map !== id) { selOp = null; } render(); },
  };
}
/** Called from map-select.js done(): stores the chosen operation for Game.startRaid. */
export function commitWeeklyChoice(game, id) { if (game) game.weeklyOpChoice = id || null; }

// ------------------------------------------------------------ record tab cell
export function weeklyRecordHTML(P) {
  const w = wopsRec(P), ops = currentOps();
  return `<section class="gz-rc-sec"><h4>特殊作戦<em>SPECIAL OPS</em><span>成功 ${fmt(w.clears)} 回 ・ 今週クリア ${ops.filter((o) => w.done.includes(o.idx)).length}/${ops.length} ・ 初回報酬獲得 ${fmt(w.firsts)} 回</span></h4>
    <div class="gz-rc-table">${ops.map((o) => `<div class="gz-rc-row" style="grid-template-columns:minmax(150px,2fr) 1fr 1fr 1fr"><b>${esc(opName(o))}</b><span>${esc(mapLabel(o.map))}</span><span>×${o.mult.toFixed(2).replace(/0$/, '')}</span><span>${w.done.includes(o.idx) ? 'クリア済み' : '未クリア'}</span></div>`).join('')}</div></section>`;
}
