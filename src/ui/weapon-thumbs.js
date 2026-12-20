// ============================================================
// GREYZONE — rendered 3D weapon thumbnails for the inventory UI.
// itemIcon() (icons.js) calls weaponThumbIcon(); until the thumbnail exists it returns the flat SVG tagged
// with data-gzt="<key>" and queues a render. When rendered, every tagged element in the document is swapped
// for an <img> in place (no UI rebuild). One shared offscreen WebGL renderer, <= 2 renders per frame.
// ============================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ITEMS } from '../items.js';
import { buildWeaponModel } from '../weapons.js';
import { getWeaponGLB, WEAPON_MODELS_EVENT } from '../weapon-models.js';

const LRU_MAX = 200, PER_FRAME = 2, PX_PER_CELL = 128, MAX_W = 512, MAX_H = 256;
const cache = new Map();        // key -> blob url (insertion order = LRU order)
const lastUrl = new Map();      // item uid (else id|skin) -> its last shown thumbnail: kept on screen while a re-render
                                // (new attachment / skin) is pending, instead of flashing the flat SVG for a frame
const baseOf = (item, id) => item?.uid || `${id}|${item?.skin || ''}`;
const queued = new Map();       // key -> item snapshot waiting for render
const waitingModels = new Set(); // keys deferred until the GLBs have loaded
let R = null, scene = null, cam = null, raf = 0, failed = false;

const modId = (m) => (typeof m === 'string' ? m : m?.id) || '';
function keyOf(item, id, d) {
  const mods = item?.mods ? Object.entries(item.mods).filter(([, m]) => m).map(([s, m]) => `${s}=${modId(m)}`).sort().join(',') : '';
  return `${id}|${mods}|${item?.skin || ''}|${d.glb || ''}`;
}
let REV = null;
function idOf(item, d) {
  if (item?.id && ITEMS[item.id] === d) return item.id;
  if (!REV) { REV = new Map(); for (const [k, v] of Object.entries(ITEMS)) REV.set(v, k); }
  return REV.get(d) || '';
}
const hasGLB = (d) => !window.__gzProceduralGuns && !!((d.glb && getWeaponGLB(d.glb)) || getWeaponGLB(d.model));

function init() {
  if (R || failed) return !failed;
  try {
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
    R.setPixelRatio(1);
    R.setClearColor(0x000000, 0);
    R.outputColorSpace = THREE.SRGBColorSpace;
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 1.35;
    scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(R);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 1.2;
    pm.dispose();
    const key = new THREE.DirectionalLight(0xfff4e6, 2.2); key.position.set(-1.5, 2.5, 1.2);
    const fill = new THREE.DirectionalLight(0xcfe0ff, 0.9); fill.position.set(-2, 0.5, -1.5);
    const rim = new THREE.DirectionalLight(0xffffff, 0.8); rim.position.set(1, 1.5, -1);
    scene.add(key, fill, rim, new THREE.HemisphereLight(0xffffff, 0x556070, 0.6));
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
  } catch (e) { failed = true; R = null; console.warn('[weapon-thumbs] disabled', e?.message || e); }
  return !failed;
}

function cacheSet(k, url) {
  cache.delete(k); cache.set(k, url);
  if (cache.size > LRU_MAX) cache.delete(cache.keys().next().value);   // blob urls are tiny; left unrevoked since tiles may still show them
}

function disposeModel(group) {
  group.traverse((o) => { if (o.isMesh) o.geometry?.dispose(); });   // geometries are per-clone; materials are shared singletons -> keep
}

/** Draw the weapon into R's canvas (read it back in the same task). */
function draw(snap) {
  const d = ITEMS[snap.id];
  const cw = Math.max(1, d.w || 2), ch = Math.max(1, d.h || 1);
  const sc = Math.min(1, MAX_W / (cw * PX_PER_CELL), MAX_H / (ch * PX_PER_CELL));
  const W = Math.round(cw * PX_PER_CELL * sc), H = Math.round(ch * PX_PER_CELL * sc);
  const { group } = buildWeaponModel(snap);
  scene.add(group);
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  // side view from -X: muzzle (-Z) points to screen-left
  const pad = 1.06;
  let hw = (size.z * pad) / 2, hh = (size.y * pad) / 2;
  if (hw / hh < W / H) hw = hh * (W / H); else hh = hw / (W / H);
  cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh;
  cam.position.set(ctr.x - 5, ctr.y, ctr.z); cam.up.set(0, 1, 0); cam.lookAt(ctr);
  cam.updateProjectionMatrix();
  R.setSize(W, H, false);
  R.render(scene, cam);
  scene.remove(group);
  disposeModel(group);
}

function renderOne(k, snap) {
  draw(snap);
  R.domElement.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    cacheSet(k, url);
    if (snap.base) lastUrl.set(snap.base, url);
    swapIn(k);
  }, 'image/png');
}

/**
 * Re-render right now (same frame as the UI rebuild): a weapon that already had a picture got a new attachment / skin.
 * Shown at once as a data URL (no frame of the old picture); swapped for a blob URL in the cache when encoded.
 * At most SYNC_MAX per SYNC_WIN ms so opening a stash full of uncached weapons still goes through the queue.
 */
const SYNC_MAX = 2, SYNC_WIN = 250;
let syncT = 0, syncN = 0;
function renderNow(k, snap) {
  const now = performance.now();
  if (now - syncT > SYNC_WIN) { syncT = now; syncN = 0; }
  if (syncN >= SYNC_MAX) return null;
  syncN++;
  draw(snap);
  const data = R.domElement.toDataURL('image/png');
  R.domElement.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    if (cache.get(k) === data) cacheSet(k, url);
    if (snap.base && lastUrl.get(snap.base) === data) lastUrl.set(snap.base, url);
  }, 'image/png');
  cacheSet(k, data);
  if (snap.base) lastUrl.set(snap.base, data);
  queued.delete(k);
  return data;
}

