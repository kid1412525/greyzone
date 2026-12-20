// Procedural sight / optic attachment models (weapons.js mountModMeshes → buildSightModel).
// Built in the sight group's space: origin = rail top under the optic centre, +Y up, barrel toward -Z.
// The eye line (G.sightY - rail: red dot / holo 0.032, prism 0.054, scopes 0.045) and the dot meshes are
// owned by weapons.js and never move; these builders only dress the housings around them, keeping the old
// envelopes (tube / bell radii, lengths, ring positions, see-through windows) so ADS alignment is unchanged.
// Every part is merged into one mesh per material (≈6–10 draw calls per optic) with shared materials.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from './utils.js';

const PI = Math.PI;

// ---------------- materials (shared by every optic) ----------------
let SM = null;
function smats() {
  if (SM) return SM;
  // diamond knurl (turret caps / battery caps): bump only, tiles around the cylinder side
  const knurl = canvasTexture(64, (c, w) => {
    c.fillStyle = '#9a9a9a'; c.fillRect(0, 0, w, w);
    c.strokeStyle = '#3a3a3a'; c.lineWidth = 3;
    for (let i = -w; i <= w * 2; i += 16) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + w, w); c.stroke();
      c.beginPath(); c.moveTo(i + w, 0); c.lineTo(i, w); c.stroke();
    }
  }, { srgb: false });
  knurl.repeat.set(10, 1);
  // anodised finish: faint mottling in the roughness channel so big tubes don't read as flat plastic
  const anod = canvasTexture(128, (c, w) => {
    c.fillStyle = '#8a8a8a'; c.fillRect(0, 0, w, w);
    for (let i = 0; i < 900; i++) {
      const v = 110 + Math.random() * 60; c.fillStyle = `rgba(${v},${v},${v},0.35)`;
      c.fillRect(Math.random() * w, Math.random() * w, 1 + Math.random() * 3, 1);
    }
  }, { srgb: false });
  anod.repeat.set(2, 2);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  SM = {
    body: std({ color: '#25282c', metalness: 0.62, roughness: 0.4, roughnessMap: anod }),          // black hard-anodised aluminium
    dark: std({ color: '#141518', metalness: 0.55, roughness: 0.46, roughnessMap: anod }),         // premium deep-black finish
    tube2: std({ color: '#393c41', metalness: 0.72, roughness: 0.34 }),                            // mount steel / screws
    thermal: std({ color: '#35342c', metalness: 0.25, roughness: 0.62, roughnessMap: anod }),      // thermal housing (polymer-coated)
    knurl: std({ color: '#2a2d31', metalness: 0.6, roughness: 0.5, bumpMap: knurl, bumpScale: 2.2 }),
    knurlDark: std({ color: '#18191c', metalness: 0.55, roughness: 0.52, bumpMap: knurl, bumpScale: 2.2 }),
    rubber: std({ color: '#121314', metalness: 0, roughness: 0.92 }),
    inner: std({ color: '#060708', metalness: 0, roughness: 0.95 }),                                // lens recess / tube inside
    paint: std({ color: '#d9d8cf', metalness: 0, roughness: 0.6 }),                                 // engraved + white-filled marks
    gold: std({ color: '#c9a24a', metalness: 0.95, roughness: 0.27 }),
    red: std({ color: '#a8161f', metalness: 0.6, roughness: 0.32 }),
    // multi-coated lenses: emissive keeps them reading as glass in the unlit view scene (and skins skip them)
    lensBlue: std({ color: '#163641', metalness: 1, roughness: 0.05, emissive: '#05161c' }),
    lensAmber: std({ color: '#4d3410', metalness: 1, roughness: 0.05, emissive: '#1c0e02' }),
    lensRuby: std({ color: '#43101f', metalness: 1, roughness: 0.05, emissive: '#18040b' }),
    lensGe: std({ color: '#2b2732', metalness: 1, roughness: 0.16, emissive: '#0b0812' }),          // germanium (thermal)
    // see-through windows (red dot / holo / prism): faint coated tint + reflection, never blocks the dot
    glassDot: std({ color: '#e7a37c', metalness: 0.35, roughness: 0.03, transparent: true, opacity: 0.16, depthWrite: false }),
    glassHolo: std({ color: '#8fd2c4', metalness: 0.35, roughness: 0.03, transparent: true, opacity: 0.13, depthWrite: false }),
    glassRear: std({ color: '#9cc0e0', metalness: 0.3, roughness: 0.03, transparent: true, opacity: 0.06, depthWrite: false }),
  };
  return SM;
}

// engraved model markings: one small alpha texture + material per text (cached).
// aspect = decal length / height; along = text runs along the canvas height (tube decals, read muzzle → rear).
const LABELS = new Map();
function labelMat(text, color, aspect, along) {
  const key = `${text}|${color}|${aspect}|${along ? 1 : 0}`;
  if (LABELS.has(key)) return LABELS.get(key);
  const L = Math.min(1024, Math.round(48 * aspect)), W = along ? 48 : L, H = along ? L : 48;
  const tex = canvasTexture(W, (c) => {
    c.clearRect(0, 0, W, H);
    c.fillStyle = color; c.textBaseline = 'middle';
    c.font = '600 28px "Helvetica Neue", Arial, "Hiragino Sans", sans-serif';
    if (along) { c.translate(W / 2, H - 4); c.rotate(-PI / 2); c.fillText(text, 0, 0, H - 8); }
    else c.fillText(text, 4, H / 2, W - 8);
  }, { w: W, h: H });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.25, depthWrite: false, metalness: 0, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  LABELS.set(key, m);
  return m;
}
/** Flat decal facing -X (left side, reads muzzle → rear). */
function sideLabel(s, text, color, len, h, x, y, z) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(len, h), labelMat(text, color, len / h, false));
  p.rotation.y = -PI / 2; p.position.set(x, y, z); s.add(p);
}

