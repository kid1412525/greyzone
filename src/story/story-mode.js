// ============================================================
// GREYZONE — ストーリーモード本体 (通常のゲームとは別セーブ・別プロフィール).
// 既存のレイド基盤 (startRaid / 敵 / ボス / コンテナ) を借りるが、通常側のデータには触れない:
//   • ミッション中は game.profile を使い捨ての支給装備プロフィールに差し替え (save() は無効)。
//   • main.js の startRaid / endRaid / onBotKilled / updateRaid は game.storyRun で分岐し、
//     精算・保険・タスク・記録・図鑑は走らせない（endRaid は story.onRaidEnd へ）。
//   • 進行は別キー greyzone_story_v1 に保存。
// 目標: goto / read / kill / hold / extract の連鎖。チェックポイント・無線・資料・マーカー付き。
// ============================================================
import * as THREE from 'three';
import { Profile, newItem } from '../inventory.js';
import { ITEMS } from '../items.js';
import { terrainH } from '../terrain.js';
import { Bot } from '../bots.js';
import { metroHeight } from '../maps/metro.js';
import { STORY_MODE_NAME, CHAPTERS, MISSION_BY_ID, CHAPTER_BY_ID, DOC_BY_ID, CHARACTERS, DOC_KIND } from './story-data.js';
import { loadStory, saveStory } from './story-save.js';
import { StoryHud } from './story-hud.js';
import { buildDocProp, updateDocProp } from './story-props.js';
import { StoryUI, radioStatic } from './story-ui.js';

const _v = new THREE.Vector3();

/** 使い捨ての支給装備プロフィール（倉庫は空・お金 0・save() は何もしない）。 */
export function buildStoryProfile(kit) {
  const p = new Profile();
  p.money = 0;
  p.save = () => {};
  const mk = (id, o) => (ITEMS[id] ? newItem(id, o) : null);
  for (const slot of ['armor', 'helmet', 'rig', 'backpack']) if (kit[slot]) p.equip[slot] = mk(kit[slot]);
  for (const slot of ['primary', 'secondary']) {
    if (!kit[slot] || !ITEMS[kit[slot]]) continue;
    const w = newItem(kit[slot], { loaded: ITEMS[kit[slot]].mag || 0 });
    if (slot === 'primary') for (const [s, id] of Object.entries(kit.mods || {})) if (ITEMS[id]) (w.mods ||= {})[s] = newItem(id);
    p.equip[slot] = w;
  }
  const put = (it) => { if (!it) return; if (!(p.equip.rig?.grid?.autoAdd(it) || p.equip.backpack?.grid?.autoAdd(it) || p.pockets.autoAdd(it))) p.pockets.autoAdd(it); };
  // spare magazines: ammo stacks for each gun
  for (const slot of ['primary', 'secondary']) {
    const w = p.equip[slot]; if (!w) continue;
    const am = ITEMS[w.ammoType]; if (!am) continue;
    const n = (kit.mags || 4) * (ITEMS[w.id].mag || 30);
    for (let left = slot === 'primary' ? n : Math.round(n / 2); left > 0; left -= am.stack) put(newItem(w.ammoType, { count: Math.min(am.stack, left) }));
  }
  for (const [id, n] of kit.bag || []) { for (let i = 0; i < n; i++) put(mk(id)); }
  return p;
}

export class StoryMode {
  constructor(game) {
    this.game = game;
    this.save = loadStory();
    this.run = null;
    this.hud = new StoryHud(this);
    this.ui = new StoryUI(this);
    this._saved = null;
  }

  get active() { return !!this.run; }
  commit() { saveStory(this.save); }
  docRead(id) { return !!this.save.docs[id]; }
  docCount() { return Object.keys(this.save.docs).filter((id) => DOC_BY_ID[id]).length; }

  // ------------------------------------------------------------ entry / start
  openMenu() { this.ui.openChapters(); }

