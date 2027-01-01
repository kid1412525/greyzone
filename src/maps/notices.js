// ============================================================
// GREYZONE: notices pinned to the walls of the maps — loading steps, menus, tide table, evacuation plan … (drawn as SVG in docs/duet/posters and posters2,
// packed by tools/notices.mjs). One mesh and one picture per map. The walls were measured in the finished rooms (paint, tiles and boards stand out differently).
// ============================================================
import * as THREE from 'three';
import { CELLS } from './notices-cells.js';
import { tavernPapers } from './tavern-paper.js';

// name: [x, y of the middle, z, quarter turns (0 looks to +z, 1 +x, 2 −z, 3 −x), more walls [x, z, turns] …]. The sheet goes to the nearest free piece of that wall.
const AT = {
  outskirts: { loading_steps: [-7, 1.94, 21.846, 2], forklift_check: [-10.2, 1.84, 21.846, 2], duty_table: [23.5, 1.62, 15.114, 0], freight_counter: [-88.5, 2.72, 136.836, 2], jack_work: [107.746, 1.62, 22, 3], hand_flags: [-85.164, 2.72, 131.5, 3, [-88.5, 129.164, 0], [-92.911, 133, 1], [-90.6, 136.836, 2]] },
  facility: { decon_steps: [22, 1.62, -39.623, 2], chemical_storage: [-29.5, 1.62, -36.123, 2], escape_map: [5.886, 1.66, -26, 3, [-5.886, -26, 1]], entry_pass: [-20.114, 1.62, -24, 3], menu: [19.877, 1.62, -25, 3], frostbite: [21.5, 5.82, -36.123, 2] },
  metro: { yearend_sale: [-31.5, 1.80, 43.846, 2], station_map: [-4, -3.38, -10.204, 2], bath_prices: [-73.896, 1.62, 31, 1], hotel_floors: [45.836, 1.62, -36.5, 3], garbage_days: [18.114, 1.62, 33.5, 1] },
  harbor: { tide_table: [-38, 1.62, -71.886, 0], crane_signals: [113.836, 1.62, -47.5, 3], entry_notice: [82, 1.62, -21.886, 0], freezer_rules: [39.771, 1.62, -78.5, 3], auction_times: [-59.871, 1.62, -13, 1], life_jacket: [9, 5.92, 11.129, 0] },
  space: { suit_check: [-2, 1.6, -60.42, 1, [-2, -59.42, 1]], base_map: [-3.516, 1.6, -58, 0, [3.684, -58, 0]], food_prep: [-32.24, 1.5, 2.301, 0, [-34, 3.68, 1]], harvest_guide: [27.983, 1.65, -17, 0], solar_flare: [-59.12, 1.7, 2.3, 0, [-62, 11.48, 1]], reactor_restart: [-18.62, 1.65, 30.3, 0, [-12.42, 30.3, 0]] },
  dam: { turbine_start: [40, -2.85, -77, 0, [40, -53, 2], [25.2, -65, 1], [54.8, -65, 3]],
    meal_times: [-88, 15.65, -43.7, 0, [-92, -40, 1], [-84, -40, 3], [-88, -36.7, 2]], water_level: [-103.85, 41.2, 25, 1, [-92.1, 25, 3], [-100.4, 20.5, 0], [-98, 29.85, 2]] },
};
const LONG = 0.707 / 724;      // metres per pixel of the sheet: 50 × 71 cm

