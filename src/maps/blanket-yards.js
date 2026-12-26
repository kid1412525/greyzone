// ============================================================
// GREYZONE — yards where the snow or the ash has a height of its own (src/maps/blanket.js): 車両整備棟の前庭 (北方研究施設), 中央倉庫の南庭 (旧第七物流区画).
// Each one tells what happened there: who drove in and out, which door was dug free, where the wind heaped it up.
// ============================================================
import { blanket, caps, icicles, Field } from './blanket.js';

const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 0 in an opening, 1 from `soft` metres beside it. */
const beside = (x, ops, soft) => { let d = 99; for (const [a, b] of ops) d = Math.min(d, Math.max(a - x, x - b)); return sm(-0.05, soft, d); };
const rim = (x, z, R, e) => sm(0, e, Math.min(x - R[0], z - R[1], R[2] - x, R[3] - z));

// ---------------------------------------------------------------- 車両整備棟: the last trucks left by the west door; only the small door was still dug out afterwards
export const MOTOR_YARD = [40, 33.4, 85, 53];
export function motorPoolSnow(w) {
  if (!w.props.on) return; const R = MOTOR_YARD, F = new Field(w), z0 = 36.15, doors = [[48.5, 55.5], [64.5, 71.5]], small = [59.35, 60.65];
  F.wheels([[86, 46.6], [66, 46.2], [57, 44.2], [52.8, 40.4], [52, 36], [52, 32]], { k: 1, gauge: 2.0, wd: 0.52, ridge: 0.075 }).wheels([[38, 42.6], [58, 43.4], [65.4, 41.8], [68, 38], [68, 32]], { k: 0.86, gauge: 1.9, wd: 0.48, ridge: 0.05 }).wheels([[38, 49.6], [60, 49.0], [86, 49.8]], { k: 0.8, gauge: 1.9, wd: 0.5 });
  F.feet([[60, 35.6], [60.1, 38], [58.6, 41], [55, 43.6], [50, 45]], { wd: 0.75, k: 0.9 }).feet([[60, 37.6], [62.4, 40.6], [66.5, 42.6]], { wd: 0.42, k: 0.7 }); F.things(...R);
  const depth = (x, z) => {
    const dw = z - z0, gate = doors.some(([a, b]) => x > a - 0.02 && x < b + 0.02), man = x > small[0] && x < small[1];
    if (dw < 0) { if (!gate && !(man && dw > -0.5)) return -1; const n = F.n(x, z, 1.1, 1), into = 1 + dw / (gate ? 1.5 + 1.2 * F.n(x, 3, 1.6, 2) : 0.5); return F.driven(x, z, into > 0 ? 0.09 * into * (0.4 + n) - 0.012 : -0.02); }      // blown in over the sill
    let d = 0.070 + 0.085 * (F.n(x, z, 3.1) - 0.38) + 0.030 * (F.n(x, z, 0.9, 1) - 0.5); d += 0.035 * (F.n(x, z, 0.42, 9) - 0.5); d -= 0.14 * sm(0.50, 0.88, F.n(x + z * 0.4, z - x * 0.25, 5.2, 2) + 0.16 * (F.n(x, z, 0.8, 11) - 0.5));      // the wind scoured it down to the ground at places
    const free = beside(x, doors, 1.5) * (1 - 0.86 * (1 - beside(x, [[small[0] - 0.15, small[1] + 0.15]], 0.7))); d += (0.40 + 0.34 * F.n(x, 1.5, 2.3, 3)) * Math.exp(-((dw / (0.62 + 0.62 * F.n(x, 4.5, 3.1, 4))) ** 1.35)) * free;
    for (const [a, b] of doors) for (const e of [a - 0.9, b + 0.9]) d += 0.20 * Math.exp(-(((x - e) / 0.8) ** 2) - (((dw - 1.3) / 0.9) ** 2)) * (0.5 + F.n(x, z, 0.6, 7));      // pushed aside when the gates were cleared
    d += (0.10 + 0.34 * F.n(x, 9.5, 2.6, 5)) * Math.exp(-(((z - 51.4 - 0.7 * (F.n(x, 2, 4, 6) - 0.5)) / 0.75) ** 2));                                                    // the bank the plough left along the road
    const q = F.near(x, z); if (q <= 0) return -0.02; if (q < 1.6) d += 0.20 * Math.exp(-q / 0.34) * (0.6 + 0.8 * F.n(x, z, 0.7, 8)); d -= 0.17 * (1 - rim(x, z, R, 3.2));
    return F.driven(x, z, d);
  };
  blanket(w, { x0: R[0], z0: R[1], x1: R[2], z1: R[3], step: 0.22, kind: 'snow', depth });
  const L = [[43.74, 35.3, 80.26, 36.44, 7.41, 0.34]]; for (const [a, b] of doors) L.push([a - 0.19, z0 - 0.01, b + 0.19, z0 + 0.41, 5.64, 0.17]);
  caps(w, 'snow', L); icicles(w, [[43.8, 36.42, 80.2, 36.42, 7.41, 0.62], ...doors.map(([a, b]) => [a - 0.18, z0 + 0.385, b + 0.18, z0 + 0.385, 5.60, 0.34])]);
}

