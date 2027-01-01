// ============================================================
// GREYZONE — scavenger raid mode (略奪者として出撃 / SCAV RUN).
// The player deploys with a random cheap kit instead of their own loadout:
//  - the real equipment / pockets / secure pouch are held aside (in memory
//    AND in localStorage) and put back after the raid, whatever happens;
//  - a full profile JSON backup is written before the run and restored on error;
//  - mid-raid insertion (part of the raid clock already gone) at a drifter haunt;
//  - ordinary drifters ('drifter' bots) are neutral unless the player shoots them
//    or keeps a gun trained on them; guards, bosses, mercenaries stay hostile;
//  - killing a neutral drifter turns all drifters hostile for that raid and
//    lowers the 略奪者評価 (profile.scav.karma) → longer cooldown;
//  - extraction: everything carried goes to the stash (overflow → mailbox);
//    death: only the issued kit is lost. Reduced XP (progress.raidXP.mul).
// State: profile.scav = { readyAt, karma, runs, survived, kills, friendly } (plain JSON).
// Hooks: main.js startRaid / updateRaid / onBotKilled / endRaid, bots.js hostileTo / hurt,
// ui/map-select.js (deploy choice), ui/hideout.js deploy().
// ============================================================
import { spend } from './econ-funds.js';
import { saveKey } from './econ-save.js';
import { Grid, wideGrid, Profile, SLOTS, newItem, serializeItem, deserializeItem, itemValue } from './inventory.js';
import { ITEMS, def } from './items.js';
import { mailPush, MAIL_SRC } from './base.js';
import { raidXP } from './progress.js';
import { ensureIns } from './insurance.js';

const HOLD_KEY = saveKey('greyzone_scav_hold');       // real loadout held aside during a scav run
const BACKUP_KEY = saveKey('greyzone_scav_backup');   // full profile JSON written before a scav run
const BASE_CD = 15 * 60 * 1000;              // cooldown between scav runs (real time)
const FRIEND_CD = 3 * 60 * 1000;             // extra cooldown per neutral drifter killed
const SKIP_PER_MIN = 2500;                   // ₵ per remaining minute to skip the cooldown
const XP_MUL = 0.5;                          // reduced experience on scav runs
const AIM_WARN = 1.2, AIM_LIMIT = 3.5;       // seconds of aiming at a neutral drifter
const ANGER_R = 35;                          // drifters this close join a provoked one

