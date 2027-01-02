// ============================================================
// GREYZONE — "拠点 / BASE" hideout tab: facility cards, build
// timers, workbench recipes, fund terminal, mailbox, insurance
// status, plus the post-raid insurance/base summary block.
// ============================================================
import { mountPrestige } from './prestige-ui.js';
import { purchase } from '../econ-funds.js';
import { rarityColor } from '../rarity.js';
import { def } from '../items.js';
import { deserializeItem, newItem } from '../inventory.js';
import {
  FACILITIES, FAC, RECIPES, MAIL_SRC, ensureBase, syncBase, baseLevel, nextLevelInfo, startBuild,
  recipeInfo, startCraft, fundSpec, fundPending, collectFund, claimMail, claimAllMail, stashRowsAt,
} from '../base.js';
import { ensureIns, insTerms } from '../insurance.js';
import { fmt, esc, toast, itemInnerHTML, uiConfirm, BIG_SPEND, isRare } from './inventory-ui.js';
import { itemIcon } from './icons.js';
import { bestOffer, recordTrade, TRADER } from '../traders.js';   // material purchases go through the cheapest trader
import { mountDecor, leaveDecor } from './decor-ui.js';   // 模様替え sub-tab (decor shop, src/hideout-decor.js)

const GLYPH = {
  gen: '<path d="M18 3 8 18h7l-2 11 11-16h-7l3-10z"/>',
  stash: '<rect x="4" y="5" width="24" height="22"/><path d="M4 12h24M4 19.5h24M10 8.5h4M10 15.5h4M10 23h4"/>',
  med: '<rect x="4" y="8" width="24" height="18"/><path d="M12 8V5h8v3M16 12v10M11 17h10"/>',
  bench: '<path d="M3 14h26M6 14v13M26 14v13M8 14l3-8 5 3M18 10l7-5 2 3-6 4"/>',
  fund: '<rect x="5" y="4" width="22" height="16"/><path d="M9 26h14M16 20v6M10 15l4-4 3 3 5-5"/>',
  intel: '<path d="M16 29V13M10 29l6-16 6 16M9 9a9 9 0 0 1 14 0M5 5a14 14 0 0 1 22 0"/><circle cx="16" cy="12" r="1.6"/>',
  repair: '<path d="M20 4a6 6 0 0 0-5 8L5 22l5 5 10-10a6 6 0 0 0 8-5l-4 2-3-3 2-4z"/>',
  gym: '<path d="M4 16h24M7 10v12M11 8v16M21 8v16M25 10v12"/>',
};
const glyph = (k) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${GLYPH[k] || ''}</svg>`;

const dur = (sec) => {
  sec = Math.max(0, Math.ceil(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
};
const itemName = (id) => def(id)?.name || id;

// ---- buying missing materials with money (trader price ×1.2)
const unitCost = (id) => bestOffer(id)?.unit ?? 0;   // best trader offer at current loyalty (src/traders.js)
const shortfall = (items) => items.filter((m) => m.have < m.n).map((m) => ({ id: m.id, n: m.n - m.have }));
const shortCost = (items) => shortfall(items).reduce((s, m) => s + unitCost(m.id) * m.n, 0);
/** Buy the given [{id,n}] into the stash. Returns number of units bought (stops when broke / stash full). */
function buyMats(p, list) {
  let got = 0;
  for (const { id, n } of list) for (let i = 0; i < n; i++) {
    const o = bestOffer(id, p), c = o?.unit ?? Infinity;
    if (!o || o.locked) { toast(`${def(id).name}: ${o ? `${o.lockLv ? o.label : `${TRADER[o.tid].name} LL${o.needLL}`} で購入可能` : '商人が扱っていない'}`, 'warn'); return got; }
    if (p.money < c) { toast('資金が足りない', 'warn'); return got; }
    if (!p.stash.autoAdd(newItem(id))) { toast('倉庫に空きがない', 'warn'); return got; }
    purchase(p, { id, cost: c, tid: o.tid }); got++;
  }
  return got;
}
const matText = (items) => items.map(([id, n]) => `${def(id).name} ×${n}`).join('、');
const buyMissingBtn = (items, attr) => {
  const c = shortCost(items);
  return c ? `<button class="gz-btn bz-buymiss" ${attr}>不足素材を購入 <b>₵ ${fmt(c)}</b></button>` : '';
};

function matChip(m) {
  const d = def(m.id);
  const ok = m.have >= m.n;
  return `<div class="bz-mat${ok ? ' bz-ok' : ' bz-ng'}" title="${esc(d.name)}${ok ? '' : ` — クリックで1個購入 ₵${fmt(unitCost(m.id))}`}"${ok ? '' : ` data-bz-buy1="${m.id}"`} style="--tint:${rarityColor(d)}">
    <i>${itemIcon(d)}</i><span>${esc(d.short || d.name)}</span><b>${fmt(Math.min(m.have, 999))}<small>/${m.n}</small></b></div>`;
}
const reqChip = (r) => `<div class="bz-req${r.ok ? ' bz-ok' : ' bz-ng'}">${r.ok ? '✔' : '✖'} ${esc(FAC[r.id].name)} Lv${r.lv}</div>`;

// ============================================================
export function mountBase(body, hideout) {
  const p = hideout.profile;
  ensureBase(p); ensureIns(p);
  syncBase(p);
  body.innerHTML = '<div class="bz-base" data-bz></div>';
  const root = body.querySelector('[data-bz]');
  const changed = () => { hideout.onInvChange(); render(); };

  function cardHTML(f) {
    const b = p.base;
    const lv = baseLevel(p, f.id);
    const max = f.levels.length;
    const info = nextLevelInfo(p, f.id);
    const building = b.build?.id === f.id;
    const pips = Array.from({ length: max }, (_, i) => `<i class="${i < lv ? 'on' : building && i === lv ? 'bld' : ''}"></i>`).join('');
    const curEff = lv ? f.levels[lv - 1].eff : '未建設';
    let extra = '';
    if (f.id === 'stash') extra = `<div class="bz-xtra"><span>倉庫サイズ<em>STASH</em></span><b>10 × ${p.stash.h}</b></div>`;
    if (f.id === 'fund' && lv) {
      const s = fundSpec(p), n = fundPending(p);
      extra = `<div class="bz-xtra bz-fund"><span>蓄積<em>ACCRUED</em></span><b data-bz-fund>₵ ${fmt(n)}</b><small>/ ₵ ${fmt(s.cap)} · ₵${fmt(s.rate)}/分</small>
        <div class="bz-bar"><i data-bz-fundbar style="width:${(n / s.cap) * 100}%"></i></div>
        <button class="gz-btn" data-bz-fund-collect ${n < 1 ? 'disabled' : ''}>回収 / COLLECT</button></div>`;
    }
    if (f.id === 'bench' && lv) {
      const c = b.craft;
      if (c) {
        const r = RECIPES.find((x) => x.id === c.rid);
        extra = `<div class="bz-xtra bz-crafting"><span>製作中<em>CRAFTING</em></span><b>${esc(itemName(r.out[0]))}${r.out[1] > 1 ? ` ×${r.out[1]}` : ''}</b>
          <div class="bz-bar"><i data-bz-cbar></i></div><small data-bz-ctime></small></div>`;
      } else extra = `<div class="bz-xtra"><span>作業台は空いている<em>IDLE</em></span><button class="gz-btn gz-btn-primary" data-bz-recipes>製作 / CRAFT</button></div>`;
    }
    let foot;
    if (building) {
      foot = `<div class="bz-progress"><div class="bz-ptxt"><span>建設中<em>BUILDING Lv${b.build.lv}</em></span><b data-bz-btime></b></div><div class="bz-bar bz-bar-big"><i data-bz-bbar></i></div></div>`;
    } else if (info.max) {
      foot = '<div class="bz-maxed">最大レベル <em>MAX LEVEL</em></div>';
    } else {
      const L = info.L;
      foot = `<div class="bz-cost">
          <div class="bz-cost-h">Lv${info.next} の必要条件<em>REQUIREMENTS</em></div>
          ${info.req.length ? `<div class="bz-reqs">${info.req.map(reqChip).join('')}</div>` : ''}
          <div class="bz-mats">${info.items.map(matChip).join('')}</div>
          <div class="bz-money${info.moneyOk ? ' bz-ok' : ' bz-ng'}"><span>資金<em>FUNDS</em></span><b>₵ ${fmt(L.money)}</b></div>
          ${buyMissingBtn(info.items, `data-bz-buymiss="${f.id}"`)}
        </div>
        <div class="bz-foot"><span class="bz-time">⏱ ${dur(L.time)}</span>
          <button class="gz-btn gz-btn-primary" data-bz-build="${f.id}" ${info.ok ? '' : 'disabled'}>${info.busy ? '他の施設を建設中' : `${lv ? '強化' : '建設'} / ${lv ? 'UPGRADE' : 'BUILD'}`}</button></div>`;
    }
    return `<article class="bz-card${lv ? ' bz-built' : ''}${building ? ' bz-building' : ''}${info.max ? ' bz-max' : ''}" data-fac="${f.id}">
      <header class="bz-head"><div class="bz-glyph">${glyph(f.glyph)}</div>
        <div class="bz-title"><b>${esc(f.name)}</b><em>${f.en}</em></div>
        <div class="bz-lv"><span>LV</span><b>${lv}</b><small>/${max}</small><div class="bz-pips">${pips}</div></div></header>
      <p class="bz-desc">${esc(f.desc)}</p>
      <div class="bz-eff"><div><span>現在</span>${esc(curEff)}</div>${info.max ? '' : `<div class="bz-next"><span>Lv${info.next}</span>${esc(info.L.eff)}</div>`}</div>
      ${extra}
      ${foot}
    </article>`;
  }

  function sideHTML() {
    const b = p.base, ins = p.insurance, T = insTerms(p);
    const mail = b.mail.map((m, i) => {
      const it = deserializeItem(m.item);
      if (!it) return '';
      const d = def(it);
      const [jp] = MAIL_SRC[m.src] || ['—'];
      return `<div class="bz-mail-row bz-src-${m.src}">
        <div class="gz-item gz-t-${d.type}" style="--w:${d.w};--h:${d.h};--iw:${d.w};--ih:${d.h};--tint:${rarityColor(d)}">${itemInnerHTML(it, { rot: false })}</div>
        <div class="bz-mail-name"><b>${esc(d.name)}${d.stack && it.count > 1 ? ` ×${fmt(it.count)}` : ''}</b><span>${esc(jp)}</span></div>
        <button class="gz-btn" data-bz-claim="${i}">受取</button></div>`;
    }).join('');
    const claims = ins.claims.map((c) => `<li><span>${esc(itemName(c.item?.id))}</span><b>あと ${c.left} 出撃</b></li>`).join('');
    return `<section class="gz-panel bz-side-p bz-mailbox">
        <header class="gz-ph"><span class="gz-ph-jp">受取ボックス</span><span class="gz-ph-en">MAILBOX</span><span class="gz-ph-extra">${b.mail.length} 件</span></header>
        ${b.mail.length ? `<div class="bz-mail">${mail}</div><button class="gz-btn gz-btn-primary bz-wide" data-bz-claim-all>すべて受け取る / CLAIM ALL</button>`
          : '<div class="gz-empty-note">届いている物はない<em>NOTHING TO CLAIM</em></div>'}
      </section>
      <section class="gz-panel bz-side-p bz-ins">
        <header class="gz-ph"><span class="gz-ph-jp">保険</span><span class="gz-ph-en">INSURANCE</span><span class="gz-ph-extra">通信室 Lv${baseLevel(p, 'intel')}</span></header>
        <div class="bz-terms">
          <div><span>保険料<em>FEE</em></span><b>${+(T.fee * 100).toFixed(1)}%</b></div>
          <div><span>返却率<em>RETURN</em></span><b>${Math.round(T.chance * 100)}%</b></div>
          <div><span>返却まで<em>DELAY</em></span><b>${T.delay ? `${T.delay} 出撃後` : '即時'}</b></div>
        </div>
        <p class="bz-note">出撃時に装備ごとに加入できる。死亡・行方不明で失った保険品は上記の確率で受取ボックスへ戻る（脱出時に捨てた物は対象外／装着アタッチメントは一緒に戻る／装填弾・バッグの中身は戻らない）。</p>
        ${claims ? `<div class="bz-cost-h">返却待ち<em>PENDING</em></div><ul class="bz-claims">${claims}</ul>` : ''}
      </section>`;
  }

  const subs = () => `<div class="bz-subs"><button type="button" data-bz-sub="fac" class="${hideout.baseSub === 'decor' || hideout.baseSub === 'prestige' ? '' : 'on'}">施設</button><button type="button" data-bz-sub="prestige" class="${hideout.baseSub === 'prestige' ? 'on' : ''}">名品</button><button type="button" data-bz-sub="decor" class="${hideout.baseSub === 'decor' ? 'on' : ''}">模様替え</button></div>`;
  function render() {
    if (hideout.baseSub === 'prestige') {   // 超高額の名品 (src/prestige.js)
      root.innerHTML = `<div class="gz-rec-head"><b>拠点</b><em>BASE</em>${subs()}<span>称号が手に入る高額の名品 · 強さは変わらない</span></div><div data-pr-host></div>`;
      mountPrestige(root.querySelector('[data-pr-host]'), hideout);
      return;
    }
    if (hideout.baseSub === 'decor') {   // 模様替え: the decor shop owns the view (src/ui/decor-ui.js)
      if (!root.querySelector('.dc-host')) {
        root.innerHTML = `<div class="gz-rec-head"><b>拠点</b><em>BASE</em>${subs()}<span>拠点を好きに飾る · 見た目だけ</span></div><div class="dc-host" data-dc-host></div>`;
        mountDecor(root.querySelector('[data-dc-host]'), hideout);
      }
      return;
    }
    const scroll = root.querySelector('.bz-cards')?.scrollTop || 0;
    const sscroll = root.querySelector('.bz-side')?.scrollTop || 0;
    const built = FACILITIES.reduce((s, f) => s + baseLevel(p, f.id), 0);
    const total = FACILITIES.reduce((s, f) => s + f.levels.length, 0);
    root.innerHTML = `<div class="gz-rec-head"><b>拠点</b><em>BASE</em>${subs()}<span>施設を建設・強化して戦利品を力に変える · 施設レベル ${built} / ${total}</span></div>
      <div class="bz-main">
        <div class="bz-cards">${FACILITIES.map(cardHTML).join('')}</div>
        <aside class="bz-side">${sideHTML()}</aside>
      </div>`;
    root.querySelector('.bz-cards').scrollTop = scroll;
    root.querySelector('.bz-side').scrollTop = sscroll;
    tick();
  }

  function tick() {
    const b = p.base, t = Date.now();
    if (b.build) {
      const el = root.querySelector('[data-bz-btime]'), bar = root.querySelector('[data-bz-bbar]');
      if (el) el.textContent = `残り ${dur((b.build.until - t) / 1000)}`;
      if (bar) bar.style.width = `${Math.min(100, ((t - b.build.start) / Math.max(1, b.build.until - b.build.start)) * 100)}%`;
    }
    if (b.craft) {
      const el = root.querySelector('[data-bz-ctime]'), bar = root.querySelector('[data-bz-cbar]');
      if (el) el.textContent = `残り ${dur((b.craft.until - t) / 1000)} · 完成品は受取ボックスへ`;
      if (bar) bar.style.width = `${Math.min(100, ((t - b.craft.start) / Math.max(1, b.craft.until - b.craft.start)) * 100)}%`;
    }
    const fe = root.querySelector('[data-bz-fund]');
    if (fe) {
      const n = fundPending(p), s = fundSpec(p);
      fe.textContent = `₵ ${fmt(n)}`;
      const fb = root.querySelector('[data-bz-fundbar]'); if (fb && s) fb.style.width = `${(n / s.cap) * 100}%`;
      const btn = root.querySelector('[data-bz-fund-collect]'); if (btn) btn.disabled = n < 1;
    }
  }

  root.addEventListener('click', async (e) => {
    const t = e.target;
    const sub = t.closest('[data-bz-sub]');
    if (sub) {
      const v = sub.dataset.bzSub;
      if (v === (hideout.baseSub || 'fac')) return;
      hideout.sfx('uiClick');
      if (v !== 'decor') leaveDecor(hideout);
      hideout.baseSub = v;
      render();
      return;
    }
    if (root.querySelector('.dc-host') || root.querySelector('[data-pr-host]')) return;   // the decor shop / 名品 handle their own clicks
    const b1 = t.closest('[data-bz-buy1]');
    if (b1) {
      if (buyMats(p, [{ id: b1.dataset.bzBuy1, n: 1 }])) { hideout.sfx('buy'); toast(`${itemName(b1.dataset.bzBuy1)} を購入`, 'good'); changed(); }
      return;
    }
    const bm = t.closest('[data-bz-buymiss]');
    if (bm) {
      const info = nextLevelInfo(p, bm.dataset.bzBuymiss);
      const m0 = p.money;
      const n = buyMats(p, shortfall(info.items));
      if (n) { hideout.sfx('buy'); toast(`不足素材 ${n}点を購入  −₵ ${fmt(m0 - p.money)}`, 'good'); changed(); }
      return;
    }
    const bb = t.closest('[data-bz-build]');
    if (bb) {
      const id = bb.dataset.bzBuild, info = nextLevelInfo(p, id);
      if (info.ok && (info.L.money >= BIG_SPEND || info.L.items.some(([iid]) => isRare(iid)))) {
        if (!await uiConfirm(`「${FAC[id].name}」Lv${info.next} の建設に ₵ ${fmt(info.L.money)} を出資しますか？`, { title: '拠点への出資', titleEn: 'CONSTRUCTION', ok: '出資して建設', safe: true,
          sub: `渡す物：${matText(info.L.items)}。支払った資金と素材は戻らない。` })) return;
        if (!root.isConnected || nextLevelInfo(p, id).next !== info.next) return;
      }
      const r = startBuild(p, id);
      if (!r.ok) { toast(r.why, 'warn'); hideout.sfx('uiClick'); return; }
      hideout.sfx('buy');
      toast(`${FAC[id].name} Lv${p.base.build.lv} の建設を開始`, 'good');
      changed();
      return;
    }
    if (t.closest('[data-bz-fund-collect]')) {
      const n = collectFund(p);
      if (n > 0) { hideout.sfx('buy'); toast(`資金端末から ₵ ${fmt(n)} を回収`, 'good'); }
      changed();
      return;
    }
    if (t.closest('[data-bz-recipes]')) { hideout.sfx('uiClick'); openRecipes(p, () => changed(), hideout); return; }
    const cl = t.closest('[data-bz-claim]');
    if (cl) {
      const m = p.base.mail[+cl.dataset.bzClaim];
      if (claimMail(p, +cl.dataset.bzClaim)) { hideout.sfx('buy'); toast(`${itemName(m.item?.id)} を倉庫へ`, 'good'); changed(); }
      else { hideout.sfx('uiClick'); toast('倉庫に空きがない', 'warn'); }
      return;
    }
    if (t.closest('[data-bz-claim-all]')) {
      const r = claimAllMail(p);
      if (r.got) { hideout.sfx('buy'); toast(`${r.got} 件を倉庫へ受け取った${r.left ? `（${r.left} 件は空きがない）` : ''}`, r.left ? 'warn' : 'good'); changed(); }
      else { hideout.sfx('uiClick'); toast('倉庫に空きがない', 'warn'); }
    }
  });
  render();
  const iv = setInterval(() => {
    if (!root.isConnected) { clearInterval(iv); return; }
    if (syncBase(p)) {
      hideout.sfx('buy');
      toast('拠点の作業が完了した', 'good');
      changed();
    } else tick();
  }, 1000);
}

// ------------------------------------------------------------ workbench recipe picker
import { openForge } from './boss-forge-ui.js';
function openRecipes(p, onDone, hideout) {
  const wrap = document.createElement('div');
  wrap.className = 'gz-modal-wrap';
  const benchLv = baseLevel(p, 'bench');
  const rows = () => FAC.bench.levels.map((_, i) => i + 1).map((lv) => {
    const list = RECIPES.filter((r) => r.lv === lv).map((r) => {
      const info = recipeInfo(p, r);
      const d = def(r.out[0]);
      const locked = !info.lvOk;
      return `<div class="bz-rc${locked ? ' bz-locked' : ''}" style="--tint:${rarityColor(d)}">
        <div class="bz-rc-out"><i>${itemIcon(d)}</i><b>${esc(d.name)}${r.out[1] > 1 ? ` <small>×${r.out[1]}</small>` : ''}</b></div>
        <div class="bz-rc-in">${info.items.map(matChip).join('')}${info.req.map(reqChip).join('')}</div>
        <div class="bz-rc-time">⏱ ${dur(info.mins * 60)}${locked ? '' : buyMissingBtn(info.items, `data-rc-buy="${r.id}"`)}</div>
        <button class="gz-btn gz-btn-primary" data-rc="${r.id}" ${info.ok ? '' : 'disabled'}>${locked ? `Lv${r.lv} 必要` : '製作'}</button>
      </div>`;
    }).join('');
    return `<div class="bz-rc-group${lv > benchLv ? ' bz-locked' : ''}"><h4>作業台 Lv${lv}<em>TIER ${lv}</em></h4>${list}</div>`;
  }).join('');
  wrap.innerHTML = `<div class="gz-modal bz-modal">
    <div class="gz-modal-title">作業台 — 製作<em>WORKBENCH</em></div>
    <div class="gz-forge-link"><span>ボスレイドの討伐章と遺品から作る専用品</span><button class="gz-btn" data-forge>討伐工房を開く</button></div>
    <div class="bz-modal-body">${rows()}</div>
    <div class="gz-modal-sub" style="padding-top:10px">素材は倉庫から消費される。製作は実時間で進み、完成品は受取ボックスに届く。一度に1つまで。</div>
    <div class="gz-modal-btns"><button class="gz-btn" data-a="close">閉じる / CLOSE</button></div></div>`;
  const close = () => { window.removeEventListener('keydown', onKey, true); wrap.remove(); };
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
  wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.closest('[data-a="close"]')) { close(); return; }
    if (e.target.closest('[data-forge]')) { close(); openForge(hideout.game || { profile: p }, hideout); return; }
    const rb = e.target.closest('[data-rc-buy]'), r1 = e.target.closest('[data-bz-buy1]');
    if (rb || r1) {
      const list = rb ? shortfall(recipeInfo(p, RECIPES.find((x) => x.id === rb.dataset.rcBuy)).items) : [{ id: r1.dataset.bzBuy1, n: 1 }];
      const n = buyMats(p, list);
      if (n) { hideout.sfx('buy'); toast(`素材 ${n}点を購入`, 'good'); hideout.onInvChange(); wrap.querySelector('.bz-modal-body').innerHTML = rows(); }
      return;
    }
    const b = e.target.closest('[data-rc]');
    if (!b) return;
    const r = startCraft(p, b.dataset.rc);
    if (!r.ok) { toast(r.why, 'warn'); return; }
    hideout.sfx('buy');
    toast('製作を開始した', 'good');
    close();
    onDone();
  });
  window.addEventListener('keydown', onKey, true);
  document.body.appendChild(wrap);
}

// ------------------------------------------------------------ post-raid summary (result screen)
export function showAfterRaid(root, post) {
  if (!post || !root) return;
  const host = root.querySelector('.gz-res-found');
  if (!host) return;
  const ins = post.ins || {};
  const names = (ids) => ids.map((id) => esc(itemName(id))).join('、');
  const rows = [];
  if (ins.returned?.length) rows.push(`<div class="bz-res-row bz-ok"><span>保険返却<em>RETURNED</em></span><b>${names(ins.returned)}</b><small>受取ボックスに届いた</small></div>`);
  if (ins.queued?.length) rows.push(`<div class="bz-res-row bz-wait"><span>返却手続き中<em>PROCESSING</em></span><b>${names(ins.queued)}</b><small>次の出撃後に届く</small></div>`);
  if (ins.lost?.length) rows.push(`<div class="bz-res-row bz-ng"><span>回収失敗<em>NOT RECOVERED</em></span><b>${names(ins.lost)}</b><small>保険会社が回収できなかった</small></div>`);
  if (ins.arrived?.length) rows.push(`<div class="bz-res-row bz-ok"><span>保険品到着<em>ARRIVED</em></span><b>${names(ins.arrived)}</b><small>以前の保険請求分</small></div>`);
  if (post.med?.length) rows.push(`<div class="bz-res-row"><span>医務室支給<em>MEDBAY</em></span><b>${names(post.med)}</b><small>受取ボックスへ</small></div>`);
  if (!rows.length) return;
  host.insertAdjacentHTML('afterend', `<div class="bz-res"><h4>保険・拠点<em>INSURANCE &amp; BASE</em><span>拠点タブの受取ボックスで受け取れる</span></h4>${rows.join('')}</div>`);
}

export { stashRowsAt };