// ---------------- geometry baker: everything merged into one mesh per material ----------------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
function clean(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', g.getAttribute('position'));
  o.setAttribute('normal', g.getAttribute('normal'));
  o.setAttribute('uv', g.getAttribute('uv') || new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
  if (g !== geo) geo.dispose();
  return o;
}
class Baker {
  constructor() { this.parts = new Map(); }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s);
    geo.applyMatrix4(_m);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(clean(geo));
    return this;
  }
  box(mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) { return this.add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); }
  /** Cylinder along an axis ('x' | 'y' | 'z'); r2 = radius at the +axis end. */
  cyl(mat, r, len, x, y, z, axis = 'z', seg = 16, r2 = r, open = false) {
    const g = new THREE.CylinderGeometry(r2, r, len, seg, 1, open);
    if (axis === 'z') g.rotateX(PI / 2); else if (axis === 'x') g.rotateZ(-PI / 2);
    return this.add(mat, g, x, y, z);
  }
  /** Surface of revolution around the Z axis at height y: pts = [[radius, z], ...] (front → rear = outward normals).
   *  Hard edge at every point unless smooth (bells / eyecups shade as one curved run). */
  rev(mat, pts, y, seg = 28, smooth = false) {
    const runs = smooth ? [pts] : pts.slice(1).map((p, i) => [pts[i], p]);
    for (const run of runs) {
      const g = new THREE.LatheGeometry(run.map(([r, z]) => new THREE.Vector2(r, z)), seg);
      g.rotateX(PI / 2);
      this.add(mat, g, 0, y, 0);
    }
    return this;
  }
  /** n radial ribs (boxes) around the Z axis: knurled rings, focus rings. */
  ribs(mat, n, r, len, w, h, y, z, a0 = 0, a1 = 2 * PI) {
    const full = a1 - a0 >= 2 * PI - 1e-6;
    for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * (full ? i / n : i / Math.max(1, n - 1));
      this.box(mat, w, h, len, Math.sin(a) * (r + h / 2), y + Math.cos(a) * (r + h / 2), z, 0, 0, -a);
    }
    return this;
  }
  /** Slightly domed lens facing -Z (dir -1, objective) or +Z (dir +1, ocular); rim plane at z. */
  lens(mat, r, y, z, dir = -1, x = 0) {
    const th = 0.34, R = r / Math.sin(th);
    const g = new THREE.SphereGeometry(R, 24, 3, 0, 2 * PI, 0, th);
    g.rotateX(dir < 0 ? -PI / 2 : PI / 2);
    return this.add(mat, g, x, y, z - dir * R * Math.cos(th));
  }
  /** Profile in the side (z, y) plane extruded across X (width w, centred on x). pts = [[z, y], ...]. */
  side(mat, pts, w, x = 0, bevel = 0.0006) {
    const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 4 });
    g.rotateY(PI / 2);
    return this.add(mat, g, x - w / 2 + bevel, 0, 0);
  }
  /** Front-view (x, y) shape extruded along Z from z0 to z1. */
  shape(mat, sh, z0, z1, bevel = 0) {
    const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0 - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 5 });
    return this.add(mat, g, 0, 0, z0 + bevel);
  }
  flush(group) {
    for (const [mat, list] of this.parts) {
      const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
      for (const g of list) if (g !== geo) g.dispose();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = false; mesh.receiveShadow = false;
      group.add(mesh);
    }
    this.parts.clear();
  }
}

/** Rounded rectangle path (x0..x1, y0..y1); rb = bottom corner radius, rt = top corner radius. */
function rrect(path, x0, x1, y0, y1, rt, rb = rt) {
  path.moveTo(x0 + rb, y0);
  path.lineTo(x1 - rb, y0); if (rb) path.quadraticCurveTo(x1, y0, x1, y0 + rb);
  path.lineTo(x1, y1 - rt); if (rt) path.quadraticCurveTo(x1, y1, x1 - rt, y1);
  path.lineTo(x0 + rt, y1); if (rt) path.quadraticCurveTo(x0, y1, x0, y1 - rt);
  path.lineTo(x0, y0 + rb); if (rb) path.quadraticCurveTo(x0, y0, x0 + rb, y0);
  return path;
}
/** Window frame cross-section: outer rounded rect minus inner opening. */
function frame(o, i) {
  const sh = rrect(new THREE.Shape(), o[0], o[1], o[2], o[3], o[4], o[5] ?? o[4]);
  sh.holes.push(rrect(new THREE.Path(), i[0], i[1], i[2], i[3], i[4], i[5] ?? i[4]));
  return sh;
}
/** Smooth S-curve between two lathe points (bells, eyecups). */
function bell(r0, z0, r1, z1, n = 6) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, k = (1 - Math.cos(t * PI)) / 2; out.push([r0 + (r1 - r0) * k, z0 + (z1 - z0) * t]); }
  return out;
}

