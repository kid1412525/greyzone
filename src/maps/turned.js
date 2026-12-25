// ============================================================
// GREYZONE — collision boxes for things that stand at an angle or are round (every map can use it).
// The physics only knows boxes along the axes, so a turned or round body is cut into strips that follow its outline.
// ============================================================
const HID = { visible: false };

/** Strips of a convex outline [[x, z] …]: calls f(x0, z0, x1, z1). Never more than `max` strips. */
export function strips(P, step, f, max = 10) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const n = Math.max(1, Math.min(max, Math.ceil((x1 - x0) / step - 0.05))), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const m = x0 + (i + 0.5) * w; let a = 1e9, b = -1e9;
    for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length]; if ((p[0] - m) * (q[0] - m) > 0 || p[0] === q[0]) continue; const z = p[1] + (q[1] - p[1]) * (m - p[0]) / (q[0] - p[0]); a = Math.min(a, z); b = Math.max(b, z); }
    if (b - a > 0.02) f(x0 + i * w, a, x0 + (i + 1) * w, b);
  }
}
/** Outline of a turned rectangle, and of a turned ellipse. */
export const rect = (x, z, yaw, hx, hz) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); };
export const oval = (x, z, yaw, hx, hz, n = 16) => { const c = Math.cos(yaw), s = Math.sin(yaw); return Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n * Math.PI * 2, a = Math.cos(t) * hx, b = Math.sin(t) * hz; return [x + a * c + b * s, z - a * s + b * c]; }); };

/** A body of lx × h × lz standing at (x, y0, z), turned by yaw. */
export function solid(w, x, y0, z, yaw, lx, h, lz, mat = 'metal', o = HID) {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), thin = Math.min(lx, lz), a = lx * c + lz * s, b = lx * s + lz * c;
  if (Math.min(c, s) * Math.max(lx, lz) < 0.25) return w.B(x - a / 2, y0, z - b / 2, x + a / 2, y0 + h, z + b / 2, mat, o);
  // strips run along x; a body that is long in z is cut the other way round
  const flip = b > a, P = rect(x, z, yaw, lx / 2, lz / 2), Q = flip ? P.map(([p, q]) => [q, p]) : P;
  strips(Q, Math.min(0.7, Math.max(0.3, thin * 0.6)), (p0, q0, p1, q1) => (flip ? w.B(q0, y0, p0, q1, y0 + h, p1, mat, o) : w.B(p0, y0, q0, p1, y0 + h, q1, mat, o)));
}
/** A round body of radius r between y0 and y1. */
export function round(w, x, z, r, y0, y1, mat = 'metal', o = HID) { strips(oval(x, z, 0, r * 1.01, r * 1.01), Math.max(0.3, r * 0.34), (a, b, c, d) => w.B(a, y0, b, c, y1, d, mat, o)); }
