// Reloading a revolver (weapons.js reloadPose moves the gun, gun-hands.js the hands; both read the same timeline from here).
// m = 0…1 of the reload. The sounds of player.js fall on .20 (brass out), .62 (rounds in) and .85 (shut):
//   .03 latch · .08-.16 the cylinder swings out on its yoke · .19-.23 muzzle up, the rod is struck, the cases fall
//   .30-.52 muzzle down, a full speedloader comes from the belt · .56-.62 six rounds in · .65 knob turned, the empty loader drops · .77-.84 shut
// Guns whose file has the nodes mag_crane / mag_rod / mag_case / mag_lead (tools/guns/nframe.py) do all of it; a gun with a loading
// gate (NO yoke: revolver_bhawk) keeps its cylinder in the frame and takes six single rounds from the right.
import * as THREE from 'three';
import { seg, sample } from './motion.js';
import { handQ } from './arm-rig.js';
import { sharedGeometry } from './weapon-models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), SWING = 95 * Math.PI / 180, STROKE = 0.020;
//                 m     x       y      z      rx     ry     rz        (added to the hip pose; rx+ muzzle up, ry+ muzzle left, rz+ top to the left)
export const POSE = [[0, 0, 0, 0, 0, 0, 0], [0.09, -0.080, 0.060, 0.000, 0.12, 0.22, -0.10], [0.155, -0.110, 0.072, 0.000, 0.36, 0.36, 0.10], [0.200, -0.125, 0.066, 0.000, 0.70, 0.40, 0.33],
  [0.275, -0.125, 0.070, 0.000, 0.74, 0.40, 0.35], [0.390, -0.135, 0.085, 0.030, 0.38, 0.33, 0.12], [0.700, -0.135, 0.085, 0.030, 0.38, 0.33, 0.12],
  [0.790, -0.100, 0.080, 0.000, 0.04, 0.22, -0.18], [0.870, -0.050, 0.050, 0.000, 0.08, 0.12, -0.04], [1, 0, 0, 0, 0, 0, 0]];
// the loader, on the axis of the cylinder: aside, below, behind (m)
const LOADER = [[0.38, -0.060, -0.260, 0.130], [0.50, -0.004, -0.010, 0.066], [0.555, 0, 0, 0.056], [0.612, 0, 0, 0], [0.665, 0, 0, 0], [0.705, -0.002, -0.004, 0.034], [0.80, -0.060, -0.300, 0.110]];
const _p = [], _a = V(0, 0, 0), _b = V(0, 0, 0), _s = V(1, 1, 1), _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), Z = V(0, 0, 1);

/** Out of the gun file: the yoke, and the parts that hang on the cylinder. Called while the gun is built. */
export function revolverParts(G, take) {
  const gate = take('gate'); if (gate) { G.group.add(gate); G.gate = gate; }
  const c = take('mag_crane'); if (!c) return;
  G.group.add(c); const n = (k) => G.cyl.getObjectByName(k), O = G.rev = { crane: c, rod: n('mag_rod'), cases: n('mag_case'), leads: n('mag_lead'), hinge: c.position.clone(), base: G.mag.position.clone(), t: 0 };
  for (const k of ['rod', 'cases', 'leads']) if (O[k]) O[k].userData.z = O[k].position.z;
}

