// ============================================================
// GREYZONE — 灰沢ダム: everything painted, screwed or scribbled onto the concrete.
//  • stencilled block numbers and warnings (glyph by glyph, with the bridges of a real stencil, worn differently each time)
//  • enamel water-level boards (▼), staff gauges in centimetres, chalk notes of the last crack survey
//  All in the print atlas of dam-finish.js.
// ============================================================
import { ART, print } from './dam-finish.js';

const DIN = '"DIN Condensed","Bahnschrift","Roboto Condensed","Arial Narrow",Impact,sans-serif', GO = '"Hiragino Kaku Gothic StdN","Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic","Meiryo",sans-serif', HAND = '"Klee","YuKyokasho","Hiragino Maru Gothic ProN","Yu Gothic",sans-serif';

/** Paint that let go: specks where the concrete is rough, flakes, a few scratches. */
function wearOff(c, W, H, R, k = 1) {
  c.save(); c.globalCompositeOperation = 'destination-out'; const blob = (x, y, r, a) => { c.fillStyle = `rgba(0,0,0,${a})`; c.beginPath(); for (let i = 0; i < 7; i++) { const t = (i / 7) * 6.283, q = r * (0.45 + R() * 0.8); c.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); } c.fill(); };
  for (let i = 0, n = (W * H) / 26 * k; i < n; i++) blob(R() * W, R() * H, 0.5 + R() ** 7 * 5, 0.4 + R() * 0.6);
  for (let i = 0, n = 2 + (W * H) / 5200 * k; i < n; i++) { const x = R() * W, y = R() * H, s = 3 + R() * 8 * k; for (let j = 0; j < 9; j++) blob(x + (R() - 0.5) * s * 2.6, y + (R() - 0.5) * s * 2.2, s * (0.2 + R() * 0.5), 0.75 + R() * 0.25); }
  for (let i = 0; i < 4 * k; i++) { c.strokeStyle = `rgba(0,0,0,${0.3 + R() * 0.5})`; c.lineWidth = 0.6 + R() * 1.4; c.beginPath(); const x = R() * W, y = R() * H; c.moveTo(x, y); c.lineTo(x + (R() - 0.5) * 60, y + R() * 50); c.stroke(); }
  c.fillStyle = 'rgba(0,0,0,0.1)'; c.fillRect(0, 0, W, H); c.restore();
}
const CUT = { 0: [0.5], 4: [0.62], 6: [0.5], 8: [0.5], 9: [0.5], A: [0.5], B: [0.56], D: [0.5], P: [0.5], R: [0.5], O: [0.5] }, GW = 92, GH = 140;
const glyph = (ch, k) => [GW, GH, (c, W, H, R) => {
  c.fillStyle = '#ffffff';
  if (ch === '→' || ch === '←') { c.save(); if (ch === '←') { c.translate(W, 0); c.scale(-1, 1); } c.fillRect(4, H * 0.43, W * 0.5, H * 0.14); c.beginPath(); c.moveTo(W * 0.52, H * 0.24); c.lineTo(W - 4, H * 0.5); c.lineTo(W * 0.52, H * 0.76); c.fill(); c.restore(); }
  else if (ch === '|') c.fillRect(W * 0.44, 2, W * 0.12, H - 4);
  else if (ch === '.') c.fillRect(W * 0.36, H * 0.84, W * 0.26, H * 0.14);
  else if (ch === '-') c.fillRect(W * 0.16, H * 0.44, W * 0.68, H * 0.12);
  else { c.font = `bold 200px ${DIN}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const m = c.measureText(ch), h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, sx = ((ch === '1' ? 0.52 : 0.86) * W) / w, sy = (H - 6) / h; c.save(); c.translate(W / 2 + ((m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2) * sx, H - 3 - m.actualBoundingBoxDescent * sy); c.scale(sx, sy); c.fillText(ch, 0, 0); c.restore(); }
  for (const x of CUT[ch] || []) c.clearRect(W * x - 4, 0, 8, H); wearOff(c, W, H, R, k);
}];
for (const ch of '0123456789') { ART['g' + ch + 'a'] = glyph(ch, 0.8); ART['g' + ch + 'b'] = glyph(ch, 1.7); }
for (const ch of 'ABELNPTU→←|.-') ART['g' + ch + 'a'] = glyph(ch, 1.1);

const word = (s, col = '#ffffff', k = 1.1) => [s.length * 104 + 8, 112, (c, W, H, R) => { c.fillStyle = col; c.font = `900 100px ${GO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...s].forEach((t, i) => { const x = 56 + i * 104; c.fillText(t, x, H / 2 + 5); c.clearRect(x - 22, 0, 4, H); c.clearRect(x + 19, 0, 4, H); }); wearOff(c, W, H, R, k); }];
Object.assign(ART, { wFire: word('火気厳禁', '#ffffff', 1.2), wPath: word('通路確保', '#ffffff', 1.4), wAdit: word('横坑', '#ffffff', 0.45), wStair: word('階段', '#ffffff', 0.45), wOut: word('出口', '#ffffff', 0.45) });

/** Enamelled steel: white glaze over a dark edge, chipped at the screws, rust below every chip. */
const enamel = (s, sub = '') => [420, 116, (c, W, H, R) => {
  const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  c.fillStyle = '#23262a'; rr(0, 0, W, H, 12); c.fill(); c.fillStyle = '#e4e2d6'; rr(3, 3, W - 6, H - 6, 10); c.fill(); c.strokeStyle = '#20386a'; c.lineWidth = 3; rr(11, 11, W - 22, H - 22, 6); c.stroke();
  c.fillStyle = '#b3261c'; c.beginPath(); const ty = sub ? H * 0.42 : H * 0.5; c.moveTo(34, ty - 17); c.lineTo(76, ty - 17); c.lineTo(55, ty + 19); c.fill(); c.fillStyle = '#1c2f5c'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `bold 46px ${GO}`; const w = c.measureText(s).width, m = W - 122; c.save(); c.translate(88, ty + 2); if (w > m) c.scale(m / w, 1); c.fillText(s, 0, 0); c.restore(); if (sub) { c.font = `600 19px ${GO}`; c.fillText(sub, 90, H * 0.78); }
  const rust = (x, y, r) => { const g = c.createRadialGradient(x, y, 0, x, y, r * 2.4); g.addColorStop(0, 'rgba(70,32,14,0.95)'); g.addColorStop(0.42, 'rgba(110,52,22,0.6)'); g.addColorStop(1, 'rgba(120,64,28,0)'); c.fillStyle = g; c.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); const L = r * (3 + R() * 7), q = c.createLinearGradient(0, y, 0, y + L); q.addColorStop(0, 'rgba(110,54,22,0.55)'); q.addColorStop(1, 'rgba(120,64,28,0)'); c.fillStyle = q; c.fillRect(x - r * 0.6, y, r * 1.2, L); };
  for (const [x, y] of [[17, 17], [W - 17, 17], [17, H - 17], [W - 17, H - 17]]) { if (R() < 0.8) rust(x, y, 3 + R() * 6); c.fillStyle = '#7e8078'; c.beginPath(); c.arc(x, y, 4.4, 0, 7); c.fill(); c.strokeStyle = '#3a3a36'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 3, y - 2); c.lineTo(x + 3, y + 2); c.stroke(); }
  for (let i = 0; i < 5; i++) rust(R() < 0.5 ? R() * 26 : W - R() * 26, R() * H, 2 + R() * 7); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(66,58,40,${R() * 0.14})`; c.fillRect(R() * W, 0, 1 + R() * 9, H * (0.2 + R() * 0.8)); }
  const g = c.createLinearGradient(0, H * 0.4, 0, H); g.addColorStop(0, 'rgba(64,54,36,0)'); g.addColorStop(1, 'rgba(64,54,36,0.34)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
}];
Object.assign(ART, { eStop: enamel('排水ポンプ停止水位'), eRun: enamel('排水ポンプ起動水位'), eAlarm: enamel('浸水警報水位', '制御室へ連絡のこと'), eMain: enamel('主機停止水位'), eEvac: enamel('退避水位', '横坑より直ちに退出'), eHigh: enamel('計画高水位'), eFull: enamel('常時満水位'), eTail: enamel('放水位測点', '１号放水口'), eFlood: enamel('洪水痕跡水位', '昭和57年９月12日　台風18号') });
ART.staff = [76, 600, (c, W, H, R) => {      // one metre: centimetres in steps of five, red every ten
  c.fillStyle = '#e6e4d8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#2b2d2c'; c.lineWidth = 2; c.strokeRect(1, 1, W - 2, H - 2); const y = (cm) => H - (cm / 100) * H;
  for (let d = 0; d < 10; d++) { const col = d % 2 ? '#1c1e1e' : '#b0281e'; c.fillStyle = col; c.fillRect(2, y(d * 10 + 5), 10, H * 0.05); for (let k = 0; k < 5; k++) c.fillRect(2, y(d * 10 + k * 2 + 1), k ? 24 : 34, H * 0.01); c.font = `bold 44px ${DIN}`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(String(d), W - 7, y(d * 10 + 5.2)); }
  for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(70,58,36,${R() * 0.2})`; c.fillRect(R() * W, R() * H, 2 + R() * 14, 10 + R() * 90); } for (const [u, v] of [[0.5, 0.012], [0.5, 0.988], [0.5, 0.5]]) { const g = c.createRadialGradient(W * u, H * v, 0, W * u, H * v, 16); g.addColorStop(0, 'rgba(66,30,14,0.95)'); g.addColorStop(0.4, 'rgba(104,50,22,0.55)'); g.addColorStop(1, 'rgba(110,60,28,0)'); c.fillStyle = g; c.fillRect(0, H * v - 20, W, 40); }
}];
const chalk = (L, col) => [330, 40 + L.length * 40, (c, W, H, R) => { c.fillStyle = col; c.textBaseline = 'middle'; L.forEach((s, i) => { c.save(); c.translate(12 + R() * 8, 34 + i * 40); c.rotate((R() - 0.5) * 0.05); c.font = `${34 + R() * 5}px ${HAND}`; c.fillText(s, 0, 0, W - 20); c.restore(); }); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(0,0,0,${0.2 + R() * 0.6})`; c.fillRect(R() * W, R() * H, 1 + R() * 1.6, 1); } c.globalCompositeOperation = 'source-over'; }];
Object.assign(ART, { cA: chalk(['No.7  W=0.4', '61.5.12 白石'], '#e9e6d4'), cB: chalk(['漏水 2.1ℓ/分', '↓ 増えている'], '#ecd98a'), cC: chalk(['ひび No.12', 'W=0.25 変化なし'], '#e9e6d4'), cD: chalk(['止水 要', '8/3  8/9  8/15'], '#f0b8a4') });

/** Stencilled text, its middle at (x, y, z), h = height of the letters. rot = the stencil was not quite level. */
export function stencil(K, text, x, y, z, yaw, h, { col = '#c9c7bb', rot = 0, off = 0.006, gap = 0.12, seed = 0 } = {}) {
  const L = [...text], w = (ch) => (ch === ' ' ? 0.34 : ch === '.' || ch === '|' ? 0.42 : 0.66) * h, tot = L.reduce((a, ch) => a + w(ch) + gap * h, -gap * h), c = Math.cos(yaw), s = Math.sin(yaw); let u = -tot / 2, n = seed;
  for (const ch of L) { const q = w(ch), a = u + q / 2; u += q + gap * h; if (ch === ' ') continue; const v = ART['g' + ch + 'b'] && (n++ * 7 + ch.charCodeAt(0)) % 3 === 0 ? 'b' : 'a'; print(K, 'g' + ch + v, x + c * a * Math.cos(rot), y + a * Math.sin(rot), z - s * a * Math.cos(rot), yaw, 0.66 * h, { h, rot, off, col }); }
}
/** Enamel board on two screws, never quite level: a thin plate with its own edge. (x, y, z) = its middle, w = width. */
export function plate(K, name, x, y, z, yaw, w, rot = 0) {
  const h = (w * 116) / 420, S = K.b('steel'), nx = Math.sin(yaw), nz = Math.cos(yaw), c = Math.cos(rot), s = Math.sin(rot), P = (a, b, d) => { const p = a * c - b * s, q = a * s + b * c; return [x + nx * d + nz * p, y + q, z + nz * d - nx * p]; }, W = w / 2, H = h / 2, e = '#6d706a';
  S.quad(P(-W, H, 0.018), P(W, H, 0.018), P(W, H, 0), P(-W, H, 0), e); S.quad(P(-W, -H, 0), P(W, -H, 0), P(W, -H, 0.018), P(-W, -H, 0.018), e); S.quad(P(-W, -H, 0), P(-W, -H, 0.018), P(-W, H, 0.018), P(-W, H, 0), e); S.quad(P(W, -H, 0.018), P(W, -H, 0), P(W, H, 0), P(W, H, 0.018), e);
  print(K, name, x, y, z, yaw, w, { rot, off: 0.0185 });
}
/** Staff gauge: boards of one metre on a steel strip, from y0 upwards. */
export function staff(K, x, y0, z, yaw, metres, w = 0.13) {
  const nx = Math.sin(yaw), nz = Math.cos(yaw), S = K.b('steel'), P = (a, b, d) => [x + nx * d + nz * a, y0 + b, z + nz * d - nx * a], W = w / 2, e = '#5d625e';
  S.quad(P(-W, 0, 0), P(-W, 0, 0.03), P(-W, metres, 0.03), P(-W, metres, 0), e); S.quad(P(W, 0, 0.03), P(W, 0, 0), P(W, metres, 0), P(W, metres, 0.03), e); S.quad(P(-W, metres, 0.03), P(W, metres, 0.03), P(W, metres, 0), P(-W, metres, 0), e);
  for (let i = 0; i < metres; i++) print(K, 'staff', x, y0 + i + 0.5, z, yaw, w, { h: 0.998, off: 0.0305 });
}
