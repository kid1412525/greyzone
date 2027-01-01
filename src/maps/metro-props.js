// ============================================================
// GREYZONE — 霧ヶ崎旧市街: prop / building kit (used by src/maps/metro.js).
// makeKit(w, rt) → K: furniture, vehicles, street furniture, facade dressing and the two
// building generators (enterable multi-storey `building`, solid dressed `block`).
// Everything solid is a World.B() box (visual + collision agree); decals / instanced details
// from metro-kit.js are visual only and sit on (or well above) those boxes.
// ============================================================
import { townStyle, townLights } from './town-models.js';
import { mulberry32 } from '../noise.js';
import { MetroKit } from './metro-kit.js';

export const FH = 3.4;         // storey height of the street buildings
export const SW = 1.4;         // stair lane width
const PI = Math.PI;

export const D = (at, wd = 1.3, h = 2.25) => ({ at, w: wd, y0: 0, y1: h });
export const WIN = (at, wd = 1.5, y0 = 1.0, y1 = 2.3) => ({ at, w: wd, y0, y1 });

/** Rectangle minus axis-aligned holes → list of rectangles. */
export function rectMinus(r, holes) {
  const xs = [...new Set([r.x0, r.x1, ...holes.flatMap((h) => [h.x0, h.x1]).filter((v) => v > r.x0 && v < r.x1)])].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1], m = (a + b) / 2;
    const hz = holes.filter((h) => h.x0 < m && h.x1 > m).map((h) => [Math.max(r.z0, h.z0), Math.min(r.z1, h.z1)]).sort((p, q) => p[0] - q[0]);
    let z = r.z0;
    for (const [h0, h1] of hz) { if (h0 > z) out.push({ x0: a, z0: z, x1: b, z1: h0 }); z = Math.max(z, h1); }
    if (z < r.z1) out.push({ x0: a, z0: z, x1: b, z1: r.z1 });
  }
  return out;
}
/** 1-D span minus gaps → list of [a, b]. */
export function spans(a0, a1, gaps = []) {
  const out = []; let cur = a0;
  for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) { if (g0 > cur) out.push([cur, Math.min(g0, a1)]); cur = Math.max(cur, g1); }
  if (cur < a1) out.push([cur, a1]);
  return out.filter(([a, b]) => b - a > 0.02);
}

const SURF = { msiding: 'wood', mcorr: 'metal', mshutter: 'metal', mplaster: 'concrete', mpave: 'concrete', mtunnel: 'concrete', mwtile: 'concrete', mtile: 'concrete', mground: 'concrete' };
const SHUTTER_COLS = ['#a9aeaa', '#8f9a94', '#b8b09a', '#7f8a96', '#9a8a78', '#a4b0a8', '#8a8478'];
const WIN_KINDS = ['w_sash', 'w_sash', 'w_sash', 'w_curtain', 'w_curtain', 'w_frost', 'w_amado', 'w_amado', 'w_board', 'w_broken'];
export const SHOP_SIGNS = ['f_izakaya', 'f_ramen', 'f_kusuri', 'f_barber', 'f_kissa', 'f_book', 'f_yao', 'f_denki', 'f_cycle', 'f_tabako', 'f_snack', 'f_mahjong', 'f_clean', 'f_kome', 'f_fudo'];
const SIDE_SIGNS = ['v_snack', 'v_mahjong', 'v_sake', 'v_kusuri', 'v_kissa', 'v_karaoke', 'v_izakaya'];
const sg = (side) => (side === 'n' || side === 'w' ? -1 : 1);
const horiz = (side) => side === 'n' || side === 's';

