// ============================================================
// GREYZONE — people: work with both hands, for people without a weapon (the five traders of the hideout).
// The left hand holds a thing (bone 'gun'), the right one a tool (bone 'mag') that moves over it. The thing is placed in front
// of the chest, the tool on the thing, the hands on what they hold, the arms follow (Pose.reach). Chest space: +x left, +y up, +z forward.
// Parts: tools/chars/gear3.mjs g_*. Hands are measured as [along the fingers, towards the index finger, out of the palm] in metres.
// ============================================================
import * as THREE from 'three';
import { DATA } from './assets.js';
import { B } from './rig.js';
import { HAND } from './hands.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, PI = Math.PI, v = (x, y, z) => new V3(x, y, z), n = (x, y, z) => new V3(x, y, z).normalize();
const sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, noise = (t, k) => Math.sin(t * 1.7 + k) * 0.6 + Math.sin(t * 3.1 + k * 2.3) * 0.4;
const _m = new THREE.Matrix4(), _x = new V3(), _y = new V3(), _z = new V3(), _q = new Q4();
/** Rotation whose x axis is a and whose y axis lies as near to b as possible. */
const frame = (q, a, b) => { _x.copy(a).normalize(); _y.copy(b).addScaledVector(_x, -b.dot(_x)).normalize(); _z.crossVectors(_x, _y); return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); };
/** Ways to hold: point of the hand that touches, two directions of the hand. */
const GRIP = {
  pen: { at: [0.088, 0.024, 0.072], a: [-0.74, 0.40, -0.54], b: [0, 0, 1], hand: 'pen' },          // a: from the tip of the tool to its end
  palm: { at: [0.080, 0, 0.040], a: [0, 0, 1], b: [1, 0, 0], hand: 'board' },                      // flat on something. a: out of the palm, b: along the fingers
  cup: { at: [0.095, 0.004, 0.052], a: [0, 0, 1], b: [1, 0, 0], hand: 'relax' },                   // something small lies in the hollow of the fingers
  vial: { at: [0.089, 0.023, 0.075], a: [0.25, 0.95, 0.15], b: [0, 0, 1], hand: 'vial' },          // a: axis of the vial
  tap: { at: [0.160, 0.024, 0.043], a: [1, 0, -0.12], b: [0, 0, 1], hand: 'safe' },                // tip of the index finger. a: where it points
  tips: { at: [0.170, 0.006, 0.004], a: [1, 0, 0], b: [0, 0, 1] },                                  // free in the air. a: along the fingers, b: where the palm looks. Tips of two fingers
  index: { at: [0.172, 0.024, 0.004], a: [1, 0, 0], b: [0, 0, 1] },                                 // ... tip of the index finger
  hand: { at: [0.080, 0, 0.020], a: [1, 0, 0], b: [0, 0, 1] },                                      // ... middle of the hand
};
/** Stroke by stroke over the lines of a page; now and then the hand rests. */
function line(t, o) { const L = 6.2, k = t % L, row = Math.floor(t / L) % 6, y = 0.075 - row * 0.026, u = Math.min(1, k / 4.6), back = sm((k - 4.7) / 1.1), x = mix(-0.070, 0.062, u * (1 - back)), w = k < 4.6 ? 1 : 0; o.p.set(x + w * 0.0032 * Math.sin(t * 27), y + w * 0.0048 * Math.sin(t * 31 + 1.3 * Math.sin(t * 5)), 0.0035 + (k > 4.6 ? 0.018 * Math.sin(PI * Math.min(1, (k - 4.6) / 1.5)) : 0.0012 * (1 + Math.sin(t * 13)))); }
/**
 * at: thing from the chest bone · up, face: its y and z axis · look: how far the head is bent over it (radians), turn: to the side
 * left / right: grip, at, a, b (left in chest space, right in the space `tool` gives) · tool(t, o): fills o.p, o.a, o.b and o.q (tool: z axis = o.a)
 */
