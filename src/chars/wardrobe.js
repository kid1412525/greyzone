// ============================================================
// GREYZONE — people: who wears what. outfit(bot) -> { bind, list } of parts with tints for assets.js mergeParts.
// The real equipment decides (armour, helmet, rig, bag: what you see is what drops); factions and bosses add their
// clothes and one mark each: 傭兵 blaze orange, allies teal (nobody else), 警備 lime and navy, 轟鉄 dark red, 金剛 amber, 氷雨 violet, 朧 blood red,
// 黒潮 navy with a white stripe, 山鳴 yellow, bounty gold. Every person also gets a build, a way of standing (pose.js habits) and dirt.
// ============================================================
import { GEAR_FILES } from './gear/files.js';
import * as THREE from 'three';
import { DUST } from './assets.js';
import { DATA } from './assets.js';
import { ITEMS } from '../items.js';
import { rarityOf } from '../rarity.js';

export const PMC_MARK = '#ff6a1a';
const _c = new THREE.Color();
export const hex = (h, k = 1) => { _c.set(h); return [_c.r * k, _c.g * k, _c.b * k].map((v) => +Math.min(1, v).toFixed(4)); };
/** Small deterministic random numbers, so that a person keeps the look when it is rebuilt. */
function rng(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
/** Part with one colour, or { zone: colour }. */
export const p = (part, c, o = {}) => { const tint = {}; if (typeof c === 'string' || typeof c === 'number') tint.all = hex(c, o.k); else for (const z in c || {}) tint[z] = Array.isArray(c[z]) ? c[z] : hex(c[z]); return { part, tint }; };
const DARK = '#1b1c1d', STRAP = '#2a2b27';
/** Skin and other pale things are drawn a quarter darker than they were painted: bright spots pull the eye away from the shape. */
const PALE = 0.187, head = (face, k = 1) => { const c = [PALE * k * 1.02, PALE * k, PALE * k * 0.98]; return { part: 'h_' + face, tint: { 0: c, all: c } }; };
/** Hands in the colour of the face. */
const skin = (face) => Object.assign((DATA.J.heads[face] || [0.80, 0.58, 0.45]).map((v, i) => +(PALE * v ** 2.2 * [1.10, 0.95, 0.80][i]).toFixed(4)), { bare: true });   // the blood under the skin that the faces get in the shader
/** Gloves: the hands are painted in skin colours, so the hue of the skin has to be taken out of the cloth colour. */
const lift = (h, lo) => { _c.set(h); const d = lo - (_c.r * 0.30 + _c.g * 0.59 + _c.b * 0.11); if (d > 0) _c.setRGB(_c.r + d, _c.g + d, _c.b + d); return '#' + _c.getHexString(); };
const glove = (h) => hex(lift(h, 0.034)).map((v, i) => +(v * 0.25 / [0.442, 0.212, 0.125][i]).toFixed(4));
/** Uniform: digital camouflage only for the mercenaries (o.camo), plain worn cloth for everybody else. */
const uni = (top, pants, o = {}) => ({ ...(o.camo ? {} : { tex: 'uni_p' }), ...(o.face ? {} : { weave: 1 }), ...p('b_uni', { 1: top, 2: o.sleeve || top, 3: pants, 4: o.boots || '#2b2925', 5: o.face ? skin(o.face) : glove(o.gloves || '#2b2c29'), 6: o.shirt || '#24261f' }) });
/** Gloves (gloves2.mjs): leather palm, knitted back, guard over the knuckles, strap. They take the place of the hands of the body. */
const gloved = (out, h = '#2b2c29') => out.push(p('gl_fp', lift(shade(h, 0.95), 0.030)));
/** Faces of guards and soldiers: those of this raid, neighbours never alike. */
const crowd = (r) => pick(spread(r, 0.5698403, 0.47), cast.faces.filter((n) => !HATLESS.has(n)));
const FACES = ['face_a', 'face_g', 'face_c', 'face_b'], FULL = new Set(['hm_maska', 'hm_kongo', 'hm_crimson']), SHIELD = new Set([...FULL, 'hm_heavy']);

// ---------------------------------------------------------------- build and habits
const rr = (r, a, b) => a + r() * (b - a), any = (r, o) => { const k = Object.keys(o), s = k.reduce((q, e) => q + o[e], 0); let x = r() * s; for (const e of k) if ((x -= o[e]) <= 0) return e; return k[0]; };
/** Six builds: height of the person, shoulders and girths (Rig.broad). The shapes of the hit test grow and shrink with them. */
const BUILD = {
  mid: (r) => [rr(r, 0.975, 1.02), { wide: rr(r, 0.98, 1.03), belly: [1, rr(r, 0.98, 1.07)] }],
  tall: (r) => [rr(r, 1.03, 1.06), { wide: 0.97, chest: [0.94, 0.95], belly: [0.91, 0.92], hips: [0.95, 0.96], arm: 0.93, leg: 0.94, neck: 0.96 }],
  square: (r) => [rr(r, 0.945, 0.985), { wide: 1.06, chest: [1.08, 1.06], belly: [1.08, 1.10], hips: [1.05, 1.05], arm: 1.09, leg: 1.07, neck: 1.07 }],
  big: (r) => [rr(r, 0.99, 1.04), { wide: 1.07, chest: [1.09, 1.09], belly: [1.10, 1.20], hips: [1.08, 1.08], arm: 1.09, leg: 1.08, neck: 1.08 }],
  strong: (r) => [rr(r, 1.0, 1.045), { wide: 1.07, chest: [1.07, 1.05], belly: [0.96, 0.97], arm: 1.09, leg: 1.05, neck: 1.06 }],
  small: (r) => [rr(r, 0.94, 0.965), { wide: 0.96, chest: [0.95, 0.96], belly: [0.94, 0.95], hips: [0.97, 0.97], arm: 0.94, leg: 0.95, neck: 0.97 }],
};
/** Ways of standing with nothing to do (Pose habits). neck: head pushed forward, lean: bent back, side: weight on one leg (the other foot goes `fore`), yaw: hips and feet turned away from the face, sink: bent knees. */
const STAND = {
  ready: () => ({ carry: 'low', wide: 1.46, step: 0.095, toeL: 0.06, toeR: 0.52, side: 0, yaw: -0.16, sink: 0.030, lean: 0.105, neck: 0.12, gunDip: -0.06, gunLow: -0.02 }),
  crouched: () => ({ carry: 'low', wide: 1.72, step: 0.120, toeL: 0.16, toeR: 0.60, side: 0, yaw: -0.10, sink: 0.082, lean: 0.200, neck: 0.10, gunDip: -0.24, gunLow: -0.04 }),
  port: (r) => ({ carry: 'port', wide: 0.92, step: -0.012, toeL: 0.17, toeR: 0.20, side: rr(r, -0.012, 0.012), yaw: rr(r, -0.08, 0.08), lean: 0.015, neck: 0.03 }),
  hang: (r) => { const s = r() < 0.5 ? 1 : -1; return { carry: 'hang', wide: 1.02, step: 0, toeL: 0.12, toeR: 0.14, side: 0.062 * s, yaw: -0.34 * s, fore: 0.105, lean: 0.010, turn: 0.12 * s }; },
  hang1: (r) => { const s = r() < 0.6 ? 1 : -1; return { carry: 'hang1', wide: 1.12, step: 0, toeL: 0.16, toeR: 0.20, side: 0.056 * s, yaw: 0.26 * s, fore: 0.070, lean: -0.030, turn: rr(r, -0.2, 0.2) }; },
  rest: (r) => ({ carry: 'rest', wide: 1.52, step: 0.004, toeL: 0.26, toeR: 0.28, side: rr(r, -0.010, 0.010), yaw: rr(r, -0.06, 0.06), lean: -0.022, neck: 0.05, chin: 0.02 }),
  cradle: (r) => { const s = r() < 0.5 ? 1 : -1; return { carry: 'cradle', wide: 0.80, step: 0, toeL: 0.10, toeR: 0.12, side: 0.054 * s, yaw: 0.22 * s, fore: 0.045, lean: 0.045, neck: 0.08 }; },
  side: (r) => { const s = r() < 0.5 ? 1 : -0.85; return { carry: 'side', one: true, wide: 0.95, step: 0, toeL: 0.12, toeR: 0.16, side: 0.058 * s, yaw: -0.30 * s, fore: 0.120, lean: 0.005, tilt: 0.04 }; },
  over: (r) => ({ carry: 'over', one: true, wide: 1.22, step: 0, toeL: 0.24, toeR: 0.26, side: 0.052, yaw: 0.20, fore: 0.060, lean: -0.035, turn: rr(r, -0.2, 0.1), chin: 0.04 }),
  straight: () => ({ carry: 'hang', wide: 1.10, step: 0, toeL: 0.30, toeR: 0.32, side: 0, yaw: 0, lean: -0.030, neck: -0.03, chin: 0.02 }),
}, HUNCH = { neck: 0.30, lean: 0.15, chin: 0.03, restless: 1 };
/** People with neighbouring numbers never get the same: numbers spread evenly over 0 .. 1 by the id. */
const spread = (r, k, o) => (r.id === undefined ? r : () => (r.id * k + o) % 1);
/** Layers of dark equipment lie a step apart (about 1.6 times as bright), or they melt into one black lump from four metres on: the armour stays darkest, the pouches on it are lighter and warmer, the pack lies between them.
 *  The shader lifts black cloth to a dark grey (fl in assets.js), so the step is measured after that. */
const LAYER = [[/^(vest$|sv_|a_(collar|plate|groin|thigh|collar_l)$|sp_|hp_|kg_)/, 'vest'], [/^p_/, 'pouch'], [/^bp_/, 'pack'], [/^knee_|^kp_/, 'knee']];
const lumOf = (t) => t[0] * 0.30 + t[1] * 0.59 + t[2] * 0.11, seen = (l) => l + 0.031 * Math.exp(-l / 0.031), first = (q) => { for (const k of ['1', '0', 'all', '2']) if (q.tint?.[k]?.length) return lumOf(q.tint[k]); return 0; };
function layers(list) {
  const G = { vest: [], pouch: [], pack: [], knee: [] }; for (const q of list) for (const [re, n] of LAYER) if (re.test(q.part)) { G[n].push(q); break; } const b0 = list[0]?.tint; if (!b0?.[1]) return;
  const at = (g) => (g.length ? first(g[0]) : null), scale = (g, k, warm = 1) => { for (const q of g) { const t = {}; for (const z in q.tint) t[z] = q.tint[z]?.length && !(q.part.startsWith('bp_') && z === '6') ? q.tint[z].map((v, i, a) => +Math.min(1, (v + (lumOf(a) - v) * Math.min(0.5, 0.25 * Math.max(0, k - 1))) * k * [warm, 1, 2 - warm][i]).toFixed(4)) : q.tint[z]; q.tint = t; } };
  const apart = (g, refs, warm) => { const l = at(g); if (l === null || l > 0.10) return; let up = 1, down = 1; const ok = (k) => refs.every(([v, m]) => { if (v === null) return true; const a = seen(l * k), c = seen(v); return Math.max(a, c) / Math.min(a, c) >= m; }); while (up < 6 && !ok(up)) up *= 1.06; while (down > 0.3 && !ok(down)) down /= 1.06; if (up === 1) return; scale(g, down > 0.3 && 1 / down < up * 0.8 ? down : up, l < 0.05 ? warm : 1); };
  const cloth = lumOf(b0[1]); apart(G.vest, [[cloth, 1.3]], 0.97); apart(G.pouch, [[at(G.vest) ?? cloth, 1.6]], 1.05); apart(G.pack, [[cloth, 1.25], [at(G.vest), 1.3]], 1.02); apart(G.knee, [[b0[3] ? lumOf(b0[3]) : null, 1.2]], 1);
}
/** Adds build, habits and dirt to an outfit. dirt: from .. to. */
const body = (o, r, { build, stand, dirt = [0.4, 0.6], more = null }) => { const [h, s] = Array.isArray(build) ? build : BUILD[any(spread(r, 0.7548777, 0.37), build)](r); o.scale = +h.toFixed(3); o.shape = s; o.style = { ...STAND[any(spread(r, 0.6180340, 0.21), stand)](r), kneel: Math.floor(r() * 3), ...more }; o.list[0].life = [rr(r, ...dirt), r()]; layers(o.list); return o; };

// ---------------------------------------------------------------- equipment
const who = (out) => out[0].part.slice(2);
const soft = (h, k = 0.32) => { _c.set(h); const l = _c.r * 0.3 + _c.g * 0.59 + _c.b * 0.11; const w = _c.b > _c.g ? 1 : 0.80; _c.setRGB((_c.r + (l - _c.r) * k) * (2 - w) ** 0.35, _c.g + (l - _c.g) * k, (_c.b + (l - _c.b) * k) * w); return '#' + _c.getHexString(); };   // field colours: less saturated than the item icons, greens lean towards olive
function shade(h, k) { _c.set(h).multiplyScalar(k); return '#' + _c.getHexString(); }
/** Fur, hair and dead grass (tools/chars/fur.mjs): every lock one of four tones, dark at the root. */
const hair = (c, root = 0.55) => { const L = Array.isArray(c) ? c : [1, 1.14, 0.86, 1.06].map((k) => shade(c, k)), t = {}; L.forEach((v, i) => { t[i + 1] = v; t[i + 6] = shade(v, root); }); return t; };
/** Body armour. The class can be read from the outline: light = only the trunk, the shoulders stay bare, medium = low collar, shoulder caps, groin, heavy = high collar, layered shoulder plates, chest plate, class 6 = steel on shoulders, thighs and both knees. Returns the bulk under a pack: 0 none, 1 soft, 2 plates, 3 heavy. */
function armour(out, it, o) {
  const d = it && ITEMS[it.id]; if (!d) return 0; const cls = d.armorClass || 1, id = it.id, c = o.armour || soft(d.color || '#3c4a3a'), dk = shade(c, 0.60), w = who(out), k = w === 'uni' || w === 'guard' ? w : 'h', put = (n, t = c, push) => out.push({ ...p(n, typeof t === 'string' ? { 1: t, 2: shade(t, 0.60), 3: DARK } : t), ...(push === undefined ? {} : { push }) });
  if (cls <= 3) { if (o.cover) return 1; put('sv_' + w); if (cls === 3 && !o.mark) out.push({ part: 'vl_' + w, tint: { 2: id === 'ar_police' ? [0.17, 0.17, 0.165] : hex(shade(c, 1.7)) } }); return 1; }
  const push = DATA.J.push?.vest?.[w + 2] || 0; if (!o.cover) put('vest', { 1: c }, push);
  if (cls === 4) { if (!o.cover) put('a_collar_l', dk); if (!o.cover) { put('sp_' + k); out[out.length - 1].grow = 1.12; put('a_groin'); } return 2; }
  put(id === 'ar_elite' ? 'a_collar_l' : 'a_collar', dk); if (cls >= 6 && !o.lowCollar) out[out.length - 1].high = [1.455, 1.75, 1.16]; if (id === 'ar_samurai') out.push(p('a_lamel', { 1: '#5e211b', 2: '#2b2320' })); else if (cls >= 6 && k === 'uni') { out.push({ ...p('kp_uni', { 1: shade(c, 0.95), 2: DARK }), grow: 1.24 }); } else { put('hp_' + k, shade(c, 0.88)); out[out.length - 1].grow = cls >= 6 ? 1.24 : 1.08; } if (id === 'ar_elite') return 2; if (!o.cover) put('a_plate', shade(c, 0.92), push); if (id !== 'ar_samurai') put('a_groin'); if (cls >= 6) { if (k === 'uni') { out.push({ ...p('kg_thigh', { 1: shade(c, 0.92), 2: DARK }), wide: 1.12 }); for (const s of 'lr') out.push(p('knee_' + s, { 1: shade(c, 0.95), 2: DARK, 3: DARK })); } else put('a_thigh', shade(c, 0.88)); } return 3;
}
function rig(out, it, arm, o) {
  const d = it && ITEMS[it.id]; if (!d) return; const c = o.rig || soft(d.color || '#4a4a3a'), id = it.id, big = /assault|raider|spider|crimson|bulwark/.test(id), P = (n, t = c) => out.push({ ...p(n, t), push: DATA.J.push?.[n]?.[out[0].part.slice(2) + Math.min(2, arm || 0)] || 0 });
  if (id === 'rig_belt') { out.push(p('belt_' + who(out), { 1: shade(c, 0.65), 2: c, 3: DARK })); P('p_side'); P('p_butt'); return; }
  if (arm < 2) out.push(p('harness_' + who(out) + (arm === 1 ? 1 : ''), { 1: shade(c, 0.7), 3: DARK })); if (id === 'rig_harness') { P('p_chest'); P('p_low'); return; } if (id === 'rig_panel') { P('p_low'); P('p_radio', { 0: shade(c, 0.62) }); return; }
  if (arm < 3) P('p_mags'); if (id !== 'rig_chest' || arm === 3) P('p_low'); if (big) { P('p_side'); if (arm < 3) P('p_chest'); }
}
const BAND = { hm_ball: 'hb_ach', hm_nv2: 'hb_ach', hm_heavy: 'hb_ach', hm_fast: 'hb_fast', hm_bump: 'hb_bump' };
function helmet(out, it, o) {
  const d = it && ITEMS[it.id]; if (!d) return false; const c = o.helmet || soft(d.color || '#3d4637'), id = it.id, dk = shade(c, 0.55), GL = [0.21, 0.22, 0.23];
  if (id === 'hm_cap') out.push(p('hat_cap', { 1: c })); else if (id === 'hm_fast') out.push(p('hm_fast', { 1: c, 2: shade(c, 0.8), 3: DARK })); else if (id === 'hm_bump') out.push(p('hm_bump', { 1: c, 3: DARK })); else if (id === 'hm_maska') out.push(p('hm_maska', { 1: shade(c, 1.25), 3: GL })); else if (id === 'hm_kongo') out.push(p('hm_kongo', { 1: shade(c, 1.1), 3: '#0d0d0c', 4: [0.42, 0.20, 0.05] })); else if (id === 'hm_crimson') out.push(p('hm_crimson', { 1: c, 2: '#2a1213', 5: '#b08a3a' }), p('menpo'));
  else { out.push(p('hat_ach', { 1: c })); if (id === 'hm_nv2') out.push(p('hat_nvg', { 1: '#26282a' })); if (id === 'hm_heavy' && !o.noShield) out.push(p('hm_visor', { 1: '#55564f', 2: dk, 3: [0.075, 0.080, 0.088] })); } return true;
}
function bag(out, it, o, arm = 0) {
  const d = it && ITEMS[it.id]; if (!d) return; const c = o.bag || soft(d.color || '#4c533d'), cells = (d.gw || 3) * (d.gh || 3), L = d.look, n = it.id === 'bp_sling' ? 'bp_sling' : it.id === 'bp_misago' ? 'bp_long' : L ? 'bp_' + ({ waist: 'waist', roll: 'roll', assault: 'assault', raid: 'raid', carbon: 'carbon', frame: 'frame' }[L] || 'tac') : cells >= 30 ? 'bp_large' : 'bp_tac', w = who(out), a = arm > 1 ? 2 : arm, st = shade(c, 0.55);
  out.push({ ...p(n, { 1: c, 2: st, 3: o.roll || shade(c, 0.8), 4: '#3a3a38', 5: '#6a5a3c', 6: o.mark ? cloth(o.mark).all : shade(c, 1.12) }), back: n === 'bp_waist' ? 0 : (DATA.J.back?.[w + a] || 0) + (arm === 3 ? 0.024 : 0) }); if (n !== 'bp_waist') out.push(p(`${n === 'bp_sling' ? 'bl' : 'bs'}_${w}${a || ''}`, { 1: shade(c, 0.38), 2: shade(c, 0.66), 3: DARK }));
}
const wearAll = (out, b, o = {}) => { const of = (slot, f) => { const n = out.length, r = f(); for (let i = n; i < out.length; i++) out[i].slot = slot; return r; }; const a = o.arm = of('armor', () => armour(out, b.armor, o)); of('rig', () => rig(out, b.rig, a, o)); const h = o.noHelmet ? false : of('helmet', () => helmet(out, b.helmet, o)); if (!o.noBag) of('bag', () => bag(out, b.bag, o, a)); return h; };
/** The pieces of the outfit that have a model of their own (public/models/gear): their ids, and the clothes without the old shapes of them.
 *  What is shown far away and what the hit shapes follow stays the whole old outfit (src/chars/view.js). */
function gear3(b, o) {
  const ids = [], has = new Set(); for (const slot of ['armor', 'helmet', 'rig', 'bag']) { const id = b[slot]?.id; if (GEAR_FILES[id] && o.list.some((q) => q.slot === slot)) { ids.push(id); has.add(slot); } }
  if (ids.length) {
    let list = o.list.filter((q) => !has.has(q.slot));
    if (has.has('helmet')) { const band = BAND[b.helmet.id]; list = list.filter((q) => !/^(headset|hs_)/.test(q.part) && q.part !== band).map((q) => (q.part.startsWith('h_face') ? { ...q, tuck: 1 } : q)); }
    if (has.has('bag')) list = list.filter((q) => !q.part.startsWith('pt_b'));
    o.gear = { ids, list };
  }
  return o;
}
/** Cloth of the marks (orange, teal, gold): worn fabric that only shows the light falling on it. Without the limit it would stand out in the dark as if it glowed. */
const cloth = (c) => { const v = hex(c), k = Math.min(1, 0.36 / Math.max(...v), 0.160 / (v[0] * 0.21 + v[1] * 0.72 + v[2] * 0.07)); return { all: v.map((x) => +(x * k + 0.004).toFixed(4)) }; }, mark = (n, c) => ({ part: n, tint: cloth(c) });
const bands = (out, c, both = true, kind = 'band', mid = null) => { for (const s of both ? 'rl' : 'r') { const q = mark(`${kind}_${s}_${who(out)}`, c); if (mid) q.tint[2] = hex(mid); out.push(q); } };
/** The mark of a side on the back: on the pack if there is one, else sewn on the clothes. */
const backMark = (out, b, c, arm, shown = true) => { if (!shown || !b.bag || b.bag.id === 'bp_waist') out.push({ part: 'pt_b' + (arm || 0), tint: cloth(c) }); }, headMark = (out, b, c) => { const n = BAND[b.helmet?.id]; if (n) out.push({ ...mark(n, c), tall: 1.45 }); };

/** Knee pads: both, only the right one, or none. Boots: the plain ones of the uniform, laced high ones, canvas gaiters. */
const kneel = (out, r, c) => { const k = r(); if (out.some((q) => q.part === 'knee_l')) return; if (k < 0.62) out.push(p('knee_r', c)); if (k < 0.34) out.push(p('knee_l', c)); };
const SHOES = ['#1c1b19', '#332a22', '#463d30', '#26272a', '#2d2923'], boots = (out, r, o = {}) => { const k = r(), c = o.boots || pick(r, SHOES); if (out[0].tint) out[0].tint[4] = hex(c); if (k < (o.high ?? 0.45)) out.push(p('bt_hi', { 0: shade(c, 0.6), 1: c, 2: shade(c, 0.6), 3: shade(c, 0.6) })); else if (k < (o.high ?? 0.45) + (o.gaiter ?? 0.22)) out.push(p('bt_ga', { 1: o.gaiters || '#4b4a3c', 2: '#22221e', all: '#2b2b28' })); };

// ---------------------------------------------------------------- factions
const PMC = { build: { mid: 3, tall: 2, square: 2, big: 1, strong: 3, small: 0.6 }, stand: { ready: 3, crouched: 1.5, port: 2, rest: 1.5, hang1: 1, hang: 1 }, dirt: [0.40, 0.72] };
function pmc(b, r, o = {}) {
  // by night only light and dark areas are left of a person, so every side has its light ones somewhere else: allies chest and shoulders, guards head and stripes, mercenaries the legs, drifters the coat
  const pal = pick(r, [['#3b332a', '#7d6a51'], ['#41362a', '#846c4c'], ['#35353a', '#776a58'], ['#48392c', '#7f6b52']]), m = o.mark || PMC_MARK, out = [uni(o.top || pal[0], o.pants || pal[1], { camo: 1 }), p('h_balaclava')], q = { armour: '#1b1d20', helmet: '#2b2824', rig: '#4a4133', bag: '#383229', ...o, mark: m }, has = wearAll(out, b, q), id = b.helmet?.id; gloved(out); boots(out, r); if (!SHIELD.has(id) && id !== 'hm_nv2') { out.push(p('headset', { 0: '#8d8d88', 1: '#3a3c35' })); if (!id) out.push(p('hs_top', { 1: '#34362f', 3: '#1c1c1b' })); else if (id === 'hm_cap') out.push(p('hs_back', '#26271f')); } kneel(out, r, { 1: '#3a3128', 2: '#28241f', 3: '#201e1b' });
  bands(out, m, true, 'tie'); for (const q of out) if (q.part.startsWith('tie_')) q.long = 1.35; if (has) headMark(out, b, m); backMark(out, b, m, q.arm, !o.noBag); return body({ bind: 'uni', list: out, arm: q.arm }, r, { ...PMC, ...o.body });
}
const DR = { tops: ['#6b5340', '#6b6962', '#4d5a6b', '#7a6a44', '#694848', '#5a4c40', '#64615a', '#6f4a3a', '#46494e', '#766c55', '#5f5a60', '#7d7354'], pants: ['#3e4858', '#4a4d55', '#565349', '#4b3e31', '#5f5a48', '#4a4440', '#54534b'], hats: ['#2b2b2b', '#453a36', '#3a4250', '#5d5f52', '#6e6350', '#4a3a2c'], scarf: ['#5c3a33', '#6a5a48', '#4a443c', '#75705f', '#3f3a34', '#5e2c28'], gear: ['#4e3d2e', '#2f2d2b', '#7a705c', '#5c4a36', '#3b3632', '#66604f'] };
const BODIES = ['hoodie', 'jacket', 'flannel', 'work', 'vestciv', 'blazer', 'hood'], CIV = ['face_a', 'face_g', 'face_b', 'face_c', 'face_f', 'face_h', 'face_k', 'face_d', 'face_i', 'face_l'];
let cast = { bodies: BODIES, faces: CIV };
/** Every raid has its own crowd: five sorts of clothes and eight faces (all of them would not fit into the picture atlas). */
export function newCast() { DUST.value = 0; const mix = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((e) => e[1]); cast = { bodies: ['hoodie', ...mix(BODIES.slice(1)).slice(0, 4)], faces: ['face_a', 'face_g', ...mix(CIV.slice(2)).slice(0, 5)] }; }
const HATLESS = new Set(['face_d', 'face_i']);   // knitted cap / big hair belong to the head
const DRIFT = { build: { mid: 3, tall: 2, square: 1.4, big: 1, small: 2 }, stand: { cradle: 2.4, side: 2.4, over: 1.6, hang1: 1.8, crouched: 1.2, rest: 0.8 }, dirt: [0.72, 1.0], more: HUNCH };
function drifter(b, r) {
  const helm = !!(b.helmet && ITEMS[b.helmet.id]), k = pick(spread(r, 0.6823278, 0.05), helm ? cast.bodies.filter((n) => n !== 'hood') : [...cast.bodies, 'hoodie']), top = pick(spread(r, 0.6180340, 0.21), DR.tops), pants = hex(pick(spread(r, 0.5497005, 0.37), DR.pants), 0.92), sc = pick(r, DR.scarf), face = k === 'hood' ? 'face_j' : pick(spread(r, 0.5698403, 0.11), helm ? cast.faces.filter((n) => !HATLESS.has(n)) : cast.faces);
  const out = [p('b_' + k, { 1: top, 2: k === 'vestciv' ? pick(spread(r, 0.7548777, 0.63), DR.tops) : top, 3: pants, 5: skin(face), 6: pick(r, ['#75705f', '#5c5a52', '#5d6052']), ...(k === 'work' ? { 4: '#26241f', 5: [0.07, 0.06, 0.05] } : k === 'blazer' || k === 'vestciv' ? { 4: [0.10, 0.09, 0.08] } : {}) }), head(face)]; const g1 = pick(spread(r, 0.4656, 0.13), DR.gear), g2 = pick(spread(r, 0.7071, 0.52), DR.gear); wearAll(out, b, { armour: g1, rig: g2, bag: pick(spread(r, 0.8192, 0.31), DR.gear) }); const h = r(), fc = r(); let cap = b.helmet?.id === 'hm_cap';
  if ((k === 'blazer' || k === 'work') && r() < 0.6) out.push(p('tail', shade(top, 0.92))); if (!helm && k !== 'hood' && !HATLESS.has(face)) { if (k === 'hoodie' && h < 0.45) out.push(p('hood', top)); else if (h < 0.55) out.push(p('beanie', pick(r, DR.hats))); else if (h < 0.75) { out.push(p('hat_cap', { 1: pick(r, DR.hats) })); cap = true; } } if (!FULL.has(b.helmet?.id) && face !== 'face_d') { if (fc < 0.35 && !cap) out.push(p('facecloth', sc)); else if (fc < 0.6 && k !== 'hood') out.push(p('scarf', sc)); } return body({ bind: k, list: out }, r, DRIFT);   // never a cloth and a low peak together: one has to see the eyes
}
const TROOP = { build: { mid: 3, tall: 1.5, square: 1.5, big: 1, strong: 2, small: 0.5 }, stand: { ready: 2, port: 1.6, rest: 1.6, hang: 1.2, hang1: 1.2, cradle: 1, crouched: 0.8 }, dirt: [0.35, 0.6] };
function soldier(b, r, o = {}) {   // guards, squads without a look of their own, allies
  const h = (v) => '#' + new THREE.Color(v ?? 0x4a4a3a).multiplyScalar(1.45).getHexString(), K = b.K, face = o.face || crowd(r), top = o.top || soft(h(K.color), 0.42), out = [uni(top, o.pants || soft(h(K.pants), 0.42), o.bare ? { face } : { gloves: o.gloves }), o.mask ? p('h_balaclava') : head(face)], has = wearAll(out, b, o); if (!o.bare) gloved(out, o.gloves); boots(out, r, o); if (!has && !o.noHat) out.push(p(r() < 0.5 ? 'beanie' : 'hat_cap', shade(top, 0.7))); if (o.knee !== false) kneel(out, r, { 1: lift(soft(shade(top, 0.62), 0.75), 0.040), 2: o.strap || '#33342e', 3: '#282927' }); if (o.band) bands(out, o.band, o.both ?? false, 'band', o.mid); if (o.long) for (const q of out) if (q.part.startsWith('band_')) q.long = o.long; return body({ bind: 'uni', list: out, has, arm: o.arm }, r, { ...TROOP, ...o.body });
}
/** The own squad: grey green, and one mark that nobody else has: teal, in large areas high on the body: the neck, the cover of the vest and its shoulders, wide bands with glass beads on both arms. Capes belong to bosses and bounties. */
export const ALLY = '#35897e';
const ALLY_BODY = { rookie: { build: { small: 1 }, stand: { port: 1, hang: 1 } }, assault: { build: { strong: 1 }, stand: { ready: 1 } }, medic: { build: { tall: 1 }, stand: { cradle: 1, hang: 1 } }, marksman: { build: { mid: 1 }, stand: { cradle: 1, over: 0.5 } }, gunner: { build: { big: 1 }, stand: { hang: 1, crouched: 0.6 } } };
function ally(b, r) { const o = soldier(b, r, { mark: ALLY, band: ALLY, both: true, long: 1.95, top: '#4c5342', pants: '#3b3a33', gloves: '#3a3630', armour: '#415f58', helmet: '#7d7760', noHelmet: !/^hm_(heavy|fast)$/.test(b.helmet?.id || ''), rig: '#857a58', bag: '#968a66', boots: '#4a3f31', gaiters: '#57503f', noHat: true, body: { dirt: [0.3, 0.5], ...ALLY_BODY[(b.kind || '').replace('ally_', '')] } }); for (const q of o.list) if (q.part.startsWith('band_')) q.beads = 1; else if (q.part.startsWith('bp_') && q.tint) q.tint[6] = hex('#a89a72'); if (!o.has) o.list.push(p('boonie', { 1: '#7a735b', 2: '#4d4738' })); if (o.arm !== 3 && !o.list.some((q) => q.part.startsWith('scarf'))) o.list.push(mark('scarf', '#35695f')); return o; }
/** Site guards: navy uniform with tie, lime vest with reflecting tape and the word 警備 over the armour, arm band, white helmet or peaked cap, radio and torch on the belt. */
function guard(b, r) {
  const face = crowd(r), white = r() < 0.45, out = [{ ...(white ? { weave: 1 } : {}), ...p('b_guard', { 1: '#2f3a55', 2: '#2f3a55', 3: '#232a3a', 4: '#121212', 5: white ? glove('#8f8e86') : skin(face), 6: '#10131d', 7: '#141414' }) }, head(face)], a = armour(out, b.armor, { armour: '#27303f', cover: true }), n = Math.min(2, a); if (white) gloved(out, '#8d8b82');
  out.push({ ...p('hv' + n), tint: { 0: [0.21, 0.21, 0.21], 1: hex('#26324c') } }, p('band_l_guard'), p('eq_g')); const has = helmet(out, b.helmet, { helmet: '#a9aaa3' }); if (!has) out.push(p('hat_guard', '#28324a')); else headMark(out, b, '#26345c');
  const at = out.length; rig(out, b.rig, a, { rig: '#23262b' }); if (b.bag?.id === 'bp_waist') bag(out, b.bag, { bag: '#2a3140' }, a); for (let i = at; i < out.length; i++) if (out[i].push !== undefined) out[i].push += 0.012; else if (out[i].back !== undefined) out[i].back += 0.010; for (let i = out.length - 1; i >= at; i--) if (out[i].part.startsWith('harness_')) out.splice(i, 1); return body({ bind: 'guard', list: out }, r, { build: { mid: 4, square: 1.5, big: 2, tall: 1.4 }, stand: { straight: 4, port: 1.4, cradle: 1 }, dirt: [0.14, 0.30], more: { lean: -0.02 } });
}
const VIOLET = '#6a4fa0', NAVY = '#22355c';
/** Squads of the bosses (def.look in bosses.js / boss-roster.js). */
export const LOOK = {
  /** 「轟鉄」: a welding shield over the helmet, a torn dark red cape. */
  commander(b, boss, r) { if (!boss) { const o = soldier(b, r, { mask: true, band: '#7a1c17', armour: '#2b2e31', helmet: '#26292b', rig: '#2b2d2c', bag: '#2f3133', boots: '#1a1a19', gaiters: '#2c2d2c', noShield: true }); if (o.has) headMark(o.list, b, '#7a1c17'); return o; } const o = soldier(b, r, { top: '#23262a', pants: '#1d2022', gloves: '#1d1e20', mask: true, armour: '#26292c', rig: '#4a453e', noHelmet: true, noHat: true, noBag: true, band: '#8a1f1a', both: true, high: 1, boots: '#161616', body: { build: [1.12, { wide: 1.18, chest: [1.17, 1.12], belly: [1.04, 1.06], arm: 1.16, leg: 1.08, neck: 1.10 }], stand: { straight: 1 }, more: { carry: 'low', wide: 1.35, lean: 0, chin: 0.05 } } }); o.list.push(p('hat_ach', { 1: '#1b1d20' }), { part: 'weldmask', tint: { 1: [0.310, 0.305, 0.300], 3: hex('#141414') } }, p(o.arm === 3 ? 'cape_h' : 'cape', { 1: '#4a1512', 2: '#2a1210' })); return o; },
  /** 「鶚」: under dead grass and jute, the rifle too. */
  sniper(b, boss, r) { if (!boss) { const o = soldier(b, r, { noHelmet: true, noHat: true, top: '#66502f', pants: '#4b3d2a', gloves: '#3c3020', armour: '#54432c', rig: '#4a3c28', bag: '#5a4628', band: '#b08a34', both: true, long: 1.5, gaiter: 0.6, high: 0.2 }); o.list.push(p('hood', '#6a5430'), p('facecloth', '#4a3a22')); backMark(o.list, b, '#b08a34', o.arm); return o; } const o = soldier(b, r, { top: '#4a4a30', pants: '#3f3f2a', gloves: '#3a3a28', noHelmet: true, noHat: true, mask: true, bag: '#4a4a32', armour: '#45452f', rig: '#45452f', knee: false, high: 0, gaiter: 1, gaiters: '#4a4632', body: { build: [0.99, { wide: 0.98, chest: [0.97, 0.98], belly: [0.94, 0.95], arm: 0.96, leg: 0.96 }], stand: { cradle: 1 }, dirt: [0.8, 0.9], more: { ...HUNCH, restless: 0, lean: 0.10, kneel: 0 } } }), G = hair(['#5c553d', '#454830', '#6b6142', '#3b3425'], 0.45), c = o.list.find((q) => q.part === 'bp_long'); o.list.push(p('hood', '#3f3f2a'), p('ghillie', G), p('g_straw', G)); if (c) o.list.push({ ...p('gh_case', G), back: c.back }); return o; },
  /** 「鬼熊」: a giant under a bear skin, a bear's skull above a welded iron face plate, his hammer on the back. */
  brute(b, boss, r) {
    if (!boss) { const face = pick(r, ['face_d', 'face_h', 'face_k']), out = [p('b_work', { 1: '#4a3a2c', 2: '#4a3a2c', 3: '#2e2b27', 4: '#1c1a18', 5: [0.06, 0.05, 0.04], 6: '#6a2a1e' }), head(face)]; const has = wearAll(out, b); if (!has && face !== 'face_d') out.push(p('beanie', '#241f1c')); if (!FULL.has(b.helmet?.id) && face !== 'face_d') out.push(p('scarf', '#5c261c')); bands(out, '#6a2a1e', false); return body({ bind: 'work', list: out }, r, { build: { big: 3, square: 2, strong: 1 }, stand: { over: 2, side: 2, cradle: 1, crouched: 1 }, dirt: [0.8, 1], more: { neck: 0.18, lean: 0.09 } }); }
    const out = [p('b_overall', { 1: '#54473a', 2: '#54473a', 3: '#2a2622', 4: '#1c1815', 5: [0.05, 0.042, 0.036] }), p('h_balaclava', '#33271c')]; out.push(p('apron', { 1: '#3c2518', 2: '#22160f', 3: '#4a4640' }), p('furcape', hair('#4c382a')), p('furcap', hair('#443225')), p('ironface', { 1: [0.088, 0.074, 0.062], 2: [0.012, 0.011, 0.010], 3: [0.046, 0.037, 0.030] }), p('bearskull', { 1: [0.300, 0.238, 0.150], 2: [0.030, 0.024, 0.018], 3: '#2c1c12', 4: [0.34, 0.275, 0.170] }), p('belt_overall', { 1: '#2c1c12', 2: '#2c1c12', 3: '#5a5a58' }), p('hammer', { 2: '#2c1c12', 3: [0.13, 0.125, 0.12], 4: '#4e3a26' }), p('bs_overall', { 1: '#2c1c12', 2: '#2c1c12', 3: '#4a4640' }));
    return body({ bind: 'overall', list: out }, r, { build: [1.13, { wide: 1.13, chest: [1.15, 1.16], belly: [1.18, 1.34], hips: [1.13, 1.14], arm: 1.22, leg: 1.14, neck: 1.16 }], stand: { ready: 1 }, dirt: [0.9, 1], more: { carry: 'side', one: true, wide: 1.60, neck: 0.20, lean: 0.10, kneel: 0 } });
  },
  /** 「金剛」: steel plates bolted over everything. */
  juggernaut(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { mask: true, band: '#b07820', both: true, top: '#4a4636', body: { build: { big: 2, square: 2, strong: 1 } } }); if (!SHIELD.has(b.helmet?.id)) o.list.push(p('gasmask', { 0: '#75756d' })); return o; }
    const c = '#474a3c', e = '#33372a', out = [uni('#3b4030', '#2c3024', { boots: '#1d1c1a' }), p('h_balaclava'), p('vest', { 1: '#33372a' }), p('a_collar', { 1: e, 2: STRAP }), p('kg_plate', { 1: c }), { ...p('kp_uni', { 1: c, 2: '#a06c20' }), grow: 1.10 }, p('a_groin', { 1: e, 2: STRAP }), p('kg_thigh', { 1: c, 2: STRAP }), p('knee_l', { 1: c, 2: STRAP }), p('knee_r', { 1: c, 2: STRAP }), p('hm_kongo', { 1: c, 3: '#0d0d0c', 4: [0.42, 0.20, 0.05] }), p('p_side', e), p('g_drum', { 8: '#23251f' }), p('bt_hi', '#1d1c1a')]; gloved(out); bag(out, b.bag, { bag: '#3b3a2b' }, 3); bands(out, '#c88a2a'); for (const q of out) if (q.part.startsWith('band_')) q.long = 1.5;
    return body({ bind: 'uni', list: out }, r, { build: [1.12, { wide: 1.12, chest: [1.12, 1.14], belly: [1.14, 1.20], hips: [1.12, 1.12], arm: 1.17, leg: 1.16, neck: 1.10 }], stand: { crouched: 1 }, dirt: [0.6, 0.7], more: { carry: 'hang', wide: 1.62, lean: 0.06, kneel: 0 } });
  },
  /** 「氷雨」: worn white over grey, one violet scarf. */
  snow(b, boss, r) {
    const W = '#a3a9ab', G = '#80868a'; if (!boss) { const o = soldier(b, r, { top: '#9ba1a2', pants: '#8c9293', gloves: '#5c6266', strap: '#6d7376', helmet: '#9ca2a3', armour: '#878d90', rig: '#7a8084', bag: '#878d90', band: VIOLET, boots: '#4a4d50', gaiter: 0.7, high: 0.2, gaiters: '#8a9092' }); if (o.has) headMark(o.list, b, VIOLET); if (!SHIELD.has(b.helmet?.id)) o.list.push(p('facecloth', '#6d7278')); return o; }
    const o = soldier(b, r, { top: W, pants: '#92989a', gloves: '#5c6266', strap: '#6d7376', noHelmet: true, noHat: true, noBag: true, mask: true, armour: '#8f9597', rig: G, bag: '#969c9f', boots: '#4a4d50', high: 0, gaiter: 1, gaiters: '#8f9597', body: { build: [1.0, { wide: 0.96, chest: [0.94, 0.95], belly: [0.90, 0.92], hips: [0.98, 0.97], arm: 0.92, leg: 0.93, neck: 0.95 }], stand: { cradle: 1 }, dirt: [0.2, 0.25], more: { lean: 0, kneel: 0 } } }); o.list.push(p('hood_g', W), p('gog_snow', { 1: [0.15, 0.10, 0.27], 2: '#c3c8ca', 3: '#33363a' }), p('cape_l', { 1: '#a9aeb0', 2: G }), p('scarf_h', VIOLET)); return o;
  },
  /** 「朧」: a pale mask in a black hood, nothing on the back. */
  stalker(b, boss, r) {
    const C = '#1c1d22'; if (!boss) { const o = soldier(b, r, { top: '#5d6064', pants: '#4a4d51', gloves: '#2c2e31', mask: true, noHat: true, armour: '#54575b', helmet: '#5f6265', rig: '#46494d', bag: '#4c4f53', band: '#6a1412', boots: '#26272a', gaiters: '#4a4d50' }); if (!b.helmet) o.list.push(p('hood', '#5d6064')); return o; }
    const o = soldier(b, r, { top: C, pants: '#17181c', gloves: '#18191c', noHelmet: true, noHat: true, noBag: true, mask: true, armour: '#1f2025', rig: '#222329', boots: '#121214', high: 1, body: { build: [1.04, { wide: 0.96, chest: [0.93, 0.93], belly: [0.88, 0.90], hips: [0.95, 0.95], arm: 0.92, leg: 0.92, neck: 0.95 }], stand: { side: 1 }, dirt: [0.2, 0.25], more: { wide: 0.8, side: 0.02, tilt: 0.11, neck: 0.10, kneel: 2 } } }); bands(o.list, '#7a1010', false, 'tie'); o.list.push({ ...p('tail', C), flare: 0.95 }, p('hood', '#18191d'), { part: 'noh', tint: { 0: [0.165, 0.160, 0.150] } }); return o;
  },
  /** 「山鳴」: the shot-firer of the dam. Miner's helmet with a lamp, goggles, grey beard, dynamite across an orange vest, blasting machine and cable on the hips; his powder crew in white helmets. */
  blaster(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#5a5648', pants: '#3f4138', gloves: '#6a5636', armour: '#744023', helmet: '#7a6a34', rig: '#4d4a38', bag: '#5a4a34', band: '#b8901f', boots: '#33291f', noHat: true, body: { build: { square: 2, big: 1, strong: 1 }, dirt: [0.75, 0.95] } }); if (!o.has) o.list.push(p('hm_bump', { 1: '#a4a69c', 3: DARK })); if (!SHIELD.has(b.helmet?.id)) o.list.push(p('facecloth', '#7b7668')); return o; }
    const o = soldier(b, r, { face: 'face_e', top: '#5c5844', pants: '#383930', gloves: '#6b5231', armour: '#84411f', noHelmet: true, noHat: true, bag: '#5a4527', band: '#c29a22', both: true, boots: '#2c241b', high: 1, body: { build: [1.10, { wide: 1.15, chest: [1.16, 1.14], belly: [1.18, 1.28], hips: [1.10, 1.10], arm: 1.18, leg: 1.10, neck: 1.12 }], stand: { ready: 1 }, dirt: [0.85, 0.95], more: { wide: 1.45, neck: 0.14, lean: 0.07, kneel: 0 } } });
    o.list.push(p('hm_bump', { 1: '#a87d1c', 3: DARK }), p('caplamp', { 1: '#1c1d1e', 2: [0.62, 0.57, 0.42] }), p('gog_snow', { 1: [0.09, 0.075, 0.05], 2: '#3c3428', 3: '#1f1c18' }), p('beard', hair('#5f5b52', 0.55)), p('dynamite', { 1: '#2a1d12', 2: '#8a2f22' }), p('blasting', { 1: '#6a4526', 2: '#a07c34', 3: '#b08f20' })); return o;
  },
  /** 「鈴蘭」: protective suit the colour of old paper, rubber apron, hood and gas mask (tanks and flasks: boss-suzuran.js); his assistants in the same colour with bands white as the flower. */
  brewer(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { mask: true, top: '#8f8a6c', pants: '#6f6b55', gloves: '#3a4030', armour: '#4a4f3c', helmet: '#8d8a72', rig: '#45483a', bag: '#55563f', band: '#e2dcc2', both: true, boots: '#23241f', noHat: true, high: 0.8, body: { build: { mid: 2, tall: 1, small: 1 }, dirt: [0.4, 0.6] } }); if (!SHIELD.has(b.helmet?.id)) o.list.push(p('gasmask', { 0: '#6b6c62' })); if (!o.has) o.list.push(p('hood', '#8f8a6c')); return o; }
    const out = [p('b_overall', { 1: '#958c5e', 2: '#958c5e', 3: '#857d54', 4: '#17181a', 5: glove('#28301f') }), p('h_balaclava'), p('gasmask', { 0: '#4c4e48' }), p('hood', '#8f8659'), p('apron', { 1: '#20281f', 2: '#141914', 3: '#8d9390' }), p('belt_overall', { 1: '#17181a', 2: '#17181a', 3: '#8d9390' })]; gloved(out, '#28301f');
    return body({ bind: 'overall', list: out }, r, { build: [1.09, { wide: 1.0, chest: [0.98, 1.0], belly: [0.98, 1.02], hips: [1.0, 1.0], arm: 0.98, leg: 0.96, neck: 1.0 }], stand: { cradle: 1 }, dirt: [0.45, 0.55], more: { ...HUNCH, restless: 0.3, kneel: 0 } });
  },
  /** 「土竜」: railway overalls gone grey, yellowed helmet with a lamp, dust cloth, railway yellow on both arms (rail wrench, flags, lantern: boss-mogura.js); his gang in the same blue with white helmets. */
  burrow(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#3d4c57', pants: '#333d45', gloves: '#6a5a42', armour: '#3b4238', helmet: '#8f928a', rig: '#3a3f3c', bag: '#454a42', band: '#b08d2e', boots: '#221f1b', noHat: true, body: { build: { square: 2, mid: 1, big: 1 }, dirt: [0.8, 1] } }); if (!o.has) o.list.push(p('hm_bump', { 1: '#979a92', 3: DARK })); o.list.push(p('facecloth', '#6e6b60')); return o; }
    const o = soldier(b, r, { face: 'face_h', top: '#34434e', pants: '#2a343c', gloves: '#6b5a3c', armour: '#39423c', noHelmet: true, noHat: true, noBag: true, band: '#b08d2e', both: true, boots: '#1e1b17', high: 1, body: { build: [0.99, { wide: 1.16, chest: [1.16, 1.14], belly: [1.10, 1.16], hips: [1.08, 1.08], arm: 1.20, leg: 1.12, neck: 1.10 }], stand: { crouched: 1 }, dirt: [0.9, 1], more: { ...HUNCH, wide: 1.5, kneel: 0 } } });
    o.list.push(p('hm_bump', { 1: '#9a8a4c', 3: DARK }), p('caplamp', { 1: '#1c1d1e', 2: [0.62, 0.57, 0.42] }), p('gog_snow', { 1: [0.05, 0.07, 0.06], 2: '#3a3a32', 3: '#1b1c1a' }), p('facecloth', '#7a7262')); return o;
  },
  /** 「白炎」: the aluminised fire-entry suit of the pad crew (hood, flask of oxygen and launch key: boss-hakuen.js); his ground crew in burnt orange with silver bands. */
  igniter(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#7a3a1e', pants: '#6a3320', gloves: '#2a2c2d', armour: '#3c4142', helmet: '#c9c6bb', rig: '#33383a', bag: '#454a4b', band: '#b9bebe', both: true, boots: '#1b1c1d', noHat: true, high: 0.8, body: { build: { mid: 2, square: 1, tall: 1, strong: 1 }, dirt: [0.5, 0.8] } }); if (!o.has) o.list.push(p('hm_bump', { 1: '#c4c1b4', 3: DARK })); o.list.push(p('facecloth', '#4a4d4c')); return o; }
    const out = [{ ...p('b_overall', { 1: '#a3a7a6', 2: '#a3a7a6', 3: '#8f9493', 4: '#26282a', 5: glove('#8d9291') }), weave: 1 }, p('h_balaclava', '#17181a'), p('belt_overall', { 1: '#2a2c2d', 2: '#2a2c2d', 3: '#9a9d9c' }), p('bs_overall', { 1: '#2a2c2d', 2: '#2a2c2d', 3: '#9a9d9c' })]; gloved(out, '#8d9291');
    return body({ bind: 'overall', list: out }, r, { build: [1.08, { wide: 1.12, chest: [1.10, 1.10], belly: [1.10, 1.14], hips: [1.10, 1.10], arm: 1.18, leg: 1.16, neck: 1.05 }], stand: { ready: 1 }, dirt: [0.4, 0.5], more: { wide: 1.35, neck: 0.05, kneel: 0 } });
  },
  /** 「鱶」: a canvas diving suit with rubber cuffs and lead boots (copper helmet, weights and harpoon gun: boss-fuka.js); his free divers in black rubber, hood and mask, one white band. */
  diver(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#23272b', pants: '#1e2225', gloves: '#1a1c1e', armour: '#2c3234', helmet: '#33393b', rig: '#2b3032', bag: '#30383a', band: '#a9a89e', both: true, boots: '#17181a', noHat: true, knee: false, body: { build: { strong: 2, mid: 2, tall: 1 }, dirt: [0.2, 0.4] } }); if (!o.has) o.list.push(p('hood', '#1f2326')); o.list.push(p('gog_snow', { 1: [0.05, 0.10, 0.11], 2: '#8a7a2a', 3: '#17181a' })); return o; }
    const out = [{ ...p('b_overall', { 1: '#6c6048', 2: '#6c6048', 3: '#5f5540', 4: '#26282a', 5: glove('#4a3f30') }), weave: 2 }, p('h_balaclava', '#17130f'), p('belt_overall', { 1: '#3a2a1a', 2: '#3a2a1a', 3: '#a88442' }), p('bs_overall', { 1: '#3a2a1a', 2: '#3a2a1a', 3: '#a88442' })]; gloved(out, '#3a2f24');
    return body({ bind: 'overall', list: out }, r, { build: [1.07, { wide: 1.14, chest: [1.12, 1.12], belly: [1.12, 1.18], hips: [1.12, 1.12], arm: 1.20, leg: 1.18, neck: 1.10 }], stand: { ready: 1 }, dirt: [0.5, 0.6], more: { wide: 1.5, neck: 0.06, kneel: 0 } });
  },
  /** 「堰守」: old work clothes and rubber boots (sedge hat, straw cape, gate key: boss-sekimori.js); his water wardens in dark blue rain gear, hoods up, pale blue bands. */
  sluice(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#22343d', pants: '#1c2a31', gloves: '#22282a', armour: '#34403e', helmet: '#474f50', rig: '#36403c', bag: '#3b4a48', band: '#7fa9b8', both: true, boots: '#1b1d1e', noHat: true, high: 1, body: { build: { mid: 2, square: 1, tall: 1 }, dirt: [0.5, 0.75] } }); if (!o.has) o.list.push(p('hood', '#20323b')); o.list.push(p('facecloth', '#4d5a5c')); return o; }
    const o = soldier(b, r, { face: 'face_e', top: '#4b5044', pants: '#33383a', gloves: '#5d4a30', armour: '#3a4036', noHelmet: true, noHat: true, noBag: true, knee: false, boots: '#1c1d1c', high: 1, body: { build: [1.06, { wide: 1.02, chest: [1.02, 1.02], belly: [1.0, 1.04], hips: [1.02, 1.02], arm: 1.04, leg: 1.0, neck: 1.0 }], stand: { ready: 1 }, dirt: [0.7, 0.8], more: { ...HUNCH, wide: 1.2, kneel: 0 } } });
    o.list.push(p('beard', '#5a5750')); return o;
  },
  /** 「織女」: the white suit of the ground crew with orange seams (drone rack and tool arms: boss-orihime.js); her mechanics in work orange. */
  weaver: (b) => suitOutfit(b),
  /** 「雷鳥」: lineman's blue, yellow helmet, long rubber gloves, a collar of white fur (insulator stacks: boss-raicho.js); his gang in the same blue with yellow helmets. */
  lineman(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#33465a', pants: '#2b3845', gloves: '#8a4a1c', armour: '#39434a', helmet: '#a8862a', rig: '#3a4244', bag: '#47505a', band: '#b9b7ab', both: true, boots: '#1f1e1c', noHat: true, high: 1, body: { build: { strong: 1, mid: 2, tall: 1 }, dirt: [0.4, 0.65] } }); if (!o.has) o.list.push(p('hm_bump', { 1: '#a8862a', 3: DARK })); o.list.push(p('facecloth', '#565f66')); return o; }
    const o = soldier(b, r, { face: 'face_g', top: '#23384f', pants: '#1d2c3c', gloves: '#9a4a16', armour: '#2c3a46', noHelmet: true, noHat: true, noBag: true, band: '#b9b7ab', both: true, boots: '#191817', high: 1, body: { build: [1.07, { wide: 1.10, chest: [1.09, 1.08], belly: [1.02, 1.06], hips: [1.04, 1.04], arm: 1.10, leg: 1.06, neck: 1.06 }], stand: { ready: 1 }, dirt: [0.45, 0.6], more: { neck: 0.03, wide: 1.4, kneel: 0 } } });
    o.list.push(p('hm_bump', { 1: '#b08a1e', 3: DARK }), p('gog_snow', { 1: [0.06, 0.10, 0.15], 2: '#2b2d2f', 3: '#17181a' }), p('facecloth', '#2b3a48'), { ...p('furcape', hair('#b9b4a6', 0.35)), push: 0.030, high: [1.30, 1.22, 1.0] }); return o;
  },
  /** 「夜光」: oilskins of a lighthouse keeper, sou'wester hood, white beard (the lamp on his back: boss-yako.js); his watch in the same dull yellow. */
  keeper(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#7c6a30', pants: '#3a3d38', gloves: '#2a2c2c', armour: '#3e453f', helmet: '#8a8a78', rig: '#3b423e', bag: '#54564a', band: '#c9c6b2', both: true, boots: '#1b1c1c', noHat: true, high: 1, body: { build: { mid: 2, tall: 2, small: 1 }, dirt: [0.4, 0.7] } }); if (!o.has) o.list.push(p('hood', '#74632c')); o.list.push(p('facecloth', '#3c4444')); return o; }
    const o = soldier(b, r, { face: 'face_h', top: '#8a7428', pants: '#2f3331', gloves: '#3a2e20', armour: '#3b423c', noHelmet: true, noHat: true, noBag: true, band: '#cfcab4', both: true, boots: '#181919', high: 1, body: { build: [1.08, { wide: 1.02, chest: [1.02, 1.04], belly: [1.02, 1.08], hips: [1.02, 1.02], arm: 1.02, leg: 1.0, neck: 1.0 }], stand: { ready: 1 }, dirt: [0.5, 0.65], more: { ...HUNCH, kneel: 0 } } });
    o.list.push(p('hood', '#8a7428'), p('beard', hair('#a29d92', 0.35)), p('gog_snow', { 1: [0.02, 0.02, 0.02], 2: '#5a4a24', 3: '#201d18' })); return o;
  },
  /** 「羅針」: an iron grey suit, red hood and gloves, the colours of a magnet (plates and needle: boss-rashin.js); his men in grey with red and white. */
  magnet: (b) => suitOutfit(b),
  /** 「天秤」: a violet black suit with pale seams (the two masses: boss-tenbin.js); his men in slate violet. */
  balance: (b) => suitOutfit(b),
  /** 「不知火」: a fireman of the old town: quilted coat in indigo and soot, hood of the same cloth, a red band (his standard: boss-shiranui.js); his men in dark blue with red bands. */
  brigade(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#27303c', pants: '#22282f', gloves: '#5a4a34', armour: '#3a3a36', helmet: '#4a2620', rig: '#3a342c', bag: '#4a4236', band: '#a83220', both: true, boots: '#1e1b18', noHat: true, high: 1, body: { build: { strong: 2, mid: 1, square: 1 }, dirt: [0.7, 1] } }); if (!o.has) o.list.push(p('hood', '#232b36')); o.list.push(p('facecloth', '#7a2a1e')); return o; }
    const o = soldier(b, r, { face: 'face_e', top: '#1d2634', pants: '#1a2029', gloves: '#6a5232', armour: '#33261f', noHelmet: true, noHat: true, noBag: true, band: '#b23420', both: true, boots: '#1a1714', high: 1, body: { build: [1.08, { wide: 1.15, chest: [1.15, 1.12], belly: [1.08, 1.14], hips: [1.06, 1.06], arm: 1.16, leg: 1.10, neck: 1.10 }], stand: { ready: 1 }, dirt: [0.75, 0.9], more: { wide: 1.5, lean: -0.02, kneel: 0 } } });
    o.list.push(p('cape', { 1: '#561a11', 2: '#14161b' }), p('beard', hair('#37322c', 0.5)), p('scarf', '#d0c4a4')); return o;
  },
  /** 「熊蜂」: a beekeeper's pale overall, leather gloves, hat with a black veil (pole and hives: boss-kumabachi.js); his hands in the same cloth, hoods up, black cloth over the face. */
  keeperbee(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#8c8468', pants: '#6a6450', gloves: '#6a4a26', armour: '#4a4a36', helmet: '#8a7a3c', rig: '#4c4a38', bag: '#6a5c38', band: '#c08f1e', both: true, boots: '#2a241c', noHat: true, high: 1, body: { build: { mid: 2, big: 1, small: 1 }, dirt: [0.5, 0.8] } }); if (!o.has) o.list.push(p('hood', '#8c8468')); o.list.push(p('facecloth', '#1c1b18')); return o; }
    const out = [{ ...p('b_overall', { 1: '#a39a78', 2: '#a39a78', 3: '#8d8465', 4: '#2a241c', 5: glove('#7a4f22') }), weave: 2 }, p('h_balaclava', '#14120f'), p('belt_overall', { 1: '#3a2a1a', 2: '#3a2a1a', 3: '#a88442' })]; gloved(out, '#7a4f22');
    return body({ bind: 'overall', list: out }, r, { build: [1.09, { wide: 1.18, chest: [1.18, 1.16], belly: [1.18, 1.28], hips: [1.14, 1.14], arm: 1.22, leg: 1.16, neck: 1.14 }], stand: { ready: 1 }, dirt: [0.5, 0.65], more: { wide: 1.6, neck: 0.02, kneel: 0 } });
  },
  /** 「木霊」: a rubber rain suit in moss green, hood up over a gas mask (two listening horns, amplifier, rod: boss-kodama.js); his patrol in grey green work clothes with pale helmets and ochre bands. */
  listener(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#565e4c', pants: '#363d37', gloves: '#2a2c28', armour: '#3c4438', helmet: '#b3ad92', rig: '#3a4136', bag: '#4a5142', band: '#b88a2c', both: true, boots: '#1b1c1a', noHat: true, high: 1, body: { build: { mid: 2, tall: 1, square: 1 }, dirt: [0.5, 0.75] } }); if (!o.has) o.list.push(p('hm_bump', { 1: '#b3ad92', 3: DARK })); o.list.push(p('facecloth', '#4a5046')); return o; }
    const out = [{ ...p('b_overall', { 1: '#3f4e35', 2: '#3f4e35', 3: '#37452f', 4: '#17181a', 5: glove('#26301f') }), weave: 2 }, p('h_balaclava', '#14150f'), p('gasmask', { 0: '#3a3d36' }), p('hood', '#43523a'), p('belt_overall', { 1: '#1d1a15', 2: '#1d1a15', 3: '#a88442' })]; gloved(out, '#26281f');
    return body({ bind: 'overall', list: out }, r, { build: [1.08, { wide: 1.10, chest: [1.08, 1.08], belly: [1.06, 1.12], hips: [1.08, 1.08], arm: 1.12, leg: 1.10, neck: 1.06 }], stand: { ready: 1 }, dirt: [0.5, 0.65], more: { kneel: 0 } });
  },
  /** 「幻灯」: an old brown suit with long tails, black gloves, nothing to be seen of the head (hat, film gate for a face, projector: boss-gento.js); his ushers in the wine red of the old cinema with pale bands. */
  projectionist(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#5c2128', pants: '#27262c', gloves: '#b8b09a', armour: '#3a2c2c', helmet: '#4a1c22', rig: '#3a3030', bag: '#4a3a34', band: '#cbbd94', both: true, boots: '#19181a', noHat: true, high: 0.4, body: { build: { mid: 2, tall: 2, small: 1 }, dirt: [0.3, 0.5] } }); if (!o.has) o.list.push(p('hat_guard', '#4a1c22')); o.list.push(p('facecloth', '#26242a')); return o; }
    const out = [p('b_blazer', { 1: '#4a3524', 2: '#4a3524', 3: '#352a22', 4: '#14120f', 5: glove('#1d1b1a'), 6: '#8a8068' }), p('h_balaclava', '#141210'), p('tail_c', '#463222')]; gloved(out, '#1d1b1a');
    return body({ bind: 'blazer', list: out }, r, { build: [1.06, { wide: 1.02, chest: [1.02, 1.02], belly: [0.98, 1.0], hips: [0.98, 0.98], arm: 0.98, leg: 0.96, neck: 1.0 }], stand: { ready: 1 }, dirt: [0.3, 0.42], more: { lean: 0.02, kneel: 0 } });
  },
  /** 「野分」: a pale blue storm coat, hood up, orange scarf, snow goggles (mast, cups and balloons: boss-nowaki.js); his observers in the same blue, darker. */
  weather(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#4c6a7a', pants: '#39434a', gloves: '#2c2f31', armour: '#3a444a', helmet: '#b9b8ae', rig: '#353e43', bag: '#4a555a', band: '#c2552a', both: true, boots: '#1d1e1f', noHat: true, high: 1, body: { build: { mid: 2, tall: 2, small: 1 }, dirt: [0.35, 0.6] } }); if (!o.has) o.list.push(p('hood', '#4c6a7a')); o.list.push(p('facecloth', '#2e383e')); return o; }
    const o = soldier(b, r, { face: 'face_h', top: '#6f95a8', pants: '#333c44', gloves: '#26292b', armour: '#37424a', noHelmet: true, noHat: true, noBag: true, band: '#c9562a', both: true, boots: '#18191a', high: 1, body: { build: [1.06, { wide: 1.03, chest: [1.03, 1.04], belly: [1.0, 1.04], hips: [1.02, 1.02], arm: 1.04, leg: 1.02, neck: 1.0 }], stand: { ready: 1 }, dirt: [0.35, 0.5], more: { kneel: 0 } } });
    o.list.push(p('hood', '#6f95a8'), p('beard', hair('#6a655c', 0.4)), p('gog_snow', { 1: [0.10, 0.06, 0.02], 2: '#c9562a', 3: '#1b1d1f' }), p('scarf', '#b5481f')); return o;
  },
  /** 「鳶」: navy work clothes, an orange life vest, white helmet, a towel round the neck (canopy, pole and winch: boss-tobi.js); his hands in navy with orange helmets. */
  recovery(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#2c3f58', pants: '#262d36', gloves: '#8a5a24', armour: '#a8481c', helmet: '#b8521e', rig: '#2d3338', bag: '#3c444a', band: '#c9c5b6', both: true, boots: '#1b1b1a', noHat: true, high: 1, body: { build: { strong: 2, big: 1, mid: 1 }, dirt: [0.5, 0.8] } }); if (!o.has) o.list.push(p('hm_bump', { 1: '#b8521e', 3: DARK })); o.list.push(p('scarf', '#8f8b7c')); return o; }
    const o = soldier(b, r, { face: 'face_e', top: '#223450', pants: '#1d232b', gloves: '#9a6226', armour: '#c2501a', noHelmet: true, noHat: true, noBag: true, band: '#d2cdbc', both: true, boots: '#171716', high: 1, body: { build: [1.10, { wide: 1.15, chest: [1.15, 1.12], belly: [1.08, 1.14], hips: [1.06, 1.06], arm: 1.18, leg: 1.10, neck: 1.12 }], stand: { ready: 1 }, dirt: [0.55, 0.7], more: { wide: 1.5, kneel: 0 } } });
    o.list.push(p('hm_bump', { 1: '#c9c5b8', 3: DARK }), p('beard', hair('#2c2824', 0.4)), p('scarf', '#cfc9b6')); return o;
  },
  /** 「零時」: navy uniform of the launch control, pale belt and bands (white pressure helmet, ring of rods, clock: boss-reiji.js); his controllers in the same navy with white helmets and a pale cloth over the face. */
  control(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#2e374b', pants: '#262b36', gloves: '#2a2c30', armour: '#39404e', helmet: '#b6b7b0', rig: '#343a46', bag: '#434a58', band: '#c8c9c2', both: true, boots: '#18191b', noHat: true, high: 1, body: { build: { mid: 2, tall: 2, strong: 1 }, dirt: [0.3, 0.5] } }); if (!o.has) o.list.push(p('hm_bump', { 1: '#b6b7b0', 3: DARK })); o.list.push(p('facecloth', '#8c9098')); return o; }
    const o = soldier(b, r, { face: 'face_g', top: '#202a42', pants: '#1c212e', gloves: '#b4b5ae', armour: '#2b3446', noHelmet: true, noHat: true, noBag: true, band: '#c8c9c2', both: true, boots: '#141518', high: 1, body: { build: [1.07, { wide: 1.05, chest: [1.05, 1.05], belly: [1.0, 1.04], hips: [1.02, 1.02], arm: 1.04, leg: 1.02, neck: 1.04 }], stand: { ready: 1 }, dirt: [0.2, 0.3], more: { kneel: 0 } } });
    return o;
  },
  /** 「雪崩」: a safety-orange parka with its hood up, a grey scarf, amber goggles, nothing of the face (plough blade for a mask, the blower on his back, the turning lamp: boss-nadare.js); his gang in slate with orange helmets and bands. */
  plowman(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#56616a', pants: '#363d43', gloves: '#2a2c2e', armour: '#3e474d', helmet: '#b0561c', rig: '#3a4146', bag: '#4a5359', band: '#c8641e', both: true, boots: '#1d1f20', noHat: true, high: 1, gaiter: 0.6, gaiters: '#4a5359', body: { build: { strong: 1, mid: 2, tall: 1 }, dirt: [0.3, 0.5] } }); if (!o.has) o.list.push(p('hm_bump', { 1: '#b0561c', 3: DARK })); o.list.push(p('facecloth', '#6b757b')); return o; }
    const o = soldier(b, r, { top: '#96500f', pants: '#2c3135', gloves: '#22262a', armour: '#6e3c12', noHelmet: true, noHat: true, noBag: true, mask: true, band: '#c9c6b2', both: true, boots: '#17191a', high: 1, gaiter: 1, gaiters: '#3a4044', body: { build: [1.11, { wide: 1.16, chest: [1.16, 1.14], belly: [1.12, 1.18], hips: [1.10, 1.10], arm: 1.20, leg: 1.13, neck: 1.10 }], stand: { ready: 1 }, dirt: [0.45, 0.6], more: { ...HUNCH, wide: 1.55, kneel: 0 } } });
    o.list.push(p('hood', '#96500f'), p('gog_snow', { 1: [0.24, 0.11, 0.02], 2: '#2b2d2f', 3: '#17181a' }), p('scarf', '#4b5256')); return o;
  },
  /** 「大錨」: a heavy work coat in oxide red, leather gloves, nothing of the face (mask, anchor, chain, controls: boss-ikari.js); his riggers in slate work clothes, white helmets with an orange band, orange waistcoats. */
  stevedore(b, boss, r) {
    if (!boss) { const o = soldier(b, r, { top: '#46525a', pants: '#2c3134', gloves: '#8a6a3c', armour: '#8a4a1c', helmet: '#bdb9ab', rig: '#3a3c38', bag: '#4a4a42', band: '#b85a1e', both: true, boots: '#1d1b19', noHat: true, high: 1, body: { build: { strong: 2, mid: 1, square: 1 }, dirt: [0.6, 0.9] } }); if (!o.has) o.list.push(p('hm_bump', { 1: '#bdb9ab', 3: '#b85a1e' })); o.list.push(p('facecloth', '#3a3530')); return o; }
    const out = [p('b_coat', { 1: '#38201a', 2: '#38201a', 3: '#262321', 5: glove('#4a3320') }), p('h_balaclava', '#1c1611')]; gloved(out, '#4a3320');
    return body({ bind: 'coat', list: out }, r, { build: [1.11, { wide: 1.17, chest: [1.17, 1.13], belly: [1.12, 1.18], hips: [1.10, 1.10], arm: 1.20, leg: 1.14, neck: 1.12 }], stand: { ready: 1 }, dirt: [0.7, 0.85], more: { wide: 1.6, lean: 0.02, kneel: 0 } });
  },
  /** 「黒潮」: a captain of the merchant navy, navy band with a white stripe. */
  captain(b, boss, r) {
    if (!boss) { const face = pick(r, FACES), out = [p('b_coat'), head(face)], a = 1; rig(out, b.rig, a, {}); if (!helmet(out, b.helmet, { helmet: '#a98a24' })) out.push(p('hood', '#9a7c1c')); else headMark(out, b, NAVY); out.push(p('sv_coat', { 1: '#a8481c', 2: '#5a2a14' }), { part: 'vl_coat', tint: { 2: [0.19, 0.19, 0.18] } }); bag(out, b.bag, {}, a); bands(out, NAVY, true, 'band', '#8f918c'); return body({ bind: 'coat', list: out }, r, { build: { mid: 2, big: 2, square: 2, tall: 1 }, stand: { hang: 2, cradle: 2, side: 1, port: 1 }, dirt: [0.85, 1.0] }); }
    const out = [p('b_captain', { 5: skin('face_e') }), head('face_e'), p('hat_white'), p('tail_c', '#15171d'), p('gold', { 1: '#a8873c', 2: '#141a26' }), p('binos', { 1: '#25292b', 2: '#96804a' })]; bands(out, NAVY, true, 'band', '#8f918c'); return body({ bind: 'captain', list: out }, r, { build: [1.09, { wide: 1.09, chest: [1.11, 1.09], belly: [1.10, 1.20], hips: [1.06, 1.06], arm: 1.08, leg: 1.05, neck: 1.10 }], stand: { over: 1 }, dirt: [0.12, 0.16], more: { chin: 0.07, lean: -0.05, wide: 1.25, kneel: 0 } });
  },
};
/** Space suits in the colours the sides have on earth: drifters in grey and ochre pieces patched together, mercenaries slate with blaze orange bands, allies white and teal, the escorts of 「月蝕」 grey with red, 「月蝕」 in black with a red ring in the visor. A lit lamp on the hood = somebody is alive in there.
 *  zones 1 cloth 2 backpack 3 hips 4 boots 5 gloves 6 bands 7 hood 8 plastic 9 black parts */
