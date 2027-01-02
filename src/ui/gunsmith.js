// ============================================================
// GREYZONE — gunsmith screen (weapon modding).
// The weapon is rendered in 3D at the centre; every mod slot is a card
// around it, joined by a leader line to the point where it mounts.
// Click a card to attach / swap / remove a part.
// ============================================================
import { spend, purchase } from '../econ-funds.js';
import { modChipsHTML } from './mod-fx.js';
import { barHTML, setHTML } from './stat-bar.js';   // bars past 100, 専用一式
import * as THREE from 'three';
import { studio } from './studio.js';
import { dofRender } from '../postfx.js';   // menu depth of field
import { CALIBERS, ITEMS, def } from '../items.js';
import { buildWeaponModel, disposeModel } from '../weapons.js';
import { MOD_SLOTS, MOD_SLOT_LABEL, MOD_SLOT_EN, modFits, wstats, attachMod } from '../mods.js';
import { newItem } from '../inventory.js';
import { itemIcon } from './icons.js';
import { spread } from './quick-mod.js';   // non-overlapping 1-D card spread
import { SKINS, skinSwatch, skinOf } from '../skins.js';
import { isMasterLive } from '../master-custom.js';
import { masterPanelHTML } from './master-ui.js';
import { weaponId } from '../weapon-stats.js';
import { toast, uiConfirm } from './inventory-ui.js';
import { MAX_GUN_PRESETS, ensureGunPresets, presetsFor, saveGunPreset, renameGunPreset, deleteGunPreset, defaultName, planApply } from '../gun-presets.js';   // saved builds
import { masteryPanelHTML } from '../mastery.js';   // weapon mastery block in the stats panel
import { STATS_ALL as STATS, stats5, statDetail } from '../weapon-stats.js';   // five player-facing stats
import { recoilPlotHTML } from './recoil-plot.js';

import { bestOffer, recordTrade } from '../traders.js';
const idOfDef = (d) => Object.keys(ITEMS).find((k) => ITEMS[k] === d);
const buyPriceOf = (d) => bestOffer(idOfDef(d))?.unit ?? Infinity;   // cheapest trader at current loyalty (src/traders.js)
const fmt = (n) => Math.round(n).toLocaleString('en-US');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Card placement: every slot on the side of the gun where the part really is (the view has the muzzle on the
// left, same arrangement as the quick-mod window): stock / pistol grip right, muzzle / barrel / foregrip left,
// sight / tactical above, magazine below. Cards are spread so they never overlap, and the camera distance keeps
// the gun inside the box the cards leave free (a drum or long magazine never hangs over the card below).
const SIDE = { stock: 'R', pgrip: 'R', muzzle: 'L', barrel: 'L', grip: 'L', sight: 'T', tactical: 'T', mag: 'B' };
const ORDER = ['muzzle', 'barrel', 'grip', 'stock', 'pgrip', 'sight', 'tactical', 'mag'];   // tie-break inside a side
const FALLBACK = { sight: [0.45, 0.2], tactical: [0.3, 0.45], muzzle: [0.03, 0.4], barrel: [0.15, 0.45], grip: [0.32, 0.6], pgrip: [0.62, 0.66], mag: [0.5, 0.75], stock: [0.9, 0.45] };   // in the free box
const EDGE = 14, GAP = 10, CLEAR = 20, HINT = 14;   // px: stage margin, card gap, card ↔ gun clearance, extra top/bottom band (hint line)

/** 縦反動 / 横反動 sub-lines under コントロール (percent vs the stock weapon; lower = better). */
function recoilLines(e, bs) {
  const L = (jp, v, b) => { const p = Math.round((v / b - 1) * 100); return `<span>${jp} <b>${v.toFixed(2)}</b>${p ? `<i class="${p < 0 ? 'up' : 'down'}">${p > 0 ? '+' : '−'}${Math.abs(p)}%</i>` : ''}</span>`; };
  return `<div class="gz-gs-sub gz-gs-rec">${L('縦反動', e.recoilV, bs.recoilV)}${L('横反動', e.recoilH, bs.recoilH)}</div>`;
}

/** Effect chips for a mod part (green ▲ = buff, red ▼ = debuff) — mod-fx.js */
const modChips = (d, w = null) => modChipsHTML(d, w);
/** Highest magnification a wstats() result gives when aiming (scoped views show adsZoom × 1.6, optics.js SCOPE_K). */
const magOf = (s) => (s.zoomRange ? s.zoomRange[1] : (s.adsZoom || 1) * (s.scope ? 1.6 : 1));

let R = null; // shared renderer (one WebGL context for the whole session)
function renderer() {
  if (R) return R;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(); studio(r, scene);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.01, 20);
  R = { r, scene, cam };
  return R;
}

/** Which mod slots exist on this weapon (any mod in the game fits it). */
function slotsFor(w) {
  const out = new Set();
  for (const d of Object.values(ITEMS)) if (d.type === 'mod' && modFits(w, d)) out.add(d.slot);
  return out;
}

export class Gunsmith {
  /** inv: InventoryUI instance (provides mountMod / unmountMod / ammoSources / changed) */
  constructor(inv) {
    this.inv = inv;
    this.el = null;
    this.weapon = null;
    this.yaw = 0; this.yawT = 0;
    this.pick = null;
  }

  get isOpen() { return !!this.el; }

