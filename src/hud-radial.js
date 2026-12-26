// ============================================================
// GREYZONE — 弾種 / 医薬品 radial menus (hold R / hold the med key).
// The ring holds compact chips (icon · name · count) spaced by the number of
// options, so it never overlaps however many types are carried; the selected
// option's full details are shown large in the centre, and a highlighted
// sector points at it. Used by hud.js radialShow / radialSel.
// ============================================================
import { hpn, hpPool } from './hp-scale.js';
import { ITEMS } from './items.js';
import { tierColor, ammoLv } from './rarity.js';
import { itemIcon } from './ui/icons.js';
import './hud-radial.css';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const secText = (s) => (s >= 60 && s % 60 === 0 ? `${s / 60}分` : `${s}秒`);

const C = { heal: '#6fd08a', bleed: '#ef6b5b', surg: '#64aef5', pain: '#c39af5', stam: '#f0c040', clean: '#4ac8e0', light: '#5fc0b0', misc: '#c9c4b4' };

/** Category + effect tags of a med item (what it is for, at a glance). */
export function medInfo(d) {
  const fx = d.fx || {};
  const tags = [];
  if (d.heal > 0) tags.push([`回復 ${hpPool(d.heal)}`, C.heal]);
  if (d.stopBleed) tags.push([d.bandHeal ? `止血 · 体力+${hpn(d.bandHeal)}` : '止血', C.bleed]);
  if (d.restore) tags.push(['骨折を治す', C.surg]);
  if (d.painkiller) tags.push([`鎮痛 ${secText(d.painkiller)}`, C.pain]);
  if (d.autoPain) tags.push([`鎮痛 ${secText(d.autoPain)}（耐久50）`, C.pain]);
  if (d.fx) tags.push([d.fxTag || '効果', fx.cleanse ? C.clean : fx.unburden ? C.light : C.stam]);
  const cat = d.heal > 0 ? ['回復', C.heal] : d.restore ? ['外科', C.surg] : d.painkiller ? ['鎮痛', C.pain] : d.stopBleed ? ['止血', C.bleed]
    : fx.cleanse ? ['状態異常', C.clean] : fx.unburden ? ['軽量化', C.light] : fx.stamina || fx.stim ? ['スタミナ', C.stam] : ['医薬品', C.misc];
  return { cat, tags };
}

/** Count text of a med option: n = summed uses (HP for kits, uses for multi-use items, pieces otherwise). */
function medCount(d, n) {
  if (d.heal > 0 && d.uses === d.heal) return `${hpPool(n)} HP`;
  if (d.uses > 1) return `${n} 回`;
  return `×${n}`;
}

/** Ring radius for n options (chips ~100 px apart), kept inside the viewport. */
export function radialRadius(n, vh = window.innerHeight || 900) {
  return Math.round(Math.max(n > 4 ? 172 : 150, Math.min(n * 100 / (Math.PI * 2), 290, vh / 2 - 112)));   // room for the title / hint outside the disk
}

const pt = (r, deg) => { const a = (deg * Math.PI) / 180; return `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`; };
function sectorPath(ri, ro, seg) {
  if (seg >= 359) return `M 0 ${-ro} A ${ro} ${ro} 0 1 1 0 ${ro} A ${ro} ${ro} 0 1 1 0 ${-ro} M 0 ${-ri} A ${ri} ${ri} 0 1 0 0 ${ri} A ${ri} ${ri} 0 1 0 0 ${-ri} Z`;
  const h = seg / 2 - Math.min(3, seg * 0.06), large = h * 2 > 180 ? 1 : 0;
  return `M ${pt(ro, -h)} A ${ro} ${ro} 0 ${large} 1 ${pt(ro, h)} L ${pt(ri, h)} A ${ri} ${ri} 0 ${large} 0 ${pt(ri, -h)} Z`;
}

