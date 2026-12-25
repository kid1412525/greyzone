// ============================================================
// GREYZONE — what the open ground was used for (轍・足跡・区画線・仮置きの番号).
//
// A yard without marks reads as an unfinished field. Wheels, boots and paint tell where lorries turned, where goods were set down
// and where people walked. Decals only (src/maps/traces.js): no colliders, no random numbers of the world, off with the props.
// ============================================================
import { smoothPath } from './traces.js';

const PI = Math.PI;

export function yardMarks(w) {
  const T = w.traces; if (!T?.on) return;
  const inside = (x, z) => (w.rooms || []).some((r) => (r.y0 || 0) < 1 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  /** Boots: one step picture (5 prints, 2.6 m) after another along a path. */
  const boots = (path, o = {}) => { const P = smoothPath(path); for (let i = 5; i < P.length; i += 5) { const [ax, az] = P[i - 5], [bx, bz] = P[i], x = (ax + bx) / 2, z = (az + bz) / 2; if (inside(x, z)) continue; T.floor('prints', x, z, 0.62, 2.6, Math.atan2(-(bx - ax), -(bz - az)), { a: 0.9, ...o }); } };
  const wheels = (path, o = {}) => T.strip('tracks', path, o.wd || 2.3, { rep: 4, a: 0.9, ...o });

  if (w.mapId === 'facility') {
    const S = { tint: [0.62, 0.70, 0.86] };                              // pressed snow, slush showing through
    for (const p of [
      [[-3, 97], [-15, 97], [-27, 94], [-37, 91], [-47, 84], [-50, 76]], [[-3, 71], [-17, 72], [-30, 74.5], [-43, 72]], [[-29, 104], [-29, 94], [-26, 86], [-17, 79], [-4, 77]],
      [[3, 82], [26, 80], [50, 79], [74, 82], [84, 80]], [[3, 60], [28, 58], [54, 58], [78, 60]],
      [[52, 31], [52, 39], [47, 44.5], [22, 45.5], [4, 45]], [[68, 31], [68, 39], [74, 44], [98, 45]], [[-48, 38], [-48, 20], [-47, 6], [-43, -4]], [[-52, 38], [-53, 20], [-54, 8]],
      [[-60, -23], [-74, -23], [-80, -28]], [[-46, -66], [-30, -69], [-10, -70], [6, -72]], [[-78, 52], [-77, 64], [-74, 76]]]) wheels(p, S);
    for (const p of [[[-30.4, 101], [-29.4, 95], [-26, 88], [-24, 83.4]], [[-24, 83.4], [-18, 86], [-8, 90], [0, 90]], [[-68, 79], [-72, 70], [-78, 60]], [[60, 38], [60, 44], [56, 52]], [[-48, 18], [-50, 10], [-56, 2]], [[0, 10], [1, 0], [0, -12]], [[-26, -73], [-22, -78], [-14, -79]]]) boots(p, S);
  }

  if (w.mapId === 'harbor') {
    const S = { tint: [0.60, 0.60, 0.62], a: 0.62 };
    for (const p of [
      [[-34, -40], [-18, -40.4], [-8, -43.5], [-5.5, -50], [-3, -58]], [[34, -40], [19, -40.4], [9, -43], [5.4, -48], [3, -58]], [[-8, -60], [-12, -52], [-24, -48.5], [-44, -50]],
      [[96, -34], [96, -10], [94, 4], [70, 5.5], [30, 5]], [[29, -47], [29, -58], [31, -68]], [[80, -46], [81, -60], [90, -72]], [[-60, 5], [-30, 5.5], [0, 4.5]]]) wheels(p, S);
    // places to set goods down, painted on the apron: corners and a number
    const bay = (x0, z0, x1, z1, k, q = 0) => { const c = 0.9, L = (a, b, d, e) => w.B(Math.min(a, d), 0.004, Math.min(b, e), Math.max(a, d), 0.009, Math.max(b, e), 'paint', { collide: false, color: w.hash(a, e) < 0.4 ? '#7d7a5e' : '#9a9470' });
      for (const [x, sx] of [[x0, 1], [x1, -1]]) for (const [z, sz] of [[z0, 1], [z1, -1]]) { if (w.hash(x, z, 6) < 0.12) continue; L(x, z, x + sx * c, z + sz * 0.1); L(x, z, x + sx * 0.1, z + sz * c); }
      T.floor(k, (x0 + x1) / 2, q ? z0 + 0.8 : z1 - 0.8, 1.5, 0.75, q ? PI : 0, { y: 0, a: 0.75 }); };
    [[5.4, 'bay_a1'], [9.2, 'bay_a2'], [13.0, 'bay_a3'], [16.8, 'bay_a4']].forEach(([x, k]) => bay(x, -52.6, x + 3.4, -46.6, k));
    [[-16.6, 'bay_b1'], [-20.4, 'bay_b2'], [-24.2, 'bay_b3']].forEach(([x, k]) => bay(x, -53, x + 3.4, -47.2, k));
    [[36, 'bay_c1'], [40, 'bay_c2'], [44, 'bay_c3'], [48, 'bay_c4']].forEach(([x, k]) => bay(x, -4, x + 3.6, 2.5, k));
  }
}
