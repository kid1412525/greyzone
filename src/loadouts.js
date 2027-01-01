// ============================================================
// GREYZONE — loadout presets (装備セット).
//  * A preset captures the equipped slots (item id + attachments + skin + ammo type / rounds
//    loaded), the RIG and POCKET contents with their cell layout, and the melee selection.
//  * applyLoadout(profile, preset, { dry }) rebuilds that kit: stash items first (exact item,
//    else same id — best mod match wins), the trader for the rest (level locks, not-for-sale
//    and money respected; unaffordable things are skipped and listed). Whatever is replaced
//    goes back to the stash, else the hideout mailbox — nothing is ever lost.
//  * Planning = the same code on a throw-away clone of the profile (dry run), so the cost
//    summary shown before buying is exactly what the real run will do.
// Pure logic — no DOM. Stored in profile.loadouts (inventory.js Profile).
// ============================================================
import { spend, purchase, buyRoom, notePurchase } from './econ-funds.js';
import { takeTop, isMixed } from './mag-mix.js';
import { ITEMS, def } from './items.js';
import { Profile, newItem, newStacks, SLOTS, slotAccepts, ownsMelee, sameMark } from './inventory.js';
import { MOD_SLOTS, modFits, attachMod, wstats } from './mods.js';
import { nestAllowed } from './container-rules.js';
import { boxGridsIn } from './stash-box.js';
import { playerLevel } from './progress.js';
import { mailPush, MAIL_SRC } from './base.js';
import { bestOffer, recordTrade, ensureTraders } from './traders.js';   // trader prices / loyalty locks

export const MAX_LOADOUTS = 8;
MAIL_SRC.fix ??= ['整理', 'REARRANGED'];

/** Best trader offer (traders.js): unit price per round for ammo; locked by level / loyalty. */
const offer = (p, id) => { try { return bestOffer(id, p); } catch (e) { return null; } };
const locked = (p, id) => (ITEMS[id]?.minLv || 0) > playerLevel(p);
const marksOf = (it) => ({ ...(it.fav ? { fav: true } : {}), ...(it.locked ? { locked: true } : {}) });
const qty = (it) => (def(it).stack ? it.count : 1);
const nameOf = (id) => ITEMS[id]?.short || ITEMS[id]?.name || id;

/** Normalised list stored on the profile. */
export function ensureLoadouts(p) {
  if (!Array.isArray(p.loadouts)) p.loadouts = [];
  p.loadouts = p.loadouts.filter((l) => l && typeof l === 'object' && l.equip).slice(0, MAX_LOADOUTS);
  return p.loadouts;
}

// ------------------------------------------------------------ capture
function snapItem(it) {
  if (!it) return null;
  const d = def(it), s = { id: it.id };
  if (d.type === 'weapon') {
    s.ammoType = it.ammoType || null;
    s.loaded = it.loaded || 0;
    if (it.skin) s.skin = it.skin;
    const mods = {};
    for (const k of MOD_SLOTS) if (it.mods?.[k]) mods[k] = it.mods[k].id;
    s.mods = mods;
  }
  return s;
}
const snapGrid = (g) => (g ? g.items.map((it) => ({ id: it.id, n: qty(it), x: it.x, y: it.y, rot: !!it.rot })) : []);

/** Capture the current kit as a preset object (not stored). */
export function captureLoadout(p, name) {
  const equip = {};
  for (const s of SLOTS) equip[s] = snapItem(p.equip[s]);
  return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: String(name || '').slice(0, 16) || 'セット', t: Date.now(), melee: p.melee?.sel || 'w_knife', equip, rig: snapGrid(p.equip.rig?.grid), pockets: snapGrid(p.pockets) };
}

export function saveLoadout(p, name, overwriteId = null) {
  const list = ensureLoadouts(p);
  const lo = captureLoadout(p, name);
  const i = overwriteId ? list.findIndex((l) => l.id === overwriteId) : -1;
  if (i >= 0) { lo.id = list[i].id; lo.name = name || list[i].name; list[i] = lo; return lo; }
  if (list.length >= MAX_LOADOUTS) return null;
  list.push(lo);
  return lo;
}

export function renameLoadout(p, id, name) {
  const l = ensureLoadouts(p).find((x) => x.id === id);
  if (l && name) l.name = String(name).slice(0, 16);
  return l;
}
export function deleteLoadout(p, id) {
  const list = ensureLoadouts(p), i = list.findIndex((x) => x.id === id);
  if (i >= 0) list.splice(i, 1);
  return i >= 0;
}

