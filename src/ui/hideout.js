// ============================================================
// GREYZONE — hideout (main menu): loadout, trader, record,
// settings, deploy and post-raid result screen.
// ============================================================
import { celebrateMaster } from './master-celebrate.js';
import { takeSinkChoice } from './sink-box.js';
import { buyAmount } from '../economy.js';
import { purchase, buyRoom, limitText } from '../econ-funds.js';
import { hpn, hpPool } from '../hp-scale.js';
import { rarityColor, rarityOf } from '../rarity.js';
import './ui.css';
import './hideout-polish.css';
import { ITEMS, CALIBERS, def } from '../items.js';
import { newItem, itemValue, sizeOf } from '../inventory.js';
import { InventoryUI, fmt, esc, toast, uiConfirm, itemInnerHTML, tooltipHTML } from './inventory-ui.js';
import { homeV2, PAGE } from './prep-home.js';
import { uiNew } from './theme.js';
import { touchMode } from '../touch-mode.js';
import { shellHTML, updateShell, shellClick, fitBody, mountNewButton } from './shell.js';   // 新しい外枠
import { mountHome, mountChara, homeClick, bindStage } from './home.js';
import { mountRebuy } from './rebuy.js';
import { itemIcon } from './icons.js';
import { mountSettingsUI, muteBtn } from './settings-ui.js';
import { prefs as gzPrefs } from '../settings.js';
import { mountBase } from './base-ui.js';
import { FACILITIES, RECIPES } from '../base.js';
import { insuranceDialog } from './insurance-ui.js';
import { deployQuote, shortReason } from '../deploy-quote.js';
import { fundsWarning, warningText, LOW_FUNDS } from '../sinks.js';
import { deployCheck } from './deploy-check.js';   // 防具の耐久・金庫の中身の警告
import { renderTasksTab, levelBadgeHTML, updateLevelBadge, resultProgressHTML } from './tasks-ui.js';
import { mountAchievements } from './goals-ui.js';   // 実績・称号 panel in the record tab
import { mountSeason, seasonOnShow } from './season-ui.js';   // season / leaderboard / mastery panels + end-of-season dialog
import { mountRaidConditions } from './raid-conditions.js';
import { weeklyDeployGate } from '../weekly-ops.js';   // 特殊作戦: block deploy with rule-breaking gear
import { gradeText } from '../weapon-stats.js';
import { partRecoil } from '../recoil-data.js';
import { openMapSelect, deployInfoHTML, lastMap } from './map-select.js';   // map select on DEPLOY (src/ui/map-select.js)
import { mapMeta } from '../maps/index.js';
import { takeRaidNews, shelfState } from '../collection.js';   // 図鑑の新規登録 / 展示できる持ち帰り品
import { openRaidDetail } from './raid-log-ui.js';
import { recordHTML as recordPageHTML, mountRecord, setRecordSub } from './record-ui.js';   // 記録 tab (sub-tabs, collection, per-map / per-boss stats)   // 持ち帰り履歴 (record tab)
import { mountMenuButton } from './title-menu.js';   // メインメニューへ戻るボタン
import { mountDuelButton } from './duel-ui.js';
import { mountRanking } from './online-rank.js';
import { onlineReady } from '../online/rank.js';
import { mountRangeButton } from './range-ui.js';   // 射撃場 button next to DEPLOY (src/ui/range-ui.js)
import { takeTicketChoice } from './ticket-box.js';
import { takeSpecialChoice, takeSpecialHard } from './special-box.js';
import { specialOp } from '../special-op.js';
import { RAID_TIERS } from '../high-rate.js';
import { TICKET, beginTicket, settleTicket, ticketTier, ensureTickets, refreshTickets, emergencyTicket } from '../tickets.js';
import { takeScavChoice, startScavRun } from '../scav.js';   // 略奪者として出撃 (scav run)
import { playerLevel } from '../progress.js';   // trader level locks (items with minLv)
import { marketTagHTML, mountMarketPanel } from '../market.js';   // daily market (相場の変動)
import { mountTraderTab, refreshTraderTab, traderBuy } from './traders-ui.js';   // multiple traders + loyalty (src/traders.js)
import * as H3D from '../hideout3d.js';
import { roomEnter, roomLeave, roomFocus } from '../hideout3d.js';   // 3D hideout room behind the UI (src/hideout3d.js)
import { boxKeyStats, boxCellsIn } from '../stash-box.js';   // stash boxes 倉庫拡張ボックス

const TABS = [
  ['loadout', '装備・倉庫', 'LOADOUT'],
  ['trader', '商人', 'TRADER'],
  ['tasks', '依頼', 'TASKS'],
  ['base', '拠点', 'BASE'],
  ['record', '記録', 'RECORD'],
  ['ranking', 'ランキング', 'RANKING'],
  ['settings', '設定', 'SETTINGS'],
];

const CATS = [
  ['weapon', '武器', 'WEAPONS', (d) => d.type === 'weapon'],
  ['melee', '近接', 'MELEE', (d) => d.type === 'melee' && !d.noTrade],
  ['ammo', '弾薬', 'AMMUNITION', (d) => d.type === 'ammo'],
  ['armor', '防具', 'PROTECTION', (d) => (d.type === 'armor' || d.type === 'helmet') && !d.noTrade],
  ['armrig', '防弾リグ', 'ARMORED RIGS', (d) => d.type === 'rig' && !!d.armorClass],
  ['backpack', 'バッグ・リグ', 'BAGS / RIGS', (d) => (d.type === 'backpack' || (d.type === 'rig' && !d.armorClass)) && !d.noTrade],
  ['mod', 'アタッチメント', 'ATTACHMENTS', (d) => d.type === 'mod'],
  ['med', '医薬品', 'MEDICAL', (d) => d.type === 'med'],
  ['material', '素材', 'MATERIALS', (d) => d.type === 'loot' && !d.bossOnly && !d.noTrade],
  ['key', '鍵', 'KEYS', (d) => (d.type === 'key' || d.type === 'case') && !d.noTrade],
  ['throwable', '投擲', 'THROWABLES', (d) => d.type === 'throwable'],
];

