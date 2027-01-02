// 本物の src/player.js を画面なしで動かす測定台。fire() / update() はゲームのコードそのまま、周り（音・画面・物理）だけ空の代役。
// docs/development/recoil/before/bench/rig.mjs を、リポジトリの中の相対パスで動くようにしたもの。
import { registerHooks } from 'node:module';
registerHooks({ load(u, c, n) {
  if (/\.(css|glsl|png|jpg|webp|hdr)(\?|$)/.test(u) || /\?(url|raw)/.test(u)) return { format: 'module', source: 'export default ""', shortCircuit: true };
  const r = n(u, c);
  if (r.source !== undefined && r.source !== null && /\/src\//.test(u)) {
    const s = r.source.toString();
    if (s.includes('import.meta.glob') || s.includes('import.meta.env')) return { ...r, source: s.replace(/import\.meta\.glob\([^)]*\)/g, '({})').replace(/import\.meta\.env(\?)?\.(\w+)/g, '("")') };
  }
  return r;
} });
const noop = () => {};
console.warn = noop;
const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : k === 'length' ? 0 : any()), apply: () => undefined, set: () => true });
globalThis.window ??= { addEventListener: noop, removeEventListener: noop, dispatchEvent: noop, matchMedia: () => ({ matches: false, addEventListener: noop }), devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, location: { search: '', href: '' } };
globalThis.localStorage ??= { getItem: () => null, setItem: noop, removeItem: noop };
const el = () => ({ style: { setProperty: noop }, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, dataset: {}, appendChild: noop, append: noop, setAttribute: noop, addEventListener: noop, querySelector: () => el(), querySelectorAll: () => [], getContext: () => any(), remove: noop, isConnected: true });
globalThis.document ??= { getElementById: () => null, createElement: el, createElementNS: el, addEventListener: noop, body: el(), head: el(), documentElement: el(), querySelector: () => null, querySelectorAll: () => [], hidden: false };
globalThis.location ??= window.location;
globalThis.requestAnimationFrame ??= noop;

const load = (f) => import(new URL(`../../src/${f}`, import.meta.url));
await load('ui/inventory-ui.js');
export const { ITEMS } = await load('items.js');
export const mods = await load('mods.js');
export const { Player } = await load('player.js');
export const { lookMul } = await load('settings.js');
export const guns = Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'weapon' && ITEMS[k].cls !== 'melee' && !ITEMS[k].retired);
export const DEG = 180 / Math.PI;

export function seed(s) {
  let a = s >>> 0;
  Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/** プレイヤー1人と、撃った弾・反動の記録。o: { id, xp, crouch, prone, mode } */
export function setup(o) {
  seed(o.seed ?? 1);
  const w = { id: o.id, uid: 1, count: 1, loaded: o.loaded ?? 999, ammoType: Object.keys(ITEMS).find((k) => ITEMS[k].type === 'ammo' && ITEMS[k].caliber === ITEMS[o.id].caliber), mods: o.mods || {}, mode: o.mode };
  const dirs = [];
  const base = {
    profile: { equip: { primary: w }, mastery: { w: { [o.id]: o.xp || 0 } }, skills: {}, carryGrids: () => [] },
    settings: { sens: 1 }, time: 0, state: 'raid', rangeMode: true, controls: true, recoilLog: [],
    fireBullet: (e, d, a, p, wd, first) => { if (first) dirs.push([Math.asin(d.y), Math.atan2(-d.x, -d.z)]); }, camShake: noop,
    phys: { raycast: () => null, free: () => true, lowRoof: () => false, groundAt: () => 0, moveCharacter: () => ({ x: 0, y: 0, z: 0, grounded: true }), collide: () => null },
    effects: { casing: () => ({}), gunPoint: () => null }, vm: { kick: noop, update: noop, setWeapon: noop, hold: null }, map: {}, audio: any(), hud: any(), world: any(), bots: any(),
    onPlayerShot: noop, onNoise: noop, wops: null, throwables: null, duel: null, nav: null, glass: null,
  };
  const g = new Proxy(base, { get: (t, k) => (k in t ? t[k] : any()), set: (t, k, v) => ((t[k] = v), true) });
  const P = new Player(g);
  P.slot = 'primary'; P.stamina = 100; P.grounded = true; P.updateSway = noop;      // 息の揺れは反動と別なので止める
  P.adsK = o.hip ? 0 : 1; P.crouch = !!o.crouch || !!o.prone; P.crouchK = P.crouch ? 1 : 0; P.prone = !!o.prone; P.proneRaw = P.proneK = o.prone ? 1 : 0; P.proneT = 0; P.landedProne = true; P.switchT = 0;
  const S = { P, g, w, dirs, d: mods.wstats(w), fire: false, just: false, mdx: 0, mdy: 0, t: 0 };
  const input = { consumeMouse: () => ({ dx: S.mdx, dy: S.mdy }), axis: () => ({ x: 0, y: 0 }), down: (a) => (a === 'fire' ? S.fire : a === 'ads' && !o.hip), pressed: (a) => a === 'fire' && S.just, just: new Set(), wheel: 0 };
  /** 1フレーム。down: 引き金、down / right: このフレームに下 / 右へ動かす角度(ラジアン) */
  S.step = (dt, { fire = false, press = false, down = 0, right = 0 } = {}) => {
    S.fire = fire; S.just = press; S.t += dt; g.time = S.t;
    const zoom = 1 + (Math.max(1, S.d.adsZoom) - 1) * P.adsK, k = 0.0021 / zoom, LM = lookMul(P.adsK);
    S.mdy = down / (k * LM.y); S.mdx = right / (k * LM.x);
    P.update(dt, input, true);
  };
  return S;
}

/**
 * 決まった撃ち方を最後まで回す。o: setup の引数 + shots, fps | dt(i), pull: null | 'full' | rad/秒, tail（撃ち終わりから見る秒数）
 * 'full' = 0.06秒の遅れで最初の狙いへ戻し続ける手の代わり。
 */
export function run(o) {
  const S = setup(o), { P, g, d } = S, semi = (o.mode || d.modes[0]) !== 'auto', shots = o.shots ?? 20, tail = o.tail ?? 1.5;
  const tr = [];
  let i = 0, low = 0, peak = 0, pressed = false, last = null;
  while (S.t < 40) {
    const dt = o.dt ? o.dt(i) : 1 / (o.fps || 60); i++;
    const firing = g.recoilLog.length < shots;
    // 単発の銃は、撃てるようになるたびに引き直す
    const press = firing && (!pressed || (semi && P.fireCd - dt <= 0 && P.pumpT < 0));
    let down = 0;
    if (o.pull === 'full') down = firing || P.sinceShot < 0.12 ? Math.max(0, P.pitch) * (1 - Math.exp(-dt / 0.06)) : 0;
    else if (o.pull && (firing || P.sinceShot < 0.12)) down = o.pull * dt;
    S.step(dt, { fire: firing && (!semi || press), press, down });
    pressed = true;
    low = Math.min(low, P.pitch); peak = Math.max(peak, P.pitch);
    tr.push([S.t, P.pitch, P.yaw]);
    if (!firing) { last ??= g.recoilLog.at(-1).t; if (S.t > last + tail) break; }
  }
  return { ...S, log: g.recoilLog, tr, low, peak, end: [P.pitch, P.yaw] };
}