if (MAIL_SRC && !MAIL_SRC.scav) MAIL_SRC.scav = ['略奪品', 'SCAVENGED'];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function wpick(list) {
  let r = Math.random() * list.reduce((s, e) => s + e[1], 0);
  for (const e of list) { r -= e[1]; if (r <= 0) return e[0]; }
  return list[list.length - 1][0];
}
const mmss = (ms) => { const t = Math.ceil(ms / 1000); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const fmt = (n) => Math.round(n).toLocaleString('en-US');
async function toast(msg, kind = 'info') { try { (await import('./ui/inventory-ui.js')).toast(msg, kind); } catch (e) { /* */ } }

// ------------------------------------------------------------ profile state
export function ensureScav(p) {
  let s = p.scav;
  if (!s || typeof s !== 'object') s = p.scav = {};
  s.readyAt = +s.readyAt || 0;
  s.karma = clamp(+s.karma || 0, -10, 10);
  for (const k of ['runs', 'survived', 'kills', 'friendly']) s[k] = s[k] | 0;
  return s;
}
export const scavCooldownLeft = (p) => Math.max(0, ensureScav(p).readyAt - Date.now());
export const scavSkipCost = (p) => Math.min(30000, Math.ceil(scavCooldownLeft(p) / 60000) * SKIP_PER_MIN);
export function karmaRank(k) {
  if (k >= 6) return ['信頼', 'TRUSTED', 'good'];
  if (k >= 2) return ['顔見知り', 'KNOWN', 'good'];
  if (k > -2) return ['流れ者', 'DRIFTER', ''];
  if (k > -6) return ['要注意', 'SUSPECT', 'warn'];
  return ['裏切者', 'TRAITOR', 'bad'];
}
function nextCooldown(s, friendly = 0) {
  return clamp(BASE_CD * (1 - 0.03 * s.karma), 10 * 60000, 25 * 60000) + friendly * FRIEND_CD;
}

// ------------------------------------------------------------ deploy choice (map select → hideout.deploy)
let pending = false;
export function chooseScav() { pending = true; }
export function takeScavChoice() { const v = pending; pending = false; return v; }

/** Block shown in the map-select footer. */
export function scavDeployHTML(game) {
  const p = game?.profile;
  if (!p) return '';
  const s = ensureScav(p), left = scavCooldownLeft(p);
  const [rk, rkEn, rkCls] = karmaRank(s.karma);
  const cost = scavSkipCost(p);
  return `<div class="gz-scav-box${left ? ' cd' : ''}" data-scav-box>
    <div class="gz-scav-info"><b>略奪者として出撃<em>SCAV RUN</em></b>
      <span title="支給品で途中参加 · 自分の装備は持ち込まず失われない · 流民は撃たない限り中立">支給品で参加・装備は失われない</span>
      <span>略奪者評価 <i class="gz-scav-k ${rkCls}">${rk} ${s.karma >= 0 ? '+' : ''}${s.karma.toFixed(1)}</i> <small>${rkEn}</small></span></div>
    ${left
      ? `<div class="gz-scav-cd"><span>待機 COOLDOWN</span><b data-scav-cd>${mmss(left)}</b></div>
         <button class="gz-btn gz-scav-skip" data-a="scavskip" ${p.money < cost ? 'disabled' : ''}>₵${fmt(cost)} で即時出撃</button>`
      : '<button class="gz-btn gz-scav-go" data-a="scav">略奪者として出撃 / SCAV</button>'}
  </div>`;
}

/** Live cooldown timer + click actions inside the map-select dialog. Returns true when handled. */
export function bindScavBox(wrap, game, { signal } = {}) {
  const rerender = () => {
    const box = wrap.querySelector('[data-scav-box]');
    if (!box) return;
    const t = document.createElement('div'); t.innerHTML = scavDeployHTML(game);
    if (t.firstElementChild) box.replaceWith(t.firstElementChild);
  };
  let wasCd = scavCooldownLeft(game.profile) > 0;
  const iv = setInterval(() => {
    if (!wrap.isConnected) { clearInterval(iv); return; }
    const left = scavCooldownLeft(game.profile);
    const el = wrap.querySelector('[data-scav-cd]');
    if (el) el.textContent = mmss(left);
    if (wasCd && !left) { wasCd = false; rerender(); }
  }, 500);
  signal?.addEventListener('abort', () => clearInterval(iv));
  return {
    /** Handle data-a="scav"/"scavskip". Returns 'deploy' when the scav run was chosen. */
    action(a) {
      const p = game.profile;
      if (a === 'scavskip') {
        const cost = scavSkipCost(p);
        if (!scavCooldownLeft(p) || p.money < cost) return null;
        spend(p, cost, 'scav-skip'); ensureScav(p).readyAt = 0; p.save();
        toast(`₵${fmt(cost)} を支払い、略奪者の待機時間を解除した`, 'good');
        wasCd = false; rerender();
        return null;
      }
      if (a === 'scav') {
        if (scavCooldownLeft(p)) { toast('略奪者出撃は待機中', 'warn'); return null; }
        chooseScav();
        return 'deploy';
      }
      return null;
    },
  };
}

// ------------------------------------------------------------ kit
const AMMO_CHEAP = { '9x19': ['a_9fmj', 'a_9fmj', 'a_9fmj'], '12g': ['a_12buck', 'a_12buck', 'a_12buck'], '7.62': ['a_762fmj'], '5.56': [] };
function cheapAmmo(cal) {
  const l = (AMMO_CHEAP[cal] || []).filter((id) => ITEMS[id]);
  if (l.length) return pick(l);
  let best = null;
  for (const [id, d] of Object.entries(ITEMS)) if (d.type === 'ammo' && d.caliber === cal && (!best || d.price < ITEMS[best].price)) best = id;
  return best;
}
const has = (id) => !!ITEMS[id];

/** Random cheap kit. Returns { equip:{slot:item}, pockets: Grid }. */
export function makeScavKit(karma = 0) {
  const good = karma >= 4;
  const weapons = [['w_px9', 9], ['w_s12', 7], ['w_vk5', 3.5], ['w_rx9', 2], ['w_rv11', 1.5], ['w_kr556', good ? 1.2 : 0.2], ['w_g36c', good ? 1 : 0.2]].filter((e) => has(e[0]));
  const equip = {};
  const pockets = new Grid(5, 1);
  const wid = wpick(weapons), wd = ITEMS[wid];
  const ammo = cheapAmmo(wd.caliber);
  const gun = newItem(wid, { loaded: Math.max(1, Math.round(wd.mag * rnd(0.4, 1))), ammoType: ammo });
  equip[wd.slot === 'secondary' ? 'secondary' : 'primary'] = gun;
  // sometimes a sidearm as well
  if (wd.slot !== 'secondary' && Math.random() < (good ? 0.35 : 0.12) && has('w_px9')) equip.secondary = newItem('w_px9', { loaded: Math.round(15 * rnd(0.3, 1)), ammoType: 'a_9fmj' });
  equip.rig = newItem(   // always a rig: in a raid ammo / meds are usable only from the rig (rig-supply.js)
    wpick([['rig_belt', 4], ['rig_harness', 2], ['rig_chest', good ? 1.5 : 0.6]].filter((e) => has(e[0]))));
  if (Math.random() < 0.5) equip.backpack = newItem(wpick([['bp_waist', 3], ['bp_sling', 3], ['bp_roll', good ? 1 : 0.3]].filter((e) => has(e[0]))));
  if (Math.random() < (good ? 0.3 : 0.12) && has('ar_soft')) { const a = newItem('ar_soft'); a.dur = Math.round(ITEMS.ar_soft.maxDur * rnd(0.25, 0.65)); equip.armor = a; }
  if (Math.random() < 0.12 && has('hm_bump')) { const h = newItem('hm_bump'); h.dur = Math.round(ITEMS.hm_bump.maxDur * rnd(0.3, 0.8)); equip.helmet = h; }
  // spare ammo + meds: rig first, then pockets, then bag (kept generic: plain autoAdd)
  const grids = [equip.rig?.grid, pockets, equip.backpack?.grid].filter(Boolean);
  const stow = (it) => { for (const g of grids) if (g.autoAdd(it)) return true; return false; };
  const ad = ITEMS[ammo];
  const spare = wd.caliber === '12g' ? Math.round(rnd(8, 18)) : Math.round(wd.mag * rnd(0.8, 1.8));
  if (ad) stow(newItem(ammo, { count: Math.min(ad.stack || spare, spare) }));
  if (equip.secondary && equip.secondary !== gun) stow(newItem('a_9fmj', { count: Math.round(rnd(10, 25)) }));
  stow(newItem('m_band'));
  if (Math.random() < 0.4 && has('m_pain')) stow(newItem('m_pain', { uses: 1 + Math.floor(Math.random() * 3) }));
  if (Math.random() < (good ? 0.4 : 0.18) && has('m_kit')) stow(newItem('m_kit', { uses: Math.round(rnd(60, 160)) }));
  if (Math.random() < 0.25) for (const id of ['l_bolts', 'l_wire']) if (has(id) && Math.random() < 0.5) stow(newItem(id));
  return { equip, pockets };
}

// ------------------------------------------------------------ start
function holdLoadout(P) {
  const eq = {};
  for (const s of SLOTS) eq[s] = serializeItem(P.equip[s]);
  return { t: Date.now(), equip: eq, pockets: P.pockets.toJSON(), secure: P.secure.toJSON(), policy: ensureIns(P).policy ?? null };
}
function clearKeys() { try { localStorage.removeItem(HOLD_KEY); localStorage.removeItem(BACKUP_KEY); } catch (e) { /* */ } }

/** Put the full pre-run profile back (on error). */
function restoreBackup(game) {
  try {
    const raw = localStorage.getItem(BACKUP_KEY);
    if (raw) { game.profile = Profile.fromJSON(JSON.parse(raw)); game.profile.save(); }
    else if (game.scavHold) putBack(game.profile, game.scavHold);
  } catch (e) { console.error(e); }
  game.scavRun = null; game.scavHold = null;
  raidXP.mul = 1;
  clearKeys();
  document.getElementById('gz-scav-badge')?.remove();
  document.body.classList.remove('gz-scav-on');
}
function putBack(P, hold) {
  for (const s of SLOTS) P.equip[s] = hold.equip[s] || null;
  P.pockets = hold.pockets; P.secure = hold.secure;
  ensureIns(P).policy = hold.policy ?? null;
}

/** Hideout deploy → scav run on `mapId`. Returns true when the raid started. */
export function startScavRun(game, mapId) {
  const P = game.profile;
  const s = ensureScav(P);
  if (scavCooldownLeft(P)) { toast('略奪者出撃は待機中', 'warn'); return false; }
  try {
    if (P.save() === false) throw new Error('save refused');      // real gear persisted first。断られた（別のタブが先に進んだ）時に控えを書くと、次の起動で古い装備に戻る
    localStorage.setItem(BACKUP_KEY, JSON.stringify(P.toJSON()));
    localStorage.setItem(HOLD_KEY, JSON.stringify(holdLoadout(P)));
  } catch (e) { console.error(e); toast('セーブ領域に書き込めないため略奪者出撃を中止した', 'warn'); clearKeys(); return false; }
  try {
    game.scavHold = { equip: { ...P.equip }, pockets: P.pockets, secure: P.secure, policy: ensureIns(P).policy ?? null };
    ensureIns(P).policy = null;                                  // insurance never covers scav gear
    const kit = makeScavKit(s.karma);
    for (const sl of SLOTS) P.equip[sl] = kit.equip[sl] || null;
    P.pockets = kit.pockets;
    // the real secure pouch (金庫) stays usable on scav runs: what you put in it is kept even if the scav dies
    s.runs++;
    s.readyAt = Date.now() + nextCooldown(s);
    game.scavRun = {
      karma0: s.karma, friendly: 0, kills: 0, hostileAll: s.karma <= -6, warned: false,
      aimLimit: s.karma <= -3 ? AIM_LIMIT * 0.55 : AIM_LIMIT, aim: new Map(), badgeT: 0, kitValue: SLOTS.reduce((v, sl) => v + (P.equip[sl] ? itemValue(P.equip[sl]) : 0), 0) + P.pockets.value(),
    };
    raidXP.mul = XP_MUL;
    game.hideout.hide();
    game.startRaid(mapId);
    if (game.state !== 'raid') throw new Error('scav raid did not start');
    return true;
  } catch (e) {
    console.error(e);
    restoreBackup(game);
    toast('略奪者出撃に失敗した — 装備を復元した', 'warn');
    try { game.toMenu(); } catch (e2) { console.error(e2); }
    return false;
  }
}

/** Boot: a scav run interrupted by a reload/crash → give the real loadout back. */
export function scavRecover(P) {
  try {
    const raw = localStorage.getItem(HOLD_KEY);
    if (!raw) return P;
    const h = JSON.parse(raw);
    for (const s of SLOTS) P.equip[s] = deserializeItem(h.equip?.[s]);
    if (h.pockets) P.pockets = Grid.fromJSON(h.pockets);
    if (h.secure) P.secure = wideGrid(Grid.fromJSON(h.secure));
    ensureIns(P).policy = h.policy ?? null;
    P.save();
    clearKeys();
    setTimeout(() => toast('中断された略奪者出撃から、自分の装備を復元した', 'info'), 2200);
  } catch (e) { console.error(e); }
  return P;
}

/** Scav spawn: a drifter haunt away from the regular insertion points and boss camps. */
export function scavSpawn(game) {
  const w = game.world;
  const camps = (w.botSpawns || []).filter((b) => b.kind !== 'drifter');
  const far = (p, list, d) => list.every((q) => Math.hypot(p.x - q.x, p.z - q.z) > d);
  let cand = (w.pois || []).filter((p) => far(p, w.playerSpawns || [], 40) && far(p, camps, 50));
  if (!cand.length) cand = (w.pois || []).filter((p) => far(p, camps, 40));
  const p = pick(cand);
  if (!p) return null;
  return { x: p.x + rnd(-2, 2), z: p.z + rnd(-2, 2), yaw: Math.random() * Math.PI * 2, name: '流民の溜まり場', scav: true };
}

/** Called from startRaid after the normal setup. */
export function scavRaidStart(game, sp) {
  const run = game.scavRun;
  if (!run) return;
  const frac = rnd(0.3, 0.6);                                    // raid already partly elapsed
  run.elapsed = game.timeLeft * frac;
  game.timeLeft -= run.elapsed;
  // a few neutral drifters loitering around the haunt
  if (!run.hostileAll) {
    const n = 2 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = rnd(12, 22);
      game.bots.spawn('drifter', sp.x + Math.sin(a) * r, sp.z + Math.cos(a) * r);
    }
  }
  badge(game, true);
  const m = Math.round(run.elapsed / 60);
  setTimeout(() => {
    if (game.state !== 'raid' || !game.scavRun) return;
    game.hud.toast(`略奪者として途中参加 — 作戦開始から約${m}分経過。${run.hostileAll ? '評価が低すぎる：流民は最初から敵対している' : '流民は撃つか銃を向け続けない限り中立'}`, run.hostileAll ? 'warn' : 'info');
  }, 1800);
}

