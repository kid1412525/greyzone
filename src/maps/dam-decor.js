// ============================================================
// GREYZONE — 灰沢ダム: what people left behind. A table of scanned props (dam-props.js) per place:
//  [name, x, y, z, yaw, options]. Floor-standing pieces that would stop a person also get a collision box (c: 1);
//  everything on walls, desks and shelves is decoration only. y = height of the foot.
// ============================================================
import { mulberry32 } from '../noise.js';
import { groundY } from './dam-terrain.js';

const PI = Math.PI, H = PI / 2;
/** Size [w, h, d] of the pieces that need collision (metres, from dam_props.py). */
const SZ = {
  metal_tool_chest: [0.69, 0.65, 0.41], hand_truck: [0.59, 1.41, 0.69], covered_car: [1.79, 1.39, 4.39], concrete_road_barrier_02: [1.57, 1.12, 0.45], old_military_compressor: [0.57, 1.16, 1.67],
  portable_generator: [0.8, 0.57, 0.57], wooden_bookshelf_worn: [1.37, 2.06, 0.58], worn_metal_rack: [0.92, 1.9, 0.6], Barrel_01: [0.56, 0.88, 0.57], barrel_03: [0.64, 0.93, 0.65], utility_box_01: [0.52, 1.12, 0.43], utility_box_02: [0.92, 1.12, 0.42], old_bed_frame: [0.91, 1.19, 2.0], metal_trash_can: [0.6, 0.9, 0.6],
};

