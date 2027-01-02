// ============================================================
// GREYZONE — grid inventory UI (shared by hideout stash & raid).
// Pure DOM; data model lives in ../inventory.js and ../items.js.
// ============================================================
import { engrave, ENGRAVE_FEE } from '../sinks.js';
import { askEngrave } from './sink-box.js';
import { foundDiamond, saveFound } from '../diamond.js';
import { diamondDiscovered, watchRare } from './diamond-fx.js';
import { earn, spend, purchase, buyRoom, limitText } from '../econ-funds.js';
import { hpn, hpPool, partHp, BODY } from '../hp-scale.js';
import { homeV2, tryButtonHTML, prepHomeHTML, handlePrepHomeClick } from './prep-home.js';
import { roundsOf, addRounds, takeTop, isMixed, canLoad, mustEmpty } from '../mag-mix.js';
import { armorCoversArms } from '../combat.js';
import { lootGrids, isLootGrid, lootTargets, isCorpse } from '../corpse-loot.js';
import { rarityColor } from '../rarity.js';
import './ui.css';
import { isMasterDone, masterFrameHTML, masterNameHTML, masterPanelHTML } from './master-ui.js';
import { TYPE_LABEL, CALIBERS, ITEMS, def } from '../items.js';
import { Grid, newItem, newStacks, sizeOf, itemValue, sellValue, SLOTS, SLOT_LABEL, slotAccepts, defaultAmmo, meleeItem, ownsMelee } from '../inventory.js';
import { itemIcon, slotGlyph } from './icons.js';
import { uiZoom, tabZoom, zoomOf, uiNew, moneyShort } from './theme.js';
import { gearHTML, gearCell, handleGearClick, pickGear, markGear, slotReason } from './gear-screen.js';   // 新しい装備画面
import { keyOpensText } from '../keys.js';
import { collectTipRow } from './collect-tip.js';   // コレクション品 row
import { isDisplayable, shelfState, shelfCandidates, shelfItemCheck, shelfDepositItem, sellWarnIn } from '../collection.js';   // 「コレクションに飾る」
import { meleeSkinStripHTML, handleMeleeSkinClick } from './melee-skins-ui.js';
import { openEquipPick, closeEquipPick } from './equip-pick.js';
import { Gunsmith } from './gunsmith.js';
import { SKINS } from '../skins.js';
import { masteryTipHTML } from '../mastery.js';   // weapon mastery row in weapon tooltips
import { skillMult, trackSearch, playerLevel } from '../progress.js';
import { rarityOf, RARITY, searchDuration, raritySpinPeriod, rarityAccentHTML, rarityTagHTML, rarityRevealSfx } from '../rarity.js';
import { MOD_SLOTS, MOD_SLOT_LABEL, MOD_SLOT_EN, modFits, attachMod, detachMod, wstats, modCount } from '../mods.js';
import { STATS_ALL as STATS, stats5, gradeOf, gradeText } from '../weapon-stats.js';   // five player-facing weapon stats
import { marketTagHTML } from '../market.js';   // daily market trend tag on sell price
import { bestUnit, bestOffer, traderLocked, lockLabel, recordTrade, sellOffer, sellOffers, TRADER } from '../traders.js';   // multiple traders + loyalty
import { unsellable, hasLock } from '../keycase.js';
import { markHTML, toggleMark, openCompare, openMarkScreen, closeManage } from './stash-manage.js';   // お気に入り・ロック・比較
import { sameMark } from '../inventory.js';
import { mailPush } from '../base.js';
import { barHTML, setHTML } from './stat-bar.js';
import { modFxRowsHTML } from './mod-fx.js';   // attachment buff/debuff display   // key cases can't be sold
import { capCells, pouchSummary, nestAllowed, nestReason } from '../container-rules.js';   // rig pouches / bag footprint / no bag-in-bag
import { gridKind, noAmmoMsg } from '../rig-supply.js';
import { stashToolsHTML, applyStashView, handleStashToolsClick } from './stash-tools.js';   // stash sort / filter / search
import { loadoutBarHTML, handleLoadoutBarClick } from './loadout-bar.js';
import { footprint } from '../inventory.js';
import { isBox, usedCells, boxTipRows, boxQuickMove, boxMenuLabel, stashGrids, installedBoxes, boxAccepts, boxAcceptOf } from '../stash-box.js';   // stash boxes 倉庫拡張ボックス
import { stashPanelHTML, handleStashTabClick, stashTabTarget, openBoxTab, isStashBoxGrid, railCells, stashBoxes, removeBoxFromSlot } from './stash-tabs.js';
import { installBox } from '../stash-box.js';
import { prefs } from '../settings.js';
import { openQuickMod, closeQuickMod } from './quick-mod.js';   // 簡易改造   // stash tab rail (倉庫タブ)
import { keysNext, resizeKeys, keySection, KEY_ANY } from '../key-pouch.js';
import { MAPS } from '../maps/index.js';
import { raidMap } from '../high-rate.js';
import { fillCards, fillCardsMsg } from '../keycards.js';   // カードキー一括
import { repairQuote, repairItem, capOf, kitFits, kitQuote, kitRepair, benchLv } from '../repair.js';   // armor repair 修理
import { canOpenInfo, openContainer, closeContainer, renderCaseWin, stowKeyInCase } from './case-view.js';   // open a stored case / bag in a floating window               // loadout presets 装備セット

// ------------------------------------------------------------
// Shared helpers (also used by hideout.js)
// ------------------------------------------------------------
export const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const TYPE_EN = { mod: 'ATTACHMENT', rig: 'TACTICAL RIG', weapon: 'WEAPON', melee: 'MELEE', throwable: 'THROWABLE', ammo: 'AMMUNITION', armor: 'BODY ARMOR', helmet: 'HEADWEAR', backpack: 'BACKPACK', med: 'MEDICAL', loot: 'VALUABLE', cash: 'CURRENCY' };
const SLOT_NARROW = { armor: 'アーマー', backpack: 'バッグ' };      // 装備欄の狭い枠に収まる呼び名
TYPE_EN.key = 'KEY';   // keys & keycards (keys.js)
TYPE_EN.case = 'KEY CASE';   // key cases (keycase.js)
TYPE_EN.box = 'STORAGE BOX';   // stash boxes (stash-box.js)
const SLOT_EN = { primary: 'PRIMARY', secondary: 'SIDEARM', melee: 'MELEE', helmet: 'HEAD', armor: 'ARMOR', rig: 'RIG', backpack: 'BACKPACK' };
const SLOT_ACCEPT = { primary: '武器 / ANY WEAPON', secondary: '武器 / ANY WEAPON', melee: '近接 / MELEE', helmet: 'ヘルメット / HELMET', armor: 'アーマー / ARMOR', rig: 'リグ / RIG', backpack: 'バッグ / BACKPACK' };
/** Sale price ignores rounds in the magazine: they are unloaded back into the stash first (sellUnload). */
const noLoad = (it) => (it && it.loaded ? { ...it, loaded: 0 } : it);
const MODE_LABEL = { semi: '単発', auto: '連射', pump: 'ポンプ', burst: '点射', bolt: 'ボルト' };
const PART_LABEL = { head: ['頭部', 'HEAD'], thorax: ['胸部', 'THORAX'], stomach: ['腹部', 'STOMACH'], armL: ['左腕', 'L.ARM'], armR: ['右腕', 'R.ARM'], legL: ['左脚', 'L.LEG'], legR: ['右脚', 'R.LEG'] };
const PARTS = ['head', 'thorax', 'stomach', 'armL', 'armR', 'legL', 'legR'];

/** Floating toast message (bottom centre). kind: info | warn | good */
export function toast(msg, kind = 'info') {
  let host = document.getElementById('gz-toasts');
  if (!host) {
    host = document.createElement('div');
    host.id = 'gz-toasts';
    document.body.appendChild(host);
  }
  const el = document.createElement('div');
  el.className = `gz-toast gz-toast-${kind}`;
  el.textContent = msg;
  host.appendChild(el);
  while (host.children.length > 4) host.firstElementChild.remove();
  setTimeout(() => el.classList.add('gz-out'), 2200);
  setTimeout(() => el.remove(), 2600);
}

const marksOf = (it) => ({ ...(it.fav ? { fav: true } : {}), ...(it.locked ? { locked: true } : {}) });   // 分けた山にも印を引き継ぐ

/** 高額な出資・希少品を渡す交換の線。ここから上は確認窓の初めの選択を「取消」にする（safe）。 */
export const BIG_SPEND = 1000000;
export const isRare = (id) => rarityOf(id) >= 4;   // 金・赤（討伐章やボスの遺品も）

/** Styled confirm dialog. Resolves true/false. */
export function uiConfirm(message, { title = '確認', titleEn = 'CONFIRM', ok = '実行 / CONFIRM', cancel = '取消 / CANCEL', danger = false, sub = '', safe = false } = {}) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'gz-modal-wrap';
    wrap.innerHTML = `<div class="gz-modal${danger ? ' gz-danger' : ''}">
      <div class="gz-modal-title">${esc(title)}<em>${esc(titleEn)}</em></div>
      <div class="gz-modal-msg">${esc(message)}</div>
      ${sub ? `<div class="gz-modal-sub">${esc(sub)}</div>` : ''}
      <div class="gz-modal-btns">
        <button class="gz-btn" data-a="cancel">${esc(cancel)}</button>
        <button class="gz-btn gz-btn-primary${danger ? ' gz-btn-danger' : ''}" data-a="ok">${esc(ok)}</button>
      </div></div>`;
    const born = performance.now();
    const done = (v) => {
      window.removeEventListener('keydown', onKey, true);
      wrap.remove();
      resolve(v);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(false); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; done(document.activeElement?.dataset?.a !== 'cancel' && !wrap.querySelector('[data-a="ok"]').disabled); }   // Tab to 取消 + Enter = cancel
    };
    wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    wrap.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (safe && a === 'ok' && performance.now() - born < 400) return;   // 二度押しの2回目が「実行」に当たっても通さない（modal-guard.js と同じ 400ms）
      if (a) done(a === 'ok');
      else if (e.target === wrap) done(false);
    });
    window.addEventListener('keydown', onKey, true);
    document.body.appendChild(wrap);
    wrap.querySelector(safe ? '[data-a="cancel"]' : '[data-a="ok"]').focus();   // safe: Enter では進まない（お金が足りなくなる確認など）
  });
}

/** Small status text shown bottom-right of an item tile. */
export function itemBadge(it) {
  const d = def(it);
  if (d.type === 'cash' && uiNew()) return moneyShort(it.count);
  if (d.type === 'cash') return '₵' + (it.count >= 1e6 ? Math.floor(it.count / 1e5) / 10 + 'M' : it.count >= 10000 ? Math.floor(it.count / 1000) + 'k' : fmt(it.count));
  if (d.stack) return fmt(it.count);
  if (d.type === 'weapon') return `${it.loaded || 0}/${wstats(it).mag}`;
  if (d.type === 'armor' || d.type === 'helmet') return `${Math.round(it.dur)}/${capOf(it)}`;
  if (d.type === 'rig' && it.grid?.items.length) return `▣ ${it.grid.items.length}`;
  if (d.type === 'rig' && d.maxDur) return `${Math.round(it.dur)}/${capOf(it)}`;
  if (d.type === 'med' && d.uses > 1) return d.heal > 0 && !d.healPool ? `${hpPool(it.uses, d.uses)}/${hpPool(d.uses)}` : `${Math.round(it.uses)}/${d.uses}`;
  if (d.type === 'key') return `${Math.round(it.uses ?? d.uses)}/${d.uses}`;
  if (d.type === 'repairkit' || d.type === 'tool') return `${Math.round(it.uses ?? d.uses)}/${d.uses}`;
  if (d.type === 'backpack' && it.grid?.items.length) return `▣ ${it.grid.items.length}`;
  if (d.type === 'case') return `${it.grid?.items.length || 0}/${d.gw * d.gh}`;
  if (d.type === 'box') return `${usedCells(it.grid)}/${d.gw * d.gh}`;
  return '';
}

/** Inner markup of an item tile (icon, name, badge, bars). */
export function itemInnerHTML(it, { rot = it.rot } = {}) {
  const d = def(it);
  const badge = itemBadge(it);
  let bar = '';
  if (d.type === 'armor' || d.type === 'helmet' || (d.type === 'rig' && d.maxDur)) bar = `<div class="gz-ibar"><i style="width:${clamp(it.dur / (capOf(it) || d.maxDur), 0, 1) * 100}%"></i></div>`;
  else if (d.type === 'weapon') bar = `<div class="gz-ibar gz-ibar-ammo"><i style="width:${clamp((it.loaded || 0) / wstats(it).mag, 0, 1) * 100}%"></i></div>`;
  if (d.type === 'weapon' && modCount(it)) bar += `<div class="gz-imods" title="アタッチメント">⚙${modCount(it)}</div>`;
  const sk = d.type === 'weapon' && it.skin && SKINS[it.skin];
  return `<div class="gz-ico${rot ? ' gz-rot' : ''}"${sk ? ` style="color:${sk.icon}"` : ''}>${itemIcon(it)}</div>${sk ? `<div class="gz-iskin" title="スキン: ${esc(sk.name)}"></div>` : ''}
    <div class="gz-iname">${esc(d.short || d.name)}</div>
    ${badge ? `<div class="gz-ibadge">${esc(badge)}</div>` : ''}${bar}${armorChipHTML(d)}${rarityAccentHTML(it)}${d.type === 'weapon' ? masterFrameHTML(it) : ''}${markHTML(it)}`;
}

/** Armor class chip: prominent "防弾 N" shield for armored rigs, a small class tag for body armor / helmets. */
const lvChip = (d) => `<i class="gz-pk-lv" style="--rar:${rarityColor(d)}">Lv${rarityOf(d) + 1}</i> <small>格上の弾は貫通・同Lvは一部貫通・格下の弾は防具を壊すまで無効</small>`;
export function armorChipHTML(d) {
  if (!d.armorClass) return '';
  const lv = rarityOf(d) + 1;
  if (d.type === 'rig') return `<div class="gz-iarm gz-iarm-rig" title="防弾リグ：ボディアーマー未装着時に胸部・腹部を防護"><i>防弾</i>Lv${lv}</div>`;
  if (d.type === 'armor' || d.type === 'helmet') return `<div class="gz-iarm gz-iarm-lv" style="--rar:${rarityColor(d)}">Lv${lv}</div>`;
  return '';
}

/** Hover time (ms) before an item's details appear (inventory and every other screen: src/ui/hover-tip.js). */
export const TIP_DELAY = 400;

