// The page behind tools/gear/shot.mjs: pictures of the gear models in the very light of the item icons (src/ui/studio.js, the settings of
// src/ui/weapon-thumbs.js), and the list of what every piece of gear shows today (?list).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { pieces } from '/src/chars/gear/weigh.js';
import { studio, BOXES, LAMPS } from '/src/ui/studio.js';

const root = document.getElementById('r');
const TYPES = [['backpack', 'バックパック'], ['armor', 'ボディアーマー'], ['helmet', 'ヘルメット'], ['rig', 'リグ']];
const RC = ['#9aa0a0', '#5f9a58', '#4b84c4', '#8f5fc4', '#d0a23c', '#c8402f'];

window.list = async () => {
  const [{ ITEMS }, { rarityOf }, { itemIcon }, { ICON_FILES }] = await Promise.all([import('/src/items.js'), import('/src/rarity.js'), import('/src/ui/icons.js'), import('/src/ui/icon-files.js')]);
  const out = [];
  for (const [t, name] of TYPES) {
    const L = Object.entries(ITEMS).filter(([, d]) => d.type === t);
    const h = document.createElement('h2'); h.textContent = `${name} ${L.length}種類`; root.append(h);
    const g = document.createElement('div'); g.className = 'g'; g.style.gridTemplateColumns = 'repeat(9, minmax(0, 1fr))'; root.append(g);
    for (const [id, d] of L) {
      const e = document.createElement('div'), kind = ICON_FILES[id] ? '3D' : 'SVG'; e.className = 't'; e.style.setProperty('--c', RC[rarityOf(d)]); e.style.setProperty('--k', d.color || '#888');
      e.innerHTML = `<div class="i">${itemIcon({ id }, d)}</div><b>${d.short || d.name}${d.retired ? '（廃止）' : ''}</b><i>${id}・${d.gw ? `${d.gw}×${d.gh}マス` : `クラス${d.armorClass}`}・${kind}</i>`; g.append(e); out.push([id, t, rarityOf(d), kind]);
    }
  }
  return out;
};

const ld = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), models = new Map();
let R, scene;
function init() {
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setClearColor(0, 0);
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.3; scene = new THREE.Scene();
  const RIMS = { ...BOXES, backL: [[3.2, 2.4, -4.6], [1.6, 4.4], 15, '#e6eeff'], backR: [[3.4, 1.8, 4.8], [1.4, 4.0], 11, '#fff0e0'] };      // = weapon-thumbs.js init()
  studio(R, scene, { boxes: RIMS, lamps: { ...LAMPS, rim: [[1.4, 1.5, -0.7], 4.2, '#dfe8ff'] } });
}
const load = async (u) => { if (!models.has(u)) models.set(u, (await ld.loadAsync(u)).scene); return models.get(u); };

/** The cloth for the throat belongs to the person, not to the picture of the helmet: loose pieces wholly below the chin are left out. */
function bare(o) {
  const g = o.geometry = o.geometry.clone(), P = g.attributes.position.array, I = g.index.array, pc = pieces(P, I), lo = new Float32Array(pc.n).fill(9), hi = new Float32Array(pc.n).fill(-9), z = new Float32Array(pc.n).fill(-9); for (let i = 0; i < pc.id.length; i++) { const k = pc.id[i]; lo[k] = Math.min(lo[k], P[i * 3 + 1]); hi[k] = Math.max(hi[k], P[i * 3 + 1]); z[k] = Math.max(z[k], P[i * 3 + 2]); }
  g.setIndex([...I].filter((_, i) => { const k = pc.id[I[i - (i % 3)]]; return !(hi[k] + lo[k] < -0.35 && lo[k] < -0.235 && z[k] > 0.05); }));
}
/** One picture → png/webp data url. az: degrees around the piece (0 = its front), el: above it, lod: which copy (name__1 …). pad: air around it. */
window.pic = async ({ url, az = 0, el = 10, w = 512, h = 512, lod = 0, pad = 1.08, fixed = 0, type = 'image/png', front = 1, shade = 0 }) => {
  if (!R) init();
  const src = await load(url), g = new THREE.Group(), m = src.clone(true);
  m.traverse((o) => { if (o.isMesh || o.isGroup) { const k = /__(\d)$/.exec(o.name); if (o.isMesh) o.visible = (k ? +k[1] : 0) === lod; if (o.isMesh && shade) o.material = new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.7 }); } });
  if (/hm_(maska|kongo|heavy)/.test(url)) m.traverse((o) => { if (o.isMesh) bare(o); });
  m.rotation.y = -Math.PI / 2 * front - az * Math.PI / 180; g.add(m); scene.add(g); g.updateMatrixWorld(true);
  const e = el * Math.PI / 180, eye = new THREE.Vector3(-Math.cos(e), Math.sin(e), 0), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
  cam.position.copy(eye); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
  const box = new THREE.Box3(), inv = cam.matrixWorld.clone().invert(), v = new THREE.Vector3(); let tris = 0;
  g.traverseVisible((o) => { const p = o.isMesh && o.geometry.attributes.position; if (!p) return; tris += (o.geometry.index?.count || p.count) / 3; const mm = inv.clone().multiply(o.matrixWorld); for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(mm)); });
  const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()).applyMatrix4(cam.matrixWorld);
  let hw = s.x * pad / 2, hh = s.y * pad / 2; if (fixed) hw = hh = fixed / 2;
  if (hw / hh < w / h) hw = hh * w / h; else hh = hw * h / w;
  Object.assign(cam, { left: -hw, right: hw, top: hh, bottom: -hh }); cam.position.copy(c).addScaledVector(eye, 5); cam.updateProjectionMatrix();
  R.setSize(w, h, false); R.render(scene, cam); scene.remove(g);
  return { data: R.domElement.toDataURL(type, 0.9), tris, calls: R.info.render.calls };
};
document.title = 'ready';
