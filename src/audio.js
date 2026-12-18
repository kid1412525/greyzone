// GREYZONE — fully procedural audio engine (Web Audio API, no asset files).
//
// Graph:
//   world sounds ─┐
//   ambience ─────┤
//   music ────────┼─> world ─> muffle LP ─> muffleGain ─┐
//   reverb (conv) ┤                                     ├─> master ─> compressor ─> limiter ─> out
//   slap echoes ──┘                       ui ───────────┤
//                                         direct (hb) ──┘

const MAX_VOICES = 40;
const LITE_VOICES = 20;
const FOOTSTEP_CAP = 8;
const SPEED_OF_SOUND = 343;
const MAX_PROP_DELAY = 0.6;
const EPS = 0.0001;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const vary = (amt = 0.05) => 1 + (Math.random() * 2 - 1) * amt;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const finite = (...a) => a.every((x) => typeof x === 'number' && Number.isFinite(x));

// Attack (linear) / hold / exponential decay envelope on an AudioParam.
function env(P, t, peak, a, d, hold = 0) {
  peak = Math.max(peak, EPS * 2);
  a = Math.max(a, 0.0002);
  d = Math.max(d, 0.001);
  P.setValueAtTime(0, t);
  P.linearRampToValueAtTime(peak, t + a);
  if (hold > 0) P.setValueAtTime(peak, t + a + hold);
  P.exponentialRampToValueAtTime(EPS, t + a + hold + d);
  P.setValueAtTime(0, t + a + hold + d + 0.002);
  return t + a + hold + d;
}

// ---------------------------------------------------------------------------
// Voice: a one-shot sound. Owns every node it creates; disconnects all on end.
// ---------------------------------------------------------------------------
class Voice {
  constructor(eng, prio, name, uncapped = false) {
    this.e = eng;
    this.ctx = eng.ctx;
    this.prio = prio;
    this.name = name;
    this.uncapped = uncapped;
    this.nodes = [];
    this.srcs = [];
    this.born = this.ctx.currentTime;
    this.end = this.born;
    this.dead = false;
    this.killing = false;
    this.timer = 0;
    this.onDone = null;
    this.out = this.gain(1);
  }
  track(n) { this.nodes.push(n); return n; }
  extend(t) { if (t > this.end) this.end = t; return t; }
  chain(...ns) { for (let i = 0; i < ns.length - 1; i++) ns[i].connect(ns[i + 1]); return ns[ns.length - 1]; }
  gain(v = 1) { const g = this.ctx.createGain(); g.gain.value = v; return this.track(g); }
  filter(type, f, q = 0.707) {
    const b = this.ctx.createBiquadFilter();
    b.type = type; b.frequency.value = clamp(f, 10, 22000); b.Q.value = q;
    return this.track(b);
  }
  delay(sec) { const d = this.ctx.createDelay(2); d.delayTime.value = clamp(sec, 0, 1.99); return this.track(d); }
  shaper(drive) {
    const s = this.ctx.createWaveShaper();
    s.curve = this.e._curve(drive); s.oversample = '2x';
    return this.track(s);
  }
  stereo(p) { return this.track(this.e._stereo(p)); }
  osc(type, f, t0, t1) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.value = clamp(f, 0.01, 20000);
    o.start(t0); o.stop(t1 + 0.02);
    this.srcs.push(o); this.extend(t1);
    return this.track(o);
  }
  noise(t0, t1, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.e.noiseBuf; s.loop = true; s.playbackRate.value = rate;
    s.start(t0, Math.random() * (s.buffer.duration - 0.1));
    s.stop(t1 + 0.02);
    this.srcs.push(s); this.extend(t1);
    return this.track(s);
  }
  envGain(t, peak, a, d, hold = 0) {
    const g = this.gain(0);
    this.extend(env(g.gain, t, peak, a, d, hold));
    return g;
  }
  // Filtered noise burst (optionally with filter sweep).
  nb(t, o) {
    const { type = 'bandpass', f = 1000, q = 1, f2 = 0, sweep = 0, a = 0.001, d = 0.05, hold = 0, g = 0.5, rate = 1, dest = this.out } = o;
    const end = t + a + hold + d;
    const src = this.noise(t, end, rate);
    const fl = this.filter(type, f, q);
    if (f2) {
      fl.frequency.setValueAtTime(clamp(f, 10, 22000), t);
      fl.frequency.exponentialRampToValueAtTime(clamp(f2, 10, 22000), t + (sweep || a + hold + d));
    }
    this.chain(src, fl, this.envGain(t, g, a, d, hold), dest);
    return end;
  }
  // Oscillator tone (optionally with pitch sweep).
  tone(t, o) {
    const { type = 'sine', f = 440, f2 = 0, sweep = 0, a = 0.002, d = 0.1, hold = 0, g = 0.3, detune = 0, dest = this.out } = o;
    const end = t + a + hold + d;
    const osc = this.osc(type, f, t, end);
    if (detune) osc.detune.value = detune;
    if (f2) {
      osc.frequency.setValueAtTime(clamp(f, 0.01, 20000), t);
      osc.frequency.exponentialRampToValueAtTime(clamp(f2, 0.01, 20000), t + (sweep || a + hold + d));
    }
    this.chain(osc, this.envGain(t, g, a, d, hold), dest);
    return end;
  }
  // Short mechanical click.
  click(t, f = 2500, g = 0.3, d = 0.012, dest = this.out) {
    this.nb(t, { f, q: 2.5, a: 0.0005, d, g, dest });
    this.tone(t, { type: 'triangle', f: f * 1.37, a: 0.0005, d: d * 1.6, g: g * 0.22, dest });
  }
  // Inharmonic metallic ring.
  ring(t, f0, ratios, g, d, dest = this.out) {
    ratios.forEach((r, i) => this.tone(t, {
      f: f0 * r, f2: f0 * r * 0.993, a: 0.0008, d: d / (1 + i * 0.45), g: g / (1 + i * 0.8), dest,
    }));
  }
  // Granular noise (rustle / crunch / rattle / crackle) with one source.
  grains(t, dur, o) {
    const { type = 'bandpass', f = 2000, q = 1, g = 0.2, dmin = 0.005, dmax = 0.02, gap = 0.01, fvar = 0.3, a = 0.002, dest = this.out } = o;
    const fl = this.filter(type, f, q);
    const eg = this.gain(0);
    const P = eg.gain, F = fl.frequency;
    P.setValueAtTime(0, t);
    let tt = t;
    while (tt < t + dur) {
      const d = rand(dmin, dmax);
      F.setValueAtTime(clamp(f * (1 + (Math.random() * 2 - 1) * fvar), 40, 20000), tt);
      P.setValueAtTime(EPS, tt);
      P.linearRampToValueAtTime(Math.max(g * rand(0.3, 1), EPS * 2), tt + a);
      P.exponentialRampToValueAtTime(EPS, tt + a + d);
      tt += a + d + rand(0, gap);
    }
    P.setValueAtTime(0, tt + 0.002);
    const src = this.noise(t, tt + 0.01);
    this.chain(src, fl, eg, dest);
    return tt;
  }
  finish(extra = 0.3) {
    if (this.dead) return this;
    const ms = Math.max(0, (this.end - this.ctx.currentTime + extra) * 1000);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.cleanup(), ms);
    return this;
  }
  kill() {
    if (this.dead || this.killing) return;
    this.killing = true;
    this.e._removeVoice(this);
    try {
      const t = this.ctx.currentTime, g = this.out.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0, t + 0.03);
    } catch (e) { /* ignore */ }
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.cleanup(), 60);
  }
  cleanup() {
    if (this.dead) return;
    this.dead = true;
    clearTimeout(this.timer);
    for (const s of this.srcs) { try { s.stop(); } catch (e) { /* already stopped */ } }
    for (const n of this.nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } }
    this.srcs.length = 0;
    this.nodes.length = 0;
    this.e._removeVoice(this);
    if (this.onDone) { const f = this.onDone; this.onDone = null; f(this); }
  }
}

// ---------------------------------------------------------------------------
// Layer: a long-running loop (ambience / music layer) with fade in/out.
// ---------------------------------------------------------------------------
class Layer {
  constructor(eng, dest, fadeIn = 2) {
    this.e = eng;
    this.ctx = eng.ctx;
    this.nodes = [];
    this.srcs = [];
    this.timers = new Set();
    this.ints = new Set();
    this.voices = new Set();
    this.alive = true;
    this.gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    this.gain.gain.value = 0;
    this.gain.gain.setValueAtTime(0, t);
    this.gain.gain.linearRampToValueAtTime(1, t + Math.max(0.05, fadeIn));
    this.gain.connect(dest);
  }
  track(n) { this.nodes.push(n); return n; }
  gainNode(v = 1) { const g = this.ctx.createGain(); g.gain.value = v; return this.track(g); }
  filter(type, f, q = 0.707) {
    const b = this.ctx.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = q;
    return this.track(b);
  }
  stereo(p) { return this.track(this.e._stereo(p)); }
  osc(type, f) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.value = f; o.start();
    this.srcs.push(o);
    return this.track(o);
  }
  noise(rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.e.noiseBuf; s.loop = true; s.playbackRate.value = rate;
    s.start(this.ctx.currentTime, Math.random() * (s.buffer.duration - 0.1));
    this.srcs.push(s);
    return this.track(s);
  }
  lfo(freq, depth, param, type = 'sine') {
    const o = this.osc(type, freq);
    const g = this.gainNode(depth);
    o.connect(g); g.connect(param);
    return o;
  }
  after(sec, fn) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (!this.alive) return;
      try { fn(); } catch (e) { this.e._err(e); }
    }, Math.max(0, sec * 1000));
    this.timers.add(id);
  }
  every(min, max, fn, first = null) {
    const go = () => { fn(); this.after(rand(min, max), go); };
    this.after(first != null ? first : rand(min, max), go);
  }
  interval(ms, fn) {
    const id = setInterval(() => {
      if (!this.alive) return;
      try { fn(); } catch (e) { this.e._err(e); }
    }, ms);
    this.ints.add(id);
  }
  // One-shot voice that plays into this layer (fades with it).
  voice({ pos = null, reverb = 0, ref = 3, gain = 1 } = {}) {
    const v = new Voice(this.e, 1, 'layer', true);
    v.out.gain.value = gain;
    this.e._route(v, { pos, bus: this.gain, reverb, ref });
    this.voices.add(v);
    v.onDone = () => this.voices.delete(v);
    return v;
  }
  stop(fade = 2) {
    if (!this.alive) return;
    this.alive = false;
    for (const id of this.timers) clearTimeout(id);
    for (const id of this.ints) clearInterval(id);
    this.timers.clear(); this.ints.clear();
    const t = this.ctx.currentTime, g = this.gain.gain;
    try {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0, t + Math.max(0.05, fade));
    } catch (e) { /* ignore */ }
    setTimeout(() => {
      for (const s of this.srcs) { try { s.stop(); } catch (e) { /* ignore */ } }
      for (const n of this.nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } }
      for (const v of Array.from(this.voices)) v.cleanup();
      try { this.gain.disconnect(); } catch (e) { /* ignore */ }
      this.srcs.length = 0; this.nodes.length = 0; this.voices.clear();
    }, (fade + 0.15) * 1000);
  }
}

