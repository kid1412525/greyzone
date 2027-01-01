// ============================================================
// GREYZONE — 漁り屋の傭兵 (scavenging mercenaries).
// A few mercenaries per raid walk from container to container, crouch and rummage (audible), and really move
// the contents into their own haul. They never extract and never vanish: the haul is stowed into their corpse
// (corpse-loot.js) so the total amount of items on the map never changes.
// Rides on the `bot.ctl` hook (like bosses.js / guard-posts.js); bots.js only has a few state hooks ('raid' state).
// Generic: uses only world.loot containers (game.containers.list), world.lockedRooms, nav and terrain.
// ============================================================
import { corpseStow, finishCorpse } from './corpse-loot.js';
import { itemValue } from './inventory.js';
import { terrainH } from './terrain.js';
import { rand } from './utils.js';

export const RAIDER_TOTAL = 3;       // raiders per raid (initial + drop-ins)
const MAX_CONTAINERS = 7;            // then the raider goes back to normal patrol
const DROP_TIMES = [[240, 420], [420, 600]];   // drop-in windows (s after raid start)

const CAN_DEBUG = (b) => b.ctl instanceof RaiderCtl;

/** Containers a raider may touch: not safes, not inside a locked (key / keycard) room, on ground level. */
function eligible(game) {
  const rooms = game.world.lockedRooms || [];
  const out = [];
  for (const c of game.containers.list) {
    if (c.type === 'safe' || c.table === 'safe' || c.needKey) continue;
    if (!c.model || !c.pos) continue;   // event crates (airdrop / convoy) carry no static model
    const p = c.model.position, py = p.y - (c.hang || 0);
    if (rooms.some((r) => p.x > r.rect.x0 - 0.8 && p.x < r.rect.x1 + 0.8 && p.z > r.rect.z0 - 0.8 && p.z < r.rect.z1 + 0.8)) continue;
    if (Math.abs(py - terrainH(p.x, p.z)) > 0.7) continue;   // upper / lower floors: the ground nav cannot lead there
    out.push(c);
  }
  return out;
}

export class RaiderCtl {
  constructor() {
    this.raider = true;
    this.haul = [];           // items taken from containers (all of them go into the corpse)
    this.phase = 'pick';      // pick | go | search | pause
    this.target = null;
    this.done = 0;
    this.retired = false;
    this.black = new Set();
    this.t = 0; this.thinkT = rand(0.2, 1); this.sndT = 0; this.tries = 0; this.reroute = 0;
    this.wasRaid = false;
  }

  get value() { return this.haul.reduce((s, it) => s + itemValue(it), 0); }

  release() { if (this.target) { this.target._claim = null; this.target = null; } }

  onDeath(bot) {
    this.release();
    const L = bot.loot; if (!L) return;
    for (const it of this.haul) corpseStow(L, it);
    // anything that did not fit anywhere: grow the pockets so nothing is lost
    const all = new Set();
    const walk = (g) => { for (const o of g.items) { all.add(o); if (o.grid) walk(o.grid); } };
    walk(L.grid); walk(L.pockets);
    for (const it of this.haul) if (!all.has(it)) { while (!L.pockets.autoAdd(it) && L.pockets.h < 80) L.pockets.h++; }
    finishCorpse(L);
    this.haul = [];
  }

  update(bot, dt, tgt, faceTarget) {
    if (this.retired || !bot.alive) return undefined;
    if (bot.state !== 'raid') { this.wasRaid = false; return undefined; }
    const g = bot.mgr.game;
    if (!this.wasRaid) { this.wasRaid = true; this.t = 0; if (this.phase === 'search' || this.phase === 'pause') this.phase = this.target ? 'go' : 'pick'; if (this.phase === 'go') this.path0 = false; }
    this.t += dt; this.thinkT -= dt;
    bot.wantCrouch = this.phase === 'search';
    if (this.done >= MAX_CONTAINERS) { this.retired = true; this.release(); bot.wantCrouch = false; bot.setState('patrol'); return undefined; }
    const T = this.target;
    switch (this.phase) {
      case 'pick': {
        if (this.thinkT > 0) break;
        this.thinkT = 0.6;
        if (!this.pick(bot, g)) { if (++this.tries > 6) { this.retired = true; bot.wantCrouch = false; bot.setState('patrol'); } }
        break;
      }
      case 'go': {
        if (!T || T.opened || (T._claim && T._claim !== bot)) { this.release(); this.phase = 'pick'; break; }
        if (!bot.path) {   // lost (combat, stuck): re-route a couple of times
          if (this.thinkT > 0) break;
          this.thinkT = 1.2;
          if (++this.reroute > 3 || !bot.goTo(T.pos.x, T.pos.z)) { this.abandon(); break; }
        }
        const d = Math.hypot(T.pos.x - bot.pos.x, T.pos.z - bot.pos.z);
        const done = bot.followPath(dt, 1.8);
        if (d < 1.3 || done) {
          if (d < 2.4 && Math.abs(bot.pos.y - T.model.position.y) < 1.3) { this.phase = 'search'; this.t = 0; this.dur = rand(4, 12); this.sndT = 0; bot.path = null; }
          else this.abandon();
        } else if (this.t > 90) this.abandon();
        break;
      }
      case 'search': {
        if (T.opened) { this.abandon(); break; }   // the player (or another raider) got there first
        this.sndT -= dt;
        if (this.sndT <= 0) { this.sndT = rand(0.9, 1.6); g.audio.sfx('search', { pos: bot.pos, volume: 0.8, pitch: rand(0.9, 1.1) }); }
        if (this.t >= this.dur) { this.take(bot, g, T); this.release(); this.done++; this.phase = 'pause'; this.t = 0; this.dur = rand(1, 2.5); bot.wantCrouch = false; }
        return { x: T.pos.x, z: T.pos.z };
      }
      case 'pause': if (this.t >= this.dur) this.phase = 'pick'; break;
    }
    return undefined;
  }

