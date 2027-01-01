// ============================================================
// GREYZONE — 装備の補充と修理（画面なしの計算と実行）。
//  * checks(p): 出撃に足りない物の一覧（出撃準備の画面とホームが同じ物を見る）。
//  * restockPlan / restockApply: 足りない弾（装填とリグ・ポケット）と医療品を、倉庫の分から先に入れ、残りだけ商人から買う。
//  * repairPlan / repairApply: 傷んだ防具をまとめて修理台で直す。
// 値段・解放条件・1日の上限・修理代は traders.js / econ-funds.js / repair.js のものをそのまま使う。
// 下見は複製したプロフィールで本番と同じ処理を通すので、確認画面の額と実行が食い違わない。
// ============================================================
import { spend, purchase, buyRoom, notePurchase, RED_GUNS } from './econ-funds.js';
import { ITEMS, def } from './items.js';
import { Profile, newItem, SLOTS } from './inventory.js';
import { wstats } from './mods.js';
import { addRounds } from './mag-mix.js';
import { nestAllowed } from './container-rules.js';
import { stashGrids } from './stash-box.js';
import { playerLevel } from './progress.js';
import { rarityColor, rarityOf } from './rarity.js';
import { bestOffer, traderLocked, bestUnit, ensureTraders, recordTrade } from './traders.js';
import { capOf, repairQuote, repairItem, benchLv } from './repair.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** 弾は発数、ほかは個数。 */
export const countIn = (grids, id) => grids.reduce((a, g) => a + g.items.reduce((s, i) => s + (i.id === id ? (def(i).stack ? i.count : 1) : 0), 0), 0);

