// ============================================================
// GREYZONE — how the recorded sounds are played (which takes, how loud, how much room).
//
// Every take in the bank is levelled to the same loudness (REF, loudest 100 ms, K-weighted), so `lv` below is the mix:
// decibels relative to REF, at the distance `ref`. Names are the ones the game has always used; anything that has no
// entry here (or whose file is not loaded yet) is played by the synthesizer in audio.js.
//   set   slice set in audio-manifest.js, or (o, ctx) => set name     lp  extra low-pass (Hz)
//   cat   volume slider: step / voice / gun / (none = SFX)             with  second layer [{ set, lv, chance, delay }]
//   prio / reverb / ref / vary / minGap: like the synth definitions (inherited from them when absent)
//   trim  (o, ctx) => dB on top of lv     max  how many of this name may sound at once (the oldest goes)
//   soft  gives way to somebody walking close by (audio.js soft bus)     cut  [s, time constant]: faded out from there
//   ramp  [s] the edge of the take is rounded off     run  a machine: goes round for as long as it is asked for
//   eq    further filters [[type, Hz, dB, Q]] (sounds that are not behind a wall)
//   speech  falls off like a voice (audio-real.js VOICE; lv is the level at 8 m)     menu  6 dB softer during a raid
// ============================================================

/** Loudness of the banked takes (LUFS over 100 ms). */
export const REF = -18;

const SURF = ['concrete', 'metal', 'wood', 'dirt', 'grass', 'gravel', 'snow', 'mud', 'water', 'tile', 'wet'];

/** Guns: level of one's own shot (dB re REF), class of the tail (how far the shot carries), its level below the shot, optional: rate (slower = longer), cut (dB per second the tail
 *  falls faster than its class), auto (dB, the rounds of a burst after the first; autoS: with a silencer), sup (one's own with a silencer, dB). foe: level of somebody else's shot,
 *  far / farS: what the takes of the gun do differently at 20 / 60 / 120 m (dB; farS with a silencer), so that every gun falls off by the same law. */
export const GUN_MIX = {
  pistol: { lv: -2.3, cls: 'L', tail: -17, sup: -5.6, foe: 1.6, far: [-0.9, -1.9, -2.0], farS: [-0.3, -1.3, 1.6] }, smg: { lv: -1.0, cls: 'N', tail: -17, auto: -2.5, autoS: -1.6, sup: -2.6, foe: 2.7, far: [-0.6, -1.7, -2.4], farS: [0.9, -0.9, 0.5] }, pdw: { lv: -1.7, cls: 'N', tail: -18, auto: -3.9, autoS: -1.8, sup: -1.6, rate: 1.08, foe: 2.4, far: [-0.9, -0.9, -1.7], farS: [0.7, -1.7, 1.7] },
  rifle: { lv: 1.3, cls: 'M', tail: -17, auto: -3.3, sup: -5.35, foe: 6.3, far: [-2.5, -3.3, -4.3], farS: [0.3, -2.2, -1.7] }, lmg: { lv: 3.1, cls: 'M', tail: -17, auto: -3.1, sup: -6.05, rate: 0.88, foe: 6.5, far: [-2.8, -3.4, -4.0], farS: [-0.4, -3.0, -1.4] }, battle: { lv: 2.7, cls: 'M', tail: -17, auto: -2.8, sup: -6.1, rate: 0.90, foe: 6.5, far: [-1.9, -2.2, -3.5], farS: [0.3, -1.8, -0.6] },
  dmr: { lv: 2.9, cls: 'H', tail: -17, sup: -5.3, cut: 3.5, foe: 8.2, far: [-2.1, -3.5, -4.1], farS: [0.4, -3.1, -1.9] }, sniper: { lv: 5.9, cls: 'H', tail: -17, sup: -4.7, foe: 12.5, far: [-4.9, -6.0, -6.0], farS: [-2.3, -5.2, -3.5] }, shotgun: { lv: 5.4, cls: 'S', tail: -17, sup: -4.5, foe: 8, far: [-3.2, -3.8, -4.4], farS: [0.1, -3.0, -1.5] },
  autoshot: { lv: 3.0, cls: 'S', tail: -17, sup: -5.8, cut: 1.5, foe: 7.2, far: [-3.1, -3.5, -4.6], farS: [0.0, -2.7, -1.5] }, magnum: { lv: 1.2, cls: 'S', tail: -17.5, sup: -4.7, cut: 3.5, foe: 5.2, far: [-1.1, -2.7, -2.5], farS: [0.3, -1.3, 1.5] },
};

/** 銃ごとの声の違い（自分の銃声だけ）。同じ録音の組を使う銃どうしを、再生の速さ（高さ）と低音・高音・中域の出し方で分ける。
 *  [rate, 低音 dB(180Hz), 高音 dB(3.5kHz), 中域の周波数, 中域 dB]。載っていない銃はそのまま。音量は上げない（持ち上げた分は全体を下げる）。 */
