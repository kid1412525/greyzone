// ============================================================
// GREYZONE — sound direction indicator (音の方向表示).
// Thin arc segments on a ring around the crosshair point toward sounds the player
// could hear: enemy footsteps (sprinting louder, crouch-walking quieter), gunshots
// (long range, red, with a tick; suppressed = short range, dimmer), explosions,
// doors / shutters, airdrop flare / landing, shouts. Intensity = loudness × distance,
// each cue fades over ~1.5 s, ▲ / ▼ marks a source on another floor (metro underground).
// Squadmates (faction 'player', src/squad.js) are drawn friendly-blue; the player's
// own sounds (no position / right at the player) are never shown.
// Hooks: wraps game.audio.sfx / gunshot (positioned calls only) — no change to audio.js.
// Settings: prefs.soundHud (on/off), prefs.soundHudOpacity (src/settings.js).
// ============================================================
import { prefs } from './settings.js';
import { clamp } from './utils.js';

// range = max distance (m) at loudness 1; w = arc thickness (px); life = fade time (s)
const KIND = {
  step: { range: 26, w: 3, life: 1.3 },
  voice: { range: 34, w: 3, life: 1.4 },
  shot: { range: 260, w: 5, life: 1.6, tick: true },
  shotS: { range: 60, w: 4, life: 1.4, tick: true },
  boom: { range: 320, w: 7, life: 1.8, tick: true },
  door: { range: 30, w: 3, life: 1.4 },
  drop: { range: 420, w: 4, life: 1.8 },
};
const SFX_KIND = {
  footstep_dirt: 'step', footstep_metal: 'step', footstep_concrete: 'step',
  shout: 'voice', boss_bark: 'voice', grenade_call: 'voice',
  explosion: 'boom', flashbang: 'boom',
  door: 'door', shutter: 'door', door_unlock: 'door',
  airdrop_flare: 'drop', airdrop_land: 'drop',
};
const MAX_CUES = 16;
const FLOOR_DY = 2.4;   // height difference that counts as "another floor"

