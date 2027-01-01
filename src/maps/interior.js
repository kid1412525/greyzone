// ============================================================
// GREYZONE — interior finish (部屋ごとの内装).
//
// A room (an entry of World.rooms) may name a style: `style: 'office'`. The style decides its wall finish, floor, ceiling,
// lamps (src/indoor-lights.js) and what hangs on its walls, so no two kinds of room look alike. Rooms without a style
// keep the plain two-tone paint. Looks only: nothing here has a collider, choices come from World.hash (position).
//
//   wall   dado = two-tone paint · plain · board = boarded wainscot + plaster · tile = tiled wainscot + paint ·
//          wbrick = painted brick · lime = whitewash up to 1.5 m · raw = bare wall · (sheet-metal walls always get girts)
//   floor  [material, colour] of World.M (used by World.shell / K.shell, or laid as a thin sheet: room.sheet = [[x0,z0,x1,z1]…])
//   lampAt  [[dx, dz, height, dead], …] from the corner of the room: lamps hung where the light was wanted instead of on a grid
//   ceil   suspended ceiling (60 cm panels) wherever there is a slab above                lamp   see indoor-lights.js
//   hang   things for the walls, best place first come; run: pipes / cabletray under the ceiling
// ============================================================
import { propBox } from '../prop-models.js';
import { placeLoot, restShift } from './loot-fix.js';
import { ALL_DOCS } from '../story/story-data.js';   // papers of the story lie on some desks: nothing goes on top of them

