// ============================================================
// GREYZONE — ダイヤモンド「紅涙」。箱の表には入れず、出撃ごとに1回だけ引く。
// 当たりの出撃は、最初に自分で開けた箱（金庫・空中補給・輸送車を含む。死体は除く）に1個。
// 記録は profile.econ.dia。「発見」は中身が画面に見えた時。docs/economy/plan.md 6章。
// ============================================================
import { ITEMS, LOOT_TABLES } from './items.js';
import { newItem } from './inventory.js';

export const DIAMOND_ID = 'l_diamond';
export const DIAMOND_P = 0.0052;   // 全員・全ての難度で同じ

/** 出撃を確定した時に1回だけ引く。結果は profile.econ.open に入り、読み込み直しても引き直さない。 */
export function drawDiamond(profile, rnd = Math.random) {
  const o = profile.econ?.open;
  if (!o || (o.mode !== 'normal' && o.mode !== 'scav') || o.diamond !== undefined) return false;
  ensureDia(profile);
  return (o.diamond = rnd() < DIAMOND_P);
}

export function ensureDia(profile) {
  const e = profile.econ;
  if (!e.dia) {
    const had = (profile.stats?.diamonds || 0) > 0;   // この仕組みより前に持ち帰った人は発見済み（出撃数の統計には入れない）
    e.dia = { first: had ? { found: { pre: true }, got: { pre: true }, out: { pre: true } } : {}, found: 0, got: 0, out: 0, saved: 0 };
  }
  return e.dia;
}

const eligible = (box) => !!box && box.kind === 'container' && !box.pockets && box.type !== 'bosscache' && !box.botOpened && !!LOOT_TABLES[box.table || box.type];

/** 自分で箱を開けた時。当たりの出撃の最初の箱なら、先頭のマスに置く（他の品は下へ。消さない）。 */
export function placeDiamond(profile, box) {
  const o = profile.econ?.open;
  if (!o?.diamond || o.placed || !eligible(box) || !box.grid) return null;
  const g = box.grid, rest = g.items.slice(), gem = newItem(DIAMOND_ID);
  for (const it of rest) g.remove(it);
  g.forceAdd(gem);
  for (const it of rest) g.forceAdd(it);
  o.placed = true; o.uid = gem.uid;
  return gem;
}

const mark = (profile) => {
  const o = profile.econ.open || {};
  return { raids: (profile.stats?.raids || 0) + 1, time: Math.round(profile.stats?.playTime || 0), map: o.map || null, tier: o.tier || 'normal', at: Date.now() };
};

/** 中身が画面に見えた時。出撃の分として1回だけ数える。数えたら true。 */
export function foundDiamond(profile, item) {
  const o = profile.econ?.open;
  if (!o || item?.id !== DIAMOND_ID || o.uid !== item.uid || o.seen) return false;
  const d = ensureDia(profile);
  const m = mark(profile), prev = d.last?.found || (d.found === 0 ? null : d.first.found);
  o.seen = true; d.found++;
  o.gap = prev?.raids ? Math.max(0, m.raids - prev.raids) : null;   // 前の発見から何回目の出撃か
  d.first.found ||= m;
  d.last = { ...d.last, found: m };
  return true;
}

/**
 * 出撃の終わり。carried = 持っている品の uid、secured = 死亡しても残る場所の uid。
 * 取得・生還・死亡保護を記録し、初めて持ち帰った時は { first: true } を返す。
 */
export function endDiamond(profile, status, carried, secured = new Set()) {
  const o = profile.econ?.open;
  if (!o?.uid || !carried.has(o.uid)) return null;
  const d = ensureDia(profile), m = mark(profile);
  d.got++; d.first.got ||= m;
  const note = (how) => { d.log = [...(d.log || []), { ...m, how, gap: o.gap ?? null }].slice(-LOG_MAX); };   // 獲得日時・マップ・難度の控え
  if (status === 'survived') { const first = !d.first.out; d.out++; d.first.out ||= m; note('out'); return { out: true, first }; }
  if (secured.has(o.uid)) { d.saved++; note('saved'); return { saved: true }; }
  return { lost: true };
}

/** 発見の記録だけを保存する。出撃中に全部を保存しない。 */
export const saveFound = (profile) => profile.patchSave?.((o) => {
  if (!o.econ) return;
  o.econ.dia = JSON.parse(JSON.stringify(profile.econ.dia));
  if (o.econ.open) { o.econ.open.seen = true; o.econ.open.gap = profile.econ.open?.gap ?? null; }
});

const LOG_MAX = 30;
/** 記録の欄を表示用にまとめる。古いセーブ（欄が無い）でも動く。 */
export function diamondStats(profile) {
  const d = profile?.econ?.dia || {}, first = d.first || {}, raids = profile?.stats?.raids || 0;
  const found = d.found || 0, out = d.out || 0;
  const last = d.last?.found || (found === 1 ? first.found : null);
  return {
    found, out, saved: d.saved || 0,
    outAll: Math.max(out, profile?.stats?.diamonds || 0),   // この記録より前に持ち帰った分も含める
    before: !!first.found?.pre,
    rate: found ? Math.min(1, out / found) : null,
    firstRaids: first.found?.raids ?? null,
    sinceLast: last?.raids ? Math.max(0, raids - last.raids) : null,
    ever: !!(found || out || first.found || first.out || profile?.stats?.diamonds > 0),
    brought: !!(out || first.out || profile?.stats?.diamonds > 0),
    log: Array.isArray(d.log) ? d.log : [],
  };
}

/** 右上の細い帯を2秒。操作も視界も止めない。 */
export function diamondBanner(doc = globalThis.document) {
  if (!doc?.body) return;
  const el = doc.createElement('div');
  el.textContent = `発見 ── ${ITEMS[DIAMOND_ID].name}`;
  el.style.cssText = 'position:fixed;top:72px;right:0;z-index:9999;padding:9px 28px 9px 22px;pointer-events:none;color:#fff;font:700 16px/1.4 system-ui,sans-serif;letter-spacing:.12em;background:linear-gradient(90deg,rgba(232,50,60,0),rgba(232,50,60,.92) 24%);';
  doc.body.appendChild(el);
  setTimeout(() => el.remove(), 2000);
}