const EVA = {
  scav: { 1: '#8b867a', 2: '#77736a', 3: '#7a6338', 4: '#4c4840', 5: '#6b5a38', 6: '#4e4a42', 7: '#9a917c', 8: '#6e6a60', visor: '#b98a3c', lamp: '#ffd9a0' }, pmc: { 1: '#3a4135', 2: '#454c3f', 3: '#30362c', 4: '#282a25', 5: '#282a25', 6: PMC_MARK, 7: '#454c3f', 8: '#7d8286', visor: '#a07a3a', lamp: '#bcd4ff' }, player: { 1: '#b4b7b4', 2: '#bcbfbc', 3: '#8f9391', 4: '#565a5c', 5: '#777c7e', 6: '#3fb0a2', 7: '#bfc2bf', visor: '#b98a3c', lamp: '#7ff0dc' },
  guard: { 1: '#2c3a5c', 2: '#33405f', 3: '#28344f', 4: '#23252a', 5: '#8f9190', 6: '#b7a520', 7: '#c2c4c0', 8: '#7d8286', visor: '#7d8a98', lamp: '#e8f0ff' },
  escort: { 1: '#4d3a37', 2: '#3b2e2c', 3: '#41312f', 4: '#2a2524', 5: '#2a2524', 6: '#a3211a', 7: '#3d302e', 8: '#5a5852', visor: '#26222e', lamp: '#ff9a80' }, boss: { 1: '#26242c', 2: '#1d1b22', 3: '#1b1920', 4: '#1a191d', 5: '#1a191d', 6: '#8f1d17', 7: '#1d1b22', 8: '#3a393e', visor: '#17151b', lamp: '#ff3a20' }, none: { 1: '#a9aaa6', 2: '#aeafab', 3: '#8f918e', 4: '#5c5d5b', 5: '#6d6f72', 6: '#8a3622', 7: '#b0b1ad', visor: '#b8862c', lamp: '#101010' },
};
Object.assign(EVA, {      // 「織女」 and her mechanics (LOOK.weaver)
  weaver: { 1: '#c9c6bc', 2: '#b8541a', 3: '#b9b5aa', 4: '#4a4742', 5: '#b8541a', 6: '#b8541a', 7: '#d2cfc6', 8: '#8f9290', visor: '#b8862c', lamp: '#ffc070' },
  weft: { 1: '#a4521f', 2: '#77736a', 3: '#8a4a22', 4: '#3c3833', 5: '#3f3b36', 6: '#b9b6aa', 7: '#b0a998', 8: '#6e6a60', visor: '#6a5a3a', lamp: '#ffc070' },
});
Object.assign(EVA, {      // 「羅針」 and his men (LOOK.magnet)
  magnet: { 1: '#2f343a', 2: '#8f2a22', 3: '#2a2e33', 4: '#1d1f21', 5: '#8f2a22', 6: '#a9a596', 7: '#8f2a22', 8: '#8f9290', visor: '#8d98a0', lamp: '#ffb0a0' },
  filing: { 1: '#5c5f62', 2: '#7c2a24', 3: '#505356', 4: '#2e2d2c', 5: '#2e2d2c', 6: '#9a2c24', 7: '#a5a39a', 8: '#6e6a60', visor: '#5a6068', lamp: '#ffb0a0' },
});
Object.assign(EVA, {      // 「天秤」 and his men (LOOK.balance)
  balance: { 1: '#2c2a44', 2: '#3a3856', 3: '#26243a', 4: '#191824', 5: '#a9a6bc', 6: '#a9a6bc', 7: '#34324e', 8: '#7d8286', visor: '#6a5aa8', lamp: '#b8b0ff' },
  counter: { 1: '#4a4860', 2: '#3a3a48', 3: '#424056', 4: '#26252e', 5: '#26252e', 6: '#8f8cb0', 7: '#5a586e', 8: '#6e6a70', visor: '#3c3850', lamp: '#b8b0ff' },
});
/** The suits of drifters are put together from what was lying around: every one another mixture of grey and ochre. */
const PATCH = ['#8b867a', '#7a6338', '#6d6a62', '#8f8268', '#5f5a50', '#86703f'];
/** Parts of a suit in one of the colour sets. lit: lamps on. r: mixes the pieces (drifters). */
export function suitParts(k, lit = true, r = null) { const c = { ...(EVA[k] || EVA.none) }; if (r && k === 'scav') { const a = PATCH.map((v) => [r(), v]).sort((x, y) => x[0] - y[0]).map((e) => e[1]); [c[1], c[3], c[7], c[5], c[2]] = a; } c[3] = shade(c[1], 0.93); const q = (n, t) => ({ ...p(n, t), units: 1 }), z = {}; for (let i = 1; i < 10; i++) if (c[i]) z[i] = c[i]; const m = [6].filter(() => k === 'guard' || k === 'pmc' || k === 'player' || k === 'escort'); for (const i of m) z[i] = cloth(c[i]).all; const list = [p('b_eva', z), p('eva_limbs', z), p('eva_fit', z), q('eva_visor', c.visor), q('eva_lamp', lit ? c.lamp : '#0c0c0d')]; if (k === 'boss') list.push(q('eva_ring', lit ? '#6e0a03' : '#1a0504')); return list; }
/** Looks that are suits: [the boss, his escorts]. */
const SUITS = { balance: ['balance', 'counter'], magnet: ['magnet', 'filing'], weaver: ['weaver', 'weft'] };
export const suitKind = (b) => (SUITS[b.ctl?.squad?.def?.look] ? SUITS[b.ctl.squad.def.look][b.K?.boss ? 0 : 1] : b.K?.boss ? 'boss' : b.escortOf || /gesshoku/.test(b.kind || '') ? 'escort' : b.kind === 'guard' ? 'guard' : EVA[b.faction] ? b.faction : 'scav');
export function suitOutfit(b) { const k = suitKind(b), r = rng((b.id || 1) * 3 + 1), o = { bind: 'eva', list: suitParts(k, true, r) }; o.scale = k === 'boss' ? 1.06 : +rr(r, 0.965, 1.03).toFixed(3); o.style = { ...STAND[any(r, k === 'scav' ? { cradle: 2, side: 1, hang: 1 } : { ready: 2, port: 1, hang: 1 })](r), kneel: Math.floor(r() * 3), ...(k === 'scav' ? { lean: 0.10, neck: 0 } : { neck: 0 }) }; o.list[0].life = [k === 'scav' ? 0.8 : k === 'boss' ? 0.2 : 0.4, r()]; return o; }
LOOK.eva = suitOutfit;
/** Bounty targets: gold cloth, a skull painted on the mask, a collar of fur, an ochre cape (the dark red one belongs to 轟鉄), a belt of cartridges. */
function bounty(b, r) { const o = pmc(b, r, { mark: '#d8a92c', noBag: true, noShield: true, lowCollar: true, top: '#4a4438', pants: '#3f3a30', body: { build: [1.07, { wide: 1.08, chest: [1.09, 1.07], belly: [0.98, 0.99], arm: 1.11, leg: 1.06, neck: 1.07 }], stand: { over: 1, port: 1, ready: 1 }, dirt: [0.5, 0.7] } }); if (!FULL.has(b.helmet?.id)) { o.list = o.list.filter((q) => q.part !== 'headset'); o.list.push({ part: 'skullmask', tint: { 0: [0.30, 0.290, 0.265] } }, p('maskcord', '#1a1814'), mark('scarf', '#d8a92c')); } o.list = o.list.filter((q) => !q.part.startsWith('pt_b')); o.list.push(p(o.arm === 3 ? 'cape_h' : 'cape', { 1: '#5b4f2c', 2: '#2c2010' }), p('bandolier', { 1: '#5a3a1c', 2: '#a8843a' }), { ...p('furcape', hair('#5d5444', 0.5)), push: 0.040, high: [1.33, 1.24, 1.0] }); return o; }

