// ============================================================
// GREYZONE — loadout preset bar (装備セット) in the hideout loadout view.
//  * Chip click = apply the preset in one click (stash first; missing items are bought only
//    after a cost summary + uiConfirm). The chip of the preset you're wearing is lit.
//  * ⚙ / ＋保存 open the manager: save current kit as new, rename, overwrite, delete.
// Logic in src/loadouts.js. Hooked from InventoryUI (loadoutBarHTML / handleLoadoutBarClick).
// ============================================================
import { ITEMS } from '../items.js';
import { SLOT_LABEL, Profile } from '../inventory.js';
import { MAX_LOADOUTS, ensureLoadouts, saveLoadout, renameLoadout, deleteLoadout, applyLoadout, buyKey, slotKey, supplyKey, loadoutMatches, loadoutSummary } from '../loadouts.js';
import { KITS } from '../kits.js';
import { budgetPlans, budgetLoadout } from '../budget-kit.js';
import { ensureTraders } from '../traders.js';
import { playerLevel } from '../progress.js';
import { toast, uiConfirm, fmt, esc } from './inventory-ui.js';
import { lock, unlock, commit, moneyRows, mailNote, supplyDialog, repairDialog } from './restock-ui.js';
import { bestUnit } from '../traders.js';

const nm = (id) => ITEMS[id]?.short || ITEMS[id]?.name || id;
const WHAT = { gear: '装備', mod: 'パーツ', load: '装填弾', supply: 'リグ・ポケット', melee: '近接' };

export function loadoutBarHTML(ui, { tools = true } = {}) {
  if (ui.mode !== 'stash' || ui.view !== 'loadout' || !ui.profile) return '';
  const p = ui.profile, list = ensureLoadouts(p);
  const chips = list.map((lo, i) => {
    const on = loadoutMatches(p, lo), sm = loadoutSummary(lo);
    return `<button class="gz-lo-chip${on ? ' gz-on' : ''}" data-lo-apply="${esc(lo.id)}" title="${esc(`${lo.name}\n${sm.gear}${sm.supplies ? `\n${sm.supplies}` : ''}\nクリックで装備（不足分は確認後に購入）`)}"><i>${i + 1}</i><span>${esc(lo.name)}</span></button>`;
  }).join('');
  return `<div class="gz-lo">
    ${tools ? '<div class="rs-bar"><button data-rs="supply" title="足りない弾と医療品を、内訳を確認してから入れる">弾・薬をまとめて補充</button><button data-rs="repair" title="傷んだ防具を、内訳を確認してから直す">まとめて修理</button></div>' : ''}
    ${lastRowHTML(p)}
    <div class="gz-lo-h"><b>装備セット</b><em>LOADOUTS ${list.length}/${MAX_LOADOUTS}</em>
      <button class="gz-lo-btn" data-lo-new ${list.length >= MAX_LOADOUTS ? 'disabled title="上限 — 管理から上書きできる"' : 'title="現在の装備をセットとして保存"'}>＋保存</button>
      <button class="gz-lo-btn" data-lo-manage title="名前変更・上書き・削除">管理</button></div>
    <div class="gz-lo-chips">${chips || '<span class="gz-lo-none">今の装備を保存してワンクリックで再現</span>'}</div>
    <div class="gz-lo-h gz-kit-h"><b>予算で装備</b><em>BUDGET</em>
      <button class="gz-lo-btn${ui._budOpen ? ' gz-on' : ''}" data-bud-toggle title="予算に収まる装備一式を選んで購入・装備">${ui._budOpen ? '閉じる' : '開く'}</button></div>
    ${ui._budOpen ? budgetListHTML(ui) : ''}
    <div class="gz-lo-h gz-kit-h"><b>装備チケット</b><em>READY-MADE KITS ${KITS.length}</em>
      <button class="gz-lo-btn${ui._kitOpen ? ' gz-on' : ''}" data-kit-toggle title="既製の装備一式をワンクリックで購入・装備">${ui._kitOpen ? '閉じる' : '開く'}</button></div>
    ${ui._kitOpen ? kitListHTML(ui) : ''}
  </div>`;
}

