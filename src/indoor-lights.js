// ============================================================
// GREYZONE — indoor ceiling lights.
// Every roofed room built with World.shell() (world.js) gets ceiling lamp fixtures
// (one instanced, unlit mesh: no lighting cost) on a ~7 m grid. A small fixed pool of
// PointLights (never added/removed after creation: no shader recompiles) follows the
// lamps nearest to the camera, so the dark interiors around the player are lit.
// ============================================================
import * as THREE from 'three';

const SPACING = 7;       // m between lamps
const MAX_PER_ROOM = 6;
const RANGE = 9;         // light distance (m)
const PICK_R2 = 18 * 18; // only lamps this close to the camera get a light
const POWER = 14;        // PointLight intensity (decay 2)

export class IndoorLights {
  constructor(world) {
    this.w = world;
    this.power = 1;          // 0..1 grid power (map events: 停電, src/map-events.js)
    this.lamps = [];
    for (const r of world.rooms || []) this.addRoom(r);
    if (!this.lamps.length) return;
    // fixtures
    const geo = new THREE.BoxGeometry(0.55, 0.05, 0.55);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe6c0').multiplyScalar(1.6), toneMapped: false });
    const mesh = new THREE.InstancedMesh(geo, mat, this.lamps.length);
    const m = new THREE.Matrix4();
    this.lamps.forEach((l, i) => { m.makeTranslation(l.x, l.y + 0.03, l.z); mesh.setMatrixAt(i, m); });
    mesh.castShadow = false; mesh.receiveShadow = false;
    world.objects.add(mesh);
    this.mesh = mesh; this.mat = mat; this.matBase = mat.color.clone();
    // light pool
    const n = world.quality?.pbr === false ? 2 : 4   /* 画質「低」 (main.js QUALITY) */;
    this.pool = [];
    for (let i = 0; i < n; i++) {
      const L = new THREE.PointLight('#ffd9a8', 0, RANGE, 2);
      L.position.set(0, -50, 0);
      L.castShadow = false;
      world.objects.add(L);
      this.pool.push({ L, lamp: null, k: 0 });
    }
    this.t = 0; this.pickT = 0;
  }

  /** Grid power 0..1 (blackout): dims the pooled lights and the lamp fixtures (colour only, no recompiles). */
  setPower(k) {
    this.power = k;
    if (this.mat) this.mat.color.copy(this.matBase).multiplyScalar(0.04 + 0.96 * k);
  }

  addRoom({ x0, z0, x1, z1, y0, h }) {
    const w = x1 - x0, d = z1 - z0;
    if (w * d < 6 || h < 2) return;
    const nx = Math.max(1, Math.round(w / SPACING)), nz = Math.max(1, Math.round(d / SPACING));
    let k = 0;
    for (let i = 0; i < nx && k < MAX_PER_ROOM; i++) for (let j = 0; j < nz && k < MAX_PER_ROOM; j++, k++) {
      this.lamps.push({
        x: x0 + (i + 0.5) * (w / nx), z: z0 + (j + 0.5) * (d / nz), y: y0 + h - 0.1,
        flk: Math.random() < 0.12, ph: Math.random() * 100,
      });
    }
  }

  update(dt, cam) {
    if (!this.pool) return;
    this.t += dt;
    this.pickT -= dt;
    if (this.pickT <= 0) {
      this.pickT = 0.25;
      const near = this.lamps
        .map((l) => ({ l, d: (l.x - cam.x) ** 2 + (l.z - cam.z) ** 2 + ((l.y - cam.y) * 2.5) ** 2 }))
        .filter((e) => e.d < PICK_R2).sort((a, b) => a.d - b.d).slice(0, this.pool.length).map((e) => e.l);
      // keep lights on lamps that are still wanted, hand the rest out
      for (const s of this.pool) if (s.lamp && !near.includes(s.lamp)) s.want = null; else s.want = s.lamp;
      for (const l of near) {
        if (this.pool.some((s) => s.want === l)) continue;
        const free = this.pool.find((s) => !s.want);
        if (free) free.want = l;
      }
    }
    for (const s of this.pool) {
      if (s.want !== s.lamp) {   // fade out, then jump to the new lamp
        s.k = Math.max(0, s.k - dt * 6);
        if (s.k <= 0) { s.lamp = s.want; if (s.lamp) s.L.position.set(s.lamp.x, s.lamp.y - 0.15, s.lamp.z); else s.L.position.set(0, -50, 0); }
      } else if (s.lamp) s.k = Math.min(1, s.k + dt * 3);
      let f = 1;
      if (s.lamp?.flk) { const x = this.t * 9 + s.lamp.ph; f = Math.sin(x) * Math.sin(x * 2.7) > 0.55 ? 0.25 : 1; }
      s.L.intensity = POWER * s.k * f * this.power;
    }
  }
}
