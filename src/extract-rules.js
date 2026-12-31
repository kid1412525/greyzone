// ============================================================
// GREYZONE — conditional extracts (条件付き脱出口).
// Extra per-map extraction points that only work under a condition:
//   paid  有料脱出      — pay ₵N of CARRIED cash (found in-raid / brought in) to a smuggler with F.
//   nobag 背負い物不可  — only passable without a backpack equipped.
//   power 電源起動      — start a generator somewhere on the map first (8 s, loud, attracts bots).
//   late  終盤開放      — a pickup that only arrives in the last minutes of the raid.
// Known maps use hand-placed anchors (snapped to the nav grid); any other map (e.g. a newly
// added one) gets the same set auto-placed on its perimeter, so every map has them.
// Hooks: Game.startRaid → start(), Game.updateRaid → update() / interact(), endRaid → end(),
// MapView.drawDynamic → drawMap(), map-select → specialExtractInfoHTML().
// ============================================================
import * as THREE from 'three';
import { canvasTexture, haloTexture, clamp, rand } from './utils.js';
import { terrainH } from './terrain.js';
import { registerSfx } from './audio.js';

const GEN_TIME = 8;          // generator start-up (seconds, must stay close)
const GATE_DELAY = 3;        // gate opens this long after the generator runs

/** Hand-placed anchors per map (approximate; snapped to walkable ground at raid start). */
const DEFS = {
  outskirts: [
    { cond: 'paid', name: '密輸業者のトラック', x: 160, z: -110, r: 3.5, cost: 15000 },
    { cond: 'nobag', name: '涸れ沢の排水管', x: 128, z: -160, r: 2.8 },
    { cond: 'power', name: '電動搬入ゲート', x: -130, z: -161, r: 4, gen: { x: -100, z: -96, name: '駐屯地の発電機' } },
    { cond: 'late', name: '最終回収便', x: 60, z: 160, r: 4.5, mins: 6 },
  ],
  facility: [   // 要電源トンネル / 有料ヘリ are handled by the map runtime (src/maps/facility.js)
    { cond: 'nobag', name: '西フェンスの隙間', x: -108, z: -50, r: 2.6 },
    { cond: 'late', name: '除雪車の最終便', x: 108, z: 36, r: 4.5, mins: 6 },
  ],
  metro: [   // 霧ヶ崎旧市街 (src/maps/metro.js)
    { cond: 'paid', name: '裏通りの闇タクシー', x: 53, z: 86, r: 3.5, cost: 15000 },
    { cond: 'nobag', name: '寺裏の塀の隙間', x: -88, z: -58, r: 2.6 },
    { cond: 'power', name: '駐輪場の電動ゲート', x: 30, z: 86, r: 3.5, gen: { x: 76, z: -20, name: '整備事務所の発電機' } },
    { cond: 'late', name: '駅前広場の最終回収便', x: 10, z: -38, r: 4.5, mins: 6 },
  ],
  harbor: [   // 灰浦港 (src/maps/harbor.js)
    { cond: 'paid', name: '灯台下の密航船', x: 71, z: 96, r: 3.2, cost: 18000 },
    { cond: 'nobag', name: '冠水アンダーパス', x: -20, z: -116.5, r: 3 },
    { cond: 'power', name: '東埠頭の電動通用門', x: 118, z: 40, r: 3.5, gen: { x: 41, z: -3, name: 'クレーン電源の発電機' } },
    { cond: 'late', name: '漁協前の最終回収便', x: -52, z: -47, r: 4.5, mins: 6 },
  ],
  space: [   // 宇宙基地 (src/maps/space.js) — 要電源 = マスドライバー, handled by the map runtime (space-play.js)
    { cond: 'paid', name: '密輸業者の小型艇', x: 113, z: -84, r: 3.6, cost: 20000 },
    { cond: 'nobag', name: '旧坑道の換気口', x: 116, z: 30, r: 2.8 },
    { cond: 'late', name: '第1着陸場の最終シャトル', x: -44, z: -92, r: 5, mins: 6 },
  ],
};
DEFS.dam = [   // 灰沢ダム (src/maps/dam.js) — its 4th condition (放流に乗る作業艇) is run by the map runtime
  { cond: 'paid', name: '密漁師の渡し舟', x: -75, z: 86.4, r: 3.2, cost: 20000 },
  { cond: 'nobag', name: '減勢工の排水暗渠', x: -17.6, z: 4, r: 2.6 },
  { cond: 'late', name: '管理所の最終便', x: -90, z: 33.4, r: 4.5, mins: 6 },
];
DEFS.launch = [   // 天ノ岬射場 (src/maps/launch.js)
  { cond: 'paid', name: '浜の密漁船', x: 107.5, z: -46, r: 3.4, cost: 20000, stack: true },
  { cond: 'nobag', name: '西柵の破れ目', x: -121.5, z: -72, r: 2.6 },
  { cond: 'power', name: '南西の電動通用門', x: -101, z: 121, r: 3.5, gen: { x: 9, z: 52, name: '第二発電棟の発電機' } },
  { cond: 'late', name: '射点前の最終回収便', x: 58, z: 27, r: 4.5, mins: 6 },
];
const GENERIC = ['paid', 'nobag', 'power', 'late'];