// ---------------- shared sub-parts ----------------
/** Picatinny clamp base: plate on the rail, clamp jaw + cross-bolt nuts on the right, bolt heads on the left. */
function railBase(B, S, len, z0 = 0, bolts = [-0.3, 0.3], w = 0.026, bm = S.body) {
  B.side(bm, [[z0 - len / 2, 0], [z0 + len / 2, 0], [z0 + len / 2, 0.0045], [z0 + len / 2 - 0.003, 0.0065], [z0 - len / 2 + 0.003, 0.0065], [z0 - len / 2, 0.0045]], w);
  B.box(bm, 0.0035, 0.009, len * 0.86, w / 2 + 0.0012, 0.0025, z0);                    // clamp jaw
  for (const f of bolts) {
    const z = z0 + f * len;
    B.cyl(S.tube2, 0.0034, 0.0042, w / 2 + 0.0047, 0.003, z, 'x', 6);                     // hex nut
    B.cyl(S.inner, 0.0014, 0.0008, w / 2 + 0.0069, 0.003, z, 'x', 8);                     // bolt end
    B.cyl(S.tube2, 0.0029, 0.0016, -w / 2 - 0.0008, 0.003, z, 'x', 14);                   // round head
  }
}
/** QD throw lever on the left side of a mount (pivot at z). */
function qdLever(B, S, z, y, x, acc) {
  B.cyl(S.tube2, 0.0028, 0.004, x - 0.001, y, z, 'x', 12);
  B.box(S.body, 0.0028, 0.0055, 0.03, x - 0.0022, y + 0.0004, z + 0.014, 0, -0.06, 0);
  B.box(acc || S.body, 0.0032, 0.0075, 0.008, x - 0.0036, y + 0.0008, z + 0.029, 0, -0.18, 0);   // thumb tab
}
/** Knurled turret cap with base ring, tick marks and zero index; axis 'y' (top) or 'x' (+1 right / -1 left). */
function turret(B, S, o) {
  const { x = 0, y, z, axis = 'y', side = 1, r = 0.0118, h = 0.009, base = 0.003, knurl = S.knurl, acc = null, ticks = 20, bm = S.body } = o;
  // local helpers: s = distance from the mount surface along the turret axis, (u, v) = offsets across it
  const put = (s) => axis === 'y' ? [x, y + s, z] : [x + side * s, y, z];
  const ax = axis === 'y' ? 'y' : 'x';
  const p0 = put(base / 2); B.cyl(bm, r * 0.92, base, p0[0], p0[1], p0[2], ax, 24);
  const p1 = put(base + h / 2); B.cyl(knurl, r, h, p1[0], p1[1], p1[2], ax, 32);
  const p2 = put(base + h + 0.0006); B.cyl(acc || bm, r * 0.84, 0.0012, p2[0], p2[1], p2[2], ax, 28);       // cap face (accent on premium optics)
  const p3 = put(base + h + 0.0013); B.cyl(bm, r * 0.5, 0.0008, p3[0], p3[1], p3[2], ax, 20);
  // index line on the cap face + zero mark on the base ring
  if (axis === 'y') {
    B.box(S.paint, 0.0008, 0.0004, r * 0.7, x, y + base + h + 0.0013, z - r * 0.45);
    B.box(S.paint, 0.0008, base * 0.7, 0.0006, x, y + base / 2, z - r * 0.92 - 0.0002);
  } else {
    B.box(S.paint, 0.0004, 0.0008, r * 0.7, x + side * (base + h + 0.0013), y, z - r * 0.45);
    B.box(S.paint, base * 0.7, 0.0008, 0.0006, x + side * base / 2, y, z - r * 0.92 - 0.0002);
  }
  // engraved click graduations around the upper skirt of the cap
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * 2 * PI, long = i % 5 === 0, tl = long ? 0.0032 : 0.0018;
    const ca = Math.cos(a) * (r + 0.0001), sa = Math.sin(a) * (r + 0.0001);
    const s = base + h - tl / 2 - 0.0004;
    if (axis === 'y') B.box(S.paint, 0.0005, tl, 0.0005, x + sa, y + s, z + ca, 0, a, 0);
    else B.box(S.paint, tl, 0.0005, 0.0005, x + side * s, y + sa, z + ca, a, 0, 0);
  }
}
/** Scope ring around a tube (radius tr) at z: ring body, split caps with 4 screws, standoff to the base. */
function scopeRing(B, S, Y, tr, z, w = 0.012, acc, bm = S.body) {
  const R = tr + 0.0045;
  B.rev(bm, [[tr, z - w / 2], [R - 0.0008, z - w / 2], [R, z - w / 2 + 0.0008], [R, z + w / 2 - 0.0008], [R - 0.0008, z + w / 2], [tr, z + w / 2]], Y, 32);
  for (const s of [-1, 1]) {
    B.box(bm, 0.006, 0.007, w, s * (R + 0.0012), Y, z);                                  // cap ears
    B.box(S.inner, 0.0062, 0.0006, w + 0.0002, s * (R + 0.0012), Y + 0.0002, z);              // split line
    for (const dz of [-w * 0.27, w * 0.27]) B.cyl(acc || S.tube2, 0.0015, 0.0012, s * (R + 0.0015), Y + 0.0041, z + dz, 'y', 10);
  }
  B.side(bm, [[z - w / 2, 0.006], [z + w / 2, 0.006], [z + w / 2 - 0.001, Y - tr + 0.002], [z - w / 2 + 0.001, Y - tr + 0.002]], 0.017);
}

