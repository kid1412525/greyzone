// ============================================================
// GREYZONE — map select dialog (作戦区域の選択), opened by the hideout DEPLOY button.
// openMapSelect(game) → Promise<mapId | null>. The last choice is remembered (localStorage)
// and shown on the DEPLOY button (deployInfoHTML). Map metadata: src/maps/index.js.
// ============================================================
import { ranked, rankOf, rankedOn, setRankedOn } from '../ranked.js';
import { MAPS, MAP_ORDER, DEFAULT_MAP, mapMeta } from '../maps/index.js';
import { preloadMap } from '../map-preload.js';
import { raidConditionsHTML, bindRaidConditions } from './raid-conditions.js';
import { playerLevel } from '../progress.js';
import { specialExtractInfoHTML } from '../extract-rules.js';   // 条件付き脱出 / 空中補給 rows
import { ticketBoxHTML, ticketClick, takeTicketChoice } from './ticket-box.js';
import { specialBoxHTML, specialClick, takeSpecialChoice, hardClick } from './special-box.js';
import { sinkBoxHTML, sinkClick, resetSinkChoice, sinkChoice } from './sink-box.js';
import { deployQuote, shortReason } from '../deploy-quote.js';
import { costHTML } from './deploy-cost.js';
import { brFee, BR_LEVEL } from '../boss-raid.js';
import { toast } from './inventory-ui.js';
import { scavDeployHTML, bindScavBox } from '../scav.js';   // 略奪者として出撃 (scav run)
import { mountSquadPanel } from './squad-ui.js';   // 部隊編成 (src/squad.js)
import { bossRaidDeployHTML, bindBossRaidBox } from '../boss-raid.js';
import { weeklyOpsHTML, bindWeeklyOps, commitWeeklyChoice } from '../weekly-ops.js';   // 特殊ルール作戦 (週替わり)
import { briefingHTML } from './raid-briefing.js';   // 出撃前ブリーフィング (天候・推奨弾・ボス目撃情報)
import './map-select-polish.css';   // compact 2-column layout (loaded after ui.css overrides)
import { RAID_TIERS, RAID_TIER_ORDER } from '../high-rate.js';   // 作戦難度 ノーマル / 機密 / 極秘
import { uiNew } from './theme.js';
import { openSortie } from './sortie.js';
const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');   // ボスレイド (boss raid deploy)

const KEY = 'greyzone_map';
export function lastMap() {
  try { const v = localStorage.getItem(KEY); return MAPS[v] ? v : DEFAULT_MAP; } catch (e) { return DEFAULT_MAP; }
}
export function saveMap(id) { try { localStorage.setItem(KEY, id); } catch (e) { /* */ } }

const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Text inside the DEPLOY button (selected map, raid time). */
export function deployInfoHTML() {
  const m = mapMeta(lastMap());
  return `${esc(m.name)}<small>${esc(m.en)}</small>制限時間 ${mmss(m.time)}`;
}

