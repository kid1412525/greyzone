import { hpn, HP_K } from './hp-scale.js';
import { kitsLeft, kitUsed } from './boss-rules.js';
import { introOn } from './boss-stage.js';
import { goDown, hurtDown } from './player-down.js';
import { addRounds, takeTop, settle, canLoad, mustEmpty } from './mag-mix.js';
import { rarityOf } from './rarity.js';   // melee signature FX only for epic+
import { rayBot } from './bot-hit.js';
import { wayShut } from './vault-sight.js';
import { gymRelief } from './base.js';   // トレーニング室
import * as THREE from 'three';
import { ITEMS, def } from './items.js';
import { PlayerHealth, PLAYER_HIT, PART_LABEL } from './combat.js';
import { carriedAmmoTypes, takeAmmo, newItem, newStacks, findMed, countAmmo, meleeItem } from './inventory.js';
import { supplyAmmoTypes, supplyAmmoCount, takeSupplyAmmo, findSupplyMed, isSupplyGrid, noAmmoMsg, noMedMsg, supplyGrids } from './rig-supply.js';   // raid: ammo / meds only from the rig
import { RELOAD_TIME } from './weapons.js';
const NO_MOUSE = [0, 0];
const EMPTY_COCK = { rifle: 0.45, pistol: 0.3 };   // 空リロード: extra seconds for cocking the gun after the fresh mag is in
import { wstats } from './mods.js';
import { inWater } from './terrain.js';
import { clamp, damp, lerp, rand } from './utils.js';
import { resolveHit, rayHumanoid } from './combat.js';
import { motionSet } from './melee-motion.js';
import { updateInspect } from './inspect.js';
import { meleeImpactFX, meleeFxKey, groundSlamFX } from './melee-fx.js';
import { lookMul, bindKey } from './settings.js';
import { wantMed } from './med-models.js';
import { updateScopeZoom } from './optics.js';   // variable-magnification scopes (wheel / zoomIn / zoomOut)
import { AimRecoil, recoverDelay, recoverOmega, gunPath, partMul, shotKick } from './recoil-core.js';
import { recoilOf, isHandCycled, isSingleShot, patternOf, moveSpreadOf, MOVE_ADS } from './recoil-data.js';
import { skillMult, trackShot, trackMed, trackMeleeHit } from './progress.js';
import { masteryMult, masteryReload } from './mastery.js';   // weapon mastery perks (reload / recoil / ADS)
import { ergoK as ergoOf, sprintFireDelay, adsMoveMul, reloadMulOf, swayMulOf, breathHoldOf, kickMulOf, hipCone, recoverMulOf, lookInertiaOf, lookReturnOf } from './weapon-stats.js';   // 操作速度 / 安定性 effects
import { tally, tallyShot } from './raid-track.js';
import { recordPlayerHit } from './killcam.js';   // death recap hit log
import { updateFX, fxMul, fxCanUse, applyMedFX, fxOnHit, fxBlocks, fxAutoPlan, quickStim, quickCleanse, fxUnburdened } from './med-fx.js';   // stimulants / debuff drugs + status icons
import { resetStance, updateStance, stanceNoSprint, stanceBusy, stanceSpeed, stanceAim, stanceRecoil, stanceNoise, stanceEye, stanceHeight, stanceRoll, stanceVM, leanInput, clampLean } from './stance.js';   // prone [Z] + lean polish

// 医薬品の系統（紫・金の上位互換を含む）— 処置ロジックを共有する
const PAIN_FEE = 50;   // what a kit with autoPain pays for the painkiller, on the scale of 100
const MED_KIND = { m_band: 'band', m_band2: 'band', m_band3: 'band', m_kit: 'kit', m_kit2: 'kit', m_kit3: 'kit', m_surg: 'surg', m_surg2: 'surg', m_surg3: 'surg', m_pain: 'pain', m_pain2: 'pain', m_pain3: 'pain' };
const medKind = (id) => MED_KIND[id] || null;
const MED_HOLD = { m_pain3: 'stim' };   // 見た目の動きだけ: アンプル「鎮魂」は錠剤ではなく注射


const GUNSHOT_KIND = { pistol: 'pistol', smg: 'smg', rifle: 'rifle', shotgun: 'shotgun', dmr: 'dmr' };

const WINDED = 30;    // 息切れから走れるようになるスタミナ
export class Player {
  constructor(game) {
    this.game = game;
    this.faction = 'player';
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.aimKick = new AimRecoil(); this.recoilG = { ret: 0, omega: 12, delay: 0.1 }; this.recoilWait = 0.1; this.sinceShot = 1;
    this.radius = 0.32;
    this.crouch = false; this.crouchK = 0;
    this.leanK = 0;
    this.eyeY = 1.62;
    this.stamina = 100; this.staminaDelay = 0;
    this.health = new PlayerHealth();
    this.slot = 'primary';
    this.fireCd = 0; this.reload = null; this.pumpT = -1; this.switchT = 0;
    this.med = null;
    this.adsK = 0; this.sprintK = 0; this.tac = false; this.tacK = 0;
    this.stepAcc = 0;
    this.grounded = true;
    this.dead = false;
    this.breathCd = 0;
    this.kills = 0;
    this.flinch = 0;
    this.eye = new THREE.Vector3();
    this.forward = new THREE.Vector3();
  }

  spawn(x, z, yaw) {
    this._gym = null;   // re-read the トレーニング室 level each raid
    this.pos.set(x, 0, z); this.vel.set(0, 0, 0);
    this.yaw = yaw; this.pitch = 0;
    this.health = new PlayerHealth();
    this.stamina = 100; this.winded = false; this.dead = false; this.downed = null; this.downs = 0; this.med = null; this.lightOn = false; this.vault = null; this.vaultHint = null; this.reload = null; this.pumpT = -1; this.closeAmmoMenu?.(); this.closeMedMenu?.();
    this.crouch = false; this.kills = 0; resetStance(this);
    const p = this.game.profile;
    this.slot = p.equip.primary ? 'primary' : p.equip.secondary ? 'secondary' : 'melee';
    this.swing = null;
    this.grounded = true; this.fallV = 0; this.guardUntil = 0; this.flinch = 0; this.fireCd = 0; this.trigHeld = false; this.eyeY = 1.62; this.leanK = 0; this.crouchK = 0; this.adsK = 0; this.sprintK = 0;   // nothing carries over from the last raid (an unfinished fall used to break a leg at spawn)
    this.equipCurrent();
  }

  get alive() { return !this.dead; }
  chestPos(out = new THREE.Vector3()) { return out.set(this.pos.x, Math.max(this.pos.y + 0.24, this.eye.y - 0.3), this.pos.z); }   // prone: back height
  /** Head point bots check for line of sight (follows lean + prone). */
  headPos(out = new THREE.Vector3()) { return out.copy(this.eye); }
  /** Hitbox stance for combat.js rayHumanoid: 0..1 crouch, 1..2 prone (stance.js). */
  get hitStance() { return this.crouchK + (this.proneK || 0); }
  /** Hitbox origin: shifted sideways with the lean so the visible peeking body is what gets hit. */
  get hitPos() {
    const s = (this.leanShift || 0) * 0.75;
    if (Math.abs(s) < 0.01) return this.pos;
    return (this._hitPos || (this._hitPos = new THREE.Vector3())).set(this.pos.x + Math.cos(this.yaw) * s, this.pos.y, this.pos.z - Math.sin(this.yaw) * s);
  }
  eyePos(out = new THREE.Vector3()) { return out.copy(this.eye); }

  get item() { return this.slot === 'melee' ? meleeItem(this.game.profile) : this.game.profile.equip[this.slot]; }
  get meleeDef() { return ITEMS[meleeItem(this.game.profile).id]; }
  get armor() {
    const eq = this.game.profile.equip;
    if (eq.armor) return eq.armor;
    return eq.rig && ITEMS[eq.rig.id].armorClass ? eq.rig : null;   // armored rig protects when no body armor
  }
  get helmet() { return this.game.profile.equip.helmet; }
  get facing() { return this.yaw + Math.PI; }
  get crouchAmount() { return this.crouchK; }

  equipCurrent() {
    const it = this.item;
    if (!it) {
      const eq = this.game.profile.equip;
      const other = this.slot === 'primary' ? 'secondary' : 'primary';
      this.slot = eq[other] ? other : 'melee';
    }
    this.swing = null;
    this.aimKick.reset(); this.trigHeld = false;   // 持ち替え・出撃・復帰: 前の銃の反動の戻りは引き継がない
    const cur = this.item;
    this.game.vm.setWeapon(cur, cur ? wstats(cur) : null); this.game.fetchGear?.();
    this.closeAmmoMenu(); this.reload = null; this.pumpT = -1; this.switchT = 0.45;
    this.game.hud?.weaponChanged(cur);
    const cd = cur && wstats(cur); if (cd && cd.cls) this.game.audio.setWeapon(cd.sound || GUNSHOT_KIND[cd.cls] || 'rifle');   // handling sounds of this gun
  }

  toast(t, cls) { this.game.hud.toast(t, cls); }