// ---------------- magnified scopes (model 'scope' / 'scope6' / 'scope8') ----------------
function buildScope(B, S, o) {
  const Y = 0.045, sl = o.slim ? 0.78 : 1, tr = 0.02 * sl;   // slim (thin-rim LPVO): narrower tube, eyepiece and saddle
  const long = o.long;
  const objF = long ? -0.2 : -0.15, objR = (long ? 0.032 : 0.026) * (o.slim ? 0.85 : 1), bellEnd = objF + 0.06;
  const eyeEnd = long ? 0.165 : 0.125, eyeR = 0.025 * sl, eyeS = long ? 0.115 : 0.075;
  const body = o.body, acc = o.acc, lensM = o.lens, kn = o.legend ? S.knurlDark : S.knurl;
  // main tube: objective bell → tube → eyepiece (hard edges between runs, smooth inside them)
  B.rev(body, [[objR - 0.0042, objF], [objR - 0.0004, objF]], Y);                                    // front face
  B.rev(body, [[objR - 0.0004, objF], [objR, objF + 0.0006], [objR, objF + 0.026]], Y);
  B.rev(body, bell(objR, objF + 0.026, tr, bellEnd - 0.002, 7), Y, 28, true);
  B.rev(body, [[tr, bellEnd - 0.002], [tr, eyeS]], Y, 32);
  B.rev(body, bell(tr, eyeS, eyeR, eyeS + 0.022, 6), Y, 28, true);
  B.rev(body, [[eyeR, eyeS + 0.022], [eyeR, eyeEnd - 0.012]], Y);
  // rubber eyecup with two grip grooves
  B.rev(S.rubber, [[eyeR, eyeEnd - 0.012], [eyeR + 0.0009, eyeEnd - 0.0115], [eyeR + 0.0009, eyeEnd - 0.009], [eyeR + 0.0002, eyeEnd - 0.0085],
    [eyeR + 0.0002, eyeEnd - 0.0065], [eyeR + 0.0011, eyeEnd - 0.006], [eyeR + 0.0011, eyeEnd - 0.0012], [eyeR + 0.0003, eyeEnd]], Y);
  B.rev(S.rubber, [[eyeR + 0.0003, eyeEnd], [eyeR - 0.0055, eyeEnd]], Y);
  // eyepiece focus ring grip lines
  B.ribs(body, 36, eyeR, 0.006, 0.0011, 0.0006, Y, eyeS + 0.03);
  // lens recesses (dark) + coated glass
  B.rev(S.inner, [[objR - 0.0042, objF + 0.0055], [objR - 0.0042, objF]], Y);
  B.lens(lensM, objR - 0.0042, Y, objF + 0.0055, -1);
  B.rev(S.inner, [[eyeR - 0.0055, eyeEnd], [eyeR - 0.0055, eyeEnd - 0.0065]], Y);
  B.lens(lensM, eyeR - 0.0055, Y, eyeEnd - 0.0065, 1);
  // objective accent band + fine knurl band (parallax / sunshade joint)
  B.rev(acc || S.tube2, [[objR + 0.0003, objF + 0.006], [objR + 0.0003, objF + 0.0095]], Y);
  if (!acc) B.ribs(kn, 40, objR, 0.004, 0.0012, 0.0005, Y, objF + 0.016);
  else B.rev(acc, [[objR + 0.0002, objF + 0.0175], [objR + 0.0002, objF + 0.019]], Y);
  // turret saddle (fat centre section) with flats for the three turrets
  const zt = long ? -0.012 : -0.014, sr = 0.0235 * sl;
  B.rev(body, [[tr, zt - 0.025], [sr, zt - 0.019], [sr, zt + 0.019], [tr, zt + 0.025]], Y, 32);
  B.box(body, 0.026, 0.006, 0.034, 0, Y + sr - 0.0012, zt);
  B.box(body, 0.006, 0.026, 0.034, sr - 0.0012, Y, zt);
  B.box(body, 0.006, 0.026, 0.034, -sr + 0.0012, Y, zt);
  const top = Y + sr + 0.0018;
  turret(B, S, { y: top, z: zt, axis: 'y', acc, bm: body, knurl: kn, h: long ? 0.0105 : 0.009, r: long ? 0.0125 : 0.0115 });   // elevation
  turret(B, S, { x: sr + 0.0018, y: Y, z: zt, axis: 'x', side: 1, acc, bm: body, knurl: kn, h: 0.008 });                        // windage
  // left: side-focus parallax wheel (high power) or illumination knob with battery cap
  if (o.big) {
    const x0 = -sr - 0.0018, wr = o.legend ? 0.0195 : 0.0165;
    B.cyl(body, 0.009, 0.004, x0 - 0.002, Y, zt, 'x', 24);
    B.cyl(kn, wr, 0.0045, x0 - 0.0062, Y, zt, 'x', 40);
    for (let i = 0; i < 30; i++) { const a = (i / 30) * 2 * PI; B.box(S.paint, 0.0006, 0.0005, 0.0024, x0 - 0.0086, Y + Math.cos(a) * (wr - 0.0018), zt + Math.sin(a) * (wr - 0.0018), a, 0, 0); }
    B.cyl(acc || body, wr * 0.55, 0.0014, x0 - 0.0091, Y, zt, 'x', 28);
    B.cyl(S.knurlDark, 0.0062, 0.005, x0 - 0.0118, Y, zt, 'x', 20);                                     // illumination cap on the wheel
    B.cyl(S.paint, 0.0008, 0.0004, x0 - 0.0144, Y + 0.004, zt, 'x', 8);
  } else {
    const x0 = -sr - 0.0018;
    B.cyl(body, 0.0095, 0.003, x0 - 0.0015, Y, zt, 'x', 24);
    B.cyl(kn, 0.0105, 0.0065, x0 - 0.0062, Y, zt, 'x', 28);
    B.cyl(acc || body, 0.0072, 0.0012, x0 - 0.0098, Y, zt, 'x', 22);                                   // battery cap
    B.box(S.inner, 0.0004, 0.0012, 0.008, x0 - 0.0105, Y, zt);                                            // coin slot
    for (let i = 0; i < 11; i++) { const a = -0.9 + (i / 10) * 1.8; B.box(S.paint, 0.0016, 0.0005, 0.0005, x0 - 0.0015, Y + Math.cos(a) * 0.0099, zt + Math.sin(a) * 0.0099, a, 0, 0); }
  }
  // magnification ring: ribbed grip, painted power numbers (ticks), throw lever
  if (o.variable) {
    const mz = long ? 0.098 : 0.066, ml = long ? 0.026 : 0.016;
    B.rev(body, [[tr, mz - ml / 2 - 0.001], [0.0228 * sl, mz - ml / 2], [0.0228 * sl, mz + ml / 2], [tr, mz + ml / 2 + 0.001]], Y, 32);
    B.ribs(kn, 26, 0.0228 * sl, ml * 0.55, 0.0016, 0.0008, Y, mz + ml * 0.18, -2.3, 2.3);
    for (let i = 0; i < 6; i++) { const a = -1.6 + i * 0.32; B.box(S.paint, 0.0007, 0.0004, i % 2 ? 0.0018 : 0.0034, Math.sin(a) * 0.0229 * sl, Y + Math.cos(a) * 0.0229 * sl, mz - ml * 0.3, 0, 0, -a); }
    B.box(S.paint, 0.0008, 0.0004, 0.003, 0, Y + tr + 0.0001, mz - ml / 2 - 0.0035);                    // index dot on the tube
    const la = 0.75;                                                                                       // throw lever (upper right)
    B.box(acc || body, 0.0034, 0.009, ml * 0.55, Math.sin(la) * 0.0265 * sl, Y + Math.cos(la) * 0.0265 * sl, mz + ml * 0.15, 0, 0, -la);
    B.cyl(acc || body, 0.0022, ml * 0.55, Math.sin(la) * 0.031 * sl, Y + Math.cos(la) * 0.031 * sl, mz + ml * 0.15, 'z', 10);
  }
  // rings + one-piece cantilever mount
  for (const z of [-0.05, 0.05]) scopeRing(B, S, Y, tr, z, 0.012, acc, body);
  railBase(B, S, 0.13, 0, [-0.385, 0.385], 0.026, body);
  // flip-open objective cap (long scopes): rubber collar on the front lip, lid hinged on the right and swung
  // open to the right (keeps it out of the first-person view over the gun, faces the gunsmith camera from the front)
  if (long) {
    const cr = objR + 0.0022, hx = objR + 0.003, hz = objF - 0.0015, a = 0.3;   // a: lid leans this far forward of square
    B.rev(S.rubber, [[objR - 0.0002, objF - 0.0012], [cr, objF - 0.0008], [cr, objF + 0.0048], [objR, objF + 0.0052]], Y);
    B.box(S.rubber, 0.0045, 0.012, 0.006, hx - 0.0012, Y, hz + 0.0015);                                  // hinge block
    B.cyl(S.rubber, 0.0022, 0.014, hx + 0.0008, Y, hz - 0.001, 'y', 10);                                   // hinge pin boss
    const dx = Math.cos(a), dz = -Math.sin(a), nx = Math.sin(a), nz = Math.cos(a);
    const lid = new THREE.CylinderGeometry(cr, cr, 0.0032, 36); lid.rotateX(PI / 2);
    B.add(S.rubber, lid, hx + dx * (cr + 0.001), Y, hz - 0.002 + dz * (cr + 0.001), 0, a, 0);
    const rim = new THREE.CylinderGeometry(cr - 0.0045, cr - 0.0045, 0.0052, 30); rim.rotateX(PI / 2);       // inner lip that seals in the bell
    B.add(S.rubber, rim, hx + dx * (cr + 0.001) - nx * 0.001, Y, hz - 0.002 + dz * (cr + 0.001) - nz * 0.001, 0, a, 0);
    B.box(S.rubber, 0.004, 0.008, 0.003, hx + dx * (2 * cr + 0.002), Y, hz - 0.002 + dz * (2 * cr + 0.002), 0, a, 0);   // thumb tab
  }
}