export const WORK = {
  /** 灰鷺: writes down what is in stock. */
  write: { at: v(0.050, -0.110, 0.300), up: n(0.06, 0.60, 0.80), face: n(-0.05, 0.80, -0.60), look: 0.50, turn: 0.10, thing: ['g_clip'], tool: ['g_pen'],
    left: { grip: 'palm', at: v(-0.082, -0.035, -0.017), a: v(0, 0, 1), b: v(1, 0.12, 0) }, right: { grip: 'pen', at: 0.030 }, move(t, o) { line(t, o); o.a.set(0.46, -0.44, 0.77); o.b.set(-0.62, 0.30, -0.72); } },
  /** 岩燕: rubs a helmet clean, turns it, goes on. */
  polish: { at: v(0.030, -0.050, 0.315), up: n(-0.26, 0.82, -0.10), face: n(0.86, 0.22, 0.30), look: 0.46, turn: 0.04, thing: ['g_helm'], tool: ['g_rag'], spin: (t) => 0.55 * Math.sin(t * 0.21) + 0.25 * Math.sin(t * 0.37 + 1),
    left: { grip: 'palm', chest: true, at: v(0, 0.060, 0), a: v(-0.22, 0.90, 0.10), b: v(-0.80, -0.10, 0.60) }, right: { grip: 'palm', at: 0, hand: 'cloth' }, chestTool: true,
    move(t, o) { const w = t * 6.4, r = 0.24 + 0.10 * Math.sin(t * 0.6), a = -0.95 + 0.45 * Math.sin(t * 0.33) + r * Math.cos(w), e = 0.86 + 0.18 * Math.sin(t * 0.27 + 2) + r * Math.sin(w), c = Math.cos(e); o.b.set(Math.sin(a) * c, Math.sin(e), -Math.cos(a) * c * 0.35 + 0.10).normalize(); o.p.copy(o.b).multiplyScalar(0.137); o.a.copy(o.b).negate(); o.b.set(0.80, 0.05, 0.60); } },
  /** 白樺: draws medicine into a syringe, holds it against the light. */
  dose: { at: v(0.045, -0.030, 0.222), up: n(0.05, 1, 0.05), face: n(0, 0, -1), look: 0.26, turn: 0, thing: ['g_vial'], tool: ['g_syr'],
    left: { grip: 'vial', chest: true, at: v(0, 0.012, 0), a: v(-0.30, 0.95, 0.10), b: v(-0.55, 0.05, -0.83) }, right: { grip: 'pen', at: 0.062 }, chestTool: true,
    move(t, o) { const k = t % 11, up = sm((k - 5.6) / 1.1) * sm((10.6 - k) / 1.0); o.p.set(mix(0, -0.115, up), mix(-0.034, 0.120, up), mix(0, 0.020, up)); o.p.y += 0.0015 * Math.sin(t * 7) * up; o.a.set(mix(-0.12, -0.05, up), -1, mix(0.05, -0.12, up)); o.b.set(0.80, 0.16, -0.45); } },
  /** 鴉: looks at a watch through a lens. */
  inspect: { at: v(0.040, 0.000, 0.262), up: n(0.10, 0.45, 0.88), face: n(-0.08, 0.86, -0.46), look: 0.42, turn: 0.06, thing: ['g_watch'], tool: ['g_lens'],
    left: { grip: 'cup', chest: true, at: v(0, -0.004, 0), a: v(-0.10, 0.90, -0.36), b: v(-0.80, 0.10, 0.58) }, right: { grip: 'pen', at: 0.072 }, chestTool: true,
    move(t, o) { const k = sm(Math.sin(t * 0.5) * 2); o.p.set(-0.006 + 0.010 * noise(t * 0.5, 1), 0.085 + 0.022 * k + 0.004 * noise(t, 2), -0.040 + 0.008 * noise(t * 0.6, 3)); o.a.set(-0.80, -0.36, -0.10); o.b.set(0.42, -0.62, 0.50); } },
  /** 夜鷹: reads and taps on a tablet. */
  tablet: { at: v(0.040, -0.075, 0.300), up: n(0.05, 0.64, 0.77), face: n(-0.05, 0.77, -0.64), look: 0.44, turn: 0.06, thing: ['g_tab', 'g_tabg'], tool: [],
    left: { grip: 'palm', at: v(-0.080, -0.020, -0.024), a: v(0, 0, 1), b: v(1, 0.15, 0) }, right: { grip: 'tap', at: 0 },
    move(t, o) { const k = t % 7.5, i = Math.floor(t / 7.5), hit = (c) => Math.exp(-(((k - c) / 0.10) ** 2)), swipe = sm((k - 4.2) / 0.45) * sm((5.4 - k) / 0.4), rest = sm((k - 5.6) / 0.5) * sm((7.5 - k) / 0.6), x = mix(0.02, 0.055, Math.abs(Math.sin(i * 2.1))) - 0.075 * swipe * (k > 4.2 && k < 5.4 ? sm((k - 4.2) / 0.9) : 0), y = 0.020 + 0.034 * Math.sin(i * 1.3 + Math.floor(k / 1.1)); o.p.set(x, y, 0.024 - 0.018 * Math.max(hit(0.8), hit(1.25), hit(2.4), hit(3.1), swipe * 0.95) + 0.035 * rest); o.a.set(-0.38, 0.40, -0.83); o.b.set(-0.60, -0.10, -0.55); } },
};
/**
 * Greetings, everybody has an own one. The right hand leaves the work together with what it holds (s.over = { greet: true, t }).
 * keys: [second, point, a, b], measured from the middle of the head or from the chest bone; with a grip they place the hand, without one the tool
 * lift: shoulder (radians) · nod, tilt, bow: [second, radians] for the head and the upper body · wait: so long the eyes stay on the work
 */
