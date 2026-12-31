// ============================================================
// GREYZONE — Blender models for the hand-built kits of 霧ヶ崎旧市街 (metro-props.js) and 灰浦港 (harbor-port.js).
// Every function here runs the old builder first (World.look: colliders, loot and random numbers stay exactly the same) and only replaces what is drawn.
// Quarter turns / yaw: a model looks to +z at 0, +x at π/2.
// ============================================================
import * as THREE from 'three';
import { haloTexture } from '../utils.js';
import { propBox } from '../prop-models.js';

/** What still burns outdoors after eleven years: lamp heads, vending machines, paper lanterns, bare bulbs. Looks only; the spill of light comes from World.lampSpots (light-volume.js). */
export function townLights(w) {
  if (!w.props?.on) return { spot() {}, day() {}, halo() {}, head() {}, bulbs() {}, wall() {} };
  const M = w.M;
  if (!M.tlamp) {
    M.tlamp = new THREE.MeshStandardMaterial({ color: '#e8e2d0', emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 2.6, roughness: 0.4 });
    M.ttube = new THREE.MeshStandardMaterial({ color: '#e4ecee', emissive: new THREE.Color('#dcefff'), emissiveIntensity: 1.8, roughness: 0.4 });
    M.tlampN = M.tlamp.clone(); M.tlampD = M.tlamp;      // street lamps on a light switch: dark by day
  }
  // the materials outlive the world: every new world has to list them again, or their lamps stay as the last raid left them
  for (const [L, m] of [[w.powerMats ||= [], M.tlamp], [w.powerMats, M.ttube], [w.nightMats ||= [], M.tlampN]]) if (!L.includes(m)) L.push(m);
  const NC = { collide: false };
  const L = {
    /** p: power, r: reach (m), shaded: a hood throws the light down */
    spot(x, y, z, p, r, shaded = false, night = false) {      // night: switched off by day
      if (!w._ghost) (w.lampSpots ||= []).push([x, y, z, p, r, shaded, 1, shaded && y > 3.5 ? Math.min(46, y * 2.5 + 1) : 9, y > 10 ? 1 : 0, night]); },
    /** Burns by day only: after dark other lamps stand for it. sky: daylight through a hole, nothing that glows hangs there. */
    day(x, y, z, p, r, sky = false) { if (!w._ghost) (w.lampSpots ||= []).push([x, y, z, p, r, false, 1, 9, 0, false, true, sky]); },
    halo(x, y, z, s, col = '#ffd9a0', k = 2.2) { if (w._ghost) return; const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(col).multiplyScalar(k), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); o.position.set(x, y, z); o.scale.setScalar(s); o.visible = false; w.objects.add(o); (w.nightGlows ||= []).push(o); },
    /** Glowing lens under a street-lamp head at (x, y, z), wx by wz metres. */
    head(x, y, z, wx, wz, p = 6, r = 16) { w.B(x - wx / 2, y - 0.02, z - wz / 2, x + wx / 2, y, z + wz / 2, 'tlampN', NC); L.spot(x, y - 0.12, z, p, r, true, true); L.halo(x, y - 0.06, z, 3.0); },
    // (halos without fog: an additive sprite adds the colour of the fog over its whole square)
    /** Hooded lamp on a wall (n: which way the wall looks), over a door or a sign; on after dark. */
    wall(x, y, z, nx, nz, p = 5, r = 13, out = 0.42) {
      const X = x + nx * out, Z = z + nz * out; w.B(Math.min(x, X) - 0.02, y + 0.10, Math.min(z, Z) - 0.02, Math.max(x, X) + 0.02, y + 0.14, Math.max(z, Z) + 0.02, 'paint', { collide: false, color: '#3c4143' });
      w.B(X - 0.17, y, Z - 0.17, X + 0.17, y + 0.09, Z + 0.17, 'paint', { collide: false, color: '#43484a' }); w.B(X - 0.10, y - 0.05, Z - 0.10, X + 0.10, y, Z + 0.10, 'tlampN', NC); L.spot(X, y - 0.12, Z, p, r, true, true); L.halo(X, y - 0.05, Z, 2.0);
    },
    /** Bare bulbs on a cord from hook to hook; lit: which of them still burn. */
    bulbs(a, b, n, lit, p = 1.3, r = 7.5, wire = null) { wire?.(...a, ...b, 0.14); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t - 0.14 * 4 * t * (1 - t); w.B(x - 0.018, y - 0.08, z - 0.018, x + 0.018, y, z + 0.018, 'paint', { collide: false, color: '#1c1d1e' }); w.B(x - 0.03, y - 0.15, z - 0.03, x + 0.03, y - 0.08, z + 0.03, lit.includes(i) ? 'tlamp' : 'paint', { collide: false, color: lit.includes(i) ? '#ffffff' : '#77776e' }); if (lit.includes(i)) { L.spot(x, y - 0.12, z, p, r); L.halo(x, y - 0.11, z, 1.3, '#ffcf8c', 1.4); } } },
  };
  return L;
}

