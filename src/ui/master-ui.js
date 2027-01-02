// MASTER CUSTOM の表示: 赤金の専用枠と王冠、武器詳細・カスタム画面の枠、倉庫の絞り込み用の判定。見た目は ui.css の「MASTER CUSTOM」。
import { MASTER, isMasterLive } from '../master-custom.js';
import { masterState, MOD_SLOT_LABEL } from '../mods.js';
import { ITEMS } from '../items.js';
import { weaponId } from '../weapon-stats.js';

export const crownSVG = '<svg class="gz-mc-crownsvg" viewBox="0 0 24 18" aria-hidden="true"><path d="M2 5l5 4 5-8 5 8 5-4-2 11H4z" fill="currentColor"/><path d="M4 17.5h16" stroke="currentColor" stroke-width="1.6"/></svg>';
export const isMasterDone = (it) => isMasterLive() && ITEMS[it?.id]?.type === 'weapon' && masterState(it).done;

/** 品のマスに重ねる枠（完成品だけ） */
export const masterFrameHTML = (it) => (isMasterDone(it) ? `<i class="gz-mc-frame" title="MASTER CUSTOM"></i><i class="gz-mc-crown">${crownSVG}</i><i class="gz-mc-tag">MASTER CUSTOM</i>` : '');
export const masterNameHTML = (it) => (isMasterDone(it) ? `<em class="gz-mc-title">${crownSVG}MASTER CUSTOM</em>` : '');

/** 専用パーツの揃い具合。公開前・対象外の銃は '' */
export function masterPanelHTML(w, { compact = false } = {}) {   // compact: 品の説明の吹き出し（装着中は下の一覧にあるので出さない）
  if (!isMasterLive() || !MASTER[weaponId(w)]) return '';
  const s = masterState(w), name = (x) => `<li><small>${MOD_SLOT_LABEL[x.slot]}</small>${ITEMS[x.id]?.short || ITEMS[x.id]?.name || '未登録の部品'}</li>`;
  const list = (title, rows, cls) => (rows.length ? `<div class="gz-mc-list ${cls}"><b>${title}</b><ul>${rows.map(name).join('')}</ul></div>` : '');
  return `<div class="gz-mc-panel${s.done ? ' done' : ''}">
    <div class="gz-mc-h">${crownSVG}<b>${s.done ? '専用カスタム完成' : 'MASTER CUSTOM'}</b><em>専用パーツ ${s.n}/${s.max}</em></div>
    ${s.done ? '<div class="gz-mc-big">反動制御 −90%</div>' : ''}
    ${compact && s.done ? '' : `<div class="gz-mc-note">${s.done ? '縦・横・初弾・連射の反動が未カスタム時の10%。サイトとタクティカルは自由。部品を1つ外すと解除される。' : 'サイトとタクティカル以外の全部位に専用パーツを付けると反動が90%減る。'}</div>`}
    ${compact ? '' : list('装着中', s.on, 'on')}${list('不足', s.missing, 'miss')}</div>`;
}