// ------------------------------------------------------------ faction rule
/** bots.js hostileTo hook: is this bot neutral towards the scav player? */
export function scavNeutral(game, bot) {
  const run = game?.scavRun;
  return !!run && bot.kind === 'drifter' && !run.hostileAll && !bot.scavAngry;
}

/** The player hurt (or menaced) a drifter: it and its mates turn hostile. */
export function scavProvoke(game, bot, why = 'hit') {
  const run = game?.scavRun;
  if (!run || bot.kind !== 'drifter' || bot.scavAngry || !bot.alive) return;
  const wasNeutral = !run.hostileAll;
  const P = game.player;
  for (const b of game.bots.bots) {
    if (!b.alive || b.kind !== 'drifter' || b.scavAngry) continue;
    if (b !== bot && b.pos.distanceTo(bot.pos) > ANGER_R) continue;
    b.scavAngry = true;
    if (wasNeutral) b.scavBetrayed = true;
    if (b !== bot) b.hear(P.pos, Infinity, P);
  }
  if (wasNeutral) {
    game.hud.toast(why === 'aim' ? '銃を向け続けた — 流民が敵対した' : '流民を攻撃した — 付近の流民が敵対した', 'warn');
    badge(game, true);
  }
}

/** main.js onBotKilled hook. */
export function scavKill(game, bot, attacker) {
  const run = game.scavRun;
  if (!run || attacker !== game.player) return;
  const s = ensureScav(game.profile);
  run.kills++;
  if (bot.kind === 'drifter' && bot.scavBetrayed) {
    run.friendly++;
    s.karma = clamp(s.karma - 1, -10, 10);
    if (!run.hostileAll) {
      run.hostileAll = true;
      game.hud.toast('流民を殺害した — この作戦中、全ての流民が敵対する（略奪者評価 低下・待機時間延長）', 'warn');
    }
    badge(game, true);
  } else if (bot.faction === 'pmc') s.karma = clamp(s.karma + 0.25, -10, 10);
  else if (bot.kind !== 'drifter') s.karma = clamp(s.karma + 0.5, -10, 10);   // guards / boss squads
}

