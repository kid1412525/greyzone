// ============================================================
// GREYZONE — painted numbers on the goods wagons: drawn once into a canvas (every wagon has a number of its own) and laid over ribs and barrel as one mesh,
// because the atlas of the wagon models is too coarse for lettering one can walk up to.
// ============================================================
import * as THREE from 'three';

const KIND = {   // at: centre of the lettering in the wagon's frame · size · height of the side wall at x (ribs stand out)
  box: { at: [-4.35, 2.15], size: [1.9, 0.736], z: (x) => rib(x, -6.45, -1.40, 6, 0.05, 1.477, 1.503), type: 'ワキ', load: '30t', own: '22.3t', to: '灰域貨物', no: 5400 },
  gondola: { at: [-4.013, 1.86], size: [1.40, 0.542], z: (x) => rib(x, -6.42, 6.42, 8, 0.07, 1.471, 1.533), type: 'トキ', load: '36t', own: '16.0t', to: '第七貨物駅', no: 25100 },
  flat: { at: [-4.35, 0.905], size: [0.52, 0.20], z: () => 1.444, type: 'チキ', load: '37t', own: '18.4t', to: '灰域貨物', no: 5500 },
  tank: { at: [-4.62, 2.52], size: [1.72, 0.666], r: (x) => (Math.abs(Math.abs(x) - 3.6) < 0.06 ? 1.362 : 1.345), type: 'タキ', load: '43t', own: '17.2t', to: '軽油専用', no: 43000 },
};
KIND.boxopen = KIND.box;
function rib(x, a, b, n, half, lo, hi) { const i = Math.round(((x - a) / (b - a)) * n), d = Math.abs(x - (a + ((b - a) * i) / n)); return d <= half * 0.66 ? hi : d >= half ? lo : hi + ((lo - hi) * (d - half * 0.66)) / (half * 0.34); }

