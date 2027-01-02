// In-raid HUD (DOM). Everything lives inside #hud.
import { partHp } from './hp-scale.js';
import { whenOpen } from './ready.js';
import { roundsOf } from './mag-mix.js';
import { def, ITEMS } from './items.js';
import { tierColor, ammoLv } from './rarity.js';
import { PARTS, PART_LABEL } from './combat.js';
import { fmtTime, clamp } from './utils.js';
import { toast } from './ui/inventory-ui.js';
import { countAmmo } from './inventory.js';
import { supplyAmmoCount } from './rig-supply.js';
import { wstats } from './mods.js';
import { capOf as maxDurOf } from './repair.js';
import { hintHTML, bindKey } from './settings.js';
import { SoundHud } from './sound-hud.js';
import { initHudNew, tickHudNew, lockText } from './ui/hud-new.js';   // 新しい並び・追跡依頼・拾った金額
import { uiNew, hudZoom } from './ui/theme.js';
import { radialHTML, radialCenterHTML } from './hud-radial.js';   // 弾種 / 医薬品 radial menus
import { PIN_COL } from './map.js';   // マップピン colours   // sound direction indicator
import { showCounter } from './cosme.js';   // 依存なし（読み込み順を変えない）

const GEAR_ICON = {
  helmet: '<svg viewBox="0 0 20 20"><path d="M2.4 12.2C2.2 6.600 5.600 2.800 10.200 2.800s7.600 3.600 7.600 8v1.900h-6.300l-1.300 2.300H7.700l-.9-2.300H2.400z"/><path d="M12.300 13.900h4.900l-.9 2.500h-4.800z" opacity=".6"/></svg>',
  armor: '<svg viewBox="0 0 20 20"><path d="M5.200 2.200h2.500c.4 1.500 1.200 2.200 2.300 2.200s1.900-.7 2.300-2.200h2.500l.5 4.300 1.700 1.700v8.200c-2 1-4.500 1.400-7 1.400s-5-.4-7-1.400V8.200l1.700-1.700z"/></svg>',
};
const MODE = { semi: '単発', auto: '連射', pump: 'ポンプ', bolt: 'ボルト', burst: '点射' };

export class HUD {
  constructor(root, game) {
    this.root = root; this.game = game;
    root.innerHTML = `
      <div class="h-vignette"></div><div class="h-flash"></div><div class="h-bleed"></div>
      <div class="h-scope"><div class="h-scope-ret"></div></div>
      <canvas class="h-compass" width="520" height="44"></canvas>
      <div class="h-timer"><div class="h-timer-label">RAID TIME</div><div class="h-timer-v">20:00</div><div class="h-braidtag">ボスレイド<em>BOSS RAID</em></div><div class="h-hirate">ハイレート<em>HIGH RATE</em></div><div class="h-tier"></div><div class="h-ranked">ランク<em>RANKED</em></div></div>
      <div class="h-extracts"></div>
      <div class="h-dot"></div><div class="h-xh"><i></i><i></i><i></i><i></i></div><div class="h-hit"></div>
      <div class="h-dmg"></div>
      <div class="h-prompt"></div>
      <div class="h-radial"></div>
      <div class="h-extract-cd"></div>
      <div class="h-progress"><div class="h-progress-l"></div><div class="h-progress-b"><i></i></div></div>
      <div class="h-health">
        <div class="h-body">${PARTS.map((p) => `<div class="h-part h-${p}" data-p="${p}"><i></i></div>`).join('')}</div>
        <div class="h-hp-num"></div>
        <div class="h-gear">${['helmet', 'armor'].map((k) => `<div class="none" data-g="${k}">${GEAR_ICON[k]}<span></span><i><b></b></i></div>`).join('')}</div>
        <div class="h-status"></div>
        <div class="h-stam"><i></i></div>
      </div>
      <div class="h-weapon"><div class="h-wname"></div><div class="h-ammo"><b></b><span></span></div><div class="h-wmode"></div><div class="h-kc"></div></div>
      <div class="h-plate"></div>
      <div class="h-killfeed"></div>
      <div class="h-hint"></div>
    `;
    const q = (s) => root.querySelector(s);
    this.el = {
      compass: q('.h-compass'), timerBox: q('.h-timer'), timer: q('.h-timer-v'), extracts: q('.h-extracts'), dot: q('.h-dot'), xh: q('.h-xh'), hit: q('.h-hit'), dmg: q('.h-dmg'),
      prompt: q('.h-prompt'), xcd: q('.h-extract-cd'), prog: q('.h-progress'), progL: q('.h-progress-l'), progB: q('.h-progress-b i'),
      hpNum: q('.h-hp-num'), status: q('.h-status'), stam: q('.h-stam i'), stamWrap: q('.h-stam'),
      wname: q('.h-wname'), ammo: q('.h-ammo b'), reserve: q('.h-ammo span'), wmode: q('.h-wmode'),
      radial: q('.h-radial'),
      vignette: q('.h-vignette'), flash: q('.h-flash'), bleed: q('.h-bleed'), scope: q('.h-scope'), kill: q('.h-killfeed'), hint: q('.h-hint'),
      gear: Object.fromEntries(['helmet', 'armor'].map((k) => [k, q(`.h-gear [data-g=${k}]`)])),
      parts: Object.fromEntries(PARTS.map((p) => [p, q(`.h-${p}`)])),
    };
    this.ctx = this.el.compass.getContext('2d');
    initHudNew(this);
    this.dmgArcs = [];
    this.extractShowT = 0;
    this.progT = null;
    this.flashA = 0;
    this.hintT = 14;
    this.sound = new SoundHud(root, game);   // sound-hud.js (wraps game.audio positioned sfx)
  }

