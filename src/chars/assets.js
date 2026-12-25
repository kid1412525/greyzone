// ============================================================
// GREYZONE — people: files, texture atlas and mesh building.
//   public/models/chars/chars.json   directory (tools/chars/build.mjs): skeleton, parts, clips
//   public/models/chars/*.bin        quantised parts (three levels each) and motion clips
//   public/textures/chars/*_{c,n}    colour | normal X, normal Y, roughness (, metal) side by side
// Everybody is one skinned mesh with one material: the parts a person wears are merged when they appear, their pictures
// live in one atlas that is filled on the GPU as they are needed. Vertex colour = tint of the cloth, its alpha = blood.
// ============================================================
import * as THREE from 'three';

const BASE = (import.meta.env && import.meta.env.BASE_URL) || '/', MODELS = BASE + 'models/chars/', TEX = BASE + 'textures/chars/';
export const DATA = { J: null, bin: new Map(), ready: false, failed: false };
/** A shaky connection must not leave somebody without clothes: everything is asked for up to four times. */
const again = async (job) => { for (let n = 0; ; n++) try { return await job(); } catch (e) { if (n > 2) throw e; await new Promise((q) => setTimeout(q, 400 * 3 ** n)); } };
const grab = (f, t) => again(() => fetch(MODELS + f).then((r) => { if (!r.ok) throw new Error(`${f} ${r.status}`); return r[t](); }));
export const DUST = { value: 0 };   // 1 on the moon: grey dust from the boots upwards
/** What a map leaves on people: colour of the dirt; wetness (rain 0..1, height of the waterline in metres, damp all over 0..1); what settles on shoulders and packs (colour, amount). */
const SOIL = { value: new THREE.Vector3(0.112, 0.094, 0.070) }, WET = { value: new THREE.Vector3() }, TOP = { value: new THREE.Vector4() }, UNDER = { value: 0 };   // UNDER: share of the light of the sky that reaches people inside the dam (the walls there do the same, maps/dam-kit.js tubeLit)

const PLACES = { outskirts: {}, facility: { soil: [0.118, 0.114, 0.106], wet: [0, 0.12, 0], top: [0.56, 0.60, 0.66, 0.72] }, metro: { soil: [0.074, 0.070, 0.063], wet: [0, 0.15, 0.10] }, harbor: { soil: [0.098, 0.078, 0.060], wet: [0, 0.13, 0.12] }, dam: { soil: [0.088, 0.084, 0.062], wet: [0, 0.20, 0.10], under: 0.42 }, space: { soil: [0.105, 0.103, 0.098] } };
let placed = '';
/** Call with the id of the map (none: indoors, clean) and whether it rains. */
export function place(map, rain = false) { const k = `${map || ''}|${!!rain}`; if (k === placed) return; placed = k; const P = PLACES[map] || {}, w = P.wet || [0, 0, 0]; SOIL.value.fromArray(P.soil || [0.112, 0.094, 0.070]); if (rain && map !== 'space' && map !== 'metro') WET.value.set(1, Math.max(0.20, w[1]), Math.max(0.35, w[2])); else WET.value.fromArray(w); TOP.value.fromArray(P.top || [0, 0, 0, 0]); UNDER.value = P.under || 0; }
let pending = null; const LATER = new Set(['suit']);   // only fetched by the map that needs it
/** An extra file of parts (space suits). */
const more = new Map();
export const loadMore = (f) => { let q = more.get(f); if (!q) more.set(f, q = loadChars().then(async () => { if (!DATA.bin.has(f)) DATA.bin.set(f, await grab(f + '.bin', 'arrayBuffer')); return DATA; }).catch((e) => { more.delete(f); throw e; })); return q; };
/** File that a list of parts still needs, if any. */
export const missing = (list) => list.map((o) => DATA.J.parts[o.part]?.f).find((f) => f && !DATA.bin.has(f));
/** Loads the directory, the motion clips and the parts (once per page). */
export function loadChars() {
  return (pending ||= (async () => { const J = await grab('chars.json', 'json'), files = [...new Set(Object.values(J.parts).map((p) => p.f)), 'clips'].filter((f) => !LATER.has(f)); await Promise.all(files.map(async (f) => DATA.bin.set(f, await grab(f + '.bin', 'arrayBuffer')))); DATA.J = J; DATA.ready = true; window.dispatchEvent(new Event('gz-chars')); return DATA; })().catch((e) => { DATA.failed = true; console.warn('[chars]', e?.message || e); return DATA; }));
}

// ---------------------------------------------------------------- parts
const decoded = new Map();
/** Geometry arrays of a part level (0 near … 2 far). A level can have a file of its own (`f`): until that is there the next coarser one is used. */
export function partLevel(name, lod) {
  const P = DATA.J.parts[name]; if (!P || !DATA.bin.has(P.f)) return null; let l = Math.min(lod, P.l.length - 1); while (P.l[l].f && !DATA.bin.has(P.l[l].f)) l++; const k = name + ':' + l; let g = decoded.get(k); if (g) return g; const L = P.l[l], b = DATA.bin.get(L.f || P.f), q = new Uint16Array(b, L.o[0], L.v * 3), p = new Float32Array(L.v * 3), n = new Int8Array(b, L.o[1], L.v * 4), u = new Uint16Array(b, L.o[2], L.v * 2), zone = new Uint8Array(L.v), uv = new Float32Array(L.v * 2);
  for (let i = 0; i < L.v; i++) { for (let c = 0; c < 3; c++) p[i * 3 + c] = L.lo[c] + q[i * 3 + c] * L.sz[c] / 65535; zone[i] = n[i * 4 + 3]; uv[i * 2] = u[i * 2] / 65535; uv[i * 2 + 1] = u[i * 2 + 1] / 65535; }
  decoded.set(k, g = { v: L.v, i: L.i, p, n, uv, zone, si: new Uint8Array(b, L.o[3], L.v * 4), sw: new Uint8Array(b, L.o[4], L.v * 4), idx: new Uint16Array(b, L.o[5], L.i), tex: P.tex }); return g;
}