// ---------------- LPVO fire-control module (天眼): laser rangefinder housing over the objective ----------------
function fireControl(B, S, acc, lensM) {
  const Y = 0.045, z0 = -0.094, z1 = -0.03, yb = Y + 0.026, yt = Y + 0.041;
  B.shape(S.dark, rrect(new THREE.Shape(), -0.0135, 0.0135, yb, yt, 0.004, 0.002), z0, z1, 0.0008);
  B.box(S.dark, 0.011, yb - Y - 0.019 + 0.002, 0.012, 0, (yb + Y + 0.019) / 2, -0.074);                   // bridge to the tube
  B.box(acc, 0.0292, 0.0011, 0.05, 0, yb + 0.004, (z0 + z1) / 2 + 0.004);                                // gold pin-stripes
  B.box(acc, 0.0292, 0.0011, 0.05, 0, yb + 0.0095, (z0 + z1) / 2 + 0.004);
  B.cyl(S.dark, 0.0058, 0.0022, -0.006, yb + 0.0075, z0 - 0.0011, 'z', 22);                                 // lens bezels
  B.cyl(S.dark, 0.0041, 0.0022, 0.0065, yb + 0.0075, z0 - 0.0011, 'z', 18);
  B.cyl(acc, 0.0061, 0.0008, -0.006, yb + 0.0075, z0 - 0.0018, 'z', 22, 0.0061, true);
  B.lens(lensM, 0.0045, yb + 0.0075, z0 - 0.0021, -1, -0.006);                                             // receiver
  B.lens(S.lensRuby, 0.0029, yb + 0.0075, z0 - 0.0021, -1, 0.0065);                                        // emitter
  for (const dz of [-0.004, 0.006]) { B.cyl(S.rubber, 0.0032, 0.0018, 0.0045, yt + 0.0008, z1 - 0.012 + dz, 'y', 14); B.cyl(acc, 0.0035, 0.0006, 0.0045, yt + 0.0001, z1 - 0.012 + dz, 'y', 14); }
  B.box(S.rubber, 0.008, 0.0016, 0.012, -0.0045, yt + 0.0007, z1 - 0.012);                                // mode rocker
}

// ---------------- thermal optics (scope / scope6 with thermal: true) ----------------
function buildThermal(B, S, o) {
  const Y = 0.045, long = o.long;
  const objF = long ? -0.2 : -0.15, objR = long ? 0.031 : 0.024, eyeEnd = long ? 0.165 : 0.125;
  const bF = long ? -0.13 : -0.092, bR = long ? 0.1 : 0.066;
  const yb = Y - 0.021, yt = Y + 0.02;
  const H = S.thermal;
  // main electronics housing: rounded box with a raised spine
  B.shape(H, rrect(new THREE.Shape(), -0.019, 0.019, yb, yt, 0.007, 0.004), bF, bR, 0.0012);
  B.shape(H, rrect(new THREE.Shape(), -0.012, 0.012, yt - 0.002, yt + 0.0035, 0.003, 0), bF + 0.012, bR - 0.03, 0.0006);
  // seams + side grip panels
  B.box(S.inner, 0.0408, 0.0006, bR - bF - 0.012, 0, yb + 0.012, (bF + bR) / 2);                       // shell seam
  B.box(S.rubber, 0.0016, (yt - yb) * 0.45, (bR - bF) * 0.45, 0.0206, Y - 0.002, (bF + bR) / 2 + 0.008);   // right grip panel
  // objective housing with focus ring + sunshade
  B.rev(H, [[objR - 0.0045, objF], [objR, objF]], Y);
  B.rev(H, [[objR, objF], [objR, objF + 0.012]], Y);
  B.rev(S.rubber, [[objR, objF + 0.012], [objR + 0.001, objF + 0.0125], [objR + 0.001, objF + 0.03], [objR, objF + 0.0305]], Y);
  B.ribs(S.rubber, 28, objR + 0.001, 0.016, 0.0016, 0.0009, Y, objF + 0.021);
  B.rev(H, [[objR, objF + 0.0305], [objR, bF - 0.004], [0.017, bF + 0.002]], Y);
  B.rev(S.inner, [[objR - 0.0045, objF + 0.007], [objR - 0.0045, objF]], Y);
  B.lens(S.lensGe, objR - 0.0045, Y, objF + 0.007, -1);
  // eyepiece: display tube + soft flared eyecup
  const eS = bR - 0.004;
  B.rev(H, [[0.0145, eS], [0.0145, eyeEnd - 0.026]], Y);
  B.ribs(S.knurl, 24, 0.0145, 0.007, 0.0012, 0.0006, Y, eyeEnd - 0.032);                                   // diopter ring
  B.rev(S.rubber, bell(0.0145, eyeEnd - 0.026, 0.0205, eyeEnd - 0.002, 6), Y, 28, true);
  B.rev(S.rubber, [[0.0205, eyeEnd - 0.002], [0.0195, eyeEnd], [0.0125, eyeEnd]], Y);
  B.rev(S.inner, [[0.0125, eyeEnd], [0.0125, eyeEnd - 0.008]], Y);
  B.lens(S.lensBlue, 0.0125, Y, eyeEnd - 0.008, 1);
  for (let i = 0; i < 5; i++) B.box(H, 0.0016, 0.0016, 0.03, -0.0209, Y - 0.013 + i * 0.0045, bR - 0.024);   // heat-sink fins (left rear)
  // controls: 4 rubber buttons on the top rear, rotary knob front-top right
  for (let i = 0; i < 4; i++) {
    const x = (i % 2 ? 0.0055 : -0.0055), z = bR - 0.026 + Math.floor(i / 2) * 0.011;
    B.cyl(S.rubber, 0.0032, 0.0024, x, yt + 0.0008, z, 'y', 14);
    B.cyl(S.paint, 0.001, 0.0003, x, yt + 0.0021, z, 'y', 8);
  }
  const kz = (bF + bR) / 2 - 0.004, ky = yt + 0.0035;
  B.cyl(H, 0.0068, 0.0024, 0, ky + 0.0012, kz, 'y', 22);
  B.cyl(S.knurl, 0.0072, 0.0058, 0, ky + 0.0053, kz, 'y', 26);
  B.box(S.paint, 0.0008, 0.0004, 0.005, 0, ky + 0.0084, kz - 0.0025);
  // battery tube on the left with knurled cap
  const bx = -0.0248, by = Y - 0.006, bl = long ? 0.08 : 0.06;
  B.cyl(H, 0.0068, bl, bx, by, (bF + bR) / 2 - 0.006, 'z', 22);
  B.box(H, 0.006, 0.008, bl * 0.8, bx + 0.004, by, (bF + bR) / 2 - 0.006);
  B.cyl(S.knurl, 0.0074, 0.009, bx, by, (bF + bR) / 2 - 0.006 - bl / 2 - 0.004, 'z', 26);
  B.cyl(S.body, 0.0055, 0.0012, bx, by, (bF + bR) / 2 - 0.006 - bl / 2 - 0.009, 'z', 22);
  // short accessory rail on top of the objective end
  const rz = bF + 0.026;
  B.box(S.body, 0.011, 0.0028, 0.026, 0, yt + 0.0048, rz);
  for (let i = 0; i < 4; i++) B.box(S.body, 0.0135, 0.0022, 0.0034, 0, yt + 0.0072, rz - 0.0102 + i * 0.0068);
  // QD mount: standoff + base + twin levers
  B.side(S.body, [[-0.055, 0.006], [0.045, 0.006], [0.04, yb + 0.002], [-0.05, yb + 0.002]], 0.022);
  railBase(B, S, 0.12, -0.005, [-0.36, 0.33]);
  qdLever(B, S, -0.046, 0.0105, -0.0135);
  qdLever(B, S, 0.0, 0.0105, -0.0135);
  B.box(S.glassDot, 0.0006, 0.003, 0.003, -0.0205, Y + 0.012, bR - 0.01);                                  // status LED window
}