/** Short summary lines of a preset (for tooltips). */
export function loadoutSummary(lo) {
  const eq = SLOTS.map((s) => lo.equip?.[s]).filter(Boolean).map((e) => nameOf(e.id) + (e.mods && Object.keys(e.mods).length ? `+${Object.keys(e.mods).length}` : ''));
  const sup = new Map();
  for (const e of [...(lo.rig || []), ...(lo.pockets || [])]) sup.set(e.id, (sup.get(e.id) || 0) + e.n);
  return { gear: eq.join(' / '), supplies: [...sup].map(([id, n]) => `${nameOf(id)}×${n}`).join(' ') };
}

/** Does the current kit already match the preset? (ids, mods, ammo, skin, rig/pocket layout, melee) */
export function loadoutMatches(p, lo) {
  const a = captureLoadout(p, ''), strip = (o) => JSON.stringify({ e: o.equip, r: o.rig, k: o.pockets, m: lo.id === 'last' ? null : o.melee });      // the blade is no part of 前回の装備
  return strip(a) === strip(lo);
}

// ------------------------------------------------------------ apply
/**
 * Rebuild the preset on profile `p`.
 * dry: run on a clone and report only. no: Set of buyKey(id, what) — things the player does not want to buy (own ones are still used). Returns
 * { ok, bought:[{id,n,cost,what}], skipped:[{id,n,why}], cost, toMail, missingSlots }
 */
export function applyLoadout(p, lo, { dry = false, no = null } = {}) {
  if (dry) {
    const clone = Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
    if (Array.isArray(p.loadouts)) clone.loadouts = p.loadouts;
    try { return run(clone, lo, true, no); }
    finally { try { ensureTraders(p); } catch (e) { /* re-point traders.js at the real profile */ } }
  }
  const snap = JSON.stringify(p.toJSON());
  try { return run(p, lo, false, no); }
  catch (e) {
    console.error('[loadouts] apply failed, restored', e);
    const r = Profile.fromJSON(JSON.parse(snap));
    for (const k of Object.keys(r)) if (k !== 'loadouts') p[k] = r[k];
    return { ok: false, bought: [], skipped: [], cost: 0, toMail: 0, error: true };
  }
}

/** One line of the shopping list: what it is and what it is for (the same round can be wanted for the magazine and for the rig). */
export const buyKey = (id, what) => `${what}|${id}`;
/** `no` can also hold what is not to be put on at all: a whole gear slot, or one kind of thing carried in the rig / pockets. */
export const slotKey = (slot) => `slot|${slot}`;
export const supplyKey = (id) => `sup|${id}`;

// 商人の取引額は全部買い終えてから積む（途中で信頼度が上がると、下見より多く買えてしまう）。
function run(p, lo, dry = false, no = null) {
  const trades = [];
  const out = runBody(p, lo, dry, no, trades);
  for (const [tid, cost] of trades) recordTrade(p, tid, cost);
  return out;
}

