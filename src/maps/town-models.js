// ============================================================
// GREYZONE — Blender models for the hand-built kits of 霧ヶ崎旧市街 (metro-props.js) and 灰浦港 (harbor-port.js).
// Every function here runs the old builder first (World.look: colliders, loot and random numbers stay exactly the same) and only replaces what is drawn.
// Quarter turns / yaw: a model looks to +z at 0, +x at π/2.
// ============================================================
import { propBox } from '../prop-models.js';

const PI = Math.PI, Q = { s: 0, e: 1, n: 2, w: 3 };
const LEAF = ['#8a8a5a', '#9a8f5c', '#7c8458', '#a0905a'];

/** place() that fits a model into a box: centre x/z, base y, size along the model's own axes. */
const into = (put, name, x, y, z, yaw, wd, h, d, o = {}) => {
  const B = propBox(name), S = [B.max.x - B.min.x, B.max.y - B.min.y, B.max.z - B.min.z];
  put(name, x, y, z, yaw, { ...o, s: [wd / S[0], h / S[1], d / S[2]], pre: [-(B.min.x + B.max.x) / 2, -B.min.y, -(B.min.z + B.max.z) / 2] });
};

/** 霧ヶ崎旧市街: K = makeKit(...). */
export function townModels(w, K) {
  const G = K.g, H = (x, z, k = 0) => w.hash(x, z, k), pick = (L, h) => L[Math.floor(h * L.length) % L.length];
  const swap = (key, names, draw, extra) => { const old = K[key]; K[key] = (...a) => { const r = w.look(names, () => old(...a), (put) => draw(put, ...a)); extra?.(...a); return r; }; };

  swap('car', ['car', 'car_wreck', 'car_wreck_b', 'van', 'van_wreck', 'keitruck', 'bus', 'bus_wreck'], (put, x, y, z, along = 'z', kind = 'car', color = null) => {
    const yaw = along === 'z' ? 0 : PI / 2, h = H(x, z), col = color || pick(['#5a6a5a', '#6a5a4a', '#3a4a5a', '#7a7a72', '#5a2a2a', '#9a9a92', '#2f3a2f', '#8a7a3a'], H(x, z, 1));
    if (kind === 'bus') put(h < 0.25 ? 'bus_wreck' : 'bus', x, y, z, yaw, { tint: color || null, s: [0.97, 1, 0.98] });
    else if (kind === 'van') put('van', x, y, z, yaw, { tint: color || '#c8c8c0', s: [0.96, 0.99, 1] });
    else if (kind === 'kei') put('keitruck', x, y, z, yaw, { tint: color || '#dcdcd4', s: [0.9, 0.97, 0.95] });
    else if (kind === 'taxi') { put('car', x, y, z, yaw, { tint: '#1c1c1e' }); w.C(x, y + 1.45, z, along === 'z' ? 0.42 : 0.16, 0.15, along === 'z' ? 0.16 : 0.42, 'paint', { collide: false, color: '#e8d8a0' }); }
    else if (h < 0.22) put(h < 0.11 ? 'car_wreck' : 'car_wreck_b', x, y, z, yaw);
    else put('car', x, y, z, yaw + (h < 0.6 ? PI : 0), { tint: col });
  });
  swap('vending', ['vending', 'vending_b'], (put, x, z, face = 's', kind = 'vm_red', y = 0) => { const a = Q[face] * PI / 2; if (kind === 'vm_blue' && H(x, z) < 0.6) put('vending_b', x, y, z, a); else put('vending', x, y, z, a, { tint: { vm_blue: '#7a8ea8', vm_tabako: '#6a6a72' }[kind] || null }); });
  swap('pole', ['pole', 'pole_t'], (put, x, z, o = {}) => { const h = o.h || 9; put(o.trans ? 'pole_t' : 'pole', x, 0, z, (o.arm || 'x') === 'x' ? 0 : PI / 2, { s: [1.05, (h - 0.35) / 7.95, 1.05] }); }, (x, z, o = {}) => {
    if (!w.props.has('pole')) return; const h = o.h || 9, d = o.lamp;
    if (d) { const lx = x + (d === 'e' ? 1.5 : d === 'w' ? -1.5 : 0), lz = z + (d === 's' ? 1.5 : d === 'n' ? -1.5 : 0); w.B(Math.min(x, lx) - 0.025, h - 2.3, Math.min(z, lz) - 0.025, Math.max(x, lx) + 0.025, h - 2.25, Math.max(z, lz) + 0.025, 'metal', { collide: false }); w.C(lx, h - 2.38, lz, d === 'e' || d === 'w' ? 0.62 : 0.24, 0.1, d === 'e' || d === 'w' ? 0.24 : 0.62, 'mlampOff', { collide: false }); }
    if (o.sign) { const [nm, face] = o.sign, s = face === 'n' || face === 'w' ? -1 : 1; if (face === 'n' || face === 's') { w.C(x, 1.55, z + s * 0.175, 0.38, 0.72, 0.012, 'paint', { collide: false, color: '#8a8c88' }); G.dec(nm, x, 1.9, z + s * 0.182, face, 0.34); } else { w.C(x + s * 0.175, 1.55, z, 0.012, 0.72, 0.38, 'paint', { collide: false, color: '#8a8c88' }); G.dec(nm, x + s * 0.182, 1.9, z, face, 0.34); } }
  });
  swap('tree', ['snag', 'fir_a', 'fir_b', 'bush_a', 'bush_b'], (put, x, z, h = 6, kind = 'leaf') => {
    const a = H(x, z) * 6.28;
    if (kind === 'pine') { put(H(x, z, 1) < 0.5 ? 'fir_b' : 'fir_a', x, 0, z, a, { s: (h * 1.25) / 13 }); return; }
    put('snag', x, 0, z, a, { s: [h / 7.4, h / 7.6, h / 7.4] }); if (kind !== 'leaf') return;
    for (let i = 0; i < 7; i++) { const b = i * 2.4 + a, r = (i ? 0.75 + 0.55 * H(x, z, i + 5) : 0) * h / 6, s = (0.72 + 0.3 * H(x, z, i + 12)) * h / 6; put(i & 1 ? 'bush_a' : 'bush_b', x + Math.cos(b) * r, h * (i ? 0.56 + 0.05 * i : 0.8) - 0.4, z + Math.sin(b) * r, b * 3, { s, tint: pick(LEAF, H(x, z, i + 20)) }); }
  });
  swap('pots', ['deadplant', 'bush_a'], (put, x, z, n, axis = 'x') => {
    for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 0.5, px = axis === 'x' ? x + o : x + (H(x, i) - 0.5) * 0.1, pz = axis === 'x' ? z + (H(z, i) - 0.5) * 0.1 : z + o; put('deadplant', px, 0, pz, H(px, pz) * 6.28, { s: 0.5 + 0.34 * H(px, pz, 1) }); if (H(px, pz, 2) < 0.45) put('bush_a', px, 0.24, pz, H(px, pz, 3) * 6.28, { s: 0.16 + 0.1 * H(px, pz, 4), tint: pick(LEAF, H(px, pz, 5)) }); }
  });
  swap('crates', 'pcrate', (put, x, z, n = 3) => { for (let i = 0; i < n; i++) into(put, 'pcrate', x + (H(x, z, i) - 0.5) * 0.05, i * 0.27, z + (H(x, z, i + 9) - 0.5) * 0.05, (H(x, z, i + 4) - 0.5) * 0.14 + (H(x, z, i) < 0.5 ? PI : 0), 0.5, 0.28, 0.37, { tint: pick(['#d8b020', '#b8281c', '#2a5a9a'], H(x, z, i + 2)) }); });
  swap('trash', 'trashbag', (put, x, z, n = 4) => { for (let i = 0; i < n + 1; i++) { const a = i * 2.4 + H(x, z) * 6, r = i < 3 ? 0.36 : 0.1, s = 0.85 + 0.35 * H(x, z, i + 1); put('trashbag', x + Math.cos(a) * r, i < 3 ? 0 : 0.3 + (i - 3) * 0.12, z + Math.sin(a) * r * 0.8, a * 2, { s, tint: pick(['#6a6e74', '#8a8e90', '#ffffff', '#50586a'], H(x, z, i + 3)), rx: i < 3 ? 0 : 0.25 }); } });
  swap('bikes', 'bicycle', (put, x, z, n, axis = 'x', seed = 1) => {
    for (let i = 0; i < n; i++) { const h = H(x + i, z, seed), o = (i - (n - 1) / 2) * 0.55, j = (H(x, z + i, 2) - 0.5) * 0.15, down = h < 0.14; put('bicycle', axis === 'x' ? x + o : x + j, down ? 0.3 : 0, axis === 'x' ? z + j : z + o, (axis === 'x' ? 0 : PI / 2) + (h < 0.7 ? 0 : PI) + (H(x + i, z, 3) - 0.5) * 0.3, { rz: down ? PI / 2 - 0.25 : (H(x + i, z, 4) - 0.5) * 0.14, s: 0.94, tint: pick(['#9ab0d0', '#d09a92', '#a0a0a0', '#b0c088', '#ffffff', '#c8b080'], H(x + i, z, 5)) }); }
  });
  swap('acUnit', 'aircon', (put, side, f, a, y) => { const s = side === 's' || side === 'e' ? 1 : -1, c = f + s * 0.2, hz = side === 'n' || side === 's'; into(put, 'aircon', hz ? a : c, y, hz ? c : a, Q[side] * PI / 2, 0.86, 0.6, 0.34); });
  swap('sofa', 'sofa', (put, x, y, z, alongX = true, color = '#5a2a2a') => into(put, 'sofa', x, y, z, alongX ? 0 : PI / 2, 2.2, 0.86, 0.9, { tint: color === '#5a2a2a' ? '#8a5a50' : color }));
  swap('lockers', 'locker', (put, x0, y, z, n, alongX = true) => { const m = Math.max(1, Math.round(n / 2)), wd = n * 0.5 / m; for (let i = 0; i < m; i++) { const o = (i + 0.5) * wd; into(put, 'locker', alongX ? x0 + o : x0, y, alongX ? z : z + o, alongX ? 0 : PI / 2, wd - 0.01, 1.9, 0.5); } });
  swap('shelf', ['shelf', 'carton', 'pcrate', 'tote'], (put, x0, z, len, y = 0, h = 2.0, depth = 0.6) => {
    const n = Math.max(1, Math.round(len / 1.0)); for (let i = 0; i < n; i++) into(put, 'shelf', x0 + (i + 0.5) * len / n, y, z, 0, len / n, h, depth);
  });
  swap('cone', ['cone', 'cone_b'], (put, x, z, y = 0) => { const h = H(x, z); if (h < 0.2) put('cone_b', x, y, z, h * 30); else put('cone', x, y, z, h * 6.28, { rz: (h - 0.6) * 0.04 }); });
  swap('drum', 'drum', (put, x, z, y = 0, color = '#2a4a6a') => put('drum', x, y, z, H(x, z) * 6.28, { tint: color }));
  swap('bin', 'trashcan', (put, x, z) => into(put, 'trashcan', x, 0, z, PI / 2, 0.72, 1.0, 0.62));
  swap('cardboard', 'carton', (put, x, z, y = 0) => { for (let i = 0; i < 3; i++) put('carton', x + (i === 1 ? 0.2 : i ? -0.02 : -0.2), i === 2 ? y + 0.345 : y, z + (H(x, z, i) - 0.5) * 0.12, (H(x, z, i + 3) - 0.5) * 0.5, { s: [1.02, 1, 1.02] }); });
  swap('barrier', 'barrier', (put, x, z, along) => into(put, 'barrier', x, 0, z, along ? 0 : PI / 2, 2.2, 0.85, 0.6));
  swap('desk', 'desk', (put, x, y, z, rot = false) => into(put, 'desk', x, y, z, rot ? (H(x, z) < 0.5 ? PI / 2 : -PI / 2) : H(x, z) < 0.5 ? 0 : PI, 1.6, 0.75, 0.8));
  return K;
}

/** 灰浦港: T = makeTools(w, K). */
export function portModels(w, T) {
  const H = (x, z, k = 0) => w.hash(x, z, k), swap = (key, names, draw) => { const old = T[key]; T[key] = (...a) => w.look(names, () => old(...a), (put) => draw(put, ...a)); };
  swap('drum', 'drum', (put, x, z, color = '#3a5a6a', y = 0) => put('drum', x, y, z, H(x, z) * 6.28, { tint: color }));
  swap('crate', ['shipcrate', 'shipcrate_mil'], (put, x, z, s = 1.2, h = s, y0 = 0, color = null) => into(put, H(x, z) < 0.75 ? 'shipcrate' : 'shipcrate_mil', x, y0, z, Math.floor(H(x, z, 1) * 4) * PI / 2, s, h, s, { tint: color }));
  return T;
}