// ---------------- red dot (model 'reddot'): Aimpoint-style tube on a riser ----------------
function buildRedDot(B, S) {
  const Y = 0.032, R = 0.0175, ri = 0.0145, zf = -0.032, zr = 0.012;
  B.rev(S.body, [[ri, zf], [R + 0.0012, zf]], Y, 32);                                                       // front face (hood lip)
  B.rev(S.body, [[R + 0.0012, zf], [R + 0.0012, zf + 0.0045], [R, zf + 0.0052]], Y, 32);
  B.rev(S.body, [[R, zf + 0.0052], [R, zr - 0.003]], Y, 32);
  B.rev(S.body, [[R, zr - 0.003], [R - 0.0014, zr]], Y, 32);
  B.rev(S.body, [[R - 0.0014, zr], [ri, zr]], Y, 32);                                                       // rear face
  B.rev(S.inner, [[ri, zr], [ri, zf]], Y, 32);                                                              // dark inside wall
  B.ribs(S.body, 32, R + 0.0012, 0.0035, 0.0012, 0.0005, Y, zf + 0.0022);                                   // hood grip flutes
  // front (coated, warm) and rear (faint) windows — the dot (weapons.js, z -0.02) sits between them
  B.cyl(S.glassDot, ri, 0.0006, 0, Y, -0.026, 'z', 32);
  B.cyl(S.glassRear, ri, 0.0006, 0, Y, 0.009, 'z', 32);
  // elevation (top) + windage (right) adjuster caps with ribbed skirts and retaining tethers
  const cap = (axis, side, z) => {
    const s0 = R - 0.0008;
    const at = (d) => axis === 'y' ? [0, Y + d, z] : [side * d, Y, z];
    let p = at(s0 + 0.0018); B.cyl(S.body, 0.0072, 0.0036, p[0], p[1], p[2], axis, 22);
    p = at(s0 + 0.0058); B.cyl(S.knurl, 0.0064, 0.0046, p[0], p[1], p[2], axis, 22);
    p = at(s0 + 0.0084); B.cyl(S.body, 0.0048, 0.0008, p[0], p[1], p[2], axis, 18);
  };
  cap('y', 1, -0.011);
  cap('x', 1, -0.012);
  // brightness / battery knob (right rear) with detent ribs + click index
  const kz = 0.005, kx = R - 0.0008;
  B.cyl(S.body, 0.0078, 0.003, kx + 0.0015, Y, kz, 'x', 24);
  B.cyl(S.body, 0.0085, 0.0062, kx + 0.0061, Y, kz, 'x', 28);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI; B.box(S.body, 0.0058, 0.0012, 0.0012, kx + 0.0061, Y + Math.cos(a) * 0.0088, kz + Math.sin(a) * 0.0088, a, 0, 0); }
  B.cyl(S.knurlDark, 0.006, 0.0012, kx + 0.0098, Y, kz, 'x', 22);
  B.box(S.inner, 0.0004, 0.0011, 0.0075, kx + 0.0105, Y, kz);
  B.box(S.paint, 0.0005, 0.0026, 0.0007, kx + 0.0093, Y + 0.0072, kz);
  // riser mount: saddle under the tube, tapered riser, clamp base with QD lever
  B.box(S.body, 0.013, 0.006, 0.03, 0, Y - R + 0.0022, -0.008);
  B.side(S.body, [[-0.028, 0.006], [0.014, 0.006], [0.011, Y - R + 0.001], [-0.025, Y - R + 0.001]], 0.02);
  for (const s of [-1, 1]) B.box(S.inner, 0.0004, 0.004, 0.018, s * 0.0101, 0.0105, -0.007);              // lightening cuts
  railBase(B, S, 0.05, -0.006, [0.22], 0.026);
  qdLever(B, S, -0.024, 0.0045, -0.0135);
}