function lastRowHTML(p) {
  const lo = p.lastLoadout;
  if (!lo || !lo.equip) return '';
  const sm = loadoutSummary(lo), on = loadoutMatches(p, lo);
  let right = '装備中', warn = '';
  if (!on) {
    const plan = applyLoadout(p, lo, { dry: true });
    right = `₵ ${fmt(plan.cost)}`;
    if (plan.skipped.length) warn = `未入手 ${plan.skipped.length}件`;
  }
  return `<button class="gz-kit-row gz-last-row${on ? ' gz-on' : ''}" data-lo-apply="last" title="${esc(`前回の出撃時の装備\n${sm.gear}\n${sm.supplies}\n倉庫にある物は無料。不足分のみ購入`)}">
    <span class="gz-kit-m"><b>前回の装備</b><small>${esc(sm.gear || '—')}</small><small>${esc(sm.supplies)}</small></span>
    <span class="gz-kit-r"><i>LAST RAID</i><b>${esc(right)}</b>${warn ? `<small>${esc(warn)}</small>` : ''}</span></button>`;
}

function kitListHTML(ui) {
  const p = ui.profile, lv = playerLevel(p);
  const rows = KITS.map((k) => {
    const sm = loadoutSummary(k), lock = lv < k.minLv, on = loadoutMatches(p, k);
    let price = '', warn = '';
    if (!lock && !on) {
      const plan = applyLoadout(p, k, { dry: true });
      price = `₵ ${fmt(plan.cost)}`;
      if (plan.skipped.length) warn = `未入手 ${plan.skipped.length}件`;
    }
    const right = lock ? `Lv.${k.minLv} で解放` : on ? '装備中' : price;
    return `<button class="gz-kit-row${lock ? ' gz-locked' : ''}${on ? ' gz-on' : ''}" ${lock ? 'disabled' : `data-kit-apply="${esc(k.id)}"`} title="${esc(`${k.name}\n${sm.gear}\n${sm.supplies}\n${k.blurb}\n倉庫にある物は無料。不足分のみ購入`)}">
      <span class="gz-kit-m"><b>${esc(k.name)}</b><small>${esc(k.blurb)}</small><small>${esc(sm.gear)}</small></span>
      <span class="gz-kit-r"><i>Lv.${k.minLv}</i><b>${esc(right)}</b>${warn ? `<small>${esc(warn)}</small>` : ''}</span></button>`;
  }).join('');
  return `<div class="gz-kit-list">${rows}<div class="gz-kit-note">倉庫にある物は無料。不足分のみ購入（取引所のレベル・信頼度の制限あり）</div></div>`;
}

function budgetListHTML(ui) {
  const p = ui.profile;
  const rows = budgetPlans(p).map(({ budget, lo, price }) => {
    const head = `予算 ₵ ${fmt(budget)}`;
    if (!lo) return `<button class="gz-kit-row gz-locked" disabled><span class="gz-kit-m"><b>${head}</b><small>いまのレベル・取引先で揃う構成がない</small></span></button>`;
    const sm = loadoutSummary(lo), on = loadoutMatches(p, lo), plan = on ? null : applyLoadout(p, lo, { dry: true });
    const short = plan?.skipped.some((s) => s.why === '資金不足');
    return `<button class="gz-kit-row${on ? ' gz-on' : ''}${short ? ' gz-locked' : ''}" ${short ? 'disabled' : `data-bud-apply="${esc(lo.id)}"`} title="${esc(`${lo.set}\n${sm.gear}\n${sm.supplies}`)}">
      <span class="gz-kit-m"><b>${head}</b><small>${esc(lo.set)}（一式 ₵ ${fmt(price)}）</small><small>${esc(sm.gear)}</small></span>
      <span class="gz-kit-r"><i>支払い</i><b>${on ? '装備中' : short ? '資金不足' : `₵ ${fmt(plan.cost)}`}</b></span></button>`;
  }).join('');
  return `<div class="gz-kit-list">${rows}<div class="gz-kit-note">倉庫にある物は無料。支払いは確認の画面で確かめてから</div></div>`;
}

