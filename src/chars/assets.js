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
const FS = `uniform sampler2D t; uniform float n; varying vec2 vUv; void main(){ if (n < 0.5) { gl_FragColor = texture2D(t, vUv); return; } vec2 s = vec2(1.0 / n, 1.0); float x = texture2D(t, vUv * s).r, y = texture2D(t, (vUv + vec2(1.0, 0.0)) * s).r, r = texture2D(t, (vUv + vec2(2.0, 0.0)) * s).r, m = n > 3.5 ? texture2D(t, (vUv + vec2(3.0, 0.0)) * s).r : 0.0; gl_FragColor = vec4(x, y, r, m); }`;
const U = 8, R = 10;   // columns and rows of units; a body takes 2 x 2 units, a face or a gun one
export class CharAtlas {
  constructor(renderer, size = 4096) {
    this.r = renderer; this.size = size; const mk = (s, srgb) => { const t = new THREE.WebGLRenderTarget(s, s * R / U, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace }); t.texture.anisotropy = 4; return t; };
    this.c = mk(size, true); this.n = mk(size / 2, false); this.free = new Set(Array.from({ length: U * R }, (_, i) => i)); this.cells = new Map(); this.use = 0;
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null }, n: { value: 0 } }, vertexShader: VS, fragmentShader: FS, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false })); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); this.cam = new THREE.Camera(); this.clear();
    this.mat = charMaterial(this); this.jobs = [];
  }
  clear() { const r = this.r, p = r.getRenderTarget(), c = new THREE.Color(), a = r.getClearAlpha(); r.getClearColor(c); r.setRenderTarget(this.c); r.setClearColor(0x808080, 1); r.clear(true, false, false); r.setRenderTarget(this.n); r.setClearColor(new THREE.Color().setRGB(0.5, 0.5, 0.85, THREE.LinearSRGBColorSpace), 0); r.clear(true, false, false); r.setClearColor(c, a); r.setRenderTarget(p); }
  /** Place in the atlas for a picture: { x, y, s } in 0..1 (y up). Loads it on first use. */
  cell(name, units = 1) {
    let c = this.cells.get(name); if (c) { c.used = ++this.use; return c; } let at = this.find(units); if (at < 0) { this.evict(units); at = this.find(units); } if (at < 0) {   // no room at all: borrow a picture of the same sort rather than paint over somebody's clothes
      const sort = (n) => (/^gun/.test(n) ? 1 : /^(face|bala)/.test(n) ? 2 : units); console.warn('[chars] atlas full', name); for (const [k, q] of this.cells) if (sort(k) === sort(name) && q.units === units) { this.cells.set(name, { ...q, refs: 1e6 }); return q; } return this.cells.values().next().value; }
    const X = at % U, Y = Math.floor(at / U); for (let j = 0; j < units; j++) for (let i = 0; i < units; i++) this.free.delete((Y + j) * U + X + i); c = { x: X / U, y: Y / R, sx: units / U, sy: units / R, units, at, used: ++this.use, refs: 0, ok: false }; this.cells.set(name, c);
    c.load = Promise.all(['c', 'n'].map((k) => image(`${name}_${k}`))).then(([a, b]) => { this.draw(this.c, a, c, 0); this.draw(this.n, b, c, b ? Math.max(3, Math.round(b.width / b.height)) : 3); c.ok = true; }); return c;
  }
  find(n) { for (let y = 0; y + n <= R; y += n) for (let x = 0; x + n <= U; x += n) { let ok = true; for (let j = 0; j < n && ok; j++) for (let i = 0; i < n; i++) if (!this.free.has((y + j) * U + x + i)) { ok = false; break; } if (ok) return y * U + x; } return -1; }
  /** Throws out pictures nobody on the map wears any more, oldest first. */
  evict(n) { for (const [k, c] of [...this.cells].filter((e) => !e[1].refs).sort((a, b) => a[1].used - b[1].used)) { this.cells.delete(k); const X = c.at % U, Y = Math.floor(c.at / U); for (let j = 0; j < c.units; j++) for (let i = 0; i < c.units; i++) this.free.add((Y + j) * U + X + i); if (this.find(n) >= 0) return; } }
  draw(rt, img, c, n) {
    if (!img) return; const r = this.r, t = new THREE.Texture(img); t.colorSpace = n ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 1; t.needsUpdate = true; const u = this.q.material.uniforms; u.t.value = t; u.n.value = n; const p = r.getRenderTarget(), ac = r.autoClear, S = rt.width, S2 = rt.height; rt.viewport.set(Math.round(c.x * S), Math.round(c.y * S2), Math.round(c.sx * S), Math.round(c.sy * S2)); r.autoClear = false; r.setRenderTarget(rt); r.render(this.s, this.cam); r.setRenderTarget(p); r.autoClear = ac; t.dispose();
  }
  dispose() { this.c.dispose(); this.n.dispose(); this.q.geometry.dispose(); this.q.material.dispose(); this.mat.dispose(); }
}
const images = new Map();
function image(f) { if (!images.has(f)) images.set(f, again(() => new Promise((res, no) => { const i = new Image(); i.onload = () => res(i); i.onerror = no; i.src = `${TEX}${f}.webp`; })).catch(() => { console.warn('[chars] picture missing', f); images.delete(f); return null; })); return images.get(f); }

