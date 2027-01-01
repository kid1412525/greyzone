// ============================================================
// GREYZONE — 補充・修理の確認画面。内訳と総額、買った後の所持金、揃わない物と理由を出してから実行する。
// host: { profile, sfx(name), changed() }（InventoryUI そのもの、またはホーム・リザルトの代役）
// 二重払いを防ぐ決まり: 画面は同時に1つだけ・実行は確認の後にもう一度計算してから・支払いと受け取りは同じ1回の保存。
// ============================================================
import './restock.css';
import { ITEMS, def } from '../items.js';
import { SLOT_LABEL } from '../inventory.js';
import { ensureBase } from '../base.js';
import { restockPlan, restockApply, repairPlan, repairApply, shortList, lostKit } from '../restock.js';
import { toast, uiConfirm, fmt, esc } from './inventory-ui.js';

const nm = (id) => ITEMS[id]?.short || ITEMS[id]?.name || id;
let busy = false;
/** 購入・修理の確認は同時に1つ。取れなければ false。 */
export const lock = () => (busy ? false : (busy = true));
export const unlock = () => { busy = false; };

/** 支払いの後はすぐ保存する（画面の描き直しより先。途中で閉じても、払った分と受け取った分は一緒に残る）。 */
export function commit(host) { host.profile.save?.(); host.changed(); }

export const moneyRows = (money, cost) => `<li class="gz-lo-tot"><span>合計</span><b data-rs-sum>₵ ${fmt(cost)}</b></li><li class="rs-money"><span>所持金</span><b>₵ ${fmt(money)}</b></li><li class="rs-money"><span>購入後の所持金</span><b data-rs-after>₵ ${fmt(money - cost)}</b></li>`;
const skipList = (rows, short) => (rows.length ? `<div class="gz-lo-sum-h gz-lo-bad">買えない物と理由<em>UNAVAILABLE</em></div><ul class="gz-lo-sum">${rows.join('')}${short ? `<li class="gz-lo-skip"><span>全部そろえるための不足額</span><b>₵ ${fmt(short)}</b></li>` : ''}</ul>` : '');

/** 確認の窓を開き、中身を差し込む。 */
function open(message, opts, html) {
  const ask = uiConfirm(message, { ...opts, sub: ' ' });
  const box = [...document.querySelectorAll('.gz-modal-wrap .gz-modal')].pop();
  box.classList.add('gz-lo-confirm', 'rs-confirm');
  const sub = box.querySelector('.gz-modal-sub'); sub.innerHTML = html;
  return { ask, box, sub, ok: box.querySelector('[data-a="ok"]') };
}

// ------------------------------------------------------------ 弾・医療品の補充
function supplyHTML(p, plan, no) {
  const rows = plan.lines.map((l) => `<li class="gz-lo-pick${no.has(l.key) ? ' gz-off' : ''}"><label><input type="checkbox" checked data-rs-key="${esc(l.key)}"><span>${esc(nm(l.id))} ×${l.stash + l.bought}<small>${esc(l.name)}${l.stash ? `・倉庫から ${l.stash}` : ''}${l.bought ? `・購入 ${l.bought}` : ''}</small></span><b>${l.cost ? `₵ ${fmt(l.cost)}` : '無料'}</b></label></li>`).join('');
  return `<div data-rs-buy>${rows ? `<div class="gz-lo-sum-h">補充する物<em>RESTOCK</em></div><ul class="gz-lo-sum" data-rs-lines>${rows}</ul>` : '<div class="gz-lo-sum-note">いま補充できる物はない。</div>'}</div>
    <ul class="gz-lo-sum rs-totals">${moneyRows(p.money, plan.cost)}</ul>
    <div data-rs-skip>${skipList(plan.skipped.map(skipRow), plan.short)}</div>
    <div class="gz-lo-sum-note">倉庫にある物を先に使う。弾は銃の弾倉と、リグ・ポケットへ入れる。チェックを外した物は入れない。</div>`;
}
const skipRow = (s) => `<li class="gz-lo-skip"><span>${esc(nm(s.id))} ×${s.n}</span><b>${esc(s.why)}${s.yen ? `（₵ ${fmt(s.yen)} 分）` : ''}</b></li>`;

export async function supplyDialog(host) {
  const p = host.profile;
  let plan = restockPlan(p);
  if (!plan.lines.length && !plan.skipped.length) { toast('弾と医療品は足りている', 'info'); return false; }
  if (!lock()) return false;
  try {
    const no = new Set();
    const w = open('弾と医療品を補充しますか？', { title: '不足品の補充', titleEn: 'RESTOCK', ok: '補充する' }, supplyHTML(p, plan, no));
    const off = new Map();   // 外した行は一覧に残して、戻せるようにする
    const label = () => { w.ok.textContent = plan.cost ? `購入して補充 ₵ ${fmt(plan.cost)}` : '補充する'; w.ok.disabled = !plan.lines.length; };
    label();
    w.sub.addEventListener('change', (e) => {
      const c = e.target.closest('[data-rs-key]'); if (!c) return;
      if (c.checked) { no.delete(c.dataset.rsKey); off.delete(c.dataset.rsKey); } else { no.add(c.dataset.rsKey); off.set(c.dataset.rsKey, c.closest('li')); }
      plan = restockPlan(p, { no });
      const tmp = document.createElement('div'); tmp.innerHTML = supplyHTML(p, plan, no);
      const list = w.sub.querySelector('[data-rs-lines]'), fresh = [...tmp.querySelectorAll('[data-rs-lines] > li')];
      for (const li of off.values()) { li.classList.add('gz-off'); li.querySelector('input').checked = false; }
      list.replaceChildren(...fresh, ...off.values());
      w.sub.querySelector('[data-rs-sum]').textContent = `₵ ${fmt(plan.cost)}`; w.sub.querySelector('[data-rs-after]').textContent = `₵ ${fmt(p.money - plan.cost)}`;
      w.sub.querySelector('[data-rs-skip]').innerHTML = skipList(plan.skipped.map(skipRow), plan.short);
      label();
    });
    if (w.ok.disabled) w.box.querySelector('[data-a="cancel"]').focus();
    if (!(await w.ask)) return false;
    if (restockPlan(p, { no }).cost > plan.cost) { toast('内容が変わったので中止した。もう一度確認してほしい', 'warn'); return false; }
    const r = restockApply(p, { no });
    if (!r) { toast('補充に失敗。元の状態に戻した', 'bad'); host.changed(); return false; }
    commit(host);
    host.sfx(r.cost ? 'buy' : 'itemDrop');
    toast(`補充した${r.cost ? `  購入 −₵ ${fmt(r.cost)}` : ''}`, 'good');
    if (r.skipped.length) toast(`揃わなかった物 ${r.skipped.length}件`, 'warn');
    return true;
  } finally { unlock(); }
}