/** Per-frame: aiming at neutral drifters, HUD badge. */
export function scavTick(game, dt) {
  const run = game.scavRun;
  if (!run || game.state !== 'raid') return;
  const P = game.player;
  if (!P.dead && !run.hostileAll && P.adsK > 0.6 && P.item && def(P.item)?.type === 'weapon') {
    const f = P.forward, e = P.eye;
    for (const b of game.bots.bots) {
      if (!b.alive || !scavNeutral(game, b)) continue;
      const dx = b.pos.x - e.x, dy = b.pos.y + 1.2 - e.y, dz = b.pos.z - e.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 60 || d < 0.5) continue;
      const along = (dx * f.x + dy * f.y + dz * f.z);
      if (along <= 0) continue;
      const off = Math.sqrt(Math.max(0, d * d - along * along));
      if (off > 0.9 + d * 0.01) continue;
      if (!game.phys.los(e.x, e.y, e.z, b.pos.x, b.pos.y + 1.2, b.pos.z)) continue;
      const t = (run.aim.get(b) || 0) + dt * 2;   // ×2 offsets the per-frame decay below
      run.aim.set(b, t);
      if (b.state === 'patrol' || b.state === 'idle') b.lookAt = { x: P.pos.x, z: P.pos.z };
      if (t > AIM_WARN && !b.scavWarned) {
        b.scavWarned = true;
        b.shout?.();
        game.hud.toast('流民が銃口に気づいた — 銃を下ろせ', 'warn');
      }
      if (t > run.aimLimit) scavProvoke(game, b, 'aim');
    }
  }
  for (const [b, t] of run.aim) { const v = t - dt; if (v <= 0 || !b.alive) run.aim.delete(b); else run.aim.set(b, v); }
  run.badgeT -= dt;
  if (run.badgeT <= 0) { run.badgeT = 0.5; badge(game); }
}

