// ============================================================
// GREYZONE — people: who wears what. outfit(bot) -> { bind, list } of parts with tints for assets.js mergeParts.
// The real equipment decides (armour, helmet, rig, bag: what you see is what drops); factions and bosses add their
// clothes and one mark each: 傭兵 blaze orange, allies teal, 轟鉄 dark red, 金剛 amber, 朧 blood red, 黒潮 blue, bounty gold.
// ============================================================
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
/** Hands in the colour of the face. */
const skin = (face) => (DATA.J.heads[face] || [0.80, 0.58, 0.45]).map((v, i) => +(0.25 * Math.min(1.25, (v / [0.80, 0.58, 0.45][i]) ** 2.2)).toFixed(4));
/** Gloves: the hands are painted in skin colours, so the hue of the skin has to be taken out of the cloth colour. */
const glove = (h) => hex(h).map((v, i) => +(v * 0.25 / [0.442, 0.212, 0.125][i]).toFixed(4));
/** Uniform: digital camouflage only for the mercenaries (o.camo), plain worn cloth for everybody else. */
const uni = (top, pants, o = {}) => ({ ...(o.camo ? {} : { tex: 'uni_p' }), ...p('b_uni', { 1: top, 2: o.sleeve || top, 3: pants, 4: o.boots || '#2b2925', 5: o.face ? skin(o.face) : glove(o.gloves || '#2b2c29'), 6: o.shirt || '#24261f' }) });
const FACES = ['face_a', 'face_g', 'face_c', 'face_b'], FULL = new Set(['hm_maska', 'hm_kongo', 'hm_crimson']), SHIELD = new Set([...FULL, 'hm_heavy']);