const VOICE = {
  w_px9: [1, 0, 0, 1200, 0], w_g17: [1.06, -2, 1.5, 1900, 2.5],
  w_rv11: [1, 0, 0, 800, 0], w_bhawk: [0.93, 2, -2.5, 450, 2.5], w_deagle: [0.96, 3, 0.5, 1600, -2], w_raitei: [1.05, -1, 2.5, 2600, 2.5],
  w_vk5: [1, 0, 0, 900, 0], w_mpx: [1.06, -2.5, 2.5, 2400, 2], w_rx9: [1.04, -1.5, 2, 2800, 2], w_vector: [0.94, 2.5, -2, 600, 2], w_kb: [1.1, -3, 3, 3800, 3], w_yoiyami: [0.97, 0, -2, 700, 1.5], w_oboro: [0.93, 1, -3, 520, 1.5],
  w_kr556: [1, 0, 0, 1500, 0], w_hk416: [0.96, 1.5, -1, 900, 2], w_g36c: [1.04, -1.5, 1.5, 2200, 2.5], w_mini14: [1.07, -3, 2.5, 3000, 2], w_44carb: [0.94, 2, -1.5, 700, 2], w_lm556: [1, 0, 0, 1000, 0],
  w_br762: [1, 0, 0, 900, 0], w_fal: [0.94, 2, -2, 420, 2.5], w_m7: [1.07, 0, 2.5, 2300, 3],
  w_mr762: [1, 0, 0, 1200, 0], w_m1a: [0.95, 1.5, -1.5, 500, 2], w_mk20: [1.06, -1.5, 2, 2500, 2.5],
  w_lr84: [1, 0, 0, 900, 0], w_r700: [1.08, -2.5, 1.5, 1800, 2], w_ssg08: [1.05, -1.5, 2.5, 2800, 2], w_sav110: [0.98, 0, -1.5, 600, 2], w_t5000: [0.95, 1.5, 0, 1300, 2], w_trg42: [1.02, 0, 2, 3400, 2],
  w_mrad: [0.92, 2.5, -1, 400, 2.5], w_hakko: [0.96, 1, 2, 2000, 2.5], w_hisame: [1.03, -1, 3, 4200, 2.5],
  w_s12: [1, 0, 0, 700, 0], w_dbl: [0.92, 2.5, -2, 350, 2.5], w_m1014: [1.05, -1.5, 1.5, 1800, 2],
  w_sa12: [1, 0, 0, 900, 0], w_usas: [0.94, 2, -2, 450, 2], w_rasetsu: [1.06, -1, 2, 1700, 2.5], w_kongo: [0.9, 3, -1, 300, 2],
};
/** 消音器の種類ごとの違い: r 高さ, lv dB, lp 高音の上限 Hz, peak [Hz, dB]（筒の鳴り）。部品 id の形で分ける。 */
export const CANS = {
  std: { r: 1, lv: 0 },
  compact: { r: 1.07, lv: 0, peak: [2600, 3] },                      // 短い: 高くて抜ける
  heavy: { r: 0.9, lv: -1.5, lp: 4200, peak: [280, 2.5] },           // 太い: 低くこもる
  titanium: { r: 1.03, lv: -0.5, peak: [3400, 4] },                  // 薄い筒の金属の鳴り
  multi: { r: 0.96, lv: 0, lp: 7500, peak: [1000, 2.5] },            // 口径に余裕がある: 中域が抜ける
  integral: { r: 0.94, lv: -2.5, lp: 3000, peak: [600, 2] },         // 一体型・専用: いちばん静かで丸い
};
export const canOf = (id) => (!id ? 'integral' : /_c(9|556|762)$/.test(id) ? 'compact' : /_h(9|556|762|84)$/.test(id) ? 'heavy' : /_ti/.test(id) ? 'titanium' : /multi/.test(id) ? 'multi' : /^md_supp/.test(id) ? 'std' : 'integral');
/** 自分の銃声の味付け: { rate, lv, f: [[型, Hz, dB, Q]] }。muzzle は付けている消音器の部品 id（銃に組み込みなら null）。 */
export function gunVoice(gun, muzzle, suppressed) {
  const [rate, lo, hi, mf, mg] = VOICE[gun] || [1, 0, 0, 1000, 0], f = [];
  if (lo) f.push(['lowshelf', 180, lo, 0.7]);
  if (hi) f.push(['highshelf', 3500, hi, 0.7]);
  if (mg) f.push(['peaking', mf, mg, 1.1]);
  const v = { rate, lv: -0.8 * Math.max(0, lo, hi, mg), f };
  if (suppressed) {
    const c = CANS[canOf(muzzle)];
    v.rate *= c.r; v.lv += c.lv - (c.peak ? c.peak[1] * 0.4 : 0);
    if (c.peak) f.push(['peaking', c.peak[0], c.peak[1], 1.4]);
    if (c.lp) f.push(['lowpass', c.lp, 0, 0.6]);
  }
  return v;
}

/** Which handling recordings belong to a gun voice. */
export const HANDLING = { pistol: 'pistol', magnum: 'revolver', smg: 'smg', pdw: 'smg', rifle: 'rifle', lmg: 'lmg', battle: 'battle', dmr: 'battle', sniper: 'bolt', shotgun: 'pump', autoshot: 'battle' };

/** Reverb per surroundings: level of the return, level of the tails of one's own gun (dB on top of GUN_MIX.tail; the first answers of the walls are in it: a closed place is louder than a field), press: how much of it every round of a burst gets, like: whose tail does while the own one is not loaded,
 *  len: seconds of the response (2.4 when left out). vault = a great hall under the ground (cistern, station, reactor hall), gallery = a narrow pipe of concrete. */
export const SPACES = {
  field: { wet: 0.30, tail: 0 }, snow: { wet: 0.16, tail: -4 }, urban: { wet: 0.62, tail: 11.5, press: 0.6 }, room: { wet: 0.95, tail: 17.5, press: 1 },
  corridor: { wet: 0.90, tail: 14.5, press: 1 }, hall: { wet: 0.80, tail: 10.5, press: 0.5 }, tunnel: { wet: 1.0, tail: 9.5, press: 0.6, like: 'hall' }, metal: { wet: 0.75, tail: 16, press: 1 },
  vault: { wet: 1.05, tail: 8.5, press: 0.4, like: 'hall', len: 3.6 }, gallery: { wet: 1.0, tail: 13.5, press: 1, like: 'corridor', len: 3.2 },
};