  open(weapon) {
    if (this.el) this.close(true);
    this.weapon = weapon;
    this.resetDraft();
    this.yaw = -0.5; this.yawT = 0;
    const d = def(weapon);
    const el = document.createElement('div');
    el.className = 'gz-gs';
    el.innerHTML = `
      <div class="gz-gs-head">
        <div class="gz-gs-tab">改造<em>MODDING</em></div>
        <div class="gz-gs-title"><b>${esc(d.name)}</b><span class="gz-gs-cnt"></span></div>
        <div class="gz-gs-funds"${this.inv.mode === 'stash' ? '' : ' hidden'}><span>資金<em>FUNDS</em></span><b data-gs-money></b></div>
        <div class="gz-gs-actions"><div class="gz-gs-pending" data-gs-pending></div><button class="gz-gs-btn" data-act="strip">すべて外す<em>STRIP</em></button><button class="gz-gs-btn" data-act="revert">元に戻す<em>RESET</em></button><button class="gz-gs-btn gz-gs-save" data-act="save">保存<em>SAVE</em></button><button class="gz-gs-btn" data-act="close">戻る<em>ESC</em></button></div>
      </div>
      <div class="gz-gs-body">
        <div class="gz-gs-stage"><div class="gz-gs-grid"></div><svg class="gz-gs-lines"></svg><div class="gz-gs-cards"></div><div class="gz-gs-hint">ドラッグで回転 ・ スロットをクリックでパーツを選択 ・ 未所持パーツは「保存」で購入</div></div>
        <div class="gz-gs-side"><div class="gz-gs-stats"></div><div class="gz-gs-presets"></div><div class="gz-gs-skins"></div></div>
      </div>`;
    const R0 = renderer();
    el.querySelector('.gz-gs-stage').prepend(R0.r.domElement);
    R0.r.domElement.className = 'gz-gs-canvas';
    document.body.appendChild(el);
    this.el = el;
    this.stage = el.querySelector('.gz-gs-stage');
    this.svg = el.querySelector('.gz-gs-lines');
    this.cards = el.querySelector('.gz-gs-cards');

    this.ac = new AbortController();
    const sig = { signal: this.ac.signal };
    window.addEventListener('keydown', (e) => this.onKey(e), { capture: true, signal: this.ac.signal });
    el.addEventListener('click', (e) => this.onClick(e), sig);
    el.addEventListener('change', (e) => { const i = e.target.closest('[data-gp-rename]'); if (i) { if (renameGunPreset(this.inv.profile, i.dataset.gpRename, i.value)) { this.inv.profile.save?.(); toast('名前を変更', 'info'); } this.renderPresets(); } }, sig);
    el.addEventListener('contextmenu', (e) => e.preventDefault(), sig);
    let drag = null;
    this.stage.addEventListener('pointerdown', (e) => { if (e.target.closest('.gz-gs-card, .gz-gs-pick')) return; drag = { x: e.clientX, yaw: this.yawT }; this.closePick(); }, sig);
    window.addEventListener('pointermove', (e) => { if (drag) this.yawT = Math.max(-1.2, Math.min(1.2, drag.yaw + (e.clientX - drag.x) * 0.006)); }, sig);
    window.addEventListener('pointerup', () => { drag = null; }, sig);
    window.addEventListener('resize', () => this.layout(), sig);
    window.addEventListener('gz-weapon-models', (e) => { if (!this.model?.wait || this.model.wait.some((n) => e.detail?.includes(n)) || e.detail?.length > 1) this.rebuild(); }, sig);   // models landed (weapon-models.js)

    this.rebuild();
    this.layout();
    const loop = () => { if (!this.el) return; this.raf = requestAnimationFrame(loop); this.frame(); };
    this.yaw = this.yawT - 0.6;
    loop();
    this.inv.sfx?.('uiClick');
  }

  close(force = false) {
    if (!this.el) return;
    if (!force && this.dirty()) { this.askSave(); return; }
    cancelAnimationFrame(this.raf);
    this.ac.abort();
    if (this.model) { R.scene.remove(this.model.group); disposeModel(this.model.group); }
    this.model = null;
    this.el.remove();
    this.el = null;
    this.pick = null;
    this.inv.sfx?.('uiClick');
  }