const PI = Math.PI, Q = { s: 0, e: 1, n: 2, w: 3 };
const LEAF = ['#8a8a5a', '#9a8f5c', '#7c8458', '#a0905a'];

/** place() that fits a model into a box: centre x/z, base y, size along the model's own axes. */
export const into = (put, name, x, y, z, yaw, wd, h, d, o = {}) => {
  const B = propBox(name), S = [B.max.x - B.min.x, B.max.y - B.min.y, B.max.z - B.min.z];
  put(name, x, y, z, yaw, { ...o, s: [wd / S[0], h / S[1], d / S[2]], pre: [-(B.min.x + B.max.x) / 2, -B.min.y, -(B.min.z + B.max.z) / 2] });
};

/** Style (src/maps/interior.js) of a storey of the old town, by the corner of the building. */
const ROOMS = {
  '-41,-25': ['guard'], '-46,-42': ['shop'], '-46,-62': ['office', 'open', 'chief'], '-24,-62': ['parcels', 'washitsu'], '0.3,-62': ['canteen', 'washitsu'], '30,-48': ['foyer', 'hotel', 'hotel', 'chief'], '62,-34': ['garage_c', 'site'],
  '-84,-62': ['temple'], '-86,-26': ['washitsu', 'washitsu'], '-44,20': ['market'], '6,24': ['lobby', 'washitsu', 'washitsu'], '34,18': ['arcade'], '60,18': ['goods'], '-86,20': ['bath'], '28,-64': ['izakaya', 'washitsu'], '30,-20': ['canteen'], '-11,22': ['waiting', 'washitsu'],
};
export const townStyle = (d, L) => ROOMS[`${d.x0},${d.z0}`]?.[L] || 'washitsu';

/** Windows of the standing bus: panes that mirror the sky through eleven years of dust, in rubber frames that stand proud of the sheet metal (the model only has them painted on). */
function busGlass(w, x, y, z, alongZ) {
  w.M.busglass ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.20, metalness: 0.55 });
  const b = (a0, h0, c0, a1, h1, c1, m, color) => { const N = { collide: false, color }; if (alongZ) w.B(x + a0, y + h0, z + c0, x + a1, y + h1, z + c1, m, N); else w.B(x + c0, y + h0, z - a1, x + c1, y + h1, z - a0, m, N); };      // a across, c along (front at +c)
  const pane = (s, c0, c1, h0, h1, i) => { const X = 1.205, r = 0.045, o = s * (X + 0.026), k = s * (X - 0.02), g = ['#6f7a7e', '#7d8688', '#626d72', '#757d7c'][i % 4];
    b(Math.min(k, s * (X + 0.012)), h0, c0, Math.max(k, s * (X + 0.012)), h1, c1, 'busglass', g); b(Math.min(k, s * (X + 0.017)), h0 + (h1 - h0) * 0.66, c0, Math.max(k, s * (X + 0.017)), h0 + (h1 - h0) * 0.66 + 0.022, c1, 'paint', '#4a4f50');
    for (const [p, q, u, v] of [[c0 - r, c1 + r, h0 - r, h0], [c0 - r, c1 + r, h1, h1 + r], [c0 - r, c0, h0, h1], [c1, c1 + r, h0, h1]]) b(Math.min(k, o), u, p, Math.max(k, o), v, q, 'paint', '#1b1c1d'); };
  for (const s of [1, -1]) { [-5.10, -4.02, -2.94, -1.86, -0.78, 0.30, 1.38, 2.46].forEach((a, i) => { if (s > 0 && i === 4) return; pane(s, (a + 0.05) * 0.98, (a + 0.95) * 0.98, 1.57, 2.33, i + (s > 0 ? 1 : 0)); }); pane(s, 3.61 * 0.98, 4.31 * 0.98, 1.45, 2.33, 3); }
}

