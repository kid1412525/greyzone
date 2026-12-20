// ============================================================
// GREYZONE — title screen (START) + main menu (mode select).
// game.titleMenu = new TitleMenu(game); shown at boot. The hideout / story entries call show('menu') to come back.
// The overlay sits above #menu-root (hidden via body.gz-tm-open); the blurred 3D room shows behind it.
// ============================================================
import './title-menu.css';
import { STORY_MODE_NAME, STORY_MODE_EN, CHAPTERS, MISSIONS, ALL_DOCS } from '../story/story-data.js';
import { playerLevel } from '../progress.js';

const fmt = (n) => Math.round(n).toLocaleString('en-US');

export class TitleMenu {
  constructor(game) {
    this.game = game;
    this.el = null;
    this.view = null;        // 'title' | 'menu' | null
    this.enteredHideout = false;
    this.sel = 0;
    this._raf = 0;
  }

  get open() { return !!this.el; }
  sfx(n = 'uiClick') { try { this.game.audio.init(); this.game.audio.sfx(n); } catch (e) { /* optional */ } }

  show(view = 'title') {
    this.hide(true);
    this.view = view;
    const el = this.el = document.createElement('div');
    el.className = 'gz-tm';
    document.body.appendChild(el);
    document.body.classList.add('gz-tm-open');
    el.innerHTML = '<canvas></canvas><div class="gz-tm-vig"></div><div class="gz-tm-scr"></div><div class="gz-tm-ver">GREYZONE // 灰域脱出</div>';
    this.startAsh(el.querySelector('canvas'));
    this._key = (e) => this.onKey(e);
    window.addEventListener('keydown', this._key, true);
    if (view === 'title') this.renderTitle(); else this.renderMenu();
  }

  /** Remove the overlay. quiet: skip the fade (re-render). */
  hide(quiet = false) {
    if (!this.el) return;
    cancelAnimationFrame(this._raf);
    window.removeEventListener('keydown', this._key, true);
    const el = this.el; this.el = null; this.view = null;
    document.body.classList.remove('gz-tm-open');
    if (quiet) el.remove(); else { el.classList.add('out'); setTimeout(() => el.remove(), 260); }
  }

  /** Called by game.startRaid: never leave the menu on top of a raid. */
  dismiss() { if (this.el) { this.el.remove(); this.hide(true); } }

  renderTitle() {
    const scr = this.el.querySelector('.gz-tm-scr');
    scr.innerHTML = `<div class="gz-tm-logo"><b>GREY<i>ZONE</i></b><span>灰域脱出</span></div>
      <button class="gz-tm-start" id="start-btn">START</button><div class="gz-tm-hint">CLICK / ENTER / SPACE</div>`;
    const b = scr.querySelector('#start-btn');
    b.onclick = () => { this.sfx(); this.show('menu'); };
    setTimeout(() => b.focus({ preventScroll: true }), 50);
  }

  items() {
    const g = this.game, P = g.profile;
    let lv = '', money = '';
    try { lv = `Lv.${playerLevel(P)}`; money = `₵ ${fmt(P.money || 0)}`; } catch (e) { /* */ }
    let prog = '未プレイ';
    try {
      const S = g.story?.save;
      const done = S ? CHAPTERS.filter((c) => !c.wip && c.missions.some((m) => S.clear[m.id])).map((c) => c.no) : [];
      const ch = done.length ? `第${Math.max(...done)}章` : '第1章';
      prog = `${ch} / 資料 ${g.story.docCount()}/${ALL_DOCS.length}`;
    } catch (e) { /* */ }
    return [
      { id: 'raid', jp: '脱出', en: 'ESCAPE — STANDARD MODE', sub: `${lv}　${money}` },
      { id: 'story', jp: STORY_MODE_NAME, en: STORY_MODE_EN, sub: prog },
      { id: 'settings', jp: '設定', en: 'SETTINGS', sub: '' },
    ];
  }