  onKey(e) {
    if (e.key !== 'Escape' && e.target.matches?.('input, textarea')) { e.stopImmediatePropagation(); return; }   // typing a build name: the letters go to the box (i / m / f used to be swallowed)
    // swallow keys so the inventory / game underneath doesn't react
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (this.confirm) this.closeConfirm(); else if (this.pick) this.closePick(); else this.close(); return; }
    if (['Tab', 'KeyI', 'KeyM', 'KeyF'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }

  // ------------------------------------------------ draft (changes are only applied on save)
  resetDraft() {
    this.draft = { ...(this.weapon.mods || {}) };
    this.draftSkin = this.weapon.skin || null;
  }

  /** The weapon as it would be after saving (used for the model, cards and stats). */
  view() { return { ...this.weapon, mods: this.draft, skin: this.draftSkin || undefined }; }

  changes() {
    const w = this.weapon, out = [];
    for (const s of MOD_SLOTS) {
      const a = w.mods?.[s] || null, b = this.draft[s] || null;
      if (a === b) continue;
      out.push({ slot: s, from: a, to: b, cost: b?._buy ? buyPriceOf(def(b)) : 0 });
    }
    const skinCost = this.draftSkin && !(this.inv.profile?.skins || []).includes(this.draftSkin) ? SKINS[this.draftSkin].price : 0;
    const skinChanged = (this.draftSkin || null) !== (w.skin || null);
    return { mods: out, skinChanged, skinCost, cost: out.reduce((a, c) => a + c.cost, 0) + skinCost };
  }

  dirty() { const c = this.changes(); return c.mods.length > 0 || c.skinChanged; }

  renderPending() {
    const el = this.el.querySelector('[data-gs-pending]');
    if (!el) return;
    const c = this.changes(), n = c.mods.length + (c.skinChanged ? 1 : 0);
    const money = this.inv.profile?.money || 0;
    el.innerHTML = n ? `<span>未保存の変更 <b>${n}</b> 件</span>${c.cost ? `<span class="${c.cost > money ? 'poor' : ''}">購入額 <b>₵ ${fmt(c.cost)}</b></span>` : ''}` : '';
    const save = this.el.querySelector('[data-act=save]');
    save.disabled = !n;
    save.innerHTML = c.cost ? `保存して購入 ₵ ${fmt(c.cost)}<em>SAVE &amp; BUY</em>` : '保存<em>SAVE</em>';
    this.el.querySelector('[data-act=revert]').disabled = !n;
  }

  /** Apply the draft: detach / mount owned parts / buy missing parts and the skin. */
  save() {
    const inv = this.inv, p = inv.profile, w = this.weapon;
    const c = this.changes();
    if (!c.mods.length && !c.skinChanged) return true;
    if (c.cost && inv.mode !== 'stash') { toast('レイド中は購入できない', 'warn'); return false; }
    if (c.cost > (p?.money || 0)) { toast('資金が足りない', 'warn'); inv.sfx?.('uiClick'); return false; }
    let spent = 0, fail = 0;
    for (const ch of c.mods) {
      if (!ch.to) { inv.unmountMod(w, ch.slot); continue; }
      if (ch.to._buy) { if (this.buyAndMount(ch.to.id, true)) spent += ch.cost; else fail++; continue; }
      const from = inv.locate(ch.to);
      if (!from || !inv.mountMod(w, ch.to, from)) fail++;
    }
    if (c.skinChanged) {
      if (!this.draftSkin) delete w.skin;
      else {
        if (c.skinCost) { spend(p, c.skinCost, 'skin'); spent += c.skinCost; p.skins = [...(p.skins || []), this.draftSkin]; }
        w.skin = this.draftSkin;
      }
    }
    inv.sfx?.(spent ? 'buy' : 'mag_in');
    toast(spent ? `改造を保存  購入 −₵ ${fmt(spent)}` : '改造を保存', 'good');
    if (fail) toast(`${fail} 件のパーツを取り付けられなかった`, 'warn');
    inv.changed();
    this.resetDraft();
    this.refresh();
    return true;
  }

  askSave() {
    this.closeConfirm();
    const c = this.changes();
    const box = document.createElement('div');
    box.className = 'gz-gs-confirm';
    box.innerHTML = `<div class="gz-gs-confirm-in"><b>変更を保存しますか？</b><span>未保存の変更が ${c.mods.length + (c.skinChanged ? 1 : 0)} 件あります${c.cost ? `（購入額 ₵ ${fmt(c.cost)}）` : ''}</span>
      <div><button class="gz-gs-btn gz-gs-save" data-act="confirm-save">${c.cost ? `保存して購入 ₵ ${fmt(c.cost)}` : '保存して閉じる'}</button><button class="gz-gs-btn" data-act="confirm-discard">破棄して閉じる</button><button class="gz-gs-btn" data-act="confirm-cancel">キャンセル</button></div></div>`;
    this.el.appendChild(box);
    this.confirm = box;
  }

  closeConfirm() { this.confirm?.remove(); this.confirm = null; }

  // ------------------------------------------------ model
  rebuild() {
    const R0 = renderer();
    if (this.model) { R0.scene.remove(this.model.group); disposeModel(this.model.group); }   // every build has its own copy of the geometry
    this.model = buildWeaponModel(this.view(), true);
    const g = this.model.group;
    // centre on the bounding box
    const bb = new THREE.Box3().setFromObject(g);
    const c = bb.getCenter(new THREE.Vector3());
    this.size = bb.getSize(new THREE.Vector3());
    this.pivot = new THREE.Group();
    g.position.sub(c);
    this.pivot.add(g);
    this.model.group = this.pivot;
    R0.scene.add(this.pivot);
    this.renderCards();
    this.renderStats();
    this.renderSkins();
    this.renderPresets();
    this.renderPending();
  }

  // ------------------------------------------------ saved builds (gun-presets.js)
  renderPresets() {
    const el = this.el.querySelector('.gz-gs-presets');
    const p = this.inv.profile;
    if (!el || !p) return;
    const list = presetsFor(p, this.weapon), total = ensureGunPresets(p).length;
    const rows = list.map((g) => {
      const n = Object.keys(g.mods).length;
      return `<div class="gz-gs-gp"><input type="text" maxlength="20" value="${esc(g.name)}" data-gp-rename="${g.id}" title="名前を変更"><small>${n} パーツ</small>
        <button class="gz-gs-btn" data-gp="apply" data-id="${g.id}">適用<em>APPLY</em></button><button class="gz-gs-btn" data-gp="over" data-id="${g.id}" title="現在の構成で上書き">上書き</button><button class="gz-gs-btn" data-gp="del" data-id="${g.id}">削除</button></div>`;
    }).join('');
    el.innerHTML = `<div class="gz-gs-sec">保存した構成<em>BUILDS ${total}/${MAX_GUN_PRESETS}</em></div>`
      + (rows || '<div class="gz-gs-none">この武器の保存済み構成はない</div>')
      + `<div class="gz-gs-gp-new"><input type="text" maxlength="20" placeholder="${esc(defaultName(p, this.weapon))}" data-gp-name><button class="gz-gs-btn gz-gs-save" data-gp="save">構成を保存<em>SAVE BUILD</em></button></div>`;
  }

  presetAct(act, id) {
    const p = this.inv.profile, inv = this.inv;
    if (!p) return;
    if (act === 'save') {
      const inp = this.el.querySelector('[data-gp-name]');
      const g = saveGunPreset(p, this.weapon, this.draft, inp?.value);
      if (!g) { toast(`保存できる構成は ${MAX_GUN_PRESETS} 件まで`, 'warn'); return; }
      p.save?.(); inv.sfx?.('itemDrop'); toast(`構成「${g.name}」を保存`, 'good'); this.renderPresets(); return;
    }
    const g = ensureGunPresets(p).find((x) => x.id === id);
    if (!g) return;
    if (act === 'over') {
      uiConfirm(`「${g.name}」を現在の構成で上書きしますか？`, { title: '構成の上書き', titleEn: 'OVERWRITE' }).then((ok) => {
        if (!ok || !this.el) return;
        saveGunPreset(p, this.weapon, this.draft, g.name, g.id); p.save?.(); toast(`「${g.name}」を上書き`, 'good'); this.renderPresets();
      });
    } else if (act === 'del') {
      uiConfirm(`「${g.name}」を削除しますか？`, { title: '構成の削除', titleEn: 'DELETE', danger: true, ok: '削除' }).then((ok) => {
        if (!ok || !this.el) return;
        deleteGunPreset(p, g.id); p.save?.(); toast(`「${g.name}」を削除`, 'info'); this.renderPresets();
      });
    } else if (act === 'apply') this.applyPreset(g);
  }

  /** Apply a saved build: owned parts (stash / boxes / carry) first, then trader purchase (hideout only). */
  async applyPreset(g) {
    const inv = this.inv, p = inv.profile, w = this.weapon;
    this.closePick();
    const pool = [];
    for (const gr of inv.ammoSources()) for (const m of gr.items) if (def(m).type === 'mod' && !inv.uidMap?.get(m.uid)?.hidden) pool.push(m);
    const plan = planApply(w, g, this.draft, pool);
    const next = { ...this.draft }, buy = [], missing = [];
    for (const r of plan) {
      if (r.how === 'detach') next[r.slot] = null;
      else if (r.how === 'keep' || r.how === 'owned') next[r.slot] = r.item;
      else if (r.how === 'unfit') missing.push(`${ITEMS[r.id]?.name || r.id}（この銃に非対応）`);
      else if (r.how === 'buy') {
        const o = inv.mode === 'stash' ? bestOffer(r.id, p) : null;
        if (!o || o.locked) missing.push(`${ITEMS[r.id].name}（${inv.mode !== 'stash' ? 'レイド中は購入不可' : o?.locked ? `${o.label} で解放` : '非売品'}）`);
        else buy.push({ ...r, price: o.unit });
      }
    }
    const cost = buy.reduce((a, b) => a + b.price, 0);
    if (cost > (p.money || 0)) { toast(`資金が足りない（必要 ₵ ${fmt(cost)}）`, 'warn'); inv.sfx?.('uiClick'); return; }
    if (buy.length) {
      const lines = buy.map((b) => `${ITEMS[b.id].name}  ₵ ${fmt(b.price)}`).join(' / ');
      const ok = await uiConfirm(`「${g.name}」に必要な未所持パーツを購入して適用しますか？`, { title: '構成の適用', titleEn: 'APPLY BUILD', ok: `購入して適用 ₵ ${fmt(cost)}`, sub: lines });
      if (!ok || !this.el) return;
    }
    for (const b of buy) next[b.slot] = { id: b.id, uid: 'draft-' + b.id, count: 1, _buy: true };
    this.draft = next;
    if (!this.save()) { this.refresh(); return; }   // 保存: mounts owned parts, detaches the rest back to the stash, buys the new ones
    if (missing.length) toast(`装着できなかったパーツ: ${missing.join('、')}`, 'warn');
    else toast(`構成「${g.name}」を適用`, 'good');
  }

  // ------------------------------------------------ skins (cosmetic)
  renderSkins() {
    const el = this.el.querySelector('.gz-gs-skins');
    if (!el) return;
    const p = this.inv.profile, owned = new Set(p?.skins || []), cur = this.draftSkin || null;
    const canBuy = this.inv.mode === 'stash', money = p?.money || 0;
    const tile = (id) => {
      const S = SKINS[id];
      const has = !id || owned.has(id), on = (id || null) === cur;
      const sw = id ? `<i style="background-image:url(${skinSwatch(id)})"></i>` : '<i class="gz-gs-sk-none"></i>';
      const sub = on ? (has ? '選択中' : `選択中 ₵ ${fmt(S.price)}`) : has ? '適用' : S?.ach ? '報酬限定' : canBuy ? `₵ ${fmt(S.price)}` : '未解放';   // ach: reward-only (mastery / season)
      return `<button class="gz-gs-sk${on ? ' on' : ''}${has ? '' : ' locked'}${!has && S && S.price > money ? ' poor' : ''}" data-skin="${id || ''}" title="${esc(S ? S.desc : '標準の仕上げ')}">
        ${sw}<span>${esc(S ? S.name : '工場出荷')}<em>${S ? S.en : 'FACTORY'}</em></span><b>${sub}</b></button>`;
    };
    el.innerHTML = `<div class="gz-gs-sec">スキン<em>SKIN</em></div><div class="gz-gs-sk-grid">${[null, ...Object.keys(SKINS).filter((id) => SKINS[id].only ? SKINS[id].only === weaponId(this.weapon) : !SKINS[id].master || (isMasterLive() && SKINS[id].master === weaponId(this.weapon)))].map(tile).join('')}</div>
      <div class="gz-gs-sk-note">購入したスキンはすべての武器に無料で付け替えられる（専用の装いはその銃だけ・拠点の「名品」で購入）${canBuy ? '' : '（レイド中は購入不可）'}</div>`;
  }

  pickSkin(id) {
    const p = this.inv.profile;
    if (!p) return;
    if (id) {
      if (!SKINS[id] || (SKINS[id].only && SKINS[id].only !== weaponId(this.weapon))) return;
      if (SKINS[id].ach && !(p.skins || []).includes(id)) { toast(`「${SKINS[id].name}」は${SKINS[id].unlock || '報酬'}で解放される`, 'warn'); return; }
      if (!(p.skins || []).includes(id) && this.inv.mode !== 'stash') { toast('レイド中はスキンを購入できない', 'warn'); return; }
    }
    this.draftSkin = id || null;
    this.inv.sfx?.('uiClick');
    this.refresh();
  }

  layout() {
    if (!this.el) return;
    const W = this.W = this.stage.clientWidth, H = this.H = this.stage.clientHeight;   // layout size: the bounding rect is still scaled by the opening animation
    R.r.setSize(W, H, false);
    R.r.domElement.style.width = W + 'px';
    R.r.domElement.style.height = H + 'px';
    R.cam.aspect = W / Math.max(1, H);
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const cards = [...this.cards.children];
    const cw = Math.max(100, ...cards.map((c) => c.offsetWidth)), ch = Math.max(60, ...cards.map((c) => c.offsetHeight));
    // free box between the card columns / rows (symmetric, so the gun at the origin sits in its centre)
    const bx = Math.min(W * 0.32, EDGE + cw + CLEAR), by = Math.min(H * 0.32, EDGE + HINT + ch + CLEAR);
    const fw = Math.max(0.3, (W - 2 * bx) / W), fh = Math.max(0.3, (H - 2 * by) / H);
    const t = Math.tan(THREE.MathUtils.degToRad(R.cam.fov / 2));
    const len = Math.max(this.size?.z || 0, 0.3), hgt = Math.max(this.size?.y || 0, 0.12) + (this.size?.x || 0) * 0.3;
    this.fit = Math.max((len * 0.5) / (t * R.cam.aspect * fw), (hgt * 0.5) / (t * fh)) * 1.06;
    // cards are laid out against the resting angle (yaw 0) so they stay put while the gun is turned
    this.aim(0);
    const at = (s) => {
      const v = this.anchorPx(s);
      if (v) return v;
      const f = FALLBACK[s] || [0.5, 0.5];
      return [bx + f[0] * (W - 2 * bx), by + f[1] * (H - 2 * by)];
    };
    const by_ = (side) => cards.filter((c) => SIDE[c.dataset.slot] === side);
    for (const side of ['L', 'R']) {
      const g = by_(side).map((c) => ({ c, p: at(c.dataset.slot)[1] + ORDER.indexOf(c.dataset.slot) * 0.01 }));
      spread(g, ch + GAP, EDGE + ch / 2, H - EDGE - HINT - ch / 2);
      for (const o of g) { o.c.style.left = (side === 'L' ? EDGE + cw / 2 : W - EDGE - cw / 2) + 'px'; o.c.style.top = o.q + 'px'; }
    }
    for (const side of ['T', 'B']) {
      const g = by_(side).map((c) => ({ c, p: at(c.dataset.slot)[0] }));
      spread(g, cw + GAP, EDGE + cw * 1.5 + GAP, W - EDGE - cw * 1.5 - GAP);
      for (const o of g) { o.c.style.left = o.q + 'px'; o.c.style.top = (side === 'T' ? EDGE + HINT + ch / 2 : H - EDGE - HINT - ch / 2) + 'px'; }
    }
    this.aim(this.yaw);
  }

  /** Camera on the -X side (muzzle to the left), turned by the drag yaw; distance from layout(). */
  aim(yaw) {
    const cam = R.cam, f = this.fit || 3, len = Math.max(this.size?.z || 0, 0.3);
    cam.position.set(-Math.cos(yaw * 0.6) * f, len * 0.1, -Math.sin(yaw * 0.6) * f);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /** Model-space mount point of a slot (null = the model has none). */
  anchorOf(s) {
    const anchors = this.model?.anchors;
    if (!anchors) return null;
    let a = anchors[s];
    if (!a && s === 'barrel' && anchors.muzzle) a = anchors.muzzle.clone().add(new THREE.Vector3(0, 0, 0.14));
    if (!a && s === 'pgrip' && anchors.mag) a = anchors.mag.clone().add(new THREE.Vector3(0, -0.02, 0.11));   // until weapons.js gives a pistol-grip anchor
    return a || null;
  }

  /** Stage pixel of a slot's mount point with the current camera. */
  anchorPx(s) {
    const a = this.anchorOf(s), inner = this.pivot?.children[0];
    if (!a || !inner) return null;
    inner.updateMatrixWorld(true);
    const v = a.clone().applyMatrix4(inner.matrixWorld).project(R.cam);
    return [(v.x * 0.5 + 0.5) * this.W, (-v.y * 0.5 + 0.5) * this.H];
  }

  frame() {
    const R0 = R;
    this.yaw += (this.yawT - this.yaw) * 0.12;
    this.aim(this.yaw);
    const len = Math.max(this.size.z, 0.3);
    // shallow depth of field focused on the receiver (src/postfx.js; plain render when DOF is off)
    if (!dofRender(R0.r, R0.scene, R0.cam, { focus: R0.cam.position.length(), range: len * 0.3, nearK: 0.55, blur: 3.4, samples: 4 })) R0.r.render(R0.scene, R0.cam);
    this.drawLines();
  }

  drawLines() {
    let out = '';
    for (const c of this.cards.children) {
      const p = this.anchorPx(c.dataset.slot);
      if (!p) continue;
      const [ax, ay] = p;
      // nearest edge point of the card
      const cx = parseFloat(c.style.left), cy = parseFloat(c.style.top);
      const hw = c.offsetWidth / 2, hh = c.offsetHeight / 2;
      const dx = ax - cx, dy = ay - cy;
      const t = Math.min(hw / Math.abs(dx || 1e-6), hh / Math.abs(dy || 1e-6));
      const ex = cx + dx * Math.min(t, 1), ey = cy + dy * Math.min(t, 1);
      const on = c.classList.contains('gz-on');
      out += `<line x1="${ex.toFixed(1)}" y1="${ey.toFixed(1)}" x2="${ax.toFixed(1)}" y2="${ay.toFixed(1)}" class="${on ? 'on' : ''}"/>`
        + `<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="${on ? 4 : 3}" class="${on ? 'on' : ''}"/>`
        + `<rect x="${(ax - 7).toFixed(1)}" y="${(ay - 7).toFixed(1)}" width="14" height="14" class="ring ${on ? 'on' : ''}"/>`;
    }
    this.svg.innerHTML = out;
  }

  // ------------------------------------------------ cards / stats
  renderCards() {
    const w = this.view(), avail = slotsFor(this.weapon);
    const mEl = this.el.querySelector('[data-gs-money]');
    if (mEl) mEl.textContent = `₵ ${fmt(this.inv.profile?.money || 0)}`;
    const n = Object.values(w.mods || {}).filter(Boolean).length;
    this.el.querySelector('.gz-gs-cnt').textContent = `アタッチメント ${n}/${avail.size}`;
    this.cards.innerHTML = MOD_SLOTS.filter((s) => avail.has(s)).map((s) => {
      const m = w.mods?.[s];
      const md = m && def(m);
      const changed = (this.weapon.mods?.[s] || null) !== (m || null);
      const tag = m?._buy ? `<div class="gz-gs-card-tag buy">未購入 ₵ ${fmt(buyPriceOf(md))}</div>` : changed ? '<div class="gz-gs-card-tag">変更</div>' : '';
      return `<div class="gz-gs-card ${m ? 'gz-on' : ''}${changed ? ' gz-chg' : ''}" data-slot="${s}">${tag}
        <div class="gz-gs-card-l">${MOD_SLOT_LABEL[s]}<em>${MOD_SLOT_EN[s]}</em></div>
        <div class="gz-gs-card-ico">${m ? itemIcon(m) : '<span class="gz-gs-empty">＋</span>'}</div>
        <div class="gz-gs-card-n">${m ? esc(md.short || md.name) : '空き'}</div>
      </div>`;
    }).join('');
    if (this.W) this.layout();
  }

  /** pv = { slot, id } previews the weapon with that part in the slot (id null = empty). */
  renderStats(pv = null) {
    const w0 = this.view(), b = def(w0), now = wstats(w0);
    const w = pv ? { ...w0, mods: { ...(w0.mods || {}), [pv.slot]: pv.id ? { id: pv.id } : null } } : w0;
    const e = pv ? wstats(w) : now;
    const bs = wstats({ id: w0.id, mods: {} });
    const base = stats5(bs), cur0 = stats5(now), cur = stats5(e);
    const html = STATS.map(({ k, jp, en }) => {
      const b0 = base[k], n = cur0[k], v = cur[k];
      const chg = pv ? v - n : 0, vsBase = v - b0;
      const delta = chg ? `<span class="gz-gs-arrow ${chg > 0 ? 'up' : 'down'}">${chg > 0 ? '▲' : '▼'}${chg > 0 ? '+' : '−'}${Math.abs(chg)}</span>`
        : vsBase ? `<i class="${vsBase > 0 ? 'up' : 'down'}">${vsBase > 0 ? '+' : '−'}${Math.abs(vsBase)}</i>` : '';
      return `<div class="gz-gs-stat gz-gs-s5${chg ? ' pv' : ''}">
        <div class="gz-gs-stat-h"><span>${jp}<em>${en}</em></span><b class="${chg > 0 || (!pv && vsBase > 0) ? 'up' : chg < 0 || (!pv && vsBase < 0) ? 'down' : ''}">${chg ? `<s>${n}</s>` : ''}${v > 100 ? `<u class="gz-over">${v}</u>` : v}${delta}</b></div>
        <div class="gz-gs-bar">${barHTML(n, v)}<i class="base" style="left:${Math.min(100, b0)}%" title="標準 ${b0}"></i></div>
        ${k === 'control' ? recoilLines(e, bs) + recoilPlotHTML(bs, e, w0.ammoType) : `<div class="gz-gs-sub">${esc(statDetail(k, e))}</div>`}
      </div>`;
    }).join('') + [
      ['装弾数', 'MAGAZINE', now.mag, e.mag, (v) => Math.round(v) + '発'],
      ['照準倍率', 'ADS ZOOM', magOf(now), magOf(e), (v) => (v === magOf(e) && e.zoomRange ? `${e.zoomRange[0]}–${v}×` : v === magOf(now) && now.zoomRange ? `${now.zoomRange[0]}–${v}×` : v.toFixed(1) + '×')],
      ...(b.modes?.includes('bolt') || (now.rpm === b.rpm && e.rpm === b.rpm) ? [] : [['発射速度', 'FIRE RATE', now.rpm, e.rpm, (v) => `${v}/分`]]),
    ].map(([jp, en, a, c, f]) => {
      const chg = pv ? Math.sign(c - a) : 0;
      return `<div class="gz-gs-stat gz-gs-mini${chg ? ' pv' : ''}"><div class="gz-gs-stat-h"><span>${jp}<em>${en}</em></span><b>${chg ? `<s>${f(a)}</s>` : ''}${f(c)}${chg ? `<span class="gz-gs-arrow ${chg > 0 ? 'up' : 'down'}">${chg > 0 ? '▲' : '▼'}</span>` : ''}</b></div></div>`;
    }).join('');
    const sup = (e.suppressed ? '<div class="gz-gs-tag on">消音 SUPPRESSED</div>' : '<div class="gz-gs-tag">非消音 UNSUPPRESSED</div>')
      + (e.laser ? ' <div class="gz-gs-tag on">レーザー</div>' : '') + (e.light ? ' <div class="gz-gs-tag on">ライト [T]</div>' : '')
      + (e.zoomRange ? ` <div class="gz-gs-tag on">可変倍率 ${e.zoomRange.join('–')}× <small>[ホイール]</small></div>` : '')
      + (w0.mods?.sight && def(w0.mods.sight).thermal ? ' <div class="gz-gs-tag on">サーマル THERMAL</div>' : '');
    const list = MOD_SLOTS.map((s) => { const m = w0.mods?.[s]; return m ? `<div class="gz-gs-mline"><span>${MOD_SLOT_LABEL[s]}</span><b>${esc(def(m).name)}</b></div>` : ''; }).join('');
    this.el.querySelector('.gz-gs-stats').innerHTML = `
      <div class="gz-gs-sec">性能<em>${pv ? `PREVIEW — ${pv.id ? esc(def(pv.id).name) : '取り外した場合'}` : 'PERFORMANCE'}</em></div>${masterPanelHTML(pv ? w : w0)}${html}${sup}${setHTML(w0, pv ? w : null)}
      <div class="gz-gs-sec">装着中<em>INSTALLED</em></div>${list || '<div class="gz-gs-none">なし</div>'}
      <div class="gz-gs-sec">口径<em>CALIBER</em></div><div class="gz-gs-mline"><span>${esc(CALIBERS[b.caliber] || b.caliber || '-')}</span><b>${(w0.loaded || 0)}/${now.mag} 発</b></div>${masteryPanelHTML(w0.id, this.inv.profile)}`;
  }

  // ------------------------------------------------ picking parts
  onClick(e) {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') return this.close();
    if (act === 'strip') { this.closePick(); for (const s of MOD_SLOTS) this.draft[s] = null; this.inv.sfx?.('uiClick'); this.refresh(); return; }
    if (act === 'revert') { this.closePick(); this.resetDraft(); this.inv.sfx?.('uiClick'); this.refresh(); return; }
    if (act === 'save') { this.closePick(); this.save(); return; }
    if (act === 'confirm-save') { this.closeConfirm(); if (this.save()) this.close(true); return; }
    if (act === 'confirm-discard') { this.closeConfirm(); this.close(true); return; }
    if (act === 'confirm-cancel') { this.closeConfirm(); return; }
    const gp = e.target.closest('[data-gp]');
    if (gp) { this.presetAct(gp.dataset.gp, gp.dataset.id); return; }
    const sk = e.target.closest('[data-skin]');
    if (sk) { this.pickSkin(sk.dataset.skin || null); return; }
    const buy = e.target.closest('[data-buy]');
    if (buy && this.pick) { const id = buy.dataset.buy, slot = this.pick.slot; this.closePick(); this.draft[slot] = { id, uid: 'draft-' + id, count: 1, _buy: true }; this.inv.sfx?.('uiClick'); this.refresh(); return; }
    const opt = e.target.closest('[data-opt]');
    if (opt && this.pick) {
      const i = +opt.dataset.opt, o = this.pick.opts[i];
      this.closePick();
      if (o?.fn) { o.fn(); this.refresh(); }
      return;
    }
    const card = e.target.closest('.gz-gs-card');
    if (card) { this.openPick(card.dataset.slot, card); return; }
    if (!e.target.closest('.gz-gs-pick')) this.closePick();
  }

  refresh() {
    this.rebuild();
    this.drawLines();
  }

  openPick(slot, card) {
    this.closePick();
    const w = this.weapon, inv = this.inv;
    const cur = this.draft[slot] || null, orig = w.mods?.[slot] || null;
    const opts = [];
    const setDraft = (v) => () => { this.draft[slot] = v; inv.sfx?.('uiClick'); };
    if (cur !== orig) opts.push({ id: orig?.id, jp: '元に戻す', en: 'REVERT', name: orig ? def(orig).name : '空き', fn: setDraft(orig) });
    if (cur) opts.push({ jp: '取り外す', en: 'DETACH', name: def(cur).name, fn: setDraft(null), danger: true });
    const seen = new Set();
    if (orig && orig !== cur) seen.add(orig.id);
    if (cur) seen.add(cur.id);
    for (const g of inv.ammoSources()) for (const m of g.items) {
      const md = def(m);
      if (md.type !== 'mod' || md.slot !== slot || seen.has(m.id) || !modFits(w, m)) continue;
      if (inv.uidMap?.get(m.uid)?.hidden) continue;
      seen.add(m.id);
      let n = 0; for (const g2 of inv.ammoSources()) for (const x of g2.items) if (x.id === m.id) n++;
      opts.push({ id: m.id, jp: cur ? '交換（所持）' : '装着（所持）', en: cur ? 'SWAP' : 'ATTACH', name: md.name, n, fn: setDraft(m) });
    }
    // parts that would fit but are not owned — informative
    const canBuy = inv.mode === 'stash', money = inv.profile?.money || 0;
    const missing = Object.entries(ITEMS).filter(([id, d]) => d.type === 'mod' && d.slot === slot && !d.retired && modFits(w, d) && !seen.has(id));
    const wv = this.view();   // chips show the exact 5-stat change on this build
    const p = document.createElement('div');
    p.className = 'gz-gs-pick';
    p.innerHTML = `<div class="gz-gs-pick-h">${MOD_SLOT_LABEL[slot]}<em>${MOD_SLOT_EN[slot]}</em></div>`
      + opts.map((o, i) => `<button class="gz-gs-opt ${o.danger ? 'danger' : ''}" data-opt="${i}" data-pv="${o.id || ''}">
          ${o.id ? `<span class="gz-gs-opt-ico">${itemIcon(o.id)}</span>` : ''}<span class="gz-gs-opt-n">${esc(o.name)}<em>${o.jp} ${o.en}</em>${o.id ? modChips(def(o.id), wv) : ''}</span>${o.n ? `<b>×${o.n}</b>` : ''}</button>`).join('')
      + (opts.length ? '' : '<div class="gz-gs-none">所持している対応パーツがない</div>')
      + (missing.length ? `<div class="gz-gs-pick-sub">${canBuy ? '未所持（保存時に購入） BUY ON SAVE' : '対応パーツ（未所持・レイド中は購入不可）'}</div>` + missing.map(([id, d]) => {
        const price = buyPriceOf(d), poor = price > money, lk = bestOffer(id, inv.profile);
        if (canBuy && lk?.locked) return `<div class="gz-gs-opt off" data-pv="${id}"><span class="gz-gs-opt-ico">${itemIcon(id)}</span><span class="gz-gs-opt-n">${esc(d.name)}<em>${esc(lk.label)} で解放</em>${modChips(d, wv)}</span></div>`;
        return canBuy
          ? `<button class="gz-gs-opt gz-gs-buy${poor ? ' poor' : ''}" data-buy="${id}" data-pv="${id}"><span class="gz-gs-opt-ico">${itemIcon(id)}</span><span class="gz-gs-opt-n">${esc(d.name)}<em>選択 SELECT</em>${modChips(d, wv)}</span><b>₵ ${fmt(price)}</b></button>`
          : `<div class="gz-gs-opt off" data-pv="${id}"><span class="gz-gs-opt-ico">${itemIcon(id)}</span><span class="gz-gs-opt-n">${esc(d.name)}<em>₵ ${fmt(price)}</em>${modChips(d, wv)}</span></div>`;
      }).join('') : '');
    this.stage.appendChild(p);
    const cx = parseFloat(card.style.left), cy = parseFloat(card.style.top);
    const pw = p.offsetWidth, ph = p.offsetHeight;
    let x = cx - pw / 2, y = cy + card.offsetHeight / 2 + 8;
    if (y + ph > this.H - 6) y = cy - card.offsetHeight / 2 - ph - 8;
    x = Math.max(6, Math.min(this.W - pw - 6, x)); y = Math.max(6, y);
    p.style.left = x + 'px'; p.style.top = y + 'px';
    this.pick = { slot, el: p, opts };
    // hovering a part previews the stats with it fitted
    let last;
    p.addEventListener('mouseover', (ev) => {
      const o = ev.target.closest('[data-pv]');
      const key = o ? o.dataset.pv : undefined;
      if (key === last) return;
      last = key;
      this.renderStats(o ? { slot, id: key || null } : null);
    });
    p.addEventListener('mouseleave', () => { last = undefined; this.renderStats(); });
    card.classList.add('gz-sel');
  }

  /** Buy a part from the trader and mount it straight away (hideout only). */
  buyAndMount(id, quiet = false) {
    const inv = this.inv, p = inv.profile, w = this.weapon, d = ITEMS[id];
    if (inv.mode !== 'stash' || !p || !d) return false;
    const o = bestOffer(id, p), price = o?.unit ?? Infinity;
    if (!o || o.locked) { if (!quiet) toast(`${o?.label || '非売品'} で購入可能になる`, 'warn'); inv.sfx?.('uiClick'); return false; }
    if (p.money < price) { if (!quiet) toast('資金が足りない', 'warn'); inv.sfx?.('uiClick'); return false; }
    const m = newItem(id);
    let ok = false;
    if (p.stash.autoAdd(m)) {
      ok = inv.mountMod(w, m, { grid: p.stash });
      if (!ok) p.stash.remove(m);
    } else {
      // stash full: mount directly; the replaced part (if any) still needs a place
      const old = attachMod(w, m);
      if (old && !inv.stowItem(old, null)) { w.mods[d.slot] = old; toast('倉庫に空きがない', 'warn'); return false; }
      ok = true;
    }
    if (!ok) return false;
    purchase(p, { id, cost: price, tid: o.tid });
    if (quiet) return true;
    inv.sfx?.('buy');
    toast(`${d.name} を購入して装着  −₵ ${fmt(price)}`, 'good');
    inv.changed();
    this.refresh();
    return true;
  }

  closePick() {
    if (!this.pick) return;
    this.pick.el.remove();
    this.renderStats();
    this.cards.querySelector('.gz-sel')?.classList.remove('gz-sel');
    this.pick = null;
  }
}