// schematic previews (original, abstract)
const PREVIEW = {
  outskirts: `<svg viewBox="0 0 120 120" class="gz-ms-svg">
    <rect x="4" y="4" width="112" height="112" fill="#2f3429" stroke="#8a8a6a" stroke-dasharray="4 3"/>
    <circle cx="80" cy="54" r="14" fill="rgba(120,140,90,.45)"/><circle cx="40" cy="30" r="13" fill="rgba(120,140,90,.45)"/><circle cx="76" cy="90" r="11" fill="rgba(120,140,90,.4)"/>
    <path d="M100 12 L106 26 L103 40 L108 54" stroke="#4d7480" stroke-width="5" fill="none" stroke-linecap="round"/>
    <rect x="57" y="4" width="6" height="112" fill="#4a4a46"/><rect x="4" y="75" width="112" height="5" fill="#4a4a46"/>
    <rect x="44" y="52" width="32" height="16" fill="#5b5e55" stroke="#16171a"/><rect x="14" y="58" width="22" height="18" fill="#6c5040" opacity=".8"/>
    <rect x="16" y="14" width="16" height="16" fill="none" stroke="#8a8a6a"/><rect x="88" y="22" width="14" height="9" fill="#5b5e55"/>
    <circle cx="60" cy="6" r="3" fill="#8fbf5f"/><circle cx="6" cy="46" r="3" fill="#8fbf5f"/><circle cx="6" cy="94" r="3" fill="#8fbf5f"/><circle cx="114" cy="114" r="3" fill="#8fbf5f"/>
  </svg>`,
  facility: `<svg viewBox="0 0 120 120" class="gz-ms-svg">
    <rect x="4" y="4" width="112" height="112" fill="#33372f"/>
    <path d="M4 116 H116 V4" stroke="#9aa0a0" stroke-dasharray="2 2" fill="none"/><path d="M4 116 V4 H116" stroke="#9aa0a0" stroke-dasharray="2 2" fill="none"/>
    <rect x="4" y="3" width="112" height="3" fill="#6a6c66"/>
    <rect x="70" y="4" width="4" height="34" fill="none" stroke="#78aac8" stroke-dasharray="3 2"/>
    <rect x="41" y="35" width="38" height="19" fill="#5b5e55" stroke="#16171a" stroke-width="1.5"/>
    <path d="M41 45 H79 M51 35 V45 M60 35 V45 M70 35 V45 M49 45 V54 M57 45 V54 M63 45 V54 M71 45 V54" stroke="#16171a" stroke-width=".8"/>
    <rect x="44" y="54" width="4" height="11" fill="rgba(200,160,32,.45)"/>
    <rect x="58" y="54" width="4" height="62" fill="#4a4a46"/><rect x="6" y="80" width="108" height="4" fill="#4a4a46"/>
    <rect x="83" y="66" width="19" height="13" fill="#5b5e55" stroke="#16171a"/><rect x="11" y="33" width="15" height="12" fill="#6c5040" opacity=".8"/>
    <rect x="11" y="9" width="13" height="7" fill="#5b5e55"/><rect x="88" y="25" width="16" height="15" fill="none" stroke="#9aa0a0" stroke-dasharray="2 2"/>
    <rect x="12" y="88" width="20" height="18" fill="none" stroke="#8a7a50"/>
    <circle cx="9" cy="9" r="2" fill="#c8b070"/><circle cx="111" cy="9" r="2" fill="#c8b070"/><circle cx="9" cy="111" r="2" fill="#c8b070"/><circle cx="111" cy="111" r="2" fill="#c8b070"/>
    <circle cx="60" cy="116" r="3" fill="#8fbf5f"/><circle cx="116" cy="28" r="3" fill="#8fbf5f"/><circle cx="4" cy="92" r="3" fill="#8fbf5f"/>
    <circle cx="72" cy="6" r="3" fill="none" stroke="#e0b050" stroke-width="1.5"/><circle cx="60" cy="44" r="3" fill="none" stroke="#e0b050" stroke-width="1.5"/>
  </svg>`,
};

export const mapPreviewHTML = (id) => PREVIEW[id] || MAPS[id]?.preview || '';

function card(id, sel, lv) {
  const m = MAPS[id];
  const stars = '<i class="on">■</i>'.repeat(m.threat) + '<i>■</i>'.repeat(Math.max(0, 5 - m.threat));
  const under = lv != null && lv < m.level;
  const full = `<dl>
        <dt>推奨レベル</dt><dd>Lv.${m.level} 以上</dd>
        <dt>制限時間</dt><dd>${mmss(m.time)}</dd>
        <dt>区域の広さ</dt><dd>${esc(m.size)}</dd>
        <dt>戦闘距離</dt><dd>${esc(m.style)}</dd>
        <dt>脱出地点</dt><dd>${esc(m.exfil)}</dd>
        ${specialExtractInfoHTML(id)}<dt>空中補給</dt><dd>作戦中盤に一定確率で投下（高価値物資・争奪戦）</dd>
      </dl>`;
  const tmp = document.createElement('div'); tmp.innerHTML = full;
  const tip = [m.desc, ...[...tmp.querySelectorAll('dt')].map((dt) => `${dt.textContent}：${dt.nextElementSibling?.textContent || ''}`), `特徴：${m.features.join(' / ')}`].join('\n');
  return `<button class="gz-ms-card${id === sel ? ' sel' : ''}" data-map="${id}" title="${esc(tip)}">
    <div class="gz-ms-prev">${PREVIEW[id] || m.preview || ''}<span class="gz-ms-check">選択中</span></div>
    <div class="gz-ms-body">
      <div class="gz-ms-name"><b>${esc(m.name)}</b><em>${esc(m.en)}</em></div>
      <p>${esc(m.short || m.desc)}</p>
      <div class="gz-ms-facts"><span class="${under ? 'warn' : ''}">Lv.${m.level}+${under ? ' 未到達' : ''}</span><span>${mmss(m.time)}</span><span class="gz-ms-threat" title="危険度">${stars}</span></div>
      <div class="gz-ms-tags">${m.features.slice(0, 3).map((f) => `<span>${esc(f)}</span>`).join('')}</div>
    </div>
  </button>`;
}