  /** From the menus: the map and its material first, behind the cover (src/ready.js), then the mission. */
  async launch(missionId, o) { const m = MISSION_BY_ID[missionId], g = this.game; if (!m || this._going) return; this._going = true; try { await g.prepareRaid?.(m.map); this.start(missionId, o); } finally { this._going = false; g.uncover?.(); } }
  /** Start (or restart) a mission. fromCp: continue from the saved checkpoint of this mission. */
  start(missionId, { fromCp = false } = {}) {
    const g = this.game, m = MISSION_BY_ID[missionId];
    if (!m || g.state !== 'menu' || g.rangeMode || g.scavRun || this.run) return false;
    const cp = fromCp ? this.save.cp[missionId] : null;
    this._saved = { profile: g.profile, opts: g.raidOpts, plan: g.raidPlan };
    g.profile = buildStoryProfile(m.loadout);
    g.raidOpts = { time: m.weather?.time || 'day', weather: m.weather?.weather || 'overcast' };
    g.raidPlan = null;
    g.storyRun = true;
    this.run = {
      m, idx: -1, cp: cp || null, tags: new Map(), squads: new Map(), startT: 0, holdT: 0, waveI: 0, props: new Map(), lastKill: null,
      readSet: new Set(), done: false, reading: null, noteT: 0,
    };
    this.hud.attach();
    g.startRaid(m.map);   // → story.spawnPoint() / extractsInit() / onRaidStart() hooks in main.js
    return true;
  }

  // ------------------------------------------------------------ hooks from main.js startRaid
  spawnPoint() { const m = this.run?.m; const s = m?.start; return s ? { x: s.x, z: s.z, yaw: s.yaw ?? 0, name: s.name } : null; }
  extractsInit() { return []; }

  onRaidStart() {
    const g = this.game, R = this.run; if (!R) return;
    g.timeLeft = R.m.time || g.timeLeft;
    g.bosses.squads = []; g.bosses.hideBanner?.();
    g.bots.clear();   // the map runtime (metro / facility / harbor rt.start) seeds its own population: story missions place every enemy themselves
    R.startT = g.time;
    // pause-menu label
    const ab = document.querySelector('#pause [data-abandon]');
    if (ab) { this._abandonText = ab.innerHTML; ab.textContent = 'ミッションを中断する（章選択へ）'; }
    // doc props for the whole mission (built once, hidden until their objective is active)
    for (const o of R.m.objectives) if (o.type === 'read') for (const d of o.docs) {
      const prop = buildDocProp(d);
      prop.group.visible = false; g.scene.add(prop.group);
      R.props.set(d.id, prop);
    }
    // restart point
    let idx = 0;
    if (R.cp) {
      idx = R.cp.idx;
      const p = g.player; p.pos.set(R.cp.x, R.cp.y ?? 0, R.cp.z); p.vel.set(0, 0, 0); p.yaw = R.cp.yaw ?? p.yaw;
      R.lastKill = R.cp.lastKill || null;
    }
    try { for (const pr of R.props.values()) pr.group.visible = true; g.renderer.compile(g.scene, g.camera); } catch (e) { /* ignore */ }
    for (const pr of R.props.values()) pr.group.visible = false;
    this.hud.mission(R.m, CHAPTER_BY_ID[R.m.chapter]);
    this.activate(idx);
    if (!R.cp) setTimeout(() => this.run && this.hud.toast(`${CHAPTER_BY_ID[R.m.chapter].area} — ${R.m.title}`, 'info'), 1500);
    else setTimeout(() => this.run && this.hud.toast('チェックポイントから再開', 'good'), 800);
  }

  // ------------------------------------------------------------ objectives
  get obj() { const R = this.run; return R ? R.m.objectives[R.idx] : null; }

