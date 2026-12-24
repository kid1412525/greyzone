// GREYZONE — people in space suits (宇宙基地). suitUp(bot) may be called at any time, also more than once.
// suitProp(group, …) puts an empty suit into the map: sitting against a wall, lying on its face, hanging on a wall bracket.
import { DATA, DUST, loadMore } from './assets.js';
import { suitOutfit, suitParts, p } from './wardrobe.js';
import { stillFigure } from './view.js';
/** Everybody on an airless map wears one: call for every bot when it appears (space-rt.js rt.suitUp). */
export function suitUp(b) {
  if (b.suit) return; b._suit = true; DUST.value = 1; b.suit = suitOutfit; b.suitWait = !DATA.bin.has('suit');
  loadMore('suit').then(() => { b.suitWait = false; if (b.v) { const v = b.v; b.v = null; v.dispose(); b.body?.(); } }).catch((e) => { console.warn('[chars] suit', e); b.suit = null; b.suitWait = false; });
}
// joints: hips, shoulders, head, elbows, hands, knees, feet (left, right); z forward, the wall is behind
const POSES = {
  sit: { p: [[0.10, 0.175, 0.02], [-0.10, 0.175, 0.02], [0.205, 0.672, -0.075], [-0.205, 0.672, -0.075], [0.035, 0.905, 0.045], [0.345, 0.445, -0.005], [-0.345, 0.450, 0.020], [0.385, 0.190, 0.090], [-0.225, 0.330, 0.225], [0.170, 0.150, 0.405], [-0.190, 0.470, 0.275], [0.225, 0.105, 0.785], [-0.205, 0.100, 0.395]], feet: [0.12, 0.05] },
  lie: { p: [[0.10, 0.165, 0], [-0.10, 0.175, 0], [0.205, 0.180, 0.520], [-0.205, 0.205, 0.515], [0.035, 0.165, 0.775], [0.405, 0.105, 0.700], [-0.415, 0.120, 0.360], [0.355, 0.075, 0.960], [-0.430, 0.075, 0.105], [0.155, 0.110, -0.385], [-0.300, 0.110, -0.325], [0.205, 0.095, -0.770], [-0.215, 0.095, -0.700]], feet: [1.05, 0.95] },
  hang: { p: [[0.10, 1.000, 0.003], [-0.10, 1.000, 0.003], [0.200, 1.523, -0.018], [-0.200, 1.523, -0.018], [0.040, 1.735, 0.110], [0.262, 1.250, 0.010], [-0.275, 1.250, -0.010], [0.225, 1.000, 0.085], [-0.290, 0.990, 0.030], [0.112, 0.622, 0.085], [-0.120, 0.618, 0.055], [0.105, 0.240, 0.010], [-0.155, 0.240, -0.045]], feet: [0.58, 0.52], hang: true },
};
/** pose: sit | lie | hang · kind: colours (none = white of the station, scav, pmc, player, escort, boss) · x y z: point on the ground, for sit and hang 0.46 m in front of the wall · yaw: direction the suit looks in. Returns the object (dispose() when the map goes). No collision box: roughly 0.8 x 1.0 x 1.2 (sit), 0.9 x 0.45 x 1.9 (lie), 0.9 x 2.0 x 0.7 (hang). */
export function suitProp(group, { pose = 'sit', kind = 'none', x = 0, y = 0, z = 0, yaw = 0, far } = {}) {
  DUST.value = 1; const P = POSES[pose] || POSES.sit, o = { dispose() { this.gone = true; this.object?.dispose(); }, object: null };
  loadMore('suit').then(() => { if (o.gone || !DATA.bin.has('suit')) return; const L = o.object = stillFigure({ list: pose === 'hang' ? [...suitParts(kind, false), p('eva_rack')] : suitParts(kind, false), bind: 'eva', points: P, far }); L.position.set(x, y, z); L.rotation.y = yaw; group.add(L); }).catch((e) => console.warn('[chars] suit', e)); return o;
}