/** Last touches: hair goes under hats, a cloth over the mouth under the hood, the balaclava gets its neck. */
const HAT = /^(beanie|boonie|hood(_g)?$|hat_|hm_|furcap)/, finish = (o) => { if (!o) return o; const hat = o.list.some((q) => HAT.test(q.part)); const hood = o.list.some((q) => /^(hood|hood_g|b_hood)$/.test(q.part)); for (const q of o.list) { if (hat && q.part.startsWith('h_face')) q.tuck = 1; if (hood && o.style) o.style.hood = 0.012; if (hood && q.part === 'facecloth') q.part = 'facecloth_o'; if (hood && q.part === 'scarf') q.part = 'scarf_h'; } if (o.list.some((q) => q.part === 'h_balaclava')) o.list.push(p('neck', '#151617')); shod(o.list); return o; };
/** Rubber soles and laces (tools/chars/soles.mjs) for everybody who wears shoes; darker than what is above them. */
function shod(l) { const b = l[0]?.part; if (!/^b_(?!eva)/.test(b || '') || l.some((q) => q.part.startsWith('so_'))) return; const c = l[0].tint, z = Array.isArray(c) ? c : c?.[b === 'b_medic' || b === 'b_coat' ? 1 : 4], d = z?.length ? (z[0] + z[1] + z[2]) / 3 : 0.03, trousers = l[0].tint?.[3]; if (b !== 'b_medic' && b !== 'b_coat' && z?.length && trousers?.length) { const k = Math.min(1, Math.max(0.010, 0.70 * (trousers[0] + trousers[1] + trousers[2]) / 3) / (d || 1)); if (k < 1) { l[0].tint[4] = z.map((v) => v * k); const e = l.find((q) => q.part === 'bt_hi'); if (e?.tint?.[1]?.length) e.tint[1] = e.tint[1].map((v) => v * k); } } const pale = d < 0.035; l.push({ part: 'so_' + b.slice(2), tint: { 1: [0.0105, 0.0100, 0.0095], 2: pale ? [0.085, 0.078, 0.066] : [0.020, 0.018, 0.016] } }); }