  show(v) { this.root.style.display = v ? 'block' : 'none'; if (!v) this.radialHide(); else if (this.el.hint) { this.el.hint.textContent = hintHTML(false); this.hintT = 14; this._hintMode = 1; } }

  // ---- ammo / med radial (hold R / hold the med key) — src/hud-radial.js
  radialShow(opts, sel, loaded, kind = 'ammo', key = 'R') {
    const med = kind === 'med';
    this._rad = { opts, med, loaded, ang: 0 };
    this.el.radial.innerHTML = radialHTML(opts, { med, loaded, key, vh: window.innerHeight });
    this.el.radial.classList.add('on'); document.body.classList.add('gz-radial-on');   // toasts step back while the wheel is up (ui.css)
    this.radialSel(sel);
  }

  radialSel(i) {
    const el = this.el.radial, S = this._rad;
    let ac = '#f0bf5c';
    for (const o of el.querySelectorAll('.h-rad-o')) { const on = +o.dataset.i === i; o.classList.toggle('sel', on); if (on) ac = o.style.getPropertyValue('--ac') || ac; }
    el.style.setProperty('--sac', ac);
    if (!S) return;
    const n = S.opts.length || 1, want = (i * 360) / n;
    S.ang += ((((want - S.ang) % 360) + 540) % 360) - 180;   // shortest turn, so the sector never spins the long way round
    const sec = el.querySelector('[data-rad-sec]');
    if (sec) sec.style.transform = `translate(-50%, -50%) rotate(${S.ang}deg)`;
    const c = el.querySelector('[data-rad-c]');
    if (c) c.innerHTML = radialCenterHTML(S.opts[i], S);
  }

  radialHide() { this.el.radial.classList.remove('on'); document.body.classList.remove('gz-radial-on'); }
  toast(t, cls = 'info') { whenOpen(() => toast(t, cls)); }

  flash(color) { this.el.flash.style.background = color; this.flashA = 1; }

  damageFrom(from, pos, yaw, dmg) {
    if (!from) return;
    const ang = Math.atan2(from.x - pos.x, from.z - pos.z);
    const el = document.createElement('div');
    el.className = 'h-dmg-arc';
    this.el.dmg.appendChild(el);
    this.dmgArcs.push({ el, ang, t: 1.6 });
    this.flash(`rgba(140,0,0,${clamp(dmg / 60, 0.15, 0.5)})`);
  }