  // -------------------------------------------------- damage
  hurt(part, res, from, attacker) {
    if (this.dead || introOn() || (this.game.duel && !this.game.duel.mayHurt(attacker))) return;
    if (!Number.isFinite(res.dmg)) { console.warn('hurt: ダメージが数値でない', part, res, attacker?.def?.name); return; }
    if (this.downed) { hurtDown(this, res.dmg); return; }      // lying there (player-down.js)
    const H = this.health;
    const g0 = this.game, tNow = g0.time || 0;
    // anti one-shot: a body that is still fairly healthy can't be taken out by a single hit.
    // It is left at 1 HP, and a short grace window (not refreshable) absorbs the rest of the same burst.
    const full = res.dmg * (PLAYER_HIT[part] || 1), sum = H.total, one = H.max / 100; let dmg = full;
    if (dmg > 0 && !g0.duel && dmg >= sum) {
      const grace = tNow < (this.guardUntil || 0);
      if (grace || sum >= H.max * 0.4) {
        dmg = Math.max(0, sum - one);
        if (!grace) { this.guardUntil = tNow + 0.35; g0.hud.flash?.('rgba(255,40,30,0.45)'); this.toast('致命傷を回避 — 体力 残りわずか', 'warn'); }
      }
    }
    const whole = !H.blacked(part);
    H.damage(part, dmg);
    tally(g0.raidStats, 'taken', part, sum - H.total);   // 戦闘記録: 実際に減った体力
    if (whole && H.blacked(part) && !H.dead) this.toast(`${PART_LABEL[part]}を骨折した`, 'warn');
    try { recordPlayerHit(this, part, { ...res, dmg: full }, from, attacker, dmg); } catch (e) { console.warn(e); }   // killcam.js
    if (res.bleed && !H.bleeding && !fxBlocks(this, 'bleed')) { H.bleeding = true; this.toast('出血している！', 'warn'); }
    const g = this.game;
    g.audio.sfx(res.protectedBy === 'helmet' ? 'impact_helmet' : res.protectedBy && !res.penetrated ? 'impact_armor' : 'hit_player', { volume: 1 });
    g.hud.damageFrom(from, this.pos, this.yaw, res.dmg);
    this.flinch = Math.min(1, this.flinch + res.dmg / 40);
    // the view is only knocked up by a round to the head or a bare arm / hand; legs, the body and anything armour took leave the aim alone
    if (part === 'head' || ((part === 'armL' || part === 'armR') && res.protectedBy !== 'armor')) {
      this.pitch += rand(0.01, 0.03) * (res.dmg / 20);
      this.yaw += rand(-0.02, 0.02) * (res.dmg / 20);
    }
    fxOnHit(this, part, res);   // med-fx.js: concussion tremor / immunity
    if (H.dead && !goDown(this, attacker, part, false)) { this.dead = true; g.onPlayerDeath(attacker, part); }
  }

  // -------------------------------------------------- meds
  useMed(item, grid, anyGrid = false) {
    if (this.dead || this.med) return false;
    const d = wstats(item);
    if (d.type !== 'med') return false;
    if (d.heal > 0 && kitsLeft() <= 0) { this.toast('追加条件：回復キットはもう使えない', 'warn'); return false; }
    if (this.game.wops?.blockMed(item)) return false;   // 特殊作戦 (src/weekly-ops.js)
    if (grid && !anyGrid && !isSupplyGrid(this.game.profile, grid, this.game)) { this.toast('レイド中はリグかポケットの医薬品しか使えない — 移すか、インベントリで右クリック→使用', 'warn'); this.game.audio.sfx('empty_click'); return false; }
    const H = this.health;
    const anyDamaged = H.total < H.max - 0.5;
    const anyBlacked = H.injured;
    if (medKind(item.id) === 'band') { if (!H.bleeding) { this.toast('出血していない'); return false; } }
    if (medKind(item.id) === 'kit' && !anyDamaged && !H.bleeding && !(d.restore && anyBlacked)) { this.toast('治療の必要がない'); return false; }
    if (medKind(item.id) === 'surg') {
      if (!d.stopBleed && !anyBlacked) { this.toast('骨折していない'); return false; }
      if (d.stopBleed && !anyBlacked && !H.bleeding) { this.toast('治療の必要がない'); return false; }
    }
    if (d.fx && !fxCanUse(this, d)) return false;
    this.med = { item, grid, d, t: 0, dur: d.useTime * skillMult(this.game.profile, 'medTime') };   // 応急処置 skill
    this.reload = null; wantMed(item.id);
    const sfx = { band: 'bandage', kit: 'medkit', surg: 'surgical', pain: 'pills' }[medKind(item.id)] || d.sfx || 'pills';
    this.game.audio.sfx(sfx);
    this.game.hud.progress(d.name + ' 使用中（右クリックで中止）', this.med.dur);
    return true;
  }

  /** Bag that holds the med in use right now (it can be moved between bags meanwhile); undefined = it left the player. */
  medGrid() { const { item, grid } = this.med; return [grid, ...this.game.profile.carryGrids()].find((g) => g?.has(item)); }

  finishMed() {
    const { item, d } = this.med, grid = this.medGrid();
    const H = this.health;
    const consume = (n) => {
      if (item.uses !== undefined) { item.uses -= n; if (item.uses <= 0) grid.remove(item); }
      else grid.remove(item);
    };
    const kind = medKind(item.id);
    if (kind === 'band') {   // 包帯 / 止血帯「結」 / ドレッシング「金繕」
      H.bleeding = false;
      const hp = d.bandHeal ? Math.round(H.heal(d.bandHeal)) : 0;
      consume(1); this.toast(hp > 0 ? `止血した（+${hpn(hp)}）` : '止血した', 'good');
    }
    else if (kind === 'kit') {   // 応急キット / 大型医療キット「千寿」 / 戦術医療キット「不死鳥」: heal from the pool (uses)
      const rp = d.restore ? H.restoreOne() : null;   // 不死鳥: also repairs one disabled part (before healing)
      kitUsed(); const used = H.heal(item.uses);
      H.bleeding = false;
      // 不死鳥: with no painkiller running, 50 of what the kit holds is traded for one (autoPain = seconds)
      const fee = Math.round(PAIN_FEE / HP_K), pain = d.autoPain && !(H.painkiller > 0) && item.uses - Math.round(used) >= fee;
      if (pain) H.painkiller = d.autoPain;
      consume(Math.max(1, Math.round(used)) + (pain ? fee : 0));
      this.toast(`+${hpn(used)} 回復${rp ? `・${PART_LABEL[rp]}の骨折を治した` : ''}${pain ? `・鎮痛${d.autoPain}秒` : ''}`, 'good');
    } else if (kind === 'surg' && !d.stopBleed) { const p = H.restoreOne(); if (p) { consume(1); this.toast(`${PART_LABEL[p]}の骨折を治した`, 'good'); } }
    else if (kind === 'surg') {   // 外科キット「鉗子」 / 「白衣」: restore one part + stop bleeding (+ short painkiller) (HP healing: 大型医療キット)
      const msg = [];
      const p = H.restoreOne(); if (p) msg.push(`${PART_LABEL[p]}の骨折を治した`);
      if (H.bleeding) { H.bleeding = false; msg.push('止血'); }
      if (p) { consume(1); if (d.painkiller) H.painkiller = Math.max(H.painkiller, d.painkiller); }
      this.toast(msg.join('・') || '処置した', 'good');
    }
    else if (kind === 'pain') {
      H.painkiller = Math.max(H.painkiller, d.painkiller);
      if (d.stopBleed && H.bleeding) { H.bleeding = false; this.toast('鎮痛・止血した', 'good'); } else this.toast('鎮痛剤が効いている', 'good');
      consume(1);
    }
    else if (d.fx) { const msg = applyMedFX(this, d); consume(1); this.toast(`${d.short || d.name}：${msg}`, 'good'); }
    trackMed(this.game.profile, item);
    this.med = null;
    this.game.onInventoryChanged();
  }

  // -------------------------------------------------- vault / mantle
  /**
   * Look straight ahead for something to climb: a ledge to stand on, or an opening in a wall
   * (window / hole) to squeeze through. Returns a path plan or null.
   */
  planVault() {
    const g = this.game;
    if (this.dead || this.med || this.vault || g.state !== 'raid' || this.prone || this.proneT > 0) return null;   // no vaulting from prone (stance.js)
    // window glass doesn't stop a climb: plan as if the panes ahead were gone, then smash the ones the path goes through
    const G = g.glass, hid = G?.panes?.length ? G.hideNear(this.pos.x, this.pos.z, 1.8) : null;
    if (!hid?.length) return this._planVault();
    let plan = null;
    try { plan = this._planVault(); if (plan) { const br = G.crossed(hid, plan.pts); if (br.length) plan.glass = br; } }
    finally { G.unhide(hid); }
    return plan;
  }

  _planVault() {
    const g = this.game, ph = g.phys, P = this.pos;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    let d = Infinity, fence = null;      // chain-link and handrails let rounds through but can be climbed like a wall, and one can hold on to them: higher than a wall
    for (const hy of [0.4, 0.75, 1.05]) {
      const hit = ph.raycast(P.x, P.y + hy, P.z, fx, 0, fz, 1.05, null, true);
      if (hit && !hit.box.terrain && hit.t < d) { d = hit.t; fence = hit.box.noBullet && hit.box.y1 - hit.box.y0 > 1.2 && Math.min(hit.box.x1 - hit.box.x0, hit.box.z1 - hit.box.z0) <= 0.35 ? hit.box : null; }   // (a waist-high handrail is climbed like any low wall)
    }
    if (!isFinite(d)) return null;
    const MAX = fence ? 2.65 : 1.95, plan = this._overWay(fx, fz, d, MAX, !!fence);
    if (plan && fence) { const E = plan.pts[plan.pts.length - 1]; if (!g.nav?.reachable(E.x + fx * 0.3, E.z + fz * 0.3, g.world.playerSpawns)) return null; if (plan.pts[1].y - P.y > 1.95) plan.dur += 0.35; }
    return plan;
  }

