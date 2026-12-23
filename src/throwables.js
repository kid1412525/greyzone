// ============================================================
// GREYZONE — throwables: frag grenade / smoke / flashbang / throwing knives.
// [G] hold = pull the pin & aim (predicted arc), release = throw; right mouse while holding = underhand lob.
// [H] = cycle the selected throwable. Knives left in the world are picked back up with [F].
// Owns: projectile physics (bounces against phys boxes + terrain), explosion / flash / smoke logic & VFX,
// first-person throw arm, HUD (selected item, cook timer, live-grenade danger markers, flash white-out),
// bot reactions (flee live grenades, flashbang blindness, rare bot grenade throws at a player hiding in cover).
// Hooks: main.js (construct / update / clear / F-prompt), player.js (no fire / ADS while throwing),
// bots.js (smokeBlocksLOS in perceive, blindness, botOverride movement hook).
// ============================================================
import { rayBot } from './bot-hit.js';
import { corpseStow } from './corpse-loot.js';
import * as THREE from 'three';
import { ITEMS } from './items.js';
import { resolveHit, rayHumanoid } from './combat.js';
import { newItem } from './inventory.js';
import { terrainH } from './terrain.js';
import { bindKey } from './settings.js';
import { throwIcon } from './ui/throw-icons.js';
import { clamp, damp, lerp, rand, wrapAngle, glowTexture, canvasTexture } from './utils.js';
import { Arm, armReady, holdOf, newHold } from './arm-rig.js';
import { POSES } from './arm-poses.js';
import { Carry, at, compile } from './melee-motion.js';

export const THROW_ORDER = ['t_frag', 't_smoke', 't_flash', 't_knife'];
const GRAV = 9.8;
const RAD = 0.045;            // collision radius of a projectile
const SIM_DT = 1 / 60;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _n = new THREE.Vector3();

// ---------------------------------------------------------------- smoke volumes
// Module level so AI line-of-sight checks can query it without a game reference.
const SMOKES = [];   // { x, z, cy, r, vs, density }

/**
 * True if the segment A→B passes through enough smoke to hide what is behind it.
 * Clouds are ellipsoids (horizontal radius r, vertical r*vs); a short chord near the edge or two people
 * standing close together inside the cloud still see each other.
 */
export function smokeBlocksLOS(ax, ay, az, bx, by, bz) {
  if (!SMOKES.length) return false;
  const seg = Math.hypot(bx - ax, by - ay, bz - az);
  if (seg < 1e-4) return false;
  for (const s of SMOKES) {
    if (s.r < 0.4 || s.density < 0.15) continue;
    const ky = 1 / s.vs;
    const ox = (ax - s.x) / s.r, oy = (ay - s.cy) * ky / s.r, oz = (az - s.z) / s.r;
    const dx = (bx - ax) / s.r, dy = (by - ay) * ky / s.r, dz = (bz - az) / s.r;
    const a = dx * dx + dy * dy + dz * dz;
    const b = ox * dx + oy * dy + oz * dz, c = ox * ox + oy * oy + oz * oz - 1;
    const disc = b * b - a * c;
    if (disc <= 0) continue;
    const sq = Math.sqrt(disc);
    const t0 = Math.max(0, (-b - sq) / a), t1 = Math.min(1, (-b + sq) / a);
    if (t1 <= t0) continue;
    if ((t1 - t0) * seg * s.density > 1.8) return true;
  }
  return false;
}
/** Active smoke volumes (read-only view, for tests / debugging). */
export const activeSmokes = () => SMOKES.map((s) => ({ ...s }));

// local humanoid hit spheres (same layout as combat.js rayHumanoid) used to aim fragments at body parts
const HB = [
  ['head', 0, 1.63, 0.02], ['thorax', 0, 1.40, 0], ['thorax', 0, 1.24, 0], ['stomach', 0, 1.04, 0],
  ['armL', 0.30, 1.30, 0.12], ['armL', 0.24, 1.18, 0.34], ['armR', -0.30, 1.30, 0.12], ['armR', -0.18, 1.22, 0.38],
  ['legL', 0.12, 0.72, 0], ['legL', 0.12, 0.30, 0], ['legR', -0.12, 0.72, 0], ['legR', -0.12, 0.30, 0],
];
// how blast overpressure spreads over the body (legs / lower body take most when standing next to it)
const BLAST_SPLIT = [['thorax', 0.2], ['stomach', 0.2], ['legL', 0.18], ['legR', 0.18], ['armL', 0.1], ['armR', 0.1], ['head', 0.04]];

// ---------------------------------------------------------------- meshes
let MATS = null;
function mats() {
  if (MATS) return MATS;
  const M = (color, rough = 0.6, metal = 0.2) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  MATS = {
    olive: M('#4d5636', 0.7, 0.1), metal: M('#8e908c', 0.35, 0.85), dark: M('#202224', 0.55, 0.4), smoke: M('#6f776a', 0.7, 0.15),
    band: M('#c9b24a', 0.6, 0.1), blade: M('#c7cbd0', 0.25, 0.95), handle: M('#1d1f22', 0.8, 0.1),
  };
  return MATS;
}

// throwing: [t, palm x, y, z, finger direction, palm direction] in view space. Getting ready: t in seconds since the key went
// down (off hand pulls the pin on the way past). Throwing: 0..1 of the throw, the hand opens at 0.2.
let TRK = null;
const _tq = new THREE.Quaternion(), _tp = new THREE.Vector3();
function throwTracks() {
  if (TRK) return TRK;
  const pin = [[0, -0.10, -0.42, -0.30, 0.6, 0.5, -0.6, 0.5, 0.1, -0.9], [0.09, 0.105, -0.100, -0.430, 0.90, 0.25, -0.35, 0.30, -0.20, 0.93], [0.15, 0.100, -0.100, -0.430, 0.90, 0.25, -0.35, 0.30, -0.20, 0.93], [0.25, -0.070, -0.150, -0.370, 0.80, 0.35, -0.45, 0.50, -0.20, 0.80], [0.48, -0.220, -0.560, -0.260, 0.5, 0.3, -0.8, 0.8, -0.4, 0.2]];
  const over = [0.215, 0.010, -0.350, 0.12, 0.88, 0.45, -0.35, 0.45, -0.82], und = [0.185, -0.192, -0.440, -0.10, -0.22, -0.97, -0.34, 0.92, -0.18], kn = [0.205, -0.010, -0.360, 0.05, 0.80, 0.60, -0.50, 0.40, -0.75];
  const R = (k) => compile(k, 'r');
  return (TRK = {
    away: compile([[0, -0.25, -0.70, -0.25, 0.3, 0.2, -0.9, 0.85, -0.45, 0.1], [1, -0.25, -0.70, -0.25, 0.3, 0.2, -0.9, 0.85, -0.45, 0.1]], 'l'),
    over: { r: R([[0, 0.240, -0.460, -0.300, 0, 0.45, -0.90, -1, 0, 0], [0.12, 0.160, -0.130, -0.430, -0.15, 0.80, -0.58, -0.75, 0.05, -0.65], [0.17, 0.165, -0.115, -0.425, -0.12, 0.84, -0.52, -0.72, 0.08, -0.68], [0.36, ...over], [9, ...over]]), l: compile(pin, 'l') },
    under: { r: R([[0, 0.240, -0.460, -0.300, 0, 0.45, -0.90, -1, 0, 0], [0.13, 0.160, -0.150, -0.430, -0.15, 0.70, -0.68, -0.75, 0.15, -0.55], [0.18, 0.165, -0.150, -0.425, -0.14, 0.60, -0.75, -0.72, 0.25, -0.55], [0.36, ...und], [9, ...und]]), l: compile(pin, 'l') },
    knife: { r: R([[0, 0.240, -0.460, -0.300, 0, 0.45, -0.90, -1, 0, 0], [0.12, 0.190, -0.110, -0.420, -0.05, 0.75, -0.65, -0.90, 0.05, -0.40], [0.24, ...kn], [9, ...kn]]) },
    overGo: { r: R([[0, ...over], [0.08, 0.205, 0.045, -0.440, 0.08, 0.95, 0.20, -0.25, 0.20, -0.95], [0.20, 0.115, 0.050, -0.660, -0.05, 0.62, -0.78, -0.12, -0.75, -0.62], [0.36, -0.015, -0.090, -0.670, -0.30, -0.35, -0.90, 0.10, -0.92, 0.35], [0.60, -0.130, -0.330, -0.500, -0.45, -0.80, -0.40, 0.45, -0.60, 0.65], [1, -0.100, -0.640, -0.380, -0.35, -0.85, -0.30, 0.45, -0.45, 0.75]]) },
    underGo: { r: R([[0, ...und], [0.20, 0.090, -0.130, -0.650, -0.05, 0.25, -0.97, -0.10, 0.96, 0.25], [0.40, 0.060, 0.010, -0.640, -0.05, 0.85, -0.52, -0.10, 0.52, 0.85], [0.65, 0.110, -0.220, -0.500, 0, 0.55, -0.83, -0.50, 0.70, 0.45], [1, 0.200, -0.620, -0.360, 0, 0.30, -0.95, -0.90, 0.30, 0.10]]) },
    knifeGo: { r: R([[0, ...kn], [0.20, 0.085, 0.015, -0.650, 0, 0.35, -0.94, -0.30, -0.90, -0.33], [0.40, -0.010, -0.080, -0.680, -0.15, -0.30, -0.95, -0.20, -0.93, 0.32], [0.68, -0.100, -0.330, -0.500, -0.40, -0.75, -0.50, 0.30, -0.65, 0.70], [1, -0.080, -0.640, -0.380, -0.35, -0.85, -0.30, 0.45, -0.45, 0.75]]) },
  });
}