/** Root click delegation. Returns true when handled. */
export function handleLoadoutBarClick(e, ui) {
  const t = e.target.closest('[data-rs], [data-lo-apply], [data-lo-new], [data-lo-manage], [data-kit-apply], [data-kit-toggle], [data-bud-apply], [data-bud-toggle]');
  if (!t || t.disabled || !ui.root.contains(t)) return false;
  if (t.dataset.rs) handleRestock(ui, t.dataset.rs);
  else if (t.dataset.kitApply) applyPreset(ui, t.dataset.kitApply);
  else if (t.dataset.budApply) applyPreset(ui, t.dataset.budApply);
  else if (t.hasAttribute('data-bud-toggle')) { ui._budOpen = !ui._budOpen; ui.changed(); }
  else if (t.hasAttribute('data-kit-toggle')) { ui._kitOpen = !ui._kitOpen; ui.changed(); }
  else if (t.dataset.loApply) applyPreset(ui, t.dataset.loApply);
  else if (t.hasAttribute('data-lo-new')) openManager(ui, true);
  else openManager(ui, false);
  return true;
}

/** data-rs のボタン（補充・修理・前回の装備）。 */
export function handleRestock(host, kind) {
  if (kind === 'supply') return supplyDialog(host);
  if (kind === 'repair') return repairDialog(host);
  return applyPreset(host, 'last');
}

/** Plan → (confirm if anything must be bought / can't be had) → apply. */
export async function applyPreset(ui, id) {
  const p = ui.profile, lo = (id === 'last' ? p.lastLoadout : ensureLoadouts(p).find((l) => l.id === id)) || KITS.find((k) => k.id === id) || budgetLoadout(p, id);
  if (!lo) return false;
  if (loadoutMatches(p, lo)) { toast(`「${lo.name}」を装備済み`, 'info'); return true; }
  if (!lock()) return false;      // one purchase dialog at a time, wherever it was opened from
  try { return await askAndApply(ui, p, lo); } finally { unlock(); }
}

async function askAndApply(ui, p, lo) {
  const plan = applyLoadout(p, lo, { dry: true }), no = new Set();      // no: what the player ticks off
  {      // always asked: each piece can be left off
    const isKit = KITS.includes(lo), isBud = lo.id.startsWith('budget_');
    const ask = uiConfirm(`「${lo.name}」を装備しますか？`, {
      title: isKit ? '装備チケットの使用' : isBud ? '予算で装備' : '装備セットの適用', titleEn: isKit ? 'READY-MADE KIT' : isBud ? 'BUDGET KIT' : 'APPLY LOADOUT',
      ok: plan.cost ? `購入して装備 ₵ ${fmt(plan.cost)}` : '装備する',
      sub: ' ',
    });
    // rich summary inside the shared confirm dialog
    const box = [...document.querySelectorAll('.gz-modal-wrap .gz-modal')].pop();
    box?.classList.add('gz-lo-confirm');
    const sub = box?.querySelector('.gz-modal-sub');
    let shown = plan.cost;
    if (sub) { sub.innerHTML = summaryHTML(plan, p, lo); pickBuys(box, sub, plan, no, p, lo, (q) => { shown = q.cost; }); }
    const ok = await ask;
    if (!ok) return false;
    const last = applyLoadout(p, lo, { dry: true, no });
    if (last.cost > shown) { toast('内容が変わったので中止した。もう一度確認してほしい', 'warn'); return false; }
    if (full(last)) { toast('倉庫が満杯なので購入しなかった', 'warn'); return false; }
  }
  const before = JSON.stringify(p.toJSON());
  const r = applyLoadout(p, lo, { no });
  if (!r.error && p.save && !p.save()) {      // 保存できなければ、買わなかったことにする（読み直した時とずれると増減になる）
    restore(p, before); ui.changed();
    toast('保存できなかったので、購入と装備を取り消した', 'bad'); return false;
  }
  if (r.error) { toast('装備セットの適用に失敗 — 元の状態に戻した', 'bad'); ui.changed(); return false; }
  ui.sfx(r.cost ? 'buy' : 'zip');
  toast(`「${lo.name}」を装備${r.cost ? `  購入 −₵ ${fmt(r.cost)}` : ''}`, 'good');
  if (r.skipped.length) toast(`揃わなかった物 ${r.skipped.length}件：${r.skipped.slice(0, 3).map((s) => nm(s.id)).join('・')}${r.skipped.length > 3 ? ' …' : ''}`, 'warn');
  if (r.declined?.length) toast(`買わなかった物 ${r.declined.length}件`, 'info');
  if (r.toMail) toast(`倉庫が満杯 — ${r.toMail}点を拠点の受取箱へ送った`, 'warn');
  commit(ui);
  return true;
}

