import { touchMode } from './touch-mode.js';

const BIND = {
  fire: ['Mouse0'], ads: ['Mouse2'], reload: ['KeyR'], sprint: ['ShiftLeft', 'ShiftRight'], crouch: ['KeyC', 'ControlLeft'],
  jump: ['Space'], leanL: ['KeyQ'], leanR: ['KeyE'], interact: ['KeyF'], inventory: ['Tab', 'KeyI'], mode: ['KeyB'],
  primary: ['Digit1'], secondary: ['Digit2'], melee: ['Digit3'], med1: ['Digit4'], med2: ['Digit5'], med3: ['Digit6'], med4: ['Digit7'], light: ['KeyT'],
  extracts: ['Digit0'], map: ['KeyM'], pause: ['Escape'], walk: ['AltLeft'], nvg: ['KeyO'], tac: ['KeyN'],
  // movement + weapon inspect (rebindable in 設定 → src/settings.js)
  moveF: ['KeyW'], moveB: ['KeyS'], moveL: ['KeyA'], moveR: ['KeyD'], inspect: ['KeyV'],
  // throwables (src/throwables.js): throw = 投擲（長押しで構え・離して投げる） / throwCycle = 投擲物の切替
  throw: ['KeyG'], throwCycle: ['KeyH'],
  // stimulants / debuff clearing drugs (src/med-fx.js)
  med5: ['Digit8'], med6: ['Digit9'],
  // variable-magnification scopes (src/optics.js): step zoom while aiming — the mouse wheel is the main way
  // (zoomOut moved off Z when prone took it)
  zoomIn: ['KeyX'], zoomOut: ['KeyK'],
  // prone (src/stance.js): Z toggles 伏せ; C → crouch, Space / Shift → stand up
  prone: ['KeyZ'],
  // squad orders (src/squad.js): follow / hold position / move to the crosshair point
  squadFollow: ['KeyY'], squadHold: ['KeyU'], squadMove: ['KeyJ'],
  // HUD: hold to show the full key list (src/hud.js)
  help: ['KeyL'],
  // lockpicking (src/lockpick.js): hold at a locked door
  pick: ['KeyP'],
  // MacBook: turn the scroll direction round (src/wheel.js)
  wheelInvert: ['Comma'],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set(); this.just = new Set();
    this.mdx = 0; this.mdy = 0;
    this.locked = false; this.hadLock = false;
    this.onLockChange = null;
    this.enabled = true;
    // タッチモード: ポインターロックは使わず常に「ロック中」扱い。仮想スティック / 仮想ボタンは src/ui/touch-controls.js から入る
    this.touch = touchMode;
    this.stick = null;   // { x, y } アナログ移動 (-1..1)。null = 使わない
    if (this.touch) { this.locked = true; this.hadLock = true; }
    window.addEventListener('keydown', (e) => {
      if (['Tab', 'Space', 'AltLeft', 'ControlLeft'].includes(e.code) && this.enabled) e.preventDefault();
      if (!this.keys.has(e.code)) this.just.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', (e) => { const c = 'Mouse' + e.button; this.just.add(c); this.keys.add(c); });
    window.addEventListener('mouseup', (e) => this.keys.delete('Mouse' + e.button));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (!this.locked || this.touch) return;
      const x = e.movementX, y = e.movementY;
      // Windows Chrome sometimes reports a huge bogus jump (pointer warp) right after lock or in a single event → drop it
      if (Math.abs(x) > 300 || Math.abs(y) > 300 || performance.now() - (this._lockAt || 0) < 80) return;
      this.mdx += x; this.mdy += y;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) { this.hadLock = true; this._lockAt = performance.now(); }
      this.onLockChange?.(this.locked);
    });
  }
  requestLock() {
    if (this.touch) return;
    // unadjustedMovement = raw mouse input (no OS acceleration, avoids Windows cursor-warp jumps); fall back if unsupported
    try {
      this._lockAt = performance.now();
      const p = this.canvas.requestPointerLock?.({ unadjustedMovement: true });
      p?.catch?.(() => { try { this.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch (e) { /* */ } });
    } catch (e) { try { this.canvas.requestPointerLock?.(); } catch (e2) { /* */ } }
  }
  exitLock() { if (this.touch) return; if (document.pointerLockElement) document.exitPointerLock(); }
  down(a) { return (BIND[a] || [a]).some((k) => this.keys.has(k)); }
  pressed(a) { return (BIND[a] || [a]).some((k) => this.just.has(k)); }
  /** タッチ: キー / マウスボタンのコードを押す・離す (keydown / keyup と同じ効果。BIND の割り当て変更にも追従) */
  vdown(code) { if (!code || this.keys.has(code)) return; this.just.add(code); this.keys.add(code); }
  vup(code) { if (code) this.keys.delete(code); }
  /** タッチ: 視点移動 (マウスの移動量と同じ単位) */
  addLook(dx, dy) { this.mdx += dx; this.mdy += dy; }
  axis() {
    if (this.stick && (this.stick.x || this.stick.y)) return { x: this.stick.x, y: this.stick.y };
    return { x: (this.down('moveR') ? 1 : 0) - (this.down('moveL') ? 1 : 0), y: (this.down('moveF') ? 1 : 0) - (this.down('moveB') ? 1 : 0) };
  }
  consumeMouse() { const d = { dx: this.mdx, dy: this.mdy }; this.mdx = this.mdy = 0; return d; }
  clearMouseButtons() { this.keys.delete('Mouse0'); this.keys.delete('Mouse2'); }
  endFrame() { this.just.clear(); }
}

// Live binding table (mutated in place by src/settings.js for user key rebinding).
export { BIND };