const MAP_NAME = '旧第七物流区画';
const MAP_EN = 'LOGISTICS ZONE 7';
const MODE_LABEL = { semi: '単発', auto: '連射', pump: 'ポンプ', burst: '点射', bolt: 'ボルト' };

export const buyPrice = (d) => buyAmount(Object.keys(ITEMS).find((k) => ITEMS[k] === d));
export const buyCount = (d) => (d.type === 'ammo' ? Math.max(1, Math.floor(d.stack / 2)) : 1);

export function keyStats(d) {
  const s = (k, v) => `<i>${k}</i>${v}`;
  switch (d.type) {
    case 'weapon': return [s('CAL', esc(CALIBERS[d.caliber])), s('MAG', d.mag), s('RPM', d.rpm), d.modes.map((m) => MODE_LABEL[m] || m).join('/'), gradeText(d)].filter(Boolean).join(' · ');
    case 'melee': return [s('SLASH', hpn(d.slash[0])), s(d.chop ? 'CHOP' : 'STAB', `${hpn(d.stab[0])}/${d.stab[1]}`), s('SPD', `${Math.round((d.spd || 1) * 100)}%`), s('REACH', `${(1.9 + (d.reach || 0)).toFixed(1)}m`)].join(' · ');
    case 'ammo': return [s('DMG', d.pellets ? `${hpn(d.dmg)}×${d.pellets}` : hpn(d.dmg)), s('LV', 'Lv' + (rarityOf(d) + 1)), s('PACK', `×${buyCount(d)}`), d.tag ? esc(d.tag) : ''].filter(Boolean).join(' · ');
    case 'armor': case 'helmet': return [s('LV', 'Lv' + (rarityOf(d) + 1)), s('DUR', d.maxDur), d.speed ? s('SPD', `${Math.round(d.speed * 100)}%`) : (d.type === 'helmet' ? 'HEADWEAR' : 'BODY')].join(' · ');
    case 'mod': return [s('SLOT', { sight: 'サイト', muzzle: 'マズル', barrel: 'バレル', grip: 'フォアグリップ', pgrip: 'グリップ', mag: 'マガジン', stock: 'ストック', tactical: 'タクティカル' }[d.slot]), d.ergo ? s('操作速度', `${d.ergo > 0 ? '+' : ''}${d.ergo}`) : '', d.hip ? s('HIP', `${Math.round((d.hip - 1) * 100)}%`) : '', d.light ? 'ライト' : '', d.laser ? 'レーザー' : '', d.recoil || d.recoilV ? s('RECOIL', `${Math.round((partRecoil(Object.keys(ITEMS).find((k) => ITEMS[k] === d), d)[0] - 1) * 100)}%`) : '', d.magAdd ? s('MAG', `+${d.magAdd}`) : '', d.adsZoom ? s('ZOOM', `${(d.scope ? d.adsZoom * 1.6 : d.adsZoom).toFixed(1)}x`) : '', d.suppressed ? '消音' : ''].filter(Boolean).join(' · ');
    case 'rig': return [d.pouches ? s('POUCH', `${d.pouches.length}`) : s('GRID', `${d.gw}×${d.gh}`), s('CAP', `${d.pouches ? d.pouches.reduce((n, q) => n + q[2] * q[3], 0) : d.gw * d.gh}マス`), d.armorClass ? s('LV', 'Lv' + (rarityOf(d) + 1)) : 'RIG', d.speed ? s('SPD', `${Math.round(d.speed * 100)}%`) : ''].filter(Boolean).join(' · ');
    case 'backpack': return [s('GRID', `${d.gw}×${d.gh}`), s('CAP', `${d.gw * d.gh}マス`), s('SIZE', `${d.w}×${d.h}`), d.speed ? s('SPD', `${Math.round(d.speed * 100)}%`) : ''].filter(Boolean).join(' · ');
    case 'throwable': return { frag: [s('BLAST', hpn(d.blast)), s('RADIUS', `${d.blastR}m`), s('FUSE', `${d.fuse}s`)], smoke: [s('SMOKE', `${d.smokeDur}s`), s('RADIUS', `${d.smokeR}m`), '視線遮断'], flash: [s('BLIND', '〜5s'), s('RADIUS', `${d.flashR}m`), s('FUSE', `${d.fuse}s`)], knife: [s('DMG', hpn(d.dmg)), s('STACK', d.stack), '回収可'] }[d.kind].join(' · ');
    case 'case': return [s('SLOTS', `${d.gw * d.gh}枠`), s('SIZE', `${d.w}×${d.h}`), '鍵・カードは1枠'].join(' · ');
    case 'box': return boxKeyStats(d);   // stash boxes (stash-box.js)
    case 'key': return [s('OPENS', esc(d.opensName || '')), esc(d.area || ''), s('USES', d.uses), d.card ? 'キーカード' : '物理鍵'].join(' · ');
    case 'med': return [d.heal ? s('HP', hpPool(d.heal)) : '', d.stopBleed ? '止血' : '', d.restore ? '骨折を治す' : '', d.painkiller ? `鎮痛 ${d.painkiller}s` : '', d.fxTag ? s('FX', esc(d.fxTag)) : '', s('TIME', `${d.useTime}s`)].filter(Boolean).join(' · ');
    case 'loot': {
      const use = new Set();
      for (const f of FACILITIES) for (const L of f.levels) if (L.items?.some(([id]) => ITEMS[id] === d)) use.add(f.name);
      if (RECIPES.some((r) => r.items.some(([id]) => ITEMS[id] === d))) use.add('作業台の製作');
      return [s('SIZE', `${d.w}×${d.h}`), use.size ? s('USE', esc([...use].slice(0, 3).join('・') + (use.size > 3 ? ' ほか' : ''))) : '換金用'].join(' · ');
    }
    default: return '';
  }
}