const HARD = { concrete: 'concrete', tile: 'tile', metal: 'metal', wood: 'wood', wet: 'concrete' };                    // floors a case rings on; the others swallow it (dB below)
const SOFT_CASE = { gravel: -3, dirt: -8, grass: -10, water: -10, mud: -12, snow: -15 };
const gait = (o) => ((o.volume ?? 1) >= 0.75 ? 'run' : 'walk');
// how much a floor gives away (dB, over the 0.4 s of a step, with and without what a small speaker cannot play)
const FLOOR = { metal: 2.7, gravel: 1.4, water: 1.2, wet: 1.1, tile: 0.2, wood: 0.6, concrete: 0, snow: -0.3, mud: -1, dirt: -2.4, grass: -3.8 };
const step = (s) => ({ set: (o) => `step_${s}_${gait(o)}`, lv: -5.5 + FLOOR[s], own: -FLOOR[s] / 2, cat: 'step', prio: 0, ref: 2, reverb: 0.10, vary: 0.05, step: true });
// between the metal parts the hands do not stop: cloth, pouch, glove, 25-35 dB down
const HANDS = [{ set: 'cloth', lv: -21, delay: 0.18 }, { set: 'gear', lv: -22, delay: 0.38 }, { set: 'cloth', lv: -24, delay: 0.60, chance: 0.8 }];
const AHEAD = [['highshelf', 4200, 5.5, 0.7]];              // the head filter of the browser takes 10 dB out of 4-9 kHz for whatever happens in front
const BLAST = [['peaking', 5200, 5.5, 0.6], ['highshelf', 10500, -4, 0.7], ['lowshelf', 130, 2, 0.7]];      // (the same for an explosion, without the hiss above 10 kHz; its rank is in the weight)
const SOFT = [['lowpass', 3400, 1, 0.6], ['peaking', 1800, -3, 0.8]];      // things moved while searching: no edge one could take for a step (or a blow)
const HAND_EQ = [['peaking', 2600, -5, 0.6]];             // one's own hands leave 1-6 kHz to somebody else's soles
const wpn = (name, lv, more) => ({ set: (o, c) => [`${name}_${c.hand}`, `${name}_rifle`], lv: lv + 1.2, reverb: 0.05, vary: 0.02, soft: true, eq: HAND_EQ, ...more });