// ---------------------------------------------------------------------------
// Weapon voicing table.
// ---------------------------------------------------------------------------
const GUNS = {
  pistol: {
    gain: 0.8, drive: 2.2, crack: 0.75, crackF: 3000, crackDur: 0.010, popF: 1400,
    body: [190, 60], bodyDur: 0.11, bodyGain: 0.85, blastLP: [7500, 900], blastDur: 0.12, blastGain: 0.75,
    rumble: 0.22, tail: 0.8, mech: 0.9, mechDelay: 0.028, mechGap: 0.045, mechF: 2900, brass: true, supersonic: false,
  },
  smg: {
    gain: 0.72, drive: 2.6, crack: 0.7, crackF: 3600, crackDur: 0.007, popF: 1800,
    body: [220, 75], bodyDur: 0.075, bodyGain: 0.7, blastLP: [9000, 1500], blastDur: 0.085, blastGain: 0.7,
    rumble: 0.16, tail: 0.6, mech: 0.7, mechDelay: 0.018, mechGap: 0.03, mechF: 3400, brass: true, supersonic: false,
  },
  rifle: {
    gain: 0.9, drive: 3.2, crack: 1.0, crackF: 4200, crackDur: 0.012, popF: 1100,
    body: [135, 45], bodyDur: 0.15, bodyGain: 1.0, blastLP: [10000, 1100], blastDur: 0.18, blastGain: 0.9,
    rumble: 0.32, tail: 1.2, mech: 0.8, mechDelay: 0.022, mechGap: 0.035, mechF: 2300, brass: true, supersonic: true,
  },
  shotgun: {
    gain: 1.0, drive: 3.8, crack: 0.55, crackF: 2200, crackDur: 0.014, popF: 700,
    body: [105, 34], bodyDur: 0.26, bodyGain: 1.25, blastLP: [5200, 420], blastDur: 0.3, blastGain: 1.05,
    rumble: 0.5, tail: 1.5, mech: 0, mechDelay: 0, mechGap: 0, mechF: 1500, brass: false, supersonic: false,
  },
  dmr: {
    gain: 1.0, drive: 3.6, crack: 1.2, crackF: 4800, crackDur: 0.014, popF: 950,
    body: [115, 38], bodyDur: 0.2, bodyGain: 1.15, blastLP: [11000, 900], blastDur: 0.24, blastGain: 0.95,
    rumble: 0.45, tail: 1.7, mech: 0.6, mechDelay: 0.04, mechGap: 0.06, mechF: 2000, brass: true, supersonic: true,
  },
  // big-bore revolver: deep boom, no brass, no action noise
  magnum: {
    gain: 0.95, drive: 3.4, crack: 0.9, crackF: 2600, crackDur: 0.014, popF: 900,
    body: [140, 42], bodyDur: 0.2, bodyGain: 1.15, blastLP: [6800, 600], blastDur: 0.22, blastGain: 1.0,
    rumble: 0.42, tail: 1.4, mech: 0.25, mechDelay: 0.05, mechGap: 0.03, mechF: 1800, brass: false, supersonic: false,
  },
  // compact PDW: snappy, high-pitched, short
  pdw: {
    gain: 0.68, drive: 2.4, crack: 0.75, crackF: 4200, crackDur: 0.006, popF: 2100,
    body: [250, 90], bodyDur: 0.06, bodyGain: 0.6, blastLP: [9500, 1800], blastDur: 0.07, blastGain: 0.62,
    rumble: 0.12, tail: 0.5, mech: 0.75, mechDelay: 0.014, mechGap: 0.024, mechF: 3800, brass: true, supersonic: false,
  },
  // 7.62 battle rifle: heavier than the carbine
  battle: {
    gain: 0.98, drive: 3.5, crack: 1.1, crackF: 4000, crackDur: 0.013, popF: 950,
    body: [118, 40], bodyDur: 0.18, bodyGain: 1.12, blastLP: [10000, 950], blastDur: 0.21, blastGain: 0.98,
    rumble: 0.4, tail: 1.5, mech: 0.75, mechDelay: 0.024, mechGap: 0.04, mechF: 2100, brass: true, supersonic: true,
  },
  // bolt-action sniper: the loudest crack in the zone, long tail, no semi-auto action noise
  sniper: {
    gain: 1.08, drive: 4.0, crack: 1.45, crackF: 5200, crackDur: 0.016, popF: 820,
    body: [100, 32], bodyDur: 0.26, bodyGain: 1.3, blastLP: [12000, 800], blastDur: 0.3, blastGain: 1.05,
    rumble: 0.6, tail: 2.3, mech: 0, mechDelay: 0, mechGap: 0, mechF: 1500, brass: false, supersonic: true,
  },
  // light machine gun: rifle-like with a heavier, clunkier action
  lmg: {
    gain: 0.92, drive: 3.3, crack: 1.0, crackF: 4000, crackDur: 0.012, popF: 1000,
    body: [125, 42], bodyDur: 0.16, bodyGain: 1.05, blastLP: [9500, 1000], blastDur: 0.19, blastGain: 0.92,
    rumble: 0.38, tail: 1.3, mech: 1.0, mechDelay: 0.02, mechGap: 0.03, mechF: 1700, brass: true, supersonic: true,
  },
  // semi-auto shotgun: shotgun blast plus the bolt slamming home
  autoshot: {
    gain: 0.98, drive: 3.7, crack: 0.6, crackF: 2400, crackDur: 0.013, popF: 760,
    body: [110, 36], bodyDur: 0.24, bodyGain: 1.2, blastLP: [5600, 460], blastDur: 0.27, blastGain: 1.0,
    rumble: 0.46, tail: 1.4, mech: 0.8, mechDelay: 0.035, mechGap: 0.05, mechF: 1600, brass: true, supersonic: false,
  },
};

// Vowel formants [F1, F2, F3] for the shout synth.
const VOW = {
  A: [760, 1150, 2500], E: [560, 1850, 2550], I: [350, 2200, 2800],
  O: [520, 920, 2450], U: [400, 1000, 2400], AE: [690, 1650, 2450],
};
const SHOUTS = [
  [[0.38, 'E', 'I']],                          // "Hey!"
  [[0.15, 'E', 'E'], [0.26, 'I', 'I']],        // "Get him!"
  [[0.15, 'O', 'A'], [0.27, 'AE', 'A']],       // "Contact!"
  [[0.46, 'A', 'A']],                          // "Yaah!"
  [[0.2, 'O', 'E'], [0.3, 'AE', 'E']],         // "Over there!"
];

// ---------------------------------------------------------------------------
// SFX definitions: fn(v, t, p) — v = Voice, t = start time, p = pitch factor.
// prio: 0 footsteps … 6 critical. ui: route to un-muffled UI bus when not positional.
// ---------------------------------------------------------------------------
function creak(v, t, p, dur, low = false, g = 1.2) {
  const o = v.osc('sawtooth', 30, t, t + dur);
  const F = o.frequency;
  F.setValueAtTime(rand(18, 35) * p, t);
  F.linearRampToValueAtTime(rand(55, 110) * p, t + dur * rand(0.3, 0.55));
  F.linearRampToValueAtTime(rand(22, 45) * p, t + dur);
  const hp = v.filter('highpass', low ? 150 : 300, 0.7);
  const r1 = v.filter('bandpass', (low ? rand(260, 480) : rand(550, 900)) * p, 16);
  const r2 = v.filter('bandpass', (low ? rand(700, 1100) : rand(1300, 2100)) * p, 20);
  const eg = v.gain(0);
  eg.gain.setValueAtTime(0, t);
  eg.gain.linearRampToValueAtTime(g, t + 0.08);
  eg.gain.setValueAtTime(g, t + Math.max(0.1, dur - 0.2));
  eg.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(hp); hp.connect(r1); hp.connect(r2); r1.connect(eg); r2.connect(eg); eg.connect(v.out);
  v.extend(t + dur);
}

function breathPart(v, t0, dur, fa, fb, g, rise, p) {
  const src = v.noise(t0, t0 + dur);
  const hp = v.filter('highpass', 300, 0.7);
  const f1 = v.filter('bandpass', fa * p, 1.8);
  const f2 = v.filter('bandpass', fb * p, 3);
  const eg = v.gain(0);
  eg.gain.setValueAtTime(0, t0);
  eg.gain.linearRampToValueAtTime(g, t0 + dur * rise);
  eg.gain.linearRampToValueAtTime(0, t0 + dur);
  src.connect(hp); hp.connect(f1); hp.connect(f2); f1.connect(eg); f2.connect(eg); eg.connect(v.out);
  v.extend(t0 + dur);
}

function syllable(v, t, dur, f0, va, vb, g) {
  const end = t + dur;
  const src = v.osc('sawtooth', f0, t, end);
  const F = src.frequency;
  F.setValueAtTime(f0 * 0.84, t);
  F.linearRampToValueAtTime(f0 * 1.18, t + dur * 0.3);
  F.linearRampToValueAtTime(f0 * 0.78, end);
  const vib = v.osc('sine', rand(5, 8), t, end);
  const vg = v.gain(f0 * 0.035);
  vib.connect(vg); vg.connect(F);
  const vEnv = v.gain(0);
  vEnv.gain.setValueAtTime(0, t);
  vEnv.gain.linearRampToValueAtTime(1, t + 0.035);
  vEnv.gain.setValueAtTime(1, t + dur * 0.65);
  vEnv.gain.linearRampToValueAtTime(0, end);
  src.connect(vEnv);
  const br = v.noise(t, end);
  const brg = v.gain(0.3);
  br.connect(brg); brg.connect(vEnv);
  const sh = v.shaper(3);
  vEnv.connect(sh);
  const sum = v.gain(g);
  const Q = [6, 9, 11], amp = [1, 0.6, 0.32];
  for (let k = 0; k < 3; k++) {
    const bp = v.filter('bandpass', va[k], Q[k]);
    bp.frequency.setValueAtTime(va[k], t);
    bp.frequency.linearRampToValueAtTime(vb[k], t + dur * 0.7);
    const fg = v.gain(amp[k] * 2.8);
    sh.connect(bp); bp.connect(fg); fg.connect(sum);
  }
  sum.connect(v.out);
  // aspirated onset
  v.nb(Math.max(v.ctx.currentTime, t - 0.035), { f: va[1], q: 1.2, a: 0.015, d: 0.04, g: g * 0.3 });
  v.extend(end);
}

