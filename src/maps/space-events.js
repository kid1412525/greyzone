// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: events of an airless world (instead of src/map-events.js).
//   太陽フレア    45 s warning, then a minute of radiation: anyone outdoors is hurt, sensors fill with specks
//   微小隕石群    40 s of impacts around the player: dust, sparks, now and then a holed window (→ decompression)
// The weather slot 微小隕石群 keeps a thin rain of far impacts going all raid.
// Debug: game.world.rt.events.force('flare' | 'meteor')
// ============================================================
import * as THREE from 'three';
import { clamp, rand } from '../utils.js';
import { registerSfx } from '../audio.js';
import { SpaceRuntime } from './space-rt.js';

const S = (n, o, fn) => registerSfx(n, { prio: 3, reverb: 0, gain: 0.7, vary: 0.05, ref: 8, ...o, fn });
S('sp_alarm', { prio: 5, gain: 0.7, reverb: 0.2 }, (v, t) => { for (let i = 0; i < 4; i++) { v.tone(t + i * 0.62, { type: 'square', f: 620, f2: 780, a: 0.01, hold: 0.22, d: 0.12, g: 0.11 }); v.tone(t + i * 0.62 + 0.3, { type: 'square', f: 500, a: 0.01, hold: 0.16, d: 0.1, g: 0.09 }); } });
S('sp_geiger', { gain: 0.35, vary: 0.2 }, (v, t) => { const n = 2 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) v.nb(t + Math.random() * 0.4, { f: 3600, q: 2, a: 0.0005, d: 0.006, g: 0.5 }); });
S('sp_impact', { gain: 1.0, ref: 12, vary: 0.12 }, (v, t, p) => { v.tone(t, { f: 96 * p, f2: 38, a: 0.001, d: 0.3, g: 0.7 }); v.nb(t, { type: 'lowpass', f: 1100 * p, a: 0.001, d: 0.14, g: 0.55 }); });

