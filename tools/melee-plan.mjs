// ============================================================
// GREYZONE — planner for the melee blows.   node tools/melee-plan.mjs   → src/melee-blows.js
// Takes the hand-made key poses of tools/melee-blows.mjs (where the hand is and where the blade points, in 60 fps frames counted
// from the contact) and works out, for every frame, how a real wrist would carry them: the edge leads through the cut, the
// forearm turns over after it, no joint past its limit, no jump from one frame to the next. The game only plays the result.
// ============================================================
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { sample } from '../src/motion.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, D = Math.PI / 180;
// ---- the arm (src/arm-rig.js: keep in step)
const SHOULDER = { r: new V3(0.24, -0.36, 0.20), l: new V3(-0.22, -0.38, 0.16) }, UPPER = 0.31, LOWER = 0.285, FLEX = 1.08, SIDE = 0.60;
const WRIST = new V3(0, -0.002, 0.006), FY = Math.asin(new V3(0, -0.10, 1).normalize().y), POLE = { r: new V3(0.55, -1, 0.15).normalize(), l: new V3(-0.45, -1, 0.15).normalize() };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (t) => t * t * (3 - 2 * t);
/** Direction from azimuth (0 ahead, + right, 180 at the viewer) and elevation, degrees. */
export const dir = (az, el) => new V3(Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D));
export const azel = (v) => [Math.atan2(v.x, -v.z) / D, Math.asin(clamp(v.y, -1, 1)) / D];
/** Weapon frame from blade and edge directions (weapon -Z / -Y). */
const _x = new V3(), _y = new V3(), _z = new V3(), _m = new THREE.Matrix4();
export function bladeQ(b, e, out = new Q4()) {
  _z.copy(b).negate().normalize(); _y.copy(e).negate(); _y.addScaledVector(_z, -_y.dot(_z)).normalize(); _x.crossVectors(_y, _z);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
export const bladeOf = (q) => new V3(0, 0, -1).applyQuaternion(q), edgeOf = (q) => new V3(0, -1, 0).applyQuaternion(q);

const _w = new V3(), _d = new V3(), _s = new V3(), _p = new V3(), _sd = new V3(), _e = new V3(), _v = new V3(), _hq = new Q4(), _iq = new Q4(), _hp = new V3(), _f = new V3(), _t = new V3(), _u = new V3(), _g = new V3();
/** Bend of the wrist (1 = limit) and turn of the forearm (rad, 0 = thumb up, + = palm up) for a weapon frame p, q. The elbow is chosen as the game does. */
export function wristOf(grip, p, q, shift, side = 'r', slide = 0, free = 0) {
  _hq.copy(q).multiply(grip.q); _hp.copy(grip.p); _hp.z += slide; _hp.applyQuaternion(q).add(p);
  const W = _w.copy(WRIST); if (side === 'l') W.x *= -1; W.applyQuaternion(_hq).add(_hp);
  const S = _s.copy(SHOULDER[side]); if (shift) S.add(shift);
  const d = _d.copy(W).sub(S), full = d.length(); d.multiplyScalar(1 / full);
  const dist = clamp(full, 0.08, UPPER + LOWER - 0.004), reach = Math.max(0, full - (UPPER + LOWER - 0.004)), x = (UPPER * UPPER - LOWER * LOWER + dist * dist) / (2 * dist), hh = Math.sqrt(Math.max(0, UPPER * UPPER - x * x));
  const po = _p.copy(POLE[side]); po.addScaledVector(d, -po.dot(d)).normalize(); const sd = _sd.crossVectors(d, po); S.addScaledVector(d, reach);
  _iq.copy(_hq).invert(); let best = 1e9, bs = 9, bf = 0, bfl = 0, bdv = 0;
  const at = (f) => {
    const E = _e.copy(S).addScaledVector(d, x).addScaledVector(po, hh * Math.cos(f)).addScaledVector(sd, hh * Math.sin(f)), v = _v.copy(E).sub(W).normalize().applyQuaternion(_iq);
    const fl = Math.atan2(side === 'l' ? -v.x : v.x, v.z), dv = Math.asin(clamp(v.y, -1, 1)) - FY, s = Math.hypot(fl / FLEX, dv / SIDE), up = Math.max(0, E.y + 0.24) * (1 - free), near = Math.max(0, E.z + 0.46);
    const c = s * s + 0.10 * f * f + 0.6 * Math.max(0, s - 0.8) + 60 * up * near + 10 * up * up; if (c < best) { best = c; bs = s; bf = f; bfl = fl; bdv = dv; }
  };
  for (let i = -7; i <= 7; i++) at(i * 0.2); const f0 = bf; at(f0 - 0.1); at(f0 + 0.1);
  // turn of the forearm against the bend of the elbow
  const E = _e.copy(S).addScaledVector(d, x).addScaledVector(po, hh * Math.cos(bf)).addScaledVector(sd, hh * Math.sin(bf)), f = _f.copy(W).sub(E).normalize(), up = _u.copy(po).multiplyScalar(-Math.cos(bf)).addScaledVector(sd, -Math.sin(bf)); up.addScaledVector(f, -up.dot(f)).normalize();
  const th = _t.set(0, 1, 0).applyQuaternion(_hq); th.addScaledVector(f, -th.dot(f)).normalize();
  const roll = Math.atan2(_g.crossVectors(up, th).dot(f), up.dot(th)) * (side === 'l' ? -1 : 1);
  return { s: bs, roll, cost: best, elbow: E, flex: bfl, dev: bdv };
}
// where the hand sat on each handle when the blows were planned (p, q). Kept apart from src/arm-grips.js on purpose: fitting the fingers again there must not move a blow or a guard.
const GRIPS = JSON.parse(fs.readFileSync(new URL('./melee-grips.json', import.meta.url), 'utf8'));
const gripOf = (k) => { const g = GRIPS[k]; if (!g) throw new Error('no grip ' + k); return { p: new V3(...g.p), q: new Q4(...g.q) }; };

/** Smooth curve through keys [t, ...values] (times uneven, no overshoot at the ends). */
export function curve(K) {
  const n = K.length, w = K[0].length, M = K.map(() => new Array(w).fill(0));
  for (let i = 0; i < n; i++) for (let c = 1; c < w; c++) {
    if (i === 0 || i === n - 1) continue;
    const h0 = K[i][0] - K[i - 1][0], h1 = K[i + 1][0] - K[i][0], d0 = (K[i][c] - K[i - 1][c]) / h0, d1 = (K[i + 1][c] - K[i][c]) / h1; M[i][c] = (d0 * h1 + d1 * h0) / (h0 + h1);
  }
  return (t) => {
    if (t <= K[0][0]) return K[0].slice(1); if (t >= K[n - 1][0]) return K[n - 1].slice(1);
    let i = 0; while (t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = u3 - 2 * u2 + u, d = u3 - u2, out = [];
    for (let c = 1; c < w; c++) out.push(a * K[i][c] + b * h * M[i][c] + (1 - a) * K[i + 1][c] + d * h * M[i + 1][c]); return out;
  };
}

/** Cost of a frame on its own. */
function local(o, F, q) {
  const b = bladeOf(q), w = wristOf(o.grip, F.p, q, F.shift, 'r', F.slide, F.free), a = b.angleTo(F.b); let c = F.wb * a * a + 1.0 * w.s * w.s + 60 * Math.max(0, w.s - (F.lim || 0.70)) ** 2 + 5 * Math.max(0, Math.abs(w.roll) - 1.45) ** 2;
  if (o.gripL && F.hold > 0) { const l = wristOf(o.gripL, F.p, q, F.shiftL || F.shift, 'l'); c += F.hold * (0.12 * l.s * l.s + 6 * Math.max(0, l.s - 1.15) ** 2 + 0.6 * Math.max(0, Math.abs(l.roll) - 1.7) ** 2); }      // the lower hand holds loosely, out of the picture for most of the blow
  if (F.lead && F.go) { const e = edgeOf(q), g = _g.copy(F.go).addScaledVector(b, -F.go.dot(b)), l = g.length(); if (l > 0.05) c += Math.abs(F.lead) * (1 - Math.sign(F.lead) * e.dot(g) / l); }
  if (F.edge) c += F.we * (1 - edgeOf(q).dot(F.edge));
  if (F.flat) { const n = Math.abs(new V3(1, 0, 0).applyQuaternion(q).dot(_g.copy(F.p).normalize())); c += F.flat * Math.max(0, (F.fl || 0.34) - n) ** 2; }      // fl: how far the flat of the blade is turned to the eye (sine): 0.5 = 30 degrees, so that it is seen as a blade and catches the light
  return c;
}
const AX = [new V3(1, 0, 0), new V3(0, 1, 0), new V3(0, 0, 1)], _q = new Q4();
function refine(cost, q, s0 = 0.16, s1 = 0.006) {
  let best = cost(q), cur = q.clone(); for (let s = s0; s > s1; s *= 0.5) { let go = true, n = 0; while (go && n++ < 6) { go = false; for (const a of AX) for (const g of [s, -s]) { const t = cur.clone().multiply(_q.setFromAxisAngle(a, g)), c = cost(t); if (c < best - 1e-9) { best = c; cur = t; go = true; } } } }
  return [cur, best];
}
function search(o, F, near) {
  let R = null; for (let i = 0; i < 36; i++) { const u = Math.abs(F.b.y) > 0.9 ? new V3(1, 0, 0) : new V3(0, 1, 0), e = u.addScaledVector(F.b, -u.dot(F.b)).normalize().applyAxisAngle(F.b, i * Math.PI / 18), q = bladeQ(F.b, e), c = local(o, F, q) + (near ? 0.5 * q.angleTo(near) ** 2 : 0); if (!R || c < R[1]) R = [q, c]; }
  return refine((q) => local(o, F, q) + (near ? 0.5 * q.angleTo(near) ** 2 : 0), R[0]);
}
/** How the knife is held in its guard (tools/melee-blows.mjs: 戦闘ナイフ, I): the model for every forward grip. */
const KNIFE = { b: [-0.371, 0.799, -0.474], e: [0.770, -0.021, -0.637], q: [-0.4242, 0.0985, -0.1386, 0.8895] };      // q: the hold it was set with (戦闘ナイフ itself is held turned in the fist since)
/** Rest pose [x, y, z, azimuth, elevation, (edge az, el)] or an explicit [x, y, z, b, e] → { p, q }. */
export function rest(o, P, near) {
  if (P.q) return P; const p = new V3(P[0], P[1], P[2]);
  if (P.fist) {      // the hand turned as it holds the knife (KNIFE below), then only as far as the blade has to point elsewhere
    const b = new V3(P[3], P[4], P[5]).normalize(), q = bladeQ(new V3(...KNIFE.b), new V3(...KNIFE.e)).multiply(new Q4(...KNIFE.q)).multiply(o.grip.q.clone().invert()); q.premultiply(new Q4().setFromUnitVectors(bladeOf(q), b)); const F = { p, b, wb: 5, edge: edgeOf(q), we: 2, lead: 0, slide: o.slideRest || 0, hold: 0, flat: 6, fl: 0.5 };
    return { p, q: refine((x) => local(o, F, x), q)[0] };
  }
  if (P.length === 9) {      // given in full: only brought inside what the wrist can do
    const b = new V3(...P.slice(3, 6)).normalize(), e = new V3(...P.slice(6, 9)).normalize(), F = { p, b, wb: 5, edge: e, we: 0.8, lead: 0, slide: o.slideRest || 0, hold: o.gripL ? 1 : 0, flat: o.flat ?? 14, fl: o.show || 0.54 };
    return { p, q: refine((q) => local(o, F, q), bladeQ(b, e))[0] };
  }
  const b = dir(P[3], P[4]), F = { p, b, wb: 14, lead: 0, slide: o.slideRest || 0, hold: o.gripL ? 1 : 0, flat: o.flat ?? 6, fl: o.show || 0.50 }; if (P.length >= 7) { F.edge = dir(P[5], P[6]); F.we = 2; }
  return { p, q: search(o, F, near)[0] };
}

/**
 * o: weapon grip key · B: { n: frames of the clip, k: contact (progress), from, to, keys: [[frame from the contact, x, y, z, az, el], …],
 *    lead: [from, to, weight] frames where the edge must lead, shift: [[frame, x, y, z]], slide: [[frame, m]], hold: [[frame, 0..1]] }
 */
export function plan(o, B) {
  const f0 = -B.k * B.n, f1 = (1 - B.k) * B.n, A = rest(o, B.from), Z = rest(o, B.to), K = [[f0, ...A.p.toArray(), ...bladeOf(A.q).toArray()], ...B.keys.map((k) => [k[0], k[1], k[2], k[3], ...dir(k[4], k[5]).toArray()]), [f1, ...Z.p.toArray(), ...bladeOf(Z.q).toArray()]];
  const shL = B.shiftL ? curve([[f0, 0, 0, 0], ...B.shiftL, [f1, 0, 0, 0]]) : null, C = curve(K), sh = B.shift ? curve([[f0, 0, 0, 0], ...B.shift, [f1, 0, 0, 0]]) : null, sl = B.rs ? curve(B.rs.map(([f, v]) => [f === 'start' ? f0 : f === 'end' ? f1 : f, v])) : null, ho = B.hold ? curve(B.hold) : null, ed = B.edge ? curve(B.edge) : null, [l0, l1, lw] = B.lead || [-6, 1.5, 2.2];
  const N = Math.round(B.n), T = Array.from({ length: N + 1 }, (_, i) => f0 + (f1 - f0) * i / N); { let i = 0; T.forEach((t, j) => { if (Math.abs(t) < Math.abs(T[i])) i = j; }); T[i] = 0; }
  const FR = T.map((t) => { const c = C(t), b = new V3(c[3], c[4], c[5]).normalize(), F = { t, p: new V3(c[0], c[1], c[2]), b, wb: (9 + 14 * Math.exp(-((t / 3) ** 2))) * (B.stab === true && t > -3.5 && t < 5 ? 5 : B.wb && Math.abs(t) < 5 ? B.wb : 1), slide: sl ? sl(t)[0] : 0, hold: o.gripL ? (ho ? clamp(ho(t)[0], 0, 1) : 1) : 0, flat: B.flat ?? o.flat ?? 14, fl: B.fl ?? 0.34 + 0.15 * (1 - Math.exp(-((t / 7) ** 2))) }; if (B.stab === true) F.lim = 0.70 + 0.12 * Math.exp(-(((t - 1) / 3.5) ** 2)); if (sh) { F.shift = new V3(...sh(t)); F.shiftL = shL ? new V3(...shL(t)) : new V3(F.shift.x, F.shift.y, F.shift.z * -0.5); } F.free = (B.free || 0) * sm(clamp((t - f0) / 5, 0, 1)) * sm(clamp((f1 - t) / 6, 0, 1)); if (ed) { const e = ed(t); if (e[3] > 0.01 && t >= B.edge[0][0] && t <= B.edge[B.edge.length - 1][0]) { F.edge = new V3(e[0], e[1], e[2]).normalize(); F.we = e[3]; F.free *= 0.5; } } F.lead = lw * sm(clamp((t - l0) / 2, 0, 1)) * sm(clamp((l1 - t) / 2 + 0.5, 0, 1)); return F; });
  const tip = o.tip || 0.2; for (let i = 0; i < FR.length; i++) { const a = FR[Math.max(0, i - 1)], c = FR[Math.min(FR.length - 1, i + 1)]; FR[i].go = c.p.clone().addScaledVector(c.b, tip * 0.7).sub(a.p).addScaledVector(a.b, -tip * 0.7); if (FR[i].go.length() < 0.012) FR[i].lead = 0; }
  const ih = FR.findIndex((F) => F.t === 0), Q = []; let tot = 0;
  Q[ih] = search(o, FR[ih])[0];
  const carry = (i, j) => { const q = Q[j].clone(), b = bladeOf(q); return q.premultiply(new Q4().setFromUnitVectors(b, FR[i].b)); };
  for (let i = ih - 1; i >= 0; i--) { const n = carry(i, i + 1); Q[i] = refine((q) => local(o, FR[i], q) + 2.5 * q.angleTo(n) ** 2, n)[0]; }
  for (let i = ih + 1; i < FR.length; i++) { const n = carry(i, i - 1); Q[i] = refine((q) => local(o, FR[i], q) + 2.5 * q.angleTo(n) ** 2, n)[0]; }
  // the ends are the poses of the neighbouring clips; between them the turn is spread evenly over the frames
  Q[0] = A.q.clone(); Q[N] = Z.q.clone();
  const mid = new Q4(), ws = B.smooth ?? 26;
  for (let it = 0; it < 26; it++) for (let j = 1; j < N; j++) { const i = it % 2 ? N - j : j, keep = i === ih ? 0.25 : 1; mid.copy(Q[i - 1]).slerp(Q[i + 1], 0.5); const m = mid.clone(); const far = Q[i].angleTo(m); const s = Q[i].clone().slerp(m, far > 0.35 ? 0.5 : 0.15); const cost = (q) => local(o, FR[i], q) + ws * keep * q.angleTo(m) ** 2; Q[i] = refine(cost, cost(s) < cost(Q[i]) ? s : Q[i], 0.05, 0.008)[0]; }
  // no frame may flip the hand over: a roll about the blade that is too quick for the eye is shared out over the frames beside it, the blade keeping its direction
  const cap = (B.cap || 32) * D;
  for (let it = 0; it < 240; it++) { let any = false; for (let j = 1; j < N; j++) { const i = it % 2 ? N - j : j; if (i === ih && it < 120) continue; if (Q[i].angleTo(Q[i - 1]) < cap && Q[i].angleTo(Q[i + 1]) < cap) continue; any = true; const b = bladeOf(Q[i]).clone(); mid.copy(Q[i - 1]).slerp(Q[i + 1], 0.5); mid.premultiply(new Q4().setFromUnitVectors(bladeOf(mid).clone(), b)); Q[i].slerp(mid, 0.6); } if (!any) break; }
  const rep = { strain: 0, turn: 0, at: 0, off: 0, roll: 0 };
  const w = FR.map((F, i) => { const g = wristOf(o.grip, F.p, Q[i], F.shift, 'r', F.slide, F.free), a = bladeOf(Q[i]).angleTo(F.b) / D; if (g.s > rep.strain) { rep.strain = g.s; rep.sAt = F.t; } if (i) { const t = Q[i].angleTo(Q[i - 1]) / D; if (t > rep.turn) { rep.turn = t; rep.at = F.t; } } if (Math.abs(F.t) < 8 && a > rep.off) { rep.off = a; rep.oAt = F.t; } rep.roll = Math.max(rep.roll, Math.abs(g.roll) / D); if (o.gripL) { const l = wristOf(o.gripL, F.p, Q[i], F.shiftL, 'l').s; if (l > (rep.left || 0)) { rep.left = l; rep.lAt = F.t; } } tot += a; return { t: i / N + (F.t === 0 ? B.k - i / N : 0), F, q: Q[i] }; });
  return { w, rep, frames: FR, A, Z };
}
// ---- does it hit? The ray of the game goes straight ahead: at the contact the striking part has to be in the middle of the picture
const LX = 0.868, LY = 0.488;      // half width / height of the 52 degree picture at 1 m
const ndc = (p) => [p.x / (-p.z * LX), p.y / (-p.z * LY)];
/** Where the striking part of the weapon is (st: [along the blade, along the edge], m). */
export const strikeOf = (p, q, st) => p.clone().addScaledVector(bladeOf(q), st[0]).addScaledVector(edgeOf(q), st[1]);
/** The weapon's own turn in the hand (sp: ring spins, let-outs) at frame f: { q, d } in the weapon frame, about its pivot. */
export function spinOf(o, B, f) {
  if (!B.sp) return null; const f0 = -B.k * B.n, f1 = (1 - B.k) * B.n, s = sample(B.spC ||= B.sp.map((x) => [x[0] === 'start' ? f0 : x[0] === 'end' ? f1 : x[0], ...x.slice(1)]), f, []);
  const q = new Q4().setFromAxisAngle(new V3(1, 0, 0), s[0]).multiply(new Q4().setFromAxisAngle(new V3(0, 0, 1), s[1])), d = new V3(s[2], s[3], s[4]);
  if (o.clear) { const k = sm(clamp((Math.abs(Math.atan2(Math.sin(s[0]), Math.cos(s[0]))) - 0.05) / 0.45, 0, 1)); q.premultiply(new Q4().slerp(new Q4().setFromUnitVectors(new V3(1, 0, 0), new V3(...o.clear.axis).normalize()), k)); d.addScaledVector(new V3(...o.clear.out), k); }      // (as in melee-motion.js: _held)
  return { q, d };
}
/** The striking part as [along, across] of the grip frame, wherever the weapon has turned to at frame f. */
function struck(o, B, f = 0) {
  const st = B.strike || o.strike; if (!st) return null; const S = spinOf(o, B, f); if (!S) return st;
  const pv = new V3(...(o.pivot || [0, 0, 0])), P = new V3(0, -st[1], -st[0]).sub(pv).applyQuaternion(S.q).add(pv).add(S.d); return [-P.z, -P.y];
}
/** Plan a blow, then move the hand round the contact until the striking part really passes through B.hit (screen units, default just under the middle). */
export function aimed(o, B) {
  const st = struck(o, B); let P = plan(o, B); if (!st || B.hit === null) return P; const [hx, hy] = B.hit || [0, -0.05]; let K = B, best = null;
  for (let it = 0; it < 16; it++) {
    const i = P.w.findIndex((x) => x.F.t === 0), S = strikeOf(P.w[i].F.p, P.w[i].q, st), dx = hx * -S.z * LX - S.x, dy = hy * -S.z * LY - S.y; const e = Math.hypot(dx, dy), g = it < 3 ? 1 : 0.45; if (!best || e < best[0]) best = [e, P]; if (e < 0.004) break;
    const a = B.aim || 5; K = { ...K, keys: K.keys.map((k) => { const w = Math.exp(-((k[0] / a) ** 2)); return [k[0], k[1] + dx * w * g, k[2] + dy * w * g, ...k.slice(3)]; }) }; P = plan(o, K);
  }
  return best[1];
}
/** The three things a blow has to do (the marks printed below): the striking part on the target at the contact, a stab along the line of sight /
    a cut that turns through the target, and nothing standing still or jumping. */
export function check(o, B, P) {
  if (!(B.strike || o.strike)) return ''; const i = P.w.findIndex((x) => x.F.t === 0), at = (r) => P.w[clamp(i + r, 0, P.w.length - 1)], pt = (r) => strikeOf(at(r).F.p, at(r).q, struck(o, B, at(r).F.t)), S = ndc(pt(0)), h = ndc(at(0).F.p), out = [];
  const bl = (r) => { const s = spinOf(o, B, at(r).F.t); return bladeOf(s ? at(r).q.clone().multiply(s.q) : at(r).q); }, view = (r) => bl(r).angleTo(pt(r).normalize()) / D; let turn = 0; for (let r = -7; r < 7; r++) turn += bl(r).angleTo(bl(r + 1)) / D;
  const stab = B.stab === true, on = Math.abs(S[0]) < 0.10 && S[1] > -0.22 && S[1] < 0.14, v = [view(-2), view(-1), view(0)], f2 = (a) => a.map((x) => x.toFixed(2)).join(','), top = B.max || 18.5;
  out.push(`${on ? '○' : '✗'}刃(${f2(S)}) 手(${f2(h)})`, stab ? `${Math.max(v[1], v[2]) <= top ? '○' : '✗'}視線角 ${v.map((x) => x.toFixed(0)).join('/')}°` : B.stab ? `突き下ろし (視線角 ${v[2].toFixed(0)}°)` : `${turn >= 60 ? '○' : '✗'}回り ${turn.toFixed(0)}° (視線角 ${v[2].toFixed(0)}°)`);
  if (B.cam) {      // the picture swims after the camera track (melee-motion.js): where is it when the blow lands? The target must not have moved away from under the blade
    const f0 = -B.k * B.n, f1 = (1 - B.k) * B.n, K = B.cam.map((x) => [x[0] === 'start' ? f0 : x[0] === 'end' ? f1 : clamp(x[0], f0, f1), ...x.slice(1)]).filter((x, j, a) => !j || x[0] > a[j - 1][0]), C = [0, 0, 0], v = [];
    for (let f = f0; f <= 0.01; f++) { sample(K, f, v); for (let j = 0; j < 3; j++) C[j] += (v[j] - C[j]) * (1 - Math.exp(-24 / 60)); }
    if (Math.abs(C[0]) > 0.9 * D || Math.abs(C[1]) > 1.1 * D) out.push(`✗視点 上下${(C[0] / D).toFixed(1)}° 左右${(C[1] / D).toFixed(1)}°`);
  }
  return out.join(' ');
}
/** Fewest keys from which the game's spline gives the planned frames back. */
export function thin(w, tolP = 0.0006, tolA = 0.010, must = []) {
  const arr = w.map(({ t, F, q }) => [t, ...F.p.toArray(), ...bladeOf(q).toArray(), ...edgeOf(q).toArray()]), n = arr.length; let keep = [0, n - 1, ...must].filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => a - b);
  for (;;) { const KK = keep.map((i) => arr[i].slice()), c = (t) => sample(KK, t, []); let worst = 0, wi = -1; for (let i = 0; i < n; i++) { if (keep.includes(i)) continue; const s = c(arr[i][0]), e = Math.max(Math.hypot(s[0] - arr[i][1], s[1] - arr[i][2], s[2] - arr[i][3]) / tolP, Math.hypot(s[3] - arr[i][4], s[4] - arr[i][5], s[5] - arr[i][6]) / tolA, Math.hypot(s[6] - arr[i][7], s[7] - arr[i][8], s[8] - arr[i][9]) / tolA); if (e > worst) { worst = e; wi = i; } } if (worst <= 1 || wi < 0) break; keep.push(wi); keep.sort((a, b) => a - b); }
  return keep.map((i) => arr[i]);
}
const r3 = (x) => { const s = (Math.round(x * 1000) / 1000).toString().replace(/^(-?)0\./, '$1.'); return s === '-0' ? '0' : s; };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { WEAPONS } = await import('./melee-blows.mjs'), only = process.argv[2] ? process.argv[2].split(',') : null, OUT = new URL('../src/melee-blows.js', import.meta.url), cache = new URL('./.melee-blows.json', import.meta.url);
  const all = only && fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, 'utf8')) : {};
  for (const [name, W] of Object.entries(WEAPONS)) {
    if (only && !only.includes(name)) continue; const o = { grip: gripOf('b:' + name), gripL: W.left ? gripOf(W.left) : null, tip: W.tip || 0.2, slideRest: W.slideRest || 0, flat: W.flat, show: W.show, strike: W.strike, pivot: W.pivot, clear: W.clear }, out = {}; let line = name.padEnd(9);
    { const I = rest(o, W.guard), f = wristOf(o.grip, I.p, I.q, null, 'r', o.slideRest); out.guard = [...I.p.toArray(), ...bladeOf(I.q).toArray(), ...edgeOf(I.q).toArray()]; line += `| guard ${f.s.toFixed(2)} roll ${(f.roll / D).toFixed(0)} `; }
    for (const [id, B0] of Object.entries(W.blows)) {
      const heavy = id === 'H', third = !heavy && /^L[34]/.test(id), k = B0.k || (heavy ? (W.chop ? 0.589 : 0.526) : third ? 0.357 : 0.34), n = (heavy ? 57 : third ? 33.6 : 30) / W.spd * (B0.len || 1), B = { ...B0, k, n };
      const P = aimed(o, B), keys = thin(P.w, 0.0006, 0.010, [P.w.findIndex((x) => x.F.t === 0)]), fr = (f) => +(k + f / n).toFixed(3), c = { w: keys };
      if (B.toss) {      // out of the hand: straight on with the turn of the hand, up and down with the weight
        const pose = (f) => { const i = P.w.findIndex((x) => x.F.t >= f), b = P.w[i], a = P.w[Math.max(0, i - 1)], u = b === a ? 0 : (f - a.F.t) / (b.F.t - a.F.t), p = a.F.p.clone().lerp(b.F.p, u), q = a.q.clone().slerp(b.q, u); if (B.tw) { const s = sample(B.tw.map((x) => [x[0] === 'start' ? -k * n : x[0] === 'end' ? (1 - k) * n : x[0], ...x.slice(1)]), f, []), r = new Q4().setFromEuler(new THREE.Euler(s[0], s[1], s[2])), w = WRIST.clone().applyQuaternion(q.clone().multiply(o.grip.q)).add(o.grip.p.clone().applyQuaternion(q)).add(p), g = q.clone().multiply(r).multiply(q.clone().invert()); p.sub(w).applyQuaternion(g).add(w); q.premultiply(g); } return { p, q }; };
        c.air = []; c.airK = [[0, 0]]; for (const [a, b, h] of B.toss) { const A = pose(a), Z = pose(b), m = Math.round((b - a) / 1.4); for (let i = 0; i <= m; i++) { const u = i / m, q = A.q.clone().slerp(Z.q, u), p = A.p.clone().lerp(Z.p, u); p.y += 4 * h * u * (1 - u); c.air.push([fr(a + (b - a) * u), ...p.toArray(), ...bladeOf(q).toArray(), ...edgeOf(q).toArray()]); } c.airK.push([fr(a), 0], [fr(a + 0.4), 1], [fr(b - 0.4), 1], [fr(b), 0]); } c.airK.push([1, 0]);
      }
      for (const tr of ['trail']) if (B[tr]) c[tr] = B[tr].map(fr);
      for (const tr of ['cam', 'body', 'rs', 'ls', 'la', 'sp', 'fold', 'tw', 'l', 'glow']) if (B[tr]) c[tr] = B[tr].map((x) => [x[0] === 'start' ? 0 : x[0] === 'end' ? 1 : clamp(fr(x[0]), 0, 1), ...x.slice(1)]);
      if (B.shift) c.body = [[0, 0, 0, 0], ...B.shift.map((x) => [fr(x[0]), ...x.slice(1)]), [1, 0, 0, 0]];
      if (B.shiftL) c.bodyL = [[0, 0, 0, 0], ...B.shiftL.map((x) => [fr(x[0]), ...x.slice(1)]), [1, 0, 0, 0]];
      if (B.rf) c.rf = B.rf.map((x) => [x[0] === 'start' ? 0 : fr(x[0]), x[1]]); if (B.lf) c.lf = B.lf.map((x) => [x[0] === 'start' ? 0 : fr(x[0]), x[1]]);
      for (const m of ['thud', 'slam', 'rip']) if (B[m] != null) c[m] = fr(B[m]); if (B.on) c.on = B.on; if (B.stab && !((B.strike || o.strike)?.[0] < 0)) c.stab = 1; for (const m of ['k', 'len', 'dmg']) if (B0[m] != null) c[m] = B0[m]; if (B.miss) c.miss = B.miss.map((x) => [x[0] === 'end' ? 1 : fr(x[0]), ...x.slice(1)]); if (B.free) c.free = [[0, 0], [5 / n, B.free], [1 - 6 / n, B.free], [1, 0]];
      if (process.env.SHOW === `${name}:${id}`) for (const x of P.w) if (Math.abs(x.F.t) < 26) {      // SHOW=machete:L1 — frame by frame: where the forearm points, where the blade was asked to point and where it does
        const g = wristOf(o.grip, x.F.p, x.q, x.F.shift, 'r', x.F.slide, x.F.free), W1 = new V3(...x.F.p.toArray()), hq = x.q.clone().multiply(o.grip.q), wr = WRIST.clone().applyQuaternion(hq).add(o.grip.p.clone().applyQuaternion(x.q)).add(W1), fa = azel(wr.sub(g.elbow).normalize()), a = azel(x.F.b), b = azel(bladeOf(x.q)), r = azel(W1.normalize()), n = (v) => v.map((y) => y.toFixed(0).padStart(4)).join(' ');
        console.log(`${x.F.t.toFixed(1).padStart(6)}  forearm ${n(fa)}  asked ${n(a)}  blade ${n(b)}  eye ${n(r)}  flat ${Math.abs(new V3(1, 0, 0).applyQuaternion(x.q).dot(x.F.p.clone().normalize())).toFixed(2)}  strain ${g.s.toFixed(2)} (flex ${(g.flex / D).toFixed(0)} dev ${(g.dev / D).toFixed(0)}) roll ${(g.roll / D).toFixed(0)}`);
      }
      out[id] = c; line += `\n   ${id.padEnd(4)}手首 ${P.rep.strain.toFixed(2)}@${P.rep.sAt.toFixed(0)} 速さ ${P.rep.turn.toFixed(0)}°@${P.rep.at.toFixed(0)} ずれ ${P.rep.off.toFixed(0)}°@${(P.rep.oAt ?? 0).toFixed(0)} ${check(o, B, P)} ${P.rep.left ? `左 ${P.rep.left.toFixed(2)}@${P.rep.lAt.toFixed(0)} ` : ''}`;
    }
    all[name] = out; console.log(line);
  }
  fs.writeFileSync(cache, JSON.stringify(all));
  // `settled` (melee-blows.mjs): the guard as it was set by eye afterwards. The ends of a blow that lie in the guard are carried over to it, the blow itself stays.
  const rnd = (v) => +(+r3(v)), unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
  for (const [name, W] of Object.entries(all)) {
    let N = WEAPONS[name].settled; if (!N) continue; if (N.fist) { const R = rest({ grip: gripOf('b:' + name) }, N); N = [...R.p.toArray(), ...bladeOf(R.q).toArray(), ...edgeOf(R.q).toArray()].map(rnd); } const [ca, cb] = WEAPONS[name].carry || [0.16, 0.2], Qk = (v) => bladeQ(new V3(...v.slice(3, 6)), new V3(...v.slice(6, 9))), G = W.guard.map(rnd), turn = Qk(N).multiply(Qk(G).invert()), still = new Q4(), D = N.map((x, i) => x - G[i]), same = (k) => Math.max(...G.map((x, i) => Math.abs(x - rnd(k[i + 1])))) < 0.004;
    for (const c of Object.values(W)) {
      if (!c.w) continue; const a = same(c.w[0]), b = same(c.w.at(-1));
      c.w = c.w.map(([u, ...v]) => { u = rnd(u); const k = Math.max(a ? 1 - sm(clamp(u / ca, 0, 1)) : 0, b ? 1 - sm(clamp((1 - u) / cb, 0, 1)) : 0); if (k <= 0) return [u, ...v]; const p = v.slice(0, 3).map((x, i) => rnd(x) + D[i] * k), q0 = still.clone().slerp(turn, k).multiply(Qk(v)), F = { p: new V3(...p), b: bladeOf(q0), wb: 4, lead: 0, slide: 0, hold: 0, lim: 0.8 }, q = k < 1 && WEAPONS[name].settled.fist ? refine((x) => local({ grip: gripOf('b:' + name) }, F, x) + 1.6 * x.angleTo(q0) ** 2, q0, 0.08)[0] : q0; return [u, ...p, ...bladeOf(q).toArray(), ...edgeOf(q).toArray()]; });
    }
    W.guard = N;
  }
  const str = (v) => (Array.isArray(v) ? '[' + v.map(str).join(', ') + ']' : typeof v === 'number' ? r3(v) : JSON.stringify(v));
  let s = '// Generated by tools/melee-plan.mjs from tools/melee-blows.mjs — the blows of the melee weapons, frame by frame. Do not edit by hand.\n// w: [t, x, y, z, blade direction, edge direction] in view space; the other tracks are explained in melee-motion.js\nexport const BLOWS = {\n';
  for (const [name, W] of Object.entries(all)) { s += `  ${name}: {\n`; for (const [id, c] of Object.entries(W)) s += Array.isArray(c) ? `    ${id}: ${str(c)},\n` : `    ${id}: { ${Object.entries(c).map(([k, v]) => `${k}: ${str(v)}`).join(', ')} },\n`; s += '  },\n'; }
  fs.writeFileSync(OUT, s + '};\n'); console.log((s.length / 1024).toFixed(1) + ' kB');
}