// ---------------- open dot (model 'opendot'): frameless reflex — open-top hairline posts around a thin glass pane ----------------
function buildOpenDot(B, S) {
  const Y = 0.032, hw = 0.0135;
  B.side(S.body, [[-0.026, 0], [0.02, 0], [0.02, 0.0055], [0.016, 0.009], [-0.022, 0.009], [-0.026, 0.006]], 0.024);                  // low base
  B.box(S.inner, 0.0246, 0.0004, 0.046, 0, 0.0062, -0.003);                                                                       // seam
  for (const sx of [-1, 1]) B.box(S.body, 0.0016, 0.0215, 0.012, sx * hw, 0.0195, -0.006);                                       // hairline side posts
  B.box(S.body, 0.0296, 0.0016, 0.008, 0, 0.0421, -0.008);                                                                         // open top bridge (thin)
  B.box(S.glassDot, 0.0258, 0.0300, 0.0005, 0, 0.0265, -0.0115);                                                                   // pane, within the frame
  B.cyl(S.tube2, 0.0042, 0.0014, hw + 0.0035, 0.0105, -0.012, 'x', 12);                                                            // windage cap
  B.cyl(S.knurl, 0.0036, 0.0014, 0.004, 0.0425, 0.004, 'y', 12);                                                                   // brightness knob (top)
  railBase(B, S, 0.05, -0.002, [0.22], 0.024);
}

// ---------------- holographic (model 'holo'): EOTech-style hooded window on a battery body ----------------
function buildHolo(B, S) {
  // the window opening matches the old hood exactly (inner ±0.0207, y 0.0116–0.0636) — nothing new on the sight line
  const z0 = -0.028, z1 = 0.028;
  B.shape(S.body, frame([-0.0232, 0.0232, 0.0105, 0.0662, 0.0065, 0], [-0.0207, 0.0207, 0.0116, 0.0636, 0.003, 0.0015]), z0, z1);
  B.shape(S.body, frame([-0.0242, 0.0242, 0.0105, 0.0672, 0.0072, 0], [-0.021, 0.021, 0.0113, 0.0639, 0.003, 0.0015]), z0 - 0.0004, z0 + 0.0045);   // front bumper lip
  B.shape(S.rubber, frame([-0.0236, 0.0236, 0.0105, 0.0666, 0.0068, 0], [-0.021, 0.021, 0.0113, 0.0639, 0.003, 0.0015]), z1 - 0.0025, z1 + 0.0008);
  for (const sx of [-1, 1]) {                                                                                   // hood side plates + screws
    B.box(S.dark, 0.0009, 0.034, 0.038, sx * 0.0236, 0.041, 0.001);
    for (const [py, pz] of [[0.026, -0.015], [0.026, 0.017], [0.055, -0.015], [0.055, 0.017]]) B.cyl(S.tube2, 0.0013, 0.0008, sx * 0.0243, py, pz, 'x', 10);
  }
  B.box(S.body, 0.014, 0.0014, 0.05, 0, 0.0668, 0);                                                           // top rib
  // front window (holographic glass, faint teal coating) — same pane as before
  B.box(S.glassHolo, 0.0414, 0.052, 0.0008, 0, 0.0375, -0.026);
  // battery body under the window: chamfered, buttons on the rear face
  B.side(S.body, [[-0.042, 0.001], [0.04, 0.001], [0.04, 0.009], [0.036, 0.0125], [-0.036, 0.0125], [-0.042, 0.0085]], 0.034);
  B.box(S.inner, 0.0346, 0.0006, 0.07, 0, 0.0062, -0.001);                                                    // body seam
  for (const [x, m] of [[-0.009, S.rubber], [0, S.rubber], [0.009, S.rubber]]) {
    B.cyl(m, 0.0032, 0.003, x, 0.0063, 0.0412, 'z', 16);
    B.cyl(S.paint, 0.0011, 0.0003, x, 0.0063, 0.0429, 'z', 8);
  }
  // battery cap (front right, transverse) + windage/elevation adjuster ports (right rear)
  B.cyl(S.body, 0.0062, 0.002, 0.0175, 0.0062, -0.03, 'x', 22);
  B.cyl(S.knurl, 0.0058, 0.0055, 0.0211, 0.0062, -0.03, 'x', 22);
  B.box(S.inner, 0.0004, 0.0012, 0.008, 0.0240, 0.0062, -0.03);
  for (const z of [0.018, 0.029]) { B.cyl(S.tube2, 0.0026, 0.0012, 0.0172, 0.0063, z, 'x', 14); B.box(S.inner, 0.0004, 0.0008, 0.004, 0.0178, 0.0063, z); }
  // cross-bolt QD lever on the left side + clamp
  B.box(S.body, 0.0035, 0.006, 0.07, 0.0178, 0.0028, 0);
  qdLever(B, S, -0.01, 0.004, -0.017);
  B.cyl(S.tube2, 0.0033, 0.0042, 0.0213, 0.0035, 0.016, 'x', 6);
}

