import * as THREE from 'three';
import { rand, glowTexture, canvasTexture } from './utils.js';

class Pool {
  constructor(scene, max, additive) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4); this.base = new Float32Array(max * 4);
    this.size = new Float32Array(max); this.s0 = new Float32Array(max); this.s1 = new Float32Array(max);
    this.life = new Float32Array(max); this.ml = new Float32Array(max); this.grav = new Float32Array(max); this.drag = new Float32Array(max);
    this.gy = new Float32Array(max);   // ground height under a puff: it fades out just above it instead of being cut by the floor
    const g = new THREE.BufferGeometry();
    this.aP = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aC = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    this.aS = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    this.aG = new THREE.BufferAttribute(this.gy, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aP); g.setAttribute('pcolor', this.aC); g.setAttribute('psize', this.aS); g.setAttribute('pgy', this.aG);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: `attribute vec4 pcolor; attribute float psize; attribute float pgy; uniform float uScale; varying vec4 vC; varying vec2 vG;
        #include <fog_pars_vertex>
        void main(){ vC = pcolor; vec4 mvPosition = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mvPosition; gl_PointSize = max(1.0, psize*uScale/-mvPosition.z);
          vG = vec2((modelMatrix*vec4(position,1.0)).y - pgy, psize*viewMatrix[1].y);
        #include <fog_vertex>
        }`,
      fragmentShader: additive
        ? `varying vec4 vC; void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.0,d); gl_FragColor=vec4(vC.rgb*a*a*vC.a,1.0); }`
        : `varying vec4 vC; varying vec2 vG; uniform vec3 uLight;
          #include <fog_pars_fragment>
          void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.15,d)*smoothstep(0.0,0.35,vG.x+(0.5-gl_PointCoord.y)*vG.y); gl_FragColor=vec4(vC.rgb*uLight, a*vC.a);
          #include <fog_fragment>
          }`,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 600 }, uLight: { value: new THREE.Color(1, 1, 1) } }]),
      fog: !additive, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    g.setDrawRange(0, 0);
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, r, g, b, a, life, s0, s1, grav = 0, drag = 1, gy = -1e4) {
    let i = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max);
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.base.set([r, g, b, a], i * 4);
    this.life[i] = this.ml[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.grav[i] = grav; this.drag[i] = drag; this.gy[i] = gy;
  }
  cp(d, s) {
    for (let k = 0; k < 3; k++) { this.pos[d * 3 + k] = this.pos[s * 3 + k]; this.vel[d * 3 + k] = this.vel[s * 3 + k]; }
    for (let k = 0; k < 4; k++) this.base[d * 4 + k] = this.base[s * 4 + k];
    this.life[d] = this.life[s]; this.ml[d] = this.ml[s]; this.s0[d] = this.s0[s]; this.s1[d] = this.s1[s]; this.grav[d] = this.grav[s]; this.drag[d] = this.drag[s]; this.gy[d] = this.gy[s];
  }
  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.n--; if (i !== this.n) this.cp(i, this.n); continue; }
      const dr = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= dr; this.vel[i * 3 + 2] *= dr; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * dr - this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const t = 1 - this.life[i] / this.ml[i];
      const f = t < 0.08 ? t / 0.08 : 1 - (t - 0.08) / 0.92;
      this.col[i * 4] = this.base[i * 4]; this.col[i * 4 + 1] = this.base[i * 4 + 1]; this.col[i * 4 + 2] = this.base[i * 4 + 2]; this.col[i * 4 + 3] = this.base[i * 4 + 3] * f;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      i++;
    }
    this.points.geometry.setDrawRange(0, this.n);
    this.aP.needsUpdate = this.aC.needsUpdate = this.aS.needsUpdate = this.aG.needsUpdate = true;
  }
}

const SURF = {
  concrete: { dust: [0.55, 0.53, 0.5], spark: false, sfx: 'impact_concrete' },
  metal: { dust: [0.45, 0.45, 0.45], spark: true, sfx: 'impact_metal' },
  wood: { dust: [0.5, 0.4, 0.28], spark: false, sfx: 'impact_wood' },
  dirt: { dust: [0.45, 0.4, 0.32], spark: false, sfx: 'impact_dirt' },
};

