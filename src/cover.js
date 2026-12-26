// ============================================================
// GREYZONE — cover pass (遮蔽物).
// Runs once per World build (both maps, after the layout, before batches are flushed) and
// drops hand-shaped cover props into the open stretches between buildings:
//   jersey barriers · sandbag walls (line / L / U fighting position) · HESCO-style earth
//   baskets (low / tall) · crate stacks · pallet stacks · burnt car & van wrecks ·
//   shipping-container sections · brick wall ruins · cable spools · fuel-drum clusters ·
//   stacked concrete blocks.
// Everything is axis-aligned boxes through World.B (merged batches, physics boxes with the
// right impact surface) plus three small InstancedMeshes (drums, spool flanges, spool cores),
// so the cost is a handful of draw calls. The nav grid is built from physics afterwards,
// so bots path around the props; coverCandidates() feeds the bots' cover search.
// Placement is seeded per map (same layout every raid) and keeps clear of doors/walls,
// spawns, extracts, loot spots, patrol points, boss spots, roads (except the roadside pass)
// and slopes. `?nocover` in the URL skips the pass (before/after comparisons).
// ============================================================
import * as THREE from 'three';
import { mulberry32 } from './noise.js';
import { terrainH, onTerrain } from './terrain.js';
import { canvasTexture } from './utils.js';
import { registerSurface, composeHesco } from './surfaces.js';   // PBR sets (medium/high quality)

// ------------------------------------------------------------ per-map layout data
const MAPDATA = {
  outskirts: {
    seed: 5381, budget: 150, fillSteps: [16, 13, 10.5],
    roads: [[-5, -165, 5, 165], [-165, 56, 165, 64], [-165, -48, -5, -40], [5, -64, 165, -56]],
    junctions: [[0, 60], [0, -44], [0, -60]],
    avoid: [[-180, 104, -20, 124], [78, -80, 107, -64], [90, 94, 121, 114]],   // rail tracks + wagons, office car park, fuel-station forecourt
    keep: [[-4, 15], [6, -4], [-18, 16], [-104, 22], [-96, 8], [-112, 34], [107.5, -98.5], [92, -74],   // boss / escort spots (src/bosses.js)
      [160, -110, 8], [128, -160, 7], [-130, -161, 8], [60, 160, 9], [-100, -96, 5], [16, -26, 4]],                      // conditional extracts + generator (src/extract-rules.js)
    weights: { sandbag: 14, hesco: 10, crates: 11, pallets: 7, wreck: 11, container: 9, ruin: 12, spools: 8, drums: 8, blocks: 7, jersey: 6 },
  },
  facility: {
    seed: 9137, budget: 64, fillSteps: [14, 11.5, 9.5],
    roads: [[-4, -16, 4, 114], [-104, 40, 104, 48], [-50, -64, -44, 40], [34, -64, 40, 40], [-50, -64, 40, -58]],
    junctions: [[0, 44], [-47, 44], [37, 44], [-47, -61], [37, -61]],
    avoid: [[-41, -57, 41, -11], [-37, -21, -19, 17], [16, -118, 30, -48], [-62, -14, -34, 16], [42, 10, 82, 38]],   // building + B1 pit, ramp, tunnel, parking lot, vehicle hall apron
    keep: [[-108, -50, 7], [60, 108, 9]],   // conditional extracts (src/extract-rules.js)
    weights: { sandbag: 10, hesco: 14, crates: 13, pallets: 8, wreck: 9, container: 11, ruin: 5, spools: 11, drums: 10, blocks: 10, jersey: 6 },
  },
};
const CTX_WEIGHTS = {
  road: { jersey: 34, wreck: 22, sandbag: 14, blocks: 12, drums: 8, hesco: 10 },
  junction: { jersey: 20, hesco: 20, sandbag: 22, wreck: 14, container: 12, blocks: 12 },
  extract: { sandbagU: 34, hesco: 30, jersey: 14, crates: 12, blocks: 10 },
  loot: { sandbag: 22, crates: 20, pallets: 18, drums: 16, jersey: 12, spools: 12 },
};
const LOW = new Set(['jersey', 'sandbag', 'sandbagU', 'pallets', 'drums', 'wreck']);   // crouch-height kinds (≈1.0–1.4 m)

