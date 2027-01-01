// MASTER CUSTOM の完成演出（数秒・クリックか Esc で閉じる）。拠点にいる時だけ呼ぶ。
import { checkMaster, MASTER_REWARDS, ALL_TITLE } from '../master-record.js';
import { MASTER } from '../master-custom.js';
import { ITEMS } from '../items.js';
import { itemIcon } from './icons.js';
import { crownSVG } from './master-ui.js';

const queue = [];
let open = null;

function show(sfx) {
  if (open || !queue.length) return;
  const e = queue.shift(), d = ITEMS[e.id], r = MASTER_REWARDS[e.id];
  const el = document.createElement('div');
  el.className = 'gz-mc-show';
  el.innerHTML = `<div class="gz-mc-card"><div class="gz-mc-crownbig">${crownSVG}</div>
    <small>${MASTER[e.id].set} 一式 完成</small><h2>MASTER CUSTOM</h2>
    <div class="gz-mc-gun">${itemIcon(e.item)}</div><h3>${d.name}</h3>
    <div class="gz-mc-big">反動制御 −90%</div>
    ${e.first ? `<div class="gz-mc-rewards"><b>初回完成の報酬</b><span>称号「${r.title[0]}」</span><span>専用キルエフェクト</span><span>専用塗装「${MASTER[e.id].set}・極」</span><span>専用の確認モーション</span><span>拠点の専用台座</span></div>` : ''}
    ${e.all ? `<div class="gz-mc-all">全6丁完成 — 特別称号「${ALL_TITLE[0]}」</div>` : ''}
    <p>クリックで閉じる</p></div>`;
  const close = () => { if (open !== el) return; clearTimeout(timer); window.removeEventListener('keydown', onKey, true); el.remove(); open = null; show(sfx); };
  const onKey = (ev) => { if (ev.key === 'Escape' || ev.key === 'Enter') { ev.preventDefault(); ev.stopImmediatePropagation(); close(); } };
  el.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); close(); });
  window.addEventListener('keydown', onKey, true);
  const timer = setTimeout(close, 7000);
  open = el;
  document.body.appendChild(el);
  try { sfx('master_done'); } catch (err) { console.warn(err); }
}

/** 今回の完成を記録して演出を出す。記録した件数を返す */
export function celebrateMaster(profile, sfx = () => {}) {
  const got = checkMaster(profile);
  queue.push(...got);
  show(sfx);
  return got.length;
}