// ---- 作戦難度 ノーマル / 機密 / 極秘 (high-rate.js RAID_TIERS): needs a minimum gear value (GEAR)
const TIER_KEY = 'greyzone_raid_tier';
let tierSel = (() => { try { return localStorage.getItem(TIER_KEY) || 'normal'; } catch (e) { return 'normal'; } })();
export const raidTier = (p) => { if (RAID_TIERS[tierSel]?.min > p.entryValue()) tierSel = 'normal'; return tierSel; };
export const setRaidTier = (id) => { if (!RAID_TIERS[id]) return; tierSel = id; try { localStorage.setItem(TIER_KEY, id); } catch (e) { /* */ } };
const gearValue = (game) => { try { return game.profile.entryValue(); } catch (e) { return 0; } };
export const TIER_NOTE = {
  normal: '通常の作戦。',
  kimitsu: 'レア度の高い物資が出やすく（ハイレート並み）、敵の装備も上質。ボスの体力 ×1.25（護衛 ×1.2）。',
  gokuhi: 'さらに高レアの物資・敵装備（機密の約2倍）。紫〜伝説の装備を着た敵が当たり前に出る。ボスの体力 ×1.5（護衛 ×1.4）。',
  zetsumitsu: 'ボス・護衛・傭兵は金の装甲と弾、ほかの敵は紫（たまに金）。狙い・反応・視界・体力も上。コンテナの中身が増える。ボスの体力 ×2（護衛 ×1.7）。赤い物資は極秘よりさらに出る。',
};
/** ランクマッチの切替: in the footer, so it is always in sight next to 出撃 (src/ranked.js). */
function rankedHTML(game) {
  if (!game?.profile) return '';
  const k = ranked(game.profile), rk = rankOf(k.rp), on = rankedOn();
  return `<div class="gz-ms-rk${on ? ' on' : ''}"><div class="gz-ms-rk-t"><b>ランクマッチ<em>RANKED</em></b><small>脱出・撃破・持ち帰りで増え、やられると参加費の分だけ減る（通常の出撃とボスレイド）</small></div>
    <div class="gz-ms-rk-n"><b style="color:${rk.color}">${rk.name}</b><small>${fmt(k.rp)} RP · 参加費 ${rk.fee || 'なし'}</small></div>
    <button class="gz-ms-rk-sw" role="switch" aria-checked="${on}" aria-label="ランクマッチ" data-ranked><i></i><span>${on ? 'オン' : 'オフ'}</span></button></div>`;
}
function tierHTML(game) {
  if (!game?.profile) return '';
  const gv = gearValue(game);
  if (RAID_TIERS[tierSel].min > gv) tierSel = 'normal';
  return `<div class="gz-ms-tier"><div class="gz-ms-tier-h">作戦難度<em>RAID TIER</em><span>現在の装備価値（武器・頭・胴・リグ・バッグ本体）₵ ${fmt(gv)}</span></div>
    <div class="gz-ms-tier-row">${RAID_TIER_ORDER.map((id) => {
      const T = RAID_TIERS[id], lock = T.min > gv;
      return `<button class="gz-ms-tbtn gz-ms-t-${id}${id === tierSel ? ' sel' : ''}${lock ? ' lock' : ''}" data-tier="${id}" ${lock ? 'disabled' : ''}>
        <b>${T.jp}</b><em>${T.en}</em><small>${T.min ? `装備価値 ₵${fmt(T.min)} 以上${lock ? `（あと ₵${fmt(T.min - gv)}）` : ''}` : '条件なし'}</small></button>`;
    }).join('')}</div>
    <div class="gz-ms-tier-note" title="${TIER_NOTE[tierSel]}">${TIER_NOTE[tierSel]}</div></div>`;
}