// ---------------- 2x prism (model 'prism'): boxed window over a prism body ----------------
function buildPrism(B, S, lensM, slim = false) {
  // see-through opening matches the old frame (±0.014 / 0.041–0.066) so the eye line at 0.054 stays clear
  // slim: same (a little wider) opening but a hairline housing around it — the frame you see while aiming is thin
  const inner = slim ? [-0.0158, 0.0158, 0.0405, 0.0675, 0.003] : [-0.0145, 0.0145, 0.0412, 0.0668, 0.003];
  const wide = slim ? [-0.0160, 0.0160, 0.0403, 0.0677, 0.003] : [-0.0148, 0.0148, 0.0409, 0.0671, 0.003];
  const o1 = slim ? 0.0172 : 0.0185, o2 = slim ? 0.0178 : 0.0195, o3 = slim ? 0.0176 : 0.0192;
  const yb = slim ? 0.0395 : 0.037, yt = slim ? 0.0685 : 0.0712;
  B.shape(S.body, frame([-o1, o1, yb, yt, 0.0055, 0], inner), -0.03, 0.024);
  B.shape(S.body, frame([-o2, o2, yb, yt + 0.001, 0.006, 0], wide), -0.0312, -0.026);                 // objective bezel
  B.shape(S.rubber, frame([-o3, o3, yb, yt, 0.006, 0], wide), 0.0235, 0.0295);                // rubber eye guard
  B.box(lensM === S.lensAmber ? S.glassDot : S.glassHolo, 0.029, 0.0256, 0.001, 0, 0.054, -0.025);           // front glass (old pane position)
  B.box(S.glassRear, 0.029, 0.0256, 0.0008, 0, 0.054, 0.02);
  for (const sx of [-1, 1]) {
    B.box(S.dark, 0.0008, 0.022, 0.036, sx * 0.0189, 0.0545, -0.003);
    for (const pz of [-0.017, 0.011]) B.cyl(S.tube2, 0.0012, 0.0008, sx * 0.0195, 0.0455, pz, 'x', 10);
  }
  // prism block body under the window
  B.side(S.body, [[-0.034, 0.006], [0.034, 0.006], [0.034, 0.028], [0.027, yb + 0.002], [-0.028, yb + 0.002], [-0.034, 0.032]], slim ? 0.026 : 0.035);
  for (const s of [-1, 1]) B.box(S.inner, 0.0004, 0.012, 0.04, s * 0.0177, 0.022, 0.002);                    // side panel seams
  // elevation (top) + windage (right) caps, illumination knob (left)
  turret(B, S, { y: yt, z: -0.004, axis: 'y', r: 0.0068, h: 0.0055, base: 0.0018, ticks: 12 });
  turret(B, S, { x: o1, y: 0.054, z: -0.004, axis: 'x', side: 1, r: 0.0068, h: 0.0055, base: 0.0018, ticks: 12 });
  const ix = -0.0175;
  B.cyl(S.body, 0.0075, 0.0025, ix - 0.0012, 0.023, 0.006, 'x', 24);
  B.cyl(S.knurl, 0.0088, 0.0058, ix - 0.0053, 0.023, 0.006, 'x', 26);
  B.cyl(S.rubber, 0.0045, 0.0016, ix - 0.0088, 0.023, 0.006, 'x', 18);
  for (let i = 0; i < 9; i++) { const a = -0.8 + (i / 8) * 1.6; B.box(S.paint, 0.0014, 0.0005, 0.0005, ix - 0.0008, 0.023 + Math.cos(a) * 0.0082, 0.006 + Math.sin(a) * 0.0082, a, 0, 0); }
  railBase(B, S, 0.072, 0, [-0.3, 0.3], 0.03);
}

/**
 * Build the housing for a sight item into group s (origin = rail top at the optic centre).
 * @param {THREE.Group} s  sight group from weapons.js
 * @param {object} d       ITEMS def of the sight (model / zoomRange / thermal / rarity)
 * @param {string} id      item id (picks the premium finishes)
 * @returns {THREE.Group} s
 */
export function buildSightModel(s, d, id = '') {
  const S = smats(), B = new Baker();
  const m = d.model;
  const legend = id === 'md_m7_optic' ? 'gold' : id === 'md_mrad_optic' || id === 'md_kb_optic' ? 'red' : d.rarity === 'legendary' ? 'gold' : null;
  const acc = legend === 'gold' ? S.gold : legend === 'red' ? S.red : null;
  const lens = legend === 'gold' ? S.lensAmber : legend === 'red' ? S.lensRuby : S.lensBlue;
  const zr = d.zoomRange || null;
  let label = null;
  if (m === 'reddot') buildRedDot(B, S);
  else if (m === 'holo') buildHolo(B, S);
  else if (m === 'prism') buildPrism(B, S, S.lensAmber);
  else if (m === 'prism_slim') buildPrism(B, S, S.lensAmber, true);
  else if (m === 'opendot') buildOpenDot(B, S);
  else {
    const long = m === 'scope6' || m === 'scope8';
    if (d.thermal) buildThermal(B, S, { long });
    else {
      buildScope(B, S, { slim: m === 'scope_slim', long, variable: !!zr, big: !!(zr && zr[1] >= 12), legend, acc, lens, body: legend ? S.dark : S.body });
      if (legend === 'gold') fireControl(B, S, acc, lens);
    }
    const obj = d.thermal ? (long ? 'TI 50' : 'TI 25') : long ? (zr && zr[1] >= 20 ? '56' : zr && zr[1] >= 12 ? '50' : '40') : '24';
    const mag = zr ? `${zr[0]}–${zr[1]}×${d.thermal ? '' : obj}` : '';
    const named = !!d.short && !/^[\x20-\x7e]+$/.test(d.short);                                   // 疾風 / 千里眼 / 天眼 … keep their name
    label = { text: `${named ? d.short : 'GZ OPTICS'}  ${mag}${legend === 'gold' ? '  FCS' : ''}${d.thermal ? '  THERMAL' : ''}`, long, thermal: !!d.thermal };
  }
  B.flush(s);
  // engraved model marking on the left side (thin decal on the tube / housing)
  const col = legend === 'gold' ? '#d8b35a' : legend === 'red' ? '#d9434a' : '#bdbcb3';
  if (m === 'holo') sideLabel(s, 'GZ HWS  HOLOGRAPHIC', col, 0.028, 0.0036, -0.01702, 0.0066, -0.025);
  else if (m === 'prism' || m === 'prism_slim') sideLabel(s, 'GZ  2×32 PRISM', col, 0.026, 0.0036, -0.0179, 0.0145, -0.016);
  else if (label?.thermal) sideLabel(s, label.text, col, label.long ? 0.08 : 0.068, 0.0062, -0.0207, 0.058, label.long ? -0.055 : -0.045);
  else if (label) {
    const zc = label.long ? -0.099 : -0.074, len = label.long ? 0.068 : 0.03, r = 0.02 + 0.00012, arc = 0.5;
    const g = new THREE.CylinderGeometry(r, r, len, 8, 1, true, 1.5 * PI - arc / 2, arc);
    g.rotateX(PI / 2);
    const mesh = new THREE.Mesh(g, labelMat(label.text, col, len / (r * arc), true));
    mesh.position.set(0, 0.045, zc); s.add(mesh);
  }
  return s;
}