export const GREET = {
  /** 灰鷺: two fingers to the brim of the cap and off again. */
  write: { leave: true, dur: 1.85, in: 0.44, out: 0.60, space: 'head', grip: 'tips', hand: 'two', lift: 0.16, pole: v(-1, -0.50, 0.15), nod: [[0.30, 0], [0.55, 0.10], [0.95, 0.10], [1.20, -0.03], [1.7, 0]], tilt: [[0.2, 0], [0.5, -0.05], [1.0, -0.05], [1.4, 0]],
    keys: [[0.44, v(-0.084, 0.034, 0.102), v(0.66, 0.72, -0.18), v(0.55, -0.62, -0.30)], [0.92, v(-0.084, 0.036, 0.102), v(0.66, 0.72, -0.18), v(0.55, -0.62, -0.30)], [1.16, v(-0.150, 0.075, 0.215), v(0.36, 0.80, 0.42), v(0.52, -0.60, 0.50)]] },
  /** 岩燕: a small wave at the height of the shoulder, the rag still in the hand. */
  polish: { dur: 1.75, in: 0.40, out: 0.55, space: 'chest', grip: 'hand', lift: 0.05, pole: v(-0.60, -1, -0.25), nod: [[0.25, 0], [0.5, 0.12], [0.8, 0.02], [1.4, 0]], tilt: [[0.2, 0], [0.6, 0.07], [1.2, 0.07], [1.6, 0]],
    keys: [[0.36, v(-0.305, 0.150, 0.235), v(-0.30, 0.94, 0.14), v(0.22, -0.08, 0.97)], [0.58, v(-0.245, 0.158, 0.245), v(0.14, 0.97, 0.16), v(0.22, -0.10, 0.97)], [0.80, v(-0.305, 0.150, 0.235), v(-0.28, 0.94, 0.14), v(0.22, -0.08, 0.97)], [1.02, v(-0.250, 0.156, 0.245), v(0.10, 0.97, 0.16), v(0.22, -0.10, 0.97)]] },
  /** 白樺: a small bow, the needle out of the way. */
  dose: { dur: 1.70, in: 0.40, out: 0.60, space: 'chest', lift: 0, pole: v(-0.70, -1, -0.30), bow: [[0.16, 0], [0.58, 0.36], [0.86, 0.36], [1.45, 0]], nod: [[0.10, 0], [0.50, 0.34], [0.88, 0.34], [1.35, 0]],
    keys: [[0.40, v(-0.175, 0.020, 0.235), v(-0.10, -1, -0.05), v(0.80, 0.10, -0.45)]] },
  /** 鴉: looks at the visitor through the lens. */
  inspect: { dur: 2.05, in: 0.46, out: 0.60, space: 'head', lift: 0.04, pole: v(-0.75, -1, -0.10), tilt: [[0.25, 0], [0.6, -0.09], [1.15, -0.09], [1.5, 0.03], [1.9, 0]], nod: [[0.25, 0], [0.6, 0.05], [1.1, 0.05], [1.35, -0.04], [1.8, 0]],
    keys: [[0.46, v(-0.036, 0.006, 0.150), v(-0.50, -0.78, -0.363), v(0.86, -0.453, -0.211)], [1.05, v(-0.036, 0.006, 0.140), v(-0.50, -0.78, -0.363), v(0.86, -0.453, -0.211)], [1.35, v(-0.160, -0.075, 0.235), v(-0.42, -0.84, -0.32), v(0.88, -0.40, -0.10)]] },
  /** 夜鷹: one finger up without taking the eyes off the screen, only then a nod. */
  tablet: { dur: 1.95, in: 0.38, out: 0.55, space: 'chest', grip: 'index', hand: 'one', lift: 0.03, pole: v(-0.55, -1, -0.20), wait: 0.80, nod: [[1.05, 0], [1.28, 0.17], [1.62, 0]],
    keys: [[0.38, v(-0.185, 0.225, 0.270), v(0.08, 0.98, 0.16), v(0.42, -0.10, 0.90)], [0.85, v(-0.185, 0.235, 0.270), v(0.05, 0.98, 0.14), v(0.42, -0.10, 0.90)], [1.15, v(-0.190, 0.205, 0.300), v(0.04, 0.90, 0.42), v(0.42, -0.28, 0.80)]] },
};
const track = (K, t) => { if (!K || !(t > K[0][0])) return 0; let i = 0; while (i < K.length - 1 && t >= K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; return b ? mix(a[1], b[1], sm((t - a[0]) / (b[0] - a[0]))) : a[1]; };
/** What head and upper body do in a greeting (t: its second, undefined: none) → s. */
export function greetBody(name, t, s) { const G = GREET[name]; s.nod = track(G.nod, t); s.tilt = track(G.tilt, t); s.bow = track(G.bow, t); return s; }
/** Hand (rest axes) on a point: touch = world point, a and b = world directions for the two directions of the grip. */
function put(h, side, g, touch, a, b, T, Q) {
  const H = DATA.J.hands[side], ax = (H.ax ||= [new V3(...H.along), new V3(...H.across), new V3(...H.palm)]), sum = (o, c) => o.set(0, 0, 0).addScaledVector(ax[0], c[0]).addScaledVector(ax[1], c[1]).addScaledVector(ax[2], c[2]); void h;
  const k = (g[side] ||= { inv: frame(new Q4(), sum(new V3(), g.a), sum(new V3(), g.b)).invert(), at: sum(new V3(), g.at) }); frame(Q, a, b).multiply(k.inv); return T.copy(k.at).applyQuaternion(Q).negate().add(touch);
}
const _g0 = new V3(), _g1 = new V3(), _gq = new Q4(), _gr = new Q4(), _ga = new V3(), _gb = new V3(), _gc = new V3();
/** Right hand of a greeting at second t → _g0, _gq. */
function greetHand(R, W, G, t, HR) {
  const head = G.space === 'head', q = R.D[head ? 5 : 3], g = G.grip ? GRIP[G.grip] : GRIP[W.right.grip], K = G.keys; let i = 0; while (i < K.length - 1 && t >= K[i + 1][0]) i++;
  const one = (k, T, Q) => { _ga.copy(k[2]).normalize(); _gb.copy(k[3]); _gc.copy(k[1]); if (head) { _gc.y += 1.655 - R.b[5].y; _gc.z += -0.002 - R.b[5].z; } if (!G.grip) _gc.addScaledVector(_ga, W.right.at); put(HR, 'r', g, _gc.applyQuaternion(q).add(R.P[head ? 5 : 3]), _ga.applyQuaternion(q), _gb.applyQuaternion(q), T, Q); };
  one(K[i], _g0, _gq); if (i < K.length - 1 && t > K[i][0]) { const u = sm((t - K[i][0]) / (K[i + 1][0] - K[i][0])); one(K[i + 1], _g1, _gr); _g0.lerp(_g1, u); _gq.slerp(_gr, u); }
}
const _o = { p: new V3(), a: new V3(), b: new V3(), q: new Q4() }, _oq = new Q4(), _op = new V3(), _tp = new V3(), _tq = new Q4(), _a = new V3(), _b = new V3(), _c = new V3(), _pl = new V3();
/** Arms of a person at work. pose: Pose · s.work = { name, look 0..1 (a visitor is there: slower, hands lower) } · s.over: a gesture of the right hand is played (a clip, or the greeting). Called between the shoulders and the fingers. */
export function atWork(pose, dt, s) {
  const W = WORK[s.work.name], R = pose.rig, { D, P } = R, w = (pose._work ||= { t: Math.random() * 30, l: 1, r: 1, look: 0, hands: {}, rq: new Q4(), rp: new V3() }), [HL, HR] = pose.H, damp = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt));
  w.look = damp(w.look, s.work.look || 0, 4); w.t += dt * (1 - 0.86 * w.look) * (s.over ? 0 : 1); w.r = damp(w.r, s.over && !s.over.greet ? 0 : 1, 5); const t = w.t, q3 = D[3], p3 = P[3];
  // the thing
  frame(_oq, _a.crossVectors(W.up, W.face), W.up); if (W.spin) _oq.multiply(_q.setFromAxisAngle(_y.set(0, 1, 0), W.spin(t))); _oq.premultiply(q3); _op.copy(W.at); _op.y -= 0.045 * w.look; _op.z -= 0.015 * w.look; _op.y += 0.0022 * Math.sin(pose.idleT * 1.55); _op.applyQuaternion(q3).add(p3);
  const L = W.left, gl = GRIP[L.grip], lq = L.chest ? q3 : _oq; put(HL, 'l', gl, _c.copy(L.at).applyQuaternion(_oq).add(_op), _a.copy(L.a).applyQuaternion(lq), _b.copy(L.b).applyQuaternion(lq), HL.T, HL.Q); HL.pole.set(0.62, -1, -0.42);
  // the tool, then the hand on it
  W.move(t, _o); const tq = W.chestTool ? q3 : _oq, gr = GRIP[W.right.grip]; _tp.copy(_o.p); if (w.look > 0.01) { _tp.y -= 0.02 * w.look; _tp.z += (W.chestTool ? -0.02 : 0.03) * w.look; } _tp.applyQuaternion(tq).add(_op); _a.copy(_o.a).normalize().applyQuaternion(tq); _b.copy(_o.b).normalize().applyQuaternion(tq); _c.copy(_tp).addScaledVector(_a, W.right.at); put(HR, 'r', gr, _c, _a, _b, HR.T, HR.Q); HR.pole.set(-0.62, -1, -0.42);
  frame(_tq, _b, _x.crossVectors(_a, _b)); _tq.copy(_tq.setFromRotationMatrix(_m.makeBasis(_x.crossVectors(_y.copy(_b).addScaledVector(_a, -_b.dot(_a)).normalize(), _a), _y, _a)));   // tool: z = its axis, y = towards the palm side
  w.rq.copy(HR.Q).invert().multiply(_tq); w.rp.copy(_tp).sub(HR.T).applyQuaternion(_q.copy(HR.Q).invert());
  // the greeting: the hand goes up in front of the body, not through it
  const G = s.over?.greet ? GREET[s.work.name] : null, k = G ? sm(s.over.t / G.in) * sm((G.dur - s.over.t) / G.out) : 0;
  if (k > 0) { if (G.lift) { R.L[B.rClav].multiply(_q.setFromAxisAngle(_y.set(0, 0, 1), -G.lift * k)); R.fk(B.rClav, B.rHand + 1); } greetHand(R, W, G, s.over.t, HR); HR.T.lerp(_g0, k); HR.T.add(_a.set(-0.25, 0, 1).applyQuaternion(q3).multiplyScalar(0.055 * Math.sin(PI * k))); HR.Q.slerp(_gq, k); HR.pole.lerp(G.pole, k); }
  // a gesture takes the right arm away for a moment, the tool stays in the hand
  if (w.r < 0.999) { const u = B.rUp, h = u + 2; _pl.copy(P[u + 1]).addScaledVector(_y.copy(P[u]).add(P[h]), -0.5).normalize(); HR.T.lerp(P[h], 1 - w.r); HR.Q.slerp(D[h], 1 - w.r); HR.pole.normalize().lerp(_pl, 1 - w.r); }
  pose.reach(HL, true); pose.reach(HR, false); D[B.gun].copy(_oq); P[B.gun].copy(_op); D[B.mag].copy(D[B.rHand]).multiply(w.rq); P[B.mag].copy(w.rp).applyQuaternion(D[B.rHand]).add(P[B.rHand]);
  if (k > 0 && G.leave) { const m = sm(k * 2.2); _a.set(0.94, -0.30, 0.02).applyQuaternion(_oq).normalize(); _b.set(0, 0, 1).applyQuaternion(_oq); _x.crossVectors(_b, _a).normalize(); _y.crossVectors(_a, _x); _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _a)); D[B.mag].copy(_tq).slerp(_q, m); P[B.mag].copy(_tp).addScaledVector(_y, 0.004 * m); }   // the pen stays on the board
  w.hands.l = HAND[gl.hand]; w.hands.r = HAND[(k > 0.3 && G.hand) || W.right.hand || gr.hand]; return w.hands;
}
