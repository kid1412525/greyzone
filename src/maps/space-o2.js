// ============================================================
// GREYZONE — 宇宙基地「灰ノ海」: oxygen station in the open — skid, cylinder rack, control board with gauges and two suit hoses, lit sign on a mast.
// ============================================================
import { bend, gauge, gateValve, lagged } from './space-pipe.js';
import { bolt } from './space-craft.js';

const PI = Math.PI, IV = '#d3d2cb', DK = '#2e3338', ST = '#7c868c', GRN = '#2c6a5c', YEL = '#d9a21c';
/** Front = local +z. About 1.9 wide, 1.9 high (sign 3.1), 1.0 deep. */
export function o2Post(K, x, y, z, yaw, no = 1) {
  K.at(x, y, z, yaw, () => {
    // slab, skid of channels, tread plate
    K.box('conc', -1.12, -0.45, -0.72, 1.12, 0.05, 0.95, { col: '#cfccc3', bev: 0.03, step: 1.2 }); for (const s of [-0.60, 0.42]) K.box('paint', -1.02, 0.05, s - 0.05, 1.02, 0.17, s + 0.05, { col: DK, bev: 0.008 }); K.box('steel', -1.0, 0.17, -0.62, 1.0, 0.185, 0.46, { col: '#868c90', bev: 0.004, step: 1 }); for (const a of [-0.94, 0.94]) for (const b of [-0.60, 0.42]) { K.box('steel', a - 0.08, 0.05, b - 0.13, a + 0.08, 0.062, b + 0.13, { col: '#8d9398', bev: 0.003 }); for (const c of [-0.09, 0.09]) bolt(K, [a, 0.062, b + c], [0, 1, 0], 0.022, 0.018); }
    // rack of six cylinders behind the board
    for (const s of [-1, 1]) for (const d of [-0.60, -0.14]) K.box('paint', s * 0.97 - 0.022, 0.18, d - 0.022, s * 0.97 + 0.022, 1.92, d + 0.022, { col: DK, bev: 0.005, step: 2 }); for (const h of [0.62, 1.30]) { for (const d of [-0.62, -0.12]) K.box('paint', -0.97, h - 0.03, d - 0.012, 0.97, h + 0.03, d + 0.012, { col: DK, bev: 0.004, step: 2 }); for (const s of [-1, 1]) K.box('paint', s * 0.97 - 0.012, h - 0.03, -0.62, s * 0.97 + 0.012, h + 0.03, -0.12, { col: DK, bev: 0.004 }); }
    for (let i = 0; i < 6; i++) { const cx = -0.78 + i * 0.312, cz = -0.37 + (i % 2 ? 0.03 : -0.03), t = 0.90 + ((i * 7) % 5) * 0.03; K.lathe('paint', [[0, 0], [0.12, 0], [0.142, 0.03], [0.142, 1.36], [0.128, 1.46], [0.085, 1.53], [0.048, 1.56], [0, 1.56]], cx, 0.186, cz, { seg: 20, col: [0.66 * t, 0.66 * t, 0.63 * t], crease: 0.7 }); K.lathe('paint', [[0.1435, 1.12], [0.1435, 1.24]], cx, 0.186, cz, { seg: 20, col: GRN }); K.cyl('steel', cx, 1.746, cz, 0.026, 0.085, { col: '#a08a4e', seg: 10 }); K.torus('paint', cx, 1.85, cz, 0.042, 0.010, { seg: 14, rs: 5, col: '#a8322a' }); K.tube('steel', bend([[cx, 1.79, cz + 0.02], [cx, 1.79, -0.16], [cx, 1.70, -0.10]], 0.03, 3), 0.009, { col: '#a08a4e', seg: 6 }); }
    lagged(K, [[-0.93, 1.70, -0.10], [0.93, 1.70, -0.10]], 0.028, { every: 0.6 }); K.tube('steel', bend([[0.80, 1.70, -0.10], [0.80, 1.70, 0.02], [0.80, 1.05, 0.02], [0.62, 1.05, 0.02]], 0.06, 4), 0.016, { col: '#9aa0a5', seg: 8 });
    // board
    K.box('paint', -0.60, 0.42, -0.02, 0.60, 1.60, 0.20, { col: IV, bev: 0.022, step: 0.8 }); K.box('paint', -0.64, 1.60, -0.06, 0.64, 1.635, 0.36, { col: ST, bev: 0.006 }); for (const s of [-0.5, 0.5]) K.box('paint', s - 0.03, 0.18, 0.02, s + 0.03, 0.42, 0.14, { col: DK, bev: 0.006 });
    K.box('dark', -0.55, 1.12, 0.196, 0.55, 1.55, 0.206, { col: '#1b2023', bev: 0.004 }); gauge(K, -0.42, 1.36, 0.206, 0, 0.088, 0.78); gauge(K, -0.20, 1.36, 0.206, 0, 0.088, 0.55); K.screen(0, 0.20, 1.385, 0.212, 0, 0.42, 0.24, { frame: 0.014 }); for (let k = 0; k < 4; k++) K.box('glow', 0.03 + k * 0.10, 1.180, 0.206, 0.10 + k * 0.10, 1.205, 0.211, { col: k < 3 ? [0.35, 2.1, 1.2] : [0.10, 0.22, 0.18], bev: 0 }); K.sign('高圧', -0.42, 1.18, 0.208, 0, 0.17, 0.05, { bg: '#e9e7e0' }); K.sign('供給', -0.20, 1.18, 0.208, 0, 0.17, 0.05, { bg: '#e9e7e0' });
    // hose hooks: a coil each side with its suit coupling in the holster
    for (const s of [-1, 1]) { const cx = s * 0.36, H = []; K.cyl('steel', cx, 0.90, 0.20, 0.045, 0.16, { axis: 'z', col: '#8d9398', seg: 14 }); K.torus('paint', cx, 0.90, 0.355, 0.075, 0.012, { axis: 'z', seg: 18, rs: 6, col: DK }); for (let i = 0; i <= 60; i++) { const a = i / 60 * PI * 2 * 3.5 + (s > 0 ? 0 : PI), r = 0.170 + 0.012 * Math.sin(i * 0.9 + s); H.push([cx + Math.cos(a) * r, 0.80 + Math.sin(a) * r * 1.12, 0.235 + i * 0.0017]); } H.push([cx + s * 0.03, 0.62, 0.36], [0.05 * s, 0.70, 0.33], [0.05 * s, 0.86, 0.30]); K.tube('rub', H, 0.0165, { col: s > 0 ? '#b4551c' : '#2b2f33', seg: 7 }); K.cyl('steel', 0.05 * s, 0.86, 0.30, 0.030, 0.10, { col: '#c3c8cb', seg: 14 }); K.torus('paint', 0.05 * s, 0.90, 0.30, 0.038, 0.009, { seg: 16, rs: 6, col: s > 0 ? '#b3261c' : '#27507e' }); }
    K.box('paint', -0.11, 0.955, 0.20, 0.11, 0.975, 0.36, { col: ST, bev: 0.004 }); K.sign('残量を確かめ 満タンまで離れない', 0, 0.50, 0.203, 0, 1.06, 0.085, { bg: YEL, fg: '#17181a' }); gateValve(K, [0.80, 0.80, 0.02], 0.030, [0, 1, 0], 0, '#b3261c'); K.tube('steel', [[0.80, 0.185, 0.02], [0.80, 1.05, 0.02]], 0.020, { col: '#9aa0a5', seg: 9 });
    // hand rail in front: hold on while filling, wheels keep out
    for (const s of [-1, 1]) K.tube('paint', bend([[s * 0.98, 0.18, 0.30], [s * 0.98, 1.02, 0.42], [s * 0.98, 1.02, 0.78], [s * 0.98, 0.05, 0.86]], 0.12, 5), 0.021, { col: YEL, seg: 9 });
    // sign on a mast: lit box seen from afar, beacon
    K.tube('paint', [[-0.97, 1.92, -0.37], [-0.97, 2.98, -0.37]], 0.034, { col: DK, seg: 10 }); K.tube('paint', [[0.97, 1.92, -0.37], [0.97, 2.98, -0.37]], 0.034, { col: DK, seg: 10 }); K.box('paint', -1.04, 2.22, -0.45, 1.04, 2.94, -0.29, { col: DK, bev: 0.02, step: 1 }); for (const [d, a] of [[-0.288, 0], [-0.452, PI]]) K.sign('酸素  O₂', 0, 2.58, d, a, 1.98, 0.62, { sub: 'OXYGEN STATION ' + String(no).padStart(2, '0'), bg: '#1f6152', fg: '#f3f7f5', lit: 0.55 });
    K.box('glow', -0.96, 2.20, -0.40, 0.96, 2.212, -0.34, { col: [2.3, 2.7, 2.5], bev: 0 }); K.cyl('paint', 0, 2.94, -0.37, 0.05, 0.05, { col: DK, seg: 12 }); K.sphere('beacon', 0, 3.03, -0.37, 0.055, { seg: 12, rings: 7, col: [0.25, 2.6, 1.6] });
    K.lamp(0, 2.15, 0.25, 7, '#dffcf0', { dir: [0, -0.92, 0.38], r: 9 });
  });
}