export const COND_INFO = {
  paid: { tag: '有料', en: 'PAID', desc: (d) => `所持現金 ₵${(d.cost || 15000).toLocaleString('ja-JP')} を支払うと開く` },
  nobag: { tag: '背負い物不可', en: 'NO BACKPACK', desc: () => 'バックパックを装備していると通れない' },
  power: { tag: '要電源', en: 'POWER', desc: () => '区域内の発電機を起動すると開く（大きな音）' },
  late: { tag: '終盤開放', en: 'LATE', desc: (d) => `残り ${d.mins || 6} 分から開放` },
};

const fmtC = (n) => '₵' + Math.round(n).toLocaleString('ja-JP');
const mmss = (t) => { t = Math.max(0, Math.ceil(t)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

/** Carried cash (rig, pockets, backpack, secure + nested containers). */
function carriedCash(profile) {
  let n = 0;
  const walk = (g) => { for (const it of g.items) { if (it.id === 'cash') n += it.count; if (it.grid) walk(it.grid); } };
  for (const g of profile.carryGrids()) if (g) walk(g);
  return n;
}
function takeCash(profile, amount) {
  const stacks = [];
  const walk = (g) => { for (const it of g.items) { if (it.id === 'cash') stacks.push({ it, g }); if (it.grid) walk(it.grid); } };
  for (const g of profile.carryGrids()) if (g) walk(g);
  const total = stacks.reduce((s, x) => s + x.it.count, 0);
  if (total < amount) return { ok: false, total };
  let left = amount;
  for (const { it, g } of stacks) {
    const k = Math.min(it.count, left);
    it.count -= k; left -= k;
    if (it.count <= 0) g.remove(it);
    if (left <= 0) break;
  }
  return { ok: true, total };
}

/** Deploy dialog (src/ui/map-select.js): `<dt>/<dd>` rows describing the map's special extracts. */
export function specialExtractInfoHTML(mapId) {
  const defs = DEFS[mapId] || GENERIC.map((cond) => ({ cond, cost: 15000, mins: 6 }));
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const chip = (tag, name, desc) => `<span class="gz-xr-chip" title="${esc(`${name ? name + '：' : ''}${desc}`)}">${esc(tag)}</span>`;
  const rows = defs.map((d) => chip(COND_INFO[d.cond].tag, d.name, COND_INFO[d.cond].desc(d)));
  if (mapId === 'facility') rows.unshift(chip('要電源', '地下搬出トンネル', 'B1の非常電源を復旧すると開く'), chip('有料', '屋上ヘリポート', '無線で回収ヘリを要請（所持現金）'));
  if (mapId === 'dam') rows.unshift(chip('要放流', '放流に乗る作業艇', '洪水吐きの上の巻上機室で放流操作をすると開く（サイレンで全域の敵に気付かれる）'));
  if (mapId === 'space') rows.unshift(chip('要電源', 'マスドライバー射出カプセル', '地下のポンプ2台と原子炉を起動すると乗れる'));
  return `<dt>条件付き脱出</dt><dd class="gz-xr-list">${rows.join('')}</dd>`;
}

// ------------------------------------------------------------ sounds
registerSfx('gen_pull', {   // recoil starter pull + cough
  prio: 3, reverb: 0.1, gain: 0.9, vary: 0.08, ref: 6,
  fn(v, t, p) {
    v.nb(t, { f: 900 * p, f2: 2600 * p, q: 2, a: 0.02, d: 0.25, g: 0.25 });
    for (let i = 0; i < 4; i++) v.tone(t + 0.25 + i * 0.09, { type: 'sawtooth', f: 46 * p, a: 0.005, d: 0.08, g: 0.35 - i * 0.06 });
    v.nb(t + 0.25, { type: 'lowpass', f: 380, a: 0.01, d: 0.4, g: 0.35 });
  },
});
registerSfx('gen_run', {    // ~2.5 s of engine chug (played on a loop while running)
  prio: 2, reverb: 0.08, gain: 0.7, vary: 0.02, ref: 7,
  fn(v, t, p) {
    const o = v.osc('sawtooth', 31 * p, t, t + 2.6);
    const lp = v.filter('lowpass', 420, 1.2);
    const eg = v.gain(0); eg.gain.setValueAtTime(0, t); eg.gain.linearRampToValueAtTime(0.5, t + 0.2); eg.gain.setValueAtTime(0.5, t + 2.3); eg.gain.linearRampToValueAtTime(0, t + 2.6);
    o.connect(lp); lp.connect(eg); eg.connect(v.out);
    v.grains(t, 2.6, { type: 'lowpass', f: 700, q: 0.8, g: 0.25, dmin: 0.02, dmax: 0.03, gap: 0.004, fvar: 0.1 });
  },
});

// ------------------------------------------------------------ visuals
const M = {};
function mats() {
  if (M.pole) return M;
  M.pole = new THREE.MeshStandardMaterial({ color: '#3a3c38', roughness: 0.6, metalness: 0.5 });
  M.gen = new THREE.MeshStandardMaterial({ color: '#b8862a', roughness: 0.55, metalness: 0.35 });
  M.dark = new THREE.MeshStandardMaterial({ color: '#202224', roughness: 0.6, metalness: 0.6 });
  return M;
}
function signTex(info, name) {
  return canvasTexture(128, (c, W, H) => {
    c.fillStyle = '#1c2024'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#d9a441'; c.fillRect(0, 0, W, 14); c.fillRect(0, H - 14, W, 14);
    c.fillStyle = '#e6e2d6'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 50px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'; const taxi = /タクシー/.test(name); c.fillText(taxi ? 'タクシーのりば' : name, W / 2, H * 0.36, W - 30);
    c.font = 'bold 34px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif'; c.fillStyle = '#f0bf5c'; c.fillText(taxi ? '前払い・現金のみ' : `${info.tag} / ${info.en}`, W / 2, H * 0.7, W - 30);
  }, { w: 512, h: 160 });
}
function lamp(color) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(color).multiplyScalar(2.5), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  s.scale.setScalar(1.5); return s;
}

export class ExtractRules {
  constructor(game) {
    this.game = game;
    this.list = [];          // this raid's special extract objects (also inside game.extracts)
    this.gen = null;         // generator state { pos, name, state, t, ex }
    this.group = null;
    this.boxes = [];
  }

  /** Snap an anchor to walkable ground; returns {x,z} or null. */
  snap(x, z) {
    const nav = this.game.nav, k = nav.nearestWalkable(x, z, 14);
    return k >= 0 ? nav.center(k) : null;
  }

  /** Auto-place anchors on an unknown map's perimeter, away from its normal extracts. */
  autoDefs(world) {
    const H = (world.half || 165) - 3, used = (world.extracts || []).map((e) => ({ x: e.x, z: e.z }));
    const cand = [];
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), m = Math.max(Math.abs(c), Math.abs(s));
      cand.push({ x: (c / m) * H, z: (s / m) * H });
    }
    const out = [];
    for (const cond of GENERIC) {
      let best = null, bs = -1;
      for (const p of cand) {
        const d = Math.min(...used.map((u) => Math.hypot(u.x - p.x, u.z - p.z)), Infinity);
        if (d > bs && this.snap(p.x, p.z)) { bs = d; best = p; }
      }
      if (!best) continue;
      used.push(best);
      const names = { paid: '密輸業者の車両', nobag: '外周の狭い抜け穴', power: '電動ゲート', late: '最終回収便' };
      const d = { cond, name: names[cond], x: best.x, z: best.z, r: 3.5, cost: 15000, mins: 6 };
      if (cond === 'power') {
        const pois = (world.pois || []).filter((p) => Math.hypot(p.x - best.x, p.z - best.z) > 50);
        const g = pois[Math.floor(Math.random() * pois.length)] || { x: 0, z: 0 };
        d.gen = { x: g.x + 3, z: g.z + 3, name: '発電機' };
      }
      out.push(d);
    }
    return out;
  }

  /** Raid start: build this raid's special extracts, append them to the normal list. */
  start(extracts, sp) {
    this.end();
    const g = this.game, w = g.world;
    const defs = DEFS[w.mapId] || this.autoDefs(w);
    this.group = new THREE.Group(); g.scene.add(this.group);
    const total = g.timeLeft;
    this.list = [];
    for (const d of defs) {
      const p = this.snap(d.x, d.z);
      if (!p) continue;
      const info = COND_INFO[d.cond];
      const e = { name: d.name, x: p.x, z: p.z, r: d.r || 3.5, cond: d.cond, special: true, tag: info.tag, desc: info.desc(d), open: false, lockLabel: info.tag, stack: !!d.stack };
      if (d.cond === 'paid') { e.cost = d.cost || 15000; e.lockLabel = `要 ${fmtC(e.cost)}`; }
      if (d.cond === 'late') { e.openAt = Math.min((d.mins || 6) * 60, total * 0.4); }
      if (d.cond === 'nobag') e.open = !g.profile.equip.backpack;
      if (d.cond === 'power' && d.gen) {
        const gp = this.snap(d.gen.x, d.gen.z) || p;
        this.gen = { x: gp.x, z: gp.z, name: d.gen.name || '発電機', state: 'off', t: 0, ex: e, runT: 0 };
        e.lockLabel = '要電源';
        this.buildGenerator(this.gen);
      }
      this.buildMarker(e, info);
      this.list.push(e);
    }
    this.update(0);
    return [...extracts, ...this.list];
  }

  buildMarker(e, info) {
    const m = mats(), y = terrainH(e.x, e.z);
    const G = new THREE.Group(); G.position.set(e.x, y, e.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), m.pole); pole.position.y = 1.3; pole.castShadow = true; G.add(pole);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.54, 0.14), m.dark); board.position.y = 2.3; board.castShadow = true; G.add(board);
    const face = new THREE.MeshStandardMaterial({ map: signTex(info, e.name), roughness: 0.6 });
    for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), face); p.position.set(0, 2.3, s * 0.073); if (s < 0) p.rotation.y = Math.PI; G.add(p); }   // written on both sides: one sheet seen from behind was mirror writing
    G.rotation.y = Math.atan2(-e.x, -e.z);   // face the zone centre
    e.lamp = lamp('#ff3020'); e.lamp.position.y = 2.75; G.add(e.lamp);
    this.group.add(G);
    this.boxes.push(this.game.phys.addBox(e.x - 0.06, y, e.z - 0.06, e.x + 0.06, y + 2.6, e.z + 0.06, 'metal', { noNav: true }));   // the post
  }

  buildGenerator(gen) {
    const m = mats(), g = this.game, y = terrainH(gen.x, gen.z);
    const G = new THREE.Group(); G.position.set(gen.x, y, gen.z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.8), m.gen); body.position.y = 0.55; body.castShadow = true; G.add(body);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.9), m.dark); frame.position.y = 0.05; G.add(frame);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.6), m.dark); tank.position.y = 1.12; G.add(tank);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6), m.dark); pipe.position.set(0.55, 1.2, -0.25); G.add(pipe);
    gen.led = lamp('#ff3020'); gen.led.scale.setScalar(0.5); gen.led.position.set(-0.5, 1.0, 0.42); G.add(gen.led);
    gen.body = body; gen.group = G;
    this.group.add(G);
    gen.pos = new THREE.Vector3(gen.x, y + 0.9, gen.z);
    this.boxes.push(g.phys.addBox(gen.x - 0.75, y, gen.z - 0.45, gen.x + 0.75, y + 1.25, gen.z + 0.45, 'metal', { noNav: true }));
  }

  end() {
    if (this.group) { this.game.scene.remove(this.group); this.group.traverse((o) => { o.geometry?.dispose(); if (o.isMesh && o.material?.map) { o.material.map.dispose(); o.material.dispose(); } }); this.group = null; }   // + the sign textures drawn for this raid
    for (const b of this.boxes) { b.y0 = b.y1 = -99; }
    this.boxes = []; this.list = []; this.gen = null;
  }

  inZone(e) { const P = this.game.player.pos; return Math.hypot(P.x - e.x, P.z - e.z) < e.r + 1.5; }

  /** Per-frame: refresh open states, generator & late pickups. */
  update(dt) {
    const g = this.game;
    if (!this.list.length) return;
    for (const e of this.list) {
      const was = e.open;
      if (e.cond === 'nobag') { e.open = !g.profile.equip.backpack; e.lockLabel = 'バッグ装備で不可'; }
      else if (e.cond === 'late') {
        e.open = g.timeLeft <= e.openAt;
        e.lockLabel = `残り${mmss(e.openAt)}〜`;
        if (e.open && !was && dt > 0) { g.hud.toast(`「${e.name}」が到着した — 終盤限定の脱出地点が開いた`, 'good'); g.hud.showExtracts(6); }
      }
      if (e.lamp) e.lamp.material.color.set(e.open ? '#40ff70' : '#ff3020').multiplyScalar(2.5);
    }
    const G = this.gen;
    if (G) {
      if (G.state === 'starting') {
        const P = g.player.pos;
        if (Math.hypot(P.x - G.x, P.z - G.z) > 3.2 || g.player.dead) { G.state = 'off'; G.t = 0; g.hud.toast('発電機から離れたため始動が中断された', 'warn'); }
        else {
          G.t += dt; G.pullT = (G.pullT || 0) - dt;
          if (G.pullT <= 0) { G.pullT = 1.6; g.audio.sfx('gen_pull', { pos: G.pos }); }
          if (G.t >= GEN_TIME) {
            G.state = 'running'; G.t = 0;
            g.onNoise?.(G.pos, 85, g.player);
            g.hud.toast(`${G.name}が始動した — ${GATE_DELAY}秒後に「${G.ex.name}」が開く。轟音で周囲に気付かれた`, 'warn');
            G.led.material.color.set('#40ff70').multiplyScalar(2.5);
          }
        }
      } else if (G.state === 'running') {
        G.t += dt; G.runT -= dt;
        if (G.runT <= 0) { G.runT = 2.45; g.audio.sfx('gen_run', { pos: G.pos }); }
        G.body.position.x = Math.sin(g.time * 70) * 0.006;
        if (!G.ex.open && G.t >= GATE_DELAY) {
          G.ex.open = true; G.ex.lockLabel = null;
          g.hud.toast(`「${G.ex.name}」が開いた — 脱出地点が有効になった`, 'good'); g.hud.showExtracts(6);
        }
        if (G.t > 20 && G.t - dt <= 20) g.onNoise?.(G.pos, 60, null);   // keeps drawing attention
      }
    }
  }

  /** F-interaction & "why can't I leave" prompts. Returns prompt HTML ('' when nothing applies). */
  interact(press) {
    const g = this.game, P = g.player;
    const G = this.gen;
    if (G) {
      const eye = P.eye, d = Math.hypot(G.pos.x - eye.x, G.pos.y - eye.y, G.pos.z - eye.z);
      if (d < 2.6) {
        if (G.state === 'running') return `<span>${G.name} — 稼働中</span><em>（「${G.ex.name}」${G.ex.open ? '開放' : '開放中…'}）</em>`;
        if (G.state === 'starting') {
          const k = clamp(G.t / GEN_TIME, 0, 1);
          return `<span class="dr-busy">発電機を始動中…</span><span class="xr-bar"><i style="width:${(k * 100).toFixed(0)}%"></i></span><em>（離れると中断）</em>`;
        }
        if (press) { G.state = 'starting'; G.t = 0; G.pullT = 0; g.onNoise?.(G.pos, 45, g.player); }
        return `<kbd>F</kbd> ${G.name}を始動する<em>（約${GEN_TIME}秒・大きな音で敵を引き寄せる → 「${G.ex.name}」が開く）</em>`;
      }
    }
    for (const e of this.list) {
      if (!this.inZone(e)) continue;
      if (e.cond === 'paid' && !e.open) {
        const have = carriedCash(g.profile);
        if (press) {
          const r = takeCash(g.profile, e.cost);
          if (!r.ok) { g.audio.sfx('keycard_deny', { pos: P.pos }); g.hud.toast(`所持現金が足りない — 必要 ${fmtC(e.cost)}（所持 ${fmtC(r.total)}）`, 'warn'); }
          else {
            e.open = true; e.lockLabel = null; e.paid = true;
            g.audio.sfx('buy'); g.onInvChange?.(); g.inv?.refresh?.();
            g.hud.toast(`密輸業者に ${fmtC(e.cost)} を支払った — 「${e.name}」から脱出できる`, 'good'); g.hud.showExtracts(5);
          }
        }
        return `<kbd>F</kbd> 密輸業者に ${fmtC(e.cost)} を支払う<em>（所持現金 ${fmtC(have)}${have < e.cost ? '・不足' : ''}）</em>`;
      }
      if (e.open) continue;
      if (e.cond === 'nobag') return `<span class="xr-no">背負い物不可</span><em>バックパックを装備したままでは通れない — インベントリで外して置いていけ</em>`;
      if (e.cond === 'late') return `<span class="xr-no">回収便はまだ来ない</span><em>残り ${mmss(e.openAt)} から開放（あと ${mmss(g.timeLeft - e.openAt)}）</em>`;
      if (e.cond === 'power') {
        if (G?.state === 'running') return `<span class="dr-busy">ゲート開放中…</span>`;
        return `<span class="xr-no">ゲートは閉鎖中 — 電源なし</span><em>「${G?.name || '発電機'}」を起動すると開く（[M] 地図に表示）</em>`;
      }
    }
    return '';
  }

  /** Tactical map overlay: generator marker + condition tags. mv = MapView. */
  drawMap(c, mv) {
    const G = this.gen;
    if (G) {
      const x = mv.wx(G.x), y = mv.wz(G.z), on = G.state === 'running';
      c.fillStyle = 'rgba(0,0,0,0.7)'; c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.fill();
      c.strokeStyle = on ? '#8fbf5f' : '#e0b050'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.stroke();
      c.fillStyle = on ? '#8fbf5f' : '#e0b050';
      c.beginPath(); c.moveTo(x + 1, y - 5); c.lineTo(x - 3, y + 1); c.lineTo(x, y + 1); c.lineTo(x - 1, y + 5); c.lineTo(x + 3, y - 1); c.lineTo(x, y - 1); c.closePath(); c.fill();
      c.font = '600 11px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
      mv.label(c, `${G.name}${on ? '（稼働中）' : `（→ ${G.ex.name}）`}`, x + 11, y - 6, on ? '#b8e08a' : '#e0c890');
    }
    // condition chip under each special extract
    c.font = '600 10px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    for (const e of this.list) {
      const x = mv.wx(e.x), y = mv.wz(e.z), s = mv.size;
      if (e.stack && !e.open) continue;      // the map writes name and price below the ring
      const right = x > s * 0.7;
      c.textAlign = right ? 'right' : 'left';
      mv.label(c, `［${e.tag}］${e.open ? '開放中' : ''}`, right ? x - 12 : x + 12, y + (y < 20 ? 30 : 18), e.open ? '#9fc77a' : '#d9a441');
      c.textAlign = 'left';
    }
  }
}
