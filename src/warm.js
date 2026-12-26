// ============================================================
// GREYZONE — ready before the first draw (初めて描く前の下準備).
// The graphics card builds its program for a kind of surface the first time something is drawn with it. For the baked guns and the coated
// glass of the sights that takes half a second each, and it would happen right when a gun is taken up or a dropped one comes into view.
// So one sample of every kind is compiled in the background while a menu is up, and then drawn once into a few pixels nobody sees
// (the last step of the card's own compiler only runs with a real draw call).
// ============================================================
import * as THREE from 'three';

const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap'];
/** Everything about a mesh that asks for a program of its own: the material and the layout of the vertices. */
export function kindOf(o, m) {
  const g = o.geometry, A = Object.keys(g.attributes).sort().map((k) => { const a = g.attributes[k]; return `${k}${a.itemSize}${(a.array || a.data?.array)?.constructor.name}${a.normalized ? 'n' : ''}${a.isInterleavedBufferAttribute ? a.data.stride + '/' + a.offset : ''}`; });
  return [m.type, m.customProgramCacheKey?.(), m.transparent, m.side, m.blending, m.depthWrite, m.alphaTest > 0, m.alphaToCoverage, m.vertexColors, m.flatShading, MAPS.filter((k) => m[k]), !!o.isSkinnedMesh, !!g.index, A].join('|');
}
/** One mesh for every kind of surface among the given objects that is not in `known` yet (and is put there). swap(mesh): the material it will really be drawn with. */
export function samplesOf(roots, known = new Set(), swap = (o) => o.material) {
  const L = [];
  for (const r of roots) r.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || Array.isArray(o.material)) return; const m = swap(o), k = kindOf(o, m); if (known.has(k)) return; known.add(k);
    const s = new THREE.Mesh(o.geometry, m); s.frustumCulled = false; s.castShadow = s.receiveShadow = !m.transparent && !m.isMeshBasicMaterial; L.push(s);
  });
  return L;
}

/** Send every picture of the scene to the card, a few at a time, then draw all of it once into a few pixels, also what lies behind the camera: afterwards nothing on the map is new to the card. stop(): time is up. slice: that many kinds of surface a picture instead of all at once (the game goes on between them). */
export async function drawAll(renderer, scene, camera, like, stop, slice = 0) {
  const T = new Set(), M = new Set(), was = []; let t = performance.now(); const t0 = t;
  scene.traverseVisible((o) => { for (const m of [].concat(o.material || [])) if (!M.has(m)) { M.add(m); for (const k in m) if (m[k]?.isTexture && !m[k].isRenderTargetTexture) T.add(m[k]); for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture && !u.value.isRenderTargetTexture) T.add(u.value); } });
  for (const x of T) { if (stop()) return null; if (x.image && x.version > 0) renderer.initTexture(x); if (performance.now() - t > 25) { await frame(); t = performance.now(); } }
  const G = []; if (slice) { const N = new Map(); scene.traverseVisible((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material) { const k = [].concat(o.material)[0]; N.has(k) ? N.get(k).push(o) : N.set(k, [o]); } }); for (const L of N.values()) { if (!G.length || G.at(-1).n >= slice) G.push({ n: 0, L: [] }); G.at(-1).n++; G.at(-1).L.push(...L); } }
  const target = new THREE.WebGLRenderTarget(8, 8, { type: like.texture.type, depthTexture: new THREE.DepthTexture(8, 8, THREE.UnsignedIntType) }), rt = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate, t1 = performance.now();
  scene.traverseVisible((o) => { if (o.isMesh && o.material) { was.push([o, o.frustumCulled, o.perObjectFrustumCulled]); o.frustumCulled = false; if (o.isBatchedMesh) o.perObjectFrustumCulled = false; } });
  const once = () => { const r = renderer.getRenderTarget(), u = renderer.shadowMap.autoUpdate; try { renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(target); renderer.render(scene, camera); } finally { renderer.setRenderTarget(r); renderer.shadowMap.autoUpdate = u; } };
  try {
    if (!G.length) once(); else for (const g of G) {      // the others are put on a layer the camera does not see, only while this picture is drawn
      if (stop()) break; const own = new Set(g.L), off = []; for (const q of G) for (const o of q.L) if (!own.has(o)) { off.push([o, o.layers.mask]); o.layers.mask = 0; }
      try { once(); } finally { for (const [o, m] of off) o.layers.mask = m; } await frame();
    }
  } finally { renderer.setRenderTarget(rt); renderer.shadowMap.autoUpdate = au; for (const [o, f, p] of was) { o.frustumCulled = f; if (o.isBatchedMesh) o.perObjectFrustumCulled = p; } target.depthTexture.dispose(); target.dispose(); }
  return { textures: T.size, send: Math.round(t1 - t0), draw: Math.round(performance.now() - t1) };
}

const frame = () => new Promise((r) => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 200); });
/**
 * Compile the samples (meshes or whole objects) for the light of `scene` and draw each of them once, one per frame. target: a render target
 * of the format they will be drawn into (disposed here). shadows: they throw shadows in that scene too. stop(): true = no longer wanted. Resolves with what it cost.
 */
export async function warmUp(renderer, scene, camera, samples, target, { shadows = false, stop = () => false } = {}) {
  const stage = new THREE.Scene(), lights = [], log = { kinds: samples.length, compile: 0, draw: [] };
  scene.traverseVisible((o) => { if (o.isLight && o.layers.test(camera.layers)) lights.push(o); });
  const set = () => { stage.environment = scene.environment; stage.environmentIntensity = scene.environmentIntensity; stage.fog = scene.fog; };      // the lights stay where they are, the stage only lists them
  const on = (fn) => { const rt = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate; set(); renderer.setRenderTarget(target); renderer.shadowMap.autoUpdate = shadows; try { return fn(); } finally { renderer.setRenderTarget(rt); renderer.shadowMap.autoUpdate = au; } };
  try {
    let t = performance.now(); stage.children = [...lights, ...samples]; const p = on(() => renderer.compileAsync(stage, camera)); log.issue = Math.round(performance.now() - t); await p; log.compile = Math.round(performance.now() - t);
    for (const s of samples) { if (stop()) break; await frame(); t = performance.now(); const v = s.visible; s.visible = true; stage.children = [...lights, s]; on(() => renderer.render(stage, camera)); s.visible = v; log.draw.push(+(performance.now() - t).toFixed(1)); }
  } finally { stage.children = []; target.depthTexture?.dispose(); target.dispose(); }
  return log;
}
