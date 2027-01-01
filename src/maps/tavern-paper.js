// ============================================================
// GREYZONE: the papers in 酒処 かすみ (旧市街, 北の路地): 24 menu strips in three rows of eight, the menu sheet on the wall, the blackboard with the last evening's dishes.
// Drawn as SVG in docs/duet/tavern, packed by tools/tavern-paper.mjs. One mesh, one picture. Called at the end of notices.js, once it is known what hangs where. Off in 画質「低」 and on phones.
// ============================================================
import * as THREE from 'three';

const AW = 1536, AH = 1792, SW = 0.11, SH = 0.44, NC = { collide: false };
// rows: [x, y of the upper edge, z] of the middle, direction the row runs [dx, dz], out of the wall [nx, nz], first strip
const ROWS = [[32.95, 2.927, -59.513, 1, 0, 0, 1, 0], [35.00, 2.927, -59.513, 1, 0, 0, 1, 8], [37.806, 2.09, -58.85, 0, 1, -1, 0, 16]];

/** The rail of the row on the wall (the two rows over the bar hang from the beam's own rail). While the map is built. */
export function tavernRail(w) { w.B(37.806, 2.062, -59.86, 37.824, 2.094, -57.84, 'board', { ...NC, color: '#6a4a2a', surface: 'wood' }); }

export function tavernPapers(w, freeSpot, boxes) {
  if (!w.props?.on || !w.props.has('backbar')) return; const P = [], N = [], U = [], I = [];
  /** f(a, b) → [along, up, out]: a sheet hanging at (x, y, z), both sides; torn: its back shows the same outline */
  const sheet = ([x, y, z], [dx, dz], [nx, nz], [cx, cy, cw, ch], n, f, back = true, torn = false) => { for (const side of back ? [1, -1] : [1]) { const o = P.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= 2; i++) { const a = i / 2, b = j / n, [u, v, q] = f(a, b), k = q + side * 0.0003, plain = side < 0 && !torn; P.push(x + dx * u + nx * k, y + v, z + dz * u + nz * k); N.push(nx * side, 0, nz * side); U.push((cx + (plain ? 8 + a * 4 : 1.5 + a * (cw - 3))) / AW, 1 - (cy + (plain ? 24 + b * 6 : 1.5 + b * (ch - 3))) / AH); }
    for (let j = 0; j < n; j++) for (let i = 0; i < 2; i++) { const p = o + j * 3 + i, L = [p, p + 3, p + 1, p + 1, p + 3, p + 4]; I.push(...(side > 0 ? L : [L[0], L[2], L[1], L[3], L[5], L[4]])); } } };
  for (const [x, y, z, dx, dz, nx, nz, n0] of ROWS) for (let i = 0; i < 8; i++) {
    const n = n0 + i, h = (k) => w.hash(n * 1.37, k, 19), along = (i - 3.5) * 0.225 + (h(1) - 0.5) * 0.03, tilt = (h(2) - 0.5) * 0.05, curl = 0.004 + 0.020 * h(3) ** 2;
    sheet([x + dx * along, y, z + dz * along], [dx, dz], [nx, nz], [(n % 12) * 128, (n / 12 | 0) * 512, 128, 512], 6, (a, b) => { const u = (a - 0.5) * SW, v = -b * SH; return [u - v * tilt, v + u * tilt, 0.002 + curl * b * b + 0.0025 * Math.sin(a * Math.PI) * b]; }, true, n === 17 || n === 21);
  }
  { const W = 0.60, H = 0.80, s = freeSpot(w, boxes, [29.554, 1.60, -57, 1, [29.554, -58, 1], [29.554, -55.5, 1]], W, H); if (s) { const [x, z, q] = s, [nx, nz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][q]; (w.noticeAt ||= []).push(['shinagaki', x, 1.60, z, q]); sheet([x, 2.0, z], [nz, -nx], [nx, nz], [0, 1024, 576, 768], 6, (a, b) => [(a - 0.5) * W, -b * H, 0.002 + 0.004 * Math.sin(a * Math.PI) * b + 0.010 * Math.max(0, b * 1.6 + a - 1.7) ** 2], false); } else console.info('[tavern] no free wall for the menu sheet'); }
  sheet([28.178 + 0.0155, 1.15 + 0.846, -60.6], [0, -1], [1, 0], [576, 1024, 512, 768], 1, (a, b) => [(a - 0.5) * 0.552, -b * 0.812, 0], false);      // in the frame of the blackboard
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const t = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'textures/tavern/papers.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, color: new THREE.Color(1.5, 1.5, 1.5), roughness: 0.9, alphaTest: 0.5 })); m.castShadow = m.receiveShadow = true; m.name = 'tavern papers'; w.objects.add(m);
}
