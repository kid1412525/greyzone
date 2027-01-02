// ============================================================
// GREYZONE — recorded sound player (録音素材の再生). Sits on top of the synthesizer engine in audio.js.
//
// The engine asks this class first; whatever it cannot play yet (file still loading, failed, no entry) falls back to the
// synthesizer, so every call site keeps working. Levels come from audio-defs.js, takes from audio-bank.js, the
// surroundings (indoor / outdoor, reverb, floor material, walls in between) from audio-scene.js.
//
//   own shot     close take + stereo tail of the space you stand in (the tail of the previous shot gives way in auto fire)
//   other's shot near / mid / far microphones cross-faded by distance, bullet crack first, report after d / 343 s
//   ambience     outdoor / indoor / underground loops mixed by the scene + single events around the listener
//   music        lobby, exploration, combat loops; stings for deploy, death, extraction, bosses
//   ducking      loud events push ambience and music down for a moment (never footsteps or voices)
//   pocket       somebody walking within 10 m: one's own hands, cases and the reverb leave room at 1-5 kHz for the length of a stride
// ============================================================
import { SampleBank, FILES, SLICES } from './audio-bank.js';
import { SAMPLES, GUN_MIX, gunVoice, HANDLING, SPACES, AMBIENCE, LOAD_FIRST, LOAD_NEXT, LATER, MUSIC } from './audio-defs.js';
import { SoundScene, MAP_SOUND } from './audio-scene.js';
import { touchMode } from './touch-mode.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const rand = (a, b) => a + Math.random() * (b - a);
const vary = (k) => 1 + (Math.random() * 2 - 1) * k;
const amp = (d) => Math.pow(10, d / 20);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
/** Straight lines between points [metres, value] over the logarithm of the distance. */
const along = (T, d) => {
  if (d <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (d < T[i][0]) { const [a, u] = T[i - 1], [b, v] = T[i]; return u + (v - u) * Math.log(d / a) / Math.log(b / a); }
  return T[T.length - 1][1];
};
const LIGHT = 'pistol smg pdw', QUIET = 'pistol smg pdw magnum', MAX_DELAY = 0.6;
const CARRY = [[9, 2.3], [12, 0], [20, -4.2], [60, -10.2], [120, -16.2], [240, -26], [600, -40]];      // how a shot falls off, the same for every gun, with a silencer or without (dB)
const SHOT_LP = [[4, 20000], [10, 13000], [20, 7000], [40, 3500], [60, 2250], [120, 1750], [240, 1200]];      // the air takes the treble (Hz)
const VOICE = [[4, 4.2], [8, 0], [20, -5.8], [45, -14.2], [90, -21]];                                       // … and a voice
const BARE = new Set(['concrete', 'tile', 'wood', 'metal', 'wet'].map((f) => 'footstep_' + f));
const OWN_STEP = [0.13, 0.045];           // fade of one's own steps: start, time constant
// Through a wall, from the floor above, from the floor below: gain (dB), low-pass (12 dB/oct), more reverb, further filters, how long the front is rounded off (s), echo: [s, dB] a second
// arrival. Three kinds of sound, not three levels, steps and shots by the same rule, and each of them different above 300 Hz too, where a telephone begins to play:
//   a wall   takes more the higher it goes, evenly: the lows come through, the middle is thinner, nothing above 2 kHz. No band is louder than it would be without the wall
//   above    the ceiling is struck itself: the thud, and a short dry knock of the boards at 0.9-1.8 kHz (what a telephone still plays of it)
//   below    hollow, without an edge, and a second time 32 ms later
const THROUGH = [['lowshelf', 420, 3.5, 0.7], ['peaking', 1050, 1.2, 0.9]];
const ABOVE = [['peaking', 118, 5, 0.9], ['peaking', 460, 4.5, 0.9]];
const BELOW = [['lowshelf', 150, -2.5, 0.7], ['peaking', 600, 3, 1.0]];
const BELOW_GUN = [['peaking', 125, 3, 0.8], ['peaking', 380, -5, 1.0], ['peaking', 760, 2.5, 1.1]];
const WALL = {
  step: [null, { g: -8, lp: 1250, rev: 1.6, eq: THROUGH }, { g: -11, lp: 640, rev: 1.0, eq: ABOVE, knock: -3, tock: -7 }, { g: -4.5, lp: 950, rev: 3.0, eq: BELOW, ramp: 0.012, echo: [0.032, -4] }],
  // (gi, ri: with the listener indoors, where half of what a shot is made of is the room itself)
  gun: [null, { g: -6, lp: 1250, rev: 1.5, gi: -9.5, ri: 0.8, eq: THROUGH }, { g: -7, lp: 680, rev: 1.2, gi: -7.8, ri: 0.65, eq: ABOVE }, { g: -8.5, lp: 950, rev: 2.8, gi: -12, ri: 1.4, eq: BELOW_GUN, ramp: 0.010, echo: [0.032, -5] }],
  other: [null, { g: -1.5, lp: 2700, rev: 1.3 }, { g: -2.6, lp: 1500, rev: 1.5 }, { g: -3, lp: 1350, rev: 1.6 }],
};
const HEAVY = new Set(['sniper', 'shotgun', 'autoshot', 'dmr', 'battle', 'magnum']);
const HOT = { explosion: 0.4, hit_player: 0.25, flashbang: 0.3, boss_sting: 0.8 };      // what heats up the combat music besides shots
const NEAR = [[1.6, -4.2], [2, -4], [3, -2.5], [4, -1.6], [5, -0.8], [6, 0]];                     // the last metres are told by the scrape getting brighter, not by a step as loud as one's own rifle
const stepLevel = (d) => amp(d < 10 ? 3.0 - 18 * Math.log10(Math.max(d, 1.6) / 2) + along(NEAR, d) : -9.6 - 27.5 * Math.log10(d / 10));      // somebody else's step: 10 m → 2 m = +8.5 dB
const SCRAPE = [[1.6, 13], [2, 12], [2.5, 11], [3, 10.3], [3.5, 9.7], [4, 9.2], [4.5, 8.7], [5, 8.2], [6, 7.5], [10, 6], [18, 1]];     // highs of somebody else's step above 3.6 kHz (dB): brighter with every half metre
const OWN_EQ = [['peaking', 3900, -6, 0.8]];                                                            // one's own soles: the scrape is what covers somebody else's
const SPEECH_LP = [[8, 15000], [20, 7000], [45, 3000], [90, 1800]];
const PICKUP = 60 / 118;                  // one beat of the combat piece: it begins with its last beat
const SUP_FAR = [0, 0, 0], ROLL = { L: 0.8, N: 0.85, M: 1, S: 1.1, H: 1.25 };                            // (how long the ground answers, by class of gun)
const RAIN = 0.60, THUNDER = { thunder_near: 5.5, thunder_far: 7 };                                                  // (dB; the ambience bus it runs into takes 9 of them away again)
const RETURNS = [['ret_a', 0.18, -14], ['ret_b', 0.42, -19], ['ret_c', 0.80, -25]];
const CRACK = 0.36, CRACK_S = 0.8;         // bullet crack of a shot at 20 m; with a silencer (the bullet is as fast as before: a thin crack stays)
const QUIET_RATE = { pistol: 1.04, smg: 0.93, pdw: 1.14, magnum: 0.84, rifle: 1.09, dmr: 1.0, lmg: 0.96, battle: 0.91, autoshot: 0.83, shotgun: 0.79, sniper: 0.75 };      // silenced guns 20 m away share their takes: the bore sets the pitch
const CAN_P = [['peaking', 2100, 3, 0.8], ['peaking', 420, -3.5, 0.9]], CAN_R = [['peaking', 950, 3, 1.0], ['peaking', 2600, -2, 0.9]], CAN_H = [['peaking', 360, 4.5, 0.9], ['highshelf', 1500, -4, 0.7]];      // silenced: a pistol round spits, a rifle round coughs, the big bores thud
const CAN = { pistol: CAN_P, smg: CAN_P, pdw: CAN_P, magnum: CAN_P, rifle: CAN_R, dmr: CAN_R, lmg: CAN_R, battle: CAN_R, sniper: CAN_H, shotgun: CAN_H, autoshot: CAN_H };
const FAR3D = touchMode ? 3 : 10;         // shots from 30-110 m are placed by the head filter too (front / back, time between the ears) while fewer voices than this use it
const UP = Float32Array.from({ length: 65 }, (_, i) => Math.sin(i / 64 * Math.PI / 2));      // equal-power fade
const INDOOR_TAIL = { N: 'L', S: 'H' };   // outdoors five classes of tails, indoors three

export class Recorded {
  /** kit: { Voice, Layer } from audio.js (passed in, so the two modules do not import each other). */
  constructor(engine, kit) {
    this.e = engine;
    this.Voice = kit.Voice; this.Layer = kit.Layer;
    this.bank = null;
    this.scene = new SoundScene();
    this.hand = 'rifle';                // handling set of the weapon in hand (setWeapon)
    this.kind = 'rifle';
    this.game = null;
    this.tail = null;                   // tail of the player's last shot
    this.shotAt = -9; this.burst = 0;
    this.shooters = new Map();          // other people's last shot by place (auto fire: older tails give way)
    this.mus = {};                      // running music loops
    this.lob = 0;                       // which piece the hideout hears next
    this.irs = new Map();
    this._q = { o: null, pos: null, d: 0, me: this };
    this._ctxObj = this._makeCtx();
  }

  // ---------------------------------------------------------------- files
  start() {
    const e = this.e;
    if (this.bank || !e.ctx || !Object.keys(FILES).length) return;
    this.bank = new SampleBank(e.ctx, { lite: e.lite || touchMode, onLoad: (f) => this._loaded(f) });
    const first = LOAD_FIRST.filter((f) => !this.game || f === 'ui' || f === 'x_ui');
    if (this.game) first.unshift('guns1', 'hands', 'steps', 'ir', ...this._mapFiles(this.scene.map));
    this.bank.load(first).then(() => this.bank.load(LOAD_NEXT)).then(() => this.bank.fetchAhead(LATER));
  }

  _mapFiles(id) {
    const A = AMBIENCE[MAP_SOUND[id]?.amb || this.scene.info.amb] || AMBIENCE.outskirts;
    const more = id === 'harbor' || id === 'launch' ? ['spots_sea'] : /space|moon/.test(id || '') ? ['space'] : [];
    if (A.under || (A.spots || []).some((s) => s.set === 'spot_vent')) more.push('tail_deep', 'spots_deep');       // maps that go below ground
    return [A.out?.[0], A.in?.[0], A.under?.[0], 'spots', 'tail_' + ((MAP_SOUND[id] || this.scene.info).out || 'field'), 'tail_urban', 'tail_in', ...more].filter(Boolean);
  }

  /** Raid about to load: fetch what it needs before anything else that is still waiting. */
  prepare(id) {
    if (!this.bank) return;
    this.bank.load(['guns1', 'guns2', 'foes', 'steps', 'hands', 'hits', ...(this._irsDone() ? [] : ['ir']), ...this._mapFiles(id), 'mus_explore', 'foley', 'voice', 'boom', 'stings'], true)
      .then(() => this.bank.fetchAhead(['mus_combat']));            // (decoded when a fight begins)
  }

  setWorld(game) {
    this.game = game || null;
    this.scene.bind(game);
    this.shooters.clear();
    if (!this.bank) return;
    if (game) {
      this.prepare(this.scene.map);
      const keep = new Set(this._mapFiles(this.scene.map));      // long files of other places are freed (the browser cache still has them)
      for (const f of [...this.bank.files.keys()]) if (/^(amb_|tail_|mus_lobby|thunder|space|spots_)/.test(f) && !keep.has(f)) this.bank.drop(f);
    } else {
      for (const f of [...this.bank.files.keys()]) if (/^(amb_|tail_|mus_explore|mus_combat|mus_bossraid|thunder|space|spots_|foes)/.test(f) && f !== 'amb_hideout') this.bank.drop(f);
      const P = MUSIC.lobby.sets;
      this.bank.load([P[this.lob % P.length], 'amb_hideout'], true);
    }
    this._applySpace(true);
  }

  _loaded(file) {
    const e = this.e;
    if (file === 'ir') {                                         // the other spaces are prepared one by one, not in the middle of a fight; then the file itself is no longer needed
      this._applySpace(true);
      const all = Object.keys(SPACES);
      all.forEach((sp, i) => setTimeout(() => { e._safe(() => this._ir(sp)); if (i === all.length - 1 && this._irsDone()) this.bank?.drop('ir'); }, 250 + i * 120));
    }
    else if (file.startsWith('amb_') || file === 'spots') e._safe(() => e._applyAmbience(true));
    else if (file.startsWith('mus_')) e._safe(() => e._applyMusic(false));
  }

  /** Weapon in the player's hands (handling sounds of the next reload). */
  setWeapon(kind) { this.kind = GUN_MIX[kind] ? kind : 'rifle'; this.hand = HANDLING[this.kind]; }

  // ---------------------------------------------------------------- one-shots
  _makeCtx() {
    const me = this;
    return {   // what the `set` functions in audio-defs.js can ask for (floor lookups only when asked)
      get hand() { return me.hand; },
      get blade() { const p = me.game?.player; return me._q.o?.blade ?? (p?.slot === 'melee' ? p.meleeDef?.model || '' : ''); },      // the melee weapon in one's hand (or { blade } of the call)
      get d() { return me._q.d; },
      get big() { return me._q.o?.shell ? 'shell' : me._q.o?.rifle ? 'rifle' : ''; },
      get floor() { const p = me.game?.player?.pos; return p ? me.scene.surface(p) : 'concrete'; },
      get floorAt() { const q = me._q; return q.fl ??= q.pos ? me.scene.surface(q.pos) : this.floor; },
    };
  }

  /** First of the candidate sets that is loaded. */
  _set(s, o) {
    if (typeof s === 'function') s = s(o, this._ctxObj);
    if (typeof s === 'string') return this.bank.has(s) ? s : null;
    for (const x of s) if (this.bank.has(x)) return x;
    return null;
  }

  /** Play `name` from the recordings. syn = the synth definition (defaults for prio / ref …). Returns false → use the synth. */
  sfx(name, syn, o, volume, pitch, pos) {
    if (HOT[name]) this.warm(HOT[name]);
    const S = SAMPLES[name], e = this.e, B = this.bank;
    if (!S || !B) return false;
    const l = e._lis, d = pos ? e._dist(pos) : 0;
    this._q.o = o; this._q.pos = pos; this._q.d = d; this._q.fl = null;
    const set = this._set(S.set, o);
    if (!set) {
      const f = typeof S.set === 'string' && B.home(S.set);
      if (!f || !B.asleep(f)) return false;
      this._late(f, () => this.sfx(name, syn, o, volume, pitch, pos));
      return true;
    }
    if (S.max) { const same = e._voices.filter((v) => v.name === name); if (same.length >= S.max) same[0].kill(); }
    if (S.run) { const R = this.runs?.get(name + (pos ? Math.round(pos.x) + ',' + Math.round(pos.z) : '')); if (R && !R.v.dead && !R.v.killing && e.ctx.currentTime < R.until) { this._keep(R, e.ctx.currentTime + S.run); return true; } }
    const st = S.step && pos, near = st && d < 16;             // somebody walking close by must not be the first thing to go in a firefight
    const prio = near ? 3 : S.prio ?? syn?.prio ?? 2, far = S.duck && pos;
    const v = e._newVoice(name, prio);
    if (!v) return true;
    const smp = B.pick(set), ref = S.ref ?? syn?.ref ?? 3, va = S.vary ?? syn?.vary ?? 0.05;
    const C = e.cat[S.cat], ui = S.ui && !pos;
    const bus = ui ? e.ui : C ? C.out : S.soft ? e.soft : e.world;
    const now = e.ctx.currentTime, delay = far ? Math.min(d / 343, MAX_DELAY) : S.step ? rand(0, pos ? 0.024 : 0.012) : 0, t = now + 0.004 + delay;      // (nobody walks like a clock: ±3 % of a stride)
    v.out.gain.value = amp((S.lv || 0) + (S.trim ? S.trim(o, this._ctxObj) : 0) + (S.menu && this.game ? -6 : 0)) * volume * smp.gain * (S.step ? amp(rand(-0.7, 0.7)) * (pos ? 1 : 0.40 * amp(S.own || 0)) : vary(va * 0.8));      // (menus are quieter in the field than at home)
    const bl = pos ? this.scene.blocked(l, pos, S.step ? 1.0 : 0.3, S.step ? 1.6 : 0.8) : 0, W = bl >= 1 ? WALL[S.step ? 'step' : 'other'][bl | 0] : null;
    let lp = pos ? clamp(20000 / (1 + d / (far ? 16 : 26)), 900, 20000) : 20000;
    if (S.speech && pos) lp = along(SPEECH_LP, d);
    if (W) lp = Math.min(lp, W.lp); else if (bl > 0) lp = Math.min(lp, 8500);
    if (S.step && volume < 0.3) lp = Math.min(lp, 2400);          // sneaking: rolled-off, no scrape
    const send = ui ? 0 : (S.reverb ?? syn?.reverb ?? 0.08) * (S.soft && !pos && this.scene.want ? 2 : 1)       // hands in a room: the room answers a little
      * (st ? clamp(1.1 - d / 20, 0.22, 1) * lerp(1, 0.42, clamp((d - 8) / 5, 0, 1)) : 1);      // steps far off stay on their side: the room around the listener must not blur them
    this._route(v, { pos, aim: st && !W ? this._feet(pos) : pos, d, bus, rev: C ? C.rev : e.reverbIn, reverb: send * (W ? W.rev : 1), ref, lp, gain: W ? amp(W.g) : 1, eq: W ? W.eq : S.step && !pos ? OWN_EQ : st ? this._bearing(l, pos, d) : S.eq || null, q: W ? 0.707 : 0.5,
      // a person coming closer: 12 dB from 10 m to 2 m, and the last metres bring back the scrape of the sole (straight below, the head filter of the panner takes it away)
      att: st ? stepLevel(d) : S.speech ? amp(along(VOICE, d)) : null, shelf: near && !W ? along(SCRAPE, d) : 0 });
    if (st && !W) this.pocket(d, volume);                      // (nothing makes room for somebody behind a wall: it would give him away)
    const cut = S.step && !pos ? OWN_STEP : S.cut;             // one's own steps and cases: short, no tail that covers somebody else's
    if (cut) v.out.gain.setTargetAtTime(0, t + cut[0], cut[1]);
    const r = pitch * vary(va * 0.6);
    const soft = Math.max(W?.ramp || 0, S.ramp || 0);
    if (!S.run) this._slice(v, smp, t, r, soft ? 1 / (smp.gain || 1) : null, null, soft);
    if (S.run) return this._running(v, smp, name, S, pos, ref, now);
    const k = 1 / (smp.gain || 1);                             // the voice carries the level of the main take; layers bring their own
    if (W?.echo) this._slice(v, smp, t + W.echo[0], r * 0.99, amp(W.echo[1]) * k, null, W.ramp || 0);
    if (W?.knock && B.has('step_wood_run')) this._slice(v, B.pick(volume >= 0.75 ? 'step_wood_run' : 'step_wood_walk'), t, vary(0.05) * 0.92, amp(W.knock) * k);      // the boards of the ceiling, whatever lies on them
    if (W?.tock && volume >= 0.3 && B.has('step_wood_walk')) {      // … and the edge of that knock, 20 ms of it: the filters of the ceiling do not touch it
      const bp = v.filter('bandpass', 1300, 1.1), g = v.gain(0), a = amp(W.tock) * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.002); g.gain.setTargetAtTime(0, t + 0.012, 0.006); bp.connect(g); g.connect(v.ag || v.out);
      this._slice(v, B.pick('step_wood_walk'), t, vary(0.08), 1, bp);
    }
    if (S.with) for (const w of S.with) if (Math.random() < (w.chance ?? 1) && B.has(w.set)) this._slice(v, B.pick(w.set), t + (w.delay || 0), vary(0.08), amp(w.lv) * k);
    // webbing and rifle move with every stride: heard close by, also when walking
    if (S.step && volume >= (pos ? 0.4 : 0.7) && d < 26 && B.has('gear')) {
      const bare = BARE.has(name), near2 = clamp((d - 2) / 14, 0, 1);       // (a hard floor is silent behind the heel: there every rustle would stand alone)
      if (Math.random() < (bare ? 0.3 : 0.5)) this._slice(v, B.pick('gear'), t + rand(0.02, bare ? 0.10 : 0.18), vary(0.22), amp((pos ? -17 - 6 * near2 - (volume < 0.7 ? 2 : 0) : -20) - (bare ? 7 : 0) - rand(0, 4)) * k, null, 0.02);
    }
    v.finish(0.15);
    if (S.duck) this.duck(S.duck * clamp(1.15 - d / 160, 0.15, 1), 0.35, 1.6, delay);
    return true;
  }

  /** A machine that runs: one piece of it goes round without a seam (the take is made for it), for as long as the map keeps asking for it: every call within S.run seconds carries it on. */
  _running(v, smp, name, S, pos, ref, now) {
    const src = this.e.ctx.createBufferSource(); src.buffer = smp.buf; src.loop = true; src.loopStart = smp.off; src.loopEnd = smp.off + smp.dur;
    src.connect(v.out); src.start(now + 0.01, smp.off + rand(0, smp.dur * 0.9)); v.srcs.push(src); v.track(src);
    const L = { v, pos: { x: pos?.x || 0, y: pos?.y || 0, z: pos?.z || 0 }, at: !!pos, ref, src, gain: v.ag?.gain }, g = v.out.gain, w = g.value;
    g.setValueAtTime(0, now); g.linearRampToValueAtTime(w, now + 0.8);
    this._keep(L, now + S.run); (this.runs ||= new Map()).set(name + (pos ? Math.round(pos.x) + ',' + Math.round(pos.z) : ''), L);
    return true;
  }

  /** Its end stands on the audio clock and is moved on by every call: it fades by itself even when nothing calls tick() any more (back in the hideout, a tab in the background). */
  _keep(L, until) {
    const g = L.v.out.gain;
    if (L.until) g.cancelScheduledValues(L.until);
    L.until = until; g.setTargetAtTime(0, until, 0.25); L.src.stop(until + 1.5); L.v.end = until + 1.5; L.v.finish(0.1);
  }

  /** The raid is over: no machine runs on into the hideout. */
  stopRuns() {
    const now = this.e.ctx.currentTime;
    for (const { v, src } of this.runs?.values() || []) if (!v.dead && !v.killing) { const g = v.out.gain; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.setTargetAtTime(0, now, 0.15); src.stop(now + 1); v.end = now + 1; v.finish(0.1); }
    this.runs?.clear();
  }

  /** Where the feet of somebody on the same floor are heard: never more than 20 degrees below the horizon. Within 4 m they are so steep below the ear that the head filter
   *  takes the treble away (a different piece of it from every side) and pulls left and right together. A floor further down stays where it is. */
  _feet(pos) {
    const l = this.e._lis, dy = pos.y - l.y, h = Math.hypot(pos.x - l.x, pos.z - l.z), low = -0.364 * h;
    return dy < low && dy > -3.4 && h > 0.05 ? { x: pos.x, y: l.y + lerp(dy, low, clamp((dy + 3.4) / 0.8, 0, 1)), z: pos.z } : pos;
  }

  /** 10 m and more away the head filter alone says little about front and back: what the ears themselves do there is helped along. Behind: 3-8 kHz in the shadow of the ears, a little more at
   *  1 kHz; in front and at the sides: the scrape of the sole a little clearer. */
  _bearing(l, pos, d) {
    const x = pos.x - l.x, z = pos.z - l.z, h = Math.hypot(x, z) || 1, f = Math.hypot(l.fx, l.fz) || 1, c = (x * l.fx + z * l.fz) / h / f, k = clamp((d - 7) / 6, 0, 1), back = clamp(-c, 0, 1);
    return [['peaking', 4300, k * (5 - 0.2 * clamp(c, 0, 1) - 8.6 * back) - (1 - k) * 5 * clamp(back * 1.4, 0, 1), 0.7], ['peaking', 1050, k * 2 * back, 0.9]];
  }

  /** Something from a file that sleeps: wake it and play the moment it is there (a second and a half later nobody needs it any more). */
  _late(file, play) {
    const B = this.bank, t = performance.now();
    B.load([file], true).then(() => { if (B.state(file) === 'ready' && performance.now() - t < 1500) this.e._safe(play); });
  }

  /** dry → low-pass → distance gain → panner → bus, reverb send before the panner. */
  _route(v, { pos, aim = pos, d, bus, rev, reverb, ref, lp, q = 0.5, eq = null, gain = 1, att = null, shelf = 0, head = d < 30, even = true }) {
    const e = this.e;
    let n = v.out;
    if (lp < 19000) { const f = v.filter('lowpass', lp, q); n.connect(f); n = f; }
    if (eq) for (const [type, fr, g, w] of eq) if (Math.abs(g) > 0.3) { const f = v.filter(type, fr, w); f.gain.value = g; n.connect(f); n = f; }
    if (shelf > 0.5) { const f = v.filter('highshelf', 3600); f.gain.value = shelf; n.connect(f); n = f; }
    if (!pos) {
      n.connect(bus);
      if (reverb > 0) { const s = v.gain(reverb); n.connect(s); s.connect(rev); }
      return n;
    }
    att = (att ?? ref / (ref + Math.max(0, d - ref))) * gain;
    v.head = head && !e.lite;
    const ag = v.gain(att * (v.head || !even ? 1 : 1.4)), pn = v.track(      // (the plain panner is 3 dB softer than the head filter: no step at 30 m, none in lite mode)
      e._panner(aim, d, v.head));
    v.ag = ag; n.connect(ag); ag.connect(pn); pn.connect(e._bus3(bus));
    if (reverb > 0) { const s = v.gain(reverb * Math.sqrt(att) * (1 + Math.min(d / 40, 1.2))); n.connect(s); s.connect(rev); }
    return n;
  }

  /** Start a take on voice v at time t. ramp: seconds the head is rounded off over (far shots). */
  _slice(v, smp, t, rate = 1, gain = null, dest = null, ramp = 0) {
    if (!smp) return null;
    const c = this.e.ctx, s = c.createBufferSource();
    s.buffer = smp.buf; s.playbackRate.value = clamp(rate, 0.25, 4);
    let n = s;
    if (gain != null) { const g = v.gain(gain * (dest ? 1 : smp.gain)); if (ramp > 0.0005) { const w = g.gain.value; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(w, t + ramp); } s.connect(g); n = g; }
    n.connect(dest || v.out);
    s.start(Math.max(t, c.currentTime), smp.off, smp.dur);
    v.srcs.push(s); v.track(s);
    v.extend(t + smp.dur / s.playbackRate.value);
    return s;
  }

  // ---------------------------------------------------------------- guns
  /** Returns false when the recordings of this gun are not loaded. */
  gunshot(kind, { suppressed: sup = false, pos = null, volume = 1, d = 0, gun = null, muzzle = null } = {}) {
    const e = this.e, B = this.bank;
    if (!B) return false;
    if (!GUN_MIX[kind]) kind = 'rifle';
    const M = GUN_MIX[kind], close = kind + (sup ? '_s' : '_c');
    if (!B.has(close)) return false;
    const now = e.ctx.currentTime, lv = amp((pos ? M.foe ?? M.lv : M.lv) + (sup ? (pos ? -10 : M.sup ?? -5.5) : 0)) * volume, G = e.cat.gun;
    this.warm((pos ? clamp(1 - d / 140, 0, 1) : 1) * (HEAVY.has(kind) ? 0.22 : 0.075));
    if (d < 140) this.heard = now;
    if (!pos) {
      const v = e._newVoice('gun', 6);
      if (!v) return true;
      const t = now + 0.003, smp = B.pick(close);
      const auto = now - this.shotAt < 0.16, n = this.burst = auto ? this.burst + 1 : 0;
      const V = gunVoice(gun, muzzle, sup);   // 銃と消音器ごとの違い（audio-defs.js）
      const k = lv * amp(V.lv) * smp.gain * vary(0.07) * amp(n ? (sup ? M.autoS ?? M.auto : M.auto) || 0 : 0);
      this.shotAt = now;
      v.out.gain.value = k;
      if (auto) v.out.gain.setTargetAtTime(k * 0.32, t + 0.042, 0.015);      // automatic fire: every round stands on its own
      let o = v.out;
      if (n) { const f = v.filter('lowshelf', 170); f.gain.value = -2; o.connect(f); o = f; }     // … and the pressure of the rounds does not pile up
      for (const [type, freq, gdB, q] of V.f) { const b = v.filter(type, freq, q); b.gain.value = gdB; o.connect(b); o = b; }
      o.connect(G.out);
      const s = v.gain((this.scene.want ? 0.07 : 0.03) * (n ? 0.5 : 1)); v.out.connect(s); s.connect(G.rev);
      this._slice(v, smp, t, vary(0.018) * V.rate);
      v.finish(0.1);
      this._tail(M, sup, volume, t);
      this.duck(sup ? 4 : 11, 0.12, 0.7);
      return true;
    }
    // ---- somebody else
    const l = e._lis, bl = this.scene.blocked(l, pos, 0, 0.2), W = bl >= 1 ? WALL.gun[bl | 0] : null;
    const v = e._newVoice('gun', 4);
    if (!v) return true;
    const t = now + 0.003 + Math.min(d / 343, MAX_DELAY);
    const wn = clamp((44 - d) / 32, 0, 1), wf = sup ? 0 : clamp((d - 62) / 50, 0, 1), wm = Math.max(0, 1 - wn - wf);
    v.out.gain.value = lv * vary(0.06);
    // three cues that all go one way with distance, for every gun and with every silencer: softer (6 dB from 20 to 60 m, 6 dB more to 120 m), duller, and a rounder head
    // (half a millisecond at 20 m, 2.5 ms at 60 m, 5-6 ms from 120 m on; the ramp is what the takes themselves do not bring). M.far: what the takes of a gun do differently at 20 / 60 / 120 m.
    const T = sup ? M.farS || SUP_FAR : M.far, own = T ? along([[20, T[0]], [60, T[1]], [120, T[2]]], d) : 0, att = amp(along(CARRY, d) + own), ramp = Math.max(W?.ramp || 0, d < 14 ? 0 : Math.min(0.012, 0.00125 * (d / 20) ** 1.15));
    let lp = along(SHOT_LP, d);
    if (W) lp = Math.min(lp, W.lp);
    const pres = clamp((d - 10) / 10, 0, 1), eq = [['peaking', 1250, 4.5 * pres * lerp(1, 0.4, clamp((d - 60) / 60, 0, 1)), 0.8], ['peaking', 145, -3 * pres * clamp((110 - d) / 50, 0, 1), 1]];
    if (sup && d > 24) eq.push(['highshelf', 2300, -5.5 * clamp((d - 24) / 60, 0, 1), 0.7], ['peaking', 850, 1.5 * clamp((d - 24) / 60, 0, 1), 0.8]);      // (the takes of a loud gun lose their top on the way, those of a silenced one do not: with it the air takes the same from both)      // what a gun 20-60 m away is recognised by lies at 0.8-2 kHz
    if (sup) {
      const F = CAN[kind] || CAN.rifle, small = QUIET.includes(kind) ? clamp((d - 10) / 5, 0, 1) * clamp((60 - d) / 30, 0, 1) : 0;
      for (const f of F) eq.push(f);
      if (small) eq.push(['peaking', 1800, (kind === 'pistol' ? 4 : 2.5) * small, 0.6]);
    }
    const out = !this.scene.want, head = d < 30 || (d < 110 && e._voices.reduce((n, x) => n + (x.head ? 1 : 0), 0) < FAR3D);
    this._route(v, { pos, d, head, bus: G.out, rev: G.rev, reverb: (out ? 0.10 + Math.min(d, 200) * 0.0004 : 0.24) * (sup ? 0.35 : 1) * (W ? (out ? W.rev : W.ri) : 1), ref: 12, att, lp, q: W ? 0.707 : 0.5, eq: W?.eq ? eq.concat(W.eq) : eq, gain: W ? amp(out ? W.g : W.gi) : 1 });
    const r = vary(0.02);
    if (wn > 0.03) this._slice(v, B.pick(close), t, r, Math.sqrt(wn), null, ramp);
    if (wm > 0.03) this._slice(v, B.pick(sup ? (QUIET.includes(kind) ? 'quiet_p' : 'quiet_r') : kind + '_m') || B.pick(close), t, sup ? r * QUIET_RATE[kind] : r, Math.sqrt(wm), null, ramp);
    if (wf > 0.03) this._slice(v, B.pick(kind + '_f') || B.pick(kind + '_m') || B.pick(close), t, r, Math.sqrt(wf), null, ramp);
    if (W?.echo) this._slice(v, B.pick(sup ? (QUIET.includes(kind) ? 'quiet_p' : 'quiet_r') : kind + '_m') || B.pick(close), t + W.echo[0], r * 0.98, amp(W.echo[1]), null, ramp);
    // the bullet is faster than its bang: a crack first (rifles; subsonic / pistol rounds have none)
    if (d > 20 && !W && !LIGHT.includes(kind) && kind !== 'shotgun' && kind !== 'autoshot' && kind !== 'magnum' && B.has('crack')) {
      this._slice(v, B.pick('crack'), now + 0.003 + Math.min(d / 900, MAX_DELAY * 0.4), vary(0.06), CRACK * (sup ? CRACK_S : 1) * (M.crack ?? 1) * Math.min(1, (20 / d) ** 0.95), null, ramp * 0.5);
    }
    // out of doors the ground answers, never twice at the same times (±15 %) or the same pitch; each return duller and softer than the one before
    if (d > 26 && out && B.has('ret_a')) {
      const far = (1 - wn) * (sup ? 0.7 : 1), sz = ROLL[M.cls] || 1;
      RETURNS.forEach(([set, at, dB], i) => { if ((i < 1 || !e.lite) && B.has(set)) this._slice(v, B.pick(set), t + at * sz * vary(0.15), r * vary(0.02), amp(dB + 3 * (sz - 1) / 0.25) * far); });
    }
    v.finish(0.15);
    // automatic fire from one place: the roll of the older shots gives way to the new one
    const key = kind + Math.round(pos.x / 4) + ',' + Math.round(pos.z / 4), p = this.shooters.get(key);
    if (p && now - p.at < 0.4 && !p.v.dead) this._fadeOut(p.v, t, 0.05, 0.3);
    if (p && now - p.at < 0.16) {                       // … and dips before the next round; the last one gets its roll back
      const g = v.out.gain, k = g.value;
      g.setTargetAtTime(k * 0.4, t + 0.036, 0.015); g.setTargetAtTime(k, t + 0.1, 0.05);
    }
    this.shooters.set(key, { v, at: now });
    if (this.shooters.size > 40) for (const [k, q] of this.shooters) if (now - q.at > 3) this.shooters.delete(k);
    if (d < 70) this.duck((sup ? 2 : 7) * (1 - d / 80), 0.10, 0.6, d / 343);
    if (d > 14) this.shotDip(Math.min(d / 343, MAX_DELAY));
    return true;
  }

  _fadeOut(v, t, tc, cut) {
    try {
      const g = v.out.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(0, t, tc);
      v.end = Math.min(v.end, t + cut); v.finish(0.05);
    } catch (err) { /* voice already gone */ }
  }

  _tail(M, sup, volume, t) {
    const e = this.e, B = this.bank, sp = this.scene.active ? this.scene.env : 'field';
    const S = SPACES[sp] || SPACES.field, set = [sp, S.like].flatMap((q) => (q ? [`tail_${q}_${M.cls}`, `tail_${q}_${INDOOR_TAIL[M.cls] || M.cls}`] : [])).find((q) => B.has(q));
    if (!set) return;
    if (e.vacuum > 0.9) return;                        // nothing answers in a vacuum
    const now = e.ctx.currentTime, p = this.tail, gap = p ? now - p.at : 9;
    if (p && gap < 0.6 && !p.v.dead) this._fadeOut(p.v, t, gap < 0.16 ? 0.02 : 0.055, 0.4);
    const v = e._newVoice('guntail', 5);
    if (!v) return;
    const smp = B.pick(set);
    const inn = S.press || 0;                          // walls close by press on every round, not only on the last one
    const k = amp(M.lv + M.tail + S.tail + (sup ? -17 - inn * 6 : 0)) * (1 - e.vacuum) * volume * smp.gain * vary(0.06);
    v.out.gain.value = k;
    if (gap < 0.16) { v.out.gain.value = k * (0.15 + 0.3 * inn); v.out.gain.setTargetAtTime(k * (inn ? 1 : 1.3), t + 0.08, 0.04); }     // in a burst only the last round is answered: the moment the trigger is let go the place opens up
    const cut = sup ? 21 : M.cut;                      // a lighter gun of the class dies away faster, along one line from the start; a silenced one is gone in a second
    if (cut) v.out.gain.setTargetAtTime(0, t + (gap < 0.16 ? 0.24 : 0.05), 8.686 / cut);
    let n = v.out;
    if (sup) { const f = v.filter('lowpass', 2600, 0.5); n.connect(f); n = f; }
    n.connect(e.gunTail);
    this._slice(v, smp, t + 0.002, (M.rate || 1) * vary(0.03));
    v.finish(0.1);
    this.tail = { v, at: now };
  }

  /** Loud event: ambience and music step back for a moment (steps, voices and handling do not). */
  duck(dB, hold = 0.12, rel = 0.7, delay = 0) {
    const e = this.e;
    if (!e.ambDuck || dB < 0.5) return;
    const t = e.ctx.currentTime + delay;
    for (const [node, k] of [[e.ambDuck, 1], [e.musDuck, 0.45]]) {
      const g = node.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(amp(-dB * k), t, 0.012);
      g.setTargetAtTime(1, t + hold, rel / 2.6);
    }
  }

  /** A step at d metres, in sight: for as long as it sounds, one's own hands, cases and the reverb make room at 1-5 kHz. Down in 30 ms, back in 350 ms, for every step on its own. Ambience,
   *  rain and music never move: a wind that opens up says "there is somebody" before the step itself does. They are a little thinner there all the time instead (audio.js ambDip, musDip). */
  pocket(d, volume) {
    const e = this.e;
    if (d > 12 || volume < 0.3 || !e.softDip) return;
    const t = e.ctx.currentTime, k = lerp(1, 0.6, clamp((d - 3) / 7, 0, 1)) * Math.min(1, 0.6 + 0.5 * volume), P = this._pk;
    const deep = P && t < P.t ? Math.max(k, P.k) : k;          // two people: the nearer one counts
    this._pk = { t: t + 0.25, k };
    this._bend(e.softDip.gain, -deep * 6, t, 0.01, 0.10, 0.12);
  }

  /** Somebody shoots: rain, wind and music leave 300 Hz - 2 kHz to the report (3.5 dB, down in 20 ms, back in 300 ms). */
  shotDip(delay = 0, k = 1) {
    const e = this.e, t = e.ctx.currentTime + delay;
    if (e.ambShot) for (const f of [e.ambShot, e.musShot]) this._bend(f.gain, -3.8 * k, t, 0.007, 0.09, 0.10);
  }

  /** A parameter goes to v (time constant a), stays for `hold` seconds and comes back to 0 (time constant r). */
  _bend(p, v, t, a, hold, r) { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, a); p.setTargetAtTime(0, t + hold, r); }

  // ---------------------------------------------------------------- surroundings
  /** Called with every listener update: scene rays at 4 Hz, then reverb and ambience follow. */
  tick() {
    const e = this.e;
    if (!e.ctx) return;
    const now = e.ctx.currentTime;
    if (this.runs?.size) for (const [k, R] of this.runs) {      // running machines: louder and softer as one walks, gone when nobody asks for them any more
      if (R.v.dead || R.v.killing) this.runs.delete(k);
      else if (now > R.until) this.runs.delete(k);
      else if (R.at && R.gain) { const d = e._dist(R.pos); R.gain.setTargetAtTime(R.ref / (R.ref + Math.max(0, d - R.ref)), now, 0.15); }
    }
    if (this.scene.update(e._lis, now)) this._applySpace();
    if (now - (this._mixT || 0) > 0.2) { this._mixT = now; this._mixAmbience(now); this._mixMusic(now); if (this.game && this.bank?.idle('stings') > 45) this.bank.nap('stings'); }
  }

  _irsDone() { return Object.keys(SPACES).every((sp) => this.irs.has(sp + (this.e.lite ? 'l' : ''))); }

  /** Impulse response of a space at the output rate, unit energy (SPACES.wet is the level). */
  _ir(sp) {
    const e = this.e, key = sp + (e.lite ? 'l' : '');
    let b = this.irs.get(key);
    if (b || !this.bank.has('ir_' + sp)) { if (!b && this.bank.state('ir') === 'none') this.bank.load(['ir']); return b || null; }
    const s = this.bank.pick('ir_' + sp, 0), sr = e.ctx.sampleRate, k = s.buf.sampleRate, q = k / sr;
    const n = Math.floor(Math.min(s.dur, e.lite ? 0.9 : SPACES[sp].len || 2.4) * sr), a = Math.floor(s.off * k), f0 = Math.floor(n * 0.8);
    b = e.ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const src = s.buf.getChannelData(c), o = b.getChannelData(c);
      if (q === 1) o.set(src.subarray(a, a + n)); else for (let i = 0; i < n; i++) { const x = i * q, j = x | 0; o[i] = src[a + j] * (1 - x + j) + src[a + j + 1] * (x - j); }
      for (let i = f0; i < n; i++) o[i] *= (n - i) / (n - f0);
      let sum = 1e-9; for (let i = 0; i < n; i++) sum += o[i] * o[i];
      const g = 1 / Math.sqrt(sum); for (let i = 0; i < n; i++) o[i] *= g;
    }
    this.irs.set(key, b);
    return b;
  }

  _applySpace(force = false) {
    const e = this.e, sp = this.scene.active ? this.scene.env : 'room';
    if (!this.bank || (sp === this.space && !force)) return;
    const b = this._ir(sp);
    if (!b) return;
    this.space = sp;
    e.setSpace(b, (SPACES[sp] || SPACES.field).wet);
  }

  // ---------------------------------------------------------------- ambience
  /** Recorded ambience for 'raid' / 'hideout' as a Layer, or null while the files are missing. */
  ambience(name) {
    const e = this.e, B = this.bank;
    if (!B) return null;
    if (name === 'hideout') return B.has('amb_hideout') ? this._mkHideout() : null;
    if (name !== 'raid') return this._mkPlain(name);
    const set = this.scene.info.amb, A = AMBIENCE[set] || AMBIENCE.outskirts;
    if (!B.has(A.out[0])) return null;
    const L = new this.Layer(e, e.ambBus, 2.5), c = e.ctx;
    L.mix = {};
    const add = (k) => {
      if (!A[k] || L.mix[k] || !B.has(A[k][0])) return;
      const f = L.filter('lowpass', 20000, 0.4), g = L.gainNode(0), p = L.gainNode(1);
      const w = k === 'out' && A.whistle ? L.filter('peaking', A.whistle[0], A.whistle[2]) : null;
      this._wander(L, A[k][0], f); if (w) { w.gain.value = 0; f.connect(w); w.connect(p); } else f.connect(p); p.connect(g); g.connect(L.gain);
      L.mix[k] = { f, g, lv: amp(A[k][1]), w, dip: w ? A.whistle[1] : 0 };
      if (k === 'out' && !L.suit) {                                    // wind is never even: weak, middling and strong stretches of 10 s to a minute, and now and then it drops for half a minute
        const blow = () => {
          const calm = Math.random() < 0.16, t = c.currentTime;
          p.gain.setTargetAtTime(amp(calm ? rand(-9, -6.5) : rand(-4.5, 2.5)), t, calm ? rand(3, 5) : rand(1.5, 6)); L.after(calm ? rand(20, 38) : rand(8, 50), blow);
        };
        L.after(rand(4, 14), blow);
      }
      if (k !== 'out' && A.fans) L.every(30, 60, () => {              // machines cut out now and then: a few seconds in which the building is almost quiet
        const t = c.currentTime, u = t + rand(5, 11);
        p.gain.setTargetAtTime(amp(-rand(5, 7.5)), t, 0.9); p.gain.setTargetAtTime(1, u, 1.3);
      }, rand(12, 40));
    };
    add('out'); add('in'); add('under');
    L.add = add;
    L.key = 'raid:' + set; L.suit = A.suit;
    for (const s of A.spots || []) L.every(s.gap[0], s.gap[1], () => this._spot(L, s), rand(1, s.gap[1]));
    if (A.war) e._farFire(L);
    this._mixAmbience(c.currentTime, L, true);
    return L;
  }

  /** A bed the map switches itself (space_in / space_out): one loop + its events, no indoor / outdoor mix. */
  _mkPlain(name) {
    const A = AMBIENCE[name], e = this.e;
    if (!A) return null;
    if (!this.bank.has(A.out[0])) { this.bank.load([A.out[0], 'space'], true); return null; }
    const L = new this.Layer(e, e.ambBus, 1.4), g = L.gainNode(amp(A.out[1]));
    this._wander(L, A.out[0], g); g.connect(L.gain);
    for (const s of A.spots || []) L.every(s.gap[0], s.gap[1], () => this._spot(L, s, true), rand(2, s.gap[1]));
    L.key = name;
    return L;
  }

  _spot(L, s, plain = false) {
    const e = this.e, B = this.bank, S = this.scene, k = S.want > 0.5, u = S.under;
    if (!B.has(s.set)) return;
    if (L.suit && e.vacuum > 0.5) return;
    if (!plain && (s.where === 'out' && k || s.where === 'in' && (!k || u) || s.where === 'under' && !u)) return;
    const pos = e._around(s.r[0], s.r[1], rand(s.y[0], s.y[1]) - 1.6), d = e._dist(pos);
    const v = new this.Voice(e, 1, 'layer', true), smp = B.pick(s.set);
    v.out.gain.value = amp(s.lv) * smp.gain * vary(0.25);
    const inside = !plain && k && s.where !== 'in' && s.where !== 'under';
    this._route(v, { pos, d, even: false, bus: L.gain, rev: e.reverbIn, reverb: s.wet ?? 0.22, ref: s.ref, lp: inside ? 1300 : clamp(20000 / (1 + d / 45), 1500, 20000) });
    this._slice(v, smp, e.ctx.currentTime + 0.05, vary(0.07));
    L.voices.add(v); v.onDone = () => L.voices.delete(v);
    v.finish();
  }

  /** Mix the loops by how enclosed the listener is. */
  _mixAmbience(now, L = this.e._amb, snap = false) {
    if (!L?.mix) return;
    const S = this.scene, k = (S.active ? S.indoor : 0) * (L.suit ? 1 - this.e.vacuum : 1), u = S.under ? 1 : 0;
    L.u = L.u == null || snap ? u : lerp(L.u, u, 0.35);
    const o = S.active ? S.open : 1, M = L.mix, set = (n, v, tc = 0.35) => { if (snap) n.value = v; else n.setTargetAtTime(v, now, tc); };
    const leak = L.suit ? 0 : (1 - L.u) * (0.10 + 0.40 * o);
    if (M.out) { set(M.out.g.gain, M.out.lv * lerp(1, leak, k)); set(M.out.f.frequency, lerp(20000, 500 + 3800 * o, Math.sqrt(k))); if (M.out.w) set(M.out.w.gain, M.out.dip * k); }
    if (M.in) set(M.in.g.gain, M.in.lv * k * (M.under ? 1 - L.u : 1));
    if (M.under) set(M.under.g.gain, M.under.lv * k * L.u);
  }

  /** A bed without a period: every 15-27 s it moves on to another place of the recording, one it has not just been to, at a slightly different speed (3 s of equal-power
   *  cross-fade, one buffer, two sources at most). */
  _wander(L, set, dest) {
    const c = this.e.ctx, smp = this.bank.pick(set, 0), F = 3;
    if (smp.dur < 24) { this._loop(L, set, dest); return; }
    let cur = null, at = Math.random() * smp.dur;
    const been = [], away = (x) => been.reduce((m, y) => { const q = Math.abs(x - y); return Math.min(m, q, smp.dur - q); }, smp.dur);      // how far x is from the places used last
    const turn = () => {
      if (cur && c.currentTime < cur.t + F + 1) { L.after(4, turn); return; }       // the clock stood still (page in the background)
      const t = c.currentTime + 0.05, s = c.createBufferSource(), g = c.createGain(), lv = smp.gain * amp(rand(-0.9, 0.5)), was = cur, rate = rand(0.94, 1.05);
      s.buffer = smp.buf; s.loop = true; s.loopStart = smp.off; s.loopEnd = smp.off + smp.dur; s.playbackRate.value = rate;
      s.connect(g); g.connect(dest);
      if (was) {
        been.push(at, (at + (t - was.t) * was.rate) % smp.dur); while (been.length > 5) been.shift();
        at = Array.from({ length: 8 }, () => Math.random() * smp.dur).reduce((a, b) => (away(b) > away(a) ? b : a));
        g.gain.value = 0; g.gain.setValueCurveAtTime(UP.map((x) => x * lv), t, F);
        was.g.gain.setValueCurveAtTime(UP.map((x, i) => UP[64 - i] * was.lv), t, F); was.s.stop(t + F + 0.05);
      } else g.gain.value = lv;
      s.start(t, smp.off + at);
      s.onended = () => { for (const [list, x] of [[L.srcs, s], [L.nodes, s], [L.nodes, g]]) { const i = list.indexOf(x); if (i >= 0) list.splice(i, 1); } s.disconnect(); g.disconnect(); };
      L.srcs.push(s); L.track(s); L.track(g);
      cur = { s, g, lv, t, rate };
      L.after(rand(15, 27), turn);
    };
    turn();
  }

  /** Seamless loop of an ambience / music file into `dest`. */
  _loop(L, set, dest, at = null) {
    const c = this.e.ctx, smp = this.bank.pick(set, 0), s = c.createBufferSource();
    s.buffer = smp.buf; s.loop = true; s.loopStart = smp.off; s.loopEnd = smp.off + smp.dur;
    const g = L.gainNode(smp.gain); s.connect(g); g.connect(dest);
    s.start(c.currentTime + (at ? 0.02 : 0), smp.off + (at == null ? Math.random() * smp.dur : at % smp.dur));
    L.srcs.push(s); L.track(s);
    return s;
  }

  _mkHideout() {
    const e = this.e, B = this.bank, L = new this.Layer(e, e.ambBus, 2.5);
    L.key = 'hideout';
    const g = L.gainNode(amp(-10)); this._wander(L, 'amb_hideout', g); g.connect(L.gain);
    const spot = { spot_metal: [80, 220, -26], radio: [60, 160, -30], spot_relay: [90, 220, -32] };
    for (const [set, [a, b, lv]] of Object.entries(spot)) {
      L.every(a, b, () => {
        if (!B.has(set)) return;
        const v = new this.Voice(e, 1, 'layer', true), smp = B.pick(set), pos = e._around(4, 12, rand(0, 2));
        v.out.gain.value = amp(lv) * smp.gain;
        this._route(v, { pos, d: e._dist(pos), bus: L.gain, rev: e.reverbIn, reverb: 0.3, ref: 5, lp: 3000 });
        this._slice(v, smp, e.ctx.currentTime + 0.05, vary(0.06));
        L.voices.add(v); v.onDone = () => L.voices.delete(v); v.finish();
      });
    }
    return L;
  }

  /** Rain and blizzard beds for weather.js / map-events.js: { set(level, indoor), stop() } or null (use the synth). */
  bed(kind) {
    const e = this.e, B = this.bank, out = kind + '_out', inn = kind + '_in';
    if (!B) return null;
    B.load(kind === 'rain' ? ['amb_rain', 'thunder'] : ['amb_' + kind], true);
    if (!B.has(out)) return null;
    const L = new this.Layer(e, e.ambBus, 1.6), a = L.gainNode(0), b = L.gainNode(0), f = L.filter('lowpass', 20000, 0.4), near = kind + '_near', q = kind === 'rain' ? RAIN : 1;
    // the sheet of rain far off and the drops close by come and go, each at its own pace (20-40 s from one swell to the next, ±3 dB)
    const wave = (set, to, up) => {
      const g = L.gainNode(1); let s = up;
      const turn = () => { g.gain.setTargetAtTime(amp(s * rand(1.4, 3)), e.ctx.currentTime, rand(3.5, 6)); s = -s; L.after(rand(10, 20), turn); };
      this._wander(L, set, g); g.connect(to); turn();
    };
    let h = f;
    if (kind === 'rain') { h = L.filter('peaking', 2900, 0.6); h.gain.value = -9; const w = L.filter('peaking', 420, 0.7), z = L.filter('highshelf', 8500); w.gain.value = 1.5; z.gain.value = 2.5; f.connect(w); w.connect(z); z.connect(h); }
    else { h = L.filter('peaking', 2100, 0.55); h.gain.value = -5; const w = L.filter('lowshelf', 190); w.gain.value = 6; f.connect(w); w.connect(h); }      // … and a blizzard is weight, not hiss      // where steps are heard the rain is thin to begin with, whether somebody is near or not
    wave(out, f, 1); h.connect(a); a.connect(L.gain);
    if (B.has(near)) wave(near, f, -1);
    if (B.has(inn)) wave(inn, b, 1); b.connect(L.gain);
    return {
      set: (lv, k) => {
        const t = e.ctx.currentTime, o = this.scene.open;
        a.gain.setTargetAtTime(lv * q * lerp(1, B.has(inn) ? 0.08 + 0.3 * o : 0.4, k), t, 0.25); f.frequency.setTargetAtTime(lerp(20000, 700 + 3200 * o, k), t, 0.25);
        b.gain.setTargetAtTime(lv * q * k * (this.scene.under ? 0.15 : 0.8), t, 0.25);
      },
      stop: (sec = 2) => L.stop(sec),
    };
  }

  /** Thunder: dist in km as weather.js counts it, 8-10 dB above the rain. Returns false → synth. */
  thunder(dist) {
    const e = this.e, B = this.bank, set = dist < 1.3 && B?.has('thunder_near') ? 'thunder_near' : 'thunder_far';
    if (!B?.has(set)) return false;
    const v = new this.Voice(e, 5, 'thunder', true), smp = B.pick(set);
    v.out.gain.value = amp((THUNDER[set] || 0) - Math.min(6, dist * 1.6)) * smp.gain;
    const f = v.filter('lowpass', this.scene.want > 0.5 ? 900 : clamp(14000 - dist * 3200, 2200, 14000), 0.5);
    v.out.connect(f); f.connect(e.ambBus);
    const s = v.gain(0.2); f.connect(s); s.connect(e.reverbIn);
    this._slice(v, smp, e.ctx.currentTime + 0.02, vary(0.05));
    v.finish();
    return true;
  }

  // ---------------------------------------------------------------- music
  /** level −1 none, 0 lobby, 1 exploration, 2 combat, 3 death. Returns the synth layers that must stay silent.
   *  Only the music that plays is decoded (12 MB each): the other one sleeps, and `_loaded` comes back here when it is awake. */
  music(level, sting) {
    const e = this.e, B = this.bank, want = { lobby: level === 0, explore: level === 1, combat: level === 2 && !e.bossMusic, boss: level === 2 && !!e.bossMusic };
    const FILE = { explore: 'mus_explore', combat: 'mus_combat', boss: 'mus_bossraid' };
    const IN = { lobby: 0.6, explore: 2, combat: 0.05, boss: 0.4 }, OUT = { lobby: 2.5, explore: 2.5, combat: 4.5, boss: 3.5 }, got = {};
    for (const k of Object.keys(want)) {
      const have = !!B && (k === 'lobby' ? !!this.mus.lobby || MUSIC.lobby.sets.some((n) => B.has(n)) : MUSIC[k].sets.every((n) => B.has(n)));
      const nap = !have && !!B?.asleep(FILE[k]), wait = k === 'explore' && nap;      // (exploration begins with silence anyway: it wakes up shortly before its first note)
      if (want[k] && !have && !wait && FILE[k] && B && B.state(FILE[k]) !== 'failed') B.load([FILE[k]], true).then(() => { if (B.state(FILE[k]) === 'failed') e._safe(() => e._applyMusic(false)); });
      got[k] = have || nap;
      if (want[k] && (have || wait) && !this.mus[k]) {
        const L = new this.Layer(e, e.musicBus, IN[k]), f = L.filter('lowpass', 20000, 0.5), g = L.gainNode(amp(MUSIC[k].lv));
        f.connect(g); g.connect(L.gain); L.lp = f;
        this.mus[k] = L;
        if (k === 'lobby') this._musLobby(L, f);
        else if (k === 'explore') {
          const w = this._fought ? rand(32, 55) : rand(3, 9);      // after a fight half a minute or more of nothing
          L.after(w - 3, () => { B.nap('mus_combat'); B.load(['mus_explore'], true); });
          this._musExplore(L, f, w);
        }
        else if (k === 'boss') { this._musBoss(L, f); L.after(9, () => { B.nap('mus_explore'); B.nap('mus_combat'); }); }
        else {
          this._musCombat(L, f);
          L.after(9, () => B.nap('mus_explore'));
          if (B.has('mus_hit')) this._musOne('mus_hit', -15, PICKUP);         // the first downbeat, half a second after the first shot
        }
        this._fought = k === 'combat' || k === 'boss';
      } else if (!want[k] && this.mus[k]) {
        const L = this.mus[k], t = e.ctx.currentTime;
        if ((k === 'combat' || k === 'boss') && level !== 3) L.lp.frequency.setTargetAtTime(420, t, 1.4);     // the fight drains away
        L.stop(level === 3 ? 0.6 : OUT[k]);
        delete this.mus[k];
      }
    }
    if (level === 3 && sting && B) {
      if (B.has('mus_death')) { this._musOne('mus_death', -4); got.death = true; }
      else if (B.asleep('stings')) { this._late('stings', () => this._musOne('mus_death', -4)); got.death = true; }
    }
    return got;
  }

  /** The hideout: a piece of a minute, 40-90 s of nothing but the generator, the next one (three of them). From the top each time: a piano, alone. Only the piece that plays is in memory. */
  _musLobby(L, dest) {
    const P = MUSIC.lobby.sets, B = this.bank, c = this.e.ctx;
    const next = () => {
      const set = P[this.lob % P.length], smp = B.pick(set, 0);
      if (!smp) {                                                  // still on its way (or not to be had: the next one)
        if (B.state(set) === 'failed') this.lob++; else B.load([set], true);
        L.after(B.state(set) === 'failed' ? 20 : 1.5, next);
        return;
      }
      this.lob++;
      const s = c.createBufferSource(), g = L.gainNode(smp.gain);
      s.buffer = smp.buf; s.connect(g); g.connect(dest); s.start(c.currentTime + 0.02, smp.off, smp.dur);
      L.srcs.push(s); L.track(s);
      s.onended = () => { for (const [list, x] of [[L.srcs, s], [L.nodes, s], [L.nodes, g]]) { const k = list.indexOf(x); if (k >= 0) list.splice(k, 1); } s.disconnect(); g.disconnect(); };
      L.after(smp.dur + 2, () => { B.drop(set); B.load([P[this.lob % P.length]]); });
      L.after(smp.dur + rand(40, 90), next);
    };
    if (!B.has(P[this.lob % P.length])) { const k = P.findIndex((n) => B.has(n)); if (k >= 0) this.lob = k; }
    next();
  }

  /** Layers of 23, 31 and 41 s that never line up the same way twice; about a minute of them, then one or two of nothing but the place. Each time another layer comes first. */
  _musExplore(L, dest, wait) {
    const c = this.e.ctx, G = MUSIC.explore.sets.map(() => { const g = L.gainNode(0); g.connect(dest); return g; }), ORDER = [[2, 1, 0], [0, 2, 1], [1, 0, 2], [2, 0, 1], [1, 2, 0]];
    let S = [], was = -1;
    const on = () => {
      const t = c.currentTime;
      if (!MUSIC.explore.sets.every((n) => this.bank.has(n))) { L.after(1, on); return; }        // still waking up
      let k; do k = Math.floor(Math.random() * ORDER.length); while (k === was);
      was = k;
      S = MUSIC.explore.sets.map((n, i) => {
        const smp = this.bank.pick(n, 0), s = c.createBufferSource();
        s.buffer = smp.buf; s.loop = true; s.loopStart = smp.off; s.loopEnd = smp.off + smp.dur; s.connect(G[i]);
        s.start(t, smp.off + Math.random() * smp.dur); L.srcs.push(s); L.track(s);
        return s;
      });
      let u = t;
      ORDER[k].forEach((i, j) => { G[i].gain.setTargetAtTime(this.bank.pick(MUSIC.explore.sets[i], 0).gain, u, j ? 2.6 : 1.8); u += rand(5, 12); });
      L.after(rand(46, 64), off);
    };
    const off = () => {
      const t = c.currentTime;
      for (const g of G) g.gain.setTargetAtTime(0, t, 3);
      for (const s of S) { s.stop(t + 20); s.onended = () => { for (const list of [L.srcs, L.nodes]) { const k = list.indexOf(s); if (k >= 0) list.splice(k, 1); } s.disconnect(); }; }
      L.after(rand(60, 115), on);
    };
    L.after(wait, on);
  }

  /** Two layers in step: drums and low strings always, brass and high strings when the fight is hot. Starts on the pick-up beat. */
  _musCombat(L, dest) {
    const [lo, hi] = MUSIC.combat.sets, at = this.bank.pick(lo, 0).dur - PICKUP;
    L.lf = L.filter('lowpass', 6000, 0.4); L.lo = L.gainNode(amp(-1)); L.hi = L.gainNode(0.5); L.lvl = 2; L.t0 = this.e.ctx.currentTime;
    L.gap = L.filter('peaking', 630, 0.45); L.gap.connect(dest);
    this._loop(L, lo, L.lf, at); L.lf.connect(L.lo); L.lo.connect(L.gap);
    this._loop(L, hi, L.hi, at); L.hi.connect(L.gap);
  }

  /** ボスレイド: the march of the bosses, from its first bar. e.bossMusic 2 (the last boss has called his people): the third layer comes in. */
  _musBoss(L, dest) {
    const G = MUSIC.boss.sets.map((n, i) => { const g = L.gainNode(i === 2 ? 0 : 1); this._loop(L, n, g, 0); return g; });
    L.gap = L.filter('peaking', 630, 0.45); L.gap.connect(dest); for (const g of G) g.connect(L.gap);
    L.fin = G[2]; L.t0 = this.e.ctx.currentTime;
  }

  /** Shots, blasts and hits heat the fight up; it cools by half in eight quiet seconds. */
  warm(x) {
    const t = this.e.ctx?.currentTime || 0;
    this.heat = Math.min(2.4, this.heatNow(t) + x); this._ht = t;
  }

  heatNow(t) { return (this.heat || 0) * Math.exp(-Math.max(0, t - (this._ht || 0)) / 11.5); }

  /** Combat music in three strengths: 1 drums and basses behind a door, 2 open with the brass half there (this is how it begins), 3 everything.
   *  Two seconds after the last shot its middle (200 Hz - 2 kHz) steps back by 5 dB: that is when one listens for where the others have gone. */
  _mixMusic(now) {
    const L = this.mus.combat || this.mus.boss;
    if (!L) return;
    const calm = now - (this.heard ?? -9) > 2 && now - L.t0 > 4;
    if (calm !== L.calm) { L.calm = calm; L.gap.gain.setTargetAtTime(calm ? -6 : 0, now, calm ? 0.5 : 0.15); }
    if (L.fin) { const v = this.e.bossMusic === 2 ? 1 : 0; if (v !== L.lvl) { L.lvl = v; L.fin.gain.setTargetAtTime(v, now, 0.8); } return; }
    if (now - L.t0 < 8 && this.heatNow(now) < 0.95) return;
    const h = this.heatNow(now), was = L.lvl, v = was === 1 ? (h > 1.5 ? 3 : h > 0.5 ? 2 : 1) : was === 2 ? (h > 1.5 ? 3 : h < 0.28 ? 1 : 2) : h < 0.28 ? 1 : h < 0.95 ? 2 : 3;
    if (v === was) return;
    L.lvl = v;
    const tc = v > was ? 0.4 : 2.4;
    L.lf.frequency.setTargetAtTime([0, 1500, 6000, 20000][v], now, tc);
    L.lo.gain.setTargetAtTime(amp([0, -3.5, -1, 0][v]), now, tc);
    L.hi.gain.setTargetAtTime([0, 0, 0.5, 1][v], now, tc);
  }

  _musOne(set, lv, delay = 0) {
    const e = this.e, v = new this.Voice(e, 9, 'sting', true), smp = this.bank.pick(set);
    v.out.gain.value = amp(lv) * smp.gain;
    v.out.connect(e.musicBus);
    this._slice(v, smp, e.ctx.currentTime + 0.02 + delay);
    v.finish();
  }

  /** One heart beat at time t, intensity 0 … 1. */
  heart(v, t, i) {
    const B = this.bank;
    if (!B?.has('heart')) return false;
    v.out.gain.value *= 1.1;
    this._slice(v, B.pick('heart'), t, 0.94 + 0.22 * i);
    return true;
  }
}

export { SLICES };
