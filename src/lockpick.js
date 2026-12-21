// ============================================================
// GREYZONE — ピッキング (lockpicking).
//  • Items: ピッキングツール (lockpick) / 高級ピッキングセット (lockpick_pro), type 'tool', limited uses.
//  • Hold the 'pick' key (P) at a locked physical-key door: a progress ring fills, the lock clicks (noise → bots come).
//    Aborts on moving / being hurt / firing / releasing the key. On completion the tool loses one use (success or not)
//    and the roll decides; success opens the door exactly like the key would (the key itself is not used).
//  • Keycard (electronic) locks cannot be picked.
//  • Difficulty comes from the door's key price (generic — any map's doors.js / keys.js data works, no per-map code).
//  • Mastery: every successful pick shortens future picks a little (profile.stats.picks).
// Hooks: doors.js (interact / update / reset), audio.js (sfx 'lockpick'), icons.js, inventory.js, collection.js, traders.js.
// ============================================================
import './lockpick.css';
import { ITEMS, LOOT_TABLES, TYPE_LABEL } from './items.js';
import { bindKey } from './settings.js';

// ---- items (idempotent) ----
const DEFS = {
  lockpick: {
    name: 'ピッキングツール', short: 'ピック', type: 'tool', w: 1, h: 1, uses: 5, price: 14000, color: '#9aa0a6',
    desc: '鍵付きの扉を時間をかけて開けるピックセット。施錠された扉に近づいて[P]を長押し。1回の挑戦ごとに使用回数を1消費（成功しても減る）。作業中はカチャカチャと音が出て敵を引き寄せる。電子錠（カードキー）は開けられない。上位の鍵ほど時間がかかり成功しにくい。',
  },
  lockpick_pro: {
    name: '高級ピッキングセット', short: '高級ピック', type: 'tool', w: 1, h: 1, uses: 8, price: 72000, minLv: 6, color: '#c9a24a',
    desc: '焼入れ鋼の精密ピックとテンションレンチの一式。通常のピッキングツールより所要時間が約30%短く、成功率も高い。使用回数は8回。電子錠（カードキー）は開けられない。',
  },
};
for (const [id, d] of Object.entries(DEFS)) if (!ITEMS[id]) ITEMS[id] = d;
if (!TYPE_LABEL.tool) TYPE_LABEL.tool = '道具';
const tb = LOOT_TABLES.toolbox;
if (tb) for (const e of [['lockpick', 1.6], ['lockpick_pro', 0.3]]) if (!tb.items.some((x) => x[0] === e[0])) tb.items.push(e);

// ---- balance ----
// tier by the key's price: [maxPrice, label, seconds, success chance]; ≥ top = impossible (keeps the best keys valuable)
const TIERS = [
  [100000, '簡素', 8, 0.9],
  [250000, '標準', 12, 0.72],
  [500000, '堅牢', 17, 0.55],
  [1000000, '重厚', 24, 0.35],
];
const PRO = { time: 0.7, chance: 0.15 };
const PICK_SPEED = 1.5;   // all pick times ÷1.5 (player request: 簡素 8s → 5.3s … 重厚 24s → 16s)
const MASTERY_STEP = 0.01, MASTERY_MAX = 0.25;   // −1% time per success, up to −25%
const MOVE_EPS = 0.35, TICK = 0.85, TICK_NOISE = 9, FAIL_NOISE = 16;

export const MASTERY_CAP = MASTERY_MAX;
export const pickMastery = (P) => Math.min(MASTERY_MAX, (P?.stats?.picks || 0) * MASTERY_STEP);

/** Difficulty of a locked room: null = cannot be picked (electronic lock / top-tier). */
export function pickGrade(door, tool) {
  if (!door || door.card) return null;
  const price = ITEMS[door.key]?.price || 0;
  const t = TIERS.find((x) => price < x[0]);
  if (!t) return null;
  const pro = tool && tool.id === 'lockpick_pro';
  return { label: t[1], time: t[2] * (pro ? PRO.time : 1) / PICK_SPEED, chance: Math.min(0.95, t[3] + (pro ? PRO.chance : 0)) };
}

/** Best carried tool: 高級 first, then the most worn. */
export function findTool(game) {
  let best = null;
  const walk = (g) => {
    for (const it of g.items) {
      if (it.id === 'lockpick' || it.id === 'lockpick_pro') {
        const rank = (it.id === 'lockpick_pro' ? 0 : 1000) + (it.uses ?? ITEMS[it.id].uses);
        if (!best || rank < best.rank) best = { it, grid: g, rank };
      }
      if (it.grid) walk(it.grid);
    }
  };
  for (const g of game.profile.carryGrids()) if (g) walk(g);
  return best;
}

// ---- runtime state ----
export const lp = { active: null, t: 0, dur: 0, chance: 0, tick: 0, tool: null, px: 0, pz: 0, hp: 0 };

let ring = null, ringFg = null, ringTxt = null;
function ensureRing() {
  if (ring) return;
  ring = document.createElement('div'); ring.className = 'lp-ring';
  ring.innerHTML = '<svg viewBox="0 0 100 100"><circle class="lp-bg" cx="50" cy="50" r="40"/><circle class="lp-fg" cx="50" cy="50" r="40"/></svg><b></b>';
  document.body.appendChild(ring); ringFg = ring.querySelector('.lp-fg'); ringTxt = ring.querySelector('b');
}
const showRing = (on) => { ensureRing(); ring.classList.toggle('on', on); };

