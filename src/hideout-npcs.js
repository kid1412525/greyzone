// ============================================================
// GREYZONE — trader characters in the 3D hideout room (src/hideout3d.js).
// The five traders (src/traders.js) stand at their stations as low-poly
// humanoids built from primitives:
//   灰鷺 by the weapon rack (heron-grey quartermaster, clipboard, headset)
//   岩燕 at the gear shelves (workwear, apron, goggles, helmet in hand)
//   白樺 in the medbay (birch-white coat with red crosses, mask, vial)
//   鴉   behind a junk counter by the exits (black coat, hat, gold trinkets)
//   夜鷹 in the dim corner with a terminal (hood, glowing eyes and tablet)
// Real people (src/chars: one mesh each) do some work with both hands
// (src/chars/work.js), look up at a visitor, stop working when he comes close,
// greet in their own way (work.js GREET) with one line (speech bubble). A lamp hangs in front of each.
// The figures from primitives stand in until the models have loaded.
// Interaction (walk F / click) is wired in hideout3d.js → traders-ui.js openTrader().
// ============================================================
import * as THREE from 'three';
import { TRADER, loyalty } from './traders.js';
import { DATA, loadChars, place } from './chars/assets.js';   // real people (src/chars); the simple figures below stand in until they have loaded
import { CharView, charAtlas } from './chars/view.js';
import { traderOutfit } from './chars/wardrobe.js';
import { WORK, GREET, greetBody } from './chars/work.js';
import './hideout-npcs.css';

const PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => { a = (a + PI) % (2 * PI); if (a < 0) a += 2 * PI; return a - PI; };
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _one = new THREE.Vector3(1, 1, 1);

/** Stations (world): floor position, facing yaw (model faces +z at 0), scale. */
export const NPC_SPOTS = {
  haisagi: { x: 1.98, z: -4.78, ry: -0.35, s: 1.06 },
  iwatsubame: { x: -4.95, z: -4.68, ry: 0.55, s: 0.97 },
  shirakaba: { x: -7.15, z: 2.2, ry: 1.8, s: 0.97 },
  karasu: { x: -3.3, z: 5.6, ry: PI - 0.35, s: 1.0 },
  yotaka: { x: -6.85, z: 5.28, ry: PI - 0.8, s: 1.0 },
};
/** Lamps: angle from the way the trader looks, distance, height, colour, strength. */
const LAMP = { haisagi: [0.55, 0.78, 2.06, 0xffc98a, 3.4], iwatsubame: [-0.55, 0.74, 2.02, 0xffc98a, 3.4], shirakaba: [0.50, 0.76, 2.02, 0xffe2bd, 3.2], karasu: [-0.45, 0.72, 1.98, 0xffbd74, 3.0], yotaka: [0.55, 0.74, 1.98, 0xcdb8ff, 3.2] };
/** One-line greetings when the walker comes close. */
const LINES = {
  haisagi: ['弾は足りてるか？', '銃の手入れを怠るなよ。', '補給なら任せとけ。', '生きて帰ったな。上出来だ。'],
  iwatsubame: ['その防具、継ぎ目が甘いな。', 'いい装備は命を拾う。', '山より灰域の方が厳しいな。', '手入れの良い品なら高く買うぞ。'],
  shirakaba: ['怪我はない？見せて。', '薬は命の値段よ。', '無茶はしないで。', '包帯、ちゃんと持った？'],
  karasu: ['出所は聞かねえよ。', 'ガラクタも金になる。', 'いい物拾ったか？', '光り物は好きだぜ。'],
  yotaka: ['……噂を買いに来たか。', '鍵が要るなら、言え。', '夜は情報が高く売れる。', '見なかったことにしよう。'],
};
/** Gestures of the right (animated) arm: shoulder rx / rz, head pitch, length, oscillation [amp, speed, axis]. */
const GEST = {
  read: { rx: -0.62, rz: 0.05, hp: 0.32, dur: 3.2 },
  inspect: { rx: -0.95, rz: 0.3, hp: 0.22, dur: 2.4, osc: [0.14, 7, 'x'] },
  vial: { rx: -1.05, rz: 0.18, hp: -0.08, dur: 2.8 },
  coin: { rx: -0.5, rz: 0, hp: -0.25, dur: 1.5, osc: [0.3, 15, 'x'] },
  tap: { rx: -0.1, rz: 0, hp: 0.12, dur: 2.2, osc: [0.07, 11, 'x'] },
  wave: { rx: -2.35, rz: -0.25, hp: -0.05, dur: 1.9, osc: [0.28, 9, 'z'] },
};

// ---------------------------------------------------------------- vertex-coloured primitive kit
class VK {
  constructor(Kit, mat, glow, lo) { this.K = new Kit(); this.mat = mat; this.glow = glow; this.seg = lo ? 6 : 8; }
  push(x, y, z, rx = 0, ry = 0, rz = 0) {
    const K = this.K;
    K.stack.push(K.top.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), _one)));
    return this;
  }
  pop() { this.K.pop(); return this; }
  add(g, hex, x, y, z, rx = 0, ry = 0, rz = 0, glowK = 0) {
    const c = new THREE.Color(hex);
    if (glowK) c.multiplyScalar(glowK);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    this.K.put(g, glowK ? this.glow : this.mat, x, y, z, rx, ry, rz);
    return this;
  }
  box(hex, w, h, d, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz); }
  /** Capsule along y (total height len + 2r), optional x / z squash. */
  cap(hex, r, len, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sz = 1) {
    const g = new THREE.CapsuleGeometry(r, len, 3, this.seg);
    if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz);
    return this.add(g, hex, x, y, z, rx, ry, rz);
  }
  ell(hex, a, b, c, x, y, z, rx, ry, rz) { const g = new THREE.SphereGeometry(1, this.seg + 2, this.seg); g.scale(a, b, c); return this.add(g, hex, x, y, z, rx, ry, rz); }
  cyl(hex, rt, rb, h, x, y, z, rx = 0, ry = 0, rz = 0, sz = 1, seg = 0) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg || this.seg + 2);
    if (sz !== 1) g.scale(1, 1, sz);
    return this.add(g, hex, x, y, z, rx, ry, rz);
  }
  tor(hex, r, t, x, y, z, rx = 0, ry = 0, rz = 0, arc = PI * 2) { return this.add(new THREE.TorusGeometry(r, t, 4, 14, arc), hex, x, y, z, rx, ry, rz); }
  gbox(hex, k, w, h, d, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz, k); }
  gell(hex, k, a, b, c, x, y, z) { const g = new THREE.SphereGeometry(1, 8, 6); g.scale(a, b, c); return this.add(g, hex, x, y, z, 0, 0, 0, k); }
  bake(parent, shadow) { this.K.bake(parent, { shadow }); return parent; }
}

