// In-raid inventory "virtual cursor".
// A browser can't move the real mouse cursor, so while the raid inventory is open the pointer stays locked
// and a drawn cursor (starting at the screen centre every time) is moved with the raw mouse deltas.
// Real mouse events are swallowed and re-dispatched as synthetic pointer / mouse events at the virtual
// position, so the inventory UI (hover, click, drag, right-click menu, double-click, wheel) works unchanged.
const BLOCK = ['pointermove', 'mousemove', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'auxclick', 'dblclick', 'contextmenu', 'wheel'];

export class VCursor {
  constructor() {
    this.active = false;
    this.x = 0; this.y = 0;
    this.hover = null; this.downEl = null; this.buttons = 0;
    this.lastClick = { t: 0, x: 0, y: 0 };
    this.el = document.createElement('div');
    this.el.className = 'gz-vcursor';
    this.el.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:100000;pointer-events:none;display:none';
    this.el.innerHTML = '<svg width="20" height="22" viewBox="0 0 20 22" style="position:absolute;left:-1px;top:-1px;filter:drop-shadow(0 1px 1px rgba(0,0,0,.6))"><path d="M1 1 L1 17 L5.2 13.2 L8.2 20 L11 18.8 L8.1 12.2 L13.8 12.2 Z" fill="#f2efe4" stroke="#111" stroke-width="1.2" stroke-linejoin="round"/></svg>';
    document.body.appendChild(this.el);
    this.onEv = (e) => this.handle(e);
    document.addEventListener('pointerlockchange', () => { if (this.active && !document.pointerLockElement) this.stop(); });
  }

  /** Start at the screen centre. Returns false when the pointer isn't locked (real cursor is used then). */
  start() {
    if (!document.pointerLockElement) return false;
    if (this.active) this.stop();
    this.active = true;
    this.x = Math.round(window.innerWidth / 2); this.y = Math.round(window.innerHeight / 2);
    this.hover = null; this.downEl = null; this.buttons = 0;
    for (const t of BLOCK) window.addEventListener(t, this.onEv, { capture: true, passive: false });
    this.el.style.display = 'block';
    this.place();
    requestAnimationFrame(() => this.active && this.move(0, 0));   // hover whatever sits at the centre once the UI is drawn
    return true;
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    for (const t of BLOCK) window.removeEventListener(t, this.onEv, { capture: true });
    this.el.style.display = 'none';
    if (this.hover) this.fire(this.hover, 'pointerout', 0, 0), this.fire(this.hover, 'pointerleave', 0, 0);
    this.hover = null;
  }

  place() { this.el.style.transform = `translate(${this.x}px, ${this.y}px)`; }

  target() {
    const e = document.elementFromPoint(this.x, this.y);
    return e || document.body;
  }

  fire(el, type, dx = 0, dy = 0, button = 0, extra = {}) {
    const o = { bubbles: true, cancelable: true, composed: true, clientX: this.x, clientY: this.y, screenX: this.x, screenY: this.y,
      movementX: dx, movementY: dy, button, buttons: this.buttons, view: window, ...extra };
    const ev = type.startsWith('pointer') ? new PointerEvent(type, { ...o, pointerId: 1, pointerType: 'mouse', isPrimary: true })
      : type === 'wheel' ? new WheelEvent(type, o) : new MouseEvent(type, o);
    ev.__gzV = true;
    el.dispatchEvent(ev);
    return ev;
  }

  move(dx, dy) {
    this.x = Math.max(0, Math.min(window.innerWidth - 2, this.x + dx));
    this.y = Math.max(0, Math.min(window.innerHeight - 2, this.y + dy));
    this.place();
    const t = this.target();
    if (t !== this.hover) {
      if (this.hover) { this.fire(this.hover, 'pointerout', 0, 0, 0, { relatedTarget: t }); this.fire(this.hover, 'mouseout', 0, 0, 0, { relatedTarget: t }); }
      const prev = this.hover; this.hover = t;
      this.fire(t, 'pointerover', 0, 0, 0, { relatedTarget: prev }); this.fire(t, 'mouseover', 0, 0, 0, { relatedTarget: prev });
    }
    this.fire(t, 'pointermove', dx, dy); this.fire(t, 'mousemove', dx, dy);
  }

  handle(e) {
    if (e.__gzV || (!e.isTrusted && !e.__gzW)) return;   // our own synthetic events pass through
    e.stopImmediatePropagation();
    if (e.type !== 'wheel') e.preventDefault();
    const bit = (b) => (b === 0 ? 1 : b === 2 ? 2 : b === 1 ? 4 : 0);
    switch (e.type) {
      case 'pointermove': {
        const dx = e.movementX || 0, dy = e.movementY || 0;
        if (Math.abs(dx) > 300 || Math.abs(dy) > 300) return;   // Windows bogus jumps
        this.move(dx, dy);
        break;
      }
      case 'pointerdown': {
        const t = this.target();
        this.buttons |= bit(e.button);
        this.downEl = t;
        this.fire(t, 'pointerdown', 0, 0, e.button); this.fire(t, 'mousedown', 0, 0, e.button);
        break;
      }
      case 'pointerup': {
        const t = this.target();
        this.buttons &= ~bit(e.button);
        this.fire(t, 'pointerup', 0, 0, e.button); this.fire(t, 'mouseup', 0, 0, e.button);
        if (e.button === 0 && this.downEl && (this.downEl === t || this.downEl.contains(t) || t.contains(this.downEl))) {
          this.fire(t, 'click', 0, 0, 0);
          const now = performance.now(), L = this.lastClick;
          if (now - L.t < 500 && Math.hypot(this.x - L.x, this.y - L.y) < 10) { this.fire(t, 'dblclick', 0, 0, 0); L.t = 0; }
          else { L.t = now; L.x = this.x; L.y = this.y; }
        } else if (e.button === 2) this.fire(t, 'contextmenu', 0, 0, 2);
        this.downEl = null;
        break;
      }
      case 'wheel': {   // scroll the nearest scrollable box under the virtual cursor
        e.preventDefault();
        let n = this.target();
        while (n && n !== document.body) {
          const cs = getComputedStyle(n);
          if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) { n.scrollTop += e.deltaY; break; }
          n = n.parentElement;
        }
        break;
      }
      default: break;   // mousemove / mousedown / mouseup / click / contextmenu from the real pointer: swallowed
    }
  }
}