// ---------------------------------------------------------------- equipment
/** Straps and soft vests exist for the slim uniform, for thick shoulders (hood, fur collar), for the padded vest and for everything else. */
const fit = (out) => ({ b_uni: '_u', r_uni: '_u', b_hoodie: '_h', b_jacket: '_h', b_vestciv: '_v' }[out[0]?.part] || '');
const soft = (h, k = 0.32) => { _c.set(h); const l = _c.r * 0.3 + _c.g * 0.59 + _c.b * 0.11; _c.setRGB(_c.r + (l - _c.r) * k, _c.g + (l - _c.g) * k, _c.b + (l - _c.b) * k); return '#' + _c.getHexString(); };   // field colours: less saturated than the item icons
function armour(out, it, o) {
  const d = it && ITEMS[it.id]; if (!d) return 0; const cls = d.armorClass || 1, c = o.armour || soft(d.color || '#3c4a3a'), id = it.id, dk = shade(c, 0.6), suit = d.look === 'suit' || cls >= 6;
  const u = fit(out); if (cls <= 2) { out.push(p('v_soft' + u, c)); return 1; } if (id === 'ar_patrol' || id === 'ar_police') { out.push(p('v_police' + u, { 1: c, 2: id === 'ar_police' ? '#c9c9b8' : dk })); return 1; }
  const push = DATA.J.push?.vest?.[out[0].part.slice(2) + 2] || 0; out.push({ ...p('vest', { 1: c }), push }); if (cls >= 5) { out.push(p('a_collar', dk), p('a_groin', c)); if (id !== 'ar_elite') out.push({ ...p('a_plate', shade(c, 0.85)), push }); } if (id === 'ar_assault') out.push(p('a_groin', c)); if (suit) out.push(p('a_thigh', shade(c, 0.85))); if (id === 'ar_samurai') out.push(p('a_lamel', { 1: '#7a2a22', 2: '#2b2320' })); else if (rarityOf(d) >= 3 || cls >= 5) out.push(p('a_should' + (/_uni|_overall/.test(out[0].part) ? '' : '_h'), shade(c, 0.8))); return cls >= 5 && id !== 'ar_elite' ? 3 : 2;
}
function shade(h, k) { _c.set(h).multiplyScalar(k); return '#' + _c.getHexString(); }
function rig(out, it, arm, o) {
  const d = it && ITEMS[it.id]; if (!d) return; const c = o.rig || soft(d.color || '#4a4a3a'), u = fit(out), id = it.id, big = /assault|raider|spider|crimson|bulwark/.test(id), P = (n, t = c) => out.push({ ...p(n, t), push: DATA.J.push?.[n]?.[out[0].part.slice(2) + Math.min(2, arm || 0)] || 0 });
  if (id === 'rig_belt') { out.push(p('belt' + u, { 1: shade(c, 0.65), 2: c, 3: DARK })); P('p_side'); P('p_butt'); return; }
  if (arm < 2) out.push(p('harness' + u + (arm === 1 ? 1 : ''), shade(c, 0.7))); if (id === 'rig_harness') { P('p_chest'); P('p_low'); return; } if (id === 'rig_panel') { P('p_low'); P('p_radio', { 1: c }); return; }
  if (arm < 3) P('p_mags'); if (id !== 'rig_chest' || arm === 3) P('p_low'); if (big) { P('p_side'); if (arm < 3) P('p_chest'); }
}
function helmet(out, it, o) {
  const d = it && ITEMS[it.id]; if (!d) return false; const c = o.helmet || soft(d.color || '#3d4637'), id = it.id, dk = shade(c, 0.55);
  if (id === 'hm_cap') out.push(p('hat_cap', { 1: c })); else if (id === 'hm_fast') out.push(p('hm_fast', { 1: c, 3: DARK })); else if (id === 'hm_bump') out.push(p('hm_bump', { 1: c, 3: DARK })); else if (id === 'hm_maska') out.push(p('hm_maska', { 1: c, 3: '#0b0d10' })); else if (id === 'hm_kongo') out.push(p('hm_kongo', { 1: c, 4: '#a8640c' })); else if (id === 'hm_crimson') out.push(p('hm_crimson', { 1: c, 2: '#2a1213', 5: '#b08a3a' }), p('menpo'));
  else { out.push(p('hat_ach', { 1: c })); if (id === 'hm_nv2') out.push(p('hat_nvg', { 1: '#26282a' })); if (id === 'hm_heavy') out.push(p('hm_visor', { 2: dk, 3: '#10161a' })); } return true;
}
function bag(out, it, o, arm = 0) {
  const d = it && ITEMS[it.id]; if (!d) return; const c = o.bag || soft(d.color || '#4c533d'), cells = (d.gw || 3) * (d.gh || 3), L = d.look, n = it.id === 'bp_sling' ? 'bp_sling' : it.id === 'bp_misago' ? 'bp_long' : L ? 'bp_' + ({ waist: 'waist', roll: 'roll', assault: 'assault', raid: 'raid', carbon: 'carbon', frame: 'frame' }[L] || 'tac') : cells >= 30 ? 'bp_large' : 'bp_tac'; out.push(p(n, { 1: c, 2: shade(c, 0.6), 3: shade(c, 0.8), 4: '#3a3a38' })); if (n !== 'bp_waist') out.push(p(`${n === 'bp_sling' ? 'bl' : 'bs'}${o.fit || fit(out)}${arm > 1 ? 2 : arm || ''}`, shade(c, 0.6)));
}
const wearAll = (out, b, o = {}) => { const a = armour(out, b.armor, o); rig(out, b.rig, a, o); const h = o.noHelmet ? false : helmet(out, b.helmet, o); bag(out, b.bag, o, a); return h; };
/** Cloth of the marks (orange, teal, gold): worn fabric that only shows the light falling on it. Without the limit it would stand out in the dark as if it glowed. */
const cloth = (c) => { const v = hex(c), k = Math.min(1, 0.40 / Math.max(...v)); return { all: v.map((x) => +(x * k + 0.004).toFixed(4)) }; }, mark = (n, c) => ({ part: n, tint: cloth(c) });
const bands = (out, c, both = true) => { out.push(mark('band_r', c)); if (both) out.push(mark('band_l', c)); };