const OFFICE = ['bookshelf*2', 'wboard', 'wallshelf', 'hooks', 'clock', 'calendar', 'board', 'deadplant', 'poster_b', 'poster_a'], SHED = ['hydrant', 'mapboard', 'cartonflat', 'dboard', 'brooms', 'hooks', 'poster_a', 'cartonflat', 'poster_d', 'clock', 'hose', 'poster_a'];
export const STYLES = {
  // 霧ヶ崎旧市街
  washitsu: { wall: ['lime', '#b4a88c'], floor: ['board', '#83694a'], soffit: ['board', '#a48c6a'], lamp: 'pendant', blind: 'curtain', hang: ['calendar', 'clock', 'hooks', 'wallshelf', 'cartonflat'] }, temple: { wall: ['board', '#6a4a30', '#a89878'], floor: ['board', '#7a5c40'], soffit: ['board', '#6e5438'], lamp: 'pendant', hang: ['calendar', 'clock'] },
  izakaya: { wall: ['board', '#4c301c', '#a4865a'], floor: ['quarry', '#6e4a3a'], soffit: ['board', '#6a5644'], lamp: 'pendant', lampAt: [[4.05, 4.05, 1.93], [5.40, 4.05, 1.95], [6.75, 4.05, 1.93], [8.25, 8.85, 1.90], [2.95, 7.8, 1.95]], blind: 'curtain', hang: ['clock', 'calendar', 'poster_c', 'flyer'] }, hotel: { wall: ['board', '#7a5a40', '#c8b48e'], floor: ['carpet', '#74463c'], ceil: 1, lamp: 'panel', blind: 'curtain', hang: ['hydrant', 'clock', 'deadplant', 'poster_c', 'hooks', 'deadplant'] },
  arcade: { wall: ['dado', '#3d3a45', '#77737a', '#26242b'], floor: ['carpet', '#4a474c'], ceil: 1, lamp: 'panel', hang: ['poster_c', 'cooler', 'poster_e', 'hydrant', 'clock', 'poster_b', 'cartonflat', 'flyer', 'flyer'] }, market: { floor: ['slab', '#b0aa9c'], lamp: 'pendant', hang: ['hydrant', 'dboard', 'cartonflat', 'hose', 'brooms', 'clock', 'cartonflat', 'poster_e', 'board'], run: ['pipes', 4.4] },
  bath: { wall: ['tile', '#c2d2d2', '#d8d2c0', '#2c5a72'], floor: ['slab', '#b4b8b2'], soffit: ['board', '#a89878'], lamp: 'pendant', hang: ['clock', 'poster_c', 'hooks', 'calendar', 'poster_e', 'brooms'] },
  // halls (steel sheds)
  // 天ノ岬射場: the high bay (its lamps hang on the cranes, not on a ceiling forty metres up) and the firing room
  ln_foyer: { wall: ['board', '#7d6244', '#cfc8b6'], floor: ['ln_vinyl', '#a39c8b'], ceil: 1, lamp: 'panel', blind: 'blind', hang: ['mapboard', 'deadplant', 'board', 'clock', 'poster_c', 'hydrant', 'cooler', 'deadplant', 'flyer', 'flyer'] }, ln_canteen: { wall: ['tile', '#cdcfc4', '#d2c7a8', '#8a5a34'], floor: ['ln_vinyl', '#94896f'], ceil: 1, lamp: 'panel', blind: 'curtain', hang: ['kitchen', 'cooler', 'board', 'clock', 'calendar', 'brooms', 'poster_e', 'cartonflat', 'flyer'] },
  ln_server: { wall: ['plain', '#b6bcbd', 0, '#30383d'], floor: ['ln_webs', '#6f7d84'], ceil: 1, lamp: 'panel', hang: ['dboard'], run: ['cabletray', 2.5] }, highbay: { lamp: 'bay', lampAt: [], hang: [] }, firing: { wall: ['dado', '#6f8088', '#c8c8bc', '#333f46'], floor: ['ln_vinyl', '#858a86'], ceil: 1, lamp: 'panel', hang: ['mapboard', 'wboard', 'clock', 'dboard', 'cooler', 'bookshelf*2', 'hydrant', 'poster_d'] },
  hall: { lamp: 'bay', hang: SHED, run: ['cabletray', 4.95], duct: 6.3 }, shed: { lamp: 'strip', hang: ['hydrant', 'dboard', 'cartonflat', 'poster_a', 'brooms', 'board', 'hooks', 'poster_d', 'cartonflat'], run: ['pipes', 4.45] }, goods: { lamp: 'bay', hang: ['board', 'poster_e', 'cartonflat', 'dboard', 'brooms', 'hose', 'poster_a', 'clock', 'cartonflat'], run: ['cabletray', 4.6] },
  // offices
  site: { wall: ['dado', '#8b9690', '#cdc9bb', '#59625e'], floor: ['vinyl', '#8f958a'], ceil: 1, lamp: 'panel', blind: 'blind', hang: OFFICE },
  break: { wall: ['board', '#b08a60', '#d3c8ae'], floor: ['vinyl', '#a48d6e'], soffit: ['paint', '#bdb6a2'], lamp: 'batten', blind: 'curtain', fan: 1, hang: ['kitchen', 'cooler', 'calendar', 'hooks', 'board', 'clock', 'boots', 'wallshelf', 'poster_d'] },
  lobby: { wall: ['dado', '#7b9182', '#d2cdbd', '#3f4f46'], floor: ['vinyl', '#aaa594'], ceil: 1, lamp: 'panel', blind: 'blind', hang: ['mapboard', 'deadplant', 'poster_c', 'cooler', 'board', 'hydrant', 'clock', 'deadplant', 'flyer', 'flyer'] },
  office: { wall: ['dado', '#8594a0', '#cfcdc4', '#4b5661'], floor: ['vinyl', '#8f9290'], ceil: 1, lamp: 'panel', blind: 'blind', hang: ['bookshelf*3', 'wboard', 'hooks', 'wallshelf', 'clock', 'calendar', 'board', 'deadplant', 'poster_b'] },
  files: { wall: ['wbrick', '#c9c2ae'], floor: ['vinyl', '#8d8069'], ceil: 1, lamp: 'panel', blind: 'blind', hang: ['bookshelf*4', 'bookshelf*3', 'bookshelf*3', 'clock', 'board', 'cartonflat', 'poster_d', 'calendar'] },
  open: { wall: ['plain', '#c9cbc6', 0, '#3f464c'], floor: ['carpet', '#6b6d6c'], ceil: 1, lamp: 'panel', blind: 'blind', hang: ['wboard', 'bookshelf*3', 'deadplant', 'wboard', 'bookshelf*2', 'cooler', 'clock', 'calendar', 'hooks', 'board', 'poster_b', 'mapboard', 'deadplant'] },
  chief: { wall: ['board', '#8a5f3a', '#c9bc9c'], floor: ['carpet', '#676252'], ceil: 1, lamp: 'panel', blind: 'curtain', hang: ['mapboard', 'bookshelf*2', 'deadplant', 'clock', 'calendar', 'hooks'] },
  meeting: { wall: ['plain', '#b9ad92', 0, '#4e4636'], floor: ['carpet', '#76705f'], ceil: 1, lamp: 'panel', blind: 'blind', hang: ['wboard', 'mapboard', 'deadplant', 'bookshelf', 'clock'] },
  shop: { wall: ['tile', '#c3cbc6', '#d6d0bd', '#2f5d56'], floor: ['vinylcheck', '#a8a698'], ceil: 1, lamp: 'panel', hang: ['poster_c', 'cooler', 'calendar', 'clock', 'brooms', 'cartonflat', 'flyer', 'flyer'] },
  // station
  waiting: { wall: ['board', '#6f8a6a', '#d3cbb2'], floor: ['board', '#8c7353'], soffit: ['board', '#beb8a4'], lamp: 'pendant', blind: 'curtain', fan: 1, hang: ['poster_e', 'clock', 'board', 'poster_c', 'mapboard', 'deadplant', 'flyer'] },
  parcels: { wall: ['dado', '#93734f', '#c7bb9d', '#4d3a28'], floor: ['board', '#806845'], soffit: ['board', '#a3977e'], lamp: 'pendant', blind: 'blind', hang: ['bookshelf*2', 'board', 'wallshelf', 'brooms', 'calendar', 'cartonflat', 'keybox', 'poster_e', 'clock'] },
  relayroom: { wall: ['raw'], floor: ['slab'], lamp: 'cage', hang: ['dboard', 'keybox', 'brooms'], run: ['cabletray', 2.36] }, signal: { floor: ['board', '#94795a'], soffit: ['board', '#a8a28e'], lamp: 'pendant', hang: ['wallshelf', 'clock', 'hooks'] },
  // plain stores and workshops
  unit_a: { wall: ['lime', '#c8c4b6'], floor: ['slab'], soffit: ['paint', '#a5a294'], lamp: 'cage', hang: ['wallshelf', 'poster_c', 'hooks', 'dboard', 'flyer'] }, unit_b: { wall: ['raw'], floor: ['slab'], lamp: 'cage', hang: ['cartonflat', 'dboard', 'brooms', 'cartonflat'], run: ['pipes', 2.9] },
  unit_c: { wall: ['dado', '#5f7583', '#b9b6aa', '#333f48'], floor: ['slab'], lamp: 'strip', hang: ['hooks', 'hose', 'dboard', 'keybox', 'brooms', 'poster_a', 'calendar'] },
  garage_a: { wall: ['wbrick', '#cfcabb'], floor: ['slab'], soffit: ['paint', '#9b9a90'], lamp: 'batten', hang: ['brooms', 'hose', 'dboard', 'calendar', 'poster_a'] }, garage_b: { wall: ['raw'], floor: ['slab'], lamp: 'cage', hang: ['wallshelf', 'keybox', 'cartonflat', 'dboard'], run: ['pipes', 3.0] },
  garage_c: { wall: ['dado', '#7f8a70', '#bdb8a6', '#4c5442'], floor: ['slab'], lamp: 'batten', hang: ['hooks', 'brooms', 'dboard', 'poster_d', 'clock'] }, garage_d: { wall: ['lime', '#b9c0bd'], floor: ['slab'], soffit: ['paint', '#a3a8a4'], lamp: 'cage', hang: ['hose', 'wallshelf', 'calendar', 'dboard'] },
  pumphouse: { wall: ['tile', '#9fb3a8', '#c4c6b6', '#3d5347'], floor: ['floor'], soffit: ['paint', '#9aa198'], lamp: 'cage', hang: ['dboard', 'hose', 'boots', 'poster_d'], run: ['pipes', 2.55] },
  // research station: washable walls, institutional colours, bare plant rooms
  ward: { wall: ['dado', '#7f9a90', '#cfd0c6', '#3e5650'], floor: ['webs', '#7f9187'], ceil: 1, lamp: 'panel', hang: ['hydrant', 'poster_d', 'board', 'cartonflat', 'clock', 'poster_c', 'brooms', 'flyer'] },
  guard: { wall: ['dado', '#6d7c8a', '#c9c9bf', '#38434e'], floor: ['vinyl', '#858880'], ceil: 1, lamp: 'panel', blind: 'blind', hang: ['keybox', 'mapboard', 'wboard', 'hooks', 'clock', 'dboard', 'bookshelf*2', 'boots', 'calendar', 'poster_c'] },
  foyer: { wall: ['board', '#7d6244', '#cfc8b6'], floor: ['vinylcheck', '#a19f94'], ceil: 1, lamp: 'panel', blind: 'blind', hang: ['mapboard', 'deadplant', 'board', 'clock', 'poster_c', 'hydrant', 'cooler', 'deadplant', 'flyer', 'flyer'] },
  canteen: { wall: ['tile', '#cdcfc4', '#d2c7a8', '#8a5a34'], floor: ['vinylcheck', '#a89f88'], ceil: 1, lamp: 'panel', blind: 'curtain', hang: ['kitchen', 'cooler', 'board', 'clock', 'calendar', 'brooms', 'poster_e', 'cartonflat', 'flyer'] },
  lab: { wall: ['tile', '#c6d0cc', '#d3d5cc', '#5a6462'], floor: ['webs', '#93a09c'], ceil: 1, lamp: 'panel', blind: 'blind', hang: ['wboard', 'wallshelf*2', 'poster_d', 'clock', 'hooks', 'bookshelf*2', 'hydrant', 'wallshelf*2', 'board', 'dboard', 'calendar'] },
  clinic: { wall: ['tile', '#bccfc6', '#d6d5c8', '#54786a'], floor: ['webs', '#9aa58f'], ceil: 1, lamp: 'panel', blind: 'curtain', hang: ['wallshelf*2', 'poster_d', 'clock', 'board', 'hooks', 'poster_c', 'calendar', 'cartonflat', 'bookshelf'] },
  stock: { wall: ['raw'], floor: ['slab'], lamp: 'cage', hang: ['dboard', 'cartonflat', 'brooms', 'wallshelf', 'hooks', 'cartonflat', 'poster_a'], run: ['pipes', 3.2] },
  bunk: { wall: ['lime', '#8b957c'], floor: ['vinyl', '#8c8673'], ceil: 1, lamp: 'batten', blind: 'curtain', hang: ['hooks', 'boots', 'wallshelf', 'poster_e', 'clock', 'calendar', 'hooks', 'flyer'] },
  carpark: { wall: ['raw'], lamp: 'strip', hang: ['hydrant', 'dboard', 'hose', 'poster_d'], run: ['pipes', 3.25], duct: 3.0 }, plant: { wall: ['lime', '#8d958c'], lamp: 'cage', hang: ['dboard', 'hose', 'poster_d', 'boots', 'dboard', 'keybox', 'hydrant'], run: ['pipes', 3.0], duct: 2.9 }, cellar: { wall: ['raw'], lamp: 'cage', hang: ['dboard', 'cartonflat', 'brooms', 'hydrant'], run: ['cabletray', 3.2] },
  // insulated panels of the cold store
  cold: { wall: ['cold', '#aab3b2', '#7d8685'], floor: ['slab', '#8b9190'], soffit: ['paint', '#a3abaa'], lamp: 'strip', hang: ['brooms', 'hose', 'dboard', 'poster_d', 'clock', 'board'] },
  // guard posts, army, technical
  booth: { wall: ['dado', '#5a7288', '#cdccc2', '#2f3f4e'], floor: ['vinyl', '#80827c'], ceil: 1, lamp: 'batten', hang: ['wallshelf', 'poster_c', 'mapboard', 'calendar', 'keybox'] },
  bunker: { wall: ['lime', '#7c8468'], floor: ['slab'], soffit: ['paint', '#8c8d7c'], lamp: 'cage', hang: ['mapboard', 'wboard', 'dboard', 'clock'], run: ['cabletray', 2.34] },
  relay: { wall: ['plain', '#9aa5a3', 0, '#39403f'], floor: ['vinyl', '#6f7f80'], ceil: 1, lamp: 'panel', hang: ['wallshelf', 'dboard', 'wboard', 'bookshelf', 'clock', 'poster_d'], run: ['cabletray', 2.5] },
  armory: { wall: ['lime', '#6d7558'], floor: ['slab'], soffit: ['paint', '#83866f'], lamp: 'cage', hang: ['dboard'] }, vault: { wall: ['plain', '#a9aeb0', 0, '#2d3338'], floor: ['vinyl', '#5f666b'], lamp: 'panel', hang: ['clock', 'keybox'] }, server: { wall: ['plain', '#b6bcbd', 0, '#30383d'], floor: ['webs', '#6f7d84'], ceil: 1, lamp: 'panel', hang: ['dboard'], run: ['cabletray', 2.5] },
};
export const styleOf = (r) => STYLES[r?.style] || null;
/** Floor of a style for the shells: [material, options] or null (low quality keeps the old floor). */
export function floorOf(w, style) { const f = w.props.on && STYLES[style]?.floor; return f ? [f[0], f[1] ? { color: f[1] } : {}] : null; }

