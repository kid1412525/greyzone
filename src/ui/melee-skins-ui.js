// ============================================================
// GREYZONE — melee weapon skins in the melee picker (openMeleePick).
// Each owned blade gets a 3D preview + swatch strip. Skins are bought once
// (profile.skins, shared with gun skins) and chosen per blade in
// profile.melee.skins = { meleeId: skinId }.
// ============================================================
import { spend } from '../econ-funds.js';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ITEMS } from '../items.js';
import { SKINS, MELEE_SKINS, skinDef, skinSwatch } from '../skins.js';
import { buildWeaponModel } from '../weapons.js';
import { weaponModelsGen } from '../weapon-models.js';
import { fmt, esc, toast, uiConfirm, BIG_SPEND } from './inventory-ui.js';

/** Melee-only finishes first, then every gun skin. */
export const meleeSkinIds = () => [...Object.keys(MELEE_SKINS), ...Object.keys(SKINS).filter((id) => !SKINS[id].master)];

// ---------------- 3D thumbnails ----------------
const TW = 260, TH = 96;
let R = null;
function renderer() {
  if (R) return R;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(TW * 2, TH * 2, false);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.2;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight('#e4eaee', '#3a3630', 1.3));
  const key = new THREE.DirectionalLight('#fff1dc', 2.6); key.position.set(0.4, 1.2, 1); scene.add(key);
  const rim = new THREE.DirectionalLight('#9fc4ff', 1.4); rim.position.set(-1, 0.3, -0.6); scene.add(rim);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 10);
  R = { r, scene, cam };
  return R;
}
const THUMB = new Map();
/** Data URL of the blade rendered with a skin (side view), cached. */
export function meleeThumb(id, skin) {
  const key = `${id}|${skin || ''}|${weaponModelsGen()}`;
  if (THUMB.has(key)) return THUMB.get(key);
  let url = '';
  try {
    const { r, scene, cam } = renderer();
    const m = buildWeaponModel({ id, skin: skin || undefined });
    const g = m.group;
    g.rotation.set(0, Math.PI / 2, 0.08);   // blade to the left, side face to the camera
    if (ITEMS[id]?.model === 'tomahawk') g.rotation.z = 0.02;
    g.updateMatrixWorld(true);
    g.traverse((o) => { if (o.isLight) o.intensity *= 0.4; });
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const half = Math.max(s.x / 2 / (TW / TH), s.y / 2) * 1.08;
    Object.assign(cam, { left: -half * (TW / TH), right: half * (TW / TH), top: half, bottom: -half });
    cam.position.set(c.x, c.y, c.z + 2); cam.lookAt(c); cam.updateProjectionMatrix();
    scene.add(g);
    r.setClearColor(0x000000, 0);
    r.render(scene, cam);
    url = r.domElement.toDataURL('image/png');
    scene.remove(g);
  } catch (e) { console.warn('[melee thumb]', e); }
  THUMB.set(key, url);
  return url;
}

// ---------------- picker strip ----------------
/** Extra HTML for one picker row (only for owned blades). */
export function meleeSkinStripHTML(p, id, own, raid) {
  if (!own) return '';
  const cur = p.melee?.skins?.[id] || null, owned = new Set(p.skins || []);
  const S = skinDef(cur);
  const tile = (sid) => {
    const D = skinDef(sid), has = !sid || owned.has(sid), on = (sid || null) === cur;
    const tip = sid ? `${D.name} ${D.en}${D.melee ? '（近接専用）' : ''} — ${has ? '所持' : D.ach ? (D.unlock ? `${D.unlock}（購入不可）` : '実績報酬（購入不可）') : `₵ ${fmt(D.price)}`}\n${D.desc}` : '工場出荷 FACTORY';
    return `<button class="gz-msk-t${on ? ' on' : ''}${has ? '' : ' locked'}${!has && D && D.price > p.money ? ' poor' : ''}${D?.melee ? ' mel' : ''}" data-mskin="${sid || ''}" data-mskin-for="${id}" title="${esc(tip)}"${raid && !has ? ' disabled' : ''}>
      ${sid ? `<i style="background-image:url(${skinSwatch(sid)})"></i>` : '<i class="gz-msk-none"></i>'}${has ? '' : '<s>🔒</s>'}</button>`;
  };
  return `<div class="gz-msk">
    <div class="gz-msk-prev"><img src="${meleeThumb(id, cur)}" alt=""><span>${S ? `${esc(S.name)}<em>${S.en}</em>` : '工場出荷<em>FACTORY</em>'}</span></div>
    <div class="gz-msk-grid">${[null, ...meleeSkinIds()].map(tile).join('')}</div>
  </div>`;
}

/** Click handler for the strip. Returns true when the click was a skin tile. */
export async function handleMeleeSkinClick(e, inv) {
  const b = e.target.closest('[data-mskin-for]');
  if (!b) return false;
  if (b.disabled) return true;
  const p = inv.profile, id = b.dataset.mskinFor, sid = b.dataset.mskin || null;
  if (!p.melee.skins) p.melee.skins = {};
  if (sid && !(p.skins || []).includes(sid)) {
    const D = skinDef(sid);
    if (!D) return true;
    if (D.ach) { inv.sfx?.('uiClick'); toast(D.unlock ? `「${D.name}」は${D.unlock}で解放される` : `「${D.name}」は実績の報酬で解放される（記録 → 実績）`, 'warn'); return true; }   // achievement-only (src/achievements.js)
    if (inv.mode === 'raid') { toast('レイド中はスキンを購入できない', 'warn'); return true; }
    if (p.money < D.price) { toast(`資金が足りない（₵ ${fmt(D.price)}）`, 'warn'); return true; }
    const ok = await uiConfirm(`スキン「${D.name}」を購入しますか？`, { title: 'スキンの購入', titleEn: 'SKIN UNLOCK', ok: `購入 ₵ ${fmt(D.price)}`, safe: D.price >= BIG_SPEND,
      sub: `${D.desc}　購入したスキンは全ての近接武器${D.melee ? '' : '・銃'}に無料で付け替えられる。` });
    if (!ok || p.money < D.price || (p.skins || []).includes(sid)) return true;
    spend(p, D.price, 'skin'); p.skins = [...(p.skins || []), sid];
    inv.sfx?.('buy'); toast(`スキン「${D.name}」を入手  −₵ ${fmt(D.price)}`, 'good');
  } else inv.sfx?.('uiClick');
  if (sid) p.melee.skins[id] = sid; else delete p.melee.skins[id];
  const list = inv.meleePick?.querySelector('.gz-mp-list'), st = list ? list.scrollTop : 0;
  inv.changed?.();
  inv.openMeleePick();
  const l2 = inv.meleePick?.querySelector('.gz-mp-list'); if (l2) l2.scrollTop = st;
  return true;
}