  progress(label, dur) { this.progT = { label, dur, t: 0 }; this.el.progL.textContent = label; }

  /** ボスレイド tag under the raid timer (boss-raid.js). */
  setRanked(on) { this.root?.querySelector('.h-ranked')?.classList.toggle('on', !!on); }
  setBossRaid(on) { this.root?.querySelector('.h-braidtag')?.classList.toggle('on', !!on); }
  /** ハイレートマッチ tag under the raid timer (high-rate.js). */
  setHighRate(on) { this.root?.querySelector('.h-hirate')?.classList.toggle('on', !!on); }
  /** 残り時間の警告 (5分 / 3分 / 1分): big banner in the upper middle + the timer flashes. */
  timeWarn(min) {
    const host = this.root || document.body;
    host.querySelector('.h-timewarn')?.remove();
    const el = document.createElement('div');
    el.className = `h-timewarn${min <= 1 ? ' h-tw-last' : ''}`;
    el.innerHTML = `<b>残り ${min}分</b><em>${min} MINUTE${min > 1 ? 'S' : ''} REMAINING</em><small>${min <= 1 ? '時間切れで脱出失敗（MIA）— すぐに脱出地点へ' : `脱出地点を確認 [${bindKey('extracts')}]`}</small>`;
    host.appendChild(el);
    setTimeout(() => el.remove(), 4200);
    const t = host.querySelector('.h-timer');
    if (t) { t.classList.remove('h-timer-flash'); void t.offsetWidth; t.classList.add('h-timer-flash'); }
  }
  /** 作戦難度 chip under the raid timer (機密 / 極秘; hidden for ノーマル). */
  setRaidTier(t) {
    const el = this.root?.querySelector('.h-tier'); if (!el) return;
    const L = { kimitsu: ['機密', 'CLASSIFIED'], gokuhi: ['極秘', 'TOP SECRET'], zetsumitsu: ['絶密', 'BLACK OPS'] }[t];
    el.className = `h-tier${L ? ` on h-tier-${t}` : ''}`; el.innerHTML = L ? `${L[0]}<em>${L[1]}</em>` : '';
  }

  weaponChanged(it) {
    showCounter(this.root, this.game.profile, it);   // 撃破数カウンター (src/cosme.js)
    if (!it) { this.el.wname.textContent = '素手'; this.el.ammo.textContent = ''; this.el.reserve.textContent = ''; this.el.wmode.textContent = ''; this._wmodeH = null; return; }
    const d = wstats(it);
    this.el.wname.textContent = (d.short || d.name) + (it.engrave ? `「${it.engrave}」` : '');
    if (d.cls === 'melee') { this.el.wmode.textContent = d.chop ? '左:斬撃 · 右:叩き割り' : '左:斬撃 · 右:刺突'; this._wmodeH = null; this.el.ammo.textContent = ''; this.el.reserve.textContent = ''; return; }
    { const am = ITEMS[it.ammoType]; const h = `${MODE[it.mode || d.modes[0]]} · ${am ? `<span class="h-lvname" style="--lv:${tierColor(it.ammoType)}"><i class="h-lvchip">Lv${ammoLv(it.ammoType)}</i>${am.short || am.name}</span>${roundsOf(it).slice(0, -1).reverse().slice(0, 2).map((r) => ` <small class="h-lvname" style="--lv:${tierColor(r.id)}">▸ Lv${ammoLv(r.id)}</small>`).join('')}` : ''}${d.suppressed ? ' · 消音' : ''}${d.light && this.game.player?.lightOn ? ' · ライト' : ''}${d.laser ? ' · レーザー' : ''}`; if (h !== this._wmodeH) { this._wmodeH = h; this.el.wmode.innerHTML = h; }; }   // ammo name in its level colour
  }