const SFX = {
  // --- movement -----------------------------------------------------------
  footstep_concrete: {
    prio: 0, reverb: 0.05, gain: 0.5, vary: 0.08, ref: 2,
    fn(v, t, p) {
      v.nb(t, { f: 1900 * p, q: 1.1, a: 0.002, d: 0.045, g: 0.5 });
      v.tone(t, { f: 110 * p, f2: 55, a: 0.003, d: 0.06, g: 0.45 });
      v.nb(t + 0.012, { type: 'highpass', f: 4500, q: 0.7, a: 0.004, d: 0.035, g: 0.1 });
    },
  },
  footstep_dirt: {
    prio: 0, reverb: 0.03, gain: 0.5, vary: 0.1, ref: 2,
    fn(v, t, p) {
      v.nb(t, { type: 'lowpass', f: 900 * p, q: 0.8, a: 0.004, d: 0.08, g: 0.45 });
      v.tone(t, { f: 80 * p, f2: 45, a: 0.004, d: 0.07, g: 0.35 });
      v.grains(t + 0.005, 0.07, { f: 2800 * p, q: 1.2, g: 0.2, dmin: 0.004, dmax: 0.012, gap: 0.01 });
    },
  },
  footstep_metal: {
    prio: 0, reverb: 0.08, gain: 0.5, vary: 0.07, ref: 2,
    fn(v, t, p) {
      v.nb(t, { f: 2600 * p, q: 1.5, a: 0.001, d: 0.025, g: 0.35 });
      v.tone(t, { f: 120 * p, f2: 70, a: 0.002, d: 0.07, g: 0.4 });
      v.nb(t, { f: 520 * p, q: 6, a: 0.002, d: 0.12, g: 0.35 });
      v.ring(t, 380 * p * rand(0.9, 1.1), [1, 2.83, 4.6], 0.07, 0.25);
    },
  },
  jump: {
    prio: 1, reverb: 0.03, gain: 0.6, ref: 2,
    fn(v, t, p) {
      v.nb(t, { f: 900, f2: 1800, q: 0.9, a: 0.04, d: 0.14, g: 0.12 });
      v.nb(t, { f: 1700 * p, q: 1, a: 0.002, d: 0.04, g: 0.25 });
      v.tone(t, { f: 95 * p, f2: 60, a: 0.003, d: 0.05, g: 0.25 });
      v.grains(t + 0.04, 0.12, { f: 4200, q: 3, g: 0.06, dmin: 0.004, dmax: 0.01, gap: 0.03 });
    },
  },
  land: {
    prio: 1, reverb: 0.06, gain: 0.7, ref: 2,
    fn(v, t, p) {
      v.tone(t, { f: 85 * p, f2: 38, a: 0.003, d: 0.18, g: 0.7 });
      v.nb(t, { type: 'lowpass', f: 1400 * p, q: 0.7, a: 0.002, d: 0.12, g: 0.45 });
      v.nb(t, { f: 2200 * p, q: 1, a: 0.001, d: 0.04, g: 0.25 });
      v.grains(t + 0.03, 0.15, { f: 3800, q: 4, g: 0.1, dmin: 0.004, dmax: 0.012, gap: 0.025 });
    },
  },
  // --- weapon handling ----------------------------------------------------
  reload_start: {
    prio: 2, reverb: 0.03, gain: 0.7,
    fn(v, t, p) {
      v.grains(t, 0.18, { f: 1500 * p, q: 0.8, g: 0.09, dmin: 0.01, dmax: 0.03, gap: 0.01 });
      v.click(t + 0.12, 2200 * p, 0.15, 0.012);
    },
  },
  mag_out: {
    prio: 2, reverb: 0.04, gain: 0.8,
    fn(v, t, p) {
      v.click(t, 2600 * p, 0.3, 0.01);
      v.nb(t + 0.015, { f: 3000 * p, f2: 1800 * p, q: 2.5, a: 0.01, d: 0.1, g: 0.15 });
      v.tone(t + 0.12, { f: 220 * p, f2: 160, a: 0.002, d: 0.05, g: 0.12 });
      v.click(t + 0.12, 1500 * p, 0.12, 0.02);
    },
  },
  mag_in: {
    prio: 2, reverb: 0.04, gain: 0.8,
    fn(v, t, p) {
      v.nb(t, { f: 1800 * p, f2: 2800 * p, q: 2.5, a: 0.015, d: 0.06, g: 0.12 });
      v.click(t + 0.075, 2400 * p, 0.45, 0.014);
      v.tone(t + 0.075, { f: 180 * p, f2: 110, a: 0.001, d: 0.06, g: 0.35 });
      v.ring(t + 0.075, 1900 * p, [1, 2.4], 0.04, 0.08);
    },
  },
  reload_end: {
    prio: 2, reverb: 0.05, gain: 0.85,
    fn(v, t, p) {
      v.click(t, 2000 * p, 0.3, 0.012);
      v.nb(t + 0.01, { f: 2200 * p, f2: 3400 * p, q: 2, a: 0.02, d: 0.07, g: 0.14 });
      v.click(t + 0.1, 2800 * p, 0.25, 0.01);
      const tf = t + 0.2;
      v.nb(tf - 0.03, { f: 3200 * p, f2: 2000 * p, q: 2, a: 0.005, d: 0.03, g: 0.12 });
      v.click(tf, 2300 * p, 0.6, 0.016);
      v.tone(tf, { f: 150 * p, f2: 90, a: 0.001, d: 0.07, g: 0.4 });
      v.ring(tf, 1600 * p, [1, 2.7, 4.1], 0.05, 0.15);
    },
  },
  pump: {
    prio: 2, reverb: 0.06, gain: 0.9,
    fn(v, t, p) {
      v.nb(t, { f: 1100 * p, f2: 2600 * p, q: 1.8, a: 0.01, d: 0.07, g: 0.25 });
      v.click(t + 0.07, 1900 * p, 0.45, 0.014);
      v.tone(t + 0.07, { f: 170 * p, f2: 110, a: 0.001, d: 0.05, g: 0.3 });
      const tf = t + 0.2;
      v.nb(tf - 0.06, { f: 2600 * p, f2: 1200 * p, q: 1.8, a: 0.008, d: 0.06, g: 0.22 });
      v.click(tf, 1700 * p, 0.55, 0.018);
      v.tone(tf, { f: 140 * p, f2: 85, a: 0.001, d: 0.08, g: 0.45 });
      v.ring(tf, 1300 * p, [1, 2.5], 0.04, 0.12);
    },
  },
  bolt: {
    prio: 2, reverb: 0.06, gain: 0.9,
    fn(v, t, p) {
      // lift + pull back
      v.click(t, 2400 * p, 0.35, 0.012);
      v.nb(t + 0.06, { f: 2800 * p, f2: 1500 * p, q: 2, a: 0.01, d: 0.12, g: 0.2 });
      v.click(t + 0.18, 1600 * p, 0.4, 0.016);
      v.tone(t + 0.18, { f: 190 * p, f2: 120, a: 0.001, d: 0.05, g: 0.25 });
      // push forward + lock down
      const tf = t + 0.38;
      v.nb(tf - 0.1, { f: 1500 * p, f2: 2900 * p, q: 2, a: 0.01, d: 0.1, g: 0.18 });
      v.click(tf, 2000 * p, 0.55, 0.016);
      v.tone(tf, { f: 150 * p, f2: 95, a: 0.001, d: 0.07, g: 0.4 });
      v.click(tf + 0.09, 2600 * p, 0.35, 0.01);
      v.ring(tf, 1500 * p, [1, 2.6], 0.04, 0.12);
    },
  },
  shell_insert: {
    prio: 2, reverb: 0.03, gain: 0.8, vary: 0.07,
    fn(v, t, p) {
      v.nb(t, { f: 1600 * p, f2: 2600 * p, q: 1.5, a: 0.01, d: 0.05, g: 0.12 });
      v.click(t + 0.05, 2100 * p, 0.3, 0.012);
      v.tone(t + 0.05, { f: 260 * p, f2: 180, a: 0.001, d: 0.04, g: 0.2 });
    },
  },
  empty_click: {
    prio: 2, reverb: 0.02, gain: 0.8, minGap: 0.05,
    fn(v, t, p) {
      v.click(t, 3200 * p, 0.35, 0.008);
      v.tone(t, { type: 'square', f: 1800 * p, a: 0.0005, d: 0.006, g: 0.05 });
    },
  },
  firemode: {
    prio: 2, reverb: 0.02, gain: 0.7,
    fn(v, t, p) {
      v.click(t, 3000 * p, 0.22, 0.008);
      v.click(t + 0.045, 2600 * p, 0.18, 0.008);
    },
  },
  // --- impacts -------------------------------------------------------------
  impact_concrete: {
    prio: 2, reverb: 0.12, gain: 0.7, vary: 0.1, ref: 3,
    fn(v, t, p) {
      v.nb(t, { type: 'highpass', f: 1800 * p, q: 0.7, a: 0.0005, d: 0.025, g: 0.6 });
      v.nb(t, { f: 3200 * p, q: 1, a: 0.001, d: 0.09, g: 0.25 });
      v.tone(t, { f: 160 * p, f2: 80, a: 0.001, d: 0.05, g: 0.35 });
      v.grains(t + 0.03, 0.18, { f: 4000, q: 2, g: 0.08, dmin: 0.003, dmax: 0.008, gap: 0.03, fvar: 0.4 });
    },
  },
  impact_metal: {
    prio: 2, reverb: 0.15, gain: 0.7, vary: 0.08, ref: 3,
    fn(v, t, p) {
      v.click(t, 3500 * p, 0.5, 0.008);
      const f0 = rand(900, 1500) * p;
      v.ring(t, f0, [1, 2.32, 4.25, 6.8], 0.18, 0.5);
      v.nb(t, { f: f0 * 1.5, q: 8, a: 0.001, d: 0.2, g: 0.08 });
    },
  },
  impact_wood: {
    prio: 2, reverb: 0.1, gain: 0.7, vary: 0.1, ref: 3,
    fn(v, t, p) {
      v.nb(t, { f: 650 * p, q: 3, a: 0.001, d: 0.07, g: 0.5 });
      v.tone(t, { f: 240 * p, f2: 170, a: 0.001, d: 0.08, g: 0.35 });
      v.nb(t, { type: 'highpass', f: 2500, q: 0.7, a: 0.0005, d: 0.02, g: 0.3 });
      v.grains(t + 0.01, 0.06, { f: 3000, q: 1.5, g: 0.08, dmin: 0.003, dmax: 0.01, gap: 0.01 });
    },
  },
  impact_dirt: {
    prio: 2, reverb: 0.06, gain: 0.7, vary: 0.12, ref: 3,
    fn(v, t, p) {
      v.nb(t, { type: 'lowpass', f: 700 * p, a: 0.001, d: 0.09, g: 0.55 });
      v.tone(t, { f: 110 * p, f2: 55, a: 0.001, d: 0.07, g: 0.35 });
      v.grains(t + 0.01, 0.16, { f: 2200, q: 0.9, g: 0.1, dmin: 0.004, dmax: 0.015, gap: 0.015 });
    },
  },
  glass_break: {   // window pane shatters (src/glass.js): sharp crack, bright ring, a shower of tinkling shards
    prio: 3, reverb: 0.14, gain: 0.85, vary: 0.1, ref: 4,
    fn(v, t, p) {
      v.click(t, 5200 * p, 0.6, 0.006);
      v.nb(t, { type: 'highpass', f: 3500 * p, q: 0.7, a: 0.0005, d: 0.12, g: 0.55 });
      v.ring(t, rand(2400, 3200) * p, [1, 1.47, 2.13, 2.9], 0.22, 0.18);
      v.grains(t + 0.02, 0.55, { f: 5200, q: 3, g: 0.14, dmin: 0.002, dmax: 0.006, gap: 0.012, fvar: 0.5 });
      v.grains(t + 0.18, 0.5, { f: 3800, q: 2.5, g: 0.08, dmin: 0.002, dmax: 0.008, gap: 0.03, fvar: 0.5 });
    },
  },
  impact_flesh: {
    prio: 3, reverb: 0.04, gain: 0.8, vary: 0.1, ref: 3,
    fn(v, t, p) {
      v.tone(t, { f: 120 * p, f2: 55, a: 0.002, d: 0.1, g: 0.7 });
      v.nb(t, { type: 'lowpass', f: 600 * p, a: 0.002, d: 0.08, g: 0.5 });
      v.nb(t + 0.004, { f: 1100 * p, f2: 450 * p, q: 5, a: 0.003, d: 0.06, g: 0.3 });
      v.nb(t + 0.03, { f: 700 * p, f2: 300 * p, q: 4, a: 0.01, d: 0.07, g: 0.12 });
    },
  },
  impact_armor: {
    prio: 3, reverb: 0.08, gain: 0.8, vary: 0.08, ref: 3,
    fn(v, t, p) {
      v.tone(t, { f: 150 * p, f2: 90, a: 0.001, d: 0.06, g: 0.6 });
      v.nb(t, { f: 1700 * p, q: 1.2, a: 0.0005, d: 0.035, g: 0.45 });
      v.nb(t, { type: 'lowpass', f: 900, a: 0.001, d: 0.05, g: 0.3 });
      v.ring(t, 1500 * p, [1, 1.73, 2.9], 0.06, 0.16);
    },
  },
  impact_helmet: {
    prio: 3, reverb: 0.12, gain: 0.8, vary: 0.06, ref: 3,
    fn(v, t, p) {
      v.click(t, 4200 * p, 0.45, 0.006);
      v.ring(t, rand(2000, 2400) * p, [1, 1.58, 2.37, 3.6], 0.2, 0.55);
      v.tone(t, { f: 260 * p, f2: 140, a: 0.001, d: 0.05, g: 0.3 });
    },
  },
  whiz: {
    prio: 4, reverb: 0.05, gain: 0.8, vary: 0.12, ref: 1.5, minGap: 0.02,
    fn(v, t, p) {
      v.nb(t, { type: 'highpass', f: 3000, q: 0.7, a: 0.0003, d: 0.008, g: 0.7 });
      v.tone(t, { type: 'square', f: 2200 * p, f2: 900, a: 0.0003, d: 0.006, g: 0.15 });
      const dur = rand(0.12, 0.2);
      v.nb(t, { f: 4200 * p, f2: 1100 * p, sweep: dur, q: 4, a: dur * 0.35, d: dur * 0.65, g: 0.35 });
      v.nb(t, { f: 2600 * p, f2: 800 * p, sweep: dur, q: 10, a: dur * 0.3, d: dur * 0.7, g: 0.2 });
    },
  },
  knife_swing: {
    prio: 3, reverb: 0.03, gain: 0.7, vary: 0.1, minGap: 0.05,
    fn(v, t, p) {
      const dur = 0.16;
      v.nb(t, { f: 900 * p, f2: 3200 * p, sweep: dur * 0.6, q: 1.4, a: dur * 0.45, d: dur * 0.55, g: 0.45 });
      v.nb(t, { type: 'highpass', f: 5000, a: dur * 0.4, d: dur * 0.5, g: 0.12 });
    },
  },
  knife_hit: {
    prio: 4, reverb: 0.05, gain: 0.9, vary: 0.08,
    fn(v, t, p) {
      v.tone(t, { f: 140 * p, f2: 60, a: 0.002, d: 0.12, g: 0.7 });
      v.nb(t, { type: 'lowpass', f: 900, a: 0.001, d: 0.1, g: 0.5 });
      v.nb(t + 0.01, { f: 2200 * p, q: 2, a: 0.001, d: 0.05, g: 0.2 });
    },
  },
  // --- player state --------------------------------------------------------
  hit_player: {
    prio: 5, reverb: 0, gain: 0.9, minGap: 0.04,
    fn(v, t, p) {
      v.tone(t, { f: 75 * p, f2: 32, a: 0.003, d: 0.3, g: 0.9 });
      v.nb(t, { type: 'lowpass', f: 450, a: 0.002, d: 0.18, g: 0.45 });
      v.nb(t, { f: 1200, q: 1, a: 0.001, d: 0.04, g: 0.2 });
      v.tone(t + 0.02, { f: 3700, a: 0.08, d: 1.3, g: 0.025 });
      v.tone(t + 0.02, { f: 3707 + rand(0, 6), a: 0.08, d: 1.2, g: 0.02 });
    },
  },
  death: {
    prio: 6, reverb: 0.25, gain: 1, vary: 0,
    fn(v, t) {
      v.tone(t, { f: 60, f2: 24, a: 0.004, d: 0.9, g: 1.0 });
      v.nb(t, { type: 'lowpass', f: 300, f2: 80, a: 0.003, d: 0.7, g: 0.5 });
      const lp = v.filter('lowpass', 420, 0.7);
      lp.connect(v.out);
      for (const [f, det] of [[73.42, -6], [87.31, 5], [110, -3], [36.71, 0]]) {
        v.tone(t + 0.05, { type: 'triangle', f, f2: f * 0.97, a: 0.8, hold: 0.8, d: 2.5, g: 0.13, detune: det, dest: lp });
      }
      v.tone(t + 0.05, { f: 4000, a: 0.3, d: 2.5, g: 0.012 });
    },
  },
  breath: {
    prio: 3, reverb: 0.02, gain: 0.8, minGap: 0.6,
    fn(v, t, p) {
      const inh = rand(0.33, 0.45);
      breathPart(v, t, inh, 1100, 2600, 0.22, 0.7, p);
      breathPart(v, t + inh + 0.08, rand(0.45, 0.6), 750, 1700, 0.28, 0.25, p);
    },
  },
  // --- meds & looting -------------------------------------------------------
  bandage: {
    prio: 2, reverb: 0.03, gain: 0.8,
    fn(v, t, p) {
      v.grains(t, 0.35, { f: 2600 * p, q: 0.7, g: 0.25, dmin: 0.002, dmax: 0.007, gap: 0.006, fvar: 0.5 });
      v.nb(t, { type: 'highpass', f: 1500, a: 0.05, d: 0.3, g: 0.05 });
      for (const dt of [0.5, 0.85, 1.2]) {
        v.nb(t + dt, { f: 1200 * p, f2: 2000 * p, q: 0.9, a: 0.08, d: 0.2, g: 0.08 });
        v.grains(t + dt + 0.03, 0.2, { f: 1800 * p, q: 0.8, g: 0.06, dmin: 0.01, dmax: 0.03, gap: 0.01 });
      }
    },
  },
  medkit: {
    prio: 2, reverb: 0.03, gain: 0.8,
    fn(v, t, p) {
      v.grains(t, 0.4, { f: 1800 * p, q: 0.8, g: 0.12, dmin: 0.01, dmax: 0.03, gap: 0.01 });
      v.click(t + 0.45, 2400 * p, 0.3, 0.012);
      v.click(t + 0.5, 1800 * p, 0.25, 0.012);
      v.tone(t + 0.5, { f: 600 * p, f2: 450, a: 0.001, d: 0.04, g: 0.08 });
      v.grains(t + 0.6, 0.3, { f: 2200 * p, q: 0.8, g: 0.1, dmin: 0.01, dmax: 0.03, gap: 0.012 });
    },
  },
  pills: {
    prio: 2, reverb: 0.03, gain: 0.8,
    fn(v, t, p) {
      const r = { f: 5000 * p, q: 6, g: 0.18, dmin: 0.002, dmax: 0.006, gap: 0.012, fvar: 0.3 };
      v.grains(t, 0.18, r);
      v.grains(t + 0.26, 0.18, r);
      v.click(t + 0.55, 1600 * p, 0.2, 0.012);
      v.tone(t + 0.55, { f: 520 * p, f2: 380, a: 0.001, d: 0.03, g: 0.06 });
    },
  },
  surgical: {
    prio: 2, reverb: 0.04, gain: 0.8,
    fn(v, t, p) {
      v.grains(t, 0.8, { f: 1700 * p, q: 0.8, g: 0.12, dmin: 0.01, dmax: 0.035, gap: 0.01, fvar: 0.5 });
      for (let i = 0; i < 4; i++) {
        const tt = t + 0.3 + i * rand(0.3, 0.42);
        v.click(tt, 3600 * p, 0.12, 0.006);
        v.ring(tt, rand(3000, 5200) * p, [1, 2.1, 3.3], 0.05, 0.25);
      }
      v.grains(t + 1.3, 0.6, { f: 2000 * p, q: 0.8, g: 0.1, dmin: 0.01, dmax: 0.03, gap: 0.015, fvar: 0.5 });
    },
  },
  // stimulants / debuff drugs (src/med-fx.js): auto-injector cap pop + spring-loaded clack + hiss, pouch squeeze, nasal spray
  injector: {
    prio: 2, reverb: 0.03, gain: 0.85,
    fn(v, t, p) {
      v.click(t, 2100 * p, 0.22, 0.01);                                       // safety cap off
      v.tone(t + 0.02, { f: 900 * p, f2: 500, a: 0.001, d: 0.05, g: 0.05 });
      v.click(t + 0.42, 3200 * p, 0.45, 0.008);                               // spring fires
      v.tone(t + 0.42, { type: 'square', f: 260 * p, f2: 140, a: 0.001, d: 0.05, g: 0.06 });
      v.nb(t + 0.45, { type: 'highpass', f: 5200 * p, q: 0.7, a: 0.01, d: 0.35, g: 0.07 });   // drug hiss
      v.click(t + 0.9, 1500 * p, 0.12, 0.012);                                // pull out
    },
  },
  gel: {
    prio: 2, reverb: 0.02, gain: 0.8,
    fn(v, t, p) {
      v.click(t, 1300 * p, 0.12, 0.01);                                       // twist cap
      v.grains(t + 0.15, 0.4, { type: 'lowpass', f: 700 * p, q: 1.5, g: 0.16, dmin: 0.02, dmax: 0.05, gap: 0.02, fvar: 0.4 });   // squeeze
      v.tone(t + 0.62, { f: 180 * p, f2: 120, a: 0.01, d: 0.12, g: 0.08 });  // gulp
    },
  },
  nasal: {
    prio: 2, reverb: 0.02, gain: 0.8,
    fn(v, t, p) {
      v.click(t, 2600 * p, 0.12, 0.008);
      v.nb(t + 0.12, { f: 3800 * p, q: 0.9, a: 0.005, d: 0.16, g: 0.16 });   // spray
      v.nb(t + 0.35, { type: 'lowpass', f: 1400 * p, f2: 700, q: 0.8, a: 0.04, d: 0.3, g: 0.12 });   // sniff
    },
  },
  search: {
    prio: 1, reverb: 0.04, gain: 0.8, minGap: 0.25, vary: 0.1,
    fn(v, t, p) {
      v.grains(t, 0.5, { f: 1600 * p, q: 0.7, g: 0.18, dmin: 0.01, dmax: 0.04, gap: 0.012, fvar: 0.6 });
      v.tone(t + rand(0.05, 0.3), { f: 200 * p, f2: 120, a: 0.002, d: 0.05, g: 0.12 });
      v.click(t + rand(0.2, 0.4), 2000 * p, 0.1, 0.012);
    },
  },
  itemPick: {
    prio: 2, ui: true, reverb: 0, gain: 0.8, minGap: 0.03,
    fn(v, t, p) {
      v.nb(t, { f: 2200 * p, q: 1, a: 0.002, d: 0.05, g: 0.18 });
      v.tone(t, { f: 700 * p, f2: 1100 * p, a: 0.002, d: 0.05, g: 0.06 });
      v.click(t + 0.01, 3000 * p, 0.1, 0.006);
    },
  },
  itemDrop: {
    prio: 2, ui: true, reverb: 0, gain: 0.8, minGap: 0.03,
    fn(v, t, p) {
      v.tone(t, { f: 170 * p, f2: 90, a: 0.002, d: 0.07, g: 0.3 });
      v.nb(t, { type: 'lowpass', f: 1600 * p, a: 0.001, d: 0.06, g: 0.2 });
    },
  },
  zip: {
    prio: 2, ui: true, reverb: 0, gain: 0.8, minGap: 0.15,
    fn(v, t, p) {
      const dur = rand(0.3, 0.42);
      const o = v.osc('sawtooth', 40, t, t + dur);
      o.frequency.setValueAtTime(40 * p, t);
      o.frequency.linearRampToValueAtTime(rand(100, 140) * p, t + dur * 0.6);
      o.frequency.linearRampToValueAtTime(70 * p, t + dur);
      const hp = v.filter('highpass', 1500, 0.7);
      const bp = v.filter('bandpass', 3500 * p, 1.5);
      const eg = v.gain(0);
      eg.gain.setValueAtTime(0, t);
      eg.gain.linearRampToValueAtTime(0.5, t + 0.03);
      eg.gain.setValueAtTime(0.5, t + dur - 0.05);
      eg.gain.linearRampToValueAtTime(0, t + dur);
      v.chain(o, hp, bp, eg, v.out);
      v.nb(t, { f: 2500 * p, q: 0.8, a: 0.03, hold: dur - 0.08, d: 0.05, g: 0.05 });
    },
  },
  // --- UI --------------------------------------------------------------------
  uiClick: {
    prio: 1, ui: true, reverb: 0, gain: 0.8, vary: 0.02, minGap: 0.02,
    fn(v, t, p) {
      v.tone(t, { f: 1500 * p, a: 0.001, d: 0.03, g: 0.12 });
      v.click(t, 3500 * p, 0.08, 0.004);
    },
  },
  uiHover: {
    prio: 1, ui: true, reverb: 0, gain: 0.8, vary: 0.02, minGap: 0.035,
    fn(v, t, p) { v.tone(t, { f: 2400 * p, a: 0.001, d: 0.015, g: 0.04 }); },
  },
  buy: {
    prio: 2, ui: true, reverb: 0, gain: 0.8, vary: 0.01,
    fn(v, t, p) {
      v.nb(t, { f: 3200, q: 1.2, a: 0.001, d: 0.05, g: 0.1 });   // "cha"
      v.click(t, 1800, 0.15, 0.01);
      v.grains(t + 0.02, 0.08, { f: 5500, q: 5, g: 0.05, dmin: 0.002, dmax: 0.006, gap: 0.01 });
      v.ring(t + 0.08, 2093 * p, [1, 2.76], 0.06, 0.45);           // "ching"
      v.ring(t + 0.15, 2637 * p, [1, 2.76], 0.055, 0.6);
    },
  },
  sell: {
    prio: 2, ui: true, reverb: 0, gain: 0.8, vary: 0.01,
    fn(v, t, p) {
      v.tone(t, { f: 300, f2: 200, a: 0.002, d: 0.06, g: 0.12 });
      v.grains(t + 0.02, 0.14, { f: 5000, q: 5, g: 0.05, dmin: 0.002, dmax: 0.006, gap: 0.015 });
      v.ring(t + 0.04, 1568 * p, [1, 2.76], 0.05, 0.35);
      v.ring(t + 0.11, 2093 * p, [1, 2.76], 0.05, 0.45);
    },
  },
  // --- extraction / raid flow -------------------------------------------------
  extract_start: {
    prio: 4, ui: true, reverb: 0, gain: 0.8, vary: 0,
    fn(v, t) {
      v.nb(t, { f: 2500, q: 0.8, a: 0.005, d: 0.15, g: 0.12 });
      v.grains(t, 0.15, { f: 3000, q: 1, g: 0.1, dmin: 0.002, dmax: 0.006, gap: 0.01 });
      const bp = v.filter('bandpass', 1500, 2);
      bp.connect(v.out);
      v.tone(t + 0.17, { type: 'square', f: 1200, a: 0.002, hold: 0.07, d: 0.02, g: 0.16, dest: bp });
      v.tone(t + 0.29, { type: 'square', f: 1600, a: 0.002, hold: 0.09, d: 0.03, g: 0.16, dest: bp });
      v.nb(t + 0.42, { f: 2200, q: 0.8, a: 0.002, d: 0.08, g: 0.06 });
    },
  },
  extract_tick: {
    prio: 3, ui: true, reverb: 0, gain: 0.8, vary: 0, minGap: 0.08,
    fn(v, t, p) { v.tone(t, { f: 1000 * p, a: 0.003, hold: 0.04, d: 0.05, g: 0.1 }); },
  },
  extract_done: {
    prio: 5, ui: true, reverb: 0, gain: 0.8, vary: 0,
    fn(v, t) {
      [659.25, 880, 1318.5].forEach((f, i) => {
        v.tone(t + i * 0.09, { type: 'triangle', f, a: 0.005, d: 0.6, g: 0.12 });
        v.tone(t + i * 0.09, { f: f * 2, a: 0.005, d: 0.3, g: 0.025 });
      });
    },
  },
  // achievement unlocked (src/achievements.js): bright rising arpeggio + shimmer
  achievement: {
    prio: 5, ui: true, reverb: 0, gain: 0.8, vary: 0,
    fn(v, t) {
      v.nb(t, { f: 2600, q: 0.9, a: 0.002, d: 0.08, g: 0.06 });
      [523.25, 783.99, 1046.5, 1567.98].forEach((f, i) => {
        v.tone(t + i * 0.075, { type: 'triangle', f, a: 0.004, d: 0.7 - i * 0.08, g: 0.11 });
        v.tone(t + i * 0.075, { f: f * 2, a: 0.004, d: 0.35, g: 0.02 });
      });
      v.ring(t + 0.32, 3136, [1, 2.76], 0.04, 0.9);
    },
  },
  raid_start: {
    prio: 6, reverb: 0.3, gain: 0.9, vary: 0,
    fn(v, t) {
      v.tone(t, { f: 48, f2: 26, a: 0.005, d: 1.5, g: 0.9 });
      v.nb(t, { type: 'lowpass', f: 220, f2: 60, a: 0.005, d: 1.3, g: 0.6 });
      v.nb(t, { type: 'highpass', f: 1500, a: 0.001, d: 0.05, g: 0.2 });
      v.grains(t + 0.2, 0.6, { f: 2400, q: 0.9, g: 0.1, dmin: 0.002, dmax: 0.01, gap: 0.01, fvar: 0.4 });
      v.nb(t + 0.2, { f: 2000, q: 0.8, a: 0.02, hold: 0.5, d: 0.1, g: 0.06 });
      const bp = v.filter('bandpass', 1100, 2);
      bp.connect(v.out);
      v.tone(t + 0.85, { type: 'square', f: 900, a: 0.002, hold: 0.06, d: 0.02, g: 0.12, dest: bp });
      v.tone(t + 1.0, { type: 'square', f: 1200, a: 0.002, hold: 0.06, d: 0.02, g: 0.12, dest: bp });
    },
  },
  raid_end_fail: {
    prio: 6, reverb: 0.3, gain: 0.9, vary: 0,
    fn(v, t) {
      v.tone(t, { f: 55, f2: 30, a: 0.005, d: 1.0, g: 0.7 });
      const lp = v.filter('lowpass', 500, 0.7);
      lp.connect(v.out);
      for (const [f, det] of [[36.71, 0], [73.42, -5], [87.31, 6], [110, -4]]) {
        v.tone(t + 0.1, { type: 'triangle', f, a: 0.6, hold: 1.0, d: 3.0, g: 0.1, detune: det, dest: lp });
      }
      v.tone(t + 0.4, { f: 293.66, f2: 220, sweep: 2.2, a: 0.3, d: 2.5, g: 0.04 });
    },
  },
  // --- world ------------------------------------------------------------------
  shout: {
    prio: 3, reverb: 0.15, gain: 0.9, vary: 0.08, ref: 4, minGap: 0.12,
    fn(v, t, p) {
      const words = pick(SHOUTS);
      const f0 = rand(140, 200) * p;
      let tt = t + 0.05;
      words.forEach(([dur, a, b], i) => {
        syllable(v, tt, dur * rand(0.9, 1.1), f0 * (i ? 0.92 : 1), VOW[a], VOW[b], 0.5);
        tt += dur + 0.05;
      });
    },
  },
  // --- bosses (src/bosses.js) ---------------------------------------------------
  // boss voice bark: low, gravelly multi-syllable command shout
  boss_bark: {
    prio: 4, reverb: 0.25, gain: 1.15, vary: 0.03, ref: 8, minGap: 0.5,
    fn(v, t, p) {
      const f0 = rand(88, 112) * p;
      const vs = Object.keys(VOW);
      let tt = t + 0.04;
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const dur = rand(0.13, 0.28) * (i === n - 1 ? 1.5 : 1);
        syllable(v, tt, dur, f0 * (1 - i * 0.035), VOW[pick(vs)], VOW[pick(vs)], 0.62);
        tt += dur + rand(0.03, 0.07);
      }
      v.tone(t + 0.04, { type: 'sawtooth', f: f0 * 0.5, a: 0.03, hold: tt - t - 0.12, d: 0.1, g: 0.05 });   // chest rumble
    },
  },
  // tension sting when a boss engages (UI bus)
  boss_sting: {
    prio: 5, ui: true, gain: 0.7, vary: 0,
    fn(v, t, p) {
      const lp = v.filter('lowpass', 950, 0.9);
      lp.connect(v.out);
      for (const [f, det] of [[55, 0], [65.4, 7], [82.4, -5], [110, 4]]) v.tone(t, { type: 'sawtooth', f: f * p, a: 0.015, hold: 0.3, d: 1.8, g: 0.12, detune: det, dest: lp });
      v.tone(t, { f: 52 * p, f2: 30, a: 0.004, d: 0.9, g: 0.55 });
      v.nb(t, { type: 'lowpass', f: 420, q: 0.7, a: 0.004, d: 0.5, g: 0.45 });
      v.nb(t + 0.02, { f: 2600, q: 3, a: 0.002, d: 0.9, g: 0.05 });
    },
  },
  // boss eliminated (UI bus): heavy hit and a falling fifth
  boss_down: {
    prio: 5, ui: true, gain: 0.65, vary: 0,
    fn(v, t, p) {
      v.tone(t, { f: 60 * p, f2: 34, a: 0.003, d: 0.7, g: 0.6 });
      v.nb(t, { type: 'lowpass', f: 600, q: 0.7, a: 0.003, d: 0.35, g: 0.4 });
      const lp = v.filter('lowpass', 1400, 0.8);
      lp.connect(v.out);
      for (const [f, f2, dt] of [[220, 146.8, 0.06], [164.8, 110, 0.12]]) v.tone(t + dt, { type: 'triangle', f: f * p, f2: f2 * p, sweep: 1.4, a: 0.02, hold: 0.4, d: 1.4, g: 0.12, dest: lp });
    },
  },
  door: {
    prio: 2, reverb: 0.15, gain: 0.8, vary: 0.1, ref: 3,
    fn(v, t, p) {
      v.click(t, 1800 * p, 0.3, 0.015);
      v.tone(t, { f: 200 * p, f2: 140, a: 0.001, d: 0.05, g: 0.15 });
      creak(v, t + 0.08, p, rand(0.8, 1.2), false, 1.2);
    },
  },
  // --- locked doors (src/doors.js) ---------------------------------------------
  door_locked: {   // handle yanked against a locked bolt
    prio: 2, reverb: 0.12, gain: 0.8, vary: 0.06, ref: 3, minGap: 0.25,
    fn(v, t, p) {
      for (const [dt, g] of [[0, 0.45], [0.09, 0.35], [0.2, 0.4]]) {
        v.click(t + dt, 1500 * p, g, 0.02);
        v.tone(t + dt, { f: 140 * p, f2: 90, a: 0.001, d: 0.06, g: g * 0.5 });
        v.ring(t + dt, 620 * p, [1, 2.4, 3.9], g * 0.25, 0.09);
      }
    },
  },
  door_unlock: {   // key in, turn, bolt retracts
    prio: 2, reverb: 0.08, gain: 0.8, vary: 0.05, ref: 2.5,
    fn(v, t, p) {
      v.grains(t, 0.12, { f: 4200 * p, q: 2, g: 0.18, dmin: 0.003, dmax: 0.008, gap: 0.012 });
      v.click(t + 0.2, 2600 * p, 0.3, 0.01);
      v.click(t + 0.36, 2100 * p, 0.35, 0.012);
      v.click(t + 0.5, 1300 * p, 0.55, 0.02);
      v.tone(t + 0.5, { f: 180 * p, f2: 110, a: 0.001, d: 0.08, g: 0.3 });
    },
  },
  keycard_ok: {    // reader accepts: two rising beeps + magnetic bolt
    prio: 2, reverb: 0.06, gain: 0.7, vary: 0.01, ref: 3,
    fn(v, t, p) {
      v.tone(t, { type: 'square', f: 1320 * p, a: 0.003, hold: 0.07, d: 0.03, g: 0.08 });
      v.tone(t + 0.13, { type: 'square', f: 1760 * p, a: 0.003, hold: 0.1, d: 0.04, g: 0.08 });
      v.nb(t + 0.32, { type: 'lowpass', f: 500, q: 0.8, a: 0.002, d: 0.12, g: 0.5 });
      v.click(t + 0.32, 900 * p, 0.5, 0.025);
    },
  },
  keycard_deny: {  // reader refuses: low double buzz
    prio: 2, reverb: 0.06, gain: 0.7, vary: 0.01, ref: 3, minGap: 0.3,
    fn(v, t, p) {
      for (const dt of [0, 0.16]) v.tone(t + dt, { type: 'square', f: 220 * p, a: 0.003, hold: 0.1, d: 0.03, g: 0.08 });
    },
  },
  shutter: {       // roll-up garage shutter
    prio: 2, reverb: 0.15, gain: 0.85, vary: 0.06, ref: 4,
    fn(v, t, p) {
      v.click(t, 1200 * p, 0.5, 0.03);
      v.grains(t + 0.05, 1.5, { f: 1600 * p, q: 1.4, g: 0.32, dmin: 0.006, dmax: 0.02, gap: 0.02 });
      v.nb(t + 0.05, { type: 'lowpass', f: 380 * p, q: 0.7, a: 0.2, hold: 1.0, d: 0.3, g: 0.3 });
      v.ring(t + 1.55, 410 * p, [1, 2.1, 3.3], 0.3, 0.25);
    },
  },
  // --- throwables (src/throwables.js) ------------------------------------------
  grenade_pin: {
    prio: 3, reverb: 0.03, gain: 0.75, vary: 0.05, ref: 2,
    fn(v, t, p) {
      v.click(t, 2900 * p, 0.3, 0.01);                               // pin ring pulled
      v.nb(t + 0.01, { f: 5200 * p, f2: 2600 * p, q: 3, a: 0.004, d: 0.06, g: 0.12 });
      v.ring(t + 0.03, 3100 * p, [1, 1.47, 2.2], 0.05, 0.22);        // ring jingle
      v.click(t + 0.16, 2200 * p, 0.26, 0.012);                      // spoon flies off
      v.ring(t + 0.17, 1700 * p, [1, 2.6, 4.1], 0.06, 0.35);
    },
  },
  grenade_throw: {
    prio: 3, reverb: 0.03, gain: 0.75, vary: 0.08,
    fn(v, t, p) {
      const dur = 0.24;
      v.nb(t, { f: 600 * p, f2: 2200 * p, sweep: dur * 0.6, q: 1.2, a: dur * 0.45, d: dur * 0.55, g: 0.4 });
      v.nb(t, { type: 'lowpass', f: 380, a: 0.03, d: 0.18, g: 0.18 });            // cloth / body
    },
  },
  knife_throw: {
    prio: 3, reverb: 0.03, gain: 0.7, vary: 0.08,
    fn(v, t, p) {
      v.nb(t, { f: 1500 * p, f2: 4200 * p, sweep: 0.1, q: 1.5, a: 0.06, d: 0.09, g: 0.4 });
      v.grains(t + 0.05, 0.25, { f: 2600 * p, q: 3, g: 0.12, dmin: 0.01, dmax: 0.02, gap: 0.025, fvar: 0.15 });   // spinning flutter
    },
  },
  knife_stick: {
    prio: 3, reverb: 0.06, gain: 0.85, vary: 0.08, ref: 3,
    fn(v, t, p) {
      v.tone(t, { f: 210 * p, f2: 120, a: 0.001, d: 0.08, g: 0.55 });
      v.nb(t, { f: 900 * p, q: 2.5, a: 0.001, d: 0.06, g: 0.35 });
      v.ring(t + 0.005, 620 * p, [1, 2.3, 3.9], 0.05, 0.3);          // blade quiver
    },
  },
  grenade_bounce: {
    prio: 2, reverb: 0.1, gain: 0.8, vary: 0.12, ref: 3, minGap: 0.05,
    fn(v, t, p) {
      v.tone(t, { f: 170 * p, f2: 95, a: 0.001, d: 0.07, g: 0.5 });
      v.nb(t, { f: 1300 * p, q: 1.6, a: 0.0008, d: 0.05, g: 0.35 });
      v.ring(t, rand(700, 900) * p, [1, 2.1, 3.7], 0.07, 0.2);
    },
  },
  explosion: {
    prio: 6, reverb: 0.45, gain: 1.5, vary: 0.06, ref: 16, minGap: 0.03,
    fn(v, t, p) {
      const sh = v.shaper(4); sh.connect(v.out);
      v.nb(t, { type: 'highpass', f: 1600, q: 0.7, a: 0.0004, d: 0.03, g: 1.0, dest: sh });            // crack
      v.tone(t, { f: 95 * p, f2: 26, sweep: 0.9, a: 0.002, d: 1.1, g: 1.2, dest: sh });                 // chest thump
      v.tone(t, { type: 'triangle', f: 150 * p, f2: 40, sweep: 0.4, a: 0.001, d: 0.45, g: 0.45, dest: sh });
      v.nb(t, { type: 'lowpass', f: 2600, f2: 160, sweep: 1.4, q: 0.8, a: 0.002, d: 1.6, g: 1.0 });      // blast body
      v.nb(t + 0.02, { type: 'lowpass', f: 300, f2: 60, sweep: 3, q: 0.6, a: 0.05, d: 3.2, g: 0.7 });   // rolling rumble
      v.grains(t + 0.12, 1.4, { f: 3400, q: 1.4, g: 0.09, dmin: 0.003, dmax: 0.012, gap: 0.05, fvar: 0.5 });   // debris rain
    },
  },
  flashbang: {
    prio: 6, reverb: 0.4, gain: 1.4, vary: 0.04, ref: 16,
    fn(v, t, p) {
      const sh = v.shaper(6); sh.connect(v.out);
      v.nb(t, { type: 'highpass', f: 2200, q: 0.7, a: 0.0003, d: 0.05, g: 1.2, dest: sh });            // ear-splitting crack
      v.tone(t, { type: 'square', f: 900 * p, f2: 300, a: 0.0003, d: 0.03, g: 0.4, dest: sh });
      v.tone(t, { f: 120 * p, f2: 40, sweep: 0.4, a: 0.002, d: 0.6, g: 0.8, dest: sh });
      v.nb(t, { type: 'lowpass', f: 3500, f2: 300, sweep: 0.8, a: 0.002, d: 1.0, g: 0.6 });
      v.ring(t + 0.01, 2600 * p, [1, 1.41, 2.03], 0.08, 1.2);
    },
  },
  smoke_hiss: {
    prio: 3, reverb: 0.1, gain: 0.7, vary: 0.05, ref: 4,
    fn(v, t, p) {
      v.click(t, 1500 * p, 0.3, 0.02);                                                                  // igniter pop
      v.nb(t + 0.02, { f: 3800 * p, q: 0.8, a: 0.25, hold: 4.2, d: 2.2, g: 0.5 });                       // gas jet
      v.nb(t + 0.02, { type: 'highpass', f: 6500, a: 0.3, hold: 3.8, d: 2.0, g: 0.18 });
      v.grains(t + 0.3, 6, { f: 1600 * p, q: 1.2, g: 0.08, dmin: 0.01, dmax: 0.04, gap: 0.03, fvar: 0.4 }); // sputter
    },
  },
  tinnitus: {
    prio: 5, reverb: 0, gain: 0.5, vary: 0.02, ui: true,
    fn(v, t, p) {
      v.tone(t, { f: 3950 * p, a: 0.04, hold: 0.8, d: 4.5, g: 0.11 });
      v.tone(t, { f: 3958 * p, a: 0.05, hold: 0.6, d: 4.0, g: 0.07 });
      v.tone(t, { f: 7300 * p, a: 0.02, d: 1.6, g: 0.025 });
    },
  },
  grenade_call: {
    prio: 4, reverb: 0.15, gain: 1, vary: 0.06, ref: 5, minGap: 0.3,
    fn(v, t, p) {
      const f0 = rand(170, 220) * p;                                   // urgent, high-pitched call: "Gre-NADE!"
      syllable(v, t + 0.03, 0.13, f0, VOW.E, VOW.E, 0.55);
      syllable(v, t + 0.2, 0.34, f0 * 1.12, VOW.AE, VOW.I, 0.6);
    },
  },
};

