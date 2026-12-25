// ============================================================
// GREYZONE — models of the medicines held in the hands (med-hands.js): injectors, tablet bottles, sprays, gel, dressings, kits.
// Made by tools/guns/items_med.py: public/models/mods/h_<name>.glb and _lo.glb, one per item (m_stim → h_stim). While one is loading,
// or if it is missing, the simple shapes built in med-hands.js stay.
// ============================================================
import { getModGLB, fetchWhole } from './weapon-models.js';

const nameOf = (id) => 'h_' + String(id || '').replace(/^m_/, '');
/** Have the full version ready before it comes into view. */
export const wantMed = (id) => fetchWhole('mod:' + nameOf(id));

/** Put the item's model into a holder whose own children are the simple shapes. holder.userData.keep: children that stay in any case. → the parts that move, by name (null: simple shapes) */
export function dressMed(holder, id, turn = 0) {
  const u = holder.userData, src = id ? getModGLB(nameOf(id), true) : null;
  if (u.src === src) return u.parts || null; u.src = src;
  if (u.model) { holder.remove(u.model); u.model = u.parts = null; }      // geometry and materials belong to the store
  for (const o of holder.children) o.visible = !src || !!u.keep?.includes(o);
  if (!src) return null;
  const m = u.model = src.clone(); m.rotation.y = turn; m.visible = true; u.parts = {};
  m.traverse((o) => { if (o.name && !u.parts[o.name]) { u.parts[o.name] = o; o.userData.y0 = o.position.y; } if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  if (u.parts.cap) u.parts.cap.visible = false;      // in the pocket while it is used
  holder.add(m); return u.parts;
}
/** Shift a part along the item (m from where it was made). */
export const slide = (o, y) => { if (o) o.position.y = o.userData.y0 + y; };