let LOADER_GEO = null;
/** Six rounds of the gun's own model in a loader, as a child of the cylinder: at z = 0 they fill the chambers. */
function loaderOf(G) {
  const O = G.rev; if (O.loader) return O.loader;
  if (!LOADER_GEO) {
    const turn = (P, n) => { const g = new THREE.LatheGeometry(P.map(([r, z]) => new THREE.Vector2(r, z)), n); g.rotateX(Math.PI / 2); sharedGeometry.add(g); return g; };
    const body = turn([[0, 0.0236], [0.0188, 0.0236], [0.0196, 0.0244], [0.0196, 0.0300], [0.0184, 0.0312], [0.0112, 0.0316], [0.0100, 0.0330], [0, 0.0330]], 36);
    const knob = turn([[0, 0.0330], [0.0062, 0.0330], [0.0062, 0.0372], [0.0082, 0.0380], [0.0086, 0.0388], [0.0086, 0.0492], [0.0078, 0.0502], [0, 0.0504]], 12);      // twelve flats for the fingers
    const M = (o) => new THREE.MeshStandardMaterial(o); LOADER_GEO = [[body, M({ color: '#17181a', roughness: 0.62 })], [knob, M({ color: '#5c5e60', metalness: 0.9, roughness: 0.42, flatShading: true })]];
  }
  const L = O.loader = new THREE.Group(), R = O.fresh = new THREE.Group(); for (const s of [O.cases, O.leads]) if (s) { const c = s.clone(true); c.position.z = s.userData.z; R.add(c); c.visible = true; }
  L.add(R); O.knob = new THREE.Group(); LOADER_GEO.forEach(([g, m], i) => (i ? O.knob : L).add(new THREE.Mesh(g, m))); L.add(O.knob); L.visible = false; G.cyl.add(L); return L;
}

const sector = (x, y) => ((Math.round((Math.atan2(y, x) - Math.PI / 2) / (Math.PI / 3)) % 6) + 6) % 6;
/** The file has the six cases (and the six bullets) as one mesh: its triangles are put in order, chamber by chamber, so that any number of them can be drawn. cut[n] = where chamber n begins. */
function sorted(node) {
  if (!node || node.userData.sorted) return; node.userData.sorted = true; node.updateMatrixWorld(true); const inv = node.matrixWorld.clone().invert(), m = new THREE.Matrix4(), p = V(0, 0, 0);
  node.traverse((o) => {
    const I = o.isMesh && o.geometry.index; if (!I) return; m.multiplyMatrices(inv, o.matrixWorld); const P = o.geometry.attributes.position, S = [[], [], [], [], [], []];
    for (let t = 0; t < I.count; t += 3) { let x = 0, y = 0; for (let k = 0; k < 3; k++) { p.fromBufferAttribute(P, I.getX(t + k)).applyMatrix4(m); x += p.x; y += p.y; } S[sector(x, y)].push(I.getX(t), I.getX(t + 1), I.getX(t + 2)); }
    const cut = [0]; for (const s of S) cut.push(cut[cut.length - 1] + s.length); o.geometry.setIndex(S.flat()); o.geometry.userData.cut = cut;
  });
}
/** So many rounds in the cylinder and in the loader (they share their geometry). */
function rounds(G, n) {
  const O = G.rev; n = Math.max(0, Math.min(6, n)); if (O.n === n) return; O.n = n;
  for (const s of [O.cases, O.leads]) { sorted(s); s?.traverse((o) => { const c = o.isMesh && o.geometry.userData.cut; if (c) o.geometry.setDrawRange(0, c[n]); }); }
}
const LEFT = new WeakMap(), leftIn = (it) => Math.max(LEFT.get(it) ?? 6, it?.loaded || 0);      // weapon → rounds of its last loading: chambers that stayed empty stay so until the next one

/** The cases one by one, for the fall: each takes the triangles of its chamber. */
function brassOf(G) {
  const O = G.rev; if (O.brass) return O.brass; const L = O.brass = []; if (!O.cases) return L; sorted(O.cases);
  for (let i = 0; i < 6; i++) { const g = new THREE.Group(); g.visible = false; L.push({ g, p: V(0, 0, 0), q: new THREE.Quaternion(), c: V(Math.cos(i * Math.PI / 3 + Math.PI / 2) * 0.014, Math.sin(i * Math.PI / 3 + Math.PI / 2) * 0.014, 0.008) }); }
  O.cases.updateMatrixWorld(true); const inv = O.cases.matrixWorld.clone().invert(), m = new THREE.Matrix4();
  O.cases.traverse((o) => {
    const cut = o.isMesh && o.geometry.userData.cut; if (!cut) return; m.multiplyMatrices(inv, o.matrixWorld); const A = o.geometry.attributes, I = o.geometry.index;
    L.forEach((b, k) => { if (cut[k] === cut[k + 1]) return; const g = new THREE.BufferGeometry(); for (const a in A) g.setAttribute(a, A[a]); g.setIndex(I); g.setDrawRange(cut[k], cut[k + 1] - cut[k]); const c = new THREE.Mesh(g, o.material); c.frustumCulled = false; m.decompose(c.position, c.quaternion, c.scale); c.position.sub(b.c); b.g.add(c); });
  });
  return L;
}

