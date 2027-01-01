// Full-screen tactical map (toggle with M during a raid).
import { HALF } from './world.js';
import { HILLS, RAVINE } from './terrain.js';

const EXT = HALF + 8;            // world half-extent shown on the map
const AREAS = [
  ['中央倉庫', -2, 6], ['事務所棟', 92, -88], ['コンテナヤード', -104, 22], ['軍駐屯地', -112, -112],
  ['北検問所', 0, -150], ['ガレージ街', 108, 22], ['給油所', 104, 104], ['貨物駅', -96, 128],
  ['燃料タンク群', 22, 118], ['無線塔', 128, 142], ['東の丘', 55, -15], ['南西の丘', -50, -86], ['涸れ沢', 150, -115],
  ['B棟仮置場', 26, -45], ['貸倉庫', -68, -29], ['変電所', 110, -22], ['信号所', -148, 126], ['貨物上屋', -69, 96],
];
const ROADS = [[-5, -HALF, 5, HALF], [-HALF, 56, HALF, 64], [-HALF, -48, -5, -40], [5, -64, HALF, -56]];

export const PIN_COL = ['#5ad1ff', '#ff8ad8', '#ffe066'];   // マップピン 1 / 2 / 3

/** Safe behind a locked door: a red diamond with a keyhole, so that it is not taken for one that stands open to everybody (yellow square). */
export function safeInRoom(c, x, y, u) {
  const r = 8 * u, col = '#ff7a50', dia = (q) => { c.beginPath(); c.moveTo(x, y - q); c.lineTo(x + q, y); c.lineTo(x, y + q); c.lineTo(x - q, y); c.closePath(); };
  c.fillStyle = 'rgba(0,0,0,0.85)'; dia(r + 1.6 * u); c.fill(); c.fillStyle = 'rgba(255,122,80,0.28)'; dia(r); c.fill(); c.strokeStyle = col; c.lineWidth = 1.7 * u; dia(r); c.stroke();
  c.fillStyle = '#ffe2d4'; c.beginPath(); c.arc(x, y - 1.2 * u, 1.9 * u, 0, Math.PI * 2); c.fill(); c.fillRect(x - 0.9 * u, y - 0.6 * u, 1.8 * u, 4 * u);
}

export class MapView {
  constructor(game) {
    this.game = game;
    this.open = false;
    this.el = document.createElement('div');
    this.el.id = 'map';
    this.el.innerHTML = `
      <div class="m-frame">
        <div class="m-head"><b>区域地図</b><em>LOGISTICS ZONE 7 — TACTICAL MAP</em><span class="m-close">[M] 閉じる</span></div>
        <div class="m-body"><canvas class="m-static"></canvas><canvas class="m-dyn"></canvas></div>
        <div class="m-legend">
          <span><i class="lg-you"></i>現在地</span><span><i class="lg-ex"></i>脱出地点</span><span><i class="lg-sp"></i>降下地点</span>
          <span><i class="lg-bd"></i>建物</span><span><i class="lg-rd"></i>道路</span><span><i class="lg-lock"></i>施錠扉</span><span><i class="lg-safe"></i>金庫</span><span><i class="lg-ksafe"></i>鍵部屋の金庫（鍵が必要）</span><span class="m-grid-note">1マス = 50m</span>
        </div>
      </div>`;
    document.body.appendChild(this.el);
    this.cs = this.el.querySelector('.m-static');
    this.cd = this.el.querySelector('.m-dyn');
    this.size = 0;
    this.acc = 0;
    this.pins = [];   // マップピン: { x, z, n } (max 3) — shown on the map and the compass
    window.addEventListener('resize', () => { if (this.open) this.layout(); });
    this.cd.addEventListener('mousedown', (e) => this.onPinClick(e));
    this.cd.addEventListener('contextmenu', (e) => e.preventDefault());
    const lg = this.el.querySelector('.m-legend');
    if (lg) lg.insertAdjacentHTML('beforeend', '<span class="m-pin-note"><i class="lg-pin"></i>クリック: ピンを置く／外す（3本まで）・右クリック: 全部消す</span>');
  }

  // world → canvas px (north = -Z at the top)
  wx(x) { const E = this.ext || EXT; return ((x + E) / (E * 2)) * this.size; }
  wz(z) { const E = this.ext || EXT; return ((z + E) / (E * 2)) * this.size; }

