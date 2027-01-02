// ============================================================
// GREYZONE — 射撃場 / SHOOTING RANGE (hideout).
// A small map ('range') run on the normal raid engine with game.rangeMode = true:
// no bots, no loot, no extracts, no XP / stats / insurance (endRaid is diverted to exitRange,
// the profile is restored from a snapshot taken on entry — see src/ui/range-ui.js).
//  • Steel plates at 10 / 25 / 50 / 100 / 200 m that ring and swing when hit.
//  • Pop-up mannequins (15 / 30 / 60 / 120 m, some moving) with the humanoid hitboxes of combat.js:
//    hit part + damage (optional body armour / helmet on the dummies), they drop and pop back up.
//  • Floating damage numbers, a readout panel (distance, part, damage, accuracy).
//  • Terminals on the firing line [F]: infinite ammo, ammo type, dummy armour, timer drill, reset.
//  • Exit door at the back [F] (or Esc → pause menu) returns to the hideout.
// Hit detection wraps game.fireBullet for the player's shots while the range is active.
// ============================================================
import { FOE_HP } from './hp-scale.js';
import { hpn } from './hp-scale.js';
import { falloffMul } from './weapon-stats.js';   // damage falloff on dummies
import * as THREE from 'three';
import { newStats, addShot, addHit, addDamage, LabPanel } from './range-lab.js';   // 着弾の履歴・反動グラフ・DPS
import { ITEMS } from './items.js';
import { resolveHit, rayHumanoid, PART_LABEL } from './combat.js';
import { wstats } from './mods.js';
import { canvasTexture, glowTexture, clamp, damp, rand, shuffle } from './utils.js';

export const RANGE_HALF = 214;
export const rangeHeight = () => 0;
const PI = Math.PI;
const BEST_KEY = 'greyzone_range_best';

const PLATES = [
  { d: 10, x: -6, r: 0.22 }, { d: 25, x: -4.2, r: 0.28 }, { d: 50, x: -2.4, r: 0.36 }, { d: 100, x: 2.2, r: 0.5 }, { d: 200, x: 0, r: 0.8 },
];
const DUMMIES = [
  { d: 15, x: 5, move: 0 }, { d: 30, x: 7.5, move: 1.6 }, { d: 60, x: -8, move: 2.6 }, { d: 120, x: -6, move: 3.2 },
  { d: 20, x: 10.5, move: 0, vary: true },   // 距離を変えられる標的
];
const VARY_D = [5, 10, 20, 35, 50, 75, 100, 150, 200];
const MOVES = [
  { label: '標準', k: 1, vary: 0 }, { label: '全部動かす', k: 1, vary: 1.8 }, { label: '高速', k: 2, vary: 1.8 }, { label: '停止', k: 0, vary: 0 },
];
const ARMOR = [
  { label: 'なし', armor: null, helmet: null },
  { label: 'Lv3（番犬・防弾ヘルメット）', armor: 'ar_patrol', helmet: 'hm_ball' },
  { label: 'Lv4（重装甲・重装ヘルメット）', armor: 'ar_heavy', helmet: 'hm_heavy' },
];