  /** The way up and over what stands d metres ahead, at most MAX high. */
  _overWay(fx, fz, d, MAX, fence) {
    const ph = this.game.phys, P = this.pos;
    // lowest free height just inside the obstacle = top of the ledge / window sill
    const ix = P.x + fx * (d + 0.06), iz = P.z + fz * (d + 0.06);
    let h0 = null;
    for (let h = 0.45; h <= MAX + 0.05; h += 0.05) if (ph.free(ix, iz, 0.04, P.y + h, P.y + h + 0.04)) { h0 = h; break; }
    if (h0 === null) return null;
    const top = Math.max(P.y + 0.45, ph.groundAt(ix, iz, 0.04, P.y + h0 + 0.02, 0));
    const rise = top - P.y;
    if (rise < 0.5 || rise > MAX) return null;
    const at = (k, y) => new THREE.Vector3(P.x + fx * k, y, P.z + fz * k);
    const A = at(Math.max(0, d - 0.28), top + 0.04);
    // 1) a ledge we can stand (or crouch) on
    const lk = d + 0.42, L = at(lk, top);
    const deep = at(d + 0.9, top);   // the surface must continue well past the edge (a window sill / jersey barrier is not a ledge)
    if (ph.free(L.x, L.z, 0.3, top + 0.03, top + 1.25) && ph.groundAt(L.x, L.z, 0.05, top + 0.05, 0) >= top - 0.06
      && ph.groundAt(deep.x, deep.z, 0.02, top + 0.05, 0) >= top - 0.06) {
      const low = !ph.free(L.x, L.z, 0.3, top + 0.03, top + 1.8);
      return { kind: 'ledge', pts: [P.clone(), A, L], low, dur: 0.5 + rise * 0.28 };
    }
    // 2) an opening in a wall: squeeze through and drop down on the far side
    if (!ph.free(ix, iz, 0.12, top + 0.03, top + 0.43)) return null;
    for (let k = d + 0.15; k <= d + 1.6; k += 0.05) {
      const Q = at(k, top);
      if (!ph.free(Q.x, Q.z, 0.12, top + 0.03, top + 0.43)) return null;           // opening closes before we get through
      if (!ph.free(Q.x, Q.z, 0.3, top + 0.03, top + 0.43)) continue;
      if (!ph.free(Q.x, Q.z, 0.3, Math.max(P.y + 0.1, top - 0.6), top)) continue;    // still inside the wall body
      const land = ph.groundAt(Q.x, Q.z, 0.25, top, 0.05);
      if (top - land > 16) return null;
      const open = ph.free(ix, iz, 0.12, top + 0.03, top + 1.8);   // nothing above → vault over, otherwise squeeze through
      if (top - land > (fence ? 2.9 : 2.2)) {
        // high drop (2nd-floor window, balcony railing, roof edge): climb out, then free-fall (fall damage applies)
        if (!ph.free(Q.x, Q.z, 0.3, top + 0.03, top + (open ? 1.25 : 0.43))) continue;
        return { kind: open ? 'over' : 'hole', drop: true, pts: [P.clone(), A, at(k, top + 0.04)], low: !open, endLow: false, dur: (open ? 0.55 : 0.8) + (k - d) * 0.35 };
      }
      if (!ph.free(Q.x, Q.z, 0.3, land + 0.05, land + 1.25)) continue;
      const low = !ph.free(Q.x, Q.z, 0.3, land + 0.05, land + 1.8);
      return { kind: open ? 'over' : 'hole', pts: [P.clone(), A, at(k, top + 0.04), at(k, land)], low: !open, endLow: low, dur: (open ? 0.6 : 0.85) + (k - d) * 0.35 + Math.max(0, top - land) * 0.12 };
    }
    return null;
  }

  startVault(plan) {
    const g = this.game;
    let len = 0;
    for (let i = 1; i < plan.pts.length; i++) len += plan.pts[i].distanceTo(plan.pts[i - 1]);
    this.vault = { ...plan, t: 0, len: Math.max(len, 0.01) };
    if (plan.glass?.length) { try { g.glass.smash(plan.glass, { x: -Math.sin(this.yaw), y: 0, z: -Math.cos(this.yaw) }); } catch (e) { console.warn(e); } }   // climb through the window: the glass breaks
    this.vel.set(0, 0, 0);
    this.stamina = Math.max(0, this.stamina - 3); this.staminaDelay = 1;
    if (plan.kind === 'ledge' && plan.low) this.crouch = true;
    g.audio.sfx('vault');
    g.onNoise(this.pos, 9);
    this.vaultHint = null;
  }

  updateVault(dt) {
    const V = this.vault, g = this.game;
    V.t += dt;
    const k = clamp(V.t / V.dur, 0, 1);
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    let s = e * V.len;
    for (let i = 1; i < V.pts.length; i++) {
      const a = V.pts[i - 1], b = V.pts[i], seg = a.distanceTo(b);
      if (s <= seg || i === V.pts.length - 1) { this.pos.lerpVectors(a, b, seg > 0 ? Math.min(1, s / seg) : 1); break; }
      s -= seg;
    }
    this.vel.set(0, 0, 0);
    this.grounded = false;
    if (k >= 1) {
      this.vault = null;
      this.fallV = 0;
      if (V.drop) {   // out of the window: keep a little forward momentum and fall
        this.grounded = false;
        this.crouch = false;
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
        this.vel.set(fx * 1.6, 0, fz * 1.6);
        return;
      }
      this.grounded = true;
      if (V.kind !== 'ledge') this.crouch = !!V.endLow;
      g.audio.sfx('land', { volume: 0.5 });
      g.camShake(0.08);
    }
  }

  /** [5] pick the medicine that fits the current condition best and use it. */
  autoMed() {
    if (this.dead || this.med) return;
    const H = this.health, prof = this.game.profile;
    const have = (id) => findSupplyMed(prof, (d, it) => it.id === id, this.game);
    const blacked = H.injured;
    const limbPain = (H.blacked('legL') || H.blacked('legR') || H.blacked('armL') || H.blacked('armR')) && !(H.painkiller > 0);
    const damaged = H.total < H.max - 0.5;   // HP a medkit can still restore
    const plan = [];
    if (H.bleeding) plan.push(...(damaged ? ['m_kit', 'm_kit2', 'm_kit3', 'm_band', 'm_band2', 'm_band3'] : ['m_band', 'm_band2', 'm_band3', 'm_kit', 'm_kit2', 'm_kit3']));   // bleeding + hurt: medkit first (stops it and heals at once)
    if (damaged) plan.push('m_kit', 'm_kit2', 'm_kit3');               // then HP first (before painkillers / surgery)
    if (limbPain) plan.push('m_pain', 'm_pain2', 'm_pain3');                       // fast relief so you can move / aim
    if (blacked) plan.push('m_surg2', 'm_surg3', 'm_surg');             // restore destroyed parts (advanced kit first: also heals / stops bleeding)
    if (H.bleeding) plan.push('m_surg2', 'm_surg3');                     // last resort: the advanced kit also stops bleeding
    plan.push(...fxAutoPlan(this));                          // med-fx.js: sensory debuffs / last-resort cleanse
    if (!plan.length) { this.toast('治療の必要がない'); return; }
    for (const id of plan) {
      const f = have(id);
      if (f && this.useMed(f.item, f.grid)) return;
    }
    this.toast(noMedMsg(prof, (d, it) => plan.includes(it.id), this.game) || '今の状態に使える医薬品を持っていない', 'warn');
  }

  quickMed(ids) {
    const f = findSupplyMed(this.game.profile, (d, it) => ids.includes(it.id), this.game);
    if (!f) { this.toast(noMedMsg(this.game.profile, (d, it) => ids.includes(it.id), this.game) || '該当する医薬品を持っていない', 'warn'); return; }
    this.useMed(f.item, f.grid);
  }

  // -------------------------------------------------- weapons
  switchTo(slot) {
    if (slot === this.slot || (slot !== 'melee' && !this.game.profile.equip[slot]) || this.med) return;
    this.slot = slot;
    this.equipCurrent();
    this.game.audio.sfx('weapon_raise');
  }

  closeMedMenu() {
    if (this.medMenu?.open) this.game.hud?.radialHide();
    this.medMenu = null;
  }

  closeAmmoMenu() {
    if (this.ammoMenu?.open) this.game.hud?.radialHide();
    this.ammoMenu = null;
  }

  /** Ammo stack dragged onto the gun in hand (inventory, any bag): reload with the normal motion and time from that stack. */
  dragReload(ammo, grid) {
    if (!ammo || !(ammo.count > 0) || !grid) return false;
    this.closeAmmoMenu?.();
    this.startReload(ammo.id, { ammo, grid });
    return !!this.reload?.src;
  }
  /** Seconds a reload of gun `w` takes (same formula as startReload; tube shotguns: per shell × shells needed). */
  reloadTimeFor(w, ammoId) {
    const d = wstats(w);
    const shotgun = d.cls === 'shotgun' && !d.magFed;
    const k = (1 + this.health.armPenalty * 0.6) * masteryMult(this.game.profile, w.id, 'reload') * reloadMulOf(d);
    if (shotgun) return RELOAD_TIME.shotgun * k * Math.max(1, d.mag - (mustEmpty(w, ammoId, d.mag) ? 0 : (w.loaded || 0)));
    return (d.reloadTime || RELOAD_TIME[d.cls] || 2.5) * k;
  }
  /** Take up to n rounds from a dragged stack — if it was merged / moved, from the same round anywhere in the carried bags. */
  takeSrcAmmo(src, n) {
    if (n <= 0) return 0;
    const grids = [src.grid, ...this.game.profile.carryGrids()];
    let got = 0;
    for (const g of [...new Set(grids)]) {
      const stacks = g.items.includes(src.ammo) ? [src.ammo, ...g.items.filter((x) => x !== src.ammo && x.id === src.ammo.id)] : g.items.filter((x) => x.id === src.ammo.id);
      for (const a of stacks) {
        if (got >= n) break;
        const k = Math.min(a.count || 0, n - got);
        if (k <= 0) continue;
        a.count -= k; got += k;
        if (a.count <= 0) g.remove(a);
      }
      if (got >= n) break;
    }
    if (got && this.game.inv?.isOpen) this.game.inv.refresh();
    return got;
  }