const mmss = (t) => {
  t = Math.max(0, Math.round(t || 0));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

// ============================================================
export class Hideout {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.tab = uiNew() ? 'home' : 'loadout';
    this.cat = 'all';
    this.ac = null;
    this.mode = null; // 'menu' | 'result'
    this.busy = false;
    const audio = { sfx: (n) => { try { this.game.audio?.sfx?.(n); } catch (e) { /* optional */ } } };
    this.audio = audio;
    const common = { audio, onChange: () => this.onInvChange() };
    this.invLoadout = new InventoryUI(document.createElement('div'), { ...common, view: 'loadout', goTab: (t) => this.setTab(t) });
    this.invTrader = new InventoryUI(document.createElement('div'), { ...common, view: 'trader', onSell: () => this.refreshCatalog() });
  }

  get profile() { return this.game.profile; }
  sfx(n) { this.audio.sfx(n); }

  // ---------------------------------------------------------- public API
  show() {
    this.mode = 'menu';
    if (celebrateMaster(this.profile, (n) => this.sfx(n))) this.game.saveProfile?.();
    this.renderShell();
    this.setTab(this.tab, true);
    seasonOnShow(this);   // season rollover / end-of-season choice (src/ui/season-ui.js)
  }

  hide() {
    this.invLoadout.close();
    this.invTrader.close();
    this.ac?.abort();
    this.ac = null;
    this.mode = null;
    this.root.innerHTML = '';
    this.root.style.display = 'none';
    roomLeave();   // dispose the 3D room (src/hideout3d.js)
  }

  showResult(result = {}) {
    this.mode = 'result';
    if (celebrateMaster(this.profile, (n) => this.sfx(n))) this.game.saveProfile?.();
    this.renderShell(true);
    const body = this.root.querySelector('[data-body]');
    body.innerHTML = this.resultHTML(result);
    this.countUpResult(body);   // マッチ結果の数字もロビーの資金と同じく増えていく
    mountRebuy(this, body, result);   // 死亡前の装備の買い直し
    const st = result.status;
    this.sfx(st === 'survived' ? 'buy' : 'uiClick');
  }

  // ---------------------------------------------------------- shell
  renderShell(resultMode = false) {
    this.invLoadout.close();
    this.invTrader.close();
    this.ac?.abort();
    this.ac = new AbortController();
    const sig = { signal: this.ac.signal };
    this.root.style.display = 'block';
    this.root.innerHTML = uiNew() ? shellHTML(this, resultMode) : `<div class="gz-hideout${resultMode ? ' gz-hd-result' : ''}">
      <header class="gz-hd-header">
        <div class="gz-logo"><b>GREY<i>ZONE</i></b><span>灰域脱出</span></div>
        <nav class="gz-tabs" ${resultMode ? 'style="visibility:hidden"' : ''}>
          ${TABS.filter(([k]) => k !== 'ranking' || onlineReady()).map(([k, jp, en]) => `<button class="gz-tab" data-tab="${k}"><b>${jp}</b><em>${en}</em></button>`).join('')}
        </nav>
        <div class="gz-hd-right">
          ${levelBadgeHTML(this.profile)}
          <div class="gz-money gz-gear"><span>装備価値 GEAR</span><b data-gear>₵ 0</b></div>
          <div class="gz-money" data-money-box><span>資金 FUNDS</span><b data-money>₵ 0</b></div>
          ${resultMode ? '' : `<button class="gz-deploy" data-deploy>
            <div class="gz-deploy-main"><b>出撃</b><em>DEPLOY</em></div>
            <div class="gz-deploy-info">${deployInfoHTML()}</div>
          </button>`}
        </div>
      </header>
      <main class="gz-hd-body" data-body></main>
      <footer class="gz-hd-foot"><span></span><span data-foot></span></footer>
    </div>`;
    this.root.addEventListener('click', (e) => this.onClick(e), sig);
    this.root.addEventListener('input', (e) => this.onInput(e), sig);
    this.root.addEventListener('pointerover', (e) => {
      const el = e.target.closest?.('.u-nav button, .u-btn, .gz-tab, .gz-btn, .gz-deploy, .gz-cat-row, .gz-cat-tab, .gz-seg button');
      if (el && !el.contains(e.relatedTarget)) this.sfx('uiHover');
    }, sig);
    window.addEventListener('resize', () => { if (uiNew()) fitBody(this); this.refreshInventories(); }, sig);
    this.updateHeader();
    mountRaidConditions(this);   // time of day / weather picker next to DEPLOY (src/ui/raid-conditions.js)
    if (uiNew()) { bindStage(this, sig); fitBody(this); } else if (!resultMode) mountNewButton(this);
    if (!resultMode && !uiNew()) mountRangeButton(this);   // shooting range (src/ui/range-ui.js)
    if (!resultMode && !uiNew()) mountDuelButton(this);   // online duel (src/ui/duel-ui.js)
    if (!resultMode && !uiNew()) mountMenuButton(this);   // メインメニュー (src/ui/title-menu.js)
    // 3D room behind the shell (src/hideout3d.js); after a raid the result sheet is shown first, then the room is put together
    if (resultMode && !this.game?.room3d) setTimeout(() => { if (this.root.style.display !== 'none' && !this.game?.room3d && this.game?.state === 'menu') roomEnter(this); }, 80); else roomEnter(this);
  }

  /** Result screen: numbers marked data-count roll up from 0 (same easing as the funds counter). */
  countUpResult(body) {
    const els = [...body.querySelectorAll('[data-count]')].filter((el) => +el.dataset.count > 0);
    if (!els.length) return;
    const t0 = performance.now() + 250;
    const step = (now) => {
      let live = false;
      for (const el of els) {
        if (!el.isConnected) continue;
        const to = +el.dataset.count, dur = Math.min(2200, 650 + Math.log10(1 + to) * 230);
        const k = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
        el.textContent = `${el.dataset.pre || ''}${fmt(Math.round(to * e))}`;
        el.classList.toggle('gz-counting', k < 1);
        if (k < 1) live = true;
      }
      if (live) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /** Funds counter: a rise counts up (easing out, longer for bigger sums) with a "+₵" pop; a drop is instant. */
  tickMoney(m, target, flash = false) {
    const box = this.root.querySelector('[data-money-box]');
    const from = this._moneyShown;
    const set = (v) => { m.textContent = `₵ ${fmt(Math.round(v))}`; };
    if (from == null || target <= from || !box || !box.isConnected) {
      cancelAnimationFrame(this._moneyRaf); this._moneyShown = target; set(target);
      if (flash && from != null && target !== from && box) { box.classList.remove('gz-flash'); void box.offsetWidth; box.classList.add('gz-flash'); }
      return;
    }
    if (this._moneyTo === target && this._moneyRaf) return;   // already counting to this value
    cancelAnimationFrame(this._moneyRaf);
    const start = from, diff = target - start, t0 = performance.now();
    const dur = Math.min(2200, 650 + Math.log10(1 + diff) * 230);   // ₵1k ≈ 1.3 s · ₵1M ≈ 2 s
    this._moneyTo = target;
    box.classList.add('gz-counting');
    const pop = document.createElement('i');
    pop.className = 'gz-money-pop'; pop.textContent = `+₵ ${fmt(diff)}`;
    box.appendChild(pop); setTimeout(() => pop.remove(), 1800);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      this._moneyShown = start + diff * e; set(this._moneyShown);
      if (k < 1) this._moneyRaf = requestAnimationFrame(step);
      else { this._moneyShown = target; this._moneyRaf = 0; this._moneyTo = null; box.classList.remove('gz-counting'); this.sfx?.('uiClick'); }
    };
    this._moneyRaf = requestAnimationFrame(step);
  }

  updateHeader(flash = false) {
    const p = this.profile;
    if (!p) return;
    const m = this.root.querySelector('[data-money]');
    if (m) this.tickMoney(m, p.money, flash);
    if (uiNew()) { updateShell(this); if (this.mode === 'menu' && (this.tab === 'home' || this.tab === 'chara')) this._home?.(); }
    const g = this.root.querySelector('[data-gear]');
    if (g && !uiNew()) g.textContent = `₵ ${fmt(p.gearValue())}`;
    updateLevelBadge(this.root, p);
    const f = this.root.querySelector('[data-foot]');
    if (f) {
      const used = p.stash.items.reduce((s, it) => { const z = sizeOf(it); return s + z.w * z.h; }, 0);
      const bx = boxCellsIn(p.stash);   // stash boxes: cells used / total inside them
      f.textContent = `${uiNew() ? '倉庫' : 'STASH'} ${used} / ${p.stash.w * p.stash.h} マス使用${bx.cap ? ` · ボックス内 ${bx.used} / ${bx.cap} マス` : ''} · 倉庫価値 ₵ ${fmt(p.stash.value())}`;
    }
  }

  onInvChange() {
    celebrateMaster(this.profile, (n) => this.sfx(n));
    try { this.game.saveProfile?.(); } catch (e) { console.error(e); }
    this.updateHeader(true);
    if (this.tab === 'trader') this.refreshCatalog();
  }

  refreshInventories() {
    if (this.invLoadout.isOpen) this.invLoadout.refresh();
    if (this.invTrader.isOpen) this.invTrader.refresh();
  }

  setTab(tab, force = false) {
    if (this.mode !== 'menu') return;
    if (tab === this.tab && !force) return;
    if (!uiNew()) tab = { home: 'loadout', gear: 'loadout', prep: 'loadout', chara: 'loadout', coll: 'record' }[tab] || tab; else if (tab === 'prep' && touchMode) tab = 'loadout';
    this.tab = tab; this._home = null; PAGE.prep = tab === 'prep'; this.invLoadout.layout = tab === 'gear' ? 'gear' : null; if (uiNew()) fitBody(this);
    this.invLoadout.close();
    this.invTrader.close();
    this.root.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('gz-active', b.dataset.tab === tab || (tab === 'prep' && b.dataset.tab === 'gear')));
    const body = this.root.querySelector('[data-body]');
    const p = this.profile;
    if (tab === 'home') mountHome(this, body); else if (tab === 'chara') mountChara(this, body);
    else if (tab === 'loadout' || tab === 'gear' || tab === 'prep') {
      body.innerHTML = '<div class="gz-loadout" data-inv></div>';
      this.invLoadout.root = body.querySelector('[data-inv]');
      this.invLoadout.open({ profile: p, mode: 'stash', view: 'loadout' });
    } else if (tab === 'trader') {
      mountTraderTab(this, body);   // trader selector + loyalty + catalog + stash (src/ui/traders-ui.js)
    } else if (tab === 'tasks') {
      renderTasksTab(this, body);
    } else if (tab === 'record' || tab === 'coll') {
      if (uiNew()) setRecordSub(tab === 'coll' ? 'coll' : 'overview');
      body.innerHTML = this.recordHTML();
      mountRecord(body, this);
      mountAchievements(body, this);
      mountSeason(body.querySelector('[data-rec-season]') || body, this);   // src/ui/season-ui.js
    } else if (tab === 'ranking') {
      mountRanking(body, this);   // src/ui/online-rank.js
    } else if (tab === 'settings') {
      body.innerHTML = this.settingsHTML();
      mountSettingsUI(body, this.game, (n) => this.sfx(n));   // aim / audio / key bindings (settings-ui.js)
    } else if (tab === 'base') {
      mountBase(body, this);
    }
    roomFocus({ coll: 'record', prep: 'loadout' }[tab] || tab);   // 3D room camera (src/hideout3d.js)
    document.body.classList.toggle('ph2-on', (tab === 'loadout' || tab === 'prep') && homeV2() && this.invLoadout._ph2 !== 'stash');   // its own 出撃 button (prep-home.js)
    this.updateHeader();
  }

  // ---------------------------------------------------------- trader
  renderCatalog() {
    if (this.root.querySelector('[data-tr-root]')) { refreshTraderTab(this); return; }   // multi-trader tab (traders-ui.js)
    const tabsEl = this.root.querySelector('[data-cat-tabs]');
    const listEl = this.root.querySelector('[data-cat-list]');
    if (!tabsEl || !listEl) return;
    tabsEl.innerHTML = [['all', 'すべて', 'ALL'], ...CATS].map(([k, jp, en]) =>
      `<button class="gz-cat-tab${this.cat === k ? ' gz-active' : ''}" data-cat="${k}">${jp}<em>${en}</em></button>`).join('');
    const scroll = listEl.scrollTop;
    const money = this.profile.money, lv = playerLevel(this.profile);
    listEl.innerHTML = CATS.filter(([k]) => this.cat === 'all' || this.cat === k).map(([k, jp, en, pred]) => {
      const rows = Object.entries(ITEMS).filter(([, d]) => pred(d) && !d.retired).map(([id, d]) => {
        const n = buyCount(d);
        const price = buyPrice(d) * n;
        const locked = (d.minLv || 0) > lv;   // trader only sells to operators of a high enough level
        return `<div class="gz-cat-row${price > money ? ' gz-poor' : ''}${locked ? ' gz-cat-locked' : ''}" data-buy="${id}" data-price="${price}" style="--tint:${rarityColor(d)}">
          <div class="gz-cat-icon">${itemIcon(d)}</div>
          <div class="gz-cat-name"><b>${esc(d.name)}${n > 1 ? ` <small style="color:var(--gz-dim)">×${n}</small>` : ''}</b><span>${keyStats(d)}</span></div>
          <div class="gz-cat-price">${marketTagHTML(id, { compact: true })}₵ ${fmt(price)}${n > 1 ? `<small>₵ ${fmt(buyPrice(d))} / 発</small>` : `<small>${d.w}×${d.h}</small>`}</div>
          ${locked ? `<button class="gz-btn" disabled title="レベル${d.minLv}で解放">Lv.${d.minLv} 解放</button>` : d.type === 'melee' && this.profile.melee.owned.includes(id) ? '<button class="gz-btn" disabled>所持済 OWNED</button>' : `<button class="gz-btn" data-buy-btn="${id}">購入 BUY</button>`}
        </div>`;
      }).join('');
      return `<div class="gz-cat-group"><h4>${jp}<em>${en}</em></h4>${rows}</div>`;
    }).join('');
    listEl.scrollTop = scroll;
  }

  refreshCatalog() {
    if (this.root.querySelector('[data-tr-root]')) { refreshTraderTab(this); return; }
    const money = this.profile.money;
    this.root.querySelectorAll('[data-buy]').forEach((row) => row.classList.toggle('gz-poor', +row.dataset.price > money));
  }

  buy(id, tid = null) {
    return traderBuy(this, id, tid || this.trader);   // trader / loyalty aware (src/ui/traders-ui.js); legacy body below unused
  }

  buyLegacy(id) {
    const d = ITEMS[id];
    const p = this.profile;
    if (!d || !p) return;
    const n = buyCount(d);
    const price = buyPrice(d) * n;
    if ((d.minLv || 0) > playerLevel(p)) { toast(`レベル${d.minLv}で購入可能になる`, 'warn'); this.sfx('uiClick'); return; }
    if (p.money < price) { toast('資金が足りない', 'warn'); this.sfx('uiClick'); return; }
    if (buyRoom(p, id) < n) { toast(limitText(id), 'warn'); this.sfx('uiClick'); return; }
    if (d.type === 'melee') {   // melee weapons are unlocks, not stash items
      if (p.melee.owned.includes(id)) { toast('すでに所持している', 'warn'); return; }
      purchase(p, { id, cost: price }); p.melee.owned.push(id); p.melee.sel = id;
      this.sfx('buy');
      toast(`${d.name} を入手・装備  −₵ ${fmt(price)}`, 'good');
      this.invTrader.refresh(); this.renderCatalog(); this.onInvChange();
      return;
    }
    const it = newItem(id, { count: n });
    if (d.type === 'weapon') it.loaded = 0;
    const grid = p.stash;
    const snap = grid.items.filter((o) => o.id === it.id).map((o) => [o, o.count]);
    if (!grid.autoAdd(it)) {
      for (const [o, c] of snap) o.count = c;
      toast('倉庫に空きがない', 'warn');
      this.sfx('uiClick');
      return;
    }
    purchase(p, { id, n, cost: price });
    this.sfx('buy');
    toast(`${d.name}${n > 1 ? ` ×${n}` : ''} を購入  −₵ ${fmt(price)}`, 'good');
    if (d.type === 'ammo') { this.invTrader.profile ??= p; this.invTrader.mode ??= 'stash'; this.invTrader.autoReloadFor(id); }   // bought ammo → reload equipped guns of that caliber
    this.invTrader.refresh();
    this.onInvChange();
  }

  // ---------------------------------------------------------- record
  recordHTML() { return recordPageHTML(this.profile); }   // src/ui/record-ui.js

  // ---------------------------------------------------------- settings
  settingsHTML() {
    const st = this.game.settings || {};
    const sens = st.sens ?? 1, vol = st.vol ?? 0.8, q = st.quality || 'medium';
    const pct = (v, a, b) => `${((v - a) / (b - a)) * 100}%`;
    return `<div class="gz-settings">
      <div class="gz-rec-head"><b>設定</b><em>SETTINGS</em><span>変更は即時に反映・保存される</span></div>
      <div class="gz-set-row"><label><b>マウス感度</b><em>MOUSE SENSITIVITY</em></label>
        <input class="gz-range" type="range" min="0.2" max="3" step="0.05" value="${sens}" data-set="sens" style="--p:${pct(sens, 0.2, 3)}">
        <output data-out="sens">${(+sens).toFixed(2)}</output></div>
      <div class="gz-set-row gz-vol-row${gzPrefs.mutes?.vol ? ' gz-row-muted' : ''}"><label><b>音量（全体）</b><em>MASTER VOLUME</em></label>
        <input class="gz-range" type="range" min="0" max="1" step="0.05" value="${vol}" data-set="vol" style="--p:${pct(vol, 0, 1)}">
        <output data-out="vol">${Math.round(vol * 100)}%</output>${muteBtn('vol')}</div>
      <div class="gz-set-row"><label><b>描画品質</b><em>GRAPHICS QUALITY</em></label>
        <div class="gz-seg" data-quality>${[['low', '低', 'LOW'], ['medium', '中', 'MEDIUM'], ['high', '高', 'HIGH']].map(([k, jp, en]) =>
          `<button class="${q === k ? 'gz-active' : ''}" data-q="${k}">${jp}<em>${en}</em></button>`).join('')}</div>
        <output>${q.toUpperCase()}</output></div>
      <div class="gz-set-keys">
        <span><kbd>Tab</kbd>インベントリ</span><span><kbd>R</kbd>ドラッグ中に回転</span><span><kbd>F</kbd> / <kbd>Shift</kbd>+クリック 素早く移動</span>
        <span><kbd>Ctrl</kbd>+クリック 売却（商人）</span><span><kbd>右</kbd>クリック メニュー</span><span><kbd>Esc</kbd>閉じる</span>
      </div>
      <div class="gz-set-danger"><div><b>データ初期化</b><em class="gz-ph-en" style="margin-left:8px">RESET PROFILE</em>
        <span>資金・倉庫・装備・記録をすべて初期状態に戻す。取り消し不可。</span></div>
        <button class="gz-btn gz-btn-danger" data-reset>初期化 / RESET</button></div>
    </div>`;
  }

  applySettings() {
    try { this.game.applySettings?.(this.game.settings); } catch (e) { console.error(e); }
  }

  onInput(e, scope = this.root) {
    const el = e.target.closest('[data-set]');
    if (!el) return;
    const key = el.dataset.set;
    const v = parseFloat(el.value);
    if (!this.game.settings) this.game.settings = {};
    this.game.settings[key] = v;
    const min = +el.min, max = +el.max;
    el.style.setProperty('--p', `${((v - min) / (max - min)) * 100}%`);
    const out = scope.querySelector(`[data-out="${key}"]`);
    if (out) out.textContent = key === 'vol' ? `${Math.round(v * 100)}%` : v.toFixed(2);
    this.applySettings();
  }

  // ---------------------------------------------------------- result
  /** 図鑑に新規登録 / 展示できる赤アイテムを持ち帰った（何もなければ空） */
  resultNewsHTML() {
    let n; try { n = takeRaidNews(); } catch (e) { return ''; }
    const ico = (id) => { try { return itemIcon(id); } catch (e) { return ''; } };
    let out = '';
    if (n.fresh.length) {
      const shown = n.fresh.slice(0, 8), more = n.fresh.length - shown.length;
      out += `<div class="gz-res-news"><b>図鑑に新規登録 ${n.fresh.length}件</b><span class="gz-rn-ico">${shown.map((id) => `<i title="${esc(ITEMS[id]?.name || id)}" style="--tint:${rarityColor(ITEMS[id] || {})}">${ico(id)}</i>`).join('')}</span>${more > 0 ? `<small>ほか ${more}件</small>` : ''}</div>`;
    }
    if (n.shown.length) {
      const rows = n.shown.map((id) => {
        const st = shelfState(this.profile, id);
        const txt = st.max ? '展示 最大' : st.firNeeded ? '展示 Lv0 → 飾れる' : st.toNext <= 1 ? `展示 Lv${st.lv} → 飾れる` : `あと ${st.toNext}個で Lv${st.lv + 1}`;
        return `<span class="gz-rn-row"><i style="--tint:${rarityColor(ITEMS[id] || {})}">${ico(id)}</i>${esc(ITEMS[id]?.name || id)} — <em>${txt}</em></span>`;
      }).join('');
      out += `<div class="gz-res-news gz-rn-disp"><b>展示できる赤アイテムを持ち帰った</b><div class="gz-rn-list">${rows}</div><button class="gz-btn" type="button" data-res-coll>コレクションルームへ</button></div>`;
    }
    return out;
  }

  resultHTML(r) {
    const status = r.status || 'mia';
    const S = {
      survived: ['脱出成功', 'EXTRACTED', '#8fbf5f'],
      killed: ['戦死', 'KILLED IN ACTION', '#c9483b'],
      mia: ['行方不明', 'MISSING IN ACTION', '#d9a441'],
    }[status] || ['作戦終了', 'RAID ENDED', '#d9a441'];
    let sub;
    if (status === 'survived') sub = `脱出地点 <b>${esc(r.extractName || '不明')}</b> から帰還した。持ち帰った物資はバッグ・ポケットに入っている。`;
    else if (status === 'killed') sub = `死因: <b>${esc(r.killedBy || '不明')}</b> ・ 装備は失われた。セキュアポーチの中身のみ回収。`;
    else sub = `${r.killedBy === '作戦放棄' ? '作戦を放棄した。' : '制限時間内に脱出できなかった。'}装備は失われた。セキュアポーチの中身のみ回収。`;
    const found = Array.isArray(r.foundItems) ? r.foundItems : [];
    const foundVal = found.reduce((s, it) => s + (it && def(it) ? itemValue(it) : 0), 0);
    const ok = status === 'survived';
    const tiles = found.filter((it) => it && def(it)).map((it, i) => {
      const d = def(it);
      return `<div class="gz-item gz-t-${d.type}" title="${esc(d.name)} — ₵ ${fmt(itemValue(it))}" style="--w:${d.w};--h:${d.h};--iw:${d.w};--ih:${d.h};--tint:${rarityColor(d)};animation-delay:${Math.min(i, 30) * 40}ms">${itemInnerHTML(it, { rot: false })}</div>`;
    }).join('');
    return `<div class="gz-result"><div class="gz-res-card" style="--rc:${S[2]}">
      <div class="gz-res-banner">
        <div class="gz-res-status">${S[0]}<em>${S[1]}</em></div>
        <div class="gz-res-sub">${sub}</div>
      </div>
      <div class="gz-res-stats">
        <div class="gz-res-stat"><span>生存時間<em>TIME</em></span><b>${mmss(r.time)}</b></div>
        <div class="gz-res-stat"><span>撃破<em>KILLS</em></span><b>${fmt(r.kills || 0)}</b></div>
        <div class="gz-res-stat ${(r.net ?? 0) >= 0 ? 'gz-hi' : 'gz-neg'}"><span>今回の純益<em>NET（売値）</em></span><b ${r.net >= 0 ? `data-count="${r.net}" data-pre="+₵ "` : ''}>${r.net == null ? '—' : `${r.net >= 0 ? '+' : '−'}₵ ${fmt(Math.abs(r.net))}`}</b></div>
        <div class="gz-res-stat"><span>経験値<em>EXPERIENCE</em></span><b ${r.xp != null ? `data-count="${r.xp}" data-pre="+"` : ''}>${r.xp != null ? `+${fmt(r.xp)}` : '—'}</b></div>
      </div>
      ${resultProgressHTML(r.progress)}
      ${this.resultNewsHTML()}
      <div class="gz-res-ledger">
        <div><span>持ち込み評価額<em>BROUGHT IN</em></span><b>₵ ${fmt(r.startValue || 0)}</b></div>
        <i>→</i>
        <div><span>未売却評価額<em>UNSOLD VALUE</em></span><b data-count="${r.endValue || 0}" data-pre="₵ ">₵ ${fmt(r.endValue || 0)}</b></div>
        <div class="gz-led-note"><span>うち発見物<em>FOUND</em></span><b>₵ ${fmt(r.foundValue || 0)}</b><small>評価額は売るまで収入にならない。収支は下の内訳（売値）</small></div>
      </div>
      ${r.routeImg ? `<div class="gz-res-route">
        <h4>移動経路<em>ROUTE</em><span><i class="rr-line"></i>移動経路 <i class="rr-sp"></i>降下地点 <i class="rr-kill"></i>撃破 <i class="rr-head"></i>ヘッドショット ${ok ? '<i class="rr-ok"></i>脱出地点' : '<i class="rr-dead"></i>死亡・消息不明地点'}</span></h4>
        <img src="${r.routeImg}" alt="移動経路">
      </div>` : ''}
      <div class="gz-res-found">
        <h4>発見した物資<em>FOUND IN RAID</em><span>${found.length ? `${found.length} 点 · ₵ ${fmt(foundVal)}` : ''}</span></h4>
        ${tiles ? `<div class="gz-res-items">${tiles}</div>` : `<div class="gz-res-none">${ok ? '持ち帰った発見物はない。' : '持ち帰れた発見物はない。'}</div>`}
      </div>
      <div class="gz-res-foot"><button class="gz-btn gz-btn-primary" data-return>拠点へ戻る / RETURN TO HIDEOUT</button></div>
    </div></div>`;
  }

  // ---------------------------------------------------------- events
  async onClick(e, scope = this.root) {
    const t = e.target;
    if (shellClick(this, e) || (uiNew() && scope === this.root && homeClick(this, e))) return;
    const tab = t.closest('[data-tab]');
    if (tab) { this.sfx('uiClick'); this.setTab(tab.dataset.tab); return; }
    { const rl = t.closest('[data-rl]'); if (rl) { this.sfx?.('uiClick'); openRaidDetail(this.root, this.profile, +rl.dataset.rl); return; } }   // 持ち帰り履歴 → detail sheet
    if (t.closest('[data-deploy]')) { this.deploy(); return; }
    if (t.closest('[data-res-coll]')) {
      this.sfx('uiClick'); this.tab = 'record'; this.show();
      if (!H3D.roomCollection?.(true)) toast('コレクションルームは部屋の 3D 表示がオフのときは使えない（設定）', 'info');
      return;
    }
    if (t.closest('[data-return]')) { this.sfx('uiClick'); this.tab = uiNew() ? 'home' : 'loadout'; this.show(); return; }
    const cat = t.closest('[data-cat]');
    if (cat) { this.sfx('uiClick'); this.cat = cat.dataset.cat; this.renderCatalog(); return; }
    const buy = t.closest('[data-buy]');
    if (buy) { this.buy(buy.dataset.buy); return; }
    const q = t.closest('[data-q]');
    if (q) {
      if (!this.game.settings) this.game.settings = {};
      this.game.settings.quality = q.dataset.q;
      scope.querySelectorAll('[data-q]').forEach((b) => b.classList.toggle('gz-active', b === q));
      const out = q.closest('.gz-set-row').querySelector('output');
      if (out) out.textContent = q.dataset.q.toUpperCase();
      this.sfx('uiClick');
      this.applySettings();
      return;
    }
    if (t.closest('[data-reset]')) {
      this.sfx('uiClick');
      const ok = await uiConfirm('すべてのデータを初期化しますか？', { title: 'データ初期化', titleEn: 'RESET PROFILE', ok: '初期化 / RESET', danger: true, sub: '資金・倉庫・装備・記録が初期状態に戻ります。' });
      if (!ok) return;
      try { await this.game.resetProfile?.(); } catch (err) { console.error(err); }
      toast('データを初期化した', 'info');
      if (this.mode === 'menu') { this.setTab(this.tab, true); this.updateHeader(); }
    }
  }

  /** 無料チケットの出撃。装備の確認・保険は出さない（貸し出し装備）。 */
  async deployTicket(kind, mapId, tier, asked = false) {
    const T = TICKET[kind];
    this.busy = true;
    const ok = asked || await uiConfirm(`${T.name}を1枚使い、貸し出し装備で出撃します。自分の装備は持ち込みません。難度は${RAID_TIERS[ticketTier(kind, tier)].jp}。`, { title: '出撃確認', titleEn: 'FREE TICKET', ok: '出撃 / DEPLOY', sub: mapMeta(mapId).name });
    this.busy = false;
    if (!ok || this.mode !== 'menu') return;
    if (this.game) this.game.weeklyOpChoice = null;
    this.game.wantFullscreen?.(); this.busy = true; await this.game.prepareRaid?.(mapId, { check: true, gear: false }); this.busy = false;
    try {
      if (this.mode !== 'menu' || !beginTicket(this.game, kind, tier)) return;
      this.hide();
      this.game.bossRaidPending = null; this.game.bossRaidTier = null;   // 支給・無料券はいつもの出撃。前に選んだボスレイドと参加費を持ち越さない
      this.game.startRaid?.(mapId);
      if (this.game.state !== 'raid') settleTicket(this.game);   // 始まらなければ装備を戻す（チケットは減っていない）
    } catch (e) { console.error(e); settleTicket(this.game); throw e; } finally { this.game.uncover?.(); }
  }

  /** 資金が少ない時は、出撃の前に支給装備（初級チケット）を出す。1回押せば装備して出撃する。自分の持ち物は動かさず、戻ると元どおり。
   *  出撃したら true。断った時は false（いつもの出撃画面へ）。 */
  async offerAid() {
    const p = this.profile;
    if (!p.econ) return false;
    if (refreshTickets(p) | emergencyTicket(p)) p.save();
    const left = ensureTickets(p).low;
    if (!(p.money < LOW_FUNDS && left > 0)) return false;
    const mapId = lastMap();
    this.busy = true;
    const ok = await uiConfirm(`資金が少ないので、初級チケットを1枚使い、支給装備で出撃できます（所持${left}枚）。銃・防具・弾・医薬品はそろっています。`, { title: '支給装備', titleEn: 'SUPPLY KIT', ok: '支給装備で出撃', cancel: '自分の装備で準備する', sub: `${mapMeta(mapId).name}・ノーマル。倒れても自分の持ち物は失わない（預けて、帰ったら元に戻る）。拾った品は自分の物になる。` });
    this.busy = false;
    if (!ok || this.mode !== 'menu') return false;
    await this.deployTicket('low', mapId, 'normal', true);
    return true;
  }

  async deploy() {
    if (this.busy) return;
    const p = this.profile;
    this.sfx('uiClick');
    if (await this.offerAid()) return;
    if (this.mode !== 'menu') return;
    this.busy = true; const mapId = await openMapSelect(this.game, { sfx: (n) => this.sfx(n) }); this.busy = false;
    const scav = takeScavChoice(), ticket = takeTicketChoice(), special = takeSpecialChoice(), hard = takeSpecialHard(), sink = takeSinkChoice();
    if (this.game) this.game.specialChoice = null;
    if (!mapId || this.mode !== 'menu') return;
    if (ticket) { await this.deployTicket(ticket.kind, mapId, ticket.tier); return; }
    if (scav) { this.busy = true; const go = await deployCheck(p, { sfx: (n) => this.sfx(n), scav: true }); this.busy = false; if (!go || this.mode !== 'menu') return; }
    if (scav) { this.game.wantFullscreen?.(); this.busy = true; await this.game.prepareRaid(mapId, { check: true, gear: false }); this.busy = false; try { startScavRun(this.game, mapId); } finally { this.game.uncover(); } return; }   // own gear stays home: no insurance / knifer prompts (src/scav.js)
    const mi = this.root.querySelector('.gz-deploy-info'); if (mi) mi.innerHTML = deployInfoHTML();
    const mm = mapMeta(mapId);
    this.busy = true; const wopsOk = await weeklyDeployGate(this.game, mapId); this.busy = false;
    if (!wopsOk || this.mode !== 'menu') { if (this.game) this.game.weeklyOpChoice = null; return; }
    if (!p.equip.primary && !p.equip.secondary) {
      this.busy = true;
      const ok = await uiConfirm('銃を装備していません。ナイフのみで出撃しますか？（ナイファー）', { title: '出撃確認', titleEn: 'DEPLOY', ok: '出撃 / DEPLOY', sub: `${mm.name} / ${mm.en} ・ 制限時間 ${Math.round(mm.time / 60)}:00` });
      this.busy = false;
      if (!ok) return;
    }
    this.busy = true; const checked = await deployCheck(p, { sfx: (n) => this.sfx(n), onRepair: () => this.onInvChange() }); this.busy = false;
    if (!checked || this.mode !== 'menu') { if (this.game) this.game.weeklyOpChoice = null; return; }
    // 最後の確認（修理で資金が減った後など）: 必ず引かれる費用が払えないなら、何も払わずに戻る
    const bossPending = this.game?.bossRaidPending === mapId;
    const quote = deployQuote(p, { mode: bossPending ? 'boss' : special ? 'ops' : 'normal', map: mapId, tier: bossPending ? this.game.bossRaidTier : this.game?.raidTierChoice || 'normal', special, ...sink });
    if (quote.short) { if (this.game) this.game.weeklyOpChoice = null; this.sfx('uiError'); toast(shortReason(quote), 'warn'); return; }
    {   // 任意の支出で、装備をそろえ直すお金が残らなくなる時は確かめる
      const show = quote.show?.fee || 0, opt = quote.rows.admission + quote.rows.escort + quote.rows.intel + quote.rows.hunt + show;
      const warn = opt && fundsWarning(p, quote.fixed + show);
      if (warn) {
        this.busy = true; const ok = await uiConfirm(`任意の手配に ₵${opt.toLocaleString('ja-JP')} を使います。このまま出撃しますか？`, { title: '資金の確認', titleEn: 'LOW FUNDS', ok: '支払って出撃', cancel: '戻って見直す', sub: warningText(warn), danger: true, safe: true }); this.busy = false;
        if (!ok || this.mode !== 'menu') { if (this.game) this.game.weeklyOpChoice = null; return; }
      }
    }
    if (special) {
      const op = specialOp(special);
      this.busy = true; const ok = await uiConfirm(`特別作戦「${op.name}」の入場料 ₵${op.fee.toLocaleString('ja-JP')} を払って出撃しますか？`, { title: '入場料', titleEn: 'ENTRY FEE', ok: '支払って出撃', sub: '払うのは出撃が始まった時。死んでも戻らない。' }); this.busy = false;
      if (!ok || this.mode !== 'menu') return;
      if (this.game) { this.game.weeklyOpChoice = null; this.game.specialChoice = special; this.game.specialHard = hard; }
    }
    this.busy = true; const insured = await insuranceDialog(p, { sfx: (n) => this.sfx(n), reserve: quote.fixed }); this.busy = false;   // gear insurance (src/insurance.js)
    if (!insured || this.mode !== 'menu') return;
    if (this.game) this.game.sinkChoice = sink;
    try { this.game.saveProfile?.(); } catch (err) { console.error(err); }
    this.game.wantFullscreen?.(); this.busy = true; await this.game.prepareRaid?.(mapId, { check: true }); this.busy = false;   // everything the first picture needs (src/ready.js)
    try {
      if (this.mode !== 'menu') return;
      this.hide();
      this.game.startRaid?.(mapId);
    } finally { this.game.uncover?.(); }
  }
}

export { tooltipHTML };