// ---------------------------------------------------------------- factions
function pmc(b, r, o = {}) {
  const out = [uni(o.top || '#50544a', o.pants || '#4a4e44', { boots: '#1d1c1a', camo: 1 }), p('h_balaclava')], has = wearAll(out, b, o), id = b.helmet?.id; void r; if (!SHIELD.has(id) && id !== 'hm_nv2') out.push(p('headset', { 0: '#ffffff', 1: '#4a4d43' })); out.push(p('knee', { 1: '#1e201d', 2: STRAP })); if (o.mark !== null) { bands(out, o.mark || PMC_MARK); if (has && !FULL.has(id) && id !== 'hm_cap') out.push(mark(id === 'hm_fast' || id === 'hm_bump' ? 'hat_band_s' : 'hat_band', o.mark || PMC_MARK)); } return { bind: 'uni', list: out };
}
const DR = { tops: ['#6b5340', '#7a7770', '#566b82', '#8a7f5c', '#6f4a3a', '#6e4a4a', '#857348', '#6a5f66', '#8d8b82', '#4f5d6e', '#8a8f96'], pants: ['#3e4c62', '#4a4d55', '#565349', '#4b3e31', '#6c6650', '#4a4440', '#5b5a52'], hats: ['#2b2b2b', '#5a2c2a', '#3c4a5e', '#5d5f52', '#7a6e5a', '#4a3a2c'], scarf: ['#5c3a33', '#4f5a6a', '#6a6d5e', '#8a8578', '#3f3a34', '#6b2f2a'] };
const BODIES = ['hoodie', 'jacket', 'flannel', 'work', 'vestciv', 'blazer', 'hood'], CIV = ['face_a', 'face_g', 'face_b', 'face_c', 'face_e', 'face_f', 'face_h', 'face_k', 'face_d', 'face_i', 'face_l'];
let cast = { bodies: BODIES, faces: CIV };
/** Every raid has its own crowd: five sorts of clothes and eight faces (all of them would not fit into the picture atlas). */
export function newCast() { DUST.value = 0; const mix = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((e) => e[1]); cast = { bodies: ['hoodie', ...mix(BODIES.slice(1)).slice(0, 4)], faces: ['face_a', 'face_g', ...mix(CIV.slice(2)).slice(0, 5)] }; }
const HATLESS = new Set(['face_d', 'face_i']);   // knitted cap / big hair belong to the head
function drifter(b, r) {
  const helm = !!(b.helmet && ITEMS[b.helmet.id]), k = pick(r, helm ? cast.bodies.filter((n) => n !== 'hood') : [...cast.bodies, 'hoodie']), top = pick(r, DR.tops), pants = hex(pick(r, DR.pants), 1.4), sc = pick(r, DR.scarf), face = k === 'hood' ? 'face_j' : pick(r, helm ? cast.faces.filter((n) => !HATLESS.has(n)) : cast.faces);
  const out = [p('b_' + k, { 1: top, 2: k === 'vestciv' ? pick(r, DR.tops) : top, 3: pants, 5: skin(face), 6: pick(r, ['#8a8578', '#5c5a52', '#6a6d5e']), ...(k === 'work' ? { 4: '#26241f', 5: [0.07, 0.06, 0.05] } : k === 'blazer' || k === 'vestciv' ? { 4: [0.12, 0.11, 0.1] } : {}) }), p('h_' + face)]; wearAll(out, b); const h = r(), fc = r();
  if ((k === 'blazer' || k === 'work') && r() < 0.6) out.push(p('tail', top)); if (!helm && k !== 'hood' && !HATLESS.has(face)) { if (k === 'hoodie' && h < 0.45) out.push(p('hood', top)); else if (h < 0.55) out.push(p('beanie', pick(r, DR.hats))); else if (h < 0.75) out.push(p('hat_cap', { 1: pick(r, DR.hats) })); } if (!FULL.has(b.helmet?.id) && face !== 'face_d') { if (fc < 0.35) out.push(p('facecloth', sc)); else if (fc < 0.6 && k !== 'hood') out.push(p('scarf', sc)); } return { bind: k, list: out };
}
function soldier(b, r, o = {}) {   // guards, squads without a look of their own, allies
  const h = (v) => '#' + new THREE.Color(v ?? 0x4a4a3a).multiplyScalar(1.45).getHexString(), K = b.K, face = o.face || pick(r, FACES), top = o.top || h(K.color), out = [uni(top, o.pants || h(K.pants), o.bare ? { face } : { gloves: o.gloves }), p(o.mask ? 'h_balaclava' : 'h_' + face)], has = wearAll(out, b, o); if (!has && !o.noHat) out.push(p(r() < 0.5 ? 'beanie' : 'hat_cap', shade(top, 0.7))); if (o.knee !== false) out.push(p('knee', { 1: shade(top, 0.5), 2: o.strap || STRAP })); if (o.mark) bands(out, o.mark, o.both ?? false); return { bind: 'uni', list: out, has };
}
/** Squads of the bosses (def.look in bosses.js / boss-roster.js). */
export const LOOK = {
  commander(b, boss, r) { if (!boss) return soldier(b, r, { mask: true, mark: '#8a1f1a' }); const o = soldier(b, r, { top: '#23262a', pants: '#1d2022', gloves: '#1d1e20', mask: true, armour: '#202327', noHelmet: true, mark: '#8a1f1a', both: true }); o.list.push(p('hat_ach', { 1: '#17191c' }), p('hm_visor', { 2: '#121315', 3: '#0c1014' }), p('slit', '#c01408'), p('cape', '#4a1512'), p('a_thigh', '#17191b')); return o; },
  sniper(b, boss, r) { if (!boss) { const o = soldier(b, r, { noHelmet: true, noHat: true, mark: '#5f6b34' }); o.list.push(p('boonie', '#6b6446'), p('facecloth', '#5a5a3c')); return o; } const o = soldier(b, r, { top: '#3d4427', pants: '#343a22', gloves: '#3a3d28', noHelmet: true, noHat: true, mask: true, bag: '#3d4427' }); o.list.push(p('hood', '#39401f'), p('ghillie', { 1: '#434d2b', 2: '#323a20', 3: '#63633d' })); return o; },
  brute(b, boss, r) { if (!boss) { const face = pick(r, ['face_d', 'face_h', 'face_k']), out = [p('b_work', { 1: '#4a3a2c', 2: '#4a3a2c', 3: '#2e2b27', 4: '#1c1a18', 5: [0.06, 0.05, 0.04], 6: '#6a2a1e' }), p('h_' + face)]; const has = wearAll(out, b); if (!has && face !== 'face_d') out.push(p('beanie', '#241f1c')); if (!FULL.has(b.helmet?.id) && face !== 'face_d') out.push(p('facecloth', '#6a2a1e')); bands(out, '#6a2a1e', false); return { bind: 'work', list: out }; } const out = [p('b_overall', { 1: '#8a7a68', 2: '#8a7a68', 3: '#2a2622', 4: '#1c1815', 5: skin('face_h') }), p('h_face_h')]; const a = b.bag; out.push(p('apron', { 1: '#4a2c1c', 2: '#2c1c12' }), p('gasmask', { 0: '#6a6a60' }), p('a_should', '#5a3622'), p('belt', { 1: '#2c1c12', 2: '#2c1c12', 3: '#5a5a58' })); if (a) bag(out, a, {}); return { bind: 'overall', list: out }; },
  juggernaut(b, boss, r) { if (!boss) { const o = soldier(b, r, { mask: true, mark: '#c88a2a' }); if (!SHIELD.has(b.helmet?.id)) o.list.push(p('gasmask', { 0: '#8a8a80' })); return o; } const c = '#3e4332', o = { bind: 'uni', list: [uni('#3b4030', '#2c3024'), p('h_balaclava'), p('vest', { 1: '#33372a' }), p('a_collar', '#2a2d25'), p('a_plate', c), p('a_should', c), p('a_groin', '#33372a'), p('a_thigh', c), p('knee', { 1: c, 2: STRAP }), p('hm_kongo', { 1: c, 4: '#a8640c' }), p('p_side', '#33372a'), p('g_drum', { 8: '#23251f' })] }; bag(o.list, b.bag, {}, 2); bands(o.list, '#c88a2a'); return o; },
  snow(b, boss, r) { const W = '#c0c5c6', G = '#9ca2a4'; if (!boss) { const o = soldier(b, r, { top: '#b9bebd', pants: '#a5aaa9', gloves: '#767c7f', strap: '#83898b', helmet: '#b9bfbf', armour: '#a8aeaf', rig: '#9aa0a1', bag: '#a8aeaf', mark: '#6f8fa8' }); if (!SHIELD.has(b.helmet?.id)) o.list.push(p('facecloth', G)); return o; } const o = soldier(b, r, { top: W, pants: '#adb2b2', gloves: '#8a9093', strap: '#8b9193', noHelmet: true, noHat: true, mask: true, armour: '#adb2b3', rig: G, bag: '#b4b9ba' }); o.list.push(p('hood', W), p('swat_gog', { 0: '#6a7076' }), p('cape_l', '#c9cecf')); return o; },
  stalker(b, boss, r) { const C = '#1c1d22'; if (!boss) { const o = soldier(b, r, { top: '#25262b', pants: C, gloves: '#1c1d21', mask: true, noHat: true, armour: '#26272c', rig: '#2b2c33', bag: '#26272c', mark: '#5a0c0c' }); if (!b.helmet) o.list.push(p('hood', '#25262b')); return o; } const o = soldier(b, r, { top: C, pants: '#17181c', gloves: '#18191c', noHelmet: true, noHat: true, mask: true, armour: '#1f2025', rig: '#222329', mark: '#7a1010' }); o.list.push(p('tail', C), p('hood', '#18191d'), p('noh')); return o; },
  captain(b, boss, r) { if (!boss) { const face = pick(r, FACES), out = [p('b_coat'), p('h_' + face)]; rig(out, b.rig, 1, {}); if (!helmet(out, b.helmet, { helmet: '#c9a227' })) out.push(p('hood', '#b8931f')); out.push(p('v_police', { 1: '#d2581e', 2: '#b9b7ad' })); bag(out, b.bag, {}, 1); bands(out, '#1f5a8a'); return { bind: 'coat', list: out }; } const out = [p('b_captain'), p('h_face_e'), p('hat_white'), p('tail', '#131418'), p('gold', { 1: '#c9a54a', 2: '#141a26' }), p('binos', { 1: '#25292b', 2: '#b3985a' })]; bag(out, b.bag, { fit: '_c' }); bands(out, '#1f5a8a', false); return { bind: 'captain', list: out }; },
};
/** Space suits: salvagers in dirty orange, mercenaries in dark blue, allies in white and teal, the escorts of 「月蝕」 in grey white with red, 「月蝕」 in black with a red ring in the visor. A lit lamp on the hood = somebody is alive in there.
 *  zones 1 cloth 2 backpack 3 hips 4 boots 5 gloves 6 bands 7 hood 8 plastic 9 black parts */