/** How far the yoke is out, 0…1. */
export const swingOf = (m) => seg(m, 0.085, 0.165) - seg(m, 0.765, 0.835);

/** The gun during the reload. cross(a): m has just passed a. Returns the turned angles. */
export function revolverPose(vm, s, m, pos, rx, ry, rz, cross, jolt) {
  const G = vm.gun, O = G.rev, k = swingOf(m), P = sample(POSE, m, _p);
  pos.x += P[0]; pos.y += P[1]; pos.z += P[2]; rx += P[3]; ry += P[4]; rz += P[5];
  swing(G, O.k = k);
  // the rod: struck once with the palm, back by its spring
  const push = seg(m, 0.195, 0.222) - seg(m, 0.262, 0.290), rest = (n, z) => { if (O[n]) O[n].position.z = O[n].userData.z + z; };
  rest('rod', STROKE * push);
  const out = m >= 0.224, full = m >= 0.655, fired = !vm.item || (vm.item.loaded || 0) === 0; rest('cases', STROKE * (out ? 0 : push)); rest('leads', STROKE * (out ? 0 : push));
  if (O.cases) O.cases.visible = !out || full; if (O.leads) O.leads.visible = out ? full : !fired;      // struck cases have no bullet
  if (cross(0.224) && O.cases) { O.t = 0; O.falling = O.start = true; O.fell = leftIn(vm.item); }
  const had = leftIn(vm.item), now = s.reloadRounds ?? 6; rounds(G, out ? now : had); if (full && vm.item) LEFT.set(vm.item, now);
  // the loader
  const L = loaderOf(G), Q = sample(LOADER, m, _p); L.visible = m > 0.42 && m < 0.80; O.fresh.visible = !full;
  _a.set(Q[0], Q[1], 0).applyQuaternion(_q.copy(G.cyl.quaternion).premultiply(G.mag.quaternion).invert()); L.position.set(_a.x, _a.y, Q[2]); O.knob.rotation.z = 0.7 * seg(m, 0.63, 0.66);
  if (cross(0.05)) jolt(vm, 0.004, 0.03, 0.02);
  if (cross(0.165)) jolt(vm, 0.008, 0.04, 0.10);      // the yoke against its stop
  if (cross(0.205)) jolt(vm, -0.02, -0.30);            // palm on the rod
  if (cross(0.612)) jolt(vm, -0.03, 0.10);             // rounds home
  if (cross(0.835)) jolt(vm, 0.02, 0.10, -0.5);       // shut
  vm._rhRel = seg(m, 0.02, 0.05) - seg(m, 0.09, 0.15);
  return [rx, ry, rz];
}

/** Turns yoke and cylinder about the pin. */
function swing(G, k) {
  const O = G.rev, a = SWING * k; O.crane.rotation.z = a; _q.setFromAxisAngle(Z, a);
  G.mag.position.copy(O.base).sub(O.hinge).applyQuaternion(_q).add(O.hinge); G.mag.quaternion.copy(_q);
}

