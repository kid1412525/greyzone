// ============================================================
// GREYZONE — indoor ceiling lights.
// Every roofed room built with World.shell() (world.js) gets ceiling lamp fixtures
// (one instanced, unlit mesh: no lighting cost) on a ~7 m grid. A small fixed pool of
// PointLights (never added/removed after creation: no shader recompiles) follows the
// lamps nearest to the camera, so the dark interiors around the player are lit.
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LV, EYE } from './light-volume.js';
import { styleOf } from './maps/interior.js';   // which lamp a room has
import { canvasTexture } from './utils.js';

const SPACING = 7;       // m between lamps
const MAX_PER_ROOM = 24;   // big halls: high-bay lamps further apart (see addRoom)
const RANGE = 9;         // light distance (m)
const PICK_R2 = 18 * 18; // only lamps this close to the camera get a light
const POWER = 14;        // PointLight intensity (decay 2)
const DEAD = { outskirts: 0.42, facility: 0.36, metro: 0.40, harbor: 0.42, launch: 0.42 };   // share of the fittings that no longer burn (every room keeps at least one): light and dark parts in a room
// colour of the glowing part, colour of the light: old tubes are greenish white, bulbs yellow
const TONE = { panel: ['#fff1d8', '#ffe6c6'], batten: ['#f0f7e4', '#eef2d6'], strip: ['#f2f6e2', '#f1f1d4'], bay: ['#fff0d0', '#ffe8c4'], pendant: ['#ffcd8c', '#ffbf78'], cage: ['#ffc884', '#ffb970'] };

// Point lights cast no shadows, so a lamp would also light the floor above it. Ceiling lamps carry the room left above them (m) in the fraction of their
// range (RANGE + gap / 100); there the light ends, and the ceiling itself gets less than the floor (housings and shades throw the light down).
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace('light.visible = ( light.color != vec3( 0.0 ) );', `float lampGap = ( pointLight.distance - ${RANGE.toFixed(1)} ) * 100.0;
		float lampOpen = step( 2.5, lampGap ); lampGap -= 3.0 * lampOpen;
		if ( lampGap > 0.04 && lampGap < 2.1 ) { float lampUp = - dot( lVector, viewMatrix[ 1 ].xyz ); light.color *= mix( 1.0, 0.13 + 0.27 * lampOpen, smoothstep( 0.0, 0.14, lampUp ) ) * ( 1.0 - smoothstep( lampGap + 0.05, lampGap + 0.16, lampUp ) ); }
		light.visible = ( light.color != vec3( 0.0 ) );`);

/** Where the ceiling lamps of a room hang: [[x, z], …] (same grid as addRoom). */
export function lampSpots({ x0, z0, x1, z1, h }) {
  const w = x1 - x0, d = z1 - z0, sp = Math.max(SPACING, h * 1.25), nx = Math.max(1, Math.round(w / sp)), nz = Math.max(1, Math.round(d / sp)), L = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) L.push([x0 + (i + 0.5) * (w / nx), z0 + (j + 0.5) * (d / nz)]);
  return L;
}