/** Smoke sprite in the light of the raid (Effects.light). glow 0..1 = share lit by its own flare. */
export function litSmoke(mat, base, air, glow = 0) {
  if (air) mat.color.setRGB(base.r * (air.r + (1 - air.r) * glow), base.g * (air.g + (1 - air.g) * glow), base.b * (air.b + (1 - air.b) * glow));
}

export class Effects {
  constructor(scene, audio) {
    this.scene = scene;
    this.audio = audio;
    this.add = new Pool(scene, 3000, true);
    this.norm = new Pool(scene, 3000, false);
    this.light = this.norm.mat.uniforms.uLight.value;   // shared with the smoke grenade clouds (throwables.js)
    // bullet hole decals
    const holeTex = canvasTexture(64, (ctx, w) => {
      const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, 'rgba(10,10,10,1)'); g.addColorStop(0.25, 'rgba(20,18,16,0.95)'); g.addColorStop(0.45, 'rgba(60,55,50,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
    });
    this.decalMax = 400; this.decalI = 0;
    this.decals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.12),
      new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), this.decalMax);
    this.decals.count = 0; this.decals.frustumCulled = false;
    scene.add(this.decals);
    // burn marks of explosions: soft irregular soot, own texture (a bullet hole scaled up looked like a hole in the ground)
    const scorchTex = canvasTexture(256, (ctx, w) => {
      const c = w / 2, blob = (x, y, r, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(12,10,8,${a})`); g.addColorStop(1, 'rgba(12,10,8,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
      blob(c, c, w * 0.4, 0.5);
      for (let i = 0; i < 70; i++) { const a = rand(0, 6.283), d = Math.random() ** 0.7 * w * 0.3; blob(c + Math.cos(a) * d, c + Math.sin(a) * d, rand(w * 0.03, w * 0.11), rand(0.06, 0.2)); }
      for (let i = 0; i < 46; i++) { const a = rand(0, 6.283), n = 6; for (let k = 0; k < n; k++) { const d = w * (0.16 + (0.32 * k) / n * rand(0.6, 1)); blob(c + Math.cos(a) * d, c + Math.sin(a) * d, w * 0.02 * (1.5 - k / n), 0.16 * (1 - k / n)); } }   // rays thrown outwards
    });
    this.scorchMax = 24; this.scorchI = 0;
    this.scorches = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, 3),
      new THREE.MeshBasicMaterial({ map: scorchTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), this.scorchMax);
    this.scorches.count = 0; this.scorches.frustumCulled = false;
    scene.add(this.scorches);
    // tracers
    this.tracers = [];
    this.tMax = 64;
    this.tPos = new Float32Array(this.tMax * 6);
    this.tCol = new Float32Array(this.tMax * 6);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(this.tPos, 3).setUsage(THREE.DynamicDrawUsage));
    tg.setAttribute('color', new THREE.BufferAttribute(this.tCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.tLines = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tLines.frustumCulled = false;
    scene.add(this.tLines);
    // flash lights pool
    this.lights = [];
    for (let i = 0; i < 3; i++) { const l = new THREE.PointLight('#ffb060', 0, 14, 2); l.userData.t = 0; scene.add(l); this.lights.push(l); }
    this.sprites = [];
    this.casings = [];
    this.casingGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.03, 5);
    this.casingMat = new THREE.MeshStandardMaterial({ color: '#c8a050', metalness: 0.9, roughness: 0.3 });
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._n = new THREE.Vector3(); this._s = new THREE.Vector3(1, 1, 1);
  }

  /** New raid / map switch: nothing from the last one stays in the air (called by Game.startRaid). */
  clear() {
    for (const p of [this.add, this.norm]) { p.n = 0; p.points.geometry.setDrawRange(0, 0); }
    this.decals.count = 0; this.decalI = 0; this.scorches.count = 0; this.scorchI = 0;
    this.tracers.length = 0; this.tLines.geometry.setDrawRange(0, 0);
    for (const l of this.lights) { l.userData.t = 0; l.intensity = 0; }
    for (const s of this.sprites) { this.scene.remove(s.s); s.s.material.dispose(); }
    this.sprites.length = 0;
    for (const c of this.casings) this.scene.remove(c.m);
    this.casings.length = 0;
  }

  /** Brightness of the surroundings (weather.js, every frame). Smoke and dust are unlit sprites: without it they glow white at night. */
  setLight(c) { this.light.copy(c); }

  setScale(s) { this.add.mat.uniforms.uScale.value = s; this.norm.mat.uniforms.uScale.value = s; }

  flashLight(pos, intensity = 25, dur = 0.05, color = '#ffb060') {
    const l = this.lights.reduce((a, b) => (a.userData.t < b.userData.t ? a : b));
    l.position.copy(pos); l.color.set(color); l.userData.t = dur; l.userData.dur = dur; l.userData.peak = intensity;
  }

  muzzleWorld(pos, dir) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffc070', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    s.position.copy(pos); s.scale.setScalar(0.7);
    this.scene.add(s); this.sprites.push({ s, t: 0, dur: 0.05 });
    this.flashLight(pos, 18, 0.05);
    for (let i = 0; i < 4; i++) this.norm.spawn(pos.x, pos.y, pos.z, dir.x * 2 + rand(-0.4, 0.4), dir.y * 2 + rand(0, 0.6), dir.z * 2 + rand(-0.4, 0.4), 0.6, 0.6, 0.6, 0.25, rand(0.4, 0.8), 0.15, 0.6, -0.2, 2);
  }

  impact(hit, ox, oy, oz, dx, dy, dz, surface = 'concrete', withSound = true) {
    const S = SURF[surface] || SURF.concrete;
    const p = this._v.set(ox + dx * hit.t, oy + dy * hit.t, oz + dz * hit.t);
    const n = this._n.set(hit.nx, hit.ny, hit.nz);
    // dust puff
    for (let i = 0; i < 8; i++) {
      this.norm.spawn(p.x, p.y, p.z, n.x * rand(0.5, 2.5) + rand(-0.6, 0.6), n.y * rand(0.5, 2.5) + rand(0, 0.8), n.z * rand(0.5, 2.5) + rand(-0.6, 0.6),
        S.dust[0], S.dust[1], S.dust[2], 0.6, rand(0.4, 0.9), 0.05, 0.35, 1.5, 3);
    }
    for (let i = 0; i < 5; i++) this.norm.spawn(p.x, p.y, p.z, n.x * rand(2, 5) + rand(-2, 2), n.y * rand(2, 5) + rand(0, 3), n.z * rand(2, 5) + rand(-2, 2), S.dust[0] * 0.6, S.dust[1] * 0.6, S.dust[2] * 0.6, 1, rand(0.3, 0.6), 0.025, 0.02, 12, 0.5);
    if (S.spark) for (let i = 0; i < 10; i++) this.add.spawn(p.x, p.y, p.z, n.x * rand(1, 6) + rand(-3, 3), n.y * rand(1, 6) + rand(-1, 3), n.z * rand(1, 6) + rand(-3, 3), 4, 2.6, 1.2, 1, rand(0.1, 0.3), 0.03, 0.01, 10, 1);
    // decal
    this._q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    const rq = new THREE.Quaternion().setFromAxisAngle(n, Math.random() * 6.28);
    this._q.premultiply(rq);
    const dp = p.clone().addScaledVector(n, 0.005);
    this._s.setScalar(rand(0.7, 1.2));
    this._m.compose(dp, this._q, this._s);
    this.decals.setMatrixAt(this.decalI, this._m);
    this.decalI = (this.decalI + 1) % this.decalMax;
    this.decals.count = Math.min(this.decalMax, this.decals.count + 1);
    this.decals.instanceMatrix.needsUpdate = true;
    if (withSound) this.audio?.sfx(S.sfx, { pos: { x: p.x, y: p.y, z: p.z }, volume: 0.7, pitch: rand(0.9, 1.1) });
  }

  /** Burn mark lying on a surface (matrix = position + orientation, scale 1 = 3 m wide). */
  scorch(m) {
    this.scorches.setMatrixAt(this.scorchI, m);
    this.scorchI = (this.scorchI + 1) % this.scorchMax;
    this.scorches.count = Math.min(this.scorchMax, this.scorches.count + 1);
    this.scorches.instanceMatrix.needsUpdate = true;
  }

  blood(p, dir, amount = 1) {
    for (let i = 0; i < 14 * amount; i++) {
      this.norm.spawn(p.x, p.y, p.z, dir.x * rand(0.5, 3) + rand(-1, 1), rand(-0.5, 1.5), dir.z * rand(0.5, 3) + rand(-1, 1), 0.35, 0.02, 0.02, 0.9, rand(0.3, 0.7), 0.04, 0.12, 9, 1);
    }
    for (let i = 0; i < 4; i++) this.norm.spawn(p.x, p.y, p.z, dir.x * 0.6 + rand(-0.3, 0.3), rand(0, 0.4), dir.z * 0.6 + rand(-0.3, 0.3), 0.3, 0.02, 0.02, 0.5, rand(0.4, 0.8), 0.1, 0.4, 0.5, 3);
  }

  armorSpark(p) {
    for (let i = 0; i < 12; i++) this.add.spawn(p.x, p.y, p.z, rand(-3, 3), rand(-1, 3), rand(-3, 3), 4, 3, 1.6, 1, rand(0.08, 0.2), 0.03, 0.01, 6, 1);
  }

  tracer(from, to, color = [1.0, 0.75, 0.4]) {
    const dir = to.clone().sub(from);
    const dist = dir.length();
    if (dist < 2) return;
    dir.divideScalar(dist);
    if (this.tracers.length >= this.tMax) this.tracers.shift();
    this.tracers.push({ from: from.clone(), dir, dist, t: 0, color, speed: 380, len: Math.min(7, dist * 0.4) });
  }

  casing(pos, vel) {
    let c;
    if (this.casings.length > 30) { c = this.casings.shift(); } else { c = { m: new THREE.Mesh(this.casingGeo, this.casingMat) }; this.scene.add(c.m); }
    c.m.position.copy(pos); c.v = vel.clone(); c.t = 0; c.clinked = false; c.w = new THREE.Vector3(rand(-20, 20), rand(-20, 20), rand(-20, 20));
    c.m.visible = true;
    this.casings.push(c);
  }

  update(dt, phys) {
    this.add.update(dt); this.norm.update(dt);
    for (const l of this.lights) {
      if (l.userData.t > 0) { l.userData.t -= dt; l.intensity = l.userData.peak * Math.max(0, l.userData.t / l.userData.dur); } else l.intensity = 0;
    }
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const s = this.sprites[i]; s.t += dt;
      s.s.material.opacity = 1 - s.t / s.dur;
      if (s.t >= s.dur) { this.scene.remove(s.s); s.s.material.dispose(); this.sprites.splice(i, 1); }
    }
    // tracers
    let k = 0;
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.t += dt;
      const head = tr.t * tr.speed;
      const tail = head - tr.len;
      if (tail > tr.dist) { this.tracers.splice(i, 1); continue; }
      const a = Math.max(0, tail), b = Math.min(tr.dist, head);
      if (b <= a) continue;
      const f = tr.from, d = tr.dir;
      this.tPos.set([f.x + d.x * a, f.y + d.y * a, f.z + d.z * a, f.x + d.x * b, f.y + d.y * b, f.z + d.z * b], k * 6);
      this.tCol.set([0, 0, 0, tr.color[0] * 3, tr.color[1] * 3, tr.color[2] * 3], k * 6);
      k++;
    }
    this.tLines.geometry.setDrawRange(0, k * 2);
    this.tLines.geometry.attributes.position.needsUpdate = true;
    this.tLines.geometry.attributes.color.needsUpdate = true;
    for (const c of this.casings) {
      if (c.t > 4) { c.m.visible = false; continue; }
      c.t += dt;
      c.v.y -= 9.8 * dt;
      c.m.position.addScaledVector(c.v, dt);
      c.m.rotation.x += c.w.x * dt; c.m.rotation.z += c.w.z * dt;
      const g = phys ? phys.groundAt(c.m.position.x, c.m.position.z, 0.01, c.m.position.y + 0.05, 0.1) : 0;
      if (c.m.position.y < g + 0.01) {
        c.m.position.y = g + 0.01;
        if (c.v.y < -1 && !c.clinked) { c.clinked = true; this.audio?.sfx('impact_metal', { pos: c.m.position, volume: 0.12, pitch: 2.2 }); }
        c.v.y = Math.abs(c.v.y) * 0.3; c.v.x *= 0.5; c.v.z *= 0.5; c.w.multiplyScalar(0.5);
      }
    }
  }
}