/** The five traders of the hideout (src/hideout-npcs.js). */
export function traderOutfit(id) {
  const P = { haisagi: { bind: 'uni', idle: 'idle2', work: 'write', gest: ['note', 'look1', 'talk'], list: [{ ...p('b_uni', { 1: '#6a6650', 2: '#6a6650', 3: '#3f4038', 4: '#1c1b19', 5: skin('face_e'), 6: '#9a9c94' }), tex: 'uni_p' }, head('face_e'), p('hat_cap', { 1: '#565340' }), p('bandolier_u', { 1: '#5a4026', 2: '#c9a24a' }), p('belt_uni', { 1: '#17181a', 2: '#17181a', 3: '#b08a40' }), p('g_clip', { 1: '#5e4830', 2: '#a8a496', 3: '#7f8488', 4: '#3c3e40' }), p('g_pen', { 1: '#1d2126', 2: '#8d9195' })] },
    iwatsubame: { bind: 'overall', idle: 'work', work: 'polish', gest: ['scratch', 'think'], list: [p('b_overall', { 1: '#6b4f30', 2: '#6b4f30', 3: '#4e3922', 4: '#2a1d12', 5: skin('face_b') }), head('face_b'), p('beanie', '#3a2a1c'), p('apron', { 1: '#4a3422', 2: '#2a1d12', 3: '#5a5a58' }), p('scarf', '#a0442e'), p('g_helm', { 1: '#45443a', 2: '#2a2c25', 3: '#2b2a26' }), p('g_rag', '#7c4a34')] },
    shirakaba: { bind: 'medic', idle: 'fIdle', work: 'dose', gest: ['fThink', 'fTalk'], list: [p('b_medic', { 1: [0.140, 0.136, 0.126] }), head('face_med'), p('g_vial', { 1: [0.17, 0.20, 0.21], 2: '#9aa0a4', 3: '#b5b2a6' }), p('g_syr', { 1: '#aeb2b2', 2: '#9da2a6', 3: '#3f7f8c' })] },
    karasu: { bind: 'blazer', idle: 'wait', work: 'inspect', gest: ['shrug', 'talk2'], list: [p('b_blazer', { 1: '#25272e', 2: '#25272e', 3: '#1e2025', 4: '#17150f', 5: skin('face_f'), 6: '#6a2a2a' }), head('face_f'), p('boonie', { 1: '#1d1e23', 2: '#4a1a1c' }), p('tail_c', '#25272e'), p('g_watch', { 1: '#a8843a', 2: '#b9b29e', 3: '#1a1815' }), p('g_lens', { 1: '#8d7a4a', 2: '#3b2618' })] },
    yotaka: { bind: 'hood', idle: 'think', work: 'tablet', gest: ['look2', 'talk'], list: [p('b_hood', { 1: '#3a3b42', 2: '#2f3037', 3: '#2a2b30', 5: skin('face_j') }), head('face_j'), p('facecloth', '#26262b'), p('cape_u', '#443d55'), p('tail', '#303138'), p('g_tab', { 1: '#1c1d22', 2: '#121317' }), p('g_tabg', { 1: '#2c2358', 2: '#8fd8e8', 3: '#8f7fd8' })] } }; if (P[id]) P[id].list[0].life = [{ haisagi: 0.45, iwatsubame: 0.75, shirakaba: 0.75, karasu: 0.25, yotaka: 0.45 }[id], 0.37]; return finish(P[id]);
}

