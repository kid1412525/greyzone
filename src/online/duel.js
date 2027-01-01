// ============================================================
// GREYZONE — オンライン対戦: 2〜4 players, everyone for himself, on a round piece of a map (src/online/link.js carries the messages).
// Runs on the raid engine as a kind of shooting range (game.rangeMode): the profile is put aside before and comes back exactly as it was.
//  · Another player is a Bot without a mind (rival()): position, aim and stance come from the messages, drawn a tenth of a second late.
//  · Whoever shoots decides what was hit — on the body that is on the screen; the one who was hit takes the damage and says when he is dead.
//  · The one who has been in the room longest (link.isHost) chooses the rules and keeps the score.
// ============================================================
import * as THREE from 'three';
import { ITEMS } from '../items.js';
import { newItem, serializeItem, deserializeItem, meleeItem, SLOTS } from '../inventory.js';
import { Bot } from '../bots.js';
import { Health, PARTS, PART_LABEL } from '../combat.js';
import { wstats } from '../mods.js';
import { KITS } from '../kits.js';
import { clamp, damp } from '../utils.js';
import { holdProfile, giveBackProfile } from '../ui/range-ui.js';
import { toast } from '../ui/inventory-ui.js';

export const ARENAS = { outskirts: { name: '旧第七物流区画', x: 0, z: 0, r: 46 }, metro: { name: '霧ヶ崎旧市街', x: 0, z: 0, r: 44 }, harbor: { name: '灰浦港 コンテナ置き場', x: 80, z: -78, r: 36 } };
export const GOALS = [5, 10, 20];
export const RULES = () => ({ map: 'outskirts', gear: 'kit', goal: 10 });
const RESPAWN = 4, SHIELD = 2, LATE = 0.1, RATE = 1 / 20, TIME = 10 * 60;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const num = (v, lo, hi) => (Number.isFinite(+v) ? clamp(+v, lo, hi) : lo);
const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;

const kitItem = (o) => { const it = newItem(o.id, { loaded: o.loaded, ...(o.ammoType ? { ammoType: o.ammoType } : {}) }); for (const [s, id] of Object.entries(o.mods || {})) (it.mods ||= {})[s] = newItem(typeof id === 'string' ? id : id.id); return it; };
/** Everybody wears the same protection and loads rounds of the same level (3 against 3: five to the chest, three to the head with a rifle); only the guns differ. */
const FAIR = { '9x19': 'a_9ap', '5.56': 'a_556ap', '7.62': 'a_762ap', '8.4': 'a_84tr', '11m': 'a_11ap' }, WEAR = { helmet: { id: 'hm_ball' }, armor: { id: 'ar_patrol' }, rig: { id: 'rig_tac' }, backpack: { id: 'bp_tac' } };
const fairAmmo = (id) => FAIR[ITEMS[id]?.caliber] || id;
/** Put a ready-made kit on (nothing is bought: the profile is a copy anyway). */
function wearKit(P, k) {
  const gun = (o) => ({ ...o, ammoType: fairAmmo(o.ammoType) }), kit = { equip: { ...WEAR, primary: gun(k.equip.primary), secondary: gun(k.equip.secondary) }, rig: [...(k.rig || []).filter((o) => ITEMS[o.id].type === 'ammo').map((o) => ({ ...o, id: fairAmmo(o.id) })), { id: 'm_band', n: 2 }, { id: 'm_kit', n: 1 }], pockets: [{ id: 't_frag', n: 1 }, { id: 't_smoke', n: 1 }] };
  for (const s of SLOTS) P.equip[s] = kit.equip[s] ? kitItem(kit.equip[s]) : null;
  P.pockets.items = []; for (const o of kit.rig || []) P.equip.rig?.grid.autoAdd(newItem(o.id, { count: o.n })) || P.equip.backpack?.grid.autoAdd(newItem(o.id, { count: o.n }));
  for (const o of kit.pockets || []) P.pockets.autoAdd(newItem(o.id, { count: o.n }));
}
const pack = (P) => JSON.stringify({ e: Object.fromEntries(SLOTS.map((s) => [s, serializeItem(P.equip[s])])), p: P.pockets.items.map(serializeItem) });
function unpack(P, s) { const o = JSON.parse(s); for (const k of SLOTS) P.equip[k] = deserializeItem(o.e[k]); P.pockets.items = o.p.map(deserializeItem).filter(Boolean); }

