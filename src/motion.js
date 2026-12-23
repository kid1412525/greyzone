// Key-frame curves for the first-person animation (weapons.js, gun-hands.js, melee-motion.js, inspect.js).
// A track is a list of keys [t, a, b, c…] with t rising. Curves are C1 and "auto-clamped" (monotone cubic): the speed
// carries through a key on the way, and eases to a stop where a value turns round — never overshoots a pose.
import { clamp } from './utils.js';

export const smooth = (t) => t * t * (3 - 2 * t);
export const seg = (k, a, b) => smooth(clamp((k - a) / (b - a), 0, 1));
/** 0 → 1 → 0: up over [a, b], down over [c, d]. */
export const bump = (k, a, b, c, d) => seg(k, a, b) - seg(k, c, d);

/** Tangents of every key (cached on the array). ends: 0 = start and stop at rest. */
function tangents(K) {
  if (K._m) return K._m;
  const n = K.length, w = K[0].length, M = K.map(() => new Float64Array(w));
  for (let c = 1; c < w; c++) for (let i = 1; i < n - 1; i++) {
    const h0 = K[i][0] - K[i - 1][0], h1 = K[i + 1][0] - K[i][0], d0 = (K[i][c] - K[i - 1][c]) / h0, d1 = (K[i + 1][c] - K[i][c]) / h1;
    if (d0 * d1 <= 0) continue;
    const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0; M[i][c] = (w0 + w1) / (w0 / d0 + w1 / d1);
  }
  Object.defineProperty(K, '_m', { value: M, enumerable: false });
  return M;
}

/** Value of a track at t → out[0..] (the components after the time). */
export function sample(K, t, out = []) {
  const n = K.length, w = K[0].length;
  if (t <= K[0][0]) { for (let c = 1; c < w; c++) out[c - 1] = K[0][c]; return out; }
  if (t >= K[n - 1][0]) { for (let c = 1; c < w; c++) out[c - 1] = K[n - 1][c]; return out; }
  const M = tangents(K); let i = 0; while (t > K[i + 1][0]) i++;
  const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = u3 - 2 * u2 + u, d = u3 - u2;
  for (let c = 1; c < w; c++) out[c - 1] = a * K[i][c] + b * h * M[i][c] + (1 - a) * K[i + 1][c] + d * h * M[i + 1][c];
  return out;
}
/** One stride of a run from the bob phase (a foot lands every half turn): arc = the flight between two steps, land = the sink right after. */
export function runStep(b) { const u = ((b / Math.PI) % 1 + 1) % 1; return { arc: 4 * u * (1 - u) - 0.5, land: Math.sin(Math.min(1, u * 8) * Math.PI / 2) * Math.exp(-Math.max(0, u - 0.125) * 5.2) }; }