export const SAMPLES = {
  // ---- feet, body
  ...Object.fromEntries(SURF.map((s) => ['footstep_' + s, step(s)])),
  jump: { set: 'jump', lv: -11, cat: 'step', reverb: 0.05, ref: 2 },
  land: { set: (o, c) => ['land_' + c.floor, 'land_concrete'], lv: -5.5, cat: 'step', reverb: 0.08, ref: 2, with: [{ set: 'gear', lv: -9 }] },
  vault: { set: 'vault', lv: -10.5, cat: 'step', reverb: 0.05, ref: 2 },
  prone: { set: 'prone', lv: -10.5, cat: 'step', reverb: 0.05, ref: 2 },
  cloth: { set: 'cloth', lv: -16, cat: 'step', reverb: 0.03, ref: 1.5, minGap: 0.08 },
  weapon_raise: { set: (o, c) => (c.hand === 'pistol' || c.hand === 'revolver' ? ['raise_pistol', 'raise_rifle'] : 'raise_rifle'), lv: -22, reverb: 0.04, soft: true },
  ads_in: { set: 'ads', lv: -17, reverb: 0.02, minGap: 0.12 },
  // ---- weapon handling
  reload_start: { set: 'gear', lv: -21, reverb: 0.03, soft: true, with: [{ set: 'cloth', lv: -8, delay: 0.16 }, { set: 'cloth', lv: -11, delay: 0.36, chance: 0.8 }] },
  mag_out: wpn('mag_out', -14.5, { with: HANDS }),
  mag_in: wpn('mag_in', -12.5, { with: HANDS }),
  reload_end: wpn('slide_drop', -10),
  charge_pull: wpn('charge_pull', -13.5),
  charge_release: wpn('charge_release', -9),
  pump: { set: 'pump', lv: -12, reverb: 0.07, soft: true },
  bolt: { set: 'bolt_cycle', lv: -13, reverb: 0.07, soft: true },
  shell_insert: { set: 'shell_insert', lv: -16, reverb: 0.04, vary: 0.04, soft: true },
  empty_click: wpn('dry', -14.5),
  firemode: { set: 'selector', lv: -12, reverb: 0.02 },
  // ---- cases
  // sfx('casing', { pos, shell, rifle }): shell = plastic hull, rifle = bottle-neck case, neither = pistol brass. Never takes a place from footsteps (prio below theirs, 3 at once).
  casing: { set: (o, c) => { const f = HARD[c.floorAt] || 'soft'; return [`case_${c.big || 'brass'}_${f}`, `case_brass_${f}`]; }, trim: (o, c) => SOFT_CASE[c.floorAt] || 0, lv: -22, reverb: 0.06, ref: 2, prio: -1, max: 3, vary: 0.26, soft: true, cut: [0.07, 0.028] },
  // ---- bullets
  impact_concrete: { set: 'hit_concrete', lv: -8, ref: 3, reverb: 0.14, vary: 0.07, with: [{ set: 'ricochet', lv: -6, chance: 0.10, delay: 0.004 }] },
  impact_metal: { set: 'hit_metal', lv: -9.5, ref: 3, reverb: 0.16, vary: 0.07, with: [{ set: 'ricochet', lv: -9, chance: 0.08, delay: 0.004 }] },
  impact_wood: { set: 'hit_wood', lv: -6.5, ref: 3, reverb: 0.10, vary: 0.08 },
  impact_dirt: { set: 'hit_dirt', lv: -7.5, ref: 3, reverb: 0.06, vary: 0.08 },
  impact_snow: { set: ['hit_snow', 'hit_dirt'], lv: -8, ref: 3, reverb: 0.04, vary: 0.08 },
  impact_water: { set: ['hit_water', 'hit_dirt'], lv: -7, ref: 3, reverb: 0.08, vary: 0.08 },
  // sfx('glass_break', { pos, size }): size = area of the pane in m² (left out: an ordinary window)
  glass_break: { set: (o) => [o.size < 1.1 ? 'glass_s' : o.size >= 2.6 ? 'glass_l' : 'glass', 'glass'], trim: (o) => (o.size > 0 ? Math.max(-5, Math.min(4, 2.1 * Math.log2(o.size / 1.9))) : 0), lv: -6, ref: 4, reverb: 0.16, vary: 0.06 },
  impact_flesh: { set: 'hit_flesh', lv: -3.5, ref: 3, reverb: 0.05, vary: 0.07 },
  impact_armor: { set: 'hit_armor', lv: -5, ref: 3, reverb: 0.08, vary: 0.05 },
  impact_block: { set: 'hit_block', lv: -8, ref: 3, reverb: 0.10, vary: 0.06 },
  impact_helmet: { set: 'hit_helmet', lv: -3.5, ref: 3, reverb: 0.12, vary: 0.04 },
  whiz: { set: 'whiz', lv: -6, ref: 1.5, reverb: 0, vary: 0.16 },
  hit_player: { set: 'hurt', lv: -3.5, reverb: 0, vary: 0.04 },
  // ---- blades, throwing
  // the swell of a swing peaks 0.085 s after the call, when the edge comes through (player.js). c.blade: the model in the hand; a spin in the fingers (pitch above 1.5) is only air
  knife_swing: { set: (o, c) => (c.blade === 'balisong' && !(o.pitch > 1.5) ? ['balisong_swing', 'swing'] : 'swing'), trim: (o, c) => (c.blade === 'balisong' ? -1.5 : 0), lv: -10, reverb: 0.03, vary: 0.07 },
  knife_hit: { set: (o, c) => (c.blade === 'balisong' ? ['balisong_hit', 'stab'] : 'stab'), trim: (o, c) => (c.blade === 'balisong' ? -2 : 0), lv: -5, reverb: 0.05, vary: 0.05 },
  // sfx('knife_wall', { pos, mat }): the blade runs into something that does not bleed
  knife_wall: { set: (o) => (/metal|steel/.test(o.mat) ? 'blade_metal' : /wood/.test(o.mat) ? 'stick' : /dirt|grass|snow|mud|sand|water|cloth|flesh/.test(o.mat) ? 'hit_dirt' : 'blade_hard'), trim: (o) => (/metal|steel/.test(o.mat) ? -1 : 0), lv: -5.5, ref: 3, reverb: 0.10, vary: 0.06 },
  knife_throw: { set: 'throw', lv: -10, reverb: 0.03, vary: 0.06 },
  knife_stick: { set: 'stick', lv: -5.5, ref: 3, reverb: 0.08, vary: 0.05 },
  // バタフライナイフ「揚羽」: in one's own hand, quiet; six turns so that a row of them does not sound like a machine
  balisong_open: { set: 'balisong_open', lv: -14, reverb: 0.03, vary: 0.04, ref: 1.5, soft: true },         // (called at the very contact, with the speed of the steel as its volume: 0.4-0.75)
  balisong_flip: { set: 'balisong_flip', lv: -16.5, reverb: 0.03, vary: 0.06, ref: 1.5, soft: true },
  balisong_close: { set: 'balisong_close', lv: -16, reverb: 0.03, vary: 0.04, ref: 1.5, soft: true },
  grenade_pin: { set: 'pin', lv: -12, reverb: 0.03, ref: 2 },
  grenade_throw: { set: 'throw', lv: -7, reverb: 0.03, vary: 0.06 },
  grenade_bounce: { set: (o, c) => (/grass|dirt|snow|mud|water/.test(c.floorAt) ? ['bounce_soft', 'bounce'] : 'bounce'), lv: -5.5, ref: 3, reverb: 0.12, vary: 0.07 },
  // ---- people (a voice close by is as loud as a rifle, never louder; `ref` is how far it stays so)
  breath: { set: 'breath', lv: -12, cat: 'voice', reverb: 0.02, vary: 0.03 },
  death: { set: 'death_self', lv: -7, cat: 'voice', reverb: 0.10, vary: 0.02 },
  shout: { set: 'shout', lv: -11.2, cat: 'voice', speech: true, reverb: 0.16, vary: 0.06 },
  boss_bark: { set: 'boss', lv: -13, cat: 'voice', speech: true, reverb: 0.25, vary: 0.03 },
  grenade_call: { set: 'call', lv: -10.5, cat: 'voice', speech: true, reverb: 0.15, vary: 0.04 },
  // ---- medicine
  bandage: { set: 'bandage', lv: -24, soft: true, reverb: 0.03 },
  medkit: { set: 'medkit', lv: -24, soft: true, reverb: 0.03 },
  pills: { set: 'pills', lv: -22, soft: true, reverb: 0.03 },
  surgical: { set: 'surgical', lv: -21, soft: true, reverb: 0.04 },
  injector: { set: 'injector', lv: -20, soft: true, reverb: 0.03 },
  gel: { set: 'gel', lv: -21, soft: true, reverb: 0.02 },
  nasal: { set: 'nasal', lv: -21, soft: true, reverb: 0.02 },
  // ---- searching, doors
  search: { set: (o) => ['search_' + (o.kind || 'bag'), 'search_bag'], lv: -25, trim: (o, c) => (c.d > 0 ? 11 : 0), reverb: 0.05, vary: 0.04, soft: true, eq: HAND_EQ },
  safe_open: { set: 'safe', lv: -15, ref: 3, reverb: 0.12 },
  door: { set: 'door', lv: -17, ref: 3, reverb: 0.26, vary: 0.05, eq: [['highshelf', 2800, 3, 0.7]] },
  door_locked: { set: 'door_locked', lv: -18.5, ref: 3, reverb: 0.26, vary: 0.04 },
  lockpick: { set: 'lockpick', lv: -17, ref: 2.5, reverb: 0.08, vary: 0.06 },
  door_unlock: { set: 'door_unlock', lv: -17, ref: 2.5, reverb: 0.26, vary: 0.03 },
  keycard_ok: { set: 'r_card_ok', lv: -14, ref: 3, reverb: 0.08, vary: 0 },
  keycard_deny: { set: 'r_card_deny', lv: -15, ref: 3, reverb: 0.08, vary: 0 },
  shutter: { set: 'shutter', lv: -12, ref: 4, reverb: 0.18, vary: 0.03 },
  // ---- explosives
  explosion: { set: (o, c) => (c.d > 55 ? ['boom_far', 'boom'] : 'boom'), lv: -2.0, trim: (o, c) => (c.d > 55 ? 3.4 : 0), ref: 16, reverb: 0.20, vary: 0.05, duck: 16, eq: BLAST },
  flashbang: { set: 'flash', lv: 2.5, ref: 16, reverb: 0.30, vary: 0.03, duck: 16, eq: AHEAD },
  smoke_hiss: { set: 'smoke', lv: -10, ref: 4, reverb: 0.06, vary: 0.03 },
  // ---- menu
  uiClick: { set: 'ui_click', lv: -20.6, ui: true, menu: true, vary: 0.02 },
  uiHover: { set: 'ui_hover', lv: -30.6, ui: true, menu: true, vary: 0.02 },
  itemPick: { set: 'item_pick', lv: -29, ui: true, menu: true, vary: 0.05, ramp: 0.009, eq: SOFT },
  itemDrop: { set: 'item_drop', lv: -30, ui: true, menu: true, vary: 0.05, ramp: 0.009, eq: SOFT },
  zip: { set: 'zip', lv: -18.6, ui: true, menu: true, vary: 0.03 },
  buy: { set: 'buy', lv: -16.6, ui: true, menu: true, vary: 0 },
  sell: { set: 'sell', lv: -17.6, ui: true, menu: true, vary: 0 },
  extract_start: { set: 'r_ex_start', lv: -12.5, ui: true, vary: 0 },
  extract_tick: { set: 'r_ex_tick', lv: -19, ui: true, vary: 0 },
  extract_done: { set: 'mus_extract', lv: -13.8, ui: true, vary: 0 },
  achievement: { set: 'mus_achieve', lv: -10, ui: true, vary: 0 },
  raid_start: { set: 'mus_deploy', lv: -11.7, vary: 0, reverb: 0 },
  raid_end_fail: { set: 'mus_fail', lv: -10, vary: 0, reverb: 0 },
  boss_sting: { set: 'mus_boss_in', lv: -14, ui: true, vary: 0 },
  boss_down: { set: 'mus_boss_out', lv: -13.2, ui: true, vary: 0 },
  // ---- things on the maps (names registered by other modules)
  gen_pull: { set: 'gen_pull', lv: -10, ref: 3, reverb: 0.10 },
  gen_run: { set: 'gen_run', lv: -14, ref: 4, reverb: 0.10 },
  mapevent_radio: { set: 'radio', lv: -14, vary: 0 },
  mapevent_power: { set: 'r_power', lv: -10, vary: 0, reverb: 0.15 },
  boss_drum: { set: 'drum', lv: -15, ref: 14, reverb: 0.25, vary: 0.02 },
  hb_horn: { set: 'ship_horn', lv: -6, ref: 60, reverb: 0.20, vary: 0.02 },
  hb_gull: { set: 'gull', lv: -15, ref: 14, reverb: 0.10, vary: 0.06 },
  hb_wave: { set: 'wave', lv: -12, ref: 10, reverb: 0.04, vary: 0.05 },
  hb_creak: { set: 'hull', lv: -16, ref: 9, reverb: 0.20, vary: 0.05 },
  // ---- 宇宙基地 (the map calls these by name; the last four are heard only by the player)
  sp_door: { set: 'sp_door', lv: -10, ref: 3, reverb: 0.14, vary: 0.04 },
  sp_lockdoor: { set: 'sp_lockdoor', lv: -9, ref: 4, reverb: 0.18, vary: 0.02 },
  sp_vent: { set: 'sp_vent', lv: -11.5, ref: 5, reverb: 0.10, vary: 0 },
  sp_fill: { set: 'sp_fill', lv: -12, ref: 5, reverb: 0.10, vary: 0 },
  sp_lockready: { set: 'sp_lockready', lv: -12, ref: 4, reverb: 0.10, vary: 0 },
  // the supply drop, and what only the space station has
  airdrop_plane: { set: 'drop_plane', lv: -12, reverb: 0, vary: 0.02, prio: 4 },
  airdrop_flare: { set: 'drop_flare', lv: -11, ref: 6, reverb: 0.12, vary: 0.04, prio: 3 },
  airdrop_land: { set: 'drop_land', lv: -1, ref: 10, reverb: 0.2, vary: 0.04, prio: 5 },
  airdrop_pry: { set: 'drop_pry', lv: -14, ref: 4, reverb: 0.1, vary: 0.08, prio: 3 },
  sp_jet: { set: 'sp_jet', lv: -5, ref: 8, reverb: 0.1, vary: 0.05, prio: 4 },
  sp_slam: { set: 'sp_slam', lv: -1, ref: 12, reverb: 0.2, vary: 0.04, prio: 4 },
  sp_impact: { set: 'sp_impact', lv: -3, ref: 12, reverb: 0.14, vary: 0.1 },
  sp_breach: { set: 'sp_breach', lv: -3.5, ref: 8, reverb: 0.22, vary: 0.02, prio: 6, duck: 9 },
  sp_shutter: { set: 'sp_shutter', lv: -3.5, ref: 7, reverb: 0.24, vary: 0.02, prio: 5 },
  sp_power: { set: 'sp_power', lv: -12.5, ref: 9, reverb: 0.22, vary: 0, prio: 5 },
  sp_reactor: { set: 'sp_reactor', lv: -10, ref: 12, reverb: 0.22, vary: 0, prio: 5 },
  sp_launch: { set: 'sp_launch', lv: -6, ref: 24, reverb: 0.22, vary: 0, prio: 6 },
  sp_alarm: { set: 'sp_alarm', lv: -17, reverb: 0.35, vary: 0, prio: 5 },
  sp_geiger: { set: 'sp_geiger', lv: -18, reverb: 0, vary: 0.05, prio: 3, ui: true },
  // run: a machine that goes on for as long as it is asked for at least this often [s] (one seamless round, audio-real.js _running)
  sp_core: { set: 'sp_core', run: 7, lv: -24, ref: 9, reverb: 0.16, vary: 0, prio: 3 },
  sp_pump: { set: 'sp_pump', run: 7, lv: -23, ref: 4, reverb: 0.10, vary: 0 },
  sp_scan: { set: 'sp_scan', lv: -13, ref: 3, reverb: 0.08, vary: 0 },
  sp_gasp: { set: 'sp_gasp', lv: -11.5, cat: 'voice', reverb: 0, vary: 0.03, prio: 4 },
  sp_breath: { set: 'sp_breath', lv: -20.5, cat: 'voice', reverb: 0, vary: 0.04, prio: 4 },
  sp_o2low: { set: 'sp_o2low', lv: -11, reverb: 0, vary: 0, prio: 5, ui: true },
  sp_o2fill: { set: 'sp_o2fill', lv: -12, reverb: 0, vary: 0, prio: 4, ui: true },
  sp_radio: { set: 'sp_radio', lv: -13, reverb: 0, vary: 0.02, prio: 4, ui: true },
  // ---- searching: an item appears (rarity.js). The rarer, the longer and the more instruments; sets named r_* come from tools/audio/real.py
  reveal0: { set: 'r_reveal0', lv: -18, ui: true },
  reveal1: { set: 'r_reveal1', lv: -15.5, ui: true },
  reveal2: { set: 'r_reveal2', lv: -13.5, ui: true },
  reveal3: { set: 'r_reveal3', lv: -11.5, ui: true },
  reveal4: { set: 'r_reveal4', lv: -9, ui: true },
  reveal5: { set: 'r_reveal5', lv: -7, ui: true },
  laser_lock: { set: 'r_laser', lv: -17, ui: true },
  // night vision (weather.js) and the story's radio (story-ui.js)
  nvg_on: { set: 'r_nvg_on', lv: -18, ui: true, vary: 0 },
  nvg_off: { set: 'r_nvg_off', lv: -18, ui: true, vary: 0 },
  radio_static: { set: 'r_radio_static', lv: -17, ui: true, vary: 0.02 },
  radio_blip: { set: 'r_radio_blip', lv: -17, ui: true, vary: 0 },
  // ---- bosses and the dam's own sounds (prio, reverb, ref, vary: those of the synth definitions)
  fk_bubbles: { set: 'r_fk_bubbles', lv: -18 },
  fk_splash: { set: 'r_fk_splash', lv: -9 },
  fk_wind: { set: 'r_fk_wind', lv: -12 },
  fk_shot: { set: 'r_fk_shot', lv: -4 },
  mg_lid: { set: 'r_mg_lid', lv: -10 },
  mg_rattle: { set: 'r_mg_rattle', lv: -14 },
  mg_bell: { set: 'r_mg_bell', lv: -8 },
  or_chirp: { set: 'r_or_chirp', lv: -17 },
  or_charge: { set: 'r_or_charge', lv: -14 },
  or_beam: { set: 'r_or_beam', lv: -13 },
  or_mend: { set: 'r_or_mend', lv: -18.5 },
  or_down: { set: 'r_or_down', lv: -13.5 },
  sk_siren: { set: 'r_sk_siren', lv: -7 },
  sk_valve: { set: 'r_sk_valve', lv: -16 },
  sk_wave: { set: 'r_sk_wave', lv: -7.5 },
  sk_shut: { set: 'r_sk_shut', lv: -14 },
  sz_glass: { set: 'r_sz_glass', lv: -13 },
  sz_ampoule: { set: 'r_sz_ampoule', lv: -19 },
  rj_tick: { set: 'r_ex_tick', lv: -18 },
  rj_land: { set: 'bounce', lv: -13 },
  rj_hold: { set: 'r_card_deny', lv: -17 },
  rj_boom: { set: (o, c) => (c.d > 55 ? ['boom_far', 'boom'] : 'boom'), lv: -8, eq: BLAST },
  kd_catch: { set: 'r_radio_blip', lv: -19 },
  kd_rod: { set: 'r_mg_lid', lv: -15 },
  kd_thump: { set: 'drop_land', lv: -9, lp: 900 },
  kd_horn: { set: 'hit_metal', lv: -9 },
  gn_lamp: { set: 'r_mg_lid', lv: -17 },
  gn_flash: { set: 'drop_land', lv: -12, lp: 1400 },
  gn_out: { set: 'r_radio_blip', lv: -20 },
  gn_break: { set: 'r_sz_glass', lv: -12 },
  ik_lever: { set: 'r_mg_lid', lv: -16 },
  ik_hoist: { set: 'r_sk_valve', lv: -19 },
  ik_swing: { set: 'swing', lv: -5, lp: 900 },
  ik_hit: { set: 'drop_land', lv: -11, lp: 1500 },
  ik_drop: { set: 'drop_land', lv: -7, lp: 1000 },
  ik_slip: { set: 'r_mg_rattle', lv: -17 },
  nd_rev: { set: 'r_sk_valve', lv: -18, lp: 1400 },
  nd_blow: { set: 'smoke', lv: -15, lp: 2600, cut: [1.5, 0.3] },
  nd_heap: { set: 'drop_land', lv: -14, lp: 600 },
  nd_crumble: { set: 'hit_snow', lv: -6, lp: 1600 },
  nd_stall: { set: 'r_mg_lid', lv: -13 },
  nd_start: { set: 'r_sk_valve', lv: -20, lp: 1000 },
  bl_whistle: { set: 'r_bl_whistle', lv: -2 },
  dm_roar: { set: 'r_dm_roar', lv: -23.5 },
  dm_river: { set: 'r_dm_river', lv: -23.5 },
  dm_hum: { set: 'r_dm_hum', lv: -28 },
  dm_bird: { set: 'r_dm_bird', lv: -21 },
  dm_siren: { set: 'r_dm_siren', lv: -16 },
  dm_lift: { set: 'r_dm_lift', lv: -24 },
  dm_clunk: { set: 'r_dm_clunk', lv: -15 },
  // ---- ダム (dam.js registers these; recordings where there are some)
  dm_crow: { set: 'spot_crow', lv: -18, vary: 0.05 },
  dm_drip: { set: 'spot_drip', lv: -22, vary: 0.06 },
  dm_gust: { set: 'spot_gust', lv: -20, vary: 0.05 },
  hb_bell: { set: 'buoy', lv: -16, ref: 14, reverb: 0.16, vary: 0.02 },
};