  activate(i) {
    const g = this.game, R = this.run; if (!R) return;
    const o = R.m.objectives[i]; if (!o) return;
    R.idx = i; R.holdT = 0; R.waveI = 0;
    if (o.spawn) this.spawnList(o.spawn);
    if (o.boss && !R.squads.has(o.boss)) {
      let S = null; try { S = g.bosses.spawnSquad(o.boss, null, null, {}); } catch (e) { console.error('[story] boss', e); }
      if (S) R.squads.set(o.boss, S);
    }
    if (o.type === 'read') for (const d of o.docs) this.placeDoc(d);
    if (o.type === 'extract') g.extracts = [{ name: o.name, x: o.x, z: o.z, r: o.r || 3.5, y: o.y, open: true }];
    if (o.radio) this.radio(o.radio);
    this.hud.objective(o, this.progressText());
    g.audio.sfx('uiClick');
  }

  next() {
    const R = this.run; if (!R) return;
    const o = this.obj;
    if (o.done) this.radio(o.done);
    if (o.cp) this.checkpoint(R.idx + 1);
    this.hud.complete(o);
    this.game.audio.sfx('extract_tick');
    if (R.idx + 1 < R.m.objectives.length) this.activate(R.idx + 1);
  }

  checkpoint(idx) {
    const R = this.run, p = this.game.player;
    if (!R || idx >= R.m.objectives.length) return;
    R.cp = { idx, x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), yaw: +p.yaw.toFixed(2), lastKill: R.lastKill };
    this.save.cp[R.m.id] = R.cp; this.commit();
    this.hud.toast('チェックポイントを記録した', 'good');
  }

  spawnList(list) {
    const g = this.game, R = this.run;
    for (const s of list) {
      const n = s.n || 1;
      for (let i = 0; i < n; i++) {
        const x = s.x + (n > 1 ? (Math.random() - 0.5) * 5 : 0), z = s.z + (n > 1 ? (Math.random() - 0.5) * 5 : 0);
        const b = s.ug ? this.spawnUnderground(s.kind || 'drifter', x, z, !s.hunt) : g.bots.spawn(s.kind || 'drifter', x, z, { x, z, camp: !s.hunt });
        if (!b) continue;
        if (s.y != null) { b.pos.y = s.y + 0.05; b.m.root.position.copy(b.pos); }
        b.storyTag = s.tag || null;
        if (s.tag) { if (!R.tags.has(s.tag)) R.tags.set(s.tag, []); R.tags.get(s.tag).push(b); }
        if (s.hunt) b.hear(g.player.pos, Infinity, g.player);
      }
    }
  }

  /** 地下駅の敵: the map runtime's own underground nav (metro.js) so they stand on the platform, not on the street above. */
  spawnUnderground(kind, x, z, camp) {
    const g = this.game, rt = g.world.rt;
    if (!rt?.ugNav) return g.bots.spawn(kind, x, z, { x, z, camp });
    const sub = Object.create(g.bots); sub.nav = rt.ugNav;
    const pois = rt.ugPois || [];
    sub.patrolPoints = (bot) => (bot.home.camp ? [bot.home, ...pois.filter((p) => Math.hypot(p.x - bot.home.x, p.z - bot.home.z) < 22)] : pois);
    const k = rt.ugNav.nearestWalkable(x, z, 6); if (k < 0) return null;
    const c = rt.ugNav.center(k);
    const b = new Bot(sub, kind, c.x, c.z, { x: c.x, z: c.z, camp });
    b.pos.y = metroHeight(c.x, c.z) + 0.05; b.vel.set(0, 0, 0); b.m.root.position.copy(b.pos);
    b.underground = true;
    g.bots.bots.push(b);
    return b;
  }

  /** Place the prop of a doc (snapped to the surface under it) and make it visible. */
  placeDoc(d) {
    const g = this.game, R = this.run, prop = R.props.get(d.id); if (!prop) return;
    let x = d.x, y = d.y, z = d.z;
    if (d.atKill) { const k = R.lastKill || { x: g.player.pos.x, y: g.player.pos.y, z: g.player.pos.z }; x = k.x + 0.5; z = k.z; y = k.y + 0.02; }
    let sy = this.snapY(x, y, z, d.atKill);
    if (d.atKill && !g.phys.free(x, z, 0.18, sy + 0.04, sy + 0.4)) {   // corpse next to a wall / crate: slide the paper to the nearest open spot
      outer: for (const r of [0.6, 1.0, 1.5]) for (let a = 0; a < 8; a++) {
        const nx = x + Math.cos(a * Math.PI / 4) * r, nz = z + Math.sin(a * Math.PI / 4) * r;
        const ny = this.snapY(nx, sy, nz, false);
        if (Math.abs(ny - sy) < 0.5 && g.phys.free(nx, nz, 0.18, ny + 0.04, ny + 0.4)) { x = nx; z = nz; sy = ny; break outer; }
      }
    }
    prop.group.position.set(x, sy, z);
    prop.group.rotation.y = prop.yaw;
    prop.group.visible = true;
    prop.base = { x, y: sy, z };
    prop.alive = true;
  }

  /** Highest surface within [y-0.55, y+0.5] under (x,z): a desk top / shelf / floor, else the nominal y. */
  snapY(x, y, z, loose = false) {
    const phys = this.game.phys;
    let best = null;
    for (const b of phys.near(x, z, 0.01, [])) {
      if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
      if (b.y1 < y - 0.55 - (loose ? 1.2 : 0) || b.y1 > y + 0.5) continue;
      if (best === null || b.y1 > best) best = b.y1;
    }
    if (best !== null) return best;
    const t = terrainH(x, z);
    return Math.abs(t - y) < 1.2 ? t : y;
  }

  radio(lines) { this.hud.radio(lines); }

  progressText() {
    const R = this.run, o = this.obj; if (!o) return '';
    if (o.type === 'kill') {
      if (o.tag) { const L = (R.tags.get(o.tag) || []); return `残り ${L.filter((b) => b.alive).length} / ${L.length}`; }
      return '';
    }
    if (o.type === 'read') return `${o.docs.filter((d) => this.docReadRun(d.id)).length} / ${o.docs.length}`;
    if (o.type === 'hold') return `${Math.min(o.time, Math.floor(R.holdT))} / ${o.time} 秒`;
    return '';
  }
  docReadRun(id) { return !!this.run?.readSet?.has(id); }

  // ------------------------------------------------------------ per-frame (main.js updateRaid)
  update(dt) {
    const g = this.game, R = this.run; if (!R || R.done) return;
    const P = g.player;
    const o = this.obj;
    // normal-raid population systems must stay quiet: scavenging-mercenary drop-ins (bot-raider.js) and scav waves (bots.js)
    if (g.bots.raiders?.drops?.length) g.bots.raiders.drops.length = 0;
    g.bots.waveT = 0;
    if (R.reading) { this.hud.update(dt, null); return; }
    if (g.state === 'raid' && o) {
      R.noteT -= dt;
      switch (o.type) {
        case 'goto': {
          const d = Math.hypot(P.pos.x - o.x, P.pos.z - o.z);
          if (d < o.r && (o.y == null || Math.abs(P.pos.y - o.y) < 3.2)) this.next();
          break;
        }
        case 'kill': {
          let ok;
          if (o.boss) {
            const S = R.squads.get(o.boss);
            ok = !S || !S.boss.alive;
            if (S) R.lastKill = { x: S.boss.pos.x, y: S.boss.pos.y, z: S.boss.pos.z };
          } else { const L = R.tags.get(o.tag) || []; ok = L.every((b) => !b.alive); }
          if (ok) this.next();
          break;
        }
        case 'read': {
          if (o.docs.every((d) => R.readSet.has(d.id))) this.next();
          break;
        }
        case 'hold': {
          const inside = Math.hypot(P.pos.x - o.x, P.pos.z - o.z) < o.r;
          R.inside = inside;
          if (inside) {
            R.holdT += dt;
            while (o.waves && R.waveI < o.waves.length && R.holdT >= o.waves[R.waveI].at) { this.spawnList(o.waves[R.waveI].spawn.map((s) => ({ ...s, hunt: true, tag: `${o.id}w` }))); R.waveI++; this.hud.toast('敵が接近している', 'warn'); }
            if (R.holdT >= o.time) this.next();
          }
          break;
        }
        default: break;
      }
    }
    this.hud.update(dt, o);
    // doc props: gentle glow pulse near the player
    for (const [id, pr] of R.props) if (pr.group.visible) updateDocProp(pr, P, g.time, R.readSet.has(id) || this.docRead(id));
  }

  /** F-prompt for the nearest unread/readable doc. Returns prompt HTML ('' = none). */
  interact(press) {
    const g = this.game, R = this.run; if (!R || R.reading || g.state !== 'raid') return '';
    const eye = g.player.eye, f = g.player.forward;
    let best = null, bestS = Infinity;
    for (const [id, pr] of R.props) {
      if (!pr.group.visible || R.readSet.has(id)) continue;
      const p = pr.group.position;
      const dx = p.x - eye.x, dy = p.y + 0.05 - eye.y, dz = p.z - eye.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 2.3) continue;
      const dot = (dx * f.x + dy * f.y + dz * f.z) / Math.max(d, 1e-3);
      if (dot < 0.55 && d > 0.9) continue;
      const s = d * (2 - dot);
      if (s >= bestS) continue;
      if (!g.phys.los(eye.x, eye.y, eye.z, p.x, p.y + 0.06, p.z)) continue;
      best = id; bestS = s;
    }
    if (!best) return '';
    const d = DOC_BY_ID[best];
    if (press) this.openDoc(best);
    const kind = DOC_KIND[d.kind]?.[0] || '資料';
    return `<kbd>F</kbd> ${kind}を読む<em>${d.title}${this.docRead(best) ? '（既読）' : ''}</em>`;
  }

  openDoc(id) {
    const g = this.game, R = this.run, d = DOC_BY_ID[id]; if (!d || !R) return;
    R.reading = id;
    g.slowMo = 0.0005;   // the world holds its breath while the paper is in hand
    g.audio.sfx('search');
    if (d.kind === 'radio') radioStatic(g, 2.4);
    this.ui.showDoc(d, { onClose: () => this.closeDoc(id) });
  }

  closeDoc(id) {
    const g = this.game, R = this.run; if (!R) return;
    R.reading = null; g.slowMo = 1;
    R.readSet.add(id);
    const first = !this.save.docs[id];
    this.save.docs[id] = Date.now(); this.commit();
    const pr = R.props.get(id); if (pr) pr.group.visible = false;   // taken
    g.audio.sfx('uiClick');
    if (first) this.hud.toast(`資料を記録した — ${DOC_BY_ID[id].title}（「灰域の記録」で読み返せる）`, 'good');
    this.hud.objective(this.obj, this.progressText());
  }

  /** closes the doc overlay on the interact key (called each frame while reading) */
  tickReading(press) { if (this.run?.reading && press) this.ui.closeDoc(); }

  onKill(bot, attacker) { if (this.run && attacker === this.game.player) this.hud.objective(this.obj, this.progressText()); }

  // ------------------------------------------------------------ map hook
  drawMap(c, mv) {
    const R = this.run, g = this.game; if (!R) return;
    const o = this.obj;
    const pulse = 9 + Math.sin(g.time * 4) * 2.5;
    const mark = (x, z, label, col = '#f0bf5c') => {
      const px = mv.wx(x), py = mv.wz(z);
      c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(px, py, pulse, 0, Math.PI * 2); c.stroke();
      c.fillStyle = col; c.save(); c.translate(px, py); c.rotate(Math.PI / 4); c.fillRect(-4, -4, 8, 8); c.restore();
      c.textAlign = px > mv.size * 0.7 ? 'right' : 'left';
      mv.label(c, label, px > mv.size * 0.7 ? px - 14 : px + 14, py + 4, col);
      c.textAlign = 'left';
    };
    if (!o) return;
    if (o.type === 'goto' || o.type === 'hold' || o.type === 'extract') mark(o.x, o.z, `${o.area || '目標'}  ${Math.round(Math.hypot(o.x - g.player.pos.x, o.z - g.player.pos.z))}m`);
    else if (o.type === 'read') for (const d of o.docs) { if (R.readSet.has(d.id)) continue; const pr = R.props.get(d.id); const x = pr?.base?.x ?? d.x, z = pr?.base?.z ?? d.z; if (x != null) mark(x, z, `？ ${DOC_KIND[d.kind]?.[0] || '資料'}`, '#e8e4cc'); }
    else if (o.type === 'kill' && o.boss) { const S = R.squads.get(o.boss); if (S?.boss.alive) mark(S.boss.pos.x, S.boss.pos.z, `標的 ${S.boss.name}`, '#e0603e'); }
  }

  // ------------------------------------------------------------ end of mission (main.js endRaid hook)
  onRaidEnd(status, extra = {}) {
    const g = this.game, R = this.run; if (!R) return;
    const m = R.m;
    const time = Math.round(g.raidT || 0), kills = g.player.kills || 0;
    const abandoned = g.killedBy === '作戦放棄';
    const cleared = status === 'survived';
    this.cleanup();
    let result;
    if (cleared) {
      const prev = this.save.clear[m.id];
      this.save.clear[m.id] = { time: prev ? Math.min(prev.time, time) : time, kills: Math.max(prev?.kills || 0, kills), deaths: this.save.deaths[m.id] || 0, at: Date.now(), runs: (prev?.runs || 0) + 1, last: time };
      delete this.save.cp[m.id];
      result = { kind: 'clear', m, time, kills };
    } else {
      if (status === 'killed') { this.save.deaths[m.id] = (this.save.deaths[m.id] || 0) + 1; }
      result = { kind: abandoned ? 'abandon' : status === 'killed' ? 'dead' : 'timeout', m, time, kills, cause: g.killedBy };
    }
    this.commit();
    this.run = null;
    g.toMenu();
    this.ui.showResult(result);
  }

  cleanup() {
    const g = this.game, R = this.run;
    g.inv.close(); g.map.toggle(false); g.input.exitLock();
    g.bots.clear(); g.throwables.clear(); g.effects.clear?.();
    g.bosses.squads = []; g.bosses.hideBanner?.();
    g.mapEvents?.end?.(); g.airdrop.end(); g.xrules.end(); g.ground.clear();
    g.minimap?.destroy?.(); g.minimap = null;
    g.vm.setWeapon(null, null);
    g.showResumeHint(false);
    document.getElementById('pause')?.classList.remove('show');
    const ab = document.querySelector('#pause [data-abandon]');
    if (ab && this._abandonText != null) ab.innerHTML = this._abandonText;
    this._abandonText = null;
    g.grade.uniforms.uDark.value = 0;
    g.weather?.end();
    g.audio.setWorld(null); g.audio.setAmbience('hideout'); g.audio.setMusic(0); g.audio.setMuffle(0); g.audio.setHeartbeat(0);
    g.slowMo = 1; if (g.killcam) g.killcam.on = false;
    g.extracts = []; g.extracting = null;
    for (const pr of R.props.values()) { g.scene.remove(pr.group); pr.group.traverse((o) => { o.geometry?.dispose?.(); }); }
    this.hud.detach();
    // normal profile back; nothing of the story run touched it
    g.profile = this._saved.profile; g.raidOpts = this._saved.opts; g.raidPlan = this._saved.plan;
    this._saved = null;
    g.storyRun = false;
  }
}

export { STORY_MODE_NAME, CHAPTERS, CHARACTERS };
