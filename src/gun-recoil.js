// ============================================================
// GREYZONE — what a shot does to the picture: the gun jumps back and up in the hands and swings home, the view nods.
// Only the picture. Where the next bullet goes is player.js (pitch / yaw / spread) and nothing here changes it.
//   back   how far the gun comes back (m) · rise  how far the muzzle climbs (rad) about `pivot` (y, z behind the grip: the
//   shoulder for long guns, the wrist for handguns) · roll, yaw  to a random side · view  nod of the picture (rad)
//   hz, z  the swing back: a loose spring, it overshoots once and is still after 0.15-0.3 s · ref  the recoil value these are for
// ============================================================
import { clamp } from './utils.js';

const TAU = Math.PI * 2, SHOULDER = [0.01, 0.26], WRIST = [-0.045, 0.085];
export const RECOIL = {
  pistol: { back: 0.013, rise: 0.088, roll: 0.030, yaw: 0.014, view: 0.010, hz: 5.6, z: 0.46, pivot: WRIST, ref: 0.92 },
  revolver: { back: 0.015, rise: 0.120, roll: 0.034, yaw: 0.016, view: 0.015, hz: 4.4, z: 0.48, pivot: WRIST, ref: 2.4 },
  smg: { back: 0.015, rise: 0.017, roll: 0.012, yaw: 0.007, view: 0.0035, hz: 7.4, z: 0.48, pivot: SHOULDER, ref: 0.6 },
  pdw: { back: 0.015, rise: 0.016, roll: 0.012, yaw: 0.007, view: 0.0035, hz: 7.8, z: 0.48, pivot: SHOULDER, ref: 0.85 },
  rifle: { back: 0.031, rise: 0.030, roll: 0.018, yaw: 0.010, view: 0.0065, hz: 6.4, z: 0.45, pivot: SHOULDER, ref: 1.15 },
  battle: { back: 0.034, rise: 0.036, roll: 0.022, yaw: 0.012, view: 0.0095, hz: 5.6, z: 0.46, pivot: SHOULDER, ref: 1.95 },
  lmg: { back: 0.025, rise: 0.021, roll: 0.016, yaw: 0.010, view: 0.0060, hz: 6.0, z: 0.46, pivot: SHOULDER, ref: 1.3 },
  dmr: { back: 0.040, rise: 0.045, roll: 0.022, yaw: 0.012, view: 0.0130, hz: 4.6, z: 0.48, pivot: SHOULDER, ref: 2.0 },
  autoshot: { back: 0.044, rise: 0.052, roll: 0.028, yaw: 0.016, view: 0.0170, hz: 4.4, z: 0.50, pivot: SHOULDER, ref: 2.1 },
  shotgun: { back: 0.056, rise: 0.082, roll: 0.034, yaw: 0.018, view: 0.0270, hz: 3.5, z: 0.50, pivot: SHOULDER, ref: 2.4 },
  sniper: { back: 0.062, rise: 0.086, roll: 0.026, yaw: 0.014, view: 0.0320, hz: 3.1, z: 0.52, pivot: SHOULDER, ref: 3.1 },
};
/** Speed that makes a spring of (w, z) peak at 1. */
const push = (w, z) => { const s = Math.sqrt(1 - z * z); return w * Math.exp((z / s) * Math.atan2(s, z)); };

export class Recoil {
  constructor() { this.x = new Float64Array(6); this.v = new Float64Array(6); this.R = RECOIL.rifle; this.side = 1; this.slide = 0; this.slT = 1; this.lag = 0; this.lagY = 0; }
  reset() { this.x.fill(0); this.v.fill(0); this.slide = 0; this.slT = 1; this.lag = this.lagY = 0; }
  /** kind: model kind · recoil: the gun's value · strength: what player.js asks for (attachments, skills, stance already in it) */
  fire(kind, recoil, strength) {
    const R = this.R = RECOIL[kind] || RECOIL.rifle, k = clamp(strength / Math.max(0.05, 0.6 * recoil), 0.45, 1.3) * clamp(Math.sqrt(recoil / R.ref), 0.72, 1.7), w = TAU * R.hz, a = push(w, R.z) * k, b = push(w * 0.8, 0.6) * k, r = () => 0.82 + Math.random() * 0.36, v = this.v;
    if (Math.random() < 0.62) this.side = -this.side;
    v[0] += R.back * a * r(); v[1] += R.rise * a * r(); v[2] += R.roll * a * this.side * (0.35 + Math.random() * 0.75); v[3] += R.yaw * a * (Math.random() * 2 - 1);
    v[4] += R.view * b * r(); v[5] += R.view * 0.45 * b * -this.side * Math.random(); this.slT = 0;
  }
  step(dt) {
    const R = this.R, x = this.x, v = this.v, n = Math.max(1, Math.ceil(dt * 480)), h = dt / n, w = TAU * R.hz;
    for (let i = 0; i < 6; i++) { const W = i < 4 ? w : w * 0.8, c = 2 * (i < 4 ? R.z : 0.6) * W; if (v[i] === 0 && x[i] === 0) continue; for (let s = 0; s < n; s++) { v[i] += (-W * W * x[i] - c * v[i]) * h; x[i] += v[i] * h; } if (Math.abs(x[i]) < 1e-6 && Math.abs(v[i]) < 1e-4) x[i] = v[i] = 0; }
    // the slide: back in 25 ms, forward in 40 (its own spring, not the wrist's)
    this.slT = Math.min(1, this.slT + dt / 0.066); const t = this.slT; this.slide = t < 0.38 ? Math.sin((t / 0.38) * Math.PI / 2) : 1 - ((t - 0.38) / 0.62) ** 1.6;
    // the support hand comes after the gun: the fore-end slides a little in the glove
    const e = 1 - Math.exp(-24 * dt); this.lag += (x[0] - this.lag) * e; this.lagY += (x[1] - this.lagY) * e;
  }
  get back() { return this.x[0]; } get rise() { return this.x[1]; } get roll() { return this.x[2]; } get yaw() { return this.x[3]; }
  get viewP() { return this.x[4]; } get viewR() { return this.x[5]; }
  /** 0..1: how hard it is shoving right now (the fist tightens). */
  get k() { return clamp(this.x[0] / this.R.back, 0, 1); }
  /** What the left hand still lags behind the gun, in gun space (m): forward and down. */
  get handZ() { return (this.lag - this.x[0]) * 0.42; } get handY() { return (this.lagY - this.x[1]) * 0.07; }
}