// ---------------------------------------------------------------- 中央倉庫: ash swept out of the gate way and never since; it lies along the wall, on the sills, in the lee of what was left standing
export const DEPOT_YARD = [-34, 20.2, 31, 40];
export function depotAsh(w) {
  if (!w.props.on) return; const R = DEPOT_YARD, F = new Field(w), z0 = 22.21, gate = [[-6.5, 2.5]], small = [[-22.7, -21.3], [19.3, 20.7]];
  F.wheels([[0.4, 42], [-0.2, 36], [-1.6, 29], [-2, 24], [-2, 16]], { gauge: 1.9, wd: 0.55, k: 1, ridge: 0.030 }).wheels([[-36, 31.6], [-18, 31], [-8, 28.6], [-3.4, 25], [-2.6, 16]], { gauge: 1.5, wd: 0.42, k: 0.95, ridge: 0.022 }).wheels([[33, 33.6], [14, 33.0], [4, 34.4], [-1, 38], [-1.4, 42]], { gauge: 1.8, wd: 0.50, k: 0.9, ridge: 0.022 });
  F.feet([[-22, 22], [-21.6, 26], [-14, 28.4], [-6, 25]], { wd: 0.7, k: 0.75 }).feet([[20, 22], [19.4, 25.4], [10, 27.4], [2, 25.6]], { wd: 0.7, k: 0.75 }); F.things(...R);
  const depth = (x, z) => {
    const dw = z - z0; if (dw < 0) { if (x < -6.4 || x > 2.4) return -1; const into = 1 + dw / 2; return F.driven(x, z, 0.020 * into * F.n(x, z, 0.8, 1) - 0.006); }
    let d = -0.004 + 0.040 * (F.n(x, z, 2.6) - 0.42) + 0.016 * (F.n(x, z, 0.8, 1) - 0.5) - 0.030 * sm(0.55, 0.78, F.n(x, z, 6.5, 2)); const free = beside(x, gate, 1.1) * beside(x, small, 0.6);
    d += (0.075 + 0.13 * F.n(x, 1.5, 1.9, 3)) * Math.exp(-((dw / (0.24 + 0.30 * F.n(x, 4.5, 2.7, 4))) ** 1.2)) * free;
    for (const e of [-7.5, 3.5]) d += 0.15 * Math.exp(-(((x - e) / 0.75) ** 2) - (((dw - 1.5) / 1.1) ** 2)) * (0.45 + F.n(x, z, 0.6, 7));      // two heaps where the broom left it
    const q = F.near(x, z); if (q <= 0) return -0.02; if (q < 1.4)      /* nothing under what stands there */ d += 0.075 * Math.exp(-q / 0.22) * (0.5 + F.n(x, z, 0.6, 8)); d -= 0.05 * (1 - rim(x, z, R, 2.5));
    return F.driven(x, z, d);
  };
  blanket(w, { x0: R[0], z0: R[1], x1: R[2], z1: R[3], step: 0.2, kind: 'ash', depth });
  caps(w, 'ash', [...[-12, 8, 25].map((c) => [c - 1.57, 22.16, c + 1.57, 22.36, 6.602, 0.06]), [-6.75, 22.2, 2.75, 22.42, 4.86, 0.07]]);
}