/** Arm in shoulder space: upper arm, elbow bend (negative = forearm forward), forearm, hand, prop at the hand. */
function arm(V, o) {
  V.push(0, 0, 0, o.rx || 0, 0, o.rz || 0);
  V.cap(o.sleeve, o.r || 0.052, 0.19, 0, -0.15, 0);
  if (o.band) o.band(V);
  V.push(0, -0.29, 0, o.bend ?? -0.15, 0, 0);
  V.cap(o.fore || o.sleeve, (o.r || 0.052) * 0.9, 0.17, 0, -0.13, 0);
  if (o.cuff) V.cyl(o.cuff, 0.05, 0.05, 0.035, 0, -0.06, 0);
  V.ell(o.hand, 0.038, 0.05, 0.044, 0, -0.29, 0.006);
  if (o.prop) o.prop(V);
  V.pop(); V.pop();
}

// ---------------------------------------------------------------- the five traders
// Each look: colours + body / torso / head / right-arm (animated) / left-arm (static) details.
const SKIN_EYE = 0x1a1410;
function faceBase(V, skin, { brows = 0x3a2c22, eye = SKIN_EYE, noseK = 1 } = {}) {
  V.ell(skin, 0.1, 0.122, 0.11, 0, 0.11, 0.005);
  for (const s of [-1, 1]) {
    V.box(eye, 0.026, 0.012, 0.01, s * 0.04, 0.125, 0.104);
    V.box(brows, 0.034, 0.01, 0.012, s * 0.041, 0.147, 0.1, 0, 0, s * -0.12);
    V.ell(skin, 0.016, 0.03, 0.02, s * 0.1, 0.11, -0.005);
  }
  V.box(skin, 0.022, 0.04 * noseK, 0.03, 0, 0.098, 0.112, 0.25);
}