function pump() {
  raf = 0;
  if (!queued.size) return;
  if (!init()) { queued.clear(); return; }
  let n = 0;
  for (const [k, snap] of queued) {
    queued.delete(k);
    if (cache.has(k)) continue;
    try { renderOne(k, snap); } catch (e) { console.warn('[weapon-thumbs]', k, e?.message || e); }
    if (++n >= PER_FRAME) break;
  }
  if (queued.size) raf = requestAnimationFrame(pump);
}

function swapIn(k) {
  const url = cache.get(k);
  if (!url) return;
  for (const el of document.querySelectorAll('[data-gzt]')) {
    if (el.getAttribute('data-gzt') !== k) continue;
    const img = document.createElement('img');
    img.className = 'gz-svg gz-thumb'; img.src = url; img.alt = ''; img.draggable = false;
    img.setAttribute('data-gzt-done', '1');
    if (el.hasAttribute('data-tip-item')) img.setAttribute('data-tip-item', el.getAttribute('data-tip-item'));   // hover details (src/ui/hover-tip.js)
    el.replaceWith(img);
  }
}

function enqueue(k, item, d, id) {
  if (queued.has(k)) return;
  if (!hasGLB(d)) { waitingModels.add(k); queued.delete(k); pendingSnap.set(k, snapshot(item, d, id)); return; }
  queued.set(k, snapshot(item, d, id));
  if (!raf) raf = requestAnimationFrame(pump);
}
const pendingSnap = new Map();
const snapshot = (item, d, id) => ({ id, mods: item?.mods ? { ...item.mods } : undefined, skin: item?.skin, base: baseOf(item, id) });

window.addEventListener(WEAPON_MODELS_EVENT, () => {
  for (const k of waitingModels) { const s = pendingSnap.get(k); if (s && hasGLB(ITEMS[s.id])) { queued.set(k, s); pendingSnap.delete(k); } }
  waitingModels.clear();
  if (queued.size && !raf) raf = requestAnimationFrame(pump);
});

/** Markup for a weapon icon: the rendered <img> when cached, else the given flat SVG (tagged for later swap). */
export function weaponThumbIcon(item, d, svgFallback) {
  if (failed || typeof document === 'undefined' || !d) return svgFallback;
  const id = idOf(item, d);
  if (!id) return svgFallback;
  const k = keyOf(item, id, d);
  const url = cache.get(k);
  const base = baseOf(item, id);
  if (url) { cacheSet(k, url); lastUrl.set(base, url); if (lastUrl.size > LRU_MAX * 2) lastUrl.delete(lastUrl.keys().next().value); return `<img class="gz-svg gz-thumb" src="${url}" alt="" draggable="false" data-gzt-done="1">`; }
  const prev = lastUrl.get(base);   // same weapon, other attachments
  if (prev && hasGLB(d) && init()) {   // draw the new picture now instead of showing the old one for a frame
    let now = null;
    try { now = renderNow(k, snapshot(item, d, id)); } catch (e) { console.warn('[weapon-thumbs]', k, e?.message || e); }
    if (now) return `<img class="gz-svg gz-thumb" src="${now}" alt="" draggable="false" data-gzt-done="1">`;
  }
  enqueue(k, item, d, id);
  if (prev) return `<img class="gz-svg gz-thumb" src="${prev}" alt="" draggable="false" data-gzt="${k}">`;
  return svgFallback.replace('<svg ', `<svg data-gzt="${k}" `);
}

// ---------------- slot anchors in thumbnail space (簡易改造 quick-mod.js) ----------------
const anchorCache = new Map();
/**
 * Where each mod slot sits on the weapon's thumbnail, as [u, v] fractions (0..1, left/top origin) of the picture
 * box that `weaponThumbIcon` fills (same side view and fit as `draw`). null when the model is not ready.
 */
export function thumbAnchors(item) {
  const d = item && ITEMS[item.id];
  if (!d || d.type !== 'weapon') return null;
  if (d.glb && !hasGLB(d) && !window.__gzProceduralGuns) return null;   // glb still loading: procedural fallback differs
  const k = keyOf(item, item.id, d);
  if (anchorCache.has(k)) return anchorCache.get(k);
  const cw = Math.max(1, d.w || 2), ch = Math.max(1, d.h || 1);
  let res = null;
  try {
    const { group, anchors } = buildWeaponModel({ id: item.id, mods: item.mods ? { ...item.mods } : undefined, skin: item.skin });
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const pad = 1.06;
    let hw = (size.z * pad) / 2, hh = (size.y * pad) / 2;
    if (hw / hh < cw / ch) hw = hh * (cw / ch); else hh = hw / (cw / ch);
    res = {};
    for (const [s, p] of Object.entries(anchors || {})) {
      if (!p || !p.isVector3) continue;
      const q = p.clone().applyMatrix4(group.matrixWorld);
      res[s] = [Math.max(0, Math.min(1, 0.5 + (q.z - ctr.z) / (2 * hw))), Math.max(0, Math.min(1, 0.5 - (q.y - ctr.y) / (2 * hh)))];
    }
    disposeModel(group);
  } catch (e) { console.warn('[weapon-thumbs] anchors', e?.message || e); return null; }
  anchorCache.set(k, res);
  if (anchorCache.size > 120) anchorCache.delete(anchorCache.keys().next().value);
  return res;
}