  /** forced = ammo id picked in the radial menu (null = keep the loaded type). */
  startReload(forced = null, src = null) {
    const it = this.item; if (!it || this.reload || this.med) return;
    const d = wstats(it);
    if (d.cls === 'melee') return;
    const prof = this.game.profile;
    let types = src ? [src.ammo.id] : supplyAmmoTypes(prof, d.caliber, this.game);   // src: ammo stack dragged onto the gun (any bag)
    const wasEmpty = (it.loaded || 0) === 0;   // empty reload: bolt release / slide drop at the end (weapons.js)
    if (forced && !types.includes(forced)) forced = null;
    if (it.loaded >= d.mag && (!forced || !canLoad(it, forced, d.mag))) return;
    if (!types.length) { this.toast(noAmmoMsg(prof, d.caliber, this.game) || '対応する弾薬がない', 'warn'); this.game.audio.sfx('empty_click'); return; }
    const type = forced || (types.includes(it.ammoType) ? it.ammoType : types[0]);
    const swap = it.loaded > 0 && mustEmpty(it, type, d.mag), top = !swap && it.loaded > 0 && type !== it.ammoType;      // a full magazine is changed for one of the other kind; into any other the new rounds go on top of what is left (mag-mix.js)
    if (swap || top) this.toast(`${swap ? '弾種変更' : '上から装填'}：${ITEMS[type].short || ITEMS[type].name}`);
    if (swap) {
      // unload remaining rounds back to inventory
      const bags = prof.carryGrids().filter((gr) => gr !== prof.keys);   // never into the key pouch
      let lost = false;
      for (const r of takeTop(it, it.loaded)) for (const back of newStacks(r.id, r.n)) if (!bags.some((gr) => gr.autoAdd(back))) lost = true;
      if (lost) this.toast('弾を戻す空きがない（破棄）');
    }
    if (!it.loaded) it.ammoType = type;
    const shotgun = d.cls === 'shotgun' && !d.magFed;   // tube shotguns load shell-by-shell
    this.reload = { t: 0, dur: shotgun ? RELOAD_TIME.shotgun : (d.reloadTime || RELOAD_TIME[d.cls]) * (1 + this.health.armPenalty * 0.6), shotgun, type, sfx: 0, empty: wasEmpty, src };
    if (d.model === 'revolver') this.reload.rounds = Math.min(d.mag, (it.loaded || 0) + (src ? countAmmo(prof, type) : supplyAmmoCount(prof, type, this.game)));      // so many are seen in the speedloader (revolver-motion.js)
    this.reload.dur *= masteryMult(prof, it.id, 'reload') * reloadMulOf(d); masteryReload(this.game, it.id);   // 操作速度 (weapon-stats.js)   // weapon mastery (src/mastery.js)
    if (wasEmpty && !shotgun && d.model !== 'revolver') {   // 空リロード: the charging handle / slide / bolt gets its own beat after the mag is seated (reloadAnimK)
      const raw = d.reloadTime || RELOAD_TIME[d.cls] || 2.5;
      this.reload.base = this.reload.dur;
      this.reload.cock = (d.cls === 'pistol' ? EMPTY_COCK.pistol : EMPTY_COCK.rifle) * (this.reload.dur / raw);   // same speed multipliers as the reload itself
      this.reload.dur += this.reload.cock;
    }
    this.game.audio.sfx('reload_start');
  }

  /** 0..1 progress of the reload choreography (weapons.js reloadPose). An empty reload keeps the mag swap at its normal
   *  speed and stretches only the part after the mag is seated (0.64 →), where the gun is cocked. */
  reloadAnimK(R = this.reload) {
    if (!R) return -1;
    if (!R.cock) return Math.min(1, R.t / R.dur);
    const split = 0.64 * R.base;
    return R.t < split ? R.t / R.base : Math.min(1, 0.64 + (0.36 * (R.t - split)) / (0.36 * R.base + R.cock));
  }

  /** Current shot cone (radians) — also drawn by the HUD crosshair (hud.js). ADS = 0: rounds go where the sight points. */
  spreadNow(d = this.item && wstats(this.item), a = this.item && ITEMS[this.item.ammoType]) {
    if (!d || d.type !== 'weapon') return 0;
    const hs = Math.hypot(this.vel.x, this.vel.z), moving = hs > 0.5, mv = moveSpreadOf(d._wid);
    const ads = moving ? (mv - 1) * MOVE_ADS * Math.min(1, hs / 2.5) * this.adsK : 0;   // 覗いたまま歩くと少し散る
    return ((a && a.spread) || 1) * (lerp(hipCone(d), 0, this.adsK) * (1 - 0.55 * (this.tacK || 0)) * (moving ? mv : 1) + ads) *   // 腰撃ち精度 → ADS accuracy
      (this.crouch ? 0.8 : 1) * (1 + this.health.armPenalty * 0.8) * (this.grounded ? 1 : 3) * stanceAim(this).spread;
  }

  setForward() { this.forward.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }

  /** 反動を h 秒進めて視点に足す (recoil-core.js)。mouse: [縦, 横] このフレームにプレイヤーが動かした角度、frame: そのフレームの秒数。 */
  advanceRecoil(h, mouse = NO_MOUSE, frame = 0) {
    const R = this.aimKick, add = R.step(h, mouse, this.recoilG, this.recoilWait, frame), want = this.pitch + add[0];
    this.yaw += add[1];
    this.pitch = clamp(want, -1.45, 1.45);
    R.out[0] += this.pitch - want;      // 上下の限界で止まった分は、戻さない
    this.setForward();
  }

  /** age: このフレームの終わりから見て何秒前に撃ったか。fireCd は呼ぶ前の端数に足す（連射速度が FPS で変わらない）。 */
  fire(age = 0) {
    const g = this.game, it = this.item, d = wstats(it), a = ITEMS[it.ammoType];
    it.loaded--;
    tallyShot(g.raidStats, it.ammoType);
    this.fireCd += 60 / d.rpm;
    this.sinceShot = age;
    const spread = this.spreadNow(d, a);
    const pellets = a.pellets || 1;
    const f = this.forward;
    for (let i = 0; i < pellets; i++) {
      const s = spread + (pellets > 1 ? 0.024 : 0);   // pellet pattern: ~24 cm radius at 10 m
      const dir = f.clone();
      const ang = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * s;
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const up = new THREE.Vector3().crossVectors(right, f).normalize();
      dir.addScaledVector(right, Math.cos(ang) * r).addScaledVector(up, Math.sin(ang) * r).normalize();
      g.fireBullet(this.eye.clone(), dir, it.ammoType, this, d, i === 0);
    }
    const braced = d.bipod && !d.master && (this.crouch || this.prone) ? 0.75 : 1;   // bipod foregrip rests when crouched / prone（MASTER CUSTOM は 10% に含む）
    const recK = (a.recoil || 1) * skillMult(g.profile, 'recoil') * masteryMult(g.profile, it.id, 'recoil') * lerp(1, 0.8, this.adsK) * (1 - 0.1 * (this.tacK || 0)) * stanceRecoil(this) * (1 + this.health.armPenalty) * braced;
    const rec = d.recoil * recK;
    // 銃ごとの固定パターン: 大きさは銃の素の反動値、部品の効きは wstats の縦・横との比（コントロール: 縦反動 / 横反動）
    const mode = it.mode || d.modes[0], single = isSingleShot(d, g.wops ? g.wops.fireMode(mode) : mode);   // 今の射撃モードで決める
    const path = gunPath(d, ITEMS[d._wid], patternOf(d._wid), isSingleShot(d), single);
    const q = shotKick(path, this.aimKick.n, partMul(d, ITEMS[d._wid]), recK, Math.random);
    const kickP = q.p, kickY = -q.y;   // パターンは右が＋、yaw は左が＋
    const G = recoilOf(d);
    this.recoilWait = recoverDelay(G, d.rpm, single);
    this.recoilG = { ret: G.ret, omega: recoverOmega(G.omega * recoverMulOf(d), d.rpm, this.recoilWait, single && !isHandCycled(d)) };   // 重心安定性: recovery speed
    g.recoilLog?.push({ p: kickP, y: kickY, t: g.time - age, n: this.aimKick.n });   // 射撃場が配列を置いた時だけ記録する
    this.aimKick.shot([kickP, kickY], this.recoilG);      // 視点には advanceRecoil() が数フレームで乗せる
    this.lastKick = { p: kickP, y: kickY };   // test hook
    const vk = kickMulOf(d);   // 安定性: visual recoil (viewmodel kick + camera shake)
    g.vm.kick(Math.min(1.6, rec * 0.6 * vk), d.suppressed);
    g.audio.gunshot(d.sound || GUNSHOT_KIND[d.cls] || 'rifle', { suppressed: d.suppressed, gun: d._wid, muzzle: it.mods?.muzzle?.id ?? null, volume: a.subsonic || (d.suppressed && d.noiseMul !== 1) ? (a.subsonic ? 0.72 : 1) * (d.suppressed ? clamp(d.noiseMul, 0.45, 1.5) : 1) : undefined });   // subsonic rounds: quieter report
    g.camShake(0.05 * rec * vk);
    g.effects.ownShot?.(g.effects.gunPoint(g) || this.eye.clone().addScaledVector(f, 0.8), f, d);   // light on the surroundings, smoke at the muzzle
    // casing
    if ((d.cls !== 'shotgun' || d.magFed) && d.casing !== false && !d.modes.includes('bolt')) {
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const port = g.effects.gunPoint?.(g, 'eject'), cp = port || this.eye.clone().addScaledVector(right, 0.12).addScaledVector(f, 0.35); if (!port) cp.y -= d.ejectDown ? 0.2 : 0.12;
      if (d.ejectDown) g.effects.casing(cp, right.clone().multiplyScalar(rand(0.2, 0.5)).add(new THREE.Vector3(0, -rand(0.6, 1.2), 0)).addScaledVector(f, rand(0.1, 0.4)), d.caliber);   // bottom ejector (紅蜂): brass drops under the gun
      else g.effects.casing(cp, right.clone().multiplyScalar(rand(1.4, 3)).add(new THREE.Vector3(0, rand(1.3, 2.6), 0)).addScaledVector(f, rand(-1.4, 0.3)), d.caliber);
    }
    if (d.modes.includes('pump') || d.modes.includes('bolt')) this.pumpT = 0;
    g.onPlayerShot(this.eye, d.suppressed, d.suppressed ? d.noiseMul : 1);
    trackShot(g.profile);
    if (settle(it)) g.hud.weaponChanged(it);      // the last round on top is gone: the kind below it is next
  }