const DADO = [['#7c897c', '#c3bfb1', '#46524a'], ['#7b858e', '#bfbeb6', '#434b54'], ['#94886d', '#c8c1ad', '#5c523e'], ['#6f8088', '#bcc1c0', '#3c4a52'], ['#8b7f74', '#c4bbb0', '#544a42']];
// width, height, bottom edge above the floor, how far it stands out, near a door?
const SHELF = [0.44, 0.92, 1.42, 1.90];   // shelves of the steel rack (model "shelf")
const ITEM = {
  board: [1.2, 0.9, 1.02, 0.03], wboard: [1.5, 0.9, 1.02, 0.08], mapboard: [1.3, 1.0, 1.0, 0.03], clock: [0.33, 0.33, 2.12, 0.05], calendar: [0.3, 0.5, 1.35, 0.02], hydrant: [0.75, 1.2, 0.3, 0.2, 1], dboard: [0.56, 0.8, 1.2, 0.17, 1], keybox: [0.36, 0.44, 1.35, 0.09, 1],
  poster_a: [0.5, 0.72, 1.2, 0.01], poster_b: [0.5, 0.72, 1.2, 0.01], poster_c: [0.5, 0.72, 1.2, 0.01, 1], poster_d: [0.5, 0.72, 1.2, 0.01, 1], poster_e: [0.5, 0.72, 1.2, 0.01, 1], flyer: [0.21, 0.3, 1.38, 0.01], lightswitch: [0.09, 0.2, 1.16, 0.04, 1], extinguisher: [0.2, 0.6, 0, 0.2, 1],
  // standing on the floor or fixed low, 0.3 m deep at most: the player (radius 0.32) cannot get into them, so they need no collider
  bookshelf: [0.92, 2.1, 0, 0.3], wallshelf: [0.92, 0.52, 1.42, 0.28], hooks: [1.26, 0.9, 0.9, 0.17], deadplant: [0.62, 1.15, 0, 0.3, 0, 0.17], cooler: [0.38, 1.32, 0, 0.3], brooms: [1.0, 1.45, 0, 0.27], hose: [0.52, 0.58, 1.0, 0.26], cartonflat: [0.98, 0.82, 0, 0.27], kitchen: [0.97, 1.24, 0, 0.31], boots: [0.84, 0.4, 0, 0.3],
};
/** Models of an item (bookshelves: full or ransacked). */
const VAR = { bookshelf: ['bookshelf_a', 'bookshelf_a', 'bookshelf_b'] };

// What was left behind when the place was given up: along the walls (low, or right against the wall, so nothing needs a collider) and
// flat on the floor (no luggage: that belongs to the queue at 北検問所 and the taxi rank). [styles, things, decals]. 旧第七 has its own list (src/maps/outskirts-story.js).
const LEFT = [
  [/^(office|open|chief|files|relay|relayroom|guard|server|meeting|foyer|booth|signal|vault)$/, ['files', 'boxes_open', 'papers', 'foldchair', 'cartonflat', 'files', 'litter', 'trashbag'], ['papers_a', 'papers_b', 'papers_b', 'cards']],
  [/^(ward|clinic|lab|bath)$/, ['blankets', 'trashbag', 'boxes_open', 'litter', 'waterpack', 'cartonflat', 'foldchair', 'blankets'], ['papers_b', 'glass', 'cards', 'papers_a']],
  [/^(bunk|hotel|washitsu|waiting|lobby|temple)$/, ['futon', 'cartonflat', 'blankets', 'trashbag', 'waterpack', 'papers', 'litter', 'boots', 'files'], ['papers_b', 'cards']],
  [/^cold$/, ['pcrate', 'boxes_open', 'cables', 'pcrate'], ['mud']],
  [/^(canteen|izakaya|shop|market|arcade|goods)$/, ['trashbag', 'boxes_open', 'pcrate', 'litter', 'trashbag', 'waterpack', 'foldchair', 'boxes_open'], ['cards', 'papers_b', 'glass', 'cards']],
];
const LEFT_STORE = ['boxes_open', 'cables', 'litter', 'pcrate', 'boxes_open', 'planks', 'trashbag'], FLAT_STORE = ['cards', 'mud', 'papers_b', 'cards'];