export function makeKit(w, rt) {
  const G = new MetroKit(w);
  const NC = { collide: false };
  const K = {
    g: G,
    anchors: [],      // roof corners of the street buildings: targets for overhead service wires
    // ---------------------------------------------------------------- face helpers
    /** Box on a wall face: along [a0,a1], height [y0,y1], from o0 to o1 metres out of the wall plane `fixed`. */
    fb(side, fixed, a0, a1, y0, y1, o0, o1, mat = 'paint', opt = NC) {
      const s = sg(side);
      if (horiz(side)) return w.B(a0, y0, fixed + s * o0, a1, y1, fixed + s * o1, mat, opt);
      return w.B(fixed + s * o0, y0, a0, fixed + s * o1, y1, a1, mat, opt);
    },
    /** Decal on a wall face at along-coordinate a, `out` metres off the wall plane. */
    fd(name, side, fixed, a, y, wd, h, o = {}) {
      const s = sg(side), out = o.out || 0;
      if (horiz(side)) G.dec(name, a, y, fixed + s * out, side, wd, h, o); else G.dec(name, fixed + s * out, y, a, side, wd, h, o);
    },
    /** Shop fascia board with a sign decal. */
    fascia(name, side, fixed, a, y, wd, o = {}) {
      const h = wd / (G.A.uv[name]?.asp || 4);
      K.fb(side, fixed, a - wd / 2 - 0.06, a + wd / 2 + 0.06, y - h / 2 - 0.06, y + h / 2 + 0.06, 0, 0.08, 'paint', { collide: false, color: '#2a2a28' });
      K.fd(name, side, fixed, a, y, wd, h, { ...o, out: 0.08 });
    },
    /** Projecting vertical sign (袖看板), readable from both directions along the street. */
    sideSign(name, side, fixed, a, y, wd = 0.6) {
      const h = wd / (G.A.uv[name]?.asp || 0.33), s = sg(side), c = fixed + s * (0.12 + wd / 2);
      K.fb(side, fixed, a - 0.05, a + 0.05, y - h / 2, y + h / 2, 0.12, 0.12 + wd, 'paint', { collide: false, color: '#26282a' });
      K.fb(side, fixed, a - 0.03, a + 0.03, y + h / 2 - 0.2, y + h / 2 - 0.14, 0, 0.12, 'metal', NC);
      K.fb(side, fixed, a - 0.03, a + 0.03, y - h / 2 + 0.14, y - h / 2 + 0.2, 0, 0.12, 'metal', NC);
      if (horiz(side)) G.dec2(name, a, y, c, 'z', wd, h, 0.1); else G.dec2(name, c, y, a, 'x', wd, h, 0.1);
    },
    /** Canvas awning / tin canopy over a shop front (thin, solid). */
    awning(side, fixed, a0, a1, y, depth = 0.9, color = '#7a3a2a', mat = 'paint') {
      K.fb(side, fixed, a0, a1, y, y + 0.06, 0, depth, mat, { color, surface: 'metal' });
      K.fb(side, fixed, a0, a1, y - 0.22, y, depth - 0.04, depth, mat, { collide: false, color });
    },
    /** Air-conditioner outdoor unit hung on (or standing against) a wall. */
    acUnit(side, fixed, a, y, solid = y < 2) {
      K.fb(side, fixed, a - 0.42, a + 0.42, y, y + 0.58, 0.04, 0.36, 'paint', { collide: solid, color: '#c2c0b4', noNav: true });
      K.fd('ac', side, fixed, a, y + 0.29, 0.8, 0.56, { out: 0.36 });
      if (y > 0.3) { K.fb(side, fixed, a - 0.4, a - 0.36, y - 0.3, y, 0, 0.34, 'metal', NC); K.fb(side, fixed, a + 0.36, a + 0.4, y - 0.3, y, 0, 0.34, 'metal', NC); }
    },
    /** Vertical pipe / downspout on a wall. */
    pipe(side, fixed, a, y0, y1, color = '#6a6a64', r = 0.05) { K.fb(side, fixed, a - r, a + r, y0, y1, 0, r * 2, 'paint', { collide: false, color }); },
    meter(side, fixed, a, y = 1.1) { K.fb(side, fixed, a - 0.2, a + 0.2, y, y + 0.42, 0, 0.14, 'paint', { collide: false, color: '#a8a698' }); K.fd('meter', side, fixed, a, y + 0.21, 0.36, 0.36, { out: 0.14 }); K.pipe(side, fixed, a + 0.12, 0, y, '#7a786c', 0.025); },
    /** Cloth curtain (暖簾) hanging in a doorway: visual only. */
    noren(name, side, fixed, a, y, wd = 1.8) {
      const s = sg(side), c = fixed + s * 0.2, h = wd / (G.A.uv[name]?.asp || 2.8);
      if (horiz(side)) G.dec2(name, a, y - h / 2, c, 'x', wd, h, 0.02); else G.dec2(name, c, y - h / 2, a, 'z', wd, h, 0.02);
      K.fb(side, fixed, a - wd / 2 - 0.1, a + wd / 2 + 0.1, y, y + 0.04, 0.18, 0.22, 'wood', NC); for (const e of [a - wd / 2 - 0.08, a + wd / 2 + 0.05]) K.fb(side, fixed, e, e + 0.03, y, y + 0.04, -0.02, 0.2, 'wood', NC);
    },
    /** Red paper lantern (two crossed quads). */
    lantern(x, y, z, s = 0.34, on = false, cord = 0) {   // on: a bulb still burns inside
      const o = on && w.props?.on ? { glow: 1.5 } : {};
      if (w.props?.on) { if (!w._ghost) (w._lanterns ||= []).push([x, y, z, s, on]); } else { G.dec2('g_lantern', x, y, z, 'x', s, s * 1.4, 0.004, o); G.dec2('g_lantern', x, y, z, 'z', s, s * 1.4, 0.004, o); }      // round ones with ribs: src/maps/alley-dress.js
      if (cord) w.B(x - 0.006, y + s * 0.62, z - 0.006, x + 0.006, y + s * 0.7 + cord, z + 0.006, 'metal', NC);
      if (o.glow) { const LT = townLights(w); LT.spot(x, y - 0.1, z, 0.8, 5.5); LT.halo(x, y, z, 1.5, '#ff7a48', 1.1); }
    },

    // ---------------------------------------------------------------- lights
    /** Ceiling lamp. kind: 'on' (lit + point-light candidate), 'flk' (flickering), 'off', 'red'. */
    lamp(x, y, z, alongZ = false, kind = 'off', rod = 0) {
      if (rod) for (const e of [-0.5, 0.5]) w.B(x + (alongZ ? 0 : e) - 0.012, y - 0.01, z + (alongZ ? e : 0) - 0.012, x + (alongZ ? 0 : e) + 0.012, y + rod, z + (alongZ ? e : 0) + 0.012, 'metal', NC);   // hangers up to the ceiling
      const mat = { on: 'mlampOn', flk: 'mlampFlk', off: 'mlampOff', red: 'mlampRed' }[kind];
      if (alongZ) { w.B(x - 0.12, y - 0.07, z - 0.7, x + 0.12, y, z + 0.7, mat, NC); w.B(x - 0.16, y - 0.03, z - 0.76, x + 0.16, y, z + 0.76, 'paint', { collide: false, color: '#3a3e40' }); }
      else { w.B(x - 0.7, y - 0.07, z - 0.12, x + 0.7, y, z + 0.12, mat, NC); w.B(x - 0.76, y - 0.03, z - 0.16, x + 0.76, y, z + 0.16, 'paint', { collide: false, color: '#3a3e40' }); }
      if (kind === 'on' || kind === 'flk') rt.lamps.push({ x, y: y - 0.3, z, flk: kind === 'flk' });
    },

    // ---------------------------------------------------------------- furniture
    desk(x, y, z, rot = false) { if (rot) w.C(x, y, z, 0.8, 0.75, 1.6, 'wood'); else w.C(x, y, z, 1.6, 0.75, 0.8, 'wood'); },
    /** Shop counter: boarded front with rails and posts, a kick plate and a worn top. */
    counter(x0, z0, x1, z1, y = 0, color = '#6a5a48') {
      if (!w.props.on) { w.B(x0, y, z0, x1, y + 1.0, z1, 'paint', { color }); w.B(x0 - 0.03, y + 1.0, z0 - 0.03, x1 + 0.03, y + 1.05, z1 + 0.03, 'paint', { color: '#2c2a28', collide: false }); return; }
      const o = { collide: false }, dark = { ...o, color: '#26231f' }, post = { ...o, color: '#6e5c48' }, X = x1 - x0 > z1 - z0;
      w.B(x0, y, z0, x1, y + 1.0, z1, 'board', { color, surface: 'wood' }); w.B(x0 - 0.05, y + 1.0, z0 - 0.05, x1 + 0.05, y + 1.05, z1 + 0.05, 'board', { ...o, color: '#8a745a' });
      w.B(x0 - 0.012, y, z0 - 0.012, x1 + 0.012, y + 0.11, z1 + 0.012, 'paint', dark); w.B(x0 - 0.022, y + 0.90, z0 - 0.022, x1 + 0.022, y + 1.0, z1 + 0.022, 'board', post); w.B(x0 - 0.018, y + 0.11, z0 - 0.018, x1 + 0.018, y + 0.20, z1 + 0.018, 'board', post);
      const L = X ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 0.85));
      for (let i = 0; i <= n; i++) { const c = (X ? x0 : z0) + 0.03 + (L - 0.06) * i / n; if (X) w.B(c - 0.04, y + 0.2, z0 - 0.018, c + 0.04, y + 0.9, z1 + 0.018, 'board', post); else w.B(x0 - 0.018, y + 0.2, c - 0.04, x1 + 0.018, y + 0.9, c + 0.04, 'board', post); }
    },
    shelf(x0, z, len, y = 0, h = 2.0, depth = 0.6, color = '#5a5e58') {
      w.B(x0, y, z - depth / 2, x0 + len, y + h, z - depth / 2 + 0.05, 'paint', { color, collide: false });
      for (const sy of [0.1, 0.75, 1.4, h - 0.05]) w.B(x0, y + sy, z - depth / 2, x0 + len, y + sy + 0.04, z + depth / 2, 'paint', { color, collide: !w._ghost, noNav: true });
      w.shelfBlock(x0, y, z - depth / 2, x0 + len, y + h, z + depth / 2);
      const Rn = w.rnd;
      for (let i = 0.2; i < len - 0.4; i += 0.6) for (const sy of [0.14, 0.79, 1.44]) if (Rn() < 0.5) w.C(x0 + i + 0.25, y + sy, z, 0.35 + Rn() * 0.15, 0.2 + Rn() * 0.35, depth * 0.7, 'paint', { collide: !w._ghost, noNav: true, color: ['#8a6a3a', '#6a7a8a', '#9a4a3a', '#c8c0a8'][Math.floor(Rn() * 4)] });
    },
    sofa(x, y, z, alongX = true, color = '#5a2a2a') {
      const [a, b] = alongX ? [2.2, 0.9] : [0.9, 2.2];
      w.C(x, y, z, a, 0.42, b, 'paint', { color });
      if (alongX) w.B(x - 1.1, y + 0.42, z - 0.45, x + 1.1, y + 0.85, z - 0.25, 'paint', { collide: false, color }); else w.B(x - 0.45, y + 0.42, z - 1.1, x - 0.25, y + 0.85, z + 1.1, 'paint', { collide: false, color });
    },
    bed(x, y, z, alongX = true, color = '#d8d4c8') {
      const [a, b] = alongX ? [2.0, 1.1] : [1.1, 2.0];
      w.C(x, y, z, a, 0.3, b, 'wood'); w.C(x, y + 0.3, z, a - 0.06, 0.18, b - 0.06, 'paint', { color });
      if (alongX) w.C(x - 0.75, y + 0.48, z, 0.4, 0.1, 0.7, 'paint', { collide: false, color: '#f0ece0' }); else w.C(x, y + 0.48, z - 0.75, 0.7, 0.1, 0.4, 'paint', { collide: false, color: '#f0ece0' });
    },
    table(x, y, z, a = 1.2, b = 0.8, h = 0.72) { w.C(x, y + h - 0.05, z, a, 0.05, b, 'wood', NC); w.C(x, y, z, a - 0.1, h - 0.05, b - 0.1, 'wood', { visible: false }); for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) w.C(x + dx * (a / 2 - 0.07), y, z + dz * (b / 2 - 0.07), 0.06, h - 0.05, 0.06, 'wood', NC); },
    stool(x, y, z, color = '#7a2a22') { G.inst('cyl', x, y, z, 0.05, 0.45, 0.05, '#3a3a3a'); G.inst('cyl', x, y + 0.45, z, 0.34, 0.06, 0.34, color); },   // (画質 中・高: src/maps/town-models.js)
    lockers(x0, y, z, n, alongX = true, color = '#4a5a6a') {
      for (let i = 0; i < n; i++) { const c2 = i % 3 === 1 ? '#56687a' : color; if (alongX) w.C(x0 + i * 0.5 + 0.25, y, z, 0.48, 1.9, 0.5, 'paint', { color: c2 }); else w.C(x0, y, z + i * 0.5 + 0.25, 0.5, 1.9, 0.48, 'paint', { color: c2 }); }
    },
    /** Tatami mats (decals) covering a room floor. */
    tatami(x0, z0, x1, z1, y) {
      for (let x = x0; x < x1 - 0.5; x += 1.8) for (let z = z0, j = 0; z < z1 - 0.3; z += 0.9, j++) {
        const cx = Math.min(x + 0.9, x1 - 0.9), cz = Math.min(z + 0.45, z1 - 0.45), h = w.hash(cx, cz, 1), k = 0.78 + 0.22 * w.hash(cx, cz, 2), g = (v) => Math.round(255 * Math.min(1, k * v)).toString(16).padStart(2, '0');
        G.dec('g_tatami', cx, y + 0.045, cz, 'u', 1.8, 0.9, { off: 0.004, tint: `#${g(1)}${g(0.95 + 0.07 * h)}${g(0.86 + 0.16 * h)}`, rot: h < 0.5 ? 0 : Math.PI });
        if (w.props.on && w.hash(cx, cz, 3) < 0.09) G.dec('g_stain', cx, y + 0.045, cz, 'u', 0.8 + h * 1.3, 0.7 + h, { off: 0.007, rot: h * 6 });
      }
    },

    // ---------------------------------------------------------------- vehicles
    car(x, y, z, along = 'z', kind = 'car', color = null) {
      const Rn = w.rnd;
      const col = color || ['#5a6a5a', '#6a5a4a', '#3a4a5a', '#7a7a72', '#5a2a2a', '#9a9a92', '#2f3a2f', '#8a7a3a'][Math.floor(Rn() * 8)];
      const P = (lx0, y0, lz0, lx1, y1, lz1, mat, o) => (along === 'z' ? w.B(x + lx0, y + y0, z + lz0, x + lx1, y + y1, z + lz1, mat, o) : w.B(x + lz0, y + y0, z + lx0, x + lz1, y + y1, z + lx1, mat, o));
      const gl = '#1c2226', dk = { color: '#1a1a1a', collide: false };
      let wz = [-1.45, 1.45], wx = [-0.93, 0.93];
      if (kind === 'bus') {
        P(-1.25, 0.4, -5.5, 1.25, 3.0, 5.5, 'paint', { color: color || '#c8b88a' });
        P(-1.27, 1.55, -5.2, 1.27, 2.5, 5.2, 'paint', { color: gl, collide: false });
        P(-1.27, 0.9, -5.5, 1.27, 1.12, 5.5, 'paint', { color: '#2a6a5a', collide: false });
        P(-1.0, 1.5, 5.5, 1.0, 2.55, 5.53, 'paint', { color: gl, collide: false }); P(-0.7, 2.6, 5.5, 0.7, 2.9, 5.53, 'paint', { color: '#0c0c0c', collide: false });
        for (const lx of [-0.95, 0.95]) P(lx - 0.16, 0.6, 5.5, lx + 0.16, 0.8, 5.54, 'paint', { color: '#d8d4b8', collide: false });
        wz = [-3.8, 3.8]; wx = [-1.2, 1.2];
      } else if (kind === 'van') {
        P(-1.0, 0.35, -2.6, 1.0, 2.2, 2.6, 'paint', { color: color || '#c8c8c0' });
        P(-0.96, 1.35, 2.6, 0.96, 2.0, 2.63, 'paint', { color: gl, collide: false }); P(-1.02, 1.35, 1.2, 1.02, 2.0, 2.3, 'paint', { color: gl, collide: false });
        P(-1.02, 0.35, 2.6, 1.02, 0.6, 2.66, 'paint', dk); P(-1.02, 0.35, -2.66, 1.02, 0.6, -2.6, 'paint', dk);
        wz = [-1.7, 1.7]; wx = [-1.02, 1.02];
      } else if (kind === 'kei') {    // kei truck
        P(-0.72, 0.4, -1.65, 0.72, 0.75, 1.65, 'paint', { color: color || '#dcdcd4' });
        P(-0.72, 0.75, 0.55, 0.72, 1.75, 1.6, 'paint', { color: color || '#dcdcd4' });
        P(-0.74, 1.15, 0.7, 0.74, 1.62, 1.63, 'paint', { color: gl, collide: false });
        for (const lx of [-0.72, 0.68]) P(lx, 0.75, -1.65, lx + 0.04, 1.05, 0.55, 'paint', { color: '#c4c4bc' });
        P(-0.72, 0.75, -1.65, 0.72, 1.05, -1.61, 'paint', { color: '#c4c4bc' });
        wz = [-1.1, 1.05]; wx = [-0.72, 0.72];
      } else {
        const taxi = kind === 'taxi', c1 = taxi ? '#1c1c1e' : col;
        P(-0.88, 0.3, -2.15, 0.88, 0.94, 2.15, 'paint', { color: c1 });
        P(-0.8, 0.94, -1.15, 0.8, 1.4, 0.85, 'paint', { color: gl });
        P(-0.83, 1.38, -1.1, 0.83, 1.46, 0.8, 'paint', { color: c1, collide: false });
        for (const lx of [-0.83, 0.77]) for (const lz of [-1.15, -0.2, 0.8]) P(lx, 0.94, lz, lx + 0.06, 1.4, lz + 0.07, 'paint', { color: c1, collide: false });
        P(-0.9, 0.3, 2.15, 0.9, 0.5, 2.21, 'paint', dk); P(-0.9, 0.3, -2.21, 0.9, 0.5, -2.15, 'paint', dk);
        for (const lx of [-0.62, 0.62]) { P(lx - 0.18, 0.62, 2.15, lx + 0.18, 0.78, 2.17, 'paint', { color: '#d8d4b8', collide: false }); P(lx - 0.18, 0.62, -2.17, lx + 0.18, 0.78, -2.15, 'paint', { color: '#8a1a14', collide: false }); }
        if (taxi) { P(-0.9, 0.56, -2.16, 0.9, 0.68, 2.16, 'paint', { color: '#d8b020', collide: false }); P(-0.22, 1.46, -0.25, 0.22, 1.62, 0.05, 'paint', { color: '#e8d8a0', collide: false }); }
      }
      for (const ww of wz) for (const lx of wx) P(lx - 0.12, 0, ww - 0.36, lx + 0.12, 0.72, ww + 0.36, 'paint', dk);
    },
    barrier(x, z, along) { if (along) w.C(x, 0, z, 2.2, 0.85, 0.6, 'concrete'); else w.C(x, 0, z, 0.6, 0.85, 2.2, 'concrete'); },
    /** Steel railing: posts, hand rail, two flats and thin bars. It stops the body, not bullets or the eye. */
    rail(x0, z0, x1, z1, y, h = 1.0) {
      if (h < 0.3) { w.B(x0, y, z0, x1, y + h, z1, 'paint', { color: '#5a5d58' }); return; }
      w.B(x0, y, z0, x1, y + h, z1, 'paint', { visible: false, noBullet: true });
      const X = x1 - x0 > z1 - z0, a0 = X ? x0 : z0, a1 = X ? x1 : z1, c = X ? (z0 + z1) / 2 : (x0 + x1) / 2, st = { collide: false, color: '#666a63', surface: 'metal' }, worn = { collide: false, color: '#8b8d86', surface: 'metal' };
      const b = (p, q, r, u0, u1, o) => (X ? w.B(p, y + u0, c - r, q, y + u1, c + r, 'paint', o) : w.B(c - r, y + u0, p, c + r, y + u1, q, 'paint', o));
      const n = Math.max(1, Math.round((a1 - a0) / 1.4)), sp = (a1 - a0) / n;
      b(a0, a1, 0.028, h - 0.045, h, worn); b(a0 + 0.02, a1 - 0.02, 0.012, h - 0.16, h - 0.125, st); b(a0 + 0.02, a1 - 0.02, 0.012, 0.09, 0.125, st);
      for (let i = 0; i <= n; i++) { const p = Math.min(a1 - 0.045, a0 + i * sp); b(p, p + 0.045, 0.0225, 0, h - 0.045, st); b(p - 0.03, p + 0.075, 0.05, 0, 0.012, st); }
      for (let i = 0; i < n; i++) { const m = Math.max(1, Math.round(sp / 0.15)); for (let k = 1; k < m; k++) { const p = a0 + i * sp + 0.02 + k * sp / m; b(p - 0.007, p + 0.007, 0.007, 0.125, h - 0.16, st); } }
    },

    // ---------------------------------------------------------------- street furniture
    /** Vending machine with its front towards `face`. */
    vending(x, z, face = 's', kind = 'vm_red', y = 0) {
      const col = { vm_red: '#a8221a', vm_blue: '#d8dadc', vm_tabako: '#34343a' }[kind] || '#888';
      const [a, b] = horiz(face) ? [1.0, 0.72] : [0.72, 1.0];
      w.C(x, y, z, a, 1.83, b, 'paint', { color: col, surface: 'metal' });
      const s = sg(face);
      if (horiz(face)) G.dec(kind, x, y + 0.93, z + s * 0.36, face, 0.94, 1.76); else G.dec(kind, x + s * 0.36, y + 0.93, z, face, 0.94, 1.76);
    },
    /** Utility pole with crossarms, optional transformer and street lamp. Returns wire anchor points. */
    pole(x, z, o = {}) {
      const h = o.h || 9, ax = o.arm || 'x';
      G.inst('cyl', x, 0, z, 0.3, h, 0.3, '#6a665e');
      w.C(x, 0, z, 0.32, h, 0.32, 'concrete', { visible: false, noNav: true });
      const pts = [];
      for (const [dy, len] of [[0.5, 1.2], [1.3, 0.9]]) {
        if (ax === 'x') w.B(x - len, h - dy, z - 0.05, x + len, h - dy + 0.1, z + 0.05, 'wood', NC); else w.B(x - 0.05, h - dy, z - len, x + 0.05, h - dy + 0.1, z + len, 'wood', NC);
        for (const k of [-1, -0.45, 0.45, 1]) { const px = ax === 'x' ? x + k * len * 0.9 : x, pz = ax === 'x' ? z : z + k * len * 0.9; G.inst('cyl', px, h - dy + 0.1, pz, 0.07, 0.14, 0.07, '#d8d4c8'); pts.push([px, h - dy + 0.24, pz]); }
      }
      if (o.trans) { G.inst('cyl', x + (ax === 'x' ? 0 : 0.42), h - 3.2, z + (ax === 'x' ? 0.42 : 0), 0.56, 0.95, 0.56, '#5a5e5c'); w.B(x - 0.5, h - 3.3, z - 0.5, x + 0.5, h - 3.24, z + 0.5, 'metal', NC); }
      if (o.lamp) { const d = o.lamp; const lx = x + (d === 'e' ? 1.5 : d === 'w' ? -1.5 : 0), lz = z + (d === 's' ? 1.5 : d === 'n' ? -1.5 : 0); w.B(Math.min(x, lx) - 0.03, h - 2.3, Math.min(z, lz) - 0.03, Math.max(x, lx) + 0.03, h - 2.24, Math.max(z, lz) + 0.03, 'metal', NC); w.C(lx, h - 2.42, lz, 0.5, 0.12, 0.5, 'mlampOff', NC); }
      if (o.sign) { const [nm, face] = o.sign; const s = sg(face); if (horiz(face)) G.dec(nm, x, 1.9, z + s * 0.16, face, 0.34); else G.dec(nm, x + s * 0.16, 1.9, z, face, 0.34); }
      return { x, z, h, pts };
    },
    /** Wires between two poles (pairs their insulators) — visual only. */
    wires(a, b, sag = 0.7) {
      const n = Math.min(a.pts.length, b.pts.length);
      for (let i = 0; i < n; i += (n > 4 ? 1 : 1)) G.wire(...a.pts[i], ...b.pts[i], sag * (0.7 + ((i * 37) % 10) / 16));
    },
    /** Service drop from a pole to a point on a building. */
    drop(a, x, y, z, k = 0) { const p = a.pts[(k * 3) % a.pts.length]; G.wire(p[0], p[1] - 0.3, p[2], x, y, z, 0.5); },
    /** Row of parked bicycles (one low collider for the row). */
    bikes(x, z, n, axis = 'x', seed = 1) {
      const R = mulberry32(seed * 131 + 7), step = 0.55, cols = ['#2a4a7a', '#7a2a2a', '#3a3a3a', '#6a7a3a', '#b8b8b0', '#8a6a2a'];
      for (let i = 0; i < n; i++) {
        const fallen = R() < 0.12, o = (i - (n - 1) / 2) * step;
        const bx = axis === 'x' ? x + o : x + (R() - 0.5) * 0.15, bz = axis === 'x' ? z + (R() - 0.5) * 0.15 : z + o;
        G.inst('bike', bx, fallen ? -0.03 : 0, bz, 1, 1, 1, cols[Math.floor(R() * cols.length)], (axis === 'x' ? PI / 2 : 0) + (R() - 0.5) * 0.3, fallen ? PI / 2 - 0.15 : (R() - 0.5) * 0.16);
      }
      const L = n * step + 0.2;
      if (axis === 'x') w.C(x, 0, z, L, 0.95, 1.5, 'metal', { visible: false, noNav: true, noBullet: true }); else w.C(x, 0, z, 1.5, 0.95, L, 'metal', { visible: false, noNav: true, noBullet: true });   // one shoots between spokes
    },
    /** Potted plants (low, walk-over). */
    pots(x, z, n, axis = 'x', seed = 1) {
      const R = mulberry32(seed * 57 + 3);
      for (let i = 0; i < n; i++) {
        const o = (i - (n - 1) / 2) * 0.5, px = axis === 'x' ? x + o : x, pz = axis === 'x' ? z : z + o, s = 0.22 + R() * 0.14;
        w.C(px, 0, pz, s, s * 0.9, s, 'paint', { collide: false, color: R() < 0.5 ? '#8a5a3a' : '#5a5a58' });
        G.inst('blob', px, s * 0.9 + s * 0.8, pz, s * 2.2, s * (1.6 + R() * 1.6), s * 2.2, ['#3a5a2a', '#4a6a34', '#55602a', '#2f4a2a'][Math.floor(R() * 4)], R() * 6);
      }
    },
    /** Stack of beer / bottle crates. */
    crates(x, z, n = 3, seed = 1) {
      const R = mulberry32(seed * 91 + 5);
      for (let i = 0; i < n; i++) w.C(x + (R() - 0.5) * 0.06, i * 0.3, z + (R() - 0.5) * 0.06, 0.46, 0.29, 0.34, 'paint', { collide: false, color: (w.props?.on ? ['#d8b020', '#b8281c', '#2a5a9a'] : ['#94803a', '#7d4a3c', '#827040'])[Math.floor(R() * 3)] });
      w.C(x, 0, z, 0.46, n * 0.3, 0.34, 'wood', { visible: false, noNav: true });
    },
    /** Heap of rubbish bags. */
    trash(x, z, n = 4, seed = 1) {
      const R = mulberry32(seed * 73 + 11);
      for (let i = 0; i < n; i++) { const s = 0.45 + R() * 0.25; G.inst('blob', x + (R() - 0.5) * 0.9, s * 0.36 + (i > 2 ? 0.3 : 0), z + (R() - 0.5) * 0.7, s, s * 0.78, s, ['#1e2024', '#2a2e3a', '#d8d8d0', '#3a4a6a', '#1a1c1e'][Math.floor(R() * 5)], R() * 6); }
      w.C(x, 0, z, 1.0, 0.42, 0.8, 'wood', { visible: false, noNav: true });
    },
    /** A-frame street sign. */
    aboard(name, x, z, axis = 'x') {
      if (axis === 'x') { w.C(x, 0, z, 0.6, 0.95, 0.08, 'wood', { noNav: true }); G.dec2(name, x, 0.52, z, 'x', 0.54, 0.8, 0.08); } else { w.C(x, 0, z, 0.08, 0.95, 0.6, 'wood', { noNav: true }); G.dec2(name, x, 0.52, z, 'z', 0.54, 0.8, 0.08); }
    },
    cone(x, z, y = 0) { G.inst('cone', x, y, z, 0.36, 0.62, 0.36, '#d8581c'); G.inst('cyl', x, y, z, 0.42, 0.04, 0.42, '#2a2a2a'); },
    /** White guard rail (axis aligned). */
    guardrail(x0, z0, x1, z1) {
      const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      if (along) { w.B(x0, 0.5, z0 - 0.04, x1, 0.82, z0 + 0.04, 'paint', { color: '#d8d8d0' }); w.B(x0, 0, z0 - 0.06, x1, 0.5, z0 + 0.06, 'paint', { visible: false }); for (let x = x0 + 0.1; x <= x1; x += 2) w.C(x, 0, z0, 0.09, 0.8, 0.09, 'paint', { collide: false, color: '#b8b8b0' }); }
      else { w.B(x0 - 0.04, 0.5, z0, x0 + 0.04, 0.82, z1, 'paint', { color: '#d8d8d0' }); w.B(x0 - 0.06, 0, z0, x0 + 0.06, 0.5, z1, 'paint', { visible: false }); for (let z = z0 + 0.1; z <= z1; z += 2) w.C(x0, 0, z, 0.09, 0.8, 0.09, 'paint', { collide: false, color: '#b8b8b0' }); }
    },
    /** Concrete block wall (ブロック塀), axis aligned, with a cap and moss at the foot. */
    blockWall(x0, z0, x1, z1, h = 1.6, color = '#9a988e') {
      const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), t = 0.16;
      if (along) { w.B(x0, 0, z0 - t / 2, x1, h, z0 + t / 2, 'concrete', { color }); w.B(x0, h, z0 - t / 2 - 0.04, x1, h + 0.07, z0 + t / 2 + 0.04, 'concreteDark', NC); for (let x = x0 + 1.2; x < x1 - 1; x += 2.6) { G.dec('g_moss', x, 0.25, z0 + t / 2, 's', 2.4, 0.6); G.dec('g_moss', x, 0.25, z0 - t / 2, 'n', 2.4, 0.6); } }
      else { w.B(x0 - t / 2, 0, z0, x0 + t / 2, h, z1, 'concrete', { color }); w.B(x0 - t / 2 - 0.04, h, z0, x0 + t / 2 + 0.04, h + 0.07, z1, 'concreteDark', NC); for (let z = z0 + 1.2; z < z1 - 1; z += 2.6) { G.dec('g_moss', x0 + t / 2, 0.25, z, 'e', 2.4, 0.6); G.dec('g_moss', x0 - t / 2, 0.25, z, 'w', 2.4, 0.6); } }
    },
    /** Corrugated sheet fence. */
    fence(x0, z0, x1, z1, h = 1.9, color = '#8a9088') {
      const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      if (along) w.B(x0, 0, z0 - 0.04, x1, h, z0 + 0.04, 'mcorr', { color, surface: 'metal' }); else w.B(x0 - 0.04, 0, z0, x0 + 0.04, h, z1, 'mcorr', { color, surface: 'metal' });
    },
    /** Shinto gate. axis = direction you walk through ('z' → opening spans x). */
    torii(x, z, axis = 'z', wd = 2.6, h = 3.2, color = '#b0301e') {
      for (const s of [-1, 1]) { const px = axis === 'z' ? x + s * wd / 2 : x, pz = axis === 'z' ? z : z + s * wd / 2; G.inst('cyl', px, 0, pz, 0.26, h, 0.26, color); w.C(px, 0, pz, 0.28, h, 0.28, 'wood', { visible: false, noNav: true }); G.inst('cyl', px, 0, pz, 0.34, 0.3, 0.34, '#1a1a1a'); }
      const L = wd / 2 + 0.55;
      if (axis === 'z') { w.B(x - L, h - 0.75, z - 0.08, x + L, h - 0.55, z + 0.08, 'paint', { collide: false, color }); w.B(x - L - 0.25, h - 0.1, z - 0.13, x + L + 0.25, h + 0.12, z + 0.13, 'paint', { collide: false, color }); w.B(x - L - 0.32, h + 0.12, z - 0.16, x + L + 0.32, h + 0.2, z + 0.16, 'paint', { collide: false, color: '#1a1a1a' }); }
      else { w.B(x - 0.08, h - 0.75, z - L, x + 0.08, h - 0.55, z + L, 'paint', { collide: false, color }); w.B(x - 0.13, h - 0.1, z - L - 0.25, x + 0.13, h + 0.12, z + L + 0.25, 'paint', { collide: false, color }); w.B(x - 0.16, h + 0.12, z - L - 0.32, x + 0.16, h + 0.2, z + L + 0.32, 'paint', { collide: false, color: '#1a1a1a' }); }
    },
    stoneLantern(x, z) { w.C(x, 0, z, 0.5, 0.2, 0.5, 'concrete', { color: '#8a8a82', noNav: true }); w.C(x, 0.2, z, 0.2, 0.75, 0.2, 'concrete', { color: '#8a8a82', noNav: true }); w.C(x, 0.95, z, 0.46, 0.34, 0.46, 'concrete', { collide: false, color: '#7d7d76' }); w.C(x, 1.29, z, 0.66, 0.1, 0.66, 'concreteDark', NC); w.C(x, 1.39, z, 0.3, 0.14, 0.3, 'concreteDark', NC); },
    /** Tree: 'pine' (layered), 'leaf' (round crown) or 'bare'. */
    tree(x, z, h = 6, kind = 'leaf', seed = 1) {
      const R = mulberry32(Math.round(x * 13 + z * 7) + seed);
      G.inst('cyl', x, 0, z, 0.34, h * 0.62, 0.34, '#3a2e24', 0, (R() - 0.5) * 0.08, (R() - 0.5) * 0.08);
      w.C(x, 0, z, 0.34, h * 0.6, 0.34, 'wood', { visible: false, noNav: true });
      if (kind === 'pine') for (let i = 0; i < 4; i++) G.inst('blob', x + (R() - 0.5) * 0.8, h * (0.5 + i * 0.15), z + (R() - 0.5) * 0.8, 3.2 - i * 0.6, 1.0, 3.2 - i * 0.6, ['#24382a', '#2a4030', '#1e3024'][i % 3], R() * 6);
      else if (kind === 'leaf') for (let i = 0; i < 5; i++) G.inst('blob', x + (R() - 0.5) * 2.0, h * (0.62 + R() * 0.3), z + (R() - 0.5) * 2.0, 2.2 + R() * 1.4, 1.8 + R(), 2.2 + R() * 1.4, ['#3a5230', '#44603a', '#4f5a2c'][i % 3], R() * 6);
      else for (let i = 0; i < 5; i++) G.inst('cyl', x, h * (0.45 + i * 0.07), z, 0.09, h * 0.4, 0.09, '#3a2e24', R() * 6, 0.6 + R() * 0.5, 0);
    },
    mailbox(x, z) { w.C(x, 0, z, 0.2, 0.7, 0.2, 'paint', { color: '#8a1a14', noNav: true }); w.C(x, 0.7, z, 0.5, 0.62, 0.42, 'paint', { color: '#b8241c', noNav: true }); w.C(x, 1.32, z, 0.54, 0.05, 0.46, 'paint', { collide: false, color: '#8a1a14' }); },
    phoneBooth(x, z) {
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) w.C(x + dx * 0.45, 0, z + dz * 0.45, 0.07, 2.2, 0.07, 'paint', { color: '#5a6a62', noNav: true });
      w.C(x, 2.2, z, 1.04, 0.16, 1.04, 'paint', { color: '#2a6a5a' }); w.C(x, 0, z, 1.0, 0.06, 1.0, 'concreteDark', NC);
      G.glass(x - 0.45, 0.2, z - 0.47, x + 0.45, 2.2, z - 0.45); G.glass(x - 0.47, 0.2, z - 0.45, x - 0.45, 2.2, z + 0.45); G.glass(x + 0.45, 0.2, z - 0.45, x + 0.47, 2.2, z + 0.45);
      w.B(x - 0.47, 0, z - 0.47, x + 0.47, 2.2, z - 0.43, 'paint', { visible: false, surface: 'glass', noNav: true }); w.B(x - 0.47, 0, z - 0.45, x - 0.43, 2.2, z + 0.45, 'paint', { visible: false, surface: 'glass', noNav: true }); w.B(x + 0.43, 0, z - 0.45, x + 0.47, 2.2, z + 0.45, 'paint', { visible: false, surface: 'glass', noNav: true });
      w.C(x, 0.9, z - 0.3, 0.32, 0.5, 0.22, 'paint', { collide: false, color: '#3a8a5a' });
    },
    busStop(x, z, face = 's') { G.inst('cyl', x, 0, z, 0.07, 2.5, 0.07, '#8a8a84'); G.inst('cyl', x, 0, z, 0.44, 0.08, 0.44, '#6a6a64'); w.C(x, 0, z, 0.12, 2.5, 0.12, 'metal', { visible: false, noNav: true }); const a = horiz(face) ? 'x' : 'z'; if (a === 'x') w.C(x, 1.5, z, 0.5, 0.95, 0.05, 'paint', { collide: false, color: '#e8e8e0' }); else w.C(x, 1.5, z, 0.05, 0.95, 0.5, 'paint', { collide: false, color: '#e8e8e0' }); G.dec2('st_time', x, 1.92, z, a, 0.44, 0.58, 0.05); },
    /** Road sign on a thin post. */
    roadSign(name, x, z, face = 's', y = 2.3, wd = 0.62) { G.inst('cyl', x, 0, z, 0.07, y + 0.3, 0.07, '#9a9a94'); w.C(x, 0, z, 0.1, y, 0.1, 'metal', { visible: false, noNav: true }); const s = sg(face); if (horiz(face)) G.dec(name, x, y, z + s * 0.05, face, wd); else G.dec(name, x + s * 0.05, y, z, face, wd); },
    /** Convex traffic mirror on an orange post. */
    mirror(x, z) { G.inst('cyl', x, 0, z, 0.08, 2.9, 0.08, '#d8701c'); w.C(x, 0, z, 0.1, 2.9, 0.1, 'metal', { visible: false, noNav: true }); G.inst('cyl', x, 2.75, z + 0.12, 0.7, 0.06, 0.7, '#d8701c', 0, PI / 2); G.inst('cyl', x, 2.75, z + 0.16, 0.6, 0.02, 0.6, '#9ab0b8', 0, PI / 2); },
    /** Steel drum. */
    drum(x, z, y = 0, color = '#2a4a6a') { G.inst('cyl', x, y, z, 0.6, 0.9, 0.6, color); w.C(x, y, z, 0.56, 0.9, 0.56, 'metal', { visible: false, noNav: true }); },
    /** Wheeled rubbish bin. */
    bin(x, z, color = '#3a5a3a') { w.C(x, 0, z, 0.6, 0.95, 0.7, 'paint', { color, noNav: true }); w.C(x, 0.95, z, 0.64, 0.06, 0.74, 'paint', { collide: false, color: '#2a2e2a' }); },
    cardboard(x, z, y = 0, seed = 1) { const R = mulberry32(seed * 17 + 1); for (let i = 0; i < 2 + Math.floor(R() * 2); i++) w.C(x + (R() - 0.5) * 0.5, y + i * 0.34, z + (R() - 0.5) * 0.4, 0.5 + R() * 0.2, 0.33, 0.4 + R() * 0.15, 'wood', { collide: false, color: '#b89a6a' }); w.C(x, y, z, 0.7, 0.66, 0.6, 'wood', { visible: false, noNav: true }); },
    /** Ground decals. */
    stain(x, z, s = 2.4, y = 0, rot = 0) { G.dec('g_stain', x, y + 0.004, z, 'u', s, s, { rot }); },
    crack(x, z, s = 3, y = 0, rot = 0) { G.dec('g_crack', x, y + 0.004, z, 'u', s, s, { rot }); },
    litter(x, z, s = 1.6, y = 0, rot = 0) { G.dec('g_litter', x, y + 0.006, z, 'u', s, s, { rot }); },
    manhole(x, z, y = 0) { G.dec('g_manhole', x, y + 0.004, z, 'u', 0.9, 0.9); },

    // ---------------------------------------------------------------- generic multi-storey (enterable) building
    /**
     * def: { x0,z0,x1,z1, floors, fh, mat, color, trim, doors:[{side,at,w,h,L}], wins:{n,s,e,w: false | [ops] (ground floor) },
     *        winW, shut (share of upper windows closed by shutters), stairs:{sx, sz, toRoof}, floorMat, floorColor, groundHoles,
     *        roof: 'flat'|'gable', ridge:'x'|'z', roofColor, roofKit(y), balconies:[{side,L,a0,a1,depth,doors:[at]}], lit:[levels], inside(level, y) }
     * Stairs: two lanes (x sx..sx+1.4 and sx+1.4..sx+2.8) running north (sz-run..sz); flights alternate lanes.
     */
    building(d) {
      const { x0, z0, x1, z1 } = d, n = d.floors || 1, fh = d.fh || FH, mat = d.mat || 'mplaster';
      const o = { ...(d.color ? { color: d.color } : {}), surface: SURF[mat] };
      const R = mulberry32(Math.round(x0 * 31 + z0 * 17 + 99));
      const st = d.stairs;
      const run = Math.ceil(fh / 0.24) * 0.32;
      const top = st ? (st.toRoof ? n : n - 1) : 0;   // number of flights
      const lane = (k) => (k % 2 === 0 ? { a: st.sx, b: st.sx + SW } : { a: st.sx + SW, b: st.sx + 2 * SW });
      const hole = (L) => { const ln = lane(L - 1); return { x0: ln.a, x1: ln.b, z0: st.sz - run, z1: st.sz }; };
      const fixedOf = { n: z0, s: z1, w: x0, e: x1 };
      const trim = d.trim || '#55524a';
      for (const q of rectMinus({ x0, z0, x1, z1 }, d.groundHoles || [])) w.B(q.x0, 0, q.z0, q.x1, 0.04, q.z1, d.floorMat || 'floor', { collide: false, ...(d.floorColor ? { color: d.floorColor } : {}) });
      for (let L = 0; L < n; L++) {
        const y = L * fh;
        const ops = {};
        for (const side of ['n', 's', 'e', 'w']) {
          const hz = horiz(side);
          const a0 = hz ? x0 : z0, a1 = hz ? x1 : z1;
          const list = [];
          for (const dd of d.doors || []) if (dd.side === side && (dd.L || 0) === L) list.push(D(dd.at, dd.w || 1.3, dd.h || 2.25));
          for (const b of d.balconies || []) if (b.side === side && b.L === L) for (const at of b.doors) list.push(D(at, 1.5, 2.15));
          const nDoor = list.length;
          const custom = d.wins?.[side];
          if (custom === false) { /* blank wall */ } else if (Array.isArray(custom) && L === 0) list.push(...custom);
          else {
            for (let a = a0 + 2.2; a <= a1 - 2.2; a += 3.6) {
              if (list.some((p) => Math.abs(p.at - a) < (p.w / 2 + 1.0))) continue;
              if (st && L <= top && !hz && Math.abs((side === 'w' ? x0 : x1) - (st.sx + SW)) < 2 && a > st.sz - run - 0.8 && a < st.sz + 0.8) continue;
              list.push(WIN(a, d.winW || 1.4, L === 0 ? 1.0 : 0.9, 2.3));
            }
          }
          ops[side] = list;
          // window dressing: sills, mullions, closed shutters
          const fx = fixedOf[side];
          list.forEach((p, i) => {
            if (i < nDoor) {      // door frame
              K.fb(side, fx, p.at - p.w / 2 - 0.08, p.at + p.w / 2 + 0.08, y + p.y1, y + p.y1 + 0.1, 0.15, 0.2, 'paint', { collide: false, color: trim });
              return;
            }
            K.fb(side, fx, p.at - p.w / 2 - 0.06, p.at + p.w / 2 + 0.06, y + p.y0 - 0.07, y + p.y0, 0.15, 0.27, 'concrete', { collide: false, color: '#b8b4a8' });
            if (L > 0 && R() < (d.shut ?? 0.3)) {
              const amado = R() < 0.6;
              K.fb(side, fx, p.at - p.w / 2, p.at + p.w / 2, y + p.y0, y + p.y1, -0.06, 0.06, amado ? 'mshutter' : 'wood', { color: amado ? '#a8a08a' : '#8a7a62', surface: amado ? 'metal' : 'wood' });
            } else if (p.w < 2.4) {
              K.fb(side, fx, p.at - 0.025, p.at + 0.025, y + p.y0, y + p.y1, 0.02, 0.07, 'paint', { collide: false, color: '#7d8482' });
              K.fb(side, fx, p.at - p.w / 2, p.at + p.w / 2, y + p.y1 - 0.05, y + p.y1, 0.02, 0.07, 'paint', { collide: false, color: '#7d8482' });
            }
          });
        }
        w.wall('x', z0, x0 - 0.15, x1 + 0.15, y, fh, 0.3, mat, ops.n, o);
        w.wall('x', z1, x0 - 0.15, x1 + 0.15, y, fh, 0.3, mat, ops.s, o);
        w.wall('z', x0, z0 + 0.15, z1 - 0.15, y, fh, 0.3, mat, ops.w, o);
        w.wall('z', x1, z0 + 0.15, z1 - 0.15, y, fh, 0.3, mat, ops.e, o);
        // plinth (ground floor, split at the doors) and belt course at every upper floor line
        if (L === 0) {
          const dz = (side) => (ops[side] || []).filter((p) => p.y0 === 0).map((p) => [p.at - p.w / 2, p.at + p.w / 2]);
          for (const [a, b] of spans(x0 - 0.18, x1 + 0.18, dz('n'))) w.B(a, 0, z0 - 0.19, b, 0.4, z0 - 0.15, 'concreteDark', NC);
          for (const [a, b] of spans(x0 - 0.18, x1 + 0.18, dz('s'))) w.B(a, 0, z1 + 0.15, b, 0.4, z1 + 0.19, 'concreteDark', NC);
          for (const [a, b] of spans(z0 - 0.18, z1 + 0.18, dz('w'))) w.B(x0 - 0.19, 0, a, x0 - 0.15, 0.4, b, 'concreteDark', NC);
          for (const [a, b] of spans(z0 - 0.18, z1 + 0.18, dz('e'))) w.B(x1 + 0.15, 0, a, x1 + 0.19, 0.4, b, 'concreteDark', NC);
        } else {
          w.B(x0 - 0.2, y - 0.3, z0 - 0.2, x1 + 0.2, y - 0.1, z0 - 0.15, 'paint', { collide: false, color: trim }); w.B(x0 - 0.2, y - 0.3, z1 + 0.15, x1 + 0.2, y - 0.1, z1 + 0.2, 'paint', { collide: false, color: trim });
          w.B(x0 - 0.2, y - 0.3, z0 - 0.2, x0 - 0.15, y - 0.1, z1 + 0.2, 'paint', { collide: false, color: trim }); w.B(x1 + 0.15, y - 0.3, z0 - 0.2, x1 + 0.2, y - 0.1, z1 + 0.2, 'paint', { collide: false, color: trim });
        }
      }
      // slabs (levels 1..n; level n = roof)
      for (let L = 1; L <= n; L++) {
        const holes = st && L <= top ? [hole(L)] : [];
        for (const r of rectMinus({ x0, z0, x1, z1 }, holes)) {
          w.B(r.x0, L * fh - 0.3, r.z0, r.x1, L * fh, r.z1, L === n ? 'concreteDark' : 'concrete', { uvs: 0.2 });
          if (L < n) w.B(r.x0, L * fh, r.z0, r.x1, L * fh + 0.012, r.z1, d.floorMat || 'floor', { collide: false, ...(d.floorColor ? { color: d.floorColor } : {}) });
        }
      }
      const ry = n * fh;
      if (d.roof === 'gable') {
        const ov = 0.7, rise = d.rise || 1.7, ax = d.ridge || (x1 - x0 >= z1 - z0 ? 'x' : 'z');
        G.gable(x0 - ov, z0 - ov, x1 + ov, z1 + ov, ry + 0.02, rise, ax, d.roofColor || '#7d8286');
        w.B(x0 - ov, ry - 0.12, z0 - ov, x1 + ov, ry + 0.02, z1 + ov, 'wood', { color: '#4a4038' });   // eaves board (solid)
        w.slope(x0 - ov, z0 - ov, x1 + ov, z1 + ov, ry + 0.02, rise, ax);   // stepped collider under the tiles
      } else {
        w.wall('x', z0, x0 - 0.15, x1 + 0.15, ry, 1.0, 0.3, mat, [], o);
        w.wall('x', z1, x0 - 0.15, x1 + 0.15, ry, 1.0, 0.3, mat, [], o);
        w.wall('z', x0, z0 + 0.15, z1 - 0.15, ry, 1.0, 0.3, mat, [], o);
        w.wall('z', x1, z0 + 0.15, z1 - 0.15, ry, 1.0, 0.3, mat, [], o);
        w.B(x0 - 0.22, ry + 1.0, z0 - 0.22, x1 + 0.22, ry + 1.06, z0 + 0.22, 'concreteDark', NC); w.B(x0 - 0.22, ry + 1.0, z1 - 0.22, x1 + 0.22, ry + 1.06, z1 + 0.22, 'concreteDark', NC);
        w.B(x0 - 0.22, ry + 1.0, z0 - 0.22, x0 + 0.22, ry + 1.06, z1 + 0.22, 'concreteDark', NC); w.B(x1 - 0.22, ry + 1.0, z0 - 0.22, x1 + 0.22, ry + 1.06, z1 + 0.22, 'concreteDark', NC);
        if (d.roofKit) d.roofKit(ry);
        else if (d.roofProps !== false) K.roofSet(x0 + 1.2, z0 + 1.2, x1 - 1.2, z1 - 1.2, ry, Math.round(x0 + z0), st && st.toRoof ? hole(n) : null);
      }
      // stairs + rails
      if (st) {
        const SM = st.wood && w.props.on ? ['board', 0.32, { color: st.wood, nose: '#7a5c3c', surface: 'wood' }] : ['concrete'];
        for (let k = 0; k < top; k++) {
          const ln = lane(k), cx = (ln.a + ln.b) / 2;
          if (k % 2 === 0) w.stairs(cx, st.sz, 'n', SW, fh, k * fh, ...SM);
          else w.stairs(cx, st.sz - run, 's', SW, fh, k * fh, ...SM);
        }
        for (let L = 0; L <= top; L++) {
          const y = L * fh;
          if (L > 0) K.rail(st.sx + SW - 0.03, st.sz - run, st.sx + SW + 0.03, st.sz, y);
          K.rail(st.sx + 2 * SW, st.sz - run, st.sx + 2 * SW + 0.06, st.sz, y);
          if (L === top && L > 0) {   // close the far end of the last hole
            const ln = lane(L - 1), endZ = (L - 1) % 2 === 0 ? st.sz : st.sz - run;
            K.rail(ln.a, endZ - 0.03, ln.b, endZ + 0.03, y);
          }
        }
      }
      // balconies (slab + solid parapet, reached through their own doors)
      for (const b of d.balconies || []) {
        const fx = fixedOf[b.side], y = b.L * fh, dp = b.depth || 1.3;
        K.fb(b.side, fx, b.a0, b.a1, y - 0.18, y, 0.15, dp, 'concrete', {});
        K.fb(b.side, fx, b.a0, b.a1, y, y + 1.0, dp - 0.1, dp, 'paint', { color: b.color || '#8a8e88' });
        K.fb(b.side, fx, b.a0, b.a0 + 0.1, y, y + 1.0, 0.15, dp, 'paint', { color: b.color || '#8a8e88' });
        K.fb(b.side, fx, b.a1 - 0.1, b.a1, y, y + 1.0, 0.15, dp, 'paint', { color: b.color || '#8a8e88' });
        K.fb(b.side, fx, b.a0 - 0.03, b.a1 + 0.03, y + 1.0, y + 1.05, dp - 0.14, dp + 0.04, 'metal', NC);
        if (b.laundry) { K.fb(b.side, fx, b.a0 + 0.2, b.a1 - 0.2, y + 1.95, y + 1.99, dp - 0.4, dp - 0.36, 'metal', NC); for (const e of [b.a0 + 0.24, b.a1 - 0.27]) K.fb(b.side, fx, e, e + 0.03, y + 1.92, y + 1.95, 0, dp - 0.34, 'metal', NC); K.fd('g_laundry', b.side, fx, (b.a0 + b.a1) / 2, y + 1.52, Math.min(2.4, b.a1 - b.a0 - 0.6), 0.95, { out: dp - 0.38 }); }
      }
      for (const [ax, az] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) K.anchors.push([ax, ry - 0.5, az]);
      const own = w.props.has('shelf');   // rooms with a style (src/maps/interior.js) bring their own lamps
      for (let L = 0; L < n; L++) {
        const nl = rt.lamps.length;
        w.look(own ? 'shelf' : '-', () => K.lamp((x0 + x1) / 2 + (d.lampDx || 0), (L + 1) * fh - 0.3, (z0 + z1) / 2 + (d.lampDz || 0), false, (d.lit || []).includes(L) ? (d.flk === L ? 'flk' : 'on') : 'off'), () => {});
        if (!own) continue;
        rt.lamps.length = nl;
        const cut = L ? (st && L <= top ? [hole(L)] : []) : (d.groundHoles || []);
        (w.rooms ||= []).push({ x0: x0 + 0.15, z0: z0 + 0.15, x1: x1 - 0.15, z1: z1 - 0.15, y0: L * fh, h: fh - 0.3, style: townStyle(d, L), base: L ? 0.012 : 0.04, sheet: rectMinus({ x0: x0 + 0.15, z0: z0 + 0.15, x1: x1 - 0.15, z1: z1 - 0.15 }, cut).map((q) => [q.x0, q.z0, q.x1, q.z1]), dead: (d.lit || []).includes(L) ? 0.3 : 0.5 });
      }
      if (d.inside) for (let L = 0; L < n; L++) d.inside(L, L * fh);
    },

    /** Roof clutter: water tank on a frame, condensers, TV aerial. `keep` = rect to leave free (stair head). */
    roofSet(x0, z0, x1, z1, y, seed = 1, keep = null) {
      const R = mulberry32(seed * 53 + 9);
      const ok = (x, z, r) => !keep || x + r < keep.x0 - 0.8 || x - r > keep.x1 + 0.8 || z + r < keep.z0 - 0.8 || z - r > keep.z1 + 0.8;
      const px = () => x0 + R() * Math.max(0.1, x1 - x0), pz = () => z0 + R() * Math.max(0.1, z1 - z0);
      let x = px(), z = pz();
      if (ok(x, z, 1) && x1 - x0 > 4) {   // water tank
        for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) w.C(x + dx, y, z + dz, 0.1, 1.3, 0.1, 'rust', NC);
        w.C(x, y, z, 1.5, 1.3, 1.5, 'metal', { visible: false }); w.C(x, y + 1.3, z, 1.7, 0.08, 1.7, 'rust');
        G.inst('cyl', x, y + 1.38, z, 1.5, 1.5, 1.5, '#b8b4a4'); w.C(x, y + 1.38, z, 1.3, 1.5, 1.3, 'metal', { visible: false });
      }
      for (let i = 0; i < 2; i++) { x = px(); z = pz(); if (ok(x, z, 0.8)) { w.C(x, y, z, 1.0, 0.75, 0.7, 'paint', { color: '#b8b6aa' }); w.C(x, y + 0.75, z, 0.6, 0.06, 0.4, 'paint', { collide: false, color: '#3a3c3a' }); } }
      x = px(); z = pz();
      if (ok(x, z, 0.3)) { G.inst('cyl', x, y, z, 0.05, 3.2, 0.05, '#9a9a94'); for (let i = 0; i < 4; i++) w.B(x - 0.5 + i * 0.05, y + 2.4 + i * 0.22, z - 0.015, x + 0.5 - i * 0.05, y + 2.43 + i * 0.22, z + 0.015, 'metal', NC); }
    },

    /**
     * Solid (non-enterable) building with a dressed facade.
     * def: { x0,z0,x1,z1,h, mat, color, faces:'nsew', shops:'s' (sides with ground-floor shop fronts), signs:[names],
     *        roof:'flat'|'gable', ridge, roofColor, seed, bay, far (backdrop: windows only) }
     */
    block(d) {
      const { x0, z0, x1, z1, h } = d, mat = d.mat || 'mplaster', seed = d.seed ?? Math.round(x0 * 7 + z0 * 13);
      const R = mulberry32(seed * 101 + 17);
      w.B(x0, 0, z0, x1, h, z1, mat, { ...(d.color ? { color: d.color } : {}), surface: SURF[mat], uvs: 0.25 });
      const nF = Math.max(1, Math.round(h / 3.1)), fhh = h / nF;
      const fixedOf = { n: z0, s: z1, w: x0, e: x1 };
      if (!d.far) for (const [ax, az] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) K.anchors.push([ax, h - 0.4, az]);
      const trim = d.trim || '#4f4c46';
      let si = Math.floor(R() * 8);
      for (const side of d.faces || 'nsew') {
        const hz = horiz(side), a0 = hz ? x0 : z0, a1 = hz ? x1 : z1, fx = fixedOf[side];
        const len = a1 - a0, nb = Math.max(1, Math.round(len / (d.bay || 3.4))), bw = len / nb;
        const shop = (d.shops || '').includes(side);
        for (let b = 0; b < nb; b++) {
          const ac = a0 + (b + 0.5) * bw;
          if (!d.far) {
            if (shop) {
              const k = R();
              if (k < 0.66) {
                K.fb(side, fx, ac - bw / 2 + 0.25, ac + bw / 2 - 0.25, 0.06, 2.45, 0, 0.05, 'mshutter', { collide: false, color: SHUTTER_COLS[Math.floor(R() * SHUTTER_COLS.length)] });
                K.fb(side, fx, ac - bw / 2 + 0.17, ac + bw / 2 - 0.17, 2.45, 2.68, 0, 0.14, 'paint', { collide: false, color: '#3a3c3a' });
                const g = R(); if (g < 0.22) K.fd('g_teikyu', side, fx, ac + (R() - 0.5) * 0.6, 1.5, 0.5, 0.38, { out: 0.05 }); else if (g < 0.4) K.fd(g < 0.31 ? 'g_graf1' : 'g_graf2', side, fx, ac, 1.2, Math.min(2.2, bw - 0.8), undefined, { out: 0.05 });
                K.fd('g_rust', side, fx, ac + (R() - 0.5) * bw * 0.5, 1.5, 0.7, 1.9, { out: 0.05 });
              } else {
                K.fd(R() < 0.5 ? 'd_slide' : 'd_glass', side, fx, ac - bw * 0.18, 1.08, R() < 0.5 ? 1.7 : 0.95, 2.1);
                K.fd('w_frost', side, fx, ac + bw * 0.26, 1.55, Math.min(1.2, bw * 0.34), 1.1);
              }
              const sn = (d.signs || SHOP_SIGNS)[si++ % (d.signs || SHOP_SIGNS).length];
              K.fascia(sn, side, fx, ac, 3.02, Math.min(bw - 0.4, 3.0));
              const r2 = R();
              if (r2 < 0.42) K.awning(side, fx, ac - bw / 2 + 0.15, ac + bw / 2 - 0.15, 2.5, 0.85 + R() * 0.3, ['#7a3a2a', '#2a5a4a', '#3a4a6a', '#8a7a4a', '#5a5a58'][Math.floor(R() * 5)]);
              if (R() < 0.34 && nF > 1) K.sideSign(SIDE_SIGNS[Math.floor(R() * SIDE_SIGNS.length)], side, fx, ac + bw / 2 - 0.2, Math.min(h - 1.3, 4.9), 0.55);
            } else {
              const k = R();
              if (k < 0.2) K.fd(R() < 0.5 ? 'd_back' : 'd_steel', side, fx, ac, 1.05, 0.95, 2.05);
              else if (k < 0.75) K.fd(WIN_KINDS[Math.floor(R() * WIN_KINDS.length)], side, fx, ac, 1.6, 1.25, 1.2);
              if (R() < 0.3) K.meter(side, fx, ac + bw * 0.36);
              if (R() < 0.22) K.acUnit(side, fx, ac - bw * 0.3, 0.05, false);
              if (R() < 0.3) K.fd('g_moss', side, fx, ac, 0.28, Math.min(bw, 2.6), 0.6);
            }
          }
          for (let L = d.far ? 0 : 1; L < nF; L++) {
            const y = L * fhh + fhh * 0.52;
            if (d.far && R() < 0.12) continue;
            const two = bw > 3.0 && !d.far;
            for (const dx of two ? [-bw * 0.22, bw * 0.22] : [0]) K.fd(WIN_KINDS[Math.floor(R() * WIN_KINDS.length)], side, fx, ac + dx, y, two ? 1.15 : Math.min(1.6, bw * 0.5), 1.25);
            if (d.far) continue;
            const k = R();
            if (k < 0.26) K.acUnit(side, fx, ac + (R() - 0.5) * bw * 0.3, y - 1.45, false);
            else if (k < 0.44 && !shop) {      // small balcony rail with washing
              K.fb(side, fx, ac - bw * 0.36, ac + bw * 0.36, y - 0.72, y - 0.66, 0, 0.6, 'concrete', NC);
              K.fb(side, fx, ac - bw * 0.36, ac + bw * 0.36, y - 0.66, y + 0.2, 0.54, 0.6, 'paint', { collide: false, color: '#7e827c' });
              if (R() < 0.6) K.fd('g_laundry', side, fx, ac, y + 0.42, Math.min(2.0, bw * 0.6), 0.8, { out: 0.5 });
            }
          }
        }
        if (!d.far) {
          for (let L = 1; L < nF; L++) K.fb(side, fx, a0 - 0.04, a1 + 0.04, L * fhh - 0.1, L * fhh + 0.06, 0, 0.05, 'paint', { collide: false, color: trim });
          K.pipe(side, fx, a0 + 0.2, 0, h, '#6f6d64');
          if (R() < 0.5) K.fd('g_rust', side, fx, a0 + len * (0.2 + R() * 0.6), h - 1.3, 0.9, 2.4);
        }
      }
      if (d.roof === 'gable') {
        const ov = 0.6, rise = d.rise || Math.min(2.2, Math.min(x1 - x0, z1 - z0) * 0.22), ax = d.ridge || (x1 - x0 >= z1 - z0 ? 'x' : 'z');
        G.gable(x0 - ov, z0 - ov, x1 + ov, z1 + ov, h + 0.02, rise, ax, d.roofColor || ['#7d8286', '#6f7478', '#8a8478', '#5f666a'][Math.floor(R() * 4)]);
        w.B(x0 - ov, h - 0.1, z0 - ov, x1 + ov, h + 0.02, z1 + ov, 'wood', { color: '#4a4038', collide: !d.far });
        if (!d.far) w.slope(x0 - ov, z0 - ov, x1 + ov, z1 + ov, h + 0.02, rise, ax);
      } else {
        w.B(x0 - 0.12, h, z0 - 0.12, x1 + 0.12, h + 0.5, z0 + 0.2, 'concreteDark', d.far ? NC : { noNav: true }); w.B(x0 - 0.12, h, z1 - 0.2, x1 + 0.12, h + 0.5, z1 + 0.12, 'concreteDark', d.far ? NC : { noNav: true });
        w.B(x0 - 0.12, h, z0 - 0.12, x0 + 0.2, h + 0.5, z1 + 0.12, 'concreteDark', d.far ? NC : { noNav: true }); w.B(x1 - 0.2, h, z0 - 0.12, x1 + 0.12, h + 0.5, z1 + 0.12, 'concreteDark', d.far ? NC : { noNav: true });
        if (x1 - x0 > 5 && z1 - z0 > 5) {
          const R2 = mulberry32(seed * 7 + 3), tx = x0 + 1.5 + R2() * (x1 - x0 - 3), tz = z0 + 1.5 + R2() * (z1 - z0 - 3);
          if (R2() < 0.75) { G.inst('cyl', tx, h + 1.1, tz, 1.5, 1.5, 1.5, '#b4b0a0'); for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) w.C(tx + dx, h, tz + dz, 0.1, 1.1, 0.1, 'rust', NC); }
          if (R2() < 0.6) { const bx = x0 + 1 + R2() * (x1 - x0 - 2), bz = z0 + 1 + R2() * (z1 - z0 - 2); w.C(bx, h, bz, 2.2, 1.6 + R2() * 1.4, 1.8, 'concrete', NC); }
          if (R2() < 0.5) { const ax2 = x0 + 0.6 + R2() * (x1 - x0 - 1.2), az = z0 + 0.6 + R2() * (z1 - z0 - 1.2); G.inst('cyl', ax2, h, az, 0.06, 3.6, 0.06, '#8a8a84'); for (let i = 0; i < 4; i++) w.B(ax2 - 0.55 + i * 0.06, h + 2.6 + i * 0.26, az - 0.015, ax2 + 0.55 - i * 0.06, h + 2.63 + i * 0.26, az + 0.015, 'metal', NC); }
        }
      }
    },
  };
  return K;
}
