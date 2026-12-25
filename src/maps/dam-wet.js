// ============================================================
// GREYZONE — 灰沢ダム: where the floors are wet (fx/wet.js), and the rooms whose pictures they mirror.
//  k: 0.2 damp patches · 0.45 puddles in between · 0.7 mostly puddles · 1.4 flooded. edge = soft borders [west, north, east, south] in metres, 0 at a wall.
// ============================================================
export const wetFloors = () => [
  { x0: 25.2, z0: -77, x1: 54.8, z1: -65.4, y: -4.476, k: 0.6, edge: [0, 0, 0, 1.6], dark: 0.3, flow: [1, -70.8, 4.5, 1.3] },      // turbine floor: it falls to the two long gratings
  { x0: 25.2, z0: -66.6, x1: 54.8, z1: -53, y: -4.475, k: 0.6, edge: [0, 1.6, 0, 0], dark: 0.3, flow: [1, -61.3, 4.5, 1.3] },
  { x0: 25.2, z0: -57.5, x1: 29.5, z1: -53, y: -4.474, k: 0.5, edge: [0, 1, 1, 0] },        // round the sump
  { x0: -29, z0: 32.3, x1: 29, z1: 34, y: 4.003, k: 0.62, edge: [0.5, 0, 0.5, 0], dark: 0.75, flow: [1, 32.3, 1.3, 0.8] },         // lower gallery, its gutter
  { x0: -29, z0: 32.0, x1: 29, z1: 32.3, y: 3.91, k: 1.4, edge: 0 },
  { x0: -29, z0: 32.3, x1: 29, z1: 34, y: 20.003, k: 0.34, edge: [0.5, 0, 0.5, 0], dark: 0.75, flow: [1, 32.3, 1.0, 0.9] },        // upper gallery, its gutter
  { x0: -29, z0: 32.0, x1: 29, z1: 32.3, y: 19.91, k: 0.7, edge: 0 },
  { x0: -21, z0: 13.2, x1: -19, z1: 32, y: 4.003, k: 0.6, dark: 0.75, edge: [0, 0.6, 0, 0.3], flow: [2, -20.8, 1.1, 0.9] },         // adits: the daylight of the portal lies along the floor
  { x0: 19, z0: 13.2, x1: 21, z1: 32, y: 4.003, k: 0.6, dark: 0.75, edge: [0, 0.6, 0, 0.3], flow: [2, 19.2, 1.1, 0.9] },
  { x0: -6.8, z0: 26.2, x1: 2.8, z1: 31.6, y: 4.05, k: 0.45, edge: 0 },                     // instrument room
  { x0: 29.3, z0: 30.3, x1: 36.7, z1: 35.7, y: 4.0, k: 0.45, edge: 0 },                     // foot of the stair tower, landing EL.411
  { x0: 29.3, z0: 33.5, x1: 30.8, z1: 35.7, y: 16.0, k: 0.2, edge: [0, 0.5, 0.3, 0] },
  { x0: -32.5, z0: 30.3, x1: -29.3, z1: 35.7, y: 4.0, k: 0.2, edge: 0 },                    // lift landing
  { x0: -142.5, z0: 36.65, x1: -131.5, z1: 43.35, y: 36.05, k: 0.7, edge: [0, 0, 1.5, 0] }, // road tunnel
  { x0: 24.4, z0: -61, x1: 28.5, z1: -54, y: 0.01, k: 0.2, edge: [0, 1, 1.5, 1] },          // inside the gate of the machine hall
];
/** at: which space (DamRuntime.lampAir: 1 = turbine floor, 0 = inside the dam). */
export const wetRooms = () => {
  const L = [{ p: [40, -2.9, -62], b0: [25.2, -4.5, -77], b1: [54.8, -0.36, -53], at: 1 }];
  for (const y of [4, 20]) for (let i = 0; i < 4; i++) { const a = -29 + i * 14.5; L.push({ p: [a + 7.25, y + 1.5, 33], b0: [a, y - 0.2, 32], b1: [a + 14.5, y + 2.6, 34], at: 0 }); }
  for (const x of [-20, 20]) L.push({ p: [x, 5.4, 21], b0: [x - 1, 3.9, 12.6], b1: [x + 1, 6.6, 32], at: 0 });
  L.push({ p: [-2, 5.5, 29], b0: [-7, 3.9, 26], b1: [3, 6.8, 32], at: 0 }, { p: [31, 5.6, 33], b0: [29, 3.9, 30], b1: [37, 9, 36], at: 0 });
  return L;
};
