// 超高額コレクション7点の3D表示（拠点の「名品」欄の「3Dで見る」）。形は全部ここで組み立てる（外部の素材なし）。
// 開いている間だけ描画器を1つ作り、閉じたら捨てる。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const PI = Math.PI;
const M = (color, roughness = 0.6, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

/** 文字や絵を描いた板の素材 */
function painted(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return M(0xffffff, 0.55, 0.1, { map: t });
}
const rand = (seed) => {
  const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  next(); next(); next();   // 小さい種は最初の値が0に寄る
  return next;
};

function kit() {
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  return {
    g, add,
    box: (m, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz),
    cyl: (m, rt, rb, h, x, y, z, seg = 24, rx = 0, rz = 0) => add(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z, rx, 0, rz),
    ball: (m, r, x, y, z, seg = 16) => add(new THREE.SphereGeometry(r, seg, seg), m, x, y, z),
    ring: (m, r, t, x, y, z, rx = 0, ry = 0, arc = PI * 2) => add(new THREE.TorusGeometry(r, t, 8, 40, arc), m, x, y, z, rx, ry, 0),
  };
}
const mats = () => ({
  brass: M('#c9a24a', 0.3, 0.95), gold: M('#e3b64c', 0.22, 1), iron: M('#4a4d52', 0.45, 0.8), stone: M('#b9b2a4', 0.85), dstone: M('#6f6a62', 0.9),
  wood: M('#6a4428', 0.6), dwood: M('#3c2618', 0.55), white: M('#e8e4da', 0.7), red: M('#8c2f2a', 0.6), green: M('#4f7038', 0.85),
  water: M('#7fc4dc', 0.08, 0.1, { transparent: true, opacity: 0.72 }), glass: M('#cfe6ee', 0.05, 0.1, { transparent: true, opacity: 0.22, depthWrite: false }),
  bottle: M('#23482c', 0.12, 0.2), bottle2: M('#5a1e26', 0.12, 0.2), roof: M('#4b5866', 0.7), lit: M('#ffd98a', 0.4, 0, { emissive: '#ffb347', emissiveIntensity: 0.9 }),
});

const MODELS = {
  pr_plate(k, m) {   // 真鍮の表札: 木の板に真鍮の銘板と4本の鋲
    k.box(m.dwood, 1.5, 0.9, 0.1, 0, 0.55, 0);
    k.box(m.brass, 1.24, 0.64, 0.05, 0, 0.55, 0.06);
    const face = painted(512, 264, (c, w, h) => {
      c.fillStyle = '#c9a24a'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#6d5320'; c.lineWidth = 8; c.strokeRect(16, 16, w - 32, h - 32); c.lineWidth = 2; c.strokeRect(32, 32, w - 64, h - 64);
      c.fillStyle = '#3a2a0c'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '700 96px "Hiragino Mincho ProN", serif'; c.fillText('住　人', w / 2, h / 2 - 22);
      c.font = '600 30px system-ui'; c.fillText('GREYZONE RESIDENT', w / 2, h / 2 + 64);
    });
    face.metalness = 0.75; face.roughness = 0.34;
    k.add(new THREE.PlaneGeometry(1.2, 0.6), face, 0, 0.55, 0.087);
    for (const [x, y] of [[-0.66, 0.9], [0.66, 0.9], [-0.66, 0.2], [0.66, 0.2]]) k.ball(m.brass, 0.035, x, y, 0.06);
    k.box(m.dwood, 0.9, 0.08, 0.4, 0, 0.05, 0);
  },
  pr_map(k, m) {   // 灰域の大地図: 脚付きの地図台。地形と道と目印を描く
    const map = painted(1024, 704, (c, w, h) => {
      const r = rand(77);
      c.fillStyle = '#d9caa0'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(${90 + r() * 50},${100 + r() * 40},${70},${0.08 + r() * 0.12})`; c.beginPath(); c.ellipse(r() * w, r() * h, 30 + r() * 110, 20 + r() * 70, r() * 3, 0, PI * 2); c.fill(); }
      c.strokeStyle = '#4d7d96'; c.lineWidth = 22; c.beginPath(); c.moveTo(0, h * 0.7); c.bezierCurveTo(w * 0.3, h * 0.35, w * 0.55, h * 0.95, w, h * 0.45); c.stroke();
      c.strokeStyle = '#6a5636'; c.lineWidth = 5; c.setLineDash([16, 8]);
      for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(r() * w, r() * h); c.lineTo(r() * w, r() * h); c.lineTo(r() * w, r() * h); c.stroke(); }
      c.setLineDash([]); c.strokeStyle = 'rgba(60,40,20,.25)'; c.lineWidth = 1.5;
      for (let x = 0; x <= w; x += 128) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
      for (let y = 0; y <= h; y += 128) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      c.fillStyle = '#5a2a20'; c.font = '700 34px "Hiragino Mincho ProN", serif';
      for (const [n, x, y] of [['旧第七物流区画', 180, 150], ['灰沢ダム', 730, 160], ['研究施設', 480, 300], ['地下鉄', 200, 470], ['港', 820, 520], ['打ち上げ基地', 520, 620]]) { c.beginPath(); c.arc(x - 24, y - 10, 10, 0, PI * 2); c.fill(); c.fillText(n, x, y); }
      c.font = '700 52px "Hiragino Mincho ProN", serif'; c.fillText('灰域全図', 40, 70);
    });
    k.box(m.dwood, 1.8, 0.07, 1.26, 0, 0.62, 0, 0, 0.42);
    k.add(new THREE.PlaneGeometry(1.66, 1.14), map, 0, 0.66, 0.018, -PI / 2 + 0.42);
    for (const x of [-0.8, 0.8]) { k.cyl(m.wood, 0.045, 0.055, 0.8, x, 0.4, -0.42); k.cyl(m.wood, 0.045, 0.055, 0.42, x, 0.21, 0.44); }
    for (const [x, t] of [[-0.35, -0.2], [0.42, 0.18], [0.1, -0.05]]) { const y = 0.66 - t * 0.41, z = t * 0.91; k.cyl(m.iron, 0.008, 0.008, 0.14, x, y + 0.08, z + 0.02); k.ball(m.red, 0.035, x, y + 0.16, z + 0.02); }
  },
  pr_cellar(k, m) {   // 地下の酒蔵: 石のアーチ、寝かせた樽、瓶の棚
    const r = rand(5);
    k.box(m.dstone, 2.2, 0.08, 1.1, 0, 0.04, 0); k.box(m.dstone, 2.2, 1.3, 0.08, 0, 0.72, -0.52);
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * PI; k.box(i % 2 ? m.stone : m.dstone, 0.27, 0.16, 0.22, Math.cos(a) * 1.02, 0.55 + Math.sin(a) * 0.86, -0.42, 0, 0, a - PI / 2); }
    for (const x of [-1.02, 1.02]) k.box(m.stone, 0.18, 0.5, 0.22, x, 0.32, -0.42);
    const barrel = (x, y) => {
      k.cyl(m.wood, 0.2, 0.2, 0.5, x, y, -0.12, 20, PI / 2);
      k.cyl(m.wood, 0.225, 0.225, 0.22, x, y, -0.12, 20, PI / 2);
      for (const z of [-0.34, -0.22, -0.02, 0.1]) k.ring(m.iron, 0.214, 0.014, x, y, z);
      k.cyl(m.brass, 0.018, 0.018, 0.07, x, y - 0.12, 0.16, 8, PI / 2);
    };
    barrel(-0.66, 0.31); barrel(-0.2, 0.31); barrel(-0.43, 0.68);
    for (let s = 0; s < 3; s++) {
      const y = 0.28 + s * 0.3;
      k.box(m.dwood, 0.82, 0.035, 0.24, 0.5, y, -0.34);
      for (let i = 0; i < 7; i++) { const x = 0.17 + i * 0.11, b = r() < 0.5 ? m.bottle : m.bottle2; k.cyl(b, 0.04, 0.04, 0.15, x, y + 0.095, -0.34, 12); k.cyl(b, 0.014, 0.03, 0.07, x, y + 0.205, -0.34, 10); }
    }
    for (const x of [0.08, 0.92]) k.box(m.dwood, 0.04, 0.95, 0.24, x, 0.55, -0.34);
    k.box(m.wood, 0.34, 0.26, 0.34, 0.55, 0.21, 0.24, 0.3); k.cyl(m.brass, 0.05, 0.03, 0.11, 0.55, 0.4, 0.24, 14);
    k.ball(m.lit, 0.05, 0, 1.22, -0.25);
  },
  pr_fountain(k, m) {   // 中庭の噴水: 三段の水盤と落ちる水
    k.cyl(m.dstone, 1.1, 1.1, 0.06, 0, 0.03, 0, 48);
    k.cyl(m.stone, 0.92, 0.86, 0.2, 0, 0.16, 0, 40); k.ring(m.white, 0.9, 0.05, 0, 0.27, 0, PI / 2); k.cyl(m.water, 0.84, 0.84, 0.02, 0, 0.27, 0, 40);
    k.cyl(m.stone, 0.13, 0.17, 0.42, 0, 0.47, 0);
    k.cyl(m.stone, 0.48, 0.2, 0.13, 0, 0.72, 0, 32); k.ring(m.white, 0.47, 0.028, 0, 0.79, 0, PI / 2); k.cyl(m.water, 0.44, 0.44, 0.015, 0, 0.79, 0, 32);
    k.cyl(m.stone, 0.07, 0.1, 0.28, 0, 0.93, 0);
    k.cyl(m.stone, 0.24, 0.1, 0.09, 0, 1.1, 0, 24); k.ring(m.white, 0.23, 0.018, 0, 1.15, 0, PI / 2);
    k.ball(m.gold, 0.07, 0, 1.25, 0);
    const jet = (n, r0, y0, out, fall) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2, c = Math.cos(a), s = Math.sin(a);
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(c * r0, y0, s * r0), new THREE.Vector3(c * (r0 + out * 0.7), y0 + 0.08, s * (r0 + out * 0.7)), new THREE.Vector3(c * (r0 + out), y0 - fall, s * (r0 + out)));
        k.add(new THREE.TubeGeometry(curve, 12, 0.012, 6), m.water);
      }
    };
    jet(8, 0.23, 1.15, 0.17, 0.36); jet(14, 0.47, 0.79, 0.2, 0.52);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + PI / 4; k.ball(m.green, 0.11, Math.cos(a) * 1.02, 0.14, Math.sin(a) * 1.02, 10); }
  },
  pr_gallery(k, m) {   // 私設美術館: 展示壁の絵3枚、胸像、仕切り
    const art = (seed, w, h) => painted(256, Math.round((256 * h) / w), (c, W, H) => {
      const r = rand(seed), hue = r() * 360;
      const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, `hsl(${hue},45%,62%)`); sky.addColorStop(1, `hsl(${(hue + 50) % 360},50%,80%)`); c.fillStyle = sky; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) { c.fillStyle = `hsl(${(hue + 140 + i * 18) % 360},${30 + i * 6}%,${46 - i * 9}%)`; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 32) c.lineTo(x, H * (0.45 + i * 0.13) + (r() - 0.5) * H * 0.16); c.lineTo(W, H); c.fill(); }
      c.fillStyle = 'rgba(255,244,210,.95)'; c.beginPath(); c.arc(W * (0.2 + r() * 0.6), H * 0.24, W * 0.07, 0, PI * 2); c.fill();
    });
    k.box(m.dwood, 2.3, 0.06, 1.1, 0, 0.03, 0.05); k.box(m.white, 2.3, 1.25, 0.08, 0, 0.68, -0.48);
    for (const [x, y, w, h, s] of [[-0.72, 0.78, 0.5, 0.64, 11], [0, 0.82, 0.74, 0.52, 23], [0.74, 0.74, 0.46, 0.46, 41]]) {
      k.box(m.gold, w + 0.09, h + 0.09, 0.05, x, y, -0.42); k.add(new THREE.PlaneGeometry(w, h), art(s, w, h), x, y, -0.39);
      k.box(m.brass, 0.16, 0.045, 0.012, x, y - h / 2 - 0.12, -0.43); k.ball(m.lit, 0.025, x, 1.36, -0.34);
    }
    k.box(m.stone, 0.26, 0.42, 0.26, -0.45, 0.27, 0.15); k.ball(m.white, 0.1, -0.45, 0.68, 0.15); k.cyl(m.white, 0.06, 0.12, 0.12, -0.45, 0.54, 0.15);
    k.box(m.stone, 0.26, 0.42, 0.26, 0.5, 0.27, 0.18); k.cyl(m.bottle2, 0.05, 0.1, 0.22, 0.5, 0.59, 0.18); k.ring(m.gold, 0.06, 0.012, 0.5, 0.7, 0.18, PI / 2);
    for (const x of [-0.95, -0.2, 0.2, 0.95]) { k.cyl(m.brass, 0.015, 0.03, 0.32, x, 0.22, 0.48, 10); k.ball(m.brass, 0.028, x, 0.4, 0.48); }
    for (const x of [-0.575, 0.575]) k.cyl(m.red, 0.012, 0.012, 0.75, x, 0.36, 0.48, 8, 0, PI / 2);
  },
  pr_tower(k, m) {   // 監視塔の鐘: 石の土台、四本柱、屋根、吊るした鐘
    k.box(m.dstone, 1.1, 0.24, 1.1, 0, 0.12, 0); k.box(m.stone, 0.9, 0.18, 0.9, 0, 0.33, 0);
    for (const x of [-0.34, 0.34]) for (const z of [-0.34, 0.34]) k.box(m.dwood, 0.09, 1.1, 0.09, x, 0.97, z);
    for (const s of [-0.34, 0.34]) { k.box(m.dwood, 0.78, 0.07, 0.07, 0, 1.46, s); k.box(m.dwood, 0.07, 0.07, 0.78, s, 1.46, 0); k.box(m.wood, 0.74, 0.04, 0.04, 0, 0.74, s); k.box(m.wood, 0.04, 0.04, 0.74, s, 0.74, 0); }
    k.box(m.dwood, 0.68, 0.07, 0.07, 0, 1.38, 0);
    k.add(new THREE.ConeGeometry(0.74, 0.5, 4), m.roof, 0, 1.76, 0, 0, PI / 4); k.ball(m.gold, 0.055, 0, 2.05, 0);
    const prof = [[0.001, 0.34], [0.08, 0.34], [0.12, 0.31], [0.14, 0.22], [0.16, 0.1], [0.21, 0.03], [0.25, 0], [0.23, -0.005], [0.18, 0.02], [0.001, 0.04]].map(([x, y]) => new THREE.Vector2(x, y));
    const bell = M('#b58a3a', 0.35, 0.9, { side: THREE.DoubleSide });
    k.add(new THREE.LatheGeometry(prof, 40), bell, 0, 0.93, 0);
    k.ring(m.iron, 0.055, 0.018, 0, 1.31, 0);
    for (const y of [1.0, 1.18]) k.ring(m.brass, y < 1.1 ? 0.185 : 0.138, 0.008, 0, y, 0, PI / 2);
    k.cyl(m.iron, 0.008, 0.008, 0.28, 0, 0.99, 0); k.ball(m.iron, 0.045, 0, 0.86, 0);
    k.cyl(m.wood, 0.006, 0.006, 0.4, 0.04, 0.66, 0.04, 6, 0.08, -0.08);
  },
  pr_city(k, m) {   // 復興の礎: 礎石の上に建ち直る街（灯りのある建物、木、足場と起重機）
    const r = rand(19);
    k.box(m.dstone, 2, 0.3, 2, 0, 0.15, 0); k.box(m.stone, 1.9, 0.08, 1.9, 0, 0.34, 0);
    const plate = painted(512, 96, (c, w, h) => { c.fillStyle = '#c9a24a'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a2a0c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 54px "Hiragino Mincho ProN", serif'; c.fillText('復 興 の 礎', w / 2, h / 2); });
    k.add(new THREE.PlaneGeometry(0.9, 0.17), plate, 0, 0.15, 1.002);
    k.box(m.iron, 1.9, 0.012, 0.16, 0, 0.386, 0); k.box(m.iron, 0.16, 0.012, 1.9, 0, 0.387, 0);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = -0.72 + i * 0.48, z = -0.72 + j * 0.48;
      if (r() < 0.18) { for (let t = 0; t < 3; t++) { const tx = x + (r() - 0.5) * 0.24, tz = z + (r() - 0.5) * 0.24; k.cyl(m.wood, 0.01, 0.014, 0.08, tx, 0.42, tz, 6); k.ball(m.green, 0.055, tx, 0.49, tz, 8); } continue; }
      const h = 0.16 + r() * (i === 1 && j === 1 ? 0.8 : 0.46), w = 0.2 + r() * 0.1, d = 0.2 + r() * 0.1;
      k.box([m.white, m.stone, m.red, m.roof][(i * 3 + j) % 4], w, h, d, x, 0.38 + h / 2, z);
      k.box(m.roof, w + 0.02, 0.025, d + 0.02, x, 0.39 + h, z);
      for (let y = 0.45; y < 0.34 + h; y += 0.085) for (const dx of [-w / 4, w / 4]) { if (r() < 0.7) k.box(m.lit, 0.035, 0.04, 0.004, x + dx, y, z + d / 2 + 0.002); if (r() < 0.5) k.box(m.lit, 0.004, 0.04, 0.035, x + w / 2 + 0.002, y, z + dx); }
    }
    k.box(m.gold, 0.035, 1.1, 0.035, -0.94, 0.93, -0.94); k.box(m.gold, 0.8, 0.035, 0.035, -0.62, 1.46, -0.94); k.box(m.iron, 0.12, 0.08, 0.07, -1.02, 1.42, -0.94);
    k.cyl(m.iron, 0.004, 0.004, 0.34, -0.3, 1.28, -0.94, 6); k.box(m.wood, 0.11, 0.07, 0.08, -0.3, 1.08, -0.94);
  },
};
export const PRESTIGE_MODELS = Object.keys(MODELS);

/** 中心が原点、いちばん長い辺が 2 になるようにそろえた模型 */
export function buildPrestige(id) {
  if (!MODELS[id]) return null;
  const k = kit(); MODELS[id](k, mats());
  const box = new THREE.Box3().setFromObject(k.g), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), s = 2 / Math.max(size.x, size.y, size.z);
  k.g.scale.setScalar(s); k.g.position.copy(c).multiplyScalar(-s);
  const turn = new THREE.Group(); turn.add(k.g); turn.userData.floor = (-size.y / 2) * s;
  return turn;
}

let open = null;
export const closePrestige3D = () => open?.();

export function openPrestige3D(id, name) {
  closePrestige3D();
  const model = buildPrestige(id);
  if (!model) return false;
  const wrap = document.createElement('div');
  wrap.dataset.prestige3d = id;
  wrap.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(6,8,10,.9);color:#fff;font:600 15px/1.5 system-ui,sans-serif';
  wrap.innerHTML = `<div style="letter-spacing:.14em">${name}</div><canvas style="cursor:grab;touch-action:none;max-width:94vw"></canvas><button class="gz-btn" data-close>閉じる</button>`;
  document.body.appendChild(wrap);
  const canvas = wrap.querySelector('canvas');
  let R;
  try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { wrap.remove(); return false; }
  const W = Math.min(760, innerWidth * 0.94), H = Math.min(520, innerHeight * 0.7);
  R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(W, H);
  R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 40);
  const pm = new THREE.PMREMGenerator(R), env = pm.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture; scene.environmentIntensity = 0.55;
  const sun = new THREE.DirectionalLight(0xfff0da, 2.2); sun.position.set(2.5, 4, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008;
  const rim = new THREE.DirectionalLight(0x9ab8ff, 1.1); rim.position.set(-3, 2, -2.5);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), M('#1c1f24', 0.65, 0.2));
  floor.rotation.x = -PI / 2; floor.position.y = model.userData.floor - 0.004; floor.receiveShadow = true;
  scene.add(model, floor, sun, rim);
  let yaw = -0.45, pitch = 0.3, drag = null, raf = 0, last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!drag) yaw += dt * 0.35;
    model.rotation.y = yaw;
    cam.position.set(0, Math.sin(pitch) * 5, Math.cos(pitch) * 5); cam.lookAt(0, 0, 0);
    R.render(scene, cam); raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; yaw += (e.clientX - drag[0]) * 0.008; pitch = Math.max(0.02, Math.min(1.1, pitch + (e.clientY - drag[1]) * 0.005)); drag = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', () => { drag = null; });
  const onKey = (e) => { if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); open?.(); } };
  addEventListener('keydown', onKey, true);
  open = () => {
    open = null; cancelAnimationFrame(raf); removeEventListener('keydown', onKey, true);
    scene.traverse((o) => { o.geometry?.dispose(); for (const x of [].concat(o.material || [])) { x.map?.dispose(); x.dispose(); } });
    env.dispose(); pm.dispose(); R.dispose(); R.forceContextLoss(); wrap.remove();
  };
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) open?.(); });
  return true;
}