const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]], SHIFT = [0]; for (let k = 1; k <= 9; k++) SHIFT.push(k * 0.45, k * -0.45);
/** Nearest place along the wall where the whole sheet lies on flat wall and nothing hangs or stands in front of it. */
function freeSpot(w, boxes, [x0, y, z0, q0, ...more], W, H) {
  for (const [bx, bz, q] of [[x0, z0, q0], ...more]) {
    const [s, c] = DIR[q], ref = w.phys.raycast(bx + s * 0.3, y, bz + c * 0.3, -s, 0, -c, 0.75), D = ref ? ref.t : 0.33;
    for (const d of SHIFT) {
      const x = bx + c * d, z = bz - s * d, hw = W / 2 + 0.07, hh = H / 2 + 0.05;
      if (![[0, 0], [-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]].every(([u, v]) => { const t = w.phys.raycast(x + s * 0.3 + c * u, y + v, z + c * 0.3 - s * u, -s, 0, -c, 0.75); return t && Math.abs(t.t - D) < 0.02; })) continue;
      const ex = Math.abs(c) * hw, ez = Math.abs(s) * hw, x1 = x - ex + Math.min(0, s) * 0.45 - 0.02 * Math.abs(s), x2 = x + ex + Math.max(0, s) * 0.45 + 0.02 * Math.abs(s), z1 = z - ez + Math.min(0, c) * 0.45 - 0.02 * Math.abs(c), z2 = z + ez + Math.max(0, c) * 0.45 + 0.02 * Math.abs(c);
      if (boxes.some((b) => b.max.x > x1 && b.min.x < x2 && b.max.z > z1 && b.min.z < z2 && b.max.y > y - hh && b.min.y < y + hh)) continue;
      if (w.loot.some((l) => l.x > x1 - 0.4 && l.x < x2 + 0.4 && l.z > z1 - 0.4 && l.z < z2 + 0.4 && (l.y || 0) < y && (l.y || 0) + (l.hang ? 1.85 : /filing|safe|locker/.test(l.type) ? 1.4 : 0.7) > y - hh)) continue;
      return [x, z, q];
    }
  }
  return null;
}

export function notices(w) {
  const at = AT[w.mapId], C = CELLS[w.mapId]; if (!at || !w.props || (!w.props.on && !w.ownLight)) return;
  const boxes = w.props.items.filter((it) => it.q && !/^(fir|bush|weed|snag|track|towerroof|tent)/.test(it.model || '')).map((it) => it.q.lods[0].boundingBox.clone().applyMatrix4(it.m));
  const P = [], U = [], I = [], NX = 4, NY = 6;
  for (const [name, place] of Object.entries(at)) {
    const cell = C.at[name], spot = cell && freeSpot(w, boxes, place, cell[2] * LONG, cell[3] * LONG); if (!spot) { console.info('[notices] no free wall for', name); continue; }
    const [x, z, q] = spot, y = place[1]; (w.noticeAt ||= []).push([name, x, y, z, q]);
    const s = [0, 1, 0, -1][q], c = [1, 0, -1, 0][q];                                        // out of the wall: (s, c); to the right on the sheet: (c, −s)
    const [cx, cy, cw, ch] = cell, W = cw * LONG, H = ch * LONG, o = P.length / 3, h = w.hash(x * 1.7, z * 0.9), tilt = (h - 0.5) * 0.03, lift = [w.hash(x, 3), w.hash(z, 5)].map((k) => (k > 0.45 ? 0.006 + 0.016 * k : 0.001));   // nobody pins a sheet quite straight; loose lower corners curl
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const a = i / NX, b = j / NY, u = (a - 0.5) * W, v = (b - 0.5) * H, k0 = Math.max(0, 1 - b * 3.2 - a * 1.6), k1 = Math.max(0, 1 - b * 3.2 - (1 - a) * 1.6), out = 0.001 + 0.0025 * Math.sin(a * Math.PI) * Math.sin(b * Math.PI) + lift[0] * k0 * k0 + lift[1] * k1 * k1, uu = u - v * tilt, vv = v + u * tilt;
      P.push(x + c * uu + s * out, y + vv, z - s * uu + c * out); U.push((cx + 1 + a * (cw - 2)) / C.w, 1 - (cy + 1 + (1 - b) * (ch - 2)) / C.h);
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const p = o + j * (NX + 1) + i; I.push(p, p + 1, p + NX + 2, p, p + NX + 2, p + NX + 1); }
  }
  if (w.mapId === 'metro') tavernPapers(w, freeSpot, boxes);
  if (!I.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const t = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'textures/notices/' + w.mapId + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.82, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); m.receiveShadow = true; m.name = 'notices'; w.objects.add(m);
}