  layout() {
    const s = Math.floor(Math.min(window.innerHeight - 150, window.innerWidth - 80));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = this.game.world;
    if (s === this.size && this.dpr === dpr && this.drawnFor === W) return;
    this.size = s; this.dpr = dpr; this.drawnFor = W;
    this.ext = (W.half || HALF) + 8;   // per-map extent (src/maps/)
    const hd = this.el.querySelector('.m-head em');
    if (hd) hd.textContent = W.mapView?.title || 'LOGISTICS ZONE 7 — TACTICAL MAP';
    for (const c of [this.cs, this.cd]) { c.width = s * dpr; c.height = s * dpr; c.style.width = c.style.height = s + 'px'; }
    this.drawStatic();
  }

  drawStatic() {
    const c = this.cs.getContext('2d'), s = this.size;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // terrain
    c.fillStyle = '#2a2d25'; c.fillRect(0, 0, s, s);
    const V = this.game.world.mapView, H = this.game.world.half || HALF;   // V: map-specific data (src/maps/*.js)
    const inside = [this.wx(-H), this.wz(-H), this.wx(H) - this.wx(-H), this.wz(H) - this.wz(-H)];
    c.fillStyle = '#353a2e'; c.fillRect(...inside);
    // terrain: hills (contour rings) and the creek
    if (!V) for (const [hx, hz, hr, hh] of HILLS) {
      const px = this.wx(hx), pz = this.wz(hz), pr = this.wx(hr) - this.wx(0);
      const gr = c.createRadialGradient(px, pz, 0, px, pz, pr);
      gr.addColorStop(0, 'rgba(120,140,90,0.55)'); gr.addColorStop(1, 'rgba(120,140,90,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(px, pz, pr, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(160,175,120,0.35)'; c.lineWidth = 1;
      for (const f of [0.35, 0.65, 0.9]) { c.beginPath(); c.arc(px, pz, pr * f, 0, Math.PI * 2); c.stroke(); }
    }
    if (!V) {
    c.strokeStyle = 'rgba(60,85,90,0.9)'; c.lineWidth = Math.max(3, (this.wx(RAVINE.w) - this.wx(0)) * 1.1); c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); RAVINE.pts.forEach(([x, z], i) => (i ? c.lineTo(this.wx(x), this.wz(z)) : c.moveTo(this.wx(x), this.wz(z)))); c.stroke();
    c.strokeStyle = 'rgba(90,130,140,0.9)'; c.lineWidth = Math.max(1.5, c.lineWidth * 0.35);
    c.beginPath(); RAVINE.pts.forEach(([x, z], i) => (i ? c.lineTo(this.wx(x), this.wz(z)) : c.moveTo(this.wx(x), this.wz(z)))); c.stroke();
    }
    c.lineCap = 'butt';
    // roads
    c.fillStyle = '#4a4a46';
    for (const [x0, z0, x1, z1] of V ? V.roads : ROADS) c.fillRect(this.wx(x0), this.wz(z0), this.wx(x1) - this.wx(x0), this.wz(z1) - this.wz(z0));
    V?.drawBase?.(c, this);   // map-specific ground layer (relief, water…: src/maps/dam.js)
    // collision boxes: roofs / floors (high) first, then walls & props
    const ug = (b) => V?.underground && b.y1 <= 0.1;   // below-ground boxes: own faint layer
    if (V?.underground) { c.fillStyle = 'rgba(110,150,175,0.35)'; for (const b of this.game.phys.boxes) if (ug(b) && b.y1 - b.y0 > 1.6) c.fillRect(this.wx(b.x0), this.wz(b.z0), Math.max(1, this.wx(b.x1) - this.wx(b.x0)), Math.max(1, this.wz(b.z1) - this.wz(b.z0))); }
    const boxes = this.game.phys.boxes.filter((b) => !ug(b));
    const rect = (b) => [this.wx(b.x0), this.wz(b.z0), Math.max(1, this.wx(b.x1) - this.wx(b.x0)), Math.max(1, this.wz(b.z1) - this.wz(b.z0))];
    c.fillStyle = '#5b5e55';
    for (const b of boxes) if (b.y0 > 2 && (b.x1 - b.x0) * (b.z1 - b.z0) > 6) c.fillRect(...rect(b));
    c.fillStyle = '#6c6f63';
    for (const b of boxes) if (b.y0 > 0.5 && b.y0 <= 2 && b.y1 - b.y0 < 0.6 && (b.x1 - b.x0) * (b.z1 - b.z0) > 6) c.fillRect(...rect(b)); // platforms / mezzanines
    c.fillStyle = '#7d7f72';
    for (const b of boxes) if (b.y0 < 1 && b.y1 > 0.5 && b.y1 - b.y0 <= 1.6 && (b.x1 - b.x0) * (b.z1 - b.z0) < 40) c.fillRect(...rect(b));   // low cover
    c.fillStyle = '#16171a';
    for (const b of boxes) if (b.y0 < 1.5 && b.y1 - b.y0 > 1.6) c.fillRect(...rect(b));                                                   // walls / tall
    // grid 50m
    c.strokeStyle = 'rgba(220,215,190,0.08)'; c.lineWidth = 1;
    c.font = '10px "Bahnschrift", sans-serif'; c.fillStyle = 'rgba(220,215,190,0.35)';
    const cols = 'ABCDEFG';
    const GR = V?.grid || { start: -175, step: 50, count: 7 };
    for (let i = 0; !this.mini && i <= GR.count; i++) {   // this.mini: HUD minimap build (src/minimap.js) — no grid / compass / labels
      const v = GR.start + i * GR.step;
      const px = this.wx(v), pz = this.wz(v);
      c.beginPath(); c.moveTo(px, 0); c.lineTo(px, s); c.stroke();
      c.beginPath(); c.moveTo(0, pz); c.lineTo(s, pz); c.stroke();
      if (i < GR.count) { c.fillText(cols[i], px + 4, 12); c.fillText(String(i + 1), 4, pz + 14); }
    }
    // perimeter
    c.strokeStyle = 'rgba(200,190,150,0.55)'; c.lineWidth = 2; c.setLineDash([6, 4]);
    c.strokeRect(...inside); c.setLineDash([]);
    // compass
    c.fillStyle = '#d9a441'; c.font = 'bold 15px "Bahnschrift", sans-serif'; c.textAlign = 'center';
    if (!this.mini) c.fillText('N ▲', s - 30, 22);
    // area labels
    c.font = '600 12px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    this._rects = this.mini ? [] : this._iconRects();   // names step aside for the locks / safes / extracts drawn on top
    const icons = this._rects.length, names = [];
    for (const [name, x, z] of this.mini ? [] : V ? V.areas : AREAS) {
      const [px, pz] = this._place(c, name, this.wx(x), this.wz(z));
      c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.75)'; c.strokeText(name, px, pz);
      c.fillStyle = '#e6e2d6'; c.fillText(name, px, pz);
      names.push([name, px, pz]);
    }
    c.textAlign = 'left';
    this._srects = this._rects.slice(icons);   // area names: dynamic labels avoid them
    this._names = names;
  }

  /** Boxes of the fixed icons (extracts, locks, safes, generator): every label is placed around them. */
  _iconRects() {
    const g = this.game, out = [];
    if (g.state !== 'raid') return out;
    const add = (x, z, r) => out.push({ x: this.wx(x) - r, y: this.wz(z) - r, w: r * 2, h: r * 2 });
    for (const e of g.extracts || []) add(e.x, e.z, 8);
    for (const d of g.doors?.list || []) if (d.center) add(d.center.x, d.center.z, 9);
    for (const k of g.containers?.list || []) if (k.type === 'safe') add(k.pos.x, k.pos.z, 6);
    if (g.xrules?.gen) add(g.xrules.gen.x, g.xrules.gen.z, 8);
    return out;
  }

  /**
   * Label de-collision: keep the text inside the map and, if it would overlap a label already
   * drawn this frame (or a static area name / icon), nudge it up/down to the nearest free row
   * (nothing free: the row with the least overlap).
   * Draw order = priority (extracts first, then markers).
   */
  _place(c, t, x, y) {
    const w = c.measureText(t).width, h = (parseInt((c.font.match(/(\d+)px/) || [])[1], 10) || 12) + 3;
    const al = c.textAlign, s = this.size;
    let x0 = al === 'right' || al === 'end' ? x - w : al === 'center' ? x - w / 2 : x;
    if (x0 < 2) { x += 2 - x0; x0 = 2; }
    if (x0 + w > s - 2) { x -= x0 + w - (s - 2); x0 = s - 2 - w; }
    const R = this._rects || (this._rects = []);
    const top = (yy) => yy - h + 4;
    const over = (yy) => (top(yy) < 0 || yy > s ? 1e9 : R.reduce((a, r) => a + Math.max(0, Math.min(x0 + w, r.x + r.w) - Math.max(x0, r.x)) * Math.max(0, Math.min(top(yy) + h, r.y + r.h) - Math.max(top(yy), r.y)), 0));
    let best = 0, least = Infinity, bx = 0;
    const rows = (dx) => { for (const dy of [0, -h, h, -2 * h, 2 * h, -3 * h, 3 * h]) { const o = over(y + dy); if (o < least) { least = o; best = dy; bx = dx; if (!o) break; } } };
    rows(0);
    if (least > 0 && al !== 'center') { const side = al === 'right' || al === 'end' ? w + 16 : -(w + 16), from = x0; x0 = from + side; if (x0 >= 2 && x0 + w <= s - 2) rows(side); x0 = from + bx; }   // crowded: try the other side of the icon
    x += bx; y += best;
    R.push({ x: x0 - 1, y: top(y), w: w + 2, h });
    return [x, y];
  }

  toggle(v = !this.open) {
    if (v === this.open) return;
    this.open = v;
    this.el.classList.toggle('show', v);
    const g = this.game;
    if (v) {
      this.layout(); this.drawDynamic(); g.audio.sfx('uiClick');
      if (g.state === 'raid' && !g.inv?.isOpen) { g.input?.clearMouseButtons?.(); this._vc = !!g.vcursor?.start(); }   // drawn cursor for placing pins (src/ui/vcursor.js)
    } else if (this._vc) {
      this._vc = false;
      if (!g.inv?.isOpen) { g.vcursor?.stop(); g.input?.clearMouseButtons?.(); }
    }
  }

  /** リザルトの移動経路: static map + the route walked, kills, spawn and where the raid ended → JPEG data URL. */
  routeImage({ trail = [], loot = [], kills = [], spawn = null, end = null, status = 'survived' } = {}, S = 560) {
    const keep = { cs: this.cs, size: this.size, dpr: this.dpr, ext: this.ext, _srects: this._srects, _rects: this._rects };
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    try {
      this.cs = cv; this.size = S; this.dpr = 1; this.ext = (this.game.world.half || HALF) + 8;
      this.drawStatic();
      const c = cv.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (trail.length > 1) {   // route: dark outline + amber line
        for (const [w, col] of [[5, 'rgba(0,0,0,0.6)'], [2.4, '#f0bf5c']]) {
          c.strokeStyle = col; c.lineWidth = w; c.lineJoin = c.lineCap = 'round';
          c.beginPath(); trail.forEach((p, i) => p && (i && trail[i - 1] ? c.lineTo(this.wx(p[0]), this.wz(p[1])) : c.moveTo(this.wx(p[0]), this.wz(p[1])))); c.stroke();   // null = 記録のない区間（線を引かない）
        }
      }
      if (spawn) {   // drop-in point
        const x = this.wx(spawn.x), y = this.wz(spawn.z);
        c.fillStyle = '#8fb8d9'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(x, y, 6, 0, Math.PI * 2); c.fill(); c.stroke();
      }
      for (const l of loot) {   // 高額品を手にした場所: 黄色の◆
        const x = this.wx(l.x), y = this.wz(l.z);
        c.fillStyle = '#ffe066'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x + 6, y); c.lineTo(x, y + 7); c.lineTo(x - 6, y); c.closePath(); c.fill(); c.stroke();
      }
      for (const k of kills) {   // kills: red X (gold for headshots)
        const x = this.wx(k.x), y = this.wz(k.z);
        c.strokeStyle = '#000'; c.lineWidth = 4.5; c.beginPath(); c.moveTo(x - 5, y - 5); c.lineTo(x + 5, y + 5); c.moveTo(x + 5, y - 5); c.lineTo(x - 5, y + 5); c.stroke();
        c.strokeStyle = k.head ? '#f5c860' : '#ff5a4a'; c.lineWidth = 2.4; c.stroke();
      }
      if (end) {   // extracted: green ring / died or MIA: red skull-ish marker
        const x = this.wx(end.x), y = this.wz(end.z), ok = status === 'survived';
        c.fillStyle = ok ? '#8fbf5f' : '#e04a3a'; c.strokeStyle = '#000'; c.lineWidth = 2;
        if (ok) { c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.fill(); c.stroke(); }
        else { c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 9, y); c.lineTo(x, y + 9); c.lineTo(x - 9, y); c.closePath(); c.fill(); c.stroke(); }
      }
      return cv.toDataURL('image/jpeg', 0.86);
    } catch (e) { console.warn('[routeImage]', e); return null; }
    finally { Object.assign(this, keep); }
  }

  /** canvas px → world x/z */
  px2w(px, py) { const E = this.ext || EXT; return [px / this.size * E * 2 - E, py / this.size * E * 2 - E]; }

  /** Left click: add a pin (or remove the one under the cursor); right click: clear all. */
  onPinClick(e) {
    if (!this.open || !this.size) return;
    e.preventDefault();
    if (e.button === 2) { if (this.pins.length) { this.pins = []; this.game.audio.sfx('uiClick'); this.drawDynamic(); } return; }
    if (e.button !== 0) return;
    const r = this.cd.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    if (px < 0 || py < 0 || px > r.width || py > r.height) return;
    const hit = this.pins.findIndex((p) => Math.hypot(this.wx(p.x) - px, this.wz(p.z) - py) < 12);
    if (hit >= 0) this.pins.splice(hit, 1);
    else {
      const [x, z] = this.px2w(px, py);
      if (this.pins.length >= 3) this.pins.shift();
      const used = new Set(this.pins.map((p) => p.n));
      this.pins.push({ x, z, n: [1, 2, 3].find((n) => !used.has(n)) });
    }
    this.game.audio.sfx('uiClick');
    this.drawDynamic();
  }

  update(dt) {
    if (!this.open) return;
    this.acc += dt;
    if (this.acc > 0.1) { this.acc = 0; this.drawDynamic(); }
  }

  drawDynamic() {
    const g = this.game, P = g.player, c = this.cd.getContext('2d'), s = this.size;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, s, s);
    this._rects = [...(this._srects || []), ...this._iconRects()];
    this._rects.push({ x: this.wx(P.pos.x) - 12, y: this.wz(P.pos.z) - 12, w: 24, h: 24 });   // nothing is written over the player's own arrow
    this._queue = [];   // labels are drawn after every icon, so no icon covers a name
    c.font = '600 12px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    // spawn point
    if (g.spawnPoint) {
      const x = this.wx(g.spawnPoint.x), y = this.wz(g.spawnPoint.z);
      c.strokeStyle = '#8fb8d9'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x - 5, y - 5); c.lineTo(x + 5, y + 5); c.moveTo(x + 5, y - 5); c.lineTo(x - 5, y + 5); c.stroke();
      this.label(c, '降下地点', x + 8, y + 4, '#8fb8d9');
    }
    // extracts
    for (const e of g.extracts || []) {
      if (!e.open) {   // conditional extract (power / paid): grey ring + condition
        const x = this.wx(e.x), y = this.wz(e.z);
        c.strokeStyle = 'rgba(170,170,160,0.8)'; c.lineWidth = 1.5; c.setLineDash([3, 3]);
        c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
        if (e.stack) { c.textAlign = 'center'; this.label(c, e.name, x, y + 22, '#b4b2a8'); this.label(c, e.lockLabel || '閉鎖', x, y + 37, '#b4b2a8'); c.textAlign = 'left'; continue; }      // on the shore: written over the water, not over the buildings
        const tx = x > s * 0.7 ? x - 12 : x + 12;
        c.textAlign = x > s * 0.7 ? 'right' : 'left';
        this.label(c, `${e.name}（${e.lockLabel || '閉鎖'}）`, tx, y + (y < 20 ? 16 : 4), '#b4b2a8');
        c.textAlign = 'left';
        continue;
      }
      const x = this.wx(e.x), y = this.wz(e.z);
      const pulse = 7 + Math.sin(g.time * 4) * 2;
      c.strokeStyle = 'rgba(143,191,95,0.9)'; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, pulse, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#8fbf5f'; c.beginPath(); c.arc(x, y, 3.5, 0, Math.PI * 2); c.fill();
      const d = Math.round(Math.hypot(e.x - P.pos.x, e.z - P.pos.z));
      const tx = x > s * 0.7 ? x - 12 : x + 12;
      c.textAlign = x > s * 0.7 ? 'right' : 'left';
      this.label(c, `${e.name}  ${d}m`, tx, y + (y < 20 ? 16 : 4), '#b8e08a');
      c.textAlign = 'left';
    }
    // safes (金庫): always shown; green once opened (開封済), dimmed once emptied
    c.font = '600 10px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    const shut = [];
    for (const k of g.containers?.list || []) {
      if (k.type !== 'safe') continue;
      const x = this.wx(k.pos.x), y = this.wz(k.pos.z), kr = !k.opened && g.doors?.shutIn?.(k.pos);
      if (kr) { shut.push([x, y]); continue; }
      const empty = k.grid && k.grid.items.length === 0, opened = !!k.opened;
      const col = empty ? 'rgba(150,145,120,0.55)' : opened ? '#7fd89a' : '#e8c048';
      c.fillStyle = 'rgba(0,0,0,0.75)'; c.fillRect(x - 6, y - 6, 12, 12);
      c.strokeStyle = col; c.lineWidth = 1.5; c.strokeRect(x - 5, y - 5, 10, 10);
      if (opened) { c.fillStyle = col; c.fillRect(x + 3, y - 5, 4, 10); }   // door swung open
      else { c.fillStyle = col; c.beginPath(); c.arc(x, y, 2, 0, Math.PI * 2); c.fill(); }
      if (s >= 640) this.label(c, empty ? '金庫(空)' : opened ? '金庫(開封済)' : '金庫', x + 8, y + 4, col);   // small map: the icon (in the legend) is enough
    }
    c.font = '600 12px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    g.world.mapView?.drawExtra?.(c, this, g);   // map-specific markers (src/maps/*.js)
    g.xrules?.drawMap(c, this); g.airdrop?.drawMap(c, this); g.mapEvents?.drawMap(c, this);   // conditional extracts / airdrop (src/extract-rules.js, src/airdrop.js)
    g.bosses?.drawMap?.(c, this);   // boss raid reward cache (src/boss-raid.js)
    g.doors?.drawMap(c, this);   // locked doors (src/doors.js)
    for (const [x, y] of shut) safeInRoom(c, x, y, 1);
    g.story?.drawMap(c, this);   // ストーリーモードの目標 (src/story/story-mode.js)
    g.squad?.drawMap(c, this);   // squadmates + move-order point (src/squad.js)
    c.font = '600 12px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    for (const m of g.intelMarks || []) {   // 偵察情報で教わった箱 (src/sinks.js)
      if (m.opened) continue;
      const x = this.wx(m.pos.x), y = this.wz(m.pos.z);
      c.fillStyle = '#ffd84a'; c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#000'; c.textAlign = 'center'; c.font = '700 11px sans-serif'; c.fillText(m.icon || '¥', x, y + 4); c.textAlign = 'left';
      this.label(c, `偵察 ${m.label ? `${m.label} ` : ''}${Math.round(Math.hypot(m.pos.x - P.pos.x, m.pos.z - P.pos.z))}m`, x + 10, y + 4, '#ffd84a');
    }
    // マップピン
    for (const pin of this.pins) {
      const x = this.wx(pin.x), y = this.wz(pin.z), col = PIN_COL[pin.n - 1];
      c.fillStyle = col; c.strokeStyle = '#000'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 7, y - 13); c.arc(x, y - 15, 7, Math.PI * 0.8, Math.PI * 0.2); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#000'; c.textAlign = 'center'; c.font = '700 10px sans-serif'; c.fillText(pin.n, x, y - 11.5);
      c.textAlign = 'left'; c.font = '600 12px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
      this.label(c, `${Math.round(Math.hypot(pin.x - P.pos.x, pin.z - P.pos.z))}m`, x + 9, y - 10, col);
    }
    // area names once more, over the moving / map-specific icons (boss skull, station entrances)
    c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.75)'; c.fillStyle = '#e6e2d6';
    for (const [n, nx, nz] of this._names || []) { c.strokeText(n, nx, nz); c.fillText(n, nx, nz); }
    const queue = this._queue; this._queue = null;
    for (const [t, lx, ly, col, font, align] of queue) { c.font = font; c.textAlign = align; this.label(c, t, lx, ly, col); }
    c.textAlign = 'left';
    // player
    const x = this.wx(P.pos.x), y = this.wz(P.pos.z);
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    c.fillStyle = 'rgba(240,191,92,0.18)';
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, 46, Math.atan2(fz, fx) - 0.5, Math.atan2(fz, fx) + 0.5); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.beginPath(); c.arc(x, y, 12, 0, Math.PI * 2); c.fill();
    c.save(); c.translate(x, y); c.rotate(Math.atan2(fz, fx) + Math.PI / 2);
    c.fillStyle = '#f0bf5c'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 7); c.lineTo(0, 3); c.lineTo(-6, 7); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }

  label(c, t, x, y, col) {
    if (this._queue) { this._queue.push([t, x, y, col, c.font, c.textAlign]); return; }
    [x, y] = this._place(c, t, x, y);
    c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.8)'; c.strokeText(t, x, y);
    c.fillStyle = col; c.fillText(t, x, y);
  }
}