// ------------------------------------------------------------ HUD badge
function badge(game, force = false) {
  let el = document.getElementById('gz-scav-badge');
  const run = game.scavRun;
  if (!run || game.state === 'menu') { el?.remove(); document.body.classList.remove('gz-scav-on'); return; }
  document.body.classList.add('gz-scav-on');   // hides the (absent) secure pouch panel in the raid inventory
  if (!el) { el = document.createElement('div'); el.id = 'gz-scav-badge'; el.className = 'gz-scav-badge'; document.body.appendChild(el); }
  const angry = run.hostileAll ? 'all' : game.bots.bots.some((b) => b.alive && b.kind === 'drifter' && b.scavAngry) ? 'some' : '';
  const key = angry + (game.hud?.visible === false ? 'h' : '');
  if (!force && el.dataset.k === key) return;
  el.dataset.k = key;
  el.innerHTML = `<b>略奪者<em>SCAV</em></b><span class="${angry ? 'bad' : 'ok'}">流民：${angry === 'all' ? '敵対' : angry ? '一部敵対' : '中立'}</span>`;
}

// ------------------------------------------------------------ end
/**
 * Called from endRaid (after tasks/bosses, before the save). Moves the haul into the
 * stash on extraction and puts the real loadout back. Returns info for the result screen.
 */
