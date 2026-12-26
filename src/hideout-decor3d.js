// ============================================================
// GREYZONE — 拠点の模様替え, 3D side: builds the decor on display
// (src/hideout-decor.js: catalogue / ownership) at its fixed anchors in
// the hideout room (src/hideout3d.js). Procedural low-poly models with
// shared materials, one Kit merge for every static part; animated bits
// (clock hands, aquarium fish, alert rotor, punching bag) are tiny groups.
// Lights: emissive / additive glows; one real point light for the floor
// lamp (medium / high quality only, created up front so shaders never
// recompile when decor changes).
// A preview id (shop selection) temporarily replaces its slot's item.
// ============================================================
import * as THREE from 'three';
import { DECOR_BY_ID, decorShown } from './hideout-decor.js';

const PI = Math.PI;
const H = 3.6, BEAM_Y = 3.31;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _o = new THREE.Object3D();
const R01 = (s) => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** Give a geometry a flat vertex colour (for the vertex-coloured glow / halo materials). */
function vc(g, hex, k = 1) {
  const c = new THREE.Color(hex).multiplyScalar(k), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const ell = (K, mat, a, b, c, x, y, z, rx = 0, ry = 0, rz = 0, seg = 12) => K.put(new THREE.SphereGeometry(1, seg, Math.max(6, seg * 0.7 | 0)).scale(a, b, c), mat, x, y, z, rx, ry, rz);
/** Cylinder between two world points. */
function rod(K, mat, p0, p1, r, seg = 5, color) {
  _d.subVectors(p1, p0); const len = _d.length(); if (len < 1e-4) return;
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  if (color) vc(g, color[0], color[1]);
  _q.setFromUnitVectors(_up, _d.normalize());
  g.applyMatrix4(_m.compose(_a.addVectors(p0, p1).multiplyScalar(0.5), _q, new THREE.Vector3(1, 1, 1)));
  K.put(g, mat, 0, 0, 0);
}

export class RoomDecor {
  constructor(room) {
    this.room = room; this.lo = room.lo; this.hi = room.hi; this.lib = room.lib;
    this.g = new THREE.Group(); this.g.name = 'decor'; room.scene.add(this.g);
    this.mats = []; this.texs = []; this.tc = new Map(); this.mc = new Map();
    this.anims = []; this.colliders = []; this.sig = ''; this.shown = {}; this.preview = null; this.pow = 1; this.builds = 0;
    this.initMats();
    this.light = null;
    if (!this.lo) { this.light = new THREE.PointLight(0xffb066, 0, 6, 1.6); this.light.position.set(6.42, 1.45, 5.35); room.scene.add(this.light); }
  }

  get profile() { return this.room.profile; }

  // ------------------------------------------------------------ materials / textures
  initMats() {
    const std = (o) => { const m = new THREE.MeshStandardMaterial(o); this.mats.push(m); return m; };
    const basic = (o) => { const m = new THREE.MeshBasicMaterial(o); this.mats.push(m); return m; };
    const glowTex = this.tex('glow', 64, 64, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    this.D = {
      leather: std({ color: 0x5a3020, roughness: 0.48, metalness: 0.05 }),
      leatherD: std({ color: 0x34190f, roughness: 0.55 }),
      chester: std({ color: 0x1d3a2a, roughness: 0.36, metalness: 0.06 }),
      fabric: std({ color: 0x8a6a2a, roughness: 1 }),
      fabricD: std({ color: 0x5e4a1e, roughness: 1 }),
      cream: std({ color: 0xd8d0b8, roughness: 0.42 }),
      chrome: std({ color: 0xd8dce0, metalness: 1, roughness: 0.16 }),
      terra: std({ color: 0x9a5434, roughness: 0.9 }),
      soil: std({ color: 0x2a1e14, roughness: 1 }),
      leaf: std({ color: 0x2f6a32, roughness: 0.7, side: THREE.DoubleSide }),
      leaf2: std({ color: 0x4f8a3a, roughness: 0.75, side: THREE.DoubleSide }),
      fur: std({ color: 0x4a3424, roughness: 1 }),
      furD: std({ color: 0x2a1c14, roughness: 1 }),
      boar: std({ color: 0x3e352c, roughness: 1 }),
      ivory: std({ color: 0xe6dcc4, roughness: 0.5 }),
      marble: std({ color: 0xdcd8d0, roughness: 0.22 }),
      marbleD: std({ color: 0x232326, roughness: 0.25, metalness: 0.1 }),
      lacq: std({ color: 0x1a1612, roughness: 0.3, metalness: 0.1 }),
      bagRed: std({ color: 0x7a1a14, roughness: 0.55 }),
      tape: std({ color: 0xd6d4c8, roughness: 0.8 }),
      board: std({ color: 0x0c0c10, roughness: 0.3, metalness: 0.2 }),
      water: std({ color: 0x2a8ab0, transparent: true, opacity: 0.3, roughness: 0.08, depthWrite: false, emissive: 0x0a4058, emissiveIntensity: 0.6 }),
      glassR: basic({ color: new THREE.Color(1, 0.12, 0.06), transparent: true, opacity: 0.5, depthWrite: false }),
      glowV: basic({ vertexColors: true }),
      glowA: basic({ vertexColors: true }),
      glowB: basic({ vertexColors: true }),
      lantern: basic({ color: new THREE.Color(1, 0.1, 0.035) }),   // linear → stays a saturated red on screen (no tone mapping)
      juke: basic({ color: new THREE.Color(1, 0.4, 0.2).multiplyScalar(1.6) }),
      halo: basic({ map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      beam: basic({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
      fish: basic({ color: 0xffffff }),
    };
    this.glows = ['glowV', 'glowA', 'glowB', 'lantern', 'juke', 'halo', 'beam', 'fish'].map((k) => ({ m: this.D[k], base: this.D[k].color.clone() }));
  }
  tex(key, w, h, draw, repeat = false) {
    let t = this.tc.get(key);
    if (!t) { t = this.lib.cvs(w, h, draw, repeat); this.tc.set(key, t); this.texs.push(t); }
    return t;
  }
  /** Cached material for a canvas texture. */
  texMat(key, make, opts = {}) {
    let m = this.mc.get(key);
    if (!m) {
      const t = make();
      m = opts.basic ? new THREE.MeshBasicMaterial({ map: t, ...opts.o }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, ...(opts.emap ? { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: opts.emap } : {}), ...opts.o });
      if (opts.glow) this.glows.push({ m, base: m.color.clone() });
      this.mc.set(key, m); this.mats.push(m);
    }
    return m;
  }
  /** Additive glow quad (wall wash / floor pool / halo). */
  halo(K, hex, k, w, h, x, y, z, ry = 0, rx = 0) { K.put(vc(new THREE.PlaneGeometry(w, h), hex, k), this.D.halo, x, y, z, rx, ry, 0); }
  bulb(K, mat, hex, k, r, x, y, z, seg = 6) { K.put(vc(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)), hex, k), mat, x, y, z); }
  gbox(K, hex, k, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) { K.put(vc(new THREE.BoxGeometry(w, h, d), hex, k), this.D.glowV, x, y, z, rx, ry, rz); }

  // ------------------------------------------------------------ build
  /** Slot → id to show (equipped, with the shop preview on top). */
  display() {
    const m = this.profile ? decorShown(this.profile) : {};
    const d = this.preview && DECOR_BY_ID[this.preview];
    if (d) m[d.slot] = d.id;
    return m;
  }
  signature() { return JSON.stringify(this.display()); }

  clear() {
    for (const c of [...this.g.children]) { this.g.remove(c); c.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
    this.anims = []; this.colliders = []; this.lampOn = false;
  }

  build() {
    this.clear();
    const shown = this.display();
    this.shown = shown; this.sig = JSON.stringify(shown); this.builds++;
    const K = new this.lib.Kit();
    for (const id of Object.values(shown)) {
      const f = BUILD[id];
      if (!f) continue;
      try { f.call(this, K); } catch (e) { console.warn('[decor3d]', id, e); }
    }
    K.bake(this.g, { shadow: this.hi });
    this.setPower(this.k ?? 1);
  }

  setPower(k) {
    this.k = k;
    this.pow = 0.08 + 0.92 * Math.min(1, k + 0.15);
    for (const { m, base } of this.glows) m.color.copy(base).multiplyScalar(this.pow);
    if (this.light) this.light.intensity = this.lampOn ? 3.4 * this.pow : 0;
  }

  frame(t, dt) {
    for (const f of this.anims) f(t, dt);
  }

  /** Animated group at a world position (its children are in local coords). */
  group(x, y, z, ry = 0) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; this.g.add(g); return g; }

  stats() { return { decor: Object.keys(this.shown).length, decorBuilds: this.builds }; }

  dispose() {
    this.clear();
    this.room.scene.remove(this.g);
    if (this.light) this.room.scene.remove(this.light);
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
    this.mats = []; this.texs = []; this.tc.clear(); this.mc.clear();
  }
}

// ---------------------------------------------------------------- canvas art
const FONT = '"Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif';
function grain(c, w, h, n, a, seed = 3) { const r = R01(seed); for (let i = 0; i < n; i++) { const l = r() * 255 | 0; c.fillStyle = `rgba(${l},${l},${l},${a * r()})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } }
const ART = {
  recruit(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#c9a24a'); g.addColorStop(1, '#8a6a2a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#7a1a14'; c.beginPath(); c.moveTo(0, h * 0.62); c.lineTo(w, h * 0.5); c.lineTo(w, h * 0.6); c.lineTo(0, h * 0.72); c.fill();
    c.fillStyle = '#1e1c16';   // soldier silhouette
    c.beginPath(); c.ellipse(w * 0.5, h * 0.25, 34, 30, 0, PI, 0); c.fill(); c.fillRect(w * 0.5 - 40, h * 0.25 - 2, 80, 8);
    c.beginPath(); c.ellipse(w * 0.5, h * 0.31, 22, 24, 0, 0, PI * 2); c.fill();
    c.beginPath(); c.moveTo(w * 0.24, h * 0.62); c.quadraticCurveTo(w * 0.27, h * 0.37, w * 0.5, h * 0.37); c.quadraticCurveTo(w * 0.73, h * 0.37, w * 0.76, h * 0.62); c.fill();
    c.save(); c.translate(w * 0.62, h * 0.44); c.rotate(-0.9); c.fillRect(-4, -70, 8, 140); c.fillRect(-9, 20, 18, 40); c.restore();
    c.fillStyle = '#f2e6c4'; c.textAlign = 'center'; c.font = `900 44px ${FONT}`; c.fillText('灰域は', w / 2, h * 0.8);
    c.font = `900 30px ${FONT}`; c.fillText('キミを待っている', w / 2, h * 0.89);
    c.fillStyle = '#2a1a10'; c.font = `700 13px ${FONT}`; c.fillText('第七避難壕 募兵事務所', w / 2, h * 0.96);
    c.strokeStyle = 'rgba(122,26,20,.8)'; c.lineWidth = 3; c.beginPath(); c.arc(w * 0.82, h * 0.1, 24, 0, PI * 2); c.stroke();
    c.fillStyle = 'rgba(122,26,20,.85)'; c.font = `900 16px ${FONT}`; c.fillText('急募', w * 0.82, h * 0.1 + 6);
    grain(c, w, h, 900, 0.12);
  },
  tour(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h * 0.7); g.addColorStop(0, '#3a2050'); g.addColorStop(0.55, '#d0603a'); g.addColorStop(1, '#f0b060');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffe2a0'; c.beginPath(); c.arc(w * 0.62, h * 0.5, 40, 0, PI * 2); c.fill();
    c.fillStyle = '#1e1622';   // ruined skyline
    const r = R01(9); let x = 0;
    while (x < w) { const bw = 14 + r() * 26, bh = 40 + r() * 110; c.fillRect(x, h * 0.66 - bh, bw, bh + 4); if (r() < 0.4) { c.clearRect(x + bw * 0.3, h * 0.66 - bh, bw * 0.4, 10); } x += bw + 2; }
    c.fillStyle = '#2a2230'; c.fillRect(0, h * 0.66, w, h * 0.34);
    c.fillStyle = '#ffe2a0'; c.textAlign = 'center'; c.font = `900 34px ${FONT}`; c.fillText('ようこそ', w / 2, h * 0.79);
    c.font = `900 42px ${FONT}`; c.fillText('灰域へ', w / 2, h * 0.9);
    c.fillStyle = '#c8a8d8'; c.font = '700 14px monospace'; c.fillText('GREYZONE TOURS', w / 2, h * 0.1);
    c.fillStyle = '#9a8aa0'; c.font = `600 11px ${FONT}`; c.fillText('※ 生還は保証しません', w / 2, h * 0.97);
    grain(c, w, h, 700, 0.1, 5);
  },
  flag(c, w, h) {
    c.fillStyle = '#2f3524'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#c8a050'; c.fillRect(0, 0, w, 8); c.fillRect(0, h - 8, w, 8);
    c.strokeStyle = '#c8a050'; c.lineWidth = 4; c.beginPath(); c.arc(w * 0.3, h / 2, 46, 0, PI * 2); c.stroke();
    c.fillStyle = '#d6d4c4';   // heron emblem
    c.beginPath(); c.ellipse(w * 0.3, h * 0.56, 22, 13, -0.3, 0, PI * 2); c.fill();
    c.lineWidth = 6; c.strokeStyle = '#d6d4c4'; c.beginPath(); c.moveTo(w * 0.3 + 14, h * 0.5); c.quadraticCurveTo(w * 0.3 + 26, h * 0.28, w * 0.3 + 10, h * 0.27); c.stroke();
    c.beginPath(); c.moveTo(w * 0.3 + 8, h * 0.25); c.lineTo(w * 0.3 - 16, h * 0.3); c.lineTo(w * 0.3 + 8, h * 0.29); c.fill();
    c.lineWidth = 3; c.beginPath(); c.moveTo(w * 0.3 - 4, h * 0.65); c.lineTo(w * 0.3 - 6, h * 0.8); c.moveTo(w * 0.3 + 4, h * 0.65); c.lineTo(w * 0.3 + 6, h * 0.8); c.stroke();
    c.fillStyle = '#e8dcb0'; c.textAlign = 'left'; c.font = `900 30px ${FONT}`; c.fillText('第七避難壕', w * 0.52, h * 0.47);
    c.fillStyle = '#c8a050'; c.font = '700 20px monospace'; c.fillText('B-07  1st', w * 0.53, h * 0.68);
  },
  flagHunt(c, w, h) {      // a horned mask over three crossed-out marks
    c.fillStyle = '#5c1512'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a0d0b'; c.fillRect(0, h * 0.84, w, h * 0.16);
    c.fillStyle = '#c9a04a'; c.fillRect(0, h * 0.835, w, 4); c.fillRect(0, 0, w, 10);
    const x = w * 0.29, y = h * 0.44; c.save(); c.translate(x, y); c.scale(1.18, 1.18); c.fillStyle = '#e6dcc0';
    for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.beginPath(); c.moveTo(0, -46); c.lineTo(22, -48); c.quadraticCurveTo(50, -58, 46, -92); c.quadraticCurveTo(70, -62, 48, -34); c.lineTo(50, 8); c.quadraticCurveTo(44, 44, 18, 58); c.lineTo(0, 64); c.fill();
      c.fillStyle = '#5c1512'; c.beginPath(); c.moveTo(10, -6); c.lineTo(40, -20); c.quadraticCurveTo(38, 2, 18, 4); c.fill(); c.beginPath(); c.moveTo(0, 30); c.lineTo(26, 26); c.lineTo(22, 40); c.lineTo(0, 44); c.fill();
      c.fillStyle = '#e6dcc0'; c.beginPath(); c.moveTo(12, 29); c.lineTo(21, 27); c.lineTo(15, 43); c.fill(); c.restore(); }
    c.fillStyle = '#5c1512'; c.beginPath(); c.moveTo(0, 6); c.lineTo(5, 20); c.lineTo(-5, 20); c.fill(); c.restore();
    c.fillStyle = '#e6dcc0'; c.textAlign = 'left'; c.font = `900 82px ${FONT}`; c.fillText('首領', w * 0.55, h * 0.4); c.fillText('討伐', w * 0.55, h * 0.7);
    c.fillStyle = '#c9a04a'; c.font = '700 24px monospace'; c.fillText('BOSS RAID', w * 0.555, h * 0.945);
    c.strokeStyle = '#c9a04a'; c.lineWidth = 5; for (let i = 0; i < 3; i++) { const q = w * (0.12 + i * 0.12), r = h * 0.92; c.beginPath(); c.moveTo(q - 12, r - 12); c.lineTo(q + 12, r + 12); c.moveTo(q + 12, r - 12); c.lineTo(q - 12, r + 12); c.stroke(); }
    grain(c, w, h, 5000, 0.14, 31);
  },
  hunt(c, w, h) {
    c.fillStyle = '#cbb98f'; c.fillRect(0, 0, w, h); grain(c, w, h, 2600, 0.16, 41);
    c.strokeStyle = '#2a2018'; c.lineWidth = 3; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = '#2a2018'; c.textAlign = 'center';
    c.font = `900 46px ${FONT}`; c.fillText('手配書', w / 2, 62); c.font = '700 12px monospace'; c.fillText('WANTED', w / 2, 82);
    c.fillStyle = '#8f8263'; c.fillRect(48, 94, w - 96, 138); c.fillStyle = '#241c16';      // a man with a face shield
    c.beginPath(); c.moveTo(60, 232); c.quadraticCurveTo(66, 184, 104, 178); c.lineTo(152, 178); c.quadraticCurveTo(190, 184, 196, 232); c.fill();
    c.beginPath(); c.ellipse(128, 146, 30, 36, 0, 0, PI * 2); c.fill(); c.fillStyle = '#8f8263'; c.fillRect(107, 138, 42, 7);
    c.fillStyle = '#2a2018'; c.font = `800 21px ${FONT}`; c.fillText('区域の首領 三名', w / 2, 264); c.font = `700 13px ${FONT}`; c.fillText('灰域治安組合 発行', w / 2, 342);
    c.font = `900 22px ${FONT}`; c.fillText('生死を問わず', w / 2, 300);
    c.save(); c.translate(w * 0.62, h * 0.55); c.rotate(-0.24); c.strokeStyle = 'rgba(176,26,18,.86)'; c.fillStyle = 'rgba(176,26,18,.88)'; c.lineWidth = 6; c.strokeRect(-76, -32, 152, 64); c.font = `900 42px ${FONT}`; c.textBaseline = 'middle'; c.fillText('討伐済', 0, 3); c.restore();
  },
  neonHunt(c, w, h) {
    c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle';
    const glow = (txt, font, y, col, blur) => { c.font = font; c.shadowColor = col; for (const b of [blur, blur * 0.5]) { c.shadowBlur = b; c.fillStyle = col; c.fillText(txt, w / 2, y); } c.shadowBlur = 0; c.fillStyle = 'rgba(255,240,230,.75)'; c.fillText(txt, w / 2, y); };
    glow('討伐', `900 96px ${FONT}`, h * 0.42, '#ff3a24', 28); glow('B O S S   R A I D', '700 26px monospace', h * 0.84, '#ffb040', 16);
  },
  opmap(c, w, h) {
    c.fillStyle = '#cfc6a6'; c.fillRect(0, 0, w, h);
    const r = R01(21);
    c.fillStyle = 'rgba(70,110,150,.55)'; c.beginPath(); c.moveTo(w, 0); c.lineTo(w * 0.82, 0); c.bezierCurveTo(w * 0.78, h * 0.4, w * 0.88, h * 0.6, w * 0.8, h); c.lineTo(w, h); c.fill();
    c.strokeStyle = 'rgba(90,110,70,.5)'; c.lineWidth = 1;
    for (let i = 0; i < 22; i++) { const cx = r() * w * 0.8, cy = r() * h; c.beginPath(); for (let k = 0; k < 3; k++) c.ellipse(cx, cy, 12 + k * 10, 8 + k * 7, r(), 0, PI * 2); c.stroke(); }
    c.fillStyle = 'rgba(60,60,60,.55)'; for (let i = 0; i < 40; i++) c.fillRect(r() * w * 0.8, r() * h, 4 + r() * 10, 3 + r() * 8);
    c.strokeStyle = 'rgba(40,40,40,.7)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, h * 0.7); c.bezierCurveTo(w * 0.3, h * 0.4, w * 0.5, h * 0.9, w * 0.8, h * 0.45); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; for (let x = 0; x < w; x += 42) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 42) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.fillStyle = '#2a2a2a'; c.font = `800 15px ${FONT}`;
    for (const [t, x, y] of [['旧市街', 0.18, 0.32], ['工業地帯', 0.42, 0.62], ['研究所', 0.6, 0.22], ['港湾', 0.7, 0.8], ['北部森林', 0.08, 0.86]]) c.fillText(t, w * x, h * y);
    c.strokeStyle = '#a3241c'; c.lineWidth = 3; for (const [x, y] of [[0.3, 0.45], [0.62, 0.3], [0.5, 0.7]]) { c.beginPath(); c.arc(w * x, h * y, 12, 0, PI * 2); c.stroke(); }
    c.setLineDash([6, 4]); c.beginPath(); c.moveTo(w * 0.3, h * 0.45); c.lineTo(w * 0.62, h * 0.3); c.lineTo(w * 0.5, h * 0.7); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#1e1e1e'; c.font = `900 20px ${FONT}`; c.fillText('灰域 全域図', 12, 26);
  },
  clock(c, w, h) {
    c.fillStyle = '#ece6d2'; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, PI * 2); c.fill();
    c.fillStyle = '#1a1814'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 60; i++) { const a = (i / 60) * PI * 2; c.save(); c.translate(w / 2, h / 2); c.rotate(a); c.fillRect(-1, -w / 2 + 8, i % 5 ? 2 : 5, i % 5 ? 8 : 16); c.restore(); }
    c.font = `700 26px ${FONT}`;
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * PI * 2; c.fillText(String(i), w / 2 + Math.sin(a) * w * 0.34, h / 2 - Math.cos(a) * h * 0.34); }
    c.font = '700 12px monospace'; c.fillStyle = '#7a1a14'; c.fillText('SHELTER B-07', w / 2, h * 0.66);
  },
  rugMil(c, w, h) {
    c.fillStyle = '#4a5236'; c.fillRect(0, 0, w, h);
    grain(c, w, h, 2500, 0.18, 7);
    c.strokeStyle = '#2e3422'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14);
    c.strokeStyle = '#a89a6a'; c.lineWidth = 4; c.strokeRect(22, 22, w - 44, h - 44);
    c.fillStyle = 'rgba(168,154,106,.55)'; c.font = '900 26px monospace'; c.textAlign = 'center'; c.fillText('B-07', w / 2, h / 2 + 9);
  },
  rugPersia(c, w, h) {
    c.fillStyle = '#7a1418'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1c2450'; c.fillRect(0, 0, w, 22); c.fillRect(0, h - 22, w, 22); c.fillRect(0, 0, 22, h); c.fillRect(w - 22, 0, 22, h);
    c.strokeStyle = '#d0a050'; c.lineWidth = 2; c.strokeRect(25, 25, w - 50, h - 50); c.strokeRect(4, 4, w - 8, h - 8);
    c.fillStyle = '#d0a050'; for (let x = 12; x < w; x += 16) { c.fillRect(x, 9, 5, 5); c.fillRect(x, h - 14, 5, 5); } for (let y = 12; y < h; y += 16) { c.fillRect(9, y, 5, 5); c.fillRect(w - 14, y, 5, 5); }
    const cx = w / 2, cy = h / 2;
    c.fillStyle = '#1c2450'; c.beginPath(); c.moveTo(cx - 70, cy); c.lineTo(cx, cy - 48); c.lineTo(cx + 70, cy); c.lineTo(cx, cy + 48); c.fill();
    c.fillStyle = '#d0a050'; c.beginPath(); c.ellipse(cx, cy, 30, 20, 0, 0, PI * 2); c.fill();
    c.fillStyle = '#7a1418'; c.beginPath(); c.ellipse(cx, cy, 16, 10, 0, 0, PI * 2); c.fill();
    c.fillStyle = 'rgba(208,160,80,.75)';
    for (const [x, y] of [[40, 40], [w - 40, 40], [40, h - 40], [w - 40, h - 40]]) { c.beginPath(); c.moveTo(x - 14, y); c.lineTo(x, y - 10); c.lineTo(x + 14, y); c.lineTo(x, y + 10); c.fill(); }
    c.fillStyle = 'rgba(230,220,196,.35)'; for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2; c.beginPath(); c.arc(cx + Math.cos(a) * 92, cy + Math.sin(a) * 52, 4, 0, PI * 2); c.fill(); }
    grain(c, w, h, 1500, 0.12, 11);
  },
  carpet(c, w, h) {
    c.fillStyle = '#8a1016'; c.fillRect(0, 0, w, h);
    grain(c, w, h, 600, 0.14, 13);
    c.fillStyle = '#d0a050'; c.fillRect(5, 0, 2, h); c.fillRect(w - 7, 0, 2, h);
    c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(0, 0, 4, h); c.fillRect(w - 4, 0, 4, h);
  },
  neon(c, w, h) {
    c.clearRect(0, 0, w, h);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const glow = (txt, font, y, col, blur) => { c.font = font; c.shadowColor = col; for (const b of [blur, blur * 0.5]) { c.shadowBlur = b; c.fillStyle = col; c.fillText(txt, w / 2, y); } c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillText(txt, w / 2, y); };
    glow('灰域', `900 92px ${FONT}`, h * 0.42, '#ff3f9a', 28);
    glow('G R E Y Z O N E', '700 26px monospace', h * 0.84, '#3fd8ff', 16);
  },
  screen(c, w, h) {
    c.fillStyle = '#05060e'; c.fillRect(0, 0, w, h);
    const r = R01(17); c.fillStyle = '#9ab0ff'; for (let i = 0; i < 40; i++) c.fillRect(r() * w, r() * h, 1, 1);
    const inv = ['01100110', '11111111', '11011011', '01100110'];
    const cols = ['#7dff8a', '#ff6ad0', '#ffd25a'];
    for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) inv.forEach((ln, j) => { for (let i = 0; i < 8; i++) if (ln[i] === '1') { c.fillStyle = cols[row]; c.fillRect(14 + k * 28 + i * 2, 12 + row * 18 + j * 2, 2, 2); } });
    c.fillStyle = '#6fe0ff'; c.fillRect(w / 2 - 6, h - 14, 12, 5); c.fillRect(w / 2 - 1, h - 18, 2, 4);
    c.fillStyle = '#fff'; c.font = '8px monospace'; c.fillText('SCORE 00720', 4, 8);
  },
  marquee(c, w, h) {
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#3a0a5a'); g.addColorStop(0.5, '#a0205a'); g.addColorStop(1, '#3a0a5a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffe070'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 22px monospace'; c.fillText('GREY INVADERS', w / 2, h / 2 + 1);
  },
  tank(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a7ab0'); g.addColorStop(1, '#0a2a40');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = R01(29); c.fillStyle = 'rgba(40,120,70,.8)';
    for (let i = 0; i < 18; i++) { const x = r() * w, hh = 14 + r() * 34; c.beginPath(); c.moveTo(x - 3, h); c.quadraticCurveTo(x + (r() - 0.5) * 14, h - hh * 0.6, x, h - hh); c.quadraticCurveTo(x + 4, h - hh * 0.5, x + 3, h); c.fill(); }
  },
};

// ---------------------------------------------------------------- the models (called with this = RoomDecor)
function garland(K) {
  const D = this.D, gaps = [[-4.6, -1.6], [-1.6, 1.4], [1.4, 4.4]];
  const xsA = [-7.5, -4.5, -1.5, 1.5, 4.5, 7.2], xsB = [-7.6, -6, -3, 0, 3, 6, 7.3];
  const cols = [[0xffd9a0, 2.2], [0xffa030, 2.2], [0xff3a2a, 2.2], [0x50ff70, 2.0], [0x4a90ff, 2.4]];
  const step = this.lo ? 0.7 : 0.42;
  let bi = 0;
  gaps.forEach(([za, zb], gi) => {
    const xs = gi === 1 ? xsB : xsA;
    for (let i = 0; i < xs.length - 1; i++) {
      const z0 = i % 2 ? zb : za, z1 = i % 2 ? za : zb;
      const p0 = new THREE.Vector3(xs[i], BEAM_Y, z0), p1 = new THREE.Vector3(xs[i + 1], BEAM_Y, z1);
      const len = p0.distanceTo(p1), sag = 0.18 + len * 0.035;
      const at = (u) => new THREE.Vector3(p0.x + (p1.x - p0.x) * u, BEAM_Y - 4 * u * (1 - u) * sag, p0.z + (p1.z - p0.z) * u);
      const n = 8;
      for (let s = 0; s < n; s++) rod(K, this.room.M.black, at(s / n), at((s + 1) / n), 0.006, 3);
      const nb = Math.max(2, Math.round(len / step));
      for (let s = 1; s < nb; s++) {
        const p = at(s / nb), [c, k] = cols[bi % cols.length];
        this.bulb(K, bi % 2 ? D.glowA : D.glowB, c, k, 0.032, p.x, p.y - 0.045, p.z);
        bi++;
      }
    }
  });
  const ga = D.glowA, gb = D.glowB;
  this.anims.push((t) => {
    const a = 0.75 + 0.25 * Math.sin(t * 1.3), b = 0.75 + 0.25 * Math.sin(t * 1.3 + PI);
    ga.color.setScalar(a * this.pow); gb.color.setScalar(b * this.pow);
  });
}

function lantern(K) {
  const D = this.D, M = this.room.M;
  for (const z of [-4.6, -1.6, 1.4, 4.4]) for (const x of [-6.5, -2.2, 2.2, 6.5]) {
    const y = 2.62 + ((x * 7 + z * 3) % 3 === 0 ? 0.08 : 0) - (Math.abs(x) < 3 ? 0.06 : 0);
    K.cyl(M.black, 0.005, BEAM_Y - (y + 0.3), x, (BEAM_Y + y + 0.3) / 2, z, { seg: 3 });
    K.cyl(M.black, 0.085, 0.045, x, y + 0.28, z, { seg: 10 });
    ell(K, D.lantern, 0.2, 0.26, 0.2, x, y, z, 0, 0, 0, this.lo ? 8 : 12);
    for (const [dy, r] of [[0, 0.202], [0.13, 0.172], [-0.13, 0.172]]) K.torus(M.black, r, 0.004, x, y + dy, z, PI / 2);
    K.cyl(M.black, 0.075, 0.04, x, y - 0.27, z, { seg: 10 });
    K.box(D.bagRed, 0.02, 0.14, 0.02, x, y - 0.36, z);
  }
}

const neon = neonSign('neon', 0xff3f9a), neon_hunt = neonSign('neonHunt', 0xff3a24);
function neonSign(art, tint) { return function (K) {
  const D = this.D, z = 6;
  K.push(5.0, 0, z, PI);
  K.box(D.board, 1.95, 0.66, 0.03, 0, 2.55, 0.04);
  for (const x of [-0.85, 0.85]) for (const y of [2.3, 2.8]) K.cyl(this.room.M.alu, 0.012, 0.05, x, y, 0.03, { axis: 'z', seg: 6 });
  const nm = this.texMat(art, () => this.tex(art, 512, 160, ART[art]), { basic: true, glow: true, o: { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.6, 1.6, 1.6) } });
  K.plane(nm, 1.9, 0.6, 0, 2.55, 0.062);
  this.halo(K, tint, 0.55, 3.2, 1.7, 0, 2.55, 0.012);
  K.pop();
  this.anims.push((t) => { const f = Math.sin(t * 0.7) > 0.97 && Math.sin(t * 31) > 0 ? 0.35 : 1; nm.color.setScalar(1.6 * f * this.pow); });
}; }

function lamp(K) {
  const D = this.D, M = this.room.M, x = 6.42, z = 5.52;
  K.cyl(M.black, 0.17, 0.03, x, 0.015, z, { seg: 14 });
  K.cyl(M.brass, 0.014, 1.42, x, 0.74, z, { seg: 6 });
  K.put(new THREE.CylinderGeometry(0.15, 0.25, 0.3, 16, 1, true), D.cream, x, 1.52, z);
  K.put(vc(new THREE.CylinderGeometry(0.145, 0.245, 0.29, 16, 1, true).scale(-1, 1, 1), 0xffc888, 1.25), D.glowV, x, 1.52, z);   // lit inside (inverted faces)
  this.bulb(K, D.glowV, 0xffe0b0, 2.4, 0.045, x, 1.45, z, 8);
  this.halo(K, 0xffa050, 0.55, 2.6, 2.6, x, 0.012, z - 0.4, 0, -PI / 2);
  this.halo(K, 0xffa050, 0.42, 2.2, 1.8, x, 1.5, 5.985, PI);
  this.lampOn = true;
  this.colliders.push([x - 0.19, z - 0.19, x + 0.19, z + 0.19]);
}

function alert(K) {
  const D = this.D, M = this.room.M, x = 9.0, y = 2.95;
  K.box(M.steelD, 0.12, 0.06, 0.2, x, y + 0.13, 5.9);
  K.cyl(M.black, 0.09, 0.05, x, y + 0.08, 5.8, { seg: 12 });
  K.put(new THREE.SphereGeometry(0.085, 12, 8, 0, PI * 2, 0, PI / 2).scale(1, -1.2, 1), D.glassR, x, y + 0.06, 5.8);
  const rot = this.group(x, y - 0.01, 5.8);
  const rk = new this.lib.Kit();
  rk.put(vc(new THREE.BoxGeometry(0.06, 0.06, 0.02), 0xff2010, 3), D.glowV, 0, 0, 0.03);
  for (const s of [1, -1]) {   // two sweeping beams (additive cones fading out)
    const g = new THREE.ConeGeometry(0.36, 1.7, 12, 1, true);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { const k = Math.max(0, (pos.getY(i) + 0.85) / 1.7); const v = 0.015 + k * k * 0.26; col[i * 3] = v; col[i * 3 + 1] = v * 0.12; col[i * 3 + 2] = v * 0.06; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    rk.put(g, D.beam, 0, 0, s * 0.85, s * -PI / 2, 0, 0);
  }
  rk.bake(rot);
  this.anims.push((t, dt) => { rot.rotation.y += dt * 2.6; });
  this.halo(K, 0xff2010, 0.35, 1.6, 1.2, x, y - 0.1, 5.985, PI);
}

function poster(key) {
  return function (K) {
    const x = 2.75, y = 2.32, z = 5.985;
    const m = this.texMat(`poster:${key}`, () => this.tex(`poster:${key}`, 256, 360, ART[key]), { emap: 0.1, o: { roughness: 0.92 } });
    K.push(x, 0, z, PI);
    K.plane(m, 0.62, 0.87, 0, y, 0.006);
    for (const [dx, dy] of [[-0.3, 0.42], [0.3, 0.42], [-0.3, -0.42], [0.3, -0.42]]) K.box(this.D.tape, 0.08, 0.03, 0.003, dx, y + dy, 0.009, 0, 0, dx * dy > 0 ? 0.6 : -0.6);
    K.pop();
  };
}

const flag = banner('flag'), flag_hunt = banner('flagHunt');
function banner(art) { return function (K) {
  const M = this.room.M, x = 6.85, z = 5.93;
  K.push(x, 0, z, PI);
  K.cyl(M.brass, 0.014, 1.5, 0, 2.86, 0.0, { axis: 'x', seg: 6 });
  for (const s of [-1, 1]) { K.sphere(M.brass, 0.03, s * 0.77, 2.86, 0, 8); K.box(M.steelD, 0.03, 0.06, 0.06, s * 0.6, 2.86, -0.03); }
  const m = this.texMat(art, () => this.tex(art, art === 'flag' ? 256 : 512, art === 'flag' ? 160 : 320, ART[art]), { emap: 0.08, o: { side: THREE.DoubleSide, roughness: 0.95 } });
  const g = new THREE.PlaneGeometry(1.32, 0.84, 14, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 0.66) * 6.5) * 0.025 + 0.03);
  g.computeVertexNormals();
  K.put(g, m, 0, 2.43, 0);
  K.pop();
}; }

function opmap(K) {
  const M = this.room.M;
  K.push(-10, 0, 2.9, PI / 2);
  K.box(M.wood, 2.74, 1.12, 0.04, 0, 2.75, 0.02);
  const m = this.texMat('opmap', () => this.tex('opmap', 512, 200, ART.opmap), { emap: 0.08 });
  K.plane(m, 2.62, 1.02, 0, 2.75, 0.042);
  const r = R01(5);
  for (let i = 0; i < 9; i++) K.sphere(i % 3 ? M.red : M.yellow, 0.016, (r() - 0.5) * 2.3, 2.75 + (r() - 0.5) * 0.85, 0.05, 6);
  K.box(M.brass, 0.3, 0.06, 0.01, 0, 2.15, 0.045);
  K.pop();
}

function clock(K) {
  const M = this.room.M, x = 1.85, y = 2.95, z = -5.76;
  K.push(x, 0, z, 0);
  K.cyl(M.black, 0.235, 0.06, 0, y, 0.03, { axis: 'z', seg: 28 });
  K.torus(M.brass, 0.228, 0.012, 0, y, 0.062, 0, 0);
  const fm = this.texMat('clock', () => this.tex('clock', 256, 256, ART.clock), { emap: 0.12, o: { roughness: 0.5 } });
  K.put(new THREE.CircleGeometry(0.215, 32), fm, 0, y, 0.061);
  K.cyl(M.black, 0.012, 0.02, 0, y, 0.075, { axis: 'z', seg: 8 });
  K.pop();
  const hand = (w, l, mat, zz) => { const g = this.group(x, y, z + zz); const k = new this.lib.Kit(); k.box(mat, w, l, 0.006, 0, l * 0.38, 0); k.bake(g); return g; };
  const hh = hand(0.022, 0.13, M.black, 0.066), mh = hand(0.014, 0.19, M.black, 0.071), sh = hand(0.006, 0.2, M.red, 0.076);
  this.anims.push(() => {
    const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
    hh.rotation.z = -h / 12 * PI * 2; mh.rotation.z = -m / 60 * PI * 2; sh.rotation.z = -Math.floor(s) / 60 * PI * 2;
  });
}

function boar(K) {
  const D = this.D, M = this.room.M;
  K.push(10, 0, -3.2, -PI / 2);
  K.box(D.leatherD, 0.6, 0.68, 0.03, 0, 2.8, 0.015);
  K.box(M.wood, 0.52, 0.6, 0.04, 0, 2.8, 0.04);
  ell(K, D.furD, 0.23, 0.25, 0.08, 0, 2.8, 0.07);   // neck ruff
  ell(K, D.boar, 0.18, 0.2, 0.17, 0, 2.82, 0.17);   // skull
  ell(K, D.boar, 0.12, 0.12, 0.25, 0, 2.74, 0.36, 0.22);   // long tapering snout
  K.cyl(D.furD, 0.062, 0.06, 0, 2.69, 0.58, { axis: 'z', seg: 10, rx: 0.22 });
  K.cyl(D.leatherD, 0.066, 0.015, 0, 2.68, 0.615, { axis: 'z', seg: 10, rx: 0.22 });   // nose disc
  for (const s of [-1, 1]) {
    K.sphere(M.black, 0.011, s * 0.024, 2.68, 0.625, 5);   // nostrils
    K.put(new THREE.ConeGeometry(0.014, 0.13, 6), D.ivory, s * 0.07, 2.71, 0.5, 0.35, 0, s * -0.55);   // tusks curl up and out
    K.put(new THREE.ConeGeometry(0.05, 0.14, 4), D.furD, s * 0.12, 3.0, 0.14, -0.25, 0, s * -0.45);   // pointed ears
    K.sphere(M.black, 0.016, s * 0.095, 2.86, 0.3, 8);   // eyes
  }
  for (let i = 0; i < 5; i++) K.put(new THREE.ConeGeometry(0.02, 0.07, 4), D.furD, 0, 2.99 - i * 0.012, 0.06 + i * 0.06, 0.5 + i * 0.1, 0, 0);   // bristle crest
  K.box(M.brass, 0.18, 0.05, 0.008, 0, 2.53, 0.062);
  K.pop();
}

function rugTex(key, art) {
  return function (K) {
    const m = this.texMat(`rug:${key}`, () => this.tex(`rug:${key}`, 256, 172, art), { o: { roughness: 1 } });
    K.push(5.0, 0, 3.8, 0);
    K.box(this.D.furD, 3.02, 0.01, 2.02, 0, 0.005, 0);
    K.plane(m, 3.0, 2.0, 0, 0.012, 0, 0, -PI / 2);
    if (key === 'persia') for (const s of [-1, 1]) for (let i = 0; i < 26; i++) K.box(this.D.ivory, 0.012, 0.004, 0.07, s * 1.535, 0.008, -0.95 + i * 0.076, PI / 2);
    K.pop();
  };
}

function rugBear(K) {
  const D = this.D, M = this.room.M;
  const sh = new THREE.Shape();
  sh.absellipse(0, 0, 0.95, 0.55, 0, PI * 2, false, 0);
  const legs = [];
  for (const [x, s] of [[-0.55, 1], [-0.55, -1], [0.6, 1], [0.6, -1]]) {
    const L = new THREE.Shape();
    L.moveTo(x - 0.2, s * 0.35); L.lineTo(x + 0.2, s * 0.35); L.lineTo(x + 0.12 + (x > 0 ? 0.2 : -0.1), s * 0.98); L.lineTo(x - 0.12 + (x > 0 ? 0.2 : -0.1), s * 1.0); L.closePath();
    legs.push(L);
  }
  const tail = new THREE.Shape(); tail.absellipse(1.0, 0, 0.12, 0.08, 0, PI * 2, false, 0);
  K.push(5.15, 0, 3.8, 0);
  for (const s of [sh, ...legs, tail]) {
    K.put(new THREE.ShapeGeometry(s, 12), D.fur, 0, 0.014, 0, -PI / 2);
    const g = new THREE.ShapeGeometry(s, 12); g.scale(1.04, 1.04, 1);
    K.put(g, D.furD, 0, 0.008, 0, -PI / 2);
  }
  for (const [x, s] of [[-0.55, 1], [-0.55, -1], [0.6, 1], [0.6, -1]]) for (let i = 0; i < 3; i++) K.put(new THREE.ConeGeometry(0.012, 0.06, 5), D.ivory, x + (x > 0 ? 0.25 : -0.05) + (i - 1) * 0.06, 0.02, s * 1.02, s * PI / 2, 0, 0);
  ell(K, D.fur, 0.24, 0.14, 0.22, -1.05, 0.12, 0, 0, 0, 0, 12);   // head
  K.cyl(D.furD, 0.09, 0.2, -1.27, 0.1, 0, { rt: 0.07, axis: 'x', seg: 10 });
  K.sphere(M.black, 0.035, -1.38, 0.12, 0, 8);
  K.box(D.leatherD, 0.14, 0.03, 0.12, -1.3, 0.04, 0);
  for (const s of [-1, 1]) {
    K.put(new THREE.ConeGeometry(0.012, 0.05, 5), D.ivory, -1.33, 0.07, s * 0.04, PI, 0, 0);
    ell(K, D.furD, 0.05, 0.06, 0.03, -0.98, 0.25, s * 0.14, 0, 0, s * 0.3, 8);
    K.sphere(M.black, 0.018, -1.2, 0.17, s * 0.08, 6);
  }
  K.pop();
}

function carpet(K) {
  const D = this.D, M = this.room.M;
  const m = this.texMat('carpet', () => { const t = this.tex('carpet', 64, 256, ART.carpet, true); t.repeat.set(1, 4); return t; }, { o: { roughness: 1 } });
  const z0 = -4.95, z1 = 5.45, L = z1 - z0;
  K.plane(m, 1.44, L, 0, 0.009, (z0 + z1) / 2, 0, -PI / 2);
  for (const s of [-1, 1]) K.box(M.gold, 0.025, 0.006, L, s * 0.735, 0.009, (z0 + z1) / 2);
  for (const z of [4.55, 3.05]) for (const s of [-1, 1]) {
    K.cyl(M.brass, 0.13, 0.03, s * 1.05, 0.015, z, { seg: 14 });
    K.cyl(M.brass, 0.022, 0.92, s * 1.05, 0.46, z, { seg: 8 });
    K.sphere(M.brass, 0.04, s * 1.05, 0.94, z, 8);
    this.colliders.push([s * 1.05 - 0.14, z - 0.14, s * 1.05 + 0.14, z + 0.14]);
  }
  for (const s of [-1, 1]) {   // velvet rope swag between the posts
    const pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(new THREE.Vector3(s * 1.05, 0.88 - Math.sin(u * PI) * 0.16, 4.55 - u * 1.5)); }
    for (let i = 0; i < 8; i++) rod(K, M.velvet, pts[i], pts[i + 1], 0.016, 6);
  }
}

function sofaBase(K, mat, matD, chester) {
  const D = this.D, M = this.room.M;
  K.push(5.0, 0, 6, PI);
  K.box(matD, 2.12, 0.2, 0.84, 0, 0.17, 0.52);
  if (chester) K.box(mat, 1.9, 0.16, 0.72, 0, 0.36, 0.6);
  else for (let i = 0; i < 3; i++) K.box(mat, 0.64, 0.15, 0.7, -0.66 + i * 0.66, 0.35, 0.6);
  K.box(mat, 2.12, 0.55, 0.22, 0, 0.6, 0.19, 0, -0.08);
  if (chester) {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) K.sphere(D.leatherD, 0.013, -0.88 + i * 0.22 + (r % 2) * 0.11, 0.48 + r * 0.13, 0.31 + r * 0.012, 5);
    for (const s of [-1, 1]) {
      K.box(mat, 0.22, 0.5, 0.86, s * 1.0, 0.36, 0.52);
      K.cyl(mat, 0.15, 0.88, s * 1.02, 0.64, 0.52, { axis: 'z', seg: 12 });
      for (let i = 0; i < 9; i++) K.sphere(M.gold, 0.011, s * 1.13, 0.2 + (i % 3) * 0.004, 0.14 + i * 0.095, 5);
    }
    for (const sx of [-1, 1]) for (const sz of [0.15, 0.88]) K.cyl(M.wood, 0.035, 0.1, sx * 1.0, 0.05, sz, { rt: 0.045, seg: 8 });
  } else {
    for (let i = 0; i < 3; i++) K.box(mat, 0.62, 0.38, 0.12, -0.66 + i * 0.66, 0.68, 0.33, 0, -0.14);
    for (const s of [-1, 1]) { K.box(mat, 0.2, 0.45, 0.84, s * 0.98, 0.37, 0.52); K.cyl(mat, 0.1, 0.84, s * 0.98, 0.6, 0.52, { axis: 'z', seg: 10 }); }
    for (const sx of [-1, 1]) for (const sz of [0.15, 0.88]) K.box(M.wood, 0.06, 0.08, 0.06, sx * 0.98, 0.04, sz);
    K.box(M.olive2, 0.36, 0.32, 0.1, -0.7, 0.55, 0.5, 0.2, -0.3, 0.15);   // cushion
    K.box(M.tarp, 0.5, 0.06, 0.4, 0.7, 0.45, 0.62, 0.2);   // folded blanket
  }
  K.pop();
  this.colliders.push([3.9, 5.02, 6.1, 6.0]);
}

function sofa(K) {
  sofaBase.call(this, K, this.D.leather, this.D.leatherD, false);
  const M = this.room.M;
  K.push(5.0, 0, 4.1, 0);   // coffee table
  K.box(M.wood, 1.1, 0.05, 0.56, 0, 0.42, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(M.steelD, 0.04, 0.4, 0.04, sx * 0.5, 0.2, sz * 0.23);
  K.box(M.steelD, 1.0, 0.02, 0.46, 0, 0.12, 0);
  K.box(M.blue, 0.22, 0.012, 0.3, -0.25, 0.452, 0.02, 0.2); K.box(M.red, 0.2, 0.012, 0.28, -0.22, 0.464, 0.03, -0.1);
  K.cyl(M.white, 0.04, 0.09, 0.28, 0.49, -0.1); K.cyl(M.steelD, 0.06, 0.02, 0.38, 0.455, 0.12, { seg: 10 });
  K.pop();
  this.colliders.push([4.43, 3.8, 5.57, 4.4]);
}

function chester(K) {
  sofaBase.call(this, K, this.D.chester, this.D.leatherD, true);
  const M = this.room.M, D = this.D;
  K.push(5.0, 0, 4.1, 0);
  K.box(M.glass, 1.16, 0.02, 0.6, 0, 0.43, 0);
  for (const sz of [-1, 1]) K.box(M.gold, 1.2, 0.025, 0.025, 0, 0.43, sz * 0.3);
  for (const sx of [-1, 1]) K.box(M.gold, 0.025, 0.025, 0.6, sx * 0.59, 0.43, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(M.gold, 0.025, 0.42, 0.025, sx * 0.57, 0.21, sz * 0.28);
  K.box(D.lacq, 0.3, 0.05, 0.22, -0.3, 0.465, 0.05, 0.3);   // cigar box
  K.cyl(M.glass, 0.06, 0.18, 0.25, 0.53, -0.05, { seg: 10 }); K.cyl(M.brass, 0.05, 0.16, 0.25, 0.52, -0.05, { seg: 10 });   // decanter (whisky inside)
  for (const x of [0.06, 0.4]) K.cyl(M.glass, 0.035, 0.08, x, 0.48, 0.12, { seg: 8 });
  K.pop();
  this.colliders.push([4.38, 3.78, 5.62, 4.42]);
}

function armchair(K) {
  const D = this.D, M = this.room.M;
  K.push(2.95, 0, 3.75, PI / 2);
  K.box(D.fabricD, 0.82, 0.28, 0.76, 0, 0.22, 0);
  K.box(D.fabric, 0.6, 0.12, 0.62, 0, 0.42, 0.05);
  K.box(D.fabric, 0.82, 0.66, 0.2, 0, 0.7, -0.29, 0, -0.12);
  for (const s of [-1, 1]) { K.box(D.fabricD, 0.14, 0.3, 0.74, s * 0.37, 0.5, 0.0); K.cyl(D.fabric, 0.075, 0.74, s * 0.37, 0.65, 0, { axis: 'z', seg: 10 }); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(M.wood, 0.05, 0.08, 0.05, sx * 0.34, 0.04, sz * 0.31);
  K.box(M.olive2, 0.34, 0.3, 0.1, 0.18, 0.62, -0.15, -0.3, -0.2);
  K.pop();
  this.colliders.push([2.55, 3.35, 3.35, 4.15]);
}

function arcade(K) {
  const M = this.room.M, D = this.D;
  K.push(2.1, 0, 6, PI);
  let sm = this.mc.get('arcadeSide');
  if (!sm) { sm = new THREE.MeshStandardMaterial({ color: 0x3a1a5a, roughness: 0.5 }); this.mc.set('arcadeSide', sm); this.mats.push(sm); }
  for (const s of [-1, 1]) K.box(sm, 0.04, 1.78, 0.68, s * 0.35, 0.89, 0.36);
  K.box(D.lacq, 0.66, 0.95, 0.6, 0, 0.475, 0.32);
  K.box(D.lacq, 0.66, 0.2, 0.2, 0, 1.0, 0.64, 0, 0.35);   // control deck
  K.box(D.lacq, 0.66, 0.5, 0.12, 0, 1.35, 0.42, 0, -0.25);   // screen bezel
  K.box(D.lacq, 0.66, 0.24, 0.5, 0, 1.68, 0.3);
  const scr = this.texMat('arcadeScr', () => { const t = this.tex('arcadeScr', 128, 96, ART.screen, true); return t; }, { basic: true, glow: true, o: { color: new THREE.Color(1.3, 1.3, 1.3) } });
  K.plane(scr, 0.5, 0.38, 0, 1.36, 0.483, 0, -0.25);
  const mq = this.texMat('arcadeMq', () => this.tex('arcadeMq', 256, 48, ART.marquee), { basic: true, glow: true, o: { color: new THREE.Color(1.5, 1.5, 1.5) } });
  K.plane(mq, 0.6, 0.15, 0, 1.68, 0.552);
  K.cyl(M.black, 0.012, 0.08, -0.15, 1.13, 0.66, { seg: 6 }); K.sphere(M.red, 0.03, -0.15, 1.18, 0.66, 8);
  for (let i = 0; i < 4; i++) K.put(vc(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 10), [0xff3a3a, 0x3a8aff, 0xffd03a, 0x50ff70][i], 2), D.glowV, 0.03 + (i % 2) * 0.08 + (i > 1 ? 0.04 : 0), 1.1 + (i > 1 ? -0.02 : 0.015), 0.64 + (i > 1 ? 0.06 : 0), 0.35);
  K.box(M.steelD, 0.22, 0.26, 0.02, 0, 0.42, 0.625);
  for (const x of [-0.05, 0.05]) this.gbox(K, 0xffa030, 2, 0.03, 0.05, 0.01, x, 0.46, 0.64);
  this.halo(K, 0x7a6aff, 0.35, 1.3, 1.0, 0, 1.3, 0.65, 0);
  K.pop();
  scr.map.offset.y = 0;
  this.anims.push((t, dt) => { scr.map.offset.y = (scr.map.offset.y + dt * 0.06) % 1; });
  this.colliders.push([1.74, 5.2, 2.46, 6.0]);
}

function jukebox(K) {
  const M = this.room.M, D = this.D;
  K.push(7.15, 0, 6, PI);
  K.box(M.wood, 0.8, 1.05, 0.56, 0, 0.525, 0.3);
  K.put(new THREE.CylinderGeometry(0.4, 0.4, 0.56, 18, 1, false, -PI / 2, PI), M.wood, 0, 1.05, 0.3, PI / 2, 0, 0);
  K.put(new THREE.TorusGeometry(0.4, 0.014, 4, 20, PI), D.chrome, 0, 1.05, 0.585);
  K.box(D.lacq, 0.5, 0.3, 0.02, 0, 1.02, 0.585);   // record window
  K.box(M.glass, 0.5, 0.3, 0.01, 0, 1.02, 0.595);
  K.cyl(M.black, 0.12, 0.01, 0, 1.0, 0.57, { axis: 'z', seg: 16 });
  K.put(new THREE.TorusGeometry(0.36, 0.024, 6, 20, PI), D.juke, 0, 1.05, 0.59);
  K.put(new THREE.TorusGeometry(0.28, 0.016, 6, 20, PI), D.juke, 0, 1.05, 0.595);
  for (const s of [-1, 1]) K.box(D.juke, 0.045, 0.95, 0.03, s * 0.36, 0.55, 0.59);
  for (let i = 0; i < 7; i++) K.box(D.chrome, 0.52, 0.015, 0.02, 0, 0.18 + i * 0.05, 0.59);
  for (let i = 0; i < 8; i++) K.box(D.ivory, 0.04, 0.03, 0.02, -0.21 + i * 0.06, 0.72, 0.59);
  this.halo(K, 0xff7a3a, 0.3, 1.6, 1.6, 0, 1.0, 0.012, 0);
  K.pop();
  const m = D.juke, c = new THREE.Color();
  this.anims.push((t) => { c.setHSL((t * 0.05) % 1, 0.85, 0.55); m.color.copy(c).multiplyScalar(1.7 * this.pow); });
  this.colliders.push([6.75, 5.38, 7.55, 6.0]);
}

function plants(K) {
  const D = this.D;
  const pot = (x, z, h, r) => { K.cyl(D.terra, r, h, x, h / 2, z, { rt: r * 1.15, seg: 12 }); K.cyl(D.terra, r * 1.22, 0.04, x, h - 0.02, z, { seg: 12 }); K.cyl(D.soil, r * 1.08, 0.01, x, h - 0.03, z, { seg: 12 }); };
  // monstera-ish (lounge)
  pot(3.6, 5.62, 0.36, 0.17);
  const r = R01(31);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + r() * 0.4, len = 0.35 + r() * 0.3, y = 0.55 + r() * 0.55;
    K.cyl(D.leaf, 0.008, y - 0.3, 3.6 + Math.cos(a) * 0.06, 0.3 + (y - 0.3) / 2, 5.62 + Math.sin(a) * 0.06, { seg: 4 });
    ell(K, i % 2 ? D.leaf : D.leaf2, len * 0.5, 0.012, len * 0.32, 3.6 + Math.cos(a) * len * 0.45, y, 5.62 + Math.sin(a) * len * 0.45, 0, -a, -0.35, 8);
  }
  // snake plant (by the blast door)
  pot(-1.62, 5.6, 0.3, 0.15);
  for (let i = 0; i < 9; i++) { const a = r() * PI * 2, d = r() * 0.08; K.box(i % 2 ? D.leaf2 : D.leaf, 0.06, 0.55 + r() * 0.4, 0.01, -1.62 + Math.cos(a) * d, 0.55 + r() * 0.15, 5.6 + Math.sin(a) * d, a, (r() - 0.5) * 0.25, (r() - 0.5) * 0.25); }
  // round bush (west wall)
  pot(-9.45, -0.25, 0.42, 0.18);
  for (let i = 0; i < 7; i++) ell(K, i % 2 ? D.leaf : D.leaf2, 0.16 + r() * 0.06, 0.13 + r() * 0.04, 0.16 + r() * 0.06, -9.45 + (r() - 0.5) * 0.2, 0.62 + r() * 0.3, -0.25 + (r() - 0.5) * 0.2, 0, 0, 0, 8);
  this.colliders.push([3.38, 5.4, 3.82, 5.84], [-1.82, 5.4, -1.42, 5.8], [-9.7, -0.5, -9.2, 0.0]);
}

function fridge(K) {
  const D = this.D, M = this.room.M;
  K.push(2.93, 0, 6, PI);
  K.box(D.cream, 0.66, 1.42, 0.6, 0, 0.75, 0.34);
  K.cyl(D.cream, 0.04, 0.66, 0, 1.46, 0.6, { axis: 'x', seg: 8 });
  K.box(M.black, 0.6, 0.06, 0.55, 0, 0.03, 0.34);
  K.box(D.lacq, 0.64, 0.012, 0.01, 0, 1.02, 0.645);
  for (const y of [1.2, 0.72]) K.box(D.chrome, 0.03, 0.22, 0.04, -0.26, y, 0.66);
  K.box(D.chrome, 0.16, 0.04, 0.01, 0.12, 1.36, 0.645);
  for (const [x, y, m] of [[0.1, 0.85, M.red], [0.18, 0.62, M.blue], [-0.05, 0.7, M.yellow]]) K.box(m, 0.06, 0.06, 0.008, x, y, 0.646);
  K.box(M.white, 0.12, 0.09, 0.004, 0.05, 1.18, 0.648, 0, 0, 0.1);
  for (let i = 0; i < 4; i++) K.cyl(M.olive, 0.03, 0.2, -0.18 + i * 0.08, 1.6, 0.35, { seg: 6 });
  K.pop();
  this.colliders.push([2.6, 5.3, 3.26, 6.0]);
}

function sandbag(K) {
  const D = this.D, M = this.room.M, x = -5.8, z = 1.4;
  K.box(M.rubber, 1.3, 0.02, 1.3, x, 0.01, z);
  const g = this.group(x, BEAM_Y, z);
  const k = new this.lib.Kit();
  k.cyl(M.steelD, 0.008, 1.0, 0, -0.5, 0, { seg: 4 });
  for (let i = 0; i < 3; i++) k.torus(M.steel, 0.03, 0.006, 0, -0.95 - i * 0.05, 0, 0, i * PI / 2);
  for (const a of [0, 2.1, 4.2]) k.cyl(M.black, 0.006, 0.3, Math.cos(a) * 0.07, -1.18, Math.sin(a) * 0.07, { seg: 3, rz: Math.cos(a) * 0.4, rx: -Math.sin(a) * 0.4 });
  k.cyl(M.black, 0.17, 0.05, 0, -1.35, 0, { seg: 14 });
  k.cyl(D.bagRed, 0.17, 0.95, 0, -1.85, 0, { seg: 14 });
  k.cyl(M.black, 0.165, 0.05, 0, -2.34, 0, { rt: 0.17, seg: 14 });
  for (const y of [-1.55, -2.1]) k.cyl(D.tape, 0.173, 0.05, 0, y, 0, { seg: 14 });
  k.box(M.yellow, 0.12, 0.12, 0.01, 0, -1.8, 0.172);
  k.bake(g);
  this.anims.push((t) => { g.rotation.x = Math.sin(t * 0.9) * 0.025; g.rotation.z = Math.sin(t * 0.63 + 1) * 0.02; });
  this.colliders.push([x - 0.25, z - 0.25, x + 0.25, z + 0.25]);
}

function aquarium(K) {
  const D = this.D, M = this.room.M;
  K.push(8.45, 0, 6, PI);
  K.box(D.lacq, 1.5, 0.75, 0.5, 0, 0.375, 0.28);
  for (const x of [-0.37, 0.37]) K.box(M.brass, 0.1, 0.02, 0.01, x, 0.55, 0.535);
  K.box(M.black, 1.46, 0.04, 0.46, 0, 0.77, 0.28);
  K.box(M.black, 1.46, 0.06, 0.46, 0, 1.39, 0.28);
  this.gbox(K, 0xbfe8ff, 1.8, 1.3, 0.012, 0.04, 0, 1.358, 0.28);
  K.box(D.water, 1.38, 0.52, 0.4, 0, 1.06, 0.28);
  K.box(M.glass, 1.44, 0.6, 0.45, 0, 1.08, 0.28);
  K.box(M.band, 1.38, 0.05, 0.4, 0, 0.815, 0.28);
  const bg = this.texMat('tank', () => this.tex('tank', 128, 64, ART.tank), { basic: true, glow: true, o: { color: new THREE.Color(0.9, 0.9, 0.9) } });
  K.plane(bg, 1.38, 0.52, 0, 1.06, 0.075);
  const r = R01(41);
  for (let i = 0; i < 8; i++) K.box(i % 2 ? D.leaf : D.leaf2, 0.03, 0.18 + r() * 0.22, 0.008, -0.6 + r() * 1.2, 0.95, 0.12 + r() * 0.3, r() * PI, 0, (r() - 0.5) * 0.3);
  for (let i = 0; i < 4; i++) ell(K, M.concD, 0.06 + r() * 0.05, 0.04 + r() * 0.04, 0.05, -0.5 + r(), 0.86, 0.2 + r() * 0.2, 0, r() * 3, 0, 8);
  this.halo(K, 0x3ab0ff, 0.45, 2.4, 1.4, 0, 1.1, 0.012, 0);
  this.halo(K, 0x3ab0ff, 0.3, 2.0, 1.4, 0, 0.012, 0.9, 0, -PI / 2);
  K.pop();
  // fish + bubbles (instanced, tank-local coords)
  const grp = this.group(8.45, 0, 6, PI);
  const fg = new THREE.SphereGeometry(1, 8, 6).scale(0.035, 0.018, 0.012);
  const tail = new THREE.ConeGeometry(0.016, 0.03, 4).rotateZ(PI / 2).translate(-0.045, 0, 0);
  const geo = new THREE.BufferGeometry();
  { const a = fg.toNonIndexed(), b = tail.toNonIndexed(); const pos = new Float32Array(a.attributes.position.count * 3 + b.attributes.position.count * 3); pos.set(a.attributes.position.array, 0); pos.set(b.attributes.position.array, a.attributes.position.array.length); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); a.dispose(); b.dispose(); fg.dispose(); tail.dispose(); }
  const N = this.lo ? 6 : 10, fish = new THREE.InstancedMesh(geo, D.fish, N);
  const cols = [0xff7a2a, 0x3ad0ff, 0xffd23a, 0xff3a6a, 0x7aff7a, 0xffffff];
  const F = [];
  for (let i = 0; i < N; i++) { fish.setColorAt(i, new THREE.Color(cols[i % cols.length]).multiplyScalar(1.1)); F.push({ a: r() * PI * 2, sp: 0.25 + r() * 0.35, rx: 0.4 + r() * 0.22, rz: 0.08 + r() * 0.08, y: 0.9 + r() * 0.36, ph: r() * 6 }); }
  fish.frustumCulled = false;
  grp.add(fish);
  const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(0.008, 5, 4), D.glowV, 8);
  bub.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(bub.geometry.attributes.position.count * 3).fill(0.8), 3));
  bub.frustumCulled = false; grp.add(bub);
  const B = Array.from({ length: 8 }, () => ({ x: 0.45 + r() * 0.15, z: 0.15 + r() * 0.1, y: 0.85 + r() * 0.45, sp: 0.08 + r() * 0.06 }));
  this.anims.push((t, dt) => {
    F.forEach((f, i) => {
      f.a += dt * f.sp;
      const x = Math.cos(f.a) * f.rx, z = 0.28 + Math.sin(f.a) * f.rz, y = f.y + Math.sin(t * 0.7 + f.ph) * 0.03;
      _o.position.set(x, y, z); _o.rotation.set(0, Math.atan2(-Math.cos(f.a) * f.rz, -Math.sin(f.a) * f.rx) , Math.sin(t * 3 + f.ph) * 0.1); _o.scale.setScalar(1); _o.updateMatrix();
      fish.setMatrixAt(i, _o.matrix);
    });
    fish.instanceMatrix.needsUpdate = true;
    B.forEach((b, i) => { b.y += dt * b.sp; if (b.y > 1.3) b.y = 0.86; _o.position.set(b.x + Math.sin(t * 2 + i) * 0.01, b.y, b.z); _o.rotation.set(0, 0, 0); _o.updateMatrix(); bub.setMatrixAt(i, _o.matrix); });
    bub.instanceMatrix.needsUpdate = true;
  });
  this.colliders.push([7.7, 5.48, 9.2, 6.0]);
}

function heron(K) {
  const D = this.D, M = this.room.M, G = M.gold;
  K.push(3.4, 0, 1.75, -PI / 2 - 0.35);
  K.box(D.marbleD, 0.66, 0.08, 0.66, 0, 0.04, 0);
  K.box(D.marble, 0.5, 0.88, 0.5, 0, 0.52, 0);
  K.box(D.marbleD, 0.62, 0.06, 0.62, 0, 0.99, 0);
  K.box(M.brass, 0.26, 0.08, 0.01, 0, 0.75, 0.252);
  K.push(0, 1.02, 0, 0);
  for (const s of [-1, 1]) { K.cyl(G, 0.008, 0.34, s * 0.04, 0.17, -0.02, { seg: 5 }); K.box(G, 0.03, 0.01, 0.08, s * 0.04, 0.005, 0.0); }
  ell(K, G, 0.09, 0.1, 0.2, 0, 0.42, -0.02, -0.35);
  for (const s of [-1, 1]) ell(K, G, 0.03, 0.08, 0.19, s * 0.08, 0.44, -0.05, -0.4, 0, s * 0.15, 10);
  K.box(G, 0.08, 0.02, 0.16, 0, 0.36, -0.22, -0.6);
  const neck = [[0, 0.47, 0.12], [0, 0.6, 0.1], [0, 0.7, 0.16], [0, 0.78, 0.15]];
  for (let i = 0; i < neck.length - 1; i++) rod(K, G, new THREE.Vector3(...neck[i]), new THREE.Vector3(...neck[i + 1]), 0.026, 8);   // local points (K.put applies the frame)
  ell(K, G, 0.035, 0.038, 0.055, 0, 0.8, 0.16);
  K.put(new THREE.ConeGeometry(0.014, 0.17, 8), G, 0, 0.79, 0.27, PI / 2);
  K.box(G, 0.006, 0.008, 0.14, 0, 0.82, 0.06, -0.5);
  K.pop();
  K.pop();
  this.colliders.push([3.05, 1.4, 3.75, 2.1]);
}

const BUILD = {
  garland, lantern, neon, lamp, alert,
  poster_recruit: poster('recruit'), poster_tour: poster('tour'), poster_hunt: poster('hunt'), flag, flag_hunt, neon_hunt, opmap, clock, boar,
  rug_mil: rugTex('mil', ART.rugMil), rug_persia: rugTex('persia', ART.rugPersia), rug_bear: rugBear, carpet,
  sofa, chester, armchair, arcade, jukebox, plant: plants, fridge, sandbag, aquarium, heron,
};