/** Container type → which rummaging sound opens it (main.js openLoot). */
export const SEARCH_SOUND = { crate: 'crate', toolbox: 'metal', medcase: 'med', weaponbox: 'case', jacket: 'cloth', computer: 'metal', filing: 'drawer', military: 'case', convoy: 'case' };

/** Files to fetch right after the first click (menu) and, in this order, in the background afterwards. */
/** Music: its loops (all of a piece start together) and its level in dB. Explore and combat are stacks of layers. */
export const MUSIC = {
  lobby: { sets: ['mus_lobby_a', 'mus_lobby_b', 'mus_lobby_c'], lv: -5.5 },        // one after the other, only the one that plays is in memory
  explore: { sets: ['mus_explore_low', 'mus_explore_mid', 'mus_explore_far'], lv: -10 },
  combat: { sets: ['mus_combat_low', 'mus_combat_high'], lv: -11 },
  boss: { sets: ['mus_bossraid_low', 'mus_bossraid_high', 'mus_bossraid_fin'], lv: -11 },      // ボスレイド; the third layer is for the second form of the last boss
};

export const LOAD_FIRST = ['ui', 'x_ui', 'mus_lobby_a', 'amb_hideout'];
export const LOAD_NEXT = ['x_ui', 'ir', 'guns1', 'hands', 'steps', 'hits', 'foley', 'guns2', 'foes', 'voice', 'boom', 'stings', 'spots', 'x_world'];
/** … and only into the browser's cache: what a raid needs besides, by map. */
export const LATER = ['mus_explore', 'mus_combat', 'mus_bossraid', 'tail_in', 'tail_urban', 'tail_field', 'tail_snow', 'tail_deep', 'spots_deep', 'amb_shell'];

