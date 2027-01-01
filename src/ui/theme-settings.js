// ============================================================
// GREYZONE — 設定の先頭に入る「画面」の欄: 新旧の切り替え・倍率・演出量・人物の動き・戦闘中の表示・Tab の項目。
// ============================================================
import './theme-settings.css';
import { prefs, setPref } from '../settings.js';
import { UI_SCALES, FX_LEVELS, setTheme, uiNew, applyTheme } from './theme.js';
import { HUD_PARTS, applyHud } from './hud-new.js';
import { TAB_ITEMS } from './tab-stats.js';

const pct = (v) => `${Math.round(v * 100)}%`;
const row = (name, note, body) => `<div class="ths-row"><div><b>${name}</b>${note ? `<small>${note}</small>` : ''}</div>${body}</div>`;
const seg = (k, opts, cur) => `<div class="u-seg">${opts.map(([v, jp]) => `<button data-ths="${k}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}" aria-pressed="${String(cur) === String(v)}">${jp}</button>`).join('')}</div>`;
const op = (k) => (k === 'map' ? prefs.mmOpacity ?? 1 : prefs.hudOp?.[k] ?? 1), sz = (k) => prefs.hudSz?.[k] ?? 1;
const range = (t, k, v, a, b) => `<label>${t === 'op' ? '濃さ' : '大きさ'}<input type="range" min="${a}" max="${b}" step="0.05" value="${v}" data-ths-r="${t}" data-k="${k}"><output>${pct(v)}</output></label>`;
function html(raid) {
  const n = uiNew();
  return `<section class="ths"><h3>画面と文字</h3>
    ${raid ? '' : row('画面の種類', '従来の画面へはいつでも戻せる。持ち物や進行は変わらない', seg('uiNew', [[true, '新しい画面'], [false, '従来の画面']], n))}
    ${n ? `${row('画面の倍率', '文字とボタンの大きさ。戦闘中と持ち物画面は重ならない大きさまで', seg('uiScale', UI_SCALES.map((v) => [v, pct(v)]), prefs.uiScale || 1))}
    ${row('演出の量', '画面が切り替わる時の動き。オフは動きなし', seg('fxLevel', FX_LEVELS, prefs.fxLevel))}
    ${row('ホームの人物の動き', 'オフにすると呼吸・視線・しぐさを止めて軽くする', seg('homeFx', [[true, 'オン'], [false, 'オフ']], prefs.homeFx !== false))}
    <h3>戦闘中の表示</h3>
    ${row('拾った品の金額', '', seg('lootHud', [['flash', '拾った時だけ'], ['always', '常に表示'], ['off', '表示しない']], prefs.lootHud || 'flash'))}
    ${HUD_PARTS.map(([k, jp]) => row(jp, '', `<div class="ths-r2">${range('op', k, op(k), 0.3, 1)}${range('sz', k, sz(k), 0.8, 1.3)}</div>`)).join('')}
    <div class="ths-row"><div></div><button class="u-btn sm" data-ths="hudReset">濃さと大きさを元に戻す</button></div>
    <h3>持ち物画面（Tab）の金額</h3>
    ${row('表示する項目', '', `<div class="ths-ck">${TAB_ITEMS.map(([k, jp]) => `<label><input type="checkbox" data-ths-t="${k}" ${prefs.tabHide?.[k] ? '' : 'checked'}>${jp}</label>`).join('')}</div>`)}` : ''}</section>`;
}
/** host の先頭へ入れる。onSwitch(on): 新旧を変えた時(拠点の設定だけ)。 */
export function mountThemeSettings(host, { raid = false, onSwitch, sfx } = {}) {
  const el = document.createElement('div'); host.prepend(el); const draw = () => { el.innerHTML = html(raid); }; draw();
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-ths]'); if (!b) return; const k = b.dataset.ths; let v = b.dataset.v; sfx?.('uiClick');
    if (k === 'hudReset') { setPref('hudOp', {}); setPref('hudSz', {}); setPref('mmOpacity', 0.85); applyHud(); draw(); return; }
    v = v === 'true' ? true : v === 'false' ? false : k === 'uiScale' ? +v : v; if (k === 'uiNew') { if (v !== uiNew()) onSwitch ? onSwitch(v) : setTheme(k, v); return; }
    setTheme(k, v); draw(); if (k === 'uiScale') window.dispatchEvent(new Event('resize')); });
  el.addEventListener('input', (e) => { const r = e.target; if (r.dataset.thsR) { const k = r.dataset.k, v = +r.value; r.nextElementSibling.textContent = pct(v); if (r.dataset.thsR === 'op' && k === 'map') setPref('mmOpacity', v); else { const p = r.dataset.thsR === 'op' ? 'hudOp' : 'hudSz'; setPref(p, { ...prefs[p], [k]: v }); } applyHud(); } });
  el.addEventListener('change', (e) => { const k = e.target.dataset.thsT; if (k) setPref('tabHide', { ...prefs.tabHide, [k]: !e.target.checked }); });
  return { draw, apply: applyTheme };
}