/** Another player on this screen. */
function rival(duel, id, name) {
  const g = duel.game, b = new Bot(g.bots, 'mercenary', duel.A.x, duel.A.z, null);
  b.net = id; b.K = { ...b.K, name, boss: false }; b.name = name; b.faction = 'rival'; b.health = new Health(); b.state = 'combat'; b.snaps = []; b.loot = null; b.stepD = 0;
  b.shadowDur = {}; b.m.root.visible = false; b.shown = false;
  b.hostileTo = () => false; b.hear = () => {}; b.perceive = () => {}; b.buildLoot = () => {}; b.seekCover = () => {};
  /** What this body wears and holds. */
  b.wear = (q) => {
    const get = (s) => { try { const it = s ? deserializeItem(s) : null; return it && ITEMS[it.id] ? it : null; } catch (e) { return null; } };
    const w = get(q.w); b.blade = !w || ITEMS[w.id].type !== 'weapon'; b.weapon = b.blade ? b.weapon : w; b.wdef = ITEMS[b.weapon.id]; b.armor = get(q.a); b.helmet = get(q.h); b.rig = get(q.r); b.bag = get(q.b);
    const look = [b.weapon.id, JSON.stringify(b.weapon.mods || 0), b.armor?.id, b.helmet?.id, b.rig?.id, b.bag?.id].join(); if (look !== b.look && b.alive) { b.look = look; b.refreshLook(); b.m.root.visible = b.shown; }
    b.shadowDur = { armor: b.armor?.dur, helmet: b.helmet?.dur };
  };
  b.hurt = (part, res, from, attacker) => {
    if (!b.alive || attacker !== g.player || b.shield) return;
    if (b.v && b.hitAt) { const H = b.hitAt, cy = Math.cos(b.yaw), sy = Math.sin(b.yaw); b.v.pose.hit(H.dx * cy - H.dz * sy, H.dx * sy + H.dz * cy, clamp(0.62 + (res.dmg || 0) / 75, 0.65, 1.4), part, !!res.blocked, 0); if (H.p && !res.blocked) b.v.wound(H.p, part === 'head' ? 0.07 : 0.09); }
    const lost = (k) => { const n = b[k]?.dur, o = b.shadowDur[k]; b.shadowDur[k] = n; return Number.isFinite(o) && Number.isFinite(n) ? r2(Math.max(0, o - n)) : 0; };
    duel.link.send({ k: 'hit', p: part, d: r2(res.dmg), pn: res.penetrated ? 1 : 0, bk: res.blocked ? 1 : 0, bl: res.bleed ? 1 : 0, by: res.protectedBy || 0, am: res.ammo || 0, da: lost('armor'), dh: lost('helmet'), n: b.life }, id);
  };
  b.update = (dt) => {
    if (!b.alive) { b.updateDead(dt); return; }
    const S = b.snaps; if (!S.length) return; const t = performance.now() / 1000 - b.skew - LATE; while (S.length > 2 && S[1].t <= t) S.shift();
    const A = S[0], B = S[1] || A, k = B === A ? 0 : clamp((t - A.t) / Math.max(1e-3, B.t - A.t), 0, 1), far = Math.hypot(B.x - A.x, B.z - A.z) > 6;
    const x = far ? B.x : A.x + (B.x - A.x) * k, y = far ? B.y : A.y + (B.y - A.y) * k, z = far ? B.z : A.z + (B.z - A.z) * k;
    if (B !== A && B.t > A.t) b.vel.set((B.x - A.x) / (B.t - A.t), (B.y - A.y) / (B.t - A.t), (B.z - A.z) / (B.t - A.t)); if (far || t > B.t + 0.3) b.vel.set(0, 0, 0);
    const mv = Math.hypot(x - b.pos.x, z - b.pos.z); b.pos.set(x, y, z); const yaw = A.w + wrap(B.w - A.w) * k; b.yaw = wrap(yaw); b.aimPitch = A.p + (B.p - A.p) * k;
    b.crouch = damp(b.crouch, B.c, 14, dt); b.reloadT = B.f & 2 ? 1 : 0; b.visible = !!(B.f & 1); b.shield = !!(B.f & 4); b.recoilK = damp(b.recoilK || 0, 0, 14, dt);
    if (!b.shown) { b.shown = true; b.m.root.visible = true; }
    const hs = Math.hypot(b.vel.x, b.vel.z); if (hs > 0.6 && mv < 2 && Math.abs(b.vel.y) < 2.5) { b.stepD += mv; if (b.stepD > (hs > 4.4 ? 1.35 : 0.85)) { b.stepD = 0; if (g.player.pos.distanceTo(b.pos) < 40) g.audio.sfx('footstep_' + g.audio.surfaceAt(b.pos), { pos: b.pos, volume: (hs > 3 ? 0.9 : 0.5) * (b.crouch > 0.5 ? 0.5 : 1) }); } }
    b.animate(dt, hs);
  };
  g.bots.bots.push(b); return b;
}