function restore(p, snap) {
  const old = Profile.fromJSON(JSON.parse(snap));
  for (const k of Object.keys(old)) if (k !== 'loadouts') p[k] = old[k];
  ensureTraders(p);
}

/** 倉庫に入り切らない時は、お金を払わない（持っていた物を受取箱へ逃がすだけなら、これまで通り）。 */
const full = (q) => q.cost > 0 && q.toMail > 0;
/** 資金不足で残る分を全部買うのに足りない額。 */
const shortYen = (p, q) => { const yen = q.skipped.filter((s) => s.why === '資金不足').reduce((a, s) => a + bestUnit(s.id, p) * s.n, 0); return yen ? Math.max(1, yen - (p.money - q.cost)) : 0; };
const warnHTML = (p, q) => `${shortYen(p, q) ? `<div class="gz-lo-sum-note gz-lo-warn">全部そろえるには ₵ ${fmt(shortYen(p, q))} 足りない</div>` : ''}${full(q) ? '<div class="gz-lo-sum-note gz-lo-warn">倉庫が満杯なので購入できない。倉庫を空けるか、購入のチェックをすべて外す。</div>' : ''}`;

/** Everything the preset would put on, one tick each. */
function wearHTML(lo) {
  const row = (key, name, note) => `<li class="gz-lo-pick"><label><input type="checkbox" checked data-wear="${esc(key)}"><span>${esc(name)}<small>${esc(note)}</small></span></label></li>`;
  const gear = Object.entries(lo.equip || {}).filter(([, e]) => e && ITEMS[e.id]).map(([s, e]) => row(slotKey(s), nm(e.id), SLOT_LABEL[s] || ''));
  const n = new Map();
  for (const e of [...(lo.rig || []), ...(lo.pockets || [])]) if (ITEMS[e.id]) n.set(e.id, (n.get(e.id) || 0) + (e.n || 1));
  const sup = [...n].map(([id, c]) => row(supplyKey(id), `${nm(id)}${c > 1 ? ` ×${c}` : ''}`, 'リグ・ポケット'));
  return gear.length || sup.length ? `<div class="gz-lo-sum-h">装備する物<em>EQUIP</em></div><ul class="gz-lo-sum gz-lo-wear">${gear.join('')}${sup.join('')}</ul>` : '';
}

function summaryHTML(plan, p, lo) {
  const buy = plan.bought.map((b) => `<li class="gz-lo-pick"><label><input type="checkbox" checked data-buy="${esc(buyKey(b.id, b.what))}"><span>${esc(nm(b.id))}${b.n > 1 ? ` ×${b.n}` : ''}<small>${WHAT[b.what] || ''}</small></span><b>₵ ${fmt(b.cost)}</b></label></li>`).join('');
  const skip = plan.skipped.map((s) => `<li class="gz-lo-skip"><span>${esc(nm(s.id))}${s.n > 1 ? ` ×${s.n}` : ''}</span><b>${esc(s.why)}</b></li>`).join('');
  return `${wearHTML(lo)}${buy ? `<div class="gz-lo-sum-h">倉庫にない物を購入<em>BUY</em><span class="gz-lo-all"><button type="button" class="gz-lo-btn" data-buy-all="1">すべて買う</button><button type="button" class="gz-lo-btn" data-buy-all="0">すべて外す</button></span></div><ul class="gz-lo-sum">${buy}</ul><ul class="gz-lo-sum rs-totals">${moneyRows(p.money, plan.cost)}</ul>` : skip ? `<ul class="gz-lo-sum">${moneyRows(p.money, plan.cost)}</ul>` : ''}
    <div data-buy-short></div><div data-buy-warn>${warnHTML(p, plan)}</div>${lo.id === 'last' ? mailNote(p) : ''}${skip ? `<div class="gz-lo-sum-h gz-lo-bad">揃えられない物（スキップ）<em>SKIPPED</em></div><ul class="gz-lo-sum">${skip}</ul>` : ''}
    <div class="gz-lo-sum-note">${buy ? 'チェックを外した物は買わず、その分は空けたまま装備する。' : ''}倉庫にある物を優先して使用。チェックを外した部位は空にする。外した装備は倉庫へ戻る。</div>`;
}

