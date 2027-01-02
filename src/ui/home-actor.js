// ============================================================
// GREYZONE — 拠点に立つ自分の3D人物(ホーム・装備・キャラの画面)。実際の装備と銃(部品・スキン)をそのまま身に付ける。
// 画面の [data-stage] の枠に人物が収まるようカメラを決める。回転・拡大・構え・カーソルを目で追う・時間帯の光。
// 見えていない間は何も計算しない。装備が変わった時だけ作り直し、古い形は捨てる。
// ============================================================
import * as THREE from 'three';
import { CharView, charAtlas, gunOf } from '../chars/view.js';
import { heroOutfit } from '../chars/wardrobe.js';
import { DATA, loadChars, loadMore, missing, place } from '../chars/assets.js';
import { B } from '../chars/rig.js';
import { buildWeaponModel, disposeModel, fetchWeapon } from '../weapons.js';
import { weaponModelsGen } from '../weapon-models.js';
import { prefs } from '../settings.js';

const TABS = new Set(['home', 'gear', 'chara']), AT = new THREE.Vector3(-0.95, 0, -2.5), FOV = 40, TAN = Math.tan(FOV * Math.PI / 360);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
/** 時間帯ごとの主光と縁の光。 */
const hourLight = (h = new Date().getHours()) => (h >= 5 && h < 9 ? [0xffdfc0, 0x9fc0ff, '朝'] : h >= 9 && h < 16 ? [0xfff4e4, 0xbcd4ff, '昼'] : h >= 16 && h < 19 ? [0xffe4c8, 0x8fa8ff, '夕'] : [0xf6ecde, 0x86a6ff, '夜']);
const gunSig = (it) => (it ? `${it.id}:${it.skin || ''}:${Object.entries(it.mods || {}).map(([k, v]) => k + (v?.id || v || '')).join(',')}` : '-');