function runBody(p, lo, dry, no, trades) {
  const res = { ok: true, bought: [], skipped: [], declined: [], cost: 0, toMail: 0 };
  const limbo = [];                          // detached items waiting for a home
  const prevSlot = {};                       // uid → slot it was equipped in

  const buy = (id, n, what) => {
    const d = ITEMS[id];
    if (!d) return 0;
    if (no?.has(buyKey(id, what))) { res.declined.push({ id, n, what }); return 0; }
    const o = offer(p, id);
    if (!o || !Number.isFinite(o.unit)) { res.skipped.push({ id, n, why: '非売品' }); return 0; }
    if (o.locked || locked(p, id)) { res.skipped.push({ id, n, why: `${o.label || `Lv.${d.minLv}`}で解放` }); return 0; }
    const u = o.unit, room = buyRoom(p, id), k = Math.min(n, room, Math.floor((p.money || 0) / u));
    if (k < n) res.skipped.push({ id, n: n - k, why: room < n && k === room ? '本日の購入上限' : '資金不足' });
    if (k <= 0) return 0;
    res.cost += k * u;
    if (dry) { spend(p, k * u, 'dry'); notePurchase(p, id, k); }   // 下見は複製したプロフィール: 枠も取引額も動かさない
    else { purchase(p, { id, n: k, cost: k * u }); if (o.tid) trades.push([o.tid, k * u]); }
    const prev = res.bought.find((b) => b.id === id && b.what === what);
    if (prev) { prev.n += k; prev.cost += k * u; } else res.bought.push({ id, n: k, cost: k * u, what });
    return k;
  };

  // 1) strip: every slot, rig contents and pockets → limbo
  for (const s of SLOTS) {
    const it = p.equip[s];
    if (!it) continue;
    p.equip[s] = null;
    prevSlot[it.uid] = s;
    limbo.push(it);
  }
  const rigNow = limbo.find((it) => def(it).type === 'rig');
  if (rigNow) { limbo.push(...rigNow.grid.items); rigNow.grid.items = []; }
  limbo.push(...p.pockets.items); p.pockets.items = [];

  // sources for re-use: limbo first, then the stash (top level)
  const pools = () => [limbo, p.stash.items, ...boxGridsIn(p).map((g) => g.items)];   // + stash boxes (stash-box.js)
  const takeOne = (pred, score) => {
    let best = null, bs = -Infinity, bl = null;
    for (const L of pools()) for (const it of L) {
      if (!pred(it)) continue;
      const sc = score ? score(it, L === limbo) : 0;
      if (sc > bs) { bs = sc; best = it; bl = L; }
    }
    if (!best) return null;
    bl.splice(bl.indexOf(best), 1);
    return best;
  };
  /** Take n units of a stackable / countable id from the pools; returns detached pieces. */
  const takeN = (id, n) => {
    const out = [];
    for (const L of pools()) for (const it of [...L]) {
      if (n <= 0) return out;
      if (it.id !== id) continue;
      if (def(it).stack) {
        const k = Math.min(it.count, n);
        if (k === it.count) { L.splice(L.indexOf(it), 1); out.push(it); } else { it.count -= k; out.push(Object.assign(newItem(id, { count: k }), marksOf(it))); }
        n -= k;
      } else { L.splice(L.indexOf(it), 1); out.push(it); n -= 1; }
    }
    return out;
  };

  // 2) gear slots
  const modScore = (it, want) => {
    let s = 0;
    for (const k of MOD_SLOTS) {
      const have = it.mods?.[k]?.id || null, w = want?.mods?.[k] || null;
      if (have === w) { if (w) s += 10; } else if (have && !w) s -= 2; else s -= 1;
    }
    return s;
  };
  for (const s of SLOTS) {
    const want = lo.equip?.[s];
    if (!want || !ITEMS[want.id] || no?.has(slotKey(s))) continue;   // left off: the slot stays empty
    let it = takeOne((o) => o.id === want.id && slotAccepts(s, o), (o, inLimbo) => {
      let sc = def(o).type === 'weapon' ? modScore(o, want) : 0;
      if (prevSlot[o.uid] === s) sc += 5; else if (inLimbo) sc += 1;
      if (want.skin && o.skin === want.skin) sc += 1;
      if (o.dur !== undefined && def(o).maxDur) sc += o.dur / def(o).maxDur;   // freshest armor
      if (o.grid?.items.length && def(o).type === 'backpack') sc += 0.5;       // keep the bag that holds stuff
      return sc;
    });
    if (!it && buy(want.id, 1, 'gear')) {
      it = newItem(want.id);
      if (def(it).type === 'weapon') it.loaded = 0;
    }
    if (!it) { (res.missingSlots ||= []).push(s); continue; }
    it.rot = false;
    p.equip[s] = it;
    if (def(it).type === 'rig' && it.grid.items.length) { limbo.push(...it.grid.items); it.grid.items = []; }   // a stash rig's old contents
    if (def(it).type === 'weapon') fitWeapon(it, want);
  }

  // 3) weapon attachments, skin and magazine
  function fitWeapon(w, want) {
    for (const k of MOD_SLOTS) {
      const have = w.mods?.[k] || null, wid = want.mods?.[k] || null;
      if ((have?.id || null) === wid) continue;
      if (have) { w.mods[k] = null; have.rot = false; limbo.push(have); }
      if (!wid || !ITEMS[wid] || !modFits(w, wid)) continue;
      let m = takeOne((o) => o.id === wid);
      if (!m && buy(wid, 1, 'mod')) m = newItem(wid);
      if (m) attachMod(w, m);
    }
    if (want.skin && (p.skins || []).includes(want.skin)) w.skin = want.skin;
    else if (!want.skin) delete w.skin;
    const cap = wstats(w).mag || 0;
    if ((w.loaded || 0) > cap) for (const r of takeTop(w, w.loaded - cap)) limbo.push(...newStacks(r.id, r.n));
  }
  for (const s of ['primary', 'secondary']) {
    const w = p.equip[s], want = lo.equip?.[s];
    if (!w || !want || w.id !== want.id || def(w).type !== 'weapon') continue;
    const ammo = want.ammoType && ITEMS[want.ammoType] ? want.ammoType : w.ammoType;
    const cap = wstats(w).mag || 0, target = Math.min(cap, want.loaded ?? cap);
    if ((w.loaded || 0) > 0 && (w.ammoType !== ammo || isMixed(w))) for (const r of takeTop(w, w.loaded)) limbo.push(...newStacks(r.id, r.n));
    if (!ammo) continue;
    w.ammoType = ammo; delete w.under;
    if ((w.loaded || 0) > target) { limbo.push(...newStacks(ammo, w.loaded - target)); w.loaded = target; }
    let need = target - (w.loaded || 0);
    for (const pc of takeN(ammo, need)) { w.loaded = (w.loaded || 0) + pc.count; need -= pc.count; }
    if (need > 0) w.loaded += buy(ammo, need, 'load');
  }

  // 4) melee (an unlock — buy it if it isn't owned yet)
  if (lo.id !== 'last' && lo.melee && ITEMS[lo.melee] && p.melee) {      // 前回の装備: the blade stays as it is chosen
    if (!ownsMelee(p, lo.melee) && buy(lo.melee, 1, 'melee')) p.melee.owned.push(lo.melee);
    if (ownsMelee(p, lo.melee)) p.melee.sel = lo.melee;
  }

  // 5) rig + pocket contents, same cells where possible
  const fill = (grid, entries, kind) => {
    if (!grid) { for (const e of entries || []) res.skipped.push({ id: e.id, n: e.n, why: kind === 'rig' ? 'リグなし' : '空きなし' }); return; }
    for (const e of entries || []) {
      if (!ITEMS[e.id] || no?.has(supplyKey(e.id))) continue;
      const d = ITEMS[e.id];
      let pieces = takeN(e.id, e.n), have = pieces.reduce((a, pc) => a + qty(pc), 0);
      if (have < e.n) {
        const k = buy(e.id, e.n - have, 'supply');
        let left = k;
        while (left > 0) { const c = d.stack ? Math.min(d.stack, left) : 1; pieces.push(newItem(e.id, { count: c })); left -= c; }
      }
      if (d.stack && pieces.length > 1) {   // merge into one stack like the preset had
        const head = pieces[0];
        for (const pc of pieces.slice(1)) { const room = sameMark(head, pc) ? d.stack - head.count : 0, k = Math.min(room, pc.count); head.count += k; pc.count -= k; }
        pieces = pieces.filter((pc) => pc.count > 0);
      }
      pieces.forEach((pc, i) => {
        if (!nestAllowed(kind, pc)) { limbo.push(pc); return; }
        if (i === 0 && grid.place(pc, e.x, e.y, !!e.rot)) return;
        if (!grid.autoAdd(pc)) { limbo.push(pc); res.skipped.push({ id: pc.id, n: qty(pc), why: '空きなし（倉庫へ）' }); }
      });
    }
  };
  if (!no?.has(slotKey('rig'))) fill(p.equip.rig?.grid, lo.rig, 'rig');      // no rig wanted: its contents stay home
  fill(p.pockets, lo.pockets, 'pockets');

  // 6) everything left over goes home: stash, else the hideout mailbox (never lost)
  limbo.sort((a, b) => (def(b).w * def(b).h) - (def(a).w * def(a).h));
  for (const it of limbo) {
    it.rot = false;
    if (p.stash.autoAdd(it)) continue;
    mailPush(p, it, 'fix'); res.toMail++;
  }
  // merge duplicate skipped lines
  const m = new Map();
  for (const s of res.skipped) { const k = s.id + '|' + s.why; const o = m.get(k); if (o) o.n += s.n; else m.set(k, { ...s }); }
  res.skipped = [...m.values()];
  return res;
}