  hitMarker(pen, kind) {   // kind: 'block' (fully stopped, grey) | 'part' (same-level armor, dimmer)
    const h = this.el.hit;
    h.className = 'h-hit' + (kind === 'block' ? ' block' : kind === 'part' ? ' part' : pen ? '' : ' armor');
    h.style.transition = 'none'; h.style.opacity = 1;
    requestAnimationFrame(() => { h.style.transition = 'opacity 0.35s'; h.style.opacity = 0; });
  }


  showExtracts(t = 7) { this.extractShowT = t; }

  /** キル時の命中部位・距離 (under the crosshair): headshots in gold. */
  killInfo(partLabel, dist, head) {
    const host = this.root || document.body;
    host.querySelector('.h-killinfo')?.remove();
    const el = document.createElement('div');
    el.className = `h-killinfo${head ? ' h-ki-head' : ''}`;
    el.innerHTML = `${head ? '<em>HEADSHOT</em>' : '<em>KILL</em>'}<b>${partLabel}</b><span>${Math.round(dist)}m</span>`;
    host.appendChild(el);
    setTimeout(() => el.remove(), 2000);
  }

  killFeed(text) {
    const el = document.createElement('div');
    el.className = 'h-kf'; el.textContent = text;
    this.el.kill.appendChild(el);
    setTimeout(() => el.classList.add('out'), 4000);
    setTimeout(() => el.remove(), 4600);
  }