/** Full tooltip markup for an item instance. */
export function tooltipHTML(it, { sell = false } = {}) {
  const d = def(it);
  const rows = [];
  const R = (jp, en, v, cls = '') => rows.push(`<div class="gz-tt-row ${cls}"><span>${jp}<em>${en}</em></span><b>${v}</b></div>`);
  const pips = (n, max = 6) => `<span class="gz-pips">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
  switch (d.type) {
    case 'weapon': {
      const ws = wstats(it);
      if (it.engrave) R('刻印', 'ENGRAVING', esc(it.engrave), 'gz-hi');
      R('口径', 'CALIBER', esc(CALIBERS[d.caliber] || d.caliber));
      R('装弾数', 'MAGAZINE', ws.mag !== d.mag ? `${ws.mag}発 <small>(+${ws.mag - d.mag})</small>` : `${d.mag}発`);
      { const st = stats5(ws), b5 = stats5(wstats({ id: it.id, mods: {} }));   // 5 stats with a mini bar, delta vs stock
        for (const S of STATS) { const dv = st[S.k] - b5[S.k]; R(S.jp, S.en.split(' / ')[0], `<span class="gz-tt-s5">${barHTML(st[S.k], st[S.k])}</span>${st[S.k] > 100 ? `<u class="gz-over">${st[S.k]}</u>` : st[S.k]}${dv ? ` <small class="${dv > 0 ? 'gz-up' : 'gz-dn'}">${dv > 0 ? '▲+' : '▼−'}${Math.abs(dv)}</small>` : ''}`); } }
      { const sl = MOD_SLOTS.filter((s) => !(d.noMods || []).includes(s));   // attachment block: every slot, fitted parts highlighted
        rows.push(`<div class="gz-tt-modh">アタッチメント ATTACHMENTS ⚙${modCount(it)} / ${sl.length}</div><div class="gz-tt-mods">${sl.map((s) => { const m = it.mods?.[s]; return `<div class="gz-tt-mod ${m ? 'on' : 'off'}"><span>${m ? itemIcon(m) : ''}</span><b><small>${MOD_SLOT_LABEL[s]}</small>${m ? esc(def(m).short || def(m).name) : '—'}</b></div>`; }).join('')}</div>`); }
      if (ws.suppressed) R('消音', 'SUPPRESSED', '有効', 'gz-hi');
      R('発射速度', 'FIRE RATE', `${ws.rpm} rpm${ws.rpm !== d.rpm ? ` <small class="gz-up">▲+${ws.rpm - d.rpm}</small>` : ''}`);
      if (gradeOf(d)) R(gradeOf(d).name, 'GRADE', gradeText(d), 'gz-hi');      // 金 / 赤: hits harder with the same round
      { const sh = ws.sig ? setHTML(it) : ''; if (sh) rows.push(sh); }
      R('射撃モード', 'MODES', d.modes.map((m) => MODE_LABEL[m] || m).join(' / '));
      { const ms = masteryTipHTML(it.id); if (ms) R('熟練度', 'MASTERY', ms, 'gz-hi'); }
      const a = it.ammoType ? def(it.ammoType) : null;
      R('装填中', 'LOADED', `${it.loaded || 0}/${ws.mag}${a && it.loaded ? ` <small>${isMixed(it) ? roundsOf(it).reverse().map((r) => `${esc(def(r.id).short || def(r.id).name)}×${r.n}`).join(' → ') : esc(a.short || a.name)}</small>` : ''}`, 'gz-hi');
      break;
    }
    case 'ammo':
      R('口径', 'CALIBER', esc(CALIBERS[d.caliber] || d.caliber));
      R('ダメージ', 'DAMAGE', d.pellets ? `${hpn(d.dmg)} × ${d.pellets}` : hpn(d.dmg));
      R('弾Lv', 'AMMO LEVEL', `<i class="gz-pk-lv" style="--rar:${rarityColor(d)}">Lv${rarityOf(d) + 1}</i> <small>${rarityOf(d) > 0 ? `Lv${rarityOf(d) + 1} 弾: Lv${rarityOf(d)}以下の防具を貫通` : 'Lv1 弾: Lv1の防具は一部だけ貫通'}</small>`);
      if (d.tag) R('特性', 'TRAIT', esc(d.tag), 'gz-hi');
      R('数量', 'QUANTITY', `${fmt(it.count)} / ${fmt(d.stack)}`);
      break;
    case 'armor': case 'helmet':
      R('防具Lv', 'ARMOR LEVEL', lvChip(d));
      R('防護部位', 'COVERAGE', d.type === 'helmet' ? '頭部' : armorCoversArms(d) ? '胸部・腹部・<b>両腕</b>' : '胸部・腹部', armorCoversArms(d) ? 'gz-hi' : '');
      R('耐久度', 'DURABILITY', `${Math.round(it.dur)} / ${capOf(it)}${capOf(it) < d.maxDur ? ` <small>(新品 ${d.maxDur})</small>` : ''}`, it.dur / d.maxDur < 0.4 ? 'gz-bad' : '');
      if (d.speed) R('移動速度', 'MOVE SPEED', `${Math.round(d.speed * 100)}%`, 'gz-bad');
      break;
    case 'mod': {
      R('部位', 'SLOT', `${MOD_SLOT_LABEL[d.slot]} <small>${MOD_SLOT_EN[d.slot]}</small>`);
      { const fxh = modFxRowsHTML(d); if (fxh) rows.push(fxh); }   // buffs / debuffs (mod-fx.js)
      const W = { pistol: '拳銃', smg: 'SMG', rifle: 'ライフル', shotgun: '散弾銃', dmr: 'DMR' };
      R('対応', 'FITS', d.only?.length ? d.only.map((g) => esc(ITEMS[g]?.short || g)).join(' / ') + '専用' : d.caliber ? `${esc(CALIBERS[d.caliber])}の${d.fits ? d.fits.map((c) => W[c] || c).join(' / ') : '武器'}` : (d.fits || []).map((c) => W[c] || c).join(' / '));
      R('装着方法', 'HOW', '武器にドラッグ');
      break;
    }
    case 'rig':
      R('容量', 'CAPACITY', `${capCells(d)}マス <small>(${d.pouches ? `${d.pouches.length}ポーチ` : `${d.gw}×${d.gh}`})</small>`);
      if (d.pouches) R('ポーチ', 'POUCHES', pouchSummary(d));
      R('収納', 'STORED', `${d.w}×${d.h} <small>(空ならバックパックにも入る)</small>`);
      R('内容物', 'CONTENTS', `${it.grid?.items.length || 0} 点`);
      if (d.armorClass) {
        R('防護範囲', 'COVERAGE', '胸部・腹部 <small>(ボディアーマー未装着時のみ)</small>', 'gz-hi');
        R('防具Lv', 'ARMOR LEVEL', lvChip(d));
        R('耐久度', 'DURABILITY', `${Math.round(it.dur)} / ${capOf(it)}${capOf(it) < d.maxDur ? ` <small>(新品 ${d.maxDur})</small>` : ''}`, it.dur / d.maxDur < 0.4 ? 'gz-bad' : '');
        if (d.speed) R('移動速度', 'MOVE SPEED', `${Math.round(d.speed * 100)}% <small>(アーマー未装着時)</small>`, 'gz-bad');
      }
      break;
    case 'backpack':
      R('容量', 'CAPACITY', `${d.gw}×${d.gh} <small>(${d.gw * d.gh}マス)</small>`);
      R('収納', 'STORED', `${d.w}×${d.h} <small>(倉庫のみ・バッグの中には入らない)</small>`);
      R('内容物', 'CONTENTS', `${it.grid?.items.length || 0} 点`);
      if (d.speed) R('移動速度', 'MOVE SPEED', `${Math.round(d.speed * 100)}%`, 'gz-bad');
      break;
    case 'med':
      if (d.healPool) { R('修復回数', 'USES', `${Math.round(it.uses)} / ${d.uses}`); R('回復量', 'HP POOL', `${hpPool(it.pool ?? d.healPool, d.healPool)} / ${hpPool(d.healPool)}`); }
      else if (d.heal) R('回復量', 'HP POOL', `${hpPool(it.uses, d.uses)} / ${hpPool(d.uses)}`);
      else if (d.uses > 1) R('使用回数', 'USES', `${Math.round(it.uses)} / ${d.uses}`);
      R('効果', 'EFFECT', [d.heal && '体力回復', d.stopBleed && '止血', d.restore && '骨折を治す', d.painkiller && `鎮痛 ${d.painkiller}秒`, d.autoPain && `鎮痛が切れていれば耐久50と引き換えに鎮痛 ${d.autoPain}秒`, d.fxText].filter(Boolean).join('・'));
      R('使用時間', 'USE TIME', `${d.useTime}s`);
      break;
    case 'cash':
      R('金額', 'AMOUNT', `₵ ${fmt(it.count)}`);
      break;
    case 'box': for (const r of boxTipRows(it)) R(...r); break;   // stash boxes (stash-box.js)
    case 'case': {
      const inner = it.grid?.items || [];
      R('容量', 'SLOTS', `${d.gw * d.gh}枠 <small>(鍵・カードは大きさに関係なく1枠)</small>`);
      R('収納', 'STORED', `${d.w}×${d.h} <small>(セキュアにも入る)</small>`);
      R('内容物', 'CONTENTS', inner.length ? esc(inner.slice(0, 5).map((c) => def(c).short || def(c).name).join('・') + (inner.length > 5 ? ` ほか${inner.length - 5}` : '')) : '空', inner.length ? 'gz-hi' : '');
      R('開く', 'OPEN', 'ダブルクリック／右クリック');
      break;
    }
    case 'key': {
      const u = it.uses ?? d.uses;
      R('解錠対象', 'OPENS', esc(keyOpensText(d)), 'gz-hi');
      R('種別', 'KIND', d.card ? 'キーカード' : '物理鍵');
      R('残り使用回数', 'USES', `${Math.round(u)} / ${d.uses}`, u / d.uses < 0.3 ? 'gz-bad' : '');
      R('1回の解錠', 'PER UNLOCK', 'ノーマル1・機密2・極秘4・絶密6回分');
      if (d.noTrade) R('取引', 'TRADE', '闇市「夜鷹」で買える', 'gz-bad');
      break;
    }
    case 'melee': {
      const pct = (v) => `${Math.round(v * 100)}%`;
      R('斬撃', 'SLASH', `${hpn(d.slash[0])} <small>貫通 ${d.slash[1]}</small>`);
      R(d.chop ? '叩き割り' : '刺突', d.chop ? 'CHOP' : 'STAB', `${hpn(d.stab[0])} <small>貫通 ${d.stab[1]}</small>`, 'gz-hi');
      R('振りの速さ', 'SPEED', pct(d.spd || 1), (d.spd || 1) > 1 ? 'gz-hi' : (d.spd || 1) < 1 ? 'gz-bad' : '');
      R('リーチ', 'REACH', `${(1.9 + (d.reach || 0)).toFixed(1)} m`, (d.reach || 0) > 0 ? 'gz-hi' : '');
      R('不意打ち', 'SNEAK ATTACK', `×${(d.sneak || 2.6).toFixed(1)}`, (d.sneak || 2.6) > 2.6 ? 'gz-hi' : '');
      R('出血率', 'BLEED', pct(d.bleed ?? 0.32), d.bleed > 0.32 ? 'gz-hi' : '');
      R('死亡時', 'ON DEATH', '失わない', 'gz-hi');
      break;
    }
    default:
      R('サイズ', 'SIZE', `${d.w}×${d.h}`);
  }
  { const ct = collectTipRow(it.id); if (ct) rows.push(ct); }
  const perCell = Math.round(itemValue(it) / (d.w * d.h));
  return `<div class="gz-tt-head" style="--tint:${rarityColor(d)}">
      <div class="gz-tt-name">${esc(d.name)}${d.type === 'weapon' ? masterNameHTML(it) : ''}</div>
      <div class="gz-tt-type">${d.type === 'rig' && d.armorClass ? '防弾リグ<em>ARMORED RIG</em>' : `${esc(TYPE_LABEL[d.type] || d.type)}<em>${TYPE_EN[d.type] || ''}</em>`}${rarityTagHTML(it)}<span>${d.w}×${d.h}</span></div>
    </div>
    ${d.type === 'weapon' ? masterPanelHTML(it, { compact: true }) : ''}
    ${d.desc ? `<div class="gz-tt-desc">${esc(d.desc)}</div>` : ''}
    ${rows.length ? `<div class="gz-tt-rows">${rows.join('')}</div>` : ''}
    <div class="gz-tt-val"><span>${uiNew() ? '購入額' : '価値'}<em>VALUE</em></span><b>₵ ${fmt(itemValue(it))}</b></div>
    ${d.type !== 'cash' && d.w * d.h > 1 ? `<div class="gz-tt-val gz-tt-sub"><span>1マス当たり<em>PER SLOT</em></span><b>₵ ${fmt(perCell)}</b></div>` : ''}
    ${d.stack && d.type !== 'cash' && it.count > 0 ? (() => {   // stackables: price per round and per full stack
      const per = itemValue(it) / it.count, so = sell && !unsellable(it) ? sellOffer(noLoad(it)) : null, sp = so ? so.price / it.count : 0;
      const f1 = (v) => (v < 100 ? v.toFixed(v < 10 ? 1 : 0) : fmt(Math.round(v)));
      return `<div class="gz-tt-val gz-tt-sub"><span>1発あたり<em>PER ROUND</em></span><b>₵ ${f1(per)}${so ? ` <small>（売値 ₵${f1(sp)}）</small>` : ''}</b></div>
      <div class="gz-tt-val gz-tt-sub"><span>満タン ${d.stack}発<em>FULL STACK</em></span><b>₵ ${fmt(Math.round(per * d.stack))}${so ? ` <small>（売値 ₵${fmt(Math.round(sp * d.stack))}）</small>` : ''}</b></div>`;
    })() : ''}
    ${sell && unsellable(it) ? `<div class="gz-tt-val gz-tt-sell"><span>売却価格<em>SELL</em></span><b>売却不可</b></div>` : ''}
    ${sell && !unsellable(it) ? (() => { const so = sellOffer(noLoad(it)); return `<div class="gz-tt-val gz-tt-sell"><span>売却価格<em>SELL · ${esc(TRADER[so.tid]?.short || '')}</em></span><b>${marketTagHTML(it)}₵ ${fmt(so.price)}</b></div>`; })() : ''}`;
}

/** Health silhouette panel markup. */
export function healthHTML(h) {
  if (!h || !h.parts) return `<div class="gz-health gz-health-na"><span>生体データなし</span><em>NO VITALS</em></div>`;
  const P = h.parts;
  const color = (p) => {
    if (!p) return '#222';
    const r = clamp(p.hp / p.max, 0, 1);
    return `hsl(${Math.round(r * 98)}, ${42 + (1 - r) * 18}%, ${30 + r * 8}%)`;
  };
  const dead = (p) => (p && p.broken ? ' gz-dead' : '');
  const shapes = {
    head: '<ellipse cx="50" cy="19" rx="11" ry="13"/>',
    thorax: '<path d="M34 37 Q50 33 66 37 L69 44 L67 78 L33 78 L31 44 Z"/>',
    stomach: '<path d="M34 80 L66 80 L65 104 Q50 110 35 104 Z"/>',
    armL: '<path d="M29 40 L21 44 L15 84 L13 112 L21 113 L25 86 L30 58 Z"/>',
    armR: '<path d="M71 40 L79 44 L85 84 L87 112 L79 113 L75 86 L70 58 Z"/>',
    legL: '<path d="M35 107 Q42 111 49 110 L48 150 L46 192 L36 192 L35 150 Z"/>',
    legR: '<path d="M65 107 Q58 111 51 110 L52 150 L54 192 L64 192 L65 150 Z"/>',
  };
  const svgParts = PARTS.map((k) => `<g class="gz-hp-part${dead(P[k])}" data-part="${k}" fill="${color(P[k])}">${shapes[k]}</g>`).join('');
  let tot = 0;
  const rows = PARTS.map((k) => {
    const p = P[k] || { hp: 0, max: 1 };
    tot += partHp(k, p);
    const r = clamp(p.hp / p.max, 0, 1);
    return `<div class="gz-hp-row${dead(p)}"><span>${PART_LABEL[k][0]}<em>${p.broken ? '骨折' : PART_LABEL[k][1]}</em></span>
      <div class="gz-hp-bar"><i style="width:${r * 100}%;background:${color(p)}"></i></div><b>${Math.ceil(partHp(k, p) - 1e-6)}<small>/${BODY[k]}</small></b></div>`;
  }).join('');
  const chips = [];
  if (h.bleeding) chips.push('<span class="gz-chip gz-chip-red">出血<em>BLEEDING</em></span>');
  if (PARTS.some((k) => P[k]?.broken)) chips.push('<span class="gz-chip gz-chip-red">骨折<em>FRACTURE</em></span>');
  if (h.painkiller > 0) chips.push(`<span class="gz-chip gz-chip-amber">鎮痛<em>${Math.ceil(h.painkiller)}s</em></span>`);
  if (typeof h.energy === 'number') chips.push(`<span class="gz-chip">体力<em>${Math.round(h.energy)}</em></span>`);
  if (!chips.length) chips.push('<span class="gz-chip gz-chip-ok">安定<em>STABLE</em></span>');
  return `<div class="gz-health">
    <svg class="gz-body" viewBox="0 0 100 200" xmlns="http://www.w3.org/2000/svg">${svgParts}</svg>
    <div class="gz-hp-list">
      <div class="gz-hp-total"><span>総体力<em>HEALTH</em></span><b>${Math.ceil(tot - 1e-6)}<small>/100</small></b></div>
      ${rows}
      <div class="gz-chips">${chips.join('')}</div>
    </div></div>`;
}

// ---- quick resupply: what a raid kit should carry ----
const unitBuy = (id, p) => bestUnit(id, p);   // cheapest trader at current loyalty (per round for ammo) — src/traders.js
const tradeLocked = (p, id) => traderLocked(p, id);   // minLv + trader loyalty lock (src/traders.js)
const payTrader = (p, id, spent) => { const o = bestOffer(id, p); if (o && spent > 0) recordTrade(p, o.tid, spent); };

/** Price of the 3×3 secure container upgrade (deliberately absurd). */
export const SECURE_UP_COST = 1500000;
/** Secure container sizes you can buy in order (2×2 is the start). */
export const SECURE_UP = [{ w: 3, h: 2, cost: 400000 }, { w: 3, h: 3, cost: SECURE_UP_COST }, { w: 4, h: 3, cost: 4500000 }];   // 持っている 5×3 はそのまま
const secureNext = (p) => SECURE_UP.find((u) => u.w * u.h > p.secure.w * p.secure.h) || null;
const KEY_TAB = { outskirts: '物流区画', facility: '研究施設', metro: '旧市街', harbor: '灰浦港', space: '宇宙基地', launch: '天ノ岬', any: '共通' };
const keyTabName = (m) => KEY_TAB[m] || MAPS[m]?.name || m;

/** small (?) badge carrying an explanation as a tooltip (keeps panel titles short) */
export function helpTip(text) { return `<span class="gz-help" tabindex="0" title="${esc(text)}">?</span>`; }
function panel(jp, en, body, { extra = '', cls = '', attrs = '', tip = '' } = {}) {
  return `<section class="gz-panel ${cls}" ${attrs}>
    <header class="gz-ph"><span class="gz-ph-jp">${jp}</span><span class="gz-ph-en">${en}</span>${tip ? helpTip(tip) : ''}<span class="gz-ph-extra">${extra}</span></header>
    <div class="gz-pb">${body}</div></section>`;
}

// ============================================================
/** Does container `it` hold `grid` somewhere inside (bag in bag in bag…)? */
function holdsGrid(it, grid) {
  for (const x of it.grid?.items || []) if (x.grid && (x.grid === grid || holdsGrid(x, grid))) return true;
  return false;
}

export class InventoryUI {
  /**
   * @param {HTMLElement} root
   * @param {object} opts { audio, onUse(item,grid)=>bool, onChange(), getHealth(), onClose(), view:'loadout'|'trader', onSell(item,value) }
   */
  constructor(root, opts = {}) {
    this.root = root;
    this.opts = opts;
    this._open = false;
    this.profile = null;
    this.mode = 'stash';
    this.view = opts.view || 'loadout';
    this.loot = null;
    this.ac = null;
    this.layer = null;
    this.drag = null; markGear(this);
    this.press = null;
    this.menu = null;
    this.search = null;
    this.healthT = 0;
    this.cell = 54;
    this.layout = null;   // 'gear': 新しい装備画面
    this.uidMap = new Map();
    this.grids = new Map();
    this.hoverUid = null;
    this.lastPointer = { x: 0, y: 0 };
  }

  get isOpen() { return this._open; }

  sfx(name) {
    try { this.opts.audio?.sfx?.(name); } catch (e) { /* audio is optional */ }
  }

  // ---------------------------------------------------------- lifecycle
  open({ profile, mode = 'stash', loot = null, view } = {}) {
    if (this._open) this.close();
    this.profile = profile;
    this.mode = mode;
    this.loot = mode === 'raid' ? loot : null;
    if (view) this.view = view;
    this._open = true;
    this._enter = true;
    this.lastPointer = { x: -9999, y: -9999 };   // stale cursor from the last session must not make F move an old item
    this.sel = new Set(); this.box = null;   // multi-select (Ctrl+click / Ctrl+drag)
    this._openAt = performance.now(); this._p0 = null; this._fArmed = false;   // F quick-move needs a real mouse move after opening (mashing F to open must not grab items)
    this.search = null;
    this.healthT = 0;

    this.ac = new AbortController();
    const sig = { signal: this.ac.signal };
    this.layer = document.createElement('div');
    this.layer.className = 'gz-layer';
    this.layer.innerHTML = '<div class="gz-tt"></div><div class="gz-hl"></div>';
    document.body.appendChild(this.layer);
    this.tt = this.layer.querySelector('.gz-tt');
    this.hl = this.layer.querySelector('.gz-hl');

    this.root.addEventListener('pointerdown', (e) => this.onDown(e), sig);
    this.root.addEventListener('contextmenu', (e) => this.onContext(e), sig);
    this.root.addEventListener('dblclick', (e) => this.onDbl(e), sig);
    this.root.addEventListener('pointerover', (e) => { this.lastPointer.x = e.clientX; this.lastPointer.y = e.clientY; this.onOver(e); }, sig);
    this.root.addEventListener('pointerleave', () => this.hideTip(), sig);
    window.addEventListener('pointermove', (e) => this.onMove(e), sig);
    window.addEventListener('pointerup', (e) => this.onUp(e), sig);
    window.addEventListener('pointercancel', () => this.cancelDrag(), sig);
    window.addEventListener('pointerdown', (e) => { if (this.menu && !this.menu.contains(e.target)) this.hideMenu(); }, { capture: true, signal: this.ac.signal });
    window.addEventListener('keydown', (e) => this.onKey(e), sig);
    window.addEventListener('blur', () => this.cancelDrag(), sig);
    window.addEventListener('resize', () => this.render(), sig);
    this.layer.addEventListener('click', (e) => this.onMenuClick(e), sig);
    this.root.addEventListener('click', (e) => {
      if (handlePrepHomeClick(e, this) || handleGearClick(e, this)) return;
      if (handleStashTabClick(e, this) || handleStashToolsClick(e, this) || handleLoadoutBarClick(e, this)) return;
      if (e.target.closest('[data-melee-open]')) { this.openMeleePick(); return; }
      if (e.target.closest('[data-secure-up]')) { this.buySecureUpgrade(); return; }
      if (e.target.closest('[data-keys-up]')) { this.buyKeysUpgrade(); return; }
      { const kt = e.target.closest('[data-ktab]'); if (kt) { this.sfx('uiClick'); this.showKeyTab(kt.dataset.ktab); return; } }
      { const sb = e.target.closest('[data-stash-all]'); if (sb) { if (!sb.disabled) this.stashAllCarried(); return; } }
      if (e.target.closest('[data-cards-fill]')) {   // カードキー一括 (src/keycards.js)
        const r = fillCards(this.profile), msg = fillCardsMsg(r);
        const did = r.moved.length || r.swapped.length || r.kicked;   // swaps / duplicates sent back change the grids too
        toast(msg || '入れる鍵・カードがない（倉庫にないか、すでに鍵ポーチにある）', did ? 'good' : 'info');
        if (did) this.sfx('zip'); else this.sfx('uiClick');
        this.changed();   // always redraw (also clears any stale grid view)
        return;
      }
      { const es = e.target.closest('[data-slot]'); if (es && !e.target.closest('.gz-item') && SLOTS.includes(es.dataset.slot)) { this.openEquipPick(es.dataset.slot); return; } }
      { const mo = e.target.closest('[data-pk-more]'); if (mo) { const k = mo.dataset.pkMore, S = this._pkOpen || (this._pkOpen = new Set()); S.has(k) ? S.delete(k) : S.add(k); this.sfx('uiClick'); this.render(); return; } }   // 持ち込み準備: 未解放の行を開閉
      const b = e.target.closest('[data-pk-add], [data-pk-sub], [data-pk-load]');
      if (!b || b.disabled) return;
      if (b.dataset.pkAdd) this.pickAdd(b.dataset.pkAdd, +b.dataset.n);
      else if (b.dataset.pkSub) this.pickRemove(b.dataset.pkSub, +b.dataset.n);
      else { const [slot, id] = b.dataset.pkLoad.split(':'); this.pickLoad(slot, id); }
    }, sig);

    if (mode === 'raid') {
      this.root.style.display = 'block';
      this.sfx('zip');
    }
    this.render();
  }

  /** Open the 3D modding screen for a weapon. */
  openGunsmith(w) {
    if (!this.gunsmith) this.gunsmith = new Gunsmith(this);
    this.hideTip();
    this.gunsmith.open(w);
  }

  close() {
    this.closeMeleePick?.();
    closeManage();
    closeQuickMod(this);
    this._ra?.close();   // 射撃場の武器庫 (range-armory.js)
    if (!this._open) return;
    this._open = false;
    if (this.pendingLoads?.size) { toast('インベントリを閉じたので装填を中断した', 'warn'); this.pendingLoads.clear(); }
    this.gunsmith?.close(true);
    this.cancelDrag();
    this.ac?.abort();
    this.ac = null;
    this.layer?.remove();
    this.layer = this.tt = this.hl = this.menu = null;
    this.press = null;
    this._cwin = null;   // opened case window (case-view.js)
    this.search = null;
    this.root.innerHTML = '';
    if (this.mode === 'raid') this.root.style.display = 'none';
    this.uidMap.clear();
    this.grids.clear();
    try { this.opts.onClose?.(); } catch (e) { console.error(e); }
  }

  refresh() { if (this._open) this.render(); }

  /** Raid drag reload onto a gun that is not in hand: loads after `dur` seconds while the inventory stays open. */
  queueLoad(w, ammo, grid, dur) {
    this.pendingLoads ??= new Map();
    if (this.pendingLoads.has(w.uid)) { toast('この武器は装填中', 'info'); return false; }
    if (!canLoad(w, ammo.id, wstats(w).mag)) { toast('装填済み', 'info'); return false; }
    this.pendingLoads.set(w.uid, { w, ammo, grid, t: 0, dur: Math.max(0.3, dur) });
    this.sfx('mag_out');
    toast(`${def(w).short || def(w).name} に装填中…（${dur.toFixed(1)}秒）`, 'info');
    return false;
  }

  /** Per-frame: pending drag loads (other guns) and the in-hand drag reload's progress bars. */
  updateLoads(dt) {
    const bar = (uid, k) => {
      const el = this.root.querySelector(`[data-uid="${uid}"]`);
      if (!el) return;
      let pr = el.querySelector('.gz-ldprog');
      if (!pr) { pr = document.createElement('div'); pr.className = 'gz-sprog gz-ldprog'; pr.innerHTML = '<i></i>'; el.appendChild(pr); }
      pr.firstChild.style.width = `${clamp(k, 0, 1) * 100}%`;
    };
    const held = this.opts.getReload?.();
    if (held) bar(held.uid, held.k);
    if (!this.pendingLoads?.size) return;
    for (const [uid, L] of [...this.pendingLoads]) {
      L.t += dt;
      bar(uid, L.t / L.dur);
      if (L.t < L.dur) continue;
      this.pendingLoads.delete(uid);
      if (!L.grid.items.includes(L.ammo) || !(L.ammo.count > 0)) { toast('装填する弾がなくなった', 'warn'); this.render(); continue; }
      if (this.loadFromStack(L.w, L.ammo, { grid: L.grid }, true)) {
        this.sfx('mag_in');
        toast(`${def(L.w).short || def(L.w).name} に ${def(L.ammo).short || def(L.ammo).name} を装填 ${L.w.loaded}/${wstats(L.w).mag}`, 'good');
        this.changed();
      } else this.render();
    }
  }

  update(dt) {
    if (!this._open || this.mode !== 'raid') return;
    dt = clamp(dt || 0, 0, 0.25);
    this.updateLoads(dt);
    this.healthT -= dt;
    if (this.healthT <= 0) { this.healthT = 0.25; this.renderHealth(); }
    const L = this.loot;
    if (!L || !L.grid) return;
    if (!L.revealed) L.revealed = new Set();
    const s = this.search;
    const lgs = lootGrids(L).map((x) => x.grid);
    if (!s || !lgs.some((g) => g.has(s.item)) || L.revealed.has(s.item.uid)) {
      let next = null;   // corpse: gear first (already visible), then rig → bag → pockets, top-left first in each
      for (const g of lgs) { next = g.items.filter((i) => !L.revealed.has(i.uid)).sort((a, b) => a.y - b.y || a.x - b.x)[0]; if (next) break; }
      if (!next) {
        if (s) { this.search = null; this.render(); }
        return;
      }
      const sz = sizeOf(next);
      const mult = typeof L.searchTime === 'number' && L.searchTime > 0 ? L.searchTime : 1;
      this.search = { item: next, t: 0, dur: searchDuration(next, sz, mult, skillMult(this.profile, 'searchTime')) };   // rarity (src/rarity.js) + 探索 skill
      if (performance.now() - (this._rustleT || 0) > 850) { this._rustleT = performance.now(); this.sfx('search'); }      // small things come up faster than one rustle lasts: they share it
      this.render();
      return;
    }
    s.t += dt;
    const prog = this.root.querySelector(`[data-uid="${s.item.uid}"] .gz-sprog i`);
    if (prog) prog.style.width = `${clamp(s.t / s.dur, 0, 1) * 100}%`;
    // (no rarity hint while searching: the tier is only shown once the item is fully revealed)
    if (s.t >= s.dur) {
      L.revealed.add(s.item.uid);
      const gem = foundDiamond(this.profile, s.item);
      if (gem) { diamondDiscovered(this.profile, this.opts.audio); saveFound(this.profile); }
      trackSearch(this.profile);
      this.search = null;
      this.render();
      const el = this.root.querySelector(`[data-uid="${s.item.uid}"]`);
      el?.classList.add('gz-revealed');
      const rs = !(gem && prefs.rareFx) && rarityRevealSfx(s.item), rt = rarityOf(s.item);   // ダイヤは専用の音に置き換える
      if (rt >= 2) el?.classList.add('gz-rar-reveal');
      if (rs) { try { this.opts.audio?.sfx?.(rs[0], rs[1]); } catch (e) { /* audio is optional */ } }
      // cursor resting on the item while it was being searched → show its details right away
      const lp = this.lastPointer;
      const under = lp && document.elementFromPoint(lp.x, lp.y)?.closest?.('.gz-item');
      if (el && (this.hoverUid === s.item.uid || under === el)) {
        this.hoverUid = null;
        this.onOver({ target: el, clientX: lp?.x ?? 0, clientY: lp?.y ?? 0, now: true });
      }
    }
  }

  // ---------------------------------------------------------- rendering
  computeCell() {
    if (this.layout === 'gear' && this.mode === 'stash') return gearCell(this);
    const Z = this.mode === 'raid' ? tabZoom() : uiZoom(), W = this.mode !== 'raid' && uiNew() ? (this.root.clientWidth || window.innerWidth) + 44 : window.innerWidth / Z, H = window.innerHeight / Z;
    // middle column width in cells: widest of rig / backpack / pockets (wide rigs & big packs exist)
    const eq = this.profile.equip;
    const midW = Math.max(5, eq.rig?.grid?.w || 0, eq.backpack?.grid?.w || 0, this.profile.pockets?.w || 0, this.profile.secure?.w || 0, this.profile.keys?.w || 0);
    let c;
    if (this.mode === 'raid') {
      const lw = Math.max(5, ...lootGrids(this.loot).map((x) => x.grid.w));
      const bpH = this.profile.equip.backpack?.grid.h || 3;
      const rgH = this.profile.equip.rig ? this.profile.equip.rig.grid.h + 0.6 : 0.6;
      c = Math.min((W - 170) / (8.2 + midW + lw), (H - 366) / (bpH + rgH + 2.4), (H - 430) / 6.7);      // rig, pack, pockets and secure pouch all in sight, also with the biggest pack
    } else if (this.view === 'trader') {
      c = (W * 0.5 - 70) / (10.6 + railCells(this));   // + stash tab rail
    } else {
      const bpH = this.profile.equip.backpack?.grid.h || 3;
      const rgH = this.profile.equip.rig ? this.profile.equip.rig.grid.h + 0.6 : 0.6;
      c = Math.min((W - 150) / (18.2 + midW + railCells(this)), ((this.root.clientHeight || H - 140) - 245) / (bpH + rgH + 2.4));
    }
    return Math.round(clamp(c, 34, 54));
  }


  /** In-raid 今回の収支: a rise counts up (easing out, "+₵" pop) like the lobby funds (hideout.js tickMoney); a drop is instant. */
  tickProfit() {
    const target = this._profitTarget;
    const el = () => this.root.querySelector('[data-profit]');
    const set = (v) => { const b = el(); if (!b) return; const r = Math.round(v); b.textContent = `${r >= 0 ? '+' : '−'}₵ ${fmt(Math.abs(r))}`; b.className = r >= 0 ? 'gz-pos' : 'gz-neg'; };
    if (target == null) { cancelAnimationFrame(this._profitRaf); this._profitRaf = 0; this._profitShown = null; this._profitTo = null; return; }
    const from = this._profitShown, found = this.opts.getRaidFound?.() ?? 0, gained = found > (this._foundLast ?? 0);
    this._foundLast = found;      // picking one's own things up again brings the number back without a "+₵"
    if (this._profitTo === target && this._profitRaf) { set(this._profitShown); el()?.parentElement.classList.add('gz-counting'); return; }   // re-rendered mid count
    if (from == null || target <= from || !gained) { cancelAnimationFrame(this._profitRaf); this._profitRaf = 0; this._profitTo = null; this._profitShown = target; set(target); return; }
    cancelAnimationFrame(this._profitRaf);
    const start = from, diff = target - start, t0 = performance.now();
    const dur = Math.min(2200, 650 + Math.log10(1 + diff) * 230);
    this._profitTo = target;
    const box = el()?.parentElement;
    if (box) {
      box.classList.add('gz-counting');
      const pop = document.createElement('i'); pop.className = 'gz-money-pop'; pop.textContent = `+₵ ${fmt(diff)}`;
      box.appendChild(pop); setTimeout(() => pop.remove(), 1800);
    }
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      this._profitShown = start + diff * e; set(this._profitShown);
      if (k < 1) this._profitRaf = requestAnimationFrame(step);
      else { this._profitShown = target; this._profitRaf = 0; this._profitTo = null; el()?.parentElement.classList.remove('gz-counting'); }
    };
    this._profitRaf = requestAnimationFrame(step);
  }

  render() {
    if (!this._open) return;
    const p = this.profile;
    if (this.mode === 'stash') this.sweepStoredBags();   // bags / rigs that reached the stash by any route (unequip, loadouts, raid return, mail …) are emptied
    // preserve scroll positions
    const scrolls = {};
    this.root.querySelectorAll('[data-scroll]').forEach((el) => { scrolls[el.dataset.scroll] = el.scrollTop; });
    this.uidMap.clear();
    this.grids.clear();
    this.cell = this.computeCell();

    const equipHTML = () => `<div class="gz-equip">${[...SLOTS.slice(0, 2), 'melee', ...SLOTS.slice(2)].map((s) => (s === 'melee' ? this.meleeSlotHTML() : this.slotHTML(s))).join('')}</div>`;
    const carryParts = () => {
      const bp = p.equip.backpack;
      const bpBody = bp
        ? this.gridHTML('backpack', bp.grid)
        : `<div class="gz-empty-note"><span>バックパック未装備</span><em>NO BACKPACK EQUIPPED</em></div>`;
      const rig = p.equip.rig;
      const rigBody = rig
        ? `<div class="gz-sub-l">リグ<em>RIG · ${esc(def(rig).short || def(rig).name)} · ${capCells(def(rig))}マス / ${rig.grid.parts?.length || 1}ポーチ</em></div>${this.gridHTML('rig', rig.grid)}`
        : `<div class="gz-sub-l gz-sub-none">リグ未装備<em>NO RIG</em></div>`;
      return { rig: panel('リグ・ポケット', 'RIG / POCKETS', `${rigBody}<div class="gz-sub-l">ポケット<em>POCKETS ${p.pockets.w}×${p.pockets.h}</em></div>${this.gridHTML('pockets', p.pockets)}`, { extra: this.mode === 'stash' && !this.loot ? this.stashAllBtnHTML() : '', tip: 'Rキーの装填・治療はリグとポケットから。弾は武器へドラッグすればどこからでも装填できる。' })
        , bag: panel('バックパック', 'BACKPACK', bpBody, { extra: bp ? `${esc(def(bp).short || def(bp).name)} · ${bp.grid.w}×${bp.grid.h}` : '' })
        , keys: (p.keys ? panel('鍵ポーチ', 'KEY POUCH', this.keysHTML(p.keys), { extra: `${p.keys.parts[0].w}×${p.keys.parts[0].h}${this.mode !== 'raid' ? ` <button class="gz-secure-up" data-cards-fill title="倉庫・ボックス・キーケースにある鍵とカードキーを、種類ごとに1つずつ鍵ポーチへ入れる">鍵・カード一括</button>` : ''}${this.mode !== 'raid' && keysNext(p) ? ` <button class="gz-secure-up" data-keys-up ${p.money < keysNext(p).cost ? 'disabled' : ''}>${keysNext(p).w}×${keysNext(p).h}へ ₵${fmt(keysNext(p).cost)}</button>` : ''}`, cls: 'gz-panel-secure gz-panel-keys', tip: '鍵・カード専用。死亡しても失われない。マップごとの枠に分かれ、入り切らない分は「共通」に入る。' }) : '')
        , secure: panel('セキュアポーチ', 'SECURE POUCH', this.gridHTML('secure', p.secure), { extra: `${p.secure.w}×${p.secure.h}${this.mode !== 'raid' && secureNext(p) ? ` <button class="gz-secure-up" data-secure-up ${p.money < secureNext(p).cost ? 'disabled' : ''}>${secureNext(p).w}×${secureNext(p).h}へ ₵${fmt(secureNext(p).cost)}</button>` : ''}`, cls: 'gz-panel-secure', tip: '中身は死亡しても失われない。' }) };
    };
    // 出撃中の Tab の鍵ポーチは右の列(戦利品の下)に置く。真ん中の列の下だと 1280×720 で隠れる
    let keysAside = '';
    const carryHTML = () => { const B = carryParts(); if (this.mode === 'raid') keysAside = B.keys; return `${B.rig}${B.bag}${this.mode === 'raid' ? '' : B.keys}<div class="gz-pouch-dock">${B.secure}</div>`; };
    const stashHTML = () => stashPanelHTML(this, panel, stashToolsHTML(this));   // tab rail + main stash / box grid (stash-tabs.js)

    let html;
    if (this.mode === 'raid') {
      const L = this.loot;
      let lootPanel;
      if (L && L.grid) {
        const lgs = lootGrids(L);
        const all = lgs.flatMap((x) => x.grid.items);
        const hidden = all.filter((i) => !L.revealed?.has(i.uid)).length;
        const status = hidden ? `<span class="gz-searching-lbl"><i class="gz-spin"></i>捜索中${uiNew() ? '' : ' SEARCHING'} · ${hidden}</span>` : (all.length ? (uiNew() ? '捜索完了' : '捜索完了 SEARCHED') : uiNew() ? '空' : '空 EMPTY');
        const body = isCorpse(L)
          ? `<div class="gz-corpse" data-scroll="corpse">${lgs.map((x) => x.key === 'loot' ? this.corpseGearHTML(L) : `<div class="gz-sub-l">${x.title}<em>${x.en}${x.owner ? ` · ${esc(def(x.owner).short || def(x.owner).name)}` : ''}</em></div>${this.gridHTML(x.key, x.grid)}`).join('')}</div>`
          : this.gridHTML('loot', L.grid);
        lootPanel = panel(esc(L.title || 'コンテナ'), 'LOOT', body, { extra: status, cls: 'gz-panel-loot' });
      } else {
        lootPanel = panel('周囲に物資なし', 'NO CONTAINER', `<div class="gz-empty-note gz-empty-big"><span>周囲に物資なし</span><em>NOTHING TO LOOT NEARBY</em></div>`, { cls: 'gz-panel-loot' });
      }
      html = `<div class="gz-inv gz-inv-raid${this._enter ? ' gz-enter' : ''}" style="--cell:${this.cell}px">
        <div class="gz-inv-top">
          <div class="gz-inv-title"><b>インベントリ</b><em>INVENTORY</em></div>
          <div class="gz-inv-metas">${(() => { const ts = uiNew() && this.opts.tabStats?.(); if (ts) { this._profitTarget = null; return ts; } const pr = this.opts.getRaidProfit?.(); this._profitTarget = pr; if (pr == null) return ''; const v = this._profitShown ?? pr; return `<div class="gz-inv-meta gz-inv-profit" data-profit-box><span>持ち物の評価増減<em>VALUE CHANGE</em></span><b data-profit class="${v >= 0 ? 'gz-pos' : 'gz-neg'}">${v >= 0 ? '+' : '−'}₵ ${fmt(Math.abs(Math.round(v)))}</b></div>`; })()}
          ${uiNew() && this.opts.tabStats?.() ? '' : `<div class="gz-inv-meta"><span>所持品価値<em>CARRIED VALUE</em></span><b>₵ ${fmt(p.carriedValue())}</b></div>`}</div>
        </div>
        <div class="gz-inv-cols">
          <div class="gz-col gz-col-a" data-scroll="rcola">
            ${panel('身体状態', 'VITALS', `<div data-health>${healthHTML(this.getHealth())}</div>`, { cls: 'gz-panel-health' })}
            ${panel('装備', 'EQUIPMENT', equipHTML())}
          </div>
          <div class="gz-col gz-col-b" data-scroll="rcolb">${carryHTML()}</div>
          <div class="gz-col gz-col-c" data-scroll="rcolc">${lootPanel}${keysAside}</div>
        </div>
        <div class="gz-inv-foot">Tab / Esc 閉じる ・ F / Shift+クリック 素早く移動 ・ R 回転 ・ ダブルクリック 移動・使用 ・ 右クリック 武器の改造${helpTip('Ctrl+クリック／ドラッグで複数選択。ダブルクリック: コンテナ・死体の中身は持ち物へ移動、医薬品は使用、装備中の武器は装填、ケースは開く、それ以外は反対側へ移動。パーツや弾は武器へドラッグで取り付け・装填。')}</div>
      </div>`;
    } else if (this.view === 'trader') {
      html = `<div class="gz-inv gz-inv-trader" style="--cell:${this.cell}px">
        <div class="gz-sell" data-sell><div class="gz-sell-ico">₵</div><div><b>売却</b><em>SELL</em><span>ここにドラッグ ・ 右クリック → 売却</span></div><div class="gz-sell-price"></div></div>
        ${stashHTML()}
      </div>`;
    } else if (this.layout === 'gear') {
      html = gearHTML(this, { carry: carryParts, stash: stashHTML });
    } else if (homeV2()) {      // the new front page (prep-home.js)
      html = prepHomeHTML(this, { panel, equip: equipHTML, carry: carryParts, stash: stashHTML, supply: () => this.supplyParts() });
    } else {
      html = `<div class="gz-inv gz-inv-stash" style="--cell:${this.cell}px">
        <div class="gz-inv-cols">
          <div class="gz-col gz-col-a" data-scroll="cola">${tryButtonHTML()}${loadoutBarHTML(this)}${panel('装備', 'EQUIPMENT', equipHTML(), { extra: `₵ ${fmt(p.entryValue())}` })}
            ${this.resupplyHTML()}
            <div class="gz-hint-box">F 倉庫⇄装備 ・ R 回転 ・ 右クリック メニュー${this.mode === 'stash' ? ' ・ B 持ち物を倉庫へ' : ''}${helpTip('F / Shift+クリックで倉庫⇄装備へ素早く移動。ダブルクリックでも倉庫⇄装備へ移動（装備中の武器は装填、キーケースやバッグは開く）。弾やパーツは武器へドラッグ。Ctrl+クリック／ドラッグで複数選択。')}</div></div>
          <div class="gz-col gz-col-b" data-scroll="colb">${carryHTML()}</div>
          <div class="gz-col gz-col-c">${stashHTML()}</div>
        </div>
      </div>`;
    }
    this.root.innerHTML = html;
    markGear(this, this.drag?.item);
    this.tickProfit();   // 今回の収支: a rise counts up like the lobby funds
    renderCaseWin(this);   // opened case / bag window (case-view.js)
    applyStashView(this);   // stash filter / search marks (stash-tools.js)
    this._enter = false;
    this.root.querySelectorAll('[data-scroll]').forEach((el) => { if (scrolls[el.dataset.scroll]) el.scrollTop = scrolls[el.dataset.scroll]; });
    if (this.drag) {
      this.root.querySelector(`[data-uid="${this.drag.item.uid}"]`)?.classList.add('gz-drag-src');
    }
    if (this.hoverUid && !this.uidMap.has(this.hoverUid)) this.hideTip();
  }

  getHealth() {
    try { return this.opts.getHealth?.() ?? null; } catch (e) { return null; }
  }

  renderHealth() {
    const host = this.root.querySelector('[data-health]');
    if (host) host.innerHTML = healthHTML(this.getHealth());
  }

  /** Melee slot: shows the selected melee weapon; click opens the picker (melee weapons are unlocks, not items). */
  meleeSlotHTML() {
    const it = meleeItem(this.profile), d = def(it);
    return `<div class="gz-slot gz-slot-melee gz-filled" data-melee-open="1" title="クリックで近接武器を選択">
      <div class="gz-slot-label">${SLOT_LABEL.melee}<em>${SLOT_EN.melee}</em></div>
      <div class="gz-melee-cur" style="--tint:${rarityColor(d)}"><div class="gz-ico">${itemIcon(d)}</div><div class="gz-iname">${esc(d.short || d.name)}</div><i class="gz-melee-chg">変更 ▸</i></div></div>`;
  }

  openMeleePick() {
    this.closeMeleePick();
    const p = this.profile, raid = this.mode === 'raid';
    const list = Object.entries(ITEMS).filter(([, d]) => d.type === 'melee').sort((a, b) => a[1].price - b[1].price);
    const pct = (v) => `${Math.round((v || 1) * 100)}%`;
    const rows = list.map(([id, d]) => {
      const own = ownsMelee(p, id), cur = p.melee.sel === id, cost = unitBuy(id, p), mlock = !d.noTrade && traderLocked(p, id) && lockLabel(p, id);
      const btn = cur ? '<b class="gz-mp-on">装備中</b>'
        : raid ? `<button disabled>${own ? '装備' : '未所持'}</button>`
        : own ? `<button data-melee-sel="${id}">装備</button>`
        : d.noTrade ? `<button disabled title="ボスの戦利品として入手">${d.bossOnly ? 'ボス限定' : '非売品'}</button>`
        : mlock ? `<button disabled>${esc(mlock)} 解放</button>` : `<button data-melee-buy="${id}" ${p.money < cost ? 'disabled' : ''}>購入 ₵ ${fmt(cost)}</button>`;
      return `<div class="gz-mp-row${cur ? ' gz-cur' : ''}${own ? '' : ' gz-locked'}" style="--tint:${rarityColor(d)}">
        <div class="gz-mp-ico">${itemIcon(d)}</div>
        <div class="gz-mp-name"><b>${esc(d.name)}</b><span>斬撃 ${hpn(d.slash[0])}/${d.slash[1]} · ${d.chop ? '叩き割り' : '刺突'} ${hpn(d.stab[0])}/${d.stab[1]} · 速さ ${pct(d.spd)} · リーチ ${(1.9 + (d.reach || 0)).toFixed(1)}m · 不意打ち ×${(d.sneak || 2.6).toFixed(1)}${d.bleed ? ` · 出血 ${pct(d.bleed)}` : ''}</span><small>${esc(d.desc || '')}</small>${meleeSkinStripHTML(p, id, own, raid)}</div>
        <div class="gz-mp-btn">${btn}</div></div>`;
    }).join('');
    const el = document.createElement('div');
    el.className = 'gz-mp-wrap';
    el.innerHTML = `<div class="gz-mp"><div class="gz-mp-h">近接武器<em>MELEE — 一度購入すれば永久に使える・死亡しても失わない</em><button data-melee-close>✕</button></div>${raid ? '<div class="gz-mp-note">レイド中は変更できない</div>' : ''}<div class="gz-mp-list">${rows}</div></div>`;
    el.addEventListener('click', async (e) => {
      if (e.target === el || e.target.closest('[data-melee-close]')) { this.closeMeleePick(); return; }
      if (await handleMeleeSkinClick(e, this)) return;   // per-blade skins (melee-skins-ui.js)
      const s = e.target.closest('[data-melee-sel]'), b = e.target.closest('[data-melee-buy]');
      if (s) { p.melee.sel = s.dataset.meleeSel; this.sfx('itemDrop'); this.closeMeleePick(); this.changed(); }
      else if (b && !b.disabled) {
        const id = b.dataset.meleeBuy, d = ITEMS[id], cost = unitBuy(id, p);
        const ok = await uiConfirm(`「${d.name}」を購入しますか？`, { title: '近接武器の購入', titleEn: 'MELEE UNLOCK', ok: `購入 ₵ ${fmt(cost)}`, sub: '購入すると近接武器リストに追加され、いつでも選べる。' });
        if (!ok || p.money < cost || ownsMelee(p, id) || traderLocked(p, id)) return;
        purchase(p, { id, cost, tid: bestOffer(id, p)?.tid }); p.melee.owned.push(id); p.melee.sel = id;
        this.sfx('buy'); toast(`${d.name} を入手  −₵ ${fmt(cost)}`, 'good');
        this.closeMeleePick(); this.changed();
      }
    });
    document.body.appendChild(el);
    this.meleePick = el;
    const onKey = (e) => {   // Esc closes it like every other dialog (a confirm on top of it goes first)
      if (e.key !== 'Escape' || document.querySelector('.gz-modal-wrap')) return;
      e.preventDefault(); e.stopImmediatePropagation(); this.closeMeleePick();
    };
    window.addEventListener('keydown', onKey, true);
    el._off = () => window.removeEventListener('keydown', onKey, true);
  }

  /** Enlarge the key pouch to the next size (items keep their cells). */
  async buyKeysUpgrade() {
    const p = this.profile, n = keysNext(p);
    if (!n || !p.keys) return;
    const ok = await uiConfirm(`鍵ポーチを ${n.w}×${n.h} に拡張しますか？`, { title: '鍵ポーチの拡張', titleEn: `KEY POUCH ${n.w}×${n.h}`, ok: `購入 ₵ ${fmt(n.cost)}`, safe: n.cost >= BIG_SPEND, sub: `マップごとの枠が、それぞれ ${p.keys.parts[0].w}×${p.keys.parts[0].h} → ${n.w}×${n.h} に広がる。中身はそのまま。` });
    if (!ok || keysNext(p) !== n) return;   // 確認が重なった時に、同じ値段で次の段階まで買わない
    if (p.money < n.cost) { toast('資金が足りない', 'bad'); return; }
    spend(p, n.cost, 'stash');
    for (const it of resizeKeys(p.keys, p.keys.lv + 1)) if (!p.stash.autoAdd(it)) p.keys.items.push(it);
    this.sfx('buy'); toast(`鍵ポーチを ${n.w}×${n.h} に拡張  −₵ ${fmt(n.cost)}`, 'good');
    this.changed();
  }

  /** Buy the 3×3 secure container (replaces the 2×2 pouch; items keep their cells). */
  async buySecureUpgrade() {
    const p = this.profile, n = secureNext(p);
    if (!n) return;
    const ok = await uiConfirm(`セキュアポーチを ${n.w}×${n.h} に拡張しますか？`, { title: '金庫の購入', titleEn: `SECURE CONTAINER ${n.w}×${n.h}`, ok: `購入 ₵ ${fmt(n.cost)}`, safe: n.cost >= BIG_SPEND, sub: `死亡しても失われない枠が ${p.secure.w}×${p.secure.h} → ${n.w}×${n.h} に広がる。中身はそのまま。` });
    if (!ok || secureNext(p) !== n) return;   // 確認が重なった時の二重支払いを防ぐ
    if (p.money < n.cost) { toast('資金が足りない', 'bad'); return; }
    spend(p, n.cost, 'stash');
    p.secure.w = Math.max(n.w, p.secure.w); p.secure.h = Math.max(n.h, p.secure.h);
    this.sfx('buy'); toast(`${n.w}×${n.h}金庫を入手  −₵ ${fmt(n.cost)}`, 'good');
    this.changed();
  }

  /** Loadout slot picker: equip from the stash or buy & equip (src/ui/equip-pick.js). Not available in raid. */
  openEquipPick(slot) {
    if (this.mode === 'raid') return;
    this.sfx('uiClick');
    openEquipPick(this, slot);
  }

  closeMeleePick() { this.meleePick?._off?.(); this.meleePick?.remove(); this.meleePick = null; }

  /** Rig / armor slot status: which piece is actually protecting the torso. */
  armorNoteHTML(slot) {
    const eq = this.profile.equip, rd = eq.rig && def(eq.rig);
    if (!rd?.armorClass) return '';
    if (slot === 'rig') return eq.armor
      ? '<div class="gz-arm-note gz-off" title="ボディアーマーを着ている間、リグの装甲は働かない">装甲 無効<em>アーマー優先</em></div>'
      : `<div class="gz-arm-note gz-on">防弾 Lv${rarityOf(rd) + 1}<em>胸・腹を防護中</em></div>`;
    if (slot === 'armor' && !eq.armor) return `<div class="gz-arm-note gz-on">リグが防護中<em>Lv${rarityOf(rd) + 1}</em></div>`;
    return '';
  }

  slotHTML(slot) {
    const it = this.profile.equip[slot];
    let body;
    if (it) {
      this.uidMap.set(it.uid, { item: it, slot, grid: null, hidden: false });
      body = `<div class="gz-item gz-in-slot gz-t-${def(it).type}" data-uid="${it.uid}" style="--tint:${rarityColor(it)}">${itemInnerHTML(it, { rot: false })}</div>`;
      body += this.armorNoteHTML(slot);
    } else {
      body = `<div class="gz-slot-empty"><div class="gz-slot-glyph">${slotGlyph(slot)}</div><span>${SLOT_ACCEPT[slot]}</span></div>` + this.armorNoteHTML(slot);
    }
    const note = this.armorNoteHTML(slot);
    return `<div class="gz-slot gz-slot-${slot}${it ? ' gz-filled' : ''}${note ? ' gz-has-note' : ''}${it && def(it).type === 'rig' && def(it).armorClass ? ' gz-slot-armrig' : ''}" data-slot="${slot}"${this.mode !== 'raid' ? ' title="クリックで倉庫から選ぶ／購入"' : ''}>
      <div class="gz-slot-label">${SLOT_NARROW[slot] || SLOT_LABEL[slot]}<em>${SLOT_EN[slot]}</em></div>${body}</div>`;
  }

  /** Corpse gear laid out like the player's own equipment slots (data stays in L.grid). */
  corpseGearHTML(L) {
    this.grids.set('loot', L.grid);
    const slotOf = (it) => {
      const d = def(it);
      if (d.type === 'weapon') return d.slot === 'secondary' ? 'secondary' : 'primary';
      return ['helmet', 'armor', 'rig', 'backpack', 'melee'].includes(d.type) ? d.type : null;
    };
    const by = {}, extra = [];
    for (const it of L.grid.items) { const s = slotOf(it); if (s && !by[s]) by[s] = it; else extra.push(it); }
    const box = (slot, it) => {
      if (it) this.uidMap.set(it.uid, { item: it, grid: L.grid, key: 'loot', slot: null, hidden: false });
      const body = it
        ? `<div class="gz-item gz-in-slot gz-t-${def(it).type}${this.sel?.has(it.uid) ? ' gz-sel' : ''}" data-uid="${it.uid}" style="--tint:${rarityColor(it)}">${itemInnerHTML(it, { rot: false })}</div>`
        : `<div class="gz-slot-empty"><div class="gz-slot-glyph">${slotGlyph(slot)}</div><span>なし</span></div>`;
      return `<div class="gz-slot gz-slot-${slot} gz-cslot${it ? ' gz-filled' : ''}"><div class="gz-slot-label">${SLOT_NARROW[slot] || SLOT_LABEL[slot]}<em>${SLOT_EN[slot]}</em></div>${body}</div>`;
    };
    const order = ['primary', 'secondary', 'melee', 'helmet', 'armor', 'rig', 'backpack'];
    const slots = order.filter((s) => s !== 'melee' || by.melee).map((s) => box(s, by[s]));
    for (const it of extra) slots.push(box(slotOf(it) || 'primary', it));
    return `<div class="gz-sub-l">装備<em>GEAR</em></div><div class="gz-equip gz-equip-corpse">${slots.join('')}</div>`;
  }

  /** 鍵ポーチ: a tab per map, below it the section of the chosen one (the grid slides behind a window, so cells and drops work as anywhere else). */
  keysHTML(g) {
    if (!g.parts.some((q) => q.map === this.keyTab)) { const m = this.mode === 'raid' ? raidMap() : null; this.keyTab = g.parts.find((q) => q.map === m)?.map || g.parts.find((q) => g.items.some((it) => it.y >= q.y && it.y < q.y + q.h))?.map || g.parts[0].map; }
    const q = g.parts.find((p) => p.map === this.keyTab), n = (p) => g.items.filter((it) => it.y >= p.y && it.y < p.y + p.h).length;
    return `<div class="gz-ktabs">${g.parts.map((p) => { const c = n(p); return `<button class="${p === q ? 'on' : ''}" data-ktab="${esc(p.map)}" title="${esc(p.map === KEY_ANY ? 'どのマップの鍵でも入る' : MAPS[p.map]?.name || p.map)}">${esc(keyTabName(p.map))}<b>${c || ''}</b></button>`; }).join('')}</div><div class="gz-kwin" style="--kw:${q.w};--kh:${q.h};--ky:${q.y}">${this.gridHTML('keys', g)}</div>`;
  }
  /** Show another section without drawing the screen again (also in the middle of a drag). */
  showKeyTab(map) {
    const q = this.profile.keys?.parts.find((p) => p.map === map), win = this.root?.querySelector('.gz-kwin'); if (!q || !win) return;
    this.keyTab = map; win.style.setProperty('--ky', q.y); win.style.setProperty('--kh', q.h);
    for (const b of this.root.querySelectorAll('[data-ktab]')) b.classList.toggle('on', b.dataset.ktab === map);
  }

  gridHTML(key, grid) {
    this.grids.set(key, grid);
    const L = this.loot;
    const items = grid.items.map((it) => {
      const s = footprint(it, grid);   // key case: 1×1
      const d = def(it);
      const hidden = key.startsWith('loot') && L && !L.revealed?.has(it.uid);
      this.uidMap.set(it.uid, { item: it, grid, key, slot: null, hidden });
      const pos = `--x:${it.x};--y:${it.y};--w:${s.w};--h:${s.h}`;
      if (hidden) {
        const searching = this.search?.item === it;
        const pr = searching ? clamp(this.search.t / this.search.dur, 0, 1) * 100 : 0;
        const rt = searching ? rarityOf(it) : 0;
        return `<div class="gz-item gz-hidden${searching ? ' gz-searching' : ''}" data-uid="${it.uid}" style="${pos}">
          ${searching ? `<i class="gz-spin gz-spin-big"></i><div class="gz-sprog"><i style="width:${pr}%"></i></div>` : '<span class="gz-q">?</span>'}</div>`;
      }
      if (grid.unit) { const m = Math.max(d.w, d.h); return `<div class="gz-item gz-t-${d.type} gz-in-unit${this.sel?.has(it.uid) ? ' gz-sel' : ''}" data-uid="${it.uid}" style="${pos};--iw:${d.w / m};--ih:${d.h / m};--tint:${rarityColor(d)}">${itemInnerHTML(it, { rot: false })}</div>`; }
      return `<div class="gz-item gz-t-${d.type}${this.sel?.has(it.uid) ? ' gz-sel' : ''}" data-uid="${it.uid}" style="${pos};--iw:${d.w};--ih:${d.h};--tint:${rarityColor(d)}">${itemInnerHTML(it)}</div>`;
    }).join('');
    // rig compartments: draw each pouch separately (cells outside pouches are not shown)
    const pouches = grid.parts ? grid.parts.map((q) => `<i class="gz-pouch" style="--x:${q.x};--y:${q.y};--w:${q.w};--h:${q.h}"></i>`).join('') : '';
    return `<div class="gz-grid${grid.parts ? ' gz-grid-pouched' : ''}${grid.unit ? ' gz-grid-unit' : ''}" data-grid="${key}" style="--gw:${grid.w};--gh:${grid.h}">${pouches}${items}</div>`;
  }

  // ---------------------------------------------------------- tooltip
  onOver(e) {
    if (this.drag) return;
    const el = e.target.closest?.('.gz-item');
    if (!el || !this.root.contains(el)) { this.hideTip(); return; }
    const uid = el.dataset.uid;
    if (uid === this.hoverUid) return;
    if (!this.uidMap.get(uid)) return;
    this.hoverUid = uid;
    this.tt.classList.remove('gz-show');
    clearTimeout(this._tipT);
    // details appear once the cursor has rested on the item for a moment (e.now: show right away)
    const show = () => {
      const info = this.uidMap.get(uid);
      if (!this.tt || this.drag || this.hoverUid !== uid || !info) return;
      if (this.layout === 'gear' && this._gsSel === uid) return;   // 選んだ品の説明は下の帯に出ている
      if (info.hidden) {
        this.tt.innerHTML = `<div class="gz-tt-head"><div class="gz-tt-name">未確認のアイテム</div><div class="gz-tt-type">捜索中<em>UNSEARCHED</em></div></div>`;
      } else {
        this.tt.innerHTML = tooltipHTML(info.item, { sell: this.mode === 'stash' })
          + (this.outsideRig(info.item, info.grid) ? (def(info.item).type === 'ammo' ? `<div class="gz-tt-rigwarn">リグ外 — Rキーでは装填できない（武器へドラッグすれば装填できる）<em>DRAG ONTO A GUN TO LOAD</em></div>` : `<div class="gz-tt-rigwarn">リグ外 — レイド中はリグに移さないと使用できない<em>MOVE TO RIG TO USE</em></div>`) : '');
        this.sfx('uiHover');
      }
      this.tt.classList.add('gz-show');
      this.placeTip(this.lastPointer.x || e.clientX, this.lastPointer.y || e.clientY);
    };
    if (e.now) show(); else this._tipT = setTimeout(show, TIP_DELAY);
  }

  hideTip() {
    clearTimeout(this._tipT);
    this.hoverUid = null;
    this.tt?.classList.remove('gz-show');
  }

  placeTip(x, y) {
    if (!this.tt || !this.tt.classList.contains('gz-show')) return;
    const r = this.tt.getBoundingClientRect();
    let left = x + 18, top = y + 18;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
    if (top + r.height > window.innerHeight - 8) top = window.innerHeight - r.height - 8;
    const Z = uiZoom(); this.tt.style.transform = `translate(${Math.max(8, left) / Z}px, ${Math.max(8, top) / Z}px)`;
  }

  // ---------------------------------------------------------- pointer input
  onDown(e) {
    if (e.button !== 0) return;
    const el = e.target.closest('.gz-item');
    const ctrl = e.ctrlKey || e.metaKey;
    if (!el) {
      if (ctrl && e.target.closest('.gz-grid, .gz-panel')) { this.boxStart(e); return; }   // Ctrl+drag on empty space → box select
      if (this.sel?.size && !e.target.closest('button, .gz-menu')) this.clearSel();
      return;
    }
    const info = this.uidMap.get(el.dataset.uid);
    if (!info || info.hidden) return;
    this.press = { info, x: e.clientX, y: e.clientY, el, shift: e.shiftKey, ctrl, alt: e.altKey };
  }

  onMove(e) {
    this.lastPointer.x = e.clientX; this.lastPointer.y = e.clientY;
    if (!this._fArmed) { if (!this._p0) this._p0 = { x: e.clientX, y: e.clientY }; else if (Math.hypot(e.clientX - this._p0.x, e.clientY - this._p0.y) > 8) this._fArmed = true; }
    if (this.box) { this.boxMove(e); return; }
    if (this.drag) { this.updateDrag(e.clientX, e.clientY); return; }
    this.placeTip(e.clientX, e.clientY);
    if (this.press && Math.hypot(e.clientX - this.press.x, e.clientY - this.press.y) > 4) {
      if (this.press.ctrl) { const p0 = this.press; this.press = null; this.boxStart({ clientX: p0.x, clientY: p0.y }); this.boxMove(e); }   // Ctrl+drag from an item → box select too
      else this.startDrag(e);
    }
  }

  onUp(e) {
    if ((this.drag || this.box || this.press) && e.button !== 0) return;   // 右・中ボタンを離しても、掴んでいる品は置かない
    if (this.box) { this.boxEnd(); return; }
    if (this.drag) { this.finishDrag(e.clientX, e.clientY); return; }
    const p = this.press;
    this.press = null;
    if (!p || e.button !== 0) return;
    if (p.ctrl) { this.toggleSel(p.info.item); return; }   // Ctrl+click: multi-select
    if (p.shift) { if (this.selHas(p.info.item)) this.quickMoveSel(); else this.quickMove(p.info.item); }
    else if (p.alt && this.mode === 'stash' && boxQuickMove(this, p.info.item, toast)) { /* Alt+click: into / out of a stash box */ }
    else if (p.info.slot && SLOTS.includes(p.info.slot) && this.mode !== 'raid') this.openEquipPick(p.info.slot);
    else if (this.layout === 'gear') pickGear(this, p.info.item);
    else this.sfx('uiClick');
  }

  onDbl(e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;   // 修飾キー付きは1回目のクリックで処理済み（続けて別の品を動かさない）
    const el = e.target.closest('.gz-item');
    if (!el) return;
    const info = this.uidMap.get(el.dataset.uid);
    if (!info || info.hidden) return;
    const it = info.item, from = this.locate(it);
    const move = () => { if (this.selHas(it)) this.quickMoveSel(); else this.quickMove(it); };   // same as Shift+click / F
    if (this.mode === 'raid' && from?.grid && this.isLoot(from.grid)) return move();   // 金庫・死体・箱の中身: double-click = take it
    if (this.mode === 'raid' && def(it).type === 'med') this.useMed(it, true);
    else if (this.mode === 'raid' && def(it).type === 'repairkit') this.useKit(it);   // 修理キット: fix the most worn fitting gear
    else if (def(it).type === 'weapon' && from?.slot) this.quickLoad(it);   // equipped gun: top up its magazine
    else if (openBoxTab(this, it, toast)) { /* stash box → its tab (stash-tabs.js) */ }
    else if (canOpenInfo(info) && !this.lobbyBag(it)) openContainer(this, it);   // key case / stored bag → floating window (lobby: bags / rigs never open)
    else if (this.mode === 'stash' || this.loot?.grid) move();   // everything else: to the other side (stash ⇄ gear / gear → open container)
  }

  /** Fill a weapon with the ammo it already uses (or the most plentiful matching type). */
  quickLoad(w) {
    const d = wstats(w);
    const ammo = this.availableAmmo(d.caliber);
    if (!ammo.length) { toast((this.mode === 'raid' && noAmmoMsg(this.profile, d.caliber)) || '対応する弾薬がない', 'warn'); return; }
    const pick = ammo.find(([id]) => id === w.ammoType && (w.loaded || 0) > 0) || ammo.find(([id]) => id === w.ammoType) || ammo[0];
    if (!canLoad(w, pick[0], d.mag)) { toast('装填済み', 'info'); return; }
    this.loadWeapon(w, pick[0]);
  }

  onKey(e) {
    const tg = e.target;   // 入力欄や確認の窓を開いている間は、後ろの品を動かさない
    if (e.key !== 'Escape' && (tg?.tagName === 'INPUT' || tg?.tagName === 'TEXTAREA' || tg?.tagName === 'SELECT' || tg?.isContentEditable || document.querySelector('.gz-modal-wrap'))) return;
    if (e.code === 'KeyR' && this.drag) {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.rotateDrag();
      return;
    }
    // F: instantly move the item under the cursor (same as Shift+click)
    if (e.code === 'KeyF' && !e.repeat && !this.drag && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!this._fArmed || performance.now() - this._openAt < 400) { e.preventDefault?.(); return; }
      const el = document.elementFromPoint(this.lastPointer.x, this.lastPointer.y)?.closest?.('.gz-item');
      const info = el && this.root.contains(el) ? this.uidMap.get(el.dataset.uid) : null;
      if (info && !info.hidden) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.hideMenu?.();
        if (this.selHas(info.item)) this.quickMoveSel(); else this.quickMove(info.item);
        return;
      }
    }
    // B: 持ち物を全部倉庫へ (lobby only)
    if (e.code === 'KeyB' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && this.mode === 'stash' && !this.drag && !this.loot) {
      const t = e.target;
      if (!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) && !document.querySelector('.gz-modal-wrap, .gz-mp-wrap, .gz-qm-wrap')) {   // not behind an open dialog
        e.preventDefault(); e.stopImmediatePropagation();
        this.stashAllCarried();
        return;
      }
    }
    // G: drop the item under the cursor (raid → ground at your feet, lobby → sell to the best bidder)
    if (e.code === 'KeyG' && !e.repeat && !this.drag && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const el = document.elementFromPoint(this.lastPointer.x, this.lastPointer.y)?.closest?.('.gz-item');
      const info = el && this.root.contains(el) ? this.uidMap.get(el.dataset.uid) : null;
      if (info && !info.hidden) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.hideMenu?.(); this.hideTip?.();
        const from = this.locate(info.item);
        if (!from) return;   // container contents can be dropped too
        if (this.mode === 'raid' && this.opts.onDrop) this.dropItems(this.selHas(info.item) ? this.selItems() : [info.item]);
        else if (this.mode === 'stash') this.discard(info.item);
        return;
      }
    }
    if (e.key === 'Escape') {
      if (this.menu) { this.hideMenu(); e.preventDefault(); return; }
      if (this.sel?.size) { this.clearSel(); e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (this.drag) { this.cancelDrag(); e.preventDefault(); return; }
      if (closeContainer(this)) { e.preventDefault(); return; }   // opened case window first
      if (this.mode === 'raid') {
        // Let the game's own Esc handler run first; close only if it didn't.
        setTimeout(() => { if (this._open) this.close(); }, 0);
      }
    }
  }

  // ---------------------------------------------------------- drag & drop
  startDrag(e) {
    const { info, el } = this.press;
    this.press = null;
    const it = info.item;
    const rot = it.rot;
    const cell = this.cell * zoomOf(this.root.firstElementChild);
    const s = sizeOf(it);
    let offX, offY;
    if (info.grid) {
      const r = el.getBoundingClientRect();
      offX = clamp(e.clientX - r.left, 4, s.w * cell - 4);
      offY = clamp(e.clientY - r.top, 4, s.h * cell - 4);
    } else {
      offX = s.w * cell / 2; offY = s.h * cell / 2;
    }
    const ghost = document.createElement('div');
    ghost.className = 'gz-ghost';
    this.layer.appendChild(ghost);
    this.drag = { item: it, from: info.grid ? { grid: info.grid } : { slot: info.slot }, rot, offX, offY, ghost, target: null };
    this.buildGhost();
    el.classList.add('gz-drag-src');
    this.hideTip();
    this.hideMenu();
    markGear(this, it);
    document.body.classList.add('gz-dragging');
    this.sfx('itemPick');
    if (this.profile.keys && info.grid !== this.profile.keys && this.allowedIn(this.profile.keys, it)) this.showKeyTab(keySection(this.profile.keys, it));      // a key in the hand: its map's section opens
    this.updateDrag(e.clientX, e.clientY);
  }

  buildGhost() {
    const { item, rot, ghost } = this.drag;
    const d = def(item);
    const w = rot ? d.h : d.w, h = rot ? d.w : d.h;
    ghost.style.setProperty('--cell', this.cell * zoomOf(this.root.firstElementChild) / uiZoom() + 'px');
    ghost.innerHTML = `<div class="gz-item gz-t-${d.type}" style="--x:0;--y:0;--w:${w};--h:${h};--iw:${d.w};--ih:${d.h};--tint:${rarityColor(d)}">${itemInnerHTML(item, { rot })}</div>`;
  }

  rotateDrag() {
    const dr = this.drag;
    const d = def(dr.item);
    if (d.w === d.h) return;
    dr.rot = !dr.rot;
    const w = dr.rot ? d.h : d.w, h = dr.rot ? d.w : d.h;
    const c = this.cell * zoomOf(this.root.firstElementChild);
    [dr.offX, dr.offY] = [clamp(dr.offY, c / 2, w * c - c / 2), clamp(dr.offX, c / 2, h * c - c / 2)];
    this.buildGhost();
    this.sfx('uiClick');
    this.updateDrag(this.lastPointer.x, this.lastPointer.y);
  }

  updateDrag(x, y) {
    const dr = this.drag;
    const Z = uiZoom(); dr.ghost.style.transform = `translate(${(x - dr.offX) / Z}px, ${(y - dr.offY) / Z}px)`;
    const t = this.computeTarget(x, y);
    dr.target = t;
    this.root.querySelectorAll('.gz-drop-ok, .gz-drop-bad').forEach((el) => el.classList.remove('gz-drop-ok', 'gz-drop-bad'));
    const sellEl = this.root.querySelector('[data-sell]');
    if (sellEl) {
      sellEl.classList.toggle('gz-sell-hot', t?.kind === 'sell');
      sellEl.querySelector('.gz-sell-price').textContent = t?.kind === 'sell' ? unsellable(dr.item) ? '売却不可' : (() => { const so = sellOffer(noLoad(dr.item), this.profile, this.sellTo); return `+₵ ${fmt(so.price)} · ${TRADER[so.tid].short}`; })() : '';
    }
    dr.ghost.classList.toggle('gz-bad', !!t && !t.valid);
    if (!t || !t.rect) { this.hl.className = 'gz-hl'; }
    else {
      const r = t.rect;
      this.hl.className = `gz-hl gz-show ${t.valid ? 'gz-ok' : 'gz-bad'}${t.kind !== 'cell' ? ' gz-hl-target' : ''}`;
      this.hl.style.transform = `translate(${r.left}px, ${r.top}px)`;
      this.hl.style.width = r.width + 'px';
      this.hl.style.height = r.height + 'px';
      this.hl.dataset.label = t.label || '';
    }
    // auto-scroll a scroll container when near its edges
    const sc = document.elementFromPoint(x, y)?.closest?.('[data-scroll]');
    if (sc) {
      const r = sc.getBoundingClientRect();
      if (y < r.top + 36) sc.scrollTop -= 14;
      else if (y > r.bottom - 36) sc.scrollTop += 14;
    }
  }

  /** Where would the dragged item go if dropped at (x,y)? */
  computeTarget(x, y) {
    const it = this.drag.item;
    const from = this.drag.from;
    const el = document.elementFromPoint(x, y);
    if (!el || !this.root.contains(el)) return null;
    const p = this.profile;

    if (el.closest('[data-sell]')) return { kind: 'sell', valid: !unsellable(this.drag.item) };
    { const kt = el.closest('[data-ktab]'); if (kt) { if (kt.dataset.ktab !== this.keyTab) this.showKeyTab(kt.dataset.ktab); return null; } }      // held over a tab of the key pouch: it opens
    const tabT = stashTabTarget(this, el, it); if (tabT) return tabT;   // drop on a stash tab → into that box

    const slotEl = el.closest('[data-slot]');
    if (slotEl) {
      const slot = slotEl.dataset.slot;
      const rect = slotEl.getBoundingClientRect();
      const occ = p.equip[slot];
      if (occ === it) return { kind: 'noop', valid: true, rect };
      if (occ && def(it).type === 'ammo' && def(occ).type === 'weapon' && def(it).caliber === def(occ).caliber) {
        return { kind: 'loadinto', target: occ, valid: canLoad(occ, it.id, wstats(occ).mag), rect, label: '装填 LOAD' };
      }
      if (occ && def(it).type === 'mod' && def(occ).type === 'weapon') return { kind: 'modinto', target: occ, valid: modFits(occ, it), rect, label: '装着 ATTACH' };
      if (occ && this.mode === 'raid' && def(it).type === 'repairkit' && kitFits(it, occ)) return { kind: 'repairinto', target: occ, valid: !!kitQuote(it, occ), rect, label: '修理 REPAIR' };
      if (slotAccepts(slot, it)) {
        if (!occ) return { kind: 'slot', slot, valid: true, rect };
        return { kind: 'swap', slot, valid: this.canSwap(occ, slot), rect, label: '交換 SWAP' };
      }
      if ((slot === 'backpack' || slot === 'rig') && occ) {
        const ok = from.grid !== occ.grid && this.allowedIn(occ.grid, it) && this.canAdd(occ.grid, it);
        return { kind: 'into', target: occ, valid: ok, rect, label: 'バッグへ INTO BAG' };
      }
      return { kind: 'slot', slot, valid: false, rect, label: slotReason(slot, it) };
    }

    if (el.closest('[data-stage]')) {   // 装備画面の人物の上で放す: 入る部位へ
      const ok = SLOTS.filter((s) => slotAccepts(s, it) && p.equip[s] !== it), s = ok.find((q) => !p.equip[q]) || ok[0], rect = el.closest('[data-stage]').getBoundingClientRect();
      return s ? { kind: p.equip[s] ? 'swap' : 'slot', slot: s, valid: p.equip[s] ? this.canSwap(p.equip[s], s) : true, rect, label: `${SLOT_LABEL[s]}に装備` } : { kind: 'slot', valid: false, rect, label: '身に付けられない品' };
    }
    const gridEl = el.closest('[data-grid]');
    if (!gridEl) return null;
    const key = gridEl.dataset.grid;
    const grid = this.grids.get(key);
    if (!grid) return null;
    const gr = gridEl.getBoundingClientRect();
    const zg = gr.width / (gridEl.offsetWidth || gr.width), ox = gr.left + gridEl.clientLeft * zg, oy = gr.top + gridEl.clientTop * zg;
    const cell = (gridEl.clientWidth - 1) * zg / grid.w;
    const cx = Math.floor((x - ox) / cell), cy = Math.floor((y - oy) / cell);
    const under = grid.at(cx, cy);
    if (under && under !== it) {
      const uinfo = this.uidMap.get(under.uid);
      const us = footprint(under, grid);
      const urect = { left: ox + under.x * cell, top: oy + under.y * cell, width: us.w * cell, height: us.h * cell };
      if (uinfo?.hidden) return { kind: 'cell', valid: false, rect: urect };
      const ud = def(under);
      if (ud.stack && under.id === it.id && under.count < ud.stack) return { kind: 'merge', target: under, valid: true, rect: urect, label: '結合 MERGE' };
      if ((ud.type === 'backpack' || ud.type === 'rig' || ud.type === 'case' || ud.type === 'box') && under.grid) {
        const ok = from.grid !== under.grid && this.dropIn(under.grid, it) && this.canAdd(under.grid, it);
        return { kind: 'into', target: under, valid: ok, rect: urect, label: ud.type === 'case' ? 'ケースへ INTO CASE' : ud.type === 'box' ? 'ボックスへ INTO BOX' : 'バッグへ INTO BAG' };
      }
      if (ud.type === 'weapon' && def(it).type === 'mod') return { kind: 'modinto', target: under, valid: modFits(under, it), rect: urect, label: '装着 ATTACH' };
      if (this.mode === 'raid' && def(it).type === 'repairkit' && kitFits(it, under)) return { kind: 'repairinto', target: under, valid: !!kitQuote(it, under), rect: urect, label: '修理 REPAIR' };
      if (ud.type === 'weapon' && def(it).type === 'ammo' && def(it).caliber === ud.caliber) {
        return { kind: 'loadinto', target: under, valid: canLoad(under, it.id, wstats(under).mag), rect: urect, label: '装填 LOAD' };
      }
    }
    const d = def(it), unit = !!grid.unit;   // key case: everything is 1×1, dropped on the cell under the cursor
    const w = unit ? 1 : this.drag.rot ? d.h : d.w, h = unit ? 1 : this.drag.rot ? d.w : d.h;
    const px = unit ? cx : Math.round((x - this.drag.offX - ox) / cell);
    const py = unit ? cy : Math.round((y - this.drag.offY - oy) / cell);
    const valid = this.dropIn(grid, it) && grid.fits(it, px, py, this.drag.rot, it);
    // auto-rotate: doesn't fit this way round but does turned 90° over the cell under the cursor → drop it rotated
    if (!valid && !unit && d.w !== d.h && this.dropIn(grid, it)) {
      const r2 = !this.drag.rot, w2 = r2 ? d.h : d.w, h2 = r2 ? d.w : d.h;
      let best = null;
      for (let yy = cy - h2 + 1; yy <= cy; yy++) for (let xx = cx - w2 + 1; xx <= cx; xx++) {
        if (!grid.fits(it, xx, yy, r2, it)) continue;
        const dd = Math.abs(xx - px) + Math.abs(yy - py);
        if (!best || dd < best.dd) best = { xx, yy, dd };
      }
      if (best) return { kind: 'cell', grid, key, x: best.xx, y: best.yy, rot: r2, valid: true, label: '回転 ROTATE', rect: { left: ox + best.xx * cell, top: oy + best.yy * cell, width: w2 * cell, height: h2 * cell } };
    }
    // loose swap: no item right under the cursor → the single item overlapping the drop footprint
    let swapWith = under && under !== it ? under : null;
    if (!valid && this.swapIn(grid, it)) {
      const hit = new Set(), qx = clamp(px, 0, Math.max(0, grid.w - w)), qy = clamp(py, 0, Math.max(0, grid.h - h));   // held over the edge: the nearest place inside
      for (let yy = qy; yy < qy + h; yy++) for (let xx = qx; xx < qx + w; xx++) {
        const o = xx >= 0 && yy >= 0 && xx < grid.w && yy < grid.h ? grid.at(xx, yy) : null;
        if (o && o !== it) hit.add(o);
      }
      if (!swapWith && hit.size === 1) swapWith = [...hit][0];
      // several small items under the drop (e.g. two 1×1 under a 1×2) → swap them all into the space the dragged item leaves
      if ((hit.size > 1 || (hit.size === 1 && (qx !== px || qy !== py))) && hit.size <= 20 && from?.grid && ![...hit].some((o) => this.uidMap.get(o.uid)?.hidden)) {
        const list = [...hit];
        if (this.gridSwapMany(it, from, list, grid, this.drag.rot, qx, qy, false)) return { kind: 'gswap', grid, key, unders: list, x: qx, y: qy, valid: true, label: '入替 SWAP', rect: { left: ox + qx * cell, top: oy + qy * cell, width: w * cell, height: h * cell } };
      }
    }
    if (!valid && swapWith && !this.uidMap.get(swapWith.uid)?.hidden) {
      const under = swapWith;
      const us = footprint(under, grid);
      const urect = { left: ox + under.x * cell, top: oy + under.y * cell, width: us.w * cell, height: us.h * cell };
      if (this.gridSwap(it, from, under, grid, this.drag.rot, px, py, false)) return { kind: 'gswap', grid, key, under, x: px, y: py, valid: true, rect: urect, label: '入替 SWAP' };
    }
    return { kind: 'cell', grid, key, x: px, y: py, valid, rect: { left: ox + px * cell, top: oy + py * cell, width: w * cell, height: h * cell } };
  }

  finishDrag(x, y) {
    const dr = this.drag;
    if (dr.from.grid ? !dr.from.grid.has(dr.item) : this.profile.equip[dr.from.slot] !== dr.item) { this.endDrag(); this.changed(); return; }   // used up while it was on the cursor (med finished, rounds loaded): dropping it would bring it back
    const t = this.computeTarget(x, y);
    const it = dr.item, from = dr.from;
    let changed = false;
    let sound = 'itemDrop';
    if (t && t.valid) {
      switch (t.kind) {
        case 'cell':
          if (t.grid === this.profile.stash || isStashBoxGrid(this.profile, t.grid)) this.stashSpill(it, from);
          changed = this.moveTo(it, from, () => t.grid.place(it, t.x, t.y, t.rot ?? dr.rot));   // t.rot: auto-rotated to fit
          if (changed && t.key?.startsWith('loot')) this.loot?.revealed?.add(it.uid);
          break;
        case 'slot':
          changed = this.moveTo(it, from, () => { this.profile.equip[t.slot] = it; it.rot = false; return true; });
          if (changed && (t.slot === 'backpack' || t.slot === 'rig')) sound = 'zip';
          break;
        case 'swap':
          changed = this.swapInto(it, from, t.slot);
          break;
        case 'gswap':
          changed = t.unders ? this.gridSwapMany(it, from, t.unders, t.grid, dr.rot, t.x, t.y, true) : this.gridSwap(it, from, t.under, t.grid, dr.rot, t.x, t.y, true);
          break;
        case 'merge': {
          const left = Grid.mergeStack(it, t.target);
          if (left <= 0) this.detach(it, from);
          changed = true;
          break;
        }
        case 'into':
          changed = this.moveTo(it, from, () => this.atomicAdd(t.target.grid, it));
          if (changed) sound = 'zip';
          break;
        case 'install':   // stash box → install slot (stash-tabs.js)
          changed = this.moveTo(it, from, () => installBox(this.profile, it));
          if (changed) { sound = 'zip'; toast(`${def(it).name} を設置した`, 'good'); }
          break;
        case 'modinto':
          changed = this.mountMod(t.target, it, from);
          if (changed) sound = 'mag_in';
          break;
        case 'loadinto':
          // raid: any bag works for a drag reload — the gun in hand plays the reload motion, any other gun takes
          // the same reload time (progress bar on the gun) before the rounds go in
          if (this.mode === 'raid' && from.grid && this.opts.onDragLoad) changed = this.opts.onDragLoad(t.target, it, from.grid);
          else changed = this.loadFromStack(t.target, it, from);
          break;
        case 'repairinto':
          changed = this.applyKit(it, t.target, from);
          break;
        case 'sell':
          this.endDrag();
          if (this.selHas(it)) this.sellMany(this.selItems()); else this.sellItem(it);
          return;
        default: break;
      }
    }
    this.endDrag();
    if (!t && this.dropOnEmpty(it, x, y)) return;   // released over empty space → throw away (raid: on the ground / lobby: discard)
    if (changed) { this.sfx(sound); this.changed(); }
    else {
      this.sfx(t ? 'uiClick' : 'itemDrop');
      const why = t && !t.valid && (t.kind === 'cell' || t.kind === 'into') && this.nestWhy(t.grid || t.target?.grid, it);
      if (why) toast(why, 'warn');
    }
  }

  endDrag() {
    const dr = this.drag;
    if (!dr) return;
    dr.ghost.remove();
    this.drag = null;
    document.body.classList.remove('gz-dragging');
    if (this.hl) this.hl.className = 'gz-hl';
    this.root.querySelectorAll('.gz-drag-src').forEach((el) => el.classList.remove('gz-drag-src'));
    const sellEl = this.root.querySelector('[data-sell]');
    if (sellEl) { sellEl.classList.remove('gz-sell-hot'); sellEl.querySelector('.gz-sell-price').textContent = ''; }
  }

  cancelDrag() { this.press = null; if (this.drag) this.endDrag(); }

  // ---------------------------------------------------------- data ops
  changed() {
    this.hideMenu();   // 開いたままのメニューは、動いた後の品を指している
    this.render();
    try { this.opts.onChange?.(); } catch (e) { console.error(e); }
  }

  locate(it) {
    const info = this.uidMap.get(it.uid);
    if (info) return info.grid ? { grid: info.grid } : { slot: info.slot };
    for (const s of SLOTS) if (this.profile.equip[s] === it) return { slot: s };
    for (const g of this.allGrids()) if (g.has(it)) return { grid: g };
    return null;
  }

  /** Lobby: a bag / rig put away into the stash empties its contents into the stash first. */
  stashSpill(it, from) {
    const p = this.profile;
    if (this.mode !== 'stash' || !it.grid?.items.length || !['backpack', 'rig'].includes(def(it).type)) return 0;
    if (from?.grid === p.stash || isStashBoxGrid(p, from?.grid)) return 0;   // already in the stash: just rearranging
    let n = 0, left = 0;
    for (const x of [...it.grid.items]) {
      it.grid.remove(x);
      if (this.atomicAdd(p.stash, x)) n++; else { it.grid.items.push(x); left++; }
    }
    if (n) toast(`${def(it).short || def(it).name} の中身 ${n} 点を倉庫に出した${left ? `（入りきらない ${left} 点は中に残した）` : ''}`, left ? 'warn' : 'good');
    return n;
  }

  /** Lobby: bags / rigs are always empty there, so they are not opened. */
  lobbyBag(it) { return this.mode === 'stash' && ['backpack', 'rig'].includes(def(it)?.type); }

  /** Lobby: every backpack / rig lying in the stash (or a stash box) gets its contents put into the stash. Returns the number moved. */
  sweepStoredBags() {
    const p = this.profile;
    if (this.mode !== 'stash' || !p?.stash) return 0;
    let n = 0, left = 0;
    for (let pass = 0; pass < 4; pass++) {   // a bag inside a bag lands in the stash first, then is emptied next pass
      let moved = 0;
      for (const g of [p.stash, ...stashGrids(p).slice(1)]) for (const bag of [...g.items]) {
        if (!bag.grid?.items.length || !['backpack', 'rig'].includes(def(bag).type)) continue;
        for (const x of [...bag.grid.items]) {
          bag.grid.remove(x);
          if (p.stash.autoAdd(x)) moved++; else { bag.grid.items.push(x); left++; }
        }
      }
      n += moved;
      if (!moved) break;
    }
    if (n) { toast(`倉庫のバッグ・リグの中身 ${n} 点を倉庫に出した${left ? `（入りきらない ${left} 点は中に残した）` : ''}`, left ? 'warn' : 'good'); p.save?.(); }
    return n;
  }

  /** Is `g` one of the open container's / corpse's grids? */
  isLoot(g) { return isLootGrid(this.loot, g); }

  /** Put `it` into the open container / corpse (corpse: gear / rig / bag / pockets by type). `skip` = grids to avoid. */
  lootAdd(it, skip = []) {
    const L = this.loot;
    if (!L?.grid || hasLock(it)) return false;
    const gs = lootTargets(L, it).filter((g) => !skip.includes(g) && g !== it.grid);
    for (const g of gs) if (this.allowedIn(g, it) && this.atomicAdd(g, it)) { L.revealed?.add(it.uid); return true; }
    if (isCorpse(L) && !skip.includes(L.pockets)) {   // corpse pockets grow so nothing is ever lost
      while (L.pockets.h < 12) { L.pockets.h++; if (this.atomicAdd(L.pockets, it)) { L.revealed?.add(it.uid); return true; } }
    }
    return false;
  }

  allGrids() {
    const p = this.profile;
    const g = [];
    if (p.equip.rig) g.push(p.equip.rig.grid);
    g.push(p.pockets);
    if (p.equip.backpack) g.push(p.equip.backpack.grid);
    g.push(p.secure);
    if (this.mode === 'stash') g.push(...stashGrids(p));   // stash + installed boxes, also the ones not on screen (gunsmith parts from 鉄棚)
    for (const x of lootGrids(this.loot)) g.push(x.grid);
    return g;
  }

  detach(it, from) {
    if (from.grid) from.grid.remove(it);
    else if (from.slot && this.profile.equip[from.slot] === it) this.profile.equip[from.slot] = null;
  }

  reattach(it, from) {
    if (from.grid) { if (!from.grid.has(it)) from.grid.items.push(it); }
    else if (from.slot) this.profile.equip[from.slot] = it;
  }

  /** Detach from origin, run op; restore origin if op fails. */
  moveTo(it, from, op) {
    const took = watchRare(this, it, from);
    this.detach(it, from);
    let ok = false;
    try { ok = !!op(); } catch (e) { console.error(e); ok = false; }
    if (!ok) this.reattach(it, from);
    took(ok);
    return ok;
  }

  /** Non-empty backpacks may only live in the stash or a loot container; never inside their own grid. */
  allowedIn(grid, it) {
    if (this.mode === 'stash' && this.isStoredBagGrid(grid)) return false;   // lobby: bags / rigs lying in the stash take nothing in
    if (this.isLoot(grid) && hasLock(it)) return false;   // ロック中の品はコンテナへ手放せない
    const kind = gridKind(this.profile, grid, this.loot?.grid);
    const raidBag = this.raidBagNest(kind, it);
    if (it.grid) {
      if (grid === it.grid || holdsGrid(it, grid)) return false;   // never inside itself (or a bag it carries)
      if (it.grid.items.length && !it.grid.unit && grid !== this.profile.stash && !this.isLoot(grid) && !raidBag) return false;   // full key cases travel anywhere
    }
    return raidBag || nestAllowed(kind, it);   // no bag-in-bag (container-rules.js) — except in a backpack during a raid
  }

  /** A swap may leave anything but bags and boxes in a storage box, whatever it is meant for (2026-12-26: rounds in the valuables safe): nobody wants to look for another place first. */
  swapIn(grid, it) { return this.allowedIn(grid, it) || (!!boxAcceptOf(gridKind(this.profile, grid, this.loot?.grid)) && !it.grid && boxAccepts('any', it)); }
  /** Put down by hand: rounds go into the valuables safe too. */
  dropIn(grid, it) { return this.allowedIn(grid, it) || (def(it).type === 'ammo' && boxAcceptOf(gridKind(this.profile, grid, this.loot?.grid)) === 'loot'); }

  /** Is `grid` the inside of a bag / rig that lies in the stash (or a stash box), i.e. not worn? */
  isStoredBagGrid(grid) {
    const p = this.profile;
    if (!grid || grid === p.stash || grid === p.equip.backpack?.grid || grid === p.equip.rig?.grid) return false;
    for (const g of stashGrids(p)) for (const o of g.items) if (o.grid === grid && ['backpack', 'rig'].includes(def(o).type)) return true;
    return false;
  }

  /** During a raid, bags and rigs (even full ones) may be packed into a backpack, and rigs into a rig (unpacked to the stash after the raid).
   *  An empty stash box found in a raid (boss-raid reward case) rides in the backpack / rig / pockets too: fixNesting moves it to the stash
   *  on extraction (main.js endRaid) and it is installed in a free slot. */
  raidBagNest(kind, it) {
    if (this.mode !== 'raid') return false;
    const t = def(it).type;
    if (t === 'box') return !it.grid?.items?.length && (kind === 'backpack' || kind === 'rig' || kind === 'pockets');
    return (kind === 'backpack' && (t === 'backpack' || t === 'rig')) || (kind === 'rig' && t === 'rig');   // raid: rig-in-rig too (stored rig = 2×1, needs a pouch that big)
  }

  /** Why `it` may not go into `grid` (nesting rule), or null. */
  nestWhy(grid, it) {
    if (this.isLoot(grid) && hasLock(it)) return 'ロック中の品はコンテナに入れられない';
    if (this.mode === 'stash' && this.isStoredBagGrid(grid)) return '倉庫に置いたバッグ・リグには入れられない（装備してから入れる）';
    if (grid && this.raidBagNest(gridKind(this.profile, grid, this.loot?.grid), it)) return null;
    return grid ? nestReason(gridKind(this.profile, grid, this.loot?.grid), it) : null;
  }

  canAdd(grid, it) {
    const d = def(it);
    if (d.stack) {
      let room = 0;
      for (const o of grid.items) if (o.id === it.id && o !== it && sameMark(o, it)) room += Math.max(0, d.stack - o.count);
      if (room >= it.count) return true;
    }
    return !!grid.findSpot(it);
  }

  /** autoAdd that leaves everything untouched on failure. */
  atomicAdd(grid, it) {
    if (!this.allowedIn(grid, it)) return false;
    const snap = grid.items.filter((o) => o.id === it.id).map((o) => [o, o.count]);
    const c0 = it.count;
    if (grid.autoAdd(it)) return true;
    for (const [o, c] of snap) o.count = c;
    it.count = c0;
    return false;
  }

  findSpotIgnoring(grid, it, ignore) {
    for (const rot of [false, true]) {
      for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) if (grid.fits(it, x, y, rot, ignore)) return { x, y, rot };
    }
    return null;
  }

  canSwap(occ, slot) {
    const from = this.drag.from;
    const it = this.drag.item;
    if (from.slot) return slotAccepts(from.slot, occ);
    if (!this.allowedIn(from.grid, occ)) return false;
    return !!this.findSpotIgnoring(from.grid, occ, it);
  }

  swapInto(it, from, slot) {
    const p = this.profile;
    const occ = p.equip[slot];
    if (from.slot) {
      if (!slotAccepts(from.slot, occ)) return false;
      p.equip[from.slot] = occ;
      p.equip[slot] = it;
      return true;
    }
    const g = from.grid;
    const ox = it.x, oy = it.y;
    g.remove(it);
    let spot = null;
    for (const rot of [false, true]) if (!spot && g.fits(occ, ox, oy, rot)) spot = { x: ox, y: oy, rot };
    spot = spot || g.findSpot(occ);
    if (!spot || !this.allowedIn(g, occ)) { g.items.push(it); return false; }
    g.place(occ, spot.x, spot.y, spot.rot);
    p.equip[slot] = it;
    it.rot = false;
    if (this.isLoot(g)) this.loot.revealed?.add(occ.uid);
    return true;
  }

  /**
   * Swap the dragged item `it` (coming from `from`) with `under`, which sits in `grid`.
   * `it` takes the place of `under` (cursor position first, then under's position);
   * `under` goes where `it` was (its old cell / equipment slot, else any free spot in that grid).
   * commit=false: dry run (always rolled back) — returns whether the swap is possible.
   */
  /** Swap `it` with several items under its drop footprint: `it` goes to (px,py), they go where `it` was (or anywhere in that grid). */
  gridSwapMany(it, from, unders, grid, rot, px, py, commit) {
    if (!from?.grid || unders.includes(it) || unders.some((u) => u.grid && (u.grid === from.grid || holdsGrid(u, from.grid)))) return false;
    if (!this.swapIn(grid, it) || unders.some((u) => !this.swapIn(from.grid, u))) return false;
    const g = from.grid, sA = { x: it.x, y: it.y, rot: it.rot };
    const snap = unders.map((u) => ({ u, x: u.x, y: u.y, rot: u.rot }));
    this.detach(it, from);
    for (const u of unders) grid.remove(u);
    let ok = grid.fits(it, px, py, rot);
    if (ok) grid.place(it, px, py, rot);
    const placed = [];
    if (ok) {
      const da = def(it), aw = sA.rot ? da.h : da.w, ah = sA.rot ? da.w : da.h;
      // biggest first, into the vacated footprint first, then anywhere in that grid
      for (const u of [...unders].sort((a, b) => def(b).w * def(b).h - def(a).w * def(a).h)) {
        let spot = null;
        for (let y = sA.y; y < sA.y + ah && !spot; y++) for (let x = sA.x; x < sA.x + aw && !spot; x++) for (const r of [u.rot, !u.rot]) if (!spot && g.fits(u, x, y, r)) spot = { x, y, rot: r };
        spot = spot || g.findSpot(u);
        let into = g;
        if (!spot) for (const x of [...this.profile.carryGrids(), this.mode === 'stash' ? this.profile.stash : null]) if (x && x !== g && x !== grid && x !== u.grid && this.allowedIn(x, u) && (spot = x.findSpot(u))) { into = x; break; }
        if (!spot) { ok = false; break; }
        into.place(u, spot.x, spot.y, spot.rot); placed.push([u, into]);
      }
    }
    if (ok && commit) {
      if (this.isLoot(grid)) this.loot.revealed?.add(it.uid);
      if (this.isLoot(g)) for (const u of unders) this.loot.revealed?.add(u.uid);
      return true;
    }
    for (const [u, into] of placed) into.remove(u);
    grid.remove(it);
    for (const s of snap) { Object.assign(s.u, { x: s.x, y: s.y, rot: s.rot }); grid.items.push(s.u); }
    Object.assign(it, sA); this.reattach(it, from);
    return ok;
  }

  gridSwap(it, from, under, grid, rot, px, py, commit) {
    if (!from || it === under) return false;
    if (under.grid && from.grid === under.grid) return false;   // bag into itself
    if (!this.swapIn(grid, it)) return false;
    if (from.slot && !slotAccepts(from.slot, under)) return false;
    if (from.grid && !this.swapIn(from.grid, under)) return false;
    const sA = { x: it.x, y: it.y, rot: it.rot }, sB = { x: under.x, y: under.y, rot: under.rot };
    this.detach(it, from);
    grid.remove(under);
    let placedA = false, ok = false, underGrid = null;
    // 1) place `it` where `under` was
    const da = def(it);
    const tries = [[px, py, rot], [sB.x, sB.y, rot], [sB.x, sB.y, !rot]];
    for (const r of [rot, !rot]) {
      const w = r ? da.h : da.w, h = r ? da.w : da.h;
      for (let y = sB.y - h + 1; y <= sB.y; y++) for (let x = sB.x - w + 1; x <= sB.x; x++) tries.push([x, y, r]);
    }
    for (const [x, y, r] of tries) if (grid.fits(it, x, y, r)) { grid.place(it, x, y, r); placedA = true; break; }
    // 2) put `under` where `it` came from
    if (placedA) {
      if (from.slot) { this.profile.equip[from.slot] = under; under.rot = false; ok = true; }
      else {
        const g = from.grid;
        let spot = null;
        for (const r of [sB.rot, !sB.rot]) if (!spot && g.fits(under, sA.x, sA.y, r)) spot = { x: sA.x, y: sA.y, rot: r };
        spot = spot || g.findSpot(under);
        if (spot) { g.place(under, spot.x, spot.y, spot.rot); ok = true; underGrid = g; }
        else {   // no room where `it` came from → any other carried grid (or the stash at home)
          const alt = [...this.profile.carryGrids(), this.mode === 'stash' ? this.profile.stash : null]
            .filter((x) => x && x !== g && x !== grid && x !== under.grid && this.allowedIn(x, under));
          for (const x of alt) { const sp = x.findSpot(under); if (sp) { x.place(under, sp.x, sp.y, sp.rot); ok = true; underGrid = x; break; } }
        }
      }
    }
    if (ok && commit) {
      if (this.isLoot(grid)) this.loot.revealed?.add(it.uid);
      if (from.grid && this.isLoot(from.grid)) this.loot.revealed?.add(under.uid);
      return true;
    }
    // roll back (dry run or failure)
    if (from.slot) { if (this.profile.equip[from.slot] === under) this.profile.equip[from.slot] = null; }
    else (underGrid || from.grid).remove(under);
    grid.remove(it);
    Object.assign(under, sB); grid.items.push(under);
    Object.assign(it, sA); this.reattach(it, from);
    return ok;
  }

  // ------------------------------------------------ quick resupply (pick ammo / meds per press)
  /** Count of an item id in a list of grids (rounds for ammo, items otherwise). */
  countIn(grids, id) {
    let n = 0;
    for (const g of grids) for (const i of g.items) if (i.id === id) n += def(i).stack ? i.count : 1;
    return n;
  }

  /** Take up to n of `id` out of the given grids; returns detached pieces. */
  takeFrom(grids, id, n) {
    const pieces = [];
    for (const g of grids) for (const it of [...g.items]) {
      if (n <= 0) return pieces;
      if (it.id !== id) continue;
      if (def(it).stack) {
        const k = Math.min(it.count, n);
        if (k === it.count) { g.remove(it); pieces.push(it); } else { it.count -= k; pieces.push(Object.assign(newItem(id, { count: k }), marksOf(it))); }
        n -= k;
      } else { g.remove(it); pieces.push(it); n -= 1; }
    }
    return pieces;
  }

  /** 置き場がない品は消さない: 拠点では受取箱、出撃中は足元へ。 */
  overflow(it) {
    if (this.mode === 'stash') { mailPush(this.profile, it, 'fix'); toast(`${def(it).short || def(it).name} は空きがないので受取箱へ`, 'warn'); return; }
    if (this.opts.onDrop?.(it)) { toast(`${def(it).short || def(it).name} は空きがないので足元へ`, 'warn'); return; }
    this.profile.pockets.forceAdd(it);
  }

  /** Bring n of `id` into the carried grids: stash stock first, the trader for the rest. */
  carryAdd(id, n) {
    const p = this.profile, d = ITEMS[id];
    const order = (d.type === 'ammo' || d.type === 'med' ? [p.equip.rig?.grid, p.pockets, p.equip.backpack?.grid] : [p.pockets, p.equip.rig?.grid, p.equip.backpack?.grid]).filter(Boolean);   // ammo & meds → rig first (raid rig-only rule)
    const cnt = (pc) => (def(pc).stack ? pc.count : 1);
    const pieces = this.takeFrom(stashGrids(p), id, n);   // stash + stash boxes
    let have = pieces.reduce((a, pc) => a + cnt(pc), 0), poor = false;
    if (have < n) {
      const afford = tradeLocked(p, id) ? 0 : Math.max(0, Math.min(buyRoom(p, id), Math.floor((p.money || 0) / unitBuy(id, p))));
      let k = Math.min(n - have, afford);
      if (k < n - have) { if (buyRoom(p, id) <= k) toast(limitText(id), 'warn'); else poor = true; }
      while (k > 0) { const c = d.stack ? Math.min(d.stack, k) : 1; const pc = newItem(id, { count: c }); pc._buy = true; pieces.push(pc); k -= c; }
    }
    let moved = 0, bought = 0, noRoom = false;
    for (const pc of pieces) {
      const isBuy = !!pc._buy; delete pc._buy;
      const c = cnt(pc);
      if (order.some((g) => this.atomicAdd(g, pc))) { if (isBuy) bought += c; else moved += c; }
      else { noRoom = true; if (!isBuy && !this.atomicAdd(p.stash, pc)) this.overflow(pc); }
    }
    const spent = bought * unitBuy(id, p);
    purchase(p, { id, n: bought, cost: spent, tid: bestOffer(id, p)?.tid });
    return { moved, bought, spent, noRoom, poor };
  }

  pickAdd(id, n) {
    const r = this.carryAdd(id, n), nm = def(id).short || def(id).name;
    if (r.moved || r.bought) {
      this.sfx(r.bought ? 'buy' : 'itemDrop');
      toast(`${nm} +${r.moved + r.bought}${r.bought ? `（購入 ${r.bought} −₵ ${fmt(r.spent)}）` : ''}`, 'good');
      if (r.bought) this.autoReloadFor(id);   // bought ammo goes straight into the equipped guns
    }
    if (r.noRoom) toast('リグ・ポケット・バックパックに空きがない', 'warn');
    else if (r.poor) toast('資金が足りない', 'warn');
    this.changed();
  }

  /** Send n of `id` from the carried grids back to the stash. */
  pickRemove(id, n) {
    const p = this.profile;
    const grids = [p.equip.backpack?.grid, p.pockets, p.equip.rig?.grid, p.secure].filter(Boolean);
    const pieces = this.takeFrom(grids, id, n);
    for (const pc of pieces) if (!this.atomicAdd(p.stash, pc)) { if (!this.stowItem(pc, null)) this.overflow(pc); toast('倉庫に空きがない', 'warn'); }
    if (pieces.length) this.sfx('itemDrop');
    this.changed();
  }

  /** Fill the weapon in `slot` with ammo `id`: on top of what is in the magazine; a full one is emptied into the stash first. */
  pickLoad(slot, id) {
    const p = this.profile, w = p.equip[slot];
    if (!w) return;
    const st = wstats(w);
    if (mustEmpty(w, id, st.mag) && !this.emptyInto(w, [p.stash])) { toast('倉庫に空きがない', 'warn'); this.changed(); return; }
    let need = st.mag - (w.loaded || 0);
    if (need <= 0) { toast('装填済み', 'info'); return; }
    let spent = 0;
    for (const pc of this.takeFrom([...stashGrids(p), ...p.carryGrids()], id, need)) { addRounds(w, id, pc.count); need -= pc.count; }
    if (need > 0) {
      const k = tradeLocked(p, id) ? 0 : Math.min(need, buyRoom(p, id), Math.floor((p.money || 0) / unitBuy(id, p)));
      if (!tradeLocked(p, id) && buyRoom(p, id) < need) toast(limitText(id), 'warn');
      if (k > 0) { addRounds(w, id, k); spent = k * unitBuy(id, p); purchase(p, { id, n: k, cost: spent, tid: bestOffer(id, p)?.tid }); need -= k; }
    }
    this.sfx(spent ? 'buy' : 'mag_in');
    toast(`${def(w).short || def(w).name} に ${def(id).short} を装填${spent ? `（購入 −₵ ${fmt(spent)}）` : ''}`, 'good');
    if (need > 0) toast('弾が足りず満タンにできなかった', 'warn');
    this.changed();
  }

  /** The rows of the shopping list, by kind: { ammo, throw, heal, treat, boost }. */
  supplyParts() {
    const p = this.profile, carried = p.carryGrids(), money = p.money || 0;
    const stockOf = (id) => this.countIn(stashGrids(p), id);   // stash + stash boxes
    const rigN = (id) => (p.equip.rig ? this.countIn([p.equip.rig.grid], id) : 0);   // raid-usable part of `have`
    const addBtn = (id, n) => {
      const st = stockOf(id), short = Math.max(0, n - st), cost = short * unitBuy(id, p);
      const lock = tradeLocked(p, id), ok = st > 0 || (money >= unitBuy(id, p) && !lock);
      return `<button class="gz-pk-add" data-pk-add="${id}" data-n="${n}" ${ok ? '' : 'disabled'}>＋${n}<em>${short ? (lock ? esc(lockLabel(p, id)) : `₵ ${fmt(cost)}`) : '倉庫'}</em></button>`;
    };
    const subBtn = (id, n, have) => `<button class="gz-pk-sub" data-pk-sub="${id}" data-n="${n}" ${have > 0 ? '' : 'disabled'}>−${n}</button>`;
    // two-line row: name · stats · carried count / stock info · buttons
    // 購入可 / 購入不可（解放条件）/ 資金不足 — lobby: tell at a glance which ammo & meds can be bought
    const buyTag = (id) => {
      if (!id) return '';
      if (tradeLocked(p, id)) return `<i class="gz-pk-tag no" title="商人から買えない（${esc(lockLabel(p, id))}）。倉庫の在庫だけ使える">購入不可<small>${esc(lockLabel(p, id))}</small></i>`;
      if (money < unitBuy(id, p)) return '<i class="gz-pk-tag poor" title="所持金が足りない">資金不足</i>';
      return '<i class="gz-pk-tag ok" title="足りない分は商人から自動で購入">購入可</i>';
    };
    const pkRow = (name, stat, info, have, unit, btns, on = false, wide = false, id = null) => `<div class="gz-pk-row${on ? ' on' : ''}${wide ? ' wide' : ''}${id && tradeLocked(p, id) ? ' locked' : ''}">
        <div class="gz-pk-top"><span class="gz-pk-n">${esc(name)}</span>${buyTag(id)}<span class="gz-pk-st">${stat}</span><b class="gz-pk-have${have ? '' : ' zero'}">${have}<small>${unit}</small></b></div>
        <div class="gz-pk-bot"><span class="gz-pk-info">${info}</span>${btns}</div>
      </div>`;
    const hideRow = (id, have) => !have && !stockOf(id) && tradeLocked(p, id);
    const sect = (key, rows) => {   // rows: [{ html, hide }]
      const vis = rows.filter((r) => !r.hide), hid = rows.filter((r) => r.hide), open = this._pkOpen?.has(key);
      return vis.map((r) => r.html).join('') + (open ? hid.map((r) => r.html).join('') : '')
        + (hid.length ? `<button class="gz-pk-more" data-pk-more="${key}">${open ? '未解放を隠す ▴' : `未解放 ${hid.length}件 ▾`}</button>` : '');
    };
    const guns = ['primary', 'secondary'].map((slot) => {
      const w = p.equip[slot], d = w && def(w);
      if (!d?.caliber) return '';
      const st = wstats(w);
      const rows = Object.entries(ITEMS).filter(([, a]) => a.type === 'ammo' && a.caliber === d.caliber)
        .sort(([ia, a], [ib, b]) => rarityOf(ia) - rarityOf(ib) || a.pen - b.pen).map(([id, a]) => {   // low rank (Lv1 white) at the top
        const have = this.countIn(carried, id), loaded = w.ammoType === id && w.loaded > 0;
        const btn = `<button class="gz-pk-load" data-pk-load="${slot}:${id}" title="この弾を${esc(d.short || d.name)}に装填">${loaded ? (w.loaded < st.mag ? '補充' : isMixed(w) ? '入替' : '装填済') : w.loaded > 0 && w.loaded < st.mag ? '上に足す' : '装填'}</button>`;
        return { hide: !loaded && hideRow(id, have), html: pkRow(a.short || a.name, `<i class="gz-pk-lv" style="--rar:${rarityColor(id)}">Lv${rarityOf(id) + 1}</i> DMG ${a.pellets ? `${hpn(a.dmg)}×${a.pellets}` : hpn(a.dmg)} · <span class="gz-pk-unit">₵ ${fmt(unitBuy(id, p))}/発</span>`, `倉庫 ${stockOf(id)}${have ? ` · <span class="${rigN(id) < have ? 'gz-pk-out' : ''}">リグ ${rigN(id)}</span>` : ''}`, have, '発', subBtn(id, 30, have) + addBtn(id, 30) + btn, loaded, false, id) };
      });
      return `<div class="gz-pk-gun"><span>${esc(d.short || d.name)}</span><em>${esc(CALIBERS[d.caliber] || d.caliber)} · 装填 ${w.loaded || 0}/${st.mag}${w.loaded ? ` ${roundsOf(w).reverse().map((r) => esc(def(r.id).short) + (isMixed(w) ? `×${r.n}` : '')).join(' → ')}` : ''}</em></div>${sect('ammo:' + slot, rows)}`;
    }).join('');
    // meds in three groups: HP回復 (heal) · 怪我の治療 (bleeding / broken parts / pain) · 体強化 (stims & drugs, fx)
    const medKind = (m) => (m.fx ? 'boost' : m.heal > 0 ? 'heal' : 'treat');
    const medWhat = (m) => [m.heal > 0 ? `HP ${fmt(hpPool(m.healPool || m.heal))}` : '', m.stopBleed ? '止血' : '', m.restore ? `骨折を治す${m.uses > 1 ? ` ${m.uses}回` : ''}` : '', m.painkiller ? `鎮痛 ${m.painkiller}秒` : '', m.fx && m.fxText ? esc(m.fxText.split(/[・。]/)[0]) : ''].filter(Boolean).join('・');
    const medRows = (kind) => Object.entries(ITEMS).filter(([, m]) => m.type === 'med' && !m.retired && medKind(m) === kind).map(([id, m]) => {
      const have = this.countIn(carried, id);
      return { hide: hideRow(id, have), html: pkRow(m.name, `<span class="gz-pk-what">${medWhat(m)}</span> · ₵ ${fmt(unitBuy(id, p))}`, `倉庫 ${stockOf(id)}${have ? ` · <span class="${rigN(id) < have ? 'gz-pk-out' : ''}">リグ ${rigN(id)}</span>` : ''}`, have, '個', subBtn(id, 1, have) + addBtn(id, 1), false, true, id) };
    });
    const medSect = (kind) => sect('med:' + kind, medRows(kind));
    const kindJP = { frag: '破片', smoke: '発煙', flash: '閃光', knife: '投げナイフ' };
    const throws = Object.entries(ITEMS).filter(([, t]) => t.type === 'throwable' && !t.noTrade).map(([id, t]) => {
      const have = this.countIn(carried, id), n = t.stack > 1 && t.kind === 'knife' ? 5 : 1;
      return { hide: hideRow(id, have), html: pkRow(t.name, `${kindJP[t.kind] || ''} · ₵ ${fmt(unitBuy(id, p))}`, `倉庫 ${stockOf(id)}`, have, n > 1 ? '本' : '個', subBtn(id, n, have) + addBtn(id, n), false, true, id) };
    });
    return { ammo: guns, throw: sect('throw', throws), heal: medSect('heal'), treat: medSect('treat'), boost: medSect('boost') };
  }

  resupplyHTML() {
    if (this.mode !== 'stash' || !this.profile) return '';
    const S = this.supplyParts();
    return `<div class="gz-resup">
      <div class="gz-resup-h">持ち込み準備<em>LOADOUT PREP</em>${helpTip('押すたびに弾30発・医薬品1個をリグへ（レイド中はリグ内の弾薬・医薬品しか使えない）、投擲物はポケットへ。倉庫の在庫を優先し、足りない分は購入。買った弾は装備中の銃へ自動装填。')}<small>倉庫優先・不足分は購入</small></div>
      <div class="gz-pk-sec">弾薬 AMMO</div>${S.ammo || '<div class="gz-pk-none">銃を装備していない</div>'}
      <div class="gz-pk-sec">投擲物 GRENADES</div>${S.throw || '<div class="gz-pk-none">—</div>'}
      <div class="gz-pk-sec">HP回復 HEALING</div>${S.heal || '<div class="gz-pk-none">—</div>'}
      <div class="gz-pk-sec">怪我の治療 TREATMENT<small>止血・骨折・鎮痛</small></div>${S.treat || '<div class="gz-pk-none">—</div>'}
      <div class="gz-pk-sec">体強化・薬剤 BOOSTS<small>スタミナ・状態解除・軽量化など</small></div>${S.boost || '<div class="gz-pk-none">—</div>'}
    </div>`;
  }

  /** Items carried in the rig / pockets / backpack grids (equipped gear, secure and key pouch are excluded). */
  carriedLoose() {
    const p = this.profile;
    return [p.equip.rig?.grid, p.pockets, p.equip.backpack?.grid].filter(Boolean).flatMap((g) => g.items.map((it) => ({ it, g })));
  }

  stashAllBtnHTML() {
    const n = this.carriedLoose().length;
    return ` <button class="gz-secure-up gz-stashall" data-stash-all ${n ? '' : 'disabled'} title="リグ・ポケット・バックパックの中身をすべて倉庫へ移す（装備・セキュアポーチ・鍵ポーチはそのまま）">持ち物を倉庫へ <kbd>B</kbd></button>`;
  }

  /** Lobby: move everything carried (rig / pockets / backpack contents) into the stash (boxes first when they accept it). */
  stashAllCarried() {
    if (this.mode !== 'stash' || this.loot || this.drag) return 0;
    const p = this.profile;
    const list = this.carriedLoose();
    if (!list.length) { this.sfx('uiClick'); toast('倉庫へ移す持ち物がない', 'info'); return 0; }
    const boxes = installedBoxes(p).filter((o) => (o.grid && o.id && (ITEMS[o.id]?.accept || 'any') !== 'any'));
    let n = 0, left = 0;
    for (const { it } of list) {
      const from = this.locate(it);
      if (!from?.grid) { left++; continue; }
      let ok = false;
      if (!isBox(it)) for (const o of boxes) {
        if (!boxAccepts(ITEMS[o.id].accept, it)) continue;
        if (this.moveTo(it, from, () => this.atomicAdd(o.grid, it))) { ok = true; break; }
      }
      if (!ok) ok = this.moveTo(it, from, () => this.atomicAdd(p.stash, it));
      if (!ok) for (const o of installedBoxes(p)) { if (this.moveTo(it, from, () => this.atomicAdd(o.grid, it))) { ok = true; break; } }
      if (ok) n++; else left++;
    }
    if (n) { this.sfx('itemDrop'); try { p.save?.(); } catch (e) { console.error(e); } }
    if (left) toast(`倉庫に空きがない — ${left}点が残った${n ? `（${n}点は移した）` : ''}`, 'warn');
    else toast(`持ち物 ${n}点を倉庫へ移した`, 'good');
    this.changed();
    return n;
  }

  quickMove(it) {
    const from = this.locate(it);
    if (!from) return;
    const p = this.profile;
    // the rig is for ammo / meds / throwables only: everything else goes to the backpack first, then pockets
    const supply = ['ammo', 'med', 'throwable'].includes(def(it).type);
    const carried = (supply ? [p.equip.rig?.grid, p.pockets, p.equip.backpack?.grid, p.secure] : [p.equip.backpack?.grid, p.pockets, p.equip.rig?.grid, p.secure]).filter(Boolean);   // bag full → pockets → rig → secure pouch
    let ok = false;
    const toCarried = () => {
      // empty matching equipment slot first
      const d = def(it);
      const order = d.cls === 'pistol' ? ['secondary', 'primary'] : SLOTS;
      for (const s of order) {
        if (!p.equip[s] && slotAccepts(s, it)) {
          return this.moveTo(it, from, () => { p.equip[s] = it; it.rot = false; return true; });
        }
      }
      if (p.keys && from.grid !== p.keys && def(it).type === 'key' && this.allowedIn(p.keys, it) && this.moveTo(it, from, () => this.atomicAdd(p.keys, it))) return true;   // keys → key pouch (never lost); key-like loot (認証キー) is not auto-stowed there
      if (stowKeyInCase(this, it, from)) return true;   // keys / keycards → a carried key case first
      if (d.stack) {   // ammo / stackables: top up stacks you already carry (rig, pockets, bag) before taking a new cell
        let topped = 0;
        const pool = [...carried, ...p.carryGrids().filter((g) => g !== p.keys && !carried.includes(g))];   // merge into any carried stack (rig / secure too)
        for (const g of pool) {
          if (g === from.grid || !this.allowedIn(g, it)) continue;
          for (const o of g.items) {
            if (o === it || o.id !== it.id || !sameMark(o, it)) continue;
            const n = Math.min(d.stack - o.count, it.count);
            if (n > 0) { o.count += n; it.count -= n; topped += n; }
            if (it.count <= 0) break;
          }
          if (it.count <= 0) break;
        }
        if (it.count <= 0) { this.detach(it, from); return true; }
        if (topped) this.changed();
      }
      for (const g of carried) if (g !== from.grid && this.moveTo(it, from, () => this.atomicAdd(g, it))) return true;
      return false;
    };
    if (this.mode === 'stash') {
      if (isBox(it)) { toast('倉庫拡張ボックスは倉庫専用 — 装備には移せない', 'warn'); return; }
      const fromStash = from.grid === p.stash || isStashBoxGrid(p, from.grid);   // items inside a stash box count as stash
      if (fromStash) ok = toCarried();
      else { this.stashSpill(it, from); ok = this.moveTo(it, from, () => this.atomicAdd(p.stash, it)); }
      if (!ok) toast(fromStash ? '装備に空きがない' : '倉庫に空きがない', 'warn');
    } else {
      const lg = this.loot?.grid;
      const fromLoot = this.isLoot(from.grid);
      if (lg && fromLoot && this.upgradeSwap(it, from)) return;   // F on better gear → swap with what you wear
      if (lg && fromLoot) {
        const min = prefs.secureMin ?? 50000;   // valuables → secure pouch first when it has room (設定「セキュアポーチ優先」)
        if (p.keys && def(it).type === 'key' && this.allowedIn(p.keys, it) && this.moveTo(it, from, () => this.atomicAdd(p.keys, it))) ok = true;   // keys / keycards → 鍵ポーチ first, even when valuable (not key-like loot such as 認証キー)
        else if (min > 0 && p.secure && itemValue(it) >= min && this.allowedIn(p.secure, it) && this.moveTo(it, from, () => this.atomicAdd(p.secure, it))) { ok = true; toast(`${def(it).short || def(it).name} → セキュアポーチ（₵${fmt(itemValue(it))}）`, 'good'); }
        else ok = toCarried();
        if (!ok) toast('所持品に空きがない', 'warn');
      } else if (lg) {
        // F a rig / backpack into the container → its contents spill out into the container too
        let spilled = 0;
        if (it.grid && ['rig', 'backpack'].includes(def(it).type)) {
          for (const x of [...it.grid.items]) {
            it.grid.remove(x);
            if (this.lootAdd(x, [it.grid])) spilled++;
            else it.grid.items.push(x);   // no room: stays inside
          }
        }
        ok = this.moveTo(it, from, () => this.lootAdd(it));
        if (spilled) toast(`中身 ${spilled} 点をコンテナに出した`, 'good');
        if (ok) this.loot.revealed?.add(it.uid);
        else toast('コンテナに空きがない', 'warn');
      } else {
        toast('移動先がない', 'warn');
      }
    }
    if (ok) { this.sfx('itemDrop'); this.changed(); }
  }

  /** Is `it` better than what is worn in `slot`? (armor / helmet: class then durability; bags / rigs: capacity) */
  gearScore(it) {
    const d = def(it);
    if (d.type === 'armor' || d.type === 'helmet') return (d.armorClass || 0) * 1000 + (it.dur ?? d.maxDur ?? 0);
    if (d.type === 'backpack') return capCells(d);
    if (d.type === 'rig') return capCells(d) * 10 + (d.armorClass || 0) * 3 + (it.dur ?? 0) / 100;
    return -1;
  }

  /** Raid loot: F on armor / helmet / backpack / rig better than the worn one → swap (bag contents move over). */
  upgradeSwap(it, from) {
    const p = this.profile, d = def(it);
    const slot = ['armor', 'helmet', 'backpack', 'rig'].includes(d.type) ? d.type : null;
    const old = slot && p.equip[slot];
    if (!old || !slotAccepts(slot, it)) return false;
    if (this.gearScore(it) <= this.gearScore(old) + (d.type === 'armor' || d.type === 'helmet' ? 1 : 0)) return false;
    if (it.grid?.items.length && old.grid) { /* new bag already holds loot: keep it, old contents still try to fit */ }
    if (!this.swapInto(it, from, slot)) { toast('入れ替える場所がない（コンテナに空きがない）', 'warn'); return true; }
    let moved = 0, left = 0, dumped = 0;
    const lg = this.loot?.grid;
    if (it.grid?.items.length && lg) {   // the bag / rig you take is emptied into the container first (its loot isn't carried along)
      for (const x of [...it.grid.items]) {
        it.grid.remove(x);
        if (this.lootAdd(x, [it.grid, old.grid].filter(Boolean))) dumped++;
        else it.grid.items.push(x);
      }
    }
    if (old.grid && it.grid) {
      for (const x of [...old.grid.items]) {
        old.grid.remove(x);
        if (this.allowedIn(it.grid, x) && this.atomicAdd(it.grid, x)) moved++;
        else { old.grid.items.push(x); left++; }
      }
    }
    this.sfx('itemDrop');
    toast(`${d.short || d.name} に交換した（${def(old).short || def(old).name} はコンテナへ）${moved ? `・中身 ${moved} 点を移した` : ''}${left ? `・入りきらない ${left} 点は古い方に残した` : ''}${dumped ? `・元の中身 ${dumped} 点はコンテナに出した` : ''}`, left ? 'warn' : 'good');
    this.changed();
    return true;
  }

  useMed(it, anyGrid = false) {
    const from = this.locate(it);
    if (!from) return;
    let handled = false;
    try { handled = !!this.opts.onUse?.(it, from.grid || null, anyGrid); } catch (e) { console.error(e); }
    if (handled) this.refresh();
  }

  /** Selling something not in the アイテム図鑑 yet, or displayable but not on display yet (コレクション未登録), asks first. Resolves true to go on. */
  async confirmCollection(items, price) {
    const W = sellWarnIn(this.profile, items);
    if (!W.any) return true;
    const nm = (d) => d.short || d.name;
    const list = (L) => `${L.slice(0, 4).map((x) => nm(x.d)).join('・')}${L.length > 4 ? ` ほか${L.length - 4}種` : ''}`;
    let msg;
    if (items.length === 1 && !items[0].grid?.items?.length) {
      const d = def(items[0]), inDex = W.dex.length > 0, inShelf = W.shelf.length > 0;
      msg = `「${d.name}」は${inDex && inShelf ? 'アイテム図鑑に未登録で、コレクションにも飾っていません' : inDex ? 'まだアイテム図鑑に登録されていません' : 'まだコレクションに飾っていません'}。売却しますか？`;
    } else {
      const parts = [];
      if (W.dex.length) parts.push(`図鑑に未登録の品（${list(W.dex)}）`);
      if (W.shelf.length) parts.push(`まだ飾っていない品（${list(W.shelf)}）`);
      msg = `${parts.join('と')}が含まれています。売却しますか？`;
    }
    const sub = [
      W.dex.length ? 'アイテム図鑑には、レイドで見つけて持ち帰った品が登録されます（買った物・報酬は未登録のまま）。' : '',
      W.shelf.length ? 'コレクションルームの展示棚に飾れる品です。飾るには手元に残しておく必要があります（最初の1個はレイドで持ち帰った物）。' : '',
    ].filter(Boolean).join(' ');
    return uiConfirm(msg, { title: 'コレクション未登録', titleEn: 'NOT IN COLLECTION', ok: `売却 +₵ ${fmt(price)}`, danger: true, sub });
  }

  async sellItem(it, tid = null, asked = false) {
    if (this.mode !== 'stash') return;   // trader tab or the stash on the loadout tab (right-click → 売却)
    if (hasLock(it)) { this.sfx('uiClick'); toast(`${def(it).name} はロック中 — 右クリックでロックを外すと売却できます`, 'warn'); return; }
    if (it.grid?.items.length && ['backpack', 'rig'].includes(def(it).type)) { this.sfx('uiClick'); toast(`${def(it).name} は中身を出してから売却できます`, 'warn'); return; }   // 中身ごと消えるのを防ぐ
    if (isMasterDone(it)) { this.sfx('uiClick'); toast(`${def(it).name} は MASTER CUSTOM の完成品 — 専用パーツを外すと売却できます`, 'warn'); return; }
    if (unsellable(it)) { this.sfx('uiClick'); toast(def(it).type === 'case' ? `${def(it).name} は中身の鍵・カードを出してから売却できます` : def(it).type === 'box' && !def(it).noSell ? `${def(it).name} は中身を出してから売却できます` : `${def(it).name} は売却できません（中身ごと売れてしまうのを防ぐため）`, 'warn'); return; }
    if (!asked && !(await this.confirmCollection([it], sellOffer(noLoad(it), this.profile, tid || this.sellTo).price))) return;
    if (this.mode !== 'stash') return;
    const from = this.locate(it);
    if (!from || unsellable(it)) return;   // 確認の間にロックされた・動いた
    const back = this.sellUnload(it);   // rounds in the magazine go back to the stash, not to the trader
    const so = sellOffer(it, this.profile, tid || this.sellTo), v = so.price;   // chosen trader, else the best bid (src/traders.js)
    this.detach(it, from);
    earn(this.profile, v, 'sell');
    recordTrade(this.profile, so.tid, v, 'sell');
    this.sfx('sell');
    toast(`${def(it).name} を${TRADER[so.tid].short}に売却  +₵ ${fmt(v)}${back ? `（弾 ${back} 発は倉庫へ）` : ''}`, 'good');
    try { this.opts.onSell?.(it, v); } catch (e) { console.error(e); }
    this.changed();
  }

  /** Before selling a weapon: put its loaded rounds back into the stash (stash boxes / carried as fallback). Returns rounds returned. */
  sellUnload(w) {
    const n = w.loaded || 0;
    if (def(w).type !== 'weapon' || !n || !w.ammoType || !ITEMS[w.ammoType]) return 0;
    const p = this.profile, loc = this.locate(w);
    this.emptyInto(w, [p.stash, ...stashGrids(p), ...(loc?.grid ? [loc.grid] : []), ...p.carryGrids()]);
    return n - (w.loaded || 0);   // no room anywhere: the rounds are sold with the gun
  }

  ammoSources() {
    const p = this.profile;
    return this.mode === 'stash' ? [...stashGrids(p), ...p.carryGrids()] : p.carryGrids();   // stash boxes count as stash
  }

  /** Grids weapons may be loaded from: in a raid only the rig (rig-only rule, rig-supply.js). */
  reloadSources() {
    if (this.mode !== 'raid') return this.ammoSources();
    const r = this.profile.equip.rig?.grid;
    return r ? [r, this.profile.pockets] : [this.profile.pockets];   // rig + pockets
  }

  /** Raid: is this ammo / med outside the rig (so it can't be used until moved there)? */
  outsideRig(it, grid) {
    const t = def(it).type;
    return this.mode === 'raid' && (t === 'ammo' || t === 'med') && !!grid && grid !== this.profile.equip.rig?.grid && grid !== this.profile.pockets;
  }

  availableAmmo(caliber) {
    const m = new Map();
    for (const g of this.reloadSources()) for (const a of g.items) {
      const d = def(a);
      if (d.type === 'ammo' && d.caliber === caliber) m.set(a.id, (m.get(a.id) || 0) + a.count);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }

  unloadWeapon(w, quiet = false) {
    const n = w.loaded || 0;
    if (!n || !w.ammoType) { w.loaded = 0; delete w.under; return true; }
    const loc = this.locate(w);
    const p = this.profile;
    const order = [];
    if (loc?.grid && !this.isLoot(loc.grid)) order.push(loc.grid);
    order.push(...p.carryGrids());
    if (this.mode === 'stash') order.push(p.stash);
    else if (loc?.grid) order.push(loc.grid);
    if (this.emptyInto(w, order)) {
      if (!quiet) { this.sfx('itemDrop'); this.changed(); }
      return true;
    }
    toast('弾を置く空きがない', 'warn');
    return false;
  }

  /** Take the magazine apart, top kind first, into the grids. False = some did not fit and stay in the gun. */
  emptyInto(w, grids) {
    for (const r of roundsOf(w).reverse()) { if (!this.stowRounds(r.id, r.n, grids, w)) return false; takeTop(w, r.n); }
    return true;
  }

  /** Put `n` loose rounds into the given grids (in order), split into stacks. All or nothing: false = no room, nothing changed. */
  stowRounds(id, n, grids, from = null) {
    const gs = [...new Set(grids)].filter(Boolean);
    const snap = gs.map((g) => [g, g.items.map((o) => [o, o.count, o.x, o.y, o.rot])]);
    for (const pc of newStacks(id, n)) {
      const g = gs.find((q) => this.atomicAdd(q, pc));
      if (!g) {
        for (const [q, items] of snap) { q.items.length = 0; for (const [o, count, x, y, rot] of items) { Object.assign(o, { count, x, y, rot }); q.items.push(o); } }
        return false;
      }
      if (this.isLoot(g) && g.has(pc)) this.loot.revealed?.add(pc.uid);
      if (from) this.opts.ownPiece?.(from, pc);
    }
    return true;
  }

  loadWeapon(w, ammoId) {
    const d = wstats(w);
    if (mustEmpty(w, ammoId, d.mag) && !this.unloadWeapon(w, true)) return;
    const need = d.mag - (w.loaded || 0);
    if (need <= 0) { toast('装填済み', 'info'); return; }
    let taken = 0;
    for (const g of this.reloadSources()) {
      for (const a of [...g.items]) {
        if (a.id !== ammoId || taken >= need) continue;
        const k = Math.min(a.count, need - taken);
        a.count -= k; taken += k;
        if (a.count <= 0) g.remove(a);
      }
    }
    if (taken > 0) addRounds(w, ammoId, taken);
    this.sfx('itemDrop');
    this.changed();
  }

  /**
   * After ammo `ammoId` was bought: load it into the equipped weapons of that caliber
   * (tops up the same round, goes on top of other rounds, changes a full magazine of another type, fills empty guns).
   * Quiet — the caller re-renders. Returns [{name, loaded, mag}] for a toast.
   */
  autoReloadFor(ammoId) {
    const ad = ITEMS[ammoId];
    if (!ad || ad.type !== 'ammo') return [];
    const p = this.profile, done = [];
    for (const slot of ['primary', 'secondary']) {
      const w = p.equip[slot];
      if (!w || def(w).type !== 'weapon') continue;
      const d = wstats(w);
      if (d.caliber !== ad.caliber || !d.mag) continue;
      if (mustEmpty(w, ammoId, d.mag) && !this.unloadWeapon(w, true)) continue;
      const need = d.mag - (w.loaded || 0);
      if (need <= 0) continue;
      let taken = 0;
      for (const g of this.reloadSources()) for (const a of [...g.items]) {
        if (a.id !== ammoId || taken >= need) continue;
        const k = Math.min(a.count, need - taken);
        a.count -= k; taken += k;
        if (a.count <= 0) g.remove(a);
      }
      if (taken > 0) { addRounds(w, ammoId, taken); done.push({ name: def(w).short || def(w).name, loaded: w.loaded, mag: d.mag }); }
    }
    if (done.length) {
      this.sfx('reload_end');
      toast(`自動装填：${done.map((x) => `${x.name} ${x.loaded}/${x.mag}`).join('・')}（${ad.short || ad.name}）`, 'good');
    }
    return done;
  }

  /** Best ammo for a freshly equipped empty weapon: the most plentiful matching round on hand. */
  autoLoadWeapon(w) {
    const d = wstats(w);
    if (!d.caliber || (w.loaded || 0) > 0) return false;
    const ammo = this.availableAmmo(d.caliber);
    if (!ammo.length) return false;
    const pick = ammo.find(([id]) => id === w.ammoType) || ammo[0];
    let taken = 0;
    for (const g of this.reloadSources()) for (const a of [...g.items]) {
      if (a.id !== pick[0] || taken >= d.mag) continue;
      const k = Math.min(a.count, d.mag - taken);
      a.count -= k; taken += k;
      if (a.count <= 0) g.remove(a);
    }
    if (taken > 0) addRounds(w, pick[0], taken);
    return taken > 0;
  }

  loadFromStack(w, ammo, from, anyBag = false) {
    const d = wstats(w);
    if (!anyBag && this.outsideRig(ammo, from.grid)) { toast('レイド中はリグ内の弾しか装填できない — 先にリグへ移す', 'warn'); return false; }
    if (mustEmpty(w, ammo.id, d.mag) && !this.unloadWeapon(w, true)) return false;
    const n = Math.min(ammo.count, d.mag - (w.loaded || 0));
    if (n <= 0) return false;
    ammo.count -= n;
    addRounds(w, ammo.id, n);
    if (ammo.count <= 0) this.detach(ammo, from);
    return true;
  }

  /** Put an item somewhere sensible near `prefer` (grid), then carried grids, then stash. */
  stowItem(it, prefer) {
    const p = this.profile;
    const order = [];
    if (prefer) order.push(prefer);
    order.push(...p.carryGrids());
    if (this.mode === 'stash') order.push(p.stash);
    for (const x of lootGrids(this.loot)) order.push(x.grid);
    for (const g of [...new Set(order)]) {
      if (this.atomicAdd(g, it)) { if (this.isLoot(g)) this.loot.revealed?.add(it.uid); return true; }
    }
    return false;
  }

  /** Attach mod (coming from `from`) to weapon w; a replaced mod goes where the new one came from. */
  mountMod(w, mod, from) {
    if (from.grid && !from.grid.has(mod)) return false;   // 古いメニューからの装着で部品が増えないように
    if (!modFits(w, mod)) { toast('この武器には装着できない', 'warn'); return false; }
    const sx = mod.x, sy = mod.y, srot = mod.rot;
    this.detach(mod, from);
    const old = attachMod(w, mod);
    if (old) {
      let ok = false;
      if (from.grid) ok = from.grid.place(old, sx, sy, false) || from.grid.place(old, sx, sy, true) || this.stowItem(old, from.grid);
      else ok = this.stowItem(old, null);
      if (!ok) {
        w.mods[def(mod).slot] = old;
        Object.assign(mod, { x: sx, y: sy, rot: srot });
        this.reattach(mod, from);
        toast('外したパーツを置く空きがない', 'warn');
        return false;
      }
    }
    const cap = wstats(w).mag;
    if ((w.loaded || 0) > cap) {   // a smaller magazine went in: the rounds that no longer fit go back to the bags
      const loc = this.locate(w), p = this.profile;
      for (const r of takeTop(w, w.loaded - cap)) if (!this.stowRounds(r.id, r.n, [loc?.grid, ...p.carryGrids(), this.mode === 'stash' ? p.stash : null, ...lootGrids(this.loot).map((x) => x.grid)])) for (const pc of newStacks(r.id, r.n)) this.overflow(pc);
    }
    return true;
  }

  /** すべて外す: every part goes to where a single one would; stops when there is no room left. */
  stripMods(w) {
    const L = MOD_SLOTS.filter((s) => w.mods?.[s]); let n = 0; for (const s of L) { if (!this.unmountMod(w, s)) break; n++; }
    if (n) toast(n < L.length ? `アタッチメントを ${n} 個外した（残り ${L.length - n} 個）` : `アタッチメントをすべて外した（${n} 個）`, 'good');
    return n;
  }

  /** true when the part came off and found a place. */
  unmountMod(w, slot) {
    const loc = this.locate(w);
    const m = detachMod(w, slot);
    if (!m) return false;
    if (!this.stowItem(m, loc?.grid && !this.isLoot(loc.grid) ? loc.grid : null)) {
      w.mods[slot] = m;
      if (m.excess) { for (const r of m.excess) addRounds(w, r.id, r.n); delete m.excess; }
      toast('外したパーツを置く空きがない', 'warn');
      return false;
    }
    if (m.excess) {
      const pieces = m.excess.flatMap((r) => newStacks(r.id, r.n));
      delete m.excess;
      for (const pc of pieces) if (!this.stowItem(pc, loc?.grid)) this.overflow(pc);
    }
    this.sfx('mag_out');
    this.changed();
    return true;
  }

  splitStack(it) {
    const from = this.locate(it);
    if (!from?.grid || it.count < 2) return;
    const half = Math.floor(it.count / 2);
    const part = Object.assign(newItem(it.id, { count: half }), marksOf(it));
    const spot = from.grid.findSpot(part);
    if (!spot) { toast('分割する空きがない', 'warn'); return; }
    from.grid.place(part, spot.x, spot.y, spot.rot);
    it.count -= half;
    this.opts.ownPiece?.(it, part);
    if (this.isLoot(from.grid)) this.loot.revealed?.add(part.uid);
    this.sfx('itemDrop');
    this.changed();
  }

  equipItem(it, slot) {
    const from = this.locate(it);
    if (!from || this.profile.equip[slot]) return;
    if (this.moveTo(it, from, () => { this.profile.equip[slot] = it; it.rot = false; return true; })) {
      this.sfx(slot === 'backpack' || slot === 'rig' ? 'zip' : 'itemDrop');
      this.changed();
    }
  }

  /** Lobby "throw away" (drag to empty space / G): sells to the best bidder instead of destroying it. Asks first when it is worth ₵100k+. */
  async discard(it) {
    if (this.selHas(it) && this.selItems().length > 1) {
      const items = this.selItems();
      const total = items.reduce((t, x) => t + (unsellable(x) || x.fav || isMasterDone(x) ? 0 : sellOffer(noLoad(x), this.profile, this.sellTo).price), 0);
      if (sellWarnIn(this.profile, items).any) { if (!(await this.confirmCollection(items, total))) return; }   // コレクション未登録 asks instead of the price check
      else if (total >= 100000 && !(await uiConfirm(`選択中の ${items.length} 点を売却しますか？`, { title: 'まとめて売却', titleEn: 'SELL SELECTED', ok: `売却 +₵ ${fmt(total)}` }))) return;
      if (this._open) this.sellMany(items, true);
      return;
    }
    if (unsellable(it) || isMasterDone(it) || (it.grid?.items.length && ['backpack', 'rig'].includes(def(it).type))) { this.sellItem(it); return; }   // shows why it can't be sold
    const so = sellOffer(noLoad(it), this.profile, this.sellTo);
    if (sellWarnIn(this.profile, [it]).any) { if (!(await this.confirmCollection([it], so.price))) return; }
    else if ((it.fav || so.price >= 100000) && !(await uiConfirm(`「${def(it).name}」を${TRADER[so.tid].short}に売却しますか？${it.fav ? '（お気に入り）' : ''}`, { title: '売却', titleEn: 'SELL', ok: `売却 +₵ ${fmt(so.price)}` }))) return;
    if (this._open && this.locate(it)) this.sellItem(it, null, true);
  }


  // ---------------------------------------------------------- context menu
  onContext(e) {
    e.preventDefault();
    if (this.drag) return;
    const tab = e.target.closest('[data-sbtab]');
    if (tab && tab.dataset.sbtab) { const b = stashBoxes(this.profile).find((o) => o.uid === tab.dataset.sbtab); if (b) { this.showMenu(b, e.clientX, e.clientY); return; } }
    const el = e.target.closest('.gz-item');
    if (!el) { this.hideMenu(); return; }
    const info = this.uidMap.get(el.dataset.uid);
    if (!info || info.hidden) return;
    if (this.selHas(info.item)) { this.showSelMenu(e.clientX, e.clientY); return; }
    this.showMenu(info.item, e.clientX, e.clientY);
  }

  // ---------------------------------------------------------- multi-select
  selItems() { return [...(this.sel || [])].map((u) => this.uidMap.get(u)).filter((i) => i && !i.hidden && !i.slot).map((i) => i.item); }
  selHas(it) { return !!this.sel?.has(it.uid) && this.sel.size > 1; }
  clearSel() { if (!this.sel?.size) return; this.sel.clear(); this.render(); }
  toggleSel(it) {
    if (!this.sel) this.sel = new Set();
    if (this.uidMap.get(it.uid)?.slot) { toast('装備中の物は選択できない（倉庫・バッグ内の物を選ぶ）', 'warn'); return; }
    if (this.sel.has(it.uid)) this.sel.delete(it.uid); else this.sel.add(it.uid);
    this.sfx('uiClick'); this.render();
    if (this.sel.size > 1) this.selHint();
  }
  selHint() { toast(`${this.sel.size} 点を選択中 — F / Shift+クリックでまとめて移動・右クリックでメニュー・Esc で解除`, 'good'); }
  boxStart(e) {
    this.hideTip(); this.hideMenu?.();
    const el = document.createElement('div'); el.className = 'gz-marquee';
    this.layer?.appendChild(el);
    this.box = { x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY, el, base: new Set(this.sel || []) };
    this.boxDraw();
  }
  boxMove(e) { const b = this.box; b.x1 = e.clientX; b.y1 = e.clientY; this.boxDraw(); }
  boxDraw() {
    const b = this.box, l = Math.min(b.x0, b.x1), t = Math.min(b.y0, b.y1), w = Math.abs(b.x1 - b.x0), h = Math.abs(b.y1 - b.y0);
    Object.assign(b.el.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px' });
    const sel = new Set(b.base);
    if (w > 3 || h > 3) this.root.querySelectorAll('.gz-grid .gz-item[data-uid]').forEach((el) => {
      const r = el.getBoundingClientRect(), info = this.uidMap.get(el.dataset.uid);
      if (!info || info.hidden || info.slot) return;
      if (r.right > l && r.left < l + w && r.bottom > t && r.top < t + h) sel.add(el.dataset.uid);
    });
    this.root.querySelectorAll('.gz-item[data-uid]').forEach((el) => el.classList.toggle('gz-sel', sel.has(el.dataset.uid)));
    b.sel = sel;
  }
  boxEnd() {
    const b = this.box; this.box = null;
    b.el.remove();
    this.sel = b.sel || b.base;
    this.render();
    if (this.sel.size > 1) this.selHint();
  }
  /** F / Shift+click on a selected item: quick-move every selected item. */
  quickMoveSel() {
    const items = this.selItems();
    this.sel.clear();
    for (const it of items) if (this.locate(it)) this.quickMove(it);
    this.render();
  }
  /** Raid: drop items on the ground at your feet (they form a pile you can pick back up). */
  /** Drag released outside every panel / window: raid → drop on the ground, lobby → sell (asks first when ₵100k+). */
  dropOnEmpty(it, x, y) {
    const el = document.elementFromPoint(x, y);
    if (el && el.closest('.gs, .gz-panel, .gz-cwin, .gz-menu, .gz-modal-wrap, [data-grid], [data-slot], [data-sell], button, header, nav')) return false;
    const from = this.locate(it);
    if (!from) return false;
    if (this.mode === 'raid') { this.dropItems(this.selHas(it) ? this.selItems() : [it]); return true; }
    if (this.mode === 'stash') { this.discard(it); return true; }
    return false;
  }

  dropItems(items) {
    let n = 0;
    for (const it of items) {
      const from = this.locate(it);
      if (!from || hasLock(it)) continue;
      this.detach(it, from);
      let ok = false;
      try { ok = !!this.opts.onDrop?.(it); } catch (e) { console.error(e); }
      if (ok) n++; else this.reattach(it, from);
    }
    const kept = items.filter(hasLock).length;
    this.sel?.clear();
    if (kept) toast(`ロック中の ${kept} 点は捨てない`, 'warn');
    if (n) { this.sfx('itemDrop'); toast(`${n} 点を地面に捨てた（F で拾える）`, 'good'); }
    this.changed();
  }

  /** Sell several items at once (stash only; unsellable ones are skipped). */
  async sellMany(items, asked = false) {
    if (this.mode !== 'stash') return;
    if (!asked) {
      const ok = items.filter((x) => !unsellable(x) && !x.fav && !isMasterDone(x) && !(x.grid && x.grid.items.length));
      if (!(await this.confirmCollection(ok, ok.reduce((t, x) => t + sellOffer(noLoad(x), this.profile, this.sellTo).price, 0)))) return;
      if (this.mode !== 'stash') return;
    }
    let total = 0, n = 0, skip = 0;
    for (const it of items) {
      const from = this.locate(it);
      if (!from || from.slot || unsellable(it) || (items.length > 1 && it.fav) || isMasterDone(it) || (it.grid && it.grid.items.length)) { skip++; continue; }
      this.sellUnload(it);
      const so = sellOffer(it, this.profile, this.sellTo);
      this.detach(it, from);
      earn(this.profile, so.price, 'sell'); total += so.price; n++;
      recordTrade(this.profile, so.tid, so.price, 'sell');
      try { this.opts.onSell?.(it, so.price); } catch (e) { console.error(e); }
    }
    this.sel?.clear();
    if (n) { this.sfx('sell'); toast(`${n} 点をまとめて売却  +₵ ${fmt(total)}${skip ? `（売れない ${skip} 点は残した）` : ''}`, 'good'); }
    else toast('売れる物がない（中身入り・売却不可の物は除外）', 'warn');
    this.changed();
  }
  showSelMenu(x, y) {
    const items = this.selItems();
    this.hideMenu(); this.hideTip();
    const sellable = this.mode === 'stash' ? items.filter((it) => { const l = this.locate(it); return l && !l.slot && !unsellable(it) && !it.fav && !isMasterDone(it) && !(it.grid && it.grid.items.length); }) : [];
    const total = sellable.reduce((s, it) => s + sellOffer(noLoad(it), this.profile, this.sellTo).price, 0);
    const entries = [
      { jp: `まとめて移動（${items.length}点）`, en: 'MOVE ALL · F', fn: () => this.quickMoveSel() },
      ...(this.mode === 'stash' ? [{ jp: `まとめて売却（${sellable.length}点）`, en: 'SELL ALL', fn: async () => { if (sellWarnIn(this.profile, sellable).any ? await this.confirmCollection(sellable, total) : await uiConfirm(`選択中の ${sellable.length} 点を売却しますか？`, { title: 'まとめて売却', titleEn: 'SELL SELECTED', ok: `売却 +₵ ${fmt(total)}` })) this.sellMany(sellable, true); }, disabled: !sellable.length, value: `₵ ${fmt(total)}` }] : []),
      { jp: 'お気に入り 切替', en: 'FAVORITE', fn: () => toggleMark(this, items, 'fav') },
      { jp: '売却ロック 切替', en: 'LOCK', fn: () => toggleMark(this, items, 'locked') },
      ...(items.length === 2 ? [{ jp: '2点を比較', en: 'COMPARE', fn: () => openCompare(this, items) }] : []),
      ...(this.mode === 'raid' && this.opts.onDrop ? [{ jp: `まとめて地面に捨てる（${items.length}点）`, en: 'DROP ALL', fn: () => this.dropItems(items), danger: true }] : []),
      { jp: '選択解除', en: 'CLEAR · Esc', fn: () => this.clearSel() },
    ];
    for (const en of entries) { en.value ??= ''; en.danger ??= false; en.disabled ??= false; }
    const m = document.createElement('div');
    m.className = 'gz-menu';
    m.innerHTML = `<div class="gz-menu-head">${items.length} 点を選択中</div>` + entries.map((en, i) =>
      `<button class="gz-menu-item" data-mi="${i}" ${en.disabled ? 'disabled' : ''}><span>${esc(en.jp)}<em>${en.en}</em></span><b>${esc(en.value)}</b></button>`).join('');
    this.layer.appendChild(m);
    this.menu = m;
    this.menuEntries = entries;
    const r = m.getBoundingClientRect();
    { const Z = uiZoom(); m.style.transform = `translate(${Math.min(x, window.innerWidth - r.width - 6) / Z}px, ${Math.min(y, window.innerHeight - r.height - 6) / Z}px)`; }
    this.sfx('uiClick');
  }

  /** Use a repair kit on an armor / helmet / armored rig. Empty kits are used up. */
  applyKit(kit, it, from = this.locate(kit)) {
    const q = kitRepair(kit, it);
    if (!q) { toast('修理の必要はない', 'info'); return false; }
    if ((kit.uses ?? 0) <= 0 && from) this.detach(kit, from);
    this.sfx('zip');
    toast(`${def(it).short || def(it).name} を修理 → ${Math.round(it.dur)}/${capOf(it)}${q.loss ? `（最大 -${q.loss}）` : ''} ・ キット残り ${Math.round(kit.uses || 0)}`, 'good');
    this.changed();
    return true;
  }
  /** Gear a kit can fix right now: equipped first, then carried; most worn first. */
  kitTargets(kit) {
    const p = this.profile, out = [], seen = new Set();
    const push = (it) => { if (!it || seen.has(it.uid)) return; seen.add(it.uid); const q = kitQuote(kit, it); if (q) out.push({ it, q, eq: out.length }); };
    for (const s of ['armor', 'helmet', 'rig']) push(p.equip[s]);
    const n = out.length;
    const walk = (g) => { if (!g) return; for (const it of g.items) { push(it); if (it.grid) walk(it.grid); } };
    for (const g of p.carryGrids()) walk(g);
    const worn = (o) => capOf(o.it) - o.it.dur;
    return [...out.slice(0, n).sort((a, b) => worn(b) - worn(a)), ...out.slice(n).sort((a, b) => worn(b) - worn(a))];
  }
  /** Double-click / USE on a kit: repair the best target (equipped, most worn). */
  useKit(kit) {
    const t = this.kitTargets(kit)[0];
    if (!t) { this.sfx('uiClick'); toast(def(kit).kit === 'helmet' ? '修理できるヘルメットがない' : '修理できるアーマー・リグがない', 'info'); return false; }
    return this.applyKit(kit, t.it);
  }
  /** A usable repair kit for `it` among what you can reach (carried; lobby: stash too). Smallest remainder first. */
  findKit(it) {
    const p = this.profile;
    const gs = [...p.carryGrids(), ...(this.mode === 'stash' ? stashGrids(p) : [])];
    const kits = gs.flatMap((g) => g.items.filter((k) => def(k).type === 'repairkit' && kitFits(k, it) && (k.uses ?? def(k).uses) > 0));
    return kits.sort((a, b) => (a.uses ?? 0) - (b.uses ?? 0))[0] || null;
  }

  repair(it) {
    const r = repairItem(this.profile, it);
    if (r.error) { toast(r.error, 'bad'); return; }
    this.sfx('uiClick');
    toast(`${def(it).short || def(it).name} を修理した（耐久 ${r.to}/${r.to}・₵${fmt(r.cost)}）`, 'good');
    this.changed();
  }

  showMenu(it, x, y) {
    this.hideMenu();
    this.hideTip();
    const d = def(it);
    const loc = this.locate(it);
    const entries = [];
    const add = (jp, en, fn, { disabled = false, danger = false, value = '' } = {}) => entries.push({ jp, en, fn, disabled, danger, value });
    if (['armor', 'helmet', 'rig', 'backpack'].includes(d.type)) add('3Dで見る', '3D VIEW', () => import('./gear-view.js').then((m) => m.openGearView(it.id, tooltipHTML(it))).catch(() => toast('3D表示を読み込めなかった', 'warn')));
    if (d.type === 'med' && this.mode === 'raid') add('使用', 'USE', () => this.useMed(it, true), this.outsideRig(it, loc?.grid) ? { value: 'リグ外' } : {});   // right-click: usable from any bag (hotkeys stay rig-only)
    if (d.type === 'weapon') {
      add(this.opts.isRange?.() ? '改造（射撃場：全パーツ自由）' : '改造', 'MODDING', () => openQuickMod(this, it, this.opts.isRange?.() && this.mode === 'raid' ? { sandbox: true, onClose: () => this.close(), onChange: () => this.opts.onRangeGear?.() } : {}), { value: `⚙ ${modCount(it)}` });   // quick window (quick-mod.js); 詳細 → full gunsmith
      add('改造（詳細）', 'GUNSMITH', () => this.openGunsmith(it));
      const ammo = this.availableAmmo(d.caliber);
      if (!ammo.length) add('装填', 'LOAD', null, { disabled: true, value: this.mode === 'raid' ? 'リグに弾なし' : '弾薬なし' });
      for (const [id, n] of ammo) add(`装填 — ${def(id).short || def(id).name}`, 'LOAD', () => this.loadWeapon(it, id), { value: fmt(n) });
      if (it.loaded > 0) add('弾抜き', 'UNLOAD', () => this.unloadWeapon(it), { value: `${it.loaded}` });
      const parts = MOD_SLOTS.filter((s) => it.mods?.[s]).length;
      if (parts > 1) add('アタッチメントをすべて外す', 'STRIP', () => this.stripMods(it), { value: `${parts}個` });
      for (const s of MOD_SLOTS) {
        const m = it.mods?.[s];
        if (m) add(`取り外し — ${def(m).short || def(m).name}`, 'DETACH', () => this.unmountMod(it, s), { value: MOD_SLOT_LABEL[s] });
      }
      const seen = new Set();
      for (const g of this.ammoSources()) for (const m of g.items) {
        if (def(m).type !== 'mod' || seen.has(m.id) || !modFits(it, m) || this.uidMap.get(m.uid)?.hidden) continue;
        seen.add(m.id);
        add(`装着 — ${def(m).short || def(m).name}`, 'ATTACH', () => this.mountMod(it, m, { grid: g }) && (this.sfx('mag_in'), this.changed()), { value: MOD_SLOT_LABEL[def(m).slot] });
      }
    }
    if (d.type === 'weapon' && this.mode === 'stash' && this.profile.econ && !it.loan) add(it.engrave ? '刻印を彫り直す' : '刻印する', 'ENGRAVE', () => askEngrave(d.name, it.engrave || '').then((text) => {
      if (text && engrave(this.profile, it, text)) { this.sfx('buy'); toast(`「${it.engrave}」と刻印した`, 'good'); this.changed(); }
    }), { value: `₵ ${fmt(ENGRAVE_FEE)}`, disabled: this.profile.money < ENGRAVE_FEE });
    if (loc?.grid && ['weapon', 'armor', 'helmet', 'rig', 'backpack'].includes(d.type)) {
      const eq = this.profile.equip;
      const slot = d.type === 'weapon' ? (d.cls === 'pistol' ? (!eq.secondary ? 'secondary' : 'primary') : (!eq.primary ? 'primary' : 'secondary')) : d.type;
      if (!this.profile.equip[slot] && slotAccepts(slot, it) && (!it.grid || loc.grid !== it.grid)) add('装備', 'EQUIP', () => this.equipItem(it, slot));
    }
    if (isBox(it) && this.mode === 'stash') {   // install slots 設置スロット (stash-tabs.js)
      if (stashBoxes(this.profile).includes(it)) { add('開く', 'OPEN', () => openBoxTab(this, it, toast), { value: `${it.grid.items.length}点` }); add('取り外して倉庫へ', 'UNINSTALL', () => removeBoxFromSlot(this, it, toast)); }
      else if (loc?.grid) add('設置する', 'INSTALL', () => openBoxTab(this, it, toast), { value: `${it.grid.items.length}点` });
    } else if (loc?.grid && it.grid && !this.lobbyBag(it) && !this.uidMap.get(it.uid)?.hidden) add('開く', 'OPEN', () => openBoxTab(this, it, toast) || openContainer(this, it), { value: `${it.grid.items.length}点` });   // case-view.js
    if (this.mode === 'stash' && loc?.grid) { const bl = boxMenuLabel(this, it); if (bl) add(bl[0], bl[1], () => boxQuickMove(this, it, toast), { value: bl[2] }); }   // stash boxes (Ctrl+click)
    if (d.stack && it.count > 1 && loc?.grid) add('分割', 'SPLIT', () => this.splitStack(it), { value: `${Math.floor(it.count / 2)}` });
    if (this.mode === 'stash' && (loc?.grid === this.profile.stash || isStashBoxGrid(this.profile, loc?.grid)) && !unsellable(it)) for (const [i, o] of sellOffers(noLoad(it), this.profile).entries()) add(i ? `　${TRADER[o.tid].short}に売却` : `売却 → ${TRADER[o.tid].short}`, i ? '' : 'SELL BEST', () => this.sellItem(it, o.tid), { value: `₵ ${fmt(o.price)}` });   // every trader's bid, best first
    if (this.mode === 'stash') {   // armor repair (src/repair.js): costs money, lowers the max durability a little
      const bl = benchLv(this.profile), q = repairQuote(it, bl || 1);   // 修理台 (base.js) required
      if (q && bl) add(`修理台で修理 → ${q.to}/${q.to}${q.loss ? `（最大 -${q.loss}）` : ''}`, 'REPAIR', () => this.repair(it), { value: `₵ ${fmt(q.cost)}`, disabled: this.profile.money < q.cost });
      else if (q) add('修理（拠点に修理台が必要）', 'REPAIR', null, { disabled: true });
    }
    if (this.mode === 'raid' && d.type === 'repairkit') {   // right-click a kit: pick what to fix
      const ts = this.kitTargets(it);
      if (!ts.length) add(d.kit === 'helmet' ? '修理できるヘルメットがない' : '修理できるアーマー・リグがない', 'REPAIR', null, { disabled: true });
      for (const t of ts.slice(0, 6)) add(`修理: ${def(t.it).short || def(t.it).name}${t.eq < 3 && Object.values(this.profile.equip).includes(t.it) ? '（装備中）' : ''} → ${Math.round(t.q.to)}/${t.q.cap - t.q.loss}`, 'REPAIR', () => this.applyKit(it, t.it), { value: `${Math.round(t.it.dur)}/${capOf(t.it)}` });
    }
    if (this.mode === 'raid') {   // field repair kit: raid only
      const kit = loc && !this.isLoot(loc.grid) ? this.findKit(it) : null, kq = kit && kitQuote(kit, it);
      if (kq) add(`修理キットで修理 → ${Math.round(kq.to)}/${kq.cap - kq.loss}`, 'REPAIR KIT', () => this.applyKit(kit, it), { value: `残り ${Math.round(kit.uses)}` });
    }
    if (this.mode === 'stash' && loc?.grid && isDisplayable(it.id)) {   // コレクションルームに飾る（この1個）
      const why = shelfItemCheck(this.profile, it), st = shelfState(this.profile, it.id);
      add(`コレクションに飾る（Lv ${st.lv} → ${Math.min(3, st.lv + 1)}）`, 'DISPLAY', () => this.displayItem(it), why ? { disabled: true, value: why } : { value: st.toNext > 1 ? `あと${st.toNext}個` : '' });
    }
    if (this.mode === 'raid' && this.opts.onDrop && loc) add('地面に捨てる', 'DROP', () => this.dropItems([it]), { danger: true, disabled: hasLock(it), value: hasLock(it) ? 'ロック中' : '' });
    if (loc && it.uid !== meleeItem(this.profile).uid) {   // お気に入り・ロック・比較
      add(it.fav ? 'お気に入りを外す' : 'お気に入りにする', 'FAVORITE', () => toggleMark(this, [it], 'fav'), { value: it.fav ? '★' : '☆' });
      add(it.locked ? 'ロックを外す' : '売却ロック', 'LOCK', () => toggleMark(this, [it], 'locked'), { value: it.locked ? '🔒' : '' });
      const a = this.cmpItem && this.cmpItem !== it && this.locate(this.cmpItem) ? this.cmpItem : null;
      if (a) add(`「${def(a).short || def(a).name}」と比較`, 'COMPARE', () => openCompare(this, [a, it]));
      add('比較の相手に選ぶ', 'PICK FOR COMPARE', () => { this.cmpItem = it; toast(`比較: もう1つの品を右クリック →「${def(it).short || def(it).name}」と比較`, 'info'); });
    }
    if (!entries.length) add('操作なし', 'NO ACTIONS', null, { disabled: true });

    const m = document.createElement('div');
    m.className = 'gz-menu';
    m.innerHTML = `<div class="gz-menu-head">${esc(d.short || d.name)}</div>` + entries.map((en, i) =>
      `<button class="gz-menu-item${en.danger ? ' gz-danger' : ''}" data-mi="${i}" ${en.disabled ? 'disabled' : ''}>
        <span>${esc(en.jp)}<em>${en.en}</em></span><b>${esc(en.value)}</b></button>`).join('');
    this.layer.appendChild(m);
    this.menu = m;
    this.menuEntries = entries;
    const r = m.getBoundingClientRect();
    const left = Math.min(x, window.innerWidth - r.width - 6), top = Math.min(y, window.innerHeight - r.height - 6);
    { const Z = uiZoom(); m.style.transform = `translate(${left / Z}px, ${top / Z}px)`; }
    this.sfx('uiClick');
  }

  async displayItem(it) {
    const P = this.profile, id = it.id, st = shelfState(P, id);
    if (shelfItemCheck(P, it)) return;
    const ok = await uiConfirm(`${shelfCandidates(P, id).find((c) => c.it === it)?.carry ? '持ち物' : '倉庫'}から 1個を使います。元に戻せません。`, { title: '展示する', titleEn: 'PUT ON DISPLAY', ok: '飾る（1個使う）', sub: `${st.d?.name || id}　${st.lv ? `Lv${st.lv}` : '未展示'} → ${st.toNext <= 1 ? `Lv${st.lv + 1}` : `あと ${st.toNext - 1}個で Lv${st.lv + 1}`}` });
    if (!ok) return;
    const r = shelfDepositItem(P, it);
    if (!r.ok) { toast(r.reason || '飾れなかった', 'warn'); return; }
    this.sfx(r.lvUp ? 'achievement' : 'buy');
    toast(r.lvUp ? `展示 Lv${r.lv} に上がった` : `展示に追加（Lv${r.lv + 1} まであと ${shelfState(P, id).toNext}個）`, 'good');
    this.changed();
    try { this.opts.onDisplayed?.(id); } catch (e) { console.error(e); }
  }

  onMenuClick(e) {
    const b = e.target.closest('[data-mi]');
    if (!b || !this.menuEntries) return;
    const en = this.menuEntries[+b.dataset.mi];
    this.hideMenu();
    if (en && en.fn && !en.disabled) en.fn();
  }

  hideMenu() {
    this.menu?.remove();
    this.menu = null;
    this.menuEntries = null;
  }
}