  renderMenu() {
    const scr = this.el.querySelector('.gz-tm-scr');
    const items = this.items();
    this.sel = Math.min(this.sel, items.length - 1);
    scr.innerHTML = `<div class="gz-tm-logo sm"><b>GREY<i>ZONE</i></b><span>灰域脱出</span></div>
      <div class="gz-tm-list">${items.map((it, i) => `<button class="gz-tm-item${i === this.sel ? ' sel' : ''}" data-id="${it.id}"><span class="no">0${i + 1}</span><span class="tx"><b>${it.jp}</b><em>${it.en}</em></span><small>${it.sub}</small></button>`).join('')}</div>`;
    scr.querySelectorAll('.gz-tm-item').forEach((b, i) => {
      b.onclick = () => this.choose(b.dataset.id);
      b.onmouseenter = () => { if (this.sel !== i) { this.sel = i; this.markSel(); this.sfx('uiHover'); } };
    });
  }

  markSel() { this.el?.querySelectorAll('.gz-tm-item').forEach((b, i) => b.classList.toggle('sel', i === this.sel)); }

  onKey(e) {
    if (e.repeat && this.view === 'title') return;
    const k = e.key;
    if (this.view === 'title') {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); e.stopPropagation(); this.sfx(); this.show('menu'); }
      return;
    }
    const n = 3;
    if (k === 'ArrowDown' || k === 's') { this.sel = (this.sel + 1) % n; this.markSel(); this.sfx('uiHover'); }
    else if (k === 'ArrowUp' || k === 'w') { this.sel = (this.sel + n - 1) % n; this.markSel(); this.sfx('uiHover'); }
    else if (k === 'Enter' || k === ' ') { this.choose(['raid', 'story', 'settings'][this.sel]); }
    else if (k >= '1' && k <= '3') { this.choose(['raid', 'story', 'settings'][+k - 1]); }
    else return;
    e.preventDefault(); e.stopPropagation();
  }

  choose(id) {
    const g = this.game;
    this.sfx();
    if (id === 'story') {
      this.hide(true);   // story screens sit on top; their back button calls show('menu')
      g.story.openMenu();
      return;
    }
    this.hide();
    this.enteredHideout = true;
    if (g.state !== 'menu') return;
    if (id === 'settings') { try { g.hideout.setTab('settings'); } catch (e) { console.error(e); } return; }
    g.tutorial?.maybeLobby();
  }

  /** Falling ash particles. */
  startAsh(cv) {
    const ctx = cv.getContext('2d');
    let W = 0, H = 0;
    const fit = () => { W = cv.width = window.innerWidth; H = cv.height = window.innerHeight; };
    fit();
    const N = 140, p = [];
    for (let i = 0; i < N; i++) p.push({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 2.2, v: 18 + Math.random() * 40, d: (Math.random() - 0.3) * 18, a: 0.15 + Math.random() * 0.5, ph: Math.random() * 6.28 });
    let last = performance.now();
    const step = (now) => {
      if (!cv.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (W !== window.innerWidth || H !== window.innerHeight) fit();
      ctx.clearRect(0, 0, W, H);
      for (const o of p) {
        o.y += o.v * dt; o.x += (o.d + Math.sin(now / 1400 + o.ph) * 10) * dt;
        if (o.y > H + 4) { o.y = -4; o.x = Math.random() * W; }
        if (o.x > W + 4) o.x = -4; else if (o.x < -4) o.x = W + 4;
        ctx.fillStyle = `rgba(190,188,172,${o.a})`;
        ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 6.283); ctx.fill();
      }
      this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  }
}

/** Hideout header button "メインメニュー" (called from Hideout.renderShell). */
export function mountMenuButton(hideout) {
  const game = hideout.game;
  const right = hideout.root.querySelector('.gz-hd-right');
  if (!game?.titleMenu || !right || right.querySelector('[data-mainmenu]')) return;
  const b = document.createElement('button');
  b.className = 'gz-tm-btn-menu';
  b.dataset.mainmenu = '1';
  b.innerHTML = 'メインメニュー<em>MAIN MENU</em>';
  right.insertBefore(b, right.firstChild);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (hideout.busy || hideout.mode !== 'menu') return;
    hideout.sfx?.('uiClick');
    try { if (game.tutorial?.lobby?.el) game.tutorial.lobby.finish(); } catch (err) { /* optional */ }   // close the first-run tour first
    game.titleMenu.show('menu');
  }, { signal: hideout.ac?.signal });
}