// ---------------------------------------------------------------- atlas
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FS = `uniform sampler2D t; uniform float n; varying vec2 vUv; void main(){ vec2 vUv = vec2(vUv.x, 1.0 - vUv.y); if (n < 0.5) { gl_FragColor = texture2D(t, vUv); return; } vec2 s = vec2(1.0 / n, 1.0); float x = texture2D(t, vUv * s).r, y = texture2D(t, (vUv + vec2(1.0, 0.0)) * s).r, r = texture2D(t, (vUv + vec2(2.0, 0.0)) * s).r, m = n > 3.5 ? texture2D(t, (vUv + vec2(3.0, 0.0)) * s).r : 0.0; gl_FragColor = vec4(x, y, r, m); }`;
const U = 8, R = 12;   // columns and rows of units; a body takes 2 x 2 units, a face or a gun one. The traders keep 34 units all the time, a raid with several bosses wants 50 more
export class CharAtlas {
  constructor(renderer, size = 4096) {
    this.r = renderer; this.size = size; const mk = (s, srgb) => { const t = new THREE.WebGLRenderTarget(s, s * R / U, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace }); t.texture.anisotropy = 4; return t; };
    this.c = mk(size, true); this.n = mk(size / 2, false); this.free = new Set(Array.from({ length: U * R }, (_, i) => i)); this.cells = new Map(); this.use = 0;
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null }, n: { value: 0 } }, vertexShader: VS, fragmentShader: FS, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false })); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); this.cam = new THREE.Camera(); this.clear(); this.c.texture.generateMipmaps = this.n.texture.generateMipmaps = false;   // from here on every picture is drawn into each level of its own place: making the whole chain anew took the card 20 ms and more
    const noise = noiseTexture(); this.mats = [0, 1].map((far) => [0, 1].map((cut) => charMaterial(this, noise, !!far, !!cut))); this.mat = this.mats[0][0]; this.noise = noise; this.jobs = []; this.slow = 0;
  }
  /** Work that can wait, a little of it every frame: pictures (each is one step) and the finer shapes of people (generators, see mergeParts). */
  later(job) { this.jobs.push(job); if (!this.raf) this.raf = requestAnimationFrame(this.tick ||= () => this.work()); }
  work(ms = 2.5) {
    this.raf = 0; const t = performance.now(), many = this.jobs.length > 12, slow = Math.min(100, t - (this.worked || t)) / 4; this.worked = t; let u = t, drawn = 0; while (this.jobs.length && u - t < ms) { let at = 0, best = 1e9; for (let i = 0; i < this.jobs.length; i++) { const q = this.jobs[i], d = q.gpu ? -1 : q.near ? q.near() : 50; if (d < best) { best = d; at = i; } } if (best < 16) ms = Math.max(ms, 6, slow);   // pictures first (without them clothes are grey), then the shapes of those who stand nearest; somebody close by may take more of the frame
      const j = this.jobs[at]; let done = true; try { done = j.next().done; } catch (e) { console.warn('[chars]', e); } if (done) this.jobs.splice(at, 1); const n = performance.now(); this.slow = Math.max(this.slow, n - u); u = n; if (done && j.gpu && ++drawn >= (many ? 3 : 1)) break; }
    if (this.jobs.length) this.raf = requestAnimationFrame(this.tick);
  }
  /** Everything at once (behind a loading screen). */
  flush() { while (this.jobs.length) { const j = this.jobs.shift(); try { while (!j.next().done); } catch (e) { console.warn('[chars]', e); } } }
  clear() { const r = this.r, p = r.getRenderTarget(), c = new THREE.Color(), a = r.getClearAlpha(); r.getClearColor(c); r.setRenderTarget(this.c); r.setClearColor(0x808080, 1); r.clear(true, false, false); r.setRenderTarget(this.n); r.setClearColor(new THREE.Color().setRGB(0.5, 0.5, 0.85, THREE.LinearSRGBColorSpace), 0); r.clear(true, false, false); r.setClearColor(c, a); r.setRenderTarget(p); }
  /** Place in the atlas for a picture: { x, y, s } in 0..1 (y up). Loads it on first use. */
  cell(name, units = 1) {
    let c = this.cells.get(name); if (c) { c.used = ++this.use; return c; } let at = this.find(units); if (at < 0) { this.evict(units); at = this.find(units); } if (at < 0) {   // no room at all: borrow a picture of the same sort for now rather than paint over somebody's clothes
      const sort = (n) => (/^gun/.test(n) ? 1 : /^(face|bala)/.test(n) ? 2 : units); console.warn('[chars] atlas full', name); for (const [k, q] of this.cells) if (sort(k) === sort(name) && q.units === units) { return q; } return this.cells.values().next().value; }
    const X = at % U, Y = Math.floor(at / U); for (let j = 0; j < units; j++) for (let i = 0; i < units; i++) this.free.delete((Y + j) * U + X + i); c = { x: X / U, y: Y / R, sx: units / U, sy: units / R, units, at, used: ++this.use, refs: 0, ok: false }; this.cells.set(name, c); this.prime(c, DATA.J.mean?.[name]);
    c.load = Promise.all(['c', 'n'].map((k) => image(`${name}_${k}`))).then(([a, b]) => new Promise((done) => { const A = this, own = () => A.cells.get(name) === c, job = (function* () { if (own()) A.draw(A.c, a, c, 0); yield; if (own()) A.draw(A.n, b, c, b ? Math.max(3, Math.round(b.width / b.height)) : 3); c.ok = true; done(); })(); job.gpu = true; A.later(job); })); return c;
  }
  /** Fills a place with the mean colour of the picture that is on its way, so nobody has a grey face or somebody else's clothes in the meantime. */
  prime(c, mean) {
    const r = this.r, p = r.getRenderTarget(), old = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); for (const [rt, col, al] of [[this.c, new THREE.Color(mean ? '#' + mean : 0x808080), 1], [this.n, new THREE.Color().setRGB(0.5, 0.5, 0.85, THREE.LinearSRGBColorSpace), 0]]) {
      const S = rt.width, w = Math.round(c.sx * S); rt.scissorTest = true; r.setClearColor(col, al); for (let l = 0; w >> l; l++) { rt.scissor.set(Math.round(c.x * S) >> l, Math.round(c.y * rt.height) >> l, w >> l, w >> l); r.setRenderTarget(rt, 0, l); r.clear(true, false, false); } rt.scissorTest = false; rt.scissor.set(0, 0, S, rt.height); }
    r.setClearColor(old, a); r.setRenderTarget(p);
  }
  find(n) { for (let y = 0; y + n <= R; y += n) for (let x = 0; x + n <= U; x += n) { let ok = true; for (let j = 0; j < n && ok; j++) for (let i = 0; i < n; i++) if (!this.free.has((y + j) * U + x + i)) { ok = false; break; } if (ok) return y * U + x; } return -1; }
  /** Throws out pictures nobody on the map wears any more, oldest first. */
  evict(n) { for (const [k, c] of [...this.cells].filter((e) => !e[1].refs).sort((a, b) => a[1].used - b[1].used)) { this.cells.delete(k); const X = c.at % U, Y = Math.floor(c.at / U); for (let j = 0; j < c.units; j++) for (let i = 0; i < c.units; i++) this.free.add((Y + j) * U + X + i); if (this.find(n) >= 0) return; } }
  draw(rt, img, c, n) {
    if (!img) return; const r = this.r, t = new THREE.Texture(img); t.colorSpace = n ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 1; t.flipY = false; t.needsUpdate = true; const u = this.q.material.uniforms; u.t.value = t; u.n.value = n; const p = r.getRenderTarget(), ac = r.autoClear, S = rt.width, S2 = rt.height; r.autoClear = false; for (let l = 0, w = Math.round(c.sx * S); w >> l; l++) { rt.viewport.set(Math.round(c.x * S) >> l, Math.round(c.y * S2) >> l, w >> l, w >> l); r.setRenderTarget(rt, 0, l); r.render(this.s, this.cam); } rt.viewport.set(0, 0, S, S2); r.setRenderTarget(p); r.autoClear = ac; t.dispose();
  }
  dispose() { this.c.dispose(); this.n.dispose(); this.q.geometry.dispose(); this.q.material.dispose(); this.noise.dispose(); for (const a of this.mats) for (const m of a) m.dispose(); cancelAnimationFrame(this.raf); this.jobs.length = 0; }
}
const images = new Map();
function image(f) { if (!images.has(f)) images.set(f, again(() => fetch(`${TEX}${f}.webp`).then((q) => { if (!q.ok) throw new Error(`${f} ${q.status}`); return q.blob(); }).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))).catch(() => { console.warn('[chars] picture missing', f); images.delete(f); return null; })); return images.get(f); }