export class IndoorLights {
  constructor(world) {
    this.w = world;
    this.power = 1;          // 0..1 grid power (map events: 停電, src/map-events.js)
    this.lamps = [];
    for (const r of world.rooms || []) this.addRoom(r);
    if (!this.lamps.length) return;
    // fixtures by kind: batten (housing + glowing tube), panel (louvre light flush with a suspended ceiling), strip (reflector on chains), pendant (enamel
    // shade), cage (bulkhead lamp), bay (high-bay lamp of the halls: Blender prop + glowing disc)
    const hasBay = !!world.props?.has('baylamp'), mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6), toneMapped: false });
    const m = new THREE.Matrix4(), rot = new THREE.Matrix4(), of = (k) => this.lamps.filter((l) => l.kind === k);
    const put = (list, geo, mt, dy, shadow) => {
      if (!list.length) return null;
      const im = new THREE.InstancedMesh(geo, mt, list.length); im.castShadow = false; im.receiveShadow = !!shadow;
      const glow = mt === mat || mt === this.mat2 || mt === this.mat3, c = new THREE.Color();
      list.forEach((l, i) => { m.makeTranslation(l.x, l.y, l.z); if (l.rot) m.multiply(rot.makeRotationY(Math.PI / 2)); if (l.hang) m.multiply(rot.makeTranslation(-0.6, 0.02, 0)).multiply(rot.makeRotationFromEuler(new THREE.Euler(l.hang * 0.25, 0, -l.hang))).multiply(rot.makeTranslation(0.6, -0.02, 0)); m.multiply(rot.makeTranslation(0, dy, 0)); im.setMatrixAt(i, m); if (glow) im.setColorAt(i, l.dead ? c.set('#2c2c2a') : c.set(TONE[l.kind]?.[0] || '#ffe6c0')); });
      world.objects.add(im); return im;
    };
    const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (r, h, y = 0, x = 0, z = 0, r2 = r, seg = 16) => new THREE.CylinderGeometry(r, r2, h, seg).translate(x, y, z), lathe = (p, seg = 26) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), seg);
    if (world.quality?.pbr === false) this.mesh = put(this.lamps, new THREE.BoxGeometry(0.55, 0.05, 0.55), mat, 0.03);
    else {
      const wh = new THREE.MeshStandardMaterial({ color: '#b9b8b0', roughness: 0.6 }), steel = new THREE.MeshStandardMaterial({ color: '#6f7674', roughness: 0.5, metalness: 0.5 });
      const bat = of('batten'); put(bat, box(1.26, 0.075, 0.17), wh, 0.045, true); this.mesh = put(bat, box(1.16, 0.035, 0.085), mat, 0);
      const st = of('strip'); put(st, mergeGeometries([box(1.52, 0.05, 0.24, 0, 0.03), box(1.52, 0.09, 0.012, 0, 0, 0.125), box(1.52, 0.09, 0.012, 0, 0, -0.125), ...[-0.6, 0.6].map((x) => cyl(0.006, 0.9, 0.5, x, 0, 0.006, 5))]), wh, 0, true); put(st, mergeGeometries([box(1.46, 0.034, 0.034, 0, -0.012, 0.06), box(1.46, 0.034, 0.034, 0, -0.012, -0.06)]), mat, 0);
      const pd = of('pendant'); if (pd.length) {
        const enamel = new THREE.MeshStandardMaterial({ color: '#2f4a3e', roughness: 0.35, metalness: 0.2 });
        const shade = lathe([[0.215, -0.10], [0.20, -0.085], [0.12, -0.035], [0.05, 0.0], [0.045, 0.07], [0, 0.075]]), short = pd.filter((l) => !l.open), low = pd.filter((l) => l.open);
        put(short, mergeGeometries([shade, cyl(0.006, 0.62, 0.38, 0, 0, 0.006, 6), cyl(0.045, 0.03, 0.69)]), enamel, 0, true);
        for (const l of low) put([l], mergeGeometries([shade, cyl(0.006, l.top - l.y - 0.07, (l.top - l.y + 0.07) / 2, 0, 0, 0.006, 6), cyl(0.045, 0.03, l.top - l.y - 0.015)]), enamel, 0, true);
        const bowl = lathe([[0.05, -0.004], [0.075, -0.018], [0.115, -0.042], [0.155, -0.066], [0.195, -0.090], [0.21, -0.10]]), bc = []; for (let i = 0; i < bowl.attributes.position.count; i++) { const r = Math.hypot(bowl.attributes.position.getX(i), bowl.attributes.position.getZ(i)), k = 1.05 - 0.80 * Math.min(1, (r - 0.05) / 0.16) ** 0.7; bc.push(k, k * 0.92, k * 0.80); } bowl.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
        this.mat3 = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color(0.80, 0.80, 0.80), toneMapped: false }); put(pd, bowl, this.mat3, 0);   // the white inside of the shade: painted light, or the lamp 20 cm away would burn it out
        put(pd, new THREE.SphereGeometry(0.05, 14, 10).translate(0, -0.07, 0), mat, 0);
      }
      const cg = of('cage'); if (cg.length) {
        const rib = (a) => new THREE.TorusGeometry(0.098, 0.005, 5, 14, Math.PI).rotateZ(Math.PI).rotateY(a).translate(0, -0.03, 0);
        put(cg, mergeGeometries([cyl(0.125, 0.05, 0.07), cyl(0.105, 0.04, 0.03), rib(0), rib(Math.PI / 2), new THREE.TorusGeometry(0.1, 0.006, 5, 22).rotateX(Math.PI / 2).translate(0, -0.03, 0)]), steel, 0, true); put(cg, new THREE.SphereGeometry(0.076, 16, 8, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(1, 1.05, 1).translate(0, 0.0, 0), mat, 0);
      }
      const pn = of('panel'); if (pn.length) {
        const tex = canvasTexture(128, (c, W, H) => { c.fillStyle = '#b9b2a4'; c.fillRect(0, 0, W, H); for (const x of [0.17, 0.5, 0.83]) { const g = c.createLinearGradient((x - 0.13) * W, 0, (x + 0.13) * W, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); } c.fillStyle = 'rgba(70,66,60,0.55)'; for (let i = 0; i <= 8; i++) c.fillRect(0, i * H / 8 - 1, W, 2.4); for (let i = 0; i <= 3; i++) c.fillRect(i * W / 3 - 1.5, 0, 3, H); }, { repeat: 1 });
        this.mat2 = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.7, 1.7, 1.7), toneMapped: false });
        const fr = [[0, 0.29, 0.6, 0.024], [0, -0.29, 0.6, 0.024], [0.29, 0, 0.024, 0.6], [-0.29, 0, 0.024, 0.6]]; put(pn, mergeGeometries([-0.3, 0.3].flatMap((o) => fr.map(([x, z, w, d]) => box(w, 0.02, d, x + o, -0.006, z)))), wh, 0, true);
        put(pn, mergeGeometries([-0.3, 0.3].map((o) => new THREE.PlaneGeometry(0.56, 0.56).rotateX(Math.PI / 2).translate(o, -0.003, 0))), this.mat2, 0);
      }
      const bay = of('bay'); put(bay, hasBay ? new THREE.SphereGeometry(0.285, 22, 7, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38).scale(1, 0.62, 1) : new THREE.CylinderGeometry(0.17, 0.17, 0.02, 20), mat, hasBay ? -1.028 : 0);   // glass bowl in the mouth of the reflector
      if (hasBay) for (const l of bay) world.props.add('baylamp', l.x, l.y + 0.1 - 1.2, l.z, l.ph, { s: [1.15, 0.88, 1.15] });
    }
    this.mat = mat; this.matBase = mat.color.clone(); this.matBase2 = this.mat2?.color.clone(); this.matBase3 = this.mat3?.color.clone();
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
    for (const m of this.w.powerMats || []) m.emissiveIntensity = (m.userData.lit ??= m.emissiveIntensity) * (0.03 + 0.97 * k);   // canopy and door lamps
    if (this.mat) this.mat.color.copy(this.matBase).multiplyScalar(0.04 + 0.96 * k);
    if (this.mat3) this.mat3.color.copy(this.matBase3).multiplyScalar(0.05 + 0.95 * k);
    if (this.mat2) this.mat2.color.copy(this.matBase2).multiplyScalar(0.06 + 0.94 * k);
  }

  addRoom(r) {
    const { x0, z0, x1, z1, y0, h } = r, w = x1 - x0, d = z1 - z0;
    if (w * d < 6 || h < 2 || r.shell) return;                         // shell: its parts are listed as rooms of their own
    const S = styleOf(r), kind = r.tent ? 'strip' : S?.lamp && (S.lamp !== 'bay' || h > 5) ? S.lamp : h > 5 ? 'bay' : 'batten', drop = { strip: h > 4 ? 0.95 : 0.3, pendant: h > 4 ? 0.95 : 0.72 }[kind] || 0, G = 0.6;
    const sp = Math.max(SPACING, h * 1.25), nx = Math.max(1, Math.round(w / sp)), nz = Math.max(1, Math.round(d / sp));
    let k = 0; const first = this.lamps.length;
    if (S?.lampAt && this.w.props?.on) {                                 // hung where the light was wanted, on cords as long as it takes; paper, wood and low ceilings around them take more of the light than a hall does
      for (const [dx, dz, dy, dead] of S.lampAt) { const x = x0 + dx, z = z0 + dz, y = y0 + dy, t = this.w.phys?.raycast(x, y + 0.3, z, 0, 1, 0, 6)?.t; this.lamps.push({ x, z, y, kind, p: 0.62, r: 7.5, rot: false, top: t ? y + 0.3 + t : y0 + h, y0, dead: !!dead, open: 1, flk: false, ph: Math.random() * 100 }); }
      return;
    }
    for (let i = 0; i < nx && k < MAX_PER_ROOM; i++) for (let j = 0; j < nz && k < MAX_PER_ROOM; j++, k++) {
      let x = x0 + (i + 0.5) * (w / nx), z = z0 + (j + 0.5) * (d / nz); const turn = kind === 'panel' ? w > d : d > w;
      if (kind === 'panel') { x = turn ? (Math.floor(x / G) + 0.5) * G : Math.round(x / G) * G; z = turn ? Math.round(z / G) * G : (Math.floor(z / G) + 0.5) * G; }   // on the grid of the ceiling panels
      if (this.w.skyHoles?.some((q) => x > q[0] - 0.4 && x < q[2] + 0.4 && z > q[1] - 0.4 && z < q[3] + 0.4)) continue;      // the roof is gone there
      this.lamps.push({
        x, z, y: r.ceilY != null ? r.ceilY - (kind === 'panel' ? 0.004 : 0.085) : y0 + h - 0.1 - drop, kind, p: Math.max(1, (h / 3.2) ** 1.7), r: Math.max(8.5, h * 1.9),   // power / reach in the light volume (high-bay lamps)
        bay: kind === 'bay', rot: turn, top: y0 + h, y0,
        flk: Math.random() < 0.12, ph: Math.random() * 100,
      });
    }
    if (kind === 'pendant' || kind === 'strip') for (const l of this.lamps.slice(first)) { const t = this.w.phys?.raycast(l.x, l.y + 0.05, l.z, 0, 1, 0, drop + 0.8)?.t, d = t ? t + 0.05 - drop : 0; if (d > 0.01 && d < 0.6) l.y += d; }   // cords and chains end at the ceiling that is really there
    const mine = this.lamps.slice(first), off = this.w.lampOff, hang = () => { if (!this.w.hash || /^(cage|bay|pendant|strip)$/.test(kind)) return; for (const l of mine) if (l.dead && r.x1 - r.x0 > 2.5 && this.w.hash(l.x, l.z, 8) < 0.34) l.hang = 0.28 + 0.38 * this.w.hash(l.z, l.x, 9); };   // some of the dead ones came down at one end
    if (off && mine.some((l) => off(l) != null)) { for (const l of mine) l.dead = !!off(l); hang(); return; }   // a map may choose them itself
    const out = this.w.props?.on ? Math.floor(mine.length * (r.dead ?? DEAD[this.w.mapId] ?? 0) * (kind === 'bay' ? 0.7 : 1) + 0.3) : 0;
    if (out && this.w.hash) for (const l of [...mine].sort((a, b) => this.w.hash(b.x, b.z, 5) - this.w.hash(a.x, a.z, 5)).slice(0, Math.min(out, mine.length - 1))) l.dead = true;
    hang();
  }

  update(dt, cam) {
    if (!this.pool) return;
    this.t += dt;
    this.pickT -= dt;
    if (this.pickT <= 0) {
      this.pickT = 0.25;
      const inside = (this.w.rooms || []).some((r) => !r.shell && cam.x > r.x0 && cam.x < r.x1 && cam.z > r.z0 && cam.z < r.z1 && cam.y > r.y0 && cam.y < r.y0 + r.h);   // indoors: no light for the rooms upstairs
      const near = this.lamps
        .map((l) => ({ l, d: (l.x - cam.x) ** 2 + (l.z - cam.z) ** 2 + ((l.y - cam.y) * 2.5) ** 2 }))
        .filter((e) => !e.l.dead && !(e.l.bay && LV.uLVOn.value > 0) && e.d < PICK_R2 && !(inside && e.l.y0 > cam.y + 0.4)).sort((a, b) => a.d - b.d).slice(0, this.pool.length).map((e) => e.l);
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
        if (s.k <= 0) { s.lamp = s.want; if (s.lamp) { s.L.position.set(s.lamp.x, s.lamp.y - 0.15, s.lamp.z); s.L.color.set(TONE[s.lamp.kind]?.[1] || '#ffd9a8'); s.L.distance = RANGE + 0.01 * Math.min(2, Math.max(0.05, s.lamp.top - s.lamp.y + 0.15)) + (s.lamp.open ? 0.03 : 0); } else s.L.position.set(0, -50, 0); }
      } else if (s.lamp) s.k = Math.min(1, s.k + dt * 3);
      let f = 1;
      if (s.lamp?.flk) { const x = this.t * 9 + s.lamp.ph; f = Math.sin(x) * Math.sin(x * 2.7) > 0.55 ? 0.25 : 1; }
      s.L.intensity = POWER * (LV.uLVOn.value > 0 ? 0.55 / EYE.K : 1) * s.k * f * this.power * (s.lamp?.open ? 0.85 : 1);   // the light volume carries the rest
    }
  }
}