const EVA = {
  scav: { 1: '#a8612a', 2: '#9c978a', 3: '#7e4a24', 4: '#5a554c', 5: '#565047', 6: '#27557c', 7: '#a9a493', visor: '#b98a3c', lamp: '#ffd9a0' }, pmc: { 1: '#38465c', 2: '#4a5564', 3: '#2c3748', 4: '#30343a', 5: '#30343a', 6: PMC_MARK, 7: '#4a5564', 8: '#8d9296', visor: '#a07a3a', lamp: '#bcd4ff' }, player: { 1: '#d3d5d3', 2: '#dcdedc', 3: '#b9bcbb', 4: '#6d7174', 5: '#8d9193', 6: '#3fb0a2', 7: '#dfe1df', visor: '#b98a3c', lamp: '#7ff0dc' },
  escort: { 1: '#aeaaa0', 2: '#7e7b74', 3: '#87837a', 4: '#35322e', 5: '#35322e', 6: '#8f1d17', 7: '#7e7b74', 8: '#77756f', visor: '#26222e', lamp: '#ff9a80' }, boss: { 1: '#26242c', 2: '#1d1b22', 3: '#1b1920', 4: '#1a191d', 5: '#1a191d', 6: '#8f1d17', 7: '#1d1b22', 8: '#3a393e', visor: '#17151b', lamp: '#ff3a20' }, none: { 1: '#c9cac6', 2: '#cfd0cc', 3: '#aeb0ad', 4: '#6d6e6c', 5: '#84868a', 6: '#a03a22', 7: '#d2d3cf', visor: '#b8862c', lamp: '#101010' },
};
/** Parts of a suit in one of the colour sets. lit: lamps on. */
export function suitParts(k, lit = true) { const c = EVA[k] || EVA.none, q = (n, t) => ({ ...p(n, t), units: 1 }), z = {}; for (let i = 1; i < 10; i++) if (c[i]) z[i] = c[i]; const list = [p('b_eva', z), p('eva_limbs', z), q('eva_visor', c.visor), q('eva_lamp', lit ? c.lamp : '#0c0c0d')]; if (k === 'boss') list.push(q('eva_ring', lit ? '#6e0a03' : '#1a0504')); return list; }
export const suitKind = (b) => (b.K?.boss ? 'boss' : b.escortOf || /gesshoku/.test(b.kind || '') ? 'escort' : EVA[b.faction] ? b.faction : 'scav');
export function suitOutfit(b) { return { bind: 'eva', list: suitParts(suitKind(b)) }; }
LOOK.eva = suitOutfit;
function bounty(b, r) { const o = pmc(b, r, { mark: '#e0b030' }); if (!SHIELD.has(b.helmet?.id)) { o.list = o.list.filter((q) => q.part !== 'headset'); o.list.push(p('skullmask')); } o.list.push(p('cape', '#6a0c14'), p('bandolier', { 1: '#7a1016', 2: '#c79a3a' })); return o; }

