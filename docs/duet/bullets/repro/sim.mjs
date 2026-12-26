// 弾の処理の再現台。fireBullet / arcPoint / stepBullets / stepBullet / landBullet は main.js の文字をそのまま切り出して動かす。
// 当たり判定・弾道・敵・ボスの道具・対戦・射撃場・任務は src/ の本物を読み込む。敵の体は、模型がない時に bot-hit.js が使う球の判定。
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { Vector3 } from './hooks.mjs';
export const V = Vector3, root = path.resolve(process.env.GZ || '../gz'), imp = (f) => import(root + '/src/' + f);
export const { ITEMS } = await imp('items.js'), C = await imp('combat.js'), W = await imp('weapon-stats.js'), { Physics } = await imp('physics.js'), { rayBot } = await imp('bot-hit.js'), KIT = await imp('boss-kit.js'), U = await imp('utils.js');
const T = await imp('terrain.js'); T.setTerrainProfile('flat', Object.assign(() => 0, { maxH: 0 }));   // 平らな地面
const cut = (s) => { const a = s.indexOf('  fireBullet(origin'), b = s.indexOf('  // ------------------------------------------------ per-frame raid logic'); return s.slice(a, b); };
const mk = (src) => new Function('THREE', 'ITEMS', 'resolveHit', 'rayHumanoid', 'ballisticsOf', 'bulletSpeed', 'falloffMul', 'rayBot', 'kitShot', 'clamp', 'hitPower', 'aimRange', 'metaHit', '_tmp', 'BULLET_STEPS', `return class {${cut(src)}}`)(
  { Vector3 }, ITEMS, C.resolveHit, C.rayHumanoid, W.ballisticsOf, W.bulletSpeed, W.falloffMul, rayBot, KIT.kitShot, U.clamp, () => 1, () => null, () => {}, new V(), [0, 12, 30, 60, 100, 150, 210, 280, 350, 420]);
export const NEW = mk(fs.readFileSync(root + '/src/main.js', 'utf8')), OLD = mk(execFileSync('git', ['-C', root, 'show', '2169c79:src/main.js'], { encoding: 'utf8', maxBuffer: 1e8 }));
export function game(K = NEW, o = {}) {
  const g = new K(); g.log = []; g.time = 0; g.state = 'raid'; g.phys = new Physics(); g.bullets = []; g.bots = { bots: [] };
  const L = (k) => (...a) => g.log.push({ t: g.time, k, a });
  g.audio = { sfx: (n, q) => g.log.push({ t: g.time, k: 'sfx:' + n, a: [q] }), gunshot() {} }; g.effects = { tracer: L('tracer'), impact: L('impact'), blood: L('blood'), armorSpark: L('spark'), muzzleWorld() {}, casing() {} }; g.hud = { hitMarker: L('marker'), toast() {}, killFeed() {} };
  g.camShake = L('shake'); g.onNoise = () => {}; g.glass = { panes: [] }; g.storyRun = true;
  const P = g.player = { faction: 'player', pos: new V(0, 0, 0), vel: new V(), facing: 0, crouchK: 0, alive: true, adsK: 0, eye: new V(0, 1.62, 0), hurt: (part, res, from, by) => g.log.push({ t: g.time, k: 'P.hurt', a: [part, res, from, by] }), chestPos(q) { return q.set(this.pos.x, this.pos.y + 1.3, this.pos.z); } };
  g.move = o.move || (() => {});
  g.frame = (dt = 1 / 60, act) => { g.time += dt; g.move(dt); P.eye.set(P.pos.x, P.pos.y + 1.62, P.pos.z); act?.(); g.stepBullets?.(dt); };   // main.js updateRaid と同じ順: 自分・敵が動く → 撃つ → 弾が進む
  g.run = (n, dt) => { for (let i = 0; i < n; i++) g.frame(dt); };
  return g;
}
export function foe(g, x, z, o = {}) { const b = { faction: 'scav', alive: true, name: '敵', pos: new V(x, 0, z), vel: new V(), yaw: 0, crouch: 0, hurt: (part, res, from, by) => g.log.push({ t: g.time, k: 'B.hurt', a: [part, res, from, by], b }), hear: (p, r, by) => g.log.push({ t: g.time, k: 'hear', a: [new V().copy(p), r, by], b }), ...o }; g.bots.bots.push(b); return b; }
export const dirTo = (a, b) => new V().copy(b).sub(a).normalize(), f2 = (v, n = 2) => (v == null ? '-' : (+v).toFixed(n));
