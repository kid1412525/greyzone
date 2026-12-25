// ============================================================
// GREYZONE — people: force running through a body. Every part answers through a damped spring of its own, later parts later:
//   a shot        weapon -> shoulder -> chest -> head
//   being hit     the part that was hit -> trunk -> head, weapon, hips, knees
// kick(channel, a, delay): the part moves by a (metres / radians) at the peak and comes back; blows on top of each other add up.
// ============================================================
const E = Math.E;
/** channel: [stiffness (rad/s; the peak comes after 1 / stiffness seconds, rest after about 4.5 times that), damping, most it can give] */
const CH = {
  px: [14, 1, 0.12], py: [10, 1, 0.20], pz: [14, 1, 0.12], pr: [10, 1, 0.22],                         // pelvis: left, up, forward, roll
  cy: [16, 0.85, 0.50], cp: [19, 0.85, 0.42], cr: [16, 0.85, 0.40], curl: [9.5, 1, 0.62],            // chest: yaw, pitch (push), roll · folding forward
  hy: [15, 0.75, 0.6], hp: [18, 0.7, 0.6], hr: [15, 0.75, 0.5], nod: [9, 1, 0.55],                      // head: whip · hanging forward
  rs: [20, 0.75, 0.090], ls: [14, 0.9, 0.09],                                                           // right, left shoulder pushed back
  gu: [22, 0.85, 0.24], gy: [18, 0.8, 0.20], gz: [24, 0.9, 0.065],                                     // weapon: muzzle up, sideways, back (a shot)
  drop: [13, 1, 0.80], swing: [12, 1, 0.5], sink: [10, 1, 0.16],                                    // weapon: muzzle falls, swings sideways, comes down (a hit)
  lh: [6.5, 1, 1.15],                                                                                // left hand off the weapon
};
const NAMES = Object.keys(CH);
/** Exact movement of every spring over one frame: the same at 30 and at 144 pictures a second. */
let last = 0, coef = null; const steps = (dt) => { if (dt === last) return coef; last = dt; return (coef = NAMES.map((n) => { const [w, z0] = CH[n], z = Math.min(0.999, z0), d = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(d * dt), s = Math.sin(d * dt); return [e * (c + z * w / d * s), e * s / d, -e * w * w / d * s, e * (c - z * w / d * s)]; })); };
/** How long the way back takes, as a power of the pace: hips first, then chest, weapon, head. */
const LATE = NAMES.map((n) => (n[0] === 'p' ? 0.75 : /^(gu|gy|gz|drop|swing|sink|lh|rs|ls)$/.test(n) ? 1.12 : n[0] === 'h' || n === 'nod' ? 1.3 : 1));
const one = (n, dt) => { const [w, z0] = CH[n], z = Math.min(0.999, z0), d = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(d * dt), s = Math.sin(d * dt); return [e * (c + z * w / d * s), e * s / d, -e * w * w / d * s, e * (c - z * w / d * s)]; };
export class React {
  constructor() { this.v = {}; for (const n of NAMES) { this[n] = 0; this.v[n] = 0; } this.wait = []; this.busy = 0; this.pace = 1; this.slow = 1; this.hold = 0; }
  /** The blow comes at full speed, the way back at `slow` times that: a stopped bullet is shaken off, a shattered leg is not. */
  linger(slow, hold) { this.slow = this.busy > 0 && this.hold > 0 ? Math.min(this.slow, slow) : slow; this.hold = hold; this.pace = 1; }
  kick(ch, a, delay = 0) { if (delay > 0) this.wait.push([delay, ch, a]); else this.v[ch] += a * CH[ch][0] * E; this.busy = 1.2; }
  step(dt) {
    if (this.busy <= 0) return; if (this.hold > 0) this.hold -= dt; else this.pace += (this.slow - this.pace) * (1 - Math.exp(-14 * dt)); this.busy -= dt * this.pace; for (let i = this.wait.length - 1; i >= 0; i--) { const w = this.wait[i]; if ((w[0] -= dt) <= 0) { this.v[w[1]] += w[2] * CH[w[1]][0] * E; this.wait[i] = this.wait[this.wait.length - 1]; this.wait.pop(); } }
    const S = this.pace < 0.985, K = S ? null : steps(dt); for (let i = 0; i < NAMES.length; i++) { const n = NAMES[i]; let x = this[n], v = this.v[n]; if (!x && !v) continue; const q = S ? one(n, dt * this.pace ** LATE[i]) : K[i], y = q[0] * x + q[1] * v; v = q[2] * x + q[3] * v; x = y; const max = CH[n][2]; if (Math.abs(x) > max) { x = Math.sign(x) * max; if (v * x > 0) v = 0; } this[n] = x; this.v[n] = v; }
    if (this.busy <= 0) { if (this.wait.length || NAMES.some((n) => Math.abs(this[n]) > 1e-3 || Math.abs(this.v[n]) > 0.02)) this.busy = 0.4; else { for (const n of NAMES) this[n] = this.v[n] = 0; this.pace = this.slow = 1; } }
  }
  /** One shot: k = how hard the weapon kicks (1 = assault rifle), long = with a stock. Never twice the same. */
  shot(k, long = true) {
    const r = (a) => a * (0.75 + Math.random() * 0.5), s = Math.random() < 0.65 ? -1 : 1;
    this.linger(k > 1.5 ? 0.60 : Math.max(0.9, this.slow), k > 1.5 ? 0.07 : 0.05);
    if (long) { this.kick('gz', r(0.018) * Math.min(2.8, k)); this.kick('gu', r(0.032) * k); this.kick('gy', s * r(0.012) * k); this.kick('rs', r(0.021) * Math.min(1.7, k), 0.006); this.kick('cp', -r(0.040) * k, 0.016); this.kick('cy', -r(0.036) * k, 0.012); this.kick('hp', -r(0.042) * k, 0.036); this.kick('pz', -r(0.009) * k, 0.04); if (k > 1.5) { const q = k - 1; this.kick('py', -r(0.014) * k, 0.07); this.kick('cr', s * 0.02 * k, 0.05); this.kick('rs', r(0.010) * q, 0.015); this.kick('cy', -r(0.030) * q, 0.03); this.kick('cp', -r(0.050) * q, 0.04); this.kick('gu', r(0.040) * q, 0.02); this.kick('gz', r(0.012) * q, 0.01); this.kick('hp', -r(0.045) * q, 0.06); this.kick('pz', -r(0.016) * q, 0.08); this.kick('nod', r(0.036) * q, 0.22); } }
    else { this.kick('gz', r(0.020) * k); this.kick('gu', r(0.125) * k); this.kick('gy', s * r(0.030) * k); this.kick('rs', r(0.012) * k, 0.02); this.kick('ls', r(0.012) * k, 0.02); this.kick('cp', -r(0.036) * k, 0.025); this.kick('hp', -r(0.030) * k, 0.045); }
  }
  /**
   * Hit by something that travels along (x, z) (unit, model space: +x left, +z forward). part: hit part · k: strength (1 = rifle) · side: metres to the left of the middle · blocked: stopped by the armour.
   * Returns how far the body has to catch itself with a step (metres, 0 = stays where it is).
   */
  hit(part, x, z, k = 1, side = 0, blocked = false) {
    const r = (a, q = 0.3) => a * (1 - q + Math.random() * q * 2), R = Math.random, off = Math.abs(side) < 0.02 ? (R() < 0.5 ? 0.5 : -0.5) : Math.sign(side) * clamp(0.42 + Math.abs(side) / 0.20, 0, 1), tw = -off * z + x * 0.25, s = (n, a, d) => this.kick(n, r(a) * k, d);
    { const f = 1 / Math.sqrt(clamp(k, 0.8, 1.4)); if (blocked) this.linger(1.1, 0.05); else this.linger(r({ head: 0.44, stomach: 0.52, armL: 0.50, armR: 0.50, legL: 0.44, legR: 0.44 }[part] || 0.58, 0.15) * f, 0.11); }
    if (blocked) { k = Math.min(1.3, k); s('px', x * 0.070); s('pz', z * 0.070); s('cp', z * 0.24); s('cr', -x * 0.22); s('cy', tw * 0.32); s('hp', -z * 0.24, 0.025); s('hr', x * 0.18, 0.025); s('drop', 0.20, 0.03); s('sink', 0.022, 0.03); s('curl', 0.10, 0.06); s('py', -0.025, 0.05); return part === 'head' ? 0.10 : 0; }
    switch (part) {
      case 'head': s('hp', z * 0.50); s('hr', -x * 0.48); s('hy', (R() - 0.5) * 0.5); s('cp', z * 0.10, 0.045); s('cr', -x * 0.12, 0.045); s('px', x * 0.03, 0.06); s('pz', z * 0.04, 0.06); s('py', -0.05, 0.08); s('curl', 0.12, 0.09); s('nod', 0.20, 0.13); s('drop', 0.42, 0.05); s('sink', 0.05, 0.05); return R() < 0.65 * k ? 0.24 : 0;
      case 'stomach': s('pz', z * 0.06); s('px', x * 0.05); s('py', -0.075, 0.04); s('curl', z > 0.4 ? 0.20 : 0.46, 0.015); s('cy', tw * 0.12, 0.02); s('cr', -x * 0.12, 0.02); s('nod', 0.18, 0.06); s('drop', 0.42, 0.03); s('sink', 0.055, 0.03); s('swing', tw * 0.16, 0.03); return R() < 0.45 * k ? 0.22 : 0;
      case 'armL': s('ls', 0.085); s('cy', (z < 0.3 ? 0.38 : -0.18) + x * 0.1); s('cr', 0.11); s('cp', z * 0.05); s('hy', 0.16, 0.05); s('nod', 0.12, 0.06); s('lh', 1.15); s('drop', 0.62, 0.045); s('swing', -0.24, 0.045); s('sink', 0.03, 0.05); s('py', -0.03, 0.06); return 0;
      case 'armR': s('rs', 0.05); s('cy', (z < 0.3 ? -0.38 : 0.18) + x * 0.1); s('cr', -0.11); s('cp', z * 0.05); s('hy', -0.14, 0.05); s('nod', 0.14, 0.06); s('gz', 0.045); s('drop', 0.66, 0.01); s('swing', -0.30, 0.02); s('sink', 0.075, 0.03); s('py', -0.03, 0.06); return 0;
      case 'legL': case 'legR': { const l = part === 'legL' ? 1 : -1; s('py', -0.155); s('pr', l * -0.16); s('px', l * -0.055 + x * 0.03); s('pz', z * 0.03); s('curl', 0.22, 0.04); s('cr', l * 0.12, 0.05); s('nod', 0.16, 0.08); s('drop', 0.34, 0.05); s('sink', 0.04, 0.05); s('swing', (R() - 0.5) * 0.3, 0.05); return R() < 0.7 * k ? 0.20 : 0; }
      default: s('cp', z * 0.26); s('cy', tw * 0.44); s('cr', -x * 0.28); s('px', x * 0.06, 0.01); s('pz', z * 0.06, 0.01); s('py', -0.05, 0.06); s('curl', z > 0.4 ? 0.10 : 0.24, 0.05); s('hp', z * 0.16, 0.03); s('hr', -x * 0.14, 0.03); s('hy', tw * 0.16, 0.04); s('nod', 0.18, 0.10); s('drop', 0.36, 0.035); s('swing', tw * 0.20, 0.035); s('sink', 0.045, 0.04); return R() < 0.45 * k ? 0.24 : 0;
    }
  }
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
