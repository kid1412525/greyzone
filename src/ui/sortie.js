// ============================================================
// GREYZONE — 出撃画面 (新)。上: 出撃方式 / 左: 区域 / 中央: 大きい地図 / 右: 情報 / 下: 難度・費用・出撃。
// 選ぶもの・条件・費用・出撃ボタンは常に見えている。右の情報だけが縦に動く。
// openSortie(game) → Promise<mapId | null>。約束ごとは map-select.js の openMapSelect と同じ(呼ぶ側は src/ui/hideout.js deploy)。
// ============================================================
import './sortie.css';
import { MAPS, MAP_ORDER, mapMeta } from '../maps/index.js';
import { preloadMap } from '../map-preload.js';
import { playerLevel } from '../progress.js';
import { ranked, rankOf, rankedOn, setRankedOn } from '../ranked.js';
import { RAID_TIERS, RAID_TIER_ORDER } from '../high-rate.js';
import { raidConditionsHTML, bindRaidConditions } from './raid-conditions.js';
import { briefingHTML } from './raid-briefing.js';
import { weeklyOpsHTML, bindWeeklyOps, commitWeeklyChoice, currentOps, RULES } from '../weekly-ops.js';
import { scavDeployHTML, bindScavBox, scavCooldownLeft } from '../scav.js';
import { specialBoxHTML, specialClick, takeSpecialChoice, hardClick } from './special-box.js';
import { ticketBoxHTML, ticketClick, takeTicketChoice } from './ticket-box.js';
import { SPECIAL_OPS } from '../special-op.js';
import { TICKET } from '../tickets.js';
import { sinkBoxHTML, sinkClick, resetSinkChoice, sinkChoice } from './sink-box.js';
import { LOW_FUNDS } from '../sinks.js';
import { ensureTickets, refreshTickets, emergencyTicket } from '../tickets.js';
import { deployQuote, COST_ROWS } from '../deploy-quote.js';
import { costHTML } from './deploy-cost.js';
import { bossRaidDeployHTML, bindBossRaidBox, BR_LEVEL, brFee } from '../boss-raid.js';
import { mountSquadPanel } from './squad-ui.js';
import { specialExtractInfoHTML } from '../extract-rules.js';
import { lastMap, saveMap, raidTier, setRaidTier, TIER_NOTE, mapPreviewHTML } from './map-select.js';
import { icon, money, moneyShort, moneyNeed, lockHTML, lockLevel, lockMoney, lockGear, uiZoom } from './theme.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const MODES = [
  ['normal', 'pin', '通常', '自分の装備で出撃する。死亡すると装備を失う。'],
  ['scav', 'mask', '略奪者', '支給品で途中から参加する。自分の装備は失わない。'],
  ['boss', 'skull', 'ボスレイド', 'ボス3体と順番に戦う。参加費が必要。'],
  ['ops', 'event', '特殊作戦', '縛りのある週替わりの作戦と、入場料を払う特別作戦。'],
  ['ticket', 'gift', '無料チケット', '貸し出し装備で出撃する。拾った品は自分の物になる。'],
];
const pic = (id) => `<img src="${(import.meta.env && import.meta.env.BASE_URL) || '/'}ui/maps/${id}.webp" alt="" draggable="false" onerror="this.parentNode.classList.add('nopic');this.remove()">`;
const pips = (n) => `<span class="so-pips" title="危険度 ${n} / 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;

/** 説明は途中で切らず、入る分の文だけ出す(全文はマウスを重ねる)。 */
const brief = (t, max = 120) => (t.match(/[^。]+。?/g) || [t]).reduce((o, x) => (o && (o + x).length > max ? o : o + x), '');
/** 地図の色の見方(色は tools/ui/screens.mjs の bake と揃える)。 */
const mapKey = (id) => (id === 'space' ? '' : `<ul class="so-key">${(id === 'harbor' ? [['#2b536c', '海'], ['#5c4d36', '干潟']] : id === 'dam' || id === 'outskirts' ? [['#2b536c', '水']] : []).concat([['#3d4434', '陸'], ['#9a8a6a', '建物'], ['#77716a', '道']]).map(([c, n]) => `<li><i style="background:${c}"></i>${n}</li>`).join('')}</ul>`);

export function openSortie(game, { sfx } = {}) {
  return new Promise((resolve) => {
    const P = game.profile, ac = new AbortController(), signal = ac.signal, click = () => sfx?.('uiClick');
    let sel = lastMap(), mode = 'normal', special = null, ticket = null, closed = false, scav = null, boss = null, wops = null;
    let lv = 1; try { lv = playerLevel(P); } catch (e) { /* */ }
    const gear = () => { try { return P.entryValue(); } catch (e) { return 0; } };
    let tier = raidTier(P); preloadMap(sel);
    takeTicketChoice(); takeSpecialChoice(); resetSinkChoice();
    if (refreshTickets(P) | emergencyTicket(P)) P.save?.();   // 前に開いた時の選択は残さない
    const wrap = document.createElement('div'); wrap.className = 'gz-modal-wrap so-wrap';
    wrap.innerHTML = `<section class="so" role="dialog" aria-modal="true" aria-label="出撃先を選ぶ">
      <header class="so-top"><button class="so-back" data-a="cancel" title="拠点へ戻る (Esc)">${icon('back')}<span>戻る</span></button><h2>出撃先を選ぶ</h2>
        <nav class="so-modes" role="tablist">${MODES.map(([id, ic, n, d]) => `<button role="tab" data-mode="${id}" title="${d}">${icon(ic)}<span>${n}</span></button>`).join('')}</nav>
        <div class="so-me"><span>レベル <b class="u-num">${lv}</b></span><span>資金 <b class="u-price" data-so-money>${money(P.money)}</b></span></div></header>
      <div class="so-maps u-scroll" role="listbox" aria-label="区域">${MAP_ORDER.map((id) => { const m = MAPS[id], low = lv < m.level; return `<button class="so-map gz-ms-card" role="option" data-map="${id}"><span class="so-th">${pic(id)}${mapPreviewHTML(id)}</span><span class="so-mn"><b>${esc(m.name)}</b><small class="${low ? 'low' : ''}">推奨Lv${m.level}${low ? '・未到達' : ''}・${Math.round(m.time / 60)}分</small>${pips(m.threat)}</span></button>`; }).join('')}</div>
      <div class="so-big" data-so-big></div>
      <aside class="so-info u-scroll"><div class="so-mode" data-so-mode></div>
        <div class="so-sec so-cond"><h3 class="u-h2">${icon('clock')}時間帯と天候を選ぶ</h3>${game.raidOpts ? raidConditionsHTML(game.raidOpts) : ''}</div>
        <div data-so-bf></div><div class="so-sec" data-so-loot></div>
        <div class="so-sec so-squad"><div data-sq-slot></div></div>
        <div class="so-sec so-sink">${sinkBoxHTML(game)}</div><div class="so-sec" data-so-cost></div></aside>
      <footer class="so-foot"><div class="so-tiers" data-so-tiers></div><div class="so-go" data-so-go></div></footer>
    </section>`;
    const $ = (s) => wrap.querySelector(s), root = $('.so');
    const size = () => { const z = uiZoom(), w = innerWidth / z, h = innerHeight / z; root.classList.toggle('w-s', w < 1120); root.classList.toggle('w-xs', w < 920); root.classList.toggle('h-s', h < 640); root.classList.toggle('h-xs', h < 520); };

    // ---- 中央の地図
    const big = () => { const m = MAPS[sel]; $('[data-so-big]').innerHTML = `<div class="so-pic">${pic(sel)}<div class="so-svg">${mapPreviewHTML(sel)}</div>${mapKey(sel)}</div>
      <div class="so-cap"><h3>${esc(m.name)}</h3><p title="${esc(m.desc)}">${esc(brief(m.short || m.desc))}</p>
      <dl><div><dt>制限時間</dt><dd class="u-num">${mmss(m.time)}</dd></div><div><dt>推奨レベル</dt><dd class="u-num">${m.level}</dd></div><div><dt>広さ</dt><dd>${esc(m.size.replace(/（.*）/, ''))}</dd></div><div><dt>戦闘</dt><dd>${esc(m.style)}</dd></div></dl></div>`; };
    // ---- 右の情報
    const info = () => { const m = MAPS[sel];
      $('[data-so-bf]').innerHTML = briefingHTML(game, sel, tier);
      // 時間帯と天候は上の欄と重なるので、説明だけを上の欄の下へ移して1つにまとめる
      const dup = $('.so-info .gz-bf-c'), cond = $('.so-cond'); if (dup && cond) { cond.querySelector('.so-fx')?.remove(); cond.insertAdjacentHTML('beforeend', `<p class="so-fx">${[...dup.querySelectorAll('.gz-bf-row span')].map((e) => e.textContent).join('・')}</p>`); dup.remove(); }
      $('.so-info .gz-bf-c:last-child')?.remove();   // 敵の傾向(戦闘距離・危険度・推奨レベル)は中央と左の一覧にある
      $('.so-info .gz-bf-c:nth-child(1)')?.insertAdjacentHTML('beforeend', '<p class="so-note">推奨弾が無くても出撃できる。</p>');
      $('[data-so-loot]').innerHTML = `<h3 class="u-h2">${icon('stash')}戦利品と脱出</h3><dl class="so-dl"><dt>見どころ</dt><dd>${m.features.map((f) => `<span class="u-chip">${esc(f)}</span>`).join('')}</dd><dt>脱出地点</dt><dd>${esc(m.exfil)}</dd>${specialExtractInfoHTML(sel)}<dt>空中補給</dt><dd>中盤に一定の確率で投下</dd><dt>難度の内容</dt><dd>${esc(TIER_NOTE[tier])}</dd></dl>`; };
    // ---- 方式ごとの欄
    const modePane = () => { const box = $('[data-so-mode]'); box.hidden = mode === 'normal';
      box.innerHTML = mode === 'scav' ? scavDeployHTML(game) : mode === 'boss' ? bossRaidDeployHTML(game, sel) : mode === 'ticket' ? ticketBoxHTML(game) : mode === 'ops' ? weeklyOpsHTML(game, lv) + specialBoxHTML(game) : '';
      if (mode === 'ops') { box.querySelectorAll('.gz-wops-card').forEach((c) => c.classList.toggle('sel', c.dataset.wop === wops?.choice())); } };
    const bossTier = () => wrap.querySelector('[data-braid-box] [data-btier].sel')?.dataset.btier || 'normal';
    const tierRow = () => { const el = $('[data-so-tiers]'), gv = gear(), boss = mode === 'boss', cur = boss ? bossTier() : tier;
      if (mode === 'scav' || mode === 'ticket') { const d = MODES.find((m) => m[0] === mode); el.innerHTML = `<div class="so-tnote">${icon(d[1])}<div><b>${d[2]}</b><p>${d[3]}${mode === 'scav' ? '難度は選べない。' : '難度は右の欄で選ぶ。'}</p></div></div>`; return; }
      el.innerHTML = `<div class="so-th2"><b>難度</b><span>装備価値 <b class="u-num" title="${money(gv)}（武器・頭・胴・リグ・バッグの本体と部品）">${moneyShort(gv)}</b></span><button data-a="gear">装備を変える</button></div>
        <div class="so-trow">${RAID_TIER_ORDER.map((id) => { const T = RAID_TIERS[id], short = T.min > gv;
          return `<button class="so-tier t-${id}${id === cur ? ' sel' : ''}" ${boss ? 'data-btier' : 'data-tier'}="${id}" ${short ? 'disabled' : ''} title="${esc(TIER_NOTE[id])}${short ? `\n装備価値 ${money(T.min)} が必要・現在 ${money(gv)}・不足 ${money(T.min - gv)}` : ''}">
            <b>${T.jp}</b>${short ? `<span class="so-tl">${icon('lock')}装備価値 ${moneyShort(T.min)}<em>あと ${moneyNeed(T.min - gv)}</em></span>` : `<span>${boss ? `参加費 ${money(brFee(sel, id))}` : T.min ? `装備価値 ${moneyShort(T.min)} 以上` : '条件なし'}</span>`}</button>`; }).join('')}</div>`; };
    /** いま出撃できるか。{ lock: 鍵の説明, q: 費用の見積もり(src/deploy-quote.js) } */
    const state = () => {
      let lock = '';
      const q = deployQuote(P, { mode, map: sel, tier: mode === 'boss' ? bossTier() : tier, special, ...sinkChoice() });
      if (mode === 'scav') { const left = scavCooldownLeft(P); if (left) lock = lockHTML('待機時間が残っている', `あと ${mmss(left / 1000)}・右の欄で短縮できる`); }
      if (mode === 'boss') { const t = bossTier(); lock = lv < BR_LEVEL ? lockLevel(BR_LEVEL, lv) : RAID_TIERS[t].min > gear() ? lockGear(RAID_TIERS[t].min, gear()) : ''; }
      if (mode === 'ops' && !SPECIAL_OPS.some((o) => o.id === special) && !wops?.choice()) lock = lockHTML('右の一覧から作戦を選ぶ');
      if (mode === 'ticket' && !ticket) lock = lockHTML('右の欄でチケットを選ぶ');
      if (!lock && q.short) { const why = [q.rows.entry && '参加費', q.rows.admission && '入場料', q.rows.escort && '護衛費', q.rows.intel && '偵察情報費', q.rows.hunt && '指名討伐費'].filter(Boolean).join('＋'); lock = lockHTML(`資金が ${money(q.short)} 足りない`, `${why} ${money(q.fixed)}・所持 ${money(q.money)}`); }
      return { lock, q }; };
    const goBox = () => { const s = state(), el = $('[data-so-go]'), k = ranked(P), rk = rankOf(k.rp), on = rankedOn(), rkOk = mode === 'normal' || mode === 'boss' || mode === 'ops';
      const sub = mode === 'ops' ? (special ? SPECIAL_OPS.find((o) => o.id === special).name : opShort(wop())) : mode === 'ticket' && ticket ? TICKET[ticket].name : mode === 'normal' || mode === 'boss' ? RAID_TIERS[mode === 'boss' ? bossTier() : tier].jp : '';
      const keep = document.activeElement?.dataset?.a === 'ok';
      $('[data-so-cost]').innerHTML = `<h3 class="u-h2">${icon('stash')}出撃費用</h3>${costHTML(s.q)}`;
      el.innerHTML = `<div class="so-cost">${s.lock || `<p>出撃時合計 <b class="u-price">${s.q.total ? money(s.q.total) : 'なし'}</b></p>${s.q.total ? `<small class="so-br">${COST_ROWS.filter(([k]) => s.q.rows[k]).map(([k, n]) => `${n} ${money(s.q.rows[k])}`).join('・')}</small>` : ''}<small>出撃後の所持金 ${money(s.q.after)}${s.q.show ? `・生還時に追加 ${money(s.q.show.fee)}` : ''}</small>${s.q.shortIns ? `<small class="so-w">保険料まで払うには ${money(s.q.shortIns)} 不足</small>` : ''}`}${mode === 'normal' && P.money < LOW_FUNDS && ensureTickets(P)?.low > 0 ? `<small class="so-w">資金が少ない。初級チケットの貸し出し装備なら、倒れても失う物がない（残り${ensureTickets(P).low}枚）。<button class="gz-btn" data-a="aid">チケットで出る</button></small>` : ''}
        ${rkOk ? `<button class="so-rk${on ? ' on' : ''}" role="switch" aria-checked="${on}" data-ranked title="脱出・撃破・持ち帰りで増え、やられると参加費の分だけ減る。現在 ${esc(rk.name)} ${Math.round(k.rp)} RP"><i></i><span>ランクマッチ<small>${on ? `参加費 ${rk.fee || 0} RP` : 'オフ'}</small></span></button>` : ''}</div>
        <button class="u-btn pri so-ok" data-a="ok" ${s.lock ? 'disabled' : ''}><span>出撃する</span><small>${esc(mapMeta(sel).name)}${sub ? `・${esc(sub)}` : ''}</small></button>`;
      if (keep) el.querySelector('[data-a=ok]')?.focus(); };
    const wop = () => currentOps().find((o) => o.id === wops?.choice()), opShort = (op) => (op ? op.rules.map((r) => RULES[r].short).join('＋') : '');
    const marks = () => { wrap.querySelectorAll('.so-map').forEach((c) => { const on = c.dataset.map === sel; c.classList.toggle('sel', on); c.setAttribute('aria-selected', on); });
      wrap.querySelectorAll('[data-mode]').forEach((b) => { const on = b.dataset.mode === mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      wrap.querySelectorAll('[data-special]').forEach((b) => b.classList.toggle('sel', b.dataset.special === special)); wrap.querySelectorAll('[data-ticket]').forEach((b) => b.classList.toggle('sel', b.dataset.ticket === ticket)); root.dataset.way = mode; };
    const foot = () => { marks(); tierRow(); goBox(); };
    const pick = (id) => { if (!MAPS[id] || id === sel) return; sel = id; preloadMap(id); marks(); if (mode === 'boss') boss.refresh(id); wops?.onMapChange(id);
      if (special && SPECIAL_OPS.find((o) => o.id === special)?.map !== id) special = null;
      big(); info(); foot(); wrap.querySelector('.so-map.sel')?.scrollIntoView({ block: 'nearest' }); click(); };
    const setMode = (m) => { if (m === mode) return; mode = m; special = null; ticket = null; wops?.clear(); modePane(); foot(); $('.so-info').scrollTop = 0; click(); };
    const done = (v) => {
      if (closed) return; closed = true; ac.abort(); wrap.remove();
      if (v) saveMap(v);
      commitWeeklyChoice(game, v && mode === 'ops' && !special ? wops?.choice() : null);
      game.rankedChoice = !!v && rankedOn();
      game.raidTierChoice = v && RAID_TIERS[tier].min <= gear() ? tier : 'normal';   // Game.startRaid が読む
      const box = document.querySelector('.gz-hideout [data-rc]');
      if (box && game.raidOpts) { const t = document.createElement('div'); t.innerHTML = raidConditionsHTML(game.raidOpts); box.innerHTML = t.firstElementChild.innerHTML; }
      resolve(v); };
    /** 最後の確認を通って出撃する。方式ごとの約束は各ファイルの受け渡しに従う。 */
    const go = () => { if (state().lock) { sfx?.('uiError'); return; } click();
      if (mode === 'scav' && scav.action('scav') !== 'deploy') return;
      if (mode === 'boss' && !boss.action(sel)) return;
      if (mode === 'ops' && special && !specialClick(wrap.querySelector(`[data-special="${special}"]`))) return;
      if (mode === 'ticket' && !ticketClick(wrap.querySelector(`[data-ticket="${ticket}"]`))) return;
      done(sel); };

    wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    wrap.addEventListener('click', (e) => {
      const q = (s) => e.target.closest(s); let b;
      if (hardClick(e.target)) { click(); return; }
      if (sinkClick(e.target, sel, goBox)) { goBox(); click(); return; }
      if ((b = q('.so-map'))) return pick(b.dataset.map);
      if ((b = q('[data-mode]'))) return setMode(b.dataset.mode);
      if ((b = q('[data-tier]'))) { if (b.disabled) return; tier = b.dataset.tier; setRaidTier(tier); info(); foot(); click(); return; }
      if (q('[data-ranked]')) { setRankedOn(!rankedOn()); goBox(); click(); return; }
      if ((b = q('[data-special]'))) { if (b.disabled) return; const on = special !== b.dataset.special; wops.clear(); special = on ? b.dataset.special : null; const op = on && SPECIAL_OPS.find((o) => o.id === special); if (op && op.map !== sel) { const keep = special; pick(op.map); special = keep; } foot(); click(); return; }
      if ((b = q('[data-ticket]'))) { if (b.disabled) return; ticket = ticket === b.dataset.ticket ? null : b.dataset.ticket; foot(); click(); return; }
      const a = q('[data-a]')?.dataset.a;
      if (a === 'ok') go(); else if (a === 'cancel') { click(); done(null); }
      else if (a === 'aid') { setMode('ticket'); ticket = 'low'; foot(); }
      else if (a === 'gear') { click(); done(null); game.hideout?.setTab('gear'); }
      else if (a === 'scavskip') { click(); scav.action(a); $('[data-so-money]').textContent = money(P.money); foot(); }
    }, { signal });
    wrap.addEventListener('dblclick', (e) => { const c = e.target.closest('.so-map'); if (c) { pick(c.dataset.map); go(); } }, { signal });
    window.addEventListener('keydown', (e) => {
      if ([...document.querySelectorAll('.gz-modal-wrap')].pop() !== wrap) return;   // 上に別の窓（討伐工房など）
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(null); }
      else if (e.key === 'Enter') { const f = document.activeElement; if (f && wrap.contains(f) && f.matches(':focus-visible,select') && f.dataset.a !== 'ok' && !f.dataset.map) return; e.preventDefault(); e.stopImmediatePropagation(); go(); }
      else if (/^Arrow(Up|Down|Left|Right)$/.test(e.key)) { if (document.activeElement?.tagName === 'SELECT') return; e.preventDefault(); const i = MAP_ORDER.indexOf(sel), d = /Left|Up/.test(e.key) ? -1 : 1; pick(MAP_ORDER[(i + d + MAP_ORDER.length) % MAP_ORDER.length]); }
    }, { capture: true, signal });
    window.addEventListener('resize', size, { signal });
    document.body.appendChild(wrap); size(); big(); info(); modePane();
    bindRaidConditions(wrap, game, { signal, sfx, onChange: info });
    scav = bindScavBox(wrap, game, { signal }); boss = bindBossRaidBox(wrap, game);   // 前のボスレイドの選択もここで消える
    wops = bindWeeklyOps(wrap, game, { pick, getMap: () => sel, signal, sfx });
    mountSquadPanel(wrap, game, { signal, sfx });
    wrap.querySelector('.sq-panel')?.addEventListener('click', () => goBox(), { signal });
    wrap.addEventListener('click', (e) => { if (e.target.closest?.('[data-wop]')) { if (wops.choice()) special = null; foot(); } else if (e.target.closest?.('[data-btier],[data-vow]')) foot(); }, { signal });   // 各欄の処理が済んだ後
    const iv = setInterval(() => { if (mode === 'scav') goBox(); }, 1000); signal.addEventListener('abort', () => clearInterval(iv));
    foot(); wrap.querySelector('.so-map.sel')?.scrollIntoView({ block: 'nearest' }); $('[data-a="ok"]').focus({ preventScroll: true });
  });
}
