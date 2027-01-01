import { fullscreenHTML, bindFullscreen } from '../tab-guard.js';
// ============================================================
// GREYZONE — extra settings panels for the hideout 設定 tab:
// aim (ADS sensitivity, invert Y, FOV), audio (SFX / music) and key bindings.
// mountSettingsUI(container, game, sfx) is called after hideout renders its
// own settings HTML; everything here is self-contained (own listeners).
// ============================================================
import { saveTransferHTML, bindSaveTransfer } from './save-transfer.js';
import { prefs, setPref, applyAudioPrefs, toggleMute, audioLite, bindRows, resetLook, LOOK_KEYS, BIND_GROUPS, keyName, setBind, clearBind, resetBinds, conflictsOf, actionInfo, bindKey } from '../settings.js';
import { esc, toast, uiConfirm } from './inventory-ui.js';
import { gfxConfig } from '../postfx.js';
import { mountThemeSettings } from './theme-settings.js';
import { switchUI } from './shell.js';
import { redeemCoupon } from '../coupons.js';
import { touchMode, touchForced } from '../touch-mode.js';
import { AUDIO_CC_BY } from '../audio-credits.js';

const pct = (v, a, b) => `${((v - a) / (b - a)) * 100}%`;
const SLIDERS = {
  ...Object.fromEntries(['adsSens', 'hipSens', 'fireSens', 'sensX', 'sensY', 'zoomSens2', 'zoomSens4', 'zoomSens8'].map((k) => [k, { min: 0.2, max: 1.5, step: 0.05, fmt: (v) => `×${(+v).toFixed(2)}` }])),
  ...Object.fromEntries(['fxShake', 'fxKick', 'fxSway'].map((k) => [k, { min: 0, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` }])),
  touchSens: { min: 0.3, max: 2.5, step: 0.05, fmt: (v) => `×${(+v).toFixed(2)}` },   // タッチ視点感度 (src/touch-mode.js)
  fov: { min: 55, max: 100, step: 1, fmt: (v) => `${Math.round(v)}°` },
  sfxVol: { min: 0, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
  musicVol: { min: 0, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
  ambVol: { min: 0, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
  gunVol: { min: 0, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
  stepVol: { min: 0, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
  voiceVol: { min: 0, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
  uiVol: { min: 0, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
  soundHudOpacity: { min: 0.2, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },   // sound-hud.js
  mmOpacity: { min: 0.3, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },   // minimap.js
};
const slider = (key, jp, en) => {
  const S = SLIDERS[key], v = prefs[key];
  return `<div class="gz-set-row"><label><b>${jp}</b><em>${en}</em></label>
    <input class="gz-range" type="range" min="${S.min}" max="${S.max}" step="${S.step}" value="${v}" data-pref="${key}" style="--p:${pct(v, S.min, S.max)}">
    <output data-pref-out="${key}">${S.fmt(v)}</output></div>`;
};

// volume slider + mute button (a muted row keeps its value, greyed out)
export const muteBtn = (key) => { const m = !!prefs.mutes?.[key]; return `<button class="gz-mute${m ? ' gz-muted' : ''}" data-mute="${key}" title="${m ? 'ミュート解除' : 'この音を消す'}">${m ? '消音中' : 'ミュート'}<em>${m ? 'MUTED' : 'MUTE'}</em></button>`; };
const volSlider = (key, jp, en, sub = false) => {
  const S = SLIDERS[key], v = prefs[key];
  return `<div class="gz-set-row gz-vol-row${sub ? ' gz-vol-sub' : ''}${prefs.mutes?.[key] ? ' gz-row-muted' : ''}"><label><b>${jp}</b><em>${en}</em></label>
    <input class="gz-range" type="range" min="${S.min}" max="${S.max}" step="${S.step}" value="${v}" data-pref="${key}" style="--p:${pct(v, S.min, S.max)}">
    <output data-pref-out="${key}">${S.fmt(v)}</output>${muteBtn(key)}</div>`;
};

// ON / OFF segmented toggle for a boolean pref (handled by the generic [data-pref-seg] click handler)
const onOff = (key, jp, en) => `<div class="gz-set-row"><label><b>${jp}</b><em>${en}</em></label>
      <div class="gz-seg" data-pref-seg="${key}">${[[false, 'オフ', 'OFF'], [true, 'オン', 'ON']].map(([v, j, e]) =>
        `<button class="${prefs[key] === v ? 'gz-active' : ''}" data-pref-val="${v}">${j}<em>${e}</em></button>`).join('')}</div>
      <output>${prefs[key] ? 'ON' : 'OFF'}</output></div>`;

// minimap option rows (string / boolean choices; own click handler [data-mm-val])
const mmSeg = (key, jp, en, opts) => `<div class="gz-set-row"><label><b>${jp}</b><em>${en}</em></label>
      <div class="gz-seg" data-mm-seg="${key}">${opts.map(([v, j, e]) => `<button class="${prefs[key] === v ? 'gz-active' : ''}" data-mm-val="${v}">${j}<em>${e}</em></button>`).join('')}</div></div>`;

// graphics detail overrides (postfx.js): 'auto' follows the quality preset chosen above
const GFX_ROWS = [
  ['gfxAO', '環境遮蔽（AO）', 'AMBIENT OCCLUSION', [['auto', '自動', 'AUTO'], ['off', 'オフ', 'OFF'], ['on', 'オン', 'ON']]],
  ['gfxShadow', '影の品質', 'SHADOW QUALITY', [['auto', '自動', 'AUTO'], ['off', 'オフ', 'OFF'], ['low', '低', 'LOW'], ['medium', '中', 'MED'], ['high', '高', 'HIGH']]],
  ['gfxDOF', '被写界深度（ADS・観察・改造画面）', 'DEPTH OF FIELD', [['auto', '自動', 'AUTO'], ['off', 'オフ', 'OFF'], ['on', 'オン', 'ON']]],
  ['gfxGrain', 'フィルムグレイン', 'FILM GRAIN', [['auto', '自動', 'AUTO'], ['off', 'オフ', 'OFF'], ['on', 'オン', 'ON']]],
  ['gfxBlood', '血の表現（「少なめ」は壁や床に残さない）', 'BLOOD', [['off', 'なし', 'OFF'], ['low', '少なめ', 'LOW'], ['on', '通常', 'ON']]],
];
function gfxNow(key, game) {
  const c = gfxConfig(game?.settings?.quality || 'medium');
  if (key === 'gfxAO') return c.ao === 2 ? 'HIGH' : c.ao ? 'STANDARD' : 'OFF';
  if (key === 'gfxShadow') return String(c.shadow).toUpperCase();
  if (key === 'gfxBlood') return String(prefs.gfxBlood || 'on').toUpperCase();
  return (key === 'gfxDOF' ? c.dof : c.grain) ? 'ON' : 'OFF';
}
const gfxRows = (game) => GFX_ROWS.map(([key, jp, en, opts]) => `<div class="gz-set-row"><label><b>${jp}</b><em>${en}</em></label>
      <div class="gz-seg" data-gfx-seg="${key}">${opts.map(([v, j, e]) => `<button class="${prefs[key] === v ? 'gz-active' : ''}" data-gfx-val="${v}">${j}<em>${e}</em></button>`).join('')}</div>
      <output data-gfx-out="${key}">${gfxNow(key, game)}</output></div>`).join('');

function panelHTML(game) {
  return `<div class="gz-xs" data-xs>
    <div class="gz-xs-sec">タッチ操作<em>TOUCH CONTROLS</em><span>スマホ・タブレット用の画面ボタン操作（変更するとページを再読み込みする）${touchForced ? ' ※URLの ?touch= で指定中' : ''}</span></div>
    <div class="gz-set-row"><label><b>タッチ操作</b><em>TOUCH MODE</em><small style="display:block;color:var(--gz-dim);font-size:11px">自動 = 指で操作する端末だけオン（現在: ${touchMode ? 'オン' : 'オフ'}）</small></label>
      <div class="gz-seg" data-touch-seg>${[['auto', '自動', 'AUTO'], ['on', 'オン', 'ON'], ['off', 'オフ', 'OFF']].map(([v, jp, en]) =>
        `<button class="${(prefs.touchMode || 'auto') === v ? 'gz-active' : ''}" data-touch-val="${v}">${jp}<em>${en}</em></button>`).join('')}</div></div>
    ${slider('touchSens', 'タッチ視点感度', 'TOUCH LOOK SENSITIVITY')}
    <div class="gz-set-row"><label><b>ボタン配置</b><em>BUTTON LAYOUT</em><small style="display:block;color:var(--gz-dim);font-size:11px">ボタンの位置・大きさ・表示とボタンの濃さを変える${touchMode ? '' : '（タッチ操作オンの時だけ）'}</small></label>
      <div class="gz-seg"><button data-touch-edit${touchMode ? '' : ' disabled'}>配置を編集<em>EDIT LAYOUT</em></button></div><output></output></div>
    <div class="gz-xs-sec">グラフィック詳細<em>GRAPHICS</em><span>「自動」は上の画質プリセットに従う</span></div>
    ${gfxRows(game)}
    <div class="gz-xs-sec">照準・視点<em>AIM & VIEW</em></div>
    <div class="gz-set-row"><label><b>照準・視点を初期値に戻す</b><em>RESET AIM & VIEW</em><small style="display:block;color:var(--gz-dim);font-size:11px">通常感度、この下の感度、射撃の見た目、視野角を戻す</small></label><div><button class="gz-btn" data-look-reset>初期値に戻す<em>RESET</em></button></div><output></output></div>
    ${slider('hipSens', '腰だめの感度倍率', 'HIP SENSITIVITY')}
    ${slider('adsSens', 'ADS時の感度倍率', 'ADS SENSITIVITY')}
    ${slider('zoomSens2', '└ 2〜4倍の照準器', '2x - 4x')}
    ${slider('zoomSens4', '└ 4〜8倍の照準器', '4x - 8x')}
    ${slider('zoomSens8', '└ 8倍以上の照準器', '8x +')}
    ${slider('fireSens', '射撃中の感度倍率', 'FIRING SENSITIVITY')}
    ${slider('sensX', '横の感度', 'HORIZONTAL')}
    ${slider('sensY', '縦の感度', 'VERTICAL')}
    <div class="gz-set-row"><label><b>上下反転</b><em>INVERT Y AXIS</em></label>
      <div class="gz-seg" data-pref-seg="invertY">${[[false, 'オフ', 'OFF'], [true, 'オン', 'ON']].map(([v, jp, en]) =>
        `<button class="${prefs.invertY === v ? 'gz-active' : ''}" data-pref-val="${v}">${jp}<em>${en}</em></button>`).join('')}</div>
      <output>${prefs.invertY ? 'ON' : 'OFF'}</output></div>
    ${onOff('wheelInvert', `ホイールの向きを反転（MacBook 向け・[${bindKey('wheelInvert')}] でも切替）`, 'INVERT SCROLL WHEEL')}
    ${slider('fov', '視野角', 'FIELD OF VIEW')}
    ${onOff('autoFullscreen', '出撃時に全画面にする（Ctrl+数字でタブが切り替わらない）', 'AUTO FULLSCREEN ON DEPLOY')}
    ${onOff('leanToggle', 'リーンを切替式にする', 'TOGGLE LEAN (Q/E)')}
    ${onOff('rareFx', '金・赤とダイヤの取得演出（音と光。記録は残る）', 'RARE FIND EFFECTS')}
    <div class="gz-xs-sec">射撃の見た目<em>FIRING VISUALS</em><span>弾の飛び方・反動の強さは変わらない</span></div>
    ${slider('fxShake', '画面揺れ（100%が以前の強さ）', 'SCREEN SHAKE')}
    ${slider('fxKick', '銃の反動の動き', 'VISUAL RECOIL')}
    ${slider('fxSway', '武器の揺れ（歩き・視点移動・呼吸）', 'WEAPON SWAY')}
    <div class="gz-set-row"><label><b>射撃演出</b><em>FIRING EFFECTS</em><small style="display:block;color:var(--gz-dim);font-size:11px">「軽量」は銃口の煙を出さず、発砲の光を弱める</small></label>
      <div class="gz-seg" data-shotfx>${[['std', '標準', 'STANDARD'], ['lite', '軽量', 'LITE']].map(([v, jp, en]) => `<button class="${prefs.fxShot === v ? 'gz-active' : ''}" data-shotfx-val="${v}">${jp}<em>${en}</em></button>`).join('')}</div><output></output></div>
    <div class="gz-xs-sec">ミニマップ<em>MINIMAP</em><span>画面左上の周辺地図（敵は表示されない）</span></div>
    ${onOff('mmOn', 'ミニマップを表示', 'SHOW MINIMAP')}
    ${mmSeg('mmSize', 'サイズ', 'SIZE', [['s', '小', 'S'], ['m', '中', 'M'], ['l', '大', 'L']])}
    ${mmSeg('mmRotate', '向き', 'ORIENTATION', [[true, '自分の向きが上', 'ROTATE'], [false, '北が上', 'NORTH UP']])}
    ${mmSeg('mmMarks', '金庫と鍵部屋の印', 'SAFES & LOCKED DOORS', [[true, '出す', 'SHOW'], [false, '出さない', 'HIDE']])}
    ${slider('mmOpacity', 'ミニマップの濃さ', 'MINIMAP OPACITY')}
    <div class="gz-xs-sec">インベントリ<em>INVENTORY</em></div>
    ${onOff('autoKeys', '出撃時に持っている鍵・カードキーを1つずつ鍵ポーチへ入れる', 'AUTO KEYCARDS ON DEPLOY')}
    <div class="gz-set-row"><label><b>セキュアポーチ優先</b><em>SECURE POUCH FIRST</em><small style="display:block;color:var(--gz-dim);font-size:11px">レイド中、F／Shift+クリックで拾った物がこの値段以上ならセキュアポーチに空きがあれば先に入れる</small></label>
      <div class="gz-seg" data-secmin>${[[0, 'オフ', 'OFF'], [20000, '2万', '20K'], [50000, '5万', '50K'], [100000, '10万', '100K'], [200000, '20万', '200K']].map(([v, jp, en]) =>
        `<button class="${(prefs.secureMin ?? 50000) === v ? 'gz-active' : ''}" data-secv="${v}">${jp}<em>${en}</em></button>`).join('')}</div>
      <output data-secmin-out>${(prefs.secureMin ?? 50000) ? '₵' + (prefs.secureMin ?? 50000).toLocaleString() + '〜' : 'OFF'}</output></div>
    <div class="gz-xs-sec">サウンド<em>AUDIO</em></div>
    ${volSlider('musicVol', 'BGM', 'MUSIC VOLUME')}
    ${volSlider('sfxVol', '効果音（まとめて）', 'SFX VOLUME')}
    ${volSlider('gunVol', '└ 銃声', 'GUNFIRE', true)}
    ${volSlider('stepVol', '└ 足音', 'FOOTSTEPS', true)}
    ${volSlider('voiceVol', '└ 声（敵の叫び・息切れ）', 'VOICES', true)}
    ${volSlider('ambVol', '環境音（風・鳥など）', 'AMBIENCE')}
    ${volSlider('uiVol', 'UI音（クリック・売買）', 'UI SOUNDS')}
    <div class="gz-set-row"><label><b>音質</b><em>AUDIO QUALITY</em><small style="display:block;color:var(--gz-dim);font-size:11px">音が一気に鳴ると重い・途切れる場合は「軽量」（同時発音数・立体音響・残響を抑える）</small></label>
      <div class="gz-seg" data-audioq>${[['auto', '自動', 'AUTO'], ['high', '標準', 'HIGH'], ['lite', '軽量', 'LITE']].map(([v, jp, en]) =>
        `<button class="${prefs.audioQ === v ? 'gz-active' : ''}" data-aq="${v}">${jp}<em>${en}</em></button>`).join('')}</div>
      <output data-aq-out>${audioLite() ? 'LITE' : 'HIGH'}</output></div>
    ${onOff('soundHud', '音の方向表示（足音・銃声）', 'SOUND DIRECTION HUD')}
    ${slider('soundHudOpacity', '音の方向表示の濃さ', 'SOUND HUD OPACITY')}
    <details class="gz-acr"><summary><b>音の素材の作者</b><em>SOUND CREDITS (CC BY)</em></summary>
      <p>次の録音を切り出し・加工して使っています。銃声や曲などの CC0 素材を含む全ての出典は <a href="${import.meta.env.BASE_URL}audio/CREDITS.txt" target="_blank" rel="noopener">CREDITS.txt</a></p>
      <ul>${AUDIO_CC_BY.map(([who, title, url, lic]) => `<li><a href="${url}" target="_blank" rel="noopener">${esc(title)}</a> — ${esc(who)}（${lic}）</li>`).join('')}</ul></details>
    <div class="gz-xs-sec">キー設定<em>KEY BINDINGS</em><span>行のキーをクリック → 割り当てたいキー / マウスボタンを押す　Esc：取消　Backspace：解除</span>
      <button class="gz-btn" data-kb-reset>初期設定に戻す<em>RESET</em></button></div>
    <div class="gz-kb" data-kb></div>
  </div>`;
}

function bindsHTML(capture) {
  const rows = bindRows();
  return BIND_GROUPS.map(([g, jp, en]) => {
    const list = rows.filter((r) => r.group === g);
    if (!list.length) return '';
    return `<div class="gz-kb-grp"><div class="gz-kb-gh">${jp}<em>${en}</em></div>${list.map((r) => {
      const warn = [];
      const keyBtn = (slot) => {
        const code = r.codes[slot];
        const cap = capture && capture.action === r.action && capture.slot === slot;
        const cf = code ? conflictsOf(code, r.action) : [];
        if (cf.length) warn.push(`${keyName(code)} は「${cf.map((a) => actionInfo(a)[1]).join('」「')}」と重複`);
        return `<button class="gz-kb-key${code ? '' : ' empty'}${cap ? ' cap' : ''}${cf.length ? ' clash' : ''}" ${r.fixed ? 'disabled' : ''} data-kb-a="${r.action}" data-kb-s="${slot}">${cap ? '入力待ち…' : esc(code ? keyName(code) : '—')}</button>`;
      };
      const k0 = keyBtn(0), k1 = keyBtn(1);
      return `<div class="gz-kb-row${warn.length ? ' clash' : ''}${r.def ? '' : ' mod'}"><span class="gz-kb-l"><b>${esc(r.jp)}</b><em>${esc(r.en)}</em></span>${k0}${k1}<span class="gz-kb-w">${warn.length ? '⚠ ' + esc(warn.join(' / ')) : r.def ? '' : '変更済み'}</span></div>`;
    }).join('')}</div>`;
  }).join('');
}

/** Mount the extra panels into the hideout settings container. */
export function mountSettingsUI(container, game, sfx = () => {}) {
  const root = container.querySelector('.gz-settings') || container;
  const anchor = root.querySelector('.gz-set-keys');
  const wrap = document.createElement('div');
  wrap.innerHTML = panelHTML(game);
  const el = wrap.firstElementChild;
  { const sv = document.createElement('div'); sv.innerHTML = saveTransferHTML(); el.append(...sv.childNodes); bindSaveTransfer(el, game); }   // セーブの書き出し / 読み込み
  if (anchor) root.insertBefore(el, anchor); else root.appendChild(el);
  { const fs = document.createElement('div'); fs.className = 'gz-set-fs'; fs.innerHTML = fullscreenHTML(); const hd = root.querySelector(':scope > .gz-rec-head'); if (hd) hd.after(fs); else root.prepend(fs); bindFullscreen(fs); }
  { const tu = document.createElement('div'); tu.className = 'gz-set-row'; tu.innerHTML = '<label><b>チュートリアル</b><em>TUTORIAL</em><small style="display:block;color:var(--gz-dim);font-size:11px">ロビーの説明と、最初のレイドの目標表示をもう一度出す</small></label><div style="display:flex;gap:8px"><button class="gz-btn" data-tut-restart>最初から見る<em>RESTART</em></button><button class="gz-btn" data-tut-hide>目標を非表示<em>HIDE</em></button></div>'; root.querySelector('.gz-set-fs')?.after(tu);
    game.tutorial?.mountSettings(tu);   // 教官の訓練・表示 (src/tutorial.js)
    tu.addEventListener('click', (e) => { if (e.target.closest('[data-tut-restart]')) { sfx('uiClick'); game.tutorial?.restart(); } else if (e.target.closest('[data-tut-hide]')) { sfx('uiClick'); game.tutorial?.dismissRaid(); } }); }   // src/tutorial.js   // full screen (top of settings, easy to find) = Ctrl+W can't close the tab
  { const cp = document.createElement('div'); cp.className = 'gz-set-row'; cp.innerHTML = '<label><b>クーポンコード</b><em>COUPON CODE</em><small style="display:block;color:var(--gz-dim);font-size:11px">コードを入力すると報酬を受け取れる（基本は各コード1回まで）</small></label><div style="display:flex;gap:8px;align-items:center"><input data-coupon type="text" maxlength="32" placeholder="コードを入力" autocomplete="off" spellcheck="false" style="width:170px;padding:7px 9px;background:#0d0f10;border:1px solid #3a3d3f;color:#e8e6df;font:13px/1 monospace;letter-spacing:1px;text-transform:uppercase"><button class="gz-btn" data-coupon-go>使う<em>REDEEM</em></button></div>';
    (root.querySelector('[data-tut-restart]')?.closest('.gz-set-row') || root.querySelector('.gz-set-fs'))?.after(cp);
    const inp = cp.querySelector('[data-coupon]');
    const go = () => {
      if (game.state === 'raid' || game.state === 'dying') { sfx('uiClick'); toast('クーポンは出撃から戻ってから使える', 'warn'); return; }   // 受け取りは全体を保存する
      if (game.rangeMode) { toast('射撃場・訓練の中ではクーポンは使えない', 'warn'); return; }   // 出る時にセーブが戻り、報酬が消える
      const r = redeemCoupon(game.profile, inp.value);
      sfx(r.ok ? 'buy' : 'uiClick'); toast(r.msg, r.ok ? 'good' : 'warn');
      if (r.ok) { inp.value = ''; try { game.hideout.updateHeader(true); game.hideout.refreshInventories(); } catch (e) { /* ignore */ } }
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Escape') return; e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); go(); } });
    cp.querySelector('[data-coupon-go]').addEventListener('click', go); }
  const kb = el.querySelector('[data-kb]');
  // quality preset buttons live in hideout.js: refresh the effective 'auto' values after a preset change
  root.addEventListener('click', (e) => {
    const mb = e.target.closest?.('[data-mute]');
    if (!mb) return;
    const key = mb.dataset.mute, on = toggleMute(key, game.audio);
    mb.outerHTML = muteBtn(key);
    root.querySelectorAll(`[data-mute="${key}"]`).forEach((b) => b.closest('.gz-set-row')?.classList.toggle('gz-row-muted', on));
    sfx('uiClick');
  });
  root.addEventListener('click', (e) => { if (e.target.closest?.('[data-q]')) setTimeout(() => el.querySelectorAll('[data-gfx-out]').forEach((o) => { o.textContent = gfxNow(o.dataset.gfxOut, game); }), 0); });
  let capture = null;
  const render = () => { kb.innerHTML = bindsHTML(capture); };
  render();

  const stopCapture = () => {
    capture = null;
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('mousedown', onMouse, true);
    setTimeout(() => window.removeEventListener('contextmenu', noMenu, true), 50);
    render();
  };
  const assign = (code) => {
    const { action, slot } = capture;
    const cf = setBind(action, slot, code);
    sfx('uiClick');
    stopCapture();
    if (cf.length) toast(`${keyName(code)} は「${cf.map((a) => actionInfo(a)[1]).join('」「')}」にも割り当てられている`, 'warn');
  };
  function onKey(e) {
    if (!capture || !document.body.contains(el)) { stopCapture(); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.code === 'Escape') { stopCapture(); return; }
    if (e.code === 'Backspace' || e.code === 'Delete') { clearBind(capture.action, capture.slot); sfx('uiClick'); stopCapture(); return; }
    assign(e.code);
  }
  function onMouse(e) {
    if (!capture || !document.body.contains(el)) { stopCapture(); return; }
    // clicking the key being captured again with the left button = cancel
    if (e.button === 0 && e.target.closest?.('.gz-kb-key.cap')) { e.preventDefault(); e.stopImmediatePropagation(); stopCapture(); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    assign('Mouse' + e.button);
  }
  function noMenu(e) { e.preventDefault(); }

  el.addEventListener('click', async (e) => {
    const k = e.target.closest('[data-kb-a]');
    if (k && !k.disabled) {
      if (capture) return;
      capture = { action: k.dataset.kbA, slot: +k.dataset.kbS };
      sfx('uiClick');
      render();
      // defer so this click's own events don't get captured
      setTimeout(() => {
        window.addEventListener('keydown', onKey, true);
        window.addEventListener('mousedown', onMouse, true);
        window.addEventListener('contextmenu', noMenu, true);
      }, 0);
      return;
    }
    if (e.target.closest('[data-kb-reset]')) {
      sfx('uiClick');
      const ok = await uiConfirm('キー設定を初期設定に戻しますか？', { title: 'キー設定のリセット', titleEn: 'RESET KEY BINDINGS', ok: '初期化 / RESET', sub: '変更したすべての割り当てが既定のキーに戻ります。' });
      if (!ok) return;
      resetBinds(); render(); toast('キー設定を初期化した', 'info');
      return;
    }
    if (e.target.closest('[data-touch-edit]')) { sfx('uiClick'); import('./touch-layout.js').then((m) => m.openEditor()); return; }
    const tm = e.target.closest('[data-touch-val]');
    if (tm) {
      const v = tm.dataset.touchVal;
      if ((prefs.touchMode || 'auto') === v) return;
      setPref('touchMode', v);
      tm.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('gz-active', b === tm));
      sfx('uiClick'); toast('タッチ操作の設定を変更した — 再読み込みする…', 'info');
      setTimeout(() => location.reload(), 700);
      return;
    }
    const mm = e.target.closest('[data-mm-val]');
    if (mm) {
      const key = mm.closest('[data-mm-seg]').dataset.mmSeg, raw = mm.dataset.mmVal;
      setPref(key, raw === 'true' ? true : raw === 'false' ? false : raw);
      mm.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('gz-active', b === mm));
      sfx('uiClick');
      return;
    }
    const gseg = e.target.closest('[data-gfx-val]');
    if (gseg) {
      const key = gseg.closest('[data-gfx-seg]').dataset.gfxSeg;
      setPref(key, gseg.dataset.gfxVal);
      gseg.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('gz-active', b === gseg));
      try { game?.gfx?.apply(); } catch (err) { console.error(err); }
      el.querySelectorAll('[data-gfx-out]').forEach((o) => { o.textContent = gfxNow(o.dataset.gfxOut, game); });
      sfx('uiClick');
      return;
    }
    const sv = e.target.closest('[data-secv]');
    if (sv) {
      const v = +sv.dataset.secv;
      setPref('secureMin', v);
      sv.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('gz-active', b === sv));
      const o = sv.closest('.gz-set-row').querySelector('[data-secmin-out]'); if (o) o.textContent = v ? `₵${v.toLocaleString()}〜` : 'OFF';
      sfx('uiClick');
      return;
    }
    const aq = e.target.closest('[data-aq]');
    if (aq) {
      setPref('audioQ', aq.dataset.aq);
      applyAudioPrefs(game.audio);
      aq.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('gz-active', b === aq));
      const o = aq.closest('.gz-set-row').querySelector('[data-aq-out]'); if (o) o.textContent = audioLite() ? 'LITE' : 'HIGH';
      sfx('uiClick');
      return;
    }
    const sf = e.target.closest('[data-shotfx-val]');
    if (sf) { setPref('fxShot', sf.dataset.shotfxVal); sf.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('gz-active', b === sf)); sfx('uiClick'); return; }
    if (e.target.closest('[data-look-reset]')) {
      sfx('uiClick'); resetLook();
      if (game?.settings) { game.settings.sens = 1; game.applySettings?.(); }
      const sens = root.querySelector('[data-set="sens"]'); if (sens) { sens.value = 1; sens.style.setProperty('--p', pct(1, 0.2, 3)); const o = root.querySelector('[data-out="sens"]'); if (o) o.textContent = '1.00'; }
      for (const k of LOOK_KEYS) {
        const S = SLIDERS[k], r = el.querySelector(`[data-pref="${k}"]`); if (r && S) { r.value = prefs[k]; r.style.setProperty('--p', pct(prefs[k], S.min, S.max)); el.querySelector(`[data-pref-out="${k}"]`).textContent = S.fmt(prefs[k]); }
      }
      el.querySelectorAll('[data-pref-seg="invertY"] button').forEach((b) => b.classList.toggle('gz-active', (b.dataset.prefVal === 'true') === prefs.invertY));
      const iv = el.querySelector('[data-pref-seg="invertY"]')?.closest('.gz-set-row').querySelector('output'); if (iv) iv.textContent = 'OFF';
      el.querySelectorAll('[data-shotfx-val]').forEach((b) => b.classList.toggle('gz-active', b.dataset.shotfxVal === prefs.fxShot));
      toast('照準・視点の設定を初期値に戻した', 'info');
      return;
    }
    const seg = e.target.closest('[data-pref-val]');
    if (seg) {
      const key = seg.closest('[data-pref-seg]').dataset.prefSeg, v = seg.dataset.prefVal === 'true';
      setPref(key, v);
      seg.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('gz-active', b === seg));
      const out = seg.closest('.gz-set-row').querySelector('output'); if (out) out.textContent = v ? 'ON' : 'OFF';
      sfx('uiClick');
    }
  });
  el.addEventListener('input', (e) => {
    const r = e.target.closest('[data-pref]');
    if (!r) return;
    const key = r.dataset.pref, v = parseFloat(r.value), S = SLIDERS[key];
    setPref(key, v);
    r.style.setProperty('--p', pct(v, S.min, S.max));
    const out = el.querySelector(`[data-pref-out="${key}"]`); if (out) out.textContent = S.fmt(v);
    if (/Vol$/.test(key)) applyAudioPrefs(game?.audio);
  });
  { const th = document.createElement('div'), hd = root.querySelector(':scope > .gz-rec-head'), raid = game?.state === 'raid'; if (hd) hd.after(th); else root.prepend(th); mountThemeSettings(th, { raid, sfx, onSwitch: (on) => switchUI(game.hideout, on) }); }   // 画面の種類・倍率・戦闘中の表示
  return el;
}