/** What a sortie needs, line by line: { k, name, note, n, unit, st: ok|low|none|opt, id (what ＋ adds), step, tab }. */
export function checks(p) {
  const use = [p.equip.rig?.grid, p.pockets].filter(Boolean), all = p.carryGrids(), L = [];
  const n = (id) => countIn(use, id), idsOf = (f) => Object.entries(ITEMS).filter(([, d]) => !d.retired && f(d)).map(([id]) => id), stock = (id) => countIn(stashGrids(p), id);
  const ammoIds = (cal) => idsOf((a) => a.type === 'ammo' && a.caliber === cal), taken = {};   // taken: 同じ弾を使う前の銃が受け持つ発数（MP5とM17などを二重に数えない）
  if (!p.equip.primary) L.push({ k: 'gun', name: 'メイン武器', note: p.equip.secondary ? '持っていない（サブ武器だけ）' : '銃を1つも持っていない', st: p.equip.secondary ? 'low' : 'none' });
  for (const slot of ['primary', 'secondary']) {
    const w = p.equip[slot], d = w && def(w); if (!d?.caliber) continue;
    const mag = wstats(w).mag || d.mag || 1, want = Math.min(slot === 'primary' ? 180 : 60, Math.ceil(mag * (slot === 'primary' ? 4 : 2) / 10) * 10), ids = ammoIds(d.caliber), pool = ids.reduce((a, id) => a + n(id), 0), have = Math.max(0, pool - (taken[d.caliber] || 0)), id = w.ammoType || ids[0], a = ITEMS[id];
    L.push({ k: 'ammo:' + slot, tab: 'ammo', name: `${d.short || d.name} の弾`, note: `<i class="gz-pk-lv" style="--rar:${rarityColor(id)}">Lv${rarityOf(id) + 1}</i>${esc(a?.short || '')} ・ 目安 ${want}発${d.caliber in taken ? '（メインの分を除く）' : ''}`, n: have, unit: '発', st: !have ? 'none' : have < want ? 'low' : 'ok', id, step: 30, load: (w.loaded || 0) < mag ? `${slot}:${id}` : '' });
    taken[d.caliber] = (taken[d.caliber] || 0) + want;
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

/** 弾の置き場所。弾の口径ごとに1行（同じ弾の銃はまとめる）: loaded 装填済み / ready リグ・ポケット / bag バックパック等 / stash 倉庫。 */
export function ammoPlaces(p) {
  const use = [p.equip.rig?.grid, p.pockets].filter(Boolean), bag = p.carryGrids().filter((g) => g && !use.includes(g) && g !== p.keys), rows = new Map();
  for (const slot of ['primary', 'secondary']) {
    const w = p.equip[slot], d = w && def(w); if (!d?.caliber) continue;
    const r = rows.get(d.caliber) || { caliber: d.caliber, guns: [], loaded: 0, ready: 0, bag: 0, stash: 0 };
    r.guns.push(d.short || d.name); r.loaded += w.loaded || 0; rows.set(d.caliber, r);
  }
  for (const r of rows.values()) for (const [id, a] of Object.entries(ITEMS)) if (a.type === 'ammo' && a.caliber === r.caliber) { r.ready += countIn(use, id); r.bag += countIn(bag, id); r.stash += countIn(stashGrids(p), id); }
  return [...rows.values()];
}

// ------------------------------------------------------------ 補充
const MEDS = ['heal', 'bleed', 'limb', 'pain'];
/** `no` に入れる名前。 */
export const loadKey = (slot) => `load|${slot}`;
export const needKey = (k) => `need|${k}`;

const cloneOf = (p) => Profile.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
/** 途中で失敗したら丸ごと元に戻す。 */
function guard(p, fn) {
  const snap = JSON.stringify(p.toJSON());
  try { return fn(); }
  catch (e) {
    console.error('[restock] failed, restored', e);
    const r = Profile.fromJSON(JSON.parse(snap));
    for (const k of Object.keys(r)) if (k !== 'loadouts') p[k] = r[k];
    return null;
  }
}

/** 弾の種類が決まっていない銃には、倉庫にある弾か、いま買える一番安い弾。 */
function ammoFor(p, w) {
  if (w.ammoType && ITEMS[w.ammoType]) return w.ammoType;
  const ids = Object.keys(ITEMS).filter((id) => ITEMS[id].type === 'ammo' && !ITEMS[id].retired && ITEMS[id].caliber === def(w).caliber);
  return ids.find((id) => countIn(stashGrids(p), id)) || ids.filter((id) => !traderLocked(p, id)).sort((a, b) => bestUnit(a, p) - bestUnit(b, p))[0] || ids[0];
}

/** 倉庫から n まで取り出す。accept(個数, 実物) は受け取れた個数を返す。受け取れなかった分は倉庫に残る。 */
function fromStash(p, id, n, accept) {
  let got = 0;
  for (const g of stashGrids(p)) for (const it of [...g.items]) {
    if (got >= n) return got;
    if (it.id !== id) continue;
    if (def(it).stack) { const k = accept(Math.min(it.count, n - got), null); it.count -= k; got += k; if (it.count <= 0) g.remove(it); }
    else if (accept(1, it)) { g.items.splice(g.items.indexOf(it), 1); got += 1; }
  }
  return got;
}

/** リグ・ポケットへ n まで入れ、入った数を返す。inst があればその実物を入れる。 */
function stow(p, id, n, inst = null) {
  const into = [[p.equip.rig?.grid, 'rig'], [p.pockets, 'pockets']].filter(([g]) => g), d = ITEMS[id];
  if (!d.stack) {
    let k = 0;
    for (let i = 0; i < n; i++) { const it = inst || newItem(id); if (!into.some(([g, kind]) => nestAllowed(kind, it) && g.autoAdd(it))) break; k++; }
    return k;
  }
  let left = n;
  for (const [g] of into) for (const o of g.items) if (o.id === id && left > 0) { const k = Math.min(left, Math.max(0, d.stack - o.count)); o.count += k; left -= k; }
  for (const [g, kind] of into) while (left > 0) {
    const pc = newItem(id, { count: Math.min(d.stack, left) }), s = nestAllowed(kind, pc) && (g.findSpot(pc) || g.repackFor(pc));
    if (!s || !g.place(pc, s.x, s.y, s.rot)) break;
    left -= pc.count;
  }
  return n - left;
}

// 商人の取引額は全部買い終えてから積む。途中で信頼度が上がると、確認画面で「未解放」だった品まで買えてしまう。
function runRestock(p, no, dry) {
  const trades = [];
  const res = restockBody(p, no, dry, trades);
  for (const [tid, cost] of trades) recordTrade(p, tid, cost);
  return res;
}

function restockBody(p, no, dry, trades) {
  const res = { lines: [], declined: [], skipped: [], cost: 0 };
  /** n 個まで買って give(k) で渡す。give が受け取れた分だけ支払う。 */
  const buy = (id, n, give, line) => {
    const o = bestOffer(id, p), unit = o?.unit;
    const no_ = (k, why, yen = 0) => { if (k > 0) res.skipped.push({ id, n: k, why, yen }); };
    if (!o || !Number.isFinite(unit)) return no_(n, '非売品');
    if (o.locked || (ITEMS[id].minLv || 0) > playerLevel(p)) return no_(n, `${o.label || `Lv.${ITEMS[id].minLv}`}で解放`);
    const room = buyRoom(p, id), want = Math.min(n, room);
    no_(n - want, RED_GUNS.includes(id) ? '本日の購入上限（赤い銃）' : '本日の購入上限');
    const afford = Math.min(want, Math.floor((p.money || 0) / unit));
    no_(want - afford, '資金不足', (want - afford) * unit);
    const k = afford > 0 ? give(afford) : 0;
    no_(afford - k, 'リグ・ポケットに空きがない');
    if (!k) return;
    const cost = k * unit;
    if (dry) { spend(p, cost, 'dry'); notePurchase(p, id, k); }
    else { purchase(p, { id, n: k, cost }); if (o.tid) trades.push([o.tid, cost]); }
    line.bought += k; line.cost += cost; res.cost += cost;
  };
  const push = (line) => { if (line.stash + line.bought > 0) res.lines.push(line); };
  const blank = (key, id, name) => ({ key, id, name, stash: 0, bought: 0, cost: 0 });

  // 1) 銃の弾倉
  for (const slot of ['primary', 'secondary']) {
    const w = p.equip[slot]; if (!w || !def(w).caliber) continue;
    const need = (wstats(w).mag || def(w).mag || 0) - (w.loaded || 0);
    if (need <= 0 || (w.loaded > 0 && !w.ammoType)) continue;
    const id = ammoFor(p, w); if (!id) continue;
    const key = loadKey(slot);
    if (no?.has(key)) { res.declined.push(key); continue; }
    const line = blank(key, id, `${def(w).short || def(w).name} に装填`);
    const put = (k) => { addRounds(w, id, k); return k; };
    line.stash = fromStash(p, id, need, put);
    if (line.stash < need) buy(id, need - line.stash, put, line);
    push(line);
  }

  // 2) リグ・ポケットの予備弾と医療品。前の分で足りたものは数え直して省く
  const keys = ['ammo:primary', 'ammo:secondary', ...MEDS];
  for (const k of keys) {
    const c = checks(p).L.find((x) => x.k === k); if (!c || c.st === 'ok') continue;
    const med = MEDS.includes(k);
    let id = c.id, need = med ? 1 : 0;
    if (!med) {
      const w = p.equip[k.split(':')[1]], mag = wstats(w).mag || def(w).mag || 1, want = Math.min(k === 'ammo:primary' ? 180 : 60, Math.ceil(mag * (k === 'ammo:primary' ? 4 : 2) / 10) * 10);
      need = want - c.n; id = ammoFor(p, w);
    }
    if (!id || need <= 0) continue;
    const key = needKey(k);
    if (no?.has(key)) { res.declined.push(key); continue; }
    const line = blank(key, id, c.name);
    line.stash = fromStash(p, id, need, (n, inst) => stow(p, id, n, inst));
    if (line.stash < need) {
      if (stow(cloneOf(p), id, 1)) buy(id, need - line.stash, (n) => stow(p, id, n), line);
      else res.skipped.push({ id, n: need - line.stash, why: 'リグ・ポケットに空きがない', yen: 0 });
    }
    push(line);
  }
  return res;
}

/** 下見。何も変えない。funds: 所持金がこの額だったとして数える（全部そろえる時の全額を出す時に使う）。 */
export function restockPlan(p, { no = null, funds = null } = {}) {
  const c = funds == null ? cloneOf(p) : Profile.fromJSON(JSON.parse(JSON.stringify({ ...p.toJSON(), money: funds })));
  try { return withShortfall(runRestock(c, no, true), c.money); }
  finally { ensureTraders(p); }   // traders.js が見ているプロフィールを本物へ戻す
}
/** 実行。失敗した時は元に戻して null。 */
export function restockApply(p, { no = null } = {}) {
  const r = guard(p, () => runRestock(p, no, false));
  return r && withShortfall(r, p.money);
}
/** 資金不足で残る分を全部買うのに、あといくら要るか。 */
function withShortfall(r, left) {
  const yen = r.skipped.reduce((a, s) => a + (s.why === '資金不足' ? s.yen : 0), 0);
  r.short = yen ? Math.max(1, yen - (left || 0)) : 0;
  return r;
}

// ------------------------------------------------------------ 修理
/** 傷んだ防具。身に付けている物が先（equipped）、持ち物・倉庫の物はその後。 */
export function repairTargets(p) {
  const lv = benchLv(p) || 1, out = [], seen = new Set();
  const add = (it, where, equipped) => {
    if (!it || seen.has(it.uid)) return;
    seen.add(it.uid);
    const q = repairQuote(it, lv);
    if (q && q.to > it.dur) out.push({ it, where, equipped, q });   // 直しても耐久が増えないかすり傷は出さない
    for (const x of it.grid?.items || []) add(x, where, false);
  };
  for (const s of SLOTS) add(p.equip[s], '装備中', true);
  for (const g of [p.pockets, p.secure]) for (const it of g.items) add(it, '持ち物', false);
  for (const g of stashGrids(p)) for (const it of g.items) add(it, '倉庫', false);
  return out;
}

/** pick: 直す uid の Set（無ければ身に付けている物すべて）。所持金の順に割り当てる。 */
export function repairPlan(p, { pick = null } = {}) {
  const lv = benchLv(p);
  let money = p.money || 0, cost = 0, yen = 0;
  const rows = repairTargets(p).map((r) => {
    const on = pick ? pick.has(r.it.uid) : r.equipped;
    let why = '';
    if (!lv) why = '拠点に修理台がない';
    else if (on && money < r.q.cost) { why = '資金不足'; yen += r.q.cost; }
    else if (on) { money -= r.q.cost; cost += r.q.cost; }
    return { ...r, on, why };
  });
  return { rows, cost, after: money, short: yen ? yen - money : 0, bench: lv };
}
export function repairApply(p, { pick = null } = {}) {
  const uids = repairPlan(p, { pick }).rows.filter((r) => r.on && !r.why).map((r) => r.it.uid);
  return guard(p, () => {
    const done = { n: 0, cost: 0 };
    for (const r of repairTargets(p)) if (uids.includes(r.it.uid)) { const q = repairItem(p, r.it); if (!q.error) { done.n++; done.cost += q.cost; } }
    return done;
  });
}

/** ホームに出す「装備不足」。 */
export function shortList(p) {
  const L = checks(p).L.filter((c) => (c.st === 'none' || c.st === 'low') && c.k !== 'armor').map((c) => c.name);
  const worn = repairTargets(p).filter((r) => r.equipped);
  return { names: L, supply: checks(p).L.some((c) => c.st !== 'ok' && (c.k.startsWith('ammo:') || MEDS.includes(c.k))) || !!['primary', 'secondary'].some((s) => { const w = p.equip[s]; return w && def(w).caliber && (w.loaded || 0) < (wstats(w).mag || 0); }), repair: worn.length };
}
/** 前回の出撃で身に付けていた部位が、いま空いている（死んで失った）。 */
export const lostKit = (p) => !!p.lastLoadout && SLOTS.some((s) => p.lastLoadout.equip?.[s] && !p.equip[s]);
