// ============================================================
// GREYZONE — cartons of relief goods, stacked by hand and strapped: each one a box of its own, printed sharp enough to read from a step away.
// (The loads of the prop models carry their print in a shared atlas: fine at ten metres, a blur at two.)
//   cartons(w, [{ x, z, y, nx, ny, nz, q, seed, gone }, …])   centre, bottom height, boxes across / up / deep, quarter turns, how many of the top row were taken
// One mesh, one texture. They stand in the way (a box collider each). Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';

const W = 0.58, H = 0.40, D = 0.42;      // one carton
let mat = null;
function material() {
  if (mat) return mat; const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const c = cv.getContext('2d'), F = '"Hiragino Kaku Gothic StdN", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif', R = (i) => { const v = Math.sin(i * 91.345 + 4.7) * 43758.5453; return v - Math.floor(v); };
  // 4 × 2 cells of 512: three printed fronts, two ends, top with tape, a wet one, inside
  const cell = (n, f) => { const x = (n % 4) * 512, y = (n >> 2) * 512; c.save(); c.beginPath(); c.rect(x, y, 512, 512); c.clip(); c.translate(x, y); c.fillStyle = ['#a98a63', '#a3845e', '#ad8f69', '#a08058', '#9d7f59', '#a88b66', '#8a6c4a', '#5c4730'][n]; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 128; i++) { c.fillStyle = `rgba(${R(i + n) < 0.5 ? '70,50,28' : '214,184,140'},${0.02 + 0.045 * R(i * 3 + n)})`; c.fillRect(0, i * 4, 512, 2); }      // the flutes under the paper
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${R(i * 7 + n) < 0.6 ? '74,54,32' : '222,198,158'},${0.10 + 0.22 * R(i * 5 + n)})`; c.fillRect(512 * R(i + n * 31), 512 * R(i * 2 + n * 17), 1 + 4 * R(i * 11), 1); }
    f(); for (let i = 0; i < 5; i++) { const X = 512 * R(i + n * 9 + 300), Y = 512 * R(i + n * 5 + 400), r = 40 + 130 * R(i + n + 500), g = c.createRadialGradient(X, Y, r * 0.2, X, Y, r); g.addColorStop(0, `rgba(58,42,24,${0.10 + 0.16 * R(i + n + 600)})`); g.addColorStop(0.86, 'rgba(58,42,24,.10)'); g.addColorStop(1, 'rgba(58,42,24,0)'); c.fillStyle = g; c.fillRect(0, 0, 512, 512); }
    const g = c.createLinearGradient(0, 512, 0, 380); g.addColorStop(0, 'rgba(40,30,18,.5)'); g.addColorStop(1, 'rgba(40,30,18,0)'); c.fillStyle = g; c.fillRect(0, 380, 512, 132);
    c.strokeStyle = 'rgba(232,210,170,.55)'; c.lineWidth = 7; c.strokeRect(1, 1, 510, 510); c.strokeStyle = 'rgba(60,44,26,.45)'; c.lineWidth = 2; c.strokeRect(7, 7, 498, 498);
    for (let i = 0; i < 4; i++) { const X = 512 * R(i + n * 3 + 700), Y = 512 * R(i + n * 3 + 720); c.strokeStyle = 'rgba(50,36,20,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + 90 * (R(i + 740 + n) - 0.5), Y + 70 * (R(i + 760 + n) - 0.5)); c.stroke(); } c.restore(); };
  const T = (t, x, y, s, col, a = 'center', b = 800) => { c.font = `${b} ${s}px ${F}`; c.fillStyle = col; c.textAlign = a; c.textBaseline = 'middle'; c.fillText(t, x, y); }, INK = 'rgba(34,30,26,.86)', RED = 'rgba(142,38,26,.84)', BLU = 'rgba(28,62,92,.86)';
  const bars = (x, y, w, h) => { c.fillStyle = 'rgba(226,218,200,.8)'; c.fillRect(x - 8, y - 6, w + 16, h + 24); c.fillStyle = '#1c1a18'; for (let q = x, i = 0; q < x + w; i++) { const b = 2 + Math.floor(3 * R(i + 900)); c.fillRect(q, y, b, h); q += b + 2 + Math.floor(3 * R(i + 950)); } T('4 90721 660385', x + w / 2, y + h + 10, 13, '#1c1a18', 'center', 600); };
  const up = (x, y, s) => { c.fillStyle = INK; for (const d of [-0.55, 0.55]) { c.beginPath(); c.moveTo(x + d * s, y - s * 0.7); c.lineTo(x + d * s + s * 0.42, y - s * 0.1); c.lineTo(x + d * s + s * 0.16, y - s * 0.1); c.lineTo(x + d * s + s * 0.16, y + s * 0.6); c.lineTo(x + d * s - s * 0.16, y + s * 0.6); c.lineTo(x + d * s - s * 0.16, y - s * 0.1); c.lineTo(x + d * s - s * 0.42, y - s * 0.1); c.fill(); } c.fillRect(x - s, y + s * 0.72, s * 2, s * 0.14); };
  cell(0, () => { T('救援物資', 256, 112, 96, RED); c.fillStyle = RED; c.fillRect(44, 176, 424, 6); T('飲料水  2L × 6本', 256, 232, 46, INK, 'center', 700); T('第七物流区画  経由', 44, 296, 28, INK, 'left', 600); T('賞味期限  外装上部に記載', 44, 336, 24, INK, 'left', 500); up(410, 336, 44); bars(48, 388, 190, 60); });
  cell(1, () => { T('救援物資', 256, 112, 96, BLU); c.fillStyle = BLU; c.fillRect(44, 176, 424, 6); T('保存食  五目ごはん', 256, 232, 46, INK, 'center', 700); T('五十食入  /  12.4 kg', 44, 296, 30, INK, 'left', 600); T('積み重ね  五段まで', 44, 338, 26, INK, 'left', 600); up(410, 330, 44); bars(48, 388, 190, 60); });
  cell(2, () => { c.fillStyle = 'rgba(38,98,66,.84)'; c.fillRect(214, 40, 84, 26); c.fillRect(243, 11, 26, 84); T('毛布  十枚', 256, 168, 78, INK); T('避難所用', 256, 246, 44, INK, 'center', 700); T('水ぬれ注意', 256, 318, 40, RED, 'center', 700); bars(160, 388, 190, 60); });
  cell(3, () => { up(256, 170, 84); T('天地無用', 256, 312, 64, INK); T('取扱注意', 256, 386, 44, RED); });
  cell(4, () => { c.fillStyle = 'rgba(50,38,22,.5)'; c.beginPath(); c.roundRect?.(166, 150, 180, 58, 28); c.fill(); c.fillStyle = 'rgba(24,18,10,.85)'; c.beginPath(); c.roundRect?.(174, 158, 164, 44, 22); c.fill(); T('灰域救援本部', 256, 300, 44, INK, 'center', 700); });
  cell(5, () => { c.fillStyle = 'rgba(52,38,22,.6)'; c.fillRect(0, 253, 512, 5); c.fillStyle = 'rgba(196,176,132,.50)'; c.fillRect(0, 222, 512, 68); c.fillStyle = 'rgba(255,240,205,.16)'; for (let i = 0; i < 9; i++) c.fillRect(512 * R(i + 60), 222, 3 + 24 * R(i + 70), 68); T('2 0 1 3 . 0 9', 392, 400, 26, INK, 'center', 600); });
  cell(6, () => { T('救援物資', 256, 112, 96, 'rgba(110,40,28,.6)'); T('飲料水', 256, 232, 52, 'rgba(34,30,26,.55)'); const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(48,34,18,0)'); g.addColorStop(1, 'rgba(38,28,16,.72)'); c.fillStyle = g; c.fillRect(0, 0, 512, 512); });
  cell(7, () => {});
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; mat = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.92 }); mat.name = 'cartons'; return mat;
}

export function cartons(w, list) {
  if (!w.props?.on || w._ghost) return; const P = [], N = [], U = [], C = [], I = [];
  const face = (p, n, cell, g, uv = [0, 0, 1, 1]) => { const s = P.length / 3; for (const q of p) { P.push(...q); N.push(...n); } const cx = cell % 4, cy = cell >> 2, m = 0.008; for (const [a, b] of [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]) U.push((cx + m + a * (1 - 2 * m)) / 4, 1 - (cy + m + (1 - b) * (1 - 2 * m)) / 2); for (let i = 0; i < 4; i++) { const k = g * (i < 2 ? 0.80 : 1); C.push(k, k, k * 0.98); } I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  for (const { x, z, y = 0, nx = 2, ny = 4, nz = 2, q = 0, seed = 1, gone = 0, strap = true } of list) {
    const c = Math.cos(q * Math.PI / 2), s = Math.sin(q * Math.PI / 2), L = nx * W, B = nz * D, h = (a, b) => w.hash(seed * 3.7 + a, a * 1.9 + b, 3 + b), X = (u, v) => [x + u * c + v * s, z - u * s + v * c], nn = (u, v) => [u * c + v * s, 0, -u * s + v * c]; let i = 0;
    for (let k = 0; k < ny; k++) for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { i++; if (k === ny - 1 && a * nz + b >= nx * nz - gone) continue;
      const r = (h(i, 1) - 0.5) * 0.05, cr = Math.cos(r), sr = Math.sin(r), u0 = (a + 0.5 - nx / 2) * W + (h(i, 2) - 0.5) * 0.014, v0 = (b + 0.5 - nz / 2) * D + (h(i, 3) - 0.5) * 0.014, sag = 0.006 * h(i, 4) * (ny - k), y0 = y + k * H - 0.001, y1 = y0 + H - (k === ny - 1 ? sag * 0.5 : 0), e = 0.004 + 0.004 * h(i, 5), hw = W / 2 - e, hd = D / 2 - e, g = 0.80 + 0.26 * h(i, 6);
      const p = (u, v, yy) => { const [px, pz] = X(u0 + u * cr + v * sr, v0 - u * sr + v * cr); return [px, yy, pz]; }, wet = k === 0 && h(i, 9) < 0.6, F1 = wet ? 6 : h(i, 7) < 0.45 ? 0 : h(i, 7) < 0.8 ? 1 : 2, E = h(i, 8) < 0.55 ? 3 : 4;
      face([p(-hw, hd, y0), p(hw, hd, y0), p(hw, hd, y1), p(-hw, hd, y1)], nn(sr, cr), F1, g); face([p(hw, -hd, y0), p(-hw, -hd, y0), p(-hw, -hd, y1), p(hw, -hd, y1)], nn(-sr, -cr), F1, g); face([p(hw, hd, y0), p(hw, -hd, y0), p(hw, -hd, y1), p(hw, hd, y1)], nn(cr, -sr), E, g * 0.96); face([p(-hw, -hd, y0), p(-hw, hd, y0), p(-hw, hd, y1), p(-hw, -hd, y1)], nn(-cr, sr), E, g * 0.96);
      if (k === ny - 1 || k === ny - 2 && gone) face([p(-hw, hd, y1), p(hw, hd, y1), p(hw, -hd, y1), p(-hw, -hd, y1)], [0, 1, 0], 5, g * 1.05); }
    if (strap) for (const u of [-L * 0.27, L * 0.29]) { const k = 0.011, t = y + (ny - (gone ? 1 : 0)) * H + 0.004, b = B / 2 + 0.010, S = (p, n) => face(p, n, 7, 0.32, [0.3, 0.3, 0.4, 0.4]), Q = (uu, v, yy) => { const [px, pz] = X(uu, v); return [px, yy, pz]; }; S([Q(u - k, b, y), Q(u + k, b, y), Q(u + k, b, t), Q(u - k, b, t)], nn(0, 1)); S([Q(u + k, -b, y), Q(u - k, -b, y), Q(u - k, -b, t), Q(u + k, -b, t)], nn(0, -1)); S([Q(u - k, b, t), Q(u + k, b, t), Q(u + k, -b, t), Q(u - k, -b, t)], [0, 1, 0]); }
    const hx = (q & 1 ? B : L) / 2, hz = (q & 1 ? L : B) / 2; w.late(() => w.phys.addBox(x - hx, y, z - hz, x + hx, y + ny * H, z + hz, 'wood', {}));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const m = new THREE.Mesh(g, material()); m.name = 'cartons'; m.castShadow = m.receiveShadow = true; w.objects.add(m);
}