/** The empties leave the chambers and drop out of the picture, in the space of the camera (the gun swings away over them). Called last, when every matrix is up to date. */
export function brassFall(vm, dt) {
  const G = vm.gun, O = G.rev; if (!O.falling) return; const B = brassOf(G), M = _m; G.group.updateWorldMatrix(true, true);
  if (O.start) {
    O.start = false; _i.copy(vm.root.matrixWorld).invert();
    B.forEach((b, i) => { if (!b.g.parent) G.group.add(b.g); M.makeTranslation(b.c.x, b.c.y, b.c.z + STROKE).premultiply(O.cases.matrixWorld).premultiply(_i).decompose(b.p, b.q, _s); b.v = V(0, 0, 1).applyQuaternion(b.q).multiplyScalar(0.34 + 0.025 * ((i * 7) % 5)); b.v.x += ((i * 5) % 6 - 2.5) * 0.035; b.w = V(2.2 + (i * 3) % 4, ((i * 5) % 7) - 3, 1.5); b.late = 0.012 * ((i * 4) % 6); });
  }
  O.t += dt; _i.copy(G.group.matrixWorld).invert().multiply(vm.root.matrixWorld);
  B.forEach((b, i) => {
    const t = Math.max(0, O.t - b.late); b.g.visible = t < 0.55 && i < O.fell; _a.copy(b.w).multiplyScalar(t); _s.set(1, 1, 1);
    _b.copy(b.p).addScaledVector(b.v, t); _b.y -= 4.4 * t * t; M.compose(_b, _q.setFromEuler(_e.set(_a.x, _a.y, _a.z)).premultiply(b.q), _s).premultiply(_i).decompose(b.g.position, b.g.quaternion, b.g.scale);
  });
  if (O.t > 0.7) stopFall(G);
}
function stopFall(G) { const O = G.rev; O.falling = O.start = false; for (const b of O.brass || []) b.g.visible = false; }

/** Not reloading: everything where it belongs (also when a reload was broken off). */
export function revolverRest(vm, dt) {
  const G = vm.gun, O = G.rev; if (G.gate) G.gate.rotation.z = 0; if (!O) return; swing(G, O.k = Math.max(0, (O.k || 0) - (dt || 0.016) * 7));
  for (const n of ['rod', 'cases', 'leads']) if (O[n]) O[n].position.z = O[n].userData.z;
  if (O.cases) O.cases.visible = true; if (O.leads) O.leads.visible = !vm.item || (vm.item.loaded || 0) > 0;
  if (O.cases) rounds(G, leftIn(vm.item));
  if (O.loader) O.loader.visible = false; if (O.falling) stopFall(G);
}

// ---------------------------------------------------------------- loading gate: muzzle up, six rounds from below, one after another
export const GATE = [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.10, 0.08, 0, 0.55, 0, 0.20], [0.24, -0.12, 0.08, 0, 0.75, -0.10, 0.20], [0.80, -0.12, 0.08, 0, 0.75, -0.10, 0.20], [0.90, -0.045, 0.045, 0, 0.14, 0, 0.06], [1, 0, 0, 0, 0, 0, 0]];
export const GATE_FROM = 0.20, GATE_TO = 0.80, GATE_AT = V(0.0137, 0.0506, 0.006);
/** Which round is under way and how far: [0…5, 0…1]. */
export const gateStep = (m) => { const u = Math.min(5.999, Math.max(0, (m - GATE_FROM) / (GATE_TO - GATE_FROM) * 6)); return [Math.floor(u), u - Math.floor(u)]; };
export function gatePose(vm, s, m, pos, rx, ry, rz, cross, jolt) {
  const G = vm.gun, P = sample(GATE, m, _p), [i, f] = gateStep(m); pos.x += P[0]; pos.y += P[1]; pos.z += P[2]; rx += P[3]; ry += P[4]; rz += P[5];
  // half cock: a chamber stands behind the gate; a sixth of a turn after every round
  const k = seg(m, 0.15, 0.19) - seg(m, 0.83, 0.87); G.mag.position.copy(vm.magBase); G.mag.rotation.set(vm.magRotX, 0, -0.33 * k + (m > GATE_FROM && m < GATE_TO ? (i + seg(f, 0.78, 0.98)) * Math.PI / 3 : 0));
  if (G.gate) G.gate.rotation.z = -2.0 * (seg(m, 0.12, 0.16) - seg(m, 0.835, 0.865));
  for (let j = 0; j < 6; j++) if (cross(GATE_FROM + (j + 0.62) / 6 * (GATE_TO - GATE_FROM))) jolt(vm, 0.004, -0.05, -0.05);
  vm._rhRel = 0; return [rx, ry, rz];
}