/** Ticks in the shopping list: what is ticked off is not bought; sum, button and the warning follow. */
function pickBuys(box, sub, plan, no, p, lo, seen) {
  const boxes = [...sub.querySelectorAll('[data-buy]')], wear = [...sub.querySelectorAll('[data-wear]')], okB = box.querySelector('[data-a="ok"]');
  if (okB) okB.disabled = full(plan);
  const redo = () => {
    no.clear(); for (const c of boxes) if (!c.checked) no.add(c.dataset.buy);
    for (const c of wear) if (!c.checked) no.add(c.dataset.wear);
    for (const c of [...boxes, ...wear]) c.closest('li').classList.toggle('gz-off', !c.checked);
    const q = applyLoadout(p, lo, { dry: true, no }), short = q.skipped.filter((s) => s.why === '資金不足');      // what is ticked off can pay for something else, a rig left out leaves its load at home
    seen(q);
    const sum = sub.querySelector('[data-rs-sum]'); if (sum) sum.textContent = `₵ ${fmt(q.cost)}`;
    const after = sub.querySelector('[data-rs-after]'); if (after) after.textContent = `₵ ${fmt(p.money - q.cost)}`;
    sub.querySelector('[data-buy-warn]').innerHTML = warnHTML(p, q);
    if (okB) okB.disabled = full(q);
    const live = new Set([...q.bought, ...q.declined].map((b) => buyKey(b.id, b.what)));      // nothing to buy for what is left off
    for (const c of boxes) c.closest('li').hidden = !live.has(c.dataset.buy);
    const arm = ['primary', 'secondary'].filter((s) => lo.equip?.[s] && no.has(buyKey(lo.equip[s].id, 'gear')) && (q.missingSlots || []).includes(s));
    const had = plan.skipped.some((s) => s.why === '資金不足');
    sub.querySelector('[data-buy-short]').innerHTML = `${arm.length ? `<div class="gz-lo-sum-note gz-lo-warn">${arm.map((s) => SLOT_LABEL[s]).join('・')}は空のままになる</div>` : ''}${had && !short.length ? '<div class="gz-lo-sum-note">外した分で、資金不足だった物も買える</div>' : ''}`;
    if (okB) okB.textContent = q.cost ? `購入して装備 ₵ ${fmt(q.cost)}` : '装備する';
  };
  sub.addEventListener('change', (e) => { if (e.target.matches('[data-buy], [data-wear]')) redo(); });
  sub.addEventListener('click', (e) => { const b = e.target.closest('[data-buy-all]'); if (!b) return; for (const c of boxes) c.checked = b.dataset.buyAll === '1'; redo(); });
}