/** T: helpers of trim.js { on, at, P, pieces, roomAt, nc }. */
export function interior(w, rooms, T) {
  const { on, at, P, pieces, nc } = T, phys = w.phys, faces = new Map(), has = (n) => w.props.has(VAR[n]?.[0] || n), tr = w.traces;
  /** Height of the floor one sees. */
  const floorY = (r, x, z) => (r.y0 < 0.3 && tr?.on ? tr.ground(x, z) : r.base != null ? r.y0 + r.base + 0.008 : r.sheet ? r.y0 + 0.008 : r.y0 + 0.042);

  // ---------------------------------------------------------------- floors laid on raw slabs, suspended ceilings
  for (const r of rooms) {
    const S = styleOf(r); if (!S || !w.props.on) continue;
    if (r.sheet && S.floor) for (const [x0, z0, x1, z1] of r.sheet) w.B(x0, r.y0 + (r.base || 0) + 0.001, z0, x1, r.y0 + (r.base || 0) + 0.008, z1, S.floor[0], { ...nc, ...(S.floor[1] ? { color: S.floor[1] } : {}) });
    if (!S.ceil && !S.soffit) continue;
    const y = S.ceil ? r.y0 + r.h - (r.h > 3.15 ? 0.3 : 0.045) : r.y0 + r.h - 0.014, G = 0.6, i0 = Math.floor(r.x0 / G), i1 = Math.ceil(r.x1 / G), rows = []; if (S.ceil) r.ceilY = y;
    for (let j = Math.floor(r.z0 / G); j < Math.ceil(r.z1 / G); j++) {
      const z = Math.min(r.z1 - 0.05, Math.max(r.z0 + 0.05, (j + 0.5) * G)); let s = null;
      for (let i = i0; i <= i1; i++) { const x = (i + 0.5) * G, ok = i < i1 && !!phys.raycast(Math.min(r.x1 - 0.05, Math.max(r.x0 + 0.05, x)), r.y0 + r.h - 0.35, z, 0, 1, 0, 0.8); if (ok && s == null) s = i; if (!ok && s != null) { rows.push([s, i, j, j + 1]); s = null; } }
    }
    const out = []; for (const q of rows) { const p = out.find((o) => o[0] === q[0] && o[1] === q[1] && o[3] === q[2]); if (p) p[3] = q[3]; else out.push(q); }
    const X = (i) => Math.min(r.x1, Math.max(r.x0, i * G)), Z = (j) => Math.min(r.z1, Math.max(r.z0, j * G)), cov = (x, z) => out.some((o) => x > o[0] * G && x < o[1] * G && z > o[2] * G && z < o[3] * G), f = { color: '#a9a69c', ...nc }, top = r.y0 + r.h;
    for (const o of out) {
      w.B(X(o[0]), y, Z(o[2]), X(o[1]), y + 0.012, Z(o[3]), S.ceil ? (w.M.ln_ceil ? 'ln_ceil' : 'ceil') : S.soffit[0], { ...nc, color: S.ceil ? '#cfccc2' : S.soffit[1], ...(S.ceil || S.soffit[0] !== 'paint' ? {} : { uvs: 0.33 }) }); if (!S.ceil) continue;
      // the edge of the ceiling around a stairwell
      for (let i = o[0]; i < o[1]; i++) for (const [j, d] of [[o[2], -1], [o[3], 1]]) { const z = j * G; if (z > r.z0 + 0.3 && z < r.z1 - 0.3 && !cov((i + 0.5) * G, z + d * 0.3)) w.B(X(i), y - 0.02, z - 0.012, X(i + 1), top, z + 0.012, 'paint', f); }
      for (let j = o[2]; j < o[3]; j++) for (const [i, d] of [[o[0], -1], [o[1], 1]]) { const x = i * G; if (x > r.x0 + 0.3 && x < r.x1 - 0.3 && !cov(x + d * 0.3, (j + 0.5) * G)) w.B(x - 0.012, y - 0.02, Z(j), x + 0.012, top, Z(j + 1), 'paint', f); }
    }
  }

  // ---------------------------------------------------------------- wall finishes
  function inside(W, out, r) {
    const T2 = W.t / 2, lo = W.axis === 'x' ? r.x0 : r.z0, hi = W.axis === 'x' ? r.x1 : r.z1, a0 = Math.max(W.a0, lo), a1 = Math.min(W.a1, hi), S = styleOf(r);
    if (a1 - a0 < 0.4) return;
    if (!faces.has(r)) faces.set(r, []);
    let cur = a0; for (const q of [...W.ops, { a: a1, b: a1, y0: W.y0, y1: 0 }]) { if (q.b <= a0 || q.a > a1) continue; if (Math.min(q.a, a1) - cur > 0.3) faces.get(r).push({ W, out, p: cur, q: Math.min(q.a, a1), dl: cur > a0 + 0.01, dr: q.a < a1 - 0.01, used: [] }); cur = Math.max(cur, q.b); }
    if (S?.wall?.[0] === 'cold') {                                              // sandwich panels 1.15 m wide: tongue joints, a kick rail for the hand trucks, a cove at the foot
      const [, c0, c2] = S.wall, Y = W.y0, g = P('#8a8f8e'), D = 0.075;
      pieces(W, a0, a1, (p, q, ya, yb) => { if (q - p < 0.02) return; for (let a = Math.floor(p / 1.15) * 1.15; a < q; a += 1.15) { if (a > p + 0.03 && a < q - 0.03) on(W, out, a - 0.022, a + 0.022, ya, yb, T2, T2 + D + 0.008, 'paint', P('#878f8e')); } on(W, out, p, q, ya, yb, T2, T2 + D, 'paint', P(c0, { uvs: 0.33 }));
        if (ya <= Y + 0.01) { on(W, out, p, q, ya, ya + 0.16, T2, T2 + D + 0.03, 'paint', P(c2)); if (yb > Y + 0.7) on(W, out, p, q, Y + 0.52, Y + 0.68, T2, T2 + D + 0.028, 'paint', g); } });
      return;
    }
    if (/^(metal|container|mcorr|hb_corr)$/.test(W.mat)) {                      // sheet walls: girts and posts behind the cladding
      if (W.mat === 'container' && !S) return;
      const g = P('#565b58'), y0 = W.y0 + (W.mat === 'container' ? 1.45 : 1.35);
      pieces(W, a0, a1, (p, q, ya, yb) => { if (q - p < 0.2) return; for (let y = y0; y < W.y0 + W.h - 0.2; y += 1.35) if (y > ya && y + 0.09 < yb) on(W, out, p, q, y, y + 0.09, T2, T2 + 0.055, 'paint', g); });
      for (let a = a0 + 0.1; a < a1; a += 4.2) if (!W.ops.some((q) => a > q.a - 0.2 && a < q.b + 0.2)) on(W, out, a, a + 0.12, W.y0, W.y0 + W.h, T2, T2 + 0.10, 'paint', g);
      return;
    }
    if ((W.mat === 'paint' || W.mat === 'wallp') && !S) return;
    const F = S?.wall || (S ? null : ['dado', ...DADO[Math.floor(w.hash(r.x0 * 1.7 + r.y0 * 9.1, r.z0) * DADO.length)]]); if (!F) return;
    const [kind, c0, c1, c2] = F, u = { uvs: 0.33 }, Y = W.y0, rail = { dado: 1.12, board: 1.18, tile: 1.5, lime: 1.55 }[kind] ?? 0;
    pieces(W, a0, a1, (p, q, ya, yb) => {
      if (q - p < 0.02) return; const lo_ = (m, o, d) => on(W, out, p, q, ya, Math.min(yb, Y + rail), T2, T2 + d, m, o), up = (m, o) => on(W, out, p, q, Math.max(ya, Y + rail), yb, T2, T2 + 0.010, m, o), cross = ya < Y + rail && yb > Y + rail, foot = ya <= Y + 0.01;
      const line = (y0, y1, d, m, o) => { if (cross) on(W, out, p, q, Y + rail + y0, Y + rail + y1, T2, T2 + d, m, o); }, skirt = (h, d, m, o) => { if (foot) on(W, out, p, q, ya, ya + h, T2, T2 + d, m, o); };
      if (kind === 'dado') { lo_('paint', P(c0, u), 0.010); up('paint', P(c1, u)); line(-0.02, 0.02, 0.020, 'paint', P(c2)); skirt(0.11, 0.022, 'paint', P('#3a3c3e')); }
      else if (kind === 'plain') { on(W, out, p, q, ya, yb, T2, T2 + 0.010, 'paint', P(c0, u)); skirt(0.10, 0.018, 'paint', P(c2)); }
      else if (kind === 'board') { lo_('board', P(c0), 0.020); up('paint', P(c1, u)); line(-0.01, 0.045, 0.045, 'board', P(c0)); line(-0.045, -0.01, 0.030, 'board', P(c0)); skirt(0.14, 0.032, 'board', P(c0)); }
      else if (kind === 'tile') { lo_('wtile', P(c0), 0.014); up('paint', P(c1, u)); line(-0.075, 0.0, 0.019, 'wtile', P(c2)); skirt(0.10, 0.022, 'wtile', P(c2)); }
      else if (kind === 'wbrick') { on(W, out, p, q, ya, yb, T2, T2 + 0.010, 'wbrick', P(c0)); skirt(0.22, 0.013, 'paint', P('#5b5d5a', u)); }
      else if (kind === 'lime') { lo_(W.mat === 'brick' ? 'wbrick' : 'paint', P(c0, u), 0.008); line(-0.012, 0.0, 0.0085, 'paint', P('#8f8d82')); }
    });
  }

  // ---------------------------------------------------------------- things on the walls
  const nearDoor = (f) => (f.dl || f.dr ? 0 : 1);
  /** Is this stretch of wall free of furniture, loot and earlier pieces, and is there really a wall behind it? */
  function clear(r, f, a, hw, y0, y1, depth) {
    if (a - hw < f.p + 0.06 || a + hw > f.q - 0.06 || y1 > r.y0 + (r.ceilY ? r.ceilY - r.y0 : r.h) - 0.04) return false;
    if (f.used.some((u) => a + hw > u[0] - 0.09 && a - hw < u[1] + 0.09 && y1 > u[2] - 0.06 && y0 < u[3] + 0.06)) return false;
    const T2 = f.W.t / 2, d0 = T2 + 0.03, d1 = T2 + Math.max(0.38, depth + 0.2), [xa, za] = at(f.W, f.out, a - hw, d0), [xb, zb] = at(f.W, f.out, a + hw, d1), x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), z0 = Math.min(za, zb), z1 = Math.max(za, zb);
    if (y0 - r.y0 < 0.05) y0 = r.y0 + 0.16;                              // stands on the floor: the floor itself is no obstacle
    for (const b of phys.near((x0 + x1) / 2, (z0 + z1) / 2, hw + 0.4)) if (b.x1 > x0 && b.x0 < x1 && b.z1 > z0 && b.z0 < z1 && b.y1 > y0 + 0.03 && b.y0 < y1 - 0.03) return false;
    for (const l of w.loot) if (l.x > x0 - 0.45 && l.x < x1 + 0.45 && l.z > z0 - 0.45 && l.z < z1 + 0.45 && (l.y || 0) < y1 && (l.y || 0) + (l.type === 'filing' || l.type === 'safe' ? (l.table === 'lk_server' ? 1.7 : 1.35) : 0.7) > y0) return false;
    for (const b of boxes(r)) if (b.max.x > x0 && b.min.x < x1 && b.max.z > z0 && b.min.z < z1 && b.max.y > y0 && b.min.y < y1) return false;
    for (const k of [-0.9, 0, 0.9]) { const [x, z] = at(f.W, f.out, a + hw * k, T2 + 0.1), n = f.W.axis === 'x' ? [0, -f.out] : [-f.out, 0]; if (!phys.raycast(x, (y0 + y1) / 2, z, n[0], 0, n[1], 0.25)) return false; }
    return true;
  }
  /** Bounds of the models that stand in a room already. */
  let all = null; const inRoom = new Map();
  function boxes(r) {
    all ||= w.props.items.filter((it) => !/^(fir|bush|weed|snag|track|towerroof|tent)/.test(it.model || '')).map((it) => it.q.lods[0].boundingBox.clone().applyMatrix4(it.m));
    if (!inRoom.has(r)) inRoom.set(r, all.filter((b) => b.max.x > r.x0 - 0.1 && b.min.x < r.x1 + 0.1 && b.max.z > r.z0 - 0.1 && b.min.z < r.z1 + 0.1 && b.max.y > r.y0 && b.min.y < r.y0 + r.h));
    return inRoom.get(r);
  }
  const yawOf = (f) => (f.W.axis === 'x' ? (f.out > 0 ? 0 : Math.PI) : (f.out > 0 ? Math.PI / 2 : -Math.PI / 2));
  function put(r, f, n, a, y, o) { const fin = { plain: 0.010, dado: 0.010, wbrick: 0.010, board: 0.020, tile: 0.014, lime: 0.008 }[styleOf(r)?.wall?.[0]] ?? 0.0, sheet = styleOf(r)?.wall?.[0] === 'cold' ? 0.105 : /metal|container|corr/.test(f.W.mat) ? 0.056 : 0, rail = { dado: [1.10, 1.14, 0.021], board: [1.13, 1.23, 0.046], tile: [1.42, 1.505, 0.020], lime: [1.53, 1.555, 0.0095] }[styleOf(r)?.wall?.[0]], h = y - r.y0, I = ITEM[n];
    let over = 0; if (rail && I && h > 0.4 && h < rail[1] && h + I[1] > rail[0]) { if (rail[1] - h < 0.14 && I[1] < 1) y = r.y0 + rail[1] + 0.02; else over = rail[2] + 0.001; }   // never behind the band that runs round the wall
    const [x, z] = at(f.W, f.out, a, f.W.t / 2 + Math.max(fin, sheet, over)); w.props.add(n, x, y, z, yawOf(f), o); }
  /** Does something tall stand right behind the window q (an archive shelf)? Then its blind is down: nobody looks at the back of a shelf from outside. */
  function blocked(f, q) {
    const T2 = f.W.t / 2, [xa, za] = at(f.W, f.out, q.a, T2 + 0.03), [xb, zb] = at(f.W, f.out, q.b, T2 + 0.7), x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), z0 = Math.min(za, zb), z1 = Math.max(za, zb), X = f.W.axis === 'x';
    return phys.near((x0 + x1) / 2, (z0 + z1) / 2, (q.b - q.a) / 2 + 0.5).some((b) => b.x1 > x0 && b.x0 < x1 && b.z1 > z0 && b.z0 < z1 && b.y1 > q.y0 + 0.3 && b.y0 < q.y0 + 0.2 && (X ? Math.min(b.x1, x1) - Math.max(b.x0, x0) : Math.min(b.z1, z1) - Math.max(b.z0, z0)) > 0.35 * (q.b - q.a));
  }
  function hang(r, S) {
    const F = (faces.get(r) || []).filter((f) => f.W.h > 1.9 && f.q - f.p > 0.45); if (!F.length) return;
    const place = (key) => {
      const [n, cnt = 1] = key.split('*'), d = ITEM[n]; if (!d || !has(n)) return false; const [w1, bh, by, dep, door, off = 0] = d; let best = null;
      for (let k = +cnt; k > 0 && !best; k--) {                          // a row of k pieces, or fewer when there is no room
        const bw = w1 * k, y = r.y0 + by;
        for (const [i, f] of F.entries()) {
          const L = f.q - f.p - bw - 0.14; if (L < 0) continue;
          for (let c = 0; c < 5; c++) {
            const a = f.p + 0.07 + bw / 2 + L * (door && c < 2 ? (c ? 0.97 : 0.03) : (by ? [0.5, 0.25, 0.75, 0.12, 0.88] : [0.03, 0.97, 0.3, 0.7, 0.5])[c]), sc = w.hash(a * 1.3 + i, f.W.fixed, n.length + c) + (door ? nearDoor(f) * 0.6 + (c > 1 ? 0.35 : 0) : c * 0.12) + f.used.length * 0.18;
            if ((!best || sc < best.sc) && clear(r, f, a, bw / 2, y, y + bh, dep)) best = { sc, f, a, k, bw, y };
          }
        }
      }
      if (!best) return false;
      for (let i = 0; i < best.k; i++) {
        const a = best.a + (i - (best.k - 1) / 2) * w1, V = VAR[n], [px, pz] = at(best.f.W, best.f.out, a, best.f.W.t / 2 + 0.15);
        put(r, best.f, V ? V[Math.floor(w.hash(a, best.f.W.fixed, 11) * V.length)] : n, a, by ? best.y : floorY(r, px, pz), off ? { pre: [0, 0, off] } : undefined);
      }
      best.f.used.push([best.a - best.bw / 2, best.a + best.bw / 2, best.y, best.y + bh]);
      if (n === 'extinguisher' && has('extsign')) put(r, best.f, 'extsign', best.a, r.y0 + 1.25);
      return true;
    };
    const reps = Math.min(4, Math.max(1, Math.round((r.x1 - r.x0 + r.z1 - r.z0) / 23)));
    for (let i = 0; i < reps; i++) for (const n of S.hang || []) if (!i || /^(hydrant|cartonflat|dboard|brooms|poster|bookshelf|hooks)/.test(n)) place(n);
    if (r.h < 5) place('lightswitch'); for (let i = 0; i < reps; i++) place('extinguisher');
    // signs over the ways out, radiators under the windows
    const seen = new Set();
    for (const f of F) {
      const T2 = f.W.t / 2;
      for (const q of f.W.ops) {
        const m = (q.a + q.b) / 2, k = `${f.W.axis}${f.W.fixed}${q.a}`, lo = f.W.axis === 'x' ? r.x0 : r.z0, hi = f.W.axis === 'x' ? r.x1 : r.z1; if (seen.has(k) || m < lo || m > hi) continue; seen.add(k);
        const top = r.ceilY ?? r.y0 + r.h, wd = q.b - q.a, office = !!S.ceil || /waiting|parcels|break/.test(r.style);
        if (q.y0 - f.W.y0 < 0.3 && wd > 0.7 && wd < 3 && top - q.y1 > 0.32 && has('exitsign') && T.exterior(f.W, q)) put(r, { ...f }, 'exitsign', m, q.y1 + 0.075);
        const hh = q.y1 - q.y0; if (q.door || q.y0 - f.W.y0 < 0.3 || wd < 0.6 || wd > 3.6) continue;
        if (office && q.y0 - f.W.y0 > 0.75 && wd > 1.3 && has('radiator') && clear(r, { ...f, p: lo, q: hi, used: [] }, m, 0.66, r.y0 + 0.16, r.y0 + 0.78, 0.15)) put(r, f, 'radiator', m, r.y0 + 0.16);
        // blinds pulled up or hanging from one cord, curtains drawn back: the view through the window stays free
        const kb = w.hash(m, f.W.fixed, 5); if (hh > 2.4 || top < q.y1 + 0.05) continue;
        // a partition may meet the window: every part gets its own cloth, none runs through a wall
        const parts = (e) => { const L = [[Math.max(q.a - e, lo + 0.03), Math.min(q.b + e, hi - 0.03)]], c = f.W.fixed + f.out * 0.3;
          for (const v of w.walls || []) { if (v.axis === f.W.axis || v.a0 > c || v.a1 < c || v.y0 > q.y0 + 0.2 || v.y0 + v.h < q.y1 - 0.2 || v.ops.some((o) => o.a < c && o.b > c && o.y1 > q.y1)) continue;
            for (let i = L.length - 1; i >= 0; i--) { const [a, b] = L[i], x0 = v.fixed - v.t / 2 - 0.02, x1 = v.fixed + v.t / 2 + 0.02; if (x0 < b && x1 > a) L.splice(i, 1, ...[[a, x0], [x1, b]].filter((s) => s[1] - s[0] > 0.3)); } }
          return L.map(([a, b]) => [(a + b) / 2, b - a]); };
        if (has('blind_c') && blocked(f, q)) { const sy = (hh + 0.07) / 1.2; for (const [m, W] of parts(0.03)) put(r, f, 'blind_c', m, q.y1 + 0.05 - 1.2 * sy, { s: [W / 1.2, sy, 1] }); continue; }
        if (S.blind === 'blind' && has('blindup') && kb < 0.85) {      // drawn up, or half down on one cord
          for (const [m, W] of parts(0.03)) { const n = Math.max(1, Math.round(W / 1.35)), bw = W / n, top1 = Math.min(top - 0.01, q.y1 + 0.05), sy = hh / 1.2 * 0.62; for (let i = 0; i < n; i++) { const X = m + (i - (n - 1) / 2) * bw, sx = (bw - 0.012) / 1.2, low = kb > 0.55 && (n < 2 || i === Math.floor(kb * 97) % n); if (low) put(r, f, 'blind_d', X, top1 - 1.2 * sy, { s: [sx, sy, 1] }); else put(r, f, 'blindup', X, top1 - 0.20 - 0.02 * i, { s: [sx, 1, 1] }); } }
        }
        else if (S.blind === 'curtain' && has('curtain')) { const sy = (hh + 0.16) / 1.5; for (const [m, W] of parts(0.18)) { const n = Math.max(1, Math.round(W / 1.9)), bw = W / n; for (let i = 0; i < n; i++) put(r, f, 'curtain', m + (i - (n - 1) / 2) * bw, Math.min(top - 0.02, q.y1 + 0.10) - 1.51 * sy, { s: [bw / 1.66, sy, 1] }); } }
      }
    }
    if (S.fan && has('ceilfan')) { const X = r.x1 - r.x0 > r.z1 - r.z0, b = propBox('ceilfan'); if (b) w.props.add('ceilfan', (r.x0 + r.x1) / 2 + (X ? 1.5 : 0), r.y0 + r.h - 0.014 - b.max.y, (r.z0 + r.z1) / 2 + (X ? 0 : 1.5), w.hash(r.x0, r.z0) * 3); }
    if (S.run && has(S.run[0])) {                                          // pipes / cable tray along the longest free wall
      const lines = [[...S.run, 0]]; if (S.duct && has('duct')) lines.push(['duct', S.duct, 1]);
      const by = new Map(); for (const f of F) { const k = f.W.axis + f.W.fixed + f.out; if (!by.has(k)) by.set(k, f); }
      for (const [n, h, skip] of lines) {
        const y = r.y0 + Math.min(h, r.h - 0.4), L = [...by.values()].filter((f) => !f.W.ops.some((q) => q.y1 > y - 0.06 && q.y0 < y + 0.4)).map((f) => { const lo = f.W.axis === 'x' ? r.x0 : r.z0, hi = f.W.axis === 'x' ? r.x1 : r.z1; return { f, a: Math.max(f.W.a0, lo) + 0.2, b: Math.min(f.W.a1, hi) - 0.2 }; }).sort((p, q) => q.b - q.a - p.b + p.a)[skip]; if (!L) continue;
        const { f, a, b } = L, m = Math.max(1, Math.round((b - a) / 2)), s = (b - a) / m / 2; for (let i = 0; i < m; i++) { const c = a + (b - a) * (i + 0.5) / m, [x, z] = at(f.W, f.out, c - s, f.W.t / 2 + 0.24), X = f.W.axis === 'x'; if (phys.raycast(x, y + 0.12, z, X ? 1 : 0, 0, X ? 0 : 1, 2 * s, null, true)) continue; put(r, f, n, c, y, { s: [s, 1, 1] }); }   // not through the head of a stair
      }
    }
    // wear: damp from the ceiling, flaking paint, a darker foot
    if (tr?.on) for (const [i, f] of F.entries()) {
      if (/metal|container|corr|wood/.test(f.W.mat) || f.q - f.p < 1.1) continue; const T2 = f.W.t / 2 + 0.021, fx = f.W.fixed + f.out * T2, h1 = w.hash(f.p, f.W.fixed, i), h2 = w.hash(f.W.fixed, f.q, i), m = f.p + (f.q - f.p) * (0.25 + 0.5 * h2), top = (r.ceilY ?? r.y0 + r.h);
      const free = (a0, a1, y0, y1) => !f.used.some((u) => a1 > u[0] && a0 < u[1] && y1 > u[2] && y0 < u[3]);
      if (h1 < 0.42) { const s = Math.min(0.9, (f.q - f.p) / 2 - 0.1); if (free(m - s, m + s, top - 1.3, top)) tr.wall('leak_' + 'abcd'[Math.floor(h2 * 4)], f.W.axis, fx, m - s, m + s, top - 0.8 - 0.9 * h2, top, f.out, 0.45 + 0.3 * h2); }
      else if (h1 < 0.72) { const s = 0.35 + 0.45 * h2, y = r.y0 + 0.5 + 1.1 * w.hash(h1 * 9, h2 * 9), a = Math.min(f.q - s, Math.max(f.p + s, m)); if (f.q - f.p > 2 * s && free(a - s, a + s, y - s, y + s)) tr.wall('peel', f.W.axis, fx, a - s, a + s, y - s, y + s, f.out, 0.85, { flip: h2 < 0.5 }); }
    }
  }
  /** Things left along the walls and paper, glass and mud on the floor. */
  function strew(r) {
    const [, things, flat] = LEFT.find((l) => l[0].test(r.style || '')) || [0, LEFT_STORE, FLAT_STORE], area = (r.x1 - r.x0) * (r.z1 - r.z0), H = (k) => w.hash(r.x0 * 1.31 + k * 3.7, r.z0 * 0.77 + r.y0, k); if (area < 7 || r.tent) return;
    const F = (faces.get(r) || []).filter((f) => f.W.h > 1.4 && f.q - f.p > 0.9), n = Math.min(9, Math.max(1, Math.round(area / 26))), k0 = Math.floor(H(1) * things.length);
    for (let i = 0; i < n && F.length; i++) {
      const m = things[(k0 + i) % things.length]; if (!has(m)) continue; const b = propBox(m), hw = (b.max.x - b.min.x) / 2, dep = b.max.z - b.min.z, h = b.max.y - b.min.y; if (hw > 1.1) continue;
      for (let c = 0; c < 9; c++) {
        const f = F[Math.floor(H(i * 11 + c + 20) * F.length)], lo = f.p + hw + (f.dl ? 0.32 : 0.1), hi = f.q - hw - (f.dr ? 0.32 : 0.1); if (hi <= lo) continue;
        const a = lo + (hi - lo) * H(i * 7 + c * 3 + 60), y = r.y0; if (!clear(r, f, a, hw, y, y + Math.max(0.3, h), dep)) continue;
        const off = f.W.t / 2 + 0.05 - b.min.z, [x, z] = at(f.W, f.out, a - (b.min.x + b.max.x) / 2 * (f.W.axis === 'x' ? f.out : -f.out), off); if (!level(r, x, z, 0.15)) continue;
        w.props.add(m, x, floorY(r, x, z), z, yawOf(f) + (H(i + 90) - 0.5) * 0.1); f.used.push([a - hw, a + hw, y, y + Math.max(0.5, h)]); break;
      }
    }
    if (!tr?.on) return;
    for (let i = 0, k1 = Math.floor(H(2) * flat.length), N = Math.min(10, Math.round(area / 20)); i < N; i++) {
      const s = 1.5 + 0.8 * H(i + 130), m = s / 2 + 0.1; for (let c = 0; c < 6; c++) {
        const x = r.x0 + m + (r.x1 - r.x0 - 2 * m) * H(i * 5 + c + 150), z = r.z0 + m + (r.z1 - r.z0 - 2 * m) * H(i * 9 + c + 210); if (x < r.x0 + m || x > r.x1 - m || z < r.z0 + m || z > r.z1 - m || !level(r, x, z, s / 2)) continue;
        const kind = flat[(k1 + i) % flat.length]; tr.floor(kind, x, z, s, s, H(i + 260) * 6.28, { y: floorY(r, x, z), a: kind === 'mud' ? 0.45 : 0.9 }); break;
      }
    }
  }
  /** Is the floor flat and free (no furniture, no hole, no step) around (x, z)? */
  function level(r, x, z, e) {
    for (const b of phys.near(x, z, e + 0.1)) if (b.x1 > x - e && b.x0 < x + e && b.z1 > z - e && b.z0 < z + e && b.y1 > r.y0 + 0.07 && b.y0 < r.y0 + 1.2) return false;
    for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const q = phys.raycast(x + a * e, r.y0 + 0.5, z + b * e, 0, -1, 0, 0.6, null, true); if (!q) return false; }
    return true;
  }
  /** Work that was going on: things on desks, packets on shop shelves, goods on the steel shelving. */
  function tops() {
    const L = w.props.items.filter((it) => /^(desk|gondola|shelf)$/.test(it.model || '')), box = w.props.items.filter((it) => !/^(desk|gondola|shelf)$/.test(it.model || '')).map((it) => it.q.lods[0].boundingBox.clone().applyMatrix4(it.m));
    for (const it of L) {
      const e = it.m.elements, sx = Math.hypot(e[0], e[2]), sy = e[5], sz = Math.hypot(e[8], e[10]), yaw = Math.atan2(-e[2], e[0]), c = Math.cos(yaw), s = Math.sin(yaw), x = e[12], y = e[13], z = e[14], W_ = (a, b) => [x + a * c + b * s, z - a * s + b * c], H = (k) => w.hash(x * 1.7 + k, z, y);
      const add = (n, a, h, b, yw = 0, o) => { if (!has(n)) return; const [px, pz] = W_(a, b); w.props.add(n, px, y + h, pz, yaw + yw, o); };
      const near = box.filter((b) => (b.min.x + b.max.x - 2 * x) ** 2 + (b.min.z + b.max.z - 2 * z) ** 2 < 9 && b.max.y > y + 0.05 && b.min.y < y + 2.2);
      if (it.model === 'desk') {
        const top = 0.75 * sy, hw = 0.78 * sx, used = [];                // what is on it already → free stretches between
        for (const l0 of w.loot) {
          if (Math.abs((l0.y || 0) - y - top) > 0.2 || Math.abs(l0.x - x) > 2 || Math.abs(l0.z - z) > 2) continue; const l = placeLoot(w.mapId, l0), jk = l.type === 'jacket', q = jk && !l.fitted ? restShift(w.phys, l.x, l.y, l.z, l.rot) : [0, 0], dx = l.x + q[0] - x, dz = l.z + q[1] - z, a = dx * c - dz * s, b = dx * s + dz * c; if (Math.abs(a) > hw + 0.2 || Math.abs(b) > 0.6) continue;
          const t = (l.rot || 0) - yaw, along = Math.abs(Math.cos(t)); if (jk) { const e = 0.37 * along + 0.27 * Math.sqrt(1 - along * along); used.push([a - e, a + e]); } else if (l.type === 'computer' && along > 0.7) used.push(Math.cos(t) > 0 ? [a - 0.16, a + 0.32] : [a - 0.32, a + 0.16]); else used.push([a - 0.2, a + 0.2]);   // the opened side of a computer leans on its right
        }
        for (const l of ALL_DOCS) { if (l.map !== w.mapId || l.x == null) continue; const dx = l.x - x, dz = l.z - z, a = dx * c - dz * s; if (Math.abs(l.y - y - top) < 0.25 && Math.abs(a) < hw + 0.2 && Math.abs(dx * s + dz * c) < 0.6) used.push([a - 0.22, a + 0.22]); }
        for (const b of near) { const dx = (b.min.x + b.max.x) / 2 - x, dz = (b.min.z + b.max.z) / 2 - z, a = dx * c - dz * s, r = Math.abs(c) > 0.7 ? (b.max.x - b.min.x) / 2 : (b.max.z - b.min.z) / 2; if (b.max.y > y + top + 0.03 && b.min.y < y + top + 0.25 && b.min.y > y + top - 0.15 && Math.abs(a) < hw + r && Math.abs(dx * s + dz * c) < 0.55) used.push([a - r, a + r]); }
        used.sort((p, q) => p[0] - q[0]); let cur = -hw, best = [0, 0]; for (const [a, b] of [...used, [hw, hw]]) { if (a - cur > best[1] - best[0]) best = [cur, a]; cur = Math.max(cur, b); }
        const free = best[1] - best[0], m = (best[0] + best[1]) / 2; if (free > 1.06) add(H(1) < 0.55 ? 'deskset_a' : 'deskset_b', m, top, 0.03 * sz, (H(2) - 0.5) * 0.12); else if (free > 0.58) add('deskset_c', m, top, 0.04 * sz, (H(2) - 0.5) * 0.3);
        continue;
      }
      const LT = w.loot.filter((l) => Math.abs(l.x - x) < 2.5 && Math.abs(l.z - z) < 2.5).map((l) => placeLoot(w.mapId, l)), taken = (a, b, h, r) => { const [px, pz] = W_(a, b); return LT.some((l) => Math.abs(l.x - px) < r && Math.abs(l.z - pz) < r && (l.y || 0) > y + h - 0.12 && (l.y || 0) < y + h + 0.34); };   // what can be searched keeps the shelf to itself
      if (it.model === 'gondola') {
        for (const f of [1, -1]) for (const h of [0.138, 0.538, 0.938]) for (const a of [-0.86, 0, 0.86]) { const k = H(a * 3 + h * 7 + f); if (k < 0.62 && !taken(a * sx, f * 0.13 * sz, h * sy, 0.55)) add('packages', (a + (k - 0.3) * 0.2) * sx, h * sy, f * 0.13 * sz, f > 0 ? 0 : Math.PI); }
      } else {
        for (const [i, h] of SHELF.entries()) for (const a of [-0.22, 0.22]) {
          const k = H(a * 5 + i * 3.1), [px, pz] = W_(a * sx, 0), py = y + h * sy; if (taken(a * sx, 0, h * sy, 0.5) || near.some((b) => b.max.x > px - 0.12 && b.min.x < px + 0.12 && b.max.z > pz - 0.12 && b.min.z < pz + 0.12 && b.max.y > py + 0.03 && b.min.y < py + 0.3)) continue;
          if (k < 0.30) add('carton', a * sx, h * sy, 0, Math.PI / 2 + (k - 0.15) * 0.5, { s: [0.9, k < 0.15 ? 0.92 : 0.72, 0.78] }); else if (k < 0.45) add('pcrate', a * sx, h * sy, 0, (k - 0.37) * 0.8, { s: [0.84, 1, 0.95] }); else if (k < 0.60) add('packages', a * sx, h * sy, 0.05, 0, { s: [0.5, 1, 1] }); else if (k < 0.68) add('jerrycan', a * sx, h * sy, 0, Math.PI / 2, { s: 0.72 });
        }
      }
    }
  }
  return { inside, finish() { if (!w.props.on) return; for (const r of rooms) { const S = styleOf(r); if (S) hang(r, S); } if (w.mapId !== 'outskirts') for (const r of rooms) strew(r); tops(); } };
}