/** Cloth, skin and gear. From the vertices: tint, blood (tint.a) and `wear` = cloth 0..1, dirt of the person, open sky 0..1, seed. Dirt lies where a person kneels, sits, wipes and leans; folds appear where a joint bends; threads up close. */
/** Smooth random numbers from a small block (one fetch instead of eight hashes). */
function noiseTexture(n = 32) { const a = new Uint16Array(n ** 3); let s = 7; for (let i = 0; i < a.length; i++) { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; a[i] = THREE.DataUtils.toHalfFloat(((t ^ (t >>> 14)) >>> 0) / 4294967296); } const T = new THREE.Data3DTexture(a, n, n, n); T.format = THREE.RedFormat; T.type = THREE.HalfFloatType; T.minFilter = T.magFilter = THREE.LinearFilter; T.wrapS = T.wrapT = T.wrapR = THREE.RepeatWrapping; T.unpackAlignment = 2; T.needsUpdate = true; return T; }
/** far: without threads, folds and drops, which nobody sees from there. cut: for the few triangles with holes in their picture (nets, fringes); all others never drop a pixel, so the card can skip what is hidden before it is painted. */
/** Luminous thread on the arm bands of the own squad. */
const GLOW = { value: 1 };
function charMaterial(A, noise, far, cut) {
  const m = new THREE.MeshStandardMaterial({ map: A.c.texture, normalMap: A.n.texture, roughness: 1, metalness: 0, alphaTest: cut ? 0.4 : 0 }); m.name = 'char'; if (far) m.defines.GZ_FAR = '';
  m.onBeforeCompile = (s) => {
    s.uniforms.uDust = DUST; s.uniforms.uGlow = GLOW; s.uniforms.uSoil = SOIL; s.uniforms.uWet = WET; s.uniforms.uTop = TOP; s.uniforms.uUnder = UNDER; s.uniforms.uNoise = { value: noise };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint, wear; varying vec3 vBind; varying vec4 vTint, vWear; varying float vFold, vUnd; uniform float uUnder;').replace('#include <project_vertex>', '#include <project_vertex>\nif (fract(wear.w * 127.5 + 0.25) > 0.5) { vec4 q = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + 0.022, 1.0); gl_Position.z = q.z / q.w * gl_Position.w; }\nvUnd = 1.0; if (uUnder > 0.0) { vec3 uw = (modelMatrix * vec4(transformed, 1.0)).xyz; vUnd = mix(1.0, uUnder, smoothstep(12.5, 18.0, uw.z) * step(uw.z, 34.8) * step(uw.y, 23.6) * step(abs(uw.x), 31.0)); }').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position; vTint = vec4(tint.rgb * tint.rgb * 4.0, tint.a); vWear = wear; vFold = 0.0;')
      .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\nobjectNormal += vec3(1e-5, 2e-5, 1e-5);')   // never without a direction: one impossible number would spread over the whole picture in the bloom
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
      #ifdef USE_SKINNING
      { vec3 ax = abs(position.x) > 0.215 && position.y > 0.8 ? vec3(sign(position.x) * 0.7212, -0.6925, 0.0215) : vec3(0.0, 1.0, 0.0), v = (skinMatrix * vec4(ax, 0.0)).xyz; vFold = clamp(1.0 - dot(v, v), 0.0, 1.0); }
      #endif`);   // two bones that point in different directions shorten the mixed axis: that is how much the joint is bent here
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vBind; varying vec4 vTint, vWear; varying float vFold, vUnd; vec4 spN; float bl, wrinkle, thread, wet, nylon, drop, settled, dirtG, lum; vec2 threadN; uniform float uDust, uGlow; uniform vec3 uSoil, uWet; uniform vec4 uTop; uniform highp sampler3D uNoise;
      float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x) { vec3 i = floor(x), f = x - i; return textureLod(uNoise, (mod(i, 32.0) + f * f * (3.0 - 2.0 * f) + 0.5) / 32.0, 0.0).r; }
      float sq(float v) { return v * v; }`)
      .replace('#include <color_fragment>', `
      spN = texture2D(normalMap, vNormalMapUv); if (abs(vWear.x - 0.902) < 0.004 && vBind.y < 2.0) diffuseColor.rgb = vec3(0.442, 0.212, 0.125) * pow(max(0.02, dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)) / 0.2715), 0.34); float bare = 1.0 - smoothstep(0.002, 0.004, abs(vWear.x - 0.01176)); if (bare > 0.0) { float hl = dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)) / 0.2715; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(hl), diffuseColor.rgb / vec3(0.442, 0.212, 0.125), 0.22), bare); } diffuseColor.rgb *= vTint.rgb; bl = 0.0; wrinkle = 0.0; thread = 0.0; dirtG = 0.0; threadN = vec2(0.0); wet = 0.0; drop = 0.0; settled = 0.0;
      float cl = vWear.x, upN = dot(normalize(vNormal), viewMatrix[1].xyz), pm = length(fwidth(vBind)), skin = (1.0 - smoothstep(0.02, 0.08, cl)) * step(vBind.y, 2.0) * (1.0 - spN.a); nylon = 1.0 - smoothstep(0.03, 0.09, abs(cl - 0.8)); diffuseColor.rgb += vec3(0.021, 0.0212, 0.0216) * exp(-diffuseColor.rgb / 0.021) * smoothstep(0.02, 0.10, cl) * (1.0 - spN.a); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11))), 0.15 * skin);   // packs, webbing and vests are woven of smooth thread
      lum = (1.0 - smoothstep(0.003, 0.006, abs(cl - 0.5804))) * step(0.215, abs(vBind.x)) * step(vBind.y, 2.0); if (lum > 0.0) { float t = dot(vec3(abs(vBind.x), vBind.yz) - vec3(0.205, 1.392, -0.025), vec3(0.7212, -0.6925, 0.0215)) - 0.165, fw = fwidth(t), w2 = max(0.0055, 0.62 * fw), a2 = max(0.0012, 0.4 * fw); lum *= 1.0 - smoothstep(w2 - a2, w2 + a2, abs(abs(t) - 0.030)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.56, 0.47), 0.75 * lum); }
      if (vBind.y < 2.0) {
        float seed = vWear.w * 37.0, f1 = n3(vBind * 26.0 + seed), f2 = n3(vBind * 84.0 + seed * 1.7), dirt, ax = abs(vBind.x); vec3 ar = vec3(ax, vBind.yz) - vec3(0.205, 1.392, -0.025); float along = dot(ar, vec3(0.7212, -0.6925, 0.0215)); bool arm = ax > 0.215 && vBind.y > 0.8;
        if (arm) dirt = 0.60 * smoothstep(0.38, 0.53, along) + 0.60 * exp(-sq((along - 0.290) / 0.042)) * smoothstep(0.015, -0.045, ar.z);   // cuffs, elbows
        else dirt = 0.95 * smoothstep(0.42, 0.02, vBind.y) + 0.85 * exp(-sq((vBind.y - 0.495) / 0.062)) * smoothstep(-0.01, 0.055, vBind.z)   // hems and boots, knees
          + 0.45 * exp(-sq((vBind.y - 0.915) / 0.065) - sq((ax - 0.085) / 0.065)) * smoothstep(-0.03, -0.10, vBind.z) + 0.40 * exp(-sq((vBind.y - 0.80) / 0.08) - sq((ax - 0.175) / 0.030));   // seat, the pockets where hands go
        dirt = (dirt + 0.30 * smoothstep(0.10, 0.34, length(spN.xy - 0.5))) * vWear.y * (0.30 + 1.15 * mix(0.6 * f1 + 0.4 * f2, 0.34 + 0.30 * f1, smoothstep(0.30, 0.38, cl) * (1.0 - smoothstep(0.42, 0.50, cl))));
        dirtG = min(1.0, dirt + 0.5 * f2); diffuseColor.rgb *= mix(1.0, mix(0.84, 1.09, smoothstep(0.70, 1.20, vBind.y)), step(0.05, cl));   // sun has bleached the upper half
        diffuseColor.rgb = mix(diffuseColor.rgb, uSoil * (0.70 + 0.55 * f2), min(0.78, dirt) * max(min(1.0, cl * 2.3), 0.42 * bare));
        if (uDust > 0.0) { float du = uDust * sq(smoothstep(1.05, 0.02, vBind.y)) * (0.72 + 0.45 * f1) + uDust * 0.35 * exp(-sq((vBind.y - 0.50) / 0.07)) * smoothstep(0.0, 0.06, vBind.z); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.150, 0.147, 0.140) * (0.86 + 0.28 * f2), min(0.90, du) * (1.0 - spN.a)); }
        #ifndef GZ_FAR
        vec2 w = vMapUv * vec2(4096.0, ${(4096 * R / U).toFixed(1)}); float px = max(length(dFdx(w)), length(dFdy(w))), nearby = smoothstep(0.28, 0.5, cl) * (1.0 - smoothstep(0.16, 0.62, px));
        if (nearby > 0.01) {   // every garment has a weave of its own: rip stop, twill or canvas; webbing and packs are woven of thicker, smoother thread
          float kind = nylon > 0.5 ? 2.0 : fract(vWear.w * 7.3 + dot(floor(vTint.rgb * 255.0 + 0.5), vec3(0.137, 0.271, 0.419)));
          if (kind > 0.34 && kind < 0.68) { float d = (w.x + w.y) * 3.3, u = (w.x - w.y) * 3.3; thread = nearby * (0.75 * sin(d) + 0.25 * sin(u * 2.0) * cos(d)); threadN = nearby * 0.10 * cos(d) * vec2(0.71); }
          else { vec2 r = w * mix(kind > 0.68 ? 4.3 : 6.2, 3.1, nylon), c = cos(r), z = sin(r); float over = step(0.0, z.x * z.y), rip = 1.0 - step(0.34, kind); vec2 g = w * 1.15; thread = nearby * ((over * abs(z.x) + (1.0 - over) * abs(z.y)) * 1.5 - 1.0) * (kind > 0.68 && kind < 1.5 ? 0.5 + 0.9 * f2 : 0.8) + nearby * rip * 0.7 * max(smoothstep(0.93, 1.0, cos(g.x)), smoothstep(0.93, 1.0, cos(g.y))); threadN = nearby * mix(0.11, 0.20, nylon) * vec2((1.0 - over) * c.x, over * c.y); }
          diffuseColor.rgb *= 1.0 + 0.085 * thread; }
        float body = step(0.994, cl), beads = (1.0 - smoothstep(0.003, 0.006, abs(cl - 0.5804))) * float(arm), fine = 1.0 - smoothstep(0.0024, 0.0046, pm);
        if (pm < 0.0095 && (body > 0.5 || beads > 0.5)) {   // from about seven metres on nobody sees any of it
          // where on the garment: lon along the limb, arc around it (metres)
          vec3 lm = arm ? vec3(dot(ar, vec3(0.6925, 0.7212, 0.0)), ar.z, 0.055) : vBind.y < 0.88 ? vec3(ax - 0.117, vBind.z + 0.016, 0.080) : vec3(vBind.x, vBind.z + 0.015, 0.150); float lon = arm ? along : vBind.y, arc = atan(lm.x, lm.y) * lm.z;
          // folds that are always there: cloth bunched above the boots and on the forearm, drawn tight on the band, hanging in long slanting pulls elsewhere
          float bunch = arm ? smoothstep(0.24, 0.40, along) : 1.0 - smoothstep(0.20, 0.46, vBind.y), slant = arm ? 0.5 : 0.9 * sign(vBind.x + 0.0001);
          vec3 fq = beads > 0.5 ? vec3(lm.x * 9.0, lon * 38.0 + 1.4 * sin(arc * 40.0 + seed), lm.y * 9.0) : vec3(lm.x * 8.0, (lon + slant * arc) * mix(15.0, 30.0, bunch), lm.y * 8.0);
          float rg = abs(2.0 * n3(fq + seed * 1.3) - 1.0), val = 1.0 - smoothstep(0.0, 0.42, rg), am = (beads > 0.5 ? 0.80 : mix(0.42, 0.95, bunch)) * (1.0 - smoothstep(0.0045, 0.0095, pm));
          wrinkle += am * (0.0040 * smoothstep(0.0, 0.75, rg)); diffuseColor.rgb *= 1.0 - am * (beads > 0.5 ? 0.42 : 0.30) * val + 0.07 * am * smoothstep(0.55, 0.95, rg);
          if (fine > 0.01) {
            if (body > 0.5) {   // the weave one can read from two metres: squares of rip stop, slanting ribs of twill, uneven threads of canvas
              float kn2 = fract(vWear.w * 7.3 + dot(floor(vTint.rgb * 255.0 + 0.5), vec3(0.137, 0.271, 0.419))), wv; vec2 g2 = vec2(arc, lon) / 0.0072;
              if (kn2 <= 0.34) { vec2 e = abs(fract(g2) - 0.5), wd = vec2(0.10) + 0.6 * pm / 0.0072; vec2 ln = (1.0 - smoothstep(wd * 0.5, wd, e)) * 0.10 / wd; wv = 1.6 * max(ln.x, ln.y) - 0.35; }
              else if (kn2 < 0.68) wv = 0.75 * sin((arc + lon) * 1500.0) * (0.6 + 0.8 * f2);
              else wv = 1.5 * (n3(vec3(arc * 60.0, lon * 900.0, seed)) + n3(vec3(arc * 900.0, lon * 60.0, seed + 9.0)) - 1.0);
              diffuseColor.rgb *= 1.0 + 0.13 * fine * wv; wrinkle += 0.00022 * fine * wv;
            }
            // seams: a felled ridge with a row of stitches on either side, the cloth puckers along it
            float d = 9.0, st = lon;
            if (beads > 0.5) { d = abs(along - 0.165) - 0.0525; st = arc; }
            else if (arm) { if (abs(along - 0.034) < 0.02) { d = along - 0.034; st = arc; } else if (ar.z < 0.0) d = lm.x + 0.012; }
            else if (vBind.y < 0.93) d = vBind.z + 0.014; else if (vBind.z < -0.03 && abs(vBind.y - 1.335) < 0.03) { d = vBind.y - 1.335; st = vBind.x; } else if (vBind.y < 1.36) d = vBind.z + 0.004;
            if (abs(d) < 0.03) { float hw = max(0.0009, 0.55 * pm), row = abs(abs(d) - 0.0036), dash = smoothstep(0.24, 0.32, abs(fract(st / 0.0064) - 0.5)), stitch = fine * (0.0009 / hw) * (1.0 - smoothstep(hw * 0.6, hw * 1.4, row)) * (1.0 - dash);
              wrinkle += fine * (0.0009 * (1.0 - smoothstep(0.0050, 0.0066, abs(d))) - 0.0006 * (1.0 - smoothstep(0.0, 0.0012, abs(d))) + 0.0010 * exp(-sq(d / 0.014)) * sin(st * 330.0 + 5.0 * f1));
              diffuseColor.rgb *= 1.0 - fine * (0.30 * (1.0 - smoothstep(0.0, 0.0016, abs(d))) + 0.16 * (1.0 - smoothstep(0.0, 0.0022, abs(abs(d) - 0.0066)))); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.6 + 0.022, 0.72 * stitch); wrinkle += 0.0005 * stitch; }
          }
        } else if (nylon > 0.4 && fine > 0.01) { vec2 g3 = vec2(vBind.x + vBind.z, vBind.y) / 0.0056, z3 = sin(g3 * 6.2832); float wv = step(0.0, z3.x * z3.y) - 0.5; diffuseColor.rgb *= 1.0 + 0.09 * fine * nylon * wv * smoothstep(0.0, 0.5, abs(z3.x * z3.y)); }
        float fo = min(1.0, vFold * 2.8) * cl; if (fo > 0.03) {   // a bent joint: soft rolls with sharp valleys between them, close to the joint and deepest on the inner side
          float at, in1; if (arm) { at = exp(-sq((along - 0.285) / 0.075)); in1 = smoothstep(-0.045, 0.015, ar.z); } else { float kn = exp(-sq((vBind.y - 0.490) / 0.085)), hp = 0.85 * exp(-sq((vBind.y - 0.900) / 0.065)); at = max(kn, hp); in1 = kn > hp ? smoothstep(0.045, -0.030, vBind.z) : smoothstep(-0.045, 0.030, vBind.z); }
          float wp = n3(vBind * vec3(9.0, 13.0, 9.0) + seed), ph = (arm ? along : vBind.y + 0.30 * ax * sign(vBind.z)) * 92.0 + wp * 4.2, fd = 1.0 - smoothstep(0.5, 1.4, fwidth(ph)), h = sqrt(sq(sin(ph)) + 0.035) * 1.5 - 1.0 + 0.35 * sqrt(sq(sin(ph * 0.47 + 2.0 * wp)) + 0.03); fo *= fd * at * mix(0.30, 1.0, in1);
          wrinkle = h * fo * 0.0040; diffuseColor.rgb *= 1.0 - 0.34 * fo * (1.0 - smoothstep(-1.0, -0.25, h)); }
        diffuseColor.rgb *= 1.0 - 0.26 * smoothstep(0.11, 0.30, length(spN.xy - 0.5)) * smoothstep(0.25, 0.5, cl) * (1.0 - spN.a);
        wrinkle += smoothstep(0.3, 0.7, cl) * (1.0 - smoothstep(0.004, 0.012, pm)) * (f1 * mix(0.0011, 0.0019, nylon) + f2 * 0.00042);   // cloth is never flat: shallow dents, a few centimetres wide
        #endif
        if (uWet.x + uWet.y + uWet.z > 0.0) {   // rain from above in streaks that run down, water from the ground up to a line that is not straight
          float run = n3(vec3(vBind.x * 52.0, vBind.y * 6.5, vBind.z * 52.0) + seed), line = uWet.y * (0.70 + 0.75 * f1 + 0.25 * f2);
          wet = max(uWet.x * clamp(0.36 + 0.74 * smoothstep(-0.30, 0.60, upN) * mix(0.45, 1.0, vWear.z) + 0.70 * (run - 0.42), 0.0, 1.0), 1.0 - smoothstep(line * 0.72, line + 0.015, vBind.y)); wet = max(wet, uWet.z * smoothstep(0.35, 0.80, 0.5 * run + 0.5 * f1)); if (uWet.y <= 0.0 && uWet.x <= 0.0) wet = 0.0;
          diffuseColor.rgb *= mix(1.0, mix(0.86, 0.46, cl), wet);
        }
        if (uTop.a > 0.0) {   // lies loosely on what looks up: patches with a grainy edge, more in dents, a little on the boots
          float f3 = pm < 0.0060 ? mix(0.5, n3(vBind * 260.0 + seed), 1.0 - smoothstep(0.0020, 0.0060, pm)) : 0.5, lie = smoothstep(0.30, 0.82, upN + 0.30 * (f1 - 0.5)) * vWear.z * vWear.z * step(0.30, vBind.y) * (1.0 - skin), shoe = max(1.05 * (1.0 - smoothstep(0.012, 0.055, vBind.y + 0.050 * (f1 - 0.5))), 0.85 * smoothstep(0.45, 0.98, upN + 0.35 * (f1 - 0.5)) * (1.0 - smoothstep(0.10, 0.17, vBind.y))), onShoe = step(vBind.y, 0.30);
          float cov = mix(max(lie, shoe) * (0.30 + 0.48 * f1) + 0.34 * (f2 - 0.5) * lie + 0.10 * (f3 - 0.5) * step(0.02, max(lie, shoe)), shoe * (0.40 + 0.34 * f1) + 0.30 * (f2 - 0.5) * shoe + 0.12 * (f3 - 0.5) * shoe, onShoe), cap = smoothstep(0.40, 0.70, cov), thin = smoothstep(0.20, 0.46, cov) * (0.22 + 0.78 * smoothstep(0.38, 0.62, f3));
          settled = min(1.0, uTop.a * (0.42 * thin + 0.90 * cap)); vec3 lies = uTop.rgb * (0.80 + 0.22 * f2 + 0.12 * (f3 - 0.5)) * mix(vec3(0.84, 0.90, 1.0), vec3(1.0), cap); diffuseColor.rgb = mix(diffuseColor.rgb, mix(lies, lies * 0.55 + uSoil * 0.9, step(lie, shoe) * smoothstep(0.62, 0.30, f1 * 0.6 + f2 * 0.4)), settled); wrinkle += cap * (0.0046 + 0.0034 * f1) + thin * 0.0008 * f3; wet *= 1.0 - settled; }
        if (vTint.a > 0.02) { bl = smoothstep(0.42, 0.62, vTint.a * 1.25 - 0.30 * n3(vBind * 46.0) + 0.02); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.006, 0.005), bl * 0.94); }
      } else if (uWet.x > 0.0) wet = uWet.x * clamp(0.35 + 0.5 * upN + 0.4 * n3(vBind * vec3(60.0, 20.0, 60.0)), 0.0, 0.9);
      #ifndef GZ_FAR
      if (uWet.x > 0.0 && cl < 0.9 && pm < 0.0028) { vec3 q = vBind * 150.0, id = floor(q), f = fract(q) - 0.5; float rn = h3(id + 3.1), bead = max(skin, smoothstep(0.5, 0.78, cl)); if (rn > mix(0.42, 0.74, bead)) { float R = 0.14 + 0.30 * fract(rn * 7.31), d = length(f - (vec3(h3(id + 1.7), h3(id + 5.2), h3(id + 9.4)) - 0.5) * 0.55) / R; if (d < 1.0) { drop = sqrt(1.0 - d * d) * (1.0 - smoothstep(0.0012, 0.0028, pm)); wrinkle += drop * R * 0.0042; diffuseColor.rgb *= 1.0 - mix(0.22, 0.04, bead) * drop; } } }
      #endif`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      float fibre, edge;   // cloth: light creeps a little around the edge into the shade, and the fuzz at the outline catches lamps that stand to the side, most of all those behind the person
      void RE_Direct_Char(const in IncidentLight l, const in vec3 gp, const in vec3 N, const in vec3 V, const in vec3 cc, const in PhysicalMaterial m, inout ReflectedLight r) {
        float nl = dot(N, l.direction), rf = (1.0 - smoothstep(0.003, 0.006, abs(vWear.x - 0.5804))) * step(vBind.y, 2.0); if (rf > 0.0 && nl > 0.0) r.directDiffuse += l.color * m.diffuseContribution * RECIPROCAL_PI * 5.0 * rf * nl * pow(saturate(dot(l.direction, V)), 90.0); if (nl > 0.0) { vec3 sp = r.directSpecular; RE_Direct_Physical(l, gp, N, V, cc, m, r); r.directSpecular = mix(r.directSpecular, sp, 0.72 * fibre); } if (fibre <= 0.0 || nl <= -0.30) return; float back = -dot(l.direction, V), e = edge;   // back: 1 = the lamp stands behind the person, -1 = the torch of the one who looks (the outline stays dark then: that makes the body round)
        r.directDiffuse += l.color * m.diffuseContribution * RECIPROCAL_PI * fibre * (0.25 + 0.75 * smoothstep(-0.97, -0.30, back)) * max(0.0, 0.55 * saturate((nl + 0.30) / 1.30) - saturate(nl)); r.directSpecular += l.color * fibre * (0.008 + 0.12 * m.diffuseContribution) * (0.30 + 0.70 * smoothstep(-0.97, -0.20, back) + 2.4 * smoothstep(-0.10, 0.90, back)) * e * smoothstep(-0.30, 0.45, nl);
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Char`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nfibre = smoothstep(0.25, 0.7, vWear.x) * (1.0 - 0.7 * wet) * (1.0 - 0.4 * nylon) * (1.0 - bl); edge = 1.0 - saturate(dot(normalize(mix(nonPerturbedNormal, normal, 0.25)), normalize(vViewPosition))); edge *= edge * sqrt(edge);\nmaterial.specularF90 = 1.0 - 0.88 * fibre * (1.0 - spN.a);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float E = dot(reflectedLight.directDiffuse, vec3(1.0)) * 3.14 / max(0.06, dot(diffuseColor.rgb, vec3(1.0))), sh = 1.0 - smoothstep(0.15, 1.6, E), up = dot(normal, viewMatrix[1].xyz), op = vWear.z, amb = dot(irradiance + iblIrradiance, vec3(0.333)), dusk = sh * (1.0 - smoothstep(0.05, 0.60, amb)), rim = 1.0 - saturate(dot(normal, normalize(vViewPosition))), sun = smoothstep(0.8, 2.5, amb); reflectedLight.indirectDiffuse *= (1.20 + 1.00 * sh + 0.30 * max(0.0, up) + (1.0 + 2.0 * sh * (1.0 - 0.7 * sun) + 9.0 * dusk) * pow(rim, 2.6)) * op * mix(op, 1.0, 0.35); reflectedLight.indirectSpecular += (irradiance + iblIrradiance) * RECIPROCAL_PI * (fibre * (0.018 + 0.100 * sh * (1.0 - 0.7 * sun)) + 0.90 * dusk * (0.35 + 0.65 * smoothstep(-0.6, 0.7, up))) * pow(rim, 2.3); reflectedLight.directDiffuse *= mix(0.55, 1.0, op); reflectedLight.directSpecular *= op; { float dk = dot(diffuseColor.rgb, vec3(0.333)), beam = smoothstep(1.0, 4.5, E) * (1.0 - smoothstep(0.05, 0.60, amb)) * (1.0 - step(0.5, uDust)), keep = mix(1.0, clamp(pow(dk / 0.15, 0.85), 0.12, 1.0), beam); reflectedLight.directDiffuse *= keep; reflectedLight.directSpecular *= mix(1.0, keep, 0.6); } reflectedLight.indirectSpecular *= op * op; }')   // people stand out a little from the scenery: a fill of sky light where no lamp or sun reaches, most at the outline and from above, in the colour of the light that is there (dusk: in poor light the outline is all one sees of a person; sun: bright snow needs none of it); less under brims, straps and arms. beam: a torch or a muzzle flash in the dark leaves black cloth and black guns black (the eye settles on what is bright)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance *= vUnd; iblIrradiance *= vUnd; radiance *= vUnd;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(0.2, spN.b), soft = smoothstep(0.52, 0.64, cl) * (1.0 - nylon), hide = smoothstep(0.30, 0.38, cl) * (1.0 - smoothstep(0.42, 0.50, cl)), hard = smoothstep(0.05, 0.12, cl) * (1.0 - smoothstep(0.16, 0.24, cl)); roughnessFactor = mix(roughnessFactor, 0.94, 0.7 * soft); roughnessFactor = mix(roughnessFactor, 0.54 + 0.10 * thread, 0.70 * nylon); roughnessFactor = mix(roughnessFactor, 0.43 + 0.16 * dirtG, 0.75 * hide * (1.0 - spN.a)); roughnessFactor = mix(roughnessFactor, 0.37 + 0.22 * dirtG, 0.75 * hard * (1.0 - spN.a)); roughnessFactor = mix(roughnessFactor, 0.52, 0.6 * bare); roughnessFactor = mix(roughnessFactor, mix(0.20, 0.40, vWear.x), wet * 0.88); roughnessFactor = max(roughnessFactor, 0.40 * smoothstep(0.25, 0.7, vWear.x) * (1.0 - spN.a)); roughnessFactor = mix(roughnessFactor, 0.07, drop); roughnessFactor = mix(roughnessFactor, 0.92, settled); roughnessFactor = mix(roughnessFactor, 0.34, bl * 0.8);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = spN.a * (1.0 - bl) * (1.0 - settled) * (1.0 - drop);')
      .replace('#include <normal_fragment_maps>', `{ totalEmissiveRadiance += vec3(0.075, 0.250, 0.200) * uGlow * lum * (1.0 - settled) * (1.0 - bl); if (spN.a > 0.9 && spN.b < 0.12) totalEmissiveRadiance += diffuseColor.rgb * 2.2; vec3 mapN = vec3((spN.xy * 2.0 - 1.0) * (1.0 - step(vBind.y, 2.0) * max(0.55 * bare, 0.75 * (1.0 - smoothstep(0.004, 0.008, abs(vWear.x - 0.902))))) * (1.0 + 0.40 * smoothstep(0.28, 0.5, vWear.x) * (1.0 - spN.a)) + threadN, 0.0); mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN);
        #ifndef GZ_FAR
        if (vWear.x > 0.3 || drop > 0.0) { vec3 a = dFdx(vViewPosition), b = dFdy(vViewPosition), r1 = cross(b, normal), r2 = cross(normal, a); float det = dot(a, r1); normal = normalize(abs(det) * normal + sign(det) * (dFdx(wrinkle) * r1 + dFdy(wrinkle) * r2)); }
        #endif
        }`);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 lit = totalDiffuse + totalSpecular; float L = max(lit.r, max(lit.g, lit.b)); if (L > 0.6) outgoingLight -= lit * (1.0 - (0.6 + 0.6 * (1.0 - exp((0.6 - L) / 0.6))) / L); }
      #include <opaque_fragment>`);   // faces, masks and white cloth keep their drawing in the beam of a lamp or beside a muzzle flash (no glare, no bloom)
  };
  m.customProgramCacheKey = () => 'gz-char19' + (far ? 'f' : ''); return m;
}