const Y = 36, F2 = 39.6, D = 14, G = 0.6;
const PLACES = [
  // ---- 管理事務所: reception, office, control room, archive
  ['metal_stool_02', -90.3, Y + 0.046, 22.3, 0.4], ['metal_stool_02', -91.7, Y + 0.046, 22.5, 2], ['metal_trash_can', -86.5, Y + 0.046, 29.25, 0.3, { s: 0.75 }], ['hand_truck', -84.75, Y + 0.046, 25.2, -H, { c: 1 }], ['cardboard_box_01', -84.6, Y + 0.05, 24.2, 0.2, { s: 1.15 }], ['cardboard_box_01', -84.65, Y + 0.44, 24.25, 0.5], ['lifebuoy', -96.3, Y + 1.7, 21.8, H, { s: 0.95 }],
  ['metal_stool_02', -102.1, Y + 0.046, 22.3, 0], ['metal_stool_02', -99, Y + 0.046, 22.35, 1.2], ['metal_stool_02', -99.3, Y + 0.046, 26.55, 0.6], ['television_02', -102.4, Y + 0.78, 25.5, PI - 0.3], ['vintage_radio_transceiver', -99.5, Y + 0.78, 21.2, 0.1], ['cardboard_box_01', -97.2, Y + 0.05, 29.2, 0.3, { s: 1.2 }], ['cardboard_box_01', -97.7, Y + 0.05, 29.35, 1.7, { s: 1.1 }], ['cardboard_box_01', -97.35, Y + 0.46, 29.25, 0.9], ['metal_trash_can', -103.4, Y + 0.046, 19.1, 1, { s: 0.7 }],
  ['metal_stool_02', -100.4, F2 + 0.01, 27.7, 0.2], ['metal_stool_02', -97, F2 + 0.01, 27.6, 1.4], ['Television_01', -100.6, F2 + 1.0, 29.05, PI, { s: 0.95 }], ['Television_01', -97.6, F2 + 1.0, 29.05, PI + 0.06, { s: 0.95 }], ['vintage_radio_transceiver', -96.2, F2 + 1.0, 28.9, PI - 0.1],
  ['cardboard_box_01', -89.5, F2 + 0.01, 29.1, 0.4, { s: 1.2 }], ['cardboard_box_01', -89.45, F2 + 0.42, 29.1, 0.7, { s: 1.1 }], ['cardboard_box_01', -91.4, F2 + 0.01, 24.8, 1.1, { s: 1.15 }], ['metal_stool_02', -85.1, F2 + 0.01, 22.3, 0],
  ['exterior_aircon_unit', -86, Y, 17.55, PI, {}], ['exterior_aircon_unit', -100, Y, 17.55, PI, {}], ['utility_box_02', -96.6, Y, 17.6, PI, { c: 1 }], ['industrial_wall_lamp', -89.4, Y + 2.5, 30.2, 0, { s: 1.2 }], ['industrial_wall_lamp', -103.2, Y + 2.7, 17.8, PI, { s: 1.2 }],
  // ---- 車庫
  ['old_tyre', -117.1, Y, 48.6, 0, { rx: -H }], ['old_tyre', -117.05, Y + 0.17, 48.65, 1, { rx: -H }], ['old_tyre', -117.15, Y + 0.34, 48.55, 2, { rx: -H }], ['old_tyre', -116.2, Y, 47.9, 0.4, { rx: -H }], ['bench_vice_01', -112.6, Y + 0.9, 53.4, 0.1], ['metal_jerrycan', -110.3, Y + 0.9, 53.7, 0.5], ['metal_jerrycan', -109.4, Y, 54.4, 1.7], ['metal_jerrycan', -109.8, Y, 54.5, 1.2], ['metal_tool_chest', -114.1, Y, 54.4, PI, { c: 1 }], ['wooden_ladder', -106.5, Y, 52.6, -H, { c: 1, s: 1.4 }], ['drill_press_01', -111.2, Y + 0.9, 53.7, PI],
  // ---- 天端・東の広場
  ['metal_trash_can', 77.6, Y, 45.6, 0.2, { s: 0.75 }], ['utility_box_01', 90.4, Y, 32, H, { c: 1 }], ['industrial_wall_lamp', 87, Y + 2.35, 34.18, 0], ['concrete_road_barrier_02', 88.4, Y, 40.6, 0.3, { c: 1 }], ['concrete_road_barrier_02', 88.2, Y, 43.4, -0.2, { c: 1 }],
  // ---- 発電所: hall
  ['drill_press_01', 30.2, 0.9, -77.4, 0], ['bench_vice_01', 31.9, 0.9, -77.2, 0.1], ['metal_tool_chest', 28.7, 0, -77.35, 0, { c: 1 }], ['metal_tool_chest', 28.7, 0.65, -77.35, 0, { s: 0.7 }], ['old_military_compressor', 43.4, 0, -53.6, H, { c: 1 }], ['portable_generator', 33.4, 0, -76.9, 0.2, { c: 1 }], ['hand_truck', 30.6, 0, -52.95, PI, { c: 1 }], ['metal_stool_02', 32.2, 0, -76.2, 0.8], ['wooden_ladder', 47.3, 0, -70.6, -H, { c: 1, s: 1.5 }], ['metal_jerrycan', 42.2, 0, -53, 0.4], ['cardboard_box_01', 26, 1.1, -66.9, 0.6, { s: 1.1 }], ['lifebuoy', 26.9, 1.6, -70.4, H, { s: 0.8 }], ['plastic_crate_02', 38.7, 0, -52.9, 0.1], ['plastic_crate_02', 38.72, 0.25, -52.92, 0.3],
  // annex, control room, break room
  ['power_box_01', 48.45, 1.1, -66.2, H, {}], ['utility_box_02', 55.4, 0, -69, -H, { c: 1 }], ['metal_jerrycan', 49.1, 0, -61.7, 0.4], ['metal_stool_02', 50.4, 4.51, -75.4, 0.3], ['vintage_radio_transceiver', 49, 5.5, -74.4, H], ['Television_01', 49, 5.5, -72, H, { s: 0.95 }], ['metal_trash_can', 55.3, 4.51, -73, 0.7, { s: 0.6 }],
  ['plastic_monobloc_chair_01', 51.4, 4.51, -55.2, 0.2], ['plastic_monobloc_chair_01', 52.7, 4.51, -56.9, PI], ['vintage_microwave', 48.9, 5.4, -56.6, H, { s: 0.7 }], ['television_02', 48.8, 6.2, -52.8, 0.2], ['cardboard_box_01', 55.3, 4.51, -57.3, 0.3],
  // basement
  ['old_military_compressor', 48.4, -4.47, -74.4, 0.05, { c: 1 }], ['metal_tool_chest', 36.6, -3.68, -75.9, 0.2, { s: 0.7 }], ['barrel_03', 53.6, -4.47, -57.4, 0.3, { c: 1, tint: '#a9aca8', sat: 0.7 }], ['barrel_03', 53.7, -4.47, -58.2, 1.3, { c: 1, tint: '#a9aca8', sat: 0.7 }], ['Barrel_01', 52.9, -4.47, -58, 2, { c: 1, tint: '#a08d84', sat: 0.55 }], ['metal_jerrycan', 34.6, -4.47, -75.6, 0.8], ['wooden_ladder', 26, -4.47, -62.4, H, { c: 1, s: 1.4 }],
  // outside
  ['industrial_wall_lamp', 26.2, 2.9, -51.72, 0, { s: 1.2 }], ['concrete_road_barrier_02', 13.4, 0, -57.6, H + 0.1, { c: 1 }], ['concrete_road_barrier_02', 13.5, 0, -59.6, H - 0.15, { c: 1 }], ['utility_box_02', 22.6, 0, -79.8, H, { c: 1 }],
  // ---- 職員宿舎・分校
  ['covered_car', -80.6, D, -48.6, H + 0.06, { c: 1 }], ['covered_car', -71.2, D, -40.2, 0.12, { c: 1 }], ['old_tyre', -77.4, D, -50.6, 0.3, { rx: -H }], ['wooden_bucket_01', -72.6, D, -79.8, 0], ['metal_trash_can', -77.2, D, -82.2, 0.2, { s: 0.8 }], ['wooden_ladder', -75.7, D, -38.4, -H, { c: 1, s: 1.7 }],
  // ---- 資材置き場: site office, plant
  ['plastic_monobloc_chair_01', -48.5, G + 0.04, -58.4, PI], ['metal_stool_02', -45.8, G + 0.04, -58.6, 0], ['portable_generator', -42, G, -56.6, 0.4, { c: 1 }], ['metal_jerrycan', -42.2, G, -55.9, 1], ['metal_jerrycan', -42.6, G, -55.8, 2], ['old_military_compressor', -37.9, G, -40.8, 0.2, { c: 1 }],
  ['concrete_road_barrier_02', -33.4, G, -61.4, 0.2, { c: 1 }], ['concrete_road_barrier_02', -31.7, G, -61.1, 0.1, { c: 1 }], ['concrete_road_barrier_02', -42.4, G, -45.4, H, { c: 1 }], ['concrete_road_barrier_02', -42.5, G, -43.6, H + 0.1, { c: 1 }], ['concrete_road_barrier_02', -36, G, -19.6, 0.4, { c: 1 }], ['concrete_road_barrier_02', -33.2, G, -24.4, H - 0.3, { c: 1 }], ['old_tyre', -44.2, G, -36.8, 0.3, { rx: -H }], ['old_tyre', -44.3, G + 0.17, -36.75, 1.3, { rx: -H }],
  // ---- 湖
  ['lifebuoy', -71.6, 32.35, 87.52, PI, { s: 0.85 }], ['lifebuoy', -57.9, 32.0, 92.5, 0, { s: 0.85 }], ['plastic_crate_02', -78.8, 32.2, 90.6, 0.4], ['plastic_crate_02', -78.75, 32.45, 90.62, 0.7], ['wooden_bucket_01', -79.3, 32.2, 90.2, 0], ['old_tyre', -70.6, 30.92, 87.52, 0, { s: 0.8 }], ['old_tyre', -66, 30.9, 87.52, 0.1, { s: 0.8 }], ['old_tyre', -61.5, 30.93, 87.52, 0, { s: 0.8 }],
];