  // -------------------------------------------------- main update
  update(dt, input, controls) {
    const g = this.game;
    const H = this.health;
    if (this.dead) { if (this.ammoMenu) this.closeAmmoMenu(); return; }
    H.update(dt);
    if (H.dead && !this.dead && !this.downed && !goDown(this, null, H.killedPart, true)) { this.dead = true; g.onPlayerDeath(null, H.killedPart, true); return; }
    updateFX(this, dt);   // med-fx.js: buff/debuff timers, tremor, HUD status icons

    // ---- look
    const m = input.consumeMouse();
    const pitch0 = this.pitch, yaw0 = this.yaw;   // プレイヤーが自分で動かした分を、下で反動の戻りから差し引く
    if (this.ammoMenu?.open || this.medMenu?.open) {
      const A = this.ammoMenu?.open ? this.ammoMenu : this.medMenu;
      A.vx += m.dx; A.vy += m.dy;
      const len = Math.hypot(A.vx, A.vy);
      if (len > 90) { A.vx *= 90 / len; A.vy *= 90 / len; }
      if (len > 22) {
        const n = A.types.length, ang = (Math.atan2(A.vx, -A.vy) + Math.PI * 2) % (Math.PI * 2);   // 0 = up, clockwise
        const sel = Math.round(ang / (Math.PI * 2 / n)) % n;
        if (sel !== A.sel) { A.sel = sel; g.hud.radialSel(sel); g.audio.sfx('uiClick', { volume: 0.4 }); }
      }
    } else if (controls || (this.downed && g.controls)) {
      const it = this.item, d = it ? wstats(it) : null;
      const zoom = d ? lerp(1, Math.max(1, d.adsZoom), this.adsK) : 1;   // low-power variable optics never speed aim up
      const sens = g.settings.sens * 0.0021 / zoom, LM = lookMul(this.adsK, d?.adsZoom || 1, this.sinceShot < 0.15);   // settings.js: 腰だめ・ADS・倍率・射撃中・縦横の感度
      this.yaw -= m.dx * sens * LM.x;
      this.pitch -= m.dy * sens * LM.y;
    }
    this.sinceShot += dt;
    this.pitch = clamp(this.pitch, -1.45, 1.45);
    const mouse = [this.pitch - pitch0, this.yaw - yaw0];
    this.flinch = Math.max(0, this.flinch - dt * 2);

    // ---- stance
    updateStance(this, dt, input, controls);   // prone [Z] (stance.js) — consumes the presses it handles
    if (controls && input.pressed('crouch')) { this.crouch = !this.crouch; g.audio.sfx('cloth'); }
    const wantLean = leanInput(this, input, controls);   // hold / toggle lean, limited while prone
    this.leanK = damp(this.leanK, wantLean, 10, dt);
    const roof = !this.crouch && !this.vault && !this.prone && this.crouchK > 0.4 && g.phys.lowRoof(this.pos.x, this.pos.z, this.pos.y, 1.78); if (roof) this.crouch = true;      // no room to stand up here
    this.crouchK = damp(this.crouchK, this.crouch || this.vault?.low ? 1 : 0, this.vault ? 14 : 10, dt);

    // ---- movement
    const ax = controls ? input.axis() : { x: 0, y: 0 };
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const wish = new THREE.Vector3().addScaledVector(fwd, ax.y).addScaledVector(right, ax.x);
    if (wish.lengthSq() > 1) wish.normalize();
    const it = this.item, d = it ? wstats(it) : null;
    const legPen = H.legPenalty;
    const melee = d?.cls === 'melee';
    const ads = controls && input.down('ads') && !!d && !melee && !this.med && this.sprintK < 0.5 && !g.throwables?.busy && !stanceBusy(this);   // RMB = underhand while holding a throwable; no ADS while going prone / getting up
    // タクティカルスタンス (as in Delta Force): needs a laser on a long gun. [N] switches it on and off; while on, the gun is
    // held canted without any button — between hip fire and the sights. RMB still looks through the sights as always.
    const canTac = !!d?.laser && !melee && d.cls !== 'pistol';
    if (controls && d && !melee && input.pressed('tac')) {
      if (!this.tac && !canTac) this.toast('タクティカルスタンスは、レーザーを付けた長物の銃で使える');
      else { this.tac = !this.tac; this.toast(this.tac ? 'タクティカルスタンス：オン' : 'タクティカルスタンス：オフ'); g.audio.sfx('firemode'); }
    }
    const aim = ads;      // the eye behind the sights
    const tacOn = this.tac && canTac && !ads;
    let sprint = controls && input.down('sprint') && ax.y > 0 && !this.winded && legPen < 0.5 && !ads && !this.crouch && !this.med && !(input.down('fire') && it && it.loaded > 0);
    if (sprint && stanceNoSprint(this)) sprint = false;
    if (sprint && this.crouch) this.crouch = false;
    let speed = this.crouch ? 1.6 : sprint ? 5.7 : 3.4;
    if (controls && input.down('walk')) speed = Math.min(speed, 1.6);
    if (ads) speed *= d ? adsMoveMul(d) : 0.6;   // 操作速度: faster aimed walk
    else if (tacOn && !sprint) speed *= 0.92;
    if (ax.y < 0) speed *= 0.75;
    if (this.med) speed *= 0.5;
    if (inWater(this.pos.x, this.pos.y, this.pos.z)) speed *= 0.62;   // wading through the creek
    if (melee) speed *= sprint ? 1.3 : 1.2;   // knife out: noticeably faster (sprint 5.7 → 7.4 m/s)
    speed *= stanceSpeed(this);   // prone crawl / stance transition (stance.js)
    const bp = g.profile.equip.backpack;   // heavy frame packs also slow you down
    const hm = g.profile.equip.helmet;
    let armorSpeed = (this.armor ? (ITEMS[this.armor.id].speed || 0) : 0) + (bp ? (ITEMS[bp.id].speed || 0) : 0) + (hm ? (ITEMS[hm.id].speed || 0) : 0);
    if (armorSpeed < 0 && fxUnburdened(this)) armorSpeed = 0;   // 軽身 drug: gear penalties suppressed (med-fx.js)
    if (armorSpeed < 0) armorSpeed *= 1 - (this._gym ??= gymRelief(g.profile));   // トレーニング室 (base.js): gear penalties reduced
    speed *= (1 + armorSpeed) * (1 - legPen * 0.4) * (1 - (this.slowK || 0));
    const tv = wish.multiplyScalar(speed);
    const accel = this.grounded ? 12 : 2;
    this.vel.x = damp(this.vel.x, tv.x, accel, dt);
    this.vel.z = damp(this.vel.z, tv.z, accel, dt);
    // vault / mantle: Space in front of a ledge or a hole in a wall climbs over / through it
    this.vaultCheckT = (this.vaultCheckT || 0) - dt;
    if (!this.vault && this.vaultCheckT <= 0) { this.vaultCheckT = 0.15; this.vaultHint = this.planVault(); const W = this.wall; if (W && this.vaultHint && Math.hypot(this.pos.x - W.x, this.pos.z - W.z) < 0.5 && Math.cos(this.yaw - W.yaw) > 0.86) this.vaultHint = null; }      // looked at before: a wall is drawn there
    let climb = controls && input.pressed('jump') && !this.vault ? this.planVault() : null; if (climb && wayShut(g, climb)) { this.wall = { x: this.pos.x, z: this.pos.z, yaw: this.yaw }; this.vaultHint = climb = null; }      // the boxes leave a gap where a wall is drawn (vault-sight.js)
    if (climb) this.startVault(this.vaultHint = climb);
    else if (controls && input.pressed('jump') && this.grounded && !this.crouch && !this.vault) {
      // jumping is always possible; it just costs stamina when there is some
      this.vel.y = 4.3; this.stamina = Math.max(0, this.stamina - 4); this.staminaDelay = 1; g.audio.sfx('jump');
    }
    if (this.vault) this.updateVault(dt);
    else {
      this.vel.y -= (g.world.gravityAt?.(this.pos) ?? 13) * dt;   // maps with low gravity (宇宙基地)
      const wasGrounded = this.grounded;
      const height = stanceHeight(this, lerp(1.78, 1.25, this.crouchK));
      const res = g.phys.moveCharacter(this.pos, this.vel, dt, this.radius, height);
      this.grounded = res.grounded;
      if (this.grounded && !wasGrounded && this.fallV < -5) { g.audio.sfx('land'); g.camShake(0.15); if (this.fallV < -9) H.damage(Math.random() < 0.5 ? 'legL' : 'legR', (-this.fallV - 9) * 12); }
      this.fallV = this.vel.y;
    }

    // stamina — 使い切ると息切れ: 走れない間に回復し、WINDED まで戻ればキーを押したままでまた走れる
    if (this.stamina <= 1) this.winded = true; else if (this.stamina >= WINDED) this.winded = false;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (!this.grounded && !this.vault) { /* in the air (long jumps in low gravity): the legs do no work, nothing is spent and nothing comes back */ }
    else if (sprint && hs > 3) { this.stamina = Math.max(0, this.stamina - 4.3 * skillMult(g.profile, 'stamina') * fxMul(this, 'drain') * dt); this.staminaDelay = 1.0; } // ~3x endurance (drain 4.3/s); fxMul = stimulant / fatigue (med-fx.js)
    else { this.staminaDelay -= dt; if (this.staminaDelay <= 0) this.stamina = Math.min(100, this.stamina + 11 * fxMul(this, 'regen') * dt); }
    if (this.stamina < 5) { this.breathCd -= dt; if (this.breathCd <= 0) { g.audio.sfx('breath'); this.breathCd = 2.2; } }
    this.sprintK = damp(this.sprintK, sprint && hs > 3 ? 1 : 0, 8, dt);
    if (sprint && hs > 3) this.sprintOutT = d && !melee ? sprintFireDelay(d) : 0;   // 操作速度: sprint-to-fire delay
    else this.sprintOutT = Math.max(0, (this.sprintOutT || 0) - dt);
    // ergonomics: higher ergo = faster to aim down sights
    const ergoK = ergoOf(d) * masteryMult(g.profile, it?.id, 'ads');   // + weapon mastery
    this.adsK = damp(this.adsK, aim ? 1 : 0, 12 * ergoK, dt);
    this.tacK = damp(this.tacK, tacOn && !sprint && !this.reload && !this.med ? 1 : 0, 18, dt);   // quick, and the same for every gun (操作速度 has no say)
    updateScopeZoom(this, aim, dt, controls);
    if (ads !== !!this._adsWas) { this._adsWas = ads; if (d && it) g.audio.sfx('ads_in', { volume: ads ? 1 : 0.6, pitch: ads ? 1 : 0.92 }); }   // sling and sleeve
    this.updateSway(dt, aim, hs, melee ? null : d, input, controls);   // 安定性: aim sway / hold breath (moves the real point of aim)
    if (controls && input.pressed('light')) {
      if (d?.light) { this.lightOn = !this.lightOn; g.audio.sfx('uiClick'); }
      else this.toast('ライトが付いていない');
    }

    // footsteps / noise
    if (this.grounded && hs > 0.6) {
      this.stepAcc += hs * dt;
      const stride = sprint ? 2.4 : this.crouch ? 1.4 : 1.9;
      if (this.stepAcc > stride) {
        this.stepAcc = 0;
        const surf = this.surface();
        const vol = (this.crouch ? 0.2 : sprint ? 1 : 0.55) * stanceNoise(this);
        g.audio.sfx('footstep_' + surf, { volume: vol, pitch: rand(0.9, 1.1) });
        g.onNoise(this.pos, (this.crouch ? 3 : sprint ? 18 : (input.down('walk') ? 3 : 8)) * skillMult(g.profile, 'noise') * stanceNoise(this));
      }
    }

    // ---- eye / camera
    const targetEye = stanceEye(this, lerp(1.62, 1.08, this.crouchK));   // prone 0.35 m (stance.js)
    this.eyeY = damp(this.eyeY, targetEye, 12, dt);
    const leanOff = this.leanK * 0.38;
    // limit lean against walls
    const side = right.clone().multiplyScalar(Math.sign(leanOff));
    const eyeBase = new THREE.Vector3(this.pos.x, this.pos.y + this.eyeY, this.pos.z);
    const leanDist = clampLean(this, eyeBase, side, Math.abs(leanOff));   // head / eye / shoulder rays (stance.js)
    this.leanShift = leanDist * Math.sign(leanOff);   // → hitPos (bots hit the peeking body)
    this.eye.copy(eyeBase).addScaledVector(side, leanDist);
    this.eye.y -= leanDist * 0.12;
    this.camRoll = -this.leanK * 0.16 * (Math.abs(leanOff) > 0.01 ? 0.35 + 0.65 * leanDist / Math.abs(leanOff) : 1) + stanceRoll(this);   // less roll when a wall stops the lean
    this.setForward();

    // ---- weapon logic
    const ready = this.fireCd <= 0;      // このフレームの前から撃てる状態だった
    this.fireCd -= dt;
    let done = 0;                        // このフレームのうち、反動を進め終えた秒数
    let held = false;
    if (this.switchT > 0) this.switchT -= dt;
    if (controls) {
      if (input.pressed('primary')) this.switchTo('primary');
      if (input.pressed('secondary')) this.switchTo('secondary');
      if (input.pressed('melee')) this.switchTo('melee');
      if (input.pressed('med1')) this.quickMed(['m_band', 'm_band2', 'm_band3', 'm_kit', 'm_kit2', 'm_kit3']);
      if (input.pressed('med2') && !this.med && !this.medMenu) this.medMenu = { t: 0, open: false, types: [], sel: 0, vx: 0, vy: 0 };   // tap = auto heal, hold = med wheel
      if (input.pressed('med3')) this.quickMed(['m_surg2', 'm_surg3', 'm_surg']);
      if (input.pressed('med4')) this.quickMed(['m_pain', 'm_pain2', 'm_pain3']);
      if (input.pressed('med5')) quickStim(this);      // [8] stamina drug (med-fx.js)
      if (input.pressed('med6')) quickCleanse(this);   // [9] debuff clearing drug
    }
    // [5] med wheel: tap = auto heal, hold 0.25 s = pick a med with the mouse, release to use
    if (this.medMenu) {
      const M = this.medMenu;
      if (!controls || this.med || this.dead) this.closeMedMenu();
      else if (input.down('med2')) {
        M.t += dt;
        if (!M.open && M.t > 0.25) {
          const tally = new Map();
          for (const gr of supplyGrids(g.profile, g)) for (const x of gr.items) {
            const dd = ITEMS[x.id];
            if (dd?.type === 'med') tally.set(x.id, (tally.get(x.id) || 0) + (dd.uses > 1 ? Math.round(x.uses ?? dd.uses) : 1));
          }
          if (!tally.size) { this.toast(noMedMsg(g.profile, (dd) => dd.type === 'med', g) || 'リグ・ポケットに医薬品がない', 'warn'); this.closeMedMenu(); }
          else {
            M.types = [...tally.keys()]; M.open = true;
            g.hud.radialShow(M.types.map((id) => ({ id, n: tally.get(id) })), 0, null, 'med', bindKey('med2'));
            g.audio.sfx('uiClick', { volume: 0.5 });
          }
        }
      } else {
        const pick = M.open ? M.types[M.sel] : null;
        this.closeMedMenu();
        if (pick) { const f = findSupplyMed(g.profile, (dd, x) => x.id === pick, g); if (f) this.useMed(f.item, f.grid); }
        else this.autoMed();
      }
    }
    if (melee) this.updateMelee(dt, input, controls);
    else if (it && d) {
      if (controls && input.pressed('mode') && d.modes.length > 1) {
        const i = d.modes.indexOf(it.mode || d.modes[0]);
        it.mode = d.modes[(i + 1) % d.modes.length]; g.wops?.clampMode(it);   // 特殊作戦: 単発のみ
        g.audio.sfx('firemode');
        this.toast(it.mode === 'auto' ? '射撃モード：フルオート' : '射撃モード：セミオート');
        g.hud.weaponChanged(it);
      }
      if (controls && input.pressed('reload') && !this.reload && !this.med && !this.ammoMenu) {
        const types = supplyAmmoTypes(g.profile, d.caliber, g);
        // the wheel comes up whenever there is a choice: also with one kind in the bag while another is in the gun (gold loaded, purple carried)
        if (it.loaded > 0 && types.length && !types.includes(it.ammoType)) types.unshift(it.ammoType);
        if (types.length >= 2) this.ammoMenu = { t: 0, open: false, types, vx: 0, vy: 0, sel: Math.max(0, types.indexOf(it.ammoType)) };
        else this.startReload();
      }
      if (this.ammoMenu) {
        const A = this.ammoMenu;
        if (!controls || this.reload || this.med) this.closeAmmoMenu();
        else if (input.down('reload')) {
          A.t += dt;
          if (!A.open && A.t > 0.2) {
            A.open = true;
            g.hud.radialShow(A.types.map((id) => ({ id, n: supplyAmmoCount(g.profile, id, g) })), A.sel, it.ammoType);
            g.audio.sfx('uiClick', { volume: 0.5 });
          }
        } else {
          const pick = A.open ? A.types[A.sel] : null;
          this.closeAmmoMenu();
          // the kind that is in the gun, with none of it left in the bag, was chosen: leave the gun as it is
          if (!(pick && pick === it.ammoType && !supplyAmmoCount(g.profile, pick, g))) this.startReload(pick);
        }
      }
      // reload progress
      if (this.reload) {
        const R = this.reload;
        R.t += dt * (R.live && controls && (input.down('fire') || input.down('ads')) ? 4 : 1);      // rounds are in and somebody is in a hurry: the hand comes back quickly
        if (R.shotgun) {
          R.phase = R.t / R.dur;
          if (R.t >= R.dur) {
            const n = R.src ? this.takeSrcAmmo(R.src, 1) : takeSupplyAmmo(g.profile, R.type, 1, g);
            if (n > 0) { const k0 = it.ammoType; addRounds(it, R.type, 1); if (k0 !== it.ammoType || it.under) g.hud.weaponChanged(it); g.audio.sfx('shell_insert', { pitch: rand(0.95, 1.05) }); }
            R.t = 0;
            if (n === 0 || it.loaded >= d.mag) { this.reload = null; this.pumpT = 0; }
          }
          if (controls && input.pressed('fire') && it.loaded > 0) { this.reload = null; }
        } else {
          const k = this.reloadAnimK(R), pistol = d.cls === 'pistol';
          if (R.sfx === 0 && k > 0.2) { R.sfx = 1; g.audio.sfx('mag_out'); }
          if (R.sfx === 1 && k > 0.62) {      // the magazine sits: from this moment its rounds are in the gun, whatever comes next (weapon change, medicine …)
            R.sfx = 2; g.audio.sfx('mag_in'); R.done = true;
            addRounds(it, R.type, R.src ? this.takeSrcAmmo(R.src, d.mag - it.loaded) : takeSupplyAmmo(g.profile, R.type, d.mag - it.loaded, g)); g.hud.weaponChanged(it);
          }
          if (R.done && !R.live && (k > 0.88 || (!R.cock && d.model !== 'revolver'))) R.live = true;      // a round in the chamber: it can fire at once; an empty gun has to be cocked first, a revolver closed
          if (R.sfx === 2) {
            if (R.cock && d.modes.includes('bolt')) { if (k > (g.vm.hold?.ball ? 0.757 : 0.7)) { R.sfx = 4; g.audio.sfx('bolt'); } }   // bolt action: work the bolt (weapons.js)
            else if (R.cock) { if (k > (pistol ? 0.76 : 0.78)) { R.sfx = 3; if (!g.vm.hold?.tap) g.audio.sfx('charge_pull', { pitch: pistol ? 1.3 : 1 }); } }   // コッキング: pull the handle / slide back
            else if (k > (g.vm.hold?.lid ? 0.79 : 0.85)) { R.sfx = 4; if (pistol) g.audio.sfx('reload_end'); else if (g.vm.hold?.lid) g.audio.sfx('reload_end', { volume: 0.4 }); }      // (belt guns: the feed cover clicks shut)
          }
          if (R.sfx === 3 && k > 0.85) { R.sfx = 4; g.audio.sfx('charge_release', { pitch: pistol ? 1.25 : 1 }); }   // let it fly: the bolt slams home
          if (R.t >= R.dur) {
            if (!R.done) { addRounds(it, R.type, R.src ? this.takeSrcAmmo(R.src, d.mag - it.loaded) : takeSupplyAmmo(g.profile, R.type, d.mag - it.loaded, g)); g.hud.weaponChanged(it); }
            this.reload = null;
          }
        }
      }
      // pump
      if (this.pumpT >= 0) {
        if (this.pumpT === 0) {
          const bolt = d.modes.includes('bolt');
          setTimeout(() => g.audio.sfx(bolt ? 'bolt' : 'pump'), bolt ? (g.vm?.hold?.ball ? 255 : 180) : 120);
        }
        const p0 = this.pumpT; this.pumpT += dt / (d.modes.includes('bolt') ? d.cycle || 1 : 0.6);
        // a bolt action throws the spent case out when the bolt comes to its stop: out of the port, up, to the right and a little back
        if (d.modes.includes('bolt') && d.casing !== false && p0 < (g.vm?.hold?.ball ? 0.505 : 0.47) && this.pumpT >= (g.vm?.hold?.ball ? 0.505 : 0.47) && !this.dead) {
          const r = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), port = g.effects.gunPoint?.(g, 'eject'), cp = port || this.eye.clone().addScaledVector(r, 0.12).addScaledVector(this.forward, 0.3); if (!port) cp.y -= 0.1;
          const over = !!g.vm?.hold?.ball, aim = this.adsK > 0.5, o = g.effects.casing(cp, r.multiplyScalar(rand(1.7, 2.1) * (aim ? 1.6 : 1)).add(new THREE.Vector3(0, over && !aim ? rand(2.35, 2.6) : rand(1.05, 1.3), 0)).addScaledVector(this.forward, aim ? rand(0.3, 0.6) : rand(-0.25, 0.0)), d.caliber);      // (a hand on a ball stands right beside the port: the case goes over it)
          if (over) o.w = rand(30, 42); if (aim) o.hide = 0.11;      // aiming, it would pass a hand's breadth from the eye, as big as the sun: it is seen from an arm's length on
        }
        if (this.pumpT >= 1) this.pumpT = -1;
      }
      // fire
      const mode = g.wops ? g.wops.fireMode(it.mode || d.modes[0]) : (it.mode || d.modes[0]);
      const canFire = (!this.reload || this.reload.live) && !this.med && !this.vault && !stanceBusy(this) && !this.ammoMenu?.open && this.switchT <= 0 && this.sprintK < 0.3 && !(this.sprintOutT > 0) && this.pumpT < 0 && this.fireCd <= 1e-9 && controls && !g.throwables?.busy;
      const trigger = mode === 'auto' ? (input.down('fire') || input.pressed('fire')) : input.pressed('fire');
      held = controls && mode === 'auto' && input.down('fire');
      if (trigger && canFire) {
        if (it.loaded > 0) {
          // 引きっぱなしで間隔がフレームの途中に明けた時は、その時刻に撃つ。引き直した時は今撃つ（貯めない）
          if (!(held && this.trigHeld && !ready)) this.fireCd = 0;
          for (let n = 0; n < 8 && this.fireCd <= 1e-9 && it.loaded > 0 && this.pumpT < 0; n++) {
            const age = clamp(-this.fireCd, 0, dt - done);
            this.advanceRecoil(dt - done - age); done = dt - age;      // 発射の時刻まで反動を進めてから撃つ
            this.fire(age);
            if (!held) break;
          }
        } else if (input.pressed('fire')) { g.audio.sfx('empty_click'); this.fireCd = 0.25; this.toast('弾切れ — [R] でリロード'); }
      }
    }