export const outfit = (b) => finish(wearing(b));
function wearing(b) {
  const r = Object.assign(rng(b.id || 1), { id: b.id || 1 }), K = b.K || {}, look = b.ctl?.squad?.def?.look; if (b.suit) { const s = b.suit(b, r); if (s) return s; }
  if (look && LOOK[look]) return LOOK[look](b, !!K.boss, r); if (b.bounty) return gear3(b, bounty(b, r)); if (K.look === 'pmc') return gear3(b, pmc(b, r)); if (K.look === 'drifter') return gear3(b, drifter(b, r));
  if (b.faction === 'player' || b.callsign) return ally(b, r); if (b.kind === 'guard') return guard(b, r);
  if (K.boss) { const o = soldier(b, r, { mask: true, band: '#9a7a2a', both: true, high: 1, body: { build: [1.06, { wide: 1.09, chest: [1.10, 1.08], belly: [1.05, 1.08], arm: 1.10, leg: 1.08, neck: 1.08 }], stand: { ready: 1 }, more: { carry: 'port', wide: 1.4 } } }); o.list.push(p('a_thigh', { 1: '#24281f', 2: STRAP })); headMark(o.list, b, '#9a7a2a'); return o; } return gear3(b, soldier(b, r, { bare: r() < 0.4 }));
}
/** ホームと装備画面に立つ自分: 炭色の服、金の細い腕章。防具・頭・リグ・バッグは装備中の物をその色のまま。(src/ui/home-actor.js) */
export function heroOutfit(eq) {
  const b = { id: 3, kind: 'hero', helmet: eq?.helmet, armor: eq?.armor, rig: eq?.rig, bag: eq?.backpack, K: {} }, r = rng(41), full = FULL.has(b.helmet?.id);
  const out = [uni('#43474b', '#33363a', { gloves: '#26272a', shirt: '#1d1f22' }), head('face_a')], o = { noShield: false, strap: '#24262a' }, has = wearAll(out, b, o);
  gloved(out, '#2a2b2e'); out[0].tint[4] = hex('#221f1c'); out.push(p('bt_hi', { 0: '#171514', 1: '#2a2622', 2: '#171514', 3: '#171514' })); if (!out.some((q) => q.part.startsWith('knee_') || q.part === 'kp_uni')) for (const s of 'rl') out.push(p('knee_' + s, { 1: '#2d3034', 2: '#1e2023', 3: '#151617' }));
  bands(out, '#c9ab6c', false); if (!full && b.helmet?.id !== 'hm_nv2') { out.push(p('headset', { 0: '#6f7175', 1: '#2b2d30' })); if (!has) out.push(p('hs_top', { 1: '#2b2d30', 3: '#17181a' })); }
  return gear3(b, body({ bind: 'uni', list: out, has, arm: o.arm }, r, { build: [1.0, { wide: 1.02, chest: [1.02, 1.01], belly: [0.96, 0.97] }], stand: { ready: 1 }, dirt: [0.06, 0.12], more: { carry: 'low', wide: 1.18, step: 0.05, lean: 0.01, neck: 0.02, sink: 0.008, yaw: -0.14, side: 0.022, toeL: 0.14, toeR: 0.34, gunDip: -0.05 } }));
}