/** Full markup of the menu. opts: [{ id, n }], loaded: loaded ammo id (ammo menu). */
export function radialHTML(opts, { med, loaded, key, vh }) {
  const n = opts.length, R = radialRadius(n, vh), disk = R + 64, seg = 360 / n;
  const ring = `<svg class="h-rad-ring" width="${disk * 2}" height="${disk * 2}" viewBox="${-disk} ${-disk} ${disk * 2} ${disk * 2}">
    <circle r="${R}" class="h-rad-track"/>
    ${n > 1 ? opts.map((_, i) => `<line x1="0" y1="${-(R - 48)}" x2="0" y2="${-(R + 48)}" transform="rotate(${(i + 0.5) * seg})" class="h-rad-div"/>`).join('') : ''}
  </svg>
  <svg class="h-rad-secsvg" data-rad-sec width="${disk * 2}" height="${disk * 2}" viewBox="${-disk} ${-disk} ${disk * 2} ${disk * 2}">
    <path d="${sectorPath(R - 50, R + 50, seg)}" class="h-rad-wedge"/>
    ${n > 1 ? `<path d="M -9 ${-(R - 56)} L 0 ${-(R - 70)} L 9 ${-(R - 56)} Z" class="h-rad-tip"/>` : ''}
  </svg>`;
  const chips = opts.map((o, i) => {
    const d = ITEMS[o.id]; if (!d) return '';
    const ang = (i * seg * Math.PI) / 180, x = Math.sin(ang) * R, y = -Math.cos(ang) * R;
    let ac, top, cnt;
    if (med) { ac = medInfo(d).cat[1]; top = ''; cnt = medCount(d, o.n); }
    else { ac = tierColor(o.id); top = `<i class="h-rad-lv">Lv${ammoLv(o.id)}</i>`; cnt = `${o.n} 発`; }
    const cur = !med && o.id === loaded;
    return `<div class="h-rad-o${cur ? ' cur' : ''}" data-i="${i}" style="--x:${x.toFixed(1)}px;--y:${y.toFixed(1)}px;--ac:${ac}">
      <div class="h-rad-ic">${itemIcon(o.id)}</div>
      <b>${top}${esc(d.short || d.name)}</b><em>${cnt}${cur ? '<u>装填中</u>' : ''}</em></div>`;
  }).join('');
  return `<div class="h-rad-disk" style="--disk:${disk}px"></div>${ring}
    <div class="h-rad-title" style="--disk:${disk}px">${med ? '医薬品 <small>MEDICAL</small>' : '弾種 <small>AMMO</small>'}</div>
    ${chips}
    <div class="h-rad-c" data-rad-c style="--cw:${Math.min(220, Math.round((R - 50) * 1.6))}px"></div>
    <div class="h-rad-hint" style="--disk:${disk}px">マウスで選択 <span>・</span> <kbd>${esc(key)}</kbd> を離して${med ? '使用' : '装填'}</div>`;
}

/** Centre panel: everything about the selected option. */
export function radialCenterHTML(o, { med, loaded }) {
  const d = o && ITEMS[o.id]; if (!d) return '';
  if (med) {
    const { cat, tags } = medInfo(d);
    return `<em class="h-rad-cat" style="--ac:${cat[1]}">${cat[0]}</em>
      <b class="h-rad-name">${esc(d.name)}</b>
      <div class="h-rad-tags">${tags.map(([t, c]) => `<span style="--ac:${c}">${esc(t)}</span>`).join('')}</div>
      ${d.fxText ? `<p>${esc(d.fxText)}</p>` : ''}
      <small>所持 ${medCount(d, o.n)} <span>·</span> 使用 ${d.useTime ? `${d.useTime}秒` : '—'}</small>`;
  }
  const lv = ammoLv(o.id), ac = tierColor(o.id);
  return `<em class="h-rad-cat" style="--ac:${ac}"><i class="h-rad-lv" style="--ac:${ac}">Lv${lv}</i>${d.tag ? esc(d.tag) : '弾薬'}</em>
    <b class="h-rad-name">${esc(d.name)}</b>
    <div class="h-rad-stats"><span>DMG<b>${d.pellets ? `${hpn(d.dmg)}×${d.pellets}` : hpn(d.dmg)}</b></span><span>PEN<b>${d.pen}</b></span></div>
    <small>所持 ${o.n} 発${o.id === loaded ? ' <span>·</span> <u>装填中</u>' : ''}</small>`;
}