// ------------------------------------------------------------ build
export function buildRange(w) {
  w.half = RANGE_HALF;
  const rt = new RangeRuntime(w);
  w.rt = rt;
  w.mapView = MAP_VIEW;
  // ground: mown grass / gravel strip
  const tex = canvasTexture(256, (c, W, H) => {
    c.fillStyle = '#5d6446'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { const v = Math.random(); c.fillStyle = `rgba(${v < 0.5 ? '40,52,30' : '120,128,90'},${0.15 + Math.random() * 0.25})`; c.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 2 + Math.random() * 4); }
  }, { repeat: 120 });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  g.receiveShadow = true; w.objects.add(g);
  w.B(-16, 0, -212, 16, 0.02, -1, 'floor', { collide: false, color: '#9a9480', uvs: 0.15 });   // gravel lanes
  // shooting shed
  w.B(-14, 0, -1, 14, 0.06, 14, 'concrete', { collide: false, uvs: 0.3 });
  w.B(-14.3, 3.4, -1.6, 14.3, 3.65, 14.3, 'concreteDark');
  w.wall('x', 14, -14.15, 14.15, 0, 3.4, 0.3, 'concrete', [{ at: 0, w: 1.6, y0: 0, y1: 2.3 }]);
  w.wall('z', -14, -1, 13.85, 0, 3.4, 0.3, 'concrete');
  w.wall('z', 14, -1, 13.85, 0, 3.4, 0.3, 'concrete');
  for (const x of [-14, -7, 0, 7, 14]) w.C(x, 0, -1.4, 0.3, 3.4, 0.3, 'metal');
  w.B(-13.85, 0.004, -0.25, 13.85, 0.07, -0.05, 'paint', { collide: false, color: '#d8b030' });   // firing line
  for (const x of [-10.5, -6.5, -2.5, 2.5, 6.5, 10.5]) { w.C(x, 0, -0.7, 2.2, 0.9, 0.7, 'wood'); w.C(x, 0.9, -0.7, 2.3, 0.05, 0.8, 'paint', { color: '#2c2a26', collide: false }); }
  // terminal table + exit door frame
  w.C(0.8, 0, 5.4, 15.6, 0.95, 0.8, 'paint', { color: '#4a5048' });
  w.B(-0.95, 2.3, 13.75, 0.95, 2.55, 13.8, 'paint', { color: '#c8a020', collide: false });
  // berms + backstop
  for (const x of [-19, 19]) w.B(x - 2, 0, -214, x + 2, 3.2, 0, 'sandbag', { uvs: 0.15 });
  w.B(-21, 0, -222, 21, 10, -214, 'sandbag', { uvs: 0.15 });
  w.B(-21, 0, -214, -14, 3.4, -1, 'sandbag', { visible: false });
  w.B(14, 0, -214, 21, 3.4, -1, 'sandbag', { visible: false });
  // distance boards
  for (const d of [10, 25, 50, 75, 100, 150, 200]) rt.board(-15.6, d);
  for (const p of PLATES) rt.addPlate(p);
  for (const d of DUMMIES) rt.addDummy(d);
  rt.addTerminals();
  w.extracts = [];
  w.playerSpawns = [{ name: '射撃場', x: 0, z: 3, yaw: 0 }];
}

// ------------------------------------------------------------ runtime
export class RangeRuntime {
  constructor(w) {
    this.w = w; this.game = null;
    this.plates = []; this.dummies = []; this.terms = [];
    this.inf = true; this.armorIdx = 0; this.moveIdx = 0; this.lab = newStats(); this.panel = null;
    this.shots = 0; this.hits = 0; this.last = null;
    this.drill = { state: 'idle', t: 0, seq: [], i: 0, misses: 0, best: loadBest() };
    this.nums = [];
    this.t = 0;
    this.mats = {
      plate: new THREE.MeshStandardMaterial({ color: '#e6e4dc', roughness: 0.45, metalness: 0.5, emissive: new THREE.Color('#ff3020'), emissiveIntensity: 0 }),
      post: new THREE.MeshStandardMaterial({ color: '#3a3c3a', roughness: 0.7, metalness: 0.5 }),
      dummy: new THREE.MeshStandardMaterial({ color: '#b89a6a', roughness: 0.8 }),
      vest: new THREE.MeshStandardMaterial({ color: '#2f3a30', roughness: 0.8 }),
      lit: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb020').multiplyScalar(2.2), toneMapped: false }),
    };
  }