/** Clockwise bearing (rad, −π..π, 0 = straight ahead, +π/2 = right) from the player to (x, z). */
export function soundBearing(P, x, z) {
  const ang = Math.atan2(x - P.pos.x, z - P.pos.z);
  let r = -(ang - (P.yaw + Math.PI));
  r = ((r + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return r;
}

export class SoundHud {
  constructor(root, game) {
    this.game = game;
    this.cues = [];
    this.el = document.createElement('div');
    this.el.className = 'h-snd';
    root.appendChild(this.el);
    this.install();
  }

  /** Wrap the audio engine's positioned one-shots (idempotent). */
  install() {
    const A = this.game.audio;
    if (!A || A.__soundHud) return;
    A.__soundHud = this;
    const sfx0 = A.sfx, gun0 = A.gunshot;
    A.sfx = function (name, opts) {
      try { if (opts && opts.pos) A.__soundHud.onSfx(name, opts); } catch (e) { console.warn(e); }
      return sfx0.call(this, name, opts);
    };
    A.gunshot = function (kind, opts) {
      try { if (opts && opts.pos) A.__soundHud.onShot(kind, opts); } catch (e) { console.warn(e); }
      return gun0.call(this, kind, opts);
    };
  }

  /** Bot that made a sound at pos (identity first — bot footsteps pass b.pos — then nearest within 2.2 m). */
  sourceOf(pos) {
    const bots = this.game.bots?.bots || [];
    let best = null, bd = 2.2 * 2.2;
    for (const b of bots) {
      if (b.pos === pos) return b;
      const dx = b.pos.x - pos.x, dz = b.pos.z - pos.z, dy = (b.pos.y + 1) - pos.y;
      const d = dx * dx + dz * dz + dy * dy * 0.25;
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  onSfx(name, o) {
    const kind = SFX_KIND[name];
    if (!kind) return;
    const src = kind === 'step' || kind === 'voice' ? this.sourceOf(o.pos) : null;
    let loud = o.volume == null ? 1 : +o.volume || 0;
    if (kind === 'step') loud = clamp(loud / 0.55, 0.3, 1.6);   // bots: walk 0.5, sprint 0.9, crouch-walk 0.25
    this.add(kind, o.pos, loud, src);
  }

  onShot(cls, o) {
    const src = this.sourceOf(o.pos);
    const sup = !!o.suppressed || !!src?.wdef?.suppressed;
    this.add(sup ? 'shotS' : 'shot', o.pos, (o.volume == null ? 1 : +o.volume || 0) * (cls === 'pistol' ? 0.8 : 1), src);
  }

  /** Register a heard sound. Returns the cue (or null when inaudible / filtered). */
  add(kind, pos, loud = 1, src = null) {
    const g = this.game, P = g.player, K = KIND[kind];
    if (!K || !P || g.state !== 'raid' || P.dead || !prefs.soundHud) return null;
    if (src === P) return null;
    const ex = P.eye || P.pos;
    const dx = pos.x - P.pos.x, dz = pos.z - P.pos.z, dy = (pos.y ?? 0) - (P.pos.y ?? 0);
    const dh = Math.hypot(dx, dz), d = Math.hypot(dh, dy);
    if (d < (kind === 'door' || kind === 'drop' ? 3.5 : 1.2) && !src) return null;   // right at the player = our own
    let range = K.range * Math.sqrt(Math.max(0.05, loud));
    if (Math.abs((pos.y ?? 0) - ex.y) > FLOOR_DY + 1.6) range *= 0.6;   // through floors / ground
    const deaf = g.throwables?.deaf || 0;
    if (deaf > 0) range *= clamp(1 - deaf * 0.25, 0.25, 1);   // flashbang tinnitus
    if (d > range) return null;
    const I = clamp((1 - d / range) ** 0.6 * Math.min(1.2, 0.55 + loud * 0.5), 0.12, 1);
    const friendly = !!src && src.faction === P.faction;
    const vert = Math.abs(dy) > FLOOR_DY ? (dy > 0 ? 1 : -1) : 0;
    const key = src ? src : null;
    let c = key && this.cues.find((q) => q.key === key && q.kind === kind);
    if (!c) {
      while (this.cues.length >= MAX_CUES) this.drop(0);
      const el = document.createElement('div');
      el.className = `h-snd-c k-${kind}${friendly ? ' f' : ''}${K.tick ? ' tick' : ''}`;
      el.innerHTML = '<i></i><s></s><b></b>';
      this.el.appendChild(el);
      c = { key, kind, el, I: 0, t: 0 };
      this.cues.push(c);
    }
    c.x = pos.x; c.z = pos.z; c.vert = vert; c.friendly = friendly;
    c.I = Math.max(c.I * (c.t / K.life), I);
    c.t = c.life = K.life;
    c.el.style.setProperty('--w', `${K.w}px`);
    c.el.style.setProperty('--sp', `${(5 + c.I * 9).toFixed(1)}%`);
    c.el.lastChild.textContent = vert > 0 ? '▲' : vert < 0 ? '▼' : '';
    return c;
  }

  drop(i) { this.cues[i].el.remove(); this.cues.splice(i, 1); }

  clear() { while (this.cues.length) this.drop(0); }

  update(dt) {
    const g = this.game, P = g.player;
    const on = prefs.soundHud && g.state === 'raid' && P && !P.dead;
    if (!on) { if (this.cues.length) this.clear(); this.el.style.display = 'none'; return; }
    this.el.style.display = '';
    this.el.style.opacity = clamp(+prefs.soundHudOpacity || 0.85, 0.1, 1);
    for (let i = this.cues.length - 1; i >= 0; i--) {
      const c = this.cues[i];
      c.t -= dt;
      if (c.t <= 0) { this.drop(i); continue; }
      const r = soundBearing(P, c.x, c.z);
      c.bearing = r;
      const k = c.t / c.life;
      c.el.style.transform = `rotate(${r.toFixed(4)}rad)`;
      c.el.style.opacity = (c.I * Math.min(1, k * 1.6) * (0.55 + 0.45 * Math.min(1, (1 - k) * 12))).toFixed(3);
      c.el.lastChild.style.transform = `translateX(-50%) rotate(${(-r).toFixed(4)}rad)`;
    }
  }
}