// ------------------------------------------------------------ manager modal
function openManager(ui, focusNew) {
  document.querySelector('.gz-lo-mgr-wrap')?.remove();
  const p = ui.profile;
  const wrap = document.createElement('div');
  wrap.className = 'gz-modal-wrap gz-lo-mgr-wrap';
  const render = () => {
    const list = ensureLoadouts(p), full = list.length >= MAX_LOADOUTS;
    const rows = list.map((lo, i) => {
      const sm = loadoutSummary(lo);
      return `<div class="gz-lo-row" data-id="${esc(lo.id)}">
        <i>${i + 1}</i>
        <div class="gz-lo-row-m"><input type="text" maxlength="16" value="${esc(lo.name)}" data-lo-rename><small>${esc(sm.gear || '—')}</small><small>${esc(sm.supplies || '')}${lo.melee ? ` ・ ${esc(SLOT_LABEL.melee)}: ${esc(nm(lo.melee))}` : ''}</small></div>
        <button class="gz-btn" data-lo-ow>上書き</button><button class="gz-btn gz-btn-danger" data-lo-del>削除</button></div>`;
    }).join('');
    wrap.innerHTML = `<div class="gz-modal gz-lo-mgr">
      <div class="gz-modal-title">装備セット<em>LOADOUT PRESETS</em><button class="gz-lo-x" data-lo-close>✕</button></div>
      <div class="gz-lo-new"><input type="text" maxlength="16" data-lo-name placeholder="セット名（例：近距離・狙撃）" value="セット${list.length + 1}" ${full ? 'disabled' : ''}>
        <button class="gz-btn gz-btn-primary" data-lo-save ${full ? 'disabled' : ''}>${full ? `上限 ${MAX_LOADOUTS}` : '現在の装備を保存'}</button></div>
      <div class="gz-lo-list">${rows || '<div class="gz-lo-none">保存されたセットはない</div>'}</div>
      <div class="gz-modal-sub">保存内容：各スロットの装備・パーツ・スキン・弾種と装填数、リグ／ポケットの中身と配置、近接武器。</div>
    </div>`;
  };
  const close = () => { wrap.remove(); window.removeEventListener('keydown', onKey, true); ui.changed(); };
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.gz-modal-wrap:not(.gz-lo-mgr-wrap)')) { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-lo-name]')) wrap.querySelector('[data-lo-save]')?.click();
    if (e.key === 'Enter' && e.target.matches('[data-lo-rename]')) e.target.blur();
    e.stopPropagation();   // typing must not reach game / inventory hotkeys
  });
  wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
  wrap.addEventListener('change', (e) => {
    const inp = e.target.closest('[data-lo-rename]');
    if (!inp) return;
    const id = inp.closest('[data-id]').dataset.id, v = inp.value.trim();
    if (v) { renameLoadout(p, id, v); ui.opts.onChange?.(); toast('名前を変更', 'info'); } else render();
  });
  wrap.addEventListener('click', async (e) => {
    if (e.target === wrap || e.target.closest('[data-lo-close]')) { close(); return; }
    if (e.target.closest('[data-lo-save]')) {
      const name = wrap.querySelector('[data-lo-name]')?.value.trim() || `セット${ensureLoadouts(p).length + 1}`;
      if (saveLoadout(p, name)) { ui.sfx('itemDrop'); toast(`「${name}」を保存`, 'good'); ui.opts.onChange?.(); render(); }
      return;
    }
    const row = e.target.closest('[data-id]');
    if (!row) return;
    const lo = ensureLoadouts(p).find((l) => l.id === row.dataset.id);
    if (!lo) return;
    if (e.target.closest('[data-lo-ow]')) {
      if (!(await uiConfirm(`「${lo.name}」を現在の装備で上書きしますか？`, { title: '上書き保存', titleEn: 'OVERWRITE' }))) return;
      saveLoadout(p, lo.name, lo.id); ui.sfx('itemDrop'); toast(`「${lo.name}」を上書き`, 'good'); ui.opts.onChange?.(); render();
    } else if (e.target.closest('[data-lo-del]')) {
      if (!(await uiConfirm(`「${lo.name}」を削除しますか？`, { title: '装備セットの削除', titleEn: 'DELETE', danger: true, ok: '削除' }))) return;
      deleteLoadout(p, lo.id); toast(`「${lo.name}」を削除`, 'info'); ui.opts.onChange?.(); render();
    }
  });
  render();
  window.addEventListener('keydown', onKey, true);
  document.body.appendChild(wrap);
  if (focusNew) { const i = wrap.querySelector('[data-lo-name]'); i?.focus(); i?.select(); }
}