export function decorate(w, K) {
  K.region = 'decor';
  for (const [n, x, y, z, yaw, o = {}] of PLACES) {
    const s = o.s || 1; K.prop(n, x, y + (o.rx ? 0.083 : 0), z, yaw, { s, rx: o.rx || 0, rz: o.rz || 0, tint: o.tint || (/road_barrier/.test(n) ? '#a9b4c0' : undefined), ...(o.sat == null ? {} : { sat: o.sat }) });
    if (o.c && SZ[n]) { const [W, h, d] = SZ[n], c = Math.abs(Math.cos(yaw)), q = Math.abs(Math.sin(yaw)), hx = (W * c + d * q) * s * 0.48, hz = (W * q + d * c) * s * 0.48; w.B(x - hx, y, z - hz, x + hx, y + h * s, z + hz, /barrier/.test(n) ? 'concrete' : /shelf|ladder/.test(n) ? 'wood' : 'metal', { visible: false }); if (h * s > 0.8 && Math.max(hx, hz) > 0.45) K.cov(x - hx, z - hz, x + hx, z + hz, h * s < 1.5); }
  }
  // flats: a television on a low table, moving boxes, a bucket, the microwave on the counter
  const R = mulberry32(606); for (const [x0, z0, open] of [[-104, -78, ['101', '103', '202', '301', '304']], [-104, -62, ['102', '104', '201', '203', '302']]]) for (const no of open) {
    const f = +no[0] - 1, i = +no[2] - 1, a = x0 + i * 6, b = a + 6, y = D + f * 2.8 + 0.015, z1 = z0 + 8;
    K.prop('vintage_microwave', a + 5.1, y + 0.85, z0 + 0.5, 0.05, { s: 0.62 }); if ('204 101 104'.includes(no) || R() < 0.5) { K.prop('small_wooden_table_01', b - 0.55, y, z1 - 0.7, H, { s: 0.9 }); K.prop('Television_01', b - 0.55, y + 0.48, z1 - 0.7, -H - 0.4, { s: 0.85 }); }
  }
  // roadside: old tyres and cones of junk where the village road ends
  for (const [x, z, r] of [[-63.4, -47, 0.3], [-64.1, -46.6, 1.2]]) K.prop('old_tyre', x, groundY(x, z) + 0.083, z, r, { rx: -H });
}