const LOOKS = {
  // 補給屋「灰鷺」 — tall heron-grey quartermaster: field cap with a black crest, headset, grey beard, bandolier, clipboard
  haisagi: {
    gest: 'read', rest: { rx: 0.05, rz: -0.06 },
    body(V) {
      const P = 0x474c4a;
      for (const s of [-1, 1]) {
        V.box(0x1c1b19, 0.12, 0.09, 0.26, s * 0.1, 0.045, 0.035);
        V.cap(P, 0.068, 0.62, s * 0.1, 0.5, 0);
        V.box(0x2b2d2c, 0.1, 0.1, 0.05, s * 0.1, 0.48, 0.06);
        V.box(0x3e4240, 0.05, 0.13, 0.09, s * 0.17, 0.7, 0.0);
      }
      V.box(P, 0.32, 0.18, 0.2, 0, 0.9, 0);
    },
    torso(V) {
      const J = 0x7f8783, JD = 0x5e6562;
      V.cap(J, 0.15, 0.2, 0, 0.27, 0, 0, 0, 0, 1.18, 0.72);
      V.cap(J, 0.07, 0.28, 0, 0.47, 0, 0, 0, PI / 2);
      V.cyl(0xc39a74, 0.045, 0.05, 0.1, 0, 0.56, 0);
      V.cyl(0xd8dad2, 0.075, 0.085, 0.07, 0, 0.53, 0);   // pale scarf
      V.box(JD, 0.012, 0.42, 0.01, 0.0, 0.27, 0.11);
      V.box(0x111214, 0.34, 0.05, 0.22, 0, 0.0, 0);       // belt
      V.box(0xb08a40, 0.05, 0.04, 0.01, 0, 0.0, 0.112);
      // bandolier with brass rounds (left shoulder → right hip)
      V.push(0, 0.27, 0.112, 0, 0, 0.6);
      V.box(0x5a4026, 0.055, 0.62, 0.02, 0, 0, 0);
      for (let i = 0; i < 7; i++) V.box(0xc9a24a, 0.035, 0.018, 0.02, 0, -0.24 + i * 0.08, 0.012);
      V.pop();
      for (const x of [-0.1, 0.1]) V.box(0x4a5236, 0.085, 0.1, 0.05, x, 0.1, 0.11);
      V.box(0x2d3a5a, 0.06, 0.07, 0.01, 0.19, 0.42, 0.05, 0, 0.5, 0);   // shoulder patch
      V.push(0.215, 0.47, 0); arm(V, { rx: 0.04, rz: 0.08, bend: -0.2, sleeve: J, hand: 0x2a2826 }); V.pop();
    },
    head(V) {
      const C = 0x5b605c;
      faceBase(V, 0xc39a74, { brows: 0xb8b8b0 });
      V.ell(0xa8a8a0, 0.085, 0.07, 0.06, 0, 0.03, 0.055);   // beard
      V.box(0xa8a8a0, 0.075, 0.02, 0.02, 0, 0.074, 0.108);
      V.ell(C, 0.112, 0.07, 0.118, 0, 0.19, -0.005);
      V.cyl(C, 0.112, 0.112, 0.05, 0, 0.17, -0.005);
      V.box(C, 0.17, 0.012, 0.09, 0, 0.162, 0.12, 0.15);
      for (const x of [-0.012, 0.012]) V.box(0x101112, 0.012, 0.012, 0.2, x, 0.21, -0.15, 0.55);   // black crest plumes
      V.ell(0x161718, 0.03, 0.045, 0.04, 0.108, 0.115, 0);   // headset cup + boom mic
      V.box(0x161718, 0.012, 0.11, 0.012, 0.11, 0.18, 0, 0, 0, 0.1);
      V.box(0x161718, 0.008, 0.008, 0.11, 0.085, 0.065, 0.07, 0, -0.55);
    },
    arm(V) {
      arm(V, {
        rx: 0, rz: -0.06, bend: -1.3, sleeve: 0x7f8783, hand: 0x2a2826,
        prop(V2) {
          V2.box(0x8a6a45, 0.2, 0.28, 0.012, 0, -0.42, 0.035);
          V2.box(0xe8e4d8, 0.18, 0.24, 0.004, 0, -0.43, 0.043);
          for (let i = 0; i < 5; i++) V2.box(0x55585a, 0.12, 0.006, 0.002, -0.01, -0.36 - i * 0.035, 0.046);
          V2.box(0xa6abaf, 0.07, 0.03, 0.016, 0, -0.3, 0.045);
        },
      });
    },
  },
  // 装具屋「岩燕」 — stocky outfitter in brown workwear: leather apron, red scarf, goggles, helmet under the arm, wrench
  iwatsubame: {
    gest: 'inspect', chest: 1.28, rest: { rx: 0, rz: -0.1 },
    body(V) {
      const P = 0x4e3922;
      for (const s of [-1, 1]) {
        V.box(0x2a1d12, 0.13, 0.1, 0.27, s * 0.105, 0.05, 0.035);
        V.cap(P, 0.072, 0.6, s * 0.105, 0.5, 0);
        V.box(0x3a2a18, 0.11, 0.11, 0.05, s * 0.105, 0.47, 0.06);
      }
      V.box(P, 0.35, 0.18, 0.21, 0, 0.9, 0);
      V.box(0x3a2a1c, 0.31, 0.44, 0.02, 0, 0.66, 0.12);   // lower apron
      for (const s of [-1, 1]) V.box(0x2a1d12, 0.08, 0.1, 0.07, s * 0.19, 0.86, 0.06);
      V.box(0x6a4b2d, 0.02, 0.18, 0.02, 0.21, 0.76, 0.03); V.box(0x8a8f93, 0.08, 0.03, 0.03, 0.21, 0.86, 0.03);
    },
    torso(V) {
      const J = 0x6b4f30;
      V.cap(J, 0.155, 0.2, 0, 0.27, 0, 0, 0, 0, 1.28, 0.74);
      V.cap(J, 0.075, 0.3, 0, 0.47, 0, 0, 0, PI / 2);
      V.cyl(0xb98a63, 0.05, 0.055, 0.1, 0, 0.56, 0);
      V.box(0x3a2a1c, 0.27, 0.3, 0.02, 0, 0.29, 0.118);   // apron bib + straps
      for (const s of [-1, 1]) V.box(0x3a2a1c, 0.03, 0.26, 0.02, s * 0.11, 0.47, 0.06, -0.5);
      V.tor(0xa0442e, 0.07, 0.03, 0, 0.53, 0, PI / 2);    // red scarf
      V.box(0xa0442e, 0.06, 0.15, 0.025, 0.05, 0.43, 0.125, 0, 0, 0.25);
      V.box(0x2a1d12, 0.38, 0.05, 0.23, 0, 0.0, 0);
      V.box(0xc08a42, 0.05, 0.04, 0.01, 0, 0.0, 0.118);
      V.box(0xd8c690, 0.01, 0.09, 0.01, -0.07, 0.36, 0.13);   // pencil in the bib
      V.push(0.235, 0.47, 0);
      arm(V, {
        rx: 0.1, rz: 0.28, bend: -0.95, sleeve: J, fore: 0xb98a63, cuff: 0x4e3922, hand: 0xb98a63,
        prop(V2) {   // helmet held at the hip
          V2.ell(0x3f4a32, 0.13, 0.1, 0.14, 0.02, -0.33, 0.1, 0.4, 0, 0);
          V2.box(0x2a2e24, 0.24, 0.03, 0.26, 0.02, -0.36, 0.08, 0.4);
        },
      });
      V.pop();
    },
    head(V) {
      faceBase(V, 0xb98a63, { brows: 0x2b241c });
      V.ell(0x3a2c20, 0.08, 0.04, 0.05, 0, 0.04, 0.07);   // stubble
      V.ell(0x2b241c, 0.106, 0.06, 0.112, 0, 0.18, -0.012);
      V.ell(0x2b241c, 0.1, 0.1, 0.09, 0, 0.12, -0.035);
      V.tor(0x24201a, 0.108, 0.012, 0, 0.172, 0, PI / 2);   // goggle strap
      for (const s of [-1, 1]) {
        V.cyl(0xc08a42, 0.036, 0.036, 0.03, s * 0.042, 0.19, 0.1, PI / 2 - 0.35);
        V.cyl(0x3a5058, 0.028, 0.028, 0.032, s * 0.042, 0.19, 0.104, PI / 2 - 0.35);
      }
    },
    arm(V) {
      arm(V, {
        rx: 0, rz: -0.1, bend: -0.55, sleeve: 0x6b4f30, fore: 0xb98a63, cuff: 0x4e3922, hand: 0xb98a63,
        prop(V2) {   // wrench
          V2.box(0x8a8f93, 0.022, 0.22, 0.012, 0, -0.36, 0.02);
          V2.box(0x8a8f93, 0.06, 0.035, 0.014, 0, -0.47, 0.02);
        },
      });
    },
  },
  // 衛生兵「白樺」 — birch-white coat (dark bark marks) with red crosses, armband, mask, glasses, stethoscope, vial
  shirakaba: {
    gest: 'vial', chest: 1.08, rest: { rx: 0, rz: -0.05 },
    body(V) {
      const P = 0x58707a, C = 0xe4e1d6;
      for (const s of [-1, 1]) {
        V.box(0xd8d6cf, 0.11, 0.08, 0.24, s * 0.095, 0.04, 0.035);
        V.cap(P, 0.062, 0.62, s * 0.095, 0.5, 0);
      }
      V.box(P, 0.3, 0.18, 0.2, 0, 0.9, 0);
      V.cyl(C, 0.19, 0.25, 0.56, 0, 0.66, 0, 0, 0, 0, 0.8);   // coat skirt
      for (const [a, y, w] of [[0.6, 0.5, 0.05], [-0.4, 0.62, 0.04], [2.4, 0.55, 0.05], [-2.2, 0.7, 0.035], [1.4, 0.45, 0.04]]) {
        const r = 0.25 - (y - 0.38) * 0.1;
        V.box(0x2b2a28, w, 0.008, 0.01, Math.sin(a) * r, y, Math.cos(a) * r * 0.8, 0, a, 0);   // birch-bark marks
      }
    },
    torso(V) {
      const C = 0xe4e1d6, CS = 0xc9c5b8;
      V.cap(C, 0.145, 0.2, 0, 0.27, 0, 0, 0, 0, 1.08, 0.72);
      V.cap(C, 0.066, 0.27, 0, 0.47, 0, 0, 0, PI / 2);
      V.cyl(0xe0bc98, 0.042, 0.047, 0.1, 0, 0.56, 0);
      V.box(0x58707a, 0.09, 0.1, 0.01, 0, 0.46, 0.1);
      for (const s of [-1, 1]) V.box(CS, 0.05, 0.22, 0.01, s * 0.05, 0.38, 0.106, 0, 0, s * 0.3);
      V.box(0xb3271e, 0.065, 0.02, 0.008, 0.08, 0.32, 0.108); V.box(0xb3271e, 0.02, 0.065, 0.008, 0.08, 0.32, 0.108);   // chest cross
      V.box(0xb3271e, 0.13, 0.04, 0.01, 0, 0.32, -0.108); V.box(0xb3271e, 0.04, 0.13, 0.01, 0, 0.32, -0.108);   // back cross
      V.tor(0x2a2c2e, 0.085, 0.007, 0, 0.47, 0.06, -0.35, 0, PI, PI);   // stethoscope
      V.cyl(0xb8bcc0, 0.02, 0.02, 0.012, 0.03, 0.36, 0.11, PI / 2);
      V.box(0x5a8ab0, 0.006, 0.07, 0.006, -0.08, 0.36, 0.108); V.box(0xb3271e, 0.006, 0.07, 0.006, -0.07, 0.36, 0.108);
      for (const [x, y] of [[0.12, 0.15], [-0.12, 0.22], [0.13, 0.42]]) V.box(0x2b2a28, 0.04, 0.007, 0.01, x, y, 0.1, 0, Math.sign(x) * 0.6);
      V.box(0x2b2a28, 0.33, 0.04, 0.215, 0, 0.0, 0);
      V.push(0.205, 0.47, 0);
      arm(V, {
        rx: 0.02, rz: 0.06, bend: -0.3, sleeve: C, hand: 0x7ab0d8,
        band(V2) { V2.cyl(0xf2f0ea, 0.058, 0.058, 0.07, 0, -0.1, 0); V2.box(0xb3271e, 0.04, 0.012, 0.012, 0.03, -0.1, 0.045, 0, 0.6); V2.box(0xb3271e, 0.012, 0.04, 0.012, 0.03, -0.1, 0.045, 0, 0.6); },
        prop(V2) {   // red-cross pouch
          V2.box(0xd8d6cb, 0.2, 0.14, 0.08, 0, -0.37, 0.0);
          V2.box(0xb3271e, 0.06, 0.018, 0.005, 0, -0.37, 0.042); V2.box(0xb3271e, 0.018, 0.06, 0.005, 0, -0.37, 0.042);
        },
      });
      V.pop();
    },
    head(V) {
      faceBase(V, 0xe0bc98, { brows: 0x3a2c22, noseK: 0.8 });
      V.ell(0x3a2c22, 0.106, 0.1, 0.112, 0, 0.145, -0.016);
      V.ell(0x3a2c22, 0.055, 0.055, 0.055, 0, 0.17, -0.125);
      V.ell(0x9cc3c7, 0.092, 0.052, 0.05, 0, 0.06, 0.075);   // surgical mask
      for (const s of [-1, 1]) { V.box(0x9cc3c7, 0.005, 0.005, 0.1, s * 0.09, 0.09, 0.03, 0, s * 0.3); V.tor(0x303232, 0.025, 0.004, s * 0.04, 0.125, 0.113); }
      V.box(0x303232, 0.03, 0.005, 0.005, 0, 0.128, 0.114);
    },
    arm(V) {
      arm(V, {
        rx: 0, rz: -0.05, bend: -1.1, sleeve: 0xe4e1d6, hand: 0x7ab0d8,
        prop(V2) {   // vial
          V2.cyl(0xa8d8e8, 0.013, 0.013, 0.085, 0, -0.33, 0.045);
          V2.cyl(0xc04040, 0.012, 0.012, 0.02, 0, -0.28, 0.045);
          V2.cyl(0x8ac0a0, 0.012, 0.012, 0.04, 0, -0.355, 0.045);
        },
      });
    },
  },
  // 故買屋「鴉」 — black long coat with red lining, wide hat + crow feather, gold chains, rings, a gold tooth, coin
  karasu: {
    gest: 'coin', lean: 0.1, rest: { rx: 0, rz: -0.06 },
    body(V) {
      const P = 0x23262b, C = 0x1b1d22;
      for (const s of [-1, 1]) {
        V.box(0x101010, 0.12, 0.09, 0.27, s * 0.095, 0.045, 0.04);
        V.cap(P, 0.064, 0.62, s * 0.095, 0.5, 0);
      }
      V.box(P, 0.3, 0.18, 0.2, 0, 0.9, 0);
      V.cyl(C, 0.2, 0.29, 0.74, 0, 0.56, 0, 0, 0, 0, 0.8);
      V.box(0x4a1418, 0.05, 0.7, 0.02, 0, 0.56, 0.2, -0.1);   // red lining at the front slit
      V.tor(0xd8aa45, 0.05, 0.005, 0.08, 0.86, 0.165, 0, 0, PI, PI);   // watch chain
    },
    torso(V) {
      const C = 0x1b1d22;
      V.cap(C, 0.148, 0.2, 0, 0.27, 0, 0, 0, 0, 1.15, 0.72);
      V.cap(C, 0.075, 0.3, 0, 0.47, 0, 0, 0, PI / 2);
      V.cyl(0xa98b70, 0.044, 0.048, 0.1, 0, 0.56, 0);
      V.cyl(C, 0.1, 0.085, 0.15, 0, 0.58, -0.012);   // stand-up collar
      V.box(0x6a2a2a, 0.07, 0.12, 0.01, 0, 0.44, 0.106);   // shirt
      for (const s of [-1, 1]) V.box(0x24272d, 0.06, 0.24, 0.012, s * 0.055, 0.37, 0.108, 0, 0, s * 0.3);
      V.tor(0xd8aa45, 0.08, 0.006, 0, 0.47, 0.112, 0, 0, PI, PI);
      V.tor(0xc0c4c8, 0.1, 0.005, 0, 0.48, 0.108, 0, 0, PI, PI);
      V.ell(0xd8aa45, 0.02, 0.026, 0.01, 0, 0.385, 0.118);
      V.ell(0xc0182c, 0.012, 0.012, 0.008, 0, 0.385, 0.128);
      for (const [x, y, c] of [[0.1, 0.42, 0x2a9a5a], [0.12, 0.36, 0xd8aa45], [-0.11, 0.4, 0xc0c4c8], [0.09, 0.3, 0xc0182c]]) V.ell(c, 0.013, 0.013, 0.01, x, y, 0.108);
      for (let i = 0; i < 3; i++) V.box(0xc0c4c8, 0.016, 0.03, 0.004, -0.1 + i * 0.018, 0.27 - i * 0.012, 0.112);   // dog tags
      V.box(0x101112, 0.32, 0.04, 0.215, 0, 0.0, 0);
      V.push(0.215, 0.47, 0);
      arm(V, { rx: 0.18, rz: 0.1, bend: -0.25, sleeve: C, hand: 0xa98b70, prop(V2) { V2.tor(0xd8aa45, 0.02, 0.005, 0, -0.3, 0.02, PI / 2); } });
      V.pop();
    },
    head(V) {
      faceBase(V, 0xa98b70, { brows: 0x15161a, noseK: 1.4 });
      V.box(0xa98b70, 0.02, 0.025, 0.05, 0, 0.088, 0.125, 0.55);   // hooked nose
      V.box(0xd8aa45, 0.014, 0.012, 0.006, 0.012, 0.058, 0.108);   // gold tooth
      V.box(0x3b2a22, 0.05, 0.008, 0.01, -0.01, 0.058, 0.107);
      V.ell(0x2a2420, 0.085, 0.045, 0.05, 0, 0.04, 0.06);
      V.cyl(0x15161a, 0.205, 0.205, 0.012, 0, 0.205, 0, 0.08, 0, 0, 1, 16);   // wide brim
      V.cyl(0x15161a, 0.095, 0.108, 0.13, 0, 0.27, -0.005, 0.08);
      V.cyl(0x5a1a1c, 0.109, 0.109, 0.028, 0, 0.222, -0.004, 0.08);
      V.box(0x0c0c0e, 0.012, 0.035, 0.22, 0.1, 0.3, -0.04, -0.9, 0.3);   // crow feather
      V.box(0x0c0c0e, 0.01, 0.028, 0.16, 0.107, 0.28, -0.02, -0.7, 0.45);
    },
    arm(V) {
      arm(V, {
        rx: 0, rz: -0.06, bend: -1.15, sleeve: 0x1b1d22, hand: 0xa98b70,
        prop(V2) { V2.cyl(0xd8aa45, 0.02, 0.02, 0.005, 0, -0.32, 0.05, PI / 2); V2.tor(0xd8aa45, 0.02, 0.005, 0.01, -0.27, 0.02, PI / 2); },
      });
    },
  },
  // 情報屋「夜鷹」 — hooded cloak with purple trim, face in shadow with glowing eyes, glowing tablet
  yotaka: {
    gest: 'tap', idleP: 0.22, rest: { rx: 0, rz: 0.12 },
    body(V) {
      const P = 0x1a1820, C = 0x2a2436;
      for (const s of [-1, 1]) {
        V.box(0x0f0f12, 0.12, 0.09, 0.26, s * 0.095, 0.045, 0.04);
        V.cap(P, 0.064, 0.62, s * 0.095, 0.5, 0);
      }
      V.box(P, 0.3, 0.18, 0.2, 0, 0.9, 0);
      V.cyl(C, 0.27, 0.4, 0.9, 0, 0.55, 0, 0, 0, 0, 0.85);
      V.box(0x110f16, 0.11, 0.86, 0.02, 0, 0.54, 0.305, -0.11);
      V.cyl(0x6a4ab0, 0.403, 0.403, 0.025, 0, 0.115, 0, 0, 0, 0, 0.85);   // purple hem trim
    },
    torso(V) {
      const C = 0x2a2436;
      V.cap(C, 0.15, 0.2, 0, 0.27, 0, 0, 0, 0, 1.15, 0.72);
      V.cyl(C, 0.17, 0.3, 0.42, 0, 0.32, -0.01, 0, 0, 0, 0.85);   // mantle
      V.cyl(0x1a1622, 0.12, 0.17, 0.1, 0, 0.53, -0.01);
      V.box(0x110f16, 0.1, 0.36, 0.02, 0, 0.3, 0.26, -0.12);
      V.push(0.03, 0.16, 0.27, -0.95, 0.15, 0);   // tablet (screen in the glow pass)
      V.box(0x16161c, 0.25, 0.17, 0.014, 0, 0, 0);
      V.pop();
      V.push(0.205, 0.44, 0.0);
      arm(V, { rx: -0.35, rz: -0.12, bend: -1.25, sleeve: C, hand: 0x1a1820 });
      V.pop();
    },
    torsoGlow(V) {
      V.push(0.03, 0.16, 0.27, -0.95, 0.15, 0);
      V.gbox(0x8a6ad0, 1.9, 0.22, 0.14, 0.004, 0, 0, 0.008);
      V.gbox(0x6fe0ff, 2.2, 0.08, 0.012, 0.005, -0.04, 0.03, 0.009);
      V.gbox(0x6fe0ff, 2.2, 0.12, 0.012, 0.005, 0.0, -0.02, 0.009);
      V.pop();
      V.gell(0x8a6ad0, 2, 0.018, 0.026, 0.01, 0, 0.42, 0.27);   // pendant
    },
    head(V) {
      const C = 0x2a2436;
      V.ell(C, 0.15, 0.165, 0.16, 0, 0.12, -0.02);
      V.cyl(C, 0.0, 0.07, 0.14, 0, 0.26, -0.11, -0.7);
      V.ell(0x0d0b11, 0.098, 0.118, 0.06, 0, 0.1, 0.112);
      V.box(0x1a1622, 0.115, 0.05, 0.03, 0, 0.045, 0.15);
      V.tor(0x6a4ab0, 0.13, 0.008, 0, 0.12, 0.12, 0, 0, 0, PI * 2);
    },
    headGlow(V) { for (const s of [-1, 1]) V.gell(0xb896ff, 2.4, 0.02, 0.009, 0.006, s * 0.034, 0.12, 0.17); },
    arm(V) { arm(V, { rx: 0, rz: 0.12, bend: -1.45, sleeve: 0x2a2436, hand: 0x1a1820 }); },
  },
};

