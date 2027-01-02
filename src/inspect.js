// ============================================================
// GREYZONE — weapon inspect ("武器を眺める").
// updateInspect(): player-side state machine (start / interrupt / progress, sound cues).
// inspectPose():   guns — turned to show both sides, then a quick magazine check. Layered on top of the normal pose.
// Blades have their own inspect clip in melee-sets.js (played by melee-motion.js).
// ============================================================
import { damp } from './utils.js';
import { sample, seg } from './motion.js';
import { motionSet } from './melee-motion.js';
import { isMasterLive } from './master-custom.js';
import { weaponId } from './weapon-stats.js';

const GUN_DUR = 3.6;
// MASTER CUSTOM の専用の確認モーション（初回完成した銃）: 掲げて両面を長く見せ、銃口を上げて締める
const MASTER_DUR = 4.6;
const MASTER_CUES = [[0.04, 'firemode', { volume: 0.25, pitch: 0.7 }], [0.5, 'firemode', { volume: 0.2, pitch: 1.25 }], [0.74, 'master_done', { volume: 0.22, pitch: 1.5 }]];
const NO_MAG = new Set(['shotgun', 'revolver']);
// sound cues: [progress, sfx, {opts}]
const GUN_CUES = [[0.05, 'firemode', { volume: 0.25, pitch: 0.8 }], [0.66, 'mag_out', { volume: 0.45 }], [0.79, 'mag_in', { volume: 0.5 }]];

/**
 * Player hook: call once per frame before vm.update. Returns progress 0..1 or -1.
 * ctx: { ads (bool, wants ADS this frame), sprint (bool) }
 */
export function updateInspect(P, dt, input, controls, ctx = {}) {
  const g = P.game, vm = g.vm;
  let I = P.inspect;
  const busy = !controls || P.dead || !vm.gun || P.reload || P.med || P.swing || P.switchT > 0 || P.vault || P.ammoMenu
    || ctx.ads || P.pumpT >= 0 || g.throwables?.busy;   // no inspect while a throwable is out
  if (I && (busy || vm.kind !== I.kind || input.pressed('fire') || input.down('ads') || input.pressed('reload'))) I = P.inspect = null;
  if (!I && controls && !busy && input.pressed('inspect')) {
    const c = vm.gun.group.userData.melee ? motionSet(vm.mdef?.motion || vm.kind).inspect : null;
    const held = g.profile?.equip?.[P.slot], mc = !c && isMasterLive() && !!held && !!g.profile.master?.first?.[weaponId(held)];
    vm.mcInsp = mc;
    I = P.inspect = { t: 0, dur: c ? c.dur : mc ? MASTER_DUR : GUN_DUR, kind: vm.kind, cue: 0, cues: c ? c.cues || [] : mc ? MASTER_CUES : GUN_CUES };
  }
  if (!I) return -1;
  I.t += dt;
  const k = I.t / I.dur;
  while (I.cue < I.cues.length && k >= I.cues[I.cue][0]) { const c = I.cues[I.cue++]; try { g.audio.sfx(c[1], c[2]); } catch (e) { /* */ } }
  if (k >= 1) { P.inspect = null; return -1; }
  return k;
}

// holder-space offsets over the inspect: [progress, x, y, z, rx, ry, rz]
const GUN = [[0, 0, 0, 0, 0, 0, 0], [0.18, -0.08, 0.06, -0.02, 0.1, 0.85, 0.25], [0.36, -0.08, 0.06, -0.02, 0.12, 0.95, 0.28], [0.46, -0.1, 0.06, -0.04, 0.2, -0.5, 0.6],
  [0.58, -0.1, 0.06, -0.04, 0.18, -0.55, 0.65], [0.66, -0.07, 0.05, -0.03, 0.3, 0.1, -0.7], [0.84, -0.07, 0.05, -0.03, 0.32, 0.08, -0.72], [1, 0, 0, 0, 0, 0, 0]];
const GUN_MC = [[0, 0, 0, 0, 0, 0, 0], [0.14, -0.1, 0.09, -0.06, 0.05, 1.0, 0.1], [0.34, -0.11, 0.1, -0.07, 0.04, 1.2, 0.18], [0.48, -0.1, 0.08, -0.05, 0.15, -0.55, 0.55],
  [0.66, -0.11, 0.09, -0.06, 0.12, -0.7, 0.75], [0.76, -0.12, 0.05, -0.02, 0.75, 0.25, -0.2], [0.88, -0.12, 0.06, -0.02, 0.8, 0.22, -0.24], [1, 0, 0, 0, 0, 0, 0]];
// 弾倉が上に載る銃（紅蜂）: 弾倉の確認は、少し前へ出して上の面を見せたまま行う。GUN のように左へ倒すと、上へ伸ばした左腕が画面の前を横切って銃を隠す
const GUN_TOP = [...GUN.slice(0, 5), [0.66, -0.05, -0.02, -0.22, 0.2, 0.65, 0.45], [0.84, -0.05, -0.02, -0.22, 0.22, 0.63, 0.43], GUN[7]];
const _o = [];

/**
 * ViewModel hook for guns (call after the base pose is built, before weapon switch / lean).
 * Mutates pos; returns [rx, ry, rz]. vm.inspMag = how far the support hand has gone to the magazine.
 */
export function inspectPose(vm, s, pos, rx, ry, rz) {
  const G = vm.gun;
  if (vm._ig !== G) { vm._ig = G; vm._iw = 0; vm._ik = -1; }
  const active = s.inspect >= 0;
  if (active) vm._ik = s.inspect;
  vm._iw = damp(vm._iw, active ? 1 : 0, active ? 30 : 14, s.dt);
  vm.inspMag = 0;
  if (!active && vm._iw < 0.002) return [rx, ry, rz];
  const k = vm._ik, w = vm._iw, P = sample(vm.mcInsp ? GUN_MC : G.topMag ? GUN_TOP : GUN, k, _o);
  pos.x += P[0] * w; pos.y += P[1] * w; pos.z += P[2] * w; rx += P[3] * w; ry += P[4] * w; rz += P[5] * w;
  // magazine check: down a little to see the rounds, seated again
  if (!vm.mcInsp && !NO_MAG.has(vm.kind) && vm.magBase && G.mag && s.reload < 0) {
    vm.inspMag = (seg(k, 0.595, 0.655) - seg(k, 0.84, 0.90)) * w;
    const m = (seg(k, 0.655, 0.70) - seg(k, 0.76, 0.805)) * w, up = G.topMag ? -0.45 : 1;
    if (m > 0.001) G.mag.position.set(vm.magBase.x - m * 0.01, vm.magBase.y - m * 0.07 * up, vm.magBase.z + m * 0.015);
  }
  return [rx, ry, rz];
}