const PROTO = new Map();   // one model per kind; the thrown copies share its geometry (building a new set per throw was never freed)
function buildProjectileMesh(kind) {
  if (!PROTO.has(kind)) PROTO.set(kind, buildProjectileProto(kind));
  return PROTO.get(kind).clone();
}
function buildProjectileProto(kind) {
  const M = mats(), g = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; };
  if (kind === 'frag') {
    add(new THREE.SphereGeometry(0.042, 12, 10), M.olive).scale.set(1, 1.18, 1);
    add(new THREE.CylinderGeometry(0.014, 0.017, 0.032, 8), M.metal, 0, 0.058, 0);
    add(new THREE.BoxGeometry(0.009, 0.075, 0.014), M.metal, 0.028, 0.03, 0, 0, 0, -0.18);   // spoon
    add(new THREE.TorusGeometry(0.012, 0.0025, 5, 12), M.metal, -0.02, 0.07, 0, 0, Math.PI / 2, 0).name = 'pin';
  } else if (kind === 'smoke') {
    add(new THREE.CylinderGeometry(0.032, 0.032, 0.13, 12), M.smoke);
    add(new THREE.CylinderGeometry(0.0325, 0.0325, 0.018, 12), M.band, 0, 0.03, 0);
    add(new THREE.CylinderGeometry(0.016, 0.02, 0.028, 8), M.metal, 0, 0.078, 0);
  } else if (kind === 'flash') {
    add(new THREE.CylinderGeometry(0.029, 0.029, 0.12, 10), M.dark);
    add(new THREE.CylinderGeometry(0.0295, 0.0295, 0.012, 10), M.metal, 0, -0.03, 0);
    add(new THREE.CylinderGeometry(0.0295, 0.0295, 0.012, 10), M.metal, 0, 0.025, 0);
    add(new THREE.CylinderGeometry(0.016, 0.02, 0.028, 8), M.metal, 0, 0.073, 0);
  } else {
    // throwing knife: long axis = +Z (tip forward)
    const blade = add(new THREE.BoxGeometry(0.024, 0.004, 0.12), M.blade, 0, 0, 0.055);
    blade.scale.set(1, 1, 1);
    add(new THREE.BoxGeometry(0.012, 0.0045, 0.03), M.blade, 0, 0, 0.125, 0, Math.PI / 4, 0).scale.set(0.7, 1, 0.7);
    add(new THREE.BoxGeometry(0.04, 0.009, 0.012), M.metal, 0, 0, -0.008);
    add(new THREE.BoxGeometry(0.02, 0.012, 0.08), M.handle, 0, 0, -0.054);
  }
  return g;
}

let SMOKE_TEX = null;
/** Smoke sprite: fades out just above the ground (uGy) instead of ending in a straight cut line. */
function softGround(m, gy) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGy = gy;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWy;')
      .replace('#include <logdepthbuf_vertex>', 'vWy = dot(mvPosition.xyz - viewMatrix[3].xyz, viewMatrix[1].xyz);\n#include <logdepthbuf_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWy; uniform float uGy;')
      .replace('#include <opaque_fragment>', 'diffuseColor.a *= smoothstep(0.0, 0.8, vWy - uGy);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'soft-ground';
  return m;
}