// ------------------------------------------------------------ shared assets
let ASSETS = null;
function assets(w) {
  if (!ASSETS) {
    // HESCO-style basket: tan geotextile behind a welded wire grid
    const tex = canvasTexture(128, (c, W, H) => {
      c.fillStyle = '#8f8160'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 1400; i++) { const v = Math.random(); c.fillStyle = `rgba(${v < 0.5 ? '60,52,36' : '190,175,140'},${Math.random() * 0.18})`; c.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1 + Math.random() * 3); }
      for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(70,58,40,${0.1 + Math.random() * 0.15})`; c.fillRect(Math.random() * W, 0, 3 + Math.random() * 10, H); }   // damp streaks
      c.strokeStyle = 'rgba(58,62,58,0.85)'; c.lineWidth = 2;
      for (let i = 0; i <= 4; i++) { const p = (i * W) / 4; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, H); c.stroke(); c.beginPath(); c.moveTo(0, p); c.lineTo(W, p); c.stroke(); }
    });
    ASSETS = {
      hesco: new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }),
      cable: new THREE.MeshStandardMaterial({ color: '#25282a', roughness: 0.55, metalness: 0.2 }),
      drum: null,
    };
    registerSurface(ASSETS.hesco, 'sandbag', { compose: composeHesco, detail: 4, tint: 1.15 });   // hessian photo + wire grid
  }
  w.M.hesco = ASSETS.hesco;
  return ASSETS;
}

const pickW = (R, weights) => {
  let tot = 0; for (const k in weights) tot += weights[k];
  let r = R() * tot;
  for (const k in weights) { r -= weights[k]; if (r <= 0) return k; }
  return Object.keys(weights)[0];
};

// ------------------------------------------------------------ prop kinds
// Each returns { L, D, build(P, F) } in a local frame: length along local x, depth along local z,
// "front" = local -z. P(lx0, y0, lz0, lx1, y1, lz1, mat, opts) adds a box; F is the frame helper.
const KINDS = {
  jersey(R) {
    const n = 1 + Math.floor(R() * 3), seg = 3.0, gap = 0.08, L = n * seg + (n - 1) * gap;
    const jit = Array.from({ length: n }, () => (R() - 0.5) * 0.22), stripe = R() < 0.4;
    return {
      L, D: 0.95, h: 1.07,
      build(P, F) {
        for (let i = 0; i < n; i++) {
          const a = -L / 2 + i * (seg + gap), b = a + seg, z = jit[i];
          F.model(stripe && F.w.props.has('barrier_s') ? 'barrier_s' : 'barrier', (a + b) / 2, 0, z, 0, () => {
          P(a, 0, z - 0.33, b, 0.3, z + 0.33, 'concrete');
          P(a, 0.3, z - 0.21, b, 0.72, z + 0.21, 'concrete');
          P(a, 0.72, z - 0.12, b, 1.07, z + 0.12, 'concrete');
          if (stripe) P(a + 0.3, 0.42, z - 0.216, b - 0.3, 0.56, z + 0.216, 'paint', { color: i % 2 ? '#b8b4a8' : '#b8902a', collide: false });
          }, { flip: true });
        }
      },
    };
  },

  sandbag(R, shape) {
    shape = shape || (R() < 0.6 ? 'line' : R() < 0.5 ? 'L' : 'U');
    const L = shape === 'line' ? 3 + R() * 2.6 : 3.6 + R() * 1.4, side = 2.0 + R() * 0.8;
    const D = shape === 'line' ? 1.0 : side + 0.2;
    return {
      L, D, h: 1.12,
      build(P, F) {
        const T = 0.46, z0 = -D / 2 + T + 0.02;
        const run = (ax, az, bx, bz) => F.look('sandbags_a', () => {
          const alongX = Math.abs(bx - ax) > Math.abs(bz - az);
          for (let k = 0; k < 4; k++) {
            const y0 = k * 0.28, y1 = y0 + 0.28, t = T - k * 0.045, e = (k % 2) * 0.1;
            if (alongX) P(Math.min(ax, bx) + e, y0, az - t, Math.max(ax, bx) - e, y1, az + t, 'sandbag', { uvs: 0.6 });
            else P(ax - t, y0, Math.min(az, bz) + e, ax + t, y1, Math.max(az, bz) - e, 'sandbag', { uvs: 0.6 });
          }
          // individual bags on the top course
          const len = alongX ? Math.abs(bx - ax) : Math.abs(bz - az), nb = Math.max(1, Math.floor((len - 0.2) / 0.6));
          for (let i = 0; i < nb; i++) {
            const s = (alongX ? Math.min(ax, bx) : Math.min(az, bz)) + 0.12 + i * ((len - 0.24) / nb), s1 = s + (len - 0.24) / nb - 0.06;
            if (alongX) P(s, 1.12, az - 0.24, s1, 1.19, az + 0.24, 'sandbag', { uvs: 0.6, collide: false });
            else P(ax - 0.24, 1.12, s, ax + 0.24, 1.19, s1, 'sandbag', { uvs: 0.6, collide: false });
          }
        }, (place) => {
          const alongX = Math.abs(bx - ax) > Math.abs(bz - az), len = alongX ? Math.abs(bx - ax) : Math.abs(bz - az), m = Math.max(1, Math.round(len / 1.2)), k = len / (m * 1.2);
          for (let i = 0; i < m; i++) { const s = -len / 2 + (i + 0.5) * 1.2 * k; place((i * 7 + (ax > 0)) % 2 ? 'sandbags_b' : 'sandbags_a', (ax + bx) / 2 + (alongX ? s : 0), 0, (az + bz) / 2 + (alongX ? 0 : s), (alongX ? 0 : Math.PI / 2) + (i % 2 ? Math.PI : 0), { s: [k, 1, 1] }); }
        });
        run(-L / 2, z0, L / 2, z0);                                                    // front wall
        if (shape !== 'line') run(L / 2 - T, z0 + T + 0.02, L / 2 - T, D / 2);          // right side
        if (shape === 'U') run(-L / 2 + T, z0 + T + 0.02, -L / 2 + T, D / 2);          // left side (back stays open)
      },
    };
  },
  sandbagU(R) { return KINDS.sandbag(R, 'U'); },

  hesco(R, tall = R() < 0.4) {
    const c = 1.06, n = 2 + Math.floor(R() * (tall ? 3 : 4)), L = n * c, h = tall ? 2.12 : 1.37;
    const ret = !tall && R() < 0.35;   // short return at one end
    return {
      L, D: ret ? 2 * c + 0.02 : c, h,
      build(P, F) {
        const z0 = ret ? -c - 0.01 : -c / 2, z1 = z0 + c;
        const cell = (a, b, za, zb, y0, y1) => {
          P(a + 0.012, y0, za + 0.012, b - 0.012, y1 - 0.01, zb - 0.012, 'hesco', { surface: 'dirt', uvs: 1, collide: false });
          for (const [px, pz] of [[a, za], [b, za], [a, zb], [b, zb]]) P(px - 0.025, y0, pz - 0.025, px + 0.025, y1, pz + 0.025, 'paint', { color: '#4a4e48', collide: false });
        };
        for (let i = 0; i < n; i++) {
          const a = -L / 2 + i * c;
          F.model(tall ? 'hesco_tall' : 'hesco', a + c / 2, 0, (z0 + z1) / 2, i * Math.PI / 2, () => {
          cell(a, a + c, z0, z1, 0, Math.min(h, 1.37));
          if (tall) cell(a, a + c, z0, z1, 1.06, h);
          });
        }
        P(-L / 2, 0, z0, L / 2, h, z1, 'hesco', { visible: false, surface: 'dirt' });
        if (ret) { F.model('hesco', L / 2 - c / 2, 0, z1 + c / 2, Math.PI / 2, () => cell(L / 2 - c, L / 2, z1, z1 + c, 0, 1.37)); P(L / 2 - c, 0, z1, L / 2, 1.37, z1 + c, 'hesco', { visible: false, surface: 'dirt' }); }
      },
    };
  },

  crates(R) {
    const nb = 2 + (R() < 0.45 ? 1 : 0), s = 1.15 + R() * 0.15, nt = 1 + Math.floor(R() * (nb - 1));
    const L = nb * (s + 0.02), D = s + 0.25, mil = R() < 0.5;
    return {
      L, D, h: 2 * s,
      build(P, F) {
        const crate = (x, y, z, sz) => F.model(mil ? 'shipcrate_mil' : 'shipcrate', x, y, z, Math.floor(F.w.hash(x + F.cx, z + F.cz) * 4) * Math.PI / 2, () => {
          P(x - sz / 2, y, z - sz / 2, x + sz / 2, y + sz, z + sz / 2, 'wood');
          for (const by of [0.12, sz - 0.2]) P(x - sz / 2 - 0.012, y + by, z - sz / 2 - 0.012, x + sz / 2 + 0.012, y + by + 0.07, z + sz / 2 + 0.012, mil ? 'paint' : 'rust', { color: '#3d4436', collide: false });
        }, { s: sz / 1.2 });
        for (let i = 0; i < nb; i++) crate(-L / 2 + (s + 0.02) * (i + 0.5), 0, (R() - 0.5) * 0.18, s);
        for (let i = 0; i < nt; i++) crate(-L / 2 + (s + 0.02) * (i + 1) + (R() - 0.5) * 0.3, s, (R() - 0.5) * 0.12, s * (0.85 + R() * 0.15));
      },
    };
  },

  pallets(R) {
    const ns = 2 + (R() < 0.5 ? 1 : 0), L = ns * 1.21, wrapped = R() < 0.55;
    const counts = Array.from({ length: ns }, () => 5 + Math.floor(R() * 3));
    return {
      L, D: 1.15, h: 1.05,
      build(P, F) {
        for (let i = 0; i < ns; i++) {
          const x = -L / 2 + 1.21 * (i + 0.5), n = counts[i], dz = (R() - 0.5) * 0.1;
          F.look('pallet', () => {
          for (let j = 0; j < n; j++) {
            P(x - 0.6, j * 0.15, dz - 0.5, x + 0.6, j * 0.15 + 0.045, dz + 0.5, 'wood', { collide: false });          // top deck
            P(x - 0.58, j * 0.15 + 0.045, dz - 0.46, x + 0.58, j * 0.15 + 0.13, dz + 0.46, 'wood', { collide: false });   // blocks (darker in the gap)
          }
          }, (place) => { for (let j = 0; j < n; j++) place('pallet', x + (F.w.hash(x + F.cx, j) - 0.5) * 0.05, j * 0.15, dz + (F.w.hash(j, x + F.cz) - 0.5) * 0.05, (F.w.hash(j, i + F.cx) - 0.5) * 0.09 + (j % 2 ? Math.PI : 0)); });
          P(x - 0.6, 0, dz - 0.5, x + 0.6, n * 0.15, dz + 0.5, 'wood', { visible: false });
          if (wrapped && i === 0) F.model('load_wrap', x, n * 0.15, dz, 0, () => P(x - 0.55, n * 0.15, dz - 0.45, x + 0.55, n * 0.15 + 0.75, dz + 0.45, 'tarp'));
        }
      },
    };
  },

  wreck(R) {
    const van = R() < 0.25;
    if (van) return {
      L: 5.2, D: 2.1, h: 2.2,
      build(P, F) { F.model('van_wreck', 0, 0, 0, Math.PI / 2, () => {
        P(-2.6, 0.28, -1.0, 2.6, 2.2, 1.0, 'rust');
        P(2.6, 1.2, -0.9, 2.62, 1.9, 0.9, 'paint', { color: '#151617', collide: false });    // empty windscreen frame
        for (const [x, z] of [[-1.7, -1.02], [1.6, -1.02], [-1.7, 1.02], [1.6, 1.02]]) P(x - 0.32, 0, z - 0.1, x + 0.32, 0.5, z + 0.1, 'paint', { color: '#1b1b1b', collide: false });
      }); },
    };
    const lost = Math.floor(R() * 4);
    return {
      L: 4.3, D: 1.95, h: 1.38,
      build(P, F) { F.model(lost & 1 ? 'car_wreck' : 'car_wreck_b', 0, 0, 0, -Math.PI / 2, () => {
        P(-2.15, 0.16, -0.9, -1.0, 0.82, 0.9, 'rust');                                     // bonnet (crumpled, lower)
        P(-1.0, 0.16, -0.9, 2.15, 0.95, 0.9, 'rust');
        P(-0.95, 0.95, -0.78, 1.15, 1.38, 0.78, 'paint', { color: '#2b2926' });             // burnt-out cabin
        P(-0.7, 1.0, -0.8, 0.9, 1.3, 0.8, 'paint', { color: '#121212', collide: false });   // window holes
        [[-1.4, -0.92], [1.4, -0.92], [-1.4, 0.92], [1.4, 0.92]].forEach(([x, z], i) => { if (i !== lost) P(x - 0.3, 0, z - 0.1, x + 0.3, 0.42, z + 0.1, 'paint', { color: '#1a1a1a', collide: false }); });
      }); },
    };
  },

  container(R) {
    const long = R() < 0.3, L = long ? 12.2 : 6.1;
    const colors = ['#8a2d22', '#22508a', '#2f6b3a', '#b0641e', '#6b6b6b', '#7a2f5a', '#3a6b7a', '#9a8a3a'];
    const color = colors[Math.floor(R() * colors.length)];
    return { L, D: 2.44, h: 2.6, build(P, F) { F.w.container(F.cx, F.cz, F.q % 2 ? 'z' : 'x', L, color); } };
  },

  ruin(R) {
    const L = 4 + R() * 3.5, ret = 1.4 + R() * 1.2, peak = R() < 0.5 ? -1 : 1, T = 0.36;
    const hs = [];
    for (let a = -L / 2; a < L / 2 - 0.05;) { const wdt = Math.min(0.5 + R() * 0.5, L / 2 - a); hs.push([a, a + wdt]); a += wdt; }
    return {
      L, D: ret + T, h: 2.3,
      build(P, F) {
        const zf = -(ret + T) / 2, H = (i) => F.w.hash(F.cx + i * 1.7, F.cz - i * 0.9), fine = F.w.props.has('brick_a');
        // broken courses on a stepped top (the box edges would read as battlements): loose brick-sized boxes, looks only
        const teeth = (x0, x1, y, z0, z1, k) => { if (fine) for (let c = 0, a0 = x0, a1 = x1, under = [[x0, x1]], laid; c < 3; c++, under = laid) { laid = []; a0 += H(k + c) * 0.16; a1 -= H(k + c + 7) * 0.16; for (let x = a0, i = 0; x < a1 - 0.08; i++) { const l = Math.min(0.215, a1 - x); if (H(k + c * 5 + i) > 0.25 + c * 0.2 && under.some(([p, q]) => Math.min(q, x + l) - Math.max(p, x) > l * 0.5) && laid.push([x, x + l])) P(x + 0.004, y + c * 0.066, z0 + (H(k + i) < 0.3 ? 0.13 : 0.01), x + l - 0.004, y + c * 0.066 + 0.06, z1 - (H(k + i + 3) < 0.3 ? 0.13 : 0.01), 'brick', { uvs: 0.5, collide: false }); x += 0.223; } } };
        P(-L / 2 - 0.1, 0, zf - 0.08, L / 2 + 0.1, 0.14, zf + T + 0.08, 'concreteDark', { collide: false });   // footing
        for (const [a, b] of hs) {
          const t = ((a + b) / 2 / L) * peak + 0.5;                     // 0 → 1 toward the standing corner
          const h = Math.max(0.85, Math.min(2.3, 0.75 + t * 1.5 + (R() - 0.5) * 0.45));
          P(a, 0, zf, b, h, zf + T, 'brick', { uvs: 0.5 }); teeth(a, b, h, zf, zf + T, a * 9);
        }
        // short return wall at the high end, crumbling down
        const xr = peak > 0 ? L / 2 - T : -L / 2;
        for (let z = zf + T, i = 0; z < zf + T + ret - 0.05; i++) {
          const d = Math.min(0.6, zf + T + ret - z), h = Math.max(0.5, 2.1 - i * 0.45 - R() * 0.3);
          P(xr, 0, z, xr + T, h, z + d, 'brick', { uvs: 0.5 }); z += d;
        }
        const heap = [];
        F.look('brick_b', () => { for (let i = 0; i < 6; i++) {   // rubble on the back side (walkable)
          const x = (R() - 0.5) * L * 0.8, z = zf + T + 0.3 + R() * ret * 0.8, s = 0.25 + R() * 0.4; heap.push([x, z, s]);
          P(x - s / 2, 0, z - s / 2, x + s / 2, 0.12 + R() * 0.16, z + s / 2, R() < 0.5 ? 'brick' : 'concreteDark', { collide: false });
        } }, (place) => {
          heap.forEach(([x, z, s], i) => place(['brick_a', 'chunk_a', 'brick_a', 'chunk_b'][i % 4], x, i % 2 ? -0.05 : 0, z, H(i) * 6.28, { s: 0.7 + s * 0.7 }));
          place('brick_b', peak * L * 0.22, -0.06, zf + T + 0.34, H(20) < 0.5 ? 0 : Math.PI, { s: [Math.min(1.25, L / 3.6), 0.62, 1.0] });   // the fallen part, at the foot of the wall on both sides
          place('brick_b', -peak * L * 0.18, -0.10, zf - 0.30, H(21) < 0.5 ? 0 : Math.PI, { s: [Math.min(1.1, L / 4), 0.48, 0.8] });
        });
      },
    };
  },

  spools(R) {
    const n = 1 + Math.floor(R() * 3), stand = R() < 0.5, L = n * 1.85 + (stand ? 1.8 : 0);
    return {
      L, D: 1.75, h: 1.7,
      build(P, F) {
        for (let i = 0; i < n; i++) {
          const x = -L / 2 + 0.925 + i * 1.85, z = (R() - 0.5) * 0.3;
          F.spool(x, z, false);
          P(x - 0.82, 0.12, z - 0.5, x + 0.82, 1.55, z + 0.5, 'wood', { visible: false });
          P(x - 0.5, 0, z - 0.5, x + 0.5, 0.12, z + 0.5, 'wood', { visible: false });
          P(x - 0.5, 1.55, z - 0.5, x + 0.5, 1.7, z + 0.5, 'wood', { visible: false });
        }
        if (stand) { const x = L / 2 - 0.9; F.spool(x, 0.1, true); P(x - 0.62, 0, 0.1 - 0.62, x + 0.62, 1.0, 0.1 + 0.62, 'wood', { visible: false }); }
      },
    };
  },

  drums(R) {
    const cols = 2 + Math.floor(R() * 3), rows = 2, pallet = R() < 0.45, L = cols * 0.64 + 0.1, D = rows * 0.64 + 0.1;
    const pal = ['#2a4a6a', '#6a2a2a', '#3a4a2a', '#7a6a2a', '#555a5a', '#2f3a3a'];
    const base = pal[Math.floor(R() * pal.length)];
    return {
      L, D, h: 0.9 + (pallet ? 0.14 : 0),
      build(P, F) {
        const y = pallet ? 0.14 : 0;
        if (pallet) P(-L / 2, 0, -D / 2, L / 2, 0.14, D / 2, 'wood');
        let placed = 0;
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          if (R() < 0.18 && placed > 2) continue;
          const x = -L / 2 + 0.37 + i * 0.64 + (R() - 0.5) * 0.04, z = -D / 2 + 0.37 + j * 0.64 + (R() - 0.5) * 0.04;
          F.drum(x, y, z, R() < 0.7 ? base : pal[Math.floor(R() * pal.length)]);
          P(x - 0.29, y, z - 0.29, x + 0.29, y + 0.9, z + 0.29, 'metal', { visible: false });
          placed++;
        }
      },
    };
  },

  blocks(R) {
    const n = 2 + Math.floor(R() * 3), third = n >= 3 && R() < 0.4, L = n * 1.62;
    return {
      L, D: 0.86, h: third ? 2.4 : 1.6,
      build(P, F) {
        const blk = (x, y) => F.model('block', x, y, 0, F.w.hash(x + F.cx, y + F.cz) < 0.5 ? 0 : Math.PI, () => { P(x - 0.8, y, -0.4, x + 0.8, y + 0.8, 0.4, 'concreteDark', { uvs: 0.4 }); P(x - 0.45, y + 0.8, -0.1, x - 0.25, y + 0.86, 0.1, 'concreteDark', { collide: false }); P(x + 0.25, y + 0.8, -0.1, x + 0.45, y + 0.86, 0.1, 'concreteDark', { collide: false }); });
        for (let i = 0; i < n; i++) blk(-L / 2 + 0.81 + i * 1.62, 0);
        for (let i = 0; i < n - 1; i++) blk(-L / 2 + 1.62 + i * 1.62, 0.8);
        if (third) blk(0, 1.6);
      },
    };
  },
};

// ------------------------------------------------------------ placement
/** Add the cover props to World `w` (called from the World constructor). */
export function addCover(w) {
  w.cover = [];
  w.coverStats = { total: 0, low: 0, tall: 0, kinds: {}, ctx: {} };
  if (typeof location !== 'undefined' && /[?&]nocover\b/.test(location.search)) return;
  const md = MAPDATA[w.mapId];
  if (!md) return;
  const A = assets(w);
  const R = mulberry32(md.seed);
  const phys = w.phys, half = w.half - 5;
  const drums = [], spools = [];

  // --- exclusions
  const pts = [];   // [x, z, radius]
  for (const e of w.extracts) pts.push([e.x, e.z, (e.r || 3) + 4]);
  for (const s of w.playerSpawns) pts.push([s.x, s.z, 7]);
  for (const s of w.botSpawns) pts.push([s.x, s.z, 5]);
  for (const l of w.loot) pts.push([l.x, l.z, 2.6]);
  for (const p of w.pois) pts.push([p.x, p.z, 3]);
  for (const [x, z, r = 4] of md.keep) pts.push([x, z, r]);
  const inRect = (r, x0, z0, x1, z1, m = 0) => x1 > r[0] - m && x0 < r[2] + m && z1 > r[1] - m && z0 < r[3] + m;
  const rectDist = (x0, z0, x1, z1, x, z) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
  const flat = (x, z) => Math.abs(terrainH(x, z)) < 0.04 && !onTerrain(x, z, 1.5);
  const indoors = (x, z) => !!phys.raycast(x, 0.4, z, 0, 1, 0, 40);
  const _near = [];

  const fits = (fp, { margin = 2.4, onRoad = false } = {}) => {
    const { x0, z0, x1, z1 } = fp;
    if (x0 < -half || x1 > half || z0 < -half || z1 > half) return false;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [cx, cz]]) if (!flat(px, pz) || indoors(px, pz)) return false;
    for (const r of md.avoid) if (inRect(r, x0, z0, x1, z1, 1)) return false;
    if (!onRoad) for (const r of md.roads) if (inRect(r, x0, z0, x1, z1, 0.6)) return false;
    for (const [px, pz, pr] of pts) if (rectDist(x0, z0, x1, z1, px, pz) < pr) return false;
    for (const b of phys.near(cx, cz, Math.max(x1 - x0, z1 - z0) / 2 + margin, _near)) {
      if (b.y1 <= 0.12 || b.y0 > 2.6) continue;
      const dx = Math.max(b.x0 - x1, x0 - b.x1, 0), dz = Math.max(b.z0 - z1, z0 - b.z1, 0);
      if (dx * dx + dz * dz < margin * margin) return false;
    }
    return true;
  };
  /** Distance from (x,z) to the nearest thing that already gives cover (≥ 0.9 m tall). */
  const openness = (x, z, R0 = 18) => {
    let best = R0;
    for (const b of phys.near(x, z, R0, _near)) {
      if (b.noBullet || b.y1 < 0.9 || b.y0 > 1.0 || b.y1 - b.y0 < 0.8) continue;
      const d = rectDist(b.x0, b.z0, b.x1, b.z1, x, z);
      if (d < best) best = d;
    }
    return best;
  };

  const frame = (cx, cz, q) => {
    const tr = (lx, lz) => (q === 0 ? [cx + lx, cz + lz] : q === 1 ? [cx - lz, cz + lx] : q === 2 ? [cx - lx, cz - lz] : [cx + lz, cz - lx]);
    const F = {
      w, cx, cz, q, tr,
      drum(lx, y, lz, color) { const [x, z] = tr(lx, lz); w.model('drum', x, y, z, w.hash(x, z) * 6.283, () => { if (!w._ghost) drums.push([x, y, z, color]); }, { tint: color }); },
      spool(lx, lz, stand) { const [x, z] = tr(lx, lz); w.model('spool', x, stand ? 0.5 : 0, z, stand ? w.hash(x, z) * 6.283 : -q * Math.PI / 2, () => { if (!w._ghost) spools.push([x, z, stand, q % 2]); }, stand ? { rx: -Math.PI / 2, pre: [0, -0.85, 0] } : { snow: 0 }); },      // (lying: snow would only catch in the grooves of its boards)
      /** Blender model(s) in the local frame; legacy() keeps the boxes (src/world.js look / model). */
      model(name, lx, y, lz, lyaw, legacy, o = {}) { const [x, z] = tr(lx, lz); return w.model(name, x, y, z, lyaw - q * Math.PI / 2 + (o.flip && w.hash(x, z) < 0.5 ? Math.PI : 0), legacy, o); },
      look(names, legacy, add) { return w.look(names, legacy, (place) => add((name, lx, y, lz, lyaw, o) => { const [x, z] = tr(lx, lz); place(name, x, y, z, lyaw - q * Math.PI / 2, o); })); },
    };
    const P = (lx0, y0, lz0, lx1, y1, lz1, mat, o) => { const [ax, az] = tr(lx0, lz0), [bx, bz] = tr(lx1, lz1); return w.B(ax, y0, az, bx, y1, bz, mat, o); };
    return { F, P };
  };
  const footprint = (cx, cz, q, L, D) => {
    const hx = (q % 2 ? D : L) / 2, hz = (q % 2 ? L : D) / 2;
    return { x0: cx - hx, z0: cz - hz, x1: cx + hx, z1: cz + hz };
  };

  /** Try to place one prop of `kind` (or a weighted pick) at (cx, cz); q: 0..3 or null = random. */
  const place = (cx, cz, kindOrWeights, q = null, ctx = 'field', opts = {}) => {
    if (w.coverStats.total >= md.budget) return false;
    for (let attempt = 0; attempt < 3; attempt++) {
      const kind = typeof kindOrWeights === 'string' ? kindOrWeights : pickW(R, kindOrWeights);
      const spec = KINDS[kind](R);
      const qq = q ?? Math.floor(R() * 4);
      const fp = footprint(cx, cz, qq, spec.L, spec.D);
      if (!fits(fp, opts)) continue;
      const { F, P } = frame(cx, cz, qq);
      spec.build(P, F);
      const low = LOW.has(kind) && spec.h < 1.5;
      w.cover.push({ kind, x: cx, z: cz, ...fp, h: spec.h, low });
      const S = w.coverStats;
      S.total++; S[low ? 'low' : 'tall']++; S.kinds[kind] = (S.kinds[kind] || 0) + 1; S.ctx[ctx] = (S.ctx[ctx] || 0) + 1;
      return true;
    }
    return false;
  };

  // 1) extraction approaches: a fighting position / basket wall a few metres inward, offset sideways
  for (const e of w.extracts) {
    if (e.y) continue;   // underground / rooftop extracts
    const d = Math.hypot(e.x, e.z) || 1, ix = -e.x / d, iz = -e.z / d;
    const facesX = Math.abs(ix) > Math.abs(iz);
    for (const side of [-1, 1]) {
      for (const dist of [10, 13, 16]) {
        const lat = side * (4.5 + R() * 2.5);
        const x = e.x + ix * dist + (facesX ? 0 : lat), z = e.z + iz * dist + (facesX ? lat : 0);
        // front (local -z) faces the map interior: q chosen so local -z points along (ix, iz)
        const q = facesX ? (ix > 0 ? 1 : 3) : (iz > 0 ? 2 : 0);
        if (place(x, z, CTX_WEIGHTS.extract, q, 'extract', { margin: 2.0 })) break;
      }
    }
  }
  // 2) road junctions: barricades on the corners
  for (const [jx, jz] of md.junctions) {
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (R() < 0.3) continue;
      place(jx + sx * (10 + R() * 4), jz + sz * (10 + R() * 4), CTX_WEIGHTS.junction, null, 'junction', { margin: 2.2 });
    }
  }
  // 3) roadsides: every ~26 m, alternating shoulders; occasionally a chicane piece on the lane edge
  for (const [x0, z0, x1, z1] of md.roads) {
    const alongZ = z1 - z0 > x1 - x0, len = alongZ ? z1 - z0 : x1 - x0, hw = (alongZ ? x1 - x0 : z1 - z0) / 2;
    const c = alongZ ? (x0 + x1) / 2 : (z0 + z1) / 2;
    let side = R() < 0.5 ? -1 : 1;
    for (let s = 12 + R() * 10; s < len - 12; s += 22 + R() * 10) {
      const a = (alongZ ? z0 : x0) + s;
      const lane = R() < 0.2;
      const off = side * (lane ? hw - 1.0 : hw + 2.2 + R() * 1.5);
      const x = alongZ ? c + off : a, z = alongZ ? a : c + off;
      if (openness(x, z) < 8) { side = -side; continue; }
      const q = alongZ ? (R() < 0.5 ? 1 : 3) : (R() < 0.5 ? 0 : 2);
      place(x, z, lane ? (R() < 0.5 ? 'jersey' : 'wreck') : CTX_WEIGHTS.road, q, 'road', { onRoad: true, margin: lane ? 1.6 : 2.2 });
      side = -side;
    }
  }
  // 4) outdoor loot spots: something low to crouch behind while looting
  let lootN = 0;
  for (const l of w.loot) {
    if (lootN >= 14 || (l.y ?? 0) > 0.5 || indoors(l.x, l.z) || openness(l.x, l.z) < 7) continue;
    const a = R() * Math.PI * 2, r = 4.5 + R() * 2;
    if (place(l.x + Math.cos(a) * r, l.z + Math.sin(a) * r, CTX_WEIGHTS.loot, null, 'loot', { margin: 2.0 })) lootN++;
  }
  // 5) fill: the most exposed stretches first (Poisson-like spacing ≈ threshold)
  const cand = [];
  for (let z = -half + 3; z < half - 3; z += 4.5) for (let x = -half + 3; x < half - 3; x += 4.5) cand.push([x + (R() - 0.5) * 3, z + (R() - 0.5) * 3]);
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  for (const th of md.fillSteps) {
    for (const [x, z] of cand) {
      if (w.coverStats.total >= md.budget) break;
      if (openness(x, z) < th) continue;
      place(x, z, md.weights, null, 'field');
    }
  }

  // --- instanced round props
  if (drums.length) {
    const geo = new THREE.CylinderGeometry(0.29, 0.29, 0.9, 14); geo.translate(0, 0.45, 0);
    const mat = ASSETS.drum || (ASSETS.drum = new THREE.MeshStandardMaterial({ map: w.M.metal.map, roughness: 0.55, metalness: 0.45 }));   // shared across rebuilds
    registerSurface(mat, 'metal', { tint: 1.3 });
    const im = new THREE.InstancedMesh(geo, mat, drums.length);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    drums.forEach(([x, y, z, col], i) => { m.makeTranslation(x, y, z); im.setMatrixAt(i, m); im.setColorAt(i, c.set(col)); });
    im.castShadow = im.receiveShadow = true; im.name = 'cover-drums';
    w.objects.add(im);
  }
  if (spools.length) {
    const flange = new THREE.CylinderGeometry(0.85, 0.85, 0.08, 18), core = new THREE.CylinderGeometry(0.6, 0.6, 0.84, 16);
    const fI = new THREE.InstancedMesh(flange, w.M.wood, spools.length * 2), cI = new THREE.InstancedMesh(core, A.cable, spools.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    const e = new THREE.Euler();
    spools.forEach(([x, z, stand, ax], i) => {
      // lying: axis along local z (world z for even q, world x for odd q); standing: axis vertical
      if (stand) e.set(0, 0, 0); else if (ax) e.set(0, 0, Math.PI / 2); else e.set(Math.PI / 2, 0, 0);
      q.setFromEuler(e);
      const y = stand ? 0.5 : 0.85;
      const dir = stand ? [0, 1, 0] : ax ? [1, 0, 0] : [0, 0, 1];
      for (const k of [0, 1]) {
        const o = k ? 0.46 : -0.46;
        p.set(x + dir[0] * o, y + dir[1] * o, z + dir[2] * o); m.compose(p, q, s); fI.setMatrixAt(i * 2 + k, m);
      }
      p.set(x, y, z); m.compose(p, q, s); cI.setMatrixAt(i, m);
    });
    fI.castShadow = cI.castShadow = fI.receiveShadow = true; fI.name = 'cover-spools';
    w.objects.add(fI, cI);
  }
}

/**
 * Candidate hiding spots behind nearby cover props, on the side away from a threat at (tx, tz).
 * Used by bots (src/bots.js seekCover) on top of their random sampling. Returns [{x, z, low}].
 */
export function coverCandidates(w, bx, bz, tx, tz, maxR = 16, out = []) {
  out.length = 0;
  for (const c of w?.cover || []) {
    const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2;
    if (Math.abs(cx - bx) > maxR || Math.abs(cz - bz) > maxR) continue;
    let dx = cx - tx, dz = cz - tz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    // step from the centre along the away-from-threat direction until just outside the footprint
    const hx = (c.x1 - c.x0) / 2, hz = (c.z1 - c.z0) / 2;
    const t = Math.min(Math.abs(dx) > 1e-3 ? hx / Math.abs(dx) : 1e9, Math.abs(dz) > 1e-3 ? hz / Math.abs(dz) : 1e9) + 1.2;   // nav cells within ~0.95 m of a box are blocked
    out.push({ x: cx + dx * t, z: cz + dz * t, low: c.low });
  }
  return out;
}