    this.trigHeld = held;
    this.advanceRecoil(dt - done, mouse, dt);

    // ---- meds
    if (this.med) {
      this.med.t += dt;
      if (controls && this.med.t > 0.12 && input.pressed('ads')) {   // right-click cancels healing (nothing is used up)
        this.med = null;
        g.hud.progT = null;
        this.toast('治療をキャンセルした');
      } else if (!this.medGrid()) {   // dropped / put into a container half way: it is not in hand any more
        this.med = null;
        g.hud.progT = null;
        this.toast('使っている物を手放したので中止した', 'warn');
      } else if (this.med.t >= this.med.dur) this.finishMed();
    }

    // ---- viewmodel
    const inspect = updateInspect(this, dt, input, controls, { ads, sprint });   // [V] weapon inspect (inspect.js)
    g.vm.update({
      dt, t: g.time, ads: this.adsK > 0.01 ? (aim ? 1 : 0) : 0, tac: inspect >= 0 ? 0 : this.tacK, sprint: this.sprintK * (this.reload || this.med || inspect >= 0 ? 0.15 : 1), move: clamp(hs / 3.4, 0, 1.6),
      mdx: m.dx, mdy: m.dy, inertia: this.item ? this._inertia(this.item) : 1, reload: this.reload ? this.reloadAnimK() : -1, reloadPhase: this.reload?.phase, reloadEmpty: !!this.reload?.empty, reloadRounds: this.reload?.rounds, med: this.med ? { t: this.med.t, dur: this.med.dur, id: this.med.item.id, left: this.med.item.uses, of: this.med.d.uses, kind: MED_HOLD[this.med.item.id] || medKind(this.med.item.id) || (this.med.d.sfx === 'gel' || this.med.d.sfx === 'nasal' ? 'face' : this.med.d.fx ? 'stim' : 'pain') } : null, magEmpty: !!(this.item && (this.item.loaded || 0) === 0),
      swing: this.swing ? this.swing.t / this.swing.dur : -1, heavy: this.swing?.heavy, combo: this.swing?.combo || 0, round: this.swing?.round || 0,
      pump: this.pumpT, switching: this.switchT > 0.2 || this.vault ? 1 : 0, lean: this.leanK, grounded: this.grounded, inspect, stance: stanceVM(this, hs),
    });
  }

  // -------------------------------------------------- aim sway (安定性)
  /**
   * ADS sway: slow figure-8 (bigger on scopes / low stamina / moving), movement wobble, Shift hold-breath
   * with an exhale wobble. Applied as a per-frame delta to yaw / pitch so the camera and bullets move together
   * and the player can counter it with the mouse.
   */
  /** 重心安定性: viewmodel look-inertia { k, back } of the held weapon (re-read twice a second, mods can change). */
  _inertia(it) {
    const c = this._inC || (this._inC = { it: null, t: 0, v: { k: 1, back: 8 } });
    const now = performance.now();
    if (c.it !== it || now - c.t > 500) { const d = wstats(it); c.it = it; c.t = now; c.v.k = lookInertiaOf(d); c.v.back = lookReturnOf(d); }
    return c.v;
  }

  updateSway(dt, ads, hs, d, input, controls) {
    const S = this.sway || (this.sway = { t: Math.random() * 20, x: 0, y: 0, hold: 0, holdT: 0, exhale: 0, lock: false, bob: 0, holding: false });
    const g = this.game;
    const want = !!(controls && ads && d && input.down('sprint') && this.stamina > 5 && !S.lock && this.adsK > 0.5);
    if (want) {
      if (!S.holding) { S.holding = true; S.holdT = 0; g.audio.sfx('breath', { volume: 0.35, pitch: 1.15 }); }
      S.holdT += dt;
      if (this.grounded) { this.stamina = Math.max(0, this.stamina - 6 * dt); this.staminaDelay = 1; }
      if (S.holdT >= breathHoldOf(d) || this.stamina <= 5) { S.lock = true; S.holding = false; S.exhale = 1; g.audio.sfx('breath', { volume: 0.6 }); }
    } else {
      if (S.holding) { S.holding = false; S.exhale = Math.max(S.exhale, 0.45); }
      if (!(controls && input.down('sprint'))) S.lock = false;   // release Shift to breathe again
    }
    S.hold = damp(S.hold, S.holding ? 1 : 0, 7, dt);
    S.exhale = Math.max(0, S.exhale - dt / 0.9);
    S.t += dt;
    let tx = 0, ty = 0;
    if (d) {
      const stam = 1 - this.stamina / 100, mv = clamp(hs / 3.4, 0, 1.5);
      const braced = d.bipod && (this.crouch || this.prone) ? 0.45 : 1;
      let A = 0.0032 * swayMulOf(d) * (d.scope ? 1.35 : 1) * (1 + 1.6 * stam * stam) * (1 + 1.2 * mv) * (1 + this.health.armPenalty) * stanceAim(this).spread * (this.crouch ? 0.85 : 1) * braced;
      A *= lerp(1, 0.15, S.hold) * (1 + 1.6 * S.exhale);
      const w = 1.05;
      tx = Math.sin(S.t * w) * A + Math.sin(S.t * 2.9 + 1.3) * A * 0.12;
      ty = Math.sin(S.t * w * 2) * A * 0.5 + Math.sin(S.t * 3.7) * A * 0.1;
      if (S.exhale > 0) { tx += Math.sin(S.t * 13) * A * 0.25 * S.exhale; ty += Math.sin(S.t * 17 + 2) * A * 0.3 * S.exhale; }
      if (hs > 0.3 && this.grounded) {   // walking wobble
        S.bob += dt * (5 + hs * 0.8);
        const mA = 0.004 * swayMulOf(d) * mv * braced;
        tx += Math.sin(S.bob) * mA; ty += (Math.abs(Math.cos(S.bob)) - 0.5) * mA * 0.7;
      }
      tx *= this.adsK; ty *= this.adsK;
    }
    this.yaw += tx - S.x; this.pitch += ty - S.y;
    S.x = tx; S.y = ty;
  }

  // -------------------------------------------------- melee (knife)
  updateMelee(dt, input, controls) {
    const g = this.game;
    if (this.swing) {
      const S = this.swing;
      S.t += dt;
      if (!S.whoosh && S.t >= S.hitAt - 0.085) {   // the whoosh peaks as the blade comes through, however long the wind-up
        S.whoosh = true; const md = this.meleeDef, k = 1 / (md.spd || 1), weight = clamp(1.15 - (1 - 1 / k) * 0.9, 0.7, 1.3);      // slower, heavier blades swing with a lower whoosh
        g.audio.sfx('knife_swing', { pitch: (S.heavy ? 0.8 : rand(0.95, 1.15)) * Math.min(1.15, weight), volume: S.heavy ? 0.9 : 0.7 });
      }
      // the picture runs a little behind the clock after a hit (melee-motion.js), so these wait for what is on the screen
      const seen = g.vm.melee?.seen >= 0 ? g.vm.melee.seen : S.t / S.dur;
      if (S.thud && S.t >= S.thud * S.dur && seen >= S.thud) { this.meleeSlam(S); S.thud = 0; }   // hammer: down through the target into the floor
      if (S.rip && S.t >= S.rip * S.dur && seen >= S.rip) {   // hot blade torn out of what it has melted into
        S.rip = 0; g.audio.sfx('knife_swing', { pitch: 0.72, volume: 0.8 }); if (S.at) meleeImpactFX(g.effects, S.at, this.forward, 'hotblade', false);
      }
      if (!S.done && S.t >= S.hitAt) { S.done = true; this.meleeHit(S.heavy); }
      if (S.t >= S.dur) { if (!S.heavy) this.lastLight = { end: g.time, combo: S.combo || 0, round: S.round || 0 }; this.swing = null; }
      return;
    }
    if (!controls || this.med || this.switchT > 0 || g.throwables?.busy) return;
    const light = input.pressed('fire') || (input.down('fire') && this.fireCd <= 0);
    const heavy = input.pressed('ads');
    if (light || heavy) {   // melee costs no stamina (SP)
      const md = this.meleeDef, k = 1 / (md.spd || 1);
      // light combo: 1st slash → 2nd backhand → 3rd thrust (chained within 0.45 s of the previous light hit)
      // karambit: a 4th step — a rising uppercut stab from below
      const steps = md.model === 'karambit' ? 4 : 3;
      const combo = !heavy && this.lastLight && g.time - this.lastLight.end < 0.45 ? (this.lastLight.combo + 1) % steps : 0;
      const round = heavy || !this.lastLight || g.time - this.lastLight.end >= 0.45 ? 0 : (this.lastLight.round || 0) + (combo ? 0 : 1);   // times round the combo: varies the opener (look only)
      const set = motionSet(md.motion || md.model), clip = heavy ? set.heavy : set.light[combo % set.light.length], dur = (heavy ? 0.95 : combo >= 2 ? 0.56 : 0.5) * k * (clip.len || 1);      // len, k, dmg: a blow with a clock of its own (melee-blows.js)
      const hitAt = clip.k ? clip.k * dur : (heavy ? (md.chop ? 0.56 : 0.5) : combo >= 2 ? 0.2 : 0.17) * k;
      this.swing = heavy ? { t: 0, dur, hitAt, heavy: true } : { t: 0, dur, hitAt, heavy: false, combo, round, dmg: clip.dmg || 1 };
      if (heavy) this.lastLight = null;
      this.fireCd = 0.15 * k;
      this.swing.thud = clip.thud || 0; this.swing.slam = clip.slam || 0; this.swing.rip = clip.rip || 0;
    }
  }

  /** The hammer's head reaches the ground in front of the feet: dust, noise, a jolt. */
  meleeSlam(S) {
    const g = this.game, eye = this.eye, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), far = S.slam ? 2.0 : 1.6, wall = g.phys.raycast(eye.x, eye.y - 0.9, eye.z, fx, 0, fz, far + 0.2), d = Math.max(0.5, Math.min(far, wall ? wall.t - 0.15 : 9));      // where the head is seen to land
    const x = eye.x + fx * d, z = eye.z + fz * d, hit = g.phys.raycast(x, eye.y - 0.4, z, 0, -1, 0, 2.6), power = S.slam ? 1 : 0.45, mat = hit?.box?.mat || this.surface();
    if (hit) { if (g.effects.slam) g.effects.slam(x, eye.y - 0.4 - hit.t, z, power); else { g.effects.impact(hit, x, eye.y - 0.4, z, 0, -1, 0, mat, false); groundSlamFX(g.effects, x, eye.y - 0.4 - hit.t, z, power, mat); } }
    g.camShake(S.slam ? 0.26 : 0.12); g.audio.sfx('impact_' + (mat === 'metal' ? 'metal' : 'concrete'), { pitch: S.slam ? 0.42 : 0.5, volume: S.slam ? 0.95 : 0.5 });
  }

  meleeHit(heavy) {
    const g = this.game, eye = this.eye, f = this.forward;
    const md = this.meleeDef;
    const range = (heavy ? 2.2 : 1.9) + (md.reach || 0);
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const up = new THREE.Vector3().crossVectors(right, f).normalize();
    const wall = g.phys.raycast(eye.x, eye.y, eye.z, f.x, f.y, f.z, range);
    let best = null;
    g.glass?.hitSegment(eye, f, wall ? wall.t : range, true);   // a swing breaks a window pane in front (src/glass.js)
    // a small fan of rays makes the knife forgiving to aim
    const offs = heavy ? [[0, 0], [0.06, 0], [-0.06, 0], [0, -0.08]] : [[0, 0], [0.14, 0], [-0.14, 0], [0.07, -0.08], [-0.07, -0.08], [0, -0.16]];
    for (const [ox, oy] of offs) {
      const dir = f.clone().addScaledVector(right, ox).addScaledVector(up, oy).normalize();
      const w = g.phys.raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, range);
      const maxT = w ? w.t : range;
      for (const b of g.bots.bots) {
        if (!b.alive || Math.abs(b.pos.x - eye.x) > range + 1 || Math.abs(b.pos.z - eye.z) > range + 1) continue;
        const h = rayBot(b, eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, maxT);   // visible model (src/bot-hit.js)
        if (!h) continue;
        const c = { ...h, bot: b, dir, center: ox === 0 && oy === 0 };
        // pick: a head hit by any ray > the centre ray's hit > the nearest (the thorax sphere sticks out further than the head, so "nearest" alone never chose the head)
        const score = (x) => (x.part === 'head' ? 0 : x.center ? 1 : 2) * 10 + x.t;
        if (!best || score(c) < score(best)) best = c;
      }
    }
    if (best) {
      const b = best.bot;
      // stealth bonus: target not engaged with us (unaware) or struck from behind
      const toMe = Math.atan2(this.pos.x - b.pos.x, this.pos.z - b.pos.z);
      const behind = Math.abs(((toMe - b.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > 2.2;
      const unaware = b.target !== this || (b.state !== 'combat' && b.state !== 'cover');
      const mult = (this.swing?.dmg || 1) * (unaware ? (md.sneak || 2.6) : behind ? 1.6 : 1) * (!heavy && this.swing?.combo >= 2 ? 1.25 : 1) * skillMult(g.profile, 'meleeDmg') * (unaware || behind ? skillMult(g.profile, 'sneakDmg') : 1);
      const [dmg, pen] = (heavy ? md.stab : md.slash) || (heavy ? [70, 16] : [38, 10]);
      const res = resolveHit({ dmg, pen, bleed: md.bleed }, best.part, b.armor, b.helmet, mult);
      if (best.part === 'head') { res.dmg = b.K?.boss ? res.dmg * 3 : 9999; res.penetrated = true; res.protectedBy = null; }   // knife to the head: one-hit kill (bosses take ×3)
      const p = eye.clone().addScaledVector(best.dir, best.t);
      if (this.swing) this.swing.at = p.clone();
      if (res.protectedBy && !res.penetrated) { g.effects.armorSpark(p); g.audio.sfx('impact_armor', { pos: p }); }
      else {
        const st = this.swing && g.vm.melee?.stroke?.({ heavy, combo: this.swing.combo, round: this.swing.round }), out = best.dir.clone(); if (st) out.addScaledVector(right, st[0] * (Math.hypot(...st) > 0.5 ? 2.4 : 0.8)).addScaledVector(up, st[1] * (Math.hypot(...st) > 0.5 ? 2.4 : 0.8)).normalize();      // a cut flings it along the stroke, a thrust or a hammer straight on
        const at = g.vm.melee?.bite?.({ heavy, combo: this.swing?.combo, round: this.swing?.round }), w = p.clone(); if (at) { w.set(at[0], at[1], 0.5).unproject(g.camera).sub(eye).normalize().multiplyScalar(best.t).add(eye).sub(p).clampLength(0, 0.26).add(p); }      // where the blade is seen to go in
        const blunt = md.model === 'sledge'; g.effects.blood(w, out, blunt ? 0.6 : (heavy ? 1.6 : 1.1) * (md.chop ? 1.25 : 1), st && Math.hypot(...st) > 0.5 ? -0.8 : 1); g.audio.sfx('knife_hit', { pos: p, pitch: md.chop ? 0.75 : 1 }); }
      { const sh = rarityOf(md) >= 3 ? meleeImpactFX(g.effects, p, best.dir, meleeFxKey(md), heavy) : 0; if (sh) g.camShake(sh); }   // signature impact (melee-fx.js)
      b.hurt(best.part, res, this.pos, this);
      trackMeleeHit(g.profile, unaware || behind);
      g.hud.hitMarker?.(res.penetrated);
      if (unaware && !b.alive) g.hud.toast(heavy ? (md.chop ? '暗殺 — 叩き割り' : '暗殺 — 背後からの刺突') : '暗殺', 'good');
      g.vm.meleeContact(res.protectedBy && !res.penetrated ? 'armor' : 'flesh', heavy);
      g.onNoise(this.pos, 7);
    } else if (wall) {
      g.effects.impact(wall, eye.x, eye.y, eye.z, f.x, f.y, f.z, wall.box.mat, !!md.chop);      // (axe and hammer: the full blow)
      if (!md.chop) g.audio.sfx('knife_wall', { pos: eye.clone().addScaledVector(f, wall.t), mat: wall.box.terrain ? 'dirt' : wall.box.mat, volume: heavy ? 1 : 0.8 });
      { const wp = eye.clone().addScaledVector(f, wall.t); const sh = rarityOf(md) >= 3 ? meleeImpactFX(g.effects, wp, f, meleeFxKey(md), heavy) : 0; if (sh) g.camShake(sh * 0.6); }
      g.vm.meleeContact('wall', heavy);
      g.camShake(0.08);
      g.onNoise(this.pos, 6);
    }
  }

  surface() { return this.game.audio.surfaceAt(this.pos); }   // floor material per map (audio-scene.js)
}