/**
 * Ambience sets. out / in: loops [file, level]; spots: things that sound now and then somewhere around the listener:
 * { set, gap: [s, s], r: [m, m], y: [m, m], lv, ref, where: 'out' | 'in' | 'under' | 'any', wet: how much of it goes into the reverb of the place (0.22) }.
 * under: the bed below ground — a place of its own, not a quieter inside: how high the roof is, how far away the water falls, what one's boots stand in.
 */
export const AMBIENCE = {
  outskirts: {
    out: ['amb_yard', -9], in: ['amb_shell', -13.5],
    spots: [
      { set: 'spot_metal', gap: [70, 200], r: [14, 60], y: [2, 10], lv: -22, ref: 10, where: 'any' },
      { set: 'spot_crow', gap: [45, 130], r: [35, 110], y: [8, 20], lv: -16, ref: 18, where: 'out' },
      { set: 'spot_sheet', gap: [60, 170], r: [10, 40], y: [2, 8], lv: -21, ref: 8, where: 'any' },
      { set: 'spot_drip', gap: [9, 30], r: [3, 10], y: [1, 4], lv: -21, ref: 3, where: 'in' },
    ],
    war: 1,
  },
  facility: {
    out: ['amb_snow', -11], in: ['amb_lab', -16.8], whistle: [860, -10, 0.75],      // the wind whistles round the building between 700 Hz and 1.1 kHz: heard from indoors that is a note crawling through the air conditioning
    spots: [
      { set: 'spot_gust', gap: [22, 60], r: [8, 30], y: [1, 6], lv: -16, ref: 9, where: 'out' },
      { set: 'spot_metal', gap: [70, 200], r: [10, 45], y: [2, 8], lv: -22, ref: 9, where: 'any' },
      { set: 'spot_vent', gap: [50, 140], r: [4, 16], y: [1, 3], lv: -23, ref: 5, where: 'in' },
      { set: 'spot_relay', gap: [70, 180], r: [4, 14], y: [0, 2], lv: -27, ref: 3, where: 'in' },
      { set: 'spot_door', gap: [110, 280], r: [18, 40], y: [-3, 1], lv: -21, ref: 12, where: 'in', wet: 0.5 },
      { set: 'spot_drip', gap: [9, 30], r: [3, 12], y: [0, 2], lv: -21, ref: 4, where: 'in', wet: 0.6 },
      { set: 'spot_pipe', gap: [80, 200], r: [8, 25], y: [0, 3], lv: -25, ref: 7, where: 'in', wet: 0.5 },
      { set: 'spot_deep', gap: [80, 200], r: [22, 50], y: [-3, 2], lv: -20, ref: 14, where: 'in' },
    ],
    war: 1, fans: 1,
  },
  metro: {
    out: ['amb_street', -10], in: ['amb_shell', -13.5], under: ['amb_tunnel', -20], fans: 1,
    spots: [
      { set: 'spot_sheet', gap: [60, 170], r: [8, 35], y: [2, 9], lv: -21, ref: 8, where: 'out' },
      { set: 'spot_metal', gap: [70, 200], r: [12, 45], y: [2, 9], lv: -22, ref: 9, where: 'any' },
      { set: 'spot_drip', gap: [9, 30], r: [4, 16], y: [0, 3], lv: -21, ref: 3, where: 'under', wet: 0.9 },
      { set: 'spot_drop', gap: [22, 50], r: [9, 34], y: [0, 1], lv: -28, ref: 7, where: 'under', wet: 1.5 },
      { set: 'spot_pour', gap: [60, 150], r: [40, 70], y: [0, 3], lv: -27, ref: 14, where: 'under', wet: 1.2 },
      { set: 'spot_deep', gap: [80, 200], r: [25, 70], y: [-1, 2], lv: -20, ref: 20, where: 'under', wet: 0.4 },
      { set: 'spot_door', gap: [110, 280], r: [25, 60], y: [-1, 2], lv: -21, ref: 14, where: 'under', wet: 0.6 },
      { set: 'spot_pipe', gap: [80, 200], r: [14, 34], y: [0, 3], lv: -25, ref: 8, where: 'under', wet: 0.8 },
      { set: 'spot_crow', gap: [45, 130], r: [30, 80], y: [8, 18], lv: -16, ref: 16, where: 'out' },
    ],
    war: 1,
  },
  // 宇宙基地 as a raid: the humming station inside, the fan of the suit outside and wherever the air is gone (setVacuum)
  space: {
    suit: 1, out: ['amb_space_out', -12], in: ['amb_space_in', -13], under: ['amb_space_low', -18.5], fans: 1,
    spots: [
      { set: 'spot_pipe', gap: [80, 200], r: [8, 28], y: [0, 5], lv: -25, ref: 8, where: 'under', wet: 0.8 },
      { set: 'spot_vent', gap: [50, 140], r: [8, 26], y: [0, 4], lv: -23, ref: 6, where: 'under', wet: 0.8 },
      { set: 'spot_deep', gap: [80, 200], r: [22, 50], y: [-1, 3], lv: -22, ref: 16, where: 'under', wet: 0.5 },
      { set: 'spot_metal', gap: [70, 200], r: [10, 40], y: [1, 5], lv: -22, ref: 8, where: 'any' },
      { set: 'spot_vent', gap: [50, 140], r: [4, 16], y: [1, 3], lv: -23, ref: 5, where: 'any' },
      { set: 'spot_relay', gap: [70, 180], r: [4, 14], y: [0, 2], lv: -27, ref: 3, where: 'any' },
    ],
  },
  // … or chosen by a map itself with setAmbience('space_in' | 'space_out')
  space_in: {
    out: ['amb_space_in', -13],
    spots: [
      { set: 'spot_metal', gap: [70, 200], r: [10, 40], y: [1, 5], lv: -22, ref: 8, where: 'any' },
      { set: 'spot_vent', gap: [50, 140], r: [4, 16], y: [1, 3], lv: -23, ref: 5, where: 'any' },
      { set: 'spot_relay', gap: [70, 180], r: [4, 14], y: [0, 2], lv: -27, ref: 3, where: 'any' },
    ],
  },
  space_out: { out: ['amb_space_out', -12] },
  // 灰沢ダム: the valley; the galleries inside the dam (the map itself plays the spillway, the river, birds, transformers and the near drops: dm_…)
  dam: {
    out: ['amb_valley', -13], in: ['amb_shell', -13.5], under: ['amb_gallery', -19.5],
    spots: [      // water only: a blow on metal every half minute sounded like a building site
      { set: 'spot_drop', gap: [18, 46], r: [7, 26], y: [0, 1], lv: -28, ref: 6, where: 'under', wet: 1.3 },
      { set: 'spot_pour', gap: [60, 150], r: [20, 36], y: [0, 1], lv: -27, ref: 12, where: 'under', wet: 1.1 },
      { set: 'spot_deep', gap: [80, 200], r: [20, 50], y: [-1, 2], lv: -21, ref: 18, where: 'under', wet: 0.4 },
    ],
    war: 0,
  },
  // 天ノ岬射場: wind and sea over a wide open range, sheet halls that tick in the sun (the map itself plays the swell and the relief valves: ln_…)
  launch: {
    out: ['amb_harbor', -13], in: ['amb_hull', -15], fans: 1,
    spots: [
      { set: 'gull', gap: [35, 95], r: [35, 90], y: [10, 26], lv: -20, ref: 16, where: 'out' },
      { set: 'spot_vent', gap: [60, 160], r: [6, 20], y: [1, 4], lv: -25, ref: 5, where: 'in' },
      { set: 'spot_drip', gap: [14, 40], r: [2, 12], y: [0, 3], lv: -23, ref: 3, where: 'in' },
    ],
    war: 1,
  },
  harbor: {
    out: ['amb_harbor', -10], in: ['amb_hull', -12], fans: 1,
    spots: [
      { set: 'gull', gap: [25, 75], r: [25, 90], y: [8, 24], lv: -17, ref: 16, where: 'out' },
      { set: 'spot_rig', gap: [45, 120], r: [10, 45], y: [2, 12], lv: -24, ref: 8, where: 'out' },
      { set: 'hull', gap: [45, 120], r: [10, 45], y: [0, 6], lv: -20, ref: 10, where: 'any' },
      { set: 'buoy', gap: [60, 150], r: [60, 120], y: [-1, 1], lv: -18, ref: 20, where: 'out' },
      { set: 'spot_drip', gap: [9, 30], r: [2, 12], y: [0, 3], lv: -21, ref: 3, where: 'in' },
    ],
    war: 1,
  },
};
