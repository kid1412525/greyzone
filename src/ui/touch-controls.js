// ============================================================
// GREYZONE — タッチ操作 (スマホ / タブレット)。タッチモードの時だけ main.js から読み込まれる。
//
//  レイド中:  左半分 = 浮動バーチャルスティック (移動 / 大きく倒すとダッシュ)、右半分 = ドラッグで視点、
//            画面端のボタン (射撃・照準・リロード・ジャンプ・しゃがみ・伏せ・調べる・武器切替・回復・投擲・リーン …)。
//  仕組み:   既存のゲームコードは書き換えない。ボタンは Input.vdown / vup で「そのキーを押した」ことにする
//            (BIND の割り当て変更にも追従)。射撃・リロード・回復・投擲は押したまま指をずらすと視点 (弾種ホイール) も動く。
//  メニュー: 長押し → 右クリックメニュー (contextmenu 合成)、ダブルタップ → dblclick、ドラッグ中の「回転」ボタン、
//            Esc でしか閉じられない画面の「戻る」ボタン。
// ============================================================
import './touch.css';
import { BIND } from '../input.js';
import { bindKey } from '../settings.js';
import { registerButtons, applyPos, applyOpacity, resolve, openEditor } from './touch-layout.js';
import { touchLookSens, touchSize, toggleFullscreen, canFullscreen } from '../touch-mode.js';

const $ = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstElementChild; };
const code0 = (a) => (BIND[a] || [])[0];
const STICK_R = 58;