  update(dt, s) {
    const g = this.game, P = g.player, E = this.el;
    this.sound?.update(dt);   // sound-hud.js
    // compass
    this.drawCompass(P.yaw);
    // timer
    E.timer.textContent = fmtTime(s.timeLeft);
    E.timer.classList.toggle('low', s.timeLeft < 180);
    // extracts list
    this.extractShowT -= dt;
    const exAll = this.extractShowT > 0;
    if (exAll || uiNew()) {
      E.extracts.style.opacity = uiNew() ? 1 : Math.min(1, this.extractShowT);
      const shortLock = (t) => String(t || '閉鎖').replace('バッグ装備で不可', 'バッグ不可').replace(/^要 /, '要');
      const far = (x) => Math.hypot(x.x - P.pos.x, x.z - P.pos.z);
      let rows = s.extracts.map((x) => ({ x, open: x.open !== false })).sort((a, b) => b.open - a.open || (uiNew() ? far(a.x) - far(b.x) : 0));
      if (uiNew() && !exAll) rows = rows.filter((r) => r.open).slice(0, 2);   // 普段は近い2件。O で全件
      const more = uiNew() && !exAll ? `<div class="h-ex-more">${bindKey('extracts')} 全件</div>` : '';
      const html = '<div class="h-ex-title">脱出地点</div>' + (rows.length ? '' : '<div class="h-ex closed"><span>まだ使える脱出地点はない</span></div>') + rows.map(({ x, open }) => {
        const d = Math.hypot(x.x - P.pos.x, x.z - P.pos.z);
        return `<div class="h-ex ${open ? '' : 'closed'}"><span>${x.name}${open && x.tag ? `<i class="h-ex-tag">${x.tag}</i>` : ''}</span>${!open && uiNew() ? lockText(shortLock(x.lockLabel)) : `<em>${open ? Math.round(d) + 'm' : shortLock(x.lockLabel)}</em>`}</div>`;
      }).join('') + more;
      if (html !== this._exHTML) { this._exHTML = html; E.extracts.innerHTML = html; }
      // sit right under the timer block (badge / weather row may or may not be there)
      const tb = E.timerBox.offsetTop + E.timerBox.offsetHeight + 8;
      if (uiNew()) { if (this._exTop != null) { this._exTop = null; E.extracts.style.top = ''; } } else if (this._exTop !== tb) { this._exTop = tb; E.extracts.style.top = tb + 'px'; }
    } else E.extracts.style.opacity = 0;
    tickHudNew(this, dt);
    // health
    const H = P.health;
    let tot = 0;
    for (const p of PARTS) {
      const pp = H.parts[p]; tot += partHp(p, pp);
      const k = pp.hp / pp.max;
      const el = E.parts[p];
      el.firstChild.style.height = `${k * 100}%`;
      el.className = `h-part h-${p} ${H.blacked(p) ? 'black' : k < 0.35 ? 'crit' : k < 0.7 ? 'hurt' : ''}`;
    }
    E.hpNum.textContent = `${Math.ceil(tot - 1e-6)} / 100`;
    for (const k in E.gear) {      // durability of what is worn now (an armored rig counts as armor, player.js)
      const it = P[k], el = E.gear[k], cap = it ? maxDurOf(it) : 0, d = it ? Math.max(0, Math.min(cap, Math.ceil(it.dur))) : 0, v = it ? `${d}/${cap}` : '';
      if (el._v === v) continue; el._v = v;
      const f = cap ? d / cap : 0; el.className = !cap ? 'none' : f < 0.25 ? 'low' : f < 0.55 ? 'mid' : '';
      el.children[1].innerHTML = cap ? `${d} <small>/ ${cap}</small>` : 'なし'; el.children[2].firstChild.style.width = `${f * 100}%`;
    }
    let st = '';
    if (H.bleeding) st += '<span class="st-bleed">出血</span>';
    if (H.painkiller > 0) st += `<span class="st-pk">鎮痛 ${Math.ceil(H.painkiller)}s</span>`;
    if (H.legPenalty > 0) st += '<span class="st-frac">脚を骨折</span>';
    if (H.armPenalty > 0) st += '<span class="st-frac">腕を骨折</span>';
    if (P.ail) for (const a of P.ail) st += `<span class="st-frac">${a}</span>`;   // clouds of the map bosses (boss-kit.js)
    if (E.status._v !== st) { E.status.innerHTML = st; E.status._v = st; }
    E.stam.style.width = `${P.stamina}%`;
    E.stamWrap.classList.toggle('low', P.stamina < 20);
    // weapon
    const it = P.item;
    if (it && wstats(it).cls === 'melee') { E.ammo.textContent = ''; E.reserve.textContent = ''; }
    else if (it) {
      const d = wstats(it);
      E.ammo.textContent = it.loaded;
      E.ammo.classList.toggle('low', it.loaded <= Math.ceil(d.mag * 0.2));
      const res = supplyAmmoCount(g.profile, it.ammoType, g);   // raid: only rig ammo can be reloaded
      E.reserve.textContent = `/ ${res}`;
    }
    // prompt
    const pr = s.prompt || '';
    if (E.prompt._v !== pr) { E.prompt.innerHTML = pr; E.prompt._v = pr; E.prompt.style.opacity = pr ? 1 : 0; }
    // extraction countdown
    if (s.extracting) { E.xcd.style.opacity = 1; E.xcd.innerHTML = `<small>${s.extracting.name}</small>脱出まで <b>${s.extracting.left.toFixed(1)}</b>`; }
    else E.xcd.style.opacity = 0;
    // progress
    if (this.progT) {
      this.progT.t += dt;
      if (!P.med) this.progT = null;
      E.prog.style.opacity = this.progT ? 1 : 0;
      if (this.progT) E.progB.style.width = `${clamp(this.progT.t / this.progT.dur, 0, 1) * 100}%`;
    } else E.prog.style.opacity = 0;
    // damage arcs
    for (let i = this.dmgArcs.length - 1; i >= 0; i--) {
      const a = this.dmgArcs[i];
      a.t -= dt;
      if (a.t <= 0) { a.el.remove(); this.dmgArcs.splice(i, 1); continue; }
      // player forward is (-sin yaw, -cos yaw) → angle yaw+PI
      const rel = a.ang - (P.yaw + Math.PI);
      a.el.style.transform = `rotate(${-rel}rad)`;
      a.el.style.opacity = Math.min(1, a.t);
    }
    // flash
    this.flashA = Math.max(0, this.flashA - dt * 3);
    const gu = this.game.grade.uniforms.uDesat; gu.value = Math.max(0, gu.value - dt * 0.6);
    E.flash.style.opacity = this.flashA;
    const hk = tot / 100;
    E.vignette.style.opacity = clamp((0.75 - hk) * 1.6, 0, 0.85);
    E.bleed.style.opacity = H.bleeding ? 0.35 + Math.sin(g.time * 4) * 0.15 : 0;
    // scope
    const scoped = it && wstats(it).scope && P.adsK > 0.85;
    E.scope.style.display = scoped ? 'block' : 'none';
    E.dot.style.opacity = P.adsK > 0.3 || !g.settings.crosshair ? 0 : 0.9;
    {   // hip-fire spread crosshair: four ticks at the cone radius (player.spreadNow), eased
      const show = it && def(it)?.type === 'weapon' && P.adsK < 0.3 && g.settings.crosshair !== false && !P.swing;
      let s = show ? P.spreadNow() : 0;
      const pel = show && (ITEMS[it.ammoType]?.pellets || 1) > 1 ? 0.024 : 0;   // shotgun pattern
      const cam = g.camera, px = (Math.tan(s + pel) / Math.tan((cam.fov * Math.PI / 180) / 2)) * (window.innerHeight / 2);
      this.xhR = this.xhR == null ? px : this.xhR + (px - this.xhR) * Math.min(1, dt * 14);
      E.xh.style.opacity = show ? 0.85 * (1 - P.adsK / 0.3) : 0;
      E.xh.style.setProperty('--r', `${Math.max(6, this.xhR).toFixed(1)}px`);
    }
    this.hintT -= dt;
    // key hints: short essential set for the first ~14 s, then just a dim "[L] 操作一覧"; hold the help key for the full list
    const full = !!g.input?.down('help');
    const mode = full ? 2 : this.hintT > 0 ? 1 : 0;
    if (mode !== this._hintMode || this._hintKey !== hintHTML(false).length) {
      this._hintMode = mode; this._hintKey = hintHTML(false).length;
      E.hint.textContent = mode === 2 ? hintHTML(true) : mode === 1 ? hintHTML(false) : (hintHTML(false).split('　').pop() || '');
    }
    E.hint.style.opacity = mode === 2 ? 0.95 : mode === 1 ? Math.min(1, this.hintT) * 0.8 : 0.4;
    return scoped;
  }

