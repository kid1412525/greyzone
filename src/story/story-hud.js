// ============================================================
// GREYZONE — ストーリーモードのレイド中 HUD: 目標パネル / 目標マーカー / 無線字幕 / 通知.
// body.gz-photo-mode で隠れる (story.css)。DOM はミッション中だけ存在する。
// ============================================================
import * as THREE from 'three';
import { terrainH } from '../terrain.js';
import { CHARACTERS, CHAPTER_BY_ID } from './story-data.js';
import { radioBlip } from './story-ui.js';

const _p = new THREE.Vector3();
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class StoryHud {
  constructor(story) { this.story = story; this.root = null; this.queue = []; this.subT = 0; this.cur = null; }

  attach() {
    if (this.root) return;
    const r = this.root = document.createElement('div');
    r.className = 'gz-st-hud';
    r.innerHTML = `
      <div class="gz-st-obj"><div class="gz-st-ch"></div><div class="gz-st-ot"></div><div class="gz-st-op"></div><div class="gz-st-bar"><i></i></div></div>
      <div class="gz-st-marker"><i></i><span></span></div>
      <div class="gz-st-sub"></div>
      <div class="gz-st-note"></div>`;
    document.body.appendChild(r);
    const q = (s) => r.querySelector(s);
    this.el = { ch: q('.gz-st-ch'), ot: q('.gz-st-ot'), op: q('.gz-st-op'), bar: q('.gz-st-bar'), barI: q('.gz-st-bar i'), marker: q('.gz-st-marker'), mText: q('.gz-st-marker span'), sub: q('.gz-st-sub'), note: q('.gz-st-note'), obj: q('.gz-st-obj') };
  }
  detach() { this.root?.remove(); this.root = null; this.queue = []; this.cur = null; this.objTop = null; this.posT = 0; }

  mission(m, ch) { this.el.ch.textContent = `第${ch.no}章「${ch.title}」 ${m.title}`; }
  objective(o, prog) {
    if (!this.root || !o) return;
    this.el.ot.textContent = o.text;
    this.el.op.textContent = prog || '';
    this.el.obj.classList.remove('flash'); void this.el.obj.offsetWidth; this.el.obj.classList.add('flash');
    this.el.bar.style.display = o.type === 'hold' ? 'block' : 'none';
  }
  complete(o) { if (this.root) this.toast(`目標達成 — ${o.text}`, 'good'); }

  toast(msg, kind = 'info') {
    if (!this.root) return;
    const n = this.el.note;
    const d = document.createElement('div');
    d.className = `gz-st-toast ${kind}`; d.textContent = msg;
    n.appendChild(d);
    while (n.children.length > 3) n.firstChild.remove();
    setTimeout(() => d.classList.add('out'), 4200);
    setTimeout(() => d.remove(), 4800);
  }

  /** radio lines: [[speaker, text], …] shown one after another as subtitles */
  radio(lines) { for (const l of lines) this.queue.push(l); }

  update(dt, o) {
    if (!this.root) return;
    const g = this.story.game, R = this.story.run;
    this.posT = (this.posT || 0) - dt;
    if (this.posT <= 0) {   // objective panel right under the minimap, whatever its size (設定 / スマホ)
      this.posT = 0.4;
      const mm = document.getElementById('gz-minimap')?.getBoundingClientRect(), top = mm?.height ? Math.round(mm.bottom + 10) : 22;
      if (top !== this.objTop) { this.objTop = top; this.el.obj.style.top = `${top}px`; }
    }
    // subtitles
    if (this.subT > 0) { this.subT -= dt; if (this.subT <= 0) { this.el.sub.classList.remove('show'); this.cur = null; } }
    if (!this.cur && this.queue.length && this.subT <= 0.0001) {
      const [who, text] = this.queue.shift();
      const c = CHARACTERS[who] || CHARACTERS.sys;
      this.cur = who;
      this.el.sub.innerHTML = `<b style="color:${c.color}">${esc(c.name)}</b><span>${esc(text)}</span>`;
      this.el.sub.classList.add('show');
      this.subT = 2.2 + text.length * 0.11;
      radioBlip(g);
    }
    // objective progress + marker
    if (o && R) {
      this.el.op.textContent = this.story.progressText();
      if (o.type === 'hold') this.el.barI.style.width = `${Math.min(100, (R.holdT / o.time) * 100)}%`;
      this.marker(o, R);
    } else this.el.marker.style.display = 'none';
  }

  marker(o, R) {
    const g = this.story.game, cam = g.camera, el = this.el.marker;
    let x, y, z, label = '';
    if (o.type === 'goto' || o.type === 'hold' || o.type === 'extract') { x = o.x; z = o.z; y = (o.y ?? terrainH(x, z)) + 1.6; label = o.area || ''; }
    else if (o.type === 'read') {
      let best = null, bd = 1e9;
      for (const d of o.docs) { if (R.readSet.has(d.id)) continue; const p = R.props.get(d.id)?.group.position; if (!p || !R.props.get(d.id).group.visible) continue; const dd = Math.hypot(p.x - g.player.pos.x, p.z - g.player.pos.z); if (dd < bd) { bd = dd; best = p; } }
      if (!best) { el.style.display = 'none'; return; }
      x = best.x; y = best.y + 0.5; z = best.z; label = '資料';
    } else if (o.type === 'kill' && o.boss) {
      const S = R.squads.get(o.boss); if (!S || !S.boss.alive) { el.style.display = 'none'; return; }
      x = S.boss.pos.x; y = S.boss.pos.y + 2.2; z = S.boss.pos.z; label = S.boss.name;
    } else { el.style.display = 'none'; return; }
    const dist = Math.round(Math.hypot(x - g.player.pos.x, z - g.player.pos.z));
    _p.set(x, y, z).project(cam);
    const w = window.innerWidth, h = window.innerHeight;
    let sx = (_p.x * 0.5 + 0.5) * w, sy = (-_p.y * 0.5 + 0.5) * h;
    const behind = _p.z > 1;
    if (behind) { sx = w - sx; sy = h * 0.5; }
    const m = 46, off = behind || sx < m || sx > w - m || sy < m || sy > h - m;
    sx = Math.max(m, Math.min(w - m, sx)); sy = Math.max(m + 40, Math.min(h - m, sy));
    el.style.display = 'block';
    el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    el.classList.toggle('off', off);
    this.el.mText.textContent = `${label ? label + ' ' : ''}${dist}m`;
  }
}
