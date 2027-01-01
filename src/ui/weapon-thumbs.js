// ============================================================
// GREYZONE — rendered 3D weapon thumbnails for the inventory UI.
// itemIcon() (icons.js) calls weaponThumbIcon(). Every item with a model has its picture ready as a file (public/icons, drawn by
// tools/icons.mjs with this very code), so it is there from the first frame. A gun with attachments or a skin shows the bare gun's file
// until its own picture is drawn: tagged with data-gzt="<key>" and queued. The flat SVG is only for things without any picture. When rendered, every tagged element in the document is swapped
// for an <img> in place (no UI rebuild). One shared offscreen WebGL renderer, <= 2 renders per frame.
// ============================================================
import * as THREE from 'three';
import { studio, BOXES, LAMPS } from './studio.js';
import { ITEMS } from '../items.js';
import { buildWeaponModel, buildPartModel, disposeModel } from '../weapons.js';
import { storedIcons, storeIcon } from './icon-store.js';
import { ICON_FILES } from './icon-files.js';
import { hasProp, propReady, itemProp3D, propView } from '../item-props.js';
import { getWeaponGLB, getMeleeGLB, weaponModelsGen, WEAPON_MODELS_EVENT } from '../weapon-models.js';

const LRU_MAX = 420, PER_FRAME = 2, PX_PER_CELL = 128, MAX_W = 512, MAX_H = 256;
const cache = new Map();        // key -> blob url (insertion order = LRU order)
const lastUrl = new Map();      // item uid (else id|skin) -> its last shown thumbnail: kept on screen while a re-render
                                // (new attachment / skin) is pending, instead of flashing the flat SVG for a frame
const baseOf = (item, id) => item?.uid || `${id}|${item?.skin || ''}`;
const queued = new Map();       // key -> item snapshot waiting for render
const waitingModels = new Set(); // keys deferred until the GLBs have loaded
const fileOf = (id) => (ICON_FILES[id] && !window.__gzBake ? `${(import.meta.env && import.meta.env.BASE_URL) || '/'}icons/${id}.${ICON_FILES[id]}.webp` : '');
if (typeof Image !== 'undefined') setTimeout(() => { for (const id in ICON_FILES) { const u = fileOf(id); if (u) { const i = new Image(); i.fetchPriority = 'low'; i.src = u; } } }, 0);      // all of them while the title is up (≈ 2 MB)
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
const hasGLB = (d, id = '') => (id && hasProp(id) ? propReady(id) : d.type === 'mod' ? weaponModelsGen() > 0 : d.type === 'melee' ? weaponModelsGen() > 0 && !!getMeleeGLB(d.motion || d.model) : !window.__gzProceduralGuns && !!((d.glb && getWeaponGLB(d.glb)) || getWeaponGLB(d.model)));

function init() {
  if (R || failed) return !failed;
  try {
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
    R.setPixelRatio(1);
    R.setClearColor(0x000000, 0);
    R.outputColorSpace = THREE.SRGBColorSpace;
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 1.3;                      // small pictures on coloured tiles: brighter than the bench, and with more light from behind
    const RIMS = { ...BOXES, backL: [[3.2, 2.4, -4.6], [1.6, 4.4], 15, '#e6eeff'], backR: [[3.4, 1.8, 4.8], [1.4, 4.0], 11, '#fff0e0'] };
    scene = new THREE.Scene(); studio(R, scene, { boxes: RIMS, lamps: { ...LAMPS, rim: [[1.4, 1.5, -0.7], 4.2, '#dfe8ff'] } });
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
  } catch (e) { failed = true; R = null; console.warn('[weapon-thumbs] disabled', e?.message || e); }
  return !failed;
}

function cacheSet(k, url) {
  cache.delete(k); cache.set(k, url);
  if (cache.size > LRU_MAX) cache.delete(cache.keys().next().value);   // blob urls are tiny; left unrevoked since tiles may still show them
}

// where the eye stands for each kind of part
const VIEW = { sight: [-1, 0.42, 0.78], muzzle: [-1, 0.22, -0.42], barrel: [-1, 0.16, -0.2], grip: [-1, 0.2, -0.5], pgrip: [-1, 0.16, 0.35], mag: [-1, 0.2, -0.4], stock: [-1, 0.24, 0.42], tactical: [-1, 0.42, -0.72] };
const _e = new THREE.Vector3(), _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _b = new THREE.Box3();

