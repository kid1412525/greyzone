// ============================================================
// GREYZONE — 戦闘中の表示 (新)。右上の縦列(残り時間→脱出地点→追跡依頼)、拾った金額、各部の透明度と大きさ。
// 部品そのものは src/hud.js のまま。旧画面では .hn-right が display: contents になり、元の位置に戻る。
// ============================================================
import './hud-new.css';
import { prefs } from '../settings.js';
import { uiNew, onTheme, moneyShort, icon } from './theme.js';
import { tracked, nextObj } from './home.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** 透明度と大きさを変えられる部分。 */
export const HUD_PARTS = [['map', 'ミニマップ'], ['compass', 'コンパス'], ['right', '時間・脱出・依頼'], ['health', '体力・防具・状態'], ['weapon', '弾・投擲物']];
export function applyHud() { const s = document.documentElement.style; for (const [k] of HUD_PARTS) { s.setProperty('--ho-' + k, prefs.hudOp?.[k] ?? 1); s.setProperty('--hz-' + k, prefs.hudSz?.[k] ?? 1); } }
applyHud(); onTheme(applyHud);

/** hud.js の要素を右上の列へ集める。 */
export function initHudNew(hud) {
  const R = document.createElement('div'); R.className = 'hn-right'; hud.el.timerBox.before(R); R.append(hud.el.timerBox, hud.el.extracts);
  R.insertAdjacentHTML('beforeend', '<div class="hn-tasks"></div><div class="hn-total"></div>'); hud.root.insertAdjacentHTML('beforeend', '<div class="hn-loot"></div>');
  hud.hn = { R, tasks: R.querySelector('.hn-tasks'), total: R.querySelector('.hn-total'), loot: hud.root.querySelector('.hn-loot'), t: 0, last: null, show: 0 };
}
export const lockText = (label) => `<em class="hn-lk">${icon('lock')}${esc(label)}</em>`;

export function tickHudNew(hud, dt) {
  const N = hud.hn, g = hud.game; if (!N || !uiNew()) return;
  N.R.classList.toggle('ex-on', hud.extractShowT > 0);
  if (N.show > 0) { N.show -= dt; if (N.show <= 0) N.loot.classList.remove('on'); }
  N.t -= dt; if (N.t > 0) return; N.t = 0.5;
  const raid = g.state === 'raid' && !g.rangeMode && g.startUids, mode = prefs.lootHud || 'flash';
  if (!raid) { N.last = null; N.total.textContent = ''; N.tasks.innerHTML = N._h = ''; return; }
  const v = g.foundWorth();
  if (N.last != null && v > N.last + 0.5 && mode === 'flash') { if (g.inv?.isOpen) return tasks(N, g); N.loot.innerHTML = `<b>+${moneyShort(v - N.last)}</b><span>回収 ${moneyShort(v)}</span>`; N.loot.classList.remove('on'); void N.loot.offsetWidth; N.loot.classList.add('on'); N.show = 2.4; }
  N.last = v; const tx = mode === 'always' ? `回収 ${moneyShort(v)}` : ''; if (N.total.textContent !== tx) N.total.textContent = tx;
  tasks(N, g);
}
function tasks(N, g) {
  const L = g.scavRun || g.ticketRun ? [] : tracked(g.profile).slice(0, 2), h = L.map((t) => { const o = nextObj(g.profile, t); return `<div class="${o ? '' : 'ok'}"><b>${esc(t.title)}</b><span>${o ? `${esc(o.label)}<i>${o.v.toLocaleString('ja-JP')}/${o.n.toLocaleString('ja-JP')}</i>` : `${icon('check')}達成`}</span></div>`; }).join('');
  if (N._h !== h) { N._h = h; N.tasks.innerHTML = h; }
}