export function scavSettle(game, status) {
  const run = game.scavRun, hold = game.scavHold, P = game.profile;
  if (!run) return null;
  const s = ensureScav(P);
  const res = { status, moved: [], mailed: 0, friendly: run.friendly, karma0: run.karma0, karma: s.karma, cd: 0, kitValue: run.kitValue };
  try {
    if (status === 'survived') {
      s.survived++;
      s.karma = clamp(s.karma + 0.5, -10, 10);
      const items = [...SLOTS.map((sl) => P.equip[sl]).filter(Boolean), ...P.pockets.items];   // secure pouch contents simply stay in it
      for (const it of items) {
        it.x = 0; it.y = 0; it.rot = false;
        res.moved.push(it);
        if (!P.stash.autoAdd(it)) { mailPush(P, it, 'scav'); res.mailed++; }
      }
    }
    s.kills += run.kills;
    s.friendly += run.friendly;
    s.readyAt = Math.max(s.readyAt, Date.now()) + run.friendly * FRIEND_CD;
    res.karma = s.karma;
    res.cd = scavCooldownLeft(P);
    if (!hold) throw new Error('scav hold missing');
    putBack(P, hold);
    game.scavRun = null; game.scavHold = null;
    raidXP.mul = 1;
    P.save();
    clearKeys();
  } catch (e) {
    console.error(e);
    restoreBackup(game);
    res.error = true;
  }
  document.getElementById('gz-scav-badge')?.remove();
  document.body.classList.remove('gz-scav-on');
  return res;
}

/** Decorate the hideout result screen for a scav run. */
export function scavResultUI(root, res) {
  if (!res || !root) return;
  const card = root.querySelector('.gz-res-card');
  const banner = root.querySelector('.gz-res-banner');
  if (!card || !banner) return;
  card.classList.add('gz-res-scav');
  const [rk, , cls] = karmaRank(res.karma);
  const dk = res.karma - res.karma0;
  const tag = document.createElement('div');
  tag.className = 'gz-scav-res';
  tag.innerHTML = `<b>略奪者として出撃<em>SCAV RUN</em></b>
    <span>略奪者評価 <i class="gz-scav-k ${cls}">${rk} ${res.karma >= 0 ? '+' : ''}${res.karma.toFixed(1)}</i>${dk ? ` <small class="${dk > 0 ? 'up' : 'down'}">(${dk > 0 ? '+' : ''}${dk.toFixed(2).replace(/0$/, '')})</small>` : ''}</span>
    <span>次の略奪者出撃まで <b>${mmss(res.cd)}</b></span>
    <span>経験値 ×${XP_MUL}</span>`;
  banner.prepend(tag);
  const sub = root.querySelector('.gz-res-sub');
  if (sub) {
    if (res.error) sub.textContent = 'エラーが発生したため、出撃前のデータを復元した。';
    else if (res.status === 'survived') sub.innerHTML = `脱出成功。持ち帰った物資 <b>${res.moved.length} 点</b>を倉庫へ搬入した${res.mailed ? `（入りきらない <b>${res.mailed} 点</b>は郵便受けへ）` : ''}。自分の装備はそのまま。`;
    else sub.innerHTML = `支給品は失われた。<b>自分の装備・倉庫は無事</b>。${res.friendly ? `<br>流民 ${res.friendly} 人を殺害 — 待機時間が延長された。` : ''}`;
  }
  const led = root.querySelector('.gz-res-ledger > div span');
  if (led) led.innerHTML = '支給品の価値<em>ISSUED KIT</em>';
}
