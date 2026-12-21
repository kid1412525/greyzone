// ============================================================
// GREYZONE — HUD minimap (ミニマップ).
// A small round map in the top-left corner showing ~60 m around the player: buildings / roads /
// water (the static layer of src/map.js, rendered once per raid into an offscreen canvas at high
// resolution), extracts, airdrops, squadmates, map pins and the player's own arrow.
// Enemies are deliberately never shown. Data only: world.mapView + physics boxes — no per-map code.
// Underground maps (mapView.underground): while the player is below ground the underground layer is shown.
// Settings (src/settings.js): mmOn, mmSize ('s'|'m'|'l'), mmRotate (true = heading up, false = north up), mmOpacity.
// Redrawn ~20x/s (no per-frame allocation); rotation is applied through the canvas transform.
// ============================================================
import './ui/minimap.css';
import { HALF } from './world.js';
import { prefs } from './settings.js';
import { PIN_COL } from './map.js';

const RANGE = 60;                       // metres from the centre to the rim
const SIZES = { s: 156, m: 208, l: 268 };   // css px (raised: player asked for a bigger minimap)
const TICK = 1 / 20;
const UG_Y = -2;                        // player feet below this = underground layer
const OFF_PPM = 3.5;                    // offscreen resolution (px per metre)
const TAU = Math.PI * 2;

export class Minimap {
  constructor(game) {
    this.game = game;
    this.acc = 1;
    this.shown = false;
    this.css = 0; this.dpr = 1;
    this.el = document.createElement('div');
    this.el.id = 'gz-minimap';
    this.el.innerHTML = '<canvas></canvas>';
    (game.hud?.root || document.body).appendChild(this.el);
    this.cv = this.el.firstChild;
    this.c = this.cv.getContext('2d');
    this.build();
    this.applyPrefs();
  }

  destroy() { this.el.remove(); document.body.classList.remove('gz-mm-on'); this.surf = this.under = null; }

  /** Offscreen static layers from the map data (world.mapView / physics boxes). */
  build() {
    const g = this.game, W = g.world, V = W.mapView;
    const E = (W.half || HALF) + 8;
    const sz = Math.min(1400, Math.round(E * 2 * OFF_PPM));
    this.E = E; this.ppm = sz / (E * 2);
    const mk = () => { const cv = document.createElement('canvas'); cv.width = cv.height = sz; return cv; };
    const mv = Object.create(g.map);   // MapView drawing helpers on a private canvas (same trick as routeImage)
    mv.size = sz; mv.dpr = 1; mv.ext = E; mv.mini = true; mv._rects = [];
    mv.label = () => {};
    const wx = (x) => (x + E) * this.ppm;
    this.surf = mk(); mv.cs = this.surf;
    try { g.map.drawStatic.call(mv); } catch (e) { console.warn('[minimap] static', e); }
    try { V?.drawExtra?.(this.surf.getContext('2d'), mv, g); } catch (e) { /* map specific markers are optional */ }
    this.under = null;
    if (V?.underground) {
      this.under = mk();
      const c = this.under.getContext('2d');
      c.fillStyle = '#12171b'; c.fillRect(0, 0, sz, sz);
      c.fillStyle = '#7fa3b8';
      for (const b of g.phys.boxes) if (b.y1 <= 0.1 && b.y1 - b.y0 > 1.6) c.fillRect(wx(b.x0), wx(b.z0), Math.max(1, wx(b.x1) - wx(b.x0)), Math.max(1, wx(b.z1) - wx(b.z0)));
      c.strokeStyle = 'rgba(120,170,200,0.45)'; c.lineWidth = 2; c.strokeRect(wx(-(W.half || HALF)), wx(-(W.half || HALF)), wx(W.half || HALF) - wx(-(W.half || HALF)), wx(W.half || HALF) - wx(-(W.half || HALF)));
    }
  }

  applyPrefs() {
    const css = SIZES[prefs.mmSize] || SIZES.m, dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.opa = Math.min(1, Math.max(0.3, +prefs.mmOpacity || 0.85));
    this.el.style.opacity = this.opa;
    if (css !== this.css || dpr !== this.dpr) {
      this.css = css; this.dpr = dpr;
      this.cv.width = this.cv.height = Math.round(css * dpr);
      this.el.style.setProperty('--mm', css + 'px');
      document.body.style.setProperty('--gz-mm-h', css + 'px');
      this.acc = 1;
    }
    this._pk = prefs.mmSize + prefs.mmOpacity;
  }

  visible() {
    const g = this.game;
    return !!prefs.mmOn && g.state === 'raid' && !g.rangeMode && !g.map?.open && !g.inv?.isOpen
      && !(g.dyingT > 0) && !g.killcam?.on && !this._pause.classList.contains('show');
  }

  update(dt) {
    const g = this.game;
    if (!this._pause) this._pause = document.getElementById('pause') || document.createElement('div');
    const on = this.visible();
    if (on !== this.shown) {
      this.shown = on;
      this.el.style.display = on ? 'block' : 'none';
      document.body.classList.toggle('gz-mm-on', on);
      this.acc = 1;
    }
    if (!on) return;
    if (this._pk !== prefs.mmSize + prefs.mmOpacity) this.applyPrefs();
    this.acc += dt;
    if (this.acc < TICK) return;
    this.acc = 0;
    this.draw(g, g.player);
  }