/** Last touches: hair goes under hats, a cloth over the mouth under the hood, the balaclava gets its neck. */
const HAT = /^(beanie|boonie|hood$|hat_|hm_)/, finish = (o) => { if (!o) return o; const hat = o.list.some((q) => HAT.test(q.part)); const hood = o.list.some((q) => /^(hood|[br]_hood)$/.test(q.part)); for (const q of o.list) { if (hat && q.part.startsWith('h_face')) q.tuck = 1; if (hood && q.part === 'facecloth') q.part = 'facecloth_o'; } if (o.list.some((q) => q.part === 'h_balaclava')) o.list.push(p('neck', '#151617')); return o; };

/** The five traders of the hideout (src/hideout-npcs.js). */
export function traderOutfit(id) {
  const P = { haisagi: { bind: 'uni', idle: 'idle2', gest: ['note', 'look1', 'talk'], wave: 'wave', list: [p('r_uni', { 1: '#6f7673', 2: '#6f7673', 3: '#474c4a', 4: '#1c1b19', 5: skin('face_e'), 6: '#d8dad2' }), p('h_face_e'), p('hat_cap', { 1: '#5b605c' }), p('bandolier', { 1: '#5a4026', 2: '#c9a24a' }), p('belt', { 1: '#17181a', 2: '#17181a', 3: '#b08a40' })] },
    iwatsubame: { bind: 'overall', idle: 'work', gest: ['scratch', 'think'], wave: 'wave', list: [p('r_overall', { 1: '#6b4f30', 2: '#6b4f30', 3: '#4e3922', 4: '#2a1d12', 5: skin('face_b') }), p('h_face_b'), p('beanie', '#3a2a1c'), p('apron', { 1: '#4a3422', 2: '#2a1d12' }), p('scarf', '#a0442e')] },
    shirakaba: { bind: 'medic', idle: 'fIdle', gest: ['fThink', 'fTalk'], wave: 'fWave', list: [p('r_medic'), p('h_face_med')] },
    karasu: { bind: 'blazer', idle: 'wait', gest: ['shrug', 'talk2'], wave: 'wave', list: [p('r_blazer', { 1: '#1b1d22', 2: '#1b1d22', 3: '#17181c', 4: '#15130f', 5: skin('face_f'), 6: '#6a2a2a' }), p('h_face_f'), p('boonie', '#15161a'), p('tail', '#1b1d22')] },
    yotaka: { bind: 'hood', idle: 'think', gest: ['look2', 'talk'], wave: 'wave', list: [p('r_hood', { 1: '#2a2436', 2: '#2a2436', 3: '#1a1820', 5: skin('face_j') }), p('h_face_j'), p('facecloth', '#1a1622'), p('cape_l', '#241f30'), p('tail', '#241f30')] } }; return finish(P[id]);
}

export const outfit = (b) => finish(wearing(b));
function wearing(b) {
  const r = rng(b.id || 1), K = b.K || {}, look = b.ctl?.squad?.def?.look; if (b.suit) { const s = b.suit(b, r); if (s) return s; }
  if (look && LOOK[look]) return LOOK[look](b, !!K.boss, r); if (b.bounty) return bounty(b, r); if (K.look === 'pmc') return pmc(b, r); if (K.look === 'drifter') return drifter(b, r);
  if (b.faction === 'player' || b.callsign) { const o = soldier(b, r, { mark: '#4fb8ac', both: true }); if (o.has && !FULL.has(b.helmet?.id)) o.list.push(p('strobe', '#4fb8ac')); return o; }
  if (K.boss) { const o = soldier(b, r, { mask: true, mark: '#8a6a1a', both: true }); o.list.push(p('a_thigh', '#1c1f1c')); return o; } return soldier(b, r, { bare: r() < 0.4 });
}