export function installTouchControls(game) {
  const I = game.input;
  const layer = $(`<div id="gz-touch" data-mode="off">
    <div class="gz-t-zone gz-t-move" data-zone="move"></div>
    <div class="gz-t-zone gz-t-look" data-zone="look"></div>
    <div class="gz-t-hint"><i></i></div>
    <div class="gz-t-stick"><i class="gz-t-base"></i><i class="gz-t-knob"></i></div>
    <div class="gz-t-skip" data-zone="skip"><b>タップでスキップ</b></div>
  </div>`);
  document.body.appendChild(layer);
  const stickEl = layer.querySelector('.gz-t-stick'), knob = layer.querySelector('.gz-t-knob');

  // ------------------------------------------------ helpers
  const tap = (code, ms = 90) => { if (!code) return; I.vdown(code); setTimeout(() => I.vup(code), ms); };
  const tapAction = (a) => tap(code0(a));
  const releasers = new Set();   // 画面が隠れた時に全部離す
  let adsOn = false;
  const setAds = (v) => { if (v === adsOn) return; adsOn = v; if (v) I.vdown('Mouse2'); else I.vup('Mouse2'); adsBtn?.classList.toggle('gz-on', v); };
  const lookDelta = (dx, dy) => { const k = touchLookSens() * touchSize().scale; I.addLook(dx * k, dy * k); };

  // ------------------------------------------------ 視点ゾーン (右半分)
  const zoneLook = layer.querySelector('.gz-t-look');
  { let pid = null, lx = 0, ly = 0;
    zoneLook.addEventListener('pointerdown', (e) => { if (pid !== null) return; pid = e.pointerId; lx = e.clientX; ly = e.clientY; zoneLook.setPointerCapture(pid); e.preventDefault(); });
    zoneLook.addEventListener('pointermove', (e) => { if (e.pointerId !== pid) return; lookDelta(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; });
    const end = (e) => { if (e.pointerId === pid) pid = null; };
    zoneLook.addEventListener('pointerup', end); zoneLook.addEventListener('pointercancel', end); zoneLook.addEventListener('lostpointercapture', end); }

  // ------------------------------------------------ スティックゾーン (左半分)
  const zoneMove = layer.querySelector('.gz-t-move');
  let sprintHeld = false;
  const stopStick = () => { I.stick = null; stickEl.classList.remove('gz-show'); if (sprintHeld) { I.vup(code0('sprint')); sprintHeld = false; } };
  releasers.add(stopStick);
  { let pid = null, ox = 0, oy = 0;
    zoneMove.addEventListener('pointerdown', (e) => {
      if (pid !== null) return; pid = e.pointerId; ox = e.clientX; oy = e.clientY; zoneMove.setPointerCapture(pid); e.preventDefault();
      stickEl.style.left = `${ox}px`; stickEl.style.top = `${oy}px`; knob.style.transform = 'translate(0,0)'; stickEl.classList.add('gz-show');
    });
    zoneMove.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pid) return;
      let dx = e.clientX - ox, dy = e.clientY - oy;
      const len = Math.hypot(dx, dy);
      if (len > STICK_R) {   // 親指が離れたら基準点を引きずる (指の位置に追従)
        const over = len - STICK_R; ox += dx / len * over; oy += dy / len * over; dx = e.clientX - ox; dy = e.clientY - oy;
        stickEl.style.left = `${ox}px`; stickEl.style.top = `${oy}px`;
      }
      const l = Math.min(1, Math.hypot(dx, dy) / STICK_R);
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      let x = 0, y = 0;
      if (l > 0.14) { const m = (l - 0.14) / 0.86, n = Math.hypot(dx, dy) || 1; x = dx / n * m; y = -dy / n * m; }
      I.stick = { x, y };
      const sp = l > 0.97 && y > 0.45;
      if (sp !== sprintHeld) { sprintHeld = sp; if (sp) I.vdown(code0('sprint')); else I.vup(code0('sprint')); }
    });
    const end = (e) => { if (e.pointerId !== pid) return; pid = null; stopStick(); };
    zoneMove.addEventListener('pointerup', end); zoneMove.addEventListener('pointercancel', end); zoneMove.addEventListener('lostpointercapture', end); }

  // キルカム: 画面タップでスキップ
  layer.querySelector('.gz-t-skip').addEventListener('pointerdown', (e) => { e.preventDefault(); tap('Mouse0', 120); });

  // ------------------------------------------------ ボタン
  // kind: hold = 押している間そのキー / look = hold + 指のドラッグで視点 / fn = タップで関数
  const BTN = [
    // 右側 (親指): 射撃を中心に
    { id: 'fire', label: '射撃', cls: 'gz-t-fire', pos: 'r:16;b:22;s:104', kind: 'look', code: () => 'Mouse0' },
    { id: 'fireL', label: '射撃(左)', cls: 'gz-t-fire', pos: 'l:120;b:244;s:84', kind: 'look', code: () => 'Mouse0' },   // 左手で撃つ用 (編集で非表示にできる)
    { id: 'ads', label: '照準', pos: 'r:132;b:34;s:68', kind: 'fn', fn: () => setAds(!adsOn) },
    { id: 'reload', label: 'リロード', cls: 'gz-t-sm', pos: 'r:136;b:116;s:60', kind: 'look', code: () => code0('reload') },
    { id: 'jump', label: 'ジャンプ', cls: 'gz-t-sm', pos: 'r:30;b:140;s:60', kind: 'hold', code: () => code0('jump') },
    { id: 'interact', label: '調べる', cls: 'gz-t-use', pos: 'r:214;b:172;s:72', kind: 'hold', code: () => code0('interact') },
    { id: 'crouch', label: 'しゃがみ', cls: 'gz-t-sm', pos: 'r:212;b:30;s:58', kind: 'fn', fn: () => tapAction('crouch') },
    { id: 'prone', label: '伏せ', cls: 'gz-t-sm', pos: 'r:212;b:100;s:56', kind: 'fn', fn: () => tapAction('prone') },
    { id: 'swap', label: '主武器', cls: 'gz-t-sm', pos: 'r:290;b:60;s:58', kind: 'fn', fn: () => cycleWeapon() },
    { id: 'throw', label: '投擲', cls: 'gz-t-sm', pos: 'r:26;b:214;s:56', kind: 'look', code: () => code0('throw') },
    { id: 'heal', label: '回復', cls: 'gz-t-sm', pos: 'r:96;b:214;s:56', kind: 'look', code: () => code0('med2') },
    { id: 'pick', label: 'ピッキング', cls: 'gz-t-sm gz-t-pick', pos: 'r:290;b:140;s:62', kind: 'hold', code: () => code0('pick') },
    // 左側
    { id: 'leanL', label: '◀傾き', cls: 'gz-t-sm', pos: 'l:14;b:176;s:54', kind: 'hold', code: () => code0('leanL') },
    { id: 'leanR', label: '傾き▶', cls: 'gz-t-sm', pos: 'l:76;b:176;s:54', kind: 'hold', code: () => code0('leanR') },
    // 上段 (メニュー)
    { id: 'inv', label: '持ち物', cls: 'gz-t-menu', pos: 'top;i:0', kind: 'fn', fn: () => tapAction('inventory') },
    { id: 'map', label: '地図', cls: 'gz-t-menu', pos: 'top;i:1', kind: 'fn', fn: () => tapAction('map') },
    { id: 'ext', label: '脱出口', cls: 'gz-t-menu', pos: 'top;i:2', kind: 'fn', fn: () => tapAction('extracts') },
    { id: 'more', label: 'その他', cls: 'gz-t-menu', pos: 'top;i:3', kind: 'fn', fn: () => morePanel.classList.toggle('gz-show') },
    { id: 'pause', label: 'メニュー', cls: 'gz-t-menu', pos: 'top;i:4', kind: 'fn', fn: () => pauseNow() },
  ];
  const btnEl = {};
  registerButtons(BTN);
  // 配置 (prefs.touchLayout) と不透明度を反映。非表示のボタンは display:none
  const placeBtn = (el, b) => { applyPos(el, b); el.style.display = resolve(b).off ? 'none' : ''; };
  const relayout = () => { for (const b of BTN) if (btnEl[b.id]) placeBtn(btnEl[b.id], b); applyOpacity(); };
  window.addEventListener('gz-touch-layout', relayout);
  window.addEventListener('resize', relayout);
  let adsBtn = null;
  // 同じキーを2つのボタンで押している時 (左右の射撃など): 最後の1つを離すまで押したまま
  const heldN = new Map();
  const holdKey = (c) => { const n = heldN.get(c) || 0; heldN.set(c, n + 1); if (!n) I.vdown(c); };
  const unholdKey = (c) => { const n = (heldN.get(c) || 0) - 1; if (n > 0) { heldN.set(c, n); return; } heldN.delete(c); I.vup(c); };
  const mkBtn = (b) => {
    const el = $(`<button type="button" class="gz-t-btn ${b.cls || ''}" data-b="${b.id}"><span>${b.label}</span></button>`);
    placeBtn(el, b);
    let pid = null, lx = 0, ly = 0, down = false;
    const release = () => { if (!down) return; down = false; pid = null; el.classList.remove('gz-down'); if (b.kind !== 'fn') unholdKey(b.code()); };
    releasers.add(release);
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (down) return;
      down = true; pid = e.pointerId; lx = e.clientX; ly = e.clientY; el.setPointerCapture(pid); el.classList.add('gz-down');
      if (b.kind === 'fn') b.fn(); else holdKey(b.code());
      navigator.vibrate?.(8);
    });
    el.addEventListener('pointermove', (e) => { if (e.pointerId !== pid || b.kind !== 'look') return; lookDelta(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; });
    const end = (e) => { if (e.pointerId === pid) release(); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    layer.appendChild(el); btnEl[b.id] = el; if (b.id === 'ads') adsBtn = el;
  };
  BTN.forEach(mkBtn);
  applyOpacity();
  // 一時停止メニューに「ボタン配置を編集」
  { const box = document.querySelector('#pause .p-box'), anchor = box?.querySelector('[data-settings]');
    if (anchor && !box.querySelector('[data-touchlayout]')) {
      const eb = document.createElement('button'); eb.className = 'p-btn'; eb.dataset.touchlayout = '1'; eb.textContent = 'ボタン配置を編集 / EDIT TOUCH LAYOUT';
      eb.addEventListener('click', () => openEditor());
      anchor.after(eb);
    } }

  // ---- 武器切替: 主武器 → 副武器 → 近接 を順に
  const SLOT_JP = { primary: '主武器', secondary: '副武器', melee: '近接' };
  function cycleWeapon() {
    const P = game.player; if (!P || P.dead) return;
    const eq = game.profile.equip, order = ['primary', 'secondary', 'melee'].filter((s) => s === 'melee' || eq[s]);
    const next = order[(order.indexOf(P.slot) + 1) % order.length];
    if (next && next !== P.slot) { setAds(false); tapAction(next); }
  }

  // ---- その他パネル
  const MORE = [
    ['mode', '射撃モード'], ['light', 'ライト'], ['nvg', '暗視'], ['inspect', '武器を眺める'],
    ['zoomIn', 'ズーム＋'], ['zoomOut', 'ズーム－'], ['throwCycle', '投擲物 切替'], ['pick', 'ピッキング(長押し)'],
    ['med1', '包帯・救急'], ['med3', '手術キット'], ['med4', '鎮痛剤'], ['med5', 'スタミナ薬'], ['med6', '解除薬'],
    ['squadFollow', '分隊: 追従'], ['squadHold', '分隊: 待機'], ['squadMove', '分隊: 移動'],
  ];
  const morePanel = $(`<div class="gz-t-more"><div class="gz-t-more-h">その他の操作<button type="button" data-more-close>✕ 閉じる</button></div><div class="gz-t-more-g"></div></div>`);
  { const g = morePanel.querySelector('.gz-t-more-g');
    for (const [a, jp] of MORE) {
      const b = $(`<button type="button" class="gz-t-mb" data-a="${a}">${jp}</button>`);
      if (a === 'pick') {   // 長押し系
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); I.vdown(code0('pick')); morePanel.classList.remove('gz-show'); setTimeout(() => I.vup(code0('pick')), 4000); });
      } else b.addEventListener('pointerdown', (e) => { e.preventDefault(); tapAction(a); if (a.startsWith('med') || a.startsWith('squad') || a === 'throwCycle') morePanel.classList.remove('gz-show'); });
      g.appendChild(b);
    }
    morePanel.querySelector('[data-more-close]').addEventListener('pointerdown', (e) => { e.preventDefault(); morePanel.classList.remove('gz-show'); });
    morePanel.addEventListener('pointerdown', (e) => e.stopPropagation());
    layer.appendChild(morePanel); }

  // ---- 一時停止
  function pauseNow() {
    if (game.state !== 'raid') return;
    I.keys.clear(); heldN.clear(); releaseAll();
    document.getElementById('pause')?.classList.add('show');
  }
  const releaseAll = () => { for (const r of releasers) r(); setAds(false); morePanel.classList.remove('gz-show'); };

  // ------------------------------------------------ 状態に合わせて表示 / HUD ヒント
  let was = '';
  const txt = (h) => (h || '').replace(/<[^>]*>/g, '');
  function tick() {
    const st = game.state;
    const pauseOn = document.getElementById('pause')?.classList.contains('show');
    const inRaid = st === 'raid' && !game.photo?.active && !pauseOn && !game.inv?.isOpen && !game.player?.dead && !game.killcam?.on;
    const kc = (st === 'dying' || game.killcam?.on) && game.killcam?.on;
    const mapOpen = !!game.map?.open;
    const mode = kc ? 'skip' : inRaid ? (mapOpen ? 'map' : 'raid') : 'off';
    if (mode !== was) {
      was = mode;
      layer.dataset.mode = mode;
      if (mode === 'off' || mode === 'skip') releaseAll();
      document.body.classList.toggle('gz-touch-raid', mode === 'raid' || mode === 'map');
    }
    if (mode === 'raid') {
      const P = game.player, pr = game.hud?.el?.prompt?._v || '';
      const useKb = `<kbd>${bindKey('interact')}</kbd>`, jumpKb = `<kbd>${bindKey('jump')}</kbd>`;
      btnEl.interact.classList.toggle('gz-hot', pr.includes(useKb));
      btnEl.jump.classList.toggle('gz-hot', pr.includes(jumpKb));
      btnEl.pick.classList.toggle('gz-vis', pr.includes(`<kbd>${bindKey('pick')}</kbd>`) && /ピッキング/.test(txt(pr)) && !/できない|不可/.test(txt(pr)) || txt(pr).includes('ピッキング中'));
      const lab = SLOT_JP[P?.slot] || '武器';
      const sp = btnEl.swap.firstChild; if (sp.textContent !== lab) sp.textContent = lab;
      btnEl.crouch.classList.toggle('gz-on', !!P?.crouch && !P?.prone);
      btnEl.prone.classList.toggle('gz-on', !!P?.prone);
      if (adsOn && (P?.dead || P?.item?.type === 'melee')) setAds(false);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  window.addEventListener('blur', () => { releaseAll(); });

  installTouchMenuUI(game, layer);
  installFullscreenButton();
}

// ------------------------------------------------ メニュー系のタッチ変換
function installTouchMenuUI(game, layer) {
  const I = game.input;
  const NO_LP = 'input, textarea, select, #gz-t-edit, #gz-touch, canvas, .gz-range, .gz-t-ui';
  // ネイティブの contextmenu (Android の長押し) は合成版に統一する
  window.addEventListener('contextmenu', (e) => {
    if (e.__gzT) return;
    if (e.target.closest?.('input, textarea')) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  window.addEventListener('dblclick', (e) => { if (!e.__gzT) e.stopImmediatePropagation(); }, true);

  let lp = null, lastTap = { t: 0, x: 0, y: 0 }, swallowClickUntil = 0;
  const fire = (type, x, y, target, extra = {}) => {
    const ev = new MouseEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, screenX: x, screenY: y, button: type === 'contextmenu' ? 2 : 0, buttons: 0, view: window, detail: type === 'dblclick' ? 2 : 1, ...extra });
    ev.__gzT = true;
    target.dispatchEvent(ev);
  };
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !e.isPrimary) return;
    if (lp) { clearTimeout(lp.timer); lp = null; }
    if (e.target.closest?.(NO_LP)) return;
    const x = e.clientX, y = e.clientY;
    lp = { id: e.pointerId, x, y, timer: setTimeout(() => {
      const L = lp; lp = null;
      if (!L || game.inv?.drag) return;
      const t = document.elementFromPoint(x, y); if (!t) return;
      swallowClickUntil = performance.now() + 900;
      if (game.inv) game.inv.press = null;   // 長押しメニューを出した指では、そのままドラッグを始めない
      lastTap.t = 0;
      navigator.vibrate?.(18);
      fire('contextmenu', x, y, t);
    }, 480) };
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (lp && e.pointerId === lp.id && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) { clearTimeout(lp.timer); lp = null; }
  }, true);
  const endLp = (e) => { if (lp && e.pointerId === lp.id) { clearTimeout(lp.timer); lp = null; } };
  window.addEventListener('pointerup', endLp, true);
  window.addEventListener('pointercancel', endLp, true);
  // タップの click は「指を離した時点で一番上にある要素」に飛ぶ。pointerup で開いたメニューの背景に click が当たって
  // すぐ閉じる (マウスなら押した要素との共通祖先に飛ぶので起きない) のを防ぐ: 押した要素と無関係な click は捨てる
  let down = null, upAt = 0;
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') down = e.target; }, true);
  window.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') upAt = performance.now(); }, true);
  window.addEventListener('click', (e) => {
    if (e.__gzT) return;
    if (performance.now() < swallowClickUntil) { e.stopImmediatePropagation(); e.preventDefault(); swallowClickUntil = 0; return; }
    if (down && performance.now() - upAt < 500 && e.target !== down && !e.target.contains?.(down) && !down.contains?.(e.target)) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  // ダブルタップ → dblclick
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || e.target.closest?.('#gz-touch, #gz-t-edit, input, textarea, select')) return;
    const n = performance.now();
    if (n < swallowClickUntil) return;
    if (n - lastTap.t < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
      lastTap.t = 0;
      const t = document.elementFromPoint(e.clientX, e.clientY);
      if (t) setTimeout(() => fire('dblclick', e.clientX, e.clientY, t), 0);
    } else lastTap = { t: n, x: e.clientX, y: e.clientY };
  }, true);

  // ---- フローティングボタン: ドラッグ中の回転 / 戻る (Esc 相当)
  const ui = document.createElement('div');
  ui.className = 'gz-t-ui';
  ui.innerHTML = '<button type="button" class="gz-t-ui-btn gz-t-rot" data-t="rot">⟳ 回転</button><button type="button" class="gz-t-ui-btn gz-t-back" data-t="back">✕ 戻る</button>';
  document.body.appendChild(ui);
  const key = (code, k) => { for (const type of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(type, { code, key: k, bubbles: true, cancelable: true })); };
  ui.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    const t = e.target.closest('[data-t]')?.dataset.t;
    if (t === 'rot') key('KeyR', 'r');
    else if (t === 'back') {
      const g = game;
      if (g.state === 'raid' && g.map?.open) { I.vdown(BIND.map[0]); setTimeout(() => I.vup(BIND.map[0]), 80); }
      else if (g.state === 'raid' && g.inv?.isOpen && !document.querySelector(ESC_ONLY)) { I.vdown(BIND.inventory[0]); setTimeout(() => I.vup(BIND.inventory[0]), 80); }
      else key('Escape', 'Escape');
    }
  });
  // Esc でしか閉じられない画面 (銃のカスタム・装備選択・射撃場の武器庫・レイド記録・クイック改造)
  const ESC_ONLY = '.gz-gs, .gz-mp-wrap, .gz-ra-wrap, .gz-rd, .gz-qm-wrap, #raid-settings.show, .tut-layer.gz-blocking';
  const vis = (el) => !!el && el.getClientRects().length > 0;
  setInterval(() => {
    const dragging = document.body.classList.contains('gz-dragging');
    ui.querySelector('.gz-t-rot').style.display = dragging ? 'block' : 'none';
    const inRaidInv = game.state === 'raid' && game.inv?.isOpen;
    const esc = [...document.querySelectorAll(ESC_ONLY)].some(vis);
    const mapOpen = game.state === 'raid' && game.map?.open;
    ui.querySelector('.gz-t-back').style.display = (inRaidInv || esc || mapOpen) && !dragging ? 'block' : 'none';
  }, 200);
}

function installFullscreenButton() {
  if (!canFullscreen()) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'gz-t-fs gz-t-ui'; b.textContent = '⛶ 全画面';
  b.addEventListener('pointerdown', (e) => e.stopPropagation()); b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); toggleFullscreen(); });      // a finger going down is not yet a press for the browser: full screen was refused then
  document.body.appendChild(b);
  const upd = () => { const t = document.getElementById('start-btn'); b.style.display = !document.fullscreenElement && !navigator.standalone && t && t.getClientRects().length ? 'block' : 'none'; };
  document.addEventListener('fullscreenchange', upd); setInterval(upd, 500); upd();
}