export class SpaceEvents {
  constructor(rt) { this.rt = rt; this.q = []; this.cur = null; this.next = 3; }
  start() { const g = this.rt.game; this.end(); this.t = 0; if (g.rangeMode || g.storyRun) return; const L = Math.random() < 0.5 ? ['flare', 'meteor'] : ['meteor', 'flare']; let at = rand(170, 420); for (const k of L) if (Math.random() < 0.62) { this.q.push([at, k]); at += rand(240, 420); } }
  end() { this.q = []; this.cur = null; this.cv?.remove(); this.cv = null; this.rt.flareK = 0; }
  force(k) { this.q = [[0, k]]; this.cur = null; }
  update(dt, g) {
    this.t = (this.t || 0) + dt; if (!this.cur && this.q.length && this.t >= this.q[0][0]) this.begin(this.q.shift()[1], g); const C = this.cur, rt = this.rt;
    if (g.weather?.opts?.weather === 'rain') { this.next -= dt; if (this.next <= 0) { this.next = rand(2.5, 6); this.impact(g, 30, 95, false); } }
    if (!C) { rt.flareK = Math.max(0, (rt.flareK || 0) - dt * 0.4); this.specks(g, rt.flareK * 0.6); return; } C.t += dt;
    if (C.k === 'meteor') { C.n -= dt; if (C.t > 4 && C.n <= 0) { C.n = rand(0.18, 0.75); this.impact(g, Math.random() < 0.16 ? 2.5 : 7, 46, true); } C.w -= dt; if (C.w <= 0) { C.w = rand(7, 13); this.hole(g); } if (C.t > 44) { this.cur = null; g.hud.toast('微小隕石群が通り過ぎた', 'info'); } return; }
    // solar flare
    const storm = C.t > 45, out = !rt.zone || rt.zone && !rt.K.zones[rt.zone].g; if (!storm && C.t > C.a) { C.a += 15; rt.sfx2('sp_alarm'); if (C.t < 40) g.hud.toast(`太陽フレア到達まで ${Math.round(45 - C.t)} 秒 — 基地の中へ`, 'warn'); }
    if (storm && !C.said) { C.said = 1; g.hud.toast('太陽フレア到達 — 屋外は強い放射線。屋内で通り過ぎるのを待て', 'bad'); } rt.flareK = clamp((rt.flareK || 0) + (storm ? dt * 0.5 : 0), 0, storm ? 1 : 0.12);
    if (storm) { C.g -= dt; if (C.g <= 0) { C.g = out ? 0.35 : 1.4; rt.sfx2('sp_geiger', { volume: out ? 1.2 : 0.4 }); } if (out && !g.player.dead && !rt.launch) { C.d -= dt; if (C.d <= 0) { C.d = 1; for (const [p, d] of [['thorax', 3.2], ['stomach', 2.2], ['head', 0.7]]) if (g.player.health.parts[p]) g.player.health.damage(p, d); } } }
    this.specks(g, out ? rt.flareK : rt.flareK * 0.12); if (C.t > 108) { this.cur = null; g.hud.toast('太陽フレアが収まった — 屋外に出られる', 'good'); }
  }
  begin(k, g) { this.cur = { k, t: 0, a: 0, n: 0, w: 9, g: 0, d: 0 }; if (k === 'flare') { g.hud.toast('太陽フレアを観測 — 45 秒で放射線が届く。屋内へ避難しろ', 'warn'); this.rt.sfx2('sp_alarm'); this.cur.a = 15; } else { g.hud.toast('微小隕石群が接近 — 屋根の下に入れ。窓から離れろ', 'warn'); this.rt.sfx2('sp_alarm'); } }
  /** One grain of rock: raycast straight down, dust + sparks, hurts within 1.7 m. */
  impact(g, r0, r1, hurt) {
    const P = g.player.pos, a = Math.random() * 6.283, r = rand(r0, r1), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r, H = 38, h = g.phys.raycast(x, H, z, 0.12, -0.985, 0.12, 70); if (!h) return; const y = H - h.t * 0.985, px = x + h.t * 0.12, pz = z + h.t * 0.12, E = g.effects; if (!E) return;
    for (let i = 0; i < 16; i++) { const q = Math.random() * 6.283, v = rand(1.2, 4.6); E.norm?.spawn(px, y + 0.05, pz, Math.cos(q) * v, rand(1.5, 5), Math.sin(q) * v, 0.6, 0.58, 0.54, 0.5, rand(0.9, 1.9), 0.06, 0.22, 1.62, 0.2); } for (let i = 0; i < 9; i++) E.add?.spawn(px, y + 0.06, pz, rand(-4, 4), rand(1, 6), rand(-4, 4), 3, 2, 0.9, 1, rand(0.12, 0.35), 0.05, 0.01, 3, 0.3);
    E.flash?.(px, y + 0.3, pz); this.rt.sfx('sp_impact', { x: px, y0: y, z: pz, h: 0.2 }, 1, 70); const d = Math.hypot(px - P.x, y - P.y, pz - P.z); if (hurt && d < 1.7 && !g.player.dead) { g.player.health.damage('thorax', 26 * (1 - d / 2.6)); g.camShake?.(0.6); } else if (d < 9) g.camShake?.(0.16);
  }
  /** Punch a window of an occupied module (not the one right in front of the player's face). */
  hole(g) { const rt = this.rt, P = g.player.pos, L = rt.shutters.filter((s) => s.pane >= 0 && g.glass.panes[s.pane]?.alive && !s.close).map((s) => { const c = rt._sc(s); return [Math.hypot(c.x - P.x, c.z - P.z), s, c]; }).filter((e) => e[0] > 3 && e[0] < 42).sort((a, b) => a[0] - b[0]).slice(0, 5); if (!L.length) return; const [, s, c] = L[Math.floor(Math.random() * L.length)], o = s.v.side === 'n' || s.v.side === 'w' ? 1 : -1; g.glass.shatter(s.pane, c.x, c.y, c.z, s.v.axis === 'x' ? { x: 0, y: 0, z: o } : { x: o, y: 0, z: 0 }); }
  /** Particle hits on the visor camera: white specks and short streaks, drawn small and scaled up. */
  specks(g, k) {
    if (k < 0.02) { if (this.cv) this.cv.style.opacity = 0; return; } if (!this.cv) { const c = this.cv = document.createElement('canvas'); c.width = 384; c.height = 216; c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;mix-blend-mode:screen;opacity:0;image-rendering:auto'; g.hud.root.prepend(c); }
    this.fr = (this.fr || 0) + 1; if (this.fr % 2) return; const c = this.cv, x = c.getContext('2d'); c.style.opacity = Math.min(1, k * 1.1); x.clearRect(0, 0, 384, 216); const n = Math.round(6 + k * 46); for (let i = 0; i < n; i++) { const a = Math.random(), px = Math.random() * 384, py = Math.random() * 216; x.fillStyle = x.strokeStyle = `rgba(${225 + Math.random() * 30},${230 + Math.random() * 25},255,${0.25 + Math.random() * 0.7})`; if (a < 0.8) x.fillRect(px, py, 1, 1); else { x.lineWidth = 0.7; x.beginPath(); x.moveTo(px, py); x.lineTo(px + rand(-9, 9), py + rand(-9, 9)); x.stroke(); } }
  }
}
const P = SpaceRuntime.prototype, reset = P.resetPlay, tick = P.tick;
P.ownEvents = true;   // src/map-events.js stays out of this map
P.resetPlay = function resetPlay(g) { reset.call(this, g); (this.events ||= new SpaceEvents(this)).rt = this; this.events.start(); };
P.tick = function tickAll(dt, g) { tick.call(this, dt, g); if (g.state === 'raid') this.events?.update(dt, g); };
void THREE;