// settings categories for sfx() (gunshot() always goes to 'gun')
const SFX_CAT = {
  footstep_concrete: 'step', footstep_dirt: 'step', footstep_metal: 'step', jump: 'step', land: 'step',
  shout: 'voice', boss_bark: 'voice', grenade_call: 'voice', death: 'voice', breath: 'voice',
};

// ---------------------------------------------------------------------------
// AudioEngine
// ---------------------------------------------------------------------------
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this._vol = 0.8;
    this._musicVol = 0.5;
    this._muffle = 0;
    this._lis = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1 };
    this._ambWanted = null;
    this._ambName = null;
    this._amb = null;
    this._musicLevel = -1;
    this._musicApplied = -1;
    this._layers = {};
    this._hb = 0;
    this._hbTimer = 0;
    this._hbNext = 0;
    this._voices = [];
    this.lite = false;   // 軽量モード: fewer voices, no HRTF, short reverb, bigger output buffer (setLite)
    this._curves = new Map();
    this._last = Object.create(null);
    this._warned = new Set();
  }

  // ---- lifecycle -------------------------------------------------------------
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') { try { const r = this.ctx.resume(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ } }
      return;
    }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    try {
      try { this.ctx = new AC({ latencyHint: this.lite ? 'playback' : 'interactive' }); } catch (e) { this.ctx = new AC(); }   // lite: larger buffer → fewer dropouts on slow PCs
      this._build();
    } catch (e) {
      this._err(e);
      try { if (this.ctx && this.ctx.close) this.ctx.close(); } catch (e2) { /* ignore */ }
      this.ctx = null;
      return;
    }
    if (this.ctx.state === 'suspended') { try { const r = this.ctx.resume(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ } }
    // apply remembered settings
    this.setVolume(this._vol);
    this.setMusicVolume(this._musicVol);
    this.setSfxVolume(this._sfxVol ?? 1);
    this.setAmbVolume(this._ambVol ?? 0.35);
    this._applyCats();
    this.setMuffle(this._muffle);
    this._applyListener();
    this._safe(() => this._applyAmbience());
    this._safe(() => this._applyMusic(false));
    this._safe(() => this._applyHeartbeat());
  }

  /** 軽量モード on/off. Voice caps / panning / reverb apply at once; the output buffer size on the next page load. */
  setLite(on) {
    on = !!on;
    if (this.lite === on) return;
    this.lite = on;
    if (this.ctx && this.conv) this._safe(() => { this.conv.buffer = this._makeIR(on ? 1.2 : 2.6); });
    if (on) { const lim = LITE_VOICES; while (this._voices.length > lim) { const v = this._voices.reduce((a, b) => (b.prio < a.prio ? b : a)); v.kill(); if (this._voices.includes(v)) this._removeVoice(v); } }
  }

  get ready() { return !!this.ctx && this.ctx.state === 'running'; }

  _build() {
    const c = this.ctx;
    // shared white noise (2 s mono)
    const len = Math.floor(c.sampleRate * 2);
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;

    // master chain
    this.master = c.createGain();
    this.master.gain.value = this._vol;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.knee.value = 8; this.comp.ratio.value = 5;
    this.comp.attack.value = 0.002; this.comp.release.value = 0.22;
    this.limiter = c.createDynamicsCompressor();
    this.limiter.threshold.value = -2; this.limiter.knee.value = 0; this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.001; this.limiter.release.value = 0.08;
    this.master.connect(this.comp); this.comp.connect(this.limiter); this.limiter.connect(c.destination);

    // muffle stage (everything except UI / heartbeat)
    this.muffleLP = c.createBiquadFilter();
    this.muffleLP.type = 'lowpass'; this.muffleLP.frequency.value = 22000; this.muffleLP.Q.value = 0.5;
    this.muffleG = c.createGain();
    this.muffleLP.connect(this.muffleG); this.muffleG.connect(this.master);

    this.world = c.createGain(); this.world.connect(this.muffleLP);
    this.ui = c.createGain(); this.ui.gain.value = 0.9; this.ui.connect(this.master);
    this.direct = c.createGain(); this.direct.connect(this.master);
    this.ambBus = c.createGain(); this.ambBus.gain.value = this._ambVol ?? 0.35; this.ambBus.connect(this.world);
    this.musicBus = c.createGain(); this.musicBus.gain.value = this._musicVol; this.musicBus.connect(this.muffleLP);   // bypasses world gain (= SFX volume)
    this.musicRev = c.createGain();   // music's reverb send (follows the music volume / mute)

    // shared reverb
    this.reverbIn = c.createGain();
    this.conv = c.createConvolver();
    this.conv.buffer = this._makeIR(this.lite ? 1.2 : 2.6);
    this.reverbOut = c.createGain(); this.reverbOut.gain.value = 0.55;
    this.reverbIn.connect(this.conv); this.conv.connect(this.reverbOut); this.reverbOut.connect(this.world);
    this.musicRev.connect(this.reverbIn);

    // outdoor slap-back for the player's own gun (industrial walls at various distances)
    this.slapIn = c.createGain();
    const taps = [[0.085, 3800, 0.3, -0.55], [0.19, 2600, 0.22, 0.6], [0.34, 1700, 0.15, -0.35], [0.57, 1100, 0.1, 0.45], [0.86, 800, 0.06, -0.1]];
    for (const [dt, f, g, pan] of taps) {
      const d = c.createDelay(2); d.delayTime.value = dt;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f; lp.Q.value = 0.5;
      const gg = c.createGain(); gg.gain.value = g;
      const sp = this._stereo(pan);
      this.slapIn.connect(d); d.connect(lp); lp.connect(gg); gg.connect(sp); sp.connect(this.world);
      const rs = c.createGain(); rs.gain.value = 0.3; gg.connect(rs); rs.connect(this.reverbIn);
    }

    // per-category buses under the SFX volume (settings: 銃声 / 足音 / 声), each with its own reverb + slap sends
    this.cat = {};
    for (const k of ['gun', 'step', 'voice']) {
      const out = c.createGain(); out.connect(this.world);
      const rev = c.createGain(); rev.connect(this.reverbIn);
      const slap = c.createGain(); slap.connect(this.slapIn);
      this.cat[k] = { out, rev, slap };
    }

    const L = c.listener;
    if (L.upX) { L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
  }

  _makeIR(sec) {
    const c = this.ctx, sr = c.sampleRate, len = Math.floor(sr * sec);
    const buf = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const x = i / len;
        const e = Math.pow(1 - x, 3.2) * (x < 0.004 ? x / 0.004 : 1);
        const a = 0.85 - 0.75 * x; // tail gets darker
        lp += a * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * e;
      }
      const er = [[11, 0.5], [23, 0.35], [37, 0.3], [58, 0.22], [83, 0.18], [121, 0.12], [170, 0.08]];
      for (const [ms, g] of er) {
        const idx = Math.floor((ms + (ch ? rand(1, 4) : 0)) * sr / 1000);
        if (idx < len) d[idx] += g * (Math.random() < 0.5 ? -1 : 1) * rand(0.7, 1);
      }
    }
    return buf;
  }

  _curve(drive) {
    const k = Math.round(drive * 10) / 10;
    let c = this._curves.get(k);
    if (!c) {
      const n = 2048;
      c = new Float32Array(n);
      const norm = Math.tanh(k);
      for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / norm; }
      this._curves.set(k, c);
    }
    return c;
  }

  _stereo(p) {
    const c = this.ctx;
    if (c.createStereoPanner) { const s = c.createStereoPanner(); s.pan.value = clamp(p, -1, 1); return s; }
    return c.createGain();
  }

  _panner(pos, d) {
    const p = this.ctx.createPanner();
    p.panningModel = !this.lite && d < 30 ? 'HRTF' : 'equalpower';   // HRTF is costly per voice: near sounds only, never in lite mode
    p.distanceModel = 'inverse';
    p.refDistance = 1;
    p.maxDistance = 10000;
    p.rolloffFactor = 0; // distance attenuation handled manually (consistent with our lowpass)
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
    else p.setPosition(pos.x, pos.y, pos.z);
    return p;
  }

  _dist(pos) {
    const l = this._lis;
    const dx = pos.x - l.x, dy = pos.y - l.y, dz = pos.z - l.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  _validPos(pos) {
    return pos && finite(pos.x, pos.y, pos.z) ? pos : null;
  }

  _around(rmin, rmax, yOff = 0) {
    const a = Math.random() * Math.PI * 2, r = rand(rmin, rmax), l = this._lis;
    return { x: l.x + Math.cos(a) * r, y: l.y + yOff, z: l.z + Math.sin(a) * r };
  }

  // Route a voice's output: dry → (distance LP → attenuation → panner) → bus, plus reverb send.
  _route(v, { pos = null, bus = this.world, rev = this.reverbIn, reverb = 0.1, ref = 2, lpBase = 18000, lpScale = 14, minLP = 200 } = {}) {
    pos = this._validPos(pos);
    if (!pos) {
      v.out.connect(bus);
      if (reverb > 0) { const s = v.gain(reverb); v.out.connect(s); s.connect(rev); }
      return { d: 0, att: 1, lp: null, post: v.out };
    }
    const d = this._dist(pos);
    const att = ref / (ref + Math.max(0, d - ref));
    const lp = v.filter('lowpass', clamp(lpBase / (1 + d / lpScale), minLP, 20000), 0.5);
    const ag = v.gain(att);
    const pn = v.track(this._panner(pos, d));
    v.chain(v.out, lp, ag, pn, bus);
    if (reverb > 0) {
      const s = v.gain(reverb * Math.sqrt(att) * (1 + Math.min(d / 40, 1.5)));
      lp.connect(s); s.connect(rev);
    }
    return { d, att, lp, post: ag };
  }

  _newVoice(name, prio) {
    if (prio === 0) {
      const fs = this._voices.filter((v) => v.prio === 0);
      if (fs.length >= FOOTSTEP_CAP) fs[0].kill();
    }
    // burst limiter: many sounds starting at once (firefights, explosions) spike the audio thread → drop the less important ones
    if (this.ctx && prio < 6) {
      const now = this.ctx.currentTime, cap = this.lite ? 5 : 10;
      let n = 0; for (const v of this._voices) if (now - v.born < 0.06) n++;
      if (n >= cap) return null;
    }
    if (this._voices.length >= (this.lite ? LITE_VOICES : MAX_VOICES)) {
      let victim = null;
      for (const v of this._voices) {
        if (v.prio > prio) continue;
        if (!victim || v.prio < victim.prio || (v.prio === victim.prio && v.born < victim.born)) victim = v;
      }
      if (!victim) return null;
      victim.kill();
    }
    const v = new Voice(this, prio, name, false);
    this._voices.push(v);
    return v;
  }

  _removeVoice(v) {
    const i = this._voices.indexOf(v);
    if (i >= 0) this._voices.splice(i, 1);
  }

  _err(e) {
    const k = String(e && e.message || e);
    if (this._warned.has(k)) return;
    this._warned.add(k);
    console.warn('[audio]', e);
  }

  _safe(fn) { try { return fn(); } catch (e) { this._err(e); } }

  // ---- settings ----------------------------------------------------------------
  // Every volume has a mute switch (settings: ミュート). Muted keys: vol (master), sfxVol, musicVol, ambVol, gunVol, stepVol, voiceVol, uiVol.
  _eff(key, v) { return this._mutes?.[key] ? 0 : v; }
  _set(node, v, tc = 0.04) { if (node) node.gain.setTargetAtTime(v, this.ctx.currentTime, tc); }

  /** Which volumes are muted ({ key: true }); the slider values are kept. */
  setMutes(m) {
    this._mutes = { ...(m || {}) };
    this.setVolume(this._vol); this.setMusicVolume(this._musicVol); this.setSfxVolume(this._sfxVol ?? 1); this.setAmbVolume(this._ambVol ?? 0.35); this._applyCats();
  }

  setVolume(v) {
    this._vol = clamp(+v || 0, 0, 1);
    if (!this.ctx) return;
    this._safe(() => this._set(this.master, this._eff('vol', this._vol), 0.03));
  }

  setAmbVolume(v) {   // environment sounds (wind, birds, hideout hum)
    this._ambVol = clamp(+v || 0, 0, 1);
    if (!this.ctx || !this.ambBus) return;
    this._safe(() => this._set(this.ambBus, this._eff('ambVol', this._ambVol), 0.05));
  }

  setMusicVolume(v) {
    this._musicVol = clamp(+v || 0, 0, 1);
    if (!this.ctx) return;
    this._safe(() => { const g = this._eff('musicVol', this._musicVol); this._set(this.musicBus, g, 0.05); this._set(this.musicRev, g, 0.05); });
  }

  /** Effects volume (world sounds + ambience + heartbeat); UI clicks and music are separate. */
  setSfxVolume(v) {
    this._sfxVol = clamp(v == null ? 1 : +v || 0, 0, 1);
    if (!this.ctx) return;
    this._safe(() => { const g = this._eff('sfxVol', this._sfxVol); this._set(this.world, g, 0.03); this._set(this.direct, g, 0.03); });
  }

  /** Sub-volumes: gun (銃声), step (足音), voice (声) sit under the SFX volume; ui (UI音) is separate. */
  setCatVolume(cat, v) {
    (this._catVol ||= {})[cat] = clamp(v == null ? 1 : +v || 0, 0, 1);
    this._applyCats();
  }

  _applyCats() {
    if (!this.ctx || !this.cat) return;
    this._safe(() => {
      const cv = this._catVol || {};
      for (const k in this.cat) {
        const g = this._eff(k + 'Vol', cv[k] ?? 1), C = this.cat[k];
        this._set(C.out, g); this._set(C.rev, g); this._set(C.slap, g);
      }
      this._set(this.ui, 0.9 * this._eff('uiVol', cv.ui ?? 1));
    });
  }

  setListener(x, y, z, fx, fy, fz) {
    const l = this._lis;
    if (finite(x, y, z)) { l.x = x; l.y = y; l.z = z; }
    if (finite(fx, fy, fz)) {
      const n = Math.hypot(fx, fy, fz);
      // skip degenerate / straight-up-or-down orientations (parallel to the up vector)
      if (n > 1e-6 && Math.hypot(fx, fz) / n > 0.02) { l.fx = fx / n; l.fy = fy / n; l.fz = fz / n; }
    }
    if (this.ctx) this._applyListener();
  }

  _applyListener() {
    this._safe(() => {
      const L = this.ctx.listener, l = this._lis;
      if (L.positionX) {
        L.positionX.value = l.x; L.positionY.value = l.y; L.positionZ.value = l.z;
        L.forwardX.value = l.fx; L.forwardY.value = l.fy; L.forwardZ.value = l.fz;
      } else {
        L.setPosition(l.x, l.y, l.z);
        L.setOrientation(l.fx, l.fy, l.fz, 0, 1, 0);
      }
    });
  }

  setMuffle(amount) {
    this._muffle = clamp(+amount || 0, 0, 1);
    if (!this.ctx) return;
    this._safe(() => {
      const t = this.ctx.currentTime, a = this._muffle;
      this.muffleLP.frequency.setTargetAtTime(22000 * Math.pow(320 / 22000, a), t, 0.08);
      this.muffleG.gain.setTargetAtTime(1 - 0.3 * a, t, 0.08);
    });
  }

  // ---- one-shots ---------------------------------------------------------------
  sfx(name, opts = {}) {
    if (!this.ctx) return;
    const def = SFX[name];
    if (!def) { this._err(new Error('unknown sfx: ' + name)); return; }
    this._safe(() => {
      const o = opts || {};
      const volume = o.volume == null ? 1 : +o.volume || 0;
      const pitch = o.pitch == null ? 1 : clamp(+o.pitch || 1, 0.1, 4);
      const pos = this._validPos(o.pos);
      if (volume <= 0) return;
      const now = this.ctx.currentTime;
      if (def.minGap) {
        if (now - (this._last[name] ?? -1) < def.minGap) return;
        this._last[name] = now;
      }
      const v = this._newVoice(name, def.prio ?? 2);
      if (!v) return;
      v.out.gain.value = (def.gain ?? 1) * volume;
      const C = this.cat?.[SFX_CAT[name]];
      const bus = !pos && def.ui ? this.ui : C ? C.out : this.world;
      this._route(v, { pos, bus, rev: C ? C.rev : this.reverbIn, reverb: def.ui && !pos ? 0 : (def.reverb ?? 0.08), ref: def.ref ?? 3 });
      const p = pitch * vary(def.vary ?? 0.05);
      def.fn(v, now + 0.005, p);
      v.finish();
    });
  }

  gunshot(kind, opts = {}) {
    if (!this.ctx) return;
    this._safe(() => {
      const o = opts || {};
      const G = { ...(GUNS[kind] || GUNS.rifle) };
      const sup = !!o.suppressed;
      if (sup) { G.crack *= 0.08; G.blastGain *= 0.28; G.rumble *= 0.15; G.tail *= 0.3; G.bodyGain *= 0.5; G.drive *= 0.5; }
      const volume = (o.volume == null ? 1 : +o.volume || 0) * (sup ? 0.75 : 1);
      if (volume <= 0) return;
      const pos = this._validPos(o.pos);
      const own = !pos;
      const v = this._newVoice('gun', own ? 6 : 4);
      if (!v) return;
      const now = this.ctx.currentTime;
      const d = own ? 0 : this._dist(pos);
      const delay = own ? 0 : Math.min(d / SPEED_OF_SOUND, MAX_PROP_DELAY);
      const far = clamp((d - 25) / 175, 0, 1); // 0 near … 1 at ≥200 m
      v.out.gain.value = G.gain * volume;
      const r = this._route(v, {
        pos, bus: this.cat.gun.out, rev: this.cat.gun.rev, reverb: (own ? 0.16 : 0.22) * G.tail, ref: 12, lpBase: 20000, lpScale: 9, minLP: 160,
      });
      const t = now + 0.003 + delay;
      const pv = vary(0.035);

      // core (distorted) layers: transient + body + blast
      const pre = v.gain(1);
      const sh = v.shaper(G.drive);
      v.chain(pre, sh, v.out);
      const crackW = G.crack * (own ? 1 : 1 - far * 0.85);
      // 1. sharp transient
      v.nb(t, { type: 'highpass', f: G.crackF * pv, q: 0.7, a: 0.0004, d: G.crackDur, g: crackW, dest: pre });
      v.tone(t, { type: 'square', f: G.crackF * 0.45 * pv, f2: G.crackF * 0.2, a: 0.0003, d: 0.006, g: crackW * 0.35, dest: pre });
      // 2. body thump with pitch drop
      const bodyDur = G.bodyDur * (1 + far * 0.8);
      v.tone(t, { f: G.body[0] * pv, f2: G.body[1] * pv, sweep: bodyDur * 0.7, a: 0.0015, d: bodyDur, g: G.bodyGain, dest: pre });
      v.tone(t, { type: 'triangle', f: G.body[0] * 1.9 * pv, f2: G.body[1] * 1.5 * pv, sweep: bodyDur * 0.5, a: 0.001, d: bodyDur * 0.5, g: G.bodyGain * 0.35, dest: pre });
      // 3. filtered noise blast
      const blastDur = G.blastDur * (1 + far * 1.2);
      v.nb(t, { type: 'lowpass', f: G.blastLP[0], f2: G.blastLP[1], sweep: blastDur, q: 0.9, a: 0.0008, d: blastDur, g: G.blastGain, dest: pre });
      v.nb(t, { f: G.popF * pv, q: 1.2, a: 0.0005, d: blastDur * 0.4, g: G.blastGain * 0.6, dest: pre });

      // suppressed: short gassy 'thwip' instead of the blast
      if (sup) {
        v.nb(t, { f: 1700 * pv, f2: 600, sweep: 0.05, q: 1.1, a: 0.001, d: 0.06, g: 0.55, dest: v.out });
        v.nb(t, { type: 'highpass', f: 4200, a: 0.0005, d: 0.02, g: 0.18, dest: v.out });
      }
      // 4. low rumble / outdoor roll-off (clean)
      const rumDur = G.tail * (own ? 1 : 1 + far * 1.5);
      v.nb(t + 0.005, { type: 'lowpass', f: 420, f2: 90, sweep: rumDur, q: 0.6, a: 0.015, d: rumDur, g: G.rumble * (1 + far * 2), dest: v.out });

      // 5. mechanical action (own gun or very close)
      if (G.mech > 0 && (own || d < 12)) {
        const mw = G.mech * (own ? 1 : 0.4 * (1 - d / 12));
        const tm = t + G.mechDelay;
        v.click(tm, G.mechF * pv, 0.28 * mw, 0.014);
        v.click(tm + G.mechGap, G.mechF * 1.25 * pv, 0.18 * mw, 0.01);
        v.tone(tm, { f: G.mechF * 1.71, a: 0.001, d: 0.05, g: 0.03 * mw });
      }
      // brass hitting the ground
      if (own && G.brass && Math.random() < 0.8) {
        const tb = t + rand(0.35, 0.6);
        for (let k = 0; k < 2; k++) v.tone(tb + k * rand(0.04, 0.09), { f: rand(4800, 6500), a: 0.0005, d: 0.06, g: 0.02 / (k + 1) });
      }

      // 6. supersonic crack (arrives before the muzzle report at distance)
      if (G.supersonic && !own && d > 20) {
        const tc = now + 0.003 + Math.min(d / 900, MAX_PROP_DELAY * 0.45);
        const cw = 0.6 * (1 - far * 0.5);
        v.nb(tc, { type: 'highpass', f: 2500, q: 0.7, a: 0.0003, d: 0.012, g: cw, dest: v.out });
        v.tone(tc, { type: 'square', f: 1400, f2: 700, a: 0.0003, d: 0.008, g: cw * 0.3, dest: v.out });
      }

      // 7. echoes
      if (own) {
        const s = v.gain(0.55 * G.tail);
        v.out.connect(s); s.connect(this.cat.gun.slap);
      } else {
        const n = d > 150 ? 4 : 3;
        const eg = Math.pow(r.att, 0.6) / Math.max(r.att, 1e-4); // echoes fall off slower than direct sound
        for (let i = 0; i < n; i++) {
          const dt = (0.1 + i * 0.17 + rand(0, 0.08)) * (1 + far * 2.2);
          const dl = v.delay(dt);
          const lp = v.filter('lowpass', (2400 / (1 + i)) * (1 - far * 0.6), 0.5);
          const g = v.gain((0.4 / (1 + i * 0.7)) * eg * r.att);
          const sp = v.stereo(rand(-0.8, 0.8));
          v.chain(r.lp, dl, lp, g, sp, this.cat.gun.out);
          v.extend(t + dt + rumDur * 0.6);
        }
      }
      v.finish(0.4);
    });
  }

  // ---- ambience ------------------------------------------------------------------
  setAmbience(name) {
    this._ambWanted = name === 'raid' || name === 'hideout' ? name : null;
    if (!this.ctx) return;
    this._safe(() => this._applyAmbience());
  }

  _applyAmbience() {
    const name = this._ambWanted;
    if (name === this._ambName) return;
    if (this._amb) { this._amb.stop(3); this._amb = null; }
    this._ambName = name;
    if (name === 'raid') this._amb = this._mkRaidAmb();
    else if (name === 'hideout') this._amb = this._mkHideoutAmb();
  }

  _caw(v, t, p) {
    const dur = rand(0.22, 0.34);
    const o = v.osc('sawtooth', 500 * p, t, t + dur);
    o.frequency.setValueAtTime(470 * p, t);
    o.frequency.linearRampToValueAtTime(620 * p, t + 0.04);
    o.frequency.exponentialRampToValueAtTime(420 * p, t + dur);
    const am = v.gain(0.55);
    const rough = v.osc('square', rand(40, 55), t, t + dur);
    const rg = v.gain(0.45);
    rough.connect(rg); rg.connect(am.gain);
    const sh = v.shaper(3);
    const eg = v.gain(0);
    eg.gain.setValueAtTime(0, t);
    eg.gain.linearRampToValueAtTime(1, t + 0.02);
    eg.gain.setValueAtTime(1, t + dur * 0.6);
    eg.gain.linearRampToValueAtTime(0, t + dur);
    const f1 = v.filter('bandpass', 1200 * p, 4), f2 = v.filter('bandpass', 2400 * p, 5);
    const fg = v.gain(1.8);
    v.chain(o, am, sh, f1, fg); sh.connect(f2); f2.connect(fg);
    v.chain(fg, eg, v.out);
    v.nb(t, { f: 2000 * p, q: 1, a: 0.01, d: dur, g: 0.05 });
  }

  _mkRaidAmb() {
    const c = this.ctx;
    const L = new Layer(this, this.ambBus, 3);
    // wind: two decorrelated stereo chains, slow gust LFOs
    const windBus = L.gainNode(1);
    windBus.connect(L.gain);
    [[-0.6, 0], [0.6, 1]].forEach(([pan, ph]) => {
      const n = L.noise(ph ? 0.83 : 1);
      const bp = L.filter('bandpass', 450, 0.55);
      const g = L.gainNode(0.11);
      const sp = L.stereo(pan);
      n.connect(bp); bp.connect(g); g.connect(sp); sp.connect(windBus);
      L.lfo(0.05 + ph * 0.013, 0.055, g.gain);
      L.lfo(0.13 + ph * 0.04, 0.03, g.gain);
      L.lfo(0.037 + ph * 0.011, 220, bp.frequency);
    });
    // whistle through gaps
    const nw = L.noise(1.17), bw = L.filter('bandpass', 1500, 6), gw = L.gainNode(0.014);
    nw.connect(bw); bw.connect(gw); gw.connect(windBus);
    L.lfo(0.08, 0.012, gw.gain);
    L.lfo(0.031, 400, bw.frequency);
    // low rumble
    const nr = L.noise(0.4), lr = L.filter('lowpass', 140, 0.7), gr = L.gainNode(0.12);
    nr.connect(lr); lr.connect(gr); gr.connect(L.gain);
    // gust swells
    L.every(6, 16, () => windBus.gain.setTargetAtTime(rand(0.6, 1.7), c.currentTime, rand(1, 3)), 4);

    // crows / birds
    L.every(7, 22, () => {
      const v = L.voice({ pos: this._around(50, 140, rand(8, 20)), reverb: 0.3, ref: 15, gain: 0.8 });
      let t = c.currentTime + 0.05;
      const p = rand(0.85, 1.15);
      for (let k = randi(1, 3); k > 0; k--) { this._caw(v, t, p * vary(0.03)); t += rand(0.35, 0.55); }
      v.finish();
    }, rand(3, 10));

    // metal creaks from structures
    L.every(10, 28, () => {
      const v = L.voice({ pos: this._around(15, 60, rand(2, 12)), reverb: 0.35, ref: 8, gain: 0.6 });
      const t = c.currentTime + 0.05, dur = rand(0.8, 2.2);
      creak(v, t, rand(0.6, 1.1), dur, true, 1.4);
      if (Math.random() < 0.35) { v.click(t + dur, 1200, 0.12, 0.015); v.ring(t + dur, rand(150, 300), [1, 2.76, 5.4], 0.08, 0.9); }
      v.finish();
    });

    // distant gunfire bursts
    L.every(25, 70, () => {
      const burst = (kind, pos) => {
        let n, gmin, gmax;
        if (kind === 'smg') { n = randi(3, 9); gmin = 0.07; gmax = 0.09; }
        else if (kind === 'rifle') { n = randi(2, 7); [gmin, gmax] = Math.random() < 0.5 ? [0.09, 0.11] : [0.25, 0.6]; }
        else if (kind === 'shotgun') { n = randi(1, 3); gmin = 0.7; gmax = 1.2; }
        else if (kind === 'lmg') { n = randi(6, 16); gmin = 0.08; gmax = 0.09; }
        else if (kind === 'sniper') { n = 1; gmin = 1; gmax = 1; }
        else { n = randi(1, 4); gmin = 0.35; gmax = 1.0; }
        let tt = 0;
        for (let k = 0; k < n; k++) { L.after(tt, () => this.gunshot(kind, { pos, volume: 0.9 })); tt += rand(gmin, gmax); }
      };
      const kinds = ['rifle', 'rifle', 'smg', 'pistol', 'dmr', 'shotgun', 'battle', 'lmg', 'sniper'];
      const pos = this._around(180, 650, rand(0, 15));
      burst(pick(kinds), pos);
      if (Math.random() < 0.4) {
        const p2 = { x: pos.x + rand(-40, 40), y: pos.y, z: pos.z + rand(-40, 40) };
        L.after(rand(0.8, 3), () => burst(pick(kinds), p2));
      }
    });
    return L;
  }

  _mkHideoutAmb() {
    const c = this.ctx;
    const L = new Layer(this, this.ambBus, 3);
    // room tone
    const n1 = L.noise(0.5), f1 = L.filter('lowpass', 220, 0.7), g1 = L.gainNode(0.07);
    n1.connect(f1); f1.connect(g1); g1.connect(L.gain);
    const n2 = L.noise(1), f2 = L.filter('bandpass', 900, 0.4), g2 = L.gainNode(0.005);
    n2.connect(f2); f2.connect(g2); g2.connect(L.gain);
    // generator hum 50/100/150 Hz + buzz + engine chug
    const hum = L.gainNode(1), hp = L.stereo(0.35);
    hum.connect(hp); hp.connect(L.gain);
    for (const [type, f, g] of [['sine', 50, 0.045], ['sine', 100, 0.03], ['sine', 150, 0.008]]) {
      const o = L.osc(type, f), og = L.gainNode(g);
      o.connect(og); og.connect(hum);
      L.lfo(0.2 + Math.random() * 0.1, 0.12 * (f / 50), o.frequency);
    }
    const saw = L.osc('sawtooth', 50), sl = L.filter('lowpass', 320, 3), sg = L.gainNode(0.012);
    saw.connect(sl); sl.connect(sg); sg.connect(hum);
    L.lfo(0.6, 0.15, hum.gain);
    const nc = L.noise(0.7), bc = L.filter('bandpass', 160, 2), chug = L.gainNode(0.025);
    nc.connect(bc); bc.connect(chug); chug.connect(hum);
    L.lfo(12.5, 0.022, chug.gain);
    // radio static
    const ns = L.noise(1.3), bs = L.filter('bandpass', 2300, 1), hs = L.filter('highpass', 800, 0.7), gs = L.gainNode(0.004), ps = L.stereo(-0.5);
    ns.connect(bs); bs.connect(hs); hs.connect(gs); gs.connect(ps); ps.connect(L.gain);
    L.interval(110, () => {
      const target = Math.random() < 0.06 ? rand(0.012, 0.025) : rand(0.002, 0.007);
      gs.gain.setTargetAtTime(target, c.currentTime, 0.02);
    });
    // pipe clanks
    L.every(12, 35, () => {
      const v = L.voice({ pos: this._around(4, 14, rand(1, 3)), reverb: 0.4, ref: 4, gain: 0.7 });
      const t = c.currentTime + 0.05, f0 = rand(180, 380);
      v.click(t, 1500, 0.2, 0.01);
      v.ring(t, f0, [1, 2.76, 5.4, 8.93], 0.12, 1.1);
      if (Math.random() < 0.5) { v.click(t + 0.2, 1300, 0.12, 0.01); v.ring(t + 0.2, f0 * 1.05, [1, 2.76, 5.4], 0.06, 0.8); }
      v.finish();
    });
    // occasional radio squelch
    L.every(20, 50, () => {
      const v = L.voice({ reverb: 0.05, gain: 0.8 });
      const t = c.currentTime + 0.05;
      v.nb(t, { f: 1800, q: 1, a: 0.005, hold: 0.25, d: 0.05, g: 0.02 });
      v.tone(t + 0.32, { f: 1050, a: 0.002, hold: 0.08, d: 0.02, g: 0.008 });
      v.finish();
    });
    return L;
  }

  // ---- music ---------------------------------------------------------------------
  setMusic(level) {
    const l = Math.round(+level);
    this._musicLevel = l >= 0 && l <= 3 ? l : -1;
    if (!this.ctx) return;
    this._safe(() => this._applyMusic(true));
  }

  _applyMusic(allowSting) {
    const Lv = this._musicLevel;
    const want = { hideout: Lv === 0, drone: Lv === 1 || Lv === 2, perc: Lv === 2 };
    const fades = { hideout: [3, 3], drone: [4, 3], perc: [1.5, 2.5] };
    for (const k of Object.keys(want)) {
      if (want[k] && !this._layers[k]) {
        const L = new Layer(this, this.musicBus, fades[k][0]);
        if (k === 'hideout') this._mkHideoutMusic(L);
        else if (k === 'drone') this._mkDrone(L);
        else this._mkPerc(L);
        this._layers[k] = L;
      } else if (!want[k] && this._layers[k]) {
        this._layers[k].stop(Lv === 3 ? 1.5 : fades[k][1]);
        delete this._layers[k];
      }
    }
    if (Lv === 3 && this._musicApplied !== 3 && allowSting) this._sting();
    this._musicApplied = Lv;
  }

  _mkHideoutMusic(L) {
    const c = this.ctx;
    const prog = [[38, 50, 53, 57], [34, 46, 53, 58], [31, 43, 50, 58], [33, 45, 52, 57]]; // Dm  Bb  Gm  A(m)
    const scale = [62, 65, 67, 69, 72, 74, 77];
    let i = 0;
    const chord = () => {
      const notes = prog[i++ % prog.length];
      const t = c.currentTime + 0.05, dur = 11;
      const v = L.voice({ reverb: 0.35 });
      const lp = v.filter('lowpass', 400, 0.7);
      lp.frequency.setValueAtTime(350, t);
      lp.frequency.linearRampToValueAtTime(900, t + 4);
      lp.frequency.linearRampToValueAtTime(400, t + dur);
      lp.connect(v.out);
      notes.forEach((m, k) => {
        const g = k === 0 ? 0.045 : 0.026;
        for (const det of [-7, 6]) {
          const o = v.osc('sawtooth', mtof(m), t, t + dur);
          o.detune.value = det + rand(-2, 2);
          const eg = v.gain(0);
          eg.gain.setValueAtTime(0, t);
          eg.gain.linearRampToValueAtTime(g, t + 3.5);
          eg.gain.setValueAtTime(g, t + dur - 4);
          eg.gain.linearRampToValueAtTime(0, t + dur);
          o.connect(eg); eg.connect(lp);
        }
      });
      v.tone(t, { f: mtof(notes[0] - 12), a: 3, hold: 4, d: 3.5, g: 0.05 }); // sub
      v.finish();
    };
    chord();
    L.every(8, 8, chord);
    L.every(1.4, 3.8, () => {
      if (Math.random() < 0.35) return;
      const m = pick(scale), t = c.currentTime + 0.02;
      const v = L.voice({ reverb: 0.5 });
      const lp = v.filter('lowpass', 2500, 0.7); lp.connect(v.out);
      v.tone(t, { type: 'triangle', f: mtof(m), a: 0.004, d: 2.2, g: 0.045, dest: lp });
      v.tone(t, { f: mtof(m + 12), a: 0.003, d: 0.8, g: 0.012, dest: lp });
      if (Math.random() < 0.4) v.tone(t + 0.42, { type: 'triangle', f: mtof(m), a: 0.004, d: 1.5, g: 0.015, dest: lp });
      v.finish();
    }, 2);
  }

  _mkDrone(L) {
    const c = this.ctx;
    const lp = L.filter('lowpass', 180, 1);
    const dg = L.gainNode(0.8);
    lp.connect(dg); dg.connect(L.gain);
    for (const [type, f, g] of [['sine', 36.71, 0.09], ['sine', 36.71 * 1.004, 0.06], ['triangle', 55, 0.035], ['sawtooth', 73.42, 0.018]]) {
      const o = L.osc(type, f), og = L.gainNode(g);
      o.connect(og); og.connect(lp);
    }
    L.lfo(0.07, 0.25, dg.gain);
    L.lfo(0.03, 60, lp.frequency);
    const n = L.noise(0.3), bp = L.filter('bandpass', 90, 1.5), ng = L.gainNode(0.04);
    n.connect(bp); bp.connect(ng); ng.connect(L.gain);
    // slow, irregular low pulses
    L.every(3.0, 3.4, () => {
      if (Math.random() < 0.2) return;
      const v = L.voice({ reverb: 0.2 });
      const t = c.currentTime + 0.05;
      v.tone(t, { f: 65, f2: 48, a: 0.02, d: 0.9, g: 0.09 });
      v.nb(t, { type: 'lowpass', f: 180, a: 0.01, d: 0.3, g: 0.03 });
      v.finish();
    }, 1.5);
    // rare dissonant shimmer
    L.every(18, 35, () => {
      const v = L.voice({ reverb: 0.6 });
      const t = c.currentTime + 0.05;
      v.tone(t, { f: 1174.66, a: 3, hold: 1, d: 3, g: 0.006 });
      v.tone(t + 0.5, { f: 1244.51, a: 3, hold: 0.5, d: 3, g: 0.005 });
      v.finish();
    });
  }

  _mkPerc(L) {
    const c = this.ctx;
    const step = 60 / 98 / 4;
    const K = [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0];
    const T = [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1];
    const H = [2, 0, 1, 1, 2, 0, 1, 0, 2, 0, 1, 1, 2, 0, 1, 1];
    const BASS = [38, 38, 38, 41, 38, 38, 36, 38];
    let next = c.currentTime + 0.1, n = 0;
    const hit = (s, bar, t) => {
      const fill = bar % 4 === 3 && s >= 12;
      const v = L.voice({ reverb: 0.12 });
      if (K[s]) { v.tone(t, { f: 80, f2: 42, a: 0.002, d: 0.35, g: 0.22 }); v.nb(t, { type: 'lowpass', f: 300, a: 0.001, d: 0.05, g: 0.08 }); }
      if (T[s] || fill) { const f = fill ? 150 - (s - 12) * 12 : 130; v.tone(t, { f, f2: f * 0.65, a: 0.002, d: 0.3, g: 0.1 }); }
      if (H[s]) v.nb(t, { type: 'highpass', f: 7000, a: 0.001, d: 0.025, g: H[s] === 2 ? 0.04 : 0.022 });
      if (s % 2 === 0 && bar % 4 !== 3) {
        const lp = v.filter('lowpass', 220, 2); lp.connect(v.out);
        v.tone(t, { type: 'sawtooth', f: mtof(BASS[s / 2]), a: 0.004, d: 0.18, g: 0.05, dest: lp });
      }
      if (s === 8 && bar % 2 === 1) {
        const s2 = v.gain(0.6); s2.connect(this.musicRev);
        v.ring(t, rand(300, 420), [1, 2.76, 5.4], 0.015, 0.8, s2);
        v.ring(t, rand(300, 420), [1, 2.76, 5.4], 0.015, 0.8);
      }
      v.finish();
    };
    L.interval(50, () => {
      const now = c.currentTime;
      if (next < now - 0.2) next = now + 0.05;
      while (next < now + 0.2) { hit(n % 16, Math.floor(n / 16), next); next += step; n++; }
    });
  }

  _sting() {
    const c = this.ctx;
    const v = new Voice(this, 9, 'sting', true);
    v.out.connect(this.musicBus);
    const s = v.gain(0.5); v.out.connect(s); s.connect(this.musicRev);
    const t = c.currentTime + 0.05;
    const lp = v.filter('lowpass', 500, 0.8);
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.exponentialRampToValueAtTime(3000, t + 1.2);
    lp.frequency.exponentialRampToValueAtTime(800, t + 4.5);
    lp.connect(v.out);
    for (const m of [50, 57, 62, 66, 76]) {
      for (const det of [-8, 7]) v.tone(t, { type: 'sawtooth', f: mtof(m), detune: det, a: 0.9, hold: 1.2, d: 2.6, g: 0.035, dest: lp });
    }
    v.tone(t, { f: 70, f2: 36, a: 0.01, d: 1.2, g: 0.35 });
    v.tone(t + 0.9, { f: mtof(86), a: 0.003, d: 2.2, g: 0.04 });
    v.tone(t + 0.9, { f: mtof(86) * 2.76, a: 0.002, d: 0.8, g: 0.012 });
    v.finish();
  }

  // ---- heartbeat -------------------------------------------------------------------
  setHeartbeat(intensity) {
    this._hb = clamp(+intensity || 0, 0, 1);
    if (!this.ctx) return;
    this._safe(() => this._applyHeartbeat());
  }

  _applyHeartbeat() {
    if (this._hb > 0 && !this._hbTimer) {
      this._hbNext = this.ctx.currentTime + 0.05;
      this._hbTimer = setInterval(() => this._safe(() => this._hbTick()), 50);
    } else if (this._hb <= 0 && this._hbTimer) {
      clearInterval(this._hbTimer);
      this._hbTimer = 0;
    }
  }

  _hbTick() {
    if (!this.ctx || this._hb <= 0) return;
    const now = this.ctx.currentTime;
    if (this._hbNext < now - 0.1) this._hbNext = now + 0.02;
    if (this._hbNext > now + 0.15) return;
    const i = this._hb, t = Math.max(this._hbNext, now + 0.005);
    const period = 1.1 - 0.55 * i;
    const v = new Voice(this, 9, 'heartbeat', true);
    v.out.gain.value = 0.25 + 0.75 * i;
    v.out.connect(this.direct);
    v.tone(t, { f: 58, f2: 38, a: 0.008, d: 0.16, g: 0.7 });
    v.nb(t, { type: 'lowpass', f: 160, a: 0.005, d: 0.08, g: 0.25 });
    const t2 = t + 0.24 - 0.06 * i;
    v.tone(t2, { f: 50, f2: 34, a: 0.01, d: 0.2, g: 0.5 });
    v.nb(t2, { type: 'lowpass', f: 140, a: 0.006, d: 0.09, g: 0.18 });
    v.finish();
    this._hbNext = t + period;
  }
}

export default AudioEngine;

/** Register an extra synthesized SFX from a feature module (e.g. src/airdrop.js). Existing names are kept. */
export function registerSfx(name, def) { if (!SFX[name]) SFX[name] = def; }