export class HomeActor {
  constructor(room) {
    this.room = room; this.on = false; this.v = null; this.sig = ''; this.t = 0; this.yaw = this.yawWant = 0.16; this.zoom = this.zoomWant = 0; this.aim = false; this.mx = 0; this.my = 0; this.calm = 0; this.idle = null; this.idleT = 9;
    this.g = new THREE.Group(); this.g.position.copy(AT); this.g.visible = false; room.scene.add(this.g); this.turn = new THREE.Group(); this.g.add(this.turn);
    const [k, r] = hourLight();   // 明かりは最初から置く(後から足すと部屋中の材質を作り直すことになる)
    this.key = new THREE.SpotLight(k, 0, 9, 0.5, 0.9, 1.5); this.key.position.set(AT.x + 1.5, 3.1, AT.z + 3); this.key.target.position.set(AT.x, 0.8, AT.z); this.rim = new THREE.SpotLight(r, 0, 7, 0.62, 0.9, 1.5); this.rim.position.set(AT.x - 1.7, 2.9, AT.z - 1.7); this.rim.target.position.set(AT.x, 1.2, AT.z);
    this.fill = new THREE.PointLight(0xf3ead8, 0, 5, 1.6); this.fill.position.set(AT.x - 1.6, 1.2, AT.z + 1.9); for (const L of [this.key, this.rim, this.fill]) room.scene.add(L); room.scene.add(this.key.target, this.rim.target);
    if (room.hi) { this.key.castShadow = true; this.key.shadow.mapSize.set(1024, 1024); this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.02; this.key.shadow.camera.near = 1; this.key.shadow.camera.far = 7; }
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), gr = c.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(0.45, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
    this.tex = new THREE.CanvasTexture(cv); this.mats = [new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false }), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd9c090).multiplyScalar(0.55), transparent: true, opacity: 0.55, depthWrite: false })];
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), this.mats[0]), ring = new THREE.Mesh(new THREE.RingGeometry(0.70, 0.712, 72), this.mats[1]); sh.rotation.x = ring.rotation.x = -Math.PI / 2; sh.position.y = 0.006; ring.position.y = 0.008; this.g.add(sh, ring); this.floor = [sh, ring];
  }
  get still() { return prefs.homeFx === false || prefs.fxLevel === 'off'; }
  wants() { const R = this.room; return TABS.has(R.tab) && !R.view && !R.coll && !R.walking && !R.fly && R.hideout?.mode === 'menu'; }

  async build() {
    const R = this.room, p = R.profile; if (this.busy || !p) return; const eq = p.equip, W = eq.primary || eq.secondary, sig = [eq.helmet?.id, eq.armor?.id, eq.rig?.id, eq.backpack?.id, gunSig(W), weaponModelsGen()].join('|'); if (sig === this.sig) return; this.busy = true;
    try {
      await loadChars(); if (!DATA.ready) return; const o = heroOutfit(eq); for (let i = 0, f; i < 8 && (f = missing(o.list)); i++) await loadMore(f); if (this.dead) return; if (W) fetchWeapon(W); charAtlas(R.R, R.lo); place('');
      const held = gunSig(W) + weaponModelsGen(); this.scale = o.scale; if (!this.v) { this.v = new CharView({ root: this.turn, list: o.list, gear: o.gear, showcase: true, bind: o.bind, gun: null, shape: o.shape, style: o.style }); this.v.mesh.frustumCulled = false; } else if (this.list !== JSON.stringify([o.list, o.gear])) this.v.dress(o.list, null, o.gear); this.list = JSON.stringify([o.list, o.gear]); this.turn.scale.setScalar(o.scale);
      if (held !== this.held) { this.dropGun(); this.held = held; if (W) try { const m = buildWeaponModel(W); this.gun = m.group; this.gun.traverse((q) => { if (q.isMesh) q.castShadow = true; }); this.turn.add(this.gun); } catch (e) { console.warn('[home] 銃', e); } }
      this.v.gun = W ? gunOf(W) : null; this.v.pose.fresh = true; this.sig = sig; this.calm = 0;
    } catch (e) { console.warn('[home] 人物', e); this.sig = sig; } finally { this.busy = false; }
  }
  dropGun() { if (this.gun) { this.gun.removeFromParent(); disposeModel(this.gun); this.gun = null; } }

  /** 枠の位置と大きさからカメラを決める。 */
  aimCamera(w) {
    const el = this.stage?.isConnected ? this.stage : (this.stage = this.room.hideout?.root.querySelector('[data-stage]')); if (!el) return false; const r = el.getBoundingClientRect(), W = innerWidth, H = innerHeight; if (r.width < 40 || r.height < 40) return false;
    const z = this.zoom, tall = 2.02 + (0.62 - 2.02) * z, mid = 0.96 + (1.52 - 0.96) * z, per = Math.max(tall / r.height, (0.92 - 0.42 * z) / r.width), dist = Math.min(3.55, per * H / (2 * TAN)), m = 2 * TAN * dist / H;   // 1px が何 m か
    const dx = (W / 2 - (r.left + r.width / 2)) * m, dy = ((r.top + r.height / 2) - H / 2) * m; w.p.set(AT.x + dx, mid + dy + 0.10 * (1 - z), AT.z + dist); w.t.set(AT.x + dx, mid + dy, AT.z); w.fov = FOV; return true;
  }
  point(e) { this.mx = (e.clientX / innerWidth) * 2 - 1; this.my = -((e.clientY / innerHeight) * 2 - 1); }

  step(dt) {
    const on = this.wants(); if (on !== this.on) { this.on = on; this.g.visible = on; if (on) { this.stage = null; this.calm = 0; } else this.room.focus(this.room.tab); } const e = on && this.v ? 1 : 0; this.key.intensity = damp(this.key.intensity, 36 * e, 5, dt); this.rim.intensity = damp(this.rim.intensity, 40 * e, 5, dt); this.fill.intensity = damp(this.fill.intensity, 2.6 * e, 5, dt); if (!on) return;
    this.build(); if (!this.v) { this.aimCamera(this.room.want); return; } const still = this.still, v = this.v; this.t += dt; this.yaw = still ? this.yawWant : damp(this.yaw, this.yawWant, 9, dt); this.zoom = still ? this.zoomWant : damp(this.zoom, this.zoomWant, 7, dt); this.aimCamera(this.room.want); this.turn.rotation.y = this.yaw;
    if (still && this.calm > 1.2 && !this.moving && !v.gearPending) return; this.calm += dt;
    const P = this.room.cam, a = Math.atan2(Math.sin(-this.yaw), Math.cos(-this.yaw)), see = Math.abs(a) < 1.25 && !still, cx = -(this.room.want.p.x - AT.x) / (TAN * P.position.distanceTo(AT) * P.aspect), look = see ? clamp(a + clamp((this.mx - cx) * 0.55, -0.5, 0.5), -0.95, 0.95) : 0, up = see ? clamp(-(this.my - 0.35) * 0.30, -0.22, 0.25) : 0;
    if (!still) { this.idleT -= dt; if (this.idle) { this.idle.t += dt; if (this.idle.t > this.idle.d) this.idle = null; } else if (this.idleT < 0 && !this.aim) { this.idleT = 14 + Math.random() * 10; this.idle = { name: ['look1', 'look2', 'breathe'][Math.random() * 3 | 0], t: 0, d: 6, f: 0.55 }; } }
    v.step(Math.min(dt, 0.1), { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, scale: this.scale, aim: this.aim ? 1 : 0, pitch: 0, lookYaw: look, lookPitch: up, over: this.idle && !this.aim ? this.idle : null, free: !v.gun }, this.room.lo ? 14 : 2, this.room.lo, 0);
    if (this.gun) { this.gun.position.copy(v.rig.P[B.gun]); this.gun.quaternion.copy(v.rig.D[B.gun]); }
  }
  dispose() { this.dead = true; this.dropGun(); this.v?.dispose(); this.v = null; this.tex.dispose(); for (const m of this.mats) m.dispose(); for (const f of this.floor) f.geometry.dispose(); this.key.shadow.map?.dispose(); }
}
export const lightName = () => hourLight()[2];