/** 霧ヶ崎旧市街: K = makeKit(...). */
export function townModels(w, K) {
  const G = K.g, H = (x, z, k = 0) => w.hash(x, z, k), pick = (L, h) => L[Math.floor(h * L.length) % L.length];
  const swap = (key, names, draw, extra) => { const old = K[key]; K[key] = (...a) => { const r = w.look(names, () => old(...a), (put) => draw(put, ...a)); extra?.(...a); return r; }; };

  swap('car', ['car', 'car_wreck', 'car_wreck_b', 'van', 'van_wreck', 'keitruck', 'bus', 'bus_wreck'], (put, x, y, z, along = 'z', kind = 'car', color = null) => {
    const yaw = along === 'z' ? 0 : PI / 2, h = H(x, z), col = color || pick(['#5a6a5a', '#6a5a4a', '#3a4a5a', '#7a7a72', '#5a2a2a', '#9a9a92', '#2f3a2f', '#8a7a3a'], H(x, z, 1));
    if (kind === 'bus') { put(h < 0.25 ? 'bus_wreck' : 'bus', x, y, z, yaw, { tint: color || null, s: [0.97, 1, 0.98] }); if (h >= 0.25) busGlass(w, x, y, z, along === 'z'); }
    else if (kind === 'van') put('van', x, y, z, yaw, { tint: color || '#c8c8c0', s: [0.96, 0.99, 1] });
    else if (kind === 'kei') put('keitruck', x, y, z, yaw, { tint: color || '#dcdcd4', s: [0.9, 0.97, 0.95] });
    else if (kind === 'taxi') { put('car', x, y, z, yaw, { tint: '#1c1c1e' }); w.C(x, y + 1.45, z, along === 'z' ? 0.42 : 0.16, 0.15, along === 'z' ? 0.16 : 0.42, 'paint', { collide: false, color: '#e8d8a0' }); }
    else if (h < 0.22) put(h < 0.11 ? 'car_wreck' : 'car_wreck_b', x, y, z, yaw);
    else put('car', x, y, z, yaw + (h < 0.6 ? PI : 0), { tint: col });
  });
  swap('vending', ['vending', 'vending_b'], (put, x, z, face = 's', kind = 'vm_red', y = 0) => { const a = Q[face] * PI / 2; if (kind === 'vm_blue' && H(x, z) < 0.6) put('vending_b', x, y, z, a); else put('vending', x, y, z, a, { tint: { vm_blue: '#7a8ea8', vm_tabako: '#6a6a72' }[kind] || null }); }, (x, z, face = 's', kind = 'vm_red', y = 0) => {
    if (!w.props.has('vending') || H(x, z, 7) > 0.42) return;   // this one still has power: the tube over the display, and what it throws on the ground
    const [nx, nz] = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }[face], fx = x + nx * 0.385, fz = z + nz * 0.385, LT = townLights(w);
    w.B(fx - (nx ? 0.012 : 0.38), y + 1.70, fz - (nz ? 0.012 : 0.38), fx + (nx ? 0.012 : 0.38), y + 1.735, fz + (nz ? 0.012 : 0.38), 'ttube', { collide: false });
    LT.spot(x + nx * 0.75, y + 1.35, z + nz * 0.75, 1.3, 7); LT.halo(x + nx * 0.42, y + 1.5, z + nz * 0.42, 1.9, '#cfe6ff', 0.7);
  });
  swap('pole', ['pole', 'pole_t'], (put, x, z, o = {}) => { const h = o.h || 9; put(o.trans ? 'pole_t' : 'pole', x, 0, z, (o.arm || 'x') === 'x' ? 0 : PI / 2, { s: [1.05, (h - 0.35) / 7.95, 1.05] }); }, (x, z, o = {}) => {
    if (!w.props.has('pole')) return; const h = o.h || 9, d = o.lamp;
    if (d) { const lx = x + (d === 'e' ? 1.5 : d === 'w' ? -1.5 : 0), lz = z + (d === 's' ? 1.5 : d === 'n' ? -1.5 : 0); w.B(Math.min(x, lx) - 0.025, h - 2.3, Math.min(z, lz) - 0.025, Math.max(x, lx) + 0.025, h - 2.25, Math.max(z, lz) + 0.025, 'metal', { collide: false }); w.C(lx, h - 2.38, lz, d === 'e' || d === 'w' ? 0.62 : 0.24, 0.1, d === 'e' || d === 'w' ? 0.24 : 0.62, 'mlampOff', { collide: false }); if (o.lit) townLights(w).head(lx, h - 2.38, lz, d === 'e' || d === 'w' ? 0.5 : 0.18, d === 'e' || d === 'w' ? 0.18 : 0.5, 4.5, 14); }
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
    for (let i = 0; i < n; i++) { const h = H(x + i, z, seed), o = (i - (n - 1) / 2) * 0.55, j = (H(x, z + i, 2) - 0.5) * 0.15, down = h < 0.14; put('bicycle', axis === 'x' ? x + o : x + j, down ? 0.13 : 0, axis === 'x' ? z + j : z + o, (axis === 'x' ? 0 : PI / 2) + (h < 0.7 ? 0 : PI) + (H(x + i, z, 3) - 0.5) * 0.3, { rz: down ? PI / 2 - 0.25 : (H(x + i, z, 4) - 0.5) * 0.14, s: 0.94, tint: pick(['#9ab0d0', '#d09a92', '#a0a0a0', '#b0c088', '#ffffff', '#c8b080'], H(x + i, z, 5)) }); }
  });
  swap('acUnit', 'aircon', (put, side, f, a, y) => { const s = side === 's' || side === 'e' ? 1 : -1, c = f + s * 0.2, hz = side === 'n' || side === 's'; into(put, 'aircon', hz ? a : c, y, hz ? c : a, Q[side] * PI / 2, 0.86, 0.6, 0.34); });
  swap('sofa', 'sofa', (put, x, y, z, alongX = true, color = '#5a2a2a') => into(put, 'sofa', x, y, z, alongX ? 0 : PI / 2, 2.2, 0.86, 0.9, { tint: color === '#5a2a2a' ? '#8a5a50' : color }));
  swap('lockers', 'locker', (put, x0, y, z, n, alongX = true, color = '', turn = false) => { const m = Math.max(1, Math.round(n / 2)), wd = n * 0.5 / m; for (let i = 0; i < m; i++) { const o = (i + 0.5) * wd; into(put, 'locker', alongX ? x0 + o : x0, y, alongX ? z : z + o, (alongX ? 0 : PI / 2) + (turn ? PI : 0), wd - 0.01, 1.9, 0.5); } });
  swap('shelf', ['shelf', 'carton', 'pcrate', 'tote'], (put, x0, z, len, y = 0, h = 2.0, depth = 0.6) => {
    const n = Math.max(1, Math.round(len / 1.0)); for (let i = 0; i < n; i++) into(put, 'shelf', x0 + (i + 0.5) * len / n, y, z, 0, len / n, h, depth);
  });
  swap('cone', ['cone', 'cone_b'], (put, x, z, y = 0) => { const h = H(x, z); if (h < 0.2) put('cone_b', x, y, z, h * 30); else put('cone', x, y, z, h * 6.28, { rz: (h - 0.6) * 0.04 }); });
  swap('drum', 'drum', (put, x, z, y = 0, color = '#2a4a6a') => put('drum', x, y, z, H(x, z) * 6.28, { tint: color }));
  swap('bin', 'trashcan', (put, x, z) => into(put, 'trashcan', x, 0, z, PI / 2, 0.72, 1.0, 0.62));
  swap('cardboard', 'carton', (put, x, z, y = 0) => { for (let i = 0; i < 3; i++) put('carton', x + (i === 1 ? 0.2 : i ? -0.02 : -0.2), i === 2 ? y + 0.345 : y, z + (H(x, z, i) - 0.5) * 0.12, (H(x, z, i + 3) - 0.5) * 0.5, { s: [1.02, 1, 1.02] }); });
  swap('barrier', 'barrier', (put, x, z, along) => into(put, 'barrier', x, 0, z, along ? 0 : PI / 2, 2.2, 0.85, 0.6));
  swap('desk', 'desk', (put, x, y, z, rot = false) => into(put, 'desk', x, y, z, rot ? (H(x, z) < 0.5 ? PI / 2 : -PI / 2) : H(x, z) < 0.5 ? 0 : PI, 1.6, 0.75, 0.8));
  swap('bed', 'bed', (put, x, y, z, alongX = true, color = '#d8d4c8') => into(put, 'bed', x, y, z, alongX ? PI / 2 : 0, 1.12, 0.98, 2.05, { tint: color === '#d8d4c8' ? null : color }));
  swap('guardrail', 'guardrail', (put, x0, z0, x1, z1) => { const X = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = X ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(Math.abs(L) / 2)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; put('guardrail', X ? x0 + L * t : x0, 0, X ? z0 : z0 + L * t, X ? 0 : PI / 2, { s: [Math.abs(L) / n / 2, 1, 1] }); } });
  swap('phoneBooth', 'phonebooth', (put, x, z) => put('phonebooth', x, 0, z, 0), (x, z) => { if (w.props.has('phonebooth')) for (const [a, b, c, d] of [[-0.44, -0.475, 0.44, -0.465], [-0.44, 0.465, 0.44, 0.475], [-0.475, -0.44, -0.465, 0.44], [0.465, -0.44, 0.475, 0.44]]) G.glass(x + a, 0.2, z + b, x + c, 2.1, z + d); });
  swap('stool', 'stool', (put, x, y, z, color = '#7a2a22') => into(put, 'stool', x, y, z, H(x, z) * 6, 0.36, 0.66, 0.36, { tint: color }));
  swap('mailbox', 'mailbox', (put, x, z) => put('mailbox', x, 0, z, PI / 2));
  return K;
}