  drawCompass(yaw) {
    const c = this.ctx, W = 520, H = 44, dpr = Math.min(3, (window.devicePixelRatio || 1) * hudZoom());
    if (this._cDpr !== dpr) { this._cDpr = dpr; c.canvas.width = W * dpr; c.canvas.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); }   // sharp on HiDPI / phones
    c.clearRect(0, 0, W, H);
    const grad = c.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(0.15, 'rgba(0,0,0,0.35)'); grad.addColorStop(0.85, 'rgba(0,0,0,0.35)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = grad; c.fillRect(0, 6, W, 30);
    // heading in degrees: forward (-sin yaw, -cos yaw); north = -Z → heading 0 when yaw = 0
    let hd = ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
    const pxPerDeg = 3.2;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (let dDeg = -90; dDeg <= 90; dDeg++) {
      const deg = Math.round(hd + dDeg);
      if (((deg % 5) + 5) % 5) continue;
      const x = W / 2 + (deg - hd) * pxPerDeg;
      const n = ((deg % 360) + 360) % 360;
      const a = 1 - Math.abs(x - W / 2) / (W / 2);
      c.globalAlpha = Math.max(0, a);
      if (labels[n] !== undefined) {
        c.fillStyle = n === 0 ? '#e8b04a' : '#e6e2d6';
        c.font = '600 15px "Rajdhani", "Noto Sans JP", sans-serif';
        c.fillText(labels[n], x, 21);
      } else if (n % 15 === 0) {
        c.fillStyle = '#c9c4b6'; c.font = '11px "Rajdhani", sans-serif';
        c.fillText(n, x, 21);
      } else {
        c.fillStyle = '#c9c4b6'; c.fillRect(x - 0.5, 16, 1, 10);
      }
    }
    // boss territories on the compass (bosses.js S.zone): red diamonds; the one nearest the heading gets name + distance
    c.globalAlpha = 1;
    const P = this.game.player, marks = [];
    for (const S of this.game.bosses?.squads || []) {
      if (!S.zone || !S.boss || !P) continue;
      // alive: the territory; killed: the body (grey) until it has been searched — a boss shot on a roof is otherwise hard to find
      const dead = !S.boss.alive;
      if (dead && (!S.boss.pos || S.boss.loot?.opened)) continue;   // opened = the player searched it (main.js openLoot)
      const at = dead ? S.boss.pos : S.zone;
      const dx = at.x - P.pos.x, dz = at.z - P.pos.z;
      if (dead && Math.hypot(dx, dz) < 2) continue;
      const bh = ((-Math.atan2(-dx, -dz) * 180 / Math.PI) % 360 + 360) % 360;
      let dd = bh - hd; if (dd > 180) dd -= 360; if (dd < -180) dd += 360;
      marks.push({ S, dead, dd, dist: Math.hypot(dx, dz), x: W / 2 + Math.max(-80, Math.min(80, dd)) * pxPerDeg, edge: Math.abs(dd) > 80 });
    }
    for (const m of marks) {
      c.globalAlpha = m.edge ? 0.6 : 1;
      c.fillStyle = m.dead ? '#a8a496' : '#ff4a3a'; c.strokeStyle = '#000'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(m.x, 1); c.lineTo(m.x + 5, 6); c.lineTo(m.x, 11); c.lineTo(m.x - 5, 6); c.closePath(); c.fill(); c.stroke();
    }
    const best = marks.filter((m) => !m.edge).sort((a, b) => Math.abs(a.dd) - Math.abs(b.dd))[0];
    if (best) {
      c.globalAlpha = 1;
      c.font = '600 11px "Rajdhani", "Noto Sans JP", sans-serif';
      const txt = `${best.S.boss.name}${best.dead ? 'の死体' : ''} ${Math.round(best.dist)}m`, tw = c.measureText(txt).width;
      let tx = best.x; if (Math.abs(tx - W / 2) < tw / 2 + 10) tx = W / 2 + (tx < W / 2 ? -1 : 1) * (tw / 2 + 10);
      tx = Math.max(tw / 2 + 5, Math.min(W - tw / 2 - 5, tx));   // the name must not run off the end of the strip
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(tx - tw / 2 - 3, 34, tw + 6, 11);
      c.fillStyle = best.dead ? '#cfcab8' : '#ff7a6a'; c.fillText(txt, tx, 40);
    }
    // マップピン (map.js): coloured pins with their number + distance
    for (const pin of this.game.map?.pins || []) {
      if (!P) break;
      const dx = pin.x - P.pos.x, dz = pin.z - P.pos.z;
      const bh = ((-Math.atan2(-dx, -dz) * 180 / Math.PI) % 360 + 360) % 360;
      let dd = bh - hd; if (dd > 180) dd -= 360; if (dd < -180) dd += 360;
      const edge = Math.abs(dd) > 80, x = W / 2 + Math.max(-80, Math.min(80, dd)) * pxPerDeg;
      c.globalAlpha = edge ? 0.55 : 1;
      c.fillStyle = PIN_COL[pin.n - 1]; c.strokeStyle = '#000'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x - 5, 2); c.lineTo(x + 5, 2); c.lineTo(x, 11); c.closePath(); c.fill(); c.stroke();
      if (!edge) {
        c.font = '600 10px "Rajdhani", sans-serif';
        const txt = `${pin.n}·${Math.round(Math.hypot(dx, dz))}m`, tw = c.measureText(txt).width;
        c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(x - tw / 2 - 2, 12, tw + 4, 10);
        c.fillStyle = PIN_COL[pin.n - 1]; c.fillText(txt, x, 17);
      }
    }
    c.globalAlpha = 1;
    c.fillStyle = '#e8b04a';
    c.beginPath(); c.moveTo(W / 2 - 5, 38); c.lineTo(W / 2 + 5, 38); c.lineTo(W / 2, 32); c.fill();
    c.font = '600 11px "Rajdhani", sans-serif'; c.fillText(Math.round(hd) % 360 + '°', W / 2, 4 + 1);
  }
}