function smokeTexture() {
  if (SMOKE_TEX) return SMOKE_TEX;
  SMOKE_TEX = canvasTexture(128, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.45, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
    // lumpy billows
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 60; i++) {
      const x = Math.random() * w, y = Math.random() * w, r = rand(4, 16);
      const gg = ctx.createRadialGradient(x, y, 0, x, y, r);
      gg.addColorStop(0, `rgba(0,0,0,${rand(0.08, 0.3)})`); gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  return SMOKE_TEX;
}

// ---------------------------------------------------------------- manager
export class Throwables {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.live = [];          // projectiles in the air / on the ground
    this.pickups = [];       // knives lying in the world
    this.clouds = [];        // smoke clouds (visual + SMOKES entry)
    this.fx = [];            // short-lived fireball sprites
    this.hold = null; this.anim = null; this.cool = 0; this.lowerK = 0;
    this.sel = 't_frag';
    this.blind = 0; this.blindDur = 0; this.deaf = 0; this.muffleSet = 0;
    this.botNadeCd = 45; this.botCheckT = 0;
    this.countT = 0; this.counts = {};
    this.buildArc();
    this.buildArm();
    const w = new THREE.Sprite(softGround(new THREE.SpriteMaterial({ map: smokeTexture(), transparent: true, depthWrite: false, opacity: 0 }), { value: 0 }));   // compiles the smoke shader at load, not on the first grenade
    w.position.y = -300; w.frustumCulled = false; this.group.add(w);
    this.buildHud();
  }

  get busy() { return !!this.hold || !!this.anim; }
  /** Same as the exported smokeBlocksLOS / activeSmokes (handy from the console: game.throwables.smokeLOS(...)). */
  smokeLOS(a, b) { return smokeBlocksLOS(a.x, a.y, a.z, b.x, b.y, b.z); }
  get smokes() { return activeSmokes(); }

  // ------------------------------------------------ inventory helpers
  count(id) {
    let n = 0;
    for (const g of this.game.profile.carryGrids()) for (const it of g.items) if (it.id === id) n += it.count || 1;
    return n;
  }
  take(id) {
    for (const g of this.game.profile.carryGrids()) for (const it of g.items) {
      if (it.id !== id) continue;
      if (ITEMS[id].stack && it.count > 1) it.count--; else g.remove(it);
      return true;
    }
    return false;
  }
  refreshCounts() { for (const id of THROW_ORDER) this.counts[id] = this.count(id); }

  cycle() {
    this.refreshCounts();
    const i = THROW_ORDER.indexOf(this.sel);
    for (let k = 1; k <= THROW_ORDER.length; k++) {
      const id = THROW_ORDER[(i + k) % THROW_ORDER.length];
      if (this.counts[id] > 0) {
        if (id !== this.sel) { this.sel = id; this.game.audio.sfx('uiClick', { volume: 0.5 }); this.game.hud.toast(`投擲物：${ITEMS[id].name}`); }
        this.hudDirty = true;
        return;
      }
    }
    this.game.hud.toast('投擲物を持っていない', 'warn');
  }

  // ------------------------------------------------ lifecycle
  clear() {
    for (const p of this.live) this.group.remove(p.mesh);
    for (const k of this.pickups) this.group.remove(k.mesh);
    for (const c of this.clouds) for (const s of c.sprites) { this.group.remove(s); s.material.dispose(); }
    for (const f of this.fx) { this.group.remove(f.s); f.s.material.dispose(); }
    this.live = []; this.pickups = []; this.clouds = []; this.fx = [];
    SMOKES.length = 0;
    this.hold = null; this.anim = null; this.cool = 0; this.lowerK = 0;
    this.blind = 0; this.deaf = 0; this.muffleSet = 0;
    this.botNadeCd = rand(40, 60);
    this.arc.visible = false; this.mark.visible = false; this.markR.visible = false;
    this.arm.visible = false;
    const vr = this.game.vm.root; vr.position.set(0, 0, 0); vr.rotation.set(0, 0, 0);
    if (this.el) { this.el.white.style.opacity = 0; this.el.cook.style.opacity = 0; this.el.danger.innerHTML = ''; this.dangerEls = []; }
    this.hudDirty = true;
  }

  // ------------------------------------------------ throwing (player)
  beginHold() {
    const g = this.game, P = g.player;
    this.refreshCounts();
    if (!(this.counts[this.sel] > 0)) {
      const alt = THROW_ORDER.find((id) => this.counts[id] > 0);
      if (!alt) { g.hud.toast('投擲物を持っていない', 'warn'); g.audio.sfx('empty_click'); this.cool = 0.4; return; }
      this.sel = alt;
    }
    const id = this.sel, d = ITEMS[id];
    if (!this.take(id)) return;
    P.reload = null; P.closeAmmoMenu?.();
    this.hold = { id, d, t: 0, fuse: d.kind === 'frag' || d.kind === 'flash' ? d.fuse : Infinity, under: false };
    this.setArmItem(d.kind);
    if (d.kind !== 'knife') g.audio.sfx('grenade_pin');
    else g.audio.sfx('knife_swing', { volume: 0.25, pitch: 1.4 });
    this.hudDirty = true;
  }

  /** Initial position / velocity of a throw from the player's hand. */
  launchState(kind, under) {
    const P = this.game.player, ph = this.game.phys;
    const yaw = P.yaw, right = _w.set(Math.cos(yaw), 0, -Math.sin(yaw));
    const o = P.eye.clone().addScaledVector(right, 0.14).addScaledVector(P.forward, 0.22);
    o.y -= under ? 0.35 : 0.04;
    // never spawn inside a wall right in front of the face
    const dv = o.clone().sub(P.eye), dl = dv.length(); dv.divideScalar(dl);
    const hit = ph.raycast(P.eye.x, P.eye.y, P.eye.z, dv.x, dv.y, dv.z, dl + RAD);
    if (hit) o.copy(P.eye).addScaledVector(dv, Math.max(0, hit.t - RAD * 2));
    const knife = kind === 'knife';
    const pitch = clamp(P.pitch + (knife ? 0.025 : under ? 0.2 : 0.12), -1.4, 1.4);
    const dir = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const speed = knife ? 26 : under ? 7.2 : 16;
    const vel = dir.multiplyScalar(speed);
    vel.x += P.vel.x * 0.6; vel.z += P.vel.z * 0.6; vel.y += Math.max(0, P.vel.y) * 0.4;
    return { pos: o, vel };
  }

  release() {
    const g = this.game, H = this.hold;
    this.hold = null;
    const st = this.launchState(H.d.kind, H.under && H.d.kind !== 'knife');
    this.spawn(H.id, st.pos, st.vel, g.player, H.fuse);
    g.audio.sfx(H.d.kind === 'knife' ? 'knife_throw' : 'grenade_throw', { pitch: H.under ? 0.85 : 1 });
    g.onNoise(g.player.pos, 4);
    this.anim = { t: 0, dur: H.d.kind === 'knife' ? 0.3 : 0.42, under: H.under && H.d.kind !== 'knife', knife: H.d.kind === 'knife' };
    this.cool = H.d.kind === 'knife' ? 0.32 : 0.6;
    this.arc.visible = false; this.mark.visible = false; this.markR.visible = false;
    this.hudDirty = true;
  }

  /** Launch any throwable into the world (also used by bots and tests). fuse = seconds left (frag/flash). */
  spawn(id, pos, vel, thrower = null, fuse) {
    const d = ITEMS[id];
    const mesh = buildProjectileMesh(d.kind);
    if (d.kind !== 'knife') mesh.scale.setScalar(1.15);
    mesh.position.copy(pos);
    this.group.add(mesh);
    const p = {
      id, d, kind: d.kind, pos: pos.clone(), vel: vel.clone(), mesh, thrower, t: 0,
      fuse: fuse ?? (d.kind === 'frag' || d.kind === 'flash' || d.kind === 'smoke' ? d.fuse : Infinity),
      rest: false, ground: false, bounces: 0, alive: true,
      spinAxis: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), spin: rand(8, 16),
    };
    if (p.kind === 'knife') { p.spin = 22; this.orientKnife(p); }
    this.live.push(p);
    return p;
  }

  orientKnife(p) {
    // blade axis along the flight direction, spinning end over end around the side axis
    const v = p.vel.lengthSq() > 0.01 ? _v.copy(p.vel).normalize() : _v.set(0, 0, 1);
    p.mesh.quaternion.setFromUnitVectors(_n.set(0, 0, 1), v);
  }

  // ------------------------------------------------ physics
  /** One integration step. sim = trajectory prediction (no events). Returns events via p.ev. */
  step(p, dt, sim = false) {
    const ph = this.game.phys, P = p.pos, V = p.vel;
    if (p.rest) return;
    p.t += dt;
    if (p.ground) {
      // rolling / sliding along a floor
      const hs = Math.hypot(V.x, V.z);
      const dec = (p.kind === 'knife' ? 16 : 4.2) * dt;
      if (hs <= dec + 0.08) { V.set(0, 0, 0); p.rest = true; return; }
      const k = (hs - dec) / hs; V.x *= k; V.z *= k; V.y = 0;
      const sp = hs * k, len = sp * dt, dx = V.x / sp, dz = V.z / sp;
      const hit = ph.raycast(P.x, P.y, P.z, dx, 0, dz, len + RAD);
      if (hit && hit.t <= len + RAD && Math.abs(hit.ny) < 0.6) {
        const nl = Math.hypot(hit.nx, hit.nz) || 1, nx = hit.nx / nl, nz = hit.nz / nl;
        const vn = V.x * nx + V.z * nz;
        V.x -= 1.4 * vn * nx; V.z -= 1.4 * vn * nz;
        if (!sim && -vn > 1) this.onBounce(p, -vn);
        return;
      }
      P.x += V.x * dt; P.z += V.z * dt;
      const gy = ph.groundAt(P.x, P.z, 0.02, P.y - RAD + 0.05, 0.25);
      if (gy < P.y - RAD - 0.1) p.ground = false;     // rolled off an edge: fall
      else P.y = gy + RAD;
      return;
    }
    V.y -= GRAV * (p.kind === 'knife' ? 0.6 : 1) * dt;
    const sp = V.length();
    if (sp < 1e-4) return;
    const len = sp * dt, dx = V.x / sp, dy = V.y / sp, dz = V.z / sp;
    let wall = ph.raycast(P.x, P.y, P.z, dx, dy, dz, len + RAD);
    if (wall && wall.t > len + RAD) wall = null;
    // throwing knife vs people
    if (!sim && p.kind === 'knife' && p.t > 0.02 && !p.hitDone) {
      const maxT = wall ? wall.t : len;
      if (this.knifeHit(p, dx, dy, dz, maxT)) return;
    }
    if (wall) {
      P.x += dx * Math.max(0, wall.t - RAD); P.y += dy * Math.max(0, wall.t - RAD); P.z += dz * Math.max(0, wall.t - RAD);
      const n = _n.set(wall.nx, wall.ny, wall.nz);
      const vn = V.dot(n);
      if (vn < 0) {
        if (!sim && p.kind === 'knife' && -vn > 9 && Math.random() < 0.7) {
          // sticks into the surface, blade first
          p.mesh.quaternion.setFromUnitVectors(_w.set(0, 0, 1), _v.set(dx, dy, dz));
          p.mesh.position.copy(P).addScaledVector(_v, 0.05);
          p.rest = true; p.stuck = true; V.set(0, 0, 0);
          this.game.audio.sfx('knife_stick', { pos: P.clone() });
          this.game.effects.impact(wall, P.x - dx * 0.1, P.y - dy * 0.1, P.z - dz * 0.1, dx, dy, dz, wall.box.mat || 'concrete', false);
          return;
        }
        const e = p.kind === 'knife' ? 0.18 : 0.36, fr = p.kind === 'knife' ? 0.45 : 0.7;
        V.addScaledVector(n, -vn);           // keep the tangential part
        V.multiplyScalar(fr);                // surface friction
        V.addScaledVector(n, -vn * e);       // bounce back the normal part
        p.bounces++;
        p.spin *= 0.6;
        if (!sim && -vn > 1.2) this.onBounce(p, -vn, wall);
        if (n.y > 0.55 && -vn * e < 1.4) { p.ground = true; V.y = 0; }
      }
      P.addScaledVector(n, 0.004);
    } else {
      P.x += V.x * dt; P.y += V.y * dt; P.z += V.z * dt;
    }
    const th = terrainH(P.x, P.z);
    if (P.y < th + RAD) { P.y = th + RAD; if (V.y < 0) V.y = -V.y * 0.3; if (Math.abs(V.y) < 1.4) { p.ground = true; V.y = 0; } }
    if (p.t > 14) p.rest = true;
  }

  onBounce(p, speed) {
    const g = this.game;
    const vol = clamp(speed / 8, 0.15, 1);
    g.audio.sfx(p.kind === 'knife' ? 'impact_metal' : 'grenade_bounce', { pos: p.pos.clone(), volume: vol, pitch: p.kind === 'knife' ? 1.6 : 1 });
    if (p.kind === 'frag' || p.kind === 'flash') g.onNoise(p.pos, 7, p.thrower || g.player);
  }

  /** Knife hit test along the current step. Returns true if it hit someone. */
  knifeHit(p, dx, dy, dz, maxT) {
    const g = this.game, P = p.pos;
    let best = null;
    const test = (e, yaw, crouch) => {
      if (e === p.thrower || !e.alive) return;
      if (Math.abs(e.pos.x - P.x) > maxT + 2 || Math.abs(e.pos.z - P.z) > maxT + 2) return;
      const h = rayHumanoid(P.x, P.y, P.z, dx, dy, dz, maxT, e.pos, yaw, crouch);
      if (h && (!best || h.t < best.t)) best = { ...h, e };
    };
    for (const b of g.bots.bots) {   // enemies: visible model (src/bot-hit.js)
      if (!b.alive || Math.abs(b.pos.x - P.x) > maxT + 2 || Math.abs(b.pos.z - P.z) > maxT + 2) continue;
      const h = rayBot(b, P.x, P.y, P.z, dx, dy, dz, maxT);
      if (h && (!best || h.t < best.t)) best = { ...h, e: b };
    }
    if (g.state === 'raid' && p.thrower !== g.player) test(g.player, g.player.facing, g.player.hitStance ?? g.player.crouchK);
    if (!best) return false;
    const d = p.d, e = best.e, hp = P.clone().addScaledVector(_v.set(dx, dy, dz), best.t);
    const speedK = clamp(p.vel.length() / 26, 0.55, 1.05);
    const res = resolveHit({ dmg: d.dmg * speedK, pen: d.pen, bleed: 0.6 }, best.part, e.armor, e.helmet);
    if (res.protectedBy && !res.penetrated) { g.effects.armorSpark(hp); g.audio.sfx('impact_armor', { pos: hp }); }
    else { g.effects.blood(hp, _v.set(dx, dy, dz), 1.2); g.audio.sfx('knife_hit', { pos: hp }); }
    g.killSrc = 'throw'; e.hurt(best.part, res, p.thrower?.pos || hp, p.thrower); g.killSrc = null;   // kill source for goals (src/goals.js)
    if (p.thrower === g.player && e !== g.player) g.hud.hitMarker?.(res.penetrated);
    // the knife drops to the floor next to the target
    P.copy(hp).addScaledVector(_v.set(dx, dy, dz), -0.15);
    p.hitDone = true;
    p.vel.set(-dx * 1.2, 1.2, -dz * 1.2);
    p.spin = 6;
    return true;
  }

  /** Predict the path of a throw: array of points and the final resting point. */
  predict(kind, pos, vel, maxT = 3.6) {
    const p = { kind, pos: pos.clone(), vel: vel.clone(), t: 0, rest: false, ground: false, bounces: 0, spin: 0 };
    const pts = [p.pos.clone()];
    let n = 0;
    while (p.t < maxT && !p.rest) {
      this.step(p, SIM_DT, true);
      if (++n % 2 === 0) pts.push(p.pos.clone());
      if (kind === 'knife' && p.bounces > 0) break;
      if (p.ground && Math.hypot(p.vel.x, p.vel.z) < 0.6) break;
    }
    pts.push(p.pos.clone());
    return { pts, end: p.pos, ground: p.ground || p.rest, bounces: p.bounces };
  }

  // ------------------------------------------------ detonations
  detonate(p) {
    p.alive = false;
    if (p.kind === 'frag') { this.group.remove(p.mesh); this.explodeFrag(p.pos.clone(), p.d, p.thrower); }
    else if (p.kind === 'flash') { this.group.remove(p.mesh); this.explodeFlash(p.pos.clone(), p.d, p.thrower); }
    else if (p.kind === 'smoke') { p.alive = true; p.smoking = true; this.startSmoke(p); }
  }

  explodeFrag(pos, d, thrower) {
    const g = this.game, ph = g.phys, P = g.player;
    const o = new THREE.Vector3(pos.x, pos.y + 0.12, pos.z);
    this.fxExplosion(o);
    g.audio.sfx('explosion', { pos: o.clone() });
    g.glass?.blast(o, 6);   // blast shatters nearby window panes (src/glass.js)
    const selfKill = { name: '自分の破片手榴弾', alive: false, pos: o.clone(), faction: 'none' };
    const targets = [];
    if (P.alive && (g.state === 'raid' || g.state === 'dying')) targets.push(P);
    for (const b of g.bots.bots) if (b.alive) targets.push(b);
    const tmp = new THREE.Vector3();
    let hitBots = 0, hitPen = false;
    for (const e of targets) {
      const isP = e === P;
      const chest = e.chestPos(new THREE.Vector3());
      const dist = chest.distanceTo(o);
      if (dist > d.fragR) continue;
      const acc = {};
      const add = (part, res) => {
        const a = acc[part] || (acc[part] = { dmg: 0, protectedBy: null, penetrated: false, bleed: false });
        a.dmg += res.dmg; a.bleed = a.bleed || res.bleed;
        if (res.protectedBy) { a.protectedBy = res.protectedBy; } if (res.penetrated) a.penetrated = true;
      };
      const yaw = isP ? P.facing : e.yaw, crouch = isP ? (P.hitStance ?? P.crouchK) : e.crouch;   // prone = 1..2 (stance.js)
      // blast overpressure: needs a fairly open path but wraps round corners when very close
      if (dist < d.blastR) {
        const head = tmp.set(e.pos.x, chest.y + 0.35, e.pos.z);
        const seen = ph.los(o.x, o.y, o.z, chest.x, chest.y, chest.z) || ph.los(o.x, o.y, o.z, head.x, head.y, head.z) || ph.los(o.x, o.y, o.z, e.pos.x, e.pos.y + 0.45, e.pos.z);
        const k = (1 - dist / d.blastR) ** 2 * (seen ? 1 : dist < 2.5 ? 0.35 : 0);
        if (k > 0.01) for (const [part, w] of BLAST_SPLIT) add(part, resolveHit({ dmg: d.blast * w * k, pen: 6, bleed: 0.2 }, part, e.armor, e.helmet));
      }
      // fragments: expected hits fall off with the square of distance; each one is ray-tested so cover stops it
      const expected = Math.min(16, 80 / Math.max(1, dist * dist)) * (crouch > 0.5 ? 0.75 : 1);
      const n = Math.floor(expected + Math.random());
      const s = Math.sin(yaw), c = Math.cos(yaw), cy = 1 - crouch * 0.32;
      for (let i = 0; i < n; i++) {
        const [part, lx, ly, lz] = HB[Math.floor(Math.random() * HB.length)];
        const wx = e.pos.x + lx * c + lz * s + rand(-0.07, 0.07), wz = e.pos.z - lx * s + lz * c + rand(-0.07, 0.07), wy = e.pos.y + ly * cy + rand(-0.06, 0.06);
        if (!ph.los(o.x, o.y, o.z, wx, wy, wz)) continue;
        const fd = Math.hypot(wx - o.x, wy - o.y, wz - o.z);
        add(part, resolveHit({ dmg: d.fragDmg * clamp(1.15 - fd / d.fragR, 0.3, 1), pen: d.fragPen, bleed: 0.5 }, part, e.armor, e.helmet));
        if (!isP && Math.random() < 0.4) g.effects.blood(tmp.set(wx, wy, wz), _v.set(wx - o.x, wy - o.y, wz - o.z).normalize(), 0.5);
      }
      const parts = Object.keys(acc);
      if (!parts.length) continue;
      const attacker = thrower === P && isP ? selfKill : thrower;
      for (const part of parts) {
        const a = acc[part];
        if (a.dmg < 0.5) continue;
        if (!e.alive || (isP && P.dead)) break;
        g.killSrc = 'throw'; e.hurt(part, a, o, attacker); g.killSrc = null;   // kill source for goals
        if (!isP && thrower === P) { hitBots++; hitPen = hitPen || a.penetrated; }
      }
    }
    if (hitBots) g.hud.hitMarker?.(hitPen);
    // player feel: camera shake, ringing ears
    const pd = P.eye.distanceTo(o);
    if (g.state === 'raid') {
      g.camShake(clamp(1.25 - pd / 24, 0, 1));
      if (pd < 9) this.deafen(clamp(1 - pd / 9, 0.25, 1) * 3.5, 0.75);
    }
    g.onNoise(o, 150, thrower || P);
  }

  explodeFlash(pos, d, thrower) {
    const g = this.game, ph = g.phys, P = g.player;
    const o = new THREE.Vector3(pos.x, pos.y + 0.15, pos.z);
    g.audio.sfx('flashbang', { pos: o.clone() });
    g.effects.flashLight(o, 600, 0.22, '#ffffff');
    this.addFx(o, '#ffffff', 2.5, 9, 0.16);
    for (let i = 0; i < 30; i++) g.effects.add.spawn(o.x, o.y, o.z, rand(-5, 5), rand(0, 6), rand(-5, 5), 4, 4, 3.6, 1, rand(0.1, 0.35), 0.05, 0.01, 6, 1);
    for (let i = 0; i < 14; i++) g.effects.norm.spawn(o.x, o.y, o.z, rand(-1.2, 1.2), rand(0.3, 1.5), rand(-1.2, 1.2), 0.7, 0.7, 0.68, 0.5, rand(1.2, 2.4), 0.3, 1.6, -0.2, 1.2);
    // bots: blinded when looking towards it with a clear view
    for (const b of g.bots.bots) {
      if (!b.alive) continue;
      const eye = b.eyePos(new THREE.Vector3());
      const dist = eye.distanceTo(o);
      if (dist > d.flashR) continue;
      const clear = ph.los(o.x, o.y, o.z, eye.x, eye.y, eye.z) && !smokeBlocksLOS(o.x, o.y, o.z, eye.x, eye.y, eye.z);
      if (!clear) { if (dist < 4) this.blindBot(b, 0.8); continue; }
      const ang = Math.abs(wrapAngle(Math.atan2(o.x - eye.x, o.z - eye.z) - b.yaw));
      const facing = clamp(1.25 - ang / 1.4, 0, 1);              // ~full within 20°, nothing beyond ~100°
      const t = (0.6 + 5 * facing) * clamp(1.15 - dist / d.flashR, 0, 1);
      if (t > 0.7 || dist < 3) this.blindBot(b, Math.max(t, dist < 3 ? 1.5 : 0));
    }
    // player
    if (g.state === 'raid' && P.alive) {
      const eye = P.eye, dist = eye.distanceTo(o);
      if (dist < d.flashR) {
        const clear = ph.los(o.x, o.y, o.z, eye.x, eye.y, eye.z) && !smokeBlocksLOS(o.x, o.y, o.z, eye.x, eye.y, eye.z);
        const dot = _v.copy(o).sub(eye).normalize().dot(P.forward);
        const facing = clamp((dot + 0.25) / 0.95, 0, 1);
        let t = clear ? (0.5 + 4.6 * facing) * clamp(1.15 - dist / d.flashR, 0, 1) : 0;
        if (clear && dist < 4) t = Math.max(t, 1.2);
        if (t > 0.35) this.blindPlayer(t);
        this.deafen(clamp(1.2 - dist / d.flashR, 0, 1) * 5, 0.85);
        g.camShake(clamp(0.6 - dist / 30, 0, 0.5));
      }
    }
    g.onNoise(o, 110, thrower || P);
  }

  blindBot(b, t) {
    const was = b.blindT > 0;
    b.blindT = Math.max(b.blindT || 0, t);
    b.twBlindYaw = b.yaw;
    b.twWild = b.state === 'combat' || b.state === 'cover' || Math.random() < 0.35;
    b.visible = false;
    if (!was && b.alive) this.game.audio.sfx('shout', { pos: b.eyePos(new THREE.Vector3()), pitch: rand(1.1, 1.3), volume: 0.9 });
  }

  blindPlayer(t) {
    this.blindDur = Math.max(this.blind, t);
    this.blind = this.blindDur;
    this.game.grade.uniforms.uDesat.value = 1;
  }

  deafen(t, amount) {
    if (t <= 0.3) return;
    if (this.deaf < 0.5) this.game.audio.sfx('tinnitus', { volume: clamp(t / 4, 0.35, 1) });
    this.deaf = Math.max(this.deaf, t);
    this.deafAmt = Math.max(amount, this.deaf > 0.5 ? this.deafAmt || 0 : 0);
  }

  startSmoke(p) {
    const d = p.d, g = this.game;
    g.audio.sfx('smoke_hiss', { pos: p.pos.clone() });
    const data = { x: p.pos.x, z: p.pos.z, y0: p.pos.y, cy: p.pos.y, r: 0, vs: 0.62, density: 0 };
    SMOKES.push(data);
    const sprites = [], gy = { value: p.pos.y - 0.05 };
    const tex = smokeTexture();
    for (let i = 0; i < 30; i++) {
      // random point in the unit ball, flattened to the cloud shape and biased to the lower half
      let x, y, z;
      do { x = rand(-1, 1); y = rand(-1, 1); z = rand(-1, 1); } while (x * x + y * y + z * z > 1);
      const tint = new THREE.Color().setHSL(0.12, 0.04, rand(0.52, 0.66));
      const m = softGround(new THREE.SpriteMaterial({ map: tex, color: tint.clone(), transparent: true, depthWrite: false, opacity: 0, rotation: rand(0, 6.28) }), gy);
      const s = new THREE.Sprite(m);
      s.userData = { ox: x * 0.82, oy: y * 0.75, oz: z * 0.82, size: rand(0.85, 1.25), rs: rand(-0.12, 0.12), a: rand(0.55, 0.85), tint };
      s.renderOrder = 2;
      this.group.add(s); sprites.push(s);
    }
    this.clouds.push({ p, d, data, sprites, gy, t: 0, dur: d.smokeDur, emitAcc: 0 });
  }

  updateSmoke(c, dt) {
    const g = this.game;
    c.t += dt;
    const D = c.data, T = c.t, dur = c.dur;
    // the cloud follows the canister while it still rolls
    if (c.p.alive) { D.x = damp(D.x, c.p.pos.x, 2, dt); D.z = damp(D.z, c.p.pos.z, 2, dt); D.y0 = c.p.pos.y; c.gy.value = c.p.pos.y - 0.05; }
    const grow = clamp(T / 5, 0, 1), ease = 1 - (1 - grow) ** 2;
    D.r = c.d.smokeR * (0.25 + 0.75 * ease) * (1 + Math.max(0, T - dur + 4) * 0.06);
    D.density = clamp(T / 1.4, 0, 1) * clamp((dur - T) / 4, 0, 1);
    D.cy = D.y0 + D.r * 0.5;
    D.x += 0.05 * dt;   // gentle drift
    for (const s of c.sprites) {
      const u = s.userData;
      s.position.set(D.x + u.ox * D.r, D.cy + u.oy * D.r * D.vs + T * 0.015, D.z + u.oz * D.r);
      const sz = D.r * 1.15 * u.size;
      s.scale.set(sz, sz, 1);
      s.material.rotation += u.rs * dt;
      s.material.opacity = u.a * D.density;
      s.material.color.copy(u.tint).multiply(g.effects.light);
    }
    // hissing plume from the canister for the first seconds
    if (T < 7 && c.p.alive) {
      c.emitAcc += dt * 30;
      const P = c.p.pos;
      while (c.emitAcc > 1) {
        c.emitAcc -= 1;
        g.effects.norm.spawn(P.x, P.y + 0.08, P.z, rand(-0.8, 0.8), rand(1.4, 3), rand(-0.8, 0.8), 0.62, 0.62, 0.6, 0.6, rand(1.2, 2.4), 0.3, 2.4, -0.15, 1.4, c.gy.value);
      }
    }
    if (T > dur) {
      for (const s of c.sprites) { this.group.remove(s); s.material.dispose(); }
      const i = SMOKES.indexOf(D); if (i >= 0) SMOKES.splice(i, 1);
      c.done = true;
      if (c.p.alive) { c.p.alive = false; c.p.spent = true; }
    }
  }

  // ------------------------------------------------ VFX
  addFx(pos, color, s0, s1, dur) {
    const m = new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(color).multiplyScalar(3), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
    const s = new THREE.Sprite(m);
    s.position.copy(pos); s.scale.setScalar(s0);
    this.group.add(s);
    this.fx.push({ s, t: 0, dur, s0, s1 });
  }

  fxExplosion(o) {
    const E = this.game.effects;
    E.flashLight(_v.copy(o).setY(o.y + 0.8), 220, 0.35, '#ffa040');
    this.addFx(o, '#fff0c0', 1.5, 4.5, 0.12);
    this.addFx(_v.copy(o).setY(o.y + 0.4), '#ff7a20', 2.5, 7, 0.28);
    for (let i = 0; i < 80; i++) {     // sparks / hot fragments
      const a = rand(0, 6.283), up = rand(-0.1, 1), sp = rand(8, 24), h = Math.sqrt(1 - up * up);
      E.add.spawn(o.x, o.y, o.z, Math.cos(a) * h * sp, up * sp, Math.sin(a) * h * sp, 4, 2.4, 1, 1, rand(0.12, 0.45), 0.06, 0.02, 9, 0.6);
    }
    for (let i = 0; i < 26; i++) E.add.spawn(o.x, o.y + 0.2, o.z, rand(-4, 4), rand(0.5, 4), rand(-4, 4), 3, 1.3, 0.35, 1, rand(0.12, 0.3), 0.6, 1.8, -1, 3);  // fireball puffs
    for (let i = 0; i < 50; i++) {     // dirt & debris chunks
      const a = rand(0, 6.283), r = rand(2, 7);
      E.norm.spawn(o.x, o.y, o.z, Math.cos(a) * r, rand(3, 10), Math.sin(a) * r, 0.16, 0.14, 0.11, 1, rand(0.7, 1.6), rand(0.03, 0.07), 0.04, 9.8, 0.3);
    }
    const fl = this.game.phys.raycast(o.x, o.y + 0.3, o.z, 0, -1, 0, 1.5), gy = fl ? o.y + 0.3 - fl.t : o.y - 0.1;
    for (let i = 0; i < 34; i++) {     // ground dust ring
      const a = rand(0, 6.283), r = rand(5, 10);
      E.norm.spawn(o.x, o.y + 0.1, o.z, Math.cos(a) * r, rand(0.1, 0.8), Math.sin(a) * r, 0.42, 0.38, 0.32, 0.7, rand(1.4, 2.6), 0.5, 3.2, 0, 2.4, gy);
    }
    for (let i = 0; i < 32; i++) {     // dark smoke column
      E.norm.spawn(o.x + rand(-0.4, 0.4), o.y + rand(0, 0.8), o.z + rand(-0.4, 0.4), rand(-1.6, 1.6), rand(1.2, 3.8), rand(-1.6, 1.6), 0.17, 0.165, 0.16, 0.8, rand(2.6, 5), 0.9, 4.8, -0.35, 0.9, gy);
    }
    this.scorch(o);
  }

  scorch(o) {
    const E = this.game.effects;
    const hit = this.game.phys.raycast(o.x, o.y + 0.3, o.z, 0, -1, 0, 1.5);
    if (!hit || !E.scorches) return;
    const p = new THREE.Vector3(o.x, o.y + 0.3 - hit.t + 0.01, o.z);
    const n = new THREE.Vector3(hit.nx, hit.ny, hit.nz);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(n, Math.random() * 6.28));
    const m = new THREE.Matrix4().compose(p.addScaledVector(n, 0.006), q, new THREE.Vector3(1, 1, 1).multiplyScalar(rand(0.85, 1.15)));
    E.scorch(m);
  }

  // ------------------------------------------------ bots
  /** Called by Bot.update after its state machine: override movement / facing (flee a grenade, blinded). */
  botOverride(b, dt) {
    if (b.blindT > 0) {
      const g = this.game, t = g.time;
      const a = (b.twBlindYaw ?? b.yaw) + Math.sin(t * 2.1 + b.id) * 0.8 + Math.sin(t * 5.3 + b.id * 3) * 0.2;
      // stumble back a little and spray where they think the threat was
      if (b.twWild && b.blindT > 0.5 && b.weapon && Math.random() < dt * 3) {
        const eye = b.eyePos(new THREE.Vector3());
        const aim = b.yaw + rand(-0.15, 0.15);
        b.tryShoot(dt, { x: eye.x + Math.sin(aim) * 20, y: eye.y + rand(-1.5, 1), z: eye.z + Math.cos(aim) * 20 });
      }
      const bx = -Math.sin(b.yaw), bz = -Math.cos(b.yaw);
      const mv = this.game.bots.nav.walkable(b.pos.x + bx, b.pos.z + bz) ? { x: bx, z: bz, speed: 0.6 } : null;
      return { move: mv, face: { x: b.pos.x + Math.sin(a) * 5, z: b.pos.z + Math.cos(a) * 5 } };
    }
    const f = b.twFlee;
    if (!f) return null;
    if (!f.alive || f.kind !== 'frag') { b.twFlee = null; return null; }
    const dx = b.pos.x - f.pos.x, dz = b.pos.z - f.pos.z, dist = Math.hypot(dx, dz);
    if (dist > 9.5) return null;      // far enough: let the state machine aim / crouch
    const base = Math.atan2(dx, dz);
    const nav = this.game.bots.nav;
    for (const off of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const a = base + off, sx = Math.sin(a), sz = Math.cos(a);
      if (nav.walkable(b.pos.x + sx * 1.6, b.pos.z + sz * 1.6)) return { move: { x: sx, z: sz, speed: 4.6 }, face: { x: b.pos.x + sx * 4, z: b.pos.z + sz * 4 } };
    }
    return null;
  }

  updateBots(dt) {
    const g = this.game, ph = g.phys, P = g.player;
    for (const b of g.bots.bots) {
      if (b.blindT > 0) b.blindT = Math.max(0, b.blindT - dt);
      if (!b.alive) {
        // grenades the bot never used end up in its loot
        if (b.loot && b.twNades > 0) { for (let i = 0; i < b.twNades; i++) corpseStow(b.loot, newItem('t_frag')); b.twNades = 0; }
        continue;
      }
      if (b.twNades === undefined) b.twNades = b.faction === 'pmc' ? 1 + (Math.random() < 0.5 ? 1 : 0) : b.K?.boss ? 2 : b.kind === 'guard' ? 1 : Math.random() < 0.25 ? 1 : 0;
      b.twCallCd = (b.twCallCd || 0) - dt;
      // notice live frags nearby → flee
      if (!b.twFlee) {
        for (const p of this.live) {
          if (p.kind !== 'frag' || !p.alive || p.age < 0.3) continue;
          const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z);
          if (d > 8) continue;
          const eye = b.eyePos(_w);
          if (d < 3.5 || ph.los(eye.x, eye.y, eye.z, p.pos.x, p.pos.y + 0.1, p.pos.z)) {
            b.twFlee = p;
            if (b.twCallCd <= 0) { b.twCallCd = 6; g.audio.sfx('grenade_call', { pos: b.eyePos(new THREE.Vector3()), pitch: b.K?.boss ? 0.8 : rand(0.95, 1.1) }); }
            break;
          }
        }
      }
    }
    // rare bot grenade at a player who has been hiding in cover for a while
    this.botNadeCd -= dt;
    this.botCheckT -= dt;
    if (this.botNadeCd > 0 || this.botCheckT > 0 || !P.alive || g.state !== 'raid') return;
    this.botCheckT = 0.5;
    for (const b of g.bots.bots) {
      if (!b.alive || !(b.twNades > 0) || b.blindT > 0 || b.twFlee || b.target !== P || b.visible) continue;
      if (b.state !== 'combat' && b.state !== 'cover') continue;
      const since = g.time - b.lastSeenT;
      if (since < 3 || since > 18 || !b.lastSeen) continue;
      const dist = Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z);
      if (dist < 8 || dist > 30) continue;
      if (Math.hypot(P.pos.x - b.lastSeen.x, P.pos.z - b.lastSeen.z) > 5) continue;   // player moved on: no point
      if (Math.random() > 0.3) continue;
      if (this.botThrow(b, P.pos)) { this.botNadeCd = rand(35, 55); break; }
    }
  }

  /** Bot lobs a frag at a ground point. Returns true when a reasonable arc was found. */
  botThrow(b, target) {
    const g = this.game;
    const from = b.eyePos(new THREE.Vector3()); from.y += 0.15;
    const tx = target.x + rand(-1.4, 1.4), tz = target.z + rand(-1.4, 1.4), ty = target.y + 0.1;
    const D = Math.hypot(tx - from.x, tz - from.z), h = ty - from.y;
    const dirx = (tx - from.x) / D, dirz = (tz - from.z) / D;
    for (const th of [0.75, 0.5, 1.0, 0.3]) {
      const den = 2 * Math.cos(th) ** 2 * (D * Math.tan(th) - h);
      if (den <= 0) continue;
      const v = Math.sqrt(GRAV * D * D / den);
      if (v > 19) continue;
      const vel = new THREE.Vector3(dirx * Math.cos(th) * v, Math.sin(th) * v, dirz * Math.cos(th) * v);
      const pr = this.predict('frag', from, vel, 3.2);
      if (Math.hypot(pr.end.x - target.x, pr.end.z - target.z) > 4.5) continue;
      b.twNades--;
      b.yaw = Math.atan2(dirx, dirz);
      b.recoilK = -2.5;                                 // arm swing reads as a throw
      const fuse = ITEMS.t_frag.fuse - rand(0.3, 0.8);  // cooked a little, never long enough to be unfair
      this.spawn('t_frag', from, vel, b, fuse);
      g.audio.sfx('grenade_call', { pos: from.clone(), pitch: b.K?.boss ? 0.8 : rand(0.95, 1.1) });
      g.audio.sfx('grenade_throw', { pos: from.clone(), volume: 0.8 });
      g.hud.toast('グレネード！ — 投げ込まれた', 'warn');
      return true;
    }
    return false;
  }

  // ------------------------------------------------ knife pickup ([F])
  interactPrompt(controls) {
    const g = this.game, P = g.player;
    if (!this.pickups.length || P.dead) return '';
    let best = null, bestS = Infinity;
    for (const k of this.pickups) {
      const dx = k.pos.x - P.eye.x, dy = k.pos.y - P.eye.y, dz = k.pos.z - P.eye.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 2.6) continue;
      const dot = (dx * P.forward.x + dy * P.forward.y + dz * P.forward.z) / Math.max(d, 1e-3);
      if (dot < 0.6 && Math.hypot(k.pos.x - P.pos.x, k.pos.z - P.pos.z) > 1.1) continue;
      const s = d * (2 - dot);
      if (s < bestS) { bestS = s; best = k; }
    }
    if (!best) return '';
    if (controls && g.input.pressed('interact')) {
      const it = newItem(best.id);
      if (g.profile.carryGrids().some((gr) => gr.autoAdd(it))) {
        this.group.remove(best.mesh);
        this.pickups.splice(this.pickups.indexOf(best), 1);
        g.audio.sfx('itemPick');
        g.hud.toast(`${ITEMS[best.id].name} を回収した`, 'good');
        this.hudDirty = true;
      } else g.hud.toast('空きがない', 'warn');
      return '';
    }
    return `<kbd>${bindKey('interact')}</kbd> ${ITEMS[best.id].short}（投げナイフ）を回収`;
  }

  // ------------------------------------------------ first-person arm & arc
  buildArc() {
    const N = 200;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.arcN = N;
    this.arc = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#f0bf5c', size: 0.055, sizeAttenuation: true, map: glowTexture(), transparent: true, opacity: 0.95, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    this.arc.frustumCulled = false; this.arc.visible = false; this.arc.renderOrder = 5;
    const ringMat = new THREE.MeshBasicMaterial({ color: '#f0bf5c', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -8 });
    this.mark = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.34, 32), ringMat);
    this.markR = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64), ringMat.clone());
    this.markR.material.opacity = 0.35; this.markR.material.color.set('#e05a4a');
    this.mark.visible = this.markR.visible = false;
    this.game.scene.add(this.arc, this.mark, this.markR);
  }

  updateArc() {
    const H = this.hold;
    if (!H || H.t < 0.12) { this.arc.visible = false; this.mark.visible = false; this.markR.visible = false; return; }
    const st = this.launchState(H.d.kind, H.under && H.d.kind !== 'knife');
    const pr = this.predict(H.d.kind, st.pos, st.vel, H.d.kind === 'knife' ? 1.2 : 3.6);
    const arr = this.arc.geometry.attributes.position.array;
    const eye = this.game.player.eye;
    while (pr.pts.length > 2 && pr.pts[0].distanceToSquared(eye) < 1.4) pr.pts.shift();   // no blobs right in front of the face
    const n = Math.min(this.arcN, pr.pts.length);
    for (let i = 0; i < this.arcN; i++) { const p = pr.pts[Math.min(i, n - 1)]; arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z; }
    this.arc.geometry.attributes.position.needsUpdate = true;
    this.arc.geometry.setDrawRange(0, n);
    this.arc.visible = true;
    const e = pr.end;
    // landing marker lies on the surface under the end point
    const hit = this.game.phys.raycast(e.x, e.y + 0.2, e.z, 0, -1, 0, 2);
    const y = hit ? e.y + 0.2 - hit.t + 0.05 : e.y;
    for (const m of [this.mark, this.markR]) { m.position.set(e.x, y, e.z); m.rotation.set(-Math.PI / 2, 0, 0); }
    this.mark.visible = true;
    this.markR.visible = H.d.kind === 'frag';
    if (this.markR.visible) this.markR.scale.setScalar(H.d.blastR);
  }

  // ------------------------------------------------ hands (view space; the gun drops out of the way meanwhile)
  buildArm() {
    this.arm = new THREE.Group(); this.arm.visible = false; this.armItem = null;
    this.game.vm.scene.add(this.arm);
  }

  setArmItem(kind) {
    if (this.armItem) this.arm.remove(this.armItem);
    this.armItem = new THREE.Group(); this.armItem.add(buildProjectileMesh(kind));
    this.armItem.traverse((o) => { o.castShadow = false; });
    if (kind === 'knife') this.armItem.children[0].rotation.y = Math.PI;      // held by the blade, handle out
    this.arm.add(this.armItem);
    this.armKnife = kind === 'knife'; this.armGrip = holdOf(POSES[kind === 'knife' ? 'r_pinch' : 'r_throw']);
  }

  updateArm(dt) {
    const H = this.hold, A = this.anim;
    const vr = this.game.vm.root;
    const want = H || (A && A.t / A.dur < (A.under ? 0.62 : 0.5)) ? 1 : 0;      // the weapon starts back up as the throwing arm drops out of the picture
    this.lowerK = damp(this.lowerK, want, want ? 16 : 9, dt);
    if (this.lowerK > 0.002) { vr.position.set(0.04 * this.lowerK, -0.40 * this.lowerK, 0.05 * this.lowerK); vr.rotation.set(-0.55 * this.lowerK, 0, 0); }
    else if (vr.position.y !== 0) { vr.position.set(0, 0, 0); vr.rotation.set(0, 0, 0); }
    const show = (H || A) && this.game.state === 'raid';
    this.arm.visible = !!show;
    if (!show) { this.armClip = null; return; }
    if (!this.armR) {
      if (!armReady()) return;
      this.armR = new Arm('r'); this.armL = new Arm('l'); this.arm.add(this.armR, this.armL);
      this.armC = [new Carry(), new Carry()]; this.armH = [newHold(), newHold()];
    }
    const T = throwTracks(), [R, L] = [this.armR, this.armL], [h, l] = this.armH, knife = H ? H.d.kind === 'knife' : A.knife, under = !knife && (H ? H.under : A.under);
    const clip = H ? (knife ? T.knife : under ? T.under : T.over) : knife ? T.knifeGo : under ? T.underGo : T.overGo, t = H ? H.t : A.t / A.dur;
    at(clip.r, t, h); at(clip.l || T.away, t, l);
    if (this.armClip !== clip) {
      if (this.armClip) { this.armC[0].start(h, H ? 0.22 : 0.10); this.armC[1].start(l, 0.2); }
      else { this.armC[0].on = this.armC[1].on = false; R.fresh = L.fresh = true; R.swivel = L.swivel = null; }      // up from below the screen
      this.armClip = clip;
    }
    this.armC[0].apply(h, dt); this.armC[1].apply(l, dt);
    if (H && H.fuse < 1.2) h.p.x += Math.sin(H.t * 60) * 0.003;            // trembles when the fuse is about to run out
    const out = !H && t > 0.2;                                               // let go
    R.begin(h, knife ? 'pinch' : 'ball').mix(null, 0, 'open', out ? 1 : 0).end(dt, { rate: 34 });
    L.begin(l, 'pinch').end(dt, { rate: 30 });
    L.visible = !!clip.l && l.p.y > -0.6;
    this.armItem.visible = !out;
    const pin = this.armItem.getObjectByName('pin'); if (pin) pin.visible = !!H && t < 0.16;      // the off hand has it
    // the thing sits in the hand: undo the hold
    _tq.copy(this.armGrip.q).invert(); _tp.copy(this.armGrip.p).negate().applyQuaternion(_tq);
    this.armItem.quaternion.copy(h.q).multiply(_tq); this.armItem.position.copy(_tp).applyQuaternion(h.q).add(h.p);
    R.solve(this.arm, { swivel: true, dt }); L.solve(this.arm, { swivel: true, dt });
  }

  // ------------------------------------------------ HUD
  buildHud() {
    const root = document.getElementById('hud');
    if (!root) return;
    const wrap = document.createElement('div');
    wrap.className = 'tw-hud';
    wrap.innerHTML = `
      <div class="tw-white"></div>
      <div class="tw-danger"></div>
      <div class="tw-cook"><div class="tw-cook-l"></div><div class="tw-cook-b"><i></i></div></div>
      <div class="tw-panel"><div class="tw-ic"></div><div class="tw-tx"><b></b><span></span></div><div class="tw-n"></div></div>`;
    root.appendChild(wrap);
    const q = (s) => wrap.querySelector(s);
    this.el = { wrap, white: q('.tw-white'), danger: q('.tw-danger'), cook: q('.tw-cook'), cookL: q('.tw-cook-l'), cookB: q('.tw-cook-b i'), panel: q('.tw-panel'), ic: q('.tw-ic'), name: q('.tw-tx b'), keys: q('.tw-tx span'), n: q('.tw-n') };
    this.dangerEls = [];
    this.hudDirty = true;
  }

  updateHud(dt) {
    const E = this.el; if (!E) return;
    const g = this.game, P = g.player;
    // selected throwable panel
    this.countT -= dt;
    if (this.countT <= 0 || this.hudDirty) {
      this.countT = 0.3;
      this.refreshCounts();
      const total = THROW_ORDER.reduce((s, id) => s + (this.counts[id] || 0), 0);
      if (!(this.counts[this.sel] > 0) && total > 0 && !this.hold) this.sel = THROW_ORDER.find((id) => this.counts[id] > 0);
      const d = ITEMS[this.sel], n = this.counts[this.sel] || 0;
      const key = `${this.sel}|${n}|${total}|${bindKey('throw')}|${bindKey('throwCycle')}`;
      if (E.panel._k !== key) {
        E.panel._k = key;
        E.ic.innerHTML = throwIcon(d);
        E.ic.style.color = d.color;
        E.name.textContent = total ? d.short + ' ' + { frag: '破片', smoke: '発煙', flash: '閃光', knife: 'ナイフ' }[d.kind] : '投擲物なし';
        E.keys.innerHTML = `<kbd>${bindKey('throw')}</kbd>投擲 <kbd>${bindKey('throwCycle')}</kbd>切替`;
        E.n.textContent = total ? '×' + n : '';
        E.panel.classList.toggle('empty', !total);
      }
      this.hudDirty = false;
    }
    // cook timer
    const H = this.hold;
    if (H && isFinite(H.fuse)) {
      E.cook.style.opacity = 1;
      E.cookL.innerHTML = `${H.under ? '下手投げ' : '投擲準備'} <b>${Math.max(0, H.fuse).toFixed(1)}s</b>`;
      E.cookB.style.width = `${clamp(H.fuse / H.d.fuse, 0, 1) * 100}%`;
      E.cook.classList.toggle('hot', H.fuse < 1.2);
    } else if (H) {
      E.cook.style.opacity = 1; E.cookL.innerHTML = '投げナイフ — 離して投擲'; E.cookB.style.width = '100%'; E.cook.classList.remove('hot');
    } else E.cook.style.opacity = 0;
    // danger markers for live frags / flashes near the player
    const near = this.live.filter((p) => p.alive && (p.kind === 'frag' || p.kind === 'flash') && p.pos.distanceTo(P.pos) < 15).slice(0, 4);
    while (this.dangerEls.length < near.length) {
      const el = document.createElement('div'); el.className = 'tw-dg'; el.innerHTML = '<i></i><b></b>';
      E.danger.appendChild(el); this.dangerEls.push(el);
    }
    this.dangerEls.forEach((el, i) => {
      const p = near[i];
      if (!p) { el.style.display = 'none'; return; }
      el.style.display = 'block';
      const dx = p.pos.x - P.pos.x, dz = p.pos.z - P.pos.z, dist = Math.hypot(dx, dz, p.pos.y - P.pos.y);
      const rel = Math.atan2(dx, dz) - (P.yaw + Math.PI);
      const R = 150;
      el.style.transform = `translate(${(-Math.sin(rel) * R).toFixed(1)}px, ${(-Math.cos(rel) * R).toFixed(1)}px)`;
      el.className = 'tw-dg' + (p.kind === 'flash' ? ' flash' : '') + (dist < (p.kind === 'frag' ? p.d.blastR + 1 : 6) ? ' close' : '');
      el.lastChild.textContent = `${dist.toFixed(0)}m`;
      el.firstChild.textContent = p.kind === 'frag' ? '✹' : '✦';
    });
    // flashbang white-out
    if (this.blind > 0) {
      const fade = clamp(this.blind / 1.6, 0, 1);
      E.white.style.opacity = (0.35 + 0.65 * Math.min(1, this.blindDur / 2.5)) * fade;
    } else E.white.style.opacity = 0;
  }

  // ------------------------------------------------ main update
  update(dt, controls) {
    const g = this.game, P = g.player, I = g.input;
    this.cool -= dt;
    const can = controls && P.alive && !P.med && !P.vault && g.state === 'raid';
    if (can && I.pressed('throwCycle') && !this.hold) this.cycle();
    if (can && !this.hold && !this.anim && this.cool <= 0 && I.pressed('throw')) this.beginHold();
    if (this.hold) {
      const H = this.hold;
      H.t += dt; H.fuse -= dt;
      H.under = I.down('ads');
      if (!P.alive || g.state !== 'raid') {
        // dropped from a dead hand: a pinned grenade still goes off
        this.hold = null;
        if (isFinite(H.fuse)) this.spawn(H.id, P.eye.clone().setY(P.pos.y + 0.6), new THREE.Vector3(rand(-0.5, 0.5), 0, rand(-0.5, 0.5)), P, H.fuse);
      } else if (H.fuse <= 0) {
        // cooked too long: it goes off in the hand
        this.hold = null;
        const hand = P.eye.clone().addScaledVector(P.forward, 0.3); hand.y -= 0.2;
        if (H.d.kind === 'frag') this.explodeFrag(hand, H.d, P); else this.explodeFlash(hand, H.d, P);
      } else if ((!I.down('throw') || !controls) && H.t > 0.06) this.release();
    }
    if (this.anim) { this.anim.t += dt; if (this.anim.t >= this.anim.dur) this.anim = null; }
    this.updateArc();
    this.updateArm(dt);

    // projectiles
    const sub = Math.max(1, Math.ceil(dt / (1 / 120)));
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      if (!p.alive) { this.live.splice(i, 1); continue; }
      p.age = (p.age || 0) + dt;
      const h = dt / sub;
      for (let s = 0; s < sub && !p.rest; s++) this.step(p, h);
      // spin / orientation
      if (p.kind === 'knife') {
        if (!p.rest) {
          this.orientKnife(p);
          p.roll = (p.roll || 0) + p.spin * dt * (p.bounces || p.ground ? 0.2 : 1);
          p.mesh.rotateX(p.roll);
        } else if (!p.stuck && !p.flat) { p.flat = true; p.mesh.rotation.set(0, rand(0, 6.28), 0); }
      } else if (!p.rest) {
        if (p.ground) { if (Math.hypot(p.vel.x, p.vel.z) > 0.02) p.mesh.rotateOnWorldAxis(_v.set(p.vel.z, 0, -p.vel.x).normalize(), Math.hypot(p.vel.x, p.vel.z) * dt / RAD * 0.5); }
        else p.mesh.rotateOnAxis(p.spinAxis, p.spin * dt);
      } else if (!p.laid) { p.laid = true; if (p.kind !== 'frag') { p.mesh.rotation.set(Math.PI / 2, rand(0, 6.28), 0, 'YXZ'); } }
      if (!p.stuck) p.mesh.position.copy(p.pos);
      if (p.kind === 'knife') {
        if (p.rest) {
          // becomes a pickup
          p.alive = false;
          if (!p.stuck) p.mesh.position.y = p.pos.y - RAD + 0.006;
          this.pickups.push({ id: p.id, mesh: p.mesh, pos: p.mesh.position.clone() });
          if (this.pickups.length > 40) { const old = this.pickups.shift(); this.group.remove(old.mesh); }
        }
        continue;
      }
      if (!p.smoking) {
        p.fuse -= dt;
        if (p.fuse <= 0) this.detonate(p);
      }
      if (p.spent) { p.alive = false; }   // smoke canister burnt out: leave it lying there briefly
    }
    for (let i = this.clouds.length - 1; i >= 0; i--) { this.updateSmoke(this.clouds[i], dt); if (this.clouds[i].done) { this.group.remove(this.clouds[i].p.mesh); this.clouds.splice(i, 1); } }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]; f.t += dt;
      const k = f.t / f.dur;
      f.s.scale.setScalar(lerp(f.s0, f.s1, Math.min(1, k)));
      f.s.material.opacity = 1 - k;
      if (k >= 1) { this.group.remove(f.s); f.s.material.dispose(); this.fx.splice(i, 1); }
    }
    this.updateBots(dt);

    // player status: flash blindness & ringing
    if (this.blind > 0) { this.blind = Math.max(0, this.blind - dt); g.grade.uniforms.uDesat.value = Math.max(g.grade.uniforms.uDesat.value, Math.min(1, this.blind)); }
    if (this.deaf > 0) this.deaf = Math.max(0, this.deaf - dt);
    const muf = this.deaf > 0 ? clamp(this.deaf / 1.5, 0, 1) * (this.deafAmt || 0.7) : 0;
    if (Math.abs(muf - this.muffleSet) > 0.03 || (muf === 0 && this.muffleSet !== 0)) {
      this.muffleSet = muf;
      g.audio.setMuffle(muf > 0 ? muf : (g.inv.isOpen ? 0.55 : 0));
    }
    this.updateHud(dt);
  }
}