  draw(g, P) {
    const c = this.c, S = this.cv.width, R = S / 2, k = R / RANGE;   // k: canvas px per metre
    const V = g.world.mapView, ug = !!(this.under && P.pos.y < UG_Y);
    const rot = prefs.mmRotate === false ? 0 : P.yaw, cr = Math.cos(rot), sr = Math.sin(rot);
    const px = P.pos.x, pz = P.pos.z;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = ug ? '#12171b' : '#1d1f1a'; c.fillRect(0, 0, S, S);
    // static layer: world → canvas through translate / rotate / scale (no per-frame allocation)
    const q = k / this.ppm;
    c.setTransform(cr * q, sr * q, -sr * q, cr * q, R, R);
    c.translate(-(px + this.E) * this.ppm, -(pz + this.E) * this.ppm);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low';
    c.drawImage(ug ? this.under : this.surf, 0, 0);
    c.setTransform(1, 0, 0, 1, 0, 0);
    // dynamic markers (screen space)
    const u = S / 168;   // marker scale
    const rim = R - 7 * u;
    const place = (x, z, clamp) => {   // → this._x / this._y, returns false when hidden
      const dx = x - px, dz = z - pz;
      let sx = (dx * cr - dz * sr) * k, sy = (dx * sr + dz * cr) * k;
      const d = Math.hypot(sx, sy);
      if (d > rim) { if (!clamp) return false; sx *= rim / d; sy *= rim / d; this._edge = true; } else this._edge = false;
      this._x = R + sx; this._y = R + sy;
      return true;
    };
    // pins (map.js)
    for (const pin of g.map?.pins || []) {
      if (!place(pin.x, pin.z, true)) continue;
      const col = PIN_COL[pin.n - 1] || '#fff';
      c.fillStyle = col; c.strokeStyle = '#000'; c.lineWidth = 1.2 * u;
      c.beginPath(); c.arc(this._x, this._y, (this._edge ? 3 : 4.2) * u, 0, TAU); c.fill(); c.stroke();
    }
    // extracts (open: green, closed / conditional: grey ring)
    for (const e of g.extracts || []) {
      if (!place(e.x, e.z, true)) continue;
      const x = this._x, y = this._y, a = this._edge ? 0.7 : 1;
      if (e.open) {
        const pulse = 5 + Math.sin(g.time * 4) * 1.2;
        c.strokeStyle = `rgba(143,191,95,${0.9 * a})`; c.lineWidth = 1.6 * u;
        c.beginPath(); c.arc(x, y, pulse * u, 0, TAU); c.stroke();
        c.fillStyle = `rgba(143,191,95,${a})`; c.beginPath(); c.arc(x, y, 2.6 * u, 0, TAU); c.fill();
      } else {
        c.strokeStyle = `rgba(170,170,160,${0.8 * a})`; c.lineWidth = 1.3 * u;
        c.beginPath(); c.arc(x, y, 4.5 * u, 0, TAU); c.stroke();
      }
    }
    // airdrops (src/airdrop.js)
    for (const a of g.airdrop?.list || []) {
      if (!a.lz || a.state === 'none' || a.state === 'scheduled') continue;
      if (!place(a.lz.x, a.lz.z, true)) continue;
      const x = this._x, y = this._y, s = 4 * u, r = s + 3 + Math.sin(g.time * 5) * 1.2 * u;
      c.strokeStyle = 'rgba(230,90,60,0.85)'; c.lineWidth = 1.4 * u; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
      c.fillStyle = '#e0603e'; c.fillRect(x - s, y - s, s * 2, s * 2);
      c.strokeStyle = '#1a1a1a'; c.lineWidth = 1 * u; c.strokeRect(x - s, y - s, s * 2, s * 2);
    }
    // squadmates (src/squad.js) — only those on the same layer
    for (const m of g.squad?.members || []) {
      const b = m.bot;
      if (!b?.alive || !place(b.pos.x, b.pos.z, false)) continue;
      if (this.under && (b.pos.y < UG_Y) !== ug) continue;
      c.fillStyle = '#6fb0ff'; c.strokeStyle = '#000'; c.lineWidth = 1.2 * u;
      c.beginPath(); c.arc(this._x, this._y, 3.6 * u, 0, TAU); c.fill(); c.stroke();
    }
    // view cone + player arrow
    const ang = rot - P.yaw;   // screen-space heading (0 = up)
    c.fillStyle = 'rgba(240,191,92,0.16)';
    c.beginPath(); c.moveTo(R, R); c.arc(R, R, 34 * u, ang - Math.PI / 2 - 0.55, ang - Math.PI / 2 + 0.55); c.closePath(); c.fill();
    c.save(); c.translate(R, R); c.rotate(ang);
    c.fillStyle = '#f0bf5c'; c.strokeStyle = '#000'; c.lineWidth = 1.2 * u;
    c.beginPath(); c.moveTo(0, -7 * u); c.lineTo(4.6 * u, 5.5 * u); c.lineTo(0, 2.4 * u); c.lineTo(-4.6 * u, 5.5 * u); c.closePath(); c.fill(); c.stroke();
    c.restore();
    // north mark on the rim
    const nx = R + sr * (R - 10 * u), ny = R - cr * (R - 10 * u);
    c.font = `700 ${Math.round(11 * u)}px "Bahnschrift", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.arc(nx, ny, 7 * u, 0, TAU); c.fill();
    c.fillStyle = '#d9a441'; c.fillText('N', nx, ny + 0.5 * u);
    if (ug) { c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.font = `600 ${Math.round(10 * u)}px "Hiragino Kaku Gothic ProN", sans-serif`; c.fillStyle = '#9cc8e0'; c.fillText('地下', R - 12 * u, S - 14 * u); }
  }
}