// ---------------------------------------------------------------- merging
/** Hair under a hat: what sticks out of the average skull (gear.mjs ell) is pressed down, from the rim of a cap upwards. */
function tuck(p, i0, n) { for (let i = i0, e = i0 + n * 3; i < e; i += 3) { const x = p[i], y = p[i + 1] - 1.655, z = p[i + 2] + 0.002, r = Math.hypot(x, y, z), L = 0.005 + 1 / Math.sqrt((x / r / 0.096) ** 2 + (y / r / 0.118) ** 2 + (z / r / 0.112) ** 2); if (r <= L) continue; const h = Math.hypot(x, z) || 1, q = Math.max(0, Math.min(1, 0.5 - z / h * 0.8)), rim = 0.30 - 0.42 * q * q * (3 - 2 * q), k = Math.max(0, Math.min(1, (Math.asin(y / r) - rim + 0.05) / 0.14)), s = 1 + (L / r - 1) * k; p[i] = x * s; p[i + 1] = 1.655 + y * s; p[i + 2] = z * s - 0.002; } }
/** Smallest radius of a vest around the trunk (60 directions, rows of 2.5 cm), from its nearest level. */
const COVER = new Map(), CA = 60, CY = 24;
function cover(part) {
  let c = COVER.get(part); if (c) return c; const g = partLevel(part, 0); if (!g) return null; c = new Float32Array(CA * CY).fill(9); const P = g.p;
  for (let t = 0; t < g.i; t += 3) { const a = g.idx[t] * 3, b = g.idx[t + 1] * 3, d = g.idx[t + 2] * 3, n = Math.min(12, Math.ceil(Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), Math.hypot(P[a] - P[d], P[a + 1] - P[d + 1], P[a + 2] - P[d + 2]), Math.hypot(P[b] - P[d], P[b + 1] - P[d + 1], P[b + 2] - P[d + 2])) / 0.011) + 1);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v, x = P[a] * w + P[b] * u + P[d] * v, z = P[a + 2] * w + P[b + 2] * u + P[d + 2] * v + 0.015, y = Math.floor((P[a + 1] * w + P[b + 1] * u + P[d + 1] * v - 0.92) / 0.025); if (y < 0 || y >= CY) continue; const k = ((Math.round(Math.atan2(x, z) / (2 * Math.PI) * CA) + CA) % CA) + y * CA; c[k] = Math.min(c[k], Math.hypot(x, z)); } }
  COVER.set(part, c); return c;
}
/** What is worn over the trunk presses the clothes flat: nothing sticks out through a carrier or a vest. Arms and what lies far outside stay. */
function under(p, i0, g, part, push) {
  const c = cover(part); if (!c) return;
  for (let v = 0; v < g.v; v++) { const i = i0 + v * 3, y = (p[i + 1] - 0.92) / 0.025 - 0.5; if (y < 0 || y > CY - 1.01) continue; const x = p[i], z = p[i + 2] + 0.015, r = Math.hypot(x, z); if (r > 0.27 || r < 0.05) continue; let arm = 0; for (let k = 0; k < 4; k++) { const b = g.si[v * 4 + k]; if (b === 7 || b === 8 || b === 11 || b === 12 || (b > 21 && b < 26)) arm += g.sw[v * 4 + k]; } if (arm > 100) continue;
    const a = (Math.atan2(x, z) / (2 * Math.PI) * CA + CA) % CA, a0 = Math.floor(a), y0 = Math.floor(y); let R = 9, n = 0; for (let e = 0; e < 4; e++) { const q = c[(a0 + (e & 1)) % CA + (y0 + (e >> 1)) * CA]; if (q < 9) { n++; R = Math.min(R, q); } } if (n < 3) continue; R += push - 0.0045; if (r > R && r < R + 0.05) { p[i] = x * R / r; p[i + 2] = z * R / r - 0.015; } }
}
/** The hand inside the sleeve gets thin, so that a bent wrist does not come out through the cloth. */
function wrists(p, i0, g) {
  const J = DATA.J; for (const [s, b] of [['l', 9], ['r', 13]]) { const [ax, ay, az] = J.hands[s].along, ox = J.bind[b * 3], oy = J.bind[b * 3 + 1], oz = J.bind[b * 3 + 2], L = [], c = [0, 0, 0]; let n = 0;
    for (let v = 0; v < g.v; v++) { if ((g.zone[v] & 15) !== 5) continue; const i = i0 + v * 3, x = p[i] - ox, y = p[i + 1] - oy, z = p[i + 2] - oz; if (x * ox < -0.02 || Math.abs(p[i] - ox) > 0.2) continue; const l = x * ax + y * ay + z * az; if (l > 0.024) continue; L.push([i, l]); c[0] += x - ax * l; c[1] += y - ay * l; c[2] += z - az * l; n++; } if (!n) continue; c[0] = c[0] / n + ox; c[1] = c[1] / n + oy; c[2] = c[2] / n + oz;
    for (const [i, l] of L) { const t = Math.max(0, Math.min(1, (l - 0.006) / 0.017)), k = 0.70 + 0.30 * t * t * (3 - 2 * t); p[i] = c[0] + ax * l + (p[i] - c[0] - ax * l) * k; p[i + 1] = c[1] + ay * l + (p[i + 1] - c[1] - ay * l) * k; p[i + 2] = c[2] + az * l + (p[i + 2] - c[2] - az * l) * k; } }
}
/** What a vertex is made of: 1 cloth (threads, folds, dirt) … 0 skin, glass, weapons. */
function clothOf(name, tex, z, u, v) {
  if (/^(h_face|g_)/.test(name) || /^(hat_mask|hat_menpo|eva_v)/.test(tex)) return 0; if (name === 'h_balaclava') return 0.8; if (tex === 'trim') return v < 0.5 || (v < 0.75 && u < 0.5) || (v >= 0.75 && u >= 0.5 && u < 0.75) ? 0.985 : v >= 0.75 && u >= 0.25 && u < 0.5 ? 0.35 : 0.14;
  if (tex === 'kit') return v < 0.391 ? (u < 0.586 ? 0.6 : 0.985) : v < 0.605 ? (u < 0.332 ? 0.10 : u < 0.80 ? 0.4 : 0.14) : u < 0.5 ? 0.985 : v < 0.84 && u < 0.684 ? 0.35 : v < 0.88 && u < 0.684 ? 0.6 : u > 0.592 && u < 0.684 && v < 0.94 ? 0.985 : 0.14; if (name[0] === 'b') return z === 5 ? 0.3 : z === 4 ? 0.4 : /^eva/.test(tex) ? 0.55 : 1; return 0.8;
}
/** Open sky around every vertex: everything worn is marked in a coarse grid, then the grid is asked a few centimetres above each surface. Gives the shadow under brims, hoods, pouches, straps and packs. */
const GX = 46, GY = 84, GZ = 38, GC = 0.025, GO = [-0.575, -0.05, -0.50]; let GRID = null;
function mark(x, y, z) { const i = (x - GO[0]) / GC | 0, j = (y - GO[1]) / GC | 0, k = (z - GO[2]) / GC | 0; if (i >= 0 && j >= 0 && k >= 0 && i < GX && j < GY && k < GZ) GRID[(k * GY + j) * GX + i] = 1; }
function full(x, y, z) {
  const a = (x - GO[0]) / GC - 0.5, b = (y - GO[1]) / GC - 0.5, c = (z - GO[2]) / GC - 0.5, i = Math.floor(a), j = Math.floor(b), k = Math.floor(c); if (i < 0 || j < 0 || k < 0 || i > GX - 2 || j > GY - 2 || k > GZ - 2) return 0;
  const u = a - i, v = b - j, w = c - k, o = (k * GY + j) * GX + i, G = GRID, d = o + GX, e = o + GX * GY, f = e + GX; return ((G[o] * (1 - u) + G[o + 1] * u) * (1 - v) + (G[d] * (1 - u) + G[d + 1] * u) * v) * (1 - w) + ((G[e] * (1 - u) + G[e + 1] * u) * (1 - v) + (G[f] * (1 - u) + G[f + 1] * u) * v) * w;
}
function* sky(p, n, wear, idx, V) {
  const own = GRID = new Uint8Array(GX * GY * GZ); for (let i = 0, m = V * 3; i < m; i += 3) if (p[i + 1] < 2) mark(p[i], p[i + 1], p[i + 2]);
  for (let t = 0; t < idx.length; t += 3) { if (t % 24000 === 23997) { yield; GRID = own; } const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3; if (p[a + 1] > 2) continue; const l = Math.max(Math.abs(p[a] - p[b]) + Math.abs(p[a + 1] - p[b + 1]) + Math.abs(p[a + 2] - p[b + 2]), Math.abs(p[a] - p[c]) + Math.abs(p[a + 1] - p[c + 1]) + Math.abs(p[a + 2] - p[c + 2]), Math.abs(p[c] - p[b]) + Math.abs(p[c + 1] - p[b + 1]) + Math.abs(p[c + 2] - p[b + 2])); if (l < 0.045) continue; const q = Math.min(8, Math.ceil(l / 0.03)); for (let i = 0; i <= q; i++) for (let j = 0; j <= q - i; j++) { const u = i / q, v = j / q, w = 1 - u - v; mark(p[a] * w + p[b] * u + p[c] * v, p[a + 1] * w + p[b + 1] * u + p[c + 1] * v, p[a + 2] * w + p[b + 2] * u + p[c + 2] * v); } }
  for (let i = 0; i < V; i++) {
    if (i % 3000 === 2999) { yield; GRID = own; }
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; if (y > 2) { wear[i * 4 + 2] = 255; continue; } const a = n[i * 4] / 127, b = n[i * 4 + 1] / 127, c = n[i * 4 + 2] / 127;
    const o = 0.55 * full(x + a * 0.045, y + b * 0.045, z + c * 0.045) + 0.65 * full(x + a * 0.042, y + b * 0.042 + 0.042, z + c * 0.042) + 0.60 * full(x + a * 0.062, y + b * 0.062 + 0.085, z + c * 0.062) + 0.40 * full(x + a * 0.10, y + b * 0.10 + 0.02, z + c * 0.10); const arm = y > 0.80 && y < 1.47 ? 0.36 * Math.max(0, Math.min(1, (Math.abs(x) - 0.13) / 0.05)) : 0; wear[i * 4 + 2] = 255 * Math.max(y < 1.05 ? Math.max(0.24 + arm, 0.24 + 0.34 * Math.min(1, (1.05 - y) / 0.12)) : 0.24 + arm, Math.exp(-0.95 * o));
  }
}
/** A cloth over the face stays inside the hood that is worn over it: sides and knot. */
function inHood(p, i0, n, low) { const soft = (v, m) => (v < m - 0.010 ? v : m - 0.010 * Math.exp((m - 0.010 - v) / 0.010)); for (let i = i0, e = i0 + n * 3; i < e; i += 3) { const y = p[i + 1], z = p[i + 2]; if (y < (low ? 1.50 : 1.535) || z > 0.10) continue; const k = Math.min(1, low ? (y - 1.50) / 0.02 : (y - 1.535) / 0.03) * Math.min(1, (0.10 - z) / 0.015), q = low ? Math.max(0, Math.min(1, (1.585 - y) / 0.02)) : 0, m = (0.087 - 0.25 * Math.max(0, z - 0.02) - 0.55 * Math.max(0, -0.05 - z)) * (1 - q) + (0.078 - 0.42 * Math.max(0, z - 0.03)) * q, x = Math.abs(p[i]); p[i] += Math.sign(p[i]) * (soft(x, m) - x) * k; p[i + 2] += (-soft(-z, 0.080) - z) * k; } }
/** The sleeve is drawn in where a cloth is tied or sewn around it, most under the cloth itself (from a to b along the arm): it never comes through when the arm bends. side: 1 left, -1 right. */
function pinch(p, i0, n, side, a, b) {
  const dx = side * 0.7212, dy = -0.6925, dz = 0.0215, R = (i) => { const x = p[i] - side * 0.205, y = p[i + 1] - 1.392, z = p[i + 2] + 0.025, t = x * dx + y * dy + z * dz; return [t, Math.hypot(x - dx * t, y - dy * t, z - dz * t)]; }, e = i0 + n * 3; let m = 0, c = 0;
  for (let i = i0; i < e; i += 3) if (p[i] * side > 0.22 && p[i + 1] > 0.95) { const [t, r] = R(i); if (t > 0.105 && t < 0.225) { m += r; c++; } } if (!c) return; m = m / c * 0.915;
  for (let i = i0; i < e; i += 3) { if (p[i] * side < 0.20 || p[i + 1] < 0.95) continue; const [t, r] = R(i); if (t < 0.082 || t > 0.250) continue; const q = Math.max(0, Math.min(1, Math.min(t - 0.082, 0.250 - t) / 0.030)), k = (1 + (Math.min(0.90, m / r) - 1) * q * q * (3 - 2 * q)) * (1 - 0.17 * Math.max(0, Math.min(1, 0.5 + Math.min(t - a, b - t) / 0.008))); p[i] = side * 0.205 + dx * t + (p[i] - side * 0.205 - dx * t) * k; p[i + 1] = 1.392 + dy * t + (p[i + 1] - 1.392 - dy * t) * k; p[i + 2] = -0.025 + dz * t + (p[i + 2] + 0.025 - dz * t) * k; }
}
/** A wider band of cloth around the upper arm: stretched along the arm, a little fuller towards the shoulder. */
function lengthen(p, i0, n, side, k) { const dx = side * 0.7212, dy = -0.6925, dz = 0.0215; for (let i = i0, e = i0 + n * 3; i < e; i += 3) { const x = p[i] - side * 0.205, y = p[i + 1] - 1.392, z = p[i + 2] + 0.025, t = x * dx + y * dy + z * dz, d = (t - 0.165) * (k - 1), f = 1 + 0.03 + Math.max(0, -(t - 0.165) * k) * 1.1; p[i] = side * 0.205 + dx * (t + d) + (x - dx * t) * f; p[i + 1] = 1.392 + dy * (t + d) + (y - dy * t) * f; p[i + 2] = -0.025 + dz * (t + d) + (z - dz * t) * f; } }
/** Shoulder straps press down what lies under them: a hood that is folded back or a collar does not come out through a strap. b: first corner and number of corners of the clothes, s: the same of the strap, its first and last triangle corner, the height from which it counts. */
function strapped(p, n, idx, b, s, si) {
  const Q = [], add = (x, y, z, nx, ny, nz) => { const dx = x * 0.38, dy = Math.max(0, y - 1.30), dz = z + 0.015; if (y > s[4] && nx * dx + ny * dy + nz * dz > 0.6 * Math.hypot(dx, dy, dz)) Q.push(x, y, z, nx, ny, nz); };
  for (let v = s[0]; v < s[0] + s[1]; v++) add(p[v * 3], p[v * 3 + 1], p[v * 3 + 2], n[v * 4] / 127, n[v * 4 + 1] / 127, n[v * 4 + 2] / 127);
  for (let t = s[2]; t < s[3]; t += 3) { const a = idx[t], e = idx[t + 1], f = idx[t + 2]; for (const [g, h] of [[a, e], [e, f], [f, a]]) { const d = Math.hypot(p[g * 3] - p[h * 3], p[g * 3 + 1] - p[h * 3 + 1], p[g * 3 + 2] - p[h * 3 + 2]); if (d < 0.024 || g > h) continue; const N = [0, 1, 2].map((c) => n[g * 4 + c] + n[h * 4 + c]), l = Math.hypot(...N) || 1; add((p[g * 3] + p[h * 3]) / 2, (p[g * 3 + 1] + p[h * 3 + 1]) / 2, (p[g * 3 + 2] + p[h * 3 + 2]) / 2, N[0] / l, N[1] / l, N[2] / l); } }   // long edges also in the middle
  for (let v = b[0]; v < b[0] + b[1]; v++) { const i = v * 3, x = p[i], y = p[i + 1], z = p[i + 2]; if (y < s[4] - 0.01 || y > 1.60 || Math.abs(x) > 0.24) continue; const free = y > 1.49 ? Math.max(0, Math.min(1, (Math.hypot(x, z + 0.012) - 0.082) / 0.030)) : 1; if (!free) continue; let near = 0.040, h = 0, k = -1; for (let e = 0; e < Q.length; e += 6) { const dx = x - Q[e], dy = y - Q[e + 1], dz = z - Q[e + 2], d = dx * dx + dy * dy + dz * dz; if (d > 0.0034) continue; const up = dx * Q[e + 3] + dy * Q[e + 4] + dz * Q[e + 5]; if (up < -0.005 || up > 0.05) continue; const side = Math.sqrt(Math.max(0, d - up * up)); if (side < near) { near = side; h = up; k = e; } }
    if (k < 0) continue; const w = 1 - Math.max(0, (near - 0.021) / 0.019), m = (h + 0.010) * w * w * (3 - 2 * w) * free; p[i] -= Q[k + 3] * m; p[i + 1] -= Q[k + 4] * m; p[i + 2] -= Q[k + 5] * m; if (w > 0.2) for (let e = v * 4; e < v * 4 + 4; e++) si[e] = SHOULDER[si[e]] ?? si[e]; }
}
/** Trouser legs disappear in high boots and gaiters (gear3.mjs bt_*). */
function intoBoots(p, i0, g, high) { const top = high ? 0.250 : 0.345, k1 = high ? 0.69 : 0.755; for (let k = 0; k < g.v; k++) { const i = i0 + k * 3, y = p[i + 1]; if (y > top + 0.045 || y < 0.04 || (g.zone[k] & 15) === 4 || Math.abs(p[i]) > 0.3) continue; const q = Math.min(1, (y - 0.04) / 0.03, (top + 0.045 - y) / 0.045), f = Math.max(0, Math.min(1, (y - 0.115) / 0.15)), d = 1 - k1 + 0.17 * (1 - f * f * (3 - 2 * f)), s = 1 - d * q * q * (3 - 2 * q), c = p[i] > 0 ? 0.117 : -0.117; p[i] = c + (p[i] - c) * s; p[i + 2] = -0.016 + (p[i + 2] + 0.016) * s; } }
/** One geometry from a list of { part, tint: { zone: [r, g, b] | default }, tex? }. Colours are average albedo (linear); 0.25 = the neutral cloth as painted. list[0].life = [dirt 0..1, seed 0..1] of the person. */
export function mergeParts(atlas, list, lod) { const j = mergeSteps(atlas, list, lod); let q; do q = j.next(); while (!q.done); return q.value; }
/** Where the picture `kit` has holes: 64 x 64 squares, from the top (tools/chars/textures.py prints it). */
const HOLES = '0000000007ffffff000000000603800100000000060380010000000006038001000000000603800100000000060380010000000007ffffff00000000000000010000000000000031000000000200103100000000020050010000000000041c0900000000002008010000000002c0020d00000000020002610000000000060205000000000006a611000000000000709100000000008060110000000002d86c190000000000fdefb70000000000f77fff0000000006ffffff0000000007ffffff000007ff7fffffff000007ffffffffff000007bffffff0010000076ffffff0010000076c3ffff0010000047cb7fff00100000772bfffe00100000777fffff001000007fffffff001000007fffffff001000007fffffff001000037fffffff001bbf7fffffffff001fffffffffffff001fffffffffffff001000000000000000100000000000000010000000000000001000000000000000100000000000000010000000000000001000000000000000100000000000000010000000000000001000000000000000100000000000000010000000000000001000000000000000100000000000000010000000000000001000000000000000100000000000000010000000000000001000000000000000100000000000000010000000000000001000000000000000100000000000000010000000000000001ffffffffffffffff';
const holed = (x, y) => (parseInt(HOLES[Math.min(63, Math.max(0, y | 0)) * 16 + (Math.min(63, Math.max(0, x | 0)) >> 2)], 16) >> (3 - (x & 3))) & 1;
/** Upper arm bones -> collar bone of the same side (rig.js B). */
const SHOULDER = { 7: 6, 24: 6, 11: 10, 25: 10 };
/** Hats sit on the brow, not on top of the hair (metres they come down). */
const LOW = { boonie: 0.015, hat_cap: 0.007, hat_white: 0.010, hat_guard: 0.006 };
export function* mergeSteps(atlas, list, lod) {
  const L = list.map((o) => ({ o, g: partLevel(o.part, lod) })).filter((e) => e.g), V = L.reduce((s, e) => s + e.g.v, 0), I = L.reduce((s, e) => s + e.g.i, 0), p = new Float32Array(V * 3), n = new Int8Array(V * 4), uv = new Float32Array(V * 2), t = new Uint8Array(V * 4), si = new Uint8Array(V * 4), sw = new Uint8Array(V * 4), wear = new Uint8Array(V * 4), [dirt, seed] = list[0]?.life || [0.5, 0], idx = V > 65535 ? new Uint32Array(I) : new Uint16Array(I); let v = 0, i = 0; const soft = [], straps = [], runs = [], cut = [];
  const enc = (x) => Math.max(0, Math.min(255, Math.round(Math.sqrt(x / 4) * 255)));
  for (const { o, g } of L) {
    const c = atlas.cell(o.tex || g.tex, o.units || (/^(face|bala|gun|eq|hat)/.test(g.tex) ? 1 : 2)), T = o.tint || {}, lut = []; for (let z = 0; z < 16; z++) { const q = T[z] || (z ? T.all : null); lut.push(q ? q.map((x) => enc(x / 0.25)) : [128, 128, 128]); }   // 128 -> 1.0
    p.set(g.p, v * 3); if (o.part[0] === 'b' && o.part[1] === '_') for (const [q, d] of [['l', 1], ['r', -1]]) { const e = list.find((e) => e.part.startsWith('tie_' + q) || e.part.startsWith('band_' + q)); if (e) { const w = 0.031 * (e.long || 1); pinch(p, v * 3, g.v, d, ...(e.part[0] === 't' ? [0.136, 0.190] : [0.165 - w, 0.165 + w])); } } if (o.long) lengthen(p, v * 3, g.v, o.part.includes('_l_') ? 1 : -1, o.long); if (o.part === 'b_uni') { const e = list.find((q) => q.part.startsWith('bt_')); if (e) intoBoots(p, v * 3, g, e.part === 'bt_hi'); } if (o.back) for (let k = v * 3 + 2, e = k + g.v * 3; k < e; k += 3) p[k] -= o.back;   // packs lie on whatever is worn
    { const low = LOW[o.part]; if (low) for (let k = v * 3 + 1, e = k + g.v * 3; k < e; k += 3) p[k] -= low; }
    if (o.grow) for (let k = v * 3, e = k + g.v * 3; k < e; k += 3) { const x = p[k] > 0 ? 0.205 : -0.205; p[k] = x + (p[k] - x) * o.grow; p[k + 1] = 1.392 + (p[k + 1] - 1.392) * o.grow; p[k + 2] = -0.025 + (p[k + 2] + 0.025) * o.grow; }   // heavier shoulder plates stand off further: the class shows in the outline
    if (o.push) for (let k = v * 3, e = k + g.v * 3; k < e; k += 3) { const x = p[k], z = p[k + 2] + 0.015, l = Math.hypot(x, z) || 1; p[k] += x / l * o.push; p[k + 2] += z / l * o.push; }   // pouches over thinner or thicker clothes
    if (/^(bs|bl)_/.test(o.part)) for (let k = v * 3, e = k + g.v * 3, out = /^b_(uni|guard|tee)/.test(list[0].part) ? 0.0080 : 0.0135; k < e; k += 3) { const y = p[k + 1]; if (y < 1.16) continue; const x = p[k] * 0.38, h = Math.max(0, y - 1.30), z = p[k + 2] + 0.015, l = Math.hypot(x, h, z) || 1, q = out * Math.min(1, (y - 1.16) / 0.06, Math.max(0.6, (1.52 - y) / 0.05)) / l; p[k] += x * q; p[k + 1] += h * q; p[k + 2] += z * q; }   // straps lie on the clothes, never in them
    if (o.tuck) tuck(p, v * 3, g.v); if (o.part === 'scarf' && /^b_(jacket|hoodie|hood)$/.test(list[0].part)) for (let k = v * 3, e = k + g.v * 3; k < e; k += 3) { const q = Math.max(0, Math.min(1, (0.045 - p[k + 2]) / 0.05)), s = 1 - 0.17 * q * q * (3 - 2 * q); p[k] *= s; p[k + 2] = (p[k + 2] + 0.012) * s - 0.012; } if (o.part.startsWith('facecloth') && list.some((e) => e.part === 'b_hood' || e.part.startsWith('hood'))) inHood(p, v * 3, g.v, list[0].part !== 'b_hood'); if (o.part[0] === 'b' && o.part[1] === '_') { if (o.part === 'b_uni' || o.part === 'b_guard') wrists(p, v * 3, g); for (const e of list) if (e.part === 'vest' || e.part.startsWith('sv_') || /^hv\d/.test(e.part)) { yield; under(p, v * 3, g, e.part, e.push || 0); } yield; }
    if (o.part[1] === '_' && o.part[0] === 'g') for (let k = 0; k < g.v; k++) p[(v + k) * 3 + 1] += 3;   // weapons rest far above the body (see rig.js): no dirt or blood of the person on them
    const over = (Math.round(seed * 127) * 2) + (/^(bs|bl|harness)_/.test(o.part) ? 1 : 0), cl = (g.cl ||= g.zone.map((z, k) => 255 * clothOf(o.part, g.tex, z & 15, g.uv[k * 2], g.uv[k * 2 + 1]))); for (let k = 0; k < g.v; k++) { const q = (v + k) * 4; wear[q] = cl[k]; wear[q + 1] = dirt * 255; wear[q + 3] = over; if ((g.zone[k] & 15) === 5) { if (o.weave) wear[q] = 230; else if (T[5]?.bare) wear[q] = 3; } if (o.beads) wear[q] = 148; }
    n.set(g.n, v * 4); si.set(g.si, v * 4); if (/^(bs|bl|harness|sv)_/.test(o.part)) for (let k = v * 4, e = k + g.v * 4; k < e; k++) si[k] = SHOULDER[si[k]] ?? si[k]; sw.set(g.sw, v * 4); const e = 0.0006; for (let k = 0; k < g.v; k++) { uv[(v + k) * 2] = c.x + (e + g.uv[k * 2] * (1 - 2 * e)) * c.sx; uv[(v + k) * 2 + 1] = c.y + (1 - e - g.uv[k * 2 + 1] * (1 - 2 * e)) * c.sy; const q = lut[g.zone[k] & 15]; t[(v + k) * 4] = q[0]; t[(v + k) * 4 + 1] = q[1]; t[(v + k) * 4 + 2] = q[2]; }
    if ((o.part[1] === '_' && o.part[0] === 'b') || o.part.startsWith('a_collar')) soft.push([v, g.v]); if (/^(bs|bl|harness|sv)_/.test(o.part)) straps.push([v, g.v, i, i + g.i, o.part[0] === 's' ? 1.38 : 1.18]);
    for (let k = 0; k < g.i; k++) idx[i + k] = v + g.idx[k]; runs.push([i, i + g.i, v, { uv: g.uv, kit: (o.tex || g.tex) === 'kit' }]); v += g.v; i += g.i; yield;
  }
  for (const b of soft) for (const s of straps) { strapped(p, n, idx, b, s, si); yield; }
  yield* sky(p, n, wear, idx, V);
  // what is worn outside comes first and hides the clothes below it; triangles with holes in their picture come last, as a group with a material of its own
  const out = new idx.constructor(I); let at = 0; for (const [a, b, v0, g] of runs.reverse()) { const kit = g.kit; for (let k = a; k < b; k += 3) { if (kit) { let x0 = 1, x1 = 0, y0 = 1, y1 = 0; for (let c = 0; c < 3; c++) { const q = (idx[k + c] - v0) * 2, x = g.uv[q], y = g.uv[q + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } let h = 0; for (let y = Math.floor(y0 * 64); y <= y1 * 64 && !h; y++) for (let x = Math.floor(x0 * 64); x <= x1 * 64 && !h; x++) h = holed(x, y); if (h) { cut.push(idx[k], idx[k + 1], idx[k + 2]); continue; } } out[at++] = idx[k]; out[at++] = idx[k + 1]; out[at++] = idx[k + 2]; } }
  out.set(cut, at);
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setAttribute('tint', new THREE.BufferAttribute(t, 4, true)); G.setAttribute('wear', new THREE.BufferAttribute(wear, 4, true)); G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); G.setIndex(new THREE.BufferAttribute(out, 1)); G.lod = lod; if (cut.length) { if (at) G.addGroup(0, at, 0); G.addGroup(at, cut.length, 1); } G.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6); return G;
}