// ------------------------------------------------------------ まとめて修理
function repairHTML(p, plan) {
  const rows = plan.rows.map((r) => `<li class="gz-lo-pick${r.on ? '' : ' gz-off'}"><label><input type="checkbox" ${r.on ? 'checked' : ''} data-rs-uid="${r.it.uid}"><span>${esc(def(r.it).short || def(r.it).name)}<small>${esc(r.equipped ? `装備中・${SLOT_LABEL[def(r.it).type] || ''}` : r.where)}・耐久 ${Math.floor(r.it.dur)}/${Math.round(r.q.cap)} → ${r.q.to}${r.q.loss ? `（最大 −${r.q.loss}）` : ''}</small></span><b class="${r.why ? 'rs-no' : ''}">${r.why ? `${esc(r.why)} ` : ''}₵ ${fmt(r.q.cost)}</b></label></li>`).join('');
  const no = plan.bench ? plan.rows.filter((r) => r.why).map((r) => `<li class="gz-lo-skip"><span>${esc(def(r.it).short || def(r.it).name)}</span><b>${esc(r.why)}</b></li>`) : [`<li class="gz-lo-skip"><span>修理できない</span><b>拠点に修理台がない（拠点 → 修理台 を建設）</b></li>`];
  return `<div class="gz-lo-sum-h">直す防具<em>REPAIR</em></div><ul class="gz-lo-sum">${rows}</ul><ul class="gz-lo-sum rs-totals">${moneyRows(p.money, plan.cost)}</ul>${skipList(no, plan.short)}<div class="gz-lo-sum-note">修理すると最大耐久が少し減る（修理台の Lv が高いほど少ない）。倉庫・持ち物の防具は、チェックを付けると一緒に直す。</div>`;
}

export async function repairDialog(host) {
  const p = host.profile;
  let plan = repairPlan(p);
  if (!plan.rows.length) { toast('修理の必要な防具はない', 'info'); return false; }
  if (!lock()) return false;
  try {
    const pick = new Set(plan.rows.filter((r) => r.on).map((r) => r.it.uid));
    const w = open('防具をまとめて修理しますか？', { title: 'まとめて修理', titleEn: 'REPAIR ALL', ok: '修理する' }, repairHTML(p, plan));
    const label = () => { w.ok.textContent = plan.cost ? `修理する ₵ ${fmt(plan.cost)}` : '修理する'; w.ok.disabled = !plan.cost; };
    label();
    w.sub.addEventListener('change', (e) => {
      const c = e.target.closest('[data-rs-uid]'); if (!c) return;
      const uid = plan.rows.find((r) => String(r.it.uid) === c.dataset.rsUid)?.it.uid; if (uid === undefined) return;
      if (c.checked) pick.add(uid); else pick.delete(uid);
      plan = repairPlan(p, { pick }); w.sub.innerHTML = repairHTML(p, plan); label();
    });
    if (w.ok.disabled) w.box.querySelector('[data-a="cancel"]').focus();
    if (!(await w.ask)) return false;
    const r = repairApply(p, { pick });
    if (!r) { toast('修理に失敗。元の状態に戻した', 'bad'); host.changed(); return false; }
    if (!r.n) return false;
    commit(host);
    host.sfx('buy');
    toast(`${r.n}点を修理した  −₵ ${fmt(r.cost)}`, 'good');
    return true;
  } finally { unlock(); }
}

/** 受取箱に届いた品は使われないことを知らせる（保険の返却品を買い直さないように）。 */
export const mailNote = (p) => { const n = ensureBase(p).mail?.length || 0; return n ? `<div class="gz-lo-sum-note gz-lo-warn">拠点の受取箱に ${n}件 ある。保険の返却品などは、先に受け取ると買わずに済む。</div>` : ''; };

/** 装備不足の欄（ホーム）。何もなければ空。 */
export function shortBoxHTML(p) {
  const s = shortList(p), kit = lostKit(p);
  if (!s.supply && !s.repair && !kit) return '';
  const say = [...s.names, ...(s.repair ? [`傷んだ防具 ${s.repair}点`] : [])];
  return `<div class="rs-short"><b>装備不足</b><span>${esc(say.join('・') || '前回の装備を失っている')}</span><div class="rs-bar">${kit ? '<button data-rs="last">前回の装備を買い直す</button>' : ''}${s.supply ? '<button data-rs="supply">弾・薬を補充</button>' : ''}${s.repair ? '<button data-rs="repair">修理</button>' : ''}</div></div>`;
}