// ---------------------------------------------------------------- the left hand
export const HAND = {      // place of the wrist from the middle of the cylinder (m, gun space), direction of the fingers, of the palm
  open: [-0.070, -0.050, 0.078, 0.30, 0.30, -0.90, 0.90, 0.30, 0.20], slap: [-0.056, -0.036, -0.082, 0.70, 0.55, 0.30, 0.20, -0.10, 0.97], shut: [-0.078, -0.045, 0.070, 0.30, 0.25, -0.92, 0.95, 0.10, 0.20], load: [0.40, 0.70, -0.60, 0.80, 0.0, 0.55], gate: [0.60, 0.62, -0.50, 0.75, -0.30, 0.55] };
export const ELBOW = { slap: V(-0.12, -0.06, 0), load: V(-0.05, -0.10, 0.02) };
const _h = { p: V(0, 0, 0), q: new THREE.Quaternion() }, _g = new THREE.Matrix4(), PINCH = V(0.012, -0.010, -0.075);
const at = (G, [x, y, z, ...d], dz = 0) => { _h.p.set(x, y, z + dz).add(G.mag.position); handQ(...d, true, _h.q); return _h; };
const _lq = new THREE.Quaternion(), _el = V(0, 0, 0);
/** Both kinds of revolver. Returns [what the hand carries, how the elbow is moved, view space]. */
export function revolverLeft(vm, m, L, H, { rest, pouch }) {
  const G = vm.gun, O = G.rev; _g.copy(G.group.matrixWorld).invert().multiply(vm.root.matrixWorld);
  const pinched = (p, d = HAND.load) => { _h.q.setFromRotationMatrix(_g).multiply(handQ(...d, true, _lq)); _h.p.copy(p).sub(_b.copy(vm._pinchAt || PINCH).applyQuaternion(_h.q)); return _h; };
  if (!O) {      // single rounds from the palm to the gate
    const [i, f] = gateStep(m), k = seg(m, 0.08, 0.20) - seg(m, 0.82, 0.95), go = seg(f, 0.18, 0.55), back = seg(f, 0.66, 1); L.mix(rest, 0, H.l.f);
    _a.copy(GATE_AT); _a.x += 0.030 * (1 - go + back); _a.y += 0.030 * (1 - go + back); _a.z += 0.075 * (1 - go + back) + 0.018 * (1 - seg(f, 0.45, 0.62));
    L.mix(pinched(_a, HAND.gate), k, 'pinch'); vm._roundQ = null; return [m > 0.14 && m < GATE_TO && f < 0.62 && i < 6 ? 'single' : null, _el.copy(ELBOW.load).multiplyScalar(k)];
  }
  L.mix(at(G, HAND.open), seg(m, 0.02, 0.10), 'relaxed');                         // fingers on the cylinder: it comes out with them
  const dz = STROKE * (seg(m, 0.195, 0.222) - seg(m, 0.262, 0.290));
  L.mix(at(G, HAND.slap, dz), seg(m, 0.135, 0.190), 'open');                       // over the rod, and down on it
  const away = seg(m, 0.285, 0.365), arc = Math.sin(Math.PI * away) * (away < 1 ? 1 : 0); L.mix(pouch(), away, 'pinch').nudge(-0.075 * arc, 0.02 * arc, -0.03 * arc);      // to the belt round the cylinder, not across it
  if (m > 0.36) { const Q = sample(LOADER, Math.min(m, 0.668), _p); _a.set(Q[0], Q[1], Q[2] + 0.044 + 0.030 * seg(m, 0.668, 0.70)).add(G.mag.position); L.mix(pinched(_a), seg(m, 0.365, 0.425), 'pinch', 1).mix(null, 0, 'open', 0.6 * seg(m, 0.662, 0.69)); }
  L.mix(at(G, HAND.shut), seg(m, 0.695, 0.765), 'relaxed');                        // palm against the cylinder: shut
  L.mix(rest, seg(m, 0.845, 0.95), H.l.f);
  const a = seg(m, 0.13, 0.19) - seg(m, 0.29, 0.38), b = seg(m, 0.40, 0.52) - seg(m, 0.74, 0.86); _el.copy(ELBOW.slap).multiplyScalar(a).addScaledVector(ELBOW.load, b);
  return [null, _el];
}
