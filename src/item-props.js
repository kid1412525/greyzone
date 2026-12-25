// ============================================================
// GREYZONE — small items as real models, the same ones that are held in the hands: medicines (h_), throwables (t_), goods (g_).
// Used where an item lies about (ground.js) and for its picture in the inventory (ui/weapon-thumbs.js). The light versions are used:
// they are loaded at the start. Shapes: tools/guns/items_med.py, items_throw.py, items_goods.py.
// ============================================================
import * as THREE from 'three';
import { ITEMS } from './items.js';
import { getModGLB, MOD_GLB_NAMES } from './weapon-models.js';

const NAMES = new Set(MOD_GLB_NAMES), CLOSED = Math.PI / 2 + 17 * Math.PI / 180;      // the lids of the kits stand open, leaning back by 17°
const nameOf = (id) => { const d = ITEMS[id]; if (!d) return ''; const n = d.type === 'med' ? 'h_' + id.replace(/^m_/, '') : d.type === 'throwable' ? 't_' + d.kind : 'g_' + id.replace(/^[a-z]+_/, ''); return NAMES.has(n) ? n : ''; };
/** Is there a model of this item at all (it may still be loading)? */
export const hasProp = (id) => !!nameOf(id);
export const propReady = (id) => { const n = nameOf(id); return !!n && !!getModGLB(n); };
/** The item put away: caps on, needles in, lids shut. y up, front +Z. Geometry and materials are shared with every other copy. null: no model (yet). */
export function itemProp3D(id) {
  const n = nameOf(id), src = n && getModGLB(n); if (!src) return null;
  const g = src.clone(), part = (k) => g.getObjectByName(k), hide = (k) => { const o = part(k); if (o) o.visible = false; };
  if (n.startsWith('h_')) { hide('needle'); const l = part('lid'), s = part('sleeve'); if (l) l.rotation.x = CLOSED; if (s) s.position.y += 0.024; }
  return g;
}
/** The same, turned the way it comes to lie when it is dropped. */
export function itemOnFloor(id) {
  const g = itemProp3D(id); if (!g) return null; const n = nameOf(id), w = new THREE.Group(); w.add(g);
  if (/^h_(stim|light|clear|pain)/.test(n) || (n.startsWith('t_') && n !== 't_knife')) g.rotation.z = Math.PI / 2;
  else if (n === 'h_gel') g.rotation.x = -Math.PI / 2;
  else if (n.startsWith('g_')) g.rotation.set(...(ITEMS[id].lie || [0, 0, 0]));
  return w;
}
/** How it is turned for its picture: [rotation x, y, z] of the item, then the direction of the eye. */
export function propView(id) {
  const n = nameOf(id), d = ITEMS[id];
  if (/^h_(kit|surg)/.test(n)) return { rot: [0, Math.PI, 0], eye: [0.10, 1, 0.62] };      // shut, seen from above: the name on the lid
  if (/^h_(stim|light|clear2|pain3)/.test(n)) return { rot: [0, 0, -0.72], eye: [0, 0.06, 1] };
  if (/^h_band/.test(n)) return { rot: [0, 0.4, 0], eye: [0.25, 0.75, 1] };
  if (n === 't_knife') return { rot: [Math.PI / 2, 0.79, 0], eye: [0, 0, 1], order: 'ZYX' };
  if (n.startsWith('t_')) return { rot: [0, -0.35, 0], eye: [0.15, 0.22, 1] };
  if (n.startsWith('h_')) return { rot: [0, 0.18, 0], eye: [0, 0.28, 1] };
  return d?.view || { rot: [0, 0.5, 0], eye: [0, 0.6, 1] };
}
