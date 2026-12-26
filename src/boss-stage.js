// ============================================================
// GREYZONE — ボスレイドの舞台 (used by src/boss-raid.js): what makes it another thing than an ordinary sortie.
//  • 登場場面: the camera cuts to the boss who has just come, time nearly stands still, bars and a name card (any key skips it).
//    Nobody is taken out of a fight or out of a bag for it: then only the card is shown.
//  • 空: a red evening for the whole raid, a thunderstorm once the last boss is half beaten (src/weather.js `mood`).
//  • 大ボスの第二形態: at half his health he calls more people and shells the place where the player stands. A ring on the ground fills up before
//    each round lands; under a roof nothing comes down.
//  • 誓約 (VOWS): handicaps chosen before the start, each raises the reward.
// ============================================================
import * as THREE from 'three';
import { ITEMS } from './items.js';
import { MAPS } from './maps/index.js';
import { clamp, rand } from './utils.js';
import { ring } from './boss-kit.js';

// a guest does not stand in the quarter his own map gives him
const placeOf = (d, g) => { const m = g.world?.mapId || g.mapId; return !m || (d.map || 'outskirts') === m ? d.area || '' : `${MAPS[m]?.name || ''}に現れた`; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------ vows
export const KIT_LIMIT = 3;
export const VOWS = [
  { id: 'escort', jp: '護衛2倍', pay: 25, note: 'ボスごとの護衛が2倍になる' },
  { id: 'tough', jp: 'ボスの体力1.5倍', pay: 25, note: '3体とも体力が1.5倍になる' },
  { id: 'shell', jp: '最初から砲撃', pay: 25, note: '1体目から砲撃が降る（屋根の下には落ちない）' },
  { id: 'time', jp: '制限時間 半分', pay: 20, note: '出撃時間が半分になる' },
  { id: 'meds', jp: `回復キット ${KIT_LIMIT}回まで`, pay: 20, note: `体力を回復するキットを使えるのは${KIT_LIMIT}回だけ` },
  { id: 'down', jp: '倒れたら終わり', pay: 15, note: '味方がいても起こしてもらえない' },
  { id: 'blind', jp: 'ミニマップなし', pay: 10, note: 'ミニマップが表示されない（[M]の地図は使える）' },
];
const KEY = 'greyzone_br_vows';
export function vowsChosen() { try { const L = JSON.parse(localStorage.getItem(KEY) || '[]'); return VOWS.filter((v) => L.includes(v.id)).map((v) => v.id); } catch (e) { return []; } }
export function toggleVow(id) { const S = new Set(vowsChosen()); if (S.has(id)) S.delete(id); else S.add(id); try { localStorage.setItem(KEY, JSON.stringify([...S])); } catch (e) { /* */ } }
/** Sum of the raises in per cent. */
export const vowPay = (ids) => VOWS.reduce((n, v) => n + (ids.includes(v.id) ? v.pay : 0), 0);
export function vowsHTML() {
  const on = vowsChosen(), pay = vowPay(on);
  return `<div class="gz-br-vows"><div class="gz-br-vh"><b>追加条件</b><span>選んだ分だけ報酬が増える</span><i class="${pay ? 'on' : ''}">報酬 +${pay}%</i></div>
    <div class="gz-br-vl">${VOWS.map((v) => `<button data-vow="${v.id}" aria-pressed="${on.includes(v.id)}" title="${esc(v.note)}">${esc(v.jp)}<em>+${v.pay}%</em></button>`).join('')}</div>
    <small>現金が増える。+50%以上でボスの遺品が1つ、+100%以上で高レアの品が1つ追加</small></div>`;
}

// ------------------------------------------------------------ the entrance
let I = null;
const LEN = 3.8, SLOW = 0.0005;      // the world (and the raid clock) stands still while the camera is on him
export const introOn = () => !!I;
/** Somebody is shooting at the player or stands close by. */
function busy(g) {
  const P = g.player; if (g.inv?.isOpen || g.map?.open || P.downed || P.dead || g.extracting) return true;
  return g.bots.bots.some((b) => b.alive && b.target === P && b.state === 'combat' && b.pos.distanceTo(P.pos) < 70);
}
/** S: the squad, k: which of n. */
export function intro(g, S, k, n) {
  endIntro(g); const last = k === n - 1, cam = !busy(g);
  g.audio.sfx('boss_sting'); S.bannerT = g.time;      // the ordinary banner waits
  const el = document.createElement('div'); el.className = `gz-br-in${last ? ' last' : ''}${cam ? ' cine' : ''}`;
  el.innerHTML = `<div class="bar"></div><div class="card"><small>${last ? '最後の標的<em>FINAL TARGET</em>' : `標的 ${k + 1} / ${n}<em>TARGET</em>`}</small><b>${esc(S.boss.name)}</b><span>${esc(S.def.title || '')}<em>${esc(S.def.en || '')}</em></span><u>${esc(placeOf(S.def, g))}</u></div><div class="bar"></div>${cam ? '<p>Space でとばす</p>' : ''}`;
  document.body.appendChild(el);
  if (!cam) { setTimeout(() => el.remove(), 4600); return; }
  document.body.classList.add('gz-br-cine'); g.closeMenus?.();
  const B = S.boss, yaw = B.yaw; I = { S, el, t: 0, hid: new Set(), a0: yaw + 0.5, side: Math.random() < 0.5 ? 1 : -1, cam: new THREE.Vector3(), look: new THREE.Vector3() };
  g.slowMo = SLOW; g.player.med = null; g.player.reload = null;
}
/** Two lamps for the picture (the ones muzzle flashes use, so no shader has to be built): a warm key beside the camera, a red edge from behind. */
function lamps(g, B, a) {
  const L = g.effects?.lights; if (!L || L.length < 2) return;
  [[L[0], a + 0.75 * I.side, 2.6, 2.5, '#ffe2c0', 17], [L[1], a + Math.PI - 0.6 * I.side, 1.7, 2.3, '#ff5a30', 16]].forEach(([l, w, r, h, c, k]) => {
    l.position.set(B.pos.x + Math.sin(w) * r, B.pos.y + h, B.pos.z + Math.cos(w) * r); l.color.set(c); l.distance = 9; const u = l.userData; u.t = u.dur = 1; u.peak = l.intensity = k; u.fire = false;
  });
}
export function endIntro(g) { if (!I) return; for (const b of I.hid) if (b.m?.root) b.m.root.visible = true; for (const l of (g.effects?.lights || []).slice(0, 2)) { l.userData.t = 0; l.intensity = 0; } I.el.remove(); I = null; g.slowMo = 1; document.body.classList.remove('gz-br-cine'); if (g.grade) g.grade.uniforms.uDark.value = 0; }
const _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Vector3();
/** main.js, after the normal camera: the picture belongs to the boss. */
export function introCamera(g, cam, dt) {
  if (!I) return; const B = I.S.boss, J = g.input.just;
  I.t += dt / (g.slowMo || 1);
  if (I.t >= LEN || g.state !== 'raid' || (I.t > 0.3 && (J.has('Space') || J.has('Enter') || J.has('Mouse0')))) { endIntro(g); return; }
  const k = I.t / LEN, e = 1 - (1 - k) ** 3, tall = 1.36 * (B.m?.root?.scale?.y || 1), a = I.a0 + I.side * (0.62 - 0.5 * e), r = 4.6 - 1.7 * e;
  I.look.set(B.pos.x, B.pos.y + tall * (0.78 + 0.22 * e), B.pos.z);
  _c.set(B.pos.x + Math.sin(a) * r, B.pos.y + 0.55 + 0.75 * e, B.pos.z + Math.cos(a) * r);
  const d = _c.clone().sub(I.look), L = d.length(); d.divideScalar(L); const h = g.phys.raycast(I.look.x, I.look.y, I.look.z, d.x, d.y, d.z, L + 0.2);
  if (h) _c.copy(I.look).addScaledVector(d, Math.max(0.9, h.t - 0.25));
  cam.position.copy(_c); _m.lookAt(_c, I.look, _up); cam.quaternion.setFromRotationMatrix(_m); if (Math.abs(cam.fov - 46) > 0.01) { cam.fov = 46; cam.updateProjectionMatrix(); }
  // nobody stands in the picture: the people between the camera and him are left out of it for these seconds
  const dx = B.pos.x - _c.x, dz = B.pos.z - _c.z, q = dx * dx + dz * dz || 1;
  for (const b of g.bots.bots) if (b !== B && b.m?.root && b.m.root.visible) { const t = ((b.pos.x - _c.x) * dx + (b.pos.z - _c.z) * dz) / q; if (t > -0.5 && t < 0.95 && Math.hypot(_c.x + dx * t - b.pos.x, _c.z + dz * t - b.pos.z) < 0.55 + 0.35 * (1 - t)) { b.m.root.visible = false; I.hid.add(b); } }
  lamps(g, B, a);
  g.vm.root.visible = false; const U = g.grade.uniforms; U.uHurt.value = 0; U.uDark.value = I.t < 0.25 ? 1 - I.t / 0.25 : I.t > LEN - 0.3 ? (I.t - LEN + 0.3) / 0.3 : 0;
}

// ------------------------------------------------------------ sky
export function mood(g, name) { const W = g.weather; if (!W || W.mood === name) return; W.mood = name; if (W.active) { W.apply({ time: 'dusk', weather: name === 'storm' ? 'rain' : 'overcast' }); W.updateHUD(); } }

// ------------------------------------------------------------ shells
let SHELLS = [];
const SHELL = () => ({ ...ITEMS.t_frag, blast: 90, blastR: 5, fragR: 10, fragDmg: 13, fragPen: 12 });
export function shelling(g, st, dt, boss) {
  const P = g.player; st.cd = (st.cd ?? 14) - dt;
  if (st.cd <= 0) {
    const roof = P.dead || P.downed || g.phys.raycast(P.pos.x, P.pos.y + 1.9, P.pos.z, 0, 1, 0, 45);
    if (roof) st.cd = 1.5;
    else {
      st.cd = rand(24, 30); g.weather?.thunder?.(1.6);      // was every 9–12 s: far too often (2026-12-26)
      const v = P.vel || { x: 0, z: 0 };
      for (let i = 0; i < 3; i++) {
        const a = rand(0, 6.28), r = i ? rand(4.5, 8) : 0, x = P.pos.x + v.x * (i ? 0.8 : 0.35) + Math.sin(a) * r, z = P.pos.z + v.z * (i ? 0.8 : 0.35) + Math.cos(a) * r;
        if (g.phys.raycast(x, P.pos.y + 1.9, z, 0, 1, 0, 45)) continue;      // roof over that spot
        const y = g.phys.groundAt(x, z, 0.2, P.pos.y + 1.2); if (!isFinite(y) || Math.abs(y - P.pos.y) > 3) continue;
        const life = 2.3 + i * 0.35; ring(g, x, y, z, 4.2, '#ff5030', life); SHELLS.push({ x, y, z, t: life, boss });
      }
      if (!st.told) { st.told = true; g.hud.toast('砲撃が来る — 地面の赤い輪から離れろ（屋根の下は安全）', 'warn'); }
    }
  }
  for (const s of [...SHELLS]) { s.t -= dt; if (s.t > 0) continue; SHELLS.splice(SHELLS.indexOf(s), 1); g.throwables.explodeFrag(new THREE.Vector3(s.x, s.y + 0.1, s.z), SHELL(), s.boss); }
}
export function stageReset(g) { endIntro(g); SHELLS = []; if (g.weather) g.weather.mood = null; document.body.classList.remove('gz-br-blind'); document.querySelectorAll('.gz-br-in').forEach((e) => e.remove()); }

/** More or less health for somebody who already stands there. */
export function toughen(b, m) { for (const p of Object.values(b.health.parts)) { p.hp *= m; p.max *= m; } }

// ------------------------------------------------------------ the bar at the top
let bar = null;
export function bossBar(R, wait) {
  const S = R?.now; if (!R || R.cleared || (!S && !(wait > 0))) { bar?.remove(); bar = null; return; }
  if (!bar) { bar = document.createElement('div'); bar.className = 'h-brbar'; (document.getElementById('hud') || document.body).appendChild(bar); }
  const n = R.queue.length, k = R.k, dots = R.queue.map((_, i) => `<i class="${i < k || (i === k && !S) ? 'done' : i === k ? 'on' : ''}${i === n - 1 ? ' last' : ''}"></i>`).join('');
  let h;
  if (S) {
    const B = S.boss, q = clamp(B.health.total / B.health.max, 0, 1), esco = S.escorts.filter((e) => e.alive).length, last = k === n - 1;
    h = `<div class="t"><span class="dots">${dots}</span><b>${esc(B.name)}</b><em>${esc(S.def.title || '')}</em><span class="e">${esco ? `護衛 ${esco}` : '護衛なし'}</span></div><div class="g${last ? ' half' : ''}${R.phase2 ? ' p2' : ''}"><u style="width:${(q * 100).toFixed(1)}%"></u></div>`;
  } else h = `<div class="t w"><span class="dots">${dots}</span><b>${k + 1 === n - 1 ? '最後の標的' : '次の標的'}まで ${Math.ceil(wait)} 秒</b><em>弾と防具を整えろ</em></div>`;
  if (bar._v !== h) { bar.innerHTML = h; bar._v = h; }
}