/** list: [[x, z, kind], …] (wagons stand along x; both long sides are lettered). */
export function wagonLetters(w, list) {
  const L = list.filter((q) => KIND[q[2]]), CW = 640, CH = 248, cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const c = cv.getContext('2d'), F = '"Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif';
  c.textBaseline = 'middle'; c.lineJoin = 'round'; const P = [], U = [], I = [];
  const quad = (pts, uv) => { const s = P.length / 3; for (const p of pts) P.push(...p); U.push(...uv); I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  L.slice(0, 12).forEach(([x, z, kind], n) => {
    const K = KIND[kind], cx = (n % 3) * CW, cy = Math.floor(n / 3) * CH, h = (k) => w.hash(x * 1.7 + k, z * 0.9 - k * 3.1), num = K.no + Math.floor(h(1) * 98) + 1;
    c.save(); c.beginPath(); c.rect(cx, cy, CW, CH); c.clip(); c.fillStyle = c.strokeStyle = '#d9d7ca';
    const bold = (t, X, Y, px, lw = 0) => { c.font = `600 ${px}px ${F}`; c.fillText(t, X, Y); if (lw) { c.lineWidth = lw; c.strokeText(t, X, Y); } };
    bold(`${K.type} ${num}`, cx + 16, cy + 56, 92, 5); c.fillRect(cx + 16, cy + 112, 600, 5); bold(`荷重 ${K.load}`, cx + 18, cy + 152, 46, 0.8); bold(`自重 ${K.own}`, cx + 18, cy + 208, 46, 0.8); bold(K.to, cx + 330, cy + 178, 60, 0.8);
    c.globalCompositeOperation = 'destination-out';                                             // flaked and rubbed paint
    for (let i = 0; i < 900; i++) { c.globalAlpha = 0.35 + 0.65 * h(i + 40); c.beginPath(); c.ellipse(cx + h(i * 3 + 5) * CW, cy + h(i * 5 + 9) * CH, 0.6 + 4.2 * h(i + 7) ** 5, 0.6 + 3 * h(i + 11) ** 4, h(i) * 6, 0, 7); c.fill(); }
    for (let i = 0; i < 26; i++) { c.globalAlpha = 0.25 + 0.4 * h(i + 90); c.fillRect(cx + h(i * 7 + 3) * CW, cy + h(i + 3) * CH, 1 + 2 * h(i + 60), 30 + 120 * h(i + 80)); }
    for (let i = 0; i < 7; i++) { const X = cx + h(i + 200) * CW, Y = cy + h(i + 210) * CH, r = 22 + 50 * h(i + 220), g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.8; c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); }
    c.restore();
    const [sx, sy] = K.size, nx = K.r || kind !== 'flat' ? 48 : 1, ny = K.r ? 8 : 1, u = (a) => (cx + 2 + a * (CW - 4)) / 2048, v = (b) => 1 - (cy + 2 + (1 - b) * (CH - 4)) / 1024;
    const pt = (a, b, s) => { const X = K.at[0] + (a - 0.5) * sx, Y = K.at[1] + (b - 0.5) * sy; let Z; if (K.r) { const r = K.r(X), t = (Y - 2.4) / r; return [x + X * s, 2.4 + Math.sin(t) * r, z + Math.cos(t) * r * s]; } Z = K.z(X); return [x + X * s, Y, z + Z * s]; };
    for (const s of [1, -1]) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a0 = i / nx, a1 = (i + 1) / nx, b0 = j / ny, b1 = (j + 1) / ny; quad([pt(a0, b0, s), pt(a1, b0, s), pt(a1, b1, s), pt(a0, b1, s)], [u(a0), v(b0), u(a1), v(b0), u(a1), v(b1), u(a0), v(b1)]); }
    if (kind === 'tank') for (const s of [1, -1]) {                                              // danger board on its bracket
      const X = 4.05, q = (a, b) => [x + (X + a * 0.25) * s, 2.42 + b * 0.25, z + 1.384 * s]; w.B(x + (X - 0.25) * s, 2.17, z + 1.35 * s, x + (X + 0.25) * s, 2.67, z + 1.381 * s, 'paint', { collide: false, color: '#17181a' }); quad([q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], [1922 / 2048, 1 - 126 / 1024, 2046 / 2048, 1 - 126 / 1024, 2046 / 2048, 1 - 2 / 1024, 1922 / 2048, 1 - 2 / 1024]);
    }
  });
  c.fillStyle = '#17181a'; c.fillRect(1920, 0, 128, 128); c.fillStyle = '#d8b02a'; c.font = `700 96px ${F}`; c.textAlign = 'center'; c.fillText('危', 1984, 67); for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(70,52,36,${0.2 + 0.5 * w.hash(i, 71)})`; c.fillRect(1920 + 128 * w.hash(i, 72), 128 * w.hash(i, 73), 1 + 3 * w.hash(i, 74), 1 + 4 * w.hash(i, 75)); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.012, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); m.receiveShadow = true; m.name = 'wagon-letters'; w.objects.add(m); return m;
}

/** Years outdoors on a sign plate at (x, y, w, h) of a canvas: faded paint, dirt from the top edge, rust at the cut edges and the screws with runs below them, scratches. h1(i): repeatable random numbers 0…1. */
export function weatherPlate(c, x, y, w, h, h1, { rust = 1 } = {}) {
  const s = h / 128, R = (i, a, b) => a + (b - a) * h1(i), RC = ['88,44,20', '122,64,30', '58,30,16'];
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  let g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, 'rgba(206,202,188,0.20)'); g.addColorStop(0.7, 'rgba(206,202,188,0.05)'); g.addColorStop(1, 'rgba(60,52,40,0.16)'); c.fillStyle = g; c.fillRect(x, y, w, h);
  for (let i = 0; i < 6; i++) { const X = x + w * h1(i + 1), Y = y + h * h1(i + 11), r = R(i + 21, 30, 110) * s; g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(48,42,32,${R(i + 31, 0.05, 0.17)})`); g.addColorStop(1, 'rgba(48,42,32,0)'); c.fillStyle = g; c.fillRect(X - r, Y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 22; i++) { const X = x + w * h1(i + 41), L = h * R(i + 71, 0.15, 1); g = c.createLinearGradient(0, y, 0, y + L); g.addColorStop(0, `rgba(40,34,26,${R(i + 101, 0.08, 0.30)})`); g.addColorStop(1, 'rgba(40,34,26,0)'); c.fillStyle = g; c.fillRect(X, y, R(i + 131, 1, 6) * s, L); }
  const blot = (X, Y, r, i, a) => { c.fillStyle = `rgba(${RC[i % 3]},${a})`; c.beginPath(); for (let k = 0; k < 9; k++) { const q = k / 9 * 6.283, d = r * (0.55 + 0.75 * h1(i * 13 + k)); c[k ? 'lineTo' : 'moveTo'](X + Math.cos(q) * d, Y + Math.sin(q) * d); } c.fill(); };
  const n = Math.round(rust * (w + h) / (9 * s)); for (let i = 0; i < n; i++) { const t = h1(i + 200) * 2 * (w + h), b = h1(i + 500) ** 4, r = (0.8 + 7 * b) * s, k = h1(i + 800) ** 2 * 3 * s, [X, Y] = t < w ? [x + t, y + k] : t < 2 * w ? [x + t - w, y + h - k] : t < 2 * w + h ? [x + k, y + t - 2 * w] : [x + w - k, y + t - 2 * w - h]; blot(X, Y, r, i, 0.45 + 0.5 * h1(i + 900)); }
  const at = [[0.035, 0.14], [0.965, 0.14], [0.035, 0.86], [0.965, 0.86], ...(w > 5 * h ? [[0.5, 0.08], [0.5, 0.92]] : [])];
  at.forEach(([u, v], i) => {
    const X = x + u * w, Y = y + v * h, k = h1(i + 1000) * rust, r = (6 + 17 * k) * s; g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(96,48,20,${0.35 + 0.55 * k})`); g.addColorStop(1, 'rgba(96,48,20,0)'); c.fillStyle = g; c.fillRect(X - r, Y - r, 2 * r, 2 * r);
    const L = (12 + 66 * k) * s; g = c.createLinearGradient(0, Y, 0, Y + L); g.addColorStop(0, `rgba(92,46,20,${0.25 + 0.55 * k})`); g.addColorStop(1, 'rgba(92,46,20,0)'); c.fillStyle = g; c.fillRect(X - 1.6 * s, Y, 3.4 * s, L); c.fillStyle = '#2a2826'; c.beginPath(); c.arc(X, Y, 2.7 * s, 0, 7); c.fill();
  });
  for (let i = 0; i < 7; i++) if (h1(i + 1100) < 0.7 * rust) { const X = x + w * h1(i + 1110), Y = y + h * h1(i + 1120), r = (1.2 + 7 * h1(i + 1130) ** 3) * s; c.fillStyle = 'rgba(176,172,160,0.8)'; blot(X, Y, r * 1.35, i + 40, 0.35); blot(X, Y, r, i, 0.9); }
  for (let i = 0; i < 6; i++) { c.strokeStyle = i % 2 ? 'rgba(235,232,220,0.20)' : 'rgba(20,18,16,0.25)'; c.lineWidth = 0.8 * s; const X = x + w * h1(i + 1200), Y = y + h * h1(i + 1210), q = h1(i + 1220) * 6.283, L = R(i + 1230, 14, 80) * s; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(q) * L, Y + Math.sin(q) * L * 0.5); c.stroke(); }
  c.restore();
}

const FACE = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
/**
 * Numbers and words painted on walls, posts and doors with a stencil, bands of hazard stripes, painted boards — one texture, one mesh for the whole map.
 * list: { t: text, at: [x, y, z] on the surface, f: 'n' | 's' | 'e' | 'w' (the way it looks), h: height of the letters (m) }
 *   col: colour · wear 0…1 · rib: pitch (m) of a corrugated wall, its ridges lose the paint first · stripes: [width] instead of t · board: [background, letters, rim] = a plate, cross: 1 = green cross in the middle (「安全 ✚ 第一」)
 */
export function stencils(w, list, W = 2048, H = 2048) {
  if (!list.length) return null;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), F = '"Hiragino Kaku Gothic StdN", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif', P = [], N = [], U = [], I = [], cells = new Map(); let px = 4, py = 4, row = 0;
  const alloc = (cw, ch) => { if (px + cw > W - 4) { px = 4; py += row + 6; row = 0; } if (py + ch > H - 4) return null; const r = [px, py, cw, ch]; px += cw + 6; row = Math.max(row, ch); return r; };
  const draw = (q, n) => {
    const h1 = (i) => w.hash(n * 5.3 + i * 0.71, i * 1.37 - n * 2.9), res = Math.min(150, Math.max(40, 150 * Math.sqrt(q.h))) / q.h, wear = q.wear ?? 0.5;            // pixels per metre
    if (q.stripes) {
      const cw = Math.round(Math.min(500, q.stripes * res)), ch = Math.round(Math.min(150, q.h * res)), r = alloc(cw, ch); if (!r) return null; const [x, y] = r, st = ch * (q.h > 0.6 ? 0.30 : 0.95);
      c.save(); c.beginPath(); c.rect(x, y, cw, ch); c.clip(); c.fillStyle = '#c79a1c'; c.fillRect(x, y, cw, ch); c.fillStyle = '#17171a'; for (let k = -ch * 2; k < cw + ch; k += st * 2) { c.beginPath(); c.moveTo(x + k, y + ch); c.lineTo(x + k + st, y + ch); c.lineTo(x + k + st + ch, y); c.lineTo(x + k + ch, y); c.fill(); }
      rub(c, x, y, cw, ch, h1, wear, 0); c.restore(); return { r, w: q.stripes, h: q.h };
    }
    const fs = q.h * res, font = `${q.board ? 700 : 800} ${fs}px ${F}`; c.font = font; const text = q.cross ? q.t.slice(0, 2) : q.t, sp = q.board ? 0 : fs * 0.06, tw = [...text].reduce((a, ch) => a + c.measureText(ch).width + sp, 0), half = q.cross ? c.measureText(q.t.slice(2)).width : 0, pad = q.board ? fs * 0.42 : fs * 0.14, cw = Math.ceil(tw + half + (q.cross ? fs * 1.9 : 0) + pad * 2), ch = Math.ceil(fs * (q.board ? 1.7 : 1.24)), r = alloc(cw, ch); if (!r) return null; const [x, y] = r;
    c.save(); c.beginPath(); c.rect(x, y, cw, ch); c.clip(); c.font = font; c.textBaseline = 'middle'; c.textAlign = 'left'; const cy = y + ch * 0.53;
    if (q.board) {
      const [bg, fg, rim] = q.board; c.fillStyle = bg; c.fillRect(x, y, cw, ch); if (rim) { c.strokeStyle = rim; c.lineWidth = fs * 0.05; c.strokeRect(x + fs * 0.07, y + fs * 0.07, cw - fs * 0.14, ch - fs * 0.14); }
      c.fillStyle = fg; c.fillText(text, x + pad, cy);
      if (q.cross) { const X = x + pad + tw + fs * 0.95, a = fs * 0.17, b = fs * 0.5; c.fillStyle = '#1f7a45'; c.fillRect(X - a, y + ch / 2 - b, 2 * a, 2 * b); c.fillRect(X - b, y + ch / 2 - a, 2 * b, 2 * a); c.fillStyle = fg; c.fillText(q.t.slice(2), x + pad + tw + fs * 1.9, cy); }
      weatherPlate(c, x, y, cw, ch, h1, { rust: 0.5 + wear });
    } else {
      c.fillStyle = q.col || '#dcd8c8'; c.strokeStyle = c.fillStyle; let X = x + pad; for (const s of text) { c.fillText(s, X, cy); const lw = c.measureText(s).width; if (/[0-9A-DOPQR]/.test(s) && !/[147C]/.test(s)) { c.save(); c.globalCompositeOperation = 'destination-out'; c.fillRect(X + lw * 0.5 - fs * 0.028, y, fs * 0.056, ch); c.restore(); } X += lw + sp; }   // the bridges that hold the islands of the stencil
      for (let i = 0; i < 90; i++) { c.globalAlpha = 0.10 * h1(i + 30); c.beginPath(); c.arc(x + pad * 0.4 + (cw - pad * 0.8) * h1(i + 130), y + ch * (0.08 + 0.84 * h1(i + 230)), fs * 0.012 * (0.4 + h1(i + 330)), 0, 7); c.fill(); } c.globalAlpha = 1;                                    // overspray
      rub(c, x, y, cw, ch, h1, wear, q.rib ? q.rib * res : 0);
    }
    c.restore(); return { r, w: cw / res, h: ch / res };
  };
  list.forEach((q, n) => {
    const key = [q.t, q.h, q.stripes, q.board, q.col, q.rib, q.v ?? (q.stripes ? n % 3 : 0)].join('|'); if (!cells.has(key)) cells.set(key, draw(q, n + 1)); const C = cells.get(key); if (!C) return;
    const [nx, nz] = FACE[q.f], rx = nz, rz = -nx, [cx, cy, cw, ch] = C.r, hw = C.w / 2, hh = C.h / 2, a = ((w.hash(q.at[0] * 1.3, q.at[2] * 0.7 + q.at[1]) - 0.5) * 2) * (q.stripes ? 0 : q.board ? 0.004 : 0.018), ca = Math.cos(a), sa = Math.sin(a), e = q.off ?? 0.012, s = P.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = u * hw * ca - v * hh * sa, ly = u * hw * sa + v * hh * ca; P.push(q.at[0] + nx * e + rx * lx, q.at[1] + ly, q.at[2] + nz * e + rz * lx); N.push(nx, 0, nz); U.push((cx + (u + 1) / 2 * cw) / W, 1 - (cy + (1 - v) / 2 * ch) / H); }
    I.push(s, s + 1, s + 2, s, s + 2, s + 3);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.012, depthWrite: false, roughness: 0.78, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); m.receiveShadow = true; m.name = 'stencils'; m.renderOrder = 1; w.objects.add(m); return m;
}
/** Paint that flaked, was rubbed off and washed out. rib: pixels between the ridges of a corrugated wall. */
function rub(c, x, y, w, h, h1, wear, rib) {
  c.globalCompositeOperation = 'destination-out'; const s = h / 150;
  for (let i = 0; i < 700 * wear * (w / h); i++) { c.globalAlpha = 0.4 + 0.6 * h1(i + 40); c.beginPath(); c.ellipse(x + h1(i * 3 + 5) * w, y + h1(i * 5 + 9) * h, (0.5 + 6 * h1(i + 7) ** 5) * s, (0.5 + 5 * h1(i + 11) ** 4) * s, h1(i) * 6, 0, 7); c.fill(); }
  for (let i = 0; i < 26 * wear * (w / h); i++) { c.globalAlpha = 0.2 + 0.5 * h1(i + 90); c.fillRect(x + h1(i * 7 + 3) * w, y + h1(i + 3) * h, (1 + 3 * h1(i + 60)) * s, (20 + 110 * h1(i + 80)) * s); }
  for (let i = 0; i < 7 * wear * Math.max(1, w / h); i++) { const X = x + h1(i + 200) * w, Y = y + h1(i + 210) * h, r = (16 + 54 * h1(i + 220)) * s, g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.9; c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); c.fillStyle = '#000'; }
  if (rib) for (let k = 0; k < w; k += rib) { c.globalAlpha = 0.16 + 0.34 * wear * h1(k); c.fillRect(x + k, y, Math.max(1, rib * 0.22), h); }
  c.globalAlpha = 0.14; c.fillRect(x, y, w, h); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