export class Duel {
  /** rules: { map, gear: 'kit' | 'own', goal } · kit: index in KITS · names: Map id → name */
  constructor(game, link, rules, kit) {
    this.game = game; this.link = link; this.rules = rules; this.kit = KITS[kit] || KITS[1]; this.A = ARENAS[rules.map] || ARENAS.outskirts; this.rivals = new Map(); this.score = {}; this.t = 0; this.sendT = 0; this.life = 0; this.deadT = 0; this.over = null; this.left = TIME;
    for (const p of link.list()) this.score[p.id] = { k: 0, d: 0 };
  }
  name(id) { return String(this.link.list().find((p) => p.id === id)?.me?.name || this.names?.[id] || '相手').slice(0, 12); }

  // ---------------------------------------------------------------- in and out
  async start() {
    const g = this.game; g.wantFullscreen(); await g.prepareRaid(this.rules.map); if (this.link.closed || g.state !== 'menu') { g.uncover(); return false; }
    try { this.enter(); } finally { g.uncover(); } return true;
  }
  enter() {
    const g = this.game, P = g.profile; if (!holdProfile(g)) return; g.rangeMode = true; g.duel = this; g.exitRange = () => this.leave(); g.openRangeArmory = null; this.scav = g.scavRun; g.scavRun = false;
    if (this.rules.gear === 'kit' || (!P.equip.primary && !P.equip.secondary)) wearKit(P, this.kit); this.outfit = pack(P);
    g.hideout.hide(); g.state = 'raid'; g.raidT = 0; g.timeLeft = 5999; g.containers.reset(); g.doors?.reset(); try { g.glass.prepare(g.world); } catch (e) { console.warn('[glass]', e); }
    g.bots.clear(); g.effects.clear?.(); g.throwables.clear(); g.ground.clear(); g.bullets = []; g.extracts = []; g.extracting = null; g.xrules.list = []; g.xrules.gen = null; g.squad.members = [];
    g.startUids = new Set(g.allCarried().map((it) => it.uid)); g.startValue = P.carriedValue(); g.dyingT = 0; g.killedBy = null; g.deathRecap = null; g.killcam = null; g.slowMo = 1; g.raidKills = []; g.raidTrail = []; g.spawnPoint = null;
    this.spots(); this.wall(); this.rise(true);
    g.hud.show(true); g.hud.hintT = 0; g.hud.root?.classList.add('gz-duel-mode'); g.audio.init(); g.audio.setWorld(g); g.audio.setAmbience('raid'); g.audio.setMusic(-1); g.musicLevel = -1; g.musicHold = 0; g.weather?.begin({ time: 'day', weather: 'overcast' });
    const ab = document.querySelector('#pause [data-abandon]'); if (ab) { this.ab = ab.innerHTML; ab.textContent = '対戦から抜ける（拠点へ）'; }
    g.warmGuns?.(); g.input.requestLock(); this.board(); this.link.on.msg = (f, m) => this.hear(f, m); this.link.on.peers = (l, gone) => this.peers(l, gone); this.link.on.lost = (t) => { toast(t, 'bad'); this.leave(); };
    this.peers(this.link.list()); g.hud.toast(`対戦開始 — 先に${this.rules.goal}回倒した人の勝ち`, 'info');
  }
  leave() {
    const g = this.game; if (g.duel !== this) return; g.duel = null; clearTimeout(this.endT); const won = this.over;
    g.inv.close(); g.map.toggle(false); g.input.exitLock(); g.bots.clear(); g.throwables.clear(); g.bullets = []; g.effects.clear?.(); g.vm.setWeapon(null, null); g.grade.uniforms.uDark.value = 0; g.player.dead = false; g.hud.root?.classList.remove('gz-duel-mode');
    this.ring?.removeFromParent(); this.ring?.geometry.dispose(); this.ring?.material.dispose(); this.el?.remove(); this.msg?.remove();
    const ab = document.querySelector('#pause [data-abandon]'); if (ab && this.ab != null) ab.innerHTML = this.ab;
    giveBackProfile(g); g.rangeMode = false; g.scavRun = this.scav; g.showResumeHint?.(false); g.toMenu(); if (this.link.closed) toast('対戦から戻った — 装備と持ち物は元のまま', 'info'); this.onLeave?.(won);
  }