/** Cloth, skin and gear: tint and blood from the vertices, dirt and folds from the pictures. */
function charMaterial(A) {
  const m = new THREE.MeshStandardMaterial({ map: A.c.texture, normalMap: A.n.texture, roughness: 1, metalness: 0, alphaTest: 0.4 }); m.name = 'char';
  m.onBeforeCompile = (s) => {
    s.uniforms.uDust = DUST;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; varying vec3 vBind; varying vec4 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position; vTint = vec4(tint.rgb * tint.rgb * 4.0, tint.a);')
      .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\nobjectNormal += vec3(1e-5, 2e-5, 1e-5);');   // never without a direction: one impossible number would spread over the whole picture in the bloom
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vBind; varying vec4 vTint; vec4 spN; uniform float uDust;
      float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `
      spN = texture2D(normalMap, vNormalMapUv); float blotch = n3(vBind * 9.0) * 0.6 + n3(vBind * 31.0) * 0.4; float low = smoothstep(0.75, 0.05, vBind.y);
      diffuseColor.rgb *= vTint.rgb * (1.0 - 0.42 * smoothstep(0.45, 0.95, blotch + low * 0.28));
      if (uDust > 0.0 && vBind.y < 2.0) { float du = uDust * smoothstep(0.80, 0.06, vBind.y + (blotch - 0.5) * 0.62); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.150, 0.147, 0.140) * (0.75 + 0.5 * blotch), du * 0.86 * (1.0 - spN.a)); }
      float bl = smoothstep(0.42, 0.62, vTint.a * 1.25 - 0.30 * n3(vBind * 46.0) + 0.02) * step(0.02, vTint.a);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.006, 0.005), bl * 0.94);`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float E = dot(reflectedLight.directDiffuse, vec3(1.0)) * 3.14 / max(0.06, dot(diffuseColor.rgb, vec3(1.0))), sh = 1.0 - smoothstep(0.15, 1.6, E); reflectedLight.indirectDiffuse *= 1.15 + 0.95 * sh + (1.0 + 2.0 * sh) * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6); }')   // people stand out a little from the scenery: a fill of sky light where no lamp or sun reaches, most at the outline (nothing in the dark)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(max(0.2, spN.b), 0.34, bl * 0.8);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = spN.a * (1.0 - bl);')
      .replace('#include <normal_fragment_maps>', '{ if (spN.a > 0.9 && spN.b < 0.12) totalEmissiveRadiance += diffuseColor.rgb * 2.2; vec3 mapN = vec3(spN.xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN); }');
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 lit = totalDiffuse + totalSpecular; float L = max(lit.r, max(lit.g, lit.b)); if (L > 0.6) outgoingLight -= lit * (1.0 - (0.6 + 0.6 * (1.0 - exp((0.6 - L) / 0.6))) / L); }
      #include <opaque_fragment>`);   // faces, masks and white cloth keep their drawing in the beam of a lamp or beside a muzzle flash (no glare, no bloom)
  };
  m.customProgramCacheKey = () => 'gz-char'; return m;
}

