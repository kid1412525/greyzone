import * as THREE from 'three';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export function wrapAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
export const dampAngle = (a, b, lambda, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-lambda * dt));
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const fmtTime = (s) => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`; };
export const fmtMoney = (n) => '₵' + Math.round(n).toLocaleString('ja-JP');

export function canvasTexture(size, draw, { repeat = 1, srgb = true, w = size, h = size } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let _glow = null;
export function glowTexture() {
  if (_glow) return _glow;
  _glow = canvasTexture(64, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
  });
  return _glow;
}
let _halo = null;
/** Light around a lamp: a small core and a long faint skirt (stays round and soft when it is multiplied far above white). Black background: only for additive blending. */
export function haloTexture() {
  if (_halo) return _halo;
  _halo = canvasTexture(128, (ctx, w) => {
    const d = ctx.createImageData(w, w);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const r = Math.min(1, Math.hypot(x + 0.5 - w / 2, y + 0.5 - w / 2) / (w / 2)), f = 1 / (1 + (r / 0.045) ** 2) * (1 - r) * (1 - r), v = Math.round(255 * Math.pow(f, 1 / 2.2)), i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    ctx.putImageData(d, 0, 0);
  });
  return _halo;
}