// ---------------------------------------------------------------- the cast
export class RoomNPCs {
  constructor(room) {
    this.room = room;
    this.lo = room.lo; this.hi = room.hi;
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.04 });
    this.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.mats = [this.mat, this.glow];
    this.texs = [];
    this.g = new THREE.Group(); this.g.name = 'traders'; room.scene.add(this.g);
    this.list = []; this.hot = []; this.colliders = []; this.ix = [];
    this.ui = null;
  }

  build() {
    const { Kit } = this.room.lib;
    const mk = () => new VK(Kit, this.mat, this.glow, this.lo);
    for (const [id, sp] of Object.entries(NPC_SPOTS)) {
      const L = LOOKS[id], T = TRADER[id];
      if (!L || !T) continue;
      const root = new THREE.Group(); root.position.set(sp.x, 0, sp.z); root.rotation.y = sp.ry; root.scale.setScalar(sp.s);
      this.g.add(root);
      const body = mk(); L.body(body); body.bake(root, this.hi);
      const torso = new THREE.Group(); torso.position.y = 0.92; root.add(torso);
      const tv = mk(); L.torso(tv); if (L.torsoGlow) L.torsoGlow(tv); tv.bake(torso, this.hi);
      const head = new THREE.Group(); head.position.y = 0.6; head.rotation.order = 'YXZ'; torso.add(head);
      const hv = mk(); L.head(hv); if (L.headGlow) L.headGlow(hv); hv.bake(head, this.hi);
      const armG = new THREE.Group(); armG.position.set(-(L.chest > 1.2 ? 0.235 : 0.212), 0.47, 0); torso.add(armG);
      const av = mk(); L.arm(av); av.bake(armG, this.hi);
      const n = {
        id, T, L, sp, root, torso, head, arm: armG, x: sp.x, z: sp.z, ry: sp.ry, s: sp.s,
        ph: id.length * 1.37 + sp.x, br: 1.5 + (id.charCodeAt(0) % 5) * 0.08,
        hy: 0, ty: 0, hp: L.idleP || 0, g: null, nextG: 3 + Math.random() * 6, cool: 0, sayT: 0, say: '', lastLine: -1,
        headY: (0.92 + 0.6 + 0.11) * sp.s, topY: (0.92 + 0.6 + 0.3) * sp.s + 0.02,
      };
      this.list.push(n);
      // click box (panel view) + walk interaction box + collider
      const hb = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.95 * sp.s, 0.72), this.room.hotMat);
      hb.position.set(sp.x, 0.975 * sp.s, sp.z); hb.rotation.y = sp.ry;
      hb.userData.hot = `tr_${id}`; hb.userData.labelPos = new THREE.Vector3(sp.x, n.topY + 0.18, sp.z);
      this.g.add(hb); this.hot.push(hb);
      const ib = id === 'karasu'
        ? new THREE.Box3(new THREE.Vector3(-4.15, 0, 4.7), new THREE.Vector3(-2.45, 1.95, 6))
        : new THREE.Box3(new THREE.Vector3(sp.x - 0.42, 0, sp.z - 0.42), new THREE.Vector3(sp.x + 0.42, 1.95 * sp.s, sp.z + 0.42));
      this.ix.push({ id: `tr_${id}`, tid: id, kind: 'trader', box: ib, name: `話す — ${T.name}`, sub: `${T.en} ・ ${T.role}` });
      this.colliders.push([sp.x - 0.3, sp.z - 0.3, sp.x + 0.3, sp.z + 0.3]);
    }
    this.buildStations(); this.buildLamps(); loadChars().then(() => this.people());
  }

  /** A lamp with a shade in front of every trader, a little to the side: warm light on the face and on the hands. 「低」: one light that goes to the nearest trader. */
  buildLamps() {
    const V = new VK(this.room.lib.Kit, this.mat, this.glow, this.lo), CEIL = 3.6; this.lamps = [];
    for (const n of this.list) {
      const [a, d, y, c, k] = LAMP[n.id], x = n.x + Math.sin(n.ry + a) * d, z = n.z + Math.cos(n.ry + a) * d, top = y + 0.115;
      V.cyl(0x141516, 0.0045, 0.0045, CEIL - top, x, (CEIL + top) / 2, z); V.cyl(0x141516, 0.020, 0.028, 0.05, x, top - 0.005, z); V.cyl(n.id === 'yotaka' ? 0x2c2838 : 0x2e3a33, 0.040, 0.165, 0.10, x, y + 0.055, z, 0, 0, 0, 1, 16);
      V.add(new THREE.CylinderGeometry(0.150, 0.150, 0.003, 16), c, x, y + 0.004, z, 0, 0, 0, 0.75); V.gell(c, 2.6, 0.034, 0.036, 0.034, x, y - 0.004, z); n.lamp = { x, y: y - 0.06, z, c, k };
      if (!this.lo) this.lamps.push(this.light(n.lamp));
    }
    if (this.lo) { this.lamps.push(this.light(this.list[0].lamp)); this.lit = this.list[0]; this.fade = 1; }
    V.bake(this.g, false);
  }
  light(l) { const L = new THREE.PointLight(l.c, l.k, 3.6, 1.7); L.position.set(l.x, l.y, l.z); L.userData.base = l.k; this.g.add(L); return L; }

  /** Puts the real people on the stations. */
  people() {
    const R = this.room, r = R.R || R.game?.renderer; if (this.dead || !DATA.ready || !r) return; charAtlas(r, this.lo); place('');
    for (const n of this.list) { try { const o = traderOutfit(n.id), g = new THREE.Group(); g.position.set(n.x, 0, n.z); g.rotation.y = n.ry; g.scale.setScalar(n.s * 1.0); this.g.add(g); n.v = new CharView({ root: g, list: o.list, bind: o.bind, gun: null }); n.v.pose.idleT = n.x * 3 + 20; n.idle = o.idle; n.work = { name: o.work, look: 0 }; n.att = 0; n.gests = o.gest; n.root.visible = false; } catch (e) { console.warn('[chars] trader', n.id, e); } }
  }

  /** Station props (world space): ammo cans, a backpack, a medic bag, 鴉's junk counter, 夜鷹's terminal. */
  buildStations() {
    const { Kit, cvs, FONT } = this.room.lib, M = this.room.M;
    const V = new VK(Kit, this.mat, this.glow, this.lo);
    const C = this.colliders;
    // 灰鷺: ammo cans by the rack
    for (const [x, y, z, r] of [[1.5, 0.1, -5.15, 0.1], [1.52, 0.3, -5.14, -0.15], [2.42, 0.1, -5.3, 0.4]]) {
      V.box(0x4a5236, 0.3, 0.2, 0.15, x, y, z, 0, r); V.box(0x2b2e24, 0.12, 0.02, 0.04, x, y + 0.11, z, 0, r);
      V.box(0xd0b040, 0.06, 0.05, 0.003, x - 0.06 * Math.cos(r), y, z + 0.077, 0, r);
    }
    C.push([1.32, -5.3, 1.7, -5.0], [2.25, -5.45, 2.6, -5.15]);
    // 岩燕: backpack at his feet
    V.box(0x4a5236, 0.32, 0.42, 0.22, -5.5, 0.21, -4.5, 0, 0.3); V.box(0x3d4430, 0.28, 0.12, 0.24, -5.5, 0.38, -4.49, 0, 0.3);
    V.box(0x3d4430, 0.22, 0.16, 0.06, -5.46, 0.16, -4.38, 0, 0.3);
    C.push([-5.72, -4.72, -5.28, -4.28]);
    // 白樺: red-cross medic bag
    V.box(0xd8d6cb, 0.42, 0.24, 0.24, -7.3, 0.12, 1.65, 0, 0.2); V.box(0xb3271e, 0.12, 0.035, 0.004, -7.3, 0.14, 1.773, 0, 0.2); V.box(0xb3271e, 0.035, 0.12, 0.004, -7.3, 0.14, 1.773, 0, 0.2);
    V.cyl(0x2a2c2e, 0.02, 0.02, 0.3, -7.3, 0.26, 1.65, 0, 0.2, PI / 2);
    C.push([-7.55, 1.5, -7.05, 1.8]);
    // 鴉: junk counter (two crates + plank) with odds and ends, a pegboard of trinkets behind
    for (const x of [-3.85, -2.75]) V.box(0x5a4630, 0.46, 0.88, 0.42, x, 0.44, 4.98);
    V.box(0x6a4b2d, 1.72, 0.05, 0.52, -3.3, 0.905, 4.98);
    V.box(0x3a2c1e, 1.72, 0.02, 0.02, -3.3, 0.88, 4.72);
    V.cyl(0xb08a40, 0.07, 0.08, 0.03, -3.85, 0.945, 5.0); V.cyl(0xb08a40, 0.008, 0.008, 0.24, -3.85, 1.07, 5.0);   // scale
    V.box(0xb08a40, 0.3, 0.012, 0.012, -3.85, 1.19, 5.0, 0, 0, 0.08);
    for (const s of [-1, 1]) V.cyl(0xb08a40, 0.06, 0.04, 0.015, -3.85 + s * 0.14, 1.1 + s * -0.012, 5.0);
    for (const [x, z, c, h] of [[-3.55, 4.88, 0xa8c8c0, 0.14], [-3.45, 5.06, 0x8ab070, 0.1]]) { V.cyl(c, 0.04, 0.04, h, x, 0.93 + h / 2, z); V.cyl(0x5a4a3a, 0.042, 0.042, 0.02, x, 0.94 + h, z); }
    V.box(0x2a2e2a, 0.24, 0.14, 0.1, -3.0, 1.0, 5.08); V.cyl(0x8a8f93, 0.004, 0.004, 0.26, -2.93, 1.2, 5.1, 0, 0, 0.3);   // radio
    V.cyl(0xd8aa45, 0.035, 0.035, 0.012, -3.22, 0.937, 4.85); V.tor(0xd8aa45, 0.022, 0.004, -3.22, 0.96, 4.83, PI / 2 - 0.4);   // pocket watch
    for (let i = 0; i < 3; i++) V.box(0x141516, 0.07, 0.008, 0.13, -2.7 + i * 0.09, 0.935 + i * 0.008, 4.9, 0, 0.3 * i);   // phones
    V.tor(0xb87333, 0.06, 0.014, -2.55, 0.945, 5.05, PI / 2);   // copper coil
    for (let i = 0; i < 6; i++) V.cyl(0x8a8f93, 0.008, 0.008, 0.05, -3.65 + i * 0.03, 0.935, 5.15, PI / 2, 0, i);
    for (let i = 0; i < 3; i++) V.box(0xd8aa45, 0.1, 0.035, 0.05, -3.1 + i * 0.02, 0.948 + i * 0.035, 5.15);   // gold bars
    V.box(0x3a3a34, 1.6, 0.9, 0.03, -3.3, 1.75, 5.975);   // pegboard
    for (let i = 0; i < 9; i++) {
      const x = -3.95 + i * 0.16, y = 1.95 - (i % 3) * 0.24, c = [0xc0c4c8, 0xd8aa45, 0xb87333][i % 3];
      V.box(0x6a6a64, 0.01, 0.05, 0.03, x, y + 0.08, 5.945);
      if (i % 3 === 0) V.tor(c, 0.04, 0.005, x, y, 5.95, 0, 0, 0, PI * 2);
      else if (i % 3 === 1) V.box(c, 0.03, 0.06, 0.005, x, y, 5.95);
      else { V.box(c, 0.012, 0.1, 0.006, x, y, 5.95); V.box(c, 0.035, 0.02, 0.006, x, y - 0.06, 5.95); }
    }
    V.gell(0xffd9a0, 2.2, 0.03, 0.03, 0.03, -2.62, 1.22, 5.2);   // bare bulb on the counter
    V.cyl(0x161718, 0.004, 0.004, 0.3, -2.62, 1.38, 5.2);
    C.push([-4.15, 4.72, -2.45, 5.27]);
    // 夜鷹: crates with an old CRT terminal, cables, a purple strip
    V.box(0x4a3c2a, 0.6, 0.5, 0.5, -7.45, 0.25, 5.62); V.box(0x3d4430, 0.52, 0.36, 0.46, -7.45, 0.68, 5.62, 0, 0.12);
    V.push(-7.42, 1.03, 5.6, 0, PI - 0.55, 0);
    V.box(0x2a2a28, 0.44, 0.36, 0.38, 0, 0, -0.02); V.box(0x222220, 0.3, 0.26, 0.12, 0, 0, -0.24);
    V.box(0x1c1c1a, 0.4, 0.025, 0.14, 0, -0.2, 0.22, 0.1);
    V.pop();
    V.gbox(0x8a6ad0, 2, 0.6, 0.015, 0.015, -7.45, 0.51, 5.365);
    for (const [x, z, l, r] of [[-7.0, 5.85, 0.8, 0.2], [-7.7, 5.2, 0.7, 1.4]]) V.cyl(0x161616, 0.015, 0.015, l, x, 0.015, z, 0, r, PI / 2);
    C.push([-7.8, 5.3, -7.1, 5.98]);
    V.bake(this.g, this.hi);
    // textured bits: 鴉's sign, 夜鷹's terminal screen
    const signT = cvs(256, 96, (c, w, h) => {
      c.fillStyle = '#d8cfb4'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#2a2420'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#1a1612'; c.font = `900 46px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText('買取', w / 2, 40);
      c.font = `700 20px ${FONT}`; c.fillStyle = '#7a1a16'; c.fillText('何でも・出所不問', w / 2, 76);
    });
    const scrT = cvs(128, 96, (c, w, h) => {
      c.fillStyle = '#0a0612'; c.fillRect(0, 0, w, h);
      c.font = '10px monospace';
      for (let y = 12, i = 0; y < h; y += 11, i++) { c.fillStyle = i % 3 ? '#9a7ae8' : '#6fe0ff'; c.fillText(['> TRACE 07', '  KEY  ##', '> 噂 ////', '  灰域 3F', '> SIGNAL', '  ......', '> _', ''][i] || '', 6, y); }
    });
    this.texs.push(signT, scrT);
    const signM = new THREE.MeshStandardMaterial({ map: signT, roughness: 0.9 });
    const scrM = new THREE.MeshBasicMaterial({ map: scrT, color: new THREE.Color(0xffffff).multiplyScalar(1.3) });
    this.mats.push(signM, scrM); this.scrM = scrM;
    const sk = new Kit();
    sk.plane(signM, 0.6, 0.22, -3.3, 0.62, 4.745, PI);
    sk.push(-7.42, 1.03, 5.6, PI - 0.55);
    sk.plane(scrM, 0.34, 0.26, 0, 0.01, 0.172);
    sk.pop();
    sk.bake(this.g);
  }

  /** Overlay elements (name tags + speech bubbles) inside the room's label layer. */
  mountUI(L) {
    let U = L.querySelector('.h3d-npc-ui');
    if (!U) {
      U = document.createElement('div'); U.className = 'h3d-npc-ui';
      U.innerHTML = this.list.map((n) => `<div class="h3d-npc" data-npc="${n.id}"><div class="h3d-npc-say"></div><div class="h3d-npc-tag"><b></b><em></em></div></div>`).join('');
      L.appendChild(U);
    }
    this.ui = U;
    for (const n of this.list) n.el = U.querySelector(`[data-npc="${n.id}"]`);
  }

  /** Idle animation; the player is the walker (walking) or the camera. */
  frame(t, dt) {
    const R = this.room, walk = R.walking && R.wpose;
    const px = walk ? R.wpose.x : R.cam.position.x, pz = walk ? R.wpose.z : R.cam.position.z, py = walk ? (R.wpose.eye || 1.65) : R.cam.position.y;
    const k = 1 - Math.exp(-dt * 4), kh = 1 - Math.exp(-dt * 5);
    for (const n of this.list) {
      const L = n.L;
      const b = Math.sin(t * n.br + n.ph);
      n.torso.position.y = 0.92 + b * 0.004;
      n.torso.scale.set(1 + b * 0.007, 1 + b * 0.009, 1 + b * 0.012);
      const dx = px - n.x, dz = pz - n.z, dist = Math.hypot(dx, dz);
      const rel = wrap(Math.atan2(dx, dz) - n.ry);
      let wh, wt, wp = L.idleP || 0;
      if (dist < (walk ? 4.6 : 6.5) && Math.abs(rel) < 2.1) {
        wh = clamp(rel, -1.05, 1.05); wt = clamp(rel * 0.3, -0.35, 0.35);
        wp = clamp(-Math.atan2(py - n.headY, Math.max(0.5, dist)), -0.45, 0.4);
      } else {
        const gate = smooth((Math.sin(t * 0.13 + n.ph * 2) - 0.2) * 3);
        wh = 0.5 * Math.sin(t * 0.31 + n.ph) * gate; wt = 0;
      }
      // greeting: wave + speech bubble when the walker comes close and looks at them
      if (walk && dist < 2.7 && t > n.cool) {
        const fx = -Math.sin(R.wpose.yaw), fz = -Math.cos(R.wpose.yaw);
        if ((-dx * fx - dz * fz) / Math.max(0.01, dist) > 0.4) this.greet(n, t);
      }
      // gesture of the right arm
      const seen = dist < (walk ? 4.6 : 6.5) && Math.abs(rel) < 2.1, near = walk && dist < 2.7 && Math.abs(rel) < 2.1; if (n.v && !near && t > n.nextG) n.nextG = t + 2;   // nobody there: goes on working
      if (!n.g && t > n.nextG) n.g = { t0: t, ...GEST[L.gest] };
      let ax = L.rest?.rx || 0, az = L.rest?.rz || 0, gp = 0;
      if (n.g) {
        const G = n.g, u = (t - G.t0) / G.dur;
        if (u >= 1 && !n.v) { n.g = null; n.nextG = t + 6 + Math.random() * 8; }
        else {
          const e = u < 0.25 ? smooth(u / 0.25) : u > 0.75 ? smooth((1 - u) / 0.25) : 1;
          ax += G.rx * e; az += G.rz * e; gp = G.hp * e;
          if (G.osc) { const o = Math.sin((t - G.t0) * G.osc[1]) * G.osc[0] * e; if (G.osc[2] === 'z') az += o; else ax += o; }
        }
      }
      if (n.v) {   // real person: idle clip, gesture on top, the head follows the visitor
        { const q = near ? 1 - Math.exp(-dt * 8) : kh; n.hy += (wh - n.hy) * q; n.hp += (wp - n.hp) * q; } const G = GREET[n.work.name]; if (n.ask && n.ov) { n.ov.f = Math.max(0, (n.ov.f ?? 1) - dt * 3.5); if (!n.ov.f) n.ov = null; } if (n.ask && !n.ov) { n.ask = false; n.ov = { greet: true, t: 0 }; } if (n.g && !n.ov) n.ov = { name: n.gests[Math.floor(Math.random() * n.gests.length)], t: 0 }; if (n.ov) { n.ov.t += dt; if (n.ov.t >= (n.ov.greet ? G.dur : DATA.J.clips[n.ov.name]?.dur || 1)) { n.ov = null; n.g = null; n.nextG = t + 5 + Math.random() * 9; } } const hi = n.ov?.greet;   // a gesture that is running ends first
        // head over the work; a visitor gets a glance now and then, close by all attention
        const W = WORK[n.work.name], want = hi && n.ov.t < (G.wait || 0) ? 0 : near || n.ov ? 1 : seen && Math.sin(t * 0.62 + n.ph * 3) > 0.52 ? 1 : 0, u = (n.att += (want - n.att) * (1 - Math.exp(-dt * (want ? 8 : 2.4)))); n.work.look = near ? u : 0;
        n.v.step(Math.min(dt, 0.05), greetBody(n.work.name, hi ? n.ov.t : undefined, { x: n.x, y: 0, z: n.z, yaw: n.ry, scale: n.s, vx: 0, vz: 0, crouch: 0, aim: 0, pitch: 0, free: true, pose: n.idle, over: n.ov, work: n.work, lookYaw: (W.turn + 0.04 * Math.sin(t * 0.5 + n.ph)) * (1 - u) + n.hy * u * (n.ov && !hi ? 0.6 : 1), lookPitch: -(W.look + 0.03 * Math.sin(t * 0.37 + n.ph)) * (1 - u) - n.hp * 0.7 * u }), 5, this.lo); continue;
      }
      n.arm.rotation.x += (ax - n.arm.rotation.x) * Math.min(1, dt * 14);
      n.arm.rotation.z += (az - n.arm.rotation.z) * Math.min(1, dt * 14);
      n.ty += (wt - n.ty) * k;
      n.torso.rotation.set(L.lean || 0, n.ty, 0);
      n.hy += (wh - n.ty - n.hy) * kh;
      n.hp += (wp + gp - n.hp) * kh;
      n.head.rotation.set(n.hp, n.hy, Math.sin(t * 0.4 + n.ph) * 0.03);
    }
    if (this.lo && this.lit) {   // the one light goes where the visitor is
      let b = this.lit, bd = Math.hypot(px - b.x, pz - b.z) - 0.6; for (const n of this.list) { const d = Math.hypot(px - n.x, pz - n.z); if (d < bd) { bd = d; b = n; } } const q = this.lamps[0]; if (b !== this.lit) { this.fade -= dt * 3; if (this.fade <= 0) { this.lit = b; this.fade = 0; q.position.set(b.lamp.x, b.lamp.y, b.lamp.z); q.color.setHex(b.lamp.c); q.userData.base = b.lamp.k; } } else this.fade = Math.min(1, this.fade + dt * 3); q.intensity = q.userData.base * this.pow * this.fade;
    }
    if (this.scrM) { const f = 1.15 + Math.sin(t * 9.3) * 0.06 + (Math.sin(t * 1.7) > 0.96 ? -0.4 : 0); this.scrM.color.setScalar(f * this.pow); }
  }
  pow = 1;
  setPower(k) { this.pow = 0.15 + 0.85 * Math.min(1, k + 0.25); this.glow.color.setScalar(this.pow); for (const L of this.lamps || []) L.intensity = L.userData.base * this.pow; }

  greet(n, t) {
    const lines = LINES[n.id] || [];
    if (!lines.length) return;
    let i = Math.floor(Math.random() * lines.length);
    if (i === n.lastLine) i = (i + 1) % lines.length;
    n.lastLine = i; n.say = lines[i]; n.sayT = t + 3.8; n.cool = t + 28;
    if (n.v) { n.ask = true; n.g = null; } else if (!n.g) n.g = { t0: t, ...GEST.wave };
    if (n.el) n.el.querySelector('.h3d-npc-say').textContent = n.say;
  }

  /** Position name tags / bubbles (walking only); `target` = trader id under the crosshair. */
  updateUI(target) {
    if (!this.ui) return;
    const R = this.room, w = innerWidth, h = innerHeight, t = R.t, walk = R.walking;
    for (const n of this.list) {
      const el = n.el; if (!el) continue;
      const say = walk && t < n.sayT, tag = walk && target === n.id;
      el.classList.toggle('say', say); el.classList.toggle('tag', tag);
      if (!say && !tag) { if (n.vis) { el.classList.remove('vis'); n.vis = false; } continue; }
      if (tag && !(t - (n.tagT ?? -9) < 1)) {
        n.tagT = t;
        const T = n.T, b = el.querySelector('.h3d-npc-tag');
        let ll = 1; try { ll = loyalty(R.profile, n.id); } catch (e) { /* */ }
        const key = `${T.short}|${ll}`;
        if (n.tagKey !== key) { n.tagKey = key; b.querySelector('b').textContent = T.short; b.querySelector('em').textContent = `${T.name.split('「')[0]} · 信頼度 LL${ll}`; }
      }
      _v.set(n.x, n.topY, n.z).project(R.cam);
      const vis = _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05;
      if (vis !== n.vis) { el.classList.toggle('vis', vis); n.vis = vis; }
      if (vis) el.style.transform = `translate(${((_v.x + 1) / 2 * w).toFixed(0)}px, ${((1 - _v.y) / 2 * h).toFixed(0)}px) translate(-50%, -100%)`;
    }
  }

  stats() { return { traders: this.list.length }; }

  dispose() {
    this.dead = true; for (const n of this.list) { n.v?.dispose(); n.v = null; }
    this.room.scene.remove(this.g);
    this.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
    this.ui?.remove(); this.ui = null;
    this.list = []; this.hot = []; this.ix = []; this.colliders = [];
  }
}