// ---------------------------------------------------------------- merging
/** Hair under a hat: what sticks out of the average skull (gear.mjs ell) is pressed down, from the rim of a cap upwards. */
function tuck(p, i0, n) { for (let i = i0, e = i0 + n * 3; i < e; i += 3) { const x = p[i], y = p[i + 1] - 1.655, z = p[i + 2] + 0.002, r = Math.hypot(x, y, z), L = 0.005 + 1 / Math.sqrt((x / r / 0.096) ** 2 + (y / r / 0.118) ** 2 + (z / r / 0.112) ** 2); if (r <= L) continue; const h = Math.hypot(x, z) || 1, q = Math.max(0, Math.min(1, 0.5 - z / h * 0.8)), rim = 0.30 - 0.42 * q * q * (3 - 2 * q), k = Math.max(0, Math.min(1, (Math.asin(y / r) - rim + 0.05) / 0.14)), s = 1 + (L / r - 1) * k; p[i] = x * s; p[i + 1] = 1.655 + y * s; p[i + 2] = z * s - 0.002; } }
/** One geometry from a list of { part, tint: { zone: [r, g, b] | default }, tex? }. Colours are average albedo (linear); 0.25 = the neutral cloth as painted. */
export function mergeParts(atlas, list, lod) {
  const L = list.map((o) => ({ o, g: partLevel(o.part, lod) })).filter((e) => e.g), V = L.reduce((s, e) => s + e.g.v, 0), I = L.reduce((s, e) => s + e.g.i, 0), p = new Float32Array(V * 3), n = new Int8Array(V * 4), uv = new Float32Array(V * 2), t = new Uint8Array(V * 4), si = new Uint8Array(V * 4), sw = new Uint8Array(V * 4), idx = V > 65535 ? new Uint32Array(I) : new Uint16Array(I); let v = 0, i = 0;
  const enc = (x) => Math.max(0, Math.min(255, Math.round(Math.sqrt(x / 4) * 255)));
  for (const { o, g } of L) {
    const c = atlas.cell(o.tex || g.tex, o.units || (/^(face|bala|gun|eq|hat)/.test(g.tex) ? 1 : 2)), T = o.tint || {}, lut = []; for (let z = 0; z < 16; z++) { const q = T[z] || (z ? T.all : null); lut.push(q ? q.map((x) => enc(x / 0.25)) : [128, 128, 128]); }   // 128 -> 1.0
    p.set(g.p, v * 3); if (o.push) for (let k = v * 3, e = k + g.v * 3; k < e; k += 3) { const x = p[k], z = p[k + 2] + 0.015, l = Math.hypot(x, z) || 1; p[k] += x / l * o.push; p[k + 2] += z / l * o.push; }   // pouches over thinner or thicker clothes
    if (o.tuck) tuck(p, v * 3, g.v);
    if (o.part[1] === '_' && o.part[0] === 'g') for (let k = 0; k < g.v; k++) p[(v + k) * 3 + 1] += 3;   // weapons rest far above the body (see rig.js): no dirt or blood of the person on them
    n.set(g.n, v * 4); si.set(g.si, v * 4); sw.set(g.sw, v * 4); const e = 0.0006; for (let k = 0; k < g.v; k++) { uv[(v + k) * 2] = c.x + (e + g.uv[k * 2] * (1 - 2 * e)) * c.sx; uv[(v + k) * 2 + 1] = c.y + (1 - e - g.uv[k * 2 + 1] * (1 - 2 * e)) * c.sy; const q = lut[g.zone[k] & 15]; t[(v + k) * 4] = q[0]; t[(v + k) * 4 + 1] = q[1]; t[(v + k) * 4 + 2] = q[2]; }
    for (let k = 0; k < g.i; k++) idx[i + k] = v + g.idx[k]; v += g.v; i += g.i;
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setAttribute('tint', new THREE.BufferAttribute(t, 4, true)); G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); G.setIndex(new THREE.BufferAttribute(idx, 1)); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6); return G;
}