/** Show the dialog. Resolves with the chosen map id, or null when cancelled. */
export function openMapSelect(game, { sfx } = {}) {
  if (uiNew() && game?.profile) return openSortie(game, { sfx });   // 新しい出撃画面 (src/ui/sortie.js)。返す値と約束は同じ
  return new Promise((resolve) => {
    let sel = lastMap(); preloadMap(sel);
    let lv = null;
    try { lv = game?.profile ? playerLevel(game.profile) : null; } catch (e) { lv = null; }
    const ac = new AbortController();
    const wrap = document.createElement('div');
    wrap.className = 'gz-modal-wrap gz-ms-wrap';
    wrap.innerHTML = `<div class="gz-modal gz-ms" role="dialog" aria-label="作戦区域の選択">
      <div class="gz-modal-title">作戦区域の選択<em>SELECT AREA</em>${lv != null ? `<span class="gz-ms-lv">現在 Lv.${lv}</span>` : ''}</div>
      <div class="gz-ms-scroll">
        <div class="gz-ms-list">${MAP_ORDER.map((id) => card(id, sel, lv)).join('')}</div>
        <div data-bf-slot>${briefingHTML(game, sel, tierSel)}</div>
        ${weeklyOpsHTML(game, lv)}
        <div class="gz-ms-cols">
          <div class="gz-ms-col gz-ms-col-l">
            <div class="gz-ms-cond">${game?.raidOpts ? raidConditionsHTML(game.raidOpts) : ''}</div>
            ${tierHTML(game)}
            ${scavDeployHTML(game)}
            ${specialBoxHTML(game)}
            ${sinkBoxHTML(game)}
          </div>
          <div class="gz-ms-col gz-ms-col-r">
            <div data-sq-slot></div>
            ${bossRaidDeployHTML(game, sel)}
          </div>
        </div>
      </div>
      <div class="gz-ms-foot">
        ${ticketBoxHTML(game)}
        ${rankedHTML(game)}
        <div data-cost></div>
        <div class="gz-modal-btns"><button class="gz-btn" data-a="cancel">取消 / CANCEL</button><button class="gz-btn gz-btn-primary" data-a="ok">出撃 / DEPLOY</button></div>
      </div>
    </div>`;
    const refreshBf = () => { const el = wrap.querySelector('[data-bf-slot]'); if (el) el.innerHTML = briefingHTML(game, sel, tierSel); };
    const pick = (id) => {
      if (!MAPS[id] || id === sel) return;
      sel = id; preloadMap(id);
      wrap.querySelectorAll('.gz-ms-card').forEach((c) => c.classList.toggle('sel', c.dataset.map === id));
      bossBox?.refresh(id);
      wopsBox?.onMapChange(id);
      refreshBf();
      sfx?.('uiClick');
    };
    takeTicketChoice(); takeSpecialChoice(); resetSinkChoice();   // 前に開いた時の選択は残さない
    /** 費用の欄。通常の出撃の合計と、ボスレイドで挑む場合の合計を出す */
    const quote = (mode, extra = {}) => deployQuote(game.profile, { mode, map: sel, tier: raidTier(game.profile), ...sinkChoice(), ...extra });
    const bossTier = () => wrap.querySelector('[data-braid-box] [data-btier].sel')?.dataset.btier || 'normal';
    const costs = () => {
      const el = wrap.querySelector('[data-cost]'); if (!el || !game?.profile) return;
      let more = '';
      if (lv >= BR_LEVEL) { const b = quote('boss', { tier: bossTier() }); more = `<p class="dq">ボスレイドで挑む場合 合計 <b>₵${fmt(b.total)}</b>（うち参加費 ₵${fmt(brFee(sel, bossTier()))}）・出撃後 ₵${fmt(b.after)}${b.short ? ` <span class="dq-no">${shortReason(b)}</span>` : ''}</p>`; }
      const q = quote('normal'), why = shortReason(q);
      el.innerHTML = costHTML(q) + (why ? `<p class="dq dq-no">${why}</p>` : '') + more;
    };
    /** 払えるなら出撃。払えなければ理由と不足額を出して画面に残る */
    const deployAs = (mode, extra) => {
      const why = game?.profile ? shortReason(quote(mode, extra)) : '';
      if (!why) return done(sel);
      takeSpecialChoice(); if (game) { game.bossRaidPending = null; game.bossRaidTier = null; }
      sfx?.('uiError'); toast(why, 'warn');
    };
    const done = (v) => {
      ac.abort();
      wrap.remove();
      if (v) saveMap(v);
      commitWeeklyChoice(game, v ? wopsBox?.choice() : null);   // 特殊作戦 (src/weekly-ops.js); boss raid / scav runs clear it first
      if (game) game.rankedChoice = !!v && rankedOn();
      if (game) game.raidTierChoice = v && RAID_TIERS[tierSel].min <= gearValue(game) ? tierSel : 'normal';   // read by Game.startRaid
      // keep the header chips (time / weather) in sync with changes made here
      const box = document.querySelector('.gz-hideout [data-rc]');
      if (box && game?.raidOpts) { const t = document.createElement('div'); t.innerHTML = raidConditionsHTML(game.raidOpts); box.innerHTML = t.firstElementChild.innerHTML; }
      resolve(v);
    };
    wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    wrap.addEventListener('click', (e) => {
      const c = e.target.closest('[data-map]');
      if (c) { pick(c.dataset.map); return; }
      const rb = e.target.closest('[data-ranked]');
      if (rb) { const on = !rankedOn(); setRankedOn(on); rb.setAttribute('aria-checked', on); rb.querySelector('span').textContent = on ? 'オン' : 'オフ'; rb.closest('.gz-ms-rk').classList.toggle('on', on); sfx?.('uiClick'); return; }
      const tb = e.target.closest('[data-tier]');
      if (tb) {
        if (tb.disabled) return;
        tierSel = tb.dataset.tier; try { localStorage.setItem(TIER_KEY, tierSel); } catch (err) { /* */ }
        wrap.querySelectorAll('[data-tier]').forEach((x) => x.classList.toggle('sel', x === tb));
        const n = wrap.querySelector('.gz-ms-tier-note'); if (n) { n.textContent = TIER_NOTE[tierSel]; n.title = TIER_NOTE[tierSel]; }
        refreshBf();
        sfx?.('uiClick'); return;
      }
      if (hardClick(e.target)) { sfx?.('uiClick'); return; }
      if (sinkClick(e.target, sel, costs)) { sfx?.('uiClick'); costs(); return; }
      { const op = specialClick(e.target); if (op) { sfx?.('uiClick'); wopsBox?.clear(); pick(op.map); deployAs('ops', { special: op.id }); return; } }
      if (ticketClick(e.target)) { sfx?.('uiClick'); wopsBox?.clear(); done(sel); return; }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'bossraid') { sfx?.('uiClick'); const t = bossTier(); if (bossBox?.action(sel)) { wopsBox?.clear(); deployAs('boss', { tier: t }); } return; }
      if (a === 'scav' || a === 'scavskip') { sfx?.('uiClick'); if (scavBox?.action(a) === 'deploy') { wopsBox?.clear(); done(sel); } return; }
      if (a === 'ok') { sfx?.('uiClick'); deployAs('normal'); } else if (a === 'cancel' || e.target === wrap) done(null);
    }, { signal: ac.signal });
    wrap.addEventListener('dblclick', (e) => { const c = e.target.closest('[data-map]'); if (c) { pick(c.dataset.map); deployAs('normal'); } }, { signal: ac.signal });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(null); }
      else if (e.key === 'Enter') { const a = document.activeElement?.dataset?.a; if (a && a !== 'ok' && wrap.contains(document.activeElement)) return; e.preventDefault(); e.stopImmediatePropagation(); deployAs('normal'); }   // another button has the keyboard focus (取消 …) → that one
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const i = MAP_ORDER.indexOf(sel), d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
        pick(MAP_ORDER[(i + d + MAP_ORDER.length) % MAP_ORDER.length]);
      }
    }, { capture: true, signal: ac.signal });
    document.body.appendChild(wrap);
    if (game?.raidOpts) bindRaidConditions(wrap, game, { signal: ac.signal, sfx, onChange: () => refreshBf() });
    const scavBox = game?.profile ? bindScavBox(wrap, game, { signal: ac.signal }) : null;
    const wopsBox = game?.profile ? bindWeeklyOps(wrap, game, { pick, getMap: () => sel, signal: ac.signal, sfx }) : null;
    const bossBox = game?.profile ? bindBossRaidBox(wrap, game) : null;   // clears any stale boss-raid choice
    mountSquadPanel(wrap, game, { signal: ac.signal, sfx });   // 部隊編成: hire AI squadmates (src/ui/squad-ui.js)
    // 各欄の処理が済んだ後に費用を作り直す（護衛の欄はクリックを外へ伝えないので別に聞く）
    wrap.addEventListener('click', costs, { signal: ac.signal });
    wrap.querySelector('.sq-panel')?.addEventListener('click', costs, { signal: ac.signal });
    window.addEventListener('keyup', costs, { signal: ac.signal });   // 矢印で区域を変えた時
    costs();
    wrap.querySelector('[data-a="ok"]').focus();
  });
}