/** Draw the weapon or part into R's canvas (read it back in the same task). */
function draw(snap) {
  const d = ITEMS[snap.id];
  const cw = Math.max(1, d.w || 2), ch = Math.max(1, d.h || 1);
  const sc = Math.min(1, MAX_W / (cw * PX_PER_CELL), MAX_H / (ch * PX_PER_CELL));
  const W = Math.round(cw * PX_PER_CELL * sc), H = Math.round(ch * PX_PER_CELL * sc);
  const part = d.type === 'mod', prop = !part && hasProp(snap.id) ? propView(snap.id) : null, { group } = prop ? { group: new THREE.Group() } : part ? buildPartModel(snap.id) : buildWeaponModel(snap);
  if (prop) { const m = itemProp3D(snap.id, true); m.rotation.set(...prop.rot, prop.order || 'XYZ'); group.add(m); group.rotation.y = -Math.PI / 2; }      // front towards -X: the studio is lit for things seen from there
  scene.add(group);
  group.updateMatrixWorld(true);
  // guns from the side (-X), muzzle (-Z) to the left; parts turned a little, so that one sees what they are
  const eye = _e.set(...(prop ? [-prop.eye[2], prop.eye[1], prop.eye[0]] : part ? VIEW[d.slot] || VIEW.grip : [-1, 0, 0])).normalize();
  const lean = d.type === 'melee' && cw === ch ? 0.70 : 0; cam.up.set(0, Math.cos(lean), Math.sin(lean)); cam.position.copy(eye); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);   // a knife in a square cell lies across it
  const box = _b.makeEmpty(), inv = cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  group.traverseVisible((o) => { const p = o.isMesh && o.geometry.attributes.position; if (!p) return; const m = _m.multiplyMatrices(inv, o.matrixWorld), n = Math.max(1, p.count >> 12); for (let i = 0; i < p.count; i += n) box.expandByPoint(_p.fromBufferAttribute(p, i).applyMatrix4(m)); });
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3()).applyMatrix4(cam.matrixWorld);
  const pad = 1.06;
  let hw = (size.x * pad) / 2, hh = (size.y * pad) / 2;
  if (hw / hh < W / H) hw = hh * (W / H); else hh = hw / (W / H);
  cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh;
  cam.position.copy(ctr).addScaledVector(eye, 5);
  cam.updateProjectionMatrix();
  R.setSize(W, H, false);
  R.render(scene, cam);
  scene.remove(group);
  if (!prop) disposeModel(group);      // (what props are made of is shared)
}

function renderOne(k, snap) {
  draw(snap);
  R.domElement.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    cacheSet(k, url); if (!R.getContext().isContextLost()) storeIcon(k, blob);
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
    if (cache.get(k) === data) cacheSet(k, url); if (!R.getContext().isContextLost()) storeIcon(k, blob);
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
  if (!init()) { for (const k of [...queued.keys()]) giveUp(k); queued.clear(); return; }
  let n = 0;
  for (const [k, snap] of queued) {
    queued.delete(k);
    if (cache.has(k)) continue;
    try { renderOne(k, snap); } catch (e) { console.warn('[weapon-thumbs]', k, e?.message || e); giveUp(k); }
    if (++n >= PER_FRAME) break;
  }
  if (queued.size) raf = requestAnimationFrame(pump);
}

/** No picture will come (the model failed to load, no WebGL): the flat drawing after all. */
function giveUp(k) {
  const svg = drawing.get(k); drawing.delete(k); pendingSnap.delete(k); waitingModels.delete(k); hopeless.add(k); told(k, svg || '');
  if (svg) for (const el of document.querySelectorAll('[data-gzt]')) if (el.getAttribute('data-gzt') === k && el.classList.contains('gz-wait')) {
    const t = document.createElement('template'); t.innerHTML = svg.trim(); const n = t.content.firstElementChild; if (!n) continue;
    if (el.hasAttribute('data-tip-item')) n.setAttribute('data-tip-item', el.getAttribute('data-tip-item')); el.replaceWith(n);
  }
}
const drawing = new Map(), hopeless = new Set(), asking = new Map();      // key -> its flat SVG · keys without a picture · key -> who waits for it
const told = (k, v) => { for (const f of asking.get(k) || []) f(v); asking.delete(k); };
/** Resolves with the url of the picture `k` (data-gzt), or with SVG markup when there will be none. */
export const whenPicture = (k) => (cache.has(k) ? Promise.resolve(cache.get(k)) : hopeless.has(k) ? Promise.resolve('') : new Promise((r) => { if (!asking.has(k)) asking.set(k, []); asking.get(k).push(r); }));

function swapIn(k) {
  const url = cache.get(k);
  if (!url) return;
  drawing.delete(k); told(k, url);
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
  if (!hasGLB(d, id)) { waitingModels.add(k); queued.delete(k); pendingSnap.set(k, snapshot(item, d, id)); return; }
  queued.set(k, snapshot(item, d, id));
  if (!raf) raf = requestAnimationFrame(pump);
}
const pendingSnap = new Map();
const snapshot = (item, d, id) => ({ id, mods: item?.mods ? { ...item.mods } : undefined, skin: item?.skin, base: baseOf(item, id) });

