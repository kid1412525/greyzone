// ============================================================
// GREYZONE — people: turning around. A person needs a few frames to get going, has a top speed and stops without overshoot.
// Takes as long as the old exponential turn (bots.js) for small angles; half a turn takes about 0.75 seconds.
// ============================================================
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** st: { v: rad/s, wait: seconds in which the body is busy with something else (a hit) } — returns the new direction. */
export function turn(st, yaw, goal, fast, dt) {
  if (st.wait > 0) { st.wait -= dt; st.v *= Math.exp(-14 * dt); return wrap(yaw + st.v * dt); }
  const w = fast ? 11 : 7.5, max = fast ? 5.4 : 3.9, x = -wrap(goal - yaw), e = Math.exp(-w * dt), c = st.v + w * x, n = (x + c * dt) * e; let step = n - x, v = (st.v - w * c * dt) * e;
  if (Math.abs(step) > max * dt) { step = Math.sign(step) * max * dt; v = Math.sign(step) * max; } st.v = v; return wrap(yaw + step);
}