/** A long model (its own long side is found out) lying along an axis with length L in place of legacy(). */
export function sitModel(w, name, x, y, z, L, axis, legacy, o = {}) {
  return w.look(name, legacy, (put) => { const B = propBox(name), lx = B.max.x - B.min.x, lz = B.max.z - B.min.z, k = L / Math.max(lx, lz); put(name, x, y, z, (axis === 'x') === (lx > lz) ? 0 : PI / 2, { s: [k, k, k], pre: [-(B.min.x + B.max.x) / 2, 0, -(B.min.z + B.max.z) / 2], ...o }); });
}

/** Door or window on the outside of a closed house: joinery with a reveal, sill and glass instead of a painted patch. */
export function facade(w, K, side, f, a, y0, y1, wd) {
  const s = side === 's' || side === 'e' ? 1 : -1, hz = side === 'n' || side === 's', P = (c) => ({ collide: false, color: c });
  const b = (a0, a1, h0, h1, d0, d1, mat, o) => (hz ? w.B(a0, h0, f + s * d0, a1, h1, f + s * d1, mat, o) : w.B(f + s * d0, h0, a0, f + s * d1, h1, a1, mat, o));
  if (y0 < 0.1) {
    b(a - wd / 2 - 0.09, a + wd / 2 + 0.09, 0, y1 + 0.13, 0, 0.012, 'paint', P('#2b2826')); w.props.add('door', hz ? a : f + s * 0.05, 0.02, hz ? f + s * 0.05 : a, Q[side] * PI / 2, { s: [wd / 1.02, (y1 - 0.02) / 2.09, 1] });
    b(a - wd / 2 - 0.13, a - wd / 2 - 0.03, 0, y1 + 0.12, 0, 0.09, 'paint', P('#5b4c3e')); b(a + wd / 2 + 0.03, a + wd / 2 + 0.13, 0, y1 + 0.12, 0, 0.09, 'paint', P('#5b4c3e')); b(a - wd / 2 - 0.13, a + wd / 2 + 0.13, y1 + 0.02, y1 + 0.12, 0, 0.09, 'paint', P('#5b4c3e'));
    b(a - wd / 2 - 0.35, a + wd / 2 + 0.35, y1 + 0.24, y1 + 0.28, 0, 0.62, 'metal', P('#8a8d88')); b(a - wd / 2 - 0.2, a + wd / 2 + 0.2, 0, 0.1, 0, 0.42, 'concrete', P('#a8a59a')); return;
  }
  const fr = P(w.hash(f, a, 3) < 0.5 ? '#8d908e' : '#5a4b3e'), t = 0.05, h = w.hash(a, f, 4), A = a - wd / 2, B = a + wd / 2;
  b(A, B, y0, y1, 0.004, 0.012, 'paint', P('#191d1f')); if (h < 0.7) for (const [p, q] of h < 0.35 ? [[A, a - wd * 0.18]] : [[A, a - wd * 0.3], [a + wd * 0.22, B]]) b(p, q, y0, y1 - 0.02, 0.012, 0.02, 'tarp', P('#b5ab94'));   // curtains
  for (const [p, q, u, v] of [[A - 0.03, B + 0.03, y0 - 0.02, y0 + t], [A - 0.03, B + 0.03, y1 - t, y1 + 0.02], [A - 0.03, A + t, y0, y1], [B - t, B + 0.03, y0, y1], [a - 0.03, a + 0.03, y0, y1]]) b(p, q, u, v, 0, 0.075, 'paint', fr);
  b(A - 0.1, B + 0.1, y0 - 0.07, y0 - 0.02, 0, 0.13, 'concrete', P('#a8a59a')); b(A - 0.12, B + 0.12, y1 + 0.06, y1 + 0.09, 0, 0.3, 'metal', P('#7d817c')); if (K.glass) K.glass(A, y0, 0, B, y1, 0);
}