  abandon() { if (this.target) this.black.add(this.target); this.release(); this.phase = 'pick'; this.thinkT = 0.3; }

  pick(bot, g) {
    const list = bot.mgr._raidElig || (bot.mgr._raidElig = eligible(g));
    const P = g.player.pos;
    const cand = [];
    for (const c of list) {
      if (c.opened || c._claim || this.black.has(c)) continue;
      if (!c.model || Math.abs(c.model.position.y - (c.hang || 0) - bot.pos.y) > 1.5) continue;
      if (Math.hypot(c.pos.x - P.x, c.pos.z - P.z) < 2.5) continue;
      cand.push({ c, d: Math.hypot(c.pos.x - bot.pos.x, c.pos.z - bot.pos.z) });
    }
    cand.sort((a, b) => a.d - b.d);
    for (let i = 0, n = 0; i < cand.length && n < 3; i++) {
      // mostly the nearest, sometimes a farther one so raiders spread out
      const k = Math.min(cand.length - 1, i + (Math.random() < 0.3 ? 1 : 0));
      const c = cand[k].c; n++;
      if (cand[k].d > 150) break;
      if (bot.goTo(c.pos.x, c.pos.z)) { this.target = c; c._claim = bot; this.phase = 'go'; this.t = 0; this.reroute = 0; return true; }
      this.black.add(c);   // no route: give up on it
    }
    return false;
  }

  /** Move the most valuable items (weapons and ammo included) into the haul; sometimes leave the cheap rest. */
  take(bot, g, c) {
    g.containers.prepare(c);   // generates the contents and opens the lid
    c.botOpened = true;
    const items = [...c.grid.items].sort((a, b) => itemValue(b) - itemValue(a));
    if (!items.length) return;
    const n = Math.max(1, Math.ceil(items.length * rand(0.5, 1)));
    for (const it of items.slice(0, n)) { c.grid.remove(it); c.revealed?.delete(it.uid); this.haul.push(it); }
  }
}

/** Mark a freshly spawned mercenary as a raider. */
export function makeRaider(bot) { bot.ctl = new RaiderCtl(); bot.raider = true; return bot; }

/** Director: tracks the 3-per-raid quota and spawns the drop-ins from the map edge. */
export class RaiderDirector {
  constructor(mgr) { this.mgr = mgr; this.reset(0); }
  reset(initial) {
    this.t = 0; this.made = initial; this.drops = [];
    for (let i = initial; i < RAIDER_TOTAL; i++) { const w = DROP_TIMES[(i - initial) % DROP_TIMES.length]; this.drops.push(rand(w[0], w[1])); }
    this.mgr._raidElig = null;
  }
  /** After the initial mercenary pair spawned: one of them rummages. */
  onPopulate(bots) {
    const m = bots.filter((b) => b.kind === 'mercenary' && !b.ctl);
    let n = 0;
    if (m.length && !this.mgr.game.rangeMode) { makeRaider(m[Math.floor(Math.random() * m.length)]); n = 1; }
    this.reset(n);
  }
  update(dt) {
    const g = this.mgr.game;
    if (g.state !== 'raid' || g.rangeMode || g.scavRun) return;
    this.t += dt;
    if (!this.drops.length || this.t < this.drops[0]) return;
    this.drops[0] += 15;   // retry shortly if no spot works
    const nav = this.mgr.nav, H = (g.world.half || 165) - 8, P = g.player.pos;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), m = Math.max(Math.abs(c), Math.abs(s));
      const x = (c / m) * H, z = (s / m) * H;
      if (Math.hypot(x - P.x, z - P.z) < 80) continue;
      const k = nav.nearestWalkable(x, z, 14); if (k < 0) continue;
      const p = nav.center(k);
      const b = this.mgr.spawn('mercenary', p.x, p.z);
      if (!b) continue;
      makeRaider(b);
      this.drops.shift(); this.made++;
      return;
    }
  }
}

/** Console helper: game.bots.debugRaiders() */
export function debugRaiders(mgr) {
  return mgr.bots.filter(CAN_DEBUG).map((b) => {
    const c = b.ctl;
    return { id: b.id, alive: b.alive, state: b.state, phase: c.phase, retired: c.retired, done: c.done, value: Math.round(c.value), haul: c.haul.length,
      target: c.target ? `${c.target.title}@${c.target.pos.x.toFixed(0)},${c.target.pos.z.toFixed(0)}` : null, pos: [+b.pos.x.toFixed(1), +b.pos.z.toFixed(1)] };
  });
}