  // ---------------------------------------------------------------- the ground
  /** Places to appear: spread over the round field, all of them reachable from each other. */
  spots() {
    const N = this.game.nav, A = this.A, out = [], ph = this.game.phys; let base = null;
    for (const f of [0.86, 0.55, 0.25]) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + f, k = N.nearestWalkable(A.x + Math.cos(a) * A.r * f, A.z + Math.sin(a) * A.r * f, 5); if (k < 0) continue; const c = N.center(k);
      if (Math.hypot(c.x - A.x, c.z - A.z) > A.r - 3 || ph.groundAt(c.x, c.z, 0.3, 40) > 1.2 || out.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 7)) continue; if (!base) base = c; else if (!N.findPath(base.x, base.z, c.x, c.z)) continue; out.push({ x: c.x, z: c.z }); }
    this.places = out.length ? out : [{ x: A.x, z: A.z }];
  }
  place() { const ph = this.game.phys, E = [...this.rivals.values()].filter((b) => b.alive && b.shown); let best = null, bs = -1e9; for (const s of this.places) { let v = Math.random() * 12; for (const b of E) { const d = Math.hypot(b.pos.x - s.x, b.pos.z - s.z); v += Math.min(d, 45) / E.length * 1.6; if (d < 14) v -= 60; if (ph.los(b.pos.x, b.pos.y + 1.6, b.pos.z, s.x, 1.5, s.z)) v -= 25; } if (v > bs) { bs = v; best = s; } } return best; }
  wall() {
    const A = this.A, h = 5, G = new THREE.CylinderGeometry(A.r, A.r, h, 96, 1, true), M = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: { uEye: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec3 vP; varying vec2 vU; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'uniform vec3 uEye; varying vec3 vP; varying vec2 vU; void main(){ float d=distance(uEye,vP), near=smoothstep(16.,3.,d), s=step(.5,fract((vU.x*180.+vU.y*3.))); float a=(1.-vU.y)*(1.-vU.y)*(.03+near*(.12+.22*s)); gl_FragColor=vec4(.95,.55,.16,a); }' });
    this.ring = new THREE.Mesh(G, M); this.ring.position.set(A.x, h / 2 + (this.game.phys.groundAt(A.x, A.z, 0.3, 40) > 1 ? 0 : 0), A.z); this.ring.renderOrder = 5; this.game.scene.add(this.ring);
  }

  // ---------------------------------------------------------------- me
  rise(first = false) {
    const g = this.game, P = g.player, s = this.place(); unpack(g.profile, this.outfit); P.spawn(s.x, s.z, Math.atan2(s.x - this.A.x, s.z - this.A.z)); g.grade.uniforms.uDark.value = 0; g.hud.weaponChanged(P.item);
    this.life++; this.deadT = 0; this.shield = first ? SHIELD + 1.5 : SHIELD; this.sent = ''; this.say(''); this.link.send({ k: 'up', n: this.life });
  }
  /** Is this damage real? Everything a rival's shot or grenade does on this screen is only a picture: his own message counts. */
  mayHurt(attacker) { return this.taking || (!attacker?.net && !(this.shield > 0) && !this.over); }
  died(attacker, part) {
    const g = this.game, P = g.player; if (this.deadT > 0) return; this.deadT = RESPAWN; P.dead = true; P.med = null; P.reload = null; g.inv.close(); g.map.toggle(false); g.throwables.cancel?.(); g.vm.setWeapon(null, null); g.audio.sfx('death'); g.audio.setHeartbeat(0);
    const by = attacker?.net || null; this.link.send({ k: 'die', by, p: part, n: this.life }); this.count(this.link.id, by, part); this.killer = by ? `${this.name(by)}に倒された` : '倒れた';
  }
  /** Main.fireBullet: a round of mine has left. The pellets of one shot go out together. */
  shot(o, d, ammo, w) { this.shield = 0; if (!this.out) { this.out = { k: 'sh', o: [r2(o.x), r2(o.y), r2(o.z)], a: ammo, d: [], s: w?.suppressed ? 1 : 0 }; queueMicrotask(() => { const m = this.out; this.out = null; this.link.fast(m, 1); }); } this.out.d.push(r3(d.x), r3(d.y), r3(d.z)); }
  thrown(p) { this.shield = 0; this.link.send({ k: 'thr', i: p.id, o: [r2(p.pos.x), r2(p.pos.y), r2(p.pos.z)], v: [r2(p.vel.x), r2(p.vel.y), r2(p.vel.z)], f: Number.isFinite(p.fuse) ? r2(p.fuse) : 0 }); }

  // ---------------------------------------------------------------- the others
  peers(list, gone) {
    for (const p of list) { this.score[p.id] ||= { k: 0, d: 0 }; (this.names ||= {})[p.id] = String(p.me?.name || '相手'); if (p.self || this.rivals.has(p.id)) continue; this.rivals.set(p.id, rival(this, p.id, this.name(p.id))); this.sent = ''; this.link.send({ k: 'up', n: this.life }, p.id); if (this.link.isHost) this.link.send({ k: 'sc', s: this.score, l: this.left }, p.id); }
    if (gone && this.rivals.has(gone)) { const b = this.rivals.get(gone); this.rivals.delete(gone); this.game.bots.bots = this.game.bots.bots.filter((q) => q !== b); b.dispose(); this.game.hud.killFeed(`${this.names[gone]} が抜けた`); delete this.score[gone]; if (!this.rivals.size && !this.over) this.finish(this.link.id, '相手がいなくなった'); }
    this.board();
  }
  hear(from, m) {
    const g = this.game, P = g.player; let b = this.rivals.get(from); if (!b || g.duel !== this) return;
    if (m.k === 'st') {
      if (!b.met) { b.met = true; this.sent = ''; }      // he is on the ground now and can hear: tell him what I carry
      if ((m.n | 0) < (b.life | 0) || !b.alive && (m.n | 0) === (b.life | 0)) return; if ((m.n | 0) > (b.life | 0)) b = this.again(b, from, m.n | 0);      // a late message of the life before
      const t = num(m.t, 0, 1e9), now = performance.now() / 1000, sk = now - t; if (b.skew === undefined || Math.abs(sk - b.skew) > 1.5) { b.skew = sk; b.snaps.length = 0; } else b.skew += (sk - b.skew) * (sk < b.skew ? 0.3 : 0.02);
      const l = b.snaps[b.snaps.length - 1]; if (l && t <= l.t) return; const A = this.A, q = m.p || []; b.snaps.push({ t, x: num(q[0], A.x - A.r - 4, A.x + A.r + 4), y: num(q[1], -30, 60), z: num(q[2], A.z - A.r - 4, A.z + A.r + 4), w: num(m.w, -7, 7), p: num(m.v, -1.6, 1.6), c: num(m.c, 0, 1), f: m.f | 0 }); if (b.snaps.length > 40) b.snaps.shift();
    } else if (m.k === 'gear') { b.gear = m; b.wear(m); }
    else if (m.k === 'up') { if ((m.n | 0) > (b.life | 0)) this.again(b, from, m.n | 0); }
    else if (m.k === 'sh') this.shown(b, m);
    else if (m.k === 'thr') { const d = ITEMS[m.i]; if (d?.type === 'throwable' && g.throwables.live.length < 40) g.throwables.spawn(m.i, new THREE.Vector3(...m.o.map((v) => num(v, -999, 999))), new THREE.Vector3(...m.v.map((v) => num(v, -60, 60))), b, m.f ? num(m.f, 0.02, 9) : undefined); }
    else if (m.k === 'hit') {
      if (P.dead || this.over || this.shield > 0 || (m.n | 0) !== this.life || !PARTS.includes(m.p)) return; const eq = g.profile.equip, res = { dmg: num(m.d, 0, 400), penetrated: !!m.pn, blocked: !!m.bk, bleed: !!m.bl, protectedBy: m.by || null, ammo: typeof m.am === 'string' && ITEMS[m.am] ? m.am : undefined };
      if (P.armor) P.armor.dur = Math.max(0, P.armor.dur - num(m.da, 0, 200)); if (eq.helmet) eq.helmet.dur = Math.max(0, eq.helmet.dur - num(m.dh, 0, 200)); this.taking = true; try { P.hurt(m.p, res, b.pos, b); } finally { this.taking = false; }
    } else if (m.k === 'die') { if (b.alive && (m.n | 0) >= (b.life | 0)) { b.alive = false; b.deathT = 0; b.fall(PARTS.includes(m.p) ? m.p : 'thorax'); b.vel.set(0, 0, 0); b.fallDir = 1; g.audio.sfx('death', { pos: b.eyePos(new THREE.Vector3()) }); this.count(from, typeof m.by === 'string' ? m.by : null, m.p); } }
    else if (m.k === 'sc') { if (from !== this.link.host) return; for (const [id, s] of Object.entries(m.s || {}).slice(0, 8)) if (this.score[id]) this.score[id] = { k: num(s.k, 0, 999), d: num(s.d, 0, 999) }; if (m.l) this.left = num(m.l, 0, TIME); this.board(); }
    else if (m.k === 'end') { if (from === this.link.host) this.finish(m.w, m.y); }
  }
  /** Back on his feet: a new body somewhere else, in the same clothes. */
  again(b, id, life) {
    const g = this.game; if (!b.alive) { const o = b; g.bots.bots = g.bots.bots.filter((x) => x !== o); o.dispose(); b = rival(this, id, this.name(id)); this.rivals.set(id, b); b.met = true; if (o.gear) { b.gear = o.gear; b.wear(o.gear); } }
    b.life = life; b.snaps.length = 0; return b;
  }
  /** A round of somebody else: flash, sound, trace and where it struck. */
  shown(b, m) {
    const g = this.game, wd = wstats(b.weapon), a = ITEMS[m.a]?.type === 'ammo' ? m.a : b.weapon.ammoType, o = new THREE.Vector3(...m.o.map((v) => num(v, -999, 999))), n = Math.min(24, Math.floor((m.d || []).length / 3)); let dir = null;
    for (let i = 0; i < n; i++) { const d = new THREE.Vector3(num(m.d[i * 3], -1, 1), num(m.d[i * 3 + 1], -1, 1), num(m.d[i * 3 + 2], -1, 1)); if (d.lengthSq() < 0.5) continue; d.normalize(); dir ||= d; g.fireBullet(o.clone(), d, a, b, wd, i === 0); } if (!dir) return;
    b.recoilK = 1; b.shotT = g.time; b.v?.pose.shot(wd.modes?.includes('bolt') ? 2.7 : 1, b.v.gun); const mp = b.v?.gunPoint('muzzle') || o.clone().addScaledVector(dir, 0.6); if (!m.s) g.effects.muzzleWorld(mp, dir, wd); g.audio.gunshot(wd.sound || wd.cls, { pos: mp, suppressed: !!m.s });
  }
  count(dead, by, part) {
    const S = this.score, me = this.link.id; if (this.over) return; if (S[dead]) S[dead].d++; if (by && S[by]) S[by].k++;
    const nm = (id) => (id === me ? 'あなた' : this.name(id)); this.game.hud.killFeed(by ? `${nm(by)} → ${nm(dead)}　${PART_LABEL[part] || ''}` : `${nm(dead)} が自滅`); if (by === me) { this.game.player.kills++; this.game.hud.killInfo?.(PART_LABEL[part] || '—', this.game.player.pos.distanceTo(this.rivals.get(dead)?.pos || this.game.player.pos), part === 'head'); }
    this.board(); if (!this.link.isHost) return; this.link.send({ k: 'sc', s: S, l: this.left }); if (by && S[by]?.k >= this.rules.goal) { this.link.send({ k: 'end', w: by }); this.finish(by); }
  }
  finish(w, why) {
    if (this.over) return; this.over = { w, why, score: Object.entries(this.score).map(([id, s]) => ({ id, name: id === this.link.id ? 'あなた' : this.name(id), ...s, me: id === this.link.id })).sort((a, b) => b.k - a.k || a.d - b.d) };
    const win = w === this.link.id; this.say(`<b class="${win ? 'win' : ''}">${win ? '勝利' : w ? '敗北' : '引き分け'}</b><p>${esc(why ? String(why).slice(0, 40) : w ? `${win ? 'あなた' : this.name(w)}が先に取り切った` : '')}</p>`); this.game.audio.sfx(win ? 'extract_start' : 'keycard_deny'); this.endT = setTimeout(() => this.leave(), 6000);
  }

  // ---------------------------------------------------------------- every frame (main.js updateRaid)
  tick(dt) {
    if (this.link.isHost && !this.over && (this.askT = (this.askT || 0) - dt) <= 0) { this.askT = 2; for (const [id, b] of this.rivals) if (!b.met) this.link.send({ k: 'cfg', r: this.rules, on: true }, id); }   // somebody in the room who is not on the ground yet: the game is running, he can join
       const g = this.game, P = g.player, A = this.A; this.t += dt; if (this.shield > 0) this.shield -= dt; this.ring.material.uniforms.uEye.value.copy(P.eye);
    if (!this.over && this.rivals.size) { const was = Math.ceil(this.left); this.left -= dt; if (Math.ceil(this.left) !== was) this.board(); if (this.left <= 0 && this.link.isHost) { const l = Object.entries(this.score).sort((a, b) => b[1].k - a[1].k), w = l[1] && l[0][1].k === l[1][1].k ? null : l[0][0]; this.link.send({ k: 'end', w, y: '時間切れ' }); this.finish(w, '時間切れ'); } }
    const dx = P.pos.x - A.x, dz = P.pos.z - A.z, d = Math.hypot(dx, dz), R = A.r - 0.5; if (d > R) { P.pos.x = A.x + dx / d * R; P.pos.z = A.z + dz / d * R; if (!(this.warned > this.t)) { this.warned = this.t + 4; g.hud.toast('ここから先は対戦の範囲の外', 'warn'); } }
    if (this.deadT > 0) { this.deadT -= dt; g.grade.uniforms.uDark.value = damp(g.grade.uniforms.uDark.value, 0.62, 6, dt); if (!this.over) this.say(`<b>${esc(this.killer)}</b><p>復帰まで ${Math.max(1, Math.ceil(this.deadT))}</p>`); if (this.deadT <= 0 && !this.over) this.rise(); }
    else if (P.health.dead && !P.dead) this.died(null, P.health.killedPart || 'thorax');
    this.sendT += dt; if (this.sendT < RATE) return; this.sendT %= RATE; if (P.dead) return;
    this.link.fast({ k: 'st', n: this.life, t: r3(performance.now() / 1000), p: [r2(P.pos.x), r2(P.pos.y), r2(P.pos.z)], w: r3(wrap(P.facing)), v: r3(P.pitch), c: r2(P.crouchK), f: (P.adsK > 0.4 ? 1 : 0) | (P.reload ? 2 : 0) | (this.shield > 0 ? 4 : 0) });
    const q = g.profile.equip, w = P.slot === 'melee' ? null : P.item, id = [this.life, w?.uid, JSON.stringify(w?.mods || 0), q.armor?.uid, q.helmet?.uid, q.rig?.uid, q.backpack?.uid, Math.round(P.armor?.dur || 0), Math.round(q.helmet?.dur || 0)].join(); if (id === this.sent) return; this.sent = id;
    const bare = (it) => { if (!it) return null; const s = serializeItem(it); delete s.grid; delete s.uid; return s; }, a = P.armor; this.link.send({ k: 'gear', w: bare(w), a: bare(a), h: bare(q.helmet), r: bare(q.rig), b: bare(q.backpack) });
  }

  // ---------------------------------------------------------------- on the screen
  board() {
    if (!this.el) { css(); this.el = document.createElement('div'); this.el.id = 'gz-duel'; document.body.appendChild(this.el); } const L = Math.max(0, Math.ceil(this.left)), rows = Object.entries(this.score).sort((a, b) => b[1].k - a[1].k || a[1].d - b[1].d);
    this.el.innerHTML = `<div class="gd-top"><span>先に ${this.rules.goal}</span><b>${Math.floor(L / 60)}:${String(L % 60).padStart(2, '0')}</b></div>${rows.map(([id, s]) => `<div class="${id === this.link.id ? 'me' : ''}"><span>${id === this.link.id ? 'あなた' : esc(this.name(id))}</span><b>${s.k}</b><i>${s.d}</i></div>`).join('')}`;
  }
  say(html) { if (html === this.said) return; this.said = html; if (!this.msg) { this.msg = document.createElement('div'); this.msg.id = 'gz-duel-msg'; document.body.appendChild(this.msg); } this.msg.innerHTML = html; this.msg.hidden = !html; }
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function css() {
  if (document.getElementById('gz-duel-css')) return; const s = document.createElement('style'); s.id = 'gz-duel-css';
  s.textContent = `#gz-duel{position:fixed;right:22px;top:22px;z-index:30;width:210px;font-size:14px;color:#ecead9;background:rgba(10,12,11,.62);border:1px solid rgba(236,234,217,.18);pointer-events:none;font-variant-numeric:tabular-nums}
#gz-duel>div{display:grid;grid-template-columns:1fr 34px 34px;gap:4px;padding:5px 10px;border-top:1px solid rgba(236,234,217,.1)}#gz-duel>div:first-child{border-top:0;grid-template-columns:1fr auto;color:#c9c6b4;font-size:12.5px}#gz-duel b{text-align:right}#gz-duel i{font-style:normal;text-align:right;color:#a5a291}#gz-duel .me{background:rgba(217,164,65,.18);color:#f3c768}#gz-duel span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#gz-duel-msg{position:fixed;left:50%;top:34%;transform:translate(-50%,-50%);z-index:41;text-align:center;color:#f1ece2;text-shadow:0 2px 12px #000;pointer-events:none}#gz-duel-msg b{font-size:34px;letter-spacing:.06em}#gz-duel-msg b.win{color:#f3c768}#gz-duel-msg p{margin:8px 0 0;font-size:17px}#gz-duel-msg[hidden]{display:none}`;
  document.head.appendChild(s);
}