  board(x, d) {
    const tex = canvasTexture(64, (c, W, H) => {
      c.fillStyle = '#1e2226'; c.fillRect(0, 0, W, H); c.fillStyle = '#c8a020'; c.fillRect(0, H - 10, W, 10);
      c.fillStyle = '#ece8dc'; c.font = 'bold 74px "Bahnschrift", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${d}m`, W / 2, H * 0.44);
    }, { w: 256, h: 128 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
    m.position.set(x, 2.2, -d); m.rotation.y = 0.35; this.w.objects.add(m);
    this.w.C(x, 0, -d - 0.05, 0.12, 1.8, 0.08, 'metal');
  }

  addPlate(p) {
    const w = this.w, y = 1.35, z = -p.d;
    w.C(p.x, 0, z - 0.25, 0.12, y - p.r, 0.12, 'metal');
    w.B(p.x - p.r - 0.1, y - p.r - 0.1, z - 0.3, p.x + p.r + 0.1, y - p.r, z - 0.2, 'metal', { collide: false });
    const pivot = new THREE.Group(); pivot.position.set(p.x, y + p.r + 0.05, z); w.objects.add(pivot);
    const mat = this.mats.plate.clone();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 0.03, 28).rotateX(PI / 2), mat);
    disc.position.y = -p.r - 0.05; disc.castShadow = true; pivot.add(disc);
    const chain = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.02), this.mats.post); chain.position.y = -0.04; pivot.add(chain);
    const s = p.r * 0.86;
    const box = w.B(p.x - s, y - s, z - 0.025, p.x + s, y + s, z + 0.025, 'metal', { visible: false });
    const plate = { kind: 'plate', d: p.d, name: `鋼板 ${p.d}m`, x: p.x, y, z, r: p.r, box, pivot, mat, swing: 0, flash: 0 };
    if (box) box.rangeTarget = plate;
    this.plates.push(plate);
  }

  addDummy(d) {
    const w = this.w, z = -d.d;
    if (!d.vary) w.B(d.x - (d.move || 0) - 0.8, 0, z - 0.25, d.x + (d.move || 0) + 0.8, 0.12, z + 0.25, 'rust', { collide: false });   // rail / base
    const root = new THREE.Group(); root.position.set(d.x, 0.12, z); w.objects.add(root);
    const body = new THREE.Group(); root.add(body);
    const M = this.mats.dummy, part = (geo, x, y, zz = 0, mat = M) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zz); m.castShadow = true; body.add(m); return m; };
    for (const sx of [-0.12, 0.12]) part(new THREE.BoxGeometry(0.2, 0.86, 0.22), sx, 0.43);
    part(new THREE.BoxGeometry(0.42, 0.34, 0.26), 0, 1.03);
    part(new THREE.BoxGeometry(0.46, 0.4, 0.28), 0, 1.36);
    part(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), 0, 1.53);
    part(new THREE.SphereGeometry(0.13, 16, 12), 0, 1.65);
    for (const sx of [-0.3, 0.3]) part(new THREE.BoxGeometry(0.12, 0.52, 0.13), sx, 1.24, 0.06);
    const vest = part(new THREE.BoxGeometry(0.5, 0.62, 0.32), 0, 1.24, 0, this.mats.vest); vest.visible = false;
    const helm = part(new THREE.SphereGeometry(0.15, 14, 8, 0, PI * 2, 0, PI / 2), 0, 1.66, 0, this.mats.vest); helm.visible = false;
    const tint = new THREE.MeshStandardMaterial({ color: '#b89a6a', roughness: 0.8, emissive: new THREE.Color('#ff3020'), emissiveIntensity: 0 });
    body.traverse((m) => { if (m.isMesh && m.material === M) m.material = tint; });
    const dummy = {
      kind: 'dummy', d: d.d, vary: !!d.vary, name: d.vary ? `距離切替標的 ${d.d}m` : `人型標的 ${d.d}m${d.move ? '（移動）' : ''}`, base: d.x, move: d.move || 0, phase: rand(0, 6), z,
      root, body, vest, helm, tint, pos: new THREE.Vector3(d.x, 0.12, z), k: 1, up: true, downT: 0, dmg: {}, total: 0, flash: 0, armor: null, helmet: null,
    };
    this.dummies.push(dummy);
  }

  addTerminals() {
    const w = this.w;
    const T = [
      { id: 'inf', x: -4, title: '無限弾薬', en: 'INF AMMO' }, { id: 'ammo', x: -2, title: '弾種切替', en: 'AMMO TYPE' },
      { id: 'armor', x: 0, title: '標的の防具', en: 'TARGET ARMOR' }, { id: 'drill', x: 2, title: 'タイマードリル', en: 'TIMER DRILL' },
      { id: 'reset', x: 4, title: '記録リセット', en: 'RESET' },
      { id: 'dist', x: 6, title: '標的の距離', en: 'DISTANCE' }, { id: 'move', x: 8, title: '移動標的', en: 'MOVING' },
      { id: 'armory', x: -6.4, title: '武器庫', en: 'ARMORY' },   // all weapons / all parts (src/ui/range-armory.js)
    ];
    for (const t of T) {
      const tex = canvasTexture(64, (c, W, H) => {
        c.fillStyle = '#16191b'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c8a020'; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6);
        c.fillStyle = '#e6e2d6'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = 'bold 40px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'; c.fillText(t.title, W / 2, H * 0.4, W - 20);
        c.font = '20px "Bahnschrift", sans-serif'; c.fillStyle = '#c8a020'; c.fillText(t.en, W / 2, H * 0.76, W - 20);
      }, { w: 256, h: 128 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.12), [this.mats.post, this.mats.post, this.mats.post, this.mats.post, new THREE.MeshStandardMaterial({ map: tex, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: 0.35 }), this.mats.post]);
      m.position.set(t.x, 1.3, 5.2); m.rotation.x = -0.35; m.rotation.y = PI; w.objects.add(m);
      this.terms.push({ ...t, pos: new THREE.Vector3(t.x, 1.25, 5.0) });
    }
    this.terms.push({ id: 'exit', title: '出口', pos: new THREE.Vector3(0, 1.2, 13.6) });
  }

  // ---------------- lifecycle
  start(game) {
    this.game = game;
    this.shots = 0; this.hits = 0; this.last = null; this.t = 0;
    this.drill.state = 'idle';
    this.lab = newStats(); this.moveIdx = 0; this.setDistance(VARY_D[2]);
    // 反動の記録（player.js はこの配列を置いた時だけ書く）。撃った瞬間の照準も一緒に取る
    game.recoilLog = { push: (e) => { const P = game.player; addShot(this.lab, e, P, buildSig(P.item)); } };
    for (const d of this.dummies) this.raise(d);
    this.applyArmor();
    this.mountHUD();
    this.hookFire(game);
    return [];
  }

  stop() {
    const g = this.game;
    if (g && this._fireHooked) {
      if (this._prevFire) Object.defineProperty(g, 'fireBullet', this._prevFire); else delete g.fireBullet;
      delete g.rangeStep; delete g.recoilLog;
      this._fireHooked = false;
    }
    this.hud?.remove(); this.hud = null;
    this.numBox?.remove(); this.numBox = null; this.nums = [];
    this.panel?.remove(); this.panel = null;
    this.drill.state = 'idle';
  }

  hookFire(game) {
    if (this._fireHooked) return;
    this._prevFire = Object.getOwnPropertyDescriptor(game, 'fireBullet');
    const orig = game.fireBullet;
    const self = this;
    game.fireBullet = function (origin, dir, ammoId, shooter, wdef, withFx = true) {
      if (game.rangeMode && shooter === game.player && withFx) self.shots++;
      return orig.call(this, origin, dir, ammoId, shooter, wdef, withFx);
    };
    game.rangeStep = (b, sa, sd, mT, w) => (game.rangeMode ? self.onStep(b, sa, sd, mT, w) : false);   // 的への当たりは弾が届いた時
    this._fireHooked = true;
  }

  // ---------------- hits
  /** One stretch of a round in flight. True when a dummy stopped it. */
  onStep(b, sa, sd, mT, wall) {
    let maxT = mT, hitD = null, hp = null;
    for (const d of this.dummies) {
      if (!d.up || d.k < 0.85) continue;
      const h = rayHumanoid(sa.x, sa.y, sa.z, sd.x, sd.y, sd.z, maxT, d.pos, 0, 0);
      if (h && h.t < maxT) { maxT = h.t; hitD = d; hp = h; }
    }
    if (hitD) { this.hitDummy(hitD, hp.part, b.ammoId, b.s + maxT, sa.clone().addScaledVector(sd, maxT), b.withFx); return true; }
    if (!wall) return false;
    const plate = wall.box?.rangeTarget;
    if (plate) this.hitPlate(plate, b.ammoId, b.s + wall.t, sa.clone().addScaledVector(sd, wall.t), b.withFx);
    else if (b.withFx && this.drill.state === 'run') this.drill.misses++;
    return false;
  }

  hitPlate(p, ammoId, dist, point, first) {
    const g = this.game, a = ITEMS[ammoId] || {};
    p.swing = Math.min(1, p.swing + 0.6); p.flash = 1;
    g.audio?.sfx('impact_metal', { pitch: 1.55 + Math.random() * 0.15, volume: clamp(1.1 - p.d / 400, 0.45, 1) });
    g.hud?.hitMarker?.(true);
    addHit(this.lab, { target: p.name, part: '鋼板', dist, dmg: a.dmg, x: point.x - p.x, y: point.y - p.y });
    this.record({ target: p.name, dist, part: '鋼板', dmg: a.dmg * (a.pellets ? 1 : 1), pen: null, ammo: a.short || a.name || '—' }, point, first, '#ffd27a', `${hpn(a.dmg)}`);
    this.drillHit(p);
  }

  hitDummy(d, part, ammoId, dist, point, first) {
    const g = this.game, a = ITEMS[ammoId] || {};
    const pi = g.player?.item, ws = pi && wstats(pi), res = resolveHit(ammoId, part, d.armor, d.helmet, ws ? falloffMul(ws, dist) : 1, ws?.pierce || 0);   // damage falloff (weapon-stats.js)
    d.dmg[part] = (d.dmg[part] || 0) + res.dmg; d.total += res.dmg; d.flash = 1;
    if (res.protectedBy && !res.penetrated) { g.effects?.armorSpark?.(point); g.audio?.sfx(res.protectedBy === 'helmet' ? 'impact_helmet' : 'impact_armor', { pos: point }); }
    else g.audio?.sfx('impact_flesh', { volume: 0.7 });
    g.hud?.hitMarker?.(res.penetrated);
    const prot = res.protectedBy ? (res.penetrated ? `${res.protectedBy === 'helmet' ? 'ヘルメット' : 'アーマー'}貫通` : `${res.protectedBy === 'helmet' ? 'ヘルメット' : 'アーマー'}で阻止`) : '防具なし';
    const col = part === 'head' ? '#ff6a50' : res.penetrated ? '#ffe2a0' : '#9ac8ff';
    this.record({ target: d.name, dist, part: PART_LABEL[part] || part, dmg: res.dmg, pen: prot, ammo: a.short || a.name || '—' }, point, first, col, `${hpn(res.dmg)}${part === 'head' ? ' 頭' : ''}`);
    const dead = (d.dmg.head || 0) >= 35 * FOE_HP || (d.dmg.thorax || 0) >= 85 * FOE_HP || d.total >= 320 * FOE_HP;
    addHit(this.lab, { target: d.name, part: PART_LABEL[part] || part, dist, dmg: res.dmg, x: point.x - d.pos.x, y: point.y - d.pos.y - 1.25 });
    addDamage(this.lab, d, res.dmg, this.t, dead);
    if (dead) { d.up = false; d.downT = 2.6; g.hud?.killFeed?.(`${d.name} — 撃破（${PART_LABEL[part] || ''}）`); }
    this.drillHit(d);
  }

  record(info, point, first, col, text) {
    if (first) this.hits++;
    this.last = info;
    this.addNumber(point, text, col);
    this.renderHUD();
  }

  // ---------------- dummies
  raise(d) { d.up = true; d.dmg = {}; d.total = 0; if (d.armor) d.armor.dur = ITEMS[d.armor.id].maxDur; if (d.helmet) d.helmet.dur = ITEMS[d.helmet.id].maxDur; }
  applyArmor() {
    const A = ARMOR[this.armorIdx];
    for (const d of this.dummies) {
      d.armor = A.armor ? { id: A.armor, dur: ITEMS[A.armor].maxDur } : null;
      d.helmet = A.helmet ? { id: A.helmet, dur: ITEMS[A.helmet].maxDur } : null;
      d.vest.visible = !!A.armor; d.helm.visible = !!A.helmet;
    }
  }

  // ---------------- 距離を変えられる標的
  setDistance(m) {
    for (const d of this.dummies) if (d.vary) { d.d = m; d.z = -m; d.pos.z = -m; d.root.position.z = -m; d.name = `距離切替標的 ${m}m`; this.raise(d); }
  }
  get varyDistance() { return this.dummies.find((d) => d.vary)?.d; }

  // ---------------- drill
  startDrill() {
    const D = this.drill;
    const pool = [...this.plates, ...this.dummies];
    D.seq = shuffle(pool.slice()).slice(0, 6); D.i = 0; D.t = 3; D.misses = 0; D.state = 'count'; D.beep = 3;
    for (const d of this.dummies) this.raise(d);
    this.game.hud?.toast('タイマードリル：3秒後に開始 — 光った標的を順に撃て（6個）', 'info');
  }
  drillHit(target) {
    const D = this.drill;
    if (D.state !== 'run' || D.seq[D.i] !== target) return;
    D.i++;
    this.game.audio?.sfx('extract_tick', { pitch: 1.3 });
    if (D.i >= D.seq.length) {
      D.state = 'idle';
      const time = D.t, pen = D.misses * 1.0, score = time + pen;
      const nb = !D.best || score < D.best;
      if (nb) { D.best = score; saveBest(score); }
      D.result = { time, misses: D.misses, score };
      this.game.hud?.toast(`ドリル完了：${time.toFixed(2)}秒 ＋ ミス${D.misses}（+${pen.toFixed(0)}秒）＝ ${score.toFixed(2)}秒${nb ? '　★自己ベスト' : ''}`, 'good');
      this.game.audio?.sfx('keycard_ok');
    }
    this.renderHUD();
  }

  // ---------------- terminals
  interact(game, press) {
    const P = game.player, eye = P.eye, f = P.forward;
    let best = null, bs = Infinity;
    for (const o of this.terms) {
      const dx = o.pos.x - eye.x, dy = o.pos.y - eye.y, dz = o.pos.z - eye.z, d = Math.hypot(dx, dy, dz);
      if (d > 2.3) continue;
      const dot = (dx * f.x + dy * f.y + dz * f.z) / Math.max(d, 1e-3);
      if (dot < 0.6 && d > 0.9) continue;
      const s = d * (2 - dot);
      if (s < bs) { bs = s; best = o; }
    }
    if (!best) return '';
    const it = P.item, wd = it ? ITEMS[it.id] : null;
    switch (best.id) {
      case 'armory':
        if (press) game.openRangeArmory?.();
        return '<kbd>F</kbd> 武器庫を開く<em>（未解放も含む全武器・全アタッチメントを自由に組んで試射）</em>';
      case 'exit':
        if (press) game.exitRange?.();
        return '<kbd>F</kbd> 拠点へ戻る<em>（装備・弾薬は入場前の状態に戻る）</em>';
      case 'inf':
        if (press) { this.inf = !this.inf; game.audio?.sfx('uiClick'); this.renderHUD(); }
        return `<kbd>F</kbd> 無限弾薬を${this.inf ? '切る' : '入れる'}<em>（現在 ${this.inf ? 'ON：マガジン自動補充' : 'OFF：所持弾薬でリロード'}）</em>`;
      case 'ammo': {
        const list = wd?.caliber ? ammoList(wd.caliber) : [];
        if (!list.length) return '<span>弾種切替</span><em>（銃を構えていない）</em>';
        if (press) {
          const i = list.indexOf(it.ammoType), next = list[(i + 1) % list.length];
          it.ammoType = next; delete it.under; if (this.inf) it.loaded = wstats(it).mag;
          game.hud?.weaponChanged?.(it); game.audio?.sfx('reload_start');
          game.hud?.toast(`弾種：${ITEMS[next].name}（ダメージ ${hpn(ITEMS[next].dmg)} / 貫通 ${ITEMS[next].pen}）${this.inf ? '' : ' — 次のリロードから'}`, 'info');
          this.renderHUD();
        }
        return `<kbd>F</kbd> 弾種を切り替える<em>（${ITEMS[it.ammoType]?.short || ITEMS[it.ammoType]?.name || '—'} → 全${list.length}種）</em>`;
      }
      case 'armor':
        if (press) { this.armorIdx = (this.armorIdx + 1) % ARMOR.length; this.applyArmor(); game.audio?.sfx('uiClick'); this.renderHUD(); }
        return `<kbd>F</kbd> 人型標的の防具を切り替える<em>（現在 ${ARMOR[this.armorIdx].label}）</em>`;
      case 'dist': {
        const next = VARY_D[(VARY_D.indexOf(this.varyDistance) + 1) % VARY_D.length];
        if (press) { this.setDistance(next); game.audio?.sfx('uiClick'); this.renderHUD(); }
        return `<kbd>F</kbd> 標的の距離を ${next}m にする<em>（右端の標的・現在 ${this.varyDistance}m）</em>`;
      }
      case 'move':
        if (press) { this.moveIdx = (this.moveIdx + 1) % MOVES.length; game.audio?.sfx('uiClick'); this.renderHUD(); }
        return `<kbd>F</kbd> 標的の動きを切り替える<em>（現在 ${MOVES[this.moveIdx].label}）</em>`;
      case 'drill':
        if (press && this.drill.state === 'idle') this.startDrill();
        return this.drill.state === 'idle' ? `<kbd>F</kbd> タイマードリルを開始<em>（6標的・ミス1発 +1秒 — ベスト ${this.drill.best ? this.drill.best.toFixed(2) + '秒' : '—'}）</em>` : '<span>ドリル実行中</span>';
      case 'reset':
        if (press) { this.shots = 0; this.hits = 0; this.last = null; this.lab = newStats(); for (const d of this.dummies) this.raise(d); game.audio?.sfx('uiClick'); this.renderHUD(); }
        return '<kbd>F</kbd> 命中記録をリセット<em>（射撃数・命中率・着弾の履歴・反動グラフ・標的）</em>';
    }
    return '';
  }

  // ---------------- per frame
  update(dt) {
    const g = this.game;
    if (!g || !g.rangeMode || (g.state !== 'raid' && g.state !== 'dying')) return;
    this.t += dt;
    g.timeLeft = 5999;
    // infinite ammo: keep the magazine full
    const P = g.player, it = P.item, wd = it ? ITEMS[it.id] : null;
    if (wd?.type === 'weapon' && wd.caliber) {
      if (!it.ammoType || !ITEMS[it.ammoType]) it.ammoType = ammoList(wd.caliber)[0] || it.ammoType;
      if (this.inf && !P.reload) { const mag = wstats(it).mag; if (it.loaded < mag) it.loaded = mag; }
    }
    // plates
    for (const p of this.plates) {
      p.swing = damp(p.swing, 0, 2.2, dt);
      p.pivot.rotation.x = -Math.sin(this.t * 9) * p.swing * 0.5;
      p.flash = Math.max(0, p.flash - dt * 3);
      const lit = this.drill.state === 'run' && this.drill.seq[this.drill.i] === p;
      p.mat.emissive.set(lit ? '#ffb020' : '#ff3020');
      p.mat.emissiveIntensity = lit ? 0.8 + Math.sin(this.t * 10) * 0.3 : p.flash * 1.5;
    }
    // dummies
    for (const d of this.dummies) {
      if (!d.up) { d.downT -= dt; if (d.downT <= 0) this.raise(d); }
      d.k = damp(d.k, d.up ? 1 : 0, 7, dt);
      d.body.rotation.x = -(1 - d.k) * PI * 0.48;
      const M = MOVES[this.moveIdx], amp = d.vary ? M.vary : d.move;
      if (amp && M.k) { d.phase += dt * (0.55 + amp * 0.08) * M.k; d.pos.x = d.base + Math.sin(d.phase) * amp; }
      else if (d.vary) d.pos.x = d.base;
      d.root.position.x = d.pos.x;
      d.flash = Math.max(0, d.flash - dt * 4);
      const lit = this.drill.state === 'run' && this.drill.seq[this.drill.i] === d;
      d.tint.emissive.set(lit ? '#ffb020' : '#ff3020');
      d.tint.emissiveIntensity = lit ? 0.6 + Math.sin(this.t * 10) * 0.25 : d.flash * 0.9;
    }
    // drill clock
    const D = this.drill;
    if (D.state === 'count') {
      D.t -= dt;
      if (D.t < D.beep - 1 + 1e-3 && D.beep > 0) { D.beep--; g.audio?.sfx('extract_tick'); }
      if (D.t <= 0) { D.state = 'run'; D.t = 0; g.audio?.sfx('keycard_ok'); }
    } else if (D.state === 'run') {
      D.t += dt;
      if (D.t > 90) { D.state = 'idle'; g.hud?.toast('ドリル時間切れ（90秒）', 'warn'); }
    }
    this.updateNumbers(dt);
    this.hudT = (this.hudT || 0) - dt;
    if (this.hudT <= 0) { this.hudT = 0.1; this.renderHUD(); }
  }

  // ---------------- damage numbers
  addNumber(pos, text, col) {
    if (!this.numBox) return;
    const el = document.createElement('div');
    el.className = 'gz-rg-num'; el.textContent = text; el.style.color = col;
    this.numBox.appendChild(el);
    this.nums.push({ el, pos: pos.clone(), t: 0 });
    if (this.nums.length > 24) this.nums.shift().el.remove();
  }
  updateNumbers(dt) {
    const cam = this.game.camera, v = _v;
    const W = window.innerWidth, H = window.innerHeight;
    this.nums = this.nums.filter((n) => {
      n.t += dt;
      if (n.t > 1.4) { n.el.remove(); return false; }
      v.copy(n.pos); v.y += 0.15 + n.t * 0.25;
      v.project(cam);
      if (v.z > 1) { n.el.style.opacity = 0; return true; }
      n.el.style.transform = `translate(${((v.x + 1) / 2) * W}px, ${((1 - v.y) / 2) * H - n.t * 30}px) translate(-50%, -50%)`;
      n.el.style.opacity = String(clamp(1.6 - n.t * 1.2, 0, 1));
      return true;
    });
  }

  // ---------------- readout panel
  mountHUD() {
    this.hud?.remove(); this.numBox?.remove();
    this.hud = document.createElement('div');
    this.hud.className = 'gz-rg-hud';
    document.body.appendChild(this.hud);
    this.numBox = document.createElement('div');
    this.numBox.className = 'gz-rg-nums';
    document.body.appendChild(this.numBox);
    this.panel?.remove(); this.panel = new LabPanel();
    this.renderHUD();
  }
  renderHUD() {
    if (!this.hud) return;
    this.panel?.render(this.lab, hpn);
    const g = this.game, L = this.last, D = this.drill, it = g?.player?.item, wd = it ? ITEMS[it.id] : null;
    const acc = this.shots ? Math.round((this.hits / this.shots) * 100) : 0;
    const zoom = it && wd?.type === 'weapon' ? (g.player.scopeZoom || g.player.zoom || null) : null;
    const drill = D.state === 'count' ? `<b class="cd">開始まで ${Math.ceil(D.t)}</b>`
      : D.state === 'run' ? `<b class="run">${D.t.toFixed(2)}秒</b><span>標的 ${D.i + 1}/${D.seq.length}：${esc(D.seq[D.i]?.name || '')}　ミス ${D.misses}</span>`
        : `<span>${D.result ? `前回 ${D.result.score.toFixed(2)}秒` : '[F] 端末で開始'}　ベスト ${D.best ? D.best.toFixed(2) + '秒' : '—'}</span>`;
    const html = `<div class="gz-rg-title"><b>射撃場</b><em>SHOOTING RANGE</em></div>
      <div class="gz-rg-row"><span>武器</span><b>${esc(wd?.short || wd?.name || '—')}</b></div>
      <div class="gz-rg-row"><span>弾種</span><b>${esc(ITEMS[it?.ammoType]?.short || ITEMS[it?.ammoType]?.name || '—')}</b></div>
      <div class="gz-rg-row"><span>無限弾薬</span><b class="${this.inf ? 'on' : ''}">${this.inf ? 'ON' : 'OFF'}</b></div>
      <div class="gz-rg-row"><span>標的の防具</span><b>${esc(ARMOR[this.armorIdx].label)}</b></div>
      <div class="gz-rg-sep">最終命中 LAST HIT</div>
      ${L ? `<div class="gz-rg-row"><span>標的</span><b>${esc(L.target)}</b></div>
      <div class="gz-rg-row"><span>距離</span><b>${L.dist.toFixed(1)} m</b></div>
      <div class="gz-rg-row"><span>部位</span><b>${esc(L.part)}</b></div>
      <div class="gz-rg-row"><span>ダメージ</span><b class="dmg">${hpn(L.dmg)}</b></div>
      ${L.pen ? `<div class="gz-rg-row"><span>防具</span><b>${esc(L.pen)}</b></div>` : ''}` : '<div class="gz-rg-row"><span>—</span><b>まだ命中なし</b></div>'}
      <div class="gz-rg-row"><span>切替標的 / 動き</span><b>${this.varyDistance}m / ${MOVES[this.moveIdx].label}</b></div>
      <div class="gz-rg-sep">記録 STATS</div>
      <div class="gz-rg-row"><span>射撃 / 命中</span><b>${this.shots} / ${this.hits}（${acc}%）</b></div>
      <div class="gz-rg-sep">タイマードリル DRILL</div>
      <div class="gz-rg-drill">${drill}</div>
      <div class="gz-rg-help">[F] 端末・出口　[Esc] メニュー（射撃場を出る）${zoom ? `　倍率 ${Number(zoom).toFixed(1)}x` : ''}</div>`;
    if (this._h !== html) { this._h = html; this.hud.innerHTML = html; }
  }
}

const _v = new THREE.Vector3();
const buildSig = (it) => (it ? `${it.id}|${JSON.stringify(Object.values(it.mods || {}).map((m) => m?.id || m).sort())}` : '|');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function ammoList(cal) {
  return Object.entries(ITEMS).filter(([, d]) => d.type === 'ammo' && d.caliber === cal).sort((a, b) => (a[1].price || 0) - (b[1].price || 0)).map(([id]) => id);
}
function loadBest() { try { const v = parseFloat(localStorage.getItem(BEST_KEY)); return v > 0 ? v : null; } catch (e) { return null; } }
function saveBest(v) { try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* */ } }

// ------------------------------------------------------------ tactical map (M)
export const MAP_VIEW = {
  title: 'SHOOTING RANGE — 射撃場',
  grid: { start: -210, step: 30, count: 14 },
  areas: [['射撃小屋', 0, 8], ['10m', -6, -10], ['50m', -3, -50], ['100m', 2, -100], ['200m', 0, -200]],
  roads: [],
};