window.addEventListener(WEAPON_MODELS_EVENT, () => {
  for (const k of [...waitingModels]) {      // (also called for one full version while the light ones are still on their way: the others go on waiting)
    const s = pendingSnap.get(k); if (!s || cache.has(k)) { waitingModels.delete(k); pendingSnap.delete(k); continue; }
    if (hasGLB(ITEMS[s.id], s.id)) { waitingModels.delete(k); queued.set(k, s); pendingSnap.delete(k); } else if (weaponModelsGen() > 0) giveUp(k);
  }
  if (queued.size && !raf) raf = requestAnimationFrame(pump);
});

storedIcons().then((L) => { for (const [k, blob] of L) if (!cache.has(k)) { cacheSet(k, URL.createObjectURL(blob)); waitingModels.delete(k); pendingSnap.delete(k); queued.delete(k); swapIn(k); } }).catch(() => {});

// A picture that will not load (a file of an earlier release on a page left open, a saved picture the browser lost) must never show as a
// broken image: it is hidden at once and drawn again here.
if (typeof document !== 'undefined') document.addEventListener('error', (e) => {
  const el = e.target;
  if (!(el instanceof HTMLImageElement) || !el.classList.contains('gz-thumb')) return;
  const src = el.getAttribute('src') || '', file = /icons\/([^/]+)\.[0-9a-f]{8}\.webp$/.exec(src);
  let k = el.getAttribute('data-gzt') || '';
  if (file) { delete ICON_FILES[file[1]]; k ||= `${file[1]}|||${ITEMS[file[1]]?.glb || ''}`; }
  for (const [key, url] of cache) if (url === src) { k = key; cache.delete(key); }
  for (const [key, url] of lastUrl) if (url === src) lastUrl.delete(key);
  const [id, mods, skin] = k.split('|'), d = ITEMS[id];
  el.style.visibility = 'hidden';
  if (!d) return;
  el.setAttribute('data-gzt', k);
  if (cache.has(k)) return swapIn(k);
  enqueue(k, { id, skin: skin || undefined, mods: mods ? Object.fromEntries(mods.split(',').map((x) => x.split('='))) : undefined }, d, id);
}, true);

/** Markup for a weapon icon: the rendered <img> when cached, else an empty cell tagged for the later swap. */
export function weaponThumbIcon(item, d, svgFallback) {
  if (failed || typeof document === 'undefined' || !d) return svgFallback;
  const id = idOf(item, d);
  if (!id) return svgFallback;
  const k = keyOf(item, id, d);
  const base = baseOf(item, id), plain = !item?.skin && !Object.values(item?.mods || {}).some(Boolean), file = fileOf(id);
  const url = cache.get(k) || (plain ? file : '');
  if (url) { if (url !== file) cacheSet(k, url); lastUrl.set(base, url); if (lastUrl.size > LRU_MAX * 2) lastUrl.delete(lastUrl.keys().next().value); return `<img class="gz-svg gz-thumb" src="${url}" alt="" draggable="false" data-gzt-done="1">`; }
  const prev = lastUrl.get(base);   // same weapon, other attachments
  if (prev && hasGLB(d, id) && init()) {   // draw the new picture now instead of showing the old one for a frame
    let now = null;
    try { now = renderNow(k, snapshot(item, d, id)); } catch (e) { console.warn('[weapon-thumbs]', k, e?.message || e); }
    if (now) return `<img class="gz-svg gz-thumb" src="${now}" alt="" draggable="false" data-gzt-done="1">`;
  }
  if (hopeless.has(k) || (weaponModelsGen() > 0 && !hasGLB(d, id))) return svgFallback;
  drawing.set(k, svgFallback); enqueue(k, item, d, id);
  if (prev || file) return `<img class="gz-svg gz-thumb" src="${prev || file}" alt="" draggable="false" data-gzt="${k}">`;
  return `<svg data-gzt="${k}" class="gz-svg gz-wait" viewBox="${/viewBox="([^"]+)"/.exec(svgFallback)?.[1] || '0 0 100 50'}" xmlns="http://www.w3.org/2000/svg"></svg>`;
}

/** tools/icons.mjs: every item with a model → [[id, webp data url]]. */
export async function bakeIcons(quality = 0.86, only = null) {
  if (!init()) throw new Error('no WebGL'); const out = [];
  for (const [id, d] of Object.entries(ITEMS)) { if (only && !only.test(id)) continue; if (!(d.type === 'weapon' || d.type === 'mod' || d.type === 'melee' || hasProp(id)) || !hasGLB(d, id)) continue; draw({ id }); out.push([id, R.domElement.toDataURL('image/webp', quality)]); }
  return out;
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
