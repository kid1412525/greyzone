// ============================================================
// GREYZONE — 出撃の読み込み画面: 行き先と装備の表示、読み込み失敗時の再試行、出撃前の操作の確認。
// main.js の prepareRaid が必要な時だけ読み込む。お金・装備は一切触らない（時計が動き出す前）。
// ============================================================
import './load-screen.css';
import { mapMeta } from '../maps/index.js';
import { def } from '../items.js';
import { touchMode } from '../touch-mode.js';
import { bindKey } from '../settings.js';
import { mapPreviewHTML } from './map-select.js';
import { failed } from '../ready.js';
import { weaponModelsMissing, retryWeaponModels } from '../weapon-models.js';
import { propsMissing, retryProps } from '../prop-models.js';
import { charsFailed, retryChars } from '../chars/assets.js';
import { retrySurfaces } from '../surfaces.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const root = () => document.getElementById('loading');
const clear = () => root()?.querySelectorAll('.l-card, .l-ask').forEach((e) => e.remove());

/** 行き先の地図と、持って行く装備。gear: false = 支給・貸し出し装備の出撃。 */
export function showInfo(game, mapId, { gear = true } = {}) {
  clear();
  const m = mapMeta(mapId), l = root(); if (!l) return;
  const names = gear ? Object.values(game.profile.equip).filter(Boolean).map((it) => def(it).short || def(it).name) : [];
  const e = document.createElement('div'); e.className = 'l-card';
  e.innerHTML = `<div class="l-map">${mapPreviewHTML(mapId)}</div><div class="l-what"><b>${esc(m.name)}</b><span>制限時間 ${Math.round(m.time / 60)}分 ・ 推奨 Lv.${m.level}</span><p>${gear ? esc(names.join(' ／ ') || '装備なし') : '支給装備'}</p></div>`;
  l.prepend(e);
}

/** 読み込みで足りない物があれば、原因の案内（文）。なければ null。timely: 時間内にそろったか。 */
export function problem(timely) {
  const what = [weaponModelsMissing() && '銃の見た目', propsMissing() && '建物や小物の見た目', charsFailed() && '人物の見た目'].filter(Boolean);
  if (!what.length && !failed.size && timely) return null;
  const cause = navigator.onLine === false ? 'インターネットにつながっていない。接続を確認してから「もう一度読み込む」。'
    : !timely && !failed.size && !what.length ? '時間内に読み込みが終わらなかった。回線が遅いか、混み合っている。'
      : 'ファイルを受け取れなかった。回線が切れたか、配信側が一時的に応じていない。';
  return { what: what.join('・') || (failed.size ? `素材 ${failed.size}件` : '素材の一部'), cause };
}

export function retry() {
  retryProps();
  return Promise.all([retryWeaponModels(), retryChars(), retrySurfaces()]);
}

/** 読み込み画面の上に問いを出す。押したボタンの値を返す。キー操作は下の画面へ渡さない。 */
function ask(html, onPick) {
  const l = root();
  const e = document.createElement('div'); e.className = 'l-ask'; e.innerHTML = html; l.appendChild(e);
  l.classList.add('l-asking');
  const swallow = (ev) => { if (ev.code !== 'Tab') ev.stopImmediatePropagation(); };
  window.addEventListener('keydown', swallow, true);
  e.querySelector('button')?.focus();
  return new Promise((resolve) => {
    e.addEventListener('click', async (ev) => {
      const b = ev.target.closest('button[data-v]'); if (!b) return;
      const v = await onPick(b.dataset.v, e);
      if (v === undefined) return;
      window.removeEventListener('keydown', swallow, true); e.remove(); l.classList.remove('l-asking'); resolve(v);
    });
  });
}

/** true = もう一度読み込む / false = このまま出撃。 */
export function askRetry({ what, cause }) {
  return ask(`<h3>読み込めなかった物がある</h3><p><b>${esc(what)}</b></p><p>${cause}</p><p class="l-dim">このまま出撃すると、足りない部分は簡易な見た目になる。読み込みをやり直しても、装備と所持金は変わらない。</p>
    <div class="l-btns"><button class="l-main" data-v="retry">もう一度読み込む</button><button data-v="go">このまま出撃</button></div>`, (v) => v === 'retry');
}

/** マウスを固定する。取れたら true。 */
function tryLock(game) {
  return new Promise((resolve) => {
    const done = () => { clearTimeout(t); document.removeEventListener('pointerlockchange', done); document.removeEventListener('pointerlockerror', soon); resolve(document.pointerLockElement === game.input.canvas); };
    // 失敗の知らせの後も少し待つ（input.js は、生の入力が使えない時に普通の固定でもう一度頼む）
    const soon = () => { clearTimeout(t); t = setTimeout(done, 400); };
    let t = setTimeout(done, 2000);
    document.addEventListener('pointerlockchange', done); document.addEventListener('pointerlockerror', soon);
    game.input.requestLock();
  });
}

/** 出撃前の操作の確認。クリック（本人の操作）でマウスを固定してから始める。固定できなくても出撃はできる。 */
export async function controlCheck(game) {
  // タッチ操作と、自動の確認ツール（?test / webdriver）では出さない
  if (!root() || touchMode || game.forceControls || navigator.webdriver || new URLSearchParams(location.search).has('test')) return;
  const key = (a, name) => `<li><kbd>${esc(bindKey(a))}</kbd><span>${name}</span></li>`;
  game.lockCheck = true;      // メニュー中のマウス固定を、ここだけは解除しない (main.js onLockChange)
  await ask(`<h3>操作の確認</h3><ul class="l-keys"><li><kbd>${esc(['moveF', 'moveL', 'moveB', 'moveR'].map(bindKey).join(' '))}</kbd><span>移動</span></li><li><kbd>左クリック</kbd><span>射撃</span></li><li><kbd>右クリック</kbd><span>照準</span></li>${key('reload', '装填')}${key('interact', '調べる')}${key('inventory', '持ち物')}<li><kbd>Esc</kbd><span>中断</span></li></ul>
    <p class="l-note" role="status">ボタンを押すとマウスが固定され、出撃する。</p><div class="l-btns"><button class="l-main" data-v="lock">クリックして出撃</button><button data-v="go" hidden>固定せずに出撃</button></div>`, async (v, e) => {
    if (v === 'go') return true;
    if (await tryLock(game)) return true;
    e.querySelector('.l-note').textContent = 'マウスを固定できなかった。Esc を押した直後はブラウザが約1秒断る。少し待って、もう一度押す。';
    e.querySelector('[data-v="go"]').hidden = false;
    return undefined;
  });
}