function stop(game, msg, cls = 'warn') {
  if (!lp.active) return;
  lp.active = null; lp.tool = null; showRing(false);
  if (msg) game.hud?.toast(msg, cls);
}
export const pickCancel = (game, msg) => stop(game, msg);

function begin(game, door, grade, tool) {
  const P = game.player;
  lp.active = door; lp.t = 0; lp.tick = 0; lp.tool = tool;
  lp.dur = grade.time * (1 - pickMastery(game.profile)); lp.chance = grade.chance;
  lp.px = P.pos.x; lp.pz = P.pos.z; lp.hp = P.health.total;
  showRing(true);
  game.audio?.sfx('lockpick', { pos: door.center });
  game.onNoise?.(P.pos, TICK_NOISE, P);
}

function finish(game) {
  const door = lp.active, tool = lp.tool, P = game.player, st = game.profile.stats;
  const ok = Math.random() < lp.chance, d = ITEMS[tool.it.id];
  tool.it.uses = (tool.it.uses ?? d.uses) - 1;
  const left = tool.it.uses, broke = left <= 0;
  if (broke) { tool.grid.remove(tool.it); game.inv?.refresh?.(); }
  lp.active = null; lp.tool = null; showRing(false);
  if (ok) {
    st.picks = (st.picks || 0) + 1;
    door.state = 'unlocking'; door.t = 0;
    game.doors.sfx('door_unlock', door);
    if (door.led) door.led.color.set('#ffb020').multiplyScalar(3);
    game.hud.toast(`解錠成功 — ${door.name}（${d.name} ${broke ? '使い切った' : `残り${left}回`}）`, 'good');
  } else {
    st.pickFails = (st.pickFails || 0) + 1;
    game.audio?.sfx('door_locked', { pos: door.center });
    game.onNoise?.(P.pos, FAIL_NOISE, P);
    game.hud.toast(`ピッキング失敗 — ピックが滑った（${d.name} ${broke ? '使い切った' : `残り${left}回`}）`, 'warn');
  }
  game.onInvChange?.();
}

/** Doors.interact hook. Returns { busy, html }: busy → use html as the whole prompt, else append html to the lock prompt. */
export function pickInteract(game, door, hasKey) {
  if (lp.active === door) {
    const k = Math.min(1, lp.t / lp.dur);
    return { busy: true, html: `<span class="dr-busy">ピッキング中…</span><span class="xr-bar"><i style="width:${(k * 100).toFixed(0)}%"></i></span><em>（動く・撃つ・離すと中断）</em>` };
  }
  if (hasKey || door.state !== 'locked') return { busy: false, html: '' };
  const tool = findTool(game);
  if (!tool) return { busy: false, html: '' };
  const I = game.input, key = bindKey('pick');
  const grade = pickGrade(door, tool.it);
  if (door.card) {
    if (I.pressed('pick')) { game.hud.toast('電子錠はピッキングできない', 'warn'); game.doors.sfx('keycard_deny', door); }
    return { busy: false, html: `<br><span class="lp-hint"><kbd>${key}</kbd> 電子錠はピッキングできない</span>` };
  }
  if (!grade) {
    if (I.pressed('pick')) game.hud.toast('この錠は精巧すぎてピッキングできない', 'warn');
    return { busy: false, html: `<br><span class="lp-hint"><kbd>${key}</kbd> この錠はピッキング不可（高級錠）</span>` };
  }
  if (I.pressed('pick') && !game.player.dead) begin(game, door, grade, tool);
  const sec = Math.round(grade.time * (1 - pickMastery(game.profile)));
  return { busy: false, html: `<br><span class="lp-hint"><kbd>${key}</kbd> 長押しでピッキング<em>（${grade.label}錠・約${sec}秒・成功率${Math.round(grade.chance * 100)}%・物音が出る）</em></span>` };
}

/** Per frame (Doors.update). */
export function pickUpdate(game, dt) {
  const door = lp.active;
  if (!door) return;
  const P = game.player, I = game.input;
  if (game.state !== 'raid' || P.dead) return stop(game);
  if (door.state !== 'locked') return stop(game);
  if (game.inv?.isOpen) return stop(game, 'ピッキングを中断した');
  if (!I.down('pick')) return stop(game, 'ピッキングを中断した（キーを離した）');
  if (Math.hypot(P.pos.x - lp.px, P.pos.z - lp.pz) > MOVE_EPS || I.down('moveF') || I.down('moveB') || I.down('moveL') || I.down('moveR') || I.down('jump')) return stop(game, 'ピッキングを中断した（動いた）');
  if (I.down('fire') || P.reload) return stop(game, 'ピッキングを中断した（武器を操作した）');
  const hp = P.health.total;
  if (hp < lp.hp - 2) return stop(game, 'ピッキングを中断した（被弾）');
  lp.hp = hp;
  lp.t += dt; lp.tick -= dt;
  if (lp.tick <= 0) {
    lp.tick = TICK * (0.8 + Math.random() * 0.4);
    game.audio?.sfx('lockpick', { pos: door.center });
    game.onNoise?.(P.pos, TICK_NOISE, P);
  }
  const k = Math.min(1, lp.t / lp.dur);
  ringFg.style.strokeDashoffset = String(251.3 * (1 - k));
  ringTxt.textContent = `${Math.ceil(lp.dur - lp.t)}`;
  if (lp.t >= lp.dur) finish(game);
}