/** Rooms of 灰浦港, by the corner of the building. */
const PORT = { '74,-30': 'office', '-46,-80': 'office', '-46,-80,2': 'open', '-70,-28,2': 'office', '-101,-110': 'washitsu', '-73,-110': 'washitsu', '-115,-94': 'washitsu', '-85,-94': 'washitsu', '-82,-78': 'parcels', '-115,-78': 'shed', '-119,42': 'shed', '18,-100': 'cold', '108,-52': 'booth', '100,62': 'stock' };
export function portStyle(d) {
  const up = d.y0 > 0.1, s = PORT[`${d.x0},${d.z0}${up ? ',2' : ''}`]; if (!s) return {};
  return up ? { style: s, base: 0 } : { style: s, base: 0.04, sheet: [[d.x0 + 0.15, d.z0 + 0.15, d.x1 - 0.15, d.z1 - 0.15]] };
}

/** 灰浦港: T = makeTools(w, K). */
export function portModels(w, T) {
  const H = (x, z, k = 0) => w.hash(x, z, k), swap = (key, names, draw) => { const old = T[key]; T[key] = (...a) => w.look(names, () => old(...a), (put) => draw(put, ...a)); };
  swap('drum', 'drum', (put, x, z, color = '#3a5a6a', y = 0) => put('drum', x, y, z, H(x, z) * 6.28, { tint: color }));
  swap('crate', ['shipcrate', 'shipcrate_mil'], (put, x, z, s = 1.2, h = s, y0 = 0, color = null) => into(put, H(x, z) < 0.75 ? 'shipcrate' : 'shipcrate_mil', x, y0, z, Math.floor(H(x, z, 1) * 4) * PI / 2, s, h, s, { tint: color }));
  swap('boat', ['boat', 'boat_cabin'], (put, x, z, along, len, y, color = '#d8d6cc', cabin = false) => { const k = len / 7, c = { '#3a5a6a': '#6a94a6', '#2a3a44': '#4c6674' }[color]; put(cabin ? 'boat_cabin' : 'boat', x, y, z, along === 'x' ? PI / 2 : 0, { tint: c || color, s: [k, Math.min(1.25, Math.max(0.95, 0.35 + 0.65 * k)), k], rz: y < -0.5 ? (H(x, z) - 0.5) * 0.1 : 0 }); });
  swap('fishbox', 'fishbox', (put, x, z, n = 2, y0 = 0) => { (w.fishStacks ||= []).push([x, z, n, y0]); for (let i = 0; i < n; i++) put('fishbox', x + (H(x, z, i) - 0.5) * 0.06, y0 + i * 0.26, z + (H(x, z, i + 5) - 0.5) * 0.05, (H(x, z, i + 9) - 0.5) * 0.12 + (H(x, z, i + 3) < 0.5 ? PI : 0)); });
  swap('bollard', 'mooring', (put, x, z, y = 0) => put('mooring', x, y, z, H(x, z) * 6.28, { s: [0.95, 1.02, 0.95] }));
  return T;
}
