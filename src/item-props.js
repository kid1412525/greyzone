// ============================================================
// GREYZONE — small items as real models, the same ones that are held in the hands: medicines (h_), throwables (t_), goods (g_).
// Used where an item lies about (ground.js) and for its picture in the inventory (ui/weapon-thumbs.js). The light versions are used:
// they are loaded at the start. Shapes: tools/guns/items_med.py, items_throw.py, items_goods.py.
// ============================================================
import * as THREE from 'three';
import { ITEMS } from './items.js';
import { ammoLv } from './rarity.js';
import { getModGLB, MOD_GLB_NAMES, sharedGeometry } from './weapon-models.js';

const NAMES = new Set(MOD_GLB_NAMES), CLOSED = Math.PI / 2 + 17 * Math.PI / 180;      // the lids of the kits stand open, leaning back by 17°
const nameOf = (id) => { const d = ITEMS[id]; if (!d) return ''; const n = d.type === 'med' ? 'h_' + id.replace(/^m_/, '') : d.type === 'throwable' ? 't_' + d.kind : d.type === 'key' ? (d.card ? 'g_card' : 'g_key') : d.type === 'ammo' ? 'g_ammo' : 'g_' + id.replace(/^[a-z]+_/, ''); return NAMES.has(n) ? n : ''; };
// goods: how they lie when dropped (rotation), how their picture is taken (rotation, direction of the eye)
const FRONT = [0, 0.04, 1], GOODS = {
  g_tape: { rot: [0, 0.35, 0], eye: [0, 0.72, 1] }, g_wire: { rot: [0, 0.35, 0], eye: [0, 0.62, 1] }, g_goldbar: { rot: [0.3, 0.42, 0], eye: [0, 0.55, 1] }, g_cash: { rot: [1.0, 0.15, 0], eye: FRONT },
  g_whiskey: { lie: [-Math.PI / 2, 0, 0], rot: [0, 0.1, 0], eye: [0, 0.1, 1] }, g_fuel: { rot: [0, 0.42, 0], eye: [0, 0.22, 1] }, g_tools: { rot: [0, 0.38, 0], eye: [0, 0.42, 1] }, g_battery: { rot: [0, 0.42, 0], eye: [0, 0.5, 1] },
  g_coffee: { rot: [0, 0.2, 0], eye: [0, 0.3, 1] }, g_tea: { rot: [0, 0.2, 0], eye: [0, 0.34, 1] }, g_sake: { lie: [-Math.PI / 2, 0, 0], rot: [0, 0.1, 0], eye: [0, 0.1, 1] }, g_cig: { lie: [-Math.PI / 2, 0, 0], rot: [0, 0.42, 0], eye: [0, 0.3, 1] },
  g_laptop: { rot: [0, 0.4, 0], eye: [0, 0.42, 1] }, g_defib: { rot: [0, 0.36, 0], eye: [0, 0.3, 1] }, g_radio: { rot: [0, 0.36, 0], eye: [0, 0.3, 1] }, g_circuit: { rot: [1.2, 0.18, 0], eye: FRONT }, g_hdd: { rot: [1.2, 0.18, 0], eye: FRONT },
  g_ammo: { rot: [0.66, 0.26, 0], eye: FRONT },
  g_key: { rot: [1.25, 0.72, 0], eye: FRONT }, g_card: { rot: [1.2, 0.22, 0], eye: FRONT },
};
// keys and cards: one shape for all of them; the plastic takes the colour of the item, the name of the lock is written on the paper
const FIELD = { g_key: [-0.0640, 0.0031, 0, 0.039, 0.0165], g_card: [0.0125, 0.0022, 0.0110, 0.051, 0.0225] }, _tint = new Map(), _name = new Map(), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); sharedGeometry.add(flat);
function nameMat(text, sub, w, h) {
  const k = text + '|' + sub; if (_name.has(k)) return _name.get(k);
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w); const x = c.getContext('2d'), F = (s) => `700 ${s}px "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif`;
  x.fillStyle = '#23262a'; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = sub ? 50 : 74; x.font = F(s); s = Math.min(s, s * 236 / x.measureText(text).width); x.font = F(s); x.fillText(text, 128, c.height * (sub ? 0.38 : 0.53));
  if (sub) { x.font = F(24); x.fillText(sub, 128, c.height * 0.76); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); _name.set(k, m); return m;
}
function dye(g, part, color) {
  g.getObjectByName(part)?.traverse((q) => { if (!q.isMesh) return; const k = q.material.uuid + color; let m = _tint.get(k); if (!m) { m = q.material.clone(); m.color.set(color); _tint.set(k, m); } q.material = m; });
}
function dressKey(g, n, d) {
  dye(g, 'tint', d.color || '#b8b8b0');
  const [x, y, z, w, h] = FIELD[n], W = d.card ? (d.opensName || d.short || '').split(/[ 　]/) : [d.short || d.name], p = new THREE.Mesh(flat, nameMat(W.pop(), d.card ? W.join(' ') || d.area || '認証カード' : '', w, h)); p.position.set(x, y, z); p.scale.set(w, 1, h); p.receiveShadow = true; g.add(p);
}
// cartons of cartridges: the board shows the calibre, the paper band the kind of bullet, the label says both and the level. None of it uses the colours of the rarities.
const BOARD = { '9x19': ['9mm', '#c39a62'], '5.56': ['5.56', '#6f7a48'], '7.62': ['7.62', '#4f6478'], '6.8': ['6.8', '#d8c690'], '8.4': ['.338', '#4a4a4c'], '11m': ['.44', '#93402f'], '12g': ['12GA', '#c98a1e'], '4.7': ['4.7', '#3f8580'] };
const BAND = [[/^(AP)$/, '#1d1d1f'], [/^(SS|M|SC|SABOT)$/, '#8b9298'], [/^HYBRID$/, '#b98d2b'], [/^TR$/, '#c0261c'], [/^(J?SP|HP)$/, '#dd6a1c'], [/^SUB$/, '#2d5fa8'], [/^FLECH$/, '#2f6b3c'], [/^SLUG$/, '#6b4a30']];
const _box = new Map(), PX = 3.2, LID = [-25, 60, -36, 36], SIDE = [-25, 60, 5, 48];      // mm on the model; the lid is at y 54, the front at z 41
const LW = Math.round((LID[1] - LID[0]) * PX), LH = Math.round((LID[3] - LID[2]) * PX), SH = Math.round((SIDE[3] - SIDE[2]) * PX);
const sheet = (() => {      // both labels as one piece: one draw call
  const v = LH / (LH + SH), m = (a) => a / 1000, y = m(54.75), z = m(41.45), [a, b, c, d] = LID.map(m), [e, f, h, i] = SIDE.map(m), G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute([a, y, d, b, y, d, b, y, c, a, y, c, e, h, z, f, h, z, f, i, z, e, i, z], 3));
  G.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  G.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1 - v, 1, 1 - v, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1 - v, 0, 1 - v], 2));
  G.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); sharedGeometry.add(G); return G;
})();
function dressAmmo(g, id) {
  const d = ITEMS[id], [cal, board] = BOARD[d.caliber] || [d.caliber, '#a08a68'], kind = (d.short || '').split(' ').slice(1).join(' ').toUpperCase() || 'FMJ', lv = ammoLv(id), band = BAND.find(([re]) => re.test(kind))?.[1] || '#efece2', k = cal + '|' + kind + '|' + lv;
  dye(g, 'tint', board); dye(g, 'band', band);
  let mat = _box.get(k);
  if (!mat) {
    const c = document.createElement('canvas'); c.width = LW; c.height = LH + SH; const x = c.getContext('2d'), INK = '#1b1b1a', F = (s) => `800 ${s}px "Helvetica Neue", Arial, "Hiragino Sans", "Noto Sans JP", sans-serif`;
    const text = (t, px, py, size, max, col = INK, al = 'left') => { x.font = F(size); const s = Math.min(size, size * max / x.measureText(t).width); x.font = F(s); x.textAlign = al; x.textBaseline = 'alphabetic'; x.fillStyle = col; x.fillText(t, px, py); };
    const paper = (y, h) => { x.fillStyle = '#ece7d8'; x.fillRect(0, y, LW, h); x.strokeStyle = INK; x.lineWidth = 2.5; x.strokeRect(6, y + 6, LW - 12, h - 12); };
    const level = (y, h, s) => {      // Lv and as many bars as the level
      x.fillStyle = INK; x.fillRect(6, y, LW - 12, h); text('Lv' + lv, 16, y + h * 0.5 + s * 0.36, s, 90, '#f4f0e4');
      const w = (LW - 122) / 5; for (let i = 0; i < 5; i++) { x.fillStyle = i < lv ? '#f4f0e4' : '#4b4a47'; x.fillRect(106 + i * w, y + h * 0.24, w - 7, h * 0.52); }
    };
    paper(0, LH); text(cal, LW / 2, 100, 104, LW - 34, INK, 'center'); text(kind, LW / 2, 158, 50, LW - 40, INK, 'center'); level(LH - 60, 54, 42);
    paper(LH, SH); x.fillStyle = INK; x.fillRect(6, LH + 6, LW * 0.4 - 6, SH - 12); text('Lv' + lv, LW * 0.2 + 3, LH + SH / 2 + 22, 62, LW * 0.34, '#f4f0e4', 'center'); text(kind, LW * 0.7, LH + SH / 2 + 26, 74, LW * 0.52, INK, 'center');      // the front: kind and level only, so large that they can be read in a cell of the bag (the level on the left: the number of rounds is written over the right)
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; mat = new THREE.MeshStandardMaterial({ map, roughness: 0.72, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); _box.set(k, mat);
  }
  const p = new THREE.Mesh(sheet, mat); p.receiveShadow = true; g.add(p);
}
/** Is there a model of this item at all (it may still be loading)? */
export const hasProp = (id) => !!nameOf(id);
export const propReady = (id) => { const n = nameOf(id); return !!n && !!getModGLB(n); };
/** The item put away: caps on, needles in, lids shut. y up, front +Z. Geometry and materials are shared with every other copy. null: no model (yet). */
export function itemProp3D(id, picture = false) {
  const n = nameOf(id), src = n && getModGLB(n); if (!src) return null;
  const g = src.clone(), part = (k) => g.getObjectByName(k), hide = (k) => { const o = part(k); if (o) o.visible = false; };
  if (n.startsWith('h_')) { hide('needle'); const l = part('lid'), s = part('sleeve'); if (l) l.rotation.x = CLOSED; if (s) s.position.y += 0.024; }
  if (picture) hide('strap');      // the clip of a card would only make the card small
  if (FIELD[n]) { dressKey(g, n, ITEMS[id]); if (!picture) g.scale.multiplyScalar(1.3); }      // small and precious: a little larger than life on the ground, or nobody would see one at night
  if (n === 'g_ammo') dressAmmo(g, id);
  return g;
}
/** The same, turned the way it comes to lie when it is dropped. */
export function itemOnFloor(id) {
  const g = itemProp3D(id); if (!g) return null; const n = nameOf(id), w = new THREE.Group(); w.add(g);
  if (/^h_(stim|light|clear|pain)/.test(n) || (n.startsWith('t_') && n !== 't_knife')) g.rotation.z = Math.PI / 2;
  else if (n === 'h_gel') g.rotation.x = -Math.PI / 2;
  else if (GOODS[n]?.lie) g.rotation.set(...GOODS[n].lie);
  return w;
}
/** How it is turned for its picture: [rotation x, y, z] of the item, then the direction of the eye. */
export function propView(id) {
  const n = nameOf(id);
  if (/^h_(kit|surg)/.test(n)) return { rot: [1.0, Math.PI + 0.12, 0], eye: FRONT };      // shut, the lid with the name turned to the eye
  if (/^h_(stim|light|clear2|pain3)/.test(n)) return { rot: [0, 0, -0.72], eye: [0, 0.06, 1] };
  if (/^h_band/.test(n)) return { rot: [0, 0.4, 0], eye: [0.25, 0.75, 1] };
  if (n === 't_knife') return { rot: [Math.PI / 2, 0.3, 0.72], eye: [0, 0.06, 1], order: 'ZYX' };      // flat side to the eye, across the cell
  if (n.startsWith('t_')) return { rot: [0, -0.35, 0], eye: [0.15, 0.22, 1] };
  if (n.startsWith('h_')) return { rot: [0, 0.18, 0], eye: [0, 0.28, 1] };
  return GOODS[n] || { rot: [0, 0.5, 0], eye: [0, 0.6, 1] };
}
